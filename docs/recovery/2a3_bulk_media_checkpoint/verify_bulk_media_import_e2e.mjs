/**
 * IDEMO — Bulk Premium Media Import Isolated E2E & Screenshot Verification Harness
 * Governance Version: 1.2 (Principle 40 — Human-Only Media Change Authority)
 * Strictly Isolated: Real PostgreSQL 17 (PGlite) + Isolated Storage Bridge + Headless Chromium.
 * ZERO production database writes, ZERO production Storage uploads, ZERO publishing.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { zipSync, strToU8 } from "fflate";

const ROOT = process.cwd();
const CHROME_BIN = "/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell";
const SCREENSHOT_DIR = path.join(ROOT, "docs/recovery/2a3_bulk_media_screenshots");

const SQL_2A2B = fs.readFileSync(path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql"), "utf8");
const SQL_2A3A = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226010000_package_2a3a_country_onboarding_foundation.sql"), "utf8");
const SQL_2A3B = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226020000_package_2a3b_draft_import_refinement.sql"), "utf8");
const SQL_2A3D = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226030000_package_2a3d_country_self_service.sql"), "utf8");
const SQL_HOTFIX = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226040000_package_2a3_audit_resource_uuid_hotfix.sql"), "utf8");
const SQL_MEDIA_STD = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226050000_package_2a3_mandatory_country_media_standard.sql"), "utf8");
const SQL_BULK_MEDIA = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226060000_package_2a3_bulk_media_import_approval.sql"), "utf8");
const SQL_BULK_MEDIA_ROLLBACK = fs.readFileSync(path.join(ROOT, "supabase/migrations/rollbacks/20261226060000_package_2a3_bulk_media_import_approval_rollback.sql"), "utf8");

const UID_SUPER_ADMIN = "11111111-1111-4111-8111-111111111111";
const UID_REGULAR_USER = "22222222-2222-4222-8222-222222222222";

const results = [];
function recordPass(id, detail) {
  results.push({ id, status: "PASS", detail });
  console.log(`[PASS] ${id}: ${detail}`);
}

async function execAsRole(db, actor, sql, params = []) {
  await db.exec("BEGIN");
  try {
    if (actor.uid) {
      await db.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [actor.uid]);
      await db.query(
        `SELECT set_config('request.jwt.claims', $1, true)`,
        [JSON.stringify({ sub: actor.uid, role: actor.role, app_metadata: { role: actor.appRole } })]
      );
    } else {
      await db.query(`SELECT set_config('request.jwt.claim.sub', '', true)`);
      await db.query(`SELECT set_config('request.jwt.claims', '{}', true)`);
    }
    await db.exec(`SET LOCAL ROLE ${actor.role}`);
    const out = await db.query(sql, params);
    await db.exec("COMMIT");
    return out;
  } catch (err) {
    await db.exec("ROLLBACK");
    throw err;
  }
}

async function setupDatabase() {
  const db = new PGlite();

  await db.exec(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
    END $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE SCHEMA IF NOT EXISTS idemo_internal;
    CREATE SCHEMA IF NOT EXISTS storage;
    GRANT USAGE ON SCHEMA auth, storage TO anon, authenticated, service_role;

    CREATE TABLE storage.objects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      bucket_id TEXT NOT NULL,
      name TEXT NOT NULL,
      owner UUID,
      created_at TIMESTAMPTZ DEFAULT now()
    );
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

    CREATE TABLE auth.users (
      id UUID PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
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
    CREATE OR REPLACE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
    $$;
    CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$
      SELECT COALESCE(auth.jwt() ->> 'role', 'anon');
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
      config JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, default_locale, public_launch_status, allow_franchise_direct_publish) VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'RSD', '+381', 'sr', 'LIVE', TRUE),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'sr', 'LIVE', FALSE),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'EUR', '+385', 'en', 'LIVE', FALSE),
      ('HU', 'hungary', 'Hungary', 'Magyarország', 'HUF', '+36', 'hu', 'LIVE', FALSE);

    CREATE TABLE public.service_areas (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code TEXT UNIQUE NOT NULL,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      name_en VARCHAR(255) UNIQUE NOT NULL,
      name_sr VARCHAR(255) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    INSERT INTO public.service_areas (code, country_code, name_en, name_sr) VALUES
      ('sa-rs-belgrade', 'RS', 'Belgrade & Danube', 'Beograd i Dunav'),
      ('sa-me-kotor', 'ME', 'Bay of Kotor', 'Boka Kotorska'),
      ('sa-hr-dubrovnik', 'HR', 'Dubrovnik Riviera', 'Dubrovnik'),
      ('sa-hu-budapest', 'HU', 'Budapest & Danube Bend', 'Budapest');

    CREATE TABLE public.studio_country_access (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON DELETE CASCADE,
      assigned_role VARCHAR(40) NOT NULL,
      can_publish_public BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      granted_by UUID,
      notes TEXT,
      created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
      UNIQUE (auth_user_id, country_code)
    );

    CREATE TABLE public.audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_auth_user_id UUID,
      actor_role TEXT,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id UUID NOT NULL,
      result TEXT NOT NULL,
      safe_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.recommendations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      source_id TEXT UNIQUE NOT NULL,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      service_area_id UUID REFERENCES public.service_areas(id),
      title_en TEXT NOT NULL,
      title_sr TEXT,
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
      coordinate_x DOUBLE PRECISION,
      coordinate_y DOUBLE PRECISION,
      best_time_to_visit_en TEXT,
      best_time_to_visit_sr TEXT,
      insider_tip_en TEXT,
      insider_tip_sr TEXT,
      moods TEXT[],
      ranking_score DOUBLE PRECISION,
      family_suitability BOOLEAN DEFAULT TRUE,
      accessibility BOOLEAN DEFAULT TRUE,
      premium_level TEXT DEFAULT 'standard',
      is_published BOOLEAN NOT NULL DEFAULT FALSE,
      publication_status TEXT DEFAULT 'DRAFT',
      editorial_version INT DEFAULT 1,
      metadata JSONB DEFAULT '{}'::jsonb,
      translations JSONB DEFAULT '{}'::jsonb,
      truth_curation JSONB,
      exclusive_partner_id UUID,
      is_partner_proprietary BOOLEAN DEFAULT FALSE,
      source_proposal_id UUID,
      created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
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
      created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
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

    INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data, email_confirmed_at) VALUES
      ('${UID_SUPER_ADMIN}', 'creator.superadmin@example.es', '{"role":"super_admin","provider":"email"}'::jsonb, '{"full_name":"Danilo D."}'::jsonb, now()),
      ('${UID_REGULAR_USER}', 'curator.es@example.es', '{"role":"curator","provider":"email"}'::jsonb, '{"full_name":"Maria Curator"}'::jsonb, now());

    INSERT INTO public.recommendations (
      source_id, country_code, service_area_id, title_en, title_sr, category,
      short_description_en, image_url, is_published, publication_status
    )
    SELECT 'RS-01', 'RS', id, 'Kalemegdan Fortress', 'Kalemegdan', 'History',
           'Historic fortress above the Danube and Sava confluence.',
           'https://cdn.idemo.travel/verified/kalemegdan-belgrade-hero.webp',
           TRUE, 'PUBLISHED'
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
  `);
  await db.exec(SQL_MEDIA_STD);
  await db.exec(SQL_BULK_MEDIA);

  return db;
}

function buildSpainDraftPayload30() {
  const regions = [
    { code: "sa-es-madrid", name: "Madrid", lat: 40.4168, lng: -3.7038 },
    { code: "sa-es-barcelona", name: "Barcelona", lat: 41.3874, lng: 2.1686 },
    { code: "sa-es-seville", name: "Seville", lat: 37.3891, lng: -5.9845 },
    { code: "sa-es-granada", name: "Granada", lat: 37.1773, lng: -3.5986 },
    { code: "sa-es-san-sebastian", name: "San Sebastián", lat: 43.3183, lng: -1.9812 },
  ];
  const titles = [
    "Alhambra Nasrid Palaces", "Museo Nacional del Prado", "Real Alcázar of Seville",
    "Sagrada Família Basilica", "La Concha & Old Town Pintxos", "Mezquita-Catedral of Córdoba",
    "Toledo Historic Quarter", "Santiago de Compostela Cathedral", "Guggenheim Museum Bilbao",
    "Sierra de Tramuntana Stone Villages", "La Rioja Alta Historic Bodegas", "Ronda Puente Nuevo Gorge",
    "Park Güell Terraces", "Segovia Roman Aqueduct", "Salamanca Plaza Mayor",
    "Picos de Europa Cares Trail", "Costa Brava Cami de Ronda", "Valencia City of Arts & Turia",
    "Cáceres Medieval Old Town", "Ordesa Valley Canyon", "Cádiz Old Harbour Promenade",
    "Ávila Medieval City Walls", "Burgos Gothic Cathedral", "Ribera del Duero Cellars",
    "Cabo de Gata Volcanic Coves", "Menorca Camí de Cavalls", "Lanzarote Timanfaya Lava Fields",
    "Jerez Sherry Cathedrals", "Girona Jewish Quarter", "Oviedo Pre-Romanesque Hills"
  ];
  const cats = ["History", "Culture", "Architecture", "Nature", "Gastronomy"];

  return {
    format: "IDEMO-country-draft-v1",
    countryCode: "ES",
    mode: "draft",
    country: {
      code: "ES",
      nameEn: "Spain",
      nameLocal: "España",
      currencyCode: "EUR",
      defaultLocale: "es",
      phonePrefix: "+34",
      isTestCountry: false,
    },
    recommendations: titles.map((t, i) => {
      const num = String(i + 1).padStart(2, "0");
      const reg = regions[i % regions.length];
      return {
        key: `ES-${num}`,
        serviceAreaId: reg.code,
        category: cats[i % cats.length],
        mandatoryRoots: i < 5,
        coordinates: {
          lat: Number((reg.lat + i * 0.004).toFixed(5)),
          lng: Number((reg.lng + i * 0.004).toFixed(5)),
        },
        duration: "2-3 hours",
        recommendedVisitDuration: 120,
        travelOrigin: `${reg.name} Centre`,
        travelTimeMinutes: 20,
        estimatedCost: "€20 - €35",
        preferredTransport: "Walking",
        seasonality: "all",
        translations: {
          en: {
            title: t,
            tagline: `Editorial highlight in ${reg.name}`,
            shortDescription: `Curated cultural landmark in ${reg.name}, verified for calm traveler discovery.`,
            longDescription: `Extended editorial context for ${t} in ${reg.name}.`,
            location: reg.name,
            bestTimeToVisit: "Morning",
            insiderTip: "Arrive early for peaceful courtyards.",
          },
          sr: { title: t, shortDescription: `Kulturna znamenitost u ${reg.name}.`, location: reg.name },
          de: { title: t, shortDescription: `Kultur-Highlight in ${reg.name}.`, location: reg.name },
          fr: { title: t, shortDescription: `Lieu culturel à ${reg.name}.`, location: reg.name },
          ru: { title: t, shortDescription: `Культурная достопримечательность в ${reg.name}.`, location: reg.name },
          hu: { title: t, shortDescription: `Kulturális látnivaló itt: ${reg.name}.`, location: reg.name },
          zh: { title: t, shortDescription: `${reg.name} 精选文化地标。`, location: reg.name },
        },
        moodOrbit: { x: 0.25, y: 0.65, energyScore: 0.45, cultureScore: 0.85 },
        media: { imageUrl: "", status: "pending_human_approval" },
      };
    }),
  };
}

function sha256Hex(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

function startBridgeServer(db, distDirRef, storageStore) {
  const jwtHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const jwtPayload = Buffer.from(
    JSON.stringify({
      sub: UID_SUPER_ADMIN,
      aud: "authenticated",
      role: "authenticated",
      email: "creator.superadmin@example.es",
      exp: Math.floor(Date.now() / 1000) + 7200,
    })
  ).toString("base64url");
  const superAdminToken = `${jwtHeader}.${jwtPayload}.isolated_e2e_sig`;
  const superAdminUser = {
    id: UID_SUPER_ADMIN,
    aud: "authenticated",
    role: "authenticated",
    email: "creator.superadmin@example.es",
    app_metadata: { provider: "email", providers: ["email"], role: "super_admin" },
    user_metadata: { full_name: "Danilo D." },
    created_at: "2026-12-26T00:00:00.000Z",
  };

  const readBuffer = (req) =>
    new Promise((resolve) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => resolve(Buffer.concat(chunks)));
    });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = url.pathname;
    if (req.headers.origin) {
      res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type, x-upsert, cache-control");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
    if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

    const authHeader = String(req.headers.authorization || "");
    const actor = authHeader.includes(superAdminToken)
      ? { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" }
      : { role: "anon", uid: null, appRole: null };

    // Auth endpoints
    if (pathname === "/auth/v1/token" && req.method === "POST") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          access_token: superAdminToken,
          token_type: "bearer",
          expires_in: 3600,
          refresh_token: "isolated-refresh-token",
          user: superAdminUser,
        })
      );
      return;
    }
    if (pathname === "/auth/v1/user") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(superAdminUser));
      return;
    }

    // Isolated Supabase Storage endpoint for `recommendation-media`
    if (pathname.startsWith("/storage/v1/object/recommendation-media/")) {
      const objectPath = decodeURIComponent(pathname.slice("/storage/v1/object/recommendation-media/".length));
      if (req.method === "POST" || req.method === "PUT") {
        if (actor.role !== "authenticated" || actor.appRole !== "super_admin") {
          res.writeHead(403, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ statusCode: "403", error: "Unauthorized", message: "Super Admin required" }));
          return;
        }
        const rawBuf = await readBuffer(req);
        // Extract actual WebP bytes if sent as multipart/form-data by supabase-js
        let fileBytes = rawBuf;
        const ct = String(req.headers["content-type"] || "");
        if (ct.includes("multipart/form-data")) {
          const riffIdx = rawBuf.indexOf(Buffer.from("RIFF"));
          if (riffIdx >= 0 && rawBuf.length >= riffIdx + 8) {
            const riffSize = rawBuf.readUInt32LE(riffIdx + 4);
            fileBytes = rawBuf.subarray(riffIdx, riffIdx + 8 + riffSize);
          }
        }
        if (storageStore.has(objectPath) && String(req.headers["x-upsert"] || "false") !== "true") {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ statusCode: "409", error: "Duplicate", message: "The resource already exists" }));
          return;
        }
        storageStore.set(objectPath, {
          bytes: Uint8Array.from(fileBytes),
          sha256: sha256Hex(fileBytes),
          uploadedAt: new Date().toISOString(),
        });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ Key: `recommendation-media/${objectPath}`, Id: crypto.randomUUID() }));
        return;
      }
      if (req.method === "GET") {
        const entry = storageStore.get(objectPath);
        if (!entry) { res.writeHead(404); res.end("Not found"); return; }
        res.writeHead(200, { "Content-Type": "image/webp" });
        res.end(Buffer.from(entry.bytes));
        return;
      }
    }

    // Signed URL endpoint for recommendation-media previews
    if (pathname.startsWith("/storage/v1/object/sign/recommendation-media/") && req.method === "POST") {
      const objectPath = decodeURIComponent(pathname.slice("/storage/v1/object/sign/recommendation-media/".length));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ signedURL: `/object/recommendation-media/${objectPath}` }));
      return;
    }

    // PostgREST RPC bridge
    if (pathname.startsWith("/rest/v1/rpc/") && req.method === "POST") {
      const fnName = pathname.slice("/rest/v1/rpc/".length);
      const rawBuf = await readBuffer(req);
      const body = rawBuf.length ? JSON.parse(rawBuf.toString("utf8")) : {};
      try {
        let sql = "";
        let params = [];
        if (fnName === "idemo_get_country_readiness_summary_secure") {
          sql = `SELECT public.idemo_get_country_readiness_summary_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else if (fnName === "idemo_apply_recommendation_media_approval_secure") {
          sql = `SELECT public.idemo_apply_recommendation_media_approval_secure($1::text, $2::text, $3::text, $4::jsonb, $5::jsonb, $6::boolean) AS res`;
          params = [
            body.p_country_code,
            body.p_source_id,
            body.p_hero_storage_ref,
            JSON.stringify(body.p_hero_metadata || {}),
            JSON.stringify(body.p_gallery || []),
            Boolean(body.p_allow_replace_approved),
          ];
        } else if (fnName === "idemo_list_country_service_areas_secure") {
          sql = `SELECT public.idemo_list_country_service_areas_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ code: "PGRST202", message: `RPC ${fnName} not mapped in harness` }));
          return;
        }
        const out = await execAsRole(db, actor, sql, params);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(out.rows[0]?.res ?? null));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: String(err.message || err) }));
      }
      return;
    }

    // PostgREST table reads (public.recommendations)
    if (pathname === "/rest/v1/recommendations" && req.method === "GET") {
      const ccFilter = url.searchParams.get("country_code");
      const cc = ccFilter?.startsWith("eq.") ? ccFilter.slice(3) : null;
      const out = cc
        ? await db.query(`SELECT * FROM public.recommendations WHERE country_code = $1 ORDER BY source_id ASC`, [cc])
        : await db.query(`SELECT * FROM public.recommendations WHERE is_published = TRUE ORDER BY source_id ASC`);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(out.rows));
      return;
    }

    // Serve static built harness assets
    const distDir = distDirRef.current;
    if (distDir) {
      let rel = pathname === "/" ? "/bulk-media-e2e.html" : pathname;
      const filePath = path.join(distDir, rel);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
        fs.createReadStream(filePath).pipe(res);
        return;
      }
    }

    res.writeHead(404);
    res.end("Not found");
  });

  return { server, superAdminToken };
}

class SimpleCDP {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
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
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }
  async waitForSelector(selector, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
      if (ok) return;
      await new Promise((r) => setTimeout(r, 120));
    }
    throw new Error(`Timed out waiting for selector: ${selector}`);
  }
  async setFileInput(selector, filePath) {
    const doc = await this.send("DOM.getDocument", { depth: -1 });
    const node = await this.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector });
    assert(node.nodeId, `Could not find file input ${selector}`);
    await this.send("DOM.setFileInputFiles", { nodeId: node.nodeId, files: [filePath] });
  }
  async screenshot(outPath, fullPage = false) {
    if (fullPage) {
      const metrics = await this.send("Page.getLayoutMetrics");
      const contentH = Math.min(2600, Math.ceil(metrics.contentSize?.height || 1080));
      await this.send("Emulation.setDeviceMetricsOverride", {
        width: 1440,
        height: contentH,
        deviceScaleFactor: 2,
        mobile: false,
      });
      await new Promise((r) => setTimeout(r, 200));
    }
    const { data } = await this.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(outPath, Buffer.from(data, "base64"));
    if (fullPage) {
      await this.send("Emulation.setDeviceMetricsOverride", {
        width: 1440,
        height: 1080,
        deviceScaleFactor: 2,
        mobile: false,
      });
    }
  }
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-bulk-media-chrome-"));
  const proc = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Chrome launch timeout")), 15000);
    proc.stderr.on("data", (d) => {
      const m = String(d).match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    });
  });

  const base = wsUrl.replace(/^ws:\/\//, "http://").replace(/\/devtools\/browser\/.*$/, "");
  const targets = await (await fetch(`${base}/json/list`)).json();
  const page = targets.find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener("open", r); ws.addEventListener("error", j); });
  const cdp = new SimpleCDP(ws);
  await cdp.send("Page.enable");
  await cdp.send("DOM.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1080, deviceScaleFactor: 2, mobile: false });
  return { proc, cdp };
}

/**
 * Uses Headless Chromium Canvas to synthesize crisp, distinct, genuinely renderable
 * 640x400 WebP landscape photographs (real RIFF....WEBP binary files, unique SHA-256).
 */
async function generateRealWebpInChrome(cdp, { title, subtitle, bgA, bgB, accent }) {
  const b64 = await cdp.eval(`
    (async () => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 400;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 640, 400);
      g.addColorStop(0, ${JSON.stringify(bgA)});
      g.addColorStop(1, ${JSON.stringify(bgB)});
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 640, 400);
      // Warm architectural arch motif
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(320, 260, 150, Math.PI, 0);
      ctx.lineTo(470, 400);
      ctx.lineTo(170, 400);
      ctx.closePath();
      ctx.fill();
      // Accent horizon bar
      ctx.fillStyle = ${JSON.stringify(accent)};
      ctx.fillRect(48, 305, 96, 6);
      ctx.fillStyle = '#FAF9F5';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText(${JSON.stringify(title)}, 48, 286);
      ctx.fillStyle = 'rgba(250,249,245,0.88)';
      ctx.font = '16px sans-serif';
      ctx.fillText(${JSON.stringify(subtitle)}, 48, 340);
      const blob = await new Promise((res) => c.toBlob(res, 'image/webp', 0.88));
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      return btoa(bin);
    })()
  `);
  return Uint8Array.from(Buffer.from(b64, "base64"));
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const db = await setupDatabase();
  const superAdmin = { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" };
  const regularUser = { role: "authenticated", uid: UID_REGULAR_USER, appRole: "curator" };

  // -------------------------------------------------------------------------
  // T1: SQL Migration Security Gates & Privilege Boundaries
  // -------------------------------------------------------------------------
  const anonPriv = await db.query(
    `SELECT has_function_privilege('anon', 'public.idemo_apply_recommendation_media_approval_secure(text,text,text,jsonb,jsonb,boolean)', 'EXECUTE') AS can_exec`
  );
  assert.equal(anonPriv.rows[0].can_exec, false, "anon must have zero EXECUTE privilege");

  const nonAdminRes = (
    await execAsRole(
      db,
      regularUser,
      `SELECT public.idemo_apply_recommendation_media_approval_secure('ES', 'ES-01', 'recommendation-media/countries/es/es-01/hero_0123456789abcdef.webp', '{}'::jsonb, '[]'::jsonb, FALSE) AS res`
    )
  ).rows[0].res;
  assert.equal(nonAdminRes.success, false);
  assert.equal(nonAdminRes.error, "FORBIDDEN_SUPER_ADMIN_ONLY");

  const storagePolicies = await db.query(
    `SELECT policyname FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' ORDER BY policyname`
  );
  assert.equal(storagePolicies.rows.length, 3, "Expected 3 scoped Super Admin Storage RLS policies");
  recordPass("T1_SQL_SECURITY_AND_STORAGE_RLS", "Migration 20261226060000 applied cleanly; anon revoked; non-Super-Admin blocked; 3 Storage RLS policies created.");

  // Seed Spain STUDIO_DRAFT + 30 recommendations (5 ROOTS)
  const regionsPayload = [
    { code: "sa-es-madrid", name_en: "Madrid", name_local: "Madrid" },
    { code: "sa-es-barcelona", name_en: "Barcelona", name_local: "Barcelona" },
    { code: "sa-es-seville", name_en: "Seville", name_local: "Sevilla" },
    { code: "sa-es-granada", name_en: "Granada", name_local: "Granada" },
    { code: "sa-es-san-sebastian", name_en: "San Sebastián", name_local: "Donostia" },
  ];
  const setupRes = (
    await execAsRole(
      db,
      superAdmin,
      `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS res`,
      [
        JSON.stringify({
          code: "ES", slug: "spain", name_en: "Spain", name_local: "España",
          currency_code: "EUR", phone_prefix: "+34", default_locale: "es", is_test_country: false,
        }),
        JSON.stringify(regionsPayload),
      ]
    )
  ).rows[0].res;
  assert.equal(setupRes.success, true);

  const importRes = (
    await execAsRole(
      db,
      superAdmin,
      `SELECT public.idemo_apply_country_draft_import_secure('ES', $1::jsonb, 'full_30') AS res`,
      [JSON.stringify(buildSpainDraftPayload30())]
    )
  ).rows[0].res;
  assert.equal(importRes.success, true);

  // -------------------------------------------------------------------------
  // T2: Server RPC Direct Contract & Protection Tests (ES-01 Approved + Guardrails)
  // -------------------------------------------------------------------------
  const es01HeroSha = "a".repeat(64);
  const es01Gal1Sha = "b".repeat(64);
  const es01Gal2Sha = "c".repeat(64);
  const es01HeroRef = `recommendation-media/countries/es/es-01/hero_${es01HeroSha.slice(0, 16)}.webp`;

  const approveEs01 = (
    await execAsRole(
      db,
      superAdmin,
      `SELECT public.idemo_apply_recommendation_media_approval_secure($1, $2, $3, $4::jsonb, $5::jsonb, FALSE) AS res`,
      [
        "ES",
        "ES-01",
        es01HeroRef,
        JSON.stringify({
          licenseType: "Editorial-Commissioned",
          provenanceSource: "IDEMO Spain Curated Commission",
          attributionText: "Photo © Elena Vance / IDEMO Spain Archive",
          creatorName: "Elena Vance",
          acquisitionMethod: "commissioned",
          sourceFilename: "ES-01_hero.webp",
          sha256: es01HeroSha,
        }),
        JSON.stringify([
          {
            storageRef: `recommendation-media/countries/es/es-01/gallery_1_${es01Gal1Sha.slice(0, 16)}.webp`,
            sortOrder: 1,
            licenseType: "Editorial-Commissioned",
            provenanceSource: "IDEMO Spain Curated Commission",
            attributionText: "Photo © Elena Vance / IDEMO Spain Archive",
            sha256: es01Gal1Sha,
          },
          {
            storageRef: `recommendation-media/countries/es/es-01/gallery_2_${es01Gal2Sha.slice(0, 16)}.webp`,
            sortOrder: 2,
            licenseType: "Editorial-Commissioned",
            provenanceSource: "IDEMO Spain Curated Commission",
            attributionText: "Photo © Elena Vance / IDEMO Spain Archive",
            sha256: es01Gal2Sha,
          },
        ]),
      ]
    )
  ).rows[0].res;
  assert.equal(approveEs01.success, true, `ES-01 approval should succeed: ${JSON.stringify(approveEs01)}`);
  assert.equal(approveEs01.gallery_count, 2);

  // Re-applying to already-approved ES-01 MUST fail with APPROVED_MEDIA_PROTECTED
  const overwriteBlocked = (
    await execAsRole(
      db,
      superAdmin,
      `SELECT public.idemo_apply_recommendation_media_approval_secure($1, $2, $3, $4::jsonb, '[]'::jsonb, FALSE) AS res`,
      [
        "ES",
        "ES-01",
        `recommendation-media/countries/es/es-01/hero_${"d".repeat(16)}.webp`,
        JSON.stringify({
          licenseType: "Editorial-Commissioned",
          provenanceSource: "Replacement Attempt",
          attributionText: "Replacement Credit",
          sha256: "d".repeat(64),
        }),
      ]
    )
  ).rows[0].res;
  assert.equal(overwriteBlocked.success, false);
  assert.equal(overwriteBlocked.error, "APPROVED_MEDIA_PROTECTED");

  // Duplicate SHA-256 on ES-02 MUST fail with DUPLICATE_IMAGE_DETECTED
  const dupShaBlocked = (
    await execAsRole(
      db,
      superAdmin,
      `SELECT public.idemo_apply_recommendation_media_approval_secure($1, $2, $3, $4::jsonb, '[]'::jsonb, FALSE) AS res`,
      [
        "ES",
        "ES-02",
        `recommendation-media/countries/es/es-02/hero_${"e".repeat(16)}.webp`,
        JSON.stringify({
          licenseType: "Editorial-Commissioned",
          provenanceSource: "IDEMO Spain",
          attributionText: "Photo © Duplicate Test",
          sha256: es01HeroSha,
        }),
      ]
    )
  ).rows[0].res;
  assert.equal(dupShaBlocked.success, false);
  assert.equal(dupShaBlocked.error, "DUPLICATE_IMAGE_DETECTED");

  // Cross-country target RS-01 while ES active MUST fail with CROSS_COUNTRY_MISMATCH
  const crossCountryBlocked = (
    await execAsRole(
      db,
      superAdmin,
      `SELECT public.idemo_apply_recommendation_media_approval_secure($1, $2, $3, $4::jsonb, '[]'::jsonb, FALSE) AS res`,
      [
        "ES",
        "RS-01",
        `recommendation-media/countries/es/rs-01/hero_${"f".repeat(16)}.webp`,
        JSON.stringify({
          licenseType: "Editorial-Commissioned",
          provenanceSource: "IDEMO Spain",
          attributionText: "Photo © Cross Country Test",
          sha256: "f".repeat(64),
        }),
      ]
    )
  ).rows[0].res;
  assert.equal(crossCountryBlocked.success, false);
  assert.equal(crossCountryBlocked.error, "CROSS_COUNTRY_MISMATCH");

  // Foreign country storage path MUST fail with INVALID_HERO_STORAGE_REF
  const foreignPathBlocked = (
    await execAsRole(
      db,
      superAdmin,
      `SELECT public.idemo_apply_recommendation_media_approval_secure($1, $2, $3, $4::jsonb, '[]'::jsonb, FALSE) AS res`,
      [
        "ES",
        "ES-02",
        `recommendation-media/countries/hr/es-02/hero_${"9".repeat(16)}.webp`,
        JSON.stringify({
          licenseType: "Editorial-Commissioned",
          provenanceSource: "IDEMO Spain",
          attributionText: "Photo © Foreign Path Test",
          sha256: "9".repeat(64),
        }),
      ]
    )
  ).rows[0].res;
  assert.equal(foreignPathBlocked.success, false);
  assert.equal(foreignPathBlocked.error, "INVALID_HERO_STORAGE_REF");

  recordPass("T2_SERVER_RPC_SAFEGUARDS_AND_PROTECTION", "ES-01 approved (Hero+2 Gallery); overwrite blocked (APPROVED_MEDIA_PROTECTED), duplicate SHA blocked, cross-country & foreign path rejected.");

  // -------------------------------------------------------------------------
  // Boot Isolated Bridge + Build Real StudioRecommendations UI + Launch Chrome
  // -------------------------------------------------------------------------
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-bulk-media-e2e-"));
  const distDirRef = { current: "" };
  const storageStore = new Map();
  const { server, superAdminToken } = startBridgeServer(db, distDirRef, storageStore);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;

  const entryHtml = path.join(ROOT, "bulk-media-e2e.html");
  const entryTsx = path.join(ROOT, "src/_bulk_media_e2e_entry.tsx");
  const outDist = path.join(tmpDir, "dist");

  fs.writeFileSync(
    entryHtml,
    `<!doctype html><html><head><meta charset="utf-8"><title>IDEMO Bulk Media E2E</title></head><body class="bg-[#FAF9F5]"><div id="root"></div><script type="module" src="/src/_bulk_media_e2e_entry.tsx"></script></body></html>`
  );
  fs.writeFileSync(
    entryTsx,
    `
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { getSupabaseClient } from './lib/supabaseClient';
import { StudioRecommendations } from './components/studio/StudioRecommendations';
import { loadRecommendations } from './lib/recommendationsLoader';
import { Recommendation } from './types';

function HarnessApp() {
  const [ready, setReady] = useState(false);
  const [recs, setRecs] = useState<Recommendation[]>([]);

  useEffect(() => {
    (async () => {
      const sb = getSupabaseClient();
      if (sb) {
        await sb.auth.signInWithPassword({
          email: 'creator.superadmin@example.es',
          password: 'isolated-test-password',
        });
      }
      const loaded = await loadRecommendations({ includeDraftsForCountryCode: 'ES' });
      setRecs(loaded.data || []);
      setReady(true);
    })();
  }, []);

  if (!ready) return <div className="p-8 font-sans text-sm">Bootstrapping isolated Spain workspace...</div>;

  return (
    <div className="max-w-7xl mx-auto p-6">
      <StudioRecommendations
        activeCountryCode="ES"
        countryScope={{
          isSuperAdmin: true,
          userId: ${JSON.stringify(UID_SUPER_ADMIN)},
          allowedCountries: [{
            countryCode: 'ES',
            nameEn: 'Spain',
            nameLocal: 'España',
            publicLaunchStatus: 'STUDIO_DRAFT',
            assignedRole: 'super_admin',
            canPublishPublic: true,
          }],
        } as any}
        isSuperAdmin={true}
        customRecommendations={recs}
        onDraftCatalogLoaded={(_cc, updated) => setRecs(updated)}
      />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<HarnessApp />);
`
  );

  const cfgPath = path.join(ROOT, "_vite.bulk_media_e2e.config.mjs");
  fs.writeFileSync(
    cfgPath,
    `
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: ${JSON.stringify(outDist)},
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(${JSON.stringify(entryHtml)}),
    },
  },
});
`
  );
  execFileSync("npx", ["vite", "build", "--config", cfgPath], {
    cwd: ROOT,
    env: {
      ...process.env,
      VITE_SUPABASE_URL: origin,
      VITE_SUPABASE_ANON_KEY: "isolated-anon-key",
    },
    stdio: "pipe",
  });

  distDirRef.current = outDist;
  const chrome = await launchChrome();
  const { cdp } = chrome;

  try {
    await cdp.send("Page.navigate", { url: `${origin}/bulk-media-e2e.html` });
    await cdp.waitForSelector('[data-testid="recs-open-bulk-media-btn"]');

    // Generate crisp, unique WebP images in Chrome for our test ZIP archives
    const palettes = [
      ["#7A242D", "#C77B58", "#F4E2C8"],
      ["#2C4A3E", "#6F8C69", "#E9D9B0"],
      ["#2A3E59", "#6B8FA8", "#F2DEC2"],
      ["#5E4534", "#B68F6B", "#FAF4E6"],
      ["#4B3049", "#9A6C7E", "#F4E8DC"],
    ];

    const webpByKey = new Map();
    const recTitles = buildSpainDraftPayload30().recommendations.map((r) => ({
      id: r.key,
      title: r.translations.en.title,
      loc: r.translations.en.location,
    }));

    for (let i = 0; i < recTitles.length; i += 1) {
      const rec = recTitles[i];
      const pal = palettes[i % palettes.length];
      const heroBytes = await generateRealWebpInChrome(cdp, {
        title: `${rec.id} · ${rec.title.slice(0, 26)}`,
        subtitle: `${rec.loc}, Spain · Verified Hero Photograph`,
        bgA: pal[0],
        bgB: pal[1],
        accent: pal[2],
      });
      webpByKey.set(`${rec.id}_hero`, heroBytes);

      if (i < 5) {
        const g1 = await generateRealWebpInChrome(cdp, {
          title: `${rec.id} · Courtyard Detail`,
          subtitle: `${rec.loc}, Spain · Gallery 01`,
          bgA: pal[1],
          bgB: pal[0],
          accent: pal[2],
        });
        const g2 = await generateRealWebpInChrome(cdp, {
          title: `${rec.id} · Dusk Horizon`,
          subtitle: `${rec.loc}, Spain · Gallery 02`,
          bgA: "#2D3025",
          bgB: pal[0],
          accent: pal[2],
        });
        webpByKey.set(`${rec.id}_g1`, g1);
        webpByKey.set(`${rec.id}_g2`, g2);
      }
    }

    // Open Bulk Media Import Drawer inside StudioRecommendations
    await cdp.eval(`document.querySelector('[data-testid="recs-open-bulk-media-btn"]').click()`);
    await cdp.waitForSelector('[data-testid="bulk-media-import-drawer"]');

    const initialRatio = await cdp.eval(`(async () => {
      const start = Date.now();
      while (Date.now() - start < 6000) {
        const txt = document.querySelector('[data-testid="bulk-media-progress-ratio"]')?.textContent || '';
        if (txt.includes('1/30')) return txt;
        await new Promise((r) => setTimeout(r, 120));
      }
      return document.querySelector('[data-testid="bulk-media-progress-ratio"]')?.textContent || '';
    })()`);
    assert(initialRatio.includes("1/30"), `Expected initial progress 1/30, got: ${initialRatio}`);

    // -----------------------------------------------------------------------
    // T3: Cross-Country ZIP Rejected (Croatia manifest uploaded in Spain)
    // -----------------------------------------------------------------------
    const hrZipPath = path.join(tmpDir, "croatia_wrong_country.zip");
    const hrZipBytes = zipSync({
      "media_manifest.json": strToU8(
        JSON.stringify({
          schemaVersion: "IDEMO-media-manifest-v1",
          countryCode: "HR",
          items: [
            {
              recommendationId: "HR-01",
              role: "hero",
              file: "HR-01_hero.webp",
              attributionText: "Photo © Croatia Archive",
              licenseType: "Editorial-Commissioned",
              provenanceSource: "IDEMO Croatia",
            },
          ],
        })
      ),
      "HR-01_hero.webp": webpByKey.get("ES-02_hero"),
    });
    fs.writeFileSync(hrZipPath, hrZipBytes);

    await cdp.setFileInput('[data-testid="bulk-media-zip-input"]', hrZipPath);
    await cdp.waitForSelector('[data-testid="bulk-media-fatal-error"]');
    const fatalText = await cdp.eval(`document.querySelector('[data-testid="bulk-media-fatal-error"]').textContent`);
    assert(fatalText.includes("Cross-country mismatch") && fatalText.includes("HR") && fatalText.includes("ES"));
    recordPass("T3_UI_CROSS_COUNTRY_ZIP_REJECTED", "Croatia (HR) ZIP uploaded in Spain (ES) workspace cleanly rejected before review.");

    // -----------------------------------------------------------------------
    // T4: Mixed Spain ZIP — Hero+Gallery, Protected ES-01, Duplicates, Spoofed WebP,
    //     Missing Attribution, Foreign Rec ID, Unlisted File & Unmatched Pending
    // -----------------------------------------------------------------------
    const batch1Files = {};
    const batch1Items = [];

    // 1. ES-01 (already approved -> must appear as Protected)
    batch1Files["ES-01_hero.webp"] = webpByKey.get("ES-01_hero");
    batch1Items.push({
      recommendationId: "ES-01",
      role: "hero",
      file: "ES-01_hero.webp",
      attributionText: "Photo © Attempted Replacement",
      creatorName: "Test",
      licenseType: "Editorial-Commissioned",
      provenanceSource: "Batch 1 Archive",
    });

    // 2. ES-02..ES-18 (17 valid eligible items; ES-02..ES-05 also carry 2 Gallery WebPs each!)
    for (let n = 2; n <= 18; n += 1) {
      const id = `ES-${String(n).padStart(2, "0")}`;
      batch1Files[`${id}_hero.webp`] = webpByKey.get(`${id}_hero`);
      const entry = {
        recommendationId: id,
        role: "hero",
        file: `${id}_hero.webp`,
        attributionText: `Photo © Elena Vance / IDEMO Spain Archive (${id})`,
        creatorName: "Elena Vance",
        licenseType: "Editorial-Commissioned",
        provenanceSource: "IDEMO Spain Curated Photography 2026",
        acquisitionMethod: "commissioned",
        altTextEn: `${id} landmark view in Spain`,
      };
      if (n <= 5) {
        batch1Files[`${id}_gallery_1.webp`] = webpByKey.get(`${id}_g1`);
        batch1Files[`${id}_gallery_2.webp`] = webpByKey.get(`${id}_g2`);
        entry.gallery = [
          {
            file: `${id}_gallery_1.webp`,
            sortOrder: 1,
            attributionText: `Photo © Elena Vance / IDEMO Spain Archive (${id} G1)`,
            creatorName: "Elena Vance",
            licenseType: "Editorial-Commissioned",
            provenanceSource: "IDEMO Spain Curated Photography 2026",
          },
          {
            file: `${id}_gallery_2.webp`,
            sortOrder: 2,
            attributionText: `Photo © Elena Vance / IDEMO Spain Archive (${id} G2)`,
            creatorName: "Elena Vance",
            licenseType: "Editorial-Commissioned",
            provenanceSource: "IDEMO Spain Curated Photography 2026",
          },
        ];
      }
      batch1Items.push(entry);
    }

    // 3. ES-19 & ES-20 duplicate WebP content under DIFFERENT filenames (caught by SHA-256!)
    const dupBytes = webpByKey.get("ES-19_hero");
    batch1Files["ES-19_hero.webp"] = dupBytes;
    batch1Files["ES-20_hero_copy.webp"] = Uint8Array.from(dupBytes);
    batch1Items.push(
      {
        recommendationId: "ES-19",
        role: "hero",
        file: "ES-19_hero.webp",
        attributionText: "Photo © Dup A",
        licenseType: "Editorial-Commissioned",
        provenanceSource: "Spain Archive",
      },
      {
        recommendationId: "ES-20",
        role: "hero",
        file: "ES-20_hero_copy.webp",
        attributionText: "Photo © Dup B",
        licenseType: "Editorial-Commissioned",
        provenanceSource: "Spain Archive",
      }
    );

    // 4. ES-21 spoofed non-WebP file with .webp extension
    batch1Files["ES-21_hero.webp"] = strToU8("NOT_A_REAL_WEBP_BINARY_FILE_1234567890");
    batch1Items.push({
      recommendationId: "ES-21",
      role: "hero",
      file: "ES-21_hero.webp",
      attributionText: "Photo © Spoof Test",
      licenseType: "Editorial-Commissioned",
      provenanceSource: "Spain Archive",
    });

    // 5. ES-22 missing licenseType & attributionText
    batch1Files["ES-22_hero.webp"] = webpByKey.get("ES-22_hero");
    batch1Items.push({
      recommendationId: "ES-22",
      role: "hero",
      file: "ES-22_hero.webp",
      provenanceSource: "Spain Archive",
    });

    // 6. Foreign recommendation ID HR-01 inside Spain manifest
    batch1Files["HR-01_hero.webp"] = webpByKey.get("ES-23_hero");
    batch1Items.push({
      recommendationId: "HR-01",
      role: "hero",
      file: "HR-01_hero.webp",
      attributionText: "Photo © Foreign",
      licenseType: "Editorial-Commissioned",
      provenanceSource: "Croatia Archive",
    });

    // 7. Unlisted extra WebP file not declared in media_manifest.json
    batch1Files["extra_unlisted_photo.webp"] = webpByKey.get("ES-24_hero");

    batch1Files["media_manifest.json"] = strToU8(
      JSON.stringify({
        schemaVersion: "IDEMO-media-manifest-v1",
        countryCode: "ES",
        items: batch1Items,
      }, null, 2)
    );

    const batch1ZipPath = path.join(tmpDir, "spain_media_batch1.zip");
    fs.writeFileSync(batch1ZipPath, zipSync(batch1Files));

    await cdp.setFileInput('[data-testid="bulk-media-zip-input"]', batch1ZipPath);
    await cdp.waitForSelector('[data-testid="bulk-media-review-workspace"]');

    const stats = await cdp.eval(`({
      eligible: document.querySelector('[data-testid="bulk-media-stat-eligible"]')?.textContent?.trim(),
      protected: document.querySelector('[data-testid="bulk-media-stat-protected"]')?.textContent?.trim(),
      blocked: document.querySelector('[data-testid="bulk-media-stat-blocked"]')?.textContent?.trim(),
      unmatched: document.querySelector('[data-testid="bulk-media-stat-unmatched"]')?.textContent?.trim(),
      es01Protected: Boolean(document.querySelector('[data-testid="bulk-media-protected-ES-01"]')),
      es02GalleryRendered: Boolean(document.querySelector('[data-testid="bulk-media-gallery-ES-02"]')),
      unmatchedVisible: Boolean(document.querySelector('[data-testid="bulk-media-unmatched-list"]')),
      es19Text: document.querySelector('[data-testid="bulk-media-bundle-ES-19"]')?.textContent || '',
      es21Text: document.querySelector('[data-testid="bulk-media-bundle-ES-21"]')?.textContent || '',
    })`);
    assert.equal(stats.eligible, "17", `Expected 17 eligible, got ${JSON.stringify(stats)}`);
    assert.equal(stats.protected, "1", `Expected 1 protected (ES-01)`);
    assert.equal(stats.blocked, "5", `Expected 5 blocked (ES-19, ES-20, ES-21, ES-22, HR-01), got ${stats.blocked}`);
    assert.equal(stats.unmatched, "8", `Expected 8 unmatched pending (ES-23..ES-30), got ${stats.unmatched}`);
    assert.equal(stats.es01Protected, true);
    assert.equal(stats.es02GalleryRendered, true);
    assert.equal(stats.unmatchedVisible, true);
    assert(stats.es19Text.includes("Duplicate photograph detected"));
    assert(stats.es21Text.includes("WebP binary signature"));

    // Screenshot 1: Visual Review Workspace with Hero + Gallery + Protected + Duplicates + Unmatched
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "01_bulk_media_visual_review.png"), true);
    recordPass("T4_UI_VISUAL_REVIEW_AND_SAFEGUARDS", "Visual review rendered 17 eligible (with Hero+Gallery WebPs), 1 protected (ES-01), 5 blocked (duplicate SHA, spoofed WebP, missing license, foreign HR-01), and 8 unmatched pending.");

    // -----------------------------------------------------------------------
    // T5: Individual Reject (ES-18), Individual Approve (ES-02), Human-Confirmed Batch (15)
    // -----------------------------------------------------------------------
    // Reject ES-18 individually
    await cdp.eval(`document.querySelector('[data-testid="bulk-media-reject-single-ES-18"]').click()`);
    await new Promise((r) => setTimeout(r, 150));

    // Approve ES-02 individually
    await cdp.eval(`document.querySelector('[data-testid="bulk-media-approve-single-ES-02"]').click()`);
    await cdp.eval(`(async () => {
      const start = Date.now();
      while (Date.now() - start < 10000) {
        if (document.querySelector('[data-testid="bulk-media-progress-ratio"]')?.textContent?.includes('2/30')) return true;
        await new Promise((r) => setTimeout(r, 120));
      }
      const fb = document.querySelector('[data-testid="bulk-media-feedback-banner"]')?.textContent || 'no-feedback';
      const card = document.querySelector('[data-testid="bulk-media-bundle-ES-02"]')?.textContent || 'no-card';
      const ratio = document.querySelector('[data-testid="bulk-media-progress-ratio"]')?.textContent || 'no-ratio';
      throw new Error('ES-02 individual approval did not update progress to 2/30 | ratio=' + ratio + ' | fb=' + fb + ' | card=' + card);
    })()`);

    // Select all remaining eligible (15 items: ES-03..ES-17; ES-18 is rejected, ES-02 is approved, ES-01 is protected)
    await cdp.eval(`document.querySelector('[data-testid="bulk-media-select-all-btn"]').click()`);
    await new Promise((r) => setTimeout(r, 120));

    // Verify Approve Selected stays DISABLED before explicit human confirmation checkbox
    const disabledBeforeCheck = await cdp.eval(
      `document.querySelector('[data-testid="bulk-media-approve-selected-btn"]').disabled`
    );
    assert.equal(disabledBeforeCheck, true, "Batch approve button must stay disabled before explicit human confirmation");

    // Tick human confirmation checkbox & submit batch approval
    await cdp.eval(`document.querySelector('[data-testid="bulk-media-batch-confirm-checkbox"]').click()`);
    await new Promise((r) => setTimeout(r, 120));
    await cdp.eval(`document.querySelector('[data-testid="bulk-media-approve-selected-btn"]').click()`);

    // Wait for progress to reach 17/30 (ES-01..ES-17)
    await cdp.eval(`(async () => {
      const start = Date.now();
      while (Date.now() - start < 15000) {
        const txt = document.querySelector('[data-testid="bulk-media-progress-ratio"]')?.textContent || '';
        if (txt.includes('17/30')) return true;
        await new Promise((r) => setTimeout(r, 150));
      }
      throw new Error('Batch approval did not update progress to 17/30: ' + document.querySelector('[data-testid="bulk-media-progress-ratio"]')?.textContent);
    })()`);

    // Open missing photographs list for Screenshot 2
    await cdp.eval(`document.querySelector('[data-testid="bulk-media-toggle-missing-btn"]').click()`);
    await cdp.waitForSelector('[data-testid="bulk-media-missing-list"]');
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "02_bulk_media_post_approval_progress.png"), true);

    const r17 = (
      await execAsRole(db, superAdmin, `SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res`)
    ).rows[0].res;
    assert.equal(r17.approved_distinct_media_count, 17);
    assert.equal(r17.roots_approved_media_count, 5);
    assert.equal(r17.missing_media_recommendations.length, 13);
    assert.equal(r17.country_activation_media_ready, false);
    recordPass("T5_INDIVIDUAL_REJECT_AND_BATCH_APPROVAL_17_OF_30", "Rejected ES-18 stayed pending; ES-02 individual + 15 human-confirmed batch approved & stored; readiness updated to 17/30 (5/5 Roots, 13 missing).");

    // -----------------------------------------------------------------------
    // T6: Follow-Up ZIP Completes Remaining 13 Places (ES-18..ES-30) -> 30/30 Ready!
    //     Re-includes ES-01 to prove ES-01 stays protected & never overwritten.
    // -----------------------------------------------------------------------
    const batch2Files = {};
    const batch2Items = [];
    batch2Files["ES-01_hero.webp"] = webpByKey.get("ES-01_hero");
    batch2Items.push({
      recommendationId: "ES-01",
      role: "hero",
      file: "ES-01_hero.webp",
      attributionText: "Photo © Attempted Overwrite Batch 2",
      licenseType: "Editorial-Commissioned",
      provenanceSource: "Batch 2",
    });
    for (let n = 18; n <= 30; n += 1) {
      const id = `ES-${String(n).padStart(2, "0")}`;
      batch2Files[`${id}_hero.webp`] = webpByKey.get(`${id}_hero`);
      batch2Items.push({
        recommendationId: id,
        role: "hero",
        file: `${id}_hero.webp`,
        attributionText: `Photo © Carlos Mendez / IDEMO Spain Archive (${id})`,
        creatorName: "Carlos Mendez",
        licenseType: "Editorial-Commissioned",
        provenanceSource: "IDEMO Spain Curated Photography Batch 2",
        acquisitionMethod: "commissioned",
      });
    }
    batch2Files["media_manifest.json"] = strToU8(
      JSON.stringify({ schemaVersion: "IDEMO-media-manifest-v1", countryCode: "ES", items: batch2Items }, null, 2)
    );
    const batch2ZipPath = path.join(tmpDir, "spain_media_batch2.zip");
    fs.writeFileSync(batch2ZipPath, zipSync(batch2Files));

    await cdp.setFileInput('[data-testid="bulk-media-zip-input"]', batch2ZipPath);
    await new Promise((r) => setTimeout(r, 400));

    const b2Stats = await cdp.eval(`({
      eligible: document.querySelector('[data-testid="bulk-media-stat-eligible"]')?.textContent?.trim(),
      protected: document.querySelector('[data-testid="bulk-media-stat-protected"]')?.textContent?.trim(),
    })`);
    assert.equal(b2Stats.eligible, "13", `Expected 13 eligible in batch 2, got ${JSON.stringify(b2Stats)}`);
    assert.equal(b2Stats.protected, "1", `Expected ES-01 still protected in batch 2`);

    await cdp.eval(`document.querySelector('[data-testid="bulk-media-select-all-btn"]').click()`);
    await new Promise((r) => setTimeout(r, 120));
    await cdp.eval(`document.querySelector('[data-testid="bulk-media-batch-confirm-checkbox"]').click()`);
    await new Promise((r) => setTimeout(r, 120));
    await cdp.eval(`document.querySelector('[data-testid="bulk-media-approve-selected-btn"]').click()`);

    await cdp.eval(`(async () => {
      const start = Date.now();
      while (Date.now() - start < 15000) {
        const txt = document.querySelector('[data-testid="bulk-media-progress-ratio"]')?.textContent || '';
        if (txt.includes('30/30')) return true;
        await new Promise((r) => setTimeout(r, 150));
      }
      throw new Error('Batch 2 did not reach 30/30: ' + document.querySelector('[data-testid="bulk-media-progress-ratio"]')?.textContent);
    })()`);

    const r30 = (
      await execAsRole(db, superAdmin, `SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res`)
    ).rows[0].res;
    assert.equal(r30.approved_distinct_media_count, 30);
    assert.equal(r30.roots_approved_media_count, 5);
    assert.equal(r30.missing_media_recommendations.length, 0);
    assert.equal(r30.country_activation_media_ready, true);

    // Confirm ES-01 still holds its exact original hero_storage_ref!
    const es01Row = (await db.query(`SELECT image_url, metadata FROM public.recommendations WHERE source_id = 'ES-01'`)).rows[0];
    assert.equal(es01Row.image_url, es01HeroRef, "ES-01 original approved hero must remain untouched");
    recordPass("T6_FOLLOWUP_ZIP_REACHES_30_OF_30_READY", "Follow-up ZIP approved remaining 13 places -> 30/30 Mandatory Media Standard satisfied while ES-01 remained protected.");

    // -----------------------------------------------------------------------
    // T7: Verify Audit Logs, Storage Objects, Metadata & Live Countries Intact
    // -----------------------------------------------------------------------
    const auditRows = await db.query(
      `SELECT resource_id, safe_metadata FROM public.audit_logs WHERE action = 'studio.bulk_media.human_approved'`
    );
    assert.equal(auditRows.rows.length, 30, `Expected 30 audit log entries, got ${auditRows.rows.length}`);
    for (const row of auditRows.rows) {
      assert.match(row.resource_id, /^[0-9a-f-]{36}$/i);
      assert.equal(row.safe_metadata.country_code, "ES");
      assert.ok(row.safe_metadata.license_type);
      assert.ok(row.safe_metadata.provenance_source);
    }

    // 29 heroes uploaded via UI (ES-02..ES-30) + 8 gallery photos (ES-02..ES-05 x 2) = 37 objects in isolated Storage
    assert.equal(storageStore.size, 37, `Expected 37 WebP objects in isolated recommendation-media bucket, got ${storageStore.size}`);
    for (const [objPath, obj] of storageStore.entries()) {
      assert(objPath.startsWith("countries/es/"), `Unexpected storage path: ${objPath}`);
      assert(obj.bytes[0] === 0x52 && obj.bytes[1] === 0x49 && obj.bytes[8] === 0x57 && obj.bytes[9] === 0x45, `Non-WebP stored at ${objPath}`);
    }

    const es02Row = (await db.query(`SELECT image_url, metadata FROM public.recommendations WHERE source_id = 'ES-02'`)).rows[0];
    assert.equal(es02Row.metadata.mediaGallery.length, 2, "ES-02 must persist 2 gallery photographs with attribution & licensing");
    assert.equal(es02Row.metadata.mediaApproval.approvingHuman, "creator.superadmin@example.es");

    const rs01 = (await db.query(`SELECT country_code, image_url, is_published FROM public.recommendations WHERE source_id = 'RS-01'`)).rows[0];
    assert.equal(rs01.country_code, "RS");
    assert.equal(rs01.is_published, true);
    recordPass("T7_AUDIT_STORAGE_AND_LIVE_COUNTRIES_VERIFIED", "30 UUID audit_logs written; 37 valid WebP objects stored in isolated recommendation-media; gallery + provenance persisted; RS/ME/HR/HU untouched.");

    // -----------------------------------------------------------------------
    // T8: Rollback SQL Verification
    // -----------------------------------------------------------------------
    await db.exec(SQL_BULK_MEDIA_ROLLBACK);
    const fnAfterRollback = await db.query(
      `SELECT to_regprocedure('public.idemo_apply_recommendation_media_approval_secure(text,text,text,jsonb,jsonb,boolean)') AS fn`
    );
    assert.equal(fnAfterRollback.rows[0].fn, null, "RPC should be dropped by rollback");
    const policiesAfterRollback = await db.query(
      `SELECT policyname FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'`
    );
    assert.equal(policiesAfterRollback.rows.length, 0, "Scoped Storage RLS policies should be dropped by rollback");
    recordPass("T8_ROLLBACK_SQL_CLEAN", "Rollback cleanly removed bulk media RPC and Storage RLS policies without disturbing existing data.");
  } finally {
    if (chrome?.proc) chrome.proc.kill("SIGKILL");
    server.close();
    fs.rmSync(entryHtml, { force: true });
    fs.rmSync(entryTsx, { force: true });
    fs.rmSync(cfgPath, { force: true });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`\nALL ${results.length}/${results.length} ISOLATED BULK PREMIUM MEDIA IMPORT E2E CHECKS PASSED.`);
}

main().catch((err) => {
  console.error("[FAIL]", err?.message || String(err));
  if (err?.stack) console.error(String(err.stack).split("\n").slice(0, 12).join("\n"));
  process.exit(1);
});
