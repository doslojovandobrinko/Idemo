-- =============================================================================
-- IDEMO CROATIA — HUMAN-APPROVED MEDIA UPDATE (BATCH 2B: SPLIT & CENTRAL ISLANDS)
-- Migration: 20261210020100_approve_croatia_batch_2b_split_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "approve 2B" on 2026-12-10)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 2 / Batch 2B (Split & Central Islands)',
    'mediaApprovedAt', '2026-12-10'
  )
FROM (
  VALUES
    ('hr-split-01', '/assets/countries/croatia/hr-split-01.jpg'),
    ('hr-split-02', '/assets/countries/croatia/hr-split-02.jpg'),
    ('hr-split-03', '/assets/countries/croatia/hr-split-03.jpg'),
    ('hr-split-04', '/assets/countries/croatia/hr-split-04.jpg'),
    ('hr-split-05', '/assets/countries/croatia/hr-split-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'HR';

COMMIT;
