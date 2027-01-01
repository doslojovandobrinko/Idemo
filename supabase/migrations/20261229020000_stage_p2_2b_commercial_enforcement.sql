-- ============================================================================
-- IDEMO — STAGE P2.2B-SQL: DATABASE COMMERCIAL ENFORCEMENT & COUNTRY ISOLATION
-- Migration: supabase/migrations/20261229020000_stage_p2_2b_commercial_enforcement.sql
-- Governance: Version 1.3 (Authoritative & Binding) — Principles 36, 38, 39, 40, 41
--
-- RECONSTRUCTION NOTICE:
--   Controlled local replacement reconstruction authorized by the Creator.
--   Prohibited from remote execution until remote migration history and
--   compatibility are separately verified.
--
-- PURPOSE & GUARANTEES:
--   1. Authoritative SQL verification helper `idemo_internal.is_partner_studio_verified(TEXT)`
--      and live-country helper `idemo_internal.is_country_publicly_live(TEXT)` (permanent
--      exclusion of test country 'ZZ').
--   2. Hardened relational commercial trigger `idemo_internal.reject_unverified_partner_commercial_row()`
--      on `partner_privileges` and `private_escape_offers` with strict safe-deactivation
--      carve-outs (including post-revocation `filled` transition at spots_remaining = 0
--      and Studio suspension/archival without enabling commercial text mutation,
--      reactivation, moderation clearing, or ownership transfer).
--   3. Relational template-isolation and commercial eligibility triggers across Made in Serbia
--      tables (`partner_made_in_serbia_capabilities`, `partner_made_in_serbia_product_roles`,
--      `made_in_serbia_offers`) plus tightened `mis_offers_public_read` RLS policy via
--      `public.idemo_is_mis_offer_publicly_visible(UUID)`.
--   4. Hardened `public.create_public_inquiry` (18-arg, zero overloads, zero silent RS fallback)
--      across Branch A1 (Partner Privileges), Branch A2 (Made in Serbia), and Branch B (Tours +
--      alternative language discovery + exclusive partner checks).
--   5. Hardened `public.create_private_escape_inquiry` (15-arg, zero overloads) preserving
--      Single-Approval Hospitality (`profile_complete` & `verified`), zero `partner_id` leakage,
--      and authoritative `idemo_internal.user_is_creator()` Creator-test isolation (zero
--      `raw_app_meta_data` superadmin checks, permanent ZZ exclusion).
--   6. Hardened Made in Serbia partner & Studio RPCs preserving active unverified partner
--      Passport preparation/submission while blocking ineligible verification and cross-country
--      linkages.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. PREFLIGHT DEPENDENCY CHECK (FAIL CLOSED)
-- ============================================================================
DO $$
BEGIN
  IF pg_catalog.to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_creator(uuid) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.reject_onboarding_template_operational_row()') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Stage P2.1-C migration (20261229010000) must be applied first.';
  END IF;
END $$;

-- ============================================================================
-- 2. AUTHORITATIVE INTERNAL COMMERCIAL & COUNTRY ELIGIBILITY HELPERS
-- ============================================================================

-- 2a. Canonical Studio partner verification predicate (SSOT)
CREATE OR REPLACE FUNCTION idemo_internal.is_partner_studio_verified(
  p_status TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT LOWER(pg_catalog.btrim(COALESCE(p_status, '')))
    IN ('verified', 'approved', 'public contact verified');
$$;

ALTER FUNCTION idemo_internal.is_partner_studio_verified(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.is_partner_studio_verified(TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- 2b. Authoritative publicly live country predicate (permanently excludes ZZ and any test country)
CREATE OR REPLACE FUNCTION idemo_internal.is_country_publicly_live(
  p_country_code TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.countries c
    WHERE UPPER(pg_catalog.btrim(COALESCE(p_country_code, ''))) <> ''
      AND UPPER(pg_catalog.btrim(COALESCE(p_country_code, ''))) <> 'ZZ'
      AND UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(COALESCE(p_country_code, '')))
      AND COALESCE(c.is_test_country, FALSE) IS FALSE
      AND UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) = 'LIVE'
  );
$$;

ALTER FUNCTION idemo_internal.is_country_publicly_live(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.is_country_publicly_live(TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- ============================================================================
-- 3. HARDENED RELATIONAL COMMERCIAL TRIGGERS
-- ============================================================================

-- 3a. Partner Privileges & Private Escape Offers relational eligibility + safe deactivation guard
CREATE OR REPLACE FUNCTION idemo_internal.reject_unverified_partner_commercial_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_new_json JSONB := pg_catalog.to_jsonb(NEW);
  v_old_json JSONB := CASE WHEN TG_OP = 'UPDATE' THEN pg_catalog.to_jsonb(OLD) ELSE '{}'::JSONB END;
  v_partner_id_text TEXT := pg_catalog.btrim(COALESCE(v_new_json ->> 'partner_id', ''));
  v_old_partner_id_text TEXT := CASE WHEN TG_OP = 'UPDATE' THEN pg_catalog.btrim(COALESCE(v_old_json ->> 'partner_id', '')) ELSE '' END;
  v_row_cc TEXT := UPPER(pg_catalog.btrim(COALESCE(v_new_json ->> 'country_code', '')));
  v_old_row_cc TEXT := CASE WHEN TG_OP = 'UPDATE' THEN UPPER(pg_catalog.btrim(COALESCE(v_old_json ->> 'country_code', ''))) ELSE '' END;
  v_new_status TEXT := LOWER(pg_catalog.btrim(COALESCE(v_new_json ->> 'status', '')));
  v_old_status TEXT := CASE WHEN TG_OP = 'UPDATE' THEN LOWER(pg_catalog.btrim(COALESCE(v_old_json ->> 'status', ''))) ELSE '' END;
  v_partner RECORD;
  v_partner_cc TEXT;
  v_is_test_country BOOLEAN := FALSE;
  v_is_safe_deactivation BOOLEAN := FALSE;
  v_new_spots INTEGER;
  v_old_spots INTEGER;
  v_new_mod TEXT;
  v_old_mod TEXT;
BEGIN
  IF v_partner_id_text = '' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PARTNER_NOT_FOUND: Owning partner_id is required on commercial rows.';
  END IF;

  SELECT
    p.id,
    p.status::TEXT AS status_text,
    p.is_onboarding_template,
    COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
    p.studio_verification_status,
    COALESCE(p.can_publish_privileges, FALSE) AS can_publish_privileges,
    COALESCE(p.can_publish_private_escapes, FALSE) AS can_publish_private_escapes,
    UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code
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

  v_partner_cc := v_partner.country_code;

  -- Strict country ownership alignment on INSERT or any ownership/country transfer
  IF TG_OP = 'INSERT'
     OR v_partner_id_text <> v_old_partner_id_text
     OR v_row_cc <> v_old_row_cc THEN
    -- Permanent synthetic test country exclusion on INSERT / transfer
    IF v_row_cc = 'ZZ' OR v_partner_cc = 'ZZ' THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'COUNTRY_SCOPE_FORBIDDEN: Synthetic test country ZZ is permanently excluded from commercial rows.';
    END IF;

    IF v_row_cc <> '' THEN
      SELECT COALESCE(c.is_test_country, FALSE)
      INTO v_is_test_country
      FROM public.countries c
      WHERE UPPER(pg_catalog.btrim(c.code)) = v_row_cc
      LIMIT 1;

      IF COALESCE(v_is_test_country, FALSE) IS TRUE THEN
        RAISE EXCEPTION USING
          ERRCODE = '42501',
          MESSAGE = 'COUNTRY_SCOPE_FORBIDDEN: Test countries are permanently excluded from commercial rows.';
      END IF;
    END IF;

    IF v_row_cc = '' OR v_partner_cc = '' OR v_row_cc <> v_partner_cc THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'COUNTRY_OWNERSHIP_MISMATCH: Commercial row country_code must match the owning partner country_code.';
    END IF;
  END IF;

  -- Evaluate strictly bounded safe-deactivation carve-out on UPDATE
  IF TG_OP = 'UPDATE'
     AND v_partner_id_text = v_old_partner_id_text
     AND v_row_cc = v_old_row_cc THEN
    IF TG_TABLE_NAME = 'partner_privileges' THEN
      v_new_spots := COALESCE((v_new_json ->> 'spots_remaining')::INTEGER, 0);
      v_old_spots := COALESCE((v_old_json ->> 'spots_remaining')::INTEGER, 0);

      IF (v_new_json ->> 'headline') IS NOT DISTINCT FROM (v_old_json ->> 'headline')
         AND (v_new_json ->> 'venue_name') IS NOT DISTINCT FROM (v_old_json ->> 'venue_name')
         AND (v_new_json ->> 'locality') IS NOT DISTINCT FROM (v_old_json ->> 'locality')
         AND (v_new_json ->> 'summary') IS NOT DISTINCT FROM (v_old_json ->> 'summary')
         AND (v_new_json ->> 'indicative_rate') IS NOT DISTINCT FROM (v_old_json ->> 'indicative_rate')
         AND (v_new_json ->> 'spots_total') IS NOT DISTINCT FROM (v_old_json ->> 'spots_total')
         AND (v_new_json ->> 'expires_at') IS NOT DISTINCT FROM (v_old_json ->> 'expires_at')
         AND (v_new_json ->> 'recommendation_id') IS NOT DISTINCT FROM (v_old_json ->> 'recommendation_id') THEN
        -- Path 1: Studio administrative pause
        IF v_new_status = 'admin_paused'
           AND v_new_spots <= v_old_spots THEN
          v_is_safe_deactivation := TRUE;
        -- Path 2: Partner/system closing active privilege as filled (spots_remaining MUST be 0; cannot escape admin_paused)
        ELSIF v_old_status = 'active'
           AND v_new_status = 'filled'
           AND v_new_spots = 0
           AND (v_new_json ->> 'admin_pause_reason') IS NOT DISTINCT FROM (v_old_json ->> 'admin_pause_reason')
           AND (v_new_json ->> 'admin_paused_by') IS NOT DISTINCT FROM (v_old_json ->> 'admin_paused_by') THEN
          v_is_safe_deactivation := TRUE;
        -- Path 3: Partner/system withdrawal or expiration (cannot escape admin_paused or increase spots)
        ELSIF v_old_status <> 'admin_paused'
           AND v_new_status IN ('withdrawn', 'expired')
           AND v_new_spots <= v_old_spots
           AND (v_new_json ->> 'admin_pause_reason') IS NOT DISTINCT FROM (v_old_json ->> 'admin_pause_reason')
           AND (v_new_json ->> 'admin_paused_by') IS NOT DISTINCT FROM (v_old_json ->> 'admin_paused_by') THEN
          v_is_safe_deactivation := TRUE;
        END IF;
      END IF;
    ELSIF TG_TABLE_NAME = 'private_escape_offers' THEN
      v_new_mod := LOWER(pg_catalog.btrim(COALESCE(v_new_json ->> 'studio_moderation_state', 'none')));
      v_old_mod := LOWER(pg_catalog.btrim(COALESCE(v_old_json ->> 'studio_moderation_state', 'none')));

      IF (v_new_json ->> 'public_code') IS NOT DISTINCT FROM (v_old_json ->> 'public_code')
         AND (v_new_json ->> 'region_code') IS NOT DISTINCT FROM (v_old_json ->> 'region_code')
         AND (v_new_json ->> 'experience_category') IS NOT DISTINCT FROM (v_old_json ->> 'experience_category')
         AND (v_new_json ->> 'duration_nights') IS NOT DISTINCT FROM (v_old_json ->> 'duration_nights')
         AND (v_new_json ->> 'day_spa_access_duration_minutes') IS NOT DISTINCT FROM (v_old_json ->> 'day_spa_access_duration_minutes')
         AND (v_new_json ->> 'day_spa_access_label') IS NOT DISTINCT FROM (v_old_json ->> 'day_spa_access_label')
         AND (v_new_json ->> 'occupancy_adults') IS NOT DISTINCT FROM (v_old_json ->> 'occupancy_adults')
         AND (v_new_json ->> 'occupancy_children') IS NOT DISTINCT FROM (v_old_json ->> 'occupancy_children')
         AND (v_new_json ->> 'board_basis') IS NOT DISTINCT FROM (v_old_json ->> 'board_basis')
         AND (v_new_json -> 'inclusions') IS NOT DISTINCT FROM (v_old_json -> 'inclusions')
         AND (v_new_json ->> 'stay_window_start') IS NOT DISTINCT FROM (v_old_json ->> 'stay_window_start')
         AND (v_new_json ->> 'stay_window_end') IS NOT DISTINCT FROM (v_old_json ->> 'stay_window_end')
         AND (v_new_json ->> 'availability_pattern') IS NOT DISTINCT FROM (v_old_json ->> 'availability_pattern')
         AND (v_new_json ->> 'currency_code') IS NOT DISTINCT FROM (v_old_json ->> 'currency_code')
         AND (v_new_json ->> 'regular_price_minor') IS NOT DISTINCT FROM (v_old_json ->> 'regular_price_minor')
         AND (v_new_json ->> 'preferential_price_minor') IS NOT DISTINCT FROM (v_old_json ->> 'preferential_price_minor')
         AND (v_new_json ->> 'monetary_saving_minor') IS NOT DISTINCT FROM (v_old_json ->> 'monetary_saving_minor')
         AND (v_new_json ->> 'discount_percent') IS NOT DISTINCT FROM (v_old_json ->> 'discount_percent')
         AND (v_new_json ->> 'mandatory_charges_summary') IS NOT DISTINCT FROM (v_old_json ->> 'mandatory_charges_summary')
         AND (v_new_json ->> 'cancellation_conditions') IS NOT DISTINCT FROM (v_old_json ->> 'cancellation_conditions')
         AND (v_new_json ->> 'reference_price_basis') IS NOT DISTINCT FROM (v_old_json ->> 'reference_price_basis')
         AND (v_new_json ->> 'comparable_conditions_attested') IS NOT DISTINCT FROM (v_old_json ->> 'comparable_conditions_attested')
         AND (v_new_json ->> 'internal_hotel_ref') IS NOT DISTINCT FROM (v_old_json ->> 'internal_hotel_ref')
         AND (v_new_json ->> 'publication_start_at') IS NOT DISTINCT FROM (v_old_json ->> 'publication_start_at')
         AND (v_new_json ->> 'publication_end_at') IS NOT DISTINCT FROM (v_old_json ->> 'publication_end_at')
         AND (v_new_json ->> 'creator_test_auth_user_id') IS NOT DISTINCT FROM (v_old_json ->> 'creator_test_auth_user_id') THEN
        -- Cannot unarchive an archived offer, and cannot clear Studio moderation state without full entitlement
        IF v_new_status IN ('paused', 'archived')
           AND NOT (v_old_status = 'archived' AND v_new_status <> 'archived')
           AND NOT (v_old_mod <> 'none' AND v_new_mod = 'none') THEN
          v_is_safe_deactivation := TRUE;
        END IF;
      END IF;
    END IF;
  END IF;

  IF v_is_safe_deactivation THEN
    RETURN NEW;
  END IF;

  IF v_row_cc = 'ZZ' OR v_partner_cc = 'ZZ' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'COUNTRY_SCOPE_FORBIDDEN: Synthetic test country ZZ is permanently excluded from commercial rows.';
  END IF;

  IF v_row_cc = '' OR v_partner_cc = '' OR v_row_cc <> v_partner_cc THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'COUNTRY_OWNERSHIP_MISMATCH: Commercial row country_code must match the owning partner country_code.';
  END IF;

  -- Full commercial eligibility enforcement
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

  IF NOT idemo_internal.is_partner_studio_verified(v_partner.studio_verification_status) THEN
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

-- 3b. Made in Serbia offers relational eligibility & RS scope guard
CREATE OR REPLACE FUNCTION idemo_internal.reject_ineligible_mis_offer_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_product_cc TEXT;
  v_is_safe_deactivation BOOLEAN := FALSE;
BEGIN
  SELECT
    p.id,
    p.status::TEXT AS status_text,
    p.is_onboarding_template,
    COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
    p.studio_verification_status,
    UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code
  INTO v_partner
  FROM public.partners p
  WHERE p.id = NEW.partner_id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PARTNER_NOT_FOUND: Owning Made in Serbia partner record does not exist.';
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN: Shared onboarding template accounts cannot own Made in Serbia offers.';
  END IF;

  -- Strictly bounded safe deactivation on UPDATE (allows host full/cancel & Studio suspension/containment)
  IF TG_OP = 'UPDATE'
     AND NEW.partner_id = OLD.partner_id
     AND NEW.product_id = OLD.product_id
     AND NEW.product_role_id = OLD.product_role_id
     AND NEW.status IN ('full', 'cancelled', 'suspended', 'expired')
     AND NEW.offer_type IS NOT DISTINCT FROM OLD.offer_type
     AND NEW.host_display_name IS NOT DISTINCT FROM OLD.host_display_name
     AND NEW.starts_at IS NOT DISTINCT FROM OLD.starts_at
     AND NEW.ends_at IS NOT DISTINCT FROM OLD.ends_at
     AND NEW.timezone IS NOT DISTINCT FROM OLD.timezone
     AND NEW.request_deadline IS NOT DISTINCT FROM OLD.request_deadline
     AND NEW.venue_name IS NOT DISTINCT FROM OLD.venue_name
     AND NEW.venue_city IS NOT DISTINCT FROM OLD.venue_city
     AND NEW.venue_address IS NOT DISTINCT FROM OLD.venue_address
     AND NEW.languages IS NOT DISTINCT FROM OLD.languages
     AND NEW.indicative_price_display IS NOT DISTINCT FROM OLD.indicative_price_display
     AND NEW.inclusions_en IS NOT DISTINCT FROM OLD.inclusions_en
     AND NEW.inclusions_translations IS NOT DISTINCT FROM OLD.inclusions_translations
     AND NEW.min_guests IS NOT DISTINCT FROM OLD.min_guests
     AND NEW.max_guests IS NOT DISTINCT FROM OLD.max_guests THEN
    v_is_safe_deactivation := TRUE;
  END IF;

  IF v_is_safe_deactivation THEN
    RETURN NEW;
  END IF;

  IF v_partner.country_code <> 'RS' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'COUNTRY_SCOPE_FORBIDDEN: Made in Serbia offers are strictly restricted to RS partners.';
  END IF;

  SELECT UPPER(pg_catalog.btrim(COALESCE(prod.country_code, '')))
  INTO v_product_cc
  FROM public.made_in_serbia_products prod
  WHERE prod.id = NEW.product_id
  LIMIT 1;

  IF COALESCE(v_product_cc, '') <> 'RS' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'COUNTRY_SCOPE_FORBIDDEN: Made in Serbia offers are strictly restricted to RS products.';
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PARTNER_NOT_ACTIVE: Inactive or suspended partners cannot create or publish Made in Serbia offers.';
  END IF;

  IF v_partner.must_change_pin IS TRUE THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'PIN_CHANGE_REQUIRED: Temporary PIN must be replaced before creating Made in Serbia offers.';
  END IF;

  IF NOT idemo_internal.is_partner_studio_verified(v_partner.studio_verification_status) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'STUDIO_VERIFICATION_REQUIRED: Explicit Studio verification is required before creating or publishing Made in Serbia offers.';
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.reject_ineligible_mis_offer_row() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.reject_ineligible_mis_offer_row() FROM PUBLIC, anon, authenticated, service_role;

-- 3c. Attach template-isolation and commercial-eligibility triggers to Made in Serbia tables
DO $$
DECLARE
  v_tbl TEXT;
  v_trg TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'partner_made_in_serbia_capabilities',
    'partner_made_in_serbia_product_roles',
    'made_in_serbia_offers'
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

  IF pg_catalog.to_regclass('public.made_in_serbia_offers') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_made_in_serbia_offers_reject_ineligible ON public.made_in_serbia_offers;
    CREATE TRIGGER trg_made_in_serbia_offers_reject_ineligible
      BEFORE INSERT OR UPDATE ON public.made_in_serbia_offers
      FOR EACH ROW
      EXECUTE FUNCTION idemo_internal.reject_ineligible_mis_offer_row();
  END IF;
END $$;

-- ============================================================================
-- 4. TIGHTENED PUBLIC RLS VISIBILITY FOR MADE IN SERBIA OFFERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.idemo_is_mis_offer_publicly_visible(
  p_offer_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.made_in_serbia_offers o
    JOIN public.partners p ON p.id = o.partner_id
    JOIN public.made_in_serbia_products prod ON prod.id = o.product_id
    JOIN public.made_in_serbia_producers pr ON pr.id = prod.producer_id
    WHERE o.id = p_offer_id
      AND o.status = 'published'
      AND o.request_deadline > pg_catalog.now()
      AND idemo_internal.is_country_publicly_live('RS')
      AND p.is_onboarding_template IS FALSE
      AND p.status = 'active'::public.partner_status
      AND COALESCE(p.must_change_pin, FALSE) IS FALSE
      AND idemo_internal.is_partner_studio_verified(p.studio_verification_status)
      AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = 'RS'
      AND UPPER(pg_catalog.btrim(COALESCE(prod.country_code, ''))) = 'RS'
      AND prod.publication_status = 'published'
      AND pr.publication_status = 'published'
      AND EXISTS (
        SELECT 1
        FROM public.partner_made_in_serbia_capabilities cap
        WHERE cap.partner_id = o.partner_id
          AND cap.role = 'tasting_host'
          AND cap.is_enabled IS TRUE
          AND cap.verification_status = 'verified'
      )
      AND EXISTS (
        SELECT 1
        FROM public.partner_made_in_serbia_product_roles rl
        WHERE rl.id = o.product_role_id
          AND rl.partner_id = o.partner_id
          AND rl.product_id = o.product_id
          AND rl.role = 'tasting_host'
          AND rl.verification_status = 'verified'
      )
  );
$$;

ALTER FUNCTION public.idemo_is_mis_offer_publicly_visible(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_is_mis_offer_publicly_visible(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_is_mis_offer_publicly_visible(UUID) TO anon, authenticated, service_role;

DO $$
BEGIN
  IF pg_catalog.to_regclass('public.made_in_serbia_offers') IS NOT NULL THEN
    DROP POLICY IF EXISTS mis_offers_public_read ON public.made_in_serbia_offers;
    CREATE POLICY mis_offers_public_read
      ON public.made_in_serbia_offers
      FOR SELECT
      TO anon, authenticated
      USING (public.idemo_is_mis_offer_publicly_visible(id));
  END IF;
END $$;

-- ============================================================================
-- 5. HARDENED MADE IN SERBIA RPCS (EXACT SIGNATURES, ZERO OVERLOADS)
-- ============================================================================

-- 5a. Save Partner MIS Capability (preserves active unverified RS Passport preparation)
CREATE OR REPLACE FUNCTION public.save_partner_mis_capability_secure(
  p_partner_id UUID,
  p_role TEXT,
  p_is_enabled BOOLEAN,
  p_uses_retail_venue BOOLEAN DEFAULT TRUE,
  p_draft_payload JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_existing public.partner_made_in_serbia_capabilities%ROWTYPE;
  v_saved public.partner_made_in_serbia_capabilities%ROWTYPE;
  v_next_status TEXT;
  v_visit_policy TEXT;
  v_retail_venue_changed BOOLEAN := FALSE;
  v_cascaded_tasting BOOLEAN := FALSE;
BEGIN
  IF p_role NOT IN ('producer', 'retail_stockist', 'tasting_host') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_ROLE', 'message', 'Role must be producer, retail_stockist, or tasting_host.');
  END IF;

  SELECT
    p.id,
    p.status::TEXT AS status_text,
    p.is_onboarding_template,
    COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
    UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code
  INTO v_partner
  FROM public.partners p
  WHERE p.id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN', 'message', 'Onboarding templates cannot configure Made in Serbia capabilities.');
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_ACTIVE', 'message', 'Only active partners can update Made in Serbia capability drafts.');
  END IF;

  IF v_partner.must_change_pin IS TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PIN_CHANGE_REQUIRED', 'message', 'Temporary PIN must be replaced first.');
  END IF;

  IF v_partner.country_code <> 'RS' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'COUNTRY_SCOPE_FORBIDDEN', 'message', 'Made in Serbia capabilities are strictly limited to RS partners.');
  END IF;

  v_visit_policy := NULLIF(pg_catalog.btrim(COALESCE(p_draft_payload->>'visit_policy', '')), '');
  IF v_visit_policy IS NOT NULL AND v_visit_policy NOT IN ('walk_in', 'appointment_only', 'check_availability') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_VISIT_POLICY', 'message', 'visit_policy must be walk_in, appointment_only, or check_availability.');
  END IF;

  SELECT * INTO v_existing
  FROM public.partner_made_in_serbia_capabilities
  WHERE partner_id = p_partner_id AND role = p_role;

  IF NOT p_is_enabled THEN
    v_next_status := COALESCE(v_existing.verification_status, 'draft');
  ELSIF v_existing.id IS NULL THEN
    v_next_status := 'pending_review';
  ELSIF v_existing.verification_status = 'verified' AND (
    COALESCE(v_existing.published_payload, '{}'::jsonb) IS DISTINCT FROM COALESCE(p_draft_payload, '{}'::jsonb)
    OR v_existing.uses_retail_venue IS DISTINCT FROM p_uses_retail_venue
  ) THEN
    v_next_status := 'pending_review';
  ELSIF v_existing.verification_status IN ('draft', 'changes_requested') THEN
    v_next_status := 'pending_review';
  ELSE
    v_next_status := v_existing.verification_status;
  END IF;

  IF p_role = 'retail_stockist' AND v_existing.id IS NOT NULL THEN
    IF COALESCE(v_existing.published_payload->>'venue_name', '') IS DISTINCT FROM COALESCE(p_draft_payload->>'venue_name', '')
       OR COALESCE(v_existing.published_payload->>'venue_city', '') IS DISTINCT FROM COALESCE(p_draft_payload->>'venue_city', '')
       OR COALESCE(v_existing.published_payload->>'venue_address', '') IS DISTINCT FROM COALESCE(p_draft_payload->>'venue_address', '')
       OR COALESCE(v_existing.published_payload->>'opening_note', '') IS DISTINCT FROM COALESCE(p_draft_payload->>'opening_note', '') THEN
      v_retail_venue_changed := TRUE;
    END IF;
  END IF;

  INSERT INTO public.partner_made_in_serbia_capabilities (
    partner_id,
    role,
    is_enabled,
    uses_retail_venue,
    verification_status,
    draft_payload,
    override_visit_policy,
    updated_at
  )
  VALUES (
    p_partner_id,
    p_role,
    p_is_enabled,
    CASE WHEN p_role = 'tasting_host' THEN COALESCE(p_uses_retail_venue, TRUE) ELSE FALSE END,
    v_next_status,
    COALESCE(p_draft_payload, '{}'::jsonb),
    v_visit_policy,
    pg_catalog.now()
  )
  ON CONFLICT (partner_id, role) DO UPDATE
  SET
    is_enabled = EXCLUDED.is_enabled,
    uses_retail_venue = EXCLUDED.uses_retail_venue,
    verification_status = EXCLUDED.verification_status,
    draft_payload = EXCLUDED.draft_payload,
    override_visit_policy = EXCLUDED.override_visit_policy,
    updated_at = pg_catalog.now()
  RETURNING * INTO v_saved;

  IF p_role = 'retail_stockist' AND v_retail_venue_changed THEN
    UPDATE public.partner_made_in_serbia_capabilities
    SET
      verification_status = 'pending_review',
      reviewer_note = 'Auto-queued for re-review after shared retail venue details were updated.',
      updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id
      AND role = 'tasting_host'
      AND is_enabled = TRUE
      AND uses_retail_venue = TRUE
      AND verification_status = 'verified';

    IF FOUND THEN
      v_cascaded_tasting := TRUE;
    END IF;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'capability', pg_catalog.to_jsonb(v_saved),
    'cascaded_tasting_re_review', v_cascaded_tasting
  );
END;
$$;

ALTER FUNCTION public.save_partner_mis_capability_secure(UUID, TEXT, BOOLEAN, BOOLEAN, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.save_partner_mis_capability_secure(UUID, TEXT, BOOLEAN, BOOLEAN, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_partner_mis_capability_secure(UUID, TEXT, BOOLEAN, BOOLEAN, JSONB) TO service_role;

-- 5b. Upsert Independent Partner–Product–Role Link (strict country matching)
CREATE OR REPLACE FUNCTION public.upsert_partner_mis_product_role_secure(
  p_partner_id UUID,
  p_product_id UUID,
  p_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_product_cc TEXT;
  v_existing public.partner_made_in_serbia_product_roles%ROWTYPE;
  v_saved public.partner_made_in_serbia_product_roles%ROWTYPE;
BEGIN
  IF p_role NOT IN ('producer', 'retail_stockist', 'tasting_host') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_ROLE', 'message', 'Invalid Made in Serbia role.');
  END IF;

  SELECT
    p.id,
    p.status::TEXT AS status_text,
    p.is_onboarding_template,
    COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
    UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code
  INTO v_partner
  FROM public.partners p
  WHERE p.id = p_partner_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found.');
  END IF;

  IF v_partner.is_onboarding_template IS NOT FALSE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN', 'message', 'Onboarding templates cannot link Made in Serbia products.');
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_ACTIVE', 'message', 'Only active partners can submit product-role links.');
  END IF;

  IF v_partner.must_change_pin IS TRUE THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PIN_CHANGE_REQUIRED', 'message', 'Temporary PIN must be replaced first.');
  END IF;

  SELECT UPPER(pg_catalog.btrim(COALESCE(prod.country_code, '')))
  INTO v_product_cc
  FROM public.made_in_serbia_products prod
  WHERE prod.id = p_product_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PRODUCT_NOT_FOUND', 'message', 'Product does not exist.');
  END IF;

  IF v_partner.country_code = '' OR v_product_cc = '' OR v_partner.country_code <> v_product_cc OR v_partner.country_code <> 'RS' THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'COUNTRY_MISMATCH', 'message', 'Partner and product country must both match RS.');
  END IF;

  SELECT * INTO v_existing
  FROM public.partner_made_in_serbia_product_roles
  WHERE partner_id = p_partner_id AND product_id = p_product_id AND role = p_role;

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.curator_locked THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'CURATOR_LOCKED', 'message', 'This product-role relationship is locked by IDEMO Studio.');
    END IF;

    UPDATE public.partner_made_in_serbia_product_roles
    SET
      verification_status = CASE WHEN verification_status = 'verified' THEN 'verified' ELSE 'pending_review' END,
      updated_at = pg_catalog.now()
    WHERE id = v_existing.id
    RETURNING * INTO v_saved;
  ELSE
    INSERT INTO public.partner_made_in_serbia_product_roles (
      partner_id, product_id, role, verification_status, updated_at
    )
    VALUES (
      p_partner_id, p_product_id, p_role, 'pending_review', pg_catalog.now()
    )
    RETURNING * INTO v_saved;
  END IF;

  RETURN pg_catalog.jsonb_build_object('success', TRUE, 'product_role', pg_catalog.to_jsonb(v_saved));
END;
$$;

ALTER FUNCTION public.upsert_partner_mis_product_role_secure(UUID, UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.upsert_partner_mis_product_role_secure(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_partner_mis_product_role_secure(UUID, UUID, TEXT) TO service_role;

-- 5c. Studio Review Capability (blocks 'verified' for ineligible partners; preserves changes_requested/suspended)
CREATE OR REPLACE FUNCTION public.review_partner_mis_capability_secure(
  p_capability_id UUID,
  p_new_status TEXT,
  p_reviewer_note TEXT DEFAULT NULL,
  p_reviewed_by UUID DEFAULT NULL,
  p_translation_overrides JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing public.partner_made_in_serbia_capabilities%ROWTYPE;
  v_partner RECORD;
  v_row public.partner_made_in_serbia_capabilities%ROWTYPE;
BEGIN
  IF p_new_status NOT IN ('verified', 'changes_requested', 'suspended', 'pending_review') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS', 'message', 'Unsupported capability review status.');
  END IF;

  SELECT * INTO v_existing
  FROM public.partner_made_in_serbia_capabilities
  WHERE id = p_capability_id
  FOR UPDATE;

  IF v_existing.id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND', 'message', 'Capability record not found.');
  END IF;

  IF p_new_status = 'verified' THEN
    SELECT
      p.id,
      p.status::TEXT AS status_text,
      p.is_onboarding_template,
      COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
      p.studio_verification_status,
      UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code
    INTO v_partner
    FROM public.partners p
    WHERE p.id = v_existing.partner_id;

    IF NOT FOUND
       OR v_partner.is_onboarding_template IS NOT FALSE
       OR v_partner.status_text <> 'active'
       OR v_partner.must_change_pin IS TRUE
       OR NOT idemo_internal.is_partner_studio_verified(v_partner.studio_verification_status)
       OR v_partner.country_code <> 'RS' THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'PARTNER_NOT_ELIGIBLE',
        'message', 'Owning partner must be an active, Studio-verified RS partner with a permanent PIN before Made in Serbia capability verification.'
      );
    END IF;
  END IF;

  UPDATE public.partner_made_in_serbia_capabilities
  SET
    verification_status = p_new_status,
    published_payload = CASE WHEN p_new_status = 'verified' THEN draft_payload ELSE published_payload END,
    translation_overrides = CASE WHEN p_translation_overrides IS NOT NULL THEN p_translation_overrides ELSE translation_overrides END,
    reviewer_note = p_reviewer_note,
    reviewed_by = p_reviewed_by,
    reviewed_at = pg_catalog.now(),
    updated_at = pg_catalog.now()
  WHERE id = p_capability_id
  RETURNING * INTO v_row;

  RETURN pg_catalog.jsonb_build_object('success', TRUE, 'capability', pg_catalog.to_jsonb(v_row));
END;
$$;

ALTER FUNCTION public.review_partner_mis_capability_secure(UUID, TEXT, TEXT, UUID, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.review_partner_mis_capability_secure(UUID, TEXT, TEXT, UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_partner_mis_capability_secure(UUID, TEXT, TEXT, UUID, JSONB) TO service_role;

-- 5d. Studio Review Product-Role (blocks 'verified' for ineligible partners or non-RS products)
CREATE OR REPLACE FUNCTION public.review_partner_mis_product_role_secure(
  p_product_role_id UUID,
  p_new_status TEXT,
  p_reviewer_note TEXT DEFAULT NULL,
  p_curator_locked BOOLEAN DEFAULT FALSE,
  p_reviewed_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing public.partner_made_in_serbia_product_roles%ROWTYPE;
  v_partner RECORD;
  v_product_cc TEXT;
  v_row public.partner_made_in_serbia_product_roles%ROWTYPE;
BEGIN
  IF p_new_status NOT IN ('verified', 'rejected', 'suspended', 'pending_review') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS', 'message', 'Unsupported product-role status.');
  END IF;

  SELECT * INTO v_existing
  FROM public.partner_made_in_serbia_product_roles
  WHERE id = p_product_role_id
  FOR UPDATE;

  IF v_existing.id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND', 'message', 'Product-role record not found.');
  END IF;

  IF p_new_status = 'verified' THEN
    SELECT
      p.id,
      p.status::TEXT AS status_text,
      p.is_onboarding_template,
      COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
      p.studio_verification_status,
      UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code
    INTO v_partner
    FROM public.partners p
    WHERE p.id = v_existing.partner_id;

    SELECT UPPER(pg_catalog.btrim(COALESCE(prod.country_code, '')))
    INTO v_product_cc
    FROM public.made_in_serbia_products prod
    WHERE prod.id = v_existing.product_id;

    IF NOT FOUND
       OR v_partner.id IS NULL
       OR v_partner.is_onboarding_template IS NOT FALSE
       OR v_partner.status_text <> 'active'
       OR v_partner.must_change_pin IS TRUE
       OR NOT idemo_internal.is_partner_studio_verified(v_partner.studio_verification_status)
       OR v_partner.country_code <> 'RS'
       OR COALESCE(v_product_cc, '') <> 'RS' THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'PARTNER_NOT_ELIGIBLE',
        'message', 'Owning partner must be an active, Studio-verified RS partner with a permanent PIN and RS product before product-role verification.'
      );
    END IF;
  END IF;

  UPDATE public.partner_made_in_serbia_product_roles
  SET
    verification_status = p_new_status,
    curator_locked = COALESCE(p_curator_locked, curator_locked),
    reviewer_note = p_reviewer_note,
    reviewed_by = p_reviewed_by,
    reviewed_at = pg_catalog.now(),
    updated_at = pg_catalog.now()
  WHERE id = p_product_role_id
  RETURNING * INTO v_row;

  RETURN pg_catalog.jsonb_build_object('success', TRUE, 'product_role', pg_catalog.to_jsonb(v_row));
END;
$$;

ALTER FUNCTION public.review_partner_mis_product_role_secure(UUID, TEXT, TEXT, BOOLEAN, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.review_partner_mis_product_role_secure(UUID, TEXT, TEXT, BOOLEAN, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_partner_mis_product_role_secure(UUID, TEXT, TEXT, BOOLEAN, UUID) TO service_role;

-- 5e. Update Made in Serbia Offer Status (preserves host full/cancel & Studio moderation, blocks template actors)
CREATE OR REPLACE FUNCTION public.update_mis_offer_status_secure(
  p_offer_id UUID,
  p_new_status TEXT,
  p_reason TEXT DEFAULT NULL,
  p_actor_partner_id UUID DEFAULT NULL,
  p_actor_admin_uid UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_offer public.made_in_serbia_offers%ROWTYPE;
  v_partner RECORD;
  v_withdrawn_count INTEGER := 0;
  v_confirmed_notified_count INTEGER := 0;
  v_inq RECORD;
  v_cancel_body TEXT;
BEGIN
  IF p_new_status NOT IN ('draft', 'published', 'full', 'cancelled', 'suspended', 'expired') THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS', 'message', 'Unsupported tasting offer status.');
  END IF;

  IF p_actor_partner_id IS NOT NULL AND idemo_internal.is_partner_onboarding_template(p_actor_partner_id) THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'TEMPLATE_OPERATIONAL_ACTION_FORBIDDEN', 'message', 'Onboarding templates cannot update tasting offers.');
  END IF;

  SELECT * INTO v_offer
  FROM public.made_in_serbia_offers
  WHERE id = p_offer_id
  FOR UPDATE;

  IF v_offer.id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'OFFER_NOT_FOUND', 'message', 'Tasting session not found.');
  END IF;

  IF p_actor_partner_id IS NOT NULL AND p_actor_admin_uid IS NULL THEN
    IF v_offer.partner_id <> p_actor_partner_id THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Only the assigned host can update this tasting session.');
    END IF;
    IF p_new_status NOT IN ('full', 'cancelled') THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_TRANSITION', 'message', 'Hosts may only mark a session full or cancel it.');
    END IF;
  END IF;

  IF p_new_status = 'published' THEN
    SELECT
      p.id,
      p.status::TEXT AS status_text,
      p.is_onboarding_template,
      COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
      p.studio_verification_status,
      UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code
    INTO v_partner
    FROM public.partners p
    WHERE p.id = v_offer.partner_id;

    IF NOT FOUND
       OR v_partner.is_onboarding_template IS NOT FALSE
       OR v_partner.status_text <> 'active'
       OR v_partner.must_change_pin IS TRUE
       OR NOT idemo_internal.is_partner_studio_verified(v_partner.studio_verification_status)
       OR v_partner.country_code <> 'RS' THEN
      RETURN pg_catalog.jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_ELIGIBLE', 'message', 'Host partner is not eligible to publish a Made in Serbia offer.');
    END IF;
  END IF;

  UPDATE public.made_in_serbia_offers
  SET
    status = p_new_status,
    cancellation_reason = CASE WHEN p_new_status IN ('cancelled', 'suspended') THEN COALESCE(p_reason, cancellation_reason) ELSE cancellation_reason END,
    updated_at = pg_catalog.now()
  WHERE id = p_offer_id
  RETURNING * INTO v_offer;

  IF p_new_status IN ('cancelled', 'suspended') THEN
    UPDATE public.partner_responses pr
    SET status = 'withdrawn'::public.partner_response_status, updated_at = pg_catalog.now()
    FROM public.inquiry_matches m
    JOIN public.inquiries i ON i.id = m.inquiry_id
    WHERE pr.match_id = m.id
      AND i.made_in_serbia_offer_id = p_offer_id
      AND i.status NOT IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status, 'completed'::public.inquiry_status, 'canceled'::public.inquiry_status)
      AND pr.status = 'submitted'::public.partner_response_status;

    WITH withdrawn_matches AS (
      UPDATE public.inquiry_matches m
      SET status = 'withdrawn'::public.match_status
      FROM public.inquiries i
      WHERE m.inquiry_id = i.id
        AND i.made_in_serbia_offer_id = p_offer_id
        AND i.status NOT IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status, 'completed'::public.inquiry_status, 'canceled'::public.inquiry_status)
        AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status, 'responded'::public.match_status)
      RETURNING i.id AS inquiry_id
    )
    SELECT COUNT(DISTINCT inquiry_id) INTO v_withdrawn_count FROM withdrawn_matches;

    UPDATE public.inquiries
    SET status = 'canceled'::public.inquiry_status
    WHERE made_in_serbia_offer_id = p_offer_id
      AND status NOT IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status, 'completed'::public.inquiry_status, 'canceled'::public.inquiry_status);

    v_cancel_body := COALESCE(
      NULLIF(pg_catalog.btrim(p_reason), ''),
      'The tasting session at ' || COALESCE(v_offer.venue_name, 'the cellar') || ' has been cancelled by the host. Open Planner for details.'
    );

    FOR v_inq IN
      SELECT id, status, public_reference_code, visitor_external_id
      FROM public.inquiries
      WHERE made_in_serbia_offer_id = p_offer_id
        AND status IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status, 'canceled'::public.inquiry_status)
    LOOP
      IF v_inq.status IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status) THEN
        UPDATE public.inquiries
        SET status = 'canceled'::public.inquiry_status
        WHERE id = v_inq.id;
        v_confirmed_notified_count := v_confirmed_notified_count + 1;
      END IF;

      IF v_inq.visitor_external_id IS NOT NULL AND pg_catalog.btrim(v_inq.visitor_external_id) <> '' THEN
        INSERT INTO public.notification_outbox (
          recipient_type, recipient_id, channel, payload, idempotency_key
        )
        VALUES (
          'visitor',
          v_inq.id,
          'push',
          pg_catalog.jsonb_build_object(
            'action', 'session_cancelled',
            'inquiry_id', v_inq.id,
            'offer_id', p_offer_id,
            'venue_name', v_offer.venue_name,
            'starts_at', v_offer.starts_at,
            'public_reference_code', v_inq.public_reference_code,
            'title', 'Tasting Session Cancelled',
            'body', v_cancel_body
          ),
          'mis_cancel_push_' || p_offer_id::text || '_' || v_inq.id::text
        )
        ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
      END IF;

      INSERT INTO public.notification_outbox (
        recipient_type, recipient_id, channel, payload, idempotency_key
      )
      VALUES (
        'visitor',
        v_inq.id,
        'email',
        pg_catalog.jsonb_build_object(
          'action', 'session_cancelled',
          'inquiry_id', v_inq.id,
          'offer_id', p_offer_id,
          'venue_name', v_offer.venue_name,
          'starts_at', v_offer.starts_at,
          'public_reference_code', v_inq.public_reference_code,
          'title', 'Tasting Session Cancelled',
          'body', v_cancel_body
        ),
        'mis_cancel_email_' || p_offer_id::text || '_' || v_inq.id::text
      )
      ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
    END LOOP;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'offer_id', v_offer.id,
    'status', v_offer.status,
    'withdrawn_pending_count', v_withdrawn_count,
    'confirmed_notified_count', v_confirmed_notified_count
  );
END;
$$;

ALTER FUNCTION public.update_mis_offer_status_secure(UUID, TEXT, TEXT, UUID, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.update_mis_offer_status_secure(UUID, TEXT, TEXT, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_mis_offer_status_secure(UUID, TEXT, TEXT, UUID, UUID) TO service_role;

-- ============================================================================
-- 6. HARDENED create_public_inquiry (18-ARG, ZERO OVERLOADS, ZERO SILENT RS FALLBACK)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_public_inquiry(
    p_recommendation_id UUID,
    p_visitor_notes TEXT,
    p_preferred_language_id UUID,
    p_service_area_id UUID,
    p_requested_start_at TIMESTAMP WITH TIME ZONE,
    p_requested_end_at TIMESTAMP WITH TIME ZONE,
    p_visitor_name VARCHAR,
    p_email VARCHAR DEFAULT NULL,
    p_phone_number VARCHAR DEFAULT NULL,
    p_consent_text_version VARCHAR DEFAULT 'v1.0',
    p_consent_purpose VARCHAR DEFAULT 'concierge_service',
    p_consent_channel VARCHAR DEFAULT 'web_form',
    p_required_capability_ids UUID[] DEFAULT NULL,
    p_visitor_auth_user_id UUID DEFAULT NULL,
    p_client_request_id UUID DEFAULT NULL,
    p_made_in_serbia_offer_id UUID DEFAULT NULL,
    p_party_size INTEGER DEFAULT NULL,
    p_partner_privilege_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_inquiry_id UUID;
    v_public_ref VARCHAR(20);
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_visitor_notes_clean TEXT;
    v_visitor_auth_id UUID;
    v_required_cap_ids UUID[] := ARRAY[]::uuid[];
    v_preferred_cap_ids UUID[] := ARRAY[]::uuid[];
    v_client_valid_cap_ids UUID[] := ARRAY[]::uuid[];
    v_total_catalog_caps INTEGER := 0;
    v_cap_id UUID;
    v_queue_order INTEGER := 1;
    v_partner_record RECORD;
    v_first_partner_id UUID := NULL;
    v_match_id UUID := NULL;
    v_meta JSONB;
    v_result JSONB;
    v_expiry_interval INTERVAL := INTERVAL '30 minutes';
    v_expires_at TIMESTAMP WITH TIME ZONE;
    v_existing_id UUID;
    v_existing_ref VARCHAR(20);
    v_existing_count INTEGER;
    v_has_active_explicit_eligibility BOOLEAN := FALSE;
    v_has_restricted_eligibility BOOLEAN := FALSE;
    v_has_mandatory_capabilities BOOLEAN := FALSE;
    v_rec_source_id TEXT := NULL;
    v_rec_category TEXT := NULL;
    v_rec_country_code VARCHAR(8) := NULL;
    v_rec_service_area_id UUID := NULL;
    v_rec_metadata JSONB := '{}'::jsonb;
    v_geo_exception_type TEXT := NULL;
    v_is_controlled_exception BOOLEAN := FALSE;
    v_required_itinerary_sa_codes TEXT[] := ARRAY[]::TEXT[];
    v_required_itinerary_sa_ids UUID[] := ARRAY[]::UUID[];
    v_rec_sa_exists BOOLEAN := FALSE;
    v_rec_sa_active BOOLEAN := FALSE;
    v_rec_sa_country_code VARCHAR(8) := NULL;
    v_input_sa_exists BOOLEAN := FALSE;
    v_input_sa_active BOOLEAN := FALSE;
    v_input_sa_country_code VARCHAR(8) := NULL;
    v_effective_service_area_id UUID := NULL;
    v_effective_country_code VARCHAR(8) := NULL;
    v_client_service_area_overridden BOOLEAN := FALSE;
    v_missing_authoritative_service_area BOOLEAN := FALSE;
    v_is_multi_region_or_transfer BOOLEAN := FALSE;
    v_exclusive_partner_id UUID := NULL;
    v_is_proprietary BOOLEAN := FALSE;
    v_requested_lang_code TEXT := NULL;
    v_requested_lang_name TEXT := NULL;
    v_is_legacy_en_test BOOLEAN := FALSE;
    v_available_service_languages JSONB := '[]'::jsonb;
    v_routing_reason TEXT := 'no_available_partners';
    v_offer public.made_in_serbia_offers%ROWTYPE;
    v_priv public.partner_privileges%ROWTYPE;
    v_priv_cc TEXT := NULL;
    v_resolved_rec_id UUID := p_recommendation_id;
    v_resolved_start_at TIMESTAMP WITH TIME ZONE := p_requested_start_at;
    v_resolved_end_at TIMESTAMP WITH TIME ZONE := p_requested_end_at;
    v_partner_eligible BOOLEAN := FALSE;
    v_cap_verified BOOLEAN := FALSE;
    v_role_verified BOOLEAN := FALSE;
    v_mis_prod_cc TEXT := NULL;
    v_mis_prod_pub TEXT := NULL;
    v_mis_producer_pub TEXT := NULL;
    v_timeout_setting TEXT;
    v_mis_timeout INTERVAL := INTERVAL '12 hours';
BEGIN
    -- 1. Atomic double-tap idempotency via client_request_id
    IF p_client_request_id IS NOT NULL THEN
        SELECT id, public_reference_code INTO v_existing_id, v_existing_ref
        FROM public.inquiries
        WHERE client_request_id = p_client_request_id;

        IF v_existing_id IS NOT NULL THEN
            SELECT count(*) INTO v_existing_count
            FROM public.inquiry_candidates
            WHERE inquiry_id = v_existing_id;

            RETURN pg_catalog.jsonb_build_object(
                'inquiry_id', v_existing_id,
                'public_reference_code', v_existing_ref,
                'is_duplicate', true,
                'candidates_count', v_existing_count
            );
        END IF;
    END IF;

    IF p_made_in_serbia_offer_id IS NOT NULL AND p_partner_privilege_id IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot combine made_in_serbia_offer_id and partner_privilege_id in one inquiry.' USING ERRCODE = '22000';
    END IF;

    v_visitor_notes_clean := pg_catalog.btrim(COALESCE(p_visitor_notes, ''));
    IF v_visitor_notes_clean = '' THEN
        RAISE EXCEPTION 'Visitor notes cannot be empty.' USING ERRCODE = '22000';
    END IF;

    IF NULLIF(pg_catalog.btrim(COALESCE(p_email, '')), '') IS NULL
       AND NULLIF(pg_catalog.btrim(COALESCE(p_phone_number, '')), '') IS NULL THEN
        RAISE EXCEPTION 'Either email or phone number must be provided.' USING ERRCODE = '22000';
    END IF;

    SELECT LOWER(code), name
    INTO v_requested_lang_code, v_requested_lang_name
    FROM public.languages
    WHERE id = p_preferred_language_id;

    IF v_requested_lang_code IS NULL THEN
        RAISE EXCEPTION 'Requested service language is invalid or unsupported.' USING ERRCODE = '22000';
    END IF;

    v_is_legacy_en_test := (v_requested_lang_code = 'en-test');

    v_visitor_auth_id := COALESCE(p_visitor_auth_user_id, auth.uid());
    v_public_ref := public.generate_reference_code();
    v_raw_token := 'idm_rc_' || pg_catalog.replace(gen_random_uuid()::text, '-', '');
    v_token_hash := pg_catalog.encode(pg_catalog.sha256(v_raw_token::bytea), 'hex');

    -- ========================================================================
    -- BRANCH A1: PARTNER PRIVATE PRIVILEGE (DIRECT SINGLE-PARTNER)
    -- ========================================================================
    IF p_partner_privilege_id IS NOT NULL THEN
        SELECT * INTO v_priv
        FROM public.partner_privileges
        WHERE id = p_partner_privilege_id
        FOR SHARE;

        IF v_priv.id IS NULL THEN
            RAISE EXCEPTION 'Selected private opening was not found.' USING ERRCODE = '22000';
        END IF;

        IF v_priv.status <> 'active' THEN
            RAISE EXCEPTION 'This private opening is no longer active.' USING ERRCODE = '22000';
        END IF;

        IF v_priv.expires_at <= pg_catalog.now() THEN
            RAISE EXCEPTION 'This private opening has expired.' USING ERRCODE = '22000';
        END IF;

        IF v_priv.spots_remaining <= 0 THEN
            RAISE EXCEPTION 'All spots for this private opening have already been claimed.' USING ERRCODE = '22000';
        END IF;

        v_priv_cc := UPPER(pg_catalog.btrim(COALESCE(v_priv.country_code, '')));
        IF v_priv_cc = '' OR NOT idemo_internal.is_country_publicly_live(v_priv_cc) THEN
            RAISE EXCEPTION 'This destination country is not currently live.' USING ERRCODE = '22000';
        END IF;

        IF p_service_area_id IS NOT NULL THEN
            SELECT
                TRUE,
                (
                    COALESCE((pg_catalog.to_jsonb(sa)->>'is_active')::boolean, TRUE) = TRUE
                    AND LOWER(COALESCE(pg_catalog.to_jsonb(sa)->>'status', 'active')) NOT IN ('inactive', 'archived', 'disabled')
                ),
                UPPER(pg_catalog.btrim(COALESCE(sa.country_code, '')))
            INTO v_input_sa_exists, v_input_sa_active, v_input_sa_country_code
            FROM public.service_areas sa
            WHERE sa.id = p_service_area_id;

            IF NOT COALESCE(v_input_sa_exists, FALSE) OR NOT COALESCE(v_input_sa_active, FALSE) THEN
                RAISE EXCEPTION 'Selected destination service area is inactive or invalid.' USING ERRCODE = '22000';
            END IF;

            IF COALESCE(v_input_sa_country_code, '') <> v_priv_cc THEN
                RAISE EXCEPTION 'Selected service area does not match this private opening country.' USING ERRCODE = '22000';
            END IF;
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.partners p
            WHERE p.id = v_priv.partner_id
              AND p.is_onboarding_template IS FALSE
              AND p.status = 'active'::public.partner_status
              AND COALESCE(p.must_change_pin, FALSE) IS FALSE
              AND idemo_internal.is_partner_studio_verified(p.studio_verification_status)
              AND COALESCE(p.can_publish_privileges, FALSE) IS TRUE
              AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = v_priv_cc
        ) INTO v_partner_eligible;

        IF NOT COALESCE(v_partner_eligible, FALSE) THEN
            RAISE EXCEPTION 'This partner is not currently eligible for private openings.' USING ERRCODE = '22000';
        END IF;

        v_expires_at := LEAST(pg_catalog.now() + INTERVAL '4 hours', v_priv.expires_at);
        v_resolved_rec_id := COALESCE(p_recommendation_id, v_priv.recommendation_id);

        BEGIN
            INSERT INTO public.inquiries (
                recommendation_id, visitor_auth_user_id, status, visitor_notes,
                preferred_language_id, service_area_id, requested_start_at, requested_end_at,
                public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
                inquiry_domain, partner_privilege_id, party_size, country_code
            ) VALUES (
                v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
                p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
                v_public_ref, v_token_hash, pg_catalog.now() + INTERVAL '30 days', p_client_request_id,
                'partner_privilege', v_priv.id, p_party_size, v_priv_cc
            )
            RETURNING id INTO v_inquiry_id;
        EXCEPTION WHEN unique_violation THEN
            IF p_client_request_id IS NOT NULL THEN
                SELECT id, public_reference_code INTO v_existing_id, v_existing_ref
                FROM public.inquiries
                WHERE client_request_id = p_client_request_id;

                SELECT count(*) INTO v_existing_count
                FROM public.inquiry_candidates
                WHERE inquiry_id = v_existing_id;

                RETURN pg_catalog.jsonb_build_object(
                    'inquiry_id', v_existing_id,
                    'public_reference_code', v_existing_ref,
                    'is_duplicate', true,
                    'candidates_count', v_existing_count
                );
            ELSE
                RAISE;
            END IF;
        END;

        INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
        VALUES (v_inquiry_id, pg_catalog.btrim(p_visitor_name), NULLIF(pg_catalog.btrim(COALESCE(p_email, '')), ''), NULLIF(pg_catalog.btrim(COALESCE(p_phone_number, '')), ''));

        INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
        VALUES (v_inquiry_id, pg_catalog.btrim(p_consent_text_version), pg_catalog.btrim(p_consent_purpose), pg_catalog.btrim(p_consent_channel));

        INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
        VALUES (v_inquiry_id, v_priv.partner_id, 1, 'offered'::public.candidate_status);

        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_priv.partner_id, 'offered'::public.match_status, pg_catalog.now(), v_expires_at)
        RETURNING id INTO v_match_id;

        UPDATE public.inquiries
        SET status = 'matching'::public.inquiry_status
        WHERE id = v_inquiry_id;

        v_meta := pg_catalog.jsonb_build_object(
            'public_reference_code', v_public_ref,
            'inquiry_domain', 'partner_privilege',
            'partner_privilege_id', v_priv.id,
            'country_code', v_priv_cc,
            'party_size', p_party_size,
            'requested_language_code', v_requested_lang_code,
            'candidates_count', 1,
            'has_active_offer', true,
            'matched_partner_id', v_priv.partner_id,
            'client_request_id', p_client_request_id
        );

        INSERT INTO public.audit_logs (
            actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
        ) VALUES (
            v_visitor_auth_id,
            CASE WHEN v_visitor_auth_id IS NOT NULL THEN 'visitor_authenticated' ELSE 'visitor_anonymous' END,
            'inquiry_created', 'inquiries', v_inquiry_id, 'success', v_meta
        );

        RETURN pg_catalog.jsonb_build_object(
            'inquiry_id', v_inquiry_id,
            'public_reference_code', v_public_ref,
            'raw_recovery_token', v_raw_token,
            'candidates_count', 1,
            'first_partner_id', v_priv.partner_id,
            'first_match_id', v_match_id,
            'expires_at', v_expires_at,
            'inquiry_domain', 'partner_privilege',
            'partner_privilege_id', v_priv.id,
            'country_code', v_priv_cc
        );
    END IF;

    -- ========================================================================
    -- BRANCH A2: MADE IN SERBIA SCHEDULED TASTING (DIRECT SINGLE-HOST)
    -- ========================================================================
    IF p_made_in_serbia_offer_id IS NOT NULL THEN
        SELECT * INTO v_offer
        FROM public.made_in_serbia_offers
        WHERE id = p_made_in_serbia_offer_id
        FOR SHARE;

        IF v_offer.id IS NULL THEN
            RAISE EXCEPTION 'Selected tasting session was not found.' USING ERRCODE = '22000';
        END IF;

        IF v_offer.status <> 'published' THEN
            RAISE EXCEPTION 'This tasting session is no longer open for requests.' USING ERRCODE = '22000';
        END IF;

        IF v_offer.request_deadline <= (pg_catalog.now() + INTERVAL '30 minutes') THEN
            RAISE EXCEPTION 'The request deadline for this tasting session has passed.' USING ERRCODE = '22000';
        END IF;

        IF p_party_size IS NULL OR p_party_size < v_offer.min_guests OR p_party_size > v_offer.max_guests THEN
            RAISE EXCEPTION 'Party size must be between % and % guests for this session.', v_offer.min_guests, v_offer.max_guests USING ERRCODE = '22000';
        END IF;

        SELECT
            UPPER(pg_catalog.btrim(COALESCE(prod.country_code, ''))),
            prod.publication_status,
            pr.publication_status,
            COALESCE(p_recommendation_id, prod.primary_recommendation_id)
        INTO
            v_mis_prod_cc,
            v_mis_prod_pub,
            v_mis_producer_pub,
            v_resolved_rec_id
        FROM public.made_in_serbia_products prod
        JOIN public.made_in_serbia_producers pr ON pr.id = prod.producer_id
        WHERE prod.id = v_offer.product_id;

        IF COALESCE(v_mis_prod_cc, '') <> 'RS'
           OR COALESCE(v_mis_prod_pub, '') <> 'published'
           OR COALESCE(v_mis_producer_pub, '') <> 'published' THEN
            RAISE EXCEPTION 'This tasting product is not currently published for Serbia.' USING ERRCODE = '22000';
        END IF;

        IF NOT idemo_internal.is_country_publicly_live('RS') THEN
            RAISE EXCEPTION 'Destination country RS is not currently live.' USING ERRCODE = '22000';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.partners p
            WHERE p.id = v_offer.partner_id
              AND p.is_onboarding_template IS FALSE
              AND p.status = 'active'::public.partner_status
              AND COALESCE(p.must_change_pin, FALSE) IS FALSE
              AND idemo_internal.is_partner_studio_verified(p.studio_verification_status)
              AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = 'RS'
        ) INTO v_partner_eligible;

        SELECT EXISTS (
            SELECT 1
            FROM public.partner_made_in_serbia_capabilities cap
            WHERE cap.partner_id = v_offer.partner_id
              AND cap.role = 'tasting_host'
              AND cap.is_enabled IS TRUE
              AND cap.verification_status = 'verified'
        ) INTO v_cap_verified;

        SELECT EXISTS (
            SELECT 1
            FROM public.partner_made_in_serbia_product_roles rl
            WHERE rl.id = v_offer.product_role_id
              AND rl.partner_id = v_offer.partner_id
              AND rl.product_id = v_offer.product_id
              AND rl.role = 'tasting_host'
              AND rl.verification_status = 'verified'
        ) INTO v_role_verified;

        IF NOT (COALESCE(v_partner_eligible, FALSE) AND COALESCE(v_cap_verified, FALSE) AND COALESCE(v_role_verified, FALSE)) THEN
            RAISE EXCEPTION 'This tasting host is currently ineligible or awaiting Studio verification.' USING ERRCODE = '22000';
        END IF;

        SELECT value INTO v_timeout_setting
        FROM public.system_settings
        WHERE key = 'made_in_serbia_partner_response_timeout'
        LIMIT 1;

        IF v_timeout_setting IS NOT NULL AND pg_catalog.btrim(v_timeout_setting) <> '' THEN
            BEGIN
                v_mis_timeout := v_timeout_setting::INTERVAL;
            EXCEPTION WHEN OTHERS THEN
                v_mis_timeout := INTERVAL '12 hours';
            END;
        END IF;

        v_expires_at := LEAST(pg_catalog.now() + v_mis_timeout, v_offer.request_deadline);
        v_resolved_start_at := v_offer.starts_at;
        v_resolved_end_at := v_offer.ends_at;
        v_effective_country_code := 'RS';

        BEGIN
            INSERT INTO public.inquiries (
                recommendation_id, visitor_auth_user_id, status, visitor_notes,
                preferred_language_id, service_area_id, requested_start_at, requested_end_at,
                public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
                inquiry_domain, made_in_serbia_offer_id, party_size, country_code
            ) VALUES (
                v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
                p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
                v_public_ref, v_token_hash, pg_catalog.now() + INTERVAL '30 days', p_client_request_id,
                'made_in_serbia', v_offer.id, p_party_size, v_effective_country_code
            )
            RETURNING id INTO v_inquiry_id;
        EXCEPTION WHEN unique_violation THEN
            IF p_client_request_id IS NOT NULL THEN
                SELECT id, public_reference_code INTO v_existing_id, v_existing_ref
                FROM public.inquiries
                WHERE client_request_id = p_client_request_id;

                SELECT count(*) INTO v_existing_count
                FROM public.inquiry_candidates
                WHERE inquiry_id = v_existing_id;

                RETURN pg_catalog.jsonb_build_object(
                    'inquiry_id', v_existing_id,
                    'public_reference_code', v_existing_ref,
                    'is_duplicate', true,
                    'candidates_count', v_existing_count
                );
            ELSE
                RAISE;
            END IF;
        END;

        INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
        VALUES (v_inquiry_id, pg_catalog.btrim(p_visitor_name), NULLIF(pg_catalog.btrim(COALESCE(p_email, '')), ''), NULLIF(pg_catalog.btrim(COALESCE(p_phone_number, '')), ''));

        INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
        VALUES (v_inquiry_id, pg_catalog.btrim(p_consent_text_version), pg_catalog.btrim(p_consent_purpose), pg_catalog.btrim(p_consent_channel));

        INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
        VALUES (v_inquiry_id, v_offer.partner_id, 1, 'offered'::public.candidate_status);

        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_offer.partner_id, 'offered'::public.match_status, pg_catalog.now(), v_expires_at)
        RETURNING id INTO v_match_id;

        UPDATE public.inquiries
        SET status = 'matching'::public.inquiry_status
        WHERE id = v_inquiry_id;

        v_meta := pg_catalog.jsonb_build_object(
            'public_reference_code', v_public_ref,
            'inquiry_domain', 'made_in_serbia',
            'made_in_serbia_offer_id', v_offer.id,
            'country_code', v_effective_country_code,
            'party_size', p_party_size,
            'requested_language_code', v_requested_lang_code,
            'candidates_count', 1,
            'has_active_offer', true,
            'matched_partner_id', v_offer.partner_id,
            'client_request_id', p_client_request_id
        );

        INSERT INTO public.audit_logs (
            actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
        ) VALUES (
            v_visitor_auth_id,
            CASE WHEN v_visitor_auth_id IS NOT NULL THEN 'visitor_authenticated' ELSE 'visitor_anonymous' END,
            'inquiry_created', 'inquiries', v_inquiry_id, 'success', v_meta
        );

        RETURN pg_catalog.jsonb_build_object(
            'inquiry_id', v_inquiry_id,
            'public_reference_code', v_public_ref,
            'raw_recovery_token', v_raw_token,
            'candidates_count', 1,
            'first_partner_id', v_offer.partner_id,
            'first_match_id', v_match_id,
            'expires_at', v_expires_at,
            'inquiry_domain', 'made_in_serbia',
            'made_in_serbia_offer_id', v_offer.id,
            'country_code', v_effective_country_code
        );
    END IF;

    -- ========================================================================
    -- BRANCH B: TOURS (STAGE 1A GEO+SPECIALIST + STAGE 1B LANGUAGE + P2.2B COMMERCIAL GATES)
    -- ========================================================================
    IF p_recommendation_id IS NULL THEN
        RAISE EXCEPTION 'recommendation_id is required for tour inquiries.' USING ERRCODE = '22000';
    END IF;

    SELECT
        source_id,
        category,
        exclusive_partner_id,
        COALESCE(is_partner_proprietary, FALSE),
        NULLIF(UPPER(pg_catalog.btrim(COALESCE(country_code, ''))), ''),
        service_area_id,
        COALESCE(metadata, '{}'::jsonb)
    INTO
        v_rec_source_id,
        v_rec_category,
        v_exclusive_partner_id,
        v_is_proprietary,
        v_rec_country_code,
        v_rec_service_area_id,
        v_rec_metadata
    FROM public.recommendations
    WHERE id = p_recommendation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected recommendation was not found.' USING ERRCODE = '22000';
    END IF;

    v_geo_exception_type := NULLIF(
        LOWER(pg_catalog.btrim(COALESCE(v_rec_metadata->'geographical_routing_exception'->>'type', ''))),
        ''
    );
    v_is_controlled_exception := (
        v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey', 'cross_border')
    );

    -- Inspect client-supplied service_area_id first (for strict cross-country conflict rejection)
    IF p_service_area_id IS NOT NULL THEN
        SELECT
            TRUE,
            (
                COALESCE((pg_catalog.to_jsonb(sa)->>'is_active')::boolean, TRUE) = TRUE
                AND LOWER(COALESCE(pg_catalog.to_jsonb(sa)->>'status', 'active')) NOT IN ('inactive', 'archived', 'disabled')
            ),
            NULLIF(UPPER(pg_catalog.btrim(COALESCE(sa.country_code, ''))), '')
        INTO
            v_input_sa_exists,
            v_input_sa_active,
            v_input_sa_country_code
        FROM public.service_areas sa
        WHERE sa.id = p_service_area_id;
    END IF;

    -- Resolve authoritative country_code and service_area_id (ZERO silent RS fallback!)
    IF v_rec_service_area_id IS NOT NULL THEN
        SELECT
            TRUE,
            (
                COALESCE((pg_catalog.to_jsonb(sa)->>'is_active')::boolean, TRUE) = TRUE
                AND LOWER(COALESCE(pg_catalog.to_jsonb(sa)->>'status', 'active')) NOT IN ('inactive', 'archived', 'disabled')
            ),
            NULLIF(UPPER(pg_catalog.btrim(COALESCE(sa.country_code, ''))), '')
        INTO
            v_rec_sa_exists,
            v_rec_sa_active,
            v_rec_sa_country_code
        FROM public.service_areas sa
        WHERE sa.id = v_rec_service_area_id;

        IF NOT COALESCE(v_rec_sa_exists, FALSE) OR NOT COALESCE(v_rec_sa_active, FALSE) THEN
            RAISE EXCEPTION 'Authoritative service area for this recommendation is inactive or invalid.' USING ERRCODE = '22000';
        END IF;

        IF v_rec_country_code IS NOT NULL
           AND v_rec_sa_country_code IS NOT NULL
           AND v_rec_sa_country_code <> v_rec_country_code THEN
            RAISE EXCEPTION 'Authoritative service area country (%) does not match recommendation country (%).', v_rec_sa_country_code, v_rec_country_code USING ERRCODE = '22000';
        END IF;

        v_effective_country_code := COALESCE(v_rec_country_code, v_rec_sa_country_code);
        IF v_effective_country_code IS NULL THEN
            RAISE EXCEPTION 'Recommendation is missing an authoritative service area or country mapping.' USING ERRCODE = '22000';
        END IF;

        IF p_service_area_id IS NOT NULL
           AND v_input_sa_country_code IS NOT NULL
           AND v_input_sa_country_code <> v_effective_country_code THEN
            RAISE EXCEPTION 'Selected service area conflicts with destination country (%).', v_effective_country_code USING ERRCODE = '22000';
        END IF;

        v_effective_service_area_id := v_rec_service_area_id;
        v_client_service_area_overridden := (p_service_area_id IS DISTINCT FROM v_rec_service_area_id);
    ELSIF v_geo_exception_type = 'multi_region_alternative' THEN
        v_effective_country_code := v_rec_country_code;
        IF v_effective_country_code IS NULL THEN
            RAISE EXCEPTION 'Recommendation is missing an authoritative service area or country mapping.' USING ERRCODE = '22000';
        END IF;
        IF p_service_area_id IS NOT NULL THEN
            IF NOT COALESCE(v_input_sa_exists, FALSE) OR NOT COALESCE(v_input_sa_active, FALSE) THEN
                RAISE EXCEPTION 'Selected destination service area is inactive or invalid.' USING ERRCODE = '22000';
            END IF;
            IF COALESCE(v_input_sa_country_code, '') <> v_effective_country_code THEN
                RAISE EXCEPTION 'Selected service area conflicts with destination country (%).', v_effective_country_code USING ERRCODE = '22000';
            END IF;
            v_effective_service_area_id := p_service_area_id;
        ELSE
            v_effective_service_area_id := NULL;
        END IF;
    ELSIF v_geo_exception_type IN ('multi_region_journey', 'cross_border') THEN
        v_effective_country_code := v_rec_country_code;
        IF v_effective_country_code IS NULL THEN
            RAISE EXCEPTION 'Recommendation is missing an authoritative service area or country mapping.' USING ERRCODE = '22000';
        END IF;
        v_effective_service_area_id := NULL;
        v_client_service_area_overridden := (p_service_area_id IS NOT NULL);
    ELSE
        v_missing_authoritative_service_area := TRUE;
        v_effective_country_code := COALESCE(v_rec_country_code, v_input_sa_country_code);

        IF p_service_area_id IS NULL
           OR NOT COALESCE(v_input_sa_exists, FALSE)
           OR NOT COALESCE(v_input_sa_active, FALSE)
           OR v_effective_country_code IS NULL THEN
            RAISE EXCEPTION 'Recommendation is missing an authoritative service area mapping.' USING ERRCODE = '22000';
        END IF;

        IF v_rec_country_code IS NOT NULL
           AND COALESCE(v_input_sa_country_code, '') <> v_rec_country_code THEN
            RAISE EXCEPTION 'Selected service area conflicts with destination country (%).', v_rec_country_code USING ERRCODE = '22000';
        END IF;

        v_effective_service_area_id := p_service_area_id;
    END IF;

    -- LIVE country check MUST run BEFORE ANY INSERT (zero partial writes for STUDIO_DRAFT / SUSPENDED / PLANNED / ZZ)
    IF NOT idemo_internal.is_country_publicly_live(v_effective_country_code) THEN
        RAISE EXCEPTION 'Destination country (%) is not currently live.', v_effective_country_code USING ERRCODE = '22000';
    END IF;

    SELECT COALESCE(pg_catalog.array_agg(DISTINCT code_val), ARRAY[]::TEXT[])
    INTO v_required_itinerary_sa_codes
    FROM (
        SELECT pg_catalog.jsonb_array_elements_text(v_rec_metadata->'itinerary_required_service_area_codes') AS code_val
        WHERE pg_catalog.jsonb_typeof(v_rec_metadata->'itinerary_required_service_area_codes') = 'array'
        UNION ALL
        SELECT pg_catalog.jsonb_array_elements_text(v_rec_metadata->'geographical_routing_exception'->'required_service_area_codes') AS code_val
        WHERE pg_catalog.jsonb_typeof(v_rec_metadata->'geographical_routing_exception'->'required_service_area_codes') = 'array'
    ) req_codes
    WHERE pg_catalog.btrim(COALESCE(code_val, '')) <> '';

    IF COALESCE(pg_catalog.array_length(v_required_itinerary_sa_codes, 1), 0) > 0 THEN
        SELECT COALESCE(pg_catalog.array_agg(DISTINCT sa.id), ARRAY[]::UUID[])
        INTO v_required_itinerary_sa_ids
        FROM public.service_areas sa
        WHERE sa.code = ANY(v_required_itinerary_sa_codes)
          AND UPPER(pg_catalog.btrim(COALESCE(sa.country_code, ''))) = v_effective_country_code;
    END IF;

    v_is_multi_region_or_transfer := (
        v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey')
        OR UPPER(COALESCE(v_rec_source_id, '')) LIKE 'PKG-%'
        OR LOWER(COALESCE(v_rec_category, '')) ~ '(transfer|multi[- ]?day|package|circuit|cross[- ]?region)'
    );

    -- B3. Mandatory & preferred capabilities
    SELECT COALESCE(pg_catalog.array_agg(DISTINCT rc.capability_id), ARRAY[]::uuid[])
    INTO v_required_cap_ids
    FROM public.recommendation_capabilities rc
    WHERE rc.recommendation_id = p_recommendation_id
      AND rc.requirement_level = 'required'::public.requirement_level;

    SELECT COALESCE(pg_catalog.array_agg(DISTINCT rc.capability_id), ARRAY[]::uuid[])
    INTO v_preferred_cap_ids
    FROM public.recommendation_capabilities rc
    WHERE rc.recommendation_id = p_recommendation_id
      AND rc.requirement_level = 'preferred'::public.requirement_level;

    IF p_required_capability_ids IS NOT NULL AND pg_catalog.array_length(p_required_capability_ids, 1) > 0 THEN
        SELECT COUNT(*)::int INTO v_total_catalog_caps FROM public.capabilities;

        SELECT COALESCE(pg_catalog.array_agg(DISTINCT c.id), ARRAY[]::uuid[])
        INTO v_client_valid_cap_ids
        FROM public.capabilities c
        WHERE c.id = ANY(p_required_capability_ids);

        IF pg_catalog.array_length(v_client_valid_cap_ids, 1) IS NOT NULL
           AND NOT (v_total_catalog_caps > 0 AND pg_catalog.array_length(v_client_valid_cap_ids, 1) >= v_total_catalog_caps) THEN
            SELECT COALESCE(pg_catalog.array_agg(DISTINCT cap_id), ARRAY[]::uuid[])
            INTO v_preferred_cap_ids
            FROM unnest(v_preferred_cap_ids || v_client_valid_cap_ids) AS cap_id
            WHERE NOT (cap_id = ANY(v_required_cap_ids));
        END IF;
    END IF;

    v_has_mandatory_capabilities := (COALESCE(pg_catalog.array_length(v_required_cap_ids, 1), 0) > 0);

    -- B4. Explicit eligibility check (enforces full partner commercial eligibility + country match)
    SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility rpe_check
        JOIN public.partners p_check ON p_check.id::text = rpe_check.partner_id
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state = 'active'::public.routing_pool_state
          AND p_check.is_onboarding_template IS FALSE
          AND p_check.status = 'active'::public.partner_status
          AND p_check.is_open_for_inquiries = TRUE
          AND COALESCE(p_check.must_change_pin, FALSE) IS FALSE
          AND idemo_internal.is_partner_studio_verified(p_check.studio_verification_status)
          AND COALESCE(p_check.concierge_routing_eligible, FALSE) IS TRUE
          AND UPPER(pg_catalog.btrim(COALESCE(p_check.country_code, ''))) = v_effective_country_code
    ) INTO v_has_active_explicit_eligibility;

    SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility rpe_check
        JOIN public.partners p_check ON p_check.id::text = rpe_check.partner_id
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state IN ('active'::public.routing_pool_state, 'suspended'::public.routing_pool_state)
          AND p_check.is_onboarding_template IS FALSE
          AND p_check.status = 'active'::public.partner_status
          AND p_check.is_open_for_inquiries = TRUE
          AND COALESCE(p_check.must_change_pin, FALSE) IS FALSE
          AND idemo_internal.is_partner_studio_verified(p_check.studio_verification_status)
          AND COALESCE(p_check.concierge_routing_eligible, FALSE) IS TRUE
          AND UPPER(pg_catalog.btrim(COALESCE(p_check.country_code, ''))) = v_effective_country_code
    ) INTO v_has_restricted_eligibility;

    -- B5. Insert inquiry, private contacts, consent, capabilities
    BEGIN
        INSERT INTO public.inquiries (
            recommendation_id, visitor_auth_user_id, status, visitor_notes,
            preferred_language_id, service_area_id, requested_start_at, requested_end_at,
            public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
            inquiry_domain, country_code
        ) VALUES (
            p_recommendation_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
            p_preferred_language_id, v_effective_service_area_id, p_requested_start_at, p_requested_end_at,
            v_public_ref, v_token_hash, pg_catalog.now() + INTERVAL '30 days', p_client_request_id,
            'tour', v_effective_country_code
        )
        RETURNING id INTO v_inquiry_id;
    EXCEPTION WHEN unique_violation THEN
        IF p_client_request_id IS NOT NULL THEN
            SELECT id, public_reference_code INTO v_existing_id, v_existing_ref
            FROM public.inquiries
            WHERE client_request_id = p_client_request_id;

            SELECT count(*) INTO v_existing_count
            FROM public.inquiry_candidates
            WHERE inquiry_id = v_existing_id;

            RETURN pg_catalog.jsonb_build_object(
                'inquiry_id', v_existing_id,
                'public_reference_code', v_existing_ref,
                'is_duplicate', true,
                'candidates_count', v_existing_count
            );
        ELSE
            RAISE;
        END IF;
    END;

    INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
    VALUES (v_inquiry_id, pg_catalog.btrim(p_visitor_name), NULLIF(pg_catalog.btrim(COALESCE(p_email, '')), ''), NULLIF(pg_catalog.btrim(COALESCE(p_phone_number, '')), ''));

    INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
    VALUES (v_inquiry_id, pg_catalog.btrim(p_consent_text_version), pg_catalog.btrim(p_consent_purpose), pg_catalog.btrim(p_consent_channel));

    IF COALESCE(pg_catalog.array_length(v_required_cap_ids, 1), 0) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_required_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'required'::public.requirement_level)
            ON CONFLICT (inquiry_id, capability_id) DO NOTHING;
        END LOOP;
    END IF;

    IF COALESCE(pg_catalog.array_length(v_preferred_cap_ids, 1), 0) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_preferred_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'preferred'::public.requirement_level)
            ON CONFLICT (inquiry_id, capability_id) DO NOTHING;
        END LOOP;
    END IF;

    -- B6. Deterministic Partner Selection (strict P2.2B commercial & country gates)
    IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.id = v_exclusive_partner_id
              AND p.is_onboarding_template IS FALSE
              AND p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = TRUE
              AND (p.paused_until IS NULL OR p.paused_until <= pg_catalog.now())
              AND COALESCE(p.must_change_pin, FALSE) IS FALSE
              AND idemo_internal.is_partner_studio_verified(p.studio_verification_status)
              AND COALESCE(p.concierge_routing_eligible, FALSE) IS TRUE
              AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = v_effective_country_code
              AND (
                  v_is_legacy_en_test
                  OR EXISTS (
                      SELECT 1 FROM public.partner_languages pl
                      WHERE pl.partner_id = p.id
                        AND pl.language_id = p_preferred_language_id
                        AND pl.status = 'approved'::public.moderation_status
                  )
              )
              AND (
                  NOT v_has_mandatory_capabilities OR
                  NOT EXISTS (
                      SELECT 1 FROM unnest(v_required_cap_ids) req_cap_id
                      WHERE req_cap_id NOT IN (
                          SELECT pc.capability_id FROM public.partner_capabilities pc
                          WHERE pc.partner_id = p.id
                            AND pc.status = 'approved'::public.moderation_status
                      )
                  )
              )
            LIMIT 1
        LOOP
            INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
            VALUES (v_inquiry_id, v_partner_record.id, v_queue_order, 'queued'::public.candidate_status);

            v_first_partner_id := v_partner_record.id;
            v_queue_order := v_queue_order + 1;
        END LOOP;
    ELSIF v_geo_exception_type = 'cross_border'
          AND NOT v_has_active_explicit_eligibility THEN
        NULL;
    ELSIF v_missing_authoritative_service_area = TRUE
          AND NOT v_has_active_explicit_eligibility
          AND NOT v_is_multi_region_or_transfer THEN
        NULL;
    ELSE
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.is_onboarding_template IS FALSE
              AND p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = TRUE
              AND (p.paused_until IS NULL OR p.paused_until <= pg_catalog.now())
              AND COALESCE(p.must_change_pin, FALSE) IS FALSE
              AND idemo_internal.is_partner_studio_verified(p.studio_verification_status)
              AND COALESCE(p.concierge_routing_eligible, FALSE) IS TRUE
              AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = v_effective_country_code
              AND (
                  (v_geo_exception_type = 'cross_border' AND v_has_active_explicit_eligibility = TRUE)
                  OR EXISTS (
                      SELECT 1 FROM public.partner_profile_content ppc
                      WHERE ppc.partner_id = p.id
                        AND ppc.review_status = 'approved'
                        AND ppc.service_coverage_scope = 'nationwide'
                  )
                  OR (
                      COALESCE(pg_catalog.array_length(v_required_itinerary_sa_ids, 1), 0) > 0
                      AND NOT EXISTS (
                          SELECT 1 FROM unnest(v_required_itinerary_sa_ids) req_sa_id
                          WHERE req_sa_id NOT IN (
                              SELECT psa.service_area_id FROM public.partner_service_areas psa
                              WHERE psa.partner_id = p.id
                                AND psa.status = 'approved'::public.moderation_status
                          )
                      )
                  )
                  OR (
                      COALESCE(pg_catalog.array_length(v_required_itinerary_sa_ids, 1), 0) = 0
                      AND v_effective_service_area_id IS NOT NULL
                      AND EXISTS (
                          SELECT 1 FROM public.partner_service_areas psa
                          WHERE psa.partner_id = p.id
                            AND psa.service_area_id = v_effective_service_area_id
                            AND psa.status = 'approved'::public.moderation_status
                      )
                  )
              )
              AND EXISTS (
                  SELECT 1 FROM public.partner_languages pl
                  WHERE pl.partner_id = p.id
                    AND pl.language_id = p_preferred_language_id
                    AND pl.status = 'approved'::public.moderation_status
              )
              AND (
                  NOT v_has_mandatory_capabilities OR
                  NOT EXISTS (
                      SELECT 1 FROM unnest(v_required_cap_ids) req_cap_id
                      WHERE req_cap_id NOT IN (
                          SELECT pc.capability_id FROM public.partner_capabilities pc
                          WHERE pc.partner_id = p.id
                            AND pc.status = 'approved'::public.moderation_status
                      )
                  )
              )
              AND (
                  (v_has_restricted_eligibility = TRUE AND EXISTS (
                      SELECT 1 FROM public.recommendation_partner_eligibility rpe
                      WHERE rpe.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
                        AND rpe.partner_id = p.id::text
                        AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
                        AND rpe.routing_state = 'active'::public.routing_pool_state
                  ))
                  OR
                  (v_has_restricted_eligibility = FALSE AND v_geo_exception_type IS DISTINCT FROM 'cross_border')
              )
            ORDER BY
                COALESCE(
                    (SELECT MIN(rpe.priority_rank)
                     FROM public.recommendation_partner_eligibility rpe
                     WHERE rpe.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
                       AND rpe.partner_id = p.id::text
                       AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
                       AND rpe.routing_state = 'active'::public.routing_pool_state
                       AND rpe.priority_rank IS NOT NULL),
                    100
                ) ASC,
                CASE
                    WHEN COALESCE(pg_catalog.array_length(v_preferred_cap_ids, 1), 0) = 0 THEN 0
                    ELSE (
                        SELECT COUNT(*)::int
                        FROM public.partner_capabilities pc
                        WHERE pc.partner_id = p.id
                          AND pc.status = 'approved'::public.moderation_status
                          AND pc.capability_id = ANY(v_preferred_cap_ids)
                    )
                END DESC,
                COALESCE(
                    (SELECT max(im.offered_at) FROM public.inquiry_matches im WHERE im.partner_id = p.id),
                    '1970-01-01 00:00:00+00'::timestamptz
                ) ASC,
                p.id ASC
        LOOP
            INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
            VALUES (v_inquiry_id, v_partner_record.id, v_queue_order, 'queued'::public.candidate_status);

            IF v_queue_order = 1 THEN
                v_first_partner_id := v_partner_record.id;
            END IF;

            v_queue_order := v_queue_order + 1;
        END LOOP;
    END IF;

    -- B6b. Alternative verified service language discovery (strictly eligible verified partners only!)
    IF v_first_partner_id IS NULL
       AND NOT v_is_legacy_en_test
       AND NOT (COALESCE(v_geo_exception_type, '') = 'cross_border' AND NOT v_has_active_explicit_eligibility)
       AND NOT (v_missing_authoritative_service_area AND NOT v_has_active_explicit_eligibility AND NOT v_is_multi_region_or_transfer) THEN
        IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
            SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', lang_row.id, 'code', lang_row.code, 'name', lang_row.name) ORDER BY lang_row.name), '[]'::jsonb)
            INTO v_available_service_languages
            FROM (
                SELECT DISTINCT l.id, l.code, l.name
                FROM public.partners p
                JOIN public.partner_languages pl ON pl.partner_id = p.id AND pl.status = 'approved'::public.moderation_status
                JOIN public.languages l ON l.id = pl.language_id
                WHERE p.id = v_exclusive_partner_id
                  AND p.is_onboarding_template IS FALSE
                  AND p.status = 'active'::public.partner_status
                  AND p.is_open_for_inquiries = TRUE
                  AND (p.paused_until IS NULL OR p.paused_until <= pg_catalog.now())
                  AND COALESCE(p.must_change_pin, FALSE) IS FALSE
                  AND idemo_internal.is_partner_studio_verified(p.studio_verification_status)
                  AND COALESCE(p.concierge_routing_eligible, FALSE) IS TRUE
                  AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = v_effective_country_code
                  AND LOWER(l.code) <> 'en-test'
                  AND l.id <> p_preferred_language_id
                  AND (
                      NOT v_has_mandatory_capabilities OR
                      NOT EXISTS (
                          SELECT 1 FROM unnest(v_required_cap_ids) req_cap_id
                          WHERE req_cap_id NOT IN (
                              SELECT pc.capability_id FROM public.partner_capabilities pc
                              WHERE pc.partner_id = p.id
                                AND pc.status = 'approved'::public.moderation_status
                          )
                      )
                  )
            ) lang_row;
        ELSE
            SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', lang_row.id, 'code', lang_row.code, 'name', lang_row.name) ORDER BY lang_row.name), '[]'::jsonb)
            INTO v_available_service_languages
            FROM (
                SELECT DISTINCT l.id, l.code, l.name
                FROM public.partners p
                JOIN public.partner_languages pl ON pl.partner_id = p.id AND pl.status = 'approved'::public.moderation_status
                JOIN public.languages l ON l.id = pl.language_id
                WHERE p.is_onboarding_template IS FALSE
                  AND p.status = 'active'::public.partner_status
                  AND p.is_open_for_inquiries = TRUE
                  AND (p.paused_until IS NULL OR p.paused_until <= pg_catalog.now())
                  AND COALESCE(p.must_change_pin, FALSE) IS FALSE
                  AND idemo_internal.is_partner_studio_verified(p.studio_verification_status)
                  AND COALESCE(p.concierge_routing_eligible, FALSE) IS TRUE
                  AND UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) = v_effective_country_code
                  AND LOWER(l.code) <> 'en-test'
                  AND l.id <> p_preferred_language_id
                  AND (
                      (v_geo_exception_type = 'cross_border' AND v_has_active_explicit_eligibility = TRUE)
                      OR EXISTS (
                          SELECT 1 FROM public.partner_profile_content ppc
                          WHERE ppc.partner_id = p.id
                            AND ppc.review_status = 'approved'
                            AND ppc.service_coverage_scope = 'nationwide'
                      )
                      OR (
                          COALESCE(pg_catalog.array_length(v_required_itinerary_sa_ids, 1), 0) > 0
                          AND NOT EXISTS (
                              SELECT 1 FROM unnest(v_required_itinerary_sa_ids) req_sa_id
                              WHERE req_sa_id NOT IN (
                                  SELECT psa.service_area_id FROM public.partner_service_areas psa
                                  WHERE psa.partner_id = p.id
                                    AND psa.status = 'approved'::public.moderation_status
                              )
                          )
                      )
                      OR (
                          COALESCE(pg_catalog.array_length(v_required_itinerary_sa_ids, 1), 0) = 0
                          AND v_effective_service_area_id IS NOT NULL
                          AND EXISTS (
                              SELECT 1 FROM public.partner_service_areas psa
                              WHERE psa.partner_id = p.id
                                AND psa.service_area_id = v_effective_service_area_id
                                AND psa.status = 'approved'::public.moderation_status
                          )
                      )
                  )
                  AND (
                      NOT v_has_mandatory_capabilities OR
                      NOT EXISTS (
                          SELECT 1 FROM unnest(v_required_cap_ids) req_cap_id
                          WHERE req_cap_id NOT IN (
                              SELECT pc.capability_id FROM public.partner_capabilities pc
                              WHERE pc.partner_id = p.id
                                AND pc.status = 'approved'::public.moderation_status
                          )
                      )
                  )
                  AND (
                      (v_has_restricted_eligibility = TRUE AND EXISTS (
                          SELECT 1 FROM public.recommendation_partner_eligibility rpe
                          WHERE rpe.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
                            AND rpe.partner_id = p.id::text
                            AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
                            AND rpe.routing_state = 'active'::public.routing_pool_state
                      ))
                      OR
                      (v_has_restricted_eligibility = FALSE AND v_geo_exception_type IS DISTINCT FROM 'cross_border')
                  )
            ) lang_row;
        END IF;
    END IF;

    -- B7. Offer to #1 candidate or route to needs_assistance
    IF v_first_partner_id IS NOT NULL THEN
        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_first_partner_id, 'offered'::public.match_status, pg_catalog.now(), pg_catalog.now() + v_expiry_interval)
        RETURNING id INTO v_match_id;

        UPDATE public.inquiry_candidates
        SET candidate_status = 'offered'::public.candidate_status
        WHERE inquiry_id = v_inquiry_id AND partner_id = v_first_partner_id;

        UPDATE public.inquiries
        SET status = 'matching'::public.inquiry_status
        WHERE id = v_inquiry_id;
    ELSE
        UPDATE public.inquiries
        SET status = 'needs_assistance'::public.inquiry_status
        WHERE id = v_inquiry_id;
    END IF;

    v_routing_reason := CASE
        WHEN v_first_partner_id IS NOT NULL THEN 'matched'
        WHEN v_geo_exception_type = 'cross_border' THEN 'cross_border_manual_review'
        WHEN v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey') THEN 'multi_region_needs_assistance'
        WHEN v_missing_authoritative_service_area THEN 'missing_authoritative_service_area'
        WHEN pg_catalog.jsonb_array_length(v_available_service_languages) > 0 THEN 'no_language_match'
        WHEN v_has_mandatory_capabilities THEN 'no_qualified_specialist'
        WHEN v_has_restricted_eligibility THEN 'restricted_eligibility_unavailable'
        WHEN v_exclusive_partner_id IS NOT NULL OR v_is_proprietary THEN 'exclusive_partner_unavailable'
        ELSE 'no_available_partners'
    END;

    v_meta := pg_catalog.jsonb_build_object(
        'public_reference_code', v_public_ref,
        'candidates_count', v_queue_order - 1,
        'has_active_offer', (v_first_partner_id IS NOT NULL),
        'matched_partner_id', v_first_partner_id,
        'client_request_id', p_client_request_id,
        'country_code', v_effective_country_code,
        'effective_service_area_id', v_effective_service_area_id,
        'client_service_area_overridden', v_client_service_area_overridden,
        'missing_authoritative_service_area', v_missing_authoritative_service_area,
        'geo_exception_type', v_geo_exception_type,
        'required_itinerary_service_areas_count', COALESCE(pg_catalog.array_length(v_required_itinerary_sa_ids, 1), 0),
        'requested_language_code', v_requested_lang_code,
        'requested_language_name', v_requested_lang_name,
        'available_service_languages', v_available_service_languages,
        'routing_reason', v_routing_reason,
        'has_explicit_eligibility', v_has_active_explicit_eligibility,
        'has_restricted_eligibility', v_has_restricted_eligibility,
        'has_mandatory_capabilities', v_has_mandatory_capabilities,
        'required_capabilities_count', COALESCE(pg_catalog.array_length(v_required_cap_ids, 1), 0),
        'preferred_capabilities_count', COALESCE(pg_catalog.array_length(v_preferred_cap_ids, 1), 0),
        'is_partner_proprietary', v_is_proprietary,
        'exclusive_partner_id', v_exclusive_partner_id
    );

    INSERT INTO public.audit_logs (
        actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
        v_visitor_auth_id,
        CASE WHEN v_visitor_auth_id IS NOT NULL THEN 'visitor_authenticated' ELSE 'visitor_anonymous' END,
        'inquiry_created', 'inquiries', v_inquiry_id, 'success', v_meta
    );

    v_result := pg_catalog.jsonb_build_object(
        'inquiry_id', v_inquiry_id,
        'public_reference_code', v_public_ref,
        'raw_recovery_token', v_raw_token,
        'candidates_count', v_queue_order - 1,
        'first_partner_id', v_first_partner_id,
        'first_match_id', v_match_id,
        'expires_at', (pg_catalog.now() + v_expiry_interval),
        'routing_reason', v_routing_reason,
        'requested_language_code', v_requested_lang_code,
        'requested_language_name', v_requested_lang_name,
        'available_service_languages', v_available_service_languages,
        'is_partner_proprietary', v_is_proprietary,
        'exclusive_partner_id', v_exclusive_partner_id,
        'country_code', v_effective_country_code
    );

    RETURN v_result;
END;
$$;

ALTER FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) TO service_role;

-- ============================================================================
-- 7. HARDENED create_private_escape_inquiry (15-ARG, ZERO OVERLOADS)
--    - Authoritative idemo_internal.user_is_creator() for Creator-test isolation
--    - Permanent ZZ / test-country exclusion
--    - Single-Approval Hospitality (profile_complete + verified) preserved
--    - Strict zero partner_id leakage
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_private_escape_inquiry(
  p_private_escape_offer_id UUID,
  p_visitor_notes TEXT,
  p_preferred_language_id UUID,
  p_requested_start_at TIMESTAMPTZ,
  p_requested_end_at TIMESTAMPTZ,
  p_visitor_name VARCHAR,
  p_requested_adults SMALLINT DEFAULT 2,
  p_requested_children SMALLINT DEFAULT 0,
  p_email VARCHAR DEFAULT NULL,
  p_phone_number VARCHAR DEFAULT NULL,
  p_consent_text_version VARCHAR DEFAULT 'v1.0',
  p_consent_purpose VARCHAR DEFAULT 'private_escape_inquiry',
  p_consent_channel VARCHAR DEFAULT 'web_form',
  p_visitor_auth_user_id UUID DEFAULT NULL,
  p_client_request_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing_id UUID;
  v_existing_ref VARCHAR(20);
  v_existing_count INTEGER;
  v_offer public.private_escape_offers%ROWTYPE;
  v_offer_cc TEXT;
  v_country RECORD;
  v_jwt_role TEXT;
  v_visitor_auth_id UUID;
  v_partner RECORD;
  v_profile public.partner_profile_content%ROWTYPE;
  v_requested_lang_code TEXT;
  v_visitor_notes_clean TEXT;
  v_public_ref VARCHAR(20);
  v_raw_token TEXT;
  v_token_hash TEXT;
  v_inquiry_id UUID;
  v_match_id UUID;
  v_sla_hours INTEGER := 12;
  v_sla_setting TEXT;
  v_expires_at TIMESTAMPTZ;
  v_start_date DATE;
  v_end_date DATE;
  v_check_date DATE;
  v_isodow INTEGER;
  v_party_size INTEGER;
  v_effective_phone TEXT;
  v_effective_email TEXT;
  v_effective_website TEXT;
  v_effective_instructions TEXT;
  v_effective_intro TEXT;
  v_meta JSONB;
BEGIN
  -- 1. Atomic double-tap idempotency via client_request_id (zero partner_id leak)
  IF p_client_request_id IS NOT NULL THEN
    SELECT id, public_reference_code
    INTO v_existing_id, v_existing_ref
    FROM public.inquiries
    WHERE client_request_id = p_client_request_id;

    IF v_existing_id IS NOT NULL THEN
      SELECT count(*) INTO v_existing_count
      FROM public.inquiry_candidates
      WHERE inquiry_id = v_existing_id;

      RETURN pg_catalog.jsonb_build_object(
        'inquiry_id', v_existing_id,
        'public_reference_code', v_existing_ref,
        'is_duplicate', TRUE,
        'candidates_count', v_existing_count,
        'inquiry_domain', 'private_escape'
      );
    END IF;
  END IF;

  -- 2. Input hygiene
  v_visitor_notes_clean := pg_catalog.btrim(COALESCE(p_visitor_notes, ''));
  IF pg_catalog.char_length(v_visitor_notes_clean) = 0 THEN
    RAISE EXCEPTION 'Visitor notes cannot be empty.' USING ERRCODE = '22000';
  END IF;

  IF NULLIF(pg_catalog.btrim(COALESCE(p_visitor_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Visitor name is required.' USING ERRCODE = '22000';
  END IF;

  IF NULLIF(pg_catalog.btrim(COALESCE(p_email, '')), '') IS NULL
     AND NULLIF(pg_catalog.btrim(COALESCE(p_phone_number, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Either email or phone number must be provided.' USING ERRCODE = '22000';
  END IF;

  SELECT LOWER(code)
  INTO v_requested_lang_code
  FROM public.languages
  WHERE id = p_preferred_language_id;

  IF v_requested_lang_code IS NULL OR v_requested_lang_code = 'en-test' THEN
    RAISE EXCEPTION 'Requested service language is invalid or unsupported.' USING ERRCODE = '22000';
  END IF;

  -- 3. Lock & validate Private Escape offer
  SELECT * INTO v_offer
  FROM public.private_escape_offers
  WHERE id = p_private_escape_offer_id
  FOR SHARE;

  IF v_offer.id IS NULL THEN
    RAISE EXCEPTION 'Selected private escape offer was not found.' USING ERRCODE = '22000';
  END IF;

  v_offer_cc := UPPER(pg_catalog.btrim(COALESCE(v_offer.country_code, '')));

  -- Derive visitor auth identity safely: only service_role may pass p_visitor_auth_user_id;
  -- authenticated/anon callers ALWAYS resolve strictly from auth.uid() (anti-spoofing).
  v_jwt_role := LOWER(pg_catalog.btrim(COALESCE(auth.role(), '')));
  IF v_jwt_role = 'service_role' THEN
    v_visitor_auth_id := COALESCE(p_visitor_auth_user_id, auth.uid());
  ELSE
    v_visitor_auth_id := auth.uid();
  END IF;

  -- Lookup country row before Creator-test or public checks
  SELECT code, public_launch_status, is_test_country, private_escapes_enabled
  INTO v_country
  FROM public.countries
  WHERE UPPER(pg_catalog.btrim(code)) = v_offer_cc;

  -- 3b. Creator-test isolation MUST run before status/window checks (zero existence oracle)
  IF v_offer.creator_test_auth_user_id IS NOT NULL THEN
    IF v_visitor_auth_id IS NULL
       OR v_visitor_auth_id <> v_offer.creator_test_auth_user_id
       OR NOT idemo_internal.user_is_creator(v_visitor_auth_id)
       OR v_offer_cc = ''
       OR v_offer_cc = 'ZZ'
       OR v_country.code IS NULL
       OR COALESCE(v_country.is_test_country, FALSE) IS TRUE THEN
      RAISE EXCEPTION 'Selected private escape offer was not found.' USING ERRCODE = '22000';
    END IF;
  END IF;

  IF v_offer.status NOT IN ('published', 'approved')
     OR COALESCE(v_offer.studio_moderation_state, 'none') <> 'none' THEN
    RAISE EXCEPTION 'This private escape offer is no longer active.' USING ERRCODE = '22000';
  END IF;

  IF pg_catalog.now() < v_offer.publication_start_at OR pg_catalog.now() >= v_offer.publication_end_at THEN
    RAISE EXCEPTION 'This private escape offer is outside its publication window.' USING ERRCODE = '22000';
  END IF;

  IF ((v_offer.regular_price_minor - v_offer.preferential_price_minor)::NUMERIC * 5::NUMERIC) < v_offer.regular_price_minor::NUMERIC
     OR ((v_offer.regular_price_minor - v_offer.preferential_price_minor)::NUMERIC * 5::NUMERIC) > (v_offer.regular_price_minor::NUMERIC * 4::NUMERIC) THEN
    RAISE EXCEPTION 'Offer commercial discount is outside permitted bounds.' USING ERRCODE = '22000';
  END IF;

  -- 4. Country live & Private Escapes activation check (public offers MUST be on a LIVE non-test country with private_escapes_enabled = TRUE)
  IF v_offer.creator_test_auth_user_id IS NULL THEN
    IF NOT idemo_internal.is_country_publicly_live(v_offer_cc)
       OR COALESCE(v_country.private_escapes_enabled, FALSE) IS NOT TRUE THEN
      RAISE EXCEPTION 'Private Escapes is not currently active in this country.' USING ERRCODE = '22000';
    END IF;
  END IF;

  -- 5. Originating hospitality partner & Single-Approval Hospitality profile check
  SELECT
    p.id,
    p.name,
    p.status::TEXT AS status_text,
    p.is_onboarding_template,
    COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
    p.studio_verification_status,
    UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) AS country_code,
    COALESCE(p.can_publish_private_escapes, FALSE) AS can_publish_private_escapes
  INTO v_partner
  FROM public.partners p
  WHERE p.id = v_offer.partner_id;

  IF v_partner.id IS NULL
     OR v_partner.is_onboarding_template IS NOT FALSE
     OR v_partner.status_text <> 'active'
     OR v_partner.must_change_pin IS TRUE
     OR NOT idemo_internal.is_partner_studio_verified(v_partner.studio_verification_status)
     OR v_partner.can_publish_private_escapes IS NOT TRUE
     OR v_partner.country_code <> v_offer_cc THEN
    RAISE EXCEPTION 'This hospitality offer is currently unavailable.' USING ERRCODE = '22000';
  END IF;

  SELECT * INTO v_profile
  FROM public.partner_profile_content
  WHERE partner_id = v_offer.partner_id;

  IF v_profile.partner_id IS NULL
     OR v_profile.hospitality_verification_status NOT IN ('profile_complete', 'verified')
     OR v_profile.hospitality_profile_published IS NULL THEN
    RAISE EXCEPTION 'This hospitality property profile is not currently complete and active for private escapes.' USING ERRCODE = '22000';
  END IF;

  -- 6. Dates, duration, availability, occupancy validation
  IF p_requested_start_at IS NULL OR p_requested_end_at IS NULL THEN
    RAISE EXCEPTION 'Requested start and end dates are required.' USING ERRCODE = '22000';
  END IF;

  v_start_date := (p_requested_start_at AT TIME ZONE 'UTC')::DATE;
  v_end_date := (p_requested_end_at AT TIME ZONE 'UTC')::DATE;

  IF v_start_date < GREATEST(v_offer.stay_window_start, (pg_catalog.now() AT TIME ZONE 'UTC')::DATE) THEN
    RAISE EXCEPTION 'Requested start date is earlier than the offer stay window.' USING ERRCODE = '22000';
  END IF;

  IF v_offer.duration_nights = 0 THEN
    IF v_end_date <> v_start_date THEN
      RAISE EXCEPTION 'Day spa escape inquiries must start and end on the same calendar date.' USING ERRCODE = '22000';
    END IF;
    IF v_start_date > v_offer.stay_window_end THEN
      RAISE EXCEPTION 'Requested date exceeds the offer validity window.' USING ERRCODE = '22000';
    END IF;

    v_isodow := EXTRACT(ISODOW FROM v_start_date)::INTEGER;
    IF v_offer.availability_pattern = 'weekdays_only' AND v_isodow NOT BETWEEN 1 AND 5 THEN
      RAISE EXCEPTION 'This day spa escape is valid on weekdays only (Monday–Friday).' USING ERRCODE = '22000';
    ELSIF v_offer.availability_pattern = 'weekends_only' AND v_isodow NOT IN (6, 7) THEN
      RAISE EXCEPTION 'This day spa escape is valid on weekends only (Saturday–Sunday).' USING ERRCODE = '22000';
    END IF;
  ELSE
    IF v_end_date > v_offer.stay_window_end THEN
      RAISE EXCEPTION 'Requested check-out date exceeds the offer stay window.' USING ERRCODE = '22000';
    END IF;
    IF (v_end_date - v_start_date) <> v_offer.duration_nights THEN
      RAISE EXCEPTION 'Requested stay duration must match the offer package (% nights).', v_offer.duration_nights USING ERRCODE = '22000';
    END IF;

    v_check_date := v_start_date;
    WHILE v_check_date < v_end_date LOOP
      v_isodow := EXTRACT(ISODOW FROM v_check_date)::INTEGER;
      IF v_offer.availability_pattern = 'weekdays_only' AND v_isodow NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION 'All stay nights for this offer must fall on weekdays (Monday–Friday).' USING ERRCODE = '22000';
      ELSIF v_offer.availability_pattern = 'weekends_only' AND v_isodow NOT IN (5, 6, 7) THEN
        RAISE EXCEPTION 'All stay nights for this offer must fall on weekend nights (Friday–Sunday).' USING ERRCODE = '22000';
      END IF;
      v_check_date := v_check_date + 1;
    END LOOP;
  END IF;

  IF p_requested_adults IS NULL OR p_requested_adults < 1 OR p_requested_adults > v_offer.occupancy_adults THEN
    RAISE EXCEPTION 'Requested adults must be between 1 and % for this offer.', v_offer.occupancy_adults USING ERRCODE = '22000';
  END IF;
  IF p_requested_children IS NULL OR p_requested_children < 0 OR p_requested_children > v_offer.occupancy_children THEN
    RAISE EXCEPTION 'Requested children must be between 0 and % for this offer.', v_offer.occupancy_children USING ERRCODE = '22000';
  END IF;

  v_party_size := p_requested_adults + p_requested_children;

  -- 7. Hospitality SLA
  SELECT value INTO v_sla_setting
  FROM public.system_settings
  WHERE key = 'private_escapes_partner_sla_hours'
  LIMIT 1;

  IF v_sla_setting IS NOT NULL AND pg_catalog.btrim(v_sla_setting) ~ '^[0-9]+$' THEN
    v_sla_hours := GREATEST(1, LEAST(72, pg_catalog.btrim(v_sla_setting)::INTEGER));
  END IF;
  v_expires_at := pg_catalog.now() + pg_catalog.make_interval(hours => v_sla_hours);

  -- 8. Create inquiry, contacts, consent, immutable snapshot & single-partner match
  v_public_ref := public.generate_reference_code();
  v_raw_token := 'idm_rc_' || pg_catalog.replace(gen_random_uuid()::TEXT, '-', '');
  v_token_hash := pg_catalog.encode(pg_catalog.sha256(v_raw_token::BYTEA), 'hex');

  BEGIN
    INSERT INTO public.inquiries (
      recommendation_id,
      visitor_auth_user_id,
      status,
      visitor_notes,
      preferred_language_id,
      service_area_id,
      requested_start_at,
      requested_end_at,
      public_reference_code,
      recovery_token_hash,
      recovery_token_expires_at,
      client_request_id,
      inquiry_domain,
      private_escape_offer_id,
      party_size,
      country_code
    ) VALUES (
      NULL,
      v_visitor_auth_id,
      'new'::public.inquiry_status,
      v_visitor_notes_clean,
      p_preferred_language_id,
      NULL,
      p_requested_start_at,
      p_requested_end_at,
      v_public_ref,
      v_token_hash,
      pg_catalog.now() + INTERVAL '30 days',
      p_client_request_id,
      'private_escape',
      v_offer.id,
      v_party_size,
      v_offer_cc
    )
    RETURNING id INTO v_inquiry_id;
  EXCEPTION WHEN unique_violation THEN
    IF p_client_request_id IS NOT NULL THEN
      SELECT id, public_reference_code
      INTO v_existing_id, v_existing_ref
      FROM public.inquiries
      WHERE client_request_id = p_client_request_id;

      SELECT count(*) INTO v_existing_count
      FROM public.inquiry_candidates
      WHERE inquiry_id = v_existing_id;

      RETURN pg_catalog.jsonb_build_object(
        'inquiry_id', v_existing_id,
        'public_reference_code', v_existing_ref,
        'is_duplicate', TRUE,
        'candidates_count', v_existing_count,
        'inquiry_domain', 'private_escape'
      );
    ELSE
      RAISE;
    END IF;
  END;

  INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
  VALUES (v_inquiry_id, pg_catalog.btrim(p_visitor_name), NULLIF(pg_catalog.btrim(COALESCE(p_email, '')), ''), NULLIF(pg_catalog.btrim(COALESCE(p_phone_number, '')), ''));

  INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
  VALUES (v_inquiry_id, pg_catalog.btrim(p_consent_text_version), pg_catalog.btrim(p_consent_purpose), pg_catalog.btrim(p_consent_channel));

  v_effective_phone := COALESCE(
    NULLIF(pg_catalog.btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_phone', '')), ''),
    NULLIF(pg_catalog.btrim(COALESCE(v_profile.published_contact_phone, '')), ''),
    NULLIF(pg_catalog.btrim(COALESCE(v_profile.draft_contact_phone, '')), '')
  );
  v_effective_email := COALESCE(
    NULLIF(pg_catalog.btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_email', '')), ''),
    NULLIF(pg_catalog.btrim(COALESCE(v_profile.published_contact_email, '')), ''),
    NULLIF(pg_catalog.btrim(COALESCE(v_profile.draft_contact_email, '')), '')
  );
  v_effective_website := NULLIF(pg_catalog.btrim(COALESCE(v_profile.hospitality_profile_published->>'official_website', '')), '');
  v_effective_instructions := NULLIF(pg_catalog.btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_instructions', '')), '');
  v_effective_intro := COALESCE(
    NULLIF(pg_catalog.btrim(COALESCE(v_profile.intro_published, '')), ''),
    NULLIF(pg_catalog.btrim(COALESCE(v_profile.intro_draft, '')), ''),
    v_partner.name
  );

  INSERT INTO public.inquiry_private_escape_snapshots (
    inquiry_id, offer_id, partner_id, public_code, country_code, region_code,
    experience_category, duration_nights, day_spa_access_duration_minutes, day_spa_access_label,
    occupancy_adults, occupancy_children, requested_adults, requested_children,
    board_basis, inclusions, stay_window_start, stay_window_end, availability_pattern,
    discount_percent, currency_code, regular_price_minor, preferential_price_minor,
    monetary_saving_minor, mandatory_charges_summary, cancellation_conditions,
    property_name_snapshot, property_intro_snapshot, hospitality_profile_snapshot,
    internal_hotel_ref, reservation_phone_snapshot, reservation_email_snapshot,
    official_website_snapshot, reservation_instructions_snapshot
  ) VALUES (
    v_inquiry_id, v_offer.id, v_offer.partner_id, v_offer.public_code, v_offer_cc, v_offer.region_code,
    v_offer.experience_category, v_offer.duration_nights, v_offer.day_spa_access_duration_minutes, v_offer.day_spa_access_label,
    v_offer.occupancy_adults, v_offer.occupancy_children, p_requested_adults, p_requested_children,
    v_offer.board_basis, v_offer.inclusions, v_offer.stay_window_start, v_offer.stay_window_end, v_offer.availability_pattern,
    v_offer.discount_percent, v_offer.currency_code, v_offer.regular_price_minor, v_offer.preferential_price_minor,
    v_offer.monetary_saving_minor, v_offer.mandatory_charges_summary, v_offer.cancellation_conditions,
    v_partner.name, v_effective_intro, v_profile.hospitality_profile_published,
    v_offer.internal_hotel_ref, v_effective_phone, v_effective_email,
    v_effective_website, v_effective_instructions
  );

  INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
  VALUES (v_inquiry_id, v_offer.partner_id, 1, 'offered'::public.candidate_status);

  INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
  VALUES (v_inquiry_id, v_offer.partner_id, 'offered'::public.match_status, pg_catalog.now(), v_expires_at)
  RETURNING id INTO v_match_id;

  UPDATE public.inquiries
  SET status = 'matching'::public.inquiry_status
  WHERE id = v_inquiry_id;

  v_meta := pg_catalog.jsonb_build_object(
    'public_reference_code', v_public_ref,
    'inquiry_domain', 'private_escape',
    'private_escape_offer_id', v_offer.id,
    'offer_public_code', v_offer.public_code,
    'country_code', v_offer_cc,
    'requested_adults', p_requested_adults,
    'requested_children', p_requested_children,
    'discount_percent', v_offer.discount_percent,
    'sla_hours', v_sla_hours,
    'candidates_count', 1,
    'matched_partner_id', v_offer.partner_id,
    'client_request_id', p_client_request_id,
    'creator_test_scoped', (v_offer.creator_test_auth_user_id IS NOT NULL)
  );

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_visitor_auth_id,
    CASE WHEN v_visitor_auth_id IS NOT NULL THEN 'visitor_authenticated' ELSE 'visitor_anonymous' END,
    'inquiry_created', 'inquiries', v_inquiry_id, 'success', v_meta
  );

  RETURN pg_catalog.jsonb_build_object(
    'inquiry_id', v_inquiry_id,
    'public_reference_code', v_public_ref,
    'raw_recovery_token', v_raw_token,
    'candidates_count', 1,
    'first_match_id', v_match_id,
    'expires_at', v_expires_at,
    'inquiry_domain', 'private_escape',
    'private_escape_offer_id', v_offer.id,
    'offer_public_code', v_offer.public_code,
    'country_code', v_offer_cc
  );
END;
$$;

ALTER FUNCTION public.create_private_escape_inquiry(
  UUID, TEXT, UUID, TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR, SMALLINT, SMALLINT,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID, UUID
) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.create_private_escape_inquiry(
  UUID, TEXT, UUID, TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR, SMALLINT, SMALLINT,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID, UUID
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_private_escape_inquiry(
  UUID, TEXT, UUID, TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR, SMALLINT, SMALLINT,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID, UUID
) TO service_role;

COMMIT;
