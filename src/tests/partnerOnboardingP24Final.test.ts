/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — STAGE P2.4 FINAL PARTNER ONBOARDING CORRECTIONS & STAGING READINESS SUITE
 *
 * Governance Version: 1.3 (Authoritative & Binding)
 *
 * Evidence Categories:
 *   1. [REAL PGLITE SQL]
 *      Executes verbatim migrations 20261229010000 + 20261229020000 + 20261229030000
 *      + 20261229040000 + rollbacks/20261229040000 in disposable in-memory PGlite.
 *   2. [HANDLER + REAL PGLITE SQL]
 *      Executes ACTUAL `partner_resolution` (POST /admin/provision-partner) and
 *      ACTUAL `private_escapes` (GET /public, GET /partner/offers) Edge handlers
 *      against PGlite.
 *   3. [CLIENT UNIT & STATIC AUDIT]
 *      Verifies `partnerOnboardingState`, `partnerService.provisionPartnerInStudio`,
 *      and static security/hygiene invariants.
 *   4. [ACTUAL BROWSER EXECUTION — REAL LOCAL CHROMIUM CDP]
 *      Builds isolated temporary bundle in /tmp/idemo_p24_browser_dist pointing
 *      strictly to 127.0.0.1 and drives local headless Chromium via CDP
 *      (--headless --remote-debugging-port=0) to prove zero templateSessionToken
 *      in sessionStorage/localStorage and clean refresh recovery.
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
  PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY,
  readOnboardingAttemptState,
  saveOnboardingAttemptState,
  clearOnboardingAttemptState,
  setInMemoryOnboardingTemplateSession,
  getInMemoryOnboardingTemplateSession,
  clearInMemoryOnboardingTemplateSession,
} from '../lib/partnerOnboardingState';
import { provisionPartnerInStudio } from '../lib/partnerService';

const ROOT = process.cwd();
const originalFetch = globalThis.fetch;

const MIG_P21C = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql'),
  'utf8'
);
const MIG_P22B = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261229020000_stage_p2_2b_commercial_enforcement.sql'),
  'utf8'
);
const MIG_P23_NAMING = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261229030000_universal_partner_template_naming.sql'),
  'utf8'
);
const MIG_P24_PROV = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261229040000_studio_partner_provisioning.sql'),
  'utf8'
);
const MIG_P24_CONTAINMENT = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/rollbacks/20261229040000_studio_partner_provisioning_containment.sql'),
  'utf8'
);

const PR_EDGE_PATH = path.resolve(ROOT, 'supabase/functions/partner_resolution/index.ts');
const PE_EDGE_PATH = path.resolve(ROOT, 'supabase/functions/private_escapes/index.ts');

const envVars: Record<string, string> = {
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_SERVICE_ROLE_KEY: 'local-p24-test-service-role-key',
  SUPABASE_ANON_KEY: 'local-p24-test-anon-key',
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

// ============================================================================
// LOAD REAL EDGE HANDLERS UNDER BUN (MINIMAL DENO URL STUBS ONLY)
// ============================================================================

async function loadRealEdgeHandlers() {
  const bunRuntime = (globalThis as any).Bun;
  assert.ok(bunRuntime && typeof bunRuntime.plugin === 'function', 'Bun plugin API required');
  (globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__ = true;

  bunRuntime.plugin({
    name: 'idemo-deno-url-stub-p24',
    setup(build: any) {
      build.onLoad({ filter: /deno\.land\/std@0\.168\.0\/http\/server\.ts$/, namespace: 'https' }, () => ({
        contents: 'export function serve() {}',
        loader: 'js',
      }));
      build.onLoad({ filter: /esm\.sh\/@supabase\/supabase-js@2\.39\.8$/, namespace: 'https' }, () => ({
        contents: 'export function createClient() { throw new Error("Live Supabase client disabled in local P2.4 test"); }',
        loader: 'js',
      }));
      build.onResolve({ filter: /deno\.land\/std@0\.168\.0\/http\/server\.ts$/ }, () => ({
        path: 'virtual:deno-http-server-p24',
        namespace: 'idemo-stub-p24',
      }));
      build.onLoad({ filter: /^virtual:deno-http-server-p24$/, namespace: 'idemo-stub-p24' }, () => ({
        contents: 'export function serve() {}',
        loader: 'js',
      }));
      build.onResolve({ filter: /esm\.sh\/@supabase\/supabase-js@2\.39\.8$/ }, () => ({
        path: 'virtual:supabase-js-p24',
        namespace: 'idemo-stub-p24',
      }));
      build.onLoad({ filter: /^virtual:supabase-js-p24$/, namespace: 'idemo-stub-p24' }, () => ({
        contents: 'export function createClient() { throw new Error("Live Supabase client disabled in local P2.4 test"); }',
        loader: 'js',
      }));
    },
  });

  const prMod = await import(pathToFileURL(PR_EDGE_PATH).href);
  const peMod = await import(pathToFileURL(PE_EDGE_PATH).href);
  assert.equal(typeof prMod.handlePartnerResolutionRequest, 'function');
  assert.equal(typeof peMod.handlePrivateEscapesRequest, 'function');
  return {
    handlePartnerResolutionRequest: prMod.handlePartnerResolutionRequest as (req: Request, deps?: any) => Promise<Response>,
    handlePrivateEscapesRequest: peMod.handlePrivateEscapesRequest as (req: Request, deps?: any) => Promise<Response>,
  };
}

// ============================================================================
// DISPOSABLE PGLITE BOOTSTRAP (EXACT FULL CHAIN 010000 -> 040000)
// ============================================================================

const CREATOR_UID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_UID = '22222222-2222-4222-8222-222222222222';
const ME_CSA_UID = '33333333-3333-4333-8333-333333333333';
const RS_PM_UID = '44444444-4444-4444-8444-444444444444';
const RS_CURATOR_UID = '55555555-5555-4555-8555-555555555555';
const ORDINARY_UID = '66666666-6666-4666-8666-666666666666';

const CANONICAL_RS_TEMPLATE_ID = 'a0000000-0000-0000-0000-000000000099';
const SYNTHETIC_ME_PIN = '5293';
const SYNTHETIC_TEMP_PIN = '7482';
const SYNTHETIC_NEW_PIN = '9361';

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

async function createP24Database(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    DO $$ BEGIN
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
      email_confirmed_at TIMESTAMPTZ DEFAULT now(),
      deleted_at TIMESTAMPTZ,
      banned_until TIMESTAMPTZ,
      raw_app_meta_data JSONB DEFAULT '{}'::jsonb
    );

    CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
    $$;
    CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'anon');
    $$;
    CREATE OR REPLACE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
    $$;

    CREATE TYPE public.partner_status AS ENUM ('invited', 'active', 'paused', 'suspended', 'closed');
    CREATE TYPE public.partner_profile_review_status AS ENUM ('draft', 'submitted', 'approved', 'rejected', 'changes_requested');
    CREATE TYPE public.inquiry_status AS ENUM ('new', 'matching', 'accepted', 'confirmed', 'completed', 'cancelled', 'needs_assistance', 'expired');
    CREATE TYPE public.candidate_status AS ENUM ('queued', 'offered', 'accepted', 'declined', 'expired', 'withdrawn');
    CREATE TYPE public.match_status AS ENUM ('offered', 'accepted', 'declined', 'expired', 'withdrawn', 'confirmed');
    CREATE TYPE public.moderation_status AS ENUM ('pending', 'approved', 'rejected');
    CREATE TYPE public.qualification_state AS ENUM ('candidate', 'idemo_selected', 'suspended');
    CREATE TYPE public.routing_pool_state AS ENUM ('active', 'suspended', 'retired');
    CREATE TYPE public.requirement_level AS ENUM ('required', 'preferred');

    CREATE TABLE public.countries (
      code VARCHAR(8) PRIMARY KEY,
      slug VARCHAR(64) NOT NULL DEFAULT 'country',
      name_en TEXT NOT NULL,
      name_local TEXT NOT NULL DEFAULT '',
      public_launch_status VARCHAR(24) NOT NULL DEFAULT 'PLANNED',
      is_test_country BOOLEAN NOT NULL DEFAULT FALSE,
      allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE,
      partner_onboarding_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.studio_global_roles (
      auth_user_id UUID PRIMARY KEY REFERENCES auth.users(id),
      global_role TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE public.studio_country_access (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      auth_user_id UUID NOT NULL REFERENCES auth.users(id),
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

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_creator(p_uid UUID) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
      SELECT EXISTS (
        SELECT 1 FROM public.studio_global_roles g
        JOIN auth.users u ON u.id = g.auth_user_id
        WHERE g.auth_user_id = p_uid AND g.global_role = 'creator' AND g.is_active IS TRUE
          AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
          AND (u.banned_until IS NULL OR u.banned_until <= now())
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_super_admin(p_uid UUID) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
      SELECT EXISTS (
        SELECT 1 FROM public.studio_global_roles g
        JOIN auth.users u ON u.id = g.auth_user_id
        WHERE g.auth_user_id = p_uid AND g.global_role IN ('creator', 'super_admin') AND g.is_active IS TRUE
          AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
          AND (u.banned_until IS NULL OR u.banned_until <= now())
      );
    $$;

    CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
    RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER AS $$
    DECLARE
      v_uid UUID := auth.uid();
      v_is_creator BOOLEAN := idemo_internal.user_is_creator(v_uid);
      v_is_super BOOLEAN := idemo_internal.user_is_super_admin(v_uid);
      v_grants JSONB := '[]'::jsonb;
    BEGIN
      IF v_uid IS NULL THEN
        RETURN jsonb_build_object('authenticated', false);
      END IF;
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'country_code', sca.country_code,
        'assigned_role', sca.assigned_role,
        'is_country_super_admin', (sca.assigned_role = 'country_super_admin'),
        'is_test_country', c.is_test_country,
        'public_launch_status', c.public_launch_status,
        'can_activate_country', v_is_creator
      )), '[]'::jsonb)
      INTO v_grants
      FROM public.studio_country_access sca
      JOIN public.countries c ON c.code = sca.country_code
      WHERE sca.auth_user_id = v_uid AND sca.is_active IS TRUE;

      RETURN jsonb_build_object(
        'authenticated', true,
        'user_id', v_uid,
        'is_creator', v_is_creator,
        'is_global_super_admin', v_is_super AND NOT v_is_creator,
        'is_super_admin', v_is_super,
        'global_role', CASE WHEN v_is_creator THEN 'creator' WHEN v_is_super THEN 'super_admin' ELSE NULL END,
        'allowed_countries', v_grants,
        'country_grants', v_grants,
        'countries', v_grants
      );
    END;
    $$;

    CREATE TABLE public.partners (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      public_code TEXT NOT NULL UNIQUE,
      passport_pin_hash TEXT NOT NULL,
      must_change_pin BOOLEAN NOT NULL DEFAULT FALSE,
      status public.partner_status NOT NULL DEFAULT 'active',
      is_open_for_inquiries BOOLEAN NOT NULL DEFAULT FALSE,
      paused_until TIMESTAMPTZ,
      contact_preference TEXT DEFAULT 'WhatsApp',
      pin_changed_at TIMESTAMPTZ,
      pin_reset_at TIMESTAMPTZ,
      credential_version INTEGER NOT NULL DEFAULT 1,
      country_code TEXT NOT NULL REFERENCES public.countries(code),
      is_onboarding_template BOOLEAN NOT NULL DEFAULT FALSE,
      studio_verification_status TEXT DEFAULT 'unverified',
      studio_verification_details TEXT,
      studio_last_verified TEXT,
      concierge_routing_eligible BOOLEAN NOT NULL DEFAULT FALSE,
      studio_lifecycle_stage TEXT,
      can_publish_privileges BOOLEAN NOT NULL DEFAULT FALSE,
      can_publish_private_escapes BOOLEAN NOT NULL DEFAULT FALSE,
      studio_profile_overrides JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.partner_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      token_hash TEXT NOT NULL UNIQUE,
      credential_version INTEGER NOT NULL DEFAULT 1,
      expires_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ,
      last_used_at TIMESTAMPTZ,
      created_source_hash TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.partner_login_attempts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_code_hash TEXT NOT NULL,
      source_hash TEXT NOT NULL,
      success BOOLEAN NOT NULL,
      attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.partner_profile_content (
      partner_id UUID PRIMARY KEY REFERENCES public.partners(id),
      intro_draft TEXT,
      draft_photo_path TEXT,
      draft_photo_mime TEXT,
      intro_published TEXT,
      published_photo_path TEXT,
      published_photo_mime TEXT,
      review_status public.partner_profile_review_status NOT NULL DEFAULT 'draft',
      service_coverage_scope TEXT DEFAULT 'regional',
      service_coverage_regions TEXT[],
      canonical_region TEXT,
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
      applied_recs TEXT[],
      applied_rec_ranks JSONB DEFAULT '{}'::JSONB,
      applied_recs_note TEXT,
      draft_contact_phone TEXT,
      draft_contact_email TEXT,
      published_contact_phone TEXT,
      published_contact_email TEXT,
      hospitality_verification_status TEXT DEFAULT 'not_applicable',
      medical_verification_status TEXT DEFAULT 'not_applicable',
      hospitality_profile_draft JSONB,
      hospitality_profile_published JSONB,
      photo_consent_given BOOLEAN NOT NULL DEFAULT FALSE,
      photo_consent_at TIMESTAMPTZ,
      photo_consent_withdrawn_at TIMESTAMPTZ,
      submitted_at TIMESTAMPTZ,
      reviewed_at TIMESTAMPTZ,
      reviewed_by UUID,
      review_note TEXT,
      content_version INT NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.partner_profile_upload_authorizations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      object_path TEXT NOT NULL UNIQUE,
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      expected_mime TEXT NOT NULL,
      max_size_bytes INTEGER NOT NULL,
      issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      expires_at TIMESTAMPTZ NOT NULL,
      consumed_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.recommendation_slot_reservations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recommendation_id VARCHAR(100) NOT NULL,
      priority_rank INTEGER NOT NULL,
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      status TEXT NOT NULL DEFAULT 'reserved',
      reserved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      released_at TIMESTAMPTZ,
      released_reason TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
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
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.proposal_revision_history (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      proposal_id UUID NOT NULL REFERENCES public.partner_proposals(id),
      revision INTEGER NOT NULL,
      previous_state VARCHAR(50) NOT NULL,
      new_state VARCHAR(50) NOT NULL,
      changed_by TEXT NOT NULL,
      changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      payload_snapshot JSONB NOT NULL
    );

    CREATE TABLE public.personal_request_proposals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      note TEXT
    );

    CREATE TABLE public.languages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL
    );

    CREATE TABLE public.service_areas (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      country_code TEXT NOT NULL REFERENCES public.countries(code),
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'active'
    );

    CREATE TABLE public.capabilities (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL
    );

    CREATE TABLE public.recommendations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      source_id TEXT,
      title TEXT,
      category TEXT,
      country_code TEXT,
      service_area_id UUID REFERENCES public.service_areas(id),
      exclusive_partner_id UUID REFERENCES public.partners(id),
      is_partner_proprietary BOOLEAN NOT NULL DEFAULT FALSE,
      metadata JSONB DEFAULT '{}'::jsonb
    );

    CREATE TABLE public.recommendation_capabilities (
      recommendation_id UUID NOT NULL REFERENCES public.recommendations(id),
      capability_id UUID NOT NULL REFERENCES public.capabilities(id),
      requirement_level public.requirement_level NOT NULL DEFAULT 'required',
      PRIMARY KEY (recommendation_id, capability_id)
    );

    CREATE TABLE public.recommendation_partner_eligibility (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recommendation_id TEXT NOT NULL,
      partner_id TEXT NOT NULL,
      qualification_state public.qualification_state NOT NULL DEFAULT 'idemo_selected',
      routing_state public.routing_pool_state NOT NULL DEFAULT 'active',
      priority_rank INTEGER DEFAULT 100
    );

    CREATE TABLE public.partner_languages (
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      language_id UUID NOT NULL REFERENCES public.languages(id),
      status public.moderation_status NOT NULL DEFAULT 'approved',
      PRIMARY KEY (partner_id, language_id)
    );

    CREATE TABLE public.partner_service_areas (
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      service_area_id UUID NOT NULL REFERENCES public.service_areas(id),
      status public.moderation_status NOT NULL DEFAULT 'approved',
      PRIMARY KEY (partner_id, service_area_id)
    );

    CREATE TABLE public.partner_capabilities (
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      capability_id UUID NOT NULL REFERENCES public.capabilities(id),
      status public.moderation_status NOT NULL DEFAULT 'approved',
      PRIMARY KEY (partner_id, capability_id)
    );

    CREATE TABLE public.partner_privileges (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      country_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      headline TEXT,
      venue_name TEXT,
      locality TEXT,
      summary TEXT,
      indicative_rate TEXT,
      spots_total INTEGER NOT NULL DEFAULT 2,
      spots_remaining INTEGER NOT NULL DEFAULT 2,
      expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '2 days',
      recommendation_id UUID,
      admin_pause_reason TEXT,
      admin_paused_by UUID,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.private_escape_offers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      public_code TEXT NOT NULL UNIQUE,
      country_code TEXT NOT NULL,
      region_code TEXT NOT NULL DEFAULT 'belgrade',
      experience_category TEXT NOT NULL DEFAULT 'spa_wellness_retreat',
      duration_nights INTEGER NOT NULL DEFAULT 2,
      day_spa_access_duration_minutes INTEGER,
      day_spa_access_label TEXT,
      occupancy_adults SMALLINT NOT NULL DEFAULT 2,
      occupancy_children SMALLINT NOT NULL DEFAULT 0,
      board_basis TEXT NOT NULL DEFAULT 'breakfast_included',
      inclusions JSONB NOT NULL DEFAULT '["spa_access"]'::jsonb,
      stay_window_start DATE NOT NULL DEFAULT CURRENT_DATE,
      stay_window_end DATE NOT NULL DEFAULT (CURRENT_DATE + 30),
      availability_pattern TEXT NOT NULL DEFAULT 'any_day',
      currency_code TEXT NOT NULL DEFAULT 'EUR',
      regular_price_minor INTEGER NOT NULL DEFAULT 50000,
      preferential_price_minor INTEGER NOT NULL DEFAULT 30000,
      monetary_saving_minor INTEGER NOT NULL DEFAULT 20000,
      discount_percent INTEGER NOT NULL DEFAULT 40,
      mandatory_charges_summary TEXT,
      cancellation_conditions TEXT,
      reference_price_basis TEXT NOT NULL DEFAULT 'official_direct_website',
      comparable_conditions_attested BOOLEAN NOT NULL DEFAULT TRUE,
      internal_hotel_ref TEXT,
      status TEXT NOT NULL DEFAULT 'published',
      studio_moderation_state TEXT NOT NULL DEFAULT 'none',
      publication_start_at TIMESTAMPTZ NOT NULL DEFAULT now() - INTERVAL '1 hour',
      publication_end_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '14 days',
      creator_test_auth_user_id UUID,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.made_in_serbia_producers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      publication_status TEXT NOT NULL DEFAULT 'published'
    );

    CREATE TABLE public.made_in_serbia_products (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      producer_id UUID NOT NULL REFERENCES public.made_in_serbia_producers(id),
      name TEXT NOT NULL,
      country_code TEXT NOT NULL DEFAULT 'RS',
      publication_status TEXT NOT NULL DEFAULT 'published',
      primary_recommendation_id UUID REFERENCES public.recommendations(id)
    );

    CREATE TABLE public.partner_made_in_serbia_capabilities (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      role TEXT NOT NULL,
      is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      uses_retail_venue BOOLEAN NOT NULL DEFAULT TRUE,
      visit_policy TEXT,
      verification_status TEXT NOT NULL DEFAULT 'draft',
      draft_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
      published_payload JSONB,
      reviewed_by UUID,
      reviewed_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (partner_id, role)
    );

    CREATE TABLE public.partner_made_in_serbia_product_roles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      product_id UUID NOT NULL REFERENCES public.made_in_serbia_products(id),
      role TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'pending_review',
      is_featured_on_product BOOLEAN NOT NULL DEFAULT FALSE,
      reviewed_by UUID,
      reviewed_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (partner_id, product_id, role)
    );

    CREATE TABLE public.made_in_serbia_offers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      product_id UUID NOT NULL REFERENCES public.made_in_serbia_products(id),
      product_role_id UUID NOT NULL REFERENCES public.partner_made_in_serbia_product_roles(id),
      offer_type TEXT NOT NULL DEFAULT 'scheduled_tasting',
      status TEXT NOT NULL DEFAULT 'published',
      host_display_name TEXT,
      starts_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '2 days',
      ends_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '2 days 2 hours',
      timezone TEXT NOT NULL DEFAULT 'Europe/Belgrade',
      request_deadline TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '1 day',
      venue_name TEXT,
      venue_city TEXT,
      venue_address TEXT,
      languages JSONB DEFAULT '["en"]'::jsonb,
      indicative_price_display TEXT,
      inclusions_en TEXT,
      inclusions_translations JSONB DEFAULT '{}'::jsonb,
      min_guests INTEGER NOT NULL DEFAULT 2,
      max_guests INTEGER NOT NULL DEFAULT 8,
      moderation_note TEXT,
      moderated_by UUID,
      moderated_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.inquiries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      recommendation_id UUID,
      visitor_auth_user_id UUID,
      status public.inquiry_status NOT NULL DEFAULT 'new',
      visitor_notes TEXT,
      preferred_language_id UUID,
      service_area_id UUID,
      requested_start_at TIMESTAMPTZ,
      requested_end_at TIMESTAMPTZ,
      public_reference_code VARCHAR(20),
      recovery_token_hash TEXT,
      recovery_token_expires_at TIMESTAMPTZ,
      client_request_id UUID UNIQUE,
      inquiry_domain TEXT NOT NULL DEFAULT 'tour',
      partner_privilege_id UUID,
      made_in_serbia_offer_id UUID,
      private_escape_offer_id UUID,
      party_size INTEGER,
      country_code TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.inquiry_private_contacts (
      inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id),
      visitor_name TEXT,
      email TEXT,
      phone_number TEXT
    );

    CREATE TABLE public.visitor_consents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      inquiry_id UUID NOT NULL REFERENCES public.inquiries(id),
      consent_text_version TEXT,
      purpose TEXT,
      channel TEXT
    );

    CREATE TABLE public.inquiry_required_capabilities (
      inquiry_id UUID NOT NULL REFERENCES public.inquiries(id),
      capability_id UUID NOT NULL REFERENCES public.capabilities(id),
      requirement_level public.requirement_level NOT NULL DEFAULT 'required',
      PRIMARY KEY (inquiry_id, capability_id)
    );

    CREATE TABLE public.inquiry_candidates (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      inquiry_id UUID NOT NULL REFERENCES public.inquiries(id),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      queue_order INTEGER NOT NULL DEFAULT 1,
      candidate_status public.candidate_status NOT NULL DEFAULT 'queued'
    );

    CREATE TABLE public.inquiry_matches (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      inquiry_id UUID NOT NULL REFERENCES public.inquiries(id),
      partner_id UUID NOT NULL REFERENCES public.partners(id),
      status public.match_status NOT NULL DEFAULT 'offered',
      offered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '30 minutes'
    );

    CREATE TABLE public.inquiry_private_escape_snapshots (
      inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id),
      offer_id UUID,
      partner_id UUID,
      public_code TEXT,
      country_code TEXT,
      region_code TEXT,
      experience_category TEXT,
      duration_nights INTEGER,
      day_spa_access_duration_minutes INTEGER,
      day_spa_access_label TEXT,
      occupancy_adults SMALLINT,
      occupancy_children SMALLINT,
      requested_adults SMALLINT,
      requested_children SMALLINT,
      board_basis TEXT,
      inclusions JSONB,
      stay_window_start DATE,
      stay_window_end DATE,
      availability_pattern TEXT,
      discount_percent INTEGER,
      currency_code TEXT,
      regular_price_minor INTEGER,
      preferential_price_minor INTEGER,
      monetary_saving_minor INTEGER,
      mandatory_charges_summary TEXT,
      cancellation_conditions TEXT,
      property_name_snapshot TEXT,
      property_intro_snapshot TEXT,
      hospitality_profile_snapshot JSONB,
      internal_hotel_ref TEXT,
      reservation_phone_snapshot TEXT,
      reservation_email_snapshot TEXT,
      official_website_snapshot TEXT,
      reservation_instructions_snapshot TEXT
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
      safe_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.auth_rate_limits (
      key TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      locked_until TIMESTAMPTZ
    );

    CREATE TABLE public.system_settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE OR REPLACE FUNCTION public.generate_reference_code() RETURNS VARCHAR(20) LANGUAGE sql AS $$
      SELECT 'IDM-' || UPPER(SUBSTRING(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    $$;

    CREATE OR REPLACE FUNCTION public.provision_partner_routing_taxonomy_internal(p_partner_id UUID)
    RETURNS VOID LANGUAGE plpgsql AS $$ BEGIN RETURN; END; $$;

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

    INSERT INTO auth.users (id, email) VALUES
      ('${CREATOR_UID}', 'creator@idemo.local'),
      ('${SUPER_ADMIN_UID}', 'superadmin@idemo.local'),
      ('${ME_CSA_UID}', 'me-csa@idemo.local'),
      ('${RS_PM_UID}', 'rs-pm@idemo.local'),
      ('${RS_CURATOR_UID}', 'rs-curator@idemo.local'),
      ('${ORDINARY_UID}', 'ordinary@idemo.local');

    INSERT INTO public.studio_global_roles (auth_user_id, global_role, is_active) VALUES
      ('${CREATOR_UID}', 'creator', TRUE),
      ('${SUPER_ADMIN_UID}', 'super_admin', TRUE);

    INSERT INTO public.countries (code, name_en, public_launch_status, is_test_country, partner_onboarding_enabled, private_escapes_enabled) VALUES
      ('RS', 'Serbia', 'LIVE', FALSE, FALSE, TRUE),
      ('ME', 'Montenegro', 'LIVE', FALSE, FALSE, FALSE),
      ('ES', 'Spain', 'STUDIO_DRAFT', FALSE, FALSE, FALSE),
      ('PL', 'PlannedLand', 'PLANNED', FALSE, FALSE, FALSE),
      ('ZZ', 'Synthetic Test', 'STUDIO_DRAFT', TRUE, FALSE, FALSE);

    INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, is_active) VALUES
      ('${ME_CSA_UID}', 'ME', 'country_super_admin', TRUE),
      ('${RS_PM_UID}', 'RS', 'partner_manager', TRUE),
      ('${RS_CURATOR_UID}', 'RS', 'curator', TRUE);

    -- Legacy RS onboarding template to exercise full 010000 -> 020000 -> 030000 -> 040000 chain
    INSERT INTO public.partners (
      id, name, public_code, passport_pin_hash, must_change_pin, status,
      is_open_for_inquiries, country_code, is_onboarding_template, studio_verification_status
    ) VALUES (
      '${CANONICAL_RS_TEMPLATE_ID}',
      'IDEMO Onboarding (RS)',
      'IDEMO',
      extensions.crypt('4182', extensions.gen_salt('bf')),
      TRUE, 'active', FALSE, 'RS', TRUE, 'unverified'
    );
  `);

  // Execute VERBATIM migrations in strict chronological order
  await db.exec(MIG_P21C);
  await db.exec(MIG_P22B);
  await db.exec(MIG_P23_NAMING);
  await db.exec(MIG_P24_PROV);

  return db;
}

// ============================================================================
// MINIMAL SUPABASE-JS COMPATIBLE ADAPTER OVER PGLITE
// ============================================================================

function createPgliteSupabaseAdapter(
  db: PGlite,
  authCtx: { uid: string | null; role: string; appMetadataRole?: string }
) {
  function createQueryBuilder(table: string) {
    let selectedCols = '*';
    const filters: Array<{ col: string; op: string; val: any }> = [];
    let isSingle = false;
    let isMaybeSingle = false;
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitCount: number | null = null;

    const builder: any = {
      select(cols = '*') {
        selectedCols = cols;
        return builder;
      },
      eq(col: string, val: any) {
        filters.push({ col, op: '=', val });
        return builder;
      },
      in(col: string, vals: any[]) {
        filters.push({ col, op: 'IN', val: vals });
        return builder;
      },
      lte(col: string, val: any) {
        filters.push({ col, op: '<=', val });
        return builder;
      },
      gt(col: string, val: any) {
        filters.push({ col, op: '>', val });
        return builder;
      },
      is(col: string, val: any) {
        filters.push({ col, op: 'IS', val });
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        orderCol = col;
        orderAsc = opts?.ascending !== false;
        return builder;
      },
      limit(n: number) {
        limitCount = n;
        return builder;
      },
      single() {
        isSingle = true;
        return builder;
      },
      maybeSingle() {
        isMaybeSingle = true;
        return builder;
      },
      async then(resolve: any, reject: any) {
        try {
          await setDbAuthContext(db, authCtx);
          // Support PostgREST nested join for private_escape_offers -> partners -> partner_profile_content
          if (table === 'private_escape_offers' && selectedCols.includes('partners!inner')) {
            const oRes = await db.query(`SELECT * FROM public.private_escape_offers`);
            const pRes = await db.query(`SELECT * FROM public.partners`);
            const ppcRes = await db.query(`SELECT * FROM public.partner_profile_content`);
            const pById = new Map<string, any>((pRes.rows as any[]).map((r) => [r.id, r]));
            const ppcById = new Map<string, any>((ppcRes.rows as any[]).map((r) => [r.partner_id, r]));
            let joined = (oRes.rows as any[])
              .map((o) => {
                const p = pById.get(o.partner_id);
                const ppc = p ? ppcById.get(p.id) : null;
                if (!p || !ppc) return null;
                return { ...o, partners: { ...p, partner_profile_content: ppc } };
              })
              .filter(Boolean) as any[];

            for (const f of filters) {
              joined = joined.filter((row) => {
                const val = f.col.includes('.')
                  ? f.col.split('.').reduce((acc: any, k: string) => (acc ? acc[k] : undefined), row)
                  : row[f.col];
                if (f.op === '=') return val === f.val;
                if (f.op === 'IN') return Array.isArray(f.val) && f.val.includes(val);
                if (f.op === 'IS') return f.val === null ? val === null || val === undefined : val === f.val;
                if (f.op === '<=') return new Date(val).getTime() <= new Date(f.val).getTime();
                if (f.op === '>') return new Date(val).getTime() > new Date(f.val).getTime();
                return true;
              });
            }
            return resolve({ data: joined, error: null });
          }

          const params: any[] = [];
          const whereParts: string[] = [];
          for (const f of filters) {
            if (f.op === 'IN') {
              const arr = Array.isArray(f.val) ? f.val : [];
              if (arr.length === 0) {
                whereParts.push('1 = 0');
              } else {
                const ph = arr.map((v) => {
                  params.push(v);
                  return `$${params.length}`;
                });
                whereParts.push(`"${f.col}" IN (${ph.join(', ')})`);
              }
            } else if (f.op === 'IS') {
              whereParts.push(`"${f.col}" IS ${f.val === null ? 'NULL' : String(f.val)}`);
            } else {
              params.push(f.val);
              whereParts.push(`"${f.col}" ${f.op} $${params.length}`);
            }
          }
          const colsSql =
            selectedCols === '*' || selectedCols.includes('(')
              ? '*'
              : selectedCols
                  .split(',')
                  .map((c) => c.trim())
                  .filter(Boolean)
                  .map((c) => `"${c}"`)
                  .join(', ');
          let sql = `SELECT ${colsSql} FROM public."${table}"`;
          if (whereParts.length > 0) sql += ` WHERE ${whereParts.join(' AND ')}`;
          if (orderCol) sql += ` ORDER BY "${orderCol}" ${orderAsc ? 'ASC' : 'DESC'}`;
          if (limitCount !== null) sql += ` LIMIT ${limitCount}`;
          const res = await db.query(sql, params);
          const rows = res.rows as any[];
          if (isSingle) {
            if (rows.length === 0) {
              return resolve({ data: null, error: { code: 'PGRST116', message: 'Not found' } });
            }
            return resolve({ data: rows[0], error: null });
          }
          if (isMaybeSingle) {
            return resolve({ data: rows[0] ?? null, error: null });
          }
          return resolve({ data: rows, error: null });
        } catch (err: any) {
          return reject(err);
        }
      },
    };
    return builder;
  }

  return {
    auth: {
      async getUser(token: string) {
        const tokenMap: Record<string, { id: string; email: string }> = {
          'tok-creator': { id: CREATOR_UID, email: 'creator@idemo.local' },
          'tok-super': { id: SUPER_ADMIN_UID, email: 'superadmin@idemo.local' },
          'tok-me-csa': { id: ME_CSA_UID, email: 'me-csa@idemo.local' },
          'tok-rs-pm': { id: RS_PM_UID, email: 'rs-pm@idemo.local' },
          'tok-rs-curator': { id: RS_CURATOR_UID, email: 'rs-curator@idemo.local' },
          'tok-ordinary': { id: ORDINARY_UID, email: 'ordinary@idemo.local' },
        };
        const u = tokenMap[token];
        if (!u) return { data: { user: null }, error: { message: 'Invalid token' } };
        return {
          data: {
            user: {
              id: u.id,
              email: u.email,
              email_confirmed_at: '2026-01-01T00:00:00Z',
              deleted_at: null,
              banned_until: null,
            },
          },
          error: null,
        };
      },
    },
    from(table: string) {
      return createQueryBuilder(table);
    },
    async rpc(fnName: string, paramsObj: Record<string, any> = {}) {
      try {
        await setDbAuthContext(db, authCtx);
        const keys = Object.keys(paramsObj);
        const values: any[] = [];
        const argAssignments = keys.map((k) => {
          values.push(paramsObj[k]);
          return `${k} => $${values.length}`;
        });
        const sql = `SELECT public.${fnName}(${argAssignments.join(', ')}) AS res`;
        const q = await db.query(sql, values);
        const row = (q.rows[0] as any)?.res;
        return { data: row, error: null };
      } catch (err: any) {
        return { data: null, error: { code: err?.code || 'SQL_ERR', message: err?.message || String(err) } };
      }
    },
  };
}

// ============================================================================
// TEST RUNNER
// ============================================================================

const results: Array<{ id: string; status: 'PASS' | 'FAIL'; detail?: string }> = [];

async function runCheck(id: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    results.push({ id, status: 'PASS' });
    console.log(`PASS | ${id}`);
  } catch (err: any) {
    results.push({ id, status: 'FAIL', detail: err?.message || String(err) });
    console.error(`FAIL | ${id}: ${err?.message || String(err)}`);
  }
}

async function main() {
  const { handlePartnerResolutionRequest, handlePrivateEscapesRequest } = await loadRealEdgeHandlers();
  const db = await createP24Database();

  const createUserClientForToken = (token: string) => {
    const uidMap: Record<string, string> = {
      'tok-creator': CREATOR_UID,
      'tok-super': SUPER_ADMIN_UID,
      'tok-me-csa': ME_CSA_UID,
      'tok-rs-pm': RS_PM_UID,
      'tok-rs-curator': RS_CURATOR_UID,
      'tok-ordinary': ORDINARY_UID,
    };
    return createPgliteSupabaseAdapter(db, {
      uid: uidMap[token] || null,
      role: uidMap[token] ? 'authenticated' : 'anon',
    });
  };

  const serviceSupabase = createPgliteSupabaseAdapter(db, { uid: null, role: 'service_role' });
  const prDeps = {
    supabase: serviceSupabase,
    supabaseUrl: envVars.SUPABASE_URL,
    serviceRoleKey: envVars.SUPABASE_SERVICE_ROLE_KEY,
    supabaseAnonKey: envVars.SUPABASE_ANON_KEY,
    createUserClient: createUserClientForToken,
  };
  const peDeps = {
    supabase: serviceSupabase,
    supabaseUrl: envVars.SUPABASE_URL,
    serviceRoleKey: envVars.SUPABASE_SERVICE_ROLE_KEY,
    supabaseAnonKey: envVars.SUPABASE_ANON_KEY,
    createUserClient: createUserClientForToken,
  };

  // ============================================================================
  // PART 1: REAL PGLITE SQL VERIFICATION (20261229040000 + CONTAINMENT)
  // ============================================================================

  await runCheck('P24-SQL-01 [REAL PGLITE SQL] Unauthenticated & ordinary authenticated users rejected by admin_provision_partner_secure', async () => {
    await setDbAuthContext(db, { uid: null, role: 'anon' });
    const anonRes = (await db.query(
      `SELECT public.admin_provision_partner_secure('RS', 'Anon Guide', 'ANON_GUIDE', $1, NULL, NULL) AS r`,
      [SYNTHETIC_TEMP_PIN]
    )).rows[0] as any;
    assert.equal(anonRes.r.success, false);
    assert.equal(anonRes.r.error, 'UNAUTHORIZED');

    await setDbAuthContext(db, { uid: ORDINARY_UID, role: 'authenticated' });
    const ordRes = (await db.query(
      `SELECT public.admin_provision_partner_secure('RS', 'Ord Guide', 'ORD_GUIDE', $1, NULL, NULL) AS r`,
      [SYNTHETIC_TEMP_PIN]
    )).rows[0] as any;
    assert.equal(ordRes.r.success, false);
    assert.equal(ordRes.r.error, 'FORBIDDEN');
  });

  await runCheck('P24-SQL-02 [REAL PGLITE SQL] partner_manager, curator, and cross-country country_super_admin strictly rejected', async () => {
    for (const [uid, targetCc] of [
      [RS_PM_UID, 'RS'],
      [RS_CURATOR_UID, 'RS'],
      [ME_CSA_UID, 'RS'],
    ] as const) {
      await setDbAuthContext(db, { uid, role: 'authenticated' });
      const res = (await db.query(
        `SELECT public.admin_provision_partner_secure($1, 'Blocked Guide', 'BLK_GUIDE', $2, NULL, NULL) AS r`,
        [targetCc, SYNTHETIC_TEMP_PIN]
      )).rows[0] as any;
      assert.equal(res.r.success, false);
      assert.equal(res.r.error, 'FORBIDDEN', `Expected FORBIDDEN for ${uid} targeting ${targetCc}`);
    }
  });

  let meProvisionedId = '';
  const meIdemKey = crypto.randomUUID();

  await runCheck('P24-SQL-03 [REAL PGLITE SQL] Own-country CSA, Global Super Admin, and Creator provision with Principle 39 safe defaults & stripped escalation keys', async () => {
    await setDbAuthContext(db, { uid: ME_CSA_UID, role: 'authenticated' });
    const maliciousOverrides = {
      nameEn: 'Boka Heritage Guide',
      locationEn: 'Kotor',
      studio_verification_status: 'verified',
      verificationStatus: 'verified',
      concierge_routing_eligible: true,
      can_publish_privileges: true,
      can_publish_private_escapes: true,
      country_code: 'RS',
      is_onboarding_template: true,
      must_change_pin: false,
    };

    const res = (await db.query(
      `SELECT public.admin_provision_partner_secure('ME', 'Boka Heritage Guide', 'BOKA_HERITAGE', $1, $2::jsonb, $3::uuid) AS r`,
      [SYNTHETIC_TEMP_PIN, JSON.stringify(maliciousOverrides), meIdemKey]
    )).rows[0] as any;

    assert.equal(res.r.success, true, `Own-country CSA must succeed: ${JSON.stringify(res.r)}`);
    assert.equal(res.r.country_code, 'ME');
    assert.equal(res.r.public_code, 'BOKA_HERITAGE');
    assert.equal(res.r.studio_lifecycle_stage, 'Candidate');
    assert.equal(res.r.studio_verification_status, 'unverified');
    assert.equal(res.r.concierge_routing_eligible, false);
    assert.equal(res.r.can_publish_privileges, false);
    assert.equal(res.r.can_publish_private_escapes, false);
    assert.equal(res.r.is_open_for_inquiries, false);
    assert.equal(res.r.must_change_pin, true);
    assert.equal(res.r.idempotent_replay, false);
    meProvisionedId = res.r.partner_id;

    // Verify DB row + stripped overrides + bcrypt hash
    const dbRow = (await db.query(
      `SELECT country_code, is_onboarding_template, studio_verification_status, studio_lifecycle_stage,
              concierge_routing_eligible, can_publish_privileges, can_publish_private_escapes,
              is_open_for_inquiries, must_change_pin, studio_profile_overrides,
              (passport_pin_hash = extensions.crypt($1, passport_pin_hash)) AS pin_ok
       FROM public.partners WHERE id = $2::uuid`,
      [SYNTHETIC_TEMP_PIN, meProvisionedId]
    )).rows[0] as any;

    assert.equal(dbRow.country_code, 'ME');
    assert.equal(dbRow.is_onboarding_template, false);
    assert.equal(dbRow.studio_verification_status, 'unverified');
    assert.equal(dbRow.studio_lifecycle_stage, 'Candidate');
    assert.equal(dbRow.concierge_routing_eligible, false);
    assert.equal(dbRow.can_publish_privileges, false);
    assert.equal(dbRow.can_publish_private_escapes, false);
    assert.equal(dbRow.is_open_for_inquiries, false);
    assert.equal(dbRow.must_change_pin, true);
    assert.equal(dbRow.pin_ok, true);
    assert.equal(dbRow.studio_profile_overrides.locationEn, 'Kotor');
    assert.equal(dbRow.studio_profile_overrides.studio_verification_status, undefined);
    assert.equal(dbRow.studio_profile_overrides.concierge_routing_eligible, undefined);
    assert.equal(dbRow.studio_profile_overrides.country_code, undefined);

    // Global Super Admin provisions into STUDIO_DRAFT ES
    await setDbAuthContext(db, { uid: SUPER_ADMIN_UID, role: 'authenticated' });
    const esRes = (await db.query(
      `SELECT public.admin_provision_partner_secure('ES', 'Andalusia Private', 'ANDALUSIA_01', $1, NULL, NULL) AS r`,
      [SYNTHETIC_TEMP_PIN]
    )).rows[0] as any;
    assert.equal(esRes.r.success, true);
    assert.equal(esRes.r.country_code, 'ES');

    // Global Creator provisions into LIVE RS
    await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated' });
    const rsRes = (await db.query(
      `SELECT public.admin_provision_partner_secure('RS', 'Belgrade Craft', 'BELGRADE_CRAFT', $1, NULL, NULL) AS r`,
      [SYNTHETIC_TEMP_PIN]
    )).rows[0] as any;
    assert.equal(rsRes.r.success, true);
    assert.equal(rsRes.r.country_code, 'RS');
  });

  await runCheck('P24-SQL-04 [REAL PGLITE SQL] ZZ, PLANNED countries, reserved IDEMO* codes, duplicates, and weak PINs rejected', async () => {
    await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated' });

    const zzRes = (await db.query(
      `SELECT public.admin_provision_partner_secure('ZZ', 'ZZ Partner', 'ZZ_GUIDE', $1, NULL, NULL) AS r`,
      [SYNTHETIC_TEMP_PIN]
    )).rows[0] as any;
    assert.equal(zzRes.r.success, false);
    assert.equal(zzRes.r.error, 'TEST_COUNTRY_BLOCKED');

    const plRes = (await db.query(
      `SELECT public.admin_provision_partner_secure('PL', 'Planned Guide', 'PL_GUIDE', $1, NULL, NULL) AS r`,
      [SYNTHETIC_TEMP_PIN]
    )).rows[0] as any;
    assert.equal(plRes.r.success, false);
    assert.equal(plRes.r.error, 'COUNTRY_NOT_ELIGIBLE');

    for (const reservedCode of ['IDEMO', 'IDEMO-RS', 'IDEMO-ME', 'IDEMO_TEST', 'p-onboarding-template-000']) {
      const r = (await db.query(
        `SELECT public.admin_provision_partner_secure('RS', 'Reserved Try', $1, $2, NULL, NULL) AS r`,
        [reservedCode, SYNTHETIC_TEMP_PIN]
      )).rows[0] as any;
      assert.equal(r.r.success, false, `Reserved code ${reservedCode} must fail`);
      assert.ok(
        r.r.error === 'CODE_RESERVED' || r.r.error === 'INVALID_PARTNER_CODE_FORMAT',
        `Unexpected error for ${reservedCode}: ${r.r.error}`
      );
    }

    const dupRes = (await db.query(
      `SELECT public.admin_provision_partner_secure('ME', 'Dup Boka', 'boka_heritage', $1, NULL, NULL) AS r`,
      [SYNTHETIC_TEMP_PIN]
    )).rows[0] as any;
    assert.equal(dupRes.r.success, false);
    assert.equal(dupRes.r.error, 'CODE_ALREADY_EXISTS');

    for (const [badPin, expectedErr] of [
      ['123', 'INVALID_PIN_FORMAT'],
      ['1234', 'TRIVIAL_PIN'],
      ['4321', 'TRIVIAL_PIN'],
      ['0000', 'REPEATED_PIN'],
      ['7777', 'REPEATED_PIN'],
    ] as const) {
      const r = (await db.query(
        `SELECT public.admin_provision_partner_secure('RS', 'Weak Pin', 'WEAK_PIN_01', $1, NULL, NULL) AS r`,
        [badPin]
      )).rows[0] as any;
      assert.equal(r.r.success, false);
      assert.equal(r.r.error, expectedErr);
    }
  });

  await runCheck('P24-SQL-05 [REAL PGLITE SQL] Atomic idempotent replay, payload conflict, actor binding, immutability & zero PIN leakage', async () => {
    // Identical replay by same actor succeeds with idempotent_replay = true & zero duplicate rows
    await setDbAuthContext(db, { uid: ME_CSA_UID, role: 'authenticated' });
    const replay = (await db.query(
      `SELECT public.admin_provision_partner_secure('ME', 'Boka Heritage Guide', 'BOKA_HERITAGE', $1, NULL, $2::uuid) AS r`,
      [SYNTHETIC_TEMP_PIN, meIdemKey]
    )).rows[0] as any;
    assert.equal(replay.r.success, true);
    assert.equal(replay.r.idempotent_replay, true);
    assert.equal(replay.r.partner_id, meProvisionedId);

    // Payload mismatch with same idempotency_key returns IDEMPOTENCY_PAYLOAD_CONFLICT
    const conflict = (await db.query(
      `SELECT public.admin_provision_partner_secure('ME', 'Different Partner', 'OTHER_CODE', $1, NULL, $2::uuid) AS r`,
      [SYNTHETIC_TEMP_PIN, meIdemKey]
    )).rows[0] as any;
    assert.equal(conflict.r.success, false);
    assert.equal(conflict.r.error, 'IDEMPOTENCY_PAYLOAD_CONFLICT');

    // Different actor reusing same idempotency_key returns IDEMPOTENCY_UNAUTHORIZED_REPLAY
    await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated' });
    const crossActor = (await db.query(
      `SELECT public.admin_provision_partner_secure('ME', 'Boka Heritage Guide', 'BOKA_HERITAGE', $1, NULL, $2::uuid) AS r`,
      [SYNTHETIC_TEMP_PIN, meIdemKey]
    )).rows[0] as any;
    assert.equal(crossActor.r.success, false);
    assert.equal(crossActor.r.error, 'IDEMPOTENCY_UNAUTHORIZED_REPLAY');

    // Immutability trigger blocks UPDATE and DELETE on idempotency table
    await assert.rejects(
      () => db.query(`UPDATE public.studio_partner_provisioning_idempotency SET normalized_partner_name = 'Tampered' WHERE idempotency_key = $1::uuid`, [meIdemKey]),
      /IDEMPOTENCY_RECORD_IMMUTABLE/
    );
    await assert.rejects(
      () => db.query(`DELETE FROM public.studio_partner_provisioning_idempotency WHERE idempotency_key = $1::uuid`, [meIdemKey]),
      /IDEMPOTENCY_RECORD_IMMUTABLE/
    );

    // Zero plaintext PIN in audit_logs or studio_partner_provisioning_idempotency
    const auditDump = JSON.stringify((await db.query(`SELECT action, safe_metadata FROM public.audit_logs WHERE action = 'STUDIO_PARTNER_PROVISIONED'`)).rows);
    const idemDump = JSON.stringify((await db.query(`SELECT * FROM public.studio_partner_provisioning_idempotency`)).rows);
    assert.equal(auditDump.includes(SYNTHETIC_TEMP_PIN), false, 'Plaintext temp PIN must NEVER appear in audit_logs');
    assert.equal(idemDump.includes(SYNTHETIC_TEMP_PIN), false, 'Plaintext temp PIN must NEVER appear in idempotency table');
  });

  await runCheck('P24-SQL-06 [REAL PGLITE SQL] Newly Studio-provisioned partner logs in with must_change_pin=true, is blocked from commercial offers, and rotates PIN cleanly', async () => {
    await setDbAuthContext(db, { uid: null, role: 'service_role' });
    const rawToken = 'p24_test_session_' + crypto.randomUUID();
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const login = (await db.query(
      `SELECT public.authenticate_partner_login('BOKA_HERITAGE', $1, $2, now() + INTERVAL '2 hours', 'src_hash', 'code_hash') AS r`,
      [SYNTHETIC_TEMP_PIN, tokenHash]
    )).rows[0] as any;
    assert.equal(login.r.success, true, `Studio-provisioned partner login must succeed: ${JSON.stringify(login.r)}`);
    assert.equal(login.r.must_change_pin, true);
    assert.equal(login.r.partner?.country_code || login.r.country_code, 'ME');

    // Commercial offer insert MUST be blocked while must_change_pin=true & unverified
    await assert.rejects(
      () => db.query(
        `INSERT INTO public.partner_privileges (partner_id, country_code, status, headline, venue_name, locality, spots_total, spots_remaining)
         VALUES ($1::uuid, 'ME', 'active', 'Blocked Offer', 'Venue', 'Kotor', 2, 2)`,
        [meProvisionedId]
      ),
      /PIN_CHANGE_REQUIRED|STUDIO_VERIFICATION_REQUIRED/
    );

    // Replace temporary PIN via change_partner_pin_secure
    const pinChange = (await db.query(
      `SELECT public.change_partner_pin_secure($1::uuid, $2, $3, $3, NULL) AS r`,
      [meProvisionedId, SYNTHETIC_TEMP_PIN, SYNTHETIC_NEW_PIN]
    )).rows[0] as any;
    assert.equal(pinChange.r.success, true, `PIN rotation must succeed: ${JSON.stringify(pinChange.r)}`);

    const postPartner = (await db.query(
      `SELECT must_change_pin, studio_verification_status, concierge_routing_eligible FROM public.partners WHERE id = $1::uuid`,
      [meProvisionedId]
    )).rows[0] as any;
    assert.equal(postPartner.must_change_pin, false);
    assert.equal(postPartner.studio_verification_status, 'unverified');
    assert.equal(postPartner.concierge_routing_eligible, false);
  });

  // ============================================================================
  // PART 2: ACTUAL EDGE HANDLERS + REAL PGLITE SQL
  // ============================================================================

  await runCheck('P24-EDGE-01 [HANDLER + REAL PGLITE SQL] partner_resolution POST /admin/provision-partner enforces RBAC, ZZ block, 409 conflicts, and no-store', async () => {
    // 1. Unauthenticated -> 401
    const r401 = await handlePartnerResolutionRequest(
      new Request('http://127.0.0.1:54321/functions/v1/partner_resolution/admin/provision-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ country_code: 'ME', partner_name: 'No Auth', public_code: 'NOAUTH01', temp_pin: SYNTHETIC_TEMP_PIN }),
      }),
      prDeps
    );
    assert.equal(r401.status, 401);

    // 2. Partner manager -> 403
    const r403Pm = await handlePartnerResolutionRequest(
      new Request('http://127.0.0.1:54321/functions/v1/partner_resolution/admin/provision-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-rs-pm' },
        body: JSON.stringify({ country_code: 'RS', partner_name: 'PM Try', public_code: 'PMTRY01', temp_pin: SYNTHETIC_TEMP_PIN }),
      }),
      prDeps
    );
    assert.equal(r403Pm.status, 403);

    // 3. Cross-country CSA (ME admin -> RS) -> 403
    const r403Cross = await handlePartnerResolutionRequest(
      new Request('http://127.0.0.1:54321/functions/v1/partner_resolution/admin/provision-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-me-csa' },
        body: JSON.stringify({ country_code: 'RS', partner_name: 'Cross Try', public_code: 'CROSSTRY', temp_pin: SYNTHETIC_TEMP_PIN }),
      }),
      prDeps
    );
    assert.equal(r403Cross.status, 403);

    // 4. ZZ test country -> 403
    const r403Zz = await handlePartnerResolutionRequest(
      new Request('http://127.0.0.1:54321/functions/v1/partner_resolution/admin/provision-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-creator' },
        body: JSON.stringify({ country_code: 'ZZ', partner_name: 'ZZ Try', public_code: 'ZZTRY01', temp_pin: SYNTHETIC_TEMP_PIN }),
      }),
      prDeps
    );
    assert.equal(r403Zz.status, 403);

    // 5. Own-country ME CSA succeeds (200 + Cache-Control: no-store + zero PIN in body)
    const edgeIdem = crypto.randomUUID();
    const r200 = await handlePartnerResolutionRequest(
      new Request('http://127.0.0.1:54321/functions/v1/partner_resolution/admin/provision-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-me-csa' },
        body: JSON.stringify({
          country_code: 'ME',
          partner_name: 'Perast Yacht Atelier',
          public_code: 'PERAST_YACHT',
          temp_pin: SYNTHETIC_TEMP_PIN,
          idempotency_key: edgeIdem,
        }),
      }),
      prDeps
    );
    assert.equal(r200.status, 200);
    assert.ok((r200.headers.get('Cache-Control') || '').includes('no-store'));
    const body200Text = await r200.text();
    assert.equal(body200Text.includes(SYNTHETIC_TEMP_PIN), false, 'Response must NEVER echo temp_pin');
    const body200 = JSON.parse(body200Text);
    assert.equal(body200.success, true);
    assert.equal(body200.public_code, 'PERAST_YACHT');
    assert.equal(body200.must_change_pin, true);

    // 6. Conflicting idempotency payload -> 409
    const r409Conflict = await handlePartnerResolutionRequest(
      new Request('http://127.0.0.1:54321/functions/v1/partner_resolution/admin/provision-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-me-csa' },
        body: JSON.stringify({
          country_code: 'ME',
          partner_name: 'Different Yacht',
          public_code: 'PERAST_DIFF',
          temp_pin: SYNTHETIC_TEMP_PIN,
          idempotency_key: edgeIdem,
        }),
      }),
      prDeps
    );
    assert.equal(r409Conflict.status, 409);
    const conflictJson = await r409Conflict.json();
    assert.equal(conflictJson.error, 'IDEMPOTENCY_PAYLOAD_CONFLICT');

    // 7. Duplicate public_code -> 409
    const r409Dup = await handlePartnerResolutionRequest(
      new Request('http://127.0.0.1:54321/functions/v1/partner_resolution/admin/provision-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-me-csa' },
        body: JSON.stringify({
          country_code: 'ME',
          partner_name: 'Perast Dup',
          public_code: 'PERAST_YACHT',
          temp_pin: SYNTHETIC_TEMP_PIN,
        }),
      }),
      prDeps
    );
    assert.equal(r409Dup.status, 409);
    const dupJson = await r409Dup.json();
    assert.equal(dupJson.error, 'CODE_ALREADY_EXISTS');
  });

  await runCheck('P24-EDGE-02 [HANDLER + REAL PGLITE SQL] private_escapes aligns with SQL is_partner_studio_verified (accepts verified/approved/public contact verified; rejects obsolete studio_verified)', async () => {
    await setDbAuthContext(db, { uid: null, role: 'service_role' });
    const pVerifiedId = crypto.randomUUID();
    const pObsoleteId = crypto.randomUUID();

    // Seed two hospitality partners (both initially verified so DB trigger permits inserting published offers)
    await db.query(
      `INSERT INTO public.partners (
        id, name, public_code, passport_pin_hash, must_change_pin, status,
        country_code, is_onboarding_template, studio_verification_status,
        can_publish_private_escapes
      ) VALUES
      ($1::uuid, 'Villa Verified RS', 'VILLA_VER_RS', extensions.crypt('8192', extensions.gen_salt('bf')), FALSE, 'active', 'RS', FALSE, 'public contact verified', TRUE),
      ($2::uuid, 'Villa Obsolete RS', 'VILLA_OBS_RS', extensions.crypt('8193', extensions.gen_salt('bf')), FALSE, 'active', 'RS', FALSE, 'verified', TRUE)`,
      [pVerifiedId, pObsoleteId]
    );

    const hospProfile = JSON.stringify({
      property_category: 'boutique_hotel',
      city_or_region: 'Belgrade',
      official_website: 'https://villa.example',
      reservation_email: 'res@villa.example',
      reservation_phone: '+38111000000',
    });

    await db.query(
      `INSERT INTO public.partner_profile_content (
        partner_id, intro_published, review_status, hospitality_verification_status, hospitality_profile_published
      ) VALUES
      ($1::uuid, 'Verified Villa Intro', 'approved', 'profile_complete', $3::jsonb),
      ($2::uuid, 'Obsolete Villa Intro', 'approved', 'profile_complete', $3::jsonb)`,
      [pVerifiedId, pObsoleteId, hospProfile]
    );

    await db.query(
      `INSERT INTO public.private_escape_offers (partner_id, public_code, country_code, region_code, status)
       VALUES
       ($1::uuid, 'PE-RS-VER-01', 'RS', 'belgrade', 'published'),
       ($2::uuid, 'PE-RS-OBS-01', 'RS', 'belgrade', 'published')`,
      [pVerifiedId, pObsoleteId]
    );

    // Simulate legacy drift: partner #2 has obsolete 'studio_verified' status
    await db.query(
      `UPDATE public.partners SET studio_verification_status = 'studio_verified' WHERE id = $1::uuid`,
      [pObsoleteId]
    );

    // Public catalog MUST include PE-RS-VER-01 ('public contact verified') and EXCLUDE PE-RS-OBS-01 ('studio_verified')
    const pubRes = await handlePrivateEscapesRequest(
      new Request('http://127.0.0.1:54321/functions/v1/private_escapes/public?country_code=RS', { method: 'GET' }),
      peDeps
    );
    assert.equal(pubRes.status, 200);
    const pubJson = await pubRes.json();
    assert.equal(pubJson.success, true);
    const codes = (pubJson.offers || []).map((o: any) => o.public_code);
    assert.ok(codes.includes('PE-RS-VER-01'), `Expected PE-RS-VER-01 in public catalog, got ${JSON.stringify(codes)}`);
    assert.equal(codes.includes('PE-RS-OBS-01'), false, 'Obsolete studio_verified partner MUST be excluded from public Private Escapes');

    // Create partner session for obsolete partner and check GET /partner/offers reports can_publish / studio verification = false
    const obsTok = 'pe_obs_tok_' + crypto.randomUUID();
    const obsHash = crypto.createHash('sha256').update(obsTok).digest('hex');
    await db.query(
      `INSERT INTO public.partner_sessions (partner_id, token_hash, credential_version, expires_at)
       VALUES ($1::uuid, $2, 1, now() + INTERVAL '1 hour')`,
      [pObsoleteId, obsHash]
    );
    const partnerOffersRes = await handlePrivateEscapesRequest(
      new Request('http://127.0.0.1:54321/functions/v1/private_escapes/partner/offers', {
        method: 'GET',
        headers: { 'x-partner-session': obsTok },
      }),
      peDeps
    );
    assert.equal(partnerOffersRes.status, 200);
    const partnerOffersJson = await partnerOffersRes.json();
    assert.equal(partnerOffersJson.can_publish_private_escapes, false, 'Obsolete studio_verified MUST evaluate to can_publish_private_escapes=false');

    // Also verify canonical 'public contact verified' partner gets can_publish_private_escapes=true
    const verTok = 'pe_ver_tok_' + crypto.randomUUID();
    const verHash = crypto.createHash('sha256').update(verTok).digest('hex');
    await db.query(
      `INSERT INTO public.partner_sessions (partner_id, token_hash, credential_version, expires_at)
       VALUES ($1::uuid, $2, 1, now() + INTERVAL '1 hour')`,
      [pVerifiedId, verHash]
    );
    const verOffersRes = await handlePrivateEscapesRequest(
      new Request('http://127.0.0.1:54321/functions/v1/private_escapes/partner/offers', {
        method: 'GET',
        headers: { 'x-partner-session': verTok },
      }),
      peDeps
    );
    assert.equal(verOffersRes.status, 200);
    const verOffersJson = await verOffersRes.json();
    assert.equal(verOffersJson.can_publish_private_escapes, true, 'Canonical public contact verified MUST evaluate to can_publish_private_escapes=true');
  });

  await runCheck('P24-SQL-07 [REAL PGLITE SQL] Non-destructive containment revokes provisioning execute without deleting partners or idempotency ledger', async () => {
    const beforePartners = Number(((await db.query(`SELECT count(*) AS c FROM public.partners`)).rows[0] as any).c);
    const beforeIdem = Number(((await db.query(`SELECT count(*) AS c FROM public.studio_partner_provisioning_idempotency`)).rows[0] as any).c);

    await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated' });
    await db.exec(MIG_P24_CONTAINMENT);

    const afterPartners = Number(((await db.query(`SELECT count(*) AS c FROM public.partners`)).rows[0] as any).c);
    const afterIdem = Number(((await db.query(`SELECT count(*) AS c FROM public.studio_partner_provisioning_idempotency`)).rows[0] as any).c);
    assert.equal(afterPartners, beforePartners, 'Containment must delete ZERO partners');
    assert.equal(afterIdem, beforeIdem, 'Containment must delete ZERO idempotency rows');

    const privCheck = (await db.query(
      `SELECT has_function_privilege('authenticated', 'public.admin_provision_partner_secure(text, text, text, text, jsonb, uuid)', 'EXECUTE') AS can_exec`
    )).rows[0] as any;
    assert.equal(privCheck.can_exec, false, 'Containment must revoke EXECUTE from authenticated');

    const auditCheck = (await db.query(
      `SELECT count(*) AS c FROM public.audit_logs WHERE action = 'STUDIO_PARTNER_PROVISIONING_CONTAINMENT_EXECUTED'`
    )).rows[0] as any;
    assert.ok(Number(auditCheck.c) >= 1, 'Containment must emit immutable audit record');
  });

  // ============================================================================
  // PART 3: CLIENT UNIT & STATIC SECURITY AUDIT
  // ============================================================================

  await runCheck('P24-CLIENT-01 [CLIENT UNIT] partnerOnboardingState stores templateSessionToken strictly in memory and scrubs legacy storage', () => {
    const memStore = new Map<string, string>();
    const fakeStorage: Storage = {
      get length() { return memStore.size; },
      clear() { memStore.clear(); },
      key(i: number) { return Array.from(memStore.keys())[i] ?? null; },
      getItem(k: string) { return memStore.get(k) ?? null; },
      setItem(k: string, v: string) { memStore.set(k, v); },
      removeItem(k: string) { memStore.delete(k); },
    };
    const prevSS = (globalThis as any).sessionStorage;
    (globalThis as any).sessionStorage = fakeStorage;
    try {
      clearInMemoryOnboardingTemplateSession();
      const secretTok = 'ephemeral_template_tok_never_persist_999';
      setInMemoryOnboardingTemplateSession({
        countryCode: 'ME',
        sessionToken: secretTok,
        templatePublicCode: 'IDEMO-ME',
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
      });
      assert.equal(getInMemoryOnboardingTemplateSession('ME')?.sessionToken, secretTok);
      assert.equal(getInMemoryOnboardingTemplateSession('RS'), null);

      saveOnboardingAttemptState({
        countryCode: 'ME',
        idempotencyKey: crypto.randomUUID(),
        chosenPartnerCode: 'KOTOR_NEW',
        templatePublicCode: 'IDEMO-ME',
        status: 'template_authenticated',
        updatedAt: new Date().toISOString(),
      });

      const rawSaved = fakeStorage.getItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY) || '';
      assert.equal(rawSaved.includes(secretTok), false, 'templateSessionToken must NEVER be persisted in sessionStorage');
      assert.equal(rawSaved.includes('templateSessionToken'), false);

      // Legacy scrubbing check
      fakeStorage.setItem(
        PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY,
        JSON.stringify({
          countryCode: 'ME',
          idempotencyKey: crypto.randomUUID(),
          chosenPartnerCode: 'KOTOR_NEW',
          templateSessionToken: 'legacy_leaked_token',
          pin: '8492',
          status: 'template_authenticated',
          updatedAt: new Date().toISOString(),
        })
      );
      const scrubbed = readOnboardingAttemptState('ME');
      assert.ok(scrubbed);
      const postScrubRaw = fakeStorage.getItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY) || '';
      assert.equal(postScrubRaw.includes('legacy_leaked_token'), false);
      assert.equal(postScrubRaw.includes('templateSessionToken'), false);
      assert.equal(postScrubRaw.includes('"pin"'), false);

      clearOnboardingAttemptState();
      assert.equal(getInMemoryOnboardingTemplateSession('ME'), null);
    } finally {
      (globalThis as any).sessionStorage = prevSS;
    }
  });

  await runCheck('P24-CLIENT-02 [CLIENT UNIT] provisionPartnerInStudio fails closed on ZZ, reserved codes, weak PINs, and missing auth', async () => {
    const rZz = await provisionPartnerInStudio({
      countryCode: 'ZZ',
      partnerName: 'ZZ',
      publicCode: 'ZZ01',
      tempPin: SYNTHETIC_TEMP_PIN,
    });
    assert.equal(rZz.success, false);
    assert.equal(rZz.error, 'TEST_COUNTRY_BLOCKED');

    const rRes = await provisionPartnerInStudio({
      countryCode: 'ME',
      partnerName: 'Reserved',
      publicCode: 'IDEMO-ME',
      tempPin: SYNTHETIC_TEMP_PIN,
    });
    assert.equal(rRes.success, false);
    assert.equal(rRes.error, 'CODE_RESERVED');

    const rPin = await provisionPartnerInStudio({
      countryCode: 'ME',
      partnerName: 'Weak',
      publicCode: 'VALID_ME',
      tempPin: '1234',
    });
    assert.equal(rPin.success, false);
    assert.equal(rPin.error, 'TRIVIAL_PIN');

    const rUnauth = await provisionPartnerInStudio({
      countryCode: 'ME',
      partnerName: 'No Auth',
      publicCode: 'VALID_ME',
      tempPin: SYNTHETIC_TEMP_PIN,
    });
    assert.equal(rUnauth.success, false);
    assert.equal(rUnauth.error, 'UNAUTHORIZED');
  });

  await runCheck('P24-STATIC-01 [STATIC AUDIT] Zero obsolete studio_verified in private_escapes, zero destructive DDL in P2.4 SQL, zero hardcoded legacy 1611 provisioning', () => {
    const peSrc = fs.readFileSync(PE_EDGE_PATH, 'utf8');
    assert.equal(/['"]studio_verified['"]/i.test(peSrc), false, 'Obsolete studio_verified literal must not exist in private_escapes/index.ts');

    const provNoComments = MIG_P24_PROV.replace(/--.*$/gm, '');
    assert.equal(/\bCASCADE\b/i.test(provNoComments), false, '20261229040000 must contain ZERO CASCADE');
    assert.equal(/\bDROP\s+TABLE\b/i.test(provNoComments), false, '20261229040000 must contain ZERO DROP TABLE');
    assert.equal(/\bTRUNCATE\b/i.test(provNoComments), false, '20261229040000 must contain ZERO TRUNCATE');

    const contNoComments = MIG_P24_CONTAINMENT.replace(/--.*$/gm, '');
    assert.equal(/\bDELETE\s+FROM\b/i.test(contNoComments), false, 'Containment must contain ZERO DELETE');
    assert.equal(/\bDROP\b/i.test(contNoComments), false, 'Containment must contain ZERO DROP');
    assert.equal(/\bCASCADE\b/i.test(contNoComments), false, 'Containment must contain ZERO CASCADE');
    assert.equal(/\bTRUNCATE\b/i.test(contNoComments), false, 'Containment must contain ZERO TRUNCATE');

    const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/studio/PartnerEditorModal.tsx'), 'utf8');
    assert.equal(modalSrc.includes('provisionPartnerInStudio'), true);
    assert.equal(modalSrc.includes('provisionNewPartnerOnServer'), false, 'PartnerEditorModal must not call retired provisionNewPartnerOnServer');
  });

  // ============================================================================
  // PART 4: REAL LOCAL HEADLESS CHROMIUM CDP VERIFICATION
  // ============================================================================

  await runCheck('P24-BR-01 [ACTUAL BROWSER EXECUTION — LOCAL CHROMIUM CDP] Zero templateSessionToken in sessionStorage/localStorage & clean reload recovery', async () => {
    // Provision ME onboarding template & enable ME onboarding in disposable PGlite
    await setDbAuthContext(db, { uid: CREATOR_UID, role: 'authenticated', appMetadataRole: 'super_admin' });
    const provTpl = (await db.query(
      `SELECT public.idemo_creator_provision_onboarding_template_secure('ME', 'IDEMO-ME', $1, 'P2.4 browser test') AS r`,
      [SYNTHETIC_ME_PIN]
    )).rows[0] as any;
    assert.equal(provTpl.r.success, true, `ME template provisioning failed: ${JSON.stringify(provTpl.r)}`);
    const enableMe = (await db.query(
      `SELECT public.idemo_creator_set_country_partner_onboarding_secure('ME', TRUE, 'P2.4 browser test') AS r`
    )).rows[0] as any;
    assert.equal(enableMe.r.success, true);
    await setDbAuthContext(db, { uid: null, role: 'service_role' });

    const CHROME_BIN =
      '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
    assert.ok(fs.existsSync(CHROME_BIN), `Local headless Chromium binary missing at ${CHROME_BIN}`);

    const TMP_DIST = '/tmp/idemo_p24_browser_dist';
    globalThis.fetch = originalFetch;

    const server = (globalThis as any).Bun.serve({
      port: 0,
      hostname: '127.0.0.1',
      async fetch(req: Request): Promise<Response> {
        const url = new URL(req.url);
        if (url.pathname.startsWith('/functions/v1/partner_resolution')) {
          return await handlePartnerResolutionRequest(req, prDeps);
        }
        if (url.pathname.startsWith('/rest/v1/') || url.pathname.startsWith('/functions/v1/')) {
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
          });
        }
        const cleanPath = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
        const candidate = path.join(TMP_DIST, cleanPath.replace(/^\/+/, ''));
        const resolved = path.resolve(candidate);
        if (resolved.startsWith(path.resolve(TMP_DIST)) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          return new Response((globalThis as any).Bun.file(resolved));
        }
        return new Response((globalThis as any).Bun.file(path.join(TMP_DIST, 'index.html')));
      },
    });

    const localOrigin = `http://127.0.0.1:${server.port}`;
    envVars.ALLOWED_ORIGINS = localOrigin;

    let chromeProc: ReturnType<typeof spawn> | null = null;
    let ws: WebSocket | null = null;
    try {
      fs.rmSync(TMP_DIST, { recursive: true, force: true });
      execFileSync(
        path.join(ROOT, 'node_modules/.bin/vite'),
        ['build', '--outDir', TMP_DIST, '--emptyOutDir', '--logLevel', 'error'],
        {
          cwd: ROOT,
          env: {
            ...process.env,
            VITE_SUPABASE_URL: localOrigin,
            VITE_SUPABASE_ANON_KEY: 'local-p24-synthetic-anon-key',
          },
          stdio: 'pipe',
          timeout: 60000,
        }
      );

      chromeProc = spawn(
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
        const t = setTimeout(() => reject(new Error(`Timed out waiting for Chromium CDP: ${stderrBuf}`)), 15000);
        chromeProc!.stderr?.on('data', (chunk) => {
          stderrBuf += chunk.toString();
          const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
          if (m) {
            clearTimeout(t);
            resolve(m[1]);
          }
        });
        chromeProc!.on('exit', (code) => {
          clearTimeout(t);
          reject(new Error(`Chromium exited early (${code}): ${stderrBuf}`));
        });
      });

      const debugPort = new URL(wsUrl).port;
      const targets = (await (await originalFetch(`http://127.0.0.1:${debugPort}/json/list`)).json()) as any[];
      const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      assert.ok(pageTarget, 'No CDP page target found');

      ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('CDP WebSocket open timeout')), 10000);
        ws!.addEventListener('open', () => { clearTimeout(t); resolve(); });
        ws!.addEventListener('error', (e) => { clearTimeout(t); reject(e); });
      });

      let msgId = 0;
      const pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void }>();
      ws.addEventListener('message', (ev) => {
        const data = JSON.parse(String(ev.data));
        if (typeof data.id === 'number' && pending.has(data.id)) {
          const p = pending.get(data.id)!;
          pending.delete(data.id);
          if (data.error) p.reject(new Error(data.error.message || JSON.stringify(data.error)));
          else p.resolve(data.result);
        }
      });

      const cdp = (method: string, params: Record<string, any> = {}) =>
        new Promise<any>((resolve, reject) => {
          const id = ++msgId;
          const t = setTimeout(() => {
            pending.delete(id);
            reject(new Error(`CDP timeout on ${method}`));
          }, 12000);
          pending.set(id, {
            resolve: (v) => { clearTimeout(t); resolve(v); },
            reject: (e) => { clearTimeout(t); reject(e); },
          });
          ws!.send(JSON.stringify({ id, method, params }));
        });

      const evalJs = async <T = any>(expression: string): Promise<T> => {
        const res = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (res.exceptionDetails) {
          throw new Error(`Browser eval exception: ${JSON.stringify(res.exceptionDetails)}`);
        }
        return res.result?.value as T;
      };

      const waitFor = async (expression: string, timeoutMs = 15000, label = expression) => {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
          const v = await evalJs(expression);
          if (v) return v;
          await new Promise((r) => setTimeout(r, 150));
        }
        throw new Error(`Timed out waiting for: ${label}`);
      };

      await cdp('Page.enable');
      await cdp('Runtime.enable');
      await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await cdp('Page.navigate', { url: `${localOrigin}/?country=me&lang=en&screen=partners&partner_invite=1` });

      // Wait for Become Partner CTA on partner invite lobby and click it
      await waitFor(`Boolean(document.querySelector('[data-testid="become-partner-cta"]'))`, 15000, 'become-partner-cta');
      await evalJs(`document.querySelector('[data-testid="become-partner-cta"]').click()`);
      await waitFor(`Boolean(document.querySelector('[data-testid="first-time-activation-step1-form"]'))`, 15000, 'first-time-activation-step1-form');

      // Authenticate with IDEMO-ME + synthetic PIN
      const submitted = await evalJs<boolean>(`(() => {
        const setVal = (sel, val) => {
          const el = document.querySelector(sel);
          if (!el) return false;
          const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
          desc.set.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        };
        if (!setVal('[data-testid="first-time-step1-code-input"]', 'IDEMO-ME')) return false;
        if (!setVal('[data-testid="first-time-step1-pin-input"]', '${SYNTHETIC_ME_PIN}')) return false;
        const btn = document.querySelector('[data-testid="first-time-step1-continue-btn"]');
        if (!btn) return false;
        btn.click();
        return true;
      })()`);
      assert.equal(submitted, true, 'Failed to submit IDEMO-ME onboarding form in browser');

      // Wait for Step 2 onboarding form (meaning templateSessionToken is active in memory)
      await waitFor(
        `Boolean(document.querySelector('[data-testid="first-time-activation-step2-form"]'))`,
        15000,
        'first-time-activation-step2-form'
      );

      // Assert ZERO templateSessionToken / sessionToken / PIN anywhere in sessionStorage or localStorage
      const storageAudit = await evalJs<{ ss: string; ls: string }>(`({
        ss: JSON.stringify(Object.fromEntries(Object.keys(sessionStorage).map((k) => [k, sessionStorage.getItem(k)]))),
        ls: JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
      })`);
      assert.equal(storageAudit.ss.includes('templateSessionToken'), false, `sessionStorage leaked templateSessionToken: ${storageAudit.ss}`);
      assert.equal(storageAudit.ss.includes('sessionToken'), false, `sessionStorage leaked sessionToken: ${storageAudit.ss}`);
      assert.equal(storageAudit.ss.includes(SYNTHETIC_ME_PIN), false, `sessionStorage leaked PIN: ${storageAudit.ss}`);
      assert.equal(storageAudit.ls.includes('templateSessionToken'), false, `localStorage leaked templateSessionToken: ${storageAudit.ls}`);
      assert.equal(storageAudit.ls.includes(SYNTHETIC_ME_PIN), false, `localStorage leaked PIN: ${storageAudit.ls}`);

      // Hard reload -> in-memory session gone -> app must recover cleanly (no white screen, no leaked token)
      await cdp('Page.reload', { ignoreCache: true });
      await waitFor(`(document.body.innerText || '').trim().length > 40`, 15000, 'post-reload rendered content');
      const postReloadStorage = await evalJs<string>(
        `JSON.stringify(Object.fromEntries(Object.keys(sessionStorage).map((k) => [k, sessionStorage.getItem(k)])))`
      );
      assert.equal(postReloadStorage.includes('templateSessionToken'), false);
    } finally {
      try { ws?.close(); } catch { /* ignore */ }
      try { chromeProc?.kill('SIGKILL'); } catch { /* ignore */ }
      try { server.stop(true); } catch { /* ignore */ }
      try { fs.rmSync(TMP_DIST, { recursive: true, force: true }); } catch { /* ignore */ }
    }
  });

  await db.close();

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\n=== STAGE P2.4 FINAL VERIFICATION SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err: any) => {
  console.error('FATAL P2.4 TEST ERROR:', err?.code || '', err?.message || String(err));
  process.exit(1);
});
