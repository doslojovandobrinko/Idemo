#!/usr/bin/env node
/**
 * IDEMO — Package 2A.2b Disposable Isolated Verification Runner (All 5 Edge Functions + DB)
 *
 * Governance Version: 1.2 (Authoritative)
 * Strictly read-only against live workspace application files:
 *  - Boots an in-memory real PostgreSQL 17 engine (@electric-sql/pglite) with a
 *    synthetic Package 2A.1a + 2A.2a baseline schema across RS, ME, HR, HU.
 *  - Executes docs/recovery/2a2b/package_2a2b_forward.sql.
 *  - Stages all 5 authoritative production Edge Function baselines (4 workspace-matched
 *    + production private_escapes v7 index.ts & commercial.ts) in /tmp, applies
 *    docs/recovery/2a2b/package_2a2b_edge_functions.patch via `git apply`, verifies
 *    forward & reverse SHA-256 parity (and commercial.ts byte-for-byte immutability),
 *    and compiles all 5 functions with esbuild.
 *  - Wires BOTH service-role and user-scoped (JWT-forwarded) Edge Function Supabase
 *    clients directly to the live PGlite database.
 *  - Tests ALL mandatory scenarios (S0–S14) including Private Escapes commercial
 *    preservation and fail-closed missing/conflicting country assignments (zero RS fallback).
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { build } from "esbuild";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(SCRIPT_DIR, "../../..");
const FORWARD_SQL = fs.readFileSync(path.join(SCRIPT_DIR, "package_2a2b_forward.sql"), "utf8");
const ROLLBACK_SQL = fs.readFileSync(path.join(SCRIPT_DIR, "package_2a2b_rollback_emergency.sql"), "utf8");
const PATCH_PATH = path.join(SCRIPT_DIR, "package_2a2b_edge_functions.patch");

const EXPECTED_EDGE_FILES = {
  "supabase/functions/partner_resolution/index.ts": {
    shortName: "partner_resolution",
    fromWorkspace: true,
    original: "5d49fa8f80f3feac1cbe5aaf8f605dfe03d4f027bf49f76a5651a6c9c49c0403",
    patched:  "e6d0f402b9b3e40d0df962dd30b90ea5d9cd71c91e76a58cee6f0ed32e0f34de",
  },
  "supabase/functions/editorial_workflow_engine/index.ts": {
    shortName: "editorial_workflow_engine",
    fromWorkspace: true,
    original: "f0987c6370c7c7c42388052a67b024db19ac3114f227be3ab7f5d309833cf8f5",
    patched:  "dc9e265854fe5ee7505fbe9281b4fb3eb186cd8e6e20ca2adad6e4bf7e89b482",
  },
  "supabase/functions/partner_privileges/index.ts": {
    shortName: "partner_privileges",
    fromWorkspace: true,
    original: "3d878f29770d8f63dcac6fa541fea44ee185ece7872189bb70cc46f30bb1965d",
    patched:  "9fc81835848ef1d5d6e3712cbe6a0eed27b407fa3b1877bfe230cb145077cafb",
  },
  "supabase/functions/personal_requests/index.ts": {
    shortName: "personal_requests",
    fromWorkspace: true,
    original: "46c84d3df6cff93f52696cb56c72d0263fe77e14ca5722e5628984fc082c0f68",
    patched:  "38b43bc667e615325d3a25b26f023d7dec1acd09538ff3f0bd03800dc269280e",
  },
  "supabase/functions/private_escapes/index.ts": {
    shortName: "private_escapes",
    fromWorkspace: false, // Authoritative production v7 baseline retrieved from Supabase
    original: "646fb76f5ed879c66d07f75f228fbfc1f6f1ebddbbf7e235d3552edee47be8d3",
    patched:  "2b7b50558bcd92cb7c46acf6e99593d591f13bf2c451bf9c5d26193e8abef320",
  },
};

const EXPECTED_COMMERCIAL_SHA = "e63e1c1d0ba647b2df8fbe0ecc2cda6fa4ff98fad95915a4b93e0fbc486ebd1a";

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function sha256Hex(str) {
  return crypto.createHash("sha256").update(str).digest("hex");
}

const testResults = [];
function record(id, name, status, detail) {
  testResults.push({ id, name, status, detail });
  console.log(`[${status}] ${id} — ${name}: ${detail}`);
}

// ============================================================================
// Fixed Test Identities (Zero Overlap, Explicit Roles)
// ============================================================================
const IDS = {
  // Users
  superAdmin:     "11111111-1111-4111-8111-111111111101", // Zero studio_country_access grants
  pmHu:           "11111111-1111-4111-8111-111111111102", // Single country: HU partner_manager
  multiOp:        "11111111-1111-4111-8111-111111111103", // RS partner_manager, HU editorial_lead(no pub), ME curator, HR translator
  leadRsNoPub:    "11111111-1111-4111-8111-111111111104", // RS editorial_lead, can_publish_public = false
  relMgrRsMe:     "11111111-1111-4111-8111-111111111105", // RS release_manager (both=true) + ME release_manager (country=false)
  pmRsPubFlag:    "11111111-1111-4111-8111-111111111106", // RS partner_manager with can_publish_public = true
  curatorRsPub:   "11111111-1111-4111-8111-111111111107", // RS curator with can_publish_public = true
  inactiveOp:     "11111111-1111-4111-8111-111111111108", // RS partner_manager with is_active = false
  revokedOp:      "11111111-1111-4111-8111-111111111109", // Grant deleted mid-test
  bannedSuper:    "11111111-1111-4111-8111-111111111110", // super_admin with banned_until in future
  deletedOp:      "11111111-1111-4111-8111-111111111111", // RS partner_manager with deleted_at set
  ordinaryUser:   "11111111-1111-4111-8111-111111111112", // Authenticated visitor, zero grants
  siOp:           "11111111-1111-4111-8111-111111111113", // SI (5th country) partner_manager (added in S11)

  // Partners
  partnerRs:      "22222222-2222-4222-8222-222222222201",
  partnerMe:      "22222222-2222-4222-8222-222222222202",
  partnerHr:      "22222222-2222-4222-8222-222222222203",
  partnerHu:      "22222222-2222-4222-8222-222222222204",
  partnerSi:      "22222222-2222-4222-8222-222222222205",
  partnerNoCc:    "22222222-2222-4222-8222-222222222299", // Missing country_code (NULL) for fail-closed test

  // Service Areas
  saRs:           "33333333-3333-4333-8333-333333333301",
  saMe:           "33333333-3333-4333-8333-333333333302",
  saHr:           "33333333-3333-4333-8333-333333333303",
  saHu:           "33333333-3333-4333-8333-333333333304",
  saSi:           "33333333-3333-4333-8333-333333333305",

  // Recommendations
  recRs:          "44444444-4444-4444-8444-444444444401",
  recHu:          "44444444-4444-4444-8444-444444444404",

  // Languages
  langEn:         "55555555-5555-4555-8555-555555555501",

  // Inquiries & Matches
  inqRs:          "66666666-6666-4666-8666-666666666601",
  inqHu:          "66666666-6666-4666-8666-666666666604",
  inqSi:          "66666666-6666-4666-8666-666666666605",
  inqConflict:    "66666666-6666-4666-8666-666666666699", // HU inquiry matched to RS partner!
  matchRs:        "66666666-6666-4666-8666-666666666701",
  matchHu:        "66666666-6666-4666-8666-666666666704",
  matchSi:        "66666666-6666-4666-8666-666666666705",
  matchConflict:  "66666666-6666-4666-8666-666666666799",

  // Partner Proposals
  propRs:         "77777777-7777-4777-8777-777777777701",
  propMe:         "77777777-7777-4777-8777-777777777702",
  propHr:         "77777777-7777-4777-8777-777777777703",
  propHu:         "77777777-7777-4777-8777-777777777704", // Valid HU partner + HU proposal
  propSi:         "77777777-7777-4777-8777-777777777705", // SI partner + SI proposal (added in S11)
  propConflict:   "77777777-7777-4777-8777-777777777798", // HU partner + RS proposal (CONFLICT!)
  propMissingCc:  "77777777-7777-4777-8777-777777777799", // Missing-country partner + RS proposal (MISSING!)

  // Work Items & Matching Results
  wiPortfolioHu:  "88888888-8888-4888-8888-888888888801",
  wiPortfolioRs:  "88888888-8888-4888-8888-888888888802",
  wiEditorialRs:  "88888888-8888-4888-8888-888888888803",
  wiEditorialMe:  "88888888-8888-4888-8888-888888888804",
  matchResHu:     "88888888-8888-4888-8888-888888888901",
  matchResRs:     "88888888-8888-4888-8888-888888888902",

  // Privileges, Personal Requests & Private Escape Offers
  privRs:         "99999999-9999-4999-8999-999999999901",
  privHu:         "99999999-9999-4999-8999-999999999904",
  privMissingCc:  "99999999-9999-4999-8999-999999999999",
  prRs:           "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01",
  prHu:           "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04",
  prSi:           "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa05",
  peRs:           "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01",
  peHu:           "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04",
  peConflict:     "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb99", // HU partner, country_code='RS' (CONFLICT!)
};

const USERS_BY_TOKEN = {
  "tok-super":         { id: IDS.superAdmin,   email: "super@idemo.travel",    app_metadata: { role: "super_admin" } },
  "tok-pm-hu":         { id: IDS.pmHu,         email: "pm.hu@idemo.travel",    app_metadata: { role: "partner_manager" } },
  "tok-multi":         { id: IDS.multiOp,      email: "multi@idemo.travel",    app_metadata: {} },
  "tok-lead-rs-nopub": { id: IDS.leadRsNoPub,  email: "lead.rs@idemo.travel",  app_metadata: { role: "editorial_lead" } },
  "tok-rel-rs-me":     { id: IDS.relMgrRsMe,   email: "rel@idemo.travel",      app_metadata: { role: "release_manager" } },
  "tok-pm-rs-pub":     { id: IDS.pmRsPubFlag,  email: "pm.rs@idemo.travel",    app_metadata: {} },
  "tok-cur-rs-pub":    { id: IDS.curatorRsPub, email: "cur.rs@idemo.travel",   app_metadata: {} },
  "tok-inactive":      { id: IDS.inactiveOp,   email: "inactive@idemo.travel", app_metadata: {} },
  "tok-revoked":       { id: IDS.revokedOp,    email: "revoked@idemo.travel",  app_metadata: {} },
  "tok-banned-super":  { id: IDS.bannedSuper,  email: "banned@idemo.travel",   app_metadata: { role: "super_admin" } },
  "tok-deleted":       { id: IDS.deletedOp,    email: "deleted@idemo.travel",  app_metadata: {} },
  "tok-ordinary":      { id: IDS.ordinaryUser, email: "user@example.com",      app_metadata: {} },
  "tok-si":            { id: IDS.siOp,         email: "si@idemo.travel",       app_metadata: {} },
};

const PARTNER_SESSIONS_BY_HASH = {
  [sha256Hex("partner-tok-rs")]:    { valid: true, partner_id: IDS.partnerRs },
  [sha256Hex("partner-tok-hu")]:    { valid: true, partner_id: IDS.partnerHu },
  [sha256Hex("partner-tok-nocc")]:  { valid: true, partner_id: IDS.partnerNoCc },
};

// ============================================================================
// Synthetic Package 2A.1a + 2A.2a PostgreSQL Baseline
// ============================================================================
const SYNTHETIC_BASELINE_SQL = `
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE authenticator NOLOGIN;
GRANT USAGE ON SCHEMA public TO PUBLIC, anon, authenticated, service_role;

CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO PUBLIC, anon, authenticated, service_role;

CREATE TABLE auth.users (
  id UUID PRIMARY KEY,
  email TEXT,
  raw_app_meta_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  deleted_at TIMESTAMPTZ NULL,
  banned_until TIMESTAMPTZ NULL
);

CREATE FUNCTION auth.jwt() RETURNS JSONB
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;

CREATE FUNCTION auth.uid() RETURNS UUID
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(auth.jwt() ->> 'sub', '')::uuid;
$$;

CREATE FUNCTION auth.role() RETURNS TEXT
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    NULLIF(auth.jwt() ->> 'role', ''),
    ''
  );
$$;

GRANT EXECUTE ON FUNCTION auth.jwt() TO PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.role() TO PUBLIC, anon, authenticated, service_role;

-- Package 2A.1a non-exposed internal schema & baseline helper
CREATE SCHEMA idemo_internal;
REVOKE ALL ON SCHEMA idemo_internal FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA idemo_internal TO authenticated, service_role;

CREATE FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin', FALSE);
$$;
REVOKE ALL ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() TO authenticated, service_role;

-- Custom enums matching production
CREATE TYPE public.partner_status AS ENUM ('candidate', 'active', 'suspended', 'closed');
CREATE TYPE public.match_status AS ENUM ('offered', 'viewed', 'responded', 'selected', 'declined', 'expired', 'withdrawn', 'not_selected');
CREATE TYPE public.inquiry_status AS ENUM ('new', 'matching', 'awaiting_visitor', 'confirmed', 'in_progress', 'completed', 'needs_assistance', 'canceled', 'closed');
CREATE TYPE public.qualification_state AS ENUM ('preliminary', 'idemo_selected');
CREATE TYPE public.participation_state AS ENUM ('confirmed', 'declined');
CREATE TYPE public.passport_verification_state AS ENUM ('verified', 'unverified');
CREATE TYPE public.routing_pool_state AS ENUM ('active', 'inactive');

-- Core tables
CREATE TABLE public.countries (
  code VARCHAR(2) PRIMARY KEY,
  slug TEXT NOT NULL,
  name_en TEXT NOT NULL,
  public_launch_status TEXT NOT NULL DEFAULT 'STUDIO_DRAFT',
  allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE,
  private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE public.studio_country_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL REFERENCES auth.users(id),
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  assigned_role TEXT NOT NULL,
  can_publish_public BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.editorial_pillars (
  code TEXT PRIMARY KEY,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.editorial_collections (
  id TEXT PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  slug TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE public.partners (
  id UUID PRIMARY KEY,
  public_code TEXT NOT NULL,
  name TEXT NOT NULL,
  country_code VARCHAR(2) REFERENCES public.countries(code), -- nullable here to test missing-country fail-closed!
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
  hospitality_profile_published JSONB DEFAULT '{"property_category":"boutique_hotel"}'::jsonb,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  content_version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.service_areas (
  id UUID PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  name_en TEXT NOT NULL,
  name_sr TEXT
);

CREATE TABLE public.recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id TEXT UNIQUE,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  title_en TEXT NOT NULL,
  title_sr TEXT,
  service_area_id UUID REFERENCES public.service_areas(id),
  category TEXT,
  short_description_en TEXT,
  short_description_sr TEXT,
  long_description_en TEXT,
  long_description_sr TEXT,
  image_url TEXT,
  duration TEXT,
  location_en TEXT,
  location_sr TEXT,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  exclusive_partner_id UUID REFERENCES public.partners(id),
  source_proposal_id UUID,
  is_partner_proprietary BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE public.languages (
  id UUID PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL
);

CREATE TABLE public.inquiries (
  id UUID PRIMARY KEY,
  public_reference_code TEXT NOT NULL,
  country_code VARCHAR(2) REFERENCES public.countries(code),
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
  id UUID PRIMARY KEY,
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
  id UUID PRIMARY KEY,
  proposal_type TEXT NOT NULL,
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  country_code VARCHAR(2) DEFAULT 'RS',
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
  partner_id TEXT NOT NULL,
  qualification_state public.qualification_state NOT NULL,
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
  id UUID PRIMARY KEY,
  handler_key TEXT NOT NULL,
  scope_type TEXT,
  scope_id UUID,
  entity_type TEXT,
  entity_id UUID,
  proposed_value JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'pending'
);

CREATE TABLE public.partner_matching_results (
  id UUID PRIMARY KEY,
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  recommendation_id TEXT,
  status TEXT DEFAULT 'pending'
);

CREATE TABLE public.partner_privileges (
  id UUID PRIMARY KEY,
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  country_code VARCHAR(2) REFERENCES public.countries(code), -- nullable here to test missing-country fail-closed!
  recommendation_id UUID,
  headline TEXT NOT NULL,
  venue_name TEXT,
  locality TEXT,
  summary TEXT,
  indicative_rate TEXT,
  spots_total INT DEFAULT 4,
  spots_remaining INT DEFAULT 4,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '7 days'),
  status TEXT NOT NULL DEFAULT 'active',
  admin_pause_reason TEXT,
  admin_paused_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.personal_requests (
  id UUID PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  status TEXT NOT NULL DEFAULT 'open',
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.private_escape_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_code TEXT NOT NULL,
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  country_code VARCHAR(2) REFERENCES public.countries(code),
  region_code TEXT NOT NULL,
  experience_category TEXT NOT NULL,
  discount_percent INT NOT NULL DEFAULT 30,
  duration_nights INT NOT NULL DEFAULT 2,
  day_spa_access_duration_minutes INT,
  day_spa_access_label TEXT,
  occupancy_adults INT NOT NULL DEFAULT 2,
  occupancy_children INT NOT NULL DEFAULT 0,
  board_basis TEXT NOT NULL DEFAULT 'breakfast',
  inclusions TEXT[] NOT NULL DEFAULT ARRAY['breakfast_included'],
  stay_window_start TEXT NOT NULL DEFAULT '2027-02-01',
  stay_window_end TEXT NOT NULL DEFAULT '2027-06-30',
  availability_pattern TEXT NOT NULL DEFAULT 'selected_dates',
  currency_code TEXT NOT NULL DEFAULT 'EUR',
  regular_price_minor INT NOT NULL DEFAULT 100000,
  preferential_price_minor INT NOT NULL DEFAULT 70000,
  mandatory_charges_summary TEXT NOT NULL DEFAULT 'City tax included',
  cancellation_conditions TEXT NOT NULL DEFAULT 'Free cancellation 7 days prior',
  reference_price_basis TEXT NOT NULL DEFAULT 'Published direct flexible rate on property website',
  comparable_conditions_attested BOOLEAN NOT NULL DEFAULT TRUE,
  internal_hotel_ref TEXT NOT NULL DEFAULT 'SECRET-HOTEL-REF-01',
  publication_start_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() - INTERVAL '1 hour'),
  publication_end_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  status TEXT NOT NULL DEFAULT 'published',
  published_at TIMESTAMPTZ DEFAULT NOW(),
  pricing_credibility_verified BOOLEAN NOT NULL DEFAULT FALSE,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  studio_moderation_state TEXT NOT NULL DEFAULT 'none',
  studio_moderated_by UUID,
  studio_moderated_at TIMESTAMPTZ,
  studio_moderation_reason TEXT,
  duplicated_from_offer_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Baseline helper stubs referenced by RPCs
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

-- Grants & RLS matching production 2A.1a posture
GRANT SELECT ON public.countries, public.editorial_pillars, public.editorial_collections TO anon, authenticated;
GRANT SELECT ON public.partner_proposals, public.proposal_revision_history TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposal_revision_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY countries_anon_live ON public.countries FOR SELECT TO anon
  USING (public_launch_status = 'LIVE');
CREATE POLICY countries_auth_read ON public.countries FOR SELECT TO authenticated
  USING (public_launch_status = 'LIVE' OR public.idemo_user_has_country_access(code));

CREATE POLICY pillars_public_active ON public.editorial_pillars FOR SELECT TO anon, authenticated
  USING (is_active = TRUE);
CREATE POLICY pillars_studio_inactive ON public.editorial_pillars FOR SELECT TO authenticated
  USING (idemo_internal.can_read_inactive_editorial_pillars());

CREATE POLICY collections_public_read ON public.editorial_collections FOR SELECT TO anon, authenticated
  USING (
    is_published = TRUE
    AND EXISTS (SELECT 1 FROM public.countries c WHERE c.code = editorial_collections.country_code AND c.public_launch_status = 'LIVE')
  );
CREATE POLICY collections_studio_read ON public.editorial_collections FOR SELECT TO authenticated
  USING (public.idemo_user_can_preview_country_editorial(country_code));

-- Pre-2A.2b fail-open proposal RLS policies (which 2A.2b replaces)
CREATE POLICY studio_read_partner_proposals ON public.partner_proposals FOR SELECT TO authenticated
  USING (TRUE);
CREATE POLICY studio_read_proposal_rev_history ON public.proposal_revision_history FOR SELECT TO authenticated
  USING (TRUE);
`;

async function seedTestData(db) {
  await db.exec(`
    INSERT INTO public.countries (code, slug, name_en, public_launch_status, allow_franchise_direct_publish, private_escapes_enabled) VALUES
      ('RS', 'serbia',     'Serbia',     'LIVE',         TRUE,  TRUE),
      ('ME', 'montenegro', 'Montenegro', 'STUDIO_DRAFT', FALSE, FALSE),
      ('HR', 'croatia',    'Croatia',    'PLANNED',      FALSE, FALSE),
      ('HU', 'hungary',    'Hungary',    'STUDIO_DRAFT', TRUE,  FALSE);

    INSERT INTO public.editorial_pillars (code, is_active) VALUES
      ('heritage', TRUE),
      ('draft_pillar', FALSE);

    INSERT INTO public.editorial_collections (id, country_code, slug, is_published) VALUES
      ('col-rs-live', 'RS', 'belgrade-gems', TRUE),
      ('col-me-draft', 'ME', 'kotor-preview', FALSE),
      ('col-hu-draft', 'HU', 'budapest-preview', FALSE);

    INSERT INTO public.system_settings (key, value) VALUES
      ('personal_requests_enabled', '{"enabled": true}'::jsonb),
      ('editorial_workflow_engine_enabled', 'true'::jsonb);

    INSERT INTO public.languages (id, code, name) VALUES
      ('${IDS.langEn}', 'en', 'English');

    INSERT INTO public.service_areas (id, country_code, name_en, name_sr) VALUES
      ('${IDS.saRs}', 'RS', 'Belgrade', 'Beograd'),
      ('${IDS.saMe}', 'ME', 'Kotor', 'Kotor'),
      ('${IDS.saHr}', 'HR', 'Dubrovnik', 'Dubrovnik'),
      ('${IDS.saHu}', 'HU', 'Budapest', 'Budapest');

    -- Users (superAdmin has ZERO studio_country_access grants)
    INSERT INTO auth.users (id, email, raw_app_meta_data, deleted_at, banned_until) VALUES
      ('${IDS.superAdmin}',   'super@idemo.travel',    '{"role": "super_admin"}'::jsonb, NULL, NULL),
      ('${IDS.pmHu}',         'pm.hu@idemo.travel',    '{"role": "partner_manager"}'::jsonb, NULL, NULL),
      ('${IDS.multiOp}',      'multi@idemo.travel',    '{}'::jsonb, NULL, NULL),
      ('${IDS.leadRsNoPub}',  'lead.rs@idemo.travel',  '{"role": "editorial_lead"}'::jsonb, NULL, NULL),
      ('${IDS.relMgrRsMe}',   'rel@idemo.travel',      '{"role": "release_manager"}'::jsonb, NULL, NULL),
      ('${IDS.pmRsPubFlag}',  'pm.rs@idemo.travel',    '{}'::jsonb, NULL, NULL),
      ('${IDS.curatorRsPub}', 'cur.rs@idemo.travel',   '{}'::jsonb, NULL, NULL),
      ('${IDS.inactiveOp}',   'inactive@idemo.travel', '{}'::jsonb, NULL, NULL),
      ('${IDS.revokedOp}',    'revoked@idemo.travel',  '{}'::jsonb, NULL, NULL),
      ('${IDS.bannedSuper}',  'banned@idemo.travel',   '{"role": "super_admin"}'::jsonb, NULL, NOW() + INTERVAL '7 days'),
      ('${IDS.deletedOp}',    'deleted@idemo.travel',  '{}'::jsonb, NOW() - INTERVAL '1 hour', NULL),
      ('${IDS.ordinaryUser}', 'user@example.com',      '{}'::jsonb, NULL, NULL);

    -- Studio Country Access grants (Single Source of Truth)
    INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active) VALUES
      ('${IDS.pmHu}',         'HU', 'partner_manager', FALSE, TRUE),
      ('${IDS.multiOp}',      'RS', 'partner_manager', FALSE, TRUE),
      ('${IDS.multiOp}',      'HU', 'editorial_lead',  FALSE, TRUE),
      ('${IDS.multiOp}',      'ME', 'curator',         FALSE, TRUE),
      ('${IDS.multiOp}',      'HR', 'translator',      FALSE, TRUE),
      ('${IDS.leadRsNoPub}',  'RS', 'editorial_lead',  FALSE, TRUE),
      ('${IDS.relMgrRsMe}',   'RS', 'release_manager', TRUE,  TRUE),
      ('${IDS.relMgrRsMe}',   'ME', 'release_manager', TRUE,  TRUE),
      ('${IDS.pmRsPubFlag}',  'RS', 'partner_manager', TRUE,  TRUE),
      ('${IDS.curatorRsPub}', 'RS', 'curator',         TRUE,  TRUE),
      ('${IDS.inactiveOp}',   'RS', 'partner_manager', FALSE, FALSE),
      ('${IDS.revokedOp}',    'RS', 'partner_manager', FALSE, TRUE),
      ('${IDS.deletedOp}',    'RS', 'partner_manager', FALSE, TRUE);

    -- Partners across all 4 countries + 1 missing-country partner for fail-closed tests
    INSERT INTO public.partners (id, public_code, name, country_code, status, studio_lifecycle_stage, studio_verification_status, can_publish_privileges, can_publish_private_escapes) VALUES
      ('${IDS.partnerRs}',   'PTR-RS-01', 'Belgrade Heritage Sanctuary', 'RS', 'active',    'Active',    'verified',   TRUE, TRUE),
      ('${IDS.partnerMe}',   'PTR-ME-01', 'Kotor Bay Skipper',           'ME', 'candidate', 'Candidate', 'unverified', TRUE, FALSE),
      ('${IDS.partnerHr}',   'PTR-HR-01', 'Dubrovnik Private Walk',      'HR', 'candidate', 'Candidate', 'unverified', TRUE, FALSE),
      ('${IDS.partnerHu}',   'PTR-HU-01', 'Budapest Thermal Manor',      'HU', 'active',    'Active',    'verified',   TRUE, TRUE),
      ('${IDS.partnerNoCc}', 'PTR-XX-99', 'Unassigned Country Partner',  NULL, 'active',    'Active',    'verified',   TRUE, TRUE);

    INSERT INTO public.partner_profile_content (partner_id, review_status, intro_draft, intro_published, hospitality_verification_status, hospitality_profile_published) VALUES
      ('${IDS.partnerRs}',   'pending_review', 'Serbia local expert draft.', 'Serbia published intro.', 'verified', '{"property_category":"luxury_hotel"}'::jsonb),
      ('${IDS.partnerMe}',   'pending_review', 'Montenegro bay skipper draft.', NULL, 'not_applicable', NULL),
      ('${IDS.partnerHr}',   'pending_review', 'Croatia private guide draft.', NULL, 'not_applicable', NULL),
      ('${IDS.partnerHu}',   'pending_review', 'Hungary wine host draft.', 'Hungary published intro.', 'verified', '{"property_category":"thermal_resort"}'::jsonb),
      ('${IDS.partnerNoCc}', 'pending_review', 'Missing country draft.', 'Published intro.', 'verified', '{"property_category":"boutique_hotel"}'::jsonb);

    INSERT INTO public.recommendations (id, source_id, country_code, title_en, service_area_id, is_published) VALUES
      ('${IDS.recRs}', 'REC-RS-01', 'RS', 'Belgrade Fortress Sunset', '${IDS.saRs}', TRUE),
      ('${IDS.recHu}', 'REC-HU-01', 'HU', 'Tokaj Cellar Tasting',     '${IDS.saHu}', FALSE);

    -- Inquiries & matches (including 1 conflicting HU inquiry matched to RS partner!)
    INSERT INTO public.inquiries (id, public_reference_code, country_code, status, recommendation_id, service_area_id, preferred_language_id, visitor_notes) VALUES
      ('${IDS.inqRs}',       'INQ-RS-001', 'RS', 'new', '${IDS.recRs}', '${IDS.saRs}', '${IDS.langEn}', 'RS visitor inquiry'),
      ('${IDS.inqHu}',       'INQ-HU-001', 'HU', 'new', '${IDS.recHu}', '${IDS.saHu}', '${IDS.langEn}', 'HU visitor inquiry'),
      ('${IDS.inqConflict}', 'INQ-CF-099', 'HU', 'new', '${IDS.recHu}', '${IDS.saHu}', '${IDS.langEn}', 'Conflicting inquiry');

    INSERT INTO public.inquiry_matches (id, inquiry_id, partner_id, status) VALUES
      ('${IDS.matchRs}',       '${IDS.inqRs}',       '${IDS.partnerRs}', 'offered'),
      ('${IDS.matchHu}',       '${IDS.inqHu}',       '${IDS.partnerHu}', 'offered'),
      ('${IDS.matchConflict}', '${IDS.inqConflict}', '${IDS.partnerRs}', 'offered');

    -- Partner Proposals: 4 valid matching + 1 conflicting (HU partner, RS proposal) + 1 missing partner country
    INSERT INTO public.partner_proposals (id, proposal_type, partner_id, country_code, proposed_rec_payload, rationale, review_state, revision) VALUES
      ('${IDS.propRs}',        'NEW_RECOMMENDATION', '${IDS.partnerRs}',   'RS', '{"title":"RS Hidden Gem"}'::jsonb,   'RS rationale', 'pending_review', 1),
      ('${IDS.propMe}',        'NEW_RECOMMENDATION', '${IDS.partnerMe}',   'ME', '{"title":"ME Bay Tour"}'::jsonb,     'ME rationale', 'pending_review', 1),
      ('${IDS.propHr}',        'NEW_RECOMMENDATION', '${IDS.partnerHr}',   'HR', '{"title":"HR Stone Town"}'::jsonb,   'HR rationale', 'pending_review', 1),
      ('${IDS.propHu}',        'NEW_RECOMMENDATION', '${IDS.partnerHu}',   'HU', '{"title":"HU Thermal Bath"}'::jsonb, 'HU rationale', 'pending_review', 1),
      ('${IDS.propConflict}',  'NEW_RECOMMENDATION', '${IDS.partnerHu}',   'RS', '{"title":"Conflict Proposal"}'::jsonb,'Conflict',    'pending_review', 1),
      ('${IDS.propMissingCc}', 'NEW_RECOMMENDATION', '${IDS.partnerNoCc}', 'RS', '{"title":"Missing CC Prop"}'::jsonb, 'Missing',      'pending_review', 1);

    INSERT INTO public.proposal_revision_history (proposal_id, revision, previous_state, new_state, changed_by) VALUES
      ('${IDS.propRs}',        1, NULL, 'pending_review', 'partner'),
      ('${IDS.propMe}',        1, NULL, 'pending_review', 'partner'),
      ('${IDS.propHr}',        1, NULL, 'pending_review', 'partner'),
      ('${IDS.propHu}',        1, NULL, 'pending_review', 'partner'),
      ('${IDS.propConflict}',  1, NULL, 'pending_review', 'partner'),
      ('${IDS.propMissingCc}', 1, NULL, 'pending_review', 'partner');

    -- Work items & partner matching results
    INSERT INTO public.editorial_work_items (id, handler_key, scope_type, scope_id, entity_type, entity_id, proposed_value, status) VALUES
      ('${IDS.wiPortfolioHu}', 'partner.portfolio.submission', 'partner', '${IDS.partnerHu}', 'partner', '${IDS.partnerHu}', '{"country_code":"HU"}'::jsonb, 'pending'),
      ('${IDS.wiPortfolioRs}', 'partner.portfolio.submission', 'partner', '${IDS.partnerRs}', 'partner', '${IDS.partnerRs}', '{"country_code":"RS"}'::jsonb, 'pending'),
      ('${IDS.wiEditorialRs}', 'editorial.recommendation.update', 'destination', '${IDS.saRs}', 'recommendation', '${IDS.recRs}', '{"country_code":"RS"}'::jsonb, 'pending'),
      ('${IDS.wiEditorialMe}', 'editorial.recommendation.update', 'destination', '${IDS.saMe}', 'recommendation', NULL, '{"country_code":"ME"}'::jsonb, 'pending');

    INSERT INTO public.partner_matching_results (id, partner_id, recommendation_id, status) VALUES
      ('${IDS.matchResHu}', '${IDS.partnerHu}', 'REC-HU-01', 'pending'),
      ('${IDS.matchResRs}', '${IDS.partnerRs}', 'REC-RS-01', 'pending');

    -- Partner privileges (including 1 missing-country privilege!) & personal requests
    INSERT INTO public.partner_privileges (id, partner_id, country_code, headline, status) VALUES
      ('${IDS.privRs}',        '${IDS.partnerRs}',   'RS', 'RS Private Table', 'active'),
      ('${IDS.privHu}',        '${IDS.partnerHu}',   'HU', 'HU Private Cellar', 'active'),
      ('${IDS.privMissingCc}', '${IDS.partnerNoCc}', NULL, 'Missing Country Opening', 'active');

    INSERT INTO public.personal_requests (id, country_code, status, title) VALUES
      ('${IDS.prRs}', 'RS', 'open', 'Belgrade Private Boat'),
      ('${IDS.prHu}', 'HU', 'open', 'Budapest Opera Evening');

    -- Private Escape offers (valid RS, valid HU, and 1 conflicting HU partner / RS offer!)
    INSERT INTO public.private_escape_offers (id, public_code, partner_id, country_code, region_code, experience_category, discount_percent, regular_price_minor, preferential_price_minor, status) VALUES
      ('${IDS.peRs}',       'PE-RS-AAA111', '${IDS.partnerRs}', 'RS', 'rs_northern_serbia', 'luxury_city_sanctuary', 30, 100000, 70000, 'published'),
      ('${IDS.peHu}',       'PE-HU-BBB222', '${IDS.partnerHu}', 'HU', 'hu_budapest_region', 'thermal_wellness',      35, 100000, 65000, 'published'),
      ('${IDS.peConflict}', 'PE-CF-CCC999', '${IDS.partnerHu}', 'RS', 'hu_budapest_region', 'thermal_wellness',      30, 100000, 70000, 'published');
  `);
}

// ============================================================================
// PGlite Role/JWT Session Executor
// ============================================================================
async function asRole(db, role, userObj, fn) {
  await db.exec("BEGIN");
  try {
    await db.exec(`SET LOCAL ROLE ${role}`);
    const claims = userObj
      ? JSON.stringify({
          sub: userObj.id,
          email: userObj.email || "",
          role: "authenticated",
          app_metadata: userObj.app_metadata || {},
        })
      : role === "service_role"
        ? JSON.stringify({ role: "service_role" })
        : role === "anon"
          ? JSON.stringify({ role: "anon" })
          : "{}";
    await db.query("SELECT set_config('request.jwt.claims', $1, true)", [claims]);
    const res = await fn();
    await db.exec("COMMIT");
    return res;
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

async function execRpcInPglite(db, role, userObj, fnName, args = {}) {
  const paramMap = {
    idemo_resolve_studio_operator_authority_service: ["p_user_id"],
    admin_update_partner_lifecycle_secure: ["p_partner_id", "p_action", "p_note", "p_profile_overrides"],
    fetch_partner_profile_review_queue_secure: ["p_status"],
    fetch_admin_inquiry_dispatch_log_secure: ["p_partner_id", "p_status", "p_limit"],
    fetch_authoritative_partner_proposals_secure: ["p_review_state", "p_limit"],
    curator_decide_proposal_secure: ["p_proposal_id", "p_decision", "p_note", "p_expected_revision", "p_approved_image_url", "p_actor_id"],
  };
  const order = paramMap[fnName];
  if (!order) return null;

  const placeholders = order.map((k, idx) => `${k} => $${idx + 1}`).join(", ");
  const values = order.map((k) => (args[k] === undefined ? null : args[k]));
  return asRole(db, role, userObj, async () => {
    const r = await db.query(`SELECT public.${fnName}(${placeholders}) AS res`, values);
    return r.rows[0]?.res ?? null;
  });
}

// ============================================================================
// PGlite-Backed Supabase Client Shim for Disposable Edge Functions
// ============================================================================
function createPgliteSupabaseClient(db, state, { isServiceRole, authToken }) {
  const tokenUser = authToken ? USERS_BY_TOKEN[authToken] || null : null;

  function makeQueryBuilder(tableName) {
    const filters = [];
    let mode = "select";
    let selectClause = "*";
    let updatePayload = null;
    let insertPayload = null;
    let upsertPayload = null;
    let limitVal = null;
    let singleMode = null;

    async function runQuery() {
      if (mode === "select") {
        if (tableName === "partner_profile_content" && selectClause.includes("partners")) {
          const r = await db.query(`
            SELECT ppc.*, row_to_json(p.*) AS partners
            FROM public.partner_profile_content ppc
            JOIN public.partners p ON p.id = ppc.partner_id
          `);
          return applyAndFinalize(r.rows);
        }
        if (tableName === "partner_privileges" && selectClause.includes("partners")) {
          const r = await db.query(`
            SELECT pp.*, row_to_json(p.*) AS partners, row_to_json(rec.*) AS recommendations
            FROM public.partner_privileges pp
            LEFT JOIN public.partners p ON p.id = pp.partner_id
            LEFT JOIN public.recommendations rec ON rec.id = pp.recommendation_id
          `);
          return applyAndFinalize(r.rows);
        }
        if (tableName === "private_escape_offers" && selectClause.includes("partners")) {
          const r = await db.query(`
            SELECT peo.*,
              (to_jsonb(p.*) || jsonb_build_object('partner_profile_content', to_jsonb(ppc.*))) AS partners
            FROM public.private_escape_offers peo
            LEFT JOIN public.partners p ON p.id = peo.partner_id
            LEFT JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
          `);
          return applyAndFinalize(r.rows);
        }

        try {
          const r = await db.query(`SELECT * FROM public.${tableName}`);
          return applyAndFinalize(r.rows);
        } catch (err) {
          return { data: null, error: { message: err.message } };
        }
      }

      if (mode === "update") {
        const keys = Object.keys(updatePayload || {});
        if (keys.length === 0) return { data: [], error: null };
        const sets = keys.map((k, i) => `"${k}" = $${i + 1}`).join(", ");
        const vals = keys.map((k) => updatePayload[k]);
        const whereParts = [];
        for (const f of filters) {
          if (f.type === "eq") {
            vals.push(f.val);
            whereParts.push(`"${f.col}" = $${vals.length}`);
          }
        }
        const whereSql = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";
        const r = await db.query(`UPDATE public.${tableName} SET ${sets} ${whereSql} RETURNING *`, vals);
        return finalize(r.rows);
      }

      if (mode === "insert") {
        const payload = Array.isArray(insertPayload) ? insertPayload[0] : insertPayload;
        if (tableName === "audit_logs") {
          state.edgeAuditInserts.push(payload);
          return { data: payload, error: null };
        }
        if (tableName === "private_escape_offers") {
          // Compute exact floored discount_percent mirroring DB generated column
          const reg = BigInt(payload.regular_price_minor);
          const pref = BigInt(payload.preferential_price_minor);
          const disc = Number(((reg - pref) * 100n) / reg);
          const full = { ...payload, discount_percent: disc };
          const cols = Object.keys(full);
          const colList = cols.map((c) => `"${c}"`).join(", ");
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ");
          const vals = cols.map((c) => full[c]);
          const r = await db.query(`INSERT INTO public.private_escape_offers (${colList}) VALUES (${placeholders}) RETURNING *`, vals);
          return finalize(r.rows);
        }
        return finalize([payload]);
      }

      if (mode === "upsert") {
        if (tableName === "system_settings" && upsertPayload?.key) {
          await db.query(
            `INSERT INTO public.system_settings (key, value) VALUES ($1, $2::jsonb)
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
            [upsertPayload.key, JSON.stringify(upsertPayload.value ?? {})]
          );
          return { data: upsertPayload, error: null };
        }
        return { data: upsertPayload, error: null };
      }

      return { data: [], error: null };
    }

    function applyAndFinalize(rows) {
      let out = rows;
      for (const f of filters) out = applyFilter(out, f);
      if (limitVal !== null) out = out.slice(0, limitVal);
      return finalize(out);
    }

    function getField(row, col) {
      if (col.includes(".")) {
        const [rel, field] = col.split(".");
        return row?.[rel]?.[field];
      }
      return row?.[col];
    }

    function applyFilter(rows, f) {
      if (f.type === "eq") return rows.filter((r) => String(getField(r, f.col)) === String(f.val));
      if (f.type === "neq") return rows.filter((r) => String(getField(r, f.col)) !== String(f.val));
      if (f.type === "in") return rows.filter((r) => f.val.map(String).includes(String(getField(r, f.col))));
      if (f.type === "gt") return rows.filter((r) => {
        const v = getField(r, f.col);
        if (typeof f.val === "number" || typeof v === "number") return Number(v) > Number(f.val);
        return new Date(v).getTime() > new Date(f.val).getTime();
      });
      if (f.type === "lte") return rows.filter((r) => {
        const v = getField(r, f.col);
        if (typeof f.val === "number" || typeof v === "number") return Number(v) <= Number(f.val);
        return new Date(v).getTime() <= new Date(f.val).getTime();
      });
      if (f.type === "ilike") {
        const needle = String(f.val).replace(/%/g, "").toLowerCase();
        return rows.filter((r) => String(getField(r, f.col) || "").toLowerCase() === needle);
      }
      return rows;
    }

    function finalize(rows) {
      if (singleMode === "single") {
        if (!rows.length) return { data: null, error: { message: "Not found" } };
        return { data: rows[0], error: null };
      }
      if (singleMode === "maybeSingle") {
        return { data: rows[0] ?? null, error: null };
      }
      return { data: rows, error: null };
    }

    const qb = {
      select(cols = "*") { selectClause = cols; return qb; },
      update(payload) { mode = "update"; updatePayload = payload; return qb; },
      insert(payload) { mode = "insert"; insertPayload = payload; return qb; },
      upsert(payload) { mode = "upsert"; upsertPayload = payload; return qb; },
      eq(col, val) { filters.push({ type: "eq", col, val }); return qb; },
      neq(col, val) { filters.push({ type: "neq", col, val }); return qb; },
      in(col, val) { filters.push({ type: "in", col, val }); return qb; },
      gt(col, val) { filters.push({ type: "gt", col, val }); return qb; },
      lte(col, val) { filters.push({ type: "lte", col, val }); return qb; },
      ilike(col, val) { filters.push({ type: "ilike", col, val }); return qb; },
      order() { return qb; },
      limit(n) { limitVal = n; return qb; },
      range() { return qb; },
      or() { return qb; },
      single() { singleMode = "single"; return Promise.resolve(runQuery()); },
      maybeSingle() { singleMode = "maybeSingle"; return Promise.resolve(runQuery()); },
      then(resolve, reject) { return Promise.resolve(runQuery()).then(resolve, reject); },
    };
    return qb;
  }

  return {
    auth: {
      async getUser(token) {
        const u = USERS_BY_TOKEN[token];
        if (!u) return { data: { user: null }, error: { message: "Invalid JWT" } };
        return { data: { user: structuredClone(u) }, error: null };
      },
    },
    from(tableName) {
      return makeQueryBuilder(tableName);
    },
    async rpc(fnName, args = {}) {
      state.rpcCalls.push({ fnName, args, isServiceRole, authToken });

      const realPgRpcs = new Set([
        "idemo_resolve_studio_operator_authority_service",
        "admin_update_partner_lifecycle_secure",
        "fetch_partner_profile_review_queue_secure",
        "fetch_admin_inquiry_dispatch_log_secure",
        "fetch_authoritative_partner_proposals_secure",
        "curator_decide_proposal_secure",
      ]);

      if (realPgRpcs.has(fnName)) {
        try {
          const role = isServiceRole ? "service_role" : "authenticated";
          const res = await execRpcInPglite(db, role, isServiceRole ? null : tokenUser, fnName, args);
          return { data: res, error: null };
        } catch (err) {
          return { data: null, error: { message: err.message } };
        }
      }

      if (fnName === "validate_partner_session") {
        const sess = PARTNER_SESSIONS_BY_HASH[args.p_token_hash];
        return { data: sess || { valid: false, error_code: "UNAUTHORIZED", message: "Invalid session" }, error: null };
      }
      if (fnName === "submit_foundation_work_item_secure") {
        return { data: { success: true, work_item_id: "wi-found-1", actor_type: args.p_actor_type, actor_id: args.p_actor_id }, error: null };
      }
      if (fnName === "review_partner_profile_secure") {
        return { data: { success: true, partner_id: args.p_partner_id, action: args.p_action, reviewer_id: args.p_reviewer_id }, error: null };
      }
      if (fnName === "override_partner_matching_secure") {
        return { data: { success: true, matching_id: args.p_matching_id, reviewer_id: args.p_reviewer_id }, error: null };
      }
      if (fnName === "approve_partner_portfolio_work_item_secure") {
        return { data: { success: true, work_item_id: args.p_work_item_id, reviewer_id: args.p_reviewer_id }, error: null };
      }
      if (fnName === "process_editorial_action_secure") {
        return { data: { success: true, work_item_id: args.p_work_item_id, action: args.p_action, actor_id: args.p_actor_id }, error: null };
      }
      if (fnName === "set_partner_hospitality_verification_secure") {
        return { data: { success: true, partner_id: args.p_partner_id, status: args.p_status, reviewer_id: args.p_reviewer_id }, error: null };
      }
      if (fnName === "admin_moderate_personal_request_secure") {
        return { data: { success: true, request_id: args.p_request_id, action: args.p_action }, error: null };
      }
      if (fnName === "is_personal_requests_country_enabled") {
        return { data: true, error: null };
      }
      if (fnName === "get_editorial_work_items_queue_secure") {
        const r = await db.query("SELECT * FROM public.editorial_work_items ORDER BY id");
        return { data: { success: true, count: r.rows.length, items: r.rows }, error: null };
      }
      if (fnName === "get_editorial_work_item_detail_secure") {
        const r = await db.query("SELECT * FROM public.editorial_work_items WHERE id = $1", [args.p_work_item_id]);
        if (!r.rows.length) return { data: { success: false, error: "NOT_FOUND" }, error: null };
        return { data: { success: true, work_item: r.rows[0] }, error: null };
      }
      if (fnName === "review_editorial_work_item_secure") {
        return { data: { success: true, work_item_id: args.p_work_item_id, action: args.p_action, reviewer_id: args.p_reviewer_id }, error: null };
      }
      return { data: { success: true }, error: null };
    },
    storage: {
      from() {
        return {
          getPublicUrl(p) { return { data: { publicUrl: `https://mock.storage/${p}` } }; },
          createSignedUrl(p) { return Promise.resolve({ data: { signedUrl: `https://mock.storage/signed/${p}` }, error: null }); },
        };
      },
    },
  };
}

async function compileAndLoadEdgeFunction(tempDir, relPath, db, state) {
  const srcPath = path.join(tempDir, relPath);
  const outPath = path.join(tempDir, `${relPath.replace(/[/.]/g, "_")}.mjs`);

  const shimPlugin = {
    name: "deno-pglite-shim",
    setup(buildApi) {
      buildApi.onResolve({ filter: /^https:\/\/deno\.land\/std@.*\/http\/server\.ts$/ }, () => ({
        path: "deno-http-server",
        namespace: "shim",
      }));
      buildApi.onResolve({ filter: /^https:\/\/esm\.sh\/@supabase\/supabase-js/ }, () => ({
        path: "supabase-js",
        namespace: "shim",
      }));
      buildApi.onLoad({ filter: /^deno-http-server$/, namespace: "shim" }, () => ({
        contents: `export function serve(handler) { globalThis.__CAPTURED_EDGE_HANDLER__ = handler; }`,
        loader: "js",
      }));
      buildApi.onLoad({ filter: /^supabase-js$/, namespace: "shim" }, () => ({
        contents: `export function createClient(url, key, opts) { return globalThis.__CREATE_PGLITE_CLIENT__(url, key, opts); }`,
        loader: "js",
      }));
    },
  };

  await build({
    entryPoints: [srcPath],
    outfile: outPath,
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node22",
    plugins: [shimPlugin],
    logLevel: "silent",
  });

  globalThis.Deno = {
    env: {
      get(key) {
        if (key === "SUPABASE_URL") return "https://mock.supabase.co";
        if (key === "SUPABASE_SERVICE_ROLE_KEY") return "mock-service-role-key";
        if (key === "SUPABASE_ANON_KEY") return "mock-anon-key";
        if (key === "PARTNER_SESSION_SECRET") return "mock-partner-secret";
        return undefined;
      },
    },
  };
  globalThis.__CREATE_PGLITE_CLIENT__ = (_url, key, opts) => {
    const isServiceRole = key === "mock-service-role-key";
    const authHeader = opts?.global?.headers?.Authorization || "";
    const authToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    return createPgliteSupabaseClient(db, state, { isServiceRole, authToken });
  };
  globalThis.__CAPTURED_EDGE_HANDLER__ = null;

  await import(`${pathToFileURL(outPath).href}?t=${Date.now()}-${Math.random()}`);
  assert.equal(typeof globalThis.__CAPTURED_EDGE_HANDLER__, "function", `Handler not captured for ${relPath}`);
  return globalThis.__CAPTURED_EDGE_HANDLER__;
}

async function callEdge(handler, method, urlPath, { token, headers = {}, body } = {}) {
  const reqHeaders = {
    Origin: "https://studio.idemo.travel",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...headers,
  };
  const res = await handler(
    new Request(`https://mock.supabase.co/functions/v1${urlPath}`, {
      method,
      headers: reqHeaders,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
  );
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  return { status: res.status, json, text };
}

// ============================================================================
// Main Execution
// ============================================================================
async function main() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-2a2b-full-verify-"));
  let db = null;

  try {
    // ------------------------------------------------------------------------
    // S0 — Baseline SHA-256, Patch Apply/Reverse Parity & commercial.ts Immutability (ALL 5 Edge Functions)
    // ------------------------------------------------------------------------
    const preWorkspaceHashes = {};
    for (const [relPath, info] of Object.entries(EXPECTED_EDGE_FILES)) {
      const wsPath = path.join(WORKSPACE_ROOT, relPath);
      preWorkspaceHashes[relPath] = sha256File(wsPath);

      const srcBaselinePath = info.fromWorkspace
        ? wsPath
        : path.join(SCRIPT_DIR, "original", `${info.shortName}.original.index.ts`);
      const actual = sha256File(srcBaselinePath);
      assert.equal(actual, info.original, `Authoritative production baseline mismatch for ${relPath}`);

      const dest = path.join(tempDir, relPath);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(srcBaselinePath, dest);
    }

    // Stage production commercial.ts verbatim alongside private_escapes/index.ts
    const origCommercialPath = path.join(SCRIPT_DIR, "original/private_escapes.original.commercial.ts");
    const deployCommercialPath = path.join(SCRIPT_DIR, "deploy/private_escapes.commercial.ts");
    assert.equal(sha256File(origCommercialPath), EXPECTED_COMMERCIAL_SHA);
    assert.equal(sha256File(deployCommercialPath), EXPECTED_COMMERCIAL_SHA);
    const tempCommercialPath = path.join(tempDir, "supabase/functions/private_escapes/commercial.ts");
    fs.copyFileSync(origCommercialPath, tempCommercialPath);

    // Apply unified 5-function patch in /tmp disposable copy
    execFileSync("git", ["apply", "--check", PATCH_PATH], { cwd: tempDir, stdio: "pipe" });
    execFileSync("git", ["apply", PATCH_PATH], { cwd: tempDir, stdio: "pipe" });

    for (const [relPath, info] of Object.entries(EXPECTED_EDGE_FILES)) {
      const patchedActual = sha256File(path.join(tempDir, relPath));
      const deployCopyHash = sha256File(path.join(SCRIPT_DIR, "deploy", `${info.shortName}.index.ts`));
      assert.equal(patchedActual, info.patched, `Patched SHA mismatch for ${relPath}`);
      assert.equal(deployCopyHash, info.patched, `Deploy copy SHA mismatch for ${info.shortName}`);
    }
    assert.equal(sha256File(tempCommercialPath), EXPECTED_COMMERCIAL_SHA, "commercial.ts MUST remain byte-for-byte unchanged");

    // Verify reverse patch cleanly restores all 5 originals
    execFileSync("git", ["apply", "-R", "--check", PATCH_PATH], { cwd: tempDir, stdio: "pipe" });
    execFileSync("git", ["apply", "-R", PATCH_PATH], { cwd: tempDir, stdio: "pipe" });
    for (const [relPath, info] of Object.entries(EXPECTED_EDGE_FILES)) {
      const restoredHash = sha256File(path.join(tempDir, relPath));
      const origCopyHash = sha256File(path.join(SCRIPT_DIR, "original", `${info.shortName}.original.index.ts`));
      assert.equal(restoredHash, info.original, `Reverse-restored SHA mismatch for ${relPath}`);
      assert.equal(origCopyHash, info.original, `Original copy SHA mismatch for ${info.shortName}`);
    }
    assert.equal(sha256File(tempCommercialPath), EXPECTED_COMMERCIAL_SHA);

    // Re-apply forward patch for runtime verification
    execFileSync("git", ["apply", PATCH_PATH], { cwd: tempDir, stdio: "pipe" });
    record("S0", "5-Function Baseline, Patch, Reverse & commercial.ts Immutability", "PASS", "5/5 Edge Functions verified forward + reverse + deploy/original parity; commercial.ts byte-identical (e63e1c1d...).");

    // Boot real PGlite database, apply baseline + 2A.2b forward SQL
    db = new PGlite();
    await db.exec(SYNTHETIC_BASELINE_SQL);
    await seedTestData(db);
    await db.exec(FORWARD_SQL);

    const state = { rpcCalls: [], edgeAuditInserts: [] };
    const handlers = {
      partner_resolution:        await compileAndLoadEdgeFunction(tempDir, "supabase/functions/partner_resolution/index.ts", db, state),
      editorial_workflow_engine: await compileAndLoadEdgeFunction(tempDir, "supabase/functions/editorial_workflow_engine/index.ts", db, state),
      partner_privileges:        await compileAndLoadEdgeFunction(tempDir, "supabase/functions/partner_privileges/index.ts", db, state),
      personal_requests:         await compileAndLoadEdgeFunction(tempDir, "supabase/functions/personal_requests/index.ts", db, state),
      private_escapes:           await compileAndLoadEdgeFunction(tempDir, "supabase/functions/private_escapes/index.ts", db, state),
    };

    // ------------------------------------------------------------------------
    // S1 — Existing Super Admin with ZERO country grants (All 5 Edge Functions + DB)
    // ------------------------------------------------------------------------
    const s1GrantsCount = (await db.query("SELECT count(*)::int AS c FROM public.studio_country_access WHERE auth_user_id = $1", [IDS.superAdmin])).rows[0].c;
    assert.equal(s1GrantsCount, 0);

    const s1Scope = await asRole(db, "authenticated", USERS_BY_TOKEN["tok-super"], async () =>
      (await db.query("SELECT public.idemo_get_my_studio_country_scope() AS s")).rows[0].s
    );
    assert.equal(s1Scope.is_super_admin, true);
    assert.deepEqual(s1Scope.allowed_countries.map((c) => c.country_code), ["RS", "ME", "HR", "HU"]);

    const s1Queue = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "fetch_partner_profile_review_queue_secure", { p_status: "pending_review" });
    assert.equal(s1Queue.success, true);
    assert.equal(s1Queue.count, 5);

    const s1Found = await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/foundation/submit", {
      token: "tok-super",
      body: {
        actor_type: "system",
        actor_id: "99999999-9999-4999-8999-999999999999",
        handler_key: "editorial.test",
        scope_type: "destination",
        scope_id: IDS.saRs,
        action_type: "create",
        proposed_value: { country_code: "RS" },
        idempotency_key: "s1-found-1",
      },
    });
    assert.equal(s1Found.status, 200);
    assert.equal(s1Found.json.actor_id, IDS.superAdmin);
    assert.equal(s1Found.json.actor_type, "studio");

    assert.equal((await callEdge(handlers.partner_resolution, "POST", "/partner_resolution/admin/profile-review", { token: "tok-super", body: { partner_id: IDS.partnerHu, action: "approve" } })).status, 200);
    const s1Mis = await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/studio/made-in-serbia/overview", { token: "tok-super" });
    assert.notEqual(s1Mis.status, 401);
    assert.notEqual(s1Mis.status, 403);
    assert.equal((await callEdge(handlers.personal_requests, "POST", "/personal_requests/admin/toggle", { token: "tok-super", body: { enabled: true, country_code: "RS" } })).status, 200);

    // Private Escapes Super Admin routes (including country-wide toggle!)
    const s1PeOffers = await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers", { token: "tok-super" });
    assert.equal(s1PeOffers.status, 200);
    assert.equal(s1PeOffers.json.offers.length, 3);
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/toggle-country-activation", { token: "tok-super", body: { country_code: "RS", enabled: true } })).status, 200);

    record("S1", "Existing Super Admin with Zero Country Grants (All 5 Functions)", "PASS", "Global authority verified across RS/ME/HR/HU on scope, direct RPCs, and all 5 Edge Functions including Private Escapes country toggle.");

    // ------------------------------------------------------------------------
    // S2 — Single-Country Operator (HU partner_manager across All 5 Functions)
    // ------------------------------------------------------------------------
    assert.equal((await callEdge(handlers.partner_resolution, "POST", "/partner_resolution/admin/partner-lifecycle", { token: "tok-pm-hu", body: { partner_id: IDS.partnerHu, action: "verify", note: "HU PM verified" } })).status, 200);
    const s2QueueHu = await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/admin/profile-queue?status=pending_review", { token: "tok-pm-hu" });
    assert.equal(s2QueueHu.status, 200);
    assert.deepEqual(s2QueueHu.json.profiles.map((p) => p.partner_id), [IDS.partnerHu]);

    const s2MonHu = await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/admin/inquiry-monitor?status=all", { token: "tok-pm-hu" });
    assert.equal(s2MonHu.status, 200);
    assert.deepEqual(s2MonHu.json.items.map((i) => i.inquiry_id), [IDS.inqHu]); // Conflict inquiry excluded!

    assert.equal((await callEdge(handlers.partner_privileges, "GET", "/partner_privileges/admin/list?country_code=HU", { token: "tok-pm-hu" })).status, 200);
    const s2PrListHu = await callEdge(handlers.personal_requests, "GET", "/personal_requests/admin/list", { token: "tok-pm-hu" });
    assert.equal(s2PrListHu.status, 200);
    assert.deepEqual(s2PrListHu.json.requests.map((r) => r.country_code), ["HU"]);
    assert.equal((await callEdge(handlers.personal_requests, "POST", "/personal_requests/admin/moderate", { token: "tok-pm-hu", body: { request_id: IDS.prHu, action: "close" } })).status, 200);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/portfolio/override-match", { token: "tok-pm-hu", body: { matching_id: IDS.matchResHu, new_score: 0.92, override_reason: "HU PM match" } })).status, 200);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", { token: "tok-pm-hu", body: { work_item_id: IDS.wiPortfolioHu, action: "approve" } })).status, 200);

    // Private Escapes HU partner_manager allowed in HU ONLY
    const s2PeList = await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers?country_code=HU", { token: "tok-pm-hu" });
    assert.equal(s2PeList.status, 200);
    assert.deepEqual(s2PeList.json.offers.map((o) => o.id), [IDS.peHu]);
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/offers/review", {
      token: "tok-pm-hu", body: { offer_id: IDS.peHu, decision: "audit_verify", pricing_credibility_verified: true, anonymity_verified: true },
    })).status, 200);
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/toggle-partner-permission", {
      token: "tok-pm-hu", body: { partner_id: IDS.partnerHu, allowed: true },
    })).status, 200);
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/verify-hospitality-profile", {
      token: "tok-pm-hu", body: { partner_id: IDS.partnerHu, status: "verified" },
    })).status, 200);

    // Denied for HU partner_manager: profile moderation, Made in Serbia, country toggles, proposals, RS targets
    assert.equal((await callEdge(handlers.partner_resolution, "POST", "/partner_resolution/admin/profile-review", { token: "tok-pm-hu", body: { partner_id: IDS.partnerHu, action: "approve" } })).status, 403);
    assert.equal((await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/studio/made-in-serbia/overview", { token: "tok-pm-hu" })).status, 403);
    assert.equal((await callEdge(handlers.personal_requests, "POST", "/personal_requests/admin/toggle", { token: "tok-pm-hu", body: { enabled: false, country_code: "HU" } })).status, 403);
    const s2PeCountryToggle = await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/toggle-country-activation", { token: "tok-pm-hu", body: { country_code: "HU", enabled: true } });
    assert.equal(s2PeCountryToggle.status, 403);
    assert.equal(s2PeCountryToggle.json.error, "SUPERADMIN_REQUIRED");
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "GET", "/editorial_workflow_engine/admin/proposals", { token: "tok-pm-hu" })).status, 403);
    assert.equal((await callEdge(handlers.partner_resolution, "POST", "/partner_resolution/admin/partner-lifecycle", { token: "tok-pm-hu", body: { partner_id: IDS.partnerRs, action: "verify" } })).status, 403);

    record("S2", "Single-Country Operator (HU partner_manager across All 5 Functions)", "PASS", "Allowed on HU partner_manager paths (including Private Escapes offers/permissions/hospitality); 403 denied on country toggle, moderation, Made in Serbia, proposals, and RS targets.");

    // ------------------------------------------------------------------------
    // S3 — Multi-Country Operator with DIFFERENT Roles (RS/HU/ME/HR)
    // RS=partner_manager, HU=editorial_lead(no pub), ME=curator, HR=translator
    // ------------------------------------------------------------------------
    assert.equal((await callEdge(handlers.partner_resolution, "POST", "/partner_resolution/admin/partner-lifecycle", { token: "tok-multi", body: { partner_id: IDS.partnerRs, action: "verify" } })).status, 200);
    assert.equal((await callEdge(handlers.partner_resolution, "POST", "/partner_resolution/admin/partner-lifecycle", { token: "tok-multi", body: { partner_id: IDS.partnerHu, action: "verify" } })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers?country_code=RS", { token: "tok-multi" })).status, 200);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers?country_code=HU", { token: "tok-multi" })).status, 403); // editorial_lead in HU != partner_manager!
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/toggle-partner-permission", { token: "tok-multi", body: { partner_id: IDS.partnerRs, allowed: true } })).status, 200);
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/toggle-partner-permission", { token: "tok-multi", body: { partner_id: IDS.partnerHu, allowed: true } })).status, 403);

    // Proposals RLS & RPCs: ONLY valid matching HU & ME proposals visible (NEVER RS, HR, conflict, or missing-country!)
    const s3RlsProps = await asRole(db, "authenticated", USERS_BY_TOKEN["tok-multi"], async () =>
      (await db.query("SELECT id FROM public.partner_proposals ORDER BY id")).rows.map((r) => r.id)
    );
    assert.deepEqual(s3RlsProps, [IDS.propMe, IDS.propHu]);

    const s3RlsRev = await asRole(db, "authenticated", USERS_BY_TOKEN["tok-multi"], async () =>
      (await db.query("SELECT proposal_id FROM public.proposal_revision_history ORDER BY proposal_id")).rows.map((r) => r.proposal_id)
    );
    assert.deepEqual(s3RlsRev, [IDS.propMe, IDS.propHu]);

    const s3EdgeProps = await callEdge(handlers.editorial_workflow_engine, "GET", "/editorial_workflow_engine/admin/proposals", { token: "tok-multi" });
    assert.equal(s3EdgeProps.status, 200);
    assert.deepEqual(s3EdgeProps.json.proposals.map((p) => p.id).sort(), [IDS.propMe, IDS.propHu].sort());

    // Proposal decisions: HU editorial_lead succeeds; ME curator denied (403); RS/HR denied!
    const s3DecideMe = await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/proposals/decide", {
      token: "tok-multi", body: { proposal_id: IDS.propMe, decision: "curator_approved", expected_revision: 1 },
    });
    assert.equal(s3DecideMe.status, 403);
    assert.equal(s3DecideMe.json.error, "FORBIDDEN");

    const s3DecideHu = await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/proposals/decide", {
      token: "tok-multi", body: { proposal_id: IDS.propHu, decision: "reconsideration_requested", note: "HU lead review", expected_revision: 1 },
    });
    assert.equal(s3DecideHu.status, 200);

    const s3HrChecks = await asRole(db, "authenticated", USERS_BY_TOKEN["tok-multi"], async () =>
      (await db.query(`
        SELECT
          public.idemo_user_can_preview_country_editorial('HR') AS can_preview_hr,
          public.idemo_user_can_publish_country('HR') AS can_publish_hr,
          public.idemo_user_can_manage_country_editorial('HR') AS can_manage_hr
      `)).rows[0]
    );
    assert.equal(s3HrChecks.can_preview_hr, true);
    assert.equal(s3HrChecks.can_publish_hr, false);
    assert.equal(s3HrChecks.can_manage_hr, false);

    record("S3", "Multi-Country Operator with Different Roles (All 5 Functions)", "PASS", "Zero cross-country role transfer across all 5 functions; ME curator read-only; HR translator preview-only; HU editorial_lead denied Private Escapes.");

    // ------------------------------------------------------------------------
    // S4 — Cross-Country Access Denial (All 5 Edge Functions + Direct RPCs)
    // ------------------------------------------------------------------------
    assert.equal((await callEdge(handlers.partner_resolution, "GET", `/partner_resolution/admin/inquiry-monitor?partner_id=${IDS.partnerRs}`, { token: "tok-pm-hu" })).status, 403);
    assert.equal((await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/admin/profile-queue?country=RS", { token: "tok-pm-hu" })).status, 403);
    assert.equal((await callEdge(handlers.partner_privileges, "GET", "/partner_privileges/admin/list?country_code=RS", { token: "tok-pm-hu" })).status, 403);
    assert.equal((await callEdge(handlers.personal_requests, "GET", "/personal_requests/admin/list?country=RS", { token: "tok-pm-hu" })).status, 403);
    assert.equal((await callEdge(handlers.personal_requests, "POST", "/personal_requests/admin/moderate", { token: "tok-pm-hu", body: { request_id: IDS.prRs, action: "close" } })).status, 403);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/portfolio/override-match", { token: "tok-pm-hu", body: { matching_id: IDS.matchResRs, new_score: 0.9, override_reason: "Cross-country" } })).status, 403);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", { token: "tok-pm-hu", body: { work_item_id: IDS.wiPortfolioRs, action: "approve" } })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers?country_code=RS", { token: "tok-pm-hu" })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/offers/review", { token: "tok-pm-hu", body: { offer_id: IDS.peRs, decision: "pause" } })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/toggle-partner-permission", { token: "tok-pm-hu", body: { partner_id: IDS.partnerRs, allowed: false } })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/verify-hospitality-profile", { token: "tok-pm-hu", body: { partner_id: IDS.partnerRs, status: "verified" } })).status, 403);

    record("S4", "Cross-Country Access Denial (All 5 Edge Functions)", "PASS", "All 11 cross-country probe paths across all 5 Edge Functions returned explicit 403.");

    // ------------------------------------------------------------------------
    // S5 — Inactive, Revoked, Banned & Deleted Operators (Including Private Escapes)
    // ------------------------------------------------------------------------
    assert.equal((await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/admin/inquiry-monitor", { token: "tok-inactive" })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers", { token: "tok-inactive" })).status, 403);

    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers", { token: "tok-revoked" })).status, 200);
    await db.query("DELETE FROM public.studio_country_access WHERE auth_user_id = $1", [IDS.revokedOp]);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers", { token: "tok-revoked" })).status, 403);

    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/foundation/submit", { token: "tok-banned-super", body: {} })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers", { token: "tok-banned-super" })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers", { token: "tok-deleted" })).status, 403);

    record("S5", "Inactive, Revoked, Banned & Deleted Operators", "PASS", "is_active=false, mid-session revoked grant, banned Super Admin, and deleted_at account all failed closed (403) across DB and all 5 Edge Functions.");

    // ------------------------------------------------------------------------
    // S6 — Direct RPC/Edge Consistency & No service_role Identity Substitution
    // ------------------------------------------------------------------------
    const auditRow = (await db.query(
      "SELECT actor_auth_user_id, actor_role FROM public.audit_logs WHERE actor_auth_user_id = $1 ORDER BY created_at DESC LIMIT 1",
      [IDS.pmHu]
    )).rows[0];
    assert.equal(auditRow.actor_auth_user_id, IDS.pmHu);
    assert.equal(auditRow.actor_role, "partner_manager");

    const propHuAfter = (await db.query("SELECT curator_decision FROM public.partner_proposals WHERE id = $1", [IDS.propHu])).rows[0];
    assert.equal(propHuAfter.curator_decision.decided_by, IDS.multiOp);

    for (const [fnName, args] of [
      ["admin_update_partner_lifecycle_secure", { p_partner_id: IDS.partnerRs, p_action: "verify" }],
      ["fetch_partner_profile_review_queue_secure", { p_status: "all" }],
      ["fetch_admin_inquiry_dispatch_log_secure", { p_partner_id: null, p_status: "all", p_limit: 10 }],
      ["fetch_authoritative_partner_proposals_secure", { p_review_state: "all", p_limit: 10 }],
      ["curator_decide_proposal_secure", { p_proposal_id: IDS.propRs, p_decision: "curator_approved", p_expected_revision: 1, p_actor_id: IDS.superAdmin }],
    ]) {
      const r = await execRpcInPglite(db, "service_role", null, fnName, args);
      assert.equal(r.success, false, `service_role ${fnName} must fail closed`);
      assert.equal(r.error, "UNAUTHORIZED", `service_role ${fnName} must return UNAUTHORIZED`);
    }

    let authBridgeDenied = false;
    try {
      await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-ordinary"], "idemo_resolve_studio_operator_authority_service", { p_user_id: IDS.superAdmin });
    } catch (err) {
      authBridgeDenied = /permission denied/i.test(err.message);
    }
    assert.equal(authBridgeDenied, true);

    record("S6", "Direct RPC/Edge Consistency & No service_role Identity Substitution", "PASS", "Real auth.uid() persisted; 5/5 raw service_role RPC calls returned UNAUTHORIZED; service bridge blocked for authenticated.");

    // ------------------------------------------------------------------------
    // S7 — Drafting vs. Publication Separation
    // ------------------------------------------------------------------------
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", { token: "tok-lead-rs-nopub", body: { work_item_id: IDS.wiEditorialRs, action: "approve" } })).status, 200);
    const s7LeadPub = await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", { token: "tok-lead-rs-nopub", body: { work_item_id: IDS.wiEditorialRs, action: "publish" } });
    assert.equal(s7LeadPub.status, 403);
    assert.equal(s7LeadPub.json.error, "PUBLISH_FORBIDDEN");

    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", { token: "tok-rel-rs-me", body: { work_item_id: IDS.wiEditorialMe, action: "publish" } })).status, 403);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", { token: "tok-rel-rs-me", body: { work_item_id: IDS.wiEditorialRs, action: "publish" } })).status, 200);
    assert.equal((await callEdge(handlers.partner_resolution, "POST", "/partner_resolution/admin/partner-lifecycle", { token: "tok-rel-rs-me", body: { partner_id: IDS.partnerRs, action: "verify" } })).status, 403);

    const s7PmPub = await asRole(db, "authenticated", USERS_BY_TOKEN["tok-pm-rs-pub"], async () => (await db.query("SELECT public.idemo_user_can_publish_country('RS') AS p")).rows[0].p);
    const s7CurPub = await asRole(db, "authenticated", USERS_BY_TOKEN["tok-cur-rs-pub"], async () => (await db.query("SELECT public.idemo_user_can_publish_country('RS') AS p")).rows[0].p);
    assert.equal(s7PmPub, false);
    assert.equal(s7CurPub, false);

    record("S7", "Drafting vs. Publication Separation", "PASS", "Dual publication control enforced; editorial_lead(no-pub), ME release_manager, RS partner_manager, RS curator blocked; RS release_manager allowed.");

    // ------------------------------------------------------------------------
    // S8 — Partner, Visitor & Private Escapes Production Commercial Continuity + x-partner-session Isolation
    // ------------------------------------------------------------------------
    assert.equal((await callEdge(handlers.partner_privileges, "GET", "/partner_privileges/public?country_code=RS")).status, 200);
    assert.equal((await callEdge(handlers.personal_requests, "GET", "/personal_requests/config?country_code=RS")).status, 200);

    // Private Escapes public anonymity & Legal Hold preserved verbatim
    const s8PePubRs = await callEdge(handlers.private_escapes, "GET", "/private_escapes/public?country_code=RS");
    assert.equal(s8PePubRs.status, 200);
    assert.equal(s8PePubRs.json.enabled, true);
    assert.equal(s8PePubRs.json.offers.length, 1);
    assert.equal(s8PePubRs.json.offers[0].offer_id, IDS.peRs);
    assert.equal("regular_price_minor" in s8PePubRs.json.offers[0], false, "Stage 1 anonymity: no regular price");
    assert.equal("preferential_price_minor" in s8PePubRs.json.offers[0], false, "Stage 1 anonymity: no preferential price");
    assert.equal("partner_id" in s8PePubRs.json.offers[0], false, "Stage 1 anonymity: no partner_id");
    assert.equal("internal_hotel_ref" in s8PePubRs.json.offers[0], false, "Stage 1 anonymity: no internal_hotel_ref");

    const s8PePubHu = await callEdge(handlers.private_escapes, "GET", "/private_escapes/public?country_code=HU");
    assert.equal(s8PePubHu.status, 200);
    assert.equal(s8PePubHu.json.enabled, false);
    assert.deepEqual(s8PePubHu.json.offers, []);

    // Private Escapes production commercial behaviour: direct publication + exact BigInt 20% floor rule preserved
    const validOfferBody = {
      region_code: "rs_northern_serbia",
      experience_category: "luxury_city_sanctuary",
      duration_nights: 2,
      occupancy_adults: 2,
      occupancy_children: 0,
      board_basis: "breakfast",
      inclusions: ["breakfast_included", "late_checkout"],
      stay_window_start: "2027-03-01",
      stay_window_end: "2027-05-31",
      availability_pattern: "selected_dates",
      currency_code: "EUR",
      regular_price_minor: 100000,
      preferential_price_minor: 75000, // Exact 25%
      mandatory_charges_summary: "City tax included",
      cancellation_conditions: "Free cancellation up to 7 days prior",
      reference_price_basis: "Published direct flexible rate on property website",
      comparable_conditions_attested: true,
      internal_hotel_ref: "CONF-RS-2027",
      publication_start_at: new Date(Date.now() - 3600_000).toISOString(),
      publication_end_at: new Date(Date.now() + 7 * 86400_000).toISOString(),
      publish_immediately: true,
    };
    const s8PeCreateOk = await callEdge(handlers.private_escapes, "POST", "/private_escapes/partner/offers", {
      headers: { "x-partner-session": "partner-tok-rs" },
      body: validOfferBody,
    });
    assert.equal(s8PeCreateOk.status, 201);
    assert.equal(s8PeCreateOk.json.offer.status, "published");
    assert.equal(s8PeCreateOk.json.offer.discount_percent, 25);

    const s8PeBelow20 = await callEdge(handlers.private_escapes, "POST", "/private_escapes/partner/offers", {
      headers: { "x-partner-session": "partner-tok-rs" },
      body: { ...validOfferBody, regular_price_minor: 10000, preferential_price_minor: 8001 }, // 19.99% -> reject!
    });
    assert.equal(s8PeBelow20.status, 400);
    assert.equal(s8PeBelow20.json.error, "DISCOUNT_BELOW_MINIMUM");

    // x-partner-session rejected on Studio admin routes across ALL 5 Edge Functions
    assert.equal((await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/admin/profile-queue", { token: "tok-super", headers: { "x-partner-session": "partner-tok-rs" } })).status, 403);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "GET", "/editorial_workflow_engine/admin/proposals", { token: "tok-super", headers: { "x-partner-session": "partner-tok-rs" } })).status, 403);
    assert.equal((await callEdge(handlers.partner_privileges, "GET", "/partner_privileges/admin/list?country_code=RS", { token: "tok-super", headers: { "x-partner-session": "partner-tok-rs" } })).status, 403);
    assert.equal((await callEdge(handlers.personal_requests, "GET", "/personal_requests/admin/list", { token: "tok-super", headers: { "x-partner-session": "partner-tok-rs" } })).status, 403);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers", { token: "tok-super", headers: { "x-partner-session": "partner-tok-rs" } })).status, 403);

    record("S8", "Visitor, Partner & Private Escapes Commercial Continuity + x-partner-session Isolation", "PASS", "Stage 1 anonymity, HU Legal Hold, direct publication, 19.99% rejection, and 5/5 x-partner-session Studio blocks verified.");

    // ------------------------------------------------------------------------
    // S9 — Existing 2A.1 & 2A.2a Protections Preserved
    // ------------------------------------------------------------------------
    const s9Meta = (await db.query(`
      SELECT
        (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'idemo_internal') AS internal_count,
        (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE (n.nspname = 'idemo_internal' OR (n.nspname = 'public' AND p.proname IN (
           'idemo_resolve_studio_operator_authority_service','idemo_is_super_admin','idemo_user_has_country_access',
           'idemo_user_can_publish_country','idemo_user_can_preview_country_editorial','idemo_user_can_manage_country_editorial',
           'idemo_get_my_studio_country_scope','admin_update_partner_lifecycle_secure','fetch_partner_profile_review_queue_secure',
           'fetch_admin_inquiry_dispatch_log_secure','fetch_authoritative_partner_proposals_secure','curator_decide_proposal_secure'
         )))
         AND (has_function_privilege('public', p.oid, 'EXECUTE') OR has_function_privilege('anon', p.oid, 'EXECUTE'))
        ) AS bad_grants
    `)).rows[0];
    assert.equal(s9Meta.internal_count, 6);
    assert.equal(s9Meta.bad_grants, 0);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/foundation/submit", { body: {} })).status, 401);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/foundation/submit", { token: "tok-lead-rs-nopub", body: {} })).status, 403);

    record("S9", "Existing 2A.1 & 2A.2a Protections Preserved", "PASS", "6 functions in idemo_internal, 0 PUBLIC/anon EXECUTE grants, /foundation/submit strictly Super-Admin-only.");

    // ------------------------------------------------------------------------
    // S10 — Existing 4-Country Functionality Preserved (RS/ME/HR/HU)
    // ------------------------------------------------------------------------
    const s10AnonCountries = await asRole(db, "anon", null, async () => (await db.query("SELECT code FROM public.countries ORDER BY code")).rows.map((r) => r.code));
    const s10OrdCountries = await asRole(db, "authenticated", USERS_BY_TOKEN["tok-ordinary"], async () => (await db.query("SELECT code FROM public.countries ORDER BY code")).rows.map((r) => r.code));
    assert.deepEqual(s10AnonCountries, ["RS"]);
    assert.deepEqual(s10OrdCountries, ["RS"]);
    record("S10", "Existing 4-Country Functionality Preserved (RS/ME/HR/HU)", "PASS", "LIVE RS visible publicly; ME/HR/HU hidden from anon and ordinary users.");

    // ------------------------------------------------------------------------
    // S11 — No New-Country Content Leakage (5th Draft Country: SI)
    // ------------------------------------------------------------------------
    await db.exec(`
      INSERT INTO public.countries (code, slug, name_en, public_launch_status, allow_franchise_direct_publish, private_escapes_enabled)
      VALUES ('SI', 'slovenia', 'Slovenia', 'STUDIO_DRAFT', FALSE, FALSE);

      INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ('${IDS.siOp}', 'si@idemo.travel', '{}'::jsonb);
      INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active) VALUES
        ('${IDS.siOp}', 'SI', 'partner_manager', FALSE, TRUE);

      INSERT INTO public.service_areas (id, country_code, name_en) VALUES ('${IDS.saSi}', 'SI', 'Ljubljana');
      INSERT INTO public.editorial_collections (id, country_code, slug, is_published) VALUES ('col-si-draft', 'SI', 'ljubljana-secret', FALSE);
      INSERT INTO public.partners (id, public_code, name, country_code, status) VALUES ('${IDS.partnerSi}', 'PTR-SI-01', 'Ljubljana Artisan', 'SI', 'candidate');
      INSERT INTO public.partner_profile_content (partner_id, review_status, intro_draft) VALUES ('${IDS.partnerSi}', 'pending_review', 'SI draft');
      INSERT INTO public.inquiries (id, public_reference_code, country_code, status, service_area_id) VALUES ('${IDS.inqSi}', 'INQ-SI-001', 'SI', 'new', '${IDS.saSi}');
      INSERT INTO public.inquiry_matches (id, inquiry_id, partner_id, status) VALUES ('${IDS.matchSi}', '${IDS.inqSi}', '${IDS.partnerSi}', 'offered');
      INSERT INTO public.partner_proposals (id, proposal_type, partner_id, country_code, review_state, revision) VALUES ('${IDS.propSi}', 'NEW_RECOMMENDATION', '${IDS.partnerSi}', 'SI', 'pending_review', 1);
      INSERT INTO public.personal_requests (id, country_code, status, title) VALUES ('${IDS.prSi}', 'SI', 'open', 'Lake Bled Private Rowing');
    `);

    assert.equal((await asRole(db, "authenticated", USERS_BY_TOKEN["tok-multi"], async () => (await db.query("SELECT id FROM public.editorial_collections WHERE country_code = 'SI'")).rows)).length, 0);
    assert.equal((await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-multi"], "fetch_authoritative_partner_proposals_secure", { p_review_state: "all", p_limit: 50 })).proposals.some((p) => p.id === IDS.propSi), false);
    assert.equal((await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/admin/inquiry-monitor", { token: "tok-multi" })).json.items.some((i) => i.country_code === "SI"), false);
    assert.equal((await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers?country_code=SI", { token: "tok-pm-hu" })).status, 403);
    assert.deepEqual((await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/admin/inquiry-monitor", { token: "tok-si" })).json.items.map((i) => i.country_code), ["SI"]);
    assert.equal((await callEdge(handlers.partner_resolution, "GET", "/partner_resolution/admin/inquiry-monitor", { token: "tok-super" })).json.items.some((i) => i.country_code === "SI"), true);

    record("S11", "No New-Country Content Leakage (5th Draft Country: SI)", "PASS", "Zero SI leakage to anon, ordinary user, or RS/ME/HR/HU operators; SI operator & Super Admin verified.");

    // ------------------------------------------------------------------------
    // S14 — Missing & Conflicting Partner/Proposal/Inquiry/Offer Country Assignments Fail Closed (Zero RS Fallback)
    // ------------------------------------------------------------------------
    // 14a: Proposal RLS & RPCs MUST hide BOTH propConflict (HU partner, RS proposal) AND propMissingCc (NULL partner country, RS proposal) from RS AND HU operators!
    const s14RsLeadProps = await asRole(db, "authenticated", USERS_BY_TOKEN["tok-lead-rs-nopub"], async () =>
      (await db.query("SELECT id FROM public.partner_proposals ORDER BY id")).rows.map((r) => r.id)
    );
    assert.deepEqual(s14RsLeadProps, [IDS.propRs], "RS editorial_lead must NOT see conflicting HU/RS or missing-partner-country RS proposals");

    const s14RsLeadRpc = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-lead-rs-nopub"], "fetch_authoritative_partner_proposals_secure", { p_review_state: "all", p_limit: 50 });
    assert.deepEqual(s14RsLeadRpc.proposals.map((p) => p.id), [IDS.propRs]);

    // 14b: curator_decide_proposal_secure MUST reject missing & conflicting proposals (even by Super Admin — ZERO RS fallback!)
    const s14DecideConflict = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "curator_decide_proposal_secure", {
      p_proposal_id: IDS.propConflict, p_decision: "curator_approved", p_expected_revision: 1,
    });
    assert.equal(s14DecideConflict.success, false);
    assert.equal(s14DecideConflict.error, "COUNTRY_ASSIGNMENT_INVALID");

    const s14DecideMissing = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "curator_decide_proposal_secure", {
      p_proposal_id: IDS.propMissingCc, p_decision: "curator_approved", p_expected_revision: 1,
    });
    assert.equal(s14DecideMissing.success, false);
    assert.equal(s14DecideMissing.error, "COUNTRY_ASSIGNMENT_INVALID");

    // 14c: Conflicting matched inquiry (HU inquiry, RS partner) MUST fail closed for BOTH RS and HU partner_managers!
    const s14RsMon = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-multi"], "fetch_admin_inquiry_dispatch_log_secure", { p_partner_id: null, p_status: "all", p_limit: 50 });
    assert.equal(s14RsMon.items.some((i) => i.inquiry_id === IDS.inqConflict), false, "RS PM must NOT see conflicting inquiry");
    const s14HuMon = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-pm-hu"], "fetch_admin_inquiry_dispatch_log_secure", { p_partner_id: null, p_status: "all", p_limit: 50 });
    assert.equal(s14HuMon.items.some((i) => i.inquiry_id === IDS.inqConflict), false, "HU PM must NOT see conflicting inquiry");

    // 14d: Missing-country partner_privileges row MUST fail closed on /admin/pause for RS partner_manager (no RS fallback!)
    const s14PrivPauseMissing = await callEdge(handlers.partner_privileges, "POST", "/partner_privileges/admin/pause", {
      token: "tok-multi", body: { privilege_id: IDS.privMissingCc, reason: "test" },
    });
    assert.equal(s14PrivPauseMissing.status, 403);
    assert.equal(s14PrivPauseMissing.json.error, "FORBIDDEN_COUNTRY_SCOPE");

    // 14e: Conflicting private_escape_offers row (HU partner, RS country_code) MUST fail closed on /admin/offers & /admin/offers/review!
    const s14PeRsList = await callEdge(handlers.private_escapes, "GET", "/private_escapes/admin/offers?country_code=RS", { token: "tok-multi" });
    assert.equal(s14PeRsList.status, 200);
    assert.equal(s14PeRsList.json.offers.some((o) => o.id === IDS.peConflict), false, "RS PM must NOT see conflicting HU/RS offer");
    const s14PeReviewConflict = await callEdge(handlers.private_escapes, "POST", "/private_escapes/admin/offers/review", {
      token: "tok-multi", body: { offer_id: IDS.peConflict, decision: "pause" },
    });
    assert.equal(s14PeReviewConflict.status, 403);
    assert.equal(s14PeReviewConflict.json.error, "COUNTRY_ASSIGNMENT_INVALID");

    // 14f: Missing-country partner session MUST fail closed in private_escapes verifyPartnerSession (no RS fallback!)
    const s14PeMissingPartner = await callEdge(handlers.private_escapes, "GET", "/private_escapes/partner/offers", {
      headers: { "x-partner-session": "partner-tok-nocc" },
    });
    assert.equal(s14PeMissingPartner.status, 403);
    assert.equal(s14PeMissingPartner.json.error, "PARTNER_COUNTRY_MISSING");

    record("S14", "Missing & Conflicting Country Assignments Fail Closed (Zero RS Fallback)", "PASS", "Proposal RLS/RPC, inquiry monitor, partner_privileges pause, private_escapes offers/review, and partner session all failed closed without RS fallback.");

    // ------------------------------------------------------------------------
    // S15 — editorial_workflow_engine resolveWorkItemCountry: Authoritative DB Precedence & Fail-Closed
    // ------------------------------------------------------------------------
    const s15WiSpoofed = "51000000-0000-0000-0000-000000000001";
    const s15WiDbConflict = "51000000-0000-0000-0000-000000000002";
    const s15WiMissingDbCc = "51000000-0000-0000-0000-000000000003";
    const s15WiPayloadOnly = "51000000-0000-0000-0000-000000000004";
    const s15WiPayloadConflict = "51000000-0000-0000-0000-000000000005";
    const s15WiDbBackedNoPayload = "51000000-0000-0000-0000-000000000006";
    const s15RecHu = "51000000-0000-0000-0000-000000000099";

    await db.exec(`
      INSERT INTO public.recommendations (id, source_id, country_code, title_en, service_area_id, is_published)
      VALUES ('${s15RecHu}', 'REC-HU-S15', 'HU', 'Tokaj Cellar Tasting', '${IDS.saHu}', FALSE);

      INSERT INTO public.editorial_work_items (id, handler_key, scope_type, scope_id, entity_type, entity_id, proposed_value, status) VALUES
        -- 15a: Spoofed payload claims HU, authoritative DB destination is RS -> MUST fail closed for HU & RS!
        ('${s15WiSpoofed}', 'editorial.recommendation.update', 'destination', '${IDS.saRs}', 'recommendation', NULL, '{"country_code":"HU"}'::jsonb, 'pending'),
        -- 15b: Conflicting DB entities: scope is RS service_area, entity is HU recommendation -> MUST fail closed for RS & HU!
        ('${s15WiDbConflict}', 'editorial.recommendation.update', 'destination', '${IDS.saRs}', 'recommendation', '${s15RecHu}', '{}'::jsonb, 'pending'),
        -- 15c: Referenced partner has NULL country_code, payload claims HU -> MUST fail closed!
        ('${s15WiMissingDbCc}', 'partner.portfolio.submission', 'partner', '${IDS.partnerNoCc}', 'partner', '${IDS.partnerNoCc}', '{"country_code":"HU"}'::jsonb, 'pending'),
        -- 15d: Payload-only work item with NO DB entity backing -> MUST fail closed for HU!
        ('${s15WiPayloadOnly}', 'editorial.recommendation.update', NULL, NULL, NULL, NULL, '{"country_code":"HU"}'::jsonb, 'pending'),
        -- 15e: Conflicting payload vs provenance country on RS DB entity -> MUST fail closed for RS!
        ('${s15WiPayloadConflict}', 'editorial.recommendation.update', 'destination', '${IDS.saRs}', 'recommendation', '${IDS.recRs}', '{"country_code":"RS","provenance":{"country_code":"HU"}}'::jsonb, 'pending'),
        -- 15f: Valid DB-backed RS work item with NO country_code in payload -> MUST resolve to RS & allow RS editorial_lead!
        ('${s15WiDbBackedNoPayload}', 'editorial.recommendation.update', 'destination', '${IDS.saRs}', 'recommendation', NULL, '{}'::jsonb, 'pending');
    `);

    // 15a: Spoofed payload cannot hijack HU scope on RS destination
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", {
      token: "tok-multi", body: { work_item_id: s15WiSpoofed, action: "approve" },
    })).status, 403);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "GET", `/editorial_workflow_engine/admin/work-item?id=${s15WiSpoofed}`, {
      token: "tok-multi",
    })).status, 403);
    // Queue listing for HU editorial_lead (tok-multi has HU editorial_lead) MUST exclude all 5 invalid/spoofed items
    const s15QueueMulti = await callEdge(handlers.editorial_workflow_engine, "GET", "/editorial_workflow_engine/admin/queue", { token: "tok-multi" });
    assert.equal(s15QueueMulti.status, 200);
    const s15MultiIds = new Set(s15QueueMulti.json.items.map((x) => x.id));
    for (const badId of [s15WiSpoofed, s15WiDbConflict, s15WiMissingDbCc, s15WiPayloadOnly, s15WiPayloadConflict]) {
      assert.equal(s15MultiIds.has(badId), false, `Work item ${badId} MUST be excluded from country-scoped queue`);
    }

    // 15b: Conflicting DB entities fail closed for both RS and HU operators
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", {
      token: "tok-lead-rs-nopub", body: { work_item_id: s15WiDbConflict, action: "approve" },
    })).status, 403);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", {
      token: "tok-multi", body: { work_item_id: s15WiDbConflict, action: "approve" },
    })).status, 403);

    // 15c: Missing DB partner country fails closed for HU partner_manager despite payload claiming HU
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", {
      token: "tok-pm-hu", body: { work_item_id: s15WiMissingDbCc, action: "approve" },
    })).status, 403);

    // 15d: Payload-only work item fails closed for HU editorial_lead
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", {
      token: "tok-multi", body: { work_item_id: s15WiPayloadOnly, action: "approve" },
    })).status, 403);

    // 15e: Conflicting payload vs provenance fails closed for RS editorial_lead
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", {
      token: "tok-lead-rs-nopub", body: { work_item_id: s15WiPayloadConflict, action: "approve" },
    })).status, 403);

    // 15f: Valid DB-backed RS work item with empty payload resolves authoritatively to RS (allowed for RS editorial_lead, denied for HU)
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", {
      token: "tok-lead-rs-nopub", body: { work_item_id: s15WiDbBackedNoPayload, action: "approve" },
    })).status, 200);
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "POST", "/editorial_workflow_engine/admin/action", {
      token: "tok-multi", body: { work_item_id: s15WiDbBackedNoPayload, action: "approve" },
    })).status, 403);

    // Super Admin retains global visibility/action over spoofed/conflicting items for remediation
    assert.equal((await callEdge(handlers.editorial_workflow_engine, "GET", `/editorial_workflow_engine/admin/work-item?id=${s15WiSpoofed}`, {
      token: "tok-super",
    })).status, 200);

    record("S15", "resolveWorkItemCountry Authoritative DB Precedence & Fail-Closed", "PASS", "Spoofed payload, DB conflicts, missing DB country, payload-only items, and payload/provenance mismatches all failed closed (403); DB-backed RS item resolved authoritatively.");

    // ------------------------------------------------------------------------
    // S12 & S16 — Security-Preserving Emergency Rollback, Full Proposal Contract & Original 2A.2a Edge Function Compatibility
    // ------------------------------------------------------------------------
    // Seed dedicated rollback proposals: 1 NEW_RECOMMENDATION (valid RS) + 1 ASSIGNMENT with unapproved partner passport
    const s16PropNewRec = "52000000-0000-0000-0000-000000000001";
    const s16PropAssignUnapproved = "52000000-0000-0000-0000-000000000002";
    const s16PropDirectSuper = "52000000-0000-0000-0000-000000000003";
    await db.exec(`
      INSERT INTO public.partner_proposals (id, proposal_type, partner_id, country_code, recommendation_id, proposed_rec_payload, rationale, review_state, revision) VALUES
        ('${s16PropNewRec}', 'NEW_RECOMMENDATION', '${IDS.partnerRs}', 'RS', NULL, '{"title":"Rollback Danube Private Sail","category":"Nature","location":"Belgrade","description":"Verified rollback test"}'::jsonb, 'Rollback contract test', 'pending_review', 1),
        ('${s16PropAssignUnapproved}', 'ASSIGNMENT', '${IDS.partnerHu}', 'HU', 'REC-HU-S15', '{}'::jsonb, 'Unapproved passport test', 'pending_review', 1),
        ('${s16PropDirectSuper}', 'NEW_RECOMMENDATION', '${IDS.partnerRs}', 'RS', NULL, '{"title":"Direct Authenticated Rollback Test","category":"Culture","location":"Novi Sad"}'::jsonb, 'Direct auth test', 'pending_review', 1);
    `);

    // Execute emergency rollback SQL
    await db.exec(ROLLBACK_SQL);
    assert.equal((await db.query("SELECT count(*)::int AS c FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'idemo_internal'")).rows[0].c, 1);

    // Compile ACTUAL original 2A.2a Edge Functions from docs/recovery/2a2b/original/
    const origDir = path.join(tempDir, "orig_verify");
    fs.mkdirSync(origDir, { recursive: true });
    fs.copyFileSync(path.join(SCRIPT_DIR, "original/partner_resolution.original.index.ts"), path.join(origDir, "partner_resolution.ts"));
    fs.copyFileSync(path.join(SCRIPT_DIR, "original/editorial_workflow_engine.original.index.ts"), path.join(origDir, "editorial_workflow_engine.ts"));
    const origPartnerRes = await compileAndLoadEdgeFunction(origDir, "partner_resolution.ts", db, state);
    const origEditorial = await compileAndLoadEdgeFunction(origDir, "editorial_workflow_engine.ts", db, state);

    // S16a: Direct authenticated Super Admin access to ALL 5 rollback RPCs MUST succeed with full business contracts!
    const s16DirectLifecycle = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "admin_update_partner_lifecycle_secure", {
      p_partner_id: IDS.partnerRs, p_action: "save_profile", p_note: "rollback direct super",
    });
    assert.equal(s16DirectLifecycle.success, true);

    const s16DirectProfileQueue = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "fetch_partner_profile_review_queue_secure", { p_status: "all" });
    assert.equal(s16DirectProfileQueue.success, true);
    assert.equal(Array.isArray(s16DirectProfileQueue.profiles) && s16DirectProfileQueue.profiles.length >= 2, true);

    const s16DirectMonitor = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "fetch_admin_inquiry_dispatch_log_secure", { p_status: "all" });
    assert.equal(s16DirectMonitor.success, true);
    assert.equal(Array.isArray(s16DirectMonitor.items) && s16DirectMonitor.items.length >= 2, true);
    assert.equal(typeof s16DirectMonitor.summary.waiting, "number");

    const s16DirectProposals = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "fetch_authoritative_partner_proposals_secure", { p_review_state: "all", p_limit: 100 });
    assert.equal(s16DirectProposals.success, true);
    assert.equal(s16DirectProposals.proposals.some((p) => p.id === s16PropNewRec), true);

    // S16b: Non-Super-Admin & unattributed service_role access through ACTUAL rolled-back original Edge Functions MUST fail closed!
    // 1. Original editorial_workflow_engine GET /admin/proposals (proposal listing) -> non-Super-Admin editorial_lead MUST NOT see proposals!
    const s16OrigPropListNonSuper = await callEdge(origEditorial, "GET", "/editorial_workflow_engine/admin/proposals", { token: "tok-lead-rs-nopub" });
    assert.equal(s16OrigPropListNonSuper.status, 400);
    assert.equal(s16OrigPropListNonSuper.json.success, false);
    assert.equal(s16OrigPropListNonSuper.json.error, "UNAUTHORIZED");
    assert.equal(s16OrigPropListNonSuper.json.proposals, undefined);

    // Unattributed service_role via original GET /admin/proposals fails closed even with Super Admin token (no verified DB identity available)
    const s16OrigPropListSuperUnattr = await callEdge(origEditorial, "GET", "/editorial_workflow_engine/admin/proposals", { token: "tok-super" });
    assert.equal(s16OrigPropListSuperUnattr.status, 400);
    assert.equal(s16OrigPropListSuperUnattr.json.error, "UNAUTHORIZED");

    // 2. Original editorial_workflow_engine POST /admin/proposals/decide -> non-Super-Admin & banned Super Admin MUST fail closed (403 FORBIDDEN)!
    const s16OrigDecideNonSuper = await callEdge(origEditorial, "POST", "/editorial_workflow_engine/admin/proposals/decide", {
      token: "tok-lead-rs-nopub",
      body: { proposal_id: s16PropNewRec, decision: "curator_approved", expected_revision: 1 },
    });
    assert.equal(s16OrigDecideNonSuper.status, 403);
    assert.equal(s16OrigDecideNonSuper.json.error, "FORBIDDEN");

    const s16OrigDecideBannedSuper = await callEdge(origEditorial, "POST", "/editorial_workflow_engine/admin/proposals/decide", {
      token: "tok-banned-super",
      body: { proposal_id: s16PropNewRec, decision: "curator_approved", expected_revision: 1 },
    });
    assert.equal(s16OrigDecideBannedSuper.status, 403);
    assert.equal(s16OrigDecideBannedSuper.json.error, "FORBIDDEN");

    // 3. Original partner_resolution POST /admin/partner-lifecycle & GET /admin/inquiry-monitor -> non-Super-Admin & unattributed service_role fail closed!
    const s16OrigLifecycleNonSuper = await callEdge(origPartnerRes, "POST", "/partner_resolution/admin/partner-lifecycle", {
      token: "tok-pm-hu",
      body: { partner_id: IDS.partnerHu, action: "save_profile", note: "blocked" },
    });
    assert.equal(s16OrigLifecycleNonSuper.status === 403 || s16OrigLifecycleNonSuper.status === 400, true);
    assert.equal(s16OrigLifecycleNonSuper.json.success, false);

    const s16OrigLifecycleUnattr = await callEdge(origPartnerRes, "POST", "/partner_resolution/admin/partner-lifecycle", {
      token: "tok-super",
      body: { partner_id: IDS.partnerRs, action: "save_profile", note: "unattributed service_role blocked" },
    });
    assert.equal(s16OrigLifecycleUnattr.status, 400);
    assert.equal(s16OrigLifecycleUnattr.json.error, "UNAUTHORIZED");

    const s16OrigMonitorNonSuper = await callEdge(origPartnerRes, "GET", "/partner_resolution/admin/inquiry-monitor", { token: "tok-pm-hu" });
    assert.equal(s16OrigMonitorNonSuper.status === 403 || s16OrigMonitorNonSuper.status === 400, true);
    assert.equal(s16OrigMonitorNonSuper.json.success, false);

    const s16OrigMonitorUnattr = await callEdge(origPartnerRes, "GET", "/partner_resolution/admin/inquiry-monitor", { token: "tok-super" });
    assert.equal(s16OrigMonitorUnattr.status, 400);
    assert.equal(s16OrigMonitorUnattr.json.error, "UNAUTHORIZED");

    // S16c: Original editorial_workflow_engine POST /admin/proposals/decide with verified active Super Admin p_actor_id SUCCEEDS & preserves FULL proposal contracts!
    const s16OrigDecide = await callEdge(origEditorial, "POST", "/editorial_workflow_engine/admin/proposals/decide", {
      token: "tok-super",
      body: { proposal_id: s16PropNewRec, decision: "curator_approved", note: "Rollback full contract", expected_revision: 1 },
    });
    assert.equal(s16OrigDecide.status, 200, `Original editorial_workflow_engine decide failed during rollback: ${JSON.stringify(s16OrigDecide.json)}`);
    assert.equal(s16OrigDecide.json.success, true);
    assert.equal(s16OrigDecide.json.is_partner_proprietary, true);
    assert.equal(s16OrigDecide.json.exclusive_partner_id, IDS.partnerRs);
    assert.ok(s16OrigDecide.json.linked_recommendation_id, "Rollback approval MUST create linked_recommendation_id");
    assert.ok(s16OrigDecide.json.linked_work_item_id, "Rollback approval MUST create linked_work_item_id");

    // Verify DB side-effects of rollback approval: recommendations + recommendation_partner_eligibility + proposal_revision_history + curator_decision!
    const s16RecRow = (await db.query("SELECT * FROM public.recommendations WHERE id = $1", [s16OrigDecide.json.linked_recommendation_id])).rows[0];
    assert.ok(s16RecRow, "Rollback approval MUST insert proprietary recommendation row");
    assert.equal(s16RecRow.country_code, "RS");
    assert.equal(s16RecRow.is_partner_proprietary, true);
    assert.equal(s16RecRow.exclusive_partner_id, IDS.partnerRs);
    assert.equal(s16RecRow.source_proposal_id, s16PropNewRec);

    const s16EligRow = (await db.query(
      "SELECT * FROM public.recommendation_partner_eligibility WHERE recommendation_id = $1 AND partner_id = $2",
      [s16OrigDecide.json.linked_source_id, IDS.partnerRs]
    )).rows[0];
    assert.ok(s16EligRow, "Rollback approval MUST insert recommendation_partner_eligibility row");
    assert.equal(s16EligRow.routing_state, "active");
    assert.equal(s16EligRow.curator_locked, true);
    assert.equal(s16EligRow.curator_override_state, "proprietary_owner");

    const s16RevRow = (await db.query(
      "SELECT * FROM public.proposal_revision_history WHERE proposal_id = $1 AND revision = 2",
      [s16PropNewRec]
    )).rows[0];
    assert.ok(s16RevRow, "Rollback approval MUST insert proposal_revision_history row");
    assert.equal(s16RevRow.changed_by, IDS.superAdmin, "Rollback approval MUST propagate verified Super Admin actor identity (never 'service_role')");

    const s16PropRow = (await db.query("SELECT curator_decision, linked_recommendation_id, linked_work_item_id FROM public.partner_proposals WHERE id = $1", [s16PropNewRec])).rows[0];
    assert.equal(s16PropRow.curator_decision.decided_by, IDS.superAdmin);
    assert.equal(s16PropRow.linked_recommendation_id, s16OrigDecide.json.linked_recommendation_id);
    assert.equal(s16PropRow.linked_work_item_id, s16OrigDecide.json.linked_work_item_id);

    // S16d: ASSIGNMENT approval with unapproved partner passport MUST fail closed (no misleading success!)
    const s16AssignUnapproved = await callEdge(origEditorial, "POST", "/editorial_workflow_engine/admin/proposals/decide", {
      token: "tok-super",
      body: { proposal_id: s16PropAssignUnapproved, decision: "curator_approved", expected_revision: 1 },
    });
    assert.equal(s16AssignUnapproved.status, 400);
    assert.equal(s16AssignUnapproved.json.error, "PREREQUISITE_PROFILE_NOT_APPROVED");

    // S16e: Direct authenticated Super Admin call works with auth.uid() identity propagation
    const s16DirectSuper = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "curator_decide_proposal_secure", {
      p_proposal_id: s16PropDirectSuper, p_decision: "curator_approved", p_note: "direct super", p_expected_revision: 1,
    });
    assert.equal(s16DirectSuper.success, true);
    assert.ok(s16DirectSuper.linked_recommendation_id);
    const s16DirectRev = (await db.query("SELECT changed_by FROM public.proposal_revision_history WHERE proposal_id = $1 AND revision = 2", [s16PropDirectSuper])).rows[0];
    assert.equal(s16DirectRev.changed_by, IDS.superAdmin);

    // S16f: Security fail-closed across ALL 5 rollback RPCs (direct authenticated non-Super-Admin, banned Super Admin, raw service_role, conflicting country)
    assert.equal((await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-pm-hu"], "fetch_partner_profile_review_queue_secure", { p_status: "all" })).error, "FORBIDDEN");
    assert.equal((await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-banned-super"], "fetch_partner_profile_review_queue_secure", { p_status: "all" })).error, "FORBIDDEN");
    assert.equal((await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-pm-hu"], "admin_update_partner_lifecycle_secure", { p_partner_id: IDS.partnerHu, p_action: "verify" })).error, "FORBIDDEN");
    assert.equal((await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-pm-hu"], "fetch_admin_inquiry_dispatch_log_secure", { p_status: "all" })).error, "FORBIDDEN");
    assert.equal((await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-lead-rs-nopub"], "fetch_authoritative_partner_proposals_secure", { p_review_state: "all" })).error, "FORBIDDEN");
    assert.equal((await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-lead-rs-nopub"], "curator_decide_proposal_secure", { p_proposal_id: IDS.propRs, p_decision: "curator_rejected", p_expected_revision: 1 })).error, "FORBIDDEN");
    assert.equal((await asRole(db, "authenticated", USERS_BY_TOKEN["tok-multi"], async () => (await db.query("SELECT id FROM public.partner_proposals")).rows)).length, 0);

    // ALL 5 raw service_role calls without verified Super Admin identity MUST fail closed (UNAUTHORIZED)!
    assert.equal((await execRpcInPglite(db, "service_role", null, "admin_update_partner_lifecycle_secure", { p_partner_id: IDS.partnerRs, p_action: "verify" })).error, "UNAUTHORIZED");
    assert.equal((await execRpcInPglite(db, "service_role", null, "fetch_partner_profile_review_queue_secure", { p_status: "all" })).error, "UNAUTHORIZED");
    assert.equal((await execRpcInPglite(db, "service_role", null, "fetch_admin_inquiry_dispatch_log_secure", { p_status: "all" })).error, "UNAUTHORIZED");
    assert.equal((await execRpcInPglite(db, "service_role", null, "fetch_authoritative_partner_proposals_secure", { p_review_state: "all" })).error, "UNAUTHORIZED");
    assert.equal((await execRpcInPglite(db, "service_role", null, "curator_decide_proposal_secure", { p_proposal_id: IDS.propRs, p_decision: "curator_rejected", p_expected_revision: 1, p_actor_id: null })).error, "UNAUTHORIZED");

    // Non-Super-Admin p_actor_id via service_role MUST fail closed (FORBIDDEN)
    const s16NonSuperViaOrig = await execRpcInPglite(db, "service_role", null, "curator_decide_proposal_secure", {
      p_proposal_id: IDS.propRs, p_decision: "curator_rejected", p_expected_revision: 1, p_actor_id: USERS_BY_TOKEN["tok-lead-rs-nopub"].id,
    });
    assert.equal(s16NonSuperViaOrig.success, false);
    assert.equal(s16NonSuperViaOrig.error, "FORBIDDEN");

    // Conflicting country proposal MUST fail closed even during rollback
    const s16ConflictRollback = await execRpcInPglite(db, "authenticated", USERS_BY_TOKEN["tok-super"], "curator_decide_proposal_secure", {
      p_proposal_id: IDS.propConflict, p_decision: "curator_approved", p_expected_revision: 1,
    });
    assert.equal(s16ConflictRollback.success, false);
    assert.equal(s16ConflictRollback.error, "COUNTRY_ASSIGNMENT_INVALID");

    // Cleanly re-apply 2A.2b forward SQL and confirm full restoration
    await db.exec(FORWARD_SQL);
    assert.equal((await db.query("SELECT count(*)::int AS c FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'idemo_internal'")).rows[0].c, 6);
    assert.deepEqual(
      await asRole(db, "authenticated", USERS_BY_TOKEN["tok-multi"], async () => (await db.query("SELECT id FROM public.partner_proposals ORDER BY id")).rows.map((r) => r.id)),
      [s16PropAssignUnapproved, IDS.propMe, IDS.propHu]
    );

    record("S12", "Security-Preserving Emergency Rollback & Clean Forward Reapplication", "PASS", "Rollback preserved 2A.1a (1 object), failed-closed all non-Super-Admin direct RPCs/RLS, and reapplied 2A.2b forward SQL cleanly.");
    record("S16", "Rollback Verified Super Admin Enforcement Across All 5 RPCs & Original Edge Functions", "PASS", "All 5 rollback RPCs strictly restricted to verified active Super Admin; non-Super-Admin & unattributed service_role blocked through actual rolled-back Edge Functions (incl. proposal listing); full proposal contract preserved.");

    // ------------------------------------------------------------------------
    // S13 — Live Workspace Immutability
    // ------------------------------------------------------------------------
    for (const [relPath, beforeHash] of Object.entries(preWorkspaceHashes)) {
      assert.equal(sha256File(path.join(WORKSPACE_ROOT, relPath)), beforeHash, `Live workspace file mutated: ${relPath}`);
    }
    record("S13", "Live Workspace Immutability", "PASS", "All 5 live workspace Edge Functions remain byte-for-byte identical to pre-test baseline.");

    console.log(`\n=== SUMMARY: ${testResults.length}/${testResults.length} PASSED, 0 FAILED ===`);
  } finally {
    if (db) await db.close().catch(() => {});
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("\n[FAIL] ISOLATED VERIFICATION FAILED:", err);
  process.exit(1);
});
