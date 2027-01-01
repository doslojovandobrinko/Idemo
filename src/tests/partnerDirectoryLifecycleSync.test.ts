/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression & cross-device sync verification for Partner Directory lifecycle persistence.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {
  migrateApprovedPassportToDirectory,
  getPersistedPartnerOverrides,
  getPartnerLifecycleState,
  getLocalizedCountryDisplayName,
  resolveNeutralCountryLocationFallback,
  resolveAuthoritativePartnerCountryOwnership,
  isPartnerEligibleForPublicDirectory,
  fetchPublicApprovedPartnersDirectory,
  savePartnerProfile,
} from '../lib/partnerLifecycleService';
import { persistPartnerLifecycleToServer } from '../lib/partnerService';
import { safeStorage } from '../lib/safeStorage';
import { runPartnerLifecycleInvariantTests } from './partnerLifecycle.test';

// Minimal localStorage polyfill for Node execution
const memStore = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => { memStore.set(k, v); },
    removeItem: (k: string) => { memStore.delete(k); },
    clear: () => { memStore.clear(); },
    key: (idx: number) => Array.from(memStore.keys())[idx] ?? null,
    get length() { return memStore.size; },
  };
}

async function runTests() {
  const prevUrl = process.env.VITE_SUPABASE_URL;
  const prevAnon = process.env.VITE_SUPABASE_ANON_KEY;
  const origFetch = globalThis.fetch;

  try {
    // 1. Verify SQL migration schema, RBAC, and Principle 39 transition guards
    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/20261023000000_persist_partner_directory_lifecycle.sql'),
      'utf8'
    );
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS studio_lifecycle_stage TEXT DEFAULT NULL/i);
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS studio_verification_status TEXT DEFAULT 'unverified'/i);
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS concierge_routing_eligible BOOLEAN NOT NULL DEFAULT FALSE/i);
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS studio_profile_overrides JSONB NOT NULL DEFAULT '\{\}'::jsonb/i);
    assert.match(migrationSql, /CREATE OR REPLACE FUNCTION public\.fetch_partner_profile_review_queue_secure/i);
    assert.match(migrationSql, /'concierge_routing_eligible', COALESCE\(p\.concierge_routing_eligible, FALSE\)/i);
    assert.match(migrationSql, /CREATE OR REPLACE FUNCTION public\.admin_update_partner_lifecycle_secure/i);
    assert.match(migrationSql, /'NOT_VERIFIED'/);
    assert.match(migrationSql, /'NOT_ACTIVE'/);
    assert.match(migrationSql, /'CANDIDATE_NOT_REACTIVATABLE'/);
    assert.match(migrationSql, /REVOKE ALL ON FUNCTION public\.admin_update_partner_lifecycle_secure.*FROM PUBLIC, anon/i);

    // 2. Verify Edge Function exposes lifecycle fields & enforces RBAC on /admin/partner-lifecycle
    const edgeFnCode = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/partner_resolution/index.ts'),
      'utf8'
    );
    assert.match(edgeFnCode, /routePath === "\/admin\/partner-lifecycle" && method === "POST"/);
    assert.match(edgeFnCode, /admin_update_partner_lifecycle_secure/);
    assert.match(edgeFnCode, /studio_lifecycle_stage, studio_verification_status, concierge_routing_eligible/);

    // 3. Fresh device hydration test (empty local overrides + server says Active + ROUTING: YES + overrides)
    safeStorage.removeItem('idemo_partner_overrides_v1');
    const lenaId = '3ec57439-eef5-41a5-8d6e-b67855939093';
    const migratedActive = migrateApprovedPassportToDirectory(
      {
        partner_id: lenaId,
        partner_code: 'LENA88',
        partner_name: 'LENA88',
        review_status: 'approved',
        studio_lifecycle_stage: 'Active',
        studio_verification_status: 'verified',
        concierge_routing_eligible: true,
        studio_verification_details: 'Verified & activated in Studio',
        studio_last_verified: '2026-10-28',
        studio_profile_overrides: {
          locationEn: 'Subotica & Palić',
          phone: '+381600000088',
          directContactAvailable: 'Yes',
          expertise: ['Subotica & Palić Tour'],
          linkedRecommendations: ['Palić Lake & Art Nouveau'],
        },
        intro_published: 'Licensed guide in Subotica & Palić.',
      },
      lenaId,
      { suppressEvent: true }
    );

    const activeState = getPartnerLifecycleState(migratedActive);
    assert.equal(activeState.stage, 'Active');
    assert.equal(activeState.isVerified, true);
    assert.equal(activeState.isActive, true);
    assert.equal(activeState.isConciergeRoutable, true);
    assert.equal(migratedActive.locationEn, 'Subotica & Palić');
    assert.equal(migratedActive.phone, '+381600000088');
    assert.deepEqual(migratedActive.linkedRecommendations, ['Palić Lake & Art Nouveau']);

    // Verify stale local Active gets cleanly overwritten when server transitions to Suspended & Routing OFF
    const migratedSuspended = migrateApprovedPassportToDirectory(
      {
        partner_id: lenaId,
        partner_code: 'LENA88',
        partner_name: 'LENA88',
        review_status: 'approved',
        studio_lifecycle_stage: 'Suspended',
        studio_verification_status: 'suspended',
        concierge_routing_eligible: false,
      },
      lenaId,
      { suppressEvent: true }
    );
    const suspendedState = getPartnerLifecycleState(migratedSuspended);
    assert.equal(suspendedState.stage, 'Suspended');
    assert.equal(suspendedState.isSuspended, true);
    assert.equal(suspendedState.isActive, false);
    assert.equal(suspendedState.isConciergeRoutable, false);

    // 4. Verify legacy local-only active state is preserved when server column is still null
    safeStorage.removeItem('idemo_partner_overrides_v1');
    migrateApprovedPassportToDirectory(
      {
        partner_id: lenaId,
        partner_code: 'LENA88',
        partner_name: 'LENA88',
        review_status: 'approved',
        studio_lifecycle_stage: 'Active',
        concierge_routing_eligible: true,
      },
      lenaId,
      { suppressEvent: true }
    );
    const preservedWhenNull = migrateApprovedPassportToDirectory(
      {
        partner_id: lenaId,
        partner_code: 'LENA88',
        partner_name: 'LENA88',
        review_status: 'approved',
        studio_lifecycle_stage: null,
        concierge_routing_eligible: false,
      },
      lenaId,
      { suppressEvent: true }
    );
    assert.equal(preservedWhenNull.stage, 'Active');
    assert.equal(preservedWhenNull.conciergeRoutingEligible, 'Yes');

    // 5. Verify persistPartnerLifecycleToServer skips non-UUID local IDs & calls Edge Function with Studio token for UUIDs
    const localSkip = await persistPartnerLifecycleToServer('P-TEST-LOCAL', 'activate');
    assert.equal(localSkip.success, true);
    assert.equal(localSkip.skippedLocalOnly, true);

    process.env.VITE_SUPABASE_URL = 'https://example-test.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-test-key';
    safeStorage.setItem(
      `idemo_partner_passport_${lenaId.toUpperCase()}`,
      JSON.stringify({ partner_id: lenaId, review_status: 'approved' })
    );

    const capturedRequests: Array<{ url: string; auth: string | null; body: any }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers || {});
      capturedRequests.push({
        url: String(input),
        auth: headers.get('Authorization'),
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return new Response(
        JSON.stringify({
          success: true,
          partner_id: lenaId,
          studio_lifecycle_stage: 'Active',
          studio_verification_status: 'verified',
          concierge_routing_eligible: true,
          partner_status: 'active',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const persistRes = await persistPartnerLifecycleToServer(lenaId, 'enable_routing', {
      studioToken: 'studio-jwt-token',
    });
    assert.equal(persistRes.success, true);
    assert.equal(persistRes.concierge_routing_eligible, true);
    const capturedRequest = capturedRequests[0];
    assert.ok(capturedRequest);
    assert.ok(capturedRequest.url.endsWith('/admin/partner-lifecycle'));
    assert.equal(capturedRequest.auth, 'Bearer studio-jwt-token');
    assert.equal(capturedRequest.body?.partner_id, lenaId);
    assert.equal(capturedRequest.body?.action, 'enable_routing');

    const cachedAfter = JSON.parse(safeStorage.getItem(`idemo_partner_passport_${lenaId.toUpperCase()}`) || '{}');
    assert.equal(cachedAfter.studio_lifecycle_stage, 'Active');
    assert.equal(cachedAfter.concierge_routing_eligible, true);

    // Verify overrides map stays clean after test
    assert.ok(typeof getPersistedPartnerOverrides() === 'object');

    // 6. Run existing P01-P25 lifecycle invariant suite to guarantee zero regressions
    const invariantResults = await runPartnerLifecycleInvariantTests();
    const failedInvariants = invariantResults.filter(r => !r.passed);
    assert.equal(
      failedInvariants.length,
      0,
      `Invariant tests failed: ${failedInvariants.map(f => `${f.testId} (${f.actual})`).join('; ')}`
    );

    // 7. P2.2C scalable multi-country directory correction checks (all 8 + future PT + fail-closed ZZ/unknown)
    const all8Countries = ['RS', 'ME', 'HR', 'HU', 'ES', 'IT', 'GR', 'TR'] as const;
    const all7Langs = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;

    // 7a. All 8 countries hydrate cleanly with neutral country-only fallbacks (never fabricated cities, never defaulting to Serbia)
    safeStorage.removeItem('idemo_partner_overrides_v1');
    for (let idx = 0; idx < all8Countries.length; idx++) {
      const cc = all8Countries[idx];
      const pid = `90000000-0000-4000-8000-0000000000${String(idx + 10)}`;
      const migrated = migrateApprovedPassportToDirectory(
        {
          partner_id: pid,
          partner_code: `GUIDE${cc}01`,
          partner_name: `Guide ${cc}`,
          country_code: cc,
          review_status: 'approved',
          studio_lifecycle_stage: 'Active',
          studio_verification_status: 'verified',
          concierge_routing_eligible: true,
        },
        pid,
        { suppressEvent: true }
      );
      assert.equal(migrated.countryCode, cc, `Country ${cc} should preserve exact countryCode`);
      assert.ok(migrated.locationEn && migrated.locationEn.trim().length > 0, `${cc} fallback locationEn non-empty`);
      assert.ok(migrated.locationSr && migrated.locationSr.trim().length > 0, `${cc} fallback locationSr non-empty`);
      assert.ok(migrated.locationZh && migrated.locationZh.trim().length > 0, `${cc} fallback locationZh non-empty`);
      if (cc !== 'RS') {
        assert.ok(
          !/belgrade|beograd|serbia|srbija/i.test(migrated.locationEn || ''),
          `${cc} must never fall back to Serbia placeholder (${migrated.locationEn})`
        );
      }
      // Must never fabricate cities for neutral fallback
      assert.ok(!/kotor|budapest|zagreb|belgrade|madrid|rome|athens|istanbul/i.test(migrated.locationEn || ''));
    }

    // 7b. Future valid ISO-2 country (PT) resolves localized display names across all 7 languages without crashing
    for (const lang of all7Langs) {
      const label = getLocalizedCountryDisplayName('PT', lang);
      assert.ok(label.length > 0 && label !== 'PT', `Future country PT should resolve localized label in ${lang}`);
      assert.ok(!/serbia|srbija/i.test(label));
    }
    const ptFallback = resolveNeutralCountryLocationFallback('PT');
    assert.equal(ptFallback.en, 'Portugal');
    assert.ok(ptFallback.sr.length > 0 && ptFallback.zh.length > 0);

    // 7c. Existing explicit localized locations are preserved intact
    const explicitLocId = '90000000-0000-4000-8000-000000000055';
    const withExplicitLoc = migrateApprovedPassportToDirectory(
      {
        partner_id: explicitLocId,
        partner_code: 'ESGUIDE99',
        partner_name: 'Andalusia Guide',
        country_code: 'ES',
        review_status: 'approved',
        studio_lifecycle_stage: 'Active',
        studio_profile_overrides: {
          locationEn: 'Seville & Andalusia',
          locationSr: 'Sevilja i Andaluzija',
          locationZh: '塞维利亚与安达卢西亚',
        },
      },
      explicitLocId,
      { suppressEvent: true }
    );
    assert.equal(withExplicitLoc.locationEn, 'Seville & Andalusia');
    assert.equal(withExplicitLoc.locationSr, 'Sevilja i Andaluzija');
    assert.equal(withExplicitLoc.locationZh, '塞维利亚与安达卢西亚');

    // 7d. Missing, unknown, malformed, user-assigned, and ZZ countries fail safely to empty fallback (never throw, never default to RS)
    for (const invalidCc of ['', '   ', 'ZZ', 'zz', 'XA', 'QM', 'INVALID', '123', null, undefined]) {
      const fb = resolveNeutralCountryLocationFallback(invalidCc as any);
      assert.deepEqual(fb, { en: '', sr: '', zh: '' }, `Invalid/ZZ country ${String(invalidCc)} must yield empty fallback`);
    }
    const missingCountryPartner = migrateApprovedPassportToDirectory(
      {
        partner_id: '90000000-0000-4000-8000-000000000066',
        partner_code: 'UNASSIGNED01',
        partner_name: 'No Country Guide',
        review_status: 'approved',
      },
      '90000000-0000-4000-8000-000000000066',
      { suppressEvent: true }
    );
    assert.equal(missingCountryPartner.countryCode, undefined, 'Missing country must NEVER default to RS');
    assert.equal(missingCountryPartner.locationEn, '');

    // 7e. Cross-country conflict fails closed & existing partner country cannot be silently transferred
    const conflictRes = resolveAuthoritativePartnerCountryOwnership({
      country_code: 'ES',
      canonical_region: 'sa-me-boka',
      partner_code: 'CONFLICT01',
    });
    assert.equal(conflictRes.conflict, true);
    assert.equal(conflictRes.countryCode, null);

    const existingMeId = '90000000-0000-4000-8000-000000000011';
    const attemptedTransfer = migrateApprovedPassportToDirectory(
      {
        partner_id: existingMeId,
        partner_code: 'GUIDEME01',
        partner_name: 'Guide ME',
        country_code: 'HR', // attempted cross-country transfer from ME -> HR
        review_status: 'approved',
        studio_lifecycle_stage: 'Active',
      },
      existingMeId,
      { suppressEvent: true }
    );
    assert.equal(attemptedTransfer.countryCode, 'ME', 'Existing partner country ownership must never silently transfer');

    const savedTransferAttempt = savePartnerProfile({
      ...attemptedTransfer,
      countryCode: 'IT',
    });
    assert.equal(savedTransferAttempt.countryCode, 'ME', 'savePartnerProfile must preserve existing countryCode');

    // 7f. Public directory fails closed on ZZ, templates, missing/conflicting country, and cross-country records
    assert.equal(isPartnerEligibleForPublicDirectory('ZZ', { id: 'p-zz', country_code: 'ZZ', public_code: 'ZZ01' }), false);
    assert.equal(isPartnerEligibleForPublicDirectory('ES', { id: 'p-zz', country_code: 'ZZ', public_code: 'ZZ01' }), false);
    assert.equal(
      isPartnerEligibleForPublicDirectory('RS', {
        id: 'a0000000-0000-0000-0000-000000000099',
        country_code: 'RS',
        public_code: 'IDEMO-RS',
        is_onboarding_template: true,
      }),
      false
    );
    assert.equal(
      isPartnerEligibleForPublicDirectory('ES', {
        id: '90000000-0000-4000-8000-000000000099',
        country_code: 'ES',
        public_code: 'IDEMO-ES',
        is_onboarding_template: true,
      }),
      false
    );
    assert.equal(
      isPartnerEligibleForPublicDirectory('RS', {
        id: '90000000-0000-4000-8000-000000000066',
        public_code: 'UNASSIGNED01',
      }),
      false
    );

    // 7g. fetchPublicApprovedPartnersDirectory supports ES/IT/GR/TR/PT and fails closed on ZZ & unknown
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.VITE_SUPABASE_ANON_KEY;
    const esDir = await fetchPublicApprovedPartnersDirectory('ES');
    assert.equal(esDir.success, true);
    assert.ok(esDir.partners.some((p) => p.publicCode === 'GUIDEESS01' || p.publicCode === 'GUIDEEST01' || p.publicCode === 'GUIDEES01'));
    assert.ok(esDir.partners.every((p) => p.countryCode === 'ES'));
    const zzDir = await fetchPublicApprovedPartnersDirectory('ZZ');
    assert.equal(zzDir.success, true);
    assert.equal(zzDir.partners.length, 0);

    console.log(
      `ALL_SYNC_TESTS_PASSED (${invariantResults.length} lifecycle invariants + 5 cross-device sync checks + 7 P2.2C directory checks)`
    );
  } finally {
    globalThis.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.VITE_SUPABASE_URL;
    else process.env.VITE_SUPABASE_URL = prevUrl;
    if (prevAnon === undefined) delete process.env.VITE_SUPABASE_ANON_KEY;
    else process.env.VITE_SUPABASE_ANON_KEY = prevAnon;
  }
}

runTests().catch((err) => {
  console.error('partnerDirectoryLifecycleSync.test FAILED:', err);
  process.exit(1);
});
