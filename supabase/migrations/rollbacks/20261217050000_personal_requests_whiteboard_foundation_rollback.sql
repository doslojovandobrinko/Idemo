-- =============================================================================
-- ROLLBACK FOR PART B: 20261217050000_personal_requests_whiteboard_foundation.sql
--
-- Safe Rollback Note:
--   - Restores public.run_operational_watchdog() to its exact 20260713000001 body.
--   - Drops Personal Requests RPCs and pre-selection tables.
--   - Preserves any already-converted confirmed rows in public.inquiries
--     (keeps inquiry_domain='personal_request' constraint intact if converted rows exist).
-- =============================================================================

-- 1. Disable feature flag immediately
DELETE FROM public.system_settings
WHERE key IN ('personal_requests_enabled_countries', 'personal_requests_max_proposals');

-- 2. Restore public.run_operational_watchdog() verbatim to 20260713000001
CREATE OR REPLACE FUNCTION public.run_operational_watchdog()
RETURNS INT AS $$
DECLARE
    v_lock_acquired BOOLEAN;
    v_stalled_rec RECORD;
    v_stuck_rec RECORD;
    v_failed_notif RECORD;
    v_resolved_count INT := 0;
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

    RETURN v_resolved_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.run_operational_watchdog() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_operational_watchdog() TO service_role;

-- 3. Drop Personal Requests RPCs & isolated pre-selection tables
DROP FUNCTION IF EXISTS public.admin_moderate_personal_request_secure(UUID, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.resolve_personal_request_visitor_action_secure(UUID, TEXT, TEXT, UUID, TEXT);
DROP FUNCTION IF EXISTS public.select_personal_request_proposal_secure(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.get_visitor_personal_request_secure(UUID, TEXT);
DROP FUNCTION IF EXISTS public.submit_personal_request_proposal_secure(UUID, UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS public.check_partner_open_request_eligibility_internal(UUID, TEXT, UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.list_open_requests_public_secure(TEXT, UUID, INT, INT);
DROP FUNCTION IF EXISTS public.create_personal_request_secure(TEXT, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, INT, UUID, INT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS public.is_personal_requests_country_enabled(TEXT);

DROP TABLE IF EXISTS public.personal_request_proposals;
DROP TABLE IF EXISTS public.personal_requests;
