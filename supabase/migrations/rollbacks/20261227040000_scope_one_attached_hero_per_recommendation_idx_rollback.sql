-- ============================================================================
-- IDEMO — ROLLBACK: SCOPE LEGACY ONE-ATTACHED PARTIAL UNIQUE INDEX TO HERO
-- Rollback for: 20261227040000_scope_one_attached_hero_per_recommendation_idx.sql
-- Governance Version: 1.3
--
-- Restores the exact verbatim pre-fix partial unique index definition.
-- Note: requires no recommendation to have >1 row with status = 'attached'.
-- ============================================================================

BEGIN;

DROP INDEX IF EXISTS public.recommendation_media_assets_one_attached_per_reservation_idx;

CREATE UNIQUE INDEX recommendation_media_assets_one_attached_per_reservation_idx
  ON public.recommendation_media_assets USING btree (reserved_recommendation_id)
  WHERE ((status = 'attached'::text) AND (reserved_recommendation_id IS NOT NULL));

COMMIT;
