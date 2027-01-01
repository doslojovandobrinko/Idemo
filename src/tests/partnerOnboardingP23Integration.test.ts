/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Stage P2.3 Consolidated Local Integration & Real Headless Chromium Verification Suite
 *
 * VERIFICATION CLASSIFICATION:
 * - PART 1 (ACTUAL HANDLER + PGLITE SQL):
 *   Executes real frontend modules (`partnerService`, `partnerOnboardingState`, `canonicalLinks`)
 *   wired directly via in-process fetch interception to the real `handlePartnerResolutionRequest`
 *   Edge handler backed by disposable in-memory PGlite running verbatim:
 *     1. supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql
 *     2. supabase/migrations/20261229030000_universal_partner_template_naming.sql
 * - PART 2 (ACTUAL BROWSER EXECUTION — REAL LOCAL CHROMIUM):
 *   Builds an isolated temporary bundle in /tmp/idemo_p23_browser_dist pointing VITE_SUPABASE_URL
 *   exclusively to an ephemeral 127.0.0.1 HTTP server that routes `/functions/v1/partner_resolution/*`
 *   directly into `handlePartnerResolutionRequest` + disposable PGlite. Drives real local
 *   `/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell`
 *   via Chrome DevTools Protocol (CDP) across 1440x900, 390x844, and 360x780 viewports and all 7 languages.
 *
 * ZERO LIVE SUPABASE CALLS. ZERO REMOTE SQL. ZERO PRODUCTION CREDENTIALS.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

import {
  checkPartnerOnboardingAvailability,
  authenticatePartnerOnboarding,
  completePartnerOnboarding,
  loginPartner,
  changePartnerPin,
  fetchAuthenticatedPartnerProfile,
  fetchPartnerOpportunities,
  provisionNewPartnerOnServer,
  logoutPartner,
} from '../lib/partnerService';
import {
  PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY,
  readOnboardingAttemptState,
  saveOnboardingAttemptState,
  clearOnboardingAttemptState,
  setInMemoryOnboardingTemplateSession,
  getInMemoryOnboardingTemplateSession,
  resolveStableOnboardingIdempotencyKey,
  classifyOnboardingCompleteOutcome,
  isExpectedPendingVerificationOpportunitiesError,
  evaluateFirstTimeRegistrationGuard,
  evaluateMustChangePinGuard,
} from '../lib/partnerOnboardingState';
import {
  parseCampaignDeepLink,
  buildPartnerInvitePath,
  buildCanonicalAppScreenPath,
  resolveEligiblePartnerInviteCountryId,
} from '../lib/canonicalLinks';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';

interface PartnerResolutionDeps {
  supabase?: any;
  supabaseUrl?: string;
  serviceRoleKey?: string;
  supabaseAnonKey?: string;
  createUserClient?: (token: string) => any;
}
type HandlerFn = (req: Request, deps?: PartnerResolutionDeps) => Promise<Response>;

// ============================================================================
// LOAD ACTUAL DENO EDGE HANDLER UNDER BUN (MINIMAL DENO URL STUBS ONLY)
// ============================================================================

const originalFetch = globalThis.fetch;
const ROOT = process.cwd();
const EDGE_FILE_PATH = path.resolve(ROOT, 'supabase/functions/partner_resolution/index.ts');
const MIG_P21C = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql'),
  'utf8'
);
const MIG_NAMING = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261229030000_universal_partner_template_naming.sql'),
  'utf8'
);

const envVars: Record<string, string> = {
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_SERVICE_ROLE_KEY: 'local-p23-test-service-role-key',
  SUPABASE_ANON_KEY: 'local-p23-test-anon-key',
  ALLOWED_ORIGINS: 'http://127.0.0.1',
};

if (!(globalThis as any).Deno) {
  (globalThis as any).Deno = {
    env: {
      get: (k: string) => envVars[k] ?? process.env[k],
    },
    serve: () => {},
  };
}

async function loadRealEdgeHandler(): Promise<HandlerFn> {
  const bunRuntime = (globalThis as any).Bun;
  assert.ok(bunRuntime && typeof bunRuntime.plugin === 'function', 'Bun plugin API required');
  (globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__ = true;

  bunRuntime.plugin({
    name: 'idemo-deno-url-stub-p23',
    setup(build: any) {
      build.onLoad({ filter: /deno\.land\/std@0\.168\.0\/http\/server\.ts$/, namespace: 'https' }, () => ({
        contents: 'export function serve() {}',
        loader: 'js',
      }));
      build.onLoad({ filter: /esm\.sh\/@supabase\/supabase-js@2\.39\.8$/, namespace: 'https' }, () => ({
        contents: 'export function createClient() { throw new Error("Live Supabase client disabled in local P2.3 test"); }',
        loader: 'js',
      }));
      build.onResolve({ filter: /deno\.land\/std@0\.168\.0\/http\/server\.ts$/ }, () => ({
        path: 'virtual:deno-http-server',
        namespace: 'idemo-stub-p23',
      }));
      build.onLoad({ filter: /^virtual:deno-http-server$/, namespace: 'idemo-stub-p23' }, () => ({
        contents: 'export function serve() {}',
        loader: 'js',
      }));
      build.onResolve({ filter: /esm\.sh\/@supabase\/supabase-js@2\.39\.8$/ }, () => ({
        path: 'virtual:supabase-js',
        namespace: 'idemo-stub-p23',
      }));
      build.onLoad({ filter: /^virtual:supabase-js$/, namespace: 'idemo-stub-p23' }, () => ({
        contents: 'export function createClient() { throw new Error("Live Supabase client disabled in local P2.3 test"); }',
        loader: 'js',
      }));
    },
  });

  const mod = await import(pathToFileURL(EDGE_FILE_PATH).href);
  assert.equal(typeof mod.handlePartnerResolutionRequest, 'function');
  return mod.handlePartnerResolutionRequest as HandlerFn;
}

const handlePartnerResolutionRequest = await loadRealEdgeHandler();

// ============================================================================
// PGLITE + SUPABASE ADAPTER (VERBATIM P2.1-C + UNIVERSAL TEMPLATE NAMING SQL)
// ============================================================================

const CREATOR_UID = '11111111-1111-4111-8111-111111111111';
const CANONICAL_RS_TEMPLATE_ID = 'a0000000-0000-0000-0000-000000000099';
const SYNTHETIC_RS_PIN = '4182';
const SYNTHETIC_ME_PIN = '5293';
const SYNTHETIC_ES_PIN = '6374';
const SYNTHETIC_NEW_PIN = '8492';
const SYNTHETIC_ALT_PIN = '7519';

async function setDbAuthContext(
  db: PGlite,
  ctx: { uid: string | null; role: string; appMetadataRole?: string }
): Promise<void> {
  const claims = JSON.stringify({
    sub: ctx.uid,
    role: ctx.role,
    app_metadata: ctx.appMetadataRole ? { role: ctx.appMetadataRole } : {},
  });
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [ctx.uid ?? '']);
  await db.query(`SELECT set_config('request.jwt.claim.role', $1, false)`, [ctx.role]);
  await db.query(`SELECT set_config('request.jwt.claims', $1, false)`, [claims]);
}

const RPC_PARAM_CASTS: Record<string, Record<string, string>> = {
  authenticate_partner_login: {
    p_public_code: 'TEXT',
    p_pin: 'TEXT',
    p_token_hash: 'TEXT',
    p_expires_at: 'TIMESTAMPTZ',
    p_source_hash: 'TEXT',
    p_partner_code_hash: 'TEXT',
  },
  authenticate_partner_onboarding_login_secure: {
    p_public_code: 'TEXT',
    p_pin: 'TEXT',
    p_token_hash: 'TEXT',
    p_expires_at: 'TIMESTAMPTZ',
    p_source_hash: 'TEXT',
    p_partner_code_hash: 'TEXT',
    p_expected_country_code: 'TEXT',
  },
  validate_partner_session: { p_token_hash: 'TEXT' },
  revoke_partner_session: { p_token_hash: 'TEXT' },
  complete_partner_onboarding_secure: {
    p_template_session_token_hash: 'TEXT',
    p_current_pin: 'TEXT',
    p_new_pin: 'TEXT',
    p_confirm_new_pin: 'TEXT',
    p_partner_name: 'TEXT',
    p_expected_country_code: 'TEXT',
    p_idempotency_key: 'UUID',
  },
  change_partner_pin_secure: {
    p_partner_id: 'UUID',
    p_current_pin: 'TEXT',
    p_new_pin: 'TEXT',
    p_confirm_new_pin: 'TEXT',
    p_partner_name: 'TEXT',
  },
  get_partner_opportunities_secure: {
    p_partner_id: 'UUID',
    p_scope: 'TEXT',
  },
  save_partner_profile_draft_with_authorization_secure: {
    p_partner_id: 'UUID',
    p_intro_draft: 'TEXT',
    p_draft_photo_path: 'TEXT',
    p_draft_photo_mime: 'TEXT',
    p_photo_consent: 'BOOLEAN',
    p_draft_contact_phone: 'TEXT',
    p_draft_contact_email: 'TEXT',
  },
  submit_partner_profile_secure: { p_partner_id: 'UUID' },
};

function quoteIdent(ident: string): string {
  assert.ok(/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(ident), `Unsafe SQL identifier: ${ident}`);
  return `"${ident}"`;
}

function createPGliteSupabaseAdapter(db: PGlite) {
  const executeRealRpc = async (name: string, params: Record<string, any> = {}): Promise<{ data: any; error: any }> => {
    const casts = RPC_PARAM_CASTS[name] || {};
    const entries = Object.entries(params);
    const argParts: string[] = [];
    const values: any[] = [];
    for (let i = 0; i < entries.length; i += 1) {
      const [key, rawVal] = entries[i];
      const paramName = quoteIdent(key);
      const cast = casts[key];
      const idx = i + 1;
      if (cast === 'JSONB') {
        values.push(rawVal === null || rawVal === undefined ? null : JSON.stringify(rawVal));
        argParts.push(`${paramName} => $${idx}::JSONB`);
      } else if (cast) {
        values.push(rawVal === undefined ? null : rawVal);
        argParts.push(`${paramName} => $${idx}::${cast}`);
      } else {
        values.push(rawVal === undefined ? null : rawVal);
        argParts.push(`${paramName} => $${idx}`);
      }
    }
    const sql = `SELECT public.${quoteIdent(name)}(${argParts.join(', ')}) AS r`;
    try {
      const res = await db.query<{ r: any }>(sql, values);
      return { data: res.rows[0]?.r ?? null, error: null };
    } catch (err: any) {
      return { data: null, error: { message: err instanceof Error ? err.message : String(err) } };
    }
  };

  const supabase = {
    auth: {
      async getUser() {
        return { data: { user: null }, error: { message: 'Not authenticated' } };
      },
    },
    storage: {
      from() {
        return {
          async createSignedUploadUrl(objectPath: string) {
            return { data: { signedUrl: `http://127.0.0.1/upload/${encodeURIComponent(objectPath)}` }, error: null };
          },
          async createSignedUrl(objectPath: string) {
            return { data: { signedUrl: `http://127.0.0.1/read/${encodeURIComponent(objectPath)}` }, error: null };
          },
          async download() {
            return { data: null, error: { message: 'Not found' } };
          },
          async remove() {
            return { data: [], error: null };
          },
        };
      },
    },
    rpc(name: string, params: Record<string, any> = {}) {
      const run = () => executeRealRpc(name, params);
      const builder: any = {
        abortSignal() {
          return builder;
        },
        then(onFulfilled: any, onRejected: any) {
          return run().then(onFulfilled, onRejected);
        },
        catch(onRejected: any) {
          return run().catch(onRejected);
        },
        finally(onFinally: any) {
          return run().finally(onFinally);
        },
      };
      return builder;
    },
    from(table: string) {
      let op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
      let selectCols = '*';
      let writePayload: any = null;
      let conflictCol: string | null = null;
      const eqFilters: Array<[string, any]> = [];
      const inFilters: Array<[string, any[]]> = [];
      let orderClause: { col: string; asc: boolean } | null = null;
      let limitCount: number | null = null;
      let mode: 'many' | 'single' | 'maybeSingle' = 'many';

      const buildWhere = (startIdx: number) => {
        const parts: string[] = [];
        const values: any[] = [];
        let idx = startIdx;
        for (const [col, val] of eqFilters) {
          if (val === null) parts.push(`${quoteIdent(col)} IS NULL`);
          else {
            parts.push(`${quoteIdent(col)} = $${idx}`);
            values.push(val);
            idx += 1;
          }
        }
        for (const [col, arr] of inFilters) {
          if (arr.length === 0) parts.push('FALSE');
          else {
            const ph = arr.map((v) => {
              values.push(v);
              const p = `$${idx}`;
              idx += 1;
              return p;
            });
            parts.push(`${quoteIdent(col)} IN (${ph.join(', ')})`);
          }
        }
        return { clause: parts.length > 0 ? ` WHERE ${parts.join(' AND ')}` : '', values };
      };

      const execute = async (): Promise<{ data: any; error: any }> => {
        const tbl = `public.${quoteIdent(table)}`;
        try {
          if (op === 'select') {
            const cols =
              selectCols.trim() === '*'
                ? '*'
                : selectCols.split(',').map((c) => quoteIdent(c.trim())).join(', ');
            const { clause, values } = buildWhere(1);
            const orderSql = orderClause ? ` ORDER BY ${quoteIdent(orderClause.col)} ${orderClause.asc ? 'ASC' : 'DESC'}` : '';
            const limitSql = limitCount !== null ? ` LIMIT ${limitCount}` : '';
            const res = await db.query(`SELECT ${cols} FROM ${tbl}${clause}${orderSql}${limitSql}`, values);
            const rows = res.rows || [];
            if (mode === 'single') {
              if (rows.length !== 1) return { data: null, error: { message: `Expected 1 row from ${table}` } };
              return { data: rows[0], error: null };
            }
            if (mode === 'maybeSingle') return { data: rows[0] ?? null, error: null };
            return { data: rows, error: null };
          }
          if (op === 'upsert') {
            const entries = Object.entries(writePayload || {}).filter(([, v]) => v !== undefined);
            const cols = entries.map(([k]) => quoteIdent(k));
            const vals = entries.map(([, v]) => v);
            const ph = entries.map((_, i) => `$${i + 1}`);
            const conflictTarget = conflictCol ? quoteIdent(conflictCol) : quoteIdent('id');
            const updates = entries
              .filter(([k]) => k !== (conflictCol || 'id'))
              .map(([k]) => `${quoteIdent(k)} = EXCLUDED.${quoteIdent(k)}`);
            const sql = `INSERT INTO ${tbl} (${cols.join(', ')}) VALUES (${ph.join(', ')}) ON CONFLICT (${conflictTarget}) DO UPDATE SET ${updates.join(', ')} RETURNING *`;
            const res = await db.query(sql, vals);
            return { data: res.rows?.[0] ?? null, error: null };
          }
          if (op === 'insert') {
            const rowsToInsert = Array.isArray(writePayload) ? writePayload : [writePayload];
            const first = rowsToInsert[0] || {};
            const cols = Object.keys(first);
            const vals: any[] = [];
            const tupleSql: string[] = [];
            let idx = 1;
            for (const row of rowsToInsert) {
              const ph = cols.map((c) => {
                vals.push(row[c] === undefined ? null : row[c]);
                const p = `$${idx}`;
                idx += 1;
                return p;
              });
              tupleSql.push(`(${ph.join(', ')})`);
            }
            const sql = `INSERT INTO ${tbl} (${cols.map(quoteIdent).join(', ')}) VALUES ${tupleSql.join(', ')} RETURNING *`;
            const res = await db.query(sql, vals);
            return { data: mode === 'single' ? res.rows?.[0] ?? null : res.rows || [], error: null };
          }
          if (op === 'update') {
            const entries = Object.entries(writePayload || {}).filter(([, v]) => v !== undefined);
            const vals: any[] = [];
            const sets = entries.map(([k, v], i) => {
              vals.push(v);
              return `${quoteIdent(k)} = $${i + 1}`;
            });
            const { clause, values: whereVals } = buildWhere(vals.length + 1);
            const sql = `UPDATE ${tbl} SET ${sets.join(', ')}${clause} RETURNING *`;
            const res = await db.query(sql, [...vals, ...whereVals]);
            return { data: mode === 'single' ? res.rows?.[0] ?? null : res.rows || [], error: null };
          }
          if (op === 'delete') {
            const { clause, values } = buildWhere(1);
            await db.query(`DELETE FROM ${tbl}${clause}`, values);
            return { data: null, error: null };
          }
          return { data: null, error: { message: `Unsupported op: ${op}` } };
        } catch (err: any) {
          return { data: null, error: { message: err instanceof Error ? err.message : String(err) } };
        }
      };

      const builder: any = {
        select(cols = '*') { selectCols = cols; return builder; },
        insert(payload: any) { op = 'insert'; writePayload = payload; return builder; },
        update(payload: any) { op = 'update'; writePayload = payload; return builder; },
        upsert(payload: any, opts?: { onConflict?: string }) { op = 'upsert'; writePayload = payload; conflictCol = opts?.onConflict ?? null; return builder; },
        delete() { op = 'delete'; return builder; },
        eq(col: string, val: any) { eqFilters.push([col, val]); return builder; },
        in(col: string, arr: any[]) { inFilters.push([col, arr]); return builder; },
        order(col: string, opts?: { ascending?: boolean }) { orderClause = { col, asc: opts?.ascending !== false }; return builder; },
        limit(n: number) { limitCount = n; return builder; },
        single() { mode = 'single'; return execute(); },
        maybeSingle() { mode = 'maybeSingle'; return execute(); },
        then(onFulfilled: any, onRejected: any) { return execute().then(onFulfilled, onRejected); },
      };
      return builder;
    },
  };

  return { supabase };
}

async function createP23PgliteHarness() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
    END $$;

    CREATE SCHEMA IF NOT EXISTS extensions;
    CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE SCHEMA IF NOT EXISTS idemo_internal;

    CREATE TABLE auth.users (
      id UUID PRIMARY KEY,
      email TEXT,
      email_confirmed_at TIMESTAMPTZ,
      deleted_at TIMESTAMPTZ,
      banned_until TIMESTAMPTZ,
      raw_app_meta_data JSONB NOT NULL DEFAULT '{}'::JSONB
    );

    CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
    $$;
    CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'service_role');
    $$;
    CREATE OR REPLACE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::JSONB, '{}'::JSONB);
    $$;

    CREATE TYPE public.partner_status AS ENUM ('invited', 'active', 'paused', 'suspended', 'closed');
    CREATE TYPE public.partner_profile_review_status AS ENUM ('draft', 'pending_review', 'approved', 'changes_requested', 'withdrawn', 'rejected');
    CREATE TYPE public.qualification_state AS ENUM ('research', 'preliminary', 'idemo_selected');
    CREATE TYPE public.routing_pool_state AS ENUM ('active', 'suspended', 'inactive');
    CREATE TYPE public.moderation_status AS ENUM ('proposed', 'approved', 'rejected', 'suspended');
    CREATE TYPE public.match_status AS ENUM ('offered', 'viewed', 'responded', 'selected', 'not_selected', 'declined', 'expired', 'withdrawn');
    CREATE TYPE public.inquiry_status AS ENUM ('new', 'matching', 'awaiting_visitor', 'confirmed', 'in_progress', 'completed', 'canceled', 'needs_assistance', 'closed');

    CREATE TABLE public.creator_authority_registry (
      creator_user_id UUID PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE public.countries (
      code VARCHAR(8) PRIMARY KEY,
      slug VARCHAR(40) UNIQUE NOT NULL,
      name_en VARCHAR(120) NOT NULL,
      name_local VARCHAR(120) NOT NULL,
      currency_code VARCHAR(8) NOT NULL DEFAULT 'EUR',
      phone_prefix VARCHAR(12) NOT NULL DEFAULT '+381',
      default_locale VARCHAR(10) NOT NULL DEFAULT 'en',
      public_launch_status VARCHAR(24) NOT NULL DEFAULT 'STUDIO_DRAFT'
        CHECK (public_launch_status IN ('LIVE', 'STUDIO_DRAFT', 'PLANNED', 'SUSPENDED')),
      is_test_country BOOLEAN NOT NULL DEFAULT FALSE,
      allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE,
      private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
    );

    CREATE TABLE public.studio_country_access (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      auth_user_id UUID NOT NULL,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      assigned_role TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      can_publish_public BOOLEAN NOT NULL DEFAULT FALSE
    );

    CREATE TABLE public.studio_users (
      auth_user_id UUID PRIMARY KEY,
      role TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      assigned_country_code VARCHAR(8)
    );

    CREATE TABLE public.partners (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      auth_user_id UUID,
      name TEXT NOT NULL,
      public_code TEXT UNIQUE,
      passport_pin_hash TEXT,
      credential_version INTEGER NOT NULL DEFAULT 1,
      must_change_pin BOOLEAN NOT NULL DEFAULT TRUE,
      pin_changed_at TIMESTAMPTZ,
      pin_reset_at TIMESTAMPTZ,
      status public.partner_status NOT NULL DEFAULT 'invited',
      is_open_for_inquiries BOOLEAN NOT NULL DEFAULT TRUE,
      paused_until TIMESTAMPTZ,
      contact_preference TEXT NOT NULL DEFAULT 'WhatsApp',
      contact_phone TEXT,
      contact_email TEXT,
      country_code VARCHAR(8) NOT NULL DEFAULT 'RS' REFERENCES public.countries(code) ON UPDATE CASCADE,
      studio_lifecycle_stage TEXT DEFAULT NULL,
      studio_verification_status TEXT DEFAULT 'unverified',
      studio_verification_details TEXT DEFAULT NULL,
      studio_last_verified TEXT DEFAULT NULL,
      studio_profile_overrides JSONB DEFAULT '{}'::JSONB,
      concierge_routing_eligible BOOLEAN NOT NULL DEFAULT FALSE,
      can_publish_privileges BOOLEAN NOT NULL DEFAULT FALSE,
      can_publish_private_escapes BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.partner_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      credential_version INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_used_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ,
      created_source_hash TEXT
    );

    CREATE TABLE public.partner_login_attempts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_code_hash TEXT NOT NULL,
      source_hash TEXT NOT NULL,
      success BOOLEAN NOT NULL,
      attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.partner_profile_content (
      partner_id UUID PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
      intro_draft TEXT,
      draft_photo_path TEXT,
      draft_photo_mime TEXT,
      intro_published TEXT,
      published_photo_path TEXT,
      published_photo_mime TEXT,
      draft_contact_phone TEXT,
      draft_contact_email TEXT,
      published_contact_phone TEXT,
      published_contact_email TEXT,
      partner_type TEXT DEFAULT 'Individual',
      website TEXT,
      guide_licence TEXT,
      pib TEXT,
      languages TEXT[] DEFAULT '{}'::TEXT[],
      published_languages TEXT[],
      transport_capacity TEXT DEFAULT 'none',
      transport_arrangement TEXT,
      transport_capacities TEXT[],
      notice_window TEXT DEFAULT '24h',
      canonical_region TEXT,
      service_coverage_scope TEXT,
      service_coverage_regions TEXT[],
      applied_recs TEXT[],
      applied_rec_ranks JSONB DEFAULT '{}'::JSONB,
      applied_recs_note TEXT,
      hospitality_profile_draft JSONB,
      hospitality_profile_published JSONB,
      hospitality_verification_status TEXT DEFAULT 'not_applicable',
      medical_verification_status TEXT DEFAULT 'not_applicable',
      review_status public.partner_profile_review_status NOT NULL DEFAULT 'draft',
      photo_consent_given BOOLEAN NOT NULL DEFAULT FALSE,
      photo_consent_at TIMESTAMPTZ,
      photo_consent_withdrawn_at TIMESTAMPTZ,
      submitted_at TIMESTAMPTZ,
      reviewed_at TIMESTAMPTZ,
      reviewed_by UUID,
      review_note TEXT,
      content_version INT NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.partner_profile_upload_authorizations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      object_path TEXT NOT NULL UNIQUE,
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      expected_mime TEXT NOT NULL,
      max_size_bytes INTEGER NOT NULL,
      issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL,
      consumed_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.service_areas (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      name_en TEXT NOT NULL
    );
    CREATE TABLE public.partner_service_areas (
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      service_area_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
      status public.moderation_status NOT NULL DEFAULT 'approved'
    );
    CREATE TABLE public.languages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code TEXT NOT NULL UNIQUE
    );
    CREATE TABLE public.partner_languages (
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      language_id UUID NOT NULL REFERENCES public.languages(id) ON DELETE CASCADE,
      status public.moderation_status NOT NULL DEFAULT 'approved'
    );
    CREATE TABLE public.recommendations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      source_id TEXT,
      title_en TEXT NOT NULL,
      exclusive_partner_id UUID NULL REFERENCES public.partners(id)
    );
    CREATE TABLE public.recommendation_partner_eligibility (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recommendation_id VARCHAR(100) NOT NULL,
      partner_id VARCHAR(100) NOT NULL,
      priority_rank INTEGER NOT NULL DEFAULT 1,
      qualification_state public.qualification_state NOT NULL DEFAULT 'idemo_selected',
      participation_state TEXT NOT NULL DEFAULT 'introduction_ready',
      routing_state public.routing_pool_state NOT NULL DEFAULT 'active',
      passport_state TEXT DEFAULT 'draft',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE public.recommendation_slot_reservations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recommendation_id VARCHAR(100) NOT NULL,
      priority_rank INTEGER NOT NULL,
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'reserved',
      reserved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      released_at TIMESTAMPTZ,
      released_reason TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE public.partner_proposals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      proposal_type VARCHAR(50) NOT NULL,
      partner_id VARCHAR(100) NOT NULL,
      recommendation_id VARCHAR(100),
      proposed_rec_payload JSONB,
      rationale TEXT NOT NULL,
      origin VARCHAR(50) NOT NULL,
      review_state VARCHAR(50) NOT NULL DEFAULT 'pending_review',
      revision INTEGER NOT NULL DEFAULT 1,
      curator_locked BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE public.proposal_revision_history (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      proposal_id UUID NOT NULL REFERENCES public.partner_proposals(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL,
      previous_state VARCHAR(50) NOT NULL,
      new_state VARCHAR(50) NOT NULL,
      changed_by TEXT NOT NULL,
      changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      payload_snapshot JSONB NOT NULL
    );
    CREATE TABLE public.inquiries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recommendation_id UUID,
      public_reference_code TEXT NOT NULL,
      inquiry_domain TEXT NOT NULL DEFAULT 'curated',
      visitor_notes TEXT,
      requested_start_at TIMESTAMPTZ,
      requested_end_at TIMESTAMPTZ,
      status public.inquiry_status NOT NULL DEFAULT 'matching',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE public.inquiry_matches (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      inquiry_id UUID NOT NULL REFERENCES public.inquiries(id) ON DELETE CASCADE,
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      status public.match_status NOT NULL DEFAULT 'offered',
      offered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 minutes',
      viewed_at TIMESTAMPTZ
    );
    CREATE TABLE public.inquiry_private_contacts (
      inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id) ON DELETE CASCADE,
      visitor_name TEXT
    );
    CREATE TABLE public.inquiry_private_escape_snapshots (
      inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id) ON DELETE CASCADE,
      public_code TEXT,
      internal_hotel_ref TEXT,
      discount_percent INT,
      currency_code TEXT,
      regular_price_minor INT,
      preferential_price_minor INT,
      monetary_saving_minor INT,
      duration_nights INT,
      day_spa_access_label TEXT,
      requested_adults INT,
      requested_children INT,
      board_basis TEXT
    );
    CREATE TABLE public.partner_privileges (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
    );
    CREATE TABLE public.private_escape_offers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      public_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
    );
    CREATE TABLE public.personal_request_proposals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      note TEXT
    );
    CREATE TABLE public.audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_auth_user_id UUID,
      actor_partner_id UUID,
      actor_role VARCHAR(50) NOT NULL,
      action VARCHAR(100) NOT NULL,
      resource_type VARCHAR(100) NOT NULL,
      resource_id UUID NOT NULL,
      result VARCHAR(50) NOT NULL DEFAULT 'success',
      safe_metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_creator(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT EXISTS (
        SELECT 1 FROM public.creator_authority_registry car
        JOIN auth.users u ON u.id = car.creator_user_id
        WHERE car.status = 'ACTIVE' AND car.creator_user_id = p_user_id
          AND u.deleted_at IS NULL AND u.email_confirmed_at IS NOT NULL
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_super_admin(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT EXISTS (
        SELECT 1 FROM auth.users u
        WHERE u.id = p_user_id AND u.deleted_at IS NULL AND u.email_confirmed_at IS NOT NULL
          AND LOWER(COALESCE(u.raw_app_meta_data ->> 'role', '')) = 'super_admin'
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.country_audit_resource_uuid(p_country_code TEXT)
    RETURNS UUID LANGUAGE plpgsql IMMUTABLE STRICT SET search_path = '' AS $$
    DECLARE v_hash BYTEA; v_bytes BYTEA;
    BEGIN
      v_hash := pg_catalog.sha256(pg_catalog.convert_to('idemo:country:' || UPPER(pg_catalog.btrim(p_country_code)), 'UTF8'));
      v_bytes := pg_catalog.substr(v_hash, 1, 16);
      v_bytes := pg_catalog.set_byte(v_bytes, 6, (pg_catalog.get_byte(v_bytes, 6) & 15) | 80);
      v_bytes := pg_catalog.set_byte(v_bytes, 8, (pg_catalog.get_byte(v_bytes, 8) & 63) | 128);
      RETURN pg_catalog.encode(v_bytes, 'hex')::UUID;
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.revoke_partner_session(p_token_hash TEXT)
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      UPDATE public.partner_sessions SET revoked_at = NOW() WHERE token_hash = p_token_hash AND revoked_at IS NULL;
      RETURN jsonb_build_object('success', true);
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.sync_partner_applied_recs_from_reservations_internal(p_partner_id UUID)
    RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN RETURN; END;
    $$;

    CREATE OR REPLACE FUNCTION public.sync_partner_languages_from_published_passport(p_partner_id UUID)
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN RETURN jsonb_build_object('synced', true, 'count', 0); END;
    $$;

    INSERT INTO auth.users (id, email, email_confirmed_at, raw_app_meta_data)
    VALUES ('${CREATOR_UID}', 'creator@idemo.local', NOW(), '{"role":"super_admin"}'::JSONB);

    INSERT INTO public.creator_authority_registry (creator_user_id, status)
    VALUES ('${CREATOR_UID}', 'ACTIVE');

    INSERT INTO public.countries (code, slug, name_en, name_local, public_launch_status, is_test_country) VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'LIVE', FALSE),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'STUDIO_DRAFT', FALSE),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'STUDIO_DRAFT', FALSE),
      ('HU', 'hungary', 'Hungary', 'Magyarorszag', 'STUDIO_DRAFT', FALSE),
      ('ES', 'spain', 'Spain', 'Espana', 'STUDIO_DRAFT', FALSE),
      ('IT', 'italy', 'Italy', 'Italia', 'STUDIO_DRAFT', FALSE),
      ('GR', 'greece', 'Greece', 'Ellada', 'STUDIO_DRAFT', FALSE),
      ('TR', 'turkey', 'Turkey', 'Turkiye', 'STUDIO_DRAFT', FALSE),
      ('PT', 'portugal', 'Portugal', 'Portugal', 'STUDIO_DRAFT', FALSE),
      ('ZZ', 'zz-test', 'Test Country', 'Test', 'STUDIO_DRAFT', TRUE);

    -- Canonical RS template (pre-migration legacy IDEMO -> upgraded to IDEMO-RS by 20261229030000)
    INSERT INTO public.partners (
      id, name, public_code, passport_pin_hash, must_change_pin, status, country_code,
      studio_verification_status, concierge_routing_eligible, is_open_for_inquiries
    ) VALUES (
      '${CANONICAL_RS_TEMPLATE_ID}',
      'IDEMO Serbia Onboarding Template',
      'IDEMO',
      extensions.crypt('${SYNTHETIC_RS_PIN}', extensions.gen_salt('bf', 4)),
      TRUE, 'active', 'RS', 'unverified', FALSE, FALSE
    );

    -- Existing individual non-RS partner in ME with admin-reset temporary PIN
    INSERT INTO public.partners (
      id, name, public_code, passport_pin_hash, must_change_pin, status, country_code,
      studio_verification_status, concierge_routing_eligible, is_open_for_inquiries
    ) VALUES (
      'b0000000-0000-0000-0000-000000000011',
      'Kotor Existing Guide',
      'KOTOR_EXISTING',
      extensions.crypt('1234', extensions.gen_salt('bf', 4)),
      TRUE, 'active', 'ME', 'verified', TRUE, TRUE
    );
  `);

  // Execute VERBATIM P2.1-C + Universal Template Naming SQL migrations in chronological order
  await db.exec(MIG_P21C);
  await db.exec(MIG_NAMING);

  // Provision ME & ES templates and enable RS, ME, ES via REAL Creator RPCs (HR, HU, IT, GR, TR, PT stay disabled!)
  await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
  const provMe = await db.query<{ r: any }>(
    `SELECT public.idemo_creator_provision_onboarding_template_secure($1, $2, $3, $4) AS r`,
    ['ME', 'IDEMO-ME', SYNTHETIC_ME_PIN, 'P2.3 local test ME']
  );
  assert.equal(provMe.rows[0]?.r?.success, true, `ME provision failed: ${JSON.stringify(provMe.rows[0]?.r)}`);

  const provEs = await db.query<{ r: any }>(
    `SELECT public.idemo_creator_provision_onboarding_template_secure($1, $2, $3, $4) AS r`,
    ['ES', 'IDEMO-ES', SYNTHETIC_ES_PIN, 'P2.3 local test ES']
  );
  assert.equal(provEs.rows[0]?.r?.success, true, `ES provision failed: ${JSON.stringify(provEs.rows[0]?.r)}`);

  for (const cc of ['RS', 'ME', 'ES']) {
    const enRes = await db.query<{ r: any }>(
      `SELECT public.idemo_creator_set_country_partner_onboarding_secure($1, TRUE, $2) AS r`,
      [cc, `Enable ${cc} for P2.3 local test`]
    );
    assert.equal(enRes.rows[0]?.r?.success, true, `Enable ${cc} failed: ${JSON.stringify(enRes.rows[0]?.r)}`);
  }

  await setDbAuthContext(db, { uid: null, role: 'service_role' });

  const { supabase } = createPGliteSupabaseAdapter(db);
  return { db, supabaseShim: supabase };
}

// ============================================================================
// PART 1: FRONTEND SERVICES -> REAL EDGE HANDLER -> REAL PGLITE SQL
// ============================================================================

let passedCount = 0;
async function runCheck(label: string, fn: () => Promise<void>) {
  await fn();
  passedCount += 1;
  console.log(`  [PASS] ${label}`);
}

console.log('=== IDEMO Stage P2.3 Integration & Real Local Browser Verification Suite ===');

// In-memory Storage shim for Node/Bun Part 1 service tests
const memorySessionStore = new Map<string, string>();
const memoryLocalStore = new Map<string, string>();
(globalThis as any).sessionStorage = {
  getItem: (k: string) => (memorySessionStore.has(k) ? memorySessionStore.get(k)! : null),
  setItem: (k: string, v: string) => { memorySessionStore.set(k, String(v)); },
  removeItem: (k: string) => { memorySessionStore.delete(k); },
  clear: () => { memorySessionStore.clear(); },
  key: (i: number) => Array.from(memorySessionStore.keys())[i] ?? null,
  get length() { return memorySessionStore.size; },
};
(globalThis as any).localStorage = {
  getItem: (k: string) => (memoryLocalStore.has(k) ? memoryLocalStore.get(k)! : null),
  setItem: (k: string, v: string) => { memoryLocalStore.set(k, String(v)); },
  removeItem: (k: string) => { memoryLocalStore.delete(k); },
  clear: () => { memoryLocalStore.clear(); },
  key: (i: number) => Array.from(memoryLocalStore.keys())[i] ?? null,
  get length() { return memoryLocalStore.size; },
};

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.VITE_SUPABASE_ANON_KEY = 'local-p23-test-anon-key';
const metaEnv = (import.meta as any).env;
if (metaEnv) {
  metaEnv.VITE_SUPABASE_URL = 'http://127.0.0.1:54321';
  metaEnv.VITE_SUPABASE_ANON_KEY = 'local-p23-test-anon-key';
}

const { db, supabaseShim } = await createP23PgliteHarness();
const edgeDeps: PartnerResolutionDeps = {
  supabase: supabaseShim,
  supabaseUrl: envVars.SUPABASE_URL,
  serviceRoleKey: envVars.SUPABASE_SERVICE_ROLE_KEY,
  supabaseAnonKey: envVars.SUPABASE_ANON_KEY,
};

let inject503AfterCommitOnce = false;
let capturedEdgeRequests: Array<{ method: string; path: string; body?: any }> = [];

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (!urlStr.includes('/functions/v1/partner_resolution')) {
    throw new Error(`UNEXPECTED_EXTERNAL_NETWORK_CALL: ${urlStr}`);
  }
  if (init?.signal?.aborted) {
    const abortErr: any = new Error('The operation was aborted.');
    abortErr.name = 'AbortError';
    throw abortErr;
  }
  const parsedUrl = new URL(urlStr);
  const bodyStr = typeof init?.body === 'string' ? init.body : undefined;
  capturedEdgeRequests.push({
    method: (init?.method || 'GET').toUpperCase(),
    path: parsedUrl.pathname + parsedUrl.search,
    body: bodyStr ? JSON.parse(bodyStr) : undefined,
  });

  const req = new Request(urlStr, {
    method: init?.method || 'GET',
    headers: init?.headers,
    body: bodyStr,
  });
  const realResp = await handlePartnerResolutionRequest(req, edgeDeps);

  if (inject503AfterCommitOnce && parsedUrl.pathname.endsWith('/onboarding/complete')) {
    inject503AfterCommitOnce = false;
    return new Response(JSON.stringify({ success: false, error: 'UPSTREAM_TIMEOUT' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return realResp;
}) as typeof globalThis.fetch;

try {
  await runCheck('P23-INT-01 [ACTUAL HANDLER + PGLITE SQL] Authoritative availability across all 8+ countries, ZZ exclusion & AbortController cancellation', async () => {
    for (const cc of ['RS', 'ME', 'ES']) {
      const avail = await checkPartnerOnboardingAvailability(cc);
      assert.equal(avail.success, true, `${cc} availability call should succeed`);
      assert.equal(avail.available, true, `${cc} should be available`);
      assert.equal(avail.country_code, cc);
      assert.equal(evaluateFirstTimeRegistrationGuard(cc, avail).allowed, true);
    }

    for (const cc of ['HR', 'HU', 'IT', 'GR', 'TR', 'PT']) {
      const avail = await checkPartnerOnboardingAvailability(cc);
      assert.equal(avail.success, true);
      assert.equal(avail.available, false, `${cc} should remain disabled by default`);
      assert.equal(avail.country_code, cc);
      assert.equal(evaluateFirstTimeRegistrationGuard(cc, avail).allowed, false);
    }

    // ZZ permanently blocked client-side and server-side
    const zzAvail = await checkPartnerOnboardingAvailability('ZZ');
    assert.equal(zzAvail.available, false);
    assert.equal(evaluateFirstTimeRegistrationGuard('ZZ', zzAvail).allowed, false);

    // AbortController cleanly aborts without treating aborted call as available
    const ac = new AbortController();
    ac.abort();
    const aborted = await checkPartnerOnboardingAvailability('RS', { signal: ac.signal });
    assert.equal(aborted.available, false);
    assert.equal(aborted.reason_code, 'REQUEST_ABORTED');
  });

  await runCheck('P23-INT-02 [ACTUAL HANDLER + PGLITE SQL] Universal 2-step onboarding (IDEMO-RS, IDEMO-ME, IDEMO-ES) + personal login + STUDIO_VERIFICATION_REQUIRED classification', async () => {
    const cases = [
      { cc: 'RS', templateCode: 'IDEMO-RS', tplPin: SYNTHETIC_RS_PIN, personalCode: 'BELGRADE_ART' },
      { cc: 'ME', templateCode: 'IDEMO-ME', tplPin: SYNTHETIC_ME_PIN, personalCode: 'KOTOR_SKIPPER' },
      { cc: 'ES', templateCode: 'IDEMO-ES', tplPin: SYNTHETIC_ES_PIN, personalCode: 'SEVILLA_HOST' },
    ];

    for (const tc of cases) {
      partnerSessionStorage.clearPartnerSession();
      clearOnboardingAttemptState();

      // Step 1: POST /onboarding/login
      const step1 = await authenticatePartnerOnboarding(tc.templateCode, tc.tplPin, tc.cc);
      assert.equal(step1.success, true, `${tc.templateCode} login must succeed: ${step1.error}`);
      assert.ok(step1.sessionToken, 'Must receive ephemeral template session token');
      assert.equal(step1.partner?.country_code, tc.cc);
      // Template session MUST NOT be stored in partnerSessionStorage
      assert.equal(partnerSessionStorage.getPartnerSession(), null, 'Template token must NEVER be persisted in partnerSessionStorage');

      const idemKey = crypto.randomUUID();
      setInMemoryOnboardingTemplateSession({
        countryCode: tc.cc,
        sessionToken: step1.sessionToken,
        templatePublicCode: tc.templateCode,
        expiresAt: step1.expiresAt,
      });
      saveOnboardingAttemptState({
        countryCode: tc.cc,
        idempotencyKey: idemKey,
        chosenPartnerCode: tc.personalCode,
        templatePublicCode: tc.templateCode,
        templateExpiresAt: step1.expiresAt,
        status: 'template_authenticated',
        updatedAt: new Date().toISOString(),
      });

      // Zero plaintext PINs and ZERO templateSessionToken in sessionStorage or localStorage
      const rawSession = memorySessionStore.get(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY) || '';
      assert.equal(rawSession.includes(tc.tplPin), false, 'Template PIN must NEVER exist in sessionStorage');
      assert.equal(rawSession.includes(SYNTHETIC_NEW_PIN), false, 'Personal PIN must NEVER exist in sessionStorage');
      assert.equal(rawSession.includes(step1.sessionToken), false, 'Sensitive templateSessionToken must NEVER exist in sessionStorage');

      // Step 2: POST /onboarding/complete
      const step2 = await completePartnerOnboarding({
        sessionToken: step1.sessionToken,
        currentPin: tc.tplPin,
        newPin: SYNTHETIC_NEW_PIN,
        confirmNewPin: SYNTHETIC_NEW_PIN,
        partnerName: tc.personalCode,
        expectedCountryCode: tc.cc,
        idempotencyKey: idemKey,
      });
      assert.equal(step2.success, true, `${tc.cc} onboarding complete must succeed: ${step2.error}`);
      assert.equal(step2.publicCode, tc.personalCode);
      assert.equal(step2.countryCode, tc.cc);

      // Step 3: Single personal POST /login
      const personalLogin = await loginPartner(tc.personalCode, SYNTHETIC_NEW_PIN);
      assert.equal(personalLogin.success, true, `Personal login for ${tc.personalCode} must succeed`);
      assert.equal(personalLogin.partner?.public_code, tc.personalCode);
      assert.equal(personalLogin.partner?.must_change_pin, false);

      // Step 4: Authenticated /me & /opportunities (must gracefully classify STUDIO_VERIFICATION_REQUIRED!)
      const me = await fetchAuthenticatedPartnerProfile();
      assert.equal(me.success, true);
      assert.equal(me.profile?.country_code, tc.cc);

      const opps = await fetchPartnerOpportunities('new');
      assert.equal(opps.success, false, 'Unverified newly created partner must be commercially gated on /opportunities');
      assert.equal(
        isExpectedPendingVerificationOpportunitiesError(opps.errorCode, opps.error),
        true,
        `Expected pending-verification classification, got code=${opps.errorCode} error=${opps.error}`
      );

      await logoutPartner();
    }
  });

  await runCheck('P23-INT-03 [ACTUAL HANDLER + PGLITE SQL] Legacy IDEMO rejected on /onboarding/login & template code rejected on personal /login', async () => {
    const legacyStep1 = await authenticatePartnerOnboarding('IDEMO', SYNTHETIC_RS_PIN, 'RS');
    assert.equal(legacyStep1.success, false, 'Legacy IDEMO must NEVER authenticate after universal naming migration');

    const templateOnPersonalLogin = await loginPartner('IDEMO-RS', SYNTHETIC_RS_PIN);
    assert.equal(templateOnPersonalLogin.success, false);
    assert.equal(templateOnPersonalLogin.errorCode, 'USE_COUNTRY_SCOPED_ONBOARDING_AUTH');
  });

  await runCheck('P23-INT-04 [ACTUAL HANDLER + PGLITE SQL] Lost-response 503 recovery preserves idempotencyKey across refresh and returns same partnerId without duplicates', async () => {
    clearOnboardingAttemptState();
    const step1 = await authenticatePartnerOnboarding('IDEMO-ES', SYNTHETIC_ES_PIN, 'ES');
    assert.equal(step1.success, true);

    const idemKey = crypto.randomUUID();
    setInMemoryOnboardingTemplateSession({
      countryCode: 'ES',
      sessionToken: step1.sessionToken!,
      templatePublicCode: 'IDEMO-ES',
      expiresAt: step1.expiresAt,
    });
    saveOnboardingAttemptState({
      countryCode: 'ES',
      idempotencyKey: idemKey,
      chosenPartnerCode: 'MADRID_RECOVERY',
      templatePublicCode: 'IDEMO-ES',
      templateExpiresAt: step1.expiresAt,
      status: 'template_authenticated',
      updatedAt: new Date().toISOString(),
    });

    // Inject 1-shot 503 AFTER server commits DB row!
    inject503AfterCommitOnce = true;
    const lostRes = await completePartnerOnboarding({
      sessionToken: step1.sessionToken!,
      currentPin: SYNTHETIC_ES_PIN,
      newPin: SYNTHETIC_NEW_PIN,
      confirmNewPin: SYNTHETIC_NEW_PIN,
      partnerName: 'MADRID_RECOVERY',
      expectedCountryCode: 'ES',
      idempotencyKey: idemKey,
    });
    assert.equal(lostRes.success, false);
    assert.equal(lostRes.outcomeUnknown, true);
    const decision = classifyOnboardingCompleteOutcome(lostRes);
    assert.equal(decision.kind, 'outcome_unknown');
    assert.equal(decision.preserveIdempotencyKey, true);

    // Save non-secret unknown outcome state (templateSessionToken remains strictly in memory!)
    saveOnboardingAttemptState({
      countryCode: 'ES',
      idempotencyKey: idemKey,
      chosenPartnerCode: 'MADRID_RECOVERY',
      templatePublicCode: 'IDEMO-ES',
      templateExpiresAt: step1.expiresAt,
      status: 'outcome_unknown',
      lastErrorCode: decision.errorCode,
      updatedAt: new Date().toISOString(),
    });

    const rawStoredRecovery = memorySessionStore.get(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY) || '';
    assert.equal(rawStoredRecovery.includes(step1.sessionToken!), false, 'Sensitive templateSessionToken must NEVER be stored in sessionStorage');

    const restored = readOnboardingAttemptState('ES');
    assert.ok(restored, 'Must restore non-secret attempt state');
    const resolvedKey = resolveStableOnboardingIdempotencyKey({
      existingState: restored,
      countryCode: 'ES',
      chosenPartnerCode: 'MADRID_RECOVERY',
    });
    assert.equal(resolvedKey, idemKey, 'Must preserve exact idempotencyKey');

    const liveMemSession = getInMemoryOnboardingTemplateSession('ES');
    assert.ok(liveMemSession?.sessionToken, 'In-memory template session must support same-session safe replay');

    // Safe replay with SAME idempotencyKey & SAME PIN returns authoritative success (zero duplicate!)
    const replayRes = await completePartnerOnboarding({
      sessionToken: liveMemSession.sessionToken,
      currentPin: SYNTHETIC_ES_PIN,
      newPin: SYNTHETIC_NEW_PIN,
      confirmNewPin: SYNTHETIC_NEW_PIN,
      partnerName: 'MADRID_RECOVERY',
      expectedCountryCode: 'ES',
      idempotencyKey: resolvedKey,
    });
    assert.equal(replayRes.success, true, `Idempotent replay must recover cleanly: ${replayRes.error}`);
    assert.equal(replayRes.publicCode, 'MADRID_RECOVERY');

    const countRow = await db.query(
      `SELECT count(*)::int AS cnt FROM public.partners WHERE upper(public_code) = 'MADRID_RECOVERY'`
    );
    assert.equal((countRow.rows[0] as any).cnt, 1, 'Exactly one partner row must exist (zero duplicates)');
  });

  await runCheck('P23-INT-05 [ACTUAL HANDLER + PGLITE SQL] Replay conflicts (different PIN, different partner code, duplicate code, mid-session disablement)', async () => {
    const step1 = await authenticatePartnerOnboarding('IDEMO-ME', SYNTHETIC_ME_PIN, 'ME');
    assert.equal(step1.success, true);

    const idemKey = crypto.randomUUID();
    const ok = await completePartnerOnboarding({
      sessionToken: step1.sessionToken!,
      currentPin: SYNTHETIC_ME_PIN,
      newPin: SYNTHETIC_NEW_PIN,
      confirmNewPin: SYNTHETIC_NEW_PIN,
      partnerName: 'BUDVA_SAIL',
      expectedCountryCode: 'ME',
      idempotencyKey: idemKey,
    });
    assert.equal(ok.success, true);

    // Same key, DIFFERENT PIN -> IDEMPOTENCY_PIN_MISMATCH
    const pinMismatch = await completePartnerOnboarding({
      sessionToken: step1.sessionToken!,
      currentPin: SYNTHETIC_ME_PIN,
      newPin: SYNTHETIC_ALT_PIN,
      confirmNewPin: SYNTHETIC_ALT_PIN,
      partnerName: 'BUDVA_SAIL',
      expectedCountryCode: 'ME',
      idempotencyKey: idemKey,
    });
    assert.equal(pinMismatch.success, false);
    assert.equal(classifyOnboardingCompleteOutcome(pinMismatch).kind, 'pin_mismatch_replay');

    // Same key, DIFFERENT partner code -> IDEMPOTENCY_PAYLOAD_CONFLICT
    const payloadConflict = await completePartnerOnboarding({
      sessionToken: step1.sessionToken!,
      currentPin: SYNTHETIC_ME_PIN,
      newPin: SYNTHETIC_NEW_PIN,
      confirmNewPin: SYNTHETIC_NEW_PIN,
      partnerName: 'OTHER_CODE',
      expectedCountryCode: 'ME',
      idempotencyKey: idemKey,
    });
    assert.equal(payloadConflict.success, false);
    assert.equal(classifyOnboardingCompleteOutcome(payloadConflict).kind, 'payload_conflict');

    // Revoked/consumed template session with a NEW idempotency key fails closed as session_expired_or_revoked
    const consumedSession = await completePartnerOnboarding({
      sessionToken: step1.sessionToken!,
      currentPin: SYNTHETIC_ME_PIN,
      newPin: SYNTHETIC_NEW_PIN,
      confirmNewPin: SYNTHETIC_NEW_PIN,
      partnerName: 'BUDVA_SAIL',
      expectedCountryCode: 'ME',
      idempotencyKey: crypto.randomUUID(),
    });
    assert.equal(consumedSession.success, false);
    assert.equal(classifyOnboardingCompleteOutcome(consumedSession).kind, 'session_expired_or_revoked');

    // Fresh template session + DUPLICATE partner code -> CODE_ALREADY_EXISTS
    const step1b = await authenticatePartnerOnboarding('IDEMO-ME', SYNTHETIC_ME_PIN, 'ME');
    assert.equal(step1b.success, true);

    const dupCode = await completePartnerOnboarding({
      sessionToken: step1b.sessionToken!,
      currentPin: SYNTHETIC_ME_PIN,
      newPin: SYNTHETIC_NEW_PIN,
      confirmNewPin: SYNTHETIC_NEW_PIN,
      partnerName: 'BUDVA_SAIL',
      expectedCountryCode: 'ME',
      idempotencyKey: crypto.randomUUID(),
    });
    assert.equal(dupCode.success, false);
    assert.equal(classifyOnboardingCompleteOutcome(dupCode).kind, 'duplicate_code');

    // Mid-session country disablement -> COUNTRY_ONBOARDING_DISABLED (or revoked session)
    await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
    await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure($1, FALSE, $2)`, [
      'ME',
      'Mid-session disable test',
    ]);
    await setDbAuthContext(db, { uid: null, role: 'service_role' });

    const midDisabled = await completePartnerOnboarding({
      sessionToken: step1b.sessionToken!,
      currentPin: SYNTHETIC_ME_PIN,
      newPin: SYNTHETIC_NEW_PIN,
      confirmNewPin: SYNTHETIC_NEW_PIN,
      partnerName: 'TIVAT_NEW',
      expectedCountryCode: 'ME',
      idempotencyKey: crypto.randomUUID(),
    });
    assert.equal(midDisabled.success, false);
    const midKind = classifyOnboardingCompleteOutcome(midDisabled).kind;
    assert.ok(
      midKind === 'country_disabled' || midKind === 'session_expired_or_revoked',
      `Expected country_disabled or session_expired_or_revoked, got ${midKind} (${midDisabled.errorCode})`
    );
    // Re-enable ME for Part 2 browser verification
    await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
    await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure($1, TRUE, $2)`, [
      'ME',
      'Re-enable ME for Part 2',
    ]);
    await setDbAuthContext(db, { uid: null, role: 'service_role' });
  });

  await runCheck('P23-INT-06 [ACTUAL HANDLER + PGLITE SQL] Existing non-RS individual partner mandatory PIN change uses separate confirm_new_pin & partner_name (zero colon-packing)', async () => {
    capturedEdgeRequests = [];
    const loginRes = await loginPartner('KOTOR_EXISTING', '1234');
    assert.equal(loginRes.success, true);
    assert.equal(loginRes.partner?.must_change_pin, true);

    const guard = evaluateMustChangePinGuard({
      activeCountryIsoCode: 'ME',
      partnerId: loginRes.partner?.id,
      partnerPublicCode: loginRes.partner?.public_code,
      partnerServerCountryCode: 'ME',
    });
    assert.equal(guard.allowed, true);

    const pinRes = await changePartnerPin('1234', '5678', '5678', 'Kotor Verified');
    assert.equal(pinRes.success, true, `Individual PIN change must succeed: ${pinRes.error}`);

    const changePinReq = capturedEdgeRequests.find((r) => r.path.endsWith('/change-pin'));
    assert.ok(changePinReq, 'Must have called /change-pin');
    assert.equal(changePinReq.body.confirm_new_pin, '5678', 'confirm_new_pin must NEVER contain colon-packed partner name');
    assert.equal(changePinReq.body.partner_name, 'Kotor Verified', 'partner_name must be sent as separate JSON field');

    // Re-login with updated code 'KOTOR VERIFIED' and new PIN succeeds with must_change_pin = false
    const relogin = await loginPartner('KOTOR VERIFIED', '5678');
    assert.equal(relogin.success, true, `Re-login with updated code must succeed: ${relogin.error}`);
    assert.equal(relogin.partner?.public_code, 'KOTOR VERIFIED');
    assert.equal(relogin.partner?.must_change_pin, false);
    await logoutPartner();
  });

  await runCheck('P23-INT-07 [UNIT] Pre-launch recruitment invite links allow LIVE & STUDIO_DRAFT countries, reject ZZ, and strip partner_invite outside partners screen', async () => {
    assert.equal(resolveEligiblePartnerInviteCountryId('es'), 'spain');
    assert.equal(resolveEligiblePartnerInviteCountryId('me'), 'montenegro');
    assert.equal(resolveEligiblePartnerInviteCountryId('rs'), 'serbia');
    assert.equal(resolveEligiblePartnerInviteCountryId('zz'), null);
    assert.equal(resolveEligiblePartnerInviteCountryId('unknown'), null);

    const esInvite = buildPartnerInvitePath({ countryId: 'spain', lang: 'es' });
    assert.equal(esInvite, '/?country=es&lang=es&screen=partners&partner_invite=1');

    const parsed = parseCampaignDeepLink(esInvite.slice(1));
    assert.equal(parsed.screenParam, 'partners');
    assert.equal(parsed.partnerInviteParam, true);
    assert.equal(parsed.partnerInviteCountryId, 'spain');

    const zzParsed = parseCampaignDeepLink('?country=zz&lang=en&screen=partners&partner_invite=1');
    assert.equal(zzParsed.partnerInviteCountryId, null);

    const homeCanonical = buildCanonicalAppScreenPath({
      screen: 'home',
      countryId: 'serbia',
      lang: 'sr',
      partnerInvite: true,
    });
    assert.equal(homeCanonical.includes('partner_invite'), false, 'partner_invite must NEVER leak onto non-partner screens');
  });

  await runCheck('P23-INT-08 [UNIT] Legacy provisionNewPartnerOnServer fails closed with zero hardcoded IDEMO/1611 login calls', async () => {
    capturedEdgeRequests = [];
    const legacy = await provisionNewPartnerOnServer('LEGACY_TRY', '4321');
    assert.equal(legacy.success, false);
    assert.ok(legacy.error?.includes('LEGACY_PROVISIONING_RETIRED'));
    assert.equal(capturedEdgeRequests.length, 0, 'Retired helper must make zero network calls');
  });

  // ============================================================================
  // PART 2: REAL LOCAL HEADLESS CHROMIUM VERIFICATION VIA CDP
  // ============================================================================

  const CHROME_BIN =
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
  assert.ok(fs.existsSync(CHROME_BIN), `Local headless Chromium binary missing at ${CHROME_BIN}`);

  // Restore original fetch for Bun HTTP/CDP client communication
  globalThis.fetch = originalFetch;

  // Start ephemeral local HTTP server on 127.0.0.1:0 routing /functions/v1/partner_resolution/* -> REAL handlePartnerResolutionRequest + PGlite
  const TMP_BROWSER_DIST = '/tmp/idemo_p23_browser_dist';
  let browserInject503Once = false;
  let browserExternalRequestCount = 0;

  // First bind ephemeral port via Bun.serve so we know the exact local origin to embed in the isolated temp build
  const server = (globalThis as any).Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(req: Request): Promise<Response> {
      const url = new URL(req.url);

      // 1. Real Edge Function route backed by disposable PGlite
      if (url.pathname.startsWith('/functions/v1/partner_resolution')) {
        const edgeResp = await handlePartnerResolutionRequest(req, edgeDeps);
        if (browserInject503Once && req.method === 'POST' && url.pathname.endsWith('/onboarding/complete')) {
          browserInject503Once = false;
          return new Response(JSON.stringify({ success: false, error: 'SIMULATED_GATEWAY_503' }), {
            status: 503,
            headers: {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-partner-session-token',
            },
          });
        }
        return edgeResp;
      }

      // 2. Synthetic empty REST/Functions responses for non-onboarding auxiliary reads (ZERO live Supabase calls)
      if (url.pathname.startsWith('/rest/v1/') || url.pathname.startsWith('/functions/v1/')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }

      // 3. Static SPA asset serving from isolated /tmp/idemo_p23_browser_dist
      const cleanPath = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      const candidate = path.join(TMP_BROWSER_DIST, cleanPath.replace(/^\/+/, ''));
      const resolved = path.resolve(candidate);
      if (resolved.startsWith(path.resolve(TMP_BROWSER_DIST)) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        return new Response((globalThis as any).Bun.file(resolved));
      }
      return new Response((globalThis as any).Bun.file(path.join(TMP_BROWSER_DIST, 'index.html')));
    },
  });

  const localOrigin = `http://127.0.0.1:${server.port}`;
  envVars.ALLOWED_ORIGINS = localOrigin;

  // Build isolated temporary bundle pointing VITE_SUPABASE_URL strictly at localOrigin (leaves workspace untouched)
  fs.rmSync(TMP_BROWSER_DIST, { recursive: true, force: true });
  execFileSync(
    path.join(ROOT, 'node_modules/.bin/vite'),
    ['build', '--outDir', TMP_BROWSER_DIST, '--emptyOutDir', '--logLevel', 'error'],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        VITE_SUPABASE_URL: localOrigin,
        VITE_SUPABASE_ANON_KEY: 'local-p23-synthetic-anon-key',
      },
      stdio: 'pipe',
    }
  );

  // Launch real headless Chromium with CDP
  const chromeProc = spawn(
    CHROME_BIN,
    [
      '--headless',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsUrl = await new Promise<string>((resolve, reject) => {
    let stderrBuf = '';
    const timeout = setTimeout(() => reject(new Error(`Timed out waiting for Chromium CDP: ${stderrBuf}`)), 15000);
    chromeProc.stderr?.on('data', (chunk) => {
      stderrBuf += chunk.toString();
      const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
    chromeProc.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Chromium exited early (${code}): ${stderrBuf}`));
    });
  });

  // Connect to page target via CDP WebSocket
  const targetsResp = await originalFetch(`${wsUrl.replace('ws://', 'http://').split('/devtools/')[0]}/json/list`);
  const targets = (await targetsResp.json()) as Array<{ type: string; webSocketDebuggerUrl: string }>;
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  assert.ok(pageTarget?.webSocketDebuggerUrl, 'Must obtain Chromium page CDP WebSocket URL');

  const cdpWs = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise<void>((resolve, reject) => {
    cdpWs.onopen = () => resolve();
    cdpWs.onerror = (e) => reject(e);
  });

  let nextCdpId = 1;
  const pendingCdp = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void }>();
  const pageExceptions: string[] = [];
  const externalNetworkUrls: string[] = [];

  cdpWs.onmessage = (evt) => {
    const msg = JSON.parse(String(evt.data));
    if (msg.id && pendingCdp.has(msg.id)) {
      const p = pendingCdp.get(msg.id)!;
      pendingCdp.delete(msg.id);
      if (msg.error) p.reject(new Error(`CDP error ${msg.error.code}: ${msg.error.message}`));
      else p.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const text =
        msg.params?.exceptionDetails?.exception?.description ||
        msg.params?.exceptionDetails?.text ||
        'Unknown JS exception';
      pageExceptions.push(text);
    } else if (msg.method === 'Network.requestWillBeSent') {
      const reqUrl = String(msg.params?.request?.url || '');
      if (
        reqUrl.startsWith('http://') ||
        reqUrl.startsWith('https://')
      ) {
        if (!reqUrl.startsWith(localOrigin) && !reqUrl.startsWith('https://fonts.googleapis.com') && !reqUrl.startsWith('https://fonts.gstatic.com')) {
          if (reqUrl.includes('supabase.co')) {
            browserExternalRequestCount += 1;
            externalNetworkUrls.push(reqUrl);
          }
        }
      }
    }
  };

  const cdpSend = (method: string, params: Record<string, any> = {}) =>
    new Promise<any>((resolve, reject) => {
      const id = nextCdpId++;
      pendingCdp.set(id, { resolve, reject });
      cdpWs.send(JSON.stringify({ id, method, params }));
    });

  const evalJs = async <T = any>(expression: string): Promise<T> => {
    const res = await cdpSend('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res?.exceptionDetails) {
      throw new Error(`Browser eval exception: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`);
    }
    return res?.result?.value as T;
  };

  const waitForSelector = async (selector: string, timeoutMs = 10000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const exists = await evalJs<boolean>(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
      if (exists) return;
      await new Promise((r) => setTimeout(r, 80));
    }
    const bodyText = await evalJs<string>(`(document.body?.innerText || '').slice(0, 400)`);
    throw new Error(`Timed out waiting for selector ${selector}. Page text: ${bodyText}`);
  };

  const setViewport = async (width: number, height: number, mobile: boolean) => {
    await cdpSend('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
    });
  };

  const setReactInputValue = async (selector: string, value: string) => {
    await evalJs(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('Input not found: ' + ${JSON.stringify(selector)});
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
  };

  const clickSelector = async (selector: string) => {
    await evalJs(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('Clickable element not found: ' + ${JSON.stringify(selector)});
      el.click();
    })()`);
  };

  const navigateAndWait = async (urlPath: string) => {
    await cdpSend('Page.navigate', { url: `${localOrigin}${urlPath}` });
    await new Promise((r) => setTimeout(r, 350));
  };

  try {
    await cdpSend('Page.enable');
    await cdpSend('Runtime.enable');
    await cdpSend('Network.enable');

    // Clear storage cleanly before starting browser suite
    await navigateAndWait('/');
    await evalJs(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);

    await runCheck('P23-BR-01 [ACTUAL BROWSER EXECUTION] Spain pre-launch invite end-to-end (390x844, es) -> IDEMO-ES -> personal login -> Passport & native disabled submit buttons', async () => {
      await setViewport(390, 844, true);
      await navigateAndWait('/?screen=partners&country=es&lang=es&partner_invite=1');

      await waitForSelector('[data-testid="partner-invite-destination-banner"]');
      await waitForSelector('[data-testid="become-partner-cta"]');

      // Check zero horizontal overflow at 390x844
      const overflowLobby = await evalJs<boolean>(`document.documentElement.scrollWidth > window.innerWidth + 1`);
      assert.equal(overflowLobby, false, 'Must have zero horizontal overflow on 390x844 partner lobby');

      await clickSelector('[data-testid="become-partner-cta"]');
      await waitForSelector('[data-testid="first-time-activation-step1-form"]');

      await setReactInputValue('[data-testid="first-time-step1-code-input"]', 'IDEMO-ES');
      await setReactInputValue('[data-testid="first-time-step1-pin-input"]', SYNTHETIC_ES_PIN);
      await clickSelector('[data-testid="first-time-step1-continue-btn"]');

      await waitForSelector('[data-testid="first-time-activation-step2-form"]');
      await setReactInputValue('[data-testid="step2-personal-code-input"]', 'SOL_GUIDE');
      await setReactInputValue('[data-testid="step2-new-pin-input"]', SYNTHETIC_NEW_PIN);
      await setReactInputValue('[data-testid="step2-confirm-pin-input"]', SYNTHETIC_NEW_PIN);
      await clickSelector('[data-testid="step2-create-profile-submit-btn"]');

      // Auto personal login lands straight in Partner Passport with newly-created banner
      await waitForSelector('[data-testid="newly-created-account-banner"]');
      await waitForSelector('[data-testid="overview-submit-review-btn"]');

      // Assert zero plaintext PINs in sessionStorage, localStorage, or URL
      const leakedPins = await evalJs<boolean>(`(() => {
        const dump = JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + window.location.href;
        return dump.includes(${JSON.stringify(SYNTHETIC_ES_PIN)}) || dump.includes(${JSON.stringify(SYNTHETIC_NEW_PIN)});
      })()`);
      assert.equal(leakedPins, false, 'Zero plaintext PINs may ever appear in browser storage or URL');

      // Section 9 P1.1-C visual fix check: empty passport submit button MUST be natively disabled
      const emptyDisabled = await evalJs<boolean>(`document.querySelector('[data-testid="overview-submit-review-btn"]').disabled === true`);
      assert.equal(emptyDisabled, true, 'overview-submit-review-btn must be natively disabled when passport is not ready');

      // Open intro section, verify intro-submit-review-btn is natively disabled when empty, then fill intro
      await clickSelector('[data-testid="passport-row-intro-photo"]');
      await waitForSelector('[data-testid="intro-submit-review-btn"]');
      const introEmptyDisabled = await evalJs<boolean>(`document.querySelector('[data-testid="intro-submit-review-btn"]').disabled === true`);
      assert.equal(introEmptyDisabled, true, 'intro-submit-review-btn must be natively disabled when passport cannot submit');

      await setReactInputValue('textarea', 'Licensed Madrid and Andalusia cultural guide.');
      await new Promise((r) => setTimeout(r, 150));
      const introReadyEnabled = await evalJs<boolean>(`document.querySelector('[data-testid="intro-submit-review-btn"]').disabled === false`);
      assert.equal(introReadyEnabled, true, 'intro-submit-review-btn should enable once intro is filled');

      // Sign out cleanly for next browser test
      await evalJs(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    });

    await runCheck('P23-BR-02 [ACTUAL BROWSER EXECUTION] Unknown-outcome 503 keeps templateSessionToken strictly in memory (zero browser storage leak) & safely recovers across refresh via personal sign-in (1440x900, en)', async () => {
      await setViewport(1440, 900, false);
      await navigateAndWait('/?screen=partners&country=me&lang=en&partner_invite=1');
      await waitForSelector('[data-testid="become-partner-cta"]');
      await clickSelector('[data-testid="become-partner-cta"]');
      await waitForSelector('[data-testid="first-time-activation-step1-form"]');

      await setReactInputValue('[data-testid="first-time-step1-code-input"]', 'IDEMO-ME');
      await setReactInputValue('[data-testid="first-time-step1-pin-input"]', SYNTHETIC_ME_PIN);
      await clickSelector('[data-testid="first-time-step1-continue-btn"]');
      await waitForSelector('[data-testid="first-time-activation-step2-form"]');

      await setReactInputValue('[data-testid="step2-personal-code-input"]', 'PERAST_REFRESH');
      await setReactInputValue('[data-testid="step2-new-pin-input"]', SYNTHETIC_NEW_PIN);
      await setReactInputValue('[data-testid="step2-confirm-pin-input"]', SYNTHETIC_NEW_PIN);

      // Inject 1-shot 503 after SQL commits
      browserInject503Once = true;
      await clickSelector('[data-testid="step2-create-profile-submit-btn"]');

      await waitForSelector('[data-testid="onboarding-outcome-unknown-panel"]');

      // Verify non-secret idempotencyKey exists and ZERO PINs / ZERO templateSessionToken exist in sessionStorage
      const beforeReload = await evalJs<{ key: string; hasPin: boolean; hasToken: boolean }>(`(() => {
        const raw = sessionStorage.getItem(${JSON.stringify(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY)}) || '';
        const parsed = raw ? JSON.parse(raw) : {};
        return {
          key: parsed.idempotencyKey || '',
          hasPin: raw.includes(${JSON.stringify(SYNTHETIC_ME_PIN)}) || raw.includes(${JSON.stringify(SYNTHETIC_NEW_PIN)}),
          hasToken: 'templateSessionToken' in parsed || 'sessionToken' in parsed || /templateSessionToken/i.test(raw),
        };
      })()`);
      assert.ok(beforeReload.key.length > 10, 'Non-secret idempotencyKey must be saved in sessionStorage');
      assert.equal(beforeReload.hasPin, false, 'Plaintext PINs must NEVER be persisted in sessionStorage');
      assert.equal(beforeReload.hasToken, false, 'Sensitive templateSessionToken must NEVER be persisted in sessionStorage');

      // Reload page: in-memory token is gone by design; non-secret recovery restores prefilled Personal Login
      await cdpSend('Page.reload', { ignoreCache: false });
      await waitForSelector('[data-testid="account-creation-unknown-banner"]');

      const afterReload = await evalJs<{ key: string; codeVal: string; hasToken: boolean }>(`(() => {
        const raw = sessionStorage.getItem(${JSON.stringify(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY)}) || '';
        const parsed = raw ? JSON.parse(raw) : {};
        const inputs = Array.from(document.querySelectorAll('input'));
        const codeInput = inputs.find((el) => (el.value || '').toUpperCase() === 'PERAST_REFRESH');
        return {
          key: parsed.idempotencyKey || '',
          codeVal: codeInput?.value || '',
          hasToken: 'templateSessionToken' in parsed || /templateSessionToken/i.test(raw),
        };
      })()`);
      assert.equal(afterReload.key, beforeReload.key, 'Non-secret idempotencyKey must survive page refresh');
      assert.equal(afterReload.codeVal.toUpperCase(), 'PERAST_REFRESH', 'Chosen partner code must be prefilled for safe personal login recovery');
      assert.equal(afterReload.hasToken, false, 'Zero templateSessionToken in sessionStorage after refresh');

      // Sign in with personal credentials to recover the committed account cleanly (zero duplicate!)
      await evalJs(`(() => {
        const pinInput = document.querySelector('input[type="password"]');
        if (!pinInput) throw new Error('Returning login PIN input not found');
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        setter.call(pinInput, ${JSON.stringify(SYNTHETIC_NEW_PIN)});
        pinInput.dispatchEvent(new Event('input', { bubbles: true }));
        pinInput.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      await evalJs(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          /check|sign in|login|prijav/i.test(b.innerText || '') && b.type !== 'button'
        ) || document.querySelector('form button[type="submit"]');
        if (!btn) throw new Error('Returning login submit button not found');
        btn.click();
      })()`);

      await waitForSelector('[data-testid="authenticated-associate-hub"]');
      await waitForSelector('[data-testid="partner-pending-verification-notice"]');
      const loggedInBody = await evalJs<string>(`document.body?.innerText || ''`);
      assert.ok(loggedInBody.includes('PERAST_REFRESH'), 'Authenticated Atelier must show recovered partner PERAST_REFRESH');

      // Confirm sessionStorage attempt metadata was deterministically wiped upon personal login!
      const storageAfterRecovery = await evalJs<string | null>(`sessionStorage.getItem(${JSON.stringify(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY)})`);
      assert.equal(storageAfterRecovery, null, 'Onboarding attempt metadata must be wiped cleanly upon personal login');

      const dbCount = await db.query(
        `SELECT count(*)::int AS cnt FROM public.partners WHERE upper(public_code) = 'PERAST_REFRESH'`
      );
      assert.equal((dbCount.rows[0] as any).cnt, 1, 'Recovery after refresh must leave exactly 1 partner (zero duplicates)');

      await evalJs(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    });

    await runCheck('P23-BR-03 [ACTUAL BROWSER EXECUTION] Pre-launch exit containment, disabled country IT, Help Escape, 360x780 overflow & all 7 languages', async () => {
      // 1. Pre-launch ES Back-to-visitor exits to Country Selector (never unpublished Spain visitor home)
      await setViewport(360, 780, true);
      await navigateAndWait('/?screen=partners&country=es&lang=es&partner_invite=1');
      await waitForSelector('[data-testid="partner-nav-back-to-visitor"]');

      const overflow360 = await evalJs<boolean>(`document.documentElement.scrollWidth > window.innerWidth + 1`);
      assert.equal(overflow360, false, 'Must have zero horizontal overflow at 360x780');

      // Open contextual help ? and close via Escape
      await clickSelector('[data-testid="lobby-first-time-help-btn"]');
      await waitForSelector('[role="dialog"]');
      await cdpSend('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await new Promise((r) => setTimeout(r, 150));
      const dialogStillOpen = await evalJs<boolean>(`Boolean(document.querySelector('[role="dialog"]'))`);
      assert.equal(dialogStillOpen, false, 'Help dialog must close cleanly on Escape');

      // Click Back to Visitor -> must go to country-selector (NEVER Spain visitor home!)
      await clickSelector('[data-testid="partner-nav-back-to-visitor"]');
      await waitForSelector('[data-testid="country-selector-screen"]');
      const exitCheck = await evalJs<{ isPartnersGone: boolean; isCountrySelector: boolean; urlClean: boolean }>(`(() => {
        const q = window.location.search || '';
        return {
          isPartnersGone: !document.querySelector('[data-testid="partner-lobby-two-paths"]'),
          isCountrySelector: Boolean(document.querySelector('[data-testid="country-selector-screen"]')),
          urlClean: !q.includes('partner_invite') && !q.includes('country=es') && !q.includes('screen=home'),
        };
      })()`);
      assert.equal(exitCheck.isPartnersGone, true, 'Must exit partner mode cleanly');
      assert.equal(exitCheck.isCountrySelector, true, 'Pre-launch country must return to Country Selector');
      assert.equal(exitCheck.urlClean, true, 'Must strip partner_invite and pre-launch country=es from URL');

      // 2. Disabled country IT shows containment notice without disclosing template code or PIN
      await navigateAndWait('/?screen=partners&country=it&lang=de&partner_invite=1');
      await waitForSelector('[data-testid="become-partner-cta"]');
      await clickSelector('[data-testid="become-partner-cta"]');
      await waitForSelector('[data-testid="non-rs-onboarding-containment-notice"]');
      const itText = await evalJs<string>(`document.querySelector('[data-testid="non-rs-onboarding-containment-notice"]').innerText`);
      assert.equal(itText.includes('IDEMO-IT'), false, 'Disabled country notice must NEVER disclose template code');
      assert.equal(/\b1611\b/.test(itText), false, 'Disabled country notice must NEVER disclose PINs');

      // 3. Smoke-verify all 7 languages render cleanly with zero raw translation keys
      for (const lang of ['sr', 'en', 'hu', 'de', 'es', 'ru', 'zh']) {
        await navigateAndWait(`/?screen=partners&country=es&lang=${lang}&partner_invite=1`);
        await waitForSelector('[data-testid="partner-invite-destination-banner"]');
        const text = await evalJs<string>(`document.body.innerText`);
        assert.ok(text.trim().length > 50, `Language ${lang} must render content`);
        assert.equal(/partner_passport_|partner_tab_|undefined|NaN/.test(text), false, `Language ${lang} must not leak raw keys`);
      }

      // 4. Verify zero unexpected runtime exceptions and ZERO live Supabase network requests
      assert.equal(browserExternalRequestCount, 0, `ZERO live Supabase requests allowed, saw: ${externalNetworkUrls.join(', ')}`);
      assert.equal(pageExceptions.length, 0, `Expected 0 browser page exceptions, saw: ${pageExceptions.join(' | ')}`);
    });
  } finally {
    cdpWs.close();
    chromeProc.kill('SIGKILL');
    server.stop(true);
    fs.rmSync(TMP_BROWSER_DIST, { recursive: true, force: true });
  }
} finally {
  globalThis.fetch = originalFetch;
  partnerSessionStorage.clearPartnerSession();
  await db.close();
}

console.log(`\nALL STAGE P2.3 INTEGRATION & REAL LOCAL BROWSER CHECKS PASSED (${passedCount}/11)`);
