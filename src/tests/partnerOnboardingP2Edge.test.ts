/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Stage P2.2A-C — Core Partner Onboarding Edge Function Verification Suite
 *
 * Governance Version: 1.3 (Authoritative & Binding)
 *
 * Execution Categories (explicitly distinguished in output & summary):
 *   1. [HANDLER+REAL_PGLITE_SQL]
 *      Executes the ACTUAL `handlePartnerResolutionRequest` exported by
 *      `supabase/functions/partner_resolution/index.ts` against a disposable,
 *      zero-network, in-memory PGlite PostgreSQL database loaded with the VERBATIM
 *      Stage P2.1-C forward SQL migration
 *      (`supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql`).
 *      All SQL RPC responses, constraints, triggers, bcrypt PIN checks, idempotency
 *      guards, replay rate limits, and opportunity/profile RPC keys come directly from
 *      PostgreSQL — ZERO mocked SQL response shapes.
 *   2. [HANDLER+MOCK_FAULT]
 *      Executes the ACTUAL `handlePartnerResolutionRequest` against a thin fault-injection
 *      wrapper over PGlite to verify bounded timeout + AbortSignal propagation, late-commit /
 *      late-rejection settlement safety, malformed RPC JSON fail-closed guards, direct
 *      `IDEMPOTENCY_COUNTRY_MISMATCH` mapping, and DB exception message sanitization.
 *   3. [STATIC_CONTRACT]
 *      Verifies source-level invariants directly on `supabase/functions/partner_resolution/index.ts`.
 *
 * Explicit Local Limitations (NOT claimed as verified):
 *   - Runs under Bun (not real Deno runtime) with minimal module stubs solely for the two
 *     Deno external URL imports (`deno.land/std@0.168.0/http/server.ts` and
 *     `esm.sh/@supabase/supabase-js@2.39.8`).
 *   - Uses disposable single-connection PGlite + local Storage/Auth stubs (not live Supabase
 *     staging, PostgREST, GoTrue, or Storage buckets).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

type TestCategory = 'HANDLER+REAL_PGLITE_SQL' | 'HANDLER+MOCK_FAULT' | 'STATIC_CONTRACT';

interface PartnerResolutionDeps {
  supabase?: any;
  supabaseUrl?: string;
  serviceRoleKey?: string;
  supabaseAnonKey?: string;
  createUserClient?: (token: string) => any;
  onboardingCompleteTimeoutMs?: number;
}

type HandlerFn = (req: Request, deps?: PartnerResolutionDeps) => Promise<Response>;

interface TestResult {
  id: string;
  category: TestCategory;
  name: string;
  status: 'PASS' | 'FAIL';
  detail?: string;
}

const BASE_URL = 'https://idemo-local.supabase.co/functions/v1/partner_resolution';
const EDGE_FILE_PATH = path.resolve(process.cwd(), 'supabase/functions/partner_resolution/index.ts');
const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql'
);
const UNIVERSAL_TEMPLATE_MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261229030000_universal_partner_template_naming.sql'
);

const EDGE_SOURCE = fs.readFileSync(EDGE_FILE_PATH, 'utf8');
const MIGRATION_SQL = fs.readFileSync(MIGRATION_PATH, 'utf8');
const UNIVERSAL_TEMPLATE_MIGRATION_SQL = fs.readFileSync(UNIVERSAL_TEMPLATE_MIGRATION_PATH, 'utf8');

const ALL_8_COUNTRIES = ['RS', 'ME', 'HR', 'HU', 'ES', 'IT', 'GR', 'TR'] as const;

// Synthetic test UUIDs (zero real credentials or production identities)
const CREATOR_UID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_UID = '22222222-2222-4222-8222-222222222222';
const COUNTRY_ADMIN_ME_UID = '33333333-3333-4333-8333-333333333333';
const COUNTRY_ADMIN_RS_UID = '33333333-3333-4333-8333-333333333334';
const CANONICAL_RS_TEMPLATE_ID = 'a0000000-0000-0000-0000-000000000099';

function expectedTemplateCode(cc: string): string {
  return `IDEMO-${cc}`;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertDeepKeys(obj: Record<string, unknown>, expectedKeys: string[], label: string): void {
  const actualKeys = Object.keys(obj).sort();
  const sortedExpected = [...expectedKeys].sort();
  if (JSON.stringify(actualKeys) !== JSON.stringify(sortedExpected)) {
    throw new Error(`${label}: expected keys ${JSON.stringify(sortedExpected)}, got ${JSON.stringify(actualKeys)}`);
  }
}

function assertNoStoreHeaders(res: Response, label: string): void {
  const cc = (res.headers.get('cache-control') || '').toLowerCase();
  assert(cc.includes('no-store'), `${label}: expected Cache-Control to include no-store, got "${cc}"`);
}

function makeSyntheticJwtUser(uid: string, role: string, email: string): Record<string, any> {
  return {
    id: uid,
    email,
    email_confirmed_at: new Date().toISOString(),
    app_metadata: { role },
    user_metadata: {},
  };
}

// ============================================================================
// 1. DISPOSABLE PGLITE POSTGRESQL ENVIRONMENT (VERBATIM P2.1-C SQL)
// ============================================================================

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

async function createRealPGliteEnvironment(): Promise<PGlite> {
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

    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS UUID LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
    $$;

    CREATE OR REPLACE FUNCTION auth.role()
    RETURNS TEXT LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'service_role');
    $$;

    CREATE OR REPLACE FUNCTION auth.jwt()
    RETURNS JSONB LANGUAGE sql STABLE AS $$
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
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT chk_expected_mime CHECK (expected_mime IN ('image/jpeg', 'image/png', 'image/webp')),
      CONSTRAINT chk_max_size CHECK (max_size_bytes > 0 AND max_size_bytes <= 5242880),
      CONSTRAINT chk_expires_after_issued CHECK (expires_at > issued_at)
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

    CREATE OR REPLACE FUNCTION public.block_audit_log_mutation()
    RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Audit zapisi su trajni i nepromenljivi. UPDATE i DELETE operacije su strogo zabranjene.';
    END;
    $$;

    CREATE TRIGGER secure_audit_logs_immutability
      BEFORE UPDATE OR DELETE ON public.audit_logs
      FOR EACH ROW EXECUTE FUNCTION public.block_audit_log_mutation();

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

    -- Minimal revoke_partner_session helper matching existing historical migration behavior
    CREATE OR REPLACE FUNCTION public.revoke_partner_session(p_token_hash TEXT)
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      UPDATE public.partner_sessions
      SET revoked_at = NOW()
      WHERE token_hash = p_token_hash AND revoked_at IS NULL;
      RETURN jsonb_build_object('success', true);
    END;
    $$;

    -- Minimal prerequisite helper invoked by withdraw_partner_profile_v2_secure
    CREATE OR REPLACE FUNCTION public.sync_partner_applied_recs_from_reservations_internal(p_partner_id UUID)
    RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      RETURN;
    END;
    $$;

    -- Minimal prerequisite helper invoked by review_partner_profile_secure on approve
    CREATE OR REPLACE FUNCTION public.sync_partner_languages_from_published_passport(p_partner_id UUID)
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      RETURN jsonb_build_object('synced', true, 'count', 0);
    END;
    $$;

    -- Governance 1.3 authoritative Studio authority scope resolver
    CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
    RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
    DECLARE
      v_uid UUID := auth.uid();
      v_is_creator BOOLEAN := FALSE;
      v_is_super_admin BOOLEAN := FALSE;
      v_countries JSONB := '[]'::JSONB;
    BEGIN
      IF v_uid IS NULL THEN
        RETURN jsonb_build_object('authenticated', FALSE, 'is_creator', FALSE, 'is_super_admin', FALSE, 'allowed_countries', '[]'::JSONB);
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM auth.users u
        WHERE u.id = v_uid AND u.deleted_at IS NULL AND u.email_confirmed_at IS NOT NULL
          AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::TEXT, pg_catalog.now()))
      ) THEN
        RETURN jsonb_build_object('authenticated', FALSE, 'is_creator', FALSE, 'is_super_admin', FALSE, 'allowed_countries', '[]'::JSONB);
      END IF;
      v_is_creator := idemo_internal.user_is_creator(v_uid);
      v_is_super_admin := idemo_internal.user_is_super_admin(v_uid);
      SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'country_code', c.code,
        'assigned_role', sca.assigned_role,
        'is_country_super_admin', (sca.assigned_role = 'country_super_admin'),
        'is_test_country', COALESCE(c.is_test_country, FALSE),
        'public_launch_status', COALESCE(c.public_launch_status, 'STUDIO_DRAFT'),
        'can_activate_country', v_is_creator
      ) ORDER BY c.code), '[]'::JSONB)
      INTO v_countries
      FROM public.studio_country_access sca
      JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(sca.country_code))
      WHERE sca.auth_user_id = v_uid AND sca.is_active IS TRUE;
      RETURN pg_catalog.jsonb_build_object(
        'authenticated', TRUE,
        'user_id', v_uid,
        'is_creator', v_is_creator,
        'is_super_admin', v_is_super_admin,
        'is_global_operator', (v_is_creator OR v_is_super_admin),
        'allowed_countries', v_countries
      );
    END;
    $$;

    -- Seed synthetic auth users & studio access
    INSERT INTO auth.users (id, email, email_confirmed_at, raw_app_meta_data) VALUES
      ('${CREATOR_UID}', 'creator@idemo.local', NOW(), '{"role":"super_admin"}'::JSONB),
      ('${SUPER_ADMIN_UID}', 'superadmin@idemo.local', NOW(), '{"role":"super_admin"}'::JSONB),
      ('${COUNTRY_ADMIN_ME_UID}', 'me-admin@idemo.local', NOW(), '{"role":"country_admin"}'::JSONB),
      ('${COUNTRY_ADMIN_RS_UID}', 'rs-admin@idemo.local', NOW(), '{"role":"country_admin"}'::JSONB);

    INSERT INTO public.creator_authority_registry (creator_user_id, status)
    VALUES ('${CREATOR_UID}', 'ACTIVE');

    -- Seed 8 canonical countries + ZZ test country + PLANNED/SUSPENDED test countries
    INSERT INTO public.countries (code, slug, name_en, name_local, public_launch_status, is_test_country) VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'LIVE', FALSE),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'STUDIO_DRAFT', FALSE),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'STUDIO_DRAFT', FALSE),
      ('HU', 'hungary', 'Hungary', 'Magyarorszag', 'STUDIO_DRAFT', FALSE),
      ('ES', 'spain', 'Spain', 'Espana', 'STUDIO_DRAFT', FALSE),
      ('IT', 'italy', 'Italy', 'Italia', 'STUDIO_DRAFT', FALSE),
      ('GR', 'greece', 'Greece', 'Ellada', 'STUDIO_DRAFT', FALSE),
      ('TR', 'turkey', 'Turkey', 'Turkiye', 'STUDIO_DRAFT', FALSE),
      ('ZZ', 'zz-test', 'Test Country', 'Test', 'STUDIO_DRAFT', TRUE),
      ('PL', 'poland-planned', 'Poland Planned', 'Polska', 'PLANNED', FALSE),
      ('SU', 'suspended-dest', 'Suspended Dest', 'Suspended', 'SUSPENDED', FALSE);

    INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, is_active) VALUES
      ('${COUNTRY_ADMIN_ME_UID}', 'ME', 'editorial_lead', TRUE),
      ('${COUNTRY_ADMIN_RS_UID}', 'RS', 'editorial_lead', TRUE);

    INSERT INTO public.studio_users (auth_user_id, role, is_active, assigned_country_code) VALUES
      ('${COUNTRY_ADMIN_ME_UID}', 'editorial_lead', TRUE, 'ME'),
      ('${COUNTRY_ADMIN_RS_UID}', 'editorial_lead', TRUE, 'RS'),
      ('${SUPER_ADMIN_UID}', 'super_admin', TRUE, 'ALL');

    -- Seed canonical RS template row IDEMO so P2.1-C forward migration backfills RS template cleanly
    INSERT INTO public.partners (
      id, name, public_code, passport_pin_hash, must_change_pin, status, country_code,
      studio_verification_status, concierge_routing_eligible, is_open_for_inquiries
    ) VALUES (
      '${CANONICAL_RS_TEMPLATE_ID}',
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

  // Execute VERBATIM Stage P2.1-C + Universal Template Naming (20261229030000) SQL migrations in order!
  await db.exec(MIGRATION_SQL);
  await db.exec(UNIVERSAL_TEMPLATE_MIGRATION_SQL);

  // Provision all 7 non-RS canonical templates & enable onboarding for all 8 countries via REAL Creator RPCs!
  await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });

  for (const cc of ALL_8_COUNTRIES) {
    if (cc !== 'RS') {
      const code = expectedTemplateCode(cc);
      const pin = `74${ALL_8_COUNTRIES.indexOf(cc) + 1}9`;
      const provRes = await db.query<{ r: any }>(
        `SELECT public.idemo_creator_provision_onboarding_template_secure($1, $2, $3, $4) AS r`,
        [cc, code, pin, `P2.2A-C local verification provision for ${cc}`]
      );
      assert(provRes.rows[0]?.r?.success === true, `Failed to provision ${cc} template: ${JSON.stringify(provRes.rows[0]?.r)}`);
    }

    const enableRes = await db.query<{ r: any }>(
      `SELECT public.idemo_creator_set_country_partner_onboarding_secure($1, TRUE, $2) AS r`,
      [cc, `P2.2A-C local verification enable for ${cc}`]
    );
    assert(enableRes.rows[0]?.r?.success === true, `Failed to enable ${cc} onboarding: ${JSON.stringify(enableRes.rows[0]?.r)}`);
  }

  // Switch DB session context back to service_role (matching Edge Function service-role execution)
  await setDbAuthContext(db, { uid: null, role: 'service_role' });

  return db;
}

// ============================================================================
// 2. REAL PGLITE SUPABASE ADAPTER (ZERO MOCKED SQL RESPONSE SHAPES)
// ============================================================================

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
  validate_partner_session: {
    p_token_hash: 'TEXT',
  },
  revoke_partner_session: {
    p_token_hash: 'TEXT',
  },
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
  issue_partner_profile_upload_authorization_secure: {
    p_partner_id: 'UUID',
    p_object_path: 'TEXT',
    p_expected_mime: 'TEXT',
    p_max_size_bytes: 'INTEGER',
    p_ttl_seconds: 'INTEGER',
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
  submit_partner_profile_secure: {
    p_partner_id: 'UUID',
  },
  withdraw_partner_profile_v2_secure: {
    p_partner_id: 'UUID',
    p_scope: 'TEXT',
  },
  review_partner_profile_secure: {
    p_partner_id: 'UUID',
    p_reviewer_id: 'UUID',
    p_action: 'TEXT',
    p_review_note: 'TEXT',
  },
  admin_review_partner_profile_secure: {
    p_partner_id: 'UUID',
    p_action: 'TEXT',
    p_review_note: 'TEXT',
  },
  admin_update_partner_lifecycle_secure: {
    p_partner_id: 'UUID',
    p_action: 'TEXT',
    p_note: 'TEXT',
    p_profile_overrides: 'JSONB',
  },
  reserve_recommendation_slot_secure: {
    p_partner_id: 'UUID',
    p_recommendation_id: 'VARCHAR',
    p_priority_rank: 'INTEGER',
  },
};

function quoteIdent(ident: string): string {
  assert(/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(ident), `Unsafe SQL identifier: ${ident}`);
  return `"${ident}"`;
}

interface AdapterCallLog {
  rpcs: Array<{ name: string; params: Record<string, any> }>;
  tables: Array<{ table: string; op: string }>;
}

type RpcInterceptor = (
  name: string,
  params: Record<string, any>,
  defaultExec: () => Promise<{ data: any; error: any }>,
  signal?: AbortSignal
) => Promise<{ data: any; error: any }>;

function createPGliteSupabaseAdapter(
  db: PGlite,
  options?: {
    authUsersByToken?: Map<string, Record<string, any>>;
    rpcInterceptor?: RpcInterceptor;
    userContextToken?: string;
  }
) {
  const callLog: AdapterCallLog = { rpcs: [], tables: [] };
  const authUsersByToken = options?.authUsersByToken ?? new Map<string, Record<string, any>>();
  const storageObjects = new Map<string, Uint8Array>();

  const withJwtContext = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (!options?.userContextToken) return fn();
    const user = authUsersByToken.get(options.userContextToken);
    if (!user) {
      await setDbAuthContext(db, { uid: null, role: 'anon' });
    } else {
      await setDbAuthContext(db, {
        uid: user.id,
        role: 'authenticated',
        appMetadataRole: user.app_metadata?.role,
      });
    }
    try {
      return await fn();
    } finally {
      await setDbAuthContext(db, { uid: null, role: 'service_role' });
    }
  };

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
    return withJwtContext(async () => {
      try {
        const res = await db.query<{ r: any }>(sql, values);
        return { data: res.rows[0]?.r ?? null, error: null };
      } catch (err: any) {
        return { data: null, error: { message: err instanceof Error ? err.message : String(err) } };
      }
    });
  };

  const supabase = {
    auth: {
      async getUser(token: string) {
        const user = authUsersByToken.get(token);
        if (!user) return { data: { user: null }, error: { message: 'Invalid token' } };
        return { data: { user }, error: null };
      },
    },
    storage: {
      from(_bucket: string) {
        return {
          async createSignedUploadUrl(objectPath: string) {
            return {
              data: { signedUrl: `https://local-storage.idemo.test/upload/${encodeURIComponent(objectPath)}` },
              error: null,
            };
          },
          async createSignedUrl(objectPath: string, _ttl: number) {
            return {
              data: { signedUrl: `https://local-storage.idemo.test/read/${encodeURIComponent(objectPath)}` },
              error: null,
            };
          },
          async download(objectPath: string) {
            const bytes = storageObjects.get(objectPath);
            if (!bytes) {
              return { data: null, error: { message: `Object not found: ${objectPath}` } };
            }
            return { data: new Blob([bytes]), error: null };
          },
          async remove(paths: string[]) {
            for (const p of paths) storageObjects.delete(p);
            return { data: [], error: null };
          },
        };
      },
    },
    rpc(name: string, params: Record<string, any> = {}) {
      let boundSignal: AbortSignal | undefined;
      const run = async (): Promise<{ data: any; error: any }> => {
        callLog.rpcs.push({ name, params: { ...params } });
        if (options?.rpcInterceptor) {
          return options.rpcInterceptor(name, params, () => executeRealRpc(name, params), boundSignal);
        }
        return executeRealRpc(name, params);
      };

      const builder: any = {
        abortSignal(signal: AbortSignal) {
          boundSignal = signal;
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

      const buildWhere = (startIdx: number): { clause: string; values: any[] } => {
        const parts: string[] = [];
        const values: any[] = [];
        let idx = startIdx;
        for (const [col, val] of eqFilters) {
          if (val === null) {
            parts.push(`${quoteIdent(col)} IS NULL`);
          } else {
            parts.push(`${quoteIdent(col)} = $${idx}`);
            values.push(val);
            idx += 1;
          }
        }
        for (const [col, arr] of inFilters) {
          if (arr.length === 0) {
            parts.push('FALSE');
          } else {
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
        callLog.tables.push({ table, op });
        const tbl = `public.${quoteIdent(table)}`;
        try {
          if (op === 'select') {
            const cols =
              selectCols.trim() === '*'
                ? '*'
                : selectCols
                    .split(',')
                    .map((c) => quoteIdent(c.trim()))
                    .join(', ');
            const { clause, values } = buildWhere(1);
            const orderSql = orderClause
              ? ` ORDER BY ${quoteIdent(orderClause.col)} ${orderClause.asc ? 'ASC' : 'DESC'}`
              : '';
            const limitSql = limitCount !== null ? ` LIMIT ${limitCount}` : '';
            const res = await db.query(`SELECT ${cols} FROM ${tbl}${clause}${orderSql}${limitSql}`, values);
            const rows = res.rows || [];
            if (mode === 'single') {
              if (rows.length !== 1) {
                return { data: null, error: { message: `Expected 1 row from ${table}, got ${rows.length}` } };
              }
              return { data: rows[0], error: null };
            }
            if (mode === 'maybeSingle') {
              return { data: rows[0] ?? null, error: null };
            }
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
            if (mode === 'single') return { data: res.rows?.[0] ?? null, error: null };
            return { data: res.rows || [], error: null };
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
            if (mode === 'single') return { data: res.rows?.[0] ?? null, error: null };
            return { data: res.rows || [], error: null };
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
        select(cols = '*') {
          selectCols = cols;
          return builder;
        },
        insert(payload: any) {
          op = 'insert';
          writePayload = payload;
          return builder;
        },
        update(payload: any) {
          op = 'update';
          writePayload = payload;
          return builder;
        },
        upsert(payload: any, opts?: { onConflict?: string }) {
          op = 'upsert';
          writePayload = payload;
          conflictCol = opts?.onConflict ?? null;
          return builder;
        },
        delete() {
          op = 'delete';
          return builder;
        },
        eq(col: string, val: any) {
          eqFilters.push([col, val]);
          return builder;
        },
        in(col: string, arr: any[]) {
          inFilters.push([col, arr]);
          return builder;
        },
        order(col: string, opts?: { ascending?: boolean }) {
          orderClause = { col, asc: opts?.ascending !== false };
          return builder;
        },
        limit(n: number) {
          limitCount = n;
          return builder;
        },
        single() {
          mode = 'single';
          return execute();
        },
        maybeSingle() {
          mode = 'maybeSingle';
          return execute();
        },
        then(onFulfilled: any, onRejected: any) {
          return execute().then(onFulfilled, onRejected);
        },
      };

      return builder;
    },
  };

  const createUserClient = (token: string) =>
    createPGliteSupabaseAdapter(db, {
      authUsersByToken,
      rpcInterceptor: options?.rpcInterceptor,
      userContextToken: token,
    }).supabase;

  return { supabase, callLog, storageObjects, createUserClient };
}

// ============================================================================
// 3. LOAD ACTUAL EDGE HANDLER MODULE (ZERO COPY-PASTE OF HANDLER LOGIC)
// ============================================================================

async function loadRealEdgeHandler(): Promise<HandlerFn> {
  const bunRuntime = (globalThis as any).Bun;
  assert(
    bunRuntime && typeof bunRuntime.plugin === 'function',
    'Bun runtime plugin API is required to load Deno Edge Function module locally'
  );

  (globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__ = true;

  bunRuntime.plugin({
    name: 'idemo-deno-url-stub-p22ac',
    setup(build: any) {
      build.onLoad({ filter: /deno\.land\/std@0\.168\.0\/http\/server\.ts$/, namespace: 'https' }, () => ({
        contents: 'export function serve() {}',
        loader: 'js',
      }));
      build.onLoad({ filter: /esm\.sh\/@supabase\/supabase-js@2\.39\.8$/, namespace: 'https' }, () => ({
        contents: 'export function createClient() { throw new Error("Live Supabase client disabled in local P2.2A-C test harness"); }',
        loader: 'js',
      }));
      build.onResolve({ filter: /deno\.land\/std@0\.168\.0\/http\/server\.ts$/ }, () => ({
        path: 'virtual:deno-http-server',
        namespace: 'idemo-stub',
      }));
      build.onLoad({ filter: /^virtual:deno-http-server$/, namespace: 'idemo-stub' }, () => ({
        contents: 'export function serve() {}',
        loader: 'js',
      }));
      build.onResolve({ filter: /esm\.sh\/@supabase\/supabase-js@2\.39\.8$/ }, () => ({
        path: 'virtual:supabase-js',
        namespace: 'idemo-stub',
      }));
      build.onLoad({ filter: /^virtual:supabase-js$/, namespace: 'idemo-stub' }, () => ({
        contents: 'export function createClient() { throw new Error("Live Supabase client disabled in local P2.2A-C test harness"); }',
        loader: 'js',
      }));
    },
  });

  const mod = await import(pathToFileURL(EDGE_FILE_PATH).href);
  assert(
    typeof mod.handlePartnerResolutionRequest === 'function',
    'handlePartnerResolutionRequest export missing from partner_resolution/index.ts'
  );
  return mod.handlePartnerResolutionRequest as HandlerFn;
}

async function callJson(
  handler: HandlerFn,
  deps: PartnerResolutionDeps,
  method: string,
  routeWithQuery: string,
  options?: { body?: unknown; headers?: Record<string, string> }
): Promise<{ status: number; json: any; res: Response }> {
  const headers: Record<string, string> = {
    ...(options?.headers || {}),
  };
  let bodyStr: string | undefined;
  if (options?.body !== undefined) {
    headers['content-type'] = 'application/json';
    bodyStr = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
  }
  const req = new Request(`${BASE_URL}${routeWithQuery}`, {
    method,
    headers,
    body: bodyStr,
  });
  const res = await handler(req, deps);
  let json: any = null;
  if (res.status !== 204) {
    const text = await res.text();
    try {
      json = JSON.parse(text);
    } catch {
      json = { __rawText: text };
    }
  }
  return { status: res.status, json, res };
}

function getTemplatePinForCountry(cc: (typeof ALL_8_COUNTRIES)[number]): string {
  return cc === 'RS' ? '2026' : `74${ALL_8_COUNTRIES.indexOf(cc) + 1}9`;
}

// Minimal valid 1x1 PNG binary (passes validateImageBinarySignature)
const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
]);

// ============================================================================
// 4. TEST RUNNER & SCENARIOS T01–T16
// ============================================================================

async function main(): Promise<void> {
  const handler = await loadRealEdgeHandler();
  const db = await createRealPGliteEnvironment();

  const authUsersByToken = new Map<string, Record<string, any>>([
    ['studio-me-admin-token', { ...makeSyntheticJwtUser(COUNTRY_ADMIN_ME_UID, 'editorial_lead', 'me-admin@idemo.local'), app_metadata: { role: 'editorial_lead', country_scope: 'ME' } }],
    ['studio-rs-admin-token', { ...makeSyntheticJwtUser(COUNTRY_ADMIN_RS_UID, 'editorial_lead', 'rs-admin@idemo.local'), app_metadata: { role: 'editorial_lead', country_scope: 'RS' } }],
    ['studio-super-admin-token', makeSyntheticJwtUser(SUPER_ADMIN_UID, 'super_admin', 'superadmin@idemo.local')],
  ]);

  const results: TestResult[] = [];
  const unhandledRejections: unknown[] = [];
  const onUnhandledRejection = (reason: unknown) => {
    unhandledRejections.push(reason);
  };
  process.on('unhandledRejection', onUnhandledRejection);

  async function runTest(
    id: string,
    category: TestCategory,
    name: string,
    fn: () => Promise<void>
  ): Promise<void> {
    try {
      await fn();
      results.push({ id, category, name, status: 'PASS' });
      console.log(`PASS [${id}] [${category}]: ${name}`);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      results.push({ id, category, name, status: 'FAIL', detail });
      console.error(`FAIL [${id}] [${category}]: ${name} -> ${detail}`);
    }
  }

  // --------------------------------------------------------------------------
  // T01: D1 — All 8 countries availability with universal IDEMO-<CC> naming (including IDEMO-RS)
  // --------------------------------------------------------------------------
  await runTest(
    'T01',
    'HANDLER+REAL_PGLITE_SQL',
    'D1: GET /onboarding/availability returns AVAILABLE for all 8 countries (universal IDEMO-<CC>) with zero secret leakage',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      for (const cc of ALL_8_COUNTRIES) {
        const { status, json, res } = await callJson(
          handler,
          { supabase },
          'GET',
          `/onboarding/availability?country_code=${cc}`
        );
        assertEqual(status, 200, `${cc} availability status`);
        assertNoStoreHeaders(res, `${cc} availability`);
        assertEqual(json.success, true, `${cc} success`);
        assertEqual(json.country_code, cc, `${cc} country_code`);
        assertEqual(json.available, true, `${cc} available`);
        assertEqual(json.reason_code, 'AVAILABLE', `${cc} reason_code`);
        assertDeepKeys(json, ['success', 'country_code', 'available', 'reason_code', 'checked_at'], `${cc} allowlisted keys`);
        const raw = JSON.stringify(json);
        assert(!raw.includes('IDEMO'), `${cc} availability must not leak template public_code`);
        assert(!raw.includes('passport_pin_hash'), `${cc} availability must not leak pin hash`);
      }

      // Prove DB CHECK constraint blocks non-conforming underscore IDEMO_ES and legacy IDEMO
      let underscoreBlocked = false;
      try {
        await db.query(`UPDATE public.partners SET public_code = 'IDEMO_ES' WHERE country_code = 'ES' AND is_onboarding_template = TRUE`);
      } catch {
        underscoreBlocked = true;
      }
      assert(underscoreBlocked, 'DB constraint chk_partners_template_naming_universal must block IDEMO_ES');

      let legacyRsBlocked = false;
      try {
        await db.query(`UPDATE public.partners SET public_code = 'IDEMO' WHERE country_code = 'RS' AND is_onboarding_template = TRUE`);
      } catch {
        legacyRsBlocked = true;
      }
      assert(legacyRsBlocked, 'DB constraint chk_partners_template_naming_universal must block legacy bare IDEMO');

      // Prove D1 Edge guard also fails closed with TEMPLATE_STATE_INVALID if template credentials are absent
      const savedEsHash = await db.query<{ passport_pin_hash: string }>(
        `SELECT passport_pin_hash FROM public.partners WHERE country_code = 'ES' AND is_onboarding_template = TRUE`
      );
      await db.query(`UPDATE public.partners SET passport_pin_hash = NULL WHERE country_code = 'ES' AND is_onboarding_template = TRUE`);
      try {
        const { status, json } = await callJson(handler, { supabase }, 'GET', `/onboarding/availability?country_code=ES`);
        assertEqual(status, 200, 'missing ES template hash availability status');
        assertEqual(json.available, false, 'missing ES template hash must NOT be accepted');
        assertEqual(json.reason_code, 'TEMPLATE_STATE_INVALID', 'missing ES template hash reason_code');
      } finally {
        await db.query(
          `UPDATE public.partners SET passport_pin_hash = $1 WHERE country_code = 'ES' AND is_onboarding_template = TRUE`,
          [savedEsHash.rows[0].passport_pin_hash]
        );
      }
    }
  );

  // --------------------------------------------------------------------------
  // T02: GET /onboarding/availability negative & fail-closed country states
  // --------------------------------------------------------------------------
  await runTest(
    'T02',
    'HANDLER+REAL_PGLITE_SQL',
    'GET /onboarding/availability rejects missing/malformed country, blocks ZZ, PLANNED, SUSPENDED, disabled, and missing template',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      // Missing & malformed country_code (NEVER defaults to RS)
      for (const bad of ['', '?country_code=', '?country_code=123', '?country_code=A', '?country_code=SERBIA12345']) {
        const r = await callJson(handler, { supabase }, 'GET', `/onboarding/availability${bad}`);
        assertEqual(r.status, 400, `bad query "${bad}" status`);
        assertEqual(r.json.error, 'MISSING_COUNTRY_CONTEXT', `bad query "${bad}" error`);
      }

      // ZZ test country permanently blocked
      const zz = await callJson(handler, { supabase }, 'GET', '/onboarding/availability?country_code=ZZ');
      assertEqual(zz.status, 200, 'ZZ status');
      assertEqual(zz.json.available, false, 'ZZ available');
      assertEqual(zz.json.reason_code, 'TEST_COUNTRY_BLOCKED', 'ZZ reason');

      // Unknown country
      const xx = await callJson(handler, { supabase }, 'GET', '/onboarding/availability?country_code=XX');
      assertEqual(xx.status, 200, 'XX status');
      assertEqual(xx.json.available, false, 'XX available');
      assertEqual(xx.json.reason_code, 'COUNTRY_NOT_FOUND', 'XX reason');

      // PLANNED and SUSPENDED countries
      const pl = await callJson(handler, { supabase }, 'GET', '/onboarding/availability?country_code=PL');
      assertEqual(pl.json.available, false, 'PL available');
      assertEqual(pl.json.reason_code, 'COUNTRY_NOT_ELIGIBLE', 'PL reason');

      const su = await callJson(handler, { supabase }, 'GET', '/onboarding/availability?country_code=SU');
      assertEqual(su.json.available, false, 'SU available');
      assertEqual(su.json.reason_code, 'COUNTRY_NOT_ELIGIBLE', 'SU reason');

      // Disabled country (toggle TR off via real Creator RPC then restore)
      await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('TR', FALSE, 'test disable')`);
      await setDbAuthContext(db, { uid: null, role: 'service_role' });
      try {
        const trDis = await callJson(handler, { supabase }, 'GET', '/onboarding/availability?country_code=TR');
        assertEqual(trDis.json.available, false, 'TR disabled available');
        assertEqual(trDis.json.reason_code, 'COUNTRY_ONBOARDING_DISABLED', 'TR disabled reason');
      } finally {
        await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
        await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('TR', TRUE, 'test re-enable')`);
        await setDbAuthContext(db, { uid: null, role: 'service_role' });
      }
    }
  );

  // --------------------------------------------------------------------------
  // T03: POST /login vs POST /onboarding/login strict separation across all 8 countries
  // --------------------------------------------------------------------------
  await runTest(
    'T03',
    'HANDLER+REAL_PGLITE_SQL',
    'POST /login rejects all 8 country templates (403); POST /onboarding/login enforces exact country match & rejects ZZ / cross-country / underscore',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      // Individual /login rejects EVERY country template
      for (const cc of ALL_8_COUNTRIES) {
        const r = await callJson(handler, { supabase }, 'POST', '/login', {
          body: { public_code: expectedTemplateCode(cc), pin: getTemplatePinForCountry(cc) },
          headers: { 'x-forwarded-for': `10.1.0.${ALL_8_COUNTRIES.indexOf(cc) + 1}` },
        });
        assertEqual(r.status, 403, `/login with ${cc} template status`);
        assertEqual(r.json.error, 'USE_COUNTRY_SCOPED_ONBOARDING_AUTH', `/login with ${cc} template error`);
        assert(r.json.session_token === undefined, `/login with ${cc} template must not return token`);
      }

      // Missing country context on /onboarding/login
      const noCountry = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-RS', pin: '2026' },
      });
      assertEqual(noCountry.status, 400, '/onboarding/login missing country status');
      assertEqual(noCountry.json.error, 'MISSING_COUNTRY_CONTEXT', '/onboarding/login missing country error');

      // ZZ blocked
      const zzLogin = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-ZZ', pin: '2026', expected_country_code: 'ZZ' },
      });
      assertEqual(zzLogin.status, 403, '/onboarding/login ZZ status');
      assertEqual(zzLogin.json.error, 'TEST_COUNTRY_BLOCKED', '/onboarding/login ZZ error');

      // Legacy bare 'IDEMO' rejected for RS (no operational legacy alias!)
      const legacyBareRs = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO', pin: '2026', expected_country_code: 'RS' },
        headers: { 'x-forwarded-for': '10.2.0.9' },
      });
      assertEqual(legacyBareRs.status, 401, 'legacy bare IDEMO must fail auth for RS');

      // Cross-country template attempts blocked
      const rsInMe = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-RS', pin: '2026', expected_country_code: 'ME' },
        headers: { 'x-forwarded-for': '10.2.0.1' },
      });
      assertEqual(rsInMe.status, 403, 'RS template in ME status');
      assertEqual(rsInMe.json.error, 'TEMPLATE_COUNTRY_MISMATCH', 'RS template in ME error');

      const meInRs = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-ME', pin: getTemplatePinForCountry('ME'), expected_country_code: 'RS' },
        headers: { 'x-forwarded-for': '10.2.0.2' },
      });
      assertEqual(meInRs.status, 403, 'ME template in RS status');
      assertEqual(meInRs.json.error, 'TEMPLATE_COUNTRY_MISMATCH', 'ME template in RS error');

      // Legacy underscore IDEMO_ME and IDEMO_RS rejected (no alias!)
      const underscoreMe = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO_ME', pin: getTemplatePinForCountry('ME'), expected_country_code: 'ME' },
        headers: { 'x-forwarded-for': '10.2.0.3' },
      });
      assertEqual(underscoreMe.status, 401, 'underscore IDEMO_ME must fail auth');

      // Valid /onboarding/login succeeds for ALL 8 countries
      for (const cc of ALL_8_COUNTRIES) {
        const ok = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
          body: {
            public_code: expectedTemplateCode(cc),
            pin: getTemplatePinForCountry(cc),
            expected_country_code: cc,
          },
          headers: { 'x-forwarded-for': `10.3.0.${ALL_8_COUNTRIES.indexOf(cc) + 1}` },
        });
        assertEqual(ok.status, 200, `/onboarding/login ${cc} status`);
        assertNoStoreHeaders(ok.res, `/onboarding/login ${cc}`);
        assert(typeof ok.json.session_token === 'string' && ok.json.session_token.startsWith('idm_pts_'), `${cc} token`);
        assertDeepKeys(
          ok.json.partner,
          ['id', 'public_code', 'name', 'country_code', 'is_onboarding_template', 'must_change_pin'],
          `${cc} /onboarding/login allowlisted partner keys`
        );
        assertEqual(ok.json.partner.country_code, cc, `${cc} partner.country_code`);
        assertEqual(ok.json.partner.is_onboarding_template, true, `${cc} is_onboarding_template`);
        assertEqual(ok.json.partner.must_change_pin, true, `${cc} must_change_pin`);
      }
    }
  );

  // Shared handles for follow-up lifecycle tests
  let meCreatedPartnerId = '';
  let meCreatedPublicCode = '';
  let meCreatedPersonalToken = '';
  let meTemplateTokenConsumed = '';
  let meIdempotencyKey = '';
  const mePartnerPin = '8391';
  const mePartnerName = 'Kotor Guide';

  // --------------------------------------------------------------------------
  // T04: Full end-to-end onboarding completion + credential-free DB audit + personal re-auth (RS & ME)
  // --------------------------------------------------------------------------
  await runTest(
    'T04',
    'HANDLER+REAL_PGLITE_SQL',
    'End-to-end RS (IDEMO-RS) & ME (IDEMO-ME) onboarding: 7-arg SQL completion, zero session_token, consumed template invalidation, credential-free DB, personal /login handoff',
    async () => {
      const { supabase, callLog } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      // RS onboarding (universal IDEMO-RS)
      const rsLogin = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-RS', pin: '2026', expected_country_code: 'RS' },
        headers: { 'x-forwarded-for': '10.4.0.1' },
      });
      assertEqual(rsLogin.status, 200, 'RS onboarding login');
      const rsIdemKey = crypto.randomUUID();
      const rsComplete = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': rsLogin.json.session_token },
        body: {
          template_partner_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', // smuggled — MUST be ignored!
          current_pin: '2026',
          new_pin: '6194',
          confirm_new_pin: '6194',
          partner_name: 'Belgrade Craft',
          expected_country_code: 'RS',
          idempotency_key: rsIdemKey,
        },
      });
      assertEqual(rsComplete.status, 200, 'RS complete status');
      assertNoStoreHeaders(rsComplete.res, 'RS complete');
      assertEqual(rsComplete.json.code, 'ONBOARDING_COMPLETED_REAUTHENTICATION_REQUIRED', 'RS complete code');
      assertEqual(rsComplete.json.country_code, 'RS', 'RS complete country_code');
      assertEqual(rsComplete.json.studio_verification_status, 'unverified', 'RS unverified');
      assertEqual(rsComplete.json.concierge_routing_eligible, false, 'RS not routable');
      assertEqual(rsComplete.json.is_open_for_inquiries, false, 'RS not open');
      assertEqual(rsComplete.json.must_change_pin, false, 'RS must_change_pin false');
      assertEqual(rsComplete.json.idempotent_replay, false, 'RS first completion not replay');
      assertEqual(rsComplete.json.session_handoff, 'authenticate_partner_login', 'RS handoff');
      assert(rsComplete.json.session_token === undefined, 'RS complete MUST NOT return session_token');

      // Confirm Edge passed ONLY the 7 canonical RPC params (NEVER p_template_partner_id)
      const completeCall = callLog.rpcs.find((c) => c.name === 'complete_partner_onboarding_secure');
      assert(completeCall !== undefined, 'complete_partner_onboarding_secure called');
      assert(!('p_template_partner_id' in completeCall.params), 'p_template_partner_id must NOT be passed');
      assertEqual(Object.keys(completeCall.params).length, 7, 'exact 7-arg RPC call');

      // ME onboarding (non-RS hyphenated IDEMO-ME)
      const meLogin = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-ME', pin: getTemplatePinForCountry('ME'), expected_country_code: 'ME' },
        headers: { 'x-forwarded-for': '10.4.0.2' },
      });
      assertEqual(meLogin.status, 200, 'ME onboarding login');
      meTemplateTokenConsumed = meLogin.json.session_token;
      meIdempotencyKey = crypto.randomUUID();

      const meComplete = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': meTemplateTokenConsumed },
        body: {
          current_pin: getTemplatePinForCountry('ME'),
          new_pin: mePartnerPin,
          confirm_new_pin: mePartnerPin,
          partner_name: mePartnerName,
          expected_country_code: 'ME',
          idempotency_key: meIdempotencyKey,
        },
      });
      assertEqual(meComplete.status, 200, 'ME complete status');
      assertEqual(meComplete.json.country_code, 'ME', 'ME complete country');
      assert(meComplete.json.session_token === undefined, 'ME complete MUST NOT return session_token');
      meCreatedPartnerId = meComplete.json.partner_id;
      meCreatedPublicCode = meComplete.json.public_code;

      // Consumed template session IMMEDIATELY rejected by validate_partner_session on /me and /logout
      const consumedMe = await callJson(handler, { supabase }, 'GET', '/me', {
        headers: { 'x-partner-session': meTemplateTokenConsumed },
      });
      assertEqual(consumedMe.status, 401, 'consumed template /me must be 401');

      const consumedLogout = await callJson(handler, { supabase }, 'POST', '/logout', {
        headers: { 'x-partner-session': meTemplateTokenConsumed },
      });
      assertEqual(consumedLogout.status, 401, 'consumed template /logout must be 401');

      // Verify credential-free idempotency & audit tables in real PGlite!
      const idemRows = await db.query(`SELECT * FROM public.partner_onboarding_idempotency`);
      const auditRows = await db.query(`SELECT * FROM public.audit_logs`);
      const combinedDump = JSON.stringify({ idem: idemRows.rows, audit: auditRows.rows });
      assert(!combinedDump.includes('6194') && !combinedDump.includes(mePartnerPin), 'Zero plaintext PINs in idempotency/audit tables');
      assert(!combinedDump.includes('$2a$') && !combinedDump.includes('$2b$'), 'Zero bcrypt hashes in idempotency/audit tables');

      // Re-authenticate newly created ME individual partner via POST /login
      const personalLogin = await callJson(handler, { supabase }, 'POST', '/login', {
        body: { public_code: meCreatedPublicCode, pin: mePartnerPin },
        headers: { 'x-forwarded-for': '10.4.0.3' },
      });
      assertEqual(personalLogin.status, 200, 'ME personal /login status');
      assertNoStoreHeaders(personalLogin.res, 'ME personal /login');
      assertEqual(personalLogin.json.partner.id, meCreatedPartnerId, 'ME personal partner id');
      assertEqual(personalLogin.json.partner.country_code, 'ME', 'ME personal country_code');
      assertEqual(personalLogin.json.partner.is_onboarding_template, false, 'ME personal not template');
      assertEqual(personalLogin.json.partner.must_change_pin, false, 'ME personal must_change_pin false');
      meCreatedPersonalToken = personalLogin.json.session_token;
    }
  );

  // --------------------------------------------------------------------------
  // T05: Consumed-session lost-response recovery, idempotency conflicts, replay rate limit & post-PIN-change 409
  // --------------------------------------------------------------------------
  await runTest(
    'T05',
    'HANDLER+REAL_PGLITE_SQL',
    'Consumed-session identical replay recovers 200 (zero duplicates); payload/PIN conflicts 409; cross-session/country 403; 5x wrong-PIN replay 429; post-PIN-change 409',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      // 1. Exact identical same-session replay -> 200 idempotent_replay: true
      const replayOk = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': meTemplateTokenConsumed },
        body: {
          current_pin: getTemplatePinForCountry('ME'),
          new_pin: mePartnerPin,
          confirm_new_pin: mePartnerPin,
          partner_name: mePartnerName,
          expected_country_code: 'ME',
          idempotency_key: meIdempotencyKey,
        },
      });
      assertEqual(replayOk.status, 200, 'identical replay status');
      assertEqual(replayOk.json.idempotent_replay, true, 'idempotent_replay true');
      assertEqual(replayOk.json.partner_id, meCreatedPartnerId, 'same partner_id on replay');
      assert(replayOk.json.session_token === undefined, 'replay MUST NOT return session_token');

      const countRes = await db.query<{ c: string }>(
        `SELECT COUNT(*)::TEXT AS c FROM public.partners WHERE public_code = $1`,
        [meCreatedPublicCode]
      );
      assertEqual(countRes.rows[0]?.c, '1', 'no duplicate partner created on replay');

      // 2. Payload conflict (different partner_name) -> 409
      const nameConflict = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': meTemplateTokenConsumed },
        body: {
          current_pin: getTemplatePinForCountry('ME'),
          new_pin: mePartnerPin,
          confirm_new_pin: mePartnerPin,
          partner_name: 'Different Name',
          expected_country_code: 'ME',
          idempotency_key: meIdempotencyKey,
        },
      });
      assertEqual(nameConflict.status, 409, 'name conflict status');
      assertEqual(nameConflict.json.error, 'IDEMPOTENCY_PAYLOAD_CONFLICT', 'name conflict error');

      // 3. Cross-country mismatch on replay -> 403
      const countryConflict = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': meTemplateTokenConsumed },
        body: {
          current_pin: getTemplatePinForCountry('ME'),
          new_pin: mePartnerPin,
          confirm_new_pin: mePartnerPin,
          partner_name: mePartnerName,
          expected_country_code: 'RS',
          idempotency_key: meIdempotencyKey,
        },
      });
      assertEqual(countryConflict.status, 403, 'replay country mismatch status');

      // 4. Different template session trying to replay same idempotency key -> 403 IDEMPOTENCY_UNAUTHORIZED_REPLAY
      const otherSessionLogin = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-ME', pin: getTemplatePinForCountry('ME'), expected_country_code: 'ME' },
        headers: { 'x-forwarded-for': '10.5.0.1' },
      });
      assertEqual(otherSessionLogin.status, 200, 'other ME session login');
      const unauthReplay = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': otherSessionLogin.json.session_token },
        body: {
          current_pin: getTemplatePinForCountry('ME'),
          new_pin: mePartnerPin,
          confirm_new_pin: mePartnerPin,
          partner_name: mePartnerName,
          expected_country_code: 'ME',
          idempotency_key: meIdempotencyKey,
        },
      });
      assertEqual(unauthReplay.status, 403, 'unauthorized cross-session replay status');
      assertEqual(unauthReplay.json.error, 'IDEMPOTENCY_UNAUTHORIZED_REPLAY', 'unauthorized cross-session replay error');

      // 5. Real SQL wrong-PIN replay rate limiting (on a dedicated HR partner so ME stays clean for T08/T09)
      const hrLogin = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-HR', pin: getTemplatePinForCountry('HR'), expected_country_code: 'HR' },
        headers: { 'x-forwarded-for': '10.5.0.2' },
      });
      assertEqual(hrLogin.status, 200, 'HR onboarding login');
      const hrIdemKey = crypto.randomUUID();
      const hrDone = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': hrLogin.json.session_token },
        body: {
          current_pin: getTemplatePinForCountry('HR'),
          new_pin: '5824',
          confirm_new_pin: '5824',
          partner_name: 'Dubrovnik Host',
          expected_country_code: 'HR',
          idempotency_key: hrIdemKey,
        },
      });
      assertEqual(hrDone.status, 200, 'HR initial complete');

      let sawRateLimited = false;
      for (let attempt = 1; attempt <= 6; attempt += 1) {
        const wrongPinReplay = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
          headers: { 'x-partner-session': hrLogin.json.session_token },
          body: {
            current_pin: getTemplatePinForCountry('HR'),
            new_pin: '9472',
            confirm_new_pin: '9472',
            partner_name: 'Dubrovnik Host',
            expected_country_code: 'HR',
            idempotency_key: hrIdemKey,
          },
        });
        if (wrongPinReplay.status === 429 && wrongPinReplay.json.error === 'RATE_LIMITED') {
          sawRateLimited = true;
          break;
        }
        assertEqual(wrongPinReplay.status, 409, `wrong-PIN replay #${attempt} status`);
        assertEqual(wrongPinReplay.json.error, 'IDEMPOTENCY_PIN_MISMATCH', `wrong-PIN replay #${attempt} error`);
      }
      assert(sawRateLimited, 'Expected real SQL replay rate limiting (429 RATE_LIMITED) within 6 wrong-PIN attempts');

      // 6. Post-onboarding PIN change invalidates old onboarding replay -> 409 ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN
      const huLogin = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-HU', pin: getTemplatePinForCountry('HU'), expected_country_code: 'HU' },
        headers: { 'x-forwarded-for': '10.5.0.3' },
      });
      const huIdemKey = crypto.randomUUID();
      const huDone = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': huLogin.json.session_token },
        body: {
          current_pin: getTemplatePinForCountry('HU'),
          new_pin: '4917',
          confirm_new_pin: '4917',
          partner_name: 'Budapest Host',
          expected_country_code: 'HU',
          idempotency_key: huIdemKey,
        },
      });
      assertEqual(huDone.status, 200, 'HU complete');

      const huPersonal = await callJson(handler, { supabase }, 'POST', '/login', {
        body: { public_code: huDone.json.public_code, pin: '4917' },
        headers: { 'x-forwarded-for': '10.5.0.4' },
      });
      assertEqual(huPersonal.status, 200, 'HU personal login');

      const huPinChange = await callJson(handler, { supabase }, 'POST', '/change-pin', {
        headers: { 'x-partner-session': huPersonal.json.session_token },
        body: { current_pin: '4917', new_pin: '6382', confirm_new_pin: '6382' },
      });
      assertEqual(huPinChange.status, 200, 'HU change-pin');

      const replayAfterPinChange = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': huLogin.json.session_token },
        body: {
          current_pin: getTemplatePinForCountry('HU'),
          new_pin: '4917',
          confirm_new_pin: '4917',
          partner_name: 'Budapest Host',
          expected_country_code: 'HU',
          idempotency_key: huIdemKey,
        },
      });
      assertEqual(replayAfterPinChange.status, 409, 'replay after PIN change status');
      assertEqual(replayAfterPinChange.json.error, 'ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN', 'replay after PIN change error');
      assertEqual(replayAfterPinChange.json.session_handoff, 'authenticate_partner_login', 'replay after PIN change handoff');
    }
  );

  // --------------------------------------------------------------------------
  // T06: Exhaustive 23-route confinement matrix for BOTH template session & must_change_pin=true individual
  // --------------------------------------------------------------------------
  await runTest(
    'T06',
    'HANDLER+REAL_PGLITE_SQL',
    'Strict confinement across ALL 23 operational routes for both template session (403) and must_change_pin=true individual (403)',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      // 1. Obtain active template session (IT)
      const tplLogin = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-IT', pin: getTemplatePinForCountry('IT'), expected_country_code: 'IT' },
        headers: { 'x-forwarded-for': '10.6.0.1' },
      });
      assertEqual(tplLogin.status, 200, 'IT template login');
      const tplToken = tplLogin.json.session_token;

      // 2. Seed a real must_change_pin=true individual partner (GR) & log in
      const tempPinHash = (
        await db.query<{ h: string }>(`SELECT extensions.crypt('4829', extensions.gen_salt('bf', 4)) AS h`)
      ).rows[0].h;
      const mustChangeRow = await db.query<{ id: string }>(
        `INSERT INTO public.partners (
          name, public_code, passport_pin_hash, must_change_pin, status, country_code,
          is_onboarding_template, studio_verification_status, concierge_routing_eligible, is_open_for_inquiries
        ) VALUES ('Temp Pin Host', 'TEMPPIN1', $1, TRUE, 'active', 'GR', FALSE, 'unverified', FALSE, FALSE)
        RETURNING id`,
        [tempPinHash]
      );
      assert(Boolean(mustChangeRow.rows[0]?.id), 'seeded must_change_pin partner');

      const tempLogin = await callJson(handler, { supabase }, 'POST', '/login', {
        body: { public_code: 'TEMPPIN1', pin: '4829' },
        headers: { 'x-forwarded-for': '10.6.0.2' },
      });
      assertEqual(tempLogin.status, 200, 'must_change_pin individual login');
      assertEqual(tempLogin.json.partner.must_change_pin, true, 'must_change_pin true');
      const tempToken = tempLogin.json.session_token;

      // All 22 non-exempt operational endpoints (excluding /me, /logout, /change-pin)
      const restrictedRoutes: Array<[string, string, unknown?]> = [
        ['GET', '/assigned-recommendations'],
        ['POST', '/me/contact', { contact_phone: '+38267111222' }],
        ['GET', '/opportunities?scope=new'],
        ['POST', '/opportunities/view', { match_id: '00000000-0000-4000-8000-000000000001' }],
        ['GET', '/profile-content'],
        ['POST', '/profile-content/upload-authorize', { mime_type: 'image/png', file_size: 1024 }],
        ['POST', '/profile-content/draft', { intro_draft: 'Blocked draft' }],
        ['POST', '/profile-content/submit', {}],
        ['POST', '/profile-content/withdraw', { scope: 'all' }],
        ['GET', '/slot-reservations/availability'],
        ['POST', '/slot-reservations/reserve', { recommendation_id: 'rec-1', priority_rank: 1 }],
        ['POST', '/slot-reservations/release', { recommendation_id: 'rec-1' }],
        ['POST', '/opportunities/accept', { match_id: 'm1', message: 'hi' }],
        ['POST', '/opportunities/decline', { match_id: 'm1' }],
        ['POST', '/opportunities/propose', { match_id: 'm1', proposed_start_at: '2026-12-30T10:00:00Z', proposed_end_at: '2026-12-30T12:00:00Z', message: 'hi' }],
        ['POST', '/opportunities/accept-counter', { match_id: 'm1' }],
        ['POST', '/opportunities/decline-counter', { match_id: 'm1' }],
        ['POST', '/opportunities/withdraw', { match_id: 'm1' }],
        ['GET', '/made-in-serbia/passport'],
        ['POST', '/made-in-serbia/capability', { role: 'retail_stockist' }],
        ['POST', '/made-in-serbia/product-role', { product_id: 'p1', role: 'retail_stockist' }],
        ['POST', '/made-in-serbia/propose-entry', { product_name: 'Honey', origin_locality: 'Kotor' }],
        ['POST', '/made-in-serbia/offer-status', { offer_id: 'o1', status: 'cancelled' }],
      ];

      for (const [m, route, body] of restrictedRoutes) {
        const rTpl = await callJson(handler, { supabase }, m, route, {
          headers: { 'x-partner-session': tplToken },
          body,
        });
        assertEqual(rTpl.status, 403, `template ${m} ${route} status`);
        assertEqual(rTpl.json.error, 'TEMPLATE_SESSION_RESTRICTED', `template ${m} ${route} error`);

        const rPin = await callJson(handler, { supabase }, m, route, {
          headers: { 'x-partner-session': tempToken },
          body,
        });
        assertEqual(rPin.status, 403, `must_change_pin ${m} ${route} status`);
        assertEqual(rPin.json.error, 'PIN_CHANGE_REQUIRED', `must_change_pin ${m} ${route} error`);
      }

      // Template on POST /change-pin -> 403 TEMPLATE_USE_ONBOARDING_RPC
      const tplChangePin = await callJson(handler, { supabase }, 'POST', '/change-pin', {
        headers: { 'x-partner-session': tplToken },
        body: { current_pin: getTemplatePinForCountry('IT'), new_pin: '7391', confirm_new_pin: '7391' },
      });
      assertEqual(tplChangePin.status, 403, 'template /change-pin status');
      assertEqual(tplChangePin.json.error, 'TEMPLATE_USE_ONBOARDING_RPC', 'template /change-pin error');

      // Minimal GET /me allowed for both with strict allowlist
      const tplMe = await callJson(handler, { supabase }, 'GET', '/me', {
        headers: { 'x-partner-session': tplToken },
      });
      assertEqual(tplMe.status, 200, 'template /me status');
      assertNoStoreHeaders(tplMe.res, 'template /me');
      assertDeepKeys(
        tplMe.json.partner,
        ['id', 'public_code', 'name', 'country_code', 'onboarding_country_code', 'is_onboarding_template', 'must_change_pin', 'expires_at'],
        'template /me minimal keys'
      );

      const pinMe = await callJson(handler, { supabase }, 'GET', '/me', {
        headers: { 'x-partner-session': tempToken },
      });
      assertEqual(pinMe.status, 200, 'must_change_pin /me status');
      assertNoStoreHeaders(pinMe.res, 'must_change_pin /me');
      assertDeepKeys(
        pinMe.json.partner,
        ['id', 'public_code', 'name', 'country_code', 'status', 'is_onboarding_template', 'must_change_pin', 'expires_at'],
        'must_change_pin /me minimal keys'
      );

      // Template POST /logout allowed and revokes session
      const tplLogout = await callJson(handler, { supabase }, 'POST', '/logout', {
        headers: { 'x-partner-session': tplToken },
      });
      assertEqual(tplLogout.status, 200, 'template /logout status');
      const tplAfterLogout = await callJson(handler, { supabase }, 'GET', '/me', {
        headers: { 'x-partner-session': tplToken },
      });
      assertEqual(tplAfterLogout.status, 401, 'revoked template /me status');
    }
  );

  // --------------------------------------------------------------------------
  // T07: D5 — POST /change-pin with partner_name rename returns authoritative DB name (NOT stale sessionData.name)
  // --------------------------------------------------------------------------
  await runTest(
    'T07',
    'HANDLER+REAL_PGLITE_SQL',
    'D5: POST /change-pin with rename returns authoritative updated DB name (not stale sessionData.name) and revokes old session',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      // Log in as TEMPPIN1 (name='Temp Pin Host', must_change_pin=true)
      const login = await callJson(handler, { supabase }, 'POST', '/login', {
        body: { public_code: 'TEMPPIN1', pin: '4829' },
        headers: { 'x-forwarded-for': '10.7.0.1' },
      });
      assertEqual(login.status, 200, 'TEMPPIN1 login');
      const oldToken = login.json.session_token;

      // Rename from 'Temp Pin Host' -> 'Aegean Tours' during /change-pin
      // Real P2.1-C SQL change_partner_pin_secure does NOT return `name` in JSONB — Edge MUST query authoritative partners row!
      const changeRes = await callJson(handler, { supabase }, 'POST', '/change-pin', {
        headers: { 'x-partner-session': oldToken },
        body: {
          current_pin: '4829',
          new_pin: '7394',
          confirm_new_pin: '7394',
          partner_name: 'Aegean Tours',
        },
      });
      assertEqual(changeRes.status, 200, '/change-pin rename status');
      assertNoStoreHeaders(changeRes.res, '/change-pin rename');
      assertEqual(changeRes.json.name, 'Aegean Tours', 'MUST return authoritative updated DB name, not stale "Temp Pin Host"');
      assertEqual(changeRes.json.public_code, 'AEGEAN TOURS', 'public_code updated by real SQL');

      // Confirm DB row matches
      const dbRow = await db.query<{ name: string; public_code: string; must_change_pin: boolean }>(
        `SELECT name, public_code, must_change_pin FROM public.partners WHERE public_code = 'AEGEAN TOURS'`
      );
      assertEqual(dbRow.rows[0]?.name, 'Aegean Tours', 'DB name persisted');
      assertEqual(dbRow.rows[0]?.must_change_pin, false, 'DB must_change_pin cleared');

      // Old session revoked
      const afterRevoke = await callJson(handler, { supabase }, 'GET', '/me', {
        headers: { 'x-partner-session': oldToken },
      });
      assertEqual(afterRevoke.status, 401, 'old session revoked after /change-pin');
    }
  );

  // --------------------------------------------------------------------------
  // T08: D2 — Real PGlite SQL GET /opportunities reads `data.code` and NEVER swallows errors into 200 [] or generic 400
  // --------------------------------------------------------------------------
  await runTest(
    'T08',
    'HANDLER+REAL_PGLITE_SQL',
    'D2: GET /opportunities preserves exact SQL `code` (403 STUDIO_VERIFICATION_REQUIRED / 403 NOT_ROUTING_ELIGIBLE) and returns 200 when verified & routable',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      // 1. Newly onboarded unverified ME partner -> real P2.1-C SQL returns { success: false, code: 'STUDIO_VERIFICATION_REQUIRED' }
      const oppUnverified = await callJson(handler, { supabase }, 'GET', '/opportunities?scope=new', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
      });
      assertEqual(oppUnverified.status, 403, 'unverified /opportunities status MUST be 403');
      assertEqual(oppUnverified.json.error, 'STUDIO_VERIFICATION_REQUIRED', 'unverified /opportunities MUST read data.code');

      // 2. Verify partner in DB (still concierge_routing_eligible = FALSE) -> real SQL returns code: 'NOT_ROUTING_ELIGIBLE'
      await db.query(
        `UPDATE public.partners SET studio_verification_status = 'verified', concierge_routing_eligible = FALSE WHERE id = $1`,
        [meCreatedPartnerId]
      );
      const oppNotRoutable = await callJson(handler, { supabase }, 'GET', '/opportunities?scope=active', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
      });
      assertEqual(oppNotRoutable.status, 403, 'non-routable /opportunities status MUST be 403');
      assertEqual(oppNotRoutable.json.error, 'NOT_ROUTING_ELIGIBLE', 'non-routable /opportunities MUST read data.code');

      // 3. Grant concierge_routing_eligible = TRUE -> real SQL returns { success: true, opportunities: [] }
      await db.query(
        `UPDATE public.partners SET concierge_routing_eligible = TRUE, is_open_for_inquiries = TRUE WHERE id = $1`,
        [meCreatedPartnerId]
      );
      const oppVerified = await callJson(handler, { supabase }, 'GET', '/opportunities?scope=new', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
      });
      assertEqual(oppVerified.status, 200, 'verified routable /opportunities status');
      assertEqual(oppVerified.json.success, true, 'verified routable success');
      assert(Array.isArray(oppVerified.json.opportunities), 'opportunities array');

      // Reset ME partner back to unverified for T09 Passport lifecycle verification!
      await db.query(
        `UPDATE public.partners SET studio_verification_status = 'unverified', concierge_routing_eligible = FALSE, is_open_for_inquiries = FALSE WHERE id = $1`,
        [meCreatedPartnerId]
      );
    }
  );

  // --------------------------------------------------------------------------
  // T09: Legitimate unverified individual partner Passport workflow + Studio country-scoped review
  // --------------------------------------------------------------------------
  await runTest(
    'T09',
    'HANDLER+REAL_PGLITE_SQL',
    'Unverified individual ME partner completes full Passport lifecycle (upload-authorize -> draft -> submit -> withdraw -> resubmit), Governance 1.3 Studio review (403 vs 503), and approval',
    async () => {
      const { supabase, storageObjects, createUserClient } = createPGliteSupabaseAdapter(db, { authUsersByToken });
      const studioDeps: PartnerResolutionDeps = { supabase, createUserClient };

      // 1. GET /me returns operational profile
      const me = await callJson(handler, studioDeps, 'GET', '/me', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
      });
      assertEqual(me.status, 200, 'unverified individual /me');
      assertEqual(me.json.partner.country_code, 'ME', 'ME partner country');

      // 2. GET /profile-content
      const pc = await callJson(handler, studioDeps, 'GET', '/profile-content', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
      });
      assertEqual(pc.status, 200, 'GET /profile-content');

      // 3. POST /profile-content/upload-authorize (real P2.1-C SQL)
      const authUp = await callJson(handler, studioDeps, 'POST', '/profile-content/upload-authorize', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
        body: { mime_type: 'image/png', file_size: VALID_PNG_BYTES.byteLength },
      });
      assertEqual(authUp.status, 200, 'POST /profile-content/upload-authorize');
      assert(typeof authUp.json.path === 'string' && authUp.json.path.startsWith('drafts/'), 'draft upload path issued');
      storageObjects.set(authUp.json.path, VALID_PNG_BYTES);

      // 4. POST /profile-content/draft (saves draft with validated PNG magic bytes)
      const draft = await callJson(handler, studioDeps, 'POST', '/profile-content/draft', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
        body: {
          intro_draft: 'Licensed private boat and cultural guide across Boka Kotorska.',
          draft_photo_path: authUp.json.path,
          draft_photo_mime: 'image/png',
          photo_consent: true,
          draft_contact_phone: '+38267123456',
          draft_contact_email: 'guide@kotor.test',
        },
      });
      assertEqual(draft.status, 200, 'POST /profile-content/draft');
      assertEqual(draft.json.success, true, 'draft saved');

      // 5. POST /profile-content/submit (real P2.1-C SQL)
      const submit1 = await callJson(handler, studioDeps, 'POST', '/profile-content/submit', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
        body: {},
      });
      assertEqual(submit1.status, 200, 'POST /profile-content/submit #1');
      assertEqual(submit1.json.success, true, 'submit #1 success');

      // 6. POST /profile-content/withdraw (real P2.1-C SQL)
      const withdraw = await callJson(handler, studioDeps, 'POST', '/profile-content/withdraw', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
        body: { scope: 'draft' },
      });
      assertEqual(withdraw.status, 200, 'POST /profile-content/withdraw');
      assertEqual(withdraw.json.success, true, 'withdraw success');

      // 7. Re-save & resubmit for Studio review
      const draft2 = await callJson(handler, studioDeps, 'POST', '/profile-content/draft', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
        body: {
          intro_draft: 'Updated licensed private boat and cultural guide across Boka Kotorska.',
          draft_contact_phone: '+38267123456',
          draft_contact_email: 'guide@kotor.test',
        },
      });
      assertEqual(draft2.status, 200, 'POST /profile-content/draft #2');
      const submit2 = await callJson(handler, studioDeps, 'POST', '/profile-content/submit', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
        body: {},
      });
      assertEqual(submit2.status, 200, 'POST /profile-content/submit #2');

      // 8a. Missing user auth infrastructure fails closed with 503 AUTH_CONFIG_ERROR (not forged JWT acceptance)
      const missingAuthConfig = await callJson(handler, { supabase }, 'POST', '/admin/profile-review', {
        headers: { Authorization: 'Bearer studio-rs-admin-token' },
        body: { partner_id: meCreatedPartnerId, action: 'approve', review_note: 'missing auth config' },
      });
      assertEqual(missingAuthConfig.status, 503, 'Missing userClient/anonKey must fail closed 503');
      assertEqual(missingAuthConfig.json.error, 'AUTH_CONFIG_ERROR', 'Missing auth config error code');

      // 8b. RS editorial lead (scoped only to RS) attempting cross-country /admin/profile-review on ME partner -> 403 COUNTRY_SCOPE_FORBIDDEN
      const rsProfileReview = await callJson(handler, studioDeps, 'POST', '/admin/profile-review', {
        headers: { Authorization: 'Bearer studio-rs-admin-token' },
        body: { partner_id: meCreatedPartnerId, action: 'approve', review_note: 'cross-country attempt' },
      });
      assertEqual(rsProfileReview.status, 403, 'RS editorial lead on ME /admin/profile-review must be 403');
      assertEqual(rsProfileReview.json.error, 'COUNTRY_SCOPE_FORBIDDEN', 'RS admin /admin/profile-review scope error');

      // 9. RS editorial lead attempting cross-country /admin/partner-lifecycle on ME partner -> 403 COUNTRY_SCOPE_FORBIDDEN
      const rsCrossLifecycle = await callJson(handler, studioDeps, 'POST', '/admin/partner-lifecycle', {
        headers: { Authorization: 'Bearer studio-rs-admin-token' },
        body: { partner_id: meCreatedPartnerId, action: 'verify', note: 'cross-country attempt' },
      });
      assertEqual(rsCrossLifecycle.status, 403, 'RS admin lifecycle on ME partner must be 403');
      assertEqual(rsCrossLifecycle.json.error, 'COUNTRY_SCOPE_FORBIDDEN', 'RS admin country scope error');

      // 10. Verified Super Admin approves ME partner Passport via real Governance 1.3 admin_review_partner_profile_secure -> 200
      const superReview = await callJson(handler, studioDeps, 'POST', '/admin/profile-review', {
        headers: { Authorization: 'Bearer studio-super-admin-token' },
        body: { partner_id: meCreatedPartnerId, action: 'approve', review_note: 'Verified in ME Studio' },
      });
      assertEqual(superReview.status, 200, 'Super Admin reviewing ME partner status');
      assertEqual(superReview.json.success, true, 'Super Admin review success');
    }
  );

  // --------------------------------------------------------------------------
  // T10: D6 — Exact routePath spoofing rejection & OPTIONS/method normalization
  // --------------------------------------------------------------------------
  await runTest(
    'T10',
    'HANDLER+REAL_PGLITE_SQL',
    'D6: Exact routePath matching blocks suffix-spoofed paths across public, Studio, and operational endpoints',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, { authUsersByToken });

      // OPTIONS CORS preflight
      const opt = await callJson(handler, { supabase }, 'OPTIONS', '/onboarding/availability');
      assertEqual(opt.status, 204, 'OPTIONS status');

      // Public spoofed paths -> must NOT match public handlers (reach session check -> 401)
      for (const [m, spoof] of [
        ['POST', '/auth/login'],
        ['GET', '/spoof/onboarding/availability?country_code=RS'],
        ['POST', '/spoof/onboarding/login'],
        ['POST', '/spoof/onboarding/complete'],
      ] as const) {
        const r = await callJson(handler, { supabase }, m, spoof);
        assertEqual(r.status, 401, `spoofed public ${m} ${spoof} must not match public route`);
      }

      // Studio spoofed paths with valid partner session -> 404 NOT_FOUND (NEVER matched as Studio 403!)
      const realStudioCheck = await callJson(handler, { supabase }, 'POST', '/admin/profile-review', {
        headers: { 'x-partner-session': meCreatedPersonalToken },
        body: {},
      });
      assertEqual(realStudioCheck.status, 403, 'real /admin/profile-review with partner token -> 403');

      for (const [m, spoof] of [
        ['POST', '/spoof/admin/profile-review'],
        ['POST', '/spoof/admin/slot-reservations/approve'],
        ['POST', '/spoof/admin/slot-reservations/release'],
        ['POST', '/spoof/admin/partner-lifecycle'],
        ['GET', '/spoof/admin/inquiry-monitor'],
        ['GET', '/spoof/admin/profile-queue'],
        ['GET', '/spoof/studio/made-in-serbia/overview'],
        ['GET', '/spoof/me'],
        ['POST', '/spoof/logout'],
        ['POST', '/spoof/change-pin'],
        ['POST', '/spoof/me/contact'],
        ['GET', '/spoof/opportunities'],
        ['GET', '/spoof/profile-content'],
        ['GET', '/spoof/assigned-recommendations'],
        ['GET', '/spoof/made-in-serbia/passport'],
      ] as const) {
        const r = await callJson(handler, { supabase }, m, spoof, {
          headers: { 'x-partner-session': meCreatedPersonalToken },
        });
        assertEqual(r.status, 404, `spoofed route ${m} ${spoof} MUST return 404`);
        assertEqual(r.json.error, 'NOT_FOUND', `spoofed route ${m} ${spoof} error`);
      }
    }
  );

  // --------------------------------------------------------------------------
  // T11: D6 [HANDLER+MOCK_FAULT] — Malformed validate_partner_session flags fail closed (502)
  // --------------------------------------------------------------------------
  await runTest(
    'T11',
    'HANDLER+MOCK_FAULT',
    'D6: Malformed validate_partner_session (missing/null/non-boolean is_onboarding_template or must_change_pin) fails closed with 502',
    async () => {
      const malformedPayloads: Array<{ label: string; payload: Record<string, any> }> = [
        { label: 'missing is_onboarding_template', payload: { valid: true, partner_id: meCreatedPartnerId, must_change_pin: false } },
        { label: 'null is_onboarding_template', payload: { valid: true, partner_id: meCreatedPartnerId, is_onboarding_template: null, must_change_pin: false } },
        { label: 'string is_onboarding_template', payload: { valid: true, partner_id: meCreatedPartnerId, is_onboarding_template: 'true', must_change_pin: false } },
        { label: 'missing must_change_pin', payload: { valid: true, partner_id: meCreatedPartnerId, is_onboarding_template: false } },
        { label: 'null must_change_pin', payload: { valid: true, partner_id: meCreatedPartnerId, is_onboarding_template: false, must_change_pin: null } },
        { label: 'number must_change_pin', payload: { valid: true, partner_id: meCreatedPartnerId, is_onboarding_template: false, must_change_pin: 1 } },
      ];

      for (const tc of malformedPayloads) {
        const { supabase } = createPGliteSupabaseAdapter(db, {
          rpcInterceptor: async (name, _params, defaultExec) => {
            if (name === 'validate_partner_session') {
              return { data: tc.payload, error: null };
            }
            return defaultExec();
          },
        });

        const r = await callJson(handler, { supabase }, 'GET', '/profile-content', {
          headers: { 'x-partner-session': 'idm_pts_synthetic_malformed_session' },
        });
        assertEqual(r.status, 502, `${tc.label} status`);
        assertEqual(r.json.error, 'INVALID_BACKEND_RESPONSE', `${tc.label} error`);
      }
    }
  );

  // --------------------------------------------------------------------------
  // T12: D2 [HANDLER+MOCK_FAULT] — Malformed GET /opportunities responses fail closed (502) & code mappings
  // --------------------------------------------------------------------------
  await runTest(
    'T12',
    'HANDLER+MOCK_FAULT',
    'D2: Malformed get_partner_opportunities_secure payloads fail closed (502) and explicit `code` values map accurately (403/404)',
    async () => {
      const malformedCases: Array<{ label: string; data: any }> = [
        { label: 'missing success boolean', data: { opportunities: [] } },
        { label: 'string success', data: { success: 'true', opportunities: [] } },
        { label: 'success false missing code', data: { success: false, message: 'blocked' } },
        { label: 'success false blank code', data: { success: false, code: '   ', message: 'blocked' } },
        { label: 'success true non-array opportunities', data: { success: true, opportunities: null } },
      ];

      for (const tc of malformedCases) {
        const { supabase } = createPGliteSupabaseAdapter(db, {
          rpcInterceptor: async (name, _params, defaultExec) => {
            if (name === 'get_partner_opportunities_secure') return { data: tc.data, error: null };
            return defaultExec();
          },
        });
        const r = await callJson(handler, { supabase }, 'GET', '/opportunities?scope=new', {
          headers: { 'x-partner-session': meCreatedPersonalToken },
        });
        assertEqual(r.status, 502, `${tc.label} status`);
        assertEqual(r.json.error, 'INVALID_BACKEND_RESPONSE', `${tc.label} error`);
      }

      const codeCases: Array<[string, number]> = [
        ['TEMPLATE_OPPORTUNITIES_FORBIDDEN', 403],
        ['PARTNER_NOT_ACTIVE', 403],
        ['PARTNER_NOT_FOUND', 404],
      ];
      for (const [code, expectedStatus] of codeCases) {
        const { supabase } = createPGliteSupabaseAdapter(db, {
          rpcInterceptor: async (name, _params, defaultExec) => {
            if (name === 'get_partner_opportunities_secure') {
              return { data: { success: false, code, message: `Denied: ${code}` }, error: null };
            }
            return defaultExec();
          },
        });
        const r = await callJson(handler, { supabase }, 'GET', '/opportunities?scope=new', {
          headers: { 'x-partner-session': meCreatedPersonalToken },
        });
        assertEqual(r.status, expectedStatus, `opportunities code ${code} status`);
        assertEqual(r.json.error, code, `opportunities code ${code} error`);
      }
    }
  );

  // --------------------------------------------------------------------------
  // T13: D3 [HANDLER+MOCK_FAULT] — Direct IDEMPOTENCY_COUNTRY_MISMATCH maps to 403
  // --------------------------------------------------------------------------
  await runTest(
    'T13',
    'HANDLER+MOCK_FAULT',
    'D3: Direct IDEMPOTENCY_COUNTRY_MISMATCH from complete_partner_onboarding_secure maps to HTTP 403',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, {
        rpcInterceptor: async (name, _params, defaultExec) => {
          if (name === 'complete_partner_onboarding_secure') {
            return {
              data: {
                success: false,
                error_code: 'IDEMPOTENCY_COUNTRY_MISMATCH',
                message: 'Country mismatch on idempotent replay.',
              },
              error: null,
            };
          }
          return defaultExec();
        },
      });

      const r = await callJson(handler, { supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': 'idm_pts_direct_idempotency_mismatch' },
        body: {
          current_pin: '2026',
          new_pin: '7391',
          confirm_new_pin: '7391',
          partner_name: 'Scope Test',
          expected_country_code: 'ME',
          idempotency_key: crypto.randomUUID(),
        },
      });
      assertEqual(r.status, 403, 'IDEMPOTENCY_COUNTRY_MISMATCH status');
      assertEqual(r.json.error, 'IDEMPOTENCY_COUNTRY_MISMATCH', 'IDEMPOTENCY_COUNTRY_MISMATCH error');
    }
  );

  // --------------------------------------------------------------------------
  // T14: D4 [HANDLER+MOCK_FAULT] — Bounded timeout, AbortSignal propagation, zero retries, late-commit recovery & late-reject safety
  // --------------------------------------------------------------------------
  await runTest(
    'T14',
    'HANDLER+MOCK_FAULT',
    'D4: POST /onboarding/complete enforces bounded timeout (503 ONBOARDING_OUTCOME_UNKNOWN), aborts signal, zero retries, clean late-commit recovery & late-reject safety',
    async () => {
      // Case 14a: Real PGlite commit completes AFTER 40ms Edge timeout (simulating lost-response late DB commit)
      const baseAdapter = createPGliteSupabaseAdapter(db, { authUsersByToken });
      const esLogin = await callJson(handler, { supabase: baseAdapter.supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-ES', pin: getTemplatePinForCountry('ES'), expected_country_code: 'ES' },
        headers: { 'x-forwarded-for': '10.14.0.1' },
      });
      assertEqual(esLogin.status, 200, 'ES onboarding login');

      const esIdemKey = crypto.randomUUID();
      let completeRpcCalls = 0;
      let capturedSignal: AbortSignal | undefined;
      let lateCommitSettled = false;

      const delayedCommitAdapter = createPGliteSupabaseAdapter(db, {
        rpcInterceptor: async (name, _params, defaultExec, signal) => {
          if (name === 'complete_partner_onboarding_secure') {
            completeRpcCalls += 1;
            capturedSignal = signal;
            // Delay 90ms (exceeds 40ms Edge timeout) then actually commit in PGlite!
            await new Promise((resolve) => setTimeout(resolve, 90));
            const committed = await defaultExec();
            lateCommitSettled = true;
            return committed;
          }
          return defaultExec();
        },
      });

      const tStart = Date.now();
      const timedOut = await callJson(
        handler,
        { supabase: delayedCommitAdapter.supabase, onboardingCompleteTimeoutMs: 40 },
        'POST',
        '/onboarding/complete',
        {
          headers: { 'x-partner-session': esLogin.json.session_token },
          body: {
            current_pin: getTemplatePinForCountry('ES'),
            new_pin: '8164',
            confirm_new_pin: '8164',
            partner_name: 'Sevilla Host',
            expected_country_code: 'ES',
            idempotency_key: esIdemKey,
          },
        }
      );
      const elapsedMs = Date.now() - tStart;

      assertEqual(timedOut.status, 503, 'timeout status');
      assertEqual(timedOut.json.error, 'ONBOARDING_OUTCOME_UNKNOWN', 'timeout error');
      assertNoStoreHeaders(timedOut.res, 'timeout response');
      assertEqual(completeRpcCalls, 1, 'STRICTLY 1 RPC call (zero silent retries)');
      assert(capturedSignal !== undefined && capturedSignal.aborted === true, 'AbortSignal passed and aborted on timeout');
      assert(elapsedMs < 500, `Expected bounded timeout settlement quickly, took ${elapsedMs}ms`);

      // Wait for late PGlite commit to finish cleanly
      await new Promise((resolve) => setTimeout(resolve, 160));
      assertEqual(lateCommitSettled, true, 'late commit finished in PGlite');

      // Explicit client retry with exact same consumed session & idempotency_key recovers 200 idempotent_replay: true!
      const recovered = await callJson(handler, { supabase: baseAdapter.supabase }, 'POST', '/onboarding/complete', {
        headers: { 'x-partner-session': esLogin.json.session_token },
        body: {
          current_pin: getTemplatePinForCountry('ES'),
          new_pin: '8164',
          confirm_new_pin: '8164',
          partner_name: 'Sevilla Host',
          expected_country_code: 'ES',
          idempotency_key: esIdemKey,
        },
      });
      assertEqual(recovered.status, 200, 'post-timeout explicit retry recovery status');
      assertEqual(recovered.json.idempotent_replay, true, 'post-timeout recovery is idempotent_replay');
      assertEqual(recovered.json.country_code, 'ES', 'recovered country_code');

      // Case 14b: Late-rejecting RPC promise after timeout produces ZERO unhandledRejection
      let lateRejectCalls = 0;
      const lateRejectAdapter = createPGliteSupabaseAdapter(db, {
        rpcInterceptor: async (name, _params, defaultExec) => {
          if (name === 'complete_partner_onboarding_secure') {
            lateRejectCalls += 1;
            await new Promise((resolve) => setTimeout(resolve, 80));
            throw new Error('Late failure postgresql://postgres:secret@internal:5432');
          }
          return defaultExec();
        },
      });

      const timedOutReject = await callJson(
        handler,
        { supabase: lateRejectAdapter.supabase, onboardingCompleteTimeoutMs: 30 },
        'POST',
        '/onboarding/complete',
        {
          headers: { 'x-partner-session': 'idm_pts_late_reject_token' },
          body: {
            current_pin: '2026',
            new_pin: '6194',
            confirm_new_pin: '6194',
            partner_name: 'Late Reject',
            expected_country_code: 'RS',
            idempotency_key: crypto.randomUUID(),
          },
        }
      );
      assertEqual(timedOutReject.status, 503, 'late-reject timeout status');
      assertEqual(timedOutReject.json.error, 'ONBOARDING_OUTCOME_UNKNOWN', 'late-reject timeout error');
      assertEqual(lateRejectCalls, 1, 'late-reject single call');

      await new Promise((resolve) => setTimeout(resolve, 140));
      assertEqual(unhandledRejections.length, 0, `Expected 0 unhandled rejections, got ${unhandledRejections.length}`);
    }
  );

  // --------------------------------------------------------------------------
  // T15: [HANDLER+MOCK_FAULT] — DB exception & secret message sanitization
  // --------------------------------------------------------------------------
  await runTest(
    'T15',
    'HANDLER+MOCK_FAULT',
    'Response sanitization strips sensitive DB connection strings, service_role, and bcrypt hashes from error messages',
    async () => {
      const { supabase } = createPGliteSupabaseAdapter(db, {
        rpcInterceptor: async (name, _params, defaultExec) => {
          if (name === 'authenticate_partner_onboarding_login_secure') {
            return {
              data: {
                success: false,
                error_code: 'INVALID_CREDENTIALS',
                message: 'FATAL postgresql://postgres:secret@db.internal:5432 service_role $2b$10$abcdefghijklmnopqrstuv',
              },
              error: null,
            };
          }
          return defaultExec();
        },
      });

      const r = await callJson(handler, { supabase }, 'POST', '/onboarding/login', {
        body: { public_code: 'IDEMO-ME', pin: '0000', expected_country_code: 'ME' },
      });
      assertEqual(r.status, 401, 'sanitized error status');
      assertNoStoreHeaders(r.res, 'sanitized error');
      const raw = JSON.stringify(r.json);
      assert(!raw.includes('postgresql://'), 'must strip postgresql://');
      assert(!raw.includes('service_role'), 'must strip service_role');
      assert(!raw.includes('$2b$10$'), 'must strip bcrypt hash');
    }
  );

  // --------------------------------------------------------------------------
  // T16: [STATIC_CONTRACT] — Source-level invariants on partner_resolution/index.ts
  // --------------------------------------------------------------------------
  await runTest(
    'T16',
    'STATIC_CONTRACT',
    'Static contract checks on supabase/functions/partner_resolution/index.ts (D1–D6)',
    async () => {
      assert(!EDGE_SOURCE.includes('pathname.endsWith('), 'Zero pathname.endsWith( remaining');
      assert(!EDGE_SOURCE.includes('pathname.includes('), 'Zero pathname.includes( remaining');
      assert(!EDGE_SOURCE.includes('IDEMO_${'), 'Zero underscore IDEMO_${ template code remaining');
      assert(EDGE_SOURCE.includes('return `IDEMO-${countryCode}`;'), 'Exact universal IDEMO-<ISO2> expectedCountryTemplateCode');
      assert(EDGE_SOURCE.includes('case "IDEMPOTENCY_COUNTRY_MISMATCH":'), 'D3 IDEMPOTENCY_COUNTRY_MISMATCH mapped');
      assert(EDGE_SOURCE.includes('invokeWithBoundedTimeout'), 'D4 bounded timeout helper present');
      assert(EDGE_SOURCE.includes('abortSignal(signal)'), 'D4 abortSignal wiring present');
      assert(
        EDGE_SOURCE.includes('typeof sessionData.is_onboarding_template !== "boolean"') &&
          EDGE_SOURCE.includes('typeof sessionData.must_change_pin !== "boolean"'),
        'D6 explicit boolean session flag guards present'
      );
      assert(
        EDGE_SOURCE.includes('typeof data.code === "string" && data.code.trim()'),
        'D2 data.code inspection present in GET /opportunities'
      );
    }
  );

  process.off('unhandledRejection', onUnhandledRejection);
  await db.close();

  // Print categorized summary
  const byCategory: Record<TestCategory, { pass: number; fail: number }> = {
    'HANDLER+REAL_PGLITE_SQL': { pass: 0, fail: 0 },
    'HANDLER+MOCK_FAULT': { pass: 0, fail: 0 },
    STATIC_CONTRACT: { pass: 0, fail: 0 },
  };
  for (const r of results) {
    if (r.status === 'PASS') byCategory[r.category].pass += 1;
    else byCategory[r.category].fail += 1;
  }

  const totalPass = results.filter((r) => r.status === 'PASS').length;
  const totalFail = results.filter((r) => r.status === 'FAIL').length;

  console.log('\n============================================================');
  console.log(`STAGE P2.2A-C EDGE VERIFICATION SUMMARY: ${totalPass}/${results.length} PASSED (${totalFail} FAILED)`);
  console.log(`  HANDLER+REAL_PGLITE_SQL : ${byCategory['HANDLER+REAL_PGLITE_SQL'].pass} PASS / ${byCategory['HANDLER+REAL_PGLITE_SQL'].fail} FAIL`);
  console.log(`  HANDLER+MOCK_FAULT      : ${byCategory['HANDLER+MOCK_FAULT'].pass} PASS / ${byCategory['HANDLER+MOCK_FAULT'].fail} FAIL`);
  console.log(`  STATIC_CONTRACT         : ${byCategory['STATIC_CONTRACT'].pass} PASS / ${byCategory['STATIC_CONTRACT'].fail} FAIL`);
  console.log(`  Unhandled Rejections    : ${unhandledRejections.length}`);
  console.log('============================================================');

  if (totalFail > 0 || unhandledRejections.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('FATAL TEST HARNESS ERROR:', err);
  process.exit(1);
});
