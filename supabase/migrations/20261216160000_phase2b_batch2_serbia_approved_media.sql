-- ============================================================================
-- IDEMO SERBIA — PHASE 2B BATCH 2 APPROVED MEDIA PUBLICATION (38 ASSIGNMENTS)
-- Migration: 20261216160000_phase2b_batch2_serbia_approved_media.sql
--
-- Governance & Design Invariants:
--   - Principle 36 (Supabase SSOT): Persists authoritative image_url + signed
--     metadata.mediaApproval JSONB (including provenance, version & SHA-256) in
--     public.recommendations (21 approved Serbia IDs) and hero_image / gallery
--     slots in public.editorial_collections (EC-002, EC-005, EC-006, EC-007,
--     EC-008, EC-009). The remaining 9 approved UI surface assignments
--     (6 Seasonal Highlights + 2 Welcome Hero weekday cards + 1 Home Insider
--     Kafana card) are published directly in the curated application bundle.
--   - Principle 40 (Human-Only Media Change Authority): Every update is signed
--     by explicit Creator approval (Creator (office@idemo.group), exported
--     2026-12-16T15:34:58.467Z) and explicit Batch 2 publication authorisation.
--   - Explicit Unpublished Exceptions Preserved Untouched:
--       * SEASONAL-JUNE (KEEP_ORIGINAL)
--       * F1-10 (KEEP_ORIGINAL)
--   - Original Asset Preservation: Original assets remain 100% untouched;
--     previousImageUrl is preserved for instant rollback via:
--     supabase/migrations/rollbacks/20261216160000_phase2b_batch2_serbia_approved_media_rollback.sql
--   - Scope Lock: Strictly Serbia (country_code = 'RS'). Zero other countries,
--     schema DDL, RLS policies, or unrelated recommendation IDs modified.
--   - Schema Safety: Does NOT reference non-existent updated_at column on
--     public.recommendations.
--   - Atomic & Idempotent: Safe to re-run without duplicating history entries.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- PART A: 21 Approved Serbia Recommendations
-- (21, 23, 25, 51, 60 [v2], 72, 73, 76, 110, 111, 128, 130, 141, 142, 143,
--  G-06, G-10, WW-03, FT-01, FT-02, FT-03 — strictly excluding F1-10)
-- ----------------------------------------------------------------------------
WITH batch2_updates (
  source_id,
  new_image_url,
  prev_fallback_url,
  provenance,
  approving_human,
  approval_timestamp,
  reason_for_change,
  license_type,
  attribution_text,
  asset_sha256,
  asset_version
) AS (
  VALUES
    (
      '21',
      '/media/serbia-curated/rs_21_fruska_gora_hills_p2b.webp',
      '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:01:41.975Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Fruška Gora (v1, 98/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '3cd66c8ce1002e5d9e22dcba22d281e540a8069db9718447d50f41bdb481273f',
      'v1'
    ),
    (
      '23',
      '/media/serbia-curated/rs_23_silosi_belgrade_p2b.webp',
      '/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:20:10.665Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Silosi Belgrade (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'bb1f57a895eeed2cf15361faf07b2dfe7b1e4f44dc7b98efeb522b7497bbfe8d',
      'v1'
    ),
    (
      '25',
      '/media/serbia-curated/rs_25_rajacke_pimnice_daylight_p2b.webp',
      '/src/assets/images/rajacke_pimnice_village_1778843436699.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:33:42.282Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Rajačke Pimnice (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'e483ca0c0f2f8c4133051f41a0ed00a04c3ede5780409a11a9bad2770751fdb4',
      'v1'
    ),
    (
      '51',
      '/media/serbia-curated/rs_51_belgrade_design_districts_p2b.webp',
      '/src/assets/images/belgrade_design_district_1778845854594.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:20:27.726Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Belgrade Design Districts (v1, 98/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '9980ad77e669bc9268ca6419150ea6acbfc30b3ef5f31545dd37650a7c37df94',
      'v1'
    ),
    (
      '60',
      '/media/serbia-curated/rs_60_belgrade_waterfront_rooftops_v2_p2b.webp',
      '/src/assets/images/belgrade_waterfront_rooftop_1778846450339.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:34:39.207Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Belgrade Waterfront Rooftops (v2, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v2)',
      'ecf1401d58b0fe55592c4c49f2ed154e07bbc50652ae4f7d3a9d955decbf3ba4',
      'v2'
    ),
    (
      '72',
      '/media/serbia-curated/rs_72_vojvodina_salas_p2b.webp',
      '/src/assets/images/salas_ethno_farm_food_1778847386244.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:33:58.096Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Vojvodina Salaš (Ethno-Farms) (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '5312a789dbd61a015579542d92b0478eb195069cb86a18395d1fbaf1b00def77',
      'v1'
    ),
    (
      '73',
      '/media/serbia-curated/rs_73_fruska_gora_herbal_p2b.webp',
      '/src/assets/images/fruska_gora_herbal_pharmacy_1778847479340.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:18:58.897Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Herbal Pharmacies of Fruška Gora (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'e4ab7affc31418cdac27aa74a6cd5405acc0a38c343309627e7cf649c147e662',
      'v1'
    ),
    (
      '76',
      '/media/serbia-curated/rs_76_drina_soft_rafting_p2b.webp',
      '/src/assets/images/drina_soft_rafting_river_1778848188991.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:20:34.368Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Drina River Soft Rafting & Riverside Lodges (v1, 98/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'f72d0befdfb14bf039903a80e9749fa474e8a1e83dc42c1eef26553ed734c64c',
      'v1'
    ),
    (
      '110',
      '/media/serbia-curated/rs_110_kablar_meanders_p2b.webp',
      '/src/assets/images/via_ferrata_kablar_climb_1778848271890.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:46:27.025Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Above the Meanders (Kablar Viewpoint Experience) (v1, 98/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '616e19668a82c3adc845747641fb0ead137439e4b67242862b163f526be3c9d6',
      'v1'
    ),
    (
      '111',
      '/media/serbia-curated/rs_111_golija_mountain_retreat_p2b.webp',
      '/src/assets/images/tara_national_park_forest_1778843961956.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:46:27.025Z',
      'Phase 2B Batch 2 Creator-Approved Publication: The Forested Interior (Golija Mountain Retreat) (v1, 97/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '45d90b36177017383f31318b710979b71d7b8a9e08b6f51c56142037b4a47147',
      'v1'
    ),
    (
      '128',
      '/media/serbia-curated/rs_128_fruska_gora_monasteries_p2b.webp',
      '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:01:34.690Z',
      'Phase 2B Batch 2 Creator-Approved Publication: The Monasteries of Fruška Gora (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '14c21a55eb7570b177ac9d5b80f364393af5f06e4c9b6a13b62ac0da8ee1ce83',
      'v1'
    ),
    (
      '130',
      '/media/serbia-curated/rs_130_yugoslav_belgrade_p2b.webp',
      '/src/assets/images/bitef_theatre_belgrade_modern_1778847369770.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:46:27.025Z',
      'Phase 2B Batch 2 Creator-Approved Publication: The Architecture of Yugoslav Belgrade (Modernist Architecture Route) (v1, 98/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'faba5b0327d9837c45d5014a4df431739cdead57d1a8ccf2fa4cc947e7fd6c62',
      'v1'
    ),
    (
      '141',
      '/media/serbia-curated/rs_141_pester_breakfast_p2b.webp',
      '/src/assets/images/pirot_gastronomy_cheese_1778845871088.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:46:27.025Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Breakfast on the Pešter Plateau (Sjenica Highland Food Experience) (v1, 97/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'd48e4b3f0f0e3c3af95062f8266d4c84b7829c375e731143400dd5ab061e527e',
      'v1'
    ),
    (
      '142',
      '/media/serbia-curated/rs_142_zlakusa_hearth_p2b.webp',
      '/src/assets/images/zlakusa_pottery_craft_1778841163739.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:18:51.760Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Made of Earth and Fire (Zlakusa Pottery + Slow-Cooked Food) (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '71078ccafd34ede1aa943f5a3f9958eaf709898e2272bcb8d8d966f47c1bcbaf',
      'v1'
    ),
    (
      '143',
      '/media/serbia-curated/rs_143_belgrade_modernism_p2b.webp',
      '/src/assets/images/belgrade_design_district_1778845854594.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:54:06.034Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Belgrade Through an Architect’s Eyes (Focused Design and Modernism Route) (v1, 98/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '43c837c6c909e5cf32bcf7f90748da97df939075f323cbecb2634a53a77f7c2b',
      'v1'
    ),
    (
      'G-06',
      '/media/serbia-curated/rs_g06_gradac_watermill_p2b.webp',
      '/src/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:46:27.025Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Gradac & Mionica Active River Watermills (v1, 96/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'c6b3eb2528e871c74d6c9d18c5efeb1f590320b1f6cdf3645dae504115c3b9ce',
      'v1'
    ),
    (
      'G-10',
      '/media/serbia-curated/rs_g10_pester_dairy_p2b.webp',
      '/src/assets/images/pirot_gastronomy_cheese_1778845871088.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:53:45.915Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Pešter Plateau Artisan Dairy Households (v1, 97/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '84b5f3541ad2ecbe732f609493aaab4f9acd840da46e8f15eb15af20b034fa7f',
      'v1'
    ),
    (
      'WW-03',
      '/media/serbia-curated/rs_ww03_drina_huchen_p2b.webp',
      '/src/assets/images/drina_soft_rafting_river_1778848188991.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:54:16.029Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Drina Huchen (Mladica) Heritage & Bajina Bašta Angling (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '6593795bd6af14892d0ef5c5bf33d369389ae11f3db5d621b4f24d21f44ea635',
      'v1'
    ),
    (
      'FT-01',
      '/media/serbia-curated/rs_ft01_karadjordjevo_estate_p2b.webp',
      '/src/assets/images/zasavica_reserve_1778841114905.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:19:50.789Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Karađorđevo Historic Estate & Danube Alluvial Heritage (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'b8958378368724a8ee87ab34a24958b6d5cc21da69ca71ca7af8fa5ed3f4cffe',
      'v1'
    ),
    (
      'FT-02',
      '/media/serbia-curated/rs_ft02_morovic_oak_forest_p2b.webp',
      '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:22:07.956Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Morović & Bosut Ancient Oak Forest Heritage (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      'f3695d9f0144cc93210dbac96c9f869c60b7a71dca9b2bac876b4acbfeaf0846',
      'v1'
    ),
    (
      'FT-03',
      '/media/serbia-curated/rs_ft03_deliblato_red_deer_p2b.webp',
      '/src/assets/images/zagajicka_hills.jpg',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T15:01:53.966Z',
      'Phase 2B Batch 2 Creator-Approved Publication: Deliblato Sands Red Deer Reserve & Banat Forestry (v1, 99/100)',
      'IDEMO Phase 2B Reference-Based Editorial',
      'IDEMO Editorial · Phase 2B Batch 2 (v1)',
      '08bc345f78a7d0c549d305bd55307e6ce65a377fe6f20a7bdbe292dcc9045ace',
      'v1'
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
        'provenance', u.provenance,
        'approvingHuman', u.approving_human,
        'approvalTimestamp', u.approval_timestamp,
        'reasonForChange', u.reason_for_change,
        'licenseType', u.license_type,
        'attributionText', u.attribution_text,
        'sha256', u.asset_sha256,
        'version', u.asset_version,
        'batch', 'PHASE_2B_BATCH_2'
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
        'provenance', u.provenance,
        'approvingHuman', u.approving_human,
        'approvalTimestamp', u.approval_timestamp,
        'reasonForChange', u.reason_for_change,
        'licenseType', u.license_type,
        'attributionText', u.attribution_text,
        'sha256', u.asset_sha256,
        'version', u.asset_version,
        'batch', 'PHASE_2B_BATCH_2'
      )))
    END,
    true
  )
FROM batch2_updates AS u
WHERE r.source_id = u.source_id
  AND r.country_code = 'RS';

-- ----------------------------------------------------------------------------
-- PART B: 8 Approved Editorial Collection Media Slots (2 Heroes + 6 Galleries)
-- PostgreSQL TEXT[] arrays are 1-indexed: gallery[1] = Gallery #1, gallery[2] = Gallery #2
-- ----------------------------------------------------------------------------
UPDATE public.editorial_collections
SET
  hero_image = '/media/serbia-curated/rs_ec_002_hero_sava_centar_p2b.webp',
  gallery[1] = '/media/serbia-curated/rs_ec_002_gal1_palata_colonnade_p2b.webp'
WHERE id = 'EC-002'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET gallery[1] = '/media/serbia-curated/rs_ec_005_gal1_hidden_belgrade_p2b.webp'
WHERE id = 'EC-005'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET gallery[2] = '/media/serbia-curated/rs_ec_006_gal2_novo_hopovo_p2b.webp'
WHERE id = 'EC-006'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  hero_image = '/media/serbia-curated/rs_ec_007_hero_stara_planina_p2b.webp',
  gallery[2] = '/media/serbia-curated/rs_ec_007_gal2_divcibare_trail_p2b.webp'
WHERE id = 'EC-007'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET gallery[2] = '/media/serbia-curated/rs_ec_008_gal2_rajacke_doorway_p2b.webp'
WHERE id = 'EC-008'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET gallery[1] = '/media/serbia-curated/rs_ec_009_gal1_banjska_stena_p2b.webp'
WHERE id = 'EC-009'
  AND country_code = 'RS';

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-EXECUTION READ-ONLY VERIFICATION QUERIES
-- ----------------------------------------------------------------------------
-- SELECT
--   source_id,
--   image_url,
--   metadata->'mediaApproval'->>'status' AS approval_status,
--   metadata->'mediaApproval'->>'version' AS asset_version,
--   metadata->'mediaApproval'->>'approvingHuman' AS approved_by,
--   metadata->'mediaApproval'->>'previousImageUrl' AS prev_url
-- FROM public.recommendations
-- WHERE country_code = 'RS'
--   AND source_id IN ('21','23','25','51','60','72','73','76','110','111','128','130','141','142','143','G-06','G-10','WW-03','FT-01','FT-02','FT-03')
-- ORDER BY source_id;
--
-- SELECT id, hero_image, gallery
-- FROM public.editorial_collections
-- WHERE country_code = 'RS'
--   AND id IN ('EC-002','EC-005','EC-006','EC-007','EC-008','EC-009')
-- ORDER BY id;
