/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression verification for the permanent IDEMO + 1611 partner onboarding fix.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { loginPartner, provisionNewPartnerOnServer } from '../lib/partnerService';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';

// Minimal localStorage polyfill for Node execution
const memStore = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => { memStore.set(k, v); },
    removeItem: (k: string) => { memStore.delete(k); },
    clear: () => { memStore.clear(); },
  };
}

async function runTests() {
  const prevUrl = process.env.VITE_SUPABASE_URL;
  const prevAnon = process.env.VITE_SUPABASE_ANON_KEY;
  const origFetch = globalThis.fetch;

  try {
    // 1. Verify CONFIG_ERROR errorCode when Supabase URL is absent
    delete process.env.VITE_SUPABASE_URL;
    const cfgRes = await loginPartner('IDEMO', '1611');
    assert.equal(cfgRes.success, false);
    assert.equal(cfgRes.errorCode, 'CONFIG_ERROR');

    // Configure test Supabase endpoint
    process.env.VITE_SUPABASE_URL = 'https://example-test.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-test-key';

    // 2. Verify loginPartner preserves RATE_LIMITED errorCode (does not mask it)
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: false,
          error: 'RATE_LIMITED',
          message: 'Too many failed login attempts for IDEMO onboarding from this device.',
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const rateRes = await loginPartner('IDEMO', '1611');
    assert.equal(rateRes.success, false);
    assert.equal(rateRes.errorCode, 'RATE_LIMITED');
    assert.match(rateRes.error || '', /Too many failed login attempts/i);

    // 3. Verify loginPartner preserves INVALID_CREDENTIALS errorCode
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: false,
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid partner code or PIN.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const invRes = await loginPartner('IDEMO', '9999');
    assert.equal(invRes.success, false);
    assert.equal(invRes.errorCode, 'INVALID_CREDENTIALS');

    // 4. Verify loginPartner preserves NETWORK_FAILURE errorCode on fetch exception
    globalThis.fetch = (async () => {
      throw new Error('ECONNREFUSED');
    }) as typeof fetch;

    const netRes = await loginPartner('IDEMO', '1611');
    assert.equal(netRes.success, false);
    assert.equal(netRes.errorCode, 'NETWORK_FAILURE');

    // 5. Verify successful IDEMO + 1611 login stores mustChangePin = true
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          session_token: 'tok_idemo_test',
          expires_at: '2099-01-01T00:00:00Z',
          partner: {
            id: 'a0000000-0000-0000-0000-000000000099',
            public_code: 'IDEMO',
            name: 'IDEMO Partner',
            must_change_pin: true,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const okRes = await loginPartner('Idemo', '1611');
    assert.equal(okRes.success, true);
    assert.equal(okRes.partner?.public_code, 'IDEMO');
    assert.equal(okRes.partner?.must_change_pin, true);
    partnerSessionStorage.clearPartnerSession();

    // 6. Verify provisionNewPartnerOnServer sends matching confirm_new_pin === new_pin and partner_name
    const capturedBodies: Array<{ url: string; body: Record<string, unknown> }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      capturedBodies.push({ url, body });

      if (url.endsWith('/login')) {
        if (body.public_code === 'DRINA_GIFT' && capturedBodies.filter(c => c.url.endsWith('/login')).length === 1) {
          return new Response(JSON.stringify({ success: false, error: 'INVALID_CREDENTIALS' }), { status: 401 });
        }
        if (body.public_code === 'IDEMO') {
          return new Response(
            JSON.stringify({
              success: true,
              session_token: 'seed_tok',
              expires_at: '2099-01-01T00:00:00Z',
              partner: { id: 'a0000000-0000-0000-0000-000000000099', public_code: 'IDEMO', name: 'IDEMO Partner', must_change_pin: true },
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            success: true,
            session_token: 'new_tok',
            expires_at: '2099-01-01T00:00:00Z',
            partner: { id: '11111111-1111-1111-1111-111111111111', public_code: 'DRINA_GIFT', name: 'DRINA_GIFT', must_change_pin: false },
          }),
          { status: 200 }
        );
      }

      if (url.endsWith('/change-pin')) {
        assert.equal(body.new_pin, '4829');
        assert.equal(body.confirm_new_pin, '4829');
        assert.equal(body.partner_name, 'DRINA_GIFT');
        return new Response(JSON.stringify({ success: true, code: 'PIN_CHANGED_REAUTHENTICATION_REQUIRED' }), { status: 200 });
      }

      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as typeof fetch;

    const provRes = await provisionNewPartnerOnServer('DRINA_GIFT', '4829');
    assert.equal(provRes.success, true);
    assert.equal(provRes.publicCode, 'DRINA_GIFT');
    assert.ok(capturedBodies.some(c => c.url.endsWith('/change-pin') && c.body.confirm_new_pin === '4829'));

    // 7. Static SQL migration verification
    const migrationSql = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/20261022000000_fix_idemo_onboarding_auth_and_rate_limit.sql'),
      'utf8'
    );
    assert.match(migrationSql, /WHERE LOWER\(public_code\) = 'idemo'\s+AND id != 'a0000000-0000-0000-0000-000000000099'/);
    assert.match(migrationSql, /v_is_shared_template := \(LOWER\(trim\(COALESCE\(p_public_code, ''\)\)\) = 'idemo'\)/);
    assert.match(migrationSql, /WHERE partner_code_hash = p_partner_code_hash\s+AND source_hash = p_source_hash/);
    assert.match(migrationSql, /'CODE_RESERVED'/);
    assert.match(migrationSql, /'NAME_REQUIRED'/);
    assert.match(migrationSql, /CREATE OR REPLACE FUNCTION public\.authenticate_partner_login/);
    assert.match(migrationSql, /CREATE OR REPLACE FUNCTION public\.change_partner_pin_secure/);

    // 8. Static Edge Function verification (/me columns & /change-pin single-session revoke)
    const edgeFn = fs.readFileSync(
      path.join(process.cwd(), 'supabase/functions/partner_resolution/index.ts'),
      'utf8'
    );
    assert.match(edgeFn, /contact_phone, contact_email/);
    assert.doesNotMatch(edgeFn, /\.select\("id, public_code, name, status, is_open_for_inquiries, contact_preference, must_change_pin, phone, email"\)/);
    assert.match(edgeFn, /revoke_partner_session",\s*\{\s*p_token_hash:\s*tokenHash\s*\}/);

    console.log('ALL_IDEMO_ONBOARDING_FIX_CHECKS_PASSED (8/8)');
  } finally {
    globalThis.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.VITE_SUPABASE_URL;
    else process.env.VITE_SUPABASE_URL = prevUrl;
    if (prevAnon === undefined) delete process.env.VITE_SUPABASE_ANON_KEY;
    else process.env.VITE_SUPABASE_ANON_KEY = prevAnon;
  }
}

runTests().catch((err) => {
  console.error('TEST_FAILED:', err);
  process.exit(1);
});
