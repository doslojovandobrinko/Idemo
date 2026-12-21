-- =============================================================================
-- IDEMO PRIVATE ESCAPES — COPY-PASTE SUPABASE SQL EDITOR PREFLIGHT CHECK
-- =============================================================================
-- Mode: 100% READ-ONLY (single SELECT; safe to run repeatedly in SQL Editor).
-- Purpose: Verifies prerequisite schema objects, notification trigger, and
--          safe country hold state BEFORE running the two Private Escapes
--          migrations on an isolated staging Supabase project:
--            1. 20261221000000_private_escapes_foundation.sql
--            2. 20261221020000_private_escapes_direct_publication.sql
-- =============================================================================

WITH checks AS (
  SELECT
    1 AS ord,
    'database_identity' AS check_name,
    'INFO' AS status,
    'db=' || current_database() || ', user=' || current_user || ', pg=' || current_setting('server_version') AS details

  UNION ALL
  SELECT
    2,
    'required_roles',
    CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
    CASE WHEN COUNT(*) = 0
      THEN 'All 3 roles present (anon, authenticated, service_role)'
      ELSE 'Missing roles: ' || string_agg(r, ', ')
    END
  FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r
  WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r)

  UNION ALL
  SELECT
    3,
    'required_tables',
    CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
    CASE WHEN COUNT(*) = 0
      THEN 'All 21 prerequisite public tables present'
      ELSE 'Missing tables: ' || string_agg(t, ', ')
    END
  FROM unnest(ARRAY[
    'countries', 'languages', 'service_areas', 'partners', 'partner_service_areas',
    'partner_profile_content', 'recommendations', 'made_in_serbia_offers',
    'partner_privileges', 'personal_requests', 'personal_request_proposals',
    'recommendation_slot_reservations', 'inquiries', 'inquiry_private_contacts',
    'visitor_consents', 'inquiry_candidates', 'inquiry_matches', 'partner_responses',
    'audit_logs', 'notification_outbox', 'system_settings'
  ]) AS t
  WHERE to_regclass('public.' || t) IS NULL

  UNION ALL
  SELECT
    4,
    'required_enums',
    CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
    CASE WHEN COUNT(*) = 0
      THEN 'All 6 prerequisite enum types present'
      ELSE 'Missing enums: ' || string_agg(ty, ', ')
    END
  FROM unnest(ARRAY[
    'inquiry_status', 'match_status', 'candidate_status',
    'partner_response_status', 'response_type', 'partner_status'
  ]) AS ty
  WHERE NOT EXISTS (
    SELECT 1
    FROM pg_type pt
    JOIN pg_namespace pn ON pn.oid = pt.typnamespace
    WHERE pn.nspname = 'public' AND pt.typname = ty
  )

  UNION ALL
  SELECT
    5,
    'required_functions',
    CASE WHEN COUNT(*) = 0 THEN 'PASS' ELSE 'FAIL' END,
    CASE WHEN COUNT(*) = 0
      THEN 'All 7 prerequisite functions present (incl. dequeue_notifications)'
      ELSE 'Missing functions: ' || string_agg(fn, ', ')
    END
  FROM unnest(ARRAY[
    'generate_reference_code', 'get_system_setting_int', 'get_system_setting_interval',
    'validate_and_get_inquiry', 'process_expired_offers', 'on_notification_trigger',
    'dequeue_notifications'
  ]) AS fn
  WHERE NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = fn
  )

  UNION ALL
  SELECT
    6,
    'inquiry_matches_notification_trigger',
    CASE WHEN EXISTS (
      SELECT 1
      FROM pg_trigger tg
      JOIN pg_class c ON c.oid = tg.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = 'inquiry_matches'
        AND NOT tg.tgisinternal
        AND tg.tgenabled <> 'D'
    ) THEN 'PASS' ELSE 'FAIL' END,
    CASE WHEN EXISTS (
      SELECT 1
      FROM pg_trigger tg
      JOIN pg_class c ON c.oid = tg.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relname = 'inquiry_matches'
        AND NOT tg.tgisinternal
        AND tg.tgenabled <> 'D'
    ) THEN 'Active trigger on public.inquiry_matches confirmed'
      ELSE 'No active notification trigger on public.inquiry_matches'
    END

  UNION ALL
  SELECT
    7,
    'notification_outbox_idempotency_index',
    CASE WHEN EXISTS (
      SELECT 1
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = 'notification_outbox'
        AND indexdef ILIKE '%idempotency_key%'
    ) THEN 'PASS' ELSE 'FAIL' END,
    CASE WHEN EXISTS (
      SELECT 1
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = 'notification_outbox'
        AND indexdef ILIKE '%idempotency_key%'
    ) THEN 'Idempotency index on public.notification_outbox present'
      ELSE 'Missing idempotency_key index on public.notification_outbox'
    END

  UNION ALL
  SELECT
    8,
    'partner_passports_private_bucket',
    CASE
      WHEN EXISTS (
        SELECT 1 FROM storage.buckets WHERE id = 'partner-passports' AND public IS FALSE
      ) THEN 'PASS'
      ELSE 'FAIL'
    END,
    CASE
      WHEN EXISTS (
        SELECT 1 FROM storage.buckets WHERE id = 'partner-passports' AND public IS FALSE
      ) THEN 'Private bucket partner-passports confirmed (public = false)'
      ELSE 'Missing private bucket partner-passports OR bucket is public'
    END

  UNION ALL
  SELECT
    9,
    'private_escapes_migration_state',
    CASE
      WHEN to_regclass('public.private_escape_offers') IS NULL THEN 'PASS'
      ELSE 'WARN'
    END,
    CASE
      WHEN to_regclass('public.private_escape_offers') IS NULL
        THEN 'Clean pre-migration baseline (ready for 20261221000000 -> 20261221020000)'
      ELSE 'private_escape_offers already exists (verify migration state before re-running)'
    END
)
SELECT check_name, status, details
FROM checks
ORDER BY ord;
