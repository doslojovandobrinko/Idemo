/**
 * IDEMO — Automated Country Onboarding Isolated E2E & Screenshot Verification Harness
 * Governance Version: 1.2 (Strictly Isolated — ZERO production DB writes, ZERO real invitations)
 *
 * Tests the active Preview workspace directly against real PostgreSQL 17 (PGlite) with the
 * exact live 2A.3 + Audit UUID Hotfix schema and headless Chromium via CDP.
 *
 * Disposable Spain-equivalent test package:
 *   - 30 recommendations, 15 unique regions, 5 mandatory ROOTS
 *   - Optional additive `serviceAreas` metadata for select regions + humanized defaults for the rest
 *   - One upload in Step 2 populates BOTH Step 2 (Destinations) and Step 3 (Recommendations)
 *   - Zero compulsory manual region entries
 *   - No duplicate regions or recommendations (including re-upload + patch_draft verification)
 *   - Manual region add, inline edit, and linked-data removal protection remain functional
 *   - Invalid records produce actionable per-recommendation blockers with inline correction (zero fabrication)
 *   - Existing countries (RS, ME, HR, HU) remain completely untouched
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";

const ROOT = process.cwd();
const CHROME_BIN = "/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell";
const SCREENSHOT_DIR = path.join(ROOT, "docs/recovery/2a3_auto_onboarding_screenshots");

const SQL_2A2B = fs.readFileSync(
  path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql"),
  "utf8"
);
const SQL_2A3A = fs.readFileSync(
  path.join(ROOT, "supabase/migrations/20261226010000_package_2a3a_country_onboarding_foundation.sql"),
  "utf8"
);
const SQL_2A3B = fs.readFileSync(
  path.join(ROOT, "supabase/migrations/20261226020000_package_2a3b_draft_import_refinement.sql"),
  "utf8"
);
const SQL_2A3D = fs.readFileSync(
  path.join(ROOT, "supabase/migrations/20261226030000_package_2a3d_country_self_service.sql"),
  "utf8"
);
const SQL_HOTFIX = fs.readFileSync(
  path.join(ROOT, "supabase/migrations/20261226040000_package_2a3_audit_resource_uuid_hotfix.sql"),
  "utf8"
);

const UID_SUPER_ADMIN = "11111111-1111-4111-8111-111111111111";

const results = [];
function recordPass(id, detail) {
  results.push({ id, status: "PASS", detail });
  console.log(`[PASS] ${id}: ${detail}`);
}

async function execAsRole(db, { role, uid, appRole }, sql, params = []) {
  await db.exec("BEGIN");
  try {
    const claims = {};
    if (uid) claims.sub = uid;
    if (role) claims.role = role;
    if (appRole) claims.app_metadata = { role: appRole };
    await db.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [uid || ""]);
    if (role === "anon") await db.exec("SET LOCAL ROLE anon");
    else if (role === "authenticated") await db.exec("SET LOCAL ROLE authenticated");
    else if (role === "service_role") await db.exec("SET LOCAL ROLE service_role");
    const res = await db.query(sql, params);
    await db.exec("COMMIT");
    return res;
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

async function bootstrapIsolatedPostgres() {
  const db = new PGlite();
  await db.exec(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
    END $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE SCHEMA IF NOT EXISTS idemo_internal;

    CREATE TABLE auth.users (
      id UUID PRIMARY KEY,
      email TEXT,
      raw_app_meta_data JSONB DEFAULT '{}'::jsonb,
      raw_user_meta_data JSONB DEFAULT '{}'::jsonb,
      email_confirmed_at TIMESTAMPTZ,
      deleted_at TIMESTAMPTZ,
      banned_until TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'anon');
    $$;
    CREATE OR REPLACE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_super_admin(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT EXISTS (
        SELECT 1 FROM auth.users u
        WHERE u.id = p_user_id
          AND u.deleted_at IS NULL
          AND (u.banned_until IS NULL OR u.banned_until <= now())
          AND COALESCE(u.raw_app_meta_data ->> 'role', '') = 'super_admin'
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT idemo_internal.user_is_super_admin(auth.uid());
    $$;

    CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT idemo_internal.user_is_super_admin(auth.uid());
    $$;

    CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT idemo_internal.user_is_super_admin(auth.uid());
    $$;

    CREATE TABLE public.audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_auth_user_id UUID,
      actor_partner_id UUID,
      actor_role VARCHAR(50) NOT NULL,
      action VARCHAR(100) NOT NULL,
      resource_type VARCHAR(100) NOT NULL,
      resource_id UUID NOT NULL,
      result VARCHAR(50) DEFAULT 'success' NOT NULL,
      safe_metadata JSONB DEFAULT '{}'::jsonb NOT NULL,
      created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
    );

    CREATE OR REPLACE FUNCTION public.block_audit_log_mutation()
    RETURNS TRIGGER AS $$
    BEGIN
      RAISE EXCEPTION 'Audit logs are immutable';
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER trg_block_audit_log_mutation
      BEFORE UPDATE OR DELETE ON public.audit_logs
      FOR EACH ROW EXECUTE FUNCTION public.block_audit_log_mutation();

    CREATE TABLE public.countries (
      code VARCHAR(8) PRIMARY KEY,
      slug VARCHAR(64) UNIQUE NOT NULL,
      name_en VARCHAR(120) NOT NULL,
      name_local VARCHAR(120) NOT NULL,
      currency_code VARCHAR(8) NOT NULL DEFAULT 'EUR',
      phone_prefix VARCHAR(16),
      default_locale VARCHAR(16) NOT NULL DEFAULT 'en',
      public_launch_status VARCHAR(24) NOT NULL DEFAULT 'STUDIO_DRAFT',
      allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE,
      config JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
    );

    INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, default_locale, public_launch_status, allow_franchise_direct_publish)
    VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'RSD', '+381', 'en', 'LIVE', TRUE),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'en', 'STUDIO_DRAFT', FALSE),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'EUR', '+385', 'en', 'STUDIO_DRAFT', FALSE),
      ('HU', 'hungary', 'Hungary', 'Magyarország', 'HUF', '+36', 'en', 'STUDIO_DRAFT', FALSE);

    CREATE TABLE public.service_areas (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code TEXT UNIQUE,
      name_en VARCHAR(255) UNIQUE NOT NULL,
      name_sr VARCHAR(255) NOT NULL,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
    );

    INSERT INTO public.service_areas (code, name_en, name_sr, country_code) VALUES
      ('sa-rs-belgrade', 'Belgrade & Danube', 'Beograd i Dunav', 'RS'),
      ('sa-me-kotor', 'Bay of Kotor', 'Boka Kotorska', 'ME'),
      ('sa-hr-istria', 'Istria Coast', 'Istra', 'HR'),
      ('sa-hu-budapest', 'Budapest & Danube Bend', 'Budapest', 'HU');

    CREATE TABLE public.studio_country_access (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON DELETE CASCADE,
      assigned_role VARCHAR(40) NOT NULL,
      can_publish_public BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      granted_by UUID,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
      UNIQUE (auth_user_id, country_code)
    );

    CREATE TABLE public.recommendations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      source_id TEXT UNIQUE NOT NULL,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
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
      practical_info JSONB DEFAULT '{}'::jsonb,
      coordinate_x DOUBLE PRECISION DEFAULT 0,
      coordinate_y DOUBLE PRECISION DEFAULT 0,
      moods TEXT[] DEFAULT ARRAY[]::TEXT[],
      energy INT DEFAULT 5,
      social INT DEFAULT 5,
      luxury INT DEFAULT 5,
      urbanity INT DEFAULT 5,
      nature INT DEFAULT 5,
      weather_dependency INT DEFAULT 5,
      budget_level TEXT DEFAULT 'moderate',
      family_suitability BOOLEAN DEFAULT TRUE,
      accessibility BOOLEAN DEFAULT TRUE,
      premium_level TEXT DEFAULT 'standard',
      is_published BOOLEAN NOT NULL DEFAULT FALSE,
      publication_status VARCHAR(32) DEFAULT 'EDITORIAL_DRAFT',
      editorial_version INT DEFAULT 1,
      metadata JSONB DEFAULT '{}'::jsonb,
      translations JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
    );

    CREATE TABLE public.editorial_pillars (
      code TEXT PRIMARY KEY,
      sort_order INT NOT NULL DEFAULT 0,
      translations JSONB NOT NULL DEFAULT '{}'::jsonb,
      is_active BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE public.editorial_collections (
      id TEXT PRIMARY KEY,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      slug TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      presentation_mode TEXT NOT NULL DEFAULT 'curated_selection',
      sort_order INT NOT NULL DEFAULT 0,
      hero_image TEXT,
      recommendation_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      translations JSONB NOT NULL DEFAULT '{}'::jsonb,
      is_published BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
    );

    CREATE TABLE public.editorial_collection_pillars (
      collection_id TEXT NOT NULL REFERENCES public.editorial_collections(id) ON DELETE CASCADE,
      pillar_code TEXT NOT NULL REFERENCES public.editorial_pillars(code) ON DELETE CASCADE,
      PRIMARY KEY (collection_id, pillar_code)
    );

    CREATE TABLE public.partners (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      country_code VARCHAR(8) DEFAULT 'RS',
      name TEXT,
      status TEXT DEFAULT 'ACTIVE',
      verification_status TEXT DEFAULT 'VERIFIED',
      routing_eligible BOOLEAN DEFAULT FALSE
    );
    CREATE TABLE public.partner_proposals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      partner_id UUID REFERENCES public.partners(id),
      country_code VARCHAR(8) DEFAULT 'RS',
      status TEXT DEFAULT 'PENDING',
      proposal_type TEXT DEFAULT 'NEW_RECOMMENDATION',
      payload JSONB DEFAULT '{}'::jsonb,
      curator_notes TEXT,
      curator_decision TEXT,
      reviewed_by UUID,
      reviewed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE TABLE public.proposal_revision_history (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      proposal_id UUID REFERENCES public.partner_proposals(id),
      actor_id UUID,
      action TEXT,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE TABLE public.recommendation_partner_eligibility (
      recommendation_id UUID,
      partner_id UUID,
      PRIMARY KEY (recommendation_id, partner_id)
    );
    CREATE TABLE public.inquiries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      country_code VARCHAR(8) DEFAULT 'RS',
      recommendation_id UUID,
      status TEXT DEFAULT 'new',
      created_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE TABLE public.inquiry_matches (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      inquiry_id UUID REFERENCES public.inquiries(id),
      partner_id UUID REFERENCES public.partners(id),
      status TEXT DEFAULT 'pending',
      created_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE TABLE public.studio_work_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      country_code VARCHAR(8) DEFAULT 'RS',
      status TEXT DEFAULT 'open',
      created_at TIMESTAMPTZ DEFAULT now()
    );

    INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data, email_confirmed_at)
    VALUES (
      '${UID_SUPER_ADMIN}',
      'creator.superadmin@example.es',
      '{"role":"super_admin","provider":"email"}'::jsonb,
      '{"full_name":"Danilo D."}'::jsonb,
      now()
    );

    INSERT INTO public.recommendations (
      source_id, country_code, service_area_id, title_en, title_sr, category,
      short_description_en, is_published, publication_status
    )
    SELECT 'RS-01', 'RS', id, 'Kalemegdan Fortress', 'Kalemegdan', 'History',
           'Historic fortress above the Danube and Sava confluence.', TRUE, 'PUBLISHED'
    FROM public.service_areas WHERE code = 'sa-rs-belgrade';
  `);

  await db.exec(SQL_2A2B);
  await db.exec(SQL_2A3A);
  await db.exec(SQL_2A3B);
  await db.exec(SQL_2A3D);
  await db.exec(SQL_HOTFIX);

  await db.exec(`
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    GRANT SELECT ON public.countries, public.service_areas, public.recommendations, public.editorial_collections TO anon, authenticated, service_role;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;
  `);

  return db;
}

/**
 * Builds a disposable Spain-equivalent package:
 *   - 30 recommendations across 15 unique regions (2 recommendations per region)
 *   - Exactly 5 mandatory ROOTS
 *   - Additive optional `serviceAreas` metadata supplied for 3 regions (testing override)
 *     while the other 12 regions rely on automatic humanization of exact serviceAreaId codes.
 */
function buildDisposableSpainEquivalentPackage({ withInvalidItem = false } = {}) {
  const regionsSpec = [
    { code: "sa-es-madrid-central", lat: 40.4168, lng: -3.7038, location: "Madrid" },
    { code: "sa-es-catalonia-barcelona", lat: 41.3874, lng: 2.1686, location: "Barcelona" },
    { code: "sa-es-andalusia-seville", lat: 37.3891, lng: -5.9845, location: "Seville" },
    { code: "sa-es-granada-sierra-nevada", lat: 37.1773, lng: -3.5986, location: "Granada" },
    { code: "sa-es-basque-country", lat: 43.3183, lng: -1.9812, location: "San Sebastián" },
    { code: "sa-es-galicia-atlantic", lat: 42.8782, lng: -8.5448, location: "Santiago de Compostela" },
    { code: "sa-es-valencia-coast", lat: 39.4699, lng: -0.3763, location: "Valencia" },
    { code: "sa-es-rioja-wine-valley", lat: 42.4627, lng: -2.4449, location: "Logroño" },
    { code: "sa-es-asturias-picos", lat: 43.3619, lng: -5.8494, location: "Oviedo" },
    { code: "sa-es-castile-toledo", lat: 39.8628, lng: -4.0273, location: "Toledo" },
    { code: "sa-es-cordoba-patios", lat: 37.8882, lng: -4.7794, location: "Córdoba" },
    { code: "sa-es-mallorca-tramuntana", lat: 39.6953, lng: 2.7429, location: "Sóller" },
    { code: "sa-es-costa-brava", lat: 41.9794, lng: 3.1904, location: "Begur" },
    { code: "sa-es-extremadura-caceres", lat: 39.4753, lng: -6.3724, location: "Cáceres" },
    { code: "sa-es-aragon-pyrenees", lat: 42.6561, lng: -0.1099, location: "Ordesa" },
  ];

  const categories = ["History", "Culture", "Nature", "Gastronomy", "Architecture"];
  const recommendations = [];

  for (let i = 0; i < 30; i += 1) {
    const num = String(i + 1).padStart(2, "0");
    const reg = regionsSpec[i % 15];
    const isRoots = i < 5;
    const isBroken = withInvalidItem && i === 17; // ES-18 intentionally invalid for inline correction test

    recommendations.push({
      key: `ES-${num}`,
      mandatoryRoots: isRoots,
      pillar: isRoots ? "ROOTS" : "DISCOVERY",
      category: isBroken ? "" : categories[i % categories.length],
      serviceAreaId: reg.code,
      coordinates: {
        lat: isBroken ? null : Number((reg.lat + (i >= 15 ? 0.015 : 0)).toFixed(4)),
        lng: isBroken ? null : Number((reg.lng + (i >= 15 ? 0.012 : 0)).toFixed(4)),
      },
      recommendedVisitDuration: 120,
      travelOrigin: `${reg.location} Centre`,
      travelTimeMinutes: 15 + (i % 4) * 10,
      estimatedCost: "€15 - €35",
      preferredTransport: "Walking",
      seasonality: "all",
      practicalInfo: {
        opening_hours: "Daily 09:30–19:00",
        admission_fee: "€14 standard entry",
        website: `https://example.org/es-${num}`,
      },
      translations: {
        en: {
          title: isBroken ? "" : `Spain Curated Place ${num} — ${reg.location}`,
          tagline: `Authentic regional experience in ${reg.location}`,
          shortDescription: isBroken
            ? ""
            : `A calm, editorially vetted cultural highlight showcasing the living heritage of ${reg.location}.`,
          longDescription: `Detailed editorial background for Spain Curated Place ${num} in ${reg.location}.`,
          location: reg.location,
          bestTimeToVisit: "Morning light",
          insiderTip: "Arrive shortly after opening for quiet courtyards.",
        },
      },
      humanityConnection: `Local artisans and custodians in ${reg.location}.`,
      sources: ["Regional Heritage Archive"],
      checkedOn: "2026-12-26",
      media: [],
      editorialBrief: "Disposable Spain-equivalent automated onboarding test fixture.",
      reviewWarnings: [],
      coordinateX: Number((((i % 7) - 3) * 1.1).toFixed(1)),
      coordinateY: Number((((i % 5) - 2) * 1.1).toFixed(1)),
      moods: isRoots ? ["heritage", "reflective"] : ["scenic", "cultural"],
      energy: 4 + (i % 4),
      social: 5,
      luxury: 6,
      urbanity: 5,
      nature: 5,
      weatherDependency: 3,
      budgetLevel: "moderate",
      familySuitability: true,
      accessibility: true,
      premiumLevel: "standard",
    });
  }

  return {
    format: "IDEMO-country-draft-v1",
    countryCode: "ES",
    mode: "draft",
    // Optional additive serviceAreas metadata supplied for 3 regions (other 12 auto-humanized)
    serviceAreas: [
      {
        code: "sa-es-madrid-central",
        name_en: "Madrid & Royal Quarter",
        name_local: "Madrid y Barrio Real",
      },
      {
        code: "sa-es-basque-country",
        name_en: "Basque Country Coast",
        name_local: "Euskal Herria",
      },
      {
        code: "sa-es-mallorca-tramuntana",
        name_en: "Mallorca & Serra de Tramuntana",
        name_local: "Mallorca i Tramuntana",
      },
    ],
    recommendations,
  };
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

function startIsolatedBridgeServer(db, distDirRef) {
  const superAdminToken = "isolated-auto-onboarding-superadmin-jwt";
  const superAdminUser = {
    id: UID_SUPER_ADMIN,
    aud: "authenticated",
    role: "authenticated",
    email: "creator.superadmin@example.es",
    app_metadata: { provider: "email", providers: ["email"], role: "super_admin" },
    user_metadata: { full_name: "Danilo D.", name: "Danilo D." },
    created_at: "2026-12-26T00:00:00.000Z",
  };

  const readRawBody = (req) =>
    new Promise((resolve) => {
      let buf = "";
      req.on("data", (chunk) => (buf += chunk));
      req.on("end", () => resolve(buf));
    });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = url.pathname;

    const originHeader = String(req.headers.origin || "");
    if (originHeader) {
      res.setHeader("Access-Control-Allow-Origin", originHeader);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const readJsonBody = async () => {
      const raw = await readRawBody(req);
      try {
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    };

    const authHeader = String(req.headers.authorization || "");
    const isAuthedSuperAdmin = authHeader.includes(superAdminToken);
    const actor = isAuthedSuperAdmin
      ? { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" }
      : { role: "anon", uid: null, appRole: null };

    if (pathname === "/auth/v1/token" && req.method === "POST") {
      const body = await readJsonBody();
      if (String(body.email || "").toLowerCase() === "creator.superadmin@example.es") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            access_token: superAdminToken,
            token_type: "bearer",
            expires_in: 3600,
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            refresh_token: "isolated-refresh-token",
            user: superAdminUser,
          })
        );
        return;
      }
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "invalid_grant" }));
      return;
    }

    if (pathname === "/auth/v1/user" && req.method === "GET") {
      if (!isAuthedSuperAdmin) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: "Unauthorized" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(superAdminUser));
      return;
    }

    if (pathname.startsWith("/rest/v1/rpc/") && req.method === "POST") {
      const fnName = pathname.replace("/rest/v1/rpc/", "").trim();
      const body = await readJsonBody();
      try {
        let sql;
        let params = [];
        if (fnName === "idemo_get_my_studio_country_scope") {
          sql = `SELECT public.idemo_get_my_studio_country_scope() AS res`;
        } else if (fnName === "idemo_upsert_country_draft_setup_secure") {
          sql = `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS res`;
          params = [JSON.stringify(body.p_country || {}), JSON.stringify(body.p_service_areas || [])];
        } else if (fnName === "idemo_list_country_team_members_secure") {
          sql = `SELECT public.idemo_list_country_team_members_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else if (fnName === "idemo_list_country_service_areas_secure") {
          sql = `SELECT public.idemo_list_country_service_areas_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else if (fnName === "idemo_get_country_readiness_summary_secure") {
          sql = `SELECT public.idemo_get_country_readiness_summary_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else if (fnName === "idemo_preview_country_draft_import_secure") {
          sql = `SELECT public.idemo_preview_country_draft_import_secure($1::text, $2::jsonb, $3::text) AS res`;
          params = [body.p_country_code, JSON.stringify(body.p_payload), body.p_import_mode || "full_30"];
        } else if (fnName === "idemo_apply_country_draft_import_secure") {
          sql = `SELECT public.idemo_apply_country_draft_import_secure($1::text, $2::jsonb, $3::text) AS res`;
          params = [body.p_country_code, JSON.stringify(body.p_payload), body.p_import_mode || "full_30"];
        } else {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: `RPC ${fnName} not mapped` }));
          return;
        }
        const qRes = await execAsRole(db, actor, sql, params);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(qRes.rows[0]?.res ?? null));
        return;
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: err?.message || String(err) }));
        return;
      }
    }

    if (pathname === "/rest/v1/recommendations" && req.method === "GET") {
      const countryEq = url.searchParams.get("country_code");
      const publishedEq = url.searchParams.get("is_published");
      const clauses = [];
      const params = [];
      if (countryEq && countryEq.startsWith("eq.")) {
        params.push(countryEq.slice(3));
        clauses.push(`r.country_code = $${params.length}`);
      }
      if (publishedEq === "eq.true") clauses.push(`r.is_published = TRUE`);
      else if (publishedEq === "eq.false") clauses.push(`r.is_published = FALSE`);
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
      const qRes = await execAsRole(
        db,
        actor,
        `SELECT r.*, COALESCE(sa.code, r.service_area_id::text) AS service_area_id
         FROM public.recommendations r
         LEFT JOIN public.service_areas sa ON sa.id = r.service_area_id
         ${whereSql}
         ORDER BY r.source_id ASC`,
        params
      );
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(qRes.rows));
      return;
    }

    if (pathname.startsWith("/rest/v1/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end("[]");
      return;
    }

    const distDir = distDirRef.current;
    if (!distDir) {
      res.writeHead(503);
      res.end("Building...");
      return;
    }
    let relPath = pathname === "/" ? "studio-auto-onboarding-e2e.html" : pathname.replace(/^\/+/, "");
    let fullPath = path.join(distDir, relPath);
    if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      const publicPath = path.join(ROOT, "public", relPath);
      if (fs.existsSync(publicPath) && !fs.statSync(publicPath).isDirectory()) {
        fullPath = publicPath;
      } else {
        fullPath = path.join(distDir, "studio-auto-onboarding-e2e.html");
      }
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(fullPath).pipe(res);
  });

  return { server };
}

class SimpleCDP {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageErrors = [];
    ws.addEventListener("message", (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        this.pageErrors.push(msg.params?.exceptionDetails?.text || JSON.stringify(msg.params));
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") {
        this.consoleErrors.push(
          (msg.params.args || []).map((a) => a.value ?? a.description ?? "").join(" ")
        );
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Browser eval error: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }

  async waitFor(predicateJs, timeoutMs = 15000, label = "condition") {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(predicateJs);
      if (ok) return ok;
      await new Promise((r) => setTimeout(r, 120));
    }
    throw new Error(`Timed out waiting for ${label} (${timeoutMs}ms)`);
  }

  async setInputValue(selector, value) {
    await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error("Missing element: " + ${JSON.stringify(selector)});
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
  }

  async click(selector) {
    await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error("Missing clickable element: " + ${JSON.stringify(selector)});
      el.scrollIntoView({ block: "center", behavior: "instant" });
      el.click();
    })()`);
  }

  async uploadFile(selector, filePath) {
    const { root } = await this.send("DOM.getDocument", { depth: -1 });
    const { nodeId } = await this.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector,
    });
    assert(nodeId && nodeId > 0, `Could not locate file input ${selector}`);
    await this.send("DOM.setFileInputFiles", {
      nodeId,
      files: [filePath],
    });
  }

  async setViewport(width, height, mobile = false) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 2,
      mobile,
    });
    await new Promise((r) => setTimeout(r, 300));
  }

  async screenshot(outPath, { scrollY } = {}) {
    if (typeof scrollY === "number") {
      await this.eval(`(() => {
        const main = document.querySelector('main');
        if (main) main.scrollTop = ${scrollY};
      })()`);
      await new Promise((r) => setTimeout(r, 200));
    }
    await new Promise((r) => setTimeout(r, 250));
    const { data } = await this.send("Page.captureScreenshot", {
      format: "png",
      fromSurface: true,
    });
    fs.writeFileSync(outPath, Buffer.from(data, "base64"));
  }
}

async function launchChromeCDP(userDataDir) {
  const proc = spawn(
    CHROME_BIN,
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--remote-debugging-port=0",
      "--window-size=1440,1040",
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  const wsBrowserUrl = await new Promise((resolve, reject) => {
    let stderrBuf = "";
    const timer = setTimeout(() => reject(new Error(`Chrome startup timeout: ${stderrBuf}`)), 15000);
    proc.stderr.on("data", (chunk) => {
      stderrBuf += chunk.toString("utf8");
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}): ${stderrBuf}`));
    });
  });

  const baseHttp = wsBrowserUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
  const targets = await (await fetch(`${baseHttp}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  assert(pageTarget && pageTarget.webSocketDebuggerUrl, "No CDP page target found");

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  const cdp = new SimpleCDP(ws);
  await cdp.send("Page.enable");
  await cdp.send("DOM.enable");
  await cdp.send("Runtime.enable");
  return { proc, ws, cdp };
}

function buildDisposableStudioFromActiveWorkspace(tmpDir, bridgeBaseUrl) {
  fs.cpSync(path.join(ROOT, "src"), path.join(tmpDir, "src"), { recursive: true });
  fs.cpSync(path.join(ROOT, "public"), path.join(tmpDir, "public"), { recursive: true });
  for (const f of ["package.json", "tsconfig.json", "vite.config.ts", "index.html"]) {
    const srcF = path.join(ROOT, f);
    if (fs.existsSync(srcF)) fs.copyFileSync(srcF, path.join(tmpDir, f));
  }
  fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(tmpDir, "node_modules"));

  const entryHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>IDEMO Studio — Automated Country Onboarding Verification</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;0,700;0,800;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
  </head>
  <body class="bg-[#FAF9F5] text-[#2D3025]">
    <div id="root"></div>
    <script type="module" src="/src/studioAutoOnboardingEntry.tsx"></script>
  </body>
</html>`;
  fs.writeFileSync(path.join(tmpDir, "studio-auto-onboarding-e2e.html"), entryHtml, "utf8");

  const entryTsx = `import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { StudioAuthShell } from './components/studio/StudioAuthShell';
import { StudioLayout } from './components/studio/StudioLayout';
import type { StudioUserSession } from './components/studio/types';

function IsolatedStudioApp() {
  const [session, setSession] = useState<StudioUserSession | null>(null);
  if (!session) {
    return <StudioAuthShell onLoginSuccess={setSession} onCancel={() => {}} />;
  }
  return <StudioLayout session={session} onLogout={() => setSession(null)} onReturnToApp={() => {}} />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <IsolatedStudioApp />
  </React.StrictMode>
);
`;
  fs.writeFileSync(path.join(tmpDir, "src/studioAutoOnboardingEntry.tsx"), entryTsx, "utf8");

  const viteCfg = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(${JSON.stringify(bridgeBaseUrl)}),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('isolated-auto-onboarding-anon-key'),
  },
  build: {
    outDir: 'dist-auto',
    emptyOutDir: true,
    rollupOptions: {
      input: 'studio-auto-onboarding-e2e.html',
    },
  },
});
`;
  fs.writeFileSync(path.join(tmpDir, "vite.auto.config.mjs"), viteCfg, "utf8");

  execFileSync(
    path.join(ROOT, "node_modules/.bin/vite"),
    ["build", "--config", "vite.auto.config.mjs"],
    { cwd: tmpDir, stdio: "pipe" }
  );

  return path.join(tmpDir, "dist-auto");
}

async function run() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-auto-onboarding-e2e-"));
  const chromeProfileDir = path.join(tmpDir, "chrome-profile");
  fs.mkdirSync(chromeProfileDir, { recursive: true });

  // Fixtures
  const wrongCountryPkg = {
    ...buildDisposableSpainEquivalentPackage(),
    countryCode: "IT",
  };
  const spainWithInvalidItemPkg = buildDisposableSpainEquivalentPackage({ withInvalidItem: true });
  const spainPatchDraftPkg = {
    format: "IDEMO-country-draft-v1",
    countryCode: "ES",
    mode: "draft",
    recommendations: [
      {
        ...buildDisposableSpainEquivalentPackage().recommendations[5],
        translations: {
          en: {
            ...buildDisposableSpainEquivalentPackage().recommendations[5].translations.en,
            title: "Spain Curated Place 06 — Galicia Patched Title",
          },
        },
      },
    ],
  };

  const wrongCountryPath = path.join(tmpDir, "wrong_country_IT.json");
  const spainPackagePath = path.join(tmpDir, "spain_30_places_15_regions_5_roots.json");
  const spainPatchPath = path.join(tmpDir, "spain_patch_draft_1_item.json");

  fs.writeFileSync(wrongCountryPath, JSON.stringify(wrongCountryPkg, null, 2));
  fs.writeFileSync(spainPackagePath, JSON.stringify(spainWithInvalidItemPkg, null, 2));
  fs.writeFileSync(spainPatchPath, JSON.stringify(spainPatchDraftPkg, null, 2));

  let db;
  let server;
  let chromeProc;
  let chromeWs;

  try {
    console.log("1. Bootstrapping isolated Postgres 17 (PGlite) with exact 2A.3 + Audit UUID Hotfix schema...");
    db = await bootstrapIsolatedPostgres();

    const baselineExisting = await db.query(
      `SELECT code, name_en, public_launch_status FROM public.countries WHERE code IN ('RS','ME','HR','HU') ORDER BY code`
    );
    assert.equal(baselineExisting.rows.length, 4, "Expected 4 existing baseline countries (RS, ME, HR, HU)");
    const baselineExistingSnapshot = JSON.stringify(baselineExisting.rows);

    const distDirRef = { current: null };
    const bridge = startIsolatedBridgeServer(db, distDirRef);
    server = bridge.server;
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    console.log(`2. Compiling active Preview workspace Studio bundle for ${baseUrl}...`);
    distDirRef.current = buildDisposableStudioFromActiveWorkspace(tmpDir, baseUrl);
    recordPass("T1_ISOLATED_BUILD", "Active Preview workspace compiled cleanly against isolated PGlite bridge.");

    console.log("3. Launching headless Chromium CDP (1440x1040)...");
    const chrome = await launchChromeCDP(chromeProfileDir);
    chromeProc = chrome.proc;
    chromeWs = chrome.ws;
    const cdp = chrome.cdp;

    await cdp.setViewport(1440, 1040, false);
    await cdp.send("Page.navigate", { url: baseUrl });

    // Sign in as Super Admin
    await cdp.waitFor(`Boolean(document.querySelector('input[autocomplete="email"]'))`, 20000, "Studio login");
    await cdp.setInputValue('input[autocomplete="email"]', "creator.superadmin@example.es");
    await cdp.setInputValue('input[type="password"]', "isolated-test-pass");
    await cdp.click('button[type="submit"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-dashboard-workspace"]'))`, 20000, "Studio Dashboard");

    // Open Add Country Wizard -> Spain (ES) is default preset on Step 1
    await cdp.click('[data-testid="dashboard-add-country-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-add-country-wizard"]'))`, 10000, "Add Country Wizard");
    const step1CountryCode = await cdp.eval(`document.querySelector('[data-testid="wizard-country-code-input"]')?.value`);
    assert.equal(step1CountryCode, "ES", "Expected Spain (ES) selected on Step 1");

    // Continue to Step 2 — Destinations
    await cdp.click('[data-testid="wizard-continue-destinations-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-upload-package-btn"]'))`, 10000, "Step 2 Upload Country Package CTA");

    // Verify cross-country mismatch is rejected cleanly on Step 2
    await cdp.uploadFile('[data-testid="wizard-step2-package-input"]', wrongCountryPath);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-package-error"]'))`, 8000, "Cross-country error");
    const mismatchMsg = await cdp.eval(`document.querySelector('[data-testid="wizard-step2-package-error"]').innerText`);
    assert(mismatchMsg.includes("IT") && mismatchMsg.includes("ES"), `Expected IT vs ES mismatch message, got: ${mismatchMsg}`);
    recordPass("T2_COUNTRY_ISOLATION_STEP2", "Step 2 Upload country package rejected foreign country file (IT inside ES workspace).");

    // Upload the disposable Spain-equivalent package (30 places, 15 regions, 5 ROOTS, with ES-18 intentionally invalid)
    await cdp.uploadFile('[data-testid="wizard-step2-package-input"]', spainPackagePath);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-package-preview"]'))`, 10000, "Step 2 Visual Package Preview");

    const previewStats = await cdp.eval(`(() => {
      const rows = document.querySelectorAll('[data-testid^="wizard-preview-region-row-"]');
      const madridName = document.querySelector('[data-testid="preview-region-name-sa-es-madrid-central"]')?.value;
      const madridLocal = document.querySelector('[data-testid="preview-region-local-sa-es-madrid-central"]')?.value;
      const costaBravaName = document.querySelector('[data-testid="preview-region-name-sa-es-costa-brava"]')?.value;
      const guideText = document.querySelector('[data-testid="studio-admin-guide-panel"]')?.innerText || '';
      return {
        regionCount: rows.length,
        madridName,
        madridLocal,
        costaBravaName,
        guideMentionsUpload: guideText.includes('Upload country package') || guideText.includes('Upload your country package'),
      };
    })()`);

    assert.equal(previewStats.regionCount, 15, `Expected 15 extracted regions, got ${previewStats.regionCount}`);
    assert.equal(previewStats.madridName, "Madrid & Royal Quarter", "Additive serviceAreas name_en must be applied");
    assert.equal(previewStats.madridLocal, "Madrid y Barrio Real", "Additive serviceAreas name_local must be applied");
    assert.equal(previewStats.costaBravaName, "Costa Brava", "Humanized region name expected for sa-es-costa-brava");
    assert(previewStats.guideMentionsUpload, "Admin Guide Step 2 chapter must reflect automated Upload country package workflow");

    // Edit one preview region name inline before saving (zero compulsory manual entry, optional edit verified)
    await cdp.setInputValue('[data-testid="preview-region-name-sa-es-costa-brava"]', "Costa Brava & Empordà");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "01_step2_package_visual_preview_15_regions.png"), { scrollY: 160 });
    recordPass(
      "T3_STEP2_EXTRACT_15_REGIONS_PREVIEW",
      "Extracted all 15 unique regions (3 additive serviceAreas + 12 humanized), preserved exact codes, displayed per-region counts & visual preview."
    );

    // Apply extracted regions (no compulsory manual region entries)
    await cdp.click('[data-testid="wizard-step2-apply-package-btn"]');
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 15`, 8000, "15 configured regions");

    // Verify duplicate prevention on re-uploading same package (re-upload -> all 15 matched as Existing, total stays 15)
    await cdp.uploadFile('[data-testid="wizard-step2-package-input"]', spainPackagePath);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-package-preview"]'))`, 8000, "Re-upload preview");
    const reuploadText = await cdp.eval(`document.querySelector('[data-testid="wizard-step2-package-preview"]').innerText`);
    assert(reuploadText.includes("Matched 15 existing regions"), `Expected 15 matched existing regions, got: ${reuploadText.slice(0, 260)}`);
    // Restore our edited Costa Brava label before re-applying so we test non-duplication
    await cdp.setInputValue('[data-testid="preview-region-name-sa-es-costa-brava"]', "Costa Brava & Empordà");
    await cdp.click('[data-testid="wizard-step2-apply-package-btn"]');
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 15`, 8000, "Still 15 regions after re-upload");

    // Verify linked-data protection on Remove button + manual Add/Edit/Remove secondary controls
    const step2ControlsCheck = await cdp.eval(`(() => {
      const madridRemoveDisabled = document.querySelector('[data-testid="wizard-area-remove-sa-es-madrid-central"]')?.disabled;
      const madridCountText = document.querySelector('[data-testid="wizard-area-rec-count-sa-es-madrid-central"]')?.textContent?.trim();
      return { madridRemoveDisabled, madridCountText };
    })()`);
    assert.equal(step2ControlsCheck.madridRemoveDisabled, true, "Linked region remove button must be disabled/protected");
    assert.equal(step2ControlsCheck.madridCountText, "2 places", "Expected '2 places' badge on Madrid region");

    // Manual secondary Add region -> Edit inline -> Remove unlinked extra region
    await cdp.setInputValue('[data-testid="wizard-area-name-input"]', "Canary Islands Bonus");
    await cdp.setInputValue('[data-testid="wizard-area-local-input"]', "Islas Canarias");
    await cdp.click('[data-testid="wizard-add-area-btn"]');
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 16`, 5000, "16th manual region added");

    await cdp.click('[data-testid="wizard-area-edit-sa-es-canary-islands-bonus"]');
    await cdp.setInputValue('[data-testid="wizard-area-edit-name-sa-es-canary-islands-bonus"]', "Canary Islands");
    await cdp.click('[data-testid="wizard-area-edit-save-sa-es-canary-islands-bonus"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-area-row-sa-es-canary-islands-bonus"]')?.innerText.includes('Canary Islands')`, 5000, "Inline edited region saved");

    // Unlinked manual region CAN be removed
    await cdp.click('[data-testid="wizard-area-remove-sa-es-canary-islands-bonus"]');
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 15`, 5000, "Unlinked manual region removed cleanly");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "02_step2_configured_regions_protected.png"), { scrollY: 120 });
    recordPass(
      "T4_STEP2_DUPLICATE_PREVENTION_AND_MANUAL_CONTROLS",
      "Verified zero duplicate regions on re-upload, linked-data protection on Remove, and secondary manual Add / inline Edit / Remove."
    );

    // Continue to Step 3 — saves all 15 regions to Postgres and automatically reuses package without second upload
    await cdp.click('[data-testid="wizard-continue-recommendations-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step3-reused-package-banner"]'))`, 12000, "Step 3 automatic reuse banner");
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-validation-errors"]'))`, 12000, "Step 3 auto-validated per-item blockers");

    const dbAreasAfterStep2 = await db.query(
      `SELECT code, name_en, name_sr FROM public.service_areas WHERE country_code = 'ES' ORDER BY code`
    );
    assert.equal(dbAreasAfterStep2.rows.length, 15, `Expected 15 ES service areas persisted in Postgres, got ${dbAreasAfterStep2.rows.length}`);
    const costaRow = dbAreasAfterStep2.rows.find((r) => r.code === "sa-es-costa-brava");
    assert.equal(costaRow?.name_en, "Costa Brava & Empordà", "Edited region name must persist with exact original serviceAreaId code");

    // Inspect actionable per-item blocker for ES-18 and open inline editor (verify zero fabrication: missing fields are blank!)
    await cdp.click('[data-testid="wizard-inline-fix-btn-ES-18"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-inline-fix-form-ES-18"]'))`, 8000, "Inline fix form for ES-18");

    const inlineBeforeFix = await cdp.eval(`({
      title: document.querySelector('[data-testid="inline-fix-title"]')?.value,
      shortDesc: document.querySelector('[data-testid="inline-fix-short-desc"]')?.value,
      category: document.querySelector('[data-testid="inline-fix-category"]')?.value,
      lat: document.querySelector('[data-testid="inline-fix-lat"]')?.value,
      lng: document.querySelector('[data-testid="inline-fix-lng"]')?.value,
      sa: document.querySelector('[data-testid="inline-fix-service-area"]')?.value,
    })`);
    assert.equal(inlineBeforeFix.title, "", "Title must remain blank — never fabricated");
    assert.equal(inlineBeforeFix.shortDesc, "", "Short description must remain blank — never fabricated");
    assert.equal(inlineBeforeFix.lat, "", "Latitude must remain blank — never fabricated");
    assert.equal(inlineBeforeFix.lng, "", "Longitude must remain blank — never fabricated");
    assert.equal(inlineBeforeFix.sa, "sa-es-andalusia-seville", "Existing valid serviceAreaId preserved");

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "03_step3_auto_reused_and_inline_blocker_editor.png"), { scrollY: 320 });

    // Enter verified values inline for ES-18 and re-validate cleanly
    await cdp.setInputValue('[data-testid="inline-fix-title"]', "Spain Curated Place 18 — Seville");
    await cdp.setInputValue('[data-testid="inline-fix-category"]', "History");
    await cdp.setInputValue('[data-testid="inline-fix-short-desc"]', "A calm, editorially vetted cultural highlight showcasing the living heritage of Seville.");
    await cdp.setInputValue('[data-testid="inline-fix-lat"]', "37.4041");
    await cdp.setInputValue('[data-testid="inline-fix-lng"]', "-5.9725");
    await cdp.click('[data-testid="wizard-inline-fix-save-ES-18"]');

    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-preview-ready-card"]'))`, 12000, "Preview passed after inline fix");
    recordPass(
      "T5_STEP3_AUTO_REUSE_AND_INLINE_CORRECTION",
      "Step 3 reused Step 2 package with zero second upload, surfaced per-item blockers for ES-18 with blank unfabricated fields, and passed authoritative server validation immediately after inline fix."
    );

    // Explicit Super Admin confirmation -> Import 30 recommendations (5 mandatory ROOTS)
    const dbRecsBeforeConfirm = await db.query(`SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ES'`);
    assert.equal(dbRecsBeforeConfirm.rows[0].cnt, 0, "Zero recommendations may be written before explicit Super Admin confirmation");

    await cdp.click('[data-testid="wizard-confirm-import-checkbox"]');
    await cdp.click('[data-testid="wizard-confirm-import-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-import-receipt"]'))`, 15000, "Import receipt");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "04_step3_validated_and_imported_30_places.png"), { scrollY: 380 });

    // Verify patch_draft mode still works cleanly without creating duplicates
    await cdp.setInputValue('[data-testid="wizard-import-mode-select"]', "patch_draft");
    await cdp.uploadFile('[data-testid="wizard-draft-file-input"]', spainPatchPath);
    await cdp.waitFor(`document.body.innerText.includes('spain_patch_draft_1_item.json')`, 8000, "patch_draft file loaded");
    await cdp.click('[data-testid="wizard-validate-preview-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-preview-ready-card"]'))`, 10000, "patch_draft preview valid");
    await cdp.click('[data-testid="wizard-confirm-import-checkbox"]');
    await cdp.click('[data-testid="wizard-confirm-import-btn"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-import-receipt"]')?.innerText.includes('0 new · 1 updated')`, 12000, "patch_draft updated 1 existing draft without duplicating");

    const dbRecStats = await db.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE is_published = FALSE)::int AS drafts,
        COUNT(*) FILTER (WHERE LOWER(COALESCE(metadata ->> 'mandatoryRoots', 'false')) = 'true')::int AS roots,
        COUNT(DISTINCT service_area_id)::int AS distinct_areas
      FROM public.recommendations
      WHERE country_code = 'ES'
    `);
    assert.equal(dbRecStats.rows[0].total, 30, "Expected exactly 30 ES recommendations (no duplicates after patch_draft)");
    assert.equal(dbRecStats.rows[0].drafts, 30, "All 30 ES recommendations must remain private drafts");
    assert.equal(dbRecStats.rows[0].roots, 5, "Expected exactly 5 mandatory ROOTS");
    assert.equal(dbRecStats.rows[0].distinct_areas, 15, "All 15 service areas linked cleanly across the 30 recommendations");

    recordPass(
      "T6_IMPORT_30_AND_PATCH_DRAFT_NO_DUPLICATES",
      "Imported 30 private drafts (5 ROOTS across 15 regions) and verified patch_draft updated 1 record (0 new · 1 updated) with zero duplicates."
    );

    // Step 4 (Team & access — skip adding team, verify it does not block private draft preparation) -> Step 5 -> Step 6
    await cdp.click('[data-testid="wizard-continue-team-btn"]');
    await cdp.waitFor(`document.body.innerText.includes('Team provisioning stays separate')`, 8000, "Step 4 separate team notice");
    await cdp.click('[data-testid="wizard-continue-preview-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-draft-preview-grid"]'))`, 12000, "Step 5 visitor draft preview grid");
    await cdp.click('[data-testid="wizard-continue-readiness-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-readiness-card"]'))`, 12000, "Step 6 readiness summary");
    await cdp.waitFor(`document.querySelector('[data-testid="readiness-recs-count"]')?.textContent?.trim() === '30 / 30'`, 10000, "Readiness 30/30");

    const readinessText = await cdp.eval(`document.querySelector('[data-testid="wizard-readiness-card"]').innerText`);
    assert(readinessText.includes("15 saved"), `Expected 15 saved regions in Step 6 readiness, got: ${readinessText}`);
    assert(readinessText.includes("5 of 5 mandatory Roots") && readinessText.includes("verified"), `Expected verified 5/5 ROOTS in readiness, got: ${readinessText}`);
    assert(readinessText.includes("30 photos awaiting human approval"), "Human media approval requirement must be preserved");
    assert(readinessText.includes("0 active"), "Skipping Step 4 team must not block Step 6 readiness");

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "05_step6_readiness_15_regions_30_places_verified.png"), { scrollY: 0 });
    recordPass(
      "T7_STEP4_OPTIONAL_AND_STEP6_VERIFIED_READINESS",
      "Team step skipped without blocking private draft preparation; Step 6 confirmed 15 regions, 30/30 drafts, 5/5 verified ROOTS, and 30 photos awaiting human approval."
    );

    // Verify existing countries (RS, ME, HR, HU) remain completely untouched & ES invisible to anon
    const afterExisting = await db.query(
      `SELECT code, name_en, public_launch_status FROM public.countries WHERE code IN ('RS','ME','HR','HU') ORDER BY code`
    );
    assert.equal(JSON.stringify(afterExisting.rows), baselineExistingSnapshot, "Existing countries RS/ME/HR/HU must remain completely untouched");

    const anonEsRecs = await execAsRole(
      db,
      { role: "anon" },
      `SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ES' AND is_published = TRUE`
    );
    assert.equal(anonEsRecs.rows[0].cnt, 0, "Public/anon must see 0 ES recommendations");
    assert.equal(cdp.pageErrors.length, 0, `Unexpected browser runtime exceptions: ${cdp.pageErrors.join("; ")}`);

    recordPass(
      "T8_EXISTING_COUNTRIES_AND_ISOLATION_INTACT",
      "Confirmed RS, ME, HR, HU completely unaffected, ES remains private draft (0 published), and 0 browser runtime errors."
    );

    console.log("\n=== AUTOMATED COUNTRY ONBOARDING VERIFICATION SUMMARY ===");
    for (const r of results) {
      console.log(`  [${r.status}] ${r.id} — ${r.detail}`);
    }
    console.log(`TOTAL PASSED: ${results.length}/${results.length}`);
  } finally {
    if (chromeWs) {
      try {
        chromeWs.close();
      } catch {}
    }
    if (chromeProc) {
      try {
        chromeProc.kill("SIGKILL");
      } catch {}
    }
    if (server) {
      try {
        server.close();
      } catch {}
    }
    if (db) {
      try {
        await db.close();
      } catch {}
    }
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}

run().catch((err) => {
  console.error("\n[FAIL]", err);
  process.exit(1);
});
