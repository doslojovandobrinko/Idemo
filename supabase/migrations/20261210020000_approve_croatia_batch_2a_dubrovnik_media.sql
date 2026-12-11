-- =============================================================================
-- IDEMO CROATIA — HUMAN-APPROVED MEDIA UPDATE (BATCH 2A: DUBROVNIK & SOUTH DALMATIA)
-- Migration: 20261210020000_approve_croatia_batch_2a_dubrovnik_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: Explicitly approved by
--     Creator via "approve 2A" on 2026-12-10)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', 'Phase 2 / Batch 2A (Dubrovnik & South Dalmatia)',
    'mediaApprovedAt', '2026-12-10'
  )
FROM (
  VALUES
    ('hr-dubrovnik-01', '/assets/countries/croatia/hr-dubrovnik-01.jpg'),
    ('hr-dubrovnik-02', '/assets/countries/croatia/hr-dubrovnik-02.jpg'),
    ('hr-dubrovnik-03', '/assets/countries/croatia/hr-dubrovnik-03.jpg'),
    ('hr-dubrovnik-04', '/assets/countries/croatia/hr-dubrovnik-04.jpg'),
    ('hr-dubrovnik-05', '/assets/countries/croatia/hr-dubrovnik-05.jpg')
) AS v(source_id, new_image_url)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'HR';

COMMIT;
