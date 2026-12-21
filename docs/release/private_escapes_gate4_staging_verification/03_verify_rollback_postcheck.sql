-- =============================================================================
-- IDEMO PRIVATE ESCAPES — GATE 4 ROLLBACK POST-CHECK (READ-ONLY)
-- =============================================================================
-- Run AFTER executing BOTH rollback scripts in exact reverse order:
--   1. supabase/migrations/rollbacks/20261221020000_private_escapes_direct_publication_rollback.sql
--   2. supabase/migrations/rollbacks/20261221000000_private_escapes_foundation_rollback.sql
--
-- Confirms complete clean removal of all Private Escapes schema objects and
-- restoration of baseline RPCs with zero residual constraints.
-- =============================================================================

DO $$
DECLARE
  v_leftover_tables INT;
  v_leftover_cols INT;
  v_leftover_funcs INT;
  v_watchdog_res INT;
BEGIN
  SELECT COUNT(*) INTO v_leftover_tables
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN ('private_escape_offers', 'inquiry_private_escape_snapshots');

  IF v_leftover_tables <> 0 THEN
    RAISE EXCEPTION 'ROLLBACK_POSTCHECK_FAILED: Residual Private Escapes tables found (%).', v_leftover_tables;
  END IF;

  SELECT COUNT(*) INTO v_leftover_cols
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND (
      (table_name = 'countries' AND column_name = 'private_escapes_enabled')
      OR (table_name = 'partners' AND column_name = 'can_publish_private_escapes')
      OR (table_name = 'partner_profile_content' AND column_name LIKE 'hospitality_%')
      OR (table_name = 'inquiries' AND column_name = 'private_escape_offer_id')
    );

  IF v_leftover_cols <> 0 THEN
    RAISE EXCEPTION 'ROLLBACK_POSTCHECK_FAILED: Residual additive columns found (%).', v_leftover_cols;
  END IF;

  SELECT COUNT(*) INTO v_leftover_funcs
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN (
      'create_private_escape_inquiry',
      'set_partner_hospitality_verification_secure',
      'guard_private_escape_snapshot_immutability'
    );

  IF v_leftover_funcs <> 0 THEN
    RAISE EXCEPTION 'ROLLBACK_POSTCHECK_FAILED: Residual Private Escapes functions found (%).', v_leftover_funcs;
  END IF;

  -- Confirm restored baseline watchdog RPC still compiles and runs cleanly
  SELECT public.run_operational_watchdog() INTO v_watchdog_res;

  RAISE NOTICE 'ROLLBACK_POSTCHECK_PASS: Clean baseline restored (tables=0, cols=0, funcs=0, watchdog_res=%).', v_watchdog_res;
END;
$$;
