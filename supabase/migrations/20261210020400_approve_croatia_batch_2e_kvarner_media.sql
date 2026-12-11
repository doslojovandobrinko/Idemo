-- =============================================================================
-- IDEMO CROATIA — HUMAN-APPROVED MEDIA UPDATE (BATCH 2E: KVARNER & OPATIJA)
-- Migration: 20261210020400_approve_croatia_batch_2e_kvarner_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "approve 2E" on 2026-12-10)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 2 / Batch 2E (Kvarner & Opatija)',
    'mediaApprovedAt', '2026-12-10'
  )
FROM (
  VALUES
    ('hr-kvarner-01', '/assets/countries/croatia/hr-kvarner-01.jpg'),
    ('hr-kvarner-02', '/assets/countries/croatia/hr-kvarner-02.jpg'),
    ('hr-kvarner-03', '/assets/countries/croatia/hr-kvarner-03.jpg'),
    ('hr-kvarner-04', '/assets/countries/croatia/hr-kvarner-04.jpg'),
    ('hr-kvarner-05', '/assets/countries/croatia/hr-kvarner-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'HR';

COMMIT;
