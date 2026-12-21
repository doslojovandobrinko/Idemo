-- =============================================================================
-- IDEMO — PRIVATE ESCAPES (DISCREET PERCENTAGE-LED HOSPITALITY OFFERS)
-- GATE 3A — ADDITIVE BACKEND FOUNDATION MIGRATION (LOCAL PREPARATION ONLY)
-- Migration: 20261221000000_private_escapes_foundation.sql
--
-- Governance: Version 1.1 (APPROVED)
-- Binding Creator Decisions & Corrections Incorporated:
--   • Discount range: 20%–80% INCLUSIVE based on ACTUAL UNROUNDED discount
--     (exact NUMERIC arithmetic; zero overflow; displayed discount floored down)
--   • Hospitality partner response deadline: 12 hours (system_settings)
--   • Max 4 private property photographs (hospitality_profile_draft/published)
--   • All countries default private_escapes_enabled = FALSE (Legal Hold)
--   • Standalone premium day spas supported (duration_nights = 0 + access duration)
--   • Immutable inquiry commercial snapshot (inquiry_private_escape_snapshots)
--   • Unapproved hospitality profile drafts strictly isolated from disclosure
--   • ON DELETE RESTRICT + soft archival (status = 'archived')
--   • ZERO modification / overload to 18-param public.create_public_inquiry(...)
--   • Dedicated RPC public.create_private_escape_inquiry(...) omits partner_id
--   • Zero cascading on decline / expiry / timeout / unavailability
--   • Direct-introduction confirmation copy (never implies hotel booking)
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. ADDITIVE COLUMNS ON EXISTING TABLES (6 columns across 4 tables)
-- -----------------------------------------------------------------------------

-- 1a. Country-level activation switch (ALL countries default FALSE — Legal Hold)
ALTER TABLE public.countries
  ADD COLUMN IF NOT EXISTS private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.countries.private_escapes_enabled IS
  'Explicit per-country activation gate for Private Escapes. Defaults FALSE until legal review and pilot readiness.';

-- 1b. Partner-level fail-safe permission switch (Principle 39)
ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS can_publish_private_escapes BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.partners.can_publish_private_escapes IS
  'Explicit Admin-granted permission allowing a verified hospitality partner to submit Private Escapes offers. Defaults FALSE.';

-- 1c. Partner Passport Hospitality Extension (Draft vs Published strict split)
ALTER TABLE public.partner_profile_content
  ADD COLUMN IF NOT EXISTS hospitality_profile_draft JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS hospitality_profile_published JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS hospitality_verification_status TEXT NOT NULL DEFAULT 'not_applicable';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.partner_profile_content'::regclass
      AND conname = 'partner_profile_content_hospitality_verif_chk'
  ) THEN
    ALTER TABLE public.partner_profile_content
      ADD CONSTRAINT partner_profile_content_hospitality_verif_chk
      CHECK (hospitality_verification_status IN ('not_applicable', 'pending_review', 'verified', 'suspended'));
  END IF;
END $$;

COMMENT ON COLUMN public.partner_profile_content.hospitality_profile_draft IS
  'Partner-editable draft hospitality passport metadata & private photo paths (max 4). NEVER disclosed to visitors.';
COMMENT ON COLUMN public.partner_profile_content.hospitality_profile_published IS
  'Studio-verified published hospitality passport snapshot promoted exclusively via set_partner_hospitality_verification_secure.';

-- -----------------------------------------------------------------------------
-- 2. NEW TABLE: public.private_escape_offers
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.private_escape_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_code TEXT NOT NULL UNIQUE,
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE RESTRICT,
  country_code TEXT NOT NULL REFERENCES public.countries(code) ON DELETE RESTRICT,
  region_code TEXT NOT NULL,
  experience_category TEXT NOT NULL,
  duration_nights SMALLINT NOT NULL,
  day_spa_access_duration_minutes SMALLINT NULL,
  day_spa_access_label TEXT NULL,
  occupancy_adults SMALLINT NOT NULL DEFAULT 2,
  occupancy_children SMALLINT NOT NULL DEFAULT 0,
  board_basis TEXT NOT NULL,
  inclusions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  stay_window_start DATE NOT NULL,
  stay_window_end DATE NOT NULL,
  availability_pattern TEXT NOT NULL DEFAULT 'selected_dates',

  -- Private commercial terms (NEVER projected in /public API; Stage 3+ via immutable snapshot)
  currency_code TEXT NOT NULL,
  regular_price_minor BIGINT NOT NULL,
  preferential_price_minor BIGINT NOT NULL,
  monetary_saving_minor BIGINT GENERATED ALWAYS AS (regular_price_minor - preferential_price_minor) STORED,
  discount_percent SMALLINT GENERATED ALWAYS AS (
    FLOOR(
      ((regular_price_minor - preferential_price_minor)::NUMERIC * 100::NUMERIC)
      / regular_price_minor::NUMERIC
    )::SMALLINT
  ) STORED,
  mandatory_charges_summary TEXT NOT NULL,
  cancellation_conditions TEXT NOT NULL,

  -- Substantiation & Partner attestation (Partner + Studio audit only)
  reference_price_basis TEXT NOT NULL,
  comparable_conditions_attested BOOLEAN NOT NULL,

  -- Confidential redemption reference (Stage 4 Mutual Confirmation ONLY)
  internal_hotel_ref TEXT NOT NULL,

  -- 5-State Lifecycle + Server-Side Timestamp Gate (Zero-Cron)
  status TEXT NOT NULL DEFAULT 'draft',
  publication_start_at TIMESTAMPTZ NOT NULL,
  publication_end_at TIMESTAMPTZ NOT NULL,

  -- Studio Editorial & Pricing Credibility Review Audit Trail
  pricing_credibility_verified BOOLEAN NOT NULL DEFAULT FALSE,
  reviewed_by UUID NULL,
  reviewed_at TIMESTAMPTZ NULL,
  review_notes TEXT NULL,

  -- Duplicate lineage (nullable; clears approval & publication authority on duplicate)
  duplicated_from_offer_id UUID NULL REFERENCES public.private_escape_offers(id) ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),

  -- Controlled Taxonomy & Commercial Integrity Constraints
  CONSTRAINT peo_public_code_fmt_chk CHECK (public_code ~ '^PE-[A-Z]{2,8}-[A-Z0-9]{4,10}$'),
  CONSTRAINT peo_region_code_len_chk CHECK (char_length(btrim(region_code)) BETWEEN 3 AND 64),
  CONSTRAINT peo_experience_category_chk CHECK (
    experience_category IN (
      'thermal_wellness',
      'luxury_city_sanctuary',
      'mountain_retreat',
      'coastal_escape',
      'boutique_heritage',
      'spa_sanctuary',
      'day_spa_escape'
    )
  ),
  CONSTRAINT peo_duration_nights_chk CHECK (duration_nights BETWEEN 0 AND 14),
  CONSTRAINT peo_day_spa_duration_consistency_chk CHECK (
    (
      duration_nights = 0
      AND day_spa_access_duration_minutes IS NOT NULL
      AND day_spa_access_duration_minutes BETWEEN 60 AND 1440
      AND day_spa_access_label IS NOT NULL
      AND char_length(btrim(day_spa_access_label)) BETWEEN 3 AND 80
    )
    OR (
      duration_nights > 0
      AND day_spa_access_duration_minutes IS NULL
      AND day_spa_access_label IS NULL
    )
  ),
  CONSTRAINT peo_occupancy_adults_chk CHECK (occupancy_adults BETWEEN 1 AND 6),
  CONSTRAINT peo_occupancy_children_chk CHECK (occupancy_children BETWEEN 0 AND 4),
  CONSTRAINT peo_board_basis_chk CHECK (
    board_basis IN ('room_only', 'breakfast', 'half_board', 'full_board', 'all_inclusive', 'day_pass')
  ),
  CONSTRAINT peo_inclusions_cap_chk CHECK (COALESCE(array_length(inclusions, 1), 0) <= 6),
  CONSTRAINT peo_stay_window_chk CHECK (stay_window_end >= stay_window_start),
  CONSTRAINT peo_availability_pattern_chk CHECK (
    availability_pattern IN ('selected_dates', 'weekdays_only', 'weekends_only')
  ),
  CONSTRAINT peo_currency_code_chk CHECK (currency_code IN ('EUR', 'RSD', 'HUF')),
  -- Overflow-safe positive price bounds (up to 100 billion minor units)
  CONSTRAINT peo_price_bounds_chk CHECK (
    regular_price_minor > 0
    AND regular_price_minor <= 100000000000
    AND preferential_price_minor > 0
    AND preferential_price_minor < regular_price_minor
  ),
  -- BINDING AMENDMENT: Exact UNROUNDED discount must lie in [20%, 80%] inclusive
  -- Using exact arbitrary-precision NUMERIC (zero overflow, rejects 19.99% and 80.01%!)
  --   actual >= 20%  <=>  (reg - pref) * 5 >= reg
  --   actual <= 80%  <=>  (reg - pref) * 5 <= reg * 4
  CONSTRAINT peo_unrounded_discount_range_chk CHECK (
    ((regular_price_minor - preferential_price_minor)::NUMERIC * 5::NUMERIC) >= regular_price_minor::NUMERIC
    AND ((regular_price_minor - preferential_price_minor)::NUMERIC * 5::NUMERIC) <= (regular_price_minor::NUMERIC * 4::NUMERIC)
  ),
  CONSTRAINT peo_displayed_discount_range_chk CHECK (discount_percent BETWEEN 20 AND 80),
  CONSTRAINT peo_mandatory_charges_len_chk CHECK (char_length(btrim(mandatory_charges_summary)) BETWEEN 3 AND 300),
  CONSTRAINT peo_cancellation_len_chk CHECK (char_length(btrim(cancellation_conditions)) BETWEEN 5 AND 400),
  CONSTRAINT peo_reference_basis_len_chk CHECK (char_length(btrim(reference_price_basis)) BETWEEN 10 AND 500),
  CONSTRAINT peo_comparable_attested_chk CHECK (comparable_conditions_attested = TRUE),
  CONSTRAINT peo_internal_ref_len_chk CHECK (char_length(btrim(internal_hotel_ref)) BETWEEN 2 AND 64),
  CONSTRAINT peo_status_chk CHECK (status IN ('draft', 'pending_approval', 'approved', 'paused', 'archived')),
  CONSTRAINT peo_pub_window_chk CHECK (publication_end_at > publication_start_at),
  CONSTRAINT peo_approved_requires_studio_review_chk CHECK (
    status <> 'approved'
    OR (
      pricing_credibility_verified = TRUE
      AND reviewed_by IS NOT NULL
      AND reviewed_at IS NOT NULL
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_private_escape_offers_public_lookup
  ON public.private_escape_offers (country_code, status, publication_start_at, publication_end_at);

CREATE INDEX IF NOT EXISTS idx_private_escape_offers_partner
  ON public.private_escape_offers (partner_id, status, updated_at DESC);

ALTER TABLE public.private_escape_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.private_escape_offers FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.private_escape_offers TO service_role;

-- -----------------------------------------------------------------------------
-- 3. ADDITIVE COLUMN & CONSTRAINTS ON public.inquiries (ON DELETE RESTRICT)
-- -----------------------------------------------------------------------------

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS private_escape_offer_id UUID NULL
  REFERENCES public.private_escape_offers(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_inquiries_private_escape_offer_id
  ON public.inquiries (private_escape_offer_id)
  WHERE private_escape_offer_id IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inquiries'::regclass
      AND conname = 'inquiries_service_area_required_chk'
  ) THEN
    ALTER TABLE public.inquiries
      DROP CONSTRAINT inquiries_service_area_required_chk;
  END IF;

  ALTER TABLE public.inquiries
    ADD CONSTRAINT inquiries_service_area_required_chk
    CHECK (inquiry_domain IN ('personal_request', 'private_escape') OR service_area_id IS NOT NULL);

  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inquiries'::regclass
      AND conname = 'inquiries_domain_offer_consistency_chk'
  ) THEN
    ALTER TABLE public.inquiries
      DROP CONSTRAINT inquiries_domain_offer_consistency_chk;
  END IF;

  -- Preserves all 4 authoritative live domains ('tour', 'made_in_serbia',
  -- 'partner_privilege', 'personal_request') + adds 'private_escape'
  ALTER TABLE public.inquiries
    ADD CONSTRAINT inquiries_domain_offer_consistency_chk
    CHECK (
      (inquiry_domain = 'tour' AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL AND private_escape_offer_id IS NULL)
      OR (inquiry_domain = 'made_in_serbia' AND made_in_serbia_offer_id IS NOT NULL AND partner_privilege_id IS NULL AND private_escape_offer_id IS NULL)
      OR (inquiry_domain = 'partner_privilege' AND partner_privilege_id IS NOT NULL AND made_in_serbia_offer_id IS NULL AND private_escape_offer_id IS NULL)
      OR (inquiry_domain = 'personal_request' AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL AND private_escape_offer_id IS NULL)
      OR (inquiry_domain = 'private_escape' AND private_escape_offer_id IS NOT NULL AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL)
    );
END $$;

-- -----------------------------------------------------------------------------
-- 4. NEW TABLE: public.inquiry_private_escape_snapshots (IMMUTABLE)
--    Correction 1: Guarantees subsequent offer edits, price changes, pause,
--    expiration, or archival NEVER alter existing inquiry commercial terms.
--    Mirrors public.recommendation_workflow_snapshots immutability pattern.
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.inquiry_private_escape_snapshots (
  inquiry_id UUID PRIMARY KEY REFERENCES public.inquiries(id) ON DELETE CASCADE,
  offer_id UUID NOT NULL REFERENCES public.private_escape_offers(id) ON DELETE RESTRICT,
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE RESTRICT,

  -- Stage 1 public offer terms (captured at inquiry creation)
  public_code TEXT NOT NULL,
  country_code TEXT NOT NULL,
  region_code TEXT NOT NULL,
  experience_category TEXT NOT NULL,
  duration_nights SMALLINT NOT NULL,
  day_spa_access_duration_minutes SMALLINT NULL,
  day_spa_access_label TEXT NULL,
  occupancy_adults SMALLINT NOT NULL,
  occupancy_children SMALLINT NOT NULL,
  requested_adults SMALLINT NOT NULL,
  requested_children SMALLINT NOT NULL,
  board_basis TEXT NOT NULL,
  inclusions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  stay_window_start DATE NOT NULL,
  stay_window_end DATE NOT NULL,
  availability_pattern TEXT NOT NULL,
  discount_percent SMALLINT NOT NULL CHECK (discount_percent BETWEEN 20 AND 80),

  -- Stage 3 private commercial & verified published property terms
  currency_code TEXT NOT NULL,
  regular_price_minor BIGINT NOT NULL,
  preferential_price_minor BIGINT NOT NULL,
  monetary_saving_minor BIGINT NOT NULL,
  mandatory_charges_summary TEXT NOT NULL,
  cancellation_conditions TEXT NOT NULL,
  property_name_snapshot TEXT NOT NULL,
  property_intro_snapshot TEXT NOT NULL,
  hospitality_profile_snapshot JSONB NOT NULL,

  -- Stage 4 confidential reservation handoff terms
  internal_hotel_ref TEXT NOT NULL,
  reservation_phone_snapshot TEXT NULL,
  reservation_email_snapshot TEXT NULL,
  official_website_snapshot TEXT NULL,
  reservation_instructions_snapshot TEXT NULL,

  snapshot_captured_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_inquiry_pe_snapshots_offer
  ON public.inquiry_private_escape_snapshots (offer_id);

CREATE INDEX IF NOT EXISTS idx_inquiry_pe_snapshots_partner
  ON public.inquiry_private_escape_snapshots (partner_id);

CREATE OR REPLACE FUNCTION public.block_private_escape_snapshot_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Private escape inquiry snapshots are immutable. UPDATE and DELETE operations are strictly forbidden.';
END;
$$;

DROP TRIGGER IF EXISTS secure_private_escape_snapshots_immutability ON public.inquiry_private_escape_snapshots;
CREATE TRIGGER secure_private_escape_snapshots_immutability
  BEFORE UPDATE OR DELETE ON public.inquiry_private_escape_snapshots
  FOR EACH ROW
  EXECUTE FUNCTION public.block_private_escape_snapshot_mutation();

ALTER TABLE public.inquiry_private_escape_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inquiry_private_escape_snapshots FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.inquiry_private_escape_snapshots TO service_role;

-- -----------------------------------------------------------------------------
-- 5. SYSTEM SETTING SEED: 12-HOUR HOSPITALITY RESPONSE DEADLINE
-- -----------------------------------------------------------------------------

INSERT INTO public.system_settings (key, value, description)
VALUES (
  'private_escapes_partner_sla_hours',
  '12',
  'Hospitality partner response deadline in hours for Private Escapes inquiries (Creator Decision: 12 hours).'
)
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 6. NEW RPC: public.create_private_escape_inquiry(...)
--    Dedicated SECURITY DEFINER RPC preserving 18-param public.create_public_inquiry
--    100% UNTOUCHED (zero overload ambiguity, zero regression to existing domains).
-- -----------------------------------------------------------------------------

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
  v_country_enabled BOOLEAN := FALSE;
  v_partner RECORD;
  v_profile public.partner_profile_content%ROWTYPE;
  v_requested_lang_code TEXT;
  v_visitor_notes_clean TEXT;
  v_visitor_auth_id UUID;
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
  v_meta JSONB;
BEGIN
  -- 1. Atomic double-tap idempotency via client_request_id (never leaks partner_id)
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
  v_visitor_notes_clean := btrim(COALESCE(p_visitor_notes, ''));
  IF char_length(v_visitor_notes_clean) = 0 THEN
    RAISE EXCEPTION 'Visitor notes cannot be empty.' USING ERRCODE = '22000';
  END IF;

  IF NULLIF(btrim(COALESCE(p_visitor_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Visitor name is required.' USING ERRCODE = '22000';
  END IF;

  IF NULLIF(btrim(COALESCE(p_email, '')), '') IS NULL
     AND NULLIF(btrim(COALESCE(p_phone_number, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Either email or phone number must be provided.' USING ERRCODE = '22000';
  END IF;

  SELECT LOWER(code)
  INTO v_requested_lang_code
  FROM public.languages
  WHERE id = p_preferred_language_id;

  IF v_requested_lang_code IS NULL OR v_requested_lang_code = 'en-test' THEN
    RAISE EXCEPTION 'Requested service language is invalid or unsupported.' USING ERRCODE = '22000';
  END IF;

  -- 3. Lock & validate Private Escape offer (FOR SHARE prevents concurrent archival/mutation mid-snapshot)
  SELECT * INTO v_offer
  FROM public.private_escape_offers
  WHERE id = p_private_escape_offer_id
  FOR SHARE;

  IF v_offer.id IS NULL THEN
    RAISE EXCEPTION 'Selected private escape offer was not found.' USING ERRCODE = '22000';
  END IF;

  IF v_offer.status <> 'approved' OR v_offer.pricing_credibility_verified IS NOT TRUE THEN
    RAISE EXCEPTION 'This private escape offer is no longer active.' USING ERRCODE = '22000';
  END IF;

  IF pg_catalog.now() < v_offer.publication_start_at OR pg_catalog.now() >= v_offer.publication_end_at THEN
    RAISE EXCEPTION 'This private escape offer is outside its publication window.' USING ERRCODE = '22000';
  END IF;

  -- Defense-in-depth exact unrounded discount range verification [20%, 80%]
  IF ((v_offer.regular_price_minor - v_offer.preferential_price_minor)::NUMERIC * 5::NUMERIC) < v_offer.regular_price_minor::NUMERIC
     OR ((v_offer.regular_price_minor - v_offer.preferential_price_minor)::NUMERIC * 5::NUMERIC) > (v_offer.regular_price_minor::NUMERIC * 4::NUMERIC) THEN
    RAISE EXCEPTION 'Offer commercial discount is outside permitted bounds.' USING ERRCODE = '22000';
  END IF;

  -- 4. Verify country activation flag (default FALSE until legal review & activation)
  SELECT COALESCE(private_escapes_enabled, FALSE)
  INTO v_country_enabled
  FROM public.countries
  WHERE code = v_offer.country_code;

  IF NOT COALESCE(v_country_enabled, FALSE) THEN
    RAISE EXCEPTION 'Private Escapes is not currently active in this country.' USING ERRCODE = '22000';
  END IF;

  -- 5. Verify originating hospitality partner & published (NEVER draft!) hospitality passport
  SELECT id, name, status, country_code, COALESCE(can_publish_private_escapes, FALSE) AS can_publish_private_escapes
  INTO v_partner
  FROM public.partners
  WHERE id = v_offer.partner_id;

  IF v_partner.id IS NULL
     OR v_partner.status <> 'active'::public.partner_status
     OR v_partner.can_publish_private_escapes IS NOT TRUE
     OR UPPER(COALESCE(v_partner.country_code, '')) <> UPPER(v_offer.country_code) THEN
    RAISE EXCEPTION 'This hospitality offer is currently unavailable.' USING ERRCODE = '22000';
  END IF;

  SELECT * INTO v_profile
  FROM public.partner_profile_content
  WHERE partner_id = v_offer.partner_id;

  IF v_profile.partner_id IS NULL
     OR v_profile.review_status <> 'approved'
     OR NULLIF(btrim(COALESCE(v_profile.intro_published, '')), '') IS NULL
     OR v_profile.hospitality_verification_status <> 'verified'
     OR v_profile.hospitality_profile_published IS NULL THEN
    RAISE EXCEPTION 'This hospitality property profile is not currently verified for private escapes.' USING ERRCODE = '22000';
  END IF;

  -- 6. Server-side commercial accuracy validation (dates, duration, occupancy, availability)
  IF p_requested_start_at IS NULL OR p_requested_end_at IS NULL THEN
    RAISE EXCEPTION 'Requested start and end dates are required.' USING ERRCODE = '22000';
  END IF;

  v_start_date := (p_requested_start_at AT TIME ZONE 'UTC')::DATE;
  v_end_date := (p_requested_end_at AT TIME ZONE 'UTC')::DATE;

  IF v_start_date < GREATEST(v_offer.stay_window_start, (pg_catalog.now() AT TIME ZONE 'UTC')::DATE) THEN
    RAISE EXCEPTION 'Requested start date is earlier than the offer stay window.' USING ERRCODE = '22000';
  END IF;

  IF v_offer.duration_nights = 0 THEN
    -- Standalone Day Spa Escape: single-day visit within stay window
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
    -- Overnight Stay / Wellness Retreat: exact night count & within stay window
    IF v_end_date > v_offer.stay_window_end THEN
      RAISE EXCEPTION 'Requested check-out date exceeds the offer stay window.' USING ERRCODE = '22000';
    END IF;
    IF (v_end_date - v_start_date) <> v_offer.duration_nights THEN
      RAISE EXCEPTION 'Requested stay duration must match the offer package (% nights).', v_offer.duration_nights USING ERRCODE = '22000';
    END IF;

    -- Validate every stay night [v_start_date .. v_end_date - 1] against availability_pattern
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

  -- Occupancy validation
  IF p_requested_adults IS NULL OR p_requested_adults < 1 OR p_requested_adults > v_offer.occupancy_adults THEN
    RAISE EXCEPTION 'Requested adults must be between 1 and % for this offer.', v_offer.occupancy_adults USING ERRCODE = '22000';
  END IF;
  IF p_requested_children IS NULL OR p_requested_children < 0 OR p_requested_children > v_offer.occupancy_children THEN
    RAISE EXCEPTION 'Requested children must be between 0 and % for this offer.', v_offer.occupancy_children USING ERRCODE = '22000';
  END IF;

  v_party_size := p_requested_adults + p_requested_children;

  -- 7. Resolve configured Hospitality SLA (default 12 hours)
  SELECT value INTO v_sla_setting
  FROM public.system_settings
  WHERE key = 'private_escapes_partner_sla_hours'
  LIMIT 1;

  IF v_sla_setting IS NOT NULL AND btrim(v_sla_setting) ~ '^[0-9]+$' THEN
    v_sla_hours := GREATEST(1, LEAST(72, btrim(v_sla_setting)::INTEGER));
  END IF;
  v_expires_at := pg_catalog.now() + make_interval(hours => v_sla_hours);

  -- 8. Create inquiry, contacts, consent, immutable commercial snapshot & single-partner match
  v_visitor_auth_id := COALESCE(p_visitor_auth_user_id, auth.uid());
  v_public_ref := public.generate_reference_code();
  v_raw_token := 'idm_rc_' || replace(gen_random_uuid()::TEXT, '-', '');
  v_token_hash := encode(pg_catalog.sha256(v_raw_token::BYTEA), 'hex');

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
      v_offer.country_code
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
  VALUES (v_inquiry_id, btrim(p_visitor_name), NULLIF(btrim(COALESCE(p_email, '')), ''), NULLIF(btrim(COALESCE(p_phone_number, '')), ''));

  INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
  VALUES (v_inquiry_id, btrim(p_consent_text_version), btrim(p_consent_purpose), btrim(p_consent_channel));

  -- Resolve strictly APPROVED/PUBLISHED contact fields (NEVER unapproved draft fields)
  v_effective_phone := COALESCE(
    NULLIF(btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_phone', '')), ''),
    NULLIF(btrim(COALESCE(v_profile.published_contact_phone, '')), '')
  );
  v_effective_email := COALESCE(
    NULLIF(btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_email', '')), ''),
    NULLIF(btrim(COALESCE(v_profile.published_contact_email, '')), '')
  );
  v_effective_website := NULLIF(btrim(COALESCE(v_profile.hospitality_profile_published->>'official_website', '')), '');
  v_effective_instructions := NULLIF(btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_instructions', '')), '');

  -- Capture IMMUTABLE historical commercial & published hospitality profile snapshot
  INSERT INTO public.inquiry_private_escape_snapshots (
    inquiry_id,
    offer_id,
    partner_id,
    public_code,
    country_code,
    region_code,
    experience_category,
    duration_nights,
    day_spa_access_duration_minutes,
    day_spa_access_label,
    occupancy_adults,
    occupancy_children,
    requested_adults,
    requested_children,
    board_basis,
    inclusions,
    stay_window_start,
    stay_window_end,
    availability_pattern,
    discount_percent,
    currency_code,
    regular_price_minor,
    preferential_price_minor,
    monetary_saving_minor,
    mandatory_charges_summary,
    cancellation_conditions,
    property_name_snapshot,
    property_intro_snapshot,
    hospitality_profile_snapshot,
    internal_hotel_ref,
    reservation_phone_snapshot,
    reservation_email_snapshot,
    official_website_snapshot,
    reservation_instructions_snapshot
  ) VALUES (
    v_inquiry_id,
    v_offer.id,
    v_offer.partner_id,
    v_offer.public_code,
    v_offer.country_code,
    v_offer.region_code,
    v_offer.experience_category,
    v_offer.duration_nights,
    v_offer.day_spa_access_duration_minutes,
    v_offer.day_spa_access_label,
    v_offer.occupancy_adults,
    v_offer.occupancy_children,
    p_requested_adults,
    p_requested_children,
    v_offer.board_basis,
    v_offer.inclusions,
    v_offer.stay_window_start,
    v_offer.stay_window_end,
    v_offer.availability_pattern,
    v_offer.discount_percent,
    v_offer.currency_code,
    v_offer.regular_price_minor,
    v_offer.preferential_price_minor,
    v_offer.monetary_saving_minor,
    v_offer.mandatory_charges_summary,
    v_offer.cancellation_conditions,
    v_partner.name,
    v_profile.intro_published,
    v_profile.hospitality_profile_published,
    v_offer.internal_hotel_ref,
    v_effective_phone,
    v_effective_email,
    v_effective_website,
    v_effective_instructions
  );

  -- Direct single-property routing exclusively to originating hospitality partner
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
    'country_code', v_offer.country_code,
    'requested_adults', p_requested_adults,
    'requested_children', p_requested_children,
    'discount_percent', v_offer.discount_percent,
    'sla_hours', v_sla_hours,
    'candidates_count', 1,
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

  -- STRICT ANONYMITY CONTRACT: NEVER return partner_id or first_partner_id!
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
    'country_code', v_offer.country_code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_private_escape_inquiry(
  UUID, TEXT, UUID, TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR, SMALLINT, SMALLINT,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID, UUID
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_private_escape_inquiry(
  UUID, TEXT, UUID, TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR, SMALLINT, SMALLINT,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID, UUID
) TO service_role;

-- -----------------------------------------------------------------------------
-- 7. NEW RPC: public.set_partner_hospitality_verification_secure(...)
--    Promotes hospitality_profile_draft -> hospitality_profile_published ONLY on
--    explicit Studio verification (prevents unapproved draft leakage).
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_partner_hospitality_verification_secure(
  p_partner_id UUID,
  p_reviewer_id UUID,
  p_status TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_record public.partner_profile_content%ROWTYPE;
  v_draft JSONB;
  v_photo_count INTEGER := 0;
  v_res_phone TEXT;
  v_res_email TEXT;
  v_prop_cat TEXT;
BEGIN
  IF p_status NOT IN ('not_applicable', 'pending_review', 'verified', 'suspended') THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_STATUS',
      'message', 'Unsupported hospitality verification status.'
    );
  END IF;

  SELECT * INTO v_record
  FROM public.partner_profile_content
  WHERE partner_id = p_partner_id
  FOR UPDATE;

  IF v_record.partner_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'RECORD_NOT_FOUND',
      'message', 'Partner profile content record not found.'
    );
  END IF;

  IF p_status = 'verified' THEN
    v_draft := COALESCE(v_record.hospitality_profile_draft, v_record.hospitality_profile_published);
    IF v_draft IS NULL OR jsonb_typeof(v_draft) <> 'object' THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'HOSPITALITY_PROFILE_REQUIRED',
        'message', 'Hospitality profile draft is required before verification.'
      );
    END IF;

    v_prop_cat := NULLIF(btrim(COALESCE(v_draft->>'property_category', '')), '');
    IF v_prop_cat IS NULL OR v_prop_cat NOT IN (
      'luxury_hotel', 'boutique_hotel', 'spa_wellness', 'thermal_resort', 'mountain_resort', 'coastal_resort'
    ) THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'INVALID_PROPERTY_CATEGORY',
        'message', 'Valid property_category is required before verification.'
      );
    END IF;

    v_res_phone := COALESCE(NULLIF(btrim(COALESCE(v_draft->>'reservation_phone', '')), ''), v_record.published_contact_phone);
    v_res_email := COALESCE(NULLIF(btrim(COALESCE(v_draft->>'reservation_email', '')), ''), v_record.published_contact_email);
    IF v_res_phone IS NULL AND v_res_email IS NULL THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'RESERVATION_CONTACT_REQUIRED',
        'message', 'At least one direct reservation contact channel (phone or email) is required.'
      );
    END IF;

    IF jsonb_typeof(v_draft->'property_photo_paths') = 'array' THEN
      v_photo_count := jsonb_array_length(v_draft->'property_photo_paths');
      IF v_photo_count > 4 THEN
        RETURN pg_catalog.jsonb_build_object(
          'success', FALSE,
          'error', 'TOO_MANY_PHOTOS',
          'message', 'Maximum of 4 private property photographs is allowed.'
        );
      END IF;
    END IF;

    UPDATE public.partner_profile_content
    SET hospitality_profile_published = v_draft,
        hospitality_verification_status = 'verified',
        updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;
  ELSE
    UPDATE public.partner_profile_content
    SET hospitality_verification_status = p_status,
        hospitality_profile_published = CASE
          WHEN p_status IN ('not_applicable', 'suspended') THEN NULL
          ELSE hospitality_profile_published
        END,
        updated_at = pg_catalog.now()
    WHERE partner_id = p_partner_id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    p_reviewer_id,
    'studio_admin',
    'partner_hospitality_verification_updated',
    'partner_profile_content',
    p_partner_id,
    'success',
    pg_catalog.jsonb_build_object(
      'partner_id', p_partner_id,
      'new_status', p_status,
      'review_note', p_review_note
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'partner_id', p_partner_id,
    'hospitality_verification_status', p_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.set_partner_hospitality_verification_secure(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_partner_hospitality_verification_secure(UUID, UUID, TEXT, TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 8. UPDATE EXISTING RPCs (EXACT LIVE SIGNATURES PRESERVED — ZERO OVERLOADS)
-- -----------------------------------------------------------------------------

-- 8a. review_partner_profile_secure: preserves 20261217040200 verbatim +
--     clears hospitality_profile_published on 'unpublish' so unpublished partners
--     never retain active hospitality profile disclosure.
CREATE OR REPLACE FUNCTION public.review_partner_profile_secure(
  p_partner_id UUID,
  p_reviewer_id UUID,
  p_action TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record public.partner_profile_content%ROWTYPE;
  v_effective_phone TEXT;
  v_effective_email TEXT;
  v_effective_languages TEXT[];
  v_released_count INTEGER := 0;
  v_lang_sync JSONB := NULL;
  v_approved_country_code TEXT := NULL;
  v_country_count INTEGER := 0;
BEGIN
  SELECT * INTO v_record FROM public.partner_profile_content WHERE partner_id = p_partner_id;

  IF v_record.partner_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'RECORD_NOT_FOUND',
      'message', 'Partner profile content record not found.'
    );
  END IF;

  IF p_action = 'approve' THEN
    v_effective_phone := COALESCE(v_record.draft_contact_phone, v_record.published_contact_phone);
    v_effective_email := COALESCE(v_record.draft_contact_email, v_record.published_contact_email);
    v_effective_languages := CASE
      WHEN COALESCE(array_length(v_record.languages, 1), 0) > 0 THEN v_record.languages
      ELSE v_record.published_languages
    END;

    IF v_effective_phone IS NULL AND v_effective_email IS NULL THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'OPERATIONAL_CONTACT_REQUIRED',
        'message', 'Partner must have at least one approved contact channel (phone or email) before profile can be approved.'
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
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      content_version = v_record.content_version + 1,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    v_lang_sync := public.sync_partner_languages_from_published_passport(p_partner_id);

    WITH declared_regions AS (
      SELECT LOWER(BTRIM(val)) AS reg_key
      FROM unnest(
        COALESCE(v_record.service_coverage_regions, ARRAY[]::TEXT[])
        || CASE
             WHEN NULLIF(BTRIM(COALESCE(v_record.canonical_region, '')), '') IS NOT NULL
             THEN ARRAY[v_record.canonical_region]
             ELSE ARRAY[]::TEXT[]
           END
      ) AS t(val)
      WHERE NULLIF(BTRIM(COALESCE(val, '')), '') IS NOT NULL
    ),
    resolved_countries AS (
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.countries c
        ON dr.reg_key LIKE 'sa-' || LOWER(c.code) || '-%'
      UNION
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.countries c
        ON UPPER(c.code) = 'RS'
      WHERE dr.reg_key IN (
        'sa-belgrade-001',
        'sa-novisad-002',
        'sa-west-003',
        'sa-sumadija-004',
        'sa-east-005',
        'sa-south-006'
      )
      UNION
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.service_areas sa
        ON LOWER(BTRIM(sa.name_en)) = dr.reg_key
        OR REPLACE(LOWER(BTRIM(sa.name_en)), ' ', '_') = dr.reg_key
      JOIN public.countries c
        ON UPPER(c.code) = UPPER(sa.country_code)
    )
    SELECT COUNT(DISTINCT country_code), MIN(country_code)
    INTO v_country_count, v_approved_country_code
    FROM resolved_countries;

    IF v_country_count <> 1 THEN
      SELECT COUNT(DISTINCT UPPER(c.code)), MIN(UPPER(c.code))
      INTO v_country_count, v_approved_country_code
      FROM public.partner_service_areas psa
      JOIN public.service_areas sa ON sa.id = psa.service_area_id
      JOIN public.countries c ON UPPER(c.code) = UPPER(sa.country_code)
      WHERE psa.partner_id = p_partner_id;
    END IF;

    IF v_country_count = 1 AND v_approved_country_code IS NOT NULL THEN
      UPDATE public.partners
      SET country_code = v_approved_country_code
      WHERE id = p_partner_id
        AND COALESCE(UPPER(country_code), '') <> v_approved_country_code;
    END IF;

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'approved',
      'language_sync', v_lang_sync,
      'synced_country_code', CASE WHEN v_country_count = 1 THEN v_approved_country_code ELSE NULL END,
      'message', 'Passport profile approved and published.'
    );

  ELSIF p_action = 'request_changes' THEN
    UPDATE public.partner_profile_content
    SET
      review_status = 'changes_requested',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'changes_requested',
      'message', 'Changes requested for partner passport profile.'
    );

  ELSIF p_action = 'reject' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = 'curator_rejected',
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND status = 'reserved';
    GET DIAGNOSTICS v_released_count = ROW_COUNT;

    UPDATE public.partner_profile_content
    SET
      review_status = 'rejected',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'rejected',
      'released_slots_count', v_released_count,
      'message', 'Partner passport rejected and reserved recommendation slots returned to the availability pool.'
    );

  ELSIF p_action = 'unpublish' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = 'curator_unpublished',
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND status = 'reserved';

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
        WHEN hospitality_verification_status = 'verified' THEN 'suspended'
        ELSE hospitality_verification_status
      END,
      review_status = 'withdrawn',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    UPDATE public.partners
    SET is_open_for_inquiries = FALSE
    WHERE id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);
    PERFORM public.sync_partner_languages_from_published_passport(p_partner_id);

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'unpublished',
      'message', 'Passport profile unpublished and inquiry routing paused.'
    );

  ELSE
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_ACTION',
      'message', 'Unsupported review action.'
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) TO service_role;

-- 8b. advance_inquiry_queue: preserves 20261005010000 verbatim +
--     STRICT ZERO-CASCADE guard for inquiry_domain = 'private_escape'
--     (on decline, expiry, timeout, or unavailability -> closed directly).
CREATE OR REPLACE FUNCTION public.advance_inquiry_queue(p_inquiry_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inquiry_status public.inquiry_status;
  v_inquiry_domain TEXT;
  v_active_match_exists BOOLEAN;
  v_next_candidate RECORD;
  v_match_id UUID;
  v_expiry_interval INTERVAL := INTERVAL '30 minutes';
BEGIN
  PERFORM public.process_expired_offers();

  SELECT status, inquiry_domain
  INTO v_inquiry_status, v_inquiry_domain
  FROM public.inquiries
  WHERE id = p_inquiry_id
  FOR UPDATE;

  IF v_inquiry_status IS NULL THEN
    RAISE EXCEPTION 'Inquiry not found';
  END IF;

  IF v_inquiry_status != 'matching'::public.inquiry_status THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.inquiry_matches
    WHERE inquiry_id = p_inquiry_id
      AND status IN ('offered'::public.match_status, 'viewed'::public.match_status)
  ) INTO v_active_match_exists;

  IF v_active_match_exists THEN
    RETURN FALSE;
  END IF;

  -- STRICT NON-CASCADE GUARD FOR PRIVATE ESCAPES:
  -- Inquiries belong exclusively to the originating hospitality property.
  -- On decline, expiry, timeout, or unavailability -> close cleanly without
  -- cascading to any other partner or escalating to concierge fallback.
  IF v_inquiry_domain = 'private_escape' THEN
    UPDATE public.inquiries
    SET status = 'closed'::public.inquiry_status
    WHERE id = p_inquiry_id;

    INSERT INTO public.audit_logs (
      actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      'system_cron',
      'private_escape_inquiry_closed_unavailable',
      'inquiries',
      p_inquiry_id,
      'success',
      pg_catalog.jsonb_build_object(
        'inquiry_id', p_inquiry_id,
        'inquiry_domain', 'private_escape',
        'reason', 'Originating hospitality property declined, timed out, or was unavailable. Non-cascading close.'
      )
    );

    RETURN FALSE;
  END IF;

  -- Non-hospitality domains preserved verbatim (Partner 1 -> Partner 2 -> Partner 3 -> Needs Assistance)
  SELECT partner_id, queue_order
  INTO v_next_candidate
  FROM public.inquiry_candidates
  WHERE inquiry_id = p_inquiry_id
    AND candidate_status = 'queued'::public.candidate_status
  ORDER BY queue_order ASC
  LIMIT 1
  FOR UPDATE;

  IF v_next_candidate.partner_id IS NOT NULL THEN
    UPDATE public.inquiry_candidates
    SET candidate_status = 'offered'::public.candidate_status
    WHERE inquiry_id = p_inquiry_id AND partner_id = v_next_candidate.partner_id;

    INSERT INTO public.inquiry_matches (
      inquiry_id, partner_id, status, offered_at, expires_at
    ) VALUES (
      p_inquiry_id,
      v_next_candidate.partner_id,
      'offered'::public.match_status,
      pg_catalog.now(),
      pg_catalog.now() + v_expiry_interval
    )
    RETURNING id INTO v_match_id;

    INSERT INTO public.audit_logs (
      actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      'system_cron',
      'queue_advanced',
      'inquiry_matches',
      v_match_id,
      'success',
      pg_catalog.jsonb_build_object(
        'inquiry_id', p_inquiry_id,
        'partner_id', v_next_candidate.partner_id,
        'queue_order', v_next_candidate.queue_order,
        'expires_in_minutes', 30
      )
    );

    RETURN TRUE;
  ELSE
    UPDATE public.inquiries
    SET status = 'needs_assistance'::public.inquiry_status
    WHERE id = p_inquiry_id;

    INSERT INTO public.audit_logs (
      actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      'system_cron',
      'concierge_fallback_exhausted',
      'inquiries',
      p_inquiry_id,
      'success',
      pg_catalog.jsonb_build_object(
        'inquiry_id', p_inquiry_id,
        'reason', 'All eligible partners declined or expired'
      )
    );

    RETURN FALSE;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.advance_inquiry_queue(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.advance_inquiry_queue(UUID) TO service_role;

-- 8c. decline_proposal: preserves 20260827000000 verbatim +
--     direct non-cascading close for inquiry_domain = 'private_escape'
CREATE OR REPLACE FUNCTION public.decline_proposal(
  p_inquiry_id UUID,
  p_raw_token TEXT,
  p_match_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inquiry public.inquiries;
  v_match_rec RECORD;
  v_latest_resp RECORD;
  v_reason_clean TEXT;
  v_result JSONB;
BEGIN
  v_inquiry := public.validate_and_get_inquiry(p_inquiry_id, p_raw_token);

  IF v_inquiry.status != 'awaiting_visitor'::public.inquiry_status THEN
    RAISE EXCEPTION 'Inquiry is not awaiting visitor response';
  END IF;

  SELECT id, partner_id, status INTO v_match_rec
  FROM public.inquiry_matches
  WHERE id = p_match_id AND inquiry_id = p_inquiry_id
  FOR UPDATE;

  IF v_match_rec.id IS NULL THEN
    RAISE EXCEPTION 'Proposal match not found or access denied';
  END IF;

  IF v_match_rec.status != 'responded'::public.match_status THEN
    RAISE EXCEPTION 'Cannot decline proposal in status %', v_match_rec.status;
  END IF;

  SELECT id, response_type INTO v_latest_resp
  FROM public.partner_responses
  WHERE match_id = p_match_id AND status = 'submitted'::public.partner_response_status
  ORDER BY created_at DESC, id DESC
  LIMIT 1;

  IF v_latest_resp.id IS NULL THEN
    RAISE EXCEPTION 'No active partner proposal found to decline';
  END IF;

  IF v_latest_resp.response_type NOT IN ('accept_as_requested'::public.response_type, 'propose_alternative'::public.response_type) THEN
    IF v_latest_resp.response_type = 'counter_by_visitor'::public.response_type THEN
      RAISE EXCEPTION 'Cannot decline proposal while awaiting partner review of counter-date proposal';
    ELSE
      RAISE EXCEPTION 'Cannot decline proposal with response type %', v_latest_resp.response_type;
    END IF;
  END IF;

  v_reason_clean := NULLIF(btrim(COALESCE(p_reason, '')), '');

  UPDATE public.inquiry_matches
  SET status = 'declined'::public.match_status
  WHERE id = p_match_id;

  UPDATE public.partner_responses
  SET status = 'declined_by_visitor'::public.partner_response_status,
      updated_at = pg_catalog.now()
  WHERE match_id = p_match_id;

  UPDATE public.inquiry_candidates
  SET candidate_status = 'skipped'::public.candidate_status
  WHERE inquiry_id = p_inquiry_id AND partner_id = v_match_rec.partner_id;

  IF v_inquiry.inquiry_domain = 'private_escape' THEN
    -- Direct close without advancing or exposing any other property
    UPDATE public.inquiries
    SET status = 'closed'::public.inquiry_status
    WHERE id = p_inquiry_id;
  ELSE
    UPDATE public.inquiries
    SET status = 'matching'::public.inquiry_status
    WHERE id = p_inquiry_id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    'visitor_anonymous',
    'proposal_declined',
    'inquiry_matches',
    p_match_id,
    'success',
    pg_catalog.jsonb_build_object(
      'action_type', 'decline_candidate',
      'inquiry_id', p_inquiry_id,
      'inquiry_domain', v_inquiry.inquiry_domain,
      'match_id', p_match_id,
      'partner_id', v_match_rec.partner_id,
      'reason_provided', (v_reason_clean IS NOT NULL),
      'result', 'success'
    )
  );

  IF v_inquiry.inquiry_domain <> 'private_escape' THEN
    PERFORM public.advance_inquiry_queue(p_inquiry_id);
  END IF;

  v_result := pg_catalog.jsonb_build_object(
    'success', TRUE,
    'inquiry_id', p_inquiry_id,
    'match_id', p_match_id,
    'status', CASE WHEN v_inquiry.inquiry_domain = 'private_escape' THEN 'closed' ELSE 'declined' END
  );

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.decline_proposal(UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decline_proposal(UUID, TEXT, UUID, TEXT) TO service_role;

-- 8d. confirm_proposal: preserves 20261214020000 verbatim +
--     direct-introduction handoff terminology for private_escape (Correction 5)
CREATE OR REPLACE FUNCTION public.confirm_proposal(
  p_inquiry_id UUID,
  p_raw_token TEXT,
  p_match_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inquiry public.inquiries;
  v_match_rec RECORD;
  v_latest_resp RECORD;
  v_offer_status TEXT;
  v_priv_rec RECORD;
  v_result JSONB;
BEGIN
  v_inquiry := public.validate_and_get_inquiry(p_inquiry_id, p_raw_token);

  IF v_inquiry.inquiry_domain = 'made_in_serbia' AND v_inquiry.made_in_serbia_offer_id IS NOT NULL THEN
    SELECT status INTO v_offer_status
    FROM public.made_in_serbia_offers
    WHERE id = v_inquiry.made_in_serbia_offer_id
    FOR SHARE;

    IF v_offer_status IS NULL OR v_offer_status IN ('cancelled', 'suspended', 'expired') THEN
      RAISE EXCEPTION 'SESSION_CANCELLED: This tasting session was cancelled by the host and cannot be confirmed.';
    END IF;
  END IF;

  IF v_inquiry.inquiry_domain = 'partner_privilege' AND v_inquiry.partner_privilege_id IS NOT NULL THEN
    SELECT id, status, spots_remaining, expires_at
    INTO v_priv_rec
    FROM public.partner_privileges
    WHERE id = v_inquiry.partner_privilege_id
    FOR UPDATE;

    IF v_priv_rec.id IS NULL OR v_priv_rec.status <> 'active' THEN
      RAISE EXCEPTION 'PRIVILEGE_UNAVAILABLE: This private opening is no longer active and cannot be confirmed.';
    END IF;

    IF v_priv_rec.expires_at <= pg_catalog.now() THEN
      UPDATE public.partner_privileges
      SET status = 'expired', updated_at = pg_catalog.now()
      WHERE id = v_priv_rec.id;
      RAISE EXCEPTION 'PRIVILEGE_EXPIRED: This private opening has expired and cannot be confirmed.';
    END IF;

    IF v_priv_rec.spots_remaining <= 0 THEN
      UPDATE public.partner_privileges
      SET status = 'filled', updated_at = pg_catalog.now()
      WHERE id = v_priv_rec.id;
      RAISE EXCEPTION 'PRIVILEGE_FILLED: All spots for this private opening have already been claimed.';
    END IF;
  END IF;

  IF v_inquiry.status != 'awaiting_visitor'::public.inquiry_status THEN
    RAISE EXCEPTION 'Inquiry is not awaiting visitor resolution';
  END IF;

  SELECT id, status, partner_id INTO v_match_rec
  FROM public.inquiry_matches
  WHERE id = p_match_id AND inquiry_id = p_inquiry_id
  FOR UPDATE;

  IF v_match_rec.id IS NULL THEN
    RAISE EXCEPTION 'Proposal not found';
  END IF;

  IF v_match_rec.status = 'selected'::public.match_status THEN
    RAISE EXCEPTION 'Proposal already accepted';
  ELSIF v_match_rec.status != 'responded'::public.match_status THEN
    RAISE EXCEPTION 'Illegal state transition from %', v_match_rec.status;
  END IF;

  SELECT id, response_type, status INTO v_latest_resp
  FROM public.partner_responses
  WHERE match_id = p_match_id AND status = 'submitted'::public.partner_response_status
  ORDER BY created_at DESC, id DESC
  LIMIT 1;

  IF v_latest_resp.id IS NULL THEN
    RAISE EXCEPTION 'No active partner proposal found to confirm';
  END IF;

  IF v_latest_resp.response_type NOT IN ('accept_as_requested'::public.response_type, 'propose_alternative'::public.response_type) THEN
    IF v_latest_resp.response_type = 'counter_by_visitor'::public.response_type THEN
      RAISE EXCEPTION 'Cannot confirm proposal while awaiting partner review of counter-date proposal';
    ELSE
      RAISE EXCEPTION 'Cannot confirm proposal with response type %', v_latest_resp.response_type;
    END IF;
  END IF;

  UPDATE public.inquiry_matches
  SET status = 'selected'::public.match_status
  WHERE id = p_match_id;

  UPDATE public.partner_responses
  SET status = 'accepted_by_visitor'::public.partner_response_status,
      updated_at = pg_catalog.now()
  WHERE match_id = p_match_id;

  UPDATE public.inquiries
  SET status = 'confirmed'::public.inquiry_status
  WHERE id = p_inquiry_id;

  IF v_inquiry.inquiry_domain = 'partner_privilege' AND v_inquiry.partner_privilege_id IS NOT NULL THEN
    UPDATE public.partner_privileges
    SET spots_remaining = GREATEST(0, spots_remaining - 1),
        status = CASE WHEN spots_remaining - 1 <= 0 THEN 'filled' ELSE status END,
        updated_at = pg_catalog.now()
    WHERE id = v_inquiry.partner_privilege_id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    'visitor_anonymous',
    'proposal_confirmed',
    'inquiry_matches',
    p_match_id,
    'success',
    pg_catalog.jsonb_build_object(
      'action_type', 'confirm',
      'inquiry_id', p_inquiry_id,
      'match_id', p_match_id,
      'partner_id', v_match_rec.partner_id,
      'inquiry_domain', v_inquiry.inquiry_domain,
      'partner_privilege_id', v_inquiry.partner_privilege_id,
      'private_escape_offer_id', v_inquiry.private_escape_offer_id,
      'result', 'success'
    )
  );

  IF v_inquiry.inquiry_domain = 'private_escape' THEN
    -- Correction 5: Never imply IDEMO has confirmed a hotel reservation
    v_result := pg_catalog.jsonb_build_object(
      'success', TRUE,
      'inquiry_id', p_inquiry_id,
      'match_id', p_match_id,
      'status', 'confirmed',
      'confirmation_type', 'direct_property_introduction',
      'message', 'Introduction confirmed. Contact the property directly to complete your reservation.'
    );
  ELSE
    v_result := pg_catalog.jsonb_build_object(
      'success', TRUE,
      'inquiry_id', p_inquiry_id,
      'match_id', p_match_id,
      'status', 'confirmed'
    );
  END IF;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_proposal(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_proposal(UUID, TEXT, UUID) TO service_role;

-- 8e. run_operational_watchdog: preserves 20261217050000 verbatim +
--     closes stuck private_escape inquiries instead of escalating to needs_assistance
CREATE OR REPLACE FUNCTION public.run_operational_watchdog()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_lock_acquired BOOLEAN;
  v_stalled_rec RECORD;
  v_stuck_rec RECORD;
  v_failed_notif RECORD;
  v_resolved_count INT := 0;
  v_expired_pr_count INT := 0;
  v_stalled_threshold INTERVAL;
  v_lease_timeout INTERVAL;
  v_retry_delay INTERVAL;
  v_max_retries INT;
  v_next_retry INT;
  v_backoff INTERVAL;
BEGIN
  SELECT pg_catalog.pg_try_advisory_xact_lock(135792468) INTO v_lock_acquired;
  IF NOT v_lock_acquired THEN
    RETURN 0;
  END IF;

  v_stalled_threshold := public.get_system_setting_interval('stalled_inquiry_threshold', INTERVAL '15 minutes');
  v_lease_timeout := public.get_system_setting_interval('processing_lease_timeout', INTERVAL '10 minutes');
  v_retry_delay := public.get_system_setting_interval('notification_retry_delay', INTERVAL '5 minutes');
  v_max_retries := public.get_system_setting_int('notification_max_retries', 3);

  v_resolved_count := v_resolved_count + public.process_expired_offers();

  FOR v_stalled_rec IN
    SELECT i.id, i.public_reference_code
    FROM public.inquiries i
    WHERE i.status = 'matching'::public.inquiry_status
      AND NOT EXISTS (
        SELECT 1 FROM public.inquiry_matches m
        WHERE m.inquiry_id = i.id
          AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
      )
      AND EXISTS (
        SELECT 1 FROM public.inquiry_candidates c
        WHERE c.inquiry_id = i.id
          AND c.candidate_status = 'queued'::public.candidate_status
      )
      AND i.created_at < pg_catalog.now() - v_stalled_threshold
  LOOP
    INSERT INTO public.audit_logs (
      actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      'system_cron', 'watchdog_stalled_inquiry_detected', 'inquiries', v_stalled_rec.id, 'success',
      pg_catalog.jsonb_build_object(
        'public_reference_code', v_stalled_rec.public_reference_code,
        'message', 'Inquiry was found in matching status with no active offer but queued candidates remain. Attempting recovery.'
      )
    );
    PERFORM public.advance_inquiry_queue(v_stalled_rec.id);
    v_resolved_count := v_resolved_count + 1;
  END LOOP;

  FOR v_stuck_rec IN
    SELECT i.id, i.public_reference_code, i.inquiry_domain
    FROM public.inquiries i
    WHERE i.status = 'matching'::public.inquiry_status
      AND NOT EXISTS (
        SELECT 1 FROM public.inquiry_matches m
        WHERE m.inquiry_id = i.id
          AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.inquiry_candidates c
        WHERE c.inquiry_id = i.id
          AND c.candidate_status IN ('queued'::public.candidate_status, 'offered'::public.candidate_status)
      )
  LOOP
    IF v_stuck_rec.inquiry_domain = 'private_escape' THEN
      UPDATE public.inquiries
      SET status = 'closed'::public.inquiry_status
      WHERE id = v_stuck_rec.id;

      INSERT INTO public.audit_logs (
        actor_role, action, resource_type, resource_id, result, safe_metadata
      ) VALUES (
        'system_cron', 'private_escape_watchdog_closed', 'inquiries', v_stuck_rec.id, 'success',
        pg_catalog.jsonb_build_object(
          'public_reference_code', v_stuck_rec.public_reference_code,
          'inquiry_domain', 'private_escape',
          'message', 'Private escape inquiry closed without cascading after partner offer expired or became unavailable.'
        )
      );
    ELSE
      UPDATE public.inquiries
      SET status = 'needs_assistance'::public.inquiry_status
      WHERE id = v_stuck_rec.id;

      INSERT INTO public.audit_logs (
        actor_role, action, resource_type, resource_id, result, safe_metadata
      ) VALUES (
        'system_cron', 'watchdog_failed_advancement_fallback', 'inquiries', v_stuck_rec.id, 'success',
        pg_catalog.jsonb_build_object(
          'public_reference_code', v_stuck_rec.public_reference_code,
          'message', 'Inquiry has matching status but zero queued/offered candidates and no active offer. Escalated.'
        )
      );
    END IF;
    v_resolved_count := v_resolved_count + 1;
  END LOOP;

  FOR v_failed_notif IN
    SELECT n.id, n.retry_count, n.max_retries, n.recipient_type, n.recipient_id, n.channel
    FROM public.notification_outbox n
    WHERE n.status = 'processing'
      AND n.updated_at < pg_catalog.now() - v_lease_timeout
  LOOP
    v_next_retry := v_failed_notif.retry_count + 1;
    IF v_next_retry >= v_failed_notif.max_retries THEN
      UPDATE public.notification_outbox
      SET status = 'permanently_failed',
          retry_count = v_next_retry,
          last_error_code = 'LEASE_EXPIRED_TERMINAL',
          last_error = 'Processing lease expired and retry limit reached.',
          updated_at = pg_catalog.now()
      WHERE id = v_failed_notif.id;

      INSERT INTO public.audit_logs (
        actor_role, action, resource_type, resource_id, result, safe_metadata
      ) VALUES (
        'system_cron', 'watchdog_notification_exhausted_alert', 'notification_outbox', v_failed_notif.id, 'success',
        pg_catalog.jsonb_build_object(
          'recipient_type', v_failed_notif.recipient_type,
          'recipient_id', v_failed_notif.recipient_id,
          'channel', v_failed_notif.channel,
          'message', 'Notification processing lease expired and retry limit reached.'
        )
      );
    ELSE
      v_backoff := v_next_retry * v_retry_delay;
      UPDATE public.notification_outbox
      SET status = 'failed',
          retry_count = v_next_retry,
          scheduled_at = pg_catalog.now() + v_backoff,
          last_error_code = 'LEASE_EXPIRED_RETRY',
          last_error = 'Processing lease expired. Scheduled for retry.',
          updated_at = pg_catalog.now()
      WHERE id = v_failed_notif.id;
    END IF;
    v_resolved_count := v_resolved_count + 1;
  END LOOP;

  FOR v_failed_notif IN
    SELECT n.id, n.recipient_type, n.recipient_id, n.channel
    FROM public.notification_outbox n
    WHERE n.status = 'failed'
      AND n.retry_count >= n.max_retries
      AND NOT EXISTS (
        SELECT 1 FROM public.audit_logs a
        WHERE a.action = 'watchdog_notification_exhausted_alert'
          AND a.resource_id = n.id
      )
  LOOP
    UPDATE public.notification_outbox
    SET status = 'permanently_failed',
        last_error_code = 'RETRY_LIMIT_EXHAUSTED',
        updated_at = pg_catalog.now()
    WHERE id = v_failed_notif.id;

    INSERT INTO public.audit_logs (
      actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      'system_cron', 'watchdog_notification_exhausted_alert', 'notification_outbox', v_failed_notif.id, 'success',
      pg_catalog.jsonb_build_object(
        'recipient_type', v_failed_notif.recipient_type,
        'recipient_id', v_failed_notif.recipient_id,
        'channel', v_failed_notif.channel,
        'message', 'Notification retry limit exhausted.'
      )
    );
    v_resolved_count := v_resolved_count + 1;
  END LOOP;

  UPDATE public.personal_requests
  SET status = 'expired',
      updated_at = pg_catalog.now()
  WHERE status IN ('open', 'proposals_full')
    AND expires_at <= pg_catalog.now();
  GET DIAGNOSTICS v_expired_pr_count = ROW_COUNT;

  IF v_expired_pr_count > 0 THEN
    UPDATE public.personal_request_proposals prp
    SET status = 'expired',
        updated_at = pg_catalog.now()
    FROM public.personal_requests pr
    WHERE prp.personal_request_id = pr.id
      AND pr.status = 'expired'
      AND prp.status = 'submitted';

    v_resolved_count := v_resolved_count + v_expired_pr_count;
  END IF;

  RETURN v_resolved_count;
END;
$$;

REVOKE ALL ON FUNCTION public.run_operational_watchdog() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_operational_watchdog() TO service_role;

-- 8f. get_partner_opportunities_secure: preserves 20261217040300 (Part A1/A3)
--     verbatim + projects immutable private_escape snapshot context for hotel partner.
--     Part A1 Visitor Privacy Invariant strictly preserved (ZERO email/phone).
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
  v_must_change BOOLEAN;
BEGIN
  SELECT must_change_pin INTO v_must_change FROM public.partners WHERE id = p_partner_id;
  IF v_must_change IS TRUE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'code', 'PIN_CHANGE_REQUIRED',
      'message', 'You must replace your temporary PIN before continuing.'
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
         AND i.status IN (
           'awaiting_visitor'::public.inquiry_status,
           'confirmed'::public.inquiry_status,
           'in_progress'::public.inquiry_status
         ))
        OR (m.status = 'responded'::public.match_status
            AND i.status = 'awaiting_visitor'::public.inquiry_status)
      );

  ELSE -- 'history'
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

REVOKE ALL ON FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
