-- =============================================================================
-- IDEMO — PRIVATE ESCAPES GATE 3A SELF-CONTAINED TRANSACTIONAL ROLLBACK
-- Companion Rollback for: 20261221000000_private_escapes_foundation.sql
--
-- SAFETY GUARANTEES:
--   • Strictly transactional (BEGIN ... COMMIT).
--   • Refuses destructive execution (ROLLBACK_BLOCKED) if any live
--     private_escape inquiry records exist.
--   • Drops ONLY Private Escapes additive objects and restores ALL SIX
--     modified RPCs verbatim to their exact pre-Gate-3A baseline definitions:
--       1. public.review_partner_profile_secure (20261217040200)
--       2. public.advance_inquiry_queue         (20261005010000)
--       3. public.decline_proposal              (20260827000000)
--       4. public.confirm_proposal              (20261214020000)
--       5. public.run_operational_watchdog      (20261217050000)
--       6. public.get_partner_opportunities_secure (20261217040300)
--   • public.create_public_inquiry(...) was NEVER modified and needs no restore.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Guard: refuse destructive rollback if live private_escape inquiries exist
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_live_count INTEGER := 0;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'inquiries' AND column_name = 'private_escape_offer_id'
  ) THEN
    SELECT COUNT(*) INTO v_live_count
    FROM public.inquiries
    WHERE inquiry_domain = 'private_escape' OR private_escape_offer_id IS NOT NULL;

    IF v_live_count > 0 THEN
      RAISE EXCEPTION 'ROLLBACK_BLOCKED: % private_escape inquiry record(s) exist. Archive/export before rolling back schema.', v_live_count;
    END IF;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Restore ALL SIX modified RPCs verbatim BEFORE dropping additive tables
--    (ensures zero broken references at any point during or after rollback)
-- -----------------------------------------------------------------------------

-- 2.1 public.review_partner_profile_secure (verbatim from 20261217040200)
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
    -- Preserve declared Passport languages without fabricating defaults when empty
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

    -- Deterministically sync approved published_languages into public.partner_languages
    v_lang_sync := public.sync_partner_languages_from_published_passport(p_partner_id);

    -- Approval-gated operational country synchronization (dynamic via countries + service_areas)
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
      -- 1. Dynamic ISO-prefixed canonical region keys (sa-me-*, sa-hr-*, sa-hu-*, or any future sa-<cc>-*)
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.countries c
        ON dr.reg_key LIKE 'sa-' || LOWER(c.code) || '-%'
      UNION
      -- 2. Legacy Serbia canonical region keys (sa-belgrade-001 .. sa-south-006)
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
      -- 3. Direct match against authoritative public.service_areas.name_en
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

-- 2.2 public.advance_inquiry_queue (verbatim from 20261005010000)
CREATE OR REPLACE FUNCTION public.advance_inquiry_queue(p_inquiry_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_inquiry_status public.inquiry_status;
    v_active_match_exists BOOLEAN;
    v_next_candidate RECORD;
    v_match_id UUID;
    v_expiry_interval INTERVAL := INTERVAL '30 minutes';
BEGIN
    PERFORM public.process_expired_offers();

    SELECT status INTO v_inquiry_status
    FROM public.inquiries
    WHERE id = p_inquiry_id
    FOR UPDATE;

    IF v_inquiry_status IS NULL THEN
        RAISE EXCEPTION 'Inquiry not found';
    END IF;

    IF v_inquiry_status != 'matching'::public.inquiry_status THEN
        RETURN false;
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.inquiry_matches
        WHERE inquiry_id = p_inquiry_id
          AND status IN ('offered'::public.match_status, 'viewed'::public.match_status)
    ) INTO v_active_match_exists;

    IF v_active_match_exists THEN
        RETURN false;
    END IF;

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
            inquiry_id,
            partner_id,
            status,
            offered_at,
            expires_at
        ) VALUES (
            p_inquiry_id,
            v_next_candidate.partner_id,
            'offered'::public.match_status,
            pg_catalog.now(),
            pg_catalog.now() + v_expiry_interval
        )
        RETURNING id INTO v_match_id;

        INSERT INTO public.audit_logs (
            actor_role,
            action,
            resource_type,
            resource_id,
            result,
            safe_metadata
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

        RETURN true;
    ELSE
        UPDATE public.inquiries
        SET status = 'needs_assistance'::public.inquiry_status
        WHERE id = p_inquiry_id;

        INSERT INTO public.audit_logs (
            actor_role,
            action,
            resource_type,
            resource_id,
            result,
            safe_metadata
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

        RETURN false;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON FUNCTION public.advance_inquiry_queue(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.advance_inquiry_queue(UUID) TO service_role;

-- 2.3 public.decline_proposal (verbatim from 20260827000000)
CREATE OR REPLACE FUNCTION public.decline_proposal(
    p_inquiry_id UUID,
    p_raw_token TEXT,
    p_match_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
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

    v_reason_clean := trim(p_reason);
    IF v_reason_clean = '' THEN
        v_reason_clean := NULL;
    END IF;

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

    UPDATE public.inquiries
    SET status = 'matching'::public.inquiry_status
    WHERE id = p_inquiry_id;

    INSERT INTO public.audit_logs (
        actor_role,
        action,
        resource_type,
        resource_id,
        result,
        safe_metadata
    ) VALUES (
        'visitor_anonymous',
        'proposal_declined',
        'inquiry_matches',
        p_match_id,
        'success',
        pg_catalog.jsonb_build_object(
            'action_type', 'decline_candidate',
            'inquiry_id', p_inquiry_id,
            'match_id', p_match_id,
            'partner_id', v_match_rec.partner_id,
            'reason_provided', (v_reason_clean IS NOT NULL),
            'result', 'success'
        )
    );

    PERFORM public.advance_inquiry_queue(p_inquiry_id);

    v_result := pg_catalog.jsonb_build_object(
        'success', true,
        'message', 'Candidate proposal declined; searching for next available partner.'
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON FUNCTION public.decline_proposal(UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decline_proposal(UUID, TEXT, UUID, TEXT) TO service_role;

-- 2.4 public.confirm_proposal (verbatim from 20261214020000)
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
            'inquiry_domain', v_inquiry.inquiry_domain,
            'partner_privilege_id', v_inquiry.partner_privilege_id,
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

REVOKE EXECUTE ON FUNCTION public.confirm_proposal(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_proposal(UUID, TEXT, UUID) TO service_role;

-- 2.5 public.run_operational_watchdog (verbatim from 20261217050000)
CREATE OR REPLACE FUNCTION public.run_operational_watchdog()
RETURNS INT AS $$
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
        SELECT i.id, i.public_reference_code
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.run_operational_watchdog() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_operational_watchdog() TO service_role;

-- 2.6 public.get_partner_opportunities_secure (verbatim from 20261217040300)
CREATE OR REPLACE FUNCTION public.get_partner_opportunities_secure(
    p_partner_id UUID,
    p_scope TEXT DEFAULT 'new'
)
RETURNS JSONB AS $$
DECLARE
    v_opportunities JSONB;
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
                        WHEN i.inquiry_domain = 'personal_request' THEN 'Personal Request'
                        ELSE 'Curated Inquiry'
                    END
                ),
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
        WHERE m.partner_id = p_partner_id
          AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
          AND m.expires_at > timezone('utc'::text, now())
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
                        WHEN i.inquiry_domain = 'personal_request' THEN 'Personal Request'
                        ELSE 'Curated Inquiry'
                    END
                ),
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
                        SELECT pg_catalog.jsonb_build_object(
                            'visitor_name', c.visitor_name
                        )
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
        WHERE m.partner_id = p_partner_id
          AND (m.status IN ('declined'::public.match_status, 'expired'::public.match_status, 'withdrawn'::public.match_status, 'not_selected'::public.match_status)
               OR i.status IN ('completed'::public.inquiry_status, 'closed'::public.inquiry_status, 'canceled'::public.inquiry_status));
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'opportunities', COALESCE(v_opportunities, '[]'::jsonb)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Drop new Private Escapes RPCs
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_private_escape_inquiry(
  UUID, TEXT, UUID, TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR, SMALLINT, SMALLINT,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID, UUID
);
DROP FUNCTION IF EXISTS public.set_partner_hospitality_verification_secure(UUID, UUID, TEXT, TEXT);

-- -----------------------------------------------------------------------------
-- 4. Drop immutable snapshot table & trigger
-- -----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS secure_private_escape_snapshots_immutability ON public.inquiry_private_escape_snapshots;
DROP TABLE IF EXISTS public.inquiry_private_escape_snapshots;
DROP FUNCTION IF EXISTS public.block_private_escape_snapshot_mutation();

-- -----------------------------------------------------------------------------
-- 5. Restore previous CHECK constraints on public.inquiries & drop additive FK column
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inquiries'::regclass
      AND conname = 'inquiries_domain_offer_consistency_chk'
  ) THEN
    ALTER TABLE public.inquiries DROP CONSTRAINT inquiries_domain_offer_consistency_chk;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inquiries'::regclass
      AND conname = 'inquiries_service_area_required_chk'
  ) THEN
    ALTER TABLE public.inquiries DROP CONSTRAINT inquiries_service_area_required_chk;
  END IF;
END $$;

DROP INDEX IF EXISTS public.idx_inquiries_private_escape_offer_id;
ALTER TABLE public.inquiries DROP COLUMN IF EXISTS private_escape_offer_id;

ALTER TABLE public.inquiries
  ADD CONSTRAINT inquiries_service_area_required_chk
  CHECK (inquiry_domain = 'personal_request' OR service_area_id IS NOT NULL);

ALTER TABLE public.inquiries
  ADD CONSTRAINT inquiries_domain_offer_consistency_chk
  CHECK (
    (inquiry_domain = 'tour' AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL)
    OR (inquiry_domain = 'made_in_serbia' AND made_in_serbia_offer_id IS NOT NULL AND partner_privilege_id IS NULL)
    OR (inquiry_domain = 'partner_privilege' AND partner_privilege_id IS NOT NULL AND made_in_serbia_offer_id IS NULL)
    OR (inquiry_domain = 'personal_request' AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL)
  );

-- -----------------------------------------------------------------------------
-- 6. Drop public.private_escape_offers table
-- -----------------------------------------------------------------------------
DROP TABLE IF EXISTS public.private_escape_offers;

-- -----------------------------------------------------------------------------
-- 7. Remove additive columns on partner_profile_content, partners, countries & system_settings
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.partner_profile_content'::regclass
      AND conname = 'partner_profile_content_hospitality_verif_chk'
  ) THEN
    ALTER TABLE public.partner_profile_content DROP CONSTRAINT partner_profile_content_hospitality_verif_chk;
  END IF;
END $$;

ALTER TABLE public.partner_profile_content
  DROP COLUMN IF EXISTS hospitality_verification_status,
  DROP COLUMN IF EXISTS hospitality_profile_published,
  DROP COLUMN IF EXISTS hospitality_profile_draft;

ALTER TABLE public.partners
  DROP COLUMN IF EXISTS can_publish_private_escapes;

ALTER TABLE public.countries
  DROP COLUMN IF EXISTS private_escapes_enabled;

DELETE FROM public.system_settings WHERE key = 'private_escapes_partner_sla_hours';

NOTIFY pgrst, 'reload schema';

COMMIT;
