-- =============================================================================
-- IDEMO PRIVATE ESCAPES — GATE 4 STAGING PREFLIGHT SCHEMA CHECK (READ-ONLY)
-- =============================================================================
-- Run BEFORE applying:
--   1. supabase/migrations/20261221000000_private_escapes_foundation.sql
--   2. supabase/migrations/20261221020000_private_escapes_direct_publication.sql
--
-- Raises an explicit exception if ANY required baseline table, enum, function,
-- trigger, or role is missing in the target staging database.
-- Zero writes. Safe to execute repeatedly.
-- =============================================================================

DO $$
DECLARE
  v_missing_tables TEXT[];
  v_missing_types TEXT[];
  v_missing_funcs TEXT[];
  v_missing_roles TEXT[];
  v_trigger_exists BOOLEAN;
BEGIN
  -- 1. Required baseline roles
  SELECT ARRAY(
    SELECT r
    FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r
    WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r)
  ) INTO v_missing_roles;

  IF COALESCE(array_length(v_missing_roles, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Missing required Supabase roles: %', v_missing_roles;
  END IF;

  -- 2. Required baseline tables
  SELECT ARRAY(
    SELECT t
    FROM unnest(ARRAY[
      'countries',
      'languages',
      'service_areas',
      'partners',
      'partner_service_areas',
      'partner_profile_content',
      'recommendations',
      'made_in_serbia_offers',
      'partner_privileges',
      'personal_requests',
      'personal_request_proposals',
      'recommendation_slot_reservations',
      'inquiries',
      'inquiry_private_contacts',
      'visitor_consents',
      'inquiry_candidates',
      'inquiry_matches',
      'partner_responses',
      'audit_logs',
      'notification_outbox',
      'system_settings'
    ]) AS t
    WHERE to_regclass('public.' || t) IS NULL
  ) INTO v_missing_tables;

  IF COALESCE(array_length(v_missing_tables, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Missing prerequisite tables in public schema: %', v_missing_tables;
  END IF;

  -- 3. Required baseline enum types
  SELECT ARRAY(
    SELECT ty
    FROM unnest(ARRAY[
      'inquiry_status',
      'match_status',
      'candidate_status',
      'partner_response_status',
      'response_type',
      'partner_status'
    ]) AS ty
    WHERE NOT EXISTS (
      SELECT 1
      FROM pg_type pt
      JOIN pg_namespace pn ON pn.oid = pt.typnamespace
      WHERE pn.nspname = 'public' AND pt.typname = ty
    )
  ) INTO v_missing_types;

  IF COALESCE(array_length(v_missing_types, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Missing prerequisite enum types: %', v_missing_types;
  END IF;

  -- 4. Required baseline functions
  SELECT ARRAY(
    SELECT fn
    FROM unnest(ARRAY[
      'generate_reference_code',
      'get_system_setting_int',
      'get_system_setting_interval',
      'validate_and_get_inquiry',
      'process_expired_offers',
      'on_notification_trigger'
    ]) AS fn
    WHERE NOT EXISTS (
      SELECT 1
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = fn
    )
  ) INTO v_missing_funcs;

  IF COALESCE(array_length(v_missing_funcs, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Missing prerequisite functions: %', v_missing_funcs;
  END IF;

  -- 5. Notification trigger on inquiry_matches must be active
  SELECT EXISTS (
    SELECT 1
    FROM pg_trigger tg
    JOIN pg_class c ON c.oid = tg.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'inquiry_matches'
      AND NOT tg.tgisinternal
      AND tg.tgenabled <> 'D'
  ) INTO v_trigger_exists;

  IF NOT v_trigger_exists THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Active notification trigger on public.inquiry_matches not found.';
  END IF;

  -- 6. Guard against accidental production auto-activation if already migrated
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'countries'
      AND column_name = 'private_escapes_enabled'
  ) THEN
    IF EXISTS (SELECT 1 FROM public.countries WHERE private_escapes_enabled IS TRUE) THEN
      RAISE EXCEPTION 'PREFLIGHT_FAILED: One or more countries already have private_escapes_enabled = TRUE. Confirm isolated staging database before proceeding.';
    END IF;
  END IF;

  RAISE NOTICE 'PREFLIGHT_PASS: All prerequisite roles, tables, enums, functions, triggers, and country hold invariants verified.';
END;
$$;
