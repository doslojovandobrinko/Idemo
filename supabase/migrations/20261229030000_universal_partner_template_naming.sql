-- ============================================================================
-- IDEMO — UNIVERSAL PARTNER ONBOARDING TEMPLATE NAMING (IDEMO-<ISO2>)
-- Migration: supabase/migrations/20261229030000_universal_partner_template_naming.sql
-- Governance: Version 1.3 (Authoritative & Binding) — Principles 36, 38, 39, 41
--
-- RECONSTRUCTION NOTICE:
--   Controlled local replacement reconstruction authorized by the Creator.
--   Prohibited from remote execution until remote migration history and
--   compatibility are separately verified.
--
-- PURPOSE & GUARANTEES:
--   1. Universal IDEMO-<ISO2> template naming across ALL real destination
--      countries (RS -> IDEMO-RS, ME -> IDEMO-ME, HR -> IDEMO-HR, HU -> IDEMO-HU,
--      ES -> IDEMO-ES, IT -> IDEMO-IT, GR -> IDEMO-GR, TR -> IDEMO-TR, plus any
--      future ISO-2 country such as PT -> IDEMO-PT).
--   2. Permanent exclusion of synthetic test country ZZ.
--   3. Permanent reservation of legacy bare 'IDEMO' (never claimable by
--      individual partners and never accepted as an active login alias).
--   4. Atomic, fail-closed preflight collision detection across Cases A–D.
--   5. Idempotent cutover of canonical RS template UUID
--      a0000000-0000-0000-0000-000000000099 preserving PIN hash, country_code,
--      is_onboarding_template, and country onboarding flag; revoking ONLY RS
--      template sessions while leaving all individual partner accounts & sessions
--      100% untouched.
--   6. Clean DB (Case C) NEVER auto-creates templates, PINs, or enables flags;
--      Creator provisioning assigns canonical RS UUID for RS.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. FAIL-CLOSED PREFLIGHT INVARIANT CHECKS (ATOMIC ROLLBACK ON ANY CONFLICT)
-- ============================================================================
DO $$
DECLARE
  v_conflict TEXT;
BEGIN
  IF pg_catalog.to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_MISSING_HELPER: idemo_internal.user_is_creator(uuid) is required.';
  END IF;

  -- 1a. Non-canonical row holding legacy 'IDEMO'
  SELECT pg_catalog.string_agg(id::TEXT, ', ' ORDER BY id::TEXT)
  INTO v_conflict
  FROM public.partners
  WHERE UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) = 'IDEMO'
    AND id <> 'a0000000-0000-0000-0000-000000000099'::UUID;

  IF v_conflict IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_LEGACY_IDEMO_COLLISION: Non-canonical partner row(s) occupy legacy IDEMO (%).', v_conflict;
  END IF;

  -- 1b. Non-canonical row holding 'IDEMO-RS'
  SELECT pg_catalog.string_agg(id::TEXT, ', ' ORDER BY id::TEXT)
  INTO v_conflict
  FROM public.partners
  WHERE UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) = 'IDEMO-RS'
    AND id <> 'a0000000-0000-0000-0000-000000000099'::UUID;

  IF v_conflict IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_IDEMO_RS_COLLISION: Non-canonical partner row(s) occupy IDEMO-RS (%).', v_conflict;
  END IF;

  -- 1c. Duplicate RS template row (any template with country_code='RS' other than canonical RS UUID)
  SELECT pg_catalog.string_agg(id::TEXT || ':' || COALESCE(public_code, 'NULL'), ', ' ORDER BY id::TEXT)
  INTO v_conflict
  FROM public.partners
  WHERE is_onboarding_template IS TRUE
    AND UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) = 'RS'
    AND id <> 'a0000000-0000-0000-0000-000000000099'::UUID;

  IF v_conflict IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_DUPLICATE_RS_TEMPLATE: Duplicate RS onboarding template row(s) detected (%).', v_conflict;
  END IF;

  -- 1d. Non-RS template rows violating universal IDEMO-<ISO2> naming or targeting ZZ
  SELECT pg_catalog.string_agg(id::TEXT || ':' || COALESCE(country_code, 'NULL') || ':' || COALESCE(public_code, 'NULL'), ', ' ORDER BY id::TEXT)
  INTO v_conflict
  FROM public.partners
  WHERE is_onboarding_template IS TRUE
    AND UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) <> 'RS'
    AND (
      UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) = 'ZZ'
      OR UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) !~ '^[A-Z]{2}$'
      OR UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) <> ('IDEMO-' || UPPER(pg_catalog.btrim(COALESCE(country_code, ''))))
    );

  IF v_conflict IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_NON_RS_TEMPLATE_NAMING: Non-RS onboarding template row(s) violate IDEMO-<ISO2> naming (%).', v_conflict;
  END IF;

  -- 1e. Individual (non-template) partner holding reserved IDEMO / IDEMO-* / IDEMO_* code
  SELECT pg_catalog.string_agg(id::TEXT || ':' || COALESCE(public_code, 'NULL'), ', ' ORDER BY id::TEXT)
  INTO v_conflict
  FROM public.partners
  WHERE is_onboarding_template IS FALSE
    AND (
      UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) = 'IDEMO'
      OR UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) ~ '^IDEMO([-_[:space:]]|$)'
      OR LOWER(pg_catalog.btrim(COALESCE(public_code, ''))) = 'p-onboarding-template-000'
    );

  IF v_conflict IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_INDIVIDUAL_RESERVED_CODE: Individual partner row(s) hold reserved onboarding template code(s): %.', v_conflict;
  END IF;
END $$;

-- ============================================================================
-- 2. UPDATE UNIVERSAL TEMPLATE NAMING & RESERVATION HELPERS
-- ============================================================================

CREATE OR REPLACE FUNCTION idemo_internal.is_reserved_partner_code(
  p_code TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    UPPER(pg_catalog.btrim(COALESCE(p_code, ''))) = 'IDEMO'
    OR UPPER(pg_catalog.btrim(COALESCE(p_code, ''))) ~ '^IDEMO([-_[:space:]]|$)'
    OR LOWER(pg_catalog.btrim(COALESCE(p_code, ''))) = 'p-onboarding-template-000';
$$;

ALTER FUNCTION idemo_internal.is_reserved_partner_code(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.is_reserved_partner_code(TEXT) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION idemo_internal.expected_country_template_code(
  p_country_code TEXT
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN UPPER(pg_catalog.btrim(COALESCE(p_country_code, ''))) = 'ZZ' THEN NULL
    WHEN UPPER(pg_catalog.btrim(COALESCE(p_country_code, ''))) ~ '^[A-Z]{2}$'
      THEN 'IDEMO-' || UPPER(pg_catalog.btrim(p_country_code))
    ELSE NULL
  END;
$$;

ALTER FUNCTION idemo_internal.expected_country_template_code(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.expected_country_template_code(TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- ============================================================================
-- 3. ATOMIC IDEMPOTENT CUTOVER OF CANONICAL RS TEMPLATE (IDEMO -> IDEMO-RS)
--    Case A: Canonical RS 'IDEMO' -> 'IDEMO-RS', bump credential_version, revoke
--            ONLY RS template sessions, emit single credential-free audit log.
--    Case B: Already 'IDEMO-RS' -> strict idempotent no-op.
--    Case C: Clean DB without RS template -> strict no-op (never auto-creates).
--    Case D: Existing non-RS templates -> preserved untouched.
-- ============================================================================
DO $$
DECLARE
  v_rs RECORD;
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
  v_revoked_count INTEGER := 0;
BEGIN
  SELECT
    id,
    UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) AS norm_code,
    UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) AS norm_cc,
    is_onboarding_template,
    credential_version
  INTO v_rs
  FROM public.partners
  WHERE id = 'a0000000-0000-0000-0000-000000000099'::UUID
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Case C: clean DB; never auto-create templates, PINs, or flags
    RETURN;
  END IF;

  IF v_rs.norm_cc <> 'RS' OR v_rs.is_onboarding_template IS NOT TRUE THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_CANONICAL_RS_TEMPLATE_MISMATCH: Canonical RS UUID a0000000-0000-0000-0000-000000000099 must be an RS onboarding template.';
  END IF;

  IF v_rs.norm_code = 'IDEMO-RS' THEN
    -- Case B: already migrated — strict idempotent no-op
    RETURN;
  END IF;

  IF v_rs.norm_code <> 'IDEMO' THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_CANONICAL_RS_TEMPLATE_MISMATCH: Unexpected public_code (%) on canonical RS template.', v_rs.norm_code;
  END IF;

  -- Case A: Perform atomic cutover preserving UUID, passport_pin_hash, country_code, and country flag
  UPDATE public.partners
  SET
    public_code = 'IDEMO-RS',
    credential_version = credential_version + 1
  WHERE id = 'a0000000-0000-0000-0000-000000000099'::UUID;

  -- Revoke ONLY active sessions belonging to the canonical RS template (zero individual partner sessions touched)
  UPDATE public.partner_sessions
  SET revoked_at = v_now
  WHERE partner_id = 'a0000000-0000-0000-0000-000000000099'::UUID
    AND revoked_at IS NULL;
  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

  -- Emit single credential-free audit record
  INSERT INTO public.audit_logs (
    actor_auth_user_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    auth.uid(),
    'system_migration',
    'UNIVERSAL_PARTNER_TEMPLATE_NAMING_CUTOVER',
    'partners',
    'a0000000-0000-0000-0000-000000000099'::UUID,
    'success',
    pg_catalog.jsonb_build_object(
      'canonical_rs_uuid', 'a0000000-0000-0000-0000-000000000099',
      'country_code', 'RS',
      'previous_public_code', 'IDEMO',
      'new_public_code', 'IDEMO-RS',
      'previous_credential_version', v_rs.credential_version,
      'new_credential_version', v_rs.credential_version + 1,
      'revoked_template_sessions_count', v_revoked_count,
      'individual_sessions_touched', 0
    )
  );
END $$;

-- ============================================================================
-- 4. ENFORCE UNIVERSAL IDEMO-<ISO2> NAMING & PERMANENT LEGACY 'IDEMO' RESERVATION
-- ============================================================================

ALTER TABLE public.partners
  DROP CONSTRAINT IF EXISTS chk_partners_universal_template_naming;

ALTER TABLE public.partners
  ADD CONSTRAINT chk_partners_universal_template_naming
  CHECK (
    (
      is_onboarding_template IS TRUE
      AND UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) ~ '^[A-Z]{2}$'
      AND UPPER(pg_catalog.btrim(COALESCE(country_code, ''))) <> 'ZZ'
      AND UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) = ('IDEMO-' || UPPER(pg_catalog.btrim(country_code)))
      AND (
        UPPER(pg_catalog.btrim(country_code)) <> 'RS'
        OR id = 'a0000000-0000-0000-0000-000000000099'::UUID
      )
    )
    OR (
      is_onboarding_template IS FALSE
      AND NOT (
        UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) = 'IDEMO'
        OR UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) ~ '^IDEMO([-_[:space:]]|$)'
        OR LOWER(pg_catalog.btrim(COALESCE(public_code, ''))) = 'p-onboarding-template-000'
      )
    )
  );

-- ============================================================================
-- 5. UPDATE CREATOR PROVISIONING RPC (UNIVERSAL IDEMO-<ISO2> + CANONICAL RS UUID)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.idemo_creator_provision_onboarding_template_secure(
  p_country_code TEXT,
  p_public_code TEXT,
  p_initial_pin TEXT,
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
  v_code TEXT := UPPER(pg_catalog.btrim(COALESCE(p_public_code, '')));
  v_expected_code TEXT;
  v_pin TEXT := pg_catalog.btrim(COALESCE(p_initial_pin, ''));
  v_reason TEXT := NULLIF(pg_catalog.left(pg_catalog.btrim(COALESCE(p_reason, '')), 500), '');
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
  v_country RECORD;
  v_existing RECORD;
  v_template_id UUID;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authoritative verified Creator authentication is required.');
  END IF;

  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY', 'message', 'Only the verified Global IDEMO Creator may provision onboarding templates.');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2}$' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  IF v_cc = 'ZZ' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEST_COUNTRY_BLOCKED', 'message', 'Test countries cannot have onboarding templates.');
  END IF;

  v_expected_code := idemo_internal.expected_country_template_code(v_cc);
  IF v_expected_code IS NULL OR v_code <> v_expected_code THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_TEMPLATE_CODE_CONVENTION',
      'expected_code', v_expected_code,
      'message', pg_catalog.format('Template public_code for %s must be %s.', v_cc, COALESCE(v_expected_code, 'IDEMO-<ISO2>'))
    );
  END IF;

  IF v_pin !~ '^[0-9]{4}$'
     OR v_pin IN ('1234', '4321', '0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_TEMPLATE_PIN', 'message', 'Template PIN must be 4 non-trivial digits.');
  END IF;

  SELECT code, name_en, public_launch_status, is_test_country, partner_onboarding_enabled
  INTO v_country
  FROM public.countries
  WHERE UPPER(pg_catalog.btrim(code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;

  IF v_country.is_test_country IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEST_COUNTRY_BLOCKED');
  END IF;

  IF UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) NOT IN ('LIVE', 'STUDIO_DRAFT') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_ELIGIBLE', 'message', 'Templates can only be provisioned for LIVE or STUDIO_DRAFT countries.');
  END IF;

  SELECT id, country_code, is_onboarding_template, status
  INTO v_existing
  FROM public.partners
  WHERE LOWER(pg_catalog.btrim(public_code)) = LOWER(v_code)
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.is_onboarding_template IS NOT TRUE
       OR UPPER(pg_catalog.btrim(COALESCE(v_existing.country_code, ''))) <> v_cc THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_CODE_CONFLICT', 'message', 'Existing incompatible partner occupies this template code.');
    END IF;

    v_template_id := v_existing.id;

    UPDATE public.partners
    SET
      status = 'active'::public.partner_status,
      passport_pin_hash = extensions.crypt(v_pin, extensions.gen_salt('bf')),
      must_change_pin = TRUE,
      is_open_for_inquiries = FALSE,
      concierge_routing_eligible = FALSE,
      studio_verification_status = 'unverified',
      studio_lifecycle_stage = NULL,
      can_publish_privileges = FALSE,
      can_publish_private_escapes = FALSE,
      pin_reset_at = v_now,
      credential_version = credential_version + 1
    WHERE id = v_template_id;

    UPDATE public.partner_sessions
    SET revoked_at = v_now
    WHERE partner_id = v_template_id
      AND revoked_at IS NULL;
  ELSE
    -- Canonical RS UUID preserved when provisioning RS on a clean database
    IF v_cc = 'RS' THEN
      v_template_id := 'a0000000-0000-0000-0000-000000000099'::UUID;
    ELSE
      v_template_id := gen_random_uuid();
    END IF;

    INSERT INTO public.partners (
      id,
      name,
      public_code,
      passport_pin_hash,
      must_change_pin,
      status,
      is_open_for_inquiries,
      contact_preference,
      credential_version,
      country_code,
      is_onboarding_template,
      studio_verification_status,
      concierge_routing_eligible,
      studio_lifecycle_stage,
      can_publish_privileges,
      can_publish_private_escapes
    ) VALUES (
      v_template_id,
      'IDEMO Onboarding (' || v_cc || ')',
      v_code,
      extensions.crypt(v_pin, extensions.gen_salt('bf')),
      TRUE,
      'active'::public.partner_status,
      FALSE,
      'WhatsApp',
      1,
      v_cc,
      TRUE,
      'unverified',
      FALSE,
      NULL,
      FALSE,
      FALSE
    );
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_ONBOARDING_TEMPLATE_PROVISIONED',
    'partners',
    v_template_id,
    'success',
    pg_catalog.jsonb_build_object(
      'country_code', v_cc,
      'template_public_code', v_code,
      'partner_onboarding_enabled', v_country.partner_onboarding_enabled,
      'reason', v_reason
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'template_partner_id', v_template_id,
    'country_code', v_cc,
    'public_code', v_code,
    'partner_onboarding_enabled', v_country.partner_onboarding_enabled
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_provision_onboarding_template_secure(TEXT, TEXT, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_provision_onboarding_template_secure(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_provision_onboarding_template_secure(TEXT, TEXT, TEXT, TEXT) TO authenticated;

COMMIT;
