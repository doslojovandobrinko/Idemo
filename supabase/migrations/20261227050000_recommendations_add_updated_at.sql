-- ============================================================================
-- IDEMO — ADD MISSING updated_at COLUMN TO public.recommendations
-- Migration: 20261227050000_recommendations_add_updated_at.sql
-- Governance Version: 1.3
--
-- Root Cause Fixed:
--   `public.recommendations` lacked an `updated_at` column while
--   `idemo_creator_approve_recommendation_media_secure`,
--   `idemo_commit_country_release_secure`, and
--   `idemo_rollback_country_release_secure` all execute
--   `UPDATE public.recommendations SET ..., updated_at = v_now`.
--   Postgres threw `column "updated_at" of relation "recommendations" does not exist`,
--   which the frontend misclassified via `isMissingBackendFunctionError` ("does not exist").
--
-- Minimal Additive Correction:
--   Add `updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())`
--   to `public.recommendations` without modifying existing rows, IDs, or RPCs.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.recommendations') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.recommendations table is missing.';
  END IF;
END $$;

ALTER TABLE public.recommendations
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

COMMIT;
