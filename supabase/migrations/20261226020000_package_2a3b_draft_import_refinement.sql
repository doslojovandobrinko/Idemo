-- ============================================================================
-- IDEMO — PACKAGE 2A.3b: FULL COUNTRY PACKAGE VALIDATION REFINEMENT
-- Governance Version: 1.2 (Isolated Execution Only — DO NOT RUN IN PRODUCTION
-- WITHOUT SEPARATE GATE 5 CREATOR APPROVAL)
--
-- Prerequisites:
--   1. Verified 2A.2b baseline (docs/recovery/2a2b/package_2a2b_forward.sql)
--   2. Verified 2A.3a baseline (docs/recovery/2a3a/package_2a3a_forward.sql)
--
-- Minimal Additive Scope (ZERO new tables, ZERO new architecture):
--   1. Adds p_import_mode = 'patch_draft' (1..29 items, ROOTS or non-ROOTS)
--      for individual draft updates without re-sending all 30 items.
--   2. Preserves existing EC-{CC}-ROOTS.recommendation_ids during individual
--      ROOTS updates (union merge on patch_draft/single_test; exact 5 on full_30).
--   3. Non-destructive 7-language translation merge on draft updates
--      (en, sr, de, es, hu, ru, zh) + INCOMPLETE_TRANSLATION_COVERAGE warning.
--   4. Principle 40 media candidate validation (blocks unsafe URLs, invalid
--      acquisitionMethod, or forbidden publication/media override fields;
--      NEVER auto-promotes media[] to image_url).
--   5. Lossless numeric weatherDependency + familySuitability/accessibility/
--      premiumLevel persistence in metadata for Planner & Mood Orbit parity.
-- ============================================================================

BEGIN;

-- ============================================================================
-- PREFLIGHT — Verify 2A.2b & 2A.3a prerequisites exist
-- ============================================================================
DO $$
BEGIN
  IF to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT FAILED: Missing 2A.2b helper idemo_internal.user_is_super_admin(uuid).';
  END IF;
  IF to_regprocedure('public.idemo_preview_country_draft_import_secure(text,jsonb,text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT FAILED: Missing 2A.3a baseline idemo_preview_country_draft_import_secure.';
  END IF;
  IF to_regprocedure('public.idemo_apply_country_draft_import_secure(text,jsonb,text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT FAILED: Missing 2A.3a baseline idemo_apply_country_draft_import_secure.';
  END IF;
END;
$$;

-- ============================================================================
-- 1. REFINED PREVIEW RPC (supports single_test | full_30 | patch_draft,
--    7-language readiness warnings, Principle 40 media candidate validation)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_preview_country_draft_import_secure(
  p_country_code TEXT,
  p_payload JSONB,
  p_import_mode TEXT DEFAULT 'single_test'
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
  v_mode TEXT := LOWER(BTRIM(COALESCE(p_import_mode, 'single_test')));
  v_country RECORD;
  v_format TEXT;
  v_payload_cc TEXT;
  v_payload_mode TEXT;
  v_recs JSONB;
  v_item JSONB;
  v_idx INT := 0;
  v_key TEXT;
  v_seen_keys TEXT[] := ARRAY[]::TEXT[];
  v_blocking JSONB := '[]'::jsonb;
  v_warnings JSONB := '[]'::jsonb;
  v_items JSONB := '[]'::jsonb;
  v_to_create INT := 0;
  v_to_update INT := 0;
  v_roots_count INT := 0;
  v_total INT := 0;
  v_lang_complete_count INT := 0;
  v_existing RECORD;
  v_existing_col RECORD;
  v_sa_code TEXT;
  v_sa_id UUID;
  v_en JSONB;
  v_title TEXT;
  v_short TEXT;
  v_category TEXT;
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
  v_bounds JSONB;
  v_is_roots BOOLEAN;
  v_pillar TEXT;
  v_roots_col_id TEXT;
  v_incoming_roots_keys TEXT[] := ARRAY[]::TEXT[];
  v_incoming_non_roots_keys TEXT[] := ARRAY[]::TEXT[];
  v_resulting_roots_keys TEXT[] := ARRAY[]::TEXT[];
  v_action TEXT;
  v_canonical_langs TEXT[] := ARRAY['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];
  v_lang TEXT;
  v_missing_langs TEXT[];
  v_lang_entry JSONB;
  v_media_arr JSONB;
  v_media_item JSONB;
  v_media_url TEXT;
  v_acq_method TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  IF v_mode NOT IN ('single_test', 'full_30', 'patch_draft') THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'valid', FALSE,
      'error', 'INVALID_IMPORT_MODE',
      'blocking_errors', jsonb_build_array(jsonb_build_object(
        'code', 'INVALID_IMPORT_MODE',
        'message', 'import_mode must be single_test, full_30, or patch_draft'
      ))
    );
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'valid', FALSE,
      'error', 'INVALID_COUNTRY_CODE',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_COUNTRY_CODE', 'message', 'Target country_code must be uppercase ISO code'))
    );
  END IF;

  SELECT c.code, c.slug, c.name_en, c.public_launch_status, COALESCE(c.is_test_country, FALSE) AS is_test_country, COALESCE(c.config, '{}'::jsonb) AS config
  INTO v_country
  FROM public.countries c
  WHERE c.code = v_cc;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'valid', FALSE,
      'error', 'COUNTRY_NOT_REGISTERED',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'COUNTRY_NOT_REGISTERED', 'message', format('Country %s is not registered in public.countries', v_cc)))
    );
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'valid', FALSE,
      'error', 'INVALID_PAYLOAD',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_PAYLOAD', 'message', 'Payload must be a JSON object'))
    );
  END IF;

  IF p_payload ?| ARRAY['members', 'team', 'studioTeam', 'studio_team', 'credentials', 'passwords'] THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'TEAM_CONFIG_MUST_BE_SEPARATE',
      'message', 'Studio team onboarding configuration must remain separate from editorial JSON files (use IDEMO-country-team-v1)'
    ));
  END IF;

  v_format := BTRIM(COALESCE(p_payload ->> 'format', ''));
  v_payload_cc := UPPER(BTRIM(COALESCE(p_payload ->> 'countryCode', '')));
  v_payload_mode := LOWER(BTRIM(COALESCE(p_payload ->> 'mode', '')));
  v_recs := p_payload -> 'recommendations';

  IF v_format <> 'IDEMO-country-draft-v1' THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'UNSUPPORTED_FORMAT', 'message', format('Expected format IDEMO-country-draft-v1, got %s', COALESCE(NULLIF(v_format, ''), '<empty>'))));
  END IF;

  IF v_payload_cc <> v_cc THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'COUNTRY_CODE_MISMATCH', 'message', format('Payload countryCode (%s) does not match target (%s)', COALESCE(NULLIF(v_payload_cc, ''), '<empty>'), v_cc)));
  END IF;

  IF v_payload_mode <> 'draft' THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'NON_DRAFT_MODE_REJECTED', 'message', 'Only mode="draft" imports are permitted'));
  END IF;

  IF v_recs IS NULL OR jsonb_typeof(v_recs) <> 'array' OR jsonb_array_length(v_recs) = 0 THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'EMPTY_RECOMMENDATIONS', 'message', 'recommendations must be a non-empty array'));
    RETURN jsonb_build_object(
      'success', TRUE,
      'valid', FALSE,
      'country_code', v_cc,
      'import_mode', v_mode,
      'summary', jsonb_build_object('total', 0, 'to_create', 0, 'to_update', 0, 'roots_count', 0, 'languages_complete_count', 0),
      'blocking_errors', v_blocking,
      'review_warnings', v_warnings,
      'items', '[]'::jsonb
    );
  END IF;

  v_total := jsonb_array_length(v_recs);
  v_bounds := v_country.config -> 'bounds';

  v_roots_col_id := 'EC-' || v_cc || '-ROOTS';
  SELECT ec.id, ec.country_code, ec.is_published, ec.recommendation_ids
  INTO v_existing_col
  FROM public.editorial_collections ec
  WHERE ec.id = v_roots_col_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(v_recs) LOOP
    v_idx := v_idx + 1;
    v_key := BTRIM(COALESCE(v_item ->> 'key', ''));
    v_is_roots := (
      jsonb_typeof(v_item -> 'mandatoryRoots') = 'boolean'
      AND (v_item ->> 'mandatoryRoots')::boolean IS TRUE
    );
    v_pillar := UPPER(BTRIM(COALESCE(v_item ->> 'pillar', '')));
    v_category := BTRIM(COALESCE(v_item ->> 'category', ''));
    v_sa_code := BTRIM(COALESCE(v_item ->> 'serviceAreaId', ''));
    v_en := COALESCE(v_item -> 'translations' -> 'en', '{}'::jsonb);
    v_title := BTRIM(COALESCE(v_en ->> 'title', ''));
    v_short := BTRIM(COALESCE(v_en ->> 'shortDescription', ''));

    IF v_is_roots THEN
      v_roots_count := v_roots_count + 1;
      IF v_key <> '' THEN
        v_incoming_roots_keys := array_append(v_incoming_roots_keys, v_key);
      END IF;
    ELSIF v_key <> '' THEN
      v_incoming_non_roots_keys := array_append(v_incoming_non_roots_keys, v_key);
    END IF;

    -- Block any attempt to smuggle publication or human-only media approval via JSON (Principle 30 & 40)
    IF v_item ?| ARRAY['is_published', 'isPublished', 'image_url', 'imageUrl', 'mediaApproval', 'media_approval', 'autoApproveMedia', 'auto_approve_media'] THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx,
        'key', v_key,
        'code', 'FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE',
        'message', 'Draft JSON may never set publication state, image_url, or human mediaApproval directly'
      ));
    END IF;

    -- Key validation & duplicate detection within payload
    IF v_key = '' OR v_key !~ ('^' || v_cc || '-[A-Za-z0-9_-]+$') THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_KEY_PREFIX', 'message', format('Key "%s" must start with "%s-"', v_key, v_cc)));
    ELSIF v_key = ANY(v_seen_keys) THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'DUPLICATE_KEY_IN_PAYLOAD', 'message', format('Duplicate key "%s" in payload', v_key)));
    ELSE
      v_seen_keys := array_append(v_seen_keys, v_key);
    END IF;

    -- Required draft fields
    IF v_title = '' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_TITLE_EN', 'message', 'translations.en.title is required'));
    END IF;
    IF v_short = '' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_SHORT_DESC_EN', 'message', 'translations.en.shortDescription is required'));
    END IF;
    IF v_category = '' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_CATEGORY', 'message', 'category is required'));
    END IF;

    -- Service Area resolution scoped strictly to target country
    v_sa_id := NULL;
    IF v_sa_code = '' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_SERVICE_AREA', 'message', 'serviceAreaId is required'));
    ELSE
      SELECT sa.id INTO v_sa_id
      FROM public.service_areas sa
      WHERE sa.country_code = v_cc
        AND (sa.code = v_sa_code OR sa.id::text = v_sa_code)
      LIMIT 1;

      IF v_sa_id IS NULL THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'UNKNOWN_SERVICE_AREA', 'message', format('serviceAreaId "%s" not found in country %s', v_sa_code, v_cc)));
      END IF;
    END IF;

    -- Coordinates & country bounds validation
    v_lat := NULL;
    v_lng := NULL;
    IF (v_item -> 'coordinates' ->> 'lat') IS NULL OR (v_item -> 'coordinates' ->> 'lng') IS NULL THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_COORDINATES', 'message', 'coordinates.lat and coordinates.lng are required'));
    ELSE
      BEGIN
        v_lat := (v_item -> 'coordinates' ->> 'lat')::double precision;
        v_lng := (v_item -> 'coordinates' ->> 'lng')::double precision;
        IF v_lat < -90 OR v_lat > 90 OR v_lng < -180 OR v_lng > 180 THEN
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_COORDINATES', 'message', 'Coordinates out of WGS84 range'));
        ELSIF v_bounds IS NOT NULL AND jsonb_typeof(v_bounds) = 'object'
              AND (v_bounds ->> 'minLat') IS NOT NULL AND (v_bounds ->> 'maxLat') IS NOT NULL
              AND (v_bounds ->> 'minLng') IS NOT NULL AND (v_bounds ->> 'maxLng') IS NOT NULL THEN
          IF v_lat < (v_bounds ->> 'minLat')::double precision
             OR v_lat > (v_bounds ->> 'maxLat')::double precision
             OR v_lng < (v_bounds ->> 'minLng')::double precision
             OR v_lng > (v_bounds ->> 'maxLng')::double precision THEN
            v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'COORDINATES_OUT_OF_COUNTRY_BOUNDS', 'message', format('Coordinates (%s, %s) outside %s bounds', v_lat, v_lng, v_cc)));
          END IF;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_COORDINATES', 'message', 'coordinates.lat/lng must be numeric'));
      END;
    END IF;

    -- Media candidate reference validation (Principle 40: stored as unapproved candidates only; reject unsafe URLs)
    v_media_arr := v_item -> 'media';
    IF v_media_arr IS NULL OR jsonb_typeof(v_media_arr) <> 'array' OR jsonb_array_length(v_media_arr) = 0 THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'PENDING_HUMAN_MEDIA_APPROVAL', 'message', 'No media candidates supplied; human media approval required before publication (Principle 40)'));
    ELSE
      FOR v_media_item IN SELECT value FROM jsonb_array_elements(v_media_arr) LOOP
        IF jsonb_typeof(v_media_item) <> 'object' THEN
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_MEDIA_CANDIDATE', 'message', 'Each media candidate must be an object'));
          CONTINUE;
        END IF;
        v_media_url := BTRIM(COALESCE(v_media_item ->> 'url', ''));
        IF v_media_url = '' OR v_media_url LIKE '%..%' OR (v_media_url !~ '^https://[^[:space:]]+$' AND v_media_url !~ '^/assets/[A-Za-z0-9_./-]+$') THEN
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
            'index', v_idx,
            'key', v_key,
            'code', 'INVALID_MEDIA_CANDIDATE_URL',
            'message', format('Unsafe or malformed media candidate URL for %s (must be https:// or /assets/...)', v_key)
          ));
        END IF;
        v_acq_method := LOWER(BTRIM(COALESCE(v_media_item ->> 'acquisitionMethod', '')));
        IF v_acq_method <> '' AND v_acq_method NOT IN ('original', 'commissioned', 'partner_supplied', 'licensed', 'public_domain', 'tourism_board') THEN
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
            'index', v_idx,
            'key', v_key,
            'code', 'INVALID_MEDIA_ACQUISITION_METHOD',
            'message', format('Unsupported acquisitionMethod "%s" for %s', v_acq_method, v_key)
          ));
        END IF;
      END LOOP;
    END IF;

    -- 7-language completeness check (non-blocking warning for drafts)
    v_missing_langs := ARRAY[]::TEXT[];
    FOREACH v_lang IN ARRAY v_canonical_langs LOOP
      v_lang_entry := COALESCE(v_item -> 'translations' -> v_lang, '{}'::jsonb);
      IF BTRIM(COALESCE(v_lang_entry ->> 'title', '')) = '' OR BTRIM(COALESCE(v_lang_entry ->> 'shortDescription', '')) = '' THEN
        v_missing_langs := array_append(v_missing_langs, v_lang);
      END IF;
    END LOOP;
    IF cardinality(v_missing_langs) = 0 THEN
      v_lang_complete_count := v_lang_complete_count + 1;
    ELSE
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
        'key', v_key,
        'code', 'INCOMPLETE_TRANSLATION_COVERAGE',
        'missing_languages', to_jsonb(v_missing_langs),
        'message', format('Missing complete title/shortDescription for languages: %s', array_to_string(v_missing_langs, ','))
      ));
    END IF;

    -- Non-blocking review warnings for optional Mood Orbit fields
    IF (v_item ->> 'coordinateX') IS NULL OR (v_item ->> 'coordinateY') IS NULL THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'MISSING_MOOD_ORBIT_COORDINATES', 'message', 'coordinateX/coordinateY omitted; category fallback will be used in draft preview'));
    END IF;
    IF (v_item -> 'energy') IS NULL OR (v_item -> 'urbanity') IS NULL OR (v_item -> 'nature') IS NULL THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'MISSING_SENSORY_CALIBRATION', 'message', 'Sensory attributes omitted; default draft preview calibration applies'));
    END IF;

    -- Check existing DB record for collision, published protection, or draft update
    v_action := 'create';
    IF v_key <> '' THEN
      SELECT r.id, r.country_code, r.is_published, r.image_url, r.metadata
      INTO v_existing
      FROM public.recommendations r
      WHERE r.source_id = v_key;

      IF FOUND THEN
        IF UPPER(BTRIM(COALESCE(v_existing.country_code, ''))) <> v_cc THEN
          v_action := 'blocked_collision';
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
            'index', v_idx,
            'key', v_key,
            'code', 'CROSS_COUNTRY_KEY_COLLISION',
            'message', format('Key "%s" already exists under country %s', v_key, v_existing.country_code)
          ));
        ELSIF v_existing.is_published = TRUE THEN
          v_action := 'blocked_published';
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
            'index', v_idx,
            'key', v_key,
            'code', 'PUBLISHED_RECORD_PROTECTED',
            'message', format('Draft import cannot overwrite published recommendation "%s"', v_key)
          ));
        ELSE
          v_action := 'update_draft';
          v_to_update := v_to_update + 1;
        END IF;
      ELSE
        v_to_create := v_to_create + 1;
      END IF;
    END IF;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'key', v_key,
      'action', v_action,
      'mandatoryRoots', v_is_roots,
      'pillar', NULLIF(v_pillar, ''),
      'serviceAreaId', v_sa_code,
      'resolvedServiceAreaUuid', v_sa_id,
      'allSevenLanguagesComplete', (cardinality(v_missing_langs) = 0)
    ));
  END LOOP;

  -- Compute authoritative post-apply distinct mandatory ROOTS keys belonging to this country
  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT k
      FROM (
        SELECT r.source_id AS k
        FROM public.recommendations r
        WHERE UPPER(BTRIM(r.country_code)) = v_cc
          AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
          AND r.source_id ~ ('^' || v_cc || '-[A-Za-z0-9_-]+$')
          AND NOT (r.source_id = ANY(v_incoming_non_roots_keys))
        UNION
        SELECT ik AS k
        FROM unnest(v_incoming_roots_keys) AS ik
        WHERE ik ~ ('^' || v_cc || '-[A-Za-z0-9_-]+$')
      ) sub
      ORDER BY k ASC
    ),
    ARRAY[]::TEXT[]
  ) INTO v_resulting_roots_keys;

  -- Check ROOTS collection published protection whenever ROOTS membership would change
  IF v_existing_col.id IS NOT NULL THEN
    IF UPPER(BTRIM(COALESCE(v_existing_col.country_code, ''))) <> v_cc
       AND (v_roots_count > 0 OR cardinality(v_resulting_roots_keys) > 0) THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'CROSS_COUNTRY_COLLECTION_COLLISION',
        'message', format('Collection %s belongs to country %s', v_roots_col_id, v_existing_col.country_code)
      ));
    ELSIF v_existing_col.is_published = TRUE
          AND (
            v_roots_count > 0
            OR v_resulting_roots_keys IS DISTINCT FROM COALESCE(v_existing_col.recommendation_ids, ARRAY[]::TEXT[])
          ) THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'PUBLISHED_COLLECTION_PROTECTED',
        'message', format('Draft import cannot overwrite published ROOTS collection "%s"', v_roots_col_id)
      ));
    END IF;
  END IF;

  -- Mode-specific ROOTS / count invariants (authoritative 5 distinct country-scoped mandatory ROOTS)
  IF v_mode = 'single_test' THEN
    IF v_roots_count < 1 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'MISSING_MANDATORY_ROOTS',
        'message', 'single_test mode requires at least 1 mandatory ROOTS recommendation'
      ));
    END IF;
    IF cardinality(v_resulting_roots_keys) > 5 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'ROOTS_COUNT_EXCEEDS_5',
        'message', format('Country %s cannot exceed 5 distinct mandatory ROOTS recommendations (resulting count: %s)', v_cc, cardinality(v_resulting_roots_keys))
      ));
    END IF;
  ELSIF v_mode = 'patch_draft' THEN
    IF v_total >= 30 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'PATCH_DRAFT_TOO_LARGE',
        'message', 'patch_draft mode supports 1..29 targeted updates; use full_30 for complete 30-item country packages'
      ));
    END IF;
    IF cardinality(v_resulting_roots_keys) > 5 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'ROOTS_COUNT_EXCEEDS_5',
        'message', format('Patch would leave country %s with %s distinct mandatory ROOTS recommendations (maximum 5 allowed in EC-%s-ROOTS)', v_cc, cardinality(v_resulting_roots_keys), v_cc)
      ));
    END IF;
  ELSIF v_mode = 'full_30' THEN
    IF v_total <> 30 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'EXPECTED_30_RECOMMENDATIONS',
        'message', format('full_30 mode requires exactly 30 recommendations, got %s', v_total)
      ));
    END IF;
    IF v_roots_count <> 5 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'EXPECTED_5_MANDATORY_ROOTS',
        'message', format('full_30 mode requires exactly 5 mandatory ROOTS recommendations, got %s', v_roots_count)
      ));
    END IF;
    IF cardinality(v_resulting_roots_keys) <> 5 AND v_roots_count = 5 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'EXISTING_EXTRA_MANDATORY_ROOTS',
        'message', format('Country %s would have %s distinct mandatory ROOTS recommendations after import; EC-%s-ROOTS must contain exactly 5 distinct mandatory ROOTS keys', v_cc, cardinality(v_resulting_roots_keys), v_cc)
      ));
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'valid', (jsonb_array_length(v_blocking) = 0),
    'country_code', v_cc,
    'import_mode', v_mode,
    'roots_collection_id', CASE WHEN cardinality(v_resulting_roots_keys) > 0 THEN v_roots_col_id ELSE NULL END,
    'summary', jsonb_build_object(
      'total', v_total,
      'to_create', v_to_create,
      'to_update', v_to_update,
      'roots_count', v_roots_count,
      'languages_complete_count', v_lang_complete_count
    ),
    'blocking_errors', v_blocking,
    'review_warnings', v_warnings,
    'items', v_items
  );
END;
$$;

ALTER FUNCTION public.idemo_preview_country_draft_import_secure(TEXT, JSONB, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_preview_country_draft_import_secure(TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_preview_country_draft_import_secure(TEXT, JSONB, TEXT) TO authenticated, service_role;

-- ============================================================================
-- 2. REFINED APPLY RPC (non-destructive 7-language merge, ROOTS collection
--    preservation on patch_draft, numeric weatherDependency, Principle 40 lock)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_apply_country_draft_import_secure(
  p_country_code TEXT,
  p_payload JSONB,
  p_import_mode TEXT DEFAULT 'single_test'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_mode TEXT := LOWER(BTRIM(COALESCE(p_import_mode, 'single_test')));
  v_preview JSONB;
  v_country RECORD;
  v_batch_id TEXT := 'draft-import-' || to_char(timezone('utc'::text, now()), 'YYYYMMDDHH24MISS') || '-' || substr(gen_random_uuid()::text, 1, 8);
  v_item JSONB;
  v_key TEXT;
  v_sa_code TEXT;
  v_sa_id UUID;
  v_en JSONB;
  v_sr JSONB;
  v_merged_translations JSONB;
  v_existing RECORD;
  v_existing_meta JSONB;
  v_new_meta JSONB;
  v_preserved_image TEXT;
  v_preserved_media_approval JSONB;
  v_preserved_editorial_decision JSONB;
  v_duration_mins INT;
  v_duration_label TEXT;
  v_travel_mins INT;
  v_travel_origin TEXT;
  v_travel_label TEXT;
  v_coord_x DOUBLE PRECISION;
  v_coord_y DOUBLE PRECISION;
  v_moods TEXT[];
  v_is_roots BOOLEAN;
  v_roots_keys TEXT[] := ARRAY[]::TEXT[];
  v_merged_roots_keys TEXT[];
  v_roots_col_id TEXT;
  v_roots_col_slug TEXT;
  v_existing_col RECORD;
  v_created_count INT := 0;
  v_updated_count INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  v_preview := public.idemo_preview_country_draft_import_secure(v_cc, p_payload, v_mode);
  IF COALESCE((v_preview ->> 'success')::boolean, FALSE) IS NOT TRUE THEN
    RETURN v_preview;
  END IF;
  IF COALESCE((v_preview ->> 'valid')::boolean, FALSE) IS NOT TRUE THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'applied', FALSE,
      'error', 'VALIDATION_FAILED',
      'country_code', v_cc,
      'blocking_errors', v_preview -> 'blocking_errors',
      'review_warnings', v_preview -> 'review_warnings'
    );
  END IF;

  SELECT c.code, c.slug, c.name_en, COALESCE(c.config, '{}'::jsonb) AS config
  INTO v_country
  FROM public.countries c
  WHERE c.code = v_cc;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_payload -> 'recommendations') LOOP
    v_key := BTRIM(v_item ->> 'key');
    v_sa_code := BTRIM(v_item ->> 'serviceAreaId');

    SELECT sa.id INTO v_sa_id
    FROM public.service_areas sa
    WHERE sa.country_code = v_cc
      AND (sa.code = v_sa_code OR sa.id::text = v_sa_code)
    LIMIT 1;

    v_is_roots := (
      jsonb_typeof(v_item -> 'mandatoryRoots') = 'boolean'
      AND (v_item ->> 'mandatoryRoots')::boolean IS TRUE
    );
    IF v_is_roots THEN
      v_roots_keys := array_append(v_roots_keys, v_key);
    END IF;

    v_duration_mins := CASE
      WHEN (v_item ->> 'recommendedVisitDuration') ~ '^\d+$' THEN (v_item ->> 'recommendedVisitDuration')::int
      ELSE NULL
    END;
    v_duration_label := COALESCE(
      NULLIF(BTRIM(COALESCE(v_item ->> 'duration', '')), ''),
      CASE
        WHEN v_duration_mins IS NOT NULL AND v_duration_mins >= 60 AND (v_duration_mins % 60) = 0
          THEN (v_duration_mins / 60)::text || CASE WHEN v_duration_mins = 60 THEN ' hour' ELSE ' hours' END
        WHEN v_duration_mins IS NOT NULL
          THEN v_duration_mins::text || ' min'
        ELSE '2 hours'
      END
    );

    v_travel_mins := CASE
      WHEN (v_item ->> 'travelTimeMinutes') ~ '^\d+$' THEN (v_item ->> 'travelTimeMinutes')::int
      ELSE NULL
    END;
    v_travel_origin := NULLIF(BTRIM(COALESCE(v_item ->> 'travelOrigin', '')), '');
    v_travel_label := COALESCE(
      NULLIF(BTRIM(COALESCE(v_item ->> 'travelTime', '')), ''),
      CASE
        WHEN v_travel_mins IS NOT NULL AND v_travel_origin IS NOT NULL
          THEN '~' || v_travel_mins::text || ' min from ' || v_travel_origin
        WHEN v_travel_mins IS NOT NULL
          THEN '~' || v_travel_mins::text || ' min'
        ELSE NULL
      END
    );

    v_coord_x := CASE
      WHEN (v_item ->> 'coordinateX') IS NOT NULL AND BTRIM(v_item ->> 'coordinateX') <> ''
        THEN (v_item ->> 'coordinateX')::double precision
      ELSE NULL
    END;
    v_coord_y := CASE
      WHEN (v_item ->> 'coordinateY') IS NOT NULL AND BTRIM(v_item ->> 'coordinateY') <> ''
        THEN (v_item ->> 'coordinateY')::double precision
      ELSE NULL
    END;

    IF v_item -> 'moods' IS NOT NULL AND jsonb_typeof(v_item -> 'moods') = 'array' THEN
      SELECT ARRAY(SELECT jsonb_array_elements_text(v_item -> 'moods')) INTO v_moods;
    ELSE
      v_moods := NULL;
    END IF;

    v_new_meta := jsonb_strip_nulls(jsonb_build_object(
      'mandatoryRoots', v_is_roots,
      'pillar', NULLIF(UPPER(BTRIM(COALESCE(v_item ->> 'pillar', ''))), ''),
      'recommendedVisitDuration', v_duration_mins,
      'travelOrigin', v_travel_origin,
      'seasonality', CASE
        WHEN LOWER(BTRIM(COALESCE(v_item ->> 'seasonality', ''))) = 'year-round' THEN 'all'
        ELSE NULLIF(BTRIM(COALESCE(v_item ->> 'seasonality', '')), '')
      END,
      'practicalInfo', CASE WHEN jsonb_typeof(v_item -> 'practicalInfo') = 'object' THEN v_item -> 'practicalInfo' ELSE NULL END,
      'website', NULLIF(BTRIM(COALESCE(v_item -> 'practicalInfo' ->> 'website', '')), ''),
      'energy', CASE WHEN jsonb_typeof(v_item -> 'energy') = 'number' THEN v_item -> 'energy' ELSE NULL END,
      'social', CASE WHEN jsonb_typeof(v_item -> 'social') = 'number' THEN v_item -> 'social' ELSE NULL END,
      'luxury', CASE WHEN jsonb_typeof(v_item -> 'luxury') = 'number' THEN v_item -> 'luxury' ELSE NULL END,
      'urbanity', CASE WHEN jsonb_typeof(v_item -> 'urbanity') = 'number' THEN v_item -> 'urbanity' ELSE NULL END,
      'nature', CASE WHEN jsonb_typeof(v_item -> 'nature') = 'number' THEN v_item -> 'nature' ELSE NULL END,
      'weatherDependency', CASE
        WHEN jsonb_typeof(v_item -> 'weatherDependency') = 'number' THEN v_item -> 'weatherDependency'
        WHEN NULLIF(BTRIM(COALESCE(v_item ->> 'weatherDependency', '')), '') IS NOT NULL THEN to_jsonb(BTRIM(v_item ->> 'weatherDependency'))
        ELSE NULL
      END,
      'budgetLevel', NULLIF(BTRIM(COALESCE(v_item ->> 'budgetLevel', '')), ''),
      'familySuitability', CASE WHEN jsonb_typeof(v_item -> 'familySuitability') = 'boolean' THEN v_item -> 'familySuitability' ELSE NULL END,
      'accessibility', CASE WHEN jsonb_typeof(v_item -> 'accessibility') = 'boolean' THEN v_item -> 'accessibility' ELSE NULL END,
      'premiumLevel', NULLIF(BTRIM(COALESCE(v_item ->> 'premiumLevel', '')), ''),
      'mediaReviewStatus', 'PENDING_HUMAN_MEDIA_APPROVAL',
      'draft_import', jsonb_build_object(
        'format', 'IDEMO-country-draft-v1',
        'batchId', v_batch_id,
        'importedBy', v_caller_id,
        'importedAt', timezone('utc'::text, now()),
        'humanityConnection', v_item -> 'humanityConnection',
        'sources', v_item -> 'sources',
        'checkedOn', v_item -> 'checkedOn',
        'editorialBrief', v_item -> 'editorialBrief',
        'reviewWarnings', COALESCE(v_item -> 'reviewWarnings', '[]'::jsonb),
        'mediaCandidates', COALESCE(v_item -> 'media', '[]'::jsonb)
      )
    ));

    SELECT r.id, r.country_code, r.is_published, r.image_url, r.metadata, r.translations
    INTO v_existing
    FROM public.recommendations r
    WHERE r.source_id = v_key
    FOR UPDATE;

    IF FOUND THEN
      IF v_existing.is_published = TRUE THEN
        RAISE EXCEPTION 'PUBLISHED_RECORD_PROTECTED: Cannot overwrite published recommendation %', v_key;
      END IF;
      IF UPPER(BTRIM(COALESCE(v_existing.country_code, ''))) <> v_cc THEN
        RAISE EXCEPTION 'CROSS_COUNTRY_KEY_COLLISION: Key % belongs to %', v_key, v_existing.country_code;
      END IF;

      -- Non-destructive language merge: incoming language objects overlay existing languages cleanly
      v_merged_translations := COALESCE(v_existing.translations, '{}'::jsonb) || COALESCE(v_item -> 'translations', '{}'::jsonb);
      v_en := COALESCE(v_merged_translations -> 'en', '{}'::jsonb);
      v_sr := COALESCE(v_merged_translations -> 'sr', '{}'::jsonb);

      v_existing_meta := COALESCE(v_existing.metadata, '{}'::jsonb);
      v_preserved_image := v_existing.image_url;
      v_preserved_media_approval := v_existing_meta -> 'mediaApproval';
      v_preserved_editorial_decision := v_existing_meta -> 'editorialDecision';

      IF v_preserved_media_approval IS NOT NULL THEN
        v_new_meta := v_new_meta
          || jsonb_build_object(
               'mediaApproval', v_preserved_media_approval,
               'mediaReviewStatus', COALESCE(v_existing_meta ->> 'mediaReviewStatus', 'HUMAN_APPROVED')
             );
      END IF;
      IF v_preserved_editorial_decision IS NOT NULL THEN
        v_new_meta := v_new_meta || jsonb_build_object('editorialDecision', v_preserved_editorial_decision);
      END IF;

      UPDATE public.recommendations
      SET
        service_area_id = v_sa_id,
        title_en = BTRIM(v_en ->> 'title'),
        title_sr = COALESCE(NULLIF(BTRIM(COALESCE(v_sr ->> 'title', '')), ''), BTRIM(v_en ->> 'title')),
        category = BTRIM(v_item ->> 'category'),
        short_description_en = BTRIM(v_en ->> 'shortDescription'),
        short_description_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'shortDescription', '')), ''),
        long_description_en = NULLIF(BTRIM(COALESCE(v_en ->> 'longDescription', '')), ''),
        long_description_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'longDescription', '')), ''),
        image_url = v_preserved_image,
        duration = v_duration_label,
        travel_time = v_travel_label,
        travel_time_minutes = v_travel_mins,
        location_en = NULLIF(BTRIM(COALESCE(v_en ->> 'location', '')), ''),
        location_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'location', '')), ''),
        estimated_cost = NULLIF(BTRIM(COALESCE(v_item ->> 'estimatedCost', '')), ''),
        preferred_transport = NULLIF(BTRIM(COALESCE(v_item ->> 'preferredTransport', '')), ''),
        latitude = (v_item -> 'coordinates' ->> 'lat')::double precision,
        longitude = (v_item -> 'coordinates' ->> 'lng')::double precision,
        best_time_to_visit_en = NULLIF(BTRIM(COALESCE(v_en ->> 'bestTimeToVisit', '')), ''),
        best_time_to_visit_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'bestTimeToVisit', '')), ''),
        insider_tip_en = NULLIF(BTRIM(COALESCE(v_en ->> 'insiderTip', '')), ''),
        insider_tip_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'insiderTip', '')), ''),
        moods = COALESCE(v_moods, moods),
        coordinate_x = COALESCE(v_coord_x, coordinate_x),
        coordinate_y = COALESCE(v_coord_y, coordinate_y),
        metadata = v_existing_meta || v_new_meta,
        translations = v_merged_translations,
        is_published = FALSE
      WHERE id = v_existing.id;

      v_updated_count := v_updated_count + 1;
    ELSE
      v_merged_translations := COALESCE(v_item -> 'translations', '{}'::jsonb);
      v_en := COALESCE(v_merged_translations -> 'en', '{}'::jsonb);
      v_sr := COALESCE(v_merged_translations -> 'sr', '{}'::jsonb);

      INSERT INTO public.recommendations (
        source_id,
        country_code,
        service_area_id,
        title_en,
        title_sr,
        category,
        short_description_en,
        short_description_sr,
        long_description_en,
        long_description_sr,
        image_url,
        duration,
        travel_time,
        travel_time_minutes,
        location_en,
        location_sr,
        estimated_cost,
        preferred_transport,
        latitude,
        longitude,
        best_time_to_visit_en,
        best_time_to_visit_sr,
        insider_tip_en,
        insider_tip_sr,
        moods,
        coordinate_x,
        coordinate_y,
        metadata,
        translations,
        is_published
      ) VALUES (
        v_key,
        v_cc,
        v_sa_id,
        BTRIM(v_en ->> 'title'),
        COALESCE(NULLIF(BTRIM(COALESCE(v_sr ->> 'title', '')), ''), BTRIM(v_en ->> 'title')),
        BTRIM(v_item ->> 'category'),
        BTRIM(v_en ->> 'shortDescription'),
        NULLIF(BTRIM(COALESCE(v_sr ->> 'shortDescription', '')), ''),
        NULLIF(BTRIM(COALESCE(v_en ->> 'longDescription', '')), ''),
        NULLIF(BTRIM(COALESCE(v_sr ->> 'longDescription', '')), ''),
        NULL,
        v_duration_label,
        v_travel_label,
        v_travel_mins,
        NULLIF(BTRIM(COALESCE(v_en ->> 'location', '')), ''),
        NULLIF(BTRIM(COALESCE(v_sr ->> 'location', '')), ''),
        NULLIF(BTRIM(COALESCE(v_item ->> 'estimatedCost', '')), ''),
        NULLIF(BTRIM(COALESCE(v_item ->> 'preferredTransport', '')), ''),
        (v_item -> 'coordinates' ->> 'lat')::double precision,
        (v_item -> 'coordinates' ->> 'lng')::double precision,
        NULLIF(BTRIM(COALESCE(v_en ->> 'bestTimeToVisit', '')), ''),
        NULLIF(BTRIM(COALESCE(v_sr ->> 'bestTimeToVisit', '')), ''),
        NULLIF(BTRIM(COALESCE(v_en ->> 'insiderTip', '')), ''),
        NULLIF(BTRIM(COALESCE(v_sr ->> 'insiderTip', '')), ''),
        v_moods,
        v_coord_x,
        v_coord_y,
        v_new_meta,
        v_merged_translations,
        FALSE
      );

      v_created_count := v_created_count + 1;
    END IF;
  END LOOP;

  -- Synchronize canonical EC-{CC}-ROOTS strictly from persisted distinct mandatory ROOTS keys for this country
  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT r.source_id
      FROM public.recommendations r
      WHERE UPPER(BTRIM(r.country_code)) = v_cc
        AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
        AND r.source_id ~ ('^' || v_cc || '-[A-Za-z0-9_-]+$')
      ORDER BY r.source_id ASC
    ),
    ARRAY[]::TEXT[]
  ) INTO v_merged_roots_keys;

  IF v_mode = 'full_30' AND cardinality(v_merged_roots_keys) <> 5 THEN
    RAISE EXCEPTION 'ROOTS_INTEGRITY_VIOLATION: EC-%-ROOTS must contain exactly 5 distinct mandatory ROOTS keys for %, found %', v_cc, v_cc, cardinality(v_merged_roots_keys);
  END IF;
  IF cardinality(v_merged_roots_keys) > 5 THEN
    RAISE EXCEPTION 'ROOTS_INTEGRITY_VIOLATION: EC-%-ROOTS cannot exceed 5 distinct mandatory ROOTS keys for %, found %', v_cc, v_cc, cardinality(v_merged_roots_keys);
  END IF;

  v_roots_col_id := 'EC-' || v_cc || '-ROOTS';
  v_roots_col_slug := LOWER(v_cc) || '-roots-foundations';

  SELECT ec.id, ec.country_code, ec.is_published, ec.hero_image, ec.recommendation_ids
  INTO v_existing_col
  FROM public.editorial_collections ec
  WHERE ec.id = v_roots_col_id
  FOR UPDATE;

  IF cardinality(v_merged_roots_keys) > 0 OR v_existing_col.id IS NOT NULL THEN
    INSERT INTO public.editorial_pillars (code, sort_order, translations, is_active)
    VALUES ('roots', 10, '{"en":{"label":"Roots"}}'::jsonb, TRUE)
    ON CONFLICT (code) DO NOTHING;

    IF v_existing_col.id IS NOT NULL THEN
      IF UPPER(BTRIM(COALESCE(v_existing_col.country_code, ''))) <> v_cc THEN
        RAISE EXCEPTION 'CROSS_COUNTRY_COLLECTION_COLLISION: Collection % belongs to %', v_roots_col_id, v_existing_col.country_code;
      END IF;
      IF v_existing_col.is_published = TRUE AND v_existing_col.recommendation_ids IS DISTINCT FROM v_merged_roots_keys THEN
        RAISE EXCEPTION 'PUBLISHED_COLLECTION_PROTECTED: Cannot overwrite published collection %', v_roots_col_id;
      END IF;

      IF v_existing_col.is_published = FALSE THEN
        UPDATE public.editorial_collections
        SET
          recommendation_ids = v_merged_roots_keys,
          is_published = FALSE,
          updated_at = timezone('utc'::text, now())
        WHERE id = v_roots_col_id;
      END IF;
    ELSE
      INSERT INTO public.editorial_collections (
        id,
        country_code,
        slug,
        category,
        presentation_mode,
        sort_order,
        hero_image,
        recommendation_ids,
        translations,
        is_published
      ) VALUES (
        v_roots_col_id,
        v_cc,
        v_roots_col_slug,
        'Heritage & Roots',
        'curated_selection',
        10,
        COALESCE(NULLIF(BTRIM(COALESCE(v_country.config ->> 'wheelImage', '')), ''), '/assets/countries/serbia.jpg'),
        v_merged_roots_keys,
        jsonb_build_object(
          'en', jsonb_build_object(
            'title', v_country.name_en || ' Roots — Foundational Heritage',
            'subtitle', 'Draft ROOTS editorial collection (pending curation & human media approval)',
            'introduction', 'Auto-linked draft ROOTS collection generated from IDEMO-country-draft-v1 import.'
          )
        ),
        FALSE
      );
    END IF;

    INSERT INTO public.editorial_collection_pillars (collection_id, pillar_code)
    VALUES (v_roots_col_id, 'roots')
    ON CONFLICT (collection_id, pillar_code) DO NOTHING;
  ELSE
    v_roots_col_id := NULL;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    v_caller_id,
    'super_admin',
    'COUNTRY_DRAFT_IMPORT_APPLIED',
    'country',
    v_cc,
    'success',
    jsonb_build_object(
      'format', 'IDEMO-country-draft-v1',
      'batch_id', v_batch_id,
      'import_mode', v_mode,
      'created', v_created_count,
      'updated', v_updated_count,
      'roots_collection_id', v_roots_col_id,
      'roots_keys', COALESCE(v_merged_roots_keys, v_roots_keys)
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'applied', TRUE,
    'country_code', v_cc,
    'import_mode', v_mode,
    'batch_id', v_batch_id,
    'created', v_created_count,
    'updated', v_updated_count,
    'roots_collection_id', v_roots_col_id,
    'review_warnings', v_preview -> 'review_warnings'
  );
END;
$$;

ALTER FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) TO authenticated, service_role;

-- ============================================================================
-- POSTFLIGHT — Verify zero anon EXECUTE on refined RPCs
-- ============================================================================
DO $$
BEGIN
  IF has_function_privilege('anon', 'public.idemo_preview_country_draft_import_secure(text,jsonb,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT FAILED: anon has EXECUTE on idemo_preview_country_draft_import_secure';
  END IF;
  IF has_function_privilege('anon', 'public.idemo_apply_country_draft_import_secure(text,jsonb,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT FAILED: anon has EXECUTE on idemo_apply_country_draft_import_secure';
  END IF;
END;
$$;

COMMIT;
