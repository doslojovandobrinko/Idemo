-- =============================================================================
-- ROLLBACK: 20261221020000_private_escapes_direct_publication.sql
-- =============================================================================
-- Reverts direct-publication reconciliation cleanly and restores foundation
-- status/review constraints. Any directly published offers are safely paused
-- to `'draft'` before re-applying foundation constraints so rollback cannot
-- fail on existing rows.
-- =============================================================================

BEGIN;

-- Move directly published offers back to 'draft' before restoring foundation constraint
UPDATE public.private_escape_offers
SET status = 'draft'
WHERE status = 'published';

ALTER TABLE public.private_escape_offers
  DROP CONSTRAINT IF EXISTS peo_direct_publication_integrity_chk;

ALTER TABLE public.private_escape_offers
  DROP CONSTRAINT IF EXISTS peo_studio_moderation_state_chk;

ALTER TABLE public.private_escape_offers
  DROP CONSTRAINT IF EXISTS peo_status_chk;

ALTER TABLE public.private_escape_offers
  ADD CONSTRAINT peo_status_chk
  CHECK (status IN ('draft', 'pending_approval', 'approved', 'paused', 'archived'));

ALTER TABLE public.private_escape_offers
  ADD CONSTRAINT peo_approved_requires_studio_review_chk
  CHECK (
    status <> 'approved'
    OR (
      pricing_credibility_verified = TRUE
      AND reviewed_by IS NOT NULL
      AND reviewed_at IS NOT NULL
    )
  );

DROP INDEX IF EXISTS public.idx_peo_country_status_window;
CREATE INDEX idx_peo_country_status_window
  ON public.private_escape_offers (country_code, status, publication_start_at, publication_end_at);

ALTER TABLE public.private_escape_offers
  DROP COLUMN IF EXISTS studio_moderation_reason,
  DROP COLUMN IF EXISTS studio_moderated_at,
  DROP COLUMN IF EXISTS studio_moderated_by,
  DROP COLUMN IF EXISTS studio_moderation_state,
  DROP COLUMN IF EXISTS published_at;

-- Restore foundation create_private_escape_inquiry (removes studio_moderation_state reference)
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

  IF ((v_offer.regular_price_minor - v_offer.preferential_price_minor)::NUMERIC * 5::NUMERIC) < v_offer.regular_price_minor::NUMERIC
     OR ((v_offer.regular_price_minor - v_offer.preferential_price_minor)::NUMERIC * 5::NUMERIC) > (v_offer.regular_price_minor::NUMERIC * 4::NUMERIC) THEN
    RAISE EXCEPTION 'Offer commercial discount is outside permitted bounds.' USING ERRCODE = '22000';
  END IF;

  SELECT COALESCE(private_escapes_enabled, FALSE)
  INTO v_country_enabled
  FROM public.countries
  WHERE code = v_offer.country_code;

  IF NOT COALESCE(v_country_enabled, FALSE) THEN
    RAISE EXCEPTION 'Private Escapes is not currently active in this country.' USING ERRCODE = '22000';
  END IF;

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

  SELECT value INTO v_sla_setting
  FROM public.system_settings
  WHERE key = 'private_escapes_partner_sla_hours'
  LIMIT 1;

  IF v_sla_setting IS NOT NULL AND btrim(v_sla_setting) ~ '^[0-9]+$' THEN
    v_sla_hours := GREATEST(1, LEAST(72, btrim(v_sla_setting)::INTEGER));
  END IF;
  v_expires_at := pg_catalog.now() + make_interval(hours => v_sla_hours);

  v_visitor_auth_id := COALESCE(p_visitor_auth_user_id, auth.uid());
  v_public_ref := public.generate_reference_code();
  v_raw_token := 'idm_rc_' || replace(gen_random_uuid()::TEXT, '-', '');
  v_token_hash := encode(pg_catalog.sha256(v_raw_token::BYTEA), 'hex');

  BEGIN
    INSERT INTO public.inquiries (
      recommendation_id, visitor_auth_user_id, status, visitor_notes,
      preferred_language_id, service_area_id, requested_start_at, requested_end_at,
      public_reference_code, recovery_token_hash, recovery_token_expires_at,
      client_request_id, inquiry_domain, private_escape_offer_id, party_size, country_code
    ) VALUES (
      NULL, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
      p_preferred_language_id, NULL, p_requested_start_at, p_requested_end_at,
      v_public_ref, v_token_hash, pg_catalog.now() + INTERVAL '30 days',
      p_client_request_id, 'private_escape', v_offer.id, v_party_size, v_offer.country_code
    )
    RETURNING id INTO v_inquiry_id;
  EXCEPTION WHEN unique_violation THEN
    IF p_client_request_id IS NOT NULL THEN
      SELECT id, public_reference_code INTO v_existing_id, v_existing_ref
      FROM public.inquiries WHERE client_request_id = p_client_request_id;
      SELECT count(*) INTO v_existing_count
      FROM public.inquiry_candidates WHERE inquiry_id = v_existing_id;
      RETURN pg_catalog.jsonb_build_object(
        'inquiry_id', v_existing_id, 'public_reference_code', v_existing_ref,
        'is_duplicate', TRUE, 'candidates_count', v_existing_count, 'inquiry_domain', 'private_escape'
      );
    ELSE
      RAISE;
    END IF;
  END;

  INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
  VALUES (v_inquiry_id, btrim(p_visitor_name), NULLIF(btrim(COALESCE(p_email, '')), ''), NULLIF(btrim(COALESCE(p_phone_number, '')), ''));

  INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
  VALUES (v_inquiry_id, btrim(p_consent_text_version), btrim(p_consent_purpose), btrim(p_consent_channel));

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
    v_inquiry_id, v_offer.id, v_offer.partner_id, v_offer.public_code, v_offer.country_code, v_offer.region_code,
    v_offer.experience_category, v_offer.duration_nights, v_offer.day_spa_access_duration_minutes, v_offer.day_spa_access_label,
    v_offer.occupancy_adults, v_offer.occupancy_children, p_requested_adults, p_requested_children,
    v_offer.board_basis, v_offer.inclusions, v_offer.stay_window_start, v_offer.stay_window_end, v_offer.availability_pattern,
    v_offer.discount_percent, v_offer.currency_code, v_offer.regular_price_minor, v_offer.preferential_price_minor,
    v_offer.monetary_saving_minor, v_offer.mandatory_charges_summary, v_offer.cancellation_conditions,
    v_partner.name, v_profile.intro_published, v_profile.hospitality_profile_published,
    v_offer.internal_hotel_ref, v_effective_phone, v_effective_email, v_effective_website, v_effective_instructions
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

NOTIFY pgrst, 'reload schema';

COMMIT;
