-- ============================================================================
-- IDEMO MADE IN SERBIA V1 — SERVER-AUTHORITATIVE RPCS & CONCIERGE ROUTING
-- Migration: 20261206140100_made_in_serbia_rpcs_and_concierge_routing.sql
-- Governance: Principles 30, 36, 38, 39, 41
-- Covers:
--   1. Partner Passport V1 capability + shared-venue re-review cascade
--   2. Independent (partner, product, role) linking & Studio review RPCs
--   3. Host/Studio offer status updates + cancellation withdrawal & outbox notification
--   4. Additive Made in Serbia routing inside create_public_inquiry
--      (preserves exact 15-param tour/proprietary signature & 30-min SLA)
--   5. Row-locked cancelled-session confirmation guard in confirm_proposal
--      (preserves exact signature (p_inquiry_id, p_raw_token, p_match_id))
--   6. Immediate queue advancement in decline_partner_opportunity_secure
--      (preserves exact signature (p_partner_id, p_match_id, p_message))
-- ============================================================================

BEGIN;

-- Allow NULL recommendation_id only when an inquiry is domain = 'made_in_serbia'
-- (tour inquiries still strictly require p_recommendation_id in create_public_inquiry)
ALTER TABLE public.inquiries
  ALTER COLUMN recommendation_id DROP NOT NULL;

-- ----------------------------------------------------------------------------
-- 1. Save Partner Made in Serbia Capability (with shared-venue re-review cascade)
-- ----------------------------------------------------------------------------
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
SET search_path = public
AS $$
DECLARE
  v_existing public.partner_made_in_serbia_capabilities%ROWTYPE;
  v_saved public.partner_made_in_serbia_capabilities%ROWTYPE;
  v_next_status TEXT;
  v_visit_policy TEXT;
  v_retail_venue_changed BOOLEAN := FALSE;
  v_cascaded_tasting BOOLEAN := FALSE;
BEGIN
  IF p_role NOT IN ('producer', 'retail_stockist', 'tasting_host') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ROLE', 'message', 'Role must be producer, retail_stockist, or tasting_host.');
  END IF;

  v_visit_policy := NULLIF(BTRIM(COALESCE(p_draft_payload->>'visit_policy', '')), '');
  IF v_visit_policy IS NOT NULL AND v_visit_policy NOT IN ('walk_in', 'appointment_only', 'check_availability') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_VISIT_POLICY', 'message', 'visit_policy must be walk_in, appointment_only, or check_availability.');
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
    NOW()
  )
  ON CONFLICT (partner_id, role) DO UPDATE
  SET
    is_enabled = EXCLUDED.is_enabled,
    uses_retail_venue = EXCLUDED.uses_retail_venue,
    verification_status = EXCLUDED.verification_status,
    draft_payload = EXCLUDED.draft_payload,
    override_visit_policy = EXCLUDED.override_visit_policy,
    updated_at = NOW()
  RETURNING * INTO v_saved;

  -- Cascade visitor-facing retail venue changes to tasting_host when tasting reuses retail venue
  IF p_role = 'retail_stockist' AND v_retail_venue_changed THEN
    UPDATE public.partner_made_in_serbia_capabilities
    SET
      verification_status = 'pending_review',
      reviewer_note = 'Auto-queued for re-review after shared retail venue details were updated.',
      updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND role = 'tasting_host'
      AND is_enabled = TRUE
      AND uses_retail_venue = TRUE
      AND verification_status = 'verified';

    IF FOUND THEN
      v_cascaded_tasting := TRUE;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'capability', to_jsonb(v_saved),
    'cascaded_tasting_re_review', v_cascaded_tasting
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Upsert Independent Partner–Product–Role Link
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_partner_mis_product_role_secure(
  p_partner_id UUID,
  p_product_id UUID,
  p_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.partner_made_in_serbia_product_roles%ROWTYPE;
  v_saved public.partner_made_in_serbia_product_roles%ROWTYPE;
BEGIN
  IF p_role NOT IN ('producer', 'retail_stockist', 'tasting_host') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ROLE', 'message', 'Invalid Made in Serbia role.');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.made_in_serbia_products WHERE id = p_product_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PRODUCT_NOT_FOUND', 'message', 'Product does not exist.');
  END IF;

  SELECT * INTO v_existing
  FROM public.partner_made_in_serbia_product_roles
  WHERE partner_id = p_partner_id AND product_id = p_product_id AND role = p_role;

  IF v_existing.id IS NOT NULL THEN
    IF v_existing.curator_locked THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'CURATOR_LOCKED', 'message', 'This product-role relationship is locked by IDEMO Studio.');
    END IF;

    UPDATE public.partner_made_in_serbia_product_roles
    SET
      verification_status = CASE WHEN verification_status = 'verified' THEN 'verified' ELSE 'pending_review' END,
      updated_at = NOW()
    WHERE id = v_existing.id
    RETURNING * INTO v_saved;
  ELSE
    INSERT INTO public.partner_made_in_serbia_product_roles (
      partner_id, product_id, role, verification_status, updated_at
    )
    VALUES (
      p_partner_id, p_product_id, p_role, 'pending_review', NOW()
    )
    RETURNING * INTO v_saved;
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'product_role', to_jsonb(v_saved));
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Studio Review RPCs (Capability + Product-Role independently)
-- ----------------------------------------------------------------------------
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
SET search_path = public
AS $$
DECLARE
  v_row public.partner_made_in_serbia_capabilities%ROWTYPE;
BEGIN
  IF p_new_status NOT IN ('verified', 'changes_requested', 'suspended', 'pending_review') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS', 'message', 'Unsupported capability review status.');
  END IF;

  UPDATE public.partner_made_in_serbia_capabilities
  SET
    verification_status = p_new_status,
    published_payload = CASE WHEN p_new_status = 'verified' THEN draft_payload ELSE published_payload END,
    translation_overrides = CASE WHEN p_translation_overrides IS NOT NULL THEN p_translation_overrides ELSE translation_overrides END,
    reviewer_note = p_reviewer_note,
    reviewed_by = p_reviewed_by,
    reviewed_at = NOW(),
    updated_at = NOW()
  WHERE id = p_capability_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND', 'message', 'Capability record not found.');
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'capability', to_jsonb(v_row));
END;
$$;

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
SET search_path = public
AS $$
DECLARE
  v_row public.partner_made_in_serbia_product_roles%ROWTYPE;
BEGIN
  IF p_new_status NOT IN ('verified', 'rejected', 'suspended', 'pending_review') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS', 'message', 'Unsupported product-role status.');
  END IF;

  UPDATE public.partner_made_in_serbia_product_roles
  SET
    verification_status = p_new_status,
    curator_locked = COALESCE(p_curator_locked, curator_locked),
    reviewer_note = p_reviewer_note,
    reviewed_by = p_reviewed_by,
    reviewed_at = NOW(),
    updated_at = NOW()
  WHERE id = p_product_role_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND', 'message', 'Product-role record not found.');
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'product_role', to_jsonb(v_row));
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Update Offer Status Securely (Host Mark Full / Cancel or Studio Governance)
--    - Withdraws all unconfirmed proposals on cancel/suspend
--    - Enqueues 'session_cancelled' notifications into public.notification_outbox
--      for affected visitors without returning visitor PII to the partner caller
-- ----------------------------------------------------------------------------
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
SET search_path = public
AS $$
DECLARE
  v_offer public.made_in_serbia_offers%ROWTYPE;
  v_withdrawn_count INTEGER := 0;
  v_confirmed_notified_count INTEGER := 0;
  v_inq RECORD;
  v_cancel_body TEXT;
BEGIN
  IF p_new_status NOT IN ('draft', 'published', 'full', 'cancelled', 'suspended', 'expired') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS', 'message', 'Unsupported tasting offer status.');
  END IF;

  SELECT * INTO v_offer
  FROM public.made_in_serbia_offers
  WHERE id = p_offer_id
  FOR UPDATE;

  IF v_offer.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'OFFER_NOT_FOUND', 'message', 'Tasting session not found.');
  END IF;

  -- Host authorization check when invoked from Partner Portal
  IF p_actor_partner_id IS NOT NULL AND p_actor_admin_uid IS NULL THEN
    IF v_offer.partner_id <> p_actor_partner_id THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Only the assigned host can update this tasting session.');
    END IF;
    IF p_new_status NOT IN ('full', 'cancelled') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_TRANSITION', 'message', 'Hosts may only mark a session full or cancel it.');
    END IF;
  END IF;

  UPDATE public.made_in_serbia_offers
  SET
    status = p_new_status,
    cancellation_reason = CASE WHEN p_new_status IN ('cancelled', 'suspended') THEN COALESCE(p_reason, cancellation_reason) ELSE cancellation_reason END,
    updated_at = NOW()
  WHERE id = p_offer_id
  RETURNING * INTO v_offer;

  IF p_new_status IN ('cancelled', 'suspended') THEN
    -- Withdraw all open partner responses for unconfirmed inquiries on this offer
    UPDATE public.partner_responses pr
    SET status = 'withdrawn'::public.partner_response_status, updated_at = NOW()
    FROM public.inquiry_matches m
    JOIN public.inquiries i ON i.id = m.inquiry_id
    WHERE pr.match_id = m.id
      AND i.made_in_serbia_offer_id = p_offer_id
      AND i.status NOT IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status, 'completed'::public.inquiry_status, 'canceled'::public.inquiry_status)
      AND pr.status = 'submitted'::public.partner_response_status;

    -- Withdraw all pending/responded unconfirmed matches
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
      NULLIF(BTRIM(p_reason), ''),
      'The tasting session at ' || COALESCE(v_offer.venue_name, 'the cellar') || ' has been cancelled by the host. Open Planner for details.'
    );

    -- Notify all affected visitors (including already-confirmed visitors) via existing notification_outbox channels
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

      IF v_inq.visitor_external_id IS NOT NULL AND BTRIM(v_inq.visitor_external_id) <> '' THEN
        INSERT INTO public.notification_outbox (
          recipient_type,
          recipient_id,
          channel,
          payload,
          idempotency_key
        )
        VALUES (
          'visitor',
          v_inq.id,
          'push',
          jsonb_build_object(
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
        recipient_type,
        recipient_id,
        channel,
        payload,
        idempotency_key
      )
      VALUES (
        'visitor',
        v_inq.id,
        'email',
        jsonb_build_object(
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

  RETURN jsonb_build_object(
    'success', TRUE,
    'offer_id', v_offer.id,
    'status', v_offer.status,
    'withdrawn_pending_count', v_withdrawn_count,
    'confirmed_notified_count', v_confirmed_notified_count
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Additive Made in Serbia Routing inside create_public_inquiry
--    Drops old 15-param signature inside transaction and creates 17-param
--    backward-compatible signature (last 2 params DEFAULT NULL).
--    Preserves standard/proprietary live-tour routing & 30-min SLA untouched.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_public_inquiry(
    UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
    VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID
);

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
    p_party_size INTEGER DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_inquiry_id UUID;
    v_public_ref VARCHAR(20);
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_visitor_notes_clean TEXT;
    v_visitor_auth_id UUID;
    v_cap_ids UUID[];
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
    v_has_explicit_eligibility BOOLEAN := FALSE;
    v_rec_source_id TEXT := NULL;
    v_exclusive_partner_id UUID := NULL;
    v_is_proprietary BOOLEAN := FALSE;
    -- Made in Serbia scheduled tasting state
    v_offer public.made_in_serbia_offers%ROWTYPE;
    v_resolved_rec_id UUID := p_recommendation_id;
    v_resolved_start_at TIMESTAMP WITH TIME ZONE := p_requested_start_at;
    v_resolved_end_at TIMESTAMP WITH TIME ZONE := p_requested_end_at;
    v_partner_active BOOLEAN := FALSE;
    v_cap_verified BOOLEAN := FALSE;
    v_role_verified BOOLEAN := FALSE;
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

            RETURN jsonb_build_object(
                'inquiry_id', v_existing_id,
                'public_reference_code', v_existing_ref,
                'is_duplicate', true,
                'candidates_count', v_existing_count
            );
        END IF;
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

    -- ========================================================================
    -- BRANCH A: MADE IN SERBIA SCHEDULED TASTING (DIRECT SINGLE-HOST ROUTING)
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

        IF v_offer.request_deadline <= (NOW() + INTERVAL '30 minutes') THEN
            RAISE EXCEPTION 'The request deadline for this tasting session has passed.' USING ERRCODE = '22000';
        END IF;

        IF p_party_size IS NULL OR p_party_size < v_offer.min_guests OR p_party_size > v_offer.max_guests THEN
            RAISE EXCEPTION 'Party size must be between % and % guests for this session.', v_offer.min_guests, v_offer.max_guests USING ERRCODE = '22000';
        END IF;

        -- Verify partner is active AND both tasting_host capability + product_role are verified
        SELECT EXISTS (
            SELECT 1 FROM public.partners
            WHERE id = v_offer.partner_id
              AND status = 'active'::public.partner_status
        ) INTO v_partner_active;

        SELECT EXISTS (
            SELECT 1 FROM public.partner_made_in_serbia_capabilities
            WHERE partner_id = v_offer.partner_id
              AND role = 'tasting_host'
              AND is_enabled = TRUE
              AND verification_status = 'verified'
        ) INTO v_cap_verified;

        SELECT EXISTS (
            SELECT 1 FROM public.partner_made_in_serbia_product_roles
            WHERE id = v_offer.product_role_id
              AND partner_id = v_offer.partner_id
              AND product_id = v_offer.product_id
              AND role = 'tasting_host'
              AND verification_status = 'verified'
        ) INTO v_role_verified;

        IF NOT (v_partner_active AND v_cap_verified AND v_role_verified) THEN
            RAISE EXCEPTION 'This tasting host is currently awaiting Studio verification.' USING ERRCODE = '22000';
        END IF;

        SELECT value INTO v_timeout_setting
        FROM public.system_settings
        WHERE key = 'made_in_serbia_partner_response_timeout'
        LIMIT 1;

        IF v_timeout_setting IS NOT NULL AND BTRIM(v_timeout_setting) <> '' THEN
            BEGIN
                v_mis_timeout := v_timeout_setting::INTERVAL;
            EXCEPTION WHEN OTHERS THEN
                v_mis_timeout := INTERVAL '12 hours';
            END;
        END IF;

        v_expires_at := LEAST(NOW() + v_mis_timeout, v_offer.request_deadline);
        v_resolved_start_at := v_offer.starts_at;
        v_resolved_end_at := v_offer.ends_at;
        v_resolved_rec_id := COALESCE(
            p_recommendation_id,
            (SELECT primary_recommendation_id FROM public.made_in_serbia_products WHERE id = v_offer.product_id)
        );

        BEGIN
            INSERT INTO public.inquiries (
                recommendation_id, visitor_auth_user_id, status, visitor_notes,
                preferred_language_id, service_area_id, requested_start_at, requested_end_at,
                public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
                inquiry_domain, made_in_serbia_offer_id, party_size
            ) VALUES (
                v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
                p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
                v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
                'made_in_serbia', v_offer.id, p_party_size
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

                RETURN jsonb_build_object(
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
        VALUES (v_inquiry_id, trim(p_visitor_name), trim(p_email), trim(p_phone_number));

        INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
        VALUES (v_inquiry_id, trim(p_consent_text_version), trim(p_consent_purpose), trim(p_consent_channel));

        -- Direct single-host queue entry (never cascades to other associates)
        INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
        VALUES (v_inquiry_id, v_offer.partner_id, 1, 'offered'::public.candidate_status);

        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_offer.partner_id, 'offered'::public.match_status, NOW(), v_expires_at)
        RETURNING id INTO v_match_id;

        UPDATE public.inquiries
        SET status = 'matching'::public.inquiry_status
        WHERE id = v_inquiry_id;

        v_meta := jsonb_build_object(
            'public_reference_code', v_public_ref,
            'inquiry_domain', 'made_in_serbia',
            'made_in_serbia_offer_id', v_offer.id,
            'party_size', p_party_size,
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

        RETURN jsonb_build_object(
            'inquiry_id', v_inquiry_id,
            'public_reference_code', v_public_ref,
            'raw_recovery_token', v_raw_token,
            'candidates_count', 1,
            'first_partner_id', v_offer.partner_id,
            'first_match_id', v_match_id,
            'expires_at', v_expires_at,
            'inquiry_domain', 'made_in_serbia',
            'made_in_serbia_offer_id', v_offer.id
        );
    END IF;

    -- ========================================================================
    -- BRANCH B: STANDARD & PROPRIETARY LIVE-TOUR ROUTING (PRESERVED VERBATIM)
    -- ========================================================================
    IF p_recommendation_id IS NULL THEN
        RAISE EXCEPTION 'recommendation_id is required for tour inquiries.' USING ERRCODE = '22000';
    END IF;

    v_cap_ids := p_required_capability_ids;
    IF v_cap_ids IS NULL OR array_length(v_cap_ids, 1) IS NULL THEN
        SELECT COALESCE(array_agg(capability_id), ARRAY[]::uuid[]) INTO v_cap_ids
        FROM public.recommendation_capabilities
        WHERE recommendation_id = p_recommendation_id;
    END IF;

    SELECT source_id, exclusive_partner_id, COALESCE(is_partner_proprietary, FALSE)
    INTO v_rec_source_id, v_exclusive_partner_id, v_is_proprietary
    FROM public.recommendations
    WHERE id = p_recommendation_id;

    SELECT EXISTS (
        SELECT 1 FROM public.recommendation_partner_eligibility rpe_check
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state = 'active'::public.routing_pool_state
    ) INTO v_has_explicit_eligibility;

    BEGIN
        INSERT INTO public.inquiries (
            recommendation_id, visitor_auth_user_id, status, visitor_notes,
            preferred_language_id, service_area_id, requested_start_at, requested_end_at,
            public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
            inquiry_domain
        ) VALUES (
            p_recommendation_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
            p_preferred_language_id, p_service_area_id, p_requested_start_at, p_requested_end_at,
            v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
            'tour'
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

            RETURN jsonb_build_object(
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
    VALUES (v_inquiry_id, trim(p_visitor_name), trim(p_email), trim(p_phone_number));

    INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
    VALUES (v_inquiry_id, trim(p_consent_text_version), trim(p_consent_purpose), trim(p_consent_channel));

    IF array_length(v_cap_ids, 1) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'required'::public.requirement_level);
        END LOOP;
    END IF;

    IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.id = v_exclusive_partner_id
              AND p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = true
              AND (p.paused_until IS NULL OR p.paused_until <= NOW())
            LIMIT 1
        LOOP
            INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
            VALUES (v_inquiry_id, v_partner_record.id, v_queue_order, 'queued'::public.candidate_status);

            v_first_partner_id := v_partner_record.id;
            v_queue_order := v_queue_order + 1;
        END LOOP;
    ELSE
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.status = 'active'::public.partner_status
            AND p.is_open_for_inquiries = true
            AND (p.paused_until IS NULL OR p.paused_until <= NOW())
            AND EXISTS (
                SELECT 1 FROM public.partner_service_areas psa
                WHERE psa.partner_id = p.id
                  AND psa.service_area_id = p_service_area_id
                  AND psa.status = 'approved'::public.moderation_status
            )
            AND EXISTS (
                SELECT 1 FROM public.partner_languages pl
                WHERE pl.partner_id = p.id
                  AND pl.language_id = p_preferred_language_id
                  AND pl.status = 'approved'::public.moderation_status
            )
            AND (
                array_length(v_cap_ids, 1) IS NULL OR
                NOT EXISTS (
                    SELECT 1 FROM unnest(v_cap_ids) req_cap_id
                    WHERE req_cap_id NOT IN (
                        SELECT pc.capability_id FROM public.partner_capabilities pc
                        WHERE pc.partner_id = p.id
                          AND pc.status = 'approved'::public.moderation_status
                    )
                )
            )
            AND (
                (v_has_explicit_eligibility = TRUE AND EXISTS (
                    SELECT 1 FROM public.recommendation_partner_eligibility rpe
                    WHERE rpe.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
                      AND rpe.partner_id = p.id::text
                      AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
                      AND rpe.routing_state = 'active'::public.routing_pool_state
                ))
                OR
                (v_has_explicit_eligibility = FALSE AND p.public_code NOT IN ('UNO1', 'UNO2', 'UNO3'))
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

    IF v_first_partner_id IS NOT NULL THEN
        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_first_partner_id, 'offered'::public.match_status, NOW(), NOW() + v_expiry_interval)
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

    v_meta := jsonb_build_object(
        'public_reference_code', v_public_ref,
        'candidates_count', v_queue_order - 1,
        'has_active_offer', (v_first_partner_id IS NOT NULL),
        'matched_partner_id', v_first_partner_id,
        'client_request_id', p_client_request_id,
        'has_explicit_eligibility', v_has_explicit_eligibility,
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

    v_result := jsonb_build_object(
        'inquiry_id', v_inquiry_id,
        'public_reference_code', v_public_ref,
        'raw_recovery_token', v_raw_token,
        'candidates_count', v_queue_order - 1,
        'first_partner_id', v_first_partner_id,
        'first_match_id', v_match_id,
        'expires_at', (NOW() + v_expiry_interval),
        'is_partner_proprietary', v_is_proprietary,
        'exclusive_partner_id', v_exclusive_partner_id
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ----------------------------------------------------------------------------
-- 6. Row-Locked Cancelled-Session Confirmation Guard in confirm_proposal
--    Preserves EXACT live signature: (p_inquiry_id UUID, p_raw_token TEXT, p_match_id UUID)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.confirm_proposal(
    p_inquiry_id UUID,
    p_raw_token TEXT,
    p_match_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_inquiry public.inquiries;
    v_match_rec RECORD;
    v_latest_resp RECORD;
    v_offer_status TEXT;
    v_result JSONB;
BEGIN
    -- 1. Validate caller identity and lock inquiry
    v_inquiry := public.validate_and_get_inquiry(p_inquiry_id, p_raw_token);

    -- 2. Row-lock Made in Serbia scheduled session so cancellation and confirmation serialize cleanly
    IF v_inquiry.inquiry_domain = 'made_in_serbia' AND v_inquiry.made_in_serbia_offer_id IS NOT NULL THEN
        SELECT status INTO v_offer_status
        FROM public.made_in_serbia_offers
        WHERE id = v_inquiry.made_in_serbia_offer_id
        FOR SHARE;

        IF v_offer_status IS NULL OR v_offer_status IN ('cancelled', 'suspended', 'expired') THEN
            RAISE EXCEPTION 'SESSION_CANCELLED: This tasting session was cancelled by the host and cannot be confirmed.';
        END IF;
    END IF;

    -- 3. Validate current inquiry status (must be awaiting visitor resolution)
    IF v_inquiry.status != 'awaiting_visitor'::public.inquiry_status THEN
        RAISE EXCEPTION 'Inquiry is not awaiting visitor resolution';
    END IF;

    -- 4. Retrieve and lock target match
    SELECT id, status, partner_id INTO v_match_rec
    FROM public.inquiry_matches
    WHERE id = p_match_id AND inquiry_id = p_inquiry_id
    FOR UPDATE;

    IF v_match_rec.id IS NULL THEN
        RAISE EXCEPTION 'Proposal not found';
    END IF;

    -- 5. State transition validation & idempotency checks
    IF v_match_rec.status = 'selected'::public.match_status THEN
        RAISE EXCEPTION 'Proposal already accepted';
    ELSIF v_match_rec.status != 'responded'::public.match_status THEN
        RAISE EXCEPTION 'Illegal state transition from %', v_match_rec.status;
    END IF;

    -- 6. Retrieve latest submitted partner response for this match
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

    -- 7. Perform transactional updates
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

    -- 8. Insert immutable audit record
    INSERT INTO public.audit_logs (
        actor_role,
        action,
        resource_type,
        resource_id,
        result,
        safe_metadata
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
            'result', 'success'
        )
    );

    v_result := pg_catalog.jsonb_build_object(
        'success', true,
        'inquiry_id', p_inquiry_id,
        'match_id', p_match_id,
        'status', 'confirmed'
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- ----------------------------------------------------------------------------
-- 7. Immediate Queue Exhaustion on Single-Host Made in Serbia Decline
--    Preserves EXACT live signature: (p_partner_id UUID, p_match_id UUID, p_message TEXT DEFAULT NULL)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decline_partner_opportunity_secure(
    p_partner_id UUID,
    p_match_id UUID,
    p_message TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_match_rec RECORD;
    v_must_change BOOLEAN;
BEGIN
    SELECT must_change_pin INTO v_must_change FROM public.partners WHERE id = p_partner_id;
    IF v_must_change IS TRUE THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', false,
            'code', 'PIN_CHANGE_REQUIRED',
            'message', 'You must replace your temporary PIN before continuing.'
        );
    END IF;

    SELECT m.id, m.status, m.expires_at, m.inquiry_id
    INTO v_match_rec
    FROM public.inquiry_matches m
    WHERE m.id = p_match_id AND m.partner_id = p_partner_id
    FOR UPDATE;

    IF v_match_rec.id IS NULL THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'message', 'Opportunity not found or access denied.');
    END IF;

    IF v_match_rec.status NOT IN ('offered'::public.match_status, 'viewed'::public.match_status) THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'message', 'Opportunity is not in editable state.');
    END IF;

    UPDATE public.inquiry_matches
    SET status = 'declined'::public.match_status
    WHERE id = p_match_id;

    UPDATE public.inquiry_candidates
    SET candidate_status = 'skipped'::public.candidate_status
    WHERE inquiry_id = v_match_rec.inquiry_id AND partner_id = p_partner_id;

    -- Automatically advance candidate queue (for single-host Made in Serbia, immediately transitions to needs_assistance)
    PERFORM public.advance_inquiry_queue(v_match_rec.inquiry_id);

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'match_id', p_match_id,
        'status', 'declined'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE OR REPLACE FUNCTION public.trg_notify_visitor_on_mis_exhausted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.inquiry_domain = 'made_in_serbia'
     AND NEW.status = 'needs_assistance'::public.inquiry_status
     AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.notification_outbox (
      recipient_type,
      recipient_id,
      channel,
      payload,
      idempotency_key
    )
    VALUES (
      'visitor',
      NEW.id,
      'email',
      jsonb_build_object(
        'action', 'host_declined',
        'inquiry_id', NEW.id,
        'public_reference_code', NEW.public_reference_code,
        'offer_id', NEW.made_in_serbia_offer_id,
        'title', 'Tasting Host Unavailable',
        'body', 'The host could not accommodate your tasting request (' || COALESCE(NEW.public_reference_code, '') || '). Open Planner to check other dates.'
      ),
      'mis_declined_email_' || NEW.id::text
    )
    ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_inquiries_mis_exhausted_notify ON public.inquiries;
CREATE TRIGGER trg_inquiries_mis_exhausted_notify
  AFTER UPDATE OF status ON public.inquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_notify_visitor_on_mis_exhausted();

-- ----------------------------------------------------------------------------
-- 8. Preserve Strict RPC Execute Grants
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.save_partner_mis_capability_secure(UUID, TEXT, BOOLEAN, BOOLEAN, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_partner_mis_capability_secure(UUID, TEXT, BOOLEAN, BOOLEAN, JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.upsert_partner_mis_product_role_secure(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_partner_mis_product_role_secure(UUID, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.review_partner_mis_capability_secure(UUID, TEXT, TEXT, UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_partner_mis_capability_secure(UUID, TEXT, TEXT, UUID, JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.review_partner_mis_product_role_secure(UUID, TEXT, TEXT, BOOLEAN, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_partner_mis_product_role_secure(UUID, TEXT, TEXT, BOOLEAN, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.update_mis_offer_status_secure(UUID, TEXT, TEXT, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_mis_offer_status_secure(UUID, TEXT, TEXT, UUID, UUID) TO service_role;

GRANT EXECUTE ON FUNCTION public.create_public_inquiry(
    UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
    VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER
) TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.decline_partner_opportunity_secure(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decline_partner_opportunity_secure(UUID, UUID, TEXT) TO service_role;

COMMIT;
