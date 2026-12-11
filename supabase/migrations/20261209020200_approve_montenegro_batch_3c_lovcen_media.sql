-- =============================================================================
-- IDEMO MONTENEGRO — HUMAN-APPROVED MEDIA UPDATE (BATCH 3C: LOVĆEN & CETINJE)
-- Migration: 20261209020200_approve_montenegro_batch_3c_lovcen_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "approve 3C" on 2026-12-09)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 3 / Batch 3C (Lovćen & Cetinje)',
    'mediaApprovedAt', '2026-12-09'
  )
FROM (
  VALUES
    ('me-lovcen-01', '/assets/countries/montenegro/me-lovcen-01.jpg'),
    ('me-lovcen-02', '/assets/countries/montenegro/me-lovcen-02.jpg'),
    ('me-lovcen-03', '/assets/countries/montenegro/me-lovcen-03.jpg'),
    ('me-lovcen-04', '/assets/countries/montenegro/me-lovcen-04.jpg'),
    ('me-lovcen-05', '/assets/countries/montenegro/me-lovcen-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'ME';

COMMIT;
