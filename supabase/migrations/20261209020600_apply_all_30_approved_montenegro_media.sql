-- =============================================================================
-- IDEMO MONTENEGRO — COMBINED HUMAN-APPROVED MEDIA UPDATE (ALL 30 PLACES)
-- Migration: 20261209020600_apply_all_30_approved_montenegro_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: All 6 regional batches
--     3A–3F explicitly reviewed and approved by Creator on 2026-12-09)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', v.batch_label,
    'mediaApprovedAt', '2026-12-09'
  )
FROM (
  VALUES
    -- Batch 3A: Boka Bay & Kotor (approved via "approve 3A")
    ('me-boka-01', '/assets/countries/montenegro/me-boka-01.jpg', 'Phase 3 / Batch 3A (Boka Bay & Kotor)'),
    ('me-boka-02', '/assets/countries/montenegro/me-boka-02.jpg', 'Phase 3 / Batch 3A (Boka Bay & Kotor)'),
    ('me-boka-03', '/assets/countries/montenegro/me-boka-03.jpg', 'Phase 3 / Batch 3A (Boka Bay & Kotor)'),
    ('me-boka-04', '/assets/countries/montenegro/me-boka-04.jpg', 'Phase 3 / Batch 3A (Boka Bay & Kotor)'),
    ('me-boka-05', '/assets/countries/montenegro/me-boka-05.jpg', 'Phase 3 / Batch 3A (Boka Bay & Kotor)'),
    -- Batch 3B: Budva & Coastal Riviera (approved via "approve 3B")
    ('me-budva-01', '/assets/countries/montenegro/me-budva-01.jpg', 'Phase 3 / Batch 3B (Budva & Coastal Riviera)'),
    ('me-budva-02', '/assets/countries/montenegro/me-budva-02.jpg', 'Phase 3 / Batch 3B (Budva & Coastal Riviera)'),
    ('me-budva-03', '/assets/countries/montenegro/me-budva-03.jpg', 'Phase 3 / Batch 3B (Budva & Coastal Riviera)'),
    ('me-budva-04', '/assets/countries/montenegro/me-budva-04.jpg', 'Phase 3 / Batch 3B (Budva & Coastal Riviera)'),
    ('me-budva-05', '/assets/countries/montenegro/me-budva-05.jpg', 'Phase 3 / Batch 3B (Budva & Coastal Riviera)'),
    -- Batch 3C: Lovćen & Cetinje (approved via "approve 3C")
    ('me-lovcen-01', '/assets/countries/montenegro/me-lovcen-01.jpg', 'Phase 3 / Batch 3C (Lovćen & Cetinje)'),
    ('me-lovcen-02', '/assets/countries/montenegro/me-lovcen-02.jpg', 'Phase 3 / Batch 3C (Lovćen & Cetinje)'),
    ('me-lovcen-03', '/assets/countries/montenegro/me-lovcen-03.jpg', 'Phase 3 / Batch 3C (Lovćen & Cetinje)'),
    ('me-lovcen-04', '/assets/countries/montenegro/me-lovcen-04.jpg', 'Phase 3 / Batch 3C (Lovćen & Cetinje)'),
    ('me-lovcen-05', '/assets/countries/montenegro/me-lovcen-05.jpg', 'Phase 3 / Batch 3C (Lovćen & Cetinje)'),
    -- Batch 3D: Durmitor & Tara North (approved via "approve 3D")
    ('me-durmitor-01', '/assets/countries/montenegro/me-durmitor-01.jpg', 'Phase 3 / Batch 3D (Durmitor & Tara North)'),
    ('me-durmitor-02', '/assets/countries/montenegro/me-durmitor-02.jpg', 'Phase 3 / Batch 3D (Durmitor & Tara North)'),
    ('me-durmitor-03', '/assets/countries/montenegro/me-durmitor-03.jpg', 'Phase 3 / Batch 3D (Durmitor & Tara North)'),
    ('me-durmitor-04', '/assets/countries/montenegro/me-durmitor-04.jpg', 'Phase 3 / Batch 3D (Durmitor & Tara North)'),
    ('me-durmitor-05', '/assets/countries/montenegro/me-durmitor-05.jpg', 'Phase 3 / Batch 3D (Durmitor & Tara North)'),
    -- Batch 3E: Skadar Lake & Podgorica (approved via "approve 3E")
    ('me-skadar-01', '/assets/countries/montenegro/me-skadar-01.jpg', 'Phase 3 / Batch 3E (Skadar Lake & Podgorica)'),
    ('me-skadar-02', '/assets/countries/montenegro/me-skadar-02.jpg', 'Phase 3 / Batch 3E (Skadar Lake & Podgorica)'),
    ('me-skadar-03', '/assets/countries/montenegro/me-skadar-03.jpg', 'Phase 3 / Batch 3E (Skadar Lake & Podgorica)'),
    ('me-skadar-04', '/assets/countries/montenegro/me-skadar-04.jpg', 'Phase 3 / Batch 3E (Skadar Lake & Podgorica)'),
    ('me-skadar-05', '/assets/countries/montenegro/me-skadar-05.jpg', 'Phase 3 / Batch 3E (Skadar Lake & Podgorica)'),
    -- Batch 3F: Ulcinj & Bar Coast (approved via "approve 3F")
    ('me-ulcinj-01', '/assets/countries/montenegro/me-ulcinj-01.jpg', 'Phase 3 / Batch 3F (Ulcinj & Bar Coast)'),
    ('me-ulcinj-02', '/assets/countries/montenegro/me-ulcinj-02.jpg', 'Phase 3 / Batch 3F (Ulcinj & Bar Coast)'),
    ('me-ulcinj-03', '/assets/countries/montenegro/me-ulcinj-03.jpg', 'Phase 3 / Batch 3F (Ulcinj & Bar Coast)'),
    ('me-ulcinj-04', '/assets/countries/montenegro/me-ulcinj-04.jpg', 'Phase 3 / Batch 3F (Ulcinj & Bar Coast)'),
    ('me-ulcinj-05', '/assets/countries/montenegro/me-ulcinj-05.jpg', 'Phase 3 / Batch 3F (Ulcinj & Bar Coast)')
) AS v(source_id, new_image_url, batch_label)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'ME';

COMMIT;
