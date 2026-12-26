/**
 * IDEMO — Package 2A.3 Final Release Readiness Isolated Verification Suite
 * Governance Version: 1.2 (Strictly Isolated — ZERO production SQL/deployment/emails)
 *
 * Verifies the complete sequential chain:
 *   2A.2b -> 2A.3a -> 2A.3b -> 2A.3d (+ real studio_country_team_invite Edge Function)
 *   + Emergency Rollbacks (2A.3d rollback -> reapply; 2A.3b rollback -> reapply)
 *
 * Covers all 3 Final Release Readiness criteria:
 *   1. Invitation privacy (zero emails/metadata in public.countries.config; strict private store)
 *   2. Invitation cancellation & confirmed identity (cancelled invites never activate;
 *      email_confirmed_at IS NOT NULL required before activation)
 *   3. ROOTS integrity (canonical EC-{CC}-ROOTS contains exact 5 distinct mandatory ROOTS
 *      keys belonging to that country across full_30, patch_draft, swaps, demotions, and readiness)
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { PGlite } from "@electric-sql/pglite";
import { transformSync } from "esbuild";

const ROOT = process.cwd();

const PATH_2A2B_FORWARD = path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql");
const PATH_2A3A_FORWARD = path.join(ROOT, "docs/recovery/2a3a/package_2a3a_forward.sql");
const PATH_2A3B_FORWARD = path.join(ROOT, "docs/recovery/2a3b/package_2a3b_draft_import_refinement.sql");
const PATH_2A3B_ROLLBACK = path.join(ROOT, "docs/recovery/2a3b/package_2a3b_rollback_emergency.sql");
const PATH_2A3D_FORWARD = path.join(ROOT, "docs/recovery/2a3d/package_2a3d_country_self_service.sql");
const PATH_2A3D_ROLLBACK = path.join(ROOT, "docs/recovery/2a3d/package_2a3d_rollback_emergency.sql");
const PATH_EDGE_FN = path.join(ROOT, "docs/recovery/2a3d/studio_country_team_invite_edge_function.ts");

const UID_SUPER_ADMIN = "11111111-1111-4111-8111-111111111111";
const UID_REGULAR_USER = "22222222-2222-4222-8222-222222222222";
const UID_SPOOFED_ADMIN = "33333333-3333-4333-8333-333333333333";
const UID_INVITED_CANCELLED = "44444444-4444-4444-8444-444444444401";
const UID_REPLAY_CONFIRMED = "44444444-4444-4444-8444-444444444402";
const UID_INVITED_ACTIVE = "55555555-5555-4555-8555-555555555501";

const results = [];
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}
function pass(id, detail) {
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

async function loadEdgeFunction(tmpDir) {
  let src = fs.readFileSync(PATH_EDGE_FN, "utf8");
  src = src
    .replace(/^import\s+\{[^}]*\}\s+from\s+["']https:\/\/deno\.land\/[^"']+["'];?\s*$/gm, "const serve = () => {};")
    .replace(/^import\s+\{[^}]*\}\s+from\s+["']https:\/\/esm\.sh\/[^"']+["'];?\s*$/gm, "const createClient = () => ({});");
  const { code } = transformSync(src, { loader: "ts", format: "esm", target: "node22" });
  const outPath = path.join(tmpDir, "studio_country_team_invite_edge_fn.mjs");
  fs.writeFileSync(outPath, code, "utf8");
  const mod = await import(`file://${outPath}`);
  assert(typeof mod.handleCountryTeamInviteRequest === "function", "Edge function export missing");
  return mod;
}

function createServiceRoleSupabaseAdapter(db, tokenMap) {
  return {
    auth: {
      async getUser(token) {
        const user = tokenMap.get(token);
        if (!user) return { data: { user: null }, error: { message: "Invalid JWT" } };
        return { data: { user }, error: null };
      },
      admin: {
        async inviteUserByEmail() {
          throw new Error("Real auth.admin.inviteUserByEmail must NEVER run in isolated tests");
        },
        async deleteUser() {
          throw new Error("Real auth.admin.deleteUser must NEVER run without mocked provider in isolated tests");
        },
      },
    },
    async rpc(fnName, args = {}) {
      try {
        const entries = Object.entries(args);
        const paramSql = entries.map(([k], idx) => `${k} => $${idx + 1}`).join(", ");
        const values = entries.map(([, v]) => v);
        const res = await execAsRole(
          db,
          { role: "service_role" },
          `SELECT public.${fnName}(${paramSql}) AS result`,
          values
        );
        return { data: res.rows[0]?.result ?? null, error: null };
      } catch (err) {
        return { data: null, error: { message: err.message } };
      }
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
              const r = await execAsRole(
                db,
                { role: "service_role" },
                `SELECT * FROM public.${table}${where ? ` WHERE ${where}` : ""} LIMIT 1`,
                params
              );
              return { data: r.rows[0] || null, error: null };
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
            await execAsRole(
              db,
              { role: "service_role" },
              `INSERT INTO public.${table} (${cols}) VALUES (${placeholders})`,
              params
            );
            return { data: null, error: null };
          } catch (err) {
            return { data: null, error: { message: err.message } };
          }
        },
      };
    },
  };
}

function buildRec(idx, { keyPrefix = "ZQ", mandatoryRoots = false, pillarOverride = null } = {}) {
  const num = String(idx).padStart(2, "0");
  const title = `Zelenia Highlight ${num}`;
  const pillar = pillarOverride || (mandatoryRoots ? "ROOTS" : idx <= 13 ? "ROOTS" : "DISCOVERY");
  const mkLang = (code) => ({
    title: `${title} (${code.toUpperCase()})`,
    tagline: `Curated highlight ${num}`,
    shortDescription: `Curated editorial experience ${num} in Zelenia (${code}).`,
    longDescription: `Detailed editorial story for experience ${num} in Zelenia (${code}), crafted for discerning travelers.`,
    location: `Capital Quarter, Zelenia`,
    bestTimeToVisit: "Morning",
    insiderTip: "Arrive early for quiet light.",
  });

  return {
    key: `${keyPrefix}-${num}`,
    countryCode: "ZQ",
    serviceAreaId: "sa-zq-capital",
    category: mandatoryRoots ? "History & Culture" : "Nature & Adventure",
    pillar,
    mandatoryRoots,
    coordinates: { lat: 46.1 + idx * 0.005, lng: 15.2 + idx * 0.005 },
    recommendedVisitDuration: 120,
    travelTimeMinutes: 20,
    travelOrigin: "Capital Center",
    seasonality: "Year-round",
    budgetLevel: "Moderate",
    weatherDependency: "Low",
    energy: 0.4,
    social: 0.3,
    luxury: 0.6,
    urbanity: 0.5,
    nature: 0.5,
    moods: ["cultural", "calm"],
    coordinateX: 0.2,
    coordinateY: 0.3,
    translations: {
      en: mkLang("en"),
      sr: mkLang("sr"),
      de: mkLang("de"),
      fr: mkLang("fr"),
      es: mkLang("es"),
      ru: mkLang("ru"),
      hu: mkLang("hu"),
      zh: mkLang("zh"),
    },
    media: [
      {
        url: `https://images.example.zq/zq-${num}.jpg`,
        license: "CC-BY-4.0",
        attribution: "Zelenia Editorial Archive",
      },
    ],
    sources: ["https://archive.example.zq/heritage"],
    checkedOn: "2026-04-01",
    humanityConnection: "Preserves living local craft traditions.",
  };
}

function buildFull30Payload() {
  const recs = [];
  for (let i = 1; i <= 30; i += 1) {
    recs.push(buildRec(i, { mandatoryRoots: i <= 5 }));
  }
  return {
    format: "IDEMO-country-draft-v1",
    countryCode: "ZQ",
    mode: "draft",
    recommendations: recs,
  };
}

async function bootstrapDatabase() {
  const db = new PGlite();

  await db.exec(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
    END
    $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

    CREATE TABLE auth.users (
      id UUID PRIMARY KEY,
      email TEXT,
      email_confirmed_at TIMESTAMPTZ,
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
      SELECT FALSE;
    $$;

    INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, public_launch_status) VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'RSD', '+381', 'LIVE'),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'STUDIO_DRAFT');

    INSERT INTO public.service_areas (code, name_en, name_sr, country_code) VALUES
      ('sa-rs-belgrade', 'Belgrade & Surroundings', 'Beograd i okolina', 'RS');

    INSERT INTO public.editorial_pillars (code, sort_order, translations, is_active)
    VALUES ('roots', 10, '{"en":{"label":"ROOTS"}}'::jsonb, TRUE)
    ON CONFLICT (code) DO NOTHING;

    GRANT SELECT ON public.countries, public.service_areas, public.recommendations, public.editorial_collections, public.editorial_pillars, public.editorial_collection_pillars TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.countries, public.service_areas, public.studio_country_access, public.recommendations, public.editorial_collections, public.editorial_pillars, public.editorial_collection_pillars, public.audit_logs, public.partners, public.partner_profile_content, public.partner_proposals, public.proposal_revision_history, public.editorial_work_items TO service_role;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_country_access, public.recommendations, public.editorial_collections, public.editorial_pillars, public.editorial_collection_pillars, public.audit_logs, public.partners, public.partner_profile_content, public.partner_proposals, public.proposal_revision_history, public.editorial_work_items TO authenticated;

    ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.editorial_pillars ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.studio_country_access ENABLE ROW LEVEL SECURITY;

    CREATE POLICY countries_anon_live ON public.countries FOR SELECT TO anon USING (public_launch_status = 'LIVE');
    CREATE POLICY countries_auth_read ON public.countries FOR SELECT TO authenticated USING (public_launch_status = 'LIVE' OR public.idemo_user_has_country_access(code));
  `);

  // Execute exact deployment order: 2A.2b -> 2A.3a -> 2A.3b
  await db.exec(fs.readFileSync(PATH_2A2B_FORWARD, "utf8"));
  await db.exec(fs.readFileSync(PATH_2A3A_FORWARD, "utf8"));
  await db.exec(fs.readFileSync(PATH_2A3B_FORWARD, "utf8"));

  // Plant a legacy teamInvitations entry in RS (LIVE) countries.config BEFORE 2A.3d runs
  // to verify 2A.3d automatically strips legacy personal metadata from visitor-readable config
  await db.query(
    `UPDATE public.countries SET config = jsonb_build_object('teamInvitations', jsonb_build_array(jsonb_build_object('email', 'legacy.leak@example.rs', 'status', 'sent'))) WHERE code = 'RS'`
  );

  // Execute 2A.3d
  await db.exec(fs.readFileSync(PATH_2A3D_FORWARD, "utf8"));

  // Seed Super Admin (confirmed), Regular User (confirmed), and Spoofed Non-Admin (confirmed, NOT super_admin in DB)
  await db.query(
    `INSERT INTO auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data) VALUES
      ($1, 'creator.superadmin@example.zq', now(), '{"role":"super_admin"}'::jsonb, '{"full_name":"Creator Admin"}'::jsonb),
      ($2, 'regular.user@example.zq', now(), '{}'::jsonb, '{"full_name":"Regular User"}'::jsonb),
      ($3, 'spoofed.caller@example.zq', now(), '{}'::jsonb, '{"full_name":"Spoofed User"}'::jsonb)`,
    [UID_SUPER_ADMIN, UID_REGULAR_USER, UID_SPOOFED_ADMIN]
  );

  return db;
}

async function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo-2a3-final-"));
  const db = await bootstrapDatabase();
  const edgeMod = await loadEdgeFunction(tmpDir);

  // Verify sequential install + legacy purge
  const rsAnon = await execAsRole(db, { role: "anon" }, `SELECT code, config FROM public.countries WHERE code = 'RS'`);
  assert(rsAnon.rows.length === 1, "Anon must still read LIVE RS country");
  assert(!("teamInvitations" in (rsAnon.rows[0].config || {})), "Legacy teamInvitations must be purged from LIVE RS config");
  pass("A1", "2A.2b -> 2A.3a -> 2A.3b -> 2A.3d executed cleanly; legacy countries.config.teamInvitations automatically purged from LIVE RS");

  // Create draft country ZQ via 2A.3d self-service RPC
  const setupRes = await execAsRole(
    db,
    { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
    `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS r`,
    [
      JSON.stringify({ code: "ZQ", name_en: "Zelenia", name_local: "Zelenija", currency_code: "EUR", phone_prefix: "+389", default_locale: "en", is_test_country: true }),
      JSON.stringify([{ code: "sa-zq-capital", name_en: "Capital Quarter", name_sr: "Glavni kvart" }]),
    ]
  );
  assert(setupRes.rows[0].r.success === true, `Draft setup failed: ${JSON.stringify(setupRes.rows[0].r)}`);

  // A4: Reject attempt to inject teamInvitations via idemo_upsert_country_draft_setup_secure
  const injectRes = await execAsRole(
    db,
    { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
    `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, '[]'::jsonb) AS r`,
    [
      JSON.stringify({
        code: "ZQ",
        name_en: "Zelenia",
        config: { teamInvitations: [{ email: "leak@example.zq", status: "sent" }] },
      }),
    ]
  );
  assert(injectRes.rows[0].r.success === false && injectRes.rows[0].r.error === "INVITATION_METADATA_FORBIDDEN_IN_PUBLIC_CONFIG", `Expected rejection of teamInvitations in public config, got: ${JSON.stringify(injectRes.rows[0].r)}`);
  pass("A4", "idemo_upsert_country_draft_setup_secure rejects any attempt to store teamInvitations inside public.countries.config");

  // Build mocked Edge Function environment backed by real PGlite Postgres
  const tokenMap = new Map([
    ["tok_super_admin", { id: UID_SUPER_ADMIN, email: "creator.superadmin@example.zq", app_metadata: { role: "super_admin" } }],
    ["tok_regular", { id: UID_REGULAR_USER, email: "regular.user@example.zq", app_metadata: {} }],
    ["tok_spoofed", { id: UID_SPOOFED_ADMIN, email: "spoofed.caller@example.zq", app_metadata: { role: "super_admin" } }],
  ]);
  const supabaseAdapter = createServiceRoleSupabaseAdapter(db, tokenMap);
  let deleteUserCalledCount = 0;
  let nextInviteUidQueue = [UID_INVITED_CANCELLED, UID_INVITED_ACTIVE];
  const mockInviteProvider = {
    async inviteUserByEmail(email, options) {
      const uid = nextInviteUidQueue.shift();
      await db.query(
        `INSERT INTO auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
         VALUES ($1, $2, NULL, '{}'::jsonb, $3::jsonb)`,
        [uid, email, JSON.stringify(options?.data || {})]
      );
      return { data: { user: { id: uid, email } }, error: null };
    },
    async deleteUser() {
      deleteUserCalledCount += 1;
      throw new Error("deleteUser must NEVER be invoked when cancelling a country invitation");
    },
  };

  // A5: Spoofed JWT super_admin claim whose DB user is NOT super_admin must be rejected 403
  const spoofReq = new Request("https://studio.idemo.example/functions/v1/studio_country_team_invite", {
    method: "POST",
    headers: {
      Authorization: "Bearer tok_spoofed",
      Origin: "https://studio.idemo.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: "dispatch",
      country_code: "ZQ",
      email: "ana.petrovic@example.zq",
      assigned_role: "curator",
    }),
  });
  const spoofRes = await edgeMod.handleCountryTeamInviteRequest(spoofReq, {
    supabase: supabaseAdapter,
    allowedOriginsEnv: "https://studio.idemo.example",
    inviteProvider: mockInviteProvider,
  });
  assert(spoofRes.status === 403, `Spoofed super_admin must get 403, got ${spoofRes.status}`);
  pass("A5", "Edge Function verifies database Super Admin authority (fail closed: spoofed JWT role rejected with 403)");

  // A2 + B1: Dispatch real invitation via Edge Function (mocked delivery, zero real emails)
  const dispatchCancelCandidateReq = new Request("https://studio.idemo.example/functions/v1/studio_country_team_invite", {
    method: "POST",
    headers: {
      Authorization: "Bearer tok_super_admin",
      Origin: "https://studio.idemo.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: "dispatch",
      country_code: "ZQ",
      email: "ana.petrovic@example.zq",
      display_name: "Ana Petrović",
      assigned_role: "curator",
    }),
  });
  const dispatchRes = await edgeMod.handleCountryTeamInviteRequest(dispatchCancelCandidateReq, {
    supabase: supabaseAdapter,
    allowedOriginsEnv: "https://studio.idemo.example",
    inviteProvider: mockInviteProvider,
  });
  const dispatchBody = await dispatchRes.json();
  assert(dispatchRes.status === 200 && dispatchBody.success === true && dispatchBody.status === "sent", `Dispatch failed: ${JSON.stringify(dispatchBody)}`);

  // Verify ZERO invitation email/metadata in public.countries.config across all roles + scope RPC
  const zqConfigRaw = await db.query(`SELECT config FROM public.countries WHERE code = 'ZQ'`);
  const configText = JSON.stringify(zqConfigRaw.rows[0].config || {});
  assert(!configText.includes("teamInvitations") && !configText.includes("ana.petrovic@example.zq"), `Public countries.config leaked invitation metadata: ${configText}`);

  const scopeRes = await execAsRole(
    db,
    { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
    `SELECT public.idemo_get_my_studio_country_scope() AS s`
  );
  const scopeText = JSON.stringify(scopeRes.rows[0].s);
  assert(!scopeText.includes("teamInvitations") && !scopeText.includes("ana.petrovic@example.zq"), "Studio country scope RPC leaked invitation metadata");
  pass("A2", "Dispatched invitation stored strictly in private idemo_internal.studio_country_team_invitations; ZERO email or metadata in public.countries.config or country scope RPC");

  // A3: Verify anon & authenticated have ZERO privileges on private table and service_role bridge RPCs
  const privCheck = await db.query(`
    SELECT
      has_table_privilege('anon', 'idemo_internal.studio_country_team_invitations', 'SELECT') AS anon_tbl,
      has_table_privilege('authenticated', 'idemo_internal.studio_country_team_invitations', 'SELECT') AS auth_tbl,
      has_function_privilege('anon', 'public.idemo_record_country_team_invitation_secure(text,text,text,text,uuid,uuid,text)', 'EXECUTE') AS anon_rec,
      has_function_privilege('authenticated', 'public.idemo_record_country_team_invitation_secure(text,text,text,text,uuid,uuid,text)', 'EXECUTE') AS auth_rec,
      has_function_privilege('anon', 'public.idemo_cancel_country_team_invitation_secure(text,text,uuid)', 'EXECUTE') AS anon_can,
      has_function_privilege('authenticated', 'public.idemo_cancel_country_team_invitation_secure(text,text,uuid)', 'EXECUTE') AS auth_can
  `);
  const p = privCheck.rows[0];
  assert(!p.anon_tbl && !p.auth_tbl && !p.anon_rec && !p.auth_rec && !p.anon_can && !p.auth_can, `Unexpected privilege leak: ${JSON.stringify(p)}`);

  let authReadBlocked = false;
  try {
    await execAsRole(db, { role: "authenticated", uid: UID_REGULAR_USER }, `SELECT * FROM idemo_internal.studio_country_team_invitations`);
  } catch {
    authReadBlocked = true;
  }
  assert(authReadBlocked, "Authenticated user must receive permission denied reading private invitations table");
  pass("A3", "anon and authenticated have ZERO table/EXECUTE privileges on private invitation table and service_role bridge RPCs");

  // B1: Readiness shows 0 active, 1 sent (pending invite never counts as active)
  const r1 = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(r1.team_active_count === 0 && r1.team_sent_invitations_count === 1, `Expected 0 active / 1 sent, got ${JSON.stringify(r1)}`);
  pass("B1", "Unconfirmed sent invitation reports team_active_count=0 and team_sent_invitations_count=1");

  // B2: Unconfirmed invited user CANNOT activate access via idemo_activate_country_team_invitation_secure
  const unconfAct = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_INVITED_CANCELLED },
      `SELECT public.idemo_activate_country_team_invitation_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(unconfAct.success === false && unconfAct.error === "IDENTITY_CONFIRMATION_REQUIRED", `Unconfirmed user must be rejected with IDENTITY_CONFIRMATION_REQUIRED, got ${JSON.stringify(unconfAct)}`);
  pass("B2", "Unconfirmed invited user (email_confirmed_at IS NULL) rejected with IDENTITY_CONFIRMATION_REQUIRED");

  // B3: Super Admin team provisioning RPC also refuses unconfirmed invited account
  const teamPayloadUnconf = {
    format: "IDEMO-country-team-v1",
    countryCode: "ZQ",
    credentialSetupPolicy: "individual_supabase_auth_invite_required",
    defaultPublicationAuthority: false,
    members: [{ email: "ana.petrovic@example.zq", assignedRole: "curator" }],
  };
  const provPrev = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_team_provisioning_secure('ZQ', $1::jsonb) AS r`,
      [JSON.stringify(teamPayloadUnconf)]
    )
  ).rows[0].r;
  assert(provPrev.ready_to_apply === false && provPrev.items[0].status === "awaiting_identity_confirmation" && provPrev.items[0].identity_confirmed === false, `Expected awaiting_identity_confirmation, got ${JSON.stringify(provPrev)}`);
  const provApply = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_team_provisioning_secure('ZQ', $1::jsonb) AS r`,
      [JSON.stringify(teamPayloadUnconf)]
    )
  ).rows[0].r;
  assert(provApply.applied === false && provApply.error === "AUTH_INVITE_REQUIRED", `Apply must refuse unconfirmed account, got ${JSON.stringify(provApply)}`);
  pass("B3", "Team provisioning preview/apply requires confirmed identity (status=awaiting_identity_confirmation, ready_to_apply=false)");

  // B4: Cancel pending invitation via Edge Function -> tombstones private invite, preserves Auth user & other country access!
  // Give the user an existing RS grant first to prove cancelling ZQ NEVER deletes the Auth account or affects other countries/services
  await db.query(
    `INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active, granted_by)
     VALUES ($1, 'RS', 'curator', FALSE, TRUE, $2)`,
    [UID_INVITED_CANCELLED, UID_SUPER_ADMIN]
  );

  const cancelReq = new Request("https://studio.idemo.example/functions/v1/studio_country_team_invite", {
    method: "POST",
    headers: {
      Authorization: "Bearer tok_super_admin",
      Origin: "https://studio.idemo.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: "cancel",
      country_code: "ZQ",
      email: "ana.petrovic@example.zq",
    }),
  });
  const cancelRes = await edgeMod.handleCountryTeamInviteRequest(cancelReq, {
    supabase: supabaseAdapter,
    allowedOriginsEnv: "https://studio.idemo.example",
    inviteProvider: mockInviteProvider,
  });
  const cancelBody = await cancelRes.json();
  assert(cancelRes.status === 200 && cancelBody.status === "cancelled", `Cancel failed: ${JSON.stringify(cancelBody)}`);
  assert(deleteUserCalledCount === 0, `deleteUser must NEVER be called on invite cancel (called ${deleteUserCalledCount} times)`);

  // Verify Auth user account is completely untouched (not deleted) and RS access remains active
  const intactAuth = await db.query(`SELECT id, deleted_at FROM auth.users WHERE id = $1`, [UID_INVITED_CANCELLED]);
  assert(intactAuth.rows.length === 1 && intactAuth.rows[0].deleted_at === null, "Auth user must NEVER be deleted on country invitation cancel");
  const intactRsGrant = await db.query(`SELECT is_active FROM public.studio_country_access WHERE auth_user_id = $1 AND country_code = 'RS'`, [UID_INVITED_CANCELLED]);
  assert(intactRsGrant.rows.length === 1 && intactRsGrant.rows[0].is_active === true, "Other country/service access (RS) must remain completely unaffected");

  const rAfterCancel = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(rAfterCancel.team_active_count === 0 && rAfterCancel.team_sent_invitations_count === 0, `Cancelled invite leaked into counts: ${JSON.stringify(rAfterCancel)}`);
  pass("B4", "Cancelling invite invalidates ZQ access without deleting auth.users (deleteUser calls=0) or affecting existing RS grant");

  // B5: Even if that SAME Auth user confirms their email (email_confirmed_at = now()) -> ZQ activation & provisioning remain BLOCKED (INVITATION_CANCELLED), while RS remains intact!
  await db.query(`UPDATE auth.users SET email_confirmed_at = now() WHERE id = $1`, [UID_INVITED_CANCELLED]);
  const replayAct = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_INVITED_CANCELLED },
      `SELECT public.idemo_activate_country_team_invitation_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(replayAct.success === false && replayAct.error === "INVITATION_CANCELLED", `Cancelled invite must block activation even after confirming email, got ${JSON.stringify(replayAct)}`);

  const replayProv = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_team_provisioning_secure('ZQ', $1::jsonb) AS r`,
      [JSON.stringify(teamPayloadUnconf)]
    )
  ).rows[0].r;
  assert(
    replayProv.applied === false &&
      Array.isArray(replayProv.blocking_errors) &&
      replayProv.blocking_errors.some((e) => e.code === "INVITATION_CANCELLED"),
    `Cancelled invite must block team provisioning apply, got ${JSON.stringify(replayProv)}`
  );
  const grantsAfterCancel = await db.query(`SELECT COUNT(*)::int AS c FROM public.studio_country_access WHERE country_code = 'ZQ'`);
  assert(grantsAfterCancel.rows[0].c === 0, "Zero ZQ studio_country_access grants may exist for cancelled invite");
  pass("B5", "Cancelled invitation permanently blocks ZQ self-activation and provisioning even after email confirmation (INVITATION_CANCELLED) while keeping Auth account & RS grant intact");

  // B6: Fresh invite -> confirm email -> activate -> SUCCEEDS; then revoke -> self-reactivation blocked!
  const dispatchActiveReq = new Request("https://studio.idemo.example/functions/v1/studio_country_team_invite", {
    method: "POST",
    headers: {
      Authorization: "Bearer tok_super_admin",
      Origin: "https://studio.idemo.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: "dispatch",
      country_code: "ZQ",
      email: "maja.zelen@example.zq",
      display_name: "Maja Zelen",
      assigned_role: "translator",
    }),
  });
  const d2Res = await edgeMod.handleCountryTeamInviteRequest(dispatchActiveReq, {
    supabase: supabaseAdapter,
    allowedOriginsEnv: "https://studio.idemo.example",
    inviteProvider: mockInviteProvider,
  });
  assert(d2Res.status === 200, "Fresh invite dispatch failed");

  // Confirm Maja's identity in auth.users
  await db.query(`UPDATE auth.users SET email_confirmed_at = now() WHERE id = $1`, [UID_INVITED_ACTIVE]);
  const majaAct = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_INVITED_ACTIVE },
      `SELECT public.idemo_activate_country_team_invitation_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(majaAct.success === true && majaAct.activated === true && majaAct.assigned_role === "translator" && majaAct.can_publish_public === false, `Confirmed activation failed: ${JSON.stringify(majaAct)}`);

  const rActive = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(rActive.team_active_count === 1 && rActive.team_sent_invitations_count === 0, `Expected 1 active / 0 sent, got ${JSON.stringify(rActive)}`);

  // Revoke Maja and confirm she cannot self-reactivate
  await db.query(`UPDATE public.studio_country_access SET is_active = FALSE WHERE auth_user_id = $1 AND country_code = 'ZQ'`, [UID_INVITED_ACTIVE]);
  const reactivateAttempt = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_INVITED_ACTIVE },
      `SELECT public.idemo_activate_country_team_invitation_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(reactivateAttempt.success === false && reactivateAttempt.error === "ACCESS_REVOKED", `Revoked user must not self-reactivate, got ${JSON.stringify(reactivateAttempt)}`);
  pass("B6", "Confirmed identity activates country-scoped access (can_publish_public=false); revoked members cannot self-reactivate (ACCESS_REVOKED)");

  // ============================================================================
  // TEST GROUP C — ROOTS INTEGRITY (Canonical EC-{CC}-ROOTS = exact 5 distinct keys)
  // ============================================================================
  const full30 = buildFull30Payload();
  const apply30 = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZQ', $1::jsonb, 'full_30') AS r`,
      [JSON.stringify(full30)]
    )
  ).rows[0].r;
  assert(apply30.success === true && apply30.applied === true && apply30.roots_collection_id === "EC-ZQ-ROOTS", `full_30 apply failed: ${JSON.stringify(apply30)}`);

  const col1 = (await db.query(`SELECT recommendation_ids FROM public.editorial_collections WHERE id = 'EC-ZQ-ROOTS'`)).rows[0];
  assert(
    JSON.stringify(col1.recommendation_ids) === JSON.stringify(["ZQ-01", "ZQ-02", "ZQ-03", "ZQ-04", "ZQ-05"]),
    `Expected exact 5 ROOTS keys ZQ-01..ZQ-05, got ${JSON.stringify(col1.recommendation_ids)}`
  );

  const rRoots1 = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(
    rRoots1.mandatory_roots_count === 5 &&
      rRoots1.roots_collection_exists === true &&
      rRoots1.roots_collection_member_count === 5 &&
      rRoots1.roots_collection_raw_count === 5 &&
      rRoots1.roots_collection_integrity_valid === true,
    `Expected valid 5/5 ROOTS readiness, got ${JSON.stringify(rRoots1)}`
  );
  pass("C1", "full_30 creates canonical EC-ZQ-ROOTS with exact 5 distinct mandatory ROOTS keys (ZQ-01..ZQ-05); readiness confirms roots_collection_integrity_valid=true");

  // C2: patch_draft trying to promote a 6th mandatory ROOTS item -> REJECTED
  const patch6th = {
    format: "IDEMO-country-draft-v1",
    countryCode: "ZQ",
    mode: "draft",
    recommendations: [buildRec(6, { mandatoryRoots: true })],
  };
  const res6th = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS r`,
      [JSON.stringify(patch6th)]
    )
  ).rows[0].r;
  assert(
    res6th.applied === false &&
      res6th.blocking_errors.some((e) => e.code === "ROOTS_COUNT_EXCEEDS_5"),
    `6th mandatory ROOTS must be rejected with ROOTS_COUNT_EXCEEDS_5, got ${JSON.stringify(res6th)}`
  );
  const colAfter6th = (await db.query(`SELECT recommendation_ids FROM public.editorial_collections WHERE id = 'EC-ZQ-ROOTS'`)).rows[0];
  assert(colAfter6th.recommendation_ids.length === 5, "EC-ZQ-ROOTS must remain exact 5 after rejected 6th promotion");
  pass("C2", "patch_draft attempting to create a 6th mandatory ROOTS item is rejected with ROOTS_COUNT_EXCEEDS_5");

  // C3: patch_draft atomically swapping ZQ-05 (demote) and ZQ-06 (promote) -> exact 5 updated cleanly
  const patchSwap = {
    format: "IDEMO-country-draft-v1",
    countryCode: "ZQ",
    mode: "draft",
    recommendations: [
      buildRec(5, { mandatoryRoots: false, pillarOverride: "DISCOVERY" }),
      buildRec(6, { mandatoryRoots: true, pillarOverride: "ROOTS" }),
    ],
  };
  const resSwap = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS r`,
      [JSON.stringify(patchSwap)]
    )
  ).rows[0].r;
  assert(resSwap.applied === true, `Atomic ROOTS swap failed: ${JSON.stringify(resSwap)}`);
  const colSwap = (await db.query(`SELECT recommendation_ids FROM public.editorial_collections WHERE id = 'EC-ZQ-ROOTS'`)).rows[0];
  assert(
    JSON.stringify(colSwap.recommendation_ids) === JSON.stringify(["ZQ-01", "ZQ-02", "ZQ-03", "ZQ-04", "ZQ-06"]),
    `Expected exact swapped 5 ROOTS keys, got ${JSON.stringify(colSwap.recommendation_ids)}`
  );
  pass("C3", "Atomic patch_draft ROOTS swap cleanly removes demoted ZQ-05 and adds ZQ-06, preserving exact 5 distinct keys");

  // C4: patch_draft demoting ZQ-06 alone -> removes ZQ-06 from EC-ZQ-ROOTS & readiness reports integrity=false until restored
  const patchDemote = {
    format: "IDEMO-country-draft-v1",
    countryCode: "ZQ",
    mode: "draft",
    recommendations: [buildRec(6, { mandatoryRoots: false, pillarOverride: "DISCOVERY" })],
  };
  const resDemote = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS r`,
      [JSON.stringify(patchDemote)]
    )
  ).rows[0].r;
  assert(resDemote.applied === true, `Demote patch failed: ${JSON.stringify(resDemote)}`);
  const colDemote = (await db.query(`SELECT recommendation_ids FROM public.editorial_collections WHERE id = 'EC-ZQ-ROOTS'`)).rows[0];
  assert(JSON.stringify(colDemote.recommendation_ids) === JSON.stringify(["ZQ-01", "ZQ-02", "ZQ-03", "ZQ-04"]), `Expected 4 keys after demotion, got ${JSON.stringify(colDemote.recommendation_ids)}`);
  const rDemote = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(rDemote.roots_collection_integrity_valid === false && rDemote.roots_collection_member_count === 4 && rDemote.mandatory_roots_count === 4, `Expected readiness integrity=false on 4 ROOTS, got ${JSON.stringify(rDemote)}`);

  // Restore ZQ-05 back to mandatoryRoots=true
  const resRestore = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS r`,
      [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "ZQ", mode: "draft", recommendations: [buildRec(5, { mandatoryRoots: true })] })]
    )
  ).rows[0].r;
  assert(resRestore.applied === true, "Restore ZQ-05 failed");
  pass("C4", "Demoting a mandatory ROOTS item cleanly prunes EC-ZQ-ROOTS and flags readiness integrity=false until restored to exact 5");

  // C5: Foreign prefix & duplicate key rejected; tampered EC-ZQ-ROOTS caught by readiness & repaired by importer
  const foreignRes = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS r`,
      [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "ZQ", mode: "draft", recommendations: [buildRec(99, { keyPrefix: "RS", mandatoryRoots: false })] })]
    )
  ).rows[0].r;
  assert(foreignRes.valid === false && foreignRes.blocking_errors.some((e) => e.code === "INVALID_KEY_PREFIX"), `Foreign prefix must be blocked, got ${JSON.stringify(foreignRes)}`);

  // Tamper EC-ZQ-ROOTS directly in DB with duplicate & foreign key -> verify readiness flags invalid
  await db.query(
    `UPDATE public.editorial_collections SET recommendation_ids = ARRAY['ZQ-01','ZQ-01','ZQ-02','ZQ-03','RS-01'] WHERE id = 'EC-ZQ-ROOTS'`
  );
  const rTamper = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(
    rTamper.roots_collection_integrity_valid === false &&
      rTamper.roots_collection_raw_count === 5 &&
      rTamper.roots_collection_member_count === 3,
    `Expected readiness to catch duplicate+foreign key tamper (3 valid out of 5 raw), got ${JSON.stringify(rTamper)}`
  );

  // Repair cleanly via patch_draft re-sync
  const resRepair = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_apply_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS r`,
      [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "ZQ", mode: "draft", recommendations: [buildRec(5, { mandatoryRoots: true })] })]
    )
  ).rows[0].r;
  assert(resRepair.applied === true, "Repair patch failed");
  const rRepaired = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_get_country_readiness_summary_secure('ZQ') AS r`
    )
  ).rows[0].r;
  assert(rRepaired.roots_collection_integrity_valid === true && rRepaired.roots_collection_member_count === 5, `Repair failed: ${JSON.stringify(rRepaired)}`);
  pass("C5", "Foreign/duplicate keys rejected; readiness detects duplicate or cross-country tampering in EC-ZQ-ROOTS; importer repairs cleanly to exact 5");

  // ============================================================================
  // TEST GROUP D — ROLLBACK & FORWARD REAPPLICATION VERIFICATION
  // ============================================================================
  // D1: 2A.3d rollback -> verifies all 7 RPCs dropped, private invitation rows preserved, forward reapply succeeds
  await db.exec(fs.readFileSync(PATH_2A3D_ROLLBACK, "utf8"));
  const droppedCheck = await db.query(`
    SELECT
      to_regprocedure('public.idemo_upsert_country_draft_setup_secure(jsonb,jsonb)') AS f1,
      to_regprocedure('public.idemo_list_country_team_members_secure(text)') AS f2,
      to_regprocedure('public.idemo_list_country_service_areas_secure(text)') AS f3,
      to_regprocedure('public.idemo_get_country_readiness_summary_secure(text)') AS f4,
      to_regprocedure('public.idemo_record_country_team_invitation_secure(text,text,text,text,uuid,uuid,text)') AS f5,
      to_regprocedure('public.idemo_cancel_country_team_invitation_secure(text,text,uuid)') AS f6,
      to_regprocedure('public.idemo_activate_country_team_invitation_secure(text)') AS f7
  `);
  const dc = droppedCheck.rows[0];
  assert(!dc.f1 && !dc.f2 && !dc.f3 && !dc.f4 && !dc.f5 && !dc.f6 && !dc.f7, `2A.3d rollback left functions behind: ${JSON.stringify(dc)}`);
  const invPreserved = await db.query(`SELECT COUNT(*)::int AS c FROM idemo_internal.studio_country_team_invitations WHERE country_code = 'ZQ'`);
  assert(invPreserved.rows[0].c === 2, "2A.3d rollback must preserve private invitation audit/tombstone records non-destructively");
  await db.exec(fs.readFileSync(PATH_2A3D_FORWARD, "utf8"));
  pass("D1", "2A.3d emergency rollback cleanly drops all 7 RPCs, preserves private invitation tombstones, and reapplies cleanly");

  // D2: 2A.3b rollback -> rejects patch_draft, preserves ZQ data & 2A.3a ROOTS integrity, forward reapply succeeds
  await db.exec(fs.readFileSync(PATH_2A3B_ROLLBACK, "utf8"));
  const patchRejectedAfterRollback = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS r`,
      [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "ZQ", mode: "draft", recommendations: [buildRec(1, { mandatoryRoots: true })] })]
    )
  ).rows[0].r;
  assert(patchRejectedAfterRollback.error === "INVALID_IMPORT_MODE", `patch_draft must be rejected after 2A.3b rollback, got ${JSON.stringify(patchRejectedAfterRollback)}`);
  const zqStill30 = await db.query(`SELECT COUNT(*)::int AS c FROM public.recommendations WHERE country_code = 'ZQ'`);
  assert(zqStill30.rows[0].c === 30, "Existing ZQ recommendations must remain intact after 2A.3b rollback");
  await db.exec(fs.readFileSync(PATH_2A3B_FORWARD, "utf8"));
  const patchWorksAgain = (
    await execAsRole(
      db,
      { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
      `SELECT public.idemo_preview_country_draft_import_secure('ZQ', $1::jsonb, 'patch_draft') AS r`,
      [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "ZQ", mode: "draft", recommendations: [buildRec(1, { mandatoryRoots: true })] })]
    )
  ).rows[0].r;
  assert(patchWorksAgain.valid === true, `patch_draft must succeed after 2A.3b forward reapply, got ${JSON.stringify(patchWorksAgain)}`);
  pass("D2", "2A.3b emergency rollback restores hardened 2A.3a definitions (rejecting patch_draft while preserving data) and reapplies cleanly");

  // ============================================================================
  // TEST GROUP E — StudioAddCountryWizard & Self-Service Fail-Closed Readiness
  // ============================================================================
  // E1: Extract and execute the real isWizardRecommendationsReady function from StudioAddCountryWizard.tsx
  const wizardSrc = fs.readFileSync(path.join(ROOT, "src/components/studio/StudioAddCountryWizard.tsx"), "utf8");
  const fnMatch = wizardSrc.match(/export function isWizardRecommendationsReady\([\s\S]*?\n\}/);
  assert(fnMatch, "Could not locate exported isWizardRecommendationsReady in src/components/studio/StudioAddCountryWizard.tsx");
  const { code: wizardHelperJs } = transformSync(fnMatch[0], { loader: "ts", format: "esm", target: "node22" });
  const wizardHelperPath = path.join(tmpDir, "wizard_readiness_helper.mjs");
  fs.writeFileSync(wizardHelperPath, wizardHelperJs, "utf8");
  const { isWizardRecommendationsReady } = await import(`file://${wizardHelperPath}`);

  const baseCounts = {
    success: true,
    country_exists: true,
    country_code: "ZQ",
    service_areas_count: 1,
    recommendations_total: 30,
    recommendations_draft: 30,
    recommendations_published: 0,
    recommendations_missing_approved_media: 30,
    mandatory_roots_count: 5,
    roots_collection_exists: true,
    roots_collection_member_count: 5,
    team_active_count: 1,
    team_revoked_count: 0,
    team_sent_invitations_count: 0,
    team_publishing_enabled_count: 0,
  };

  assert(isWizardRecommendationsReady({ ...baseCounts, roots_collection_integrity_valid: true }) === true, "Expected true when counts=30/5/5 AND roots_collection_integrity_valid===true");
  assert(isWizardRecommendationsReady({ ...baseCounts, roots_collection_integrity_valid: false }) === false, "Expected false when roots_collection_integrity_valid===false");
  assert(isWizardRecommendationsReady({ ...baseCounts }) === false, "Must fail closed when roots_collection_integrity_valid is undefined/unavailable");
  assert(isWizardRecommendationsReady({ ...baseCounts, roots_collection_integrity_valid: null }) === false, "Must fail closed when roots_collection_integrity_valid is null");
  assert(isWizardRecommendationsReady({ ...baseCounts, roots_collection_integrity_valid: "true" }) === false, "Must fail closed when roots_collection_integrity_valid is non-boolean string");
  assert(isWizardRecommendationsReady(null) === false && isWizardRecommendationsReady(undefined) === false, "Must fail closed on null/undefined summary");
  pass("E1", "StudioAddCountryWizard.isWizardRecommendationsReady requires roots_collection_integrity_valid === true and fails closed if false, missing, null, or non-boolean");

  // E2: Execute real getCountryReadinessSummaryViaSupabase adapter from src/lib/countryOnboardingSelfService.ts
  const selfServiceSrc = fs.readFileSync(path.join(ROOT, "src/lib/countryOnboardingSelfService.ts"), "utf8");
  const adapterMatch = selfServiceSrc.match(/export async function getCountryReadinessSummaryViaSupabase\([\s\S]*?\n\}/);
  assert(adapterMatch, "Could not locate getCountryReadinessSummaryViaSupabase in src/lib/countryOnboardingSelfService.ts");
  const { code: adapterJs } = transformSync(adapterMatch[0], { loader: "ts", format: "esm", target: "node22" });
  const adapterPath = path.join(tmpDir, "readiness_adapter_helper.mjs");
  fs.writeFileSync(adapterPath, adapterJs, "utf8");
  const { getCountryReadinessSummaryViaSupabase } = await import(`file://${adapterPath}`);

  // E2a: Real PGlite DB round-trip (valid 5/5 EC-ZQ-ROOTS -> true)
  const superAdminRpcClient = {
    async rpc(fn, params) {
      const r = await execAsRole(
        db,
        { role: "authenticated", uid: UID_SUPER_ADMIN, appRole: "super_admin" },
        `SELECT public.${fn}($1) AS r`,
        [params.p_country_code]
      );
      return { data: r.rows[0].r, error: null };
    },
  };
  const liveSummary = await getCountryReadinessSummaryViaSupabase(superAdminRpcClient, "ZQ");
  assert(liveSummary && liveSummary.roots_collection_integrity_valid === true && isWizardRecommendationsReady(liveSummary) === true, `Expected live DB readiness true, got ${JSON.stringify(liveSummary)}`);

  // E2b: Simulated older RPC omitting roots_collection_integrity_valid -> adapter & wizard BOTH fail closed (false)
  const legacyRpcClient = {
    async rpc() {
      return { data: { ...baseCounts }, error: null };
    },
  };
  const legacySummary = await getCountryReadinessSummaryViaSupabase(legacyRpcClient, "ZQ");
  assert(legacySummary && legacySummary.roots_collection_integrity_valid === false && isWizardRecommendationsReady(legacySummary) === false, `Expected fail-closed false when DB field omitted, got ${JSON.stringify(legacySummary)}`);
  pass("E2", "getCountryReadinessSummaryViaSupabase maps live DB roots_collection_integrity_valid === true and fails closed to false when field is unavailable");

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`\nALL ${results.length} FINAL RELEASE READINESS CHECKS PASSED.`);
}

run().catch((err) => {
  console.error("\nVERIFICATION FAILED:", err);
  process.exit(1);
});
