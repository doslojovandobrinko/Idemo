-- ============================================================================
-- ROLLBACK: IDEMO SERBIA — PHASE 2B BATCH 1 APPROVED MEDIA PUBLICATION
-- Rollback for: 20261216150000_phase2b_batch1_serbia_approved_media.sql
--
-- Restores the exact previousImageUrl for all 9 recommendations and EC-001 Hero.
-- ============================================================================

BEGIN;

WITH rollback_map (source_id, original_url) AS (
  VALUES
    ('104',   '/src/assets/images/vratna_natural_bridges.jpg'),
    ('115',   '/src/assets/images/maglic_fortress_ibar_river.webp'),
    ('123',   '/src/assets/images/novi_pazar_bazaar.jpg'),
    ('131',   '/src/assets/images/kragujevac_milos_konak.jpg'),
    ('132',   '/src/assets/images/rajacke_pimnice_village_1778843436699.webp'),
    ('138',   '/src/assets/images/prokuplje_toplica_hisar.jpg'),
    ('139',   '/src/assets/images/donja_lokosnica_peppers.jpg'),
    ('151',   '/src/assets/images/nebojsa_tower_belgrade_fortress.webp'),
    ('WW-01', '/src/assets/images/gradac_river_canyon.jpg')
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
SET hero_image = '/src/assets/images/bitef_theatre_belgrade_modern_1778847369770.webp'
WHERE id = 'EC-001'
  AND country_code = 'RS';

COMMIT;
