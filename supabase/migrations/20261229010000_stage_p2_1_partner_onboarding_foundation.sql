-- ============================================================================
-- IDEMO — STAGE P2.1 UNIVERSAL PARTNER ONBOARDING DATABASE FOUNDATION
-- Migration: 20261229010000_stage_p2_1_partner_onboarding_foundation.sql
-- Governance Version: 1.3 (Authoritative & Binding)
--
-- Scope & Invariants:
--   1. Transactional, strictly additive/hardening database foundation for
--      universal country-scoped partner onboarding across RS, ME, HR, HU,
--      ES, IT, GR, TR and future countries.
--   2. Preserves memorable user-chosen personal partner codes (1-16 chars)
--      and 4-digit personal PINs without email or auto-generated IDs.
--   3. Single authoritative account-creation RPC:
--      `public.complete_partner_onboarding_secure(...)`
--      Dedicated country-scoped template auth RPC:
--      `public.authenticate_partner_onboarding_login_secure(...)`
--      Preserves exact 6-arg `authenticate_partner_login` and 5-arg
--      `change_partner_pin_secure` with ZERO overlapping overloads.
--   4. All countries (including RS) default to partner_onboarding_enabled = FALSE.
--      Zero real credentials seeded; zero new country templates seeded.
--   5. Existing canonical RS template (a0000000-0000-0000-0000-000000000099)
--      classified ONLY after strict identity & zero-operational-record preflight.
--   6. Fails closed on missing authoritative Creator identity (never treats
--      auth.uid() IS NULL as Creator permission; zero transaction-local bypasses).
--   7. Prevents silent partners.country_code reassignment across approval,
--      drafting, credential changes, lifecycle updates, and admin operations.
--   8. Row-level AFTER UPDATE trigger on public.countries (without OF column
--      filter) guarantees template session revocation on both direct disablement
--      and indirect emergency suspension / PLANNED / test-country transitions.
--   9. Preserves Wave 3B.1, Closed-Loop Handshake (Principle 41), existing
--      legitimate partners, personal sessions, and commercial entitlements.
-- ============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS idemo_internal;

-- ============================================================================
-- 1. ADDITIVE COLUMNS (NULL-SAFE, DISABLED-BY-DEFAULT)
-- ============================================================================

ALTER TABLE public.countries
  ADD COLUMN IF NOT EXISTS partner_onboarding_enabled BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS is_onboarding_template BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.partner_sessions
  ADD COLUMN IF NOT EXISTS onboarding_country_code VARCHAR(8) NULL
    REFERENCES public.countries(code) ON UPDATE CASCADE;

-- ============================================================================
-- 2. MANDATORY PREFLIGHT CHECKS (FAIL EXPLICITLY — ZERO SILENT DATA REWRITES)
-- ============================================================================

DO $$
DECLARE
  v_dup_codes TEXT;
  v_conflict_idemo_ids TEXT;
  v_reserved_collisions TEXT;
  v_rs_tpl RECORD;
  v_op_count INTEGER := 0;
  v_table_count INTEGER := 0;
BEGIN
  -- 2.0 Verify Governance 1.3 authoritative identity helpers exist (fail closed)
  IF pg_catalog.to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_MISSING_HELPER: idemo_internal.user_is_creator(uuid) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_MISSING_HELPER: idemo_internal.user_is_super_admin(uuid) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.country_audit_resource_uuid(text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_MISSING_HELPER: idemo_internal.country_audit_resource_uuid(text) is required.';
  END IF;

  -- 2a. Verify zero case-insensitive duplicate partner public_code rows
  SELECT pg_catalog.string_agg(norm_code, ', ' ORDER BY norm_code)
  INTO v_dup_codes
  FROM (
    SELECT LOWER(pg_catalog.btrim(public_code)) AS norm_code
    FROM public.partners
    WHERE public_code IS NOT NULL
      AND pg_catalog.btrim(public_code) <> ''
    GROUP BY LOWER(pg_catalog.btrim(public_code))
    HAVING COUNT(*) > 1
  ) d;

  IF v_dup_codes IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_DUPLICATE_PARTNER_CODES: Case-insensitive duplicate public_code values detected (%). Resolve duplicates manually before applying P2.1.', v_dup_codes;
  END IF;

  -- 2b. Verify no non-canonical row holds public_code 'IDEMO'
  SELECT pg_catalog.string_agg(id::TEXT, ', ' ORDER BY id::TEXT)
  INTO v_conflict_idemo_ids
  FROM public.partners
  WHERE UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) = 'IDEMO'
    AND id <> 'a0000000-0000-0000-0000-000000000099'::UUID;

  IF v_conflict_idemo_ids IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_CONFLICTING_IDEMO_IDENTITY: Non-canonical partner row(s) hold public_code IDEMO (%).', v_conflict_idemo_ids;
  END IF;

  -- 2c. Verify no unclassified row occupies a reserved country template code (IDEMO-<CC>)
  SELECT pg_catalog.string_agg(id::TEXT || ':' || public_code, ', ' ORDER BY id::TEXT)
  INTO v_reserved_collisions
  FROM public.partners
  WHERE UPPER(pg_catalog.btrim(COALESCE(public_code, ''))) ~ '^IDEMO-[A-Z]{2,8}$'
    AND COALESCE(is_onboarding_template, FALSE) IS FALSE;

  IF v_reserved_collisions IS NOT NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED_RESERVED_TEMPLATE_CODE_COLLISION: Non-template row(s) occupy reserved IDEMO-<CC> code(s): %.', v_reserved_collisions;
  END IF;

  -- 2d. Strict preconditions before classifying canonical RS template row
  SELECT
    id,
    public_code,
    country_code,
    is_onboarding_template
  INTO v_rs_tpl
  FROM public.partners
  WHERE id = 'a0000000-0000-0000-0000-000000000099'::UUID;

  IF FOUND THEN
    IF UPPER(pg_catalog.btrim(COALESCE(v_rs_tpl.public_code, ''))) <> 'IDEMO'
       OR UPPER(pg_catalog.btrim(COALESCE(v_rs_tpl.country_code, ''))) <> 'RS' THEN
      RAISE EXCEPTION 'PREFLIGHT_FAILED_CANONICAL_RS_TEMPLATE_MISMATCH: Row a0000000-0000-0000-0000-000000000099 has public_code=% and country_code=% (expected IDEMO / RS).',
        COALESCE(v_rs_tpl.public_code, 'NULL'),
        COALESCE(v_rs_tpl.country_code, 'NULL');
    END IF;

    -- Confirm ZERO operational/Passport/inquiry records belong to the canonical RS template
    IF pg_catalog.to_regclass('public.partner_profile_content') IS NOT NULL THEN
      EXECUTE 'SELECT COUNT(*) FROM public.partner_profile_content WHERE partner_id = $1'
        INTO v_table_count USING v_rs_tpl.id;
      v_op_count := v_op_count + COALESCE(v_table_count, 0);
    END IF;

    IF pg_catalog.to_regclass('public.inquiry_matches') IS NOT NULL THEN
      EXECUTE 'SELECT COUNT(*) FROM public.inquiry_matches WHERE partner_id = $1'
        INTO v_table_count USING v_rs_tpl.id;
      v_op_count := v_op_count + COALESCE(v_table_count, 0);
    END IF;

    IF pg_catalog.to_regclass('public.recommendation_slot_reservations') IS NOT NULL THEN
      EXECUTE 'SELECT COUNT(*) FROM public.recommendation_slot_reservations WHERE partner_id = $1'
        INTO v_table_count USING v_rs_tpl.id;
      v_op_count := v_op_count + COALESCE(v_table_count, 0);
    END IF;

    IF pg_catalog.to_regclass('public.partner_proposals') IS NOT NULL THEN
      EXECUTE 'SELECT COUNT(*) FROM public.partner_proposals WHERE partner_id::TEXT = $1::TEXT'
        INTO v_table_count USING v_rs_tpl.id;
      v_op_count := v_op_count + COALESCE(v_table_count, 0);
    END IF;

    IF pg_catalog.to_regclass('public.partner_privileges') IS NOT NULL THEN
      EXECUTE 'SELECT COUNT(*) FROM public.partner_privileges WHERE partner_id = $1'
        INTO v_table_count USING v_rs_tpl.id;
      v_op_count := v_op_count + COALESCE(v_table_count, 0);
    END IF;

    IF pg_catalog.to_regclass('public.private_escape_offers') IS NOT NULL THEN
      EXECUTE 'SELECT COUNT(*) FROM public.private_escape_offers WHERE partner_id = $1'
        INTO v_table_count USING v_rs_tpl.id;
      v_op_count := v_op_count + COALESCE(v_table_count, 0);
    END IF;

    IF pg_catalog.to_regclass('public.personal_request_proposals') IS NOT NULL THEN
      EXECUTE 'SELECT COUNT(*) FROM public.personal_request_proposals WHERE partner_id = $1'
        INTO v_table_count USING v_rs_tpl.id;
      v_op_count := v_op_count + COALESCE(v_table_count, 0);
    END IF;

    IF v_op_count > 0 THEN
      RAISE EXCEPTION 'PREFLIGHT_FAILED_RS_TEMPLATE_HAS_OPERATIONAL_RECORDS: Canonical RS template a0000000-0000-0000-0000-000000000099 has % attached operational/Passport record(s).', v_op_count;
    END IF;

    -- Classify canonical RS template safely BEFORE installing template-flag protection trigger.
    -- Preserves existing passport_pin_hash untouched (ZERO credential literals in SQL).
    -- No-op on migration reapplication once already classified.
    UPDATE public.partners
    SET
      is_onboarding_template = TRUE,
      must_change_pin = TRUE,
      is_open_for_inquiries = FALSE,
      concierge_routing_eligible = FALSE,
      studio_verification_status = 'unverified',
      studio_lifecycle_stage = NULL,
      can_publish_privileges = FALSE,
      can_publish_private_escapes = FALSE
    WHERE id = 'a0000000-0000-0000-0000-000000000099'::UUID
      AND UPPER(pg_catalog.btrim(public_code)) = 'IDEMO'
      AND UPPER(pg_catalog.btrim(country_code)) = 'RS'
      AND (
        is_onboarding_template IS DISTINCT FROM TRUE
        OR must_change_pin IS DISTINCT FROM TRUE
        OR is_open_for_inquiries IS DISTINCT FROM FALSE
        OR concierge_routing_eligible IS DISTINCT FROM FALSE
        OR LOWER(COALESCE(studio_verification_status, '')) IS DISTINCT FROM 'unverified'
        OR studio_lifecycle_stage IS NOT NULL
        OR can_publish_privileges IS DISTINCT FROM FALSE
        OR can_publish_private_escapes IS DISTINCT FROM FALSE
      );
  END IF;
END $$;

-- ============================================================================
-- 3. NULL-SAFE CONSTRAINTS, INDEXES & IDEMPOTENCY TABLE
-- ============================================================================

-- 3a. Country onboarding eligibility CHECK (NULL-safe)
ALTER TABLE public.countries
  DROP CONSTRAINT IF EXISTS chk_countries_onboarding_requires_eligible_status;

ALTER TABLE public.countries
  ADD CONSTRAINT chk_countries_onboarding_requires_eligible_status
  CHECK (
    (partner_onboarding_enabled IS FALSE)
    OR (
      partner_onboarding_enabled IS TRUE
      AND is_test_country IS FALSE
      AND UPPER(pg_catalog.btrim(COALESCE(code, ''))) <> 'ZZ'
      AND UPPER(pg_catalog.btrim(COALESCE(public_launch_status, ''))) IN ('LIVE', 'STUDIO_DRAFT')
    )
  );

-- 3b. Template non-operational invariant CHECK (NULL-safe)
ALTER TABLE public.partners
  DROP CONSTRAINT IF EXISTS chk_partners_template_non_operational;

ALTER TABLE public.partners
  ADD CONSTRAINT chk_partners_template_non_operational
  CHECK (
    (is_onboarding_template IS FALSE)
    OR (
      is_onboarding_template IS TRUE
      AND is_open_for_inquiries IS FALSE
      AND concierge_routing_eligible IS FALSE
      AND studio_verification_status IS NOT NULL
      AND LOWER(pg_catalog.btrim(studio_verification_status)) = 'unverified'
      AND studio_lifecycle_stage IS NULL
      AND can_publish_privileges IS FALSE
      AND can_publish_private_escapes IS FALSE
      AND must_change_pin IS TRUE
      AND country_code IS NOT NULL
      AND UPPER(pg_catalog.btrim(country_code)) <> 'ZZ'
    )
  );

-- 3c. Case-insensitive uniqueness & single active template per country
CREATE UNIQUE INDEX IF NOT EXISTS uq_partners_public_code_lower
  ON public.partners (LOWER(pg_catalog.btrim(public_code)))
  WHERE public_code IS NOT NULL AND pg_catalog.btrim(public_code) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_partners_one_active_template_per_country
  ON public.partners (UPPER(pg_catalog.btrim(country_code)))
  WHERE is_onboarding_template IS TRUE
    AND status = 'active'::public.partner_status;

CREATE INDEX IF NOT EXISTS idx_partner_sessions_onboarding_country
  ON public.partner_sessions (partner_id, onboarding_country_code)
  WHERE revoked_at IS NULL;

-- 3d. Dedicated Registration Idempotency Table (zero credentials stored)
CREATE TABLE IF NOT EXISTS public.partner_onboarding_idempotency (
  template_partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE RESTRICT,
  idempotency_key UUID NOT NULL,
  template_session_id UUID NOT NULL REFERENCES public.partner_sessions(id) ON DELETE RESTRICT,
  template_session_token_hash TEXT NOT NULL,
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON UPDATE CASCADE,
  request_fingerprint_sha256 TEXT NOT NULL,
  created_partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE RESTRICT,
  created_public_code TEXT NOT NULL,
  created_partner_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::TEXT, pg_catalog.now()),
  PRIMARY KEY (template_partner_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_partner_onboarding_idempotency_session
  ON public.partner_onboarding_idempotency (template_session_id);

CREATE INDEX IF NOT EXISTS idx_partner_onboarding_idempotency_created_partner
  ON public.partner_onboarding_idempotency (created_partner_id);

ALTER TABLE public.partner_onboarding_idempotency ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.partner_onboarding_idempotency FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.partner_onboarding_idempotency TO service_role;

-- ============================================================================
-- 4. INTERNAL HELPER & TRIGGER FUNCTIONS (OWNER postgres, EMPTY search_path)
-- ============================================================================

-- 4a. Reserved template code pattern check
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

-- 4b. Canonical country template public_code helper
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
    WHEN UPPER(pg_catalog.btrim(COALESCE(p_country_code, ''))) = 'RS' THEN 'IDEMO'
    ELSE 'IDEMO-' || UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')))
  END;
$$;

ALTER FUNCTION idemo_internal.expected_country_template_code(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.expected_country_template_code(TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- 4c. Template check helper (NULL-safe: missing or TRUE treated conservatively)
CREATE OR REPLACE FUNCTION idemo_internal.is_partner_onboarding_template(
  p_partner_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT p.is_onboarding_template IS NOT FALSE FROM public.partners p WHERE p.id = p_partner_id),
    FALSE
  );
$$;

ALTER FUNCTION idemo_internal.is_partner_onboarding_template(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.is_partner_onboarding_template(UUID) FROM PUBLIC, anon, authenticated, service_role;

-- 4c-bis. Live DB-verified Studio country-scoped role check (Governance 1.3 SECURITY_MODEL.md Section 3:
--         Re-verifies active studio_country_access assignment + confirmed, unbanned, non-deleted auth.users
--         on every operation; NEVER trusts client JWT claims).
CREATE OR REPLACE FUNCTION idemo_internal.user_has_studio_country_role(
  p_user_id UUID,
  p_country_code TEXT,
  p_allowed_roles TEXT[]
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
BEGIN
  IF p_user_id IS NULL OR v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$'
     OR p_allowed_roles IS NULL OR COALESCE(pg_catalog.array_length(p_allowed_roles, 1), 0) = 0 THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.studio_country_access sca
    JOIN public.countries c
      ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(sca.country_code))
    JOIN auth.users u
      ON u.id = sca.auth_user_id
    WHERE sca.auth_user_id = p_user_id
      AND sca.is_active IS TRUE
      AND UPPER(pg_catalog.btrim(sca.country_code)) = v_cc
      AND sca.assigned_role = ANY(p_allowed_roles)
      AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= v_now)
  );
END;
$$;

ALTER FUNCTION idemo_internal.user_has_studio_country_role(UUID, TEXT, TEXT[]) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_has_studio_country_role(UUID, TEXT, TEXT[]) FROM PUBLIC, anon, authenticated, service_role;

-- 4d. BEFORE INSERT OR UPDATE trigger #1 on public.countries (alphabetically FIRST):
--     Coerces partner_onboarding_enabled = FALSE when country transitions to
--     SUSPENDED, PLANNED, or is_test_country = TRUE so emergency suspension
--     never fails against chk_countries_onboarding_requires_eligible_status.
CREATE OR REPLACE FUNCTION idemo_internal.cascade_suspend_country_onboarding()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.code, '')));
  v_new_status TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.public_launch_status, '')));
BEGIN
  IF NEW.partner_onboarding_enabled IS NULL THEN
    NEW.partner_onboarding_enabled := FALSE;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF COALESCE(NEW.is_test_country, FALSE) IS TRUE
       OR v_cc = 'ZZ'
       OR v_new_status IN ('SUSPENDED', 'PLANNED') THEN
      NEW.partner_onboarding_enabled := FALSE;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    IF (COALESCE(NEW.is_test_country, FALSE) IS TRUE OR v_cc = 'ZZ' OR v_new_status IN ('SUSPENDED', 'PLANNED'))
       AND NEW.partner_onboarding_enabled IS TRUE THEN
      RAISE EXCEPTION USING
        ERRCODE = '23514',
        MESSAGE = 'ONBOARDING_INELIGIBLE_COUNTRY: Cannot insert a test, suspended, or planned country with partner_onboarding_enabled = TRUE.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.cascade_suspend_country_onboarding() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.cascade_suspend_country_onboarding() FROM PUBLIC, anon, authenticated, service_role;

-- 4e. BEFORE INSERT OR UPDATE trigger on public.countries (exact existing name preserved):
--     Enforces Creator-exclusive governance fields AND unconditionally requires
--     verified Creator auth.uid() to enable partner_onboarding_enabled = TRUE
--     (NEVER treats auth.uid() IS NULL as permission).
CREATE OR REPLACE FUNCTION public.idemo_enforce_creator_country_governance_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_creator BOOLEAN := (v_uid IS NOT NULL AND idemo_internal.user_is_creator(v_uid));
  v_new_status TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.public_launch_status, '')));
  v_old_status TEXT := CASE WHEN TG_OP = 'UPDATE' THEN UPPER(pg_catalog.btrim(COALESCE(OLD.public_launch_status, ''))) ELSE '' END;
  v_enabling_onboarding BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_enabling_onboarding := (NEW.partner_onboarding_enabled IS TRUE);

    IF v_enabling_onboarding AND NOT v_is_creator THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'FORBIDDEN_CREATOR_ONBOARDING_ONLY: Enabling partner_onboarding_enabled requires authoritative verified IDEMO Creator identity.';
    END IF;

    IF v_uid IS NOT NULL AND NOT v_is_creator THEN
      IF COALESCE(NEW.allow_franchise_direct_publish, FALSE) IS TRUE THEN
        RAISE EXCEPTION USING
          ERRCODE = '42501',
          MESSAGE = 'FORBIDDEN_CREATOR_GOVERNANCE_ONLY: Only the verified IDEMO Creator may set allow_franchise_direct_publish.';
      END IF;
      IF COALESCE(NEW.is_test_country, FALSE) IS TRUE THEN
        RAISE EXCEPTION USING
          ERRCODE = '42501',
          MESSAGE = 'FORBIDDEN_CREATOR_GOVERNANCE_ONLY: Only the verified IDEMO Creator may set is_test_country.';
      END IF;
      IF v_new_status = 'LIVE' THEN
        RAISE EXCEPTION USING
          ERRCODE = '42501',
          MESSAGE = 'FORBIDDEN_CREATOR_ACTIVATION_ONLY: Initial country activation to LIVE is exclusive to the verified IDEMO Creator.';
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  -- TG_OP = 'UPDATE'
  v_enabling_onboarding := (
    COALESCE(OLD.partner_onboarding_enabled, FALSE) IS FALSE
    AND NEW.partner_onboarding_enabled IS TRUE
  );

  IF v_enabling_onboarding AND NOT v_is_creator THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'FORBIDDEN_CREATOR_ONBOARDING_ONLY: Enabling or reopening partner_onboarding_enabled requires authoritative verified IDEMO Creator identity.';
  END IF;

  IF v_uid IS NOT NULL AND NOT v_is_creator THEN
    IF COALESCE(NEW.allow_franchise_direct_publish, FALSE) IS DISTINCT FROM COALESCE(OLD.allow_franchise_direct_publish, FALSE) THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'FORBIDDEN_CREATOR_GOVERNANCE_ONLY: Only the verified IDEMO Creator may modify allow_franchise_direct_publish.';
    END IF;

    IF COALESCE(NEW.is_test_country, FALSE) IS DISTINCT FROM COALESCE(OLD.is_test_country, FALSE) THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'FORBIDDEN_CREATOR_GOVERNANCE_ONLY: Only the verified IDEMO Creator may modify is_test_country.';
    END IF;

    IF v_new_status = 'LIVE' AND v_old_status <> 'LIVE' THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'FORBIDDEN_CREATOR_ACTIVATION_ONLY: Initial country activation or re-activation to LIVE is exclusive to the verified IDEMO Creator.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.idemo_enforce_creator_country_governance_fields() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_enforce_creator_country_governance_fields() FROM PUBLIC, anon, authenticated, service_role;

-- 4f. Row-level AFTER UPDATE trigger on public.countries (WITHOUT OF column list):
--     Fires on BOTH direct partner_onboarding_enabled disablement AND indirect
--     transitions via public_launch_status ('SUSPENDED', 'PLANNED') or
--     is_test_country = TRUE. Increments template credential_version exactly once
--     and revokes ONLY template sessions (preserving individual partner sessions).
CREATE OR REPLACE FUNCTION idemo_internal.revoke_country_onboarding_template_sessions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.code, '')));
  v_old_status TEXT := UPPER(pg_catalog.btrim(COALESCE(OLD.public_launch_status, '')));
  v_new_status TEXT := UPPER(pg_catalog.btrim(COALESCE(NEW.public_launch_status, '')));
  v_should_revoke BOOLEAN := FALSE;
BEGIN
  IF COALESCE(OLD.partner_onboarding_enabled, FALSE) IS TRUE
     AND COALESCE(NEW.partner_onboarding_enabled, FALSE) IS FALSE THEN
    v_should_revoke := TRUE;
  ELSIF v_new_status IN ('SUSPENDED', 'PLANNED')
     AND v_new_status IS DISTINCT FROM v_old_status THEN
    v_should_revoke := TRUE;
  ELSIF COALESCE(NEW.is_test_country, FALSE) IS TRUE
     AND COALESCE(OLD.is_test_country, FALSE) IS FALSE THEN
    v_should_revoke := TRUE;
  END IF;

  IF v_should_revoke THEN
    UPDATE public.partners
    SET credential_version = credential_version + 1
    WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
      AND is_onboarding_template IS TRUE;

    UPDATE public.partner_sessions s
    SET revoked_at = timezone('utc'::TEXT, pg_catalog.now())
    FROM public.partners p
    WHERE s.partner_id = p.id
      AND p.is_onboarding_template IS TRUE
      AND UPPER(pg_catalog.btrim(p.country_code)) = v_cc
      AND s.revoked_at IS NULL;
  END IF;

  RETURN NULL;
END;
$$;

ALTER FUNCTION idemo_internal.revoke_country_onboarding_template_sessions() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.revoke_country_onboarding_template_sessions() FROM PUBLIC, anon, authenticated, service_role;

-- 4g. Partner country_code immutability trigger (ZERO transaction-local GUC bypass;
--     strictly requires authoritative verified Creator auth.uid()).
CREATE OR REPLACE FUNCTION idemo_internal.protect_partner_country_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF UPPER(pg_catalog.btrim(COALESCE(NEW.country_code, '')))
     IS DISTINCT FROM UPPER(pg_catalog.btrim(COALESCE(OLD.country_code, ''))) THEN
    IF v_uid IS NULL OR NOT idemo_internal.user_is_creator(v_uid) THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'FORBIDDEN_COUNTRY_OWNERSHIP_TRANSFER: Partner country_code is immutable and requires authoritative verified IDEMO Creator identity.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.protect_partner_country_ownership() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.protect_partner_country_ownership() FROM PUBLIC, anon, authenticated, service_role;

-- 4h. Template classification flag protection trigger (strictly Creator-only,
--     fails closed when auth.uid() IS NULL, NULL-safe).
CREATE OR REPLACE FUNCTION idemo_internal.protect_partner_template_classification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_creator BOOLEAN := (v_uid IS NOT NULL AND idemo_internal.user_is_creator(v_uid));
BEGIN
  IF NEW.is_onboarding_template IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '23502',
      MESSAGE = 'NULL_TEMPLATE_FLAG_FORBIDDEN: partners.is_onboarding_template cannot be NULL.';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.is_onboarding_template IS TRUE AND NOT v_is_creator THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'FORBIDDEN_TEMPLATE_CLASSIFICATION: Creating an onboarding template partner requires authoritative verified IDEMO Creator identity.';
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.is_onboarding_template IS DISTINCT FROM NEW.is_onboarding_template AND NOT v_is_creator THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'FORBIDDEN_TEMPLATE_CLASSIFICATION: Modifying is_onboarding_template requires authoritative verified IDEMO Creator identity.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.protect_partner_template_classification() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.protect_partner_template_classification() FROM PUBLIC, anon, authenticated, service_role;

-- 4i. Relational storage guard blocking onboarding template rows from owning
--     Passport drafts, uploads, inquiry matches, slot reservations, proposals,
--     privileges, private escapes, or personal request proposals.
CREATE OR REPLACE FUNCTION idemo_internal.reject_onboarding_template_operational_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner_id_text TEXT;
  v_is_template BOOLEAN := FALSE;
BEGIN
  v_partner_id_text := pg_catalog.btrim(COALESCE((pg_catalog.to_jsonb(NEW) ->> 'partner_id'), ''));

  IF v_partner_id_text <> '' THEN
    SELECT (p.is_onboarding_template IS NOT FALSE)
    INTO v_is_template
    FROM public.partners p
    WHERE p.id::TEXT = v_partner_id_text
       OR (p.public_code IS NOT NULL AND UPPER(pg_catalog.btrim(p.public_code)) = UPPER(v_partner_id_text))
    LIMIT 1;

    IF COALESCE(v_is_template, FALSE) IS TRUE THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN: Shared onboarding template accounts cannot own operational, Passport, inquiry, slot, or commercial records.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.reject_onboarding_template_operational_row() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.reject_onboarding_template_operational_row() FROM PUBLIC, anon, authenticated, service_role;

-- 4i-bis. Relational commercial eligibility guard for partner_privileges and private_escape_offers:
--         Ensures unverified, suspended/inactive, temp-PIN, or unentitled partners cannot create
--         or activate/publish commercial offers even via direct DB writes, while still allowing
--         Studio operators to archive/suspend/revoke existing rows of a suspended partner.
CREATE OR REPLACE FUNCTION idemo_internal.reject_unverified_partner_commercial_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner_id_text TEXT;
  v_partner RECORD;
  v_new_json JSONB := pg_catalog.to_jsonb(NEW);
  v_old_json JSONB := CASE WHEN TG_OP = 'UPDATE' THEN pg_catalog.to_jsonb(OLD) ELSE '{}'::JSONB END;
  v_new_status TEXT := LOWER(pg_catalog.btrim(COALESCE(v_new_json ->> 'status', v_new_json ->> 'offer_status', v_new_json ->> 'review_status', '')));
  v_old_status TEXT := LOWER(pg_catalog.btrim(COALESCE(v_old_json ->> 'status', v_old_json ->> 'offer_status', v_old_json ->> 'review_status', '')));
  v_requires_commercial_entitlement BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_requires_commercial_entitlement := TRUE;
  ELSIF TG_OP = 'UPDATE' THEN
    IF v_new_status NOT IN ('suspended', 'archived', 'closed', 'revoked', 'rejected', 'withdrawn', 'expired', 'inactive', 'paused', 'deleted')
       AND (
         v_new_status IS DISTINCT FROM v_old_status
         OR (v_new_json ->> 'partner_id') IS DISTINCT FROM (v_old_json ->> 'partner_id')
       ) THEN
      v_requires_commercial_entitlement := TRUE;
    END IF;
  END IF;

  IF NOT v_requires_commercial_entitlement THEN
    RETURN NEW;
  END IF;

  v_partner_id_text := pg_catalog.btrim(COALESCE(v_new_json ->> 'partner_id', ''));
  IF v_partner_id_text = '' THEN
    RETURN NEW;
  END IF;

  SELECT
    p.id,
    p.status::TEXT AS status_text,
    p.is_onboarding_template,
    COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
    LOWER(COALESCE(p.studio_verification_status, '')) AS studio_verif,
    COALESCE(p.can_publish_privileges, FALSE) AS can_publish_privileges,
    COALESCE(p.can_publish_private_escapes, FALSE) AS can_publish_private_escapes
  INTO v_partner
  FROM public.partners p
  WHERE p.id::TEXT = v_partner_id_text
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PARTNER_NOT_FOUND: Owning partner record does not exist.';
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN: Shared onboarding template accounts cannot own commercial offers.';
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PARTNER_NOT_ACTIVE: Inactive or suspended partners cannot create or publish commercial offers.';
  END IF;

  IF v_partner.must_change_pin IS TRUE THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PIN_CHANGE_REQUIRED: Temporary PIN must be replaced before creating commercial offers.';
  END IF;

  IF v_partner.studio_verif NOT IN ('verified', 'approved', 'public contact verified') THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'STUDIO_VERIFICATION_REQUIRED: Explicit Studio verification is required before creating or publishing commercial offers.';
  END IF;

  IF TG_TABLE_NAME = 'partner_privileges' AND v_partner.can_publish_privileges IS NOT TRUE THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PRIVILEGES_ENTITLEMENT_REQUIRED: Explicit Studio privileges entitlement is required.';
  END IF;

  IF TG_TABLE_NAME = 'private_escape_offers' AND v_partner.can_publish_private_escapes IS NOT TRUE THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PRIVATE_ESCAPES_ENTITLEMENT_REQUIRED: Explicit Studio Private Escapes entitlement is required.';
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.reject_unverified_partner_commercial_row() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.reject_unverified_partner_commercial_row() FROM PUBLIC, anon, authenticated, service_role;

-- 4j. Immutability trigger on partner_onboarding_idempotency
CREATE OR REPLACE FUNCTION idemo_internal.prevent_onboarding_idempotency_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION USING
    ERRCODE = '42501',
    MESSAGE = 'IDEMPOTENCY_RECORD_IMMUTABLE: partner_onboarding_idempotency records cannot be modified or deleted.';
END;
$$;

ALTER FUNCTION idemo_internal.prevent_onboarding_idempotency_mutation() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.prevent_onboarding_idempotency_mutation() FROM PUBLIC, anon, authenticated, service_role;

-- ============================================================================
-- 5. ATTACH TRIGGERS (EXPLICITLY VERIFIED ORDERING)
-- ============================================================================
-- Trigger firing order on public.countries (alphabetical for BEFORE):
--   1. trg_a_countries_cascade_suspend_onboarding (BEFORE INSERT OR UPDATE)
--   2. trg_idemo_enforce_country_activation_media_standard (existing BEFORE UPDATE)
--   3. trg_idemo_enforce_creator_country_governance_fields (BEFORE INSERT OR UPDATE)
--   4. trg_z_countries_revoke_templates_on_disable (AFTER UPDATE, NO OF-column filter)

DROP TRIGGER IF EXISTS trg_a_countries_cascade_suspend_onboarding ON public.countries;
CREATE TRIGGER trg_a_countries_cascade_suspend_onboarding
  BEFORE INSERT OR UPDATE ON public.countries
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.cascade_suspend_country_onboarding();

DROP TRIGGER IF EXISTS trg_idemo_enforce_creator_country_governance_fields ON public.countries;
CREATE TRIGGER trg_idemo_enforce_creator_country_governance_fields
  BEFORE INSERT OR UPDATE ON public.countries
  FOR EACH ROW
  EXECUTE FUNCTION public.idemo_enforce_creator_country_governance_fields();

DROP TRIGGER IF EXISTS trg_z_countries_revoke_templates_on_disable ON public.countries;
CREATE TRIGGER trg_z_countries_revoke_templates_on_disable
  AFTER UPDATE ON public.countries
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.revoke_country_onboarding_template_sessions();

-- Protection triggers on public.partners
DROP TRIGGER IF EXISTS trg_partners_protect_country_ownership ON public.partners;
CREATE TRIGGER trg_partners_protect_country_ownership
  BEFORE UPDATE OF country_code ON public.partners
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.protect_partner_country_ownership();

DROP TRIGGER IF EXISTS trg_partners_protect_template_classification ON public.partners;
CREATE TRIGGER trg_partners_protect_template_classification
  BEFORE INSERT OR UPDATE OF is_onboarding_template ON public.partners
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.protect_partner_template_classification();

-- Immutability trigger on public.partner_onboarding_idempotency
DROP TRIGGER IF EXISTS trg_poi_immutable ON public.partner_onboarding_idempotency;
CREATE TRIGGER trg_poi_immutable
  BEFORE UPDATE OR DELETE ON public.partner_onboarding_idempotency
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.prevent_onboarding_idempotency_mutation();

-- Relational template-isolation triggers on all verified existing operational tables
DO $$
DECLARE
  v_tbl TEXT;
  v_trg TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'partner_profile_content',
    'partner_profile_upload_authorizations',
    'inquiry_matches',
    'recommendation_slot_reservations',
    'partner_proposals',
    'partner_privileges',
    'private_escape_offers',
    'personal_request_proposals'
  ]
  LOOP
    IF pg_catalog.to_regclass('public.' || v_tbl) IS NOT NULL THEN
      v_trg := 'trg_' || v_tbl || '_reject_onboarding_template';
      EXECUTE pg_catalog.format('DROP TRIGGER IF EXISTS %I ON public.%I;', v_trg, v_tbl);
      EXECUTE pg_catalog.format(
        'CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION idemo_internal.reject_onboarding_template_operational_row();',
        v_trg,
        v_tbl
      );
    END IF;
  END LOOP;

  -- Relational commercial eligibility guard on Partner Privileges and Private Escapes tables
  FOREACH v_tbl IN ARRAY ARRAY[
    'partner_privileges',
    'private_escape_offers'
  ]
  LOOP
    IF pg_catalog.to_regclass('public.' || v_tbl) IS NOT NULL THEN
      v_trg := 'trg_' || v_tbl || '_reject_unverified_commercial';
      EXECUTE pg_catalog.format('DROP TRIGGER IF EXISTS %I ON public.%I;', v_trg, v_tbl);
      EXECUTE pg_catalog.format(
        'CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION idemo_internal.reject_unverified_partner_commercial_row();',
        v_trg,
        v_tbl
      );
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- 6. AUTHENTICATION, SESSION VALIDATION & ONBOARDING COMPLETION RPCS
--    (ZERO OVERLAPPING OVERLOADS; EXACT SINGLE ACCOUNT-CREATION PATH)
-- ============================================================================

-- 6a. Existing 6-arg authenticate_partner_login (IN-PLACE, INDIVIDUAL PARTNERS ONLY)
CREATE OR REPLACE FUNCTION public.authenticate_partner_login(
  p_public_code TEXT,
  p_pin TEXT,
  p_token_hash TEXT,
  p_expires_at TIMESTAMP WITH TIME ZONE,
  p_source_hash TEXT,
  p_partner_code_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_recent_failed_code INT;
  v_recent_failed_source INT;
  v_partner_rec RECORD;
  v_pin_valid BOOLEAN;
  v_session_id UUID;
BEGIN
  IF p_public_code IS NULL OR pg_catalog.btrim(p_public_code) = ''
     OR p_pin IS NULL OR pg_catalog.btrim(p_pin) = ''
     OR p_token_hash IS NULL OR pg_catalog.btrim(p_token_hash) = ''
     OR p_expires_at IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_CREDENTIALS',
      'message', 'Invalid partner code or PIN.'
    );
  END IF;

  -- Rate limit checks (individual partner accounts: 5 per code / 20 per source in 15 mins)
  SELECT COUNT(*) INTO v_recent_failed_code
  FROM public.partner_login_attempts
  WHERE partner_code_hash = p_partner_code_hash
    AND success = FALSE
    AND attempted_at > (timezone('utc'::TEXT, pg_catalog.now()) - INTERVAL '15 minutes');

  IF v_recent_failed_code >= 5 THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'RATE_LIMITED',
      'message', 'Too many failed login attempts for this account. Please wait 15 minutes.'
    );
  END IF;

  SELECT COUNT(*) INTO v_recent_failed_source
  FROM public.partner_login_attempts
  WHERE source_hash = p_source_hash
    AND success = FALSE
    AND attempted_at > (timezone('utc'::TEXT, pg_catalog.now()) - INTERVAL '15 minutes');

  IF v_recent_failed_source >= 20 THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'RATE_LIMITED',
      'message', 'Too many requests from this device. Please wait 15 minutes.'
    );
  END IF;

  -- Lookup partner case-insensitively
  SELECT
    id,
    public_code,
    name,
    status,
    passport_pin_hash,
    credential_version,
    must_change_pin,
    country_code,
    is_onboarding_template
  INTO v_partner_rec
  FROM public.partners
  WHERE LOWER(pg_catalog.btrim(public_code)) = LOWER(pg_catalog.btrim(p_public_code))
    AND status = 'active'::public.partner_status
  LIMIT 1;

  -- Shared onboarding templates MUST use country-scoped authenticate_partner_onboarding_login_secure
  IF v_partner_rec.id IS NOT NULL AND v_partner_rec.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'USE_COUNTRY_SCOPED_ONBOARDING_AUTH',
      'message', 'Shared onboarding credentials require country-scoped onboarding authentication.'
    );
  END IF;

  IF v_partner_rec.id IS NULL OR v_partner_rec.passport_pin_hash IS NULL THEN
    INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
    VALUES (p_partner_code_hash, p_source_hash, FALSE);

    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_CREDENTIALS',
      'message', 'Invalid partner code or PIN.'
    );
  END IF;

  v_pin_valid := (v_partner_rec.passport_pin_hash = extensions.crypt(pg_catalog.btrim(p_pin), v_partner_rec.passport_pin_hash));

  IF NOT v_pin_valid THEN
    INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
    VALUES (p_partner_code_hash, p_source_hash, FALSE);

    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_CREDENTIALS',
      'message', 'Invalid partner code or PIN.'
    );
  END IF;

  INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
  VALUES (p_partner_code_hash, p_source_hash, TRUE);

  INSERT INTO public.partner_sessions (
    partner_id,
    token_hash,
    credential_version,
    expires_at,
    created_source_hash,
    onboarding_country_code
  ) VALUES (
    v_partner_rec.id,
    p_token_hash,
    v_partner_rec.credential_version,
    p_expires_at,
    p_source_hash,
    NULL
  )
  RETURNING id INTO v_session_id;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'partner_id', v_partner_rec.id,
    'public_code', v_partner_rec.public_code,
    'name', v_partner_rec.name,
    'country_code', v_partner_rec.country_code,
    'is_onboarding_template', FALSE,
    'must_change_pin', v_partner_rec.must_change_pin,
    'credential_version', v_partner_rec.credential_version,
    'expires_at', p_expires_at
  );
END;
$$;

ALTER FUNCTION public.authenticate_partner_login(TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.authenticate_partner_login(TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.authenticate_partner_login(TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) TO service_role;

-- 6b. Dedicated Country-Scoped Template Login RPC (MANDATORY p_expected_country_code, NO DEFAULT)
CREATE OR REPLACE FUNCTION public.authenticate_partner_onboarding_login_secure(
  p_public_code TEXT,
  p_pin TEXT,
  p_token_hash TEXT,
  p_expires_at TIMESTAMP WITH TIME ZONE,
  p_source_hash TEXT,
  p_partner_code_hash TEXT,
  p_expected_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_expected_country_code, '')));
  v_code_clean TEXT := UPPER(pg_catalog.btrim(COALESCE(p_public_code, '')));
  v_country RECORD;
  v_template RECORD;
  v_recent_failed_code INT;
  v_recent_failed_source INT;
  v_pin_valid BOOLEAN;
  v_effective_expires TIMESTAMPTZ;
  v_session_id UUID;
BEGIN
  -- 1. Mandatory explicit country context (NEVER default to RS)
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'MISSING_COUNTRY_CONTEXT',
      'message', 'An explicit destination country code is required for partner onboarding.'
    );
  END IF;

  IF v_cc = 'ZZ' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'TEST_COUNTRY_BLOCKED',
      'message', 'Partner onboarding is permanently disabled for test countries.'
    );
  END IF;

  IF v_code_clean = '' OR p_pin IS NULL OR pg_catalog.btrim(p_pin) = ''
     OR p_token_hash IS NULL OR pg_catalog.btrim(p_token_hash) = ''
     OR p_expires_at IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_CREDENTIALS',
      'message', 'Invalid onboarding code or PIN.'
    );
  END IF;

  -- 2. Verify country eligibility & onboarding enablement
  SELECT
    code,
    public_launch_status,
    is_test_country,
    partner_onboarding_enabled
  INTO v_country
  FROM public.countries
  WHERE UPPER(pg_catalog.btrim(code)) = v_cc;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'COUNTRY_NOT_FOUND',
      'message', 'Unknown destination country.'
    );
  END IF;

  IF v_country.is_test_country IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'TEST_COUNTRY_BLOCKED',
      'message', 'Partner onboarding is permanently disabled for test countries.'
    );
  END IF;

  IF UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) NOT IN ('LIVE', 'STUDIO_DRAFT') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'COUNTRY_NOT_ELIGIBLE',
      'message', 'Partner onboarding is unavailable for this country status.'
    );
  END IF;

  IF v_country.partner_onboarding_enabled IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'COUNTRY_ONBOARDING_DISABLED',
      'message', 'Partner onboarding is currently disabled for this country.'
    );
  END IF;

  -- 3. Source-scoped rate limits for shared onboarding template
  SELECT COUNT(*) INTO v_recent_failed_code
  FROM public.partner_login_attempts
  WHERE partner_code_hash = p_partner_code_hash
    AND source_hash = p_source_hash
    AND success = FALSE
    AND attempted_at > (timezone('utc'::TEXT, pg_catalog.now()) - INTERVAL '15 minutes');

  IF v_recent_failed_code >= 10 THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'RATE_LIMITED',
      'message', 'Too many failed onboarding attempts from this device. Please wait 15 minutes.'
    );
  END IF;

  SELECT COUNT(*) INTO v_recent_failed_source
  FROM public.partner_login_attempts
  WHERE source_hash = p_source_hash
    AND success = FALSE
    AND attempted_at > (timezone('utc'::TEXT, pg_catalog.now()) - INTERVAL '15 minutes');

  IF v_recent_failed_source >= 20 THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'RATE_LIMITED',
      'message', 'Too many requests from this device. Please wait 15 minutes.'
    );
  END IF;

  -- 4. Lookup active template row matching BOTH code and expected country
  SELECT
    id,
    public_code,
    name,
    status,
    passport_pin_hash,
    credential_version,
    must_change_pin,
    country_code,
    is_onboarding_template
  INTO v_template
  FROM public.partners
  WHERE LOWER(pg_catalog.btrim(public_code)) = LOWER(v_code_clean)
    AND is_onboarding_template IS TRUE
    AND status = 'active'::public.partner_status
  LIMIT 1;

  IF v_template.id IS NULL OR v_template.passport_pin_hash IS NULL THEN
    INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
    VALUES (p_partner_code_hash, p_source_hash, FALSE);

    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_CREDENTIALS',
      'message', 'Invalid onboarding code or PIN.'
    );
  END IF;

  IF UPPER(pg_catalog.btrim(COALESCE(v_template.country_code, ''))) <> v_cc THEN
    INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
    VALUES (p_partner_code_hash, p_source_hash, FALSE);

    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'TEMPLATE_COUNTRY_MISMATCH',
      'message', 'This onboarding code is not authorized for the selected destination country.'
    );
  END IF;

  -- 5. Verify template PIN
  v_pin_valid := (v_template.passport_pin_hash = extensions.crypt(pg_catalog.btrim(p_pin), v_template.passport_pin_hash));

  IF NOT v_pin_valid THEN
    INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
    VALUES (p_partner_code_hash, p_source_hash, FALSE);

    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_CREDENTIALS',
      'message', 'Invalid onboarding code or PIN.'
    );
  END IF;

  DELETE FROM public.partner_login_attempts
  WHERE partner_code_hash = p_partner_code_hash
    AND source_hash = p_source_hash
    AND success = FALSE;

  INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
  VALUES (p_partner_code_hash, p_source_hash, TRUE);

  -- Cap template onboarding session TTL to max 2 hours
  v_effective_expires := LEAST(p_expires_at, timezone('utc'::TEXT, pg_catalog.now()) + INTERVAL '2 hours');

  INSERT INTO public.partner_sessions (
    partner_id,
    token_hash,
    credential_version,
    expires_at,
    created_source_hash,
    onboarding_country_code
  ) VALUES (
    v_template.id,
    p_token_hash,
    v_template.credential_version,
    v_effective_expires,
    p_source_hash,
    v_cc
  )
  RETURNING id INTO v_session_id;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'session_id', v_session_id,
    'partner_id', v_template.id,
    'public_code', v_template.public_code,
    'name', v_template.name,
    'country_code', v_cc,
    'is_onboarding_template', TRUE,
    'must_change_pin', TRUE,
    'credential_version', v_template.credential_version,
    'expires_at', v_effective_expires
  );
END;
$$;

ALTER FUNCTION public.authenticate_partner_onboarding_login_secure(TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.authenticate_partner_onboarding_login_secure(TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.authenticate_partner_onboarding_login_secure(TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT, TEXT) TO service_role;

-- 6c. Hardened validate_partner_session (preserves exact 1-arg signature)
CREATE OR REPLACE FUNCTION public.validate_partner_session(
  p_token_hash TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_session_rec RECORD;
  v_country RECORD;
BEGIN
  SELECT
    s.id AS session_id,
    s.partner_id,
    s.credential_version AS session_cred_version,
    s.expires_at,
    s.onboarding_country_code,
    p.public_code,
    p.name,
    p.status,
    p.must_change_pin,
    p.credential_version AS partner_cred_version,
    p.country_code,
    p.is_onboarding_template
  INTO v_session_rec
  FROM public.partner_sessions s
  JOIN public.partners p ON p.id = s.partner_id
  WHERE s.token_hash = p_token_hash
    AND s.revoked_at IS NULL
    AND s.expires_at > timezone('utc'::TEXT, pg_catalog.now());

  IF v_session_rec.session_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'valid', FALSE,
      'error_code', 'SESSION_EXPIRED',
      'message', 'Session is invalid or expired.'
    );
  END IF;

  IF v_session_rec.status <> 'active'::public.partner_status THEN
    RETURN pg_catalog.jsonb_build_object(
      'valid', FALSE,
      'error_code', 'PARTNER_INACTIVE',
      'message', 'Partner account is not active.'
    );
  END IF;

  IF v_session_rec.session_cred_version <> v_session_rec.partner_cred_version THEN
    RETURN pg_catalog.jsonb_build_object(
      'valid', FALSE,
      'error_code', 'CREDENTIALS_CHANGED',
      'message', 'Partner credentials have changed. Please log in again.'
    );
  END IF;

  -- Template sessions MUST remain bound to an enabled, non-test, eligible country
  IF v_session_rec.is_onboarding_template IS NOT FALSE THEN
    IF v_session_rec.onboarding_country_code IS NULL
       OR UPPER(pg_catalog.btrim(v_session_rec.onboarding_country_code)) <> UPPER(pg_catalog.btrim(COALESCE(v_session_rec.country_code, ''))) THEN
      RETURN pg_catalog.jsonb_build_object(
        'valid', FALSE,
        'error_code', 'ONBOARDING_COUNTRY_MISMATCH',
        'message', 'Onboarding session country context is invalid.'
      );
    END IF;

    SELECT code, public_launch_status, is_test_country, partner_onboarding_enabled
    INTO v_country
    FROM public.countries
    WHERE UPPER(pg_catalog.btrim(code)) = UPPER(pg_catalog.btrim(v_session_rec.onboarding_country_code));

    IF NOT FOUND
       OR v_country.is_test_country IS NOT FALSE
       OR UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) NOT IN ('LIVE', 'STUDIO_DRAFT')
       OR v_country.partner_onboarding_enabled IS NOT TRUE THEN
      RETURN pg_catalog.jsonb_build_object(
        'valid', FALSE,
        'error_code', 'COUNTRY_ONBOARDING_DISABLED',
        'message', 'Partner onboarding is currently disabled for this country.'
      );
    END IF;
  END IF;

  UPDATE public.partner_sessions
  SET last_used_at = timezone('utc'::TEXT, pg_catalog.now())
  WHERE id = v_session_rec.session_id;

  RETURN pg_catalog.jsonb_build_object(
    'valid', TRUE,
    'session_id', v_session_rec.session_id,
    'partner_id', v_session_rec.partner_id,
    'public_code', v_session_rec.public_code,
    'name', v_session_rec.name,
    'country_code', v_session_rec.country_code,
    'is_onboarding_template', (v_session_rec.is_onboarding_template IS TRUE),
    'onboarding_country_code', v_session_rec.onboarding_country_code,
    'must_change_pin', v_session_rec.must_change_pin,
    'expires_at', v_session_rec.expires_at
  );
END;
$$;

ALTER FUNCTION public.validate_partner_session(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.validate_partner_session(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_partner_session(TEXT) TO service_role;

-- 6d. SOLE Authoritative First-Time Account Creation RPC (7-ARG, SESSION-RESOLVED TEMPLATE)
--     - Resolves template identity strictly from p_template_session_token_hash (ZERO client-supplied UUID).
--     - Preserves memorable user-chosen personal partner code (1-16 chars) & 4-digit PIN.
--     - Does NOT issue a personal session (frozen single handoff contract: P2.3 calls
--       authenticate_partner_login once after completion -> zero duplicate sessions).
--     - Keeps validate_partner_session unweakened (revoked_at IS NULL); same-session recovery
--       flows directly through this RPC using the original (token_hash, idempotency_key).
--     - Verifies original p_new_pin against authoritative partners.passport_pin_hash on replay
--       (ZERO PIN/hash storage in partner_onboarding_idempotency or audit_logs), rate-limits
--       mismatched replay attempts via partner_login_attempts, and handles post-onboarding PIN
--       changes cleanly via ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN.
DROP FUNCTION IF EXISTS public.complete_partner_onboarding_secure(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID);

CREATE OR REPLACE FUNCTION public.complete_partner_onboarding_secure(
  p_template_session_token_hash TEXT,
  p_current_pin TEXT,
  p_new_pin TEXT,
  p_confirm_new_pin TEXT,
  p_partner_name TEXT,
  p_expected_country_code TEXT,
  p_idempotency_key UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_expected_country_code, '')));
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
  v_name_clean TEXT;
  v_code_clean TEXT;
  v_new_pin TEXT := pg_catalog.btrim(COALESCE(p_new_pin, ''));
  v_confirm_pin TEXT := pg_catalog.btrim(COALESCE(p_confirm_new_pin, ''));
  v_current_pin TEXT := pg_catalog.btrim(COALESCE(p_current_pin, ''));
  v_numeric_code TEXT;
  v_fingerprint TEXT;
  v_session_partner_id UUID;
  v_country RECORD;
  v_template RECORD;
  v_session RECORD;
  v_idem RECORD;
  v_created_partner RECORD;
  v_replay_rate_hash TEXT;
  v_replay_source_hash TEXT;
  v_recent_replay_failures INT := 0;
  v_new_partner_id UUID;
BEGIN
  -- 1. Mandatory structural inputs (NEVER silently default country_code to RS)
  IF p_template_session_token_hash IS NULL OR pg_catalog.btrim(p_template_session_token_hash) = '' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'MISSING_SESSION', 'message', 'Authorized onboarding session is required.');
  END IF;

  IF p_idempotency_key IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'MISSING_IDEMPOTENCY_KEY', 'message', 'A registration idempotency key is required.');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'MISSING_COUNTRY_CONTEXT', 'message', 'An explicit destination country code is required for registration.');
  END IF;

  IF v_cc = 'ZZ' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'TEST_COUNTRY_BLOCKED', 'message', 'Registration is permanently disabled for test countries.');
  END IF;

  -- 2. Validate memorable personal partner code & PIN before locking
  v_name_clean := NULLIF(pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_partner_name, ''), '\s+', ' ', 'g')), '');

  IF v_name_clean IS NULL OR pg_catalog.char_length(v_name_clean) = 0 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'NAME_REQUIRED', 'message', 'Molimo unesite naziv/kod partnera za kreiranje naloga.');
  END IF;

  IF pg_catalog.char_length(v_name_clean) > 16 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'NAME_TOO_LONG', 'message', 'Naziv partnera ne može biti duži od 16 karaktera.');
  END IF;

  IF v_name_clean ~ '[[:cntrl:]:<>"]' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'INVALID_PARTNER_CODE_FORMAT', 'message', 'Naziv/kod partnera sadrži nedozvoljene karaktere.');
  END IF;

  v_code_clean := UPPER(v_name_clean);

  IF idemo_internal.is_reserved_partner_code(v_code_clean) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'CODE_RESERVED', 'message', 'Izabrani naziv/kod pripada rezervisanom IDEMO prostoru. Izaberite svoj jedinstveni kod partnera.');
  END IF;

  IF v_confirm_pin LIKE '%:%' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'INVALID_PIN_FORMAT', 'message', 'PIN mora sadržati tačno 4 cifre.');
  END IF;

  IF v_new_pin <> v_confirm_pin THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'PIN_MISMATCH', 'message', 'Novi PIN i potvrda se ne poklapaju.');
  END IF;

  IF v_new_pin !~ '^[0-9]{4}$' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'INVALID_PIN_FORMAT', 'message', 'PIN mora sadržati tačno 4 cifre.');
  END IF;

  IF v_new_pin IN ('1234', '4321') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'TRIVIAL_PIN', 'message', 'PIN ne sme biti sekvencijalan.');
  END IF;

  IF v_new_pin IN ('0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'REPEATED_PIN', 'message', 'PIN ne sme sadržati sve iste cifre.');
  END IF;

  IF v_new_pin = v_current_pin THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'PIN_REUSE', 'message', 'Novi PIN ne može biti isti kao aktivacioni PIN.');
  END IF;

  v_numeric_code := pg_catalog.regexp_replace(v_code_clean, '[^0-9]', '', 'g');
  IF v_numeric_code <> '' AND v_new_pin = v_numeric_code THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'PIN_EQUAL_CODE', 'message', 'PIN ne sme biti jednak kodu partnera.');
  END IF;

  -- Credential-free request fingerprint (never hashes or stores plaintext PIN)
  v_fingerprint := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(v_cc || '|' || LOWER(v_code_clean), 'UTF8')),
    'hex'
  );

  -- 3. Resolve owning template_partner_id strictly from the session token hash (NO client UUID)
  SELECT s.partner_id
  INTO v_session_partner_id
  FROM public.partner_sessions s
  WHERE s.token_hash = p_template_session_token_hash
  LIMIT 1;

  IF v_session_partner_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'ONBOARDING_SESSION_INVALID', 'message', 'Onboarding session is invalid.');
  END IF;

  -- Deadlock-free deterministic row locking: countries -> template partners -> partner_sessions
  SELECT code, public_launch_status, is_test_country, partner_onboarding_enabled
  INTO v_country
  FROM public.countries
  WHERE UPPER(pg_catalog.btrim(code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'COUNTRY_NOT_FOUND', 'message', 'Unknown destination country.');
  END IF;

  IF v_country.is_test_country IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'TEST_COUNTRY_BLOCKED', 'message', 'Registration is permanently disabled for test countries.');
  END IF;

  IF UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) NOT IN ('LIVE', 'STUDIO_DRAFT') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'COUNTRY_NOT_ELIGIBLE', 'message', 'Partner onboarding is unavailable for this country status.');
  END IF;

  IF v_country.partner_onboarding_enabled IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'COUNTRY_ONBOARDING_DISABLED', 'message', 'Partner onboarding is currently disabled for this country.');
  END IF;

  SELECT
    id,
    public_code,
    name,
    status,
    passport_pin_hash,
    credential_version,
    country_code,
    is_onboarding_template
  INTO v_template
  FROM public.partners
  WHERE id = v_session_partner_id
  FOR UPDATE;

  IF NOT FOUND OR v_template.is_onboarding_template IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'INVALID_TEMPLATE', 'message', 'Onboarding completion requires a valid shared template account.');
  END IF;

  IF v_template.status <> 'active'::public.partner_status OR v_template.passport_pin_hash IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'TEMPLATE_INACTIVE', 'message', 'Onboarding template is no longer active.');
  END IF;

  IF UPPER(pg_catalog.btrim(COALESCE(v_template.country_code, ''))) <> v_cc THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'TEMPLATE_COUNTRY_MISMATCH', 'message', 'Template country ownership does not match expected country.');
  END IF;

  -- Lock the caller's onboarding session (must belong to this template & country)
  SELECT
    id,
    partner_id,
    token_hash,
    credential_version,
    expires_at,
    revoked_at,
    onboarding_country_code
  INTO v_session
  FROM public.partner_sessions
  WHERE token_hash = p_template_session_token_hash
    AND partner_id = v_template.id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'ONBOARDING_SESSION_INVALID', 'message', 'Onboarding session is invalid.');
  END IF;

  IF v_session.onboarding_country_code IS NULL
     OR UPPER(pg_catalog.btrim(v_session.onboarding_country_code)) <> v_cc THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'ONBOARDING_COUNTRY_MISMATCH', 'message', 'Onboarding session country context does not match expected country.');
  END IF;

  IF v_session.expires_at <= v_now THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'SESSION_EXPIRED', 'message', 'Onboarding session has expired.');
  END IF;

  IF v_session.credential_version <> v_template.credential_version THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'CREDENTIALS_CHANGED', 'message', 'Onboarding credentials were rotated or revoked. Please re-authenticate.');
  END IF;

  -- Verify template PIN before checking or disclosing any idempotency replay
  IF v_template.passport_pin_hash <> extensions.crypt(v_current_pin, v_template.passport_pin_hash) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'INVALID_CURRENT_PIN', 'message', 'Nevažeći aktivacioni PIN.');
  END IF;

  -- 4. Revalidate ownership-bound idempotency record BEFORE checking revoked_at:
  --    A consumed session can ONLY recover its exact original registration under matching
  --    (template_session_id, token_hash, country_code, fingerprint) AND verified original PIN.
  SELECT *
  INTO v_idem
  FROM public.partner_onboarding_idempotency
  WHERE template_partner_id = v_template.id
    AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    -- Strict ownership revalidation: NEVER disclose prior result to a different session or country
    IF v_idem.template_session_id <> v_session.id
       OR v_idem.template_session_token_hash <> p_template_session_token_hash THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'IDEMPOTENCY_UNAUTHORIZED_REPLAY',
        'message', 'Idempotency key is bound to a different onboarding session.'
      );
    END IF;

    IF UPPER(pg_catalog.btrim(v_idem.country_code)) <> v_cc THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'IDEMPOTENCY_COUNTRY_MISMATCH',
        'message', 'Idempotency key is bound to a different destination country.'
      );
    END IF;

    IF v_idem.request_fingerprint_sha256 <> v_fingerprint THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'IDEMPOTENCY_PAYLOAD_CONFLICT',
        'message', 'Idempotency key was already used with a different partner code.'
      );
    END IF;

    -- Rate-limit mismatched replay attempts (prevents PIN probing through replay)
    v_replay_rate_hash := 'onboarding_replay:' || pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(v_template.id::TEXT || ':' || p_idempotency_key::TEXT, 'UTF8')),
      'hex'
    );
    v_replay_source_hash := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(p_template_session_token_hash, 'UTF8')),
      'hex'
    );

    SELECT COUNT(*) INTO v_recent_replay_failures
    FROM public.partner_login_attempts
    WHERE partner_code_hash = v_replay_rate_hash
      AND success = FALSE
      AND attempted_at > (v_now - INTERVAL '15 minutes');

    IF v_recent_replay_failures >= 5 THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'RATE_LIMITED',
        'message', 'Too many mismatched onboarding recovery attempts. Please wait 15 minutes or sign in with your personal credentials.'
      );
    END IF;

    -- Fetch authoritative created partner row (ZERO PINs stored in partner_onboarding_idempotency)
    SELECT
      id,
      public_code,
      name,
      country_code,
      passport_pin_hash,
      credential_version,
      pin_changed_at,
      pin_reset_at,
      status
    INTO v_created_partner
    FROM public.partners
    WHERE id = v_idem.created_partner_id;

    IF NOT FOUND OR v_created_partner.passport_pin_hash IS NULL THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'ONBOARDING_RECOVERY_UNAVAILABLE',
        'session_handoff', 'authenticate_partner_login',
        'message', 'Onboarding recovery is unavailable. Please sign in with your personal partner code and PIN.'
      );
    END IF;

    -- If personal credentials were already changed or reset after onboarding, fail cleanly without disclosing PIN match
    IF COALESCE(v_created_partner.credential_version, 1) > 1
       OR v_created_partner.pin_reset_at IS NOT NULL
       OR (v_created_partner.pin_changed_at IS NOT NULL AND v_created_partner.pin_changed_at > v_idem.created_at + INTERVAL '1 second') THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN',
        'session_handoff', 'authenticate_partner_login',
        'message', 'Personal credentials were updated after onboarding. Please sign in with your current personal partner code and PIN.'
      );
    END IF;

    -- Compare supplied p_new_pin against authoritative partners.passport_pin_hash (never mutates PIN)
    IF v_created_partner.passport_pin_hash <> extensions.crypt(v_new_pin, v_created_partner.passport_pin_hash) THEN
      INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
      VALUES (v_replay_rate_hash, v_replay_source_hash, FALSE);

      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'IDEMPOTENCY_PIN_MISMATCH',
        'message', 'Idempotency key was already used with a different PIN. Retry with the original registration details or sign in with your personal partner code and PIN.'
      );
    END IF;

    -- Verified identical retry (e.g., network timeout after commit): zero duplicate partner, zero duplicate session, zero duplicate audit
    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE,
      'code', 'ONBOARDING_COMPLETED_REAUTHENTICATION_REQUIRED',
      'partner_id', v_idem.created_partner_id,
      'public_code', v_idem.created_public_code,
      'name', v_idem.created_partner_name,
      'country_code', v_idem.country_code,
      'studio_verification_status', 'unverified',
      'concierge_routing_eligible', FALSE,
      'is_open_for_inquiries', FALSE,
      'must_change_pin', FALSE,
      'idempotent_replay', TRUE,
      'session_handoff', 'authenticate_partner_login',
      'message', 'Nalog je već kreiran. Molimo prijavite se sa svojim ličnim kodom i PIN-om.'
    );
  END IF;

  -- For a brand-new registration (not an idempotent replay), session MUST still be unrevoked
  IF v_session.revoked_at IS NOT NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'ONBOARDING_SESSION_REVOKED',
      'message', 'This onboarding session has already been used or revoked.'
    );
  END IF;

  -- 5. Enforce case-insensitive duplicate personal partner code check
  IF EXISTS (
    SELECT 1
    FROM public.partners
    WHERE LOWER(pg_catalog.btrim(public_code)) = LOWER(v_code_clean)
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'CODE_ALREADY_EXISTS',
      'message', 'Izabrani naziv/kod partnera već postoji. Izaberite drugi.'
    );
  END IF;

  -- 6. Create individual partner account with ZERO commercial/routing entitlements
  v_new_partner_id := gen_random_uuid();

  BEGIN
    INSERT INTO public.partners (
      id,
      name,
      public_code,
      passport_pin_hash,
      must_change_pin,
      status,
      is_open_for_inquiries,
      contact_preference,
      pin_changed_at,
      credential_version,
      country_code,
      is_onboarding_template,
      studio_verification_status,
      concierge_routing_eligible,
      studio_lifecycle_stage,
      can_publish_privileges,
      can_publish_private_escapes
    ) VALUES (
      v_new_partner_id,
      v_name_clean,
      v_code_clean,
      extensions.crypt(v_new_pin, extensions.gen_salt('bf')),
      FALSE,
      'active'::public.partner_status,
      FALSE,
      'WhatsApp',
      v_now,
      1,
      v_cc,
      FALSE,
      'unverified',
      FALSE,
      NULL,
      FALSE,
      FALSE
    );
  EXCEPTION WHEN unique_violation THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'CODE_ALREADY_EXISTS',
      'message', 'Izabrani naziv/kod partnera već postoji. Izaberite drugi.'
    );
  END;

  -- 7. Revoke calling onboarding template session (single-use per registration)
  UPDATE public.partner_sessions
  SET revoked_at = v_now
  WHERE id = v_session.id
    AND revoked_at IS NULL;

  -- 8. Record immutable ownership-bound idempotency evidence (ZERO credentials stored)
  INSERT INTO public.partner_onboarding_idempotency (
    template_partner_id,
    idempotency_key,
    template_session_id,
    template_session_token_hash,
    country_code,
    request_fingerprint_sha256,
    created_partner_id,
    created_public_code,
    created_partner_name,
    created_at
  ) VALUES (
    v_template.id,
    p_idempotency_key,
    v_session.id,
    p_template_session_token_hash,
    v_cc,
    v_fingerprint,
    v_new_partner_id,
    v_code_clean,
    v_name_clean,
    v_now
  );

  -- 9. Single authoritative audit event (never duplicated on replay; zero PIN logged)
  INSERT INTO public.audit_logs (
    actor_auth_user_id,
    actor_partner_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    NULL,
    v_new_partner_id,
    'partner',
    'PARTNER_ONBOARDING_COMPLETED',
    'partners',
    v_new_partner_id,
    'success',
    pg_catalog.jsonb_build_object(
      'country_code', v_cc,
      'public_code', v_code_clean,
      'template_partner_id', v_template.id,
      'idempotency_key', p_idempotency_key,
      'studio_verification_status', 'unverified',
      'concierge_routing_eligible', FALSE,
      'is_open_for_inquiries', FALSE
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'code', 'ONBOARDING_COMPLETED_REAUTHENTICATION_REQUIRED',
    'partner_id', v_new_partner_id,
    'public_code', v_code_clean,
    'name', v_name_clean,
    'country_code', v_cc,
    'studio_verification_status', 'unverified',
    'concierge_routing_eligible', FALSE,
    'is_open_for_inquiries', FALSE,
    'must_change_pin', FALSE,
    'idempotent_replay', FALSE,
    'session_handoff', 'authenticate_partner_login',
    'message', 'Nalog uspešno kreiran. Molimo prijavite se sa svojim ličnim kodom i PIN-om.'
  );
END;
$$;

ALTER FUNCTION public.complete_partner_onboarding_secure(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.complete_partner_onboarding_secure(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_partner_onboarding_secure(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) TO service_role;

-- 6e. Existing 5-arg change_partner_pin_secure (IN-PLACE, INDIVIDUAL PARTNERS ONLY)
--     ZERO template cloning; ZERO hardcoded '1611' PIN; ZERO country_code modification.
CREATE OR REPLACE FUNCTION public.change_partner_pin_secure(
  p_partner_id UUID,
  p_current_pin TEXT,
  p_new_pin TEXT,
  p_confirm_new_pin TEXT,
  p_partner_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner_rec RECORD;
  v_name_clean TEXT;
  v_code_clean TEXT;
  v_actual_new_pin TEXT;
  v_actual_confirm_pin TEXT;
  v_numeric_code TEXT;
BEGIN
  SELECT
    id,
    public_code,
    passport_pin_hash,
    must_change_pin,
    name,
    country_code,
    is_onboarding_template
  INTO v_partner_rec
  FROM public.partners
  WHERE id = p_partner_id
    AND status = 'active'::public.partner_status
  FOR UPDATE;

  IF v_partner_rec.id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'PARTNER_NOT_FOUND',
      'message', 'Partner account not found or inactive.'
    );
  END IF;

  -- Strictly reject shared onboarding templates (no cloning via ordinary PIN change)
  IF v_partner_rec.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'TEMPLATE_USE_ONBOARDING_RPC',
      'message', 'Shared onboarding templates must use complete_partner_onboarding_secure.'
    );
  END IF;

  v_actual_new_pin := pg_catalog.btrim(COALESCE(p_new_pin, ''));
  v_actual_confirm_pin := pg_catalog.btrim(COALESCE(p_confirm_new_pin, ''));

  IF v_actual_confirm_pin LIKE '%:%' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_PIN_FORMAT',
      'message', 'PIN mora sadržati tačno 4 cifre.'
    );
  END IF;

  v_name_clean := NULLIF(pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_partner_name, ''), '\s+', ' ', 'g')), '');

  IF v_name_clean IS NOT NULL THEN
    IF pg_catalog.char_length(v_name_clean) > 16 THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'NAME_TOO_LONG',
        'message', 'Naziv partnera ne može biti duži od 16 karaktera.'
      );
    END IF;

    IF v_name_clean ~ '[[:cntrl:]:<>"]' THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'INVALID_PARTNER_CODE_FORMAT',
        'message', 'Naziv/kod partnera sadrži nedozvoljene karaktere.'
      );
    END IF;

    v_code_clean := UPPER(v_name_clean);

    IF idemo_internal.is_reserved_partner_code(v_code_clean) THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error_code', 'CODE_RESERVED',
        'message', 'Izabrani naziv/kod pripada rezervisanom IDEMO prostoru. Izaberite drugi.'
      );
    END IF;
  END IF;

  IF v_partner_rec.passport_pin_hash IS NULL
     OR v_partner_rec.passport_pin_hash <> extensions.crypt(pg_catalog.btrim(COALESCE(p_current_pin, '')), v_partner_rec.passport_pin_hash) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_CURRENT_PIN',
      'message', 'Nevažeći trenutni PIN.'
    );
  END IF;

  IF v_actual_new_pin <> v_actual_confirm_pin THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'PIN_MISMATCH',
      'message', 'Novi PIN i potvrda se ne poklapaju.'
    );
  END IF;

  IF v_actual_new_pin !~ '^[0-9]{4}$' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'INVALID_PIN_FORMAT',
      'message', 'PIN mora sadržati tačno 4 cifre.'
    );
  END IF;

  IF v_actual_new_pin IN ('1234', '4321') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'TRIVIAL_PIN',
      'message', 'PIN ne sme biti sekvencijalan.'
    );
  END IF;

  IF v_actual_new_pin IN ('0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'REPEATED_PIN',
      'message', 'PIN ne sme sadržati sve iste cifre.'
    );
  END IF;

  IF v_actual_new_pin = pg_catalog.btrim(COALESCE(p_current_pin, '')) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'PIN_REUSE',
      'message', 'Novi PIN ne može biti isti kao trenutni PIN.'
    );
  END IF;

  v_numeric_code := pg_catalog.regexp_replace(COALESCE(v_code_clean, v_partner_rec.public_code, ''), '[^0-9]', '', 'g');
  IF v_numeric_code <> '' AND v_actual_new_pin = v_numeric_code THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'PIN_EQUAL_CODE',
      'message', 'PIN ne sme biti jednak kodu partnera.'
    );
  END IF;

  IF v_code_clean IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.partners
    WHERE LOWER(pg_catalog.btrim(public_code)) = LOWER(v_code_clean)
      AND id <> p_partner_id
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'CODE_ALREADY_EXISTS',
      'message', 'Izabrani naziv/kod partnera već postoji. Izaberite drugi.'
    );
  END IF;

  BEGIN
    UPDATE public.partners
    SET
      passport_pin_hash = extensions.crypt(v_actual_new_pin, extensions.gen_salt('bf')),
      name = COALESCE(v_name_clean, name),
      public_code = COALESCE(v_code_clean, public_code),
      must_change_pin = FALSE,
      pin_changed_at = timezone('utc'::TEXT, pg_catalog.now()),
      credential_version = credential_version + 1
    WHERE id = p_partner_id;
  EXCEPTION WHEN unique_violation THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'CODE_ALREADY_EXISTS',
      'message', 'Izabrani naziv/kod partnera već postoji. Izaberite drugi.'
    );
  END;

  UPDATE public.partner_sessions
  SET revoked_at = timezone('utc'::TEXT, pg_catalog.now())
  WHERE partner_id = p_partner_id
    AND revoked_at IS NULL;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'code', 'PIN_CHANGED_REAUTHENTICATION_REQUIRED',
    'partner_id', p_partner_id,
    'public_code', COALESCE(v_code_clean, v_partner_rec.public_code),
    'country_code', v_partner_rec.country_code,
    'message', 'Podaci uspešno ažurirani. Molimo prijavite se sa novim podacima.'
  );
END;
$$;

ALTER FUNCTION public.change_partner_pin_secure(UUID, TEXT, TEXT, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.change_partner_pin_secure(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.change_partner_pin_secure(UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ============================================================================
-- 7. CREATOR-ONLY TEMPLATE LIFECYCLE RPCS (FAIL CLOSED WHEN auth.uid() IS NULL)
-- ============================================================================

-- 7a. Provision (or re-provision revoked) country onboarding template (leaves onboarding DISABLED)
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

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  IF v_cc = 'ZZ' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEST_COUNTRY_BLOCKED', 'message', 'Test countries cannot have onboarding templates.');
  END IF;

  v_expected_code := idemo_internal.expected_country_template_code(v_cc);
  IF v_code <> v_expected_code THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_TEMPLATE_CODE_CONVENTION',
      'expected_code', v_expected_code,
      'message', pg_catalog.format('Template public_code for %s must be %s.', v_cc, v_expected_code)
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

  -- Check for existing row holding this template code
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
    v_template_id := gen_random_uuid();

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

  -- Never auto-enable partner_onboarding_enabled; audit without plaintext PIN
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

-- 7b. Enable / Disable country partner onboarding (Creator-only)
CREATE OR REPLACE FUNCTION public.idemo_creator_set_country_partner_onboarding_secure(
  p_country_code TEXT,
  p_enabled BOOLEAN,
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
  v_enable BOOLEAN := COALESCE(p_enabled, FALSE);
  v_reason TEXT := NULLIF(pg_catalog.left(pg_catalog.btrim(COALESCE(p_reason, '')), 500), '');
  v_country RECORD;
  v_template_id UUID;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY', 'message', 'Only the verified Global IDEMO Creator may enable or disable country partner onboarding.');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  SELECT code, public_launch_status, is_test_country, partner_onboarding_enabled
  INTO v_country
  FROM public.countries
  WHERE UPPER(pg_catalog.btrim(code)) = v_cc
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;

  IF v_enable THEN
    IF v_country.is_test_country IS NOT FALSE OR v_cc = 'ZZ' THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEST_COUNTRY_BLOCKED');
    END IF;

    IF UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) NOT IN ('LIVE', 'STUDIO_DRAFT') THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_ELIGIBLE');
    END IF;

    SELECT id INTO v_template_id
    FROM public.partners
    WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
      AND is_onboarding_template IS TRUE
      AND status = 'active'::public.partner_status
      AND passport_pin_hash IS NOT NULL
      AND must_change_pin IS TRUE
    LIMIT 1;

    IF v_template_id IS NULL THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'ACTIVE_TEMPLATE_REQUIRED',
        'message', 'An active provisioned onboarding template with credentials is required before enabling onboarding.'
      );
    END IF;
  END IF;

  UPDATE public.countries
  SET partner_onboarding_enabled = v_enable
  WHERE UPPER(pg_catalog.btrim(code)) = v_cc;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    CASE WHEN v_enable THEN 'CREATOR_COUNTRY_ONBOARDING_ENABLED' ELSE 'CREATOR_COUNTRY_ONBOARDING_DISABLED' END,
    'country',
    idemo_internal.country_audit_resource_uuid(v_cc),
    'success',
    pg_catalog.jsonb_build_object(
      'country_code', v_cc,
      'previous_partner_onboarding_enabled', v_country.partner_onboarding_enabled,
      'partner_onboarding_enabled', v_enable,
      'public_launch_status', v_country.public_launch_status,
      'reason', v_reason
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'country_code', v_cc,
    'partner_onboarding_enabled', v_enable,
    'public_launch_status', v_country.public_launch_status
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_set_country_partner_onboarding_secure(TEXT, BOOLEAN, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_set_country_partner_onboarding_secure(TEXT, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_set_country_partner_onboarding_secure(TEXT, BOOLEAN, TEXT) TO authenticated;

-- 7c. Rotate onboarding template PIN (Creator-only; revokes all active template sessions)
CREATE OR REPLACE FUNCTION public.idemo_creator_rotate_onboarding_template_pin_secure(
  p_country_code TEXT,
  p_new_pin TEXT,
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
  v_pin TEXT := pg_catalog.btrim(COALESCE(p_new_pin, ''));
  v_reason TEXT := NULLIF(pg_catalog.left(pg_catalog.btrim(COALESCE(p_reason, '')), 500), '');
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
  v_template RECORD;
  v_revoked_count INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY');
  END IF;

  IF v_pin !~ '^[0-9]{4}$'
     OR v_pin IN ('1234', '4321', '0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_TEMPLATE_PIN');
  END IF;

  SELECT id, public_code, credential_version
  INTO v_template
  FROM public.partners
  WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
    AND is_onboarding_template IS TRUE
    AND status = 'active'::public.partner_status
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_NOT_FOUND');
  END IF;

  UPDATE public.partners
  SET
    passport_pin_hash = extensions.crypt(v_pin, extensions.gen_salt('bf')),
    pin_reset_at = v_now,
    credential_version = credential_version + 1
  WHERE id = v_template.id;

  UPDATE public.partner_sessions
  SET revoked_at = v_now
  WHERE partner_id = v_template.id
    AND revoked_at IS NULL;
  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_ONBOARDING_TEMPLATE_PIN_ROTATED',
    'partners',
    v_template.id,
    'success',
    pg_catalog.jsonb_build_object(
      'country_code', v_cc,
      'template_public_code', v_template.public_code,
      'new_credential_version', v_template.credential_version + 1,
      'revoked_sessions_count', v_revoked_count,
      'reason', v_reason
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'template_partner_id', v_template.id,
    'country_code', v_cc,
    'new_credential_version', v_template.credential_version + 1,
    'revoked_sessions_count', v_revoked_count
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_rotate_onboarding_template_pin_secure(TEXT, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_rotate_onboarding_template_pin_secure(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_rotate_onboarding_template_pin_secure(TEXT, TEXT, TEXT) TO authenticated;

-- 7d. Revoke onboarding template (Creator-only; non-destructive, suspends template & clears hash)
CREATE OR REPLACE FUNCTION public.idemo_creator_revoke_onboarding_template_secure(
  p_country_code TEXT,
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
  v_reason TEXT := NULLIF(pg_catalog.left(pg_catalog.btrim(COALESCE(p_reason, '')), 500), '');
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
  v_template RECORD;
  v_revoked_count INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY');
  END IF;

  -- Lock country first (consistent lock order: countries -> partners -> partner_sessions)
  PERFORM 1 FROM public.countries WHERE UPPER(pg_catalog.btrim(code)) = v_cc FOR UPDATE;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;

  SELECT id, public_code, credential_version
  INTO v_template
  FROM public.partners
  WHERE UPPER(pg_catalog.btrim(country_code)) = v_cc
    AND is_onboarding_template IS TRUE
  ORDER BY (status = 'active'::public.partner_status) DESC, created_at ASC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_NOT_FOUND');
  END IF;

  UPDATE public.countries
  SET partner_onboarding_enabled = FALSE
  WHERE UPPER(pg_catalog.btrim(code)) = v_cc
    AND partner_onboarding_enabled IS DISTINCT FROM FALSE;

  UPDATE public.partners
  SET
    status = 'suspended'::public.partner_status,
    passport_pin_hash = NULL,
    credential_version = credential_version + 1
  WHERE id = v_template.id;

  UPDATE public.partner_sessions
  SET revoked_at = v_now
  WHERE partner_id = v_template.id
    AND revoked_at IS NULL;
  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_ONBOARDING_TEMPLATE_REVOKED',
    'partners',
    v_template.id,
    'success',
    pg_catalog.jsonb_build_object(
      'country_code', v_cc,
      'template_public_code', v_template.public_code,
      'revoked_sessions_count', v_revoked_count,
      'reason', v_reason
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'template_partner_id', v_template.id,
    'country_code', v_cc,
    'status', 'suspended',
    'partner_onboarding_enabled', FALSE,
    'revoked_sessions_count', v_revoked_count
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_revoke_onboarding_template_secure(TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_revoke_onboarding_template_secure(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_revoke_onboarding_template_secure(TEXT, TEXT) TO authenticated;

-- ============================================================================
-- 8. TEMPLATE ISOLATION & COUNTRY OWNERSHIP HARDENING ON EXISTING RPCS
--    (EXACT EXISTING SIGNATURES, RETURN TYPES & UNRELATED LOGIC PRESERVED)
-- ============================================================================

-- 8a. save_partner_profile_draft_secure (hardened: reject templates & inactive/suspended partners; allow active unverified individuals; service_role only)
CREATE OR REPLACE FUNCTION public.save_partner_profile_draft_secure(
  p_partner_id UUID,
  p_intro_draft TEXT,
  p_draft_photo_path TEXT,
  p_draft_photo_mime TEXT,
  p_photo_consent BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_word_count INT := 0;
  v_clean_intro TEXT;
  v_consent_time TIMESTAMPTZ;
BEGIN
  SELECT id, status::TEXT AS status_text, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_FOUND',
      'message', 'Partner account not found.'
    );
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEMPLATE_PASSPORT_FORBIDDEN',
      'message', 'Shared onboarding template accounts cannot save Partner Passport drafts.'
    );
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_ACTIVE',
      'message', 'Inactive or suspended partner accounts cannot save Partner Passport drafts.'
    );
  END IF;

  IF p_intro_draft IS NOT NULL AND pg_catalog.btrim(p_intro_draft) <> '' THEN
    v_clean_intro := pg_catalog.btrim(p_intro_draft);
    v_word_count := pg_catalog.cardinality(pg_catalog.regexp_split_to_array(v_clean_intro, '\s+'));
    IF v_word_count > 200 THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'WORD_LIMIT_EXCEEDED',
        'message', 'Introduction text cannot exceed 200 words.'
      );
    END IF;
  ELSE
    v_clean_intro := NULL;
  END IF;

  IF p_draft_photo_path IS NOT NULL AND (p_photo_consent IS NOT TRUE) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'CONSENT_REQUIRED',
      'message', 'Explicit consent is required to attach a professional photo.'
    );
  END IF;

  IF p_photo_consent IS TRUE THEN
    v_consent_time := pg_catalog.now();
  ELSE
    v_consent_time := NULL;
  END IF;

  INSERT INTO public.partner_profile_content (
    partner_id, intro_draft, draft_photo_path, draft_photo_mime,
    review_status, photo_consent_given, photo_consent_at, updated_at
  )
  VALUES (
    p_partner_id, v_clean_intro, p_draft_photo_path, p_draft_photo_mime,
    'draft', COALESCE(p_photo_consent, FALSE), v_consent_time, pg_catalog.now()
  )
  ON CONFLICT (partner_id) DO UPDATE SET
    intro_draft = EXCLUDED.intro_draft,
    draft_photo_path = EXCLUDED.draft_photo_path,
    draft_photo_mime = EXCLUDED.draft_photo_mime,
    review_status = CASE
      WHEN public.partner_profile_content.review_status IN ('pending_review', 'approved', 'changes_requested')
        THEN public.partner_profile_content.review_status
      ELSE 'draft'::public.partner_profile_review_status
    END,
    photo_consent_given = EXCLUDED.photo_consent_given,
    photo_consent_at = COALESCE(EXCLUDED.photo_consent_at, public.partner_profile_content.photo_consent_at),
    updated_at = pg_catalog.now();

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'status', 'draft_saved',
    'message', 'Passport draft successfully saved.'
  );
END;
$$;

ALTER FUNCTION public.save_partner_profile_draft_secure(UUID, TEXT, TEXT, TEXT, BOOLEAN) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.save_partner_profile_draft_secure(UUID, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_partner_profile_draft_secure(UUID, TEXT, TEXT, TEXT, BOOLEAN) TO service_role;

-- 8b. save_partner_profile_draft_with_authorization_secure:
--     - Cleanly removes legacy 5-arg overload WITHOUT CASCADE (zero DB/view/trigger/caller dependencies).
--     - Rejects templates & inactive/suspended partners; allows active unverified individuals.
DROP FUNCTION IF EXISTS public.save_partner_profile_draft_with_authorization_secure(UUID, TEXT, TEXT, TEXT, BOOLEAN);

CREATE OR REPLACE FUNCTION public.save_partner_profile_draft_with_authorization_secure(
  p_partner_id UUID,
  p_intro_draft TEXT,
  p_draft_photo_path TEXT,
  p_draft_photo_mime TEXT,
  p_photo_consent BOOLEAN,
  p_draft_contact_phone TEXT DEFAULT NULL,
  p_draft_contact_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_word_count INT := 0;
  v_clean_intro TEXT;
  v_clean_phone TEXT;
  v_clean_email TEXT;
  v_consent_time TIMESTAMPTZ;
  v_auth_record public.partner_profile_upload_authorizations%ROWTYPE;
BEGIN
  SELECT id, status::TEXT AS status_text, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_FOUND',
      'message', 'Partner account not found.'
    );
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEMPLATE_PASSPORT_FORBIDDEN',
      'message', 'Shared onboarding template accounts cannot save Partner Passport drafts.'
    );
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_ACTIVE',
      'message', 'Inactive or suspended partner accounts cannot save Partner Passport drafts.'
    );
  END IF;

  IF p_intro_draft IS NOT NULL AND pg_catalog.btrim(p_intro_draft) <> '' THEN
    v_clean_intro := pg_catalog.btrim(p_intro_draft);
    v_word_count := pg_catalog.cardinality(pg_catalog.regexp_split_to_array(v_clean_intro, '\s+'));
    IF v_word_count > 200 THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'WORD_LIMIT_EXCEEDED', 'message', 'Introduction text cannot exceed 200 words.');
    END IF;
  ELSE
    v_clean_intro := NULL;
  END IF;

  v_clean_phone := CASE WHEN p_draft_contact_phone IS NOT NULL AND pg_catalog.btrim(p_draft_contact_phone) <> '' THEN pg_catalog.btrim(p_draft_contact_phone) ELSE NULL END;
  v_clean_email := CASE WHEN p_draft_contact_email IS NOT NULL AND pg_catalog.btrim(p_draft_contact_email) <> '' THEN pg_catalog.btrim(p_draft_contact_email) ELSE NULL END;

  IF p_draft_photo_path IS NOT NULL THEN
    IF p_photo_consent IS NOT TRUE THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'CONSENT_REQUIRED', 'message', 'Explicit consent is required to attach a professional photo.');
    END IF;

    SELECT * INTO v_auth_record
    FROM public.partner_profile_upload_authorizations
    WHERE partner_id = p_partner_id
      AND object_path = p_draft_photo_path
      AND consumed_at IS NULL
      AND expires_at > pg_catalog.now();

    IF v_auth_record.id IS NULL THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED_PHOTO_PATH', 'message', 'Draft photo path is not authorized, expired, or has already been consumed.');
    END IF;

    IF p_draft_photo_mime IS DISTINCT FROM v_auth_record.expected_mime THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'MIME_MISMATCH', 'message', 'Provided photo MIME type does not match authorized expected MIME.');
    END IF;
  END IF;

  v_consent_time := CASE WHEN p_photo_consent IS TRUE THEN pg_catalog.now() ELSE NULL END;

  INSERT INTO public.partner_profile_content (
    partner_id, intro_draft, draft_photo_path, draft_photo_mime,
    draft_contact_phone, draft_contact_email, review_status,
    photo_consent_given, photo_consent_at, updated_at
  ) VALUES (
    p_partner_id, v_clean_intro, p_draft_photo_path, p_draft_photo_mime,
    v_clean_phone, v_clean_email, 'draft',
    COALESCE(p_photo_consent, FALSE), v_consent_time, pg_catalog.now()
  )
  ON CONFLICT (partner_id) DO UPDATE SET
    intro_draft = EXCLUDED.intro_draft,
    draft_photo_path = EXCLUDED.draft_photo_path,
    draft_photo_mime = EXCLUDED.draft_photo_mime,
    draft_contact_phone = COALESCE(EXCLUDED.draft_contact_phone, public.partner_profile_content.draft_contact_phone),
    draft_contact_email = COALESCE(EXCLUDED.draft_contact_email, public.partner_profile_content.draft_contact_email),
    review_status = CASE
      WHEN public.partner_profile_content.review_status IN ('pending_review', 'approved', 'changes_requested')
        THEN public.partner_profile_content.review_status
      ELSE 'draft'::public.partner_profile_review_status
    END,
    photo_consent_given = EXCLUDED.photo_consent_given,
    photo_consent_at = COALESCE(EXCLUDED.photo_consent_at, public.partner_profile_content.photo_consent_at),
    updated_at = pg_catalog.now();

  IF p_draft_photo_path IS NOT NULL AND v_auth_record.id IS NOT NULL THEN
    UPDATE public.partner_profile_upload_authorizations
    SET consumed_at = pg_catalog.now()
    WHERE id = v_auth_record.id;

    INSERT INTO public.audit_logs (
      actor_auth_user_id, actor_partner_id, actor_role, action,
      resource_type, resource_id, result, safe_metadata
    ) VALUES (
      NULL, p_partner_id, 'partner', 'partner_profile_upload_authorization_consumed',
      'partner_profile_upload_authorization', v_auth_record.id, 'success',
      pg_catalog.jsonb_build_object('object_path', p_draft_photo_path, 'mime', p_draft_photo_mime)
    );
  END IF;

  RETURN pg_catalog.jsonb_build_object('success', TRUE, 'status', 'draft_saved', 'message', 'Passport draft successfully saved.');
END;
$$;

ALTER FUNCTION public.save_partner_profile_draft_with_authorization_secure(UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.save_partner_profile_draft_with_authorization_secure(UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_partner_profile_draft_with_authorization_secure(UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) TO service_role;

-- 8c. issue_partner_profile_upload_authorization_secure (reject templates & inactive/suspended partners; allow active unverified individuals)
CREATE OR REPLACE FUNCTION public.issue_partner_profile_upload_authorization_secure(
  p_partner_id UUID,
  p_object_path TEXT,
  p_expected_mime TEXT,
  p_max_size_bytes INTEGER DEFAULT 5242880,
  p_ttl_seconds INTEGER DEFAULT 900
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_auth_id UUID;
  v_issued_at TIMESTAMPTZ := pg_catalog.now();
  v_expires_at TIMESTAMPTZ;
BEGIN
  IF p_partner_id IS NULL OR p_object_path IS NULL OR p_expected_mime IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_ARGUMENTS', 'message', 'Required parameters missing.');
  END IF;

  SELECT id, status::TEXT AS status_text, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Partner account not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_UPLOAD_FORBIDDEN', 'message', 'Shared onboarding template accounts cannot upload Partner Passport media.');
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_ACTIVE', 'message', 'Inactive or suspended partner accounts cannot upload Partner Passport media.');
  END IF;

  IF p_expected_mime NOT IN ('image/jpeg', 'image/png', 'image/webp') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_MIME_TYPE', 'message', 'Only image/jpeg, image/png, and image/webp are allowed.');
  END IF;

  IF p_max_size_bytes <= 0 OR p_max_size_bytes > 5242880 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_SIZE_LIMIT', 'message', 'Max size limit must be between 1 and 5242880 bytes.');
  END IF;

  IF p_ttl_seconds <= 0 OR p_ttl_seconds > 3600 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_TTL', 'message', 'TTL seconds must be between 1 and 3600 seconds.');
  END IF;

  IF p_object_path NOT LIKE 'drafts/%' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_PATH_PREFIX', 'message', 'Upload object path must strictly begin with drafts/.');
  END IF;

  v_expires_at := v_issued_at + (p_ttl_seconds || ' seconds')::INTERVAL;

  INSERT INTO public.partner_profile_upload_authorizations (
    object_path, partner_id, expected_mime, max_size_bytes, issued_at, expires_at
  ) VALUES (
    p_object_path, p_partner_id, p_expected_mime, p_max_size_bytes, v_issued_at, v_expires_at
  )
  RETURNING id INTO v_auth_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_partner_id, actor_role, action,
    resource_type, resource_id, result, safe_metadata
  ) VALUES (
    NULL, p_partner_id, 'partner', 'partner_profile_upload_authorization_issued',
    'partner_profile_upload_authorization', v_auth_id, 'success',
    pg_catalog.jsonb_build_object(
      'object_path', p_object_path,
      'expected_mime', p_expected_mime,
      'max_size_bytes', p_max_size_bytes,
      'expires_at', v_expires_at
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'authorization_id', v_auth_id,
    'object_path', p_object_path,
    'expires_at', v_expires_at
  );
END;
$$;

ALTER FUNCTION public.issue_partner_profile_upload_authorization_secure(UUID, TEXT, TEXT, INTEGER, INTEGER) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.issue_partner_profile_upload_authorization_secure(UUID, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.issue_partner_profile_upload_authorization_secure(UUID, TEXT, TEXT, INTEGER, INTEGER) TO service_role;

-- 8d. submit_partner_profile_secure (hardened: reject templates & inactive/suspended partners; allow active unverified individuals; service_role only)
CREATE OR REPLACE FUNCTION public.submit_partner_profile_secure(
  p_partner_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_record public.partner_profile_content%ROWTYPE;
BEGIN
  SELECT id, status::TEXT AS status_text, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_FOUND',
      'message', 'Partner account not found.'
    );
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEMPLATE_PASSPORT_FORBIDDEN',
      'message', 'Shared onboarding template accounts cannot submit Partner Passports.'
    );
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_ACTIVE',
      'message', 'Inactive or suspended partner accounts cannot submit Partner Passports.'
    );
  END IF;

  SELECT * INTO v_record FROM public.partner_profile_content WHERE partner_id = p_partner_id;

  IF v_record.partner_id IS NULL OR (v_record.intro_draft IS NULL AND v_record.draft_photo_path IS NULL) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'EMPTY_SUBMISSION',
      'message', 'Cannot submit an empty passport profile.'
    );
  END IF;

  UPDATE public.partner_profile_content
  SET
    review_status = 'pending_review',
    submitted_at = pg_catalog.now(),
    updated_at = pg_catalog.now()
  WHERE partner_id = p_partner_id;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'status', 'submitted',
    'message', 'Passport profile submitted for IDEMO editorial review.'
  );
END;
$$;

ALTER FUNCTION public.submit_partner_profile_secure(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.submit_partner_profile_secure(UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_partner_profile_secure(UUID) TO service_role;

-- 8e. withdraw_partner_profile_secure (hardened: reject templates & inactive/suspended partners; allow active unverified individuals; service_role only)
CREATE OR REPLACE FUNCTION public.withdraw_partner_profile_secure(
  p_partner_id UUID,
  p_scope TEXT DEFAULT 'all'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
BEGIN
  SELECT id, status::TEXT AS status_text, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_FOUND',
      'message', 'Partner account not found.'
    );
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEMPLATE_PASSPORT_FORBIDDEN',
      'message', 'Shared onboarding template accounts cannot modify Partner Passport state.'
    );
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_ACTIVE',
      'message', 'Inactive or suspended partner accounts cannot modify Partner Passport state.'
    );
  END IF;

  IF p_scope = 'photo_only' THEN
    UPDATE public.partner_profile_content
    SET
      draft_photo_path = NULL,
      draft_photo_mime = NULL,
      published_photo_path = NULL,
      published_photo_mime = NULL,
      photo_consent_given = FALSE,
      photo_consent_withdrawn_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;
  ELSE
    UPDATE public.partner_profile_content
    SET
      intro_published = NULL,
      published_photo_path = NULL,
      published_photo_mime = NULL,
      draft_photo_path = NULL,
      draft_photo_mime = NULL,
      review_status = 'withdrawn',
      photo_consent_given = FALSE,
      photo_consent_withdrawn_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'status', 'withdrawn',
    'message', 'Passport profile content withdrawn.'
  );
END;
$$;

ALTER FUNCTION public.withdraw_partner_profile_secure(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.withdraw_partner_profile_secure(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.withdraw_partner_profile_secure(UUID, TEXT) TO service_role;

-- 8f. withdraw_partner_profile_v2_secure (hardened: reject templates & inactive/suspended partners; allow active unverified individuals)
CREATE OR REPLACE FUNCTION public.withdraw_partner_profile_v2_secure(
  p_partner_id UUID,
  p_scope TEXT DEFAULT 'all'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
BEGIN
  SELECT id, status::TEXT AS status_text, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_FOUND',
      'message', 'Partner account not found.'
    );
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEMPLATE_PASSPORT_FORBIDDEN',
      'message', 'Shared onboarding template accounts cannot modify Partner Passport state.'
    );
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PARTNER_NOT_ACTIVE',
      'message', 'Inactive or suspended partner accounts cannot modify Partner Passport state.'
    );
  END IF;

  IF p_scope NOT IN ('draft', 'introduction', 'photo', 'consent', 'all') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_SCOPE',
      'message', 'Scope must be one of: draft, introduction, photo, consent, all.'
    );
  END IF;

  IF p_scope = 'draft' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released', released_at = pg_catalog.now(), released_reason = 'partner_withdrawn_draft', updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id AND status = 'reserved';

    UPDATE public.partner_profile_content
    SET intro_draft = NULL, draft_photo_path = NULL, draft_photo_mime = NULL,
        draft_contact_phone = NULL, draft_contact_email = NULL, updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);
  ELSIF p_scope = 'introduction' THEN
    UPDATE public.partner_profile_content
    SET intro_draft = NULL, intro_published = NULL, updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;
  ELSIF p_scope = 'photo' THEN
    UPDATE public.partner_profile_content
    SET draft_photo_path = NULL, draft_photo_mime = NULL, published_photo_path = NULL, published_photo_mime = NULL, updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;
  ELSIF p_scope = 'consent' THEN
    UPDATE public.partner_profile_content
    SET draft_photo_path = NULL, draft_photo_mime = NULL, published_photo_path = NULL, published_photo_mime = NULL,
        photo_consent_given = FALSE, photo_consent_withdrawn_at = pg_catalog.now(), updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;
  ELSIF p_scope = 'all' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released', released_at = pg_catalog.now(), released_reason = 'partner_withdrawn_all', updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id AND status = 'reserved';

    UPDATE public.partner_profile_content
    SET intro_published = NULL, published_photo_path = NULL, published_photo_mime = NULL,
        published_contact_phone = NULL, published_contact_email = NULL,
        draft_photo_path = NULL, draft_photo_mime = NULL, draft_contact_phone = NULL, draft_contact_email = NULL,
        intro_draft = NULL, review_status = 'withdrawn', photo_consent_given = FALSE,
        photo_consent_withdrawn_at = pg_catalog.now(), updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;

    UPDATE public.partners
    SET is_open_for_inquiries = FALSE
    WHERE id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'status', 'withdrawn',
    'message', 'Passport profile content withdrawn and routing synchronized.'
  );
END;
$$;

ALTER FUNCTION public.withdraw_partner_profile_v2_secure(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.withdraw_partner_profile_v2_secure(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.withdraw_partner_profile_v2_secure(UUID, TEXT) TO service_role;

-- 8g. review_partner_profile_secure:
--     - Rejects onboarding templates.
--     - REMOVES silent UPDATE public.partners SET country_code = ... on 'approve'.
--     - Validates declared regions against immutable partners.country_code without reassigning.
--     - Preserves 20261221050000 ('profile_complete', 'verified') hospitality suspension invariant.
CREATE OR REPLACE FUNCTION public.review_partner_profile_secure(
  p_partner_id UUID,
  p_reviewer_id UUID,
  p_action TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_record public.partner_profile_content%ROWTYPE;
  v_effective_phone TEXT;
  v_effective_email TEXT;
  v_effective_languages TEXT[];
  v_released_count INTEGER := 0;
  v_lang_sync JSONB := NULL;
  v_resolved_country_code TEXT := NULL;
  v_country_count INTEGER := 0;
BEGIN
  SELECT id, country_code, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'RECORD_NOT_FOUND', 'message', 'Partner record not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEMPLATE_REVIEW_FORBIDDEN',
      'message', 'Shared onboarding template accounts cannot undergo Partner Passport review.'
    );
  END IF;

  SELECT * INTO v_record FROM public.partner_profile_content WHERE partner_id = p_partner_id;

  IF v_record.partner_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'RECORD_NOT_FOUND', 'message', 'Partner profile content record not found.');
  END IF;

  IF p_action = 'approve' THEN
    v_effective_phone := COALESCE(v_record.draft_contact_phone, v_record.published_contact_phone);
    v_effective_email := COALESCE(v_record.draft_contact_email, v_record.published_contact_email);
    v_effective_languages := CASE
      WHEN COALESCE(pg_catalog.array_length(v_record.languages, 1), 0) > 0 THEN v_record.languages
      ELSE v_record.published_languages
    END;

    IF v_effective_phone IS NULL AND v_effective_email IS NULL THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'OPERATIONAL_CONTACT_REQUIRED',
        'message', 'Partner must have at least one approved contact channel (phone or email) before profile can be approved.'
      );
    END IF;

    -- Validate declared service regions do not contradict immutable partners.country_code
    -- (NEVER silently reassign partners.country_code during approval)
    WITH declared_regions AS (
      SELECT LOWER(pg_catalog.btrim(val)) AS reg_key
      FROM pg_catalog.unnest(
        COALESCE(v_record.service_coverage_regions, ARRAY[]::TEXT[])
        || CASE
             WHEN NULLIF(pg_catalog.btrim(COALESCE(v_record.canonical_region, '')), '') IS NOT NULL
               THEN ARRAY[v_record.canonical_region]
             ELSE ARRAY[]::TEXT[]
           END
      ) AS t(val)
      WHERE NULLIF(pg_catalog.btrim(COALESCE(val, '')), '') IS NOT NULL
    ),
    resolved_countries AS (
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.countries c ON dr.reg_key LIKE 'sa-' || LOWER(c.code) || '-%'
      UNION
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.countries c ON UPPER(c.code) = 'RS'
      WHERE dr.reg_key IN (
        'sa-belgrade-001', 'sa-novisad-002', 'sa-west-003',
        'sa-sumadija-004', 'sa-east-005', 'sa-south-006'
      )
      UNION
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.service_areas sa
        ON LOWER(pg_catalog.btrim(sa.name_en)) = dr.reg_key
        OR pg_catalog.replace(LOWER(pg_catalog.btrim(sa.name_en)), ' ', '_') = dr.reg_key
      JOIN public.countries c ON UPPER(c.code) = UPPER(sa.country_code)
    )
    SELECT COUNT(DISTINCT country_code), MIN(country_code)
    INTO v_country_count, v_resolved_country_code
    FROM resolved_countries;

    IF v_country_count = 1
       AND v_resolved_country_code IS NOT NULL
       AND UPPER(pg_catalog.btrim(COALESCE(v_partner.country_code, ''))) <> v_resolved_country_code THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'COUNTRY_OWNERSHIP_MISMATCH',
        'partner_country_code', UPPER(pg_catalog.btrim(COALESCE(v_partner.country_code, ''))),
        'declared_country_code', v_resolved_country_code,
        'message', 'Declared service regions belong to a different country than immutable partner country_code. Country ownership cannot be reassigned during Passport approval.'
      );
    END IF;

    UPDATE public.partner_profile_content
    SET
      intro_published = COALESCE(v_record.intro_draft, v_record.intro_published),
      published_photo_path = COALESCE(v_record.draft_photo_path, v_record.published_photo_path),
      published_photo_mime = COALESCE(v_record.draft_photo_mime, v_record.published_photo_mime),
      published_contact_phone = v_effective_phone,
      published_contact_email = v_effective_email,
      published_languages = v_effective_languages,
      review_status = 'approved',
      reviewed_at = pg_catalog.now(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      content_version = v_record.content_version + 1,
      updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;

    v_lang_sync := public.sync_partner_languages_from_published_passport(p_partner_id);

    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE,
      'status', 'approved',
      'language_sync', v_lang_sync,
      'partner_country_code', UPPER(pg_catalog.btrim(COALESCE(v_partner.country_code, ''))),
      'synced_country_code', UPPER(pg_catalog.btrim(COALESCE(v_partner.country_code, ''))),
      'message', 'Passport profile approved and published.'
    );

  ELSIF p_action = 'request_changes' THEN
    UPDATE public.partner_profile_content
    SET review_status = 'changes_requested', reviewed_at = pg_catalog.now(), reviewed_by = p_reviewer_id, review_note = p_review_note, updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;

    RETURN pg_catalog.jsonb_build_object('success', TRUE, 'status', 'changes_requested', 'message', 'Changes requested for partner passport profile.');

  ELSIF p_action = 'reject' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released', released_at = pg_catalog.now(), released_reason = 'curator_rejected', updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id AND status = 'reserved';
    GET DIAGNOSTICS v_released_count = ROW_COUNT;

    UPDATE public.partner_profile_content
    SET review_status = 'rejected', reviewed_at = pg_catalog.now(), reviewed_by = p_reviewer_id, review_note = p_review_note, updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE,
      'status', 'rejected',
      'released_slots_count', v_released_count,
      'message', 'Partner passport rejected and reserved recommendation slots returned to the availability pool.'
    );

  ELSIF p_action = 'unpublish' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released', released_at = pg_catalog.now(), released_reason = 'curator_unpublished', updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id AND status = 'reserved';

    UPDATE public.partner_profile_content
    SET
      intro_published = NULL,
      published_photo_path = NULL,
      published_photo_mime = NULL,
      published_contact_phone = NULL,
      published_contact_email = NULL,
      published_languages = NULL,
      hospitality_profile_published = NULL,
      hospitality_verification_status = CASE
        WHEN hospitality_verification_status IN ('profile_complete', 'verified') THEN 'suspended'
        ELSE hospitality_verification_status
      END,
      review_status = 'withdrawn',
      reviewed_at = pg_catalog.now(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;

    UPDATE public.partners
    SET is_open_for_inquiries = FALSE
    WHERE id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);
    PERFORM public.sync_partner_languages_from_published_passport(p_partner_id);

    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE,
      'status', 'unpublished',
      'message', 'Passport profile unpublished and inquiry routing paused.'
    );

  ELSE
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_ACTION', 'message', 'Unsupported review action.');
  END IF;
END;
$$;

ALTER FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) TO service_role;

-- 8h. admin_review_partner_profile_secure (hardened: live DB Governance 1.3 authority, ZERO JWT bypass,
--     strictly country-scoped approval roles, curator preserved as read-only queue viewer)
CREATE OR REPLACE FUNCTION public.admin_review_partner_profile_secure(
  p_partner_id UUID,
  p_action TEXT,
  p_review_note TEXT DEFAULT NULL,
  p_reviewer_name TEXT DEFAULT 'Studio Operator'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auth_role TEXT := COALESCE(auth.role(), '');
  v_uid UUID := auth.uid();
  v_partner RECORD;
  v_reviewer_id UUID;
BEGIN
  SELECT id, country_code, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'RECORD_NOT_FOUND', 'message', 'Partner record not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEMPLATE_REVIEW_FORBIDDEN',
      'message', 'Shared onboarding template accounts cannot undergo Partner Passport review.'
    );
  END IF;

  IF v_auth_role <> 'service_role' THEN
    IF v_uid IS NULL THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;

    IF NOT idemo_internal.user_is_creator(v_uid)
       AND NOT idemo_internal.user_is_super_admin(v_uid)
       AND NOT idemo_internal.user_has_studio_country_role(
         v_uid,
         v_partner.country_code,
         ARRAY['country_super_admin', 'editorial_lead', 'partner_manager']
       ) THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN',
        'message', 'Authoritative country-scoped Studio review authorization is required.'
      );
    END IF;
  END IF;

  v_reviewer_id := COALESCE(v_uid, '00000000-0000-0000-0000-000000000001'::UUID);

  RETURN public.review_partner_profile_secure(
    p_partner_id,
    v_reviewer_id,
    p_action,
    p_review_note
  );
END;
$$;

ALTER FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT) TO authenticated, service_role;

-- 8i. fetch_partner_profile_review_queue_secure:
--     - Excludes onboarding templates.
--     - ZERO client JWT role bypass; strictly verifies live DB identity (Creator / Global Super Admin /
--       active confirmed unbanned studio_country_access).
--     - Country-scoped operators (including read-only curator) ONLY see Passports in their active assigned countries.
CREATE OR REPLACE FUNCTION public.fetch_partner_profile_review_queue_secure(
  p_status TEXT DEFAULT 'pending_review'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auth_role TEXT := COALESCE(auth.role(), '');
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
  v_is_global_operator BOOLEAN := FALSE;
  v_has_studio_access BOOLEAN := FALSE;
  v_results JSONB;
  v_status TEXT;
BEGIN
  IF v_auth_role = 'service_role' THEN
    v_is_global_operator := TRUE;
  ELSE
    IF v_uid IS NULL THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;

    IF idemo_internal.user_is_creator(v_uid) OR idemo_internal.user_is_super_admin(v_uid) THEN
      v_is_global_operator := TRUE;
    ELSE
      SELECT EXISTS (
        SELECT 1
        FROM public.studio_country_access sca
        JOIN public.countries c
          ON UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(sca.country_code))
        JOIN auth.users u
          ON u.id = sca.auth_user_id
        WHERE sca.auth_user_id = v_uid
          AND sca.is_active IS TRUE
          AND sca.assigned_role IN ('country_super_admin', 'editorial_lead', 'partner_manager', 'curator')
          AND u.email_confirmed_at IS NOT NULL
          AND u.deleted_at IS NULL
          AND (u.banned_until IS NULL OR u.banned_until <= v_now)
      ) INTO v_has_studio_access;

      IF NOT v_has_studio_access THEN
        RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Authoritative Studio review queue access is restricted.');
      END IF;
    END IF;
  END IF;

  v_status := LOWER(pg_catalog.btrim(COALESCE(p_status, 'pending_review')));

  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'partner_id', ppc.partner_id,
        'partner_code', COALESCE(p.public_code, 'PARTNER'),
        'partner_name', COALESCE(p.name, 'Partner'),
        'country_code', p.country_code,
        'partner_status', COALESCE(p.status::TEXT, 'active'),
        'partner_type', COALESCE(ppc.partner_type, 'Individual'),
        'website', ppc.website,
        'guide_licence', ppc.guide_licence,
        'pib', ppc.pib,
        'languages', COALESCE(ppc.languages, '{}'::TEXT[]),
        'transport_capacity', COALESCE(ppc.transport_capacity, 'none'),
        'transport_arrangement', ppc.transport_arrangement,
        'transport_capacities', ppc.transport_capacities,
        'notice_window', COALESCE(ppc.notice_window, '24h'),
        'review_status', ppc.review_status,
        'introduction_draft', ppc.intro_draft,
        'introduction_published', ppc.intro_published,
        'introduction_word_count', CASE
          WHEN ppc.intro_draft IS NULL OR pg_catalog.btrim(ppc.intro_draft) = '' THEN 0
          ELSE pg_catalog.array_length(pg_catalog.regexp_split_to_array(pg_catalog.btrim(ppc.intro_draft), '\s+'), 1)
        END,
        'photo_consent_given', COALESCE(ppc.photo_consent_given, FALSE),
        'photo_consent_withdrawn', (ppc.photo_consent_withdrawn_at IS NOT NULL),
        'photo_available', (ppc.draft_photo_path IS NOT NULL AND pg_catalog.btrim(ppc.draft_photo_path) <> ''),
        'photo_url', ppc.draft_photo_path,
        'draft_contact_phone', ppc.draft_contact_phone,
        'draft_contact_email', ppc.draft_contact_email,
        'published_contact_phone', ppc.published_contact_phone,
        'published_contact_email', ppc.published_contact_email,
        'canonical_region', ppc.canonical_region,
        'service_coverage_scope', ppc.service_coverage_scope,
        'service_coverage_regions', ppc.service_coverage_regions,
        'applied_recs', ppc.applied_recs,
        'applied_rec_ranks', COALESCE(ppc.applied_rec_ranks, '{}'::JSONB),
        'applied_recs_note', ppc.applied_recs_note,
        'proposed_rec_title', pg_catalog.to_jsonb(ppc)->>'proposed_rec_title',
        'proposed_rec_category', pg_catalog.to_jsonb(ppc)->>'proposed_rec_category',
        'proposed_rec_location', pg_catalog.to_jsonb(ppc)->>'proposed_rec_location',
        'proposed_rec_rationale', pg_catalog.to_jsonb(ppc)->>'proposed_rec_rationale',
        'submitted_at', ppc.submitted_at,
        'reviewed_at', ppc.reviewed_at,
        'reviewer_note', ppc.review_note,
        'content_version', ppc.content_version,
        'created_at', ppc.created_at,
        'updated_at', ppc.updated_at
      )
      ORDER BY
        CASE ppc.review_status::TEXT
          WHEN 'pending_review' THEN 1
          WHEN 'changes_requested' THEN 2
          WHEN 'approved' THEN 3
          WHEN 'rejected' THEN 4
          ELSE 5
        END,
        ppc.submitted_at DESC NULLS LAST,
        ppc.updated_at DESC
    ),
    '[]'::JSONB
  ) INTO v_results
  FROM public.partner_profile_content ppc
  JOIN public.partners p ON p.id = ppc.partner_id
  WHERE p.is_onboarding_template IS FALSE
    AND (
      v_is_global_operator
      OR idemo_internal.user_has_studio_country_role(
        v_uid,
        p.country_code,
        ARRAY['country_super_admin', 'editorial_lead', 'partner_manager', 'curator']
      )
    )
    AND (
      (v_status = 'all' AND ppc.review_status::TEXT IN ('pending_review', 'changes_requested', 'approved', 'rejected'))
      OR (v_status <> 'all' AND ppc.review_status::TEXT = v_status)
    );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'status_filter', v_status,
    'count', pg_catalog.jsonb_array_length(COALESCE(v_results, '[]'::JSONB)),
    'profiles', COALESCE(v_results, '[]'::JSONB)
  );
END;
$$;

ALTER FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) TO authenticated, service_role;

-- 8j. fetch_public_approved_partner_directory_secure:
--     Excludes ALL country onboarding templates AND requires explicit Studio verification
--     so unverified newly onboarded partners NEVER appear as verified in the public directory.
CREATE OR REPLACE FUNCTION public.fetch_public_approved_partner_directory_secure()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_results JSONB;
BEGIN
  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', p.id,
        'public_code', COALESCE(p.public_code, 'PARTNER'),
        'name', COALESCE(p.name, 'Partner'),
        'country_code', p.country_code,
        'category', COALESCE(pg_catalog.to_jsonb(p)->>'category', 'General'),
        'partner_type', COALESCE(ppc.partner_type, 'Individual'),
        'location', COALESCE(ppc.canonical_region, pg_catalog.to_jsonb(p)->>'location', 'Serbia'),
        'canonical_region', ppc.canonical_region,
        'service_coverage_scope', ppc.service_coverage_scope,
        'service_coverage_regions', ppc.service_coverage_regions,
        'description', COALESCE(ppc.intro_published, pg_catalog.to_jsonb(p)->>'description', ''),
        'website', ppc.website,
        'languages', COALESCE(ppc.languages, '{}'::TEXT[]),
        'transport_capacity', COALESCE(ppc.transport_capacity, 'none'),
        'transport_arrangement', ppc.transport_arrangement,
        'transport_capacities', ppc.transport_capacities,
        'notice_window', COALESCE(ppc.notice_window, '24h'),
        'photo_url', ppc.published_photo_path,
        'published_contact_phone', ppc.published_contact_phone,
        'published_contact_email', ppc.published_contact_email,
        'review_status', ppc.review_status,
        'status', p.status,
        'active_assignments_count', (
          SELECT COUNT(*)
          FROM public.recommendation_partner_eligibility rpe
          WHERE (
            rpe.partner_id = p.id::TEXT
            OR (p.public_code IS NOT NULL AND rpe.partner_id = p.public_code)
          )
            AND rpe.routing_state = 'active'::public.routing_pool_state
        )
      )
      ORDER BY p.name ASC
    ),
    '[]'::JSONB
  ) INTO v_results
  FROM public.partners p
  JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
  WHERE p.is_onboarding_template IS FALSE
    AND LOWER(ppc.review_status::TEXT) = 'approved'
    AND LOWER(p.status::TEXT) = 'active'
    AND LOWER(COALESCE(p.studio_verification_status, '')) IN ('verified', 'approved', 'public contact verified')
    AND LOWER(p.id::TEXT) NOT IN ('a0000000-0000-0000-0000-000000000099', '00000000-0000-0000-0000-000000000000')
    AND NOT idemo_internal.is_reserved_partner_code(p.public_code);

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'partners', COALESCE(v_results, '[]'::JSONB)
  );
END;
$$;

ALTER FUNCTION public.fetch_public_approved_partner_directory_secure() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.fetch_public_approved_partner_directory_secure() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fetch_public_approved_partner_directory_secure() TO anon, authenticated, service_role;

-- 8k. admin_update_partner_lifecycle_secure:
--     - Rejects templates; NEVER modifies country_code.
--     - ZERO client JWT role bypass; strictly enforces live DB Creator / Global Super Admin /
--       country-scoped active confirmed studio_country_access role (curator denied lifecycle mutation).
CREATE OR REPLACE FUNCTION public.admin_update_partner_lifecycle_secure(
  p_partner_id UUID,
  p_action TEXT,
  p_note TEXT DEFAULT NULL,
  p_profile_overrides JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auth_role TEXT := COALESCE(auth.role(), '');
  v_uid UUID := auth.uid();
  v_actor_role TEXT := 'service_role';
  v_action TEXT;
  v_partner RECORD;
  v_passport_review TEXT;
  v_is_verified BOOLEAN;
  v_is_active BOOLEAN;
  v_today TEXT;
  v_clean_name TEXT;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'partner_id is required.');
  END IF;

  v_action := LOWER(pg_catalog.btrim(COALESCE(p_action, '')));
  IF v_action NOT IN ('verify', 'activate', 'enable_routing', 'disable_routing', 'suspend', 'retire', 'reactivate', 'save_profile') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_ACTION', 'message', 'Unsupported partner lifecycle action.');
  END IF;

  SELECT * INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found in Supabase.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEMPLATE_LIFECYCLE_FORBIDDEN',
      'message', 'Shared onboarding templates are governed exclusively by Creator template lifecycle RPCs.'
    );
  END IF;

  IF v_auth_role <> 'service_role' THEN
    IF v_uid IS NULL THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;

    IF idemo_internal.user_is_creator(v_uid) THEN
      v_actor_role := 'creator';
    ELSIF idemo_internal.user_is_super_admin(v_uid) THEN
      v_actor_role := 'super_admin';
    ELSIF idemo_internal.user_has_studio_country_role(
      v_uid,
      v_partner.country_code,
      ARRAY['country_super_admin', 'editorial_lead', 'partner_manager']
    ) THEN
      SELECT sca.assigned_role
      INTO v_actor_role
      FROM public.studio_country_access sca
      WHERE sca.auth_user_id = v_uid
        AND sca.is_active IS TRUE
        AND UPPER(pg_catalog.btrim(sca.country_code)) = UPPER(pg_catalog.btrim(COALESCE(v_partner.country_code, '')))
        AND sca.assigned_role IN ('country_super_admin', 'editorial_lead', 'partner_manager')
      LIMIT 1;
      v_actor_role := COALESCE(v_actor_role, 'country_operator');
    ELSE
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN',
        'message', 'Authoritative country-scoped Studio lifecycle authorization is required.'
      );
    END IF;
  END IF;

  SELECT LOWER(review_status::TEXT) INTO v_passport_review
  FROM public.partner_profile_content
  WHERE partner_id = p_partner_id;

  v_is_verified := (
    LOWER(COALESCE(v_partner.studio_verification_status, '')) IN ('verified', 'approved', 'public contact verified')
    OR COALESCE(v_partner.studio_lifecycle_stage, '') IN ('Approved', 'Active', 'Suspended', 'Archived')
    OR v_passport_review = 'approved'
  );
  v_is_active := (COALESCE(v_partner.studio_lifecycle_stage, '') = 'Active' OR v_partner.status = 'active'::public.partner_status);
  v_today := pg_catalog.to_char(timezone('utc'::TEXT, pg_catalog.now()), 'YYYY-MM-DD');

  IF v_action = 'verify' THEN
    UPDATE public.partners
    SET studio_verification_status = 'verified',
        studio_lifecycle_stage = CASE WHEN studio_lifecycle_stage = 'Active' THEN 'Active' ELSE 'Approved' END,
        studio_verification_details = COALESCE(NULLIF(pg_catalog.btrim(p_note), ''), 'Explicitly verified by Admin on ' || timezone('utc'::TEXT, pg_catalog.now())::TEXT),
        studio_last_verified = v_today
    WHERE id = p_partner_id;

  ELSIF v_action = 'activate' THEN
    IF NOT v_is_verified THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'NOT_VERIFIED', 'message', 'Partner cannot be activated before explicit Admin verification.');
    END IF;
    UPDATE public.partners
    SET studio_verification_status = 'verified',
        studio_lifecycle_stage = 'Active',
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

  ELSIF v_action = 'enable_routing' THEN
    IF NOT v_is_verified OR NOT v_is_active THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'NOT_ACTIVE', 'message', 'Partner must be verified and active before enabling concierge routing.');
    END IF;
    UPDATE public.partners
    SET concierge_routing_eligible = TRUE,
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

  ELSIF v_action = 'disable_routing' THEN
    UPDATE public.partners
    SET concierge_routing_eligible = FALSE
    WHERE id = p_partner_id;

  ELSIF v_action = 'suspend' THEN
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Suspended',
        status = 'suspended'::public.partner_status,
        concierge_routing_eligible = FALSE,
        is_open_for_inquiries = FALSE,
        studio_verification_details = COALESCE(NULLIF(pg_catalog.btrim(p_note), ''), studio_verification_details)
    WHERE id = p_partner_id;

  ELSIF v_action = 'retire' THEN
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Archived',
        status = 'closed'::public.partner_status,
        concierge_routing_eligible = FALSE,
        is_open_for_inquiries = FALSE,
        studio_verification_details = COALESCE(NULLIF(pg_catalog.btrim(p_note), ''), studio_verification_details)
    WHERE id = p_partner_id;

  ELSIF v_action = 'reactivate' THEN
    IF NOT v_is_verified THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'CANDIDATE_NOT_REACTIVATABLE', 'message', 'Cannot reactivate an unverified candidate partner.');
    END IF;
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Active',
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

  ELSIF v_action = 'save_profile' THEN
    v_clean_name := NULLIF(pg_catalog.btrim(COALESCE(p_profile_overrides->>'nameEn', '')), '');
    UPDATE public.partners
    SET name = COALESCE(v_clean_name, name),
        studio_profile_overrides = COALESCE(studio_profile_overrides, '{}'::JSONB) || COALESCE(p_profile_overrides, '{}'::JSONB)
    WHERE id = p_partner_id;
  END IF;

  SELECT * INTO v_partner FROM public.partners WHERE id = p_partner_id;

  BEGIN
    INSERT INTO public.audit_logs (
      actor_auth_user_id, actor_partner_id, actor_role, action,
      resource_type, resource_id, result, safe_metadata
    ) VALUES (
      v_uid, p_partner_id, v_actor_role,
      'PARTNER_LIFECYCLE_' || UPPER(v_action), 'partners', p_partner_id, 'success',
      pg_catalog.jsonb_build_object(
        'studio_lifecycle_stage', v_partner.studio_lifecycle_stage,
        'studio_verification_status', v_partner.studio_verification_status,
        'concierge_routing_eligible', v_partner.concierge_routing_eligible,
        'status', v_partner.status,
        'country_code', v_partner.country_code
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'partner_id', v_partner.id,
    'studio_lifecycle_stage', v_partner.studio_lifecycle_stage,
    'studio_verification_status', v_partner.studio_verification_status,
    'concierge_routing_eligible', v_partner.concierge_routing_eligible,
    'partner_status', v_partner.status
  );
END;
$$;

ALTER FUNCTION public.admin_update_partner_lifecycle_secure(UUID, TEXT, TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_update_partner_lifecycle_secure(UUID, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_partner_lifecycle_secure(UUID, TEXT, TEXT, JSONB) TO authenticated, service_role;

-- 8l. admin_reset_partner_pin (reject templates; preserve individual partner reset)
CREATE OR REPLACE FUNCTION public.admin_reset_partner_pin(
  p_partner_id UUID,
  p_temp_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
BEGIN
  SELECT id, is_onboarding_template
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error_code', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error_code', 'USE_CREATOR_TEMPLATE_PIN_ROTATION',
      'message', 'Onboarding template credentials must be rotated via idemo_creator_rotate_onboarding_template_pin_secure.'
    );
  END IF;

  UPDATE public.partners
  SET
    passport_pin_hash = extensions.crypt(pg_catalog.btrim(p_temp_pin), extensions.gen_salt('bf')),
    must_change_pin = TRUE,
    pin_reset_at = timezone('utc'::TEXT, pg_catalog.now()),
    credential_version = credential_version + 1
  WHERE id = p_partner_id;

  UPDATE public.partner_sessions
  SET revoked_at = timezone('utc'::TEXT, pg_catalog.now())
  WHERE partner_id = p_partner_id
    AND revoked_at IS NULL;

  RETURN pg_catalog.jsonb_build_object('success', TRUE, 'message', 'Partner PIN reset successfully.');
END;
$$;

ALTER FUNCTION public.admin_reset_partner_pin(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_reset_partner_pin(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_reset_partner_pin(UUID, TEXT) TO service_role;

-- 8m. get_partner_opportunities_secure (reject templates, inactive/suspended, unverified, and non-routing-eligible partners;
--     preserve exact Private Escapes & A1 privacy projection)
CREATE OR REPLACE FUNCTION public.get_partner_opportunities_secure(
  p_partner_id UUID,
  p_scope TEXT DEFAULT 'new'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_opportunities JSONB;
  v_partner RECORD;
BEGIN
  SELECT
    id,
    status::TEXT AS status_text,
    COALESCE(must_change_pin, FALSE) AS must_change_pin,
    is_onboarding_template,
    LOWER(COALESCE(studio_verification_status, '')) AS studio_verif,
    COALESCE(concierge_routing_eligible, FALSE) AS concierge_routing_eligible
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'code', 'PARTNER_NOT_FOUND',
      'message', 'Partner record not found.'
    );
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'code', 'TEMPLATE_OPPORTUNITIES_FORBIDDEN',
      'message', 'Shared onboarding template accounts cannot access concierge opportunities.'
    );
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'code', 'PARTNER_NOT_ACTIVE',
      'message', 'Partner account must be active to access concierge opportunities.'
    );
  END IF;

  IF v_partner.must_change_pin IS TRUE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'code', 'PIN_CHANGE_REQUIRED',
      'message', 'You must replace your temporary PIN before continuing.'
    );
  END IF;

  IF v_partner.studio_verif NOT IN ('verified', 'approved', 'public contact verified') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'code', 'STUDIO_VERIFICATION_REQUIRED',
      'message', 'Explicit Studio verification is required before accessing concierge opportunities.'
    );
  END IF;

  IF v_partner.concierge_routing_eligible IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'code', 'NOT_ROUTING_ELIGIBLE',
      'message', 'Explicit Studio concierge routing eligibility is required before accessing opportunities.'
    );
  END IF;

  IF p_scope = 'new' THEN
    SELECT pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'match_id', m.id,
        'inquiry_id', i.id,
        'public_reference_code', i.public_reference_code,
        'inquiry_domain', i.inquiry_domain,
        'recommendation_id', r.id,
        'recommendation_title', COALESCE(
          r.title_en,
          CASE
            WHEN i.inquiry_domain = 'private_escape' THEN 'Private Escape · ' || COALESCE(pes.public_code, 'Offer')
            WHEN i.inquiry_domain = 'personal_request' THEN 'Personal Request'
            ELSE 'Curated Inquiry'
          END
        ),
        'private_escape_snapshot', CASE
          WHEN i.inquiry_domain = 'private_escape' AND pes.inquiry_id IS NOT NULL THEN
            pg_catalog.jsonb_build_object(
              'offer_public_code', pes.public_code,
              'internal_hotel_ref', pes.internal_hotel_ref,
              'discount_percent', pes.discount_percent,
              'currency_code', pes.currency_code,
              'regular_price_minor', pes.regular_price_minor,
              'preferential_price_minor', pes.preferential_price_minor,
              'monetary_saving_minor', pes.monetary_saving_minor,
              'duration_nights', pes.duration_nights,
              'day_spa_access_label', pes.day_spa_access_label,
              'requested_adults', pes.requested_adults,
              'requested_children', pes.requested_children,
              'board_basis', pes.board_basis
            )
          ELSE NULL
        END,
        'visitor_notes', i.visitor_notes,
        'requested_start_at', i.requested_start_at,
        'requested_end_at', i.requested_end_at,
        'created_at', i.created_at,
        'offered_at', m.offered_at,
        'expires_at', m.expires_at,
        'viewed_at', m.viewed_at,
        'match_status', m.status,
        'inquiry_status', i.status
      )
    ) INTO v_opportunities
    FROM public.inquiry_matches m
    JOIN public.inquiries i ON i.id = m.inquiry_id
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.inquiry_private_escape_snapshots pes ON pes.inquiry_id = i.id
    WHERE m.partner_id = p_partner_id
      AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
      AND m.expires_at > timezone('utc'::TEXT, pg_catalog.now())
      AND i.status IN ('matching'::public.inquiry_status, 'new'::public.inquiry_status);

  ELSIF p_scope = 'active' THEN
    SELECT pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'match_id', m.id,
        'inquiry_id', i.id,
        'public_reference_code', i.public_reference_code,
        'inquiry_domain', i.inquiry_domain,
        'recommendation_id', r.id,
        'recommendation_title', COALESCE(
          r.title_en,
          CASE
            WHEN i.inquiry_domain = 'private_escape' THEN 'Private Escape · ' || COALESCE(pes.public_code, 'Offer')
            WHEN i.inquiry_domain = 'personal_request' THEN 'Personal Request'
            ELSE 'Curated Inquiry'
          END
        ),
        'private_escape_snapshot', CASE
          WHEN i.inquiry_domain = 'private_escape' AND pes.inquiry_id IS NOT NULL THEN
            pg_catalog.jsonb_build_object(
              'offer_public_code', pes.public_code,
              'internal_hotel_ref', pes.internal_hotel_ref,
              'discount_percent', pes.discount_percent,
              'currency_code', pes.currency_code,
              'regular_price_minor', pes.regular_price_minor,
              'preferential_price_minor', pes.preferential_price_minor,
              'monetary_saving_minor', pes.monetary_saving_minor,
              'duration_nights', pes.duration_nights,
              'day_spa_access_label', pes.day_spa_access_label,
              'requested_adults', pes.requested_adults,
              'requested_children', pes.requested_children,
              'board_basis', pes.board_basis
            )
          ELSE NULL
        END,
        'visitor_notes', i.visitor_notes,
        'requested_start_at', i.requested_start_at,
        'requested_end_at', i.requested_end_at,
        'created_at', i.created_at,
        'offered_at', m.offered_at,
        'expires_at', m.expires_at,
        'match_status', m.status,
        'inquiry_status', i.status,
        'visitor_contact', CASE
          WHEN m.status = 'selected'::public.match_status
           AND i.status IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status)
          THEN (
            SELECT pg_catalog.jsonb_build_object('visitor_name', c.visitor_name)
            FROM public.inquiry_private_contacts c
            WHERE c.inquiry_id = i.id
          )
          ELSE NULL
        END
      )
    ) INTO v_opportunities
    FROM public.inquiry_matches m
    JOIN public.inquiries i ON i.id = m.inquiry_id
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.inquiry_private_escape_snapshots pes ON pes.inquiry_id = i.id
    WHERE m.partner_id = p_partner_id
      AND (
        (m.status = 'selected'::public.match_status
         AND i.status IN ('awaiting_visitor'::public.inquiry_status, 'confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status))
        OR (m.status = 'responded'::public.match_status AND i.status = 'awaiting_visitor'::public.inquiry_status)
      );

  ELSE
    SELECT pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'match_id', m.id,
        'inquiry_id', i.id,
        'public_reference_code', i.public_reference_code,
        'inquiry_domain', i.inquiry_domain,
        'recommendation_id', r.id,
        'recommendation_title', COALESCE(
          r.title_en,
          CASE
            WHEN i.inquiry_domain = 'private_escape' THEN 'Private Escape · ' || COALESCE(pes.public_code, 'Offer')
            WHEN i.inquiry_domain = 'personal_request' THEN 'Personal Request'
            ELSE 'Curated Inquiry'
          END
        ),
        'requested_start_at', i.requested_start_at,
        'requested_end_at', i.requested_end_at,
        'created_at', i.created_at,
        'match_status', m.status,
        'inquiry_status', i.status
      )
    ) INTO v_opportunities
    FROM public.inquiry_matches m
    JOIN public.inquiries i ON i.id = m.inquiry_id
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.inquiry_private_escape_snapshots pes ON pes.inquiry_id = i.id
    WHERE m.partner_id = p_partner_id
      AND (
        m.status IN ('declined'::public.match_status, 'expired'::public.match_status, 'withdrawn'::public.match_status, 'not_selected'::public.match_status)
        OR i.status IN ('completed'::public.inquiry_status, 'closed'::public.inquiry_status, 'canceled'::public.inquiry_status)
      );
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'opportunities', COALESCE(v_opportunities, '[]'::JSONB)
  );
END;
$$;

ALTER FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) TO service_role;

-- 8n. check_partner_open_request_eligibility_internal (replace hardcoded 'IDEMO' with is_onboarding_template + reserved check)
CREATE OR REPLACE FUNCTION public.check_partner_open_request_eligibility_internal(
  p_partner_id UUID,
  p_country_code TEXT,
  p_service_area_id UUID,
  p_language_id UUID,
  p_experience_category TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_ppc RECORD;
  v_country TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_has_coverage BOOLEAN := FALSE;
  v_has_language BOOLEAN := FALSE;
BEGIN
  SELECT
    p.id,
    p.public_code,
    p.is_onboarding_template,
    p.status::TEXT AS status_text,
    COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
    COALESCE(p.is_open_for_inquiries, FALSE) AS is_open_for_inquiries,
    p.paused_until,
    LOWER(COALESCE(p.studio_verification_status, '')) AS studio_verif,
    COALESCE(p.concierge_routing_eligible, FALSE) AS concierge_routing_eligible,
    UPPER(COALESCE(p.country_code, '')) AS country_code
  INTO v_partner
  FROM public.partners p
  WHERE p.id = p_partner_id;

  IF v_partner.id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE
     OR idemo_internal.is_reserved_partner_code(v_partner.public_code) THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'TEMPLATE_ACCOUNT_BLOCKED', 'message', 'Shared onboarding template accounts cannot submit proposals.');
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'PARTNER_NOT_ACTIVE', 'message', 'Your partner account must be active to respond.');
  END IF;

  IF v_partner.must_change_pin THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'PIN_CHANGE_REQUIRED', 'message', 'Replace your temporary PIN before responding.');
  END IF;

  IF NOT v_partner.is_open_for_inquiries OR (v_partner.paused_until IS NOT NULL AND v_partner.paused_until > pg_catalog.now()) THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'PARTNER_PAUSED', 'message', 'Your account is currently paused or closed for inquiries.');
  END IF;

  IF v_partner.studio_verif NOT IN ('verified', 'approved', 'public contact verified') THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'STUDIO_VERIFICATION_REQUIRED', 'message', 'Studio verification is required to respond to Open Requests.');
  END IF;

  IF NOT v_partner.concierge_routing_eligible THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'NOT_ROUTING_ELIGIBLE', 'message', 'Concierge routing eligibility is required to respond to Open Requests.');
  END IF;

  SELECT
    review_status::TEXT AS review_status_text,
    intro_published,
    published_contact_phone,
    published_contact_email,
    COALESCE(service_coverage_scope, '') AS service_coverage_scope,
    COALESCE(medical_verification_status, 'not_applicable') AS medical_verification_status
  INTO v_ppc
  FROM public.partner_profile_content
  WHERE partner_id = p_partner_id;

  IF v_ppc.review_status_text IS DISTINCT FROM 'approved'
     OR NULLIF(pg_catalog.btrim(COALESCE(v_ppc.intro_published, '')), '') IS NULL
     OR (
       NULLIF(pg_catalog.btrim(COALESCE(v_ppc.published_contact_phone, '')), '') IS NULL
       AND NULLIF(pg_catalog.btrim(COALESCE(v_ppc.published_contact_email, '')), '') IS NULL
     ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'eligible', FALSE,
      'code', 'PASSPORT_APPROVAL_REQUIRED',
      'message', 'An approved Partner Passport with published introduction and contact details is required.'
    );
  END IF;

  IF v_partner.country_code <> v_country THEN
    RETURN pg_catalog.jsonb_build_object(
      'eligible', FALSE,
      'code', 'COUNTRY_NOT_AUTHORISED',
      'message', 'Your partner profile is not authorised for requests in this country.'
    );
  END IF;

  IF v_ppc.service_coverage_scope = 'nationwide' THEN
    v_has_coverage := TRUE;
  ELSIF p_service_area_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.partner_service_areas psa
      JOIN public.service_areas sa ON sa.id = psa.service_area_id
      WHERE psa.partner_id = p_partner_id
        AND psa.service_area_id = p_service_area_id
        AND psa.status = 'approved'::public.moderation_status
        AND UPPER(sa.country_code) = v_country
    ) INTO v_has_coverage;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.partner_service_areas psa
      JOIN public.service_areas sa ON sa.id = psa.service_area_id
      WHERE psa.partner_id = p_partner_id
        AND psa.status = 'approved'::public.moderation_status
        AND UPPER(sa.country_code) = v_country
    ) INTO v_has_coverage;
  END IF;

  IF NOT v_has_coverage THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'COVERAGE_NOT_AUTHORISED', 'message', 'Your approved service coverage does not include this region.');
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.partner_languages pl
    JOIN public.languages l ON l.id = pl.language_id
    WHERE pl.partner_id = p_partner_id
      AND pl.language_id = p_language_id
      AND pl.status = 'approved'::public.moderation_status
      AND LOWER(l.code) <> 'en-test'
  ) INTO v_has_language;

  IF NOT v_has_language THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'LANGUAGE_NOT_AUTHORISED', 'message', 'Your approved Partner Passport languages do not include the requested language.');
  END IF;

  IF COALESCE(p_experience_category, '') = 'wellness_medical'
     AND v_ppc.medical_verification_status <> 'verified' THEN
    RETURN pg_catalog.jsonb_build_object('eligible', FALSE, 'code', 'MEDICAL_VERIFICATION_REQUIRED', 'message', 'Verified medical credentials are required to respond to medical/wellness requests.');
  END IF;

  RETURN pg_catalog.jsonb_build_object('eligible', TRUE);
END;
$$;

ALTER FUNCTION public.check_partner_open_request_eligibility_internal(UUID, TEXT, UUID, UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.check_partner_open_request_eligibility_internal(UUID, TEXT, UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_partner_open_request_eligibility_internal(UUID, TEXT, UUID, UUID, TEXT) TO service_role;

-- 8o. reserve_recommendation_slot_secure (reject templates, inactive/suspended, temp-PIN, and unverified partners)
CREATE OR REPLACE FUNCTION public.reserve_recommendation_slot_secure(
  p_partner_id UUID,
  p_recommendation_id VARCHAR(100),
  p_priority_rank INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_rec_id TEXT := pg_catalog.btrim(COALESCE(p_recommendation_id, ''));
  v_canonical_rec_id TEXT;
  v_exclusive_owner UUID;
  v_permanent_owner UUID;
  v_reserved_owner UUID;
  v_existing_mine public.recommendation_slot_reservations%ROWTYPE;
  v_total_count INTEGER := 0;
  v_tier_count INTEGER := 0;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'Partner ID is required.');
  END IF;

  SELECT
    id,
    status::TEXT AS status_text,
    is_onboarding_template,
    COALESCE(must_change_pin, FALSE) AS must_change_pin,
    LOWER(COALESCE(studio_verification_status, '')) AS studio_verif
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN', 'message', 'Shared onboarding template accounts cannot reserve recommendation slots.');
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_ACTIVE', 'message', 'Inactive or suspended partners cannot reserve recommendation slots.');
  END IF;

  IF v_partner.must_change_pin IS TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PIN_CHANGE_REQUIRED', 'message', 'Replace your temporary PIN before reserving recommendation slots.');
  END IF;

  IF v_partner.studio_verif NOT IN ('verified', 'approved', 'public contact verified') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'STUDIO_VERIFICATION_REQUIRED', 'message', 'Explicit Studio verification is required before reserving recommendation slots.');
  END IF;

  IF v_rec_id = '' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'MISSING_REC_ID', 'message', 'Recommendation ID is required.');
  END IF;

  IF p_priority_rank IS NULL OR p_priority_rank NOT IN (1, 2, 3) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_RANK', 'message', 'Priority rank must be 1, 2, or 3.');
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(742918375);

  BEGIN
    v_canonical_rec_id := public.resolve_canonical_rpe_recommendation_id(v_rec_id, p_partner_id::TEXT);
  EXCEPTION WHEN SQLSTATE '22023' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'AMBIGUOUS_RECOMMENDATION_ID', 'message', SQLERRM);
  END;

  SELECT r.exclusive_partner_id INTO v_exclusive_owner
  FROM public.recommendations r
  WHERE r.id::TEXT = v_canonical_rec_id
  LIMIT 1;

  IF v_exclusive_owner IS NOT NULL AND v_exclusive_owner <> p_partner_id THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PROPRIETARY_RECOMMENDATION_LOCKED', 'message', 'This recommendation is exclusively linked to its proposing partner.');
  END IF;

  SELECT COALESCE(p.id, NULL) INTO v_permanent_owner
  FROM public.recommendation_partner_eligibility rpe
  LEFT JOIN public.partners p
    ON (p.id::TEXT = pg_catalog.btrim(rpe.partner_id) OR UPPER(p.public_code) = UPPER(pg_catalog.btrim(rpe.partner_id)))
  WHERE pg_catalog.btrim(rpe.recommendation_id) IN (v_rec_id, v_canonical_rec_id)
    AND rpe.priority_rank = p_priority_rank
    AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
    AND rpe.routing_state = 'active'::public.routing_pool_state
    AND (p.id IS NULL OR p.id <> p_partner_id)
  LIMIT 1;

  IF FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'SLOT_ALREADY_TAKEN', 'message', 'This slot is already taken.');
  END IF;

  SELECT rsr.partner_id INTO v_reserved_owner
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.recommendation_id IN (v_rec_id, v_canonical_rec_id)
    AND rsr.priority_rank = p_priority_rank
    AND rsr.status IN ('reserved', 'approved')
    AND rsr.partner_id <> p_partner_id
  LIMIT 1;

  IF v_reserved_owner IS NOT NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'SLOT_ALREADY_TAKEN', 'message', 'This slot is already taken.');
  END IF;

  SELECT * INTO v_existing_mine
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.recommendation_id IN (v_rec_id, v_canonical_rec_id)
    AND rsr.partner_id = p_partner_id
    AND rsr.status IN ('reserved', 'approved')
  LIMIT 1;

  IF v_existing_mine.id IS NOT NULL THEN
    IF v_existing_mine.priority_rank = p_priority_rank THEN
      PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);
      RETURN pg_catalog.jsonb_build_object('success', TRUE, 'recommendation_id', v_rec_id, 'priority_rank', p_priority_rank, 'status', v_existing_mine.status, 'message', 'Slot already held by partner.');
    END IF;

    IF v_existing_mine.status = 'approved' THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'SLOT_PERMANENTLY_APPROVED', 'message', 'This recommendation slot is already permanently approved by the Curator.');
    END IF;
  END IF;

  SELECT COUNT(*) INTO v_total_count
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.partner_id = p_partner_id
    AND rsr.status IN ('reserved', 'approved')
    AND (v_existing_mine.id IS NULL OR rsr.id <> v_existing_mine.id);

  IF v_total_count >= 12 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'QUOTA_EXCEEDED_TOTAL', 'message', 'Maximum of 12 recommendations reached (4 as 1st, 4 as 2nd, 4 as 3rd priority).');
  END IF;

  SELECT COUNT(*) INTO v_tier_count
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.partner_id = p_partner_id
    AND rsr.priority_rank = p_priority_rank
    AND rsr.status IN ('reserved', 'approved')
    AND (v_existing_mine.id IS NULL OR rsr.id <> v_existing_mine.id);

  IF v_tier_count >= 4 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'QUOTA_EXCEEDED_TIER', 'message', pg_catalog.format('Maximum of 4 recommendations already reserved for priority %s.', p_priority_rank));
  END IF;

  IF v_existing_mine.id IS NOT NULL THEN
    UPDATE public.recommendation_slot_reservations
    SET priority_rank = p_priority_rank, reserved_at = pg_catalog.now(), updated_at = pg_catalog.now()
    WHERE id = v_existing_mine.id;
  ELSE
    INSERT INTO public.recommendation_slot_reservations (
      recommendation_id, priority_rank, partner_id, status, reserved_at, updated_at
    ) VALUES (
      v_rec_id, p_priority_rank, p_partner_id, 'reserved', pg_catalog.now(), pg_catalog.now()
    );
  END IF;

  PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

  RETURN pg_catalog.jsonb_build_object('success', TRUE, 'recommendation_id', v_rec_id, 'priority_rank', p_priority_rank, 'status', 'reserved', 'message', 'Slot reserved pending Curator approval.');
EXCEPTION WHEN unique_violation THEN
  RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'SLOT_ALREADY_TAKEN', 'message', 'This slot is already taken.');
END;
$$;

ALTER FUNCTION public.reserve_recommendation_slot_secure(UUID, VARCHAR, INTEGER) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.reserve_recommendation_slot_secure(UUID, VARCHAR, INTEGER) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reserve_recommendation_slot_secure(UUID, VARCHAR, INTEGER) TO service_role;

-- 8p. submit_partner_recommendation_proposal_secure (reject templates, inactive/suspended, temp-PIN, and unverified partners)
CREATE OR REPLACE FUNCTION public.submit_partner_recommendation_proposal_secure(
  p_partner_id UUID,
  p_proposal_type VARCHAR(50),
  p_proposed_payload JSONB,
  p_rationale TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_type TEXT;
  v_title TEXT;
  v_description TEXT;
  v_category TEXT;
  v_location TEXT;
  v_text_payload_str TEXT;
  v_img_val TEXT;
  v_recent_count INTEGER;
  v_clean_rationale TEXT;
  v_proposal_id UUID;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Valid server-verified partner identity is required.');
  END IF;

  SELECT
    id,
    name,
    public_code,
    status::TEXT AS status,
    is_onboarding_template,
    COALESCE(must_change_pin, FALSE) AS must_change_pin,
    LOWER(COALESCE(studio_verification_status, '')) AS studio_verif
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Authenticated partner record not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN', 'message', 'Shared onboarding template accounts cannot submit recommendation proposals.');
  END IF;

  IF LOWER(COALESCE(v_partner.status, '')) <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_ELIGIBLE', 'message', 'Inactive, suspended, or retired partners cannot submit new recommendation proposals.');
  END IF;

  IF v_partner.must_change_pin IS TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PIN_CHANGE_REQUIRED', 'message', 'Replace your temporary PIN before submitting recommendation proposals.');
  END IF;

  IF v_partner.studio_verif NOT IN ('verified', 'approved', 'public contact verified') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'STUDIO_VERIFICATION_REQUIRED', 'message', 'Explicit Studio verification is required before submitting recommendation proposals.');
  END IF;

  v_type := UPPER(pg_catalog.btrim(COALESCE(p_proposal_type, 'NEW_RECOMMENDATION')));
  IF v_type NOT IN ('NEW_RECOMMENDATION', 'PACKAGE') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_PROPOSAL_TYPE', 'message', 'Proposal type must be NEW_RECOMMENDATION or PACKAGE.');
  END IF;

  SELECT COUNT(*) INTO v_recent_count
  FROM public.partner_proposals
  WHERE partner_id::TEXT = p_partner_id::TEXT
    AND origin = 'PARTNER_SUBMISSION'
    AND created_at >= timezone('utc'::TEXT, pg_catalog.now()) - INTERVAL '24 hours';

  IF v_recent_count >= 50 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'RATE_LIMIT_EXCEEDED', 'message', 'Daily submission limit reached (50 proposals per 24 hours).');
  END IF;

  IF p_proposed_payload IS NULL OR pg_catalog.jsonb_typeof(p_proposed_payload) <> 'object' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposed recommendation payload must be a JSON object.');
  END IF;

  IF pg_catalog.pg_column_size(p_proposed_payload) > 4194304 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposal payload exceeds maximum allowed size of 4MB.');
  END IF;

  v_text_payload_str := (p_proposed_payload - 'imageUrl' - 'images' - 'collageImageUrl')::TEXT || ' ' || COALESCE(p_rationale, '');
  IF v_text_payload_str ILIKE '%<script%'
     OR v_text_payload_str ILIKE '%javascript:%'
     OR v_text_payload_str ILIKE '%Bearer %'
     OR v_text_payload_str ILIKE '%sk_live_%'
     OR v_text_payload_str ILIKE '%AIzaSy%'
     OR v_text_payload_str ILIKE '%BEGIN PRIVATE KEY%' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposal contains forbidden script or credential patterns.');
  END IF;

  FOR v_img_val IN
    SELECT val FROM (
      SELECT p_proposed_payload ->> 'imageUrl' AS val
      UNION ALL
      SELECT p_proposed_payload ->> 'collageImageUrl' AS val
      UNION ALL
      SELECT elem
      FROM pg_catalog.jsonb_array_elements_text(
        CASE
          WHEN pg_catalog.jsonb_typeof(p_proposed_payload -> 'images') = 'array' THEN p_proposed_payload -> 'images'
          ELSE '[]'::JSONB
        END
      ) AS elem
    ) imgs
    WHERE val IS NOT NULL AND pg_catalog.btrim(val) <> ''
  LOOP
    v_img_val := pg_catalog.btrim(v_img_val);
    IF v_img_val ILIKE '%<script%'
       OR v_img_val ILIKE 'javascript:%'
       OR v_img_val ILIKE 'data:image/svg%'
       OR NOT (
         v_img_val ~* '^https?://'
         OR v_img_val ~ '^/'
         OR v_img_val ~ '^recommendation-media/'
         OR v_img_val ~* '^data:image/(jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$'
       ) THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Attached image reference uses an unsupported or unsafe format.');
    END IF;
  END LOOP;

  v_title := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'title', ''));
  v_description := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'description', ''));
  v_category := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'category', 'Nature'));
  v_location := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'location', 'Serbia'));

  IF pg_catalog.length(v_title) < 3 OR pg_catalog.length(v_title) > 300 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Title must be between 3 and 300 characters.');
  END IF;

  IF pg_catalog.length(v_description) < 10 OR pg_catalog.length(v_description) > 10000 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Description must be between 10 and 10000 characters.');
  END IF;

  IF pg_catalog.length(v_location) > 300 OR pg_catalog.length(v_category) > 120 THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Category or location exceeds maximum allowed length.');
  END IF;

  v_clean_rationale := pg_catalog.btrim(COALESCE(p_rationale, v_description));
  IF pg_catalog.length(v_clean_rationale) > 4000 THEN
    v_clean_rationale := pg_catalog.left(v_clean_rationale, 4000);
  END IF;

  INSERT INTO public.partner_proposals (
    proposal_type, partner_id, recommendation_id, proposed_rec_payload,
    rationale, origin, review_state, revision, curator_locked
  ) VALUES (
    v_type, p_partner_id, NULL, p_proposed_payload,
    v_clean_rationale, 'PARTNER_SUBMISSION', 'pending_review', 1, FALSE
  )
  RETURNING id INTO v_proposal_id;

  INSERT INTO public.proposal_revision_history (
    proposal_id, revision, previous_state, new_state, changed_by, payload_snapshot
  ) VALUES (
    v_proposal_id, 1, 'none', 'pending_review', 'partner:' || p_partner_id::TEXT,
    pg_catalog.jsonb_build_object(
      'proposal_type', v_type,
      'partner_id', p_partner_id,
      'partner_code', v_partner.public_code,
      'partner_name', v_partner.name,
      'proposed_rec_payload', p_proposed_payload,
      'rationale', v_clean_rationale
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'proposal_id', v_proposal_id,
    'review_state', 'pending_review',
    'revision', 1,
    'partner_code', v_partner.public_code,
    'partner_name', v_partner.name,
    'message', 'Proposal saved to Supabase and queued for IDEMO Editorial Review.'
  );
END;
$$;

ALTER FUNCTION public.submit_partner_recommendation_proposal_secure(UUID, VARCHAR, JSONB, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.submit_partner_recommendation_proposal_secure(UUID, VARCHAR, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_partner_recommendation_proposal_secure(UUID, VARCHAR, JSONB, TEXT) TO service_role;

-- ============================================================================
-- 9. COMPLETE POSTFLIGHT INVARIANT ASSERTIONS (INSIDE SAME TRANSACTION)
--    Validates ALL 25 managed public RPCs + 1 public governance trigger function
--    + ALL 11 idemo_internal helpers for:
--      - Exact overload count = 1 (zero legacy/unauthorized overloads)
--      - Exact identity arguments & return type
--      - Owner = postgres
--      - SECURITY DEFINER (prosecdef = TRUE)
--      - Hardened empty search_path (proconfig contains search_path='' / search_path=)
--      - Exact effective EXECUTE grants for PUBLIC, anon, authenticated, service_role
-- ============================================================================

DO $$
DECLARE
  v_spec RECORD;
  v_proc RECORD;
  v_fn_count INT;
  v_has_public_exec BOOLEAN;
  v_has_anon_exec BOOLEAN;
  v_has_auth_exec BOOLEAN;
  v_has_srv_exec BOOLEAN;
  v_has_empty_search_path BOOLEAN;
  v_enabled_count INT;
  v_role_anon_exists BOOLEAN;
  v_role_auth_exists BOOLEAN;
  v_role_srv_exists BOOLEAN;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') INTO v_role_anon_exists;
  SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') INTO v_role_auth_exists;
  SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') INTO v_role_srv_exists;

  -- 9a. Exhaustive verification across all 37 managed functions (25 public RPCs + 1 public trigger + 11 internal helpers)
  FOR v_spec IN
    SELECT *
    FROM (VALUES
      -- 25 Public RPCs
      ('public', 'authenticate_partner_login',
        'p_public_code text, p_pin text, p_token_hash text, p_expires_at timestamp with time zone, p_source_hash text, p_partner_code_hash text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'authenticate_partner_onboarding_login_secure',
        'p_public_code text, p_pin text, p_token_hash text, p_expires_at timestamp with time zone, p_source_hash text, p_partner_code_hash text, p_expected_country_code text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'validate_partner_session',
        'p_token_hash text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'complete_partner_onboarding_secure',
        'p_template_session_token_hash text, p_current_pin text, p_new_pin text, p_confirm_new_pin text, p_partner_name text, p_expected_country_code text, p_idempotency_key uuid',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'change_partner_pin_secure',
        'p_partner_id uuid, p_current_pin text, p_new_pin text, p_confirm_new_pin text, p_partner_name text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'idemo_creator_provision_onboarding_template_secure',
        'p_country_code text, p_public_code text, p_initial_pin text, p_reason text',
        'jsonb', FALSE, TRUE, FALSE),
      ('public', 'idemo_creator_set_country_partner_onboarding_secure',
        'p_country_code text, p_enabled boolean, p_reason text',
        'jsonb', FALSE, TRUE, FALSE),
      ('public', 'idemo_creator_rotate_onboarding_template_pin_secure',
        'p_country_code text, p_new_pin text, p_reason text',
        'jsonb', FALSE, TRUE, FALSE),
      ('public', 'idemo_creator_revoke_onboarding_template_secure',
        'p_country_code text, p_reason text',
        'jsonb', FALSE, TRUE, FALSE),
      ('public', 'save_partner_profile_draft_secure',
        'p_partner_id uuid, p_intro_draft text, p_draft_photo_path text, p_draft_photo_mime text, p_photo_consent boolean',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'save_partner_profile_draft_with_authorization_secure',
        'p_partner_id uuid, p_intro_draft text, p_draft_photo_path text, p_draft_photo_mime text, p_photo_consent boolean, p_draft_contact_phone text, p_draft_contact_email text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'issue_partner_profile_upload_authorization_secure',
        'p_partner_id uuid, p_object_path text, p_expected_mime text, p_max_size_bytes integer, p_ttl_seconds integer',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'submit_partner_profile_secure',
        'p_partner_id uuid',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'withdraw_partner_profile_secure',
        'p_partner_id uuid, p_scope text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'withdraw_partner_profile_v2_secure',
        'p_partner_id uuid, p_scope text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'review_partner_profile_secure',
        'p_partner_id uuid, p_reviewer_id uuid, p_action text, p_review_note text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'admin_review_partner_profile_secure',
        'p_partner_id uuid, p_action text, p_review_note text, p_reviewer_name text',
        'jsonb', FALSE, TRUE, TRUE),
      ('public', 'fetch_partner_profile_review_queue_secure',
        'p_status text',
        'jsonb', FALSE, TRUE, TRUE),
      ('public', 'fetch_public_approved_partner_directory_secure',
        '',
        'jsonb', TRUE, TRUE, TRUE),
      ('public', 'admin_update_partner_lifecycle_secure',
        'p_partner_id uuid, p_action text, p_note text, p_profile_overrides jsonb',
        'jsonb', FALSE, TRUE, TRUE),
      ('public', 'admin_reset_partner_pin',
        'p_partner_id uuid, p_temp_pin text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'get_partner_opportunities_secure',
        'p_partner_id uuid, p_scope text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'check_partner_open_request_eligibility_internal',
        'p_partner_id uuid, p_country_code text, p_service_area_id uuid, p_language_id uuid, p_experience_category text',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'reserve_recommendation_slot_secure',
        'p_partner_id uuid, p_recommendation_id character varying, p_priority_rank integer',
        'jsonb', FALSE, FALSE, TRUE),
      ('public', 'submit_partner_recommendation_proposal_secure',
        'p_partner_id uuid, p_proposal_type character varying, p_proposed_payload jsonb, p_rationale text',
        'jsonb', FALSE, FALSE, TRUE),
      -- 1 Public governance trigger function
      ('public', 'idemo_enforce_creator_country_governance_fields',
        '',
        'trigger', FALSE, FALSE, FALSE),
      -- 11 idemo_internal helpers & trigger functions
      ('idemo_internal', 'is_reserved_partner_code',
        'p_code text',
        'boolean', FALSE, FALSE, FALSE),
      ('idemo_internal', 'expected_country_template_code',
        'p_country_code text',
        'text', FALSE, FALSE, FALSE),
      ('idemo_internal', 'is_partner_onboarding_template',
        'p_partner_id uuid',
        'boolean', FALSE, FALSE, FALSE),
      ('idemo_internal', 'user_has_studio_country_role',
        'p_user_id uuid, p_country_code text, p_allowed_roles text[]',
        'boolean', FALSE, FALSE, FALSE),
      ('idemo_internal', 'cascade_suspend_country_onboarding',
        '',
        'trigger', FALSE, FALSE, FALSE),
      ('idemo_internal', 'revoke_country_onboarding_template_sessions',
        '',
        'trigger', FALSE, FALSE, FALSE),
      ('idemo_internal', 'protect_partner_country_ownership',
        '',
        'trigger', FALSE, FALSE, FALSE),
      ('idemo_internal', 'protect_partner_template_classification',
        '',
        'trigger', FALSE, FALSE, FALSE),
      ('idemo_internal', 'reject_onboarding_template_operational_row',
        '',
        'trigger', FALSE, FALSE, FALSE),
      ('idemo_internal', 'reject_unverified_partner_commercial_row',
        '',
        'trigger', FALSE, FALSE, FALSE),
      ('idemo_internal', 'prevent_onboarding_idempotency_mutation',
        '',
        'trigger', FALSE, FALSE, FALSE)
    ) AS t(schema_name, fn_name, expected_args, expected_result, expect_anon, expect_auth, expect_srv)
  LOOP
    SELECT COUNT(*) INTO v_fn_count
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = v_spec.schema_name
      AND p.proname = v_spec.fn_name;

    IF v_fn_count <> 1 THEN
      RAISE EXCEPTION 'POSTFLIGHT_FAILED_OVERLOAD_CHECK: Expected exactly 1 overload for %.% but found %.',
        v_spec.schema_name, v_spec.fn_name, v_fn_count;
    END IF;

    SELECT
      p.oid,
      pg_catalog.pg_get_userbyid(p.proowner) AS owner_name,
      p.prosecdef,
      p.proconfig,
      p.proacl,
      p.proowner,
      pg_catalog.pg_get_function_identity_arguments(p.oid) AS identity_args,
      pg_catalog.pg_get_function_result(p.oid) AS result_type
    INTO v_proc
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = v_spec.schema_name
      AND p.proname = v_spec.fn_name;

    IF v_proc.identity_args IS DISTINCT FROM v_spec.expected_args THEN
      RAISE EXCEPTION 'POSTFLIGHT_FAILED_SIGNATURE: %.% expected args (%) but found (%).',
        v_spec.schema_name, v_spec.fn_name, v_spec.expected_args, v_proc.identity_args;
    END IF;

    IF v_proc.result_type IS DISTINCT FROM v_spec.expected_result THEN
      RAISE EXCEPTION 'POSTFLIGHT_FAILED_RETURN_TYPE: %.% expected return (%) but found (%).',
        v_spec.schema_name, v_spec.fn_name, v_spec.expected_result, v_proc.result_type;
    END IF;

    IF v_proc.owner_name IS DISTINCT FROM 'postgres' THEN
      RAISE EXCEPTION 'POSTFLIGHT_FAILED_OWNER: %.% expected owner postgres but found %.',
        v_spec.schema_name, v_spec.fn_name, v_proc.owner_name;
    END IF;

    IF v_proc.prosecdef IS NOT TRUE THEN
      RAISE EXCEPTION 'POSTFLIGHT_FAILED_SECURITY_DEFINER: %.% is not SECURITY DEFINER.',
        v_spec.schema_name, v_spec.fn_name;
    END IF;

    v_has_empty_search_path := (
      'search_path=' = ANY(COALESCE(v_proc.proconfig, ARRAY[]::TEXT[]))
      OR 'search_path=""' = ANY(COALESCE(v_proc.proconfig, ARRAY[]::TEXT[]))
      OR 'search_path=''''' = ANY(COALESCE(v_proc.proconfig, ARRAY[]::TEXT[]))
    );

    IF NOT v_has_empty_search_path THEN
      RAISE EXCEPTION 'POSTFLIGHT_FAILED_SEARCH_PATH: %.% does not enforce empty search_path (proconfig=%).',
        v_spec.schema_name, v_spec.fn_name, COALESCE(v_proc.proconfig::TEXT, 'NULL');
    END IF;

    -- Confirm ZERO PUBLIC EXECUTE privilege on every managed function
    SELECT EXISTS (
      SELECT 1
      FROM pg_catalog.aclexplode(COALESCE(v_proc.proacl, pg_catalog.acldefault('f', v_proc.proowner))) a
      WHERE a.grantee = 0
        AND a.privilege_type = 'EXECUTE'
    ) INTO v_has_public_exec;

    IF v_has_public_exec THEN
      RAISE EXCEPTION 'POSTFLIGHT_FAILED_PUBLIC_GRANT: %.% still grants EXECUTE to PUBLIC.',
        v_spec.schema_name, v_spec.fn_name;
    END IF;

    IF v_role_anon_exists THEN
      v_has_anon_exec := pg_catalog.has_function_privilege('anon', v_proc.oid, 'EXECUTE');
      IF v_has_anon_exec IS DISTINCT FROM v_spec.expect_anon THEN
        RAISE EXCEPTION 'POSTFLIGHT_FAILED_ANON_GRANT: %.% expected anon EXECUTE=% but found %.',
          v_spec.schema_name, v_spec.fn_name, v_spec.expect_anon, v_has_anon_exec;
      END IF;
    END IF;

    IF v_role_auth_exists THEN
      v_has_auth_exec := pg_catalog.has_function_privilege('authenticated', v_proc.oid, 'EXECUTE');
      IF v_has_auth_exec IS DISTINCT FROM v_spec.expect_auth THEN
        RAISE EXCEPTION 'POSTFLIGHT_FAILED_AUTHENTICATED_GRANT: %.% expected authenticated EXECUTE=% but found %.',
          v_spec.schema_name, v_spec.fn_name, v_spec.expect_auth, v_has_auth_exec;
      END IF;
    END IF;

    IF v_role_srv_exists THEN
      v_has_srv_exec := pg_catalog.has_function_privilege('service_role', v_proc.oid, 'EXECUTE');
      IF v_has_srv_exec IS DISTINCT FROM v_spec.expect_srv THEN
        RAISE EXCEPTION 'POSTFLIGHT_FAILED_SERVICE_ROLE_GRANT: %.% expected service_role EXECUTE=% but found %.',
          v_spec.schema_name, v_spec.fn_name, v_spec.expect_srv, v_has_srv_exec;
      END IF;
    END IF;
  END LOOP;

  -- 9b. Confirm no test country has onboarding enabled
  SELECT COUNT(*) INTO v_enabled_count
  FROM public.countries
  WHERE partner_onboarding_enabled IS TRUE
    AND (is_test_country IS NOT FALSE OR UPPER(pg_catalog.btrim(code)) = 'ZZ');

  IF v_enabled_count > 0 THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED_TEST_COUNTRY_ONBOARDING_ENABLED';
  END IF;
END $$;

COMMIT;
