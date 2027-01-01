-- ============================================================================
-- IDEMO — WAVE 3B · STAGE 3B.1: AUTHORITATIVE PARTNER CAROUSEL FOUNDATION
-- Migration: 20261228010000_wave3b_authoritative_partner_carousels.sql
-- Governance Version: 1.3 (Principles 26, 28, 29, 30, 35, 36, 38, 40;
--                          SECURITY_MODEL.md; EDITORIAL_PUBLISHING_POLICY.md)
--
-- Scope (100% Additive Foundation — ZERO Changes to Existing Tables/Policies):
--   FREEZE INVENTORY:
--     Tables (3):
--       1. public.country_partner_carousel_versions
--       2. public.country_partner_carousel_legacy_assets
--       3. public.country_partner_carousel_idempotency
--     Views (1):
--       1. public.v_live_country_partner_carousels
--     Indexes (6 explicit beyond PKs):
--       1. uq_carousel_one_published_per_country
--       2. uq_carousel_one_working_per_country
--       3. idx_carousel_versions_country_status_ver
--       4. idx_carousel_versions_country_updated
--       5. idx_carousel_legacy_assets_country_tier
--       6. idx_carousel_idempotency_created_at
--     Triggers (5 using 3 trigger functions):
--       1. trg_carousel_versions_prevent_delete
--       2. trg_carousel_versions_protect_immutability
--       3. trg_carousel_versions_same_country_refs
--       4. trg_carousel_legacy_assets_immutable
--       5. trg_carousel_idempotency_immutable
--     Internal Functions in idemo_internal (8 — ZERO grants to anon/authenticated):
--       1. idemo_internal.extract_carousel_media_country_code(TEXT)
--       2. idemo_internal.user_can_manage_carousel_drafts(UUID, TEXT)
--       3. idemo_internal.user_can_read_carousel_studio(UUID, TEXT)
--       4. idemo_internal.compute_partner_carousel_canonical_sha256(TEXT, JSONB)
--       5. idemo_internal.validate_partner_carousel_payload(TEXT, JSONB, JSONB, TEXT)
--       6. idemo_internal.prevent_carousel_history_delete()
--       7. idemo_internal.enforce_carousel_version_immutability()
--       8. idemo_internal.enforce_carousel_same_country_refs()
--     Public Narrow RLS Wrappers (2 — bound strictly to auth.uid()):
--       1. public.idemo_user_can_read_country_carousel_studio(TEXT)
--       2. public.idemo_user_can_access_carousel_media_object(TEXT, TEXT)
--     Public Authoritative RPCs (5):
--       1. public.idemo_get_live_partner_carousel(TEXT, TEXT)
--       2. public.idemo_list_country_partner_carousel_versions_secure(TEXT, INTEGER)
--       3. public.idemo_save_partner_carousel_draft_secure(TEXT, JSONB, JSONB, TEXT, UUID, INTEGER, UUID)
--       4. public.idemo_transition_partner_carousel_lifecycle_secure(TEXT, UUID, TEXT, TEXT, INTEGER, UUID, UUID, UUID)
--       5. public.idemo_commit_partner_carousel_publish_secure(TEXT, UUID, INTEGER, UUID, JSONB, TEXT[], TEXT, UUID, UUID)
--     RLS Policies (5 — 2 on new public tables + 3 additive disjoint on storage.objects):
--       1. carousel_versions_studio_scoped_select (country_partner_carousel_versions)
--       2. carousel_legacy_assets_studio_select (country_partner_carousel_legacy_assets)
--       3. idemo_carousel_media_insert_scoped (storage.objects)
--       4. idemo_carousel_media_select_scoped (storage.objects)
--       5. idemo_carousel_media_update_scoped (storage.objects)
--
-- Reproducible Canonical SHA-256 Compatibility Vectors (idemo-carousel-canon-v1):
--   RS canonical v1 (14 slots): b461c3813cc4464b4a4022838e64da5844a4ce3c2ccef9880749fcd28f798ec6
--   ME canonical v1 (14 slots): b97a103e68994fe89c11d312e6831c9decbdac69a63b5a1a5c08279b9c3c16ca
--   HR canonical v1 (14 slots): 874791557a801aee5e499e31365449d9b1392d492ebd9bef1c1ed74f55864632
--   HU canonical v1 (14 slots): b59d9ba6d0a0cda444faa076eabb9a4b7baa73bdd15818c3508d3d1d7620566e
--   IT 7-lang Unicode vector  : 1d05e3406e8fc2469350088b520a1c8f58fc8802efa68c98c26112f98ef8f95d
-- ============================================================================

BEGIN;

-- ============================================================================
-- 0. PREFLIGHT DEPENDENCY ASSERTIONS (FAIL EXPLICITLY ON MISSING PREREQUISITES)
-- ============================================================================
DO $$
BEGIN
  IF to_regclass('public.countries') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.countries table is missing.';
  END IF;
  IF to_regclass('public.studio_country_access') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.studio_country_access table is missing.';
  END IF;
  IF to_regclass('public.creator_authority_registry') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.creator_authority_registry table is missing.';
  END IF;
  IF to_regclass('public.audit_logs') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.audit_logs table is missing.';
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
  IF to_regprocedure('idemo_internal.user_can_approve_country_media(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_can_approve_country_media(uuid,text) missing.';
  END IF;
  IF to_regprocedure('idemo_internal.user_can_publish_live_country_release(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_can_publish_live_country_release(uuid,text) missing.';
  END IF;
  IF to_regprocedure('idemo_internal.country_audit_resource_uuid(text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.country_audit_resource_uuid(text) missing.';
  END IF;
END $$;

-- ============================================================================
-- 1. ADDITIVE TABLES (3) + EXPLICIT SCHEMA CONFLICT VERIFICATION
-- ============================================================================

-- 1.1 Immutable Allowlist of Verified Legacy Approved Assets (RS/ME/HR/HU)
-- Distinguishes 56 scheduled canonical slot assets (14+14+14+14) from
-- 6 additional approved Serbia Studio preset assets (62 unique physical paths).
CREATE TABLE IF NOT EXISTS public.country_partner_carousel_legacy_assets (
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON UPDATE CASCADE ON DELETE RESTRICT,
  public_path TEXT NOT NULL,
  asset_tier TEXT NOT NULL CHECK (asset_tier IN ('canonical_slot', 'rs_curated_preset')),
  provenance_migration TEXT NOT NULL DEFAULT '20261228010000_wave3b_authoritative_partner_carousels',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (country_code, public_path),
  CONSTRAINT chk_carousel_legacy_asset_path_safe CHECK (
    pg_catalog.btrim(public_path) = public_path
    AND length(public_path) BETWEEN 5 AND 300
    AND public_path NOT LIKE '%..%'
    AND pg_catalog.strpos(public_path, pg_catalog.chr(92)) = 0
    AND public_path NOT LIKE '/%'
    AND public_path NOT LIKE '%//%'
  )
);

CREATE INDEX IF NOT EXISTS idx_carousel_legacy_assets_country_tier
  ON public.country_partner_carousel_legacy_assets (country_code, asset_tier);

-- 1.2 Versioned Authoritative Country Partner Carousel Schedules
CREATE TABLE IF NOT EXISTS public.country_partner_carousel_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON UPDATE CASCADE ON DELETE RESTRICT,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  schema_version INTEGER NOT NULL DEFAULT 1 CHECK (schema_version = 1),
  etag_revision INTEGER NOT NULL DEFAULT 1 CHECK (etag_revision >= 1),
  status TEXT NOT NULL CHECK (
    status IN (
      'draft',
      'pending_review',
      'approved',
      'published',
      'superseded',
      'withdrawn',
      'rolled_back',
      'archived'
    )
  ),
  slides JSONB NOT NULL,
  media_manifest JSONB NOT NULL DEFAULT '[]'::jsonb,
  promoted_media_paths TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  content_sha256 TEXT NOT NULL CHECK (content_sha256 ~ '^[a-f0-9]{64}$'),
  media_manifest_sha256 TEXT NOT NULL CHECK (media_manifest_sha256 ~ '^[a-f0-9]{64}$'),
  approved_content_sha256 TEXT NULL CHECK (approved_content_sha256 IS NULL OR approved_content_sha256 ~ '^[a-f0-9]{64}$'),
  approved_media_sha256 TEXT NULL CHECK (approved_media_sha256 IS NULL OR approved_media_sha256 ~ '^[a-f0-9]{64}$'),
  change_reason TEXT NOT NULL CHECK (length(pg_catalog.btrim(change_reason)) >= 5 AND length(change_reason) <= 1000),
  provenance_source TEXT NOT NULL DEFAULT 'studio_operator'
    CHECK (provenance_source IN ('studio_operator', 'legacy_canonical_seed', 'rollback_clone')),
  provenance_migration TEXT NULL,
  parent_version_id UUID NULL REFERENCES public.country_partner_carousel_versions(id) ON DELETE RESTRICT,
  rollback_target_version_id UUID NULL REFERENCES public.country_partner_carousel_versions(id) ON DELETE RESTRICT,
  superseded_by_version_id UUID NULL REFERENCES public.country_partner_carousel_versions(id) ON DELETE RESTRICT,
  created_by UUID NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_by UUID NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  submitted_by UUID NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  submitted_at TIMESTAMPTZ NULL,
  rejected_by UUID NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  rejected_at TIMESTAMPTZ NULL,
  rejection_reason TEXT NULL CHECK (rejection_reason IS NULL OR length(pg_catalog.btrim(rejection_reason)) >= 5),
  approved_by UUID NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_at TIMESTAMPTZ NULL,
  approver_authority_scope TEXT NULL
    CHECK (approver_authority_scope IS NULL OR approver_authority_scope IN ('creator', 'country_super_admin')),
  published_by UUID NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  published_at TIMESTAMPTZ NULL,
  published_authority TEXT NULL
    CHECK (published_authority IS NULL OR published_authority IN ('creator', 'country_super_admin', 'legacy_canonical_seed')),
  superseded_at TIMESTAMPTZ NULL,
  withdrawn_by UUID NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  withdrawn_at TIMESTAMPTZ NULL,
  withdrawal_reason TEXT NULL CHECK (withdrawal_reason IS NULL OR length(pg_catalog.btrim(withdrawal_reason)) >= 5),
  archived_by UUID NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  archived_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (country_code, version_number),
  -- Never fabricate human attribution on legacy seeds; always require real attribution on operator rows
  CONSTRAINT chk_carousel_provenance_attribution CHECK (
    (
      provenance_source = 'legacy_canonical_seed'
      AND provenance_migration IS NOT NULL
      AND created_by IS NULL
      AND approved_by IS NULL
      AND approver_authority_scope IS NULL
      AND published_by IS NULL
      AND published_authority = 'legacy_canonical_seed'
    )
    OR (
      provenance_source IN ('studio_operator', 'rollback_clone')
      AND created_by IS NOT NULL
      AND updated_by IS NOT NULL
      AND (
        status NOT IN ('approved', 'published', 'superseded', 'rolled_back')
        OR (
          provenance_source = 'rollback_clone'
          AND rollback_target_version_id IS NOT NULL
          AND published_by IS NOT NULL
          AND published_authority IN ('creator', 'country_super_admin')
        )
        OR (
          provenance_source = 'studio_operator'
          AND approved_by IS NOT NULL
          AND approved_at IS NOT NULL
          AND approver_authority_scope IN ('creator', 'country_super_admin')
          AND approved_media_sha256 IS NOT NULL
          AND approved_content_sha256 IS NOT NULL
        )
      )
      AND (
        status NOT IN ('published', 'superseded', 'rolled_back')
        OR (
          published_by IS NOT NULL
          AND published_at IS NOT NULL
          AND published_authority IN ('creator', 'country_super_admin')
        )
      )
    )
  ),
  CONSTRAINT chk_carousel_withdrawal_fields CHECK (
    status <> 'withdrawn'
    OR (withdrawn_by IS NOT NULL AND withdrawn_at IS NOT NULL AND withdrawal_reason IS NOT NULL)
  ),
  CONSTRAINT chk_carousel_archive_fields CHECK (
    status <> 'archived'
    OR (archived_by IS NOT NULL AND archived_at IS NOT NULL)
  )
);

-- Physically guarantees AT MOST ONE active live published version per country
CREATE UNIQUE INDEX IF NOT EXISTS uq_carousel_one_published_per_country
  ON public.country_partner_carousel_versions (country_code)
  WHERE status = 'published';

-- Physically guarantees AT MOST ONE open working version per country
CREATE UNIQUE INDEX IF NOT EXISTS uq_carousel_one_working_per_country
  ON public.country_partner_carousel_versions (country_code)
  WHERE status IN ('draft', 'pending_review', 'approved');

CREATE INDEX IF NOT EXISTS idx_carousel_versions_country_status_ver
  ON public.country_partner_carousel_versions (country_code, status, version_number DESC);

CREATE INDEX IF NOT EXISTS idx_carousel_versions_country_updated
  ON public.country_partner_carousel_versions (country_code, updated_at DESC);

-- 1.3 Deterministic Consequential Mutation Idempotency Ledger
CREATE TABLE IF NOT EXISTS public.country_partner_carousel_idempotency (
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON UPDATE CASCADE ON DELETE RESTRICT,
  operation TEXT NOT NULL CHECK (
    operation IN (
      'save_draft',
      'submit_review',
      'reject_to_draft',
      'approve_editorial_and_media',
      'publish',
      'withdraw',
      'rollback',
      'archive'
    )
  ),
  idempotency_key UUID NOT NULL,
  version_id UUID NULL REFERENCES public.country_partner_carousel_versions(id) ON DELETE RESTRICT,
  actor_auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  response_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (country_code, operation, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_carousel_idempotency_created_at
  ON public.country_partner_carousel_idempotency (created_at DESC);

-- Explicit schema compatibility guard: never let CREATE TABLE IF NOT EXISTS mask drifted schemas
DO $$
DECLARE
  v_missing TEXT[];
BEGIN
  SELECT array_agg(req.col)
  INTO v_missing
  FROM unnest(ARRAY[
    'id','country_code','version_number','schema_version','etag_revision','status',
    'slides','media_manifest','promoted_media_paths','content_sha256','media_manifest_sha256',
    'approved_content_sha256','approved_media_sha256','change_reason','provenance_source',
    'provenance_migration','parent_version_id','rollback_target_version_id','superseded_by_version_id',
    'created_by','updated_by','submitted_by','rejected_by','approved_by','approver_authority_scope',
    'published_by','published_authority','withdrawn_by','withdrawal_reason','archived_by'
  ]) AS req(col)
  WHERE NOT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'country_partner_carousel_versions'
      AND c.column_name = req.col
  );

  IF v_missing IS NOT NULL AND array_length(v_missing, 1) > 0 THEN
    RAISE EXCEPTION 'SCHEMA_CONFLICT: public.country_partner_carousel_versions missing required columns: %', array_to_string(v_missing, ', ');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'country_partner_carousel_legacy_assets' AND column_name = 'asset_tier'
  ) THEN
    RAISE EXCEPTION 'SCHEMA_CONFLICT: public.country_partner_carousel_legacy_assets missing required column asset_tier.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'country_partner_carousel_idempotency' AND column_name = 'response_payload'
  ) THEN
    RAISE EXCEPTION 'SCHEMA_CONFLICT: public.country_partner_carousel_idempotency missing required column response_payload.';
  END IF;
END $$;

-- ============================================================================
-- 2. INTERNAL HELPERS & IMMUTABILITY TRIGGERS IN idemo_internal (8 FUNCTIONS)
--    ZERO EXECUTE GRANTS TO anon OR authenticated!
-- ============================================================================

-- 2.1 Frozen New Carousel Media Path Extractor:
--     Canonical Convention: countries/<iso_lower>/carousel/<slot_key>_<sha12_to_64>.webp
CREATE OR REPLACE FUNCTION idemo_internal.extract_carousel_media_country_code(
  p_object_path TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_raw TEXT := pg_catalog.btrim(COALESCE(p_object_path, ''));
  v_path TEXT;
  v_match TEXT[];
  v_cc TEXT;
BEGIN
  IF v_raw = ''
     OR v_raw <> COALESCE(p_object_path, '')
     OR v_raw LIKE '%..%'
     OR pg_catalog.strpos(v_raw, pg_catalog.chr(92)) > 0
     OR v_raw LIKE '/%'
     OR v_raw LIKE '%//%' THEN
    RETURN NULL;
  END IF;

  v_path := CASE
    WHEN v_raw LIKE 'recommendation-media/%' THEN substring(v_raw FROM length('recommendation-media/') + 1)
    ELSE v_raw
  END;

  IF v_path = ''
     OR v_path LIKE '%..%'
     OR pg_catalog.strpos(v_path, pg_catalog.chr(92)) > 0
     OR v_path LIKE '/%'
     OR v_path LIKE '%//%'
     OR v_path LIKE 'recommendation-media/%' THEN
    RETURN NULL;
  END IF;

  -- Strictly lowercase ISO country folder + /carousel/ + lowercase slot_key + hex content digest + .webp
  v_match := pg_catalog.regexp_match(
    v_path,
    '^countries/([a-z]{2,8})/carousel/[a-z0-9][a-z0-9_-]{1,39}_[a-f0-9]{12,64}\.webp$'
  );
  IF v_match IS NULL OR v_match[1] IS NULL THEN
    RETURN NULL;
  END IF;

  v_cc := UPPER(v_match[1]);
  IF v_cc = 'ZZ' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.countries c
    WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
      AND COALESCE(c.is_test_country, FALSE) = FALSE
  ) THEN
    RETURN NULL;
  END IF;

  RETURN v_cc;
END;
$$;

ALTER FUNCTION idemo_internal.extract_carousel_media_country_code(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.extract_carousel_media_country_code(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.extract_carousel_media_country_code(TEXT) TO service_role;

-- 2.2 Studio Draft Management Authority Check (live DB revalidation of user status + role + country)
CREATE OR REPLACE FUNCTION idemo_internal.user_can_manage_carousel_drafts(
  p_user_id UUID,
  p_country_code TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_user_active BOOLEAN := FALSE;
  v_country_valid BOOLEAN := FALSE;
BEGIN
  IF p_user_id IS NULL OR v_cc = '' OR v_cc = 'ZZ' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = p_user_id
      AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now)
  ) INTO v_user_active;

  IF NOT v_user_active THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.countries c
    WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
      AND COALESCE(c.is_test_country, FALSE) = FALSE
  ) INTO v_country_valid;

  IF NOT v_country_valid THEN
    RETURN FALSE;
  END IF;

  IF idemo_internal.user_is_creator(p_user_id) OR idemo_internal.user_is_super_admin(p_user_id) THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.studio_country_access sca
    WHERE sca.auth_user_id = p_user_id
      AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
      AND sca.is_active = TRUE
      AND sca.assigned_role IN ('country_super_admin', 'editorial_lead', 'partner_manager', 'release_manager')
  );
END;
$$;

ALTER FUNCTION idemo_internal.user_can_manage_carousel_drafts(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_can_manage_carousel_drafts(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_can_manage_carousel_drafts(UUID, TEXT) TO service_role;

-- 2.3 Studio Read Authority Check (includes read-only curator & translator for assigned country)
CREATE OR REPLACE FUNCTION idemo_internal.user_can_read_carousel_studio(
  p_user_id UUID,
  p_country_code TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_user_active BOOLEAN := FALSE;
BEGIN
  IF p_user_id IS NULL OR v_cc = '' OR v_cc = 'ZZ' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = p_user_id
      AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now)
  ) INTO v_user_active;

  IF NOT v_user_active THEN
    RETURN FALSE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.countries c
    WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
      AND COALESCE(c.is_test_country, FALSE) = FALSE
  ) THEN
    RETURN FALSE;
  END IF;

  IF idemo_internal.user_is_creator(p_user_id) OR idemo_internal.user_is_super_admin(p_user_id) THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.studio_country_access sca
    WHERE sca.auth_user_id = p_user_id
      AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
      AND sca.is_active = TRUE
      AND sca.assigned_role IN ('country_super_admin', 'editorial_lead', 'partner_manager', 'release_manager', 'curator', 'translator')
  );
END;
$$;

ALTER FUNCTION idemo_internal.user_can_read_carousel_studio(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_can_read_carousel_studio(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_can_read_carousel_studio(UUID, TEXT) TO service_role;

-- 2.4 Deterministic Canonical SHA-256 Serializer (idemo-carousel-canon-v1)
-- Guaranteed byte-for-byte identical between PostgreSQL and JavaScript.
CREATE OR REPLACE FUNCTION idemo_internal.compute_partner_carousel_canonical_sha256(
  p_country_code TEXT,
  p_slides JSONB
)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_body TEXT;
  v_canonical TEXT;
BEGIN
  IF v_cc = '' OR p_slides IS NULL OR pg_catalog.jsonb_typeof(p_slides) <> 'array' THEN
    RAISE EXCEPTION 'CANONICAL_HASH_INVALID_INPUT';
  END IF;

  SELECT pg_catalog.string_agg(s.line_text, E'\n' ORDER BY s.sort_day ASC, s.sort_slot ASC, s.sort_id COLLATE "C" ASC)
  INTO v_body
  FROM (
    SELECT
      (elem ->> 'dayIndex')::INTEGER AS sort_day,
      CASE elem ->> 'slotTime' WHEN 'AM' THEN 0 ELSE 1 END AS sort_slot,
      COALESCE(elem ->> 'id', '') AS sort_id,
      pg_catalog.concat_ws(
        '|',
        pg_catalog.to_json(COALESCE(elem ->> 'id', ''))::TEXT,
        ((elem ->> 'dayIndex')::INTEGER)::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'slotTime', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'imageUrl', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'slotLabelEn', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'slotLabelSr', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'slotLabelHu', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'titleEn', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'titleSr', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'titleHu', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'locationEn', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'locationSr', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'locationHu', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'tagEn', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'tagSr', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem ->> 'tagHu', ''))::TEXT,
        -- Fixed alphabetical 7-language order: de, en, es, hu, ru, sr, zh
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'de' ->> 'title', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'de' ->> 'location', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'de' ->> 'tag', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'de' ->> 'slotLabel', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'en' ->> 'title', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'en' ->> 'location', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'en' ->> 'tag', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'en' ->> 'slotLabel', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'es' ->> 'title', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'es' ->> 'location', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'es' ->> 'tag', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'es' ->> 'slotLabel', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'hu' ->> 'title', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'hu' ->> 'location', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'hu' ->> 'tag', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'hu' ->> 'slotLabel', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'ru' ->> 'title', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'ru' ->> 'location', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'ru' ->> 'tag', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'ru' ->> 'slotLabel', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'sr' ->> 'title', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'sr' ->> 'location', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'sr' ->> 'tag', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'sr' ->> 'slotLabel', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'zh' ->> 'title', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'zh' ->> 'location', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'zh' ->> 'tag', ''))::TEXT,
        pg_catalog.to_json(COALESCE(elem -> 'localized' -> 'zh' ->> 'slotLabel', ''))::TEXT
      ) AS line_text
    FROM pg_catalog.jsonb_array_elements(p_slides) AS elem
  ) AS s;

  v_canonical := 'idemo-carousel-canon-v1|' || v_cc || E'\n' || COALESCE(v_body, '');
  RETURN pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_canonical, 'UTF8')), 'hex');
END;
$$;

ALTER FUNCTION idemo_internal.compute_partner_carousel_canonical_sha256(TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.compute_partner_carousel_canonical_sha256(TEXT, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.compute_partner_carousel_canonical_sha256(TEXT, JSONB) TO service_role;

-- 2.5 Server-Side Carousel Payload & Country Media Ownership Validator
--     p_mode = 'draft'   -> allows Tier 1 legacy public assets (own country) + promoted Tier 2 public assets
--                           + private staged recommendation-media/countries/<iso>/carousel/...webp
--     p_mode = 'publish' -> rejects unpromoted private paths; requires verified public own-country assets only
CREATE OR REPLACE FUNCTION idemo_internal.validate_partner_carousel_payload(
  p_country_code TEXT,
  p_slides JSONB,
  p_media_manifest JSONB,
  p_mode TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_mode TEXT := LOWER(pg_catalog.btrim(COALESCE(p_mode, 'draft')));
  v_count INTEGER;
  v_elem JSONB;
  v_id TEXT;
  v_day_text TEXT;
  v_day INTEGER;
  v_slot TEXT;
  v_title_en TEXT;
  v_loc_en TEXT;
  v_img TEXT;
  v_pub_rel TEXT;
  v_priv_rel TEXT;
  v_extracted_cc TEXT;
  v_seen_slots TEXT[] := ARRAY[]::TEXT[];
  v_slot_key TEXT;
  v_media_entries TEXT[] := ARRAY[]::TEXT[];
  v_manifest_item JSONB;
  v_manifest_lines TEXT;
  v_manifest_sha TEXT;
  v_content_sha TEXT;
  v_private_count INTEGER := 0;
BEGIN
  IF v_cc = '' OR v_cc = 'ZZ' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_OR_TEST_COUNTRY');
  END IF;

  IF v_mode NOT IN ('draft', 'publish') THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_VALIDATION_MODE');
  END IF;

  IF p_slides IS NULL OR pg_catalog.jsonb_typeof(p_slides) <> 'array' THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'SLIDES_MUST_BE_ARRAY');
  END IF;

  v_count := pg_catalog.jsonb_array_length(p_slides);
  IF v_count < 1 OR v_count > 14 THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_SLIDE_COUNT', 'message', 'Carousel must contain between 1 and 14 slides.');
  END IF;

  IF p_media_manifest IS NOT NULL AND pg_catalog.jsonb_typeof(p_media_manifest) <> 'array' THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'MEDIA_MANIFEST_MUST_BE_ARRAY');
  END IF;

  FOR v_elem IN SELECT value FROM pg_catalog.jsonb_array_elements(p_slides) LOOP
    IF pg_catalog.jsonb_typeof(v_elem) <> 'object' THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'MALFORMED_SLIDE_OBJECT');
    END IF;

    v_id := pg_catalog.btrim(COALESCE(v_elem ->> 'id', ''));
    IF v_id = '' OR length(v_id) > 120 THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_SLIDE_ID');
    END IF;

    -- Block legacy Serbia unprefixed mon-am..sun-pm IDs on non-RS countries
    IF v_cc <> 'RS' AND LOWER(v_id) ~ '^(mon|tue|wed|thu|fri|sat|sun)-(am|pm)$' THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'FOREIGN_SERBIA_SLIDE_ID', 'slide_id', v_id);
    END IF;

    v_day_text := COALESCE(v_elem ->> 'dayIndex', '');
    IF v_day_text !~ '^[0-6]$' THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_DAY_INDEX', 'slide_id', v_id);
    END IF;
    v_day := v_day_text::INTEGER;

    v_slot := COALESCE(v_elem ->> 'slotTime', '');
    IF v_slot NOT IN ('AM', 'PM') THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_SLOT_TIME', 'slide_id', v_id);
    END IF;

    v_slot_key := v_day::TEXT || ':' || v_slot;
    IF v_slot_key = ANY(v_seen_slots) THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'DUPLICATE_DAY_SLOT', 'slide_id', v_id);
    END IF;
    v_seen_slots := array_append(v_seen_slots, v_slot_key);

    v_title_en := pg_catalog.btrim(COALESCE(v_elem ->> 'titleEn', ''));
    v_loc_en := pg_catalog.btrim(COALESCE(v_elem ->> 'locationEn', ''));
    IF v_title_en = '' OR length(v_title_en) > 180 OR v_title_en ~ '[[:cntrl:]]' THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_TITLE_EN', 'slide_id', v_id);
    END IF;
    IF v_loc_en = '' OR length(v_loc_en) > 180 OR v_loc_en ~ '[[:cntrl:]]' THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_LOCATION_EN', 'slide_id', v_id);
    END IF;

    IF (v_elem ? 'localized') AND pg_catalog.jsonb_typeof(v_elem -> 'localized') <> 'object' THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_LOCALIZED_MAP', 'slide_id', v_id);
    END IF;

    v_img := pg_catalog.btrim(COALESCE(v_elem ->> 'imageUrl', ''));
    IF v_img = '' OR length(v_img) > 500 OR v_img ~ '[[:cntrl:]]' OR v_img LIKE '%..%' OR pg_catalog.strpos(v_img, pg_catalog.chr(92)) > 0 THEN
      RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_OR_UNSAFE_IMAGE_URL', 'slide_id', v_id);
    END IF;

    -- Case A: Public Supabase CDN URL in idemo-public-assets
    IF v_img ~ '^https://[a-z0-9.-]+/storage/v1/object/public/idemo-public-assets/.+$' THEN
      v_pub_rel := pg_catalog.regexp_replace(
        v_img,
        '^https://[a-z0-9.-]+/storage/v1/object/public/idemo-public-assets/',
        ''
      );

      -- Tier 1: Own-country legacy canonical asset allowlist
      IF EXISTS (
        SELECT 1
        FROM public.country_partner_carousel_legacy_assets la
        WHERE UPPER(pg_catalog.btrim(la.country_code)) = v_cc
          AND la.public_path = v_pub_rel
      ) THEN
        v_media_entries := array_append(v_media_entries, v_slot_key || '|legacy|' || v_pub_rel);
        CONTINUE;
      END IF;

      -- Tier 2: Own-country promoted carousel WebP asset
      v_extracted_cc := idemo_internal.extract_carousel_media_country_code(v_pub_rel);
      IF v_extracted_cc IS NOT NULL AND v_extracted_cc = v_cc THEN
        v_media_entries := array_append(v_media_entries, v_slot_key || '|public_carousel|' || v_pub_rel);
        CONTINUE;
      END IF;

      RETURN jsonb_build_object(
        'valid', FALSE,
        'error', 'FOREIGN_OR_UNAPPROVED_PUBLIC_MEDIA',
        'slide_id', v_id,
        'public_path', v_pub_rel
      );
    END IF;

    -- Case B: Private staged carousel media path (ALLOWED ONLY in 'draft' mode; REJECTED in 'publish' mode)
    IF v_img LIKE 'recommendation-media/%' OR v_img LIKE 'countries/%' THEN
      v_priv_rel := CASE
        WHEN v_img LIKE 'recommendation-media/%' THEN substring(v_img FROM length('recommendation-media/') + 1)
        ELSE v_img
      END;
      v_extracted_cc := idemo_internal.extract_carousel_media_country_code(v_priv_rel);
      IF v_extracted_cc IS NULL OR v_extracted_cc <> v_cc THEN
        RETURN jsonb_build_object(
          'valid', FALSE,
          'error', 'FOREIGN_OR_MALFORMED_PRIVATE_CAROUSEL_MEDIA',
          'slide_id', v_id
        );
      END IF;
      IF v_mode = 'publish' THEN
        RETURN jsonb_build_object(
          'valid', FALSE,
          'error', 'UNPROMOTED_PRIVATE_MEDIA_IN_PUBLISH',
          'slide_id', v_id
        );
      END IF;
      v_private_count := v_private_count + 1;
      v_media_entries := array_append(v_media_entries, v_slot_key || '|staged_private|' || v_priv_rel);
      CONTINUE;
    END IF;

    -- Reject any arbitrary external host, javascript:, data:, or unverified local path
    RETURN jsonb_build_object(
      'valid', FALSE,
      'error', 'UNSUPPORTED_OR_UNOWNED_IMAGE_URL',
      'slide_id', v_id
    );
  END LOOP;

  -- Bind media_manifest entries (exact slot_id + object_path + asset_sha256) into media_manifest_sha256
  IF p_media_manifest IS NOT NULL AND pg_catalog.jsonb_array_length(p_media_manifest) > 0 THEN
    FOR v_manifest_item IN SELECT value FROM pg_catalog.jsonb_array_elements(p_media_manifest) LOOP
      IF pg_catalog.jsonb_typeof(v_manifest_item) <> 'object' THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'MALFORMED_MEDIA_MANIFEST_ITEM');
      END IF;
      IF COALESCE(v_manifest_item ->> 'asset_sha256', '') !~ '^[a-f0-9]{64}$' THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'INVALID_MEDIA_MANIFEST_ASSET_SHA256');
      END IF;
      v_priv_rel := pg_catalog.btrim(COALESCE(v_manifest_item ->> 'staged_object_path', ''));
      IF v_priv_rel <> '' THEN
        v_extracted_cc := idemo_internal.extract_carousel_media_country_code(v_priv_rel);
        IF v_extracted_cc IS NULL OR v_extracted_cc <> v_cc THEN
          RETURN jsonb_build_object('valid', FALSE, 'error', 'FOREIGN_MEDIA_MANIFEST_PATH');
        END IF;
      END IF;
      v_media_entries := array_append(
        v_media_entries,
        'manifest|'
          || COALESCE(v_manifest_item ->> 'slide_id', '')
          || '|' || v_priv_rel
          || '|' || COALESCE(v_manifest_item ->> 'asset_sha256', '')
      );
    END LOOP;
  END IF;

  SELECT pg_catalog.string_agg(x, E'\n' ORDER BY x COLLATE "C" ASC)
  INTO v_manifest_lines
  FROM unnest(v_media_entries) AS x;

  v_manifest_sha := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to('idemo-carousel-media-v1|' || v_cc || E'\n' || COALESCE(v_manifest_lines, ''), 'UTF8')),
    'hex'
  );
  v_content_sha := idemo_internal.compute_partner_carousel_canonical_sha256(v_cc, p_slides);

  RETURN jsonb_build_object(
    'valid', TRUE,
    'slide_count', v_count,
    'private_media_count', v_private_count,
    'content_sha256', v_content_sha,
    'media_manifest_sha256', v_manifest_sha
  );
END;
$$;

ALTER FUNCTION idemo_internal.validate_partner_carousel_payload(TEXT, JSONB, JSONB, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.validate_partner_carousel_payload(TEXT, JSONB, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.validate_partner_carousel_payload(TEXT, JSONB, JSONB, TEXT) TO service_role;

-- 2.6 Trigger Function: Permanent Deletion Guard (Versions, Legacy Allowlist, Idempotency)
CREATE OR REPLACE FUNCTION idemo_internal.prevent_carousel_history_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION USING
    ERRCODE = '42501',
    MESSAGE = 'CAROUSEL_HISTORY_IMMUTABLE: Physical deletion or tampering of carousel history, legacy asset allowlist, or idempotency ledger is prohibited.';
END;
$$;

ALTER FUNCTION idemo_internal.prevent_carousel_history_delete() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.prevent_carousel_history_delete() FROM PUBLIC, anon, authenticated, service_role;

-- 2.7 Trigger Function: Strict Historical Content & Lifecycle Immutability Guard
CREATE OR REPLACE FUNCTION idemo_internal.enforce_carousel_version_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_commit_active BOOLEAN := (COALESCE(pg_catalog.current_setting('idemo.carousel_publish_commit_active', TRUE), '') = 'on');
BEGIN
  -- Core identity & provenance fields are ALWAYS immutable in EVERY status
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.country_code IS DISTINCT FROM OLD.country_code
     OR NEW.version_number IS DISTINCT FROM OLD.version_number
     OR NEW.schema_version IS DISTINCT FROM OLD.schema_version
     OR NEW.provenance_source IS DISTINCT FROM OLD.provenance_source
     OR NEW.provenance_migration IS DISTINCT FROM OLD.provenance_migration
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.parent_version_id IS DISTINCT FROM OLD.parent_version_id
     OR NEW.rollback_target_version_id IS DISTINCT FROM OLD.rollback_target_version_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'CAROUSEL_IDENTITY_IMMUTABLE: Version identity, country ownership, provenance, and parent references cannot be altered.';
  END IF;

  -- Terminal archived state can never be mutated
  IF OLD.status = 'archived' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'CAROUSEL_ARCHIVED_TERMINAL: Archived carousel versions are permanently immutable.';
  END IF;

  -- Once a version has been published or left active review, its content, hashes,
  -- and original approval/publication attribution are PERMANENTLY IMMUTABLE.
  IF OLD.status IN ('published', 'superseded', 'withdrawn', 'rolled_back') THEN
    IF NEW.slides IS DISTINCT FROM OLD.slides
       OR NEW.media_manifest IS DISTINCT FROM OLD.media_manifest
       OR NEW.promoted_media_paths IS DISTINCT FROM OLD.promoted_media_paths
       OR NEW.content_sha256 IS DISTINCT FROM OLD.content_sha256
       OR NEW.media_manifest_sha256 IS DISTINCT FROM OLD.media_manifest_sha256
       OR NEW.approved_content_sha256 IS DISTINCT FROM OLD.approved_content_sha256
       OR NEW.approved_media_sha256 IS DISTINCT FROM OLD.approved_media_sha256
       OR NEW.approved_by IS DISTINCT FROM OLD.approved_by
       OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
       OR NEW.approver_authority_scope IS DISTINCT FROM OLD.approver_authority_scope
       OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
       OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
       OR NEW.published_by IS DISTINCT FROM OLD.published_by
       OR NEW.published_at IS DISTINCT FROM OLD.published_at
       OR NEW.published_authority IS DISTINCT FROM OLD.published_authority THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'CAROUSEL_HISTORICAL_CONTENT_IMMUTABLE: Historical slides, media manifests, hashes, and original approval/publication attribution cannot be modified.';
    END IF;

    -- Explicitly allowed lifecycle metadata transitions ONLY
    IF OLD.status = 'published' AND NEW.status NOT IN ('superseded', 'rolled_back', 'withdrawn') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CAROUSEL_TRANSITION: published may transition only to superseded, rolled_back, or withdrawn.';
    END IF;
    IF OLD.status IN ('superseded', 'rolled_back', 'withdrawn') AND NEW.status <> 'archived' THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CAROUSEL_TRANSITION: historical status may transition only to archived.';
    END IF;
    RETURN NEW;
  END IF;

  -- Non-draft working states (pending_review, approved): block silent content/hash edits
  IF OLD.status = 'pending_review' THEN
    IF NEW.slides IS DISTINCT FROM OLD.slides
       OR NEW.media_manifest IS DISTINCT FROM OLD.media_manifest
       OR NEW.content_sha256 IS DISTINCT FROM OLD.content_sha256
       OR NEW.media_manifest_sha256 IS DISTINCT FROM OLD.media_manifest_sha256 THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'CAROUSEL_REVIEW_LOCKED: Slides and media cannot be modified while pending_review; reject back to draft first.';
    END IF;
    IF NEW.status NOT IN ('draft', 'approved') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CAROUSEL_TRANSITION: pending_review may transition only to draft or approved.';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status = 'approved' THEN
    IF NEW.status = 'draft' THEN
      -- Rejecting back to draft must clear approval metadata
      IF NEW.slides IS DISTINCT FROM OLD.slides
         OR NEW.media_manifest IS DISTINCT FROM OLD.media_manifest
         OR NEW.content_sha256 IS DISTINCT FROM OLD.content_sha256
         OR NEW.media_manifest_sha256 IS DISTINCT FROM OLD.media_manifest_sha256 THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'CAROUSEL_REJECT_NO_CONTENT_MUTATION: Rejecting an approved version cannot simultaneously alter slides.';
      END IF;
      RETURN NEW;
    END IF;

    IF NEW.status = 'published' THEN
      -- Atomic publish finalization permitted ONLY via service_role commit RPC
      IF NOT v_commit_active THEN
        RAISE EXCEPTION USING
          ERRCODE = '42501',
          MESSAGE = 'CAROUSEL_PUBLISH_RPC_REQUIRED: Publishing requires atomic idemo_commit_partner_carousel_publish_secure execution.';
      END IF;
      -- Original approval attribution stays locked even during atomic promotion
      IF NEW.approved_by IS DISTINCT FROM OLD.approved_by
         OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
         OR NEW.approver_authority_scope IS DISTINCT FROM OLD.approver_authority_scope
         OR NEW.approved_media_sha256 IS DISTINCT FROM OLD.approved_media_sha256
         OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
         OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'CAROUSEL_APPROVAL_IMMUTABLE: Approval attribution cannot be altered during publication.';
      END IF;
      RETURN NEW;
    END IF;

    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CAROUSEL_TRANSITION: approved may transition only to draft or published.';
  END IF;

  -- OLD.status = 'draft': allow draft content updates or submission to pending_review ONLY
  IF OLD.status = 'draft' AND NEW.status NOT IN ('draft', 'pending_review') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CAROUSEL_TRANSITION: draft may transition only to draft or pending_review.';
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.enforce_carousel_version_immutability() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.enforce_carousel_version_immutability() FROM PUBLIC, anon, authenticated, service_role;

-- 2.8 Trigger Function: Same-Country Parent / Rollback / Supersession Reference Guard
CREATE OR REPLACE FUNCTION idemo_internal.enforce_carousel_same_country_refs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref RECORD;
BEGIN
  IF NEW.parent_version_id IS NOT NULL THEN
    SELECT id, country_code INTO v_ref
    FROM public.country_partner_carousel_versions
    WHERE id = NEW.parent_version_id;
    IF NOT FOUND OR UPPER(pg_catalog.btrim(v_ref.country_code)) <> UPPER(pg_catalog.btrim(NEW.country_code)) THEN
      RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'CAROUSEL_CROSS_COUNTRY_PARENT_REF: parent_version_id must belong to the same country.';
    END IF;
  END IF;

  IF NEW.rollback_target_version_id IS NOT NULL THEN
    SELECT id, country_code, status INTO v_ref
    FROM public.country_partner_carousel_versions
    WHERE id = NEW.rollback_target_version_id;
    IF NOT FOUND OR UPPER(pg_catalog.btrim(v_ref.country_code)) <> UPPER(pg_catalog.btrim(NEW.country_code)) THEN
      RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'CAROUSEL_CROSS_COUNTRY_ROLLBACK_REF: rollback_target_version_id must belong to the same country.';
    END IF;
    IF v_ref.status = 'withdrawn' THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'CAROUSEL_ROLLBACK_WITHDRAWN_BLOCKED: Cannot reference a withdrawn version as rollback target.';
    END IF;
  END IF;

  IF NEW.superseded_by_version_id IS NOT NULL THEN
    SELECT id, country_code INTO v_ref
    FROM public.country_partner_carousel_versions
    WHERE id = NEW.superseded_by_version_id;
    IF NOT FOUND OR UPPER(pg_catalog.btrim(v_ref.country_code)) <> UPPER(pg_catalog.btrim(NEW.country_code)) THEN
      RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'CAROUSEL_CROSS_COUNTRY_SUPERSEDE_REF: superseded_by_version_id must belong to the same country.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.enforce_carousel_same_country_refs() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.enforce_carousel_same_country_refs() FROM PUBLIC, anon, authenticated, service_role;

-- Attach all 5 triggers deterministically
DROP TRIGGER IF EXISTS trg_carousel_versions_prevent_delete ON public.country_partner_carousel_versions;
CREATE TRIGGER trg_carousel_versions_prevent_delete
  BEFORE DELETE ON public.country_partner_carousel_versions
  FOR EACH ROW EXECUTE FUNCTION idemo_internal.prevent_carousel_history_delete();

DROP TRIGGER IF EXISTS trg_carousel_versions_protect_immutability ON public.country_partner_carousel_versions;
CREATE TRIGGER trg_carousel_versions_protect_immutability
  BEFORE UPDATE ON public.country_partner_carousel_versions
  FOR EACH ROW EXECUTE FUNCTION idemo_internal.enforce_carousel_version_immutability();

DROP TRIGGER IF EXISTS trg_carousel_versions_same_country_refs ON public.country_partner_carousel_versions;
CREATE TRIGGER trg_carousel_versions_same_country_refs
  BEFORE INSERT OR UPDATE ON public.country_partner_carousel_versions
  FOR EACH ROW EXECUTE FUNCTION idemo_internal.enforce_carousel_same_country_refs();

DROP TRIGGER IF EXISTS trg_carousel_legacy_assets_immutable ON public.country_partner_carousel_legacy_assets;
CREATE TRIGGER trg_carousel_legacy_assets_immutable
  BEFORE UPDATE OR DELETE ON public.country_partner_carousel_legacy_assets
  FOR EACH ROW EXECUTE FUNCTION idemo_internal.prevent_carousel_history_delete();

DROP TRIGGER IF EXISTS trg_carousel_idempotency_immutable ON public.country_partner_carousel_idempotency;
CREATE TRIGGER trg_carousel_idempotency_immutable
  BEFORE UPDATE OR DELETE ON public.country_partner_carousel_idempotency
  FOR EACH ROW EXECUTE FUNCTION idemo_internal.prevent_carousel_history_delete();

-- ============================================================================
-- 3. PUBLIC NARROW RLS WRAPPERS (2 — STRICTLY BOUND TO auth.uid())
--    Prevents direct authenticated invocation of idemo_internal.* functions.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_user_can_read_country_carousel_studio(
  p_country_code TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.user_can_read_carousel_studio(auth.uid(), p_country_code);
$$;

ALTER FUNCTION public.idemo_user_can_read_country_carousel_studio(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_user_can_read_country_carousel_studio(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_read_country_carousel_studio(TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.idemo_user_can_access_carousel_media_object(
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
  v_cc TEXT;
BEGIN
  IF v_uid IS NULL OR pg_catalog.btrim(COALESCE(p_bucket_id, '')) <> 'recommendation-media' THEN
    RETURN FALSE;
  END IF;

  -- Strictly disjoint from recommendation media paths (requires /carousel/ segment + .webp)
  v_cc := idemo_internal.extract_carousel_media_country_code(p_object_name);
  IF v_cc IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN idemo_internal.user_can_manage_carousel_drafts(v_uid, v_cc);
END;
$$;

ALTER FUNCTION public.idemo_user_can_access_carousel_media_object(TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_user_can_access_carousel_media_object(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_access_carousel_media_object(TEXT, TEXT) TO authenticated, service_role;

-- ============================================================================
-- 4. TABLE PRIVILEGES, RLS POLICIES & ADDITIVE DISJOINT STORAGE POLICIES
-- ============================================================================

-- Strict zero-trust table privileges (ZERO direct INSERT/UPDATE/DELETE for anon or authenticated)
ALTER TABLE public.country_partner_carousel_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.country_partner_carousel_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.country_partner_carousel_versions TO authenticated, service_role;
GRANT INSERT, UPDATE ON TABLE public.country_partner_carousel_versions TO service_role;

ALTER TABLE public.country_partner_carousel_legacy_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.country_partner_carousel_legacy_assets FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.country_partner_carousel_legacy_assets TO authenticated, service_role;
GRANT INSERT ON TABLE public.country_partner_carousel_legacy_assets TO service_role;

ALTER TABLE public.country_partner_carousel_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.country_partner_carousel_idempotency FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.country_partner_carousel_idempotency TO service_role;

DROP POLICY IF EXISTS carousel_versions_studio_scoped_select ON public.country_partner_carousel_versions;
CREATE POLICY carousel_versions_studio_scoped_select
  ON public.country_partner_carousel_versions
  FOR SELECT TO authenticated
  USING (public.idemo_user_can_read_country_carousel_studio(country_code));

DROP POLICY IF EXISTS carousel_legacy_assets_studio_select ON public.country_partner_carousel_legacy_assets;
CREATE POLICY carousel_legacy_assets_studio_select
  ON public.country_partner_carousel_legacy_assets
  FOR SELECT TO authenticated
  USING (public.idemo_user_can_read_country_carousel_studio(country_code));

-- Additive storage.objects policies strictly disjoint from existing recommendation media policies
-- (NEVER drops or alters existing idemo_super_admin_*_country_recommendation_media policies)
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS idemo_carousel_media_insert_scoped ON storage.objects;
    CREATE POLICY idemo_carousel_media_insert_scoped
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'recommendation-media'
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND public.idemo_user_can_access_carousel_media_object(bucket_id, name)
      );

    DROP POLICY IF EXISTS idemo_carousel_media_select_scoped ON storage.objects;
    CREATE POLICY idemo_carousel_media_select_scoped
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'recommendation-media'
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND public.idemo_user_can_access_carousel_media_object(bucket_id, name)
      );

    DROP POLICY IF EXISTS idemo_carousel_media_update_scoped ON storage.objects;
    CREATE POLICY idemo_carousel_media_update_scoped
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'recommendation-media'
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND public.idemo_user_can_access_carousel_media_object(bucket_id, name)
      )
      WITH CHECK (
        bucket_id = 'recommendation-media'
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND public.idemo_user_can_access_carousel_media_object(bucket_id, name)
      );
  END IF;
END $$;

-- ============================================================================
-- 5. PUBLIC READ-ONLY PROJECTION VIEW (1 VIEW — ZERO DRAFTS, ZERO ZZ, ZERO PII)
--    Explicitly security_invoker = false (owned by postgres) so anon can read
--    ONLY the sanitized live projection without direct table SELECT privilege.
-- ============================================================================
CREATE OR REPLACE VIEW public.v_live_country_partner_carousels
WITH (security_invoker = false)
AS
SELECT
  v.country_code,
  v.id AS version_id,
  v.version_number,
  v.schema_version,
  v.content_sha256,
  v.published_at,
  COALESCE(NULLIF(pg_catalog.btrim(c.config ->> 'ianaTimeZone'), ''), 'UTC') AS iana_timezone,
  v.slides
FROM public.country_partner_carousel_versions v
JOIN public.countries c
  ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(v.country_code))
WHERE v.status = 'published'
  AND UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) = 'LIVE'
  AND COALESCE(c.is_test_country, FALSE) = FALSE
  AND UPPER(pg_catalog.btrim(c.code)) <> 'ZZ'
  AND COALESCE((c.config -> 'capabilities' ->> 'partnerCarouselConfigured')::BOOLEAN, FALSE) = TRUE;

ALTER VIEW public.v_live_country_partner_carousels OWNER TO postgres;
REVOKE ALL ON TABLE public.v_live_country_partner_carousels FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.v_live_country_partner_carousels TO anon, authenticated, service_role;

-- ============================================================================
-- 6. FIVE AUTHORITATIVE SERVER-SIDE RPCs
-- ============================================================================

-- RPC 1: Public Read-Only Live Carousel Sync (with ETag & Authoritative Suppression Signals)
CREATE OR REPLACE FUNCTION public.idemo_get_live_partner_carousel(
  p_country_code TEXT,
  p_known_sha256 TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_known TEXT := LOWER(pg_catalog.btrim(COALESCE(p_known_sha256, '')));
  v_country RECORD;
  v_live RECORD;
  v_withdrawn RECORD;
  v_cap_enabled BOOLEAN := FALSE;
  v_suppression_token TEXT;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object(
      'status', 'unconfigured',
      'schema_version', 1,
      'suppress_local_cache', TRUE,
      'suppression_reason', 'invalid_country_code',
      'server_time', v_now
    );
  END IF;

  IF v_cc = 'ZZ' THEN
    RETURN jsonb_build_object(
      'status', 'blocked_test_country',
      'schema_version', 1,
      'country_code', v_cc,
      'suppress_local_cache', TRUE,
      'suppression_reason', 'test_country_isolated',
      'server_time', v_now
    );
  END IF;

  SELECT
    c.code,
    UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) AS launch_status,
    COALESCE(c.is_test_country, FALSE) AS is_test_country,
    COALESCE(c.config, '{}'::jsonb) AS config,
    COALESCE(NULLIF(pg_catalog.btrim(c.config ->> 'ianaTimeZone'), ''), 'UTC') AS iana_timezone,
    c.updated_at AS country_updated_at
  INTO v_country
  FROM public.countries c
  WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'status', 'unconfigured',
      'schema_version', 1,
      'country_code', v_cc,
      'suppress_local_cache', TRUE,
      'suppression_reason', 'country_not_found',
      'server_time', v_now
    );
  END IF;

  IF v_country.is_test_country = TRUE THEN
    RETURN jsonb_build_object(
      'status', 'blocked_test_country',
      'schema_version', 1,
      'country_code', v_cc,
      'suppress_local_cache', TRUE,
      'suppression_reason', 'test_country_isolated',
      'server_time', v_now
    );
  END IF;

  IF v_country.launch_status = 'SUSPENDED' THEN
    v_suppression_token := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to('idemo-suppress|' || v_cc || '|suspended|' || COALESCE(v_country.country_updated_at::TEXT, ''), 'UTF8')),
      'hex'
    );
    RETURN jsonb_build_object(
      'status', 'suspended',
      'schema_version', 1,
      'country_code', v_cc,
      'suppress_local_cache', TRUE,
      'suppression_reason', 'country_suspended',
      'suppression_token', v_suppression_token,
      'server_time', v_now
    );
  END IF;

  IF v_country.launch_status <> 'LIVE' THEN
    RETURN jsonb_build_object(
      'status', 'unconfigured',
      'schema_version', 1,
      'country_code', v_cc,
      'suppress_local_cache', TRUE,
      'suppression_reason', 'country_not_live',
      'server_time', v_now
    );
  END IF;

  v_cap_enabled := COALESCE((v_country.config -> 'capabilities' ->> 'partnerCarouselConfigured')::BOOLEAN, FALSE);
  IF NOT v_cap_enabled THEN
    v_suppression_token := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to('idemo-suppress|' || v_cc || '|capability_disabled|' || COALESCE(v_country.country_updated_at::TEXT, ''), 'UTF8')),
      'hex'
    );
    RETURN jsonb_build_object(
      'status', 'unconfigured',
      'schema_version', 1,
      'country_code', v_cc,
      'suppress_local_cache', TRUE,
      'suppression_reason', 'capability_disabled',
      'suppression_token', v_suppression_token,
      'server_time', v_now
    );
  END IF;

  SELECT v.id, v.version_number, v.schema_version, v.content_sha256, v.published_at, v.slides
  INTO v_live
  FROM public.country_partner_carousel_versions v
  WHERE UPPER(pg_catalog.btrim(v.country_code)) = v_cc
    AND v.status = 'published'
  LIMIT 1;

  IF FOUND THEN
    IF v_known <> '' AND v_known = v_live.content_sha256 THEN
      RETURN jsonb_build_object(
        'status', 'not_modified',
        'schema_version', v_live.schema_version,
        'country_code', v_cc,
        'version_id', v_live.id,
        'version_number', v_live.version_number,
        'content_sha256', v_live.content_sha256,
        'published_at', v_live.published_at,
        'iana_timezone', v_country.iana_timezone,
        'suppress_local_cache', FALSE,
        'server_time', v_now
      );
    END IF;

    RETURN jsonb_build_object(
      'status', 'ok',
      'schema_version', v_live.schema_version,
      'country_code', v_cc,
      'version_id', v_live.id,
      'version_number', v_live.version_number,
      'content_sha256', v_live.content_sha256,
      'published_at', v_live.published_at,
      'iana_timezone', v_country.iana_timezone,
      'suppress_local_cache', FALSE,
      'slides', v_live.slides,
      'server_time', v_now
    );
  END IF;

  -- Check if an authoritative withdrawal occurred with no subsequent publication
  SELECT v.id, v.version_number, v.withdrawn_at
  INTO v_withdrawn
  FROM public.country_partner_carousel_versions v
  WHERE UPPER(pg_catalog.btrim(v.country_code)) = v_cc
    AND v.status = 'withdrawn'
  ORDER BY v.version_number DESC
  LIMIT 1;

  IF FOUND THEN
    v_suppression_token := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to('idemo-suppress|' || v_cc || '|withdrawn|' || v_withdrawn.version_number::TEXT || '|' || COALESCE(v_withdrawn.withdrawn_at::TEXT, ''), 'UTF8')),
      'hex'
    );
    RETURN jsonb_build_object(
      'status', 'withdrawn',
      'schema_version', 1,
      'country_code', v_cc,
      'withdrawn_version_id', v_withdrawn.id,
      'withdrawn_version_number', v_withdrawn.version_number,
      'withdrawn_at', v_withdrawn.withdrawn_at,
      'suppress_local_cache', TRUE,
      'suppression_reason', 'schedule_withdrawn',
      'suppression_token', v_suppression_token,
      'server_time', v_now
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'unconfigured',
    'schema_version', 1,
    'country_code', v_cc,
    'suppress_local_cache', TRUE,
    'suppression_reason', 'no_published_schedule',
    'server_time', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_get_live_partner_carousel(TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_live_partner_carousel(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_live_partner_carousel(TEXT, TEXT) TO anon, authenticated, service_role;

-- RPC 2: Studio Scoped Version List & Live Operator Permission Evaluator
CREATE OR REPLACE FUNCTION public.idemo_list_country_partner_carousel_versions_secure(
  p_country_code TEXT,
  p_limit INTEGER DEFAULT 25
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_limit INTEGER := GREATEST(1, LEAST(COALESCE(p_limit, 25), 100));
  v_is_creator BOOLEAN := FALSE;
  v_is_super BOOLEAN := FALSE;
  v_can_edit BOOLEAN := FALSE;
  v_can_approve BOOLEAN := FALSE;
  v_can_publish BOOLEAN := FALSE;
  v_assigned_role TEXT := NULL;
  v_country RECORD;
  v_versions JSONB := '[]'::jsonb;
  v_legacy_assets JSONB := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_can_read_carousel_studio(v_uid, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_COUNTRY_SCOPE');
  END IF;

  v_is_creator := idemo_internal.user_is_creator(v_uid);
  v_is_super := idemo_internal.user_is_super_admin(v_uid);
  v_can_edit := idemo_internal.user_can_manage_carousel_drafts(v_uid, v_cc);
  v_can_approve := idemo_internal.user_can_approve_country_media(v_uid, v_cc);
  v_can_publish := idemo_internal.user_can_publish_live_country_release(v_uid, v_cc);

  SELECT sca.assigned_role
  INTO v_assigned_role
  FROM public.studio_country_access sca
  WHERE sca.auth_user_id = v_uid
    AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
    AND sca.is_active = TRUE
  LIMIT 1;

  SELECT
    c.code, c.slug, c.name_en, c.public_launch_status,
    COALESCE(c.allow_franchise_direct_publish, FALSE) AS allow_franchise_direct_publish,
    COALESCE((c.config -> 'capabilities' ->> 'partnerCarouselConfigured')::BOOLEAN, FALSE) AS partner_carousel_configured,
    COALESCE(NULLIF(pg_catalog.btrim(c.config ->> 'ianaTimeZone'), ''), 'UTC') AS iana_timezone
  INTO v_country
  FROM public.countries c
  WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.version_number DESC), '[]'::jsonb)
  INTO v_versions
  FROM (
    SELECT
      id, country_code, version_number, schema_version, etag_revision, status,
      slides, media_manifest, promoted_media_paths, content_sha256, media_manifest_sha256,
      approved_content_sha256, approved_media_sha256, change_reason, provenance_source,
      provenance_migration, parent_version_id, rollback_target_version_id, superseded_by_version_id,
      created_by, updated_by, submitted_by, submitted_at, rejected_by, rejected_at, rejection_reason,
      approved_by, approved_at, approver_authority_scope, published_by, published_at, published_authority,
      superseded_at, withdrawn_by, withdrawn_at, withdrawal_reason, archived_by, archived_at,
      created_at, updated_at
    FROM public.country_partner_carousel_versions
    WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
    ORDER BY version_number DESC
    LIMIT v_limit
  ) t;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('public_path', la.public_path, 'asset_tier', la.asset_tier) ORDER BY la.public_path ASC), '[]'::jsonb)
  INTO v_legacy_assets
  FROM public.country_partner_carousel_legacy_assets la
  WHERE UPPER(pg_catalog.btrim(la.country_code)) = v_cc;

  RETURN jsonb_build_object(
    'success', TRUE,
    'country', jsonb_build_object(
      'code', v_country.code,
      'slug', v_country.slug,
      'name_en', v_country.name_en,
      'public_launch_status', v_country.public_launch_status,
      'allow_franchise_direct_publish', v_country.allow_franchise_direct_publish,
      'partner_carousel_configured', v_country.partner_carousel_configured,
      'iana_timezone', v_country.iana_timezone
    ),
    'permissions', jsonb_build_object(
      'is_creator', v_is_creator,
      'is_super_admin', v_is_super,
      'assigned_role', CASE WHEN v_is_creator THEN 'creator' WHEN v_assigned_role IS NOT NULL THEN v_assigned_role WHEN v_is_super THEN 'super_admin' ELSE NULL END,
      'can_read', TRUE,
      'can_edit_draft', v_can_edit,
      'can_approve_editorial_and_media', v_can_approve,
      'can_publish_live', v_can_publish,
      'can_rollback_live', v_can_publish,
      'can_withdraw_live', (v_can_publish OR v_is_creator),
      'can_activate_capability', v_is_creator
    ),
    'versions', v_versions,
    'legacy_assets', v_legacy_assets
  );
END;
$$;

ALTER FUNCTION public.idemo_list_country_partner_carousel_versions_secure(TEXT, INTEGER) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_list_country_partner_carousel_versions_secure(TEXT, INTEGER) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_list_country_partner_carousel_versions_secure(TEXT, INTEGER) TO authenticated, service_role;

-- RPC 3: Save or Create Country Carousel Draft (Optimistic Concurrency + Idempotency)
CREATE OR REPLACE FUNCTION public.idemo_save_partner_carousel_draft_secure(
  p_country_code TEXT,
  p_slides JSONB,
  p_media_manifest JSONB DEFAULT '[]'::jsonb,
  p_change_reason TEXT DEFAULT NULL,
  p_expected_version_id UUID DEFAULT NULL,
  p_expected_etag_revision INTEGER DEFAULT NULL,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_reason TEXT := pg_catalog.btrim(COALESCE(p_change_reason, ''));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_country RECORD;
  v_idem RECORD;
  v_working RECORD;
  v_live_id UUID;
  v_validation JSONB;
  v_next_ver INTEGER;
  v_saved RECORD;
  v_actor_role TEXT;
  v_response JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_can_manage_carousel_drafts(v_uid, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_DRAFT_AUTHORITY');
  END IF;
  IF length(v_reason) < 5 OR length(v_reason) > 1000 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CHANGE_REASON_REQUIRED', 'message', 'A change reason (5-1000 characters) is mandatory under Principle 29.');
  END IF;

  -- Serialize all mutations for this country
  SELECT c.code, COALESCE(c.is_test_country, FALSE) AS is_test_country
  INTO v_country
  FROM public.countries c
  WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND OR v_country.is_test_country = TRUE OR v_cc = 'ZZ' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND_OR_TEST');
  END IF;

  -- Deterministic idempotency replay
  IF p_idempotency_key IS NOT NULL THEN
    SELECT response_payload INTO v_idem
    FROM public.country_partner_carousel_idempotency
    WHERE country_code = v_country.code
      AND operation = 'save_draft'
      AND idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_idem.response_payload || jsonb_build_object('idempotent_replay', TRUE);
    END IF;
  END IF;

  -- Validate slides & country media ownership in 'draft' mode
  v_validation := idemo_internal.validate_partner_carousel_payload(
    v_country.code,
    p_slides,
    COALESCE(p_media_manifest, '[]'::jsonb),
    'draft'
  );
  IF COALESCE((v_validation ->> 'valid')::BOOLEAN, FALSE) IS NOT TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', COALESCE(v_validation ->> 'error', 'VALIDATION_FAILED'), 'details', v_validation);
  END IF;

  v_actor_role := CASE
    WHEN idemo_internal.user_is_creator(v_uid) THEN 'creator'
    WHEN idemo_internal.user_is_country_super_admin(v_uid, v_country.code) THEN 'country_super_admin'
    WHEN idemo_internal.user_is_super_admin(v_uid) THEN 'super_admin'
    ELSE COALESCE(
      (SELECT sca.assigned_role FROM public.studio_country_access sca
       WHERE sca.auth_user_id = v_uid AND UPPER(pg_catalog.btrim(sca.country_code)) = v_country.code AND sca.is_active = TRUE LIMIT 1),
      'studio_operator'
    )
  END;

  -- Inspect existing open working version (draft / pending_review / approved)
  SELECT * INTO v_working
  FROM public.country_partner_carousel_versions
  WHERE country_code = v_country.code
    AND status IN ('draft', 'pending_review', 'approved')
  FOR UPDATE;

  IF FOUND THEN
    IF v_working.status <> 'draft' THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'WORKING_VERSION_LOCKED_IN_REVIEW',
        'status', v_working.status,
        'version_id', v_working.id,
        'etag_revision', v_working.etag_revision
      );
    END IF;

    -- Optimistic concurrency strictly binds BOTH exact version UUID AND expected etag_revision
    IF p_expected_version_id IS NULL OR p_expected_version_id <> v_working.id THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'STALE_VERSION_ID',
        'current_version_id', v_working.id,
        'current_etag_revision', v_working.etag_revision
      );
    END IF;
    IF p_expected_etag_revision IS NULL OR p_expected_etag_revision <> v_working.etag_revision THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'STALE_REVISION',
        'current_version_id', v_working.id,
        'current_etag_revision', v_working.etag_revision
      );
    END IF;

    UPDATE public.country_partner_carousel_versions
    SET
      slides = p_slides,
      media_manifest = COALESCE(p_media_manifest, '[]'::jsonb),
      content_sha256 = v_validation ->> 'content_sha256',
      media_manifest_sha256 = v_validation ->> 'media_manifest_sha256',
      -- Any draft mutation clears prior approval metadata (Principle 40 content-bound approval)
      approved_by = NULL,
      approved_at = NULL,
      approver_authority_scope = NULL,
      approved_content_sha256 = NULL,
      approved_media_sha256 = NULL,
      change_reason = v_reason,
      updated_by = v_uid,
      etag_revision = etag_revision + 1,
      updated_at = v_now
    WHERE id = v_working.id
    RETURNING * INTO v_saved;
  ELSE
    -- Creating a brand-new draft: reject if caller thought they were editing an older version UUID
    IF p_expected_version_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'STALE_VERSION_ID',
        'message', 'Expected working draft no longer exists.'
      );
    END IF;

    SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_ver
    FROM public.country_partner_carousel_versions
    WHERE country_code = v_country.code;

    SELECT id INTO v_live_id
    FROM public.country_partner_carousel_versions
    WHERE country_code = v_country.code AND status = 'published'
    LIMIT 1;

    INSERT INTO public.country_partner_carousel_versions (
      country_code, version_number, schema_version, etag_revision, status,
      slides, media_manifest, content_sha256, media_manifest_sha256,
      change_reason, provenance_source, parent_version_id,
      created_by, updated_by, created_at, updated_at
    ) VALUES (
      v_country.code, v_next_ver, 1, 1, 'draft',
      p_slides, COALESCE(p_media_manifest, '[]'::jsonb),
      v_validation ->> 'content_sha256', v_validation ->> 'media_manifest_sha256',
      v_reason, 'studio_operator', v_live_id,
      v_uid, v_uid, v_now, v_now
    ) RETURNING * INTO v_saved;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_uid, v_actor_role, 'CAROUSEL_DRAFT_SAVED', 'country_partner_carousel_version', v_saved.id, 'success',
    jsonb_build_object(
      'country_code', v_country.code,
      'version_number', v_saved.version_number,
      'etag_revision', v_saved.etag_revision,
      'content_sha256', v_saved.content_sha256,
      'media_manifest_sha256', v_saved.media_manifest_sha256,
      'change_reason', v_reason
    )
  );

  v_response := jsonb_build_object(
    'success', TRUE,
    'country_code', v_country.code,
    'version_id', v_saved.id,
    'version_number', v_saved.version_number,
    'etag_revision', v_saved.etag_revision,
    'status', v_saved.status,
    'content_sha256', v_saved.content_sha256,
    'media_manifest_sha256', v_saved.media_manifest_sha256
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO public.country_partner_carousel_idempotency (
      country_code, operation, idempotency_key, version_id, actor_auth_user_id, response_payload
    ) VALUES (
      v_country.code, 'save_draft', p_idempotency_key, v_saved.id, v_uid, v_response
    );
  END IF;

  RETURN v_response;
END;
$$;

ALTER FUNCTION public.idemo_save_partner_carousel_draft_secure(TEXT, JSONB, JSONB, TEXT, UUID, INTEGER, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_save_partner_carousel_draft_secure(TEXT, JSONB, JSONB, TEXT, UUID, INTEGER, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_save_partner_carousel_draft_secure(TEXT, JSONB, JSONB, TEXT, UUID, INTEGER, UUID) TO authenticated, service_role;

-- RPC 4: Deterministic Lifecycle Transitions (submit_review, reject_to_draft,
--        approve_editorial_and_media, withdraw, rollback, archive)
CREATE OR REPLACE FUNCTION public.idemo_transition_partner_carousel_lifecycle_secure(
  p_country_code TEXT,
  p_version_id UUID,
  p_action TEXT,
  p_change_reason TEXT,
  p_expected_etag_revision INTEGER,
  p_expected_published_version_id UUID DEFAULT NULL,
  p_target_rollback_version_id UUID DEFAULT NULL,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_action TEXT := LOWER(pg_catalog.btrim(COALESCE(p_action, '')));
  v_reason TEXT := pg_catalog.btrim(COALESCE(p_change_reason, ''));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_country RECORD;
  v_idem RECORD;
  v_ver RECORD;
  v_live RECORD;
  v_target RECORD;
  v_new_ver RECORD;
  v_next_num INTEGER;
  v_validation JSONB;
  v_is_creator BOOLEAN := FALSE;
  v_is_csa BOOLEAN := FALSE;
  v_actor_role TEXT;
  v_approver_scope TEXT;
  v_publish_authority TEXT;
  v_has_working_draft BOOLEAN := FALSE;
  v_response JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_action NOT IN ('submit_review', 'reject_to_draft', 'approve_editorial_and_media', 'withdraw', 'rollback', 'archive') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ACTION');
  END IF;
  IF length(v_reason) < 5 OR length(v_reason) > 1000 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CHANGE_REASON_REQUIRED');
  END IF;

  -- Serialize country operations
  SELECT c.code, COALESCE(c.is_test_country, FALSE) AS is_test_country, UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) AS launch_status
  INTO v_country
  FROM public.countries c
  WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND OR v_country.is_test_country = TRUE OR v_cc = 'ZZ' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND_OR_TEST');
  END IF;

  -- Revalidate active, email-confirmed, unbanned caller account on every protected call
  IF NOT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = v_uid
      AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now)
  ) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'ACCOUNT_INACTIVE_OR_REVOKED');
  END IF;

  -- Idempotency replay check (returns original response without duplicating transitions/audit logs)
  IF p_idempotency_key IS NOT NULL THEN
    SELECT response_payload INTO v_idem
    FROM public.country_partner_carousel_idempotency
    WHERE country_code = v_country.code
      AND operation = v_action
      AND idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_idem.response_payload || jsonb_build_object('idempotent_replay', TRUE);
    END IF;
  END IF;

  v_is_creator := idemo_internal.user_is_creator(v_uid);
  v_is_csa := idemo_internal.user_is_country_super_admin(v_uid, v_country.code);
  v_actor_role := CASE
    WHEN v_is_creator THEN 'creator'
    WHEN v_is_csa THEN 'country_super_admin'
    WHEN idemo_internal.user_is_super_admin(v_uid) THEN 'super_admin'
    ELSE COALESCE(
      (SELECT sca.assigned_role FROM public.studio_country_access sca
       WHERE sca.auth_user_id = v_uid AND UPPER(pg_catalog.btrim(sca.country_code)) = v_country.code AND sca.is_active = TRUE LIMIT 1),
      'unauthorized'
    )
  END;

  -- ── ACTION: submit_review (draft -> pending_review) ──
  IF v_action = 'submit_review' THEN
    IF NOT idemo_internal.user_can_manage_carousel_drafts(v_uid, v_country.code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_SUBMIT_AUTHORITY');
    END IF;

    SELECT * INTO v_ver FROM public.country_partner_carousel_versions
    WHERE id = p_version_id AND country_code = v_country.code FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'VERSION_NOT_FOUND_IN_COUNTRY');
    END IF;
    IF v_ver.status <> 'draft' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATE_FOR_SUBMIT', 'current_status', v_ver.status);
    END IF;
    IF p_expected_etag_revision IS NULL OR p_expected_etag_revision <> v_ver.etag_revision THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_REVISION', 'current_etag_revision', v_ver.etag_revision);
    END IF;

    UPDATE public.country_partner_carousel_versions
    SET status = 'pending_review', submitted_by = v_uid, submitted_at = v_now,
        updated_by = v_uid, change_reason = v_reason, etag_revision = etag_revision + 1, updated_at = v_now
    WHERE id = v_ver.id RETURNING * INTO v_new_ver;

    INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
    VALUES (v_uid, v_actor_role, 'CAROUSEL_SUBMITTED_FOR_REVIEW', 'country_partner_carousel_version', v_new_ver.id, 'success',
            jsonb_build_object('country_code', v_country.code, 'version_number', v_new_ver.version_number, 'change_reason', v_reason));

    v_response := jsonb_build_object('success', TRUE, 'action', v_action, 'version_id', v_new_ver.id, 'status', v_new_ver.status, 'etag_revision', v_new_ver.etag_revision);

  -- ── ACTION: reject_to_draft (pending_review | approved -> draft) ──
  ELSIF v_action = 'reject_to_draft' THEN
    IF NOT idemo_internal.user_can_approve_country_media(v_uid, v_country.code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_APPROVER_ONLY');
    END IF;

    SELECT * INTO v_ver FROM public.country_partner_carousel_versions
    WHERE id = p_version_id AND country_code = v_country.code FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'VERSION_NOT_FOUND_IN_COUNTRY');
    END IF;
    IF v_ver.status NOT IN ('pending_review', 'approved') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATE_FOR_REJECT', 'current_status', v_ver.status);
    END IF;
    IF p_expected_etag_revision IS NULL OR p_expected_etag_revision <> v_ver.etag_revision THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_REVISION', 'current_etag_revision', v_ver.etag_revision);
    END IF;

    UPDATE public.country_partner_carousel_versions
    SET status = 'draft', rejected_by = v_uid, rejected_at = v_now, rejection_reason = v_reason,
        approved_by = NULL, approved_at = NULL, approver_authority_scope = NULL,
        approved_content_sha256 = NULL, approved_media_sha256 = NULL,
        updated_by = v_uid, etag_revision = etag_revision + 1, updated_at = v_now
    WHERE id = v_ver.id RETURNING * INTO v_new_ver;

    INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
    VALUES (v_uid, v_actor_role, 'CAROUSEL_REJECTED_TO_DRAFT', 'country_partner_carousel_version', v_new_ver.id, 'success',
            jsonb_build_object('country_code', v_country.code, 'version_number', v_new_ver.version_number, 'rejection_reason', v_reason));

    v_response := jsonb_build_object('success', TRUE, 'action', v_action, 'version_id', v_new_ver.id, 'status', v_new_ver.status, 'etag_revision', v_new_ver.etag_revision);

  -- ── ACTION: approve_editorial_and_media (pending_review -> approved) ──
  -- Governance 1.3: Global Super Admin is EXCLUDED; ONLY Creator or assigned country_super_admin
  ELSIF v_action = 'approve_editorial_and_media' THEN
    IF NOT idemo_internal.user_can_approve_country_media(v_uid, v_country.code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_MEDIA_APPROVAL_AUTHORITY');
    END IF;

    SELECT * INTO v_ver FROM public.country_partner_carousel_versions
    WHERE id = p_version_id AND country_code = v_country.code FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'VERSION_NOT_FOUND_IN_COUNTRY');
    END IF;
    IF v_ver.status <> 'pending_review' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATE_FOR_APPROVAL', 'current_status', v_ver.status);
    END IF;
    IF p_expected_etag_revision IS NULL OR p_expected_etag_revision <> v_ver.etag_revision THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_REVISION', 'current_etag_revision', v_ver.etag_revision);
    END IF;

    -- Re-validate payload immediately prior to human approval and bind exact content + media hashes
    v_validation := idemo_internal.validate_partner_carousel_payload(v_country.code, v_ver.slides, v_ver.media_manifest, 'draft');
    IF COALESCE((v_validation ->> 'valid')::BOOLEAN, FALSE) IS NOT TRUE THEN
      RETURN jsonb_build_object('success', FALSE, 'error', COALESCE(v_validation ->> 'error', 'VALIDATION_FAILED'));
    END IF;
    IF (v_validation ->> 'content_sha256') <> v_ver.content_sha256
       OR (v_validation ->> 'media_manifest_sha256') <> v_ver.media_manifest_sha256 THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'HASH_INTEGRITY_MISMATCH');
    END IF;

    v_approver_scope := CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END;

    UPDATE public.country_partner_carousel_versions
    SET status = 'approved',
        approved_by = v_uid,
        approved_at = v_now,
        approver_authority_scope = v_approver_scope,
        approved_content_sha256 = v_ver.content_sha256,
        approved_media_sha256 = v_ver.media_manifest_sha256,
        updated_by = v_uid,
        etag_revision = etag_revision + 1,
        updated_at = v_now
    WHERE id = v_ver.id RETURNING * INTO v_new_ver;

    INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
    VALUES (v_uid, v_approver_scope, 'CAROUSEL_APPROVED_EDITORIAL_AND_MEDIA', 'country_partner_carousel_version', v_new_ver.id, 'success',
            jsonb_build_object('country_code', v_country.code, 'version_number', v_new_ver.version_number, 'approver_authority_scope', v_approver_scope,
                               'approved_content_sha256', v_new_ver.approved_content_sha256, 'approved_media_sha256', v_new_ver.approved_media_sha256, 'change_reason', v_reason));

    v_response := jsonb_build_object('success', TRUE, 'action', v_action, 'version_id', v_new_ver.id, 'status', v_new_ver.status,
                                     'etag_revision', v_new_ver.etag_revision, 'approved_media_sha256', v_new_ver.approved_media_sha256);

  -- ── ACTION: withdraw (published -> withdrawn) ──
  ELSIF v_action = 'withdraw' THEN
    IF NOT (v_is_creator OR idemo_internal.user_can_publish_live_country_release(v_uid, v_country.code)) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_WITHDRAW_AUTHORITY');
    END IF;

    SELECT * INTO v_live FROM public.country_partner_carousel_versions
    WHERE country_code = v_country.code AND status = 'published' FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'NO_ACTIVE_PUBLISHED_VERSION');
    END IF;
    IF p_version_id IS DISTINCT FROM v_live.id
       OR (p_expected_published_version_id IS NOT NULL AND p_expected_published_version_id <> v_live.id) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_PUBLISHED_VERSION', 'current_published_version_id', v_live.id);
    END IF;
    IF p_expected_etag_revision IS NULL OR p_expected_etag_revision <> v_live.etag_revision THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_REVISION', 'current_etag_revision', v_live.etag_revision);
    END IF;

    UPDATE public.country_partner_carousel_versions
    SET status = 'withdrawn', withdrawn_by = v_uid, withdrawn_at = v_now, withdrawal_reason = v_reason,
        updated_by = v_uid, etag_revision = etag_revision + 1, updated_at = v_now
    WHERE id = v_live.id RETURNING * INTO v_new_ver;

    INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
    VALUES (v_uid, CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END,
            'CAROUSEL_WITHDRAWN', 'country_partner_carousel_version', v_new_ver.id, 'success',
            jsonb_build_object('country_code', v_country.code, 'version_number', v_new_ver.version_number, 'withdrawal_reason', v_reason));

    v_response := jsonb_build_object('success', TRUE, 'action', v_action, 'version_id', v_new_ver.id, 'status', v_new_ver.status,
                                     'etag_revision', v_new_ver.etag_revision, 'withdrawn_at', v_new_ver.withdrawn_at);

  -- ── ACTION: rollback (historical superseded/rolled_back -> NEW immutable published version) ──
  -- Strictly preserves existing working draft, blocks cross-country targets, blocks withdrawn targets,
  -- and re-verifies live publish entitlement + media approval + publish-mode asset validation.
  ELSIF v_action = 'rollback' THEN
    IF NOT idemo_internal.user_can_publish_live_country_release(v_uid, v_country.code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_ROLLBACK_AUTHORITY');
    END IF;
    IF p_target_rollback_version_id IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'ROLLBACK_TARGET_REQUIRED');
    END IF;

    SELECT * INTO v_live FROM public.country_partner_carousel_versions
    WHERE country_code = v_country.code AND status = 'published' FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'NO_ACTIVE_PUBLISHED_VERSION_TO_ROLLBACK');
    END IF;
    IF p_expected_published_version_id IS NULL OR p_expected_published_version_id <> v_live.id THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_PUBLISHED_VERSION', 'current_published_version_id', v_live.id);
    END IF;
    IF p_expected_etag_revision IS NULL OR p_expected_etag_revision <> v_live.etag_revision THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_REVISION', 'current_etag_revision', v_live.etag_revision);
    END IF;

    SELECT * INTO v_target FROM public.country_partner_carousel_versions
    WHERE id = p_target_rollback_version_id FOR UPDATE;
    IF NOT FOUND OR UPPER(pg_catalog.btrim(v_target.country_code)) <> v_country.code THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FOREIGN_OR_MISSING_ROLLBACK_TARGET');
    END IF;
    IF v_target.status = 'withdrawn' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'ROLLBACK_TARGET_WITHDRAWN_BLOCKED');
    END IF;
    IF v_target.status NOT IN ('superseded', 'rolled_back') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'ROLLBACK_TARGET_INVALID_STATUS', 'target_status', v_target.status);
    END IF;
    IF v_target.provenance_source <> 'legacy_canonical_seed'
       AND (v_target.approved_by IS NULL OR v_target.approved_media_sha256 IS NULL) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'ROLLBACK_TARGET_LACKS_MEDIA_APPROVAL');
    END IF;

    -- Re-validate target slides in strict 'publish' mode
    v_validation := idemo_internal.validate_partner_carousel_payload(v_country.code, v_target.slides, v_target.media_manifest, 'publish');
    IF COALESCE((v_validation ->> 'valid')::BOOLEAN, FALSE) IS NOT TRUE THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'ROLLBACK_TARGET_FAILED_VALIDATION', 'details', v_validation);
    END IF;

    v_publish_authority := CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END;

    SELECT EXISTS (
      SELECT 1 FROM public.country_partner_carousel_versions
      WHERE country_code = v_country.code AND status IN ('draft', 'pending_review', 'approved')
    ) INTO v_has_working_draft;

    SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_num
    FROM public.country_partner_carousel_versions
    WHERE country_code = v_country.code;

    -- Mark previous live version rolled_back, then insert NEW immutable published clone
    UPDATE public.country_partner_carousel_versions
    SET status = 'rolled_back', updated_by = v_uid, etag_revision = etag_revision + 1, updated_at = v_now
    WHERE id = v_live.id;

    INSERT INTO public.country_partner_carousel_versions (
      country_code, version_number, schema_version, etag_revision, status,
      slides, media_manifest, promoted_media_paths, content_sha256, media_manifest_sha256,
      approved_content_sha256, approved_media_sha256,
      change_reason, provenance_source, parent_version_id, rollback_target_version_id,
      created_by, updated_by, approved_by, approved_at, approver_authority_scope,
      published_by, published_at, published_authority, created_at, updated_at
    ) VALUES (
      v_country.code, v_next_num, 1, 1, 'published',
      v_target.slides, v_target.media_manifest, v_target.promoted_media_paths,
      v_validation ->> 'content_sha256', v_validation ->> 'media_manifest_sha256',
      v_target.approved_content_sha256, v_target.approved_media_sha256,
      v_reason, 'rollback_clone', v_live.id, v_target.id,
      v_uid, v_uid, v_target.approved_by, v_target.approved_at, v_target.approver_authority_scope,
      v_uid, v_now, v_publish_authority, v_now, v_now
    ) RETURNING * INTO v_new_ver;

    INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
    VALUES (v_uid, v_publish_authority, 'CAROUSEL_ROLLED_BACK', 'country_partner_carousel_version', v_new_ver.id, 'success',
            jsonb_build_object('country_code', v_country.code, 'new_version_number', v_new_ver.version_number,
                               'replaced_version_id', v_live.id, 'rollback_target_version_id', v_target.id,
                               'existing_working_draft_preserved', v_has_working_draft, 'change_reason', v_reason));

    v_response := jsonb_build_object('success', TRUE, 'action', v_action, 'version_id', v_new_ver.id,
                                     'version_number', v_new_ver.version_number, 'status', v_new_ver.status,
                                     'replaced_version_id', v_live.id, 'rollback_target_version_id', v_target.id,
                                     'existing_working_draft_preserved', v_has_working_draft);

  -- ── ACTION: archive (superseded | rolled_back | withdrawn -> archived) ──
  ELSIF v_action = 'archive' THEN
    IF NOT idemo_internal.user_can_approve_country_media(v_uid, v_country.code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_ARCHIVE_AUTHORITY');
    END IF;

    SELECT * INTO v_ver FROM public.country_partner_carousel_versions
    WHERE id = p_version_id AND country_code = v_country.code FOR UPDATE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'VERSION_NOT_FOUND_IN_COUNTRY');
    END IF;
    IF v_ver.status NOT IN ('superseded', 'rolled_back', 'withdrawn') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATE_FOR_ARCHIVE', 'current_status', v_ver.status);
    END IF;
    IF p_expected_etag_revision IS NULL OR p_expected_etag_revision <> v_ver.etag_revision THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_REVISION', 'current_etag_revision', v_ver.etag_revision);
    END IF;

    UPDATE public.country_partner_carousel_versions
    SET status = 'archived', archived_by = v_uid, archived_at = v_now,
        updated_by = v_uid, etag_revision = etag_revision + 1, updated_at = v_now
    WHERE id = v_ver.id RETURNING * INTO v_new_ver;

    INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
    VALUES (v_uid, CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END,
            'CAROUSEL_ARCHIVED', 'country_partner_carousel_version', v_new_ver.id, 'success',
            jsonb_build_object('country_code', v_country.code, 'version_number', v_new_ver.version_number, 'change_reason', v_reason));

    v_response := jsonb_build_object('success', TRUE, 'action', v_action, 'version_id', v_new_ver.id, 'status', v_new_ver.status, 'etag_revision', v_new_ver.etag_revision);
  END IF;

  IF p_idempotency_key IS NOT NULL AND COALESCE((v_response ->> 'success')::BOOLEAN, FALSE) = TRUE THEN
    INSERT INTO public.country_partner_carousel_idempotency (
      country_code, operation, idempotency_key, version_id, actor_auth_user_id, response_payload
    ) VALUES (
      v_country.code, v_action, p_idempotency_key, (v_response ->> 'version_id')::UUID, v_uid, v_response
    );
  END IF;

  RETURN v_response;
END;
$$;

ALTER FUNCTION public.idemo_transition_partner_carousel_lifecycle_secure(TEXT, UUID, TEXT, TEXT, INTEGER, UUID, UUID, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_transition_partner_carousel_lifecycle_secure(TEXT, UUID, TEXT, TEXT, INTEGER, UUID, UUID, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_transition_partner_carousel_lifecycle_secure(TEXT, UUID, TEXT, TEXT, INTEGER, UUID, UUID, UUID) TO authenticated, service_role;

-- RPC 5: Service-Role-Only Atomic Publish Finalizer (invoked by editorial_workflow_engine)
-- NEVER mutates public.countries (no implicit country activation or capability activation).
CREATE OR REPLACE FUNCTION public.idemo_commit_partner_carousel_publish_secure(
  p_country_code TEXT,
  p_version_id UUID,
  p_expected_etag_revision INTEGER,
  p_expected_published_version_id UUID,
  p_promoted_media_map JSONB DEFAULT '{}'::jsonb,
  p_promoted_paths TEXT[] DEFAULT ARRAY[]::TEXT[],
  p_change_reason TEXT DEFAULT 'Authoritative carousel publication',
  p_actor_id UUID DEFAULT NULL,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_reason TEXT := pg_catalog.btrim(COALESCE(p_change_reason, ''));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_country RECORD;
  v_idem RECORD;
  v_ver RECORD;
  v_live RECORD;
  v_has_live BOOLEAN := FALSE;
  v_final_slides JSONB := '[]'::jsonb;
  v_elem JSONB;
  v_img TEXT;
  v_priv_key TEXT;
  v_mapped_url TEXT;
  v_validation JSONB;
  v_publish_authority TEXT;
  v_published RECORD;
  v_response JSONB;
BEGIN
  IF p_actor_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'ACTOR_ID_REQUIRED');
  END IF;
  IF length(v_reason) < 5 OR length(v_reason) > 1000 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CHANGE_REASON_REQUIRED');
  END IF;

  -- Serialize country publication and verify country is LIVE & non-test
  SELECT c.code, COALESCE(c.is_test_country, FALSE) AS is_test_country,
         UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) AS launch_status
  INTO v_country
  FROM public.countries c
  WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND OR v_country.is_test_country = TRUE OR v_cc = 'ZZ' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND_OR_TEST');
  END IF;
  IF v_country.launch_status <> 'LIVE' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_LIVE_PUBLISH_BLOCKED');
  END IF;

  -- Deterministic idempotency replay (safe retry after network timeout following commit)
  IF p_idempotency_key IS NOT NULL THEN
    SELECT response_payload INTO v_idem
    FROM public.country_partner_carousel_idempotency
    WHERE country_code = v_country.code
      AND operation = 'publish'
      AND idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN v_idem.response_payload || jsonb_build_object('idempotent_replay', TRUE);
    END IF;
  END IF;

  -- Re-verify live DB publish authority IMMEDIATELY before commit (catches entitlement revocation / ban racing publish)
  IF NOT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = p_actor_id
      AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now)
  ) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'ACTOR_ACCOUNT_INACTIVE_OR_REVOKED');
  END IF;

  IF NOT idemo_internal.user_can_publish_live_country_release(p_actor_id, v_country.code) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_PUBLISH_AUTHORITY');
  END IF;

  SELECT * INTO v_ver
  FROM public.country_partner_carousel_versions
  WHERE id = p_version_id AND country_code = v_country.code
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VERSION_NOT_FOUND_IN_COUNTRY');
  END IF;
  IF v_ver.status <> 'approved' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VERSION_NOT_APPROVED', 'current_status', v_ver.status);
  END IF;
  IF p_expected_etag_revision IS NULL OR p_expected_etag_revision <> v_ver.etag_revision THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'STALE_REVISION', 'current_etag_revision', v_ver.etag_revision);
  END IF;
  IF v_ver.approved_by IS NULL
     OR v_ver.approved_media_sha256 IS NULL
     OR v_ver.approved_media_sha256 <> v_ver.media_manifest_sha256
     OR v_ver.approved_content_sha256 <> v_ver.content_sha256 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MEDIA_APPROVAL_BINDING_INVALID');
  END IF;

  -- Verify expected current live published version (catches concurrent publish or publish racing withdrawal)
  SELECT * INTO v_live
  FROM public.country_partner_carousel_versions
  WHERE country_code = v_country.code AND status = 'published'
  FOR UPDATE;
  v_has_live := FOUND;

  IF (v_has_live AND p_expected_published_version_id IS DISTINCT FROM v_live.id)
     OR (NOT v_has_live AND p_expected_published_version_id IS NOT NULL) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'STALE_PUBLISHED_VERSION',
      'current_published_version_id', CASE WHEN v_has_live THEN v_live.id ELSE NULL END
    );
  END IF;

  -- Rewrite staged private paths to promoted public URLs strictly using p_promoted_media_map
  -- Enforces 1-to-1 exact path parity between human-approved staged object and promoted public object
  FOR v_elem IN SELECT value FROM pg_catalog.jsonb_array_elements(v_ver.slides) LOOP
    v_img := pg_catalog.btrim(COALESCE(v_elem ->> 'imageUrl', ''));
    IF v_img LIKE 'recommendation-media/%' OR v_img LIKE 'countries/%' THEN
      v_priv_key := CASE
        WHEN v_img LIKE 'recommendation-media/%' THEN substring(v_img FROM length('recommendation-media/') + 1)
        ELSE v_img
      END;
      v_mapped_url := COALESCE(
        p_promoted_media_map ->> v_img,
        p_promoted_media_map ->> v_priv_key,
        p_promoted_media_map ->> ('recommendation-media/' || v_priv_key)
      );
      IF v_mapped_url IS NULL OR pg_catalog.btrim(v_mapped_url) = '' THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PROMOTED_PUBLIC_URL', 'staged_path', v_priv_key);
      END IF;
      IF pg_catalog.regexp_replace(pg_catalog.btrim(v_mapped_url), '^https://[a-z0-9.-]+/storage/v1/object/public/idemo-public-assets/', '') <> v_priv_key THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'PROMOTED_PATH_MISMATCH_WITH_APPROVED_STAGED_PATH', 'staged_path', v_priv_key);
      END IF;
      v_elem := pg_catalog.jsonb_set(v_elem, ARRAY['imageUrl'], pg_catalog.to_jsonb(pg_catalog.btrim(v_mapped_url)), TRUE);
    END IF;
    v_final_slides := v_final_slides || jsonb_build_array(v_elem);
  END LOOP;

  -- Strictly validate final slides in 'publish' mode (zero private paths, 100% own-country public assets)
  v_validation := idemo_internal.validate_partner_carousel_payload(v_country.code, v_final_slides, v_ver.media_manifest, 'publish');
  IF COALESCE((v_validation ->> 'valid')::BOOLEAN, FALSE) IS NOT TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', COALESCE(v_validation ->> 'error', 'FINAL_PUBLISH_VALIDATION_FAILED'), 'details', v_validation);
  END IF;

  v_publish_authority := CASE WHEN idemo_internal.user_is_creator(p_actor_id) THEN 'creator' ELSE 'country_super_admin' END;

  -- Enable transaction-local commit guard for immutability trigger
  PERFORM pg_catalog.set_config('idemo.carousel_publish_commit_active', 'on', TRUE);

  -- Atomically supersede prior live version (if any) before promoting new version
  IF v_has_live THEN
    UPDATE public.country_partner_carousel_versions
    SET status = 'superseded',
        superseded_at = v_now,
        superseded_by_version_id = v_ver.id,
        updated_by = p_actor_id,
        etag_revision = etag_revision + 1,
        updated_at = v_now
    WHERE id = v_live.id;
  END IF;

  UPDATE public.country_partner_carousel_versions
  SET status = 'published',
      slides = v_final_slides,
      promoted_media_paths = COALESCE(p_promoted_paths, ARRAY[]::TEXT[]),
      content_sha256 = v_validation ->> 'content_sha256',
      published_by = p_actor_id,
      published_at = v_now,
      published_authority = v_publish_authority,
      updated_by = p_actor_id,
      change_reason = v_reason,
      etag_revision = etag_revision + 1,
      updated_at = v_now
  WHERE id = v_ver.id
  RETURNING * INTO v_published;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    p_actor_id, v_publish_authority, 'CAROUSEL_PUBLISHED_LIVE', 'country_partner_carousel_version', v_published.id, 'success',
    jsonb_build_object(
      'country_code', v_country.code,
      'version_number', v_published.version_number,
      'superseded_version_id', CASE WHEN v_has_live THEN v_live.id ELSE NULL END,
      'content_sha256', v_published.content_sha256,
      'promoted_media_count', COALESCE(array_length(v_published.promoted_media_paths, 1), 0),
      'published_authority', v_publish_authority,
      'change_reason', v_reason
    )
  );

  v_response := jsonb_build_object(
    'success', TRUE,
    'country_code', v_country.code,
    'version_id', v_published.id,
    'version_number', v_published.version_number,
    'status', v_published.status,
    'etag_revision', v_published.etag_revision,
    'content_sha256', v_published.content_sha256,
    'published_at', v_published.published_at,
    'published_authority', v_published.published_authority,
    'superseded_version_id', CASE WHEN v_has_live THEN v_live.id ELSE NULL END
  );

  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO public.country_partner_carousel_idempotency (
      country_code, operation, idempotency_key, version_id, actor_auth_user_id, response_payload
    ) VALUES (
      v_country.code, 'publish', p_idempotency_key, v_published.id, p_actor_id, v_response
    );
  END IF;

  RETURN v_response;
END;
$$;

ALTER FUNCTION public.idemo_commit_partner_carousel_publish_secure(TEXT, UUID, INTEGER, UUID, JSONB, TEXT[], TEXT, UUID, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_commit_partner_carousel_publish_secure(TEXT, UUID, INTEGER, UUID, JSONB, TEXT[], TEXT, UUID, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_commit_partner_carousel_publish_secure(TEXT, UUID, INTEGER, UUID, JSONB, TEXT[], TEXT, UUID, UUID) TO service_role;

-- ============================================================================
-- 7. LEGACY CANONICAL ASSET ALLOWLIST & VERIFIED RS/ME/HR/HU V1 SEEDS
--    - Preserves all 56 approved scheduled slot photos + 6 curated RS presets
--      (62 unique physical paths) with ZERO duplication and ZERO replacement.
--    - Uses provenance_source = 'legacy_canonical_seed' with NULL human UUIDs
--      (ZERO fabricated operator attribution).
--    - NEVER activates any country or capability flag.
--    - Fails explicitly if an existing legacy seed row has drifted SHA-256.
--    - Leaves ES, IT, GR, TR unconfigured and ZZ strictly isolated.
-- ============================================================================
DO $$
DECLARE
  v_seed_spec RECORD;
  v_existing RECORD;
  v_validation JSONB;
  v_computed_sha TEXT;
  v_asset RECORD;
BEGIN
  -- 7.1 Seed 62 verified legacy physical assets ONLY for existing non-test countries
  FOR v_asset IN
    SELECT * FROM (VALUES
      -- RS: 14 canonical scheduled slot assets
      ('RS', 'uvac_meanders_1778841048759.webp', 'canonical_slot'),
      ('RS', 'kalemegdanska_terasa_sunset_1778843501085.webp', 'canonical_slot'),
      ('RS', 'golubac_fortress_danube_1778842880053.webp', 'canonical_slot'),
      ('RS', 'silosi_belgrade_industrial_night_1778842947193.webp', 'canonical_slot'),
      ('RS', 'manasija_monastery_1778841065960.webp', 'canonical_slot'),
      ('RS', 'salon_1905_interior_1778845083168.webp', 'canonical_slot'),
      ('RS', 'tara_forest_reset_hike_1778848171218.webp', 'canonical_slot'),
      ('RS', 'zemun_danube_kafana_1778846414640.webp', 'canonical_slot'),
      ('RS', 'fruska_gora_monastery_vineyard_1778842911981.webp', 'canonical_slot'),
      ('RS', 'hype_belgrade_splav_luxury_1778844082665.webp', 'canonical_slot'),
      ('RS', 'ovcar_kablar_gorge_monastery_1778844065335.webp', 'canonical_slot'),
      ('RS', 'rajacke_pimnice_village_1778843436699.webp', 'canonical_slot'),
      ('RS', 'vrnjacka_banja_1778841098566.webp', 'canonical_slot'),
      ('RS', 'saint_sava_temple_interior_1778845911761.webp', 'canonical_slot'),
      -- RS: 6 additional curated RS Studio preset / rotating showcase assets
      ('RS', 'banjska_stena_outlook_1778841232535.webp', 'rs_curated_preset'),
      ('RS', 'mokra_gora_sargan_eight_1778842930420.webp', 'rs_curated_preset'),
      ('RS', 'felix_romuliana_ruins_1778841314415.webp', 'rs_curated_preset'),
      ('RS', 'subotica_sand_wines_1778841182776.webp', 'rs_curated_preset'),
      ('RS', 'kopaonik_mountain_winter_1778846397521.webp', 'rs_curated_preset'),
      ('RS', 'stara_planina_landscape_1778843454764.webp', 'rs_curated_preset'),
      -- ME: 14 canonical scheduled slot assets
      ('ME', 'countries/montenegro/me-boka-01.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-boka-02.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-boka-03.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-budva-01.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-budva-02.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-durmitor-01.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-durmitor-02.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-durmitor-04.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-lovcen-01.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-lovcen-03.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-skadar-01.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-skadar-04.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-ulcinj-01.jpg', 'canonical_slot'),
      ('ME', 'countries/montenegro/me-ulcinj-02.jpg', 'canonical_slot'),
      -- HR: 14 canonical scheduled slot assets
      ('HR', 'countries/croatia/hr-dubrovnik-01.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-dubrovnik-02.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-dubrovnik-05.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-istria-01.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-istria-02.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-istria-03.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-kvarner-01.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-kvarner-03.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-split-01.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-split-03.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-zadar-01.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-zadar-02.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-zagreb-01.jpg', 'canonical_slot'),
      ('HR', 'countries/croatia/hr-zagreb-03.jpg', 'canonical_slot'),
      -- HU: 14 canonical scheduled slot assets
      ('HU', 'countries/hungary/hu-balaton-01.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-balaton-02.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-budapest-01.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-budapest-02.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-budapest-03.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-budapest-05.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-eger-01.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-eger-03.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-gyor-01.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-gyor-05.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-pecs-01.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-pecs-03.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-tokaj-01.jpg', 'canonical_slot'),
      ('HU', 'countries/hungary/hu-tokaj-03.jpg', 'canonical_slot')
    ) AS t(cc, p, tier)
  LOOP
    IF EXISTS (
      SELECT 1 FROM public.countries c
      WHERE UPPER(pg_catalog.btrim(c.code)) = v_asset.cc
        AND COALESCE(c.is_test_country, FALSE) = FALSE
    ) THEN
      INSERT INTO public.country_partner_carousel_legacy_assets (country_code, public_path, asset_tier)
      VALUES (v_asset.cc, v_asset.p, v_asset.tier)
      ON CONFLICT (country_code, public_path) DO NOTHING;
    END IF;
  END LOOP;

  -- 7.2 Seed RS, ME, HR, HU v1 canonical schedules strictly where country exists & is non-test
  FOR v_seed_spec IN
    SELECT * FROM (VALUES
      ('RS', 'b461c3813cc4464b4a4022838e64da5844a4ce3c2ccef9880749fcd28f798ec6', $seed_rs$[{"id":"mon-am","dayIndex":1,"slotTime":"AM","slotLabelEn":"MONDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PONEDELJAK DAN • 06:00–18:00","titleEn":"Uvac Canyon Meanders","titleSr":"Meandri Kanjona Uvca","locationEn":"Sjenica & Pešter Plateau","locationSr":"Sjenica i Pešterska Visoravan","tagEn":"WILD NATURE & HABITAT","tagSr":"DIVLJA PRIRODA I STANIŠTE","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/uvac_meanders_1778841048759.webp"},{"id":"mon-pm","dayIndex":1,"slotTime":"PM","slotLabelEn":"MONDAY EVENING • 18:00–06:00","slotLabelSr":"PONEDELJAK VEČE • 18:00–06:00","titleEn":"Kalemegdan Sunset Confluence","titleSr":"Zalazak Sunca na Kalemegdanu","locationEn":"Belgrade Fortress & Terrace","locationSr":"Beogradska Tvrđava i Terasa","tagEn":"GOLDEN HOUR PANORAMA","tagSr":"PANORAMA ZLATNOG ČASA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/kalemegdanska_terasa_sunset_1778843501085.webp"},{"id":"tue-am","dayIndex":2,"slotTime":"AM","slotLabelEn":"TUESDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"UTORAK DAN • 06:00–18:00","titleEn":"Golubac Danube Fortress","titleSr":"Golubačka Tvrđava na Dunavu","locationEn":"Djerdap Gorge & Iron Gates","locationSr":"Đerdapska Klisura i Gvozdena Vrata","tagEn":"MEDIEVAL WATER CITADEL","tagSr":"SREDNJEVEKOVNA VODENA TVRĐAVA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/golubac_fortress_danube_1778842880053.webp"},{"id":"tue-pm","dayIndex":2,"slotTime":"PM","slotLabelEn":"TUESDAY EVENING • 18:00–06:00","slotLabelSr":"UTORAK VEČE • 18:00–06:00","titleEn":"Silosi Belgrade Riverside Arts","titleSr":"Silosi Beograd i Dunavska Umetnost","locationEn":"Dorćol Danube Waterfront","locationSr":"Dorćolsko Dunavsko Priobalje","tagEn":"CULTURAL LIGHTS & GATHERING","tagSr":"KULTURNA RASVETA I SUSRETI","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/silosi_belgrade_industrial_night_1778842947193.webp"},{"id":"wed-am","dayIndex":3,"slotTime":"AM","slotLabelEn":"WEDNESDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"SREDA DAN • 06:00–18:00","titleEn":"Manasija Royal Monastery","titleSr":"Kraljevski Manastir Manasija","locationEn":"Despotovac, Resava Valley","locationSr":"Despotovac, Resavska Dolina","tagEn":"ROYAL HERITAGE & TOWERS","tagSr":"KRALJEVSKA BAŠTINA I KULE","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/manasija_monastery_1778841065960.webp"},{"id":"wed-pm","dayIndex":3,"slotTime":"PM","slotLabelEn":"WEDNESDAY EVENING • 18:00–06:00","slotLabelSr":"SREDA VEČE • 18:00–06:00","titleEn":"Salon 1905 Heritage Dining","titleSr":"Salon 1905 Istorijska Gastronomija","locationEn":"Geozavod Palace, Belgrade","locationSr":"Palata Geozavoda, Beograd","tagEn":"BELLE ÉPOQUE LUXURY","tagSr":"BELLE ÉPOQUE EKSKLUZIVA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/salon_1905_interior_1778845083168.webp"},{"id":"thu-am","dayIndex":4,"slotTime":"AM","slotLabelEn":"THURSDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"ČETVRTAK DAN • 06:00–18:00","titleEn":"Tara National Park Forest Reset","titleSr":"Nacionalni Park Tara i Šumski Mir","locationEn":"Bajina Bašta & Tara Canopy","locationSr":"Bajina Bašta i Tarine Šume","tagEn":"PRISTINE ALPINE RESIDENTIAL","tagSr":"AUTENTIČNI PLANINSKI MIR","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/tara_forest_reset_hike_1778848171218.webp"},{"id":"thu-pm","dayIndex":4,"slotTime":"PM","slotLabelEn":"THURSDAY EVENING • 18:00–06:00","slotLabelSr":"ČETVRTAK VEČE • 18:00–06:00","titleEn":"Zemun Danube Quay at Twilight","titleSr":"Zemunski Kej u Sumrak","locationEn":"Gardoš Promenade & Riverfront","locationSr":"Gardoš Promenada i Dunav","tagEn":"TRADITIONAL KAFANA WARMTH","tagSr":"TRADICIONALNA KAFANSKA TOPLINA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/zemun_danube_kafana_1778846414640.webp"},{"id":"fri-am","dayIndex":5,"slotTime":"AM","slotLabelEn":"FRIDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PETAK DAN • 06:00–18:00","titleEn":"Fruška Gora Monastic Vineyards","titleSr":"Fruškogorski Manastirski Vinogradi","locationEn":"Sremski Karlovci & Fruška Gora","locationSr":"Sremski Karlovci i Fruška Gora","tagEn":"ROLLING VINEYARDS & TERROIR","tagSr":"VINORODNA BRDA I TEROAR","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/fruska_gora_monastery_vineyard_1778842911981.webp"},{"id":"fri-pm","dayIndex":5,"slotTime":"PM","slotLabelEn":"FRIDAY EVENING • 18:00–06:00","slotLabelSr":"PETAK VEČE • 18:00–06:00","titleEn":"Belgrade Waterfront Splav Lounge","titleSr":"Beogradski Rečni Splav Saloni","locationEn":"Sava Riverbank, Belgrade","locationSr":"Savski Kej, Beograd","tagEn":"RIVERSIDE NIGHTLIFE PRESTIGE","tagSr":"REČNA NOĆNA EKSKLUZIVA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/hype_belgrade_splav_luxury_1778844082665.webp"},{"id":"sat-am","dayIndex":6,"slotTime":"AM","slotLabelEn":"SATURDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"SUBOTA DAN • 06:00–18:00","titleEn":"Ovčar-Kablar Gorge & Monasteries","titleSr":"Ovčarsko-Kablarska Klisura i Manastiri","locationEn":"West Morava River & Summit","locationSr":"Zapadna Morava i Kablarski Vrh","tagEn":"PANORAMIC GORGE VISTA","tagSr":"PANORAMSKI POGLED NA KLISURU","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/ovcar_kablar_gorge_monastery_1778844065335.webp"},{"id":"sat-pm","dayIndex":6,"slotTime":"PM","slotLabelEn":"SATURDAY EVENING • 18:00–06:00","slotLabelSr":"SUBOTA VEČE • 18:00–06:00","titleEn":"Rajačke Pimnice Medieval Cellars","titleSr":"Rajačke Pimnice i Kameni Podrumi","locationEn":"Negotin Valley, Eastern Serbia","locationSr":"Negotinska Krajina","tagEn":"STONE ARCHITECTURE & WINE LORE","tagSr":"KAMENA ARHITEKTURA I VINA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/rajacke_pimnice_village_1778843436699.webp"},{"id":"sun-am","dayIndex":0,"slotTime":"AM","slotLabelEn":"SUNDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"NEDELJA DAN • 06:00–18:00","titleEn":"Vrnjačka Banja Historic Spa Park","titleSr":"Vrnjačka Banja i Istorijski Park","locationEn":"Central Serbia Thermal Springs","locationSr":"Termalni Izvori Centralne Srbije","tagEn":"SERENE ROMAN THERMAL PROMENADE","tagSr":"MIRNA PROMENADA I MINERALNI IZVORI","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/vrnjacka_banja_1778841098566.webp"},{"id":"sun-pm","dayIndex":0,"slotTime":"PM","slotLabelEn":"SUNDAY EVENING • 18:00–06:00","slotLabelSr":"NEDELJA VEČE • 18:00–06:00","titleEn":"Saint Sava Temple Gold Mosaics","titleSr":"Hram Svetog Save i Zlatni Mozaici","locationEn":"Vračar Plateau, Belgrade","locationSr":"Vračarski Plato, Beograd","tagEn":"BYZANTINE DOME ILLUMINATION","tagSr":"VIZANTIJSKA KUPOLA I TIŠINA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/saint_sava_temple_interior_1778845911761.webp"}]$seed_rs$::jsonb),
      ('ME', 'b97a103e68994fe89c11d312e6831c9decbdac69a63b5a1a5c08279b9c3c16ca', $seed_me$[{"id":"me-mon-am","dayIndex":1,"slotTime":"AM","slotLabelEn":"MONDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PONEDELJAK DAN • 06:00–18:00","titleEn":"Perast & Our Lady of the Rocks","titleSr":"Perast i Gospa od Škrpjela","locationEn":"Perast, Boka Bay","locationSr":"Perast, Boka Kotorska","tagEn":"BAROQUE MARITIME HERITAGE","tagSr":"BAROKNA POMORSKA BAŠTINA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-boka-01.jpg"},{"id":"me-mon-pm","dayIndex":1,"slotTime":"PM","slotLabelEn":"MONDAY EVENING • 18:00–06:00","slotLabelSr":"PONEDELJAK VEČE • 18:00–06:00","titleEn":"Sveti Stefan & Miločer Pine Walk","titleSr":"Sveti Stefan i Miločerski Park","locationEn":"Sveti Stefan, Budva Riviera","locationSr":"Sveti Stefan, Budvanska Rivijera","tagEn":"ADRIATIC GOLDEN HOUR","tagSr":"JADRANSKI ZLATNI ČAS","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-budva-01.jpg"},{"id":"me-tue-am","dayIndex":2,"slotTime":"AM","slotLabelEn":"TUESDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"UTORAK DAN • 06:00–18:00","titleEn":"Black Lake Glacial Forest Circuit","titleSr":"Crno Jezero i Durmitorske Šume","locationEn":"Žabljak, Durmitor National Park","locationSr":"Žabljak, Nacionalni Park Durmitor","tagEn":"ALPINE GLACIAL SANCTUARY","tagSr":"PLANINSKO GLACIJALNO JEZERO","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-durmitor-01.jpg"},{"id":"me-tue-pm","dayIndex":2,"slotTime":"PM","slotLabelEn":"TUESDAY EVENING • 18:00–06:00","slotLabelSr":"UTORAK VEČE • 18:00–06:00","titleEn":"Budva Citadel & Venetian Ramparts","titleSr":"Budvanska Citadela i Bedemi","locationEn":"Budva Old Town","locationSr":"Stari Grad Budva","tagEn":"COASTAL CITADEL TWILIGHT","tagSr":"PRIMORSKA CITADELA U SUMRAK","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-budva-02.jpg"},{"id":"me-wed-am","dayIndex":3,"slotTime":"AM","slotLabelEn":"WEDNESDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"SREDA DAN • 06:00–18:00","titleEn":"Pavlova Strana & Rijeka Crnojevića","titleSr":"Pavlova Strana i Rijeka Crnojevića","locationEn":"Lake Skadar National Park","locationSr":"Skadarsko Jezero","tagEn":"RIVER BEND & WOODEN BOATS","tagSr":"MEANDRI I DRVENI ČUNOVI","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-skadar-01.jpg"},{"id":"me-wed-pm","dayIndex":3,"slotTime":"PM","slotLabelEn":"WEDNESDAY EVENING • 18:00–06:00","slotLabelSr":"SREDA VEČE • 18:00–06:00","titleEn":"Šipčanik Underground Wine Vault","titleSr":"Podzemni Vinski Podrum Šipčanik","locationEn":"Ćemovsko Polje, Podgorica","locationSr":"Ćemovsko Polje, Podgorica","tagEn":"VRANAC RESERVE & CELLAR","tagSr":"VRANAC REZERVA I PODRUM","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-skadar-04.jpg"},{"id":"me-thu-am","dayIndex":4,"slotTime":"AM","slotLabelEn":"THURSDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"ČETVRTAK DAN • 06:00–18:00","titleEn":"San Giovanni Fortress Dawn Ascent","titleSr":"Tvrđava San Đovani iznad Kotora","locationEn":"Kotor Old Town","locationSr":"Stari Grad Kotor","tagEn":"FJORD SUMMIT PANORAMA","tagSr":"PANORAMA BOKOKOTORSKOG ZALIVA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-boka-02.jpg"},{"id":"me-thu-pm","dayIndex":4,"slotTime":"PM","slotLabelEn":"THURSDAY EVENING • 18:00–06:00","slotLabelSr":"ČETVRTAK VEČE • 18:00–06:00","titleEn":"Ljuta Oyster & Mussel Tasting","titleSr":"Degustacija Ostriga u Ljutoj","locationEn":"Ljuta & Orahovac, Boka Bay","locationSr":"Ljuta i Orahovac, Boka Kotorska","tagEn":"SEA-TO-TABLE BOKA GASTRONOMY","tagSr":"BOKELJSKA GASTRONOMIJA NA MORU","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-boka-03.jpg"},{"id":"me-fri-am","dayIndex":5,"slotTime":"AM","slotLabelEn":"FRIDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PETAK DAN • 06:00–18:00","titleEn":"Njegoš Mausoleum on Jezerski Peak","titleSr":"Njegošev Mauzolej na Lovćenu","locationEn":"Lovćen National Park","locationSr":"Nacionalni Park Lovćen","tagEn":"MOUNTAIN CROWN & HERITAGE","tagSr":"PLANINSKI VRH I BAŠTINA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-lovcen-01.jpg"},{"id":"me-fri-pm","dayIndex":5,"slotTime":"PM","slotLabelEn":"FRIDAY EVENING • 18:00–06:00","slotLabelSr":"PETAK VEČE • 18:00–06:00","titleEn":"Njeguši Village Smokehouse & Pršut","titleSr":"Njeguška Sušara, Pršut i Sir","locationEn":"Njeguši Village, Lovćen","locationSr":"Selo Njeguši, Lovćen","tagEn":"HIGHLAND CULINARY CRAFT","tagSr":"PLANINSKA GASTRONOMSKA TRADICIJA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-lovcen-03.jpg"},{"id":"me-sat-am","dayIndex":6,"slotTime":"AM","slotLabelEn":"SATURDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"SUBOTA DAN • 06:00–18:00","titleEn":"Tara River Canyon & Đurđevića Bridge","titleSr":"Kanjon Tare i Đurđevića Most","locationEn":"Đurđevića Tara, North Montenegro","locationSr":"Đurđevića Tara, Sever Crne Gore","tagEn":"EUROPE’S DEEPEST CANYON","tagSr":"NAJDUBLJI KANJON EVROPE","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-durmitor-02.jpg"},{"id":"me-sat-pm","dayIndex":6,"slotTime":"PM","slotLabelEn":"SATURDAY EVENING • 18:00–06:00","slotLabelSr":"SUBOTA VEČE • 18:00–06:00","titleEn":"Ulcinj Old Town Sea-Cliff Ramparts","titleSr":"Stari Grad Ulcinj nad Liticama","locationEn":"Ulcinj Old Town, South Coast","locationSr":"Stari Grad Ulcinj","tagEn":"MEDITERRANEAN CLIFF SUNSET","tagSr":"ZALAZAK NAD MORSKIM LITICAMA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-ulcinj-02.jpg"},{"id":"me-sun-am","dayIndex":0,"slotTime":"AM","slotLabelEn":"SUNDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"NEDELJA DAN • 06:00–18:00","titleEn":"Biogradska Gora Primeval Forest","titleSr":"Prašuma Biogradska Gora i Jezero","locationEn":"Biogradska Gora, Kolašin","locationSr":"Biogradska Gora, Kolašin","tagEn":"ANCIENT RAINFOREST SANCTUARY","tagSr":"DREVNA PRAŠUMA I MIR","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-durmitor-04.jpg"},{"id":"me-sun-pm","dayIndex":0,"slotTime":"PM","slotLabelEn":"SUNDAY EVENING • 18:00–06:00","slotLabelSr":"NEDELJA VEČE • 18:00–06:00","titleEn":"Stari Bar Citadel & Ancient Olive Tree","titleSr":"Stari Bar i Maslina stara 2.200 god.","locationEn":"Stari Bar & Mirovica, Bar Coast","locationSr":"Stari Bar i Mirovica, Bar","tagEn":"STONE RUINS & OLIVE GROVES","tagSr":"KAMENA BAŠTINA I MASLINJACI","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/montenegro/me-ulcinj-01.jpg"}]$seed_me$::jsonb),
      ('HR', '874791557a801aee5e499e31365449d9b1392d492ebd9bef1c1ed74f55864632', $seed_hr$[{"id":"hr-mon-am","dayIndex":1,"slotTime":"AM","slotLabelEn":"MONDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PONEDJELJAK DAN • 06:00–18:00","titleEn":"Dubrovnik City Walls & Fort Lovrijenac","titleSr":"Dubrovačke Zidine i Tvrđava Lovrijenac","locationEn":"Dubrovnik Old Town","locationSr":"Stari Grad Dubrovnik","tagEn":"ADRIATIC MARITIME RAMPARTS","tagSr":"JADRANSKI KAMENI BEDEMI","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-dubrovnik-01.jpg"},{"id":"hr-mon-pm","dayIndex":1,"slotTime":"PM","slotLabelEn":"MONDAY EVENING • 18:00–06:00","slotLabelSr":"PONEDJELJAK VEČER • 18:00–06:00","titleEn":"Zadar Sea Organ & Roman Forum Sunset","titleSr":"Zadarske Morske Orgulje i Zalazak","locationEn":"Zadar Old Town Peninsula","locationSr":"Poluotok Zadar","tagEn":"ADRIATIC SUNSET SYMPHONY","tagSr":"SIMFONIJA ZALASKA SUNCA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-zadar-02.jpg"},{"id":"hr-tue-am","dayIndex":2,"slotTime":"AM","slotLabelEn":"TUESDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"UTORAK DAN • 06:00–18:00","titleEn":"Plitvice Lakes Travertine Waterfalls","titleSr":"Plitvička Jezera i Sedreni Slapovi","locationEn":"Plitvice Lakes National Park","locationSr":"Nacionalni Park Plitvička Jezera","tagEn":"UNESCO TURQUOISE CASCADES","tagSr":"UNESCO TIRKIZNI SLAPOVI","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-zadar-01.jpg"},{"id":"hr-tue-pm","dayIndex":2,"slotTime":"PM","slotLabelEn":"TUESDAY EVENING • 18:00–06:00","slotLabelSr":"UTORAK VEČER • 18:00–06:00","titleEn":"Rovinj Bell Tower & Batana Harbour","titleSr":"Rovinjski Zvonik i Luka Batana","locationEn":"Rovinj Old Town, Istria","locationSr":"Stari Grad Rovinj, Istra","tagEn":"ISTRIAN TWILIGHT WATERFRONT","tagSr":"ISTARSKA RIVA U SUMRAK","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-istria-01.jpg"},{"id":"hr-wed-am","dayIndex":3,"slotTime":"AM","slotLabelEn":"WEDNESDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"SRIJEDA DAN • 06:00–18:00","titleEn":"Diocletian’s Palace & Peristyle Walk","titleSr":"Dioklecijanova Palača i Peristil","locationEn":"Split Old Town","locationSr":"Stari Grad Split","tagEn":"IMPERIAL ROMAN HERITAGE","tagSr":"RIMSKA CARSKA BAŠTINA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-split-01.jpg"},{"id":"hr-wed-pm","dayIndex":3,"slotTime":"PM","slotLabelEn":"WEDNESDAY EVENING • 18:00–06:00","slotLabelSr":"SRIJEDA VEČER • 18:00–06:00","titleEn":"Krk Island Vrbnik Žlahtina Cellars","titleSr":"Vrbnik na Krku i Podrumi Žlahtine","locationEn":"Vrbnik, Krk Island","locationSr":"Vrbnik, Otok Krk","tagEn":"CLIFFTOP WINE & TERROIR","tagSr":"VINSKI PODRUMI NA LITICI","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-kvarner-03.jpg"},{"id":"hr-thu-am","dayIndex":4,"slotTime":"AM","slotLabelEn":"THURSDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"ČETVRTAK DAN • 06:00–18:00","titleEn":"Zagreb Upper Town & Dolac Market","titleSr":"Zagrebački Gornji Grad i Dolac","locationEn":"Gornji Grad, Zagreb","locationSr":"Gornji Grad, Zagreb","tagEn":"CAPITAL HERITAGE & CULTURE","tagSr":"BAŠTINA GLAVNOGA GRADA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-zagreb-01.jpg"},{"id":"hr-thu-pm","dayIndex":4,"slotTime":"PM","slotLabelEn":"THURSDAY EVENING • 18:00–06:00","slotLabelSr":"ČETVRTAK VEČER • 18:00–06:00","titleEn":"Opatija Lungomare & Villa Angiolina","titleSr":"Opatijski Lungomare i Villa Angiolina","locationEn":"Opatija, Kvarner Bay","locationSr":"Opatija, Kvarner","tagEn":"BELLE ÉPOQUE RIVIERA","tagSr":"BELLE ÉPOQUE RIVIJERA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-kvarner-01.jpg"},{"id":"hr-fri-am","dayIndex":5,"slotTime":"AM","slotLabelEn":"FRIDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PETAK DAN • 06:00–18:00","titleEn":"Hvar Fortica & Pakleni Islands Cove","titleSr":"Hvarska Fortica i Pakleni Otoci","locationEn":"Hvar Town & Pakleni Islands","locationSr":"Grad Hvar i Pakleni Otoci","tagEn":"ISLAND SAILING & CITADEL","tagSr":"OTOČKA PLOVIDBA I TVRĐAVA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-split-03.jpg"},{"id":"hr-fri-pm","dayIndex":5,"slotTime":"PM","slotLabelEn":"FRIDAY EVENING • 18:00–06:00","slotLabelSr":"PETAK VEČER • 18:00–06:00","titleEn":"Pula Roman Amphitheatre & Arch","titleSr":"Pulska Rimska Arena u Sumrak","locationEn":"Pula, Southern Istria","locationSr":"Pula, Južna Istra","tagEn":"CLASSICAL STONE ARENA","tagSr":"ANTIČKA KAMENA ARENA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-istria-02.jpg"},{"id":"hr-sat-am","dayIndex":6,"slotTime":"AM","slotLabelEn":"SATURDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"SUBOTA DAN • 06:00–18:00","titleEn":"Motovun Forest Truffle Hunt & Konoba","titleSr":"Lov na Tartufe u Motovunu","locationEn":"Motovun & Mirna Valley, Istria","locationSr":"Motovun i Dolina Mirne, Istra","tagEn":"ISTRIAN GASTRONOMY & WOODS","tagSr":"ISTARSKI TARTUFI I ŠUME","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-istria-03.jpg"},{"id":"hr-sat-pm","dayIndex":6,"slotTime":"PM","slotLabelEn":"SATURDAY EVENING • 18:00–06:00","slotLabelSr":"SUBOTA VEČER • 18:00–06:00","titleEn":"Korčula Stone Alleys & Moreška Lore","titleSr":"Stari Grad Korčula i Moreška","locationEn":"Korčula Old Town, South Dalmatia","locationSr":"Stari Grad Korčula, Dalmacija","tagEn":"ISLAND STONE HERITAGE","tagSr":"OTOČKA KAMENA BAŠTINA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-dubrovnik-05.jpg"},{"id":"hr-sun-am","dayIndex":0,"slotTime":"AM","slotLabelEn":"SUNDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"NEDJELJA DAN • 06:00–18:00","titleEn":"Lokrum Island Botanical Sanctuary","titleSr":"Otok Lokrum i Benediktinski Vrtovi","locationEn":"Lokrum Island, Dubrovnik","locationSr":"Otok Lokrum, Dubrovnik","tagEn":"CYPRESS ISLAND SANCTUARY","tagSr":"OTOK ČEMPRESA I BOTANIKE","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-dubrovnik-02.jpg"},{"id":"hr-sun-pm","dayIndex":0,"slotTime":"PM","slotLabelEn":"SUNDAY EVENING • 18:00–06:00","slotLabelSr":"NEDJELJA VEČER • 18:00–06:00","titleEn":"Trakošćan Lakeside Castle & Zagorje","titleSr":"Dvorac Trakošćan i Hrvatsko Zagorje","locationEn":"Trakošćan, Hrvatsko Zagorje","locationSr":"Trakošćan, Hrvatsko Zagorje","tagEn":"CONTINENTAL HILLTOP CASTLE","tagSr":"DVORAC I ZAGORSKI BREGI","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/croatia/hr-zagreb-03.jpg"}]$seed_hr$::jsonb),
      ('HU', 'b59d9ba6d0a0cda444faa076eabb9a4b7baa73bdd15818c3508d3d1d7620566e', $seed_hu$[{"id":"hu-mon-am","dayIndex":1,"slotTime":"AM","slotLabelEn":"MONDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PONEDELJAK DAN • 06:00–18:00","slotLabelHu":"HÉTFŐ NAPPAL • 06:00–18:00","titleEn":"Buda Castle & Fisherman’s Bastion","titleSr":"Budimski Zamak i Ribarski Bastion","titleHu":"Budai Várnegyed és Halászbástya","locationEn":"Buda Castle Hill, Budapest","locationSr":"Budimsko Brdo, Budimpešta","locationHu":"Várhegy, Budapest","tagEn":"ROYAL DANUBE PANORAMA","tagSr":"KRALJEVSKA PANORAMA DUNAVA","tagHu":"KIRÁLYI DUNAI PANORÁMA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-budapest-01.jpg"},{"id":"hu-mon-pm","dayIndex":1,"slotTime":"PM","slotLabelEn":"MONDAY EVENING • 18:00–06:00","slotLabelSr":"PONEDELJAK VEČE • 18:00–06:00","slotLabelHu":"HÉTFŐ ESTE • 18:00–06:00","titleEn":"Hungarian Parliament Evening Glow","titleSr":"Mađarski Parlament i Večernji Dunav","titleHu":"Országház és esti Duna-korzó","locationEn":"Kossuth Lajos tér, Budapest","locationSr":"Trg Košuta Lajoša, Budimpešta","locationHu":"Kossuth Lajos tér, Budapest","tagEn":"DANUBE ARCHITECTURAL LIGHTS","tagSr":"DUNAVSKA ARHITEKTURA U SVETLU","tagHu":"KIVILÁGÍTOTT DUNA-PART","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-budapest-03.jpg"},{"id":"hu-tue-am","dayIndex":2,"slotTime":"AM","slotLabelEn":"TUESDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"UTORAK DAN • 06:00–18:00","slotLabelHu":"KEDD NAPPAL • 06:00–18:00","titleEn":"Tihany Abbey & Lavender Peninsula","titleSr":"Opatija Tihanj i Poluostrvo Lavande","titleHu":"Tihanyi Bencés Apátság és levendulás","locationEn":"Tihany Peninsula, Lake Balaton","locationSr":"Poluostrvo Tihanj, Jezero Balaton","locationHu":"Tihanyi-félsziget, Balaton","tagEn":"BALATON HERITAGE & LAVENDER","tagSr":"BALATONSKA BAŠTINA I LAVANDA","tagHu":"BALATONI ÖRÖKSÉG ÉS LEVENDULA","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-balaton-01.jpg"},{"id":"hu-tue-pm","dayIndex":2,"slotTime":"PM","slotLabelEn":"TUESDAY EVENING • 18:00–06:00","slotLabelSr":"UTORAK VEČE • 18:00–06:00","slotLabelHu":"KEDD ESTE • 18:00–06:00","titleEn":"Tokaj Historic Volcanic Aszú Cellars","titleSr":"Vulkanski Podrumi Tokaja i Asu Vino","titleHu":"Tokaji történelmi vulkáni borospincék","locationEn":"Tokaj Historic Wine Country","locationSr":"Istorijski Centar Tokaja","locationHu":"Tokaj-Hegyalja","tagEn":"ROYAL ASZÚ TERROIR","tagSr":"KRALJEVSKI VINSKI TEROAR","tagHu":"TOKAJI ASZÚ BORVIDÉK","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-tokaj-01.jpg"},{"id":"hu-wed-am","dayIndex":3,"slotTime":"AM","slotLabelEn":"WEDNESDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"SREDA DAN • 06:00–18:00","slotLabelHu":"SZERDA NAPPAL • 06:00–18:00","titleEn":"Széchenyi & Rudas Thermal Baths","titleSr":"Termalne Banje Sečenji i Rudaš","titleHu":"Széchenyi és Rudas gyógyfürdők","locationEn":"City Park & Gellért, Budapest","locationSr":"Gradski Park i Gelert, Budimpešta","locationHu":"Városliget és Gellért-part, Budapest","tagEn":"THERMAL WELLBEING RITUAL","tagSr":"TERMALNI VELNES RITUAL","tagHu":"GYÓGYFÜRDŐ-HAGYOMÁNY","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-budapest-02.jpg"},{"id":"hu-wed-pm","dayIndex":3,"slotTime":"PM","slotLabelEn":"WEDNESDAY EVENING • 18:00–06:00","slotLabelSr":"SREDA VEČE • 18:00–06:00","slotLabelHu":"SZERDA ESTE • 18:00–06:00","titleEn":"Villány Red Wine Row & Cellars","titleSr":"Vinska Ulica Vilanja i Podrumi","titleHu":"Villányi pincesor és vörösborok","locationEn":"Villány & Siklós, South Hungary","locationSr":"Vilanj i Šikloš, Južna Mađarska","locationHu":"Villány és Siklós, Baranya","tagEn":"SOUTHERN WINE CELLAR ROW","tagSr":"JUŽNA VINSKA ULICA","tagHu":"DÉL-DUNÁNTÚLI PINCESOR","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-pecs-03.jpg"},{"id":"hu-thu-am","dayIndex":4,"slotTime":"AM","slotLabelEn":"THURSDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"ČETVRTAK DAN • 06:00–18:00","slotLabelHu":"CSÜTÖRTÖK NAPPAL • 06:00–18:00","titleEn":"Pannonhalma Archabbey & Library","titleSr":"Opatija Panonhalma i Biblioteka","titleHu":"Pannonhalmi Főapátság és Könyvtár","locationEn":"Pannonhalma, West Transdanubia","locationSr":"Panonhalma, Zapadna Mađarska","locationHu":"Pannonhalma, Győr-Moson-Sopron","tagEn":"MILLENNIAL MONASTIC HERITAGE","tagSr":"MILENIJUMSKA MANASTIRSKA BAŠTINA","tagHu":"EZERÉVES APÁTSÁGI ÖRÖKSÉG","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-gyor-01.jpg"},{"id":"hu-thu-pm","dayIndex":4,"slotTime":"PM","slotLabelEn":"THURSDAY EVENING • 18:00–06:00","slotLabelSr":"ČETVRTAK VEČE • 18:00–06:00","slotLabelHu":"CSÜTÖRTÖK ESTE • 18:00–06:00","titleEn":"Eger Castle & Baroque Old Town","titleSr":"Tvrđava Eger i Barokni Stari Grad","titleHu":"Egri Vár és barokk belváros","locationEn":"Eger Historic Old Town","locationSr":"Stari Grad Eger","locationHu":"Eger történelmi belvárosa","tagEn":"BAROQUE TOWN & BIKAVÉR","tagSr":"BAROKNI GRAD I VINO BIKAVER","tagHu":"BAROKK BELVÁROS ÉS BIKAVÉR","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-eger-01.jpg"},{"id":"hu-fri-am","dayIndex":5,"slotTime":"AM","slotLabelEn":"FRIDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PETAK DAN • 06:00–18:00","slotLabelHu":"PÉNTEK NAPPAL • 06:00–18:00","titleEn":"Szentendre & Visegrád Danube Bend","titleSr":"Sentandreja i Višegrad na Dunavu","titleHu":"Szentendre és Visegrád a Dunakanyarban","locationEn":"Danube Bend, North of Budapest","locationSr":"Okuka Dunava, Severno od Budimpešte","locationHu":"Dunakanyar, Szentendre és Visegrád","tagEn":"ARTISTS’ TOWN & RIVER BEND","tagSr":"UMETNIČKI GRAD I OKUKA DUNAVA","tagHu":"MŰVÉSZVÁROS ÉS DUNAKANYAR","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-budapest-05.jpg"},{"id":"hu-fri-pm","dayIndex":5,"slotTime":"PM","slotLabelEn":"FRIDAY EVENING • 18:00–06:00","slotLabelSr":"PETAK VEČE • 18:00–06:00","slotLabelHu":"PÉNTEK ESTE • 18:00–06:00","titleEn":"Badacsony Volcanic Wine Terraces","titleSr":"Bazaltne Vinske Terase Badačonja","titleHu":"Badacsonyi bazaltorgonák és borteraszok","locationEn":"Badacsony, North Lake Balaton","locationSr":"Badačonj, Severni Balaton","locationHu":"Badacsony, Észak-Balaton","tagEn":"VOLCANIC LAKE SUNSET","tagSr":"VULKANSKI ZALAZAK NAD BALATONOM","tagHu":"VULKÁNI NAPLEMENTE A BALATONON","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-balaton-02.jpg"},{"id":"hu-sat-am","dayIndex":6,"slotTime":"AM","slotLabelEn":"SATURDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"SUBOTA DAN • 06:00–18:00","slotLabelHu":"SZOMBAT NAPPAL • 06:00–18:00","titleEn":"Lillafüred Forest Palace & Lake Hámori","titleSr":"Šumski Dvorac Lilafired i Jezero Hamori","titleHu":"Lillafüredi Palotaszálló és Hámori-tó","locationEn":"Lillafüred, Bükk National Park","locationSr":"Lilafired, Nacionalni Park Bik","locationHu":"Lillafüred, Bükki Nemzeti Park","tagEn":"FOREST PALACE & MOUNTAIN AIR","tagSr":"ŠUMSKI DVORAC I PLANINSKI MIR","tagHu":"ERDEI PALOTA ÉS BÜKKI TÚRÁK","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-eger-03.jpg"},{"id":"hu-sat-pm","dayIndex":6,"slotTime":"PM","slotLabelEn":"SATURDAY EVENING • 18:00–06:00","slotLabelSr":"SUBOTA VEČE • 18:00–06:00","slotLabelHu":"SZOMBAT ESTE • 18:00–06:00","titleEn":"Pécs UNESCO Necropolis & Old Town","titleSr":"Pečuj: UNESCO Nekropola i Stari Grad","titleHu":"Pécsi ókeresztény sírkamrák és belváros","locationEn":"Pécs Historic Center","locationSr":"Stari Grad Pečuj","locationHu":"Pécs belvárosa","tagEn":"MEDITERRANEAN SOUTHERN HERITAGE","tagSr":"JUŽNA KULTURNA BAŠTINA","tagHu":"VILÁGÖRÖKSÉGI BELVÁROS","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-pecs-01.jpg"},{"id":"hu-sun-am","dayIndex":0,"slotTime":"AM","slotLabelEn":"SUNDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"NEDELJA DAN • 06:00–18:00","slotLabelHu":"VASÁRNAP NAPPAL • 06:00–18:00","titleEn":"Sárospatak Rákóczi Castle & Library","titleSr":"Tvrđava Rakoci u Šarošpataku","titleHu":"Sárospataki Rákóczi-vár és Nagykönyvtár","locationEn":"Sárospatak, Zemplén Hills","locationSr":"Šarošpatak, Zemplen","locationHu":"Sárospatak, Zemplén","tagEn":"RENAISSANCE FORTRESS & BOOKS","tagSr":"RENESANSNA TVRĐAVA I BIBLIOTEKA","tagHu":"RENESZÁNSZ VÁR ÉS KÖNYVTÁR","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-tokaj-03.jpg"},{"id":"hu-sun-pm","dayIndex":0,"slotTime":"PM","slotLabelEn":"SUNDAY EVENING • 18:00–06:00","slotLabelSr":"NEDELJA VEČE • 18:00–06:00","slotLabelHu":"VASÁRNAP ESTE • 18:00–06:00","titleEn":"Fertőd Esterházy Palace & Lake Fertő","titleSr":"Dvorac Esterhazi u Ferteedu","titleHu":"Fertődi Esterházy-kastély és Fertő-tó","locationEn":"Fertőd & Lake Fertő, West Hungary","locationSr":"Ferteed i Jezero Ferte","locationHu":"Fertőd és Fertő-tó","tagEn":"ROCOCO PALACE & REEDLANDS","tagSr":"ROKOKO DVORAC I OBALE JEZERA","tagHu":"ROKOKÓ KASTÉLY ÉS TÓVIDÉK","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/hungary/hu-gyor-05.jpg"}]$seed_hu$::jsonb)
    ) AS s(cc, expected_sha, slides_json)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.countries c
      WHERE UPPER(pg_catalog.btrim(c.code)) = v_seed_spec.cc
        AND COALESCE(c.is_test_country, FALSE) = FALSE
    ) THEN
      RAISE NOTICE 'WAVE3B_SEED_SKIPPED: Country % not present or marked test in public.countries.', v_seed_spec.cc;
      CONTINUE;
    END IF;

    v_validation := idemo_internal.validate_partner_carousel_payload(
      v_seed_spec.cc, v_seed_spec.slides_json, '[]'::jsonb, 'publish'
    );
    IF COALESCE((v_validation ->> 'valid')::BOOLEAN, FALSE) IS NOT TRUE THEN
      RAISE EXCEPTION 'SEED_VALIDATION_FAILED for %: %', v_seed_spec.cc, v_validation::TEXT;
    END IF;

    v_computed_sha := v_validation ->> 'content_sha256';
    IF v_computed_sha <> v_seed_spec.expected_sha THEN
      RAISE EXCEPTION 'SEED_HASH_MISMATCH for %: expected %, computed %', v_seed_spec.cc, v_seed_spec.expected_sha, v_computed_sha;
    END IF;

    SELECT id, provenance_source, content_sha256
    INTO v_existing
    FROM public.country_partner_carousel_versions
    WHERE country_code = v_seed_spec.cc AND version_number = 1;

    IF NOT FOUND THEN
      INSERT INTO public.country_partner_carousel_versions (
        country_code, version_number, schema_version, etag_revision, status,
        slides, media_manifest, promoted_media_paths, content_sha256, media_manifest_sha256,
        change_reason, provenance_source, provenance_migration,
        created_by, updated_by, approved_by, approver_authority_scope,
        published_by, published_at, published_authority
      ) VALUES (
        v_seed_spec.cc, 1, 1, 1, 'published',
        v_seed_spec.slides_json, '[]'::jsonb, ARRAY[]::TEXT[],
        v_computed_sha, v_validation ->> 'media_manifest_sha256',
        'Wave 3B.1 authoritative baseline seed of verified canonical ' || v_seed_spec.cc || ' 14-slot partner carousel',
        'legacy_canonical_seed', '20261228010000_wave3b_authoritative_partner_carousels',
        NULL, NULL, NULL, NULL,
        NULL, timezone('utc'::text, now()), 'legacy_canonical_seed'
      );
    ELSIF v_existing.provenance_source = 'legacy_canonical_seed' THEN
      -- Fail explicitly rather than concealing drifted seed data
      IF v_existing.content_sha256 <> v_seed_spec.expected_sha THEN
        RAISE EXCEPTION 'SEED_PARITY_DRIFT for %: existing v1 seed hash % does not match expected %',
          v_seed_spec.cc, v_existing.content_sha256, v_seed_spec.expected_sha;
      END IF;
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- 8. POSTFLIGHT INTEGRITY & SECURITY ASSERTIONS
-- ============================================================================
DO $$
DECLARE
  v_vec_sha TEXT;
BEGIN
  -- Assert canonical SHA-256 cross-language test vector matches JavaScript reference
  v_vec_sha := idemo_internal.compute_partner_carousel_canonical_sha256(
    'IT',
    $vec$[{"id":"it-mon-am","dayIndex":1,"slotTime":"AM","imageUrl":"https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/countries/it/carousel/mon_am_0123456789ab.webp","slotLabelEn":"MONDAY DAYLIGHT • 06:00–18:00","slotLabelSr":"PONEDELJAK DAN • 06:00–18:00","titleEn":"Villa Borghese \"Dawn\" Walk","titleSr":"Šetnja kroz Vila Borgeze","locationEn":"Rome & Lazio, Italy","locationSr":"Rim i Lacio, Italija","tagEn":"HERITAGE & GARDENS","tagSr":"BAŠTINA I VRTOVI","localized":{"de":{"title":"Spaziergang Villa Borghese","location":"Rom, Italien","tag":"KULTUR","slotLabel":"MONTAG TAG"},"zh":{"title":"博尔盖塞别墅晨步","location":"意大利罗马","tag":"文化遗产","slotLabel":"周一白天"},"ru":{"title":"Прогулка по Вилле Боргезе","location":"Рим, Италия","tag":"НАСЛЕДИЕ","slotLabel":"ПОНЕДЕЛЬНИК"}}}] $vec$::jsonb
  );
  IF v_vec_sha <> '1d05e3406e8fc2469350088b520a1c8f58fc8802efa68c98c26112f98ef8f95d' THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: Canonical SHA-256 PostgreSQL/JS vector mismatch: expected 1d05e3406e8fc2469350088b520a1c8f58fc8802efa68c98c26112f98ef8f95d, got %', v_vec_sha;
  END IF;

  -- Assert zero ZZ or expansion countries were accidentally seeded
  IF EXISTS (
    SELECT 1 FROM public.country_partner_carousel_versions
    WHERE UPPER(pg_catalog.btrim(country_code)) IN ('ZZ', 'ES', 'IT', 'GR', 'TR')
      AND provenance_source = 'legacy_canonical_seed'
  ) THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: Expansion or test country unexpectedly seeded.';
  END IF;
END $$;

COMMIT;
