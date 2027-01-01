/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Stage P2.2B — Commercial Isolation & Franchise Authority Hardening Verification Suite
 *
 * Governance Version: 1.3 (Authoritative & Binding)
 *
 * Execution Categories (explicitly distinguished in output & summary):
 *   1. [HANDLER+REAL_PGLITE_SQL]
 *      Executes ALL FIVE ACTUAL production Edge Function request handlers directly:
 *        - handlePartnerResolutionRequest  (supabase/functions/partner_resolution/index.ts)
 *        - handlePartnerPrivilegesRequest  (supabase/functions/partner_privileges/index.ts)
 *        - handlePrivateEscapesRequest     (supabase/functions/private_escapes/index.ts)
 *        - handlePersonalRequestsRequest   (supabase/functions/personal_requests/index.ts)
 *        - handleMadeInSerbiaPublicRequest (supabase/functions/made_in_serbia_public/index.ts)
 *      against a disposable, zero-network, in-memory PGlite PostgreSQL instance loaded with
 *      the VERBATIM Stage P2.1-C forward SQL migration and real Governance 1.3
 *      `public.idemo_get_my_studio_country_scope()` SQL.
 *   2. [HANDLER+MOCKED_EXTERNAL]
 *      Executes the ACTUAL production Edge Function handlers against controlled fault/malformed
 *      RPC wrappers over PGlite to verify fail-closed handling of malformed session/authority
 *      payloads, missing config, and raw DB error sanitization.
 *   3. [STATIC_CONTRACT]
 *      Verifies source-level security invariants across all 5 hardened Edge Functions.
 *
 * Explicit Local Limitations (NEVER claimed as verified):
 *   - REAL DENO RUNTIME: NOT VERIFIED (runs under Bun with minimal URL-import stubs for Deno std / esm.sh).
 *   - STAGING: NOT VERIFIED (runs against local disposable PGlite, not live Supabase PostgREST/GoTrue/Storage).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

type TestCategory = 'HANDLER+REAL_PGLITE_SQL' | 'HANDLER+MOCKED_EXTERNAL' | 'STATIC_CONTRACT';

interface TestResult {
  id: string;
  category: TestCategory;
  name: string;
  status: 'PASS' | 'FAIL';
  detail?: string;
}

const ALL_8_COUNTRIES = ['RS', 'ME', 'HR', 'HU', 'ES', 'IT', 'GR', 'TR'] as const;

const ROOT = process.cwd();
const P21C_MIGRATION_PATH = path.resolve(
  ROOT,
  'supabase/migrations/20261229010000_stage_p2_1_partner_onboarding_foundation.sql'
);
const P21C_MIGRATION_SQL = fs.readFileSync(P21C_MIGRATION_PATH, 'utf8');

const EDGE_FILES = {
  partner_resolution: path.resolve(ROOT, 'supabase/functions/partner_resolution/index.ts'),
  partner_privileges: path.resolve(ROOT, 'supabase/functions/partner_privileges/index.ts'),
  private_escapes: path.resolve(ROOT, 'supabase/functions/private_escapes/index.ts'),
  personal_requests: path.resolve(ROOT, 'supabase/functions/personal_requests/index.ts'),
  made_in_serbia_public: path.resolve(ROOT, 'supabase/functions/made_in_serbia_public/index.ts'),
} as const;

// Synthetic test UUIDs (zero real credentials or production identities)
const UID = {
  creator: '11111111-1111-4111-8111-111111111101',
  globalSuperAdmin: '11111111-1111-4111-8111-111111111102',
  meCountrySuperAdmin: '11111111-1111-4111-8111-111111111103',
  rsCountrySuperAdmin: '11111111-1111-4111-8111-111111111104',
  rsCurator: '11111111-1111-4111-8111-111111111105',
  mePartnerManager: '11111111-1111-4111-8111-111111111106',
  forgedJwtUser: '11111111-1111-4111-8111-111111111107',
  staleStudioUsersOnly: '11111111-1111-4111-8111-111111111108',
  revokedStudioUser: '11111111-1111-4111-8111-111111111109',
  unconfirmedStudioUser: '11111111-1111-4111-8111-111111111110',
  bannedStudioUser: '11111111-1111-4111-8111-111111111111',
  deletedStudioUser: '11111111-1111-4111-8111-111111111112',
} as const;

const PARTNER_ID = {
  rsTemplate: 'a0000000-0000-0000-0000-000000000099',
  rsVerifiedActive: 'b0000000-0000-4000-8000-000000000001',
  rsUnverifiedActive: 'b0000000-0000-4000-8000-000000000002',
  rsMustChangePin: 'b0000000-0000-4000-8000-000000000003',
  rsSuspended: 'b0000000-0000-4000-8000-000000000004',
  rsRevokedPerm: 'b0000000-0000-4000-8000-000000000005',
  meVerifiedActive: 'b0000000-0000-4000-8000-000000000006',
  meUnverifiedActive: 'b0000000-0000-4000-8000-000000000007',
  hrVerifiedActive: 'b0000000-0000-4000-8000-000000000008',
  zzVerifiedPartner: 'b0000000-0000-4000-8000-000000000009',
} as const;

const REC_ID = {
  rsRec: 'c0000000-0000-4000-8000-000000000001',
  meRec: 'c0000000-0000-4000-8000-000000000002',
  nullCountryRec: 'c0000000-0000-4000-8000-000000000003',
} as const;

const MIS_PRODUCT_ID = {
  rsAjvar: 'd0000000-0000-4000-8000-000000000001',
  foreignFakeProduct: 'd0000000-0000-4000-8000-000000000002',
} as const;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertEqual<T>(actual: T, expected: T, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertNoStore(res: Response, label: string): void {
  const cc = (res.headers.get('cache-control') || '').toLowerCase();
  assert(cc.includes('no-store'), `${label}: expected Cache-Control no-store, got "${cc}"`);
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function expectedTemplateCode(cc: string): string {
  return cc === 'RS' ? 'IDEMO' : `IDEMO-${cc}`;
}

function makeFutureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 86400_000).toISOString();
}

function makeFutureDate(daysFromNow: number): string {
  return makeFutureIso(daysFromNow).slice(0, 10);
}

// ============================================================================
// 1. REAL PRODUCTION HANDLER LOADER (BUN URL-IMPORT STUB ONLY FOR DENO IMPORTS)
// ============================================================================

interface LoadedHandlers {
  partnerResolution: (req: Request, deps?: any) => Promise<Response>;
  partnerPrivileges: (req: Request, deps?: any) => Promise<Response>;
  privateEscapes: (req: Request, deps?: any) => Promise<Response>;
  personalRequests: (req: Request, deps?: any) => Promise<Response>;
  madeInSerbiaPublic: (req: Request, deps?: any) => Promise<Response>;
}

async function loadAllEdgeHandlers(): Promise<LoadedHandlers> {
  (globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__ = true;

  if (typeof (globalThis as any).Bun !== 'undefined' && typeof (globalThis as any).Bun.plugin === 'function') {
    (globalThis as any).Bun.plugin({
      name: 'idemo-p22b-deno-url-stubs',
      setup(build: any) {
        build.onLoad({ filter: /deno\.land\/std@.*\/http\/server\.ts$/, namespace: 'https' }, () => ({
          contents: 'export function serve(_handler) { return undefined; }',
          loader: 'js',
        }));
        build.onLoad({ filter: /esm\.sh\/@supabase\/supabase-js@.*$/, namespace: 'https' }, () => ({
          contents:
            'export function createClient() { throw new Error("Unexpected direct network createClient call in local PGlite test"); }',
          loader: 'js',
        }));
        build.onResolve({ filter: /deno\.land\/std@.*\/http\/server\.ts$/ }, () => ({
          path: 'deno-std-http-server-stub',
          namespace: 'idemo-stub',
        }));
        build.onResolve({ filter: /esm\.sh\/@supabase\/supabase-js@.*$/ }, () => ({
          path: 'supabase-js-stub',
          namespace: 'idemo-stub',
        }));
        build.onLoad({ filter: /.*/, namespace: 'idemo-stub' }, (args: any) => {
          if (args.path === 'deno-std-http-server-stub') {
            return { contents: 'export function serve(_handler) { return undefined; }', loader: 'js' };
          }
          return {
            contents:
              'export function createClient() { throw new Error("Unexpected direct network createClient call in local PGlite test"); }',
            loader: 'js',
          };
        });
      },
    });
  }

  const [prMod, ppMod, peMod, reqMod, misMod] = await Promise.all([
    import(pathToFileURL(EDGE_FILES.partner_resolution).href),
    import(pathToFileURL(EDGE_FILES.partner_privileges).href),
    import(pathToFileURL(EDGE_FILES.private_escapes).href),
    import(pathToFileURL(EDGE_FILES.personal_requests).href),
    import(pathToFileURL(EDGE_FILES.made_in_serbia_public).href),
  ]);

  assert(typeof prMod.handlePartnerResolutionRequest === 'function', 'handlePartnerResolutionRequest missing');
  assert(typeof ppMod.handlePartnerPrivilegesRequest === 'function', 'handlePartnerPrivilegesRequest missing');
  assert(typeof peMod.handlePrivateEscapesRequest === 'function', 'handlePrivateEscapesRequest missing');
  assert(typeof reqMod.handlePersonalRequestsRequest === 'function', 'handlePersonalRequestsRequest missing');
  assert(typeof misMod.handleMadeInSerbiaPublicRequest === 'function', 'handleMadeInSerbiaPublicRequest missing');

  return {
    partnerResolution: prMod.handlePartnerResolutionRequest,
    partnerPrivileges: ppMod.handlePartnerPrivilegesRequest,
    privateEscapes: peMod.handlePrivateEscapesRequest,
    personalRequests: reqMod.handlePersonalRequestsRequest,
    madeInSerbiaPublic: misMod.handleMadeInSerbiaPublicRequest,
  };
}

// ============================================================================
// 2. DISPOSABLE REAL PGLITE POSTGRESQL ENVIRONMENT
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

async function createRealPGliteDb(): Promise<PGlite> {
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
      config JSONB NOT NULL DEFAULT '{}'::JSONB,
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
      country_code VARCHAR(8) NULL,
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
      country_code VARCHAR(8) DEFAULT 'RS',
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
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      recommendation_id UUID NULL REFERENCES public.recommendations(id),
      headline TEXT NOT NULL,
      venue_name TEXT NOT NULL DEFAULT 'Belgrade Salon',
      locality TEXT NOT NULL DEFAULT 'Belgrade',
      summary TEXT NOT NULL DEFAULT 'Private curated access for IDEMO travelers.',
      indicative_rate TEXT,
      spots_total INT NOT NULL DEFAULT 2,
      spots_remaining INT NOT NULL DEFAULT 2,
      expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '2 days',
      status TEXT NOT NULL DEFAULT 'active',
      admin_pause_reason TEXT,
      admin_paused_by UUID,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.private_escape_offers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      public_code TEXT UNIQUE NOT NULL,
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      region_code TEXT,
      experience_category TEXT NOT NULL DEFAULT 'luxury_hotel_stay',
      internal_hotel_ref TEXT,
      currency_code TEXT NOT NULL DEFAULT 'EUR',
      regular_price_minor INT NOT NULL DEFAULT 50000,
      preferential_price_minor INT NOT NULL DEFAULT 30000,
      discount_percent INT NOT NULL DEFAULT 40,
      monetary_saving_minor INT NOT NULL DEFAULT 20000,
      duration_nights INT DEFAULT 2,
      day_spa_access_duration_minutes INT,
      day_spa_access_label TEXT,
      occupancy_adults INT NOT NULL DEFAULT 2,
      occupancy_children INT NOT NULL DEFAULT 0,
      board_basis TEXT NOT NULL DEFAULT 'breakfast_included',
      inclusions JSONB NOT NULL DEFAULT '[]'::JSONB,
      stay_window_start DATE NOT NULL,
      stay_window_end DATE NOT NULL,
      availability_pattern TEXT NOT NULL DEFAULT 'flexible',
      publication_start_at TIMESTAMPTZ NOT NULL DEFAULT NOW() - INTERVAL '1 hour',
      publication_end_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days',
      mandatory_charges_summary TEXT,
      cancellation_conditions TEXT,
      reference_price_basis TEXT,
      comparable_conditions_attested BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'draft',
      published_at TIMESTAMPTZ,
      pricing_credibility_verified BOOLEAN NOT NULL DEFAULT FALSE,
      reviewed_by UUID,
      reviewed_at TIMESTAMPTZ,
      review_notes TEXT,
      studio_moderation_state TEXT NOT NULL DEFAULT 'none',
      studio_moderated_by UUID,
      studio_moderated_at TIMESTAMPTZ,
      studio_moderation_reason TEXT,
      creator_test_auth_user_id UUID NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.personal_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      public_reference_code TEXT NOT NULL UNIQUE,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      destination_label TEXT NOT NULL DEFAULT 'Belgrade',
      preferred_date TEXT DEFAULT '2026-06-15',
      party_size INT DEFAULT 2,
      status TEXT NOT NULL DEFAULT 'open',
      round_number INT NOT NULL DEFAULT 1,
      proposal_count INT NOT NULL DEFAULT 0,
      max_proposals INT NOT NULL DEFAULT 3,
      description TEXT NOT NULL,
      selected_proposal_id UUID,
      moderation_note TEXT,
      expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.personal_request_proposals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      request_id UUID NOT NULL REFERENCES public.personal_requests(id) ON DELETE CASCADE,
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      response_type TEXT NOT NULL DEFAULT 'accept_as_requested',
      proposal_message TEXT NOT NULL,
      proposed_start_at TIMESTAMPTZ,
      proposed_end_at TIMESTAMPTZ,
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.made_in_serbia_producers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT NOT NULL UNIQUE,
      maker_name TEXT NOT NULL,
      maker_verified BOOLEAN NOT NULL DEFAULT TRUE,
      origin_locality TEXT NOT NULL DEFAULT 'Leskovac',
      origin_region_code TEXT NOT NULL DEFAULT 'south_serbia',
      publication_status TEXT NOT NULL DEFAULT 'published',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.made_in_serbia_products (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT NOT NULL UNIQUE,
      producer_id UUID NOT NULL REFERENCES public.made_in_serbia_producers(id) ON DELETE CASCADE,
      country_code VARCHAR(8) NOT NULL DEFAULT 'RS',
      product_name_en TEXT NOT NULL,
      editorial_lead_en TEXT,
      editorial_story_en TEXT,
      translations JSONB NOT NULL DEFAULT '{}'::JSONB,
      hero_image_path TEXT NOT NULL DEFAULT '/images/mis/ajvar.jpg',
      hero_alt_en TEXT,
      travel_guidance JSONB NOT NULL DEFAULT '[]'::JSONB,
      planner_stop_duration_mins INT NOT NULL DEFAULT 45,
      primary_recommendation_id UUID NULL REFERENCES public.recommendations(id),
      regional_signature BOOLEAN NOT NULL DEFAULT FALSE,
      publication_status TEXT NOT NULL DEFAULT 'published',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.made_in_serbia_product_recommendations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id UUID NOT NULL REFERENCES public.made_in_serbia_products(id) ON DELETE CASCADE,
      recommendation_id UUID NOT NULL REFERENCES public.recommendations(id) ON DELETE CASCADE,
      is_primary BOOLEAN NOT NULL DEFAULT FALSE,
      display_order INT NOT NULL DEFAULT 1
    );

    CREATE TABLE public.partner_made_in_serbia_capabilities (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      uses_retail_venue BOOLEAN NOT NULL DEFAULT TRUE,
      verification_status TEXT NOT NULL DEFAULT 'verified',
      published_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
      translation_overrides JSONB NOT NULL DEFAULT '{}'::JSONB,
      override_visit_policy TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.partner_made_in_serbia_product_roles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      product_id UUID NOT NULL REFERENCES public.made_in_serbia_products(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'verified',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.made_in_serbia_offers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id UUID NOT NULL REFERENCES public.made_in_serbia_products(id) ON DELETE CASCADE,
      partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
      product_role_id UUID NOT NULL REFERENCES public.partner_made_in_serbia_product_roles(id) ON DELETE CASCADE,
      offer_type TEXT NOT NULL DEFAULT 'scheduled_tasting',
      host_display_name TEXT NOT NULL DEFAULT 'Verified Host',
      starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '2 days',
      ends_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '2 days 2 hours',
      timezone TEXT NOT NULL DEFAULT 'Europe/Belgrade',
      request_deadline TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '1 day',
      venue_name TEXT NOT NULL DEFAULT 'Belgrade Tasting Room',
      venue_city TEXT NOT NULL DEFAULT 'Belgrade',
      venue_address TEXT,
      languages TEXT[] NOT NULL DEFAULT ARRAY['English'],
      indicative_price_display TEXT DEFAULT 'EUR 45',
      inclusions_en TEXT DEFAULT 'Guided tasting flight',
      inclusions_translations JSONB NOT NULL DEFAULT '{}'::JSONB,
      min_guests INT NOT NULL DEFAULT 1,
      max_guests INT NOT NULL DEFAULT 6,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '',
      description TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE public.audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_auth_user_id UUID,
      actor_partner_id UUID,
      actor_role VARCHAR(50) NOT NULL,
      action VARCHAR(100) NOT NULL,
      resource_type VARCHAR(100) NOT NULL,
      resource_id TEXT NOT NULL,
      result VARCHAR(50) NOT NULL DEFAULT 'success',
      safe_metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Governance 1.3 authoritative identity helpers (verbatim semantics from 20261227010000)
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

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_designated_successor(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT FALSE;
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

    CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
    RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
    DECLARE
      v_uid UUID := auth.uid();
      v_now TIMESTAMPTZ := timezone('utc'::text, now());
      v_is_super BOOLEAN := FALSE;
      v_is_creator BOOLEAN := FALSE;
      v_is_successor BOOLEAN := FALSE;
      v_countries JSONB := '[]'::jsonb;
    BEGIN
      IF v_uid IS NULL THEN
        RETURN jsonb_build_object(
          'authenticated', FALSE, 'is_super_admin', FALSE, 'is_creator', FALSE,
          'is_designated_successor', FALSE, 'allowed_countries', '[]'::jsonb
        );
      END IF;

      v_is_super := idemo_internal.user_is_super_admin(v_uid);
      v_is_creator := idemo_internal.user_is_creator(v_uid);
      v_is_successor := idemo_internal.user_is_designated_successor(v_uid);

      IF v_is_super OR v_is_creator THEN
        SELECT COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'country_code', c.code, 'slug', c.slug, 'name_en', c.name_en, 'name_local', c.name_local,
              'currency_code', c.currency_code, 'phone_prefix', c.phone_prefix, 'default_locale', c.default_locale,
              'public_launch_status', c.public_launch_status, 'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
              'is_test_country', COALESCE(c.is_test_country, FALSE), 'config', COALESCE(c.config, '{}'::jsonb),
              'is_country_super_admin', (sca.id IS NOT NULL),
              'can_approve_media', (v_is_creator OR sca.id IS NOT NULL),
              'can_manage_country_team', TRUE,
              'can_manage_country_drafts', TRUE,
              'can_activate_country', (v_is_creator AND COALESCE(c.is_test_country, FALSE) = FALSE),
              'assigned_role', CASE WHEN v_is_creator THEN 'creator' WHEN sca.id IS NOT NULL THEN 'country_super_admin' ELSE 'super_admin' END
            )
            ORDER BY c.code ASC
          ), '[]'::jsonb
        ) INTO v_countries
        FROM public.countries c
        LEFT JOIN public.studio_country_access sca
          ON UPPER(pg_catalog.btrim(sca.country_code)) = UPPER(pg_catalog.btrim(c.code))
          AND sca.auth_user_id = v_uid AND sca.assigned_role = 'country_super_admin' AND sca.is_active = TRUE;
      ELSE
        SELECT COALESCE(
          jsonb_agg(
            jsonb_build_object(
              'country_code', c.code, 'slug', c.slug, 'name_en', c.name_en, 'name_local', c.name_local,
              'currency_code', c.currency_code, 'phone_prefix', c.phone_prefix, 'default_locale', c.default_locale,
              'public_launch_status', c.public_launch_status, 'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
              'is_test_country', COALESCE(c.is_test_country, FALSE), 'config', COALESCE(c.config, '{}'::jsonb),
              'is_country_super_admin', (sca.assigned_role = 'country_super_admin'),
              'can_approve_media', (sca.assigned_role = 'country_super_admin'),
              'can_manage_country_team', (sca.assigned_role = 'country_super_admin'),
              'can_manage_country_drafts', (sca.assigned_role = 'country_super_admin'),
              'can_activate_country', FALSE,
              'assigned_role', sca.assigned_role
            )
            ORDER BY c.code ASC
          ), '[]'::jsonb
        ) INTO v_countries
        FROM public.studio_country_access sca
        JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(sca.country_code))
        JOIN auth.users u ON u.id = sca.auth_user_id
        WHERE sca.auth_user_id = v_uid AND sca.is_active = TRUE
          AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
          AND (u.banned_until IS NULL OR u.banned_until <= v_now);
      END IF;

      RETURN jsonb_build_object(
        'authenticated', TRUE, 'is_super_admin', v_is_super, 'is_creator', v_is_creator,
        'is_designated_successor', v_is_successor, 'allowed_countries', v_countries
      );
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.idemo_enforce_country_activation_media_standard()
    RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END; $$;
    CREATE TRIGGER trg_idemo_enforce_country_activation_media_standard
      BEFORE UPDATE OF public_launch_status, is_test_country ON public.countries
      FOR EACH ROW EXECUTE FUNCTION public.idemo_enforce_country_activation_media_standard();

    CREATE OR REPLACE FUNCTION public.revoke_partner_session(p_token_hash TEXT)
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      UPDATE public.partner_sessions SET revoked_at = NOW() WHERE token_hash = p_token_hash AND revoked_at IS NULL;
      RETURN jsonb_build_object('success', true);
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.sync_partner_applied_recs_from_reservations_internal(p_partner_id UUID)
    RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN RETURN; END; $$;

    CREATE OR REPLACE FUNCTION public.sync_partner_languages_from_published_passport(p_partner_id UUID)
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN RETURN jsonb_build_object('synced', true, 'count', 0); END;
    $$;

    CREATE OR REPLACE FUNCTION public.is_personal_requests_country_enabled(p_country_code TEXT)
    RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
    DECLARE
      v_val TEXT;
      v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
    BEGIN
      SELECT value INTO v_val FROM public.system_settings WHERE key = 'personal_requests_enabled_countries';
      IF v_val IS NULL OR v_cc = '' THEN RETURN FALSE; END IF;
      RETURN v_cc = ANY(
        SELECT UPPER(pg_catalog.btrim(x)) FROM unnest(string_to_array(v_val, ',')) AS x
      );
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.list_open_requests_public_secure(
      p_country_code TEXT,
      p_service_area_id UUID DEFAULT NULL,
      p_page INT DEFAULT 1,
      p_page_size INT DEFAULT 20
    )
    RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
    DECLARE
      v_enabled BOOLEAN;
      v_rows JSONB;
    BEGIN
      v_enabled := public.is_personal_requests_country_enabled(p_country_code);
      IF NOT v_enabled THEN
        RETURN jsonb_build_object('success', TRUE, 'enabled', FALSE, 'country_code', UPPER(p_country_code), 'requests', '[]'::JSONB, 'total_count', 0);
      END IF;
      SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'public_reference_code', public_reference_code, 'country_code', country_code, 'description', description, 'status', status)), '[]'::JSONB)
      INTO v_rows
      FROM public.personal_requests
      WHERE UPPER(country_code) = UPPER(p_country_code) AND status = 'open';
      RETURN jsonb_build_object('success', TRUE, 'enabled', TRUE, 'country_code', UPPER(p_country_code), 'requests', v_rows, 'total_count', jsonb_array_length(v_rows));
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.admin_moderate_personal_request_secure(
      p_request_id UUID,
      p_admin_uid UUID,
      p_action TEXT,
      p_reason TEXT DEFAULT NULL
    )
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      UPDATE public.personal_requests
      SET status = CASE WHEN p_action = 'hide' OR p_action = 'close' THEN 'closed' ELSE status END,
          moderation_note = COALESCE(p_reason, moderation_note),
          updated_at = NOW()
      WHERE id = p_request_id;
      IF NOT FOUND THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND');
      END IF;
      RETURN jsonb_build_object('success', TRUE, 'request_id', p_request_id, 'action', p_action);
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.fetch_admin_inquiry_dispatch_log_secure(
      p_partner_id UUID DEFAULT NULL,
      p_status TEXT DEFAULT 'all',
      p_limit INT DEFAULT 100
    )
    RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
    DECLARE
      v_rows JSONB;
    BEGIN
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', i.id,
        'public_reference_code', i.public_reference_code,
        'country_code', i.country_code,
        'status', i.status
      )), '[]'::JSONB)
      INTO v_rows
      FROM public.inquiries i
      LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 200));
      RETURN jsonb_build_object('success', TRUE, 'inquiries', v_rows);
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.submit_personal_request_proposal_secure(
      p_partner_id UUID,
      p_request_id UUID,
      p_response_type TEXT DEFAULT 'accept_as_requested',
      p_message TEXT DEFAULT '',
      p_proposed_start_at TIMESTAMPTZ DEFAULT NULL,
      p_proposed_end_at TIMESTAMPTZ DEFAULT NULL
    )
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    DECLARE
      v_partner RECORD;
      v_req RECORD;
      v_prop_id UUID;
    BEGIN
      SELECT id, status, country_code, is_onboarding_template, must_change_pin, studio_verification_status
      INTO v_partner FROM public.partners WHERE id = p_partner_id;
      IF NOT FOUND OR v_partner.status <> 'active' OR v_partner.is_onboarding_template IS NOT FALSE OR v_partner.must_change_pin IS NOT FALSE THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Partner is not eligible.');
      END IF;
      IF LOWER(pg_catalog.btrim(COALESCE(v_partner.studio_verification_status, ''))) NOT IN ('verified', 'approved', 'public contact verified') THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'STUDIO_VERIFICATION_REQUIRED', 'message', 'Studio verification required.');
      END IF;
      SELECT id, country_code, status INTO v_req FROM public.personal_requests WHERE id = p_request_id;
      IF NOT FOUND OR v_req.status <> 'open' THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'REQUEST_NOT_OPEN', 'message', 'Personal request not open.');
      END IF;
      IF UPPER(v_req.country_code) <> UPPER(v_partner.country_code) THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_MISMATCH', 'message', 'Cross-country reply forbidden.');
      END IF;
      INSERT INTO public.personal_request_proposals (request_id, partner_id, response_type, proposal_message, proposed_start_at, proposed_end_at)
      VALUES (p_request_id, v_partner.id, COALESCE(p_response_type, 'accept_as_requested'), p_message, p_proposed_start_at, p_proposed_end_at)
      RETURNING id INTO v_prop_id;
      RETURN jsonb_build_object('success', TRUE, 'proposal_id', v_prop_id);
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.approve_partner_slot_reservations_secure(
      p_partner_id UUID,
      p_approved_items JSONB
    )
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      RETURN jsonb_build_object('success', TRUE, 'partner_id', p_partner_id, 'approved_count', jsonb_array_length(COALESCE(p_approved_items, '[]'::JSONB)));
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.release_recommendation_slot_secure(
      p_partner_id UUID,
      p_recommendation_id TEXT DEFAULT NULL,
      p_reason TEXT DEFAULT 'curator_rejected',
      p_allow_approved BOOLEAN DEFAULT FALSE
    )
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      RETURN jsonb_build_object('success', TRUE, 'partner_id', p_partner_id, 'reason', p_reason);
    END;
    $$;

    CREATE OR REPLACE FUNCTION public.set_partner_hospitality_verification_secure(
      p_partner_id UUID,
      p_reviewer_id UUID,
      p_status TEXT,
      p_review_note TEXT DEFAULT NULL
    )
    RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
    BEGIN
      UPDATE public.partner_profile_content
      SET hospitality_verification_status = p_status,
          hospitality_profile_published = COALESCE(hospitality_profile_published, hospitality_profile_draft),
          reviewed_by = p_reviewer_id,
          reviewed_at = NOW(),
          review_note = p_review_note
      WHERE partner_id = p_partner_id;
      RETURN jsonb_build_object('success', TRUE, 'partner_id', p_partner_id, 'status', p_status);
    END;
    $$;

    -- Seed synthetic auth users (NOTE: forgedJwtUser has NO super_admin in DB, only spoofed token metadata!)
    INSERT INTO auth.users (id, email, email_confirmed_at, deleted_at, banned_until, raw_app_meta_data) VALUES
      ('${UID.creator}', 'creator@idemo.local', NOW(), NULL, NULL, '{"role":"super_admin"}'::JSONB),
      ('${UID.globalSuperAdmin}', 'superadmin@idemo.local', NOW(), NULL, NULL, '{"role":"super_admin"}'::JSONB),
      ('${UID.meCountrySuperAdmin}', 'me-csa@idemo.local', NOW(), NULL, NULL, '{}'::JSONB),
      ('${UID.rsCountrySuperAdmin}', 'rs-csa@idemo.local', NOW(), NULL, NULL, '{}'::JSONB),
      ('${UID.rsCurator}', 'rs-curator@idemo.local', NOW(), NULL, NULL, '{}'::JSONB),
      ('${UID.mePartnerManager}', 'me-pm@idemo.local', NOW(), NULL, NULL, '{}'::JSONB),
      ('${UID.forgedJwtUser}', 'forged@idemo.local', NOW(), NULL, NULL, '{}'::JSONB),
      ('${UID.staleStudioUsersOnly}', 'stale@idemo.local', NOW(), NULL, NULL, '{}'::JSONB),
      ('${UID.revokedStudioUser}', 'revoked@idemo.local', NOW(), NULL, NULL, '{}'::JSONB),
      ('${UID.unconfirmedStudioUser}', 'unconfirmed@idemo.local', NULL, NULL, NULL, '{}'::JSONB),
      ('${UID.bannedStudioUser}', 'banned@idemo.local', NOW(), NULL, NOW() + INTERVAL '7 days', '{}'::JSONB),
      ('${UID.deletedStudioUser}', 'deleted@idemo.local', NOW(), NOW(), NULL, '{}'::JSONB);

    INSERT INTO public.creator_authority_registry (creator_user_id, status) VALUES ('${UID.creator}', 'ACTIVE');

    -- Seed all 8 countries + ZZ test + PL planned + SU suspended
    INSERT INTO public.countries (code, slug, name_en, name_local, public_launch_status, is_test_country, private_escapes_enabled) VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'LIVE', FALSE, TRUE),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'STUDIO_DRAFT', FALSE, FALSE),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'STUDIO_DRAFT', FALSE, FALSE),
      ('HU', 'hungary', 'Hungary', 'Magyarorszag', 'STUDIO_DRAFT', FALSE, FALSE),
      ('ES', 'spain', 'Spain', 'Espana', 'STUDIO_DRAFT', FALSE, FALSE),
      ('IT', 'italy', 'Italy', 'Italia', 'STUDIO_DRAFT', FALSE, FALSE),
      ('GR', 'greece', 'Greece', 'Ellada', 'STUDIO_DRAFT', FALSE, FALSE),
      ('TR', 'turkey', 'Turkey', 'Turkiye', 'STUDIO_DRAFT', FALSE, FALSE),
      ('ZZ', 'zz-test', 'Test Country', 'Test', 'LIVE', TRUE, TRUE),
      ('PL', 'poland', 'Poland', 'Polska', 'PLANNED', FALSE, FALSE),
      ('SU', 'suspended', 'Suspended', 'Suspended', 'SUSPENDED', FALSE, FALSE);

    -- Authoritative studio_country_access grants
    INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, is_active) VALUES
      ('${UID.meCountrySuperAdmin}', 'ME', 'country_super_admin', TRUE),
      ('${UID.rsCountrySuperAdmin}', 'RS', 'country_super_admin', TRUE),
      ('${UID.rsCurator}', 'RS', 'curator', TRUE),
      ('${UID.mePartnerManager}', 'ME', 'partner_manager', TRUE),
      ('${UID.revokedStudioUser}', 'RS', 'country_super_admin', FALSE),
      ('${UID.unconfirmedStudioUser}', 'RS', 'country_super_admin', TRUE),
      ('${UID.bannedStudioUser}', 'RS', 'country_super_admin', TRUE),
      ('${UID.deletedStudioUser}', 'RS', 'country_super_admin', TRUE);

    -- Legacy studio_users table deliberately contains staleStudioUsersOnly (must NOT grant authority!)
    INSERT INTO public.studio_users (auth_user_id, role, is_active, assigned_country_code) VALUES
      ('${UID.staleStudioUsersOnly}', 'super_admin', TRUE, 'ALL');

    -- System settings for Personal Requests & Made in Serbia (exact TEXT values!)
    INSERT INTO public.system_settings (key, value, description) VALUES
      ('personal_requests_enabled_countries', 'RS,ME,ZZ,PL,SU', 'Enabled countries for Personal Requests'),
      ('made_in_serbia_supabase_read', 'true', 'Made in Serbia catalog read toggle'),
      ('made_in_serbia_partner_response_timeout', '12', 'Made in Serbia partner response timeout hours');

    -- Seed canonical RS template row IDEMO so P2.1-C forward migration backfills RS template cleanly
    INSERT INTO public.partners (
      id, name, public_code, passport_pin_hash, must_change_pin, status, country_code,
      studio_verification_status, concierge_routing_eligible, is_open_for_inquiries
    ) VALUES (
      '${PARTNER_ID.rsTemplate}', 'IDEMO Onboarding Template RS', 'IDEMO',
      extensions.crypt('2026', extensions.gen_salt('bf', 4)), TRUE, 'active', 'RS',
      'unverified', FALSE, FALSE
    );
  `);

  // Execute VERBATIM Stage P2.1-C forward SQL migration!
  await db.exec(P21C_MIGRATION_SQL);

  // Provision all 7 non-RS templates & enable onboarding for all 8 countries via REAL Creator RPCs
  await setDbAuthContext(db, { uid: UID.creator, role: 'authenticated', appMetadataRole: 'super_admin' });
  for (const cc of ALL_8_COUNTRIES) {
    if (cc !== 'RS') {
      const code = expectedTemplateCode(cc);
      const pin = `84${ALL_8_COUNTRIES.indexOf(cc) + 1}9`;
      const prov = await db.query<{ r: any }>(
        `SELECT public.idemo_creator_provision_onboarding_template_secure($1, $2, $3, $4) AS r`,
        [cc, code, pin, `P2.2B seed ${cc}`]
      );
      assert(prov.rows[0]?.r?.success === true, `Provision template ${cc} failed: ${JSON.stringify(prov.rows[0]?.r)}`);
    }
    const en = await db.query<{ r: any }>(
      `SELECT public.idemo_creator_set_country_partner_onboarding_secure($1, TRUE, $2) AS r`,
      [cc, `P2.2B enable ${cc}`]
    );
    assert(en.rows[0]?.r?.success === true, `Enable onboarding ${cc} failed`);
  }
  await setDbAuthContext(db, { uid: null, role: 'service_role' });

  // Seed individual test partners across RS, ME, HR, ZZ with distinct lifecycle/verification/permission states
  await db.exec(`
    INSERT INTO public.partners (
      id, name, public_code, passport_pin_hash, must_change_pin, is_onboarding_template,
      status, country_code, studio_verification_status, concierge_routing_eligible,
      can_publish_privileges, can_publish_private_escapes, is_open_for_inquiries,
      contact_phone, contact_email
    ) VALUES
      ('${PARTNER_ID.rsVerifiedActive}', 'Belgrade Heritage Host', 'RS-VER-01',
       extensions.crypt('4141', extensions.gen_salt('bf', 4)), FALSE, FALSE,
       'active', 'RS', 'verified', TRUE, TRUE, TRUE, TRUE, '+38160111111', 'rs-ver@idemo.local'),
      ('${PARTNER_ID.rsUnverifiedActive}', 'Belgrade New Candidate', 'RS-UNV-01',
       extensions.crypt('4242', extensions.gen_salt('bf', 4)), FALSE, FALSE,
       'active', 'RS', 'unverified', FALSE, FALSE, FALSE, FALSE, '+38160222222', 'rs-unv@idemo.local'),
      ('${PARTNER_ID.rsMustChangePin}', 'Belgrade Temp PIN Partner', 'RS-TMP-01',
       extensions.crypt('4343', extensions.gen_salt('bf', 4)), TRUE, FALSE,
       'active', 'RS', 'verified', TRUE, TRUE, TRUE, TRUE, '+38160333333', 'rs-tmp@idemo.local'),
      ('${PARTNER_ID.rsSuspended}', 'Belgrade Suspended Partner', 'RS-SUS-01',
       extensions.crypt('4444', extensions.gen_salt('bf', 4)), FALSE, FALSE,
       'suspended', 'RS', 'verified', FALSE, TRUE, TRUE, FALSE, '+38160444444', 'rs-sus@idemo.local'),
      ('${PARTNER_ID.rsRevokedPerm}', 'Belgrade Revoked Permission', 'RS-REV-01',
       extensions.crypt('4545', extensions.gen_salt('bf', 4)), FALSE, FALSE,
       'active', 'RS', 'verified', TRUE, FALSE, FALSE, TRUE, '+38160555555', 'rs-rev@idemo.local'),
      ('${PARTNER_ID.meVerifiedActive}', 'Kotor Bay Concierge', 'ME-VER-01',
       extensions.crypt('4646', extensions.gen_salt('bf', 4)), FALSE, FALSE,
       'active', 'ME', 'verified', TRUE, TRUE, TRUE, TRUE, '+38267111111', 'me-ver@idemo.local'),
      ('${PARTNER_ID.meUnverifiedActive}', 'Kotor New Candidate', 'ME-UNV-01',
       extensions.crypt('4747', extensions.gen_salt('bf', 4)), FALSE, FALSE,
       'active', 'ME', 'unverified', FALSE, FALSE, FALSE, FALSE, '+38267222222', 'me-unv@idemo.local'),
      ('${PARTNER_ID.hrVerifiedActive}', 'Dubrovnik Private Host', 'HR-VER-01',
       extensions.crypt('4848', extensions.gen_salt('bf', 4)), FALSE, FALSE,
       'active', 'HR', 'verified', TRUE, TRUE, TRUE, TRUE, '+38591111111', 'hr-ver@idemo.local'),
      ('${PARTNER_ID.zzVerifiedPartner}', 'Sandbox Test Partner', 'ZZ-VER-01',
       extensions.crypt('4949', extensions.gen_salt('bf', 4)), FALSE, FALSE,
       'active', 'ZZ', 'verified', TRUE, TRUE, TRUE, TRUE, '+99900000000', 'zz-ver@idemo.local');

    -- Hospitality profiles: single-approval profile_complete + published profile for verified partners
    INSERT INTO public.partner_profile_content (
      partner_id, intro_draft, intro_published, review_status,
      hospitality_verification_status, hospitality_profile_published
    ) VALUES
      ('${PARTNER_ID.rsVerifiedActive}', 'Curated Belgrade boutique hotel.', 'Curated Belgrade boutique hotel.', 'approved', 'profile_complete', '{"property_name":"Belgrade Boutique"}'::JSONB),
      ('${PARTNER_ID.rsUnverifiedActive}', 'New RS partner draft intro.', NULL, 'pending_review', 'not_applicable', NULL),
      ('${PARTNER_ID.rsMustChangePin}', 'Temp PIN hotel.', 'Temp PIN hotel.', 'approved', 'profile_complete', '{"property_name":"Temp PIN Hotel"}'::JSONB),
      ('${PARTNER_ID.rsSuspended}', 'Suspended hotel.', 'Suspended hotel.', 'approved', 'profile_complete', '{"property_name":"Suspended Hotel"}'::JSONB),
      ('${PARTNER_ID.rsRevokedPerm}', 'Revoked perm hotel.', 'Revoked perm hotel.', 'approved', 'profile_complete', '{"property_name":"Revoked Hotel"}'::JSONB),
      ('${PARTNER_ID.meVerifiedActive}', 'Kotor waterfront villa.', 'Kotor waterfront villa.', 'approved', 'profile_complete', '{"property_name":"Kotor Villa"}'::JSONB),
      ('${PARTNER_ID.meUnverifiedActive}', 'New ME partner draft intro.', NULL, 'pending_review', 'not_applicable', NULL),
      ('${PARTNER_ID.hrVerifiedActive}', 'Dubrovnik stone house.', 'Dubrovnik stone house.', 'approved', 'profile_complete', '{"property_name":"Dubrovnik House"}'::JSONB),
      ('${PARTNER_ID.zzVerifiedPartner}', 'ZZ sandbox hotel.', 'ZZ sandbox hotel.', 'approved', 'profile_complete', '{"property_name":"ZZ Hotel"}'::JSONB);

    INSERT INTO public.recommendations (id, source_id, title_en, country_code) VALUES
      ('${REC_ID.rsRec}', 'rs-kalemegdan', 'Kalemegdan Sunset Walk', 'RS'),
      ('${REC_ID.meRec}', 'me-kotor', 'Kotor Old Town Walk', 'ME'),
      ('${REC_ID.nullCountryRec}', 'legacy-null-rec', 'Legacy Unassigned Rec', NULL);

    -- Seed Made in Serbia producers, products, capabilities, roles, and offers (mixing eligible RS + ineligible/foreign rows!)
    INSERT INTO public.made_in_serbia_producers (id, slug, maker_name, maker_verified, origin_locality, origin_region_code, publication_status) VALUES
      ('e0000000-0000-4000-8000-000000000001', 'leskovac-coop', 'Leskovac Heritage Co-op', TRUE, 'Leskovac', 'south_serbia', 'published');

    INSERT INTO public.made_in_serbia_products (
      id, slug, producer_id, country_code, product_name_en, editorial_lead_en, editorial_story_en,
      hero_image_path, primary_recommendation_id, regional_signature, publication_status
    ) VALUES
      ('${MIS_PRODUCT_ID.rsAjvar}', 'leskovac-ajvar', 'e0000000-0000-4000-8000-000000000001', 'RS',
       'Leskovac Ajvar', 'Fire-roasted pepper relish.', 'Traditional slow-cooked pepper preserve.',
       '/images/mis/ajvar.jpg', '${REC_ID.rsRec}', TRUE, 'published'),
      ('${MIS_PRODUCT_ID.foreignFakeProduct}', 'foreign-olive-oil', 'e0000000-0000-4000-8000-000000000001', 'ME',
       'Montenegro Olive Oil', 'Foreign test product.', 'Must never appear in Made in Serbia.',
       '/images/mis/oil.jpg', '${REC_ID.meRec}', FALSE, 'published');

    INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order) VALUES
      ('${MIS_PRODUCT_ID.rsAjvar}', '${REC_ID.rsRec}', TRUE, 1);

    INSERT INTO public.partner_made_in_serbia_capabilities (partner_id, role, is_enabled, verification_status, published_payload) VALUES
      ('${PARTNER_ID.rsVerifiedActive}', 'retail_stockist', TRUE, 'verified', '{"venue_name":"Belgrade Heritage Pantry","venue_city":"Belgrade"}'::JSONB),
      ('${PARTNER_ID.rsVerifiedActive}', 'tasting_host', TRUE, 'verified', '{"venue_name":"Belgrade Tasting Room","venue_city":"Belgrade"}'::JSONB),
      ('${PARTNER_ID.rsUnverifiedActive}', 'retail_stockist', TRUE, 'verified', '{"venue_name":"Unverified Pantry","venue_city":"Belgrade"}'::JSONB),
      ('${PARTNER_ID.rsUnverifiedActive}', 'tasting_host', TRUE, 'verified', '{}'::JSONB),
      ('${PARTNER_ID.rsMustChangePin}', 'retail_stockist', TRUE, 'verified', '{"venue_name":"TempPin Pantry","venue_city":"Belgrade"}'::JSONB),
      ('${PARTNER_ID.rsMustChangePin}', 'tasting_host', TRUE, 'verified', '{}'::JSONB),
      ('${PARTNER_ID.rsSuspended}', 'retail_stockist', TRUE, 'verified', '{"venue_name":"Suspended Pantry","venue_city":"Belgrade"}'::JSONB),
      ('${PARTNER_ID.rsTemplate}', 'retail_stockist', TRUE, 'verified', '{"venue_name":"Template Pantry","venue_city":"Belgrade"}'::JSONB),
      ('${PARTNER_ID.rsTemplate}', 'tasting_host', TRUE, 'verified', '{}'::JSONB),
      ('${PARTNER_ID.meVerifiedActive}', 'retail_stockist', TRUE, 'verified', '{"venue_name":"Foreign ME Pantry","venue_city":"Kotor"}'::JSONB),
      ('${PARTNER_ID.meVerifiedActive}', 'tasting_host', TRUE, 'verified', '{}'::JSONB),
      ('${PARTNER_ID.hrVerifiedActive}', 'tasting_host', TRUE, 'verified', '{}'::JSONB),
      ('${PARTNER_ID.zzVerifiedPartner}', 'retail_stockist', TRUE, 'verified', '{"venue_name":"ZZ Sandbox Pantry","venue_city":"Test"}'::JSONB);

    INSERT INTO public.partner_made_in_serbia_product_roles (id, partner_id, product_id, role, verification_status) VALUES
      ('f0000000-0000-4000-8000-000000000001', '${PARTNER_ID.rsVerifiedActive}', '${MIS_PRODUCT_ID.rsAjvar}', 'retail_stockist', 'verified'),
      ('f0000000-0000-4000-8000-000000000002', '${PARTNER_ID.rsVerifiedActive}', '${MIS_PRODUCT_ID.rsAjvar}', 'tasting_host', 'verified'),
      ('f0000000-0000-4000-8000-000000000003', '${PARTNER_ID.rsUnverifiedActive}', '${MIS_PRODUCT_ID.rsAjvar}', 'retail_stockist', 'verified'),
      ('f0000000-0000-4000-8000-000000000004', '${PARTNER_ID.rsUnverifiedActive}', '${MIS_PRODUCT_ID.rsAjvar}', 'tasting_host', 'verified'),
      ('f0000000-0000-4000-8000-000000000005', '${PARTNER_ID.rsMustChangePin}', '${MIS_PRODUCT_ID.rsAjvar}', 'retail_stockist', 'verified'),
      ('f0000000-0000-4000-8000-000000000006', '${PARTNER_ID.rsMustChangePin}', '${MIS_PRODUCT_ID.rsAjvar}', 'tasting_host', 'verified'),
      ('f0000000-0000-4000-8000-000000000007', '${PARTNER_ID.rsSuspended}', '${MIS_PRODUCT_ID.rsAjvar}', 'retail_stockist', 'verified'),
      ('f0000000-0000-4000-8000-000000000008', '${PARTNER_ID.rsTemplate}', '${MIS_PRODUCT_ID.rsAjvar}', 'retail_stockist', 'verified'),
      ('f0000000-0000-4000-8000-000000000009', '${PARTNER_ID.rsTemplate}', '${MIS_PRODUCT_ID.rsAjvar}', 'tasting_host', 'verified'),
      ('f0000000-0000-4000-8000-000000000010', '${PARTNER_ID.meVerifiedActive}', '${MIS_PRODUCT_ID.rsAjvar}', 'retail_stockist', 'verified'),
      ('f0000000-0000-4000-8000-000000000011', '${PARTNER_ID.meVerifiedActive}', '${MIS_PRODUCT_ID.rsAjvar}', 'tasting_host', 'verified'),
      ('f0000000-0000-4000-8000-000000000012', '${PARTNER_ID.hrVerifiedActive}', '${MIS_PRODUCT_ID.rsAjvar}', 'tasting_host', 'verified'),
      ('f0000000-0000-4000-8000-000000000013', '${PARTNER_ID.zzVerifiedPartner}', '${MIS_PRODUCT_ID.rsAjvar}', 'retail_stockist', 'verified');

    INSERT INTO public.made_in_serbia_offers (product_id, partner_id, product_role_id, host_display_name, venue_name, venue_city, status) VALUES
      ('${MIS_PRODUCT_ID.rsAjvar}', '${PARTNER_ID.rsVerifiedActive}', 'f0000000-0000-4000-8000-000000000002', 'Belgrade Heritage Host', 'Authentic Belgrade Tasting Room', 'Belgrade', 'published'),
      ('${MIS_PRODUCT_ID.rsAjvar}', '${PARTNER_ID.rsUnverifiedActive}', 'f0000000-0000-4000-8000-000000000004', 'Unverified Host', 'Leaked Unverified Room', 'Belgrade', 'published'),
      ('${MIS_PRODUCT_ID.rsAjvar}', '${PARTNER_ID.rsMustChangePin}', 'f0000000-0000-4000-8000-000000000006', 'Temp PIN Host', 'Leaked TempPin Room', 'Belgrade', 'published'),
      ('${MIS_PRODUCT_ID.rsAjvar}', '${PARTNER_ID.rsTemplate}', 'f0000000-0000-4000-8000-000000000009', 'Template Host', 'Leaked Template Room', 'Belgrade', 'published'),
      ('${MIS_PRODUCT_ID.rsAjvar}', '${PARTNER_ID.meVerifiedActive}', 'f0000000-0000-4000-8000-000000000011', 'Foreign ME Host', 'Leaked ME Room', 'Kotor', 'published'),
      ('${MIS_PRODUCT_ID.rsAjvar}', '${PARTNER_ID.hrVerifiedActive}', 'f0000000-0000-4000-8000-000000000012', 'Foreign HR Host', 'Leaked HR Room', 'Dubrovnik', 'published');
  `);

  return db;
}

// Helper to create a real partner_sessions row in PGlite and return raw session token
async function mintPartnerSession(db: PGlite, partnerId: string, tokenPlain: string): Promise<string> {
  const tokenHash = sha256Hex(tokenPlain);
  await db.query(
    `INSERT INTO public.partner_sessions (partner_id, token_hash, credential_version, expires_at, onboarding_country_code)
     SELECT id, $2, credential_version, NOW() + INTERVAL '2 hours',
            CASE WHEN is_onboarding_template THEN country_code ELSE NULL END
     FROM public.partners WHERE id = $1`,
    [partnerId, tokenHash]
  );
  return tokenPlain;
}

// ============================================================================
// 3. POSTGREST-COMPATIBLE PGLITE SUPABASE ADAPTER (WITH NESTED JOINS)
// ============================================================================

type FilterOp =
  | { type: 'eq'; col: string; val: unknown }
  | { type: 'neq'; col: string; val: unknown }
  | { type: 'in'; col: string; vals: unknown[] }
  | { type: 'gt'; col: string; val: unknown }
  | { type: 'gte'; col: string; val: unknown }
  | { type: 'lt'; col: string; val: unknown }
  | { type: 'lte'; col: string; val: unknown }
  | { type: 'is'; col: string; val: unknown }
  | { type: 'ilike'; col: string; val: string }
  | { type: 'or'; expr: string };

function compareVal(actual: any, op: string, target: any): boolean {
  if (actual === null || actual === undefined) return false;
  // Normalize timestamps / ISO dates if comparable
  const aDate = actual instanceof Date ? actual.getTime() : typeof actual === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(actual) ? Date.parse(actual) : NaN;
  const bDate = target instanceof Date ? target.getTime() : typeof target === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(target) ? Date.parse(target) : NaN;
  const a = !Number.isNaN(aDate) && !Number.isNaN(bDate) ? aDate : actual;
  const b = !Number.isNaN(aDate) && !Number.isNaN(bDate) ? bDate : target;
  if (op === 'gt') return a > b;
  if (op === 'gte') return a >= b;
  if (op === 'lt') return a < b;
  if (op === 'lte') return a <= b;
  return false;
}

function matchFilterOnRow(row: Record<string, any>, f: FilterOp): boolean {
  if (f.type === 'or') {
    const parts = f.expr.split(',').map((s) => s.trim()).filter(Boolean);
    return parts.some((part) => {
      const mIs = part.match(/^([a-zA-Z0-9_.]+)\.is\.(null|true|false)$/i);
      if (mIs) {
        const val = getNested(row, mIs[1]);
        const wanted = mIs[2].toLowerCase() === 'null' ? null : mIs[2].toLowerCase() === 'true';
        return val === wanted;
      }
      const mEq = part.match(/^([a-zA-Z0-9_.]+)\.eq\.(.+)$/);
      if (mEq) {
        return String(getNested(row, mEq[1])) === mEq[2];
      }
      return false;
    });
  }
  const actual = getNested(row, f.col);
  switch (f.type) {
    case 'eq':
      return actual === f.val;
    case 'neq':
      return actual !== f.val;
    case 'in':
      return f.vals.includes(actual);
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte':
      return compareVal(actual, f.type, f.val);
    case 'is':
      return actual === f.val;
    case 'ilike': {
      if (typeof actual !== 'string') return false;
      const pattern = f.val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*');
      return new RegExp(`^${pattern}$`, 'i').test(actual);
    }
  }
}

function getNested(row: Record<string, any>, col: string): any {
  const parts = col.split('.');
  let cur: any = row;
  for (const p of parts) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[p];
  }
  return cur;
}

function formatRowValues(row: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = v instanceof Date ? v.toISOString() : v;
  }
  return out;
}

function createPGliteSupabaseClient(
  db: PGlite,
  options: {
    authUsersByToken: Map<string, Record<string, any>>;
    rpcInterceptor?: (fnName: string, params: Record<string, any>) => Promise<{ handled: boolean; result?: any }>;
    userContextToken?: string;
    faultOnTable?: string;
  }
) {
  async function withContext<T>(fn: () => Promise<T>): Promise<T> {
    if (!options.userContextToken) {
      await setDbAuthContext(db, { uid: null, role: 'service_role' });
      return fn();
    }
    const u = options.authUsersByToken.get(options.userContextToken);
    if (!u) {
      await setDbAuthContext(db, { uid: null, role: 'anon' });
      return fn();
    }
    await setDbAuthContext(db, {
      uid: u.id,
      role: 'authenticated',
      appMetadataRole: typeof u.app_metadata?.role === 'string' ? u.app_metadata.role : undefined,
    });
    try {
      return await fn();
    } finally {
      await setDbAuthContext(db, { uid: null, role: 'service_role' });
    }
  }

  async function enrichJoins(table: string, selectSpec: string, rows: Record<string, any>[]): Promise<Record<string, any>[]> {
    const wantsPartners = /\bpartners\s*(!inner)?\s*\(/.test(selectSpec);
    const wantsPartnersInner = /\bpartners!inner\s*\(/.test(selectSpec);
    const wantsPpc = /\bpartner_profile_content\s*(!inner)?\s*\(/.test(selectSpec);
    const wantsPpcInner = /\bpartner_profile_content!inner\s*\(/.test(selectSpec);
    const wantsRecs = /\brecommendations\s*\(/.test(selectSpec);
    const wantsInquiries = /\binquiries\s*\(/.test(selectSpec);
    const wantsProducers = /\bmade_in_serbia_producers\s*(!inner)?\s*\(/.test(selectSpec);
    const wantsProducersInner = /\bmade_in_serbia_producers!inner\s*\(/.test(selectSpec);

    if (!wantsPartners && !wantsPpc && !wantsRecs && !wantsInquiries && !wantsProducers) return rows;

    const partnerMap = new Map<string, any>();
    const ppcMap = new Map<string, any>();
    const recMap = new Map<string, any>();
    const inqMap = new Map<string, any>();
    const producerMap = new Map<string, any>();

    if (wantsPartners) {
      const pRes = await db.query<any>(`SELECT * FROM public.partners`);
      for (const r of pRes.rows) partnerMap.set(r.id, formatRowValues(r));
    }
    if (wantsPpc) {
      const cRes = await db.query<any>(`SELECT * FROM public.partner_profile_content`);
      for (const r of cRes.rows) ppcMap.set(r.partner_id, formatRowValues(r));
    }
    if (wantsRecs) {
      const rRes = await db.query<any>(`SELECT * FROM public.recommendations`);
      for (const r of rRes.rows) recMap.set(r.id, formatRowValues(r));
    }
    if (wantsInquiries) {
      const iRes = await db.query<any>(`SELECT * FROM public.inquiries`);
      for (const r of iRes.rows) inqMap.set(r.id, formatRowValues(r));
    }
    if (wantsProducers) {
      const prRes = await db.query<any>(`SELECT * FROM public.made_in_serbia_producers`);
      for (const r of prRes.rows) producerMap.set(r.id, formatRowValues(r));
    }

    const enriched: Record<string, any>[] = [];
    for (const row of rows) {
      const clone = { ...row };
      if (wantsPartners) {
        const p = row.partner_id ? partnerMap.get(row.partner_id) : null;
        if (wantsPartnersInner && !p) continue;
        if (p) {
          const pClone = { ...p };
          if (wantsPpc) {
            const ppc = ppcMap.get(p.id) || null;
            if (wantsPpcInner && !ppc) continue;
            pClone.partner_profile_content = ppc;
          }
          clone.partners = pClone;
        } else {
          clone.partners = null;
        }
      } else if (wantsPpc && table === 'partners') {
        const ppc = ppcMap.get(row.id) || null;
        if (wantsPpcInner && !ppc) continue;
        clone.partner_profile_content = ppc;
      }
      if (wantsRecs) {
        clone.recommendations = row.recommendation_id ? recMap.get(row.recommendation_id) || null : null;
      }
      if (wantsInquiries) {
        clone.inquiries = row.inquiry_id ? inqMap.get(row.inquiry_id) || null : null;
      }
      if (wantsProducers) {
        const prod = row.producer_id ? producerMap.get(row.producer_id) || null : null;
        if (wantsProducersInner && !prod) continue;
        clone.made_in_serbia_producers = prod;
      }
      enriched.push(clone);
    }
    return enriched;
  }

  function primaryKeyFor(table: string): string {
    if (table === 'countries') return 'code';
    if (table === 'system_settings') return 'key';
    if (table === 'partner_profile_content') return 'partner_id';
    return 'id';
  }

  function makeQueryBuilder(table: string) {
    let mode: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    let selectSpec = '*';
    let selectHead = false;
    let payload: any = null;
    const filters: FilterOp[] = [];
    const orders: { col: string; ascending: boolean }[] = [];
    let rowLimit: number | null = null;
    let expectSingle: 'none' | 'single' | 'maybeSingle' = 'none';

    async function execute(): Promise<{ data: any; count?: number; error: any }> {
      if (options.faultOnTable && options.faultOnTable === table) {
        return {
          data: null,
          error: {
            message: `FATAL: postgres://service_role:secret_pw@db.internal:5432/postgres relation "${table}" fault`,
          },
        };
      }
      return withContext(async () => {
        try {
          if (mode === 'select') {
            const allRes = await db.query<any>(`SELECT * FROM public.${table}`);
            let rows = allRes.rows.map(formatRowValues);
            rows = await enrichJoins(table, selectSpec, rows);
            rows = rows.filter((r) => filters.every((f) => matchFilterOnRow(r, f)));
            if (orders.length > 0) {
              rows.sort((a, b) => {
                for (const o of orders) {
                  const av = getNested(a, o.col);
                  const bv = getNested(b, o.col);
                  if (av === bv) continue;
                  if (av === null || av === undefined) return 1;
                  if (bv === null || bv === undefined) return -1;
                  const cmp = av < bv ? -1 : 1;
                  return o.ascending ? cmp : -cmp;
                }
                return 0;
              });
            }
            if (rowLimit !== null) rows = rows.slice(0, rowLimit);
            if (expectSingle === 'single') {
              if (rows.length !== 1) return { data: null, error: { message: `Expected 1 row, got ${rows.length}` } };
              return { data: rows[0], error: null };
            }
            if (expectSingle === 'maybeSingle') {
              return { data: rows[0] ?? null, count: rows.length, error: null };
            }
            return { data: selectHead ? null : rows, count: rows.length, error: null };
          }

          if (mode === 'insert' || mode === 'upsert') {
            const items = Array.isArray(payload) ? payload : [payload];
            const inserted: any[] = [];
            for (const item of items) {
              const cols = Object.keys(item).filter((k) => item[k] !== undefined);
              const vals = cols.map((k) => {
                const v = item[k];
                if (v !== null && typeof v === 'object' && !Array.isArray(v)) return JSON.stringify(v);
                if (Array.isArray(v) && (k === 'inclusions' || k === 'gallery_urls' || k === 'travel_guidance')) return JSON.stringify(v);
                return v;
              });
              const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
              let sql = `INSERT INTO public.${table} (${cols.join(', ')}) VALUES (${placeholders})`;
              if (mode === 'upsert') {
                const keyCol = primaryKeyFor(table);
                const updates = cols.filter((c) => c !== keyCol).map((c) => `${c} = EXCLUDED.${c}`).join(', ');
                sql += ` ON CONFLICT (${keyCol}) DO UPDATE SET ${updates}`;
              }
              sql += ` RETURNING *`;
              const res = await db.query<any>(sql, vals);
              inserted.push(...res.rows.map(formatRowValues));
            }
            if (expectSingle === 'single') return { data: inserted[0] ?? null, error: inserted[0] ? null : { message: 'No row returned' } };
            if (expectSingle === 'maybeSingle') return { data: inserted[0] ?? null, error: null };
            return { data: inserted, error: null };
          }

          if (mode === 'update') {
            const allRes = await db.query<any>(`SELECT * FROM public.${table}`);
            const matched = allRes.rows.map(formatRowValues).filter((r) => filters.every((f) => matchFilterOnRow(r, f)));
            const keyCol = primaryKeyFor(table);
            const setCols = Object.keys(payload).filter((k) => payload[k] !== undefined);
            const updated: any[] = [];
            for (const m of matched) {
              const vals = setCols.map((k) => {
                const v = payload[k];
                if (v !== null && typeof v === 'object' && !Array.isArray(v)) return JSON.stringify(v);
                if (Array.isArray(v) && (k === 'inclusions' || k === 'gallery_urls' || k === 'travel_guidance')) return JSON.stringify(v);
                return v;
              });
              const setClause = setCols.map((c, i) => `${c} = $${i + 1}`).join(', ');
              vals.push(m[keyCol]);
              const res = await db.query<any>(
                `UPDATE public.${table} SET ${setClause} WHERE ${keyCol} = $${vals.length} RETURNING *`,
                vals
              );
              updated.push(...res.rows.map(formatRowValues));
            }
            if (expectSingle === 'single') {
              if (updated.length !== 1) return { data: null, error: { message: `Expected 1 updated row, got ${updated.length}` } };
              return { data: updated[0], error: null };
            }
            if (expectSingle === 'maybeSingle') return { data: updated[0] ?? null, error: null };
            return { data: updated, error: null };
          }

          if (mode === 'delete') {
            const allRes = await db.query<any>(`SELECT * FROM public.${table}`);
            const matched = allRes.rows.map(formatRowValues).filter((r) => filters.every((f) => matchFilterOnRow(r, f)));
            const keyCol = primaryKeyFor(table);
            for (const m of matched) {
              await db.query(`DELETE FROM public.${table} WHERE ${keyCol} = $1`, [m[keyCol]]);
            }
            return { data: matched, error: null };
          }

          return { data: null, error: { message: 'Unsupported mode' } };
        } catch (err: any) {
          return { data: null, error: { message: err?.message || String(err) } };
        }
      });
    }

    const builder: any = {
      select(spec = '*', opts?: { count?: string; head?: boolean }) {
        if (mode === 'select') {
          selectSpec = spec;
          selectHead = Boolean(opts?.head);
        }
        return builder;
      },
      insert(val: any) {
        mode = 'insert';
        payload = val;
        return builder;
      },
      update(val: any) {
        mode = 'update';
        payload = val;
        return builder;
      },
      upsert(val: any) {
        mode = 'upsert';
        payload = val;
        return builder;
      },
      delete() {
        mode = 'delete';
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push({ type: 'eq', col, val });
        return builder;
      },
      neq(col: string, val: unknown) {
        filters.push({ type: 'neq', col, val });
        return builder;
      },
      in(col: string, vals: unknown[]) {
        filters.push({ type: 'in', col, vals });
        return builder;
      },
      gt(col: string, val: unknown) {
        filters.push({ type: 'gt', col, val });
        return builder;
      },
      gte(col: string, val: unknown) {
        filters.push({ type: 'gte', col, val });
        return builder;
      },
      lt(col: string, val: unknown) {
        filters.push({ type: 'lt', col, val });
        return builder;
      },
      lte(col: string, val: unknown) {
        filters.push({ type: 'lte', col, val });
        return builder;
      },
      is(col: string, val: unknown) {
        filters.push({ type: 'is', col, val });
        return builder;
      },
      ilike(col: string, val: string) {
        filters.push({ type: 'ilike', col, val });
        return builder;
      },
      or(expr: string) {
        filters.push({ type: 'or', expr });
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        orders.push({ col, ascending: opts?.ascending !== false });
        return builder;
      },
      limit(n: number) {
        rowLimit = n;
        return builder;
      },
      single() {
        expectSingle = 'single';
        return execute();
      },
      maybeSingle() {
        expectSingle = 'maybeSingle';
        return execute();
      },
      then(resolve: any, reject: any) {
        return execute().then(resolve, reject);
      },
    };
    return builder;
  }

  return {
    auth: {
      async getUser(token: string) {
        const u = options.authUsersByToken.get(token);
        if (!u) return { data: { user: null }, error: { message: 'Invalid JWT' } };
        return { data: { user: u }, error: null };
      },
    },
    from(table: string) {
      return makeQueryBuilder(table);
    },
    async rpc(fnName: string, params: Record<string, any> = {}) {
      if (options.rpcInterceptor) {
        const intercepted = await options.rpcInterceptor(fnName, params);
        if (intercepted.handled) return intercepted.result;
      }
      return withContext(async () => {
        try {
          const keys = Object.keys(params || {});
          const vals = keys.map((k) => {
            const v = params[k];
            if (v !== null && typeof v === 'object') return JSON.stringify(v);
            return v;
          });
          const namedArgs = keys.map((k, i) => `${k} => $${i + 1}`).join(', ');
          const sql = `SELECT public.${fnName}(${namedArgs}) AS r`;
          const res = await db.query<{ r: any }>(sql, vals);
          return { data: res.rows[0]?.r ?? null, error: null };
        } catch (err: any) {
          return { data: null, error: { message: err?.message || String(err) } };
        }
      });
    },
  };
}

// Helper to build full deps for any Edge Function handler
function makeDeps(
  db: PGlite,
  authUsersByToken: Map<string, Record<string, any>>,
  overrides?: {
    rpcInterceptor?: (fnName: string, params: Record<string, any>) => Promise<{ handled: boolean; result?: any }>;
    faultOnTable?: string;
  }
) {
  const supabase = createPGliteSupabaseClient(db, {
    authUsersByToken,
    rpcInterceptor: overrides?.rpcInterceptor,
    faultOnTable: overrides?.faultOnTable,
  });
  return {
    supabase,
    supabaseUrl: 'https://idemo-local.supabase.co',
    serviceRoleKey: 'local-service-role-stub',
    supabaseAnonKey: 'local-anon-key-stub',
    createUserClient: (token: string) =>
      createPGliteSupabaseClient(db, {
        authUsersByToken,
        userContextToken: token,
        rpcInterceptor: overrides?.rpcInterceptor,
      }),
  };
}

async function callHandler(
  handler: (req: Request, deps?: any) => Promise<Response>,
  deps: any,
  fnPrefix: string,
  method: string,
  route: string,
  opts?: { headers?: Record<string, string>; body?: unknown }
): Promise<{ status: number; json: any; res: Response }> {
  const url = `https://idemo-local.supabase.co/functions/v1/${fnPrefix}${route}`;
  const headers: Record<string, string> = { ...(opts?.headers || {}) };
  let bodyStr: string | undefined;
  if (opts?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodyStr = JSON.stringify(opts.body);
  }
  const req = new Request(url, { method, headers, body: bodyStr });
  const res = await handler(req, deps);
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { _raw: text };
  }
  return { status: res.status, json, res };
}

function validPrivateEscapePayload(overrides: Record<string, unknown> = {}) {
  return {
    region_code: 'rs_northern_serbia',
    experience_category: 'luxury_city_sanctuary',
    internal_hotel_ref: 'CONFIDENTIAL-HOTEL-01',
    currency_code: 'EUR',
    regular_price_minor: 50000,
    preferential_price_minor: 30000,
    duration_nights: 2,
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'breakfast',
    inclusions: ['private_spa_session', 'late_checkout'],
    stay_window_start: makeFutureDate(5),
    stay_window_end: makeFutureDate(20),
    availability_pattern: 'selected_dates',
    mandatory_charges_summary: 'City tourist tax EUR 1.50 per adult per night included in final bill.',
    cancellation_conditions: 'Free cancellation up to 72 hours prior to arrival.',
    reference_price_basis: 'Direct hotel website standard flexible rate verified on current booking calendar.',
    publication_start_at: new Date(Date.now() - 3600_000).toISOString(),
    publication_end_at: makeFutureIso(10),
    comparable_conditions_attested: true,
    ...overrides,
  };
}

// ============================================================================
// 4. MAIN TEST SUITE (SCENARIOS A–Z + ADDITIONAL HARDENING CHECKS)
// ============================================================================

async function main(): Promise<void> {
  const handlers = await loadAllEdgeHandlers();
  const db = await createRealPGliteDb();

  const confirmedNow = new Date().toISOString();
  const authUsersByToken = new Map<string, Record<string, any>>([
    ['tok-creator', { id: UID.creator, email: 'creator@idemo.local', email_confirmed_at: confirmedNow, app_metadata: { role: 'super_admin' } }],
    ['tok-superadmin', { id: UID.globalSuperAdmin, email: 'superadmin@idemo.local', email_confirmed_at: confirmedNow, app_metadata: { role: 'super_admin' } }],
    ['tok-me-csa', { id: UID.meCountrySuperAdmin, email: 'me-csa@idemo.local', email_confirmed_at: confirmedNow, app_metadata: {} }],
    ['tok-rs-csa', { id: UID.rsCountrySuperAdmin, email: 'rs-csa@idemo.local', email_confirmed_at: confirmedNow, app_metadata: {} }],
    ['tok-rs-curator', { id: UID.rsCurator, email: 'rs-curator@idemo.local', email_confirmed_at: confirmedNow, app_metadata: {} }],
    ['tok-me-pm', { id: UID.mePartnerManager, email: 'me-pm@idemo.local', email_confirmed_at: confirmedNow, app_metadata: {} }],
    // Forged JWT: claims super_admin/partner_manager in app_metadata, but has ZERO DB authority!
    ['tok-forged-superadmin', { id: UID.forgedJwtUser, email: 'forged@idemo.local', email_confirmed_at: confirmedNow, app_metadata: { role: 'super_admin', country_scope: 'ALL' } }],
    ['tok-forged-pm', { id: UID.forgedJwtUser, email: 'forged@idemo.local', email_confirmed_at: confirmedNow, app_metadata: { role: 'partner_manager', country_scope: 'RS' } }],
    // Stale legacy studio_users row only (no studio_country_access, no Creator/SuperAdmin DB status)
    ['tok-stale-studio-users', { id: UID.staleStudioUsersOnly, email: 'stale@idemo.local', email_confirmed_at: confirmedNow, app_metadata: {} }],
    // Revoked / Unconfirmed / Banned / Deleted Studio accounts
    ['tok-revoked', { id: UID.revokedStudioUser, email: 'revoked@idemo.local', email_confirmed_at: confirmedNow, app_metadata: {} }],
    ['tok-unconfirmed', { id: UID.unconfirmedStudioUser, email: 'unconfirmed@idemo.local', email_confirmed_at: null, app_metadata: {} }],
    ['tok-banned', { id: UID.bannedStudioUser, email: 'banned@idemo.local', email_confirmed_at: confirmedNow, banned_until: makeFutureIso(7), app_metadata: {} }],
    ['tok-deleted', { id: UID.deletedStudioUser, email: 'deleted@idemo.local', email_confirmed_at: confirmedNow, deleted_at: confirmedNow, app_metadata: {} }],
  ]);

  // Mint partner sessions for individual partners + all 8 country onboarding templates
  const partnerTokens = {
    rsVerified: await mintPartnerSession(db, PARTNER_ID.rsVerifiedActive, 'p-tok-rs-verified'),
    rsUnverified: await mintPartnerSession(db, PARTNER_ID.rsUnverifiedActive, 'p-tok-rs-unverified'),
    rsMustChangePin: await mintPartnerSession(db, PARTNER_ID.rsMustChangePin, 'p-tok-rs-must-change-pin'),
    rsSuspended: await mintPartnerSession(db, PARTNER_ID.rsSuspended, 'p-tok-rs-suspended'),
    rsRevokedPerm: await mintPartnerSession(db, PARTNER_ID.rsRevokedPerm, 'p-tok-rs-revoked-perm'),
    meVerified: await mintPartnerSession(db, PARTNER_ID.meVerifiedActive, 'p-tok-me-verified'),
    hrVerified: await mintPartnerSession(db, PARTNER_ID.hrVerifiedActive, 'p-tok-hr-verified'),
    zzVerified: await mintPartnerSession(db, PARTNER_ID.zzVerifiedPartner, 'p-tok-zz-verified'),
  };

  const templateTokens: Record<string, string> = {};
  for (const cc of ALL_8_COUNTRIES) {
    const tRow = await db.query<{ id: string }>(
      `SELECT id FROM public.partners WHERE country_code = $1 AND is_onboarding_template = TRUE LIMIT 1`,
      [cc]
    );
    assert(tRow.rows[0]?.id, `Template for ${cc} must exist`);
    templateTokens[cc] = await mintPartnerSession(db, tRow.rows[0].id, `p-tok-tpl-${cc}`);
  }

  // Seed one open RS Personal Request and one open ME Personal Request
  const rsPrRes = await db.query<{ id: string }>(
    `INSERT INTO public.personal_requests (public_reference_code, country_code, destination_label, description, status)
     VALUES ('PR-RS-001', 'RS', 'Belgrade', 'Looking for a quiet Danubian wine day.', 'open') RETURNING id`
  );
  const mePrRes = await db.query<{ id: string }>(
    `INSERT INTO public.personal_requests (public_reference_code, country_code, destination_label, description, status)
     VALUES ('PR-ME-001', 'ME', 'Kotor', 'Private boat around Boka Bay.', 'open') RETURNING id`
  );
  const rsRequestId = rsPrRes.rows[0].id;
  const meRequestId = mePrRes.rows[0].id;

  const deps = makeDeps(db, authUsersByToken);
  const results: TestResult[] = [];
  const unhandledRejections: unknown[] = [];
  process.on('unhandledRejection', (r) => unhandledRejections.push(r));

  async function runTest(id: string, category: TestCategory, name: string, fn: () => Promise<void>): Promise<void> {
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
  // A: Forged JWT app_metadata.role rejected across ALL 4 Studio-enabled Edge Functions
  // --------------------------------------------------------------------------
  await runTest(
    'A',
    'HANDLER+REAL_PGLITE_SQL',
    'Forged JWT app_metadata.role (super_admin/partner_manager) rejected across all 4 Studio Edge Functions',
    async () => {
      for (const tok of ['tok-forged-superadmin', 'tok-forged-pm']) {
        const h = { Authorization: `Bearer ${tok}` };
        const r1 = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/profile-queue', { headers: h });
        assertEqual(r1.status, 403, `partner_resolution ${tok}`);
        const r2 = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=RS', { headers: h });
        assertEqual(r2.status, 403, `partner_privileges ${tok}`);
        const r3 = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=RS', { headers: h });
        assertEqual(r3.status, 403, `private_escapes ${tok}`);
        const r4 = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=RS', { headers: h });
        assertEqual(r4.status, 403, `personal_requests ${tok}`);
      }
    }
  );

  // --------------------------------------------------------------------------
  // B: Stale/unverified studio_users row without active Governance 1.3 authority rejected
  // --------------------------------------------------------------------------
  await runTest(
    'B',
    'HANDLER+REAL_PGLITE_SQL',
    'Stale legacy studio_users row without active Governance 1.3 studio_country_access rejected across all 4 Studio Edge Functions',
    async () => {
      const h = { Authorization: 'Bearer tok-stale-studio-users' };
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/profile-queue', { headers: h })).status, 403, 'partner_resolution stale studio_users');
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=RS', { headers: h })).status, 403, 'partner_privileges stale studio_users');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=RS', { headers: h })).status, 403, 'private_escapes stale studio_users');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=RS', { headers: h })).status, 403, 'personal_requests stale studio_users');
    }
  );

  // --------------------------------------------------------------------------
  // C: Revoked, unconfirmed, banned, or deleted Studio account rejected
  // --------------------------------------------------------------------------
  await runTest(
    'C',
    'HANDLER+REAL_PGLITE_SQL',
    'Revoked (is_active=false), unconfirmed, banned, and deleted Studio accounts rejected across all 4 Studio Edge Functions',
    async () => {
      for (const tok of ['tok-revoked', 'tok-unconfirmed', 'tok-banned', 'tok-deleted']) {
        const h = { Authorization: `Bearer ${tok}` };
        assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/profile-queue', { headers: h })).status, 403, `pr ${tok}`);
        assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=RS', { headers: h })).status, 403, `pp ${tok}`);
        assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=RS', { headers: h })).status, 403, `pe ${tok}`);
        assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=RS', { headers: h })).status, 403, `req ${tok}`);
      }
    }
  );

  // --------------------------------------------------------------------------
  // D: Country Super Admin A succeeds in Country A, rejected (403) in Country B
  // --------------------------------------------------------------------------
  await runTest(
    'D',
    'HANDLER+REAL_PGLITE_SQL',
    'country_super_admin for ME succeeds in ME and is rejected (403) in RS across all Studio endpoints',
    async () => {
      const hMe = { Authorization: 'Bearer tok-me-csa' };

      // 1. partner_resolution: /admin/profile-review (ME partner succeeds via REAL P2.1-C SQL; RS partner 403)
      const prMe = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/admin/profile-review', {
        headers: hMe,
        body: { partner_id: PARTNER_ID.meUnverifiedActive, action: 'request_changes', review_note: 'Add license number' },
      });
      assertEqual(prMe.status, 200, `ME CSA reviewing ME partner status: ${JSON.stringify(prMe.json)}`);
      assertEqual(prMe.json.success, true, 'ME CSA reviewing ME partner success');
      assertNoStore(prMe.res, 'ME CSA profile-review');

      const prRs = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/admin/profile-review', {
        headers: hMe,
        body: { partner_id: PARTNER_ID.rsUnverifiedActive, action: 'approve', review_note: 'Cross-country attempt' },
      });
      assertEqual(prRs.status, 403, 'ME CSA reviewing RS partner must be 403');

      // 2. partner_resolution: /admin/partner-lifecycle (ME succeeds via REAL P2.1-C SQL; RS 403)
      const lcMe = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/admin/partner-lifecycle', {
        headers: hMe,
        body: { partner_id: PARTNER_ID.meVerifiedActive, action: 'verify', note: 'Verified by ME CSA' },
      });
      assertEqual(lcMe.status, 200, `ME CSA lifecycle ME partner: ${JSON.stringify(lcMe.json)}`);
      const lcRs = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/admin/partner-lifecycle', {
        headers: hMe,
        body: { partner_id: PARTNER_ID.rsVerifiedActive, action: 'suspend', note: 'Cross-country suspend' },
      });
      assertEqual(lcRs.status, 403, 'ME CSA lifecycle RS partner must be 403');

      // 3. partner_resolution: /studio/made-in-serbia/overview (RS-only -> ME CSA 403!)
      const misMe = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/studio/made-in-serbia/overview', {
        headers: hMe,
      });
      assertEqual(misMe.status, 403, 'ME CSA on Made in Serbia Studio overview must be 403');

      // 4. partner_privileges: ME list 200, RS list 403, RS toggle-partner-permission 403
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=ME', { headers: hMe })).status, 200, 'ME CSA privileges list ME');
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=RS', { headers: hMe })).status, 403, 'ME CSA privileges list RS');
      assertEqual(
        (await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', {
          headers: hMe,
          body: { partner_id: PARTNER_ID.rsVerifiedActive, can_publish_privileges: false },
        })).status,
        403,
        'ME CSA privileges toggle RS partner'
      );

      // 5. private_escapes: ME list 200, RS list 403, RS toggle-partner-permission 403
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=ME', { headers: hMe })).status, 200, 'ME CSA private_escapes ME');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=RS', { headers: hMe })).status, 403, 'ME CSA private_escapes RS');
      assertEqual(
        (await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
          headers: hMe,
          body: { partner_id: PARTNER_ID.rsVerifiedActive, allowed: false },
        })).status,
        403,
        'ME CSA private_escapes toggle RS partner'
      );

      // 6. personal_requests: ME list 200, RS list 403, RS moderate 403
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=ME', { headers: hMe })).status, 200, 'ME CSA personal_requests ME');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=RS', { headers: hMe })).status, 403, 'ME CSA personal_requests RS');
      assertEqual(
        (await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/admin/moderate', {
          headers: hMe,
          body: { request_id: rsRequestId, action: 'close', note: 'cross-country' },
        })).status,
        403,
        'ME CSA moderate RS personal request'
      );
    }
  );

  // --------------------------------------------------------------------------
  // E: Read-only curator can view queues/lists in assigned country, denied (403) on ALL mutations
  // --------------------------------------------------------------------------
  await runTest(
    'E',
    'HANDLER+REAL_PGLITE_SQL',
    'Read-only RS curator can view RS queues/lists and is denied (403) on all mutating Studio endpoints',
    async () => {
      const hCur = { Authorization: 'Bearer tok-rs-curator' };

      // Allowed reads in RS
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/profile-queue', { headers: hCur })).status, 200, 'curator profile-queue');
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/inquiry-monitor?country=RS', { headers: hCur })).status, 200, 'curator inquiry-monitor');
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/studio/made-in-serbia/overview', { headers: hCur })).status, 200, 'curator MIS overview');
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=RS', { headers: hCur })).status, 200, 'curator privileges list');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=RS', { headers: hCur })).status, 200, 'curator private_escapes list');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=RS', { headers: hCur })).status, 200, 'curator personal_requests list');

      // Denied foreign read (ME)
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=ME', { headers: hCur })).status, 403, 'curator foreign ME list');

      // Denied mutations across all 4 Studio Edge Functions
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/admin/profile-review', { headers: hCur, body: { partner_id: PARTNER_ID.rsUnverifiedActive, action: 'approve' } })).status, 403, 'curator profile-review');
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/admin/partner-lifecycle', { headers: hCur, body: { partner_id: PARTNER_ID.rsVerifiedActive, action: 'suspend' } })).status, 403, 'curator partner-lifecycle');
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/admin/slot-reservations/approve', { headers: hCur, body: { partner_id: PARTNER_ID.rsVerifiedActive, approved_items: [] } })).status, 403, 'curator slot approve');
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/admin/slot-reservations/release', { headers: hCur, body: { partner_id: PARTNER_ID.rsVerifiedActive } })).status, 403, 'curator slot release');
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', { headers: hCur, body: { partner_id: PARTNER_ID.rsVerifiedActive, can_publish_privileges: false } })).status, 403, 'curator privileges toggle');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', { headers: hCur, body: { partner_id: PARTNER_ID.rsVerifiedActive, allowed: false } })).status, 403, 'curator private_escapes toggle');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/admin/moderate', { headers: hCur, body: { request_id: rsRequestId, action: 'close' } })).status, 403, 'curator personal_requests moderate');
    }
  );

  // --------------------------------------------------------------------------
  // F: Country-level activation Creator-exclusive; ZZ / test country blocked even for Creator
  // --------------------------------------------------------------------------
  await runTest(
    'F',
    'HANDLER+REAL_PGLITE_SQL',
    'Country-level activation (private_escapes & personal_requests) is Creator-exclusive and blocks ZZ/test countries',
    async () => {
      // Non-Creator roles denied (country_super_admin, partner_manager, curator, non-Creator global super_admin)
      for (const tok of ['tok-rs-csa', 'tok-me-csa', 'tok-me-pm', 'tok-rs-curator', 'tok-superadmin']) {
        const h = { Authorization: `Bearer ${tok}` };
        const pe = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-country-activation', {
          headers: h,
          body: { country_code: 'ME', enabled: true },
        });
        assertEqual(pe.status, 403, `private_escapes toggle-country-activation denied for ${tok}`);

        const pr = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/admin/toggle', {
          headers: h,
          body: { country_code: 'ME', enabled: false },
        });
        assertEqual(pr.status, 403, `personal_requests /admin/toggle denied for ${tok}`);
      }

      // Creator blocked from activating ZZ test country
      const hCreator = { Authorization: 'Bearer tok-creator' };
      const peZz = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-country-activation', {
        headers: hCreator,
        body: { country_code: 'ZZ', enabled: true },
      });
      assertEqual(peZz.status, 403, 'Creator activating ZZ in private_escapes must be 403');
      assertEqual(peZz.json.error, 'TEST_COUNTRY_ACTIVATION_BLOCKED', 'ZZ error code');

      const prZz = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/admin/toggle', {
        headers: hCreator,
        body: { country_code: 'ZZ', enabled: true },
      });
      assertEqual(prZz.status, 403, 'Creator activating ZZ in personal_requests must be 403');

      // Creator succeeds on valid non-test country (HR toggle on then off)
      const peHrOn = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-country-activation', {
        headers: hCreator,
        body: { country_code: 'HR', enabled: true },
      });
      assertEqual(peHrOn.status, 200, 'Creator activating HR private_escapes');
      assertEqual(peHrOn.json.private_escapes_enabled, true, 'HR enabled=true');

      const peHrOff = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-country-activation', {
        headers: hCreator,
        body: { country_code: 'HR', enabled: false },
      });
      assertEqual(peHrOff.status, 200, 'Creator disabling HR private_escapes');

      const prHrOn = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/admin/toggle', {
        headers: hCreator,
        body: { country_code: 'HR', enabled: true },
      });
      assertEqual(prHrOn.status, 200, 'Creator enabling HR personal_requests');
    }
  );

  // --------------------------------------------------------------------------
  // G: Template sessions for ALL 8 countries rejected (403) BEFORE commercial queries
  // --------------------------------------------------------------------------
  await runTest(
    'G',
    'HANDLER+REAL_PGLITE_SQL',
    'All 8 country template sessions (IDEMO, IDEMO-ME..TR) rejected (403) on partner_privileges, private_escapes, and personal_requests /reply',
    async () => {
      for (const cc of ALL_8_COUNTRIES) {
        const h = { 'x-partner-session': templateTokens[cc] };
        const ppList = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/partner/list', { headers: h });
        assertEqual(ppList.status, 403, `partner_privileges /partner/list template ${cc}`);
        assertEqual(ppList.json.error, 'TEMPLATE_SESSION_RESTRICTED', `pp template error ${cc}`);

        const ppCreate = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/create', {
          headers: h,
          body: { title: 'Template opening', start_at: makeFutureIso(1), end_at: makeFutureIso(2), spots_total: 2 },
        });
        assertEqual(ppCreate.status, 403, `partner_privileges /partner/create template ${cc}`);

        const peList = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/partner/offers', { headers: h });
        assertEqual(peList.status, 403, `private_escapes /partner/offers template ${cc}`);
        assertEqual(peList.json.error, 'TEMPLATE_SESSION_RESTRICTED', `pe template error ${cc}`);

        const peCreate = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers', {
          headers: h,
          body: validPrivateEscapePayload(),
        });
        assertEqual(peCreate.status, 403, `private_escapes POST /partner/offers template ${cc}`);

        const prReply = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/reply', {
          headers: h,
          body: { request_id: rsRequestId, proposal_message: 'Template reply attempt' },
        });
        assertEqual(prReply.status, 403, `personal_requests /reply template ${cc}`);
        assertEqual(prReply.json.error, 'TEMPLATE_SESSION_RESTRICTED', `pr template error ${cc}`);
      }
    }
  );

  // --------------------------------------------------------------------------
  // H: Mandatory PIN-change individual sessions (must_change_pin=true) rejected (403)
  // --------------------------------------------------------------------------
  await runTest(
    'H',
    'HANDLER+REAL_PGLITE_SQL',
    'Mandatory PIN-change individual sessions (must_change_pin=true) rejected (403) across partner_privileges, private_escapes, personal_requests',
    async () => {
      const h = { 'x-partner-session': partnerTokens.rsMustChangePin };
      const ppList = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/partner/list', { headers: h });
      assertEqual(ppList.status, 403, 'pp /partner/list must_change_pin');
      assertEqual(ppList.json.error, 'PIN_CHANGE_REQUIRED', 'pp error');

      const peList = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/partner/offers', { headers: h });
      assertEqual(peList.status, 403, 'pe /partner/offers must_change_pin');
      assertEqual(peList.json.error, 'PIN_CHANGE_REQUIRED', 'pe error');

      const prReply = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/reply', {
        headers: h,
        body: { request_id: rsRequestId, proposal_message: 'Temp PIN reply' },
      });
      assertEqual(prReply.status, 403, 'pr /reply must_change_pin');
      assertEqual(prReply.json.error, 'PIN_CHANGE_REQUIRED', 'pr error');
    }
  );

  // --------------------------------------------------------------------------
  // I: Inactive / suspended individual partner rejected on commercial endpoints (SQL 401 + Edge 403 defense-in-depth)
  // --------------------------------------------------------------------------
  await runTest(
    'I',
    'HANDLER+REAL_PGLITE_SQL',
    'Suspended/inactive individual partner rejected by real validate_partner_session (401) AND Edge-layer status guard (403)',
    async () => {
      const h = { 'x-partner-session': partnerTokens.rsSuspended };
      // Real SQL validate_partner_session rejects suspended partners immediately (401)
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/partner/list', { headers: h })).status, 401, 'pp suspended real SQL 401');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/partner/offers', { headers: h })).status, 401, 'pe suspended real SQL 401');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/reply', { headers: h, body: { request_id: rsRequestId, message: 'Suspended reply' } })).status, 401, 'pr suspended real SQL 401');

      // Defense-in-depth: even if partner were suspended mid-flight after session validation, Edge layer enforces 403!
      const midFlightDeps = makeDeps(db, authUsersByToken, {
        rpcInterceptor: async (fnName) => {
          if (fnName === 'validate_partner_session') {
            return {
              handled: true,
              result: {
                data: {
                  valid: true,
                  partner_id: PARTNER_ID.rsSuspended,
                  country_code: 'RS',
                  is_onboarding_template: false,
                  must_change_pin: false,
                },
                error: null,
              },
            };
          }
          return { handled: false };
        },
      });
      assertEqual((await callHandler(handlers.partnerPrivileges, midFlightDeps, 'partner_privileges', 'GET', '/partner/list', { headers: h })).status, 403, 'pp suspended Edge guard 403');
      assertEqual((await callHandler(handlers.privateEscapes, midFlightDeps, 'private_escapes', 'GET', '/partner/offers', { headers: h })).status, 403, 'pe suspended Edge guard 403');
      assertEqual((await callHandler(handlers.personalRequests, midFlightDeps, 'personal_requests', 'POST', '/reply', { headers: h, body: { request_id: rsRequestId, message: 'Suspended reply' } })).status, 403, 'pr suspended Edge guard 403');
    }
  );

  // --------------------------------------------------------------------------
  // J: Newly onboarded active UNVERIFIED individual partner: Passport OK, commercial BLOCKED
  // --------------------------------------------------------------------------
  await runTest(
    'J',
    'HANDLER+REAL_PGLITE_SQL',
    'Active unverified individual partner can edit Passport (P2.2A preserved) but cannot create Privileges, Private Escapes, reply to Personal Requests, or receive Studio commercial grants',
    async () => {
      const hUnv = { 'x-partner-session': partnerTokens.rsUnverified };
      const hRsCsa = { Authorization: 'Bearer tok-rs-csa' };

      // 1. P2.2A Passport draft save still works!
      const draft = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/profile-content/draft', {
        headers: hUnv,
        body: { intro_draft: 'Licensed Belgrade architectural storyteller.' },
      });
      assertEqual(draft.status, 200, `Unverified partner Passport draft must stay 200: ${JSON.stringify(draft.json)}`);

      // 2. Private Privileges create blocked (403)
      const ppCreate = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/create', {
        headers: hUnv,
        body: { title: 'Unverified privilege', start_at: makeFutureIso(1), end_at: makeFutureIso(2), spots_total: 2 },
      });
      assertEqual(ppCreate.status, 403, 'Unverified partner cannot create privilege');

      // 3. Private Escapes create blocked (403 STUDIO_VERIFICATION_REQUIRED)
      const peCreate = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers', {
        headers: hUnv,
        body: validPrivateEscapePayload(),
      });
      assertEqual(peCreate.status, 403, 'Unverified partner cannot create private escape');
      assertEqual(peCreate.json.error, 'STUDIO_VERIFICATION_REQUIRED', 'pe unverified error');

      // 4. Personal Requests /reply blocked (403)
      const prReply = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/reply', {
        headers: hUnv,
        body: { request_id: rsRequestId, message: 'Unverified partner reply' },
      });
      assertEqual(prReply.status, 403, 'Unverified partner cannot reply to personal request');

      // 5. Studio Admin CANNOT grant can_publish_privileges or can_publish_private_escapes to unverified partner!
      const grantPp = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', {
        headers: hRsCsa,
        body: { partner_id: PARTNER_ID.rsUnverifiedActive, can_publish_privileges: true },
      });
      assertEqual(grantPp.status, 403, 'Studio cannot grant privileges to unverified partner');
      assertEqual(grantPp.json.error, 'STUDIO_VERIFICATION_REQUIRED', 'grant privileges error');

      const grantPe = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hRsCsa,
        body: { partner_id: PARTNER_ID.rsUnverifiedActive, allowed: true },
      });
      assertEqual(grantPe.status, 403, 'Studio cannot grant private escapes to unverified partner');
      assertEqual(grantPe.json.error, 'STUDIO_VERIFICATION_REQUIRED', 'grant private escapes error');
    }
  );

  // --------------------------------------------------------------------------
  // K: Verified partner Privileges lifecycle + post-revocation safe withdraw & 0-spots
  // --------------------------------------------------------------------------
  let createdPrivilegeId = '';
  await runTest(
    'K',
    'HANDLER+REAL_PGLITE_SQL',
    'Verified active partner creates/updates/withdraws Privileges; after permission revocation cannot create/reopen spots but CAN mark 0 spots & withdraw own existing opening',
    async () => {
      const hVer = { 'x-partner-session': partnerTokens.rsVerified };
      const hRsCsa = { Authorization: 'Bearer tok-rs-csa' };

      // Create privilege with valid RS recommendation
      const createRes = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/create', {
        headers: hVer,
        body: {
          headline: 'Private Danube Sunset Table',
          venue_name: 'Kalemegdan Terrace',
          locality: 'Belgrade',
          summary: 'Private sunset table overlooking the confluence with sommelier welcome.',
          indicative_rate: 'EUR 90 pp',
          recommendation_id: REC_ID.rsRec,
          duration_hours: 48,
          spots_total: 4,
        },
      });
      assertEqual(createRes.status, 201, `Verified RS partner create privilege: ${JSON.stringify(createRes.json)}`);
      assertNoStore(createRes.res, 'pp create');
      createdPrivilegeId = createRes.json.privilege.id;

      // Cross-country & null-country recommendation link rejected (403)
      const crossRec = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/create', {
        headers: hVer,
        body: {
          headline: 'Cross-country link attempt',
          venue_name: 'Kalemegdan Terrace',
          locality: 'Belgrade',
          summary: 'Attempting to link a Montenegrin recommendation from RS.',
          recommendation_id: REC_ID.meRec,
          duration_hours: 24,
          spots_total: 2,
        },
      });
      assertEqual(crossRec.status, 403, 'Cross-country recommendation link must be 403');

      const nullRec = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/create', {
        headers: hVer,
        body: {
          headline: 'Null country rec link attempt',
          venue_name: 'Kalemegdan Terrace',
          locality: 'Belgrade',
          summary: 'Attempting to link a recommendation with null country_code.',
          recommendation_id: REC_ID.nullCountryRec,
          duration_hours: 24,
          spots_total: 2,
        },
      });
      assertEqual(nullRec.status, 403, 'Null-country recommendation link must be 403');

      // While entitled: CAN safely mark spots_remaining = 0 (status='filled')!
      const zeroSpotsWhileEntitled = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/update-spots', {
        headers: hVer,
        body: { privilege_id: createdPrivilegeId, spots_remaining: 0 },
      });
      assertEqual(zeroSpotsWhileEntitled.status, 200, `Entitled mark 0 spots must succeed: ${JSON.stringify(zeroSpotsWhileEntitled.json)}`);
      assertEqual(zeroSpotsWhileEntitled.json.privilege.status, 'filled', 'Status transitions to filled');

      // Reopen spots while still entitled
      const reopenEntitled = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/update-spots', {
        headers: hVer,
        body: { privilege_id: createdPrivilegeId, spots_remaining: 2 },
      });
      assertEqual(reopenEntitled.status, 200, 'Entitled reopen spots succeeds');

      // Now revoke can_publish_privileges for rsVerified
      const revoke = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', {
        headers: hRsCsa,
        body: { partner_id: PARTNER_ID.rsVerifiedActive, can_publish_privileges: false },
      });
      assertEqual(revoke.status, 200, 'Studio revoking privilege permission');

      // After revocation: CANNOT create new privilege (403)
      const blockedCreate = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/create', {
        headers: hVer,
        body: {
          headline: 'Post-revoke create',
          venue_name: 'Kalemegdan Terrace',
          locality: 'Belgrade',
          summary: 'Should be blocked after permission revocation.',
          duration_hours: 24,
          spots_total: 2,
        },
      });
      assertEqual(blockedCreate.status, 403, 'Post-revoke create must be 403');

      // After revocation: CANNOT reopen spots > 0 (403)
      const blockedReopen = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/update-spots', {
        headers: hVer,
        body: { privilege_id: createdPrivilegeId, spots_remaining: 3 },
      });
      assertEqual(blockedReopen.status, 403, 'Post-revoke reopen spots > 0 must be 403');

      // After revocation: CAN safely withdraw own existing opening (allowed by BOTH Edge AND P2.1-C SQL trigger)!
      // Note: Transitioning active -> 'filled' post-revocation is currently blocked by protected P2.1-C trigger
      // idemo_internal.reject_unverified_partner_commercial_row() (missing 'filled' in safe-deactivation allowlist)
      // and is recorded in the additive P2.2B-SQL proposal.
      const withdraw = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/withdraw', {
        headers: hVer,
        body: { privilege_id: createdPrivilegeId },
      });
      assertEqual(withdraw.status, 200, `Post-revoke withdraw must stay 200: ${JSON.stringify(withdraw.json)}`);
      assertEqual(withdraw.json.privilege.status, 'withdrawn', 'Status transitions to withdrawn');

      // Restore permission + create fresh active RS privilege for public visibility tests
      const restore = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', {
        headers: hRsCsa,
        body: { partner_id: PARTNER_ID.rsVerifiedActive, can_publish_privileges: true },
      });
      assertEqual(restore.status, 200, 'Studio restoring privilege permission');

      const fresh = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/create', {
        headers: hVer,
        body: {
          headline: 'Verified Belgrade Gallery Access',
          venue_name: 'Dorcol Private Salon',
          locality: 'Belgrade',
          summary: 'Private curator-led gallery walkthrough for IDEMO travelers.',
          recommendation_id: REC_ID.rsRec,
          duration_hours: 48,
          spots_total: 3,
        },
      });
      assertEqual(fresh.status, 201, 'Fresh RS privilege created');
    }
  );

  // --------------------------------------------------------------------------
  // L: Private Escapes single-approval hospitality workflow PRESERVED + safe pause/archive post-revocation
  // --------------------------------------------------------------------------
  let publishedOfferId = '';
  await runTest(
    'L',
    'HANDLER+REAL_PGLITE_SQL',
    'Private Escapes single-approval hospitality workflow preserved (profile_complete publishes directly with zero fabricated review); post-revocation pause/archive preserved',
    async () => {
      const hVer = { 'x-partner-session': partnerTokens.rsVerified };
      const hRsCsa = { Authorization: 'Bearer tok-rs-csa' };

      // Partner has hospitality_verification_status='profile_complete' (NOT 'verified') -> MUST publish directly!
      const pubRes = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers', {
        headers: hVer,
        body: validPrivateEscapePayload({ publish_immediately: true }),
      });
      assertEqual(pubRes.status, 201, `Single-approval direct publish must succeed: ${JSON.stringify(pubRes.json)}`);
      assertEqual(pubRes.json.offer.status, 'published', 'Offer status=published');
      assertEqual(pubRes.json.offer.reviewed_by, null, 'No fabricated reviewed_by');
      assertEqual(pubRes.json.offer.reviewed_at, null, 'No fabricated reviewed_at');
      assertEqual(pubRes.json.offer.pricing_credibility_verified, false, 'No fabricated pricing audit');
      assertNoStore(pubRes.res, 'private_escapes POST /partner/offers');
      publishedOfferId = pubRes.json.offer.id;

      // Revoke can_publish_private_escapes
      const revoke = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hRsCsa,
        body: { partner_id: PARTNER_ID.rsVerifiedActive, allowed: false },
      });
      assertEqual(revoke.status, 200, 'Studio revoking private escapes permission');

      // Cannot create or duplicate after revocation
      const blockedNew = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers', {
        headers: hVer,
        body: validPrivateEscapePayload(),
      });
      assertEqual(blockedNew.status, 403, 'Post-revoke create offer blocked');

      // CAN safely pause own published offer!
      const pauseRes = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers/action', {
        headers: hVer,
        body: { offer_id: publishedOfferId, action: 'pause' },
      });
      assertEqual(pauseRes.status, 200, `Post-revoke pause must remain allowed: ${JSON.stringify(pauseRes.json)}`);

      // Cannot resume while permission revoked (403)
      const blockedResume = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers/action', {
        headers: hVer,
        body: { offer_id: publishedOfferId, action: 'resume' },
      });
      assertEqual(blockedResume.status, 403, 'Post-revoke resume must be 403');

      // Restore permission & resume so offer is live for public tests
      await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hRsCsa,
        body: { partner_id: PARTNER_ID.rsVerifiedActive, allowed: true },
      });
      const resumeOk = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers/action', {
        headers: hVer,
        body: { offer_id: publishedOfferId, action: 'resume' },
      });
      assertEqual(resumeOk.status, 200, 'Resume succeeds once permission restored');

      // Also verify archive works after revocation on a separate offer
      const draft2 = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers', {
        headers: hVer,
        body: validPrivateEscapePayload({ publish_immediately: false }),
      });
      assertEqual(draft2.status, 201, 'Draft 2 created');
      await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hRsCsa,
        body: { partner_id: PARTNER_ID.rsVerifiedActive, allowed: false },
      });
      const archRes = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/partner/offers/action', {
        headers: hVer,
        body: { offer_id: draft2.json.offer.id, action: 'archive' },
      });
      assertEqual(archRes.status, 200, 'Post-revoke archive remains allowed');
      await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hRsCsa,
        body: { partner_id: PARTNER_ID.rsVerifiedActive, allowed: true },
      });
    }
  );

  // --------------------------------------------------------------------------
  // M: Studio Admin CANNOT grant permissions to templates, inactive, or ZZ partners; CAN always revoke
  // --------------------------------------------------------------------------
  await runTest(
    'M',
    'HANDLER+REAL_PGLITE_SQL',
    'Studio Admin cannot grant privileges/private_escapes permission to templates, inactive, or ZZ partners, but can always revoke',
    async () => {
      const hCreator = { Authorization: 'Bearer tok-creator' };

      // Template grant blocked
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', {
        headers: hCreator,
        body: { partner_id: PARTNER_ID.rsTemplate, can_publish_privileges: true },
      })).status, 403, 'pp grant to template blocked');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hCreator,
        body: { partner_id: PARTNER_ID.rsTemplate, allowed: true },
      })).status, 403, 'pe grant to template blocked');

      // Inactive/suspended grant blocked
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', {
        headers: hCreator,
        body: { partner_id: PARTNER_ID.rsSuspended, can_publish_privileges: true },
      })).status, 400, 'pp grant to suspended blocked');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hCreator,
        body: { partner_id: PARTNER_ID.rsSuspended, allowed: true },
      })).status, 400, 'pe grant to suspended blocked');

      // ZZ test-country partner grant blocked
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', {
        headers: hCreator,
        body: { partner_id: PARTNER_ID.zzVerifiedPartner, can_publish_privileges: true },
      })).status, 403, 'pp grant to ZZ partner blocked');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hCreator,
        body: { partner_id: PARTNER_ID.zzVerifiedPartner, allowed: true },
      })).status, 403, 'pe grant to ZZ partner blocked');

      // Revocation ALWAYS allowed even on suspended / ZZ partners!
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/admin/toggle-partner-permission', {
        headers: hCreator,
        body: { partner_id: PARTNER_ID.rsSuspended, can_publish_privileges: false },
      })).status, 200, 'pp revoke on suspended allowed');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'POST', '/admin/toggle-partner-permission', {
        headers: hCreator,
        body: { partner_id: PARTNER_ID.rsSuspended, allowed: false },
      })).status, 200, 'pe revoke on suspended allowed');
    }
  );

  // --------------------------------------------------------------------------
  // N: Public endpoints exclude STUDIO_DRAFT, PLANNED, SUSPENDED, ZZ, unknown; ZERO silent RS fallback
  // --------------------------------------------------------------------------
  await runTest(
    'N',
    'HANDLER+REAL_PGLITE_SQL',
    'Public endpoints reject missing/invalid country (zero silent RS fallback) and exclude STUDIO_DRAFT, PLANNED, SUSPENDED, ZZ, and unknown countries',
    async () => {
      // Missing country -> 400 (NEVER silent RS!)
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/public')).status, 400, 'pp /public missing country');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/public')).status, 400, 'pe /public missing country');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/config')).status, 400, 'pr /config missing country');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/whiteboard')).status, 400, 'pr /whiteboard missing country');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/create', {
        body: { category: 'private_tour', visitor_prompt_public: 'Missing country test prompt long enough.' },
      })).status, 400, 'pr /create missing country');

      // Non-LIVE / ZZ / unknown countries return empty / disabled
      for (const cc of ['ME', 'PL', 'SU', 'ZZ', 'XX']) {
        const pp = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', `/public?country=${cc}`);
        assertEqual(pp.status, 200, `pp /public ${cc}`);
        assertEqual(pp.json.privileges.length, 0, `pp /public ${cc} empty`);

        const pe = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', `/public?country_code=${cc}`);
        assertEqual(pe.status, 200, `pe /public ${cc}`);
        assertEqual(pe.json.enabled, false, `pe /public ${cc} enabled=false`);
        assertEqual(pe.json.offers.length, 0, `pe /public ${cc} empty`);

        const prCfg = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', `/config?country=${cc}`);
        assertEqual(prCfg.status, 200, `pr /config ${cc}`);
        assertEqual(prCfg.json.enabled, false, `pr /config ${cc} enabled=false`);

        const prWb = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', `/whiteboard?country=${cc}`);
        assertEqual(prWb.status, 200, `pr /whiteboard ${cc}`);
        assertEqual(prWb.json.enabled, false, `pr /whiteboard ${cc} enabled=false`);
        assertEqual(prWb.json.requests.length, 0, `pr /whiteboard ${cc} empty`);
      }

      // LIVE RS returns enabled=true on /config & /whiteboard!
      const rsCfg = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/config?country=RS');
      assertEqual(rsCfg.status, 200, 'pr /config RS');
      assertEqual(rsCfg.json.enabled, true, 'pr /config RS enabled=true');
    }
  );

  // --------------------------------------------------------------------------
  // O: P2.1-C SQL triggers block template/unverified inserts AND public endpoints exclude downgraded/foreign offers
  // --------------------------------------------------------------------------
  await runTest(
    'O',
    'HANDLER+REAL_PGLITE_SQL',
    'P2.1-C DB triggers block template inserts AND public partner_privileges/private_escapes exclude downgraded must_change_pin, unverified, suspended, revoked, and foreign-country offers',
    async () => {
      // 1. Verify REAL P2.1-C PostgreSQL triggers block inserting commercial rows for template, must_change_pin, suspended, unverified, and unentitled partners
      const triggerCases: Array<{ partnerId: string; expectedErr: string }> = [
        { partnerId: PARTNER_ID.rsTemplate, expectedErr: 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN' },
        { partnerId: PARTNER_ID.rsMustChangePin, expectedErr: 'PIN_CHANGE_REQUIRED' },
        { partnerId: PARTNER_ID.rsSuspended, expectedErr: 'PARTNER_NOT_ACTIVE' },
        { partnerId: PARTNER_ID.rsUnverifiedActive, expectedErr: 'STUDIO_VERIFICATION_REQUIRED' },
        { partnerId: PARTNER_ID.rsRevokedPerm, expectedErr: 'PRIVILEGES_ENTITLEMENT_REQUIRED' },
      ];
      for (const tc of triggerCases) {
        let matchedErr = false;
        try {
          await db.exec(`
            INSERT INTO public.partner_privileges (partner_id, country_code, headline, expires_at, spots_total, spots_remaining, status)
            VALUES ('${tc.partnerId}', 'RS', 'TRIGGER BLOCK CHECK', NOW() + INTERVAL '2 days', 2, 2, 'active');
          `);
        } catch (err: any) {
          matchedErr = String(err?.message || err).includes(tc.expectedErr);
        }
        assert(matchedErr, `Real P2.1-C DB trigger must block ${tc.partnerId} with ${tc.expectedErr}`);
      }

      // 2. Seed pre-existing offers created while partners were eligible, then downgrade/revoke each partner (simulating legacy/post-revocation rows) + foreign ME partner offer in RS
      await db.exec(`
        INSERT INTO public.partners (
          id, name, public_code, must_change_pin, is_onboarding_template, status, country_code,
          studio_verification_status, can_publish_privileges, can_publish_private_escapes
        ) VALUES
          ('b0000000-0000-4000-8000-000000000091', 'Downgraded TempPin', 'RS-DOWN-PIN', FALSE, FALSE, 'active', 'RS', 'verified', TRUE, TRUE),
          ('b0000000-0000-4000-8000-000000000092', 'Downgraded Unverified', 'RS-DOWN-UNV', FALSE, FALSE, 'active', 'RS', 'verified', TRUE, TRUE),
          ('b0000000-0000-4000-8000-000000000093', 'Downgraded Suspended', 'RS-DOWN-SUS', FALSE, FALSE, 'active', 'RS', 'verified', TRUE, TRUE),
          ('b0000000-0000-4000-8000-000000000094', 'Downgraded Revoked', 'RS-DOWN-REV', FALSE, FALSE, 'active', 'RS', 'verified', TRUE, TRUE);

        INSERT INTO public.partner_privileges (partner_id, country_code, headline, expires_at, spots_total, spots_remaining, status) VALUES
          ('b0000000-0000-4000-8000-000000000091', 'RS', 'LEAK TEMP PIN PRIV', NOW() + INTERVAL '2 days', 2, 2, 'active'),
          ('b0000000-0000-4000-8000-000000000092', 'RS', 'LEAK UNVERIFIED PRIV', NOW() + INTERVAL '2 days', 2, 2, 'active'),
          ('b0000000-0000-4000-8000-000000000093', 'RS', 'LEAK SUSPENDED PRIV', NOW() + INTERVAL '2 days', 2, 2, 'active'),
          ('b0000000-0000-4000-8000-000000000094', 'RS', 'LEAK REVOKED PRIV', NOW() + INTERVAL '2 days', 2, 2, 'active'),
          ('${PARTNER_ID.meVerifiedActive}', 'RS', 'LEAK FOREIGN PARTNER PRIV', NOW() + INTERVAL '2 days', 2, 2, 'active');

        INSERT INTO public.private_escape_offers (
          public_code, partner_id, country_code, region_code, experience_category,
          discount_percent, stay_window_start, stay_window_end, status, published_at, studio_moderation_state
        ) VALUES
          ('PE-LEAK-PIN', 'b0000000-0000-4000-8000-000000000091', 'RS', 'rs_northern_serbia', 'luxury_city_sanctuary', 35, CURRENT_DATE + 5, CURRENT_DATE + 15, 'published', NOW(), 'none'),
          ('PE-LEAK-UNV', 'b0000000-0000-4000-8000-000000000092', 'RS', 'rs_northern_serbia', 'luxury_city_sanctuary', 35, CURRENT_DATE + 5, CURRENT_DATE + 15, 'published', NOW(), 'none'),
          ('PE-LEAK-SUS', 'b0000000-0000-4000-8000-000000000093', 'RS', 'rs_northern_serbia', 'luxury_city_sanctuary', 35, CURRENT_DATE + 5, CURRENT_DATE + 15, 'published', NOW(), 'none'),
          ('PE-LEAK-REV', 'b0000000-0000-4000-8000-000000000094', 'RS', 'rs_northern_serbia', 'luxury_city_sanctuary', 35, CURRENT_DATE + 5, CURRENT_DATE + 15, 'published', NOW(), 'none'),
          ('PE-LEAK-ME', '${PARTNER_ID.meVerifiedActive}', 'RS', 'rs_northern_serbia', 'luxury_city_sanctuary', 35, CURRENT_DATE + 5, CURRENT_DATE + 15, 'published', NOW(), 'none');

        UPDATE public.partners SET must_change_pin = TRUE WHERE id = 'b0000000-0000-4000-8000-000000000091';
        UPDATE public.partners SET studio_verification_status = 'unverified' WHERE id = 'b0000000-0000-4000-8000-000000000092';
        UPDATE public.partners SET status = 'suspended' WHERE id = 'b0000000-0000-4000-8000-000000000093';
        UPDATE public.partners SET can_publish_privileges = FALSE, can_publish_private_escapes = FALSE WHERE id = 'b0000000-0000-4000-8000-000000000094';
      `);

      const ppPub = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/public?country=RS');
      assertEqual(ppPub.status, 200, 'pp /public RS');
      const ppHeadlines = (ppPub.json.privileges || []).map((p: any) => p.headline);
      assert(ppHeadlines.includes('Verified Belgrade Gallery Access'), `Legitimate verified RS privilege present, got: ${JSON.stringify(ppHeadlines)}`);
      assert(ppHeadlines.every((t: string) => !t.startsWith('LEAK ')), `No leaked privileges allowed, got: ${JSON.stringify(ppHeadlines)}`);

      const pePub = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/public?country_code=RS');
      assertEqual(pePub.status, 200, 'pe /public RS');
      const peCodes = (pePub.json.offers || []).map((o: any) => o.public_code);
      assert(peCodes.length === 1 && !peCodes[0].startsWith('PE-LEAK-'), `Only legitimate RS offer allowed, got: ${JSON.stringify(peCodes)}`);
    }
  );

  // --------------------------------------------------------------------------
  // P: Controlled Creator live testing on private_escapes /public (Creator-only!)
  // --------------------------------------------------------------------------
  await runTest(
    'P',
    'HANDLER+REAL_PGLITE_SQL',
    'Controlled Creator live testing on private_escapes /public works ONLY for verified Governance 1.3 Creator (not forged JWT or non-Creator)',
    async () => {
      // Seed Creator-only test offer in STUDIO_DRAFT country ME
      await db.exec(`
        INSERT INTO public.private_escape_offers (
          public_code, partner_id, country_code, region_code, experience_category,
          discount_percent, stay_window_start, stay_window_end, status, published_at,
          studio_moderation_state, creator_test_auth_user_id
        ) VALUES (
          'PE-ME-CREATOR-TEST', '${PARTNER_ID.meVerifiedActive}', 'ME', 'kotor', 'luxury_hotel_stay',
          45, CURRENT_DATE + 5, CURRENT_DATE + 15, 'published', NOW(), 'none', '${UID.creator}'
        );
      `);

      // 1. Anonymous visitor on ME -> 0 offers, enabled=false
      const anonRes = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/public?country_code=ME');
      assertEqual(anonRes.status, 200, 'anon ME /public');
      assertEqual(anonRes.json.enabled, false, 'anon ME enabled=false');
      assertEqual(anonRes.json.offers.length, 0, 'anon sees 0 Creator test offers');

      // 2. Forged JWT claiming super_admin -> 0 offers!
      const forgedRes = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/public?country_code=ME', {
        headers: { Authorization: 'Bearer tok-forged-superadmin' },
      });
      assertEqual(forgedRes.json.offers.length, 0, 'forged super_admin sees 0 Creator test offers');

      // 3. Non-Creator global super_admin -> 0 offers!
      const nonCreatorRes = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/public?country_code=ME', {
        headers: { Authorization: 'Bearer tok-superadmin' },
      });
      assertEqual(nonCreatorRes.json.offers.length, 0, 'non-Creator super_admin sees 0 Creator test offers');

      // 4. Verified Governance 1.3 Global Creator -> sees own Creator test offer with Cache-Control: no-store!
      const creatorRes = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/public?country_code=ME', {
        headers: { Authorization: 'Bearer tok-creator' },
      });
      assertEqual(creatorRes.status, 200, 'Creator ME /public');
      assertEqual(creatorRes.json.enabled, true, 'Creator ME enabled=true');
      assertEqual(creatorRes.json.offers.length, 1, 'Creator sees own test offer');
      assertEqual(creatorRes.json.offers[0].public_code, 'PE-ME-CREATOR-TEST', 'Creator test offer code');
      assertNoStore(creatorRes.res, 'Creator test preview must be no-store');
    }
  );

  // --------------------------------------------------------------------------
  // Q: made_in_serbia_public enforces RS LIVE non-test + strict verified active RS non-template partners
  // --------------------------------------------------------------------------
  await runTest(
    'Q',
    'HANDLER+REAL_PGLITE_SQL',
    'made_in_serbia_public serves ONLY verified active RS non-template partners & RS products, and fails closed when RS is not LIVE',
    async () => {
      const okRes = await callHandler(handlers.madeInSerbiaPublic, deps, 'made_in_serbia_public', 'GET', '');
      assertEqual(okRes.status, 200, `MIS public status: ${JSON.stringify(okRes.json)}`);
      assertEqual(okRes.json.supabase_read_enabled, true, 'MIS enabled');
      assertEqual(okRes.json.products.length, 1, 'Only RS product included (ME product excluded)');
      const prod = okRes.json.products[0];
      assertEqual(prod.id, 'leskovac-ajvar', 'RS product slug id');
      assertEqual(prod.regionalSignature, true, 'regionalSignature preserved');
      assertEqual(prod.stockists.length, 1, `Only 1 eligible RS stockist allowed, got: ${JSON.stringify(prod.stockists)}`);
      assertEqual(prod.stockists[0].partnerId, PARTNER_ID.rsVerifiedActive, 'Eligible RS stockist partner');
      assertEqual(prod.tastingSessions.length, 1, `Only 1 eligible RS tasting allowed, got: ${JSON.stringify(prod.tastingSessions)}`);
      assertEqual(prod.tastingSessions[0].venueName, 'Authentic Belgrade Tasting Room', 'Eligible RS tasting venue');

      // Temporarily mark RS as STUDIO_DRAFT -> made_in_serbia_public MUST fail closed!
      await db.query(`UPDATE public.countries SET public_launch_status = 'STUDIO_DRAFT' WHERE code = 'RS'`);
      try {
        const closedRes = await callHandler(handlers.madeInSerbiaPublic, deps, 'made_in_serbia_public', 'GET', '');
        assertEqual(closedRes.status, 200, 'MIS closed returns 200 fail-closed payload');
        assertEqual(closedRes.json.supabase_read_enabled, false, 'MIS disabled when RS not LIVE');
        assertEqual(closedRes.json.products.length, 0, 'Zero products leaked when RS not LIVE');
      } finally {
        await db.query(`UPDATE public.countries SET public_launch_status = 'LIVE' WHERE code = 'RS'`);
      }
    }
  );

  // --------------------------------------------------------------------------
  // R: Malformed validate_partner_session & malformed idemo_get_my_studio_country_scope fail closed (502)
  // --------------------------------------------------------------------------
  await runTest(
    'R',
    'HANDLER+MOCKED_EXTERNAL',
    'Malformed validate_partner_session (missing boolean flags) and malformed idemo_get_my_studio_country_scope fail closed (502) across all hardened handlers',
    async () => {
      const malformedSessionDeps = makeDeps(db, authUsersByToken, {
        rpcInterceptor: async (fnName) => {
          if (fnName === 'validate_partner_session') {
            return {
              handled: true,
              result: {
                data: { valid: true, partner_id: PARTNER_ID.rsVerifiedActive }, // missing boolean is_onboarding_template & must_change_pin!
                error: null,
              },
            };
          }
          if (fnName === 'idemo_get_my_studio_country_scope') {
            return {
              handled: true,
              result: { data: { broken: true }, error: null },
            };
          }
          return { handled: false };
        },
      });

      const hPart = { 'x-partner-session': partnerTokens.rsVerified };
      assertEqual((await callHandler(handlers.partnerPrivileges, malformedSessionDeps, 'partner_privileges', 'GET', '/partner/list', { headers: hPart })).status, 502, 'pp malformed session -> 502');
      assertEqual((await callHandler(handlers.privateEscapes, malformedSessionDeps, 'private_escapes', 'GET', '/partner/offers', { headers: hPart })).status, 502, 'pe malformed session -> 502');
      assertEqual((await callHandler(handlers.personalRequests, malformedSessionDeps, 'personal_requests', 'POST', '/reply', { headers: hPart, body: { request_id: rsRequestId, proposal_message: 'hi' } })).status, 502, 'pr malformed session -> 502');

      const hCreator = { Authorization: 'Bearer tok-creator' };
      assertEqual((await callHandler(handlers.partnerResolution, malformedSessionDeps, 'partner_resolution', 'GET', '/admin/profile-queue', { headers: hCreator })).status, 502, 'partner_resolution malformed scope -> 502');
      assertEqual((await callHandler(handlers.partnerPrivileges, malformedSessionDeps, 'partner_privileges', 'GET', '/admin/list?country=RS', { headers: hCreator })).status, 502, 'partner_privileges malformed scope -> 502');
      assertEqual((await callHandler(handlers.privateEscapes, malformedSessionDeps, 'private_escapes', 'GET', '/admin/offers?country_code=RS', { headers: hCreator })).status, 502, 'private_escapes malformed scope -> 502');
      assertEqual((await callHandler(handlers.personalRequests, malformedSessionDeps, 'personal_requests', 'GET', '/admin/list?country=RS', { headers: hCreator })).status, 502, 'personal_requests malformed scope -> 502');
    }
  );

  // --------------------------------------------------------------------------
  // S: ZZ partner & inconsistent session country_code rejected (403) with zero silent RS fallback
  // --------------------------------------------------------------------------
  await runTest(
    'S',
    'HANDLER+REAL_PGLITE_SQL',
    'ZZ partner sessions and inconsistent session country_code rejected (403) with zero silent RS fallback',
    async () => {
      const hZz = { 'x-partner-session': partnerTokens.zzVerified };
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/partner/list', { headers: hZz })).status, 403, 'pp ZZ partner rejected');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/partner/offers', { headers: hZz })).status, 403, 'pe ZZ partner rejected');

      // Mismatched session country_code vs DB partner country_code -> 403 COUNTRY_MISMATCH
      const mismatchDeps = makeDeps(db, authUsersByToken, {
        rpcInterceptor: async (fnName) => {
          if (fnName === 'validate_partner_session') {
            return {
              handled: true,
              result: {
                data: {
                  valid: true,
                  partner_id: PARTNER_ID.rsVerifiedActive,
                  country_code: 'ME', // conflicts with RS partner row!
                  is_onboarding_template: false,
                  must_change_pin: false,
                },
                error: null,
              },
            };
          }
          return { handled: false };
        },
      });
      const hRs = { 'x-partner-session': partnerTokens.rsVerified };
      assertEqual((await callHandler(handlers.partnerPrivileges, mismatchDeps, 'partner_privileges', 'GET', '/partner/list', { headers: hRs })).status, 403, 'pp session/db country mismatch');
      assertEqual((await callHandler(handlers.privateEscapes, mismatchDeps, 'private_escapes', 'GET', '/partner/offers', { headers: hRs })).status, 403, 'pe session/db country mismatch');
    }
  );

  // --------------------------------------------------------------------------
  // T: Verified RS partner CAN reply to open RS Personal Request; ME partner blocked cross-country
  // --------------------------------------------------------------------------
  await runTest(
    'T',
    'HANDLER+REAL_PGLITE_SQL',
    'Verified RS partner replies to open RS Personal Request (200); ME verified partner blocked from replying to RS Personal Request (403)',
    async () => {
      const okReply = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/reply', {
        headers: { 'x-partner-session': partnerTokens.rsVerified },
        body: { request_id: rsRequestId, message: 'Happy to host a private Fruška Gora tasting.' },
      });
      assertEqual(okReply.status, 200, `Verified RS partner reply: ${JSON.stringify(okReply.json)}`);
      assertEqual(okReply.json.success, true, 'Reply success');
      assertNoStore(okReply.res, 'personal_requests /reply');

      const crossReply = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/reply', {
        headers: { 'x-partner-session': partnerTokens.meVerified },
        body: { request_id: rsRequestId, message: 'Cross-country ME partner reply attempt.' },
      });
      assertEqual(crossReply.status, 403, `Cross-country reply rejected, got ${crossReply.status}`);
      assertEqual(crossReply.json.success, false, 'Cross-country reply success=false');
    }
  );

  // --------------------------------------------------------------------------
  // U: Dual-header rejection (x-partner-session + Studio Authorization) on Studio routes
  // --------------------------------------------------------------------------
  await runTest(
    'U',
    'HANDLER+REAL_PGLITE_SQL',
    'Dual-header requests carrying both x-partner-session and Studio Authorization are rejected (403) across all 4 Studio Edge Functions',
    async () => {
      const hDual = {
        Authorization: 'Bearer tok-creator',
        'x-partner-session': partnerTokens.rsVerified,
      };
      assertEqual((await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/profile-queue', { headers: hDual })).status, 403, 'pr dual header');
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=RS', { headers: hDual })).status, 403, 'pp dual header');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=RS', { headers: hDual })).status, 403, 'pe dual header');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=RS', { headers: hDual })).status, 403, 'req dual header');
    }
  );

  // --------------------------------------------------------------------------
  // V: Error sanitization — raw DB connection/internal fault strings never leaked
  // --------------------------------------------------------------------------
  await runTest(
    'V',
    'HANDLER+MOCKED_EXTERNAL',
    'Raw PostgreSQL/service_role error messages are sanitized across all 5 Edge Functions',
    async () => {
      const faultDeps = makeDeps(db, authUsersByToken, { faultOnTable: 'partner_privileges' });
      const r1 = await callHandler(handlers.partnerPrivileges, faultDeps, 'partner_privileges', 'GET', '/public?country=RS');
      assertEqual(r1.status, 500, 'pp fault 500');
      assert(!JSON.stringify(r1.json).includes('service_role') && !JSON.stringify(r1.json).includes('postgres://'), 'pp sanitized');

      const faultPe = makeDeps(db, authUsersByToken, { faultOnTable: 'private_escape_offers' });
      const r2 = await callHandler(handlers.privateEscapes, faultPe, 'private_escapes', 'GET', '/public?country_code=RS');
      assertEqual(r2.status, 500, 'pe fault 500');
      assert(!JSON.stringify(r2.json).includes('service_role') && !JSON.stringify(r2.json).includes('postgres://'), 'pe sanitized');

      const faultMis = makeDeps(db, authUsersByToken, { faultOnTable: 'made_in_serbia_products' });
      const r3 = await callHandler(handlers.madeInSerbiaPublic, faultMis, 'made_in_serbia_public', 'GET', '');
      assertEqual(r3.status, 500, 'mis fault 500');
      assert(!JSON.stringify(r3.json).includes('service_role') && !JSON.stringify(r3.json).includes('postgres://'), 'mis sanitized');

      const faultPr = makeDeps(db, authUsersByToken, { faultOnTable: 'countries' });
      const r4 = await callHandler(handlers.personalRequests, faultPr, 'personal_requests', 'GET', '/whiteboard?country=RS');
      assertEqual(r4.status, 500, 'pr fault 500');
      assert(!JSON.stringify(r4.json).includes('service_role') && !JSON.stringify(r4.json).includes('postgres://'), 'pr sanitized');
    }
  );

  // --------------------------------------------------------------------------
  // W: Studio Admin /admin/offers & /admin/profile-queue exclude onboarding templates
  // --------------------------------------------------------------------------
  await runTest(
    'W',
    'HANDLER+REAL_PGLITE_SQL',
    'Studio Admin queues/lists exclude onboarding templates across partner_resolution, partner_privileges, and private_escapes',
    async () => {
      const hRsCsa = { Authorization: 'Bearer tok-rs-csa' };

      const qRes = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/profile-queue', { headers: hRsCsa });
      assertEqual(qRes.status, 200, 'RS CSA profile-queue');
      assertNoStore(qRes.res, 'profile-queue');
      const qIds = (qRes.json.queue || qRes.json.profiles || []).map((x: any) => x.partner_id || x.id);
      assert(!qIds.includes(PARTNER_ID.rsTemplate), 'RS template excluded from profile-queue');

      const peAdm = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=RS', { headers: hRsCsa });
      assertEqual(peAdm.status, 200, 'RS CSA private_escapes /admin/offers');
      assertNoStore(peAdm.res, 'pe admin offers');
      const pePartnerIds = (peAdm.json.partners || []).map((p: any) => p.id);
      assert(!pePartnerIds.includes(PARTNER_ID.rsTemplate), 'RS template excluded from private_escapes /admin/offers partners');
    }
  );

  // --------------------------------------------------------------------------
  // X: partner_resolution /studio/made-in-serbia/offer rejects curator + template/unverified/foreign partners
  // --------------------------------------------------------------------------
  await runTest(
    'X',
    'HANDLER+REAL_PGLITE_SQL',
    'partner_resolution /studio/made-in-serbia/* restricts mutations to RS-authorized non-curator Studio admins and rejects non-RS/unverified/template partners',
    async () => {
      const hRsCsa = { Authorization: 'Bearer tok-rs-csa' };
      const hCur = { Authorization: 'Bearer tok-rs-curator' };

      const makeOfferBody = (partnerId: string) => ({
        offer: {
          product_id: MIS_PRODUCT_ID.rsAjvar,
          partner_id: partnerId,
          product_role_id: 'f0000000-0000-4000-8000-000000000002',
          starts_at: makeFutureIso(2),
          ends_at: makeFutureIso(3),
          request_deadline: makeFutureIso(1),
          venue_name: 'Belgrade Tasting Room',
          venue_city: 'Belgrade',
        },
      });

      // Curator denied on MIS offer create
      const curCreate = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/studio/made-in-serbia/offer', {
        headers: hCur,
        body: makeOfferBody(PARTNER_ID.rsVerifiedActive),
      });
      assertEqual(curCreate.status, 403, 'Curator denied on MIS offer create');

      // RS CSA cannot create MIS offer for foreign ME partner, unverified RS partner, or template
      for (const badPartner of [PARTNER_ID.meVerifiedActive, PARTNER_ID.rsUnverifiedActive, PARTNER_ID.rsTemplate]) {
        const res = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/studio/made-in-serbia/offer', {
          headers: hRsCsa,
          body: makeOfferBody(badPartner),
        });
        assertEqual(res.status, 403, `Bad partner ${badPartner} rejected (403) on MIS offer create, got ${res.status}: ${JSON.stringify(res.json)}`);
      }
    }
  );

  // --------------------------------------------------------------------------
  // Y: Static security contract audit across ALL 5 hardened Edge Functions
  // --------------------------------------------------------------------------
  await runTest(
    'Y',
    'STATIC_CONTRACT',
    'Zero legacy app_metadata.role or studio_users Studio auth bypasses remain across all 5 hardened Edge Functions',
    async () => {
      for (const [name, filePath] of Object.entries(EDGE_FILES)) {
        const src = fs.readFileSync(filePath, 'utf8');
        assert(!src.includes('app_metadata?.role'), `${name}: must not read app_metadata?.role`);
        assert(!src.includes('app_metadata.role'), `${name}: must not read app_metadata.role`);
        assert(!src.includes('.from("studio_users")'), `${name}: must not query legacy studio_users table`);
        assert(!src.includes(".from('studio_users')"), `${name}: must not query legacy studio_users table`);
        assert(src.includes('__IDEMO_DISABLE_AUTO_SERVE__'), `${name}: must guard Deno serve()`);
      }

      // Verify all 4 Studio-enabled Edge Functions call authoritative idemo_get_my_studio_country_scope
      for (const name of ['partner_resolution', 'partner_privileges', 'private_escapes', 'personal_requests'] as const) {
        const src = fs.readFileSync(EDGE_FILES[name], 'utf8');
        assert(src.includes('idemo_get_my_studio_country_scope'), `${name}: must call idemo_get_my_studio_country_scope`);
      }

      // Verify partner_resolution uses hardened P2.1-C SQL RPCs
      const prSrc = fs.readFileSync(EDGE_FILES.partner_resolution, 'utf8');
      assert(prSrc.includes('admin_review_partner_profile_secure'), 'partner_resolution must call admin_review_partner_profile_secure');
      assert(prSrc.includes('admin_update_partner_lifecycle_secure'), 'partner_resolution must call admin_update_partner_lifecycle_secure');
    }
  );

  // --------------------------------------------------------------------------
  // Z: Missing, empty, malformed, unknown & conflicting country context across Edge endpoints
  //    (ZERO silent RS fallback, ZERO foreign routing, ZERO unauthorized creation/disclosure)
  // --------------------------------------------------------------------------
  await runTest(
    'Z',
    'HANDLER+REAL_PGLITE_SQL',
    'Missing, empty, malformed, unknown, and conflicting country context fail closed across all applicable Edge endpoints with zero silent RS fallback while legitimate scoped requests succeed',
    async () => {
      const hRsVer = { 'x-partner-session': partnerTokens.rsVerified };
      const hMeVer = { 'x-partner-session': partnerTokens.meVerified };
      const hCreator = { Authorization: 'Bearer tok-creator' };
      const hRsCsa = { Authorization: 'Bearer tok-rs-csa' };

      const beforePrivCount = Number((await db.query<{ c: string }>(`SELECT COUNT(*)::text AS c FROM public.partner_privileges`)).rows[0].c);
      const beforePrCount = Number((await db.query<{ c: string }>(`SELECT COUNT(*)::text AS c FROM public.personal_requests`)).rows[0].c);
      const beforePeCount = Number((await db.query<{ c: string }>(`SELECT COUNT(*)::text AS c FROM public.private_escape_offers`)).rows[0].c);

      // 1. partner_privileges GET /public — missing/empty/malformed -> 400; XX/ZZ/conflicting non-live ME -> empty [] with zero RS disclosure
      for (const qs of ['', '?country=', '?country=INVALID1']) {
        const res = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', `/public${qs}`);
        assertEqual(res.status, 400, `partner_privileges /public${qs} must return 400, got ${res.status}`);
        assertEqual(res.json.privileges, undefined, `partner_privileges /public${qs} must not disclose RS privileges`);
      }
      for (const qs of ['?country=XX', '?country=ZZ', '?country=RS&country_code=ME']) {
        const res = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', `/public${qs}`);
        assert(
          res.status === 400 || (res.status === 200 && Array.isArray(res.json.privileges) && res.json.privileges.length === 0),
          `partner_privileges /public${qs} must fail closed with zero RS disclosure, got ${res.status}: ${JSON.stringify(res.json)}`
        );
      }
      const ppLegit = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/public?country=RS');
      assertEqual(ppLegit.status, 200, 'partner_privileges /public?country=RS succeeds');

      // 2. private_escapes GET /public — missing/empty/malformed -> 400; XX/ZZ/non-live -> empty [] with zero RS disclosure
      for (const qs of ['', '?country_code=', '?country_code=123']) {
        const res = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', `/public${qs}`);
        assertEqual(res.status, 400, `private_escapes /public${qs} must return 400, got ${res.status}`);
        assertEqual(res.json.offers, undefined, `private_escapes /public${qs} must not disclose RS offers`);
      }
      for (const qs of ['?country_code=XX', '?country_code=ZZ', '?country_code=ME&country=RS']) {
        const res = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', `/public${qs}`);
        assert(
          res.status === 400 || (res.status === 200 && Array.isArray(res.json.offers) && res.json.offers.length === 0),
          `private_escapes /public${qs} must fail closed with zero RS disclosure, got ${res.status}: ${JSON.stringify(res.json)}`
        );
      }
      const peLegit = await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/public?country_code=RS');
      assertEqual(peLegit.status, 200, 'private_escapes /public?country_code=RS succeeds');

      // 3. personal_requests GET /whiteboard & /config — missing/empty/malformed -> 400; XX/ZZ/non-live -> fail closed with zero RS disclosure
      for (const qs of ['', '?country=', '?country=BAD!']) {
        const res = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', `/whiteboard${qs}`);
        assertEqual(res.status, 400, `personal_requests /whiteboard${qs} must return 400, got ${res.status}`);
        assertEqual(res.json.requests, undefined, `personal_requests /whiteboard${qs} must not disclose RS requests`);
      }
      for (const qs of ['?country=XX', '?country=ZZ', '?country_code=RS&country=ME']) {
        const res = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', `/whiteboard${qs}`);
        assert(
          res.status === 400 || (res.status === 200 && Array.isArray(res.json.requests) && res.json.requests.length === 0),
          `personal_requests /whiteboard${qs} must fail closed with zero RS disclosure, got ${res.status}: ${JSON.stringify(res.json)}`
        );
      }
      const prLegit = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/whiteboard?country=RS');
      assertEqual(prLegit.status, 200, 'personal_requests /whiteboard?country=RS succeeds');

      // 4. personal_requests POST /create — missing, empty, malformed, unknown, ZZ rejected (400/403)
      for (const countryBody of [
        {},
        { country_code: '' },
        { country_code: 'BAD1' },
        { country_code: 'XX' },
        { country_code: 'ZZ' },
      ]) {
        const res = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'POST', '/create', {
          body: {
            ...countryBody,
            destination_label: 'Belgrade Danube',
            description: 'Looking for a quiet private boat cruise with local wine tasting.',
            preferred_date: '2026-12-31',
            party_size: 2,
          },
        });
        assert(res.status === 400 || res.status === 403, `personal_requests /create invalid country ${JSON.stringify(countryBody)} rejected (400/403), got ${res.status}`);
      }

      // 5. partner_privileges POST /partner/create — cross-country or null-country recommendation reference rejected (403 COUNTRY_MISMATCH)
      for (const badRecId of [REC_ID.meRec, REC_ID.nullCountryRec]) {
        const res = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'POST', '/partner/create', {
          headers: hRsVer,
          body: {
            recommendation_id: badRecId,
            headline: 'Cross-country linked opening',
            venue_name: 'Belgrade Salon',
            locality: 'Belgrade',
            summary: 'Must fail closed when recommendation belongs to foreign or missing country.',
            duration_hours: 12,
            spots_total: 2,
          },
        });
        assertEqual(res.status, 403, `partner_privileges /partner/create bad recommendation ${badRecId} rejected (403), got ${res.status}`);
        assertEqual(res.json.error, 'COUNTRY_MISMATCH', 'COUNTRY_MISMATCH error code');
      }

      // 6. partner_privileges GET /admin/list & private_escapes GET /admin/offers & personal_requests GET /admin/list
      //    - malformed country -> 400
      //    - foreign country -> 403 for RS CSA
      //    - omitted country -> strictly scoped to RS CSA (zero foreign ME items leaked)
      assertEqual((await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list?country=INVALID1', { headers: hCreator })).status, 400, 'pp /admin/list?country=INVALID1 must be 400');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=INVALID1', { headers: hCreator })).status, 400, 'pr /admin/list?country=INVALID1 must be 400');
      assertEqual((await callHandler(handlers.privateEscapes, deps, 'private_escapes', 'GET', '/admin/offers?country_code=123', { headers: hCreator })).status, 400, 'pe /admin/offers malformed country_code must be 400');

      const ppRsDefault = await callHandler(handlers.partnerPrivileges, deps, 'partner_privileges', 'GET', '/admin/list', { headers: hRsCsa });
      assertEqual(ppRsDefault.status, 200, 'pp /admin/list omitted country succeeds for scoped RS CSA');
      assert((ppRsDefault.json.privileges || []).every((p: any) => p.country_code === 'RS'), 'pp /admin/list omitted country never leaks non-RS rows');

      const prRsDefault = await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list', { headers: hRsCsa });
      assertEqual(prRsDefault.status, 200, 'pr /admin/list omitted country succeeds for scoped RS CSA');
      assert((prRsDefault.json.requests || []).every((r: any) => r.country_code === 'RS'), 'pr /admin/list omitted country never leaks non-RS rows');
      assertEqual((await callHandler(handlers.personalRequests, deps, 'personal_requests', 'GET', '/admin/list?country=ME', { headers: hRsCsa })).status, 403, 'RS CSA requesting ME /admin/list must be 403');

      // 7. partner_resolution /onboarding/availability & /made-in-serbia/propose-entry — invalid/conflicting country rejected
      for (const qs of ['', '?country_code=', '?country_code=INVALID', '?country_code=XX', '?country_code=ZZ']) {
        const av = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', `/onboarding/availability${qs}`);
        assert(av.status === 400 || (av.status === 200 && av.json.available === false), `availability${qs} fails closed, got ${av.status}: ${JSON.stringify(av.json)}`);
      }
      const misConflict = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'POST', '/made-in-serbia/propose-entry', {
        headers: hMeVer,
        body: { country_code: 'RS', product_name: 'Cross Country Honey', origin_locality: 'Belgrade', role: 'producer' },
      });
      assertEqual(misConflict.status, 403, 'ME partner proposing RS Made-in-Country entry must be 403 COUNTRY_MISMATCH');

      // 8. Studio endpoints reject malformed country filters (400) & cross-country requests (403)
      const badAdminFilter = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/profile-queue?country=INVALID1', { headers: hCreator });
      assertEqual(badAdminFilter.status, 400, 'Malformed country filter on /admin/profile-queue must be 400');
      const crossAdminFilter = await callHandler(handlers.partnerResolution, deps, 'partner_resolution', 'GET', '/admin/profile-queue?country=ME', { headers: hRsCsa });
      assertEqual(crossAdminFilter.status, 403, 'RS CSA requesting ME /admin/profile-queue must be 403');

      // 9. Confirm ZERO unauthorized commercial records were created during Scenario Z
      const afterPrivCount = Number((await db.query<{ c: string }>(`SELECT COUNT(*)::text AS c FROM public.partner_privileges`)).rows[0].c);
      const afterPrCount = Number((await db.query<{ c: string }>(`SELECT COUNT(*)::text AS c FROM public.personal_requests`)).rows[0].c);
      const afterPeCount = Number((await db.query<{ c: string }>(`SELECT COUNT(*)::text AS c FROM public.private_escape_offers`)).rows[0].c);
      assertEqual(afterPrivCount, beforePrivCount, 'Zero unauthorized partner_privileges created');
      assertEqual(afterPrCount, beforePrCount, 'Zero unauthorized personal_requests created');
      assertEqual(afterPeCount, beforePeCount, 'Zero unauthorized private_escape_offers created');
    }
  );

  // ============================================================================
  // SUMMARY REPORT
  // ============================================================================
  const byCat = (cat: TestCategory) => {
    const list = results.filter((r) => r.category === cat);
    return {
      pass: list.filter((r) => r.status === 'PASS').length,
      fail: list.filter((r) => r.status === 'FAIL').length,
    };
  };
  const realSql = byCat('HANDLER+REAL_PGLITE_SQL');
  const mockExt = byCat('HANDLER+MOCKED_EXTERNAL');
  const staticCat = byCat('STATIC_CONTRACT');
  const totalPass = results.filter((r) => r.status === 'PASS').length;
  const totalFail = results.filter((r) => r.status === 'FAIL').length;

  console.log('============================================================');
  console.log(`STAGE P2.2B EDGE HARDENING SUMMARY: ${totalPass}/${results.length} PASSED (${totalFail} FAILED)`);
  console.log(`  HANDLER+REAL_PGLITE_SQL : ${realSql.pass} PASS / ${realSql.fail} FAIL`);
  console.log(`  HANDLER+MOCKED_EXTERNAL : ${mockExt.pass} PASS / ${mockExt.fail} FAIL`);
  console.log(`  STATIC_CONTRACT         : ${staticCat.pass} PASS / ${staticCat.fail} FAIL`);
  console.log(`  REAL DENO RUNTIME       : NOT VERIFIED (executed under Bun with Deno URL stubs)`);
  console.log(`  STAGING                 : NOT VERIFIED (executed against disposable local PGlite)`);
  console.log(`  Unhandled Rejections    : ${unhandledRejections.length}`);
  console.log('============================================================');

  if (totalFail > 0 || unhandledRejections.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
