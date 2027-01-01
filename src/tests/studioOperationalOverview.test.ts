/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — STUDIO OPERATIONAL OVERVIEW ("At a glance") & CREATOR ONBOARDING CONTROLS TEST SUITE
 * Verifies:
 *   1. Global Creator consolidated visibility & single-country filtering
 *   2. Generic Super Admin blocked from global overview & Creator onboarding controls
 *   3. Country Super Admin & restricted roles strict country/category isolation (zero cross-country browser fetches)
 *   4. Fail-closed authority checks on missing/unauthenticated/local_fallback/revoked scope
 *   5. Account & country switch fingerprint invalidation
 *   6. ZZ and synthetic/template test record exclusion
 *   7. Deterministic classification, deduplication, real timestamps only, UNKNOWN never disguised as 0
 *   8. Direct navigation targets into existing Studio tabs/sub-tabs
 *   9. Creator partner onboarding RPC wrappers (all 4 actions, PIN validation, zero plaintext PIN leakage)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveStudioOverviewAuthority,
  loadStudioOperationalOverview,
  type StudioOverviewDataAdapters,
} from '../lib/studioOperationalOverviewService';
import {
  creatorProvisionOnboardingTemplate,
  creatorRevokeOnboardingTemplate,
  creatorRotateOnboardingTemplatePin,
  creatorSetCountryPartnerOnboarding,
  expectedCountryOnboardingCode,
  fetchCreatorCountryOnboardingStatuses,
  isVerifiedGlobalCreatorScope,
  validateOnboardingTemplatePin,
} from '../lib/creatorPartnerOnboardingAdminService';
import type { StudioCountryScopeResult, StudioCountryAccessEntry } from '../lib/studioCountryScopeService';
import type { StudioUserSession } from '../components/studio/types';
import { scanDestinationHealth } from '../lib/idemo007v2/destinationHealthService';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';

function makeCountryEntry(
  code: string,
  nameEn: string,
  overrides?: Partial<StudioCountryAccessEntry>
): StudioCountryAccessEntry {
  return {
    countryCode: code as any,
    slug: nameEn.toLowerCase() as any,
    nameEn,
    publicLaunchStatus: 'LIVE',
    allowFranchiseDirectPublish: false,
    isTestCountry: code === 'ZZ',
    canPublishPublic: true,
    assignedRole: 'country_super_admin',
    isCountrySuperAdmin: false,
    ...overrides,
  };
}

const ALL_COUNTRIES_WITH_ZZ: StudioCountryAccessEntry[] = [
  makeCountryEntry('RS', 'Serbia'),
  makeCountryEntry('ES', 'Spain'),
  makeCountryEntry('IT', 'Italy'),
  makeCountryEntry('GR', 'Greece'),
  makeCountryEntry('TR', 'Turkey'),
  makeCountryEntry('ME', 'Montenegro'),
  makeCountryEntry('HR', 'Croatia'),
  makeCountryEntry('HU', 'Hungary'),
  makeCountryEntry('ZZ', 'Test Country', { isTestCountry: true, publicLaunchStatus: 'STUDIO_DRAFT' }),
];

const CREATOR_SESSION: StudioUserSession = {
  email: 'creator@idemo.travel',
  name: 'Global Creator',
  role: 'Super Admin',
  authenticatedAt: '2026-12-30T08:00:00.000Z',
};

const CREATOR_SCOPE: StudioCountryScopeResult = {
  authenticated: true,
  isSuperAdmin: true,
  isCreator: true,
  allowedCountries: ALL_COUNTRIES_WITH_ZZ,
  source: 'supabase',
  migrationPending: false,
};

const GENERIC_SUPER_ADMIN_SESSION: StudioUserSession = {
  email: 'admin@idemo.travel',
  name: 'Generic Super Admin',
  role: 'Super Admin',
  authenticatedAt: '2026-12-30T08:00:00.000Z',
};

const GENERIC_SUPER_ADMIN_SCOPE: StudioCountryScopeResult = {
  authenticated: true,
  isSuperAdmin: true,
  isCreator: false,
  allowedCountries: [makeCountryEntry('RS', 'Serbia'), makeCountryEntry('ES', 'Spain')],
  source: 'supabase',
  migrationPending: false,
};

const COUNTRY_ADMIN_SESSION: StudioUserSession = {
  email: 'rs-admin@idemo.travel',
  name: 'Serbia Admin',
  role: 'Super Admin',
  authenticatedAt: '2026-12-30T08:00:00.000Z',
};

const COUNTRY_ADMIN_RS_SCOPE: StudioCountryScopeResult = {
  authenticated: true,
  isSuperAdmin: false,
  isCreator: false,
  allowedCountries: [
    makeCountryEntry('RS', 'Serbia', {
      assignedRole: 'country_super_admin',
      isCountrySuperAdmin: true,
    }),
  ],
  source: 'supabase',
  migrationPending: false,
};

const PARTNER_MANAGER_ES_SESSION: StudioUserSession = {
  email: 'es-pm@idemo.travel',
  name: 'Spain Partner Manager',
  role: 'Partner Manager',
  authenticatedAt: '2026-12-30T08:00:00.000Z',
};

const PARTNER_MANAGER_ES_SCOPE: StudioCountryScopeResult = {
  authenticated: true,
  isSuperAdmin: false,
  isCreator: false,
  allowedCountries: [makeCountryEntry('ES', 'Spain', { assignedRole: 'partner_manager' })],
  source: 'supabase',
  migrationPending: false,
};

const TRANSLATOR_RS_SESSION: StudioUserSession = {
  email: 'rs-translator@idemo.travel',
  name: 'Serbia Translator',
  role: 'Translator',
  authenticatedAt: '2026-12-30T08:00:00.000Z',
};

const TRANSLATOR_RS_SCOPE: StudioCountryScopeResult = {
  authenticated: true,
  isSuperAdmin: false,
  isCreator: false,
  allowedCountries: [makeCountryEntry('RS', 'Serbia', { assignedRole: 'translator' })],
  source: 'supabase',
  migrationPending: false,
};

const NOW_MS = Date.parse('2026-12-30T12:00:00.000Z');

async function runTests() {
  let passed = 0;

  // --------------------------------------------------------------------------
  // TEST 1: Global Creator authority excludes ZZ and supports ALL + single country
  // --------------------------------------------------------------------------
  {
    const authAll = resolveStudioOverviewAuthority({
      session: CREATOR_SESSION,
      countryScope: CREATOR_SCOPE,
      activeCountryCode: 'RS',
      requestedScope: 'ALL',
    });
    assert.equal(authAll.authorized, true);
    assert.equal(authAll.canViewGlobal, true);
    assert.equal(authAll.effectiveScope, 'ALL');
    assert.equal(authAll.selectableCountries.length, 8);
    assert.equal(authAll.targetCountryCodes.includes('ZZ' as any), false);

    const authEs = resolveStudioOverviewAuthority({
      session: CREATOR_SESSION,
      countryScope: CREATOR_SCOPE,
      activeCountryCode: 'RS',
      requestedScope: 'ES',
    });
    assert.equal(authEs.effectiveScope, 'ES');
    assert.deepEqual(authEs.targetCountryCodes, ['ES']);
    assert.notEqual(authAll.authorityFingerprint, authEs.authorityFingerprint);
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 2: Generic Super Admin (non-Creator) CANNOT access global overview or Creator controls
  // --------------------------------------------------------------------------
  {
    const authSuper = resolveStudioOverviewAuthority({
      session: GENERIC_SUPER_ADMIN_SESSION,
      countryScope: GENERIC_SUPER_ADMIN_SCOPE,
      activeCountryCode: 'RS',
      requestedScope: 'ALL',
    });
    assert.equal(authSuper.authorized, true);
    assert.equal(authSuper.canViewGlobal, false, 'Generic Super Admin must NEVER receive canViewGlobal');
    assert.equal(authSuper.effectiveScope, 'RS');
    assert.deepEqual(authSuper.targetCountryCodes, ['RS']);
    assert.equal(isVerifiedGlobalCreatorScope(GENERIC_SUPER_ADMIN_SCOPE), false);
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 3: Fail-closed authority checks (local_fallback, unauthenticated, out-of-scope country, ZZ)
  // --------------------------------------------------------------------------
  {
    const fallbackScope: StudioCountryScopeResult = {
      ...CREATOR_SCOPE,
      source: 'local_fallback',
    };
    assert.equal(
      resolveStudioOverviewAuthority({
        session: CREATOR_SESSION,
        countryScope: fallbackScope,
        activeCountryCode: 'RS',
      }).authorized,
      false
    );

    const unauthScope: StudioCountryScopeResult = {
      ...CREATOR_SCOPE,
      authenticated: false,
    };
    assert.equal(
      resolveStudioOverviewAuthority({
        session: CREATOR_SESSION,
        countryScope: unauthScope,
        activeCountryCode: 'RS',
      }).authorized,
      false
    );

    // Country Admin assigned only to RS trying to view ES fails closed
    assert.equal(
      resolveStudioOverviewAuthority({
        session: COUNTRY_ADMIN_SESSION,
        countryScope: COUNTRY_ADMIN_RS_SCOPE,
        activeCountryCode: 'ES',
      }).authorized,
      false
    );

    // ZZ-only scope fails closed
    assert.equal(
      resolveStudioOverviewAuthority({
        session: COUNTRY_ADMIN_SESSION,
        countryScope: {
          ...COUNTRY_ADMIN_RS_SCOPE,
          allowedCountries: [makeCountryEntry('ZZ', 'Test', { isTestCountry: true })],
        },
        activeCountryCode: 'ZZ',
      }).authorized,
      false
    );
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 4: Country-scoped user NEVER invokes global-only RPCs & withholds them as UNKNOWN
  // --------------------------------------------------------------------------
  {
    let inquiryCalls = 0;
    let proposalCalls = 0;
    const requestedPeCountries: string[] = [];
    const requestedPrivCountries: string[] = [];
    const requestedPrCountries: string[] = [];

    const adapters: StudioOverviewDataAdapters = {
      getAccessToken: async () => 'valid-jwt',
      fetchPassports: async () => ({
        success: true,
        profiles: [
          {
            partner_id: 'p-es-1',
            partner_code: 'ES-GUIDE-1',
            partner_name: 'Elena Madrid',
            country_code: 'ES',
            review_status: 'pending_review',
            submitted_at: '2026-12-29T10:00:00.000Z',
          } as any,
          // Foreign country record injected by adversarial mock must still never leak
          {
            partner_id: 'p-rs-99',
            partner_code: 'RS-GUIDE-9',
            partner_name: 'Belgrade Guide',
            country_code: 'RS',
            review_status: 'pending_review',
            submitted_at: '2026-12-29T10:00:00.000Z',
          } as any,
        ],
      }),
      fetchInquiries: async () => {
        inquiryCalls += 1;
        return { success: true, items: [] };
      },
      fetchEditorialProposals: async () => {
        proposalCalls += 1;
        return { success: true, proposals: [] };
      },
      fetchPrivateEscapes: async (cc) => {
        requestedPeCountries.push(cc);
        return {
          success: true,
          offers: [
            {
              id: 'pe-es-1',
              public_code: 'PE-ES-001',
              country_code: 'ES',
              status: 'submitted',
              updated_at: '2026-12-30T09:00:00.000Z',
              partners: { name: 'Finca Sol', is_onboarding_template: false },
            },
          ],
        };
      },
      fetchPrivateOpenings: async (cc) => {
        requestedPrivCountries.push(cc);
        return { success: true, privileges: [] };
      },
      fetchPersonalRequests: async (_token, cc) => {
        requestedPrCountries.push(cc);
        return {
          success: true,
          requests: [
            {
              id: 'pr-es-1',
              public_reference_code: 'PR-ES-42',
              country_code: 'ES',
              destination_label: 'Seville',
              status: 'open',
              proposal_count: 0,
              expires_at: '2026-12-30T12:45:00.000Z', // 45 min remaining -> genuine urgent deadline
              created_at: '2026-12-29T12:00:00.000Z',
            },
          ],
        };
      },
    };

    const snap = await loadStudioOperationalOverview({
      session: PARTNER_MANAGER_ES_SESSION,
      countryScope: PARTNER_MANAGER_ES_SCOPE,
      activeCountryCode: 'ES',
      requestedScope: 'ALL', // Attempted escalation to ALL must be ignored!
      nowMs: NOW_MS,
      adapters,
    });

    assert.equal(snap.authority.canViewGlobal, false);
    assert.equal(snap.authority.effectiveScope, 'ES');
    assert.equal(inquiryCalls, 0, 'Non-Creator must NEVER invoke global inquiry RPC');
    assert.equal(proposalCalls, 0, 'Partner Manager must NEVER invoke editorial proposals RPC');
    assert.deepEqual(requestedPeCountries, ['ES']);
    assert.deepEqual(requestedPrivCountries, ['ES']);
    assert.deepEqual(requestedPrCountries, ['ES']);
    assert.equal(snap.counts.urgent, 1);
    assert.equal(snap.counts.pending, 2); // 1 ES passport + 1 ES private escape (RS passport excluded!)
    assert.equal(snap.items.pending.every((i) => i.countryCode === 'ES'), true);
    const withheldInquiry = snap.sources.find((s) => s.category === 'visitor_inquiries');
    assert.equal(withheldInquiry?.availability, 'withheld_scope');
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 5: Global Creator full classification, deduplication, synthetic exclusion & navigation targets
  // --------------------------------------------------------------------------
  {
    const adapters: StudioOverviewDataAdapters = {
      getAccessToken: async () => 'creator-jwt',
      fetchPassports: async () => ({
        success: true,
        profiles: [
          {
            partner_id: 'p-it-1',
            partner_code: 'IT-HOST-1',
            partner_name: 'Casa Toscana',
            country_code: 'IT',
            review_status: 'pending_review',
            submitted_at: '2026-12-29T12:00:00.000Z',
          } as any,
          {
            partner_id: 'p-rs-approved',
            partner_code: 'RS-HOST-2',
            partner_name: 'Danube Guide',
            country_code: 'RS',
            review_status: 'approved',
            reviewed_at: '2026-12-25T10:00:00.000Z',
          } as any,
          // Older than 30 days -> excluded from recent resolved window
          {
            partner_id: 'p-rs-old',
            partner_code: 'RS-HOST-OLD',
            partner_name: 'Old Guide',
            country_code: 'RS',
            review_status: 'approved',
            reviewed_at: '2026-10-01T10:00:00.000Z',
          } as any,
          // Template / synthetic / ZZ -> excluded
          {
            partner_id: 'p-tpl',
            partner_code: 'IDEMO-RS',
            partner_name: 'IDEMO Onboarding (RS)',
            country_code: 'RS',
            review_status: 'pending_review',
          } as any,
          {
            partner_id: 'p-zz',
            partner_code: 'ZZ-TEST-1',
            partner_name: 'Smoke Test Partner',
            country_code: 'ZZ',
            review_status: 'pending_review',
          } as any,
        ],
      }),
      fetchInquiries: async () => ({
        success: true,
        items: [
          // Duplicate dispatch rows for SAME inquiry_id -> must be counted ONCE
          {
            inquiry_id: 'inq-rs-1',
            public_reference_code: 'IDM-RS-101',
            inquiry_status: 'matching',
            match_status: 'offered',
            country_code: 'RS',
            recommendation_title: 'Belgrade Private Architecture Walk',
            expires_at: '2026-12-30T11:15:00.000Z', // 45 min overdue
            inquiry_created_at: '2026-12-30T10:45:00.000Z',
          } as any,
          {
            inquiry_id: 'inq-rs-1',
            public_reference_code: 'IDM-RS-101',
            inquiry_status: 'matching',
            match_status: 'declined',
            country_code: 'RS',
            recommendation_title: 'Belgrade Private Architecture Walk',
            expires_at: '2026-12-30T11:00:00.000Z',
            inquiry_created_at: '2026-12-30T10:45:00.000Z',
          } as any,
          // Confirmed within 30 days -> resolved
          {
            inquiry_id: 'inq-gr-2',
            public_reference_code: 'IDM-GR-202',
            inquiry_status: 'confirmed',
            match_status: 'selected',
            country_code: 'GR',
            recommendation_title: 'Athens Acropolis Dawn Tour',
            partner_responded_at: '2026-12-28T14:00:00.000Z',
            inquiry_created_at: '2026-12-28T13:30:00.000Z',
          } as any,
        ],
      }),
      fetchPrivateEscapes: async () => ({ success: true, offers: [] }),
      fetchPrivateOpenings: async () => ({ success: true, privileges: [] }),
      fetchPersonalRequests: async () => ({ success: true, requests: [] }),
      fetchEditorialProposals: async () => ({
        success: true,
        proposals: [
          {
            id: 'prop-rs-1',
            partner_name: 'Fruška Winery',
            review_state: 'pending_review',
            created_at: '2026-12-29T18:00:00.000Z',
            proposed_rec_payload: { title: 'Sremski Karlovci Cellar Tasting', country_code: 'RS' },
          },
        ],
      }),
    };

    const snap = await loadStudioOperationalOverview({
      session: CREATOR_SESSION,
      countryScope: CREATOR_SCOPE,
      activeCountryCode: 'RS',
      requestedScope: 'ALL',
      nowMs: NOW_MS,
      adapters,
    });

    assert.equal(snap.counts.urgent, 1, 'Duplicate inquiry dispatch rows must count once');
    assert.equal(snap.items.urgent[0].countryCode, 'RS');
    assert.equal(snap.items.urgent[0].timingLabel, '45 min overdue');
    assert.deepEqual(snap.items.urgent[0].target, {
      tab: 'partners',
      partnersSubTab: 'inquiry-monitor',
      countryCode: 'RS',
      itemId: 'inq-rs-1',
    });

    assert.equal(snap.counts.pending, 2); // 1 IT passport + 1 RS editorial proposal (IDEMO-RS & ZZ excluded!)
    assert.equal(snap.counts.resolved, 2); // 1 recent RS passport + 1 recent GR inquiry (old Oct passport excluded!)
    assert.equal(snap.counts.totalClassified, 5);
    assert.equal(snap.availableSourceCount, 6);
    assert.equal(snap.unavailableSourceCount, 0);
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 6: Unavailable/failed sources are marked UNKNOWN and NEVER disguised as 0
  // --------------------------------------------------------------------------
  {
    const failingAdapters: StudioOverviewDataAdapters = {
      getAccessToken: async () => 'creator-jwt',
      fetchPassports: async () => ({ success: false, profiles: [], error: 'Timeout' }),
      fetchInquiries: async () => ({ success: false, items: [], error: 'RPC error' }),
      fetchPrivateEscapes: async () => ({ success: false, offers: [], error: '503' }),
      fetchPrivateOpenings: async () => ({ success: false, privileges: [], error: '503' }),
      fetchPersonalRequests: async () => ({ success: false, requests: [], error: '503' }),
      fetchEditorialProposals: async () => ({ success: false, proposals: [], error: '503' }),
    };

    const snap = await loadStudioOperationalOverview({
      session: CREATOR_SESSION,
      countryScope: CREATOR_SCOPE,
      activeCountryCode: 'RS',
      requestedScope: 'RS',
      nowMs: NOW_MS,
      adapters: failingAdapters,
    });

    assert.equal(snap.availableSourceCount, 0);
    assert.equal(snap.unavailableSourceCount, 6);
    assert.equal(snap.counts.totalClassified, 0);
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 7: Translator role has zero unauthorized fetches & calm zero-alarm state
  // --------------------------------------------------------------------------
  {
    let anyFetchCalled = false;
    const snap = await loadStudioOperationalOverview({
      session: TRANSLATOR_RS_SESSION,
      countryScope: TRANSLATOR_RS_SCOPE,
      activeCountryCode: 'RS',
      nowMs: NOW_MS,
      adapters: {
        getAccessToken: async () => 'jwt',
        fetchPassports: async () => {
          anyFetchCalled = true;
          return { success: true, profiles: [] };
        },
        fetchInquiries: async () => {
          anyFetchCalled = true;
          return { success: true, items: [] };
        },
        fetchPrivateEscapes: async () => {
          anyFetchCalled = true;
          return { success: true, offers: [] };
        },
        fetchPrivateOpenings: async () => {
          anyFetchCalled = true;
          return { success: true, privileges: [] };
        },
        fetchPersonalRequests: async () => {
          anyFetchCalled = true;
          return { success: true, requests: [] };
        },
        fetchEditorialProposals: async () => {
          anyFetchCalled = true;
          return { success: true, proposals: [] };
        },
      },
    });
    assert.equal(anyFetchCalled, false);
    assert.equal(snap.counts.urgent, 0);
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 8: Global Creator Partner Onboarding Controls — code naming, PIN rules, Creator-only gate & all 4 RPCs
  // --------------------------------------------------------------------------
  {
    assert.equal(expectedCountryOnboardingCode('rs'), 'IDEMO-RS');
    assert.equal(expectedCountryOnboardingCode('ES'), 'IDEMO-ES');
    assert.equal(expectedCountryOnboardingCode('ZZ'), null);

    assert.equal(validateOnboardingTemplatePin('1234').valid, false);
    assert.equal(validateOnboardingTemplatePin('0000').valid, false);
    assert.equal(validateOnboardingTemplatePin('4321').valid, false);
    assert.equal(validateOnboardingTemplatePin('7391').valid, true);

    // Non-Creator Super Admin MUST be rejected before any RPC call
    let rpcCalledByNonCreator = false;
    const guardSupabase = {
      rpc: async () => {
        rpcCalledByNonCreator = true;
        return { data: { success: true }, error: null };
      },
    };
    const denied = await creatorSetCountryPartnerOnboarding({
      countryScope: GENERIC_SUPER_ADMIN_SCOPE,
      countryCode: 'RS',
      enabled: true,
      adapter: { supabaseClient: guardSupabase },
    });
    assert.equal(denied.success, false);
    assert.equal(denied.error, 'FORBIDDEN_CREATOR_ONLY');
    assert.equal(rpcCalledByNonCreator, false);

    // Verified Global Creator invokes all 4 deployed RPCs cleanly & NEVER echoes plaintext PIN
    const rpcLog: Array<{ fn: string; args: Record<string, any> }> = [];
    const creatorMockSupabase = {
      from: (table: string) => ({
        select: () => ({
          order: async () =>
            table === 'countries'
              ? {
                  data: [
                    { code: 'RS', name_en: 'Serbia', public_launch_status: 'LIVE', is_test_country: false, partner_onboarding_enabled: false },
                    { code: 'ZZ', name_en: 'Test', public_launch_status: 'STUDIO_DRAFT', is_test_country: true, partner_onboarding_enabled: false },
                  ],
                  error: null,
                }
              : { data: [], error: null },
          eq: async () => ({ data: [], error: null }),
        }),
      }),
      rpc: async (fn: string, args: Record<string, any>) => {
        rpcLog.push({ fn, args });
        if (fn === 'idemo_creator_provision_onboarding_template_secure') {
          return {
            data: { success: true, country_code: args.p_country_code, public_code: args.p_public_code, partner_onboarding_enabled: false },
            error: null,
          };
        }
        if (fn === 'idemo_creator_set_country_partner_onboarding_secure') {
          return {
            data: { success: true, country_code: args.p_country_code, partner_onboarding_enabled: args.p_enabled },
            error: null,
          };
        }
        if (fn === 'idemo_creator_rotate_onboarding_template_pin_secure') {
          return {
            data: { success: true, country_code: args.p_country_code, revoked_sessions_count: 1 },
            error: null,
          };
        }
        if (fn === 'idemo_creator_revoke_onboarding_template_secure') {
          return {
            data: { success: true, country_code: args.p_country_code, partner_onboarding_enabled: false, status: 'suspended', revoked_sessions_count: 1 },
            error: null,
          };
        }
        return { data: null, error: { message: 'Unknown RPC' } };
      },
    };

    const statusRead = await fetchCreatorCountryOnboardingStatuses(CREATOR_SCOPE, {
      supabaseClient: creatorMockSupabase,
      fetchPublicAvailability: async () => ({ ok: true, available: false }),
    });
    assert.equal(statusRead.authorized, true);
    assert.equal(statusRead.rows.some((r) => r.countryCode === ('ZZ' as any)), false);
    const rsRow = statusRead.rows.find((r) => r.countryCode === 'RS');
    assert.equal(rsRow?.onboardingCode, 'IDEMO-RS');
    assert.equal(rsRow?.onboardingEnabled, false);
    assert.equal(rsRow?.templateStatus, 'unknown'); // Never fabricated when RLS hides partners rows!

    const secretPin = '7391';
    const provRes = await creatorProvisionOnboardingTemplate({
      countryScope: CREATOR_SCOPE,
      countryCode: 'RS',
      initialPin: secretPin,
      adapter: { supabaseClient: creatorMockSupabase },
    });
    assert.equal(provRes.success, true);
    assert.equal(provRes.message.includes(secretPin), false, 'Plaintext PIN must NEVER appear in returned message');

    const enableRes = await creatorSetCountryPartnerOnboarding({
      countryScope: CREATOR_SCOPE,
      countryCode: 'RS',
      enabled: true,
      adapter: { supabaseClient: creatorMockSupabase },
    });
    assert.equal(enableRes.success, true);
    assert.equal(enableRes.partnerOnboardingEnabled, true);

    const nextPin = '8426';
    const rotRes = await creatorRotateOnboardingTemplatePin({
      countryScope: CREATOR_SCOPE,
      countryCode: 'RS',
      newPin: nextPin,
      adapter: { supabaseClient: creatorMockSupabase },
    });
    assert.equal(rotRes.success, true);
    assert.equal(rotRes.message.includes(nextPin), false, 'Rotated plaintext PIN must NEVER appear in returned message');

    const revRes = await creatorRevokeOnboardingTemplate({
      countryScope: CREATOR_SCOPE,
      countryCode: 'RS',
      adapter: { supabaseClient: creatorMockSupabase },
    });
    assert.equal(revRes.success, true);
    assert.equal(revRes.partnerOnboardingEnabled, false);
    assert.equal(revRes.templateStatus, 'suspended');

    assert.deepEqual(
      rpcLog.map((r) => r.fn),
      [
        'idemo_creator_get_partner_onboarding_status_secure',
        'idemo_creator_provision_onboarding_template_secure',
        'idemo_creator_set_country_partner_onboarding_secure',
        'idemo_creator_rotate_onboarding_template_pin_secure',
        'idemo_creator_revoke_onboarding_template_secure',
      ]
    );
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 9: Creator-exclusive read-only onboarding status RPC returns authoritative
  //         Enabled/Disabled, Active/Suspended/Missing, Configured/Not configured
  //         and rejects ZZ & non-Creator callers
  // --------------------------------------------------------------------------
  {
    const statusRpcSupabase = {
      rpc: async (fn: string) => {
        assert.equal(fn, 'idemo_creator_get_partner_onboarding_status_secure');
        return {
          data: {
            success: true,
            countries: [
              {
                country_code: 'RS',
                country_name: 'Serbia',
                public_launch_status: 'LIVE',
                onboarding_code: 'IDEMO-RS',
                onboarding_enabled: false,
                template_status: 'suspended',
                credential_configured: false,
              },
              {
                country_code: 'ES',
                country_name: 'Spain',
                public_launch_status: 'LIVE',
                onboarding_code: 'IDEMO-ES',
                onboarding_enabled: false,
                template_status: 'missing',
                credential_configured: false,
              },
              {
                country_code: 'IT',
                country_name: 'Italy',
                public_launch_status: 'LIVE',
                onboarding_code: 'IDEMO-IT',
                onboarding_enabled: true,
                template_status: 'active',
                credential_configured: true,
              },
              {
                country_code: 'ZZ',
                country_name: 'Synthetic Test',
                public_launch_status: 'STUDIO_DRAFT',
                onboarding_code: 'IDEMO-ZZ',
                onboarding_enabled: false,
                template_status: 'missing',
                credential_configured: false,
              },
            ],
          },
          error: null,
        };
      },
    };

    const res = await fetchCreatorCountryOnboardingStatuses(CREATOR_SCOPE, {
      supabaseClient: statusRpcSupabase,
    });
    assert.equal(res.authorized, true);
    assert.equal(res.rpcSourceUsed, true);
    assert.equal(res.rows.length, 3);
    assert.equal(res.rows.some((r) => r.countryCode === ('ZZ' as any)), false);

    const rs = res.rows.find((r) => r.countryCode === 'RS');
    assert.equal(rs?.onboardingEnabled, false);
    assert.equal(rs?.templateStatus, 'suspended');
    assert.equal(rs?.credentialStatus, 'not_configured');

    const es = res.rows.find((r) => r.countryCode === 'ES');
    assert.equal(es?.onboardingEnabled, false);
    assert.equal(es?.templateStatus, 'missing');
    assert.equal(es?.credentialStatus, 'not_configured');

    const it = res.rows.find((r) => r.countryCode === 'IT');
    assert.equal(it?.onboardingEnabled, true);
    assert.equal(it?.templateStatus, 'active');
    assert.equal(it?.credentialStatus, 'configured');

    // Non-Creator generic Super Admin must be blocked before RPC is ever invoked
    let nonCreatorRpcCalls = 0;
    const denied = await fetchCreatorCountryOnboardingStatuses(GENERIC_SUPER_ADMIN_SCOPE, {
      supabaseClient: {
        rpc: async () => {
          nonCreatorRpcCalls += 1;
          return { data: null, error: null };
        },
      },
    });
    assert.equal(denied.authorized, false);
    assert.equal(nonCreatorRpcCalls, 0);
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 10: Serbia Health Monitor scale-invariant scoring, root-cause grouping,
  //          and non-flooding grouped representation in "At a glance"
  // --------------------------------------------------------------------------
  {
    const rsHealth = scanDestinationHealth({
      id: 'serbia-canonical',
      name: 'Serbia (Canonical Package)',
      serviceAreaCode: 'RS',
      recommendations: INITIAL_RECOMMENDATIONS,
    });

    assert.equal(rsHealth.totalRecommendationsEvaluated, 207);
    assert.equal(rsHealth.summary.blockingCount, 206, 'Genuine INVALID_PROVENANCE findings must NOT be suppressed');
    assert.equal(rsHealth.summary.warningCount, 206, 'Genuine UNASSIGNED_SERVICE_AREA findings must NOT be suppressed');
    assert.equal(rsHealth.summary.infoCount, 191, 'Genuine INCOMPLETE_LOCALIZATION findings must NOT be suppressed');
    assert.equal(rsHealth.status, 'CRITICAL', 'Blocking findings must keep CRITICAL status');
    assert.ok(
      rsHealth.healthScore > 0 && rsHealth.healthScore < 60,
      `Per-recommendation normalized health score should be honest >0 and <60 (got ${rsHealth.healthScore}%)`
    );
    assert.equal(rsHealth.groupedFindings.length, 3, 'All 603 findings collapse cleanly into 3 root-cause groups');

    const provGroup = rsHealth.groupedFindings.find((g) => g.code === 'INVALID_PROVENANCE');
    assert.equal(provGroup?.count, 206);
    assert.ok(provGroup?.diagnosticDetail.includes('200'), 'Must report 200 legacy missing-provenance records');
    assert.ok(provGroup?.diagnosticDetail.includes('6'), 'Must report 6 records missing verificationStatus');

    // Verify "At a glance" represents 206 blocking findings as 1 grouped Urgent row ranked AFTER live SLA alerts
    const snap = await loadStudioOperationalOverview({
      session: CREATOR_SESSION,
      countryScope: CREATOR_SCOPE,
      activeCountryCode: 'RS',
      requestedScope: 'RS',
      nowMs: NOW_MS,
      adapters: {
        getAccessToken: async () => 'creator-jwt',
        fetchPassports: async () => ({ success: true, profiles: [] }),
        fetchInquiries: async () => ({
          success: true,
          items: [
            {
              inquiry_id: 'inq-live-1',
              public_reference_code: 'IDM-RS-LIVE',
              inquiry_status: 'matching',
              match_status: 'offered',
              country_code: 'RS',
              recommendation_title: 'Uvac Meanders',
              expires_at: '2026-12-30T11:30:00.000Z', // 30 min overdue
              inquiry_created_at: '2026-12-30T11:00:00.000Z',
            } as any,
          ],
        }),
        fetchPrivateEscapes: async () => ({ success: true, offers: [] }),
        fetchPrivateOpenings: async () => ({ success: true, privileges: [] }),
        fetchPersonalRequests: async () => ({ success: true, requests: [] }),
        fetchEditorialProposals: async () => ({ success: true, proposals: [] }),
        scanCountryHealth: (cc) => (cc === 'RS' ? rsHealth : null),
      },
    });

    assert.equal(snap.counts.urgent, 2, '1 live overdue inquiry + 1 grouped INVALID_PROVENANCE (NOT 206!)');
    assert.equal(snap.counts.pending, 1, '1 grouped UNASSIGNED_SERVICE_AREA (NOT 206!)');
    assert.equal(snap.items.urgent[0].category, 'visitor_inquiries', 'Live SLA inquiry must always rank before systemic catalog alerts');
    assert.equal(snap.items.urgent[1].category, 'destination_health');
    assert.equal(snap.items.urgent[1].target.tab, 'destinations');
    passed += 1;
  }

  // --------------------------------------------------------------------------
  // TEST 11: Production-schema-aligned migration 20261230150000 & rollback checks
  //          (no public.partners.updated_at, direct public.partner_status enum,
  //           strict c.is_test_country IS FALSE, fail-closed IS NOT TRUE, timestamp > 20261230120718)
  // --------------------------------------------------------------------------
  {
    const forwardPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261230150000_creator_onboarding_status_read_rpc.sql'
    );
    const rollbackPath = path.resolve(
      process.cwd(),
      'supabase/migrations/rollbacks/20261230150000_creator_onboarding_status_read_rpc_rollback.sql'
    );
    const legacyPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261230010000_creator_onboarding_status_read_rpc.sql'
    );

    assert.equal(fs.existsSync(forwardPath), true, 'Migration 20261230150000 must exist');
    assert.equal(fs.existsSync(rollbackPath), true, 'Rollback 20261230150000 must exist');
    assert.equal(fs.existsSync(legacyPath), false, 'Superseded 20261230010000 migration must be removed');

    const forwardSql = fs.readFileSync(forwardPath, 'utf8');
    const rollbackSql = fs.readFileSync(rollbackPath, 'utf8');

    // Strip SQL comments before asserting executable SQL invariants
    const executableSql = forwardSql.replace(/--[^\n]*/g, '');

    assert.equal(/\b(p|tpl)\.updated_at\b/i.test(executableSql), false, 'Must NEVER reference p.updated_at or tpl.updated_at');
    assert.ok(executableSql.includes("= 'active'::public.partner_status"), 'Must use direct public.partner_status enum comparison');
    assert.ok(executableSql.includes('c.is_test_country IS FALSE'), 'Must enforce strict c.is_test_country IS FALSE');
    assert.ok(
      executableSql.includes('idemo_internal.user_is_creator(v_uid) IS NOT TRUE'),
      'Must enforce fail-closed IS NOT TRUE Creator verification'
    );
    assert.ok(executableSql.includes('p.created_at'), 'Must use verified p.created_at');
    assert.ok(executableSql.includes('p.pin_changed_at'), 'Must use verified p.pin_changed_at');
    assert.ok(executableSql.includes('p.pin_reset_at'), 'Must use verified p.pin_reset_at');
    assert.ok(
      rollbackSql.includes('DROP FUNCTION IF EXISTS public.idemo_creator_get_partner_onboarding_status_secure();'),
      'Rollback must cleanly drop only the read-only status RPC'
    );

    // Confirm frontend parses the exact updated RPC response shape cleanly
    const updatedShapeRes = await fetchCreatorCountryOnboardingStatuses(CREATOR_SCOPE, {
      supabaseClient: {
        rpc: async () => ({
          data: {
            success: true,
            countries: [
              {
                country_code: 'RS',
                country_name: 'Serbia',
                public_launch_status: 'LIVE',
                onboarding_code: 'IDEMO-RS',
                onboarding_enabled: false,
                template_status: 'suspended',
                credential_configured: true,
                country_updated_at: '2026-12-30T10:00:00Z',
                template_created_at: '2026-12-29T09:00:00Z',
                template_pin_changed_at: null,
                template_pin_reset_at: '2026-12-29T12:00:00Z',
              },
            ],
          },
          error: null,
        }),
      },
    });
    assert.equal(updatedShapeRes.authorized, true);
    assert.equal(updatedShapeRes.rpcSourceUsed, true);
    assert.equal(updatedShapeRes.rows.length, 1);
    assert.equal(updatedShapeRes.rows[0].countryCode, 'RS');
    assert.equal(updatedShapeRes.rows[0].templateStatus, 'suspended');
    assert.equal(updatedShapeRes.rows[0].credentialStatus, 'configured');
    passed += 1;
  }

  console.log(`PASS: ${passed}/11 Studio Operational Overview & Creator Onboarding Control test groups passed.`);
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
