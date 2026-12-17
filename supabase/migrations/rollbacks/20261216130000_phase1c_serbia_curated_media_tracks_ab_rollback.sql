-- ============================================================================
-- IDEMO SERBIA — PHASE 1C TRACKS A & B ROLLBACK SCRIPT
-- Rollback for: 20261216130000_phase1c_serbia_curated_media_tracks_ab.sql
--
-- Restores previous image_url values from metadata.mediaApproval.previousImageUrl
-- (with safe static fallbacks) and marks metadata.mediaApproval.status = 'rolled_back'.
-- Strictly scoped to country_code = 'RS'.
-- ============================================================================

BEGIN;

WITH rollback_targets (source_id, fallback_previous_url) AS (
  VALUES
    ('4',     '/src/assets/images/vrnjacka_banja_1778841098566.webp'),
    ('7',     '/src/assets/images/tesla_museum_ext_1778841146661.webp'),
    ('17',    '/src/assets/images/viminacium_archaeology_1778841330074.webp'),
    ('85',    '/src/assets/images/tara_river_canyon_rafting_1778848341451.webp'),
    ('106',   '/src/assets/images/stara_planina_landscape_1778843454764.webp'),
    ('108',   '/src/assets/images/gradac_river_canyon.jpg'),
    ('116',   '/src/assets/images/manasija_monastery_1778841065960.webp'),
    ('117',   '/src/assets/images/djerdap_gorge_danube_1778842863362.webp'),
    ('118',   '/src/assets/images/bac_fortress_vojvodina.webp'),
    ('120',   '/src/assets/images/smederevo_fortress_danube.webp'),
    ('133',   '/src/assets/images/rajacke_pimnice.jpg'),
    ('134',   '/src/assets/images/serbian_boutique_distillery_rakija_1778846500524.webp'),
    ('148',   '/src/assets/images/golubac_fortress_danube_1778842880053.webp'),
    ('153',   '/src/assets/images/bajrakli_mosque_belgrade.webp'),
    ('154',   '/src/assets/images/mediana_roman_villa_1778845820866.webp'),
    ('F1-03', '/src/assets/images/suva_planina_trem.webp')
)
UPDATE public.recommendations AS r
SET
  image_url = COALESCE(
    NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''),
    t.fallback_previous_url
  ),
  metadata = jsonb_set(
    COALESCE(r.metadata, '{}'::jsonb),
    '{mediaApproval}',
    jsonb_build_object(
      'status', 'rolled_back',
      'approvedImageUrl', COALESCE(
        NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''),
        t.fallback_previous_url
      ),
      'previousImageUrl', r.image_url,
      'approvingHuman', 'Creator (office@idemo.group)',
      'approvalTimestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'reasonForChange', 'Rollback of Phase 1C Tracks A & B curated media migration'
    ),
    true
  )
FROM rollback_targets AS t
WHERE r.source_id = t.source_id
  AND r.country_code = 'RS';

UPDATE public.editorial_collections
SET gallery = CASE
  WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN
    ARRAY['/src/assets/images/palata_srbija_new_belgrade.webp']
  WHEN array_length(gallery, 1) = 1 THEN
    ARRAY['/src/assets/images/palata_srbija_new_belgrade.webp']
  ELSE
    ARRAY['/src/assets/images/palata_srbija_new_belgrade.webp']
      || gallery[2:array_length(gallery, 1)]
END
WHERE id = 'EC-001'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET hero_image = '/src/assets/images/gradac_river_canyon.jpg'
WHERE id = 'EC-009'
  AND country_code = 'RS';

COMMIT;
