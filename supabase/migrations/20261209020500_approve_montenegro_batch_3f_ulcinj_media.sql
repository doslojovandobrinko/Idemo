-- =============================================================================
-- IDEMO MONTENEGRO — HUMAN-APPROVED MEDIA UPDATE (BATCH 3F: ULCINJ & BAR)
-- Migration: 20261209020500_approve_montenegro_batch_3f_ulcinj_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "approve 3F" on 2026-12-09)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 3 / Batch 3F (Ulcinj & Bar Coast)',
    'mediaApprovedAt', '2026-12-09'
  )
FROM (
  VALUES
    ('me-ulcinj-01', '/assets/countries/montenegro/me-ulcinj-01.jpg'),
    ('me-ulcinj-02', '/assets/countries/montenegro/me-ulcinj-02.jpg'),
    ('me-ulcinj-03', '/assets/countries/montenegro/me-ulcinj-03.jpg'),
    ('me-ulcinj-04', '/assets/countries/montenegro/me-ulcinj-04.jpg'),
    ('me-ulcinj-05', '/assets/countries/montenegro/me-ulcinj-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'ME';

COMMIT;
