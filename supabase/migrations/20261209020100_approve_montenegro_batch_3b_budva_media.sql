-- =============================================================================
-- IDEMO MONTENEGRO — HUMAN-APPROVED MEDIA UPDATE (BATCH 3B: BUDVA & RIVIERA)
-- Migration: 20261209020100_approve_montenegro_batch_3b_budva_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "approve 3B" on 2026-12-09)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 3 / Batch 3B (Budva & Coastal Riviera)',
    'mediaApprovedAt', '2026-12-09'
  )
FROM (
  VALUES
    ('me-budva-01', '/assets/countries/montenegro/me-budva-01.jpg'),
    ('me-budva-02', '/assets/countries/montenegro/me-budva-02.jpg'),
    ('me-budva-03', '/assets/countries/montenegro/me-budva-03.jpg'),
    ('me-budva-04', '/assets/countries/montenegro/me-budva-04.jpg'),
    ('me-budva-05', '/assets/countries/montenegro/me-budva-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'ME';

COMMIT;
