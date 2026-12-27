/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — STUDIO Editorial Visibility Recovery Regression Test Suite
 * Governance Version: 1.3 (STU-REG-001 through STU-REG-015)
 *
 * Strictly local verification only:
 *   - ZERO live Supabase queries, writes, or migrations executed.
 *   - ZERO Edge Function deployments or external network calls.
 *   - Explicitly classifies each test's Verification Level:
 *       [Unit Test]
 *       [Integration Test (Mocked Supabase Client)]
 *       [Static SQL / Contract Inspection]
 *   - Never presents mocked or static checks as live DB or production evidence.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/^https:\/\/(?:deno\.land|esm\.sh)\//i.test(specifier)) {
      return {
        url: `data:text/javascript,${encodeURIComponent(
          'export const serve = () => {}; export const createClient = () => ({});'
        )}`,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (/\.(?:jpg|jpeg|png|webp|svg|gif)(?:\?.*)?$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export default ${JSON.stringify('/assets/test-stub-image.webp')};`,
      };
    }
    return nextLoad(url, context);
  },
});

type VerificationLevel =
  | 'Unit Test'
  | 'Integration Test (Mocked Supabase Client)'
  | 'Static SQL / Contract Inspection';

interface TestEntry {
  id: string;
  title: string;
  level: VerificationLevel;
  fn: () => Promise<void> | void;
}

function buildSpain26DraftRows(): Array<Record<string, any>> {
  return Array.from({ length: 26 }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    return {
      id: `00000000-0000-4000-8000-0000000000${num}`,
      source_id: `ES-${num}`,
      country_code: 'ES',
      service_area_id: `sa-es-region-${(idx % 15) + 1}`,
      title_en: `Spain Curated Draft Place ${num}`,
      title_sr: `Španija Nacrt ${num}`,
      category: idx % 2 === 0 ? 'History & Culture' : 'Nature & Adventure',
      short_description_en: `Verified draft summary for Spain place ${num}.`,
      short_description_sr: `Nacrt opisa ${num}.`,
      location_en: 'Madrid, Spain',
      location_sr: 'Madrid, Španija',
      latitude: 40.4168 + idx * 0.01,
      longitude: -3.7038 + idx * 0.01,
      is_published: false,
      metadata: {
        mandatoryRoots: idx < 5,
        publicationStatus: 'EDITORIAL_DRAFT',
      },
      translations: {
        en: {
          title: `Spain Curated Draft Place ${num}`,
          shortDescription: `Verified draft summary for Spain place ${num}.`,
        },
      },
    };
  });
}

function buildScopeRow(
  code: string,
  slug: string,
  nameEn: string,
  overrides: Record<string, any> = {}
): Record<string, any> {
  return {
    country_code: code,
    slug,
    name_en: nameEn,
    name_local: nameEn,
    currency_code: 'EUR',
    phone_prefix: '+34',
    default_locale: 'en',
    public_launch_status: 'STUDIO_DRAFT',
    allow_franchise_direct_publish: false,
    is_test_country: false,
    config: {
      serviceAreas: Array.from({ length: 15 }, (_, i) => ({
        code: `sa-${code.toLowerCase()}-region-${i + 1}`,
        name_en: `${nameEn} Region ${i + 1}`,
      })),
    },
    is_country_super_admin: false,
    can_approve_media: true,
    can_manage_country_team: true,
    can_manage_country_drafts: true,
    can_publish_live_updates: false,
    can_activate_country: false,
    can_publish_public: false,
    assigned_role: 'creator',
    ...overrides,
  };
}

function buildMockSupabaseClient(options: {
  scopePayload?: Record<string, any>;
  previewRpcHandler?: (countryCode: string) => Promise<{ data: any; error: any }> | { data: any; error: any };
  rowsByCountry?: Record<string, Array<Record<string, any>>>;
  queryErrorByCountry?: Record<string, { message: string }>;
  queryDelayMsByCountry?: Record<string, number>;
}) {
  return {
    rpc: async (fnName: string, args?: Record<string, any>) => {
      if (fnName === 'idemo_get_my_studio_country_scope') {
        return { data: options.scopePayload ?? null, error: null };
      }
      if (fnName === 'idemo_user_can_preview_country_editorial') {
        const cc = String(args?.p_country_code || '').trim().toUpperCase();
        if (options.previewRpcHandler) {
          return await options.previewRpcHandler(cc);
        }
        return { data: true, error: null };
      }
      return { data: null, error: { message: `Unknown mock RPC: ${fnName}` } };
    },
    from: (table: string) => {
      assert.equal(table, 'recommendations', `Unexpected table query in mock: ${table}`);
      return {
        select: () => ({
          eq: async (col: string, val: any) => {
            if (col === 'country_code') {
              const cc = String(val || '').trim().toUpperCase();
              const delay = options.queryDelayMsByCountry?.[cc] ?? 0;
              if (delay > 0) {
                await new Promise((resolve) => setTimeout(resolve, delay));
              }
              if (options.queryErrorByCountry?.[cc]) {
                return { data: null, error: options.queryErrorByCountry[cc] };
              }
              return { data: options.rowsByCountry?.[cc] ?? [], error: null };
            }
            if (col === 'is_published' && val === true) {
              const allPublished = Object.values(options.rowsByCountry || {})
                .flat()
                .filter((r) => r.is_published === true);
              return { data: allPublished, error: null };
            }
            return { data: [], error: null };
          },
        }),
      };
    },
  };
}

async function run(): Promise<void> {
  const {
    clearDynamicCountryConfigs,
    findCountryConfigStrict,
    COUNTRIES,
  } = await import('../config/countries');
  const {
    fetchMyStudioCountryScope,
    buildFallbackStudioCountryScope,
  } = await import('../lib/studioCountryScopeService');
  const { loadRecommendations } = await import('../lib/recommendationsLoader');
  const {
    buildStudioAuthorityContextKey,
    verifyAuthoritativeCountryPreviewPermission,
    executeScopedStudioDraftLoad,
  } = await import('../components/studio/StudioLayout');

  const rootDir = process.cwd();
  const forwardSqlPath = path.join(
    rootDir,
    'supabase/migrations/20261227020000_studio_editorial_preview_authority_fix.sql'
  );
  const rollbackSqlPath = path.join(
    rootDir,
    'supabase/migrations/rollbacks/20261227020000_studio_editorial_preview_authority_fix_rollback.sql'
  );
  const studioLayoutSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/studio/StudioLayout.tsx'),
    'utf8'
  );
  const studioRecsSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/studio/StudioRecommendations.tsx'),
    'utf8'
  );
  const forwardSql = fs.readFileSync(forwardSqlPath, 'utf8');
  const rollbackSql = fs.readFileSync(rollbackSqlPath, 'utf8');
  const foundationSql = fs.readFileSync(
    path.join(rootDir, 'supabase/migrations/20261226010000_package_2a3a_country_onboarding_foundation.sql'),
    'utf8'
  );
  const collectionsStage2Sql = fs.readFileSync(
    path.join(rootDir, 'supabase/migrations/20261215020000_stage2_editorial_collections_and_pillars.sql'),
    'utf8'
  );
  const gov13Sql = fs.readFileSync(
    path.join(rootDir, 'supabase/migrations/20261227010000_franchise_country_super_admin_authority.sql'),
    'utf8'
  );
  const workflowEngineSrc = fs.readFileSync(
    path.join(rootDir, 'supabase/functions/editorial_workflow_engine/index.ts'),
    'utf8'
  );
  const teamInviteSrc = fs.readFileSync(
    path.join(rootDir, 'supabase/functions/studio_country_team_invite/index.ts'),
    'utf8'
  );

  const spain26 = buildSpain26DraftRows();

  const tests: TestEntry[] = [
    {
      id: 'STU-REG-001',
      title: 'Recommendation persistence — zero destructive SQL & Spain 26 drafts remain unpublished and unchanged',
      level: 'Static SQL / Contract Inspection',
      fn: async () => {
        // Verify neither Governance 1.3 migration nor new preview fix performs destructive ops on recommendations
        for (const [label, sql] of [
          ['20261227010000', gov13Sql],
          ['20261227020000 forward', forwardSql],
          ['20261227020000 rollback', rollbackSql],
        ]) {
          assert.equal(
            /\b(DELETE\s+FROM|TRUNCATE\s+TABLE?|DROP\s+TABLE)\s+(public\.)?recommendations\b/i.test(sql),
            false,
            `${label} must NEVER delete/truncate/drop public.recommendations`
          );
        }
        assert.equal(
          /\b(INSERT\s+INTO|UPDATE\s+public\.recommendations)\b/i.test(forwardSql),
          false,
          '20261227020000 forward migration must contain zero writes to public.recommendations'
        );

        // Verify Spain 26 drafts load unchanged with isPublished === false
        clearDynamicCountryConfigs();
        const mockClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: true,
            allowed_countries: [buildScopeRow('ES', 'spain', 'Spain')],
          },
          rowsByCountry: { ES: spain26 },
        });
        const scope = await fetchMyStudioCountryScope('Super Admin', { supabaseClientOverride: mockClient });
        const esAccess = scope.allowedCountries.find((c) => c.countryCode === 'ES');
        const ctxKey = buildStudioAuthorityContextKey({
          session: { email: 'creator@idemo.rs', role: 'Super Admin' },
          countryScope: scope,
          activeCountryCode: 'ES',
          activeCountryAccess: esAccess,
        });
        const outcome = await executeScopedStudioDraftLoad({
          targetCountryCode: 'ES',
          authorityContextKey: ctxKey,
          countryScope: scope,
          activeCountryAccess: esAccess,
          isRequestCurrent: () => true,
          supabaseClientOverride: mockClient,
        });
        assert.ok(outcome);
        assert.equal(outcome.state.status, 'ready');
        assert.equal(outcome.recs.length, 26);
        assert.ok(outcome.recs.every((r) => (r as any).isPublished === false));
        assert.deepEqual(
          outcome.recs.map((r) => r.id),
          spain26.map((r) => r.source_id)
        );
      },
    },
    {
      id: 'STU-REG-002',
      title: 'Dynamic country cold startup — waits for scope/registration then loads Spain 26 drafts (no stuck 0)',
      level: 'Integration Test (Mocked Supabase Client)',
      fn: async () => {
        clearDynamicCountryConfigs();
        assert.equal(findCountryConfigStrict('ES'), null, 'ES must start unregistered on cold boot');

        // Phase 1: Before scope resolves, fallback scope MUST keep status = loading and NOT fail closed into empty
        const fallbackScope = buildFallbackStudioCountryScope('Super Admin');
        const preOutcome = await executeScopedStudioDraftLoad({
          targetCountryCode: 'ES',
          authorityContextKey: 'boot|local_fallback|ES',
          countryScope: fallbackScope,
          activeCountryAccess: undefined,
          isRequestCurrent: () => true,
          supabaseClientOverride: buildMockSupabaseClient({ rowsByCountry: { ES: spain26 } }),
        });
        assert.ok(preOutcome);
        assert.equal(preOutcome.state.status, 'loading');
        assert.equal(preOutcome.recs.length, 0);

        // Phase 2: Scope resolves, dynamically registers ES, then draft load succeeds with all 26 rows
        const mockClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: true,
            is_creator: true,
            allowed_countries: [buildScopeRow('ES', 'spain', 'Spain')],
          },
          rowsByCountry: { ES: spain26 },
        });
        const liveScope = await fetchMyStudioCountryScope('Super Admin', { supabaseClientOverride: mockClient });
        assert.ok(findCountryConfigStrict('ES'), 'ES must be registered dynamically after scope resolution');
        const esAccess = liveScope.allowedCountries.find((c) => c.countryCode === 'ES');
        const ctxKey = buildStudioAuthorityContextKey({
          session: { email: 'creator@idemo.rs', role: 'Super Admin' },
          countryScope: liveScope,
          activeCountryCode: 'ES',
          activeCountryAccess: esAccess,
        });
        const postOutcome = await executeScopedStudioDraftLoad({
          targetCountryCode: 'ES',
          authorityContextKey: ctxKey,
          countryScope: liveScope,
          activeCountryAccess: esAccess,
          isRequestCurrent: () => true,
          supabaseClientOverride: mockClient,
        });
        assert.ok(postOutcome);
        assert.equal(postOutcome.state.status, 'ready');
        assert.equal(postOutcome.state.previewAuthorized, true);
        assert.equal(postOutcome.recs.length, 26);
      },
    },
    {
      id: 'STU-REG-003',
      title: 'Refresh & session restoration — ES (26 drafts), IT/GR/TR (verified empty), RS/ME/HR/HU built-in parity',
      level: 'Integration Test (Mocked Supabase Client)',
      fn: async () => {
        clearDynamicCountryConfigs();
        const mockClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: true,
            allowed_countries: [
              buildScopeRow('RS', 'serbia', 'Serbia', { public_launch_status: 'LIVE' }),
              buildScopeRow('ME', 'montenegro', 'Montenegro', { public_launch_status: 'LIVE' }),
              buildScopeRow('HR', 'croatia', 'Croatia', { public_launch_status: 'LIVE' }),
              buildScopeRow('HU', 'hungary', 'Hungary', { public_launch_status: 'LIVE' }),
              buildScopeRow('ES', 'spain', 'Spain'),
              buildScopeRow('IT', 'italy', 'Italy'),
              buildScopeRow('GR', 'greece', 'Greece'),
              buildScopeRow('TR', 'turkey', 'Turkey'),
            ],
          },
          rowsByCountry: {
            ES: spain26,
            IT: [],
            GR: [],
            TR: [],
          },
        });
        const scope = await fetchMyStudioCountryScope('Super Admin', { supabaseClientOverride: mockClient });

        for (const builtIn of ['RS', 'ME', 'HR', 'HU']) {
          assert.ok(findCountryConfigStrict(builtIn), `${builtIn} must remain statically registered`);
          assert.equal(findCountryConfigStrict(builtIn)?.publicLaunchStatus, 'LIVE');
        }

        // Restoring IT, GR, TR after scope resolution yields verified empty catalogue
        for (const emptyCc of ['IT', 'GR', 'TR'] as const) {
          const access = scope.allowedCountries.find((c) => c.countryCode === emptyCc);
          const ctxKey = buildStudioAuthorityContextKey({
            session: { email: 'creator@idemo.rs', role: 'Super Admin' },
            countryScope: scope,
            activeCountryCode: emptyCc,
            activeCountryAccess: access,
          });
          const outcome = await executeScopedStudioDraftLoad({
            targetCountryCode: emptyCc,
            authorityContextKey: ctxKey,
            countryScope: scope,
            activeCountryAccess: access,
            isRequestCurrent: () => true,
            supabaseClientOverride: mockClient,
          });
          assert.ok(outcome);
          assert.equal(outcome.state.status, 'empty_verified', `${emptyCc} must be empty_verified`);
          assert.equal(outcome.state.previewAuthorized, true);
          assert.equal(outcome.recs.length, 0);
        }
      },
    },
    {
      id: 'STU-REG-004',
      title: 'Rapid country switching & stale-response protection — delayed ES response cannot overwrite IT',
      level: 'Integration Test (Mocked Supabase Client)',
      fn: async () => {
        clearDynamicCountryConfigs();
        const mockClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: true,
            allowed_countries: [
              buildScopeRow('ES', 'spain', 'Spain'),
              buildScopeRow('IT', 'italy', 'Italy'),
            ],
          },
          rowsByCountry: { ES: spain26, IT: [] },
          queryDelayMsByCountry: { ES: 40, IT: 5 },
        });
        const scope = await fetchMyStudioCountryScope('Super Admin', { supabaseClientOverride: mockClient });
        const esAccess = scope.allowedCountries.find((c) => c.countryCode === 'ES');
        const itAccess = scope.allowedCountries.find((c) => c.countryCode === 'IT');

        let currentRequestId = 1;
        let currentCc = 'ES';
        const esCtx = buildStudioAuthorityContextKey({
          session: { email: 'creator@idemo.rs', role: 'Super Admin' },
          countryScope: scope,
          activeCountryCode: 'ES',
          activeCountryAccess: esAccess,
        });
        const itCtx = buildStudioAuthorityContextKey({
          session: { email: 'creator@idemo.rs', role: 'Super Admin' },
          countryScope: scope,
          activeCountryCode: 'IT',
          activeCountryAccess: itAccess,
        });

        const slowEsPromise = executeScopedStudioDraftLoad({
          targetCountryCode: 'ES',
          authorityContextKey: esCtx,
          countryScope: scope,
          activeCountryAccess: esAccess,
          isRequestCurrent: () => currentRequestId === 1 && currentCc === 'ES',
          supabaseClientOverride: mockClient,
        });

        // Rapid switch to IT invalidates request #1 before ES completes
        currentRequestId = 2;
        currentCc = 'IT';
        const fastItOutcome = await executeScopedStudioDraftLoad({
          targetCountryCode: 'IT',
          authorityContextKey: itCtx,
          countryScope: scope,
          activeCountryAccess: itAccess,
          isRequestCurrent: () => currentRequestId === 2 && currentCc === 'IT',
          supabaseClientOverride: mockClient,
        });

        const staleEsOutcome = await slowEsPromise;
        assert.equal(staleEsOutcome, null, 'Stale delayed ES response must be discarded');
        assert.ok(fastItOutcome);
        assert.equal(fastItOutcome.state.countryCode, 'IT');
        assert.equal(fastItOutcome.state.status, 'empty_verified');
        assert.equal(fastItOutcome.recs.length, 0);
      },
    },
    {
      id: 'STU-REG-005',
      title: 'Global Creator editorial visibility — live user_is_creator check without requiring super_admin JWT',
      level: 'Static SQL / Contract Inspection',
      fn: () => {
        assert.match(
          forwardSql,
          /IF\s+idemo_internal\.user_is_creator\(v_uid\)\s+THEN\s+RETURN\s+TRUE;/i,
          'Forward migration must authorize verified active Global Creator via idemo_internal.user_is_creator(v_uid)'
        );
        assert.equal(
          /auth\.jwt\(\)/i.test(forwardSql),
          false,
          'Forward migration must NEVER trust client JWT claims for editorial preview authority'
        );
      },
    },
    {
      id: 'STU-REG-006',
      title: 'Assigned Country Super Admin editorial visibility — single-country user_is_country_super_admin(v_uid, v_cc)',
      level: 'Integration Test (Mocked Supabase Client)',
      fn: async () => {
        assert.match(
          forwardSql,
          /IF\s+idemo_internal\.user_is_country_super_admin\(v_uid,\s*v_cc\)\s+THEN\s+RETURN\s+TRUE;/i,
          'Forward migration must authorize verified active country_super_admin scoped strictly to v_cc'
        );

        clearDynamicCountryConfigs();
        const mockClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: false,
            allowed_countries: [
              buildScopeRow('ES', 'spain', 'Spain', {
                assigned_role: 'country_super_admin',
                is_country_super_admin: true,
              }),
            ],
          },
          previewRpcHandler: (cc) => ({ data: cc === 'ES', error: null }),
          rowsByCountry: { ES: spain26 },
        });

        const scope = await fetchMyStudioCountryScope('Curator', { supabaseClientOverride: mockClient });
        const esAccess = scope.allowedCountries.find((c) => c.countryCode === 'ES');
        assert.equal(esAccess?.isCountrySuperAdmin, true);
        const ctxKey = buildStudioAuthorityContextKey({
          session: { email: 'es-admin@idemo.es', role: 'Curator' },
          countryScope: scope,
          activeCountryCode: 'ES',
          activeCountryAccess: esAccess,
        });
        const outcome = await executeScopedStudioDraftLoad({
          targetCountryCode: 'ES',
          authorityContextKey: ctxKey,
          countryScope: scope,
          activeCountryAccess: esAccess,
          isRequestCurrent: () => true,
          supabaseClientOverride: mockClient,
        });
        assert.ok(outcome);
        assert.equal(outcome.state.status, 'ready');
        assert.equal(outcome.recs.length, 26);
      },
    },
    {
      id: 'STU-REG-007',
      title: 'Cross-franchise access denial — ES Country Super Admin denied IT/GR/TR/RS/ME/HR/HU/ZZ',
      level: 'Integration Test (Mocked Supabase Client)',
      fn: async () => {
        clearDynamicCountryConfigs();
        const mockClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: false,
            allowed_countries: [
              buildScopeRow('ES', 'spain', 'Spain', {
                assigned_role: 'country_super_admin',
                is_country_super_admin: true,
              }),
            ],
          },
          previewRpcHandler: (cc) => ({ data: cc === 'ES', error: null }),
          rowsByCountry: { ES: spain26 },
        });
        const scope = await fetchMyStudioCountryScope('Curator', { supabaseClientOverride: mockClient });

        for (const foreignCc of ['IT', 'GR', 'TR', 'RS', 'ME', 'HR', 'HU', 'ZZ']) {
          const access = scope.allowedCountries.find((c) => c.countryCode === foreignCc);
          assert.equal(access, undefined);
          const ctxKey = buildStudioAuthorityContextKey({
            session: { email: 'es-admin@idemo.es', role: 'Curator' },
            countryScope: scope,
            activeCountryCode: foreignCc,
            activeCountryAccess: access,
          });
          const outcome = await executeScopedStudioDraftLoad({
            targetCountryCode: foreignCc,
            authorityContextKey: ctxKey,
            countryScope: scope,
            activeCountryAccess: access,
            isRequestCurrent: () => true,
            supabaseClientOverride: mockClient,
          });
          assert.ok(outcome);
          assert.equal(outcome.state.status, 'denied', `ES CSA must be denied ${foreignCc}`);
          assert.equal(outcome.recs.length, 0);
        }
      },
    },
    {
      id: 'STU-REG-008',
      title: 'Editorial collections visibility — recommendations_auth_read, collections_auth_read & pillars delegate to fixed helper',
      level: 'Static SQL / Contract Inspection',
      fn: () => {
        assert.match(
          foundationSql,
          /CREATE\s+POLICY\s+recommendations_auth_read[\s\S]*?public\.idemo_user_can_preview_country_editorial\(country_code\)/i
        );
        assert.match(
          foundationSql,
          /CREATE\s+POLICY\s+collections_auth_read[\s\S]*?public\.idemo_user_can_preview_country_editorial\(country_code\)/i
        );
        assert.match(
          collectionsStage2Sql,
          /CREATE\s+POLICY\s+"Public read published or country-scoped studio preview collection pillars"[\s\S]*?public\.idemo_user_can_preview_country_editorial\(ec\.country_code\)/i
        );
        // Anon policies remain strictly LIVE + non-test only (never calling preview helper for drafts)
        assert.match(
          foundationSql,
          /CREATE\s+POLICY\s+collections_anon_live[\s\S]*?is_published\s*=\s*TRUE[\s\S]*?idemo_is_country_publicly_live\(country_code\)/i
        );
        assert.match(
          forwardSql,
          /IF\s+v_uid\s+IS\s+NULL[\s\S]*?RETURN\s+FALSE;/i,
          'Unauthenticated anon calls to preview helper must deterministically fail closed'
        );
      },
    },
    {
      id: 'STU-REG-009',
      title: 'Accurate loading, empty, denied and error states — distinct UI data-testids & coordinator outputs',
      level: 'Unit Test',
      fn: async () => {
        // Verify StudioRecommendations renders 4 distinct panels (never conflating loading/denied/error with empty)
        assert.match(studioRecsSrc, /data-testid="recs-catalog-loading-state"/);
        assert.match(studioRecsSrc, /data-testid="recs-catalog-denied-state"/);
        assert.match(studioRecsSrc, /data-testid="recs-catalog-error-state"/);
        assert.match(studioRecsSrc, /recs-catalog-empty-state/);
        assert.match(studioRecsSrc, /data-testid="recs-catalog-retry-btn"/);

        clearDynamicCountryConfigs();
        const scopeClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: true,
            allowed_countries: [buildScopeRow('IT', 'italy', 'Italy')],
          },
          queryErrorByCountry: { IT: { message: 'connection reset' } },
        });
        const scope = await fetchMyStudioCountryScope('Super Admin', { supabaseClientOverride: scopeClient });
        const itAccess = scope.allowedCountries.find((c) => c.countryCode === 'IT');
        const ctxKey = buildStudioAuthorityContextKey({
          session: { email: 'creator@idemo.rs', role: 'Super Admin' },
          countryScope: scope,
          activeCountryCode: 'IT',
          activeCountryAccess: itAccess,
        });
        const errOutcome = await executeScopedStudioDraftLoad({
          targetCountryCode: 'IT',
          authorityContextKey: ctxKey,
          countryScope: scope,
          activeCountryAccess: itAccess,
          isRequestCurrent: () => true,
          supabaseClientOverride: scopeClient,
        });
        assert.ok(errOutcome);
        assert.equal(errOutcome.state.status, 'error');
        assert.match(errOutcome.state.errorMessage || '', /connection reset/i);
      },
    },
    {
      id: 'STU-REG-010',
      title: 'Frontend, database & Edge Function compatibility — RS/ME/HR/HU LIVE, ZZ lock, fail-closed loader & Edge contracts',
      level: 'Static SQL / Contract Inspection',
      fn: async () => {
        // Built-in LIVE countries preserved untouched
        assert.deepEqual(
          COUNTRIES.map((c) => c.countryCode),
          ['RS', 'ME', 'HR', 'HU']
        );

        // Unregistered/arbitrary ISO code still fails closed in loadRecommendations
        clearDynamicCountryConfigs();
        const unregisteredRes = await loadRecommendations({
          includeDraftsForCountryCode: 'XQ',
          supabaseClientOverride: buildMockSupabaseClient({}),
        });
        assert.deepEqual(unregisteredRes.data, []);
        assert.match(unregisteredRes.error || '', /UNREGISTERED_OR_UNAUTHORIZED_COUNTRY/);

        // ZZ remains permanently non-public in scope + SQL
        const zzClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: true,
            allowed_countries: [
              buildScopeRow('ZZ', 'zedland', 'Zedland', {
                is_test_country: true,
                public_launch_status: 'STUDIO_DRAFT',
                can_publish_public: true, // contradictory flag must still clamp to false
                can_activate_country: true,
              }),
            ],
          },
        });
        const zzScope = await fetchMyStudioCountryScope('Super Admin', { supabaseClientOverride: zzClient });
        const zzEntry = zzScope.allowedCountries.find((c) => c.countryCode === 'ZZ');
        assert.equal(zzEntry?.isTestCountry, true);
        assert.equal(zzEntry?.canPublishPublic, false);
        assert.equal(zzEntry?.canActivateCountry, false);

        // Edge Functions preserve Governance 1.3 helpers untouched
        assert.match(workflowEngineSrc, /idemo_get_my_studio_country_scope|idemo_creator_approve_recommendation_media_secure|idemo_commit_country_release_secure/);
        assert.match(teamInviteSrc, /idemo_resolve_country_team_operator_authority_service/);
      },
    },
    {
      id: 'STU-REG-011',
      title: 'Immediate catalogue invalidation during country switching — activeCountryDraftRecs & handleSelectCountry clear immediately',
      level: 'Unit Test',
      fn: () => {
        // Verify handleSelectCountry increments draftRequestRef, clears catalog immediately, and sets loading state
        assert.match(
          studioLayoutSrc,
          /handleSelectCountry[\s\S]*?draftRequestRef\.current\.requestId\s*\+=\s*1[\s\S]*?setActiveCountryDraftCatalog\(\{[\s\S]*?recs:\s*\[\][\s\S]*?\}\)/
        );
        // Verify rendered draft catalog is guarded synchronously by both countryCode and authorityContextKey
        assert.match(
          studioLayoutSrc,
          /activeCountryDraftCatalog\.countryCode\s*!==\s*activeCc\s*\|\|\s*activeCountryDraftCatalog\.authorityContextKey\s*!==\s*authorityContextKey/
        );
      },
    },
    {
      id: 'STU-REG-012',
      title: 'Authentication & authority context changes during pending requests — stale authority response rejected',
      level: 'Integration Test (Mocked Supabase Client)',
      fn: async () => {
        clearDynamicCountryConfigs();
        const mockClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: true,
            allowed_countries: [buildScopeRow('ES', 'spain', 'Spain')],
          },
          rowsByCountry: { ES: spain26 },
          queryDelayMsByCountry: { ES: 35 },
        });
        const scopeCreator = await fetchMyStudioCountryScope('Super Admin', { supabaseClientOverride: mockClient });
        const esCreatorAccess = scopeCreator.allowedCountries.find((c) => c.countryCode === 'ES');

        const ctxCreator = buildStudioAuthorityContextKey({
          session: { email: 'creator@idemo.rs', role: 'Super Admin' },
          countryScope: scopeCreator,
          activeCountryCode: 'ES',
          activeCountryAccess: esCreatorAccess,
        });
        const ctxRevokedUser = buildStudioAuthorityContextKey({
          session: { email: 'other-user@idemo.es', role: 'Curator' },
          countryScope: { ...scopeCreator, isCreator: false, allowedCountries: [] },
          activeCountryCode: 'ES',
          activeCountryAccess: undefined,
        });
        assert.notEqual(ctxCreator, ctxRevokedUser, 'Authority context key must change on identity/authority change');

        let activeCtx = ctxCreator;
        const pendingCreatorLoad = executeScopedStudioDraftLoad({
          targetCountryCode: 'ES',
          authorityContextKey: ctxCreator,
          countryScope: scopeCreator,
          activeCountryAccess: esCreatorAccess,
          isRequestCurrent: () => activeCtx === ctxCreator,
          supabaseClientOverride: mockClient,
        });

        // Identity/authority changes while ES request is still in flight
        activeCtx = ctxRevokedUser;
        const staleResult = await pendingCreatorLoad;
        assert.equal(staleResult, null, 'Pending response from previous auth/authority context MUST be rejected');

        // Verify StudioLayout invalidates scope & catalog immediately on session identity change
        assert.match(
          studioLayoutSrc,
          /draftRequestRef\.current\.requestId\s*\+=\s*1;\s*setCountryScope\(buildFallbackStudioCountryScope\(session\.role\)\);\s*setActiveCountryDraftCatalog/
        );
      },
    },
    {
      id: 'STU-REG-013',
      title: 'RLS-filtered empty response vs genuinely empty authorized catalogue — RPC false MUST yield denied, never empty_verified',
      level: 'Integration Test (Mocked Supabase Client)',
      fn: async () => {
        clearDynamicCountryConfigs();

        // Case A: Supabase query returns [] with isLive=true & error=null (simulating silent RLS filtering),
        //         while idemo_user_can_preview_country_editorial returns FALSE -> MUST be 'denied', NEVER 'empty_verified'
        const rlsFilteredClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: false,
            allowed_countries: [
              buildScopeRow('ES', 'spain', 'Spain', {
                assigned_role: 'country_super_admin',
                is_country_super_admin: true,
              }),
            ],
          },
          previewRpcHandler: () => ({ data: false, error: null }),
          rowsByCountry: { ES: [] },
        });
        const scopeA = await fetchMyStudioCountryScope('Curator', { supabaseClientOverride: rlsFilteredClient });
        const accessA = scopeA.allowedCountries.find((c) => c.countryCode === 'ES');
        const ctxA = buildStudioAuthorityContextKey({
          session: { email: 'csa@idemo.es', role: 'Curator' },
          countryScope: scopeA,
          activeCountryCode: 'ES',
          activeCountryAccess: accessA,
        });
        const deniedOutcome = await executeScopedStudioDraftLoad({
          targetCountryCode: 'ES',
          authorityContextKey: ctxA,
          countryScope: scopeA,
          activeCountryAccess: accessA,
          isRequestCurrent: () => true,
          supabaseClientOverride: rlsFilteredClient,
        });
        assert.ok(deniedOutcome);
        assert.equal(deniedOutcome.state.status, 'denied', 'RLS-filtered 0-row scenario must classify as denied');
        assert.equal(deniedOutcome.state.previewAuthorized, false);

        // Case B: Preview RPC errors -> MUST be 'error', NEVER 'empty_verified'
        const rpcErrorClient = buildMockSupabaseClient({
          previewRpcHandler: () => ({ data: null, error: { message: 'permission check timeout' } }),
          rowsByCountry: { ES: [] },
        });
        const rpcErrCheck = await verifyAuthoritativeCountryPreviewPermission(rpcErrorClient, 'ES');
        assert.equal(rpcErrCheck.status, 'error');

        // Case C: Preview RPC returns TRUE and DB returns [] live with error=null -> 'empty_verified'
        const genuineEmptyClient = buildMockSupabaseClient({
          scopePayload: {
            authenticated: true,
            is_super_admin: false,
            is_creator: true,
            allowed_countries: [buildScopeRow('GR', 'greece', 'Greece')],
          },
          previewRpcHandler: (cc) => ({ data: cc === 'GR', error: null }),
          rowsByCountry: { GR: [] },
        });
        const scopeC = await fetchMyStudioCountryScope('Super Admin', { supabaseClientOverride: genuineEmptyClient });
        const accessC = scopeC.allowedCountries.find((c) => c.countryCode === 'GR');
        const ctxC = buildStudioAuthorityContextKey({
          session: { email: 'creator@idemo.rs', role: 'Super Admin' },
          countryScope: scopeC,
          activeCountryCode: 'GR',
          activeCountryAccess: accessC,
        });
        const emptyOutcome = await executeScopedStudioDraftLoad({
          targetCountryCode: 'GR',
          authorityContextKey: ctxC,
          countryScope: scopeC,
          activeCountryAccess: accessC,
          isRequestCurrent: () => true,
          supabaseClientOverride: genuineEmptyClient,
        });
        assert.ok(emptyOutcome);
        assert.equal(emptyOutcome.state.status, 'empty_verified');
        assert.equal(emptyOutcome.state.previewAuthorized, true);
        assert.equal(emptyOutcome.recs.length, 0);
      },
    },
    {
      id: 'STU-REG-014',
      title: 'Stale JWT & revoked staff authority — live DB studio_country_access + auth.users enforcement in SQL',
      level: 'Static SQL / Contract Inspection',
      fn: () => {
        // Must NEVER read stale JWT claims
        assert.equal(/auth\.jwt\(\)/i.test(forwardSql), false);
        // Must verify live studio_country_access.is_active = TRUE
        assert.match(forwardSql, /sca\.is_active\s*=\s*TRUE/i);
        // Must verify exact single-country equality
        assert.match(forwardSql, /UPPER\(pg_catalog\.btrim\(sca\.country_code\)\)\s*=\s*v_cc/i);
        // Must verify exact 5 canonical ordinary staff roles (no wildcard)
        for (const role of ['editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager']) {
          assert.match(forwardSql, new RegExp(`'${role}'`), `Missing ordinary staff role: ${role}`);
        }
        // Must verify live auth.users account standing (confirmed, non-deleted, unbanned/unsuspended)
        assert.match(forwardSql, /u\.email_confirmed_at\s+IS\s+NOT\s+NULL/i);
        assert.match(forwardSql, /u\.deleted_at\s+IS\s+NULL/i);
        assert.match(forwardSql, /u\.banned_until\s+IS\s+NULL\s+OR\s+u\.banned_until\s*<=\s*v_now/i);
        // Must verify country exists in public.countries
        assert.match(forwardSql, /FROM\s+public\.countries\s+c[\s\S]*?UPPER\(pg_catalog\.btrim\(c\.code\)\)\s*=\s*v_cc/i);
      },
    },
    {
      id: 'STU-REG-015',
      title: 'Exact rollback definition & ACL restoration — provisional warning, live capture query, owner & ACL postflight',
      level: 'Static SQL / Contract Inspection',
      fn: () => {
        // Forward migration security hardening checks
        assert.match(forwardSql, /SET\s+search_path\s*=\s*''/i);
        assert.match(forwardSql, /SECURITY\s+DEFINER/i);
        assert.match(forwardSql, /OWNER\s+TO\s+postgres/i);
        assert.match(forwardSql, /REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.idemo_user_can_preview_country_editorial\(TEXT\)\s+FROM\s+PUBLIC/i);
        assert.match(forwardSql, /GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.idemo_user_can_preview_country_editorial\(TEXT\)\s+TO\s+anon,\s*authenticated,\s*service_role/i);

        // Provisional rollback must document live pre-deployment capture requirement before Gate 5
        assert.match(rollbackSql, /STATUS:\s*PROVISIONAL/i);
        assert.match(rollbackSql, /pg_get_functiondef\(p\.oid\)/i);
        assert.match(rollbackSql, /p\.proacl/i);
        assert.match(rollbackSql, /OWNER\s+TO\s+postgres/i);
        assert.match(rollbackSql, /REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.idemo_user_can_preview_country_editorial\(TEXT\)\s+FROM\s+PUBLIC/i);
        assert.match(rollbackSql, /GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.idemo_user_can_preview_country_editorial\(TEXT\)\s+TO\s+anon,\s*authenticated,\s*service_role/i);
        assert.match(rollbackSql, /ROLLBACK_POSTFLIGHT_FAILED/i);
      },
    },
  ];

  let passed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      passed++;
      console.log(`PASS | ${t.id} | [${t.level}] | ${t.title}`);
    } catch (err: any) {
      console.error(`FAIL | ${t.id} | [${t.level}] | ${t.title}`);
      console.error(err?.stack || err);
      process.exitCode = 1;
    }
  }

  console.log(`\nSUMMARY: ${passed}/${tests.length} passed`);
  if (passed !== tests.length) {
    process.exit(1);
  }
}

void run();
