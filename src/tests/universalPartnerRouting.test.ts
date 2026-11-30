/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression verification for universal partner inquiry routing readiness:
 * 1. Verifies 20261026000000_universal_partner_routing_readiness.sql enforces
 *    Principle 39 fail-safe boundaries, revokes internal helper from PUBLIC/anon/authenticated,
 *    backfills ONLY active partners, has zero pg_catalog references (SQL Editor WAF safe),
 *    and routes by priority_rank across both UUID and source_id with 30m SLA.
 * 2. Verifies setPartnerCoveragePriorityRank retries set_partner_coverage_priority_rank_secure
 *    after select_and_release_partner_coverage_secure on first-time assignment and never
 *    masks server QUOTA_EXCEEDED / FORBIDDEN / UNAUTHORIZED rejections.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

function runTests() {
  // 1. Verify SQL migration contracts
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261026000000_universal_partner_routing_readiness.sql'),
    'utf8'
  );

  // Zero pg_catalog references so Supabase SQL Editor Cloudflare WAF never blocks it
  assert.ok(!sql.toLowerCase().includes('pg_catalog'), 'Migration must not reference pg_catalog');

  // Must not reference nonexistent updated_at column on public.partners
  const partnerUpdates = sql.match(/UPDATE\s+public\.partners[\s\S]*?WHERE/gi) || [];
  assert.ok(partnerUpdates.length >= 6, 'Expected partner lifecycle UPDATE statements');
  for (const stmt of partnerUpdates) {
    assert.ok(!/\bupdated_at\b/i.test(stmt), `UPDATE public.partners must not reference updated_at: ${stmt}`);
  }

  // Internal taxonomy helper must be strictly locked down and active-only
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.provision_partner_routing_taxonomy_internal/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.provision_partner_routing_taxonomy_internal\(UUID\) FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /AND p\.status = 'active'::public\.partner_status/i);

  // Lifecycle RPC must preserve Principle 39 gates and call taxonomy helper on activate/enable_routing/reactivate
  assert.match(sql, /'NOT_VERIFIED'/);
  assert.match(sql, /'NOT_ACTIVE'/);
  assert.match(sql, /'CANDIDATE_NOT_REACTIVATABLE'/);
  const helperCalls = sql.match(/PERFORM public\.provision_partner_routing_taxonomy_internal/gi) || [];
  assert.ok(helperCalls.length >= 4, `Expected >=4 taxonomy helper calls across lifecycle + release RPCs, found ${helperCalls.length}`);

  // create_public_inquiry must preserve 30m SLA, dual UUID/source_id match, priority_rank order, and raw_recovery_token
  assert.match(sql, /v_expiry_interval INTERVAL := INTERVAL '30 minutes'/i);
  assert.match(sql, /rpe\.recommendation_id IN \(p_recommendation_id::text, COALESCE\(v_rec_source_id, p_recommendation_id::text\)\)/i);
  assert.match(sql, /SELECT MIN\(rpe\.priority_rank\)/i);
  assert.match(sql, /'raw_recovery_token', v_raw_token/i);

  // 2. Verify partnerService.ts first-click retry & rejection propagation
  const svc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/partnerService.ts'),
    'utf8'
  );
  const fnStart = svc.indexOf('export async function setPartnerCoveragePriorityRank(');
  const fnEnd = svc.indexOf('\nexport ', fnStart + 10);
  const fnBody = svc.slice(fnStart, fnEnd > fnStart ? fnEnd : fnStart + 5000);

  assert.match(fnBody, /const retryRankRes = await supabase\.rpc\('set_partner_coverage_priority_rank_secure'/);
  assert.match(fnBody, /\['QUOTA_EXCEEDED', 'FORBIDDEN', 'UNAUTHORIZED', 'INVALID_RANK'\]/);
  assert.ok(!fnBody.includes('Even if Studio user session token expired, mirror locally'), 'Must not silently fake success when Supabase persistence fails');

  console.log('ALL_UNIVERSAL_PARTNER_ROUTING_CHECKS_PASSED (2/2)');
}

runTests();
