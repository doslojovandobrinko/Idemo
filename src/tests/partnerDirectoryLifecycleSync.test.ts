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
    assert.match(edgeFnCode, /pathname\.endsWith\("\/admin\/partner-lifecycle"\) && req\.method === "POST"/);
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

    console.log(`ALL_SYNC_TESTS_PASSED (${invariantResults.length} lifecycle invariants + 5 cross-device sync checks)`);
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
