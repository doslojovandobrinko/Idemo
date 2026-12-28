-- ============================================================================
-- IDEMO — ROLLBACK: REMOVE updated_at COLUMN FROM public.recommendations
-- Rollback for: 20261227050000_recommendations_add_updated_at.sql
-- Governance Version: 1.3
-- ============================================================================

BEGIN;

ALTER TABLE public.recommendations
  DROP COLUMN IF EXISTS updated_at;

COMMIT;
