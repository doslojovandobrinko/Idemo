/**
 * IDEMO — FINAL AUTOMATED COUNTRY ONBOARDING — ISOLATED E2E VERIFICATION SUITE
 * Governance Version: 1.2 (Principles 26, 28–41)
 *
 * Strictly Isolated: Real PostgreSQL 17 (PGlite) + In-Memory Storage Simulator + Real App Modules.
 * ZERO production database writes, ZERO production Storage uploads, ZERO live deployments, ZERO real invitations.
 *
 * Verifies the complete lifecycle end-to-end on a disposable isolated country (PT — Portugal)
 * plus a disposable test country (ZZ — Testland), while confirming RS, ME, HR, HU and Spain's
 * 26 persisted draft recommendations remain 100% preserved untouched.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { zipSync, strToU8 } from "fflate";

const ROOT = process.cwd();

const SQL_2A2B = fs.readFileSync(path.join(ROOT, "docs/recovery/2a2b/package_2a2b_forward.sql"), "utf8");
const SQL_2A3A = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226010000_package_2a3a_country_onboarding_foundation.sql"), "utf8");
const SQL_2A3B = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226020000_package_2a3b_draft_import_refinement.sql"), "utf8");
const SQL_2A3D = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226030000_package_2a3d_country_self_service.sql"), "utf8");
const SQL_HOTFIX = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226040000_package_2a3_audit_resource_uuid_hotfix.sql"), "utf8");
const SQL_FINAL = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261226070000_package_2a3_final_automated_country_onboarding.sql"), "utf8");
const SQL_ROLLBACK = fs.readFileSync(path.join(ROOT, "docs/recovery/2a3_final_automated_onboarding_checkpoint/ROLLBACK_20261226070000.sql"), "utf8");

// Identities
const UID_CREATOR = "11111111-1111-4111-8111-111111111111";
const UID_DELEGATED_ADMIN = "22222222-2222-4222-8222-222222222222";
const UID_CURATOR_PT = "33333333-3333-4333-8333-333333333333";
const UID_MULTI_TEAM = "44444444-4444-4444-8444-444444444444";
const UID_SUCCESSOR_NO_MFA = "55555555-5555-4555-8555-555555555555";
const UID_SUCCESSOR_A = "66666666-6666-4666-8666-666666666666";
const UID_SUCCESSOR_B = "77777777-7777-4777-8777-777777777777";

const results = [];
function pass(id, detail) {
  results.push({ id, status: "PASS", detail });
  console.log(`[PASS] ${id}: ${detail}`);
}

function makeFakeWebPBytes(seedText) {
  // Valid RIFF....WEBP magic header + unique payload bytes for distinct SHA-256
  const payload = Buffer.from(`VP8X-IDEMO-TEST-${seedText}`, "utf8");
  const size = 4 + payload.length;
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(size, 4);
  header.write("WEBP", 8, "ascii");
  return Buffer.concat([header, payload]);
}

function sha256Hex(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function build7LangTranslations(titleBase, descBase, missingLangs = []) {
  const langs = ["en", "sr", "de", "es", "hu", "ru", "zh"];
  const out = {};
  for (const l of langs) {
    if (missingLangs.includes(l)) continue;
    out[l] = {
      title: `${titleBase} (${l.toUpperCase()})`,
      shortDescription: `${descBase} localized in ${l.toUpperCase()}.`,
      longDescription: `${descBase} detailed editorial narrative in ${l.toUpperCase()}.`,
    };
  }
  return out;
}

async function execAs(db, actor, sql, params = []) {
  await db.exec("BEGIN");
  try {
    if (actor.uid) {
      await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [actor.uid]);
      const claims = {
        sub: actor.uid,
        role: actor.role,
        email: actor.email || "",
        app_metadata: actor.appMeta || {},
        ...(actor.aal ? { aal: actor.aal } : {}),
        ...(actor.amr ? { amr: actor.amr } : {}),
        ...(actor.iat ? { iat: actor.iat } : {}),
      };
      await db.query(
        "SELECT set_config('request.jwt.claims', $1, true)",
        [JSON.stringify(claims)]
      );
    } else {
      await db.query("SELECT set_config('request.jwt.claim.sub', '', true)");
      await db.query("SELECT set_config('request.jwt.claims', '{}', true)");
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

async function bootstrapIsolatedPostgres() {
  const db = new PGlite();

  await db.exec(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
    END $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE SCHEMA IF NOT EXISTS idemo_internal;
    CREATE SCHEMA IF NOT EXISTS storage;
    GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;

    CREATE TABLE storage.buckets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      public BOOLEAN NOT NULL DEFAULT FALSE,
      file_size_limit BIGINT,
      allowed_mime_types TEXT[]
    );
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      ('recommendation-media', 'recommendation-media', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
      ('idemo-public-assets', 'idemo-public-assets', TRUE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']);

    CREATE TABLE storage.objects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      bucket_id TEXT NOT NULL,
      name TEXT NOT NULL,
      owner UUID,
      created_at TIMESTAMPTZ DEFAULT now()
    );
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

    -- Seed pre-existing baseline storage.objects policies (from 20261203000000 & 20261205090000)
    CREATE POLICY "Public read access for idemo-public-assets"
      ON storage.objects FOR SELECT TO public
      USING (bucket_id = 'idemo-public-assets');
    CREATE POLICY "Public read access for onboarding"
      ON storage.objects FOR SELECT TO public
      USING (bucket_id = 'idemo-public-assets' AND name LIKE 'onboarding/%');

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

    CREATE TABLE auth.mfa_factors (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      factor_type TEXT NOT NULL DEFAULT 'totp',
      status TEXT NOT NULL DEFAULT 'verified',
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
          AND LOWER(REPLACE(REPLACE(COALESCE(u.raw_app_meta_data ->> 'role', ''), '-', ''), '_', '')) = 'superadmin'
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT idemo_internal.user_is_super_admin(auth.uid());
    $$;

    CREATE TABLE public.system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
    INSERT INTO public.system_settings (key, value, description)
    VALUES ('recommendation_media_upload_enabled', 'true', 'Operational in production');

    CREATE TABLE public.countries (
      code VARCHAR(8) PRIMARY KEY,
      slug VARCHAR(64) UNIQUE NOT NULL,
      name_en VARCHAR(120) NOT NULL,
      name_local VARCHAR(120) NOT NULL,
      currency_code VARCHAR(8) NOT NULL DEFAULT 'EUR',
      phone_prefix VARCHAR(16) NOT NULL DEFAULT '+381',
      default_locale VARCHAR(16) NOT NULL DEFAULT 'en',
      public_launch_status VARCHAR(24) NOT NULL DEFAULT 'STUDIO_DRAFT'
        CHECK (public_launch_status IN ('LIVE', 'STUDIO_DRAFT', 'PLANNED', 'SUSPENDED')),
      allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE,
      config JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.countries TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.countries TO service_role;

    -- Seed pre-existing baseline admin policy on public.countries (exact Package 2A.1a deployed baseline)
    CREATE POLICY "Super admin manages countries"
      ON public.countries
      FOR ALL
      TO authenticated
      USING (idemo_internal.user_is_super_admin(auth.uid()))
      WITH CHECK (idemo_internal.user_is_super_admin(auth.uid()));

    INSERT INTO public.countries (code, slug, name_en, name_local, currency_code, phone_prefix, default_locale, public_launch_status, allow_franchise_direct_publish)
    VALUES
      ('RS', 'serbia', 'Serbia', 'Srbija', 'RSD', '+381', 'sr', 'LIVE', TRUE),
      ('ME', 'montenegro', 'Montenegro', 'Crna Gora', 'EUR', '+382', 'sr', 'LIVE', FALSE),
      ('HR', 'croatia', 'Croatia', 'Hrvatska', 'EUR', '+385', 'en', 'LIVE', FALSE),
      ('HU', 'hungary', 'Hungary', 'Magyarország', 'HUF', '+36', 'hu', 'LIVE', FALSE),
      ('ES', 'spain', 'Spain', 'España', 'EUR', '+34', 'es', 'STUDIO_DRAFT', FALSE);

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
      ('sa-hu-budapest', 'HU', 'Budapest & Danube Bend', 'Budapest'),
      ('sa-es-madrid', 'ES', 'Madrid & Castile', 'Madrid i Kastilja');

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

    CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT idemo_internal.user_is_super_admin(auth.uid())
        OR EXISTS (
          SELECT 1 FROM public.studio_country_access sca
          WHERE sca.auth_user_id = auth.uid()
            AND UPPER(sca.country_code) = UPPER(COALESCE(p_country_code, ''))
            AND sca.is_active = TRUE
        );
    $$;

    CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT public.idemo_user_has_country_access(p_country_code);
    $$;

    CREATE TABLE public.audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_auth_user_id UUID,
      actor_partner_id UUID,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id UUID NOT NULL,
      result TEXT NOT NULL DEFAULT 'success',
      safe_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.editorial_work_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title TEXT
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
    ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.recommendations TO anon, authenticated;
    CREATE POLICY select_public_recommendations ON public.recommendations
      FOR SELECT USING (is_published = TRUE);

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
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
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

    CREATE TABLE public.recommendation_media_assets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      work_item_id UUID NULL REFERENCES public.editorial_work_items(id) ON DELETE RESTRICT,
      reserved_recommendation_id UUID NOT NULL,
      destination_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE RESTRICT,
      bucket_name TEXT NOT NULL CHECK (bucket_name = 'recommendation-media'),
      object_path TEXT NOT NULL UNIQUE,
      original_filename_safe TEXT NULL,
      mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
      file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880),
      width_pixels INTEGER NULL,
      height_pixels INTEGER NULL,
      status TEXT NOT NULL CHECK (status IN ('authorized', 'uploaded_pending_verification', 'verified', 'attached', 'replaced', 'abandoned', 'rejected')),
      alt_text JSONB NOT NULL DEFAULT '{}'::jsonb,
      provenance_source TEXT NULL,
      acquisition_method TEXT NULL CHECK (acquisition_method IS NULL OR acquisition_method IN ('original', 'commissioned', 'partner_supplied', 'licensed', 'public_domain', 'tourism_board')),
      licence_type TEXT NULL CHECK (licence_type IS NULL OR licence_type IN ('CC-BY-4.0', 'Editorial-Custom', 'Public-Domain', 'Licensed-Partner')),
      attribution_required BOOLEAN NOT NULL DEFAULT false,
      attribution_text TEXT NULL,
      creator_name TEXT NULL,
      source_url TEXT NULL,
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
      created_by UUID NOT NULL,
      replaced_by UUID NULL REFERENCES public.recommendation_media_assets(id) ON DELETE RESTRICT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
    );
    ALTER TABLE public.recommendation_media_assets ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.recommendation_media_assets FROM PUBLIC, anon, authenticated;
    GRANT ALL ON public.recommendation_media_assets TO service_role;

    -- Seed users: Creator candidate, Super Admin, PT Curator, Multi-Country Member, and 3 independent successor accounts
    INSERT INTO auth.users (id, email, raw_app_meta_data, email_confirmed_at) VALUES
      ('${UID_CREATOR}', 'creator@idemo.travel', '{"role":"super_admin","country_scope":"ALL"}'::jsonb, now()),
      ('${UID_DELEGATED_ADMIN}', 'delegated.admin@idemo.travel', '{"role":"super_admin","is_delegated_super_admin":"true"}'::jsonb, now()),
      ('${UID_CURATOR_PT}', 'curator.pt@idemo.travel', '{"role":"curator"}'::jsonb, now()),
      ('${UID_MULTI_TEAM}', 'editor.iberia@idemo.travel', '{"role":"editorial_lead"}'::jsonb, now()),
      ('${UID_SUCCESSOR_NO_MFA}', 'successor.nomfa@idemo.travel', '{}'::jsonb, now()),
      ('${UID_SUCCESSOR_A}', 'successor.alpha@idemo.travel', '{}'::jsonb, now()),
      ('${UID_SUCCESSOR_B}', 'successor.beta@idemo.travel', '{}'::jsonb, now());

    -- Enroll verified MFA factors for Creator, Successor A, and Successor B (intentionally omit for Successor NO_MFA)
    INSERT INTO auth.mfa_factors (user_id, factor_type, status) VALUES
      ('${UID_CREATOR}', 'totp', 'verified'),
      ('${UID_SUCCESSOR_A}', 'totp', 'verified'),
      ('${UID_SUCCESSOR_B}', 'totp', 'verified'),
      ('${UID_SUCCESSOR_NO_MFA}', 'totp', 'unverified');
  `);

  // Seed baseline existing live countries (RS, ME, HR, HU) and Spain's 26 persisted drafts
  await db.exec(`
    INSERT INTO public.recommendations (source_id, country_code, service_area_id, title_en, category, short_description_en, is_published, publication_status)
    SELECT 'rs-kalemegdan', 'RS', id, 'Kalemegdan Fortress', 'Culture & Heritage', 'Historic Belgrade citadel.', TRUE, 'PUBLISHED' FROM public.service_areas WHERE code = 'sa-rs-belgrade'
    UNION ALL
    SELECT 'me-kotor', 'ME', id, 'Kotor Old Town', 'Culture & Heritage', 'Walled Adriatic bay town.', TRUE, 'PUBLISHED' FROM public.service_areas WHERE code = 'sa-me-kotor'
    UNION ALL
    SELECT 'hr-dubrovnik', 'HR', id, 'Dubrovnik City Walls', 'Culture & Heritage', 'Stone coastal ramparts.', TRUE, 'PUBLISHED' FROM public.service_areas WHERE code = 'sa-hr-dubrovnik'
    UNION ALL
    SELECT 'hu-buda', 'HU', id, 'Buda Castle Quarter', 'Culture & Heritage', 'Danube hilltop quarter.', TRUE, 'PUBLISHED' FROM public.service_areas WHERE code = 'sa-hu-budapest';
  `);

  for (let i = 1; i <= 26; i++) {
    const num = String(i).padStart(2, "0");
    await db.query(
      `INSERT INTO public.recommendations (source_id, country_code, service_area_id, title_en, category, short_description_en, is_published, publication_status, metadata)
       SELECT $1, 'ES', id, $2, $3, $4, FALSE, 'DRAFT', $5::jsonb FROM public.service_areas WHERE code = 'sa-es-madrid'`,
      [
        `es-${num}`,
        `Spain Draft Experience ${num}`,
        i <= 5 ? "Roots" : "Culture & Heritage",
        `Persisted Spain draft recommendation ${num}.`,
        JSON.stringify({ mandatory_roots: i <= 5 }),
      ]
    );
  }

  // Apply production baseline migrations (up to and including live 20261226040000 hotfix)
  await db.exec(SQL_2A2B);
  await db.exec(SQL_2A3A);
  await db.exec(SQL_2A3B);
  await db.exec(SQL_2A3D);
  await db.exec(SQL_HOTFIX);
  await db.exec(`
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    GRANT SELECT ON public.countries, public.service_areas, public.recommendations, public.editorial_collections TO anon, authenticated, service_role;
  `);

  // Capture exact pre-070000 baseline snapshot for rollback parity verification
  const baselineSnapshot = {
    storagePolicies: (await db.query(`
      SELECT policyname, cmd, roles::text[] AS roles, qual, with_check
      FROM pg_policies
      WHERE schemaname = 'storage' AND tablename = 'objects'
      ORDER BY policyname
    `)).rows,
    countryPolicies: (await db.query(`
      SELECT policyname, cmd, roles::text[] AS roles, qual, with_check
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'countries'
      ORDER BY policyname
    `)).rows,
    countryGrants: (await db.query(`
      SELECT grantee, privilege_type
      FROM information_schema.role_table_grants
      WHERE table_schema = 'public'
        AND table_name = 'countries'
        AND grantee IN ('anon', 'authenticated', 'service_role')
      ORDER BY grantee, privilege_type
    `)).rows,
    auditUuidEs: (await db.query("SELECT idemo_internal.country_audit_resource_uuid('ES') AS u")).rows[0].u,
  };

  // Apply consolidated 20261226070000 migration
  await db.exec(SQL_FINAL);

  // Confirm 070000 preserved 040000's exact sha256 UUID helper untouched
  const after070000UuidEs = (await db.query("SELECT idemo_internal.country_audit_resource_uuid('ES') AS u")).rows[0].u;
  assert.equal(after070000UuidEs, baselineSnapshot.auditUuidEs, "070000 must preserve 040000 country_audit_resource_uuid(TEXT) untouched");

  return { db, baselineSnapshot };
}

const CREATOR = { role: "authenticated", uid: UID_CREATOR, email: "creator@idemo.travel", appMeta: { role: "super_admin", country_scope: "ALL" } };
const DELEGATED = { role: "authenticated", uid: UID_DELEGATED_ADMIN, email: "delegated.admin@idemo.travel", appMeta: { role: "super_admin", is_delegated_super_admin: "true" } };
const CURATOR_PT = { role: "authenticated", uid: UID_CURATOR_PT, email: "curator.pt@idemo.travel", appMeta: { role: "curator" } };
const MULTI_TEAM = { role: "authenticated", uid: UID_MULTI_TEAM, email: "editor.iberia@idemo.travel", appMeta: { role: "editorial_lead" } };
const SUCCESSOR_A = { role: "authenticated", uid: UID_SUCCESSOR_A, email: "successor.alpha@idemo.travel", appMeta: {} };
const SUCCESSOR_B = { role: "authenticated", uid: UID_SUCCESSOR_B, email: "successor.beta@idemo.travel", appMeta: {} };
const ANON = { role: "anon", uid: null };

async function run() {
  console.log("=== IDEMO FINAL AUTOMATED COUNTRY ONBOARDING & CREATOR CONTINUITY — ISOLATED E2E SUITE ===");
  const { db, baselineSnapshot } = await bootstrapIsolatedPostgres();
  pass("T01_MIGRATION_CLEAN_APPLY", "Applied 2A.2b–2A.3d + Hotfix + consolidated 20261226070000 cleanly on PostgreSQL 17 (PGlite), preserving 040000 UUID helper and passing postflight security assertions");

  // -------------------------------------------------------------------------
  // T02: Explicit Unique Creator Identity (ZERO Inference from Super Admin!)
  // -------------------------------------------------------------------------
  // 2a. Immediately after migration, registry MUST be empty; Super Admin MUST NOT infer Creator!
  const preCreatorScope = (await execAs(db, CREATOR, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(preCreatorScope.is_creator, false, "Super Admin must NEVER automatically infer Creator authority before explicit binding");
  assert.equal(preCreatorScope.is_super_admin, true, "Existing Super Admin operational permissions must remain preserved");

  const preDelegatedScope = (await execAs(db, DELEGATED, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(preDelegatedScope.is_creator, false);
  assert.equal(preDelegatedScope.is_super_admin, true);

  // Confirm authenticated caller CANNOT self-bootstrap Creator identity
  let authBootstrapBlocked = false;
  try {
    await execAs(db, CREATOR, "SELECT idemo_internal.bootstrap_initial_creator_authority($1, 'self-bootstrap attempt')", [UID_CREATOR]);
  } catch (err) {
    authBootstrapBlocked = /permission denied/i.test(String(err.message || err));
  }
  assert.equal(authBootstrapBlocked, true, "Authenticated caller must be blocked from calling idemo_internal.bootstrap_initial_creator_authority");

  // 2b. Explicit post-deployment Creator identity selection (DBA / service_role only)
  const SERVICE_INIT = { role: "service_role", uid: null };
  const initRes = (await execAs(db, SERVICE_INIT, "SELECT idemo_internal.bootstrap_initial_creator_authority($1, 'Verified Creator selection') AS res", [UID_CREATOR])).rows[0].res;
  assert.equal(initRes.success, true, `Initial Creator binding failed: ${JSON.stringify(initRes)}`);

  // Confirm a second active Creator can NEVER be registered
  const dupInitRes = (await execAs(db, SERVICE_INIT, "SELECT idemo_internal.bootstrap_initial_creator_authority($1, 'Duplicate attempt') AS res", [UID_DELEGATED_ADMIN])).rows[0].res;
  assert.equal(dupInitRes.success, false);
  assert.equal(dupInitRes.error, "CREATOR_ALREADY_ASSIGNED");

  const creatorScopeRes = await execAs(db, CREATOR, "SELECT public.idemo_get_my_studio_country_scope() AS res");
  const creatorScope = creatorScopeRes.rows[0].res;
  assert.equal(creatorScope.is_creator, true);
  assert.equal(creatorScope.is_super_admin, true);

  const delegatedScopeRes = await execAs(db, DELEGATED, "SELECT public.idemo_get_my_studio_country_scope() AS res");
  const delegatedScope = delegatedScopeRes.rows[0].res;
  assert.equal(delegatedScope.is_creator, false);
  assert.equal(delegatedScope.is_super_admin, true);
  pass("T02_CREATOR_AUTHORITY_SPLIT", "Verified zero Super Admin auto-inference before explicit selection, blocked self-bootstrap, bound sole active Creator, rejected duplicate Creator, and preserved Super Admin operational access");

  // -------------------------------------------------------------------------
  // T03: Country Creation (PT disposable live candidate + ZZ protected test country)
  // -------------------------------------------------------------------------
  const ptSetup = await execAs(
    db,
    CREATOR,
    `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS res`,
    [
      JSON.stringify({
        code: "PT",
        slug: "portugal",
        name_en: "Portugal",
        name_local: "Portugal",
        currency_code: "EUR",
        phone_prefix: "+351",
        default_locale: "en",
        is_test_country: false,
        config: { timeZone: "Europe/Lisbon" },
      }),
      JSON.stringify([
        { code: "sa-pt-lisbon", name_en: "Lisbon & Tagus", name_local: "Lisboa e Tejo" },
        { code: "sa-pt-porto", name_en: "Porto & Douro", name_local: "Porto e Douro" },
        { code: "sa-pt-alentejo", name_en: "Alentejo Plains", name_local: "Alentejo" },
      ]),
    ]
  );
  assert.equal(ptSetup.rows[0].res.success, true, `PT setup failed: ${JSON.stringify(ptSetup.rows[0].res)}`);

  const zzSetup = await execAs(
    db,
    CREATOR,
    `SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, $2::jsonb) AS res`,
    [
      JSON.stringify({
        code: "ZZ",
        slug: "testland",
        name_en: "Testland",
        name_local: "Testland",
        currency_code: "EUR",
        phone_prefix: "+999",
        default_locale: "en",
        is_test_country: true,
        config: {},
      }),
      JSON.stringify([{ code: "sa-zz-alpha", name_en: "Alpha Test Zone", name_local: "Alpha" }]),
    ]
  );
  assert.equal(zzSetup.rows[0].res.success, true, `ZZ setup failed: ${JSON.stringify(zzSetup.rows[0].res)}`);

  // Save Country Presentation artwork & headline for PT
  const presRes = await execAs(
    db,
    CREATOR,
    `SELECT public.idemo_update_country_presentation_config_secure('PT', $1::jsonb, FALSE) AS res`,
    [JSON.stringify({
      selectorArtworkUrl: "https://cdn.example.invalid/countries/portugal-emblem.webp",
      welcomeHeadline: { en: "BECAUSE THE BEST OF PORTUGAL SHOULD BE EASY TO FIND" },
    })]
  );
  assert.equal(presRes.rows[0].res.success, true);
  pass("T03_COUNTRY_SETUP_AND_PRESENTATION", "Created disposable PT (non-test) + ZZ (is_test_country=true) and persisted PT selector artwork & welcome headline");

  // -------------------------------------------------------------------------
  // T04: Import 30 Recommendations (Exact 5 Mandatory ROOTS) + Duplicate Prevention
  // Intentionally omit Hungarian ('hu') on pt-30 first to test 7-language release blocker!
  // -------------------------------------------------------------------------
  const ptRecs = [];
  for (let i = 1; i <= 30; i++) {
    const num = String(i).padStart(2, "0");
    const isRoot = i <= 5;
    const areaCode = i % 3 === 0 ? "sa-pt-alentejo" : i % 2 === 0 ? "sa-pt-porto" : "sa-pt-lisbon";
    const locName = i % 3 === 0 ? "Évora, Alentejo" : i % 2 === 0 ? "Porto, Portugal" : "Lisbon, Portugal";
    const missingLangs = i === 30 ? ["hu"] : [];
    const translations = build7LangTranslations(`Portugal Experience ${num}`, `Curated stop ${num} in Portugal`, missingLangs);
    translations.en.location = locName;
    translations.en.bestTimeToVisit = "Morning";
    translations.en.insiderTip = "Arrive early for calm light.";
    ptRecs.push({
      key: `PT-${num}`,
      serviceAreaId: areaCode,
      category: isRoot ? "Roots" : "Culture & Heritage",
      mandatoryRoots: isRoot,
      coordinates: {
        lat: Number((38.72 + i * 0.01).toFixed(5)),
        lng: Number((-9.13 + i * 0.01).toFixed(5)),
      },
      duration: "2-3 hours",
      recommendedVisitDuration: 120,
      travelOrigin: locName,
      travelTimeMinutes: 20,
      estimatedCost: "€15 - €30",
      preferredTransport: "Walking",
      seasonality: "all",
      moodOrbit: { x: 0.4 + (i % 5) * 0.1, y: 0.3 + (i % 5) * 0.1, energyScore: 0.5, cultureScore: 0.8 },
      media: { imageUrl: "", status: "pending_human_approval" },
      translations,
    });
  }

  const ptDraftPackage = {
    format: "IDEMO-country-draft-v1",
    countryCode: "PT",
    mode: "draft",
    recommendations: ptRecs,
  };

  const importRes = await execAs(
    db,
    CREATOR,
    `SELECT public.idemo_apply_country_draft_import_secure('PT', $1::jsonb, 'full_30') AS res`,
    [JSON.stringify(ptDraftPackage)]
  );
  assert.equal(importRes.rows[0].res.success, true, `Import failed: ${JSON.stringify(importRes.rows[0].res.blocking_errors || importRes.rows[0].res)}`);

  // Re-import idempotently (zero duplicates)
  const reImportRes = await execAs(
    db,
    CREATOR,
    `SELECT public.idemo_apply_country_draft_import_secure('PT', $1::jsonb, 'full_30') AS res`,
    [JSON.stringify(ptDraftPackage)]
  );
  assert.equal(reImportRes.rows[0].res.success, true);
  const ptCountRes = await db.query("SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'PT'");
  assert.equal(ptCountRes.rows[0].cnt, 30);
  pass("T04_30_RECS_5_ROOTS_NO_DUPLICATES", "Imported 30 PT recommendations (exact 5 mandatory ROOTS); re-import preserved exact count=30 with zero duplicates");

  // -------------------------------------------------------------------------
  // T05: Unified Bulk Media ZIP (Spain ROOTS media_manifest.json schema) + Private Storage Staging
  //      + Creator-Only Approval + Duplicate/Protected-Media Prevention
  // -------------------------------------------------------------------------
  // Build a real WebP ZIP containing nested { hero, gallery } Spain ROOTS format for pt-01..pt-30
  const zipFiles = {};
  const manifestItems = [];
  const stagedPayloads = [];

  for (let i = 1; i <= 30; i++) {
    const num = String(i).padStart(2, "0");
    const recId = `PT-${num}`;
    const heroBytes = makeFakeWebPBytes(`PT-HERO-${num}`);
    const heroFile = `images/${recId}-hero.webp`;
    zipFiles[heroFile] = heroBytes;
    const heroSha = sha256Hex(heroBytes);

    const itemEntry = {
      recommendation_id: recId,
      hero: {
        file: heroFile,
        license_type: "CC-BY-4.0",
        provenance_source: "Portugal Heritage Archive",
        attribution_text: `Photo by Lusitania Archive (${num})`,
        creator_name: `Archive Photographer ${num}`,
        source_url: `https://archive.example.invalid/pt/${num}`,
        alt_text_en: `Portugal Experience ${num} view`,
      },
      gallery: [],
    };
    if (i === 1) {
      const galBytes = makeFakeWebPBytes("PT-GAL-01-A");
      const galFile = "images/pt-01-gallery-1.webp";
      zipFiles[galFile] = galBytes;
      itemEntry.gallery.push({
        file: galFile,
        license_type: "Editorial-Custom",
        provenance_source: "Portugal Heritage Archive",
        attribution_text: "Gallery photo by Lusitania Archive",
        creator_name: "Archive Photographer 01",
      });
    }
    manifestItems.push(itemEntry);
    stagedPayloads.push({ recId, heroBytes, heroSha, heroFile, meta: itemEntry.hero });
  }
  zipFiles["media_manifest.json"] = strToU8(JSON.stringify({ country_code: "PT", items: manifestItems }, null, 2));
  const zipBytes = zipSync(zipFiles);
  assert.ok(zipBytes.length > 500, "Real WebP ZIP archive built");

  // Stage all 30 heroes + 1 gallery image into private recommendation_media_assets (reusing WP-14C5C table!)
  for (let i = 0; i < stagedPayloads.length; i++) {
    const p = stagedPayloads[i];
    const objPath = `countries/pt/${p.recId.toLowerCase()}/hero_${p.heroSha.slice(0, 12)}.webp`;
    const stageRes = await execAs(
      db,
      CREATOR,
      `SELECT public.idemo_stage_country_media_asset_secure('PT', $1, $2, 'hero', $3, $4, $5::jsonb, 0) AS res`,
      [
        p.recId,
        objPath,
        p.heroBytes.length,
        p.heroSha,
        JSON.stringify({
          licenseType: p.meta.license_type,
          provenanceSource: p.meta.provenance_source,
          attributionText: p.meta.attribution_text,
          creatorName: p.meta.creator_name,
          sourceUrl: p.meta.source_url,
          altTextEn: p.meta.alt_text_en,
          sourceFilename: path.basename(p.heroFile),
        }),
      ]
    );
    assert.equal(stageRes.rows[0].res.success, true, `Stage failed for ${p.recId}: ${JSON.stringify(stageRes.rows[0].res)}`);
    p.objPath = objPath;
    p.assetId = stageRes.rows[0].res.asset_id;
  }

  // Verify duplicate SHA-256 rejection across recommendations
  const dupStage = await execAs(
    db,
    CREATOR,
    `SELECT public.idemo_stage_country_media_asset_secure('PT', 'PT-02', 'countries/pt/pt-02/hero_abcdef012345.webp', 'hero', 100, $1, $2::jsonb, 0) AS res`,
    [
      stagedPayloads[0].heroSha,
      JSON.stringify({ licenseType: "CC-BY-4.0", provenanceSource: "Archive", attributionText: "Attr" }),
    ]
  );
  assert.equal(dupStage.rows[0].res.success, false);
  assert.equal(dupStage.rows[0].res.error, "DUPLICATE_IMAGE_HASH");

  // Verify Delegated Super Admin CANNOT approve media (Creator-only!)
  const nonCreatorApprove = await execAs(
    db,
    DELEGATED,
    `SELECT public.idemo_creator_approve_recommendation_media_secure('PT', 'PT-01', $1, $2::jsonb, '[]'::jsonb, FALSE) AS res`,
    [
      `recommendation-media/${stagedPayloads[0].objPath}`,
      JSON.stringify({
        sha256: stagedPayloads[0].heroSha,
        licenseType: "CC-BY-4.0",
        provenanceSource: "Portugal Heritage Archive",
        attributionText: "Attr",
      }),
    ]
  );
  assert.equal(nonCreatorApprove.rows[0].res.success, false);
  assert.equal(nonCreatorApprove.rows[0].res.error, "FORBIDDEN_CREATOR_ONLY");

  // Verify Creator CAN approve all 30 heroes
  for (const p of stagedPayloads) {
    const appRes = await execAs(
      db,
      CREATOR,
      `SELECT public.idemo_creator_approve_recommendation_media_secure('PT', $1, $2, $3::jsonb, '[]'::jsonb, FALSE) AS res`,
      [
        p.recId,
        `recommendation-media/${p.objPath}`,
        JSON.stringify({
          sha256: p.heroSha,
          licenseType: p.meta.license_type,
          provenanceSource: p.meta.provenance_source,
          attributionText: p.meta.attribution_text,
          creatorName: p.meta.creator_name,
          sourceUrl: p.meta.source_url,
          altTextEn: p.meta.alt_text_en,
        }),
      ]
    );
    assert.equal(appRes.rows[0].res.success, true, `Creator approve failed for ${p.recId}: ${JSON.stringify(appRes.rows[0].res)}`);
  }

  // Verify already-approved media is protected from automatic replacement when replace_approved=FALSE
  const overwriteAttempt = await execAs(
    db,
    CREATOR,
    `SELECT public.idemo_creator_approve_recommendation_media_secure('PT', 'PT-01', 'recommendation-media/countries/pt/pt-01/hero_deadbeef1234.webp', $1::jsonb, '[]'::jsonb, FALSE) AS res`,
    [JSON.stringify({ sha256: "deadbeef1234", licenseType: "CC-BY-4.0", provenanceSource: "Archive", attributionText: "Attr" })]
  );
  assert.equal(overwriteAttempt.rows[0].res.success, false);
  assert.equal(overwriteAttempt.rows[0].res.error, "APPROVED_MEDIA_PROTECTED");

  // Verify anon has ZERO access to private recommendation_media_assets
  let anonBlocked = false;
  try {
    await execAs(db, ANON, "SELECT * FROM public.recommendation_media_assets");
  } catch {
    anonBlocked = true;
  }
  assert.equal(anonBlocked, true, "anon must never read private recommendation_media_assets");

  pass("T05_UNIFIED_MEDIA_CREATOR_ONLY_APPROVAL", "Reused recommendation_media_assets; staged 30 WebP heroes privately; blocked duplicates, anon reads, delegated admin approval, and unconfirmed overwrites; Creator approved 30/30");

  // -------------------------------------------------------------------------
  // T06: 7-Language Release Blocker (29/30 blocked -> complete 'hu' on PT-30 -> 30/30 ready)
  // -------------------------------------------------------------------------
  const readinessBeforeLang = await execAs(db, CREATOR, "SELECT public.idemo_get_country_readiness_summary_secure('PT') AS res");
  const r1 = readinessBeforeLang.rows[0].res;
  assert.equal(r1.country_activation_media_ready, true);
  assert.equal(r1.translations_complete_count, 29);
  assert.equal(r1.translations_ready, false);
  assert.equal(r1.country_activation_ready, false);
  assert.ok(r1.missing_translation_recommendations.some((m) => m.source_id === "PT-30" && m.missing_languages.includes("hu")));

  // Attempt prepare release while 7-language incomplete -> MUST block
  const blockedPrep = await execAs(db, CREATOR, "SELECT public.idemo_prepare_country_release_secure('PT', '1.0.0', 'Should block') AS res");
  assert.equal(blockedPrep.rows[0].res.success, false);
  assert.equal(blockedPrep.rows[0].res.error, "SEVEN_LANGUAGES_INCOMPLETE");

  // Fix missing 'hu' translation on PT-30 via patch_draft
  const pt30Translations = build7LangTranslations("Portugal Experience 30", "Curated stop 30 in Portugal", []);
  pt30Translations.en.location = "Évora, Alentejo";
  pt30Translations.en.bestTimeToVisit = "Morning";
  pt30Translations.en.insiderTip = "Arrive early.";
  const pt30Fixed = {
    ...ptRecs[29],
    translations: pt30Translations,
  };
  const patchLang = await execAs(
    db,
    CREATOR,
    `SELECT public.idemo_apply_country_draft_import_secure('PT', $1::jsonb, 'patch_draft') AS res`,
    [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "PT", mode: "draft", recommendations: [pt30Fixed] })]
  );
  assert.equal(patchLang.rows[0].res.success, true, `Patch lang failed: ${JSON.stringify(patchLang.rows[0].res)}`);

  const readinessAfterLang = await execAs(db, CREATOR, "SELECT public.idemo_get_country_readiness_summary_secure('PT') AS res");
  const r2 = readinessAfterLang.rows[0].res;
  assert.equal(r2.translations_complete_count, 30);
  assert.equal(r2.translations_ready, true);
  assert.equal(r2.country_activation_ready, true);
  pass("T06_SEVEN_LANGUAGE_GATE", "Server blocked release at 29/30 (flagging PT-30 missing 'hu'), then unlocked country_activation_ready=true once all 7 languages (EN/SR/DE/ES/HU/RU/ZH) were completed");

  // -------------------------------------------------------------------------
  // T07: Test Country Safeguard (ZZ cannot ever be activated to LIVE)
  // -------------------------------------------------------------------------
  const zzPrep = await execAs(db, CREATOR, "SELECT public.idemo_prepare_country_release_secure('ZZ', '1.0.0', 'Try live test') AS res");
  assert.equal(zzPrep.rows[0].res.success, false);
  assert.equal(zzPrep.rows[0].res.error, "TEST_COUNTRY_LIVE_BLOCKED");

  let zzDirectBlocked = false;
  try {
    await db.query("UPDATE public.countries SET public_launch_status = 'LIVE' WHERE code = 'ZZ'");
  } catch (err) {
    zzDirectBlocked = String(err.message).includes("TEST_COUNTRY");
  }
  assert.equal(zzDirectBlocked, true, "Trigger must block direct UPDATE of test country to LIVE");
  pass("T07_TEST_COUNTRY_SAFEGUARD", "Blocked ZZ (is_test_country=true) at both release RPC and database trigger layers");

  // -------------------------------------------------------------------------
  // T08: Failed Publish Cleanup & Safe Retry, then Authoritative Creator Server-Side Publish v1.0.0
  // -------------------------------------------------------------------------
  // 8a. Prepare v1.0.0 -> simulate Edge Function storage copy error -> mark_failed
  const prepFail = await execAs(db, CREATOR, "SELECT public.idemo_prepare_country_release_secure('PT', '1.0.0', 'Attempt 1') AS res");
  assert.equal(prepFail.rows[0].res.success, true);
  const failedReleaseId = prepFail.rows[0].res.release_id;

  const markFail = await execAs(
    db,
    CREATOR,
    "SELECT public.idemo_mark_country_release_failed_secure($1, 'Simulated public storage upload timeout') AS res",
    [failedReleaseId]
  );
  assert.equal(markFail.rows[0].res.success, true);

  // Confirm country is STILL STUDIO_DRAFT and anon sees ZERO PT recommendations
  const anonBeforeLive = await execAs(db, ANON, "SELECT code FROM public.countries WHERE code = 'PT'");
  assert.equal(anonBeforeLive.rows.length, 0);
  const anonRecsBeforeLive = await execAs(db, ANON, "SELECT source_id FROM public.recommendations WHERE country_code = 'PT'");
  assert.equal(anonRecsBeforeLive.rows.length, 0);

  // 8b. Safe Retry v1.0.0 -> promote all 30 approved private assets to public CDN URLs -> commit
  const prepOk = await execAs(db, CREATOR, "SELECT public.idemo_prepare_country_release_secure('PT', '1.0.0', 'Portugal Inaugural Launch') AS res");
  assert.equal(prepOk.rows[0].res.success, true);
  const release1Id = prepOk.rows[0].res.release_id;
  assert.equal(prepOk.rows[0].res.media_to_promote.length, 30);

  const promotedMap = {};
  const promotedPaths = [];
  for (const item of prepOk.rows[0].res.media_to_promote) {
    const pubPath = `countries/pt/releases/1.0.0/${item.source_id.toLowerCase()}-hero.webp`;
    promotedPaths.push(pubPath);
    promotedMap[item.source_id] = {
      heroPublicUrl: `https://cdn.example.invalid/storage/v1/object/public/idemo-public-assets/${pubPath}`,
      galleryPublicUrls: [],
    };
  }

  const commit1 = await execAs(
    db,
    CREATOR,
    "SELECT public.idemo_commit_country_release_secure('PT', $1, $2::jsonb, $3::text[], $4, TRUE, NULL) AS res",
    [release1Id, JSON.stringify(promotedMap), promotedPaths, sha256Hex(Buffer.from("PT-1.0.0"))]
  );
  assert.equal(commit1.rows[0].res.success, true, `Commit v1.0.0 failed: ${JSON.stringify(commit1.rows[0].res)}`);
  assert.equal(commit1.rows[0].res.public_launch_status, "LIVE");
  assert.equal(commit1.rows[0].res.recommendations_published, 30);

  // Verify anon NOW sees LIVE Portugal, 30 published recommendations with public CDN URLs, and ACTIVE manifest — and ZERO draft ES or test ZZ countries!
  const anonLiveCountries = await execAs(db, ANON, "SELECT code FROM public.countries ORDER BY code");
  const liveCodes = anonLiveCountries.rows.map((r) => r.code);
  assert.deepEqual(liveCodes, ["HR", "HU", "ME", "PT", "RS"], "anon must see RS/ME/HR/HU + newly live PT, and NEVER ES draft or ZZ test");

  const anonPtRecs = await execAs(db, ANON, "SELECT source_id, image_url FROM public.recommendations WHERE country_code = 'PT'");
  assert.equal(anonPtRecs.rows.length, 30);
  assert.ok(anonPtRecs.rows.every((r) => r.image_url.startsWith("https://cdn.example.invalid/storage/v1/object/public/idemo-public-assets/")));

  const anonManifests = await execAs(db, ANON, "SELECT package_version, status FROM public.destination_manifests WHERE country_code = 'PT'");
  assert.equal(anonManifests.rows.length, 1);
  assert.equal(anonManifests.rows[0].package_version, "1.0.0");
  assert.equal(anonManifests.rows[0].status, "published");
  pass("T08_SERVER_PUBLISH_RETRY_AND_ANON_ISOLATION", "Verified failed-publish cleanup -> safe retry -> Creator v1.0.0 commit -> PT LIVE with 30 public CDN photos; anon sees ONLY live non-test countries (never ES drafts or ZZ)");

  // -------------------------------------------------------------------------
  // T09: Team Access Lifecycle (Invite -> Pending Discovery -> Activation with country_code ->
  //      Multi-Country Membership -> Zero Auto-Publish -> Revocation & Cancellation)
  // -------------------------------------------------------------------------
  const SERVICE = { role: "service_role", uid: null };
  const invitePt = await execAs(
    db,
    SERVICE,
    "SELECT public.idemo_record_country_team_invitation_secure('PT', 'curator.pt@idemo.travel', 'PT Curator', 'curator', $1, $2, 'supabase_auth_admin_invite') AS res",
    [UID_CURATOR_PT, UID_CREATOR]
  );
  assert.equal(invitePt.rows[0].res.success, true, `invitePt failed: ${JSON.stringify(invitePt.rows[0].res)}`);

  // Invite multi-country member to both PT and ES, plus create one invitation to cancel
  const inviteMultiPt = await execAs(
    db,
    SERVICE,
    "SELECT public.idemo_record_country_team_invitation_secure('PT', 'editor.iberia@idemo.travel', 'Iberia Lead', 'editorial_lead', $1, $2, 'supabase_auth_admin_invite') AS res",
    [UID_MULTI_TEAM, UID_CREATOR]
  );
  const inviteMultiEs = await execAs(
    db,
    SERVICE,
    "SELECT public.idemo_record_country_team_invitation_secure('ES', 'editor.iberia@idemo.travel', 'Iberia Lead', 'editorial_lead', $1, $2, 'supabase_auth_admin_invite') AS res",
    [UID_MULTI_TEAM, UID_CREATOR]
  );
  const inviteCancel = await execAs(
    db,
    SERVICE,
    "SELECT public.idemo_record_country_team_invitation_secure('PT', 'temp.invite@idemo.travel', 'Temp Translator', 'translator', NULL, $1, 'supabase_auth_admin_invite') AS res",
    [UID_CREATOR]
  );
  assert.equal(inviteMultiPt.rows[0].res.success, true);
  assert.equal(inviteMultiEs.rows[0].res.success, true);
  assert.equal(inviteCancel.rows[0].res.success, true);

  // Invited user discovers pending invitations & activates PT + ES explicitly
  const multiPending = await execAs(db, MULTI_TEAM, "SELECT public.idemo_list_my_pending_team_invitations_secure() AS res");
  const pendingCodes = multiPending.rows[0].res.pending_country_codes || [];
  assert.equal(pendingCodes.length, 2);

  for (const cc of pendingCodes) {
    const actRes = await execAs(
      db,
      MULTI_TEAM,
      "SELECT public.idemo_activate_country_team_invitation_secure($1) AS res",
      [cc]
    );
    assert.equal(actRes.rows[0].res.success, true, `activate failed: ${JSON.stringify(actRes.rows[0].res)}`);
  }

  // Confirm multi-country member sees ONLY PT and ES, with can_publish_public=FALSE
  const multiScope = (await execAs(db, MULTI_TEAM, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(multiScope.is_creator, false);
  assert.deepEqual(multiScope.allowed_countries.map((c) => c.country_code).sort(), ["ES", "PT"]);
  assert.ok(multiScope.allowed_countries.every((c) => c.can_publish_public === false));

  // Activate curator PT, then revoke them cleanly; cancel temp invitation cleanly
  const actCurator = await execAs(db, CURATOR_PT, "SELECT public.idemo_activate_country_team_invitation_secure('PT') AS res");
  assert.equal(actCurator.rows[0].res.success, true);

  const revokeCurator = await execAs(
    db,
    CREATOR,
    "SELECT public.idemo_revoke_country_team_access_secure('PT', $1, 'End of contract') AS res",
    [UID_CURATOR_PT]
  );
  assert.equal(revokeCurator.rows[0].res.success, true);

  const curatorScopeAfter = (await execAs(db, CURATOR_PT, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(curatorScopeAfter.allowed_countries.length, 0);

  const cancelRes = await execAs(
    db,
    SERVICE,
    "SELECT public.idemo_cancel_country_team_invitation_secure('PT', 'temp.invite@idemo.travel', $1) AS res",
    [UID_CREATOR]
  );
  assert.equal(cancelRes.rows[0].res.success, true);
  pass("T09_TEAM_ACCESS_MULTI_COUNTRY_REVOKE", "Verified invitation discovery, activation with country_code, multi-country isolation (PT+ES), zero auto-publish, cancellation, and immediate revocation");

  // -------------------------------------------------------------------------
  // T10: Post-Launch 31st Recommendation Addition + Controlled Revision on Live Item
  //      + v1.0.1 Publish + Creator Rollback (v1.0.1 -> v1.0.0)
  // -------------------------------------------------------------------------
  // 10a. Add 31st recommendation via patch_draft (non-ROOTS, preserves 5/5 ROOTS)
  const pt31Translations = build7LangTranslations("Portugal Experience 31 — Sintra Estate", "Curated Sintra estate", []);
  pt31Translations.en.location = "Sintra, Portugal";
  pt31Translations.en.bestTimeToVisit = "Morning";
  pt31Translations.en.insiderTip = "Quiet coastal forest path.";
  const pt31 = {
    key: "PT-31",
    serviceAreaId: "sa-pt-lisbon",
    category: "Nature & Scenic",
    mandatoryRoots: false,
    coordinates: { lat: 38.797, lng: -9.39 },
    duration: "2-3 hours",
    recommendedVisitDuration: 120,
    travelOrigin: "Lisbon Centre",
    travelTimeMinutes: 35,
    estimatedCost: "€20",
    preferredTransport: "Train",
    seasonality: "all",
    moodOrbit: { x: 0.72, y: 0.65, energyScore: 0.4, cultureScore: 0.7 },
    media: { imageUrl: "", status: "pending_human_approval" },
    translations: pt31Translations,
  };
  const add31 = await execAs(
    db,
    CREATOR,
    "SELECT public.idemo_apply_country_draft_import_secure('PT', $1::jsonb, 'patch_draft') AS res",
    [JSON.stringify({ format: "IDEMO-country-draft-v1", countryCode: "PT", mode: "draft", recommendations: [pt31] })]
  );
  assert.equal(add31.rows[0].res.success, true, `Add 31st failed: ${JSON.stringify(add31.rows[0].res)}`);

  // Stage & Creator-approve 31st hero photo
  const bytes31 = makeFakeWebPBytes("PT-HERO-31");
  const sha31 = sha256Hex(bytes31);
  const path31 = `countries/pt/pt-31/hero_${sha31.slice(0, 12)}.webp`;
  assert.equal(
    (await execAs(db, CREATOR, `SELECT public.idemo_stage_country_media_asset_secure('PT', 'PT-31', $1, 'hero', $2, $3, $4::jsonb, 0) AS res`, [
      path31,
      bytes31.length,
      sha31,
      JSON.stringify({ licenseType: "CC-BY-4.0", provenanceSource: "Sintra Trust", attributionText: "Sintra Trust Archive" }),
    ])).rows[0].res.success,
    true
  );
  assert.equal(
    (await execAs(db, CREATOR, `SELECT public.idemo_creator_approve_recommendation_media_secure('PT', 'PT-31', $1, $2::jsonb, '[]'::jsonb, FALSE) AS res`, [
      `recommendation-media/${path31}`,
      JSON.stringify({ sha256: sha31, licenseType: "CC-BY-4.0", provenanceSource: "Sintra Trust", attributionText: "Sintra Trust Archive" }),
    ])).rows[0].res.success,
    true
  );

  // 10b. Stage controlled revision on live PT-01 -> live traveler view MUST stay unchanged until publish!
  const stageRev = await execAs(
    db,
    CREATOR,
    "SELECT public.idemo_stage_published_recommendation_revision_secure('PT', 'PT-01', $1::jsonb) AS res",
    [JSON.stringify({ title_en: "Portugal Experience 01 — Updated Title v1.0.1" })]
  );
  assert.equal(stageRev.rows[0].res.success, true);

  const livePt01BeforeV2 = await execAs(db, ANON, "SELECT title_en FROM public.recommendations WHERE source_id = 'PT-01'");
  assert.equal(livePt01BeforeV2.rows[0].title_en, "Portugal Experience 01 (EN)", "Live title must remain unchanged before Creator publishes v1.0.1");

  // 10c. Publish v1.0.1 (includes 31st rec + promoted PT-01 revision)
  const prep2 = await execAs(db, CREATOR, "SELECT public.idemo_prepare_country_release_secure('PT', '1.0.1', 'Add Sintra Estate + refine PT-01') AS res");
  assert.equal(prep2.rows[0].res.success, true);
  const release2Id = prep2.rows[0].res.release_id;

  const promotedMap2 = { ...promotedMap };
  const pubPath31 = "countries/pt/releases/1.0.1/pt-31-hero.webp";
  promotedMap2["PT-31"] = {
    heroPublicUrl: `https://cdn.example.invalid/storage/v1/object/public/idemo-public-assets/${pubPath31}`,
    galleryPublicUrls: [],
  };

  const commit2 = await execAs(
    db,
    CREATOR,
    "SELECT public.idemo_commit_country_release_secure('PT', $1, $2::jsonb, $3::text[], $4, TRUE, NULL) AS res",
    [release2Id, JSON.stringify(promotedMap2), [...promotedPaths, pubPath31], sha256Hex(Buffer.from("PT-1.0.1"))]
  );
  assert.equal(commit2.rows[0].res.success, true);
  assert.equal(commit2.rows[0].res.recommendations_published, 31);

  const livePt01AfterV2 = await execAs(db, ANON, "SELECT title_en FROM public.recommendations WHERE source_id = 'PT-01'");
  assert.equal(livePt01AfterV2.rows[0].title_en, "Portugal Experience 01 — Updated Title v1.0.1");
  const livePtCountV2 = await execAs(db, ANON, "SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'PT'");
  assert.equal(livePtCountV2.rows[0].cnt, 31);

  // 10d. Creator Server-Side Rollback v1.0.1 -> v1.0.0
  const rbRes = await execAs(
    db,
    CREATOR,
    "SELECT public.idemo_rollback_country_release_secure('PT', $1, 'Verify clean rollback to v1.0.0') AS res",
    [release1Id]
  );
  assert.equal(rbRes.rows[0].res.success, true);
  assert.equal(rbRes.rows[0].res.restored_version, "1.0.0");

  const activeManifestAfterRb = await execAs(db, ANON, "SELECT package_version FROM public.destination_manifests WHERE country_code = 'PT' AND status = 'published'");
  assert.equal(activeManifestAfterRb.rows.length, 1);
  assert.equal(activeManifestAfterRb.rows[0].package_version, "1.0.0");
  const livePt01AfterRb = await execAs(db, ANON, "SELECT title_en FROM public.recommendations WHERE source_id = 'PT-01'");
  assert.equal(livePt01AfterRb.rows[0].title_en, "Portugal Experience 01 (EN)");
  pass("T10_31ST_REC_CONTROLLED_REVISION_AND_ROLLBACK", "Added 31st rec + staged live revision without altering v1.0.0, published v1.0.1 (31 recs), and rolled back cleanly to v1.0.0 restoring prior snapshot");

  // -------------------------------------------------------------------------
  // T11: Preservation of RS, ME, HR, HU & Spain's 26 Persisted Drafts
  // -------------------------------------------------------------------------
  const baselineCheck = await db.query(`
    SELECT country_code, COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE is_published = TRUE)::int AS published
    FROM public.recommendations
    WHERE country_code IN ('RS', 'ME', 'HR', 'HU', 'ES')
    GROUP BY country_code
    ORDER BY country_code
  `);
  const mapCounts = Object.fromEntries(baselineCheck.rows.map((r) => [r.country_code, r]));
  assert.equal(mapCounts.ES.total, 26);
  assert.equal(mapCounts.ES.published, 0);
  assert.equal(mapCounts.RS.published, 1);
  assert.equal(mapCounts.ME.published, 1);
  assert.equal(mapCounts.HR.published, 1);
  assert.equal(mapCounts.HU.published, 1);
  pass("T11_LIVE_COUNTRIES_AND_SPAIN_DRAFTS_PRESERVED", "Verified RS, ME, HR, HU live baselines and Spain's 26 persisted drafts remain 100% untouched");

  // -------------------------------------------------------------------------
  // T11B: Creator Continuity — Dormant Successor Nomination, Restrictions,
  //       Replacement & Revocation (Zero Operational Authority While Dormant)
  // -------------------------------------------------------------------------
  // Super Admin cannot nominate a successor
  const saNomRes = (await execAs(db, DELEGATED, "SELECT public.idemo_nominate_designated_successor_secure('successor.alpha@idemo.travel', 'unauthorized') AS res")).rows[0].res;
  assert.equal(saNomRes.success, false);
  assert.equal(saNomRes.error, "FORBIDDEN_CREATOR_ONLY");

  // Creator cannot nominate self
  const selfNomRes = (await execAs(db, CREATOR, "SELECT public.idemo_nominate_designated_successor_secure('creator@idemo.travel', 'self') AS res")).rows[0].res;
  assert.equal(selfNomRes.success, false);
  assert.equal(selfNomRes.error, "SUCCESSOR_MUST_BE_INDEPENDENT_ACCOUNT");

  // Creator cannot nominate account without verified MFA
  const noMfaNomRes = (await execAs(db, CREATOR, "SELECT public.idemo_nominate_designated_successor_secure('successor.nomfa@idemo.travel', 'no mfa') AS res")).rows[0].res;
  assert.equal(noMfaNomRes.success, false);
  assert.equal(noMfaNomRes.error, "SUCCESSOR_MFA_REQUIRED");

  // Creator nominates independent verified + MFA Successor A
  const nomARes = (await execAs(db, CREATOR, "SELECT public.idemo_nominate_designated_successor_secure('successor.alpha@idemo.travel', 'Primary continuity nominee') AS res")).rows[0].res;
  assert.equal(nomARes.success, true);
  assert.equal(nomARes.status, "DORMANT");
  assert.equal(nomARes.operational_privileges_granted, false);

  // Dormant Successor A must have ZERO operational access and CANNOT self-activate
  const succAScope = (await execAs(db, SUCCESSOR_A, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(succAScope.is_creator, false);
  assert.equal(succAScope.is_super_admin, false);
  assert.equal(succAScope.is_designated_successor, true);
  assert.equal(succAScope.allowed_countries.length, 0);

  const succACountryAccess = (await execAs(db, SUCCESSOR_A, "SELECT public.idemo_user_has_country_access('PT') AS ok")).rows[0].ok;
  assert.equal(succACountryAccess, false, "Dormant successor must receive ZERO operational country access");

  const succATransferAttempt = (await execAs(db, SUCCESSOR_A, "SELECT public.idemo_transfer_creator_authority_voluntary_secure('successor.alpha@idemo.travel', 'TRANSFER CREATOR AUTHORITY', 'self') AS res")).rows[0].res;
  assert.equal(succATransferAttempt.success, false);
  assert.equal(succATransferAttempt.error, "FORBIDDEN_CREATOR_ONLY");

  // Creator replaces Successor A with Successor B (only 1 dormant successor exists!)
  const replaceBRes = (await execAs(db, CREATOR, "SELECT public.idemo_nominate_designated_successor_secure('successor.beta@idemo.travel', 'Updated continuity nominee') AS res")).rows[0].res;
  assert.equal(replaceBRes.success, true);
  assert.equal(replaceBRes.replaced_previous, true);
  const dormantCnt = (await db.query("SELECT COUNT(*)::int AS cnt FROM public.creator_designated_successor WHERE status = 'DORMANT'")).rows[0].cnt;
  assert.equal(dormantCnt, 1);

  // Creator revokes Successor B cleanly
  const revokeBRes = (await execAs(db, CREATOR, "SELECT public.idemo_revoke_designated_successor_secure('Periodic continuity review') AS res")).rows[0].res;
  assert.equal(revokeBRes.success, true);
  const dormantAfterRevoke = (await db.query("SELECT COUNT(*)::int AS cnt FROM public.creator_designated_successor WHERE status = 'DORMANT'")).rows[0].cnt;
  assert.equal(dormantAfterRevoke, 0);
  pass("T11B_CREATOR_CONTINUITY_DORMANT_AND_REVOKE", "Verified Creator-only nomination, independent+MFA enforcement, zero operational access for dormant successor, singleton replacement, and revocation");

  // -------------------------------------------------------------------------
  // T11C: Voluntary Creator Transfer (Fresh AAL2 MFA + Atomic Transfer +
  //       Immediate Outgoing Creator Removal + Immutable Ledger Protection)
  // -------------------------------------------------------------------------
  assert.equal(
    (await execAs(db, CREATOR, "SELECT public.idemo_nominate_designated_successor_secure('successor.alpha@idemo.travel', 'Planned handover') AS res")).rows[0].res.success,
    true
  );

  const nowEpoch = Math.floor(Date.now() / 1000);
  const CREATOR_AAL1 = { ...CREATOR, aal: "aal1", amr: [{ method: "password", timestamp: nowEpoch }] };
  const CREATOR_STALE_AAL2 = { ...CREATOR, aal: "aal2", amr: [{ method: "totp", timestamp: nowEpoch - 1200 }] };
  const CREATOR_FRESH_AAL2 = { ...CREATOR, aal: "aal2", amr: [{ method: "totp", timestamp: nowEpoch - 15 }] };

  // Wrong confirmation phrase blocked
  const badPhraseRes = (await execAs(db, CREATOR_FRESH_AAL2, "SELECT public.idemo_transfer_creator_authority_voluntary_secure('successor.alpha@idemo.travel', 'WRONG PHRASE', 'test') AS res")).rows[0].res;
  assert.equal(badPhraseRes.success, false);
  assert.equal(badPhraseRes.error, "CONFIRMATION_PHRASE_REQUIRED");

  // AAL1 (no MFA) blocked
  const aal1Res = (await execAs(db, CREATOR_AAL1, "SELECT public.idemo_transfer_creator_authority_voluntary_secure('successor.alpha@idemo.travel', 'TRANSFER CREATOR AUTHORITY', 'test') AS res")).rows[0].res;
  assert.equal(aal1Res.success, false);
  assert.equal(aal1Res.error, "FRESH_MFA_REQUIRED");

  // Stale AAL2 (>10m) blocked
  const staleMfaRes = (await execAs(db, CREATOR_STALE_AAL2, "SELECT public.idemo_transfer_creator_authority_voluntary_secure('successor.alpha@idemo.travel', 'TRANSFER CREATOR AUTHORITY', 'test') AS res")).rows[0].res;
  assert.equal(staleMfaRes.success, false);
  assert.equal(staleMfaRes.error, "FRESH_MFA_REQUIRED");

  // -------------------------------------------------------------------------
  // T11E: Strict Fresh MFA (NO JWT iat fallback; missing/malformed/stale fails closed)
  // -------------------------------------------------------------------------
  const mfaRejectedActors = [
    // Missing MFA evidence completely (aal2 without amr or iat)
    { label: "missing_amr_and_iat", actor: { ...CREATOR, aal: "aal2" } },
    // Freshly issued JWT (iat = now - 2s) WITHOUT amr MFA evidence -> MUST reject!
    { label: "fresh_iat_without_amr", actor: { ...CREATOR, aal: "aal2", iat: nowEpoch - 2 } },
    // Freshly issued JWT with empty amr array -> MUST reject!
    { label: "fresh_iat_empty_amr", actor: { ...CREATOR, aal: "aal2", iat: nowEpoch - 2, amr: [] } },
    // Freshly issued JWT with password-only amr -> MUST reject!
    { label: "fresh_iat_password_only_amr", actor: { ...CREATOR, aal: "aal2", iat: nowEpoch - 2, amr: [{ method: "password", timestamp: nowEpoch - 2 }] } },
    // Malformed amr timestamp (non-numeric string / null / future beyond skew) -> MUST reject!
    { label: "malformed_amr_string_ts", actor: { ...CREATOR, aal: "aal2", iat: nowEpoch - 2, amr: [{ method: "totp", timestamp: "not-a-number" }] } },
    { label: "malformed_amr_null_ts", actor: { ...CREATOR, aal: "aal2", iat: nowEpoch - 2, amr: [{ method: "totp", timestamp: null }] } },
    { label: "future_amr_ts", actor: { ...CREATOR, aal: "aal2", iat: nowEpoch - 2, amr: [{ method: "totp", timestamp: nowEpoch + 3600 }] } },
    // Stale MFA timestamp (>600s) even with freshly reissued JWT iat -> MUST reject!
    { label: "stale_amr_601s_with_fresh_iat", actor: { ...CREATOR, aal: "aal2", iat: nowEpoch - 1, amr: [{ method: "totp", timestamp: nowEpoch - 601 }] } },
  ];

  for (const { label, actor } of mfaRejectedActors) {
    const res = (await execAs(db, actor, "SELECT public.idemo_transfer_creator_authority_voluntary_secure('successor.alpha@idemo.travel', 'TRANSFER CREATOR AUTHORITY', 'strict mfa test') AS res")).rows[0].res;
    assert.equal(res.success, false, `Expected FRESH_MFA_REQUIRED for case '${label}', got: ${JSON.stringify(res)}`);
    assert.equal(res.error, "FRESH_MFA_REQUIRED", `Unexpected error code for case '${label}': ${JSON.stringify(res)}`);
  }
  pass("T11E_STRICT_FRESH_MFA_NO_IAT_FALLBACK", "Rejected missing MFA evidence, freshly issued JWT without fresh MFA (iat fallback removed), password-only/empty/malformed/future amr, and >600s stale MFA even with fresh iat");

  // Fresh AAL2 + exact phrase + matching email -> ATOMIC TRANSFER
  const transferRes = (await execAs(db, CREATOR_FRESH_AAL2, "SELECT public.idemo_transfer_creator_authority_voluntary_secure('successor.alpha@idemo.travel', 'TRANSFER CREATOR AUTHORITY', 'Planned leadership handover') AS res")).rows[0].res;
  assert.equal(transferRes.success, true, `Voluntary transfer failed: ${JSON.stringify(transferRes)}`);

  // Outgoing Creator immediately loses Creator authority while preserving Super Admin operational access
  const oldCreatorScopeAfter = (await execAs(db, CREATOR, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(oldCreatorScopeAfter.is_creator, false, "Outgoing Creator must immediately lose Creator authority");
  assert.equal(oldCreatorScopeAfter.is_super_admin, true, "Outgoing Creator's operational Super Admin access remains preserved");
  const oldCreatorBlocked = (await execAs(db, CREATOR, "SELECT public.idemo_nominate_designated_successor_secure('successor.beta@idemo.travel', 'unauthorized') AS res")).rows[0].res;
  assert.equal(oldCreatorBlocked.error, "FORBIDDEN_CREATOR_ONLY");

  // Incoming Creator immediately holds sole ACTIVE Creator authority and full Studio country access
  const newCreatorScopeAfter = (await execAs(db, SUCCESSOR_A, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(newCreatorScopeAfter.is_creator, true);
  assert.ok(newCreatorScopeAfter.allowed_countries.length >= 5, "New Creator must immediately access all countries");
  const activeCreatorsCount = (await db.query("SELECT COUNT(*)::int AS cnt FROM public.creator_authority_registry WHERE status = 'ACTIVE'")).rows[0].cnt;
  assert.equal(activeCreatorsCount, 1);

  // Confirm immutable ledger prevents row deletion
  let deleteBlocked = false;
  try {
    await db.exec("DELETE FROM public.creator_authority_registry");
  } catch (err) {
    deleteBlocked = /CREATOR_LEDGER_IMMUTABLE/i.test(String(err.message || err));
  }
  assert.equal(deleteBlocked, true, "Creator authority ledger must block row deletions");
  pass("T11C_VOLUNTARY_TRANSFER_FRESH_MFA_AND_ATOMICITY", "Blocked AAL1/stale MFA/wrong phrase, executed atomic fresh-AAL2 voluntary transfer, removed outgoing Creator authority immediately, preserved operational access, and verified immutable ledger");

  // -------------------------------------------------------------------------
  // T11D: Emergency Custodian Succession Safeguards (Never Self-Activatable,
  //       Never Triggered by Inactivity Alone, Two Independent Custodians)
  // -------------------------------------------------------------------------
  // New active Creator (Successor A) nominates Successor B as dormant successor
  assert.equal(
    (await execAs(db, SUCCESSOR_A, "SELECT public.idemo_nominate_designated_successor_secure('successor.beta@idemo.travel', 'Emergency continuity') AS res")).rows[0].res.success,
    true
  );

  // Neither Dormant Successor B nor Delegated Super Admin can invoke emergency recovery function
  for (const blockedActor of [SUCCESSOR_B, DELEGATED]) {
    let denied = false;
    try {
      await execAs(
        db,
        blockedActor,
        "SELECT idemo_internal.execute_emergency_creator_succession('CASE-001', 'Custodian One', 'Custodian Two', 'Detailed legal verification evidence.', $1)",
        [UID_SUCCESSOR_B]
      );
    } catch (err) {
      denied = /permission denied/i.test(String(err.message || err));
    }
    assert.equal(denied, true, `Actor ${blockedActor.email} must NEVER be able to call execute_emergency_creator_succession`);
  }

  // Privileged recovery rejects duplicate custodian, thin/inactivity-only evidence, and wrong successor UUID
  const dupCustRes = (await execAs(db, SERVICE, "SELECT idemo_internal.execute_emergency_creator_succession('IDEMO-EMERG-01', 'Alice Legal', 'alice legal', 'Notarized legal verification dossier #1001.', $1) AS res", [UID_SUCCESSOR_B])).rows[0].res;
  assert.equal(dupCustRes.error, "INDEPENDENT_CUSTODIANS_REQUIRED");

  const thinEvRes = (await execAs(db, SERVICE, "SELECT idemo_internal.execute_emergency_creator_succession('IDEMO-EMERG-01', 'Alice Legal', 'Bob Notary', 'Inactive 30d', $1) AS res", [UID_SUCCESSOR_B])).rows[0].res;
  assert.equal(thinEvRes.error, "VERIFICATION_EVIDENCE_REQUIRED");

  const wrongUuidRes = (await execAs(db, SERVICE, "SELECT idemo_internal.execute_emergency_creator_succession('IDEMO-EMERG-01', 'Alice Legal', 'Bob Notary', 'Notarized legal verification dossier #1001.', $1) AS res", [UID_DELEGATED_ADMIN])).rows[0].res;
  assert.equal(wrongUuidRes.error, "SUCCESSOR_MISMATCH_OR_NONE_DORMANT");

  // Valid documented two-custodian emergency succession succeeds atomically
  const emergRes = (await execAs(db, SERVICE, "SELECT idemo_internal.execute_emergency_creator_succession('IDEMO-EMERG-2027-01', 'Elena Kovac (Legal Custodian)', 'Marko Petrovic (Notary Custodian)', 'Independent dual-custodian verification completed with notarized documentation and live identity check.', $1) AS res", [UID_SUCCESSOR_B])).rows[0].res;
  assert.equal(emergRes.success, true, `Emergency succession failed: ${JSON.stringify(emergRes)}`);

  const succAScopeAfterEmerg = (await execAs(db, SUCCESSOR_A, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(succAScopeAfterEmerg.is_creator, false, "Previous Creator must lose authority immediately on emergency succession");
  const succBScopeAfterEmerg = (await execAs(db, SUCCESSOR_B, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(succBScopeAfterEmerg.is_creator, true, "Verified dormant successor must become sole active Creator");
  const activeCreatorsAfterEmerg = (await db.query("SELECT COUNT(*)::int AS cnt FROM public.creator_authority_registry WHERE status = 'ACTIVE'")).rows[0].cnt;
  assert.equal(activeCreatorsAfterEmerg, 1);

  const auditActions = (await db.query("SELECT action FROM public.audit_logs WHERE action LIKE 'CREATOR_%' ORDER BY created_at")).rows.map((r) => r.action);
  for (const reqAction of [
    "CREATOR_AUTHORITY_INITIALIZED",
    "CREATOR_SUCCESSOR_NOMINATED",
    "CREATOR_SUCCESSOR_REPLACED",
    "CREATOR_SUCCESSOR_REVOKED",
    "CREATOR_AUTHORITY_VOLUNTARY_TRANSFER",
    "CREATOR_AUTHORITY_EMERGENCY_SUCCESSION",
  ]) {
    assert.ok(auditActions.includes(reqAction), `Missing permanent audit_logs entry: ${reqAction}`);
  }
  pass("T11D_EMERGENCY_CUSTODIAN_SUCCESSION_SAFEGUARDS", "Blocked successor/Super Admin self-activation, rejected duplicate custodians/inactivity-only evidence/wrong UUID, verified atomic two-custodian emergency transfer & complete permanent audit trail");

  // -------------------------------------------------------------------------
  // T12: Static & Source Guardrails Verification (Zero Serbia Fallbacks, 7 Languages, No window.alert, Team & Access Continuity)
  // -------------------------------------------------------------------------
  const appSrc = fs.readFileSync(path.join(ROOT, "src/App.tsx"), "utf8");
  const countriesSrc = fs.readFileSync(path.join(ROOT, "src/config/countries.ts"), "utf8");
  const welcomeSrc = fs.readFileSync(path.join(ROOT, "src/config/countryWelcomeContent.ts"), "utf8");
  const selectorSrc = fs.readFileSync(path.join(ROOT, "src/components/CountrySelectorScreen.tsx"), "utf8");
  const recModalSrc = fs.readFileSync(path.join(ROOT, "src/components/studio/RecommendationEditorModal.tsx"), "utf8");
  const pubsSrc = fs.readFileSync(path.join(ROOT, "src/components/studio/StudioPublications.tsx"), "utf8");
  const teamSrc = fs.readFileSync(path.join(ROOT, "src/components/studio/StudioTeamAccessSection.tsx"), "utf8");
  const bulkSrc = fs.readFileSync(path.join(ROOT, "src/lib/bulkCountryMediaImport.ts"), "utf8");
  const edgeSrc = fs.readFileSync(path.join(ROOT, "supabase/functions/editorial_workflow_engine/index.ts"), "utf8");

  assert.ok(countriesSrc.includes("bootstrapLiveCountriesFromSupabase") && countriesSrc.includes("subscribeDynamicCountryRegistry"));
  assert.ok(appSrc.includes("bootstrapLiveCountriesFromSupabase") && appSrc.includes("const activeCountryProducers") && appSrc.includes(": []"));
  assert.ok(welcomeSrc.includes("line1: `BECAUSE THE BEST OF ${upper}`") && welcomeSrc.includes("line2: 'SHOULD BE EASY TO FIND'"));
  assert.ok(selectorSrc.includes("subscribeDynamicCountryRegistry") && selectorSrc.includes("isTestCountry"));
  assert.ok(recModalSrc.includes("{ code: 'hu', name: 'Hungarian (Magyar)' }"));
  assert.ok(!/\balert\s*\(/.test(pubsSrc) && !/\balert\s*\(/.test(teamSrc), "StudioPublications and StudioTeamAccessSection must not use window.alert()");
  assert.ok(pubsSrc.includes("publishCountryReleaseViaEdgeFunction") && pubsSrc.includes("rollbackCountryReleaseViaEdgeFunction"));
  assert.ok(teamSrc.includes("creator-continuity-section") && teamSrc.includes("transferCreatorAuthorityVoluntaryViaSupabase") && teamSrc.includes("verifyFreshMfaChallengeViaSupabase"));
  assert.ok(bulkSrc.includes("idemo_stage_country_media_asset_secure") && bulkSrc.includes("idemo_creator_approve_recommendation_media_secure"));
  assert.ok(edgeSrc.includes("/country-releases/publish") && edgeSrc.includes("/country-releases/rollback") && edgeSrc.includes("idemo_mark_country_release_failed_secure"));
  assert.ok(!fs.existsSync(path.join(ROOT, "supabase/migrations/20261226060000_package_2a3_bulk_media_import_approval.sql")), "Duplicate 060000 migration must remain deleted");
  pass("T12_FRONTEND_ISOLATION_AND_CONTRACT_GUARDS", "Verified dynamic country bootstrap, zero Serbia fallbacks, 7-language editor (incl. HU), Team & Access Creator Continuity UI, unified media RPCs, Creator Edge Function routes, and deletion of duplicate 060000");

  // -------------------------------------------------------------------------
  // T13: Non-Destructive Rollback SQL Verification
  // -------------------------------------------------------------------------
  await db.exec(SQL_ROLLBACK);
  const esAfterRollback = await db.query("SELECT COUNT(*)::int AS cnt FROM public.recommendations WHERE country_code = 'ES'");
  assert.equal(esAfterRollback.rows[0].cnt, 26);
  const mediaAfterRollback = await db.query("SELECT COUNT(*)::int AS cnt FROM public.recommendation_media_assets WHERE country_code = 'PT'");
  assert.equal(mediaAfterRollback.rows[0].cnt, 31, "Rollback must preserve existing recommendation_media_assets rows");
  const manifestsAfterRollback = await db.query("SELECT COUNT(*)::int AS cnt FROM public.destination_manifests WHERE country_code = 'PT'");
  assert.equal(manifestsAfterRollback.rows[0].cnt, 2, "Rollback must preserve non-empty destination_manifests audit rows (v1.0.0 + v1.0.1)");
  const creatorRegAfterRollback = await db.query("SELECT COUNT(*)::int AS cnt FROM public.creator_authority_registry");
  assert.equal(creatorRegAfterRollback.rows[0].cnt, 3, "Rollback must preserve non-empty creator_authority_registry audit rows");
  const successorRegAfterRollback = await db.query("SELECT COUNT(*)::int AS cnt FROM public.creator_designated_successor");
  assert.equal(successorRegAfterRollback.rows[0].cnt, 4, "Rollback must preserve non-empty creator_designated_successor audit rows");
  pass("T13_NON_DESTRUCTIVE_SQL_ROLLBACK", "Executed ROLLBACK_20261226070000.sql cleanly; preserved RS/ME/HR/HU, Spain 26 drafts, recommendation_media_assets, destination_manifests, and Creator continuity audit ledgers");

  // -------------------------------------------------------------------------
  // T13B: Post-Rollback Storage & Country Policy/Privilege Baseline Parity
  //       (Strictly BEFORE reapplication)
  // -------------------------------------------------------------------------
  const afterRollbackStoragePolicies = (await db.query(`
    SELECT policyname, cmd, roles::text[] AS roles, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
    ORDER BY policyname
  `)).rows;
  assert.deepEqual(
    afterRollbackStoragePolicies,
    baselineSnapshot.storagePolicies,
    `storage.objects policies after rollback must match pre-070000 baseline exactly; got ${JSON.stringify(afterRollbackStoragePolicies)}`
  );

  const afterRollbackCountryPolicies = (await db.query(`
    SELECT policyname, cmd, roles::text[] AS roles, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'countries'
    ORDER BY policyname
  `)).rows;
  assert.deepEqual(
    afterRollbackCountryPolicies,
    baselineSnapshot.countryPolicies,
    `public.countries policies after rollback must match pre-070000 baseline exactly; got ${JSON.stringify(afterRollbackCountryPolicies)}`
  );

  const afterRollbackCountryGrants = (await db.query(`
    SELECT grantee, privilege_type
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name = 'countries'
      AND grantee IN ('anon', 'authenticated', 'service_role')
    ORDER BY grantee, privilege_type
  `)).rows;
  assert.deepEqual(
    afterRollbackCountryGrants,
    baselineSnapshot.countryGrants,
    "public.countries privileges after rollback must match pre-070000 baseline exactly"
  );

  const afterRollbackUuidEs = (await db.query("SELECT idemo_internal.country_audit_resource_uuid('ES') AS u")).rows[0].u;
  assert.equal(
    afterRollbackUuidEs,
    baselineSnapshot.auditUuidEs,
    "Rollback must preserve 20261226040000 idemo_internal.country_audit_resource_uuid(TEXT) untouched"
  );
  pass("T13B_ROLLBACK_POLICY_AND_PRIVILEGE_PARITY", "Verified storage.objects policies, public.countries policies & privileges, and 040000 country_audit_resource_uuid match exact pre-070000 baseline immediately after rollback");

  // -------------------------------------------------------------------------
  // T13C: Restored Studio Functions & Operational Access/Isolation Immediately
  //       After Rollback (Strictly BEFORE reapplication, NO older migration rerun)
  // -------------------------------------------------------------------------
  // 1. idemo_get_my_studio_country_scope() works immediately for Super Admin, scoped operator, and revoked operator
  const rbSuperScope = (await execAs(db, DELEGATED, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(rbSuperScope.authenticated, true);
  assert.equal(rbSuperScope.is_super_admin, true);
  assert.ok(rbSuperScope.allowed_countries.length >= 6, "Super Admin must retain access to all countries after rollback");

  const rbMultiScope = (await execAs(db, MULTI_TEAM, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(rbMultiScope.authenticated, true);
  assert.equal(rbMultiScope.is_super_admin, false);
  assert.deepEqual(rbMultiScope.allowed_countries.map((c) => c.country_code).sort(), ["ES", "PT"], "Country-scoped operator isolation must remain intact after rollback");

  const rbRevokedScope = (await execAs(db, CURATOR_PT, "SELECT public.idemo_get_my_studio_country_scope() AS res")).rows[0].res;
  assert.equal(rbRevokedScope.authenticated, true);
  assert.equal(rbRevokedScope.allowed_countries.length, 0, "Revoked operator must remain blocked after rollback");

  // 2. idemo_get_country_readiness_summary_secure() works immediately for Super Admin & scoped operator, blocks unauthorized/revoked
  const rbEsReadiness = (await execAs(db, DELEGATED, "SELECT public.idemo_get_country_readiness_summary_secure('ES') AS res")).rows[0].res;
  assert.equal(rbEsReadiness.success, true, `Restored readiness summary failed for ES: ${JSON.stringify(rbEsReadiness)}`);
  assert.equal(rbEsReadiness.country_code, "ES");
  assert.equal(rbEsReadiness.recommendations_total, 26);

  const rbPtReadinessScoped = (await execAs(db, MULTI_TEAM, "SELECT public.idemo_get_country_readiness_summary_secure('PT') AS res")).rows[0].res;
  assert.equal(rbPtReadinessScoped.success, true);
  assert.equal(rbPtReadinessScoped.country_code, "PT");

  const rbRsReadinessDenied = (await execAs(db, MULTI_TEAM, "SELECT public.idemo_get_country_readiness_summary_secure('RS') AS res")).rows[0].res;
  assert.equal(rbRsReadinessDenied.success, false);
  assert.equal(rbRsReadinessDenied.error, "FORBIDDEN");

  const rbCuratorReadinessDenied = (await execAs(db, CURATOR_PT, "SELECT public.idemo_get_country_readiness_summary_secure('PT') AS res")).rows[0].res;
  assert.equal(rbCuratorReadinessDenied.success, false);
  assert.equal(rbCuratorReadinessDenied.error, "FORBIDDEN");

  // 3. Anon remains strictly blocked from both restored Studio RPCs AND isolated to LIVE non-test countries only
  for (const fnCall of [
    "SELECT public.idemo_get_my_studio_country_scope()",
    "SELECT public.idemo_get_country_readiness_summary_secure('ES')",
  ]) {
    let anonDenied = false;
    try {
      await execAs(db, ANON, fnCall);
    } catch (err) {
      anonDenied = /permission denied/i.test(String(err.message || err));
    }
    assert.equal(anonDenied, true, `anon must remain blocked from ${fnCall} after rollback`);
  }

  const rbAnonCountries = (await execAs(db, ANON, "SELECT code FROM public.countries ORDER BY code")).rows.map((r) => r.code);
  assert.deepEqual(rbAnonCountries, ["HR", "HU", "ME", "PT", "RS"], "anon country isolation must exclude ES draft and ZZ test country after rollback");

  // 4. Existing 20261226040000 UUID hotfix RPC continues working cleanly after rollback
  const rbHotfixSetup = (await execAs(
    db,
    DELEGATED,
    "SELECT public.idemo_upsert_country_draft_setup_secure($1::jsonb, '[]'::jsonb) AS res",
    [JSON.stringify({ code: "ES", name_en: "Spain", name_local: "España", currency_code: "EUR", default_locale: "es", phone_prefix: "+34" })]
  )).rows[0].res;
  assert.equal(rbHotfixSetup.success, true, `040000 hotfix RPC must remain functional after rollback: ${JSON.stringify(rbHotfixSetup)}`);
  pass("T13C_ROLLBACK_STUDIO_FUNCTIONS_AND_OPERATIONAL_ISOLATION", "Executed restored idemo_get_my_studio_country_scope(), idemo_get_country_readiness_summary_secure(), and 040000 hotfix RPC immediately after rollback (before reapplication); verified Super Admin access, scoped country isolation, revoked user block, and anon LIVE-only isolation");

  // -------------------------------------------------------------------------
  // T13D: Retained Creator Succession Audit History Protection After Rollback
  //       (Strictly BEFORE reapplication)
  // -------------------------------------------------------------------------
  for (const tbl of ["public.creator_authority_registry", "public.creator_designated_successor"]) {
    // Direct privileged DELETE and UPDATE must be blocked by retained immutability triggers
    let directDeleteBlocked = false;
    try {
      await db.exec(`DELETE FROM ${tbl}`);
    } catch (err) {
      directDeleteBlocked = /CREATOR_LEDGER_IMMUTABLE/i.test(String(err.message || err));
    }
    assert.equal(directDeleteBlocked, true, `Direct DELETE on retained ${tbl} must be blocked after rollback`);

    let directUpdateBlocked = false;
    try {
      await db.exec(`UPDATE ${tbl} SET ended_reason = 'tampered'`);
    } catch (err) {
      directUpdateBlocked = /CREATOR_LEDGER_IMMUTABLE/i.test(String(err.message || err));
    }
    assert.equal(directUpdateBlocked, true, `Direct UPDATE on retained ${tbl} must be blocked after rollback`);

    // service_role DELETE & UPDATE blocked, while read-only SELECT succeeds
    for (const stmt of [`DELETE FROM ${tbl}`, `UPDATE ${tbl} SET ended_reason = 'tampered'`]) {
      let srvWriteBlocked = false;
      try {
        await execAs(db, SERVICE, stmt);
      } catch (err) {
        srvWriteBlocked = /permission denied|CREATOR_LEDGER_IMMUTABLE/i.test(String(err.message || err));
      }
      assert.equal(srvWriteBlocked, true, `service_role write (${stmt}) must be blocked after rollback`);
    }
    const srvCount = (await execAs(db, SERVICE, `SELECT COUNT(*)::int AS cnt FROM ${tbl}`)).rows[0].cnt;
    assert.ok(srvCount >= 3, `service_role read-only audit inspection must see retained rows in ${tbl}`);

    // authenticated & anon have zero SELECT/UPDATE/DELETE access
    for (const blockedRole of [DELEGATED, ANON]) {
      let roleReadBlocked = false;
      try {
        await execAs(db, blockedRole, `SELECT * FROM ${tbl}`);
      } catch (err) {
        roleReadBlocked = /permission denied/i.test(String(err.message || err));
      }
      assert.equal(roleReadBlocked, true, `${blockedRole.role} must have zero access to retained ${tbl}`);
    }
  }

  // Retained destination_manifests also blocks unauthorized writes while preserving rows
  let dmWriteBlocked = false;
  try {
    await execAs(db, SERVICE, "DELETE FROM public.destination_manifests");
  } catch (err) {
    dmWriteBlocked = /permission denied/i.test(String(err.message || err));
  }
  assert.equal(dmWriteBlocked, true, "service_role must not delete retained destination_manifests rows after rollback");
  pass("T13D_ROLLBACK_RETAINED_AUDIT_HISTORY_PROTECTION", "Verified retained creator_authority_registry, creator_designated_successor, and destination_manifests remain strictly protected against unauthorized modification/deletion by postgres, service_role, authenticated, and anon after rollback");

  // Re-apply 070000 cleanly to verify idempotency & resumed continuity operation after rollback
  await db.exec(SQL_FINAL);
  const reapplyUuidEs = (await db.query("SELECT idemo_internal.country_audit_resource_uuid('ES') AS u")).rows[0].u;
  assert.equal(reapplyUuidEs, baselineSnapshot.auditUuidEs, "Reapplied 070000 must keep 040000 UUID helper intact");
  const postReapplyNom = (await execAs(
    db,
    SUCCESSOR_B,
    "SELECT public.idemo_nominate_designated_successor_secure('creator@idemo.travel', 'Post-reapply continuity check') AS res"
  )).rows[0].res;
  assert.equal(postReapplyNom.success, true, `Creator continuity must resume cleanly after 070000 reapplication: ${JSON.stringify(postReapplyNom)}`);
  let postReapplyDeleteBlocked = false;
  try {
    await db.exec("DELETE FROM public.creator_authority_registry");
  } catch (err) {
    postReapplyDeleteBlocked = /CREATOR_LEDGER_IMMUTABLE/i.test(String(err.message || err));
  }
  assert.equal(postReapplyDeleteBlocked, true, "Delete protection must remain active after reapplication");
  pass("T14_REAPPLY_IDEMPOTENCY", "Re-applied 20261226070000 cleanly after rollback (100% idempotent), preserved 040000 UUID helper, unlocked authorized Creator continuity operations, and maintained ledger delete immutability");

  await db.close();

  const summaryPath = path.join(ROOT, "docs/recovery/2a3_final_automated_onboarding_checkpoint/e2e_verification_results.json");
  fs.writeFileSync(
    summaryPath,
    JSON.stringify({ executedAt: new Date().toISOString(), totalPassed: results.length, totalFailed: 0, results }, null, 2)
  );
  console.log(`\nALL ${results.length} ISOLATED E2E ACCEPTANCE CHECKS PASSED. Saved evidence to ${summaryPath}`);
}

run().catch((err) => {
  console.error("E2E SUITE FAILED:", err);
  process.exit(1);
});
