-- ============================================================================
-- ROLLBACK: IDEMO SERBIA — PHASE 2B BATCH 2 APPROVED MEDIA PUBLICATION
-- Rollback for: 20261216160000_phase2b_batch2_serbia_approved_media.sql
--
-- Restores the exact previousImageUrl for all 21 recommendations and all
-- 8 Editorial Collection hero/gallery slots (EC-002, EC-005..EC-009).
-- ============================================================================

BEGIN;

WITH rollback_map (source_id, original_url) AS (
  VALUES
    ('21', '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp'),
    ('23', '/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp'),
    ('25', '/src/assets/images/rajacke_pimnice_village_1778843436699.webp'),
    ('51', '/src/assets/images/belgrade_design_district_1778845854594.webp'),
    ('60', '/src/assets/images/belgrade_waterfront_rooftop_1778846450339.webp'),
    ('72', '/src/assets/images/salas_ethno_farm_food_1778847386244.webp'),
    ('73', '/src/assets/images/fruska_gora_herbal_pharmacy_1778847479340.webp'),
    ('76', '/src/assets/images/drina_soft_rafting_river_1778848188991.webp'),
    ('110', '/src/assets/images/via_ferrata_kablar_climb_1778848271890.webp'),
    ('111', '/src/assets/images/tara_national_park_forest_1778843961956.webp'),
    ('128', '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp'),
    ('130', '/src/assets/images/bitef_theatre_belgrade_modern_1778847369770.webp'),
    ('141', '/src/assets/images/pirot_gastronomy_cheese_1778845871088.webp'),
    ('142', '/src/assets/images/zlakusa_pottery_craft_1778841163739.webp'),
    ('143', '/src/assets/images/belgrade_design_district_1778845854594.webp'),
    ('G-06', '/src/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp'),
    ('G-10', '/src/assets/images/pirot_gastronomy_cheese_1778845871088.webp'),
    ('WW-03', '/src/assets/images/drina_soft_rafting_river_1778848188991.webp'),
    ('FT-01', '/src/assets/images/zasavica_reserve_1778841114905.webp'),
    ('FT-02', '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp'),
    ('FT-03', '/src/assets/images/zagajicka_hills.jpg')
)
UPDATE public.recommendations AS r
SET
  image_url = COALESCE(NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''), m.original_url),
  metadata = jsonb_set(
    COALESCE(r.metadata, '{}'::jsonb),
    '{mediaApproval,status}',
    '"rolled_back"'::jsonb,
    true
  )
FROM rollback_map AS m
WHERE r.source_id = m.source_id
  AND r.country_code = 'RS';

UPDATE public.editorial_collections
SET
  hero_image = '/src/assets/images/bitef_theatre_belgrade_modern_1778847369770.webp',
  gallery[1] = '/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp'
WHERE id = 'EC-002'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET gallery[1] = '/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp'
WHERE id = 'EC-005'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET gallery[2] = '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp'
WHERE id = 'EC-006'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  hero_image = '/src/assets/images/fruska_gora_herbal_pharmacy_1778847479340.webp',
  gallery[2] = '/src/assets/images/beehive_air_therapy_1778845890030.webp'
WHERE id = 'EC-007'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET gallery[2] = '/src/assets/images/rajacke_pimnice_village_1778843436699.webp'
WHERE id = 'EC-008'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET gallery[1] = '/src/assets/images/drina_soft_rafting_river_1778848188991.webp'
WHERE id = 'EC-009'
  AND country_code = 'RS';

COMMIT;
