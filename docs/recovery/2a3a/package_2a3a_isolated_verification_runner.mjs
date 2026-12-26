#!/usr/bin/env node
/**
 * IDEMO — Package 2A.3a Isolated Verification Runner
 *
 * Governance Version: 1.2 (Authoritative)
 * Strictly isolated execution:
 *   1. Boots an in-memory real PostgreSQL 17 engine (@electric-sql/pglite).
 *   2. Applies the verified Package 2A.2b baseline SQL + Package 2A.3a forward SQL.
 *   3. Verifies:
 *      - All 4 Gate 2 Creator corrections:
 *        (1) Reuses verified 2A.2b helper idemo_internal.user_is_super_admin(auth.uid()).
 *        (2) Draft imports strictly reject updates to published recommendations AND
 *            published collections (is_published = TRUE), preserving approved media
 *            (Principle 40) and existing editorial decisions.
 *        (3) Permanent purge RPC intentionally deferred (zero purge RPC present);
 *            uses disposable isolated test data and transaction-based cleanup.
 *        (4) Country visibility RLS works cleanly both WITH and WITHOUT anon SELECT
 *            privilege on public.countries, without granting extra public access
 *            and without opening idemo_internal to anon.
 *      - Fictional test country ZZ (zedland), service area sa-zz-central, synthetic
 *        ROOTS recommendation ZZ-01 (IDEMO-country-draft-v1), draft ROOTS collection
 *        EC-ZZ-ROOTS, duplicate prevention, controlled draft updates, audit logs,
 *        rollback & reapply parity.
 *   4. Applies docs/recovery/2a3a/package_2a3a_frontend.patch to a disposable /tmp
 *      copy of src/, bundles patched modules with esbuild, and verifies:
 *      - Zero Serbia fallback for unknown countries ('XX').
 *      - Zero visitor visibility or offline safeStorage leakage for ZZ and drafts.
 *      - Studio preview, Explore, Mood Orbit, and Planner compatibility for ZZ-01.
 *      - Existing 4-country (RS, ME, HR, HU) regression parity + inactive future 4 (ES, IT, GR, TR).
 *      - Client-side countryDraftImporter.ts validation parity.
 *   5. Verifies live workspace files (src/*, supabase/*) remain byte-for-byte untouched.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import * as esbuild from "esbuild";

const ROOT = "/app/applet";
const PATH_2A2B_FORWARD = path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql");
const PATH_2A3A_FORWARD = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_forward.sql");
const PATH_2A3A_ROLLBACK = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_rollback_emergency.sql");
const PATH_2A3A_PATCH = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_frontend.patch");
const PATH_ZZ_CONFIG = path.join(ROOT, "docs/recovery/2a3a/fixtures/zz_country_config.json");
const PATH_ZZ_DRAFT = path.join(ROOT, "docs/recovery/2a3a/fixtures/zz_single_roots_draft_v1.json");
const PATH_ZZ_TEAM = path.join(ROOT, "docs/recovery/2a3a/fixtures/zz_studio_team_config.json");
const PATH_IMPORTER_TS = path.join(ROOT, "docs/recovery/2a3a/countryDraftImporter.ts");
const PATH_TEAM_PROVISIONER_TS = path.join(ROOT, "docs/recovery/2a3a/countryTeamProvisioner.ts");

const PATCHED_SRC_FILES = [
  "src/config/countries.ts",
  "src/lib/canonicalLinks.ts",
  "src/lib/studioCountryScopeService.ts",
  "src/lib/destinationIsolation.ts",
  "src/lib/recommendationsLoader.ts",
  "src/lib/destinationPackageManager.ts",
  "src/lib/locationService.ts",
  "src/lib/timeBoxedPlanEngine.ts",
  "src/components/studio/StudioLayout.tsx",
  "src/App.tsx",
];

// Deterministic UUIDs for isolated test identities
const UID_SUPER_ADMIN = "11111111-1111-4111-8111-111111111111";
const UID_ZZ_CURATOR = "22222222-2222-4222-8222-222222222222";
const UID_HU_CURATOR = "33333333-3333-4333-8333-333333333333";
const UID_PLAIN_USER = "44444444-4444-4444-8444-444444444444";

const SA_RS_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const SA_ZZ_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9";

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

const results = [];
async function runTest(id, name, fn) {
  try {
    const detail = await fn();
    results.push({ id, name, status: "PASS", detail: detail || "" });
    console.log(`[PASS] ${id} — ${name}${detail ? ` (${detail})` : ""}`);
  } catch (err) {
    results.push({ id, name, status: "FAIL", detail: err?.message || String(err) });
    console.error(`[FAIL] ${id} — ${name}: ${err?.message || err}`);
  }
}

// Execute a SQL query under a specific PostgreSQL role + Supabase JWT claims
async function execAsRole(db, { role, uid = null, appRole = null }, sql, params = []) {
  await db.exec("BEGIN");
  try {
    if (uid) {
      const claims = JSON.stringify({
        sub: uid,
        role,
        app_metadata: appRole ? { role: appRole } : {},
      });
      await db.query("SELECT set_config('request.jwt.claims', $1, true)", [claims]);
      await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [uid]);
    } else {
      await db.query("SELECT set_config('request.jwt.claims', '{}', true)");
      await db.query("SELECT set_config('request.jwt.claim.sub', '', true)");
    }
    await db.exec(`SET LOCAL ROLE ${role}`);
    const res = await db.query(sql, params);
    await db.exec("COMMIT");
    return res;
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

// Baseline schema mirroring live production Supabase tables + 2A.1a pre-state
const BASELINE_SCHEMA_SQL = `
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN CREATE ROLE authenticator NOLOGIN; END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS idemo_internal;
REVOKE ALL ON SCHEMA idemo_internal FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA idemo_internal TO authenticated, service_role;

CREATE TABLE auth.users (
  id UUID PRIMARY KEY,
  email TEXT,
  raw_app_meta_data JSONB DEFAULT '{}'::jsonb,
  raw_user_meta_data JSONB DEFAULT '{}'::jsonb,
  banned_until TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);

CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'role', ''), current_user);
$$;

CREATE OR REPLACE FUNCTION auth.jwt() RETURNS JSONB
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
$$;

-- 2A.1a helper expected by 2A.2b preflight
CREATE FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin', FALSE);
$$;
REVOKE ALL ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() TO authenticated, service_role;

-- Enums matching production + 2A.2b baseline
CREATE TYPE public.partner_status AS ENUM ('candidate', 'active', 'suspended', 'closed');
CREATE TYPE public.match_status AS ENUM ('offered', 'viewed', 'responded', 'selected', 'declined', 'expired', 'withdrawn', 'not_selected');
CREATE TYPE public.inquiry_status AS ENUM ('new', 'matching', 'awaiting_visitor', 'confirmed', 'in_progress', 'completed', 'needs_assistance', 'canceled', 'closed');
CREATE TYPE public.qualification_state AS ENUM ('preliminary', 'idemo_selected');
CREATE TYPE public.participation_state AS ENUM ('confirmed', 'declined');
CREATE TYPE public.passport_verification_state AS ENUM ('verified', 'unverified');
CREATE TYPE public.routing_pool_state AS ENUM ('active', 'inactive');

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
  allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE,
  private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE public.studio_country_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON DELETE CASCADE,
  assigned_role VARCHAR(40) NOT NULL
    CHECK (assigned_role IN ('editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager')),
  can_publish_public BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (auth_user_id, country_code)
);

CREATE TABLE public.service_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE,
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
  name_en VARCHAR(255) NOT NULL,
  name_sr VARCHAR(255) NOT NULL,
  parent_id UUID REFERENCES public.service_areas(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE public.editorial_pillars (
  code TEXT PRIMARY KEY CHECK (code ~ '^[a-z0-9_]+$'),
  sort_order INTEGER NOT NULL DEFAULT 100,
  translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.editorial_collections (
  id TEXT PRIMARY KEY CHECK (BTRIM(id) <> ''),
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
  slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category TEXT NOT NULL,
  presentation_mode TEXT NOT NULL DEFAULT 'curated_selection'
    CHECK (presentation_mode IN ('curated_selection', 'ordered_journey')),
  sort_order INTEGER NOT NULL DEFAULT 100,
  hero_image TEXT NOT NULL,
  gallery TEXT[] NOT NULL DEFAULT '{}'::text[],
  recommendation_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
  visitor_profile TEXT[] NOT NULL DEFAULT '{}'::text[],
  recommended_season TEXT[] NOT NULL DEFAULT '{}'::text[],
  map_route JSONB,
  translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_editorial_collections_country_slug UNIQUE (country_code, slug)
);

CREATE TABLE public.editorial_collection_pillars (
  collection_id TEXT NOT NULL REFERENCES public.editorial_collections(id) ON DELETE CASCADE,
  pillar_code TEXT NOT NULL REFERENCES public.editorial_pillars(code) ON DELETE RESTRICT,
  PRIMARY KEY (collection_id, pillar_code)
);

CREATE TABLE public.partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_code TEXT NOT NULL,
  name TEXT NOT NULL,
  country_code VARCHAR(8) REFERENCES public.countries(code),
  status public.partner_status NOT NULL DEFAULT 'candidate',
  studio_lifecycle_stage TEXT NOT NULL DEFAULT 'Candidate',
  studio_verification_status TEXT NOT NULL DEFAULT 'unverified',
  studio_verification_details TEXT,
  studio_last_verified TEXT,
  studio_profile_overrides JSONB DEFAULT '{}'::jsonb,
  concierge_routing_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  is_open_for_inquiries BOOLEAN NOT NULL DEFAULT FALSE,
  paused_until TIMESTAMPTZ,
  contact_email TEXT,
  contact_phone TEXT,
  can_publish_privileges BOOLEAN NOT NULL DEFAULT FALSE,
  can_publish_private_escapes BOOLEAN NOT NULL DEFAULT FALSE,
  must_change_pin BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE public.partner_profile_content (
  partner_id UUID PRIMARY KEY REFERENCES public.partners(id),
  partner_type TEXT DEFAULT 'Individual',
  website TEXT,
  guide_licence TEXT,
  pib TEXT,
  languages TEXT[] DEFAULT ARRAY['en'],
  transport_capacity TEXT DEFAULT 'none',
  transport_arrangement TEXT,
  transport_capacities JSONB,
  notice_window TEXT DEFAULT '24h',
  review_status TEXT NOT NULL DEFAULT 'pending_review',
  intro_draft TEXT,
  intro_published TEXT,
  photo_consent_given BOOLEAN DEFAULT FALSE,
  photo_consent_withdrawn_at TIMESTAMPTZ,
  draft_photo_path TEXT,
  draft_contact_phone TEXT,
  draft_contact_email TEXT,
  published_contact_phone TEXT,
  published_contact_email TEXT,
  canonical_region TEXT,
  service_coverage_scope TEXT,
  service_coverage_regions TEXT[],
  applied_recs TEXT[],
  applied_rec_ranks JSONB,
  applied_recs_note TEXT,
  hospitality_verification_status TEXT DEFAULT 'verified',
  hospitality_profile_published JSONB DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  content_version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id TEXT UNIQUE,
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
  service_area_id UUID REFERENCES public.service_areas(id),
  title_en VARCHAR(255) NOT NULL,
  title_sr VARCHAR(255) NOT NULL,
  category TEXT,
  short_description_en TEXT,
  short_description_sr TEXT,
  long_description_en TEXT,
  long_description_sr TEXT,
  image_url TEXT,
  duration TEXT,
  travel_time TEXT,
  travel_time_minutes INTEGER,
  location_en TEXT,
  location_sr TEXT,
  estimated_cost TEXT,
  preferred_transport TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  best_time_to_visit_en TEXT,
  best_time_to_visit_sr TEXT,
  insider_tip_en TEXT,
  insider_tip_sr TEXT,
  moods TEXT[],
  ranking_score NUMERIC,
  coordinate_x DOUBLE PRECISION,
  coordinate_y DOUBLE PRECISION,
  metadata JSONB DEFAULT '{}'::jsonb,
  translations JSONB DEFAULT '{}'::jsonb,
  truth_curation JSONB DEFAULT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  exclusive_partner_id UUID REFERENCES public.partners(id),
  source_proposal_id UUID,
  is_partner_proprietary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE public.languages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  name TEXT NOT NULL
);

CREATE TABLE public.inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_reference_code TEXT NOT NULL,
  country_code VARCHAR(8) REFERENCES public.countries(code),
  status public.inquiry_status NOT NULL DEFAULT 'new',
  recommendation_id UUID REFERENCES public.recommendations(id),
  service_area_id UUID REFERENCES public.service_areas(id),
  preferred_language_id UUID REFERENCES public.languages(id),
  visitor_notes TEXT,
  requested_start_at TIMESTAMPTZ,
  requested_end_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.inquiry_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id UUID NOT NULL REFERENCES public.inquiries(id),
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  status public.match_status NOT NULL DEFAULT 'offered',
  offered_at TIMESTAMPTZ DEFAULT NOW(),
  viewed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '1 hour')
);

CREATE TABLE public.partner_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.inquiry_matches(id),
  response_type TEXT,
  status TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.partner_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_type TEXT NOT NULL,
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  country_code VARCHAR(8) DEFAULT 'RS',
  recommendation_id TEXT,
  linked_recommendation_id UUID,
  proposed_rec_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  rationale TEXT,
  origin TEXT DEFAULT 'partner_portal',
  review_state TEXT NOT NULL DEFAULT 'pending_review',
  curator_decision JSONB,
  revision INTEGER NOT NULL DEFAULT 1,
  curator_locked BOOLEAN NOT NULL DEFAULT FALSE,
  linked_work_item_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.proposal_revision_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID NOT NULL REFERENCES public.partner_proposals(id),
  revision INTEGER NOT NULL,
  previous_state TEXT,
  new_state TEXT NOT NULL,
  changed_by TEXT NOT NULL,
  payload_snapshot JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.recommendation_partner_eligibility (
  recommendation_id TEXT NOT NULL,
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  participation_state public.participation_state NOT NULL,
  passport_state public.passport_verification_state NOT NULL,
  routing_state public.routing_pool_state NOT NULL,
  priority_rank INT DEFAULT 1,
  contact_email TEXT,
  contact_phone TEXT,
  curator_locked BOOLEAN DEFAULT FALSE,
  curator_override_state TEXT,
  notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (recommendation_id, partner_id)
);

CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_auth_user_id UUID,
  actor_partner_id UUID,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  result TEXT,
  safe_metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.editorial_work_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  handler_key TEXT NOT NULL,
  scope_type TEXT,
  scope_id UUID,
  entity_type TEXT,
  entity_id UUID,
  proposed_value JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'pending'
);

CREATE TABLE public.partner_matching_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  recommendation_id TEXT,
  status TEXT DEFAULT 'pending'
);

CREATE TABLE public.partner_privileges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.personal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code VARCHAR(8) DEFAULT 'RS',
  status TEXT NOT NULL DEFAULT 'pending_review',
  visitor_title TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.private_escape_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  country_code VARCHAR(8) NOT NULL DEFAULT 'RS',
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT 'false'::jsonb
);

-- Baseline helper stubs referenced by 2A.2b RPCs
CREATE FUNCTION public.provision_partner_routing_taxonomy_internal(p_partner_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  RETURN;
END;
$$;

CREATE FUNCTION public.submit_recommendation_create_secure(
  p_author_id UUID,
  p_destination_id UUID,
  p_proposed_recommendation JSONB,
  p_idempotency_key TEXT,
  p_correlation_id UUID
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  RETURN jsonb_build_object('success', TRUE, 'work_item', jsonb_build_object('id', gen_random_uuid()));
END;
$$;

-- Existing public.idemo_* helpers (pre-2A.2b baseline)
CREATE FUNCTION public.idemo_is_super_admin() RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin', FALSE);
$$;
CREATE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.idemo_is_super_admin();
$$;
CREATE FUNCTION public.idemo_user_can_publish_country(p_country_code TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.idemo_is_super_admin();
$$;
CREATE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.idemo_is_super_admin();
$$;
CREATE FUNCTION public.idemo_user_can_manage_country_editorial(p_country_code TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.idemo_is_super_admin();
$$;
CREATE FUNCTION public.idemo_get_my_studio_country_scope() RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('authenticated', FALSE, 'is_super_admin', FALSE, 'allowed_countries', '[]'::jsonb);
$$;

-- Enable RLS across core content tables
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collection_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposal_revision_history ENABLE ROW LEVEL SECURITY;

-- Base schema & table grants mirroring Supabase
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.countries, public.service_areas, public.recommendations, public.editorial_collections, public.editorial_pillars, public.editorial_collection_pillars TO anon, authenticated;
GRANT SELECT ON public.partner_proposals, public.proposal_revision_history TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- Seed 2A.1a helper expected by 2A.2b preflight
CREATE OR REPLACE FUNCTION idemo_internal.user_is_super_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = p_user_id
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= NOW())
      AND COALESCE(u.raw_app_meta_data ->> 'role', '') = 'super_admin'
  );
$$;

ALTER FUNCTION idemo_internal.user_is_super_admin(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_is_super_admin(UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_is_super_admin(UUID) TO authenticated, service_role;

-- Seed 4 existing LIVE countries + 4 planned future countries + test users
INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, public_launch_status, allow_franchise_direct_publish)
VALUES
  ('RS', 'serbia', 'Serbia', 'Srbija', 'RSD', '+381', 'LIVE', TRUE),
  ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'LIVE', FALSE),
  ('HR', 'croatia', 'Croatia', 'Hrvatska', 'EUR', '+385', 'LIVE', FALSE),
  ('HU', 'hungary', 'Hungary', 'Magyarország', 'HUF', '+36', 'LIVE', FALSE),
  ('ES', 'spain', 'Spain', 'España', 'EUR', '+34', 'PLANNED', FALSE),
  ('IT', 'italy', 'Italy', 'Italia', 'EUR', '+39', 'PLANNED', FALSE),
  ('GR', 'greece', 'Greece', 'Ελλάδα', 'EUR', '+30', 'PLANNED', FALSE),
  ('TR', 'turkey', 'Turkey', 'Türkiye', 'TRY', '+90', 'PLANNED', FALSE);

INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
  ('${UID_SUPER_ADMIN}', 'creator@idemo.local', '{"role":"super_admin"}'::jsonb),
  ('${UID_ZZ_CURATOR}', 'zz-curator@idemo.local', '{"role":"studio_curator"}'::jsonb),
  ('${UID_HU_CURATOR}', 'hu-curator@idemo.local', '{"role":"studio_curator"}'::jsonb),
  ('${UID_PLAIN_USER}', 'visitor@idemo.local', '{}'::jsonb);

INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active) VALUES
  ('${UID_HU_CURATOR}', 'HU', 'curator', FALSE, TRUE);

INSERT INTO public.service_areas (id, code, country_code, name_en, name_sr) VALUES
  ('${SA_RS_ID}', 'sa-rs-belgrade', 'RS', 'Belgrade & Surroundings', 'Beograd i okolina');

INSERT INTO public.recommendations (source_id, country_code, service_area_id, title_en, title_sr, category, short_description_en, is_published)
VALUES
  ('RS-LIVE-01', 'RS', '${SA_RS_ID}', 'Belgrade Fortress Walk', 'Kalemegdan šetnja', 'History', 'Published RS live recommendation.', TRUE),
  ('RS-DRAFT-01', 'RS', '${SA_RS_ID}', 'RS Internal Draft', 'RS Nacrt', 'History', 'Unpublished RS draft.', FALSE);

INSERT INTO public.editorial_pillars (code, sort_order, translations, is_active)
VALUES ('roots', 10, '{"en":{"label":"Roots"}}'::jsonb, TRUE);

INSERT INTO public.editorial_collections (id, country_code, slug, category, hero_image, recommendation_ids, is_published)
VALUES ('EC-RS-ROOTS', 'RS', 'rs-roots', 'Heritage & Roots', '/assets/countries/serbia.jpg', ARRAY['RS-LIVE-01'], TRUE);
`;

async function main() {
  console.log("=== IDEMO Package 2A.3a Isolated Verification Runner (Governance 1.2) ===\n");

  // Capture live workspace baseline checksums BEFORE any work
  const beforeLiveHashes = Object.fromEntries(
    PATCHED_SRC_FILES.map((rel) => [rel, sha256File(path.join(ROOT, rel))])
  );

  const zzConfig = JSON.parse(fs.readFileSync(PATH_ZZ_CONFIG, "utf8"));
  const zzDraft = JSON.parse(fs.readFileSync(PATH_ZZ_DRAFT, "utf8"));
  const zzTeam = JSON.parse(fs.readFileSync(PATH_ZZ_TEAM, "utf8"));

  const db = new PGlite();
  await db.exec(BASELINE_SCHEMA_SQL);

  // T01: Apply 2A.2b forward SQL + 2A.3a forward SQL cleanly
  await runTest("T01", "Apply verified 2A.2b baseline + 2A.3a forward SQL cleanly", async () => {
    const sql2a2b = fs.readFileSync(PATH_2A2B_FORWARD, "utf8");
    const sql2a3a = fs.readFileSync(PATH_2A3A_FORWARD, "utf8");
    await db.exec(sql2a2b);
    await db.exec(sql2a3a);

    // Verify Correction #1 & #3: All 5 RPCs use idemo_internal.user_is_super_admin and zero purge RPC exists
    const fnCheck = await db.query(`
      SELECT proname, pg_get_functiondef(oid) AS def
      FROM pg_proc
      WHERE pronamespace = 'public'::regnamespace
        AND proname IN (
          'idemo_preview_country_draft_import_secure',
          'idemo_apply_country_draft_import_secure',
          'idemo_preview_country_team_provisioning_secure',
          'idemo_apply_country_team_provisioning_secure',
          'idemo_revoke_country_team_access_secure',
          'idemo_purge_test_country_data_secure'
        )
    `);
    const names = fnCheck.rows.map((r) => r.proname).sort();
    assert(names.length === 5, `Expected exactly 5 2A.3a RPCs (2 import + 3 team, no purge), got: ${names.join(", ")}`);
    assert(!names.includes("idemo_purge_test_country_data_secure"), "Purge RPC must NOT exist (Correction #3)");
    for (const row of fnCheck.rows) {
      assert(
        row.def.includes("idemo_internal.user_is_super_admin"),
        `${row.proname} must call verified 2A.2b helper idemo_internal.user_is_super_admin`
      );
    }
    return "2A.2b + 2A.3a applied; 2 import + 3 team RPCs verified; zero purge RPC";
  });

  // T02: Seed fictional country ZZ + sa-zz-central + enforce test country can NEVER be LIVE
  await runTest("T02", "Seed isolated test country ZZ + sa-zz-central; block LIVE promotion", async () => {
    await db.query(
      `INSERT INTO public.countries (
         code, slug, name_en, name_local, currency_code, phone_prefix,
         default_locale, public_launch_status, allow_franchise_direct_publish,
         config, is_test_country
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)`,
      [
        zzConfig.code,
        zzConfig.slug,
        zzConfig.name_en,
        zzConfig.name_local,
        zzConfig.currency_code,
        zzConfig.phone_prefix,
        zzConfig.default_locale,
        zzConfig.public_launch_status,
        zzConfig.allow_franchise_direct_publish,
        JSON.stringify(zzConfig.config),
        zzConfig.is_test_country,
      ]
    );

    const sa = zzConfig.serviceAreas[0];
    await db.query(
      `INSERT INTO public.service_areas (id, code, country_code, name_en, name_sr)
       VALUES ($1, $2, $3, $4, $5)`,
      [SA_ZZ_ID, sa.code, zzConfig.code, sa.name_en, sa.name_sr]
    );

    // Grant ZZ studio preview scope to UID_ZZ_CURATOR
    await db.query(
      `INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active)
       VALUES ($1, 'ZZ', 'curator', FALSE, TRUE)`,
      [UID_ZZ_CURATOR]
    );

    // Verify CHECK constraint blocks promoting is_test_country = TRUE to LIVE
    let blockedLive = false;
    try {
      await db.query(`UPDATE public.countries SET public_launch_status = 'LIVE' WHERE code = 'ZZ'`);
    } catch (err) {
      blockedLive = /chk_countries_test_never_live/i.test(String(err.message));
    }
    assert(blockedLive, "chk_countries_test_never_live must block setting ZZ to LIVE");
    return "ZZ seeded as STUDIO_DRAFT + is_test_country=true; LIVE promotion blocked";
  });

  // T03: Studio country scope RPC returns ZZ config for Super Admin & ZZ curator, hides ZZ from HU curator & plain user
  await runTest("T03", "Studio country scope RPC returns ZZ config only to authorized operators", async () => {
    const saScope = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_my_studio_country_scope() AS scope`
    );
    const saCountries = saScope.rows[0].scope.allowed_countries;
    const saZZ = saCountries.find((c) => c.country_code === "ZZ");
    assert(saZZ && saZZ.is_test_country === true && saZZ.config?.ianaTimeZone === "Europe/Berlin", "Super Admin must see ZZ with config + is_test_country");

    const zzScope = await execAsRole(
      db,
      { role: "authenticated", uid: UID_ZZ_CURATOR, appRole: "studio_curator" },
      `SELECT public.idemo_get_my_studio_country_scope() AS scope`
    );
    const zzCodes = zzScope.rows[0].scope.allowed_countries.map((c) => c.country_code);
    assert(zzCodes.length === 1 && zzCodes[0] === "ZZ", `ZZ curator must see only ZZ, got: ${zzCodes.join(",")}`);

    const huScope = await execAsRole(
      db,
      { role: "authenticated", uid: UID_HU_CURATOR, appRole: "studio_curator" },
      `SELECT public.idemo_get_my_studio_country_scope() AS scope`
    );
    const huCodes = huScope.rows[0].scope.allowed_countries.map((c) => c.country_code);
    assert(!huCodes.includes("ZZ") && huCodes.includes("HU"), `HU curator must NOT see ZZ, got: ${huCodes.join(",")}`);

    const plainScope = await execAsRole(
      db,
      { role: "authenticated", uid: UID_PLAIN_USER },
      `SELECT public.idemo_get_my_studio_country_scope() AS scope`
    );
    assert(plainScope.rows[0].scope.allowed_countries.length === 0, "Plain visitor must receive 0 studio countries");
    return "Super Admin + ZZ curator scoped; HU curator & plain user isolated";
  });

  // T04: Draft import preview (dry run) + RBAC / fail-closed rejection
  await runTest("T04", "Draft import preview (zero writes) + fail-closed RBAC & validation", async () => {
    // Non-Super-Admin rejected (returns {success:false, error:'FORBIDDEN'})
    const nonAdminRes = await execAsRole(
      db,
      { role: "authenticated", uid: UID_ZZ_CURATOR, appRole: "studio_curator" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    assert(
      nonAdminRes.rows[0].res.success === false && nonAdminRes.rows[0].res.error === "FORBIDDEN",
      `Non-Super-Admin must be rejected with FORBIDDEN, got ${JSON.stringify(nonAdminRes.rows[0].res)}`
    );

    // Unattributed service_role (auth.uid() IS NULL) fails closed UNAUTHORIZED
    const unattrRes = await execAsRole(
      db,
      { role: "service_role", uid: null },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    assert(
      unattrRes.rows[0].res.success === false && unattrRes.rows[0].res.error === "UNAUTHORIZED",
      `Unattributed service_role call must fail closed UNAUTHORIZED, got ${JSON.stringify(unattrRes.rows[0].res)}`
    );

    // Valid Super Admin preview
    const prevRes = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    const prev = prevRes.rows[0].res;
    assert(prev.valid === true && prev.success === true, `Expected valid dry_run preview, got ${JSON.stringify(prev)}`);
    assert(prev.summary.to_create === 1 && prev.summary.roots_count === 1, "Expected to_create=1, roots_count=1");
    const warnCodes = prev.review_warnings.map((w) => w.code);
    assert(warnCodes.includes("PENDING_HUMAN_MEDIA_APPROVAL"), "Expected PENDING_HUMAN_MEDIA_APPROVAL warning");

    // Confirm zero rows written by preview
    const countZZ = await db.query(`SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZZ'`);
    assert(countZZ.rows[0].c === 0, "Preview must write 0 rows");

    // Invalid payloads rejected: wrong format, non-draft mode, country mismatch, bad coords, unknown serviceAreaId, duplicate key
    const badCases = [
      { ...zzDraft, format: "wrong-format" },
      { ...zzDraft, mode: "published" },
      { ...zzDraft, countryCode: "RS" },
      {
        ...zzDraft,
        recommendations: [{ ...zzDraft.recommendations[0], serviceAreaId: "sa-zz-nonexistent" }],
      },
      {
        ...zzDraft,
        recommendations: [{ ...zzDraft.recommendations[0], coordinates: { lat: 44.8, lng: 20.4 } }], // Belgrade outside ZZ bounds
      },
      {
        ...zzDraft,
        recommendations: [zzDraft.recommendations[0], zzDraft.recommendations[0]],
      },
    ];
    for (const bad of badCases) {
      const r = await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
        [JSON.stringify(bad)]
      );
      assert(r.rows[0].res.valid === false && r.rows[0].res.blocking_errors.length > 0, `Bad payload must fail preview: ${JSON.stringify(bad.format || bad.mode || bad.countryCode)}`);
    }
    return "Preview valid (0 writes); 6 invalid shapes + non-Super-Admin + unattributed service_role blocked";
  });

  // T05: Apply draft import -> creates ZZ-01 draft + EC-ZZ-ROOTS draft + audit log
  let zzRecUuid = null;
  await runTest("T05", "Apply ZZ-01 draft import -> creates draft rec, EC-ZZ-ROOTS collection, audit log", async () => {
    const applyRes = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    const applied = applyRes.rows[0].res;
    assert(applied.success === true && applied.created === 1 && applied.updated === 0, `Unexpected apply result: ${JSON.stringify(applied)}`);
    assert(applied.roots_collection_id === "EC-ZZ-ROOTS", "Expected EC-ZZ-ROOTS linked");

    const recRow = (await db.query(`SELECT * FROM public.recommendations WHERE source_id = 'ZZ-01'`)).rows[0];
    assert(recRow && recRow.country_code === "ZZ" && recRow.is_published === false, "ZZ-01 must be draft (is_published=false)");
    assert(recRow.service_area_id === SA_ZZ_ID, "ZZ-01 must link to sa-zz-central UUID");
    assert(recRow.image_url === null, "ZZ-01 image_url must stay NULL (Principle 40)");
    assert(recRow.metadata?.mandatoryRoots === true, "mandatoryRoots preserved in metadata");
    assert(recRow.metadata?.pillar === "ROOTS", "pillar preserved in metadata");
    assert(recRow.metadata?.draft_import?.format === "IDEMO-country-draft-v1", "draft_import format preserved in metadata");
    zzRecUuid = recRow.id;

    const colRow = (await db.query(`SELECT * FROM public.editorial_collections WHERE id = 'EC-ZZ-ROOTS'`)).rows[0];
    assert(colRow && colRow.country_code === "ZZ" && colRow.is_published === false, "EC-ZZ-ROOTS must be draft");
    assert(colRow.recommendation_ids.includes("ZZ-01"), "EC-ZZ-ROOTS must include ZZ-01");

    const pillarLink = await db.query(
      `SELECT 1 FROM public.editorial_collection_pillars WHERE collection_id = 'EC-ZZ-ROOTS' AND pillar_code = 'roots'`
    );
    assert(pillarLink.rows.length === 1, "EC-ZZ-ROOTS must link to roots pillar");

    const auditRow = (await db.query(`SELECT * FROM public.audit_logs WHERE action = 'COUNTRY_DRAFT_IMPORT_APPLIED' AND resource_id = 'ZZ'`)).rows[0];
    assert(auditRow && auditRow.actor_auth_user_id === UID_SUPER_ADMIN && auditRow.result === "success", "Audit log row must record actor_auth_user_id and result=success");
    return `ZZ-01 (${zzRecUuid}) + EC-ZZ-ROOTS + audit_logs verified`;
  });

  // T06: Controlled draft re-import: duplicate prevention + Principle 40 media/editorial decision preservation
  await runTest("T06", "Controlled draft re-import: 0 duplicates + Principle 40 media & editorial preservation", async () => {
    // Simulate human media approval + editorial decision on the DRAFT record
    await db.query(
      `UPDATE public.recommendations
       SET image_url = '/assets/approved/zz-01-human-approved.jpg',
           metadata = COALESCE(metadata, '{}'::jsonb)
             || '{"mediaApproval":{"status":"human_approved","approvedBy":"creator"},"editorialDecision":{"status":"reviewed","note":"Keep serene tone"}}'::jsonb
       WHERE source_id = 'ZZ-01'`
    );

    const updatedDraft = structuredClone(zzDraft);
    updatedDraft.recommendations[0].translations.en.title = "Old Mill Valley Stone Bridge (Revised Draft)";

    const reApply = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(updatedDraft)]
    );
    assert(reApply.rows[0].res.created === 0 && reApply.rows[0].res.updated === 1, "Re-import must update in place (created=0, updated=1)");

    const rows = (await db.query(`SELECT * FROM public.recommendations WHERE country_code = 'ZZ'`)).rows;
    assert(rows.length === 1 && rows[0].id === zzRecUuid, "Must have exactly 1 ZZ recommendation with identical UUID (0 duplicates)");
    assert(rows[0].title_en === "Old Mill Valley Stone Bridge (Revised Draft)", "Draft title update applied");
    assert(rows[0].image_url === "/assets/approved/zz-01-human-approved.jpg", "Human-approved image_url MUST be preserved (Principle 40)");
    assert(rows[0].metadata?.mediaApproval?.status === "human_approved", "mediaApproval MUST be preserved");
    assert(rows[0].metadata?.editorialDecision?.note === "Keep serene tone", "editorialDecision MUST be preserved");
    return "0 duplicates; same UUID; image_url + mediaApproval + editorialDecision preserved";
  });

  // T07: Creator Correction #2 — Reject updates to published recommendations AND published collections
  await runTest("T07", "Correction #2: Reject draft import over published recommendation AND published collection", async () => {
    // Part A: Publish ZZ-01 temporarily -> preview & apply MUST reject with PUBLISHED_RECORD_PROTECTED
    await db.query(`UPDATE public.recommendations SET is_published = TRUE WHERE source_id = 'ZZ-01'`);
    const prevPubRec = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    assert(
      prevPubRec.rows[0].res.valid === false &&
        prevPubRec.rows[0].res.blocking_errors.some((e) => e.code === "PUBLISHED_RECORD_PROTECTED"),
      `Preview must block published recommendation with PUBLISHED_RECORD_PROTECTED, got: ${JSON.stringify(prevPubRec.rows[0].res)}`
    );

    const applyRecRes = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    assert(
      applyRecRes.rows[0].res.success === false &&
        applyRecRes.rows[0].res.applied === false &&
        (applyRecRes.rows[0].res.blocking_errors || []).some((e) => e.code === "PUBLISHED_RECORD_PROTECTED"),
      `Apply must reject overwriting published recommendation, got ${JSON.stringify(applyRecRes.rows[0].res)}`
    );
    const untouchedTitle = (await db.query(`SELECT title_en FROM public.recommendations WHERE source_id = 'ZZ-01'`)).rows[0].title_en;
    assert(untouchedTitle === "Old Mill Valley Stone Bridge (Revised Draft)", "Published recommendation title must remain untouched");

    // Part B: Restore ZZ-01 to draft, publish EC-ZZ-ROOTS -> preview & apply MUST reject with PUBLISHED_COLLECTION_PROTECTED
    await db.query(`UPDATE public.recommendations SET is_published = FALSE WHERE source_id = 'ZZ-01'`);
    await db.query(`UPDATE public.editorial_collections SET is_published = TRUE WHERE id = 'EC-ZZ-ROOTS'`);

    const prevPubCol = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    assert(
      prevPubCol.rows[0].res.valid === false &&
        prevPubCol.rows[0].res.blocking_errors.some((e) => e.code === "PUBLISHED_COLLECTION_PROTECTED"),
      `Preview must block published collection with PUBLISHED_COLLECTION_PROTECTED, got: ${JSON.stringify(prevPubCol.rows[0].res)}`
    );

    const applyColRes = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    assert(
      applyColRes.rows[0].res.success === false &&
        applyColRes.rows[0].res.applied === false &&
        (applyColRes.rows[0].res.blocking_errors || []).some((e) => e.code === "PUBLISHED_COLLECTION_PROTECTED"),
      `Apply must reject overwriting published collection, got ${JSON.stringify(applyColRes.rows[0].res)}`
    );

    // Restore EC-ZZ-ROOTS to draft
    await db.query(`UPDATE public.editorial_collections SET is_published = FALSE WHERE id = 'EC-ZZ-ROOTS'`);
    return "PUBLISHED_RECORD_PROTECTED and PUBLISHED_COLLECTION_PROTECTED both enforced on preview + apply";
  });

  // T08: Creator Correction #4 — Visitor RLS invisibility WITH AND WITHOUT anon SELECT on public.countries
  await runTest("T08", "Correction #4: Visitor RLS invisibility both WITH and WITHOUT anon SELECT on public.countries", async () => {
    // Flip ZZ-01 and EC-ZZ-ROOTS to is_published = TRUE momentarily to prove country launch status STILL blocks visitor reads!
    await db.query(`UPDATE public.recommendations SET is_published = TRUE WHERE source_id = 'ZZ-01'`);
    await db.query(`UPDATE public.editorial_collections SET is_published = TRUE WHERE id = 'EC-ZZ-ROOTS'`);

    // Case 1: anon WITH SELECT on public.countries
    const anonCountries1 = await execAsRole(db, { role: "anon" }, `SELECT code FROM public.countries ORDER BY code`);
    assert(!anonCountries1.rows.some((r) => r.code === "ZZ" || r.code === "ES"), "anon must NOT see ZZ or PLANNED countries");
    assert(anonCountries1.rows.map((r) => r.code).join(",") === "HR,HU,ME,RS", `anon must see only 4 LIVE countries, got ${anonCountries1.rows.map((r) => r.code).join(",")}`);

    const anonRecs1 = await execAsRole(db, { role: "anon" }, `SELECT source_id, country_code FROM public.recommendations`);
    assert(anonRecs1.rows.length === 1 && anonRecs1.rows[0].source_id === "RS-LIVE-01", "anon must see ONLY live RS published rec, 0 ZZ recs");

    const anonCols1 = await execAsRole(db, { role: "anon" }, `SELECT id FROM public.editorial_collections`);
    assert(anonCols1.rows.length === 1 && anonCols1.rows[0].id === "EC-RS-ROOTS", "anon must see 0 ZZ collections");

    const anonSa1 = await execAsRole(db, { role: "anon" }, `SELECT code FROM public.service_areas`);
    assert(anonSa1.rows.length === 1 && anonSa1.rows[0].code === "sa-rs-belgrade", "anon must see 0 ZZ service areas");

    // Case 2: REVOKE SELECT ON public.countries FROM anon (Correction #4 strict test!)
    await db.exec(`REVOKE SELECT ON public.countries FROM anon`);
    let directCountriesDenied = false;
    try {
      await execAsRole(db, { role: "anon" }, `SELECT code FROM public.countries`);
    } catch (err) {
      directCountriesDenied = /permission denied/i.test(err.message);
    }
    assert(directCountriesDenied, "After REVOKE, anon direct SELECT on public.countries must fail with permission denied");

    // CRITICAL: anon reading recommendations, collections, and service_areas MUST STILL SUCCEED for LIVE RS AND return 0 ZZ rows!
    const anonRecs2 = await execAsRole(db, { role: "anon" }, `SELECT source_id, country_code FROM public.recommendations`);
    assert(anonRecs2.rows.length === 1 && anonRecs2.rows[0].source_id === "RS-LIVE-01", "With countries revoked, anon must still read RS live rec and 0 ZZ recs");

    const anonCols2 = await execAsRole(db, { role: "anon" }, `SELECT id FROM public.editorial_collections`);
    assert(anonCols2.rows.length === 1 && anonCols2.rows[0].id === "EC-RS-ROOTS", "With countries revoked, anon must still read RS live collection and 0 ZZ cols");

    const anonSa2 = await execAsRole(db, { role: "anon" }, `SELECT code FROM public.service_areas`);
    assert(anonSa2.rows.length === 1 && anonSa2.rows[0].code === "sa-rs-belgrade", "With countries revoked, anon must still read RS service area and 0 ZZ service areas");

    // Confirm anon has ZERO schema privilege on idemo_internal and ZERO execute on import RPCs
    const privs = (await db.query(`
      SELECT
        has_schema_privilege('anon', 'idemo_internal', 'USAGE') AS anon_internal,
        has_function_privilege('anon', 'public.idemo_preview_country_draft_import_secure(text,jsonb,text)', 'EXECUTE') AS anon_preview,
        has_function_privilege('anon', 'public.idemo_apply_country_draft_import_secure(text,jsonb,text)', 'EXECUTE') AS anon_apply
    `)).rows[0];
    assert(!privs.anon_internal && !privs.anon_preview && !privs.anon_apply, "anon must have zero access to idemo_internal or import RPCs");

    // Authenticated user isolation: plain visitor = 0 ZZ, HU curator = 0 ZZ, ZZ curator = sees ZZ, Super Admin = sees ZZ
    const plainRecs = await execAsRole(db, { role: "authenticated", uid: UID_PLAIN_USER }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZZ'`);
    const huRecs = await execAsRole(db, { role: "authenticated", uid: UID_HU_CURATOR, appRole: "studio_curator" }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZZ'`);
    const zzRecs = await execAsRole(db, { role: "authenticated", uid: UID_ZZ_CURATOR, appRole: "studio_curator" }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZZ'`);
    const saRecs = await execAsRole(db, { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZZ'`);
    assert(plainRecs.rows.length === 0 && huRecs.rows.length === 0, "Plain visitor and HU curator must see 0 ZZ rows");
    assert(zzRecs.rows.length === 1 && saRecs.rows.length === 1, "ZZ curator and Super Admin must see ZZ draft/preview row");

    // Restore ZZ-01 and EC-ZZ-ROOTS to draft & restore grant for remaining checks
    await db.query(`UPDATE public.recommendations SET is_published = FALSE WHERE source_id = 'ZZ-01'`);
    await db.query(`UPDATE public.editorial_collections SET is_published = FALSE WHERE id = 'EC-ZZ-ROOTS'`);
    await db.exec(`GRANT SELECT ON public.countries TO anon`);
    return "0 ZZ rows for anon (with & without countries SELECT), plain user, and HU curator; 1 RS live row preserved";
  });

  // T09: Transaction-based cleanup (Correction #3) + Emergency rollback & clean reapply parity
  await runTest("T09", "Correction #3 transaction cleanup + rollback & forward reapply parity", async () => {
    // Verify transaction-based disposable import cleanup leaves zero residue
    const tempDraft = structuredClone(zzDraft);
    tempDraft.recommendations[0].key = "ZZ-99";
    await db.exec("BEGIN");
    await db.query("SELECT set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: UID_SUPER_ADMIN, role: "authenticated", app_metadata: { role: "super_admin" } }),
    ]);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [UID_SUPER_ADMIN]);
    await db.exec("SET LOCAL ROLE authenticated");
    const txRes = await db.query(
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(tempDraft)]
    );
    assert(txRes.rows[0].res.created === 1, "Disposable tx import created ZZ-99 inside transaction");
    await db.exec("ROLLBACK");

    const afterTx = await db.query(`SELECT count(*)::int AS c FROM public.recommendations WHERE source_id = 'ZZ-99'`);
    assert(afterTx.rows[0].c === 0, "ROLLBACK left zero ZZ-99 residue");

    // Execute rollback SQL -> confirm import RPCs removed, non-LIVE protection STILL active!
    const rollbackSql = fs.readFileSync(PATH_2A3A_ROLLBACK, "utf8");
    await db.exec(rollbackSql);

    const rpcsAfterRb = await db.query(`
      SELECT proname FROM pg_proc
      WHERE pronamespace = 'public'::regnamespace
        AND proname IN (
          'idemo_preview_country_draft_import_secure',
          'idemo_apply_country_draft_import_secure',
          'idemo_preview_country_team_provisioning_secure',
          'idemo_apply_country_team_provisioning_secure',
          'idemo_revoke_country_team_access_secure'
        )
    `);
    assert(rpcsAfterRb.rows.length === 0, "Rollback must drop all 5 import + team provisioning RPCs");

    // Even after rollback, anon still sees 0 ZZ rows
    const anonAfterRb = await execAsRole(db, { role: "anon" }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZZ'`);
    assert(anonAfterRb.rows.length === 0, "Rollback must preserve non-LIVE ZZ invisibility");

    // Reapply 2A.3a forward SQL cleanly (idempotency check)
    const forwardSql = fs.readFileSync(PATH_2A3A_FORWARD, "utf8");
    await db.exec(forwardSql);
    const prevAgain = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zzDraft)]
    );
    assert(prevAgain.rows[0].res.valid === true, "Reapplied 2A.3a forward SQL functions cleanly");
    return "Transaction rollback cleanup (0 residue) + rollback/reapply parity (all 5 RPCs) verified";
  });

  // =========================================================================
  // STUDIO TEAM PROVISIONING VERIFICATION (T16 - T19, synthetic ZZ accounts)
  // =========================================================================
  const ZZ_TEAM_UIDS = {
    editorial_lead: "55555555-5555-4555-8555-555555555501",
    curator: "55555555-5555-4555-8555-555555555502",
    partner_manager: "55555555-5555-4555-8555-555555555503",
    translator: "55555555-5555-4555-8555-555555555504",
    release_manager: "55555555-5555-4555-8555-555555555505",
  };

  // T16: Studio team provisioning security invariants, separation from editorial JSON, and invite-first gate
  await runTest("T16", "Studio team provisioning: RBAC, zero credentials/shared accounts/escalation, editorial separation, invite-first gate", async () => {
    // Verify anon has ZERO execute on all 3 team RPCs
    const teamPrivs = (await db.query(`
      SELECT
        has_function_privilege('anon', 'public.idemo_preview_country_team_provisioning_secure(text,jsonb)', 'EXECUTE') AS p1,
        has_function_privilege('anon', 'public.idemo_apply_country_team_provisioning_secure(text,jsonb)', 'EXECUTE') AS p2,
        has_function_privilege('anon', 'public.idemo_revoke_country_team_access_secure(text,uuid,text)', 'EXECUTE') AS p3
    `)).rows[0];
    assert(!teamPrivs.p1 && !teamPrivs.p2 && !teamPrivs.p3, "anon must have ZERO EXECUTE on team provisioning RPCs");

    // Non-Super-Admin rejected FORBIDDEN; unattributed service_role rejected UNAUTHORIZED
    const nonAdminTeam = await execAsRole(
      db,
      { role: "authenticated", uid: UID_ZZ_CURATOR, appRole: "studio_curator" },
      `SELECT public.idemo_preview_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
      [JSON.stringify(zzTeam)]
    );
    assert(nonAdminTeam.rows[0].res.error === "FORBIDDEN", "Non-Super-Admin must fail closed FORBIDDEN");

    const unattrTeam = await execAsRole(
      db,
      { role: "service_role", uid: null },
      `SELECT public.idemo_apply_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
      [JSON.stringify(zzTeam)]
    );
    assert(unattrTeam.rows[0].res.error === "UNAUTHORIZED", "Unattributed service_role must fail closed UNAUTHORIZED");

    // Before individual auth.users accounts are invited, preview flags all 5 as invite_required and apply refuses with AUTH_INVITE_REQUIRED
    const preInvitePreview = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
      [JSON.stringify(zzTeam)]
    )).rows[0].res;
    assert(
      preInvitePreview.valid === true &&
        preInvitePreview.ready_to_apply === false &&
        preInvitePreview.summary.invite_required === 5 &&
        preInvitePreview.invites_required_emails.length === 5,
      `Pre-invite preview must flag 5 invite_required emails, got ${JSON.stringify(preInvitePreview)}`
    );

    const preInviteApply = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
      [JSON.stringify(zzTeam)]
    )).rows[0].res;
    assert(preInviteApply.applied === false && preInviteApply.error === "AUTH_INVITE_REQUIRED", "Apply must block until individual Supabase Auth invites exist");

    // Negative security checks (all must be rejected!)
    const badTeamPayloads = [
      { label: "embedded password", code: "EMBEDDED_CREDENTIALS_FORBIDDEN", payload: { ...zzTeam, members: [{ ...zzTeam.members[0], password: "bad" }] } },
      { label: "shared mailbox", code: "SHARED_CREDENTIAL_FORBIDDEN", payload: { ...zzTeam, members: [{ email: "team@synthetic.idemo.test", assignedRole: "curator" }] } },
      { label: "super_admin escalation", code: "FORBIDDEN_ROLE_ESCALATION", payload: { ...zzTeam, members: [{ email: "zz.exec@synthetic.idemo.test", assignedRole: "super_admin" }] } },
      { label: "publish enabled on onboarding", code: "PUBLICATION_DISABLED_BY_DEFAULT", payload: { ...zzTeam, members: [{ ...zzTeam.members[0], canPublishPublic: true }] } },
      { label: "cross-country member grant", code: "CROSS_COUNTRY_GRANT_FORBIDDEN", payload: { ...zzTeam, members: [{ ...zzTeam.members[0], countryCode: "RS" }] } },
      { label: "mixed editorial into team", code: "EDITORIAL_CONTENT_MUST_BE_SEPARATE", payload: { ...zzTeam, recommendations: zzDraft.recommendations } },
    ];
    for (const tc of badTeamPayloads) {
      const r = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_preview_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
        [JSON.stringify(tc.payload)]
      )).rows[0].res;
      assert(
        r.valid === false && (r.blocking_errors || []).some((e) => e.code === tc.code),
        `Expected ${tc.code} for ${tc.label}, got ${JSON.stringify(r)}`
      );
    }

    // Also verify editorial draft import rejects mixed team config (TEAM_CONFIG_MUST_BE_SEPARATE)
    const mixedEditorial = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify({ ...zzDraft, members: zzTeam.members })]
    )).rows[0].res;
    assert(
      mixedEditorial.valid === false &&
        (mixedEditorial.blocking_errors || []).some((e) => e.code === "TEAM_CONFIG_MUST_BE_SEPARATE"),
      `Editorial importer must reject mixed team config, got ${JSON.stringify(mixedEditorial)}`
    );
    return "All 6 forbidden team patterns + mixed editorial/team + invite-first gate + RBAC verified";
  });

  // T17: Provision all 5 synthetic ZZ Studio roles via configuration (zero passwords, publish disabled by default)
  await runTest("T17", "Provision 5 synthetic ZZ Studio roles via IDEMO-country-team-v1 (publish disabled by default)", async () => {
    // Simulate completed individual Supabase Auth invitations in isolated auth.users (zero shared/embedded passwords)
    for (const member of zzTeam.members) {
      const uid = ZZ_TEAM_UIDS[member.assignedRole];
      await db.query(
        `INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
         VALUES ($1, $2, '{"role":"studio_operator"}'::jsonb, $3::jsonb)`,
        [uid, member.email, JSON.stringify({ display_name: member.displayName })]
      );
    }

    const previewReady = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
      [JSON.stringify(zzTeam)]
    )).rows[0].res;
    assert(
      previewReady.valid === true && previewReady.ready_to_apply === true && previewReady.summary.ready_to_grant === 5,
      `Expected 5 ready_to_grant after individual invites, got ${JSON.stringify(previewReady)}`
    );

    const applied = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
      [JSON.stringify(zzTeam)]
    )).rows[0].res;
    assert(
      applied.success === true && applied.applied === true && applied.created === 5 && applied.default_publication_authority === false,
      `Expected 5 created grants with publication disabled, got ${JSON.stringify(applied)}`
    );

    // Idempotent re-apply creates 0 duplicates
    const reApplied = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
      [JSON.stringify(zzTeam)]
    )).rows[0].res;
    assert(reApplied.created === 0 && reApplied.updated === 5, "Re-apply must update in place with 0 duplicates");

    // Verify all 5 rows in studio_country_access
    const grants = (await db.query(
      `SELECT auth_user_id, country_code, assigned_role, can_publish_public, is_active, granted_by
       FROM public.studio_country_access
       WHERE auth_user_id = ANY($1::uuid[])
       ORDER BY assigned_role`,
      [Object.values(ZZ_TEAM_UIDS)]
    )).rows;
    assert(grants.length === 5, `Expected 5 ZZ team grants, got ${grants.length}`);
    for (const g of grants) {
      assert(g.country_code === "ZZ", "Every provisioned grant must be strictly ZZ");
      assert(g.can_publish_public === false, `Publication must be disabled by default for ${g.assigned_role}`);
      assert(g.is_active === true, `Grant must be active for ${g.assigned_role}`);
      assert(g.granted_by === UID_SUPER_ADMIN, "granted_by must record Super Admin");
    }

    const audit = (await db.query(
      `SELECT * FROM public.audit_logs WHERE action = 'COUNTRY_TEAM_PROVISIONED' AND resource_id = 'ZZ'`
    )).rows;
    assert(audit.length >= 1 && audit[0].actor_auth_user_id === UID_SUPER_ADMIN, "COUNTRY_TEAM_PROVISIONED audit log recorded");
    return "5 synthetic ZZ roles provisioned (0 duplicates; all can_publish_public=false; audit logged)";
  });

  // T18: Verify 2A.2b role capability matrix, zero cross-country access, and central Super Admin oversight
  await runTest("T18", "Verify 2A.2b 5-role capability matrix, zero cross-country access & central Super Admin oversight", async () => {
    // Seed 1 synthetic ZZ partner & 1 RS partner + 1 ZZ proposal to test actual 2A.2b RPCs
    const P_ZZ = "66666666-6666-4666-8666-666666666601";
    const P_RS = "66666666-6666-4666-8666-666666666602";
    const PROP_ZZ = "77777777-7777-4777-8777-777777777701";
    await db.query(
      `INSERT INTO public.partners (id, public_code, name, country_code, status)
       VALUES ($1, 'ZZ-P1', 'ZZ Synthetic Guide', 'ZZ', 'candidate'),
              ($2, 'RS-P1', 'RS Baseline Guide', 'RS', 'active')`,
      [P_ZZ, P_RS]
    );
    await db.query(
      `INSERT INTO public.partner_profile_content (partner_id, review_status)
       VALUES ($1, 'pending_review'), ($2, 'approved')`,
      [P_ZZ, P_RS]
    );
    await db.query(
      `INSERT INTO public.partner_proposals (id, proposal_type, partner_id, country_code, recommendation_id, rationale)
       VALUES ($1, 'new_recommendation', $2, 'ZZ', 'ZZ-01', 'Synthetic ZZ proposal')`,
      [PROP_ZZ, P_ZZ]
    );

    // Every synthetic ZZ role: scoped strictly to ZZ, 0 RS access, can_publish_public=FALSE, zero Super Admin escalation
    for (const [roleName, uid] of Object.entries(ZZ_TEAM_UIDS)) {
      const check = (await execAsRole(
        db,
        { role: "authenticated", uid, appRole: "studio_operator" },
        `SELECT
           public.idemo_is_super_admin() AS is_super,
           public.idemo_user_has_country_access('ZZ') AS has_zz,
           public.idemo_user_has_country_access('RS') AS has_rs,
           public.idemo_user_can_preview_country_editorial('ZZ') AS preview_zz,
           public.idemo_user_can_preview_country_editorial('RS') AS preview_rs,
           public.idemo_user_can_publish_country('ZZ') AS pub_zz,
           public.idemo_user_can_publish_country('RS') AS pub_rs,
           public.idemo_get_my_studio_country_scope() AS scope`
      )).rows[0];

      assert(check.is_super === false, `${roleName} must NEVER have super_admin`);
      assert(check.has_zz === true && check.preview_zz === true, `${roleName} must have ZZ access & editorial preview`);
      assert(check.has_rs === false && check.preview_rs === false, `${roleName} must have ZERO RS cross-country access`);
      assert(check.pub_zz === false && check.pub_rs === false, `${roleName} must have publication authority DISABLED`);
      const scopeCodes = check.scope.allowed_countries.map((c) => c.country_code);
      assert(scopeCodes.length === 1 && scopeCodes[0] === "ZZ", `${roleName} scope must contain ONLY ZZ, got ${scopeCodes.join(",")}`);
      assert(check.scope.allowed_countries[0].can_publish_public === false, `${roleName} scope effective can_publish_public must be false`);

      // Verify RLS allows reading ZZ-01 draft and blocks RS-DRAFT-01
      const draftCheck = (await execAsRole(
        db,
        { role: "authenticated", uid, appRole: "studio_operator" },
        `SELECT source_id FROM public.recommendations WHERE is_published = FALSE ORDER BY source_id`
      )).rows.map((r) => r.source_id);
      assert(draftCheck.includes("ZZ-01") && !draftCheck.includes("RS-DRAFT-01"), `${roleName} must see ZZ-01 draft and 0 RS drafts`);
    }

    // Role-specific 2A.2b enforcement checks:
    // 1. partner_manager reads ZZ partner review queue (and sees 0 RS partners), while curator is blocked
    const pmQueue = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.partner_manager, appRole: "studio_operator" },
      `SELECT public.fetch_partner_profile_review_queue_secure('all') AS res`
    )).rows[0].res;
    assert(
      pmQueue.success === true && pmQueue.count === 1 && pmQueue.profiles[0].partner_id === P_ZZ,
      `ZZ partner_manager must see ONLY ZZ partner queue, got ${JSON.stringify(pmQueue)}`
    );

    const curatorPartnerQueue = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.curator, appRole: "studio_operator" },
      `SELECT public.fetch_partner_profile_review_queue_secure('all') AS res`
    )).rows[0].res;
    assert(
      curatorPartnerQueue.success === false && curatorPartnerQueue.error === "FORBIDDEN",
      `ZZ curator must be blocked from partner review queue, got ${JSON.stringify(curatorPartnerQueue)}`
    );

    // 2. editorial_lead & curator read ZZ proposals; translator blocked
    const leadProps = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.editorial_lead, appRole: "studio_operator" },
      `SELECT public.fetch_authoritative_partner_proposals_secure('all', 100) AS res`
    )).rows[0].res;
    const curatorProps = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.curator, appRole: "studio_operator" },
      `SELECT public.fetch_authoritative_partner_proposals_secure('all', 100) AS res`
    )).rows[0].res;
    assert(leadProps.success === true && leadProps.count === 1 && curatorProps.success === true && curatorProps.count === 1, "ZZ editorial_lead & curator must see ZZ proposal");

    const translatorProps = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.translator, appRole: "studio_operator" },
      `SELECT public.fetch_authoritative_partner_proposals_secure('all', 100) AS res`
    )).rows[0].res;
    assert(
      translatorProps.success === false && translatorProps.error === "FORBIDDEN",
      `ZZ translator must be blocked from partner proposals queue, got ${JSON.stringify(translatorProps)}`
    );

    // 3. curator CANNOT decide ZZ proposal (only editorial_lead or super_admin may decide!)
    const curatorDecide = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.curator, appRole: "studio_operator" },
      `SELECT public.curator_decide_proposal_secure($1::uuid, 'curator_rejected', 'curator attempt') AS res`,
      [PROP_ZZ]
    )).rows[0].res;
    assert(
      curatorDecide.success === false && curatorDecide.error === "FORBIDDEN",
      `ZZ curator must be blocked from deciding proposals (editorial_lead authority only), got ${JSON.stringify(curatorDecide)}`
    );

    // Confirm ZZ editorial_lead CAN decide ZZ proposal (positive authority proof)
    const leadDecide = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.editorial_lead, appRole: "studio_operator" },
      `SELECT public.curator_decide_proposal_secure($1::uuid, 'curator_rejected', 'editorial lead review') AS res`,
      [PROP_ZZ]
    )).rows[0].res;
    assert(
      leadDecide.success === true,
      `ZZ editorial_lead must be authorized to decide ZZ proposals, got ${JSON.stringify(leadDecide)}`
    );

    // 4. Central Super Admin retains global oversight across RS + ZZ without any studio_country_access row
    const superCheck = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT
         public.idemo_is_super_admin() AS is_super,
         public.idemo_user_has_country_access('ZZ') AS has_zz,
         public.idemo_user_has_country_access('RS') AS has_rs,
         public.fetch_partner_profile_review_queue_secure('all') AS all_partners_res`
    )).rows[0];
    assert(
      superCheck.is_super && superCheck.has_zz && superCheck.has_rs && superCheck.all_partners_res.count === 2,
      `Central Super Admin must retain global oversight across RS and ZZ, got ${JSON.stringify(superCheck)}`
    );
    return "All 5 ZZ roles strictly isolated to ZZ with exact 2A.2b capabilities; Central Super Admin global oversight verified";
  });

  // T19: Country-specific access revocation (audit-logged, immediate RLS/scope cut-off, zero blast radius)
  await runTest("T19", "Country-specific team access revocation (immediate cut-off, audit logged, other ZZ roles unaffected)", async () => {
    // Non-Super-Admin blocked from revoking
    const nonAdminRevoke = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.editorial_lead, appRole: "studio_operator" },
      `SELECT public.idemo_revoke_country_team_access_secure('ZZ', $1::uuid, 'unauthorized attempt') AS res`,
      [ZZ_TEAM_UIDS.curator]
    )).rows[0].res;
    assert(nonAdminRevoke.revoked === false && nonAdminRevoke.error === "FORBIDDEN", "Non-Super-Admin must be blocked from revoking access");

    // Empty reason blocked
    const noReason = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_revoke_country_team_access_secure('ZZ', $1::uuid, '   ') AS res`,
      [ZZ_TEAM_UIDS.curator]
    )).rows[0].res;
    assert(noReason.revoked === false && noReason.error === "REASON_REQUIRED", "Empty revocation reason must fail closed");

    // Super Admin revokes synthetic ZZ curator
    const revoked = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_revoke_country_team_access_secure('ZZ', $1::uuid, 'Synthetic 2A.3a revocation test') AS res`,
      [ZZ_TEAM_UIDS.curator]
    )).rows[0].res;
    assert(revoked.success === true && revoked.revoked === true && revoked.previous_role === "curator", `Expected successful revocation, got ${JSON.stringify(revoked)}`);

    // Immediately verify revoked curator has 0 studio countries, 0 ZZ draft recs, FALSE preview access
    const postRevoke = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.curator, appRole: "studio_operator" },
      `SELECT
         public.idemo_user_has_country_access('ZZ') AS has_zz,
         public.idemo_user_can_preview_country_editorial('ZZ') AS preview_zz,
         public.idemo_get_my_studio_country_scope() AS scope,
         (SELECT count(*)::int FROM public.recommendations WHERE country_code = 'ZZ') AS zz_recs`
    )).rows[0];
    assert(
      postRevoke.has_zz === false &&
        postRevoke.preview_zz === false &&
        postRevoke.scope.allowed_countries.length === 0 &&
        postRevoke.zz_recs === 0,
      `Revoked curator must immediately lose all ZZ access, got ${JSON.stringify(postRevoke)}`
    );

    // Other ZZ roles remain unaffected
    const leadStillActive = (await execAsRole(
      db,
      { role: "authenticated", uid: ZZ_TEAM_UIDS.editorial_lead, appRole: "studio_operator" },
      `SELECT public.idemo_user_has_country_access('ZZ') AS has_zz`
    )).rows[0].has_zz;
    assert(leadStillActive === true, "Other ZZ roles must remain unaffected after revoking curator");

    const revokeAudit = (await db.query(
      `SELECT * FROM public.audit_logs WHERE action = 'COUNTRY_TEAM_ACCESS_REVOKED' AND resource_id = 'ZZ'`
    )).rows;
    assert(revokeAudit.length === 1 && revokeAudit[0].safe_metadata?.revoked_auth_user_id === ZZ_TEAM_UIDS.curator, "COUNTRY_TEAM_ACCESS_REVOKED audit log recorded");
    return "Revoked ZZ curator immediately cut off (0 scope, 0 ZZ recs); audit logged; other 4 ZZ roles unaffected";
  });

  // =========================================================================
  // FRONTEND ISOLATED PATCH & RUNTIME TESTS (Disposable /tmp copy of src/)
  // =========================================================================
  const tmpFront = "/tmp/idemo_2a3a_frontend_test";
  fs.rmSync(tmpFront, { recursive: true, force: true });
  fs.mkdirSync(tmpFront, { recursive: true });

  // Copy full src/ to /tmp so all relative imports resolve cleanly
  fs.cpSync(path.join(ROOT, "src"), path.join(tmpFront, "src"), { recursive: true });
  fs.copyFileSync(PATH_IMPORTER_TS, path.join(tmpFront, "src/lib/countryDraftImporter.ts"));
  fs.copyFileSync(PATH_TEAM_PROVISIONER_TS, path.join(tmpFront, "src/lib/countryTeamProvisioner.ts"));

  // T10: Verify frontend patch applies & reverses cleanly on disposable copy
  await runTest("T10", "Frontend patch applies & reverses cleanly on disposable src/ copy", async () => {
    execSync(`git apply --check "${PATH_2A3A_PATCH}"`, { cwd: tmpFront, stdio: "pipe" });
    execSync(`git apply "${PATH_2A3A_PATCH}"`, { cwd: tmpFront, stdio: "pipe" });
    execSync(`git apply -R --check "${PATH_2A3A_PATCH}"`, { cwd: tmpFront, stdio: "pipe" });
    return "10 files patched cleanly; reverse check passed";
  });

  // Bundle patched runtime modules for isolated Node execution
  const harnessEntry = path.join(tmpFront, "harness.ts");
  fs.writeFileSync(
    harnessEntry,
    `
export * from './src/config/countries';
export * from './src/lib/canonicalLinks';
export * from './src/lib/studioCountryScopeService';
export * from './src/lib/destinationIsolation';
export * from './src/lib/recommendationsLoader';
export * from './src/lib/destinationPackageManager';
export * from './src/lib/locationService';
export * from './src/lib/timeBoxedPlanEngine';
export * from './src/lib/recommendationEngine';
export * from './src/lib/plannerDates';
export * from './src/lib/safeStorage';
export * from './src/lib/countryDraftImporter';
export * from './src/lib/countryTeamProvisioner';
`,
    "utf8"
  );

  const bundleOut = path.join(tmpFront, "bundle.mjs");
  await esbuild.build({
    entryPoints: [harnessEntry],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: bundleOut,
    nodePaths: [path.join(ROOT, "node_modules")],
    define: {
      "import.meta.env": JSON.stringify({ VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" }),
    },
    loader: {
      ".jpg": "text",
      ".png": "text",
      ".webp": "text",
      ".svg": "text",
    },
    logLevel: "error",
  });

  // Provide minimal in-memory window/localStorage mock for safeStorage & URL logic
  const memStore = new Map();
  globalThis.localStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k),
    clear: () => memStore.clear(),
    key: (i) => Array.from(memStore.keys())[i] ?? null,
    get length() {
      return memStore.size;
    },
  };
  globalThis.window = {
    localStorage: globalThis.localStorage,
    location: { origin: "https://idemo.rs", pathname: "/", search: "" },
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  const mod = await import(`file://${bundleOut}`);

  // Query authoritative ZZ scope row from PGlite for dynamic registration
  const saScopeRow = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_my_studio_country_scope() AS scope`
    )
  ).rows[0].scope.allowed_countries.find((c) => c.country_code === "ZZ");

  // Register ZZ dynamically from live DB scope row
  mod.clearDynamicCountryConfigs();
  mod.registerCountryFromScopeRow(saScopeRow);

  // T11: Zero Serbia fallback for unknown countries ('XX') + dynamic ZZ registration
  await runTest("T11", "Zero Serbia fallback for unknown country 'XX' + dynamic ZZ registration", async () => {
    assert(mod.resolveKnownCountryId("ZZ") === "zedland", "ZZ must resolve to zedland");
    assert(mod.resolveKnownCountryId("zedland") === "zedland", "zedland must resolve to zedland");
    assert(mod.resolveKnownCountryId("XX") === null, "Unknown 'XX' must resolve to null (not serbia)");
    assert(mod.findCountryConfigStrict("XX") === null, "findCountryConfigStrict('XX') must be null");
    assert(mod.countryIdToIsoCode("XX") === "", "countryIdToIsoCode('XX') must be empty string, not RS");
    assert(mod.countryIdToIsoCode("zedland") === "ZZ", "countryIdToIsoCode('zedland') must be ZZ");
    assert(mod.parseCampaignDeepLink("?country=xx").countryId === null, "parseCampaignDeepLink(?country=xx) must be null (no RS fallback)");
    assert(mod.parseCampaignDeepLink("?country=zz&preview=true").countryId === "zedland", "parseCampaignDeepLink(?country=zz&preview=true) resolves zedland");
    assert(mod.getCountryServiceAreaSeeds("ZZ").length === 0, "ZZ must NOT inherit Serbia service area seeds");
    assert(mod.inferPartnerCountryCode({ country_code: "ZZ" }) === "ZZ", "inferPartnerCountryCode must recognize ZZ");
    assert(mod.inferPartnerCountryCode({ country_code: "XX" }) === null, "inferPartnerCountryCode('XX') must fail closed to null");
    assert(mod.getPlanStartHubsForCountry("unknown_country").length === 0, "Unknown country must NOT inherit Belgrade start hubs");
    assert(mod.getCountryTimeZoneStrict("zedland") === "Europe/Berlin", "ZZ timezone must resolve from config JSONB");
    assert(mod.getCountryTimeZoneStrict("unknown_country") === null, "Unknown country timezone must be null");
    return "ZZ resolved dynamically; XX fails closed everywhere with 0 RS fallbacks";
  });

  // T12: Zero visitor visibility & zero offline safeStorage leakage for ZZ and drafts
  await runTest("T12", "Zero visitor visibility & zero offline cache/package leakage for ZZ & drafts", async () => {
    const publicLive = mod.getLivePublicCountries();
    assert(!publicLive.some((c) => c.countryCode === "ZZ"), "getLivePublicCountries() must NEVER include ZZ");
    assert(publicLive.map((c) => c.countryCode).sort().join(",") === "HR,HU,ME,RS", "Public live list must remain strictly HR,HU,ME,RS");

    // Attempt to persist ZZ as active visitor country -> must be rejected
    memStore.clear();
    mod.setPersistedCountryId("montenegro");
    mod.setPersistedCountryId("zedland");
    assert(mod.getPersistedCountryId() === "montenegro", "setPersistedCountryId('zedland') must NOT overwrite persisted live country");

    // Offline recommendations cache sanitizer: must strip ZZ & any draft (isPublished: false)
    const rsLiveRec = {
      id: "RS-LIVE-01",
      countryCode: "RS",
      title: "Belgrade Fortress Walk",
      category: "History",
      shortDescription: "Live RS item",
      isPublished: true,
    };
    const zzRec = {
      id: "ZZ-01",
      countryCode: "ZZ",
      title: "Old Mill Valley Stone Bridge",
      category: "Heritage & History",
      shortDescription: "ZZ draft",
      isPublished: false,
    };
    const zzEvenIfFlagged = { ...zzRec, id: "ZZ-02", isPublished: true };
    const rsDraftRec = { ...rsLiveRec, id: "RS-DRAFT-01", isPublished: false };

    mod.persistCachedRecommendationsSnapshot([rsLiveRec, zzRec, zzEvenIfFlagged, rsDraftRec]);
    const allStoredValues = Array.from(memStore.values()).join("\n");
    assert(!allStoredValues.includes("ZZ-01") && !allStoredValues.includes("ZZ-02"), "safeStorage cache must contain 0 ZZ recommendations");
    assert(!allStoredValues.includes("RS-DRAFT-01"), "safeStorage cache must contain 0 unpublished draft recommendations");
    assert(allStoredValues.includes("RS-LIVE-01"), "safeStorage cache must retain LIVE published RS recommendation");

    // Offline Destination Package activation guard: must reject ZZ non-LIVE country
    const activatedZZ = await mod.activateDestinationPackage({
      manifest: {
        packageId: "idemo-zedland-1.0.0",
        destinationId: "zedland",
        destinationName: "Zedland",
        packageVersion: "1.0.0",
        schemaVersion: "1.0.0",
        createdAt: new Date().toISOString(),
        checksum: "synthetic",
      },
      recommendations: [zzRec],
      editorialCollections: [],
    });
    assert(activatedZZ === false, "activateDestinationPackage must refuse non-LIVE test country ZZ");

    // Future 4 countries (ES, IT, GR, TR) remain blocked as upcoming
    for (const upcoming of ["spain", "italy", "greece", "turkey"]) {
      const parsed = mod.parseCampaignDeepLink(`?country=${upcoming}&preview=true`);
      assert(parsed.upcomingCountryId === upcoming, `Upcoming country ${upcoming} must remain intercepted`);
    }
    return "0 ZZ/draft cache leaks; ZZ package activation blocked; 4 upcoming countries protected";
  });

  // T13: Studio Preview, Explore, Mood Orbit & Planner compatibility for ZZ-01
  await runTest("T13", "Studio Preview, Explore, Mood Orbit & Planner compatibility for ZZ-01", async () => {
    const zzItem = zzDraft.recommendations[0];
    const zzRec = {
      id: zzItem.key,
      countryCode: "ZZ",
      serviceAreaId: zzItem.serviceAreaId,
      title: zzItem.translations.en.title,
      category: zzItem.category,
      shortDescription: zzItem.translations.en.shortDescription,
      longDescription: zzItem.translations.en.longDescription,
      location: zzItem.translations.en.location,
      duration: "2 hours",
      recommendedVisitDuration: zzItem.recommendedVisitDuration,
      estimatedCost: zzItem.estimatedCost,
      preferredTransport: zzItem.preferredTransport,
      coordinates: zzItem.coordinates,
      moods: zzItem.moods,
      moodOrbit: { x: -1.5, y: -2.0 },
      isPublished: false,
      metadata: {
        draftImport: {
          mandatoryRoots: true,
          pillar: "ROOTS",
        },
      },
    };
    const rsRec = {
      id: "1",
      countryCode: "RS",
      title: "Uvac Meanders",
      category: "Nature",
      shortDescription: "Serbia rec",
      location: "Sjenica, Serbia",
      coordinates: { lat: 43.3524, lng: 19.9836 },
      isPublished: true,
    };

    // Explore country isolation
    assert(mod.isRecordForCountry("zedland", zzRec) === true, "Explore isolation must accept ZZ-01 for zedland");
    assert(mod.isRecordForCountry("zedland", rsRec) === false, "Explore isolation must reject RS rec for zedland");
    assert(mod.isRecordForCountry("serbia", zzRec) === false, "Explore isolation must reject ZZ-01 for serbia");

    // Mood Orbit ranking & scoring
    const moodPrefs = { moodX: -1.0, moodY: -2.0, x: -1.0, y: -2.0 };
    const ranked = mod.getRankedRecommendations([zzRec], moodPrefs);
    assert(Array.isArray(ranked) && ranked.length === 1 && ranked[0].id === "ZZ-01", "Mood Orbit must rank ZZ-01 cleanly");
    const zzScore = mod.scoreRecommendation(zzRec, moodPrefs);
    assert(Number.isFinite(zzScore), `Expected finite Mood Orbit score, got ${zzScore}`);

    // Planner hubs, timezone, origin & plan generation (anchored to zz_capital_hub, zero Belgrade fallback)
    const zzHubs = mod.getPlanStartHubsForCountry("zedland");
    assert(zzHubs.length === 1 && zzHubs[0].id === "zz_capital_hub", `Expected zz_capital_hub, got ${JSON.stringify(zzHubs)}`);
    assert(Math.abs(zzHubs[0].coords.lat - 48.1351) < 0.001, "ZZ hub must use ZZ capital coordinates, not Belgrade");

    const zzOrigin = mod.getStartHubOrigin("zz_capital_hub", "en", "zedland");
    assert(zzOrigin.resolvedHubId === "zz_capital_hub" && Math.abs(zzOrigin.coords.lng - 11.582) < 0.001, "getStartHubOrigin must resolve ZZ hub");

    const nowParts = mod.getDestinationNowParts("zedland");
    assert(nowParts.timeZone === "Europe/Berlin", `Expected Europe/Berlin timezone, got ${nowParts.timeZone}`);

    const plans = mod.generateTimeBoxedPlans([zzRec], {
      countryId: "zedland",
      language: "en",
      hours: 4,
      startHubId: "zz_capital_hub",
      hasCar: true,
      budgetMode: "moderate",
      moodX: -1.0,
      moodY: -2.0,
      now: new Date("2026-06-15T09:00:00Z"),
    });
    assert(Array.isArray(plans) && plans.length > 0, `Planner must generate at least 1 plan for ZZ-01, got ${JSON.stringify(plans)}`);
    const firstStopIds = plans.flatMap((p) => (p.stops || []).map((s) => s.recommendation?.id || s.id));
    assert(firstStopIds.includes("ZZ-01"), "Generated ZZ plan must include ZZ-01");
    return `Explore isolated; Mood Orbit score=${zzScore.toFixed(2)}; Planner generated ${plans.length} plan(s) from zz_capital_hub`;
  });

  // T14: Existing 4-country (RS, ME, HR, HU) regression parity + client validator parity
  await runTest("T14", "Existing 4-country (RS, ME, HR, HU) regression parity + local importer validation", async () => {
    const expected4 = [
      { id: "serbia", code: "RS", tz: "Europe/Belgrade", minHubs: 4 },
      { id: "montenegro", code: "ME", tz: "Europe/Podgorica", minHubs: 6 },
      { id: "croatia", code: "HR", tz: "Europe/Zagreb", minHubs: 6 },
      { id: "hungary", code: "HU", tz: "Europe/Budapest", minHubs: 6 },
    ];
    for (const c of expected4) {
      assert(mod.resolveKnownCountryId(c.code) === c.id, `Expected ${c.code} -> ${c.id}`);
      assert(mod.countryIdToIsoCode(c.id) === c.code, `Expected ${c.id} -> ${c.code}`);
      assert(mod.getCountryTimeZoneStrict(c.id) === c.tz, `Expected ${c.id} tz -> ${c.tz}`);
      assert(mod.getPlanStartHubsForCountry(c.id).length >= c.minHubs, `Expected >=${c.minHubs} hubs for ${c.id}`);
      assert(mod.getCountryServiceAreaSeeds(c.code).length > 0, `Expected service area seeds for ${c.code}`);
    }

    // Local countryDraftImporter validator parity (signature: targetCountryCode, payload, importMode)
    const localValid = mod.validateCountryDraftV1Locally("ZZ", zzDraft, "single_test");
    assert(localValid.valid === true && localValid.blockingErrors.length === 0, `Local validator must accept zz_single_roots_draft_v1.json, got ${JSON.stringify(localValid.blockingErrors)}`);
    assert(localValid.reviewWarnings.some((w) => w.code === "PENDING_HUMAN_MEDIA_APPROVAL"), "Local validator must emit media warning");

    const localInvalid = mod.validateCountryDraftV1Locally("ZZ", { ...zzDraft, mode: "live" }, "single_test");
    assert(localInvalid.valid === false && localInvalid.blockingErrors.some((e) => e.code === "NON_DRAFT_MODE_REJECTED"), `Local validator must reject non-draft mode, got ${JSON.stringify(localInvalid.blockingErrors)}`);

    const localMixedEditorial = mod.validateCountryDraftV1Locally("ZZ", { ...zzDraft, members: zzTeam.members }, "single_test");
    assert(localMixedEditorial.valid === false && localMixedEditorial.blockingErrors.some((e) => e.code === "TEAM_CONFIG_MUST_BE_SEPARATE"), "Local editorial validator must reject mixed team config");
    return "RS, ME, HR, HU parity intact; local countryDraftImporter matches server rules";
  });

  // T20: Local countryTeamProvisioner.ts validator parity (strictly separate from editorial JSON)
  await runTest("T20", "Local countryTeamProvisioner validator parity (zero credentials/shared accounts/escalation)", async () => {
    const validTeam = mod.validateCountryTeamConfigLocally("ZZ", zzTeam);
    assert(validTeam.valid === true && validTeam.memberCount === 5 && validTeam.blockingErrors.length === 0, `Local team validator must accept zz_studio_team_config.json, got ${JSON.stringify(validTeam.blockingErrors)}`);

    const badPass = mod.validateCountryTeamConfigLocally("ZZ", { ...zzTeam, members: [{ ...zzTeam.members[0], password: "x" }] });
    assert(badPass.blockingErrors.some((e) => e.code === "EMBEDDED_CREDENTIALS_FORBIDDEN"), "Must reject embedded password");

    const badShared = mod.validateCountryTeamConfigLocally("ZZ", { ...zzTeam, members: [{ email: "studio@synthetic.idemo.test", assignedRole: "curator" }] });
    assert(badShared.blockingErrors.some((e) => e.code === "SHARED_CREDENTIAL_FORBIDDEN"), "Must reject shared mailbox");

    const badEscalation = mod.validateCountryTeamConfigLocally("ZZ", { ...zzTeam, members: [{ email: "zz.a@synthetic.idemo.test", assignedRole: "super_admin" }] });
    assert(badEscalation.blockingErrors.some((e) => e.code === "FORBIDDEN_ROLE_ESCALATION"), "Must reject super_admin escalation");

    const badPublish = mod.validateCountryTeamConfigLocally("ZZ", { ...zzTeam, defaultPublicationAuthority: true });
    assert(badPublish.blockingErrors.some((e) => e.code === "PUBLICATION_DISABLED_BY_DEFAULT"), "Must reject defaultPublicationAuthority=true");

    const badMixed = mod.validateCountryTeamConfigLocally("ZZ", { ...zzTeam, recommendations: zzDraft.recommendations });
    assert(badMixed.blockingErrors.some((e) => e.code === "EDITORIAL_CONTENT_MUST_BE_SEPARATE"), "Must reject mixed editorial JSON");
    return "Local countryTeamProvisioner matches all server security invariants";
  });

  // T21: Zero-code repeatability proof — onboard second synthetic country ZY (Zyland) purely via config
  await runTest("T21", "Zero-code repeatability: onboard second synthetic country ZY (config + draft + team + Planner)", async () => {
    const SA_ZY_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb9";
    const UID_ZY_LEAD = "88888888-8888-4888-8888-888888888801";
    const zyCfg = {
      brandTitle: "IDEMO Zyland",
      invariantBrandSuffix: "ZYLAND",
      localizedNames: { en: "ZYLAND" },
      currencySymbol: "€",
      ianaTimeZone: "Europe/Vienna",
      defaultCenter: { lat: 47.5, lng: 14.55 },
      bounds: { minLat: 46.5, maxLat: 48.5, minLng: 13.5, maxLng: 15.5 },
      capitalHub: { id: "zy_capital_hub", name: { en: "Zyburg Center" }, coords: { lat: 47.5, lng: 14.55 } },
    };

    await db.query(
      `INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, default_locale, public_launch_status, allow_franchise_direct_publish, config, is_test_country)
       VALUES ('ZY', 'zyland', 'Zyland', 'Zyland', 'EUR', '+998', 'en', 'STUDIO_DRAFT', FALSE, $1::jsonb, TRUE)`,
      [JSON.stringify(zyCfg)]
    );
    await db.query(
      `INSERT INTO public.service_areas (id, code, country_code, name_en, name_sr)
       VALUES ($1, 'sa-zy-central', 'ZY', 'Zyburg Central', 'Zyburg Central')`,
      [SA_ZY_ID]
    );
    await db.query(
      `INSERT INTO auth.users (id, email, raw_app_meta_data)
       VALUES ($1, 'zy.editorial.lead@synthetic.idemo.test', '{"role":"studio_operator"}'::jsonb)`,
      [UID_ZY_LEAD]
    );

    // Import ZY-01 draft via identical reusable RPC (zero country-specific code)
    const zyDraft = structuredClone(zzDraft);
    zyDraft.countryCode = "ZY";
    zyDraft.recommendations[0].key = "ZY-01";
    zyDraft.recommendations[0].serviceAreaId = "sa-zy-central";
    zyDraft.recommendations[0].coordinates = { lat: 47.51, lng: 14.56 };
    zyDraft.recommendations[0].translations.en.title = "Zyburg Founders Cloister";
    zyDraft.recommendations[0].translations.en.location = "Zyburg, Zyland";

    const zyImport = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZY', $1::jsonb, 'single_test') AS res`,
      [JSON.stringify(zyDraft)]
    )).rows[0].res;
    assert(zyImport.success === true && zyImport.created === 1 && zyImport.roots_collection_id === "EC-ZY-ROOTS", `ZY draft import failed: ${JSON.stringify(zyImport)}`);

    // Provision ZY Editorial Lead via identical reusable team RPC
    const zyTeamCfg = {
      format: "IDEMO-country-team-v1",
      countryCode: "ZY",
      credentialSetupPolicy: "individual_supabase_auth_invite_required",
      defaultPublicationAuthority: false,
      members: [{ email: "zy.editorial.lead@synthetic.idemo.test", assignedRole: "editorial_lead" }],
    };
    const zyTeamRes = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_team_provisioning_secure('ZY', $1::jsonb) AS res`,
      [JSON.stringify(zyTeamCfg)]
    )).rows[0].res;
    assert(zyTeamRes.success === true && zyTeamRes.created === 1, `ZY team provisioning failed: ${JSON.stringify(zyTeamRes)}`);

    // Verify strict ZY <-> ZZ <-> RS isolation + zero anon visibility
    const zyLeadScope = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_ZY_LEAD, appRole: "studio_operator" },
      `SELECT public.idemo_get_my_studio_country_scope() AS scope,
              public.idemo_user_has_country_access('ZZ') AS has_zz,
              public.idemo_user_has_country_access('RS') AS has_rs`
    )).rows[0];
    assert(
      zyLeadScope.scope.allowed_countries.length === 1 &&
        zyLeadScope.scope.allowed_countries[0].country_code === "ZY" &&
        !zyLeadScope.has_zz &&
        !zyLeadScope.has_rs,
      "ZY lead must see ONLY ZY (zero ZZ or RS leakage)"
    );

    const anonZY = await execAsRole(db, { role: "anon" }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZY'`);
    assert(anonZY.rows.length === 0, "anon must see 0 ZY recommendations");

    // Register ZY dynamically in patched frontend & verify Explore + Planner with zero code changes
    mod.registerCountryFromScopeRow(zyLeadScope.scope.allowed_countries[0]);
    assert(mod.getCountryTimeZoneStrict("zyland") === "Europe/Vienna", "ZY timezone resolved dynamically");
    assert(!mod.getLivePublicCountries().some((c) => c.countryCode === "ZY"), "ZY invisible to public visitors");

    const zyRec = {
      id: "ZY-01",
      countryCode: "ZY",
      serviceAreaId: "sa-zy-central",
      title: "Zyburg Founders Cloister",
      category: "Heritage & History",
      shortDescription: "Synthetic ZY heritage cloister.",
      location: "Zyburg, Zyland",
      duration: "2 hours",
      recommendedVisitDuration: 120,
      estimatedCost: "€15",
      preferredTransport: "Walk",
      coordinates: { lat: 47.51, lng: 14.56 },
      moods: ["Culture"],
      moodOrbit: { x: -1.0, y: -1.5 },
      isPublished: false,
    };
    const zyPlans = mod.generateTimeBoxedPlans([zyRec], {
      countryId: "zyland",
      language: "en",
      hours: 4,
      startHubId: "zy_capital_hub",
      hasCar: true,
      budgetMode: "moderate",
      moodX: -1.0,
      moodY: -1.5,
      now: new Date("2026-06-15T09:00:00Z"),
    });
    assert(Array.isArray(zyPlans) && zyPlans.length > 0, "Planner generated outing for ZY-01 from zy_capital_hub with zero code changes");
    return "Second synthetic country ZY (config + ZY-01 + EC-ZY-ROOTS + team + Planner) onboarded with zero country-specific code";
  });

  // Clean up /tmp frontend build directory
  fs.rmSync(tmpFront, { recursive: true, force: true });

  // T15: Live workspace immutability verification
  await runTest("T15", "Live workspace src/ files remain 100% byte-for-byte untouched", async () => {
    for (const rel of PATCHED_SRC_FILES) {
      const after = sha256File(path.join(ROOT, rel));
      assert(after === beforeLiveHashes[rel], `Live file modified unexpectedly: ${rel}`);
    }
    return `All ${PATCHED_SRC_FILES.length} live src/ files verified byte-for-byte identical`;
  });

  await db.close();

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  console.log(`\n=== SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("FATAL RUNNER ERROR:", err);
  process.exit(1);
});
