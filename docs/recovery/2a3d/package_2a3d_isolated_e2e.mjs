/**
 * IDEMO — Package 2A.3d Isolated Self-Service Country Onboarding E2E & Screenshot Harness
 * Governance Version: 1.2 (Strictly Isolated — ZERO live src/ / supabase/ / public/ edits)
 *
 * Proves complete self-service onboarding of an entirely new synthetic country
 * (`ZQ` — "Zelenia") starting from ZERO configuration through Studio alone,
 * including all four Final Targeted Corrections:
 *   1. Real server-side `studio_country_team_invite` Edge Function executed with
 *      a mocked delivery provider (zero real emails), enforcing Super-Admin JWT auth,
 *      strict origin CORS, shared-mailbox rejection, publication lock, and distinguishing
 *      Prepared, Sent, Active, and Revoked end-to-end.
 *   2. Complete 30-recommendation CSV import (5 mandatory ROOTS + 25 curated experiences)
 *      with "Download CSV template (opens in Excel)" label & JSON compatibility preserved.
 *   3. Authoritative persisted Postgres readiness (`idemo_get_country_readiness_summary_secure`)
 *      with zero inferred counts; pending invitations NEVER count as active members.
 *   4. Verified stability (zero React update loops) between StudioTeamAccessSection and
 *      StudioAddCountryWizard, plus aligned Admin Guide and Render 01–03 visual hierarchy.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { transformSync } from "esbuild";

const ROOT = process.cwd();
const CHROME_BIN = "/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell";
const SCREENSHOT_DIR = path.join(ROOT, "docs/recovery/2a3d/screenshots");

const PATH_2A2B_FORWARD = path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql");
const PATH_2A3A_FORWARD = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_forward.sql");
const PATH_2A3B_SQL = path.join(ROOT, "docs/recovery/2a3b/package_2a3b_draft_import_refinement.sql");
const PATH_2A3D_SQL = path.join(ROOT, "docs/recovery/2a3d/package_2a3d_country_self_service.sql");
const PATH_2A3D_ROLLBACK = path.join(ROOT, "docs/recovery/2a3d/package_2a3d_rollback_emergency.sql");
const PATH_EDGE_FN_SRC = path.join(ROOT, "docs/recovery/2a3d/studio_country_team_invite_edge_function.ts");

function resolvePatch(basePath) {
  return fs.existsSync(basePath) ? basePath : `${basePath}.txt`;
}

const PATH_2A3A_PATCH = resolvePatch(path.join(ROOT, "docs/recovery/2a3a/package_2a3a_frontend.patch"));
const PATH_2A3C_PATCH = resolvePatch(path.join(ROOT, "docs/recovery/2a3c/package_2a3c_studio_integration.patch"));
const PATH_2A3D_PATCH = resolvePatch(path.join(ROOT, "docs/recovery/2a3d/package_2a3d_studio_modernisation.patch"));

const UID_SUPER_ADMIN = "11111111-1111-4111-8111-111111111111";
const UID_REGULAR_USER = "22222222-2222-4222-8222-222222222222";
const ZQ_TEAM_UIDS = {
  editorial_lead: "66666666-6666-4666-8666-666666666601",
  curator: "66666666-6666-4666-8666-666666666602",
  partner_manager: "66666666-6666-4666-8666-666666666603",
  release_manager: "66666666-6666-4666-8666-666666666605",
  // translator (maja.zelen@example.zq) & extra curator (ana.petrovic@example.zq) intentionally
  // NOT pre-registered in auth.users so Studio dispatches real server-side invitations!
};

const results = [];
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}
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

/**
 * Loads the REAL TypeScript `studio_country_team_invite_edge_function.ts` into Node
 * (stripping only the 2 Deno URL imports that are unused when calling handleCountryTeamInviteRequest).
 */
async function loadRealEdgeFunctionHandler(tmpDir) {
  let src = fs.readFileSync(PATH_EDGE_FN_SRC, "utf8");
  src = src
    .replace(/^import\s+\{[^}]*\}\s+from\s+["']https:\/\/deno\.land\/[^"']+["'];?\s*$/gm, "const serve = () => {};")
    .replace(/^import\s+\{[^}]*\}\s+from\s+["']https:\/\/esm\.sh\/[^"']+["'];?\s*$/gm, "const createClient = () => ({});");
  const { code } = transformSync(src, { loader: "ts", format: "esm", target: "node22" });
  const outPath = path.join(tmpDir, "studio_country_team_invite_edge_fn.mjs");
  fs.writeFileSync(outPath, code, "utf8");
  const mod = await import(`file://${outPath}`);
  assert(typeof mod.handleCountryTeamInviteRequest === "function", "Failed to load handleCountryTeamInviteRequest");
  return mod;
}

/**
 * Builds a minimal server-side Supabase client adapter backed by real PGlite Postgres
 * for executing `handleCountryTeamInviteRequest` identically to Deno production runtime.
 */
function createPGliteEdgeSupabaseAdapter(db, tokenMap) {
  return {
    auth: {
      async getUser(token) {
        const user = tokenMap.get(token);
        if (!user) return { data: { user: null }, error: { message: "Invalid JWT" } };
        return { data: { user }, error: null };
      },
      admin: {
        async inviteUserByEmail() {
          throw new Error("Real auth.admin.inviteUserByEmail must NOT be called without mocked inviteProvider in isolated test");
        },
      },
    },
    from(table) {
      return {
        select() {
          const filters = [];
          const q = {
            eq(col, val) {
              filters.push([col, val]);
              return q;
            },
            async maybeSingle() {
              const where = filters.map(([c], i) => `${c} = $${i + 1}`).join(" AND ");
              const params = filters.map(([, v]) => v);
              const r = await db.query(
                `SELECT * FROM public.${table}${where ? ` WHERE ${where}` : ""} LIMIT 1`,
                params
              );
              return { data: r.rows[0] || null, error: null };
            },
          };
          return q;
        },
        update(patch) {
          const filters = [];
          const q = {
            eq(col, val) {
              filters.push([col, val]);
              return q;
            },
            then(resolve, reject) {
              const keys = Object.keys(patch);
              const sets = keys.map((k, i) => `${k} = $${i + 1}`).join(", ");
              const where = filters.map(([c], i) => `${c} = $${keys.length + i + 1}`).join(" AND ");
              const params = [...keys.map((k) => patch[k]), ...filters.map(([, v]) => v)];
              return db
                .query(`UPDATE public.${table} SET ${sets}${where ? ` WHERE ${where}` : ""}`, params)
                .then(() => resolve({ data: null, error: null }))
                .catch((err) => resolve({ data: null, error: { message: err.message } }));
            },
          };
          return q;
        },
        async insert(row) {
          try {
            const keys = Object.keys(row);
            const cols = keys.join(", ");
            const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");
            const params = keys.map((k) => row[k]);
            await db.query(`INSERT INTO public.${table} (${cols}) VALUES (${placeholders})`, params);
            return { data: null, error: null };
          } catch (err) {
            return { data: null, error: { message: err.message } };
          }
        },
      };
    },
  };
}

/**
 * Generates one complete synthetic ZQ ("Zelenia") 30-recommendation IDEMO-country-draft-v1
 * package (5 mandatoryRoots: true + 25 curated experiences across 4 service areas & all 7 languages).
 */
function buildSyntheticZqFull30Payload() {
  const areas = [
    { code: "sa-zq-capital-old-quarter", label: "Capital & Old Quarter", lat: 46.15, lng: 15.20 },
    { code: "sa-zq-alpine-highlands", label: "Alpine Highlands", lat: 46.52, lng: 14.92 },
    { code: "sa-zq-emerald-coast", label: "Emerald Coast", lat: 45.64, lng: 14.48 },
    { code: "sa-zq-vineyard-valley", label: "Vineyard Valley", lat: 45.92, lng: 15.65 },
  ];
  const categories = [
    "History & Culture",
    "Nature & Adventure",
    "Gastronomy",
    "Wellbeing",
    "Travel",
    "Nightlife",
  ];
  const names = [
    "Old Citadel & Clock Tower",
    "Cathedral of St. Aurelia",
    "Royal Cloister Archives",
    "Stone Bridge of Zelenia",
    "Founders' Heritage Quarter",
    "Emerald Gorge Suspension Walk",
    "Glacier Mirror Lake",
    "Highland Shepherd Terraces",
    "Cedar Ridge Observatory",
    "Silver Waterfall Trail",
    "Harbor Lantern Promenade",
    "Cliffside Limestone Cove",
    "Sailing Guild Pier",
    "Salt Pan Wildlife Sanctuary",
    "Coastal Botanical Gardens",
    "Hilltop Cellar Estate",
    "Amber Grape Harvest Cellars",
    "Artisan Bakery Courtyard",
    "Riverfront Spice Market",
    "Saffron & Honey Tasting Room",
    "Thermal Mineral Springs",
    "Pine Forest Hammam Pavilion",
    "Quiet Monastery Herb Garden",
    "Lakefront Sunrise Deck",
    "Chamber Music Conservatory",
    "Ceramicists' Guild Lane",
    "Contemporary Sculpture Park",
    "Sunset Rooftop Wine Bar",
    "Candlelit Jazz Vault",
    "Grand Opera Courtyard",
  ];

  const recommendations = names.map((title, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    const isMandatoryRoots = idx < 5;
    const area = areas[idx % areas.length];
    const cat = isMandatoryRoots ? "History & Culture" : categories[idx % categories.length];
    const lat = Number((area.lat + (idx % 5) * 0.014).toFixed(5));
    const lng = Number((area.lng + (idx % 4) * 0.018).toFixed(5));
    const shortEn = `Curated ${area.label} experience at ${title}, selected for authentic local character.`;
    const longEn = `${title} is an editorial highlight in ${area.label}, Zelenia, offering quiet depth, local craft, and memorable regional atmosphere.`;

    const mkTrans = (prefix) => ({
      title: prefix ? `${title} (${prefix})` : title,
      tagline: `Signature highlight in ${area.label}`,
      shortDescription: shortEn,
      longDescription: longEn,
      location: `${area.label}, Zelenia`,
      bestTimeToVisit: "Morning or late afternoon",
      insiderTip: "Arrive early to enjoy quiet courtyard light.",
    });

    return {
      key: `ZQ-${num}`,
      mandatoryRoots: isMandatoryRoots,
      pillar: isMandatoryRoots ? "roots" : idx % 3 === 0 ? "nature" : "culture",
      category: cat,
      serviceAreaId: area.code,
      coordinates: { lat, lng },
      recommendedVisitDuration: 90 + (idx % 3) * 30,
      travelOrigin: "Capital Hub",
      travelTimeMinutes: 15 + (idx % 5) * 10,
      estimatedCost: idx % 3 === 0 ? "€" : "€€",
      preferredTransport: "Walk / Local Driver",
      seasonality: "Year-round",
      practicalInfo: {
        opening_hours: "09:00–19:00",
        admission_fee: idx % 2 === 0 ? "Free" : "€12",
        website: `https://zelenia.example.zq/places/zq-${num}`,
      },
      translations: {
        en: mkTrans(""),
        sr: mkTrans("SR"),
        de: mkTrans("DE"),
        es: mkTrans("ES"),
        hu: mkTrans("HU"),
        ru: mkTrans("RU"),
        zh: mkTrans("ZH"),
      },
      humanityConnection: "Hosted alongside independent Zelenian artisans and heritage stewards.",
      sources: [{ label: "Zelenia Editorial Field Notes", url: "https://zelenia.example.zq" }],
      checkedOn: "2026-12-25",
      media: [],
      editorialBrief: `Synthetic ZQ test place #${num} for Package 2A.3d self-service validation.`,
      reviewWarnings: [],
      coordinateX: Number((((idx % 7) - 3) * 0.25).toFixed(2)),
      coordinateY: Number((((idx % 5) - 2) * 0.3).toFixed(2)),
      moods: isMandatoryRoots ? ["reflective", "cultural"] : ["authentic", "calm"],
      energy: 40 + (idx % 4) * 15,
      social: 35 + (idx % 3) * 20,
      luxury: 55 + (idx % 3) * 15,
      urbanity: idx % 2 === 0 ? 70 : 25,
      nature: idx % 2 === 0 ? 30 : 80,
      weatherDependency: "low",
      budgetLevel: "moderate",
      familySuitability: true,
      accessibility: idx % 2 === 0,
      premiumLevel: isMandatoryRoots ? "signature" : "curated",
    };
  });

  return {
    format: "IDEMO-country-draft-v1",
    countryCode: "ZQ",
    mode: "draft",
    recommendations,
  };
}

/**
 * Generates a complete 30-row RFC-4180 CSV file matching the exact columns of
 * IDEMO's downloadable CSV template (opens in Excel), with 5 mandatoryRoots=true
 * and 25 curated experiences across all 4 ZQ service areas.
 */
function buildSyntheticZqFull30Csv() {
  const payload = buildSyntheticZqFull30Payload();
  const headers = [
    "key",
    "mandatoryRoots",
    "pillar",
    "category",
    "serviceAreaId",
    "title_en",
    "location_en",
    "shortDescription_en",
    "longDescription_en",
    "latitude",
    "longitude",
    "recommendedVisitDuration",
    "travelTimeMinutes",
    "estimatedCost",
    "preferredTransport",
    "seasonality",
    "bestTimeToVisit_en",
    "insiderTip_en",
    "opening_hours",
    "admission_fee",
    "website",
    "editorialBrief",
    "humanityConnection",
  ];

  const csvCell = (val) => {
    const s = String(val ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const lines = [headers.join(",")];
  for (const r of payload.recommendations) {
    const row = [
      r.key,
      r.mandatoryRoots ? "true" : "false",
      r.pillar,
      r.category,
      r.serviceAreaId,
      r.translations.en.title,
      r.translations.en.location,
      r.translations.en.shortDescription,
      r.translations.en.longDescription,
      r.coordinates.lat,
      r.coordinates.lng,
      r.recommendedVisitDuration,
      r.travelTimeMinutes,
      r.estimatedCost,
      r.preferredTransport,
      r.seasonality,
      r.translations.en.bestTimeToVisit,
      r.translations.en.insiderTip,
      r.practicalInfo.opening_hours,
      r.practicalInfo.admission_fee,
      r.practicalInfo.website,
      r.editorialBrief,
      r.humanityConnection,
    ];
    lines.push(row.map(csvCell).join(","));
  }
  return lines.join("\n") + "\n";
}

/**
 * Intentionally invalid JSON to prove plain-English corrective error recovery (zero DB writes).
 */
function buildInvalidZqPayloadForErrorRecovery() {
  return {
    format: "IDEMO-country-draft-v1",
    countryCode: "ZQ",
    mode: "draft",
    recommendations: [
      {
        key: "ZQ-01",
        mandatoryRoots: true,
        pillar: "roots",
        category: "History & Culture",
        serviceAreaId: "sa-zq-capital-old-quarter",
        coordinates: { lat: null, lng: null },
        recommendedVisitDuration: 60,
        travelOrigin: "Capital Hub",
        travelTimeMinutes: 10,
        estimatedCost: "€",
        preferredTransport: "Walk",
        seasonality: "Year-round",
        practicalInfo: { opening_hours: null, admission_fee: null, website: null },
        translations: {
          en: {
            title: "Incomplete Citadel Draft",
            shortDescription: "Missing coordinates and wrong full_30 count.",
          },
        },
        humanityConnection: null,
        sources: [],
        checkedOn: "2026-12-25",
        media: [],
        editorialBrief: "Intentional error test",
        reviewWarnings: [],
      },
    ],
  };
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

    -- Seed ONLY existing countries (RS, ME, HR, HU). ZERO ZQ configuration!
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

  // Apply verified 2A.2b + 2A.3a + 2A.3b + 2A.3d SQL migrations
  await db.exec(fs.readFileSync(PATH_2A2B_FORWARD, "utf8"));
  await db.exec(fs.readFileSync(PATH_2A3A_FORWARD, "utf8"));
  await db.exec(fs.readFileSync(PATH_2A3B_SQL, "utf8"));
  await db.exec(fs.readFileSync(PATH_2A3D_SQL, "utf8"));

  // Seed Super Admin, regular non-admin user, + 4 pre-existing ZQ auth users
  await db.query(
    `INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
     VALUES ($1, 'creator.superadmin@example.zq', '{"role":"super_admin"}'::jsonb, '{"full_name":"Danilo D."}'::jsonb)`,
    [UID_SUPER_ADMIN]
  );
  await db.query(
    `INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
     VALUES ($1, 'regular.user@example.zq', '{}'::jsonb, '{"full_name":"Regular User"}'::jsonb)`,
    [UID_REGULAR_USER]
  );
  const seededTeam = [
    { uid: ZQ_TEAM_UIDS.editorial_lead, email: "elena.novak@example.zq", name: "Elena Novak" },
    { uid: ZQ_TEAM_UIDS.curator, email: "marko.kovac@example.zq", name: "Marko Kovač" },
    { uid: ZQ_TEAM_UIDS.partner_manager, email: "sara.vidmar@example.zq", name: "Sara Vidmar" },
    { uid: ZQ_TEAM_UIDS.release_manager, email: "luka.horvat@example.zq", name: "Luka Horvat" },
  ];
  for (const m of seededTeam) {
    await db.query(
      `INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
       VALUES ($1, $2, '{}'::jsonb, $3::jsonb)`,
      [m.uid, m.email, JSON.stringify({ full_name: m.name })]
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

function startIsolatedBridgeAndStaticServer(db, distDirRef, edgeFnMod) {
  const superAdminToken = "isolated-2a3d-superadmin-jwt";
  const regularUserToken = "isolated-2a3d-regular-jwt";

  const superAdminUser = {
    id: UID_SUPER_ADMIN,
    aud: "authenticated",
    role: "authenticated",
    email: "creator.superadmin@example.zq",
    app_metadata: { provider: "email", providers: ["email"], role: "super_admin" },
    user_metadata: { full_name: "Danilo D.", name: "Danilo D." },
    created_at: "2026-12-25T00:00:00.000Z",
  };
  const regularUser = {
    id: UID_REGULAR_USER,
    aud: "authenticated",
    role: "authenticated",
    email: "regular.user@example.zq",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { full_name: "Regular User" },
    created_at: "2026-12-25T00:00:00.000Z",
  };

  const tokenMap = new Map([
    [superAdminToken, superAdminUser],
    [regularUserToken, regularUser],
  ]);

  const edgeSupabaseAdapter = createPGliteEdgeSupabaseAdapter(db, tokenMap);
  const rpcCallsLog = [];
  const restCallsLog = [];
  const mockedInviteDeliveries = [];
  const inviteDeliveryControl = { simulateUnavailable: false };

  const mockedInviteProvider = {
    async inviteUserByEmail(email, options) {
      if (inviteDeliveryControl.simulateUnavailable) {
        return {
          data: null,
          error: { message: "MOCK_PROVIDER_TEMPORARILY_UNAVAILABLE" },
        };
      }
      const syntheticUserId = crypto.randomUUID();
      mockedInviteDeliveries.push({
        email,
        syntheticUserId,
        metadata: options?.data || {},
        redirectTo: options?.redirectTo || null,
        dispatchedAt: new Date().toISOString(),
        realEmailSent: false,
      });
      return { data: { user: { id: syntheticUserId, email } }, error: null };
    },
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

    // --- Real Server-Side Edge Function Route: /functions/v1/studio_country_team_invite ---
    if (pathname === "/functions/v1/studio_country_team_invite") {
      const rawBody = req.method === "OPTIONS" ? "" : await readRawBody(req);
      const webHeaders = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === "string") webHeaders.set(k, v);
        else if (Array.isArray(v)) webHeaders.set(k, v.join(", "));
      }
      const webReq = new Request(`http://127.0.0.1${pathname}`, {
        method: req.method,
        headers: webHeaders,
        body: req.method === "OPTIONS" || req.method === "GET" ? undefined : rawBody,
      });

      const webRes = await edgeFnMod.handleCountryTeamInviteRequest(webReq, {
        supabase: edgeSupabaseAdapter,
        inviteProvider: mockedInviteProvider,
        allowedOriginsEnv: "",
      });

      const outHeaders = {};
      webRes.headers.forEach((val, key) => {
        outHeaders[key] = val;
      });
      const text = await webRes.text();
      res.writeHead(webRes.status, outHeaders);
      res.end(text);
      return;
    }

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
      const email = String(body.email || "").toLowerCase();
      if (email === "creator.superadmin@example.zq") {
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
      const body = await readJsonBody();
      rpcCallsLog.push({ fnName, actorRole: actor.appRole || actor.role, paramsKeys: Object.keys(body) });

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
        clauses.push(`r.country_code = $${params.length}`);
      }
      if (publishedEq === "eq.true") {
        clauses.push(`r.is_published = TRUE`);
      } else if (publishedEq === "eq.false") {
        clauses.push(`r.is_published = FALSE`);
      }
      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
      try {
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

    // --- Serve Built Disposable Studio App + Static Assets from /public ---
    const distDir = distDirRef.current;
    if (!distDir) {
      res.writeHead(503);
      res.end("Building...");
      return;
    }
    let relPath = pathname === "/" ? "studio-isolated-2a3d.html" : pathname.replace(/^\/+/, "");
    let fullPath = path.join(distDir, relPath);
    if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      const publicPath = path.join(ROOT, "public", relPath);
      if (fs.existsSync(publicPath) && !fs.statSync(publicPath).isDirectory()) {
        fullPath = publicPath;
      } else {
        fullPath = path.join(distDir, "studio-isolated-2a3d.html");
      }
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(fullPath).pipe(res);
  });

  return {
    server,
    rpcCallsLog,
    restCallsLog,
    mockedInviteDeliveries,
    inviteDeliveryControl,
    superAdminToken,
    regularUserToken,
  };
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
    await new Promise((r) => setTimeout(r, 350));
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

function buildDisposablePatchedStudioApp(tmpDir, bridgeBaseUrl) {
  fs.cpSync(path.join(ROOT, "src"), path.join(tmpDir, "src"), { recursive: true });
  fs.cpSync(path.join(ROOT, "public"), path.join(tmpDir, "public"), { recursive: true });
  for (const f of ["package.json", "tsconfig.json", "vite.config.ts", "index.html"]) {
    const srcF = path.join(ROOT, f);
    if (fs.existsSync(srcF)) fs.copyFileSync(srcF, path.join(tmpDir, f));
  }
  fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(tmpDir, "node_modules"));

  execFileSync("git", ["init", "-q"], { cwd: tmpDir });
  execFileSync("git", ["apply", PATH_2A3A_PATCH], { cwd: tmpDir });
  execFileSync("git", ["apply", PATH_2A3C_PATCH], { cwd: tmpDir });
  execFileSync("git", ["apply", PATH_2A3D_PATCH], { cwd: tmpDir });

  // Isolated Studio-only entry point pointing at our local PGlite bridge
  const entryHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>IDEMO Studio — Isolated 2A.3d Verification</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;0,700;0,800;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
  </head>
  <body class="bg-[#FAF9F5] text-[#2D3025]">
    <div id="root"></div>
    <script type="module" src="/src/studioIsolated2a3dEntry.tsx"></script>
  </body>
</html>`;
  fs.writeFileSync(path.join(tmpDir, "studio-isolated-2a3d.html"), entryHtml, "utf8");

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
  fs.writeFileSync(path.join(tmpDir, "src/studioIsolated2a3dEntry.tsx"), entryTsx, "utf8");

  const viteCfg = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(${JSON.stringify(bridgeBaseUrl)}),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('isolated-2a3d-anon-key'),
  },
  build: {
    outDir: 'dist-2a3d',
    emptyOutDir: true,
    rollupOptions: {
      input: 'studio-isolated-2a3d.html',
    },
  },
});
`;
  fs.writeFileSync(path.join(tmpDir, "vite.2a3d.config.mjs"), viteCfg, "utf8");

  execFileSync(
    path.join(ROOT, "node_modules/.bin/vite"),
    ["build", "--config", "vite.2a3d.config.mjs"],
    { cwd: tmpDir, stdio: "pipe" }
  );

  return path.join(tmpDir, "dist-2a3d");
}

async function run() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-2a3d-e2e-"));
  const chromeProfileDir = path.join(tmpDir, "chrome-profile");
  fs.mkdirSync(chromeProfileDir, { recursive: true });

  // Write synthetic ZQ fixtures to tmpDir for real browser file-input uploads
  const invalidJsonPath = path.join(tmpDir, "zq_invalid_missing_coords.json");
  const validFull30CsvPath = path.join(tmpDir, "zq_full_30_draft.csv");
  const validFull30Payload = buildSyntheticZqFull30Payload();
  fs.writeFileSync(invalidJsonPath, JSON.stringify(buildInvalidZqPayloadForErrorRecovery(), null, 2));
  fs.writeFileSync(validFull30CsvPath, buildSyntheticZqFull30Csv(), "utf8");

  let db;
  let server;
  let chromeProc;
  let chromeWs;

  try {
    console.log("1. Bootstrapping isolated Postgres 17 (PGlite) + loading real Edge Function handler...");
    db = await bootstrapIsolatedPostgres();
    const edgeFnMod = await loadRealEdgeFunctionHandler(tmpDir);

    // Verify ZERO ZQ configuration exists at start
    const initialZqCheck = await db.query(`SELECT COUNT(*)::int AS cnt FROM public.countries WHERE code = 'ZQ'`);
    assert(initialZqCheck.rows[0].cnt === 0, "ZQ must NOT exist before self-service wizard runs");
    recordPass("E0_ZERO_CONFIG_BASELINE", "Confirmed zero ZQ country, service areas, recommendations, or team grants in DB at startup.");

    const distDirRef = { current: null };
    const bridge = startIsolatedBridgeAndStaticServer(db, distDirRef, edgeFnMod);
    server = bridge.server;

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    console.log(`2. Building disposable patched Studio bundle (2A.3a + 2A.3c + 2A.3d) for ${baseUrl}...`);
    distDirRef.current = buildDisposablePatchedStudioApp(tmpDir, baseUrl);
    recordPass("E1_PATCHED_STUDIO_BUILD", "All 3 patches (2A.3a + 2A.3c + 2A.3d) applied & compiled cleanly in disposable /tmp workspace.");

    // --- E2: Direct Security Boundary Checks on Real Server-Side Edge Function ---
    const fnUrl = `${baseUrl}/functions/v1/studio_country_team_invite`;
    const rUnauth = await fetch(fnUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseUrl },
      body: JSON.stringify({ country_code: "RS", email: "alice@example.zq", assigned_role: "curator" }),
    });
    assert(rUnauth.status === 401, `Expected 401 for unauthenticated invite call, got ${rUnauth.status}`);
    assert(rUnauth.headers.get("access-control-allow-origin") !== "*", "CORS must NEVER emit wildcard '*'");

    const rNonAdmin = await fetch(fnUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
        Authorization: `Bearer ${bridge.regularUserToken}`,
      },
      body: JSON.stringify({ country_code: "RS", email: "alice@example.zq", assigned_role: "curator" }),
    });
    assert(rNonAdmin.status === 403, `Expected 403 for non-Super-Admin invite call, got ${rNonAdmin.status}`);

    const rShared = await fetch(fnUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
        Authorization: `Bearer ${bridge.superAdminToken}`,
      },
      body: JSON.stringify({ country_code: "RS", email: "team@example.zq", assigned_role: "curator" }),
    });
    assert(rShared.status === 400, `Expected 400 for shared mailbox, got ${rShared.status}`);

    const rPubTrue = await fetch(fnUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
        Authorization: `Bearer ${bridge.superAdminToken}`,
      },
      body: JSON.stringify({
        country_code: "RS",
        email: "alice@example.zq",
        assigned_role: "curator",
        can_publish_public: true,
      }),
    });
    assert(rPubTrue.status === 400, `Expected 400 when requesting can_publish_public=true, got ${rPubTrue.status}`);
    assert(bridge.mockedInviteDeliveries.length === 0, "Blocked calls must NEVER invoke delivery provider");
    recordPass(
      "E2_EDGE_FUNCTION_SECURITY_BOUNDARIES",
      "Real server-side studio_country_team_invite verified: unauth=401, non-Super-Admin=403, shared-mailbox=400, can_publish_public=true=400, no wildcard CORS, 0 deliveries."
    );

    console.log("3. Launching headless Chromium CDP (1440x1020)...");
    const chrome = await launchChromeCDP(chromeProfileDir);
    chromeProc = chrome.proc;
    chromeWs = chrome.ws;
    const cdp = chrome.cdp;

    await cdp.setViewport(1440, 1020, false);
    await cdp.send("Page.navigate", { url: baseUrl });

    // Wait for StudioAuthShell email input & sign in as Super Admin
    await cdp.waitFor(`Boolean(document.querySelector('input[autocomplete="email"]'))`, 20000, "Studio login form");
    await cdp.setInputValue('input[autocomplete="email"]', "creator.superadmin@example.zq");
    await cdp.setInputValue('input[type="password"]', "synthetic-e2e-pass");
    await cdp.click('button[type="submit"]');

    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-dashboard-workspace"]'))`, 20000, "Modernised Studio Dashboard");
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-admin-guide-panel"]'))`, 10000, "Admin Guide desktop drawer");

    const dashInfo = await cdp.eval(`(() => ({
      bodyBg: getComputedStyle(document.body).backgroundColor,
      hasGuide: Boolean(document.querySelector('[data-testid="studio-admin-guide-panel"]')),
      hasAddCountryBtn: Boolean(document.querySelector('[data-testid="dashboard-add-country-btn"]')),
      statusChip: document.querySelector('[data-testid="studio-header-status-chip"]')?.textContent?.trim(),
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }))()`);
    assert(dashInfo.hasGuide && dashInfo.hasAddCountryBtn, "Dashboard missing Admin Guide or Add Country CTA");
    assert(dashInfo.statusChip === "Live", `Expected RS status chip 'Live', got '${dashInfo.statusChip}'`);
    assert(!dashInfo.overflow, "Horizontal overflow detected on desktop dashboard");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "01_studio_dashboard_modernised.png"));
    recordPass("E3_MODERNISED_DASHBOARD_RS_CONTINUITY", "Modernised Ivory/Oxblood/Charcoal Studio Dashboard rendered with RS Live continuity & Admin Guide.");

    // --- Step 1: Open Add Country Wizard -> Create Brand-New Country ZQ ("Zelenia") from ZERO ---
    await cdp.click('[data-testid="dashboard-add-country-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-add-country-wizard"]'))`, 10000, "Add Country Wizard");

    await cdp.setInputValue('[data-testid="wizard-country-preset-select"]', "__CUSTOM__");
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-custom-name-input"]'))`, 5000, "Custom country inputs");
    await cdp.setInputValue('[data-testid="wizard-country-code-input"]', "ZQ");
    await cdp.setInputValue('[data-testid="wizard-custom-name-input"]', "Zelenia");
    await cdp.setInputValue('[data-testid="wizard-custom-local-name-input"]', "Zelenija");
    await cdp.setInputValue('[data-testid="wizard-currency-select"]', "EUR");
    await cdp.setInputValue('[data-testid="wizard-language-select"]', "en");
    await cdp.setInputValue('[data-testid="wizard-timezone-select"]', "Europe/Belgrade");
    await cdp.setInputValue('[data-testid="wizard-calling-code-select"]', "+99");

    // Save draft first (proving Save & Resume)
    await cdp.click('[data-testid="wizard-save-draft-btn"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-banner"]')?.textContent?.includes('Draft saved for Zelenia (ZQ)')`, 10000, "Step 1 save draft banner");

    const zqRow = await db.query(`SELECT code, name_en, public_launch_status, allow_franchise_direct_publish, is_test_country FROM public.countries WHERE code = 'ZQ'`);
    assert(zqRow.rows.length === 1, "ZQ country row was not created in Postgres");
    assert(zqRow.rows[0].public_launch_status === "STUDIO_DRAFT", "ZQ must be STUDIO_DRAFT");
    assert(zqRow.rows[0].allow_franchise_direct_publish === false, "ZQ allow_franchise_direct_publish must be FALSE");
    assert(zqRow.rows[0].is_test_country === true, "ZQ must be marked is_test_country=TRUE");

    const anonCountries = await execAsRole(db, { role: "anon" }, `SELECT code FROM public.countries WHERE code = 'ZQ'`);
    assert(anonCountries.rows.length === 0, "Anon leaked ZQ country row!");

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "02_add_country_step1_details.png"));

    // Prove Save & Resume
    await cdp.click('[data-testid="wizard-back-workspace-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-dashboard-workspace"]'))`, 8000, "Returned to workspace");
    await cdp.click('[data-testid="studio-nav-add-country"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="resume-draft-ZQ"]'))`, 8000, "Resume ZQ draft button");
    await cdp.click('[data-testid="resume-draft-ZQ"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-hero-country-name"]')?.textContent?.trim() === 'Zelenia'`, 8000, "Resumed Zelenia draft");
    recordPass("E4_ADD_COUNTRY_STEP1_SAVE_AND_RESUME", "Created ZQ ('Zelenia') from zero config as STUDIO_DRAFT (anon=0) and verified Save & Resume draft.");

    // --- Step 2: Add 4 Destination Areas ---
    await cdp.click('[data-testid="wizard-continue-destinations-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-area-name-input"]'))`, 8000, "Wizard Step 2");

    const zqAreas = [
      ["Capital & Old Quarter", "Glavni grad"],
      ["Alpine Highlands", "Alpske visoravni"],
      ["Emerald Coast", "Smaragdna obala"],
      ["Vineyard Valley", "Dolina vinograda"],
    ];
    for (const [en, loc] of zqAreas) {
      await cdp.setInputValue('[data-testid="wizard-area-name-input"]', en);
      await cdp.setInputValue('[data-testid="wizard-area-local-input"]', loc);
      await cdp.click('[data-testid="wizard-add-area-btn"]');
    }
    await cdp.waitFor(`document.querySelectorAll('[data-testid="wizard-areas-list"] > div').length === 4`, 8000, "4 areas added");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "03_add_country_step2_destinations.png"));

    await cdp.click('[data-testid="wizard-continue-recommendations-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-draft-file-input"]'))`, 10000, "Wizard Step 3");

    const dbAreas = await db.query(`SELECT code, name_en FROM public.service_areas WHERE country_code = 'ZQ' ORDER BY code`);
    assert(dbAreas.rows.length === 4, `Expected 4 ZQ service areas in Postgres, got ${dbAreas.rows.length}`);
    recordPass("E5_STEP2_DESTINATIONS_PERSISTED", `Persisted 4 ZQ service areas via Studio wizard: ${dbAreas.rows.map((r) => r.code).join(", ")}.`);

    // --- Step 3a: Verify Renamed CSV Label + Invalid JSON Plain-English Error Recovery ---
    const step3CsvLabel = await cdp.eval(`document.querySelector('[data-testid="wizard-download-csv-template-btn"]')?.textContent?.trim()`);
    assert(
      step3CsvLabel === "Download CSV template (opens in Excel)",
      `Expected Step 3 label 'Download CSV template (opens in Excel)', got '${step3CsvLabel}'`
    );
    const hasLegacyExcelLabel = await cdp.eval(`document.body.innerText.includes('Download Excel template')`);
    assert(!hasLegacyExcelLabel, "Legacy 'Download Excel template' label still present in Step 3!");

    await cdp.uploadFile('[data-testid="wizard-draft-file-input"]', invalidJsonPath);
    await cdp.waitFor(`document.body.innerText.includes('zq_invalid_missing_coords.json')`, 8000, "Invalid file loaded");
    await cdp.click('[data-testid="wizard-validate-preview-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-validation-errors"]'))`, 10000, "Plain-English blocking errors box");

    const errText = await cdp.eval(`document.querySelector('[data-testid="wizard-validation-errors"]').innerText`);
    assert(errText.includes("missing a valid map pin") || errText.includes("30 places"), `Expected plain-English error text, got: ${errText}`);
    const dbRecsAfterError = await db.query(`SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ZQ'`);
    assert(dbRecsAfterError.rows[0].cnt === 0, "Invalid upload wrote rows to Postgres!");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "04_add_country_step3_error_recovery.png"));
    recordPass("E6_PLAIN_ENGLISH_ERROR_RECOVERY_AND_CSV_LABEL", "Verified 'Download CSV template (opens in Excel)' label + invalid JSON blocked with plain-English instructions and 0 DB writes.");

    // --- Step 3b: Complete 30-Recommendation CSV Import End-to-End + Duplicate Prevention + JSON Compatibility ---
    await cdp.uploadFile('[data-testid="wizard-draft-file-input"]', validFull30CsvPath);
    await cdp.waitFor(`document.body.innerText.includes('zq_full_30_draft.csv')`, 8000, "Valid full_30 CSV loaded");
    await cdp.click('[data-testid="wizard-validate-preview-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-preview-ready-card"]'))`, 10000, "Valid CSV preview box");

    // Confirm ZERO writes before Super Admin explicit confirmation
    const dbBeforeConfirm = await db.query(`SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ZQ'`);
    assert(dbBeforeConfirm.rows[0].cnt === 0, "CSV preview must NOT write recommendations before confirmation");

    await cdp.click('[data-testid="wizard-confirm-import-checkbox"]');
    await cdp.click('[data-testid="wizard-confirm-import-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-import-receipt"]'))`, 15000, "CSV import receipt");

    const dbAfterImport = await db.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE is_published = FALSE)::int AS unpublished,
        COUNT(*) FILTER (WHERE image_url IS NULL)::int AS null_images,
        COUNT(*) FILTER (WHERE LOWER(COALESCE(metadata->>'mandatoryRoots', metadata->>'mandatory_roots', 'false')) = 'true')::int AS mandatory_roots
      FROM public.recommendations WHERE country_code = 'ZQ'
    `);
    assert(dbAfterImport.rows[0].total === 30, `Expected 30 ZQ recommendations from CSV, got ${dbAfterImport.rows[0].total}`);
    assert(dbAfterImport.rows[0].unpublished === 30, "All 30 CSV-imported recommendations must be unpublished drafts");
    assert(dbAfterImport.rows[0].null_images === 30, "Principle 40 violated: image_url must remain NULL on CSV draft import");
    assert(dbAfterImport.rows[0].mandatory_roots === 5, `Expected 5 mandatory ROOTS from CSV, got ${dbAfterImport.rows[0].mandatory_roots}`);

    const rootsCol = await db.query(`SELECT id, is_published, array_length(recommendation_ids, 1) AS member_cnt FROM public.editorial_collections WHERE country_code = 'ZQ'`);
    assert(rootsCol.rows.length === 1 && rootsCol.rows[0].is_published === false && rootsCol.rows[0].member_cnt === 5, "Expected 1 unpublished ROOTS collection with 5 members");

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "05_add_country_step3_preview_and_import.png"), { scrollY: 320 });

    // Re-import the exact same 30-row CSV to prove duplicate prevention (idempotency)
    await cdp.click('[data-testid="wizard-validate-preview-btn"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-preview-ready-card"]')?.textContent?.includes('30')`, 10000, "CSV re-import preview");
    await cdp.click('[data-testid="wizard-confirm-import-checkbox"]');
    await cdp.click('[data-testid="wizard-confirm-import-btn"]');
    await cdp.waitFor(`document.querySelector('[data-testid="wizard-import-receipt"]')?.textContent?.includes('Imported 0 new · 30 updated')`, 15000, "Idempotent CSV re-import receipt");

    const dbAfterReimport = await db.query(`SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ZQ'`);
    assert(dbAfterReimport.rows[0].cnt === 30, `Duplicate prevention failed on CSV re-import! Got ${dbAfterReimport.rows[0].cnt} rows`);

    // Also prove JSON (IDEMO-country-draft-v1) compatibility remains 100% intact (patch_draft of 2 places)
    const jsonPatchPreview = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS res`,
      [
        JSON.stringify({
          format: "IDEMO-country-draft-v1",
          countryCode: "ZQ",
          mode: "draft",
          recommendations: validFull30Payload.recommendations.slice(0, 2),
        }),
      ]
    );
    assert(
      jsonPatchPreview.rows[0].res?.valid === true && jsonPatchPreview.rows[0].res?.summary?.to_update === 2,
      "JSON IDEMO-country-draft-v1 patch_draft compatibility check failed"
    );
    recordPass(
      "E7_COMPLETE_30_REC_CSV_IMPORT_AND_JSON_COMPAT",
      "Imported complete 30-row CSV (5 mandatory ROOTS, 25 curated, 0 published, 30 image_url=NULL) + idempotent CSV re-import (0 new, 30 updated) + JSON patch_draft verified."
    );

    // --- Step 4: Team & Access — All 4 States (Active, Sent, Prepared, Revoked) + Mocked Delivery + Loop Stability ---
    const teamListCallsBefore = bridge.rpcCallsLog.filter((c) => c.fnName === "idemo_list_country_team_members_secure").length;
    await cdp.click('[data-testid="wizard-continue-team-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-team-access-section"]'))`, 10000, "Step 4 Team & Access");

    // 1. Shared mailbox blocked in UI
    await cdp.setInputValue('[data-testid="team-invite-email-input"]', "team@example.zq");
    await cdp.setInputValue('[data-testid="team-invite-role-select"]', "curator");
    await cdp.click('[data-testid="send-team-invitation-btn"]');
    await cdp.waitFor(`document.querySelector('[data-testid="team-action-feedback"]')?.textContent?.includes('shared team inbox')`, 8000, "Shared inbox rejection feedback");

    // 2. Grant 4 pre-existing auth accounts -> Active (all publishing OFF)
    const activeAccounts = [
      ["elena.novak@example.zq", "Elena Novak", "editorial_lead"],
      ["marko.kovac@example.zq", "Marko Kovač", "curator"],
      ["sara.vidmar@example.zq", "Sara Vidmar", "partner_manager"],
      ["luka.horvat@example.zq", "Luka Horvat", "release_manager"],
    ];
    for (const [email, name, role] of activeAccounts) {
      await cdp.setInputValue('[data-testid="team-invite-email-input"]', email);
      await cdp.setInputValue('[data-testid="team-invite-name-input"]', name);
      await cdp.setInputValue('[data-testid="team-invite-role-select"]', role);
      await cdp.click('[data-testid="send-team-invitation-btn"]');
      await cdp.waitFor(`Boolean(document.querySelector('[data-testid="team-member-row-${role}"]'))`, 10000, `Active row for ${role}`);
    }

    // 3. Revoke partner_manager live -> Revoked
    await cdp.click('[data-testid="team-member-menu-partner_manager"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="revoke-member-btn-partner_manager"]'))`, 5000, "Revoke menu item");
    await cdp.click('[data-testid="revoke-member-btn-partner_manager"]');
    await cdp.waitFor(`document.querySelector('[data-testid="team-status-partner_manager"]')?.textContent?.includes('Revoked')`, 10000, "Partner Manager Revoked badge");

    // 4. Invite brand-new colleague (maja.zelen@example.zq, Translator) via REAL Edge Function + mocked delivery -> Sent!
    await cdp.setInputValue('[data-testid="team-invite-email-input"]', "maja.zelen@example.zq");
    await cdp.setInputValue('[data-testid="team-invite-name-input"]', "Maja Zelen");
    await cdp.setInputValue('[data-testid="team-invite-role-select"]', "translator");
    await cdp.click('[data-testid="send-team-invitation-btn"]');
    await cdp.waitFor(
      `document.querySelector('[data-testid="team-status-sent-translator"]')?.textContent?.includes('Sent')`,
      10000,
      "Sent badge for Maja Zelen"
    );

    // Verify mocked delivery provider received call, zero real emails, countries.config.teamInvitations persisted,
    // audit_logs recorded STUDIO_COUNTRY_TEAM_INVITE_SENT, and NO fake studio_country_access row was created!
    assert(bridge.mockedInviteDeliveries.length === 1, `Expected 1 mocked invite delivery, got ${bridge.mockedInviteDeliveries.length}`);
    assert(bridge.mockedInviteDeliveries[0].email === "maja.zelen@example.zq" && bridge.mockedInviteDeliveries[0].realEmailSent === false, "Mocked delivery mismatch");
    const dbGrantsAfterSent = await db.query(`SELECT assigned_role, can_publish_public, is_active FROM public.studio_country_access WHERE country_code = 'ZQ'`);
    assert(dbGrantsAfterSent.rows.length === 4, `Pending Sent invite MUST NOT create studio_country_access row; got ${dbGrantsAfterSent.rows.length}`);
    assert(dbGrantsAfterSent.rows.every((g) => g.can_publish_public === false), "Publication authority MUST be FALSE by default");

    const inviteAudit = await db.query(`SELECT action FROM public.audit_logs WHERE action = 'STUDIO_COUNTRY_TEAM_INVITE_SENT' AND resource_id = 'ZQ'`);
    assert(inviteAudit.rows.length === 1, "Expected STUDIO_COUNTRY_TEAM_INVITE_SENT audit log row");

    // 5. Simulate temporary delivery unavailability for ana.petrovic@example.zq -> Prepared (honest non-sent state!)
    bridge.inviteDeliveryControl.simulateUnavailable = true;
    await cdp.setInputValue('[data-testid="team-invite-email-input"]', "ana.petrovic@example.zq");
    await cdp.setInputValue('[data-testid="team-invite-name-input"]', "Ana Petrović");
    await cdp.setInputValue('[data-testid="team-invite-role-select"]', "curator");
    await cdp.click('[data-testid="send-team-invitation-btn"]');
    await cdp.waitFor(
      `document.querySelector('[data-testid="team-status-prepared-curator"]')?.textContent?.includes('Prepared')`,
      10000,
      "Prepared badge for Ana Petrović"
    );
    bridge.inviteDeliveryControl.simulateUnavailable = false;

    // Capture Screenshot 06 showing ALL FOUR distinct states side-by-side: Active, Sent, Prepared, Revoked!
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "06_team_and_access_roles_and_revoke.png"), { scrollY: 295 });

    // 6. Now test Prepared -> Sent retry via "Send invitation now", then cancel sent invite!
    await cdp.click('[data-testid="team-prepared-menu-curator"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="retry-send-prepared-btn-curator"]'))`, 5000, "Retry send menu item");
    await cdp.click('[data-testid="retry-send-prepared-btn-curator"]');
    await cdp.waitFor(
      `Boolean(document.querySelector('[data-testid="team-sent-row-curator"]')) && !document.querySelector('[data-testid="team-prepared-row-curator"]')`,
      10000,
      "Prepared -> Sent transition"
    );
    assert(bridge.mockedInviteDeliveries.length === 2, "Retry dispatch did not hit mocked delivery provider");

    await cdp.click('[data-testid="team-sent-menu-curator"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="cancel-sent-invite-btn-curator"]'))`, 5000, "Cancel sent invite button");
    await cdp.click('[data-testid="cancel-sent-invite-btn-curator"]');
    await cdp.waitFor(`!document.querySelector('[data-testid="team-sent-row-curator"]')`, 10000, "Cancelled sent invite removed");

    // Verify zero React update loop on Step 4!
    await new Promise((r) => setTimeout(r, 400));
    const teamListCallsAfter = bridge.rpcCallsLog.filter((c) => c.fnName === "idemo_list_country_team_members_secure").length;
    const step4TeamCalls = teamListCallsAfter - teamListCallsBefore;
    assert(step4TeamCalls <= 15, `Excessive team list RPC calls (${step4TeamCalls}) — possible React update loop!`);
    const hasLoopConsoleError = [...cdp.consoleErrors, ...cdp.pageErrors].some((e) =>
      /maximum update depth|too many re-renders/i.test(e)
    );
    assert(!hasLoopConsoleError, "React update loop error detected in browser console!");
    recordPass(
      "E8_TEAM_4_STATES_MOCKED_INVITE_AND_LOOP_STABILITY",
      `Verified Active/Sent/Prepared/Revoked + Prepared->Sent retry + Cancel + 2 mocked deliveries (0 real emails) + bounded ${step4TeamCalls} team fetches (0 React update loops).`
    );

    // --- Step 5 & Step 6: Authoritative Persisted Readiness + Draft Preview (Pending NEVER counts as Active!) ---
    await cdp.click('[data-testid="wizard-continue-preview-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-draft-preview-grid"]'))`, 10000, "Step 5 visitor draft preview grid");

    const offlineCacheCheck = await cdp.eval(`(() => {
      const raw = localStorage.getItem('idemo_last_known_recommendations_v1') || '';
      return raw.includes('ZQ-01') || raw.includes('Zelenia');
    })()`);
    assert(offlineCacheCheck === false, "ZQ drafts leaked into visitor offline cache!");

    await cdp.click('[data-testid="wizard-continue-readiness-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="wizard-readiness-card"]'))`, 10000, "Step 6 Readiness Review");
    await cdp.waitFor(
      `document.querySelector('[data-testid="readiness-team-active-badge"]')?.textContent?.trim() === '3 active'`,
      10000,
      "Persisted DB readiness team active badge (3 active)"
    );

    const step6Checks = await cdp.eval(`(() => ({
      rootsDetail: document.querySelector('[data-testid="readiness-roots-detail"]')?.textContent?.trim() || '',
      teamBadge: document.querySelector('[data-testid="readiness-team-active-badge"]')?.textContent?.trim() || '',
      teamDetail: document.querySelector('[data-testid="readiness-team-detail"]')?.textContent?.trim() || '',
    }))()`);
    assert(
      step6Checks.rootsDetail.includes("5 of 5 mandatory Roots") &&
        step6Checks.rootsDetail.includes("5 in Roots collection"),
      `Expected persisted 5 of 5 mandatory Roots (5 in Roots collection), got: ${step6Checks.rootsDetail}`
    );
    assert(step6Checks.teamBadge === "3 active", `Pending Sent invitation must NEVER count as active; expected '3 active', got '${step6Checks.teamBadge}'`);
    assert(step6Checks.teamDetail.includes("1 sent (pending)") && step6Checks.teamDetail.includes("1 revoked"), `Expected separated sent/revoked detail, got: ${step6Checks.teamDetail}`);

    // Double-check authoritative SQL RPC directly
    const dbReadinessRes = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZQ') AS res`
    );
    const dbReadiness = dbReadinessRes.rows[0].res;
    assert(
      dbReadiness.recommendations_total === 30 &&
        dbReadiness.mandatory_roots_count === 5 &&
        dbReadiness.roots_collection_member_count === 5 &&
        dbReadiness.team_active_count === 3 &&
        dbReadiness.team_sent_invitations_count === 1 &&
        dbReadiness.team_revoked_count === 1,
      `Unexpected persisted readiness summary: ${JSON.stringify(dbReadiness)}`
    );

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "07_add_country_step6_readiness.png"));
    recordPass(
      "E9_AUTHORITATIVE_DB_READINESS_AND_DRAFT_PREVIEW",
      "Step 5 loaded 30 drafts (0 offline leaks); Step 6 displayed live Postgres counts (30 places, 5/5 mandatory ROOTS, 3 active separated from 1 sent pending & 1 revoked)."
    );

    // --- Step 7: Visual Recommendations Workspace + CSV Label + Aligned Admin Guide ---
    await cdp.click('[data-testid="wizard-finish-open-workspace-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-recommendations-workspace"]'))`, 10000, "Recommendations Workspace");
    await cdp.waitFor(`document.querySelectorAll('[data-testid^="rec-visual-card-ZQ-"]').length === 30`, 12000, "30 ZQ photographic cards");

    const recsCsvLabel = await cdp.eval(`document.querySelector('[data-testid="recs-download-csv-template-btn"]')?.textContent?.trim()`);
    assert(
      recsCsvLabel === "Download CSV template (opens in Excel)",
      `Expected Recommendations label 'Download CSV template (opens in Excel)', got '${recsCsvLabel}'`
    );
    const recsLegacyExcel = await cdp.eval(`document.body.innerText.includes('Download Excel template')`);
    assert(!recsLegacyExcel, "Legacy 'Download Excel template' found in Recommendations workspace!");

    // Verify Admin Guide search & interactive walkthrough with aligned copy
    await cdp.setInputValue('[data-testid="admin-guide-search-input"]', "Prepared");
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="admin-guide-search-results"]'))`, 5000, "Admin Guide search for aligned invite states");
    await cdp.setInputValue('[data-testid="admin-guide-search-input"]', "");
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="admin-guide-show-me-how-btn"]'))`, 5000, "Show me how button");
    await cdp.click('[data-testid="admin-guide-show-me-how-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="admin-guide-walkthrough-box"]'))`, 5000, "Interactive walkthrough");

    await cdp.screenshot(path.join(SCREENSHOT_DIR, "08_recommendations_visual_workspace_and_guide.png"), { scrollY: 0 });
    recordPass(
      "E10_VISUAL_RECOMMENDATIONS_AND_ALIGNED_GUIDE",
      "30 ZQ photographic cards rendered with Render 02 hierarchy, 'Download CSV template (opens in Excel)', and aligned Admin Guide search/walkthrough."
    );

    // --- Step 8: Responsive Tablet (834x1112) & Mobile (390x844) Checks ---
    await cdp.click('[data-testid="admin-guide-close-btn"]');
    await cdp.setViewport(834, 1112, false);
    const tabletOverflow = await cdp.eval(`document.documentElement.scrollWidth > document.documentElement.clientWidth`);
    assert(!tabletOverflow, "Horizontal overflow detected on Tablet (834x1112)");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "09_responsive_tablet_recommendations.png"), { scrollY: 0 });

    await cdp.setViewport(390, 844, true);
    await cdp.click('[data-testid="studio-admin-guide-toggle-btn"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-admin-guide-panel"]'))`, 5000, "Mobile Admin Guide overlay");
    await cdp.click('[data-testid="admin-guide-close-btn"]');
    await cdp.eval(`(() => {
      const btn = document.querySelector('header button[aria-label*="navigation"]');
      if (btn) btn.click();
    })()`);
    await cdp.waitFor(`Boolean(document.querySelector('#studio-mobile-drawer [data-testid="studio-nav-add-country"]'))`, 5000, "Mobile nav drawer");
    await cdp.click('#studio-mobile-drawer [data-testid="studio-nav-add-country"]');
    await cdp.waitFor(`Boolean(document.querySelector('[data-testid="studio-add-country-wizard"]'))`, 8000, "Mobile Add Country Wizard");
    const mobileOverflow = await cdp.eval(`document.documentElement.scrollWidth > document.documentElement.clientWidth`);
    assert(!mobileOverflow, "Horizontal overflow detected on Mobile (390x844)");
    await cdp.screenshot(path.join(SCREENSHOT_DIR, "10_responsive_mobile_add_country.png"), { scrollY: 0 });
    recordPass("E11_RESPONSIVE_TABLET_AND_MOBILE", "Zero horizontal overflow on Tablet (834x1112) and Mobile (390x844); mobile drawer & sage-green Admin Guide overlay verified.");

    // --- Step 9: Isolation, 2nd Country ZY Repeatability (Pending Invite = 0 Active), & 4-RPC Rollback ---
    const existingCountries = await db.query(`SELECT code, public_launch_status FROM public.countries WHERE code IN ('RS','ME','HR','HU') ORDER BY code`);
    assert(existingCountries.rows.length === 4, "Existing countries corrupted");
    assert(existingCountries.rows.find((c) => c.code === "RS").public_launch_status === "LIVE", "RS must remain LIVE");

    const anonRecs = await execAsRole(db, { role: "anon" }, `SELECT source_id FROM public.recommendations WHERE country_code = 'ZQ'`);
    const anonCols = await execAsRole(db, { role: "anon" }, `SELECT id FROM public.editorial_collections WHERE country_code = 'ZQ'`);
    assert(anonRecs.rows.length === 0 && anonCols.rows.length === 0, "Anon leaked ZQ draft recommendations or collections!");

    // Onboard 2nd country ZY + send 1 pending invitation -> verify team_active_count = 0, team_sent_invitations_count = 1
    const zyRes = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS res`,
      [
        JSON.stringify({ code: "ZY", name_en: "Zyria", name_local: "Zyria", currency_code: "EUR", default_locale: "en", is_test_country: true }),
        JSON.stringify([{ code: "sa-zy-harbor", name_en: "Zyria Harbor", name_sr: "Zyria Harbor" }]),
      ]
    );
    assert(zyRes.rows[0].res?.success === true && zyRes.rows[0].res?.public_launch_status === "STUDIO_DRAFT", "Repeatability failed for ZY");

    const zyInviteRes = await fetch(fnUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
        Authorization: `Bearer ${bridge.superAdminToken}`,
      },
      body: JSON.stringify({
        country_code: "ZY",
        email: "nina.zyria@example.zy",
        display_name: "Nina Zyria",
        assigned_role: "editorial_lead",
      }),
    });
    assert(zyInviteRes.status === 200, `Expected 200 inviting Nina for ZY, got ${zyInviteRes.status}`);

    const zyReadinessRes = await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZY') AS res`
    );
    const zyReadiness = zyReadinessRes.rows[0].res;
    assert(
      zyReadiness.team_active_count === 0 && zyReadiness.team_sent_invitations_count === 1,
      `ZY pending invitation wrongly counted as active! ${JSON.stringify(zyReadiness)}`
    );

    // 2A.3d SQL Rollback & Forward Reapplication Proof (ALL 4 RPCs!)
    const rpcs2a3d = [
      "idemo_upsert_country_draft_setup_secure",
      "idemo_list_country_team_members_secure",
      "idemo_list_country_service_areas_secure",
      "idemo_get_country_readiness_summary_secure",
    ];
    await db.exec(fs.readFileSync(PATH_2A3D_ROLLBACK, "utf8"));
    const fnAfterRollback = await db.query(`SELECT proname FROM pg_proc WHERE proname = ANY($1::text[])`, [rpcs2a3d]);
    assert(fnAfterRollback.rows.length === 0, `2A.3d rollback did not drop all 4 RPCs; remaining: ${fnAfterRollback.rows.map((r) => r.proname).join(",")}`);
    const zqIntactAfterRollback = await db.query(`SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ZQ'`);
    assert(zqIntactAfterRollback.rows[0].cnt === 30, "Rollback must preserve existing records");
    await db.exec(fs.readFileSync(PATH_2A3D_SQL, "utf8"));
    const fnAfterReapply = await db.query(`SELECT proname FROM pg_proc WHERE proname = ANY($1::text[])`, [rpcs2a3d]);
    assert(fnAfterReapply.rows.length === 4, `2A.3d forward reapplication failed; expected 4 RPCs, got ${fnAfterReapply.rows.length}`);
    recordPass(
      "E12_ISOLATION_REPEATABILITY_AND_4_RPC_ROLLBACK",
      "Verified RS/ME/HR/HU continuity, anon=0 isolation, ZY pending=1/active=0 repeatability, and all 4 2A.3d SQL RPCs rollback+reapply."
    );

    assert(cdp.pageErrors.length === 0, `Uncaught browser page errors: ${cdp.pageErrors.join(" | ")}`);
    recordPass(
      "E13_ZERO_RUNTIME_PAGE_ERRORS",
      `0 uncaught runtime page errors across entire desktop/tablet/mobile E2E journey (${bridge.rpcCallsLog.length} real Postgres RPC calls, ${bridge.mockedInviteDeliveries.length} mocked deliveries, 0 real emails).`
    );

    console.log("\n=== PACKAGE 2A.3d FINAL CORRECTIONS ISOLATED E2E SUMMARY ===");
    console.log(
      JSON.stringify(
        {
          passed: results.length,
          total: results.length,
          rpcCalls: bridge.rpcCallsLog.length,
          mockedInviteDeliveries: bridge.mockedInviteDeliveries.length,
          realEmailsSent: 0,
          results,
        },
        null,
        2
      )
    );
  } finally {
    try { chromeWs?.close(); } catch {}
    if (chromeProc) {
      try { chromeProc.kill("SIGKILL"); } catch {}
      await new Promise((r) => setTimeout(r, 350));
    }
    try { server?.close(); } catch {}
    try { await db?.close(); } catch {}
    try { fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }); } catch {}
  }
}

run().catch((err) => {
  console.error("\n[FAIL] PACKAGE 2A.3d ISOLATED E2E FAILED:\n", err);
  process.exit(1);
});
