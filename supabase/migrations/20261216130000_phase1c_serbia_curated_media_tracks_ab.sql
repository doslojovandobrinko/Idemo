-- ============================================================================
-- IDEMO SERBIA — PHASE 1C CURATED MEDIA MIGRATION (TRACKS A & B)
-- Migration: 20261216130000_phase1c_serbia_curated_media_tracks_ab.sql
--
-- Governance & Design Invariants:
--   - Principle 36 (Supabase SSOT): Persists authoritative image_url + signed
--     metadata.mediaApproval JSONB in public.recommendations and hero_image /
--     gallery in public.editorial_collections.
--   - Principle 40 (Human-Only Media Change Authority): Every update is signed
--     by explicit Creator approval (Phase 1B Batches 1–4 + Phase 1C Track A/B).
--   - Zero Wikimedia Hotlinking: All 16 Track A assets are self-hosted high-DPI
--     WebP files under /public/media/serbia-curated/ (SHA-256 verified).
--   - Scope Lock: Strictly Serbia (country_code = 'RS'). No other countries,
--     schema DDL, RLS policies, or routing/editorial tables modified.
--   - Schema Safety: Does NOT reference non-existent updated_at column on
--     public.recommendations.
--   - Atomic & Idempotent: Safe to re-run; preserves previousImageUrl for
--     instant rollback via:
--     supabase/migrations/rollbacks/20261216130000_phase1c_serbia_curated_media_tracks_ab_rollback.sql
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- TRACK A (14 RS Recommendations) + TRACK B (2 Broken Live-DB URL Remediations)
-- ----------------------------------------------------------------------------
WITH media_updates (
  source_id,
  new_image_url,
  prev_fallback_url,
  approving_human,
  approval_timestamp,
  reason_for_change,
  license_type,
  attribution_text,
  commons_source_page,
  asset_sha256
) AS (
  VALUES
    -- TRACK A: 14 Creator-approved self-hosted curated WebP photographs
    (
      '4',
      '/media/serbia-curated/rs_4_vrnjacka_banja.webp',
      '/src/assets/images/vrnjacka_banja_1778841098566.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 3 / Phase 1C Track A: Self-hosted Belimarković Castle photograph for Vrnjačka Banja',
      'CC BY-SA 4.0',
      'Photo: Sunce Niš (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Zamak_Belimarkovi%C4%87a_u_Vrnja%C4%8Dkoj_Banji_-_centralni_pogled.jpg',
      '3b2d1d941a1ec84569e1c1012fc844e81ae2a17db067a68266d67043cf4ef3d9'
    ),
    (
      '7',
      '/media/serbia-curated/rs_7_nikola_tesla_museum.webp',
      '/src/assets/images/tesla_museum_ext_1778841146661.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 2 / Phase 1C Track A: Self-hosted authentic Nikola Tesla Museum exterior villa photograph',
      'CC BY 2.0',
      'Photo: Rico van Manen (CC BY 2.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Belgrade_(48820181342).jpg',
      '066d4d1f2514d6d157328248ff735ac3be62148f8697bb223faf57a11a5f8e46'
    ),
    (
      '17',
      '/media/serbia-curated/rs_17_viminacium_archaeological_park.webp',
      '/src/assets/images/viminacium_archaeology_1778841330074.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 2 / Phase 1C Track A: Self-hosted authentic Viminacium archaeological site photograph',
      'CC BY-SA 4.0',
      'Photo: Karolina Đukić (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Arheolo%C5%A1ko_nalazi%C5%A1te_Viminacijum_5.jpg',
      '48bda7b1dd8d1a4b0dd3f28cae65cbb1a00a7367bbedf5b14a2b8bcb18ab3ffd'
    ),
    (
      '85',
      '/media/serbia-curated/rs_85_splavarenje_tarom_tara_river_rafting.webp',
      '/src/assets/images/tara_river_canyon_rafting_1778848341451.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 4 / Phase 1C Track A: Self-hosted Tara River canyon rafting photograph',
      'CC BY-SA 4.0',
      'Photo: Julian Nyča (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Tara_River_Rafting.JPG',
      'dba23c20b3bd68cafe5abc78fda3be20f9d59dc7e10de67cfcd46562524d4d73'
    ),
    (
      '106',
      '/media/serbia-curated/rs_106_serbia_s_layered_canyon_rosomaca_can.webp',
      '/src/assets/images/stara_planina_landscape_1778843454764.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 1 / Phase 1C Track A: Self-hosted Rosomača Canyon layered limestone gorge photograph',
      'CC BY-SA 4.0',
      'Photo: Geograf208 (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Dolina_Rosomacke_reke_24.jpg',
      '541f7d4bbda50423d9254619cba159dc18e5a0e66315c5f38795a550c73bec79'
    ),
    (
      '108',
      '/media/serbia-curated/rs_108_the_clear_river_escape_gradac_river_.webp',
      '/src/assets/images/gradac_river_canyon.jpg',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 2 / Phase 1C Track A: Self-hosted Gradac River Gorge Valjevo photograph',
      'CC BY-SA 3.0',
      'Photo: Nenad Sakovic (CC BY-SA 3.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Reka_Gradac_Valjevo_-_panoramio.jpg',
      'a3280298d046562f0f2f3790cced393423bce429229d40d257e479cd7167e974'
    ),
    (
      '116',
      '/media/serbia-curated/rs_116_tara_s_manuscript_trail_raca_monaste.webp',
      '/src/assets/images/manasija_monastery_1778841065960.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 1 / Phase 1C Track A: Self-hosted Rača Monastery (Tara) photograph replacing Manasija duplicate',
      'CC BY-SA 3.0',
      'Photo: Јованвб (CC BY-SA 3.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:%D0%9C%D0%B0%D0%BD%D0%B0%D1%81%D1%82%D0%B8%D1%80_%D0%A0%D0%B0%D1%87%D0%B0_05.JPG',
      '01c9bfd878cf7489de02f444d0b084bfedc9d58752966c085a04c569b1c814ec'
    ),
    (
      '117',
      '/media/serbia-curated/rs_117_eastern_serbia_discovery_weekend.webp',
      '/src/assets/images/djerdap_gorge_danube_1778842863362.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 2 / Phase 1C Track A: Self-hosted Iron Gate / Đerdap panorama for Eastern Serbia Discovery Weekend',
      'CC BY-SA 4.0',
      'Photo: Geologicharka (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Djerdap_(Iron_Gate)_gorge.JPG',
      '7e7d3d79407bcd2b7817ab852208a8a14b30d7fc21e118c4df0c295577d4caeb'
    ),
    (
      '118',
      '/media/serbia-curated/rs_118_the_forgotten_fortress_of_bac_bac_fo.webp',
      '/src/assets/images/bac_fortress_vojvodina.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 3 / Phase 1C Track A: Self-hosted Bač Fortress medieval keep photograph',
      'CC BY-SA 4.0',
      'Photo: Tournasol7 (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Bac_Fortress_(25).jpg',
      '5ea1d2cd3c9b9dbc4ddbe9deca16f2d4e623fae360c5db584e44de44248dc67e'
    ),
    (
      '120',
      '/media/serbia-curated/rs_120_a_danube_afternoon_beyond_belgrade_s.webp',
      '/src/assets/images/smederevo_fortress_danube.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 3 / Phase 1C Track A: Self-hosted Smederevo Fortress Danube ramparts photograph',
      'CC BY-SA 4.0',
      'Photo: Yoann.gonthier (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Forteresse_de_Smederevo.jpg',
      '1a9740ab23747b51534d3087f0bfb087fc6f3828a8eb86e7a0c75a7670ef93ec'
    ),
    (
      '134',
      '/media/serbia-curated/rs_134_wine_behind_monastery_walls_bukovo_m.webp',
      '/src/assets/images/serbian_boutique_distillery_rakija_1778846500524.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 1 / Phase 1C Track A: Self-hosted Bukovo Monastery Winery photograph replacing rakija duplicate',
      'CC BY-SA 4.0',
      'Photo: Ванилица (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Wiki.%C4%90erdap_II_Bukovo_monastery_1098_07.jpg',
      'd975a4c35df3f0260dbc44ffeab09395a78bf562372735833e957fad589c3e22'
    ),
    (
      '148',
      '/media/serbia-curated/rs_148_the_silver_river_sanctuary_silver_la.webp',
      '/src/assets/images/golubac_fortress_danube_1778842880053.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 1 / Phase 1C Track A: Self-hosted Ram Fortress Danube photograph replacing Golubac duplicate',
      'CC BY-SA 4.0',
      'Photo: Milica Buha (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:2020_Ram_tvrdjava_-_bedemi_04.jpg',
      'f3451a6a89d10820d5ef30bcbe288131478f21197efed52acda765e25316eb0f'
    ),
    (
      '153',
      '/media/serbia-curated/rs_153_bajrakli_mosque.webp',
      '/src/assets/images/bajrakli_mosque_belgrade.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 3 / Phase 1C Track A: Self-hosted authentic Bajrakli Mosque Dorćol photograph',
      'CC BY-SA 4.0',
      'Photo: Kec_foto (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Bajrakli_d%C5%BEamija_01.jpg',
      'ddc4c1f74029081b5ac9ca8e5402d77a0fc757267e0cbbd88b2db3625214f44f'
    ),
    (
      'F1-03',
      '/media/serbia-curated/rs_f1_03_suva_planina_ridge_traverse_trem_pea.webp',
      '/src/assets/images/suva_planina_trem.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 4 / Phase 1C Track A: Self-hosted Trem Peak Suva Planina ridge photograph',
      'CC BY-SA 4.0',
      'Photo: Viktorija Jovanonvic (CC BY-SA 4.0), via Wikimedia Commons',
      'https://commons.wikimedia.org/wiki/File:Trem_Peak,_Suva_Planina_05.jpg',
      '22f3c6e573242cb28e1a8ab4373625eb002c405cb00bf819a2b9062bf842d28d'
    ),

    -- TRACK B: 2 Creator KEEP_CURRENT live-DB broken Wikimedia URL remediations
    (
      '133',
      '/src/assets/images/rajacke_pimnice.jpg',
      '/src/assets/images/rajacke_pimnice.jpg',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 1 KEEP_CURRENT / Phase 1C Track B: Remediate broken live-DB Wikimedia 404/429 image_url to verified idemo-public-assets canonical asset',
      'IDEMO Curated Archive',
      'IDEMO Curated Archive (idemo-public-assets/rajacke_pimnice.jpg)',
      NULL,
      NULL
    ),
    (
      '154',
      '/src/assets/images/mediana_roman_villa_1778845820866.webp',
      '/src/assets/images/mediana_roman_villa_1778845820866.webp',
      'Creator (office@idemo.group)',
      '2026-12-16T12:27:19Z',
      'Phase 1B Batch 1 KEEP_CURRENT / Phase 1C Track B: Remediate broken live-DB Wikimedia 404/429 image_url to verified idemo-public-assets canonical asset',
      'IDEMO Curated Archive',
      'IDEMO Curated Archive (idemo-public-assets/mediana_roman_villa_1778845820866.webp)',
      NULL,
      NULL
    )
)
UPDATE public.recommendations AS r
SET
  image_url = u.new_image_url,
  metadata = jsonb_set(
    jsonb_set(
      COALESCE(r.metadata, '{}'::jsonb),
      '{mediaApproval}',
      jsonb_strip_nulls(jsonb_build_object(
        'status', 'approved',
        'approvedImageUrl', u.new_image_url,
        'previousImageUrl', CASE
          WHEN r.image_url IS DISTINCT FROM u.new_image_url THEN r.image_url
          ELSE COALESCE(NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''), u.prev_fallback_url)
        END,
        'approvingHuman', u.approving_human,
        'approvalTimestamp', u.approval_timestamp,
        'reasonForChange', u.reason_for_change,
        'licenseType', u.license_type,
        'attributionText', u.attribution_text,
        'commonsSourcePage', u.commons_source_page,
        'sha256', u.asset_sha256
      )),
      true
    ),
    '{mediaApprovalHistory}',
    CASE
      WHEN COALESCE(r.metadata->'mediaApproval'->>'approvedImageUrl', '') = u.new_image_url
        AND jsonb_typeof(r.metadata->'mediaApprovalHistory') = 'array'
      THEN r.metadata->'mediaApprovalHistory'
      ELSE COALESCE(
        CASE WHEN jsonb_typeof(r.metadata->'mediaApprovalHistory') = 'array' THEN r.metadata->'mediaApprovalHistory' ELSE '[]'::jsonb END,
        '[]'::jsonb
      ) || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'status', 'approved',
        'approvedImageUrl', u.new_image_url,
        'previousImageUrl', CASE WHEN r.image_url IS DISTINCT FROM u.new_image_url THEN r.image_url ELSE u.prev_fallback_url END,
        'approvingHuman', u.approving_human,
        'approvalTimestamp', u.approval_timestamp,
        'reasonForChange', u.reason_for_change,
        'licenseType', u.license_type,
        'attributionText', u.attribution_text,
        'sha256', u.asset_sha256
      )))
    END,
    true
  )
FROM media_updates AS u
WHERE r.source_id = u.source_id
  AND r.country_code = 'RS';

-- ----------------------------------------------------------------------------
-- TRACK A (2 Editorial Collections: EC-001 Gallery #1 & EC-009 Hero)
-- ----------------------------------------------------------------------------
UPDATE public.editorial_collections
SET gallery = CASE
  WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN
    ARRAY['/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp']
  WHEN array_length(gallery, 1) = 1 THEN
    ARRAY['/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp']
  ELSE
    ARRAY['/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp']
      || gallery[2:array_length(gallery, 1)]
END
WHERE id = 'EC-001'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET hero_image = '/media/serbia-curated/rs_ec_009_hero_nature_trails.webp'
WHERE id = 'EC-009'
  AND country_code = 'RS';

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-EXECUTION READ-ONLY VERIFICATION QUERY (Run after COMMIT in SQL Editor)
-- ----------------------------------------------------------------------------
-- SELECT
--   source_id,
--   image_url,
--   metadata->'mediaApproval'->>'status' AS approval_status,
--   metadata->'mediaApproval'->>'approvingHuman' AS approved_by,
--   metadata->'mediaApproval'->>'previousImageUrl' AS prev_url
-- FROM public.recommendations
-- WHERE country_code = 'RS'
--   AND source_id IN ('4','7','17','85','106','108','116','117','118','120','133','134','148','153','154','F1-03')
-- ORDER BY source_id;
--
-- SELECT id, hero_image, gallery[1] AS gallery_first
-- FROM public.editorial_collections
-- WHERE country_code = 'RS' AND id IN ('EC-001', 'EC-009')
-- ORDER BY id;
