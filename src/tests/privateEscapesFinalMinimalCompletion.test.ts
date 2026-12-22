/**
 * Targeted regression tests for IDEMO Private Escapes — Final Minimal Completion:
 *   1. Resend hotel email notifications via existing notification_outbox + worker wake-up
 *   2. Private property photograph SW caching safeguard & offline asset preservation
 *   3. Private recovery archive access protection
 *   4. Copy-paste-ready read-only Supabase SQL Editor staging prerequisite check (PGlite WASM)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { PGlite } from '@electric-sql/pglite';

const ROOT = process.cwd();

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

async function runTests() {
  let passed = 0;

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      passed += 1;
      console.log(`PASS: ${name}`);
    } catch (err: any) {
      console.error(`FAIL: ${name}`);
      console.error(err?.stack || err);
      process.exitCode = 1;
    }
  }

  // 1. Resend hotel email notification implementation (notification_worker + create_public_inquiry)
  await test('FMC-01: notification_worker dispatches partner email via Resend with verified email, zero visitor PII, and Idempotency-Key', () => {
    const workerSrc = readFile('supabase/functions/notification_worker/index.ts');

    assert.match(workerSrc, /recipient_type === "partner" && channel === "email"/);
    assert.match(workerSrc, /https:\/\/api\.resend\.com\/emails/);
    assert.match(workerSrc, /"Idempotency-Key": idempotencyKey/);
    assert.match(workerSrc, /RESEND_API_KEY/);
    assert.match(workerSrc, /EMAIL_FROM_ADDRESS/);
    assert.match(workerSrc, /PARTNER_ATELIER_BASE_URL/);

    // Verified email resolution order (never draft fields)
    assert.match(workerSrc, /inquiry_private_escape_snapshots/);
    assert.match(workerSrc, /reservation_email_snapshot/);
    assert.match(workerSrc, /hospitality_profile_published/);
    assert.match(workerSrc, /published_contact_email/);
    assert.doesNotMatch(workerSrc, /hospitality_profile_draft/);
    assert.doesNotMatch(workerSrc, /draft_contact_email/);

    // Zero visitor PII in worker email builder
    assert.doesNotMatch(workerSrc, /inquiry_private_contacts/);
    assert.doesNotMatch(workerSrc, /visitor_name/);
    assert.doesNotMatch(workerSrc, /visitor_notes/);

    // Partner Atelier sign-in link, 12-hour response window, and optional disabled mode
    assert.match(workerSrc, /\?screen=partners&ref=/);
    assert.match(workerSrc, /12-hour response window/);
    assert.match(workerSrc, /disabled_email_unconfigured/);
    assert.match(workerSrc, /MISSING_VERIFIED_PARTNER_EMAIL/);
    assert.match(workerSrc, /RESEND_DISPATCH_FAILED/);
  });

  await test('FMC-01B: Resend email stays disabled when secrets are absent and sends zero-PII idempotent email when configured', async () => {
    const workerSrc = readFile('supabase/functions/notification_worker/index.ts');
    const helpersMatch = workerSrc.match(/function escapeHtml[\s\S]*?async function dispatchPartnerEmailViaResend[\s\S]*?\n\}\n\n\/\*\*\n \* Dispatches visitor push/);
    assert.ok(helpersMatch, 'Could not extract Resend helper functions from notification_worker/index.ts');
    const fnCode = helpersMatch[0].replace(/\n\/\*\*\n \* Dispatches visitor push$/, '');

    // Strip simple TypeScript parameter/return annotations for isolated VM execution
    const jsCode = fnCode
      .replace(/function escapeHtml\(value: string\): string/g, 'function escapeHtml(value)')
      .replace(/function isValidEmailAddress\(value: unknown\): value is string/g, 'function isValidEmailAddress(value)')
      .replace(/function normalizePartnerAtelierBaseUrl\(raw: string \| undefined\): string \| null/g, 'function normalizePartnerAtelierBaseUrl(raw)')
      .replace(/function formatUtcDeadline\(expiresAt: unknown\): string/g, 'function formatUtcDeadline(expiresAt)')
      .replace(/async function dispatchPartnerEmailViaResend\([\s\S]*?\): Promise<\{[\s\S]*?\}>/g, 'async function dispatchPartnerEmailViaResend(supabase, notification, payload, idempotencyKey)')
      .replace(/let snapshotRow: any = null;/g, 'let snapshotRow = null;');

    const runWithEnv = async (
      envMap: Record<string, string>,
      opts: { snapshotEmail?: string | null; profile?: any; fetchImpl?: any }
    ) => {
      const fetchCalls: Array<{ url: string; init: any }> = [];
      const mockFetch = async (url: string, init: any) => {
        fetchCalls.push({ url, init });
        if (opts.fetchImpl) return opts.fetchImpl(url, init);
        return { ok: true, status: 200, json: async () => ({ id: 're_test_123' }) };
      };
      const mockSupabase = {
        from: (table: string) => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => {
                if (table === 'inquiry_private_escape_snapshots') {
                  return {
                    data: opts.snapshotEmail
                      ? { reservation_email_snapshot: opts.snapshotEmail, public_code: 'IDM-PE-101' }
                      : null,
                    error: null,
                  };
                }
                return { data: opts.profile ?? null, error: null };
              },
            }),
          }),
        }),
      };
      const sandbox: Record<string, any> = {
        URL,
        Date,
        Deno: { env: { get: (k: string) => envMap[k] } },
        fetch: mockFetch,
        console: { log: () => {}, warn: () => {}, error: () => {} },
      };
      vm.createContext(sandbox);
      vm.runInContext(`${jsCode}\nthis.__dispatch = dispatchPartnerEmailViaResend;`, sandbox);
      const res = await sandbox.__dispatch(
        mockSupabase,
        { recipient_id: 'partner-uuid-1', recipient_type: 'partner' },
        {
          inquiry_id: 'inq-uuid-1',
          public_reference_code: 'IDM-PE-101',
          expires_at: '2026-12-22T12:00:00.000Z',
          // Simulate accidental extra fields to prove zero PII leaks
          visitor_name: 'Secret Guest Name',
          visitor_email: 'guest@private.example',
        },
        'partner_offer_match-1'
      );
      return { res, fetchCalls };
    };

    // Case A: No Resend secrets configured -> disabled cleanly, zero network calls, zero errors
    const disabled = await runWithEnv({}, { snapshotEmail: 'reservations@hotel.rs' });
    assert.equal(disabled.res.success, true);
    assert.equal(disabled.res.skipped, true);
    assert.equal(disabled.res.providerMessageId, 'disabled_email_unconfigured');
    assert.equal(disabled.fetchCalls.length, 0);

    // Case B: Secrets configured -> sends Resend POST with Idempotency-Key & zero visitor PII
    const enabled = await runWithEnv(
      {
        RESEND_API_KEY: 're_live_example_key',
        EMAIL_FROM_ADDRESS: 'IDEMO Partner Atelier <atelier@idemo.group>',
        PARTNER_ATELIER_BASE_URL: 'https://app.idemo.group/',
      },
      { snapshotEmail: 'reservations@hotel.rs' }
    );
    assert.equal(enabled.res.success, true);
    assert.equal(enabled.res.providerMessageId, 're_test_123');
    assert.equal(enabled.fetchCalls.length, 1);
    assert.equal(enabled.fetchCalls[0].url, 'https://api.resend.com/emails');
    assert.equal(enabled.fetchCalls[0].init.headers['Idempotency-Key'], 'partner_offer_match-1');
    const sentBody = JSON.parse(enabled.fetchCalls[0].init.body);
    assert.deepEqual(sentBody.to, ['reservations@hotel.rs']);
    assert.match(sentBody.text, /https:\/\/app\.idemo\.group\/\?screen=partners&ref=IDM-PE-101/);
    assert.match(sentBody.text, /12-hour response window/);
    assert.doesNotMatch(sentBody.text + sentBody.html, /Secret Guest Name|guest@private\.example/);

    // Case C: Draft-only email (unapproved) is NEVER used -> fails closed
    const draftOnly = await runWithEnv(
      {
        RESEND_API_KEY: 're_live_example_key',
        EMAIL_FROM_ADDRESS: 'IDEMO Partner Atelier <atelier@idemo.group>',
        PARTNER_ATELIER_BASE_URL: 'https://app.idemo.group',
      },
      {
        snapshotEmail: null,
        profile: {
          review_status: 'draft',
          hospitality_profile_published: { reservation_email: 'unapproved@hotel.rs' },
          published_contact_email: 'unapproved@hotel.rs',
        },
      }
    );
    assert.equal(draftOnly.res.success, false);
    assert.match(draftOnly.res.error || '', /MISSING_VERIFIED_PARTNER_EMAIL/);
    assert.equal(draftOnly.fetchCalls.length, 0);

    // Case D: Provider HTTP 502 error -> returns failure for notification_outbox retry recording
    const providerFail = await runWithEnv(
      {
        RESEND_API_KEY: 're_live_example_key',
        EMAIL_FROM_ADDRESS: 'IDEMO Partner Atelier <atelier@idemo.group>',
        PARTNER_ATELIER_BASE_URL: 'https://app.idemo.group',
      },
      {
        snapshotEmail: 'reservations@hotel.rs',
        fetchImpl: async () => ({ ok: false, status: 502, json: async () => ({ message: 'Bad Gateway' }) }),
      }
    );
    assert.equal(providerFail.res.success, false);
    assert.match(providerFail.res.error || '', /RESEND_DISPATCH_FAILED: HTTP_502/);
  });

  await test('FMC-02: create_public_inquiry triggers bounded-timeout immediate notification_worker wake-up without breaking inquiry creation', () => {
    const createSrc = readFile('supabase/functions/create_public_inquiry/index.ts');
    assert.match(createSrc, /\/functions\/v1\/notification_worker/);
    assert.match(createSrc, /x-idemo-worker-secret/);
    assert.match(createSrc, /AbortController/);
    assert.match(createSrc, /cron_scheduler/);
    // Supabase Edge Function secrets must stay out of root .env.example so AI Studio never prompts for them
    const envExample = readFile('.env.example');
    assert.doesNotMatch(envExample, /RESEND_API_KEY/);
    assert.doesNotMatch(envExample, /EMAIL_FROM_ADDRESS/);
    assert.doesNotMatch(envExample, /PARTNER_ATELIER_BASE_URL/);
    assert.doesNotMatch(envExample, /NOTIFICATION_WORKER_SECRET/);
  });

  // 2. Private photograph caching safeguard & offline asset preservation
  await test('FMC-03: public/sw.js bypasses all private/signed storage photos while preserving offline caching for public assets', () => {
    const swSrc = readFile('public/sw.js');

    // Verify bypass executes before font & image cache handlers
    const bypassIdx = swSrc.indexOf('if (isPrivateOrSignedStorageRequest(requestUrl))');
    const fontIdx = swSrc.indexOf('if (isFontRequest(requestUrl, event.request))');
    const imageIdx = swSrc.indexOf('if (isImageRequest(requestUrl, event.request))');
    assert.ok(bypassIdx > 0, 'isPrivateOrSignedStorageRequest check missing in fetch handler');
    assert.ok(bypassIdx < fontIdx && bypassIdx < imageIdx, 'Private storage bypass must run before font & image caches');

    // Execute exact helper definitions from public/sw.js in isolated VM context
    const helpersMatch = swSrc.match(/const isFontRequest[\s\S]*?const isValidImageResponse = [\s\S]*?\n\};/);
    assert.ok(helpersMatch, 'Could not extract helper functions from public/sw.js');

    const sandbox: Record<string, any> = {
      self: { location: { origin: 'https://app.idemo.group' } },
      URL,
    };
    vm.createContext(sandbox);
    vm.runInContext(
      `${helpersMatch[0]}\nthis.__exports = { isPrivateOrSignedStorageRequest, isImageRequest, isValidImageResponse, isSupabasePublicAssetRequest };`,
      sandbox
    );
    const { isPrivateOrSignedStorageRequest, isImageRequest, isValidImageResponse } = sandbox.__exports;

    // Confidential signed property photos MUST be bypassed
    const privateUrls = [
      'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/sign/partner-passports/partner-1/hospitality/room.webp?token=eyJhbGci',
      'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/render/image/sign/partner-passports/partner-1/hospitality/spa.jpg?token=abc',
      'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/authenticated/partner-passports/partner-1/photo.png',
      'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/partner-passports/partner-1/photo.webp',
      'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/custom/file.webp?token=secret123',
    ];
    for (const u of privateUrls) {
      assert.equal(isPrivateOrSignedStorageRequest(new URL(u)), true, `Expected bypass for ${u}`);
    }

    // Existing public & offline assets MUST remain cacheable (bypass === false, isImageRequest === true)
    const publicOfflineImages = [
      'https://app.idemo.group/assets/private-escapes/spa_wellness.webp',
      'https://app.idemo.group/assets/private-escapes/romantic.webp',
      'https://app.idemo.group/idemo_hero_custom.png?v=2',
      'https://app.idemo.group/media/onboarding/01-discover-poster.webp?v=1',
      'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/recs/belgrade.webp',
    ];
    for (const u of publicOfflineImages) {
      const urlObj = new URL(u);
      assert.equal(isPrivateOrSignedStorageRequest(urlObj), false, `Must NOT bypass public offline image ${u}`);
      assert.equal(isImageRequest(urlObj, { destination: 'image' }), true, `Public offline image must remain cacheable: ${u}`);
    }

    // Defense-in-depth Cache-Control guard in isValidImageResponse
    const mkRes = (status: number, ct: string, cc: string) => ({
      status,
      headers: {
        get: (h: string) => (h.toLowerCase() === 'content-type' ? ct : h.toLowerCase() === 'cache-control' ? cc : null),
      },
    });
    assert.equal(isValidImageResponse(mkRes(200, 'image/webp', 'public, max-age=31536000')), true);
    assert.equal(isValidImageResponse(mkRes(200, 'image/webp', 'private, max-age=300')), false);
    assert.equal(isValidImageResponse(mkRes(200, 'image/webp', 'no-store')), false);
    assert.equal(isValidImageResponse(mkRes(0, '', '')), false);
  });

  await test('FMC-04: visitor_resolution sets no-store private headers and visitor modal uses no-referrer on signed photos', () => {
    const visitorResSrc = readFile('supabase/functions/visitor_resolution/index.ts');
    const cacheMatches = visitorResSrc.match(/"Cache-Control": "no-store, private, max-age=0"/g) || [];
    assert.ok(cacheMatches.length >= 2, 'Expected no-store private Cache-Control on both private_escape and standard partner intro responses');

    const modalSrc = readFile('src/components/PrivateEscapesVisitorModal.tsx');
    assert.match(modalSrc, /referrerPolicy="no-referrer"/);
  });

  // 3. Private recovery archive access protection
  await test('FMC-05: public recovery directory removed from workspace and Vite blocks archive/artifact routes', () => {
    assert.equal(
      fs.existsSync(path.join(ROOT, 'docs/release/private_escapes_gate4_recovery')),
      false,
      'Publicly web-servable docs/release/private_escapes_gate4_recovery directory must not exist'
    );
    const viteSrc = readFile('vite.config.ts');
    assert.match(viteSrc, /block-private-recovery-archives/);
    assert.match(viteSrc, /\/\.aistudio/);
    assert.match(viteSrc, /res\.statusCode = 403/);
  });

  // 4. Copy-paste-ready read-only Supabase SQL Editor staging prerequisite check
  await test('FMC-06: read-only Supabase SQL Editor preflight check runs cleanly in READ ONLY transaction on PGlite PostgreSQL', async () => {
    const preflightSql = readFile(
      'docs/release/private_escapes_gate4_staging_verification/00_supabase_sql_editor_preflight_check.sql'
    );
    const pg = new PGlite();
    try {
      // Seed minimal baseline prerequisites matching live Supabase schema
      await pg.exec(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
        END $$;

        CREATE TYPE public.inquiry_status AS ENUM ('submitted','matching','offered','awaiting_visitor','confirmed','in_progress','completed','cancelled','expired','needs_assistance');
        CREATE TYPE public.match_status AS ENUM ('offered','responded','selected','declined','expired','cancelled');
        CREATE TYPE public.candidate_status AS ENUM ('pending','offered','responded','selected','declined','expired','skipped');
        CREATE TYPE public.partner_response_status AS ENUM ('pending','accepted','declined','countered','expired');
        CREATE TYPE public.response_type AS ENUM ('accept','decline','counter');
        CREATE TYPE public.partner_status AS ENUM ('candidate','active','suspended','retired');

        CREATE TABLE public.countries (code TEXT PRIMARY KEY);
        CREATE TABLE public.languages (id UUID PRIMARY KEY);
        CREATE TABLE public.service_areas (id UUID PRIMARY KEY);
        CREATE TABLE public.partners (id UUID PRIMARY KEY);
        CREATE TABLE public.partner_service_areas (id UUID PRIMARY KEY);
        CREATE TABLE public.partner_profile_content (partner_id UUID PRIMARY KEY);
        CREATE TABLE public.recommendations (id UUID PRIMARY KEY);
        CREATE TABLE public.made_in_serbia_offers (id UUID PRIMARY KEY);
        CREATE TABLE public.partner_privileges (id UUID PRIMARY KEY);
        CREATE TABLE public.personal_requests (id UUID PRIMARY KEY);
        CREATE TABLE public.personal_request_proposals (id UUID PRIMARY KEY);
        CREATE TABLE public.recommendation_slot_reservations (id UUID PRIMARY KEY);
        CREATE TABLE public.inquiries (id UUID PRIMARY KEY);
        CREATE TABLE public.inquiry_private_contacts (id UUID PRIMARY KEY);
        CREATE TABLE public.visitor_consents (id UUID PRIMARY KEY);
        CREATE TABLE public.inquiry_candidates (id UUID PRIMARY KEY);
        CREATE TABLE public.inquiry_matches (id UUID PRIMARY KEY);
        CREATE TABLE public.partner_responses (id UUID PRIMARY KEY);
        CREATE TABLE public.audit_logs (id UUID PRIMARY KEY);
        CREATE TABLE public.notification_outbox (id UUID PRIMARY KEY, idempotency_key VARCHAR(100));
        CREATE UNIQUE INDEX idx_notification_outbox_idempotency_key ON public.notification_outbox(idempotency_key) WHERE idempotency_key IS NOT NULL;
        CREATE TABLE public.system_settings (key TEXT PRIMARY KEY, value TEXT);

        CREATE FUNCTION public.generate_reference_code() RETURNS TEXT LANGUAGE sql AS $$ SELECT 'IDM-0001' $$;
        CREATE FUNCTION public.get_system_setting_int(TEXT, INT) RETURNS INT LANGUAGE sql AS $$ SELECT 12 $$;
        CREATE FUNCTION public.get_system_setting_interval(TEXT, INTERVAL) RETURNS INTERVAL LANGUAGE sql AS $$ SELECT INTERVAL '12 hours' $$;
        CREATE FUNCTION public.validate_and_get_inquiry(UUID, TEXT) RETURNS TABLE(id UUID) LANGUAGE sql AS $$ SELECT NULL::UUID $$;
        CREATE FUNCTION public.process_expired_offers() RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN END; $$;
        CREATE FUNCTION public.dequeue_notifications(INT) RETURNS SETOF public.notification_outbox LANGUAGE sql AS $$ SELECT * FROM public.notification_outbox LIMIT 0 $$;
        CREATE FUNCTION public.on_notification_trigger() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;

        CREATE TRIGGER trigger_notification_on_match
          AFTER INSERT OR UPDATE ON public.inquiry_matches
          FOR EACH ROW EXECUTE FUNCTION public.on_notification_trigger();

        CREATE SCHEMA IF NOT EXISTS storage;
        CREATE TABLE storage.buckets (id TEXT PRIMARY KEY, public BOOLEAN NOT NULL);
        INSERT INTO storage.buckets (id, public) VALUES ('partner-passports', FALSE);
      `);

      // Run strictly inside a READ ONLY transaction to prove zero side effects
      await pg.exec('BEGIN TRANSACTION READ ONLY;');
      const res = await pg.query<{ check_name: string; status: string; details: string }>(preflightSql);
      await pg.exec('COMMIT;');

      const byName = new Map(res.rows.map((r) => [r.check_name, r]));
      assert.equal(byName.get('required_roles')?.status, 'PASS');
      assert.equal(byName.get('required_tables')?.status, 'PASS');
      assert.equal(byName.get('required_enums')?.status, 'PASS');
      assert.equal(byName.get('required_functions')?.status, 'PASS');
      assert.equal(byName.get('inquiry_matches_notification_trigger')?.status, 'PASS');
      assert.equal(byName.get('notification_outbox_idempotency_index')?.status, 'PASS');
      assert.equal(byName.get('partner_passports_private_bucket')?.status, 'PASS');
      assert.equal(byName.get('private_escapes_migration_state')?.status, 'PASS');
    } finally {
      await pg.close();
    }
  });

  if (process.exitCode && process.exitCode !== 0) {
    throw new Error('One or more Final Minimal Completion tests failed.');
  }
  console.log(`ALL ${passed}/6 FINAL MINIMAL COMPLETION REGRESSION TESTS PASSED.`);
}

runTests();
