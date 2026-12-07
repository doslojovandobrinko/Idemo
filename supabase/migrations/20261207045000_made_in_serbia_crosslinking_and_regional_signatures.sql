-- ============================================================================
-- IDEMO MADE IN SERBIA V1 — CROSS-LINKING EXPANSION & REGIONAL SIGNATURES
-- Migration: 20261207045000_made_in_serbia_crosslinking_and_regional_signatures.sql
-- Governance: Principles 30, 36, 38, 40
-- Covers:
--   1. Adds Studio-controlled `regional_signature` opt-in flag on
--      `public.made_in_serbia_products` (fail-safe FALSE by default) for the
--      capped Tier 2 "Worth bringing home from [Region]" fallback.
--   2. Marks the 5 published regional baseline products as regional signatures
--      (one signature per region: Vojvodina, West Serbia, Šumadija, South Serbia, East Serbia).
--   3. Expands geographically verified Tier 1 curated cross-links across
--      existing Serbia recommendations (`ON CONFLICT DO NOTHING`, fully idempotent).
-- ============================================================================

BEGIN;

-- 1. Studio-controlled regional signature opt-in column (fail-safe FALSE)
ALTER TABLE public.made_in_serbia_products
  ADD COLUMN IF NOT EXISTS regional_signature BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Enable regional signature on the 5 verified regional baseline icons (1 per region)
UPDATE public.made_in_serbia_products
SET regional_signature = TRUE, updated_at = NOW()
WHERE slug IN (
  'mis-karlovci-bermet',
  'mis-mackat-prsuta',
  'mis-sumadija-rakia',
  'mis-pirot-kilim',
  'mis-homolje-honey'
)
AND publication_status = 'published';

-- 3. Expand geographically verified Tier 1 curated cross-links (idempotent)

-- 3A. Karlovci bermet (Sremski Karlovci / Fruška Gora / Novi Sad corridor + Belgrade tasting bridge)
INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = '6'),
  CASE r.source_id
    WHEN '6' THEN 0
    WHEN '21' THEN 1
    WHEN '78' THEN 2
    WHEN '156' THEN 3
    WHEN '162' THEN 4
    WHEN '73' THEN 5
    WHEN 'G-08' THEN 6
    WHEN '72' THEN 7
    WHEN '152' THEN 8
    WHEN '69' THEN 9
    WHEN '10' THEN 10
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r
  ON r.source_id IN ('6', '21', '78', '156', '162', '73', 'G-08', '72', '152', '69', '10')
WHERE p.slug = 'mis-karlovci-bermet'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

-- 3B. Mačkat pršuta (Mačkat / Zlatibor / Užice / Mokra Gora / Tara / Uvac West Serbia corridor)
INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = '44'),
  CASE r.source_id
    WHEN '44' THEN 0
    WHEN '22' THEN 1
    WHEN '30' THEN 2
    WHEN '82' THEN 3
    WHEN '66' THEN 4
    WHEN '8' THEN 5
    WHEN 'G-01' THEN 6
    WHEN '32' THEN 7
    WHEN '12' THEN 8
    WHEN 'PKG-008' THEN 9
    WHEN '1' THEN 10
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r
  ON r.source_id IN ('44', '22', '30', '82', '66', '8', 'G-01', '32', '12', 'PKG-008', '1')
WHERE p.slug = 'mis-mackat-prsuta'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

-- 3C. Šumadija plum rakia (Topola / Oplenac / Šumadija / Central Serbia distillery corridor + Belgrade Rakia Bar)
INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = '63'),
  CASE r.source_id
    WHEN '63' THEN 0
    WHEN '56' THEN 1
    WHEN '55' THEN 2
    WHEN 'G-05' THEN 3
    WHEN '11' THEN 4
    WHEN '125' THEN 5
    WHEN '10' THEN 6
    WHEN '158' THEN 7
    WHEN '161' THEN 8
    WHEN '163' THEN 9
    WHEN '38' THEN 10
    WHEN '4' THEN 11
    WHEN 'PKG-024' THEN 12
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r
  ON r.source_id IN ('63', '56', '55', 'G-05', '11', '125', '10', '158', '161', '163', '38', '4', 'PKG-024')
WHERE p.slug = 'mis-sumadija-rakia'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

-- 3D. Pirot kilim (Pirot / Stara Planina / Suva Planina / Niš South & Southeast Serbia corridor)
INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = '67'),
  CASE r.source_id
    WHEN '67' THEN 0
    WHEN 'G-02' THEN 1
    WHEN 'PKG-006' THEN 2
    WHEN '52' THEN 3
    WHEN '59' THEN 4
    WHEN '26' THEN 5
    WHEN '160' THEN 6
    WHEN 'F1-02' THEN 7
    WHEN 'F1-03' THEN 8
    WHEN '45' THEN 9
    WHEN '49' THEN 10
    WHEN '154' THEN 11
    WHEN 'G-07' THEN 12
    WHEN 'PKG-016' THEN 13
    WHEN '140' THEN 14
    WHEN '106' THEN 15
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r
  ON r.source_id IN ('67', 'G-02', 'PKG-006', '52', '59', '26', '160', 'F1-02', 'F1-03', '45', '49', '154', 'G-07', 'PKG-016', '140', '106')
WHERE p.slug = 'mis-pirot-kilim'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

-- 3E. Homolje mountain honey (Homolje / Despotovac / Beljanica / Đerdap / Rtanj / East Serbia corridor + apitherapy)
INSERT INTO public.made_in_serbia_product_recommendations (product_id, recommendation_id, is_primary, display_order)
SELECT
  p.id,
  r.id,
  (r.source_id = '107'),
  CASE r.source_id
    WHEN '107' THEN 0
    WHEN '2' THEN 1
    WHEN '46' THEN 2
    WHEN 'F1-08' THEN 3
    WHEN 'PKG-018' THEN 4
    WHEN '19' THEN 5
    WHEN '18' THEN 6
    WHEN '20' THEN 7
    WHEN 'F1-05' THEN 8
    WHEN '83' THEN 9
    WHEN '48' THEN 10
    WHEN '28' THEN 11
    WHEN 'F1-01' THEN 12
    WHEN '16' THEN 13
    WHEN '25' THEN 14
    WHEN 'PKG-007' THEN 15
    WHEN '53' THEN 16
    WHEN '93' THEN 17
    WHEN '160' THEN 18
    ELSE 20
  END
FROM public.made_in_serbia_products p
JOIN public.recommendations r
  ON r.source_id IN ('107', '2', '46', 'F1-08', 'PKG-018', '19', '18', '20', 'F1-05', '83', '48', '28', 'F1-01', '16', '25', 'PKG-007', '53', '93', '160')
WHERE p.slug = 'mis-homolje-honey'
ON CONFLICT (product_id, recommendation_id) DO NOTHING;

-- 4. Ensure backend service_role privileges stay intact for Studio link management
GRANT ALL ON public.made_in_serbia_products TO service_role;
GRANT ALL ON public.made_in_serbia_product_recommendations TO service_role;
GRANT SELECT ON public.recommendations TO service_role;

COMMIT;
