/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression & security contract verification for the Studio Inquiry Dispatch Monitor.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {
  fetchAdminInquiryDispatchMonitor,
  parseStructuredInquiryNotes,
} from '../lib/partnerService';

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
    // 1. Verify SQL migration enforces SET search_path = '', RBAC, bounded LIMIT, and excludes PII table
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/20261024000000_admin_inquiry_dispatch_monitor.sql'),
      'utf8'
    );
    assert.match(sql, /CREATE OR REPLACE FUNCTION public\.fetch_admin_inquiry_dispatch_log_secure/i);
    assert.match(sql, /SET search_path = ''/i);
    assert.match(sql, /'editoriallead', 'superadmin', 'curator', 'partnermanager'/i);
    assert.match(sql, /LEAST\(GREATEST\(COALESCE\(p_limit, 100\), 1\), 200\)/i);
    assert.ok(!sql.toLowerCase().includes('pg_catalog'), 'Must not reference pg_catalog (blocks Supabase SQL Editor WAF and breaks COALESCE)');
    assert.match(sql, /REVOKE ALL ON FUNCTION public\.fetch_admin_inquiry_dispatch_log_secure.*FROM PUBLIC, anon/i);
    assert.ok(!sql.toLowerCase().includes('inquiry_private_contacts'), 'Must not expose visitor phone/email PII');

    const hotfixSql = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/migrations/20261025000000_fix_admin_inquiry_monitor_coalesce.sql'),
      'utf8'
    );
    assert.match(hotfixSql, /CREATE OR REPLACE FUNCTION public\.fetch_admin_inquiry_dispatch_log_secure/i);
    assert.ok(!hotfixSql.toLowerCase().includes('pg_catalog'), 'Hotfix must not reference pg_catalog');

    // 2. Verify Edge Function /admin/inquiry-monitor route and auth guards
    const edgeFn = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/partner_resolution/index.ts'),
      'utf8'
    );
    assert.match(edgeFn, /pathname\.endsWith\("\/admin\/inquiry-monitor"\) && req\.method === "GET"/);
    assert.match(edgeFn, /fetch_admin_inquiry_dispatch_log_secure/);
    assert.match(edgeFn, /INVALID_PARTNER_ID/);

    // 3. Verify parseStructuredInquiryNotes unpacks structured traveler brief cleanly
    const parsed = parseStructuredInquiryNotes(
      '[Guest: Marko | Party of 2 Adults | Lang: English | Start: 2026-12-05 10:00 | Transport: Own Vehicle | Pickup: Palic Lakefront | ORB Time: 3h | ORB Budget: €120] Interested in Art Nouveau architecture walk.'
    );
    assert.equal(parsed.parsedGuest, 'Marko');
    assert.equal(parsed.parsedParty, '2 Adults');
    assert.equal(parsed.parsedLang, 'English');
    assert.equal(parsed.parsedStart, '2026-12-05 10:00');
    assert.equal(parsed.parsedPickup, 'Palic Lakefront');
    assert.equal(parsed.cleanFreeQuery, 'Interested in Art Nouveau architecture walk.');

    // 4. Verify non-UUID partner filter safely returns empty without making invalid RPC call
    const nonUuidRes = await fetchAdminInquiryDispatchMonitor({ partnerId: 'P-001', status: 'all' });
    assert.equal(nonUuidRes.success, true);
    assert.deepEqual(nonUuidRes.items, []);

    // 5. Verify fetchAdminInquiryDispatchMonitor forwards partner_id + status + Studio token cleanly
    process.env.VITE_SUPABASE_URL = 'https://example-test.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-test-key';
    const lenaId = '3ec57439-eef5-41a5-8d6e-b67855939093';
    const capturedUrls: string[] = [];
    const capturedAuths: Array<string | null> = [];

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrls.push(String(input));
      capturedAuths.push(new Headers(init?.headers || {}).get('Authorization'));
      return new Response(
        JSON.stringify({
          success: true,
          status_filter: 'offered',
          partner_filter: lenaId,
          count: 1,
          summary: { waiting: 1, responded_or_confirmed: 0, needs_assistance: 0 },
          items: [
            {
              inquiry_id: '11111111-1111-1111-1111-111111111111',
              public_reference_code: 'IDM-902-LEN',
              inquiry_status: 'matching',
              recommendation_id: '22222222-2222-2222-2222-222222222222',
              recommendation_title: 'Subotica & Palić Lake',
              service_area: 'Novi Sad & Vojvodina',
              preferred_language: 'English',
              visitor_notes: '[Guest: Ana | Party of 2] Subotica tour request',
              requested_start_at: '2026-12-05T10:00:00Z',
              requested_end_at: '2026-12-05T13:00:00Z',
              inquiry_created_at: '2026-11-29T10:00:00Z',
              match_id: '33333333-3333-3333-3333-333333333333',
              partner_id: lenaId,
              partner_code: 'LENA88',
              partner_name: 'LENA88',
              match_status: 'offered',
              offered_at: '2026-11-29T10:00:05Z',
              viewed_at: null,
              expires_at: '2099-01-01T00:00:00Z',
              partner_response_type: null,
              partner_response_status: null,
              partner_responded_at: null,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const monitorRes = await fetchAdminInquiryDispatchMonitor({
      partnerId: lenaId,
      status: 'offered',
      limit: 50,
      studioToken: 'studio-admin-jwt',
    });

    assert.equal(monitorRes.success, true);
    assert.equal(monitorRes.count, 1);
    assert.equal(monitorRes.summary?.waiting, 1);
    assert.equal(monitorRes.items?.[0]?.partner_code, 'LENA88');
    assert.equal(monitorRes.items?.[0]?.public_reference_code, 'IDM-902-LEN');
    assert.ok(capturedUrls[0].includes('/admin/inquiry-monitor?'));
    assert.ok(capturedUrls[0].includes(`partner_id=${lenaId}`));
    assert.ok(capturedUrls[0].includes('status=offered'));
    assert.equal(capturedAuths[0], 'Bearer studio-admin-jwt');

    console.log('ALL_STUDIO_INQUIRY_MONITOR_CHECKS_PASSED (5/5)');
  } finally {
    globalThis.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.VITE_SUPABASE_URL;
    else process.env.VITE_SUPABASE_URL = prevUrl;
    if (prevAnon === undefined) delete process.env.VITE_SUPABASE_ANON_KEY;
    else process.env.VITE_SUPABASE_ANON_KEY = prevAnon;
  }
}

runTests().catch((err) => {
  console.error('studioInquiryMonitor.test FAILED:', err);
  process.exit(1);
});
