-- ============================================================================
-- IDEMO — FIX STUDIO RECOMMENDATION-MEDIA STORAGE RLS PERMISSION WRAPPER
-- Migration: 20261227030000_recommendation_media_storage_rls_wrapper.sql
-- Governance Version: 1.3 (Principles 36, 40; Global Creator Authority;
--                          SECURITY_MODEL.md; EDITORIAL_PUBLISHING_POLICY.md)
--
-- Root Cause Fixed:
--   The three storage.objects RLS policies for bucket `recommendation-media`
--   (INSERT, SELECT, UPDATE) created in 20261227010000 directly invoked
--   restricted `idemo_internal.*` functions (such as `user_is_creator(uuid)`),
--   which intentionally deny EXECUTE to `authenticated` to prevent arbitrary
--   user-ID privilege probing. When the authenticated Global Creator or an
--   assigned Country Super Admin uploaded photography, Postgres returned:
--     "permission denied for function user_is_creator"
--
-- Minimal Correction:
--   1. Add one narrowly scoped SECURITY DEFINER authorization wrapper in
--      `public`, strictly bound to `auth.uid()` (no arbitrary user-ID parameter)
--      and the requested `(bucket_id, object_name)`:
--        public.idemo_user_can_access_recommendation_media_object(TEXT, TEXT)
--      Condition: Authorised scoped role OR verified Global Creator
--        - Verified Global Creator (irrespective of country assignment/staff role)
--        - Active Global Super Admin (preserved)
--        - Active assigned Country Super Admin (strictly own-country canonical
--          WebP path only; cross-country & legacy draft paths denied)
--   2. Rebind the three `recommendation-media` storage.objects RLS policies
--      (INSERT, SELECT, UPDATE) to call this wrapper while preserving exact
--      bucket, path-traversal, canonical-path, and Principle 40 safeguards.
--   3. Zero grants added to any `idemo_internal.*` function.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 0. PREFLIGHT CHECKS
-- ============================================================================
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: storage.objects table is missing.';
  END IF;
  IF to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_creator(uuid) missing.';
  END IF;
  IF to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_super_admin(uuid) missing.';
  END IF;
  IF to_regprocedure('idemo_internal.user_is_country_super_admin(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_country_super_admin(uuid,text) missing.';
  END IF;
  IF to_regprocedure('idemo_internal.extract_canonical_media_country_code(text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.extract_canonical_media_country_code(text) missing.';
  END IF;
END $$;

-- ============================================================================
-- 1. NARROWLY SCOPED STORAGE AUTHORIZATION WRAPPER (BOUND TO auth.uid())
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_user_can_access_recommendation_media_object(
  p_bucket_id TEXT,
  p_object_name TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_bucket TEXT := pg_catalog.btrim(COALESCE(p_bucket_id, ''));
  v_name TEXT := COALESCE(p_object_name, '');
  v_canonical_cc TEXT;
  v_is_legacy_draft_path BOOLEAN := FALSE;
BEGIN
  -- Fail closed for unauthenticated callers or any other bucket
  IF v_uid IS NULL OR v_bucket <> 'recommendation-media' THEN
    RETURN FALSE;
  END IF;

  -- Strict path-traversal, whitespace, leading-slash, backslash, and double-prefix rejection
  IF v_name = ''
     OR v_name <> pg_catalog.btrim(v_name)
     OR v_name LIKE '%..%'
     OR pg_catalog.strpos(v_name, pg_catalog.chr(92)) > 0
     OR v_name LIKE '/%'
     OR v_name LIKE '%//%'
     OR v_name LIKE 'recommendation-media/%' THEN
    RETURN FALSE;
  END IF;

  -- Reuse authoritative canonical country-path validator (regex + registered public.countries)
  v_canonical_cc := idemo_internal.extract_canonical_media_country_code(v_name);
  v_is_legacy_draft_path := (
    v_canonical_cc IS NULL
    AND v_name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'
  );

  IF v_canonical_cc IS NULL AND NOT v_is_legacy_draft_path THEN
    RETURN FALSE;
  END IF;

  -- Governance 1.3: Verified Global Creator (irrespective of country assignment
  -- or ordinary staff role) OR active Global Super Admin
  IF idemo_internal.user_is_creator(v_uid)
     OR idemo_internal.user_is_super_admin(v_uid) THEN
    RETURN TRUE;
  END IF;

  -- Assigned active Country Super Admin: strictly bound to own-country canonical path only
  -- (never cross-country paths, never legacy destinations/... draft paths)
  IF v_canonical_cc IS NOT NULL
     AND idemo_internal.user_is_country_super_admin(v_uid, v_canonical_cc) THEN
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$;

ALTER FUNCTION public.idemo_user_can_access_recommendation_media_object(TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_user_can_access_recommendation_media_object(TEXT, TEXT)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_access_recommendation_media_object(TEXT, TEXT)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.idemo_user_can_access_recommendation_media_object(TEXT, TEXT) IS
  'Governance 1.3 narrowly scoped RLS wrapper bound to auth.uid() and (bucket_id, object_name) for private recommendation-media storage. Enforces: Authorised scoped role (active assigned country_super_admin on own canonical path or active global super_admin) OR verified Global Creator. Does not accept arbitrary user IDs and preserves strict restriction on idemo_internal.* helpers.';

-- ============================================================================
-- 2. REBIND recommendation-media STORAGE RLS POLICIES (INSERT, SELECT, UPDATE)
-- ============================================================================
DO $$
BEGIN
  DROP POLICY IF EXISTS idemo_super_admin_insert_country_recommendation_media ON storage.objects;
  CREATE POLICY idemo_super_admin_insert_country_recommendation_media
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
      bucket_id = 'recommendation-media'
      AND name NOT LIKE '%..%'
      AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
      AND public.idemo_user_can_access_recommendation_media_object(bucket_id, name)
    );

  DROP POLICY IF EXISTS idemo_super_admin_select_country_recommendation_media ON storage.objects;
  CREATE POLICY idemo_super_admin_select_country_recommendation_media
    ON storage.objects FOR SELECT TO authenticated
    USING (
      bucket_id = 'recommendation-media'
      AND name NOT LIKE '%..%'
      AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
      AND public.idemo_user_can_access_recommendation_media_object(bucket_id, name)
    );

  DROP POLICY IF EXISTS idemo_super_admin_update_country_recommendation_media ON storage.objects;
  CREATE POLICY idemo_super_admin_update_country_recommendation_media
    ON storage.objects FOR UPDATE TO authenticated
    USING (
      bucket_id = 'recommendation-media'
      AND name NOT LIKE '%..%'
      AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
      AND public.idemo_user_can_access_recommendation_media_object(bucket_id, name)
    )
    WITH CHECK (
      bucket_id = 'recommendation-media'
      AND name NOT LIKE '%..%'
      AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
      AND public.idemo_user_can_access_recommendation_media_object(bucket_id, name)
    );
END $$;

COMMIT;
