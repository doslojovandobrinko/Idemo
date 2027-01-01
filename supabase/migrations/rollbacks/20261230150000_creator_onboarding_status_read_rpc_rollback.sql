-- ============================================================================
-- IDEMO — ROLLBACK: CREATOR-EXCLUSIVE READ-ONLY PARTNER ONBOARDING STATUS RPC
-- Rollback for: supabase/migrations/20261230150000_creator_onboarding_status_read_rpc.sql
-- Non-destructive: drops only the read-only status metadata RPC.
-- ============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.idemo_creator_get_partner_onboarding_status_secure();

COMMIT;
