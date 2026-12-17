-- ============================================================================
-- ROLLBACK: IDEMO SERBIA — PHASE 2C CLASS B APPROVED MEDIA PUBLICATION
-- Rollback for: 20261216170000_phase2c_class_b_serbia_approved_media.sql
--
-- Restores the exact previousImageUrl for all 7 Class B recommendations
-- (105, 107, 112, 161, F1-02, F1-04, F1-07) and EC-010 gallery[1].
-- ============================================================================

BEGIN;

WITH rollback_map (source_id, original_url) AS (
  VALUES
    ('105', '/src/assets/images/jerma_gorge_canyon_road.webp'),
    ('107', '/src/assets/images/krupaj_spring_homolje.webp'),
    ('112', '/src/assets/images/zagajicka_hills.jpg'),
    ('161', '/src/assets/images/babina_reka.jpg'),
    ('F1-02', '/src/assets/images/midzor_stara_planina.webp'),
    ('F1-04', '/src/assets/images/rajac_meadow_trail.webp'),
    ('F1-07', '/src/assets/images/divcibare_maljen_trail.webp')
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
SET gallery[1] = '/src/assets/images/zagajicka_hills.jpg'
WHERE id = 'EC-010'
  AND country_code = 'RS';

COMMIT;
