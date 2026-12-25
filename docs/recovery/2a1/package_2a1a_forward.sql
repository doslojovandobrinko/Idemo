-- ============================================================================
-- IDEMO — PACKAGE 2A.1a CONSOLIDATED RELEASE CANDIDATE (FORWARD SQL)
-- Governance Version: 1.2 | Target Engine: PostgreSQL 17+ (Supabase)
-- Scope: Frozen Package 2A.1 (Moderation Security, Dxtm Revocation, Editorial Continuity)
-- Execution Mode: Single atomic transaction (BEGIN ... COMMIT)
--
-- MANDATORY PRE-PRODUCTION GATES (Manual Creator Verification Before Execution):
--   1. Confirm target project URL matches production project (xapjtuvhrncxdlgqhckc).
--   2. Confirm verified restorable Supabase backup / PITR checkpoint timestamp.
--   3. Confirm Supabase Dashboard -> Project Settings -> API -> Exposed Schemas
--      does NOT list "idemo_internal".
--   4. Execute isolated rehearsal (PGlite / disposable PG17+) BEFORE production.
-- ============================================================================

BEGIN;

-- ============================================================================
-- SECTION 0A — ENGINE VERSION & EXECUTION CONTEXT PREFLIGHT
-- ============================================================================
DO $$
DECLARE
  v_ver_num INT;
BEGIN
  v_ver_num := current_setting('server_version_num')::int;
  IF v_ver_num < 170000 THEN
    RAISE EXCEPTION
      'PREFLIGHT 0A FAILED: PostgreSQL 17+ required for MAINTAIN privilege containment (found server_version_num=%)',
      v_ver_num;
  END IF;
END
$$;


-- ============================================================================
-- SECTION 0B — TARGET (12) & PROTECTED (4) TABLE EXISTENCE + RLS PREFLIGHT
-- ============================================================================
DO $$
DECLARE
  v_target_tables TEXT[] := ARRAY[
    'countries',
    'editorial_collection_pillars',
    'editorial_collections',
    'editorial_pillars',
    'inquiries',
    'made_in_serbia_producers',
    'partner_proposals',
    'partners',
    'recommendations',
    'service_areas',
    'studio_country_access',
    'studio_onboarding_requests'
  ];
  v_protected_tables TEXT[] := ARRAY[
    'partner_privileges',
    'personal_requests',
    'private_escape_offers',
    'studio_onboarding_rate_limits'
  ];
  v_count INT;
  v_protected_leak INT;
BEGIN
  SELECT COUNT(*)
    INTO v_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relname = ANY (v_target_tables)
    AND c.relrowsecurity = TRUE;

  IF v_count <> 12 THEN
    RAISE EXCEPTION 'PREFLIGHT 0B FAILED: expected 12 target tables with RLS enabled, found %', v_count;
  END IF;

  SELECT COUNT(*)
    INTO v_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relname = ANY (v_protected_tables)
    AND c.relrowsecurity = TRUE;

  IF v_count <> 4 THEN
    RAISE EXCEPTION 'PREFLIGHT 0B FAILED: expected 4 protected tables with RLS enabled, found %', v_count;
  END IF;

  SELECT COUNT(*)
    INTO v_protected_leak
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a
  WHERE n.nspname = 'public'
    AND c.relname = ANY (v_protected_tables)
    AND (a.grantee = 0 OR a.grantee = 'anon'::regrole OR a.grantee = 'authenticated'::regrole);

  IF v_protected_leak <> 0 THEN
    RAISE EXCEPTION 'PREFLIGHT 0B FAILED: unexpected PUBLIC/anon/authenticated privileges (%) on 4 protected tables', v_protected_leak;
  END IF;
END
$$;


-- ============================================================================
-- SECTION 0C — BASELINE TABLE GRANT BOUNDARIES PREFLIGHT
-- Confirms public.countries has NO SELECT for anon/authenticated (must stay so)
-- and service_role retains baseline privileges across all 12 target tables.
-- ============================================================================
DO $$
DECLARE
  v_sr_missing INT;
BEGIN
  IF has_table_privilege('anon', 'public.countries', 'SELECT')
     OR has_table_privilege('authenticated', 'public.countries', 'SELECT') THEN
    RAISE EXCEPTION 'PREFLIGHT 0C FAILED: public.countries unexpectedly grants SELECT to anon or authenticated';
  END IF;

  SELECT COUNT(*)
    INTO v_sr_missing
  FROM unnest(ARRAY[
    'public.countries',
    'public.editorial_collection_pillars',
    'public.editorial_collections',
    'public.editorial_pillars',
    'public.inquiries',
    'public.made_in_serbia_producers',
    'public.partner_proposals',
    'public.partners',
    'public.recommendations',
    'public.service_areas',
    'public.studio_country_access',
    'public.studio_onboarding_requests'
  ]) AS tbl(name)
  WHERE NOT (
    has_table_privilege('service_role', tbl.name, 'TRUNCATE')
    AND has_table_privilege('service_role', tbl.name, 'REFERENCES')
    AND has_table_privilege('service_role', tbl.name, 'TRIGGER')
    AND has_table_privilege('service_role', tbl.name, 'MAINTAIN')
  );

  IF v_sr_missing <> 0 THEN
    RAISE EXCEPTION 'PREFLIGHT 0C FAILED: service_role missing expected baseline privileges on % target tables', v_sr_missing;
  END IF;
END
$$;


-- ============================================================================
-- SECTION 0D — EXPLICIT COLUMN ACL (pg_attribute.attacl) PREFLIGHT
-- Must match the exact 3 service_role UPDATE column ACLs verified on 24 Dec 2026.
-- ============================================================================
DO $$
DECLARE
  v_total_attacl   INT;
  v_matched_attacl INT;
BEGIN
  SELECT COUNT(*)
    INTO v_total_attacl
  FROM pg_attribute att
  JOIN pg_class c ON c.oid = att.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = ANY (ARRAY[
      'countries', 'editorial_collection_pillars', 'editorial_collections',
      'editorial_pillars', 'inquiries', 'made_in_serbia_producers',
      'partner_proposals', 'partners', 'recommendations',
      'service_areas', 'studio_country_access', 'studio_onboarding_requests'
    ])
    AND att.attnum > 0
    AND NOT att.attisdropped
    AND att.attacl IS NOT NULL;

  SELECT COUNT(*)
    INTO v_matched_attacl
  FROM pg_attribute att
  JOIN pg_class c ON c.oid = att.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND att.attnum > 0
    AND NOT att.attisdropped
    AND att.attacl IS NOT NULL
    AND (
      (c.relname = 'countries' AND att.attname = 'private_escapes_enabled'     AND att.attacl::text = '{service_role=w/postgres}')
      OR (c.relname = 'partners' AND att.attname = 'can_publish_privileges'    AND att.attacl::text = '{service_role=w/postgres}')
      OR (c.relname = 'partners' AND att.attname = 'can_publish_private_escapes' AND att.attacl::text = '{service_role=w/postgres}')
    );

  IF v_total_attacl <> 3 OR v_matched_attacl <> 3 THEN
    RAISE EXCEPTION
      'PREFLIGHT 0D FAILED: expected exactly 3 matching explicit column ACLs, found total=%, matched=%',
      v_total_attacl, v_matched_attacl;
  END IF;
END
$$;


-- ============================================================================
-- SECTION 0E — EXACT 13 BASELINE POLICIES ACROSS 5 TABLES PREFLIGHT
-- Verifies exact 7 policies to replace (including 63-byte truncated names)
-- and exact 6 protected policies that must remain untouched.
-- ============================================================================
DO $$
DECLARE
  v_total_pol     INT;
  v_modify_pol    INT;
  v_protected_pol INT;
BEGIN
  SELECT COUNT(*)
    INTO v_total_pol
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN (
      'countries',
      'studio_country_access',
      'editorial_pillars',
      'editorial_collections',
      'editorial_collection_pillars'
    );

  SELECT COUNT(*)
    INTO v_modify_pol
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (tablename, policyname) IN (
      ('countries',                    'Public read live countries'),
      ('countries',                    'Super admin manages countries'),
      ('studio_country_access',        'Operators read own country access'),
      ('studio_country_access',        'Super admin manages studio country access'),
      ('editorial_pillars',            'Public read active editorial pillars'),
      ('editorial_collections',        'Public read published or country-scoped studio preview collecti'),
      ('editorial_collection_pillars', 'Public read published or country-scoped studio preview collecti')
    );

  SELECT COUNT(*)
    INTO v_protected_pol
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (tablename, policyname) IN (
      ('editorial_pillars',            'Super admin manages editorial pillars'),
      ('editorial_pillars',            'Service role manages editorial pillars'),
      ('editorial_collections',        'Authorized country editorial manages collections'),
      ('editorial_collections',        'Service role manages editorial collections'),
      ('editorial_collection_pillars', 'Authorized country editorial manages collection pillars'),
      ('editorial_collection_pillars', 'Service role manages editorial collection pillars')
    );

  IF v_total_pol <> 13 OR v_modify_pol <> 7 OR v_protected_pol <> 6 THEN
    RAISE EXCEPTION
      'PREFLIGHT 0E FAILED: policy baseline mismatch (total=%, to_modify=%, protected=%; expected 13/7/6)',
      v_total_pol, v_modify_pol, v_protected_pol;
  END IF;
END
$$;


-- ============================================================================
-- SECTION 0F — HELPER FUNCTION EXISTENCE & ACL PARITY PREFLIGHT
-- Confirms the 5 non-trigger idemo_* helpers exist and the 4 core helpers do
-- NOT have a stray direct service_role EXECUTE entry in raw_proacl.
-- ============================================================================
DO $$
DECLARE
  v_sig      TEXT;
  v_oid      REGPROCEDURE;
  v_sr_count INT;
BEGIN
  FOREACH v_sig IN ARRAY ARRAY[
    'public.idemo_is_super_admin()',
    'public.idemo_user_has_country_access(text)',
    'public.idemo_user_can_publish_country(text)',
    'public.idemo_get_my_studio_country_scope()',
    'public.idemo_user_can_preview_country_editorial(text)'
  ] LOOP
    v_oid := to_regprocedure(v_sig);
    IF v_oid IS NULL THEN
      RAISE EXCEPTION 'PREFLIGHT 0F FAILED: missing helper function %', v_sig;
    END IF;
  END LOOP;

  SELECT COUNT(*)
    INTO v_sr_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
  WHERE n.nspname = 'public'
    AND p.proname IN (
      'idemo_is_super_admin',
      'idemo_user_has_country_access',
      'idemo_user_can_publish_country',
      'idemo_get_my_studio_country_scope'
    )
    AND a.grantee = 'service_role'::regrole
    AND a.privilege_type = 'EXECUTE';

  IF v_sr_count <> 0 THEN
    RAISE EXCEPTION 'PREFLIGHT 0F FAILED: unexpected explicit service_role EXECUTE entry on % of 4 core idemo_* helpers', v_sr_count;
  END IF;
END
$$;


-- ============================================================================
-- SECTION 0G — NON-EXPOSED SCHEMA (idemo_internal) ABSENCE & POSTGREST CHECK
-- Aborts if idemo_internal already exists (no IF NOT EXISTS).
-- Aborts if authenticator pgrst.db_schemas exposes idemo_internal.
-- ============================================================================
DO $$
DECLARE
  v_exposed_match INT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'idemo_internal') THEN
    RAISE EXCEPTION 'PREFLIGHT 0G FAILED: schema idemo_internal already exists; aborting to prevent silent overwrite';
  END IF;

  SELECT COUNT(*)
    INTO v_exposed_match
  FROM pg_db_role_setting s
  JOIN pg_roles r ON r.oid = s.setrole
  CROSS JOIN LATERAL unnest(s.setconfig) AS cfg(val)
  WHERE r.rolname = 'authenticator'
    AND cfg.val LIKE 'pgrst.db_schemas=%'
    AND EXISTS (
      SELECT 1
      FROM unnest(string_to_array(substring(cfg.val FROM 'pgrst\.db_schemas=(.*)$'), ',')) AS sch(name)
      WHERE btrim(sch.name) = 'idemo_internal'
    );

  IF v_exposed_match <> 0 THEN
    RAISE EXCEPTION 'PREFLIGHT 0G FAILED: idemo_internal is listed in authenticator pgrst.db_schemas';
  END IF;
END
$$;


-- ============================================================================
-- SECTION 0H — MODERATION TARGET & TRIGGER HELPER PREFLIGHT
-- ============================================================================
DO $$
DECLARE
  v_review_proc      REGPROCEDURE;
  v_admin_proc       REGPROCEDURE;
  v_trigger_proc     REGPROCEDURE;
  v_reviewed_by_type TEXT;
BEGIN
  v_review_proc := to_regprocedure('public.review_partner_profile_secure(uuid,uuid,text,text)');
  IF v_review_proc IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT 0H FAILED: public.review_partner_profile_secure(uuid,uuid,text,text) not found';
  END IF;

  IF has_function_privilege('anon', v_review_proc, 'EXECUTE')
     OR has_function_privilege('authenticated', v_review_proc, 'EXECUTE')
     OR NOT has_function_privilege('service_role', v_review_proc, 'EXECUTE') THEN
    RAISE EXCEPTION 'PREFLIGHT 0H FAILED: unexpected ACL on public.review_partner_profile_secure(uuid,uuid,text,text)';
  END IF;

  v_admin_proc := to_regprocedure('public.admin_review_partner_profile_secure(uuid,text,text,text)');
  IF v_admin_proc IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT 0H FAILED: public.admin_review_partner_profile_secure(uuid,text,text,text) not found';
  END IF;

  SELECT data_type
    INTO v_reviewed_by_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name   = 'partner_profile_content'
    AND column_name  = 'reviewed_by';

  IF v_reviewed_by_type IS DISTINCT FROM 'uuid' THEN
    RAISE EXCEPTION 'PREFLIGHT 0H FAILED: partner_profile_content.reviewed_by expected uuid, found %', COALESCE(v_reviewed_by_type, '<missing>');
  END IF;

  v_trigger_proc := to_regprocedure('public.idemo_touch_editorial_updated_at()');
  IF v_trigger_proc IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT 0H FAILED: public.idemo_touch_editorial_updated_at() trigger helper not found';
  END IF;
END
$$;


-- ============================================================================
-- STEP 1 — CREATE NON-EXPOSED SCHEMA idemo_internal & MINIMAL EDITORIAL HELPER
-- ============================================================================
CREATE SCHEMA idemo_internal AUTHORIZATION postgres;

REVOKE ALL ON SCHEMA idemo_internal FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA idemo_internal TO authenticated, service_role;

COMMENT ON SCHEMA idemo_internal IS
  'Non-exposed internal schema for privileged IDEMO RLS helpers (Gate 2A Safeguard 1). Must never be added to PostgREST exposed schemas.';

CREATE FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (
      public.idemo_is_super_admin() IS TRUE
      OR (
        auth.uid() IS NOT NULL
        AND COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
          'editorial_lead',
          'curator',
          'translator',
          'partner_manager',
          'release_manager'
        )
        AND EXISTS (
          SELECT 1
          FROM public.studio_country_access sca
          WHERE sca.auth_user_id = auth.uid()
            AND sca.is_active = TRUE
        )
      )
    ),
    FALSE
  );
$$;

ALTER FUNCTION idemo_internal.can_read_inactive_editorial_pillars() OWNER TO postgres;

REVOKE ALL ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
  TO authenticated, service_role;

COMMENT ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() IS
  'Package 2A.1a internal RLS helper: allows verified super_admin or active country-scoped Studio editorial roles to inspect inactive editorial_pillars without granting direct SELECT on studio_country_access.';


-- ============================================================================
-- STEP 2 — HARDEN public.admin_review_partner_profile_secure (MODERATION)
-- Enforces authenticated super_admin + non-null auth.uid(), fail-closed on NULL.
-- Records real auth.uid() via inner review_partner_profile_secure.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_review_partner_profile_secure(
  p_partner_id    UUID,
  p_action        TEXT,
  p_review_note   TEXT DEFAULT NULL,
  p_reviewer_name TEXT DEFAULT 'Studio Operator'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID;
  v_is_super  BOOLEAN;
  v_res       JSONB;
BEGIN
  v_caller_id := auth.uid();
  v_is_super  := public.idemo_is_super_admin();

  IF v_caller_id IS NULL OR v_is_super IS NOT TRUE THEN
    RAISE EXCEPTION 'Forbidden: authenticated super_admin authority required for partner profile review'
      USING ERRCODE = '42501';
  END IF;

  v_res := public.review_partner_profile_secure(
    p_partner_id,
    v_caller_id,
    p_action,
    p_review_note
  );

  RETURN v_res;
END;
$$;

ALTER FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT) IS
  'Package 2A.1a hardened moderation RPC: requires authenticated super_admin with non-null auth.uid(); records accountable reviewer UUID via review_partner_profile_secure.';


-- ============================================================================
-- STEP 3 — REVOKE Dxtm (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) ON 12 TABLES
-- ============================================================================
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE
  public.countries,
  public.editorial_collection_pillars,
  public.editorial_collections,
  public.editorial_pillars,
  public.inquiries,
  public.made_in_serbia_producers,
  public.partner_proposals,
  public.partners,
  public.recommendations,
  public.service_areas,
  public.studio_country_access,
  public.studio_onboarding_requests
FROM PUBLIC, anon, authenticated;


-- ============================================================================
-- STEP 4 — SPLIT & RETARGET EXACT 7 RLS POLICIES ACROSS 5 TABLES
-- Executed BEFORE Step 5 helper revocations. All 6 protected policies untouched.
-- ============================================================================

-- 4.1 public.countries
DROP POLICY "Public read live countries" ON public.countries;
CREATE POLICY "Public read live countries"
  ON public.countries
  FOR SELECT
  TO anon
  USING (((public_launch_status)::text = 'LIVE'::text));

CREATE POLICY "Authenticated read live or scoped countries"
  ON public.countries
  FOR SELECT
  TO authenticated
  USING (
    ((public_launch_status)::text = 'LIVE'::text)
    OR public.idemo_user_has_country_access((code)::text)
  );

DROP POLICY "Super admin manages countries" ON public.countries;
CREATE POLICY "Super admin manages countries"
  ON public.countries
  FOR ALL
  TO authenticated
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

-- 4.2 public.studio_country_access
DROP POLICY "Operators read own country access" ON public.studio_country_access;
CREATE POLICY "Operators read own country access"
  ON public.studio_country_access
  FOR SELECT
  TO authenticated
  USING (
    (auth.uid() = auth_user_id)
    OR public.idemo_is_super_admin()
  );

DROP POLICY "Super admin manages studio country access" ON public.studio_country_access;
CREATE POLICY "Super admin manages studio country access"
  ON public.studio_country_access
  FOR ALL
  TO authenticated
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

-- 4.3 public.editorial_pillars (2 protected policies untouched)
DROP POLICY "Public read active editorial pillars" ON public.editorial_pillars;
CREATE POLICY "Public read active editorial pillars"
  ON public.editorial_pillars
  FOR SELECT
  TO anon
  USING (is_active = TRUE);

CREATE POLICY "Authenticated read active or studio editorial pillars"
  ON public.editorial_pillars
  FOR SELECT
  TO authenticated
  USING (
    (is_active = TRUE)
    OR idemo_internal.can_read_inactive_editorial_pillars()
  );

-- 4.4 public.editorial_collections (2 protected policies untouched)
DROP POLICY "Public read published or country-scoped studio preview collecti"
  ON public.editorial_collections;

CREATE POLICY "Public read published editorial collections"
  ON public.editorial_collections
  FOR SELECT
  TO anon
  USING (is_published = TRUE);

CREATE POLICY "Authenticated read published or studio preview collections"
  ON public.editorial_collections
  FOR SELECT
  TO authenticated
  USING (
    (is_published = TRUE)
    OR public.idemo_user_can_preview_country_editorial((country_code)::text)
  );

-- 4.5 public.editorial_collection_pillars (2 protected policies untouched)
DROP POLICY "Public read published or country-scoped studio preview collecti"
  ON public.editorial_collection_pillars;

CREATE POLICY "Public read published editorial collection pillars"
  ON public.editorial_collection_pillars
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.editorial_collections ec
      WHERE ec.id = collection_id
        AND ec.is_published = TRUE
    )
  );

CREATE POLICY "Authenticated read published or studio preview col pillars"
  ON public.editorial_collection_pillars
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.editorial_collections ec
      WHERE ec.id = collection_id
        AND (
          ec.is_published = TRUE
          OR public.idemo_user_can_preview_country_editorial((ec.country_code)::text)
        )
    )
  );


-- ============================================================================
-- STEP 5 — REVOKE PUBLIC & anon EXECUTE ON 5 NON-TRIGGER idemo_* HELPERS
-- Preserves exact {postgres=X, authenticated=X} on the first 4 functions
-- without introducing any stray service_role grant.
-- public.idemo_touch_editorial_updated_at() remains UNTOUCHED.
-- ============================================================================
REVOKE EXECUTE ON FUNCTION public.idemo_is_super_admin()
  FROM PUBLIC, anon;

REVOKE EXECUTE ON FUNCTION public.idemo_user_has_country_access(TEXT)
  FROM PUBLIC, anon;

REVOKE EXECUTE ON FUNCTION public.idemo_user_can_publish_country(TEXT)
  FROM PUBLIC, anon;

REVOKE EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope()
  FROM PUBLIC, anon;

REVOKE EXECUTE ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT)
  FROM PUBLIC, anon;


-- ============================================================================
-- STEP 6 — ATOMIC IN-TRANSACTION POST-FLIGHT ASSERTIONS
-- ============================================================================
DO $$
DECLARE
  v_bad_dxtm_count      INT;
  v_attacl_count        INT;
  v_schema_owner        TEXT;
  v_schema_bad_privs    INT;
  v_internal_obj_count  INT;
  v_matched_func_count  INT;
  v_bad_func_count      INT;
  v_public_pol_count    INT;
  v_protected_pol_count INT;
  v_new_pol_count       INT;
BEGIN
  -- 6.1 Zero residual Dxtm for PUBLIC/anon/authenticated on 12 target tables
  SELECT COUNT(*)
    INTO v_bad_dxtm_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a
  WHERE n.nspname = 'public'
    AND c.relname = ANY (ARRAY[
      'countries', 'editorial_collection_pillars', 'editorial_collections',
      'editorial_pillars', 'inquiries', 'made_in_serbia_producers',
      'partner_proposals', 'partners', 'recommendations',
      'service_areas', 'studio_country_access', 'studio_onboarding_requests'
    ])
    AND (a.grantee = 0 OR a.grantee = 'anon'::regrole OR a.grantee = 'authenticated'::regrole)
    AND a.privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN');

  IF v_bad_dxtm_count <> 0 THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.1 FAILED: % residual Dxtm grants remain', v_bad_dxtm_count;
  END IF;

  -- 6.2 All 3 explicit service_role column ACLs preserved
  SELECT COUNT(*)
    INTO v_attacl_count
  FROM pg_attribute att
  JOIN pg_class c ON c.oid = att.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND att.attnum > 0
    AND NOT att.attisdropped
    AND att.attacl IS NOT NULL
    AND (
      (c.relname = 'countries' AND att.attname = 'private_escapes_enabled'     AND att.attacl::text = '{service_role=w/postgres}')
      OR (c.relname = 'partners' AND att.attname = 'can_publish_privileges'    AND att.attacl::text = '{service_role=w/postgres}')
      OR (c.relname = 'partners' AND att.attname = 'can_publish_private_escapes' AND att.attacl::text = '{service_role=w/postgres}')
    );

  IF v_attacl_count <> 3 THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.2 FAILED: expected 3 explicit column ACLs intact, found %', v_attacl_count;
  END IF;

  -- 6.3 No SELECT added on public.countries for anon or authenticated
  IF has_table_privilege('anon', 'public.countries', 'SELECT')
     OR has_table_privilege('authenticated', 'public.countries', 'SELECT') THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.3 FAILED: unexpected SELECT privilege on public.countries';
  END IF;

  -- 6.4 idemo_internal ownership, ACL hygiene, single object
  SELECT pg_get_userbyid(nspowner) INTO v_schema_owner
  FROM pg_namespace WHERE nspname = 'idemo_internal';
  IF v_schema_owner IS DISTINCT FROM 'postgres' THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.4 FAILED: idemo_internal owner is %', COALESCE(v_schema_owner, '<missing>');
  END IF;

  SELECT COUNT(*) INTO v_schema_bad_privs
  FROM pg_namespace n
  CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) a
  WHERE n.nspname = 'idemo_internal'
    AND (a.grantee = 0 OR a.grantee = 'anon'::regrole);
  IF v_schema_bad_privs <> 0 THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.4 FAILED: PUBLIC/anon privilege leaked on idemo_internal';
  END IF;

  SELECT COUNT(*) INTO v_internal_obj_count
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'idemo_internal';
  IF v_internal_obj_count <> 1 THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.4 FAILED: expected 1 function in idemo_internal, found %', v_internal_obj_count;
  END IF;

  -- 6.5 Zero PUBLIC/anon EXECUTE across all 7 hardened/new functions (exact OID resolution)
  SELECT
    COUNT(DISTINCT p.oid),
    COUNT(DISTINCT p.oid) FILTER (
      WHERE has_function_privilege('anon', p.oid, 'EXECUTE')
         OR EXISTS (
           SELECT 1
           FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
           WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'
         )
    )
    INTO v_matched_func_count, v_bad_func_count
  FROM pg_proc p
  WHERE p.oid = ANY (ARRAY[
    to_regprocedure('public.admin_review_partner_profile_secure(uuid,text,text,text)'),
    to_regprocedure('public.idemo_is_super_admin()'),
    to_regprocedure('public.idemo_user_has_country_access(text)'),
    to_regprocedure('public.idemo_user_can_publish_country(text)'),
    to_regprocedure('public.idemo_get_my_studio_country_scope()'),
    to_regprocedure('public.idemo_user_can_preview_country_editorial(text)'),
    to_regprocedure('idemo_internal.can_read_inactive_editorial_pillars()')
  ]::oid[]);

  IF v_matched_func_count <> 7 THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.5 FAILED: expected 7 distinct target function OIDs, matched %', v_matched_func_count;
  END IF;

  IF v_bad_func_count <> 0 THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.5 FAILED: % target functions still allow PUBLIC or anon EXECUTE', v_bad_func_count;
  END IF;

  -- 6.6 Inner moderation RPC stays service_role/postgres only
  IF has_function_privilege('anon', 'public.review_partner_profile_secure(uuid,uuid,text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.review_partner_profile_secure(uuid,uuid,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'POST-FLIGHT 6.6 FAILED: review_partner_profile_secure leaked to anon/authenticated';
  END IF;

  -- 6.7 Exact policy counts (0 TO public, 6 protected, 11 replacement = 17 total)
  SELECT COUNT(*) INTO v_public_pol_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN (
      'countries', 'studio_country_access',
      'editorial_pillars', 'editorial_collections', 'editorial_collection_pillars'
    )
    AND 'public' = ANY (roles);

  SELECT COUNT(*) INTO v_protected_pol_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (tablename, policyname) IN (
      ('editorial_pillars',            'Super admin manages editorial pillars'),
      ('editorial_pillars',            'Service role manages editorial pillars'),
      ('editorial_collections',        'Authorized country editorial manages collections'),
      ('editorial_collections',        'Service role manages editorial collections'),
      ('editorial_collection_pillars', 'Authorized country editorial manages collection pillars'),
      ('editorial_collection_pillars', 'Service role manages editorial collection pillars')
    );

  SELECT COUNT(*) INTO v_new_pol_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (tablename, policyname) IN (
      ('countries',                    'Public read live countries'),
      ('countries',                    'Authenticated read live or scoped countries'),
      ('countries',                    'Super admin manages countries'),
      ('studio_country_access',        'Operators read own country access'),
      ('studio_country_access',        'Super admin manages studio country access'),
      ('editorial_pillars',            'Public read active editorial pillars'),
      ('editorial_pillars',            'Authenticated read active or studio editorial pillars'),
      ('editorial_collections',        'Public read published editorial collections'),
      ('editorial_collections',        'Authenticated read published or studio preview collections'),
      ('editorial_collection_pillars', 'Public read published editorial collection pillars'),
      ('editorial_collection_pillars', 'Authenticated read published or studio preview col pillars')
    );

  IF v_public_pol_count <> 0 OR v_protected_pol_count <> 6 OR v_new_pol_count <> 11 THEN
    RAISE EXCEPTION
      'POST-FLIGHT 6.7 FAILED: policy verification mismatch (public=%, protected=%, new=%; expected 0/6/11)',
      v_public_pol_count, v_protected_pol_count, v_new_pol_count;
  END IF;
END
$$;

COMMIT;
