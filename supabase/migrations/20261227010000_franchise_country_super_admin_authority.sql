-- ============================================================================
-- IDEMO — GOVERNANCE 1.3 FRANCHISE COUNTRY SUPER ADMIN AUTHORITY MIGRATION
-- Migration: 20261227010000_franchise_country_super_admin_authority.sql
-- Governance Version: 1.3 (Principles 28–41; SECURITY_MODEL.md Section 3;
--                          EDITORIAL_PUBLISHING_POLICY.md)
--
-- Scope (100% Additive Reuse of Existing Authority Tables — ZERO Parallel RBAC):
--   1. Reuses public.studio_country_access (extending assigned_role CHECK to add
--      'country_super_admin') and public.creator_authority_registry.
--   2. Adds additive nullable approver_authority_scope metadata column on
--      public.recommendation_media_assets (preserving creator_approved_by UUID).
--   3. Adds SECURITY DEFINER helpers in idemo_internal (SET search_path = '') and
--      service_role-only bridge idemo_resolve_country_team_operator_authority_service.
--   4. Adds Creator-exclusive governance RPCs & public.countries BEFORE UPDATE guard:
--      - idemo_creator_set_country_super_admin_secure
--      - idemo_creator_set_country_publish_entitlement_secure
--      - trg_idemo_enforce_creator_country_governance_fields
--   5. Updates scope, storage RLS, media staging/approval (Principle 40 on BOTH
--      STUDIO_DRAFT and LIVE), draft/team RPCs, and release prepare/fail/commit/rollback
--      RPCs with live DB re-verification and authoritative row/path country binding.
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
  IF to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_creator(uuid) missing (20261226070000 required).';
  END IF;
  IF to_regprocedure('idemo_internal.country_audit_resource_uuid(text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.country_audit_resource_uuid(text) missing (20261226040000 required).';
  END IF;
  IF to_regclass('public.studio_country_access') IS NULL OR to_regclass('public.creator_authority_registry') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Core authority tables missing.';
  END IF;
  IF to_regclass('public.recommendation_media_assets') IS NULL OR to_regclass('public.countries') IS NULL OR to_regclass('public.recommendations') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Core country/recommendation/media tables missing.';
  END IF;
END $$;

-- ============================================================================
-- 1. SCHEMA EXTENSION (ADDITIVE REUSE OF EXISTING TABLES ONLY)
-- ============================================================================
DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT c.conname
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_class t ON t.oid = c.conrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'studio_country_access'
      AND c.contype = 'c'
      AND pg_catalog.pg_get_constraintdef(c.oid) ILIKE '%assigned_role%'
  LOOP
    EXECUTE format('ALTER TABLE public.studio_country_access DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.studio_country_access
    ADD CONSTRAINT chk_studio_country_access_assigned_role
    CHECK (
      assigned_role IN (
        'country_super_admin',
        'editorial_lead',
        'curator',
        'translator',
        'partner_manager',
        'release_manager'
      )
    );
END $$;

ALTER TABLE public.recommendation_media_assets
  ADD COLUMN IF NOT EXISTS approver_authority_scope TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint WHERE conname = 'chk_rec_media_assets_approver_authority_scope'
  ) THEN
    ALTER TABLE public.recommendation_media_assets
      ADD CONSTRAINT chk_rec_media_assets_approver_authority_scope
      CHECK (approver_authority_scope IS NULL OR approver_authority_scope IN ('creator', 'country_super_admin'));
  END IF;
END $$;

-- ============================================================================
-- 2. AUTHORITATIVE SERVER-SIDE COUNTRY AUTHORITY HELPERS (idemo_internal)
-- ============================================================================
CREATE OR REPLACE FUNCTION idemo_internal.extract_canonical_media_country_code(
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
  IF v_raw = '' OR v_raw LIKE '%..%' OR v_raw LIKE '%\%' OR v_raw LIKE '/%' OR v_raw LIKE '%//%' THEN
    RETURN NULL;
  END IF;

  v_path := CASE
    WHEN v_raw LIKE 'recommendation-media/%' THEN substring(v_raw FROM length('recommendation-media/') + 1)
    ELSE v_raw
  END;

  IF v_path = '' OR v_path LIKE '%..%' OR v_path LIKE '%\%' OR v_path LIKE '/%' OR v_path LIKE '%//%' THEN
    RETURN NULL;
  END IF;

  v_match := pg_catalog.regexp_match(
    v_path,
    '^countries/([a-z]{2,8})/[a-z0-9._-]+/(hero|gallery_[0-9]{1,3})_[a-f0-9]{8,64}\.webp$',
    'i'
  );
  IF v_match IS NULL OR v_match[1] IS NULL THEN
    RETURN NULL;
  END IF;

  v_cc := UPPER(pg_catalog.btrim(v_match[1]));
  IF v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.countries c WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc) THEN
    RETURN NULL;
  END IF;

  RETURN v_cc;
END;
$$;

ALTER FUNCTION idemo_internal.extract_canonical_media_country_code(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.extract_canonical_media_country_code(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.extract_canonical_media_country_code(TEXT) TO service_role;

CREATE OR REPLACE FUNCTION idemo_internal.user_is_country_super_admin(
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
BEGIN
  IF p_user_id IS NULL OR v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.studio_country_access sca
    JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(sca.country_code))
    JOIN auth.users u ON u.id = sca.auth_user_id
    WHERE sca.auth_user_id = p_user_id
      AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
      AND sca.assigned_role = 'country_super_admin'
      AND sca.is_active = TRUE
      AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now)
  );
END;
$$;

ALTER FUNCTION idemo_internal.user_is_country_super_admin(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_is_country_super_admin(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_is_country_super_admin(UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION idemo_internal.user_can_admin_country(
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
BEGIN
  IF p_user_id IS NULL OR v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.countries c WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc) THEN
    RETURN FALSE;
  END IF;

  RETURN (
    idemo_internal.user_is_creator(p_user_id)
    OR idemo_internal.user_is_super_admin(p_user_id)
    OR idemo_internal.user_is_country_super_admin(p_user_id, v_cc)
  );
END;
$$;

ALTER FUNCTION idemo_internal.user_can_admin_country(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_can_admin_country(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_can_admin_country(UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION idemo_internal.user_can_approve_country_media(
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
BEGIN
  IF p_user_id IS NULL OR v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.countries c WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc) THEN
    RETURN FALSE;
  END IF;

  RETURN (
    idemo_internal.user_is_creator(p_user_id)
    OR idemo_internal.user_is_country_super_admin(p_user_id, v_cc)
  );
END;
$$;

ALTER FUNCTION idemo_internal.user_can_approve_country_media(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_can_approve_country_media(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_can_approve_country_media(UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION idemo_internal.user_can_publish_live_country_release(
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
  v_country RECORD;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF p_user_id IS NULL OR v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN FALSE;
  END IF;

  SELECT
    c.code,
    UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) AS public_launch_status,
    COALESCE(c.is_test_country, FALSE) AS is_test_country,
    COALESCE(c.allow_franchise_direct_publish, FALSE) AS allow_franchise_direct_publish
  INTO v_country
  FROM public.countries c
  WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc
  LIMIT 1;

  IF NOT FOUND OR v_country.is_test_country = TRUE OR v_country.public_launch_status <> 'LIVE' THEN
    RETURN FALSE;
  END IF;

  IF idemo_internal.user_is_creator(p_user_id) THEN
    RETURN TRUE;
  END IF;

  IF v_country.allow_franchise_direct_publish IS NOT TRUE THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.studio_country_access sca
    JOIN auth.users u ON u.id = sca.auth_user_id
    WHERE sca.auth_user_id = p_user_id
      AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
      AND sca.assigned_role = 'country_super_admin'
      AND sca.is_active = TRUE
      AND sca.can_publish_public = TRUE
      AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now)
  );
END;
$$;

ALTER FUNCTION idemo_internal.user_can_publish_live_country_release(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_can_publish_live_country_release(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_can_publish_live_country_release(UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.idemo_resolve_country_team_operator_authority_service(
  p_user_id UUID,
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
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_user RECORD;
  v_active_account BOOLEAN := FALSE;
  v_country_exists BOOLEAN := FALSE;
  v_is_creator BOOLEAN := FALSE;
  v_is_super BOOLEAN := FALSE;
  v_is_country_super BOOLEAN := FALSE;
  v_can_manage BOOLEAN := FALSE;
  v_actor_role TEXT := 'unauthorized';
BEGIN
  IF p_user_id IS NULL OR v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object(
      'is_active_account', FALSE, 'country_exists', FALSE, 'is_creator', FALSE,
      'is_super_admin', FALSE, 'is_country_super_admin', FALSE,
      'can_manage_country_team', FALSE, 'actor_role', 'unauthorized'
    );
  END IF;

  SELECT u.id, u.email_confirmed_at, u.deleted_at, u.banned_until
  INTO v_user FROM auth.users u WHERE u.id = p_user_id LIMIT 1;

  v_active_account := (
    FOUND AND v_user.email_confirmed_at IS NOT NULL AND v_user.deleted_at IS NULL
    AND (v_user.banned_until IS NULL OR v_user.banned_until <= v_now)
  );

  SELECT EXISTS (SELECT 1 FROM public.countries c WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc)
  INTO v_country_exists;

  IF v_active_account AND v_country_exists THEN
    v_is_creator := idemo_internal.user_is_creator(p_user_id);
    v_is_super := idemo_internal.user_is_super_admin(p_user_id);
    v_is_country_super := idemo_internal.user_is_country_super_admin(p_user_id, v_cc);
    v_can_manage := (v_is_creator OR v_is_super OR v_is_country_super);
    v_actor_role := CASE
      WHEN v_is_creator THEN 'creator'
      WHEN v_is_country_super THEN 'country_super_admin'
      WHEN v_is_super THEN 'super_admin'
      ELSE 'unauthorized'
    END;
  END IF;

  RETURN jsonb_build_object(
    'is_active_account', v_active_account, 'country_exists', v_country_exists,
    'country_code', v_cc, 'is_creator', v_is_creator, 'is_super_admin', v_is_super,
    'is_country_super_admin', v_is_country_super, 'can_manage_country_team', v_can_manage,
    'actor_role', v_actor_role
  );
END;
$$;

ALTER FUNCTION public.idemo_resolve_country_team_operator_authority_service(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_resolve_country_team_operator_authority_service(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_resolve_country_team_operator_authority_service(UUID, TEXT) TO service_role;

-- ============================================================================
-- 3. CREATOR-EXCLUSIVE FRANCHISE GOVERNANCE RPCs & COUNTRIES TRIGGER GUARD
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_creator_set_country_super_admin_secure(
  p_country_code TEXT,
  p_target_email TEXT,
  p_active BOOLEAN,
  p_can_publish_public BOOLEAN DEFAULT FALSE,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_email TEXT := LOWER(pg_catalog.btrim(COALESCE(p_target_email, '')));
  v_notes TEXT := NULLIF(left(pg_catalog.btrim(COALESCE(p_notes, '')), 500), '');
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_country RECORD;
  v_target RECORD;
  v_existing RECORD;
  v_grant_id UUID;
  v_effective_publish BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the verified Global IDEMO Creator may appoint, modify, or revoke a Country Super Admin.'
    );
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF v_email = '' OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_EMAIL');
  END IF;

  SELECT c.code, COALESCE(c.is_test_country, FALSE) AS is_test_country
  INTO v_country FROM public.countries c WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;

  SELECT u.id, LOWER(pg_catalog.btrim(COALESCE(u.email, ''))) AS email, u.email_confirmed_at, u.deleted_at, u.banned_until
  INTO v_target FROM auth.users u
  WHERE LOWER(pg_catalog.btrim(COALESCE(u.email, ''))) = v_email AND u.deleted_at IS NULL LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'error', 'TARGET_ACCOUNT_NOT_FOUND',
      'message', 'Target user must hold an existing confirmed individual IDEMO account before Country Super Admin appointment.'
    );
  END IF;

  IF COALESCE(p_active, FALSE) = TRUE THEN
    IF v_target.email_confirmed_at IS NULL OR (v_target.banned_until IS NOT NULL AND v_target.banned_until > v_now) THEN
      RETURN jsonb_build_object(
        'success', FALSE, 'error', 'TARGET_ACCOUNT_NOT_VERIFIED',
        'message', 'Target account must be active and email-verified before Country Super Admin appointment.'
      );
    END IF;
    v_effective_publish := CASE WHEN v_country.is_test_country = TRUE THEN FALSE ELSE COALESCE(p_can_publish_public, FALSE) END;
  ELSE
    v_effective_publish := FALSE;
  END IF;

  SELECT sca.id, sca.assigned_role, sca.is_active, sca.can_publish_public
  INTO v_existing FROM public.studio_country_access sca
  WHERE sca.auth_user_id = v_target.id AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc FOR UPDATE;

  IF COALESCE(p_active, FALSE) = TRUE THEN
    IF FOUND THEN
      UPDATE public.studio_country_access
      SET assigned_role = 'country_super_admin', is_active = TRUE, can_publish_public = v_effective_publish,
          granted_by = v_caller_id, notes = COALESCE(v_notes, 'Creator-appointed Country Super Admin'), updated_at = v_now
      WHERE id = v_existing.id RETURNING id INTO v_grant_id;
    ELSE
      INSERT INTO public.studio_country_access (
        auth_user_id, country_code, assigned_role, can_publish_public, is_active, granted_by, notes
      ) VALUES (
        v_target.id, v_cc, 'country_super_admin', v_effective_publish, TRUE, v_caller_id,
        COALESCE(v_notes, 'Creator-appointed Country Super Admin')
      ) RETURNING id INTO v_grant_id;
    END IF;
  ELSE
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_ACCESS_NOT_FOUND');
    END IF;
    UPDATE public.studio_country_access
    SET is_active = FALSE, can_publish_public = FALSE,
        notes = left(COALESCE(notes || ' | ', '') || COALESCE(v_notes, 'Revoked by Creator'), 1000), updated_at = v_now
    WHERE id = v_existing.id RETURNING id INTO v_grant_id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, 'creator',
    CASE WHEN COALESCE(p_active, FALSE) THEN 'CREATOR_COUNTRY_SUPER_ADMIN_APPOINTED' ELSE 'CREATOR_COUNTRY_SUPER_ADMIN_REVOKED' END,
    'studio_country_access', v_grant_id, 'success',
    jsonb_build_object(
      'country_code', v_cc, 'target_auth_user_id', v_target.id, 'target_email', v_target.email,
      'active', COALESCE(p_active, FALSE), 'can_publish_public', v_effective_publish, 'notes', v_notes
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'grant_id', v_grant_id, 'country_code', v_cc, 'target_auth_user_id', v_target.id,
    'target_email', v_target.email, 'assigned_role', 'country_super_admin',
    'is_active', COALESCE(p_active, FALSE), 'can_publish_public', v_effective_publish
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_set_country_super_admin_secure(TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_set_country_super_admin_secure(TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_set_country_super_admin_secure(TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.idemo_creator_set_country_publish_entitlement_secure(
  p_country_code TEXT,
  p_allow_franchise_direct_publish BOOLEAN,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_reason TEXT := NULLIF(left(pg_catalog.btrim(COALESCE(p_reason, '')), 500), '');
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_country RECORD;
  v_allow BOOLEAN := COALESCE(p_allow_franchise_direct_publish, FALSE);
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the verified Global IDEMO Creator may change country franchise direct-publish entitlement.'
    );
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  SELECT c.code, COALESCE(c.is_test_country, FALSE) AS is_test_country, c.public_launch_status, c.allow_franchise_direct_publish
  INTO v_country FROM public.countries c WHERE UPPER(pg_catalog.btrim(c.code)) = v_cc FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;
  IF v_country.is_test_country = TRUE AND v_allow = TRUE THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'error', 'TEST_COUNTRY_LIVE_BLOCKED',
      'message', 'Synthetic test countries can never enable direct public publishing.'
    );
  END IF;

  UPDATE public.countries SET allow_franchise_direct_publish = v_allow, updated_at = v_now WHERE code = v_country.code;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, 'creator', 'CREATOR_COUNTRY_PUBLISH_ENTITLEMENT_UPDATED', 'country',
    idemo_internal.country_audit_resource_uuid(v_cc), 'success',
    jsonb_build_object(
      'country_code', v_cc, 'previous_allow_franchise_direct_publish', v_country.allow_franchise_direct_publish,
      'allow_franchise_direct_publish', v_allow, 'public_launch_status', v_country.public_launch_status, 'reason', v_reason
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'country_code', v_cc, 'allow_franchise_direct_publish', v_allow,
    'public_launch_status', v_country.public_launch_status
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_set_country_publish_entitlement_secure(TEXT, BOOLEAN, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_set_country_publish_entitlement_secure(TEXT, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_set_country_publish_entitlement_secure(TEXT, BOOLEAN, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.idemo_enforce_creator_country_governance_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_new_status TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.public_launch_status, '')));
  v_old_status TEXT := UPPER(pg_catalog.btrim(COALESCE(OLD.public_launch_status, '')));
BEGIN
  IF v_uid IS NOT NULL AND NOT idemo_internal.user_is_creator(v_uid) THEN
    IF COALESCE(NEW.allow_franchise_direct_publish, FALSE) IS DISTINCT FROM COALESCE(OLD.allow_franchise_direct_publish, FALSE) THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'FORBIDDEN_CREATOR_GOVERNANCE_ONLY: Only the verified IDEMO Creator may modify allow_franchise_direct_publish.';
    END IF;
    IF COALESCE(NEW.is_test_country, FALSE) IS DISTINCT FROM COALESCE(OLD.is_test_country, FALSE) THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'FORBIDDEN_CREATOR_GOVERNANCE_ONLY: Only the verified IDEMO Creator may modify is_test_country.';
    END IF;
    IF v_new_status = 'LIVE' AND v_old_status <> 'LIVE' THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'FORBIDDEN_CREATOR_ACTIVATION_ONLY: Initial country activation or re-activation to LIVE is exclusive to the verified IDEMO Creator.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.idemo_enforce_creator_country_governance_fields() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_enforce_creator_country_governance_fields() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_idemo_enforce_creator_country_governance_fields ON public.countries;
CREATE TRIGGER trg_idemo_enforce_creator_country_governance_fields
  BEFORE UPDATE OF public_launch_status, allow_franchise_direct_publish, is_test_country ON public.countries
  FOR EACH ROW
  EXECUTE FUNCTION public.idemo_enforce_creator_country_governance_fields();

-- ============================================================================
-- 4. UPDATED STUDIO COUNTRY SCOPE RPC (SERVER-DERIVED CAPABILITIES)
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
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_is_super BOOLEAN := FALSE;
  v_is_creator BOOLEAN := FALSE;
  v_is_successor BOOLEAN := FALSE;
  v_countries JSONB := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object(
      'authenticated', FALSE, 'is_super_admin', FALSE, 'is_creator', FALSE,
      'is_designated_successor', FALSE, 'allowed_countries', '[]'::jsonb
    );
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(v_uid);
  v_is_creator := idemo_internal.user_is_creator(v_uid);
  v_is_successor := idemo_internal.user_is_designated_successor(v_uid);

  IF v_is_super OR v_is_creator THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code, 'slug', c.slug, 'name_en', c.name_en, 'name_local', c.name_local,
          'currency_code', c.currency_code, 'phone_prefix', c.phone_prefix, 'default_locale', c.default_locale,
          'public_launch_status', c.public_launch_status, 'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'is_test_country', COALESCE(c.is_test_country, FALSE), 'config', COALESCE(c.config, '{}'::jsonb),
          'is_country_super_admin', (sca.id IS NOT NULL),
          'can_approve_media', (v_is_creator OR sca.id IS NOT NULL),
          'can_manage_country_team', TRUE,
          'can_manage_country_drafts', TRUE,
          'can_publish_live_updates', (
            COALESCE(c.is_test_country, FALSE) = FALSE
            AND UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) = 'LIVE'
            AND (v_is_creator OR (sca.id IS NOT NULL AND COALESCE(c.allow_franchise_direct_publish, FALSE) = TRUE AND COALESCE(sca.can_publish_public, FALSE) = TRUE))
          ),
          'can_activate_country', (v_is_creator AND COALESCE(c.is_test_country, FALSE) = FALSE),
          'can_publish_public', (
            COALESCE(c.is_test_country, FALSE) = FALSE
            AND (v_is_creator OR (UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) = 'LIVE' AND sca.id IS NOT NULL AND COALESCE(c.allow_franchise_direct_publish, FALSE) = TRUE AND COALESCE(sca.can_publish_public, FALSE) = TRUE))
          ),
          'assigned_role', CASE WHEN v_is_creator THEN 'creator' WHEN sca.id IS NOT NULL THEN 'country_super_admin' ELSE 'super_admin' END
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 50 END, c.name_en ASC
      ), '[]'::jsonb
    ) INTO v_countries
    FROM public.countries c
    LEFT JOIN public.studio_country_access sca
      ON UPPER(pg_catalog.btrim(sca.country_code)) = UPPER(pg_catalog.btrim(c.code))
      AND sca.auth_user_id = v_uid AND sca.assigned_role = 'country_super_admin' AND sca.is_active = TRUE;
  ELSE
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code, 'slug', c.slug, 'name_en', c.name_en, 'name_local', c.name_local,
          'currency_code', c.currency_code, 'phone_prefix', c.phone_prefix, 'default_locale', c.default_locale,
          'public_launch_status', c.public_launch_status, 'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'is_test_country', COALESCE(c.is_test_country, FALSE), 'config', COALESCE(c.config, '{}'::jsonb),
          'is_country_super_admin', (sca.assigned_role = 'country_super_admin'),
          'can_approve_media', (sca.assigned_role = 'country_super_admin'),
          'can_manage_country_team', (sca.assigned_role = 'country_super_admin'),
          'can_manage_country_drafts', (sca.assigned_role = 'country_super_admin'),
          'can_publish_live_updates', (
            sca.assigned_role = 'country_super_admin' AND COALESCE(c.is_test_country, FALSE) = FALSE
            AND UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) = 'LIVE'
            AND COALESCE(c.allow_franchise_direct_publish, FALSE) = TRUE AND COALESCE(sca.can_publish_public, FALSE) = TRUE
          ),
          'can_activate_country', FALSE,
          'can_publish_public', (
            sca.assigned_role = 'country_super_admin' AND COALESCE(c.is_test_country, FALSE) = FALSE
            AND UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) = 'LIVE'
            AND COALESCE(c.allow_franchise_direct_publish, FALSE) = TRUE AND COALESCE(sca.can_publish_public, FALSE) = TRUE
          ),
          'assigned_role', sca.assigned_role
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 50 END, c.name_en ASC
      ), '[]'::jsonb
    ) INTO v_countries
    FROM public.studio_country_access sca
    JOIN public.countries c ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(sca.country_code))
    JOIN auth.users u ON u.id = sca.auth_user_id
    WHERE sca.auth_user_id = v_uid AND sca.is_active = TRUE
      AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now);
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE, 'is_super_admin', v_is_super, 'is_creator', v_is_creator,
    'is_designated_successor', v_is_successor, 'allowed_countries', v_countries
  );
END;
$$;

ALTER FUNCTION public.idemo_get_my_studio_country_scope() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_my_studio_country_scope() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO authenticated, service_role;

-- ============================================================================
-- 5. PRIVATE STORAGE RLS ON recommendation-media (COUNTRY-BOUND & TRAVERSAL-SAFE)
-- ============================================================================
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS idemo_super_admin_insert_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_insert_country_recommendation_media
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'recommendation-media' AND name NOT LIKE '%..%' AND name NOT LIKE '%\%'
        AND (
          ((idemo_internal.user_is_creator(auth.uid()) OR idemo_internal.user_is_super_admin(auth.uid()))
            AND (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'))
          OR (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL
            AND idemo_internal.user_is_country_super_admin(auth.uid(), idemo_internal.extract_canonical_media_country_code(name)))
        )
      );

    DROP POLICY IF EXISTS idemo_super_admin_select_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_select_country_recommendation_media
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'recommendation-media' AND name NOT LIKE '%..%' AND name NOT LIKE '%\%'
        AND (
          ((idemo_internal.user_is_creator(auth.uid()) OR idemo_internal.user_is_super_admin(auth.uid()))
            AND (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'))
          OR (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL
            AND idemo_internal.user_is_country_super_admin(auth.uid(), idemo_internal.extract_canonical_media_country_code(name)))
        )
      );

    DROP POLICY IF EXISTS idemo_super_admin_update_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_update_country_recommendation_media
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'recommendation-media' AND name NOT LIKE '%..%' AND name NOT LIKE '%\%'
        AND (
          ((idemo_internal.user_is_creator(auth.uid()) OR idemo_internal.user_is_super_admin(auth.uid()))
            AND (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'))
          OR (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL
            AND idemo_internal.user_is_country_super_admin(auth.uid(), idemo_internal.extract_canonical_media_country_code(name)))
        )
      )
      WITH CHECK (
        bucket_id = 'recommendation-media' AND name NOT LIKE '%..%' AND name NOT LIKE '%\%'
        AND (
          ((idemo_internal.user_is_creator(auth.uid()) OR idemo_internal.user_is_super_admin(auth.uid()))
            AND (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'))
          OR (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL
            AND idemo_internal.user_is_country_super_admin(auth.uid(), idemo_internal.extract_canonical_media_country_code(name)))
        )
      );
  END IF;
END $$;

-- ============================================================================
-- 6. MEDIA STAGING & PRINCIPLE 40 HUMAN APPROVAL RPCs (GOVERNANCE 1.3)
--    Assigned country_super_admin may stage and explicitly approve own-country
--    STUDIO_DRAFT (pre-activation) AND LIVE (pendingRevision) photography.
--    Validated strictly against locked DB recommendation row & canonical path.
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
  v_source_id TEXT := pg_catalog.btrim(COALESCE(p_source_id, ''));
  v_role TEXT := LOWER(pg_catalog.btrim(COALESCE(p_media_role, 'hero')));
  v_path TEXT := regexp_replace(pg_catalog.btrim(COALESCE(p_object_path, '')), '^/+', '');
  v_path_cc TEXT;
  v_sha TEXT := LOWER(pg_catalog.btrim(COALESCE(p_sha256_hash, '')));
  v_meta JSONB := CASE WHEN jsonb_typeof(p_metadata) = 'object' THEN p_metadata ELSE '{}'::jsonb END;
  v_rec RECORD;
  v_rec_cc TEXT;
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
  v_actor_role TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_cc) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_COUNTRY_ADMIN_REQUIRED',
      'message', 'Only the verified Creator, a global Super Admin, or the assigned Country Super Admin for this country may stage media.'
    );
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
  v_path_cc := idemo_internal.extract_canonical_media_country_code(v_path);
  IF v_path_cc IS NULL OR v_path_cc <> v_cc THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_OR_FOREIGN_STORAGE_PATH', 'message', 'Storage object path must be a canonical country-scoped WebP inside recommendation-media.');
  END IF;

  SELECT r.id, r.source_id, r.country_code, r.service_area_id
  INTO v_rec
  FROM public.recommendations r
  WHERE r.source_id = v_source_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'RECOMMENDATION_NOT_FOUND', 'source_id', v_source_id);
  END IF;
  v_rec_cc := UPPER(pg_catalog.btrim(COALESCE(v_rec.country_code, '')));
  IF v_rec_cc <> v_cc OR NOT idemo_internal.user_can_admin_country(v_caller_id, v_rec_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CROSS_COUNTRY_MISMATCH', 'source_id', v_source_id);
  END IF;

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
      id, reserved_recommendation_id, destination_id, bucket_name, object_path,
      original_filename_safe, mime_type, file_size_bytes, status, alt_text,
      provenance_source, acquisition_method, licence_type, attribution_required,
      attribution_text, creator_name, source_url, verification_status, created_by,
      country_code, source_recommendation_key, media_role, gallery_sort_order, sha256_hash
    ) VALUES (
      v_asset_id, v_rec.id, v_dest_uuid, 'recommendation-media', v_path,
      left(regexp_replace(v_orig_fn, '[^a-zA-Z0-9._-]', '_', 'g'), 100),
      'image/webp', p_file_size_bytes, 'uploaded_pending_verification',
      jsonb_build_object('en', v_alt_en, 'rawLicence', v_license),
      v_prov, v_mapped_acq, v_mapped_licence, TRUE, v_attr,
      NULLIF(v_creator, ''), NULLIF(v_src_url, ''), 'pending', v_caller_id,
      v_cc, v_source_id, v_role, COALESCE(p_gallery_sort_order, 0), NULLIF(v_sha, '')
    );
  END IF;

  v_actor_role := CASE
    WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator'
    WHEN idemo_internal.user_is_country_super_admin(v_caller_id, v_cc) THEN 'country_super_admin'
    ELSE 'super_admin'
  END;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_actor_role, 'RECOMMENDATION_MEDIA_STAGED_PRIVATE',
    'recommendation_media_asset', v_asset_id, 'success',
    jsonb_build_object('country_code', v_cc, 'source_id', v_source_id, 'media_role', v_role, 'object_path', v_path)
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'asset_id', v_asset_id, 'country_code', v_cc, 'source_id', v_source_id,
    'object_path', v_path, 'storage_ref', 'recommendation-media/' || v_path, 'status', 'uploaded_pending_verification'
  );
END;
$$;

ALTER FUNCTION public.idemo_stage_country_media_asset_secure(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB, INTEGER) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_stage_country_media_asset_secure(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB, INTEGER) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_stage_country_media_asset_secure(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB, INTEGER) TO authenticated, service_role;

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
  v_is_creator BOOLEAN := FALSE;
  v_approver_scope TEXT := 'country_super_admin';
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_cc_lower TEXT := LOWER(v_cc);
  v_source_id TEXT := pg_catalog.btrim(COALESCE(p_source_id, ''));
  v_hero_ref TEXT := pg_catalog.btrim(COALESCE(p_hero_storage_ref, ''));
  v_hero_obj_path TEXT;
  v_hero_path_cc TEXT;
  v_norm_hero TEXT;
  v_hero_meta JSONB := CASE WHEN jsonb_typeof(p_hero_metadata) = 'object' THEN p_hero_metadata ELSE '{}'::jsonb END;
  v_gallery_in JSONB := CASE WHEN jsonb_typeof(p_gallery) = 'array' THEN p_gallery ELSE '[]'::jsonb END;

  v_country RECORD;
  v_rec RECORD;
  v_rec_cc TEXT;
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
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_now_iso TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_mapped_licence TEXT;
  v_mapped_acq TEXT;

  v_conflict RECORD;
  v_gallery_item JSONB;
  v_gal_ref TEXT;
  v_gal_obj_path TEXT;
  v_gal_path_cc TEXT;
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
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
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
  v_rec_cc := UPPER(pg_catalog.btrim(COALESCE(v_rec.country_code, '')));
  IF v_rec_cc <> v_cc THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CROSS_COUNTRY_MISMATCH', 'source_id', v_source_id);
  END IF;

  -- Principle 40 (Governance 1.3): Global Creator OR assigned active Country Super Admin for actual DB row country
  v_is_creator := idemo_internal.user_is_creator(v_caller_id);
  IF NOT idemo_internal.user_can_approve_country_media(v_caller_id, v_rec_cc) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_MEDIA_APPROVAL_AUTHORITY_REQUIRED',
      'message', 'Only the verified Global IDEMO Creator or the active assigned Country Super Admin for this country may approve recommendation photographs (Principle 40).'
    );
  END IF;
  v_approver_scope := CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END;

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
      'message', format('Recommendation %s already has human-approved media and cannot be replaced automatically.', v_source_id)
    );
  END IF;

  IF v_hero_ref NOT LIKE 'recommendation-media/%' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_HERO_STORAGE_REF', 'message', 'Hero storage reference must be a canonical country-scoped WebP in private recommendation-media.');
  END IF;
  v_hero_obj_path := substring(v_hero_ref FROM length('recommendation-media/') + 1);
  v_hero_path_cc := idemo_internal.extract_canonical_media_country_code(v_hero_obj_path);
  IF v_hero_path_cc IS NULL OR v_hero_path_cc <> v_rec_cc OR LOWER(v_hero_obj_path) !~ ('^countries/' || v_cc_lower || '/[a-z0-9._-]+/hero_[a-f0-9]{8,64}\.webp$') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_HERO_STORAGE_REF', 'message', 'Hero storage reference must be a canonical country-scoped WebP in private recommendation-media.');
  END IF;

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
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PROVENANCE_OR_RIGHTS', 'message', 'License, provenance source, and attribution text are required for media approval.');
  END IF;

  SELECT r2.source_id, r2.country_code
  INTO v_conflict
  FROM public.recommendations r2
  WHERE r2.source_id IS DISTINCT FROM v_source_id
    AND (
      (r2.image_url IS NOT NULL AND LOWER(regexp_replace(regexp_replace(pg_catalog.btrim(r2.image_url), '[?#].*$', ''), '/+$', '')) = v_norm_hero)
      OR (v_hero_sha <> '' AND LOWER(COALESCE(r2.metadata -> 'mediaApproval' ->> 'sha256', '')) = v_hero_sha)
    )
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', CASE WHEN UPPER(COALESCE(v_conflict.country_code, '')) <> v_cc THEN 'CROSS_COUNTRY_DUPLICATE_IMAGE' ELSE 'DUPLICATE_IMAGE' END,
      'message', format('Duplicate photograph conflict with %s (%s).', v_conflict.source_id, v_conflict.country_code)
    );
  END IF;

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
  v_approver := COALESCE(
    NULLIF(pg_catalog.btrim(v_hero_meta ->> 'approvingHuman'), ''),
    CASE WHEN v_is_creator THEN format('Creator (%s)', v_caller_email) ELSE format('Country Super Admin %s (%s)', v_cc, v_caller_email) END
  );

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

  UPDATE public.recommendation_media_assets
  SET status = 'replaced', updated_at = v_now
  WHERE UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) = v_cc
    AND source_recommendation_key = v_source_id
    AND media_role = 'hero'
    AND status = 'attached'
    AND object_path <> v_hero_obj_path;

  SELECT id INTO v_hero_asset_id FROM public.recommendation_media_assets WHERE object_path = v_hero_obj_path LIMIT 1;
  IF FOUND THEN
    UPDATE public.recommendation_media_assets
    SET
      country_code = v_cc, source_recommendation_key = v_source_id, media_role = 'hero', gallery_sort_order = 0,
      sha256_hash = NULLIF(v_hero_sha, ''), alt_text = jsonb_build_object('en', v_alt_text, 'rawLicence', v_license),
      provenance_source = v_provenance, acquisition_method = v_mapped_acq, licence_type = v_mapped_licence,
      attribution_required = TRUE, attribution_text = v_attribution, creator_name = NULLIF(v_creator, ''),
      source_url = NULLIF(v_source_url, ''), verification_status = 'verified', status = 'attached',
      creator_approved_by = v_caller_id, creator_approved_at = v_now, approver_authority_scope = v_approver_scope,
      updated_at = v_now
    WHERE id = v_hero_asset_id;
  ELSE
    v_hero_asset_id := gen_random_uuid();
    INSERT INTO public.recommendation_media_assets (
      id, reserved_recommendation_id, destination_id, bucket_name, object_path,
      original_filename_safe, mime_type, file_size_bytes, status, alt_text,
      provenance_source, acquisition_method, licence_type, attribution_required,
      attribution_text, creator_name, source_url, verification_status, created_by,
      country_code, source_recommendation_key, media_role, gallery_sort_order,
      sha256_hash, creator_approved_by, creator_approved_at, approver_authority_scope
    ) VALUES (
      v_hero_asset_id, v_rec.id, v_dest_uuid, 'recommendation-media', v_hero_obj_path,
      left(regexp_replace(v_filename, '[^a-zA-Z0-9._-]', '_', 'g'), 100),
      'image/webp', LEAST(v_hero_size, 5242880), 'attached',
      jsonb_build_object('en', v_alt_text, 'rawLicence', v_license),
      v_provenance, v_mapped_acq, v_mapped_licence, TRUE, v_attribution,
      NULLIF(v_creator, ''), NULLIF(v_source_url, ''), 'verified', v_caller_id,
      v_cc, v_source_id, 'hero', 0, NULLIF(v_hero_sha, ''),
      v_caller_id, v_now, v_approver_scope
    );
  END IF;

  FOR v_gallery_item IN SELECT value FROM jsonb_array_elements(v_gallery_in) LOOP
    v_gal_idx := v_gal_idx + 1;
    v_gal_ref := pg_catalog.btrim(COALESCE(v_gallery_item ->> 'storageRef', ''));
    IF v_gal_ref NOT LIKE 'recommendation-media/%' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_GALLERY_STORAGE_REF', 'index', v_gal_idx);
    END IF;
    v_gal_obj_path := substring(v_gal_ref FROM length('recommendation-media/') + 1);
    v_gal_path_cc := idemo_internal.extract_canonical_media_country_code(v_gal_obj_path);
    IF v_gal_path_cc IS NULL OR v_gal_path_cc <> v_rec_cc OR LOWER(v_gal_obj_path) !~ ('^countries/' || v_cc_lower || '/[a-z0-9._-]+/gallery_[0-9]{1,3}_[a-f0-9]{8,64}\.webp$') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_GALLERY_STORAGE_REF', 'index', v_gal_idx);
    END IF;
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
        country_code = v_cc, source_recommendation_key = v_source_id, media_role = 'gallery',
        gallery_sort_order = COALESCE((v_gallery_item ->> 'sortOrder')::int, v_gal_idx),
        sha256_hash = NULLIF(v_gal_sha, ''), provenance_source = v_gal_prov, attribution_text = v_gal_attr,
        verification_status = 'verified', status = 'attached',
        creator_approved_by = v_caller_id, creator_approved_at = v_now, approver_authority_scope = v_approver_scope,
        updated_at = v_now
      WHERE id = v_gal_asset_id;
    ELSE
      v_gal_asset_id := gen_random_uuid();
      INSERT INTO public.recommendation_media_assets (
        id, reserved_recommendation_id, destination_id, bucket_name, object_path,
        original_filename_safe, mime_type, file_size_bytes, status, alt_text,
        provenance_source, acquisition_method, licence_type, attribution_required,
        attribution_text, creator_name, source_url, verification_status, created_by,
        country_code, source_recommendation_key, media_role, gallery_sort_order,
        sha256_hash, creator_approved_by, creator_approved_at, approver_authority_scope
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
        NULLIF(v_gal_sha, ''), v_caller_id, v_now, v_approver_scope
      );
    END IF;

    v_clean_gallery := v_clean_gallery || jsonb_build_array(
      jsonb_build_object(
        'assetId', v_gal_asset_id, 'storageRef', v_gal_ref,
        'sortOrder', COALESCE((v_gallery_item ->> 'sortOrder')::int, v_gal_idx),
        'licenseType', v_gal_license, 'provenanceSource', v_gal_prov, 'attributionText', v_gal_attr,
        'creatorName', COALESCE(v_gallery_item ->> 'creatorName', v_creator),
        'acquisitionMethod', COALESCE(v_gallery_item ->> 'acquisitionMethod', v_acquisition),
        'sourceUrl', COALESCE(v_gallery_item ->> 'sourceUrl', ''),
        'altTextEn', COALESCE(v_gallery_item ->> 'altTextEn', ''),
        'sourceFilename', COALESCE(v_gallery_item ->> 'sourceFilename', ''),
        'sha256', v_gal_sha, 'approvedBy', v_approver, 'approverAuthorityScope', v_approver_scope, 'approvedAt', v_now_iso
      )
    );
  END LOOP;

  v_new_ma := jsonb_build_object(
    'assetId', v_hero_asset_id, 'status', 'approved',
    'approvedImageUrl', v_hero_ref, 'privateStorageRef', v_hero_ref,
    'approvingHuman', v_approver, 'approverAuthUserId', v_caller_id,
    'approverAuthorityScope', v_approver_scope, 'creatorOnlyVerified', v_is_creator,
    'approvalTimestamp', v_now_iso, 'licenseType', v_license, 'provenanceSource', v_provenance,
    'attributionText', v_attribution, 'creatorName', v_creator, 'acquisitionMethod', v_acquisition,
    'sourceUrl', v_source_url, 'altTextEn', v_alt_text, 'sourceFilename', v_filename, 'sha256', v_hero_sha,
    'rightsVerified', TRUE, 'locationAccurate', TRUE, 'locationCountryCode', v_cc
  );

  IF COALESCE(v_rec.is_published, FALSE) = TRUE THEN
    v_new_meta := v_existing_meta || jsonb_build_object(
      'pendingRevision', COALESCE(v_existing_meta -> 'pendingRevision', '{}'::jsonb) || jsonb_build_object(
        'imageUrl', v_hero_ref, 'mediaApproval', v_new_ma, 'mediaGallery', v_clean_gallery,
        'stagedAt', v_now_iso, 'stagedBy', v_caller_id
      )
    );
    UPDATE public.recommendations SET metadata = v_new_meta, updated_at = v_now WHERE id = v_rec.id;
  ELSE
    v_new_meta := v_existing_meta || jsonb_build_object(
      'mediaApproval', v_new_ma, 'mediaGallery', v_clean_gallery,
      'mediaReviewStatus', 'HUMAN_APPROVED', 'mediaApprovedBy', v_approver,
      'mediaApprovedAuthorityScope', v_approver_scope, 'mediaApprovedAt', v_now_iso,
      'mediaLicense', v_license, 'mediaSource', v_provenance
    );

    v_eval := public.idemo_evaluate_single_rec_media_internal(
      v_cc, COALESCE(v_country.slug, v_cc_lower), COALESCE(v_country.name_en, v_cc),
      v_source_id, v_hero_ref, v_new_meta
    );

    IF COALESCE((v_eval ->> 'compliant')::boolean, FALSE) IS NOT TRUE THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', COALESCE(v_eval ->> 'issue_code', 'MEDIA_NON_COMPLIANT'),
        'message', COALESCE(v_eval ->> 'issue_summary', 'Media failed IDEMO compliance check.')
      );
    END IF;

    UPDATE public.recommendations
    SET image_url = v_hero_ref, metadata = v_new_meta, updated_at = v_now
    WHERE id = v_rec.id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_approver_scope,
    CASE WHEN v_is_creator THEN 'CREATOR_MEDIA_APPROVED' ELSE 'COUNTRY_SUPER_ADMIN_MEDIA_APPROVED' END,
    'recommendation', v_rec.id, 'success',
    jsonb_build_object(
      'country_code', v_cc, 'source_id', v_source_id, 'hero_asset_id', v_hero_asset_id,
      'hero_storage_ref', v_hero_ref, 'gallery_count', jsonb_array_length(v_clean_gallery),
      'staged_as_pending_revision', COALESCE(v_rec.is_published, FALSE),
      'replaced_previous', v_already_approved, 'approver_authority_scope', v_approver_scope
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'country_code', v_cc, 'source_id', v_source_id, 'hero_asset_id', v_hero_asset_id,
    'hero_storage_ref', v_hero_ref, 'gallery_count', jsonb_array_length(v_clean_gallery),
    'staged_as_pending_revision', COALESCE(v_rec.is_published, FALSE),
    'approver_authority_scope', v_approver_scope, 'approval_timestamp', v_now_iso
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_approve_recommendation_media_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_approve_recommendation_media_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_approve_recommendation_media_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN) TO authenticated, service_role;

-- ============================================================================
-- 7. RELEASE PIPELINE RPCs (PREPARE / FAIL / COMMIT / ROLLBACK)
--    - Initial activation / re-activation to LIVE: Global Creator ONLY.
--    - Already-LIVE non-test country updates & rollbacks: Global Creator OR
--      active assigned country_super_admin with BOTH
--      countries.allow_franchise_direct_publish = TRUE AND
--      studio_country_access.can_publish_public = TRUE.
--    - Synthetic test countries (is_test_country = TRUE, incl. ZZ): permanently
--      blocked for ALL roles including Creator.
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
  v_is_creator BOOLEAN := FALSE;
  v_is_csa BOOLEAN := FALSE;
  v_country RECORD;
  v_media JSONB;
  v_trans JSONB;
  v_roots_valid INT := 0;
  v_selected TEXT[];
  v_media_to_promote JSONB := '[]'::jsonb;
  v_rec RECORD;
  v_priv_ref TEXT;
  v_priv_obj_path TEXT;
  v_priv_path_cc TEXT;
  v_gal_item JSONB;
  v_gal_obj_path TEXT;
  v_gal_path_cc TEXT;
  v_release_id UUID;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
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

  v_is_creator := idemo_internal.user_is_creator(v_caller_id);
  v_is_csa := idemo_internal.user_is_country_super_admin(v_caller_id, v_cc);

  IF UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) <> 'LIVE' THEN
    IF NOT v_is_creator THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN_CREATOR_ACTIVATION_ONLY',
        'message', 'Initial country activation or re-activation to LIVE is exclusive to the verified Global IDEMO Creator.'
      );
    END IF;
  ELSE
    IF NOT idemo_internal.user_can_publish_live_country_release(v_caller_id, v_cc) THEN
      IF v_is_csa THEN
        RETURN jsonb_build_object(
          'success', FALSE,
          'error', 'FORBIDDEN_PUBLISH_ENTITLEMENT_REQUIRED',
          'message', 'Direct LIVE publishing requires both country franchise direct-publish entitlement and individual publish permission granted by the Creator.'
        );
      END IF;
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN_RELEASE_AUTHORITY_REQUIRED',
        'message', 'Only the verified Global IDEMO Creator or an explicitly publish-entitled Country Super Admin for this LIVE country may prepare releases.'
      );
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.destination_manifests
    WHERE country_code = v_cc AND package_version = v_ver AND status = 'published'
  ) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VERSION_ALREADY_PUBLISHED', 'message', format('Version %s is already published for %s.', v_ver, v_cc));
  END IF;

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

  FOR v_rec IN
    SELECT r.source_id, r.image_url, COALESCE(r.metadata, '{}'::jsonb) AS metadata
    FROM public.recommendations r
    WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
      AND r.source_id = ANY(v_selected)
    ORDER BY r.source_id ASC
  LOOP
    v_priv_ref := COALESCE(
      NULLIF(pg_catalog.btrim(v_rec.metadata -> 'pendingRevision' ->> 'imageUrl'), ''),
      NULLIF(pg_catalog.btrim(v_rec.image_url), ''),
      ''
    );

    IF v_priv_ref LIKE 'recommendation-media/%' THEN
      v_priv_obj_path := substring(v_priv_ref FROM length('recommendation-media/') + 1);
      v_priv_path_cc := idemo_internal.extract_canonical_media_country_code(v_priv_obj_path);
      IF v_priv_path_cc IS NULL OR v_priv_path_cc <> v_cc THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_OR_FOREIGN_STORAGE_PATH', 'source_id', v_rec.source_id);
      END IF;
      v_media_to_promote := v_media_to_promote || jsonb_build_array(
        jsonb_build_object(
          'source_id', v_rec.source_id,
          'role', 'hero',
          'private_object_path', v_priv_obj_path,
          'target_public_path', format('countries/%s/releases/%s/%s_hero.webp', LOWER(v_country.slug), v_ver, LOWER(regexp_replace(v_rec.source_id, '[^a-zA-Z0-9._-]+', '-', 'g')))
        )
      );
    END IF;

    IF jsonb_typeof(COALESCE(v_rec.metadata -> 'pendingRevision' -> 'mediaGallery', v_rec.metadata -> 'mediaGallery')) = 'array' THEN
      FOR v_gal_item IN SELECT value FROM jsonb_array_elements(COALESCE(v_rec.metadata -> 'pendingRevision' -> 'mediaGallery', v_rec.metadata -> 'mediaGallery')) LOOP
        IF COALESCE(v_gal_item ->> 'storageRef', '') LIKE 'recommendation-media/%' THEN
          v_gal_obj_path := substring((v_gal_item ->> 'storageRef') FROM length('recommendation-media/') + 1);
          v_gal_path_cc := idemo_internal.extract_canonical_media_country_code(v_gal_obj_path);
          IF v_gal_path_cc IS NULL OR v_gal_path_cc <> v_cc THEN
            RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_OR_FOREIGN_STORAGE_PATH', 'source_id', v_rec.source_id);
          END IF;
          v_media_to_promote := v_media_to_promote || jsonb_build_array(
            jsonb_build_object(
              'source_id', v_rec.source_id,
              'role', 'gallery',
              'sort_order', COALESCE((v_gal_item ->> 'sortOrder')::int, 1),
              'private_object_path', v_gal_obj_path,
              'target_public_path', format('countries/%s/releases/%s/%s_gallery_%s.webp', LOWER(v_country.slug), v_ver, LOWER(regexp_replace(v_rec.source_id, '[^a-zA-Z0-9._-]+', '-', 'g')), COALESCE((v_gal_item ->> 'sortOrder')::int, 1))
            )
          );
        END IF;
      END LOOP;
    END IF;
  END LOOP;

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
    'success', TRUE, 'release_id', v_release_id, 'country_code', v_cc,
    'destination_id', v_country.slug, 'package_version', v_ver,
    'selected_count', COALESCE(array_length(v_selected, 1), 0),
    'media_to_promote', v_media_to_promote,
    'actor_role', CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END
  );
END;
$$;

ALTER FUNCTION public.idemo_prepare_country_release_secure(TEXT, TEXT, TEXT, TEXT[], UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_prepare_country_release_secure(TEXT, TEXT, TEXT, TEXT[], UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_prepare_country_release_secure(TEXT, TEXT, TEXT, TEXT[], UUID) TO authenticated, service_role;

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
  v_is_creator BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  SELECT * INTO v_rel
  FROM public.destination_manifests
  WHERE id = p_release_id AND status = 'staging'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'STAGING_RELEASE_NOT_FOUND');
  END IF;

  v_is_creator := idemo_internal.user_is_creator(v_caller_id);
  IF NOT v_is_creator AND NOT idemo_internal.user_can_publish_live_country_release(v_caller_id, v_rel.country_code) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_RELEASE_AUTHORITY_REQUIRED');
  END IF;

  UPDATE public.destination_manifests
  SET status = 'failed', updated_at = timezone('utc'::text, now())
  WHERE id = v_rel.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END,
    'COUNTRY_RELEASE_FAILED_CLEANED', 'destination_manifest', v_rel.id, 'failure',
    jsonb_build_object('country_code', v_rel.country_code, 'package_version', v_rel.package_version, 'reason', left(COALESCE(p_error_reason, ''), 300))
  );

  RETURN jsonb_build_object('success', TRUE, 'release_id', v_rel.id, 'status', 'failed');
END;
$$;

ALTER FUNCTION public.idemo_mark_country_release_failed_secure(UUID, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_mark_country_release_failed_secure(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_mark_country_release_failed_secure(UUID, TEXT, UUID) TO authenticated, service_role;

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
  v_is_creator BOOLEAN := FALSE;
  v_is_csa BOOLEAN := FALSE;
  v_actor_role TEXT;
  v_rel RECORD;
  v_country RECORD;
  v_rec RECORD;
  v_promoted_entry JSONB;
  v_new_hero_url TEXT;
  v_new_meta JSONB;
  v_pending JSONB;
  v_gal_item JSONB;
  v_new_gal JSONB;
  v_gal_public_url TEXT;
  v_snap_recs JSONB := '[]'::jsonb;
  v_snap_cols JSONB := '[]'::jsonb;
  v_payload_snapshot JSONB;
  v_computed_sha TEXT;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_activated_now BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  SELECT * INTO v_rel
  FROM public.destination_manifests
  WHERE id = p_release_id AND UPPER(pg_catalog.btrim(country_code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND OR v_rel.status <> 'staging' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'STAGING_RELEASE_NOT_FOUND');
  END IF;

  SELECT * INTO v_country FROM public.countries WHERE code = v_cc FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;
  IF COALESCE(v_country.is_test_country, FALSE) = TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'TEST_COUNTRY_LIVE_BLOCKED');
  END IF;

  v_is_creator := idemo_internal.user_is_creator(v_caller_id);
  v_is_csa := idemo_internal.user_is_country_super_admin(v_caller_id, v_cc);

  IF UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) <> 'LIVE' THEN
    IF NOT v_is_creator THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN_CREATOR_ACTIVATION_ONLY',
        'message', 'Initial country activation or re-activation to LIVE is exclusive to the verified Global IDEMO Creator.'
      );
    END IF;
  ELSE
    IF NOT idemo_internal.user_can_publish_live_country_release(v_caller_id, v_cc) THEN
      IF v_is_csa THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_PUBLISH_ENTITLEMENT_REQUIRED');
      END IF;
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_RELEASE_AUTHORITY_REQUIRED');
    END IF;
  END IF;

  v_actor_role := CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END;

  FOR v_rec IN
    SELECT * FROM public.recommendations r
    WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
      AND r.source_id = ANY(v_rel.selected_source_ids)
    ORDER BY r.source_id ASC
    FOR UPDATE
  LOOP
    v_new_meta := COALESCE(v_rec.metadata, '{}'::jsonb);
    v_pending := CASE WHEN jsonb_typeof(v_new_meta -> 'pendingRevision') = 'object' THEN v_new_meta -> 'pendingRevision' ELSE NULL END;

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

    IF v_new_hero_url LIKE 'recommendation-media/%' THEN
      RAISE EXCEPTION 'UNPROMOTED_PRIVATE_MEDIA: Recommendation % still references private recommendation-media storage.', v_rec.source_id;
    END IF;

    IF jsonb_typeof(v_new_meta -> 'mediaApproval') = 'object' AND v_new_hero_url <> '' THEN
      v_new_meta := jsonb_set(v_new_meta, '{mediaApproval,approvedImageUrl}', to_jsonb(v_new_hero_url));
      v_new_meta := jsonb_set(v_new_meta, '{mediaApproval,publicCdnUrl}', to_jsonb(v_new_hero_url));
    END IF;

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

  IF v_is_creator AND COALESCE(p_activate_country, TRUE) = TRUE AND UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) <> 'LIVE' THEN
    UPDATE public.countries SET public_launch_status = 'LIVE', updated_at = v_now WHERE code = v_cc;
    v_activated_now := TRUE;
  END IF;

  v_payload_snapshot := jsonb_build_object(
    'country_code', v_cc, 'package_version', v_rel.package_version,
    'recommendations', v_snap_recs, 'collections', v_snap_cols
  );
  v_computed_sha := COALESCE(NULLIF(pg_catalog.btrim(p_sha256), ''), md5(v_payload_snapshot::text));

  UPDATE public.destination_manifests
  SET status = 'superseded', updated_at = v_now
  WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc AND status = 'published' AND id <> v_rel.id;

  UPDATE public.destination_manifests
  SET
    status = 'published', sha256 = v_computed_sha, package_size_bytes = octet_length(v_payload_snapshot::text),
    item_count = jsonb_build_object('recommendations', jsonb_array_length(v_snap_recs), 'collections', jsonb_array_length(v_snap_cols), 'partners', 0),
    promoted_media_paths = COALESCE(p_promoted_paths, ARRAY[]::TEXT[]), payload_snapshot = v_payload_snapshot,
    published_by = v_caller_id, published_at = v_now, updated_at = v_now
  WHERE id = v_rel.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_actor_role, 'COUNTRY_RELEASE_PUBLISHED', 'destination_manifest', v_rel.id, 'success',
    jsonb_build_object(
      'country_code', v_cc, 'package_version', v_rel.package_version,
      'recommendations_published', jsonb_array_length(v_snap_recs),
      'activated_live', v_activated_now, 'approver_authority_scope', v_actor_role, 'sha256', v_computed_sha
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'release_id', v_rel.id, 'country_code', v_cc, 'package_version', v_rel.package_version,
    'sha256', v_computed_sha, 'recommendations_published', jsonb_array_length(v_snap_recs),
    'public_launch_status', CASE WHEN v_activated_now THEN 'LIVE' ELSE v_country.public_launch_status END,
    'actor_role', v_actor_role, 'published_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_commit_country_release_secure(TEXT, UUID, JSONB, TEXT[], TEXT, BOOLEAN, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_commit_country_release_secure(TEXT, UUID, JSONB, TEXT[], TEXT, BOOLEAN, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_commit_country_release_secure(TEXT, UUID, JSONB, TEXT[], TEXT, BOOLEAN, UUID) TO authenticated, service_role;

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
  v_is_creator BOOLEAN := FALSE;
  v_is_csa BOOLEAN := FALSE;
  v_actor_role TEXT;
  v_country RECORD;
  v_current RECORD;
  v_target RECORD;
  v_snap_item JSONB;
  v_target_source_ids TEXT[] := ARRAY[]::TEXT[];
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  SELECT * INTO v_country FROM public.countries WHERE code = v_cc FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;
  IF COALESCE(v_country.is_test_country, FALSE) = TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'TEST_COUNTRY_LIVE_BLOCKED');
  END IF;

  v_is_creator := idemo_internal.user_is_creator(v_caller_id);
  v_is_csa := idemo_internal.user_is_country_super_admin(v_caller_id, v_cc);

  IF UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) <> 'LIVE' THEN
    IF NOT v_is_creator THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ACTIVATION_ONLY');
    END IF;
  ELSE
    IF NOT idemo_internal.user_can_publish_live_country_release(v_caller_id, v_cc) THEN
      IF v_is_csa THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_PUBLISH_ENTITLEMENT_REQUIRED');
      END IF;
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_RELEASE_AUTHORITY_REQUIRED');
    END IF;
  END IF;

  v_actor_role := CASE WHEN v_is_creator THEN 'creator' ELSE 'country_super_admin' END;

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
    WHERE id = p_target_release_id AND UPPER(pg_catalog.btrim(country_code)) = v_cc AND status = 'superseded'
    FOR UPDATE;
  ELSE
    SELECT * INTO v_target
    FROM public.destination_manifests
    WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc AND status = 'superseded' AND id <> v_current.id
    ORDER BY published_at DESC NULLS LAST
    LIMIT 1
    FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NO_PREVIOUS_RELEASE_FOR_ROLLBACK');
  END IF;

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
    v_caller_id, v_actor_role, 'COUNTRY_RELEASE_ROLLED_BACK', 'destination_manifest', v_target.id, 'success',
    jsonb_build_object(
      'country_code', v_cc, 'from_version', v_current.package_version, 'restored_version', v_target.package_version,
      'restored_count', COALESCE(array_length(v_target_source_ids, 1), 0),
      'reason', left(COALESCE(p_reason, 'Authorized release rollback'), 300)
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'country_code', v_cc, 'rolled_back_version', v_current.package_version,
    'restored_release_id', v_target.id, 'restored_version', v_target.package_version,
    'restored_recommendations_count', COALESCE(array_length(v_target_source_ids, 1), 0),
    'actor_role', v_actor_role
  );
END;
$$;

ALTER FUNCTION public.idemo_rollback_country_release_secure(TEXT, UUID, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_rollback_country_release_secure(TEXT, UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_rollback_country_release_secure(TEXT, UUID, TEXT, UUID) TO authenticated, service_role;

-- ============================================================================
-- 8A. COUNTRY SETUP, PRESENTATION CONFIG & DRAFT IMPORT RPCs (GOVERNANCE 1.3)
--     - New country creation (INSERT): Global Creator ONLY.
--     - Existing country updates & draft imports: Creator, global Super Admin,
--       OR assigned active Country Super Admin for that country.
-- ============================================================================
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

  v_slug := LOWER(regexp_replace(pg_catalog.btrim(COALESCE(NULLIF(p_country ->> 'slug', ''), v_name_en)), '[^a-z0-9]+', '-', 'g'));
  v_slug := pg_catalog.btrim(v_slug, '-');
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

    UPDATE public.countries
    SET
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
      'country_code', v_code, 'created_country', v_created_country,
      'service_areas_created', v_sa_created, 'service_areas_updated', v_sa_updated, 'is_test_country', v_is_test
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'country_code', v_code, 'created_country', v_created_country,
    'public_launch_status', COALESCE(v_existing.public_launch_status, 'STUDIO_DRAFT'),
    'service_areas_created', v_sa_created, 'service_areas_updated', v_sa_updated, 'service_areas', v_saved_areas
  );
END;
$$;

ALTER FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) TO authenticated, service_role;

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
  v_actor_role TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_COUNTRY_ADMIN_REQUIRED');
  END IF;

  SELECT code, config INTO v_existing FROM public.countries WHERE code = v_cc FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;

  IF NULLIF(pg_catalog.btrim(COALESCE(v_patch ->> 'wheelImage', '')), '') IS NOT NULL THEN
    IF LOWER(v_patch ->> 'wheelImage') ~ '^(javascript:|data:|vbscript:|file:)' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNSAFE_ARTWORK_URL');
    END IF;
  END IF;

  v_merged := COALESCE(v_existing.config, '{}'::jsonb) || (v_patch - 'teamInvitations');
  UPDATE public.countries SET config = v_merged, updated_at = timezone('utc'::text, now()) WHERE code = v_cc;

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

  v_actor_role := CASE
    WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator'
    WHEN idemo_internal.user_is_country_super_admin(v_caller_id, v_cc) THEN 'country_super_admin'
    ELSE 'super_admin'
  END;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_actor_role, 'COUNTRY_PRESENTATION_CONFIG_UPDATED', 'country',
    idemo_internal.country_audit_resource_uuid(v_cc), 'success',
    jsonb_build_object(
      'country_code', v_cc,
      'updated_keys', (SELECT COALESCE(jsonb_agg(k), '[]'::jsonb) FROM jsonb_object_keys(v_patch) k),
      'private_escapes_enabled', p_private_escapes_enabled
    )
  );

  RETURN jsonb_build_object('success', TRUE, 'country_code', v_cc, 'config', v_merged);
END;
$$;

ALTER FUNCTION public.idemo_update_country_presentation_config_secure(TEXT, JSONB, BOOLEAN) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_update_country_presentation_config_secure(TEXT, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_update_country_presentation_config_secure(TEXT, JSONB, BOOLEAN) TO authenticated, service_role;

-- ============================================================================
-- 8B. COUNTRY DRAFT IMPORT PREVIEW & APPLY RPCs (GOVERNANCE 1.3)
--     Authorized via idemo_internal.user_can_admin_country(v_caller_id, v_cc).
--     Preserves all 2A.3b/2A.3-hotfix validations, 7-language checks, ROOTS
--     integrity, and Principle 40 media protection identically.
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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_mode TEXT := LOWER(pg_catalog.btrim(COALESCE(p_import_mode, 'single_test')));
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

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'valid', FALSE, 'error', 'INVALID_COUNTRY_CODE',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_COUNTRY_CODE', 'message', 'Target country_code must be uppercase ISO code'))
    );
  END IF;

  IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  IF v_mode NOT IN ('single_test', 'full_30', 'patch_draft') THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'valid', FALSE, 'error', 'INVALID_IMPORT_MODE',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_IMPORT_MODE', 'message', 'import_mode must be single_test, full_30, or patch_draft'))
    );
  END IF;

  SELECT c.code, c.slug, c.name_en, c.public_launch_status, COALESCE(c.is_test_country, FALSE) AS is_test_country, COALESCE(c.config, '{}'::jsonb) AS config
  INTO v_country
  FROM public.countries c
  WHERE c.code = v_cc;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'valid', FALSE, 'error', 'COUNTRY_NOT_REGISTERED',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'COUNTRY_NOT_REGISTERED', 'message', format('Country %s is not registered in public.countries', v_cc)))
    );
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'valid', FALSE, 'error', 'INVALID_PAYLOAD',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_PAYLOAD', 'message', 'Payload must be a JSON object'))
    );
  END IF;

  IF p_payload ?| ARRAY['members', 'team', 'studioTeam', 'studio_team', 'credentials', 'passwords'] THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'code', 'TEAM_CONFIG_MUST_BE_SEPARATE',
      'message', 'Studio team onboarding configuration must remain separate from editorial JSON files (use IDEMO-country-team-v1)'
    ));
  END IF;

  v_format := pg_catalog.btrim(COALESCE(p_payload ->> 'format', ''));
  v_payload_cc := UPPER(pg_catalog.btrim(COALESCE(p_payload ->> 'countryCode', '')));
  v_payload_mode := LOWER(pg_catalog.btrim(COALESCE(p_payload ->> 'mode', '')));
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
      'success', TRUE, 'valid', FALSE, 'country_code', v_cc, 'import_mode', v_mode,
      'summary', jsonb_build_object('total', 0, 'to_create', 0, 'to_update', 0, 'roots_count', 0, 'languages_complete_count', 0),
      'blocking_errors', v_blocking, 'review_warnings', v_warnings, 'items', '[]'::jsonb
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
    v_key := pg_catalog.btrim(COALESCE(v_item ->> 'key', ''));
    v_is_roots := (jsonb_typeof(v_item -> 'mandatoryRoots') = 'boolean' AND (v_item ->> 'mandatoryRoots')::boolean IS TRUE);
    v_pillar := UPPER(pg_catalog.btrim(COALESCE(v_item ->> 'pillar', '')));
    v_category := pg_catalog.btrim(COALESCE(v_item ->> 'category', ''));
    v_sa_code := pg_catalog.btrim(COALESCE(v_item ->> 'serviceAreaId', ''));
    v_en := COALESCE(v_item -> 'translations' -> 'en', '{}'::jsonb);
    v_title := pg_catalog.btrim(COALESCE(v_en ->> 'title', ''));
    v_short := pg_catalog.btrim(COALESCE(v_en ->> 'shortDescription', ''));

    IF v_is_roots THEN
      v_roots_count := v_roots_count + 1;
      IF v_key <> '' THEN v_incoming_roots_keys := array_append(v_incoming_roots_keys, v_key); END IF;
    ELSIF v_key <> '' THEN
      v_incoming_non_roots_keys := array_append(v_incoming_non_roots_keys, v_key);
    END IF;

    IF v_item ?| ARRAY['is_published', 'isPublished', 'image_url', 'imageUrl', 'mediaApproval', 'media_approval', 'autoApproveMedia', 'auto_approve_media'] THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'index', v_idx, 'key', v_key, 'code', 'FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE',
        'message', 'Draft JSON may never set publication state, image_url, or human mediaApproval directly'
      ));
    END IF;

    IF v_key = '' OR v_key !~ ('^' || v_cc || '-[A-Za-z0-9_-]+$') THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_KEY_PREFIX', 'message', format('Key "%s" must start with "%s-"', v_key, v_cc)));
    ELSIF v_key = ANY(v_seen_keys) THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'DUPLICATE_KEY_IN_PAYLOAD', 'message', format('Duplicate key "%s" in payload', v_key)));
    ELSE
      v_seen_keys := array_append(v_seen_keys, v_key);
    END IF;

    IF v_title = '' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_TITLE_EN', 'message', 'translations.en.title is required'));
    END IF;
    IF v_short = '' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_SHORT_DESC_EN', 'message', 'translations.en.shortDescription is required'));
    END IF;
    IF v_category = '' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_CATEGORY', 'message', 'category is required'));
    END IF;

    v_sa_id := NULL;
    IF v_sa_code = '' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'MISSING_SERVICE_AREA', 'message', 'serviceAreaId is required'));
    ELSE
      SELECT sa.id INTO v_sa_id FROM public.service_areas sa
      WHERE sa.country_code = v_cc AND (sa.code = v_sa_code OR sa.id::text = v_sa_code) LIMIT 1;
      IF v_sa_id IS NULL THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'UNKNOWN_SERVICE_AREA', 'message', format('serviceAreaId "%s" not found in country %s', v_sa_code, v_cc)));
      END IF;
    END IF;

    v_lat := NULL; v_lng := NULL;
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
          IF v_lat < (v_bounds ->> 'minLat')::double precision OR v_lat > (v_bounds ->> 'maxLat')::double precision
             OR v_lng < (v_bounds ->> 'minLng')::double precision OR v_lng > (v_bounds ->> 'maxLng')::double precision THEN
            v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'COORDINATES_OUT_OF_COUNTRY_BOUNDS', 'message', format('Coordinates (%s, %s) outside %s bounds', v_lat, v_lng, v_cc)));
          END IF;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_COORDINATES', 'message', 'coordinates.lat/lng must be numeric'));
      END;
    END IF;

    v_media_arr := v_item -> 'media';
    IF v_media_arr IS NULL OR jsonb_typeof(v_media_arr) <> 'array' OR jsonb_array_length(v_media_arr) = 0 THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'PENDING_HUMAN_MEDIA_APPROVAL', 'message', 'No media candidates supplied; human media approval required before publication (Principle 40)'));
    ELSE
      FOR v_media_item IN SELECT value FROM jsonb_array_elements(v_media_arr) LOOP
        IF jsonb_typeof(v_media_item) <> 'object' THEN
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_MEDIA_CANDIDATE', 'message', 'Each media candidate must be an object'));
          CONTINUE;
        END IF;
        v_media_url := pg_catalog.btrim(COALESCE(v_media_item ->> 'url', ''));
        IF v_media_url = '' OR v_media_url LIKE '%..%' OR (v_media_url !~ '^https://[^[:space:]]+$' AND v_media_url !~ '^/assets/[A-Za-z0-9_./-]+$') THEN
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_MEDIA_CANDIDATE_URL', 'message', format('Unsafe or malformed media candidate URL for %s (must be https:// or /assets/...)', v_key)));
        END IF;
        v_acq_method := LOWER(pg_catalog.btrim(COALESCE(v_media_item ->> 'acquisitionMethod', '')));
        IF v_acq_method <> '' AND v_acq_method NOT IN ('original', 'commissioned', 'partner_supplied', 'licensed', 'public_domain', 'tourism_board') THEN
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'INVALID_MEDIA_ACQUISITION_METHOD', 'message', format('Unsupported acquisitionMethod "%s" for %s', v_acq_method, v_key)));
        END IF;
      END LOOP;
    END IF;

    v_missing_langs := ARRAY[]::TEXT[];
    FOREACH v_lang IN ARRAY v_canonical_langs LOOP
      v_lang_entry := COALESCE(v_item -> 'translations' -> v_lang, '{}'::jsonb);
      IF pg_catalog.btrim(COALESCE(v_lang_entry ->> 'title', '')) = '' OR pg_catalog.btrim(COALESCE(v_lang_entry ->> 'shortDescription', '')) = '' THEN
        v_missing_langs := array_append(v_missing_langs, v_lang);
      END IF;
    END LOOP;
    IF cardinality(v_missing_langs) = 0 THEN
      v_lang_complete_count := v_lang_complete_count + 1;
    ELSE
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
        'key', v_key, 'code', 'INCOMPLETE_TRANSLATION_COVERAGE', 'missing_languages', to_jsonb(v_missing_langs),
        'message', format('Missing complete title/shortDescription for languages: %s', array_to_string(v_missing_langs, ','))
      ));
    END IF;

    IF (v_item ->> 'coordinateX') IS NULL OR (v_item ->> 'coordinateY') IS NULL THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'MISSING_MOOD_ORBIT_COORDINATES', 'message', 'coordinateX/coordinateY omitted; category fallback will be used in draft preview'));
    END IF;
    IF (v_item -> 'energy') IS NULL OR (v_item -> 'urbanity') IS NULL OR (v_item -> 'nature') IS NULL THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object('key', v_key, 'code', 'MISSING_SENSORY_CALIBRATION', 'message', 'Sensory attributes omitted; default draft preview calibration applies'));
    END IF;

    v_action := 'create';
    IF v_key <> '' THEN
      SELECT r.id, r.country_code, r.is_published, r.image_url, r.metadata INTO v_existing
      FROM public.recommendations r WHERE r.source_id = v_key;
      IF FOUND THEN
        IF UPPER(pg_catalog.btrim(COALESCE(v_existing.country_code, ''))) <> v_cc THEN
          v_action := 'blocked_collision';
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'CROSS_COUNTRY_KEY_COLLISION', 'message', format('Key "%s" already exists under country %s', v_key, v_existing.country_code)));
        ELSIF v_existing.is_published = TRUE THEN
          v_action := 'blocked_published';
          v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'key', v_key, 'code', 'PUBLISHED_RECORD_PROTECTED', 'message', format('Draft import cannot overwrite published recommendation "%s"', v_key)));
        ELSE
          v_action := 'update_draft';
          v_to_update := v_to_update + 1;
        END IF;
      ELSE
        v_to_create := v_to_create + 1;
      END IF;
    END IF;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'key', v_key, 'action', v_action, 'mandatoryRoots', v_is_roots, 'pillar', NULLIF(v_pillar, ''),
      'serviceAreaId', v_sa_code, 'resolvedServiceAreaUuid', v_sa_id, 'allSevenLanguagesComplete', (cardinality(v_missing_langs) = 0)
    ));
  END LOOP;

  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT k FROM (
        SELECT r.source_id AS k FROM public.recommendations r
        WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
          AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
          AND r.source_id ~ ('^' || v_cc || '-[A-Za-z0-9_-]+$')
          AND NOT (r.source_id = ANY(v_incoming_non_roots_keys))
        UNION
        SELECT ik AS k FROM unnest(v_incoming_roots_keys) AS ik
        WHERE ik ~ ('^' || v_cc || '-[A-Za-z0-9_-]+$')
      ) sub ORDER BY k ASC
    ), ARRAY[]::TEXT[]
  ) INTO v_resulting_roots_keys;

  IF v_existing_col.id IS NOT NULL THEN
    IF UPPER(pg_catalog.btrim(COALESCE(v_existing_col.country_code, ''))) <> v_cc
       AND (v_roots_count > 0 OR cardinality(v_resulting_roots_keys) > 0) THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'CROSS_COUNTRY_COLLECTION_COLLISION', 'message', format('Collection %s belongs to country %s', v_roots_col_id, v_existing_col.country_code)));
    ELSIF v_existing_col.is_published = TRUE
          AND (v_roots_count > 0 OR v_resulting_roots_keys IS DISTINCT FROM COALESCE(v_existing_col.recommendation_ids, ARRAY[]::TEXT[])) THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'PUBLISHED_COLLECTION_PROTECTED', 'message', format('Draft import cannot overwrite published ROOTS collection "%s"', v_roots_col_id)));
    END IF;
  END IF;

  IF v_mode = 'single_test' THEN
    IF v_roots_count < 1 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'MISSING_MANDATORY_ROOTS', 'message', 'single_test mode requires at least 1 mandatory ROOTS recommendation'));
    END IF;
    IF cardinality(v_resulting_roots_keys) > 5 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'ROOTS_COUNT_EXCEEDS_5', 'message', format('Country %s cannot exceed 5 distinct mandatory ROOTS recommendations (resulting count: %s)', v_cc, cardinality(v_resulting_roots_keys))));
    END IF;
  ELSIF v_mode = 'patch_draft' THEN
    IF v_total >= 30 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'PATCH_DRAFT_TOO_LARGE', 'message', 'patch_draft mode supports 1..29 targeted updates; use full_30 for complete 30-item country packages'));
    END IF;
    IF cardinality(v_resulting_roots_keys) > 5 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'ROOTS_COUNT_EXCEEDS_5', 'message', format('Patch would leave country %s with %s distinct mandatory ROOTS recommendations (maximum 5 allowed in EC-%s-ROOTS)', v_cc, cardinality(v_resulting_roots_keys), v_cc)));
    END IF;
  ELSIF v_mode = 'full_30' THEN
    IF v_total <> 30 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'EXPECTED_30_RECOMMENDATIONS', 'message', format('full_30 mode requires exactly 30 recommendations, got %s', v_total)));
    END IF;
    IF v_roots_count <> 5 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'EXPECTED_5_MANDATORY_ROOTS', 'message', format('full_30 mode requires exactly 5 mandatory ROOTS recommendations, got %s', v_roots_count)));
    END IF;
    IF cardinality(v_resulting_roots_keys) <> 5 AND v_roots_count = 5 THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'EXISTING_EXTRA_MANDATORY_ROOTS', 'message', format('Country %s would have %s distinct mandatory ROOTS recommendations after import; EC-%s-ROOTS must contain exactly 5 distinct mandatory ROOTS keys', v_cc, cardinality(v_resulting_roots_keys), v_cc)));
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE, 'valid', (jsonb_array_length(v_blocking) = 0), 'country_code', v_cc, 'import_mode', v_mode,
    'roots_collection_id', CASE WHEN cardinality(v_resulting_roots_keys) > 0 THEN v_roots_col_id ELSE NULL END,
    'summary', jsonb_build_object('total', v_total, 'to_create', v_to_create, 'to_update', v_to_update, 'roots_count', v_roots_count, 'languages_complete_count', v_lang_complete_count),
    'blocking_errors', v_blocking, 'review_warnings', v_warnings, 'items', v_items
  );
END;
$$;

ALTER FUNCTION public.idemo_preview_country_draft_import_secure(TEXT, JSONB, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_preview_country_draft_import_secure(TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_preview_country_draft_import_secure(TEXT, JSONB, TEXT) TO authenticated, service_role;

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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_mode TEXT := LOWER(pg_catalog.btrim(COALESCE(p_import_mode, 'single_test')));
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
  v_actor_role TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  v_preview := public.idemo_preview_country_draft_import_secure(v_cc, p_payload, v_mode);
  IF COALESCE((v_preview ->> 'success')::boolean, FALSE) IS NOT TRUE THEN
    RETURN v_preview;
  END IF;
  IF COALESCE((v_preview ->> 'valid')::boolean, FALSE) IS NOT TRUE THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'applied', FALSE, 'error', 'VALIDATION_FAILED', 'country_code', v_cc,
      'blocking_errors', v_preview -> 'blocking_errors', 'review_warnings', v_preview -> 'review_warnings'
    );
  END IF;

  SELECT c.code, c.slug, c.name_en, COALESCE(c.config, '{}'::jsonb) AS config INTO v_country FROM public.countries c WHERE c.code = v_cc;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_payload -> 'recommendations') LOOP
    v_key := pg_catalog.btrim(v_item ->> 'key');
    v_sa_code := pg_catalog.btrim(v_item ->> 'serviceAreaId');

    SELECT sa.id INTO v_sa_id FROM public.service_areas sa
    WHERE sa.country_code = v_cc AND (sa.code = v_sa_code OR sa.id::text = v_sa_code) LIMIT 1;

    v_is_roots := (jsonb_typeof(v_item -> 'mandatoryRoots') = 'boolean' AND (v_item ->> 'mandatoryRoots')::boolean IS TRUE);
    IF v_is_roots THEN v_roots_keys := array_append(v_roots_keys, v_key); END IF;

    v_duration_mins := CASE WHEN (v_item ->> 'recommendedVisitDuration') ~ '^\d+$' THEN (v_item ->> 'recommendedVisitDuration')::int ELSE NULL END;
    v_duration_label := COALESCE(
      NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'duration', '')), ''),
      CASE
        WHEN v_duration_mins IS NOT NULL AND v_duration_mins >= 60 AND (v_duration_mins % 60) = 0
          THEN (v_duration_mins / 60)::text || CASE WHEN v_duration_mins = 60 THEN ' hour' ELSE ' hours' END
        WHEN v_duration_mins IS NOT NULL THEN v_duration_mins::text || ' min'
        ELSE '2 hours'
      END
    );

    v_travel_mins := CASE WHEN (v_item ->> 'travelTimeMinutes') ~ '^\d+$' THEN (v_item ->> 'travelTimeMinutes')::int ELSE NULL END;
    v_travel_origin := NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'travelOrigin', '')), '');
    v_travel_label := COALESCE(
      NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'travelTime', '')), ''),
      CASE
        WHEN v_travel_mins IS NOT NULL AND v_travel_origin IS NOT NULL THEN '~' || v_travel_mins::text || ' min from ' || v_travel_origin
        WHEN v_travel_mins IS NOT NULL THEN '~' || v_travel_mins::text || ' min'
        ELSE NULL
      END
    );

    v_coord_x := CASE WHEN (v_item ->> 'coordinateX') IS NOT NULL AND pg_catalog.btrim(v_item ->> 'coordinateX') <> '' THEN (v_item ->> 'coordinateX')::double precision ELSE NULL END;
    v_coord_y := CASE WHEN (v_item ->> 'coordinateY') IS NOT NULL AND pg_catalog.btrim(v_item ->> 'coordinateY') <> '' THEN (v_item ->> 'coordinateY')::double precision ELSE NULL END;

    IF v_item -> 'moods' IS NOT NULL AND jsonb_typeof(v_item -> 'moods') = 'array' THEN
      SELECT ARRAY(SELECT jsonb_array_elements_text(v_item -> 'moods')) INTO v_moods;
    ELSE
      v_moods := NULL;
    END IF;

    v_new_meta := jsonb_strip_nulls(jsonb_build_object(
      'mandatoryRoots', v_is_roots, 'pillar', NULLIF(UPPER(pg_catalog.btrim(COALESCE(v_item ->> 'pillar', ''))), ''),
      'recommendedVisitDuration', v_duration_mins, 'travelOrigin', v_travel_origin,
      'seasonality', CASE WHEN LOWER(pg_catalog.btrim(COALESCE(v_item ->> 'seasonality', ''))) = 'year-round' THEN 'all' ELSE NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'seasonality', '')), '') END,
      'practicalInfo', CASE WHEN jsonb_typeof(v_item -> 'practicalInfo') = 'object' THEN v_item -> 'practicalInfo' ELSE NULL END,
      'website', NULLIF(pg_catalog.btrim(COALESCE(v_item -> 'practicalInfo' ->> 'website', '')), ''),
      'energy', CASE WHEN jsonb_typeof(v_item -> 'energy') = 'number' THEN v_item -> 'energy' ELSE NULL END,
      'social', CASE WHEN jsonb_typeof(v_item -> 'social') = 'number' THEN v_item -> 'social' ELSE NULL END,
      'luxury', CASE WHEN jsonb_typeof(v_item -> 'luxury') = 'number' THEN v_item -> 'luxury' ELSE NULL END,
      'urbanity', CASE WHEN jsonb_typeof(v_item -> 'urbanity') = 'number' THEN v_item -> 'urbanity' ELSE NULL END,
      'nature', CASE WHEN jsonb_typeof(v_item -> 'nature') = 'number' THEN v_item -> 'nature' ELSE NULL END,
      'weatherDependency', CASE WHEN jsonb_typeof(v_item -> 'weatherDependency') = 'number' THEN v_item -> 'weatherDependency' WHEN NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'weatherDependency', '')), '') IS NOT NULL THEN to_jsonb(pg_catalog.btrim(v_item ->> 'weatherDependency')) ELSE NULL END,
      'budgetLevel', NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'budgetLevel', '')), ''),
      'familySuitability', CASE WHEN jsonb_typeof(v_item -> 'familySuitability') = 'boolean' THEN v_item -> 'familySuitability' ELSE NULL END,
      'accessibility', CASE WHEN jsonb_typeof(v_item -> 'accessibility') = 'boolean' THEN v_item -> 'accessibility' ELSE NULL END,
      'premiumLevel', NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'premiumLevel', '')), ''),
      'mediaReviewStatus', 'PENDING_HUMAN_MEDIA_APPROVAL',
      'draft_import', jsonb_build_object(
        'format', 'IDEMO-country-draft-v1', 'batchId', v_batch_id, 'importedBy', v_caller_id,
        'importedAt', timezone('utc'::text, now()), 'humanityConnection', v_item -> 'humanityConnection',
        'sources', v_item -> 'sources', 'checkedOn', v_item -> 'checkedOn', 'editorialBrief', v_item -> 'editorialBrief',
        'reviewWarnings', COALESCE(v_item -> 'reviewWarnings', '[]'::jsonb), 'mediaCandidates', COALESCE(v_item -> 'media', '[]'::jsonb)
      )
    ));

    SELECT r.id, r.country_code, r.is_published, r.image_url, r.metadata, r.translations
    INTO v_existing FROM public.recommendations r WHERE r.source_id = v_key FOR UPDATE;

    IF FOUND THEN
      IF v_existing.is_published = TRUE THEN
        RAISE EXCEPTION 'PUBLISHED_RECORD_PROTECTED: Cannot overwrite published recommendation %', v_key;
      END IF;
      IF UPPER(pg_catalog.btrim(COALESCE(v_existing.country_code, ''))) <> v_cc THEN
        RAISE EXCEPTION 'CROSS_COUNTRY_KEY_COLLISION: Key % belongs to %', v_key, v_existing.country_code;
      END IF;

      v_merged_translations := COALESCE(v_existing.translations, '{}'::jsonb) || COALESCE(v_item -> 'translations', '{}'::jsonb);
      v_en := COALESCE(v_merged_translations -> 'en', '{}'::jsonb);
      v_sr := COALESCE(v_merged_translations -> 'sr', '{}'::jsonb);

      v_existing_meta := COALESCE(v_existing.metadata, '{}'::jsonb);
      v_preserved_image := v_existing.image_url;
      v_preserved_media_approval := v_existing_meta -> 'mediaApproval';
      v_preserved_editorial_decision := v_existing_meta -> 'editorialDecision';

      IF v_preserved_media_approval IS NOT NULL THEN
        v_new_meta := v_new_meta || jsonb_build_object('mediaApproval', v_preserved_media_approval, 'mediaReviewStatus', COALESCE(v_existing_meta ->> 'mediaReviewStatus', 'HUMAN_APPROVED'));
      END IF;
      IF v_preserved_editorial_decision IS NOT NULL THEN
        v_new_meta := v_new_meta || jsonb_build_object('editorialDecision', v_preserved_editorial_decision);
      END IF;

      UPDATE public.recommendations
      SET
        service_area_id = v_sa_id, title_en = pg_catalog.btrim(v_en ->> 'title'),
        title_sr = COALESCE(NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'title', '')), ''), pg_catalog.btrim(v_en ->> 'title')),
        category = pg_catalog.btrim(v_item ->> 'category'), short_description_en = pg_catalog.btrim(v_en ->> 'shortDescription'),
        short_description_sr = NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'shortDescription', '')), ''),
        long_description_en = NULLIF(pg_catalog.btrim(COALESCE(v_en ->> 'longDescription', '')), ''),
        long_description_sr = NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'longDescription', '')), ''),
        image_url = v_preserved_image, duration = v_duration_label, travel_time = v_travel_label, travel_time_minutes = v_travel_mins,
        location_en = NULLIF(pg_catalog.btrim(COALESCE(v_en ->> 'location', '')), ''),
        location_sr = NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'location', '')), ''),
        estimated_cost = NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'estimatedCost', '')), ''),
        preferred_transport = NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'preferredTransport', '')), ''),
        latitude = (v_item -> 'coordinates' ->> 'lat')::double precision, longitude = (v_item -> 'coordinates' ->> 'lng')::double precision,
        best_time_to_visit_en = NULLIF(pg_catalog.btrim(COALESCE(v_en ->> 'bestTimeToVisit', '')), ''),
        best_time_to_visit_sr = NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'bestTimeToVisit', '')), ''),
        insider_tip_en = NULLIF(pg_catalog.btrim(COALESCE(v_en ->> 'insiderTip', '')), ''),
        insider_tip_sr = NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'insiderTip', '')), ''),
        moods = COALESCE(v_moods, moods), coordinate_x = COALESCE(v_coord_x, coordinate_x), coordinate_y = COALESCE(v_coord_y, coordinate_y),
        metadata = v_existing_meta || v_new_meta, translations = v_merged_translations, is_published = FALSE
      WHERE id = v_existing.id;
      v_updated_count := v_updated_count + 1;
    ELSE
      v_merged_translations := COALESCE(v_item -> 'translations', '{}'::jsonb);
      v_en := COALESCE(v_merged_translations -> 'en', '{}'::jsonb);
      v_sr := COALESCE(v_merged_translations -> 'sr', '{}'::jsonb);

      INSERT INTO public.recommendations (
        source_id, country_code, service_area_id, title_en, title_sr, category,
        short_description_en, short_description_sr, long_description_en, long_description_sr,
        image_url, duration, travel_time, travel_time_minutes, location_en, location_sr,
        estimated_cost, preferred_transport, latitude, longitude, best_time_to_visit_en,
        best_time_to_visit_sr, insider_tip_en, insider_tip_sr, moods, coordinate_x, coordinate_y,
        metadata, translations, is_published
      ) VALUES (
        v_key, v_cc, v_sa_id, pg_catalog.btrim(v_en ->> 'title'),
        COALESCE(NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'title', '')), ''), pg_catalog.btrim(v_en ->> 'title')),
        pg_catalog.btrim(v_item ->> 'category'), pg_catalog.btrim(v_en ->> 'shortDescription'),
        NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'shortDescription', '')), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_en ->> 'longDescription', '')), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'longDescription', '')), ''),
        NULL, v_duration_label, v_travel_label, v_travel_mins,
        NULLIF(pg_catalog.btrim(COALESCE(v_en ->> 'location', '')), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'location', '')), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'estimatedCost', '')), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_item ->> 'preferredTransport', '')), ''),
        (v_item -> 'coordinates' ->> 'lat')::double precision, (v_item -> 'coordinates' ->> 'lng')::double precision,
        NULLIF(pg_catalog.btrim(COALESCE(v_en ->> 'bestTimeToVisit', '')), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'bestTimeToVisit', '')), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_en ->> 'insiderTip', '')), ''),
        NULLIF(pg_catalog.btrim(COALESCE(v_sr ->> 'insiderTip', '')), ''),
        v_moods, v_coord_x, v_coord_y, v_new_meta, v_merged_translations, FALSE
      );
      v_created_count := v_created_count + 1;
    END IF;
  END LOOP;

  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT r.source_id FROM public.recommendations r
      WHERE UPPER(pg_catalog.btrim(r.country_code)) = v_cc
        AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
        AND r.source_id ~ ('^' || v_cc || '-[A-Za-z0-9_-]+$')
      ORDER BY r.source_id ASC
    ), ARRAY[]::TEXT[]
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
  INTO v_existing_col FROM public.editorial_collections ec WHERE ec.id = v_roots_col_id FOR UPDATE;

  IF cardinality(v_merged_roots_keys) > 0 OR v_existing_col.id IS NOT NULL THEN
    INSERT INTO public.editorial_pillars (code, sort_order, translations, is_active)
    VALUES ('roots', 10, '{"en":{"label":"Roots"}}'::jsonb, TRUE) ON CONFLICT (code) DO NOTHING;

    IF v_existing_col.id IS NOT NULL THEN
      IF UPPER(pg_catalog.btrim(COALESCE(v_existing_col.country_code, ''))) <> v_cc THEN
        RAISE EXCEPTION 'CROSS_COUNTRY_COLLECTION_COLLISION: Collection % belongs to %', v_roots_col_id, v_existing_col.country_code;
      END IF;
      IF v_existing_col.is_published = TRUE AND v_existing_col.recommendation_ids IS DISTINCT FROM v_merged_roots_keys THEN
        RAISE EXCEPTION 'PUBLISHED_COLLECTION_PROTECTED: Cannot overwrite published collection %', v_roots_col_id;
      END IF;
      IF v_existing_col.is_published = FALSE THEN
        UPDATE public.editorial_collections SET recommendation_ids = v_merged_roots_keys, is_published = FALSE, updated_at = timezone('utc'::text, now()) WHERE id = v_roots_col_id;
      END IF;
    ELSE
      INSERT INTO public.editorial_collections (
        id, country_code, slug, category, presentation_mode, sort_order, hero_image, recommendation_ids, translations, is_published
      ) VALUES (
        v_roots_col_id, v_cc, v_roots_col_slug, 'Heritage & Roots', 'curated_selection', 10,
        COALESCE(NULLIF(pg_catalog.btrim(COALESCE(v_country.config ->> 'wheelImage', '')), ''), '/assets/countries/serbia.jpg'),
        v_merged_roots_keys,
        jsonb_build_object('en', jsonb_build_object(
          'title', v_country.name_en || ' Roots — Foundational Heritage',
          'subtitle', 'Draft ROOTS editorial collection (pending curation & human media approval)',
          'introduction', 'Auto-linked draft ROOTS collection generated from IDEMO-country-draft-v1 import.'
        )),
        FALSE
      );
    END IF;
    INSERT INTO public.editorial_collection_pillars (collection_id, pillar_code) VALUES (v_roots_col_id, 'roots') ON CONFLICT (collection_id, pillar_code) DO NOTHING;
  ELSE
    v_roots_col_id := NULL;
  END IF;

  v_actor_role := CASE
    WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator'
    WHEN idemo_internal.user_is_country_super_admin(v_caller_id, v_cc) THEN 'country_super_admin'
    ELSE 'super_admin'
  END;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_actor_role, 'COUNTRY_DRAFT_IMPORT_APPLIED', 'country',
    idemo_internal.country_audit_resource_uuid(v_cc), 'success',
    jsonb_build_object(
      'country_code', v_cc, 'format', 'IDEMO-country-draft-v1', 'batch_id', v_batch_id,
      'import_mode', v_mode, 'created', v_created_count, 'updated', v_updated_count,
      'roots_collection_id', v_roots_col_id, 'roots_keys', COALESCE(v_merged_roots_keys, v_roots_keys)
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'applied', TRUE, 'country_code', v_cc, 'import_mode', v_mode, 'batch_id', v_batch_id,
    'created', v_created_count, 'updated', v_updated_count, 'roots_collection_id', v_roots_col_id,
    'review_warnings', v_preview -> 'review_warnings'
  );
END;
$$;

ALTER FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) TO authenticated, service_role;

-- ============================================================================
-- 8C. COUNTRY TEAM MANAGEMENT & INVITATION RPCs (GOVERNANCE 1.3)
--     - Assigned country_super_admin may list, preview, apply, invite, cancel,
--       and revoke the 5 ordinary country roles for their assigned country ONLY.
--     - Ordinary team flows may NEVER grant, invite, overwrite, downgrade, or
--       revoke country_super_admin, super_admin, or creator grants.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_list_country_team_members_secure(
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
  v_members JSONB;
  v_sent_invitations JSONB := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'members', '[]'::jsonb);
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE', 'members', '[]'::jsonb);
  END IF;
  IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'members', '[]'::jsonb);
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'auth_user_id', sca.auth_user_id,
        'email', LOWER(COALESCE(u.email, '')),
        'display_name', COALESCE(
          NULLIF(pg_catalog.btrim(COALESCE(u.raw_user_meta_data ->> 'full_name', '')), ''),
          NULLIF(pg_catalog.btrim(COALESCE(u.raw_user_meta_data ->> 'name', '')), ''),
          LOWER(COALESCE(u.email, ''))
        ),
        'assigned_role', sca.assigned_role,
        'can_publish_public', sca.can_publish_public,
        'is_active', sca.is_active,
        'email_confirmed', (u.email_confirmed_at IS NOT NULL),
        'notes', sca.notes,
        'created_at', sca.created_at,
        'updated_at', sca.updated_at
      )
      ORDER BY CASE WHEN sca.assigned_role = 'country_super_admin' THEN 0 ELSE 1 END, sca.is_active DESC, sca.created_at ASC
    ),
    '[]'::jsonb
  ) INTO v_members
  FROM public.studio_country_access sca
  JOIN auth.users u ON u.id = sca.auth_user_id
  WHERE UPPER(pg_catalog.btrim(sca.country_code)) = v_cc;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'email', inv.email,
        'display_name', inv.display_name,
        'assigned_role', inv.assigned_role,
        'status', inv.status,
        'auth_user_id', inv.auth_user_id,
        'sent_at', inv.sent_at,
        'invited_by', inv.invited_by,
        'provider_mode', inv.provider_mode
      )
      ORDER BY inv.sent_at DESC
    ),
    '[]'::jsonb
  ) INTO v_sent_invitations
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE UPPER(pg_catalog.btrim(inv.country_code)) = v_cc
    AND inv.status = 'sent'
    AND NOT EXISTS (
      SELECT 1
      FROM public.studio_country_access sca2
      JOIN auth.users u2 ON u2.id = sca2.auth_user_id
      WHERE UPPER(pg_catalog.btrim(sca2.country_code)) = v_cc
        AND LOWER(COALESCE(u2.email, '')) = inv.email
    );

  RETURN jsonb_build_object(
    'success', TRUE, 'country_code', v_cc, 'members', v_members, 'sent_invitations', v_sent_invitations
  );
END;
$$;

ALTER FUNCTION public.idemo_list_country_team_members_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_list_country_team_members_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_list_country_team_members_secure(TEXT) TO authenticated, service_role;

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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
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
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'valid', FALSE, 'error', 'INVALID_COUNTRY_CODE',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_COUNTRY_CODE', 'message', 'Target country_code must be uppercase ISO code'))
    );
  END IF;
  IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  SELECT c.code, c.slug, c.name_en, c.public_launch_status, COALESCE(c.is_test_country, FALSE) AS is_test_country
  INTO v_country FROM public.countries c WHERE c.code = v_cc;
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'valid', FALSE, 'error', 'COUNTRY_NOT_REGISTERED',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'COUNTRY_NOT_REGISTERED', 'message', format('Country %s is not registered in public.countries', v_cc)))
    );
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'valid', FALSE, 'error', 'INVALID_PAYLOAD',
      'blocking_errors', jsonb_build_array(jsonb_build_object('code', 'INVALID_PAYLOAD', 'message', 'Payload must be a JSON object'))
    );
  END IF;

  IF p_payload ?| ARRAY['recommendations', 'editorialCollections', 'editorial_collections'] THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'EDITORIAL_CONTENT_MUST_BE_SEPARATE', 'message', 'Studio team onboarding configuration must remain separate from editorial JSON files'));
  END IF;
  IF p_payload ?| v_forbidden_keys THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'EMBEDDED_CREDENTIALS_FORBIDDEN', 'message', 'Embedded passwords, PINs, or shared credentials are strictly forbidden'));
  END IF;

  v_format := pg_catalog.btrim(COALESCE(p_payload ->> 'format', ''));
  v_payload_cc := UPPER(pg_catalog.btrim(COALESCE(p_payload ->> 'countryCode', '')));
  v_policy := pg_catalog.btrim(COALESCE(p_payload ->> 'credentialSetupPolicy', ''));
  v_members := p_payload -> 'members';

  IF v_format <> 'IDEMO-country-team-v1' THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'UNSUPPORTED_FORMAT', 'message', format('Expected format IDEMO-country-team-v1, got %s', COALESCE(NULLIF(v_format, ''), '<empty>'))));
  END IF;
  IF v_payload_cc <> v_cc THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'COUNTRY_CODE_MISMATCH', 'message', format('Payload countryCode (%s) does not match target (%s)', COALESCE(NULLIF(v_payload_cc, ''), '<empty>'), v_cc)));
  END IF;
  IF v_policy <> 'individual_supabase_auth_invite_required' THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'INVALID_CREDENTIAL_POLICY', 'message', 'credentialSetupPolicy must be individual_supabase_auth_invite_required'));
  END IF;
  IF COALESCE((p_payload ->> 'defaultPublicationAuthority')::boolean, FALSE) = TRUE THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'PUBLICATION_DISABLED_BY_DEFAULT', 'message', 'Publication authority must remain disabled by default during country team onboarding'));
  END IF;

  IF v_members IS NULL OR jsonb_typeof(v_members) <> 'array' OR jsonb_array_length(v_members) = 0 THEN
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('code', 'EMPTY_MEMBERS', 'message', 'members must be a non-empty array of individual team entries'));
    RETURN jsonb_build_object(
      'success', TRUE, 'valid', FALSE, 'country_code', v_cc,
      'summary', jsonb_build_object('total', 0, 'ready_to_grant', 0, 'to_update', 0, 'invite_required', 0),
      'invites_required_emails', '[]'::jsonb, 'blocking_errors', v_blocking, 'items', '[]'::jsonb
    );
  END IF;

  FOR v_member IN SELECT value FROM jsonb_array_elements(v_members) LOOP
    v_idx := v_idx + 1;
    IF jsonb_typeof(v_member) <> 'object' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'code', 'INVALID_MEMBER_ENTRY', 'message', 'Each member entry must be a JSON object'));
      CONTINUE;
    END IF;

    v_email := LOWER(pg_catalog.btrim(COALESCE(v_member ->> 'email', '')));
    v_role := LOWER(pg_catalog.btrim(COALESCE(v_member ->> 'assignedRole', '')));

    IF v_member ?| v_forbidden_keys THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'EMBEDDED_CREDENTIALS_FORBIDDEN', 'message', 'Embedded passwords, PINs, or shared credentials are strictly forbidden on member records'));
    END IF;
    IF (v_member ? 'countryCodes') OR (v_member ? 'countries') OR (v_member ? 'countryCode' AND UPPER(pg_catalog.btrim(COALESCE(v_member ->> 'countryCode', ''))) <> v_cc) THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'CROSS_COUNTRY_GRANT_FORBIDDEN', 'message', format('Member %s may not specify cross-country grants', v_email)));
    END IF;
    IF COALESCE((v_member ->> 'canPublishPublic')::boolean, FALSE) = TRUE OR COALESCE((v_member ->> 'can_publish_public')::boolean, FALSE) = TRUE THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'PUBLICATION_DISABLED_BY_DEFAULT', 'message', format('Publication authority must remain FALSE during team onboarding for %s', v_email)));
    END IF;

    IF v_email = '' OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'INVALID_EMAIL', 'message', format('Invalid individual email address: %s', COALESCE(NULLIF(v_email, ''), '<empty>'))));
    ELSE
      v_local_part := split_part(v_email, '@', 1);
      IF v_local_part = ANY(v_shared_prefixes) THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'SHARED_CREDENTIAL_FORBIDDEN', 'message', format('Shared or generic mailbox %s is forbidden; invite individual named accounts only', v_email)));
      END IF;
      IF v_email = ANY(v_seen_emails) THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'DUPLICATE_MEMBER_EMAIL', 'message', format('Duplicate member email %s in payload', v_email)));
      ELSE
        v_seen_emails := array_append(v_seen_emails, v_email);
      END IF;
    END IF;

    IF v_role IN ('super_admin', 'superadmin', 'country_super_admin', 'creator') THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'FORBIDDEN_ROLE_ESCALATION', 'message', format('Role "%s" cannot be assigned via ordinary country team onboarding (Creator-governed only).', v_role)));
    ELSIF v_role NOT IN ('editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager') THEN
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'INVALID_STUDIO_ROLE', 'message', format('Invalid Studio role "%s" for %s', v_role, v_email)));
    END IF;

    IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
      PERFORM 1 FROM idemo_internal.studio_country_team_invitations inv
      WHERE UPPER(pg_catalog.btrim(inv.country_code)) = v_cc AND LOWER(pg_catalog.btrim(inv.email)) = v_email AND inv.status = 'cancelled';
      IF FOUND THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'INVITATION_CANCELLED', 'message', format('Invitation for %s in %s was cancelled and cannot activate country-role access. Dispatch a new invitation first.', v_email, v_cc)));
      END IF;
    END IF;

    SELECT u.id, u.email, u.deleted_at, u.banned_until, u.email_confirmed_at, COALESCE(u.raw_app_meta_data ->> 'role', '') AS app_role
    INTO v_auth_user FROM auth.users u
    WHERE LOWER(pg_catalog.btrim(COALESCE(u.email, ''))) = v_email AND u.deleted_at IS NULL LIMIT 1;

    IF NOT FOUND THEN
      v_status := 'invite_required'; v_invite_count := v_invite_count + 1; v_invites_required := array_append(v_invites_required, v_email);
      v_items := v_items || jsonb_build_array(jsonb_build_object('email', v_email, 'assigned_role', v_role, 'can_publish_public', FALSE, 'status', v_status, 'identity_confirmed', FALSE, 'auth_user_id', NULL));
    ELSIF v_auth_user.email_confirmed_at IS NULL THEN
      v_status := 'awaiting_identity_confirmation'; v_invite_count := v_invite_count + 1; v_invites_required := array_append(v_invites_required, v_email);
      v_items := v_items || jsonb_build_array(jsonb_build_object('email', v_email, 'assigned_role', v_role, 'can_publish_public', FALSE, 'status', v_status, 'identity_confirmed', FALSE, 'auth_user_id', v_auth_user.id));
    ELSE
      IF v_auth_user.banned_until IS NOT NULL AND v_auth_user.banned_until > timezone('utc'::text, now()) THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'ACCOUNT_SUSPENDED', 'message', format('Auth account %s is currently banned/suspended', v_email)));
      END IF;
      IF v_auth_user.app_role = 'super_admin' THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'SUPER_ADMIN_MANAGED_CENTRALLY', 'message', format('Account %s already holds central super_admin authority and is managed outside country team configs', v_email)));
      END IF;

      SELECT sca.id, sca.assigned_role, sca.is_active, sca.can_publish_public
      INTO v_existing_grant FROM public.studio_country_access sca
      WHERE sca.auth_user_id = v_auth_user.id AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc LIMIT 1;

      IF FOUND AND v_existing_grant.assigned_role = 'country_super_admin' THEN
        v_blocking := v_blocking || jsonb_build_array(jsonb_build_object('index', v_idx, 'email', v_email, 'code', 'COUNTRY_SUPER_ADMIN_MANAGED_BY_CREATOR', 'message', format('Account %s holds a Creator-governed country_super_admin grant for %s and cannot be overwritten via ordinary team provisioning.', v_email, v_cc)));
      END IF;

      IF FOUND THEN v_status := 'update_grant'; v_update_count := v_update_count + 1;
      ELSE v_status := 'ready_to_grant'; v_ready_count := v_ready_count + 1;
      END IF;

      v_items := v_items || jsonb_build_array(jsonb_build_object('email', v_email, 'assigned_role', v_role, 'can_publish_public', FALSE, 'status', v_status, 'identity_confirmed', TRUE, 'auth_user_id', v_auth_user.id));
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', TRUE, 'valid', (jsonb_array_length(v_blocking) = 0),
    'ready_to_apply', (jsonb_array_length(v_blocking) = 0 AND v_invite_count = 0),
    'country_code', v_cc,
    'summary', jsonb_build_object('total', jsonb_array_length(v_members), 'ready_to_grant', v_ready_count, 'to_update', v_update_count, 'invite_required', v_invite_count),
    'invites_required_emails', to_jsonb(v_invites_required), 'blocking_errors', v_blocking, 'items', v_items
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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_preview JSONB;
  v_member JSONB;
  v_email TEXT;
  v_role TEXT;
  v_notes TEXT;
  v_auth_uid UUID;
  v_existing RECORD;
  v_created_count INT := 0;
  v_updated_count INT := 0;
  v_provisioned_roles JSONB := '[]'::jsonb;
  v_actor_role TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'FORBIDDEN');
  END IF;

  v_preview := public.idemo_preview_country_team_provisioning_secure(v_cc, p_payload);
  IF COALESCE((v_preview ->> 'success')::boolean, FALSE) = FALSE OR COALESCE((v_preview ->> 'valid')::boolean, FALSE) = FALSE THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'applied', FALSE, 'error', COALESCE(v_preview ->> 'error', 'TEAM_VALIDATION_FAILED'),
      'country_code', v_cc, 'blocking_errors', COALESCE(v_preview -> 'blocking_errors', '[]'::jsonb)
    );
  END IF;
  IF COALESCE((v_preview ->> 'ready_to_apply')::boolean, FALSE) = FALSE THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'applied', FALSE, 'error', 'AUTH_INVITE_REQUIRED', 'country_code', v_cc,
      'invites_required_emails', COALESCE(v_preview -> 'invites_required_emails', '[]'::jsonb),
      'message', 'All team members must first be invited individually through Supabase Auth before country roles can be bound'
    );
  END IF;

  FOR v_member IN SELECT value FROM jsonb_array_elements(p_payload -> 'members') LOOP
    v_email := LOWER(pg_catalog.btrim(v_member ->> 'email'));
    v_role := LOWER(pg_catalog.btrim(v_member ->> 'assignedRole'));
    v_notes := NULLIF(pg_catalog.btrim(COALESCE(v_member ->> 'notes', '')), '');

    IF v_role NOT IN ('editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager') THEN
      RAISE EXCEPTION 'FORBIDDEN_ROLE_ESCALATION: Only ordinary country roles may be applied here.';
    END IF;

    IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
      PERFORM 1 FROM idemo_internal.studio_country_team_invitations inv
      WHERE UPPER(pg_catalog.btrim(inv.country_code)) = v_cc AND LOWER(pg_catalog.btrim(inv.email)) = v_email AND inv.status = 'cancelled' FOR UPDATE;
      IF FOUND THEN
        RAISE EXCEPTION 'INVITATION_CANCELLED: Cancelled invitation for % in % cannot activate country-role access', v_email, v_cc;
      END IF;
    END IF;

    SELECT u.id INTO v_auth_uid FROM auth.users u
    WHERE LOWER(pg_catalog.btrim(COALESCE(u.email, ''))) = v_email AND u.deleted_at IS NULL
      AND u.email_confirmed_at IS NOT NULL AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now())) LIMIT 1;
    IF v_auth_uid IS NULL THEN
      RAISE EXCEPTION 'IDENTITY_CONFIRMATION_REQUIRED: Confirmed individual auth identity required for % before activating country-role access', v_email;
    END IF;

    SELECT sca.id, sca.assigned_role INTO v_existing FROM public.studio_country_access sca
    WHERE sca.auth_user_id = v_auth_uid AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc FOR UPDATE;

    IF FOUND THEN
      IF v_existing.assigned_role = 'country_super_admin' THEN
        RAISE EXCEPTION 'COUNTRY_SUPER_ADMIN_MANAGED_BY_CREATOR: Cannot overwrite country_super_admin grant for % in % via ordinary team provisioning', v_email, v_cc;
      END IF;
      UPDATE public.studio_country_access
      SET assigned_role = v_role, can_publish_public = FALSE, is_active = TRUE, granted_by = v_caller_id,
          notes = COALESCE(v_notes, notes), updated_at = timezone('utc'::text, now())
      WHERE id = v_existing.id;
      v_updated_count := v_updated_count + 1;
    ELSE
      INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active, granted_by, notes)
      VALUES (v_auth_uid, v_cc, v_role, FALSE, TRUE, v_caller_id, COALESCE(v_notes, 'Provisioned via IDEMO-country-team-v1'));
      v_created_count := v_created_count + 1;
    END IF;

    IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
      UPDATE idemo_internal.studio_country_team_invitations
      SET status = 'activated', auth_user_id = v_auth_uid, activated_at = timezone('utc'::text, now()), updated_at = timezone('utc'::text, now())
      WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc AND LOWER(pg_catalog.btrim(email)) = v_email AND status = 'sent';
    END IF;

    v_provisioned_roles := v_provisioned_roles || jsonb_build_array(jsonb_build_object('auth_user_id', v_auth_uid, 'assigned_role', v_role, 'can_publish_public', FALSE));
  END LOOP;

  v_actor_role := CASE
    WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator'
    WHEN idemo_internal.user_is_country_super_admin(v_caller_id, v_cc) THEN 'country_super_admin'
    ELSE 'super_admin'
  END;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_actor_role, 'COUNTRY_TEAM_PROVISIONED', 'studio_country_access',
    idemo_internal.country_audit_resource_uuid(v_cc), 'success',
    jsonb_build_object(
      'format', 'IDEMO-country-team-v1', 'country_code', v_cc, 'created', v_created_count,
      'updated', v_updated_count, 'default_publication_authority', FALSE, 'provisioned_roles', v_provisioned_roles
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'applied', TRUE, 'country_code', v_cc, 'created', v_created_count,
    'updated', v_updated_count, 'default_publication_authority', FALSE, 'provisioned_roles', v_provisioned_roles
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
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_reason TEXT := pg_catalog.btrim(COALESCE(p_reason, ''));
  v_existing RECORD;
  v_actor_role TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF NOT idemo_internal.user_can_admin_country(v_caller_id, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'FORBIDDEN');
  END IF;
  IF p_auth_user_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'INVALID_AUTH_USER_ID');
  END IF;
  IF v_reason = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'REASON_REQUIRED');
  END IF;

  SELECT sca.id, sca.assigned_role, sca.is_active, sca.can_publish_public
  INTO v_existing FROM public.studio_country_access sca
  WHERE sca.auth_user_id = p_auth_user_id AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'COUNTRY_ACCESS_NOT_FOUND');
  END IF;

  -- Revoking a Country Super Admin is exclusive to the verified Global IDEMO Creator (Governance 1.3)
  IF v_existing.assigned_role = 'country_super_admin' AND NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'revoked', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the verified Global IDEMO Creator may revoke a Country Super Admin.'
    );
  END IF;

  UPDATE public.studio_country_access
  SET is_active = FALSE, can_publish_public = FALSE,
      notes = left(COALESCE(notes || ' | ', '') || 'REVOKED: ' || v_reason, 1000),
      updated_at = timezone('utc'::text, now())
  WHERE id = v_existing.id;

  v_actor_role := CASE
    WHEN idemo_internal.user_is_creator(v_caller_id) THEN 'creator'
    WHEN idemo_internal.user_is_country_super_admin(v_caller_id, v_cc) THEN 'country_super_admin'
    ELSE 'super_admin'
  END;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_actor_role, 'COUNTRY_TEAM_ACCESS_REVOKED', 'studio_country_access',
    v_existing.id, 'success',
    jsonb_build_object('country_code', v_cc, 'revoked_auth_user_id', p_auth_user_id, 'previous_role', v_existing.assigned_role, 'reason', v_reason)
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'revoked', TRUE, 'country_code', v_cc,
    'auth_user_id', p_auth_user_id, 'previous_role', v_existing.assigned_role
  );
END;
$$;

ALTER FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) TO authenticated, service_role;

-- ============================================================================
-- 8D. COUNTRY TEAM INVITATION BRIDGE & ACTIVATION RPCs (GOVERNANCE 1.3)
--     - service_role-only invite record/cancel RPCs authorize via
--       idemo_internal.user_can_admin_country(actor, country_code).
--     - Ordinary invite flows may NEVER invite, overwrite, downgrade, or
--       deactivate a Creator-governed country_super_admin grant.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_activate_country_team_invitation_secure(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_u RECORD;
  v_inv RECORD;
  v_existing_grant RECORD;
  v_access_id UUID;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  SELECT u.id, LOWER(pg_catalog.btrim(COALESCE(u.email, ''))) AS email, u.email_confirmed_at, u.deleted_at, u.banned_until
  INTO v_u FROM auth.users u WHERE u.id = v_caller_id;

  IF NOT FOUND OR v_u.deleted_at IS NOT NULL OR (v_u.banned_until IS NOT NULL AND v_u.banned_until > v_now) THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'ACCOUNT_INACTIVE');
  END IF;
  IF v_u.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'IDENTITY_CONFIRMATION_REQUIRED', 'message', 'You must confirm your personal account identity before country access can be activated.');
  END IF;

  SELECT inv.id, inv.assigned_role, inv.status, inv.invited_by
  INTO v_inv FROM idemo_internal.studio_country_team_invitations inv
  WHERE inv.country_code = v_cc AND inv.email = v_u.email FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'INVITATION_NOT_FOUND', 'message', 'No pending country invitation was found for your verified account.');
  END IF;
  IF v_inv.status = 'cancelled' THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'INVITATION_CANCELLED', 'message', 'This invitation was cancelled and cannot activate country access.');
  END IF;
  IF v_inv.assigned_role NOT IN ('editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager') THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'INVALID_ROLE');
  END IF;

  SELECT sca.id, sca.is_active, sca.assigned_role, sca.can_publish_public
  INTO v_existing_grant FROM public.studio_country_access sca
  WHERE sca.auth_user_id = v_caller_id AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc FOR UPDATE;

  -- Never overwrite or downgrade a Creator-governed country_super_admin grant via ordinary invite activation
  IF FOUND AND v_existing_grant.assigned_role = 'country_super_admin' THEN
    UPDATE idemo_internal.studio_country_team_invitations
    SET status = 'activated', auth_user_id = v_caller_id, activated_at = v_now, updated_at = v_now
    WHERE id = v_inv.id AND status = 'sent';
    RETURN jsonb_build_object(
      'success', TRUE, 'activated', FALSE, 'already_active', v_existing_grant.is_active,
      'country_code', v_cc, 'assigned_role', v_existing_grant.assigned_role,
      'can_publish_public', v_existing_grant.can_publish_public
    );
  END IF;

  IF v_inv.status = 'activated' THEN
    IF FOUND AND v_existing_grant.is_active = TRUE THEN
      RETURN jsonb_build_object(
        'success', TRUE, 'activated', FALSE, 'already_active', TRUE, 'country_code', v_cc,
        'assigned_role', v_existing_grant.assigned_role, 'can_publish_public', v_existing_grant.can_publish_public
      );
    END IF;
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'ACCESS_REVOKED', 'message', 'Your access for this country has been revoked and cannot be self-reactivated.');
  END IF;

  INSERT INTO public.studio_country_access (
    auth_user_id, country_code, assigned_role, can_publish_public, is_active, granted_by, notes
  ) VALUES (
    v_caller_id, v_cc, v_inv.assigned_role, FALSE, TRUE, v_inv.invited_by, 'Activated after confirmed personal invitation'
  )
  ON CONFLICT (auth_user_id, country_code) DO UPDATE SET
    assigned_role = EXCLUDED.assigned_role, can_publish_public = FALSE, is_active = TRUE,
    granted_by = EXCLUDED.granted_by, notes = EXCLUDED.notes, updated_at = v_now
  RETURNING id INTO v_access_id;

  UPDATE idemo_internal.studio_country_team_invitations
  SET status = 'activated', auth_user_id = v_caller_id, activated_at = v_now, updated_at = v_now
  WHERE id = v_inv.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id, v_inv.assigned_role, 'STUDIO_COUNTRY_TEAM_INVITE_ACTIVATED', 'studio_country_access',
    v_access_id, 'success',
    jsonb_build_object('country_code', v_cc, 'invitation_id', v_inv.id, 'assigned_role', v_inv.assigned_role, 'can_publish_public', FALSE)
  );

  RETURN jsonb_build_object(
    'success', TRUE, 'activated', TRUE, 'status', 'active', 'country_code', v_cc,
    'assigned_role', v_inv.assigned_role, 'can_publish_public', FALSE
  );
END;
$$;

ALTER FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.idemo_record_country_team_invitation_secure(
  p_country_code TEXT,
  p_email TEXT,
  p_display_name TEXT,
  p_assigned_role TEXT,
  p_auth_user_id UUID,
  p_invited_by UUID,
  p_provider_mode TEXT DEFAULT 'supabase_auth_admin_invite'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_email TEXT := LOWER(pg_catalog.btrim(COALESCE(p_email, '')));
  v_role TEXT := LOWER(pg_catalog.btrim(COALESCE(p_assigned_role, '')));
  v_display TEXT := pg_catalog.btrim(COALESCE(p_display_name, ''));
  v_provider TEXT := COALESCE(NULLIF(pg_catalog.btrim(COALESCE(p_provider_mode, '')), ''), 'supabase_auth_admin_invite');
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_invitation_id UUID;
BEGIN
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF p_invited_by IS NULL OR NOT idemo_internal.user_can_admin_country(p_invited_by, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.countries c WHERE c.code = v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;
  IF v_email = '' OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_EMAIL');
  END IF;
  IF v_role NOT IN ('editorial_lead', 'curator', 'partner_manager', 'translator', 'release_manager') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ROLE');
  END IF;

  -- Block ordinary invite targeting an existing country_super_admin in this country
  IF EXISTS (
    SELECT 1 FROM public.studio_country_access sca
    JOIN auth.users u ON u.id = sca.auth_user_id
    WHERE UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
      AND LOWER(pg_catalog.btrim(COALESCE(u.email, ''))) = v_email
      AND sca.assigned_role = 'country_super_admin'
      AND sca.is_active = TRUE
  ) THEN
    RETURN jsonb_build_object(
      'success', FALSE, 'error', 'COUNTRY_SUPER_ADMIN_MANAGED_BY_CREATOR',
      'message', 'Target account holds an active Creator-governed country_super_admin grant for this country and cannot be invited via ordinary staff onboarding.'
    );
  END IF;

  INSERT INTO idemo_internal.studio_country_team_invitations (
    country_code, email, display_name, assigned_role, can_publish_public, status,
    auth_user_id, provider_mode, invited_by, sent_at, activated_at, cancelled_at, cancelled_by, updated_at
  ) VALUES (
    v_cc, v_email, v_display, v_role, FALSE, 'sent',
    p_auth_user_id, v_provider, p_invited_by, v_now, NULL, NULL, NULL, v_now
  )
  ON CONFLICT (country_code, email) DO UPDATE SET
    display_name = EXCLUDED.display_name, assigned_role = EXCLUDED.assigned_role, can_publish_public = FALSE,
    status = 'sent', auth_user_id = EXCLUDED.auth_user_id, provider_mode = EXCLUDED.provider_mode,
    invited_by = EXCLUDED.invited_by, sent_at = EXCLUDED.sent_at, activated_at = NULL,
    cancelled_at = NULL, cancelled_by = NULL, updated_at = EXCLUDED.updated_at
  RETURNING id INTO v_invitation_id;

  RETURN jsonb_build_object(
    'success', TRUE, 'invitation_id', v_invitation_id, 'country_code', v_cc, 'email', v_email,
    'assigned_role', v_role, 'status', 'sent', 'auth_user_id', p_auth_user_id, 'sent_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_record_country_team_invitation_secure(TEXT, TEXT, TEXT, TEXT, UUID, UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_record_country_team_invitation_secure(TEXT, TEXT, TEXT, TEXT, UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_record_country_team_invitation_secure(TEXT, TEXT, TEXT, TEXT, UUID, UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.idemo_cancel_country_team_invitation_secure(
  p_country_code TEXT,
  p_email TEXT,
  p_cancelled_by UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_email TEXT := LOWER(pg_catalog.btrim(COALESCE(p_email, '')));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_inv RECORD;
  v_invitation_id UUID;
  v_removed BOOLEAN := FALSE;
  v_revoked_count INT := 0;
BEGIN
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF p_cancelled_by IS NULL OR NOT idemo_internal.user_can_admin_country(p_cancelled_by, v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.countries c WHERE c.code = v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;
  IF v_email = '' OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_EMAIL');
  END IF;

  SELECT inv.id, inv.status INTO v_inv
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE inv.country_code = v_cc AND inv.email = v_email FOR UPDATE;

  IF FOUND THEN
    v_invitation_id := v_inv.id;
    v_removed := (v_inv.status = 'sent');
    UPDATE idemo_internal.studio_country_team_invitations
    SET status = 'cancelled', cancelled_at = v_now, cancelled_by = p_cancelled_by, updated_at = v_now
    WHERE id = v_inv.id;
  ELSE
    INSERT INTO idemo_internal.studio_country_team_invitations (
      country_code, email, display_name, assigned_role, can_publish_public, status,
      auth_user_id, provider_mode, invited_by, sent_at, cancelled_at, cancelled_by, updated_at
    ) VALUES (
      v_cc, v_email, '', 'curator', FALSE, 'cancelled',
      NULL, 'cancelled_tombstone', p_cancelled_by, v_now, v_now, p_cancelled_by, v_now
    ) RETURNING id INTO v_invitation_id;
  END IF;

  -- Invalidate ordinary country-scoped access grant strictly for (email, v_cc);
  -- NEVER deactivate a Creator-governed country_super_admin row via invite cancellation.
  UPDATE public.studio_country_access sca
  SET is_active = FALSE, updated_at = v_now
  FROM auth.users u
  WHERE u.id = sca.auth_user_id
    AND LOWER(pg_catalog.btrim(COALESCE(u.email, ''))) = v_email
    AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
    AND sca.is_active = TRUE
    AND sca.assigned_role <> 'country_super_admin';

  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'success', TRUE, 'invitation_id', v_invitation_id, 'removed', v_removed,
    'revoked_country_access', (v_revoked_count > 0), 'status', 'cancelled',
    'country_code', v_cc, 'email', v_email
  );
END;
$$;

ALTER FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) TO service_role;

-- ============================================================================
-- 9. POSTFLIGHT SCHEMA & SECURITY PRIVILEGE ASSERTIONS
-- ============================================================================
DO $$
DECLARE
  v_fn TEXT;
  v_public_rpcs TEXT[] := ARRAY[
    'public.idemo_creator_set_country_super_admin_secure(text,text,boolean,boolean,text)',
    'public.idemo_creator_set_country_publish_entitlement_secure(text,boolean,text)',
    'public.idemo_get_my_studio_country_scope()',
    'public.idemo_stage_country_media_asset_secure(text,text,text,text,bigint,text,jsonb,integer)',
    'public.idemo_creator_approve_recommendation_media_secure(text,text,text,jsonb,jsonb,boolean)',
    'public.idemo_prepare_country_release_secure(text,text,text,text[],uuid)',
    'public.idemo_mark_country_release_failed_secure(uuid,text,uuid)',
    'public.idemo_commit_country_release_secure(text,uuid,jsonb,text[],text,boolean,uuid)',
    'public.idemo_rollback_country_release_secure(text,uuid,text,uuid)',
    'public.idemo_upsert_country_draft_setup_secure(jsonb,jsonb)',
    'public.idemo_update_country_presentation_config_secure(text,jsonb,boolean)',
    'public.idemo_preview_country_draft_import_secure(text,jsonb,text)',
    'public.idemo_apply_country_draft_import_secure(text,jsonb,text)',
    'public.idemo_list_country_team_members_secure(text)',
    'public.idemo_preview_country_team_provisioning_secure(text,jsonb)',
    'public.idemo_apply_country_team_provisioning_secure(text,jsonb)',
    'public.idemo_revoke_country_team_access_secure(text,uuid,text)',
    'public.idemo_activate_country_team_invitation_secure(text)'
  ];
  v_service_only_fns TEXT[] := ARRAY[
    'public.idemo_resolve_country_team_operator_authority_service(uuid,text)',
    'public.idemo_record_country_team_invitation_secure(text,text,text,text,uuid,uuid,text)',
    'public.idemo_cancel_country_team_invitation_secure(text,text,uuid)'
  ];
  v_internal_fns TEXT[] := ARRAY[
    'idemo_internal.extract_canonical_media_country_code(text)',
    'idemo_internal.user_is_country_super_admin(uuid,text)',
    'idemo_internal.user_can_admin_country(uuid,text)',
    'idemo_internal.user_can_approve_country_media(uuid,text)',
    'idemo_internal.user_can_publish_live_country_release(uuid,text)'
  ];
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.studio_country_access'::regclass
      AND conname = 'chk_studio_country_access_assigned_role'
      AND pg_get_constraintdef(oid) LIKE '%country_super_admin%'
  ) THEN
    RAISE EXCEPTION 'POSTFLIGHT FAILED: chk_studio_country_access_assigned_role missing country_super_admin.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'recommendation_media_assets' AND column_name = 'approver_authority_scope'
  ) THEN
    RAISE EXCEPTION 'POSTFLIGHT FAILED: recommendation_media_assets.approver_authority_scope column missing.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.recommendation_media_assets'::regclass
      AND conname = 'chk_rec_media_assets_approver_authority_scope'
  ) THEN
    RAISE EXCEPTION 'POSTFLIGHT FAILED: chk_rec_media_assets_approver_authority_scope missing on public.recommendation_media_assets.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.countries'::regclass
      AND tgname = 'trg_idemo_enforce_creator_country_governance_fields'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'POSTFLIGHT FAILED: trg_idemo_enforce_creator_country_governance_fields missing on public.countries.';
  END IF;

  FOREACH v_fn IN ARRAY v_public_rpcs LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'POSTFLIGHT FAILED: anon MUST NOT hold EXECUTE on %', v_fn;
    END IF;
  END LOOP;

  FOREACH v_fn IN ARRAY v_service_only_fns LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE') OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'POSTFLIGHT FAILED: service_role-only function % exposed to anon or authenticated', v_fn;
    END IF;
  END LOOP;

  FOREACH v_fn IN ARRAY v_internal_fns LOOP
    IF has_function_privilege('anon', v_fn, 'EXECUTE') OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'POSTFLIGHT FAILED: internal helper % exposed to anon or authenticated', v_fn;
    END IF;
  END LOOP;
END;
$$;

COMMIT;
