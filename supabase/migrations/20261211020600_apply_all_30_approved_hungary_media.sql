-- =============================================================================
-- IDEMO HUNGARY — COMBINED HUMAN-APPROVED MEDIA UPDATE (ALL 30 PLACES)
-- Migration: 20261211020600_apply_all_30_approved_hungary_media.sql
--
-- Governance Compliance:
--   - Principle 29 (Every Change Has A Reason)
--   - Principle 36 (Single Source of Truth in Supabase)
--   - Principle 40 (Human-Only Media Change Authority: All 6 regional batches
--     explicitly reviewed and approved by Creator on 2026-12-11)
-- =============================================================================

BEGIN;

UPDATE public.recommendations
SET
  image_url = v.new_image_url,
  metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
    'mediaReviewStatus', 'HUMAN_APPROVED',
    'mediaApprovedBy', 'Creator',
    'mediaApprovedBatch', v.batch_label,
    'mediaApprovedAt', '2026-12-11'
  )
FROM (
  VALUES
    -- Batch 2: Budapest & Danube Bend
    ('hu-budapest-01', '/assets/countries/hungary/hu-budapest-01.jpg', 'Phase 2 / Batch 2 (Budapest & Danube Bend)'),
    ('hu-budapest-02', '/assets/countries/hungary/hu-budapest-02.jpg', 'Phase 2 / Batch 2 (Budapest & Danube Bend)'),
    ('hu-budapest-03', '/assets/countries/hungary/hu-budapest-03.jpg', 'Phase 2 / Batch 2 (Budapest & Danube Bend)'),
    ('hu-budapest-04', '/assets/countries/hungary/hu-budapest-04.jpg', 'Phase 2 / Batch 2 (Budapest & Danube Bend)'),
    ('hu-budapest-05', '/assets/countries/hungary/hu-budapest-05.jpg', 'Phase 2 / Batch 2 (Budapest & Danube Bend)'),
    -- Batch 3: Lake Balaton & Tihany
    ('hu-balaton-01', '/assets/countries/hungary/hu-balaton-01.jpg', 'Phase 2 / Batch 3 (Lake Balaton & Tihany)'),
    ('hu-balaton-02', '/assets/countries/hungary/hu-balaton-02.jpg', 'Phase 2 / Batch 3 (Lake Balaton & Tihany)'),
    ('hu-balaton-03', '/assets/countries/hungary/hu-balaton-03.jpg', 'Phase 2 / Batch 3 (Lake Balaton & Tihany)'),
    ('hu-balaton-04', '/assets/countries/hungary/hu-balaton-04.jpg', 'Phase 2 / Batch 3 (Lake Balaton & Tihany)'),
    ('hu-balaton-05', '/assets/countries/hungary/hu-balaton-05.jpg', 'Phase 2 / Batch 3 (Lake Balaton & Tihany)'),
    -- Batch 4: Tokaj & Zemplén Wine Country
    ('hu-tokaj-01', '/assets/countries/hungary/hu-tokaj-01.jpg', 'Phase 2 / Batch 4 (Tokaj & Zemplén Wine Country)'),
    ('hu-tokaj-02', '/assets/countries/hungary/hu-tokaj-02.jpg', 'Phase 2 / Batch 4 (Tokaj & Zemplén Wine Country)'),
    ('hu-tokaj-03', '/assets/countries/hungary/hu-tokaj-03.jpg', 'Phase 2 / Batch 4 (Tokaj & Zemplén Wine Country)'),
    ('hu-tokaj-04', '/assets/countries/hungary/hu-tokaj-04.jpg', 'Phase 2 / Batch 4 (Tokaj & Zemplén Wine Country)'),
    ('hu-tokaj-05', '/assets/countries/hungary/hu-tokaj-05.jpg', 'Phase 2 / Batch 4 (Tokaj & Zemplén Wine Country)'),
    -- Batch 5: Eger, Bükk & Hortobágy
    ('hu-eger-01', '/assets/countries/hungary/hu-eger-01.jpg', 'Phase 2 / Batch 5 (Eger, Bükk & Hortobágy)'),
    ('hu-eger-02', '/assets/countries/hungary/hu-eger-02.jpg', 'Phase 2 / Batch 5 (Eger, Bükk & Hortobágy)'),
    ('hu-eger-03', '/assets/countries/hungary/hu-eger-03.jpg', 'Phase 2 / Batch 5 (Eger, Bükk & Hortobágy)'),
    ('hu-eger-04', '/assets/countries/hungary/hu-eger-04.jpg', 'Phase 2 / Batch 5 (Eger, Bükk & Hortobágy)'),
    ('hu-eger-05', '/assets/countries/hungary/hu-eger-05.jpg', 'Phase 2 / Batch 5 (Eger, Bükk & Hortobágy)'),
    -- Batch 6: Pécs & Villány South
    ('hu-pecs-01', '/assets/countries/hungary/hu-pecs-01.jpg', 'Phase 2 / Batch 6 (Pécs & Villány South)'),
    ('hu-pecs-02', '/assets/countries/hungary/hu-pecs-02.jpg', 'Phase 2 / Batch 6 (Pécs & Villány South)'),
    ('hu-pecs-03', '/assets/countries/hungary/hu-pecs-03.jpg', 'Phase 2 / Batch 6 (Pécs & Villány South)'),
    ('hu-pecs-04', '/assets/countries/hungary/hu-pecs-04.jpg', 'Phase 2 / Batch 6 (Pécs & Villány South)'),
    ('hu-pecs-05', '/assets/countries/hungary/hu-pecs-05.jpg', 'Phase 2 / Batch 6 (Pécs & Villány South)'),
    -- Batch 7: Győr, Pannonhalma & Sopron
    ('hu-gyor-01', '/assets/countries/hungary/hu-gyor-01.jpg', 'Phase 2 / Batch 7 (Győr, Pannonhalma & Sopron)'),
    ('hu-gyor-02', '/assets/countries/hungary/hu-gyor-02.jpg', 'Phase 2 / Batch 7 (Győr, Pannonhalma & Sopron)'),
    ('hu-gyor-03', '/assets/countries/hungary/hu-gyor-03.jpg', 'Phase 2 / Batch 7 (Győr, Pannonhalma & Sopron)'),
    ('hu-gyor-04', '/assets/countries/hungary/hu-gyor-04.jpg', 'Phase 2 / Batch 7 (Győr, Pannonhalma & Sopron)'),
    ('hu-gyor-05', '/assets/countries/hungary/hu-gyor-05.jpg', 'Phase 2 / Batch 7 (Győr, Pannonhalma & Sopron)')
) AS v(source_id, new_image_url, batch_label)
WHERE public.recommendations.source_id = v.source_id
  AND public.recommendations.country_code = 'HU';

COMMIT;
