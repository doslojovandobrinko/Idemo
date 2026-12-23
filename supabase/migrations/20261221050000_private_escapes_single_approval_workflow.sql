-- =============================================================================
-- IDEMO — PRIVATE ESCAPES: SINGLE APPROVAL & INSTANT PUBLICATION WORKFLOW
-- =============================================================================
-- Creator-Authorised Workflow Correction (Governance 1.2 Amendment)
--
-- Scope:
--   1. Studio -> Partners -> Lifecycle & Verification -> Grant Access to Private
--      Escapes (partners.can_publish_private_escapes = TRUE on active partner)
--      is the single explicit Studio authorisation for a hospitality partner.
--   2. Expands partner_profile_content.hospitality_verification_status CHECK
--      constraint to include 'profile_complete' (server-validated complete
--      hospitality profile without fabricating human verification records).
--   3. Idempotently guarantees direct-publication offer columns/constraints on
--      public.private_escape_offers (published_at, studio_moderation_state,
--      status='published') while preserving 20%-80% unrounded discount bounds
--      and Studio suspension/withdrawal locks.
--   4. Updates public.create_private_escape_inquiry,
--      public.set_partner_hospitality_verification_secure, and
--      public.review_partner_profile_secure (exact signatures preserved — zero
--      overloads) to accept hospitality_verification_status IN
--      ('profile_complete', 'verified') while preserving explicit Studio
--      suspension authority and country activation gating.
--   5. Safe conditional migration for existing active permitted partners (e.g.
--      UNO1) whose hospitality_profile_draft was already submitted
--      ('pending_review') AND passes full completeness/correctness validation:
--      preserves all entered data, promotes validated draft to
--      hospitality_profile_published, sets status = 'profile_complete', NEVER
--      fabricates reviewed_by/reviewed_at, NEVER approves incomplete profiles,
--      and NEVER overrides 'suspended' moderation restrictions.
--   6. Preserves RLS and least-privilege grants; NEVER auto-activates any
--      country (countries.private_escapes_enabled remains untouched).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Extend hospitality_verification_status CHECK constraint with 'profile_complete'
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.partner_profile_content'::regclass
      AND conname = 'partner_profile_content_hospitality_verif_chk'
  ) THEN
    ALTER TABLE public.partner_profile_content
      DROP CONSTRAINT partner_profile_content_hospitality_verif_chk;
  END IF;

  ALTER TABLE public.partner_profile_content
    ADD CONSTRAINT partner_profile_content_hospitality_verif_chk
    CHECK (
      hospitality_verification_status IN (
        'not_applicable',
        'pending_review',
        'profile_complete',
        'verified',
        'suspended'
      )
    );
END $$;

COMMENT ON COLUMN public.partner_profile_content.hospitality_profile_published IS
  'Server-validated hospitality profile snapshot for an explicitly authorised partner (partners.can_publish_private_escapes = TRUE), revealed privately only at Stage 3/4 handshake. Cleared immediately on Studio suspension.';

-- -----------------------------------------------------------------------------
-- 2. Idempotently ensure direct-publication columns & constraints on
--    public.private_escape_offers (no fabricated human review records)
-- -----------------------------------------------------------------------------

ALTER TABLE public.private_escape_offers
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS studio_moderation_state TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS studio_moderated_by UUID NULL,
  ADD COLUMN IF NOT EXISTS studio_moderated_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS studio_moderation_reason TEXT NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.private_escape_offers'::regclass
      AND conname = 'peo_approved_requires_studio_review_chk'
  ) THEN
    ALTER TABLE public.private_escape_offers
      DROP CONSTRAINT peo_approved_requires_studio_review_chk;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.private_escape_offers'::regclass
      AND conname = 'peo_status_chk'
  ) THEN
    ALTER TABLE public.private_escape_offers
      DROP CONSTRAINT peo_status_chk;
  END IF;

  ALTER TABLE public.private_escape_offers
    ADD CONSTRAINT peo_status_chk
    CHECK (status IN ('draft', 'pending_approval', 'published', 'approved', 'paused', 'archived'));

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.private_escape_offers'::regclass
      AND conname = 'peo_studio_moderation_state_chk'
  ) THEN
    ALTER TABLE public.private_escape_offers
      ADD CONSTRAINT peo_studio_moderation_state_chk
      CHECK (studio_moderation_state IN ('none', 'suspended_by_studio', 'withdrawn_by_studio'));
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 3. Update public.create_private_escape_inquiry (exact 15-param signature)
--    - Supports directly published ('published') & legacy ('approved') offers
--      with studio_moderation_state = 'none'
--    - Enforces country activation (countries.private_escapes_enabled = TRUE)
--    - Enforces active partner + can_publish_private_escapes = TRUE + country match
--    - Enforces hospitality_verification_status IN ('profile_complete', 'verified')
--      AND hospitality_profile_published IS NOT NULL (rejects suspended/incomplete)
--    - Preserves exact 20%-80% unrounded discount bounds & immutable snapshot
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
  v_effective_intro TEXT;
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

  IF v_offer.status NOT IN ('published', 'approved')
     OR COALESCE(v_offer.studio_moderation_state, 'none') <> 'none' THEN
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

  -- 4. Verify country activation flag (default FALSE until explicit SuperAdmin activation)
  SELECT COALESCE(private_escapes_enabled, FALSE)
  INTO v_country_enabled
  FROM public.countries
  WHERE code = v_offer.country_code;

  IF NOT COALESCE(v_country_enabled, FALSE) THEN
    RAISE EXCEPTION 'Private Escapes is not currently active in this country.' USING ERRCODE = '22000';
  END IF;

  -- 5. Verify originating hospitality partner (single Studio authorisation) & complete hospitality profile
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
     OR v_profile.hospitality_verification_status NOT IN ('profile_complete', 'verified')
     OR v_profile.hospitality_profile_published IS NULL THEN
    RAISE EXCEPTION 'This hospitality property profile is not currently complete and active for private escapes.' USING ERRCODE = '22000';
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

  -- Resolve validated published hospitality contact fields
  v_effective_phone := COALESCE(
    NULLIF(btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_phone', '')), ''),
    NULLIF(btrim(COALESCE(v_profile.published_contact_phone, '')), ''),
    NULLIF(btrim(COALESCE(v_profile.draft_contact_phone, '')), '')
  );
  v_effective_email := COALESCE(
    NULLIF(btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_email', '')), ''),
    NULLIF(btrim(COALESCE(v_profile.published_contact_email, '')), ''),
    NULLIF(btrim(COALESCE(v_profile.draft_contact_email, '')), '')
  );
  v_effective_website := NULLIF(btrim(COALESCE(v_profile.hospitality_profile_published->>'official_website', '')), '');
  v_effective_instructions := NULLIF(btrim(COALESCE(v_profile.hospitality_profile_published->>'reservation_instructions', '')), '');
  v_effective_intro := COALESCE(
    NULLIF(btrim(COALESCE(v_profile.intro_published, '')), ''),
    NULLIF(btrim(COALESCE(v_profile.intro_draft, '')), ''),
    v_partner.name
  );

  -- Capture IMMUTABLE historical commercial & hospitality profile snapshot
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
    v_effective_intro,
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
-- 4. Update public.set_partner_hospitality_verification_secure (exact signature)
--    Preserves explicit Studio Admin moderation (suspend / restore / verify)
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
  IF p_status NOT IN ('not_applicable', 'pending_review', 'profile_complete', 'verified', 'suspended') THEN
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

  IF p_status IN ('profile_complete', 'verified') THEN
    v_draft := COALESCE(v_record.hospitality_profile_draft, v_record.hospitality_profile_published);
    IF v_draft IS NULL OR jsonb_typeof(v_draft) <> 'object' THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'HOSPITALITY_PROFILE_REQUIRED',
        'message', 'Hospitality profile draft is required.'
      );
    END IF;

    v_prop_cat := NULLIF(btrim(COALESCE(v_draft->>'property_category', '')), '');
    IF v_prop_cat IS NULL OR v_prop_cat NOT IN (
      'luxury_hotel', 'boutique_hotel', 'spa_wellness', 'thermal_resort', 'mountain_resort', 'coastal_resort'
    ) THEN
      RETURN pg_catalog.jsonb_build_object(
        'success', FALSE,
        'error', 'INVALID_PROPERTY_CATEGORY',
        'message', 'Valid property_category is required.'
      );
    END IF;

    v_res_phone := COALESCE(
      NULLIF(btrim(COALESCE(v_draft->>'reservation_phone', '')), ''),
      v_record.published_contact_phone,
      v_record.draft_contact_phone
    );
    v_res_email := COALESCE(
      NULLIF(btrim(COALESCE(v_draft->>'reservation_email', '')), ''),
      v_record.published_contact_email,
      v_record.draft_contact_email
    );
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
        hospitality_verification_status = p_status,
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
-- 5. Update public.review_partner_profile_secure ('unpublish' also suspends
--    'profile_complete' hospitality profiles so unpublished partners never
--    retain active hospitality disclosure)
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  v_proc REGPROCEDURE;
  v_src TEXT;
BEGIN
  v_proc := to_regprocedure('public.review_partner_profile_secure(uuid,uuid,text,text)');
  IF v_proc IS NOT NULL THEN
    SELECT pg_get_functiondef(v_proc) INTO v_src;
    IF v_src IS NOT NULL
       AND position('WHEN hospitality_verification_status = ''verified'' THEN ''suspended''' IN v_src) > 0 THEN
      v_src := replace(
        v_src,
        'WHEN hospitality_verification_status = ''verified'' THEN ''suspended''',
        'WHEN hospitality_verification_status IN (''profile_complete'', ''verified'') THEN ''suspended'''
      );
      EXECUTE v_src;
    END IF;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 6. Least-privilege service_role grants on partner_profile_content
--    (Preserves RLS enabled; ZERO privileges granted to PUBLIC/anon/authenticated)
-- -----------------------------------------------------------------------------

ALTER TABLE public.partner_profile_content ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.partner_profile_content TO service_role;

-- -----------------------------------------------------------------------------
-- 7. Existing Partner Safe Conditional Migration (e.g. UNO1)
--    ONLY promotes existing 'pending_review' rows where:
--      - partner is active AND explicitly authorised (can_publish_private_escapes = TRUE)
--      - hospitality_profile_draft already exists and passes completeness &
--        correctness validation (valid property_category, >= 1 valid contact
--        channel, optional https:// website, <= 4 photo paths)
--    NEVER approves incomplete profiles.
--    NEVER overrides 'suspended' moderation restrictions.
--    NEVER fabricates reviewed_by or reviewed_at human verification fields.
--    NEVER modifies countries.private_escapes_enabled.
-- -----------------------------------------------------------------------------

UPDATE public.partner_profile_content AS ppc
SET
  hospitality_profile_published = ppc.hospitality_profile_draft,
  hospitality_verification_status = 'profile_complete',
  updated_at = pg_catalog.now()
FROM public.partners AS p
WHERE p.id = ppc.partner_id
  AND p.status = 'active'::public.partner_status
  AND COALESCE(p.can_publish_private_escapes, FALSE) = TRUE
  AND ppc.hospitality_verification_status = 'pending_review'
  AND ppc.hospitality_profile_draft IS NOT NULL
  AND jsonb_typeof(ppc.hospitality_profile_draft) = 'object'
  AND NULLIF(btrim(COALESCE(ppc.hospitality_profile_draft->>'property_category', '')), '') IN (
    'luxury_hotel',
    'boutique_hotel',
    'spa_wellness',
    'thermal_resort',
    'mountain_resort',
    'coastal_resort'
  )
  AND (
    NULLIF(btrim(COALESCE(ppc.hospitality_profile_draft->>'reservation_phone', '')), '') IS NOT NULL
    OR NULLIF(btrim(COALESCE(ppc.hospitality_profile_draft->>'reservation_email', '')), '') IS NOT NULL
    OR NULLIF(btrim(COALESCE(ppc.published_contact_phone, '')), '') IS NOT NULL
    OR NULLIF(btrim(COALESCE(ppc.published_contact_email, '')), '') IS NOT NULL
    OR NULLIF(btrim(COALESCE(ppc.draft_contact_phone, '')), '') IS NOT NULL
    OR NULLIF(btrim(COALESCE(ppc.draft_contact_email, '')), '') IS NOT NULL
  )
  AND (
    NULLIF(btrim(COALESCE(ppc.hospitality_profile_draft->>'official_website', '')), '') IS NULL
    OR btrim(ppc.hospitality_profile_draft->>'official_website') ~* '^https://[^[:space:]<>"]{4,240}$'
  )
  AND (
    ppc.hospitality_profile_draft->'property_photo_paths' IS NULL
    OR (
      jsonb_typeof(ppc.hospitality_profile_draft->'property_photo_paths') = 'array'
      AND jsonb_array_length(ppc.hospitality_profile_draft->'property_photo_paths') <= 4
    )
  );

COMMIT;
