-- ============================================================================
-- IDEMO — FINAL AUTOMATED COUNTRY ONBOARDING & CREATOR CONTINUITY MIGRATION
-- Migration: 20261226070000_package_2a3_final_automated_country_onboarding.sql
-- Governance Version: 1.2 (Principles 26, 28-41; Proposed Principle 42)
--
-- Baseline Assumed Operational in Production (NOT repeated):
--   - 20261226040000_package_2a3_audit_resource_uuid_hotfix.sql
--   - public.system_settings['recommendation_media_upload_enabled'] = 'true'
--   - Existing live countries RS, ME, HR, HU and Spain (ES) 26 persisted drafts
--
-- Supersedes (undeployed):
--   - Integrates all mandatory media standard requirements from 20261226050000
--   - Replaces the deleted duplicate 20261226060000 implementation
--
-- Scope (100% Additive, Idempotent, Preserves RS/ME/HR/HU & Spain Drafts):
--   1. Explicit, unique, server-enforced Creator Authority Registry & Optional
--      Dormant Designated Successor (ZERO inference from Super Admin role;
--      starts EMPTY until explicit Creator identity selection post-deploy)
--   2. Safe public.countries RLS for anon LIVE non-test countries + presentation config RPC
--   3. Reuse & additive extension of existing public.recommendation_media_assets
--      + private `recommendation-media` storage RLS (never exposing drafts to anon)
--   4. Unified Media Staging & Creator-Only Approval RPCs reusing recommendation_media_assets
--   5. Integrated Mandatory Media Standard + 7-Language Completion Evaluators & Readiness RPC
--   6. Authoritative public.destination_manifests + Server-Side Country Publication,
--      Activation, Versioning, Controlled Live Revisions, 31st+ Support & Rollback RPCs
--   7. Multi-country pending team invitation discovery RPC (works with existing
--      idemo_activate_country_team_invitation_secure(p_country_code))
--   8. Creator Continuity & Controlled Succession RPCs (nomination, replacement,
--      revocation, fresh-MFA voluntary transfer, custodian-verified emergency recovery)
--   9. Test-country activation safeguard + postflight security assertions
-- ============================================================================

BEGIN;

-- ============================================================================
-- 0. PREFLIGHT CHECKS
-- ============================================================================
DO $$
BEGIN
  IF to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_super_admin(uuid) missing.';
  END IF;
  IF to_regprocedure('idemo_internal.country_audit_resource_uuid(text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.country_audit_resource_uuid(text) missing (20261226040000 hotfix required).';
  END IF;
  IF to_regclass('public.recommendation_media_assets') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.recommendation_media_assets missing (WP-14C5C required).';
  END IF;
  IF to_regclass('public.countries') IS NULL OR to_regclass('public.recommendations') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Core country/recommendation tables missing.';
  END IF;
END $$;

-- ============================================================================
-- 1. EXPLICIT CREATOR AUTHORITY REGISTRY & DORMANT DESIGNATED SUCCESSOR
--    - Maintains at most ONE active Creator (enforced via partial unique index).
--    - Maintains at most ONE optional dormant Designated Successor (partial unique index).
--    - NEVER infers Creator authority from Super Admin role or JWT metadata.
--    - Starts EMPTY: never assumes which existing account is the Creator; requires
--      explicit post-deployment identity binding via
--      idemo_internal.bootstrap_initial_creator_authority(p_creator_user_id, ...).
--    - Preserves all existing Super Admin operational permissions unchanged.
-- ============================================================================
-- Enforce strict schema privilege boundary for internal Creator continuity functions
REVOKE ALL ON SCHEMA idemo_internal FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA idemo_internal TO service_role;

CREATE TABLE IF NOT EXISTS public.creator_authority_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_user_id UUID NOT NULL REFERENCES auth.users(id),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'TRANSFERRED', 'EMERGENCY_REPLACED')),
  authority_source TEXT NOT NULL CHECK (authority_source IN ('INITIAL_BOOTSTRAP', 'VOLUNTARY_TRANSFER', 'EMERGENCY_SUCCESSION')),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  granted_by_user_id UUID NULL REFERENCES auth.users(id),
  ended_at TIMESTAMPTZ NULL,
  ended_reason TEXT NULL,
  evidence_reference TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Physically guarantees AT MOST ONE ACTIVE CREATOR in the entire database
CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_authority_single_active
  ON public.creator_authority_registry ((1))
  WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_creator_authority_user_status
  ON public.creator_authority_registry (creator_user_id, status);

ALTER TABLE public.creator_authority_registry ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.creator_authority_registry FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.creator_authority_registry FROM service_role;
GRANT SELECT ON TABLE public.creator_authority_registry TO service_role;

CREATE TABLE IF NOT EXISTS public.creator_designated_successor (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  successor_user_id UUID NOT NULL REFERENCES auth.users(id),
  nominated_by_creator_id UUID NOT NULL REFERENCES auth.users(id),
  status TEXT NOT NULL CHECK (status IN ('DORMANT', 'REPLACED', 'REVOKED', 'ACTIVATED')),
  nomination_note TEXT NULL,
  nominated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  ended_at TIMESTAMPTZ NULL,
  ended_by_user_id UUID NULL REFERENCES auth.users(id),
  ended_reason TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT chk_creator_successor_independent_account CHECK (successor_user_id <> nominated_by_creator_id)
);

-- Physically guarantees AT MOST ONE DORMANT DESIGNATED SUCCESSOR in the entire database
CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_successor_single_dormant
  ON public.creator_designated_successor ((1))
  WHERE status = 'DORMANT';

CREATE INDEX IF NOT EXISTS idx_creator_successor_user_status
  ON public.creator_designated_successor (successor_user_id, status);

ALTER TABLE public.creator_designated_successor ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.creator_designated_successor FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.creator_designated_successor FROM service_role;
GRANT SELECT ON TABLE public.creator_designated_successor TO service_role;

-- Append-only ledger guard: permanent Creator & succession history can NEVER be deleted
-- (also reused by rollback read-only freeze triggers to block any modification while rolled back)
CREATE OR REPLACE FUNCTION idemo_internal.prevent_creator_ledger_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'CREATOR_LEDGER_IMMUTABLE: Creator authority and succession history records cannot be modified or deleted.';
END;
$$;

ALTER FUNCTION idemo_internal.prevent_creator_ledger_delete() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.prevent_creator_ledger_delete() FROM PUBLIC, anon, authenticated;

-- Remove rollback-only read-only freeze triggers if reapplying after rollback
DROP TRIGGER IF EXISTS trg_protect_retained_creator_authority_ledger ON public.creator_authority_registry;
DROP TRIGGER IF EXISTS trg_protect_retained_creator_successor_ledger ON public.creator_designated_successor;

DROP TRIGGER IF EXISTS trg_prevent_creator_authority_delete ON public.creator_authority_registry;
CREATE TRIGGER trg_prevent_creator_authority_delete
  BEFORE DELETE ON public.creator_authority_registry
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.prevent_creator_ledger_delete();

DROP TRIGGER IF EXISTS trg_prevent_creator_successor_delete ON public.creator_designated_successor;
CREATE TRIGGER trg_prevent_creator_successor_delete
  BEFORE DELETE ON public.creator_designated_successor
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.prevent_creator_ledger_delete();

-- Native Supabase MFA Verification Helpers (fail closed when no verified factor or stale AAL)
CREATE OR REPLACE FUNCTION idemo_internal.user_has_verified_mfa(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_has_verified BOOLEAN := FALSE;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  IF to_regclass('auth.mfa_factors') IS NULL THEN
    RETURN FALSE;
  END IF;

  EXECUTE $q$
    SELECT EXISTS (
      SELECT 1
      FROM auth.mfa_factors mf
      WHERE mf.user_id = $1
        AND LOWER(mf.status::text) = 'verified'
    )
  $q$
  INTO v_has_verified
  USING p_user_id;

  RETURN COALESCE(v_has_verified, FALSE);
END;
$$;

ALTER FUNCTION idemo_internal.user_has_verified_mfa(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_has_verified_mfa(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.user_has_verified_mfa(UUID) TO service_role;

CREATE OR REPLACE FUNCTION idemo_internal.caller_has_fresh_aal2_mfa(p_max_age_seconds INTEGER DEFAULT 600)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_claims JSONB;
  v_aal TEXT;
  v_now_epoch BIGINT := EXTRACT(EPOCH FROM timezone('utc'::text, now()))::BIGINT;
  v_max_age INTEGER := GREATEST(60, LEAST(COALESCE(p_max_age_seconds, 600), 600));
  v_amr JSONB;
  v_entry JSONB;
  v_method TEXT;
  v_ts_text TEXT;
  v_ts BIGINT;
BEGIN
  -- 1. Require authenticated caller with an active, server-verified MFA factor in auth.mfa_factors
  IF v_uid IS NULL THEN
    RETURN FALSE;
  END IF;

  IF NOT idemo_internal.user_has_verified_mfa(v_uid) THEN
    RETURN FALSE;
  END IF;

  -- 2. Parse server-verified JWT claims (fail closed on missing or malformed claims)
  BEGIN
    v_claims := NULLIF(current_setting('request.jwt.claims', TRUE), '')::jsonb;
  EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
  END;

  IF v_claims IS NULL OR jsonb_typeof(v_claims) <> 'object' THEN
    RETURN FALSE;
  END IF;

  -- 3. Require explicit server-verified AAL2
  v_aal := LOWER(COALESCE(v_claims ->> 'aal', ''));
  IF v_aal <> 'aal2' THEN
    RETURN FALSE;
  END IF;

  -- 4. Require explicit AMR array with a successful MFA challenge timestamp within 600 seconds.
  --    NO JWT iat fallback: missing, malformed, non-MFA, future, or stale evidence ALWAYS fails closed.
  v_amr := v_claims -> 'amr';
  IF v_amr IS NULL OR jsonb_typeof(v_amr) <> 'array' OR jsonb_array_length(v_amr) = 0 THEN
    RETURN FALSE;
  END IF;

  FOR v_entry IN SELECT value FROM jsonb_array_elements(v_amr) LOOP
    IF jsonb_typeof(v_entry) <> 'object' THEN
      CONTINUE;
    END IF;

    v_method := LOWER(pg_catalog.btrim(COALESCE(v_entry ->> 'method', '')));
    IF v_method NOT IN ('totp', 'webauthn', 'mfa', 'mfa/totp', 'mfa/webauthn', 'phone') THEN
      CONTINUE;
    END IF;

    IF NOT (v_entry ? 'timestamp') OR jsonb_typeof(v_entry -> 'timestamp') NOT IN ('number', 'string') THEN
      CONTINUE;
    END IF;

    v_ts_text := pg_catalog.btrim(COALESCE(v_entry ->> 'timestamp', ''));
    IF v_ts_text !~ '^[0-9]{1,12}$' THEN
      CONTINUE;
    END IF;

    BEGIN
      v_ts := v_ts_text::BIGINT;
    EXCEPTION WHEN OTHERS THEN
      v_ts := NULL;
    END;

    IF v_ts IS NOT NULL
       AND v_ts > 0
       AND v_ts <= (v_now_epoch + 60)
       AND (v_now_epoch - v_ts) <= v_max_age THEN
      RETURN TRUE;
    END IF;
  END LOOP;

  RETURN FALSE;
END;
$$;

ALTER FUNCTION idemo_internal.caller_has_fresh_aal2_mfa(INTEGER) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.caller_has_fresh_aal2_mfa(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.caller_has_fresh_aal2_mfa(INTEGER) TO service_role;

-- Explicit, unique, server-enforced Creator check (NEVER inferred from Super Admin)
CREATE OR REPLACE FUNCTION idemo_internal.user_is_creator(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.creator_authority_registry car
    JOIN auth.users u ON u.id = car.creator_user_id
    WHERE car.status = 'ACTIVE'
      AND car.creator_user_id = p_user_id
      AND u.banned_until IS NULL
      AND u.deleted_at IS NULL
      AND u.email_confirmed_at IS NOT NULL
  );
$$;

ALTER FUNCTION idemo_internal.user_is_creator(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_is_creator(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.user_is_creator(UUID) TO service_role;

-- Dormant Designated Successor lookup (for read-only display ONLY; grants ZERO privileges)
CREATE OR REPLACE FUNCTION idemo_internal.user_is_designated_successor(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.creator_designated_successor cds
    JOIN auth.users u ON u.id = cds.successor_user_id
    WHERE cds.status = 'DORMANT'
      AND cds.successor_user_id = p_user_id
      AND u.banned_until IS NULL
      AND u.deleted_at IS NULL
      AND u.email_confirmed_at IS NOT NULL
  );
$$;

ALTER FUNCTION idemo_internal.user_is_designated_successor(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_is_designated_successor(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.user_is_designated_successor(UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.idemo_is_creator()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    ELSE idemo_internal.user_is_creator(auth.uid())
  END;
$$;

ALTER FUNCTION public.idemo_is_creator() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_is_creator() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_is_creator() TO authenticated, service_role;

-- Ensure an active Creator (including after independent-account succession) always
-- holds full country access, while preserving Super Admin and country-scoped roles
-- and granting ZERO access to a dormant Designated Successor.
CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    idemo_internal.user_is_creator(auth.uid())
    OR idemo_internal.user_is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.studio_country_access sca
      WHERE sca.auth_user_id = auth.uid()
        AND sca.country_code = UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')))
        AND sca.is_active = TRUE
    );
$$;

ALTER FUNCTION public.idemo_user_has_country_access(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_user_has_country_access(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_user_has_country_access(TEXT) TO authenticated, service_role;

-- NOTE: idemo_internal.country_audit_resource_uuid(TEXT) from already-deployed
-- 20261226040000_package_2a3_audit_resource_uuid_hotfix.sql is verified in preflight
-- and reused untouched (never overwritten or dropped).

-- ============================================================================
-- 2. SAFE ANONYMOUS READ OF LIVE NON-TEST COUNTRIES + SCOPE ENHANCEMENT
-- ============================================================================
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

-- Extend idemo_get_my_studio_country_scope() to expose is_creator, config,
-- is_test_country, name_local, currency_code, phone_prefix, default_locale
-- cleanly for all authorized Studio sessions (preserving existing fields).
CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_super BOOLEAN := FALSE;
  v_is_creator BOOLEAN := FALSE;
  v_is_successor BOOLEAN := FALSE;
  v_countries JSONB := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object(
      'authenticated', FALSE,
      'is_super_admin', FALSE,
      'is_creator', FALSE,
      'is_designated_successor', FALSE,
      'allowed_countries', '[]'::jsonb
    );
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(v_uid);
  v_is_creator := idemo_internal.user_is_creator(v_uid);
  v_is_successor := idemo_internal.user_is_designated_successor(v_uid);

  IF v_is_super OR v_is_creator THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code,
          'slug', c.slug,
          'name_en', c.name_en,
          'name_local', c.name_local,
          'currency_code', c.currency_code,
          'phone_prefix', c.phone_prefix,
          'default_locale', c.default_locale,
          'public_launch_status', c.public_launch_status,
          'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'is_test_country', COALESCE(c.is_test_country, FALSE),
          'config', COALESCE(c.config, '{}'::jsonb),
          'can_publish_public', v_is_creator,
          'assigned_role', CASE WHEN v_is_creator THEN 'creator' ELSE 'super_admin' END
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 50 END, c.name_en ASC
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
          'name_local', c.name_local,
          'currency_code', c.currency_code,
          'phone_prefix', c.phone_prefix,
          'default_locale', c.default_locale,
          'public_launch_status', c.public_launch_status,
          'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'is_test_country', COALESCE(c.is_test_country, FALSE),
          'config', COALESCE(c.config, '{}'::jsonb),
          'can_publish_public', (sca.can_publish_public AND c.allow_franchise_direct_publish),
          'assigned_role', sca.assigned_role
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 50 END, c.name_en ASC
      ),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.studio_country_access sca
    JOIN public.countries c ON c.code = sca.country_code
    JOIN auth.users u ON u.id = sca.auth_user_id
    WHERE sca.auth_user_id = v_uid
      AND sca.is_active = TRUE
      AND u.email_confirmed_at IS NOT NULL;
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_super_admin', v_is_super,
    'is_creator', v_is_creator,
    'is_designated_successor', v_is_successor,
    'allowed_countries', v_countries
  );
END;
$$;

ALTER FUNCTION public.idemo_get_my_studio_country_scope() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_my_studio_country_scope() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO authenticated, service_role;

-- Update country presentation config (selector artwork, localized headlines, optional flags)
CREATE OR REPLACE FUNCTION public.idemo_update_country_presentation_config_secure(
  p_country_code TEXT,
  p_config_patch JSONB,
  p_private_escapes_enabled BOOLEAN DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_patch JSONB := CASE WHEN jsonb_typeof(p_config_patch) = 'object' THEN p_config_patch ELSE '{}'::jsonb END;
  v_existing RECORD;
  v_merged JSONB;
  v_has_pe_col BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_SUPER_ADMIN_ONLY');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  SELECT code, config INTO v_existing FROM public.countries WHERE code = v_cc FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;

  -- Block unsafe URL schemes in wheelImage if supplied
  IF NULLIF(pg_catalog.btrim(COALESCE(v_patch ->> 'wheelImage', '')), '') IS NOT NULL THEN
    IF LOWER(v_patch ->> 'wheelImage') ~ '^(javascript:|data:|vbscript:|file:)' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNSAFE_ARTWORK_URL');
    END IF;
  END IF;

  v_merged := COALESCE(v_existing.config, '{}'::jsonb) || v_patch;

  UPDATE public.countries
  SET
    config = v_merged,
    updated_at = timezone('utc'::text, now())
  WHERE code = v_cc;

  IF p_private_escapes_enabled IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'countries' AND column_name = 'private_escapes_enabled'
    ) INTO v_has_pe_col;
    IF v_has_pe_col THEN
      EXECUTE 'UPDATE public.countries SET private_escapes_enabled = $1, updated_at = timezone(''utc''::text, now()) WHERE code = $2'
      USING p_private_escapes_enabled, v_cc;
    END IF;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    CASE WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator' ELSE 'super_admin' END,
    'COUNTRY_PRESENTATION_CONFIG_UPDATED',
    'country',
    idemo_internal.country_audit_resource_uuid(v_cc),
    'success',
    jsonb_build_object(
      'country_code', v_cc,
      'updated_keys', (SELECT COALESCE(jsonb_agg(k), '[]'::jsonb) FROM jsonb_object_keys(v_patch) k),
      'private_escapes_enabled', p_private_escapes_enabled
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_code', v_cc,
    'config', v_merged
  );
END;
$$;

ALTER FUNCTION public.idemo_update_country_presentation_config_secure(TEXT, JSONB, BOOLEAN) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_update_country_presentation_config_secure(TEXT, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_update_country_presentation_config_secure(TEXT, JSONB, BOOLEAN) TO authenticated, service_role;

-- ============================================================================
-- 3. REUSE & ADDITIVELY EXTEND EXISTING public.recommendation_media_assets
--    Single authoritative media asset ledger (replaces duplicate 060000).
-- ============================================================================
ALTER TABLE public.recommendation_media_assets
  ADD COLUMN IF NOT EXISTS country_code VARCHAR(8) NULL REFERENCES public.countries(code) ON UPDATE CASCADE,
  ADD COLUMN IF NOT EXISTS source_recommendation_key TEXT NULL,
  ADD COLUMN IF NOT EXISTS media_role TEXT NOT NULL DEFAULT 'hero',
  ADD COLUMN IF NOT EXISTS gallery_sort_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sha256_hash TEXT NULL,
  ADD COLUMN IF NOT EXISTS creator_approved_by UUID NULL,
  ADD COLUMN IF NOT EXISTS creator_approved_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS public_cdn_object_path TEXT NULL,
  ADD COLUMN IF NOT EXISTS public_cdn_url TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_rec_media_assets_role'
  ) THEN
    ALTER TABLE public.recommendation_media_assets
      ADD CONSTRAINT chk_rec_media_assets_role
      CHECK (media_role IN ('hero', 'gallery', 'country_artwork'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_rec_media_country_source_role
  ON public.recommendation_media_assets (country_code, source_recommendation_key, media_role);

CREATE INDEX IF NOT EXISTS idx_rec_media_sha256_active
  ON public.recommendation_media_assets (sha256_hash)
  WHERE sha256_hash IS NOT NULL AND status NOT IN ('replaced', 'abandoned', 'rejected');

-- Scoped private Storage RLS on existing `recommendation-media` bucket ONLY for
-- authenticated Super Admins (NEVER anon!).
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS idemo_super_admin_insert_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_insert_country_recommendation_media
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'recommendation-media'
        AND (
          name ~* '^countries/[a-z]{2,8}/[a-z0-9._-]+/(hero|gallery_[0-9]{1,3})_[a-f0-9]{8,64}\.webp$'
          OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'
        )
        AND idemo_internal.user_is_super_admin(auth.uid())
      );

    DROP POLICY IF EXISTS idemo_super_admin_select_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_select_country_recommendation_media
      ON storage.objects
      FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'recommendation-media'
        AND (
          name ~* '^countries/[a-z]{2,8}/[a-z0-9._-]+/(hero|gallery_[0-9]{1,3})_[a-f0-9]{8,64}\.webp$'
          OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'
        )
        AND idemo_internal.user_is_super_admin(auth.uid())
      );

    DROP POLICY IF EXISTS idemo_super_admin_update_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_update_country_recommendation_media
      ON storage.objects
      FOR UPDATE
      TO authenticated
      USING (
        bucket_id = 'recommendation-media'
        AND (
          name ~* '^countries/[a-z]{2,8}/[a-z0-9._-]+/(hero|gallery_[0-9]{1,3})_[a-f0-9]{8,64}\.webp$'
          OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'
        )
        AND idemo_internal.user_is_super_admin(auth.uid())
      )
      WITH CHECK (
        bucket_id = 'recommendation-media'
        AND (
          name ~* '^countries/[a-z]{2,8}/[a-z0-9._-]+/(hero|gallery_[0-9]{1,3})_[a-f0-9]{8,64}\.webp$'
          OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'
        )
        AND idemo_internal.user_is_super_admin(auth.uid())
      );
  END IF;
END $$;

-- ============================================================================
-- 4. MANDATORY MEDIA STANDARD + 7-LANGUAGE COMPLETION EVALUATORS
--    Integrates all 20261226050000 requirements + 7 canonical languages
--    (en, sr, de, es, hu, ru, zh) + recommendation_media_assets verification.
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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_slug TEXT := LOWER(pg_catalog.btrim(COALESCE(p_country_slug, '')));
  v_name_slug TEXT := LOWER(regexp_replace(pg_catalog.btrim(COALESCE(p_country_name_en, '')), '[^a-zA-Z0-9]+', '-', 'g'));
  v_raw_url TEXT := pg_catalog.btrim(COALESCE(p_image_url, ''));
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
  v_has_ledger_verified BOOLEAN := FALSE;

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

  IF v_norm_url ~* '(placeholder|via\.placeholder|placehold\.co|dummyimage|picsum\.photos|lorempixel|loremflickr|unsplash\.com|images\.unsplash|pexels\.com|pixabay\.com|shutterstock|gettyimages|istockphoto|stock-photo|stock_photo|default-hero|default_hero|sample-image|sample_image|no-image|no_image|coming-soon|coming_soon|example\.com|/todo|/tbd)'
     OR LOWER(COALESCE(v_ma ->> 'isPlaceholder', v_meta ->> 'isPlaceholder', 'false')) = 'true'
  THEN
    v_is_placeholder := TRUE;
  END IF;

  v_loc_cc := UPPER(pg_catalog.btrim(COALESCE(v_ma ->> 'locationCountryCode', v_mp ->> 'countryCode', '')));
  IF (v_loc_cc <> '' AND v_loc_cc <> v_cc)
     OR LOWER(COALESCE(v_ma ->> 'locationAccurate', v_mp ->> 'locationAccurate', 'true')) = 'false'
  THEN
    v_is_foreign := TRUE;
  END IF;

  IF NOT v_is_foreign THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.countries c2
      WHERE UPPER(pg_catalog.btrim(c2.code)) <> v_cc
        AND (
          (
            COALESCE(pg_catalog.btrim(c2.slug), '') <> ''
            AND LOWER(pg_catalog.btrim(c2.slug)) <> v_slug
            AND v_norm_url ~ ('(^|/)(assets/countries/|countries/)?' || LOWER(pg_catalog.btrim(c2.slug)) || '(/|$)')
          )
          OR (
            LENGTH(pg_catalog.btrim(COALESCE(c2.name_en, ''))) >= 4
            AND LOWER(regexp_replace(pg_catalog.btrim(c2.name_en), '[^a-zA-Z0-9]+', '-', 'g')) <> v_name_slug
            AND v_norm_url ~ ('(^|/)(assets/countries/|countries/)?' || LOWER(regexp_replace(pg_catalog.btrim(c2.name_en), '[^a-zA-Z0-9]+', '-', 'g')) || '(/|$)')
          )
        )
    ) INTO v_other_country_hit;

    IF v_other_country_hit THEN
      v_is_foreign := TRUE;
    END IF;
  END IF;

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

  IF NOT v_is_foreign THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.recommendations r_other
      WHERE UPPER(pg_catalog.btrim(r_other.country_code)) <> v_cc
        AND r_other.image_url IS NOT NULL
        AND pg_catalog.btrim(r_other.image_url) <> ''
        AND LOWER(regexp_replace(regexp_replace(pg_catalog.btrim(r_other.image_url), '[?#].*$', ''), '/+$', '')) = v_norm_url
    ) INTO v_other_country_hit;

    IF v_other_country_hit THEN
      v_is_foreign := TRUE;
    END IF;
  END IF;

  SELECT COUNT(*)::int
  INTO v_dup_count
  FROM public.recommendations r_same
  WHERE UPPER(pg_catalog.btrim(r_same.country_code)) = v_cc
    AND r_same.source_id IS DISTINCT FROM p_source_id
    AND r_same.image_url IS NOT NULL
    AND pg_catalog.btrim(r_same.image_url) <> ''
    AND LOWER(regexp_replace(regexp_replace(pg_catalog.btrim(r_same.image_url), '[?#].*$', ''), '/+$', '')) = v_norm_url;

  IF v_dup_count > 0 THEN
    v_is_duplicate := TRUE;
  END IF;

  -- Check authoritative recommendation_media_assets ledger as well
  SELECT EXISTS (
    SELECT 1
    FROM public.recommendation_media_assets rma
    WHERE UPPER(pg_catalog.btrim(COALESCE(rma.country_code, ''))) = v_cc
      AND rma.source_recommendation_key = p_source_id
      AND rma.media_role = 'hero'
      AND rma.verification_status = 'verified'
      AND rma.status = 'attached'
      AND rma.creator_approved_by IS NOT NULL
      AND rma.creator_approved_at IS NOT NULL
      AND (
        LOWER('recommendation-media/' || rma.object_path) = v_norm_url
        OR LOWER(COALESCE(rma.public_cdn_url, '')) = v_norm_url
      )
  ) INTO v_has_ledger_verified;

  v_approved_url_norm := LOWER(regexp_replace(regexp_replace(pg_catalog.btrim(COALESCE(v_ma ->> 'approvedImageUrl', '')), '[?#].*$', ''), '/+$', ''));

  IF v_has_ledger_verified OR (
    LOWER(pg_catalog.btrim(COALESCE(v_ma ->> 'status', ''))) = 'approved'
    AND pg_catalog.btrim(COALESCE(v_ma ->> 'approvingHuman', '')) <> ''
    AND pg_catalog.btrim(COALESCE(v_ma ->> 'approvalTimestamp', '')) <> ''
    AND v_approved_url_norm <> ''
    AND v_approved_url_norm = v_norm_url
  ) OR (
    UPPER(pg_catalog.btrim(COALESCE(v_meta ->> 'mediaReviewStatus', ''))) = 'HUMAN_APPROVED'
    AND pg_catalog.btrim(COALESCE(v_meta ->> 'mediaApprovedBy', '')) <> ''
    AND pg_catalog.btrim(COALESCE(v_meta ->> 'mediaApprovedAt', '')) <> ''
  ) THEN
    v_has_human_approval := TRUE;
  END IF;

  v_license := COALESCE(
    NULLIF(pg_catalog.btrim(v_ma ->> 'licenseType'), ''),
    NULLIF(pg_catalog.btrim(v_ma ->> 'licenceType'), ''),
    NULLIF(pg_catalog.btrim(v_ma ->> 'usageRights'), ''),
    NULLIF(pg_catalog.btrim(v_mp ->> 'licenseType'), ''),
    NULLIF(pg_catalog.btrim(v_mp ->> 'licenceType'), ''),
    NULLIF(pg_catalog.btrim(v_mp ->> 'usageRights'), ''),
    NULLIF(pg_catalog.btrim(v_meta ->> 'mediaLicense'), ''),
    NULLIF(pg_catalog.btrim(v_meta ->> 'licenseType'), ''),
    ''
  );

  v_provenance := COALESCE(
    NULLIF(pg_catalog.btrim(v_ma ->> 'provenanceSource'), ''),
    NULLIF(pg_catalog.btrim(v_ma ->> 'acquisitionMethod'), ''),
    NULLIF(pg_catalog.btrim(v_ma ->> 'attributionText'), ''),
    NULLIF(pg_catalog.btrim(v_ma ->> 'sourceUrl'), ''),
    NULLIF(pg_catalog.btrim(v_ma ->> 'photographerCredit'), ''),
    NULLIF(pg_catalog.btrim(v_mp ->> 'provenanceSource'), ''),
    NULLIF(pg_catalog.btrim(v_mp ->> 'acquisitionMethod'), ''),
    NULLIF(pg_catalog.btrim(v_mp ->> 'source'), ''),
    NULLIF(pg_catalog.btrim(v_mp ->> 'sourceUrl'), ''),
    NULLIF(pg_catalog.btrim(v_mp ->> 'attributionText'), ''),
    NULLIF(pg_catalog.btrim(v_meta ->> 'mediaSource'), ''),
    NULLIF(pg_catalog.btrim(v_meta ->> 'mediaProvenance'), ''),
    ''
  );

  IF (v_license <> '' AND v_provenance <> '' AND LOWER(COALESCE(v_ma ->> 'rightsVerified', v_mp ->> 'rightsVerified', 'true')) <> 'false')
     OR v_has_ledger_verified
  THEN
    v_has_provenance_rights := TRUE;
  END IF;

  IF v_is_placeholder THEN
    v_issue_code := 'PLACEHOLDER_IMAGE';
    v_issue_summary := 'Placeholder or generic stock photograph is not permitted';
  ELSIF v_is_foreign THEN
    v_issue_code := 'FOREIGN_COUNTRY_IMAGE';
    v_issue_summary := 'Foreign-country or location-inaccurate photograph detected';
  ELSIF v_is_duplicate THEN
    v_issue_code := 'DUPLICATE_IMAGE';
    v_issue_summary := 'Duplicate photograph shared by another recommendation in this country';
  ELSIF NOT v_has_provenance_rights THEN
    v_issue_code := 'MISSING_PROVENANCE_OR_RIGHTS';
    v_issue_summary := 'Verified provenance and usage rights are required before publication';
  ELSIF NOT v_has_human_approval THEN
    v_issue_code := 'MISSING_HUMAN_APPROVAL';
    v_issue_summary := 'Explicit Creator approval required before publication (Principle 40)';
  END IF;

  RETURN jsonb_build_object(
    'compliant', (v_has_valid_url AND NOT v_is_placeholder AND NOT v_is_foreign AND NOT v_is_duplicate AND v_has_provenance_rights AND v_has_human_approval),
    'normalized_url', v_norm_url,
    'has_valid_url', v_has_valid_url,
    'is_placeholder', v_is_placeholder,
    'is_foreign', v_is_foreign,
    'is_duplicate', v_is_duplicate,
    'has_human_approval', v_has_human_approval,
    'has_provenance_rights', v_has_provenance_rights,
    'has_ledger_verified', v_has_ledger_verified,
    'issue_code', v_issue_code,
    'issue_summary', v_issue_summary
  );
END;
$$;

ALTER FUNCTION public.idemo_evaluate_single_rec_media_internal(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_evaluate_single_rec_media_internal(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_evaluate_single_rec_media_internal(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO service_role;

-- Country-level Media Standard Evaluator (supports >= 30 recommendations, 5/5 ROOTS)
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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_country RECORD;
  v_rec RECORD;
  v_eval JSONB;

  v_total INT := 0;
  v_required INT := 30;
  v_approved_count INT := 0;
  v_approved_distinct_urls TEXT[] := ARRAY[]::TEXT[];
  v_roots_total INT := 0;
  v_roots_approved INT := 0;

  v_missing_url INT := 0;
  v_placeholder INT := 0;
  v_foreign INT := 0;
  v_duplicate INT := 0;
  v_missing_approval INT := 0;
  v_missing_provenance INT := 0;

  v_missing_items JSONB := '[]'::jsonb;
  v_blocking_reasons JSONB := '[]'::jsonb;
  v_distinct_count INT := 0;
  v_ready BOOLEAN := FALSE;
BEGIN
  SELECT c.code, c.slug, c.name_en, c.public_launch_status
  INTO v_country
  FROM public.countries c
  WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'COUNTRY_NOT_FOUND',
      'country_code', v_cc
    );
  END IF;

  FOR v_rec IN
    SELECT
      r.id,
      r.source_id,
      COALESCE(NULLIF(pg_catalog.btrim(r.title_en), ''), r.source_id) AS title_en,
      r.image_url,
      COALESCE(r.metadata, '{}'::jsonb) AS metadata,
      (LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true') AS is_mandatory_roots
    FROM public.recommendations r
    WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
    ORDER BY r.source_id ASC
  LOOP
    v_total := v_total + 1;
    IF v_rec.is_mandatory_roots THEN
      v_roots_total := v_roots_total + 1;
    END IF;

    v_eval := public.idemo_evaluate_single_rec_media_internal(
      v_cc,
      COALESCE(v_country.slug, LOWER(v_cc)),
      COALESCE(v_country.name_en, v_cc),
      v_rec.source_id,
      v_rec.image_url,
      v_rec.metadata
    );

    IF COALESCE((v_eval ->> 'compliant')::boolean, FALSE) THEN
      v_approved_count := v_approved_count + 1;
      IF NOT (COALESCE(v_eval ->> 'normalized_url', '') = ANY(v_approved_distinct_urls)) THEN
        v_approved_distinct_urls := array_append(v_approved_distinct_urls, v_eval ->> 'normalized_url');
      END IF;
      IF v_rec.is_mandatory_roots THEN
        v_roots_approved := v_roots_approved + 1;
      END IF;
    ELSE
      IF COALESCE(v_eval ->> 'issue_code', '') = 'MISSING_PHOTO' THEN
        v_missing_url := v_missing_url + 1;
      ELSIF COALESCE(v_eval ->> 'issue_code', '') = 'PLACEHOLDER_IMAGE' THEN
        v_placeholder := v_placeholder + 1;
      ELSIF COALESCE(v_eval ->> 'issue_code', '') = 'FOREIGN_COUNTRY_IMAGE' THEN
        v_foreign := v_foreign + 1;
      ELSIF COALESCE(v_eval ->> 'issue_code', '') = 'DUPLICATE_IMAGE' THEN
        v_duplicate := v_duplicate + 1;
      ELSIF COALESCE(v_eval ->> 'issue_code', '') = 'MISSING_PROVENANCE_OR_RIGHTS' THEN
        v_missing_provenance := v_missing_provenance + 1;
      ELSE
        v_missing_approval := v_missing_approval + 1;
      END IF;

      v_missing_items := v_missing_items || jsonb_build_array(
        jsonb_build_object(
          'source_id', v_rec.source_id,
          'title_en', v_rec.title_en,
          'mandatory_roots', v_rec.is_mandatory_roots,
          'issue_code', COALESCE(v_eval ->> 'issue_code', 'MISSING_HUMAN_APPROVAL'),
          'issue_summary', COALESCE(v_eval ->> 'issue_summary', 'Creator approval required')
        )
      );
    END IF;
  END LOOP;

  v_required := GREATEST(30, v_total);
  v_distinct_count := COALESCE(array_length(v_approved_distinct_urls, 1), 0);

  IF v_total < 30 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format('Minimum 30 recommendations required for launch (%s/30 present)', v_total)
    );
  END IF;
  IF v_distinct_count < 30 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format('At least 30 distinct Creator-approved hero photographs required (%s/30 approved)', v_distinct_count)
    );
  END IF;
  IF v_roots_total <> 5 OR v_roots_approved <> 5 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(
      format('All 5 mandatory ROOTS must have approved hero photographs (%s/5 covered)', v_roots_approved)
    );
  END IF;
  IF v_placeholder > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(format('%s placeholder/stock photograph(s) detected', v_placeholder));
  END IF;
  IF v_foreign > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(format('%s foreign-country photograph(s) detected', v_foreign));
  END IF;
  IF v_duplicate > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(format('%s duplicate photograph(s) detected', v_duplicate));
  END IF;
  IF v_missing_provenance > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(format('%s photograph(s) missing verified provenance/licensing', v_missing_provenance));
  END IF;
  IF v_missing_approval > 0 THEN
    v_blocking_reasons := v_blocking_reasons || jsonb_build_array(format('%s photograph(s) awaiting Creator approval', v_missing_approval));
  END IF;

  v_ready := (
    v_total >= 30
    AND v_distinct_count >= 30
    AND v_roots_total = 5
    AND v_roots_approved = 5
    AND v_placeholder = 0
    AND v_foreign = 0
    AND v_duplicate = 0
    AND v_missing_url = 0
    AND v_missing_provenance = 0
    AND v_missing_approval = 0
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_code', v_cc,
    'recommendations_total', v_total,
    'required_approved_media_count', v_required,
    'approved_media_count', v_approved_count,
    'approved_distinct_media_count', v_distinct_count,
    'non_compliant_media_count', GREATEST(v_total - v_approved_count, 0),
    'roots_total_count', v_roots_total,
    'roots_approved_media_count', v_roots_approved,
    'media_missing_url_count', v_missing_url,
    'media_placeholder_count', v_placeholder,
    'media_foreign_country_count', v_foreign,
    'media_duplicate_count', v_duplicate,
    'media_missing_human_approval_count', v_missing_approval,
    'media_missing_provenance_count', v_missing_provenance,
    'country_activation_media_ready', v_ready,
    'missing_media_recommendations', v_missing_items,
    'media_standard_blocking_reasons', v_blocking_reasons
  );
END;
$$;

ALTER FUNCTION public.idemo_evaluate_country_media_standard_internal(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_evaluate_country_media_standard_internal(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_evaluate_country_media_standard_internal(TEXT) TO service_role;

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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
BEGIN
  IF auth.uid() IS NULL THEN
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

-- 7-Language Completion Evaluator (EN, SR, DE, ES, HU, RU, ZH — NEVER fabricates!)
CREATE OR REPLACE FUNCTION public.idemo_evaluate_country_translations_internal(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_canonical_langs TEXT[] := ARRAY['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];
  v_rec RECORD;
  v_lang TEXT;
  v_entry JSONB;
  v_title TEXT;
  v_short TEXT;
  v_missing_langs TEXT[];
  v_total INT := 0;
  v_complete INT := 0;
  v_missing_items JSONB := '[]'::jsonb;
  v_lang_counts JSONB := jsonb_build_object('en', 0, 'sr', 0, 'de', 0, 'es', 0, 'hu', 0, 'ru', 0, 'zh', 0);
  v_cur_cnt INT;
BEGIN
  FOR v_rec IN
    SELECT
      r.source_id,
      COALESCE(NULLIF(pg_catalog.btrim(r.title_en), ''), r.source_id) AS title_en,
      r.short_description_en,
      r.title_sr,
      r.short_description_sr,
      COALESCE(r.translations, '{}'::jsonb) AS translations,
      (LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true') AS is_mandatory_roots
    FROM public.recommendations r
    WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
    ORDER BY r.source_id ASC
  LOOP
    v_total := v_total + 1;
    v_missing_langs := ARRAY[]::TEXT[];

    FOREACH v_lang IN ARRAY v_canonical_langs LOOP
      v_entry := COALESCE(v_rec.translations -> v_lang, '{}'::jsonb);
      IF v_lang = 'en' THEN
        v_title := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'title'), ''), NULLIF(pg_catalog.btrim(v_rec.title_en), ''), '');
        v_short := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'shortDescription'), ''), NULLIF(pg_catalog.btrim(v_rec.short_description_en), ''), '');
      ELSIF v_lang = 'sr' THEN
        v_title := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'title'), ''), NULLIF(pg_catalog.btrim(v_rec.title_sr), ''), '');
        v_short := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'shortDescription'), ''), NULLIF(pg_catalog.btrim(v_rec.short_description_sr), ''), '');
      ELSE
        v_title := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'title'), ''), '');
        v_short := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'shortDescription'), ''), '');
      END IF;

      IF v_title <> '' AND v_short <> '' THEN
        v_cur_cnt := COALESCE((v_lang_counts ->> v_lang)::int, 0) + 1;
        v_lang_counts := jsonb_set(v_lang_counts, ARRAY[v_lang], to_jsonb(v_cur_cnt));
      ELSE
        v_missing_langs := array_append(v_missing_langs, v_lang);
      END IF;
    END LOOP;

    IF COALESCE(array_length(v_missing_langs, 1), 0) = 0 THEN
      v_complete := v_complete + 1;
    ELSE
      v_missing_items := v_missing_items || jsonb_build_array(
        jsonb_build_object(
          'source_id', v_rec.source_id,
          'title_en', v_rec.title_en,
          'mandatory_roots', v_rec.is_mandatory_roots,
          'missing_languages', to_jsonb(v_missing_langs)
        )
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'country_code', v_cc,
    'canonical_languages', to_jsonb(v_canonical_langs),
    'recommendations_total', v_total,
    'translations_required_count', GREATEST(30, v_total),
    'translations_complete_count', v_complete,
    'translations_incomplete_count', GREATEST(v_total - v_complete, 0),
    'per_language_counts', v_lang_counts,
    'translations_ready', (v_total >= 30 AND v_complete = v_total),
    'missing_translation_recommendations', v_missing_items
  );
END;
$$;

ALTER FUNCTION public.idemo_evaluate_country_translations_internal(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_evaluate_country_translations_internal(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.idemo_evaluate_country_translations_internal(TEXT) TO service_role;

-- ============================================================================
-- 5. UNIFIED PRIVATE MEDIA STAGING & CREATOR-ONLY APPROVAL RPCs
--    Reuses existing public.recommendation_media_assets & private `recommendation-media`
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_stage_country_media_asset_secure(
  p_country_code TEXT,
  p_source_id TEXT,
  p_object_path TEXT,
  p_media_role TEXT,
  p_file_size_bytes BIGINT,
  p_sha256_hash TEXT,
  p_metadata JSONB,
  p_gallery_sort_order INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_cc_lower TEXT := LOWER(v_cc);
  v_source_id TEXT := pg_catalog.btrim(COALESCE(p_source_id, ''));
  v_role TEXT := LOWER(pg_catalog.btrim(COALESCE(p_media_role, 'hero')));
  v_path TEXT := regexp_replace(pg_catalog.btrim(COALESCE(p_object_path, '')), '^/+', '');
  v_sha TEXT := LOWER(pg_catalog.btrim(COALESCE(p_sha256_hash, '')));
  v_meta JSONB := CASE WHEN jsonb_typeof(p_metadata) = 'object' THEN p_metadata ELSE '{}'::jsonb END;
  v_rec RECORD;
  v_dest_uuid UUID;
  v_existing RECORD;
  v_conflict RECORD;
  v_asset_id UUID;
  v_license TEXT;
  v_acq TEXT;
  v_prov TEXT;
  v_attr TEXT;
  v_creator TEXT;
  v_src_url TEXT;
  v_alt_en TEXT;
  v_orig_fn TEXT;
  v_mapped_licence TEXT;
  v_mapped_acq TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_SUPER_ADMIN_ONLY');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF v_role NOT IN ('hero', 'gallery') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_MEDIA_ROLE');
  END IF;
  IF p_file_size_bytes IS NULL OR p_file_size_bytes <= 0 OR p_file_size_bytes > 5242880 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_FILE_SIZE');
  END IF;

  IF v_path LIKE 'recommendation-media/%' THEN
    v_path := substring(v_path FROM length('recommendation-media/') + 1);
  END IF;
  IF LOWER(v_path) !~ ('^countries/' || v_cc_lower || '/[a-z0-9._-]+/(hero|gallery_[0-9]{1,3})_[a-f0-9]{8,64}\.webp$') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_OR_FOREIGN_STORAGE_PATH', 'message', 'Storage object path must be country-scoped WebP inside recommendation-media.');
  END IF;

  SELECT r.id, r.source_id, r.country_code, r.service_area_id
  INTO v_rec
  FROM public.recommendations r
  WHERE r.source_id = v_source_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'RECOMMENDATION_NOT_FOUND', 'source_id', v_source_id);
  END IF;
  IF UPPER(pg_catalog.btrim(v_rec.country_code)) <> v_cc THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CROSS_COUNTRY_MISMATCH', 'source_id', v_source_id);
  END IF;

  -- Resolve valid service_areas.id UUID for FK destination_id
  IF v_rec.service_area_id IS NOT NULL AND v_rec.service_area_id::text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT sa.id INTO v_dest_uuid FROM public.service_areas sa WHERE sa.id = v_rec.service_area_id::text::uuid LIMIT 1;
  END IF;
  IF v_dest_uuid IS NULL THEN
    SELECT sa.id INTO v_dest_uuid
    FROM public.service_areas sa
    WHERE UPPER(pg_catalog.btrim(sa.country_code)) = v_cc
    ORDER BY sa.created_at ASC
    LIMIT 1;
  END IF;
  IF v_dest_uuid IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_SERVICE_AREA_MISSING', 'message', 'At least one destination region is required before staging media.');
  END IF;

  -- Duplicate SHA-256 check across active recommendation_media_assets
  IF v_sha <> '' THEN
    SELECT rma.source_recommendation_key, rma.country_code
    INTO v_conflict
    FROM public.recommendation_media_assets rma
    WHERE rma.sha256_hash = v_sha
      AND rma.status NOT IN ('replaced', 'abandoned', 'rejected')
      AND (
        UPPER(pg_catalog.btrim(COALESCE(rma.country_code, ''))) <> v_cc
        OR rma.source_recommendation_key IS DISTINCT FROM v_source_id
      )
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', CASE WHEN UPPER(COALESCE(v_conflict.country_code, '')) <> v_cc THEN 'CROSS_COUNTRY_DUPLICATE_HASH' ELSE 'DUPLICATE_IMAGE_HASH' END,
        'message', format('Identical image hash already staged/approved for %s (%s).', COALESCE(v_conflict.source_recommendation_key, 'another item'), COALESCE(v_conflict.country_code, ''))
      );
    END IF;
  END IF;

  v_license := COALESCE(NULLIF(pg_catalog.btrim(v_meta ->> 'licenseType'), ''), NULLIF(pg_catalog.btrim(v_meta ->> 'licenceType'), ''), '');
  v_prov := COALESCE(NULLIF(pg_catalog.btrim(v_meta ->> 'provenanceSource'), ''), NULLIF(pg_catalog.btrim(v_meta ->> 'source'), ''), '');
  v_attr := COALESCE(NULLIF(pg_catalog.btrim(v_meta ->> 'attributionText'), ''), '');
  v_creator := COALESCE(NULLIF(pg_catalog.btrim(v_meta ->> 'creatorName'), ''), '');
  v_acq := LOWER(COALESCE(NULLIF(pg_catalog.btrim(v_meta ->> 'acquisitionMethod'), ''), 'licensed'));
  v_src_url := COALESCE(NULLIF(pg_catalog.btrim(v_meta ->> 'sourceUrl'), ''), '');
  v_alt_en := COALESCE(NULLIF(pg_catalog.btrim(v_meta ->> 'altTextEn'), ''), v_source_id);
  v_orig_fn := COALESCE(NULLIF(pg_catalog.btrim(v_meta ->> 'sourceFilename'), ''), 'upload.webp');

  IF v_license = '' OR v_prov = '' OR v_attr = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PROVENANCE_LICENSING_ATTRIBUTION', 'message', 'Licence, provenance source, and attribution text are required.');
  END IF;

  -- Map arbitrary valid licences/acquisition methods into WP-14C5C CHECK constraints safely
  v_mapped_licence := CASE
    WHEN v_license IN ('CC-BY-4.0', 'Editorial-Custom', 'Public-Domain', 'Licensed-Partner') THEN v_license
    WHEN v_license ~* 'cc-by|creative commons' THEN 'CC-BY-4.0'
    WHEN v_license ~* 'public.?domain|cc0' THEN 'Public-Domain'
    WHEN v_license ~* 'partner' THEN 'Licensed-Partner'
    ELSE 'Editorial-Custom'
  END;

  v_mapped_acq := CASE
    WHEN v_acq IN ('original', 'commissioned', 'partner_supplied', 'licensed', 'public_domain', 'tourism_board') THEN v_acq
    ELSE 'licensed'
  END;

  -- Idempotent lookup by unique object_path
  SELECT id, status, verification_status INTO v_existing
  FROM public.recommendation_media_assets
  WHERE object_path = v_path
  LIMIT 1;

  IF FOUND THEN
    v_asset_id := v_existing.id;
    UPDATE public.recommendation_media_assets
    SET
      country_code = v_cc,
      source_recommendation_key = v_source_id,
      media_role = v_role,
      gallery_sort_order = COALESCE(p_gallery_sort_order, 0),
      sha256_hash = NULLIF(v_sha, ''),
      alt_text = jsonb_build_object('en', v_alt_en, 'rawLicence', v_license),
      provenance_source = v_prov,
      acquisition_method = v_mapped_acq,
      licence_type = v_mapped_licence,
      attribution_required = TRUE,
      attribution_text = v_attr,
      creator_name = NULLIF(v_creator, ''),
      source_url = NULLIF(v_src_url, ''),
      updated_at = timezone('utc'::text, now())
    WHERE id = v_asset_id
      AND status NOT IN ('replaced', 'abandoned', 'rejected');
  ELSE
    v_asset_id := gen_random_uuid();
    INSERT INTO public.recommendation_media_assets (
      id,
      reserved_recommendation_id,
      destination_id,
      bucket_name,
      object_path,
      original_filename_safe,
      mime_type,
      file_size_bytes,
      status,
      alt_text,
      provenance_source,
      acquisition_method,
      licence_type,
      attribution_required,
      attribution_text,
      creator_name,
      source_url,
      verification_status,
      created_by,
      country_code,
      source_recommendation_key,
      media_role,
      gallery_sort_order,
      sha256_hash
    ) VALUES (
      v_asset_id,
      v_rec.id,
      v_dest_uuid,
      'recommendation-media',
      v_path,
      left(regexp_replace(v_orig_fn, '[^a-zA-Z0-9._-]', '_', 'g'), 100),
      'image/webp',
      p_file_size_bytes,
      'uploaded_pending_verification',
      jsonb_build_object('en', v_alt_en, 'rawLicence', v_license),
      v_prov,
      v_mapped_acq,
      v_mapped_licence,
      TRUE,
      v_attr,
      NULLIF(v_creator, ''),
      NULLIF(v_src_url, ''),
      'pending',
      v_caller_id,
      v_cc,
      v_source_id,
      v_role,
      COALESCE(p_gallery_sort_order, 0),
      NULLIF(v_sha, '')
    );
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    CASE WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator' ELSE 'super_admin' END,
    'RECOMMENDATION_MEDIA_STAGED_PRIVATE',
    'recommendation_media_asset',
    v_asset_id,
    'success',
    jsonb_build_object(
      'country_code', v_cc,
      'source_id', v_source_id,
      'media_role', v_role,
      'object_path', v_path
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'asset_id', v_asset_id,
    'country_code', v_cc,
    'source_id', v_source_id,
    'object_path', v_path,
    'storage_ref', 'recommendation-media/' || v_path,
    'status', 'uploaded_pending_verification'
  );
END;
$$;

ALTER FUNCTION public.idemo_stage_country_media_asset_secure(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB, INTEGER) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_stage_country_media_asset_secure(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB, INTEGER) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_stage_country_media_asset_secure(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB, INTEGER) TO authenticated, service_role;

-- Creator-Only Media Approval RPC (reusing public.recommendation_media_assets ledger)
CREATE OR REPLACE FUNCTION public.idemo_creator_approve_recommendation_media_secure(
  p_country_code TEXT,
  p_source_id TEXT,
  p_hero_storage_ref TEXT,
  p_hero_metadata JSONB,
  p_gallery JSONB DEFAULT '[]'::jsonb,
  p_allow_replace_approved BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_caller_email TEXT := '';
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_cc_lower TEXT := LOWER(v_cc);
  v_source_id TEXT := pg_catalog.btrim(COALESCE(p_source_id, ''));
  v_hero_ref TEXT := pg_catalog.btrim(COALESCE(p_hero_storage_ref, ''));
  v_hero_obj_path TEXT;
  v_norm_hero TEXT;
  v_hero_meta JSONB := CASE WHEN jsonb_typeof(p_hero_metadata) = 'object' THEN p_hero_metadata ELSE '{}'::jsonb END;
  v_gallery_in JSONB := CASE WHEN jsonb_typeof(p_gallery) = 'array' THEN p_gallery ELSE '[]'::jsonb END;

  v_country RECORD;
  v_rec RECORD;
  v_existing_meta JSONB;
  v_existing_ma JSONB;
  v_already_approved BOOLEAN := FALSE;
  v_dest_uuid UUID;
  v_hero_asset_id UUID;

  v_license TEXT;
  v_provenance TEXT;
  v_attribution TEXT;
  v_creator TEXT;
  v_acquisition TEXT;
  v_source_url TEXT;
  v_alt_text TEXT;
  v_filename TEXT;
  v_hero_sha TEXT;
  v_hero_size BIGINT;
  v_approver TEXT;
  v_now_iso TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_mapped_licence TEXT;
  v_mapped_acq TEXT;

  v_conflict RECORD;
  v_gallery_item JSONB;
  v_gal_ref TEXT;
  v_gal_obj_path TEXT;
  v_gal_sha TEXT;
  v_gal_size BIGINT;
  v_gal_license TEXT;
  v_gal_prov TEXT;
  v_gal_attr TEXT;
  v_gal_asset_id UUID;
  v_gal_seen_shas TEXT[] := ARRAY[]::TEXT[];
  v_clean_gallery JSONB := '[]'::jsonb;
  v_gal_idx INT := 0;

  v_new_ma JSONB;
  v_new_meta JSONB;
  v_eval JSONB;
BEGIN
  -- 1. STRICT CREATOR-ONLY AUTHORIZATION (Principle 40)
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the Creator may approve recommendation photographs (Principle 40).'
    );
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF v_source_id = '' OR LENGTH(v_source_id) > 120 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_SOURCE_ID');
  END IF;

  SELECT c.code, c.slug, c.name_en INTO v_country
  FROM public.countries c WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND', 'country_code', v_cc);
  END IF;

  SELECT r.id, r.source_id, r.country_code, r.service_area_id, r.is_published, r.image_url, COALESCE(r.metadata, '{}'::jsonb) AS metadata
  INTO v_rec
  FROM public.recommendations r
  WHERE r.source_id = v_source_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'RECOMMENDATION_NOT_FOUND', 'source_id', v_source_id);
  END IF;
  IF UPPER(pg_catalog.btrim(v_rec.country_code)) <> v_cc THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CROSS_COUNTRY_MISMATCH', 'source_id', v_source_id);
  END IF;

  -- 2. Protect already-approved media from automatic replacement
  v_existing_meta := COALESCE(v_rec.metadata, '{}'::jsonb);
  v_existing_ma := CASE WHEN jsonb_typeof(v_existing_meta -> 'mediaApproval') = 'object' THEN v_existing_meta -> 'mediaApproval' ELSE '{}'::jsonb END;
  v_already_approved := (
    LOWER(pg_catalog.btrim(COALESCE(v_existing_ma ->> 'status', ''))) = 'approved'
    AND pg_catalog.btrim(COALESCE(v_existing_ma ->> 'approvingHuman', '')) <> ''
    AND pg_catalog.btrim(COALESCE(v_existing_ma ->> 'approvalTimestamp', '')) <> ''
  );

  IF v_already_approved AND COALESCE(p_allow_replace_approved, FALSE) = FALSE THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'APPROVED_MEDIA_PROTECTED',
      'source_id', v_source_id,
      'message', format('Recommendation %s already has Creator-approved media and cannot be replaced automatically.', v_source_id)
    );
  END IF;

  -- 3. Validate private recommendation-media WebP storage path & country scope
  IF v_hero_ref !~* ('^recommendation-media/countries/' || v_cc_lower || '/[a-z0-9._-]+/hero_[a-f0-9]{8,64}\.webp$') THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_HERO_STORAGE_REF',
      'message', 'Hero storage reference must be a country-scoped WebP in private recommendation-media.'
    );
  END IF;

  v_hero_obj_path := substring(v_hero_ref FROM length('recommendation-media/') + 1);
  v_norm_hero := LOWER(regexp_replace(regexp_replace(v_hero_ref, '[?#].*$', ''), '/+$', ''));

  v_license := COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'licenseType'), ''), NULLIF(pg_catalog.btrim(v_hero_meta ->> 'licenceType'), ''), '');
  v_provenance := COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'provenanceSource'), ''), NULLIF(pg_catalog.btrim(v_hero_meta ->> 'source'), ''), '');
  v_attribution := COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'attributionText'), ''), '');
  v_creator := COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'creatorName'), ''), '');
  v_acquisition := LOWER(COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'acquisitionMethod'), ''), 'licensed'));
  v_source_url := COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'sourceUrl'), ''), '');
  v_alt_text := COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'altTextEn'), ''), v_source_id);
  v_filename := COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'sourceFilename'), ''), 'hero.webp');
  v_hero_sha := LOWER(COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'sha256'), ''), ''));
  v_hero_size := GREATEST(COALESCE((v_hero_meta ->> 'fileSizeBytes')::bigint, 1024), 1);

  IF v_license = '' OR v_provenance = '' OR v_attribution = '' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'MISSING_PROVENANCE_OR_RIGHTS',
      'message', 'License, provenance source, and attribution text are required for Creator media approval.'
    );
  END IF;

  -- 4. Reject duplicates within country & across countries (URL + SHA-256)
  SELECT r2.source_id, r2.country_code
  INTO v_conflict
  FROM public.recommendations r2
  WHERE r2.source_id IS DISTINCT FROM v_source_id
    AND (
      (
        r2.image_url IS NOT NULL
        AND LOWER(regexp_replace(regexp_replace(pg_catalog.btrim(r2.image_url), '[?#].*$', ''), '/+$', '')) = v_norm_hero
      )
      OR (
        v_hero_sha <> ''
        AND LOWER(COALESCE(r2.metadata -> 'mediaApproval' ->> 'sha256', '')) = v_hero_sha
      )
    )
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', CASE WHEN UPPER(COALESCE(v_conflict.country_code, '')) <> v_cc THEN 'CROSS_COUNTRY_DUPLICATE_IMAGE' ELSE 'DUPLICATE_IMAGE' END,
      'message', format('Duplicate photograph conflict with %s (%s).', v_conflict.source_id, v_conflict.country_code)
    );
  END IF;

  -- 5. Resolve destination UUID for recommendation_media_assets FK
  IF v_rec.service_area_id IS NOT NULL AND v_rec.service_area_id::text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT sa.id INTO v_dest_uuid FROM public.service_areas sa WHERE sa.id = v_rec.service_area_id::text::uuid LIMIT 1;
  END IF;
  IF v_dest_uuid IS NULL THEN
    SELECT sa.id INTO v_dest_uuid FROM public.service_areas sa WHERE UPPER(pg_catalog.btrim(sa.country_code)) = v_cc ORDER BY sa.created_at ASC LIMIT 1;
  END IF;
  IF v_dest_uuid IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_SERVICE_AREA_MISSING');
  END IF;

  SELECT COALESCE(u.email, v_caller_id::text) INTO v_caller_email FROM auth.users u WHERE u.id = v_caller_id LIMIT 1;
  v_approver := COALESCE(NULLIF(pg_catalog.btrim(v_hero_meta ->> 'approvingHuman'), ''), format('Creator (%s)', v_caller_email));

  v_mapped_licence := CASE
    WHEN v_license IN ('CC-BY-4.0', 'Editorial-Custom', 'Public-Domain', 'Licensed-Partner') THEN v_license
    WHEN v_license ~* 'cc-by|creative commons' THEN 'CC-BY-4.0'
    WHEN v_license ~* 'public.?domain|cc0' THEN 'Public-Domain'
    WHEN v_license ~* 'partner' THEN 'Licensed-Partner'
    ELSE 'Editorial-Custom'
  END;
  v_mapped_acq := CASE
    WHEN v_acquisition IN ('original', 'commissioned', 'partner_supplied', 'licensed', 'public_domain', 'tourism_board') THEN v_acquisition
    ELSE 'licensed'
  END;

  -- Mark any previously attached hero asset in recommendation_media_assets as replaced
  UPDATE public.recommendation_media_assets
  SET status = 'replaced', updated_at = timezone('utc'::text, now())
  WHERE UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) = v_cc
    AND source_recommendation_key = v_source_id
    AND media_role = 'hero'
    AND status = 'attached'
    AND object_path <> v_hero_obj_path;

  -- Upsert & verify hero record in authoritative public.recommendation_media_assets
  SELECT id INTO v_hero_asset_id FROM public.recommendation_media_assets WHERE object_path = v_hero_obj_path LIMIT 1;
  IF FOUND THEN
    UPDATE public.recommendation_media_assets
    SET
      country_code = v_cc,
      source_recommendation_key = v_source_id,
      media_role = 'hero',
      gallery_sort_order = 0,
      sha256_hash = NULLIF(v_hero_sha, ''),
      alt_text = jsonb_build_object('en', v_alt_text, 'rawLicence', v_license),
      provenance_source = v_provenance,
      acquisition_method = v_mapped_acq,
      licence_type = v_mapped_licence,
      attribution_required = TRUE,
      attribution_text = v_attribution,
      creator_name = NULLIF(v_creator, ''),
      source_url = NULLIF(v_source_url, ''),
      verification_status = 'verified',
      status = 'attached',
      creator_approved_by = v_caller_id,
      creator_approved_at = timezone('utc'::text, now()),
      updated_at = timezone('utc'::text, now())
    WHERE id = v_hero_asset_id;
  ELSE
    v_hero_asset_id := gen_random_uuid();
    INSERT INTO public.recommendation_media_assets (
      id, reserved_recommendation_id, destination_id, bucket_name, object_path,
      original_filename_safe, mime_type, file_size_bytes, status, alt_text,
      provenance_source, acquisition_method, licence_type, attribution_required,
      attribution_text, creator_name, source_url, verification_status, created_by,
      country_code, source_recommendation_key, media_role, gallery_sort_order,
      sha256_hash, creator_approved_by, creator_approved_at
    ) VALUES (
      v_hero_asset_id, v_rec.id, v_dest_uuid, 'recommendation-media', v_hero_obj_path,
      left(regexp_replace(v_filename, '[^a-zA-Z0-9._-]', '_', 'g'), 100),
      'image/webp', LEAST(v_hero_size, 5242880), 'attached',
      jsonb_build_object('en', v_alt_text, 'rawLicence', v_license),
      v_provenance, v_mapped_acq, v_mapped_licence, TRUE, v_attribution,
      NULLIF(v_creator, ''), NULLIF(v_source_url, ''), 'verified', v_caller_id,
      v_cc, v_source_id, 'hero', 0, NULLIF(v_hero_sha, ''),
      v_caller_id, timezone('utc'::text, now())
    );
  END IF;

  -- 6. Register & verify optional gallery assets in recommendation_media_assets
  FOR v_gallery_item IN SELECT value FROM jsonb_array_elements(v_gallery_in) LOOP
    v_gal_idx := v_gal_idx + 1;
    v_gal_ref := pg_catalog.btrim(COALESCE(v_gallery_item ->> 'storageRef', ''));
    IF v_gal_ref !~* ('^recommendation-media/countries/' || v_cc_lower || '/[a-z0-9._-]+/gallery_[0-9]{1,3}_[a-f0-9]{8,64}\.webp$') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_GALLERY_STORAGE_REF', 'index', v_gal_idx);
    END IF;
    v_gal_obj_path := substring(v_gal_ref FROM length('recommendation-media/') + 1);
    v_gal_sha := LOWER(pg_catalog.btrim(COALESCE(v_gallery_item ->> 'sha256', '')));
    v_gal_size := GREATEST(COALESCE((v_gallery_item ->> 'fileSizeBytes')::bigint, 1024), 1);
    v_gal_license := COALESCE(NULLIF(pg_catalog.btrim(v_gallery_item ->> 'licenseType'), ''), v_license);
    v_gal_prov := COALESCE(NULLIF(pg_catalog.btrim(v_gallery_item ->> 'provenanceSource'), ''), v_provenance);
    v_gal_attr := COALESCE(NULLIF(pg_catalog.btrim(v_gallery_item ->> 'attributionText'), ''), v_attribution);

    IF v_gal_sha <> '' AND (v_gal_sha = v_hero_sha OR v_gal_sha = ANY(v_gal_seen_shas)) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'DUPLICATE_GALLERY_IMAGE', 'index', v_gal_idx);
    END IF;
    IF v_gal_sha <> '' THEN
      v_gal_seen_shas := array_append(v_gal_seen_shas, v_gal_sha);
    END IF;

    SELECT id INTO v_gal_asset_id FROM public.recommendation_media_assets WHERE object_path = v_gal_obj_path LIMIT 1;
    IF FOUND THEN
      UPDATE public.recommendation_media_assets
      SET
        country_code = v_cc,
        source_recommendation_key = v_source_id,
        media_role = 'gallery',
        gallery_sort_order = COALESCE((v_gallery_item ->> 'sortOrder')::int, v_gal_idx),
        sha256_hash = NULLIF(v_gal_sha, ''),
        provenance_source = v_gal_prov,
        attribution_text = v_gal_attr,
        verification_status = 'verified',
        status = 'attached',
        creator_approved_by = v_caller_id,
        creator_approved_at = timezone('utc'::text, now()),
        updated_at = timezone('utc'::text, now())
      WHERE id = v_gal_asset_id;
    ELSE
      v_gal_asset_id := gen_random_uuid();
      INSERT INTO public.recommendation_media_assets (
        id, reserved_recommendation_id, destination_id, bucket_name, object_path,
        original_filename_safe, mime_type, file_size_bytes, status, alt_text,
        provenance_source, acquisition_method, licence_type, attribution_required,
        attribution_text, creator_name, source_url, verification_status, created_by,
        country_code, source_recommendation_key, media_role, gallery_sort_order,
        sha256_hash, creator_approved_by, creator_approved_at
      ) VALUES (
        v_gal_asset_id, v_rec.id, v_dest_uuid, 'recommendation-media', v_gal_obj_path,
        left(regexp_replace(COALESCE(v_gallery_item ->> 'sourceFilename', 'gallery.webp'), '[^a-zA-Z0-9._-]', '_', 'g'), 100),
        'image/webp', LEAST(v_gal_size, 5242880), 'attached',
        jsonb_build_object('en', COALESCE(NULLIF(pg_catalog.btrim(v_gallery_item ->> 'altTextEn'), ''), v_source_id || ' gallery')),
        v_gal_prov, v_mapped_acq, v_mapped_licence, TRUE, v_gal_attr,
        NULLIF(pg_catalog.btrim(COALESCE(v_gallery_item ->> 'creatorName', v_creator)), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_gallery_item ->> 'sourceUrl', '')), ''),
        'verified', v_caller_id, v_cc, v_source_id, 'gallery',
        COALESCE((v_gallery_item ->> 'sortOrder')::int, v_gal_idx),
        NULLIF(v_gal_sha, ''), v_caller_id, timezone('utc'::text, now())
      );
    END IF;

    v_clean_gallery := v_clean_gallery || jsonb_build_array(
      jsonb_build_object(
        'assetId', v_gal_asset_id,
        'storageRef', v_gal_ref,
        'sortOrder', COALESCE((v_gallery_item ->> 'sortOrder')::int, v_gal_idx),
        'licenseType', v_gal_license,
        'provenanceSource', v_gal_prov,
        'attributionText', v_gal_attr,
        'creatorName', COALESCE(v_gallery_item ->> 'creatorName', v_creator),
        'acquisitionMethod', COALESCE(v_gallery_item ->> 'acquisitionMethod', v_acquisition),
        'sourceUrl', COALESCE(v_gallery_item ->> 'sourceUrl', ''),
        'altTextEn', COALESCE(v_gallery_item ->> 'altTextEn', ''),
        'sourceFilename', COALESCE(v_gallery_item ->> 'sourceFilename', ''),
        'sha256', v_gal_sha,
        'approvedBy', v_approver,
        'approvedAt', v_now_iso
      )
    );
  END LOOP;

  -- 7. Build Principle 40 mediaApproval metadata linked to recommendation_media_assets.id
  v_new_ma := jsonb_build_object(
    'assetId', v_hero_asset_id,
    'status', 'approved',
    'approvedImageUrl', v_hero_ref,
    'privateStorageRef', v_hero_ref,
    'approvingHuman', v_approver,
    'approverAuthUserId', v_caller_id,
    'creatorOnlyVerified', TRUE,
    'approvalTimestamp', v_now_iso,
    'licenseType', v_license,
    'provenanceSource', v_provenance,
    'attributionText', v_attribution,
    'creatorName', v_creator,
    'acquisitionMethod', v_acquisition,
    'sourceUrl', v_source_url,
    'altTextEn', v_alt_text,
    'sourceFilename', v_filename,
    'sha256', v_hero_sha,
    'rightsVerified', TRUE,
    'locationAccurate', TRUE,
    'locationCountryCode', v_cc
  );

  -- Controlled revision safety: if recommendation is already LIVE/published,
  -- stage approved new hero inside metadata.pendingRevision.mediaApproval without
  -- clobbering the live public CDN image_url until Creator publishes the next release!
  IF COALESCE(v_rec.is_published, FALSE) = TRUE THEN
    v_new_meta := v_existing_meta || jsonb_build_object(
      'pendingRevision', COALESCE(v_existing_meta -> 'pendingRevision', '{}'::jsonb) || jsonb_build_object(
        'imageUrl', v_hero_ref,
        'mediaApproval', v_new_ma,
        'mediaGallery', v_clean_gallery,
        'stagedAt', v_now_iso,
        'stagedBy', v_caller_id
      )
    );

    UPDATE public.recommendations
    SET metadata = v_new_meta, updated_at = timezone('utc'::text, now())
    WHERE id = v_rec.id;
  ELSE
    v_new_meta := v_existing_meta || jsonb_build_object(
      'mediaApproval', v_new_ma,
      'mediaGallery', v_clean_gallery,
      'mediaReviewStatus', 'HUMAN_APPROVED',
      'mediaApprovedBy', v_approver,
      'mediaApprovedAt', v_now_iso,
      'mediaLicense', v_license,
      'mediaSource', v_provenance
    );

    v_eval := public.idemo_evaluate_single_rec_media_internal(
      v_cc,
      COALESCE(v_country.slug, v_cc_lower),
      COALESCE(v_country.name_en, v_cc),
      v_source_id,
      v_hero_ref,
      v_new_meta
    );

    IF COALESCE((v_eval ->> 'compliant')::boolean, FALSE) IS NOT TRUE THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', COALESCE(v_eval ->> 'issue_code', 'MEDIA_NON_COMPLIANT'),
        'message', COALESCE(v_eval ->> 'issue_summary', 'Media failed IDEMO compliance check.')
      );
    END IF;

    UPDATE public.recommendations
    SET
      image_url = v_hero_ref,
      metadata = v_new_meta,
      updated_at = timezone('utc'::text, now())
    WHERE id = v_rec.id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_MEDIA_APPROVED',
    'recommendation',
    v_rec.id,
    'success',
    jsonb_build_object(
      'country_code', v_cc,
      'source_id', v_source_id,
      'hero_asset_id', v_hero_asset_id,
      'hero_storage_ref', v_hero_ref,
      'gallery_count', jsonb_array_length(v_clean_gallery),
      'staged_as_pending_revision', COALESCE(v_rec.is_published, FALSE),
      'replaced_previous', v_already_approved
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_code', v_cc,
    'source_id', v_source_id,
    'hero_asset_id', v_hero_asset_id,
    'hero_storage_ref', v_hero_ref,
    'gallery_count', jsonb_array_length(v_clean_gallery),
    'staged_as_pending_revision', COALESCE(v_rec.is_published, FALSE),
    'approval_timestamp', v_now_iso
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_approve_recommendation_media_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_approve_recommendation_media_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_approve_recommendation_media_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) TO authenticated, service_role;

-- Backward-compatible alias delegating strictly to Creator-only unified RPC
CREATE OR REPLACE FUNCTION public.idemo_apply_recommendation_media_approval_secure(
  p_country_code TEXT,
  p_source_id TEXT,
  p_hero_storage_ref TEXT,
  p_hero_metadata JSONB,
  p_gallery JSONB DEFAULT '[]'::jsonb,
  p_allow_replace_approved BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.idemo_creator_approve_recommendation_media_secure(
    p_country_code,
    p_source_id,
    p_hero_storage_ref,
    p_hero_metadata,
    p_gallery,
    p_allow_replace_approved
  );
$$;

ALTER FUNCTION public.idemo_apply_recommendation_media_approval_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_apply_recommendation_media_approval_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_apply_recommendation_media_approval_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) TO authenticated, service_role;

-- ============================================================================
-- 6. AUTHORITATIVE DESTINATION MANIFESTS + SERVER-SIDE PUBLICATION & ROLLBACK
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.destination_manifests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON UPDATE CASCADE,
  destination_id TEXT NOT NULL,
  destination_name TEXT NOT NULL,
  package_version TEXT NOT NULL,
  content_version TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0',
  min_supported_app_version TEXT NOT NULL DEFAULT '1.0.0',
  status TEXT NOT NULL CHECK (status IN ('staging', 'published', 'superseded', 'rolled_back', 'failed')),
  sha256 TEXT NOT NULL DEFAULT '',
  package_size_bytes BIGINT NOT NULL DEFAULT 0,
  item_count JSONB NOT NULL DEFAULT '{}'::jsonb,
  release_notes TEXT NULL,
  selected_source_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  promoted_media_paths TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  payload_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_by UUID NULL,
  published_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (country_code, package_version)
);

CREATE INDEX IF NOT EXISTS idx_dest_manifests_dest_status
  ON public.destination_manifests (destination_id, status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_dest_manifests_country_status
  ON public.destination_manifests (country_code, status, published_at DESC);

ALTER TABLE public.destination_manifests ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.destination_manifests TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Public read published destination manifests" ON public.destination_manifests;
DROP POLICY IF EXISTS destination_manifests_anon_live ON public.destination_manifests;
DROP POLICY IF EXISTS destination_manifests_auth_read ON public.destination_manifests;

CREATE POLICY destination_manifests_anon_live
  ON public.destination_manifests
  FOR SELECT
  TO anon
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.countries c
      WHERE c.code = destination_manifests.country_code
        AND c.public_launch_status = 'LIVE'
        AND COALESCE(c.is_test_country, FALSE) = FALSE
    )
  );

CREATE POLICY destination_manifests_auth_read
  ON public.destination_manifests
  FOR SELECT
  TO authenticated
  USING (
    (
      status = 'published'
      AND EXISTS (
        SELECT 1 FROM public.countries c
        WHERE c.code = destination_manifests.country_code
          AND c.public_launch_status = 'LIVE'
          AND COALESCE(c.is_test_country, FALSE) = FALSE
      )
    )
    OR public.idemo_user_has_country_access(country_code)
  );

-- Extend authoritative readiness summary with 7-language completion + latest release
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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_country RECORD;
  v_service_areas_count INT := 0;
  v_rec_total INT := 0;
  v_rec_draft INT := 0;
  v_rec_published INT := 0;
  v_rec_pending_revisions INT := 0;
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
  v_trans JSONB := '{}'::jsonb;
  v_media_ready BOOLEAN := FALSE;
  v_trans_ready BOOLEAN := FALSE;
  v_activation_ready BOOLEAN := FALSE;
  v_blocking JSONB := '[]'::jsonb;
  v_latest_release RECORD;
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
    c.code, c.slug, c.name_en, c.name_local, c.currency_code, c.default_locale,
    c.phone_prefix, c.public_launch_status, c.allow_franchise_direct_publish,
    COALESCE(c.is_test_country, FALSE) AS is_test_country,
    COALESCE(c.config, '{}'::jsonb) AS config
  INTO v_country
  FROM public.countries c
  WHERE c.code = v_cc;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', TRUE, 'country_exists', FALSE, 'country_code', v_cc);
  END IF;

  SELECT COUNT(*)::int INTO v_service_areas_count
  FROM public.service_areas sa WHERE UPPER(pg_catalog.btrim(sa.country_code)) = v_cc;

  SELECT
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE COALESCE(r.is_published, FALSE) = FALSE)::int,
    COUNT(*) FILTER (WHERE COALESCE(r.is_published, FALSE) = TRUE)::int,
    COUNT(*) FILTER (WHERE LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true')::int,
    COUNT(*) FILTER (WHERE jsonb_typeof(r.metadata -> 'pendingRevision') = 'object')::int
  INTO v_rec_total, v_rec_draft, v_rec_published, v_mandatory_roots_count, v_rec_pending_revisions
  FROM public.recommendations r
  WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc;

  v_media := public.idemo_evaluate_country_media_standard_internal(v_cc);
  v_trans := public.idemo_evaluate_country_translations_internal(v_cc);
  v_rec_missing_media := COALESCE((v_media ->> 'non_compliant_media_count')::int, v_rec_total);

  SELECT TRUE, COALESCE(ec.recommendation_ids, ARRAY[]::TEXT[])
  INTO v_roots_col_exists, v_roots_col_ids
  FROM public.editorial_collections ec
  WHERE ec.id = 'EC-' || v_cc || '-ROOTS'
    AND UPPER(pg_catalog.btrim(ec.country_code)) = v_cc
  LIMIT 1;

  IF NOT FOUND THEN
    v_roots_col_exists := FALSE;
    v_roots_col_raw_count := 0;
    v_roots_col_valid_count := 0;
    v_roots_col_integrity_valid := FALSE;
  ELSE
    v_roots_col_raw_count := COALESCE(array_length(v_roots_col_ids, 1), 0);
    SELECT COUNT(DISTINCT k)::int INTO v_roots_col_valid_count
    FROM unnest(v_roots_col_ids) AS k
    WHERE EXISTS (
      SELECT 1 FROM public.recommendations r
      WHERE r.source_id = k
        AND UPPER(pg_catalog.btrim(r.country_code)) = v_cc
        AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    );
    v_roots_col_integrity_valid := (
      v_roots_col_exists AND v_mandatory_roots_count = 5 AND v_roots_col_raw_count = 5 AND v_roots_col_valid_count = 5
    );
  END IF;

  v_media_ready := (COALESCE((v_media ->> 'country_activation_media_ready')::boolean, FALSE) AND v_roots_col_integrity_valid);
  v_trans_ready := COALESCE((v_trans ->> 'translations_ready')::boolean, FALSE);

  IF v_country.is_test_country THEN
    v_blocking := v_blocking || jsonb_build_array('Test-country safeguard active: test countries cannot be activated for public visitors.');
  END IF;
  IF v_service_areas_count < 1 THEN
    v_blocking := v_blocking || jsonb_build_array('At least 1 destination region is required.');
  END IF;
  IF v_rec_total < 30 THEN
    v_blocking := v_blocking || jsonb_build_array(format('At least 30 recommendations required for launch (%s/30 saved).', v_rec_total));
  END IF;
  IF NOT v_roots_col_integrity_valid THEN
    v_blocking := v_blocking || jsonb_build_array(format('Exactly 5 mandatory ROOTS in EC-%s-ROOTS required (%s/5 verified).', v_cc, v_roots_col_valid_count));
  END IF;
  IF NOT v_media_ready THEN
    v_blocking := v_blocking || COALESCE(v_media -> 'media_standard_blocking_reasons', '[]'::jsonb);
  END IF;
  IF NOT v_trans_ready THEN
    v_blocking := v_blocking || jsonb_build_array(
      format('All 7 canonical languages (EN, SR, DE, ES, HU, RU, ZH) must be complete (%s/%s recommendations complete).',
        COALESCE((v_trans ->> 'translations_complete_count')::int, 0),
        GREATEST(30, v_rec_total)
      )
    );
  END IF;

  v_activation_ready := (
    NOT v_country.is_test_country
    AND v_service_areas_count >= 1
    AND v_rec_total >= 30
    AND v_roots_col_integrity_valid
    AND v_media_ready
    AND v_trans_ready
  );

  SELECT
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL)::int,
    COUNT(*) FILTER (WHERE sca.is_active = FALSE)::int,
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL AND sca.can_publish_public = TRUE)::int
  INTO v_team_active, v_team_revoked, v_team_pub_enabled
  FROM public.studio_country_access sca
  JOIN auth.users u ON u.id = sca.auth_user_id
  WHERE UPPER(pg_catalog.btrim(sca.country_code)) = v_cc;

  IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
    SELECT COUNT(*)::int INTO v_team_sent
    FROM idemo_internal.studio_country_team_invitations inv
    WHERE UPPER(pg_catalog.btrim(inv.country_code)) = v_cc
      AND inv.status = 'sent'
      AND NOT EXISTS (
        SELECT 1 FROM public.studio_country_access sca2
        JOIN auth.users u2 ON u2.id = sca2.auth_user_id
        WHERE UPPER(pg_catalog.btrim(sca2.country_code)) = v_cc
          AND LOWER(COALESCE(u2.email, '')) = inv.email
      );
  END IF;

  SELECT id, package_version, sha256, published_at, status
  INTO v_latest_release
  FROM public.destination_manifests
  WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
    AND status = 'published'
  ORDER BY published_at DESC NULLS LAST, created_at DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_exists', TRUE,
    'country_code', v_country.code,
    'slug', v_country.slug,
    'name_en', v_country.name_en,
    'name_local', v_country.name_local,
    'currency_code', v_country.currency_code,
    'default_locale', v_country.default_locale,
    'phone_prefix', v_country.phone_prefix,
    'public_launch_status', v_country.public_launch_status,
    'allow_franchise_direct_publish', v_country.allow_franchise_direct_publish,
    'is_test_country', v_country.is_test_country,
    'config', v_country.config,
    'service_areas_count', v_service_areas_count,
    'recommendations_total', v_rec_total,
    'recommendations_draft', v_rec_draft,
    'recommendations_published', v_rec_published,
    'recommendations_pending_revisions', v_rec_pending_revisions,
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
    -- Media standard fields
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
    'media_standard_blocking_reasons', COALESCE(v_media -> 'media_standard_blocking_reasons', '[]'::jsonb),
    -- 7-language completion fields
    'translations_required_count', COALESCE((v_trans ->> 'translations_required_count')::int, 30),
    'translations_complete_count', COALESCE((v_trans ->> 'translations_complete_count')::int, 0),
    'translations_incomplete_count', COALESCE((v_trans ->> 'translations_incomplete_count')::int, 0),
    'per_language_counts', COALESCE(v_trans -> 'per_language_counts', '{}'::jsonb),
    'translations_ready', v_trans_ready,
    'missing_translation_recommendations', COALESCE(v_trans -> 'missing_translation_recommendations', '[]'::jsonb),
    -- Unified activation readiness & latest published release
    'country_activation_ready', v_activation_ready,
    'blocking_reasons', v_blocking,
    'latest_published_release', CASE
      WHEN v_latest_release.id IS NOT NULL THEN jsonb_build_object(
        'id', v_latest_release.id,
        'package_version', v_latest_release.package_version,
        'sha256', v_latest_release.sha256,
        'published_at', v_latest_release.published_at
      )
      ELSE NULL
    END
  );
END;
$$;

ALTER FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) TO authenticated, service_role;

-- ============================================================================
-- 7. SERVER-SIDE COUNTRY ACTIVATION & RECOMMENDATION TRIGGERS
--    Enforces: Test-country safeguard, >= 30 recs, 5/5 ROOTS, 100% Creator-approved
--    distinct hero media, and 100% 7-language completion for future countries.
--    Preserves RS, ME, HR, HU untouched and allows incomplete private drafts.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_enforce_country_activation_media_standard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.code, '')));
  v_new_status TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.public_launch_status, '')));
  v_old_status TEXT := UPPER(pg_catalog.btrim(COALESCE(OLD.public_launch_status, '')));
  v_media JSONB;
  v_trans JSONB;
  v_roots_col_ids TEXT[] := ARRAY[]::TEXT[];
  v_roots_valid_count INT := 0;
  v_roots_integrity_ok BOOLEAN := FALSE;
  v_reasons TEXT := '';
BEGIN
  IF v_new_status <> 'LIVE' OR v_old_status = 'LIVE' THEN
    RETURN NEW;
  END IF;

  -- Preserve existing live countries (RS, ME, HR, HU)
  IF v_cc IN ('RS', 'ME', 'HR', 'HU') THEN
    RETURN NEW;
  END IF;

  -- Permanent production safeguard: test countries can NEVER transition to LIVE
  IF COALESCE(NEW.is_test_country, FALSE) = TRUE THEN
    RAISE EXCEPTION
      USING
        ERRCODE = 'P0001',
        MESSAGE = format('TEST_COUNTRY_LIVE_BLOCKED: Country %s is marked is_test_country=TRUE and cannot be activated LIVE.', v_cc);
  END IF;

  v_media := public.idemo_evaluate_country_media_standard_internal(v_cc);
  v_trans := public.idemo_evaluate_country_translations_internal(v_cc);

  SELECT COALESCE(ec.recommendation_ids, ARRAY[]::TEXT[])
  INTO v_roots_col_ids
  FROM public.editorial_collections ec
  WHERE ec.id = 'EC-' || v_cc || '-ROOTS'
    AND UPPER(pg_catalog.btrim(ec.country_code)) = v_cc
  LIMIT 1;

  IF FOUND AND COALESCE(array_length(v_roots_col_ids, 1), 0) = 5 THEN
    SELECT COUNT(DISTINCT k)::int INTO v_roots_valid_count
    FROM unnest(v_roots_col_ids) AS k
    WHERE EXISTS (
      SELECT 1 FROM public.recommendations r
      WHERE r.source_id = k
        AND UPPER(pg_catalog.btrim(r.country_code)) = v_cc
        AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    );
    v_roots_integrity_ok := (v_roots_valid_count = 5);
  END IF;

  IF COALESCE((v_media ->> 'country_activation_media_ready')::boolean, FALSE) IS NOT TRUE
     OR v_roots_integrity_ok IS NOT TRUE
     OR COALESCE((v_trans ->> 'translations_ready')::boolean, FALSE) IS NOT TRUE
  THEN
    SELECT string_agg(elem, '; ')
    INTO v_reasons
    FROM jsonb_array_elements_text(COALESCE(v_media -> 'media_standard_blocking_reasons', '[]'::jsonb)) AS elem;

    IF v_roots_integrity_ok IS NOT TRUE THEN
      v_reasons := COALESCE(NULLIF(v_reasons, '') || '; ', '') ||
        format('Canonical EC-%s-ROOTS collection must contain all 5 verified mandatory ROOTS', v_cc);
    END IF;
    IF COALESCE((v_trans ->> 'translations_ready')::boolean, FALSE) IS NOT TRUE THEN
      v_reasons := COALESCE(NULLIF(v_reasons, '') || '; ', '') ||
        format('All 7 languages (EN, SR, DE, ES, HU, RU, ZH) required (%s/%s complete)',
          COALESCE((v_trans ->> 'translations_complete_count')::int, 0),
          COALESCE((v_trans ->> 'translations_required_count')::int, 30)
        );
    END IF;

    RAISE EXCEPTION
      USING
        ERRCODE = 'P0001',
        MESSAGE = format(
          'COUNTRY_ACTIVATION_BLOCKED: Country %s cannot be activated (LIVE). Media: %s/%s approved (%s/5 ROOTS); 7-Lang: %s/%s. Blockers: %s',
          v_cc,
          COALESCE((v_media ->> 'approved_distinct_media_count')::int, 0),
          COALESCE((v_media ->> 'required_approved_media_count')::int, 30),
          COALESCE((v_media ->> 'roots_approved_media_count')::int, 0),
          COALESCE((v_trans ->> 'translations_complete_count')::int, 0),
          COALESCE((v_trans ->> 'translations_required_count')::int, 30),
          COALESCE(NULLIF(v_reasons, ''), 'Incomplete launch readiness')
        );
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.idemo_enforce_country_activation_media_standard() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_enforce_country_activation_media_standard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_idemo_enforce_country_activation_media_standard ON public.countries;
CREATE TRIGGER trg_idemo_enforce_country_activation_media_standard
  BEFORE UPDATE OF public_launch_status, is_test_country ON public.countries
  FOR EACH ROW
  EXECUTE FUNCTION public.idemo_enforce_country_activation_media_standard();

-- Individual recommendation publication guard (future countries)
CREATE OR REPLACE FUNCTION public.idemo_enforce_future_country_rec_media_standard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.country_code, '')));
  v_country RECORD;
  v_eval JSONB;
  v_canonical_langs TEXT[] := ARRAY['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];
  v_lang TEXT;
  v_entry JSONB;
  v_title TEXT;
  v_short TEXT;
  v_missing TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF COALESCE(NEW.is_published, FALSE) = FALSE THEN
    RETURN NEW;
  END IF;
  IF v_cc IN ('RS', 'ME', 'HR', 'HU') OR v_cc = '' THEN
    RETURN NEW;
  END IF;

  SELECT c.slug, c.name_en INTO v_country FROM public.countries c WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc LIMIT 1;

  v_eval := public.idemo_evaluate_single_rec_media_internal(
    v_cc, COALESCE(v_country.slug, LOWER(v_cc)), COALESCE(v_country.name_en, v_cc),
    NEW.source_id, NEW.image_url, NEW.metadata
  );

  IF COALESCE((v_eval ->> 'compliant')::boolean, FALSE) IS NOT TRUE THEN
    RAISE EXCEPTION
      USING
        ERRCODE = 'P0001',
        MESSAGE = format(
          'RECOMMENDATION_PUBLICATION_BLOCKED_MEDIA_STANDARD: Recommendation %s (%s) failed [%s]: %s',
          COALESCE(NEW.source_id, '<unknown>'), v_cc,
          COALESCE(v_eval ->> 'issue_code', 'MEDIA_NON_COMPLIANT'),
          COALESCE(v_eval ->> 'issue_summary', 'Creator-approved hero photograph required')
        );
  END IF;

  -- Enforce 7-language completion on individual published recommendations in future countries
  FOREACH v_lang IN ARRAY v_canonical_langs LOOP
    v_entry := COALESCE(NEW.translations -> v_lang, '{}'::jsonb);
    IF v_lang = 'en' THEN
      v_title := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'title'), ''), NULLIF(pg_catalog.btrim(NEW.title_en), ''), '');
      v_short := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'shortDescription'), ''), NULLIF(pg_catalog.btrim(NEW.short_description_en), ''), '');
    ELSIF v_lang = 'sr' THEN
      v_title := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'title'), ''), NULLIF(pg_catalog.btrim(NEW.title_sr), ''), '');
      v_short := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'shortDescription'), ''), NULLIF(pg_catalog.btrim(NEW.short_description_sr), ''), '');
    ELSE
      v_title := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'title'), ''), '');
      v_short := COALESCE(NULLIF(pg_catalog.btrim(v_entry ->> 'shortDescription'), ''), '');
    END IF;
    IF v_title = '' OR v_short = '' THEN
      v_missing := array_append(v_missing, v_lang);
    END IF;
  END LOOP;

  IF COALESCE(array_length(v_missing, 1), 0) > 0 THEN
    RAISE EXCEPTION
      USING
        ERRCODE = 'P0001',
        MESSAGE = format(
          'RECOMMENDATION_PUBLICATION_BLOCKED_TRANSLATIONS: Recommendation %s (%s) missing required languages: %s',
          COALESCE(NEW.source_id, '<unknown>'), v_cc, array_to_string(v_missing, ', ')
        );
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.idemo_enforce_future_country_rec_media_standard() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_enforce_future_country_rec_media_standard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_idemo_enforce_future_country_rec_media_standard ON public.recommendations;
CREATE TRIGGER trg_idemo_enforce_future_country_rec_media_standard
  BEFORE INSERT OR UPDATE OF is_published, image_url, metadata, translations ON public.recommendations
  FOR EACH ROW
  EXECUTE FUNCTION public.idemo_enforce_future_country_rec_media_standard();

-- ============================================================================
-- 8. AUTHORITATIVE CREATOR-ONLY RELEASE PREPARE, COMMIT, FAILURE CLEANUP & ROLLBACK
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_prepare_country_release_secure(
  p_country_code TEXT,
  p_package_version TEXT,
  p_release_notes TEXT DEFAULT NULL,
  p_selected_source_ids TEXT[] DEFAULT NULL,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := COALESCE(auth.uid(), CASE WHEN current_user IN ('service_role', 'postgres') THEN p_actor_id ELSE NULL END);
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_ver TEXT := pg_catalog.btrim(COALESCE(p_package_version, ''));
  v_country RECORD;
  v_media JSONB;
  v_trans JSONB;
  v_roots_valid INT := 0;
  v_selected TEXT[];
  v_media_to_promote JSONB := '[]'::jsonb;
  v_rec RECORD;
  v_priv_ref TEXT;
  v_gal_item JSONB;
  v_release_id UUID;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY', 'message', 'Only the Creator may prepare or publish country releases.');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF v_ver !~ '^[0-9]+\.[0-9]+\.[0-9]+$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_SEMVER', 'message', 'Release version must use semantic format X.Y.Z.');
  END IF;

  SELECT * INTO v_country FROM public.countries WHERE code = v_cc LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;
  IF COALESCE(v_country.is_test_country, FALSE) = TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'TEST_COUNTRY_LIVE_BLOCKED', 'message', 'Test countries are permanently blocked from public release.');
  END IF;

  -- Check version not already published
  IF EXISTS (
    SELECT 1 FROM public.destination_manifests
    WHERE country_code = v_cc AND package_version = v_ver AND status = 'published'
  ) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VERSION_ALREADY_PUBLISHED', 'message', format('Version %s is already published for %s.', v_ver, v_cc));
  END IF;

  -- Select target recommendation keys (all country recs by default, or Creator-selected subset >= 30)
  IF p_selected_source_ids IS NOT NULL AND COALESCE(array_length(p_selected_source_ids, 1), 0) > 0 THEN
    SELECT array_agg(r.source_id ORDER BY r.source_id)
    INTO v_selected
    FROM public.recommendations r
    WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
      AND r.source_id = ANY(p_selected_source_ids);
  ELSE
    SELECT array_agg(r.source_id ORDER BY r.source_id)
    INTO v_selected
    FROM public.recommendations r
    WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc;
  END IF;

  IF COALESCE(array_length(v_selected, 1), 0) < 30 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MINIMUM_30_RECOMMENDATIONS_REQUIRED', 'selected_count', COALESCE(array_length(v_selected, 1), 0));
  END IF;

  -- Verify 5 mandatory ROOTS present inside selected set
  SELECT COUNT(*)::int INTO v_roots_valid
  FROM public.recommendations r
  WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
    AND r.source_id = ANY(v_selected)
    AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true';
  IF v_roots_valid <> 5 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'EXACTLY_5_MANDATORY_ROOTS_REQUIRED', 'roots_count', v_roots_valid);
  END IF;

  IF v_cc NOT IN ('RS', 'ME', 'HR', 'HU') THEN
    v_media := public.idemo_evaluate_country_media_standard_internal(v_cc);
    IF COALESCE((v_media ->> 'country_activation_media_ready')::boolean, FALSE) IS NOT TRUE THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'MEDIA_STANDARD_NOT_MET',
        'blocking_reasons', COALESCE(v_media -> 'media_standard_blocking_reasons', '[]'::jsonb),
        'missing_media_recommendations', COALESCE(v_media -> 'missing_media_recommendations', '[]'::jsonb)
      );
    END IF;

    v_trans := public.idemo_evaluate_country_translations_internal(v_cc);
    IF COALESCE((v_trans ->> 'translations_ready')::boolean, FALSE) IS NOT TRUE THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'SEVEN_LANGUAGES_INCOMPLETE',
        'missing_translation_recommendations', COALESCE(v_trans -> 'missing_translation_recommendations', '[]'::jsonb)
      );
    END IF;
  END IF;

  -- Build deterministic list of Creator-approved private media objects requiring CDN promotion
  FOR v_rec IN
    SELECT r.source_id, r.image_url, COALESCE(r.metadata, '{}'::jsonb) AS metadata
    FROM public.recommendations r
    WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
      AND r.source_id = ANY(v_selected)
    ORDER BY r.source_id ASC
  LOOP
    -- Prefer pendingRevision hero if staged by Creator, else current image_url
    v_priv_ref := COALESCE(
      NULLIF(pg_catalog.btrim(v_rec.metadata -> 'pendingRevision' ->> 'imageUrl'), ''),
      NULLIF(pg_catalog.btrim(v_rec.image_url), ''),
      ''
    );

    IF v_priv_ref LIKE 'recommendation-media/%' THEN
      v_media_to_promote := v_media_to_promote || jsonb_build_array(
        jsonb_build_object(
          'source_id', v_rec.source_id,
          'role', 'hero',
          'private_object_path', substring(v_priv_ref FROM length('recommendation-media/') + 1),
          'target_public_path', format('countries/%s/releases/%s/%s_hero.webp', LOWER(v_country.slug), v_ver, LOWER(regexp_replace(v_rec.source_id, '[^a-zA-Z0-9._-]+', '-', 'g')))
        )
      );
    END IF;

    IF jsonb_typeof(COALESCE(v_rec.metadata -> 'pendingRevision' -> 'mediaGallery', v_rec.metadata -> 'mediaGallery')) = 'array' THEN
      FOR v_gal_item IN SELECT value FROM jsonb_array_elements(COALESCE(v_rec.metadata -> 'pendingRevision' -> 'mediaGallery', v_rec.metadata -> 'mediaGallery')) LOOP
        IF COALESCE(v_gal_item ->> 'storageRef', '') LIKE 'recommendation-media/%' THEN
          v_media_to_promote := v_media_to_promote || jsonb_build_array(
            jsonb_build_object(
              'source_id', v_rec.source_id,
              'role', 'gallery',
              'sort_order', COALESCE((v_gal_item ->> 'sortOrder')::int, 1),
              'private_object_path', substring((v_gal_item ->> 'storageRef') FROM length('recommendation-media/') + 1),
              'target_public_path', format('countries/%s/releases/%s/%s_gallery_%s.webp', LOWER(v_country.slug), v_ver, LOWER(regexp_replace(v_rec.source_id, '[^a-zA-Z0-9._-]+', '-', 'g')), COALESCE((v_gal_item ->> 'sortOrder')::int, 1))
            )
          );
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  -- Idempotent staging upsert (safe retry if previous attempt failed)
  INSERT INTO public.destination_manifests (
    country_code, destination_id, destination_name, package_version, content_version,
    schema_version, status, release_notes, selected_source_ids, published_by
  ) VALUES (
    v_cc, v_country.slug, v_country.name_en, v_ver, v_ver,
    '1.0', 'staging', NULLIF(pg_catalog.btrim(COALESCE(p_release_notes, '')), ''), v_selected, v_caller_id
  )
  ON CONFLICT (country_code, package_version) DO UPDATE
    SET
      status = 'staging',
      release_notes = EXCLUDED.release_notes,
      selected_source_ids = EXCLUDED.selected_source_ids,
      published_by = v_caller_id,
      updated_at = timezone('utc'::text, now())
    WHERE public.destination_manifests.status IN ('staging', 'failed')
  RETURNING id INTO v_release_id;

  RETURN jsonb_build_object(
    'success', TRUE,
    'release_id', v_release_id,
    'country_code', v_cc,
    'destination_id', v_country.slug,
    'package_version', v_ver,
    'selected_count', COALESCE(array_length(v_selected, 1), 0),
    'media_to_promote', v_media_to_promote
  );
END;
$$;

ALTER FUNCTION public.idemo_prepare_country_release_secure(TEXT, TEXT, TEXT, TEXT[], UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_prepare_country_release_secure(TEXT, TEXT, TEXT, TEXT[], UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_prepare_country_release_secure(TEXT, TEXT, TEXT, TEXT[], UUID) TO authenticated, service_role;

-- Mark failed staging release cleanly
CREATE OR REPLACE FUNCTION public.idemo_mark_country_release_failed_secure(
  p_release_id UUID,
  p_error_reason TEXT,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := COALESCE(auth.uid(), CASE WHEN current_user IN ('service_role', 'postgres') THEN p_actor_id ELSE NULL END);
  v_rel RECORD;
BEGIN
  IF v_caller_id IS NULL OR NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY');
  END IF;

  UPDATE public.destination_manifests
  SET status = 'failed', updated_at = timezone('utc'::text, now())
  WHERE id = p_release_id AND status = 'staging'
  RETURNING * INTO v_rel;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'STAGING_RELEASE_NOT_FOUND');
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, 'creator', 'COUNTRY_RELEASE_FAILED_CLEANED', 'destination_manifest', v_rel.id, 'failure',
    jsonb_build_object('country_code', v_rel.country_code, 'package_version', v_rel.package_version, 'reason', left(COALESCE(p_error_reason, ''), 300))
  );

  RETURN jsonb_build_object('success', TRUE, 'release_id', v_rel.id, 'status', 'failed');
END;
$$;

ALTER FUNCTION public.idemo_mark_country_release_failed_secure(UUID, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_mark_country_release_failed_secure(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_mark_country_release_failed_secure(UUID, TEXT, UUID) TO authenticated, service_role;

-- Atomic Commit of Creator-Validated Release (Promoted Public URLs + Live Activation + Snapshot)
CREATE OR REPLACE FUNCTION public.idemo_commit_country_release_secure(
  p_country_code TEXT,
  p_release_id UUID,
  p_promoted_media_map JSONB DEFAULT '{}'::jsonb,
  p_promoted_paths TEXT[] DEFAULT ARRAY[]::TEXT[],
  p_sha256 TEXT DEFAULT '',
  p_activate_country BOOLEAN DEFAULT TRUE,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := COALESCE(auth.uid(), CASE WHEN current_user IN ('service_role', 'postgres') THEN p_actor_id ELSE NULL END);
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_rel RECORD;
  v_country RECORD;
  v_rec RECORD;
  v_promoted_entry JSONB;
  v_new_hero_url TEXT;
  v_new_meta JSONB;
  v_pending JSONB;
  v_gal_arr JSONB;
  v_gal_item JSONB;
  v_new_gal JSONB;
  v_gal_public_url TEXT;
  v_snap_recs JSONB := '[]'::jsonb;
  v_snap_cols JSONB := '[]'::jsonb;
  v_payload_snapshot JSONB;
  v_computed_sha TEXT;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY');
  END IF;

  SELECT * INTO v_rel
  FROM public.destination_manifests
  WHERE id = p_release_id AND UPPER(pg_catalog.btrim(country_code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND OR v_rel.status <> 'staging' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'STAGING_RELEASE_NOT_FOUND');
  END IF;

  SELECT * INTO v_country FROM public.countries WHERE code = v_cc FOR UPDATE;
  IF COALESCE(v_country.is_test_country, FALSE) = TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'TEST_COUNTRY_LIVE_BLOCKED');
  END IF;

  -- Publish ONLY the selected validated recommendations and apply promoted public CDN URLs
  FOR v_rec IN
    SELECT * FROM public.recommendations r
    WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
      AND r.source_id = ANY(v_rel.selected_source_ids)
    ORDER BY r.source_id ASC
    FOR UPDATE
  LOOP
    v_new_meta := COALESCE(v_rec.metadata, '{}'::jsonb);
    v_pending := CASE WHEN jsonb_typeof(v_new_meta -> 'pendingRevision') = 'object' THEN v_new_meta -> 'pendingRevision' ELSE NULL END;

    -- Apply approved pendingRevision metadata if present
    IF v_pending IS NOT NULL THEN
      IF jsonb_typeof(v_pending -> 'mediaApproval') = 'object' THEN
        v_new_meta := v_new_meta || jsonb_build_object('mediaApproval', v_pending -> 'mediaApproval');
      END IF;
      IF jsonb_typeof(v_pending -> 'mediaGallery') = 'array' THEN
        v_new_meta := v_new_meta || jsonb_build_object('mediaGallery', v_pending -> 'mediaGallery');
      END IF;
      v_new_meta := v_new_meta - 'pendingRevision';
    END IF;

    v_promoted_entry := COALESCE(p_promoted_media_map -> v_rec.source_id, '{}'::jsonb);
    v_new_hero_url := COALESCE(
      NULLIF(pg_catalog.btrim(v_promoted_entry ->> 'heroPublicUrl'), ''),
      NULLIF(pg_catalog.btrim(v_rec.image_url), ''),
      ''
    );

    -- Enforce public CDN URL for any promoted hero asset
    IF v_new_hero_url LIKE 'recommendation-media/%' THEN
      RAISE EXCEPTION 'UNPROMOTED_PRIVATE_MEDIA: Recommendation % still references private recommendation-media storage.', v_rec.source_id;
    END IF;

    -- Update mediaApproval.approvedImageUrl to promoted public CDN URL
    IF jsonb_typeof(v_new_meta -> 'mediaApproval') = 'object' AND v_new_hero_url <> '' THEN
      v_new_meta := jsonb_set(v_new_meta, '{mediaApproval,approvedImageUrl}', to_jsonb(v_new_hero_url));
      v_new_meta := jsonb_set(v_new_meta, '{mediaApproval,publicCdnUrl}', to_jsonb(v_new_hero_url));
    END IF;

    -- Update gallery public CDN URLs if promoted
    IF jsonb_typeof(v_new_meta -> 'mediaGallery') = 'array' AND jsonb_typeof(v_promoted_entry -> 'galleryPublicUrls') = 'object' THEN
      v_new_gal := '[]'::jsonb;
      FOR v_gal_item IN SELECT value FROM jsonb_array_elements(v_new_meta -> 'mediaGallery') LOOP
        v_gal_public_url := COALESCE(
          NULLIF(pg_catalog.btrim((v_promoted_entry -> 'galleryPublicUrls') ->> COALESCE(v_gal_item ->> 'sortOrder', '1')), ''),
          v_gal_item ->> 'publicCdnUrl',
          v_gal_item ->> 'storageRef'
        );
        v_new_gal := v_new_gal || jsonb_build_array(v_gal_item || jsonb_build_object('publicCdnUrl', v_gal_public_url));
      END LOOP;
      v_new_meta := jsonb_set(v_new_meta, '{mediaGallery}', v_new_gal);
    END IF;

    -- Update recommendation_media_assets ledger with public CDN URL
    IF NULLIF(pg_catalog.btrim(v_promoted_entry ->> 'heroPublicUrl'), '') IS NOT NULL THEN
      UPDATE public.recommendation_media_assets
      SET
        public_cdn_url = v_promoted_entry ->> 'heroPublicUrl',
        public_cdn_object_path = NULLIF(pg_catalog.btrim(v_promoted_entry ->> 'heroPublicPath'), ''),
        updated_at = v_now
      WHERE UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) = v_cc
        AND source_recommendation_key = v_rec.source_id
        AND media_role = 'hero'
        AND status = 'attached';
    END IF;

    -- Apply optional pendingRevision text/translation fields if present
    UPDATE public.recommendations
    SET
      title_en = COALESCE(NULLIF(pg_catalog.btrim(v_pending ->> 'title_en'), ''), title_en),
      short_description_en = COALESCE(NULLIF(pg_catalog.btrim(v_pending ->> 'short_description_en'), ''), short_description_en),
      long_description_en = COALESCE(NULLIF(pg_catalog.btrim(v_pending ->> 'long_description_en'), ''), long_description_en),
      translations = CASE
        WHEN v_pending IS NOT NULL AND jsonb_typeof(v_pending -> 'translations') = 'object'
        THEN COALESCE(translations, '{}'::jsonb) || (v_pending -> 'translations')
        ELSE translations
      END,
      image_url = v_new_hero_url,
      metadata = v_new_meta,
      is_published = TRUE,
      updated_at = v_now
    WHERE id = v_rec.id;

    v_snap_recs := v_snap_recs || jsonb_build_array(
      jsonb_build_object(
        'source_id', v_rec.source_id,
        'title_en', COALESCE(NULLIF(pg_catalog.btrim(v_pending ->> 'title_en'), ''), v_rec.title_en),
        'short_description_en', COALESCE(NULLIF(pg_catalog.btrim(v_pending ->> 'short_description_en'), ''), v_rec.short_description_en),
        'long_description_en', COALESCE(NULLIF(pg_catalog.btrim(v_pending ->> 'long_description_en'), ''), v_rec.long_description_en),
        'image_url', v_new_hero_url,
        'translations', CASE
          WHEN v_pending IS NOT NULL AND jsonb_typeof(v_pending -> 'translations') = 'object'
          THEN COALESCE(v_rec.translations, '{}'::jsonb) || (v_pending -> 'translations')
          ELSE COALESCE(v_rec.translations, '{}'::jsonb)
        END,
        'metadata', v_new_meta
      )
    );
  END LOOP;

  -- Publish canonical EC-{CC}-ROOTS collection
  UPDATE public.editorial_collections
  SET is_published = TRUE, updated_at = v_now
  WHERE id = 'EC-' || v_cc || '-ROOTS'
    AND UPPER(pg_catalog.btrim(country_code)) = v_cc;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', ec.id, 'recommendation_ids', ec.recommendation_ids, 'translations', ec.translations
  )), '[]'::jsonb)
  INTO v_snap_cols
  FROM public.editorial_collections ec
  WHERE UPPER(pg_catalog.btrim(ec.country_code)) = v_cc
    AND ec.is_published = TRUE;

  -- Activate country to LIVE (enforces trigger checks automatically!)
  IF COALESCE(p_activate_country, TRUE) = TRUE AND v_country.public_launch_status <> 'LIVE' THEN
    UPDATE public.countries
    SET public_launch_status = 'LIVE', updated_at = v_now
    WHERE code = v_cc;
  END IF;

  v_payload_snapshot := jsonb_build_object(
    'country_code', v_cc,
    'package_version', v_rel.package_version,
    'recommendations', v_snap_recs,
    'collections', v_snap_cols
  );

  v_computed_sha := COALESCE(NULLIF(pg_catalog.btrim(p_sha256), ''), md5(v_payload_snapshot::text));

  -- Supersede previous published release(s) for this country
  UPDATE public.destination_manifests
  SET status = 'superseded', updated_at = v_now
  WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
    AND status = 'published'
    AND id <> v_rel.id;

  -- Mark target release published
  UPDATE public.destination_manifests
  SET
    status = 'published',
    sha256 = v_computed_sha,
    package_size_bytes = octet_length(v_payload_snapshot::text),
    item_count = jsonb_build_object(
      'recommendations', jsonb_array_length(v_snap_recs),
      'collections', jsonb_array_length(v_snap_cols),
      'partners', 0
    ),
    promoted_media_paths = COALESCE(p_promoted_paths, ARRAY[]::TEXT[]),
    payload_snapshot = v_payload_snapshot,
    published_by = v_caller_id,
    published_at = v_now,
    updated_at = v_now
  WHERE id = v_rel.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, 'creator', 'COUNTRY_RELEASE_PUBLISHED', 'destination_manifest', v_rel.id, 'success',
    jsonb_build_object(
      'country_code', v_cc,
      'package_version', v_rel.package_version,
      'recommendations_published', jsonb_array_length(v_snap_recs),
      'activated_live', COALESCE(p_activate_country, TRUE),
      'sha256', v_computed_sha
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'release_id', v_rel.id,
    'country_code', v_cc,
    'package_version', v_rel.package_version,
    'sha256', v_computed_sha,
    'recommendations_published', jsonb_array_length(v_snap_recs),
    'public_launch_status', CASE WHEN COALESCE(p_activate_country, TRUE) THEN 'LIVE' ELSE v_country.public_launch_status END,
    'published_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_commit_country_release_secure(TEXT, UUID, JSONB, TEXT[], TEXT, BOOLEAN, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_commit_country_release_secure(TEXT, UUID, JSONB, TEXT[], TEXT, BOOLEAN, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_commit_country_release_secure(TEXT, UUID, JSONB, TEXT[], TEXT, BOOLEAN, UUID) TO authenticated, service_role;

-- Atomic Rollback to Previous Published Release Snapshot (Creator-Only)
CREATE OR REPLACE FUNCTION public.idemo_rollback_country_release_secure(
  p_country_code TEXT,
  p_target_release_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT NULL,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := COALESCE(auth.uid(), CASE WHEN current_user IN ('service_role', 'postgres') THEN p_actor_id ELSE NULL END);
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_current RECORD;
  v_target RECORD;
  v_snap_item JSONB;
  v_target_source_ids TEXT[] := ARRAY[]::TEXT[];
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF v_caller_id IS NULL OR NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY');
  END IF;

  SELECT * INTO v_current
  FROM public.destination_manifests
  WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc AND status = 'published'
  ORDER BY published_at DESC NULLS LAST
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NO_ACTIVE_RELEASE_FOUND');
  END IF;

  IF p_target_release_id IS NOT NULL THEN
    SELECT * INTO v_target
    FROM public.destination_manifests
    WHERE id = p_target_release_id
      AND UPPER(pg_catalog.btrim(country_code)) = v_cc
      AND status = 'superseded'
    FOR UPDATE;
  ELSE
    SELECT * INTO v_target
    FROM public.destination_manifests
    WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
      AND status = 'superseded'
      AND id <> v_current.id
    ORDER BY published_at DESC NULLS LAST
    LIMIT 1
    FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NO_PREVIOUS_RELEASE_FOR_ROLLBACK');
  END IF;

  -- Restore exact recommendation snapshot from target release
  FOR v_snap_item IN SELECT value FROM jsonb_array_elements(COALESCE(v_target.payload_snapshot -> 'recommendations', '[]'::jsonb)) LOOP
    v_target_source_ids := array_append(v_target_source_ids, v_snap_item ->> 'source_id');
    UPDATE public.recommendations
    SET
      title_en = COALESCE(v_snap_item ->> 'title_en', title_en),
      short_description_en = COALESCE(v_snap_item ->> 'short_description_en', short_description_en),
      long_description_en = COALESCE(v_snap_item ->> 'long_description_en', long_description_en),
      image_url = COALESCE(v_snap_item ->> 'image_url', image_url),
      translations = COALESCE(v_snap_item -> 'translations', translations),
      metadata = COALESCE(v_snap_item -> 'metadata', metadata),
      is_published = TRUE,
      updated_at = v_now
    WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
      AND source_id = v_snap_item ->> 'source_id';
  END LOOP;

  -- Unpublish any newer recommendations that were NOT part of the rolled-back target release
  UPDATE public.recommendations
  SET is_published = FALSE, updated_at = v_now
  WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
    AND is_published = TRUE
    AND NOT (source_id = ANY(v_target_source_ids));

  UPDATE public.destination_manifests SET status = 'rolled_back', updated_at = v_now WHERE id = v_current.id;
  UPDATE public.destination_manifests SET status = 'published', published_at = v_now, updated_at = v_now WHERE id = v_target.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, 'creator', 'COUNTRY_RELEASE_ROLLED_BACK', 'destination_manifest', v_target.id, 'success',
    jsonb_build_object(
      'country_code', v_cc,
      'from_version', v_current.package_version,
      'restored_version', v_target.package_version,
      'restored_count', COALESCE(array_length(v_target_source_ids, 1), 0),
      'reason', left(COALESCE(p_reason, 'Creator rollback'), 300)
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_code', v_cc,
    'rolled_back_version', v_current.package_version,
    'restored_release_id', v_target.id,
    'restored_version', v_target.package_version,
    'restored_recommendations_count', COALESCE(array_length(v_target_source_ids, 1), 0)
  );
END;
$$;

ALTER FUNCTION public.idemo_rollback_country_release_secure(TEXT, UUID, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_rollback_country_release_secure(TEXT, UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_rollback_country_release_secure(TEXT, UUID, TEXT, UUID) TO authenticated, service_role;

-- List server-authoritative releases for StudioPublications
CREATE OR REPLACE FUNCTION public.idemo_list_country_releases_secure(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_rows JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT public.idemo_user_has_country_access(v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', m.id,
      'country_code', m.country_code,
      'destination_id', m.destination_id,
      'destination_name', m.destination_name,
      'package_version', m.package_version,
      'content_version', m.content_version,
      'status', m.status,
      'sha256', m.sha256,
      'package_size_bytes', m.package_size_bytes,
      'item_count', m.item_count,
      'release_notes', m.release_notes,
      'published_at', m.published_at,
      'created_at', m.created_at
    )
    ORDER BY m.created_at DESC
  ), '[]'::jsonb)
  INTO v_rows
  FROM public.destination_manifests m
  WHERE UPPER(pg_catalog.btrim(m.country_code)) = v_cc;

  RETURN jsonb_build_object('success', TRUE, 'country_code', v_cc, 'releases', v_rows);
END;
$$;

ALTER FUNCTION public.idemo_list_country_releases_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_list_country_releases_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_list_country_releases_secure(TEXT) TO authenticated, service_role;

-- Controlled Revision Staging RPC for Already-Published Recommendations
-- Allows editing published places without modifying the live visitor-visible columns
-- until Creator approves & publishes the next release version.
CREATE OR REPLACE FUNCTION public.idemo_stage_published_recommendation_revision_secure(
  p_country_code TEXT,
  p_source_id TEXT,
  p_revision_patch JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_source_id TEXT := pg_catalog.btrim(COALESCE(p_source_id, ''));
  v_patch JSONB := CASE WHEN jsonb_typeof(p_revision_patch) = 'object' THEN p_revision_patch ELSE '{}'::jsonb END;
  v_rec RECORD;
  v_now_iso TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_new_meta JSONB;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT public.idemo_user_has_country_access(v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  SELECT * INTO v_rec FROM public.recommendations
  WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc AND source_id = v_source_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'RECOMMENDATION_NOT_FOUND');
  END IF;

  -- Strip protected image_url/is_published overrides from general editorial patches
  v_patch := v_patch - 'is_published' - 'image_url' - 'mediaApproval';
  v_new_meta := COALESCE(v_rec.metadata, '{}'::jsonb) || jsonb_build_object(
    'pendingRevision',
    COALESCE(v_rec.metadata -> 'pendingRevision', '{}'::jsonb) || v_patch || jsonb_build_object(
      'stagedAt', v_now_iso,
      'stagedBy', v_caller_id
    )
  );

  UPDATE public.recommendations
  SET metadata = v_new_meta, updated_at = timezone('utc'::text, now())
  WHERE id = v_rec.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    CASE WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator' WHEN idemo_internal.user_is_super_admin(v_caller_id) THEN 'super_admin' ELSE 'studio_member' END,
    'PUBLISHED_RECOMMENDATION_REVISION_STAGED',
    'recommendation',
    v_rec.id,
    'success',
    jsonb_build_object('country_code', v_cc, 'source_id', v_source_id)
  );

  RETURN jsonb_build_object('success', TRUE, 'source_id', v_source_id, 'staged_at', v_now_iso);
END;
$$;

ALTER FUNCTION public.idemo_stage_published_recommendation_revision_secure(TEXT, TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_stage_published_recommendation_revision_secure(TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_stage_published_recommendation_revision_secure(TEXT, TEXT, JSONB) TO authenticated, service_role;

-- ============================================================================
-- 9. MULTI-COUNTRY PENDING TEAM INVITATION DISCOVERY RPC
--    Allows Studio login to discover the authenticated user's own confirmed
--    pending invitations and call existing
--    idemo_activate_country_team_invitation_secure(p_country_code).
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_list_my_pending_team_invitations_secure()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_u RECORD;
  v_pending JSONB := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'pending_country_codes', '[]'::jsonb);
  END IF;

  SELECT u.id, LOWER(COALESCE(u.email, '')) AS email, u.email_confirmed_at, u.banned_until, u.deleted_at
  INTO v_u
  FROM auth.users u
  WHERE u.id = v_caller_id;

  IF NOT FOUND OR v_u.email = '' OR v_u.email_confirmed_at IS NULL OR v_u.banned_until IS NOT NULL OR v_u.deleted_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', TRUE, 'email_confirmed', FALSE, 'pending_country_codes', '[]'::jsonb);
  END IF;

  IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
    SELECT COALESCE(jsonb_agg(DISTINCT UPPER(pg_catalog.btrim(inv.country_code))), '[]'::jsonb)
    INTO v_pending
    FROM idemo_internal.studio_country_team_invitations inv
    WHERE LOWER(inv.email) = v_u.email
      AND inv.status = 'sent';
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'email_confirmed', TRUE,
    'pending_country_codes', v_pending
  );
END;
$$;

ALTER FUNCTION public.idemo_list_my_pending_team_invitations_secure() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_list_my_pending_team_invitations_secure() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_list_my_pending_team_invitations_secure() TO authenticated, service_role;

-- ============================================================================
-- 9B. CREATOR CONTINUITY & CONTROLLED SUCCESSION (Proposed Principle 42)
--     - Explicit one-time initial Creator identity binding (DBA/SQL Editor only;
--       never guesses or infers Creator from Super Admin)
--     - Creator-only nomination, replacement & revocation of ONE optional
--       dormant Designated Successor (requires independent verified account + MFA;
--       grants ZERO operational authority)
--     - Voluntary Creator transfer (Creator-only + explicit confirmation phrase
--       + fresh AAL2 MFA verification + atomic transfer + permanent audit trail)
--     - Emergency Custodian Succession (privileged DBA/service_role recovery only;
--       never self-activatable by successor or Super Admin; never triggered by
--       inactivity alone; requires documented case ref + 2 independent custodians
--       + verification evidence + matching nominated dormant successor)
-- ============================================================================

-- 9B.1 Explicit One-Time Creator Identity Selection (DBA / SQL Editor / service_role ONLY)
CREATE OR REPLACE FUNCTION idemo_internal.bootstrap_initial_creator_authority(
  p_creator_user_id UUID,
  p_confirmation_note TEXT DEFAULT 'Explicit post-deployment Creator identity selection'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_existing RECORD;
  v_user RECORD;
  v_new_id UUID;
BEGIN
  IF p_creator_user_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CREATOR_USER_ID_REQUIRED');
  END IF;

  SELECT * INTO v_existing
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE'
  FOR UPDATE;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CREATOR_ALREADY_ASSIGNED',
      'message', 'An active Creator identity is already registered. Use voluntary transfer or documented emergency succession.'
    );
  END IF;

  SELECT id, LOWER(COALESCE(email, '')) AS email, email_confirmed_at, banned_until, deleted_at
  INTO v_user
  FROM auth.users
  WHERE id = p_creator_user_id;

  IF NOT FOUND OR v_user.banned_until IS NOT NULL OR v_user.deleted_at IS NOT NULL OR v_user.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CREATOR_ACCOUNT_NOT_VERIFIED',
      'message', 'Target Creator account must exist, be active, and have a verified email address.'
    );
  END IF;

  INSERT INTO public.creator_authority_registry (
    creator_user_id,
    status,
    authority_source,
    granted_at,
    granted_by_user_id,
    evidence_reference
  ) VALUES (
    v_user.id,
    'ACTIVE',
    'INITIAL_BOOTSTRAP',
    v_now,
    v_user.id,
    left(COALESCE(NULLIF(pg_catalog.btrim(p_confirmation_note), ''), 'Initial explicit Creator identity selection'), 300)
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_user.id,
    'creator',
    'CREATOR_AUTHORITY_INITIALIZED',
    'creator_authority_registry',
    v_new_id,
    'success',
    jsonb_build_object(
      'creator_user_id', v_user.id,
      'creator_email', v_user.email,
      'creator_mfa_verified', idemo_internal.user_has_verified_mfa(v_user.id),
      'authority_source', 'INITIAL_BOOTSTRAP',
      'note', left(COALESCE(p_confirmation_note, ''), 300)
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'registry_id', v_new_id,
    'creator_user_id', v_user.id,
    'creator_email', v_user.email,
    'creator_mfa_verified', idemo_internal.user_has_verified_mfa(v_user.id),
    'granted_at', v_now
  );
END;
$$;

ALTER FUNCTION idemo_internal.bootstrap_initial_creator_authority(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.bootstrap_initial_creator_authority(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.bootstrap_initial_creator_authority(UUID, TEXT) TO service_role;

-- 9B.2 Read-Only Continuity Status RPC (Integrated into existing Studio Team & Access)
CREATE OR REPLACE FUNCTION public.idemo_get_creator_continuity_status_secure()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_is_creator BOOLEAN := FALSE;
  v_is_super BOOLEAN := FALSE;
  v_is_successor BOOLEAN := FALSE;
  v_active_creator RECORD;
  v_dormant RECORD;
  v_history JSONB := '[]'::jsonb;
  v_caller_has_mfa BOOLEAN := FALSE;
  v_caller_fresh_mfa BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  v_is_creator := idemo_internal.user_is_creator(v_caller_id);
  v_is_super := idemo_internal.user_is_super_admin(v_caller_id);
  v_is_successor := idemo_internal.user_is_designated_successor(v_caller_id);

  IF NOT v_is_creator AND NOT v_is_super AND NOT v_is_successor THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  v_caller_has_mfa := idemo_internal.user_has_verified_mfa(v_caller_id);
  v_caller_fresh_mfa := idemo_internal.caller_has_fresh_aal2_mfa(600);

  SELECT car.id, car.creator_user_id, car.authority_source, car.granted_at, LOWER(COALESCE(u.email, '')) AS email
  INTO v_active_creator
  FROM public.creator_authority_registry car
  JOIN auth.users u ON u.id = car.creator_user_id
  WHERE car.status = 'ACTIVE'
  LIMIT 1;

  SELECT cds.id, cds.successor_user_id, cds.nominated_at, cds.nomination_note, LOWER(COALESCE(u.email, '')) AS email,
         (u.email_confirmed_at IS NOT NULL AND u.banned_until IS NULL AND u.deleted_at IS NULL) AS account_verified
  INTO v_dormant
  FROM public.creator_designated_successor cds
  JOIN auth.users u ON u.id = cds.successor_user_id
  WHERE cds.status = 'DORMANT'
  LIMIT 1;

  IF v_is_creator OR v_is_super THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'action', al.action,
          'result', al.result,
          'created_at', al.created_at,
          'summary', COALESCE(al.safe_metadata, '{}'::jsonb)
        )
        ORDER BY al.created_at DESC
      ),
      '[]'::jsonb
    ) INTO v_history
    FROM (
      SELECT action, result, created_at, safe_metadata
      FROM public.audit_logs
      WHERE action IN (
        'CREATOR_AUTHORITY_INITIALIZED',
        'CREATOR_SUCCESSOR_NOMINATED',
        'CREATOR_SUCCESSOR_REPLACED',
        'CREATOR_SUCCESSOR_REVOKED',
        'CREATOR_AUTHORITY_VOLUNTARY_TRANSFER',
        'CREATOR_AUTHORITY_EMERGENCY_SUCCESSION'
      )
      ORDER BY created_at DESC
      LIMIT 15
    ) al;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'is_creator', v_is_creator,
    'is_super_admin', v_is_super,
    'is_designated_successor', v_is_successor,
    'can_manage_succession', v_is_creator,
    'creator_initialized', (v_active_creator.id IS NOT NULL),
    'caller_mfa_verified', v_caller_has_mfa,
    'caller_fresh_mfa_ready', v_caller_fresh_mfa,
    'active_creator', CASE
      WHEN v_active_creator.id IS NULL THEN NULL
      WHEN v_is_creator OR v_is_super THEN jsonb_build_object(
        'user_id', v_active_creator.creator_user_id,
        'email', v_active_creator.email,
        'authority_source', v_active_creator.authority_source,
        'granted_at', v_active_creator.granted_at,
        'mfa_verified', idemo_internal.user_has_verified_mfa(v_active_creator.creator_user_id)
      )
      ELSE jsonb_build_object('assigned', TRUE)
    END,
    'designated_successor', CASE
      WHEN v_dormant.id IS NULL THEN NULL
      WHEN v_is_creator OR v_is_super OR v_is_successor THEN jsonb_build_object(
        'id', v_dormant.id,
        'user_id', v_dormant.successor_user_id,
        'email', v_dormant.email,
        'status', 'DORMANT',
        'nominated_at', v_dormant.nominated_at,
        'nomination_note', v_dormant.nomination_note,
        'account_verified', v_dormant.account_verified,
        'mfa_verified', idemo_internal.user_has_verified_mfa(v_dormant.successor_user_id),
        'operational_privileges_granted', FALSE,
        'can_self_activate', FALSE
      )
      ELSE NULL
    END,
    'history', v_history
  );
END;
$$;

ALTER FUNCTION public.idemo_get_creator_continuity_status_secure() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_creator_continuity_status_secure() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_creator_continuity_status_secure() TO authenticated, service_role;

-- 9B.3 Creator-Only Nominate or Replace Dormant Designated Successor
CREATE OR REPLACE FUNCTION public.idemo_nominate_designated_successor_secure(
  p_successor_email TEXT,
  p_nomination_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_email TEXT := LOWER(pg_catalog.btrim(COALESCE(p_successor_email, '')));
  v_note TEXT := NULLIF(left(pg_catalog.btrim(COALESCE(p_nomination_note, '')), 300), '');
  v_target RECORD;
  v_prev RECORD;
  v_new_id UUID;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_was_replacement BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL OR NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the active Creator may nominate or replace a Designated Successor.'
    );
  END IF;

  IF v_email = '' OR position('@' IN v_email) = 0 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_EMAIL',
      'message', 'Enter a valid individual email address for the Designated Successor.'
    );
  END IF;

  SELECT id, LOWER(COALESCE(email, '')) AS email, email_confirmed_at, banned_until, deleted_at
  INTO v_target
  FROM auth.users
  WHERE LOWER(COALESCE(email, '')) = v_email
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'ACCOUNT_NOT_FOUND',
      'message', 'No verified IDEMO user account exists for this email address. The successor must hold an independent verified account first.'
    );
  END IF;

  IF v_target.id = v_caller_id THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_MUST_BE_INDEPENDENT_ACCOUNT',
      'message', 'The Designated Successor must be a separate, independent verified account.'
    );
  END IF;

  IF v_target.banned_until IS NOT NULL OR v_target.deleted_at IS NOT NULL OR v_target.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'ACCOUNT_NOT_VERIFIED',
      'message', 'The target account must be active and email-verified before nomination.'
    );
  END IF;

  IF NOT idemo_internal.user_has_verified_mfa(v_target.id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_MFA_REQUIRED',
      'message', 'The Designated Successor account must enroll and verify Multi-Factor Authentication (MFA) before nomination.'
    );
  END IF;

  SELECT * INTO v_prev
  FROM public.creator_designated_successor
  WHERE status = 'DORMANT'
  FOR UPDATE;

  IF FOUND THEN
    IF v_prev.successor_user_id = v_target.id THEN
      RETURN jsonb_build_object(
        'success', TRUE,
        'id', v_prev.id,
        'successor_user_id', v_target.id,
        'successor_email', v_target.email,
        'status', 'DORMANT',
        'replaced_previous', FALSE,
        'operational_privileges_granted', FALSE,
        'message', 'This account is already the active dormant Designated Successor.'
      );
    END IF;

    v_was_replacement := TRUE;
    UPDATE public.creator_designated_successor
    SET
      status = 'REPLACED',
      ended_at = v_now,
      ended_by_user_id = v_caller_id,
      ended_reason = 'Replaced by Creator with a new Designated Successor'
    WHERE id = v_prev.id;

    INSERT INTO public.audit_logs (
      actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      v_caller_id,
      'creator',
      'CREATOR_SUCCESSOR_REPLACED',
      'creator_designated_successor',
      v_prev.id,
      'success',
      jsonb_build_object(
        'previous_successor_user_id', v_prev.successor_user_id,
        'new_successor_user_id', v_target.id,
        'new_successor_email', v_target.email
      )
    );
  END IF;

  INSERT INTO public.creator_designated_successor (
    successor_user_id,
    nominated_by_creator_id,
    status,
    nomination_note,
    nominated_at
  ) VALUES (
    v_target.id,
    v_caller_id,
    'DORMANT',
    v_note,
    v_now
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_SUCCESSOR_NOMINATED',
    'creator_designated_successor',
    v_new_id,
    'success',
    jsonb_build_object(
      'successor_user_id', v_target.id,
      'successor_email', v_target.email,
      'status', 'DORMANT',
      'operational_privileges_granted', FALSE,
      'replaced_previous', v_was_replacement,
      'note', v_note
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'id', v_new_id,
    'successor_user_id', v_target.id,
    'successor_email', v_target.email,
    'status', 'DORMANT',
    'replaced_previous', v_was_replacement,
    'operational_privileges_granted', FALSE,
    'nominated_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_nominate_designated_successor_secure(TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_nominate_designated_successor_secure(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_nominate_designated_successor_secure(TEXT, TEXT) TO authenticated, service_role;

-- 9B.4 Creator-Only Revoke Dormant Designated Successor
CREATE OR REPLACE FUNCTION public.idemo_revoke_designated_successor_secure(
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_prev RECORD;
  v_reason TEXT := COALESCE(NULLIF(left(pg_catalog.btrim(COALESCE(p_reason, '')), 300), ''), 'Revoked by active Creator');
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF v_caller_id IS NULL OR NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the active Creator may revoke the Designated Successor.'
    );
  END IF;

  SELECT * INTO v_prev
  FROM public.creator_designated_successor
  WHERE status = 'DORMANT'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'NO_DORMANT_SUCCESSOR',
      'message', 'No dormant Designated Successor is currently nominated.'
    );
  END IF;

  UPDATE public.creator_designated_successor
  SET
    status = 'REVOKED',
    ended_at = v_now,
    ended_by_user_id = v_caller_id,
    ended_reason = v_reason
  WHERE id = v_prev.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_SUCCESSOR_REVOKED',
    'creator_designated_successor',
    v_prev.id,
    'success',
    jsonb_build_object(
      'revoked_successor_user_id', v_prev.successor_user_id,
      'reason', v_reason
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'revoked_id', v_prev.id,
    'revoked_successor_user_id', v_prev.successor_user_id,
    'revoked_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_revoke_designated_successor_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_revoke_designated_successor_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_revoke_designated_successor_secure(TEXT) TO authenticated, service_role;

-- 9B.5 Voluntary Atomic Creator Transfer (Creator-Only + Confirmation Phrase + Fresh AAL2 MFA)
CREATE OR REPLACE FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(
  p_expected_successor_email TEXT,
  p_confirmation_phrase TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_expected_email TEXT := LOWER(pg_catalog.btrim(COALESCE(p_expected_successor_email, '')));
  v_phrase TEXT := UPPER(pg_catalog.btrim(COALESCE(p_confirmation_phrase, '')));
  v_reason TEXT := COALESCE(NULLIF(left(pg_catalog.btrim(COALESCE(p_reason, '')), 300), ''), 'Voluntary Creator authority transfer');
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_active RECORD;
  v_dormant RECORD;
  v_successor_user RECORD;
  v_new_registry_id UUID;
BEGIN
  IF v_caller_id IS NULL OR NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the active Creator may execute a voluntary Creator transfer.'
    );
  END IF;

  IF v_phrase <> 'TRANSFER CREATOR AUTHORITY' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CONFIRMATION_PHRASE_REQUIRED',
      'message', 'Type the exact confirmation phrase: TRANSFER CREATOR AUTHORITY'
    );
  END IF;

  IF NOT idemo_internal.caller_has_fresh_aal2_mfa(600) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FRESH_MFA_REQUIRED',
      'message', 'Complete a fresh Multi-Factor Authentication (MFA / AAL2) verification within the last 10 minutes before transferring Creator authority.'
    );
  END IF;

  SELECT * INTO v_active
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE'
  FOR UPDATE;

  IF NOT FOUND OR v_active.creator_user_id <> v_caller_id THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY');
  END IF;

  SELECT * INTO v_dormant
  FROM public.creator_designated_successor
  WHERE status = 'DORMANT'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'NO_DORMANT_SUCCESSOR',
      'message', 'Nominate a verified Designated Successor before initiating a transfer.'
    );
  END IF;

  SELECT id, LOWER(COALESCE(email, '')) AS email, email_confirmed_at, banned_until, deleted_at
  INTO v_successor_user
  FROM auth.users
  WHERE id = v_dormant.successor_user_id;

  IF NOT FOUND OR v_successor_user.id = v_caller_id OR v_successor_user.banned_until IS NOT NULL OR v_successor_user.deleted_at IS NOT NULL OR v_successor_user.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_ACCOUNT_INVALID',
      'message', 'The Designated Successor account is no longer active or verified.'
    );
  END IF;

  IF v_expected_email = '' OR v_expected_email <> v_successor_user.email THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_EMAIL_MISMATCH',
      'message', 'The confirmed email must match the currently nominated Designated Successor.'
    );
  END IF;

  IF NOT idemo_internal.user_has_verified_mfa(v_successor_user.id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_MFA_REQUIRED',
      'message', 'The Designated Successor must maintain a verified MFA factor to receive Creator authority.'
    );
  END IF;

  -- Atomic transfer: remove previous Creator authority, activate successor, grant new sole ACTIVE Creator row
  UPDATE public.creator_authority_registry
  SET
    status = 'TRANSFERRED',
    ended_at = v_now,
    ended_reason = v_reason
  WHERE id = v_active.id;

  UPDATE public.creator_designated_successor
  SET
    status = 'ACTIVATED',
    ended_at = v_now,
    ended_by_user_id = v_caller_id,
    ended_reason = v_reason
  WHERE id = v_dormant.id;

  INSERT INTO public.creator_authority_registry (
    creator_user_id,
    status,
    authority_source,
    granted_at,
    granted_by_user_id,
    evidence_reference
  ) VALUES (
    v_successor_user.id,
    'ACTIVE',
    'VOLUNTARY_TRANSFER',
    v_now,
    v_caller_id,
    v_reason
  )
  RETURNING id INTO v_new_registry_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_AUTHORITY_VOLUNTARY_TRANSFER',
    'creator_authority_registry',
    v_new_registry_id,
    'success',
    jsonb_build_object(
      'previous_creator_user_id', v_caller_id,
      'new_creator_user_id', v_successor_user.id,
      'new_creator_email', v_successor_user.email,
      'activated_successor_record_id', v_dormant.id,
      'fresh_aal2_verified', TRUE,
      'reason', v_reason
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'new_registry_id', v_new_registry_id,
    'previous_creator_user_id', v_caller_id,
    'new_creator_user_id', v_successor_user.id,
    'new_creator_email', v_successor_user.email,
    'transferred_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) TO authenticated, service_role;

-- 9B.6 Emergency Custodian Succession (DBA / SQL Editor / service_role ONLY — NEVER self-activatable)
CREATE OR REPLACE FUNCTION idemo_internal.execute_emergency_creator_succession(
  p_case_reference TEXT,
  p_custodian_1_name TEXT,
  p_custodian_2_name TEXT,
  p_verification_evidence_summary TEXT,
  p_expected_successor_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_case_ref TEXT := pg_catalog.btrim(COALESCE(p_case_reference, ''));
  v_cust1 TEXT := pg_catalog.btrim(COALESCE(p_custodian_1_name, ''));
  v_cust2 TEXT := pg_catalog.btrim(COALESCE(p_custodian_2_name, ''));
  v_evidence TEXT := pg_catalog.btrim(COALESCE(p_verification_evidence_summary, ''));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_active RECORD;
  v_dormant RECORD;
  v_successor_user RECORD;
  v_new_registry_id UUID;
BEGIN
  IF length(v_case_ref) < 6 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CASE_REFERENCE_REQUIRED', 'message', 'A documented case reference (>= 6 characters) is required.');
  END IF;

  IF length(v_cust1) < 3 OR length(v_cust2) < 3 OR LOWER(v_cust1) = LOWER(v_cust2) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INDEPENDENT_CUSTODIANS_REQUIRED', 'message', 'Two distinct, named independent custodians are required to verify emergency succession.');
  END IF;

  IF length(v_evidence) < 20 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VERIFICATION_EVIDENCE_REQUIRED', 'message', 'A substantive documented verification summary (>= 20 characters) is required; inactivity alone is never sufficient.');
  END IF;

  IF p_expected_successor_user_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'EXPECTED_SUCCESSOR_UUID_REQUIRED');
  END IF;

  SELECT * INTO v_active
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NO_ACTIVE_CREATOR_REGISTERED');
  END IF;

  SELECT * INTO v_dormant
  FROM public.creator_designated_successor
  WHERE status = 'DORMANT'
  FOR UPDATE;

  IF NOT FOUND OR v_dormant.successor_user_id <> p_expected_successor_user_id THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_MISMATCH_OR_NONE_DORMANT',
      'message', 'Emergency succession may only activate the exact Creator-nominated dormant Designated Successor.'
    );
  END IF;

  SELECT id, LOWER(COALESCE(email, '')) AS email, email_confirmed_at, banned_until, deleted_at
  INTO v_successor_user
  FROM auth.users
  WHERE id = v_dormant.successor_user_id;

  IF NOT FOUND OR v_successor_user.id = v_active.creator_user_id OR v_successor_user.banned_until IS NOT NULL OR v_successor_user.deleted_at IS NOT NULL OR v_successor_user.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'SUCCESSOR_ACCOUNT_INVALID');
  END IF;

  IF NOT idemo_internal.user_has_verified_mfa(v_successor_user.id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'SUCCESSOR_MFA_REQUIRED', 'message', 'Designated Successor must have verified MFA.');
  END IF;

  -- Atomic transfer: remove previous Creator authority, activate dormant successor, record permanent audit trail
  UPDATE public.creator_authority_registry
  SET
    status = 'EMERGENCY_REPLACED',
    ended_at = v_now,
    ended_reason = left('Emergency Custodian Succession (' || v_case_ref || ')', 300)
  WHERE id = v_active.id;

  UPDATE public.creator_designated_successor
  SET
    status = 'ACTIVATED',
    ended_at = v_now,
    ended_by_user_id = NULL,
    ended_reason = left('Emergency Custodian Succession (' || v_case_ref || ')', 300)
  WHERE id = v_dormant.id;

  INSERT INTO public.creator_authority_registry (
    creator_user_id,
    status,
    authority_source,
    granted_at,
    granted_by_user_id,
    evidence_reference
  ) VALUES (
    v_successor_user.id,
    'ACTIVE',
    'EMERGENCY_SUCCESSION',
    v_now,
    NULL,
    left(v_case_ref || ' | Custodians: ' || v_cust1 || ', ' || v_cust2, 300)
  )
  RETURNING id INTO v_new_registry_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_successor_user.id,
    'emergency_custodian_recovery',
    'CREATOR_AUTHORITY_EMERGENCY_SUCCESSION',
    'creator_authority_registry',
    v_new_registry_id,
    'success',
    jsonb_build_object(
      'case_reference', v_case_ref,
      'custodian_1', v_cust1,
      'custodian_2', v_cust2,
      'verification_evidence_summary', left(v_evidence, 500),
      'previous_creator_user_id', v_active.creator_user_id,
      'new_creator_user_id', v_successor_user.id,
      'new_creator_email', v_successor_user.email,
      'activated_successor_record_id', v_dormant.id
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'new_registry_id', v_new_registry_id,
    'case_reference', v_case_ref,
    'previous_creator_user_id', v_active.creator_user_id,
    'new_creator_user_id', v_successor_user.id,
    'new_creator_email', v_successor_user.email,
    'activated_at', v_now
  );
END;
$$;

ALTER FUNCTION idemo_internal.execute_emergency_creator_succession(TEXT, TEXT, TEXT, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.execute_emergency_creator_succession(TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.execute_emergency_creator_succession(TEXT, TEXT, TEXT, TEXT, UUID) TO service_role;

-- ============================================================================
-- 10. POSTFLIGHT SECURITY ASSERTIONS (Fail closed on privilege boundaries)
-- ============================================================================
DO $$
DECLARE
  v_fn TEXT;
  v_protected_fns TEXT[] := ARRAY[
    'public.idemo_is_creator()',
    'public.idemo_update_country_presentation_config_secure(text,jsonb,boolean)',
    'public.idemo_stage_country_media_asset_secure(text,text,text,text,bigint,text,jsonb,integer)',
    'public.idemo_creator_approve_recommendation_media_secure(text,text,text,jsonb,jsonb,boolean)',
    'public.idemo_apply_recommendation_media_approval_secure(text,text,text,jsonb,jsonb,boolean)',
    'public.idemo_evaluate_country_media_standard_secure(text)',
    'public.idemo_get_country_readiness_summary_secure(text)',
    'public.idemo_prepare_country_release_secure(text,text,text,text[],uuid)',
    'public.idemo_mark_country_release_failed_secure(uuid,text,uuid)',
    'public.idemo_commit_country_release_secure(text,uuid,jsonb,text[],text,boolean,uuid)',
    'public.idemo_rollback_country_release_secure(text,uuid,text,uuid)',
    'public.idemo_list_country_releases_secure(text)',
    'public.idemo_stage_published_recommendation_revision_secure(text,text,jsonb)',
    'public.idemo_list_my_pending_team_invitations_secure()',
    'public.idemo_get_creator_continuity_status_secure()',
    'public.idemo_nominate_designated_successor_secure(text,text)',
    'public.idemo_revoke_designated_successor_secure(text)',
    'public.idemo_transfer_creator_authority_voluntary_secure(text,text,text)'
  ];
  v_internal_only_fns TEXT[] := ARRAY[
    'idemo_internal.bootstrap_initial_creator_authority(uuid,text)',
    'idemo_internal.execute_emergency_creator_succession(text,text,text,text,uuid)'
  ];
BEGIN
  FOREACH v_fn IN ARRAY v_protected_fns LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'SECURITY VIOLATION: anon must NOT execute %', v_fn;
    END IF;
  END LOOP;

  FOREACH v_fn IN ARRAY v_internal_only_fns LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE') OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'SECURITY VIOLATION: anon/authenticated must NOT execute %', v_fn;
    END IF;
  END LOOP;
END $$;

COMMIT;
