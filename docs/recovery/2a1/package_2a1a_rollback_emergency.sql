-- ============================================================================
-- IDEMO — PACKAGE 2A.1a SAFE PRODUCTION EMERGENCY ROLLBACK (SCRIPT 2A)
-- Governance Version: 1.2 | Target Engine: PostgreSQL 17+ (Supabase)
--
-- PURPOSE:
--   Emergency recovery if policy splits or idemo_internal helper cause an
--   unexpected visitor/Studio continuity regression in production.
--
-- SECURITY INVARIANT (NEVER VIOLATED BY EMERGENCY ROLLBACK):
--   - Keeps public.admin_review_partner_profile_secure HARDENED (anonymous
--     moderation remains BLOCKED; accountable auth.uid() + super_admin enforced).
--   - Keeps Dxtm (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) REVOKED on all 12 tables.
--   - Keeps all 3 explicit service_role column ACLs untouched.
--   - Keeps all 6 protected policies and 4 protected tables untouched.
--   - Drops idemo_internal strictly via RESTRICT after confirming zero foreign objects.
-- ============================================================================

BEGIN;

-- ============================================================================
-- PREFLIGHT — CONFIRM FORWARD STATE & ZERO FOREIGN OBJECTS IN idemo_internal
-- ============================================================================
DO $$
DECLARE
  v_foreign_objs INT;
  v_new_pols     INT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'idemo_internal') THEN
    RAISE EXCEPTION 'EMERGENCY ROLLBACK PREFLIGHT FAILED: schema idemo_internal does not exist';
  END IF;

  -- Verify zero tables/views/sequences/types or unexpected routines in idemo_internal
  SELECT
    (SELECT COUNT(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'idemo_internal')
    + (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'idemo_internal'
         AND p.proname <> 'can_read_inactive_editorial_pillars')
    INTO v_foreign_objs;

  IF v_foreign_objs <> 0 THEN
    RAISE EXCEPTION 'EMERGENCY ROLLBACK PREFLIGHT FAILED: % unexpected objects found in idemo_internal; aborting', v_foreign_objs;
  END IF;

  SELECT COUNT(*) INTO v_new_pols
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

  IF v_new_pols <> 11 THEN
    RAISE EXCEPTION 'EMERGENCY ROLLBACK PREFLIGHT FAILED: expected 11 forward policies, found %', v_new_pols;
  END IF;
END
$$;


-- ============================================================================
-- R1 — RESTORE ORIGINAL EXECUTE GRANTS ON THE 5 NON-TRIGGER idemo_* HELPERS
-- Executed BEFORE restoring original policies that reference them.
-- Restores exact original raw_proacl (NO stray service_role grant on the 4 helpers).
-- ============================================================================
GRANT EXECUTE ON FUNCTION public.idemo_is_super_admin() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_has_country_access(TEXT) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_publish_country(TEXT) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) TO anon;


-- ============================================================================
-- R2 — RESTORE EXACT 7 ORIGINAL RLS POLICIES ACROSS THE 5 TABLES
-- All 6 protected policies remain untouched.
-- ============================================================================

-- R2.1 public.countries
DROP POLICY "Public read live countries" ON public.countries;
DROP POLICY "Authenticated read live or scoped countries" ON public.countries;
CREATE POLICY "Public read live countries"
  ON public.countries
  FOR SELECT
  TO public
  USING (
    ((public_launch_status)::text = 'LIVE'::text)
    OR public.idemo_user_has_country_access((code)::text)
  );

DROP POLICY "Super admin manages countries" ON public.countries;
CREATE POLICY "Super admin manages countries"
  ON public.countries
  FOR ALL
  TO public
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

-- R2.2 public.studio_country_access
DROP POLICY "Operators read own country access" ON public.studio_country_access;
CREATE POLICY "Operators read own country access"
  ON public.studio_country_access
  FOR SELECT
  TO public
  USING (
    (auth.uid() = auth_user_id)
    OR public.idemo_is_super_admin()
  );

DROP POLICY "Super admin manages studio country access" ON public.studio_country_access;
CREATE POLICY "Super admin manages studio country access"
  ON public.studio_country_access
  FOR ALL
  TO public
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

-- R2.3 public.editorial_pillars
-- Uses existing SECURITY DEFINER public.idemo_get_my_studio_country_scope() (restored
-- in R1) instead of an inline subquery on public.studio_country_access, because neither
-- anon nor authenticated holds table-level SELECT on public.studio_country_access.
DROP POLICY "Public read active editorial pillars" ON public.editorial_pillars;
DROP POLICY "Authenticated read active or studio editorial pillars" ON public.editorial_pillars;
CREATE POLICY "Public read active editorial pillars"
  ON public.editorial_pillars
  FOR SELECT
  TO anon, authenticated
  USING (
    (is_active = TRUE)
    OR public.idemo_is_super_admin()
    OR (
      COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
        'editorial_lead',
        'curator',
        'translator',
        'partner_manager',
        'release_manager'
      )
      AND jsonb_array_length(
        COALESCE(public.idemo_get_my_studio_country_scope() -> 'allowed_countries', '[]'::jsonb)
      ) > 0
    )
  );

-- R2.4 public.editorial_collections (exact original 63-byte truncated policy name)
DROP POLICY "Public read published editorial collections" ON public.editorial_collections;
DROP POLICY "Authenticated read published or studio preview collections" ON public.editorial_collections;
CREATE POLICY "Public read published or country-scoped studio preview collecti"
  ON public.editorial_collections
  FOR SELECT
  TO anon, authenticated
  USING (
    (is_published = TRUE)
    OR public.idemo_user_can_preview_country_editorial((country_code)::text)
  );

-- R2.5 public.editorial_collection_pillars (exact original 63-byte truncated policy name)
DROP POLICY "Public read published editorial collection pillars" ON public.editorial_collection_pillars;
DROP POLICY "Authenticated read published or studio preview col pillars" ON public.editorial_collection_pillars;
CREATE POLICY "Public read published or country-scoped studio preview collecti"
  ON public.editorial_collection_pillars
  FOR SELECT
  TO anon, authenticated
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
-- R3 — DROP INTERNAL HELPER & NON-EXPOSED SCHEMA STRICTLY VIA RESTRICT
-- ============================================================================
DROP FUNCTION idemo_internal.can_read_inactive_editorial_pillars() RESTRICT;
DROP SCHEMA idemo_internal RESTRICT;


-- ============================================================================
-- POST-FLIGHT — VERIFY POLICIES RESTORED & CRITICAL SECURITY STAYS HARDENED
-- ============================================================================
DO $$
DECLARE
  v_pol_count     INT;
  v_bad_dxtm      INT;
  v_attacl_count  INT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'idemo_internal') THEN
    RAISE EXCEPTION 'EMERGENCY ROLLBACK POST-FLIGHT FAILED: idemo_internal still exists';
  END IF;

  -- Verify anonymous moderation remains STRICTLY BLOCKED
  IF has_function_privilege('anon', 'public.admin_review_partner_profile_secure(uuid,text,text,text)', 'EXECUTE')
     OR EXISTS (
       SELECT 1
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
       WHERE n.nspname = 'public'
         AND p.proname = 'admin_review_partner_profile_secure'
         AND a.grantee = 0
         AND a.privilege_type = 'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'EMERGENCY ROLLBACK POST-FLIGHT FAILED: anonymous moderation exposure was reopened';
  END IF;

  -- Verify Dxtm remains STRICTLY REVOKED on all 12 tables
  SELECT COUNT(*) INTO v_bad_dxtm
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

  IF v_bad_dxtm <> 0 THEN
    RAISE EXCEPTION 'EMERGENCY ROLLBACK POST-FLIGHT FAILED: Dxtm was unexpectedly reopened (% entries)', v_bad_dxtm;
  END IF;

  -- Verify 13 original policies restored
  SELECT COUNT(*) INTO v_pol_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN (
      'countries', 'studio_country_access',
      'editorial_pillars', 'editorial_collections', 'editorial_collection_pillars'
    );
  IF v_pol_count <> 13 THEN
    RAISE EXCEPTION 'EMERGENCY ROLLBACK POST-FLIGHT FAILED: expected 13 restored policies, found %', v_pol_count;
  END IF;

  -- Verify 3 explicit column ACLs intact
  SELECT COUNT(*) INTO v_attacl_count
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
    RAISE EXCEPTION 'EMERGENCY ROLLBACK POST-FLIGHT FAILED: explicit column ACL mismatch (found %)', v_attacl_count;
  END IF;
END
$$;

COMMIT;
