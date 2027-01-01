/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Workstream B — Universal Partner Onboarding Template Naming Verification Suite
 *
 * Governance Version: 1.3 (Authoritative & Binding)
 *
 * Executes VERBATIM SQL migrations:
 *   1. supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql
 *   2. supabase/migrations/20261229030000_universal_partner_template_naming.sql
 *   3. supabase/migrations/rollbacks/20261229030000_universal_partner_template_containment.sql
 *
 * inside disposable, zero-network, in-memory PGlite PostgreSQL instances and verifies
 * all 4 starting database states (Cases A–D), all fail-closed preflight invariants,
 * universal IDEMO-<ISO2> naming across all 8 countries + future ISO-2 (PT) + ZZ exclusion,
 * permanent reservation of legacy 'IDEMO', and non-destructive containment.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const P21C_MIGRATION_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql'),
  'utf8'
);
const UNIVERSAL_MIGRATION_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/20261229030000_universal_partner_template_naming.sql'),
  'utf8'
);
const CONTAINMENT_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/migrations/rollbacks/20261229030000_universal_partner_template_containment.sql'),
  'utf8'
);

const CREATOR_UID = '11111111-1111-4111-8111-111111111111';
const CANONICAL_RS_UUID = 'a0000000-0000-0000-0000-000000000099';
const ALL_8_COUNTRIES = ['RS', 'ME', 'HR', 'HU', 'ES', 'IT', 'GR', 'TR'] as const;

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

function assertEqual<T>(actual: T, expected: T, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

async function setAuth(db: PGlite, uid: string | null, role: string, appRole?: string): Promise<void> {
  const claims = JSON.stringify({
    sub: uid,
    role,
    app_metadata: appRole ? { role: appRole } : {},
  });
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [uid ?? '']);
  await db.query(`SELECT set_config('request.jwt.claim.role', $1, false)`, [role]);
  await db.query(`SELECT set_config('request.jwt.claims', $1, false)`, [claims]);
}

async function createBaseDb(options: { seedLegacyRsTemplate?: boolean; includePortugal?: boolean } = {}): Promise<PGlite> {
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
      SELECT NULLIF(pg_catalog.current_setting('request.jwt.claim.sub', TRUE), '')::UUID;
    $$;

    CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(pg_catalog.current_setting('request.jwt.claim.role', TRUE), ''), 'service_role');
    $$;

    CREATE OR REPLACE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(pg_catalog.current_setting('request.jwt.claims', TRUE), '')::JSONB, '{}'::JSONB);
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
      review_status public.partner_profile_review_status NOT NULL DEFAULT 'draft',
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
      public_code TEXT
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
        SELECT 1
        FROM public.creator_authority_registry car
        JOIN auth.users u ON u.id = car.creator_user_id
        WHERE car.status = 'ACTIVE'
          AND car.creator_user_id = p_user_id
          AND u.deleted_at IS NULL
          AND u.email_confirmed_at IS NOT NULL
          AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::TEXT, pg_catalog.now()))
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_super_admin(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT EXISTS (
        SELECT 1
        FROM auth.users u
        WHERE u.id = p_user_id
          AND u.deleted_at IS NULL
          AND u.email_confirmed_at IS NOT NULL
          AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::TEXT, pg_catalog.now()))
          AND LOWER(COALESCE(u.raw_app_meta_data ->> 'role', '')) = 'super_admin'
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.country_audit_resource_uuid(p_country_code TEXT)
    RETURNS UUID LANGUAGE plpgsql IMMUTABLE STRICT SET search_path = '' AS $$
    DECLARE
      v_hash BYTEA;
      v_bytes BYTEA;
    BEGIN
      v_hash := pg_catalog.sha256(pg_catalog.convert_to('idemo:country:' || UPPER(pg_catalog.btrim(p_country_code)), 'UTF8'));
      v_bytes := pg_catalog.substr(v_hash, 1, 16);
      v_bytes := pg_catalog.set_byte(v_bytes, 6, (pg_catalog.get_byte(v_bytes, 6) & 15) | 80);
      v_bytes := pg_catalog.set_byte(v_bytes, 8, (pg_catalog.get_byte(v_bytes, 8) & 63) | 128);
      RETURN pg_catalog.encode(v_bytes, 'hex')::UUID;
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.idemo_enforce_country_activation_media_standard()
    RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      RETURN NEW;
    END;
    $$;

    CREATE TRIGGER trg_idemo_enforce_country_activation_media_standard
      BEFORE UPDATE OF public_launch_status, is_test_country ON public.countries
      FOR EACH ROW EXECUTE FUNCTION public.idemo_enforce_country_activation_media_standard();

    INSERT INTO auth.users (id, email, email_confirmed_at, raw_app_meta_data)
    VALUES ('${CREATOR_UID}', 'creator@idemo.local', now(), '{"role":"super_admin"}'::jsonb);

    INSERT INTO public.creator_authority_registry (creator_user_id, status)
    VALUES ('${CREATOR_UID}', 'ACTIVE');

    INSERT INTO public.countries (code, slug, name_en, name_local, public_launch_status, is_test_country) VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'LIVE', FALSE),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'LIVE', FALSE),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'LIVE', FALSE),
      ('HU', 'hungary', 'Hungary', 'Magyarország', 'LIVE', FALSE),
      ('ES', 'spain', 'Spain', 'España', 'STUDIO_DRAFT', FALSE),
      ('IT', 'italy', 'Italy', 'Italia', 'STUDIO_DRAFT', FALSE),
      ('GR', 'greece', 'Greece', 'Ελλάδα', 'STUDIO_DRAFT', FALSE),
      ('TR', 'turkey', 'Turkey', 'Türkiye', 'STUDIO_DRAFT', FALSE),
      ('ZZ', 'zedland', 'Zedland Test', 'Zedland', 'STUDIO_DRAFT', TRUE);
  `);

  if (options.includePortugal) {
    await db.query(
      `INSERT INTO public.countries (code, slug, name_en, name_local, public_launch_status, is_test_country) VALUES ('PT', 'portugal', 'Portugal', 'Portugal', 'STUDIO_DRAFT', FALSE)`
    );
  }

  if (options.seedLegacyRsTemplate) {
    await db.exec(`
      INSERT INTO public.partners (
        id, name, public_code, passport_pin_hash, must_change_pin, status, country_code,
        studio_verification_status, concierge_routing_eligible, is_open_for_inquiries
      ) VALUES (
        '${CANONICAL_RS_UUID}',
        'IDEMO Onboarding Template RS',
        'IDEMO',
        extensions.crypt('2026', extensions.gen_salt('bf', 4)),
        TRUE,
        'active',
        'RS',
        'unverified',
        FALSE,
        FALSE
      );
    `);
  }

  await db.exec(P21C_MIGRATION_SQL);
  return db;
}

interface TestResult {
  id: string;
  name: string;
  status: 'PASS' | 'FAIL';
  detail?: string;
}

async function main() {
  const results: TestResult[] = [];
  async function run(id: string, name: string, fn: () => Promise<void>) {
    try {
      await fn();
      results.push({ id, name, status: 'PASS' });
      console.log(`PASS [${id}] [REAL_PGLITE_SQL]: ${name}`);
    } catch (err: any) {
      results.push({ id, name, status: 'FAIL', detail: err?.message || String(err) });
      console.error(`FAIL [${id}] [REAL_PGLITE_SQL]: ${name} -> ${err?.message || String(err)}`);
    }
  }

  // UTN-01: Case A — Existing canonical RS 'IDEMO' cleanly cut over to 'IDEMO-RS'
  await run(
    'UTN-01',
    'Case A: Existing canonical RS IDEMO template cut over cleanly to IDEMO-RS; UUID/PIN/flag preserved; ONLY RS template sessions revoked; individual sessions untouched',
    async () => {
      const db = await createBaseDb({ seedLegacyRsTemplate: true });
      try {
        // Seed an active individual partner + active session AND an active legacy RS template session
        const indId = '22222222-2222-4222-8222-222222222299';
        const rsBefore = await db.query<{ passport_pin_hash: string; credential_version: number }>(
          `SELECT passport_pin_hash, credential_version FROM public.partners WHERE id = $1`,
          [CANONICAL_RS_UUID]
        );
        const origHash = rsBefore.rows[0].passport_pin_hash;
        const origVer = rsBefore.rows[0].credential_version;

        await setAuth(db, CREATOR_UID, 'authenticated', 'super_admin');
        const enableBefore = await db.query<{ r: any }>(
          `SELECT public.idemo_creator_set_country_partner_onboarding_secure('RS', TRUE, 'enable RS before cutover') AS r`
        );
        assertEqual(enableBefore.rows[0].r.success, true, 'RS enabled before cutover via Creator RPC');
        await setAuth(db, null, 'service_role');
        await db.query(
          `INSERT INTO public.partners (id, name, public_code, passport_pin_hash, must_change_pin, status, country_code, is_onboarding_template, studio_verification_status)
           VALUES ($1, 'Belgrade Guide', 'BGUIDE01', extensions.crypt('4829', extensions.gen_salt('bf', 4)), FALSE, 'active', 'RS', FALSE, 'verified')`,
          [indId]
        );
        await db.query(
          `INSERT INTO public.partner_sessions (partner_id, token_hash, expires_at, credential_version, onboarding_country_code)
           VALUES ($1, 'legacy-rs-tpl-tok', now() + interval '1 hour', $2, 'RS'),
                  ($3, 'ind-active-tok', now() + interval '1 hour', 1, NULL)`,
          [CANONICAL_RS_UUID, origVer, indId]
        );

        // Apply universal migration
        await db.exec(UNIVERSAL_MIGRATION_SQL);

        const rsAfter = await db.query<any>(
          `SELECT id, public_code, passport_pin_hash, country_code, is_onboarding_template, credential_version FROM public.partners WHERE id = $1`,
          [CANONICAL_RS_UUID]
        );
        assertEqual(rsAfter.rows.length, 1, 'canonical RS row exists');
        assertEqual(rsAfter.rows[0].public_code, 'IDEMO-RS', 'RS renamed to IDEMO-RS');
        assertEqual(rsAfter.rows[0].passport_pin_hash, origHash, 'RS PIN hash preserved verbatim');
        assertEqual(rsAfter.rows[0].country_code, 'RS', 'RS country_code preserved');
        assertEqual(rsAfter.rows[0].is_onboarding_template, true, 'RS template flag preserved');
        assertEqual(rsAfter.rows[0].credential_version, origVer + 1, 'RS credential_version incremented');

        const rsFlag = await db.query<{ partner_onboarding_enabled: boolean }>(
          `SELECT partner_onboarding_enabled FROM public.countries WHERE code = 'RS'`
        );
        assertEqual(rsFlag.rows[0].partner_onboarding_enabled, true, 'RS onboarding flag preserved');

        // Verify ONLY RS template session was revoked; individual session untouched
        const tplSess = await db.query<{ revoked_at: string | null }>(
          `SELECT revoked_at FROM public.partner_sessions WHERE token_hash = 'legacy-rs-tpl-tok'`
        );
        assert(tplSess.rows[0].revoked_at !== null, 'legacy RS template session must be revoked');

        const indSess = await db.query<{ revoked_at: string | null }>(
          `SELECT revoked_at FROM public.partner_sessions WHERE token_hash = 'ind-active-tok'`
        );
        assertEqual(indSess.rows[0].revoked_at, null, 'individual partner session must remain active');

        // Verify credential-free cutover audit log
        const audits = await db.query<any>(
          `SELECT action, safe_metadata FROM public.audit_logs WHERE action = 'UNIVERSAL_PARTNER_TEMPLATE_NAMING_CUTOVER'`
        );
        assertEqual(audits.rows.length, 1, 'exact 1 cutover audit log');
        const metaRaw = JSON.stringify(audits.rows[0].safe_metadata);
        assert(!metaRaw.includes('2026') && !metaRaw.includes('$2'), 'audit metadata must be credential-free');
        assertEqual(audits.rows[0].safe_metadata.previous_public_code, 'IDEMO', 'audit previous code');
        assertEqual(audits.rows[0].safe_metadata.new_public_code, 'IDEMO-RS', 'audit new code');
        assertEqual(audits.rows[0].safe_metadata.revoked_template_sessions_count, 1, 'audit revoked count');
        assertEqual(audits.rows[0].safe_metadata.individual_sessions_touched, 0, 'audit individual touched = 0');
      } finally {
        await db.close();
      }
    }
  );

  // UTN-02: Case B — Already migrated 'IDEMO-RS' is 100% idempotent no-op
  await run(
    'UTN-02',
    'Case B: Re-running migration on already-migrated IDEMO-RS is a strict idempotent no-op preserving active IDEMO-RS sessions',
    async () => {
      const db = await createBaseDb({ seedLegacyRsTemplate: true });
      try {
        await db.exec(UNIVERSAL_MIGRATION_SQL);
        const verAfterFirst = (
          await db.query<{ credential_version: number }>(`SELECT credential_version FROM public.partners WHERE id = $1`, [CANONICAL_RS_UUID])
        ).rows[0].credential_version;

        // Create a fresh post-cutover IDEMO-RS template session
        await db.query(
          `INSERT INTO public.partner_sessions (partner_id, token_hash, expires_at, credential_version, onboarding_country_code)
           VALUES ($1, 'fresh-idemo-rs-tok', now() + interval '1 hour', $2, 'RS')`,
          [CANONICAL_RS_UUID, verAfterFirst]
        );

        // Re-run verbatim migration
        await db.exec(UNIVERSAL_MIGRATION_SQL);

        const verAfterSecond = (
          await db.query<{ credential_version: number }>(`SELECT credential_version FROM public.partners WHERE id = $1`, [CANONICAL_RS_UUID])
        ).rows[0].credential_version;
        assertEqual(verAfterSecond, verAfterFirst, 'second run must not bump credential_version');

        const sess = await db.query<{ revoked_at: string | null }>(
          `SELECT revoked_at FROM public.partner_sessions WHERE token_hash = 'fresh-idemo-rs-tok'`
        );
        assertEqual(sess.rows[0].revoked_at, null, 'second run must not revoke active IDEMO-RS session');

        const audits = await db.query<{ c: string }>(
          `SELECT COUNT(*)::TEXT AS c FROM public.audit_logs WHERE action = 'UNIVERSAL_PARTNER_TEMPLATE_NAMING_CUTOVER'`
        );
        assertEqual(audits.rows[0].c, '1', 'second run must not emit duplicate cutover audit');
      } finally {
        await db.close();
      }
    }
  );

  // UTN-03: Case C — Clean DB without RS template never auto-creates template/credentials/flags; Creator RPC assigns canonical RS UUID
  await run(
    'UTN-03',
    'Case C: Clean DB without RS template migrates cleanly without auto-creating template/PIN/flags; Creator provisioning creates IDEMO-RS with canonical UUID and rejects legacy IDEMO',
    async () => {
      const db = await createBaseDb({ seedLegacyRsTemplate: false });
      try {
        await db.exec(UNIVERSAL_MIGRATION_SQL);

        const tplCount = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.partners WHERE is_onboarding_template = TRUE`);
        assertEqual(tplCount.rows[0].c, '0', 'migration must NEVER auto-create templates on clean DB');

        const enabledCount = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.countries WHERE partner_onboarding_enabled = TRUE`);
        assertEqual(enabledCount.rows[0].c, '0', 'migration must NEVER auto-enable countries');

        await setAuth(db, CREATOR_UID, 'authenticated', 'super_admin');

        // Legacy bare 'IDEMO' rejected by Creator provisioning RPC
        const legacyAttempt = await db.query<{ r: any }>(
          `SELECT public.idemo_creator_provision_onboarding_template_secure('RS', 'IDEMO', '7419', 'reject legacy') AS r`
        );
        assertEqual(legacyAttempt.rows[0].r.success, false, 'legacy IDEMO provisioning must be rejected');
        assertEqual(legacyAttempt.rows[0].r.error, 'INVALID_TEMPLATE_CODE_CONVENTION', 'legacy IDEMO error code');
        assertEqual(legacyAttempt.rows[0].r.expected_code, 'IDEMO-RS', 'expected_code is IDEMO-RS');

        // Universal 'IDEMO-RS' succeeds and uses canonical RS UUID
        const rsProv = await db.query<{ r: any }>(
          `SELECT public.idemo_creator_provision_onboarding_template_secure('RS', 'IDEMO-RS', '7419', 'provision RS universal') AS r`
        );
        assertEqual(rsProv.rows[0].r.success, true, 'IDEMO-RS provisioning succeeds');
        assertEqual(rsProv.rows[0].r.template_partner_id, CANONICAL_RS_UUID, 'clean DB RS template receives canonical RS UUID');
        assertEqual(rsProv.rows[0].r.public_code, 'IDEMO-RS', 'public_code is IDEMO-RS');
      } finally {
        await db.close();
      }
    }
  );

  // UTN-04: Case D + All 8 countries + Future ISO-2 (PT) + ZZ permanent exclusion
  await run(
    'UTN-04',
    'Case D + Universal scaling: Existing non-RS templates preserved; all 8 countries + future PT follow IDEMO-<ISO2>; ZZ permanently blocked',
    async () => {
      const db = await createBaseDb({ seedLegacyRsTemplate: true, includePortugal: true });
      try {
        // Provision ME and ES BEFORE running universal migration (Case D)
        await setAuth(db, CREATOR_UID, 'authenticated', 'super_admin');
        for (const cc of ['ME', 'ES'] as const) {
          const r = await db.query<{ r: any }>(
            `SELECT public.idemo_creator_provision_onboarding_template_secure($1, $2, '7529', 'pre-existing non-RS') AS r`,
            [cc, `IDEMO-${cc}`]
          );
          assertEqual(r.rows[0].r.success, true, `pre-existing ${cc} template provisioned`);
        }

        // Apply universal migration
        await db.exec(UNIVERSAL_MIGRATION_SQL);

        // Verify all 8 + PT expected codes + ZZ null
        for (const cc of [...ALL_8_COUNTRIES, 'PT']) {
          const res = await db.query<{ code: string | null }>(`SELECT idemo_internal.expected_country_template_code($1) AS code`, [cc]);
          assertEqual(res.rows[0].code, `IDEMO-${cc}`, `expected_country_template_code(${cc})`);
        }
        const zzCode = await db.query<{ code: string | null }>(`SELECT idemo_internal.expected_country_template_code('ZZ') AS code`);
        assertEqual(zzCode.rows[0].code, null, 'ZZ must return NULL');

        // Provision remaining countries + future PT via Creator RPC
        for (const cc of ['HR', 'HU', 'IT', 'GR', 'TR', 'PT']) {
          const r = await db.query<{ r: any }>(
            `SELECT public.idemo_creator_provision_onboarding_template_secure($1, $2, '7639', 'universal scale') AS r`,
            [cc, `IDEMO-${cc}`]
          );
          assertEqual(r.rows[0].r.success, true, `provision ${cc}`);
          assertEqual(r.rows[0].r.public_code, `IDEMO-${cc}`, `code for ${cc}`);
        }

        // Verify ZZ provisioning permanently blocked
        const zzProv = await db.query<{ r: any }>(
          `SELECT public.idemo_creator_provision_onboarding_template_secure('ZZ', 'IDEMO-ZZ', '7639', 'zz test') AS r`
        );
        assertEqual(zzProv.rows[0].r.success, false, 'ZZ provisioning blocked');
        assertEqual(zzProv.rows[0].r.error, 'TEST_COUNTRY_BLOCKED', 'ZZ error');

        // Enable RS & PT and authenticate with IDEMO-RS and IDEMO-PT while verifying legacy 'IDEMO' and 'IDEMO_RS' fail
        await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('RS', TRUE, 'enable RS')`);
        await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('PT', TRUE, 'enable PT')`);
        await setAuth(db, null, 'service_role');

        const legacyLogin = await db.query<{ r: any }>(
          `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO', '2026', 'h1', now() + interval '1 hour', 's1', 'c1', 'RS') AS r`
        );
        assertEqual(legacyLogin.rows[0].r.success, false, 'legacy IDEMO login rejected');
        assertEqual(legacyLogin.rows[0].r.error_code, 'INVALID_CREDENTIALS', 'legacy IDEMO error_code');

        const underscoreLogin = await db.query<{ r: any }>(
          `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO_RS', '2026', 'h2', now() + interval '1 hour', 's2', 'c2', 'RS') AS r`
        );
        assertEqual(underscoreLogin.rows[0].r.success, false, 'underscore IDEMO_RS login rejected');

        const rsOk = await db.query<{ r: any }>(
          `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-RS', '2026', 'h3', now() + interval '1 hour', 's3', 'c3', 'RS') AS r`
        );
        assertEqual(rsOk.rows[0].r.success, true, 'IDEMO-RS login succeeds');
        assertEqual(rsOk.rows[0].r.public_code, 'IDEMO-RS', 'IDEMO-RS public_code');

        const ptOk = await db.query<{ r: any }>(
          `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-PT', '7639', 'h4', now() + interval '1 hour', 's4', 'c4', 'PT') AS r`
        );
        assertEqual(ptOk.rows[0].r.success, true, 'IDEMO-PT login succeeds');
        assertEqual(ptOk.rows[0].r.country_code, 'PT', 'IDEMO-PT country_code');

        // Verify individual partner registration cannot claim legacy 'IDEMO', 'IDEMO-RS', or 'IDEMO_PT'
        for (const reserved of ['IDEMO', 'IDEMO-RS', 'IDEMO_PT']) {
          const reg = await db.query<{ r: any }>(
            `SELECT public.complete_partner_onboarding_secure('h3', '2026', '8492', '8492', $1, 'RS', $2) AS r`,
            [reserved, crypto.randomUUID()]
          );
          assertEqual(reg.rows[0].r.success, false, `reserved code ${reserved} rejected`);
          assertEqual(reg.rows[0].r.error_code, 'CODE_RESERVED', `reserved code ${reserved} returns CODE_RESERVED`);
        }
      } finally {
        await db.close();
      }
    }
  );

  // UTN-05: Preflight fail-closed checks (collisions, duplicate RS template, bad non-RS template, individual reserved code)
  await run(
    'UTN-05',
    'Preflight fails closed and rolls back atomically on legacy IDEMO collision, IDEMO-RS collision, duplicate RS template, bad non-RS naming, and individual reserved code',
    async () => {
      const cases: Array<{ label: string; setupSql: string; expectedErr: string }> = [
        {
          label: 'non-canonical row holding IDEMO',
          setupSql: `
            ALTER TABLE public.partners DISABLE TRIGGER ALL;
            INSERT INTO public.partners (id, name, public_code, status, country_code, is_onboarding_template)
            VALUES ('33333333-3333-4333-8333-333333333301', 'Rogue', 'IDEMO', 'active', 'RS', FALSE);
            ALTER TABLE public.partners ENABLE TRIGGER ALL;
          `,
          expectedErr: 'PREFLIGHT_FAILED_LEGACY_IDEMO_COLLISION',
        },
        {
          label: 'non-canonical row holding IDEMO-RS',
          setupSql: `
            ALTER TABLE public.partners DISABLE TRIGGER ALL;
            INSERT INTO public.partners (id, name, public_code, status, country_code, is_onboarding_template)
            VALUES ('33333333-3333-4333-8333-333333333302', 'Rogue RS', 'IDEMO-RS', 'active', 'RS', FALSE);
            ALTER TABLE public.partners ENABLE TRIGGER ALL;
          `,
          expectedErr: 'PREFLIGHT_FAILED_IDEMO_RS_COLLISION',
        },
        {
          label: 'duplicate RS template row',
          setupSql: `
            ALTER TABLE public.partners DISABLE TRIGGER ALL;
            INSERT INTO public.partners (id, name, public_code, status, country_code, is_onboarding_template, must_change_pin, is_open_for_inquiries)
            VALUES ('33333333-3333-4333-8333-333333333303', 'Dup RS', 'IDEMO-DUP', 'active', 'RS', TRUE, TRUE, FALSE);
            ALTER TABLE public.partners ENABLE TRIGGER ALL;
          `,
          expectedErr: 'PREFLIGHT_FAILED_DUPLICATE_RS_TEMPLATE',
        },
        {
          label: 'non-conforming non-RS template naming (IDEMO_ME)',
          setupSql: `
            ALTER TABLE public.partners DISABLE TRIGGER ALL;
            INSERT INTO public.partners (id, name, public_code, status, country_code, is_onboarding_template, must_change_pin, is_open_for_inquiries)
            VALUES ('33333333-3333-4333-8333-333333333304', 'Bad ME', 'IDEMO_ME', 'active', 'ME', TRUE, TRUE, FALSE);
            ALTER TABLE public.partners ENABLE TRIGGER ALL;
          `,
          expectedErr: 'PREFLIGHT_FAILED_NON_RS_TEMPLATE_NAMING',
        },
        {
          label: 'individual partner holding reserved IDEMO-* code',
          setupSql: `
            ALTER TABLE public.partners DISABLE TRIGGER ALL;
            INSERT INTO public.partners (id, name, public_code, status, country_code, is_onboarding_template)
            VALUES ('33333333-3333-4333-8333-333333333305', 'Bad Ind', 'IDEMO-CUSTOM', 'active', 'ME', FALSE);
            ALTER TABLE public.partners ENABLE TRIGGER ALL;
          `,
          expectedErr: 'PREFLIGHT_FAILED_INDIVIDUAL_RESERVED_CODE',
        },
      ];

      for (const tc of cases) {
        const db = await createBaseDb({ seedLegacyRsTemplate: false });
        try {
          await db.exec(tc.setupSql);
          let caughtMsg = '';
          try {
            await db.exec(UNIVERSAL_MIGRATION_SQL);
          } catch (err: any) {
            caughtMsg = err?.message || String(err);
          }
          assert(
            caughtMsg.includes(tc.expectedErr),
            `Preflight case "${tc.label}" expected "${tc.expectedErr}", got "${caughtMsg}"`
          );
        } finally {
          await db.close();
        }
      }
    }
  );

  // UTN-06: Non-destructive containment companion verification
  await run(
    'UTN-06',
    'Non-destructive containment companion disables onboarding, revokes ONLY template sessions, preserves individual accounts/sessions, and NEVER restores legacy IDEMO',
    async () => {
      const db = await createBaseDb({ seedLegacyRsTemplate: true });
      try {
        await db.exec(UNIVERSAL_MIGRATION_SQL);
        await setAuth(db, CREATOR_UID, 'authenticated', 'super_admin');
        await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('RS', TRUE, 'enable before contain')`);

        const indId = '44444444-4444-4444-8444-444444444499';
        await db.query(
          `INSERT INTO public.partners (id, name, public_code, passport_pin_hash, must_change_pin, status, country_code, is_onboarding_template, studio_verification_status)
           VALUES ($1, 'Safe Guide', 'SAFEGUIDE01', extensions.crypt('5192', extensions.gen_salt('bf', 4)), FALSE, 'active', 'RS', FALSE, 'verified')`,
          [indId]
        );
        await db.query(
          `INSERT INTO public.partner_sessions (partner_id, token_hash, expires_at, credential_version, onboarding_country_code)
           VALUES ($1, 'active-tpl-sess', now() + interval '1 hour', 2, 'RS'),
                  ($2, 'active-ind-sess', now() + interval '1 hour', 1, NULL)`,
          [CANONICAL_RS_UUID, indId]
        );

        // Execute verbatim non-destructive containment SQL
        await db.exec(CONTAINMENT_SQL);

        const rsCountry = await db.query<{ partner_onboarding_enabled: boolean }>(
          `SELECT partner_onboarding_enabled FROM public.countries WHERE code = 'RS'`
        );
        assertEqual(rsCountry.rows[0].partner_onboarding_enabled, false, 'RS onboarding disabled by containment');

        const rsTpl = await db.query<{ public_code: string }>(
          `SELECT public_code FROM public.partners WHERE id = $1`,
          [CANONICAL_RS_UUID]
        );
        assertEqual(rsTpl.rows[0].public_code, 'IDEMO-RS', 'containment MUST NEVER restore legacy bare IDEMO');

        const tplSess = await db.query<{ revoked_at: string | null }>(
          `SELECT revoked_at FROM public.partner_sessions WHERE token_hash = 'active-tpl-sess'`
        );
        assert(tplSess.rows[0].revoked_at !== null, 'template session revoked by containment');

        const indSess = await db.query<{ revoked_at: string | null }>(
          `SELECT revoked_at FROM public.partner_sessions WHERE token_hash = 'active-ind-sess'`
        );
        assertEqual(indSess.rows[0].revoked_at, null, 'individual session untouched by containment');

        const audit = await db.query<any>(
          `SELECT safe_metadata FROM public.audit_logs WHERE action = 'UNIVERSAL_TEMPLATE_NAMING_CONTAINMENT_EXECUTED'`
        );
        assertEqual(audit.rows.length, 1, 'containment audit emitted');
        assertEqual(audit.rows[0].safe_metadata.legacy_idemo_alias_restored, false, 'legacy alias restored = false');
        assertEqual(audit.rows[0].safe_metadata.individual_partner_sessions_touched, 0, 'individual sessions touched = 0');
      } finally {
        await db.close();
      }
    }
  );

  const failed = results.filter((r) => r.status === 'FAIL');
  console.log('============================================================');
  console.log(`UNIVERSAL TEMPLATE NAMING VERIFICATION: ${results.length - failed.length}/${results.length} PASSED (${failed.length} FAILED)`);
  console.log('============================================================');
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('universalPartnerTemplateNaming.test FAILED:', err);
  process.exit(1);
});
