-- ============================================================================
-- ROLLBACK: Package 2A.3 Mandatory Country Media Standard
-- Removes the two enforcement triggers and media evaluation functions, and
-- restores public.idemo_get_country_readiness_summary_secure(TEXT) to its
-- prior Package 2A.3d baseline definition.
-- ============================================================================

BEGIN;

DROP TRIGGER IF EXISTS trg_idemo_enforce_country_activation_media_standard ON public.countries;
DROP TRIGGER IF EXISTS trg_idemo_enforce_future_country_rec_media_standard ON public.recommendations;

DROP FUNCTION IF EXISTS public.idemo_enforce_country_activation_media_standard();
DROP FUNCTION IF EXISTS public.idemo_enforce_future_country_rec_media_standard();
DROP FUNCTION IF EXISTS public.idemo_evaluate_country_media_standard_secure(TEXT);
DROP FUNCTION IF EXISTS public.idemo_evaluate_country_media_standard_internal(TEXT);
DROP FUNCTION IF EXISTS public.idemo_evaluate_single_rec_media_internal(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB);

-- Restore Package 2A.3d baseline public.idemo_get_country_readiness_summary_secure(TEXT)
CREATE OR REPLACE FUNCTION public.idemo_get_country_readiness_summary_secure(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_country RECORD;
  v_service_areas_count INT := 0;
  v_rec_total INT := 0;
  v_rec_draft INT := 0;
  v_rec_published INT := 0;
  v_rec_missing_media INT := 0;
  v_mandatory_roots_count INT := 0;
  v_roots_col_exists BOOLEAN := FALSE;
  v_roots_col_raw_count INT := 0;
  v_roots_col_valid_count INT := 0;
  v_roots_col_integrity_valid BOOLEAN := FALSE;
  v_roots_col_ids TEXT[] := ARRAY[]::TEXT[];
  v_team_active INT := 0;
  v_team_revoked INT := 0;
  v_team_pub_enabled INT := 0;
  v_team_sent INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  IF NOT public.idemo_user_has_country_access(v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  SELECT
    c.code,
    c.name_en,
    c.name_local,
    c.currency_code,
    c.default_locale,
    c.phone_prefix,
    c.public_launch_status,
    c.allow_franchise_direct_publish,
    c.is_test_country
  INTO v_country
  FROM public.countries c
  WHERE c.code = v_cc;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', TRUE,
      'country_exists', FALSE,
      'country_code', v_cc
    );
  END IF;

  SELECT COUNT(*)::int INTO v_service_areas_count
  FROM public.service_areas sa
  WHERE UPPER(BTRIM(sa.country_code)) = v_cc;

  SELECT
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE COALESCE(r.is_published, FALSE) = FALSE)::int,
    COUNT(*) FILTER (WHERE COALESCE(r.is_published, FALSE) = TRUE)::int,
    COUNT(*) FILTER (WHERE r.image_url IS NULL OR BTRIM(r.image_url) = '')::int,
    COUNT(*) FILTER (
      WHERE LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    )::int
  INTO
    v_rec_total,
    v_rec_draft,
    v_rec_published,
    v_rec_missing_media,
    v_mandatory_roots_count
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = v_cc;

  SELECT
    TRUE,
    COALESCE(ec.recommendation_ids, ARRAY[]::TEXT[])
  INTO v_roots_col_exists, v_roots_col_ids
  FROM public.editorial_collections ec
  WHERE ec.id = 'EC-' || v_cc || '-ROOTS'
    AND UPPER(BTRIM(ec.country_code)) = v_cc
  LIMIT 1;

  IF NOT FOUND THEN
    v_roots_col_exists := FALSE;
    v_roots_col_raw_count := 0;
    v_roots_col_valid_count := 0;
    v_roots_col_integrity_valid := FALSE;
  ELSE
    v_roots_col_raw_count := COALESCE(array_length(v_roots_col_ids, 1), 0);

    SELECT COUNT(DISTINCT k)::int
    INTO v_roots_col_valid_count
    FROM unnest(v_roots_col_ids) AS k
    WHERE EXISTS (
      SELECT 1
      FROM public.recommendations r
      WHERE r.source_id = k
        AND UPPER(BTRIM(r.country_code)) = v_cc
        AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    );

    v_roots_col_integrity_valid := (
      v_roots_col_exists
      AND v_mandatory_roots_count = 5
      AND v_roots_col_raw_count = 5
      AND v_roots_col_valid_count = 5
    );
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL)::int,
    COUNT(*) FILTER (WHERE sca.is_active = FALSE)::int,
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL AND sca.can_publish_public = TRUE)::int
  INTO v_team_active, v_team_revoked, v_team_pub_enabled
  FROM public.studio_country_access sca
  JOIN auth.users u ON u.id = sca.auth_user_id
  WHERE UPPER(BTRIM(sca.country_code)) = v_cc;

  SELECT COUNT(*)::int
  INTO v_team_sent
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE UPPER(BTRIM(inv.country_code)) = v_cc
    AND inv.status = 'sent'
    AND NOT EXISTS (
      SELECT 1
      FROM public.studio_country_access sca2
      JOIN auth.users u2 ON u2.id = sca2.auth_user_id
      WHERE UPPER(BTRIM(sca2.country_code)) = v_cc
        AND LOWER(COALESCE(u2.email, '')) = inv.email
    );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_exists', TRUE,
    'country_code', v_country.code,
    'name_en', v_country.name_en,
    'name_local', v_country.name_local,
    'currency_code', v_country.currency_code,
    'default_locale', v_country.default_locale,
    'phone_prefix', v_country.phone_prefix,
    'public_launch_status', v_country.public_launch_status,
    'allow_franchise_direct_publish', v_country.allow_franchise_direct_publish,
    'is_test_country', v_country.is_test_country,
    'service_areas_count', v_service_areas_count,
    'recommendations_total', v_rec_total,
    'recommendations_draft', v_rec_draft,
    'recommendations_published', v_rec_published,
    'recommendations_missing_approved_media', v_rec_missing_media,
    'mandatory_roots_count', v_mandatory_roots_count,
    'roots_collection_exists', v_roots_col_exists,
    'roots_collection_member_count', v_roots_col_valid_count,
    'roots_collection_raw_count', v_roots_col_raw_count,
    'roots_collection_integrity_valid', v_roots_col_integrity_valid,
    'team_active_count', v_team_active,
    'team_revoked_count', v_team_revoked,
    'team_sent_invitations_count', v_team_sent,
    'team_publishing_enabled_count', v_team_pub_enabled
  );
END;
$$;

ALTER FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) TO authenticated, service_role;

COMMIT;
