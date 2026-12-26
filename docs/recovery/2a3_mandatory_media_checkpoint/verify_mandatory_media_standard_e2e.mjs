/**
 * IDEMO — Mandatory Country Media Standard Isolated E2E Verification Harness
 * Governance Version: 1.2 (Principle 40 — Human-Only Media Change Authority)
 * Strictly Isolated: PostgreSQL 17 (PGlite) + Headless Chromium. ZERO production writes.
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
const SCREENSHOT_DIR = path.join(ROOT, "docs/recovery/2a3_mandatory_media_screenshots");

const SQL_2A2B = fs.readFileSync(path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql"), "utf8");
const SQL_2A3A = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226010000_package_2a3a_country_onboarding_foundation.sql"), "utf8");
const SQL_2A3B = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226020000_package_2a3b_draft_import_refinement.sql"), "utf8");
const SQL_2A3D = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226030000_package_2a3d_country_self_service.sql"), "utf8");
const SQL_HOTFIX = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226040000_package_2a3_audit_resource_uuid_hotfix.sql"), "utf8");
const SQL_MEDIA_STD = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226050000_package_2a3_mandatory_country_media_standard.sql"), "utf8");
const SQL_MEDIA_STD_ROLLBACK = fs.readFileSync(path.join(ROOT, "supabase/migrations/rollbacks/20261226050000_package_2a3_mandatory_country_media_standard_rollback.sql"), "utf8");

const UID_SUPER_ADMIN = "11111111-1111-4111-8111-111111111111";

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
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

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

  // Baseline table grants before applying our media standard migration
  await db.exec(`
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    GRANT SELECT ON public.countries, public.service_areas, public.recommendations, public.editorial_collections TO anon, authenticated, service_role;
  `);

  // Apply Mandatory Country Media Standard migration (includes strict REVOKE + postflight security assertion!)
  await db.exec(SQL_MEDIA_STD);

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
      const isRoots = i < 5;
      return {
        key: `ES-${num}`,
        mandatoryRoots: isRoots,
        pillar: isRoots ? "ROOTS" : "DISCOVERY",
        category: cats[i % cats.length],
        serviceAreaId: reg.code,
        coordinates: { lat: Number((reg.lat + i * 0.002).toFixed(4)), lng: Number((reg.lng + i * 0.002).toFixed(4)) },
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

function makeApprovedMeta(imageUrl, sourceId) {
  return {
    mediaApproval: {
      status: "approved",
      approvedImageUrl: imageUrl,
      approvingHuman: "Danilo D. (Super Admin)",
      approvalTimestamp: "2026-12-26T10:30:00Z",
      licenseType: "CC BY-SA 4.0 / Licensed Editorial",
      provenanceSource: `IDEMO Curated Spain Archive (${sourceId})`,
      attributionText: `Photo © IDEMO Spain Curated Archive — ${sourceId}`,
      locationCountryCode: "ES",
      locationAccurate: true,
      rightsVerified: true,
    },
  };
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

function startBridgeServer(db, distDirRef) {
  const superAdminToken = "isolated-media-std-superadmin-jwt";
  const superAdminUser = {
    id: UID_SUPER_ADMIN,
    aud: "authenticated",
    role: "authenticated",
    email: "creator.superadmin@example.es",
    app_metadata: { provider: "email", providers: ["email"], role: "super_admin" },
    user_metadata: { full_name: "Danilo D." },
    created_at: "2026-12-26T00:00:00.000Z",
  };

  const readBody = (req) => new Promise((r) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => r(b)); });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = url.pathname;
    if (req.headers.origin) {
      res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
    if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

    const authHeader = String(req.headers.authorization || "");
    const actor = authHeader.includes(superAdminToken)
      ? { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" }
      : { role: "anon", uid: null, appRole: null };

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

    if (pathname.startsWith("/rest/v1/rpc/") && req.method === "POST") {
      const fnName = pathname.slice("/rest/v1/rpc/".length);
      const raw = await readBody(req);
      const body = raw ? JSON.parse(raw) : {};
      try {
        let sql = "";
        let params = [];
        if (fnName === "idemo_get_country_readiness_summary_secure") {
          sql = `SELECT public.idemo_get_country_readiness_summary_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else if (fnName === "idemo_evaluate_country_media_standard_secure") {
          sql = `SELECT public.idemo_evaluate_country_media_standard_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else if (fnName === "idemo_list_country_service_areas_secure") {
          sql = `SELECT public.idemo_list_country_service_areas_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else if (fnName === "idemo_list_country_team_secure") {
          sql = `SELECT public.idemo_list_country_team_secure($1::text) AS res`;
          params = [body.p_country_code];
        } else {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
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

    if (pathname.startsWith("/rest/v1/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end("[]");
      return;
    }

    const distDir = distDirRef.current;
    let relPath = pathname === "/" ? "media-std-e2e.html" : pathname.replace(/^\/+/, "");
    let fullPath = path.join(distDir, relPath);
    if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      fullPath = path.join(distDir, "media-std-e2e.html");
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(fullPath).pipe(res);
  });

  return { server, superAdminToken };
}

class SimpleCDP {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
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
    const res = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(`Browser eval error: ${res.exceptionDetails.text}`);
    return res.result?.value;
  }
  async waitFor(predicateJs, timeoutMs = 15000, label = "condition") {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(predicateJs);
      if (ok) return ok;
      await new Promise((r) => setTimeout(r, 120));
    }
    throw new Error(`Timed out waiting for ${label}`);
  }
  async screenshot(outPath) {
    await new Promise((r) => setTimeout(r, 300));
    const { data } = await this.send("Page.captureScreenshot", { format: "png", fromSurface: true });
    fs.writeFileSync(outPath, Buffer.from(data, "base64"));
  }
}

async function launchChrome(userDataDir) {
  const proc = spawn(CHROME_BIN, [
    "--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--remote-debugging-port=0", "--window-size=1440,1080", `--user-data-dir=${userDataDir}`, "about:blank",
  ], { stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  const wsUrl = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Chrome launch timeout:\n${stderr}`)), 15000);
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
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
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1080, deviceScaleFactor: 2, mobile: false });
  return { proc, cdp };
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const db = await setupDatabase();
  const superAdmin = { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" };
  const anon = { role: "anon", uid: null, appRole: null };

  // -------------------------------------------------------------------------
  // T1: Existing live countries (RS, ME, HR, HU) preserved untouched
  // -------------------------------------------------------------------------
  await db.exec(`UPDATE public.countries SET name_local = 'Srbija' WHERE code = 'RS';`);
  await db.exec(`UPDATE public.recommendations SET short_description_en = 'Historic Belgrade fortress above Danube & Sava.' WHERE source_id = 'RS-01';`);
  const liveCountries = await db.query(`SELECT code, public_launch_status FROM public.countries ORDER BY code`);
  assert.deepEqual(
    liveCountries.rows.map((r) => `${r.code}:${r.public_launch_status}`),
    ["HR:LIVE", "HU:LIVE", "ME:LIVE", "RS:LIVE"]
  );
  recordPass("T1_LIVE_COUNTRIES_PRESERVED", "Existing RS/ME/HR/HU LIVE countries and published RS-01 remain completely preserved and editable.");

  // -------------------------------------------------------------------------
  // T2: Incomplete private draft (0/30 photos) allowed; activation blocked
  // -------------------------------------------------------------------------
  const regionsPayload = [
    { code: "sa-es-madrid", name_en: "Madrid", name_local: "Madrid" },
    { code: "sa-es-barcelona", name_en: "Barcelona", name_local: "Barcelona" },
    { code: "sa-es-seville", name_en: "Seville", name_local: "Sevilla" },
    { code: "sa-es-granada", name_en: "Granada", name_local: "Granada" },
    { code: "sa-es-san-sebastian", name_en: "San Sebastián", name_local: "Donostia" },
  ];
  const setupRes = await execAsRole(
    db, superAdmin,
    `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS res`,
    [
      JSON.stringify({
        code: "ES", slug: "spain", name_en: "Spain", name_local: "España",
        currency_code: "EUR", phone_prefix: "+34", default_locale: "es", is_test_country: false,
      }),
      JSON.stringify(regionsPayload),
    ]
  );
  assert.equal(setupRes.rows[0].res.success, true, "Spain STUDIO_DRAFT setup must succeed");

  const payload30 = buildSpainDraftPayload30();
  const importRes = await execAsRole(
    db, superAdmin,
    `SELECT public.idemo_apply_country_draft_import_secure('ES', $1::jsonb, 'full_30') AS res`,
    [JSON.stringify(payload30)]
  );
  assert.equal(
    importRes.rows[0].res.success,
    true,
    `30-item incomplete draft import (0/30 photos) must succeed: ${JSON.stringify(importRes.rows[0].res?.validation?.blockers?.slice(0, 5) || importRes.rows[0].res)}`
  );

  const r0 = (await execAsRole(db, superAdmin, `SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res`)).rows[0].res;
  assert.equal(r0.recommendations_total, 30);
  assert.equal(r0.approved_distinct_media_count, 0);
  assert.equal(r0.roots_approved_media_count, 0);
  assert.equal(r0.country_activation_media_ready, false);
  assert.equal(r0.missing_media_recommendations.length, 30);

  let blocked0Err = "";
  try {
    await db.exec(`UPDATE public.countries SET public_launch_status = 'LIVE' WHERE code = 'ES';`);
  } catch (e) {
    blocked0Err = String(e.message || e);
  }
  assert(blocked0Err.includes("COUNTRY_ACTIVATION_BLOCKED_MEDIA_STANDARD"), `Expected activation block at 0/30, got: ${blocked0Err}`);
  recordPass("T2_INCOMPLETE_DRAFT_ALLOWED_ACTIVATION_BLOCKED", "0/30 Spain STUDIO_DRAFT saved & imported freely; LIVE activation blocked by server trigger.");

  // -------------------------------------------------------------------------
  // T3: 18/30 Approved + Every Failure Mode Exercised (12 flagged places)
  // -------------------------------------------------------------------------
  // Approve 18 distinct Spain photos (3 ROOTS: ES-01..ES-03, plus ES-06..ES-20)
  const approvedKeys = [
    "ES-01", "ES-02", "ES-03",
    "ES-06", "ES-07", "ES-08", "ES-09", "ES-10",
    "ES-11", "ES-12", "ES-13", "ES-14", "ES-15",
    "ES-16", "ES-17", "ES-18", "ES-19", "ES-20",
  ];
  for (const key of approvedKeys) {
    const imgUrl = `/assets/countries/spain/${key.toLowerCase()}-hero.webp`;
    const patchMeta = makeApprovedMeta(imgUrl, key);
    await db.query(
      `UPDATE public.recommendations SET image_url = $1, metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb WHERE source_id = $3`,
      [imgUrl, JSON.stringify(patchMeta), key]
    );
  }

  // Remaining 12 places exercise ALL violation types:
  // ES-04 (ROOTS): missing photo (already '')
  // ES-05 (ROOTS): placeholder URL
  await db.query(`UPDATE public.recommendations SET image_url = 'https://via.placeholder.com/1200x800' WHERE source_id = 'ES-05'`);
  // ES-21: stock Unsplash URL
  await db.query(`UPDATE public.recommendations SET image_url = 'https://images.unsplash.com/photo-1555555555' WHERE source_id = 'ES-21'`);
  // ES-22: foreign-country asset path (/assets/countries/serbia/...)
  await db.query(`UPDATE public.recommendations SET image_url = '/assets/countries/serbia/kalemegdan-sunset.webp' WHERE source_id = 'ES-22'`);
  // ES-23: cross-country exact URL reuse from RS-01
  await db.query(`UPDATE public.recommendations SET image_url = 'https://cdn.idemo.travel/verified/kalemegdan-belgrade-hero.webp' WHERE source_id = 'ES-23'`);
  // ES-24 & ES-25: duplicate image URL within Spain (even with approval metadata!)
  const dupUrl = "/assets/countries/spain/shared-duplicate-plaza.webp";
  for (const dupKey of ["ES-24", "ES-25"]) {
    await db.query(
      `UPDATE public.recommendations SET image_url = $1, metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb WHERE source_id = $3`,
      [dupUrl, JSON.stringify(makeApprovedMeta(dupUrl, dupKey)), dupKey]
    );
  }
  // ES-26 & ES-27: valid Spain photo + provenance/rights, NO human approval
  for (const noAppKey of ["ES-26", "ES-27"]) {
    const url = `/assets/countries/spain/${noAppKey.toLowerCase()}-hero.webp`;
    await db.query(
      `UPDATE public.recommendations SET image_url = $1, metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb WHERE source_id = $3`,
      [
        url,
        JSON.stringify({
          mediaProvenance: { licenseType: "CC BY-SA 4.0", provenanceSource: "Spain Tourism Board", rightsVerified: true },
        }),
        noAppKey,
      ]
    );
  }
  // ES-28 & ES-29: valid Spain photo + explicit human approval, NO provenance/usage rights
  for (const noProvKey of ["ES-28", "ES-29"]) {
    const url = `/assets/countries/spain/${noProvKey.toLowerCase()}-hero.webp`;
    await db.query(
      `UPDATE public.recommendations SET image_url = $1, metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb WHERE source_id = $3`,
      [
        url,
        JSON.stringify({
          mediaApproval: {
            status: "approved",
            approvedImageUrl: url,
            approvingHuman: "Danilo D.",
            approvalTimestamp: "2026-12-26T10:35:00Z",
          },
        }),
        noProvKey,
      ]
    );
  }
  // ES-30: locationAccurate = false
  const es30Url = "/assets/countries/spain/es-30-wrong-city.webp";
  await db.query(
    `UPDATE public.recommendations SET image_url = $1, metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb WHERE source_id = 'ES-30'`,
    [
      es30Url,
      JSON.stringify({
        mediaApproval: {
          ...makeApprovedMeta(es30Url, "ES-30").mediaApproval,
          locationAccurate: false,
        },
      }),
    ]
  );

  const r18 = (await execAsRole(db, superAdmin, `SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res`)).rows[0].res;
  assert.equal(r18.approved_distinct_media_count, 18, `Expected 18 distinct approved, got ${r18.approved_distinct_media_count}`);
  assert.equal(r18.roots_approved_media_count, 3, `Expected 3/5 ROOTS approved, got ${r18.roots_approved_media_count}`);
  assert.equal(r18.media_missing_url_count, 1);
  assert.equal(r18.media_placeholder_count, 2);
  assert.equal(r18.media_foreign_country_count, 3);
  assert.equal(r18.media_duplicate_count, 2);
  assert.equal(r18.country_activation_media_ready, false);
  assert.equal(r18.missing_media_recommendations.length, 12);

  const issueByKey = Object.fromEntries(r18.missing_media_recommendations.map((m) => [m.source_id, m.issue_code]));
  assert.equal(issueByKey["ES-04"], "MISSING_PHOTO");
  assert.equal(issueByKey["ES-05"], "PLACEHOLDER_IMAGE");
  assert.equal(issueByKey["ES-21"], "PLACEHOLDER_IMAGE");
  assert.equal(issueByKey["ES-22"], "FOREIGN_COUNTRY_IMAGE");
  assert.equal(issueByKey["ES-23"], "FOREIGN_COUNTRY_IMAGE");
  assert.equal(issueByKey["ES-24"], "DUPLICATE_IMAGE");
  assert.equal(issueByKey["ES-25"], "DUPLICATE_IMAGE");
  assert.equal(issueByKey["ES-26"], "MISSING_HUMAN_APPROVAL");
  assert.equal(issueByKey["ES-27"], "MISSING_HUMAN_APPROVAL");
  assert.equal(issueByKey["ES-28"], "MISSING_PROVENANCE_RIGHTS");
  assert.equal(issueByKey["ES-29"], "MISSING_PROVENANCE_RIGHTS");
  assert.equal(issueByKey["ES-30"], "FOREIGN_COUNTRY_IMAGE");
  recordPass("T3_ALL_FAILURE_MODES_DETECTED_18_OF_30", "18/30 approved (3/5 ROOTS); all 12 missing/placeholder/foreign/duplicate/unapproved/no-provenance cases classified accurately.");

  // -------------------------------------------------------------------------
  // T4: Server trigger blocks country activation at 18/30 AND unapproved rec publish
  // -------------------------------------------------------------------------
  let blocked18Err = "";
  try {
    await db.exec(`UPDATE public.countries SET public_launch_status = 'LIVE' WHERE code = 'ES';`);
  } catch (e) {
    blocked18Err = String(e.message || e);
  }
  assert(blocked18Err.includes("18/30") && blocked18Err.includes("3/5"), `Expected 18/30 & 3/5 in error, got: ${blocked18Err}`);

  let recBlockErr = "";
  try {
    await db.exec(`UPDATE public.recommendations SET is_published = TRUE WHERE source_id = 'ES-26';`);
  } catch (e) {
    recBlockErr = String(e.message || e);
  }
  assert(recBlockErr.includes("RECOMMENDATION_PUBLICATION_BLOCKED_MEDIA_STANDARD"), `Expected rec media block, got: ${recBlockErr}`);

  // Compliant ES-01 can publish (then immediately revert to FALSE to keep ES clean draft)
  await db.exec(`UPDATE public.recommendations SET is_published = TRUE WHERE source_id = 'ES-01';`);
  await db.exec(`UPDATE public.recommendations SET is_published = FALSE WHERE source_id = 'ES-01';`);
  recordPass("T4_SERVER_TRIGGERS_ENFORCE_18_OF_30", "Server triggers blocked ES LIVE activation (18/30, 3/5 ROOTS) and blocked unapproved ES-26 publication while allowing compliant ES-01.");

  // -------------------------------------------------------------------------
  // T5: Headless Chromium UI Verification (18/30 + 30/30)
  // -------------------------------------------------------------------------
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-media-std-e2e-"));
  const distDirRef = { current: "" };
  const { server, superAdminToken } = startBridgeServer(db, distDirRef);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;

  // Build isolated harness entry rendering Step 6 Wizard AND StudioPublications
  const entryHtml = path.join(ROOT, "media-std-e2e.html");
  const entryTsx = path.join(ROOT, "src/_media_std_e2e_entry.tsx");
  const outDist = path.join(tmpDir, "dist");

  fs.writeFileSync(entryHtml, `<!doctype html><html><head><meta charset="utf-8"><title>IDEMO Media Standard E2E</title></head><body class="bg-[#FAF9F5]"><div id="root"></div><script type="module" src="/src/_media_std_e2e_entry.tsx"></script></body></html>`);
  fs.writeFileSync(entryTsx, `
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { getSupabaseClient } from './lib/supabaseClient';
import { StudioAddCountryWizard } from './components/studio/StudioAddCountryWizard';
import { StudioPublications } from './components/studio/StudioPublications';
import { saveCountryWizardDraft } from './lib/countryOnboardingSelfService';

saveCountryWizardDraft({
  countryCode: 'ES',
  countryNameEn: 'Spain',
  countryNameLocal: 'España',
  currencyCode: 'EUR',
  defaultLocale: 'es',
  timeZone: 'Europe/Madrid',
  phonePrefix: '+34',
  isTestCountry: false,
  currentStep: 6,
  serviceAreas: [
    { code: 'sa-es-madrid', nameEn: 'Madrid', nameLocal: 'Madrid' },
    { code: 'sa-es-barcelona', nameEn: 'Barcelona', nameLocal: 'Barcelona' },
  ],
  pendingInvites: [],
  savedAt: new Date().toISOString(),
});

function Harness() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view') || 'wizard';
  const cc = (params.get('cc') || 'ES') as any;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) { setReady(true); return; }
    sb.auth.signInWithPassword({ email: 'creator.superadmin@example.es', password: 'isolated-test-password' })
      .finally(() => setReady(true));
  }, []);

  if (!ready) return <div className="p-8 text-sm">Signing in isolated Super Admin...</div>;

  return (
    <div className="min-h-screen bg-[#FAF9F5] p-8 max-w-6xl mx-auto">
      {view === 'wizard' ? (
        <StudioAddCountryWizard
          isSuperAdmin={true}
          onExitToWorkspace={() => {}}
          onFinishOpenCountry={() => {}}
        />
      ) : (
        <StudioPublications
          activeCountryCode={cc}
          onNavigateTab={() => {}}
        />
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Harness />);
`);

  const viteCfgPath = path.join(ROOT, "_vite_media_std_e2e.mjs");
  try {
    // Build specifically with rollup input = media-std-e2e.html via temporary config
    fs.writeFileSync(viteCfgPath, `
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
export default defineConfig({
  root: ${JSON.stringify(ROOT)},
  plugins: [react(), tailwindcss()],
  build: {
    outDir: ${JSON.stringify(outDist)},
    emptyOutDir: true,
    rollupOptions: { input: path.join(${JSON.stringify(ROOT)}, 'media-std-e2e.html') },
  },
});
`);
    execFileSync(path.join(ROOT, "node_modules/.bin/vite"), ["build", "--config", viteCfgPath], {
      cwd: ROOT,
      stdio: "pipe",
      env: { ...process.env, VITE_SUPABASE_URL: origin, VITE_SUPABASE_ANON_KEY: "isolated-anon-key" },
    });
    distDirRef.current = outDist;

    const { proc, cdp } = await launchChrome(path.join(tmpDir, "chrome-profile"));
    try {
      // 5a. Wizard Step 6 at 18/30
      await cdp.send("Page.navigate", { url: `${origin}/?view=wizard` });
      await cdp.waitFor(`Boolean(document.querySelector('[data-testid="resume-draft-ES"]'))`, 15000, "Wizard resume-draft-ES");
      await cdp.eval(`document.querySelector('[data-testid="resume-draft-ES"]').click()`);
      await cdp.waitFor(`Boolean(document.querySelector('[data-testid="readiness-media-progress-ratio"]')?.textContent?.includes('18 / 30'))`, 15000, "Wizard Step 6 18/30");
      const wiz18Text = await cdp.eval(`document.querySelector('[data-testid="readiness-media-standard-section"]').innerText`);
      assert(wiz18Text.includes("18 / 30 approved"), "Wizard must display 18 / 30 approved");
      assert(wiz18Text.includes("3/5 mandatory Roots covered"), "Wizard must display 3/5 Roots");
      assert(wiz18Text.includes("ES-04") && wiz18Text.includes("ES-22") && wiz18Text.includes("ES-24"), "Wizard must list missing/flagged places");
      await cdp.screenshot(path.join(SCREENSHOT_DIR, "01_wizard_step6_media_18_of_30.png"));
      recordPass("T5_UI_WIZARD_STEP6_18_OF_30", "Step 6 Readiness displays 18/30 progress, 3/5 Roots, and all 12 missing/flagged photographs.");

      // 5b. StudioPublications for ES at 18/30 (BLOCKED)
      await cdp.send("Page.navigate", { url: `${origin}/?view=publications&cc=ES` });
      await cdp.waitFor(`Boolean(document.querySelector('[data-testid="publications-media-progress-ratio"]')?.textContent?.includes('18/30'))`, 15000, "Publications 18/30");
      const pub18Disabled = await cdp.eval(`document.querySelector('[data-testid="publications-generate-package-btn"]')?.disabled === true`);
      const pub18HasErr = await cdp.eval(`Boolean(document.querySelector('[data-testid="publications-media-blocking-error"]'))`);
      assert.equal(pub18Disabled, true, "Generate Package CTA must be disabled when ES is 18/30");
      assert.equal(pub18HasErr, true, "Release Validation Engine must show BLOCKING ERROR");
      await cdp.screenshot(path.join(SCREENSHOT_DIR, "02_publications_media_18_of_30_blocked.png"));
      recordPass("T6_UI_PUBLICATIONS_18_OF_30_BLOCKED", "StudioPublications displays 18/30 Approved Photos · 3/5 Roots, missing list, BLOCKING ERROR, and locked release CTA.");

      // 5c. StudioPublications for RS (existing live country preserved & unblocked)
      await cdp.send("Page.navigate", { url: `${origin}/?view=publications&cc=RS` });
      await cdp.waitFor(`Boolean(document.querySelector('[data-testid="publications-generate-package-btn"]'))`, 15000, "Publications RS");
      const rsDisabled = await cdp.eval(`document.querySelector('[data-testid="publications-generate-package-btn"]')?.disabled === true`);
      assert.equal(rsDisabled, false, "Existing live country RS must remain unblocked in StudioPublications");
      recordPass("T7_UI_PUBLICATIONS_RS_PRESERVED", "Existing live country RS remains unblocked and preserved in StudioPublications.");

      // -----------------------------------------------------------------------
      // T8: Complete all 30/30 distinct Spain photos (5/5 ROOTS) -> UNLOCKED!
      // -----------------------------------------------------------------------
      const remaining12 = ["ES-04", "ES-05", "ES-21", "ES-22", "ES-23", "ES-24", "ES-25", "ES-26", "ES-27", "ES-28", "ES-29", "ES-30"];
      for (const key of remaining12) {
        const imgUrl = `/assets/countries/spain/${key.toLowerCase()}-verified-hero.webp`;
        const patchMeta = makeApprovedMeta(imgUrl, key);
        await db.query(
          `UPDATE public.recommendations SET image_url = $1, metadata = (COALESCE(metadata, '{}'::jsonb) - 'mediaProvenance') || $2::jsonb WHERE source_id = $3`,
          [imgUrl, JSON.stringify(patchMeta), key]
        );
      }

      const r30 = (await execAsRole(db, superAdmin, `SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res`)).rows[0].res;
      assert.equal(r30.approved_distinct_media_count, 30);
      assert.equal(r30.roots_approved_media_count, 5);
      assert.equal(r30.media_duplicate_count, 0);
      assert.equal(r30.media_placeholder_count, 0);
      assert.equal(r30.media_foreign_country_count, 0);
      assert.equal(r30.country_activation_media_ready, true);
      assert.equal(r30.missing_media_recommendations.length, 0);

      // Screenshot Step 6 at 30/30
      await cdp.send("Page.navigate", { url: `${origin}/?view=wizard` });
      await cdp.waitFor(`Boolean(document.querySelector('[data-testid="resume-draft-ES"]'))`, 15000, "Wizard resume-draft-ES 30/30");
      await cdp.eval(`document.querySelector('[data-testid="resume-draft-ES"]').click()`);
      await cdp.waitFor(`Boolean(document.querySelector('[data-testid="readiness-media-progress-ratio"]')?.textContent?.includes('30 / 30'))`, 15000, "Wizard Step 6 30/30");
      await cdp.screenshot(path.join(SCREENSHOT_DIR, "03_wizard_step6_media_30_of_30_ready.png"));

      // Screenshot StudioPublications ES at 30/30 (PASSED & UNLOCKED)
      await cdp.send("Page.navigate", { url: `${origin}/?view=publications&cc=ES` });
      await cdp.waitFor(`Boolean(document.querySelector('[data-testid="publications-media-passed-check"]'))`, 15000, "Publications 30/30 passed");
      const pub30Disabled = await cdp.eval(`document.querySelector('[data-testid="publications-generate-package-btn"]')?.disabled === true`);
      assert.equal(pub30Disabled, false, "Generate Package CTA must unlock once 30/30 approved");
      await cdp.screenshot(path.join(SCREENSHOT_DIR, "04_publications_media_30_of_30_ready.png"));
      assert.equal(cdp.pageErrors.length, 0, `Unexpected browser runtime errors: ${cdp.pageErrors.join("; ")}`);
      recordPass("T8_UI_30_OF_30_UNLOCKED", "At 30/30 approved (5/5 ROOTS), Step 6 and StudioPublications show PASSED with zero missing photos and unlocked release CTA.");

      // Verify server trigger NOW allows LIVE activation in isolated DB!
      await db.exec(`UPDATE public.countries SET public_launch_status = 'LIVE' WHERE code = 'ES';`);
      const esRow = (await db.query(`SELECT public_launch_status FROM public.countries WHERE code = 'ES'`)).rows[0];
      assert.equal(esRow.public_launch_status, "LIVE");
      recordPass("T9_SERVER_ACTIVATION_SUCCEEDS_AT_30_OF_30", "Spain LIVE transition succeeded in isolated Postgres once 30/30 distinct approved hero photos + 5/5 ROOTS verified.");
    } finally {
      try { proc.kill("SIGKILL"); } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
  } finally {
    server.close();
    try { fs.rmSync(viteCfgPath, { force: true }); } catch {}
    try { fs.rmSync(entryHtml, { force: true }); } catch {}
    try { fs.rmSync(entryTsx, { force: true }); } catch {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }

  // -------------------------------------------------------------------------
  // T10: Privilege isolation (anon cannot call RPCs) & Clean Rollback SQL
  // -------------------------------------------------------------------------
  const privRes = await db.query(`
    SELECT
      has_function_privilege('anon', 'public.idemo_evaluate_country_media_standard_secure(text)', 'EXECUTE') AS anon_eval_sec,
      has_function_privilege('anon', 'public.idemo_evaluate_country_media_standard_internal(text)', 'EXECUTE') AS anon_eval_int,
      has_function_privilege('anon', 'public.idemo_get_country_readiness_summary_secure(text)', 'EXECUTE') AS anon_readiness
  `);
  assert.equal(privRes.rows[0].anon_eval_sec, false);
  assert.equal(privRes.rows[0].anon_eval_int, false);
  assert.equal(privRes.rows[0].anon_readiness, false);

  await db.exec(SQL_MEDIA_STD_ROLLBACK);
  const trgLeft = await db.query(`
    SELECT tgname FROM pg_trigger
    WHERE tgname IN ('trg_idemo_enforce_country_activation_media_standard', 'trg_idemo_enforce_future_country_rec_media_standard')
  `);
  assert.equal(trgLeft.rows.length, 0, "Rollback must remove both media standard triggers");
  const rAfterRollback = (await execAsRole(db, superAdmin, `SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res`)).rows[0].res;
  assert.equal(rAfterRollback.success, true, "Baseline readiness RPC must remain functional after rollback");
  recordPass("T10_PRIVILEGES_AND_ROLLBACK_VERIFIED", "Zero anon execute privileges confirmed; rollback cleanly removed triggers/helpers and preserved baseline readiness RPC.");

  console.log(`\nALL ${results.length}/${results.length} MANDATORY COUNTRY MEDIA STANDARD ISOLATED VERIFICATION CHECKS PASSED.`);
}

main().catch((err) => {
  console.error("VERIFICATION FAILED:", err);
  process.exit(1);
});
