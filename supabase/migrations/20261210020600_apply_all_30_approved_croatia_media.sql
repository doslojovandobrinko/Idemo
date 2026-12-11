-- =============================================================================
-- IDEMO CROATIA — COMBINED HUMAN-APPROVED MEDIA UPDATE (ALL 30 PLACES)
-- Migration: 20261210020600_apply_all_30_approved_croatia_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: All 6 regional batches
--     2A–2F explicitly reviewed and approved by Creator on 2026-12-10)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', v.batch_label,
    'mediaApprovedAt', '2026-12-10'
  )
FROM (
  VALUES
    -- Batch 2A: Dubrovnik & South Dalmatia (approved via "approve 2A")
    ('hr-dubrovnik-01', '/assets/countries/croatia/hr-dubrovnik-01.jpg', 'Phase 2 / Batch 2A (Dubrovnik & South Dalmatia)'),
    ('hr-dubrovnik-02', '/assets/countries/croatia/hr-dubrovnik-02.jpg', 'Phase 2 / Batch 2A (Dubrovnik & South Dalmatia)'),
    ('hr-dubrovnik-03', '/assets/countries/croatia/hr-dubrovnik-03.jpg', 'Phase 2 / Batch 2A (Dubrovnik & South Dalmatia)'),
    ('hr-dubrovnik-04', '/assets/countries/croatia/hr-dubrovnik-04.jpg', 'Phase 2 / Batch 2A (Dubrovnik & South Dalmatia)'),
    ('hr-dubrovnik-05', '/assets/countries/croatia/hr-dubrovnik-05.jpg', 'Phase 2 / Batch 2A (Dubrovnik & South Dalmatia)'),
    -- Batch 2B: Split & Central Islands (approved via "approve 2B")
    ('hr-split-01', '/assets/countries/croatia/hr-split-01.jpg', 'Phase 2 / Batch 2B (Split & Central Islands)'),
    ('hr-split-02', '/assets/countries/croatia/hr-split-02.jpg', 'Phase 2 / Batch 2B (Split & Central Islands)'),
    ('hr-split-03', '/assets/countries/croatia/hr-split-03.jpg', 'Phase 2 / Batch 2B (Split & Central Islands)'),
    ('hr-split-04', '/assets/countries/croatia/hr-split-04.jpg', 'Phase 2 / Batch 2B (Split & Central Islands)'),
    ('hr-split-05', '/assets/countries/croatia/hr-split-05.jpg', 'Phase 2 / Batch 2B (Split & Central Islands)'),
    -- Batch 2C: Istria (approved via "approve 2C")
    ('hr-istria-01', '/assets/countries/croatia/hr-istria-01.jpg', 'Phase 2 / Batch 2C (Istria)'),
    ('hr-istria-02', '/assets/countries/croatia/hr-istria-02.jpg', 'Phase 2 / Batch 2C (Istria)'),
    ('hr-istria-03', '/assets/countries/croatia/hr-istria-03.jpg', 'Phase 2 / Batch 2C (Istria)'),
    ('hr-istria-04', '/assets/countries/croatia/hr-istria-04.jpg', 'Phase 2 / Batch 2C (Istria)'),
    ('hr-istria-05', '/assets/countries/croatia/hr-istria-05.jpg', 'Phase 2 / Batch 2C (Istria)'),
    -- Batch 2D: Zagreb & Zagorje (approved via "Approve 2d")
    ('hr-zagreb-01', '/assets/countries/croatia/hr-zagreb-01.jpg', 'Phase 2 / Batch 2D (Zagreb & Zagorje)'),
    ('hr-zagreb-02', '/assets/countries/croatia/hr-zagreb-02.jpg', 'Phase 2 / Batch 2D (Zagreb & Zagorje)'),
    ('hr-zagreb-03', '/assets/countries/croatia/hr-zagreb-03.jpg', 'Phase 2 / Batch 2D (Zagreb & Zagorje)'),
    ('hr-zagreb-04', '/assets/countries/croatia/hr-zagreb-04.jpg', 'Phase 2 / Batch 2D (Zagreb & Zagorje)'),
    ('hr-zagreb-05', '/assets/countries/croatia/hr-zagreb-05.jpg', 'Phase 2 / Batch 2D (Zagreb & Zagorje)'),
    -- Batch 2E: Kvarner & Opatija (approved via "approve 2E")
    ('hr-kvarner-01', '/assets/countries/croatia/hr-kvarner-01.jpg', 'Phase 2 / Batch 2E (Kvarner & Opatija)'),
    ('hr-kvarner-02', '/assets/countries/croatia/hr-kvarner-02.jpg', 'Phase 2 / Batch 2E (Kvarner & Opatija)'),
    ('hr-kvarner-03', '/assets/countries/croatia/hr-kvarner-03.jpg', 'Phase 2 / Batch 2E (Kvarner & Opatija)'),
    ('hr-kvarner-04', '/assets/countries/croatia/hr-kvarner-04.jpg', 'Phase 2 / Batch 2E (Kvarner & Opatija)'),
    ('hr-kvarner-05', '/assets/countries/croatia/hr-kvarner-05.jpg', 'Phase 2 / Batch 2E (Kvarner & Opatija)'),
    -- Batch 2F: Zadar & Plitvice Lakes (approved via "approve 2F")
    ('hr-zadar-01', '/assets/countries/croatia/hr-zadar-01.jpg', 'Phase 2 / Batch 2F (Zadar & Plitvice Lakes)'),
    ('hr-zadar-02', '/assets/countries/croatia/hr-zadar-02.jpg', 'Phase 2 / Batch 2F (Zadar & Plitvice Lakes)'),
    ('hr-zadar-03', '/assets/countries/croatia/hr-zadar-03.jpg', 'Phase 2 / Batch 2F (Zadar & Plitvice Lakes)'),
    ('hr-zadar-04', '/assets/countries/croatia/hr-zadar-04.jpg', 'Phase 2 / Batch 2F (Zadar & Plitvice Lakes)'),
    ('hr-zadar-05', '/assets/countries/croatia/hr-zadar-05.jpg', 'Phase 2 / Batch 2F (Zadar & Plitvice Lakes)')
) AS v(source_id, new_image_url, batch_label)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'HR';

COMMIT;
