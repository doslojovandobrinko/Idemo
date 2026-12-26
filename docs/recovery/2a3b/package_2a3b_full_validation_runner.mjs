/**
 * IDEMO — Package 2A.3b Isolated Full Country Package Validation Runner
 * Governance Version: 1.2 (Isolated Execution Only — ZERO live workspace edits)
 *
 * Validates one complete synthetic 30-recommendation ZZ country package
 * (5 ROOTS + 25 curated, 4 service areas, all 7 existing languages, media
 * references & Principle 40 approval controls, Mood Orbit & Planner metadata,
 * and 5 country-scoped Studio roles) + full 30-item zero-code repeatability
 * for a second country ZY, strictly on real PostgreSQL 17 (@electric-sql/pglite)
 * and a disposable patched copy of src/ in /tmp.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { build as esbuild } from "esbuild";

const ROOT = process.cwd();
const PATH_2A2B_FORWARD = path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql");
const PATH_2A3A_FORWARD = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_forward.sql");
const PATH_2A3A_PATCH = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_frontend.patch");
const PATH_2A3A_TEAM_CFG = path.join(ROOT, "docs/recovery/2a3a/fixtures/zz_studio_team_config.json");
const PATH_2A3B_SQL = path.join(ROOT, "docs/recovery/2a3b/package_2a3b_draft_import_refinement.sql");
const PATH_2A3B_ROLLBACK = path.join(ROOT, "docs/recovery/2a3b/package_2a3b_rollback_emergency.sql");
const PATH_ZZ_FULL_CFG = path.join(ROOT, "docs/recovery/2a3b/fixtures/zz_full_country_config.json");
const PATH_ZZ_FULL_30 = path.join(ROOT, "docs/recovery/2a3b/fixtures/zz_full_30_draft_v1.json");

const CANONICAL_7_LANGS = ["en", "sr", "de", "es", "hu", "ru", "zh"];

const UID_SUPER_ADMIN = "11111111-1111-4111-8111-111111111111";
const UID_HU_CURATOR = "22222222-2222-4222-8222-222222222222";
const UID_PLAIN_USER = "44444444-4444-4444-8444-444444444444";

const ZZ_TEAM_UIDS = {
  editorial_lead: "55555555-5555-4555-8555-555555555501",
  curator: "55555555-5555-4555-8555-555555555502",
  partner_manager: "55555555-5555-4555-8555-555555555503",
  translator: "55555555-5555-4555-8555-555555555504",
  release_manager: "55555555-5555-4555-8555-555555555505",
};

const ZY_TEAM_UIDS = {
  editorial_lead: "99999999-9999-4999-8999-999999999901",
  curator: "99999999-9999-4999-8999-999999999902",
  partner_manager: "99999999-9999-4999-8999-999999999903",
  translator: "99999999-9999-4999-8999-999999999904",
  release_manager: "99999999-9999-4999-8999-999999999905",
};

const results = [];
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function runTest(id, name, fn) {
  try {
    const detail = await fn();
    results.push({ id, name, status: "PASS", detail: detail || "OK" });
    console.log(`[PASS] ${id} — ${name}${detail ? ` (${detail})` : ""}`);
  } catch (err) {
    results.push({ id, name, status: "FAIL", detail: err?.message || String(err) });
    console.error(`[FAIL] ${id} — ${name}: ${err?.message || err}`);
  }
}

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

async function execAsRole(db, { role, uid = null, appRole = null }, sql, params = []) {
  await db.exec("BEGIN");
  try {
    const claims = {};
    if (uid) claims.sub = uid;
    claims.role = role;
    if (appRole) claims.app_metadata = { role: appRole };
    await db.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [uid || ""]);
    await db.exec(`SET LOCAL ROLE ${role}`);
    const res = await db.query(sql, params);
    await db.exec("COMMIT");
    return res;
  } catch (err) {
    try { await db.exec("ROLLBACK"); } catch {}
    throw err;
  }
}

const BASELINE_SCHEMA_SQL = `
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN CREATE ROLE authenticator NOLOGIN; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE SCHEMA IF NOT EXISTS auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS auth.users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE,
  raw_app_meta_data JSONB DEFAULT '{}'::jsonb,
  raw_user_meta_data JSONB DEFAULT '{}'::jsonb,
  banned_until TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT NULLIF(COALESCE(
    NULLIF(current_setting('request.jwt.claim.sub', true), ''),
    (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  ), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'role', ''), current_user);
$$;

CREATE OR REPLACE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
$$;

GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.role() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.jwt() TO anon, authenticated, service_role;

CREATE SCHEMA IF NOT EXISTS idemo_internal;
REVOKE ALL ON SCHEMA idemo_internal FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA idemo_internal TO authenticated, service_role;

CREATE OR REPLACE FUNCTION idemo_internal.can_read_inactive_editorial_pillars() RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin', FALSE);
$$;
REVOKE ALL ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() TO authenticated, service_role;

CREATE TYPE public.partner_status AS ENUM ('candidate', 'active', 'suspended', 'closed');
CREATE TYPE public.match_status AS ENUM ('offered', 'viewed', 'responded', 'selected', 'declined', 'expired', 'withdrawn', 'not_selected');
CREATE TYPE public.inquiry_status AS ENUM ('new', 'matching', 'awaiting_visitor', 'confirmed', 'in_progress', 'completed', 'needs_assistance', 'canceled', 'closed');
CREATE TYPE public.qualification_state AS ENUM ('preliminary', 'idemo_selected');
CREATE TYPE public.participation_state AS ENUM ('confirmed', 'declined');
CREATE TYPE public.passport_verification_state AS ENUM ('verified', 'unverified');
CREATE TYPE public.routing_pool_state AS ENUM ('active', 'inactive');

CREATE TABLE public.countries (
  code TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_local TEXT,
  currency_code TEXT NOT NULL DEFAULT 'EUR',
  phone_prefix TEXT,
  default_locale TEXT NOT NULL DEFAULT 'en',
  public_launch_status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (public_launch_status IN ('LIVE', 'STUDIO_DRAFT', 'PLANNED', 'ARCHIVED')),
  allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.studio_country_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  country_code TEXT NOT NULL REFERENCES public.countries(code) ON DELETE CASCADE,
  assigned_role TEXT NOT NULL CHECK (assigned_role IN ('editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager')),
  can_publish_public BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  granted_by UUID REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (auth_user_id, country_code)
);

CREATE TABLE public.service_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_sr TEXT NOT NULL,
  country_code TEXT NOT NULL REFERENCES public.countries(code),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id TEXT UNIQUE,
  country_code TEXT NOT NULL REFERENCES public.countries(code),
  service_area_id UUID REFERENCES public.service_areas(id),
  title_en TEXT NOT NULL,
  title_sr TEXT NOT NULL,
  category TEXT NOT NULL,
  short_description_en TEXT NOT NULL,
  short_description_sr TEXT,
  long_description_en TEXT,
  long_description_sr TEXT,
  image_url TEXT,
  duration TEXT,
  travel_time TEXT,
  travel_time_minutes INT,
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
  coordinate_x DOUBLE PRECISION,
  coordinate_y DOUBLE PRECISION,
  metadata JSONB DEFAULT '{}'::jsonb,
  translations JSONB DEFAULT '{}'::jsonb,
  truth_curation JSONB,
  exclusive_partner_id UUID,
  is_partner_proprietary BOOLEAN DEFAULT FALSE,
  source_proposal_id UUID,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.editorial_pillars (
  code TEXT PRIMARY KEY,
  sort_order INT NOT NULL DEFAULT 100,
  translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.editorial_collections (
  id TEXT PRIMARY KEY,
  country_code TEXT NOT NULL REFERENCES public.countries(code),
  slug TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  presentation_mode TEXT NOT NULL DEFAULT 'curated_selection',
  sort_order INT NOT NULL DEFAULT 100,
  hero_image TEXT NOT NULL,
  recommendation_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.editorial_collection_pillars (
  collection_id TEXT NOT NULL REFERENCES public.editorial_collections(id) ON DELETE CASCADE,
  pillar_code TEXT NOT NULL REFERENCES public.editorial_pillars(code) ON DELETE CASCADE,
  PRIMARY KEY (collection_id, pillar_code)
);

CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_auth_user_id UUID,
  actor_role TEXT,
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  result TEXT,
  safe_metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_code TEXT,
  name TEXT,
  country_code TEXT NOT NULL REFERENCES public.countries(code),
  status public.partner_status DEFAULT 'active',
  studio_verified BOOLEAN DEFAULT FALSE,
  concierge_routable BOOLEAN DEFAULT FALSE,
  partner_type TEXT DEFAULT 'individual',
  primary_service_area_id UUID REFERENCES public.service_areas(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.partner_profile_content (
  partner_id UUID PRIMARY KEY REFERENCES public.partners(id) ON DELETE CASCADE,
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

CREATE TABLE public.partner_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_type TEXT NOT NULL DEFAULT 'new_recommendation',
  partner_id UUID REFERENCES public.partners(id),
  country_code TEXT NOT NULL REFERENCES public.countries(code),
  recommendation_id TEXT,
  linked_recommendation_id UUID,
  proposed_rec_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  rationale TEXT,
  origin TEXT DEFAULT 'partner_portal',
  review_state TEXT NOT NULL DEFAULT 'pending_review',
  curator_decision JSONB,
  revision INT DEFAULT 1,
  curator_locked BOOLEAN DEFAULT FALSE,
  linked_work_item_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.proposal_revision_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID NOT NULL REFERENCES public.partner_proposals(id) ON DELETE CASCADE,
  revision INT NOT NULL DEFAULT 1,
  previous_state TEXT,
  new_state TEXT NOT NULL,
  changed_by TEXT NOT NULL,
  payload_snapshot JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.partner_service_areas (
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  service_area_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  PRIMARY KEY (partner_id, service_area_id)
);

CREATE TABLE public.recommendation_partner_eligibility (
  recommendation_id UUID NOT NULL REFERENCES public.recommendations(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  priority_rank INT DEFAULT 1,
  is_active BOOLEAN DEFAULT TRUE,
  PRIMARY KEY (recommendation_id, partner_id)
);

CREATE TABLE public.editorial_work_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code TEXT NOT NULL REFERENCES public.countries(code),
  recommendation_id TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  title TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.idemo_is_super_admin() RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin', FALSE);
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    WHEN public.idemo_is_super_admin() THEN TRUE
    ELSE EXISTS (
      SELECT 1 FROM public.studio_country_access sca
      WHERE sca.auth_user_id = auth.uid() AND sca.country_code = UPPER(BTRIM(p_country_code)) AND sca.is_active = TRUE
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.idemo_user_has_country_access(p_country_code);
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_publish_country(p_country_code TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    WHEN public.idemo_is_super_admin() THEN TRUE
    ELSE EXISTS (
      SELECT 1 FROM public.studio_country_access sca
      JOIN public.countries c ON c.code = sca.country_code
      WHERE sca.auth_user_id = auth.uid()
        AND sca.country_code = UPPER(BTRIM(p_country_code))
        AND sca.is_active = TRUE
        AND sca.assigned_role IN ('editorial_lead', 'release_manager')
        AND sca.can_publish_public = TRUE
        AND c.allow_franchise_direct_publish = TRUE
    )
  END;
$$;

INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, public_launch_status) VALUES
  ('RS', 'serbia', 'Serbia', 'Srbija', 'RSD', '+381', 'LIVE'),
  ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'LIVE'),
  ('HR', 'croatia', 'Croatia', 'Hrvatska', 'EUR', '+385', 'LIVE'),
  ('HU', 'hungary', 'Hungary', 'Magyarország', 'HUF', '+36', 'LIVE'),
  ('ES', 'spain', 'Spain', 'España', 'EUR', '+34', 'PLANNED'),
  ('IT', 'italy', 'Italy', 'Italia', 'EUR', '+39', 'PLANNED'),
  ('GR', 'greece', 'Greece', 'Ελλάδα', 'EUR', '+30', 'PLANNED'),
  ('TR', 'turkey', 'Turkey', 'Türkiye', 'TRY', '+90', 'PLANNED');

INSERT INTO public.service_areas (code, name_en, name_sr, country_code) VALUES
  ('sa-rs-belgrade', 'Belgrade & Surroundings', 'Beograd i okolina', 'RS');

INSERT INTO public.recommendations (source_id, country_code, service_area_id, title_en, title_sr, category, short_description_en, is_published)
VALUES
  ('RS-LIVE-01', 'RS', (SELECT id FROM public.service_areas WHERE code = 'sa-rs-belgrade'), 'Belgrade Fortress', 'Beogradska tvrđava', 'History', 'Historic confluence fortress.', TRUE),
  ('RS-DRAFT-01', 'RS', (SELECT id FROM public.service_areas WHERE code = 'sa-rs-belgrade'), 'RS Unpublished Draft', 'RS Nacrt', 'History', 'Draft record in RS.', FALSE);

INSERT INTO public.editorial_collections (id, country_code, slug, category, hero_image, recommendation_ids, is_published)
VALUES ('EC-RS-ROOTS', 'RS', 'rs-roots', 'Heritage & Roots', '/assets/countries/serbia.jpg', ARRAY['RS-LIVE-01'], TRUE);

INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
  ('${UID_SUPER_ADMIN}', 'superadmin@idemo.local', '{"role":"super_admin"}'::jsonb),
  ('${UID_HU_CURATOR}', 'hu.curator@idemo.local', '{"role":"studio_curator"}'::jsonb),
  ('${UID_PLAIN_USER}', 'visitor@example.com', '{}'::jsonb);

INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active, granted_by) VALUES
  ('${UID_HU_CURATOR}', 'HU', 'curator', FALSE, TRUE, '${UID_SUPER_ADMIN}');

GRANT SELECT ON public.countries, public.service_areas, public.recommendations, public.editorial_collections, public.editorial_pillars, public.editorial_collection_pillars TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_country_access, public.recommendations, public.editorial_collections, public.editorial_pillars, public.editorial_collection_pillars, public.audit_logs, public.partners, public.partner_profile_content, public.partner_proposals, public.proposal_revision_history, public.editorial_work_items TO authenticated, service_role;

ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_country_access ENABLE ROW LEVEL SECURITY;
`;

async function seedCountryFromConfig(db, cfg) {
  await db.query(
    `INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, default_locale, public_launch_status, allow_franchise_direct_publish, is_test_country, config)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)`,
    [
      cfg.code, cfg.slug, cfg.name_en, cfg.name_local, cfg.currency_code,
      cfg.phone_prefix, cfg.default_locale, cfg.public_launch_status,
      cfg.allow_franchise_direct_publish, cfg.is_test_country, JSON.stringify(cfg.config),
    ]
  );
  for (const sa of cfg.serviceAreas) {
    await db.query(
      `INSERT INTO public.service_areas (code, name_en, name_sr, country_code) VALUES ($1,$2,$3,$4)`,
      [sa.code, sa.name_en, sa.name_sr, cfg.code]
    );
  }
}

function mapDbRowToRecommendation(row) {
  const meta = row.metadata || {};
  return {
    id: row.source_id,
    dbId: row.id,
    countryCode: row.country_code,
    serviceAreaId: row.service_area_id,
    title: row.title_en,
    category: row.category,
    shortDescription: row.short_description_en,
    longDescription: row.long_description_en || row.short_description_en,
    image: row.image_url || "/assets/countries/serbia.jpg",
    duration: row.duration || "2 hours",
    travelTime: row.travel_time || "~30 min",
    travelTimeMinutes: row.travel_time_minutes ?? 30,
    location: row.location_en || row.country_code,
    estimatedCost: row.estimated_cost || "Moderate",
    preferredTransport: row.preferred_transport || "Car",
    coordinates: { lat: Number(row.latitude), lng: Number(row.longitude) },
    coordinateX: row.coordinate_x != null ? Number(row.coordinate_x) : 0,
    coordinateY: row.coordinate_y != null ? Number(row.coordinate_y) : 0,
    energy: meta.energy ?? 5,
    social: meta.social ?? 5,
    luxury: meta.luxury ?? 5,
    urbanity: meta.urbanity ?? 5,
    nature: meta.nature ?? 5,
    weatherDependency: meta.weatherDependency ?? 3,
    seasonality: meta.seasonality ?? "all",
    familySuitability: meta.familySuitability ?? true,
    accessibility: meta.accessibility ?? true,
    premiumLevel: meta.premiumLevel ?? "standard",
    budgetLevel: meta.budgetLevel ?? "moderate",
    recommendedVisitDuration: meta.recommendedVisitDuration ?? 120,
    moods: row.moods || [],
    translations: row.translations || {},
  };
}

function buildSecondCountryPackage(zzCfg, zzDraft30, zzTeam) {
  // Pure configuration transformation: ZZ (Zedland) -> ZY (Zyland), zero code changes
  const zyCfg = JSON.parse(JSON.stringify(zzCfg));
  zyCfg.code = "ZY";
  zyCfg.slug = "zyland";
  zyCfg.name_en = "Zyland";
  zyCfg.name_local = "Zyland";
  zyCfg.config.brandTitle = "IDEMO Zyland";
  zyCfg.config.invariantBrandSuffix = "ZYLAND";
  for (const l of Object.keys(zyCfg.config.localizedNames)) {
    zyCfg.config.localizedNames[l] = l === "zh" ? "兹兰" : l === "ru" ? "ЗИЛАНД" : "ZYLAND";
  }
  zyCfg.config.defaultCenter = { lat: 46.2044, lng: 6.1432 };
  zyCfg.config.bounds = { minLat: 45.2, maxLat: 47.4, minLng: 5.0, maxLng: 8.0 };
  zyCfg.config.capitalHub = {
    id: "zy_capital_hub",
    name: { en: "Zy Harbor (Old Pier)" },
    coords: { lat: 46.2044, lng: 6.1432 },
  };
  zyCfg.serviceAreas = zyCfg.serviceAreas.map((sa) => ({
    code: sa.code.replace("sa-zz-", "sa-zy-"),
    name_en: sa.name_en.replace("Zed", "Zy"),
    name_sr: sa.name_sr.replace("Zed", "Zy"),
  }));

  const zyDraft30 = JSON.parse(JSON.stringify(zzDraft30));
  zyDraft30.countryCode = "ZY";
  zyDraft30.recommendations = zyDraft30.recommendations.map((rec) => {
    const r = { ...rec };
    r.key = rec.key.replace(/^ZZ-/, "ZY-");
    r.serviceAreaId = rec.serviceAreaId.replace(/^sa-zz-/, "sa-zy-");
    r.coordinates = {
      lat: Number((rec.coordinates.lat - 1.9).toFixed(4)),
      lng: Number((rec.coordinates.lng - 5.4).toFixed(4)),
    };
    r.travelOrigin = "Zy Harbor (Old Pier)";
    r.practicalInfo = {
      ...rec.practicalInfo,
      website: rec.practicalInfo.website.replace("example.zz", "example.zy").replace("/zz-", "/zy-"),
    };
    r.media = rec.media.map((m) => ({
      ...m,
      url: m.url.replace("example.zz", "example.zy").replace("/zz-", "/zy-"),
      attributionText: m.attributionText.replace("ZZ-", "ZY-").replace("Zedland", "Zyland"),
    }));
    const newTr = {};
    for (const [lang, entry] of Object.entries(rec.translations)) {
      newTr[lang] = {
        ...entry,
        title: entry.title.replace(/Zed/g, "Zy"),
        location: entry.location.replace(/Zed/g, "Zy"),
      };
    }
    r.translations = newTr;
    return r;
  });

  const zyTeam = JSON.parse(JSON.stringify(zzTeam));
  zyTeam.countryCode = "ZY";
  zyTeam.members = zyTeam.members.map((m) => ({
    ...m,
    email: m.email.replace(".zz@", ".zy@").replace("zz.", "zy."),
    displayName: m.displayName.replace("ZZ", "ZY"),
  }));

  return { zyCfg, zyDraft30, zyTeam };
}

async function main() {
  console.log("=== IDEMO Package 2A.3b Full Country Package Validation Runner (Governance 1.2) ===");
  const zzCfg = JSON.parse(fs.readFileSync(PATH_ZZ_FULL_CFG, "utf8"));
  const zzDraft30 = JSON.parse(fs.readFileSync(PATH_ZZ_FULL_30, "utf8"));
  const zzTeam = JSON.parse(fs.readFileSync(PATH_2A3A_TEAM_CFG, "utf8"));

  const patchedSrcFiles = [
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
  const initialLiveHashes = Object.fromEntries(
    patchedSrcFiles.map((rel) => [rel, sha256File(path.join(ROOT, rel))])
  );

  const db = new PGlite();

  // V01: Apply 2A.2b + 2A.3a + 2A.3b cleanly; seed ZZ + 4 service areas
  await runTest("V01", "Apply verified 2A.2b + 2A.3a + 2A.3b SQL cleanly & seed ZZ with 4 service areas", async () => {
    await db.exec(BASELINE_SCHEMA_SQL);
    await db.exec(fs.readFileSync(PATH_2A2B_FORWARD, "utf8"));
    await db.exec(fs.readFileSync(PATH_2A3A_FORWARD, "utf8"));
    await db.exec(fs.readFileSync(PATH_2A3B_SQL, "utf8"));
    await seedCountryFromConfig(db, zzCfg);

    const saCount = (await db.query(`SELECT count(*)::int AS c FROM public.service_areas WHERE country_code = 'ZZ'`)).rows[0].c;
    assert(saCount === 4, `Expected 4 ZZ service areas, got ${saCount}`);

    // Verify test country LIVE promotion remains blocked
    let liveBlocked = false;
    try {
      await db.query(`UPDATE public.countries SET public_launch_status = 'LIVE' WHERE code = 'ZZ'`);
    } catch { liveBlocked = true; }
    assert(liveBlocked, "is_test_country=true must block promotion to LIVE");
    return "2A.2b + 2A.3a + 2A.3b applied; ZZ seeded with 4 service areas; LIVE promotion blocked";
  });

  // V02: Bulk preview (0 writes) + bulk import of 30 distinct recommendations (5 ROOTS + 25 curated, 4 SAs, 7 langs)
  let initial30Uuids = {};
  await runTest("V02", "Bulk full_30 preview (0 writes) + import of 30 ZZ items (5 ROOTS + 25 curated, 4 SAs, 7 languages)", async () => {
    // Negative full_30 guard: 29 items rejected
    const bad29 = structuredClone(zzDraft30);
    bad29.recommendations.pop();
    const res29 = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(bad29)]
    )).rows[0].res;
    assert(res29.valid === false && res29.blocking_errors.some((e) => e.code === "EXPECTED_30_RECOMMENDATIONS"), "full_30 must reject 29 items");

    // Negative full_30 guard: 4 ROOTS rejected
    const bad4Roots = structuredClone(zzDraft30);
    bad4Roots.recommendations[4].mandatoryRoots = false;
    bad4Roots.recommendations[4].pillar = "HISTORY";
    const res4r = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(bad4Roots)]
    )).rows[0].res;
    assert(res4r.valid === false && res4r.blocking_errors.some((e) => e.code === "EXPECTED_5_MANDATORY_ROOTS"), "full_30 must reject 4 ROOTS items");

    // Valid full_30 preview -> 0 writes, 30/30 7-language complete, 0 warnings
    const preview = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(zzDraft30)]
    )).rows[0].res;
    assert(preview.valid === true, `Expected valid full_30 preview, got ${JSON.stringify(preview.blocking_errors)}`);
    assert(preview.summary.total === 30 && preview.summary.to_create === 30 && preview.summary.roots_count === 5, "Preview summary must report 30 create, 5 ROOTS");
    assert(preview.summary.languages_complete_count === 30, `Expected 30/30 complete 7-language items, got ${preview.summary.languages_complete_count}`);
    assert(preview.review_warnings.length === 0, `Expected 0 warnings on complete 30-item package, got ${JSON.stringify(preview.review_warnings)}`);

    const beforeCount = (await db.query(`SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZZ'`)).rows[0].c;
    assert(beforeCount === 0, "Preview must perform 0 writes");

    // Apply full_30
    const applied = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(zzDraft30)]
    )).rows[0].res;
    assert(applied.success === true && applied.applied === true && applied.created === 30 && applied.updated === 0, `Expected 30 created, got ${JSON.stringify(applied)}`);
    assert(applied.roots_collection_id === "EC-ZZ-ROOTS", "Expected EC-ZZ-ROOTS auto-linked");

    const rows = (await db.query(
      `SELECT id, source_id, service_area_id, category, is_published, image_url, coordinate_x, coordinate_y, metadata, translations
       FROM public.recommendations WHERE country_code = 'ZZ' ORDER BY source_id`
    )).rows;
    assert(rows.length === 30, `Expected 30 ZZ rows, got ${rows.length}`);
    const distinctSas = new Set(rows.map((r) => r.service_area_id));
    assert(distinctSas.size === 4, `Expected all 4 service areas represented, got ${distinctSas.size}`);
    for (const r of rows) {
      initial30Uuids[r.source_id] = r.id;
      assert(r.is_published === false, `${r.source_id} must be draft`);
      assert(r.image_url === null, `${r.source_id} image_url must be NULL pending human media approval`);
      assert(typeof r.coordinate_x === "number" && typeof r.coordinate_y === "number", `${r.source_id} must store Mood Orbit coords`);
      assert(typeof r.metadata.weatherDependency === "number", `${r.source_id} weatherDependency must be stored as number`);
      for (const lang of CANONICAL_7_LANGS) {
        assert(r.translations?.[lang]?.title && r.translations?.[lang]?.shortDescription, `${r.source_id} missing ${lang} translation`);
      }
    }

    const col = (await db.query(`SELECT id, recommendation_ids, is_published FROM public.editorial_collections WHERE id = 'EC-ZZ-ROOTS'`)).rows[0];
    assert(col && col.is_published === false && col.recommendation_ids.length === 5, `EC-ZZ-ROOTS must have 5 draft ROOTS keys, got ${JSON.stringify(col)}`);
    return "30 ZZ drafts created across 4 SAs & 7 languages; EC-ZZ-ROOTS linked to 5 ROOTS keys";
  });

  // V03: Duplicate prevention on full 30-item re-import
  await runTest("V03", "Duplicate prevention on repeated full_30 bulk re-import", async () => {
    const reimport = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(zzDraft30)]
    )).rows[0].res;
    assert(reimport.success === true && reimport.created === 0 && reimport.updated === 30, `Expected 0 created / 30 updated, got ${JSON.stringify(reimport)}`);

    const rows = (await db.query(`SELECT id, source_id FROM public.recommendations WHERE country_code = 'ZZ'`)).rows;
    assert(rows.length === 30, "Total ZZ row count must remain 30 (0 duplicates)");
    for (const r of rows) {
      assert(initial30Uuids[r.source_id] === r.id, `UUID for ${r.source_id} must remain stable`);
    }
    return "0 duplicates created; all 30 UUIDs stable across bulk re-import";
  });

  // V04: Individual updates via patch_draft (non-ROOTS, ROOTS preserving EC-ZZ-ROOTS, partial-language merge)
  await runTest("V04", "Individual draft updates (patch_draft): non-ROOTS, ROOTS collection preservation & partial-language merge", async () => {
    // 1. Individual update of non-ROOTS item ZZ-14 with DE-only translation update (plus required EN title/shortDescription)
    const patch14Item = structuredClone(zzDraft30.recommendations.find((r) => r.key === "ZZ-14"));
    patch14Item.translations = {
      en: patch14Item.translations.en,
      de: {
        ...patch14Item.translations.de,
        title: "Alpine Diagnostics & Longevity Clinic (DE Aktualisiert)",
      },
    };
    const patch14Payload = { format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: [patch14Item] };

    const p14Res = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
      [JSON.stringify(patch14Payload)]
    )).rows[0].res;
    assert(p14Res.success === true && p14Res.created === 0 && p14Res.updated === 1, `Expected 1 updated for ZZ-14, got ${JSON.stringify(p14Res)}`);

    const r14 = (await db.query(`SELECT translations, title_sr FROM public.recommendations WHERE source_id = 'ZZ-14'`)).rows[0];
    assert(r14.translations.de.title === "Alpine Diagnostics & Longevity Clinic (DE Aktualisiert)", "ZZ-14 DE translation must update");
    for (const lang of CANONICAL_7_LANGS) {
      assert(r14.translations?.[lang]?.title, `Partial-language patch must preserve ${lang} on ZZ-14`);
    }
    assert(r14.title_sr.includes("(SR)"), "Mirrored title_sr must stay preserved on DE-only patch");

    // 2. Individual update of ROOTS item ZZ-02 must NOT drop ZZ-01, ZZ-03, ZZ-04, ZZ-05 from EC-ZZ-ROOTS!
    const patch02Item = structuredClone(zzDraft30.recommendations.find((r) => r.key === "ZZ-02"));
    patch02Item.translations.en.title = "North Ridge Timber Bellfoundries (Revised Draft)";
    const patch02Payload = { format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: [patch02Item] };

    const p02Res = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
      [JSON.stringify(patch02Payload)]
    )).rows[0].res;
    assert(p02Res.success === true && p02Res.updated === 1, "ZZ-02 patch_draft must succeed");

    const col = (await db.query(`SELECT recommendation_ids FROM public.editorial_collections WHERE id = 'EC-ZZ-ROOTS'`)).rows[0];
    assert(
      col.recommendation_ids.length === 5 &&
        ["ZZ-01", "ZZ-02", "ZZ-03", "ZZ-04", "ZZ-05"].every((k) => col.recommendation_ids.includes(k)),
      `Updating ZZ-02 must preserve all 5 ROOTS keys in EC-ZZ-ROOTS, got ${JSON.stringify(col.recommendation_ids)}`
    );
    return "Non-ROOTS patch, partial-language non-destructive merge (7/7 langs kept) & ROOTS 5-key preservation verified";
  });

  // V05: Media references & Principle 40 human-only approval controls
  await runTest("V05", "Media candidate validation & Principle 40 human-only media approval preservation", async () => {
    // Reject unsafe media URLs, invalid acquisitionMethod, and forbidden override keys
    const unsafeCases = [
      { code: "INVALID_MEDIA_CANDIDATE_URL", mut: (it) => { it.media = [{ url: "javascript:alert(1)", acquisitionMethod: "original" }]; } },
      { code: "INVALID_MEDIA_CANDIDATE_URL", mut: (it) => { it.media = [{ url: "http://insecure.zz/img.jpg", acquisitionMethod: "original" }]; } },
      { code: "INVALID_MEDIA_CANDIDATE_URL", mut: (it) => { it.media = [{ url: "/assets/../secret.png", acquisitionMethod: "original" }]; } },
      { code: "INVALID_MEDIA_ACQUISITION_METHOD", mut: (it) => { it.media = [{ url: "https://media.example.zz/ok.jpg", acquisitionMethod: "scraped_ai" }]; } },
      { code: "FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE", mut: (it) => { it.image_url = "https://media.example.zz/bypass.jpg"; } },
      { code: "FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE", mut: (it) => { it.is_published = true; } },
      { code: "FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE", mut: (it) => { it.mediaApproval = { status: "approved" }; } },
    ];
    for (const tc of unsafeCases) {
      const badItem = structuredClone(zzDraft30.recommendations[0]);
      tc.mut(badItem);
      const res = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
        [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: [badItem] })]
      )).rows[0].res;
      assert(
        res.valid === false && res.blocking_errors.some((e) => e.code === tc.code),
        `Expected ${tc.code}, got ${JSON.stringify(res.blocking_errors)}`
      );
    }

    // Simulate explicit human media approval & editorial decision on ZZ-01
    await db.query(
      `UPDATE public.recommendations
       SET image_url = '/assets/approved/zz-01-human-canonical.jpg',
           metadata = metadata || '{"mediaReviewStatus":"HUMAN_APPROVED","mediaApproval":{"approvedBy":"creator@idemo","canonicalMediaRef":"/assets/approved/zz-01-human-canonical.jpg"},"editorialDecision":{"status":"CURATOR_APPROVED","reviewer":"zz_lead"}}'::jsonb
       WHERE source_id = 'ZZ-01'`
    );

    // Re-import full_30 with candidate media -> must NEVER overwrite approved image_url, mediaApproval, or editorialDecision
    const reRun = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(zzDraft30)]
    )).rows[0].res;
    assert(reRun.success === true, "full_30 re-import after human media approval must succeed on draft");

    const r01 = (await db.query(`SELECT image_url, metadata FROM public.recommendations WHERE source_id = 'ZZ-01'`)).rows[0];
    assert(r01.image_url === "/assets/approved/zz-01-human-canonical.jpg", "Approved image_url must be preserved");
    assert(r01.metadata.mediaReviewStatus === "HUMAN_APPROVED", "HUMAN_APPROVED status must be preserved");
    assert(r01.metadata.mediaApproval?.approvedBy === "creator@idemo", "mediaApproval must be preserved");
    assert(r01.metadata.editorialDecision?.status === "CURATOR_APPROVED", "editorialDecision must be preserved");
    assert(r01.metadata.draft_import?.mediaCandidates?.length === 1, "Candidate reference retained separately in draft_import");
    return "7 unsafe/bypass media patterns blocked; human-approved image_url, mediaApproval & editorialDecision preserved";
  });

  // V06: Publication protection (published rec blocks full_30 & targeted patch_draft, while non-published patch_draft still succeeds; published collection blocks ROOTS updates)
  await runTest("V06", "Publication protection: rejects overwrites of published records & published ROOTS collection", async () => {
    await db.query(`UPDATE public.recommendations SET is_published = TRUE WHERE source_id = 'ZZ-07'`);

    // 1. full_30 must fail closed because ZZ-07 is published
    const fullBlocked = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(zzDraft30)]
    )).rows[0].res;
    assert(
      fullBlocked.success === false &&
        fullBlocked.applied === false &&
        fullBlocked.blocking_errors.some((e) => e.code === "PUBLISHED_RECORD_PROTECTED" && e.key === "ZZ-07"),
      `full_30 must reject published ZZ-07, got ${JSON.stringify(fullBlocked)}`
    );

    // 2. patch_draft targeting draft ZZ-08 still succeeds cleanly while ZZ-07 is published!
    const p08 = structuredClone(zzDraft30.recommendations.find((r) => r.key === "ZZ-08"));
    p08.translations.en.tagline = "Updated draft tagline while ZZ-07 is published";
    const p08Res = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
      [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: [p08] })]
    )).rows[0].res;
    assert(p08Res.success === true && p08Res.updated === 1, "patch_draft on unpublished ZZ-08 must succeed while ZZ-07 is published");

    // 3. Publish EC-ZZ-ROOTS -> ROOTS patch_draft must fail closed with PUBLISHED_COLLECTION_PROTECTED
    await db.query(`UPDATE public.recommendations SET is_published = FALSE WHERE source_id = 'ZZ-07'`);
    await db.query(`UPDATE public.editorial_collections SET is_published = TRUE WHERE id = 'EC-ZZ-ROOTS'`);
    const p01Blocked = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
      [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: [zzDraft30.recommendations[0]] })]
    )).rows[0].res;
    assert(
      p01Blocked.success === false &&
        p01Blocked.blocking_errors.some((e) => e.code === "PUBLISHED_COLLECTION_PROTECTED"),
      `Published EC-ZZ-ROOTS must block ROOTS draft update, got ${JSON.stringify(p01Blocked)}`
    );

    // Restore EC-ZZ-ROOTS to draft
    await db.query(`UPDATE public.editorial_collections SET is_published = FALSE WHERE id = 'EC-ZZ-ROOTS'`);
    return "PUBLISHED_RECORD_PROTECTED + PUBLISHED_COLLECTION_PROTECTED enforced; sibling draft patch unaffected";
  });

  // V07: Country isolation & visitor invisibility across all 30 items + 4 service areas (with & without anon SELECT on countries)
  await runTest("V07", "Country isolation: 0 ZZ rows visible to anon (with/without countries SELECT), visitor & HU curator", async () => {
    // Flip all 30 ZZ recs + EC-ZZ-ROOTS to is_published = TRUE to prove STUDIO_DRAFT country gate blocks visitor reads
    await db.query(`UPDATE public.recommendations SET is_published = TRUE WHERE country_code = 'ZZ'`);
    await db.query(`UPDATE public.editorial_collections SET is_published = TRUE WHERE id = 'EC-ZZ-ROOTS'`);

    const aRec1 = await execAsRole(db, { role: "anon" }, `SELECT source_id FROM public.recommendations`);
    const aSa1 = await execAsRole(db, { role: "anon" }, `SELECT code FROM public.service_areas`);
    const aCol1 = await execAsRole(db, { role: "anon" }, `SELECT id FROM public.editorial_collections`);
    assert(aRec1.rows.length === 1 && aRec1.rows[0].source_id === "RS-LIVE-01", "anon must see 0 of 30 ZZ recs");
    assert(aSa1.rows.length === 1 && aSa1.rows[0].code === "sa-rs-belgrade", "anon must see 0 of 4 ZZ service areas");
    assert(aCol1.rows.length === 1 && aCol1.rows[0].id === "EC-RS-ROOTS", "anon must see 0 ZZ collections");

    // Revoke SELECT on public.countries from anon
    await db.exec(`REVOKE SELECT ON public.countries FROM anon`);
    const aRec2 = await execAsRole(db, { role: "anon" }, `SELECT source_id FROM public.recommendations`);
    const aSa2 = await execAsRole(db, { role: "anon" }, `SELECT code FROM public.service_areas`);
    assert(aRec2.rows.length === 1 && aRec2.rows[0].source_id === "RS-LIVE-01" && aSa2.rows.length === 1, "With countries revoked, anon sees RS live and 0 ZZ rows");
    await db.exec(`GRANT SELECT ON public.countries TO anon`);

    const plainZz = await execAsRole(db, { role: "authenticated", uid: UID_PLAIN_USER }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZZ'`);
    const huZz = await execAsRole(db, { role: "authenticated", uid: UID_HU_CURATOR, appRole: "studio_curator" }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZZ'`);
    assert(plainZz.rows.length === 0 && huZz.rows.length === 0, "Plain visitor and HU curator must see 0 ZZ rows");

    await db.query(`UPDATE public.recommendations SET is_published = FALSE WHERE country_code = 'ZZ'`);
    await db.query(`UPDATE public.editorial_collections SET is_published = FALSE WHERE id = 'EC-ZZ-ROOTS'`);
    return "0/30 ZZ recs, 0/4 ZZ SAs, 0 ZZ collections visible to anon (both grant modes), visitor, or HU curator";
  });

  // V08: Five country-scoped Studio roles + editorial review + revocation + Central Super Admin oversight
  await runTest("V08", "Five country-scoped ZZ Studio roles, editorial review workflow, revocation & Super Admin oversight", async () => {
    for (const m of zzTeam.members) {
      await db.query(
        `INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ($1, $2, '{"role":"studio_operator"}'::jsonb)`,
        [ZZ_TEAM_UIDS[m.assignedRole], m.email]
      );
    }

    const teamRes = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_team_provisioning_secure('ZZ', $1::jsonb) AS res`,
      [JSON.stringify(zzTeam)]
    )).rows[0].res;
    assert(teamRes.success === true && teamRes.created === 5 && teamRes.default_publication_authority === false, `Expected 5 ZZ roles provisioned, got ${JSON.stringify(teamRes)}`);

    // Seed ZZ & RS partners + 1 ZZ proposal for editorial review verification
    const P_ZZ = "66666666-6666-4666-8666-666666666601";
    const P_RS = "66666666-6666-4666-8666-666666666602";
    const PROP_ZZ = "77777777-7777-4777-8777-777777777701";
    await db.query(`INSERT INTO public.partners (id, public_code, name, country_code, status) VALUES ($1,'ZZ-P1','ZZ Guide','ZZ','candidate'),($2,'RS-P1','RS Guide','RS','active')`, [P_ZZ, P_RS]);
    await db.query(`INSERT INTO public.partner_profile_content (partner_id, review_status) VALUES ($1,'pending_review'),($2,'approved')`, [P_ZZ, P_RS]);
    await db.query(`INSERT INTO public.partner_proposals (id, proposal_type, partner_id, country_code, recommendation_id, rationale) VALUES ($1,'new_recommendation',$2,'ZZ','ZZ-01','Synthetic 2A.3b review proposal')`, [PROP_ZZ, P_ZZ]);

    for (const [roleName, uid] of Object.entries(ZZ_TEAM_UIDS)) {
      const zzRecs = await execAsRole(db, { role: "authenticated", uid, appRole: "studio_operator" }, `SELECT source_id FROM public.recommendations WHERE is_published = FALSE`);
      assert(zzRecs.rows.length === 30 && zzRecs.rows.every((r) => r.source_id.startsWith("ZZ-")), `${roleName} must see all 30 ZZ drafts and 0 RS drafts`);
      const pubCheck = (await execAsRole(db, { role: "authenticated", uid, appRole: "studio_operator" }, `SELECT public.idemo_user_can_publish_country('ZZ') AS can_pub, public.idemo_is_super_admin() AS is_sa`)).rows[0];
      assert(pubCheck.can_pub === false && pubCheck.is_sa === false, `${roleName} must have publish=false and super_admin=false`);
    }

    // Editorial review RBAC checks
    const curDec = (await execAsRole(db, { role: "authenticated", uid: ZZ_TEAM_UIDS.curator, appRole: "studio_operator" }, `SELECT public.curator_decide_proposal_secure($1::uuid, 'curator_rejected', 'nope') AS res`, [PROP_ZZ])).rows[0].res;
    assert(curDec.success === false && curDec.error === "FORBIDDEN", "ZZ curator must be blocked from proposal decision");
    const leadDec = (await execAsRole(db, { role: "authenticated", uid: ZZ_TEAM_UIDS.editorial_lead, appRole: "studio_operator" }, `SELECT public.curator_decide_proposal_secure($1::uuid, 'curator_rejected', 'editorial review') AS res`, [PROP_ZZ])).rows[0].res;
    assert(leadDec.success === true, "ZZ editorial_lead must succeed on editorial review decision");

    const pmQueue = (await execAsRole(db, { role: "authenticated", uid: ZZ_TEAM_UIDS.partner_manager, appRole: "studio_operator" }, `SELECT public.fetch_partner_profile_review_queue_secure('all') AS res`)).rows[0].res;
    assert(pmQueue.success === true && pmQueue.count === 1 && pmQueue.profiles[0].partner_id === P_ZZ, "ZZ partner_manager sees ONLY ZZ partner");
    const trProps = (await execAsRole(db, { role: "authenticated", uid: ZZ_TEAM_UIDS.translator, appRole: "studio_operator" }, `SELECT public.fetch_authoritative_partner_proposals_secure('all', 50) AS res`)).rows[0].res;
    assert(trProps.success === false && trProps.error === "FORBIDDEN", "ZZ translator blocked from partner proposals");

    // Revoke ZZ curator -> immediate 0 ZZ visibility, other 4 roles unaffected
    const rev = (await execAsRole(db, { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" }, `SELECT public.idemo_revoke_country_team_access_secure('ZZ', $1::uuid, '2A.3b revocation test') AS res`, [ZZ_TEAM_UIDS.curator])).rows[0].res;
    assert(rev.revoked === true, "Super Admin revocation must succeed");
    const afterRevRecs = await execAsRole(db, { role: "authenticated", uid: ZZ_TEAM_UIDS.curator, appRole: "studio_operator" }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZZ'`);
    assert(afterRevRecs.rows.length === 0, "Revoked ZZ curator must immediately see 0 ZZ recs");
    const leadStillSees30 = await execAsRole(db, { role: "authenticated", uid: ZZ_TEAM_UIDS.editorial_lead, appRole: "studio_operator" }, `SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZZ'`);
    assert(leadStillSees30.rows[0].c === 30, "ZZ editorial_lead still sees all 30 ZZ recs");
    return "5 ZZ roles provisioned (publish=false); editorial review, partner queue, revocation & Super Admin oversight verified";
  });

  // Prepare disposable patched frontend workspace in /tmp for V09 & V10
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-2a3b-"));
  let frontendMods = null;
  try {
    fs.cpSync(path.join(ROOT, "src"), path.join(tmpDir, "src"), { recursive: true });
    fs.copyFileSync(path.join(ROOT, "docs/recovery/2a3a/countryDraftImporter.ts"), path.join(tmpDir, "src/lib/countryDraftImporter.ts"));
    execFileSync("git", ["apply", PATH_2A3A_PATCH], { cwd: tmpDir, stdio: "pipe" });

    const entryPath = path.join(tmpDir, "harness_entry.ts");
    fs.writeFileSync(
      entryPath,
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
export * from './src/lib/countryDraftImporter';
`
    );
    const outBundle = path.join(tmpDir, "bundle.mjs");
    await esbuild({
      entryPoints: [entryPath],
      bundle: true,
      platform: "node",
      format: "esm",
      outfile: outBundle,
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

    // Minimal safe browser globals for offline package & safeStorage checks
    const memStore = new Map();
    globalThis.localStorage = {
      getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
      setItem: (k, v) => memStore.set(k, String(v)),
      removeItem: (k) => memStore.delete(k),
      clear: () => memStore.clear(),
      key: (i) => Array.from(memStore.keys())[i] ?? null,
      get length() { return memStore.size; },
    };
    globalThis.window = {
      localStorage: globalThis.localStorage,
      location: { origin: "https://idemo.rs", pathname: "/", search: "" },
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    frontendMods = await import(`file://${outBundle}`);

    // V09: Frontend Explore, 7 languages, Mood Orbit, Planner on all 30 ZZ items + 4-country regression + 0 offline leak
    await runTest("V09", "Disposable patched frontend: all 30 ZZ items across 7 langs, Explore, Mood Orbit, Planner & 4-country regression", async () => {
      const saScopeRow = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_get_my_studio_country_scope() AS scope`
      )).rows[0].scope.allowed_countries.find((c) => c.country_code === "ZZ");
      frontendMods.clearDynamicCountryConfigs();
      frontendMods.registerCountryFromScopeRow(saScopeRow);

      const zzRows = (await db.query(`SELECT * FROM public.recommendations WHERE country_code = 'ZZ' ORDER BY source_id`)).rows;
      const zzRecs = zzRows.map((row) => ({
        ...mapDbRowToRecommendation(row),
        moodOrbit: { x: Number(row.coordinate_x), y: Number(row.coordinate_y) },
        isPublished: false,
      }));
      assert(zzRecs.length === 30, "Expected 30 mapped ZZ recs");

      // 1. All 7 languages resolve cleanly on every single ZZ item
      for (const rec of zzRecs) {
        for (const lang of CANONICAL_7_LANGS) {
          assert(rec.translations[lang]?.title && rec.translations[lang]?.shortDescription, `${rec.id} missing ${lang} in runtime object`);
        }
      }

      // 2. Explore isolation + existing 4-country parity + zero RS fallback for XX + zero offline cache/package leak
      const liveCodes = frontendMods.getLivePublicCountries().map((c) => c.countryCode);
      assert(!liveCodes.includes("ZZ"), "ZZ must NEVER appear as publicly live");
      assert(liveCodes.join(",") === "RS,ME,HR,HU", `Existing 4 LIVE countries unchanged, got ${liveCodes.join(",")}`);
      assert(frontendMods.findCountryConfigStrict("XX") === null, "Unknown country XX must fail closed (no Serbia fallback)");

      const zzExploreAccepted = zzRecs.filter((r) => frontendMods.isRecordForCountry("zedland", r));
      assert(zzExploreAccepted.length === 30, `Explore Studio pool for ZZ must accept all 30 items, got ${zzExploreAccepted.length}`);
      const rsRejectsZz = zzRecs.filter((r) => frontendMods.isRecordForCountry("serbia", r));
      assert(rsRejectsZz.length === 0, "Serbia pool must exclude all 30 ZZ items");

      // Offline cache & destination package protection
      memStore.clear();
      const rsLiveRec = { id: "RS-LIVE-01", countryCode: "RS", title: "Belgrade Fortress", category: "History", shortDescription: "Live RS", location: "Belgrade, Serbia", isPublished: true };
      frontendMods.persistCachedRecommendationsSnapshot([rsLiveRec, ...zzRecs]);
      const cachedBlob = Array.from(memStore.values()).join("\n");
      assert(!cachedBlob.includes("ZZ-01") && !cachedBlob.includes("ZZ-30") && cachedBlob.includes("RS-LIVE-01"), "safeStorage cache must contain 0 ZZ recs and keep live RS");

      const activatedZZ = await frontendMods.activateDestinationPackage({
        manifest: { packageId: "idemo-zedland-1.0.0", destinationId: "zedland", destinationName: "Zedland", packageVersion: "1.0.0", schemaVersion: "1.0.0", createdAt: new Date().toISOString(), checksum: "synthetic" },
        recommendations: zzRecs,
        editorialCollections: [],
      });
      assert(activatedZZ === false, "Offline package activation must reject ZZ");

      // 3. Mood Orbit: all 4 quadrants populated & opposite mood queries rank distinct top experiences
      const qCounts = { q1: 0, q2: 0, q3: 0, q4: 0 };
      for (const rec of zzRecs) {
        if (rec.coordinateX >= 0 && rec.coordinateY >= 0) qCounts.q1++;
        else if (rec.coordinateX < 0 && rec.coordinateY >= 0) qCounts.q2++;
        else if (rec.coordinateX < 0 && rec.coordinateY < 0) qCounts.q3++;
        else qCounts.q4++;
      }
      assert(qCounts.q1 > 0 && qCounts.q2 > 0 && qCounts.q3 > 0 && qCounts.q4 > 0, `Expected Mood Orbit spread across all 4 quadrants, got ${JSON.stringify(qCounts)}`);

      const calmPrefs = { budget: 150, time: 4, days: "1", timeOfDay: "morning", selectedCategories: [], orbitX: 0.1, orbitY: 0.85, isCustomOrbit: true };
      const urbanPrefs = { budget: 150, time: 4, days: "1", timeOfDay: "evening", selectedCategories: [], orbitX: 0.95, orbitY: 0.1, isCustomOrbit: true };
      const calmRanked = frontendMods.getRankedRecommendations(zzRecs, calmPrefs);
      const urbanRanked = frontendMods.getRankedRecommendations(zzRecs, urbanPrefs);
      assert(calmRanked.length === 30 && urbanRanked.length === 30, "Mood Orbit must rank all 30 ZZ items");
      assert(zzRecs.every((r) => Number.isFinite(frontendMods.scoreRecommendation(r, calmPrefs))), "All 30 Mood Orbit scores must be finite");
      assert(calmRanked[0].id !== urbanRanked[0].id, `Opposite mood vectors must rank distinct top items (${calmRanked[0].id} vs ${urbanRanked[0].id})`);

      // 4. Planner: generates real multi-stop plans from zz_capital_hub across the 30 ZZ items
      const plans = frontendMods.generateTimeBoxedPlans(zzRecs, {
        countryId: "zedland",
        language: "en",
        hours: 8,
        startHubId: "zz_capital_hub",
        hasCar: true,
        budgetMode: "moderate",
        moodX: -1.5,
        moodY: -1.5,
        now: new Date("2026-06-15T09:00:00Z"),
      });
      assert(Array.isArray(plans) && plans.length >= 1 && (plans[0].stops || []).length >= 2, `Expected multi-stop ZZ plan, got ${plans?.length} plan(s)`);
      assert(plans[0].stops.every((s) => (s.recommendation?.id || s.id).startsWith("ZZ-")), "Every planned stop must belong to ZZ");

      // 5. Existing 4-country regression parity
      for (const [id, code, tz] of [["serbia", "RS", "Europe/Belgrade"], ["montenegro", "ME", "Europe/Podgorica"], ["croatia", "HR", "Europe/Zagreb"], ["hungary", "HU", "Europe/Budapest"]]) {
        assert(frontendMods.countryIdToIsoCode(id) === code && frontendMods.getCountryTimeZoneStrict(id) === tz, `4-country regression failed for ${id}`);
      }

      return `30 ZZ recs x 7 langs verified; Mood Orbit 4 quadrants (${calmRanked[0].id} vs ${urbanRanked[0].id}); Planner built ${plans.length} plan(s) (${plans[0].stops.length} stops); 0 offline leaks; 4-country parity intact`;
    });

    // V10: Full 30-item zero-code repeatability proof for second country ZY (config + 30 items + 4 SAs + 7 langs + 5 roles + Mood Orbit + Planner)
    await runTest("V10", "Zero-code repeatability: onboard full 30-item second country ZY purely via configuration", async () => {
      const { zyCfg, zyDraft30, zyTeam } = buildSecondCountryPackage(zzCfg, zzDraft30, zzTeam);
      await seedCountryFromConfig(db, zyCfg);

      const zyApplied = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_apply_country_draft_import_secure('ZY', $1::jsonb, 'full_30') AS res`,
        [JSON.stringify(zyDraft30)]
      )).rows[0].res;
      assert(zyApplied.success === true && zyApplied.created === 30 && zyApplied.roots_collection_id === "EC-ZY-ROOTS", `ZY full_30 import failed: ${JSON.stringify(zyApplied)}`);

      for (const m of zyTeam.members) {
        await db.query(
          `INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ($1, $2, '{"role":"studio_operator"}'::jsonb)`,
          [ZY_TEAM_UIDS[m.assignedRole], m.email]
        );
      }
      const zyTeamRes = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_apply_country_team_provisioning_secure('ZY', $1::jsonb) AS res`,
        [JSON.stringify(zyTeam)]
      )).rows[0].res;
      assert(zyTeamRes.success === true && zyTeamRes.created === 5, "5 ZY roles must be provisioned");

      // Mutual cross-country isolation: ZZ editorial lead sees 0 ZY, ZY editorial lead sees 0 ZZ, anon sees 0 of both
      const zzLeadZy = await execAsRole(db, { role: "authenticated", uid: ZZ_TEAM_UIDS.editorial_lead, appRole: "studio_operator" }, `SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZY'`);
      const zyLeadZz = await execAsRole(db, { role: "authenticated", uid: ZY_TEAM_UIDS.editorial_lead, appRole: "studio_operator" }, `SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZZ'`);
      const zyLeadZy = await execAsRole(db, { role: "authenticated", uid: ZY_TEAM_UIDS.editorial_lead, appRole: "studio_operator" }, `SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZY'`);
      const anonBoth = await execAsRole(db, { role: "anon" }, `SELECT count(*)::int AS c FROM public.recommendations WHERE country_code IN ('ZZ','ZY')`);
      assert(zzLeadZy.rows[0].c === 0 && zyLeadZz.rows[0].c === 0 && zyLeadZy.rows[0].c === 30 && anonBoth.rows[0].c === 0, "Mutual ZZ/ZY & anon isolation failed");

      // Register ZY dynamically from authoritative DB scope row & run Mood Orbit + Planner with ZERO code changes
      const zyScopeRow = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_get_my_studio_country_scope() AS scope`
      )).rows[0].scope.allowed_countries.find((c) => c.country_code === "ZY");
      frontendMods.registerCountryFromScopeRow(zyScopeRow);
      const zyRecs = (await db.query(`SELECT * FROM public.recommendations WHERE country_code = 'ZY' ORDER BY source_id`)).rows.map((row) => ({
        ...mapDbRowToRecommendation(row),
        moodOrbit: { x: Number(row.coordinate_x), y: Number(row.coordinate_y) },
        isPublished: false,
      }));
      const zyPlans = frontendMods.generateTimeBoxedPlans(zyRecs, {
        countryId: "zyland",
        language: "en",
        hours: 8,
        startHubId: "zy_capital_hub",
        hasCar: true,
        budgetMode: "moderate",
        moodX: 1.0,
        moodY: -1.0,
        now: new Date("2026-06-15T09:00:00Z"),
      });
      assert(Array.isArray(zyPlans) && zyPlans.length >= 1 && zyPlans[0].stops.every((s) => (s.recommendation?.id || s.id).startsWith("ZY-")), "ZY Planner must build ZY-only itineraries with zero code changes");
      return `Full 30-item ZY (5 ROOTS + 25 curated + 4 SAs + 7 langs + 5 roles + ${zyPlans.length} Planner itineraries) onboarded with zero code changes; mutual ZZ/ZY isolation verified`;
    });

    // V12: Targeted compatibility check — 5 mandatory ROOTS + 8 additional non-mandatory ROOTS = 13 ROOTS pillar items
    await runTest("V12", "Targeted ROOTS compatibility: 5 mandatoryRoots:true + 8 non-mandatory pillar:'ROOTS' (13 ROOTS pillar preserved, 5 collection members)", async () => {
      const mixedRootsPkg = structuredClone(zzDraft30);
      // ZZ-01..ZZ-05 remain mandatoryRoots: true, pillar: "ROOTS" (5 items)
      // Mark 8 additional recommendations (ZZ-06..ZZ-13) as mandatoryRoots: false with pillar: "ROOTS"
      for (let i = 5; i < 13; i++) {
        mixedRootsPkg.recommendations[i].mandatoryRoots = false;
        mixedRootsPkg.recommendations[i].pillar = "ROOTS";
      }

      // 1. Local TypeScript validator must accept 30 items and count exactly 5 mandatory ROOTS
      const localRes = frontendMods.validateCountryDraftV1Locally("ZZ", mixedRootsPkg, "full_30");
      assert(
        localRes.valid === true && localRes.total === 30 && localRes.rootsCount === 5,
        `Local validator must accept 5 mandatory + 8 non-mandatory ROOTS (rootsCount=5), got ${JSON.stringify(localRes)}`
      );

      // 2. Authoritative Postgres preview must accept 30 items with summary.roots_count === 5
      const dbPreview = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
        [JSON.stringify(mixedRootsPkg)]
      )).rows[0].res;
      assert(
        dbPreview.valid === true && dbPreview.summary.total === 30 && dbPreview.summary.roots_count === 5,
        `Postgres preview must accept 30 items with roots_count=5, got ${JSON.stringify(dbPreview)}`
      );

      // 3. Authoritative Postgres apply must accept all 30 items, put ONLY the 5 mandatory keys in EC-ZZ-ROOTS, and preserve all 13 ROOTS pillars
      const dbApply = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
        [JSON.stringify(mixedRootsPkg)]
      )).rows[0].res;
      assert(
        dbApply.success === true && dbApply.applied === true && (dbApply.created + dbApply.updated) === 30,
        `Postgres apply must succeed for all 30 items, got ${JSON.stringify(dbApply)}`
      );

      const rootsCol = (await db.query(
        `SELECT recommendation_ids FROM public.editorial_collections WHERE id = 'EC-ZZ-ROOTS'`
      )).rows[0];
      assert(
        rootsCol.recommendation_ids.length === 5 &&
          ["ZZ-01", "ZZ-02", "ZZ-03", "ZZ-04", "ZZ-05"].every((k) => rootsCol.recommendation_ids.includes(k)),
        `EC-ZZ-ROOTS must contain EXACTLY the 5 mandatory ROOTS members, got ${JSON.stringify(rootsCol.recommendation_ids)}`
      );

      const pillarStats = (await db.query(`
        SELECT
          count(*) FILTER (WHERE metadata ->> 'pillar' = 'ROOTS')::int AS roots_pillar_total,
          count(*) FILTER (WHERE (metadata ->> 'mandatoryRoots')::boolean IS TRUE)::int AS mandatory_roots_total,
          count(*) FILTER (WHERE metadata ->> 'pillar' = 'ROOTS' AND COALESCE((metadata ->> 'mandatoryRoots')::boolean, FALSE) IS FALSE)::int AS non_mandatory_roots_total
        FROM public.recommendations
        WHERE country_code = 'ZZ'
      `)).rows[0];
      assert(
        pillarStats.roots_pillar_total === 13 &&
          pillarStats.mandatory_roots_total === 5 &&
          pillarStats.non_mandatory_roots_total === 8,
        `Expected 13 ROOTS pillar (5 mandatory + 8 non-mandatory), got ${JSON.stringify(pillarStats)}`
      );

      // 4. Negative guard: 4 mandatoryRoots:true + 9 mandatoryRoots:false (still 13 pillar:'ROOTS') MUST FAIL full_30
      const bad4Mandatory = structuredClone(mixedRootsPkg);
      bad4Mandatory.recommendations[4].mandatoryRoots = false;
      const localBad = frontendMods.validateCountryDraftV1Locally("ZZ", bad4Mandatory, "full_30");
      assert(
        localBad.valid === false && localBad.rootsCount === 4 && localBad.blockingErrors.some((e) => e.code === "EXPECTED_5_MANDATORY_ROOTS"),
        `Local validator must reject 4 mandatoryRoots even with 13 pillar:'ROOTS', got ${JSON.stringify(localBad)}`
      );
      const dbBad = (await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
        [JSON.stringify(bad4Mandatory)]
      )).rows[0].res;
      assert(
        dbBad.valid === false && dbBad.summary.roots_count === 4 && dbBad.blocking_errors.some((e) => e.code === "EXPECTED_5_MANDATORY_ROOTS"),
        `Postgres preview must reject 4 mandatoryRoots even with 13 pillar:'ROOTS', got ${JSON.stringify(dbBad)}`
      );

      // 5. Targeted 2A.3 release correction #3: countryDraftImporter.ts parity for patch_draft (1-29 records + validation)
      const patchSingleNonRoots = frontendMods.validateCountryDraftV1Locally(
        "ZZ",
        { format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: [zzDraft30.recommendations[13]] },
        "patch_draft"
      );
      assert(
        patchSingleNonRoots.valid === true && patchSingleNonRoots.total === 1 && patchSingleNonRoots.rootsCount === 0,
        `countryDraftImporter.ts must accept 1 non-ROOTS item in patch_draft, got ${JSON.stringify(patchSingleNonRoots)}`
      );

      const patchSingleRoots = frontendMods.validateCountryDraftV1Locally(
        "ZZ",
        { format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: [zzDraft30.recommendations[0]] },
        "patch_draft"
      );
      assert(
        patchSingleRoots.valid === true && patchSingleRoots.total === 1 && patchSingleRoots.rootsCount === 1,
        `countryDraftImporter.ts must accept 1 mandatory ROOTS item in patch_draft, got ${JSON.stringify(patchSingleRoots)}`
      );

      const patch29 = frontendMods.validateCountryDraftV1Locally(
        "ZZ",
        { format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: zzDraft30.recommendations.slice(0, 29) },
        "patch_draft"
      );
      assert(
        patch29.valid === true && patch29.total === 29 && patch29.rootsCount === 5,
        `countryDraftImporter.ts must accept 29 items in patch_draft, got ${JSON.stringify(patch29)}`
      );

      const patch30TooLarge = frontendMods.validateCountryDraftV1Locally("ZZ", zzDraft30, "patch_draft");
      assert(
        patch30TooLarge.valid === false && patch30TooLarge.blockingErrors.some((e) => e.code === "PATCH_DRAFT_TOO_LARGE"),
        `countryDraftImporter.ts must reject 30 items in patch_draft with PATCH_DRAFT_TOO_LARGE, got ${JSON.stringify(patch30TooLarge)}`
      );

      const invalidModeRes = frontendMods.validateCountryDraftV1Locally("ZZ", zzDraft30, "invalid_mode");
      assert(
        invalidModeRes.valid === false && invalidModeRes.blockingErrors.some((e) => e.code === "INVALID_IMPORT_MODE"),
        `countryDraftImporter.ts must reject unknown import mode with INVALID_IMPORT_MODE, got ${JSON.stringify(invalidModeRes)}`
      );

      const badPatchRec = structuredClone(zzDraft30.recommendations[13]);
      badPatchRec.is_published = true;
      badPatchRec.media = [{ url: "javascript:alert(1)", acquisitionMethod: "unknown_source" }];
      const badPatchRes = frontendMods.validateCountryDraftV1Locally(
        "ZZ",
        { format: "IDEMO-country-draft-v1", countryCode: "ZZ", mode: "draft", recommendations: [badPatchRec] },
        "patch_draft"
      );
      assert(
        badPatchRes.valid === false &&
          badPatchRes.blockingErrors.some((e) => e.code === "FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE") &&
          badPatchRes.blockingErrors.some((e) => e.code === "INVALID_MEDIA_CANDIDATE_URL") &&
          badPatchRes.blockingErrors.some((e) => e.code === "INVALID_MEDIA_ACQUISITION_METHOD"),
        `countryDraftImporter.ts must enforce publication/media/acquisition guards in patch_draft, got ${JSON.stringify(badPatchRes)}`
      );

      return "30 accepted; EC-ZZ-ROOTS has exact 5 mandatory members; all 13 ROOTS pillars preserved; TS patch_draft (1-29 valid, 30/invalid-mode/unsafe-media/override rejected) verified";
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // V11: Emergency rollback restores 2A.3a importer (rejects patch_draft), preserves existing records, and forward reapplication succeeds
  await runTest("V11", "Emergency rollback restores 2A.3a (rejects patch_draft), preserves records & forward reapplication succeeds", async () => {
    const tmpItem = structuredClone(zzDraft30.recommendations[10]);
    tmpItem.key = "ZZ-99";
    const patchPayload = JSON.stringify({
      format: "IDEMO-country-draft-v1",
      countryCode: "ZZ",
      mode: "draft",
      recommendations: [tmpItem],
    });

    // 1. Execute emergency rollback SQL (must restore verified 2A.3a definitions without dropping data)
    await db.exec(fs.readFileSync(PATH_2A3B_ROLLBACK, "utf8"));

    // 2. Verify patch_draft is REJECTED after rollback on BOTH preview and apply RPCs
    const rbPreview = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
      [patchPayload]
    )).rows[0].res;
    assert(
      rbPreview.success === false && rbPreview.error === "INVALID_IMPORT_MODE",
      `Rollback must reject patch_draft in preview with INVALID_IMPORT_MODE, got ${JSON.stringify(rbPreview)}`
    );

    const rbApply = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
      [patchPayload]
    )).rows[0].res;
    assert(
      rbApply.success === false && rbApply.error === "INVALID_IMPORT_MODE",
      `Rollback must reject patch_draft in apply with INVALID_IMPORT_MODE, got ${JSON.stringify(rbApply)}`
    );

    // 3. Verify 2A.3a single_test & full_30 preview still operate cleanly after rollback
    const rbFullPreview = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(zzDraft30)]
    )).rows[0].res;
    assert(
      rbFullPreview.success === true && rbFullPreview.valid === true && rbFullPreview.summary.roots_count === 5,
      `Restored 2A.3a preview must still accept full_30, got ${JSON.stringify(rbFullPreview)}`
    );

    // 4. Verify all existing ZZ and ZY records and signature ROOTS collections remain 100% intact after rollback
    const zzRecCount = (await db.query(`SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZZ'`)).rows[0].c;
    const zyRecCount = (await db.query(`SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZY'`)).rows[0].c;
    const zzRootsCol = (await db.query(`SELECT recommendation_ids FROM public.editorial_collections WHERE id = 'EC-ZZ-ROOTS'`)).rows[0];
    const zyRootsCol = (await db.query(`SELECT recommendation_ids FROM public.editorial_collections WHERE id = 'EC-ZY-ROOTS'`)).rows[0];
    assert(zzRecCount === 30 && zyRecCount === 30, `Existing ZZ/ZY recommendations must remain intact (30/30), got ZZ=${zzRecCount}, ZY=${zyRecCount}`);
    assert(
      zzRootsCol?.recommendation_ids?.length === 5 && zyRootsCol?.recommendation_ids?.length === 5,
      `Existing EC-ZZ-ROOTS & EC-ZY-ROOTS must remain intact (5/5), got ZZ=${zzRootsCol?.recommendation_ids?.length}, ZY=${zyRootsCol?.recommendation_ids?.length}`
    );

    // 5. Re-apply 2A.3b forward SQL and confirm patch_draft succeeds cleanly inside a disposable ROLLBACK transaction
    await db.exec(fs.readFileSync(PATH_2A3B_SQL, "utf8"));

    const reappliedPreview = (await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
      [patchPayload]
    )).rows[0].res;
    assert(
      reappliedPreview.success === true && reappliedPreview.valid === true && reappliedPreview.summary.total === 1,
      `Forward reapplication must restore patch_draft preview, got ${JSON.stringify(reappliedPreview)}`
    );

    await db.exec("BEGIN");
    await db.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: UID_SUPER_ADMIN, role: "authenticated", app_metadata: { role: "super_admin" } })]);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [UID_SUPER_ADMIN]);
    await db.exec("SET LOCAL ROLE authenticated");
    const txRes = await db.query(
      `SELECT public.idemo_apply_country_draft_import_secure('ZZ', $1::jsonb, 'patch_draft') AS res`,
      [patchPayload]
    );
    assert(txRes.rows[0].res.success === true && txRes.rows[0].res.created === 1, `Forward reapplication must restore patch_draft apply, got ${JSON.stringify(txRes.rows[0].res)}`);
    await db.exec("ROLLBACK");
    const residue = (await db.query(`SELECT count(*)::int AS c FROM public.recommendations WHERE source_id = 'ZZ-99'`)).rows[0].c;
    assert(residue === 0, "ROLLBACK left 0 residue");

    for (const rel of patchedSrcFiles) {
      assert(sha256File(path.join(ROOT, rel)) === initialLiveHashes[rel], `Live file ${rel} was modified!`);
    }
    return "Rollback rejected patch_draft (preview & apply), preserved 30 ZZ + 30 ZY + ROOTS collections intact, forward reapplication restored patch_draft (0 tx residue), live src/ untouched";
  });

  await db.close();

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  console.log(`=== SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("FATAL RUNNER ERROR:", err);
  process.exit(1);
});
