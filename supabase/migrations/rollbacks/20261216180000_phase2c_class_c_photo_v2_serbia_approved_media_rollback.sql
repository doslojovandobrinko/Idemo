-- ============================================================================
-- ROLLBACK: IDEMO SERBIA — PHASE 2C RECLASSIFIED PHOTO V2 APPROVED MEDIA
-- Rollback for: 20261216180000_phase2c_class_c_photo_v2_serbia_approved_media.sql
--
-- Restores exact previousImageUrl for PKG-028, PKG-024, and 129.
-- ============================================================================

BEGIN;

WITH rollback_map (source_id, original_url) AS (
  VALUES
    ('PKG-028', '/src/assets/images/pancevo_silk_thread_craft_1778847501434.webp'),
    ('PKG-024', '/src/assets/images/vrnjacka_banja_1778841098566.webp'),
    ('129', '/src/assets/images/gostusa_stone_village_1778846432213.webp')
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

COMMIT;
