-- =============================================================================
-- IDEMO CROATIA — HUMAN-APPROVED MEDIA UPDATE (BATCH 2C: ISTRIA)
-- Migration: 20261210020200_approve_croatia_batch_2c_istria_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "approve 2C" on 2026-12-10)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 2 / Batch 2C (Istria)',
    'mediaApprovedAt', '2026-12-10'
  )
FROM (
  VALUES
    ('hr-istria-01', '/assets/countries/croatia/hr-istria-01.jpg'),
    ('hr-istria-02', '/assets/countries/croatia/hr-istria-02.jpg'),
    ('hr-istria-03', '/assets/countries/croatia/hr-istria-03.jpg'),
    ('hr-istria-04', '/assets/countries/croatia/hr-istria-04.jpg'),
    ('hr-istria-05', '/assets/countries/croatia/hr-istria-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'HR';

COMMIT;
