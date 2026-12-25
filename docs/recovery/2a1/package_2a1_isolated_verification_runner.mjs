import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import * as esbuild from 'esbuild';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_DIR = path.resolve(SCRIPT_DIR, '../../..');

const FORWARD_SQL = fs.readFileSync(path.join(SCRIPT_DIR, 'package_2a1a_forward.sql'), 'utf8');
const ROLLBACK_2A_SQL = fs.readFileSync(path.join(SCRIPT_DIR, 'package_2a1a_rollback_emergency.sql'), 'utf8');
const ROLLBACK_2B_SQL = fs.readFileSync(path.join(SCRIPT_DIR, 'package_2a1a_rollback_synthetic_baseline.sql'), 'utf8');

const results = [];
function record(id, name, status, details) {
  results.push({ id, name, status, details });
  console.log(`[${status}] ${id} — ${name}: ${details}`);
}

const SYNTHETIC_BASELINE_SQL = `
-- Roles matching Supabase PostgreSQL 17+ topology
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE authenticator NOLOGIN;
ALTER ROLE authenticator SET pgrst.db_schemas = 'public, storage';

GRANT USAGE ON SCHEMA public TO PUBLIC, anon, authenticated, service_role;

-- Minimal auth schema matching Supabase PostgREST GUC semantics
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION auth.jwt() RETURNS JSONB
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;

CREATE FUNCTION auth.uid() RETURNS UUID
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(auth.jwt() ->> 'sub', '')::uuid;
$$;

GRANT EXECUTE ON FUNCTION auth.jwt() TO PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC, anon, authenticated, service_role;

-- ============================================================================
-- 12 TARGET TABLES + 4 PROTECTED TABLES + partner_profile_content
-- ============================================================================
CREATE TABLE public.countries (
  code VARCHAR(2) PRIMARY KEY,
  name TEXT NOT NULL,
  public_launch_status TEXT NOT NULL DEFAULT 'DRAFT',
  private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  allow_franchise_direct_publish BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE public.studio_country_access (
  id UUID PRIMARY KEY,
  auth_user_id UUID NOT NULL,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  can_publish BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.editorial_pillars (
  code TEXT PRIMARY KEY,
  sort_order INT NOT NULL DEFAULT 100,
  translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.editorial_collections (
  id TEXT PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  slug TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.editorial_collection_pillars (
  collection_id TEXT NOT NULL REFERENCES public.editorial_collections(id) ON DELETE CASCADE,
  pillar_code TEXT NOT NULL REFERENCES public.editorial_pillars(code) ON DELETE RESTRICT,
  PRIMARY KEY (collection_id, pillar_code)
);

CREATE TABLE public.partners (
  id UUID PRIMARY KEY,
  public_code TEXT NOT NULL,
  name TEXT NOT NULL,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  status TEXT NOT NULL DEFAULT 'active',
  can_publish_privileges BOOLEAN NOT NULL DEFAULT FALSE,
  can_publish_private_escapes BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE public.partner_profile_content (
  partner_id UUID PRIMARY KEY REFERENCES public.partners(id),
  review_status TEXT NOT NULL DEFAULT 'pending_review',
  reviewed_by UUID NULL,
  reviewed_at TIMESTAMPTZ NULL,
  review_note TEXT NULL,
  intro_draft TEXT NULL,
  intro_published TEXT NULL
);

CREATE TABLE public.inquiries (
  id UUID PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  status TEXT NOT NULL DEFAULT 'new'
);

CREATE TABLE public.partner_proposals (
  id UUID PRIMARY KEY,
  inquiry_id UUID NOT NULL REFERENCES public.inquiries(id),
  partner_id UUID NOT NULL REFERENCES public.partners(id),
  status TEXT NOT NULL DEFAULT 'awaiting_visitor'
);

CREATE TABLE public.recommendations (
  id TEXT PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  title TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE public.service_areas (
  id TEXT PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  name TEXT NOT NULL
);

CREATE TABLE public.made_in_serbia_producers (
  id UUID PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  maker_name TEXT NOT NULL
);

CREATE TABLE public.studio_onboarding_requests (
  id UUID PRIMARY KEY,
  country_code VARCHAR(2) NOT NULL REFERENCES public.countries(code),
  status TEXT NOT NULL DEFAULT 'pending'
);

-- 4 Protected tables (NONE for anon/authenticated, ALL for service_role)
CREATE TABLE public.partner_privileges (id UUID PRIMARY KEY, partner_id UUID NOT NULL);
CREATE TABLE public.personal_requests (id UUID PRIMARY KEY, country_code VARCHAR(2) NOT NULL);
CREATE TABLE public.private_escape_offers (id UUID PRIMARY KEY, partner_id UUID NOT NULL, status TEXT NOT NULL);
CREATE TABLE public.studio_onboarding_rate_limits (id UUID PRIMARY KEY, bucket TEXT NOT NULL);

-- Enable RLS on all 16 tables + partner_profile_content
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collection_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.made_in_serbia_producers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_country_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_onboarding_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_privileges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_escape_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_onboarding_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_profile_content ENABLE ROW LEVEL SECURITY;

-- Exact Section A table grants across 12 target tables & 4 protected tables
REVOKE ALL ON TABLE
  public.countries, public.editorial_collection_pillars, public.editorial_collections,
  public.editorial_pillars, public.inquiries, public.made_in_serbia_producers,
  public.partner_proposals, public.partners, public.recommendations,
  public.service_areas, public.studio_country_access, public.studio_onboarding_requests,
  public.partner_privileges, public.personal_requests,
  public.private_escape_offers, public.studio_onboarding_rate_limits
FROM PUBLIC, anon, authenticated, service_role;

-- 12 target tables: baseline Dxtm for anon & authenticated
GRANT TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE
  public.countries, public.editorial_collection_pillars, public.editorial_collections,
  public.editorial_pillars, public.inquiries, public.made_in_serbia_producers,
  public.partner_proposals, public.partners, public.recommendations,
  public.service_areas, public.studio_country_access, public.studio_onboarding_requests
TO anon, authenticated;

-- Legitimate baseline table grants matching Section A exactly
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.countries TO service_role;

GRANT SELECT ON public.editorial_collection_pillars TO anon;
GRANT ALL ON public.editorial_collection_pillars TO authenticated, service_role;

GRANT SELECT ON public.editorial_collections TO anon;
GRANT ALL ON public.editorial_collections TO authenticated, service_role;

GRANT SELECT ON public.editorial_pillars TO anon;
GRANT ALL ON public.editorial_pillars TO authenticated, service_role;

GRANT SELECT ON public.inquiries TO authenticated;
GRANT TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.inquiries TO service_role;

GRANT ALL ON public.made_in_serbia_producers TO service_role;

GRANT INSERT, SELECT, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.partner_proposals TO service_role;

GRANT SELECT, UPDATE ON public.partners TO authenticated;
GRANT SELECT, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.partners TO service_role;

GRANT SELECT ON public.recommendations TO anon, authenticated, service_role;
GRANT TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.recommendations TO service_role;

GRANT SELECT ON public.service_areas TO anon, authenticated;
GRANT TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.service_areas TO service_role;

GRANT ALL ON public.studio_country_access TO service_role;
GRANT ALL ON public.studio_onboarding_requests TO service_role;

-- 4 Protected tables: ALL for service_role only (zero anon/authenticated)
GRANT ALL ON public.partner_privileges, public.personal_requests,
             public.private_escape_offers, public.studio_onboarding_rate_limits
TO service_role;
GRANT ALL ON public.partner_profile_content TO service_role;

-- Exact 3 explicit service_role column ACLs (pg_attribute.attacl)
GRANT UPDATE (private_escapes_enabled) ON public.countries TO service_role;
GRANT UPDATE (can_publish_privileges, can_publish_private_escapes) ON public.partners TO service_role;

-- ============================================================================
-- FUNCTIONS (EXACT SIGNATURES, BEHAVIOUR & BASELINE raw_proacl)
-- ============================================================================
CREATE FUNCTION public.idemo_touch_editorial_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_editorial_pillars_updated_at
  BEFORE UPDATE ON public.editorial_pillars
  FOR EACH ROW EXECUTE FUNCTION public.idemo_touch_editorial_updated_at();

CREATE TRIGGER trg_editorial_collections_updated_at
  BEFORE UPDATE ON public.editorial_collections
  FOR EACH ROW EXECUTE FUNCTION public.idemo_touch_editorial_updated_at();

CREATE FUNCTION public.idemo_is_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'super_admin';
$$;

CREATE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT public.idemo_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.studio_country_access sca
      WHERE sca.auth_user_id = auth.uid()
        AND sca.country_code = UPPER(BTRIM(p_country_code))
        AND sca.is_active = TRUE
    );
$$;

CREATE FUNCTION public.idemo_user_can_publish_country(p_country_code TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT public.idemo_is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.studio_country_access sca
      WHERE sca.auth_user_id = auth.uid()
        AND sca.country_code = UPPER(BTRIM(p_country_code))
        AND sca.is_active = TRUE
        AND sca.can_publish = TRUE
    );
$$;

CREATE FUNCTION public.idemo_get_my_studio_country_scope()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE
  v_is_super BOOLEAN := public.idemo_is_super_admin();
  v_countries JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object(
      'authenticated', FALSE,
      'is_super_admin', FALSE,
      'allowed_countries', '[]'::jsonb
    );
  END IF;

  IF v_is_super THEN
    SELECT COALESCE(
      jsonb_agg(jsonb_build_object('country_code', c.code, 'assigned_role', 'super_admin') ORDER BY c.code),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.countries c;
  ELSE
    SELECT COALESCE(
      jsonb_agg(jsonb_build_object('country_code', c.code) ORDER BY c.code),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.studio_country_access sca
    JOIN public.countries c ON c.code = sca.country_code
    WHERE sca.auth_user_id = auth.uid()
      AND sca.is_active = TRUE;
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_super_admin', v_is_super,
    'allowed_countries', v_countries
  );
END;
$$;

-- Exact C2 raw_proacl on the 4 core helpers: {=X/postgres,postgres=X/postgres,authenticated=X/postgres}
GRANT EXECUTE ON FUNCTION public.idemo_is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_user_has_country_access(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_publish_country(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO authenticated;

CREATE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT public.idemo_is_super_admin()
    OR (
      COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
        'editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager'
      )
      AND public.idemo_user_has_country_access(p_country_code)
    );
$$;

REVOKE ALL ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) TO anon, authenticated, service_role;

CREATE FUNCTION public.idemo_user_can_manage_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT public.idemo_is_super_admin()
    OR (
      COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
        'editorial_lead', 'curator', 'release_manager'
      )
      AND public.idemo_user_can_publish_country(p_country_code)
    );
$$;

REVOKE ALL ON FUNCTION public.idemo_user_can_manage_country_editorial(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_manage_country_editorial(TEXT) TO authenticated, service_role;

-- Inner moderation RPC (service_role / postgres only)
CREATE FUNCTION public.review_partner_profile_secure(
  p_partner_id  UUID,
  p_reviewer_id UUID,
  p_action      TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.partner_profile_content
  SET review_status = CASE WHEN p_action = 'approve' THEN 'approved' ELSE p_action END,
      reviewed_by   = p_reviewer_id,
      reviewed_at   = NOW(),
      review_note   = p_review_note
  WHERE partner_id = p_partner_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'Partner profile not found');
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'partner_id', p_partner_id,
    'reviewed_by', p_reviewer_id,
    'action', p_action
  );
END;
$$;

REVOKE ALL ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) TO service_role;

-- Original vulnerable admin wrapper (baseline reproducing Priority Finding)
CREATE FUNCTION public.admin_review_partner_profile_secure(
  p_partner_id    UUID,
  p_action        TEXT,
  p_review_note   TEXT DEFAULT NULL,
  p_reviewer_name TEXT DEFAULT 'Studio Operator'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_reviewer_id UUID := '00000000-0000-0000-0000-000000000001'::uuid;
  v_res JSONB;
BEGIN
  v_res := public.review_partner_profile_secure(p_partner_id, v_reviewer_id, p_action, p_review_note);
  RETURN v_res;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT)
  TO PUBLIC, anon, authenticated, service_role;

-- ============================================================================
-- EXACT 13 BASELINE POLICIES ON 5 POLICY TABLES + VISITOR POLICIES ON RECS/AREAS
-- ============================================================================
CREATE POLICY "Public read live countries" ON public.countries
  FOR SELECT TO public
  USING (((public_launch_status)::text = 'LIVE'::text) OR public.idemo_user_has_country_access((code)::text));

CREATE POLICY "Super admin manages countries" ON public.countries
  FOR ALL TO public
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

CREATE POLICY "Operators read own country access" ON public.studio_country_access
  FOR SELECT TO public
  USING ((auth.uid() = auth_user_id) OR public.idemo_is_super_admin());

CREATE POLICY "Super admin manages studio country access" ON public.studio_country_access
  FOR ALL TO public
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

CREATE POLICY "Public read active editorial pillars" ON public.editorial_pillars
  FOR SELECT TO anon, authenticated
  USING (
    is_active = TRUE
    OR public.idemo_is_super_admin()
    OR (
      COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
        'editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager'
      )
      AND EXISTS (
        SELECT 1 FROM public.studio_country_access sca
        WHERE sca.auth_user_id = auth.uid() AND sca.is_active = TRUE
      )
    )
  );

CREATE POLICY "Super admin manages editorial pillars" ON public.editorial_pillars
  FOR ALL TO authenticated
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

CREATE POLICY "Service role manages editorial pillars" ON public.editorial_pillars
  FOR ALL TO service_role USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "Public read published or country-scoped studio preview collections" ON public.editorial_collections
  FOR SELECT TO anon, authenticated
  USING (is_published = TRUE OR public.idemo_user_can_preview_country_editorial(country_code));

CREATE POLICY "Authorized country editorial manages collections" ON public.editorial_collections
  FOR ALL TO authenticated
  USING (public.idemo_user_can_manage_country_editorial(country_code))
  WITH CHECK (public.idemo_user_can_manage_country_editorial(country_code));

CREATE POLICY "Service role manages editorial collections" ON public.editorial_collections
  FOR ALL TO service_role USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "Public read published or country-scoped studio preview collection pillars" ON public.editorial_collection_pillars
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.editorial_collections ec
      WHERE ec.id = collection_id
        AND (ec.is_published = TRUE OR public.idemo_user_can_preview_country_editorial(ec.country_code))
    )
  );

CREATE POLICY "Authorized country editorial manages collection pillars" ON public.editorial_collection_pillars
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.editorial_collections ec
      WHERE ec.id = collection_id
        AND public.idemo_user_can_manage_country_editorial(ec.country_code)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.editorial_collections ec
      WHERE ec.id = collection_id
        AND public.idemo_user_can_manage_country_editorial(ec.country_code)
    )
  );

CREATE POLICY "Service role manages editorial collection pillars" ON public.editorial_collection_pillars
  FOR ALL TO service_role USING (TRUE) WITH CHECK (TRUE);

-- Visitor read policies on recommendations & service_areas
CREATE POLICY "Public read published recommendations" ON public.recommendations
  FOR SELECT TO anon, authenticated USING (is_published = TRUE);

CREATE POLICY "Public read service areas" ON public.service_areas
  FOR SELECT TO anon, authenticated USING (TRUE);

-- Representative synthetic seed data across RS/ME/HR/HU + DRAFT SI
INSERT INTO public.countries (code, name, public_launch_status, private_escapes_enabled, allow_franchise_direct_publish) VALUES
  ('RS', 'Serbia', 'LIVE', TRUE, TRUE),
  ('ME', 'Montenegro', 'LIVE', FALSE, FALSE),
  ('HR', 'Croatia', 'LIVE', FALSE, FALSE),
  ('HU', 'Hungary', 'LIVE', FALSE, FALSE),
  ('SI', 'Slovenia', 'DRAFT', FALSE, FALSE);

INSERT INTO public.recommendations (id, country_code, title, is_published) VALUES
  ('REC-RS-1', 'RS', 'Belgrade Heritage', TRUE),
  ('REC-RS-DRAFT', 'RS', 'Unpublished RS Spot', FALSE),
  ('REC-ME-1', 'ME', 'Kotor Bay', TRUE),
  ('REC-HR-1', 'HR', 'Rovinj Coast', TRUE),
  ('REC-HU-1', 'HU', 'Tokaj Cellars', TRUE);

INSERT INTO public.service_areas (id, country_code, name) VALUES
  ('SA-RS', 'RS', 'Belgrade'),
  ('SA-ME', 'ME', 'Boka'),
  ('SA-HR', 'HR', 'Istria'),
  ('SA-HU', 'HU', 'Budapest');

INSERT INTO public.editorial_pillars (code, sort_order, is_active) VALUES
  ('roots', 10, TRUE),
  ('hidden_pillar', 99, FALSE);

INSERT INTO public.editorial_collections (id, country_code, slug, is_published) VALUES
  ('EC-RS-PUB', 'RS', 'rs-pub', TRUE),
  ('EC-RS-DRAFT', 'RS', 'rs-draft', FALSE),
  ('EC-HU-PUB', 'HU', 'hu-pub', TRUE),
  ('EC-HU-DRAFT', 'HU', 'hu-draft', FALSE);

INSERT INTO public.editorial_collection_pillars (collection_id, pillar_code) VALUES
  ('EC-RS-PUB', 'roots'),
  ('EC-RS-DRAFT', 'roots'),
  ('EC-HU-PUB', 'roots'),
  ('EC-HU-DRAFT', 'hidden_pillar');

INSERT INTO public.partners (id, public_code, name, country_code, status) VALUES
  ('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'IDM-RS-01', 'Belgrade Concierge', 'RS', 'active'),
  ('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', 'IDM-HU-01', 'Budapest Concierge', 'HU', 'active');

INSERT INTO public.partner_profile_content (partner_id, review_status, intro_draft) VALUES
  ('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'pending_review', 'RS Intro Draft'),
  ('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', 'pending_review', 'HU Intro Draft');

INSERT INTO public.inquiries (id, country_code, status) VALUES
  ('ccccccc1-cccc-cccc-cccc-ccccccccccc1', 'RS', 'offered');

INSERT INTO public.partner_proposals (id, inquiry_id, partner_id, status) VALUES
  ('ddddddd1-dddd-dddd-dddd-ddddddddddd1', 'ccccccc1-cccc-cccc-cccc-ccccccccccc1', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'awaiting_visitor');

INSERT INTO public.private_escape_offers (id, partner_id, status) VALUES
  ('eeeeeee1-eeee-eeee-eeee-eeeeeeeeeee1', 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'published');

INSERT INTO public.studio_country_access (id, auth_user_id, country_code, can_publish, is_active) VALUES
  ('fffffff1-ffff-ffff-ffff-fffffffffff1', '22222222-2222-2222-2222-222222222222', 'HU', TRUE, TRUE),
  ('fffffff2-ffff-ffff-ffff-fffffffffff2', '33333333-3333-3333-3333-333333333333', 'RS', TRUE, FALSE);
`;

async function asRole(db, role, claimsObj, fn) {
  await db.exec('BEGIN');
  try {
    const claimsJson = claimsObj ? JSON.stringify(claimsObj) : '';
    await db.query(`SELECT set_config('request.jwt.claims', $1, true)`, [claimsJson]);
    await db.exec(`SET LOCAL ROLE ${role}`);
    const out = await fn();
    await db.exec('COMMIT');
    return out;
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }
}

async function expectError(promiseFn, codeOrRegex) {
  let caught = null;
  try {
    await promiseFn();
  } catch (err) {
    caught = err;
  }
  assert.ok(caught, `Expected error matching ${codeOrRegex}, but call succeeded`);
  if (typeof codeOrRegex === 'string') {
    assert.equal(caught.code, codeOrRegex, `Expected SQLSTATE ${codeOrRegex}, got ${caught.code}: ${caught.message}`);
  } else {
    assert.match(caught.message, codeOrRegex);
  }
  return caught;
}

async function captureAclSnapshot(db) {
  const tables = await db.query(`
    SELECT c.relname AS name,
           COALESCE(
             json_agg(
               json_build_object('grantee', a.grantee::regrole::text, 'grantor', a.grantor::regrole::text, 'priv', a.privilege_type, 'opt', a.is_grantable)
               ORDER BY a.grantee::regrole::text, a.privilege_type
             ) FILTER (WHERE a.privilege_type IS NOT NULL),
             '[]'::json
           )::text AS acl
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a ON TRUE
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    GROUP BY c.relname
    ORDER BY c.relname
  `);
  const funcs = await db.query(`
    SELECT p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS sig,
           COALESCE(
             json_agg(
               json_build_object('grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END, 'grantor', a.grantor::regrole::text, 'priv', a.privilege_type, 'opt', a.is_grantable)
               ORDER BY CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE a.grantee::regrole::text END, a.privilege_type
             ) FILTER (WHERE a.privilege_type IS NOT NULL),
             '[]'::json
           )::text AS acl
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    LEFT JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a ON TRUE
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'admin_review_partner_profile_secure', 'review_partner_profile_secure',
        'idemo_is_super_admin', 'idemo_user_has_country_access',
        'idemo_user_can_publish_country', 'idemo_get_my_studio_country_scope',
        'idemo_user_can_preview_country_editorial', 'idemo_touch_editorial_updated_at'
      )
    GROUP BY 1
    ORDER BY 1
  `);
  const attacls = await db.query(`
    SELECT c.relname || '.' || att.attname AS col, att.attacl::text AS acl
    FROM pg_attribute att
    JOIN pg_class c ON c.oid = att.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND att.attnum > 0 AND NOT att.attisdropped AND att.attacl IS NOT NULL
    ORDER BY 1
  `);
  const policies = await db.query(`
    SELECT tablename, policyname, cmd, roles::text AS roles
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('countries','studio_country_access','editorial_pillars','editorial_collections','editorial_collection_pillars')
    ORDER BY tablename, policyname
  `);
  return {
    tables: tables.rows,
    funcs: funcs.rows,
    attacls: attacls.rows,
    policies: policies.rows,
  };
}

async function runDatabaseRehearsal() {
  console.log('\n=== PART A: ISOLATED POSTGRESQL (PGlite PG19 / PG17+) REHEARSAL ===');
  const db = new PGlite();
  try {
    const ver = await db.query(`SELECT version(), current_setting('server_version_num')::int AS ver_num`);
    console.log(`Engine: ${ver.rows[0].version} (ver_num=${ver.rows[0].ver_num})`);

    await db.exec(SYNTHETIC_BASELINE_SQL);
    const baselineSnap = await captureAclSnapshot(db);
    assert.equal(baselineSnap.policies.length, 13, 'Baseline must have 13 policies across 5 tables');
    assert.equal(baselineSnap.attacls.length, 3, 'Baseline must have 3 explicit column ACLs');
    record('T0', 'Synthetic PG17+ Baseline Parity', 'PASS', '16 RLS tables, 13 policies (incl. 63-byte truncated names), 3 attacls, exact raw_proacl seeded');

    // T1: Reproduce pre-fix vulnerabilities before forward SQL
    const preAnonMod = await asRole(db, 'anon', null, () =>
      db.query(`SELECT public.admin_review_partner_profile_secure('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'approve', 'anon-exploit') AS res`)
    );
    assert.equal(preAnonMod.rows[0].res.success, true);
    assert.equal(preAnonMod.rows[0].res.reviewed_by, '00000000-0000-0000-0000-000000000001');
    // Reset partner_profile_content back to pending_review before forward SQL
    await db.exec(`UPDATE public.partner_profile_content SET review_status='pending_review', reviewed_by=NULL, review_note=NULL`);
    // Also prove anon previously had MAINTAIN (REINDEX TABLE) on recommendations
    const preMaint = await db.query(`SELECT has_table_privilege('anon', 'public.recommendations', 'MAINTAIN') AS m`);
    assert.equal(preMaint.rows[0].m, true);
    await asRole(db, 'anon', null, () => db.exec(`REINDEX TABLE public.recommendations`));
    record('T1', 'Baseline Vulnerability Reproduction', 'PASS', 'Confirmed pre-fix anon moderation (dummy UUID) and anon REINDEX TABLE (MAINTAIN) both succeeded');

    // T2: Execute package_2a1a_forward.sql verbatim + verify Section 6.5 matches all 7 distinct OIDs
    await db.exec(FORWARD_SQL);
    const matched7 = await db.query(`
      SELECT p.oid::int AS oid, n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS sig
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE p.oid = ANY (ARRAY[
        to_regprocedure('public.admin_review_partner_profile_secure(uuid,text,text,text)'),
        to_regprocedure('public.idemo_is_super_admin()'),
        to_regprocedure('public.idemo_user_has_country_access(text)'),
        to_regprocedure('public.idemo_user_can_publish_country(text)'),
        to_regprocedure('public.idemo_get_my_studio_country_scope()'),
        to_regprocedure('public.idemo_user_can_preview_country_editorial(text)'),
        to_regprocedure('idemo_internal.can_read_inactive_editorial_pillars()')
      ]::oid[])
      ORDER BY p.oid
    `);
    assert.equal(matched7.rows.length, 7, `Section 6.5 must match 7 distinct OIDs, got ${matched7.rows.length}`);
    assert.equal(new Set(matched7.rows.map(r => r.oid)).size, 7, 'All 7 matched OIDs must be distinct');
    // Negative test (rolled back): prove Section 6.5 catches an anon leak on a parameterized function
    await db.exec('BEGIN');
    await db.exec(`GRANT EXECUTE ON FUNCTION public.idemo_user_has_country_access(text) TO anon`);
    const leakCheck = await db.query(`
      SELECT COUNT(DISTINCT p.oid) FILTER (
        WHERE has_function_privilege('anon', p.oid, 'EXECUTE')
           OR EXISTS (
             SELECT 1 FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
             WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'
           )
      )::int AS bad_count
      FROM pg_proc p
      WHERE p.oid = ANY (ARRAY[
        to_regprocedure('public.admin_review_partner_profile_secure(uuid,text,text,text)'),
        to_regprocedure('public.idemo_is_super_admin()'),
        to_regprocedure('public.idemo_user_has_country_access(text)'),
        to_regprocedure('public.idemo_user_can_publish_country(text)'),
        to_regprocedure('public.idemo_get_my_studio_country_scope()'),
        to_regprocedure('public.idemo_user_can_preview_country_editorial(text)'),
        to_regprocedure('idemo_internal.can_read_inactive_editorial_pillars()')
      ]::oid[])
    `);
    await db.exec('ROLLBACK');
    assert.equal(leakCheck.rows[0].bad_count, 1, 'Section 6.5 predicate must detect anon EXECUTE leak on parameterized function');
    const oidSummary = matched7.rows.map(r => `${r.oid}:${r.sig}`).join('; ');
    record('T2', 'Forward SQL Execution (package_2a1a_forward.sql)', 'PASS', `Preflight 0A–0H, Steps 1–5, Post-Flight 6.1–6.7, COMMIT succeeded; Section 6.5 verified 7 distinct OIDs [${oidSummary}] + negative leak check PASS`);

    // T3: Anonymous Access Restrictions
    await expectError(
      () => asRole(db, 'anon', null, () => db.query(`SELECT public.admin_review_partner_profile_secure('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'approve', 'blocked')`)),
      '42501'
    );
    for (const callSql of [
      `SELECT public.idemo_is_super_admin()`,
      `SELECT public.idemo_user_has_country_access('RS')`,
      `SELECT public.idemo_user_can_publish_country('RS')`,
      `SELECT public.idemo_get_my_studio_country_scope()`,
      `SELECT public.idemo_user_can_preview_country_editorial('RS')`,
      `SELECT idemo_internal.can_read_inactive_editorial_pillars()`,
    ]) {
      await expectError(() => asRole(db, 'anon', null, () => db.query(callSql)), '42501');
    }
    // Dxtm denials: TRUNCATE, MAINTAIN (REINDEX TABLE + has_table_privilege), TRIGGER, REFERENCES
    await expectError(() => asRole(db, 'anon', null, () => db.exec(`TRUNCATE public.recommendations`)), '42501');
    await expectError(() => asRole(db, 'anon', null, () => db.exec(`REINDEX TABLE public.recommendations`)), '42501');
    await expectError(() => asRole(db, 'authenticated', { sub: '99999999-9999-9999-9999-999999999999' }, () => db.exec(`REINDEX TABLE public.recommendations`)), '42501');
    const postMaint = await db.query(`SELECT has_table_privilege('anon', 'public.recommendations', 'MAINTAIN') AS am, has_table_privilege('authenticated', 'public.recommendations', 'MAINTAIN') AS um`);
    assert.equal(postMaint.rows[0].am, false);
    assert.equal(postMaint.rows[0].um, false);
    await expectError(() => asRole(db, 'anon', null, () => db.exec(`CREATE TRIGGER bad_trg BEFORE UPDATE ON public.recommendations FOR EACH ROW EXECUTE FUNCTION public.idemo_touch_editorial_updated_at()`)), '42501');
    await expectError(() => asRole(db, 'anon', null, () => db.exec(`SELECT * FROM public.countries`)), '42501');
    await expectError(() => asRole(db, 'anon', null, () => db.exec(`SELECT * FROM public.studio_country_access`)), '42501');
    record('T3', 'Anonymous Access Restrictions & Dxtm/MAINTAIN Containment', 'PASS', 'anon blocked from moderation, all 6 helpers, idemo_internal, TRUNCATE/REINDEX(MAINTAIN)/TRIGGER, countries & studio_country_access');

    // T4: Legitimate Visitor Access Continuity (anon & plain authenticated)
    const anonRecs = await asRole(db, 'anon', null, () => db.query(`SELECT country_code FROM public.recommendations ORDER BY country_code`));
    assert.deepEqual(anonRecs.rows.map(r => r.country_code), ['HR', 'HU', 'ME', 'RS']);
    const anonPillars = await asRole(db, 'anon', null, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(anonPillars.rows.map(r => r.code), ['roots']);
    const anonCols = await asRole(db, 'anon', null, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(anonCols.rows.map(r => r.id), ['EC-HU-PUB', 'EC-RS-PUB']);
    const anonColPillars = await asRole(db, 'anon', null, () => db.query(`SELECT collection_id FROM public.editorial_collection_pillars ORDER BY collection_id`));
    assert.deepEqual(anonColPillars.rows.map(r => r.collection_id), ['EC-HU-PUB', 'EC-RS-PUB']);
    const visitorAuthCols = await asRole(db, 'authenticated', { sub: '99999999-9999-9999-9999-999999999999', app_metadata: {} }, () =>
      db.query(`SELECT id FROM public.editorial_collections ORDER BY id`)
    );
    assert.deepEqual(visitorAuthCols.rows.map(r => r.id), ['EC-HU-PUB', 'EC-RS-PUB']);
    record('T4', 'Legitimate Visitor Access Continuity (anon & authenticated)', 'PASS', 'All 4 LIVE countries recs/areas + active pillars + published collections/join rows readable with zero permission errors');

    // T5: Super-Admin Operations & Partner Moderation Accountability
    const superClaims = { sub: '11111111-1111-1111-1111-111111111111', app_metadata: { role: 'super_admin' } };
    const superPillars = await asRole(db, 'authenticated', superClaims, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(superPillars.rows.map(r => r.code), ['hidden_pillar', 'roots']);
    const superCols = await asRole(db, 'authenticated', superClaims, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(superCols.rows.map(r => r.id), ['EC-HU-DRAFT', 'EC-HU-PUB', 'EC-RS-DRAFT', 'EC-RS-PUB']);
    const superMod = await asRole(db, 'authenticated', superClaims, () =>
      db.query(`SELECT public.admin_review_partner_profile_secure('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'approve', 'verified-super') AS res`)
    );
    assert.equal(superMod.rows[0].res.success, true);
    assert.equal(superMod.rows[0].res.reviewed_by, '11111111-1111-1111-1111-111111111111');
    const ppcRow = await db.query(`SELECT review_status, reviewed_by::text FROM public.partner_profile_content WHERE partner_id = 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1'`);
    assert.equal(ppcRow.rows[0].review_status, 'approved');
    assert.equal(ppcRow.rows[0].reviewed_by, '11111111-1111-1111-1111-111111111111');
    // Verify trigger idemo_touch_editorial_updated_at still fires on super_admin update
    await asRole(db, 'authenticated', superClaims, () => db.exec(`UPDATE public.editorial_pillars SET sort_order = 11 WHERE code = 'roots'`));
    record('T5', 'Super-Admin Operations & Moderation Accountability', 'PASS', 'super_admin sees all drafts/inactive pillars, trigger fires cleanly, moderation records real auth.uid()');

    // T6: Moderation Negative & NULL Fail-Closed Checks
    const huLeadClaims = { sub: '22222222-2222-2222-2222-222222222222', app_metadata: { role: 'editorial_lead' } };
    await expectError(
      () => asRole(db, 'authenticated', huLeadClaims, () => db.query(`SELECT public.admin_review_partner_profile_secure('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', 'approve', 'unauth')`)),
      '42501'
    );
    // NULL auth.uid() even with super_admin role claim must fail closed
    await expectError(
      () => asRole(db, 'authenticated', { app_metadata: { role: 'super_admin' } }, () => db.query(`SELECT public.admin_review_partner_profile_secure('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', 'approve', 'null-uid')`)),
      '42501'
    );
    // Direct call to inner review_partner_profile_secure by authenticated must fail closed
    await expectError(
      () => asRole(db, 'authenticated', superClaims, () => db.query(`SELECT public.review_partner_profile_secure('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', '11111111-1111-1111-1111-111111111111', 'approve', 'direct-inner')`)),
      '42501'
    );
    // Simulate NULL return from idemo_is_super_admin() inside a rolled-back transaction to prove IS NOT TRUE + COALESCE fail-closed
    await db.exec('BEGIN');
    await db.exec(`CREATE OR REPLACE FUNCTION public.idemo_is_super_admin() RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT NULL::boolean; $$`);
    await db.query(`SELECT set_config('request.jwt.claims', $1, true)`, [JSON.stringify(superClaims)]);
    await db.exec('SET LOCAL ROLE authenticated');
    let nullModBlocked = false;
    try {
      await db.query(`SELECT public.admin_review_partner_profile_secure('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', 'approve', 'null-super')`);
    } catch (e) {
      if (e.code === '42501') nullModBlocked = true;
    }
    await db.exec('ROLLBACK');
    assert.equal(nullModBlocked, true, 'NULL idemo_is_super_admin() MUST fail closed');
    record('T6', 'Moderation Negative & NULL Fail-Closed Checks', 'PASS', 'Blocked non-super_admin, NULL auth.uid(), NULL idemo_is_super_admin(), and direct authenticated inner RPC');

    // T7: Editorial Access & Country Isolation
    // HU editorial_lead sees active + inactive pillars (via idemo_internal helper WITHOUT direct SELECT on studio_country_access!)
    await expectError(() => asRole(db, 'authenticated', huLeadClaims, () => db.query(`SELECT * FROM public.studio_country_access`)), '42501');
    const huPillars = await asRole(db, 'authenticated', huLeadClaims, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(huPillars.rows.map(r => r.code), ['hidden_pillar', 'roots']);
    // HU editorial_lead sees HU draft + all published, NOT RS draft
    const huCols = await asRole(db, 'authenticated', huLeadClaims, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(huCols.rows.map(r => r.id), ['EC-HU-DRAFT', 'EC-HU-PUB', 'EC-RS-PUB']);
    const huColPillars = await asRole(db, 'authenticated', huLeadClaims, () => db.query(`SELECT collection_id FROM public.editorial_collection_pillars ORDER BY collection_id`));
    assert.deepEqual(huColPillars.rows.map(r => r.collection_id), ['EC-HU-DRAFT', 'EC-HU-PUB', 'EC-RS-PUB']);
    // Revoked RS operator sees ONLY active pillars & published collections
    const revokedClaims = { sub: '33333333-3333-3333-3333-333333333333', app_metadata: { role: 'editorial_lead' } };
    const revPillars = await asRole(db, 'authenticated', revokedClaims, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(revPillars.rows.map(r => r.code), ['roots']);
    const revCols = await asRole(db, 'authenticated', revokedClaims, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(revCols.rows.map(r => r.id), ['EC-HU-PUB', 'EC-RS-PUB']);
    record('T7', 'Editorial Access & Country Isolation', 'PASS', 'HU lead reads inactive pillars via idemo_internal & HU drafts only (RS draft hidden); revoked operator restricted to public');

    // T8: Partner Portal, 4-Stage Handshake & Private Escapes Continuity
    await asRole(db, 'service_role', null, async () => {
      const pe = await db.query(`SELECT count(*)::int AS c FROM public.private_escape_offers`);
      assert.equal(pe.rows[0].c, 1);
      const props = await db.query(`SELECT count(*)::int AS c FROM public.partner_proposals`);
      assert.equal(props.rows[0].c, 1);
      await db.exec(`UPDATE public.countries SET private_escapes_enabled = TRUE WHERE code = 'RS'`);
      await db.exec(`UPDATE public.partners SET can_publish_privileges = TRUE, can_publish_private_escapes = TRUE WHERE id = 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1'`);
    });
    // Confirm 4 protected tables stay inaccessible to anon & authenticated
    for (const tbl of ['partner_privileges', 'personal_requests', 'private_escape_offers', 'studio_onboarding_rate_limits']) {
      await expectError(() => asRole(db, 'anon', null, () => db.query(`SELECT * FROM public.${tbl}`)), '42501');
      await expectError(() => asRole(db, 'authenticated', superClaims, () => db.query(`SELECT * FROM public.${tbl}`)), '42501');
    }
    record('T8', 'Partner Portal, 4-Stage Handshake & Private Escapes Continuity', 'PASS', 'service_role ops & all 3 explicit column UPDATE grants work; 4 protected tables stay strictly isolated');

    // T9: Safe Production Emergency Rollback (Script 2A) — Security Stays Hardened & Editorial Continuity Across All 4 Roles
    await db.exec(ROLLBACK_2A_SQL);
    // Verify anon moderation STILL blocked & Dxtm STILL revoked after Script 2A
    await expectError(
      () => asRole(db, 'anon', null, () => db.query(`SELECT public.admin_review_partner_profile_secure('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', 'approve', 'post-2a')`)),
      '42501'
    );
    await expectError(() => asRole(db, 'anon', null, () => db.exec(`REINDEX TABLE public.recommendations`)), '42501');
    const post2aMaint = await db.query(`SELECT has_table_privilege('anon', 'public.recommendations', 'MAINTAIN') AS m`);
    assert.equal(post2aMaint.rows[0].m, false);

    // Role 1: Anonymous visitor (anon)
    const post2aAnonPillars = await asRole(db, 'anon', null, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(post2aAnonPillars.rows.map(r => r.code), ['roots']);
    const post2aAnonCols = await asRole(db, 'anon', null, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(post2aAnonCols.rows.map(r => r.id), ['EC-HU-PUB', 'EC-RS-PUB']);

    // Role 2: Authenticated ordinary user (no studio role)
    const ordinaryClaims = { sub: '99999999-9999-9999-9999-999999999999', app_metadata: {} };
    const post2aOrdPillars = await asRole(db, 'authenticated', ordinaryClaims, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(post2aOrdPillars.rows.map(r => r.code), ['roots']);
    const post2aOrdCols = await asRole(db, 'authenticated', ordinaryClaims, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(post2aOrdCols.rows.map(r => r.id), ['EC-HU-PUB', 'EC-RS-PUB']);

    // Role 3: Authorised editorial operator (HU editorial_lead with active studio_country_access)
    await expectError(() => asRole(db, 'authenticated', huLeadClaims, () => db.query(`SELECT * FROM public.studio_country_access`)), '42501');
    const post2aOpPillars = await asRole(db, 'authenticated', huLeadClaims, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(post2aOpPillars.rows.map(r => r.code), ['hidden_pillar', 'roots']);
    const post2aOpCols = await asRole(db, 'authenticated', huLeadClaims, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(post2aOpCols.rows.map(r => r.id), ['EC-HU-DRAFT', 'EC-HU-PUB', 'EC-RS-PUB']);

    // Role 4: Super admin
    const post2aSuperPillars = await asRole(db, 'authenticated', superClaims, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(post2aSuperPillars.rows.map(r => r.code), ['hidden_pillar', 'roots']);
    const post2aSuperCols = await asRole(db, 'authenticated', superClaims, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(post2aSuperCols.rows.map(r => r.id), ['EC-HU-DRAFT', 'EC-HU-PUB', 'EC-RS-DRAFT', 'EC-RS-PUB']);

    // Revoked editorial operator (is_active = FALSE) — zero inactive/draft leak
    const post2aRevPillars = await asRole(db, 'authenticated', revokedClaims, () => db.query(`SELECT code FROM public.editorial_pillars ORDER BY code`));
    assert.deepEqual(post2aRevPillars.rows.map(r => r.code), ['roots']);
    const post2aRevCols = await asRole(db, 'authenticated', revokedClaims, () => db.query(`SELECT id FROM public.editorial_collections ORDER BY id`));
    assert.deepEqual(post2aRevCols.rows.map(r => r.id), ['EC-HU-PUB', 'EC-RS-PUB']);

    // Re-apply forward SQL cleanly after Script 2A!
    await db.exec(FORWARD_SQL);
    record('T9', 'Safe Production Emergency Rollback (Script 2A) & Editorial Continuity', 'PASS', 'Restored 13 policies & dropped idemo_internal RESTRICT while keeping moderation hardened & Dxtm revoked; editorial_pillars & editorial_collections SELECT verified across anon, ordinary user, HU operator (country-scoped), super_admin & revoked operator with zero 42501/leaks; clean forward re-apply succeeded');

    // T10: Foreign-object guard on Script 2A rollback (negative test under ROLLBACK)
    await db.exec('BEGIN');
    await db.exec(`CREATE FUNCTION idemo_internal.foreign_test() RETURNS INT LANGUAGE sql AS $$ SELECT 1; $$`);
    await expectError(() => db.exec(ROLLBACK_2A_SQL.replace(/BEGIN;|COMMIT;/g, '')), /unexpected objects found in idemo_internal/);
    await db.exec('ROLLBACK');
    record('T10', 'Rollback Foreign-Object Guard (No CASCADE)', 'PASS', 'Preflight aborted safely when an unexpected object existed in idemo_internal');

    // T11: Full Synthetic Exact-Baseline Rollback (Script 2B) + Exact ACL Parity + Round-Trip
    await db.exec(ROLLBACK_2B_SQL);
    const post2bSnap = await captureAclSnapshot(db);
    assert.deepEqual(post2bSnap.tables, baselineSnap.tables, 'Table relacl exact parity mismatch after Script 2B');
    assert.deepEqual(post2bSnap.funcs, baselineSnap.funcs, 'Function proacl exact parity mismatch after Script 2B');
    assert.deepEqual(post2bSnap.attacls, baselineSnap.attacls, 'Column attacl exact parity mismatch after Script 2B');
    assert.deepEqual(post2bSnap.policies, baselineSnap.policies, 'Policy set exact parity mismatch after Script 2B');
    const schemaCheck = await db.query(`SELECT 1 FROM pg_namespace WHERE nspname = 'idemo_internal'`);
    assert.equal(schemaCheck.rows.length, 0);
    // Final forward re-application round-trip
    await db.exec(FORWARD_SQL);
    record('T11', 'Full Synthetic Exact-Baseline Rollback (Script 2B) & Round-Trip', 'PASS', '100% aclexplode/attacl/policy/schema parity verified vs T0 baseline; clean forward re-apply succeeded');
  } finally {
    await db.close();
  }
}

async function runEdgeFunctionContainmentRehearsal() {
  console.log('\n=== PART B: ISOLATED PACKAGE 2A.1b (partner_resolution) CONTAINMENT REHEARSAL ===');
  const tmpDir = '/tmp/idemo_2a1b_rehearsal';
  fs.mkdirSync(tmpDir, { recursive: true });

  const originalSrc = fs.readFileSync(path.join(WORKSPACE_DIR, 'supabase/functions/partner_resolution/index.ts'), 'utf8');
  let patched = originalSrc;

  // Apply exact Package 2A.1b containment edits to disposable copy ONLY
  const replacements = [
    [
      `function hasAllowedStudioRole(user: any): boolean {\n  const rawRoles = user.app_metadata?.role || user.role || "";`,
      `function hasAllowedStudioRole(user: any): boolean {\n  const rawRoles = user.app_metadata?.role || "";`,
    ],
    [
      `async function resolveAdminCountryScope(supabase: any, user: any): Promise<AdminCountryScope> {\n  const rawRoles = user.app_metadata?.role || user.role || "";`,
      `async function resolveAdminCountryScope(supabase: any, user: any): Promise<AdminCountryScope> {\n  const rawRoles = user.app_metadata?.role || "";`,
    ],
    [
      `function isCountryWithinAdminScope(admin: AdminCountryScope, targetCountryCode: string | null | undefined): boolean {\n  if (admin.isSuperAdmin || !admin.countryScope) return true;`,
      `function isCountryWithinAdminScope(admin: AdminCountryScope, targetCountryCode: string | null | undefined): boolean {\n  if (admin.isSuperAdmin) return true;\n  if (!admin.countryScope) return false;`,
    ],
    [
      `  if (admin.isSuperAdmin || !admin.countryScope) {\n    return { allowed: true, partnerCountry: null };\n  }`,
      `  if (admin.isSuperAdmin) {\n    return { allowed: true, partnerCountry: null };\n  }\n  if (!admin.countryScope) {\n    return { allowed: false, partnerCountry: null };\n  }`,
    ],
    [
      `      const adminScope1 = await resolveAdminCountryScope(supabase, user);\n      const scopeCheck1 = await assertPartnerWithinAdminScope(supabase, adminScope1, String(partner_id));\n      if (!scopeCheck1.allowed) {\n        return jsonResponse({ success: false, error: "COUNTRY_SCOPE_FORBIDDEN", message: "Partner belongs to a country outside your assigned Studio scope." }, 403);\n      }`,
      `      const adminScope1 = await resolveAdminCountryScope(supabase, user);\n      if (!adminScope1.isSuperAdmin) {\n        return jsonResponse({\n          success: false,\n          error: "FORBIDDEN",\n          message: "Insufficient permissions. Verified Super Admin authority is required for partner profile moderation.",\n        }, 403);\n      }`,
    ],
    [
      `      const adminScopeMonitor = await resolveAdminCountryScope(supabase, user);\n      if (rawPartnerId) {`,
      `      const adminScopeMonitor = await resolveAdminCountryScope(supabase, user);\n      if (!adminScopeMonitor.isSuperAdmin && !adminScopeMonitor.countryScope) {\n        return jsonResponse({\n          success: false,\n          error: "COUNTRY_SCOPE_FORBIDDEN",\n          message: "No active country scope assigned for inquiry monitor access.",\n        }, 403);\n      }\n      if (rawPartnerId) {`,
    ],
    [
      `      const adminScopeQueue = await resolveAdminCountryScope(supabase, user);\n      const requestedQueueCountry =`,
      `      const adminScopeQueue = await resolveAdminCountryScope(supabase, user);\n      if (!adminScopeQueue.isSuperAdmin && !adminScopeQueue.countryScope) {\n        return jsonResponse({\n          success: false,\n          error: "COUNTRY_SCOPE_FORBIDDEN",\n          message: "No active country scope assigned for partner review queue access.",\n        }, 403);\n      }\n      const requestedQueueCountry =`,
    ],
  ];

  for (const [before, after] of replacements) {
    assert.ok(patched.includes(before), `Patch anchor not found: ${before.slice(0, 80)}`);
    patched = patched.replace(before, after);
  }

  // Replace ONLY Deno transport imports in disposable harness so the real handler executes in Node
  patched = patched
    .replace(
      `import { serve } from "https://deno.land/std@0.168.0/http/server.ts";`,
      `let __capturedHandler: any = null;\nconst serve = (fn: any) => { __capturedHandler = fn; };\nexport const getHandler = () => __capturedHandler;`
    )
    .replace(
      `import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";`,
      `const createClient = (..._args: any[]) => (globalThis as any).__mockSupabase;`
    );

  const tsPath = path.join(tmpDir, 'partner_resolution_2a1b.ts');
  const jsPath = path.join(tmpDir, 'partner_resolution_2a1b.mjs');
  fs.writeFileSync(tsPath, patched, 'utf8');

  await esbuild.build({
    entryPoints: [tsPath],
    outfile: jsPath,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    bundle: false,
  });

  // Minimal Deno.env shim for disposable test harness
  globalThis.Deno = {
    env: {
      get: (k) => (k === 'SUPABASE_URL' ? 'https://isolated.local' : k === 'SUPABASE_SERVICE_ROLE_KEY' ? 'isolated-test-key' : ''),
    },
  };

  const rpcCalls = [];
  const queueFilters = [];
  const usersByToken = {
    'tok-super': { id: '11111111-1111-1111-1111-111111111111', app_metadata: { role: 'super_admin' } },
    'tok-unscoped-lead': { id: '44444444-4444-4444-4444-444444444444', app_metadata: { role: 'editorial_lead' } },
    'tok-hu-lead': { id: '22222222-2222-2222-2222-222222222222', app_metadata: { role: 'editorial_lead', country_scope: 'HU' } },
    'tok-rs-lead': { id: '55555555-5555-5555-5555-555555555555', app_metadata: { role: 'editorial_lead', country_scope: 'RS' } },
    'tok-spoof-user-meta': { id: '66666666-6666-6666-6666-666666666666', app_metadata: {}, user_metadata: { role: 'super_admin' } },
  };
  const partnersDb = {
    'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1': { id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', country_code: 'RS' },
    'bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2': { id: 'bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', country_code: 'HU' },
  };

  function makeQueryBuilder(table) {
    const state = { table, eqs: {} };
    const builder = {
      select: () => builder,
      eq: (col, val) => {
        state.eqs[col] = val;
        if (table === 'partner_profile_content' && col === 'partners.country_code') {
          queueFilters.push(val);
        }
        return builder;
      },
      in: () => builder,
      order: () => builder,
      maybeSingle: async () => {
        if (table === 'studio_users') {
          // Live production parity: studio_users table is absent
          return { data: null, error: { message: 'relation "public.studio_users" does not exist' } };
        }
        if (table === 'partners' && state.eqs.id) {
          return { data: partnersDb[state.eqs.id] || null, error: null };
        }
        if (table === 'system_settings') {
          return { data: { value: 'true' }, error: null };
        }
        return { data: null, error: null };
      },
      then: (resolve) => {
        if (table === 'partners' && state.eqs.country_code) {
          const rows = Object.values(partnersDb).filter((p) => p.country_code === state.eqs.country_code);
          return resolve({ data: rows, error: null });
        }
        return resolve({ data: [], error: null });
      },
    };
    return builder;
  }

  globalThis.__mockSupabase = {
    auth: {
      getUser: async (tok) => {
        const u = usersByToken[tok];
        return u ? { data: { user: u }, error: null } : { data: { user: null }, error: { message: 'Invalid token' } };
      },
    },
    from: (table) => makeQueryBuilder(table),
    rpc: async (name, params) => {
      rpcCalls.push({ name, params });
      if (name === 'review_partner_profile_secure') {
        return { data: { success: true, reviewed_by: params.p_reviewer_id }, error: null };
      }
      if (name === 'fetch_admin_inquiry_dispatch_log_secure') {
        return { data: { success: true, inquiries: [{ id: 'inq-1', country_code: 'RS' }, { id: 'inq-2', country_code: 'HU' }] }, error: null };
      }
      if (name === 'authenticate_partner_login') {
        return {
          data: {
            success: true,
            partner_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
            public_code: 'IDM-RS-01',
            name: 'Belgrade Concierge',
            must_change_pin: false,
            expires_at: '2027-01-24T00:00:00.000Z',
          },
          error: null,
        };
      }
      return { data: { success: true }, error: null };
    },
  };

  const mod = await import(`${jsPath}?t=${Date.now()}`);
  const handler = mod.getHandler();
  assert.ok(typeof handler === 'function', 'Failed to load partner_resolution handler');

  const call = async (method, pathAndQuery, headers = {}, body = undefined) => {
    const req = new Request(`https://isolated.local/functions/v1/partner_resolution${pathAndQuery}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const res = await handler(req);
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  };

  // T12A: POST /admin/profile-review moderation parity
  const rNoAuth = await call('POST', '/admin/profile-review', {}, { partner_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', action: 'approve' });
  assert.equal(rNoAuth.status, 401);

  const rPartnerSess = await call('POST', '/admin/profile-review', { 'x-partner-session': 'idm_pts_fake' }, { partner_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', action: 'approve' });
  assert.equal(rPartnerSess.status, 403);

  const rSpoof = await call('POST', '/admin/profile-review', { Authorization: 'Bearer tok-spoof-user-meta' }, { partner_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', action: 'approve' });
  assert.equal(rSpoof.status, 403);

  const rUnscopedLead = await call('POST', '/admin/profile-review', { Authorization: 'Bearer tok-unscoped-lead' }, { partner_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', action: 'approve' });
  assert.equal(rUnscopedLead.status, 403);

  const rScopedLead = await call('POST', '/admin/profile-review', { Authorization: 'Bearer tok-rs-lead' }, { partner_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', action: 'approve' });
  assert.equal(rScopedLead.status, 403);

  const rSuper = await call('POST', '/admin/profile-review', { Authorization: 'Bearer tok-super' }, { partner_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', action: 'approve', review_note: 'ok' });
  assert.equal(rSuper.status, 200);
  assert.equal(rSuper.json.reviewed_by, '11111111-1111-1111-1111-111111111111');
  record('T12A', '2A.1b POST /admin/profile-review Moderation Parity', 'PASS', 'Blocked unauth/partner/spoofed/unscoped/scoped-non-super; super_admin succeeded with accountable user.id');

  // T12B: GET /admin/profile-queue & GET /admin/inquiry-monitor fail-closed checks
  const qUnscoped = await call('GET', '/admin/profile-queue?status=pending_review', { Authorization: 'Bearer tok-unscoped-lead' });
  assert.equal(qUnscoped.status, 403);
  assert.equal(qUnscoped.json.error, 'COUNTRY_SCOPE_FORBIDDEN');

  const qHu = await call('GET', '/admin/profile-queue?status=pending_review&country=RS', { Authorization: 'Bearer tok-hu-lead' });
  assert.equal(qHu.status, 200);
  assert.equal(queueFilters.at(-1), 'HU', 'HU operator must remain pinned to HU even if ?country=RS requested');

  const mUnscoped = await call('GET', '/admin/inquiry-monitor?status=all', { Authorization: 'Bearer tok-unscoped-lead' });
  assert.equal(mUnscoped.status, 403);
  assert.equal(mUnscoped.json.error, 'COUNTRY_SCOPE_FORBIDDEN');

  const mHuCross = await call('GET', '/admin/inquiry-monitor?partner_id=aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', { Authorization: 'Bearer tok-hu-lead' });
  assert.equal(mHuCross.status, 403);

  const mHuOwn = await call('GET', '/admin/inquiry-monitor?status=all', { Authorization: 'Bearer tok-hu-lead' });
  assert.equal(mHuOwn.status, 200);
  assert.deepEqual(mHuOwn.json.inquiries.map((i) => i.country_code), ['HU']);

  const mSuper = await call('GET', '/admin/inquiry-monitor?status=all', { Authorization: 'Bearer tok-super' });
  assert.equal(mSuper.status, 200);
  assert.equal(mSuper.json.inquiries.length, 2);
  record('T12B', '2A.1b Profile Queue & Inquiry Monitor Fail-Closed Scope', 'PASS', 'Unscoped operators blocked (403); HU lead pinned to HU; super_admin retains full visibility');

  // T12C: Slot approval & Made-in-Serbia governance routes fail-closed checks
  const slotUnscoped = await call('POST', '/admin/slot-reservations/approve', { Authorization: 'Bearer tok-unscoped-lead' }, { partner_id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', approved_items: ['1'] });
  assert.equal(slotUnscoped.status, 403);

  const misUnscoped = await call('GET', '/studio/made-in-serbia/overview', { Authorization: 'Bearer tok-unscoped-lead' });
  assert.equal(misUnscoped.status, 403);

  const misHu = await call('GET', '/studio/made-in-serbia/overview', { Authorization: 'Bearer tok-hu-lead' });
  assert.equal(misHu.status, 403);

  const misSuper = await call('GET', '/studio/made-in-serbia/overview', { Authorization: 'Bearer tok-super' });
  assert.equal(misSuper.status, 200);
  record('T12C', '2A.1b Slot Approval & Made-in-Serbia Fail-Closed Scope', 'PASS', 'Unscoped and non-RS operators blocked (403); super_admin unaffected (200)');

  // T12D: Partner Portal login continuity untouched
  const pLogin = await call('POST', '/login', {}, { public_code: 'IDM-RS-01', pin: '123456' });
  assert.equal(pLogin.status, 200);
  assert.equal(pLogin.json.success, true);
  assert.equal(pLogin.json.partner.country_code, 'RS');
  record('T12D', '2A.1b Partner Portal /login Continuity', 'PASS', 'Partner login flow unaffected (200 OK, session token & country_code returned)');

  // Cleanup disposable temp directory
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

try {
  await runDatabaseRehearsal();
  await runEdgeFunctionContainmentRehearsal();
  console.log('\n=== SUMMARY ===');
  const failed = results.filter((r) => r.status !== 'PASS');
  console.log(`Total checks: ${results.length} | PASS: ${results.length - failed.length} | FAIL: ${failed.length}`);
  if (failed.length > 0) process.exit(1);
} catch (err) {
  console.error('\nREHEARSAL FAILED:', err);
  process.exit(1);
}
