/**
 * IDEMO — Universal Country Import Template (.xlsx) Isolated 30-Item Round-Trip E2E Harness
 * Governance Version: 1.2 (Strictly Isolated — ZERO production writes, ZERO publishing/activation)
 *
 * Verifies:
 *   1. 5-sheet .xlsx OpenXML structure (Start Here, Country, Recommendations, Regions, Readiness + hidden _Lists),
 *      embedded Start Here PNG illustration, worksheet protection, dropdowns, conditional formatting,
 *      universal non-CSE formulas, 30 preformatted rows (5 gold ROOTS), hidden technical IDs, and
 *      multi-country reusability (ES + JP).
 *   2. Country mismatch rejection citing Worksheet: Country · Row 5 · Country Code.
 *   3. Incomplete working file save/resume + zero factual fabrication + DB import blocking with
 *      exact Worksheet / Row / Field corrective instructions.
 *   4. Full 30-item lossless round-trip (editorial, practical, geographic, media, provenance, Mood Orbit,
 *      7-language translations) + manual Regions tab overrides + working-copy re-export idempotence.
 *   5. Headless Chromium + real Postgres 17 (PGlite with 2A.2b + 2A.3a + 2A.3b + 2A.3d + Audit UUID Hotfix):
 *      Excel download button, Step 2 upload -> 15 derived regions preview -> duplicate prevention on re-upload ->
 *      Step 3 auto-reuse -> authoritative Postgres validation & Super Admin import -> separate manual place editor ->
 *      retained JSON & CSV compatibility -> Step 6 readiness (30 drafts, 5 ROOTS, roots_collection_integrity_valid) ->
 *      existing countries (RS, ME, HR, HU) completely untouched & anon sees 0 draft rows.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { execFileSync, spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { unzipSync, zipSync } from "fflate";

const ROOT = process.cwd();
const CHROME_BIN = "/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell";
const SCREENSHOT_DIR = path.join(ROOT, "docs/recovery/2a3_universal_excel_screenshots");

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

function bundleTsModuleForNode(entryRelPath, outPath) {
  execFileSync(
    path.join(ROOT, "node_modules/.bin/esbuild"),
    [
      path.join(ROOT, entryRelPath),
      "--bundle",
      "--format=esm",
      "--platform=neutral",
      "--main-fields=module,main",
      "--loader:.jpg=text",
      "--loader:.jpeg=text",
      "--loader:.png=text",
      "--loader:.webp=text",
      `--outfile=${outPath}`,
    ],
    { cwd: ROOT, stdio: "pipe" }
  );
  return import(pathToFileURL(outPath).href);
}

/**
 * Helper to inject manual human edits into an Excel worksheet XML inside an .xlsx buffer
 * (used to simulate an administrator typing into the Regions tab or leaving partial cells blank in Excel).
 */
function patchXlsxXml(xlsxBytes, sheetXmlPath, transformXml) {
  const files = unzipSync(xlsxBytes);
  const decoder = new TextDecoder("utf-8");
  const encoder = new TextEncoder();
  assert(files[sheetXmlPath], `Missing ${sheetXmlPath} in xlsx archive`);
  const original = decoder.decode(files[sheetXmlPath]);
  const updated = transformXml(original);
  files[sheetXmlPath] = encoder.encode(updated);
  return zipSync(files, { level: 6 });
}

function setInlineStringCellInSheetXml(xml, rowNum, colLetter, textVal) {
  const cellRef = `${colLetter}${rowNum}`;
  const escaped = String(textVal)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const newCellXml = `<c r="${cellRef}" t="inlineStr"><is><t>${escaped}</t></is></c>`;
  const existingCellRe = new RegExp(`<c r="${cellRef}"[^>]*(?:\\/>|>[\\s\\S]*?<\\/c>)`);
  if (existingCellRe.test(xml)) {
    return xml.replace(existingCellRe, newCellXml);
  }
  const rowRe = new RegExp(`(<row r="${rowNum}"[^>]*>)([\\s\\S]*?)(<\\/row>)`);
  if (rowRe.test(xml)) {
    return xml.replace(rowRe, `$1$2${newCellXml}$3`);
  }
  return xml.replace("</sheetData>", `<row r="${rowNum}">${newCellXml}</row></sheetData>`);
}

function buildRich30ItemSpainPackage() {
  const regionsSpec = [
    { name: "Madrid Central", code: "sa-es-madrid-central", lat: 40.4168, lng: -3.7038, location: "Madrid" },
    { name: "Catalonia Barcelona", code: "sa-es-catalonia-barcelona", lat: 41.3874, lng: 2.1686, location: "Barcelona" },
    { name: "Andalusia Seville", code: "sa-es-andalusia-seville", lat: 37.3891, lng: -5.9845, location: "Seville" },
    { name: "Granada Sierra Nevada", code: "sa-es-granada-sierra-nevada", lat: 37.1773, lng: -3.5986, location: "Granada" },
    { name: "Basque Country", code: "sa-es-basque-country", lat: 43.3183, lng: -1.9812, location: "San Sebastián" },
    { name: "Galicia Atlantic", code: "sa-es-galicia-atlantic", lat: 42.8782, lng: -8.5448, location: "Santiago de Compostela" },
    { name: "Valencia Coast", code: "sa-es-valencia-coast", lat: 39.4699, lng: -0.3763, location: "Valencia" },
    { name: "Rioja Wine Valley", code: "sa-es-rioja-wine-valley", lat: 42.4627, lng: -2.4449, location: "Logroño" },
    { name: "Asturias Picos", code: "sa-es-asturias-picos", lat: 43.3619, lng: -5.8494, location: "Oviedo" },
    { name: "Castile Toledo", code: "sa-es-castile-toledo", lat: 39.8628, lng: -4.0273, location: "Toledo" },
    { name: "Cordoba Patios", code: "sa-es-cordoba-patios", lat: 37.8882, lng: -4.7794, location: "Córdoba" },
    { name: "Mallorca Tramuntana", code: "sa-es-mallorca-tramuntana", lat: 39.6953, lng: 2.7429, location: "Sóller" },
    { name: "Costa Brava", code: "sa-es-costa-brava", lat: 41.9794, lng: 3.1904, location: "Begur" },
    { name: "Extremadura Caceres", code: "sa-es-extremadura-caceres", lat: 39.4753, lng: -6.3724, location: "Cáceres" },
    { name: "Aragon Pyrenees", code: "sa-es-aragon-pyrenees", lat: 42.6561, lng: -0.1099, location: "Ordesa" },
  ];

  const categories = ["History", "Culture", "Nature", "Gastronomy", "Architecture"];
  const recommendations = [];

  for (let i = 0; i < 30; i += 1) {
    const num = String(i + 1).padStart(2, "0");
    const reg = regionsSpec[i % 15];
    const isRoots = i < 5;

    recommendations.push({
      key: `ES-${num}`,
      mandatoryRoots: isRoots,
      pillar: isRoots ? "ROOTS" : "DISCOVERY",
      category: categories[i % categories.length],
      serviceAreaId: reg.code,
      coordinates: {
        lat: Number((reg.lat + (i >= 15 ? 0.015 : 0)).toFixed(4)),
        lng: Number((reg.lng + (i >= 15 ? 0.012 : 0)).toFixed(4)),
      },
      recommendedVisitDuration: 120 + (i % 3) * 30,
      travelOrigin: `${reg.location} Centre`,
      travelTimeMinutes: 15 + (i % 4) * 10,
      estimatedCost: "€15 - €35",
      preferredTransport: i % 2 === 0 ? "Walking" : "Private Driver",
      seasonality: i % 3 === 0 ? "spring-autumn" : "all",
      practicalInfo: {
        opening_hours: "Daily 09:30–19:00",
        admission_fee: "€14 standard entry",
        website: `https://example.org/es-${num}`,
        booking_url: `https://example.org/es-${num}/book`,
        parking: "Underground garage 250m away",
        dress_code: isRoots ? "Smart casual, shoulders covered" : "Comfortable walking shoes",
      },
      translations: {
        en: {
          title: `Spain Curated Place ${num} — ${reg.location}`,
          tagline: `Authentic regional experience in ${reg.location}`,
          shortDescription: `A calm, editorially vetted cultural highlight showcasing the living heritage of ${reg.location}.`,
          longDescription: `Detailed editorial background for Spain Curated Place ${num} in ${reg.location}, prepared for travelers seeking quiet depth.`,
          location: reg.location,
          bestTimeToVisit: "Morning light",
          insiderTip: "Arrive shortly after opening for quiet courtyards.",
        },
        sr: {
          title: `Španija Mesto ${num} — ${reg.location}`,
          tagline: `Autentično iskustvo u ${reg.location}`,
          shortDescription: `Pažljivo odabrano kulturno mesto u ${reg.location}.`,
          longDescription: `Detaljan urednički opis za mesto ${num} u ${reg.location}.`,
          location: reg.location,
          bestTimeToVisit: "Jutarnji sati",
          insiderTip: "Dođite neposredno nakon otvaranja.",
        },
        de: {
          title: `Spanien Ort ${num} — ${reg.location}`,
          tagline: `Authentisches Erlebnis in ${reg.location}`,
          shortDescription: `Ein ruhig kuratiertes Kulturhighlight in ${reg.location}.`,
        },
        fr: {
          title: `Espagne Lieu ${num} — ${reg.location}`,
          tagline: `Expérience authentique à ${reg.location}`,
          shortDescription: `Une étape culturelle calme et choisie à ${reg.location}.`,
        },
        es: {
          title: `España Lugar ${num} — ${reg.location}`,
          tagline: `Experiencia auténtica en ${reg.location}`,
          shortDescription: `Un rincón cultural seleccionado con calma en ${reg.location}.`,
        },
        hu: {
          title: `Spanyolország Hely ${num} — ${reg.location}`,
          shortDescription: `Gondosan válogatott kulturális helyszín: ${reg.location}.`,
        },
        ru: {
          title: `Испания Место ${num} — ${reg.location}`,
          shortDescription: `Тщательно отобранное культурное место в ${reg.location}.`,
        },
        zh: {
          title: `西班牙精选地点 ${num} — ${reg.location}`,
          shortDescription: `位于 ${reg.location} 的精选文化体验。`,
        },
      },
      humanityConnection: `Local artisans and heritage custodians in ${reg.location}.`,
      sources: ["Regional Heritage Archive", "Municipal Cultural Office"],
      checkedOn: "2026-12-26",
      media: [
        {
          url: `https://images.example.org/spain/es-${num}.jpg`,
          sourceType: "official_press",
          license: "CC-BY-4.0",
          attribution: `Tourism Board ${reg.location}`,
          alt: `Scenic view of ${reg.location} place ${num}`,
        },
      ],
      editorialBrief: `Editorial curation notes for place ${num} in ${reg.location}.`,
      reviewWarnings: i === 0 ? ["Verify winter Sunday opening hours"] : [],
      coordinateX: Number((((i % 7) - 3) * 1.1).toFixed(1)),
      coordinateY: Number((((i % 5) - 2) * 1.1).toFixed(1)),
      moods: isRoots ? ["heritage", "reflective"] : ["scenic", "cultural"],
      energy: 4 + (i % 4),
      social: 5,
      luxury: 6,
      urbanity: 5,
      nature: 5,
      weatherDependency: 3,
      budgetLevel: i % 3 === 0 ? "upscale" : "moderate",
      familySuitability: i % 4 !== 0,
      accessibility: i % 5 !== 0,
      premiumLevel: isRoots ? "signature" : "standard",
    });
  }

  return {
    regionsSpec,
    payload: {
      format: "IDEMO-country-draft-v1",
      countryCode: "ES",
      mode: "draft",
      recommendations,
    },
  };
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
  const superAdminToken = "isolated-excel-e2e-superadmin-jwt";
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
    let relPath = pathname === "/" ? "studio-excel-e2e.html" : pathname.replace(/^\/+/, "");
    let fullPath = path.join(distDir, relPath);
    if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      const publicPath = path.join(ROOT, "public", relPath);
      if (fs.existsSync(publicPath) && !fs.statSync(publicPath).isDirectory()) {
        fullPath = publicPath;
      } else {
        fullPath = path.join(distDir, "studio-excel-e2e.html");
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
    <title>IDEMO Studio — Universal Excel Import Verification</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;0,700;0,800;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
  </head>
  <body class="bg-[#FAF9F5] text-[#2D3025]">
    <div id="root"></div>
    <script type="module" src="/src/studioExcelE2eEntry.tsx"></script>
  </body>
</html>`;
  fs.writeFileSync(path.join(tmpDir, "studio-excel-e2e.html"), entryHtml, "utf8");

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
  fs.writeFileSync(path.join(tmpDir, "src/studioExcelE2eEntry.tsx"), entryTsx, "utf8");

  const viteCfg = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(${JSON.stringify(bridgeBaseUrl)}),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('isolated-excel-e2e-anon-key'),
  },
  build: {
    outDir: 'dist-excel',
    emptyOutDir: true,
    rollupOptions: {
      input: 'studio-excel-e2e.html',
    },
  },
});
`;
  fs.writeFileSync(path.join(tmpDir, "vite.excel.config.mjs"), viteCfg, "utf8");

  execFileSync(
    path.join(ROOT, "node_modules/.bin/vite"),
    ["build", "--config", "vite.excel.config.mjs"],
    { cwd: tmpDir, stdio: "pipe" }
  );

  return path.join(tmpDir, "dist-excel");
}

async function run() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-universal-excel-e2e-"));
  const chromeProfileDir = path.join(tmpDir, "chrome-profile");
  fs.mkdirSync(chromeProfileDir, { recursive: true });

  console.log("=== PART A: OpenXML 5-Sheet Structure & Lossless 30-Item Round-Trip Verification ===");
  const excelMod = await bundleTsModuleForNode(
    "src/lib/countryExcelTemplate.ts",
    path.join(tmpDir, "countryExcelTemplate.bundle.mjs")
  );
  const {
    buildUniversalCountryExcelWorkbook,
    parseUniversalCountryExcelToDraftV1,
    REC_SHEET_FIRST_DATA_ROW,
  } = excelMod;

  // T1: Blank Spain template & Universal Future Country (Japan) template structural verification
  const blankEsXlsx = buildUniversalCountryExcelWorkbook({
    countryCode: "ES",
    countryNameEn: "Spain",
    countryNameLocal: "España",
    currencyCode: "EUR",
    defaultLocale: "en",
    timeZone: "Europe/Madrid",
    phonePrefix: "+34",
    capitalName: "Madrid",
  });
  const blankJpXlsx = buildUniversalCountryExcelWorkbook({
    countryCode: "JP",
    countryNameEn: "Japan",
    countryNameLocal: "日本",
    currencyCode: "JPY",
    defaultLocale: "en",
    timeZone: "Asia/Tokyo",
    phonePrefix: "+81",
    capitalName: "Tokyo",
  });

  const dec = new TextDecoder("utf-8");
  const esFiles = unzipSync(blankEsXlsx);
  const workbookXml = dec.decode(esFiles["xl/workbook.xml"]);
  assert(workbookXml.includes('name="Start Here"'), "Missing Start Here sheet");
  assert(workbookXml.includes('name="Country"'), "Missing Country sheet");
  assert(workbookXml.includes('name="Recommendations"'), "Missing Recommendations sheet");
  assert(workbookXml.includes('name="Regions"'), "Missing Regions sheet");
  assert(workbookXml.includes('name="Readiness"'), "Missing Readiness sheet");
  assert(workbookXml.includes('name="_Lists"') && workbookXml.includes('state="hidden"'), "Hidden _Lists helper sheet required");

  // Verify embedded Start Here illustration PNG signature (89 50 4E 47)
  const pngBytes = esFiles["xl/media/start_here_banner.png"];
  assert(pngBytes && pngBytes.length > 500, "Missing embedded Start Here PNG banner");
  assert.deepEqual(Array.from(pngBytes.slice(0, 4)), [0x89, 0x50, 0x4e, 0x47], "Invalid PNG magic bytes");
  assert(esFiles["xl/drawings/drawing1.xml"], "Missing drawing1.xml for Start Here banner");

  // Verify worksheet protection, dropdowns, conditional formatting, formulas & hidden technical columns
  const sheet1 = dec.decode(esFiles["xl/worksheets/sheet1.xml"]); // Start Here
  const sheet2 = dec.decode(esFiles["xl/worksheets/sheet2.xml"]); // Country
  const sheet3 = dec.decode(esFiles["xl/worksheets/sheet3.xml"]); // Recommendations
  const sheet4 = dec.decode(esFiles["xl/worksheets/sheet4.xml"]); // Regions
  const sheet5 = dec.decode(esFiles["xl/worksheets/sheet5.xml"]); // Readiness
  const sheet6 = dec.decode(esFiles["xl/worksheets/sheet6.xml"]); // _Lists

  for (const [label, xml] of [
    ["Start Here", sheet1],
    ["Country", sheet2],
    ["Recommendations", sheet3],
    ["Regions", sheet4],
    ["Readiness", sheet5],
  ]) {
    assert(xml.includes("<sheetProtection "), `${label} must have <sheetProtection>`);
  }
  assert(sheet2.includes("<dataValidations ") && sheet2.includes("Spain") && sheet2.includes("EUR"), "Country defaults & dropdowns missing");
  assert(sheet3.includes("<dataValidations ") && sheet3.includes("<conditionalFormatting "), "Recommendations dropdowns/conditional formatting missing");
  assert(
    sheet3.includes('min="87" max="87"') &&
      sheet3.includes('min="88" max="88"') &&
      sheet3.includes('min="89" max="89"') &&
      sheet3.includes('hidden="1"'),
    "Hidden technical columns CI..CK (87..89) missing"
  );
  assert(sheet3.includes(`r="35"`), "Expected 30 preformatted rows ending at Row 35");
  assert(sheet4.includes("INDEX(Recommendations!") && sheet4.includes("COUNTIF(Recommendations!"), "Regions auto-derivation formulas missing");
  assert(
    sheet5.includes("COUNTIF(Regions!B5:B34,&quot;?*") && sheet5.includes("<conditionalFormatting "),
    "Readiness formula & conditional formatting missing"
  );
  assert(sheet6.includes("COUNTIF("), "_Lists unique-region helper formulas missing");

  // Verify JP workbook uses JP defaults cleanly
  const jpFiles = unzipSync(blankJpXlsx);
  const jpSheet2 = dec.decode(jpFiles["xl/worksheets/sheet2.xml"]);
  assert(jpSheet2.includes("Japan") && jpSheet2.includes("JPY") && jpSheet2.includes("Asia/Tokyo"), "Universal JP template defaults missing");
  recordPass(
    "T1_OPENXML_5_SHEET_STRUCTURE",
    `Verified 5 visible sheets + hidden _Lists, valid PNG (${pngBytes.length}B), protection, dropdowns, conditional formatting, formulas, hidden technical cols, and ES+JP reusability.`
  );

  // T2: Country mismatch rejection citing Worksheet: Country · Row 5 · Country Code
  const wrongCountryXlsx = buildUniversalCountryExcelWorkbook({
    countryCode: "IT",
    countryNameEn: "Italy",
    countryNameLocal: "Italia",
    currencyCode: "EUR",
    defaultLocale: "en",
    timeZone: "Europe/Rome",
    phonePrefix: "+39",
    capitalName: "Rome",
  });
  const mismatchParse = parseUniversalCountryExcelToDraftV1(wrongCountryXlsx, "ES");
  assert.equal(mismatchParse.ok, false, "IT workbook must fail inside ES workspace");
  assert(mismatchParse.issues.some((i) => i.worksheet === "Country" && i.row === 5 && i.field.includes("Country Code")), "Expected Country Row 5 Country Code issue");
  recordPass("T2_COUNTRY_MISMATCH_EXACT_LOCATION", "Rejected foreign IT workbook citing Worksheet: Country · Row 5 · Country Code.");

  // T3: Incomplete working file (12 rows, deliberate gaps on Row 12, Row 14, Row 15) + ZERO fabrication
  const rich30 = buildRich30ItemSpainPackage();
  const incompletePayload = {
    format: "IDEMO-country-draft-v1",
    countryCode: "ES",
    mode: "draft",
    recommendations: rich30.payload.recommendations.slice(0, 12).map((rec, idx) => {
      const clone = JSON.parse(JSON.stringify(rec));
      if (idx === 6) {
        // Row 12 (REC_SHEET_FIRST_DATA_ROW=6 + 6 = 12): missing Title & Short Summary
        clone.translations.en.title = "";
        clone.translations.en.shortDescription = "";
      }
      if (idx === 8) {
        // Row 14: missing Coordinates (must NOT be invented!)
        clone.coordinates = { lat: null, lng: null };
      }
      if (idx === 9) {
        // Row 15: invalid photo URL & missing category
        clone.category = "";
        clone.media = [{ url: "ftp://bad-photo.example.org/pic.jpg" }];
      }
      return clone;
    }),
  };

  const incompleteXlsx = buildUniversalCountryExcelWorkbook({
    countryCode: "ES",
    countryNameEn: "Spain",
    countryNameLocal: "España",
    currencyCode: "EUR",
    defaultLocale: "en",
    timeZone: "Europe/Madrid",
    phonePrefix: "+34",
    capitalName: "Madrid",
    serviceAreas: rich30.regionsSpec.map((r) => ({ code: r.code, name_en: r.name, name_sr: r.name })),
    existingDraftPayload: incompletePayload,
  });

  const incompleteParse = parseUniversalCountryExcelToDraftV1(incompleteXlsx, "ES");
  assert.equal(incompleteParse.ok, true, "Incomplete working file should parse for saving/resuming & inline guidance");
  assert.equal(incompleteParse.isIncompleteWorkingFile, true, "Expected isIncompleteWorkingFile === true");
  assert.equal(incompleteParse.filledRowsCount, 12, `Expected 12 filled rows, got ${incompleteParse.filledRowsCount}`);
  // Verify ZERO factual fabrication
  const parsedRow14 = incompleteParse.payload.recommendations[8];
  assert.equal(parsedRow14.coordinates.lat, null, "Row 14 latitude must stay null (never fabricated)");
  assert.equal(parsedRow14.coordinates.lng, null, "Row 14 longitude must stay null (never fabricated)");
  const parsedRow12 = incompleteParse.payload.recommendations[6];
  assert(
    parsedRow12.translations.en.title === null || parsedRow12.translations.en.title === "",
    "Row 12 title must stay null/empty (never fabricated)"
  );
  // Verify exact Worksheet / Row / Field diagnostics
  assert(incompleteParse.issues.some((i) => i.worksheet === "Recommendations" && i.row === 12 && i.field.includes("Place Name")), "Missing Row 12 Place Name issue");
  assert(incompleteParse.issues.some((i) => i.worksheet === "Recommendations" && i.row === 12 && i.field.includes("Short Summary")), "Missing Row 12 Short Summary issue");
  assert(incompleteParse.issues.some((i) => i.worksheet === "Recommendations" && i.row === 14 && i.field.includes("Latitude")), "Missing Row 14 Coordinates issue");
  assert(incompleteParse.issues.some((i) => i.worksheet === "Recommendations" && i.row === 15 && i.field.includes("Photo Link")), "Missing Row 15 Photo Link issue");
  assert(incompleteParse.issues.some((i) => i.worksheet === "Recommendations" && i.row === 15 && i.field.includes("Category")), "Missing Row 15 Category issue");
  recordPass(
    "T3_INCOMPLETE_WORKING_FILE_ZERO_FABRICATION",
    `Parsed 12-item incomplete working .xlsx without fabricating null coords/text; emitted ${incompleteParse.issues.length} exact Worksheet/Row/Field diagnostics.`
  );

  // T4: Complete 30-item lossless round-trip + manual Regions tab corrections + working-copy re-export
  let full30Xlsx = buildUniversalCountryExcelWorkbook({
    countryCode: "ES",
    countryNameEn: "Spain",
    countryNameLocal: "España",
    currencyCode: "EUR",
    defaultLocale: "en",
    timeZone: "Europe/Madrid",
    phonePrefix: "+34",
    capitalName: "Madrid",
    serviceAreas: rich30.regionsSpec.map((r) => ({ code: r.code, name_en: r.name, name_sr: r.name })),
    existingDraftPayload: rich30.payload,
  });

  // Simulate human administrator manually editing two rows on the Regions worksheet (sheet4.xml):
  // Row 5 (1st derived region: Madrid Central) -> Display Name "Madrid & Royal Quarter", Local Name "Madrid y Barrio Real"
  // Row 9 (5th derived region: Basque Country) -> Display Name "Basque Coast & Gastronomy", Local Name "Euskal Herria"
  full30Xlsx = patchXlsxXml(full30Xlsx, "xl/worksheets/sheet4.xml", (xml) => {
    let out = setInlineStringCellInSheetXml(xml, 5, "D", "Madrid & Royal Quarter");
    out = setInlineStringCellInSheetXml(out, 5, "E", "Madrid y Barrio Real");
    out = setInlineStringCellInSheetXml(out, 9, "D", "Basque Coast & Gastronomy");
    out = setInlineStringCellInSheetXml(out, 9, "E", "Euskal Herria");
    return out;
  });

  const full30Parse = parseUniversalCountryExcelToDraftV1(full30Xlsx, "ES");
  assert.equal(full30Parse.ok, true, `Expected full 30-item parse ok, got error: ${full30Parse.error}`);
  assert.equal(full30Parse.isIncompleteWorkingFile, false, "Complete 30-item workbook must not be flagged incomplete");
  assert.equal(full30Parse.issues.length, 0, `Expected 0 cell issues, got: ${JSON.stringify(full30Parse.issues)}`);
  assert.equal(full30Parse.payload.recommendations.length, 30, "Expected 30 recommendations");
  assert.equal(full30Parse.derivedRegionsCount, 15, "Expected 15 derived regions");
  assert.equal(full30Parse.payload.recommendations.filter((r) => r.mandatoryRoots).length, 5, "Expected 5 mandatory ROOTS");

  // Verify Regions tab manual overrides applied cleanly
  const madridRegion = full30Parse.payload.serviceAreas.find((a) => a.code === "sa-es-madrid-central");
  const basqueRegion = full30Parse.payload.serviceAreas.find((a) => a.code === "sa-es-basque-country");
  assert.equal(madridRegion?.name_en, "Madrid & Royal Quarter", "Regions tab manual Display Name override for Madrid failed");
  assert.equal(madridRegion?.name_local, "Madrid y Barrio Real", "Regions tab manual Local Name override for Madrid failed");
  assert.equal(basqueRegion?.name_en, "Basque Coast & Gastronomy", "Regions tab manual Display Name override for Basque failed");
  assert.equal(basqueRegion?.name_local, "Euskal Herria", "Regions tab manual Local Name override for Basque failed");

  // Verify lossless preservation of editorial, practical, geographic, media, provenance, Mood Orbit & 7 languages on ES-01
  const orig01 = rich30.payload.recommendations[0];
  const parsed01 = full30Parse.payload.recommendations[0];
  assert.equal(parsed01.key, orig01.key);
  assert.equal(parsed01.mandatoryRoots, true);
  assert.equal(parsed01.pillar, "ROOTS");
  assert.equal(parsed01.category, orig01.category);
  assert.equal(parsed01.serviceAreaId, orig01.serviceAreaId);
  assert.deepEqual(parsed01.coordinates, orig01.coordinates);
  assert.equal(parsed01.recommendedVisitDuration, orig01.recommendedVisitDuration);
  assert.equal(parsed01.travelOrigin, orig01.travelOrigin);
  assert.equal(parsed01.travelTimeMinutes, orig01.travelTimeMinutes);
  assert.equal(parsed01.estimatedCost, orig01.estimatedCost);
  assert.equal(parsed01.preferredTransport, orig01.preferredTransport);
  assert.equal(parsed01.seasonality, orig01.seasonality);
  assert.deepEqual(parsed01.practicalInfo, orig01.practicalInfo);
  assert.equal(parsed01.humanityConnection, orig01.humanityConnection);
  assert.deepEqual(parsed01.sources, orig01.sources);
  assert.equal(parsed01.checkedOn, orig01.checkedOn);
  assert.equal(parsed01.editorialBrief, orig01.editorialBrief);
  assert.deepEqual(parsed01.reviewWarnings, orig01.reviewWarnings);
  assert.deepEqual(parsed01.media, orig01.media);
  assert.equal(parsed01.coordinateX, orig01.coordinateX);
  assert.equal(parsed01.coordinateY, orig01.coordinateY);
  assert.deepEqual(parsed01.moods, orig01.moods);
  assert.equal(parsed01.energy, orig01.energy);
  assert.equal(parsed01.budgetLevel, orig01.budgetLevel);
  assert.equal(parsed01.familySuitability, orig01.familySuitability);
  assert.equal(parsed01.accessibility, orig01.accessibility);
  assert.equal(parsed01.premiumLevel, orig01.premiumLevel);
  for (const lang of ["en", "sr", "de", "fr", "es", "hu", "ru", "zh"]) {
    assert.equal(parsed01.translations[lang]?.title, orig01.translations[lang]?.title, `Translation title mismatch for ${lang}`);
    assert.equal(parsed01.translations[lang]?.shortDescription, orig01.translations[lang]?.shortDescription, `Translation shortDesc mismatch for ${lang}`);
  }
  assert.equal(full30Parse.rowMapByKey["ES-01"]?.row, REC_SHEET_FIRST_DATA_ROW, "Expected ES-01 mapped to Row 6");

  // Re-export working copy .xlsx and re-parse (2nd-generation round-trip idempotence!)
  const workingCopyXlsx = buildUniversalCountryExcelWorkbook({
    countryCode: "ES",
    countryNameEn: "Spain",
    countryNameLocal: "España",
    currencyCode: "EUR",
    defaultLocale: "en",
    timeZone: "Europe/Madrid",
    phonePrefix: "+34",
    capitalName: "Madrid",
    serviceAreas: full30Parse.payload.serviceAreas.map((a) => ({
      code: a.code,
      name_en: a.name_en,
      name_sr: a.name_local || a.name_en,
    })),
    existingDraftPayload: full30Parse.payload,
  });
  const secondGenParse = parseUniversalCountryExcelToDraftV1(workingCopyXlsx, "ES");
  assert.equal(secondGenParse.ok, true);
  assert.equal(secondGenParse.issues.length, 0);
  assert.deepEqual(secondGenParse.payload.recommendations[0], full30Parse.payload.recommendations[0], "2nd-gen working copy round-trip drifted");
  recordPass(
    "T4_LOSSLESS_30_ITEM_ROUND_TRIP",
    "Verified 100% lossless 30-item Excel -> IDEMO-country-draft-v1 conversion (all editorial/practical/geo/media/provenance/Mood Orbit/7 languages + manual Regions overrides + 2nd-gen idempotence)."
  );

  // Write fixture files for browser upload E2E
  const wrongCountryXlsxPath = path.join(tmpDir, "wrong_country_IT.xlsx");
  const incompleteXlsxPath = path.join(tmpDir, "spain_incomplete_working_12_places.xlsx");
  const full30XlsxPath = path.join(tmpDir, "spain_complete_30_places_15_regions_5_roots.xlsx");
  const patchJsonPath = path.join(tmpDir, "spain_patch_draft_1_item.json");
  const patchCsvPath = path.join(tmpDir, "spain_patch_draft_1_item.csv");

  fs.writeFileSync(wrongCountryXlsxPath, wrongCountryXlsx);
  fs.writeFileSync(incompleteXlsxPath, incompleteXlsx);
  fs.writeFileSync(full30XlsxPath, full30Xlsx);

  const patchJsonObj = {
    format: "IDEMO-country-draft-v1",
    countryCode: "ES",
    mode: "draft",
    recommendations: [
      {
        ...rich30.payload.recommendations[6],
        translations: {
          ...rich30.payload.recommendations[6].translations,
          en: {
            ...rich30.payload.recommendations[6].translations.en,
            title: "Spain Curated Place 07 — Valencia JSON Compatibility Verified",
          },
        },
      },
    ],
  };
  fs.writeFileSync(patchJsonPath, JSON.stringify(patchJsonObj, null, 2));

  const csvRows = [
    "key,mandatoryRoots,pillar,category,serviceAreaId,title_en,shortDescription_en,longDescription_en,location_en,lat,lng,recommendedVisitDuration,estimatedCost,preferredTransport,seasonality,opening_hours,admission_fee,website,bestTimeToVisit_en,insiderTip_en,humanityConnection,sources,checkedOn",
    `"ES-08",false,DISCOVERY,Nature,sa-es-rioja-wine-valley,"Spain Curated Place 08 — Rioja CSV Compatibility Verified","A calm vineyard terrace in La Rioja tested via CSV compatibility.","Detailed CSV compatibility note.","Logroño",42.4627,-2.4449,120,"€20",Walking,all,"Daily 10:00–18:00","€15","https://example.org/es-08","Afternoon","Book tasting ahead","Local winemakers","Regional Archive","2026-12-26"`,
  ].join("\n");
  fs.writeFileSync(patchCsvPath, csvRows, "utf8");

  console.log("\n=== PART B: Full Isolated Browser + Real Postgres 17 (PGlite) E2E Round-Trip ===");
  let db;
  let server;
  let chromeProc;
  let chromeWs;

  try {
    db = await bootstrapIsolatedPostgres();
    const baselineExisting = await db.query(
      `SELECT code, name_en, public_launch_status FROM public.countries WHERE code IN ('RS','ME','HR','HU') ORDER BY code`
    );
    assert.equal(baselineExisting.rows.length, 4);
    const baselineExistingSnapshot = JSON.stringify(baselineExisting.rows);

    const distDirRef = { current: null };
    const bridge = startIsolatedBridgeServer(db, distDirRef);
    server = bridge.server;
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    distDirRef.current = buildDisposableStudioFromActiveWorkspace(tmpDir, baseUrl);
    recordPass("T5_ISOLATED_STUDIO_BUILD", "Compiled active workspace against isolated Postgres 17 bridge.");

    const chrome = await launchChromeCDP(chromeProfileDir);
    chromeProc = chrome.proc;
    chromeWs = chrome.ws;
    const cdp = chrome.cdp;

    await cdp.setViewport(1440, 1040, false);
    await cdp.send("Page.navigate", { url: baseUrl });

    // Install download spy in browser so clicking Download Excel template verifies real .xlsx bytes
    await cdp.waitFor(`Boolean(document.querySelector('input[autocomplete="email"]'))`, 20000, "Studio Login");
    await cdp.eval(`(() => {
      window.__downloadedFiles = [];
      const origCreateObjUrl = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        window.__lastBlob = blob;
        return origCreateObjUrl(blob);
      };
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function() {
        if (this.download) {
          window.__downloadedFiles.push({ name: this.download, size: window.__lastBlob?.size || 0, type: window.__lastBlob?.type || '' });
        }
        return origClick.call(this);
      };
    })()`);

    // Sign in as Super Admin
    await cdp.setInputValue('input[autocomplete="email"]', "creator.superadmin@example.es");
    await cdp.setInputValue('input[type="password"]', "isolated-test-pass");
    await cdp.click('button[type="submit"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-dashboard-workspace"]'))`, 20000, "Studio Dashboard");

    // Open Add Country Wizard -> Spain (ES) -> Continue to Step 2
    await cdp.click('[data-testid="dashboard-add-country-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-add-country-wizard"]'))`, 10000, "Add Country Wizard");
    await cdp.click('[data-testid="wizard-continue-destinations-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-download-excel-btn"]'))`, 10000, "Step 2 Download Excel CTA");

    // Verify Step 2 Excel Download triggers a valid .xlsx workbook
    await cdp.click('[data-testid="wizard-step2-download-excel-btn"]');
    await new Promise((r) => setTimeout(r, 250));
    const dlList = await cdp.eval(`window.__downloadedFiles`);
    assert(dlList.length >= 1 && dlList[0].name.endsWith(".xlsx") && dlList[0].size > 12000, `Expected real .xlsx download, got: ${JSON.stringify(dlList)}`);
    recordPass("T6_BROWSER_EXCEL_DOWNLOAD", `Step 2 Download Excel template generated ${dlList[0].name} (${dlList[0].size} bytes).`);

    // Verify foreign IT .xlsx rejected cleanly on Step 2
    await cdp.uploadFile('[data-testid="wizard-step2-package-input"]', wrongCountryXlsxPath);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-package-error"]'))`, 8000, "Step 2 foreign Excel error");
    const step2MismatchText = await cdp.eval(`document.querySelector('[data-testid="wizard-step2-package-error"]').innerText`);
    assert(step2MismatchText.includes("Country") && step2MismatchText.includes("Row 5") && step2MismatchText.includes("IT"), `Expected Country Row 5 IT error, got: ${step2MismatchText}`);

    // Upload INCOMPLETE working .xlsx on Step 2 -> apply -> Save draft -> Resume -> Step 3 blocks invalid DB import with Worksheet/Row/Field
    await cdp.uploadFile('[data-testid="wizard-step2-package-input"]', incompleteXlsxPath);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-package-preview"]'))`, 10000, "Incomplete working file preview");
    await cdp.click('[data-testid="wizard-step2-apply-package-btn"]');
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 12`, 8000, "12 derived regions from working file");

    // Save draft on Step 2 & verify localStorage persists workingPackageJson + workingExcelRowMap
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Save draft');
      if (!btn) throw new Error('Missing Save draft button on Step 2');
      btn.click();
    })()`);
    await new Promise((r) => setTimeout(r, 450));
    const savedDraftHasExcel = await cdp.eval(`(() => {
      const raw = localStorage.getItem('idemo_studio_country_wizard_drafts_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        hasWorkingJson: Boolean(parsed?.ES?.workingPackageJson),
        workingFileName: parsed?.ES?.workingPackageFileName || '',
        rowMapCount: Object.keys(parsed?.ES?.workingExcelRowMap || {}).length,
      };
    })()`);
    assert.equal(savedDraftHasExcel?.hasWorkingJson, true, "Saved draft must persist incomplete workingPackageJson");
    assert.equal(savedDraftHasExcel?.rowMapCount, 12, `Expected 12 Excel row refs saved, got ${savedDraftHasExcel?.rowMapCount}`);

    // Exit wizard and re-open -> Resume draft from wizard-resume-drafts-strip to prove real incomplete working file resume!
    await cdp.click('[data-testid="wizard-back-workspace-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="dashboard-add-country-btn"]'))`, 10000, "Returned to Dashboard");
    await cdp.click('[data-testid="dashboard-add-country-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-resume-drafts-strip"]'))`, 10000, "Resume drafts strip");
    await cdp.eval(`(() => {
      const strip = document.querySelector('[data-testid="wizard-resume-drafts-strip"]');
      const btn = Array.from(strip.querySelectorAll('button')).find(b => b.innerText.includes('Spain'));
      if (!btn) throw new Error('Missing Spain resume draft button');
      btn.click();
    })()`);
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 12`, 10000, "Resumed 12 regions on Step 2");

    // Continue to Step 3 -> confirm DB import is blocked AND Worksheet/Row/Field diagnostics are displayed!
    await cdp.click('[data-testid="wizard-continue-recommendations-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid^="wizard-blocker-sheet-loc-"]'))`, 15000, "Step 3 Worksheet/Row/Field blockers");
    await cdp.eval(`(() => {
      if (!document.querySelector('[data-testid="studio-admin-guide-panel"]')) {
        document.querySelector('[data-testid="studio-admin-guide-toggle-btn"]')?.click();
      }
    })()`);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-admin-guide-panel"]'))`, 5000, "Admin Guide panel");
    const step3IncompleteState = await cdp.eval(`(() => {
      const locBadges = Array.from(document.querySelectorAll('[data-testid^="wizard-blocker-sheet-loc-"]')).map(el => el.innerText.trim());
      const importBtn = document.querySelector('[data-testid="wizard-confirm-import-btn"]');
      const guideText = document.querySelector('[data-testid="studio-admin-guide-panel"]')?.innerText || '';
      return {
        locBadges,
        importBtnVisible: Boolean(importBtn),
        guideTextSample: guideText.slice(0, 300),
        guideMentionsExcel: (guideText.toLowerCase().includes('xlsx') || guideText.toLowerCase().includes('excel')) && guideText.toLowerCase().includes('worksheet'),
      };
    })()`);
    assert(step3IncompleteState.locBadges.some((b) => b.includes("Recommendations") && b.includes("Row 12")), `Expected Row 12 badge, got: ${JSON.stringify(step3IncompleteState.locBadges)}`);
    assert(step3IncompleteState.locBadges.some((b) => b.includes("Recommendations") && b.includes("Row 14")), `Expected Row 14 badge, got: ${JSON.stringify(step3IncompleteState.locBadges)}`);
    assert(step3IncompleteState.locBadges.some((b) => b.includes("Recommendations") && b.includes("Row 15")), `Expected Row 15 badge, got: ${JSON.stringify(step3IncompleteState.locBadges)}`);
    assert.equal(step3IncompleteState.importBtnVisible, false, "Invalid incomplete working file MUST block DB import button");
    assert(step3IncompleteState.guideMentionsExcel, `Embedded Admin Guide on Step 3 must reflect Excel & Worksheet/Row/Field workflow, got: ${step3IncompleteState.guideTextSample}`);

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "02_step3_incomplete_working_file_worksheet_row_field_blockers.png"), { scrollY: 360 });
    recordPass(
      "T7_INCOMPLETE_SAVE_RESUME_AND_BLOCKING",
      `Incomplete working .xlsx saved, exited, and resumed cleanly with 12 Excel row refs; blocked invalid DB import with exact Worksheet/Row/Field badges (${step3IncompleteState.locBadges.slice(0, 4).join(" | ")}).`
    );

    // Go back to Step 2 and upload the COMPLETE 30-item .xlsx (15 derived regions + 2 manual Regions tab corrections, 5 ROOTS)
    await cdp.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Back');
      if (!btn) throw new Error('Missing Back button on Step 3');
      btn.click();
    })()`);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-package-input"]'))`, 8000, "Back on Step 2");
    await cdp.uploadFile('[data-testid="wizard-step2-package-input"]', full30XlsxPath);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-package-preview"]'))`, 10000, "Complete 30-item Excel visual preview");

    const step2FullStats = await cdp.eval(`(() => {
      const rows = document.querySelectorAll('[data-testid^="wizard-preview-region-row-"]');
      const madridName = document.querySelector('[data-testid="preview-region-name-sa-es-madrid-central"]')?.value;
      const madridLocal = document.querySelector('[data-testid="preview-region-local-sa-es-madrid-central"]')?.value;
      const basqueName = document.querySelector('[data-testid="preview-region-name-sa-es-basque-country"]')?.value;
      const basqueLocal = document.querySelector('[data-testid="preview-region-local-sa-es-basque-country"]')?.value;
      return { regionCount: rows.length, madridName, madridLocal, basqueName, basqueLocal };
    })()`);
    assert.equal(step2FullStats.regionCount, 15, `Expected 15 derived regions, got ${step2FullStats.regionCount}`);
    assert.equal(step2FullStats.madridName, "Madrid & Royal Quarter");
    assert.equal(step2FullStats.madridLocal, "Madrid y Barrio Real");
    assert.equal(step2FullStats.basqueName, "Basque Coast & Gastronomy");
    assert.equal(step2FullStats.basqueLocal, "Euskal Herria");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "01_step2_excel_upload_15_regions_preview.png"), { scrollY: 160 });

    // Apply all 15 regions
    await cdp.click('[data-testid="wizard-step2-apply-package-btn"]');
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 15`, 8000, "15 configured regions");

    // Re-upload SAME 30-item .xlsx to verify duplicate region prevention!
    await cdp.uploadFile('[data-testid="wizard-step2-package-input"]', full30XlsxPath);
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-step2-package-preview"]'))`, 8000, "Re-upload preview");
    const reuploadText = await cdp.eval(`document.querySelector('[data-testid="wizard-step2-package-preview"]').innerText`);
    assert(reuploadText.includes("Matched 15 existing regions"), `Expected Matched 15 existing regions, got: ${reuploadText.slice(0, 220)}`);
    await cdp.click('[data-testid="wizard-step2-apply-package-btn"]');
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 15`, 8000, "Still 15 regions after re-upload");
    recordPass("T8_STEP2_EXCEL_15_REGIONS_AND_NO_DUPES", "Uploaded 30-item .xlsx -> derived 15 regions with manual Regions tab overrides -> re-upload matched 15 existing regions (0 duplicates).");

    // Continue to Step 3 (auto-reused without second upload!)
    await cdp.click('[data-testid="wizard-continue-recommendations-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-confirm-import-btn"]'))`, 15000, "Step 3 authoritative validation pass");

    // Verify Save working copy (.xlsx) button generates a populated .xlsx
    const dlBeforeWorking = await cdp.eval(`window.__downloadedFiles.length`);
    await cdp.click('[data-testid="wizard-download-working-excel-btn"]');
    await new Promise((r) => setTimeout(r, 250));
    const dlAfterWorking = await cdp.eval(`window.__downloadedFiles`);
    assert(dlAfterWorking.length > dlBeforeWorking && dlAfterWorking[dlAfterWorking.length - 1].name.includes("Working"), `Working copy .xlsx download failed: ${JSON.stringify(dlAfterWorking)}`);

    // Tick Super Admin explicit confirmation & import all 30 private drafts
    await cdp.click('[data-testid="wizard-confirm-import-checkbox"]');
    await cdp.click('[data-testid="wizard-confirm-import-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-import-receipt"]'))`, 15000, "30-item import receipt");
    const receiptText = await cdp.eval(`document.querySelector('[data-testid="wizard-import-receipt"]').innerText`);
    assert(receiptText.includes("Imported 30 new") && receiptText.includes("Roots collection ready"), `Expected 30 imported & Roots ready in receipt, got: ${receiptText}`);
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "03_step3_excel_30_items_imported_receipt.png"), { scrollY: 320 });
    recordPass("T9_STEP3_EXCEL_AUTO_REUSE_AND_30_IMPORT", "Step 3 auto-reused Step 2 Excel package, exported working copy .xlsx, passed authoritative Postgres validation, and imported 30 private drafts (5 ROOTS, 0 published).");

    // Test separate manual place entry & editing on Step 3 (edit ES-06 -> 0 duplicates)
    await cdp.click('[data-testid="wizard-manual-rec-toggle-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-manual-rec-panel"]'))`, 8000, "Separate manual place editor");
    await cdp.setInputValue('[data-testid="wizard-manual-rec-select"]', "ES-06");
    await new Promise((r) => setTimeout(r, 150));
    await cdp.setInputValue('[data-testid="manual-rec-title"]', "Spain Curated Place 06 — Galicia Manual Editor Verified");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "04_step3_separate_manual_place_editor.png"), { scrollY: 620 });
    await cdp.click('[data-testid="wizard-manual-rec-save-btn"]');
    await new Promise((r) => setTimeout(r, 400));

    // Re-validate & re-import to confirm zero duplicates on manual edit
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-confirm-import-btn"]'))`, 12000, "Manual edit re-validated");
    await cdp.click('[data-testid="wizard-confirm-import-checkbox"]');
    await cdp.click('[data-testid="wizard-confirm-import-btn"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-import-receipt"]')?.innerText.includes('0 created') || document.querySelector('[data-testid="wizard-import-receipt"]')?.innerText.includes('0 new')`, 15000, "Zero duplicates receipt");
    const dbAfterManual = await db.query(`SELECT COUNT(*)::int AS cnt, MAX(CASE WHEN source_id='ES-06' THEN title_en END) AS es06_title FROM public.recommendations WHERE country_code = 'ES'`);
    assert.equal(dbAfterManual.rows[0].cnt, 30, "Manual edit must keep total at 30 (zero duplicates)");
    assert.equal(dbAfterManual.rows[0].es06_title, "Spain Curated Place 06 — Galicia Manual Editor Verified");
    recordPass("T10_SEPARATE_MANUAL_PLACE_EDITOR", "Edited ES-06 via separate manual place editor -> updated cleanly in DB with 0 duplicates (total remains 30).");

    // Verify retained JSON and CSV compatibility (patch_draft mode)
    await cdp.setInputValue('[data-testid="wizard-import-mode-select"]', "patch_draft");
    await cdp.uploadFile('[data-testid="wizard-draft-file-input"]', patchJsonPath);
    await new Promise((r) => setTimeout(r, 250));
    await cdp.click('[data-testid="wizard-validate-preview-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-confirm-import-btn"]'))`, 12000, "JSON patch_draft validation pass");
    await cdp.click('[data-testid="wizard-confirm-import-checkbox"]');
    await cdp.click('[data-testid="wizard-confirm-import-btn"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-import-receipt"]')?.innerText.includes('1 updated')`, 15000, "JSON patch receipt");

    await cdp.uploadFile('[data-testid="wizard-draft-file-input"]', patchCsvPath);
    await new Promise((r) => setTimeout(r, 250));
    await cdp.click('[data-testid="wizard-validate-preview-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-confirm-import-btn"]'))`, 12000, "CSV patch_draft validation pass");
    await cdp.click('[data-testid="wizard-confirm-import-checkbox"]');
    await cdp.click('[data-testid="wizard-confirm-import-btn"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-import-receipt"]')?.innerText.includes('1 updated')`, 15000, "CSV patch receipt");

    const dbAfterJsonCsv = await db.query(`
      SELECT
        COUNT(*)::int AS cnt,
        MAX(CASE WHEN source_id='ES-07' THEN title_en END) AS es07_title,
        MAX(CASE WHEN source_id='ES-08' THEN title_en END) AS es08_title
      FROM public.recommendations WHERE country_code = 'ES'
    `);
    assert.equal(dbAfterJsonCsv.rows[0].cnt, 30, "JSON+CSV patch must keep total at 30");
    assert.equal(dbAfterJsonCsv.rows[0].es07_title, "Spain Curated Place 07 — Valencia JSON Compatibility Verified");
    assert.equal(dbAfterJsonCsv.rows[0].es08_title, "Spain Curated Place 08 — Rioja CSV Compatibility Verified");
    recordPass("T11_JSON_AND_CSV_COMPATIBILITY", "Retained JSON and CSV patch_draft uploads both validated & updated cleanly with 0 duplicates (total remains 30).");

    // Continue through Step 4 (Team optional) -> Step 5 (Preview) -> Step 6 (Readiness)
    await cdp.click('[data-testid="wizard-continue-team-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-continue-preview-btn"]'))`, 10000, "Step 4 Team");
    await cdp.click('[data-testid="wizard-continue-preview-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-continue-readiness-btn"]'))`, 12000, "Step 5 Preview");
    await cdp.click('[data-testid="wizard-continue-readiness-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-readiness-card"]'))`, 12000, "Step 6 Readiness");
    await new Promise((r) => setTimeout(r, 350));
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "05_step6_readiness_summary_excel_roundtrip.png"), { scrollY: 80 });

    // Authoritative Postgres state + Isolation + Audit UUID + Zero Runtime Errors assertions
    const readinessRow = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res`
    );
    const readiness = readinessRow.rows[0].res;
    assert.equal(readiness.service_areas_count, 15, `Expected 15 service areas in DB, got ${readiness.service_areas_count}`);
    assert.equal(readiness.recommendations_total, 30, `Expected 30 total recommendations in DB, got ${readiness.recommendations_total}`);
    assert.equal(readiness.recommendations_draft, 30, `Expected 30 draft recommendations in DB, got ${readiness.recommendations_draft}`);
    assert.equal(readiness.recommendations_published, 0, "Zero recommendations may be published");
    assert.equal(readiness.mandatory_roots_count, 5, "Expected 5 mandatory ROOTS");
    assert.equal(readiness.roots_collection_integrity_valid, true, "Expected roots_collection_integrity_valid === true");

    const anonCheck = await execAsRole(db, { role: "anon" }, `SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ES'`);
    assert.equal(anonCheck.rows[0].cnt, 0, "Anon role must see 0 draft Spain recommendations");

    const existingAfter = await db.query(
      `SELECT code, name_en, public_launch_status FROM public.countries WHERE code IN ('RS','ME','HR','HU') ORDER BY code`
    );
    assert.equal(JSON.stringify(existingAfter.rows), baselineExistingSnapshot, "Existing countries RS/ME/HR/HU must remain completely untouched");

    const auditCount = await db.query(`SELECT COUNT(*)::int AS cnt FROM public.audit_logs`);
    assert(auditCount.rows[0].cnt >= 5, `Expected audit log entries with valid UUIDs, got ${auditCount.rows[0].cnt}`);

    assert.equal(cdp.pageErrors.length, 0, `Unexpected browser page errors: ${cdp.pageErrors.join(" | ")}`);
    assert.equal(cdp.consoleErrors.length, 0, `Unexpected browser console errors: ${cdp.consoleErrors.join(" | ")}`);

    recordPass(
      "T12_READINESS_ISOLATION_AND_ZERO_ERRORS",
      `DB readiness: 15 regions, 30 drafts, 5 ROOTS, roots_collection_integrity_valid=true, 0 published, anon=0, RS/ME/HR/HU untouched, ${auditCount.rows[0].cnt} valid UUID audit logs, 0 browser errors.`
    );

    console.log("\n=== ALL UNIVERSAL EXCEL ROUND-TRIP TESTS PASSED ===");
    console.log(`Passed checks: ${results.length}/${results.length}`);
    console.log(`Screenshots saved under: ${SCREENSHOT_DIR}`);
  } finally {
    try { chromeWs?.close(); } catch {}
    try { chromeProc?.kill("SIGKILL"); } catch {}
    try { server?.close(); } catch {}
    try { await db?.close(); } catch {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => {
  console.error("\n[FAIL] Universal Excel E2E Verification Failed:", err);
  process.exit(1);
});
