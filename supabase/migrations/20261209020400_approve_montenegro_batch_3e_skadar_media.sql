-- =============================================================================
-- IDEMO MONTENEGRO — HUMAN-APPROVED MEDIA UPDATE (BATCH 3E: SKADAR & PODGORICA)
-- Migration: 20261209020400_approve_montenegro_batch_3e_skadar_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "approve 3E" on 2026-12-09)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 3 / Batch 3E (Skadar Lake & Podgorica)',
    'mediaApprovedAt', '2026-12-09'
  )
FROM (
  VALUES
    ('me-skadar-01', '/assets/countries/montenegro/me-skadar-01.jpg'),
    ('me-skadar-02', '/assets/countries/montenegro/me-skadar-02.jpg'),
    ('me-skadar-03', '/assets/countries/montenegro/me-skadar-03.jpg'),
    ('me-skadar-04', '/assets/countries/montenegro/me-skadar-04.jpg'),
    ('me-skadar-05', '/assets/countries/montenegro/me-skadar-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'ME';

COMMIT;
