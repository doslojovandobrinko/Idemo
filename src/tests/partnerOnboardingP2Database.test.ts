/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Stage P2.1 / P2.1-C Universal Partner Onboarding Database Verification Suite
 * Governance Version: 1.3 (Authoritative & Binding)
 *
 * Executes the verbatim Stage P2.1-C SQL migration and verbatim non-destructive
 * emergency-disable SQL against an isolated, zero-network, in-memory PGlite
 * PostgreSQL instance with native `pgcrypto` (bcrypt).
 *
 * Synthetic prerequisites (strictly documented vs real Supabase):
 *   - Minimal `auth` schema (`auth.users`, `auth.uid()`, `auth.role()`, `auth.jwt()`
 *     backed by session GUCs `request.jwt.claim.sub`, `request.jwt.claim.role`,
 *     `request.jwt.claims` — mirroring Supabase PostgREST GUC conventions).
 *   - Standard roles (`anon`, `authenticated`, `service_role`, `postgres`) where
 *     supported by PGlite single-user WASM runtime.
 *   - Prerequisite tables/enums/triggers/helpers aligned with real repository migrations:
 *     `countries` (real columns & CHECK), `partners`, `partner_sessions`,
 *     `partner_login_attempts`, `partner_profile_content`,
 *     `partner_profile_upload_authorizations` (UNIQUE + 3 real CHECK constraints),
 *     `inquiries`, `inquiry_matches`, `inquiry_private_contacts`,
 *     `inquiry_private_escape_snapshots`, `recommendations`,
 *     `recommendation_partner_eligibility`, `recommendation_slot_reservations`,
 *     `partner_proposals`, `proposal_revision_history`, `partner_privileges`,
 *     `private_escape_offers`, `personal_request_proposals`, `service_areas`,
 *     `partner_service_areas`, `languages`, `partner_languages`, `audit_logs`
 *     (with real `secure_audit_logs_immutability` BEFORE UPDATE/DELETE trigger),
 *     `creator_authority_registry`, `studio_country_access`, DB-backed Governance 1.3
 *     helpers (`idemo_internal.user_is_creator`, `idemo_internal.user_is_super_admin`,
 *     `idemo_internal.country_audit_resource_uuid`), plus pre-seeded legacy 5-arg
 *     `save_partner_profile_draft_with_authorization_secure` and legacy 8-arg
 *     `complete_partner_onboarding_secure` overloads to verify clean non-CASCADE removal.
 *   - NOTE: Single-connection PGlite validates SQL semantics, constraints, triggers,
 *     idempotency, authority boundaries, and privilege metadata, but does NOT prove
 *     full historical migration chain replay from 20260712000000, genuine multi-connection
 *     PostgreSQL row-lock concurrency, or live Supabase Auth/PostgREST/Storage E2E.
 *
 * Run:
 *   npx tsx src/tests/partnerOnboardingP2Database.test.ts
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql'
);

const EMERGENCY_DISABLE_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/rollbacks/20261229010000_stage_p2_1_partner_onboarding_emergency_disable.sql'
);

const MIGRATION_SQL = fs.readFileSync(MIGRATION_PATH, 'utf8');
const EMERGENCY_DISABLE_SQL = fs.readFileSync(EMERGENCY_DISABLE_PATH, 'utf8');

// Synthetic test UUIDs (zero real credentials or production identities)
const CREATOR_UID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_UID = '22222222-2222-4222-8222-222222222222';
const COUNTRY_ADMIN_ME_UID = '33333333-3333-4333-8333-333333333333';
const COUNTRY_ADMIN_RS_UID = '33333333-3333-4333-8333-333333333334';
const EDITORIAL_LEAD_ME_UID = '33333333-3333-4333-8333-333333333335';
const PARTNER_MANAGER_ME_UID = '33333333-3333-4333-8333-333333333336';
const CURATOR_ME_UID = '33333333-3333-4333-8333-333333333337';
const TRANSLATOR_ME_UID = '33333333-3333-4333-8333-333333333338';
const RELEASE_MANAGER_ME_UID = '33333333-3333-4333-8333-333333333339';
const REVOKED_ADMIN_ME_UID = '33333333-3333-4333-8333-333333333340';
const BANNED_ADMIN_ME_UID = '33333333-3333-4333-8333-333333333341';
const UNCONFIRMED_ADMIN_ME_UID = '33333333-3333-4333-8333-333333333342';
const JWT_SPOOF_USER_UID = '33333333-3333-4333-8333-333333333343';
const REGULAR_USER_UID = '44444444-4444-4444-8444-444444444444';

const CANONICAL_RS_TEMPLATE_ID = 'a0000000-0000-0000-0000-000000000099';
const EXISTING_RS_PARTNER_ID = 'a0000000-0000-0000-0000-000000000001';
const EXISTING_ME_PARTNER_ID = 'b0000000-0000-0000-0000-000000000001';

const ALL_8_COUNTRIES = ['RS', 'ME', 'HR', 'HU', 'ES', 'IT', 'GR', 'TR'] as const;

interface TestRecord {
  id: string;
  name: string;
  status: 'PASS' | 'FAIL';
  detail?: string;
}

const results: TestRecord[] = [];

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const PROHIBITED_CREDENTIAL_KEYS = new Set([
  'pin',
  'new_pin',
  'current_pin',
  'confirm_new_pin',
  'temp_pin',
  'passport_pin_hash',
  'pin_hash',
  'password',
  'secret',
  'raw_token',
  'session_token',
  'template_session_token',
  'access_token',
  'service_role_key',
]);

const APPROVED_HASH_OR_ID_KEYS = new Set([
  'id',
  'partner_id',
  'template_partner_id',
  'template_session_id',
  'created_partner_id',
  'idempotency_key',
  'actor_auth_user_id',
  'actor_partner_id',
  'resource_id',
  'token_hash',
  'template_session_token_hash',
  'request_fingerprint_sha256',
  'partner_code_hash',
  'source_hash',
  'created_source_hash',
]);

const UUID_EXACT_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA256_HEX_EXACT_RE = /^[0-9a-f]{64}$/i;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
const BCRYPT_HASH_RE = /\$2[aby]\$\d{2}\$/;

function assertNoCredentialLeakInJson(
  value: unknown,
  contextPath: string,
  sensitivePins: Set<string>,
  rawTokens: Set<string> = new Set(),
  currentKey?: string
): void {
  if (value === null || value === undefined) return;

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertNoCredentialLeakInJson(value[i], `${contextPath}[${i}]`, sensitivePins, rawTokens, currentKey);
    }
    return;
  }

  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const normalizedKey = k.trim().toLowerCase();
      assert(
        !PROHIBITED_CREDENTIAL_KEYS.has(normalizedKey),
        `Prohibited credential key "${k}" leaked at ${contextPath}.${k}`
      );
      assertNoCredentialLeakInJson(v, `${contextPath}.${k}`, sensitivePins, rawTokens, normalizedKey);
    }
    return;
  }

  if (typeof value === 'number') {
    const numStr = String(value);
    assert(
      !sensitivePins.has(numStr),
      `Plaintext sensitive PIN value (${numStr}) leaked as number at ${contextPath}`
    );
    return;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    assert(
      !BCRYPT_HASH_RE.test(trimmed),
      `Bcrypt password/PIN hash leaked at ${contextPath}`
    );
    for (const tok of rawTokens) {
      if (tok) {
        assert(
          !trimmed.includes(tok),
          `Raw session token leaked at ${contextPath}`
        );
      }
    }

    // Legitimate UUIDs, SHA-256 hex digests, approved hash references, and ISO timestamps
    // cannot be treated as plaintext 4-digit PINs based on random hex/timestamp substrings.
    if (
      UUID_EXACT_RE.test(trimmed) ||
      SHA256_HEX_EXACT_RE.test(trimmed) ||
      ISO_TIMESTAMP_RE.test(trimmed) ||
      (currentKey && APPROVED_HASH_OR_ID_KEYS.has(currentKey))
    ) {
      return;
    }

    // Direct PIN match or standalone 4-digit token inside non-ID text values
    assert(
      !sensitivePins.has(trimmed),
      `Plaintext sensitive PIN value leaked at ${contextPath}`
    );
    const digitTokens = trimmed.match(/\b\d{4}\b/g) || [];
    for (const token of digitTokens) {
      assert(
        !sensitivePins.has(token),
        `Plaintext sensitive PIN token "${token}" leaked inside string at ${contextPath}`
      );
    }
  }
}

async function runTest(id: string, name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    results.push({ id, name, status: 'PASS' });
    console.log(`PASS [${id}]: ${name}`);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    results.push({ id, name, status: 'FAIL', detail });
    console.error(`FAIL [${id}]: ${name} -> ${detail}`);
  }
}

async function setAuthContext(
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

async function createBaselineDb(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pgcrypto } });

  await db.exec(`
    -- Synthetic Supabase roles (for GRANT/REVOKE & has_function_privilege verification)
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

    -- Synthetic auth schema mirroring Supabase PostgREST claim helpers & live auth.users fields
    CREATE TABLE auth.users (
      id UUID PRIMARY KEY,
      email TEXT,
      email_confirmed_at TIMESTAMPTZ,
      deleted_at TIMESTAMPTZ,
      banned_until TIMESTAMPTZ,
      raw_app_meta_data JSONB NOT NULL DEFAULT '{}'::JSONB
    );

    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS UUID
    LANGUAGE sql
    STABLE
    AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
    $$;

    CREATE OR REPLACE FUNCTION auth.role()
    RETURNS TEXT
    LANGUAGE sql
    STABLE
    AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'postgres');
    $$;

    CREATE OR REPLACE FUNCTION auth.jwt()
    RETURNS JSONB
    LANGUAGE sql
    STABLE
    AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::JSONB, '{}'::JSONB);
    $$;

    -- Prerequisite enums aligned with real repository migrations (20260712000000, 20260810080000, etc.)
    CREATE TYPE public.partner_status AS ENUM ('invited', 'active', 'paused', 'suspended', 'closed');
    CREATE TYPE public.partner_profile_review_status AS ENUM ('draft', 'pending_review', 'approved', 'changes_requested', 'withdrawn', 'rejected');
    CREATE TYPE public.qualification_state AS ENUM ('research', 'preliminary', 'idemo_selected');
    CREATE TYPE public.routing_pool_state AS ENUM ('active', 'suspended', 'inactive');
    CREATE TYPE public.moderation_status AS ENUM ('proposed', 'approved', 'rejected', 'suspended');
    CREATE TYPE public.match_status AS ENUM ('offered', 'viewed', 'responded', 'selected', 'not_selected', 'declined', 'expired', 'withdrawn');
    CREATE TYPE public.inquiry_status AS ENUM ('new', 'matching', 'awaiting_visitor', 'confirmed', 'in_progress', 'completed', 'canceled', 'needs_assistance', 'closed');

    -- Prerequisite tables aligned with real repository migrations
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
      title_en TEXT NOT NULL,
      exclusive_partner_id UUID NULL REFERENCES public.partners(id)
    );

    CREATE TABLE public.recommendation_partner_eligibility (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recommendation_id VARCHAR(100) NOT NULL,
      partner_id VARCHAR(100) NOT NULL,
      priority_rank INTEGER NOT NULL DEFAULT 1,
      qualification_state public.qualification_state NOT NULL DEFAULT 'idemo_selected',
      routing_state public.routing_pool_state NOT NULL DEFAULT 'active'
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

    -- Real audit_logs immutability trigger from 20260712000000_phase1_foundation.sql
    CREATE OR REPLACE FUNCTION public.block_audit_log_mutation()
    RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'Audit zapisi su trajni i nepromenljivi. UPDATE i DELETE operacije su strogo zabranjene.';
    END;
    $$;

    CREATE TRIGGER secure_audit_logs_immutability
      BEFORE UPDATE OR DELETE ON public.audit_logs
      FOR EACH ROW EXECUTE FUNCTION public.block_audit_log_mutation();

    -- Prerequisite Governance 1.3 helper functions (live DB auth.users backed — NEVER client JWT)
    CREATE OR REPLACE FUNCTION idemo_internal.user_is_creator(p_user_id UUID)
    RETURNS BOOLEAN
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
    AS $$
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
    RETURNS BOOLEAN
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
    AS $$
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
    RETURNS UUID
    LANGUAGE plpgsql IMMUTABLE STRICT SET search_path = ''
    AS $$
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

    -- Existing country activation media trigger stub (preserves exact existing name)
    CREATE OR REPLACE FUNCTION public.idemo_enforce_country_activation_media_standard()
    RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      RETURN NEW;
    END;
    $$;

    CREATE TRIGGER trg_idemo_enforce_country_activation_media_standard
      BEFORE UPDATE OF public_launch_status, is_test_country ON public.countries
      FOR EACH ROW
      EXECUTE FUNCTION public.idemo_enforce_country_activation_media_standard();

    -- Pre-seed legacy 5-arg save_partner_profile_draft_with_authorization_secure AND legacy 8-arg
    -- complete_partner_onboarding_secure to prove P2.1-C cleanly drops both WITHOUT CASCADE
    CREATE FUNCTION public.save_partner_profile_draft_with_authorization_secure(
      p_partner_id UUID,
      p_intro_draft TEXT,
      p_draft_photo_path TEXT,
      p_draft_photo_mime TEXT,
      p_photo_consent BOOLEAN
    )
    RETURNS JSONB LANGUAGE sql AS $$ SELECT '{"legacy":true}'::JSONB; $$;

    CREATE FUNCTION public.complete_partner_onboarding_secure(
      p_template_partner_id UUID,
      p_template_session_token_hash TEXT,
      p_current_pin TEXT,
      p_new_pin TEXT,
      p_confirm_new_pin TEXT,
      p_partner_name TEXT,
      p_expected_country_code TEXT,
      p_idempotency_key UUID
    )
    RETURNS JSONB LANGUAGE sql AS $$ SELECT '{"legacy_8arg":true}'::JSONB; $$;

    -- Existing dependent partner helper stubs (verified signatures)
    CREATE OR REPLACE FUNCTION public.sync_partner_languages_from_published_passport(p_partner_id UUID)
    RETURNS JSONB LANGUAGE sql AS $$ SELECT '{"synced":true}'::JSONB; $$;

    CREATE OR REPLACE FUNCTION public.sync_partner_applied_recs_from_reservations_internal(p_partner_id UUID)
    RETURNS VOID LANGUAGE sql AS $$ SELECT NULL::VOID; $$;

    CREATE OR REPLACE FUNCTION public.provision_partner_routing_taxonomy_internal(p_partner_id UUID)
    RETURNS VOID LANGUAGE sql AS $$ SELECT NULL::VOID; $$;

    CREATE OR REPLACE FUNCTION public.resolve_canonical_rpe_recommendation_id(p_rec_id TEXT, p_partner_id TEXT)
    RETURNS TEXT LANGUAGE sql AS $$ SELECT p_rec_id; $$;

    -- Seed synthetic auth actors (including revoked, banned, unconfirmed, and JWT-spoofed accounts)
    INSERT INTO auth.users (id, email, email_confirmed_at, banned_until, raw_app_meta_data) VALUES
      ('${CREATOR_UID}', 'creator@idemo.test', NOW(), NULL, '{"role":"super_admin"}'::JSONB),
      ('${SUPER_ADMIN_UID}', 'superadmin@idemo.test', NOW(), NULL, '{"role":"super_admin"}'::JSONB),
      ('${COUNTRY_ADMIN_ME_UID}', 'me-admin@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${COUNTRY_ADMIN_RS_UID}', 'rs-admin@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${EDITORIAL_LEAD_ME_UID}', 'me-editorial@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${PARTNER_MANAGER_ME_UID}', 'me-pm@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${CURATOR_ME_UID}', 'me-curator@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${TRANSLATOR_ME_UID}', 'me-translator@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${RELEASE_MANAGER_ME_UID}', 'me-release@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${REVOKED_ADMIN_ME_UID}', 'me-revoked@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${BANNED_ADMIN_ME_UID}', 'me-banned@idemo.test', NOW(), NOW() + INTERVAL '2 days', '{}'::JSONB),
      ('${UNCONFIRMED_ADMIN_ME_UID}', 'me-unconfirmed@idemo.test', NULL, NULL, '{}'::JSONB),
      ('${JWT_SPOOF_USER_UID}', 'spoof@idemo.test', NOW(), NULL, '{}'::JSONB),
      ('${REGULAR_USER_UID}', 'user@idemo.test', NOW(), NULL, '{}'::JSONB);

    INSERT INTO public.creator_authority_registry (creator_user_id, status)
    VALUES ('${CREATOR_UID}', 'ACTIVE');

    -- Seed all 8 countries + ZZ with real required columns
    INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, default_locale, public_launch_status, is_test_country) VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'RSD', '+381', 'en', 'LIVE', FALSE),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'en', 'LIVE', FALSE),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'EUR', '+385', 'en', 'LIVE', FALSE),
      ('HU', 'hungary', 'Hungary', 'Magyarország', 'HUF', '+36', 'en', 'LIVE', FALSE),
      ('ES', 'spain', 'Spain', 'España', 'EUR', '+34', 'en', 'STUDIO_DRAFT', FALSE),
      ('IT', 'italy', 'Italy', 'Italia', 'EUR', '+39', 'en', 'STUDIO_DRAFT', FALSE),
      ('GR', 'greece', 'Greece', 'Ελλάδα', 'EUR', '+30', 'en', 'STUDIO_DRAFT', FALSE),
      ('TR', 'turkey', 'Turkey', 'Türkiye', 'TRY', '+90', 'en', 'STUDIO_DRAFT', FALSE),
      ('ZZ', 'test-country', 'Synthetic Test Country', 'Test', 'EUR', '+999', 'en', 'STUDIO_DRAFT', TRUE);

    -- Seed country-scoped Studio assignments
    INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, is_active, can_publish_public) VALUES
      ('${COUNTRY_ADMIN_ME_UID}', 'ME', 'country_super_admin', TRUE, FALSE),
      ('${COUNTRY_ADMIN_RS_UID}', 'RS', 'country_super_admin', TRUE, FALSE),
      ('${EDITORIAL_LEAD_ME_UID}', 'ME', 'editorial_lead', TRUE, FALSE),
      ('${PARTNER_MANAGER_ME_UID}', 'ME', 'partner_manager', TRUE, FALSE),
      ('${CURATOR_ME_UID}', 'ME', 'curator', TRUE, FALSE),
      ('${TRANSLATOR_ME_UID}', 'ME', 'translator', TRUE, FALSE),
      ('${RELEASE_MANAGER_ME_UID}', 'ME', 'release_manager', TRUE, FALSE),
      ('${REVOKED_ADMIN_ME_UID}', 'ME', 'country_super_admin', FALSE, FALSE),
      ('${BANNED_ADMIN_ME_UID}', 'ME', 'country_super_admin', TRUE, FALSE),
      ('${UNCONFIRMED_ADMIN_ME_UID}', 'ME', 'country_super_admin', TRUE, FALSE);

    -- Seed synthetic canonical RS template (synthetic non-production PIN '7391') + existing RS & ME individual partners
    INSERT INTO public.partners (
      id, name, public_code, passport_pin_hash, must_change_pin, status,
      is_open_for_inquiries, country_code, studio_verification_status, concierge_routing_eligible
    ) VALUES
      (
        '${CANONICAL_RS_TEMPLATE_ID}', 'IDEMO Partner', 'IDEMO',
        extensions.crypt('7391', extensions.gen_salt('bf')), TRUE, 'active',
        TRUE, 'RS', 'unverified', FALSE
      ),
      (
        '${EXISTING_RS_PARTNER_ID}', 'Belgrade Walking', 'P-TG-01',
        extensions.crypt('4829', extensions.gen_salt('bf')), FALSE, 'active',
        TRUE, 'RS', 'verified', TRUE
      ),
      (
        '${EXISTING_ME_PARTNER_ID}', 'Kotor Maritime', 'KOTOR MARITIME',
        extensions.crypt('5192', extensions.gen_salt('bf')), FALSE, 'active',
        TRUE, 'ME', 'verified', TRUE
      );

    -- Seed synthetic languages, service areas, recommendations
    INSERT INTO public.languages (id, code) VALUES ('10000000-0000-0000-0000-000000000001', 'en');
    INSERT INTO public.service_areas (id, country_code, name_en) VALUES
      ('20000000-0000-0000-0000-000000000001', 'RS', 'Belgrade'),
      ('20000000-0000-0000-0000-000000000002', 'ME', 'Boka Bay');
    INSERT INTO public.recommendations (id, title_en) VALUES
      ('30000000-0000-0000-0000-000000000001', 'Synthetic Rec 01'),
      ('30000000-0000-0000-0000-000000000002', 'Synthetic Rec 02');
  `);

  return db;
}

async function main(): Promise<void> {
  // =========================================================================
  // PREFLIGHT NEGATIVE TESTS (SEPARATE DISPOSABLE INSTANCES)
  // =========================================================================

  await runTest('P2.1-01', 'Preflight fails explicitly on case-insensitive duplicate public_code without modifying rows', async () => {
    const db = await createBaselineDb();
    try {
      await db.exec(`
        INSERT INTO public.partners (name, public_code, passport_pin_hash, status, country_code)
        VALUES ('Dup Lower', 'p-tg-01', extensions.crypt('6248', extensions.gen_salt('bf')), 'active', 'RS');
      `);
      let failed = false;
      let errMsg = '';
      try {
        await db.exec(MIGRATION_SQL);
      } catch (e) {
        failed = true;
        errMsg = e instanceof Error ? e.message : String(e);
      }
      assert(failed, 'Expected migration preflight to fail on duplicate case-insensitive public_code');
      assert(errMsg.includes('PREFLIGHT_FAILED_DUPLICATE_PARTNER_CODES'), `Unexpected error: ${errMsg}`);
      await db.exec('ROLLBACK;');
      const count = await db.query<{ cnt: string }>(`SELECT COUNT(*)::TEXT AS cnt FROM public.partners WHERE LOWER(public_code) = 'p-tg-01'`);
      assert(Number(count.rows[0].cnt) === 2, 'Preflight must never alter or delete duplicate rows');
    } finally {
      await db.close();
    }
  });

  await runTest('P2.1-02', 'Preflight fails explicitly on conflicting non-canonical IDEMO identity', async () => {
    const db = await createBaselineDb();
    try {
      await db.exec(`DELETE FROM public.partners WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`);
      await db.exec(`
        INSERT INTO public.partners (id, name, public_code, passport_pin_hash, status, country_code)
        VALUES ('99999999-9999-4999-8999-999999999999', 'Rogue IDEMO', 'IDEMO', extensions.crypt('6248', extensions.gen_salt('bf')), 'active', 'RS');
      `);
      let errMsg = '';
      try {
        await db.exec(MIGRATION_SQL);
      } catch (e) {
        errMsg = e instanceof Error ? e.message : String(e);
      }
      assert(errMsg.includes('PREFLIGHT_FAILED_CONFLICTING_IDEMO_IDENTITY'), `Unexpected error: ${errMsg}`);
    } finally {
      await db.close();
    }
  });

  await runTest('P2.1-03', 'Preflight fails explicitly when canonical RS template has attached operational/Passport records', async () => {
    const db = await createBaselineDb();
    try {
      await db.exec(`
        INSERT INTO public.partner_profile_content (partner_id, intro_draft, review_status)
        VALUES ('${CANONICAL_RS_TEMPLATE_ID}', 'Dirty draft', 'draft');
      `);
      let errMsg = '';
      try {
        await db.exec(MIGRATION_SQL);
      } catch (e) {
        errMsg = e instanceof Error ? e.message : String(e);
      }
      assert(errMsg.includes('PREFLIGHT_FAILED_RS_TEMPLATE_HAS_OPERATIONAL_RECORDS'), `Unexpected error: ${errMsg}`);
    } finally {
      await db.close();
    }
  });

  // =========================================================================
  // MAIN VERBATIM MIGRATION EXECUTION & FULL CONTRACT VERIFICATION SUITE
  // =========================================================================

  const db = await createBaselineDb();

  try {
    await runTest('P2.1-04', 'Verbatim P2.1-C migration executes cleanly, removes legacy 5-arg/8-arg overloads without CASCADE, and passes all 37 postflight checks', async () => {
      const beforeHash = await db.query<{ h: string }>(`SELECT passport_pin_hash AS h FROM public.partners WHERE id = '${CANONICAL_RS_TEMPLATE_ID}'`);
      await db.exec(MIGRATION_SQL);

      const afterHash = await db.query<{ h: string; is_tpl: boolean; open_inq: boolean; verif: string; routing: boolean; priv: boolean; esc: boolean }>(`
        SELECT passport_pin_hash AS h, is_onboarding_template AS is_tpl, is_open_for_inquiries AS open_inq,
               studio_verification_status AS verif, concierge_routing_eligible AS routing,
               can_publish_privileges AS priv, can_publish_private_escapes AS esc
        FROM public.partners WHERE id = '${CANONICAL_RS_TEMPLATE_ID}'
      `);
      assert(afterHash.rows[0].h === beforeHash.rows[0].h, 'Canonical RS template passport_pin_hash must be preserved untouched');
      assert(afterHash.rows[0].is_tpl === true, 'Canonical RS template must be classified is_onboarding_template = TRUE');
      assert(afterHash.rows[0].open_inq === false && afterHash.rows[0].routing === false && afterHash.rows[0].verif === 'unverified' && afterHash.rows[0].priv === false && afterHash.rows[0].esc === false, 'RS template must have zero operational flags');

      for (const fn of [
        'authenticate_partner_login',
        'authenticate_partner_onboarding_login_secure',
        'change_partner_pin_secure',
        'complete_partner_onboarding_secure',
        'save_partner_profile_draft_with_authorization_secure',
      ]) {
        const cnt = await db.query<{ c: string }>(
          `SELECT COUNT(*)::TEXT AS c FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = $1`,
          [fn]
        );
        assert(Number(cnt.rows[0].c) === 1, `Expected exactly 1 overload for ${fn}, got ${cnt.rows[0].c}`);
      }
    });

    await runTest('P2.1-05', 'Verbatim migration reapplication is 100% idempotent without bypasses', async () => {
      await db.exec(MIGRATION_SQL);
      const c = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.countries WHERE partner_onboarding_enabled = TRUE`);
      assert(Number(c.rows[0].c) === 0, 'All countries including RS must remain disabled by default after reapplication');
    });

    await runTest('P2.1-06', 'All 8 countries (RS, ME, HR, HU, ES, IT, GR, TR) + ZZ start disabled by default', async () => {
      const rows = await db.query<{ code: string; enabled: boolean }>(`SELECT code, partner_onboarding_enabled AS enabled FROM public.countries ORDER BY code`);
      assert(rows.rows.length === 9, `Expected 9 countries (8 + ZZ), found ${rows.rows.length}`);
      for (const r of rows.rows) {
        assert(r.enabled === false, `Country ${r.code} must default to partner_onboarding_enabled = FALSE`);
      }
    });

    await runTest('P2.1-07', 'Missing authoritative Creator identity (auth.uid() IS NULL) and non-Creators fail closed on all Creator RPCs and direct flag toggles', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });
      const rNull = await db.query<{ r: any }>(`SELECT public.idemo_creator_provision_onboarding_template_secure('ME', 'IDEMO-ME', '8426', 'test') AS r`);
      assert(rNull.rows[0].r.success === false && rNull.rows[0].r.error === 'UNAUTHORIZED', 'NULL auth.uid() must be rejected on provision');

      const rNullEnable = await db.query<{ r: any }>(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('RS', TRUE, 'test') AS r`);
      assert(rNullEnable.rows[0].r.success === false && rNullEnable.rows[0].r.error === 'UNAUTHORIZED', 'NULL auth.uid() must be rejected on enable');

      let directNullBlocked = false;
      try {
        await db.exec(`UPDATE public.countries SET partner_onboarding_enabled = TRUE WHERE code = 'RS';`);
      } catch (e) {
        directNullBlocked = String(e).includes('FORBIDDEN_CREATOR_ONBOARDING_ONLY');
      }
      assert(directNullBlocked, 'Direct UPDATE setting partner_onboarding_enabled = TRUE with auth.uid() IS NULL must fail closed');

      await setAuthContext(db, { uid: SUPER_ADMIN_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      const rSa = await db.query<{ r: any }>(`SELECT public.idemo_creator_provision_onboarding_template_secure('ME', 'IDEMO-ME', '8426', 'test') AS r`);
      assert(rSa.rows[0].r.success === false && rSa.rows[0].r.error === 'FORBIDDEN_CREATOR_ONLY', 'Global Super Admin cannot provision templates');

      let saDirectBlocked = false;
      try {
        await db.exec(`UPDATE public.countries SET partner_onboarding_enabled = TRUE WHERE code = 'RS';`);
      } catch (e) {
        saDirectBlocked = String(e).includes('FORBIDDEN_CREATOR_ONBOARDING_ONLY');
      }
      assert(saDirectBlocked, 'Global Super Admin cannot enable partner_onboarding_enabled directly');

      let saInsertBlocked = false;
      try {
        await db.exec(`INSERT INTO public.countries (code, slug, name_en, name_local, public_launch_status, is_test_country, partner_onboarding_enabled) VALUES ('AT', 'austria', 'Austria', 'Österreich', 'STUDIO_DRAFT', FALSE, TRUE);`);
      } catch (e) {
        saInsertBlocked = String(e).includes('FORBIDDEN_CREATOR_ONBOARDING_ONLY');
      }
      assert(saInsertBlocked, 'Non-Creator INSERT with partner_onboarding_enabled = TRUE must fail closed');
    });

    await runTest('P2.1-08', 'Template classification flag protection & NULL-safe template invariants enforced at DB layer', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });
      let flipBlocked = false;
      try {
        await db.exec(`UPDATE public.partners SET is_onboarding_template = TRUE WHERE id = '${EXISTING_RS_PARTNER_ID}';`);
      } catch (e) {
        flipBlocked = String(e).includes('FORBIDDEN_TEMPLATE_CLASSIFICATION');
      }
      assert(flipBlocked, 'Unauthenticated/NULL actor must be blocked from flipping is_onboarding_template');

      await setAuthContext(db, { uid: SUPER_ADMIN_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      let saFlipBlocked = false;
      try {
        await db.exec(`UPDATE public.partners SET is_onboarding_template = FALSE WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`);
      } catch (e) {
        saFlipBlocked = String(e).includes('FORBIDDEN_TEMPLATE_CLASSIFICATION');
      }
      assert(saFlipBlocked, 'Super Admin must be blocked from modifying is_onboarding_template');

      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      for (const badSql of [
        `UPDATE public.partners SET is_open_for_inquiries = TRUE WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`,
        `UPDATE public.partners SET concierge_routing_eligible = TRUE WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`,
        `UPDATE public.partners SET studio_verification_status = 'verified' WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`,
        `UPDATE public.partners SET studio_verification_status = NULL WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`,
        `UPDATE public.partners SET studio_lifecycle_stage = 'Active' WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`,
        `UPDATE public.partners SET can_publish_privileges = TRUE WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`,
        `UPDATE public.partners SET can_publish_private_escapes = TRUE WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`,
        `UPDATE public.partners SET must_change_pin = FALSE WHERE id = '${CANONICAL_RS_TEMPLATE_ID}';`,
      ]) {
        let threw = false;
        try {
          await db.exec(badSql);
        } catch {
          threw = true;
        }
        assert(threw, `Expected chk_partners_template_non_operational to block: ${badSql}`);
      }
    });

    await runTest('P2.1-09', 'Creator template lifecycle across all 8 countries + ZZ/PLANNED/SUSPENDED/naming rejections + zero PIN in audit logs', async () => {
      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });

      const rZz = await db.query<{ r: any }>(`SELECT public.idemo_creator_provision_onboarding_template_secure('ZZ', 'IDEMO-ZZ', '8426', 'test') AS r`);
      assert(rZz.rows[0].r.success === false && rZz.rows[0].r.error === 'TEST_COUNTRY_BLOCKED', 'ZZ template provision must fail');

      const rBadName = await db.query<{ r: any }>(`SELECT public.idemo_creator_provision_onboarding_template_secure('ME', 'MONTENEGRO', '8426', 'test') AS r`);
      assert(rBadName.rows[0].r.success === false && rBadName.rows[0].r.error === 'INVALID_TEMPLATE_CODE_CONVENTION', 'Must enforce IDEMO-ME convention');

      const rNoTpl = await db.query<{ r: any }>(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('ME', TRUE, 'test') AS r`);
      assert(rNoTpl.rows[0].r.success === false && rNoTpl.rows[0].r.error === 'ACTIVE_TEMPLATE_REQUIRED', 'Cannot enable country without active template');

      const syntheticPins: Record<string, string> = {
        ME: '8426', HR: '8427', HU: '8428', ES: '8429', IT: '8431', GR: '8432', TR: '8436',
      };
      for (const cc of ALL_8_COUNTRIES) {
        if (cc === 'RS') continue;
        const expectedCode = `IDEMO-${cc}`;
        const res = await db.query<{ r: any }>(
          `SELECT public.idemo_creator_provision_onboarding_template_secure($1, $2, $3, 'P2.1 synthetic test') AS r`,
          [cc, expectedCode, syntheticPins[cc]]
        );
        assert(res.rows[0].r.success === true, `Provision failed for ${cc}: ${JSON.stringify(res.rows[0].r)}`);
        assert(res.rows[0].r.public_code === expectedCode, `Expected ${expectedCode}`);
        assert(res.rows[0].r.partner_onboarding_enabled === false, `Provisioning ${cc} must NOT auto-enable onboarding`);
      }

      const auditRowsP09 = await db.query<{ id: string; action: string; safe_metadata: any }>(
        `SELECT id::TEXT AS id, action, safe_metadata FROM public.audit_logs`
      );
      const p09SensitivePins = new Set(['8426', '8427', '8428', '8429', '8431', '8432', '8436', '7391']);
      for (const row of auditRowsP09.rows) {
        assertNoCredentialLeakInJson(row.safe_metadata, `audit_logs[${row.id}:${row.action}]`, p09SensitivePins);
      }

      const enRs = await db.query<{ r: any }>(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('RS', TRUE, 'Enable RS for test') AS r`);
      const enMe = await db.query<{ r: any }>(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('ME', TRUE, 'Enable ME for test') AS r`);
      assert(enRs.rows[0].r.success === true && enMe.rows[0].r.success === true, 'Creator enable RS/ME must succeed');
    });

    const rsTplSessionHash = 'hash_tpl_rs_01';
    const meTplSessionHash = 'hash_tpl_me_01';
    let meTplId = '';
    const existingMeSessionHash = 'hash_ind_me_01';
    let createdMePartnerId = '';

    await runTest('P2.1-10', 'Country-scoped onboarding login rejects missing RS context, wrong-country template, disabled country, and ZZ; legacy 6-arg auth rejects templates and allows individual partners', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });

      const missRs = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO', '7391', 'h_miss', NOW() + INTERVAL '1 hour', 'src1', 'ch1', NULL) AS r`
      );
      assert(missRs.rows[0].r.success === false && missRs.rows[0].r.error_code === 'MISSING_COUNTRY_CONTEXT', 'Missing country context for RS must fail closed');

      const wrong1 = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO', '7391', 'h_w1', NOW() + INTERVAL '1 hour', 'src1', 'ch1', 'ME') AS r`
      );
      assert(wrong1.rows[0].r.error_code === 'TEMPLATE_COUNTRY_MISMATCH', 'IDEMO must not authenticate for ME');

      const wrong2 = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ME', '8426', 'h_w2', NOW() + INTERVAL '1 hour', 'src1', 'ch2', 'RS') AS r`
      );
      assert(wrong2.rows[0].r.error_code === 'TEMPLATE_COUNTRY_MISMATCH', 'IDEMO-ME must not authenticate for RS');

      const disHr = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-HR', '8427', 'h_hr', NOW() + INTERVAL '1 hour', 'src1', 'ch3', 'HR') AS r`
      );
      assert(disHr.rows[0].r.error_code === 'COUNTRY_ONBOARDING_DISABLED', 'Disabled country must fail onboarding login');

      const zzLogin = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ZZ', '8426', 'h_zz', NOW() + INTERVAL '1 hour', 'src1', 'ch4', 'ZZ') AS r`
      );
      assert(zzLogin.rows[0].r.error_code === 'TEST_COUNTRY_BLOCKED', 'ZZ must fail onboarding login');

      const legTpl = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_login('IDEMO', '7391', 'h_leg_tpl', NOW() + INTERVAL '1 hour', 'src1', 'ch1') AS r`
      );
      assert(legTpl.rows[0].r.success === false && legTpl.rows[0].r.error_code === 'USE_COUNTRY_SCOPED_ONBOARDING_AUTH', 'Legacy 6-arg login must reject templates');

      const legInd = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_login('kotor maritime', '5192', $1, NOW() + INTERVAL '12 hours', 'src_ind', 'ch_ind_me') AS r`,
        [existingMeSessionHash]
      );
      assert(legInd.rows[0].r.success === true && legInd.rows[0].r.country_code === 'ME' && legInd.rows[0].r.is_onboarding_template === false, 'Existing individual partner login must succeed');

      const okRs = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO', '7391', $1, NOW() + INTERVAL '2 hours', 'src_rs', 'ch_rs', 'RS') AS r`,
        [rsTplSessionHash]
      );
      assert(okRs.rows[0].r.success === true && okRs.rows[0].r.country_code === 'RS' && okRs.rows[0].r.is_onboarding_template === true, 'Valid RS template login must succeed');

      const okMe = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ME', '8426', $1, NOW() + INTERVAL '2 hours', 'src_me', 'ch_me', 'ME') AS r`,
        [meTplSessionHash]
      );
      assert(okMe.rows[0].r.success === true && okMe.rows[0].r.country_code === 'ME' && okMe.rows[0].r.is_onboarding_template === true, 'Valid ME template login must succeed');
      meTplId = okMe.rows[0].r.partner_id;
    });

    const idemKeyMe = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    await runTest('P2.1-11', '7-arg session-resolved complete_partner_onboarding_secure preserves memorable code, stamps country_code, enforces zero commercial entitlements & zero personal session creation', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });

      const missCc = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '7391', '6194', '6194', 'Kafana Zora', NULL, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') AS r`,
        [rsTplSessionHash]
      );
      assert(missCc.rows[0].r.error_code === 'MISSING_COUNTRY_CONTEXT', 'Missing country context must fail for RS');

      for (const badCode of ['IDEMO', 'idemo-me', 'IDEMO-TR', 'IDEMO Guide']) {
        const rRes = await db.query<{ r: any }>(
          `SELECT public.complete_partner_onboarding_secure($1, '8426', '6194', '6194', $2, 'ME', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc') AS r`,
          [meTplSessionHash, badCode]
        );
        assert(rRes.rows[0].r.error_code === 'CODE_RESERVED', `Expected CODE_RESERVED for '${badCode}', got ${JSON.stringify(rRes.rows[0].r)}`);
      }

      const rDup = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '8426', '6194', '6194', 'kotor maritime', 'ME', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd') AS r`,
        [meTplSessionHash]
      );
      assert(rDup.rows[0].r.error_code === 'CODE_ALREADY_EXISTS', 'Case-insensitive duplicate code must fail cleanly');

      const ok = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '8426', '6194', '6194', 'Boka Sailing', 'ME', $2) AS r`,
        [meTplSessionHash, idemKeyMe]
      );
      const res = ok.rows[0].r;
      assert(res.success === true, `Onboarding completion failed: ${JSON.stringify(res)}`);
      assert(res.public_code === 'BOKA SAILING', `Expected memorable personal code BOKA SAILING, got ${res.public_code}`);
      assert(res.name === 'Boka Sailing', `Expected display name Boka Sailing, got ${res.name}`);
      assert(res.country_code === 'ME', `Expected country_code ME, got ${res.country_code}`);
      assert(res.idempotent_replay === false && res.session_handoff === 'authenticate_partner_login', 'Expected single handoff contract');
      createdMePartnerId = res.partner_id;

      const row = await db.query<any>(`
        SELECT status::TEXT AS status, must_change_pin, is_onboarding_template, is_open_for_inquiries,
               studio_verification_status, concierge_routing_eligible, studio_lifecycle_stage,
               can_publish_privileges, can_publish_private_escapes, country_code
        FROM public.partners WHERE id = $1
      `, [createdMePartnerId]);
      const p = row.rows[0];
      assert(
        p.status === 'active' &&
        p.must_change_pin === false &&
        p.is_onboarding_template === false &&
        p.is_open_for_inquiries === false &&
        p.studio_verification_status === 'unverified' &&
        p.concierge_routing_eligible === false &&
        p.studio_lifecycle_stage === null &&
        p.can_publish_privileges === false &&
        p.can_publish_private_escapes === false &&
        p.country_code === 'ME',
        `Unexpected newly created partner state: ${JSON.stringify(p)}`
      );

      const sessCnt = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.partner_sessions WHERE partner_id = $1`, [createdMePartnerId]);
      assert(Number(sessCnt.rows[0].c) === 0, 'complete_partner_onboarding_secure must NOT issue duplicate personal session');

      const tplSessVal = await db.query<{ r: any }>(`SELECT public.validate_partner_session($1) AS r`, [meTplSessionHash]);
      assert(tplSessVal.rows[0].r.valid === false, 'Consumed template session must remain revoked on validate_partner_session');
    });

    await runTest('P2.1-12', 'Idempotency replay handles network-timeout retries, prevents cross-session disclosure, payload conflict, consumed-session reuse, and duplicate audits', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });

      const auditBefore = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.audit_logs WHERE action = 'PARTNER_ONBOARDING_COMPLETED' AND resource_id = $1`, [createdMePartnerId]);
      assert(Number(auditBefore.rows[0].c) === 1, 'Expected exactly 1 onboarding audit log');

      const replay = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '8426', '6194', '6194', 'Boka Sailing', 'ME', $2) AS r`,
        [meTplSessionHash, idemKeyMe]
      );
      assert(replay.rows[0].r.success === true && replay.rows[0].r.idempotent_replay === true && replay.rows[0].r.partner_id === createdMePartnerId, `Expected deterministic replay: ${JSON.stringify(replay.rows[0].r)}`);

      const auditAfter = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.audit_logs WHERE action = 'PARTNER_ONBOARDING_COMPLETED' AND resource_id = $1`, [createdMePartnerId]);
      assert(Number(auditAfter.rows[0].c) === 1, 'Replay must NOT emit duplicate audit event');

      const conflict = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '8426', '6194', '6194', 'Other Name', 'ME', $2) AS r`,
        [meTplSessionHash, idemKeyMe]
      );
      assert(conflict.rows[0].r.success === false && conflict.rows[0].r.error_code === 'IDEMPOTENCY_PAYLOAD_CONFLICT', 'Conflicting payload reuse must fail');

      const reusedSess = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '8426', '6194', '6194', 'Second Boat', 'ME', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') AS r`,
        [meTplSessionHash]
      );
      assert(reusedSess.rows[0].r.success === false && reusedSess.rows[0].r.error_code === 'ONBOARDING_SESSION_REVOKED', 'Consumed template session cannot register a second account');

      const otherSessHash = 'hash_tpl_me_other_session';
      await db.query(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ME', '8426', $1, NOW() + INTERVAL '2 hours', 'src_me_2', 'ch_me', 'ME')`,
        [otherSessHash]
      );
      const stolenReplay = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '8426', '6194', '6194', 'Boka Sailing', 'ME', $2) AS r`,
        [otherSessHash, idemKeyMe]
      );
      assert(
        stolenReplay.rows[0].r.success === false &&
        stolenReplay.rows[0].r.error_code === 'IDEMPOTENCY_UNAUTHORIZED_REPLAY' &&
        !stolenReplay.rows[0].r.partner_id &&
        !stolenReplay.rows[0].r.public_code,
        `Cross-session replay must fail with zero disclosure: ${JSON.stringify(stolenReplay.rows[0].r)}`
      );

      const idemRow = await db.query<{ raw: string }>(`SELECT to_jsonb(t)::TEXT AS raw FROM public.partner_onboarding_idempotency t WHERE idempotency_key = $1`, [idemKeyMe]);
      assert(!idemRow.rows[0].raw.includes('6194') && !idemRow.rows[0].raw.includes('8426'), 'Idempotency record must contain zero PINs');
      let immutThrew = false;
      try {
        await db.exec(`DELETE FROM public.partner_onboarding_idempotency WHERE idempotency_key = '${idemKeyMe}';`);
      } catch (e) {
        immutThrew = String(e).includes('IDEMPOTENCY_RECORD_IMMUTABLE');
      }
      assert(immutThrew, 'Idempotency records must be immutable');
    });

    await runTest('P2.1-13', 'Ordinary 5-arg change_partner_pin_secure & admin_reset_partner_pin reject templates while succeeding for individual partners without changing country_code', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });

      const beforePartners = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.partners`);
      const tplPin = await db.query<{ r: any }>(
        `SELECT public.change_partner_pin_secure('${CANONICAL_RS_TEMPLATE_ID}', '7391', '5824', '5824', 'Sneaky Clone') AS r`
      );
      assert(tplPin.rows[0].r.success === false && tplPin.rows[0].r.error_code === 'TEMPLATE_USE_ONBOARDING_RPC', 'change_partner_pin_secure must reject templates');
      const afterPartners = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.partners`);
      assert(beforePartners.rows[0].c === afterPartners.rows[0].c, 'Zero cloning allowed through change_partner_pin_secure');

      const tplReset = await db.query<{ r: any }>(`SELECT public.admin_reset_partner_pin('${CANONICAL_RS_TEMPLATE_ID}', '9182') AS r`);
      assert(tplReset.rows[0].r.success === false && tplReset.rows[0].r.error_code === 'USE_CREATOR_TEMPLATE_PIN_ROTATION', 'admin_reset_partner_pin must reject templates');

      const indReset = await db.query<{ r: any }>(`SELECT public.admin_reset_partner_pin('${EXISTING_RS_PARTNER_ID}', '9182') AS r`);
      assert(indReset.rows[0].r.success === true, 'Individual admin_reset_partner_pin must succeed');

      const indChange = await db.query<{ r: any }>(
        `SELECT public.change_partner_pin_secure('${EXISTING_RS_PARTNER_ID}', '9182', '7415', '7415', NULL) AS r`
      );
      assert(indChange.rows[0].r.success === true && indChange.rows[0].r.country_code === 'RS', 'Individual 5-arg change_partner_pin_secure must succeed and preserve country_code');
    });

    await runTest('P2.1-14', 'Emergency country suspension (changing public_launch_status ONLY) cascades onboarding disable, revokes template sessions, increments credential_version once, preserves individual sessions, and does NOT auto-reopen on LIVE reactivation', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });
      const liveMeTplSess = 'hash_tpl_me_before_suspend';
      const l = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ME', '8426', $1, NOW() + INTERVAL '2 hours', 'src_susp', 'ch_me', 'ME') AS r`,
        [liveMeTplSess]
      );
      assert(l.rows[0].r.success === true, 'Setup ME template session must succeed');
      const credBefore = await db.query<{ v: number }>(`SELECT credential_version AS v FROM public.partners WHERE id = $1`, [meTplId]);

      const trgs = await db.query<{ tgname: string }>(`
        SELECT tgname FROM pg_trigger
        WHERE tgrelid = 'public.countries'::regclass AND NOT tgisinternal
        ORDER BY tgname
      `);
      const names = trgs.rows.map((r) => r.tgname);
      assert(
        names.indexOf('trg_a_countries_cascade_suspend_onboarding') < names.indexOf('trg_idemo_enforce_creator_country_governance_fields'),
        `Trigger order invalid: ${names.join(', ')}`
      );

      await setAuthContext(db, { uid: SUPER_ADMIN_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      await db.exec(`UPDATE public.countries SET public_launch_status = 'SUSPENDED' WHERE code = 'ME';`);

      const cState = await db.query<{ en: boolean; st: string }>(`SELECT partner_onboarding_enabled AS en, public_launch_status AS st FROM public.countries WHERE code = 'ME'`);
      assert(cState.rows[0].st === 'SUSPENDED' && cState.rows[0].en === false, 'Emergency suspension must automatically coerce partner_onboarding_enabled = FALSE');

      const credAfter = await db.query<{ v: number }>(`SELECT credential_version AS v FROM public.partners WHERE id = $1`, [meTplId]);
      assert(credAfter.rows[0].v === credBefore.rows[0].v + 1, `Expected credential_version +1, got ${credBefore.rows[0].v} -> ${credAfter.rows[0].v}`);

      await setAuthContext(db, { uid: null, role: 'service_role' });
      const tplVal = await db.query<{ r: any }>(`SELECT public.validate_partner_session($1) AS r`, [liveMeTplSess]);
      assert(tplVal.rows[0].r.valid === false, 'Template session must be invalidated immediately on country suspension');

      const indVal = await db.query<{ r: any }>(`SELECT public.validate_partner_session($1) AS r`, [existingMeSessionHash]);
      assert(indVal.rows[0].r.valid === true, 'Existing individual ME partner session MUST remain preserved across country suspension');

      const postSuspReplay = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '8426', '6194', '6194', 'Boka Sailing', 'ME', $2) AS r`,
        [meTplSessionHash, idemKeyMe]
      );
      assert(postSuspReplay.rows[0].r.success === false, 'Replay after country suspension must fail closed');

      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      await db.exec(`UPDATE public.countries SET public_launch_status = 'LIVE' WHERE code = 'ME';`);
      const afterReact = await db.query<{ en: boolean; st: string }>(`SELECT partner_onboarding_enabled AS en, public_launch_status AS st FROM public.countries WHERE code = 'ME'`);
      assert(afterReact.rows[0].st === 'LIVE' && afterReact.rows[0].en === false, 'Reactivating country to LIVE must NEVER auto-reopen onboarding');
    });

    await runTest('P2.1-15', 'Direct disablement, PLANNED transition, test-country transition & PIN rotation invalidate template sessions and preserve individual sessions', async () => {
      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('ME', TRUE, 're-enable for direct disable test')`);

      await setAuthContext(db, { uid: null, role: 'service_role' });
      const sDir = 'hash_tpl_me_direct_disable';
      await db.query(`SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ME', '8426', $1, NOW() + INTERVAL '2 hours', 'src_d', 'ch_me', 'ME')`, [sDir]);

      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('ME', FALSE, 'direct disable')`);
      const revDir = await db.query<{ rev: boolean }>(`SELECT (revoked_at IS NOT NULL) AS rev FROM public.partner_sessions WHERE token_hash = $1`, [sDir]);
      assert(revDir.rows[0].rev === true, 'Direct disablement must revoke template session');

      await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('ES', TRUE, 'enable ES')`);
      await setAuthContext(db, { uid: null, role: 'service_role' });
      const sEs = 'hash_tpl_es_planned';
      const lEs = await db.query<{ r: any }>(`SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ES', '8429', $1, NOW() + INTERVAL '2 hours', 'src_es', 'ch_es', 'ES') AS r`, [sEs]);
      assert(lEs.rows[0].r.success === true, 'ES STUDIO_DRAFT login must succeed');

      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      await db.exec(`UPDATE public.countries SET public_launch_status = 'PLANNED' WHERE code = 'ES';`);
      const esAfter = await db.query<{ en: boolean; rev: boolean }>(`
        SELECT c.partner_onboarding_enabled AS en, (s.revoked_at IS NOT NULL) AS rev
        FROM public.countries c, public.partner_sessions s
        WHERE c.code = 'ES' AND s.token_hash = $1
      `, [sEs]);
      assert(esAfter.rows[0].en === false && esAfter.rows[0].rev === true, 'PLANNED transition must disable onboarding and revoke template session');

      await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('IT', TRUE, 'enable IT')`);
      await setAuthContext(db, { uid: null, role: 'service_role' });
      const sIt = 'hash_tpl_it_testflag';
      await db.query(`SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-IT', '8431', $1, NOW() + INTERVAL '2 hours', 'src_it', 'ch_it', 'IT')`, [sIt]);

      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      await db.exec(`UPDATE public.countries SET is_test_country = TRUE WHERE code = 'IT';`);
      const itAfter = await db.query<{ en: boolean; rev: boolean }>(`
        SELECT c.partner_onboarding_enabled AS en, (s.revoked_at IS NOT NULL) AS rev
        FROM public.countries c, public.partner_sessions s
        WHERE c.code = 'IT' AND s.token_hash = $1
      `, [sIt]);
      assert(itAfter.rows[0].en === false && itAfter.rows[0].rev === true, 'is_test_country = TRUE transition must disable onboarding and revoke template session');
      await db.exec(`UPDATE public.countries SET is_test_country = FALSE WHERE code = 'IT';`);

      const rot = await db.query<{ r: any }>(`SELECT public.idemo_creator_rotate_onboarding_template_pin_secure('RS', '6482', 'rotate RS') AS r`);
      assert(rot.rows[0].r.success === true && rot.rows[0].r.revoked_sessions_count >= 1, 'PIN rotation must revoke active template sessions');

      await setAuthContext(db, { uid: null, role: 'service_role' });
      const indStillOk = await db.query<{ r: any }>(`SELECT public.validate_partner_session($1) AS r`, [existingMeSessionHash]);
      assert(indStillOk.rows[0].r.valid === true, 'Individual partner session must remain preserved across all template/country operations');
    });

    await runTest('P2.1-16', 'Country ownership protection blocks silent reassignment on approval and blocks direct UPDATE even with legacy GUC bypass attempt', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });

      const dr = await db.query<{ r: any }>(
        `SELECT public.save_partner_profile_draft_with_authorization_secure($1, 'Experienced Montenegro coastal guide', NULL, NULL, FALSE, '+38267000111', 'boka@example.test') AS r`,
        [createdMePartnerId]
      );
      assert(dr.rows[0].r.success === true, 'Unverified individual partner must be able to save Passport draft');

      await db.exec(`UPDATE public.partner_profile_content SET canonical_region = 'sa-belgrade-001', service_coverage_regions = ARRAY['sa-belgrade-001'] WHERE partner_id = '${createdMePartnerId}';`);

      const sub = await db.query<{ r: any }>(`SELECT public.submit_partner_profile_secure($1) AS r`, [createdMePartnerId]);
      assert(sub.rows[0].r.success === true, 'Unverified individual partner must be able to submit Passport draft');

      const revMismatch = await db.query<{ r: any }>(
        `SELECT public.review_partner_profile_secure($1, '${CREATOR_UID}', 'approve', 'Attempt cross-country approval') AS r`,
        [createdMePartnerId]
      );
      assert(revMismatch.rows[0].r.success === false && revMismatch.rows[0].r.error === 'COUNTRY_OWNERSHIP_MISMATCH', `Expected COUNTRY_OWNERSHIP_MISMATCH, got ${JSON.stringify(revMismatch.rows[0].r)}`);

      const ccCheck = await db.query<{ cc: string }>(`SELECT country_code AS cc FROM public.partners WHERE id = $1`, [createdMePartnerId]);
      assert(ccCheck.rows[0].cc === 'ME', 'Partner country_code must remain ME');

      await db.exec(`SELECT set_config('idemo.allow_creator_country_transfer', 'true', false);`);
      let gucBlocked = false;
      try {
        await db.exec(`UPDATE public.partners SET country_code = 'RS' WHERE id = '${createdMePartnerId}';`);
      } catch (e) {
        gucBlocked = String(e).includes('FORBIDDEN_COUNTRY_OWNERSHIP_TRANSFER');
      }
      assert(gucBlocked, 'Transaction-local GUC must NEVER bypass country_code immutability');

      await setAuthContext(db, { uid: SUPER_ADMIN_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      let saBlocked = false;
      try {
        await db.exec(`UPDATE public.partners SET country_code = 'RS' WHERE id = '${createdMePartnerId}';`);
      } catch (e) {
        saBlocked = String(e).includes('FORBIDDEN_COUNTRY_OWNERSHIP_TRANSFER');
      }
      assert(saBlocked, 'Super Admin cannot transfer partner country_code');

      await setAuthContext(db, { uid: null, role: 'service_role' });
      await db.exec(`UPDATE public.partner_profile_content SET canonical_region = 'sa-me-boka', service_coverage_regions = ARRAY['sa-me-boka'] WHERE partner_id = '${createdMePartnerId}';`);

      await setAuthContext(db, { uid: REGULAR_USER_UID, role: 'authenticated' });
      const regRev = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'approve', 'nope') AS r`, [createdMePartnerId]);
      assert(regRev.rows[0].r.success === false && regRev.rows[0].r.error === 'FORBIDDEN', 'Unauthorized user must be rejected on admin_review_partner_profile_secure');

      await setAuthContext(db, { uid: COUNTRY_ADMIN_ME_UID, role: 'authenticated' });
      const meRev = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'approve', 'Approved by ME admin') AS r`, [createdMePartnerId]);
      assert(meRev.rows[0].r.success === true && meRev.rows[0].r.partner_country_code === 'ME', `ME Country Super Admin approval failed: ${JSON.stringify(meRev.rows[0].r)}`);
    });

    await runTest('P2.1-17', 'Relational table triggers & ALL operational/Passport/directory/review/lifecycle/routing RPCs isolate templates; least-privilege grants verified', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });

      await db.exec(`INSERT INTO public.inquiries (id, public_reference_code) VALUES ('50000000-0000-0000-0000-000000000001', 'INQ-TEST-1');`);
      const blockedInserts = [
        `INSERT INTO public.partner_profile_content (partner_id, intro_draft) VALUES ('${meTplId}', 'forbidden');`,
        `INSERT INTO public.partner_profile_upload_authorizations (object_path, partner_id, expected_mime, max_size_bytes, expires_at) VALUES ('drafts/x.jpg', '${meTplId}', 'image/jpeg', 1000, NOW() + INTERVAL '5 minutes');`,
        `INSERT INTO public.inquiry_matches (inquiry_id, partner_id) VALUES ('50000000-0000-0000-0000-000000000001', '${meTplId}');`,
        `INSERT INTO public.recommendation_slot_reservations (recommendation_id, priority_rank, partner_id) VALUES ('30000000-0000-0000-0000-000000000001', 1, '${meTplId}');`,
        `INSERT INTO public.partner_proposals (proposal_type, partner_id, rationale, origin) VALUES ('NEW_RECOMMENDATION', '${meTplId}', 'test', 'PARTNER_SUBMISSION');`,
        `INSERT INTO public.partner_privileges (partner_id, title) VALUES ('${meTplId}', 'Forbidden Privilege');`,
        `INSERT INTO public.private_escape_offers (partner_id, public_code) VALUES ('${meTplId}', 'PE-BAD-1');`,
        `INSERT INTO public.personal_request_proposals (partner_id, note) VALUES ('${meTplId}', 'Forbidden');`,
      ];
      for (const sql of blockedInserts) {
        let blocked = false;
        try {
          await db.exec(sql);
        } catch (e) {
          blocked = String(e).includes('TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN');
        }
        assert(blocked, `Expected template trigger to block: ${sql}`);
      }

      const rDraft = await db.query<{ r: any }>(`SELECT public.save_partner_profile_draft_secure($1, 'hi', NULL, NULL, FALSE) AS r`, [meTplId]);
      assert(rDraft.rows[0].r.error === 'TEMPLATE_PASSPORT_FORBIDDEN', 'save_partner_profile_draft_secure must block template');

      const rDraftAuth = await db.query<{ r: any }>(`SELECT public.save_partner_profile_draft_with_authorization_secure($1, 'hi', NULL, NULL, FALSE, NULL, NULL) AS r`, [meTplId]);
      assert(rDraftAuth.rows[0].r.error === 'TEMPLATE_PASSPORT_FORBIDDEN', 'save_partner_profile_draft_with_authorization_secure must block template');

      const rUpload = await db.query<{ r: any }>(`SELECT public.issue_partner_profile_upload_authorization_secure($1, 'drafts/a.jpg', 'image/jpeg') AS r`, [meTplId]);
      assert(rUpload.rows[0].r.error === 'TEMPLATE_UPLOAD_FORBIDDEN', 'issue_partner_profile_upload_authorization_secure must block template');

      const rSub = await db.query<{ r: any }>(`SELECT public.submit_partner_profile_secure($1) AS r`, [meTplId]);
      assert(rSub.rows[0].r.error === 'TEMPLATE_PASSPORT_FORBIDDEN', 'submit_partner_profile_secure must block template');

      const rW1 = await db.query<{ r: any }>(`SELECT public.withdraw_partner_profile_secure($1, 'all') AS r`, [meTplId]);
      assert(rW1.rows[0].r.error === 'TEMPLATE_PASSPORT_FORBIDDEN', 'withdraw_partner_profile_secure must block template');

      const rW2 = await db.query<{ r: any }>(`SELECT public.withdraw_partner_profile_v2_secure($1, 'all') AS r`, [meTplId]);
      assert(rW2.rows[0].r.error === 'TEMPLATE_PASSPORT_FORBIDDEN', 'withdraw_partner_profile_v2_secure must block template');

      const rRev = await db.query<{ r: any }>(`SELECT public.review_partner_profile_secure($1, '${CREATOR_UID}', 'approve') AS r`, [meTplId]);
      assert(rRev.rows[0].r.error === 'TEMPLATE_REVIEW_FORBIDDEN', 'review_partner_profile_secure must block template');

      const rAdmRev = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'approve') AS r`, [meTplId]);
      assert(rAdmRev.rows[0].r.error === 'TEMPLATE_REVIEW_FORBIDDEN', 'admin_review_partner_profile_secure must block template');

      const rLife = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'verify') AS r`, [meTplId]);
      assert(rLife.rows[0].r.error === 'TEMPLATE_LIFECYCLE_FORBIDDEN', 'admin_update_partner_lifecycle_secure must block template');

      const rOpp = await db.query<{ r: any }>(`SELECT public.get_partner_opportunities_secure($1, 'new') AS r`, [meTplId]);
      assert(rOpp.rows[0].r.code === 'TEMPLATE_OPPORTUNITIES_FORBIDDEN', 'get_partner_opportunities_secure must block template');

      const rOpenReq = await db.query<{ r: any }>(
        `SELECT public.check_partner_open_request_eligibility_internal($1, 'ME', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'cultural') AS r`,
        [meTplId]
      );
      assert(rOpenReq.rows[0].r.eligible === false && rOpenReq.rows[0].r.code === 'TEMPLATE_ACCOUNT_BLOCKED', 'Open-request eligibility must block IDEMO-ME template');

      const rSlot = await db.query<{ r: any }>(`SELECT public.reserve_recommendation_slot_secure($1, '30000000-0000-0000-0000-000000000001', 1) AS r`, [meTplId]);
      assert(rSlot.rows[0].r.error === 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN', 'reserve_recommendation_slot_secure must block template');

      const rProp = await db.query<{ r: any }>(
        `SELECT public.submit_partner_recommendation_proposal_secure($1, 'NEW_RECOMMENDATION', '{"title":"Bad","description":"Template proposal forbidden"}'::JSONB) AS r`,
        [meTplId]
      );
      assert(rProp.rows[0].r.error === 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN', 'submit_partner_recommendation_proposal_secure must block template');

      const q = await db.query<{ r: any }>(`SELECT public.fetch_partner_profile_review_queue_secure('all') AS r`);
      assert(q.rows[0].r.success === true && !JSON.stringify(q.rows[0].r).includes(meTplId) && !JSON.stringify(q.rows[0].r).includes(CANONICAL_RS_TEMPLATE_ID), 'Review queue must exclude templates');

      const dir = await db.query<{ r: any }>(`SELECT public.fetch_public_approved_partner_directory_secure() AS r`);
      assert(dir.rows[0].r.success === true && !JSON.stringify(dir.rows[0].r).includes(meTplId) && !JSON.stringify(dir.rows[0].r).includes(CANONICAL_RS_TEMPLATE_ID), 'Public directory must exclude templates');
      assert(!JSON.stringify(dir.rows[0].r).includes(createdMePartnerId), 'Public directory must ALSO exclude Passport-approved but Studio-unverified partner');

      const newPartnerOpenReq = await db.query<{ r: any }>(
        `SELECT public.check_partner_open_request_eligibility_internal($1, 'ME', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'cultural') AS r`,
        [createdMePartnerId]
      );
      assert(newPartnerOpenReq.rows[0].r.eligible === false, 'Unactivated new partner must remain ineligible for commercial routing');

      for (const sig of [
        'public.complete_partner_onboarding_secure(text,text,text,text,text,text,uuid)',
        'public.authenticate_partner_onboarding_login_secure(text,text,text,timestamptz,text,text,text)',
        'public.save_partner_profile_draft_secure(uuid,text,text,text,boolean)',
        'public.submit_partner_profile_secure(uuid)',
        'public.withdraw_partner_profile_secure(uuid,text)',
        'public.admin_review_partner_profile_secure(uuid,text,text,text)',
      ]) {
        const priv = await db.query<{ anon_exec: boolean }>(`SELECT has_function_privilege('anon', $1, 'EXECUTE') AS anon_exec`, [sig]);
        assert(priv.rows[0].anon_exec === false, `anon MUST NOT have EXECUTE on ${sig}`);
      }
    });

    await runTest('P2.1-18', 'Non-destructive emergency-disable SQL executed verbatim disables onboarding globally, invalidates template sessions, and preserves newly registered partner, personal session, RPC-created Passport, country activation, audit & idempotency history', async () => {
      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('RS', TRUE, 'pre-emergency')`);
      await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('ME', TRUE, 'pre-emergency')`);

      await setAuthContext(db, { uid: null, role: 'service_role' });
      const activeTplSess = 'hash_tpl_rs_pre_emergency';
      const newPersonalSess = 'hash_personal_boka_sailing';

      const lTpl = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO', '6482', $1, NOW() + INTERVAL '2 hours', 'src_emg', 'ch_rs', 'RS') AS r`,
        [activeTplSess]
      );
      assert(lTpl.rows[0].r.success === true, 'RS template login pre-emergency must succeed');

      const lPers = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_login('boka sailing', '6194', $1, NOW() + INTERVAL '12 hours', 'src_pers', 'ch_boka') AS r`,
        [newPersonalSess]
      );
      assert(lPers.rows[0].r.success === true && lPers.rows[0].r.partner_id === createdMePartnerId, 'Newly created personal partner login via memorable code must succeed');

      await db.exec(EMERGENCY_DISABLE_SQL);

      const cRows = await db.query<{ code: string; st: string; en: boolean }>(`SELECT code, public_launch_status AS st, partner_onboarding_enabled AS en FROM public.countries WHERE code IN ('RS', 'ME') ORDER BY code`);
      for (const r of cRows.rows) {
        assert(r.en === false && r.st === 'LIVE', `Country ${r.code} must be onboarding-disabled while preserving LIVE status`);
      }

      const tplPost = await db.query<{ r: any }>(`SELECT public.validate_partner_session($1) AS r`, [activeTplSess]);
      assert(tplPost.rows[0].r.valid === false, 'Template session must be revoked by emergency disable');

      const persPost = await db.query<{ r: any }>(`SELECT public.validate_partner_session($1) AS r`, [newPersonalSess]);
      assert(persPost.rows[0].r.valid === true && persPost.rows[0].r.country_code === 'ME', 'Personal session & country ownership must be preserved');

      const existingMePost = await db.query<{ r: any }>(`SELECT public.validate_partner_session($1) AS r`, [existingMeSessionHash]);
      assert(existingMePost.rows[0].r.valid === true, 'Existing individual ME partner session must be preserved');

      const preservedCounts = await db.query<{ ppc: string; idem: string; aud: string }>(`
        SELECT
          (SELECT COUNT(*) FROM public.partner_profile_content WHERE partner_id = $1)::TEXT AS ppc,
          (SELECT COUNT(*) FROM public.partner_onboarding_idempotency WHERE created_partner_id = $1)::TEXT AS idem,
          (SELECT COUNT(*) FROM public.audit_logs WHERE action = 'PARTNER_ONBOARDING_COMPLETED' AND resource_id = $1)::TEXT AS aud
      `, [createdMePartnerId]);
      assert(
        Number(preservedCounts.rows[0].ppc) === 1 &&
        Number(preservedCounts.rows[0].idem) === 1 &&
        Number(preservedCounts.rows[0].aud) === 1,
        `Emergency disable must preserve Passport, idempotency, and audit evidence: ${JSON.stringify(preservedCounts.rows[0])}`
      );
    });

    await runTest('P2.1-19', 'Creator template revocation suspends template, clears hash, disables onboarding, and preserves audit history', async () => {
      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      const rev = await db.query<{ r: any }>(`SELECT public.idemo_creator_revoke_onboarding_template_secure('ME', 'End-of-test revocation') AS r`);
      assert(rev.rows[0].r.success === true && rev.rows[0].r.status === 'suspended' && rev.rows[0].r.partner_onboarding_enabled === false, 'Revocation must succeed');

      const row = await db.query<{ status: string; hash: string | null }>(`SELECT status::TEXT AS status, passport_pin_hash AS hash FROM public.partners WHERE id = $1`, [meTplId]);
      assert(row.rows[0].status === 'suspended' && row.rows[0].hash === null, 'Revoked template must be suspended with NULL hash');
    });

    let createdRsPartnerId = '';

    await runTest('P2.1-20', 'Independent second registration retry, PLANNED/SUSPENDED rejections, and explicit Studio lifecycle activation preserve country ownership', async () => {
      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      const esProv = await db.query<{ r: any }>(`SELECT public.idemo_creator_provision_onboarding_template_secure('ES', 'IDEMO-ES', '8429', 'planned test') AS r`);
      assert(esProv.rows[0].r.success === false && esProv.rows[0].r.error === 'COUNTRY_NOT_ELIGIBLE', 'PLANNED country must reject template provisioning');

      await db.query(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('RS', TRUE, 'independent retry test')`);
      await setAuthContext(db, { uid: null, role: 'service_role' });

      const sRsIndep = 'hash_tpl_rs_indep_02';
      const lRs = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO', '6482', $1, NOW() + INTERVAL '2 hours', 'src_indep', 'ch_rs', 'RS') AS r`,
        [sRsIndep]
      );
      assert(lRs.rows[0].r.success === true, 'RS template login must succeed after re-enable');

      const regRs = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '6482', '3951', '3951', 'Kafana Zora', 'RS', 'ffffffff-ffff-4fff-8fff-ffffffffffff') AS r`,
        [sRsIndep]
      );
      assert(
        regRs.rows[0].r.success === true &&
        regRs.rows[0].r.public_code === 'KAFANA ZORA' &&
        regRs.rows[0].r.country_code === 'RS',
        `Independent RS registration failed: ${JSON.stringify(regRs.rows[0].r)}`
      );
      createdRsPartnerId = regRs.rows[0].r.partner_id;

      await setAuthContext(db, { uid: COUNTRY_ADMIN_ME_UID, role: 'authenticated' });
      const v1 = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'verify', 'Verified ME partner') AS r`, [createdMePartnerId]);
      const v2 = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'activate', 'Activated ME partner') AS r`, [createdMePartnerId]);
      const v3 = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'enable_routing', 'Routing ME partner') AS r`, [createdMePartnerId]);
      assert(v1.rows[0].r.success === true && v2.rows[0].r.success === true && v3.rows[0].r.success === true && v3.rows[0].r.concierge_routing_eligible === true, 'Explicit Studio lifecycle progression must succeed');

      const finalCc = await db.query<{ cc: string }>(`SELECT country_code AS cc FROM public.partners WHERE id = $1`, [createdMePartnerId]);
      assert(finalCc.rows[0].cc === 'ME', 'Country ownership must remain ME after Studio lifecycle progression');

      await db.exec(EMERGENCY_DISABLE_SQL);
    });

    // =========================================================================
    // STAGE P2.1-C DEDICATED REGRESSION & HARDENING TESTS (SCENARIOS A – P)
    // =========================================================================

    // Re-provision ME template and register a fresh ME partner for clean P2.1-C scenarios
    let freshMePartnerId = '';
    const freshMeTplSess = 'hash_tpl_me_p21c_fresh';
    const freshMeIdemKey = '11111111-2222-4333-8444-555555555555';

    await runTest('P2.1-C01', '[Scenario A] Newly registered active unverified partner completes full Passport lifecycle via REAL production RPCs without gaining commercial/routing/public-directory status', async () => {
      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated' });
      const reprov = await db.query<{ r: any }>(`SELECT public.idemo_creator_provision_onboarding_template_secure('ME', 'IDEMO-ME', '7614', 'P2.1-C test') AS r`);
      assert(reprov.rows[0].r.success === true, `Re-provision ME template failed: ${JSON.stringify(reprov.rows[0].r)}`);
      const reen = await db.query<{ r: any }>(`SELECT public.idemo_creator_set_country_partner_onboarding_secure('ME', TRUE, 'P2.1-C enable') AS r`);
      assert(reen.rows[0].r.success === true, 'Enable ME onboarding failed');

      await setAuthContext(db, { uid: null, role: 'service_role' });
      const tplLogin = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ME', '7614', $1, NOW() + INTERVAL '2 hours', 'src_c01', 'ch_c01', 'ME') AS r`,
        [freshMeTplSess]
      );
      assert(tplLogin.rows[0].r.success === true, 'Fresh ME template login failed');

      const reg = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '7614', '5382', '5382', 'Budva Yacht', 'ME', $2) AS r`,
        [freshMeTplSess, freshMeIdemKey]
      );
      assert(reg.rows[0].r.success === true && reg.rows[0].r.country_code === 'ME', `Fresh ME onboarding failed: ${JSON.stringify(reg.rows[0].r)}`);
      freshMePartnerId = reg.rows[0].r.partner_id;

      // 1. Personal login succeeds
      const login = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_login('budva yacht', '5382', 'hash_pers_budva_01', NOW() + INTERVAL '12 hours', 'src_budva', 'ch_budva') AS r`
      );
      assert(login.rows[0].r.success === true && login.rows[0].r.partner_id === freshMePartnerId, 'Unverified active partner must log in via authenticate_partner_login');

      // 2. Upload authorization succeeds via real production RPC
      const photoPath1 = `drafts/${freshMePartnerId}/photo-1.jpg`;
      const uploadAuth = await db.query<{ r: any }>(
        `SELECT public.issue_partner_profile_upload_authorization_secure($1, $2, 'image/jpeg', 2097152, 900) AS r`,
        [freshMePartnerId, photoPath1]
      );
      assert(uploadAuth.rows[0].r.success === true, `Upload authorization failed for unverified partner: ${JSON.stringify(uploadAuth.rows[0].r)}`);

      // 3. Save Passport draft with authorization succeeds via real production RPC
      const saveDraft = await db.query<{ r: any }>(
        `SELECT public.save_partner_profile_draft_with_authorization_secure($1, 'Coastal Adriatic private sailing specialist in Montenegro.', $2, 'image/jpeg', TRUE, '+38267111222', 'budva@example.test') AS r`,
        [freshMePartnerId, photoPath1]
      );
      assert(saveDraft.rows[0].r.success === true, `Save draft with authorization failed: ${JSON.stringify(saveDraft.rows[0].r)}`);

      // 4. Submit Passport for review succeeds via real production RPC
      const submit1 = await db.query<{ r: any }>(`SELECT public.submit_partner_profile_secure($1) AS r`, [freshMePartnerId]);
      assert(submit1.rows[0].r.success === true && submit1.rows[0].r.status === 'submitted', `Submit failed: ${JSON.stringify(submit1.rows[0].r)}`);
      const rev1 = await db.query<{ st: string }>(`SELECT review_status::TEXT AS st FROM public.partner_profile_content WHERE partner_id = $1`, [freshMePartnerId]);
      assert(rev1.rows[0].st === 'pending_review', `Expected DB review_status pending_review, got ${rev1.rows[0].st}`);

      // 5. Withdraw Passport succeeds via real production RPC (v2)
      const withdraw = await db.query<{ r: any }>(`SELECT public.withdraw_partner_profile_v2_secure($1, 'all') AS r`, [freshMePartnerId]);
      assert(withdraw.rows[0].r.success === true && withdraw.rows[0].r.status === 'withdrawn', `Withdraw failed: ${JSON.stringify(withdraw.rows[0].r)}`);

      // 6. Re-save & resubmit succeeds via real production RPCs
      const resave = await db.query<{ r: any }>(
        `SELECT public.save_partner_profile_draft_with_authorization_secure($1, 'Updated coastal Adriatic private sailing specialist in Montenegro.', NULL, NULL, FALSE, '+38267111222', 'budva@example.test') AS r`,
        [freshMePartnerId]
      );
      assert(resave.rows[0].r.success === true, `Re-save failed: ${JSON.stringify(resave.rows[0].r)}`);

      const submit2 = await db.query<{ r: any }>(`SELECT public.submit_partner_profile_secure($1) AS r`, [freshMePartnerId]);
      assert(submit2.rows[0].r.success === true && submit2.rows[0].r.status === 'submitted', `Resubmit failed: ${JSON.stringify(submit2.rows[0].r)}`);
      const rev2 = await db.query<{ st: string }>(`SELECT review_status::TEXT AS st FROM public.partner_profile_content WHERE partner_id = $1`, [freshMePartnerId]);
      assert(rev2.rows[0].st === 'pending_review', `Expected DB review_status pending_review after resubmit, got ${rev2.rows[0].st}`);

      // 7. Authorized ME Studio operator approves Passport -> Passport is 'approved', yet partner remains UNVERIFIED & non-commercial!
      await setAuthContext(db, { uid: EDITORIAL_LEAD_ME_UID, role: 'authenticated' });
      const approve = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'approve', 'Editorial check passed') AS r`, [freshMePartnerId]);
      assert(approve.rows[0].r.success === true && approve.rows[0].r.status === 'approved', `ME Editorial Lead Passport approval failed: ${JSON.stringify(approve.rows[0].r)}`);

      const stateAfterPassportApproval = await db.query<any>(`
        SELECT status::TEXT AS status, studio_verification_status, concierge_routing_eligible,
               is_open_for_inquiries, can_publish_privileges, can_publish_private_escapes
        FROM public.partners WHERE id = $1
      `, [freshMePartnerId]);
      const st = stateAfterPassportApproval.rows[0];
      assert(
        st.status === 'active' &&
        st.studio_verification_status === 'unverified' &&
        st.concierge_routing_eligible === false &&
        st.is_open_for_inquiries === false &&
        st.can_publish_privileges === false &&
        st.can_publish_private_escapes === false,
        `Passport approval must NEVER grant commercial/verification/routing flags: ${JSON.stringify(st)}`
      );
    });

    await runTest('P2.1-C02', '[Scenario B] Active unverified individual partner (even with approved Passport) is DENIED across ALL commercial, slot, proposal, opportunity, public-directory, privileges, and Private Escapes paths', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });

      const rSlot = await db.query<{ r: any }>(`SELECT public.reserve_recommendation_slot_secure($1, '30000000-0000-0000-0000-000000000002', 1) AS r`, [freshMePartnerId]);
      assert(rSlot.rows[0].r.success === false && rSlot.rows[0].r.error === 'STUDIO_VERIFICATION_REQUIRED', `Expected STUDIO_VERIFICATION_REQUIRED on slot reservation, got ${JSON.stringify(rSlot.rows[0].r)}`);

      const rProp = await db.query<{ r: any }>(
        `SELECT public.submit_partner_recommendation_proposal_secure($1, 'NEW_RECOMMENDATION', '{"title":"Bay Sunset Sail","description":"Private sunset sail around Boka Bay with local skipper."}'::JSONB) AS r`,
        [freshMePartnerId]
      );
      assert(rProp.rows[0].r.success === false && rProp.rows[0].r.error === 'STUDIO_VERIFICATION_REQUIRED', `Expected STUDIO_VERIFICATION_REQUIRED on proposal submission, got ${JSON.stringify(rProp.rows[0].r)}`);

      const rOpp = await db.query<{ r: any }>(`SELECT public.get_partner_opportunities_secure($1, 'new') AS r`, [freshMePartnerId]);
      assert(rOpp.rows[0].r.success === false && rOpp.rows[0].r.code === 'STUDIO_VERIFICATION_REQUIRED', `Expected STUDIO_VERIFICATION_REQUIRED on opportunities, got ${JSON.stringify(rOpp.rows[0].r)}`);

      const rOpen = await db.query<{ r: any }>(
        `SELECT public.check_partner_open_request_eligibility_internal($1, 'ME', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'cultural') AS r`,
        [freshMePartnerId]
      );
      assert(rOpen.rows[0].r.eligible === false, `Expected ineligible for open request: ${JSON.stringify(rOpen.rows[0].r)}`);

      const rDir = await db.query<{ r: any }>(`SELECT public.fetch_public_approved_partner_directory_secure() AS r`);
      assert(!JSON.stringify(rDir.rows[0].r).includes(freshMePartnerId), 'Unverified partner with approved Passport must NEVER appear in public approved directory');

      let privBlocked = false;
      try {
        await db.exec(`INSERT INTO public.partner_privileges (partner_id, title) VALUES ('${freshMePartnerId}', 'Unverified Privilege');`);
      } catch (e) {
        privBlocked = String(e).includes('STUDIO_VERIFICATION_REQUIRED');
      }
      assert(privBlocked, 'Unverified partner must be blocked from inserting into partner_privileges');

      let escBlocked = false;
      try {
        await db.exec(`INSERT INTO public.private_escape_offers (partner_id, public_code) VALUES ('${freshMePartnerId}', 'PE-UNVERIF-1');`);
      } catch (e) {
        escBlocked = String(e).includes('STUDIO_VERIFICATION_REQUIRED');
      }
      assert(escBlocked, 'Unverified partner must be blocked from inserting into private_escape_offers');
    });

    await runTest('P2.1-C03', '[Scenario C] Verified & activated partner ALLOWED on commercial paths; suspended individual partner DENIED on Passport, login, slots, proposals, opportunities, directory & new commercial rows (while Studio can still archive existing rows)', async () => {
      // 1. Explicit ME Studio verify -> activate -> enable_routing
      await setAuthContext(db, { uid: PARTNER_MANAGER_ME_UID, role: 'authenticated' });
      const v1 = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'verify', 'Verified by ME PM') AS r`, [freshMePartnerId]);
      const v2 = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'activate', 'Activated by ME PM') AS r`, [freshMePartnerId]);
      const v3 = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'enable_routing', 'Routing enabled') AS r`, [freshMePartnerId]);
      assert(v1.rows[0].r.success && v2.rows[0].r.success && v3.rows[0].r.success, 'ME Partner Manager lifecycle activation must succeed');

      // 2. Verified & routing-eligible partner now ALLOWED on commercial RPCs & appears in public directory
      await setAuthContext(db, { uid: null, role: 'service_role' });
      const okSlot = await db.query<{ r: any }>(`SELECT public.reserve_recommendation_slot_secure($1, '30000000-0000-0000-0000-000000000002', 1) AS r`, [freshMePartnerId]);
      assert(okSlot.rows[0].r.success === true, `Verified partner slot reservation failed: ${JSON.stringify(okSlot.rows[0].r)}`);

      const okProp = await db.query<{ r: any }>(
        `SELECT public.submit_partner_recommendation_proposal_secure($1, 'NEW_RECOMMENDATION', '{"title":"Bay Sunset Sail","description":"Private sunset sail around Boka Bay with local skipper."}'::JSONB) AS r`,
        [freshMePartnerId]
      );
      assert(okProp.rows[0].r.success === true, `Verified partner proposal submission failed: ${JSON.stringify(okProp.rows[0].r)}`);

      const okOpp = await db.query<{ r: any }>(`SELECT public.get_partner_opportunities_secure($1, 'new') AS r`, [freshMePartnerId]);
      assert(okOpp.rows[0].r.success === true, `Verified routing-eligible partner opportunities failed: ${JSON.stringify(okOpp.rows[0].r)}`);

      const okDir = await db.query<{ r: any }>(`SELECT public.fetch_public_approved_partner_directory_secure() AS r`);
      assert(JSON.stringify(okDir.rows[0].r).includes(freshMePartnerId), 'Verified active partner with approved Passport must appear in public directory');

      // Privileges & Private Escapes require BOTH verification AND explicit Studio entitlement flag
      let noFlagPriv = false;
      try {
        await db.exec(`INSERT INTO public.partner_privileges (partner_id, title) VALUES ('${freshMePartnerId}', 'No Flag Privilege');`);
      } catch (e) {
        noFlagPriv = String(e).includes('PRIVILEGES_ENTITLEMENT_REQUIRED');
      }
      assert(noFlagPriv, 'Verified partner without can_publish_privileges must be blocked');

      await db.exec(`UPDATE public.partners SET can_publish_privileges = TRUE, can_publish_private_escapes = TRUE WHERE id = '${freshMePartnerId}';`);
      await db.exec(`INSERT INTO public.partner_privileges (id, partner_id, title, status) VALUES ('70000000-0000-0000-0000-000000000001', '${freshMePartnerId}', 'Verified Privilege', 'active');`);
      await db.exec(`INSERT INTO public.private_escape_offers (id, partner_id, public_code, status) VALUES ('70000000-0000-0000-0000-000000000002', '${freshMePartnerId}', 'PE-VERIF-1', 'active');`);

      // 3. Suspend partner via ME Country Super Admin
      await setAuthContext(db, { uid: COUNTRY_ADMIN_ME_UID, role: 'authenticated' });
      const susp = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'suspend', 'Suspended for compliance check') AS r`, [freshMePartnerId]);
      assert(susp.rows[0].r.success === true && susp.rows[0].r.partner_status === 'suspended', 'Suspend lifecycle action must succeed');

      // 4. Suspended individual partner DENIED on ALL Passport RPCs, login, slots, proposals, opportunities, public directory & new commercial rows
      await setAuthContext(db, { uid: null, role: 'service_role' });
      const sLogin = await db.query<{ r: any }>(`SELECT public.authenticate_partner_login('budva yacht', '5382', 'h_susp_login', NOW() + INTERVAL '1 hour', 's_susp', 'c_susp') AS r`);
      assert(sLogin.rows[0].r.success === false && sLogin.rows[0].r.error_code === 'INVALID_CREDENTIALS', 'Suspended partner must be denied login');

      const sDraft = await db.query<{ r: any }>(`SELECT public.save_partner_profile_draft_secure($1, 'blocked', NULL, NULL, FALSE) AS r`, [freshMePartnerId]);
      assert(sDraft.rows[0].r.success === false && sDraft.rows[0].r.error === 'PARTNER_NOT_ACTIVE', 'Suspended partner denied save_partner_profile_draft_secure');

      const sDraftAuth = await db.query<{ r: any }>(`SELECT public.save_partner_profile_draft_with_authorization_secure($1, 'blocked', NULL, NULL, FALSE, NULL, NULL) AS r`, [freshMePartnerId]);
      assert(sDraftAuth.rows[0].r.success === false && sDraftAuth.rows[0].r.error === 'PARTNER_NOT_ACTIVE', 'Suspended partner denied save_partner_profile_draft_with_authorization_secure');

      const sUpload = await db.query<{ r: any }>(`SELECT public.issue_partner_profile_upload_authorization_secure($1, 'drafts/susp.jpg', 'image/jpeg') AS r`, [freshMePartnerId]);
      assert(sUpload.rows[0].r.success === false && sUpload.rows[0].r.error === 'PARTNER_NOT_ACTIVE', 'Suspended partner denied issue_partner_profile_upload_authorization_secure');

      const sSub = await db.query<{ r: any }>(`SELECT public.submit_partner_profile_secure($1) AS r`, [freshMePartnerId]);
      assert(sSub.rows[0].r.success === false && sSub.rows[0].r.error === 'PARTNER_NOT_ACTIVE', 'Suspended partner denied submit_partner_profile_secure');

      const sW1 = await db.query<{ r: any }>(`SELECT public.withdraw_partner_profile_secure($1, 'all') AS r`, [freshMePartnerId]);
      assert(sW1.rows[0].r.success === false && sW1.rows[0].r.error === 'PARTNER_NOT_ACTIVE', 'Suspended partner denied withdraw_partner_profile_secure');

      const sW2 = await db.query<{ r: any }>(`SELECT public.withdraw_partner_profile_v2_secure($1, 'all') AS r`, [freshMePartnerId]);
      assert(sW2.rows[0].r.success === false && sW2.rows[0].r.error === 'PARTNER_NOT_ACTIVE', 'Suspended partner denied withdraw_partner_profile_v2_secure');

      const sSlot = await db.query<{ r: any }>(`SELECT public.reserve_recommendation_slot_secure($1, '30000000-0000-0000-0000-000000000001', 2) AS r`, [freshMePartnerId]);
      assert(sSlot.rows[0].r.success === false && sSlot.rows[0].r.error === 'PARTNER_NOT_ACTIVE', 'Suspended partner denied slot reservation');

      const sProp = await db.query<{ r: any }>(`SELECT public.submit_partner_recommendation_proposal_secure($1, 'NEW_RECOMMENDATION', '{"title":"Susp","description":"Suspended partner proposal blocked"}'::JSONB) AS r`, [freshMePartnerId]);
      assert(sProp.rows[0].r.success === false && sProp.rows[0].r.error === 'PARTNER_NOT_ELIGIBLE', 'Suspended partner denied proposal submission');

      const sOpp = await db.query<{ r: any }>(`SELECT public.get_partner_opportunities_secure($1, 'new') AS r`, [freshMePartnerId]);
      assert(sOpp.rows[0].r.success === false && sOpp.rows[0].r.code === 'PARTNER_NOT_ACTIVE', 'Suspended partner denied opportunities');

      const sDir = await db.query<{ r: any }>(`SELECT public.fetch_public_approved_partner_directory_secure() AS r`);
      assert(!JSON.stringify(sDir.rows[0].r).includes(freshMePartnerId), 'Suspended partner excluded from public directory');

      let suspNewPriv = false;
      try {
        await db.exec(`INSERT INTO public.partner_privileges (partner_id, title) VALUES ('${freshMePartnerId}', 'New While Suspended');`);
      } catch (e) {
        suspNewPriv = String(e).includes('PARTNER_NOT_ACTIVE');
      }
      assert(suspNewPriv, 'Suspended partner blocked from inserting new privilege');

      // Studio CAN still archive/suspend existing commercial rows of the suspended partner!
      await db.exec(`UPDATE public.partner_privileges SET status = 'suspended' WHERE id = '70000000-0000-0000-0000-000000000001';`);
      await db.exec(`UPDATE public.private_escape_offers SET status = 'archived' WHERE id = '70000000-0000-0000-0000-000000000002';`);
    });

    await runTest('P2.1-C04', '[Scenario D — Review] Studio country-authority matrix enforced strictly on admin_review_partner_profile_secure (zero cross-country, zero curator write, zero JWT bypass)', async () => {
      // Prepare RS partner Passport in pending_review so we can test cross-country boundaries both ways
      await setAuthContext(db, { uid: null, role: 'service_role' });
      const rsDr = await db.query<{ r: any }>(
        `SELECT public.save_partner_profile_draft_with_authorization_secure($1, 'Traditional Belgrade tavern experience.', NULL, NULL, FALSE, '+38160111222', 'zora@example.test') AS r`,
        [createdRsPartnerId]
      );
      assert(rsDr.rows[0].r.success === true, 'RS partner draft save failed');
      const rsSub = await db.query<{ r: any }>(`SELECT public.submit_partner_profile_secure($1) AS r`, [createdRsPartnerId]);
      assert(rsSub.rows[0].r.success === true, 'RS partner submit failed');

      // Denied actors on ME partner review (createdMePartnerId)
      const deniedOnMe: Array<{ label: string; uid: string | null; role: string; jwtRole?: string; expectedErr: string }> = [
        { label: 'Unauthenticated', uid: null, role: 'authenticated', expectedErr: 'UNAUTHORIZED' },
        { label: 'Foreign RS country_super_admin', uid: COUNTRY_ADMIN_RS_UID, role: 'authenticated', expectedErr: 'FORBIDDEN' },
        { label: 'ME curator (read-only)', uid: CURATOR_ME_UID, role: 'authenticated', expectedErr: 'FORBIDDEN' },
        { label: 'ME translator', uid: TRANSLATOR_ME_UID, role: 'authenticated', expectedErr: 'FORBIDDEN' },
        { label: 'ME release_manager', uid: RELEASE_MANAGER_ME_UID, role: 'authenticated', expectedErr: 'FORBIDDEN' },
        { label: 'Revoked ME admin', uid: REVOKED_ADMIN_ME_UID, role: 'authenticated', expectedErr: 'FORBIDDEN' },
        { label: 'Banned ME admin', uid: BANNED_ADMIN_ME_UID, role: 'authenticated', expectedErr: 'FORBIDDEN' },
        { label: 'Unconfirmed ME admin', uid: UNCONFIRMED_ADMIN_ME_UID, role: 'authenticated', expectedErr: 'FORBIDDEN' },
        { label: 'JWT spoof super_admin', uid: JWT_SPOOF_USER_UID, role: 'authenticated', jwtRole: 'super_admin', expectedErr: 'FORBIDDEN' },
        { label: 'JWT spoof editorial_lead', uid: JWT_SPOOF_USER_UID, role: 'authenticated', jwtRole: 'editorial_lead', expectedErr: 'FORBIDDEN' },
      ];

      for (const actor of deniedOnMe) {
        await setAuthContext(db, { uid: actor.uid, role: actor.role, appMetadataRole: actor.jwtRole });
        const r = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'request_changes', 'Attempt') AS r`, [createdMePartnerId]);
        assert(r.rows[0].r.success === false && r.rows[0].r.error === actor.expectedErr, `${actor.label} should get ${actor.expectedErr} on ME review, got ${JSON.stringify(r.rows[0].r)}`);
      }

      // ME country_super_admin, editorial_lead, partner_manager DENIED on RS partner
      for (const meUid of [COUNTRY_ADMIN_ME_UID, EDITORIAL_LEAD_ME_UID, PARTNER_MANAGER_ME_UID]) {
        await setAuthContext(db, { uid: meUid, role: 'authenticated' });
        const r = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'approve', 'Cross-country') AS r`, [createdRsPartnerId]);
        assert(r.rows[0].r.success === false && r.rows[0].r.error === 'FORBIDDEN', `ME actor ${meUid} MUST be denied on RS partner review`);
      }

      // Allowed actors on ME partner review: ME country_super_admin, editorial_lead, partner_manager, Global Super Admin, Global Creator
      for (const okUid of [COUNTRY_ADMIN_ME_UID, EDITORIAL_LEAD_ME_UID, PARTNER_MANAGER_ME_UID, SUPER_ADMIN_UID, CREATOR_UID]) {
        await setAuthContext(db, { uid: okUid, role: 'authenticated' });
        const r = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'request_changes', 'Authorized check') AS r`, [createdMePartnerId]);
        assert(r.rows[0].r.success === true, `Authorized actor ${okUid} failed ME review: ${JSON.stringify(r.rows[0].r)}`);
      }

      // Restore createdMePartnerId back to approved & approve RS partner via RS country_super_admin
      await setAuthContext(db, { uid: COUNTRY_ADMIN_ME_UID, role: 'authenticated' });
      const restoreMe = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'approve', 'Restore ME approved') AS r`, [createdMePartnerId]);
      assert(restoreMe.rows[0].r.success === true, 'Restore ME approved failed');

      await setAuthContext(db, { uid: COUNTRY_ADMIN_RS_UID, role: 'authenticated' });
      const approveRs = await db.query<{ r: any }>(`SELECT public.admin_review_partner_profile_secure($1, 'approve', 'RS admin approved') AS r`, [createdRsPartnerId]);
      assert(approveRs.rows[0].r.success === true && approveRs.rows[0].r.partner_country_code === 'RS', 'RS country_super_admin must approve RS partner');
    });

    await runTest('P2.1-C05', '[Scenario D — Lifecycle] Studio country-authority matrix enforced strictly on admin_update_partner_lifecycle_secure with DB-derived audit actor_role', async () => {
      const deniedLifecycle: Array<{ label: string; uid: string | null; jwtRole?: string; expectedErr: string }> = [
        { label: 'Unauthenticated', uid: null, expectedErr: 'UNAUTHORIZED' },
        { label: 'Foreign RS country_super_admin', uid: COUNTRY_ADMIN_RS_UID, expectedErr: 'FORBIDDEN' },
        { label: 'ME curator', uid: CURATOR_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'ME translator', uid: TRANSLATOR_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'ME release_manager', uid: RELEASE_MANAGER_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'Revoked ME admin', uid: REVOKED_ADMIN_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'Banned ME admin', uid: BANNED_ADMIN_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'Unconfirmed ME admin', uid: UNCONFIRMED_ADMIN_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'JWT spoof super_admin', uid: JWT_SPOOF_USER_UID, jwtRole: 'super_admin', expectedErr: 'FORBIDDEN' },
        { label: 'JWT spoof admin', uid: JWT_SPOOF_USER_UID, jwtRole: 'admin', expectedErr: 'FORBIDDEN' },
      ];

      for (const actor of deniedLifecycle) {
        await setAuthContext(db, { uid: actor.uid, role: 'authenticated', appMetadataRole: actor.jwtRole });
        const r = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'verify', 'Attempt') AS r`, [createdMePartnerId]);
        assert(r.rows[0].r.success === false && r.rows[0].r.error === actor.expectedErr, `${actor.label} should get ${actor.expectedErr} on ME lifecycle, got ${JSON.stringify(r.rows[0].r)}`);
      }

      // Allowed actors on ME lifecycle + verify DB-derived audit actor_role (NOT spoofed JWT)
      await setAuthContext(db, { uid: EDITORIAL_LEAD_ME_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
      const rEd = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'save_profile', 'Note', '{"editorialTag":"coastal"}'::JSONB) AS r`, [createdMePartnerId]);
      assert(rEd.rows[0].r.success === true, 'ME editorial_lead must succeed on ME lifecycle');
      const audEd = await db.query<{ actor_role: string }>(`
        SELECT actor_role FROM public.audit_logs
        WHERE actor_auth_user_id = $1 AND action = 'PARTNER_LIFECYCLE_SAVE_PROFILE'
        ORDER BY created_at DESC LIMIT 1
      `, [EDITORIAL_LEAD_ME_UID]);
      assert(audEd.rows[0].actor_role === 'editorial_lead', `Audit actor_role must be DB-derived 'editorial_lead' (not spoofed JWT), got ${audEd.rows[0].actor_role}`);

      await setAuthContext(db, { uid: SUPER_ADMIN_UID, role: 'authenticated' });
      const rSa = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'verify', 'Global SA verify RS') AS r`, [createdRsPartnerId]);
      assert(rSa.rows[0].r.success === true, 'DB-verified Global Super Admin must succeed globally');

      await setAuthContext(db, { uid: CREATOR_UID, role: 'authenticated' });
      const rCr = await db.query<{ r: any }>(`SELECT public.admin_update_partner_lifecycle_secure($1, 'activate', 'Creator activate RS') AS r`, [createdRsPartnerId]);
      assert(rCr.rows[0].r.success === true, 'Global Creator must succeed globally');
    });

    await runTest('P2.1-C06', '[Scenario D — Queue] fetch_partner_profile_review_queue_secure filters rows strictly by caller assigned countries, allows read-only curator, and blocks unauthorized/spoofed callers', async () => {
      // Denied actors on review queue
      for (const actor of [
        { label: 'Unauthenticated', uid: null, expectedErr: 'UNAUTHORIZED' },
        { label: 'ME translator', uid: TRANSLATOR_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'ME release_manager', uid: RELEASE_MANAGER_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'Revoked ME admin', uid: REVOKED_ADMIN_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'Banned ME admin', uid: BANNED_ADMIN_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'Unconfirmed ME admin', uid: UNCONFIRMED_ADMIN_ME_UID, expectedErr: 'FORBIDDEN' },
        { label: 'JWT spoof super_admin', uid: JWT_SPOOF_USER_UID, jwtRole: 'super_admin', expectedErr: 'FORBIDDEN' },
        { label: 'JWT spoof curator', uid: JWT_SPOOF_USER_UID, jwtRole: 'curator', expectedErr: 'FORBIDDEN' },
      ]) {
        await setAuthContext(db, { uid: actor.uid, role: 'authenticated', appMetadataRole: actor.jwtRole });
        const q = await db.query<{ r: any }>(`SELECT public.fetch_partner_profile_review_queue_secure('all') AS r`);
        assert(q.rows[0].r.success === false && q.rows[0].r.error === actor.expectedErr, `${actor.label} should get ${actor.expectedErr} on review queue, got ${JSON.stringify(q.rows[0].r)}`);
      }

      // RS country_super_admin sees RS partner ONLY (ZERO ME rows!)
      await setAuthContext(db, { uid: COUNTRY_ADMIN_RS_UID, role: 'authenticated' });
      const qRs = await db.query<{ r: any }>(`SELECT public.fetch_partner_profile_review_queue_secure('all') AS r`);
      assert(qRs.rows[0].r.success === true, 'RS admin queue failed');
      const rsProfiles: any[] = qRs.rows[0].r.profiles;
      assert(rsProfiles.some((p) => p.partner_id === createdRsPartnerId), 'RS admin must see RS partner');
      assert(rsProfiles.every((p) => p.country_code === 'RS'), `RS admin MUST NEVER see foreign-country Passports: ${JSON.stringify(rsProfiles.map((p) => p.country_code))}`);

      // ME country_super_admin, editorial_lead, partner_manager, AND read-only curator see ME partners ONLY (ZERO RS rows!)
      for (const meUid of [COUNTRY_ADMIN_ME_UID, EDITORIAL_LEAD_ME_UID, PARTNER_MANAGER_ME_UID, CURATOR_ME_UID]) {
        await setAuthContext(db, { uid: meUid, role: 'authenticated' });
        const qMe = await db.query<{ r: any }>(`SELECT public.fetch_partner_profile_review_queue_secure('all') AS r`);
        assert(qMe.rows[0].r.success === true, `ME actor ${meUid} queue failed`);
        const meProfiles: any[] = qMe.rows[0].r.profiles;
        assert(meProfiles.some((p) => p.partner_id === createdMePartnerId), `ME actor ${meUid} must see ME partner`);
        assert(meProfiles.every((p) => p.country_code === 'ME'), `ME actor ${meUid} MUST NEVER see RS Passports`);
      }

      // Global Creator & DB-verified Global Super Admin see BOTH RS and ME
      for (const globalUid of [CREATOR_UID, SUPER_ADMIN_UID]) {
        await setAuthContext(db, { uid: globalUid, role: 'authenticated' });
        const qGl = await db.query<{ r: any }>(`SELECT public.fetch_partner_profile_review_queue_secure('all') AS r`);
        assert(qGl.rows[0].r.success === true, `Global actor ${globalUid} queue failed`);
        const glIds = new Set((qGl.rows[0].r.profiles as any[]).map((p) => p.partner_id));
        assert(glIds.has(createdRsPartnerId) && glIds.has(createdMePartnerId), `Global actor ${globalUid} must see both RS and ME Passports`);
      }
    });

    await runTest('P2.1-C07', '[Scenario E] Unweakened validate_partner_session + direct 7-arg complete_partner_onboarding_secure recovery contract + forged/consumed session rejections', async () => {
      await setAuthContext(db, { uid: null, role: 'service_role' });

      // 1. validate_partner_session remains strictly FALSE on consumed session freshMeTplSess
      const val = await db.query<{ r: any }>(`SELECT public.validate_partner_session($1) AS r`, [freshMeTplSess]);
      assert(val.rows[0].r.valid === false, 'validate_partner_session must remain strictly unweakened (revoked_at IS NULL)');

      // 2. Direct 7-arg complete_partner_onboarding_secure recovers original registration cleanly
      const rec = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '7614', '5382', '5382', 'Budva Yacht', 'ME', $2) AS r`,
        [freshMeTplSess, freshMeIdemKey]
      );
      assert(
        rec.rows[0].r.success === true &&
        rec.rows[0].r.idempotent_replay === true &&
        rec.rows[0].r.partner_id === freshMePartnerId &&
        rec.rows[0].r.public_code === 'BUDVA YACHT' &&
        rec.rows[0].r.session_handoff === 'authenticate_partner_login',
        `Direct recovery replay failed: ${JSON.stringify(rec.rows[0].r)}`
      );

      // 3. Consumed session + brand new key -> ONBOARDING_SESSION_REVOKED
      const revNewKey = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '7614', '5382', '5382', 'Another Yacht', 'ME', '99999999-8888-4777-8666-555555555555') AS r`,
        [freshMeTplSess]
      );
      assert(revNewKey.rows[0].r.success === false && revNewKey.rows[0].r.error_code === 'ONBOARDING_SESSION_REVOKED', `Expected ONBOARDING_SESSION_REVOKED, got ${JSON.stringify(revNewKey.rows[0].r)}`);

      // 4. Forged/unknown session token_hash -> ONBOARDING_SESSION_INVALID
      const forged = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure('forged_nonexistent_token_hash', '7614', '5382', '5382', 'Budva Yacht', 'ME', $1) AS r`,
        [freshMeIdemKey]
      );
      assert(forged.rows[0].r.success === false && forged.rows[0].r.error_code === 'ONBOARDING_SESSION_INVALID', `Expected ONBOARDING_SESSION_INVALID, got ${JSON.stringify(forged.rows[0].r)}`);
    });

    await runTest('P2.1-C08', '[Scenario F] Different-PIN retry protection (IDEMPOTENCY_PIN_MISMATCH), replay rate limiting (5 failures -> RATE_LIMITED), and post-onboarding PIN change (ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN)', async () => {
      // Register a dedicated ME partner for clean PIN-mismatch + rate-limit + post-change replay tests
      await setAuthContext(db, { uid: null, role: 'service_role' });
      const pinTestSess = 'hash_tpl_me_pin_retry_test';
      const pinTestKey = '22222222-3333-4444-8555-666666666666';

      const lPin = await db.query<{ r: any }>(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ME', '7614', $1, NOW() + INTERVAL '2 hours', 'src_pin_t', 'ch_pin_t', 'ME') AS r`,
        [pinTestSess]
      );
      assert(lPin.rows[0].r.success === true, 'Template login for PIN retry test failed');

      const regPin = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '7614', '4917', '4917', 'Tivat Marina', 'ME', $2) AS r`,
        [pinTestSess, pinTestKey]
      );
      assert(regPin.rows[0].r.success === true, 'Registration for PIN retry test failed');
      const pinTestPartnerId = regPin.rows[0].r.partner_id;
      const hashBefore = await db.query<{ h: string }>(`SELECT passport_pin_hash AS h FROM public.partners WHERE id = $1`, [pinTestPartnerId]);
      const partnerCountBefore = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.partners`);

      // 1. Five retries with DIFFERENT PIN ('9284' instead of '4917') -> all return IDEMPOTENCY_PIN_MISMATCH without mutating hash or creating duplicates
      for (let i = 1; i <= 5; i++) {
        const badPin = await db.query<{ r: any }>(
          `SELECT public.complete_partner_onboarding_secure($1, '7614', '9284', '9284', 'Tivat Marina', 'ME', $2) AS r`,
          [pinTestSess, pinTestKey]
        );
        assert(
          badPin.rows[0].r.success === false && badPin.rows[0].r.error_code === 'IDEMPOTENCY_PIN_MISMATCH',
          `Attempt ${i} expected IDEMPOTENCY_PIN_MISMATCH, got ${JSON.stringify(badPin.rows[0].r)}`
        );
      }

      const hashAfter = await db.query<{ h: string }>(`SELECT passport_pin_hash AS h FROM public.partners WHERE id = $1`, [pinTestPartnerId]);
      const partnerCountAfter = await db.query<{ c: string }>(`SELECT COUNT(*)::TEXT AS c FROM public.partners`);
      assert(hashBefore.rows[0].h === hashAfter.rows[0].h, 'Different-PIN retry MUST NEVER modify partners.passport_pin_hash');
      assert(partnerCountBefore.rows[0].c === partnerCountAfter.rows[0].c, 'Different-PIN retry MUST NEVER create a duplicate partner');

      // 2. 6th attempt (even with original PIN!) is blocked by replay rate limiter -> RATE_LIMITED
      const rateLimited = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '7614', '4917', '4917', 'Tivat Marina', 'ME', $2) AS r`,
        [pinTestSess, pinTestKey]
      );
      assert(rateLimited.rows[0].r.success === false && rateLimited.rows[0].r.error_code === 'RATE_LIMITED', `Expected RATE_LIMITED after 5 failures, got ${JSON.stringify(rateLimited.rows[0].r)}`);

      // 3. Test subsequent credential change on a clean partner (fresh replay window):
      //    After change_partner_pin_secure updates credential_version, replaying old onboarding key returns ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN without disclosing PIN match!
      const pinTestSess2 = 'hash_tpl_me_pin_change_test';
      const pinTestKey2 = '33333333-4444-4555-8666-777777777777';
      await db.query(
        `SELECT public.authenticate_partner_onboarding_login_secure('IDEMO-ME', '7614', $1, NOW() + INTERVAL '2 hours', 'src_pin_t2', 'ch_pin_t2', 'ME')`,
        [pinTestSess2]
      );
      const reg2 = await db.query<{ r: any }>(
        `SELECT public.complete_partner_onboarding_secure($1, '7614', '4918', '4918', 'Herceg Tours', 'ME', $2) AS r`,
        [pinTestSess2, pinTestKey2]
      );
      assert(reg2.rows[0].r.success === true, 'Second PIN-change test registration failed');
      const p2Id = reg2.rows[0].r.partner_id;

      const chPin = await db.query<{ r: any }>(`SELECT public.change_partner_pin_secure($1, '4918', '8371', '8371', NULL) AS r`, [p2Id]);
      assert(chPin.rows[0].r.success === true, 'Individual partner PIN change failed');

      // Both old PIN and new PIN replay must return ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN (zero PIN disclosure!)
      for (const testPin of ['4918', '8371', '9512']) {
        const postChangeReplay = await db.query<{ r: any }>(
          `SELECT public.complete_partner_onboarding_secure($1, '7614', $2, $2, 'Herceg Tours', 'ME', $3) AS r`,
          [pinTestSess2, testPin, pinTestKey2]
        );
        assert(
          postChangeReplay.rows[0].r.success === false &&
          postChangeReplay.rows[0].r.error_code === 'ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN' &&
          postChangeReplay.rows[0].r.session_handoff === 'authenticate_partner_login',
          `Post-PIN-change replay with ${testPin} expected ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN, got ${JSON.stringify(postChangeReplay.rows[0].r)}`
        );
      }
    });

    await runTest('P2.1-C09', '[Scenario G] Legacy 5-arg save_partner_profile_draft_with_authorization_secure & 8-arg complete_partner_onboarding_secure cleanly removed without CASCADE', async () => {
      const legacy5 = await db.query<{ reg: string | null }>(`SELECT to_regprocedure('public.save_partner_profile_draft_with_authorization_secure(uuid,text,text,text,boolean)')::TEXT AS reg`);
      assert(legacy5.rows[0].reg === null, 'Legacy 5-arg save_partner_profile_draft_with_authorization_secure must NOT exist');

      const canonical7Draft = await db.query<{ reg: string | null }>(`SELECT to_regprocedure('public.save_partner_profile_draft_with_authorization_secure(uuid,text,text,text,boolean,text,text)')::TEXT AS reg`);
      assert(canonical7Draft.rows[0].reg !== null, 'Canonical 7-arg save_partner_profile_draft_with_authorization_secure must exist');

      const legacy8 = await db.query<{ reg: string | null }>(`SELECT to_regprocedure('public.complete_partner_onboarding_secure(uuid,text,text,text,text,text,text,uuid)')::TEXT AS reg`);
      assert(legacy8.rows[0].reg === null, 'Legacy 8-arg complete_partner_onboarding_secure must NOT exist');

      const canonical7Onb = await db.query<{ reg: string | null }>(`SELECT to_regprocedure('public.complete_partner_onboarding_secure(text,text,text,text,text,text,uuid)')::TEXT AS reg`);
      assert(canonical7Onb.rows[0].reg !== null, 'Canonical 7-arg complete_partner_onboarding_secure must exist');
    });

    await runTest('P2.1-C10', '[Scenario H] All 4 Creator RPCs enforce least-privilege grants (authenticated ONLY; service_role, anon, PUBLIC revoked)', async () => {
      const creatorSigs = [
        'public.idemo_creator_provision_onboarding_template_secure(text,text,text,text)',
        'public.idemo_creator_set_country_partner_onboarding_secure(text,boolean,text)',
        'public.idemo_creator_rotate_onboarding_template_pin_secure(text,text,text)',
        'public.idemo_creator_revoke_onboarding_template_secure(text,text)',
      ];

      for (const sig of creatorSigs) {
        const res = await db.query<{ auth_ok: boolean; srv_ok: boolean; anon_ok: boolean; pub_ok: boolean }>(`
          SELECT
            has_function_privilege('authenticated', $1, 'EXECUTE') AS auth_ok,
            has_function_privilege('service_role', $1, 'EXECUTE') AS srv_ok,
            has_function_privilege('anon', $1, 'EXECUTE') AS anon_ok,
            EXISTS (
              SELECT 1
              FROM pg_proc p, pg_catalog.aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
              WHERE p.oid = to_regprocedure($1)
                AND a.grantee = 0
                AND a.privilege_type = 'EXECUTE'
            ) AS pub_ok
        `, [sig]);
        const r = res.rows[0];
        assert(
          r.auth_ok === true && r.srv_ok === false && r.anon_ok === false && r.pub_ok === false,
          `Creator RPC ${sig} grant violation: ${JSON.stringify(r)}`
        );
      }
    });

    await runTest('P2.1-C11', '[Scenario I] Exhaustive metadata & privilege audit across all 37 managed functions (25 public RPCs + 1 public trigger + 11 idemo_internal helpers)', async () => {
      const managed = [
        // 25 public RPCs
        ['public', 'authenticate_partner_login', false, false, true],
        ['public', 'authenticate_partner_onboarding_login_secure', false, false, true],
        ['public', 'validate_partner_session', false, false, true],
        ['public', 'complete_partner_onboarding_secure', false, false, true],
        ['public', 'change_partner_pin_secure', false, false, true],
        ['public', 'idemo_creator_provision_onboarding_template_secure', false, true, false],
        ['public', 'idemo_creator_set_country_partner_onboarding_secure', false, true, false],
        ['public', 'idemo_creator_rotate_onboarding_template_pin_secure', false, true, false],
        ['public', 'idemo_creator_revoke_onboarding_template_secure', false, true, false],
        ['public', 'save_partner_profile_draft_secure', false, false, true],
        ['public', 'save_partner_profile_draft_with_authorization_secure', false, false, true],
        ['public', 'issue_partner_profile_upload_authorization_secure', false, false, true],
        ['public', 'submit_partner_profile_secure', false, false, true],
        ['public', 'withdraw_partner_profile_secure', false, false, true],
        ['public', 'withdraw_partner_profile_v2_secure', false, false, true],
        ['public', 'review_partner_profile_secure', false, false, true],
        ['public', 'admin_review_partner_profile_secure', false, true, true],
        ['public', 'fetch_partner_profile_review_queue_secure', false, true, true],
        ['public', 'fetch_public_approved_partner_directory_secure', true, true, true],
        ['public', 'admin_update_partner_lifecycle_secure', false, true, true],
        ['public', 'admin_reset_partner_pin', false, false, true],
        ['public', 'get_partner_opportunities_secure', false, false, true],
        ['public', 'check_partner_open_request_eligibility_internal', false, false, true],
        ['public', 'reserve_recommendation_slot_secure', false, false, true],
        ['public', 'submit_partner_recommendation_proposal_secure', false, false, true],
        // 1 public trigger
        ['public', 'idemo_enforce_creator_country_governance_fields', false, false, false],
        // 11 idemo_internal helpers
        ['idemo_internal', 'is_reserved_partner_code', false, false, false],
        ['idemo_internal', 'expected_country_template_code', false, false, false],
        ['idemo_internal', 'is_partner_onboarding_template', false, false, false],
        ['idemo_internal', 'user_has_studio_country_role', false, false, false],
        ['idemo_internal', 'cascade_suspend_country_onboarding', false, false, false],
        ['idemo_internal', 'revoke_country_onboarding_template_sessions', false, false, false],
        ['idemo_internal', 'protect_partner_country_ownership', false, false, false],
        ['idemo_internal', 'protect_partner_template_classification', false, false, false],
        ['idemo_internal', 'reject_onboarding_template_operational_row', false, false, false],
        ['idemo_internal', 'reject_unverified_partner_commercial_row', false, false, false],
        ['idemo_internal', 'prevent_onboarding_idempotency_mutation', false, false, false],
      ] as const;

      assert(managed.length === 37, `Expected 37 managed functions, got ${managed.length}`);

      for (const [schema, fn, expAnon, expAuth, expSrv] of managed) {
        const rows = await db.query<{
          owner: string;
          secdef: boolean;
          cfg: string[] | null;
          pub_exec: boolean;
          anon_exec: boolean;
          auth_exec: boolean;
          srv_exec: boolean;
        }>(`
          SELECT
            pg_get_userbyid(p.proowner) AS owner,
            p.prosecdef AS secdef,
            p.proconfig AS cfg,
            EXISTS (
              SELECT 1 FROM pg_catalog.aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
              WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'
            ) AS pub_exec,
            has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
            has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
            has_function_privilege('service_role', p.oid, 'EXECUTE') AS srv_exec
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = $1 AND p.proname = $2
        `, [schema, fn]);

        assert(rows.rows.length === 1, `Expected 1 overload for ${schema}.${fn}, found ${rows.rows.length}`);
        const r = rows.rows[0];
        assert(r.owner === 'postgres', `${schema}.${fn} owner must be postgres, got ${r.owner}`);
        assert(r.secdef === true, `${schema}.${fn} must be SECURITY DEFINER`);
        assert(
          (r.cfg ?? []).some((c) => c === 'search_path=' || c === 'search_path=""' || c === "search_path=''"),
          `${schema}.${fn} must have empty search_path, got ${JSON.stringify(r.cfg)}`
        );
        assert(r.pub_exec === false, `${schema}.${fn} must not grant PUBLIC EXECUTE`);
        assert(r.anon_exec === expAnon, `${schema}.${fn} anon EXECUTE mismatch: expected ${expAnon}, got ${r.anon_exec}`);
        assert(r.auth_exec === expAuth, `${schema}.${fn} authenticated EXECUTE mismatch: expected ${expAuth}, got ${r.auth_exec}`);
        assert(r.srv_exec === expSrv, `${schema}.${fn} service_role EXECUTE mismatch: expected ${expSrv}, got ${r.srv_exec}`);
      }
    });

    await runTest('P2.1-C12', '[Scenario J] audit_logs immutability trigger active throughout suite & zero PIN literals stored in audit_logs or partner_onboarding_idempotency', async () => {
      let updBlocked = false;
      try {
        await db.exec(`UPDATE public.audit_logs SET result = 'tampered';`);
      } catch (e) {
        updBlocked = String(e).includes('Audit zapisi su trajni');
      }
      assert(updBlocked, 'audit_logs UPDATE must be blocked by secure_audit_logs_immutability');

      let delBlocked = false;
      try {
        await db.exec(`DELETE FROM public.audit_logs;`);
      } catch (e) {
        delBlocked = String(e).includes('Audit zapisi su trajni');
      }
      assert(delBlocked, 'audit_logs DELETE must be blocked by secure_audit_logs_immutability');

      const allSensitivePins = new Set([
        '7391', '8426', '8427', '8428', '8429', '8431', '8432', '8436',
        '6194', '6482', '3951', '7614', '5382', '4917', '9284', '4918', '8371',
      ]);

      const allAuditRows = await db.query<{ id: string; action: string; safe_metadata: any }>(
        `SELECT id::TEXT AS id, action, safe_metadata FROM public.audit_logs`
      );
      for (const row of allAuditRows.rows) {
        assertNoCredentialLeakInJson(row.safe_metadata, `audit_logs[${row.id}:${row.action}]`, allSensitivePins);
      }

      const allIdemRows = await db.query<{ idempotency_key: string; row_json: any }>(
        `SELECT idempotency_key::TEXT AS idempotency_key, to_jsonb(t) AS row_json FROM public.partner_onboarding_idempotency t`
      );
      for (const row of allIdemRows.rows) {
        assertNoCredentialLeakInJson(row.row_json, `partner_onboarding_idempotency[${row.idempotency_key}]`, allSensitivePins);
      }

      // Leave all countries disabled at end of test
      await db.exec(EMERGENCY_DISABLE_SQL);
    });
  } finally {
    await db.close();
  }

  // Summary
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\nStage P2.1-C Disposable PGlite Verification Summary: ${passed} passed, ${failed} failed (0 skipped; full historical migration chain replay, genuine multi-connection PostgreSQL concurrency & live Supabase Auth/Storage/E2E remain NOT VERIFIED until staging).`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal PGlite verification error:', err);
  process.exit(1);
});
