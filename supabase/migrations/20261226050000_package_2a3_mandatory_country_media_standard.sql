-- ============================================================================
-- IDEMO — Package 2A.3 Mandatory Country Media Standard
-- Governance Version: 1.2 (Principle 40 — Human-Only Media Change Authority)
--
-- Scope (Additive, Backward-Compatible, Preserves Existing Live Countries):
--   1. public.idemo_evaluate_country_media_standard_internal(p_country_code)
--      Authoritative server-side evaluator enforcing universally for future
--      countries:
--        - At least 30 distinct, location-accurate hero photographs
--        - Coverage of all 5 mandatory ROOTS recommendations (5/5)
--        - Verified provenance and usage rights per approved photograph
--        - Explicit human approval per photograph (Principle 40)
--        - Zero placeholder/stock URLs, zero duplicate images within the
--          country, zero foreign-country imagery (by path or cross-country reuse)
--   2. public.idemo_evaluate_country_media_standard_secure(p_country_code)
--      Authenticated, country-scoped RPC wrapper (revoked from PUBLIC & anon).
--   3. public.idemo_get_country_readiness_summary_secure(p_country_code)
--      Additive extension preserving all existing fields while returning
--      approved photo progress (e.g. 18/30), ROOTS media coverage (e.g. 3/5),
--      violation breakdowns, activation readiness boolean, and the exact list
--      of missing/non-compliant photographs.
--   4. public.idemo_enforce_country_activation_media_standard()
--      BEFORE UPDATE trigger on public.countries blocking transition to LIVE
--      for any future country (excluding existing live countries RS, ME, HR, HU)
--      unless the Mandatory Country Media Standard + ROOTS collection integrity
--      are 100% satisfied. Allows incomplete STUDIO_DRAFT / PLANNED countries.
--   5. public.idemo_enforce_future_country_rec_media_standard()
--      BEFORE INSERT OR UPDATE OF is_published trigger on public.recommendations
--      allowing incomplete private drafts (is_published = FALSE) while blocking
--      individual recommendation publication in future countries unless its hero
--      photograph is non-placeholder, non-duplicate, non-foreign, provenance-
--      verified, and explicitly human-approved (Principle 40).
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. INTERNAL HELPER: Evaluate single recommendation media compliance
--    Strictly private (revoked from PUBLIC, anon, authenticated).
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_evaluate_single_rec_media_internal(
  p_country_code TEXT,
  p_country_slug TEXT,
  p_country_name_en TEXT,
  p_source_id TEXT,
  p_image_url TEXT,
  p_metadata JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_slug TEXT := LOWER(BTRIM(COALESCE(p_country_slug, '')));
  v_name_slug TEXT := LOWER(regexp_replace(BTRIM(COALESCE(p_country_name_en, '')), '[^a-zA-Z0-9]+', '-', 'g'));
  v_raw_url TEXT := BTRIM(COALESCE(p_image_url, ''));
  v_norm_url TEXT := LOWER(regexp_replace(regexp_replace(v_raw_url, '[?#].*$', ''), '/+$', ''));
  v_meta JSONB := COALESCE(p_metadata, '{}'::jsonb);
  v_ma JSONB := CASE WHEN jsonb_typeof(v_meta -> 'mediaApproval') = 'object' THEN v_meta -> 'mediaApproval' ELSE '{}'::jsonb END;
  v_mp JSONB := CASE WHEN jsonb_typeof(v_meta -> 'mediaProvenance') = 'object' THEN v_meta -> 'mediaProvenance' ELSE '{}'::jsonb END;

  v_has_valid_url BOOLEAN := FALSE;
  v_is_placeholder BOOLEAN := FALSE;
  v_is_foreign BOOLEAN := FALSE;
  v_is_duplicate BOOLEAN := FALSE;
  v_has_human_approval BOOLEAN := FALSE;
  v_has_provenance_rights BOOLEAN := FALSE;

  v_approved_url_norm TEXT := '';
  v_license TEXT := '';
  v_provenance TEXT := '';
  v_loc_cc TEXT := '';
  v_dup_count INT := 0;
  v_other_country_hit BOOLEAN := FALSE;
  v_known_slug TEXT;
  v_known_slugs TEXT[] := ARRAY[
    'serbia', 'montenegro', 'croatia', 'hungary', 'spain', 'italy',
    'france', 'greece', 'portugal', 'austria', 'slovenia', 'germany',
    'switzerland', 'turkey', 'albania', 'bosnia', 'bulgaria', 'romania',
    'poland', 'czechia', 'slovakia', 'morocco', 'japan', 'iceland',
    'norway', 'sweden', 'scotland', 'ireland', 'england', 'malta', 'cyprus'
  ];

  v_issue_code TEXT := NULL;
  v_issue_summary TEXT := NULL;
BEGIN
  -- 1. Valid non-empty URL check (reject empty, unsafe schemes, malformed /.webp)
  IF v_raw_url <> ''
     AND v_norm_url !~* '^(javascript:|data:|vbscript:|file:)'
     AND v_norm_url !~ '/\.(webp|jpg|jpeg|png|avif|gif|svg)$'
     AND (
       v_norm_url ~* '^https?://[^[:space:]]+'
       OR v_norm_url ~ '^/[a-z0-9._~/%-]+$'
       OR v_norm_url ~ '^recommendation-media/[a-z0-9._~/%-]+$'
     )
  THEN
    v_has_valid_url := TRUE;
  END IF;

  IF NOT v_has_valid_url THEN
    RETURN jsonb_build_object(
      'compliant', FALSE,
      'normalized_url', '',
      'has_valid_url', FALSE,
      'is_placeholder', FALSE,
      'is_foreign', FALSE,
      'is_duplicate', FALSE,
      'has_human_approval', FALSE,
      'has_provenance_rights', FALSE,
      'issue_code', 'MISSING_PHOTO',
      'issue_summary', 'Missing hero photograph'
    );
  END IF;

  -- 2. Placeholder / unapproved stock imagery check
  IF v_norm_url ~* '(placeholder|via\.placeholder|placehold\.co|dummyimage|picsum\.photos|lorempixel|loremflickr|unsplash\.com|images\.unsplash|pexels\.com|pixabay\.com|shutterstock|gettyimages|istockphoto|stock-photo|stock_photo|default-hero|default_hero|sample-image|sample_image|no-image|no_image|coming-soon|coming_soon|example\.com|/todo|/tbd)'
     OR LOWER(COALESCE(v_ma ->> 'isPlaceholder', v_meta ->> 'isPlaceholder', 'false')) = 'true'
  THEN
    v_is_placeholder := TRUE;
  END IF;

  -- 3. Foreign-country or location-inaccurate imagery check
  -- 3a. Explicit metadata contradiction
  v_loc_cc := UPPER(BTRIM(COALESCE(v_ma ->> 'locationCountryCode', v_mp ->> 'countryCode', '')));
  IF (v_loc_cc <> '' AND v_loc_cc <> v_cc)
     OR LOWER(COALESCE(v_ma ->> 'locationAccurate', v_mp ->> 'locationAccurate', 'true')) = 'false'
  THEN
    v_is_foreign := TRUE;
  END IF;

  -- 3b. Path segment referencing another registered country's slug or name
  IF NOT v_is_foreign THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.countries c2
      WHERE UPPER(BTRIM(c2.code)) <> v_cc
        AND (
          (
            COALESCE(BTRIM(c2.slug), '') <> ''
            AND LOWER(BTRIM(c2.slug)) <> v_slug
            AND v_norm_url ~ ('(^|/)(assets/countries/|countries/)?' || LOWER(BTRIM(c2.slug)) || '(/|$)')
          )
          OR (
            LENGTH(BTRIM(COALESCE(c2.name_en, ''))) >= 4
            AND LOWER(regexp_replace(BTRIM(c2.name_en), '[^a-zA-Z0-9]+', '-', 'g')) <> v_name_slug
            AND v_norm_url ~ ('(^|/)(assets/countries/|countries/)?' || LOWER(regexp_replace(BTRIM(c2.name_en), '[^a-zA-Z0-9]+', '-', 'g')) || '(/|$)')
          )
        )
    ) INTO v_other_country_hit;

    IF v_other_country_hit THEN
      v_is_foreign := TRUE;
    END IF;
  END IF;

  -- 3c. Path segment referencing known foreign country slugs even if not yet registered
  IF NOT v_is_foreign THEN
    FOREACH v_known_slug IN ARRAY v_known_slugs LOOP
      IF v_known_slug <> v_slug AND v_known_slug <> v_name_slug THEN
        IF v_norm_url ~ ('(^|/)(assets/countries/|countries/)' || v_known_slug || '(/|$)') THEN
          v_is_foreign := TRUE;
          EXIT;
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- 3d. Cross-country image URL reuse (exact normalized URL already owned by another country)
  IF NOT v_is_foreign THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.recommendations r_other
      WHERE UPPER(BTRIM(r_other.country_code)) <> v_cc
        AND r_other.image_url IS NOT NULL
        AND BTRIM(r_other.image_url) <> ''
        AND LOWER(regexp_replace(regexp_replace(BTRIM(r_other.image_url), '[?#].*$', ''), '/+$', '')) = v_norm_url
    ) INTO v_other_country_hit;

    IF v_other_country_hit THEN
      v_is_foreign := TRUE;
    END IF;
  END IF;

  -- 4. Duplicate image check within the same country
  SELECT COUNT(*)::int
  INTO v_dup_count
  FROM public.recommendations r_same
  WHERE UPPER(BTRIM(r_same.country_code)) = v_cc
    AND r_same.source_id IS DISTINCT FROM p_source_id
    AND r_same.image_url IS NOT NULL
    AND BTRIM(r_same.image_url) <> ''
    AND LOWER(regexp_replace(regexp_replace(BTRIM(r_same.image_url), '[?#].*$', ''), '/+$', '')) = v_norm_url;

  IF v_dup_count > 0 THEN
    v_is_duplicate := TRUE;
  END IF;

  -- 5. Explicit human approval check (Principle 40)
  v_approved_url_norm := LOWER(regexp_replace(regexp_replace(BTRIM(COALESCE(v_ma ->> 'approvedImageUrl', '')), '[?#].*$', ''), '/+$', ''));

  IF (
    LOWER(BTRIM(COALESCE(v_ma ->> 'status', ''))) = 'approved'
    AND BTRIM(COALESCE(v_ma ->> 'approvingHuman', '')) <> ''
    AND BTRIM(COALESCE(v_ma ->> 'approvalTimestamp', '')) <> ''
    AND v_approved_url_norm <> ''
    AND v_approved_url_norm = v_norm_url
  ) OR (
    UPPER(BTRIM(COALESCE(v_meta ->> 'mediaReviewStatus', ''))) = 'HUMAN_APPROVED'
    AND BTRIM(COALESCE(v_meta ->> 'mediaApprovedBy', '')) <> ''
    AND BTRIM(COALESCE(v_meta ->> 'mediaApprovedAt', '')) <> ''
  ) THEN
    v_has_human_approval := TRUE;
  END IF;

  -- 6. Verified provenance and usage rights check
  v_license := COALESCE(
    NULLIF(BTRIM(v_ma ->> 'licenseType'), ''),
    NULLIF(BTRIM(v_ma ->> 'licenceType'), ''),
    NULLIF(BTRIM(v_ma ->> 'usageRights'), ''),
    NULLIF(BTRIM(v_mp ->> 'licenseType'), ''),
    NULLIF(BTRIM(v_mp ->> 'licenceType'), ''),
    NULLIF(BTRIM(v_mp ->> 'usageRights'), ''),
    NULLIF(BTRIM(v_meta ->> 'mediaLicense'), ''),
    NULLIF(BTRIM(v_meta ->> 'licenseType'), ''),
    ''
  );

  v_provenance := COALESCE(
    NULLIF(BTRIM(v_ma ->> 'provenanceSource'), ''),
    NULLIF(BTRIM(v_ma ->> 'acquisitionMethod'), ''),
    NULLIF(BTRIM(v_ma ->> 'attributionText'), ''),
    NULLIF(BTRIM(v_ma ->> 'sourceUrl'), ''),
    NULLIF(BTRIM(v_ma ->> 'photographerCredit'), ''),
    NULLIF(BTRIM(v_mp ->> 'provenanceSource'), ''),
    NULLIF(BTRIM(v_mp ->> 'acquisitionMethod'), ''),
    NULLIF(BTRIM(v_mp ->> 'source'), ''),
    NULLIF(BTRIM(v_mp ->> 'sourceUrl'), ''),
    NULLIF(BTRIM(v_mp ->> 'attributionText'), ''),
    NULLIF(BTRIM(v_meta ->> 'mediaSource'), ''),
    NULLIF(BTRIM(v_meta ->> 'mediaProvenance'), ''),
    ''
  );

  IF v_license <> ''
     AND v_provenance <> ''
     AND LOWER(COALESCE(v_ma ->> 'rightsVerified', v_mp ->> 'rightsVerified', 'true')) <> 'false'
  THEN
    v_has_provenance_rights := TRUE;
  END IF;

  -- Determine primary actionable issue code (deterministic precedence)
  IF v_is_placeholder THEN
    v_issue_code := 'PLACEHOLDER_IMAGE';
    v_issue_summary := 'Placeholder or generic stock photograph is not permitted';
  ELSIF v_is_foreign THEN
    v_issue_code := 'FOREIGN_COUNTRY_IMAGE';
    v_issue_summary := 'Foreign-country or location-inaccurate photograph detected';
  ELSIF v_is_duplicate THEN
    v_issue_code := 'DUPLICATE_IMAGE';
    v_issue_summary := 'Duplicate photograph shared with another recommendation';
  ELSIF NOT v_has_human_approval THEN
    v_issue_code := 'MISSING_HUMAN_APPROVAL';
    v_issue_summary := 'Awaiting explicit human approval (Principle 40)';
  ELSIF NOT v_has_provenance_rights THEN
    v_issue_code := 'MISSING_PROVENANCE_RIGHTS';
    v_issue_summary := 'Missing verified provenance or usage rights record';
  END IF;

  RETURN jsonb_build_object(
    'compliant', (v_issue_code IS NULL),
    'normalized_url', v_norm_url,
    'has_valid_url', TRUE,
    'is_placeholder', v_is_placeholder,
    'is_foreign', v_is_foreign,
    'is_duplicate', v_is_duplicate,
    'has_human_approval', v_has_human_approval,
    'has_provenance_rights', v_has_provenance_rights,
    'issue_code', v_issue_code,
    'issue_summary', v_issue_summary
  );
END;
$$;

ALTER FUNCTION public.idemo_evaluate_single_rec_media_internal(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_evaluate_single_rec_media_internal(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_evaluate_single_rec_media_internal(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;

-- ============================================================================
-- 2. INTERNAL EVALUATOR: Country-wide Mandatory Media Standard Summary
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_evaluate_country_media_standard_internal(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_country RECORD;
  v_rec RECORD;
  v_eval JSONB;

  v_required_count CONSTANT INT := 30;
  v_required_roots CONSTANT INT := 5;

  v_total_recs INT := 0;
  v_approved_count INT := 0;
  v_approved_urls TEXT[] := ARRAY[]::TEXT[];
  v_approved_distinct_count INT := 0;
  v_roots_total INT := 0;
  v_roots_approved_count INT := 0;

  v_missing_url_count INT := 0;
  v_placeholder_count INT := 0;
  v_foreign_country_count INT := 0;
  v_duplicate_count INT := 0;
  v_missing_human_approval_count INT := 0;
  v_missing_provenance_count INT := 0;
  v_non_compliant_count INT := 0;

  v_missing_list JSONB := '[]'::jsonb;
  v_blocking_reasons JSONB := '[]'::jsonb;
  v_is_mandatory_root BOOLEAN := FALSE;
  v_media_ready BOOLEAN := FALSE;
BEGIN
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  SELECT c.code, c.slug, c.name_en, c.public_launch_status
  INTO v_country
  FROM public.countries c
  WHERE UPPER(BTRIM(c.code)) = v_cc
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', TRUE,
      'country_exists', FALSE,
      'country_code', v_cc,
      'required_approved_media_count', v_required_count,
      'approved_media_count', 0,
      'approved_distinct_media_count', 0,
      'roots_approved_media_count', 0,
      'non_compliant_media_count', 0,
      'media_missing_url_count', 0,
      'media_placeholder_count', 0,
      'media_foreign_country_count', 0,
      'media_duplicate_count', 0,
      'media_missing_human_approval_count', 0,
      'media_missing_provenance_count', 0,
      'country_activation_media_ready', FALSE,
      'missing_media_recommendations', '[]'::jsonb,
      'media_standard_blocking_reasons', jsonb_build_array('Country profile not found')
    );
  END IF;

  FOR v_rec IN
    SELECT
      r.source_id,
      COALESCE(NULLIF(BTRIM(r.title_en), ''), NULLIF(BTRIM(r.title_sr), ''), r.source_id) AS display_title,
      r.image_url,
      COALESCE(r.metadata, '{}'::jsonb) AS metadata
    FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = v_cc
    ORDER BY
      CASE WHEN LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true' THEN 0 ELSE 1 END,
      r.source_id ASC
  LOOP
    v_total_recs := v_total_recs + 1;
    v_is_mandatory_root := (LOWER(COALESCE(v_rec.metadata ->> 'mandatoryRoots', 'false')) = 'true');
    IF v_is_mandatory_root THEN
      v_roots_total := v_roots_total + 1;
    END IF;

    v_eval := public.idemo_evaluate_single_rec_media_internal(
      v_cc,
      v_country.slug,
      v_country.name_en,
      v_rec.source_id,
      v_rec.image_url,
      v_rec.metadata
    );

    IF COALESCE((v_eval ->> 'has_valid_url')::boolean, FALSE) = FALSE THEN
      v_missing_url_count := v_missing_url_count + 1;
    END IF;
    IF COALESCE((v_eval ->> 'is_placeholder')::boolean, FALSE) = TRUE THEN
      v_placeholder_count := v_placeholder_count + 1;
    END IF;
    IF COALESCE((v_eval ->> 'is_foreign')::boolean, FALSE) = TRUE THEN
      v_foreign_country_count := v_foreign_country_count + 1;
    END IF;
    IF COALESCE((v_eval ->> 'is_duplicate')::boolean, FALSE) = TRUE THEN
      v_duplicate_count := v_duplicate_count + 1;
    END IF;
    IF COALESCE((v_eval ->> 'has_valid_url')::boolean, FALSE) = TRUE
       AND COALESCE((v_eval ->> 'has_human_approval')::boolean, FALSE) = FALSE THEN
      v_missing_human_approval_count := v_missing_human_approval_count + 1;
    END IF;
    IF COALESCE((v_eval ->> 'has_valid_url')::boolean, FALSE) = TRUE
       AND COALESCE((v_eval ->> 'has_provenance_rights')::boolean, FALSE) = FALSE THEN
      v_missing_provenance_count := v_missing_provenance_count + 1;
    END IF;

    IF COALESCE((v_eval ->> 'compliant')::boolean, FALSE) = TRUE THEN
      v_approved_count := v_approved_count + 1;
      v_approved_urls := array_append(v_approved_urls, v_eval ->> 'normalized_url');
      IF v_is_mandatory_root THEN
        v_roots_approved_count := v_roots_approved_count + 1;
      END IF;
    ELSE
      v_non_compliant_count := v_non_compliant_count + 1;
      IF jsonb_array_length(v_missing_list) < 60 THEN
        v_missing_list := v_missing_list || jsonb_build_array(
          jsonb_build_object(
            'source_id', v_rec.source_id,
            'title_en', v_rec.display_title,
            'mandatory_roots', v_is_mandatory_root,
            'issue_code', v_eval ->> 'issue_code',
            'issue_summary', v_eval ->> 'issue_summary'
          )
        );
      END IF;
    END IF;
  END LOOP;

  SELECT COUNT(DISTINCT u)::int
  INTO v_approved_distinct_count
  FROM unnest(v_approved_urls) AS u
  WHERE u IS NOT NULL AND u <> '';

  -- Build concise, human-actionable blocking reasons
  IF v_approved_distinct_count < v_required_count THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format(
        'Approved distinct hero photographs: %s/%s required before activation',
        v_approved_distinct_count,
        v_required_count
      )
    );
  END IF;

  IF v_roots_approved_count < v_required_roots THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format(
        'Mandatory Roots hero photo coverage: %s/%s approved',
        v_roots_approved_count,
        v_required_roots
      )
    );
  END IF;

  IF v_placeholder_count > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format('%s placeholder or stock photograph(s) detected', v_placeholder_count)
    );
  END IF;

  IF v_duplicate_count > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format('%s duplicate photograph reference(s) detected within %s', v_duplicate_count, v_cc)
    );
  END IF;

  IF v_foreign_country_count > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format('%s foreign-country or location-inaccurate photograph(s) detected', v_foreign_country_count)
    );
  END IF;

  IF v_missing_human_approval_count > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format('%s photograph(s) awaiting explicit human approval (Principle 40)', v_missing_human_approval_count)
    );
  END IF;

  IF v_missing_provenance_count > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format('%s photograph(s) missing verified provenance or usage rights', v_missing_provenance_count)
    );
  END IF;

  v_media_ready := (
    v_approved_distinct_count >= v_required_count
    AND v_roots_total = v_required_roots
    AND v_roots_approved_count = v_required_roots
    AND v_placeholder_count = 0
    AND v_foreign_country_count = 0
    AND v_duplicate_count = 0
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_exists', TRUE,
    'country_code', v_country.code,
    'total_recommendations', v_total_recs,
    'required_approved_media_count', v_required_count,
    'approved_media_count', v_approved_count,
    'approved_distinct_media_count', v_approved_distinct_count,
    'roots_approved_media_count', v_roots_approved_count,
    'non_compliant_media_count', v_non_compliant_count,
    'media_missing_url_count', v_missing_url_count,
    'media_placeholder_count', v_placeholder_count,
    'media_foreign_country_count', v_foreign_country_count,
    'media_duplicate_count', v_duplicate_count,
    'media_missing_human_approval_count', v_missing_human_approval_count,
    'media_missing_provenance_count', v_missing_provenance_count,
    'country_activation_media_ready', v_media_ready,
    'missing_media_recommendations', v_missing_list,
    'media_standard_blocking_reasons', v_blocking_reasons
  );
END;
$$;

ALTER FUNCTION public.idemo_evaluate_country_media_standard_internal(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_evaluate_country_media_standard_internal(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_evaluate_country_media_standard_internal(TEXT) TO service_role;

-- ============================================================================
-- 3. PUBLIC AUTHENTICATED RPC: Country Media Standard Evaluation
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_evaluate_country_media_standard_secure(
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

  RETURN public.idemo_evaluate_country_media_standard_internal(v_cc);
END;
$$;

ALTER FUNCTION public.idemo_evaluate_country_media_standard_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_evaluate_country_media_standard_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_evaluate_country_media_standard_secure(TEXT) TO authenticated, service_role;

-- ============================================================================
-- 4. EXTEND AUTHORITATIVE READINESS RPC (Additive, Preserves Existing Contract)
-- ============================================================================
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
  v_media JSONB := '{}'::jsonb;
  v_media_ready BOOLEAN := FALSE;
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
    COUNT(*) FILTER (
      WHERE LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    )::int
  INTO
    v_rec_total,
    v_rec_draft,
    v_rec_published,
    v_mandatory_roots_count
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = v_cc;

  -- Authoritative Mandatory Country Media Standard evaluation
  v_media := public.idemo_evaluate_country_media_standard_internal(v_cc);
  v_rec_missing_media := COALESCE((v_media ->> 'non_compliant_media_count')::int, v_rec_total);

  -- Strictly inspect canonical EC-{CC}-ROOTS collection and verify every member key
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

  v_media_ready := (
    COALESCE((v_media ->> 'country_activation_media_ready')::boolean, FALSE)
    AND v_roots_col_integrity_valid
  );

  -- Strictly persisted confirmed studio_country_access counts (pending/sent/cancelled NEVER included)
  SELECT
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL)::int,
    COUNT(*) FILTER (WHERE sca.is_active = FALSE)::int,
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL AND sca.can_publish_public = TRUE)::int
  INTO v_team_active, v_team_revoked, v_team_pub_enabled
  FROM public.studio_country_access sca
  JOIN auth.users u ON u.id = sca.auth_user_id
  WHERE UPPER(BTRIM(sca.country_code)) = v_cc;

  -- Separately count persisted 'sent' invitations strictly from private idemo_internal store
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
    'team_publishing_enabled_count', v_team_pub_enabled,
    -- Additive Mandatory Country Media Standard fields
    'required_approved_media_count', COALESCE((v_media ->> 'required_approved_media_count')::int, 30),
    'approved_media_count', COALESCE((v_media ->> 'approved_media_count')::int, 0),
    'approved_distinct_media_count', COALESCE((v_media ->> 'approved_distinct_media_count')::int, 0),
    'roots_approved_media_count', COALESCE((v_media ->> 'roots_approved_media_count')::int, 0),
    'media_missing_url_count', COALESCE((v_media ->> 'media_missing_url_count')::int, 0),
    'media_placeholder_count', COALESCE((v_media ->> 'media_placeholder_count')::int, 0),
    'media_foreign_country_count', COALESCE((v_media ->> 'media_foreign_country_count')::int, 0),
    'media_duplicate_count', COALESCE((v_media ->> 'media_duplicate_count')::int, 0),
    'media_missing_human_approval_count', COALESCE((v_media ->> 'media_missing_human_approval_count')::int, 0),
    'media_missing_provenance_count', COALESCE((v_media ->> 'media_missing_provenance_count')::int, 0),
    'country_activation_media_ready', v_media_ready,
    'missing_media_recommendations', COALESCE(v_media -> 'missing_media_recommendations', '[]'::jsonb),
    'media_standard_blocking_reasons', COALESCE(v_media -> 'media_standard_blocking_reasons', '[]'::jsonb)
  );
END;
$$;

ALTER FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) TO authenticated, service_role;

-- ============================================================================
-- 5. SERVER-SIDE COUNTRY ACTIVATION GUARD (BEFORE UPDATE ON public.countries)
--    Blocks STUDIO_DRAFT / PLANNED -> LIVE transition for all future countries
--    until the Mandatory Country Media Standard + canonical ROOTS collection
--    are 100% satisfied. Preserves existing live countries (RS, ME, HR, HU)
--    and never blocks private draft preparation.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_enforce_country_activation_media_standard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(BTRIM(COALESCE(NEW.code, '')));
  v_new_status TEXT := UPPER(BTRIM(COALESCE(NEW.public_launch_status, '')));
  v_old_status TEXT := UPPER(BTRIM(COALESCE(OLD.public_launch_status, '')));
  v_media JSONB;
  v_roots_col_ids TEXT[] := ARRAY[]::TEXT[];
  v_roots_valid_count INT := 0;
  v_roots_integrity_ok BOOLEAN := FALSE;
  v_reasons TEXT := '';
BEGIN
  -- Only enforce on transition INTO 'LIVE' for future (non-legacy) countries
  IF v_new_status <> 'LIVE' OR v_old_status = 'LIVE' THEN
    RETURN NEW;
  END IF;

  -- Preserve existing live countries (RS, ME, HR, HU) untouched
  IF v_cc IN ('RS', 'ME', 'HR', 'HU') THEN
    RETURN NEW;
  END IF;

  v_media := public.idemo_evaluate_country_media_standard_internal(v_cc);

  -- Verify canonical EC-{CC}-ROOTS collection integrity as well
  SELECT COALESCE(ec.recommendation_ids, ARRAY[]::TEXT[])
  INTO v_roots_col_ids
  FROM public.editorial_collections ec
  WHERE ec.id = 'EC-' || v_cc || '-ROOTS'
    AND UPPER(BTRIM(ec.country_code)) = v_cc
  LIMIT 1;

  IF FOUND AND COALESCE(array_length(v_roots_col_ids, 1), 0) = 5 THEN
    SELECT COUNT(DISTINCT k)::int
    INTO v_roots_valid_count
    FROM unnest(v_roots_col_ids) AS k
    WHERE EXISTS (
      SELECT 1
      FROM public.recommendations r
      WHERE r.source_id = k
        AND UPPER(BTRIM(r.country_code)) = v_cc
        AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    );
    v_roots_integrity_ok := (v_roots_valid_count = 5);
  END IF;

  IF COALESCE((v_media ->> 'country_activation_media_ready')::boolean, FALSE) IS NOT TRUE
     OR v_roots_integrity_ok IS NOT TRUE
  THEN
    SELECT string_agg(elem, '; ')
    INTO v_reasons
    FROM jsonb_array_elements_text(COALESCE(v_media -> 'media_standard_blocking_reasons', '[]'::jsonb)) AS elem;

    IF v_roots_integrity_ok IS NOT TRUE THEN
      v_reasons := COALESCE(NULLIF(v_reasons, '') || '; ', '') ||
        format('Canonical EC-%s-ROOTS collection must contain all 5 verified mandatory ROOTS', v_cc);
    END IF;

    RAISE EXCEPTION
      USING
        ERRCODE = 'P0001',
        MESSAGE = format(
          'COUNTRY_ACTIVATION_BLOCKED_MEDIA_STANDARD: Country %s cannot be activated (LIVE) until Mandatory Country Media Standard is met (%s/30 distinct approved hero photographs, %s/5 mandatory Roots covered). Blockers: %s',
          v_cc,
          COALESCE((v_media ->> 'approved_distinct_media_count')::int, 0),
          COALESCE((v_media ->> 'roots_approved_media_count')::int, 0),
          COALESCE(NULLIF(v_reasons, ''), 'Incomplete approved country photography')
        );
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.idemo_enforce_country_activation_media_standard() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_enforce_country_activation_media_standard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_idemo_enforce_country_activation_media_standard ON public.countries;
CREATE TRIGGER trg_idemo_enforce_country_activation_media_standard
  BEFORE UPDATE OF public_launch_status ON public.countries
  FOR EACH ROW
  EXECUTE FUNCTION public.idemo_enforce_country_activation_media_standard();

-- ============================================================================
-- 6. SERVER-SIDE RECOMMENDATION PUBLICATION MEDIA GUARD (Future Countries)
--    Allows incomplete private drafts (is_published = FALSE) freely.
--    Blocks publishing an individual future-country recommendation unless its
--    hero photograph satisfies Principle 40 human approval, provenance/rights,
--    and no placeholder/duplicate/foreign imagery rules.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_enforce_future_country_rec_media_standard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(BTRIM(COALESCE(NEW.country_code, '')));
  v_country RECORD;
  v_eval JSONB;
BEGIN
  -- Always allow private drafts (is_published = FALSE)
  IF COALESCE(NEW.is_published, FALSE) = FALSE THEN
    RETURN NEW;
  END IF;

  -- Preserve existing live countries (RS, ME, HR, HU) untouched
  IF v_cc IN ('RS', 'ME', 'HR', 'HU') OR v_cc = '' THEN
    RETURN NEW;
  END IF;

  SELECT c.slug, c.name_en
  INTO v_country
  FROM public.countries c
  WHERE UPPER(BTRIM(c.code)) = v_cc
  LIMIT 1;

  v_eval := public.idemo_evaluate_single_rec_media_internal(
    v_cc,
    COALESCE(v_country.slug, LOWER(v_cc)),
    COALESCE(v_country.name_en, v_cc),
    NEW.source_id,
    NEW.image_url,
    NEW.metadata
  );

  IF COALESCE((v_eval ->> 'compliant')::boolean, FALSE) IS NOT TRUE THEN
    RAISE EXCEPTION
      USING
        ERRCODE = 'P0001',
        MESSAGE = format(
          'RECOMMENDATION_PUBLICATION_BLOCKED_MEDIA_STANDARD: Recommendation %s (%s) cannot be published until its hero photograph meets IDEMO Media Standard [%s]: %s',
          COALESCE(NEW.source_id, '<unknown>'),
          v_cc,
          COALESCE(v_eval ->> 'issue_code', 'MEDIA_NON_COMPLIANT'),
          COALESCE(v_eval ->> 'issue_summary', 'Hero photograph is not human-approved with verified provenance')
        );
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.idemo_enforce_future_country_rec_media_standard() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_enforce_future_country_rec_media_standard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_idemo_enforce_future_country_rec_media_standard ON public.recommendations;
CREATE TRIGGER trg_idemo_enforce_future_country_rec_media_standard
  BEFORE INSERT OR UPDATE OF is_published, image_url, metadata ON public.recommendations
  FOR EACH ROW
  EXECUTE FUNCTION public.idemo_enforce_future_country_rec_media_standard();

-- ============================================================================
-- 7. POSTFLIGHT SECURITY ASSERTION (Fail closed if anon has execute access)
-- ============================================================================
DO $$
BEGIN
  IF has_function_privilege('anon', 'public.idemo_evaluate_single_rec_media_internal(text,text,text,text,text,jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'SECURITY VIOLATION: anon must NOT execute idemo_evaluate_single_rec_media_internal';
  END IF;
  IF has_function_privilege('anon', 'public.idemo_evaluate_country_media_standard_internal(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'SECURITY VIOLATION: anon must NOT execute idemo_evaluate_country_media_standard_internal';
  END IF;
  IF has_function_privilege('anon', 'public.idemo_evaluate_country_media_standard_secure(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'SECURITY VIOLATION: anon must NOT execute idemo_evaluate_country_media_standard_secure';
  END IF;
  IF has_function_privilege('anon', 'public.idemo_get_country_readiness_summary_secure(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'SECURITY VIOLATION: anon must NOT execute idemo_get_country_readiness_summary_secure';
  END IF;
END $$;

COMMIT;
