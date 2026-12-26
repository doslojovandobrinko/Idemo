-- =============================================================================
-- IDEMO — PACKAGE 2A.3a MINIMAL FORWARD SQL
-- Reusable Country Boilerplate & Isolated Draft Import Foundation
--
-- Governance Version: 1.2 (Authoritative)
-- Preconditions:
--   - Package 2A.1a deployed (idemo_internal schema & baseline helpers exist)
--   - Package 2A.2b deployed (idemo_internal.user_is_super_admin(UUID),
--     public.idemo_user_has_country_access(TEXT), and
--     public.idemo_user_can_preview_country_editorial(TEXT) exist)
--
-- Frozen Gate 2 + Creator Corrections Implemented:
--   1. Reuses verified 2A.2b helper idemo_internal.user_is_super_admin(auth.uid()).
--   2. Draft imports strictly reject updates to published recommendations AND
--      published collections (is_published = TRUE), and preserve approved media
--      (Principle 40) and existing editorial decisions.
--   3. Permanent purge RPC intentionally deferred (disposable isolated test data
--      and transaction-based cleanup only).
--   4. Country visibility RLS works cleanly with existing public.countries
--      permissions — including when anon lacks direct SELECT on public.countries —
--      without granting any additional public table access.
--   5. Test countries (is_test_country = TRUE) can NEVER be promoted to LIVE.
-- =============================================================================

BEGIN;

-- ============================================================================
-- PREFLIGHT CHECKS (Fail fast if Package 2A.2b prerequisites are missing)
-- ============================================================================
DO $$
BEGIN
  IF to_regnamespace('idemo_internal') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Schema idemo_internal is missing. Deploy Package 2A.1a and 2A.2b first.';
  END IF;

  IF to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Function idemo_internal.user_is_super_admin(uuid) is missing. Deploy Package 2A.2b first.';
  END IF;

  IF to_regprocedure('public.idemo_user_can_preview_country_editorial(text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Function public.idemo_user_can_preview_country_editorial(text) is missing. Deploy Package 2A.2b first.';
  END IF;

  IF to_regprocedure('public.idemo_user_has_country_access(text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Function public.idemo_user_has_country_access(text) is missing. Deploy Package 2A.2b first.';
  END IF;

  IF to_regclass('public.countries') IS NULL
     OR to_regclass('public.service_areas') IS NULL
     OR to_regclass('public.recommendations') IS NULL
     OR to_regclass('public.editorial_collections') IS NULL
     OR to_regclass('public.editorial_collection_pillars') IS NULL
     OR to_regclass('public.editorial_pillars') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Required core tables are missing.';
  END IF;
END
$$;

-- ============================================================================
-- STEP 1 — ADDITIVE REUSABLE COUNTRY CONFIGURATION ON public.countries (SSOT)
-- ============================================================================
ALTER TABLE public.countries
  ADD COLUMN IF NOT EXISTS config JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS is_test_country BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.countries
  DROP CONSTRAINT IF EXISTS chk_countries_test_never_live;

ALTER TABLE public.countries
  ADD CONSTRAINT chk_countries_test_never_live
  CHECK (NOT (is_test_country = TRUE AND public_launch_status = 'LIVE'));

-- ============================================================================
-- STEP 2 — ZERO-EXTRA-TABLE-ACCESS PUBLIC LAUNCH VISIBILITY PREDICATE
-- Works even when anon has zero direct SELECT privilege on public.countries,
-- without exposing any country rows, columns, or role metadata, and without
-- opening schema idemo_internal to anon.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_is_country_publicly_live(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    NULLIF(UPPER(BTRIM(COALESCE(p_country_code, ''))), '') IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.countries c
      WHERE c.code = UPPER(BTRIM(p_country_code))
        AND c.public_launch_status = 'LIVE'
        AND COALESCE(c.is_test_country, FALSE) = FALSE
    ),
    FALSE
  );
$$;

ALTER FUNCTION public.idemo_is_country_publicly_live(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_is_country_publicly_live(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_is_country_publicly_live(TEXT) TO anon, authenticated, service_role;

-- ============================================================================
-- STEP 3 — VISITOR INVISIBILITY RLS HARDENING (NO EXTRA PUBLIC GRANTS)
-- Strictly separates TO anon vs TO authenticated policies so anon never invokes
-- authenticated-only idemo_* / idemo_internal.* functions and never reads rows
-- belonging to STUDIO_DRAFT, PLANNED, SUSPENDED, or is_test_country = TRUE.
-- ============================================================================

-- 3A. public.countries — preserve existing table privileges; harden row visibility
DROP POLICY IF EXISTS "Public read live countries" ON public.countries;
DROP POLICY IF EXISTS countries_anon_live ON public.countries;
DROP POLICY IF EXISTS countries_auth_read ON public.countries;

CREATE POLICY countries_anon_live
  ON public.countries
  FOR SELECT
  TO anon
  USING (
    public_launch_status = 'LIVE'
    AND COALESCE(is_test_country, FALSE) = FALSE
  );

CREATE POLICY countries_auth_read
  ON public.countries
  FOR SELECT
  TO authenticated
  USING (
    (public_launch_status = 'LIVE' AND COALESCE(is_test_country, FALSE) = FALSE)
    OR public.idemo_user_has_country_access(code)
  );

-- 3B. public.service_areas — hide inactive/test country service areas from visitors
ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS select_public_service_areas ON public.service_areas;
DROP POLICY IF EXISTS service_areas_anon_live ON public.service_areas;
DROP POLICY IF EXISTS service_areas_auth_read ON public.service_areas;

CREATE POLICY service_areas_anon_live
  ON public.service_areas
  FOR SELECT
  TO anon
  USING (public.idemo_is_country_publicly_live(country_code));

CREATE POLICY service_areas_auth_read
  ON public.service_areas
  FOR SELECT
  TO authenticated
  USING (
    public.idemo_is_country_publicly_live(country_code)
    OR public.idemo_user_has_country_access(country_code)
  );

-- 3C. public.recommendations — visitors read ONLY published rows in LIVE non-test countries;
--     authorized Studio operators may preview drafts & STUDIO_DRAFT countries
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS select_public_recommendations ON public.recommendations;
DROP POLICY IF EXISTS recommendations_anon_live ON public.recommendations;
DROP POLICY IF EXISTS recommendations_auth_read ON public.recommendations;

CREATE POLICY recommendations_anon_live
  ON public.recommendations
  FOR SELECT
  TO anon
  USING (
    is_published = TRUE
    AND public.idemo_is_country_publicly_live(country_code)
  );

CREATE POLICY recommendations_auth_read
  ON public.recommendations
  FOR SELECT
  TO authenticated
  USING (
    (is_published = TRUE AND public.idemo_is_country_publicly_live(country_code))
    OR public.idemo_user_can_preview_country_editorial(country_code)
  );

-- 3D. public.editorial_collections — same strict LIVE non-test gate for anon & authenticated
ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published or country-scoped studio preview collections" ON public.editorial_collections;
DROP POLICY IF EXISTS collections_public_read ON public.editorial_collections;
DROP POLICY IF EXISTS collections_studio_read ON public.editorial_collections;
DROP POLICY IF EXISTS collections_anon_live ON public.editorial_collections;
DROP POLICY IF EXISTS collections_auth_read ON public.editorial_collections;

CREATE POLICY collections_anon_live
  ON public.editorial_collections
  FOR SELECT
  TO anon
  USING (
    is_published = TRUE
    AND public.idemo_is_country_publicly_live(country_code)
  );

CREATE POLICY collections_auth_read
  ON public.editorial_collections
  FOR SELECT
  TO authenticated
  USING (
    (is_published = TRUE AND public.idemo_is_country_publicly_live(country_code))
    OR public.idemo_user_can_preview_country_editorial(country_code)
  );

-- ============================================================================
-- STEP 4 — EXTEND idemo_get_my_studio_country_scope() WITH config & is_test_country
-- Preserves exact 2A.2b signature, privileges, and active-account verification.
-- ============================================================================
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
          'is_test_country', COALESCE(c.is_test_country, FALSE),
          'config', COALESCE(c.config, '{}'::jsonb) - 'teamInvitations',
          'can_publish_public', TRUE,
          'assigned_role', 'super_admin'
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END, c.code ASC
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
          'is_test_country', COALESCE(c.is_test_country, FALSE),
          'config', COALESCE(c.config, '{}'::jsonb) - 'teamInvitations',
          'can_publish_public', (
            sca.assigned_role IN ('editorial_lead', 'release_manager')
            AND sca.can_publish_public = TRUE
            AND c.allow_franchise_direct_publish = TRUE
          ),
          'assigned_role', sca.assigned_role
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END, c.code ASC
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

-- ============================================================================
-- STEP 5 — SUPER-ADMIN-ONLY IDEMO-country-draft-v1 PREVIEW & DRAFT IMPORT RPCs
-- (Permanent purge RPC intentionally deferred per Gate 2 correction #3)
-- ============================================================================

-- 5A. Read-only validation & diff preview (ZERO database writes)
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
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  IF v_mode NOT IN ('single_test', 'full_30') THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'valid', FALSE,
      'error', 'INVALID_IMPORT_MODE',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_IMPORT_MODE', 'message', 'import_mode must be single_test or full_30'))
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
      'summary', jsonb_build_object('total', 0, 'to_create', 0, 'to_update', 0, 'roots_count', 0),
      'blocking_errors', v_blocking,
      'review_warnings', v_warnings,
      'items', '[]'::jsonb
    );
  END IF;

  v_total := jsonb_array_length(v_recs);
  v_bounds := v_country.config -> 'bounds';

  -- Check if ROOTS collection already exists and is published (Correction #2)
  v_roots_col_id := 'EC-' || v_cc || '-ROOTS';
  SELECT ec.id, ec.country_code, ec.is_published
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

    -- Coordinates & optional country bounds validation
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

    -- Non-blocking review warnings for optional Mood Orbit / media fields
    IF (v_item ->> 'coordinateX') IS NULL OR (v_item ->> 'coordinateY') IS NULL THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'MISSING_MOOD_ORBIT_COORDINATES', 'message', 'coordinateX/coordinateY omitted; category fallback will be used in draft preview'));
    END IF;
    IF (v_item -> 'energy') IS NULL OR (v_item -> 'urbanity') IS NULL OR (v_item -> 'nature') IS NULL THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'MISSING_SENSORY_CALIBRATION', 'message', 'Sensory attributes omitted; default draft preview calibration applies'));
    END IF;
    IF v_item -> 'media' IS NULL OR jsonb_typeof(v_item -> 'media') <> 'array' OR jsonb_array_length(v_item -> 'media') = 0 THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'PENDING_HUMAN_MEDIA_APPROVAL', 'message', 'No media candidates supplied; human media approval required before publication (Principle 40)'));
    END IF;

    -- Check existing DB record for collision, published protection (Correction #2), or draft update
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
      'resolvedServiceAreaUuid', v_sa_id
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

  -- Check ROOTS collection published protection when any ROOTS membership would change (Correction #2)
  IF v_existing_col.id IS NOT NULL AND (v_roots_count > 0 OR cardinality(v_incoming_non_roots_keys) > 0) THEN
    IF UPPER(BTRIM(COALESCE(v_existing_col.country_code, ''))) <> v_cc THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'CROSS_COUNTRY_COLLECTION_COLLISION',
        'message', format('Collection %s belongs to country %s', v_roots_col_id, v_existing_col.country_code)
      ));
    ELSIF v_existing_col.is_published = TRUE AND v_roots_count > 0 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'code', 'PUBLISHED_COLLECTION_PROTECTED',
        'message', format('Draft import cannot overwrite published ROOTS collection "%s"', v_roots_col_id)
      ));
    END IF;
  END IF;

  -- Mode-specific ROOTS / count invariants (enforces exact 5 distinct country-scoped mandatory ROOTS)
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
    'roots_collection_id', CASE WHEN v_roots_count > 0 THEN v_roots_col_id ELSE NULL END,
    'summary', jsonb_build_object(
      'total', v_total,
      'to_create', v_to_create,
      'to_update', v_to_update,
      'roots_count', v_roots_count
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

-- 5B. Transactional draft-only import (idempotent draft upsert; rejects published overwrites;
--     preserves approved media & editorial decisions; auto-links draft ROOTS collection)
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

  -- Run authoritative validation preview first; abort with zero writes if invalid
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
    v_en := COALESCE(v_item -> 'translations' -> 'en', '{}'::jsonb);
    v_sr := COALESCE(v_item -> 'translations' -> 'sr', '{}'::jsonb);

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

    -- Derive duration / travel strings cleanly if not explicitly supplied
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

    -- Build lossless metadata payload preserving all IDEMO-country-draft-v1 editorial fields
    v_new_meta := jsonb_strip_nulls(jsonb_build_object(
      'mandatoryRoots', v_is_roots,
      'pillar', NULLIF(UPPER(BTRIM(COALESCE(v_item ->> 'pillar', ''))), ''),
      'recommendedVisitDuration', v_duration_mins,
      'travelOrigin', v_travel_origin,
      'seasonality', NULLIF(BTRIM(COALESCE(v_item ->> 'seasonality', '')), ''),
      'practicalInfo', CASE WHEN jsonb_typeof(v_item -> 'practicalInfo') = 'object' THEN v_item -> 'practicalInfo' ELSE NULL END,
      'website', NULLIF(BTRIM(COALESCE(v_item -> 'practicalInfo' ->> 'website', '')), ''),
      'energy', CASE WHEN jsonb_typeof(v_item -> 'energy') = 'number' THEN v_item -> 'energy' ELSE NULL END,
      'social', CASE WHEN jsonb_typeof(v_item -> 'social') = 'number' THEN v_item -> 'social' ELSE NULL END,
      'luxury', CASE WHEN jsonb_typeof(v_item -> 'luxury') = 'number' THEN v_item -> 'luxury' ELSE NULL END,
      'urbanity', CASE WHEN jsonb_typeof(v_item -> 'urbanity') = 'number' THEN v_item -> 'urbanity' ELSE NULL END,
      'nature', CASE WHEN jsonb_typeof(v_item -> 'nature') = 'number' THEN v_item -> 'nature' ELSE NULL END,
      'weatherDependency', NULLIF(BTRIM(COALESCE(v_item ->> 'weatherDependency', '')), ''),
      'budgetLevel', NULLIF(BTRIM(COALESCE(v_item ->> 'budgetLevel', '')), ''),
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

    SELECT r.id, r.country_code, r.is_published, r.image_url, r.metadata
    INTO v_existing
    FROM public.recommendations r
    WHERE r.source_id = v_key
    FOR UPDATE;

    IF FOUND THEN
      -- Defense-in-depth re-check under row lock (Correction #2)
      IF v_existing.is_published = TRUE THEN
        RAISE EXCEPTION 'PUBLISHED_RECORD_PROTECTED: Cannot overwrite published recommendation %', v_key;
      END IF;
      IF UPPER(BTRIM(COALESCE(v_existing.country_code, ''))) <> v_cc THEN
        RAISE EXCEPTION 'CROSS_COUNTRY_KEY_COLLISION: Key % belongs to %', v_key, v_existing.country_code;
      END IF;

      v_existing_meta := COALESCE(v_existing.metadata, '{}'::jsonb);
      v_preserved_image := v_existing.image_url;
      v_preserved_media_approval := v_existing_meta -> 'mediaApproval';
      v_preserved_editorial_decision := v_existing_meta -> 'editorialDecision';

      -- Preserve Principle 40 approved media & existing editorial decisions across draft updates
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
        translations = COALESCE(v_item -> 'translations', '{}'::jsonb),
        is_published = FALSE
      WHERE id = v_existing.id;

      v_updated_count := v_updated_count + 1;
    ELSE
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
        COALESCE(v_item -> 'translations', '{}'::jsonb),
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
  ) INTO v_roots_keys;

  IF v_mode = 'full_30' AND cardinality(v_roots_keys) <> 5 THEN
    RAISE EXCEPTION 'ROOTS_INTEGRITY_VIOLATION: EC-%-ROOTS must contain exactly 5 distinct mandatory ROOTS keys for %, found %', v_cc, v_cc, cardinality(v_roots_keys);
  END IF;
  IF cardinality(v_roots_keys) > 5 THEN
    RAISE EXCEPTION 'ROOTS_INTEGRITY_VIOLATION: EC-%-ROOTS cannot exceed 5 distinct mandatory ROOTS keys for %, found %', v_cc, v_cc, cardinality(v_roots_keys);
  END IF;

  v_roots_col_id := 'EC-' || v_cc || '-ROOTS';
  v_roots_col_slug := LOWER(v_cc) || '-roots-foundations';

  SELECT ec.id, ec.country_code, ec.is_published, ec.hero_image, ec.recommendation_ids
  INTO v_existing_col
  FROM public.editorial_collections ec
  WHERE ec.id = v_roots_col_id
  FOR UPDATE;

  IF cardinality(v_roots_keys) > 0 OR v_existing_col.id IS NOT NULL THEN
    -- Ensure canonical 'roots' pillar exists (idempotent, never alters existing active status)
    INSERT INTO public.editorial_pillars (code, sort_order, translations, is_active)
    VALUES (
      'roots',
      10,
      '{"en":{"label":"Roots"}}'::jsonb,
      TRUE
    )
    ON CONFLICT (code) DO NOTHING;

    IF v_existing_col.id IS NOT NULL THEN
      IF UPPER(BTRIM(COALESCE(v_existing_col.country_code, ''))) <> v_cc THEN
        RAISE EXCEPTION 'CROSS_COUNTRY_COLLECTION_COLLISION: Collection % belongs to %', v_roots_col_id, v_existing_col.country_code;
      END IF;
      IF v_existing_col.is_published = TRUE AND v_existing_col.recommendation_ids IS DISTINCT FROM v_roots_keys THEN
        RAISE EXCEPTION 'PUBLISHED_COLLECTION_PROTECTED: Cannot overwrite published collection %', v_roots_col_id;
      END IF;

      IF v_existing_col.is_published = FALSE THEN
        UPDATE public.editorial_collections
        SET
          recommendation_ids = v_roots_keys,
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
        v_roots_keys,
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

  -- Record accountable audit event (Principle 29) matching exact production public.audit_logs contract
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
      'roots_keys', v_roots_keys
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'applied', TRUE,
    'country_code', v_cc,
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
-- STEP 6 — REUSABLE COUNTRY STUDIO TEAM PROVISIONING (IDEMO-country-team-v1)
-- Strictly separate from editorial JSON imports.
-- Reuses existing auth.users, public.studio_country_access, and verified 2A.2b
-- authority helpers (idemo_internal.user_is_super_admin).
-- Enforces:
--   - Individual Supabase Auth invitations only (zero embedded passwords/secrets)
--   - Zero shared/generic inbox accounts
--   - Only the 5 country-scoped Studio roles:
--       editorial_lead | curator | partner_manager | translator | release_manager
--   - Zero automatic super_admin grants
--   - Publication authority disabled by default (can_publish_public = FALSE)
--   - Zero cross-country grants
--   - Country-specific access revocation with mandatory audit trail
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_preview_country_team_provisioning_secure(
  p_country_code TEXT,
  p_payload JSONB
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
  v_format TEXT;
  v_payload_cc TEXT;
  v_policy TEXT;
  v_members JSONB;
  v_member JSONB;
  v_idx INT := 0;
  v_email TEXT;
  v_local_part TEXT;
  v_role TEXT;
  v_seen_emails TEXT[] := ARRAY[]::TEXT[];
  v_blocking JSONB := '[]'::jsonb;
  v_items JSONB := '[]'::jsonb;
  v_invites_required TEXT[] := ARRAY[]::TEXT[];
  v_ready_count INT := 0;
  v_update_count INT := 0;
  v_invite_count INT := 0;
  v_auth_user RECORD;
  v_existing_grant RECORD;
  v_forbidden_keys TEXT[] := ARRAY[
    'password', 'passcode', 'pin', 'secret', 'passwordHash', 'password_hash',
    'sharedCredential', 'shared_credential', 'credentials', 'apiKey', 'api_key', 'token'
  ];
  v_shared_prefixes TEXT[] := ARRAY[
    'team', 'shared', 'admin', 'superadmin', 'super_admin', 'info', 'contact',
    'hello', 'office', 'studio', 'editorial', 'support', 'concierge', 'noreply', 'no-reply', 'all'
  ];
  v_status TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'valid', FALSE,
      'error', 'INVALID_COUNTRY_CODE',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_COUNTRY_CODE', 'message', 'Target country_code must be uppercase ISO code'))
    );
  END IF;

  SELECT c.code, c.slug, c.name_en, c.public_launch_status, COALESCE(c.is_test_country, FALSE) AS is_test_country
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

  IF p_payload ?| ARRAY['recommendations', 'editorialCollections', 'editorial_collections'] THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'EDITORIAL_CONTENT_MUST_BE_SEPARATE',
      'message', 'Studio team onboarding configuration must remain separate from editorial JSON files'
    ));
  END IF;

  IF p_payload ?| v_forbidden_keys THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'EMBEDDED_CREDENTIALS_FORBIDDEN',
      'message', 'Embedded passwords, PINs, or shared credentials are strictly forbidden'
    ));
  END IF;

  v_format := BTRIM(COALESCE(p_payload ->> 'format', ''));
  v_payload_cc := UPPER(BTRIM(COALESCE(p_payload ->> 'countryCode', '')));
  v_policy := BTRIM(COALESCE(p_payload ->> 'credentialSetupPolicy', ''));
  v_members := p_payload -> 'members';

  IF v_format <> 'IDEMO-country-team-v1' THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'UNSUPPORTED_FORMAT',
      'message', format('Expected format IDEMO-country-team-v1, got %s', COALESCE(NULLIF(v_format, ''), '<empty>'))
    ));
  END IF;

  IF v_payload_cc <> v_cc THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'COUNTRY_CODE_MISMATCH',
      'message', format('Payload countryCode (%s) does not match target (%s)', COALESCE(NULLIF(v_payload_cc, ''), '<empty>'), v_cc)
    ));
  END IF;

  IF v_policy <> 'individual_supabase_auth_invite_required' THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'INVALID_CREDENTIAL_POLICY',
      'message', 'credentialSetupPolicy must be individual_supabase_auth_invite_required'
    ));
  END IF;

  IF COALESCE((p_payload ->> 'defaultPublicationAuthority')::boolean, FALSE) = TRUE THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'PUBLICATION_DISABLED_BY_DEFAULT',
      'message', 'Publication authority must remain disabled by default during country team onboarding'
    ));
  END IF;

  IF v_members IS NULL OR jsonb_typeof(v_members) <> 'array' OR jsonb_array_length(v_members) = 0 THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'EMPTY_MEMBERS',
      'message', 'members must be a non-empty array of individual team entries'
    ));
    RETURN jsonb_build_object(
      'success', TRUE,
      'valid', FALSE,
      'country_code', v_cc,
      'summary', jsonb_build_object('total', 0, 'ready_to_grant', 0, 'to_update', 0, 'invite_required', 0),
      'invites_required_emails', '[]'::jsonb,
      'blocking_errors', v_blocking,
      'items', '[]'::jsonb
    );
  END IF;

  FOR v_member IN SELECT value FROM jsonb_array_elements(v_members) LOOP
    v_idx := v_idx + 1;

    IF jsonb_typeof(v_member) <> 'object' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx,
        'code', 'INVALID_MEMBER_ENTRY',
        'message', 'Each member entry must be a JSON object'
      ));
      CONTINUE;
    END IF;

    v_email := LOWER(BTRIM(COALESCE(v_member ->> 'email', '')));
    v_role := LOWER(BTRIM(COALESCE(v_member ->> 'assignedRole', '')));

    IF v_member ?| v_forbidden_keys THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx,
        'email', v_email,
        'code', 'EMBEDDED_CREDENTIALS_FORBIDDEN',
        'message', 'Embedded passwords, PINs, or shared credentials are strictly forbidden on member records'
      ));
    END IF;

    IF (v_member ? 'countryCodes') OR (v_member ? 'countries')
       OR (v_member ? 'countryCode' AND UPPER(BTRIM(COALESCE(v_member ->> 'countryCode', ''))) <> v_cc) THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx,
        'email', v_email,
        'code', 'CROSS_COUNTRY_GRANT_FORBIDDEN',
        'message', format('Member %s may not specify cross-country grants', v_email)
      ));
    END IF;

    IF COALESCE((v_member ->> 'canPublishPublic')::boolean, FALSE) = TRUE
       OR COALESCE((v_member ->> 'can_publish_public')::boolean, FALSE) = TRUE THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx,
        'email', v_email,
        'code', 'PUBLICATION_DISABLED_BY_DEFAULT',
        'message', format('Publication authority must remain FALSE during team onboarding for %s', v_email)
      ));
    END IF;

    IF v_email = '' OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx,
        'email', v_email,
        'code', 'INVALID_EMAIL',
        'message', format('Invalid individual email address: %s', COALESCE(NULLIF(v_email, ''), '<empty>'))
      ));
    ELSE
      v_local_part := split_part(v_email, '@', 1);
      IF v_local_part = ANY(v_shared_prefixes) THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
          'index', v_idx,
          'email', v_email,
          'code', 'SHARED_CREDENTIAL_FORBIDDEN',
          'message', format('Shared or generic mailbox %s is forbidden; invite individual named accounts only', v_email)
        ));
      END IF;

      IF v_email = ANY(v_seen_emails) THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
          'index', v_idx,
          'email', v_email,
          'code', 'DUPLICATE_MEMBER_EMAIL',
          'message', format('Duplicate member email %s in payload', v_email)
        ));
      ELSE
        v_seen_emails := array_append(v_seen_emails, v_email);
      END IF;
    END IF;

    IF v_role IN ('super_admin', 'superadmin') THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx,
        'email', v_email,
        'code', 'FORBIDDEN_ROLE_ESCALATION',
        'message', format('Automatic super_admin grant is strictly forbidden for %s', v_email)
      ));
    ELSIF v_role NOT IN ('editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager') THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx,
        'email', v_email,
        'code', 'INVALID_STUDIO_ROLE',
        'message', format('Invalid Studio role "%s" for %s', v_role, v_email)
      ));
    END IF;

    -- Reject activation if this country invitation was explicitly cancelled
    IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
      PERFORM 1
      FROM idemo_internal.studio_country_team_invitations inv
      WHERE UPPER(BTRIM(inv.country_code)) = v_cc
        AND LOWER(BTRIM(inv.email)) = v_email
        AND inv.status = 'cancelled';
      IF FOUND THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
          'index', v_idx,
          'email', v_email,
          'code', 'INVITATION_CANCELLED',
          'message', format('Invitation for %s in %s was cancelled and cannot activate country-role access. Dispatch a new invitation first.', v_email, v_cc)
        ));
      END IF;
    END IF;

    -- Resolve individual auth.users identity (requires confirmed identity before activation)
    SELECT
      u.id,
      u.email,
      u.deleted_at,
      u.banned_until,
      u.email_confirmed_at,
      COALESCE(u.raw_app_meta_data ->> 'role', '') AS app_role
    INTO v_auth_user
    FROM auth.users u
    WHERE LOWER(BTRIM(COALESCE(u.email, ''))) = v_email
      AND u.deleted_at IS NULL
    LIMIT 1;

    IF NOT FOUND THEN
      v_status := 'invite_required';
      v_invite_count := v_invite_count + 1;
      v_invites_required := array_append(v_invites_required, v_email);
      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'email', v_email,
        'assigned_role', v_role,
        'can_publish_public', FALSE,
        'status', v_status,
        'identity_confirmed', FALSE,
        'auth_user_id', NULL
      ));
    ELSIF v_auth_user.email_confirmed_at IS NULL THEN
      -- Invited / unconfirmed identity MUST NOT activate country-role access until confirmed
      v_status := 'awaiting_identity_confirmation';
      v_invite_count := v_invite_count + 1;
      v_invites_required := array_append(v_invites_required, v_email);
      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'email', v_email,
        'assigned_role', v_role,
        'can_publish_public', FALSE,
        'status', v_status,
        'identity_confirmed', FALSE,
        'auth_user_id', v_auth_user.id
      ));
    ELSE
      IF v_auth_user.banned_until IS NOT NULL AND v_auth_user.banned_until > timezone('utc'::text, now()) THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
          'index', v_idx,
          'email', v_email,
          'code', 'ACCOUNT_SUSPENDED',
          'message', format('Auth account %s is currently banned/suspended', v_email)
        ));
      END IF;

      IF v_auth_user.app_role = 'super_admin' THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
          'index', v_idx,
          'email', v_email,
          'code', 'SUPER_ADMIN_MANAGED_CENTRALLY',
          'message', format('Account %s already holds central super_admin authority and is managed outside country team configs', v_email)
        ));
      END IF;

      SELECT sca.id, sca.assigned_role, sca.is_active, sca.can_publish_public
      INTO v_existing_grant
      FROM public.studio_country_access sca
      WHERE sca.auth_user_id = v_auth_user.id
        AND UPPER(BTRIM(sca.country_code)) = v_cc
      LIMIT 1;

      IF FOUND THEN
        v_status := 'update_grant';
        v_update_count := v_update_count + 1;
      ELSE
        v_status := 'ready_to_grant';
        v_ready_count := v_ready_count + 1;
      END IF;

      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'email', v_email,
        'assigned_role', v_role,
        'can_publish_public', FALSE,
        'status', v_status,
        'identity_confirmed', TRUE,
        'auth_user_id', v_auth_user.id
      ));
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', TRUE,
    'valid', (jsonb_array_length(v_blocking) = 0),
    'ready_to_apply', (jsonb_array_length(v_blocking) = 0 AND v_invite_count = 0),
    'country_code', v_cc,
    'summary', jsonb_build_object(
      'total', jsonb_array_length(v_members),
      'ready_to_grant', v_ready_count,
      'to_update', v_update_count,
      'invite_required', v_invite_count
    ),
    'invites_required_emails', to_jsonb(v_invites_required),
    'blocking_errors', v_blocking,
    'items', v_items
  );
END;
$$;

ALTER FUNCTION public.idemo_preview_country_team_provisioning_secure(TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_preview_country_team_provisioning_secure(TEXT, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_preview_country_team_provisioning_secure(TEXT, JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.idemo_apply_country_team_provisioning_secure(
  p_country_code TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_preview JSONB;
  v_member JSONB;
  v_email TEXT;
  v_role TEXT;
  v_notes TEXT;
  v_auth_uid UUID;
  v_existing_id UUID;
  v_created_count INT := 0;
  v_updated_count INT := 0;
  v_provisioned_roles JSONB := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'FORBIDDEN');
  END IF;

  v_preview := public.idemo_preview_country_team_provisioning_secure(v_cc, p_payload);

  IF COALESCE((v_preview ->> 'success')::boolean, FALSE) = FALSE
     OR COALESCE((v_preview ->> 'valid')::boolean, FALSE) = FALSE THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'applied', FALSE,
      'error', COALESCE(v_preview ->> 'error', 'TEAM_VALIDATION_FAILED'),
      'country_code', v_cc,
      'blocking_errors', COALESCE(v_preview -> 'blocking_errors', '[]'::jsonb)
    );
  END IF;

  IF COALESCE((v_preview ->> 'ready_to_apply')::boolean, FALSE) = FALSE THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'applied', FALSE,
      'error', 'AUTH_INVITE_REQUIRED',
      'country_code', v_cc,
      'invites_required_emails', COALESCE(v_preview -> 'invites_required_emails', '[]'::jsonb),
      'message', 'All team members must first be invited individually through Supabase Auth before country roles can be bound'
    );
  END IF;

  FOR v_member IN SELECT value FROM jsonb_array_elements(p_payload -> 'members') LOOP
    v_email := LOWER(BTRIM(v_member ->> 'email'));
    v_role := LOWER(BTRIM(v_member ->> 'assignedRole'));
    v_notes := NULLIF(BTRIM(COALESCE(v_member ->> 'notes', '')), '');

    -- Defense-in-depth: block cancelled invitations under lock
    IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
      PERFORM 1
      FROM idemo_internal.studio_country_team_invitations inv
      WHERE UPPER(BTRIM(inv.country_code)) = v_cc
        AND LOWER(BTRIM(inv.email)) = v_email
        AND inv.status = 'cancelled'
      FOR UPDATE;
      IF FOUND THEN
        RAISE EXCEPTION 'INVITATION_CANCELLED: Cancelled invitation for % in % cannot activate country-role access', v_email, v_cc;
      END IF;
    END IF;

    -- Confirmed identity (email_confirmed_at IS NOT NULL) is strictly required before activation
    SELECT u.id INTO v_auth_uid
    FROM auth.users u
    WHERE LOWER(BTRIM(COALESCE(u.email, ''))) = v_email
      AND u.deleted_at IS NULL
      AND u.email_confirmed_at IS NOT NULL
      AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
    LIMIT 1;

    IF v_auth_uid IS NULL THEN
      RAISE EXCEPTION 'IDENTITY_CONFIRMATION_REQUIRED: Confirmed individual auth identity required for % before activating country-role access', v_email;
    END IF;

    SELECT sca.id INTO v_existing_id
    FROM public.studio_country_access sca
    WHERE sca.auth_user_id = v_auth_uid
      AND UPPER(BTRIM(sca.country_code)) = v_cc
    FOR UPDATE;

    IF FOUND THEN
      -- Re-provisioning keeps publication authority disabled by default (never elevates)
      UPDATE public.studio_country_access
      SET
        assigned_role = v_role,
        can_publish_public = FALSE,
        is_active = TRUE,
        granted_by = v_caller_id,
        notes = COALESCE(v_notes, notes),
        updated_at = timezone('utc'::text, now())
      WHERE id = v_existing_id;

      v_updated_count := v_updated_count + 1;
    ELSE
      INSERT INTO public.studio_country_access (
        auth_user_id,
        country_code,
        assigned_role,
        can_publish_public,
        is_active,
        granted_by,
        notes
      ) VALUES (
        v_auth_uid,
        v_cc,
        v_role,
        FALSE,
        TRUE,
        v_caller_id,
        COALESCE(v_notes, 'Provisioned via IDEMO-country-team-v1')
      );

      v_created_count := v_created_count + 1;
    END IF;

    -- Transition any matching active 'sent' invitation record to 'activated'
    IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
      UPDATE idemo_internal.studio_country_team_invitations
      SET
        status = 'activated',
        auth_user_id = v_auth_uid,
        activated_at = timezone('utc'::text, now()),
        updated_at = timezone('utc'::text, now())
      WHERE UPPER(BTRIM(country_code)) = v_cc
        AND LOWER(BTRIM(email)) = v_email
        AND status = 'sent';
    END IF;

    v_provisioned_roles := v_provisioned_roles || jsonb_build_array(jsonb_build_object(
      'auth_user_id', v_auth_uid,
      'assigned_role', v_role,
      'can_publish_public', FALSE
    ));
  END LOOP;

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
    'COUNTRY_TEAM_PROVISIONED',
    'studio_country_access',
    v_cc,
    'success',
    jsonb_build_object(
      'format', 'IDEMO-country-team-v1',
      'country_code', v_cc,
      'created', v_created_count,
      'updated', v_updated_count,
      'default_publication_authority', FALSE,
      'provisioned_roles', v_provisioned_roles
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'applied', TRUE,
    'country_code', v_cc,
    'created', v_created_count,
    'updated', v_updated_count,
    'default_publication_authority', FALSE,
    'provisioned_roles', v_provisioned_roles
  );
END;
$$;

ALTER FUNCTION public.idemo_apply_country_team_provisioning_secure(TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_apply_country_team_provisioning_secure(TEXT, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_apply_country_team_provisioning_secure(TEXT, JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.idemo_revoke_country_team_access_secure(
  p_country_code TEXT,
  p_auth_user_id UUID,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_reason TEXT := BTRIM(COALESCE(p_reason, ''));
  v_existing RECORD;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'FORBIDDEN');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  IF p_auth_user_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'INVALID_AUTH_USER_ID');
  END IF;

  IF v_reason = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'REASON_REQUIRED');
  END IF;

  SELECT sca.id, sca.assigned_role, sca.is_active, sca.can_publish_public
  INTO v_existing
  FROM public.studio_country_access sca
  WHERE sca.auth_user_id = p_auth_user_id
    AND UPPER(BTRIM(sca.country_code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'COUNTRY_ACCESS_NOT_FOUND');
  END IF;

  UPDATE public.studio_country_access
  SET
    is_active = FALSE,
    can_publish_public = FALSE,
    notes = LEFT(COALESCE(notes || ' | ', '') || 'REVOKED: ' || v_reason, 1000),
    updated_at = timezone('utc'::text, now())
  WHERE id = v_existing.id;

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
    'COUNTRY_TEAM_ACCESS_REVOKED',
    'studio_country_access',
    v_cc,
    'success',
    jsonb_build_object(
      'country_code', v_cc,
      'revoked_auth_user_id', p_auth_user_id,
      'previous_role', v_existing.assigned_role,
      'reason', v_reason
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'revoked', TRUE,
    'country_code', v_cc,
    'auth_user_id', p_auth_user_id,
    'previous_role', v_existing.assigned_role
  );
END;
$$;

ALTER FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) TO authenticated, service_role;

-- ============================================================================
-- POSTFLIGHT VERIFICATION
-- ============================================================================
DO $$
DECLARE
  v_anon_import_priv BOOLEAN;
  v_anon_team_preview_priv BOOLEAN;
  v_anon_team_apply_priv BOOLEAN;
  v_anon_team_revoke_priv BOOLEAN;
  v_anon_schema_priv BOOLEAN;
BEGIN
  SELECT has_function_privilege('anon', 'public.idemo_apply_country_draft_import_secure(text,jsonb,text)', 'EXECUTE')
  INTO v_anon_import_priv;

  SELECT has_function_privilege('anon', 'public.idemo_preview_country_team_provisioning_secure(text,jsonb)', 'EXECUTE')
  INTO v_anon_team_preview_priv;

  SELECT has_function_privilege('anon', 'public.idemo_apply_country_team_provisioning_secure(text,jsonb)', 'EXECUTE')
  INTO v_anon_team_apply_priv;

  SELECT has_function_privilege('anon', 'public.idemo_revoke_country_team_access_secure(text,uuid,text)', 'EXECUTE')
  INTO v_anon_team_revoke_priv;

  IF v_anon_import_priv OR v_anon_team_preview_priv OR v_anon_team_apply_priv OR v_anon_team_revoke_priv THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: anon must never have EXECUTE on country draft import or team provisioning RPCs';
  END IF;

  SELECT has_schema_privilege('anon', 'idemo_internal', 'USAGE')
  INTO v_anon_schema_priv;

  IF v_anon_schema_priv THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: anon must never have USAGE on idemo_internal';
  END IF;
END
$$;

COMMIT;
