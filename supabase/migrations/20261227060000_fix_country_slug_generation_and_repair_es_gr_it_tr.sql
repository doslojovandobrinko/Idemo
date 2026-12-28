-- ============================================================================
-- IDEMO Governance 1.3 — Fix Country Slug Generation Defect & Repair ES/GR/IT/TR Slugs
--
-- Root Cause:
--   In public.idemo_upsert_country_draft_setup_secure, country slug derivation ran:
--     LOWER(regexp_replace(pg_catalog.btrim(COALESCE(NULLIF(p_country ->> 'slug', ''), v_name_en)), '[^a-z0-9]+', '-', 'g'))
--   Because regexp_replace(..., '[^a-z0-9]+', '-', 'g') executed BEFORE LOWER(...),
--   uppercase leading letters ('S','G','I','T') did not match [a-z0-9], became '-',
--   and were stripped by btrim(..., '-'), producing:
--     ES = 'pain', GR = 'reece', IT = 'taly', TR = 'urkey'.
--
-- Fix & Safeguards:
--   1. Fix public.idemo_upsert_country_draft_setup_secure so LOWER(...) runs INSIDE
--      regexp_replace(...) and allows authorized non-LIVE draft slug correction with
--      uniqueness protection (never mutating LIVE country slugs).
--   2. Atomically repair ES='spain', GR='greece', IT='italy', TR='turkey' strictly
--      where public_launch_status <> 'LIVE' and current slug matches the malformed value,
--      and update any non-published staging/failed/draft destination_manifests rows.
--   3. Preserves all 120 recommendations, approved media, translations, editorial
--      collections, country codes, existing LIVE countries (RS/ME/HR/HU), and ZZ.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.idemo_upsert_country_draft_setup_secure(
  p_country JSONB,
  p_service_areas JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_code TEXT;
  v_slug TEXT;
  v_name_en TEXT;
  v_name_local TEXT;
  v_currency TEXT;
  v_phone TEXT;
  v_locale TEXT;
  v_is_test BOOLEAN;
  v_config JSONB;
  v_existing RECORD;
  v_created_country BOOLEAN := FALSE;
  v_sa JSONB;
  v_sa_code TEXT;
  v_sa_name_en TEXT;
  v_sa_name_local TEXT;
  v_existing_sa RECORD;
  v_sa_created INT := 0;
  v_sa_updated INT := 0;
  v_saved_areas JSONB;
  v_actor_role TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF p_country IS NULL OR jsonb_typeof(p_country) <> 'object' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_PAYLOAD');
  END IF;

  v_code := UPPER(pg_catalog.btrim(COALESCE(p_country ->> 'code', '')));
  IF v_code = '' OR v_code !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  v_name_en := pg_catalog.btrim(COALESCE(p_country ->> 'name_en', ''));
  IF v_name_en = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_COUNTRY_NAME');
  END IF;

  -- Lowercase BEFORE regex sanitization so uppercase initials (e.g. Spain, Greece, Italy, Turkey)
  -- are never stripped by case-sensitive [^a-z0-9]+.
  v_slug := pg_catalog.btrim(
    regexp_replace(
      LOWER(pg_catalog.btrim(COALESCE(NULLIF(p_country ->> 'slug', ''), v_name_en))),
      '[^a-z0-9]+',
      '-',
      'g'
    ),
    '-'
  );
  IF v_slug = '' THEN
    v_slug := LOWER(v_code);
  END IF;

  v_name_local := COALESCE(NULLIF(pg_catalog.btrim(COALESCE(p_country ->> 'name_local', '')), ''), v_name_en);
  v_currency := UPPER(pg_catalog.btrim(COALESCE(NULLIF(p_country ->> 'currency_code', ''), 'EUR')));
  v_phone := NULLIF(pg_catalog.btrim(COALESCE(p_country ->> 'phone_prefix', '')), '');
  v_locale := LOWER(pg_catalog.btrim(COALESCE(NULLIF(p_country ->> 'default_locale', ''), 'en')));
  v_is_test := COALESCE((p_country ->> 'is_test_country')::boolean, FALSE);
  v_config := CASE WHEN jsonb_typeof(p_country -> 'config') = 'object' THEN p_country -> 'config' ELSE '{}'::jsonb END;

  IF v_config ? 'teamInvitations' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVITATION_METADATA_FORBIDDEN_IN_PUBLIC_CONFIG', 'message', 'Team invitation records are private and may never be stored inside public country configuration.');
  END IF;
  IF UPPER(pg_catalog.btrim(COALESCE(p_country ->> 'public_launch_status', ''))) = 'LIVE' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'LIVE_ACTIVATION_FORBIDDEN_IN_DRAFT_SETUP', 'message', 'New countries are always saved as private drafts. Public launch requires explicit Creator release governance.');
  END IF;
  IF COALESCE((p_country ->> 'allow_franchise_direct_publish')::boolean, FALSE) = TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PUBLIC_PUBLISHING_DISABLED_BY_DEFAULT');
  END IF;

  SELECT c.code, c.slug, c.public_launch_status, c.allow_franchise_direct_publish, c.is_test_country, c.config
  INTO v_existing
  FROM public.countries c
  WHERE c.code = v_code
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Brand-new country registration is exclusive to the Global IDEMO Creator (Governance 1.3)
    IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN_CREATOR_NEW_COUNTRY_ONLY',
        'message', 'Only the verified Global IDEMO Creator may register a new country.'
      );
    END IF;
    IF EXISTS (SELECT 1 FROM public.countries c2 WHERE c2.slug = v_slug AND c2.code <> v_code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_SLUG_ALREADY_EXISTS');
    END IF;

    INSERT INTO public.countries (
      code, slug, name_en, name_local, currency_code, phone_prefix, default_locale,
      public_launch_status, allow_franchise_direct_publish, is_test_country, config
    ) VALUES (
      v_code, v_slug, v_name_en, v_name_local, v_currency, v_phone, v_locale,
      'STUDIO_DRAFT', FALSE, v_is_test, v_config - 'teamInvitations'
    );
    v_created_country := TRUE;
  ELSE
    IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
    END IF;

    -- Allow authorized slug repair strictly while the country is NOT yet LIVE (never mutate LIVE slugs).
    IF UPPER(pg_catalog.btrim(COALESCE(v_existing.public_launch_status, ''))) <> 'LIVE'
       AND v_existing.slug IS DISTINCT FROM v_slug THEN
      IF EXISTS (SELECT 1 FROM public.countries c2 WHERE c2.slug = v_slug AND c2.code <> v_code) THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_SLUG_ALREADY_EXISTS');
      END IF;
    ELSE
      v_slug := v_existing.slug;
    END IF;

    UPDATE public.countries
    SET
      slug = v_slug,
      name_en = v_name_en,
      name_local = v_name_local,
      currency_code = v_currency,
      phone_prefix = COALESCE(v_phone, phone_prefix),
      default_locale = v_locale,
      config = (COALESCE(config, '{}'::jsonb) - 'teamInvitations') || (v_config - 'teamInvitations'),
      updated_at = timezone('utc'::text, now())
    WHERE code = v_code;
  END IF;

  IF p_service_areas IS NOT NULL AND jsonb_typeof(p_service_areas) = 'array' THEN
    FOR v_sa IN SELECT value FROM jsonb_array_elements(p_service_areas) LOOP
      IF jsonb_typeof(v_sa) <> 'object' THEN CONTINUE; END IF;
      v_sa_name_en := pg_catalog.btrim(COALESCE(v_sa ->> 'name_en', v_sa ->> 'nameEn', ''));
      IF v_sa_name_en = '' THEN CONTINUE; END IF;
      v_sa_name_local := COALESCE(NULLIF(pg_catalog.btrim(COALESCE(v_sa ->> 'name_sr', v_sa ->> 'name_local', v_sa ->> 'nameLocal', '')), ''), v_sa_name_en);
      v_sa_code := LOWER(pg_catalog.btrim(COALESCE(v_sa ->> 'code', '')));
      IF v_sa_code = '' THEN
        v_sa_code := 'sa-' || LOWER(v_code) || '-' || pg_catalog.btrim(regexp_replace(LOWER(v_sa_name_en), '[^a-z0-9]+', '-', 'g'), '-');
      END IF;

      SELECT sa.id, sa.country_code INTO v_existing_sa FROM public.service_areas sa WHERE sa.code = v_sa_code FOR UPDATE;
      IF FOUND THEN
        IF UPPER(pg_catalog.btrim(v_existing_sa.country_code)) <> v_code THEN
          RAISE EXCEPTION 'SERVICE_AREA_COUNTRY_COLLISION: Service area % already belongs to %', v_sa_code, v_existing_sa.country_code;
        END IF;
        UPDATE public.service_areas SET name_en = v_sa_name_en, name_sr = v_sa_name_local WHERE id = v_existing_sa.id;
        v_sa_updated := v_sa_updated + 1;
      ELSE
        INSERT INTO public.service_areas (code, name_en, name_sr, country_code) VALUES (v_sa_code, v_sa_name_en, v_sa_name_local, v_code);
        v_sa_created := v_sa_created + 1;
      END IF;
    END LOOP;
  END IF;

  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('id', sa.id, 'code', sa.code, 'name_en', sa.name_en, 'name_sr', sa.name_sr) ORDER BY sa.created_at ASC, sa.code ASC),
    '[]'::jsonb
  ) INTO v_saved_areas
  FROM public.service_areas sa
  WHERE sa.country_code = v_code;

  UPDATE public.countries
  SET config = (COALESCE(config, '{}'::jsonb) - 'teamInvitations') || jsonb_build_object('serviceAreas', v_saved_areas), updated_at = timezone('utc'::text, now())
  WHERE code = v_code;

  v_actor_role := CASE
    WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator'
    WHEN idemo_internal.user_is_country_super_admin(v_caller_id, v_code) THEN 'country_super_admin'
    ELSE 'super_admin'
  END;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_actor_role, 'COUNTRY_DRAFT_SETUP_SAVED', 'country',
    idemo_internal.country_audit_resource_uuid(v_code), 'success',
    jsonb_build_object(
      'country_code', v_code, 'slug', v_slug, 'created_country', v_created_country,
      'service_areas_created', v_sa_created, 'service_areas_updated', v_sa_updated, 'is_test_country', v_is_test
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'country_code', v_code, 'slug', v_slug, 'created_country', v_created_country,
    'public_launch_status', COALESCE(v_existing.public_launch_status, 'STUDIO_DRAFT'),
    'service_areas_created', v_sa_created, 'service_areas_updated', v_sa_updated, 'service_areas', v_saved_areas
  );
END;
$$;

ALTER FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) TO authenticated, service_role;

-- ============================================================================
-- Governed Idempotent Repair of Malformed Draft Slugs (ES, GR, IT, TR ONLY)
-- Strictly guarded: non-LIVE countries only, exact malformed slug match only.
-- Zero writes to recommendations, recommendation_media_assets, editorial_collections,
-- RS/ME/HR/HU, or ZZ.
-- ============================================================================
DO $$
DECLARE
  v_repaired JSONB := '[]'::jsonb;
  v_row RECORD;
BEGIN
  FOR v_row IN
    SELECT * FROM (VALUES
      ('ES'::TEXT, 'pain'::TEXT,  'spain'::TEXT),
      ('GR'::TEXT, 'reece'::TEXT, 'greece'::TEXT),
      ('IT'::TEXT, 'taly'::TEXT,  'italy'::TEXT),
      ('TR'::TEXT, 'urkey'::TEXT, 'turkey'::TEXT)
    ) AS repairs(code, bad_slug, good_slug)
  LOOP
    IF EXISTS (
      SELECT 1 FROM public.countries c
      WHERE c.code = v_row.code
        AND c.slug = v_row.bad_slug
        AND UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) <> 'LIVE'
        AND COALESCE(c.is_test_country, FALSE) = FALSE
    ) THEN
      IF EXISTS (
        SELECT 1 FROM public.countries c2
        WHERE c2.slug = v_row.good_slug AND c2.code <> v_row.code
      ) THEN
        RAISE EXCEPTION 'SLUG_REPAIR_COLLISION: Cannot set %.slug = % because another country already owns it', v_row.code, v_row.good_slug;
      END IF;

      UPDATE public.countries
      SET slug = v_row.good_slug, updated_at = timezone('utc'::text, now())
      WHERE code = v_row.code
        AND slug = v_row.bad_slug
        AND UPPER(pg_catalog.btrim(COALESCE(public_launch_status, ''))) <> 'LIVE';

      UPDATE public.destination_manifests
      SET destination_id = v_row.good_slug, updated_at = timezone('utc'::text, now())
      WHERE UPPER(pg_catalog.btrim(country_code)) = v_row.code
        AND destination_id = v_row.bad_slug
        AND status IN ('draft', 'staging', 'failed');

      v_repaired := v_repaired || jsonb_build_array(
        jsonb_build_object('code', v_row.code, 'from_slug', v_row.bad_slug, 'to_slug', v_row.good_slug)
      );
    END IF;
  END LOOP;

  IF jsonb_array_length(v_repaired) > 0 THEN
    INSERT INTO public.audit_logs (
      actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      NULL, 'system_migration', 'COUNTRY_DRAFT_SLUGS_REPAIRED', 'country',
      idemo_internal.country_audit_resource_uuid('ES'), 'success',
      jsonb_build_object('repairs', v_repaired, 'reason', 'Fix LOWER-after-regexp_replace slug truncation defect')
    );
  END IF;
END;
$$;

COMMIT;
