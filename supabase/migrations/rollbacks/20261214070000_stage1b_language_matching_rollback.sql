-- =============================================================================
-- IDEMO OPTION D REFINED — STAGE 1B INDEPENDENT OPERATIONAL ROLLBACK
-- Rollback for: supabase/migrations/20261214070000_stage1b_language_matching.sql
--
-- SAFETY & COORDINATION GUARANTEE:
--   - Rolls back ONLY Stage 1B language matching additions while PRESERVING
--     100% of Stage 1A (20261214060000) geographical service-area hardening,
--     blanket capability-array protection, and mandatory specialist enforcement.
--   - NON-DESTRUCTIVE: Preserves public.languages (including 'en-test' and
--     seeded canonical rows), public.partner_languages, and
--     public.partner_profile_content.published_languages so zero partner or
--     language records are lost.
--   - Restores public.review_partner_profile_secure to its 20261203040000 baseline.
--   - To roll back Stage 1A as well, run
--     supabase/migrations/rollbacks/20261214060000_stage1_specialist_routing_hardening_rollback.sql
--     AFTER this rollback.
-- =============================================================================

-- 1. Drop Stage 1B helper & operational audit RPCs
DROP FUNCTION IF EXISTS public.studio_audit_partner_language_readiness(TEXT);
DROP FUNCTION IF EXISTS public.sync_partner_languages_from_published_passport(UUID);
DROP FUNCTION IF EXISTS public.normalize_partner_language_code(TEXT);

-- 2. Restore public.review_partner_profile_secure to 20261203040000 baseline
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
  v_released_count INTEGER := 0;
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
      review_status = 'approved',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      content_version = v_record.content_version + 1,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'approved',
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

-- 3. Restore public.create_public_inquiry to exact Stage 1A (20261214060000)
--    Preserves 100% of Stage 1A geographical routing, controlled exceptions,
--    full itinerary coverage (Rec 91/94), active partner lifecycle enforcement, and specialist capability hardening.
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
RETURNS JSONB AS $$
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
    v_effective_country_code VARCHAR(8) := 'RS';
    v_client_service_area_overridden BOOLEAN := FALSE;
    v_missing_authoritative_service_area BOOLEAN := FALSE;
    v_is_multi_region_or_transfer BOOLEAN := FALSE;
    v_exclusive_partner_id UUID := NULL;
    v_is_proprietary BOOLEAN := FALSE;
    v_offer public.made_in_serbia_offers%ROWTYPE;
    v_priv public.partner_privileges%ROWTYPE;
    v_resolved_rec_id UUID := p_recommendation_id;
    v_resolved_start_at TIMESTAMP WITH TIME ZONE := p_requested_start_at;
    v_resolved_end_at TIMESTAMP WITH TIME ZONE := p_requested_end_at;
    v_partner_active BOOLEAN := FALSE;
    v_partner_priv_allowed BOOLEAN := FALSE;
    v_cap_verified BOOLEAN := FALSE;
    v_role_verified BOOLEAN := FALSE;
    v_timeout_setting TEXT;
    v_mis_timeout INTERVAL := INTERVAL '12 hours';
BEGIN
    IF p_client_request_id IS NOT NULL THEN
        SELECT id, public_reference_code INTO v_existing_id, v_existing_ref
        FROM public.inquiries
        WHERE client_request_id = p_client_request_id;

        IF v_existing_id IS NOT NULL THEN
            SELECT count(*) INTO v_existing_count
            FROM public.inquiry_candidates
            WHERE inquiry_id = v_existing_id;

            RETURN jsonb_build_object(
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

    v_visitor_notes_clean := trim(p_visitor_notes);
    IF v_visitor_notes_clean IS NULL OR length(v_visitor_notes_clean) = 0 THEN
        RAISE EXCEPTION 'Visitor notes cannot be empty.' USING ERRCODE = '22000';
    END IF;

    IF p_email IS NULL AND p_phone_number IS NULL THEN
        RAISE EXCEPTION 'Either email or phone number must be provided.' USING ERRCODE = '22000';
    END IF;

    v_visitor_auth_id := COALESCE(p_visitor_auth_user_id, auth.uid());
    v_public_ref := public.generate_reference_code();
    v_raw_token := 'idm_rc_' || replace(gen_random_uuid()::text, '-', '');
    v_token_hash := encode(sha256(v_raw_token::bytea), 'hex');

    IF p_partner_privilege_id IS NOT NULL THEN
        SELECT * INTO v_priv FROM public.partner_privileges WHERE id = p_partner_privilege_id FOR SHARE;
        IF v_priv.id IS NULL THEN RAISE EXCEPTION 'Selected private opening was not found.' USING ERRCODE = '22000'; END IF;
        IF v_priv.status <> 'active' THEN RAISE EXCEPTION 'This private opening is no longer active.' USING ERRCODE = '22000'; END IF;
        IF v_priv.expires_at <= NOW() THEN RAISE EXCEPTION 'This private opening has expired.' USING ERRCODE = '22000'; END IF;
        IF v_priv.spots_remaining <= 0 THEN RAISE EXCEPTION 'All spots for this private opening have already been claimed.' USING ERRCODE = '22000'; END IF;

        SELECT (status = 'active'::public.partner_status), COALESCE(can_publish_privileges, FALSE)
        INTO v_partner_active, v_partner_priv_allowed
        FROM public.partners WHERE id = v_priv.partner_id;
        IF NOT (COALESCE(v_partner_active, FALSE) AND COALESCE(v_partner_priv_allowed, FALSE)) THEN
            RAISE EXCEPTION 'This partner is not currently active for private openings.' USING ERRCODE = '22000';
        END IF;

        v_expires_at := LEAST(NOW() + INTERVAL '4 hours', v_priv.expires_at);
        v_resolved_rec_id := COALESCE(p_recommendation_id, v_priv.recommendation_id);

        INSERT INTO public.inquiries (
            recommendation_id, visitor_auth_user_id, status, visitor_notes,
            preferred_language_id, service_area_id, requested_start_at, requested_end_at,
            public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
            inquiry_domain, partner_privilege_id, party_size, country_code
        ) VALUES (
            v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
            p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
            v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
            'partner_privilege', v_priv.id, p_party_size, COALESCE(v_priv.country_code, 'RS')
        ) RETURNING id INTO v_inquiry_id;

        INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
        VALUES (v_inquiry_id, trim(p_visitor_name), trim(p_email), trim(p_phone_number));
        INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
        VALUES (v_inquiry_id, trim(p_consent_text_version), trim(p_consent_purpose), trim(p_consent_channel));
        INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
        VALUES (v_inquiry_id, v_priv.partner_id, 1, 'offered'::public.candidate_status);
        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_priv.partner_id, 'offered'::public.match_status, NOW(), v_expires_at)
        RETURNING id INTO v_match_id;
        UPDATE public.inquiries SET status = 'matching'::public.inquiry_status WHERE id = v_inquiry_id;

        RETURN jsonb_build_object(
            'inquiry_id', v_inquiry_id, 'public_reference_code', v_public_ref,
            'raw_recovery_token', v_raw_token, 'candidates_count', 1,
            'first_partner_id', v_priv.partner_id, 'first_match_id', v_match_id,
            'expires_at', v_expires_at, 'inquiry_domain', 'partner_privilege',
            'partner_privilege_id', v_priv.id, 'country_code', v_priv.country_code
        );
    END IF;

    IF p_made_in_serbia_offer_id IS NOT NULL THEN
        SELECT * INTO v_offer FROM public.made_in_serbia_offers WHERE id = p_made_in_serbia_offer_id FOR SHARE;
        IF v_offer.id IS NULL THEN RAISE EXCEPTION 'Selected tasting session was not found.' USING ERRCODE = '22000'; END IF;
        IF v_offer.status <> 'published' THEN RAISE EXCEPTION 'This tasting session is no longer open for requests.' USING ERRCODE = '22000'; END IF;
        IF v_offer.request_deadline <= (NOW() + INTERVAL '30 minutes') THEN RAISE EXCEPTION 'The request deadline for this tasting session has passed.' USING ERRCODE = '22000'; END IF;
        IF p_party_size IS NULL OR p_party_size < v_offer.min_guests OR p_party_size > v_offer.max_guests THEN
            RAISE EXCEPTION 'Party size must be between % and % guests for this session.', v_offer.min_guests, v_offer.max_guests USING ERRCODE = '22000';
        END IF;

        SELECT EXISTS (SELECT 1 FROM public.partners WHERE id = v_offer.partner_id AND status = 'active'::public.partner_status) INTO v_partner_active;
        SELECT EXISTS (SELECT 1 FROM public.partner_made_in_serbia_capabilities WHERE partner_id = v_offer.partner_id AND role = 'tasting_host' AND is_enabled = TRUE AND verification_status = 'verified') INTO v_cap_verified;
        SELECT EXISTS (SELECT 1 FROM public.partner_made_in_serbia_product_roles WHERE id = v_offer.product_role_id AND partner_id = v_offer.partner_id AND product_id = v_offer.product_id AND role = 'tasting_host' AND verification_status = 'verified') INTO v_role_verified;
        IF NOT (v_partner_active AND v_cap_verified AND v_role_verified) THEN
            RAISE EXCEPTION 'This tasting host is currently awaiting Studio verification.' USING ERRCODE = '22000';
        END IF;

        v_expires_at := LEAST(NOW() + v_mis_timeout, v_offer.request_deadline);
        v_resolved_start_at := v_offer.starts_at;
        v_resolved_end_at := v_offer.ends_at;
        v_resolved_rec_id := COALESCE(p_recommendation_id, (SELECT primary_recommendation_id FROM public.made_in_serbia_products WHERE id = v_offer.product_id));
        SELECT COALESCE(country_code, 'RS') INTO v_effective_country_code FROM public.made_in_serbia_products WHERE id = v_offer.product_id;

        INSERT INTO public.inquiries (
            recommendation_id, visitor_auth_user_id, status, visitor_notes,
            preferred_language_id, service_area_id, requested_start_at, requested_end_at,
            public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
            inquiry_domain, made_in_serbia_offer_id, party_size, country_code
        ) VALUES (
            v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
            p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
            v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
            'made_in_serbia', v_offer.id, p_party_size, COALESCE(v_effective_country_code, 'RS')
        ) RETURNING id INTO v_inquiry_id;

        INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
        VALUES (v_inquiry_id, trim(p_visitor_name), trim(p_email), trim(p_phone_number));
        INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
        VALUES (v_inquiry_id, trim(p_consent_text_version), trim(p_consent_purpose), trim(p_consent_channel));
        INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
        VALUES (v_inquiry_id, v_offer.partner_id, 1, 'offered'::public.candidate_status);
        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_offer.partner_id, 'offered'::public.match_status, NOW(), v_expires_at)
        RETURNING id INTO v_match_id;
        UPDATE public.inquiries SET status = 'matching'::public.inquiry_status WHERE id = v_inquiry_id;

        RETURN jsonb_build_object(
            'inquiry_id', v_inquiry_id, 'public_reference_code', v_public_ref,
            'raw_recovery_token', v_raw_token, 'candidates_count', 1,
            'first_partner_id', v_offer.partner_id, 'first_match_id', v_match_id,
            'expires_at', v_expires_at, 'inquiry_domain', 'made_in_serbia',
            'made_in_serbia_offer_id', v_offer.id
        );
    END IF;

    IF p_recommendation_id IS NULL THEN
        RAISE EXCEPTION 'recommendation_id is required for tour inquiries.' USING ERRCODE = '22000';
    END IF;

    SELECT source_id, category, exclusive_partner_id, COALESCE(is_partner_proprietary, FALSE), country_code, service_area_id, COALESCE(metadata, '{}'::jsonb)
    INTO v_rec_source_id, v_rec_category, v_exclusive_partner_id, v_is_proprietary, v_rec_country_code, v_rec_service_area_id, v_rec_metadata
    FROM public.recommendations WHERE id = p_recommendation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected recommendation was not found.' USING ERRCODE = '22000';
    END IF;

    v_geo_exception_type := NULLIF(
        LOWER(BTRIM(COALESCE(v_rec_metadata->'geographical_routing_exception'->>'type', ''))),
        ''
    );
    v_is_controlled_exception := (
        v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey', 'cross_border')
    );

    SELECT COALESCE(array_agg(DISTINCT code_val), ARRAY[]::TEXT[])
    INTO v_required_itinerary_sa_codes
    FROM (
        SELECT jsonb_array_elements_text(v_rec_metadata->'itinerary_required_service_area_codes') AS code_val
        WHERE jsonb_typeof(v_rec_metadata->'itinerary_required_service_area_codes') = 'array'
        UNION ALL
        SELECT jsonb_array_elements_text(v_rec_metadata->'geographical_routing_exception'->'required_service_area_codes') AS code_val
        WHERE jsonb_typeof(v_rec_metadata->'geographical_routing_exception'->'required_service_area_codes') = 'array'
    ) req_codes
    WHERE BTRIM(COALESCE(code_val, '')) <> '';

    IF COALESCE(array_length(v_required_itinerary_sa_codes, 1), 0) > 0 THEN
        SELECT COALESCE(array_agg(DISTINCT sa.id), ARRAY[]::UUID[])
        INTO v_required_itinerary_sa_ids
        FROM public.service_areas sa
        WHERE sa.code = ANY(v_required_itinerary_sa_codes)
          AND UPPER(COALESCE(sa.country_code, 'RS')) = UPPER(COALESCE(v_rec_country_code, 'RS'));
    END IF;

    v_is_multi_region_or_transfer := (
        v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey')
        OR UPPER(COALESCE(v_rec_source_id, '')) LIKE 'PKG-%'
        OR LOWER(COALESCE(v_rec_category, '')) ~ '(transfer|multi[- ]?day|package|circuit|cross[- ]?region)'
    );

    IF p_service_area_id IS NOT NULL THEN
        SELECT TRUE,
               (COALESCE((to_jsonb(sa)->>'is_active')::boolean, TRUE) = TRUE
                AND LOWER(COALESCE(to_jsonb(sa)->>'status', 'active')) NOT IN ('inactive', 'archived', 'disabled')),
               sa.country_code
        INTO v_input_sa_exists, v_input_sa_active, v_input_sa_country_code
        FROM public.service_areas sa WHERE sa.id = p_service_area_id;
    END IF;

    IF v_rec_service_area_id IS NOT NULL THEN
        SELECT TRUE,
               (COALESCE((to_jsonb(sa)->>'is_active')::boolean, TRUE) = TRUE
                AND LOWER(COALESCE(to_jsonb(sa)->>'status', 'active')) NOT IN ('inactive', 'archived', 'disabled')),
               sa.country_code
        INTO v_rec_sa_exists, v_rec_sa_active, v_rec_sa_country_code
        FROM public.service_areas sa WHERE sa.id = v_rec_service_area_id;

        IF NOT COALESCE(v_rec_sa_exists, FALSE) OR NOT COALESCE(v_rec_sa_active, FALSE) THEN
            RAISE EXCEPTION 'Authoritative service area for this recommendation is inactive or invalid.' USING ERRCODE = '22000';
        END IF;
        IF v_rec_country_code IS NOT NULL AND v_rec_sa_country_code IS NOT NULL AND UPPER(v_rec_sa_country_code) <> UPPER(v_rec_country_code) THEN
            RAISE EXCEPTION 'Authoritative service area country (%) does not match recommendation country (%).', v_rec_sa_country_code, v_rec_country_code USING ERRCODE = '22000';
        END IF;
        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), UPPER(v_rec_sa_country_code), 'RS');
        v_effective_service_area_id := v_rec_service_area_id;
        v_client_service_area_overridden := (p_service_area_id IS DISTINCT FROM v_rec_service_area_id);
    ELSIF v_geo_exception_type = 'multi_region_alternative' THEN
        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), 'RS');
        IF p_service_area_id IS NOT NULL THEN
            IF NOT COALESCE(v_input_sa_exists, FALSE) OR NOT COALESCE(v_input_sa_active, FALSE) THEN
                RAISE EXCEPTION 'Selected destination service area is inactive or invalid.' USING ERRCODE = '22000';
            END IF;
            IF UPPER(COALESCE(v_input_sa_country_code, '')) <> UPPER(v_effective_country_code) THEN
                RAISE EXCEPTION 'Service area does not match the recommendation country (%).', v_effective_country_code USING ERRCODE = '22000';
            END IF;
            v_effective_service_area_id := p_service_area_id;
        ELSE
            v_effective_service_area_id := NULL;
        END IF;
    ELSIF v_geo_exception_type IN ('multi_region_journey', 'cross_border') THEN
        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), 'RS');
        v_effective_service_area_id := NULL;
        v_client_service_area_overridden := (p_service_area_id IS NOT NULL);
    ELSE
        v_missing_authoritative_service_area := TRUE;
        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), UPPER(v_input_sa_country_code), 'RS');
        IF p_service_area_id IS NULL OR NOT COALESCE(v_input_sa_exists, FALSE) OR NOT COALESCE(v_input_sa_active, FALSE) THEN
            RAISE EXCEPTION 'Recommendation is missing an authoritative service area mapping.' USING ERRCODE = '22000';
        END IF;
        IF v_rec_country_code IS NOT NULL AND UPPER(COALESCE(v_input_sa_country_code, '')) <> UPPER(v_rec_country_code) THEN
            RAISE EXCEPTION 'Service area does not match the recommendation country (%).', v_rec_country_code USING ERRCODE = '22000';
        END IF;
        v_effective_service_area_id := p_service_area_id;
    END IF;

    SELECT COALESCE(array_agg(DISTINCT rc.capability_id), ARRAY[]::uuid[]) INTO v_required_cap_ids
    FROM public.recommendation_capabilities rc
    WHERE rc.recommendation_id = p_recommendation_id AND rc.requirement_level = 'required'::public.requirement_level;

    SELECT COALESCE(array_agg(DISTINCT rc.capability_id), ARRAY[]::uuid[]) INTO v_preferred_cap_ids
    FROM public.recommendation_capabilities rc
    WHERE rc.recommendation_id = p_recommendation_id AND rc.requirement_level = 'preferred'::public.requirement_level;

    IF p_required_capability_ids IS NOT NULL AND array_length(p_required_capability_ids, 1) > 0 THEN
        SELECT COUNT(*)::int INTO v_total_catalog_caps FROM public.capabilities;
        SELECT COALESCE(array_agg(DISTINCT c.id), ARRAY[]::uuid[]) INTO v_client_valid_cap_ids
        FROM public.capabilities c WHERE c.id = ANY(p_required_capability_ids);
        IF array_length(v_client_valid_cap_ids, 1) IS NOT NULL
           AND NOT (v_total_catalog_caps > 0 AND array_length(v_client_valid_cap_ids, 1) >= v_total_catalog_caps) THEN
            SELECT COALESCE(array_agg(DISTINCT cap_id), ARRAY[]::uuid[]) INTO v_preferred_cap_ids
            FROM unnest(v_preferred_cap_ids || v_client_valid_cap_ids) AS cap_id
            WHERE NOT (cap_id = ANY(v_required_cap_ids));
        END IF;
    END IF;
    v_has_mandatory_capabilities := (COALESCE(array_length(v_required_cap_ids, 1), 0) > 0);

    SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility rpe_check
        JOIN public.partners p_check ON p_check.id::text = rpe_check.partner_id
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state = 'active'::public.routing_pool_state
          AND p_check.status = 'active'::public.partner_status
          AND p_check.is_open_for_inquiries = TRUE
    ) INTO v_has_active_explicit_eligibility;

    SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility rpe_check
        JOIN public.partners p_check ON p_check.id::text = rpe_check.partner_id
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state IN ('active'::public.routing_pool_state, 'suspended'::public.routing_pool_state)
          AND p_check.status = 'active'::public.partner_status
          AND p_check.is_open_for_inquiries = TRUE
    ) INTO v_has_restricted_eligibility;

    INSERT INTO public.inquiries (
        recommendation_id, visitor_auth_user_id, status, visitor_notes,
        preferred_language_id, service_area_id, requested_start_at, requested_end_at,
        public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
        inquiry_domain, country_code
    ) VALUES (
        p_recommendation_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
        p_preferred_language_id, v_effective_service_area_id, p_requested_start_at, p_requested_end_at,
        v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
        'tour', v_effective_country_code
    ) RETURNING id INTO v_inquiry_id;

    INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
    VALUES (v_inquiry_id, trim(p_visitor_name), trim(p_email), trim(p_phone_number));
    INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
    VALUES (v_inquiry_id, trim(p_consent_text_version), trim(p_consent_purpose), trim(p_consent_channel));

    IF COALESCE(array_length(v_required_cap_ids, 1), 0) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_required_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'required'::public.requirement_level)
            ON CONFLICT (inquiry_id, capability_id) DO NOTHING;
        END LOOP;
    END IF;

    IF COALESCE(array_length(v_preferred_cap_ids, 1), 0) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_preferred_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'preferred'::public.requirement_level)
            ON CONFLICT (inquiry_id, capability_id) DO NOTHING;
        END LOOP;
    END IF;

    IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
        FOR v_partner_record IN
            SELECT p.id FROM public.partners p
            WHERE p.id = v_exclusive_partner_id
              AND p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = true
              AND (p.paused_until IS NULL OR p.paused_until <= NOW())
              AND (
                  NOT v_has_mandatory_capabilities OR
                  NOT EXISTS (
                      SELECT 1 FROM unnest(v_required_cap_ids) req_cap_id
                      WHERE req_cap_id NOT IN (
                          SELECT pc.capability_id FROM public.partner_capabilities pc
                          WHERE pc.partner_id = p.id AND pc.status = 'approved'::public.moderation_status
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
    ELSIF v_geo_exception_type = 'cross_border' AND NOT v_has_active_explicit_eligibility THEN
        NULL;
    ELSIF v_missing_authoritative_service_area = TRUE AND NOT v_has_active_explicit_eligibility AND NOT v_is_multi_region_or_transfer THEN
        NULL;
    ELSE
        FOR v_partner_record IN
            SELECT p.id FROM public.partners p
            WHERE p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = true
              AND (p.paused_until IS NULL OR p.paused_until <= NOW())
              AND UPPER(COALESCE(p.country_code, 'RS')) = UPPER(v_effective_country_code)
              AND (
                  (v_geo_exception_type = 'cross_border' AND v_has_active_explicit_eligibility = TRUE)
                  OR EXISTS (SELECT 1 FROM public.partner_profile_content ppc WHERE ppc.partner_id = p.id AND ppc.review_status = 'approved' AND ppc.service_coverage_scope = 'nationwide' AND UPPER(COALESCE(p.country_code, 'RS')) = UPPER(v_effective_country_code))
                  OR (
                      COALESCE(array_length(v_required_itinerary_sa_ids, 1), 0) > 0
                      AND NOT EXISTS (
                          SELECT 1 FROM unnest(v_required_itinerary_sa_ids) req_sa_id
                          WHERE req_sa_id NOT IN (
                              SELECT psa.service_area_id FROM public.partner_service_areas psa
                              WHERE psa.partner_id = p.id AND psa.status = 'approved'::public.moderation_status
                          )
                      )
                  )
                  OR (
                      COALESCE(array_length(v_required_itinerary_sa_ids, 1), 0) = 0
                      AND v_effective_service_area_id IS NOT NULL
                      AND EXISTS (SELECT 1 FROM public.partner_service_areas psa WHERE psa.partner_id = p.id AND psa.service_area_id = v_effective_service_area_id AND psa.status = 'approved'::public.moderation_status)
                  )
              )
              AND EXISTS (SELECT 1 FROM public.partner_languages pl WHERE pl.partner_id = p.id AND pl.language_id = p_preferred_language_id AND pl.status = 'approved'::public.moderation_status)
              AND (
                  NOT v_has_mandatory_capabilities OR
                  NOT EXISTS (
                      SELECT 1 FROM unnest(v_required_cap_ids) req_cap_id
                      WHERE req_cap_id NOT IN (
                          SELECT pc.capability_id FROM public.partner_capabilities pc
                          WHERE pc.partner_id = p.id AND pc.status = 'approved'::public.moderation_status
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
                  OR (v_has_restricted_eligibility = FALSE AND v_geo_exception_type IS DISTINCT FROM 'cross_border')
              )
            ORDER BY
              COALESCE((SELECT MIN(rpe.priority_rank) FROM public.recommendation_partner_eligibility rpe WHERE rpe.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text)) AND rpe.partner_id = p.id::text AND rpe.qualification_state = 'idemo_selected'::public.qualification_state AND rpe.routing_state = 'active'::public.routing_pool_state AND rpe.priority_rank IS NOT NULL), 100) ASC,
              CASE WHEN COALESCE(array_length(v_preferred_cap_ids, 1), 0) = 0 THEN 0 ELSE (SELECT COUNT(*)::int FROM public.partner_capabilities pc WHERE pc.partner_id = p.id AND pc.status = 'approved'::public.moderation_status AND pc.capability_id = ANY(v_preferred_cap_ids)) END DESC,
              COALESCE((SELECT max(im.offered_at) FROM public.inquiry_matches im WHERE im.partner_id = p.id), '1970-01-01 00:00:00+00'::timestamptz) ASC,
              p.id ASC
        LOOP
            INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
            VALUES (v_inquiry_id, v_partner_record.id, v_queue_order, 'queued'::public.candidate_status);
            IF v_queue_order = 1 THEN v_first_partner_id := v_partner_record.id; END IF;
            v_queue_order := v_queue_order + 1;
        END LOOP;
    END IF;

    IF v_first_partner_id IS NOT NULL THEN
        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_first_partner_id, 'offered'::public.match_status, NOW(), NOW() + v_expiry_interval)
        RETURNING id INTO v_match_id;
        UPDATE public.inquiry_candidates SET candidate_status = 'offered'::public.candidate_status WHERE inquiry_id = v_inquiry_id AND partner_id = v_first_partner_id;
        UPDATE public.inquiries SET status = 'matching'::public.inquiry_status WHERE id = v_inquiry_id;
    ELSE
        UPDATE public.inquiries SET status = 'needs_assistance'::public.inquiry_status WHERE id = v_inquiry_id;
    END IF;

    v_meta := jsonb_build_object(
        'public_reference_code', v_public_ref,
        'candidates_count', v_queue_order - 1,
        'has_active_offer', (v_first_partner_id IS NOT NULL),
        'matched_partner_id', v_first_partner_id,
        'client_request_id', p_client_request_id,
        'country_code', v_effective_country_code,
        'effective_service_area_id', v_effective_service_area_id,
        'geo_exception_type', v_geo_exception_type,
        'rollback_mode', 'stage1b_independent_rollback'
    );

    INSERT INTO public.audit_logs (
        actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
        v_visitor_auth_id,
        CASE WHEN v_visitor_auth_id IS NOT NULL THEN 'visitor_authenticated' ELSE 'visitor_anonymous' END,
        'inquiry_created', 'inquiries', v_inquiry_id, 'success', v_meta
    );

    RETURN jsonb_build_object(
        'inquiry_id', v_inquiry_id, 'public_reference_code', v_public_ref,
        'raw_recovery_token', v_raw_token, 'candidates_count', v_queue_order - 1,
        'first_partner_id', v_first_partner_id, 'first_match_id', v_match_id,
        'expires_at', (NOW() + v_expiry_interval),
        'is_partner_proprietary', v_is_proprietary, 'exclusive_partner_id', v_exclusive_partner_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) TO service_role;
