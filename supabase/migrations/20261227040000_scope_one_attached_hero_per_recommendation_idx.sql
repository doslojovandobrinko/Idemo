-- ============================================================================
-- IDEMO — SCOPE LEGACY ONE-ATTACHED PARTIAL UNIQUE INDEX TO HERO ROLE ONLY
-- Migration: 20261227040000_scope_one_attached_hero_per_recommendation_idx.sql
-- Governance Version: 1.3 (Principle 40; Media Asset Integrity)
--
-- Root Cause Fixed:
--   Legacy unique index `recommendation_media_assets_one_attached_per_reservation_idx`
--   was created before `media_role` ('hero' | 'gallery' | 'country_artwork') existed:
--     ON public.recommendation_media_assets (reserved_recommendation_id)
--     WHERE ((status = 'attached'::text) AND (reserved_recommendation_id IS NOT NULL))
--   When `idemo_creator_approve_recommendation_media_secure` attaches 1 hero +
--   1..N gallery photographs for the same recommendation, the legacy index blocks
--   gallery attachment with duplicate key error.
--
-- Minimal Correction:
--   Scope `recommendation_media_assets_one_attached_per_reservation_idx` to
--   `media_role = 'hero'::text`, preserving the strict invariant of at most one
--   attached hero per recommendation while allowing approved gallery photographs.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.recommendation_media_assets') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.recommendation_media_assets table is missing.';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'recommendation_media_assets'
      AND column_name = 'media_role'
  ) THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.recommendation_media_assets.media_role column is missing.';
  END IF;
END $$;

DROP INDEX IF EXISTS public.recommendation_media_assets_one_attached_per_reservation_idx;

CREATE UNIQUE INDEX recommendation_media_assets_one_attached_per_reservation_idx
  ON public.recommendation_media_assets USING btree (reserved_recommendation_id)
  WHERE ((status = 'attached'::text) AND (reserved_recommendation_id IS NOT NULL) AND (media_role = 'hero'::text));

COMMIT;
