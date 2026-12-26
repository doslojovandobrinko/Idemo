/**
 * IDEMO — Package 2A.3 Final Studio Integration Isolated E2E Verification & Screenshot Harness
 * Governance Version: 1.2 (Strictly Isolated — ZERO live src/ / supabase/ / public/ edits)
 *
 * Boots:
 *   1. Real PostgreSQL 17 (@electric-sql/pglite) with verified 2A.2b + 2A.3a + 2A.3b SQL.
 *   2. Local PostgREST + GoTrue HTTP bridge executing real SQL under authenticated Super Admin JWT.
 *   3. Disposable /tmp patched copy of the real IDEMO Studio React UI (2A.3a + 2A.3c patches).
 *   4. Real Chromium (/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell) via CDP.
 *
 * Demonstrates and verifies all 6 operational workflow requirements through the actual Studio UI
 * using synthetic ZZ data and saves operational workflow screenshots under:
 *   docs/recovery/2a3c/screenshots/
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";

const ROOT = process.cwd();
const CHROME_BIN = "/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell";
const SCREENSHOT_DIR = path.join(ROOT, "docs/recovery/2a3c/screenshots");

const PATH_2A2B_FORWARD = path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql");
const PATH_2A3A_FORWARD = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_forward.sql");
const PATH_2A3B_SQL = path.join(ROOT, "docs/recovery/2a3b/package_2a3b_draft_import_refinement.sql");
const PATH_2A3A_PATCH = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_frontend.patch");
const PATH_2A3C_PATCH = path.join(ROOT, "docs/recovery/2a3c/package_2a3c_studio_integration.patch");
const PATH_ZZ_FULL_CFG = path.join(ROOT, "docs/recovery/2a3b/fixtures/zz_full_country_config.json");
const PATH_ZZ_FULL_30 = path.join(ROOT, "docs/recovery/2a3b/fixtures/zz_full_30_draft_v1.json");
const PATH_ZZ_TEAM_CFG = path.join(ROOT, "docs/recovery/2a3a/fixtures/zz_studio_team_config.json");

const UID_SUPER_ADMIN = "11111111-1111-4111-8111-111111111111";
const ZZ_TEAM_UIDS = {
  editorial_lead: "55555555-5555-4555-8555-555555555501",
  curator: "55555555-5555-4555-8555-555555555502",
  partner_manager: "55555555-5555-4555-8555-555555555503",
  translator: "55555555-5555-4555-8555-555555555504",
  release_manager: "55555555-5555-4555-8555-555555555505",
};

const results = [];
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}
function sha256File(p) {
  return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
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
    CREATE SCHEMA IF NOT EXISTS auth;
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
    END $$;

    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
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
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'STUDIO_DRAFT'),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'EUR', '+385', 'STUDIO_DRAFT'),
      ('HU', 'hungary', 'Hungary', 'Magyarország', 'HUF', '+36', 'STUDIO_DRAFT');

    INSERT INTO public.service_areas (code, name_en, name_sr, country_code) VALUES
      ('sa-rs-belgrade', 'Belgrade & Surroundings', 'Beograd i okolina', 'RS');

    INSERT INTO public.editorial_pillars (code, sort_order, translations, is_active)
    VALUES ('roots', 10, '{"en":{"label":"ROOTS"}}'::jsonb, TRUE)
    ON CONFLICT (code) DO NOTHING;

    GRANT SELECT ON public.countries, public.service_areas, public.recommendations, public.editorial_collections, public.editorial_pillars, public.editorial_collection_pillars TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_country_access, public.recommendations, public.editorial_collections, public.editorial_pillars, public.editorial_collection_pillars, public.audit_logs, public.partners, public.partner_profile_content, public.partner_proposals, public.proposal_revision_history, public.editorial_work_items TO authenticated, service_role;

    ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.editorial_pillars ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.studio_country_access ENABLE ROW LEVEL SECURITY;
  `);

  // Apply verified 2A.2b + 2A.3a + 2A.3b SQL migrations
  await db.exec(fs.readFileSync(PATH_2A2B_FORWARD, "utf8"));
  await db.exec(fs.readFileSync(PATH_2A3A_FORWARD, "utf8"));
  await db.exec(fs.readFileSync(PATH_2A3B_SQL, "utf8"));

  // Seed Super Admin & 5 synthetic ZZ invited auth users
  const zzTeamCfg = JSON.parse(fs.readFileSync(PATH_ZZ_TEAM_CFG, "utf8"));
  await db.query(
    `INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
     VALUES ($1, 'creator.superadmin@example.zz', '{"role":"super_admin"}'::jsonb, '{"full_name":"Creator Super Admin"}'::jsonb)`,
    [UID_SUPER_ADMIN]
  );
  for (const m of zzTeamCfg.members) {
    const uid = ZZ_TEAM_UIDS[m.assignedRole];
    await db.query(
      `INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
       VALUES ($1, $2, '{}'::jsonb, $3::jsonb)`,
      [uid, m.email.toLowerCase(), JSON.stringify({ full_name: m.displayName || m.email })]
    );
  }

  // Seed ZZ country & its 4 service areas from verified zz_full_country_config.json
  const zzCfg = JSON.parse(fs.readFileSync(PATH_ZZ_FULL_CFG, "utf8"));
  const zzConfigWithAreas = { ...zzCfg.config, serviceAreas: zzCfg.serviceAreas };
  await db.query(
    `INSERT INTO public.countries (
       code, slug, name_en, name_local, currency_code, phone_prefix, default_locale,
       public_launch_status, allow_franchise_direct_publish, is_test_country, config
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)`,
    [
      zzCfg.code,
      zzCfg.slug,
      zzCfg.name_en,
      zzCfg.name_local,
      zzCfg.currency_code,
      zzCfg.phone_prefix,
      zzCfg.default_locale,
      zzCfg.public_launch_status,
      zzCfg.allow_franchise_direct_publish,
      zzCfg.is_test_country,
      JSON.stringify(zzConfigWithAreas),
    ]
  );
  for (const sa of zzCfg.serviceAreas) {
    await db.query(
      `INSERT INTO public.service_areas (code, name_en, name_sr, country_code) VALUES ($1, $2, $3, $4)`,
      [sa.code, sa.name_en, sa.name_sr, zzCfg.code]
    );
  }

  return db;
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

function startIsolatedBridgeAndStaticServer(db, distDirRef) {
  const superAdminToken = "isolated-2a3c-superadmin-jwt";
  const superAdminUser = {
    id: UID_SUPER_ADMIN,
    aud: "authenticated",
    role: "authenticated",
    email: "creator.superadmin@example.zz",
    app_metadata: { provider: "email", providers: ["email"], role: "super_admin" },
    user_metadata: { full_name: "Creator Super Admin", name: "Creator Super Admin" },
    created_at: "2026-12-25T00:00:00.000Z",
  };
  const rpcCallsLog = [];
  const restCallsLog = [];

  const readJsonBody = (req) =>
    new Promise((resolve) => {
      let buf = "";
      req.on("data", (chunk) => (buf += chunk));
      req.on("end", () => {
        try {
          resolve(buf ? JSON.parse(buf) : {});
        } catch {
          resolve({});
        }
      });
    });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = url.pathname;

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const authHeader = String(req.headers.authorization || "");
    const isAuthedSuperAdmin = authHeader.includes(superAdminToken);
    const actor = isAuthedSuperAdmin
      ? { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" }
      : { role: "anon", uid: null, appRole: null };

    // --- Isolated GoTrue Auth Endpoints ---
    if (pathname === "/auth/v1/token" && req.method === "POST") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").toLowerCase();
      if (email === "creator.superadmin@example.zz") {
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
      res.end(JSON.stringify({ error: "invalid_grant", error_description: "Invalid synthetic credentials" }));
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

    if (pathname === "/auth/v1/logout") {
      res.writeHead(204);
      res.end();
      return;
    }

    // --- Isolated PostgREST RPC Endpoints -> Real PostgreSQL 17 PGlite ---
    if (pathname.startsWith("/rest/v1/rpc/") && req.method === "POST") {
      const fnName = pathname.replace("/rest/v1/rpc/", "").trim();
      const body = await readJsonBody(req);
      rpcCallsLog.push({ fnName, actorRole: actor.appRole || actor.role, paramsKeys: Object.keys(body) });

      try {
        let sql;
        let params = [];
        if (fnName === "idemo_get_my_studio_country_scope") {
          sql = `SELECT public.idemo_get_my_studio_country_scope() AS res`;
        } else if (fnName === "idemo_preview_country_draft_import_secure") {
          sql = `SELECT public.idemo_preview_country_draft_import_secure($1::text, $2::jsonb, $3::text) AS res`;
          params = [body.p_country_code, JSON.stringify(body.p_payload), body.p_import_mode || "single_test"];
        } else if (fnName === "idemo_apply_country_draft_import_secure") {
          sql = `SELECT public.idemo_apply_country_draft_import_secure($1::text, $2::jsonb, $3::text) AS res`;
          params = [body.p_country_code, JSON.stringify(body.p_payload), body.p_import_mode || "single_test"];
        } else if (fnName === "idemo_preview_country_team_provisioning_secure") {
          sql = `SELECT public.idemo_preview_country_team_provisioning_secure($1::text, $2::jsonb) AS res`;
          params = [body.p_country_code, JSON.stringify(body.p_payload)];
        } else if (fnName === "idemo_apply_country_team_provisioning_secure") {
          sql = `SELECT public.idemo_apply_country_team_provisioning_secure($1::text, $2::jsonb) AS res`;
          params = [body.p_country_code, JSON.stringify(body.p_payload)];
        } else if (fnName === "idemo_revoke_country_team_access_secure") {
          sql = `SELECT public.idemo_revoke_country_team_access_secure($1::text, $2::uuid, $3::text) AS res`;
          params = [body.p_country_code, body.p_auth_user_id, body.p_reason];
        } else {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: `RPC ${fnName} not mapped in isolated harness` }));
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

    // --- Isolated PostgREST Table Queries -> Real PostgreSQL 17 PGlite (RLS Active) ---
    if (pathname === "/rest/v1/recommendations" && req.method === "GET") {
      const countryEq = url.searchParams.get("country_code");
      const publishedEq = url.searchParams.get("is_published");
      restCallsLog.push({ table: "recommendations", countryEq, publishedEq, actorRole: actor.appRole || actor.role });

      const clauses = [];
      const params = [];
      if (countryEq && countryEq.startsWith("eq.")) {
        params.push(countryEq.slice(3));
        clauses.push(`country_code = $${params.length}`);
      }
      if (publishedEq === "eq.true") {
        clauses.push(`is_published = TRUE`);
      } else if (publishedEq === "eq.false") {
        clauses.push(`is_published = FALSE`);
      }
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
      try {
        const qRes = await execAsRole(
          db,
          actor,
          `SELECT r.*, COALESCE(sa.code, r.service_area_id::text) AS service_area_id
           FROM public.recommendations r
           LEFT JOIN public.service_areas sa ON sa.id = r.service_area_id
           ${whereSql.replace(/\bcountry_code\b/g, "r.country_code").replace(/\bis_published\b/g, "r.is_published")}
           ORDER BY r.source_id ASC`,
          params
        );
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(qRes.rows));
        return;
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: err?.message || String(err) }));
        return;
      }
    }

    if (pathname.startsWith("/rest/v1/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end("[]");
      return;
    }

    // --- Serve Built Disposable Studio App Static Assets ---
    const distDir = distDirRef.current;
    if (!distDir) {
      res.writeHead(503);
      res.end("Building...");
      return;
    }
    let relPath = pathname === "/" ? "studio-isolated-e2e.html" : pathname.replace(/^\/+/, "");
    let fullPath = path.join(distDir, relPath);
    if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      fullPath = path.join(distDir, "studio-isolated-e2e.html");
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(fullPath).pipe(res);
  });

  return { server, rpcCallsLog, restCallsLog };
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

  async screenshot(outPath, { scrollToSelector, scrollY } = {}) {
    if (scrollToSelector) {
      await this.eval(`(() => {
        const el = document.querySelector(${JSON.stringify(scrollToSelector)});
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`);
      await new Promise((r) => setTimeout(r, 250));
    } else if (typeof scrollY === "number") {
      await this.eval(`(() => {
        const main = document.querySelector('main');
        if (main) main.scrollTop = ${scrollY};
      })()`);
      await new Promise((r) => setTimeout(r, 200));
    }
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
      "--window-size=1440,1020",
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
      reject(new Error(`Chrome exited prematurely (${code}): ${stderrBuf}`));
    });
  });

  const port = new URL(wsBrowserUrl).port;
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  assert(pageTarget?.webSocketDebuggerUrl, "No page target found in Chromium");

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });

  const cdp = new SimpleCDP(ws);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("DOM.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1020,
    deviceScaleFactor: 1,
    mobile: false,
  });

  return { proc, cdp, ws };
}

async function main() {
  console.log("=== IDEMO Package 2A.3 Final Studio Integration — Isolated E2E & Screenshot Harness ===");
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  // Capture SHA-256 of live src/ files that patches touch to prove 100% live workspace untouched
  const watchedLiveFiles = [
    "src/config/countries.ts",
    "src/lib/canonicalLinks.ts",
    "src/lib/studioCountryScopeService.ts",
    "src/lib/destinationIsolation.ts",
    "src/lib/recommendationsLoader.ts",
    "src/lib/destinationPackageManager.ts",
    "src/lib/locationService.ts",
    "src/lib/timeBoxedPlanEngine.ts",
    "src/components/studio/StudioLayout.tsx",
    "src/components/studio/StudioDestinations.tsx",
    "src/components/studio/StudioRecommendations.tsx",
    "src/App.tsx",
  ];
  const initialLiveHashes = Object.fromEntries(
    watchedLiveFiles.map((rel) => [rel, sha256File(path.join(ROOT, rel))])
  );

  const db = await bootstrapIsolatedPostgres();
  const distDirRef = { current: null };
  const { server, rpcCallsLog, restCallsLog } = startIsolatedBridgeAndStaticServer(db, distDirRef);

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-2a3c-studio-e2e-"));
  const chromeProfileDir = path.join(tmpDir, "chrome-profile");
  let chromeProc = null;
  let chromeWs = null;

  try {
    // 1. Assemble disposable patched Studio build copy in /tmp
    fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(tmpDir, "node_modules"));
    if (fs.existsSync(path.join(ROOT, "public"))) {
      fs.symlinkSync(path.join(ROOT, "public"), path.join(tmpDir, "public"));
    }
    for (const f of ["package.json", "tsconfig.json", "vite.config.ts", "index.html"]) {
      if (fs.existsSync(path.join(ROOT, f))) {
        fs.copyFileSync(path.join(ROOT, f), path.join(tmpDir, f));
      }
    }
    fs.cpSync(path.join(ROOT, "src"), path.join(tmpDir, "src"), { recursive: true });

    // Apply verified 2A.3a + 2A.3c patches cleanly to disposable copy
    execFileSync("git", ["init", "-q"], { cwd: tmpDir });
    execFileSync("git", ["apply", "--check", PATH_2A3A_PATCH], { cwd: tmpDir });
    execFileSync("git", ["apply", PATH_2A3A_PATCH], { cwd: tmpDir });
    execFileSync("git", ["apply", "--check", PATH_2A3C_PATCH], { cwd: tmpDir });
    execFileSync("git", ["apply", PATH_2A3C_PATCH], { cwd: tmpDir });
    // Also verify clean reverse check on 2A.3c patch
    execFileSync("git", ["apply", "-R", "--check", PATH_2A3C_PATCH], { cwd: tmpDir });
    console.log("[PASS] S01 — Disposable /tmp copy patched cleanly with 2A.3a + 2A.3c (reverse-check verified)");

    // Add disposable isolated Studio entry HTML + TSX inside /tmp ONLY
    fs.writeFileSync(
      path.join(tmpDir, "src/studioIsolatedEntry.tsx"),
      `import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { IdemoStudio } from './components/IdemoStudio';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <IdemoStudio />
  </React.StrictMode>
);
`,
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "studio-isolated-e2e.html"),
      `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>IDEMO Studio — Isolated 2A.3 Onboarding Verification</title>
  </head>
  <body class="bg-[#FAF9F5]">
    <div id="root"></div>
    <script type="module" src="/src/studioIsolatedEntry.tsx"></script>
  </body>
</html>
`,
      "utf8"
    );

    // Build disposable Vite bundle pointing VITE_SUPABASE_URL to our local PGlite bridge
    const viteBuildScript = path.join(tmpDir, "build-studio-e2e.mjs");
    fs.writeFileSync(
      viteBuildScript,
      `import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

await build({
  root: ${JSON.stringify(tmpDir)},
  logLevel: "error",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "dist-studio",
    emptyOutDir: true,
    rollupOptions: {
      input: path.join(${JSON.stringify(tmpDir)}, "studio-isolated-e2e.html"),
    },
  },
});
`,
      "utf8"
    );
    execFileSync("node", [viteBuildScript], {
      cwd: tmpDir,
      env: {
        ...process.env,
        VITE_SUPABASE_URL: baseUrl,
        VITE_SUPABASE_ANON_KEY: "isolated-2a3c-local-anon-key",
      },
      stdio: "inherit",
    });
    distDirRef.current = path.join(tmpDir, "dist-studio");
    console.log("[PASS] S02 — Disposable Studio Vite bundle compiled cleanly against isolated PGlite bridge");

    // 2. Launch real Chromium and open actual IDEMO Studio UI
    const launched = await launchChromeCDP(chromeProfileDir);
    chromeProc = launched.proc;
    chromeWs = launched.ws;
    const cdp = launched.cdp;

    await cdp.send("Page.navigate", { url: `${baseUrl}/studio-isolated-e2e.html` });
    await cdp.waitFor(
      `Boolean(document.querySelector('input[autocomplete="email"]') && document.querySelector('input[type="password"]'))`,
      15000,
      "StudioAuthShell login form"
    );

    // Sign in as synthetic Super Admin via the real StudioAuthShell form -> GoTrue bridge
    await cdp.eval(`(() => {
      const setVal = (el, val) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      setVal(document.querySelector('input[autocomplete="email"]'), 'creator.superadmin@example.zz');
      setVal(document.querySelector('input[type="password"]'), 'synthetic-isolated-pass-only');
      const form = document.querySelector('form');
      form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()`);

    // Wait for StudioLayout top Country Workspace Switcher to load ZZ from Postgres idemo_get_my_studio_country_scope
    await cdp.waitFor(
      `(() => {
        const sel = document.querySelector('select[aria-label="Active IDEMO Country Workspace"]');
        return Boolean(sel && Array.from(sel.options).some(o => o.value === 'ZZ'));
      })()`,
      15000,
      "StudioLayout Country Workspace Switcher with ZZ"
    );

    // Navigate to existing Studio "Destinations" tab in sidebar
    await cdp.eval(`(() => {
      const btns = Array.from(document.querySelectorAll('aside button, nav button'));
      const destBtn = btns.find(b => /destination packages/i.test(b.textContent || ''));
      if (!destBtn) throw new Error('Destinations tab button not found');
      destBtn.click();
    })()`);

    await cdp.waitFor(
      `Boolean(document.querySelector('[data-testid="studio-country-onboarding-section"]'))`,
      10000,
      "StudioCountryOnboardingSection inside StudioDestinations"
    );

    // STEP 1: Select ZZ country workspace & inspect zz_full_country_config.json
    await cdp.eval(`(() => {
      const sel = document.querySelector('[data-testid="onboarding-country-select"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(sel, 'ZZ');
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await cdp.waitFor(
      `document.querySelector('[data-testid="onboarding-country-select"]')?.value === 'ZZ' && document.body.innerText.includes('IDEMO Zedland')`,
      10000,
      "ZZ workspace active in StudioDestinations"
    );

    await cdp.uploadFile('[data-testid="country-config-file-input"]', PATH_ZZ_FULL_CFG);
    await cdp.waitFor(
      `document.body.innerText.includes('zz_full_country_config.json')`,
      10000,
      "ZZ country config JSON inspected"
    );

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "01_studio_country_selection_zz_config.png"), { scrollY: 0 });
    console.log("[PASS] S03 — Screenshot 1 captured: Country selection (ZZ) & draft configuration");

    // STEP 2 & 3: Upload zz_full_30_draft_v1.json (full_30) and run Validate & Preview (0 DB writes)
    await cdp.uploadFile('[data-testid="draft-json-file-input"]', PATH_ZZ_FULL_30);
    await cdp.waitFor(
      `document.body.innerText.includes('zz_full_30_draft_v1.json') && document.body.innerText.includes('30 recommendation entries detected')`,
      10000,
      "zz_full_30_draft_v1.json uploaded"
    );

    await cdp.eval(`document.querySelector('[data-testid="preview-draft-import-btn"]').click()`);
    await cdp.waitFor(
      `document.querySelector('[data-testid="draft-preview-status-badge"]')?.textContent?.includes('PREVIEW VALID')`,
      15000,
      "Authoritative server draft preview valid"
    );

    // Confirm 0 DB writes occurred during preview!
    const preApplyCount = (await db.query(`SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZZ'`)).rows[0].c;
    assert(preApplyCount === 0, `Preview must perform 0 DB writes, found ${preApplyCount}`);

    // Confirm confirm-draft-import-btn is DISABLED before explicit Super Admin checkbox is checked
    const btnDisabledBeforeCheck = await cdp.eval(
      `Boolean(document.querySelector('[data-testid="confirm-draft-import-btn"]')?.disabled)`
    );
    assert(btnDisabledBeforeCheck === true, "Import button must remain disabled before explicit Super Admin confirmation checkbox");

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "02_studio_json_upload_and_preview.png"), {
      scrollToSelector: '[data-testid="tab-draft-import"]',
    });
    console.log("[PASS] S04 — Screenshot 2 captured: JSON upload, server validation & preview (0 DB writes; Super Admin gate locked)");

    // STEP 4: Explicit Super Admin confirmation & import drafts
    await cdp.eval(`document.querySelector('[data-testid="confirm-draft-import-checkbox"]').click()`);
    await cdp.waitFor(
      `document.querySelector('[data-testid="confirm-draft-import-btn"]')?.disabled === false`,
      5000,
      "Super Admin confirmation button enabled"
    );
    await cdp.eval(`document.querySelector('[data-testid="confirm-draft-import-btn"]').click()`);

    await cdp.waitFor(
      `document.querySelector('[data-testid="draft-apply-receipt"]')?.textContent?.includes('Draft Import Applied to ZZ')`,
      15000,
      "Authoritative draft import receipt"
    );

    // Wait for automatic includeDraftsForCountryCode reload to render ZZ draft cards
    await cdp.waitFor(
      `document.querySelector('[data-testid="draft-preview-card-ZZ-01"]') !== null`,
      15000,
      "ZZ draft cards loaded via includeDraftsForCountryCode"
    );

    // Verify Postgres DB state after real Studio UI click
    const postApplyCount = (await db.query(`SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZZ' AND is_published = FALSE`)).rows[0].c;
    const rootsCol = (await db.query(`SELECT recommendation_ids, is_published FROM public.editorial_collections WHERE id = 'EC-ZZ-ROOTS'`)).rows[0];
    assert(postApplyCount === 30, `Expected 30 unpublished ZZ drafts in Postgres, got ${postApplyCount}`);
    assert(rootsCol && rootsCol.recommendation_ids.length === 5 && rootsCol.is_published === false, "EC-ZZ-ROOTS must have 5 mandatory members and remain unpublished");

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "03_studio_super_admin_import_confirmed.png"), {
      scrollToSelector: '[data-testid="draft-apply-receipt"]',
    });
    console.log("[PASS] S05 — Screenshot 3 captured: Explicit Super Admin confirmation & authoritative import receipt (30 ZZ drafts + EC-ZZ-ROOTS)");

    // STEP 5: Verify Draft Recommendation Preview (via includeDraftsForCountryCode) + 0 visitor offline cache leaks
    const offlineCacheRaw = await cdp.eval(`window.localStorage.getItem('idemo_last_known_recommendations_v1')`);
    assert(!offlineCacheRaw || !offlineCacheRaw.includes('"ZZ-'), `Visitor offline cache must NEVER contain ZZ drafts! Got: ${offlineCacheRaw}`);

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "04_studio_draft_preview_includeDrafts.png"), {
      scrollToSelector: '[data-testid="draft-recommendations-preview-panel"]',
    });

    // Click "Open in Studio Recommendations" to verify seamless flow into existing Studio Recommendations tab
    await cdp.eval(`document.querySelector('[data-testid="open-drafts-in-recommendations-btn"]').click()`);
    await cdp.waitFor(
      `document.body.innerText.includes('ZZ-01') && document.body.innerText.includes('Old Stone Archive')`,
      10000,
      "ZZ-01 rendered in existing Studio Recommendations tab"
    );
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "04b_studio_recommendations_zz_tab.png"), { scrollY: 0 });
    console.log("[PASS] S06 — Screenshots 4 & 4b captured: includeDraftsForCountryCode preview + existing Studio Recommendations tab (0 offline cache writes)");

    // Navigate back to Destinations -> Team Provisioning sub-tab
    await cdp.eval(`(() => {
      const btns = Array.from(document.querySelectorAll('aside button, nav button'));
      const destBtn = btns.find(b => /destination packages/i.test(b.textContent || ''));
      destBtn.click();
    })()`);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="tab-team-provisioning"]'))`, 10000, "Destinations tab returned");
    await cdp.eval(`document.querySelector('[data-testid="tab-team-provisioning"]').click()`);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="team-provisioning-panel"]'))`, 10000, "Team provisioning sub-tab");

    // STEP 6: Upload zz_studio_team_config.json -> Preview -> Explicit Super Admin Confirm -> Apply -> Revoke 1 member
    await cdp.uploadFile('[data-testid="team-json-file-input"]', PATH_ZZ_TEAM_CFG);
    await cdp.waitFor(`document.body.innerText.includes('zz_studio_team_config.json')`, 10000, "zz_studio_team_config.json uploaded");

    await cdp.eval(`document.querySelector('[data-testid="preview-team-btn"]').click()`);
    await cdp.waitFor(
      `document.querySelector('[data-testid="team-preview-status-badge"]')?.textContent?.includes('TEAM CONFIG VALID')`,
      15000,
      "Team provisioning preview valid"
    );

    await cdp.eval(`document.querySelector('[data-testid="confirm-team-apply-checkbox"]').click()`);
    await cdp.eval(`document.querySelector('[data-testid="confirm-team-apply-btn"]').click()`);
    await cdp.waitFor(
      `document.querySelector('[data-testid="team-action-feedback"]')?.textContent?.includes('Provisioned 5 new')`,
      15000,
      "5 country-scoped ZZ roles provisioned"
    );

    // Revoke curator via inline button to demonstrate revocation inside Studio UI
    await cdp.eval(`document.querySelector('[data-testid="revoke-member-btn-curator"]').click()`);
    await cdp.waitFor(
      `document.querySelector('[data-testid="team-member-row-curator"]')?.textContent?.includes('REVOKED')`,
      15000,
      "Curator row marked REVOKED"
    );

    // Verify Postgres studio_country_access state (4 active, 1 revoked, all can_publish_public=FALSE)
    const teamDbStats = (await db.query(`
      SELECT
        count(*) FILTER (WHERE is_active = TRUE)::int AS active_cnt,
        count(*) FILTER (WHERE is_active = FALSE)::int AS revoked_cnt,
        count(*) FILTER (WHERE can_publish_public = TRUE)::int AS publish_enabled_cnt
      FROM public.studio_country_access
      WHERE country_code = 'ZZ'
    `)).rows[0];
    assert(
      teamDbStats.active_cnt === 4 && teamDbStats.revoked_cnt === 1 && teamDbStats.publish_enabled_cnt === 0,
      `Expected 4 active / 1 revoked / 0 publish-enabled ZZ roles, got ${JSON.stringify(teamDbStats)}`
    );

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "05_studio_team_provisioning_preview_apply.png"), {
      scrollToSelector: '[data-testid="team-action-feedback"]',
    });
    console.log("[PASS] S07 — Screenshot 5 captured: Country Studio Team provisioning (5 roles, publish=FALSE) + live revocation (4 active, 1 revoked)");

    // Verify ZERO visitor visibility to anon on real Postgres after all Studio operations
    const anonRecs = (await execAsRole(db, { role: "anon" }, `SELECT count(*)::int AS c FROM public.recommendations WHERE country_code = 'ZZ'`)).rows[0].c;
    const anonCountries = (await execAsRole(db, { role: "anon" }, `SELECT count(*)::int AS c FROM public.countries WHERE code = 'ZZ'`)).rows[0].c;
    assert(anonRecs === 0 && anonCountries === 0, `ZZ must remain 100% invisible to anon, got recs=${anonRecs}, countries=${anonCountries}`);

    // Verify ZERO uncaught page errors & verify live src/ 100% untouched
    assert(cdp.pageErrors.length === 0, `Uncaught browser page errors detected: ${JSON.stringify(cdp.pageErrors)}`);
    for (const rel of watchedLiveFiles) {
      assert(sha256File(path.join(ROOT, rel)) === initialLiveHashes[rel], `Live workspace file modified: ${rel}`);
    }

    // Verify all expected RPCs were actually called by the real Studio UI
    const calledFns = new Set(rpcCallsLog.map((c) => c.fnName));
    for (const expectedFn of [
      "idemo_get_my_studio_country_scope",
      "idemo_preview_country_draft_import_secure",
      "idemo_apply_country_draft_import_secure",
      "idemo_preview_country_team_provisioning_secure",
      "idemo_apply_country_team_provisioning_secure",
      "idemo_revoke_country_team_access_secure",
    ]) {
      assert(calledFns.has(expectedFn), `Expected real Studio UI to invoke RPC ${expectedFn}`);
    }
    const zzDraftFetch = restCallsLog.some((r) => r.table === "recommendations" && r.countryEq === "eq.ZZ" && !r.publishedEq);
    assert(zzDraftFetch, "Expected real Studio UI to fetch ZZ drafts via loadRecommendations({ includeDraftsForCountryCode: 'ZZ' })");

    console.log("[PASS] S08 — All 6 authoritative RPCs + includeDraftsForCountryCode query + anon invisibility + 0 page errors + live workspace untouched verified");
    console.log("=== SUMMARY: 8/8 PASSED, 0 FAILED ===");
  } catch (err) {
    console.error("E2E STEP FAILED:", err?.message || err);
    throw err;
  } finally {
    try { chromeWs?.close(); } catch {}
    if (chromeProc) {
      try { chromeProc.kill("SIGKILL"); } catch {}
      await new Promise((r) => setTimeout(r, 300));
    }
    try { server.close(); } catch {}
    try { await db.close(); } catch {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }); } catch {}
  }
}

main().catch((err) => {
  console.error("FATAL E2E ERROR:", err);
  process.exit(1);
});
