-- =============================================================================
-- IDEMO — PACKAGE 2A.3a SECURITY-PRESERVING EMERGENCY ROLLBACK SQL
--
-- Governance Version: 1.2 (Authoritative)
-- Purpose:
--   Cleanly removes Package 2A.3a import RPCs and restores Package 2A.2b
--   baseline policies & idemo_get_my_studio_country_scope() without:
--     - breaking Package 2A.1a or Package 2A.2b security helpers,
--     - reintroducing fail-open access to non-LIVE countries,
--     - destroying any existing data in public.countries.
-- =============================================================================

BEGIN;

-- 1. Drop 2A.3a import & team provisioning RPCs
DROP FUNCTION IF EXISTS public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.idemo_apply_country_team_provisioning_secure(TEXT, JSONB);
DROP FUNCTION IF EXISTS public.idemo_preview_country_team_provisioning_secure(TEXT, JSONB);
DROP FUNCTION IF EXISTS public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT);
DROP FUNCTION IF EXISTS public.idemo_preview_country_draft_import_secure(TEXT, JSONB, TEXT);

-- 2. Restore 2A.2b idemo_get_my_studio_country_scope() verbatim
CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_super BOOLEAN;
  v_countries JSONB;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = v_uid
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
  ) THEN
    RETURN jsonb_build_object(
      'authenticated', FALSE,
      'is_super_admin', FALSE,
      'allowed_countries', '[]'::jsonb
    );
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(v_uid);

  IF v_is_super THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code,
          'slug', c.slug,
          'name_en', c.name_en,
          'public_launch_status', c.public_launch_status,
          'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'can_publish_public', TRUE,
          'assigned_role', 'super_admin'
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END
      ),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.countries c;
  ELSE
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code,
          'slug', c.slug,
          'name_en', c.name_en,
          'public_launch_status', c.public_launch_status,
          'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'can_publish_public', (
            sca.assigned_role IN ('editorial_lead', 'release_manager')
            AND sca.can_publish_public = TRUE
            AND c.allow_franchise_direct_publish = TRUE
          ),
          'assigned_role', sca.assigned_role
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END
      ),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.studio_country_access sca
    JOIN public.countries c ON c.code = sca.country_code
    WHERE sca.auth_user_id = v_uid
      AND sca.is_active = TRUE;
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_super_admin', v_is_super,
    'allowed_countries', v_countries
  );
END;
$$;

REVOKE ALL ON FUNCTION public.idemo_get_my_studio_country_scope() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO authenticated, service_role;

-- 3. Preserve non-LIVE / test-country protection on public.countries, recommendations,
--    editorial_collections, and service_areas (security-preserving rollback keeps
--    public.idemo_is_country_publicly_live intact if policies still reference it,
--    or restores 2A.2b policies cleanly).
DROP POLICY IF EXISTS recommendations_anon_live ON public.recommendations;
DROP POLICY IF EXISTS recommendations_auth_read ON public.recommendations;
CREATE POLICY select_public_recommendations
  ON public.recommendations
  FOR SELECT
  TO anon, authenticated
  USING (
    is_published = TRUE
    AND public.idemo_is_country_publicly_live(country_code)
  );

DROP POLICY IF EXISTS service_areas_anon_live ON public.service_areas;
DROP POLICY IF EXISTS service_areas_auth_read ON public.service_areas;
CREATE POLICY select_public_service_areas
  ON public.service_areas
  FOR SELECT
  TO anon, authenticated
  USING (public.idemo_is_country_publicly_live(country_code));

DROP POLICY IF EXISTS collections_anon_live ON public.editorial_collections;
DROP POLICY IF EXISTS collections_auth_read ON public.editorial_collections;
CREATE POLICY collections_public_read
  ON public.editorial_collections
  FOR SELECT
  TO anon, authenticated
  USING (
    is_published = TRUE
    AND public.idemo_is_country_publicly_live(country_code)
  );
CREATE POLICY collections_studio_read
  ON public.editorial_collections
  FOR SELECT
  TO authenticated
  USING (public.idemo_user_can_preview_country_editorial(country_code));

COMMIT;
