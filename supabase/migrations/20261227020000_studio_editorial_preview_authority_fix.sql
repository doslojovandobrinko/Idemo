-- ============================================================================
-- IDEMO — GOVERNANCE 1.3 STUDIO EDITORIAL PREVIEW AUTHORITY FIX
-- Migration: 20261227020000_studio_editorial_preview_authority_fix.sql
-- Governance Version: 1.3 (SECURITY_MODEL.md Section 2 & 3;
--                          EDITORIAL_PUBLISHING_POLICY.md)
--
-- Purpose (Minimal, Additive, Read-Preview Only):
--   Updates public.idemo_user_can_preview_country_editorial(p_country_code TEXT),
--   which is directly referenced by:
--     1. public.recommendations       -> policy recommendations_auth_read
--     2. public.editorial_collections -> policy collections_auth_read
--     3. public.editorial_collection_pillars -> preview SELECT policy
--
--   Fixes two verified Governance 1.3 read-preview gaps without widening any
--   write, media-approval, publication, activation, or public-visitor privilege:
--     A. Authorizes verified active Global Creator (idemo_internal.user_is_creator)
--        and verified active assigned Country Super Admin for that exact country
--        (idemo_internal.user_is_country_super_admin(auth.uid(), v_cc)).
--     B. Replaces stale client JWT app_metadata.role trust for ordinary country
--        staff with live database verification against public.studio_country_access
--        + public.countries + auth.users (confirmed, non-deleted, non-banned),
--        strictly enforcing SECURITY_MODEL.md Section 3.
--
-- Data Protection Invariant:
--   Contains ZERO INSERT, UPDATE, DELETE, or TRUNCATE statements against
--   public.recommendations, public.editorial_collections, public.countries,
--   public.service_areas, or public.studio_country_access.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. PREFLIGHT ASSERTIONS (Requires Governance 1.3 migration 20261227010000)
-- ============================================================================
DO $$
BEGIN
  IF to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_creator(uuid) missing.';
  END IF;
  IF to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_super_admin(uuid) missing.';
  END IF;
  IF to_regprocedure('idemo_internal.user_is_country_super_admin(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_country_super_admin(uuid,text) missing. Deploy 20261227010000 first.';
  END IF;
  IF to_regclass('public.studio_country_access') IS NULL OR to_regclass('public.countries') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Required authority/country tables missing.';
  END IF;
  IF to_regclass('public.recommendations') IS NULL OR to_regclass('public.editorial_collections') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Required editorial tables missing.';
  END IF;
END $$;

-- ============================================================================
-- 2. AUTHORITATIVE EDITORIAL PREVIEW PREDICATE (LIVE DB RE-VERIFICATION)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(
  p_country_code TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  -- Fail closed for unauthenticated / anon callers or malformed country codes
  IF v_uid IS NULL OR v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN FALSE;
  END IF;

  -- Fail closed for unregistered countries (arbitrary ISO syntax never grants access)
  IF NOT EXISTS (
    SELECT 1
    FROM public.countries c
    WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
  ) THEN
    RETURN FALSE;
  END IF;

  -- 1. Verified active Global Creator (live creator_authority_registry + auth.users)
  IF idemo_internal.user_is_creator(v_uid) THEN
    RETURN TRUE;
  END IF;

  -- 2. Verified active global Super Admin (live server-side verification)
  IF idemo_internal.user_is_super_admin(v_uid) THEN
    RETURN TRUE;
  END IF;

  -- 3. Verified active assigned Country Super Admin for this exact country only
  IF idemo_internal.user_is_country_super_admin(v_uid, v_cc) THEN
    RETURN TRUE;
  END IF;

  -- 4. Existing authorized ordinary country staff (live DB re-verification ONLY):
  --    - Never trusts stale JWT app_metadata.role claims.
  --    - Immediately denies revoked access (is_active = FALSE).
  --    - Immediately honors newly appointed staff and live role updates.
  --    - Immediately denies unconfirmed, soft-deleted, or banned/suspended accounts.
  --    - Enforces strict single-country equality (zero cross-country visibility).
  RETURN EXISTS (
    SELECT 1
    FROM public.studio_country_access sca
    JOIN auth.users u
      ON u.id = sca.auth_user_id
    WHERE sca.auth_user_id = v_uid
      AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
      AND sca.is_active = TRUE
      AND sca.assigned_role IN (
        'editorial_lead',
        'curator',
        'translator',
        'partner_manager',
        'release_manager'
      )
      AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now)
  );
END;
$$;

ALTER FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) OWNER TO postgres;

-- Preserve exact existing ACL surface:
--   - PUBLIC has zero execute privilege.
--   - anon execute is preserved strictly because existing editorial_collection_pillars
--     SELECT policy targets TO anon, authenticated; when auth.uid() IS NULL the
--     function deterministically returns FALSE on line 1.
REVOKE ALL ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) TO anon, authenticated, service_role;

-- ============================================================================
-- 3. POSTFLIGHT SECURITY & INVARIANT ASSERTIONS
-- ============================================================================
DO $$
DECLARE
  v_owner TEXT;
  v_secdef BOOLEAN;
  v_config TEXT[];
  v_anon_probe BOOLEAN;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(p.proowner), p.prosecdef, p.proconfig
  INTO v_owner, v_secdef, v_config
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'idemo_user_can_preview_country_editorial'
    AND pg_catalog.pg_get_function_identity_arguments(p.oid) = 'p_country_code text';

  IF v_owner IS DISTINCT FROM 'postgres' THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: Owner must be postgres, got %', COALESCE(v_owner, '<null>');
  END IF;

  IF v_secdef IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: Function must be SECURITY DEFINER.';
  END IF;

  IF v_config IS NULL OR NOT ('search_path=' = ANY(v_config)) THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: Function must enforce SET search_path = ''''.';
  END IF;

  IF pg_catalog.has_function_privilege('public', 'public.idemo_user_can_preview_country_editorial(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: PUBLIC must not hold EXECUTE privilege.';
  END IF;

  IF NOT pg_catalog.has_function_privilege('authenticated', 'public.idemo_user_can_preview_country_editorial(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: authenticated must hold EXECUTE privilege.';
  END IF;

  IF NOT pg_catalog.has_function_privilege('service_role', 'public.idemo_user_can_preview_country_editorial(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: service_role must hold EXECUTE privilege.';
  END IF;

  -- Verify unauthenticated execution (auth.uid() IS NULL) fails closed
  SELECT public.idemo_user_can_preview_country_editorial('ES') INTO v_anon_probe;
  IF v_anon_probe IS DISTINCT FROM FALSE THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: Unauthenticated editorial preview probe must return FALSE.';
  END IF;
END $$;

COMMIT;
