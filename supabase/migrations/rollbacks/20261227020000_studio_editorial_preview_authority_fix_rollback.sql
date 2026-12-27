-- ============================================================================
-- IDEMO — PROVISIONAL ROLLBACK FOR 20261227020000_studio_editorial_preview_authority_fix.sql
-- Migration Rollback: 20261227020000_studio_editorial_preview_authority_fix_rollback.sql
-- Governance Version: 1.3
--
-- STATUS: PROVISIONAL — MUST BE RECONCILED AGAINST LIVE PRE-DEPLOYMENT CAPTURE
-- BEFORE GATE 5 EXECUTION!
--
-- Pre-Deployment Live Baseline Capture Requirement (Safeguard 3):
--   Before executing the forward migration in production, the Creator/operator
--   MUST run the following read-only capture query and confirm whether the
--   actual live definition, owner, proacl, prosecdef, proconfig, and dependent
--   RLS policies match this provisional rollback verbatim. If any live detail
--   differs, update this rollback script to the exact captured live state
--   BEFORE executing 20261227020000_studio_editorial_preview_authority_fix.sql:
--
--     SELECT p.oid::regprocedure,
--            pg_get_userbyid(p.proowner) AS owner,
--            p.prosecdef,
--            p.proconfig,
--            p.proacl,
--            pg_get_functiondef(p.oid) AS exact_definition
--     FROM pg_proc p
--     JOIN pg_namespace n ON n.oid = p.pronamespace
--     WHERE n.nspname = 'public'
--       AND p.proname = 'idemo_user_can_preview_country_editorial';
--
--     SELECT tablename, policyname, roles, cmd, qual
--     FROM pg_policies
--     WHERE schemaname = 'public'
--       AND (qual ILIKE '%idemo_user_can_preview_country_editorial%'
--            OR with_check ILIKE '%idemo_user_can_preview_country_editorial%')
--     ORDER BY tablename, policyname;
--
-- Baseline Restored (from verified repository migration 20261215020000):
--   Restores public.idemo_user_can_preview_country_editorial(p_country_code TEXT),
--   owner postgres, SECURITY DEFINER, SET search_path = public, auth, and
--   exact ACLs (REVOKE ALL FROM PUBLIC; GRANT EXECUTE TO anon, authenticated,
--   service_role). Zero editorial, country, or access records are modified.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT
        public.idemo_is_super_admin()
        OR (
            COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
                'editorial_lead',
                'curator',
                'translator',
                'partner_manager',
                'release_manager'
            )
            AND public.idemo_user_has_country_access(p_country_code)
        );
$$;

ALTER FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) TO anon, authenticated, service_role;

-- Postflight rollback verification (owner, SECURITY DEFINER, ACL restoration)
DO $$
DECLARE
  v_owner TEXT;
  v_secdef BOOLEAN;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(p.proowner), p.prosecdef
  INTO v_owner, v_secdef
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'idemo_user_can_preview_country_editorial'
    AND pg_catalog.pg_get_function_identity_arguments(p.oid) = 'p_country_code text';

  IF v_owner IS DISTINCT FROM 'postgres' OR v_secdef IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'ROLLBACK_POSTFLIGHT_FAILED: Unexpected owner (%) or prosecdef (%).', v_owner, v_secdef;
  END IF;

  IF pg_catalog.has_function_privilege('public', 'public.idemo_user_can_preview_country_editorial(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'ROLLBACK_POSTFLIGHT_FAILED: PUBLIC must not hold EXECUTE privilege.';
  END IF;

  IF NOT pg_catalog.has_function_privilege('anon', 'public.idemo_user_can_preview_country_editorial(text)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('authenticated', 'public.idemo_user_can_preview_country_editorial(text)', 'EXECUTE')
     OR NOT pg_catalog.has_function_privilege('service_role', 'public.idemo_user_can_preview_country_editorial(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'ROLLBACK_POSTFLIGHT_FAILED: Expected anon/authenticated/service_role EXECUTE grants missing.';
  END IF;
END $$;

COMMIT;
