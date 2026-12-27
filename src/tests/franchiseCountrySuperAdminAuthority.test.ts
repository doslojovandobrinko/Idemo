/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Governance 1.3 Franchise Country Super Admin Authority Test Suite
 *
 * Focused local verification covering all 5 essential areas:
 *   1. Country-scoped Super Admin (`country_super_admin`) authority (drafts, media, ordinary 5-role team, entitled LIVE updates)
 *   2. Principle 40 media approval & editorial operations (STUDIO_DRAFT pre-activation + LIVE, fail-closed defaults)
 *   3. Creator-only initial country activation, new-country registration, CSA appointment & role-escalation prevention
 *   4. Cross-country access prevention (Edge Function + scope + SQL isolation contracts)
 *   5. Permanent non-public ZZ test country protection (even for Global Creator)
 *
 * Strictly local, zero live DB/Edge execution, zero real emails/uploads/activations.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';

// Stub static image imports and Deno Edge Function remote imports for local Node/tsx execution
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

const ROOT = process.cwd();
const readRepoFile = (rel: string): string =>
  fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void> | void): Promise<void> {
  try {
    await fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err: any) {
    failed += 1;
    console.error(`FAIL  ${name}`);
    console.error(`      ${err?.stack || err?.message || String(err)}`);
  }
}

async function main(): Promise<void> {
  const scopeSvc = await import('../lib/studioCountryScopeService');
  const bulkMedia = await import('../lib/bulkCountryMediaImport');
  const onboarding = await import('../lib/countryOnboardingSelfService');
  const inviteModulePath = ['..', '..', 'supabase', 'functions', 'studio_country_team_invite', 'index.ts'].join('/');
  const inviteFn = (await import(/* @vite-ignore */ inviteModulePath)) as {
    handleCountryTeamInviteRequest: (req: Request, deps: any) => Promise<Response>;
  };

  // =========================================================================
  // 1. SCOPE & CAPABILITY PARSING (FAIL-CLOSED + ZZ PROTECTION)
  // =========================================================================

  await runTest('1.1 Fail-closed fallback scope grants zero privileges even when client claims Super Admin', async () => {
    const res = await scopeSvc.fetchMyStudioCountryScope('Super Admin', {
      supabaseClientOverride: null,
    });
    assert.equal(res.authenticated, false);
    assert.equal(res.isCreator, false);
    assert.equal(res.isSuperAdmin, false);
    assert.deepEqual(res.allowedCountries, []);
    assert.equal(res.source, 'local_fallback');
  });

  await runTest('1.2 Assigned Country Super Admin on STUDIO_DRAFT ES can approve media, manage drafts & team, but CANNOT activate or publish', async () => {
    const mockSupabase = {
      rpc: async (fnName: string) => {
        assert.equal(fnName, 'idemo_get_my_studio_country_scope');
        return {
          data: {
            authenticated: true,
            is_super_admin: false,
            is_creator: false,
            is_designated_successor: false,
            allowed_countries: [
              {
                country_code: 'ES',
                slug: 'spain',
                name_en: 'Spain',
                public_launch_status: 'STUDIO_DRAFT',
                allow_franchise_direct_publish: false,
                is_test_country: false,
                can_publish_public: false,
                assigned_role: 'country_super_admin',
                is_country_super_admin: true,
                can_approve_media: true,
                can_manage_country_team: true,
                can_manage_country_drafts: true,
                can_publish_live_updates: false,
                can_activate_country: false,
              },
            ],
          },
          error: null,
        };
      },
    };

    const res = await scopeSvc.fetchMyStudioCountryScope('Curator', {
      supabaseClientOverride: mockSupabase,
    });
    assert.equal(res.authenticated, true);
    assert.equal(res.isCreator, false);
    assert.equal(res.allowedCountries.length, 1);
    const es = res.allowedCountries[0];
    assert.equal(es.countryCode, 'ES');
    assert.equal(es.assignedRole, 'country_super_admin');
    assert.equal(es.isCountrySuperAdmin, true);
    assert.equal(es.canApproveMedia, true);
    assert.equal(es.canManageCountryTeam, true);
    assert.equal(es.canManageCountryDrafts, true);
    assert.equal(es.canActivateCountry, false);
    assert.equal(es.canPublishLiveUpdates, false);
  });

  await runTest('1.3 Entitled Country Super Admin on LIVE ES receives canPublishLiveUpdates=true while canActivateCountry stays false', async () => {
    const mockSupabase = {
      rpc: async () => ({
        data: {
          authenticated: true,
          is_super_admin: false,
          is_creator: false,
          allowed_countries: [
            {
              country_code: 'ES',
              slug: 'spain',
              name_en: 'Spain',
              public_launch_status: 'LIVE',
              allow_franchise_direct_publish: true,
              is_test_country: false,
              can_publish_public: true,
              assigned_role: 'country_super_admin',
              is_country_super_admin: true,
              can_approve_media: true,
              can_manage_country_team: true,
              can_manage_country_drafts: true,
              can_publish_live_updates: true,
              can_activate_country: false,
            },
          ],
        },
        error: null,
      }),
    };

    const res = await scopeSvc.fetchMyStudioCountryScope('Curator', {
      supabaseClientOverride: mockSupabase,
    });
    const es = res.allowedCountries[0];
    assert.equal(es.canPublishLiveUpdates, true);
    assert.equal(es.canActivateCountry, false);
  });

  await runTest('1.4 Permanent test country ZZ forces publish & activation flags strictly FALSE even if payload claims true for Creator', async () => {
    const mockSupabase = {
      rpc: async () => ({
        data: {
          authenticated: true,
          is_super_admin: true,
          is_creator: true,
          allowed_countries: [
            {
              country_code: 'ZZ',
              slug: 'zedland',
              name_en: 'Zedland',
              public_launch_status: 'STUDIO_DRAFT',
              allow_franchise_direct_publish: true,
              is_test_country: true,
              can_publish_public: true,
              assigned_role: 'creator',
              is_country_super_admin: false,
              can_approve_media: true,
              can_manage_country_team: true,
              can_manage_country_drafts: true,
              can_publish_live_updates: true,
              can_activate_country: true,
            },
          ],
        },
        error: null,
      }),
    };

    const res = await scopeSvc.fetchMyStudioCountryScope('Super Admin', {
      supabaseClientOverride: mockSupabase,
    });
    const zz = res.allowedCountries[0];
    assert.equal(zz.isTestCountry, true);
    assert.equal(zz.allowFranchiseDirectPublish, false);
    assert.equal(zz.canPublishPublic, false);
    assert.equal(zz.canPublishLiveUpdates, false);
    assert.equal(zz.canActivateCountry, false);
    // Draft testing operations (media approval / drafts / team) still work inside ZZ sandbox
    assert.equal(zz.canApproveMedia, true);
    assert.equal(zz.canManageCountryDrafts, true);
  });

  await runTest('1.5 Ordinary 5-role staff (curator) defaults fail-closed with canApproveMedia=false and canManageCountryTeam=false', async () => {
    const mockSupabase = {
      rpc: async () => ({
        data: {
          authenticated: true,
          is_super_admin: false,
          is_creator: false,
          allowed_countries: [
            {
              country_code: 'ES',
              slug: 'spain',
              name_en: 'Spain',
              public_launch_status: 'STUDIO_DRAFT',
              assigned_role: 'curator',
            },
          ],
        },
        error: null,
      }),
    };

    const res = await scopeSvc.fetchMyStudioCountryScope('Curator', {
      supabaseClientOverride: mockSupabase,
    });
    const es = res.allowedCountries[0];
    assert.equal(es.isCountrySuperAdmin, false);
    assert.equal(es.canApproveMedia, false);
    assert.equal(es.canManageCountryTeam, false);
    assert.equal(es.canManageCountryDrafts, false);
    assert.equal(es.canPublishLiveUpdates, false);
    assert.equal(es.canActivateCountry, false);
  });

  // =========================================================================
  // 2. CREATOR-ONLY FRANCHISE GOVERNANCE RPC WRAPPERS
  // =========================================================================

  await runTest('2.1 Creator wrappers invoke exact Governance 1.3 RPC signatures', async () => {
    const calls: Array<{ fn: string; args: Record<string, any> }> = [];
    const mockSupabase = {
      rpc: async (fn: string, args: Record<string, any>) => {
        calls.push({ fn, args });
        if (fn === 'idemo_creator_set_country_super_admin_secure') {
          return {
            data: {
              success: true,
              country_code: 'ES',
              target_email: 'lead.es@idemo.travel',
              is_active: true,
              can_publish_public: false,
            },
            error: null,
          };
        }
        return {
          data: { success: true, allow_franchise_direct_publish: true },
          error: null,
        };
      },
    };

    const csaRes = await scopeSvc.setCountrySuperAdminViaSupabase(
      {
        countryCode: 'es',
        targetEmail: 'Lead.ES@idemo.travel',
        active: true,
        canPublishPublic: false,
        notes: 'Spain country head',
      },
      { supabaseClientOverride: mockSupabase }
    );
    assert.equal(csaRes.success, true);
    assert.equal(calls[0].fn, 'idemo_creator_set_country_super_admin_secure');
    assert.equal(calls[0].args.p_country_code, 'ES');
    assert.equal(calls[0].args.p_target_email, 'lead.es@idemo.travel');
    assert.equal(calls[0].args.p_active, true);

    const entRes = await scopeSvc.setCountryPublishEntitlementViaSupabase(
      { countryCode: 'es', allowFranchiseDirectPublish: true, reason: 'Post-activation grant' },
      { supabaseClientOverride: mockSupabase }
    );
    assert.equal(entRes.success, true);
    assert.equal(calls[1].fn, 'idemo_creator_set_country_publish_entitlement_secure');
    assert.equal(calls[1].args.p_allow_franchise_direct_publish, true);
  });

  // =========================================================================
  // 3. COUNTRY TEAM INVITE EDGE FUNCTION (OWN COUNTRY, CROSS-COUNTRY, ESCALATION)
  // =========================================================================

  const makeMockInviteSupabase = (opts: {
    userId: string;
    assignedCountry: string | null;
    isCreator?: boolean;
    isSuperAdmin?: boolean;
    isCountrySuperAdmin?: boolean;
    auditRows: Array<Record<string, any>>;
  }) => ({
    auth: {
      getUser: async (token: string) =>
        token === 'valid-jwt'
          ? { data: { user: { id: opts.userId, app_metadata: {} } }, error: null }
          : { data: { user: null }, error: { message: 'invalid' } },
    },
    rpc: async (fnName: string, params: Record<string, any>) => {
      if (fnName === 'idemo_resolve_country_team_operator_authority_service') {
        const requestedCc = String(params.p_country_code || '').toUpperCase();
        const isOwnCsa = Boolean(opts.isCountrySuperAdmin && opts.assignedCountry === requestedCc);
        const canManage = Boolean(opts.isCreator || opts.isSuperAdmin || isOwnCsa);
        return {
          data: {
            is_active_account: true,
            country_exists: true,
            is_creator: Boolean(opts.isCreator),
            is_super_admin: Boolean(opts.isSuperAdmin),
            is_country_super_admin: isOwnCsa,
            can_manage_country_team: canManage,
            actor_role: opts.isCreator
              ? 'creator'
              : opts.isSuperAdmin
                ? 'super_admin'
                : isOwnCsa
                  ? 'country_super_admin'
                  : 'none',
          },
          error: null,
        };
      }
      if (fnName === 'idemo_record_country_team_invitation_secure') {
        return {
          data: { success: true, invitation_id: '11111111-1111-4111-8111-111111111111' },
          error: null,
        };
      }
      return { data: { success: false, error: 'UNEXPECTED_RPC' }, error: null };
    },
    from: (table: string) => {
      if (table === 'countries') {
        return {
          select: () => ({
            eq: (_col: string, cc: string) => ({
              maybeSingle: async () => ({
                data: { code: cc, name_en: cc === 'ES' ? 'Spain' : 'Italy', public_launch_status: 'STUDIO_DRAFT' },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'audit_logs') {
        return {
          insert: async (row: Record<string, any>) => {
            opts.auditRows.push(row);
            return { error: null };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  });

  await runTest('3.1 Assigned Country Super Admin CAN invite ordinary 5-role staff for OWN country (ES) and audits actor_role=country_super_admin', async () => {
    const auditRows: Array<Record<string, any>> = [];
    const mockSupabase = makeMockInviteSupabase({
      userId: 'csa-es-uid',
      assignedCountry: 'ES',
      isCountrySuperAdmin: true,
      auditRows,
    });

    const req = new Request('https://studio.idemo.test/functions/v1/studio_country_team_invite', {
      method: 'POST',
      headers: {
        authorization: 'Bearer valid-jwt',
        'content-type': 'application/json',
        origin: 'https://studio.idemo.test',
      },
      body: JSON.stringify({
        action: 'dispatch',
        country_code: 'ES',
        email: 'ana.lopez@spainpartner.es',
        display_name: 'Ana Lopez',
        assigned_role: 'curator',
        can_publish_public: false,
      }),
    });

    const resp = await inviteFn.handleCountryTeamInviteRequest(req, {
      supabase: mockSupabase,
      inviteProvider: {
        inviteUserByEmail: async (email: string) => ({
          data: { user: { id: '22222222-2222-4222-8222-222222222222', email } },
          error: null,
        }),
      },
    });
    const json = await resp.json();
    assert.equal(resp.status, 200);
    assert.equal(json.success, true);
    assert.equal(json.status, 'sent');
    assert.equal(auditRows.length, 1);
    assert.equal(auditRows[0].actor_role, 'country_super_admin');
  });

  await runTest('3.2 Assigned Country Super Admin for ES is BLOCKED (403) from inviting staff in foreign country IT', async () => {
    const auditRows: Array<Record<string, any>> = [];
    const mockSupabase = makeMockInviteSupabase({
      userId: 'csa-es-uid',
      assignedCountry: 'ES',
      isCountrySuperAdmin: true,
      auditRows,
    });

    const req = new Request('https://studio.idemo.test/functions/v1/studio_country_team_invite', {
      method: 'POST',
      headers: {
        authorization: 'Bearer valid-jwt',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        action: 'dispatch',
        country_code: 'IT',
        email: 'marco.rossi@italypartner.it',
        assigned_role: 'curator',
      }),
    });

    const resp = await inviteFn.handleCountryTeamInviteRequest(req, {
      supabase: mockSupabase,
      inviteProvider: {
        inviteUserByEmail: async () => {
          throw new Error('Must not dispatch cross-country invite');
        },
      },
    });
    const json = await resp.json();
    assert.equal(resp.status, 403);
    assert.equal(json.error, 'FORBIDDEN');
  });

  await runTest('3.3 Escalation attempt (assigned_role=country_super_admin / super_admin / creator) is BLOCKED with 403 FORBIDDEN_ROLE_ESCALATION', async () => {
    for (const forbiddenRole of ['country_super_admin', 'super_admin', 'creator']) {
      const mockSupabase = makeMockInviteSupabase({
        userId: 'csa-es-uid',
        assignedCountry: 'ES',
        isCountrySuperAdmin: true,
        auditRows: [],
      });
      const req = new Request('https://studio.idemo.test/functions/v1/studio_country_team_invite', {
        method: 'POST',
        headers: {
          authorization: 'Bearer valid-jwt',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          action: 'dispatch',
          country_code: 'ES',
          email: 'escalation.test@spainpartner.es',
          assigned_role: forbiddenRole,
        }),
      });
      const resp = await inviteFn.handleCountryTeamInviteRequest(req, {
        supabase: mockSupabase,
        inviteProvider: {
          inviteUserByEmail: async () => {
            throw new Error('Must not dispatch escalated role');
          },
        },
      });
      const json = await resp.json();
      assert.equal(resp.status, 403);
      assert.equal(json.error, 'FORBIDDEN_ROLE_ESCALATION');
    }
  });

  // =========================================================================
  // 4. PRINCIPLE 40 MEDIA APPROVAL & ROLE DEFINITIONS
  // =========================================================================

  await runTest('4.1 Bulk media approval returns approverAuthorityScope and maps Governance 1.3 forbidden errors clearly', async () => {
    const fakeWebp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00,
      0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
    ]);
    const bundle: any = {
      recommendationId: 'ES-01',
      title: 'Alhambra',
      location: 'Granada',
      mandatoryRoots: true,
      existingImageUrl: '',
      alreadyApproved: false,
      status: 'ready_for_review',
      hero: {
        id: 'hero-1',
        recommendationId: 'ES-01',
        role: 'hero',
        sortOrder: 0,
        zipPath: 'ES-01.webp',
        filename: 'ES-01.webp',
        bytes: fakeWebp,
        byteSize: fakeWebp.byteLength,
        sha256: 'a'.repeat(64),
        previewUrl: '',
        attributionText: 'Photo by Studio',
        creatorName: 'Studio',
        licenseType: 'editorial_owned',
        provenanceSource: 'IDEMO Spain',
        acquisitionMethod: 'commissioned',
        sourceUrl: '',
        altTextEn: 'Alhambra Granada',
        errors: [],
      },
      gallery: [],
      blockers: [],
      warnings: [],
    };

    const okSupabase = {
      storage: {
        from: () => ({ upload: async () => ({ error: null }) }),
      },
      rpc: async (fnName: string) => {
        if (fnName === 'idemo_stage_country_media_asset_secure') return { data: { success: true }, error: null };
        return {
          data: {
            success: true,
            approval_timestamp: '2026-12-27T01:00:00Z',
            approver_authority_scope: 'country_super_admin',
          },
          error: null,
        };
      },
    };
    const okRes = await bulkMedia.commitApprovedRecommendationMediaViaSupabase({
      supabase: okSupabase,
      countryCode: 'ES',
      bundle,
      approvingHuman: 'lead.es@idemo.travel',
    });
    assert.equal(okRes.success, true);
    assert.equal(okRes.approverAuthorityScope, 'country_super_admin');

    const deniedSupabase = {
      storage: {
        from: () => ({ upload: async () => ({ error: null }) }),
      },
      rpc: async (fnName: string) => {
        if (fnName === 'idemo_stage_country_media_asset_secure') return { data: { success: true }, error: null };
        return { data: { success: false, error: 'FORBIDDEN_MEDIA_APPROVAL_AUTHORITY_REQUIRED' }, error: null };
      },
    };
    const deniedRes = await bulkMedia.commitApprovedRecommendationMediaViaSupabase({
      supabase: deniedSupabase,
      countryCode: 'ES',
      bundle,
      approvingHuman: 'curator.es@idemo.travel',
    });
    assert.equal(deniedRes.success, false);
    assert.equal(deniedRes.errorCode, 'FORBIDDEN_MEDIA_APPROVAL_AUTHORITY_REQUIRED');
    assert.match(deniedRes.errorMessage || '', /Country Super Admin/i);
  });

  await runTest('4.2 Ordinary invite role list excludes country_super_admin while role definitions render it cleanly', () => {
    assert.equal(
      onboarding.STUDIO_TEAM_ROLES.some((r) => String(r.id) === 'country_super_admin'),
      false
    );
    const def = onboarding.getStudioRolePlainDefinition('country_super_admin');
    assert.equal(def.label, 'Country Super Admin');
    const err = onboarding.translateValidationIssueToPlainEnglish({
      code: 'FORBIDDEN_CREATOR_ACTIVATION_ONLY',
    });
    assert.match(err.headline, /Global Creator/i);
  });

  // =========================================================================
  // 5. STATIC CONTRACT CHECKS (UI FAIL-CLOSED + EDGE FUNCTION + SQL + GOVERNANCE)
  // =========================================================================

  await runTest('5.1 UI components enforce fail-closed defaults (zero fallback isCreator=true)', () => {
    const drawerSrc = readRepoFile('src/components/studio/StudioBulkMediaImportDrawer.tsx');
    assert.match(drawerSrc, /isCreator = false/);
    assert.match(drawerSrc, /canApproveMedia = false/);
    assert.doesNotMatch(drawerSrc, /isCreator = true/);

    const recsSrc = readRepoFile('src/components/studio/StudioRecommendations.tsx');
    assert.doesNotMatch(recsSrc, /Boolean\(countryScope\.isCreator\) : true/);
    assert.match(recsSrc, /canApproveMedia=\{effectiveCanApproveMedia\}/);

    const pubSrc = readRepoFile('src/components/studio/StudioPublications.tsx');
    assert.match(pubSrc, /activateCountry: Boolean\(isCreator && !isCountryLive\)/);
    assert.match(pubSrc, /Global Creator Required for Initial Activation/);
  });

  await runTest('5.2 editorial_workflow_engine routes /country-releases/* with Bearer auth & maps Governance 1.3 403 codes', () => {
    const edgeSrc = readRepoFile('supabase/functions/editorial_workflow_engine/index.ts');
    assert.match(edgeSrc, /pathname\.includes\("\/country-releases\/"\)/);
    assert.match(edgeSrc, /FORBIDDEN_CREATOR_ACTIVATION_ONLY/);
    assert.match(edgeSrc, /FORBIDDEN_PUBLISH_ENTITLEMENT_REQUIRED/);
    assert.match(edgeSrc, /FORBIDDEN_RELEASE_AUTHORITY_REQUIRED/);
  });

  await runTest('5.3 Forward SQL migration & paired rollback enforce Governance 1.3 invariants, country isolation, and ZZ protection', () => {
    const fwd = readRepoFile('supabase/migrations/20261227010000_franchise_country_super_admin_authority.sql');
    const rb = readRepoFile('supabase/migrations/rollbacks/20261227010000_franchise_country_super_admin_authority_rollback.sql');
    assert.match(fwd, /CREATE OR REPLACE FUNCTION idemo_internal\.user_is_country_super_admin\(/);
    assert.match(fwd, /CREATE OR REPLACE FUNCTION idemo_internal\.user_can_approve_country_media\(/);
    assert.match(fwd, /CREATE OR REPLACE FUNCTION idemo_internal\.user_can_publish_live_country_release\(/);
    assert.match(fwd, /CREATE OR REPLACE FUNCTION public\.idemo_creator_set_country_super_admin_secure\(/);
    assert.match(fwd, /CREATE OR REPLACE FUNCTION public\.idemo_creator_set_country_publish_entitlement_secure\(/);
    assert.match(fwd, /TEST_COUNTRY_LIVE_BLOCKED/);
    assert.match(fwd, /FORBIDDEN_CREATOR_ACTIVATION_ONLY/);
    assert.match(fwd, /INVALID_OR_FOREIGN_STORAGE_PATH/);
    assert.match(rb, /ROLLBACK_PRECONDITION_FAILED/);

    const govVer = readRepoFile('docs/governance/GOVERNANCE_VERSION.md');
    assert.match(govVer, /1\.3/);
  });

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

void main();
