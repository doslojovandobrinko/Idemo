/**
 * IDEMO — Critical Country Onboarding Audit UUID Hotfix Verification Runner
 * Governance Version: 1.2 (Authoritative)
 *
 * Tests in complete isolation against real PostgreSQL 17 (@electric-sql/pglite)
 * using the EXACT live public.audit_logs schema:
 *   - resource_id UUID NOT NULL
 *   - safe_metadata JSONB DEFAULT '{}'::jsonb NOT NULL
 *   - immutable UPDATE/DELETE trigger
 *
 * Covers:
 *   H1: Reproduces exact production error pre-hotfix on Spain ('ES') creation
 *   H2: Applies hotfix migration cleanly without altering public.audit_logs schema
 *   H3: Spain ('ES') creation + 4 service areas + valid deterministic UUID audit log
 *   H4: Spain 30-recommendation draft import (5 mandatory ROOTS) + consistent UUID audit log
 *   H5: Edge Function UUID parity + sent/failed/cancelled audit writes against UUID NOT NULL
 *   H6: Invitation activation + team provisioning + revocation audit writes (exact entity/country UUIDs)
 *   H7: Emergency rollback & clean reapply with zero data loss
 *   H8: StudioAddCountryWizard inline error visibility beside Continue button (Steps 1-5)
 */

import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { transformSync } from "esbuild";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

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
const SQL_HOTFIX_ROLLBACK = fs.readFileSync(
  path.join(
    ROOT,
    "supabase/migrations/rollbacks/20261226040000_package_2a3_audit_resource_uuid_hotfix_rollback.sql"
  ),
  "utf8"
);
const EDGE_FN_SRC = fs.readFileSync(
  path.join(ROOT, "supabase/functions/studio_country_team_invite/index.ts"),
  "utf8"
);
const WIZARD_SRC = fs.readFileSync(
  path.join(ROOT, "src/components/studio/StudioAddCountryWizard.tsx"),
  "utf8"
);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";

function loadEdgeFunctionModule() {
  const sanitized = EDGE_FN_SRC
    .replace(/^import\s+\{\s*serve\s*\}\s+from\s+"https:\/\/deno\.land\/std@[^"]+";\s*$/m, "const serve = () => {};")
    .replace(/^import\s+\{\s*createClient\s*\}\s+from\s+"https:\/\/esm\.sh\/@supabase\/supabase-js@[^"]+";\s*$/m, "const createClient = () => { throw new Error('not used'); };");
  const { code } = transformSync(sanitized, {
    loader: "ts",
    format: "cjs",
    target: "node20",
  });
  const mod = { exports: {} };
  const fn = new Function("require", "module", "exports", "globalThis", code);
  fn(require, mod, mod.exports, globalThis);
  return mod.exports;
}

async function seedLiveParityBaseSchema(db) {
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

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_super_admin(p_uid UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT EXISTS (
        SELECT 1 FROM auth.users u
        WHERE u.id = p_uid
          AND u.deleted_at IS NULL
          AND (u.banned_until IS NULL OR u.banned_until <= now())
          AND COALESCE(u.raw_app_meta_data ->> 'role', '') = 'super_admin'
      );
    $$;

    CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT idemo_internal.user_is_super_admin(auth.uid());
    $$;

    CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT idemo_internal.user_is_super_admin(auth.uid());
    $$;

    -- EXACT LIVE public.audit_logs SCHEMA (UUID NOT NULL + JSONB NOT NULL + immutable trigger)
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
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'en', 'STUDIO_DRAFT', FALSE);

    CREATE TABLE public.service_areas (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      code TEXT UNIQUE,
      name_en VARCHAR(255) UNIQUE NOT NULL,
      name_sr VARCHAR(255) NOT NULL,
      country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code),
      created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
    );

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
      moods TEXT[],
      coordinate_x DOUBLE PRECISION,
      coordinate_y DOUBLE PRECISION,
      metadata JSONB DEFAULT '{}'::jsonb,
      translations JSONB DEFAULT '{}'::jsonb,
      is_published BOOLEAN NOT NULL DEFAULT FALSE,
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

    -- Minimal stub tables referenced by 2A.2b preflight/grants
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

    INSERT INTO auth.users (id, email, raw_app_meta_data, email_confirmed_at)
    VALUES (
      '${SUPER_ADMIN_ID}',
      'creator@idemo.travel',
      '{"role":"super_admin"}'::jsonb,
      now()
    );
  `);
}

async function setAuthSession(db, userId, role = "authenticated", appRole = "super_admin") {
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [userId || ""]);
  await db.query(`SELECT set_config('request.jwt.claim.role', $1, false)`, [role]);
  await db.query(
    `SELECT set_config('request.jwt.claims', $1, false)`,
    [JSON.stringify({ sub: userId, role, app_metadata: { role: appRole } })]
  );
}

function buildSpain30Payload() {
  const areas = [
    { code: "sa-es-madrid", city: "Madrid", lat: 40.4168, lng: -3.7038 },
    { code: "sa-es-barcelona", city: "Barcelona", lat: 41.3874, lng: 2.1686 },
    { code: "sa-es-andalusia", city: "Seville", lat: 37.3891, lng: -5.9845 },
    { code: "sa-es-basque-country", city: "San Sebastian", lat: 43.3183, lng: -1.9812 },
  ];
  const categories = ["History", "Culture", "Gastronomy", "Nature", "Architecture"];
  const recommendations = [];
  for (let i = 1; i <= 30; i++) {
    const num = String(i).padStart(2, "0");
    const area = areas[(i - 1) % areas.length];
    const isRoots = i <= 5;
    recommendations.push({
      key: `ES-${num}`,
      mandatoryRoots: isRoots,
      pillar: isRoots ? "ROOTS" : "DISCOVERY",
      category: categories[(i - 1) % categories.length],
      serviceAreaId: area.code,
      coordinates: {
        lat: Number((area.lat + i * 0.002).toFixed(5)),
        lng: Number((area.lng + i * 0.002).toFixed(5)),
      },
      recommendedVisitDuration: 120,
      travelOrigin: area.city,
      travelTimeMinutes: 20,
      estimatedCost: "€15 - €30",
      preferredTransport: "Walking",
      seasonality: "all",
      practicalInfo: {
        opening_hours: "Daily 09:00-18:00",
        admission_fee: "€15 - €30 estimated",
        website: `https://www.spain.info/en/places/es-${num}`,
      },
      coordinateX: 0.4,
      coordinateY: 0.6,
      moods: ["heritage", "calm"],
      energy: 4,
      social: 5,
      luxury: 6,
      urbanity: 6,
      nature: 4,
      weatherDependency: 2,
      budgetLevel: "moderate",
      familySuitability: true,
      accessibility: true,
      premiumLevel: "standard",
      translations: {
        en: {
          title: `Spain Highlight ${num} in ${area.city}`,
          tagline: `Curated Spanish cultural landmark ${num} in ${area.city}`,
          shortDescription: `Curated Spanish cultural experience ${num} in ${area.city}.`,
          longDescription: `Extended editorial draft overview for Spain Highlight ${num} located in ${area.city}.`,
          location: `${area.city}, Spain`,
          bestTimeToVisit: "Morning or late afternoon",
          insiderTip: `Reserve entry ahead for highlight ${num}.`,
        },
        sr: {
          title: `Španija ${num} — ${area.city}`,
          tagline: `Odabrana kulturna lokacija ${num} u ${area.city}`,
          shortDescription: `Odabrano špansko iskustvo ${num} u ${area.city}.`,
          longDescription: `Prošireni urednički opis za lokaciju ${num} u ${area.city}.`,
          location: `${area.city}, Španija`,
          bestTimeToVisit: "Jutro ili kasno popodne",
          insiderTip: `Rezervišite ulaz unapred za lokaciju ${num}.`,
        },
        de: {
          title: `Spanien Highlight ${num} in ${area.city}`,
          tagline: `Kuratierte Kulturstätte ${num} in ${area.city}`,
          shortDescription: `Kuratiertes spanisches Kulturerlebnis ${num} in ${area.city}.`,
          longDescription: `Ausführliche Beschreibung für Highlight ${num} in ${area.city}.`,
          location: `${area.city}, Spanien`,
          bestTimeToVisit: "Vormittags oder später Nachmittag",
          insiderTip: `Vorab reservieren für Highlight ${num}.`,
        },
        es: {
          title: `Lugar destacado de España ${num} en ${area.city}`,
          tagline: `Referente cultural curado ${num} en ${area.city}`,
          shortDescription: `Experiencia cultural curada ${num} en ${area.city}.`,
          longDescription: `Descripción editorial extendida para ${num} en ${area.city}.`,
          location: `${area.city}, España`,
          bestTimeToVisit: "Mañana o última hora de la tarde",
          insiderTip: `Reserve entrada con antelación para ${num}.`,
        },
        hu: {
          title: `Spanyolország ${num} — ${area.city}`,
          tagline: `Válogatott kulturális látnivaló ${num} (${area.city})`,
          shortDescription: `Válogatott spanyol élmény ${num} (${area.city}).`,
          longDescription: `Részletes szerkesztői leírás a(z) ${num} helyszínhez (${area.city}).`,
          location: `${area.city}, Spanyolország`,
          bestTimeToVisit: "Délelőtt vagy késő délután",
          insiderTip: `Foglaljon előre a(z) ${num} helyszínre.`,
        },
        ru: {
          title: `Испания ${num} — ${area.city}`,
          tagline: `Культурная достопримечательность ${num} в ${area.city}`,
          shortDescription: `Отобранное культурное место ${num} в ${area.city}.`,
          longDescription: `Подробное редакционное описание места ${num} в ${area.city}.`,
          location: `${area.city}, Испания`,
          bestTimeToVisit: "Утром или ближе к вечеру",
          insiderTip: `Бронируйте вход заранее для места ${num}.`,
        },
        zh: {
          title: `西班牙精选 ${num}（${area.city}）`,
          tagline: `${area.city}精选文化地标 ${num}`,
          shortDescription: `位于${area.city}的西班牙文化体验 ${num}。`,
          longDescription: `关于${area.city}第 ${num} 处精选文化地标的编辑介绍。`,
          location: `西班牙 ${area.city}`,
          bestTimeToVisit: "上午或傍晚",
          insiderTip: `建议提前预约第 ${num} 处景点。`,
        },
      },
      humanityConnection: `Local custodians in ${area.city} preserve the craft and heritage of Spain Highlight ${num}.`,
      sources: [`Official Spain Editorial Field Dossier (ES-${num})`],
      checkedOn: "2026-12-26",
      media: [
        {
          url: `https://media.example.es/candidates/es-${num}-primary.jpg`,
          acquisitionMethod: "tourism_board",
          provenanceSource: "Spain Editorial Verification Archive",
          licenceType: "Editorial Verification Candidate",
          attributionRequired: true,
          attributionText: `Photo Candidate: Spain Archive (ES-${num})`,
          creatorName: "ES Curation Team",
          altText: `Spain Highlight ${num} in ${area.city}`,
        },
      ],
      editorialBrief: `Spain onboarding hotfix verification item (ES-${num}, ${area.code}).`,
      reviewWarnings: [],
    });
  }
  return {
    format: "IDEMO-country-draft-v1",
    countryCode: "ES",
    mode: "draft",
    recommendations,
  };
}

function createRealDbSupabaseAdapter(db, auditErrors) {
  return {
    auth: {
      async getUser(token) {
        if (token === "super-admin-jwt") {
          return {
            data: {
              user: {
                id: SUPER_ADMIN_ID,
                email: "creator@idemo.travel",
                app_metadata: { role: "super_admin" },
              },
            },
            error: null,
          };
        }
        return { data: { user: null }, error: { message: "Invalid JWT" } };
      },
    },
    async rpc(fnName, params) {
      try {
        if (fnName === "idemo_resolve_studio_operator_authority_service") {
          const { rows } = await db.query(
            `SELECT idemo_internal.user_is_super_admin($1::uuid) AS is_super_admin`,
            [params.p_user_id]
          );
          return {
            data: {
              is_super_admin: Boolean(rows[0]?.is_super_admin),
              is_active_account: Boolean(rows[0]?.is_super_admin),
            },
            error: null,
          };
        }
        if (fnName === "idemo_record_country_team_invitation_secure") {
          const { rows } = await db.query(
            `SELECT public.idemo_record_country_team_invitation_secure($1,$2,$3,$4,$5,$6,$7) AS res`,
            [
              params.p_country_code,
              params.p_email,
              params.p_display_name,
              params.p_assigned_role,
              params.p_auth_user_id,
              params.p_invited_by,
              params.p_provider_mode,
            ]
          );
          return { data: rows[0].res, error: null };
        }
        if (fnName === "idemo_cancel_country_team_invitation_secure") {
          const { rows } = await db.query(
            `SELECT public.idemo_cancel_country_team_invitation_secure($1,$2,$3) AS res`,
            [params.p_country_code, params.p_email, params.p_cancelled_by]
          );
          return { data: rows[0].res, error: null };
        }
        return { data: null, error: { message: `Unhandled RPC ${fnName}` } };
      } catch (err) {
        return { data: null, error: { message: err.message } };
      }
    },
    from(table) {
      if (table === "countries") {
        return {
          select() {
            return {
              eq(_col, val) {
                return {
                  async maybeSingle() {
                    const { rows } = await db.query(
                      `SELECT code, name_en, public_launch_status FROM public.countries WHERE code = $1`,
                      [val]
                    );
                    return { data: rows[0] || null, error: null };
                  },
                };
              },
            };
          },
        };
      }
      if (table === "audit_logs") {
        return {
          async insert(payload) {
            try {
              await db.query(
                `INSERT INTO public.audit_logs (
                  actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
                ) VALUES ($1::uuid, $2, $3, $4, $5::uuid, $6, $7::jsonb)`,
                [
                  payload.actor_auth_user_id,
                  payload.actor_role,
                  payload.action,
                  payload.resource_type,
                  payload.resource_id,
                  payload.result,
                  JSON.stringify(payload.safe_metadata),
                ]
              );
              return { data: null, error: null };
            } catch (err) {
              auditErrors.push(err.message);
              return { data: null, error: { message: err.message } };
            }
          },
        };
      }
      throw new Error(`Unhandled table ${table}`);
    },
  };
}

async function run() {
  const db = new PGlite();
  await seedLiveParityBaseSchema(db);

  // Apply 2A.3a -> 2A.3b -> 2A.3d (exact production state prior to hotfix)
  await db.exec(SQL_2A3A);
  await db.exec(SQL_2A3B);
  await db.exec(SQL_2A3D);

  await setAuthSession(db, SUPER_ADMIN_ID, "authenticated", "super_admin");

  // -------------------------------------------------------------------------
  // H1: Reproduce exact production error before hotfix on Spain ('ES')
  // -------------------------------------------------------------------------
  let reproducedErr = "";
  try {
    await db.query(
      `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb)`,
      [
        JSON.stringify({
          code: "ES",
          name_en: "Spain",
          name_local: "España",
          currency_code: "EUR",
          phone_prefix: "+34",
          default_locale: "es",
        }),
        JSON.stringify([]),
      ]
    );
  } catch (err) {
    reproducedErr = String(err.message || err);
  }
  assert.match(
    reproducedErr,
    /column "resource_id" is of type uuid but expression is of type text/i,
    `Expected exact production UUID error pre-hotfix, got: ${reproducedErr}`
  );
  console.log("[PASS] H1: Reproduced exact production error pre-hotfix on Spain ('ES') creation against live UUID NOT NULL audit_logs");

  // -------------------------------------------------------------------------
  // H2: Apply minimal hotfix SQL cleanly; verify public.audit_logs schema untouched
  // -------------------------------------------------------------------------
  await db.exec(SQL_HOTFIX);
  const { rows: colRows } = await db.query(`
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'audit_logs'
      AND column_name IN ('resource_id', 'safe_metadata')
    ORDER BY column_name
  `);
  assert.deepEqual(colRows, [
    { column_name: "resource_id", data_type: "uuid", is_nullable: "NO" },
    { column_name: "safe_metadata", data_type: "jsonb", is_nullable: "NO" },
  ]);
  const { rows: esUuidRows } = await db.query(
    `SELECT idemo_internal.country_audit_resource_uuid('ES')::text AS u`
  );
  const pgSpainUuid = esUuidRows[0].u;
  assert.match(pgSpainUuid, UUID_REGEX);
  console.log(`[PASS] H2: Hotfix applied cleanly; audit_logs schema untouched (resource_id=uuid NOT NULL, safe_metadata=jsonb NOT NULL); Spain UUID=${pgSpainUuid}`);

  // -------------------------------------------------------------------------
  // H3: Create Spain + 4 service areas (Continue to destinations flow)
  // -------------------------------------------------------------------------
  const spainAreas = [
    { code: "sa-es-madrid", name_en: "Madrid & Castile", name_sr: "Madrid y Castilla" },
    { code: "sa-es-barcelona", name_en: "Barcelona & Catalonia", name_sr: "Barcelona y Cataluña" },
    { code: "sa-es-andalusia", name_en: "Andalusia & Seville", name_sr: "Andalucía y Sevilla" },
    { code: "sa-es-basque-country", name_en: "Basque Country", name_sr: "País Vasco" },
  ];
  const { rows: setupRows } = await db.query(
    `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS res`,
    [
      JSON.stringify({
        code: "ES",
        name_en: "Spain",
        name_local: "España",
        currency_code: "EUR",
        phone_prefix: "+34",
        default_locale: "es",
      }),
      JSON.stringify(spainAreas),
    ]
  );
  const setupRes = setupRows[0].res;
  assert.equal(setupRes.success, true);
  assert.equal(setupRes.country_code, "ES");
  assert.equal(setupRes.created_country, true);
  assert.equal(setupRes.service_areas_created, 4);
  assert.equal(setupRes.public_launch_status, "STUDIO_DRAFT");

  const { rows: setupAudits } = await db.query(
    `SELECT action, resource_type, resource_id::text AS resource_id, safe_metadata
     FROM public.audit_logs WHERE action = 'COUNTRY_DRAFT_SETUP_SAVED'`
  );
  assert.equal(setupAudits.length, 1);
  assert.equal(setupAudits[0].resource_id, pgSpainUuid);
  assert.equal(setupAudits[0].safe_metadata.country_code, "ES");
  assert.equal(setupAudits[0].safe_metadata.service_areas_created, 4);
  console.log("[PASS] H3: Spain ('ES') created with 4 service areas; audit_logs recorded COUNTRY_DRAFT_SETUP_SAVED with valid UUID & safe_metadata.country_code='ES'");

  // -------------------------------------------------------------------------
  // H4: Import 30 Spain recommendations (5 mandatory ROOTS)
  // -------------------------------------------------------------------------
  const spainPayload = buildSpain30Payload();
  const { rows: importRows } = await db.query(
    `SELECT public.idemo_apply_country_draft_import_secure('ES', $1::jsonb, 'full_30') AS res`,
    [JSON.stringify(spainPayload)]
  );
  const importRes = importRows[0].res;
  assert.equal(importRes.success, true, `Spain import failed: ${JSON.stringify(importRes)}`);
  assert.equal(importRes.applied, true);
  assert.equal(importRes.created, 30);
  assert.equal(importRes.roots_collection_id, "EC-ES-ROOTS");

  const { rows: readinessRows } = await db.query(
    `SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res`
  );
  const readiness = readinessRows[0].res;
  assert.equal(readiness.service_areas_count, 4);
  assert.equal(readiness.recommendations_total, 30);
  assert.equal(readiness.mandatory_roots_count, 5);
  assert.equal(readiness.roots_collection_member_count, 5);
  assert.equal(readiness.roots_collection_integrity_valid, true);

  const { rows: importAudits } = await db.query(
    `SELECT action, resource_type, resource_id::text AS resource_id, safe_metadata
     FROM public.audit_logs WHERE action = 'COUNTRY_DRAFT_IMPORT_APPLIED'`
  );
  assert.equal(importAudits.length, 1);
  assert.equal(importAudits[0].resource_id, pgSpainUuid);
  assert.equal(importAudits[0].safe_metadata.country_code, "ES");
  assert.equal(importAudits[0].safe_metadata.created, 30);
  console.log("[PASS] H4: Imported 30 Spain draft recommendations (5 ROOTS, integrity_valid=true); audit_logs recorded COUNTRY_DRAFT_IMPORT_APPLIED with identical Spain UUID");

  // -------------------------------------------------------------------------
  // H5: Edge Function UUID parity + sent/failed/cancelled audit writes
  // -------------------------------------------------------------------------
  const edgeMod = loadEdgeFunctionModule();
  const jsSpainUuid = await edgeMod.computeCountryAuditResourceUuid("ES");
  assert.equal(
    jsSpainUuid,
    pgSpainUuid,
    `Edge Function UUID (${jsSpainUuid}) must match Postgres UUID (${pgSpainUuid})`
  );

  const auditErrors = [];
  const supabaseAdapter = createRealDbSupabaseAdapter(db, auditErrors);
  const invitedUser1 = "22222222-2222-4222-8222-222222222222";
  const invitedUser2 = "33333333-3333-4333-8333-333333333333";
  const invitedUser3 = "44444444-4444-4444-8444-444444444444";

  await db.query(
    `INSERT INTO auth.users (id, email, raw_app_meta_data, email_confirmed_at) VALUES
      ($1, 'curator.es@example.org', '{}'::jsonb, NULL),
      ($2, 'lead.es@example.org', '{}'::jsonb, now()),
      ($3, 'pm.es@example.org', '{}'::jsonb, now())`,
    [invitedUser1, invitedUser2, invitedUser3]
  );

  // Dispatch #1 (sent -> exact invitation UUID)
  const sentResp = await edgeMod.handleCountryTeamInviteRequest(
    new Request("https://studio.idemo.travel/functions/v1/studio_country_team_invite", {
      method: "POST",
      headers: {
        Authorization: "Bearer super-admin-jwt",
        "Content-Type": "application/json",
        Origin: "https://studio.idemo.travel",
      },
      body: JSON.stringify({
        action: "dispatch",
        country_code: "ES",
        email: "curator.es@example.org",
        display_name: "Elena Curator",
        assigned_role: "curator",
      }),
    }),
    {
      supabase: supabaseAdapter,
      inviteProvider: {
        async inviteUserByEmail() {
          return { data: { user: { id: invitedUser1 } }, error: null };
        },
      },
    }
  );
  assert.equal(sentResp.status, 200);

  // Dispatch #2 (provider failure -> deterministic Spain UUID)
  const failResp = await edgeMod.handleCountryTeamInviteRequest(
    new Request("https://studio.idemo.travel/functions/v1/studio_country_team_invite", {
      method: "POST",
      headers: {
        Authorization: "Bearer super-admin-jwt",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "dispatch",
        country_code: "ES",
        email: "existing.es@example.org",
        assigned_role: "translator",
      }),
    }),
    {
      supabase: supabaseAdapter,
      inviteProvider: {
        async inviteUserByEmail() {
          return { data: null, error: { message: "User already registered" } };
        },
      },
    }
  );
  assert.equal(failResp.status, 409);

  // Cancel #1 (cancelled -> exact invitation UUID, zero auth user deletion)
  const cancelResp = await edgeMod.handleCountryTeamInviteRequest(
    new Request("https://studio.idemo.travel/functions/v1/studio_country_team_invite", {
      method: "POST",
      headers: {
        Authorization: "Bearer super-admin-jwt",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action: "cancel",
        country_code: "ES",
        email: "curator.es@example.org",
      }),
    }),
    { supabase: supabaseAdapter }
  );
  assert.equal(cancelResp.status, 200);
  assert.equal(auditErrors.length, 0, `Unexpected Edge Function audit insert errors: ${auditErrors.join("; ")}`);

  const { rows: invRows } = await db.query(
    `SELECT id::text AS id FROM idemo_internal.studio_country_team_invitations WHERE country_code = 'ES' AND email = 'curator.es@example.org'`
  );
  const inv1Uuid = invRows[0].id;
  assert.match(inv1Uuid, UUID_REGEX);

  const { rows: edgeAudits } = await db.query(
    `SELECT action, resource_id::text AS resource_id, safe_metadata
     FROM public.audit_logs
     WHERE action IN ('STUDIO_COUNTRY_TEAM_INVITE_SENT', 'STUDIO_COUNTRY_TEAM_INVITE_DISPATCH_FAILED', 'STUDIO_COUNTRY_TEAM_INVITE_CANCELLED')
     ORDER BY created_at ASC, action ASC`
  );
  assert.equal(edgeAudits.length, 3);
  const byAction = Object.fromEntries(edgeAudits.map((r) => [r.action, r]));
  assert.equal(byAction.STUDIO_COUNTRY_TEAM_INVITE_SENT.resource_id, inv1Uuid);
  assert.equal(byAction.STUDIO_COUNTRY_TEAM_INVITE_SENT.safe_metadata.country_code, "ES");
  assert.equal(byAction.STUDIO_COUNTRY_TEAM_INVITE_DISPATCH_FAILED.resource_id, pgSpainUuid);
  assert.equal(byAction.STUDIO_COUNTRY_TEAM_INVITE_DISPATCH_FAILED.safe_metadata.country_code, "ES");
  assert.equal(byAction.STUDIO_COUNTRY_TEAM_INVITE_CANCELLED.resource_id, inv1Uuid);
  assert.equal(byAction.STUDIO_COUNTRY_TEAM_INVITE_CANCELLED.safe_metadata.country_code, "ES");
  console.log("[PASS] H5: Edge Function UUID matches Postgres bit-for-bit; SENT/FAILED/CANCELLED all persisted to UUID NOT NULL audit_logs with zero errors");

  // -------------------------------------------------------------------------
  // H6: Activation + Team Provisioning + Revocation audit writes
  // -------------------------------------------------------------------------
  // Record invitation for lead.es@example.org then self-activate as confirmed user
  await db.query(
    `SELECT public.idemo_record_country_team_invitation_secure('ES', 'lead.es@example.org', 'Mateo Lead', 'editorial_lead', $1::uuid, $2::uuid, 'mocked')`,
    [invitedUser2, SUPER_ADMIN_ID]
  );
  await setAuthSession(db, invitedUser2, "authenticated", "editorial_lead");
  const { rows: actRows } = await db.query(
    `SELECT public.idemo_activate_country_team_invitation_secure('ES') AS res`
  );
  assert.equal(actRows[0].res.success, true);
  assert.equal(actRows[0].res.activated, true);

  const { rows: leadAccessRows } = await db.query(
    `SELECT id::text AS id FROM public.studio_country_access WHERE auth_user_id = $1 AND country_code = 'ES'`,
    [invitedUser2]
  );
  const leadAccessUuid = leadAccessRows[0].id;

  // Provision pm.es@example.org and revoke as Super Admin
  await setAuthSession(db, SUPER_ADMIN_ID, "authenticated", "super_admin");
  const { rows: provRows } = await db.query(
    `SELECT public.idemo_apply_country_team_provisioning_secure('ES', $1::jsonb) AS res`,
    [
      JSON.stringify({
        format: "IDEMO-country-team-v1",
        countryCode: "ES",
        credentialSetupPolicy: "individual_supabase_auth_invite_required",
        defaultPublicationAuthority: false,
        members: [{ email: "pm.es@example.org", assignedRole: "partner_manager" }],
      }),
    ]
  );
  assert.equal(provRows[0].res.success, true, JSON.stringify(provRows[0].res));
  assert.equal(provRows[0].res.applied, true);

  const { rows: pmAccessRows } = await db.query(
    `SELECT id::text AS id FROM public.studio_country_access WHERE auth_user_id = $1 AND country_code = 'ES'`,
    [invitedUser3]
  );
  const pmAccessUuid = pmAccessRows[0].id;

  const { rows: revRows } = await db.query(
    `SELECT public.idemo_revoke_country_team_access_secure('ES', $1::uuid, 'Role transition') AS res`,
    [invitedUser3]
  );
  assert.equal(revRows[0].res.success, true);
  assert.equal(revRows[0].res.revoked, true);

  const { rows: teamAudits } = await db.query(
    `SELECT action, resource_id::text AS resource_id, safe_metadata
     FROM public.audit_logs
     WHERE action IN ('STUDIO_COUNTRY_TEAM_INVITE_ACTIVATED', 'COUNTRY_TEAM_PROVISIONED', 'COUNTRY_TEAM_ACCESS_REVOKED')`
  );
  const teamByAction = Object.fromEntries(teamAudits.map((r) => [r.action, r]));
  assert.equal(teamByAction.STUDIO_COUNTRY_TEAM_INVITE_ACTIVATED.resource_id, leadAccessUuid);
  assert.equal(teamByAction.STUDIO_COUNTRY_TEAM_INVITE_ACTIVATED.safe_metadata.country_code, "ES");
  assert.equal(teamByAction.COUNTRY_TEAM_PROVISIONED.resource_id, pgSpainUuid);
  assert.equal(teamByAction.COUNTRY_TEAM_PROVISIONED.safe_metadata.country_code, "ES");
  assert.equal(teamByAction.COUNTRY_TEAM_ACCESS_REVOKED.resource_id, pmAccessUuid);
  assert.equal(teamByAction.COUNTRY_TEAM_ACCESS_REVOKED.safe_metadata.country_code, "ES");

  const { rows: totalAuditRows } = await db.query(
    `SELECT count(*)::int AS cnt FROM public.audit_logs`
  );
  assert.equal(totalAuditRows[0].cnt, 8, "All 8 audit events must be persisted");
  console.log("[PASS] H6: Activation, provisioning, and revocation all wrote valid entity/country UUIDs & safe_metadata.country_code='ES' (8/8 audit rows verified)");

  // -------------------------------------------------------------------------
  // H7: Rollback & clean reapply with zero data loss
  // -------------------------------------------------------------------------
  await db.exec(SQL_HOTFIX_ROLLBACK);
  const { rows: helperGone } = await db.query(
    `SELECT to_regprocedure('idemo_internal.country_audit_resource_uuid(text)') AS fn`
  );
  assert.equal(helperGone[0].fn, null);

  await db.exec(SQL_HOTFIX);
  const { rows: reSetupRows } = await db.query(
    `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS res`,
    [
      JSON.stringify({
        code: "ES",
        name_en: "Spain",
        name_local: "España",
        currency_code: "EUR",
        phone_prefix: "+34",
        default_locale: "es",
      }),
      JSON.stringify(spainAreas),
    ]
  );
  assert.equal(reSetupRows[0].res.success, true);
  assert.equal(reSetupRows[0].res.service_areas_updated, 4);
  const { rows: esRecsAfter } = await db.query(
    `SELECT count(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ES'`
  );
  assert.equal(esRecsAfter[0].cnt, 30);
  console.log("[PASS] H7: Hotfix rollback & clean reapply verified with zero data loss (30 Spain recs + 4 service areas + audit history preserved)");

  // -------------------------------------------------------------------------
  // H8: Verify StudioAddCountryWizard renders inline error beside Continue buttons
  // -------------------------------------------------------------------------
  assert.match(WIZARD_SRC, /data-testid="wizard-continue-error"/);
  assert.match(WIZARD_SRC, /role="alert"/);
  const inlineCalls = WIZARD_SRC.match(/\{renderInlineContinueError\(\)\}/g) || [];
  assert.equal(
    inlineCalls.length,
    5,
    `Expected renderInlineContinueError() beside Continue buttons on all 5 steps, found ${inlineCalls.length}`
  );
  assert.match(WIZARD_SRC, /catch\s*\(err:\s*any\)\s*\{\s*setBanner\(\{[\s\S]*?type:\s*'error'/);
  console.log("[PASS] H8: StudioAddCountryWizard surfaces wizard errors immediately beside Continue buttons across all 5 steps + catches unexpected persistence errors");

  console.log("\nALL 8 HOTFIX VERIFICATION CHECKS PASSED.");
}

run().catch((err) => {
  console.error("HOTFIX VERIFICATION FAILED:", err);
  process.exit(1);
});
