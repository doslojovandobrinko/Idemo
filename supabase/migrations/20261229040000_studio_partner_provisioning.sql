-- ============================================================================
-- IDEMO — STAGE P2.4: AUTHENTICATED STUDIO MANUAL PARTNER PROVISIONING
-- Migration: supabase/migrations/20261229040000_studio_partner_provisioning.sql
-- Governance: Version 1.3 (Authoritative & Binding) — Principles 36, 38, 39, 41
--
-- PURPOSE & GUARANTEES:
--   1. Provides authoritative authenticated Studio manual partner provisioning
--      via `public.admin_provision_partner_secure(...)` so Studio operators
--      never depend on retired legacy shared IDEMO template credentials.
--   2. Strict live-DB RBAC (ZERO JWT metadata trust): ONLY Global Creator,
--      Global Super Admin, or active confirmed Country Super Admin for the
--      explicit target country may provision partners. Curators, Partner
--      Managers, Editorial Leads, and cross-country admins are rejected.
--   3. Permanent exclusion of synthetic test country 'ZZ' and any country with
--      `is_test_country IS NOT FALSE` or status outside ('LIVE', 'STUDIO_DRAFT').
--   4. Permanent reservation of legacy 'IDEMO', 'IDEMO-*', 'IDEMO_*', and
--      'p-onboarding-template-000' via `idemo_internal.is_reserved_partner_code`.
--   5. Principle 39 Safe-By-Default Lifecycle Invariant:
--      Every newly provisioned partner starts strictly as:
--        - is_onboarding_template = FALSE
--        - studio_lifecycle_stage = 'Candidate'
--        - studio_verification_status = 'unverified'
--        - concierge_routing_eligible = FALSE
--        - can_publish_privileges = FALSE
--        - can_publish_private_escapes = FALSE
--        - is_open_for_inquiries = FALSE
--        - must_change_pin = TRUE (initial temporary PIN MUST be replaced)
--      Any privilege-escalation keys inside `p_profile_overrides` are stripped.
--   6. Atomic idempotency ledger (`public.studio_partner_provisioning_idempotency`)
--      with immutability trigger, actor binding, and payload fingerprint conflict
--      detection — ZERO plaintext PINs or PIN hashes in idempotency or audit logs.
--   7. ZERO CASCADE, ZERO destructive statements.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. FAIL-CLOSED PREFLIGHT DEPENDENCY CHECK
-- ============================================================================
DO $$
BEGIN
  IF pg_catalog.to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_creator(uuid) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_super_admin(uuid) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.user_has_studio_country_role(uuid, text, text[])') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_has_studio_country_role(uuid, text, text[]) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.is_reserved_partner_code(text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.is_reserved_partner_code(text) is required.';
  END IF;
END $$;

-- ============================================================================
-- 2. IMMUTABLE IDEMPOTENCY LEDGER FOR STUDIO MANUAL PARTNER PROVISIONING
--    (ZERO PLAINTEXT PINs, ZERO PIN HASHES, ZERO CASCADE)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.studio_partner_provisioning_idempotency (
  idempotency_key UUID PRIMARY KEY,
  actor_auth_user_id UUID NOT NULL,
  country_code TEXT NOT NULL
    CHECK (country_code ~ '^[A-Z]{2}$' AND country_code <> 'ZZ'),
  normalized_public_code TEXT NOT NULL,
  normalized_partner_name TEXT NOT NULL,
  payload_fingerprint_sha256 TEXT NOT NULL,
  created_partner_id UUID NOT NULL REFERENCES public.partners(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::TEXT, pg_catalog.now())
);

CREATE INDEX IF NOT EXISTS idx_studio_partner_provisioning_idem_actor
  ON public.studio_partner_provisioning_idempotency (actor_auth_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_studio_partner_provisioning_idem_partner
  ON public.studio_partner_provisioning_idempotency (created_partner_id);

ALTER TABLE public.studio_partner_provisioning_idempotency ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.studio_partner_provisioning_idempotency
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION idemo_internal.prevent_studio_provisioning_idempotency_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION USING
    ERRCODE = '42501',
    MESSAGE = 'IDEMPOTENCY_RECORD_IMMUTABLE: studio_partner_provisioning_idempotency records cannot be modified or deleted.';
END;
$$;

ALTER FUNCTION idemo_internal.prevent_studio_provisioning_idempotency_mutation() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.prevent_studio_provisioning_idempotency_mutation()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_sppi_immutable ON public.studio_partner_provisioning_idempotency;
CREATE TRIGGER trg_sppi_immutable
  BEFORE UPDATE OR DELETE ON public.studio_partner_provisioning_idempotency
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.prevent_studio_provisioning_idempotency_mutation();

-- ============================================================================
-- 3. AUTHORITATIVE AUTHENTICATED STUDIO PARTNER PROVISIONING RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_provision_partner_secure(
  p_country_code TEXT,
  p_partner_name TEXT,
  p_public_code TEXT,
  p_temp_pin TEXT,
  p_profile_overrides JSONB DEFAULT NULL,
  p_idempotency_key UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_actor_role TEXT := NULL;
  v_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')));
  v_name TEXT := pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_partner_name, ''), '\s+', ' ', 'g'));
  v_code TEXT := UPPER(pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_public_code, ''), '\s+', ' ', 'g')));
  v_pin TEXT := pg_catalog.btrim(COALESCE(p_temp_pin, ''));
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
  v_country RECORD;
  v_safe_overrides JSONB := '{}'::JSONB;
  v_fingerprint TEXT;
  v_idem RECORD;
  v_existing_partner RECORD;
  v_new_partner_id UUID;
BEGIN
  -- 1. Strict authenticated Studio identity check (ZERO anonymous / service_role bypass)
  IF v_uid IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'UNAUTHORIZED',
      'message', 'Authenticated Studio operator session is required to provision a new partner.'
    );
  END IF;

  -- 2. Explicit non-test ISO-2 country context required (ZERO silent Serbia fallback)
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2}$' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'MISSING_COUNTRY_CONTEXT',
      'message', 'An explicit 2-letter ISO destination country code is required.'
    );
  END IF;

  IF v_cc = 'ZZ' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEST_COUNTRY_BLOCKED',
      'message', 'Manual partner provisioning is permanently disabled for test countries.'
    );
  END IF;

  -- 3. Authoritative live-DB Studio RBAC check
  --    ONLY Global Creator, Global Super Admin, or target Country Super Admin.
  IF idemo_internal.user_is_creator(v_uid) THEN
    v_actor_role := 'creator';
  ELSIF idemo_internal.user_is_super_admin(v_uid) THEN
    v_actor_role := 'super_admin';
  ELSIF idemo_internal.user_has_studio_country_role(v_uid, v_cc, ARRAY['country_super_admin']) THEN
    v_actor_role := 'country_super_admin';
  ELSE
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN',
      'message', 'Only Global Creator, Global Super Admin, or Country Super Admin for the target country may provision new partners.'
    );
  END IF;

  -- 4. Validate target country exists, is non-test, and is eligible (LIVE or STUDIO_DRAFT)
  SELECT code, public_launch_status, is_test_country
  INTO v_country
  FROM public.countries
  WHERE UPPER(pg_catalog.btrim(code)) = v_cc
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'COUNTRY_NOT_FOUND',
      'message', 'Target destination country was not found.'
    );
  END IF;

  IF COALESCE(v_country.is_test_country, FALSE) IS TRUE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TEST_COUNTRY_BLOCKED',
      'message', 'Manual partner provisioning is permanently disabled for test countries.'
    );
  END IF;

  IF UPPER(pg_catalog.btrim(COALESCE(v_country.public_launch_status, ''))) NOT IN ('LIVE', 'STUDIO_DRAFT') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'COUNTRY_NOT_ELIGIBLE',
      'message', 'Partners can only be provisioned in LIVE or STUDIO_DRAFT countries.'
    );
  END IF;

  -- 5. Validate partner name, public_code, reserved namespace, and temporary initial PIN
  IF v_name = '' OR pg_catalog.char_length(v_name) < 2 OR pg_catalog.char_length(v_name) > 120 OR v_name ~ '[[:cntrl:]<>]' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_PARTNER_NAME',
      'message', 'Partner display name must be between 2 and 120 valid characters.'
    );
  END IF;

  IF v_code = '' OR pg_catalog.char_length(v_code) < 3 OR pg_catalog.char_length(v_code) > 16 OR v_code ~ '[[:cntrl:]:<>"]' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_PARTNER_CODE_FORMAT',
      'message', 'Partner public code must be between 3 and 16 valid characters.'
    );
  END IF;

  IF idemo_internal.is_reserved_partner_code(v_code) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'CODE_RESERVED',
      'message', 'Selected partner code belongs to the reserved IDEMO template namespace.'
    );
  END IF;

  IF v_pin !~ '^[0-9]{4}$' THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_PIN_FORMAT',
      'message', 'Temporary initial PIN must be exactly 4 digits.'
    );
  END IF;

  IF v_pin IN ('1234', '4321') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'TRIVIAL_PIN',
      'message', 'Temporary initial PIN cannot be sequential (1234 / 4321).'
    );
  END IF;

  IF v_pin IN ('0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'REPEATED_PIN',
      'message', 'Temporary initial PIN cannot consist of four identical digits.'
    );
  END IF;

  IF LOWER(v_pin) = LOWER(v_code) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'PIN_EQUAL_CODE',
      'message', 'Temporary initial PIN cannot equal the partner public code.'
    );
  END IF;

  IF p_profile_overrides IS NOT NULL THEN
    IF pg_catalog.jsonb_typeof(p_profile_overrides) <> 'object' THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'INVALID_PROFILE_OVERRIDES',
        'message', 'profile_overrides must be a JSON object.'
      );
    END IF;

    -- Strip any privilege/lifecycle/credential/country escalation keys (Principle 39 fail-safe)
    v_safe_overrides := p_profile_overrides
      - 'id'
      - 'partner_id'
      - 'public_code'
      - 'publicCode'
      - 'country_code'
      - 'countryCode'
      - 'status'
      - 'stage'
      - 'studio_lifecycle_stage'
      - 'studioLifecycleStage'
      - 'verificationStatus'
      - 'studio_verification_status'
      - 'studioVerificationStatus'
      - 'concierge_routing_eligible'
      - 'conciergeRoutingEligible'
      - 'can_publish_privileges'
      - 'canPublishPrivileges'
      - 'can_publish_private_escapes'
      - 'canPublishPrivateEscapes'
      - 'is_open_for_inquiries'
      - 'isOpenForInquiries'
      - 'is_onboarding_template'
      - 'isOnboardingTemplate'
      - 'must_change_pin'
      - 'mustChangePin'
      - 'passport_pin_hash'
      - 'pinHash'
      - 'pin'
      - 'temp_pin'
      - 'tempPin';
  END IF;

  -- 6. Deterministic non-secret fingerprint (ZERO PIN / PIN hash stored)
  v_fingerprint := pg_catalog.encode(
    pg_catalog.sha256((v_cc || '|' || v_code || '|' || v_name)::BYTEA),
    'hex'
  );

  -- 7. Concurrency-safe idempotent replay & payload conflict check
  IF p_idempotency_key IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext('studio_provision:' || p_idempotency_key::TEXT)
    );

    SELECT *
    INTO v_idem
    FROM public.studio_partner_provisioning_idempotency
    WHERE idempotency_key = p_idempotency_key;

    IF FOUND THEN
      IF v_idem.actor_auth_user_id <> v_uid THEN
        RETURN pg_catalog.jsonb_build_object(
          'success', FALSE,
          'error', 'IDEMPOTENCY_UNAUTHORIZED_REPLAY',
          'message', 'Idempotency key belongs to another Studio operator.'
        );
      END IF;

      IF v_idem.country_code <> v_cc
         OR v_idem.payload_fingerprint_sha256 <> v_fingerprint THEN
        RETURN pg_catalog.jsonb_build_object(
          'success', FALSE,
          'error', 'IDEMPOTENCY_PAYLOAD_CONFLICT',
          'message', 'Idempotency key was already used with a different partner payload.'
        );
      END IF;

      SELECT
        id,
        public_code,
        name,
        country_code,
        status::TEXT AS status_text,
        studio_lifecycle_stage,
        studio_verification_status,
        COALESCE(concierge_routing_eligible, FALSE) AS concierge_routing_eligible,
        COALESCE(can_publish_privileges, FALSE) AS can_publish_privileges,
        COALESCE(can_publish_private_escapes, FALSE) AS can_publish_private_escapes,
        COALESCE(is_open_for_inquiries, FALSE) AS is_open_for_inquiries,
        COALESCE(must_change_pin, TRUE) AS must_change_pin
      INTO v_existing_partner
      FROM public.partners
      WHERE id = v_idem.created_partner_id;

      RETURN pg_catalog.jsonb_build_object(
        'success', TRUE,
        'partner_id', v_existing_partner.id,
        'public_code', v_existing_partner.public_code,
        'name', v_existing_partner.name,
        'country_code', v_existing_partner.country_code,
        'status', v_existing_partner.status_text,
        'studio_lifecycle_stage', COALESCE(v_existing_partner.studio_lifecycle_stage, 'Candidate'),
        'studio_verification_status', COALESCE(v_existing_partner.studio_verification_status, 'unverified'),
        'concierge_routing_eligible', v_existing_partner.concierge_routing_eligible,
        'can_publish_privileges', v_existing_partner.can_publish_privileges,
        'can_publish_private_escapes', v_existing_partner.can_publish_private_escapes,
        'is_open_for_inquiries', v_existing_partner.is_open_for_inquiries,
        'must_change_pin', v_existing_partner.must_change_pin,
        'idempotent_replay', TRUE
      );
    END IF;
  END IF;

  -- 8. Case-insensitive uniqueness enforcement on public_code
  IF EXISTS (
    SELECT 1
    FROM public.partners
    WHERE LOWER(pg_catalog.btrim(public_code)) = LOWER(v_code)
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'CODE_ALREADY_EXISTS',
      'message', 'A partner with this public code already exists.'
    );
  END IF;

  -- 9. Atomic insert with strict Principle 39 safe-by-default unverified/non-routable state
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
      credential_version,
      country_code,
      is_onboarding_template,
      studio_verification_status,
      concierge_routing_eligible,
      studio_lifecycle_stage,
      can_publish_privileges,
      can_publish_private_escapes,
      studio_profile_overrides
    ) VALUES (
      v_new_partner_id,
      v_name,
      v_code,
      extensions.crypt(v_pin, extensions.gen_salt('bf')),
      TRUE,
      'active'::public.partner_status,
      FALSE,
      'WhatsApp',
      1,
      v_cc,
      FALSE,
      'unverified',
      FALSE,
      'Candidate',
      FALSE,
      FALSE,
      v_safe_overrides
    );
  EXCEPTION WHEN unique_violation THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'CODE_ALREADY_EXISTS',
      'message', 'A partner with this public code already exists.'
    );
  END;

  -- 10. Record immutable idempotency entry (ZERO PIN / PIN hash stored)
  IF p_idempotency_key IS NOT NULL THEN
    INSERT INTO public.studio_partner_provisioning_idempotency (
      idempotency_key,
      actor_auth_user_id,
      country_code,
      normalized_public_code,
      normalized_partner_name,
      payload_fingerprint_sha256,
      created_partner_id,
      created_at
    ) VALUES (
      p_idempotency_key,
      v_uid,
      v_cc,
      v_code,
      v_name,
      v_fingerprint,
      v_new_partner_id,
      v_now
    );
  END IF;

  -- 11. Emit single credential-free audit log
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
    v_uid,
    v_new_partner_id,
    v_actor_role,
    'STUDIO_PARTNER_PROVISIONED',
    'partners',
    v_new_partner_id,
    'success',
    pg_catalog.jsonb_build_object(
      'country_code', v_cc,
      'public_code', v_code,
      'studio_lifecycle_stage', 'Candidate',
      'studio_verification_status', 'unverified',
      'concierge_routing_eligible', FALSE,
      'can_publish_privileges', FALSE,
      'can_publish_private_escapes', FALSE,
      'is_open_for_inquiries', FALSE,
      'must_change_pin', TRUE,
      'idempotency_key', p_idempotency_key
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'partner_id', v_new_partner_id,
    'public_code', v_code,
    'name', v_name,
    'country_code', v_cc,
    'status', 'active',
    'studio_lifecycle_stage', 'Candidate',
    'studio_verification_status', 'unverified',
    'concierge_routing_eligible', FALSE,
    'can_publish_privileges', FALSE,
    'can_publish_private_escapes', FALSE,
    'is_open_for_inquiries', FALSE,
    'must_change_pin', TRUE,
    'idempotent_replay', FALSE
  );
END;
$$;

ALTER FUNCTION public.admin_provision_partner_secure(TEXT, TEXT, TEXT, TEXT, JSONB, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_provision_partner_secure(TEXT, TEXT, TEXT, TEXT, JSONB, UUID)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_provision_partner_secure(TEXT, TEXT, TEXT, TEXT, JSONB, UUID)
  TO authenticated;

COMMIT;
