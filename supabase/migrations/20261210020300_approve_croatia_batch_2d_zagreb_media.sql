-- =============================================================================
-- IDEMO CROATIA — HUMAN-APPROVED MEDIA UPDATE (BATCH 2D: ZAGREB & ZAGORJE)
-- Migration: 20261210020300_approve_croatia_batch_2d_zagreb_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "Approve 2d" on 2026-12-10)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 2 / Batch 2D (Zagreb & Zagorje)',
    'mediaApprovedAt', '2026-12-10'
  )
FROM (
  VALUES
    ('hr-zagreb-01', '/assets/countries/croatia/hr-zagreb-01.jpg'),
    ('hr-zagreb-02', '/assets/countries/croatia/hr-zagreb-02.jpg'),
    ('hr-zagreb-03', '/assets/countries/croatia/hr-zagreb-03.jpg'),
    ('hr-zagreb-04', '/assets/countries/croatia/hr-zagreb-04.jpg'),
    ('hr-zagreb-05', '/assets/countries/croatia/hr-zagreb-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'HR';

COMMIT;
