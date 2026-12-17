-- ============================================================================
-- IDEMO SERBIA — MASTER VISUAL UPGRADE SUPABASE & PUBLISHED iOS SYNC
-- Migration: 20261217010000_serbia_visual_upgrade_master_ios_supabase_sync.sql
--
-- Purpose:
--   Single consolidated, atomic, idempotent migration syncing ALL Creator-approved
--   Serbia visual upgrades completed through Phase 1C, Phase 2B (Batches 1 & 2),
--   Phase 2C Class B, and Phase 2C Class C Photo v2 directly into live Supabase
--   using FULL CANONICAL HTTPS SUPABASE CDN URLs so the ALREADY-PUBLISHED iOS APP
--   reflects every approved recommendation & editorial collection immediately
--   WITHOUT requiring an App Store binary resubmission.
--
-- Prerequisite (RUN FIRST):
--   SUPABASE_SERVICE_ROLE_KEY="..." node scripts/upload_serbia_curated_assets_to_supabase.mjs
--   (Uploads all 75 WebP files to idemo-public-assets/media/serbia-curated/ and
--    verifies 75/75 public HTTP 200 responses.)
--
-- Scope Summary (Strictly country_code = 'RS'):
--   - public.recommendations: 63 rows (54 curated WebP upgrades + 9 legacy Wikimedia hotlink remediations)
--   - public.editorial_collections: 8 Serbia collections (12 approved hero/gallery WebP slots)
--   - Approving Human: Creator (office@idemo.group)
--   - Preserved Creator Exceptions (NEVER overwritten):
--       * 156 (Perkov Salaš — KEEP_AS_IS: retains perkov_salas_neradin.jpg)
--       * 125 (Oplenac — KEEP_ORIGINAL: untouched)
--       * F1-10 (KEEP_ORIGINAL: untouched)
--       * SEASONAL-JUNE (KEEP_ORIGINAL: untouched)
--   - Zero DDL / RLS changes. Does NOT reference non-existent updated_at column.
--   - Instant Rollback:
--     supabase/migrations/rollbacks/20261217010000_serbia_visual_upgrade_master_ios_supabase_sync_rollback.sql
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- PART 1: 63 SERBIA RECOMMENDATIONS (FULL HTTPS SUPABASE CDN URLs + SIGNED metadata.mediaApproval)
-- ----------------------------------------------------------------------------
WITH master_media_updates (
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
  asset_version,
  batch_code
) AS (
  VALUES
    ('4', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_4_vrnjacka_banja.webp', '/src/assets/images/vrnjacka_banja_1778841098566.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 3 / Phase 1C Track A: Self-hosted Belimarković Castle photograph for Vrnjačka Banja', 'CC BY-SA 4.0', 'Photo: Sunce Niš (CC BY-SA 4.0), via Wikimedia Commons', '3b2d1d941a1ec84569e1c1012fc844e81ae2a17db067a68266d67043cf4ef3d9', 'v1', 'PHASE_1C_TRACK_A'),
    ('7', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_7_nikola_tesla_museum.webp', '/src/assets/images/tesla_museum_ext_1778841146661.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 2 / Phase 1C Track A: Self-hosted authentic Nikola Tesla Museum exterior villa photograph', 'CC BY 2.0', 'Photo: Rico van Manen (CC BY 2.0), via Wikimedia Commons', '066d4d1f2514d6d157328248ff735ac3be62148f8697bb223faf57a11a5f8e46', 'v1', 'PHASE_1C_TRACK_A'),
    ('17', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_17_viminacium_archaeological_park.webp', '/src/assets/images/viminacium_archaeology_1778841330074.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 2 / Phase 1C Track A: Self-hosted authentic Viminacium archaeological site photograph', 'CC BY-SA 4.0', 'Photo: Karolina Đukić (CC BY-SA 4.0), via Wikimedia Commons', '48bda7b1dd8d1a4b0dd3f28cae65cbb1a00a7367bbedf5b14a2b8bcb18ab3ffd', 'v1', 'PHASE_1C_TRACK_A'),
    ('21', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_21_fruska_gora_hills_p2b.webp', '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:01:41.975Z', 'Phase 2B Batch 2 Creator-Approved Publication: Fruška Gora (v1, 98/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '3cd66c8ce1002e5d9e22dcba22d281e540a8069db9718447d50f41bdb481273f', 'v1', 'PHASE_2B_BATCH_2'),
    ('23', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_23_silosi_belgrade_p2b.webp', '/src/assets/images/silosi_belgrade_industrial_night_1778842947193.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:20:10.665Z', 'Phase 2B Batch 2 Creator-Approved Publication: Silosi Belgrade (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'bb1f57a895eeed2cf15361faf07b2dfe7b1e4f44dc7b98efeb522b7497bbfe8d', 'v1', 'PHASE_2B_BATCH_2'),
    ('25', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_25_rajacke_pimnice_daylight_p2b.webp', '/src/assets/images/rajacke_pimnice_village_1778843436699.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:33:42.282Z', 'Phase 2B Batch 2 Creator-Approved Publication: Rajačke Pimnice (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'e483ca0c0f2f8c4133051f41a0ed00a04c3ede5780409a11a9bad2770751fdb4', 'v1', 'PHASE_2B_BATCH_2'),
    ('51', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_51_belgrade_design_districts_p2b.webp', '/src/assets/images/belgrade_design_district_1778845854594.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:20:27.726Z', 'Phase 2B Batch 2 Creator-Approved Publication: Belgrade Design Districts (v1, 98/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '9980ad77e669bc9268ca6419150ea6acbfc30b3ef5f31545dd37650a7c37df94', 'v1', 'PHASE_2B_BATCH_2'),
    ('60', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_60_belgrade_waterfront_rooftops_v2_p2b.webp', '/src/assets/images/belgrade_waterfront_rooftop_1778846450339.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:34:39.207Z', 'Phase 2B Batch 2 Creator-Approved Publication: Belgrade Waterfront Rooftops (v2, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v2)', 'ecf1401d58b0fe55592c4c49f2ed154e07bbc50652ae4f7d3a9d955decbf3ba4', 'v2', 'PHASE_2B_BATCH_2'),
    ('72', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_72_vojvodina_salas_p2b.webp', '/src/assets/images/salas_ethno_farm_food_1778847386244.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:33:58.096Z', 'Phase 2B Batch 2 Creator-Approved Publication: Vojvodina Salaš (Ethno-Farms) (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '5312a789dbd61a015579542d92b0478eb195069cb86a18395d1fbaf1b00def77', 'v1', 'PHASE_2B_BATCH_2'),
    ('73', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_73_fruska_gora_herbal_p2b.webp', '/src/assets/images/fruska_gora_herbal_pharmacy_1778847479340.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:18:58.897Z', 'Phase 2B Batch 2 Creator-Approved Publication: Herbal Pharmacies of Fruška Gora (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'e4ab7affc31418cdac27aa74a6cd5405acc0a38c343309627e7cf649c147e662', 'v1', 'PHASE_2B_BATCH_2'),
    ('76', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_76_drina_soft_rafting_p2b.webp', '/src/assets/images/drina_soft_rafting_river_1778848188991.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:20:34.368Z', 'Phase 2B Batch 2 Creator-Approved Publication: Drina River Soft Rafting & Riverside Lodges (v1, 98/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'f72d0befdfb14bf039903a80e9749fa474e8a1e83dc42c1eef26553ed734c64c', 'v1', 'PHASE_2B_BATCH_2'),
    ('85', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_85_splavarenje_tarom_tara_river_rafting.webp', '/src/assets/images/tara_river_canyon_rafting_1778848341451.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 4 / Phase 1C Track A: Self-hosted Tara River canyon rafting photograph', 'CC BY-SA 4.0', 'Photo: Julian Nyča (CC BY-SA 4.0), via Wikimedia Commons', 'dba23c20b3bd68cafe5abc78fda3be20f9d59dc7e10de67cfcd46562524d4d73', 'v1', 'PHASE_1C_TRACK_A'),
    ('104', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_104_vratna_natural_bridges_p2b.webp', '/src/assets/images/vratna_natural_bridges.jpg', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic full-arch Vratna Natural Bridges photograph (Pass 2, 96/100)', 'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 4.0 Ref)', 'IDEMO Editorial · Reference: File:Prerast u kanjonu Vratne 2.jpg (Anja Ignjatovic, CC BY-SA 4.0)', '73cdd64aaea1d40a18e4da4d2e8539504b87a1a95649a7a063e103c21fc59bf9', 'v1', 'PHASE_2B_BATCH_1'),
    ('105', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_105_jerma_gorge_canyon_p2c_cb.webp', '/src/assets/images/jerma_gorge_canyon_road.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T16:05:02.022Z', 'Phase 2C Class B Creator-Approved Darkroom Enhancement: Jerma Gorge (v1, authentic non-generative)', 'IDEMO Authentic Photography (Non-Generative Darkroom)', 'IDEMO Curated Archive · Phase 2C Class B (v1)', 'bcfd844bb2ba46889b0849a02c60e3e34dee98b62c23a86c033aaa1b9af4c642', 'v1', 'PHASE_2C_CLASS_B'),
    ('106', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_106_serbia_s_layered_canyon_rosomaca_can.webp', '/src/assets/images/stara_planina_landscape_1778843454764.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 1 / Phase 1C Track A: Self-hosted Rosomača Canyon layered limestone gorge photograph', 'CC BY-SA 4.0', 'Photo: Geograf208 (CC BY-SA 4.0), via Wikimedia Commons', '541f7d4bbda50423d9254619cba159dc18e5a0e66315c5f38795a550c73bec79', 'v1', 'PHASE_1C_TRACK_A'),
    ('107', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_107_krupaj_spring_homolje_p2c_cb.webp', '/src/assets/images/krupaj_spring_homolje.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T16:14:08.708Z', 'Phase 2C Class B Creator-Approved Darkroom Enhancement: Krupaj Spring (v1, authentic non-generative)', 'IDEMO Authentic Photography (Non-Generative Darkroom)', 'IDEMO Curated Archive · Phase 2C Class B (v1)', '4e0b03d5f34a55353729946dc8238ed29df16866c565a31cf0213dc99963fc55', 'v1', 'PHASE_2C_CLASS_B'),
    ('108', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_108_the_clear_river_escape_gradac_river_.webp', '/src/assets/images/gradac_river_canyon.jpg', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 2 / Phase 1C Track A: Self-hosted Gradac River Gorge Valjevo photograph', 'CC BY-SA 3.0', 'Photo: Nenad Sakovic (CC BY-SA 3.0), via Wikimedia Commons', 'a3280298d046562f0f2f3790cced393423bce429229d40d257e479cd7167e974', 'v1', 'PHASE_1C_TRACK_A'),
    ('110', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_110_kablar_meanders_p2b.webp', '/src/assets/images/via_ferrata_kablar_climb_1778848271890.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:46:27.025Z', 'Phase 2B Batch 2 Creator-Approved Publication: Above the Meanders (Kablar Viewpoint Experience) (v1, 98/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '616e19668a82c3adc845747641fb0ead137439e4b67242862b163f526be3c9d6', 'v1', 'PHASE_2B_BATCH_2'),
    ('111', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_111_golija_mountain_retreat_p2b.webp', '/src/assets/images/tara_national_park_forest_1778843961956.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:46:27.025Z', 'Phase 2B Batch 2 Creator-Approved Publication: The Forested Interior (Golija Mountain Retreat) (v1, 97/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '45d90b36177017383f31318b710979b71d7b8a9e08b6f51c56142037b4a47147', 'v1', 'PHASE_2B_BATCH_2'),
    ('112', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_112_zagajicka_hills_4x3_p2c_cb.webp', '/src/assets/images/zagajicka_hills.jpg', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T16:14:17.542Z', 'Phase 2C Class B Creator-Approved Darkroom Enhancement: Zagajička Hills 4:3 (v1, EXIF orientation fixed, non-generative)', 'IDEMO Authentic Photography (Non-Generative Darkroom)', 'IDEMO Curated Archive · Phase 2C Class B (v1)', '6e5e1f8923da7a091911f818308bda56e750f491ac2b0562c1eca03572acb74f', 'v1', 'PHASE_2C_CLASS_B'),
    ('115', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_115_maglic_fortress_p2b.webp', '/src/assets/images/maglic_fortress_ibar_river.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Maglič Fortress above Ibar Valley morning mist (Pass 1, 96/100)', 'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 3.0 Ref)', 'IDEMO Editorial · Reference: maglic_fortress_ibar_river.webp (CC BY-SA 3.0)', '9560689ffc3e5d51e367a27bcf1918538adf4b595e5f52ba7940752dcfc98d1f', 'v1', 'PHASE_2B_BATCH_1'),
    ('116', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_116_tara_s_manuscript_trail_raca_monaste.webp', '/src/assets/images/manasija_monastery_1778841065960.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 1 / Phase 1C Track A: Self-hosted Rača Monastery (Tara) photograph replacing Manasija duplicate', 'CC BY-SA 3.0', 'Photo: Јованвб (CC BY-SA 3.0), via Wikimedia Commons', '01c9bfd878cf7489de02f444d0b084bfedc9d58752966c085a04c569b1c814ec', 'v1', 'PHASE_1C_TRACK_A'),
    ('117', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_117_eastern_serbia_discovery_weekend.webp', '/src/assets/images/djerdap_gorge_danube_1778842863362.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 2 / Phase 1C Track A: Self-hosted Iron Gate / Đerdap panorama for Eastern Serbia Discovery Weekend', 'CC BY-SA 4.0', 'Photo: Geologicharka (CC BY-SA 4.0), via Wikimedia Commons', '7e7d3d79407bcd2b7817ab852208a8a14b30d7fc21e118c4df0c295577d4caeb', 'v1', 'PHASE_1C_TRACK_A'),
    ('118', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_118_the_forgotten_fortress_of_bac_bac_fo.webp', '/src/assets/images/bac_fortress_vojvodina.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 3 / Phase 1C Track A: Self-hosted Bač Fortress medieval keep photograph', 'CC BY-SA 4.0', 'Photo: Tournasol7 (CC BY-SA 4.0), via Wikimedia Commons', '5ea1d2cd3c9b9dbc4ddbe9deca16f2d4e623fae360c5db584e44de44248dc67e', 'v1', 'PHASE_1C_TRACK_A'),
    ('120', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_120_a_danube_afternoon_beyond_belgrade_s.webp', '/src/assets/images/smederevo_fortress_danube.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 3 / Phase 1C Track A: Self-hosted Smederevo Fortress Danube ramparts photograph', 'CC BY-SA 4.0', 'Photo: Yoann.gonthier (CC BY-SA 4.0), via Wikimedia Commons', '1a9740ab23747b51534d3087f0bfb087fc6f3828a8eb86e7a0c75a7670ef93ec', 'v1', 'PHASE_1C_TRACK_A'),
    ('122', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/st_peters_church_old_ras.webp', '/src/assets/images/st_peters_church_old_ras.webp', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:48:00Z', 'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image', 'IDEMO Curated Archive', 'IDEMO Curated Archive (st_peters_church_old_ras.webp)', NULL, 'v1', 'PHASE_1C_LEGACY_CLEANUP'),
    ('123', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_123_novi_pazar_altun_alem_p2b.webp', '/src/assets/images/novi_pazar_bazaar.jpg', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Altun-Alem Mosque & Stara Čaršija Novi Pazar v2 (Pass 3, 97/100)', 'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 3.0 Ref)', 'IDEMO Editorial · Reference: novi_pazar_bazaar.jpg — Altun-Alem Mosque (CC BY-SA 3.0)', '12e8cedc431c4d96a272bf44f5001086e67718beb295040c109e2b2108703c62', 'v1', 'PHASE_2B_BATCH_1'),
    ('128', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_128_fruska_gora_monasteries_p2b.webp', '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:01:34.690Z', 'Phase 2B Batch 2 Creator-Approved Publication: The Monasteries of Fruška Gora (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '14c21a55eb7570b177ac9d5b80f364393af5f06e4c9b6a13b62ac0da8ee1ce83', 'v1', 'PHASE_2B_BATCH_2'),
    ('129', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_129_sokograd_serbia_p2c_v2.webp', '/src/assets/images/gostusa_stone_village_1778846432213.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T17:02:51.067Z', 'Phase 2C Reclassified Class C -> Photo v2 Creator-Approved Publication: Serbia Before the Crowds — Soko Grad Fortress (grounded in Wikimedia Commons ref)', 'IDEMO Phase 2C Reference-Based Editorial Photo', 'IDEMO Editorial · Phase 2C Photo v2', '5649b7acd63161ab94a3c0745dab08c51063ebeab2fbee0ab44e99e5a0db5531', 'v2', 'PHASE_2C_CLASS_C_PHOTO_V2'),
    ('130', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_130_yugoslav_belgrade_p2b.webp', '/src/assets/images/bitef_theatre_belgrade_modern_1778847369770.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:46:27.025Z', 'Phase 2B Batch 2 Creator-Approved Publication: The Architecture of Yugoslav Belgrade (Modernist Architecture Route) (v1, 98/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'faba5b0327d9837c45d5014a4df431739cdead57d1a8ccf2fa4cc947e7fd6c62', 'v1', 'PHASE_2B_BATCH_2'),
    ('131', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_131_kragujevac_amidza_konak_p2b.webp', '/src/assets/images/kragujevac_milos_konak.jpg', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Amidža Konak Kragujevac winter architectural study (Pass 1, 95/100)', 'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA Ref)', 'IDEMO Editorial · Reference: kragujevac_milos_konak.jpg (CC BY-SA)', 'ab5cb94f2ff899503f4748a486340e3ec65fd490856c1cf551e78242a060aab9', 'v1', 'PHASE_2B_BATCH_1'),
    ('132', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_132_rajacke_pimnice_p2b.webp', '/src/assets/images/rajacke_pimnice_village_1778843436699.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Rajačke Pimnice stone wine cellars at dusk (Pass 1, 96/100)', 'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 4.0 Ref)', 'IDEMO Editorial · Reference: rajacke_pimnice.jpg (CC BY-SA 4.0)', '72c8ea2453beb8e044f164548929c00bd6839232412ea94df639a1dc6249fcc7', 'v1', 'PHASE_2B_BATCH_1'),
    ('133', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/rajacke_pimnice.jpg', '/src/assets/images/rajacke_pimnice.jpg', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 1 KEEP_CURRENT / Phase 1C Track B: Remediate broken live-DB Wikimedia 404/429 image_url to verified idemo-public-assets canonical asset', 'IDEMO Curated Archive', 'IDEMO Curated Archive (idemo-public-assets/rajacke_pimnice.jpg)', NULL, 'v1', 'PHASE_1C_TRACK_B'),
    ('134', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_134_wine_behind_monastery_walls_bukovo_m.webp', '/src/assets/images/serbian_boutique_distillery_rakija_1778846500524.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 1 / Phase 1C Track A: Self-hosted Bukovo Monastery Winery photograph replacing rakija duplicate', 'CC BY-SA 4.0', 'Photo: Ванилица (CC BY-SA 4.0), via Wikimedia Commons', 'd975a4c35df3f0260dbc44ffeab09395a78bf562372735833e957fad589c3e22', 'v1', 'PHASE_1C_TRACK_A'),
    ('138', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_138_toplica_prokupac_p2b.webp', '/src/assets/images/prokuplje_toplica_hisar.jpg', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Toplica Valley old Prokupac autumn vineyards (Pass 2, 94/100)', 'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 4.0/3.0 Refs)', 'IDEMO Editorial · References: Prokupac Rebstöcke (Orjen, CC BY-SA 4.0) & Prokuplje Hisar Toplica (CC BY-SA 3.0)', '6b1cdf4c802ea26c35c10c4ac108866dc0903f2231a6aaf8d667bdb91e206b0d', 'v1', 'PHASE_2B_BATCH_1'),
    ('139', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_139_donja_lokosnica_p2b.webp', '/src/assets/images/donja_lokosnica_peppers.jpg', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Donja Lokošnica red pepper harvest lane v2 (Pass 2, 97/100)', 'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 4.0 Ref)', 'IDEMO Editorial · Reference: donja_lokosnica_peppers.jpg (CC BY-SA 4.0)', 'a3c3e70713532ea600695668d9116e1531e3114feaaee69e5c0c30db2dbf287a', 'v1', 'PHASE_2B_BATCH_1'),
    ('141', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_141_pester_breakfast_p2b.webp', '/src/assets/images/pirot_gastronomy_cheese_1778845871088.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:46:27.025Z', 'Phase 2B Batch 2 Creator-Approved Publication: Breakfast on the Pešter Plateau (Sjenica Highland Food Experience) (v1, 97/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'd48e4b3f0f0e3c3af95062f8266d4c84b7829c375e731143400dd5ab061e527e', 'v1', 'PHASE_2B_BATCH_2'),
    ('142', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_142_zlakusa_hearth_p2b.webp', '/src/assets/images/zlakusa_pottery_craft_1778841163739.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:18:51.760Z', 'Phase 2B Batch 2 Creator-Approved Publication: Made of Earth and Fire (Zlakusa Pottery + Slow-Cooked Food) (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '71078ccafd34ede1aa943f5a3f9958eaf709898e2272bcb8d8d966f47c1bcbaf', 'v1', 'PHASE_2B_BATCH_2'),
    ('143', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_143_belgrade_modernism_p2b.webp', '/src/assets/images/belgrade_design_district_1778845854594.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:54:06.034Z', 'Phase 2B Batch 2 Creator-Approved Publication: Belgrade Through an Architect’s Eyes (Focused Design and Modernism Route) (v1, 98/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '43c837c6c909e5cf32bcf7f90748da97df939075f323cbecb2634a53a77f7c2b', 'v1', 'PHASE_2B_BATCH_2'),
    ('148', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_148_the_silver_river_sanctuary_silver_la.webp', '/src/assets/images/golubac_fortress_danube_1778842880053.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 1 / Phase 1C Track A: Self-hosted Ram Fortress Danube photograph replacing Golubac duplicate', 'CC BY-SA 4.0', 'Photo: Milica Buha (CC BY-SA 4.0), via Wikimedia Commons', 'f3451a6a89d10820d5ef30bcbe288131478f21197efed52acda765e25316eb0f', 'v1', 'PHASE_1C_TRACK_A'),
    ('149', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/museum_contemporary_art_belgrade.webp', '/src/assets/images/museum_contemporary_art_belgrade.webp', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:48:00Z', 'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image', 'IDEMO Curated Archive', 'IDEMO Curated Archive (museum_contemporary_art_belgrade.webp)', NULL, 'v1', 'PHASE_1C_LEGACY_CLEANUP'),
    ('150', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/princess_ljubica_residence_belgrade.webp', '/src/assets/images/princess_ljubica_residence_belgrade.webp', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:48:00Z', 'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image', 'IDEMO Curated Archive', 'IDEMO Curated Archive (princess_ljubica_residence_belgrade.webp)', NULL, 'v1', 'PHASE_1C_LEGACY_CLEANUP'),
    ('151', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_151_nebojsa_tower_p2b.webp', '/src/assets/images/nebojsa_tower_belgrade_fortress.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Authentic CC0 darkroom-enhanced Nebojša Tower Belgrade Lower Town photograph (Pass 1, 82/100)', 'CC0 Public Domain (Darkroom Enhanced)', 'Authentic CC0 Public Domain photograph · IDEMO Non-Generative Darkroom Enhancement', 'd2c47f9836b36595b1f7311b30653a8c62b49a25de7a80378f0a6e9132a107c3', 'v1', 'PHASE_2B_BATCH_1'),
    ('152', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/gallery_matica_srpska_novi_sad.webp', '/src/assets/images/gallery_matica_srpska_novi_sad.webp', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:48:00Z', 'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image', 'IDEMO Curated Archive', 'IDEMO Curated Archive (gallery_matica_srpska_novi_sad.webp)', NULL, 'v1', 'PHASE_1C_LEGACY_CLEANUP'),
    ('153', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_153_bajrakli_mosque.webp', '/src/assets/images/bajrakli_mosque_belgrade.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 3 / Phase 1C Track A: Self-hosted authentic Bajrakli Mosque Dorćol photograph', 'CC BY-SA 4.0', 'Photo: Kec_foto (CC BY-SA 4.0), via Wikimedia Commons', 'ddc4c1f74029081b5ac9ca8e5402d77a0fc757267e0cbbd88b2db3625214f44f', 'v1', 'PHASE_1C_TRACK_A'),
    ('154', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/mediana_roman_villa_1778845820866.webp', '/src/assets/images/mediana_roman_villa_1778845820866.webp', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 1 KEEP_CURRENT / Phase 1C Track B: Remediate broken live-DB Wikimedia 404/429 image_url to verified idemo-public-assets canonical asset', 'IDEMO Curated Archive', 'IDEMO Curated Archive (idemo-public-assets/mediana_roman_villa_1778845820866.webp)', NULL, 'v1', 'PHASE_1C_TRACK_B'),
    ('156', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/perkov_salas_neradin.jpg', '/src/assets/images/perkov_salas_neradin.jpg', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:48:00Z', 'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image', 'IDEMO Curated Archive', 'IDEMO Curated Archive (perkov_salas_neradin.jpg)', NULL, 'v1', 'PHASE_1C_LEGACY_CLEANUP'),
    ('158', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/moravski_konaci.jpg', '/src/assets/images/moravski_konaci.jpg', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:48:00Z', 'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image', 'IDEMO Curated Archive', 'IDEMO Curated Archive (moravski_konaci.jpg)', NULL, 'v1', 'PHASE_1C_LEGACY_CLEANUP'),
    ('159', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/salas_katai_mali_idjos.jpg', '/src/assets/images/salas_katai_mali_idjos.jpg', 'original', 'Creator (office@idemo.group)', '2026-12-16T12:48:00Z', 'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image', 'IDEMO Curated Archive', 'IDEMO Curated Archive (salas_katai_mali_idjos.jpg)', NULL, 'v1', 'PHASE_1C_LEGACY_CLEANUP'),
    ('161', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_161_babina_reka_ethno_p2c_cb.webp', '/src/assets/images/babina_reka.jpg', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T16:14:57.887Z', 'Phase 2C Class B Creator-Approved Darkroom Enhancement: Babina Reka Ethno Estate (v1, fence crop & tonal balance, non-generative)', 'IDEMO Authentic Photography (Non-Generative Darkroom)', 'IDEMO Curated Archive · Phase 2C Class B (v1)', '9c4a3aa9be24cdf5a29ec72f01ad9c3ad0e5b51231233a4cc1ca43fc29bb6882', 'v1', 'PHASE_2C_CLASS_B'),
    ('F1-02', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_f1_02_midzor_stara_planina_p2c_cb.webp', '/src/assets/images/midzor_stara_planina.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T16:02:52.141Z', 'Phase 2C Class B Creator-Approved Darkroom Enhancement: Midžor High-Peak Summit Ridge (v1, authentic non-generative)', 'IDEMO Authentic Photography (Non-Generative Darkroom)', 'IDEMO Curated Archive · Phase 2C Class B (v1)', '81b2e0353885df3c53cb36318194c71ee541d2d5f8fe774bc39330741b256cfd', 'v1', 'PHASE_2C_CLASS_B'),
    ('F1-03', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_f1_03_suva_planina_ridge_traverse_trem_pea.webp', '/src/assets/images/suva_planina_trem.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T12:27:19Z', 'Phase 1B Batch 4 / Phase 1C Track A: Self-hosted Trem Peak Suva Planina ridge photograph', 'CC BY-SA 4.0', 'Photo: Viktorija Jovanonvic (CC BY-SA 4.0), via Wikimedia Commons', '22f3c6e573242cb28e1a8ab4373625eb002c405cb00bf819a2b9062bf842d28d', 'v1', 'PHASE_1C_TRACK_A'),
    ('F1-04', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_f1_04_rajac_meadow_kosidba_p2c_cb.webp', '/src/assets/images/rajac_meadow_trail.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T16:14:47.484Z', 'Phase 2C Class B Creator-Approved Darkroom Enhancement: Rajac Alpine Meadow Circuit (v1, editorial crop & polish, non-generative)', 'IDEMO Authentic Photography (Non-Generative Darkroom)', 'IDEMO Curated Archive · Phase 2C Class B (v1)', '3478c45513178e19bc98031a8fc3834c35326fcde6f36b1026258678b9ffcdd3', 'v1', 'PHASE_2C_CLASS_B'),
    ('F1-07', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_f1_07_divcibare_maljen_p2c_cb.webp', '/src/assets/images/divcibare_maljen_trail.webp', 'enhanced', 'Creator (office@idemo.group)', '2026-12-16T16:14:36.238Z', 'Phase 2C Class B Creator-Approved Darkroom Enhancement: Divčibare Twin Peaks Trail (v1, dehaze & sky balance, non-generative)', 'IDEMO Authentic Photography (Non-Generative Darkroom)', 'IDEMO Curated Archive · Phase 2C Class B (v1)', 'c5af29284d990856abf71bbb9e61c76b2c767e9d9eecd3aaf960d8cafda56874', 'v1', 'PHASE_2C_CLASS_B'),
    ('FT-01', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ft01_karadjordjevo_estate_p2b.webp', '/src/assets/images/zasavica_reserve_1778841114905.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:19:50.789Z', 'Phase 2B Batch 2 Creator-Approved Publication: Karađorđevo Historic Estate & Danube Alluvial Heritage (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'b8958378368724a8ee87ab34a24958b6d5cc21da69ca71ca7af8fa5ed3f4cffe', 'v1', 'PHASE_2B_BATCH_2'),
    ('FT-02', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ft02_morovic_oak_forest_p2b.webp', '/src/assets/images/fruska_gora_monastery_vineyard_1778842911981.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:22:07.956Z', 'Phase 2B Batch 2 Creator-Approved Publication: Morović & Bosut Ancient Oak Forest Heritage (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'f3695d9f0144cc93210dbac96c9f869c60b7a71dca9b2bac876b4acbfeaf0846', 'v1', 'PHASE_2B_BATCH_2'),
    ('FT-03', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ft03_deliblato_red_deer_p2b.webp', '/src/assets/images/zagajicka_hills.jpg', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T15:01:53.966Z', 'Phase 2B Batch 2 Creator-Approved Publication: Deliblato Sands Red Deer Reserve & Banat Forestry (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '08bc345f78a7d0c549d305bd55307e6ce65a377fe6f20a7bdbe292dcc9045ace', 'v1', 'PHASE_2B_BATCH_2'),
    ('G-06', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_g06_gradac_watermill_p2b.webp', '/src/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:46:27.025Z', 'Phase 2B Batch 2 Creator-Approved Publication: Gradac & Mionica Active River Watermills (v1, 96/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', 'c6b3eb2528e871c74d6c9d18c5efeb1f590320b1f6cdf3645dae504115c3b9ce', 'v1', 'PHASE_2B_BATCH_2'),
    ('G-10', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_g10_pester_dairy_p2b.webp', '/src/assets/images/pirot_gastronomy_cheese_1778845871088.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:53:45.915Z', 'Phase 2B Batch 2 Creator-Approved Publication: Pešter Plateau Artisan Dairy Households (v1, 97/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '84b5f3541ad2ecbe732f609493aaab4f9acd840da46e8f15eb15af20b034fa7f', 'v1', 'PHASE_2B_BATCH_2'),
    ('PKG-024', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_pkg_024_vrnjacka_banja_p2c_v2.webp', '/src/assets/images/vrnjacka_banja_1778841098566.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T17:02:24.350Z', 'Phase 2C Reclassified Class C -> Photo v2 Creator-Approved Publication: Vrnjačka Banja Bridge of Love & Belle Époque Park (grounded in Wikimedia Commons refs)', 'IDEMO Phase 2C Reference-Based Editorial Photo', 'IDEMO Editorial · Phase 2C Photo v2', 'b76400dc182a5b652d212a60208ac729e6001572ea4ca6b86d54e425884d9229', 'v2', 'PHASE_2C_CLASS_C_PHOTO_V2'),
    ('PKG-028', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_pkg_028_kovacica_ateliers_p2c_v2.webp', '/src/assets/images/pancevo_silk_thread_craft_1778847501434.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T17:02:10.783Z', 'Phase 2C Reclassified Class C -> Photo v2 Creator-Approved Publication: Kovačica Naïve Art Ateliers (grounded in Wikimedia Commons Gallery of Naive Art refs)', 'IDEMO Phase 2C Reference-Based Editorial Photo', 'IDEMO Editorial · Phase 2C Photo v2', '428d0f6a4b825e5ab361c16226b5b4b36b2eaa844c639c9e7c98596ff8fd92d2', 'v2', 'PHASE_2C_CLASS_C_PHOTO_V2'),
    ('WW-01', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ww01_gradac_flyfishing_p2b.webp', '/src/assets/images/gradac_river_canyon.jpg', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:21:50.885Z', 'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Gradac Fly-Fishing Reserve & River Guardians (Pass 2, 96/100)', 'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 3.0 Ref)', 'IDEMO Editorial · Reference: rs_108 Gradac River Gorge (Nenad Sakovic, CC BY-SA 3.0)', '2f5f1747099398b7ed2dccf26dea3939c19dbcf5a79bcd7aba5fb878e79a4304', 'v1', 'PHASE_2B_BATCH_1'),
    ('WW-03', 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ww03_drina_huchen_p2b.webp', '/src/assets/images/drina_soft_rafting_river_1778848188991.webp', 'ai_generated', 'Creator (office@idemo.group)', '2026-12-16T14:54:16.029Z', 'Phase 2B Batch 2 Creator-Approved Publication: Drina Huchen (Mladica) Heritage & Bajina Bašta Angling (v1, 99/100)', 'IDEMO Phase 2B Reference-Based Editorial', 'IDEMO Editorial · Phase 2B Batch 2 (v1)', '6593795bd6af14892d0ef5c5bf33d369389ae11f3db5d621b4f24d21f44ea635', 'v1', 'PHASE_2B_BATCH_2')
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
        'batch', u.batch_code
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
        'batch', u.batch_code
      )))
    END,
    true
  )
FROM master_media_updates AS u
WHERE r.source_id = u.source_id
  AND r.country_code = 'RS';

-- ----------------------------------------------------------------------------
-- PART 2: 8 SERBIA EDITORIAL COLLECTIONS (12 FULL HTTPS SUPABASE CDN SLOTS)
-- ----------------------------------------------------------------------------
UPDATE public.editorial_collections
SET
  hero_image = 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_001_hero_palata_srbija_p2b.webp',
  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp']
    WHEN array_length(gallery, 1) = 1 THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp']
    ELSE ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_001_gallery_1_serbia_s_role_in_global_diplomacy_du.webp'] || gallery[2:array_length(gallery, 1)]
  END
WHERE id = 'EC-001'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  hero_image = 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_002_hero_sava_centar_p2b.webp',
  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_002_gal1_palata_colonnade_p2b.webp']
    WHEN array_length(gallery, 1) = 1 THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_002_gal1_palata_colonnade_p2b.webp']
    ELSE ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_002_gal1_palata_colonnade_p2b.webp'] || gallery[2:array_length(gallery, 1)]
  END
WHERE id = 'EC-002'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_005_gal1_hidden_belgrade_p2b.webp']
    WHEN array_length(gallery, 1) = 1 THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_005_gal1_hidden_belgrade_p2b.webp']
    ELSE ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_005_gal1_hidden_belgrade_p2b.webp'] || gallery[2:array_length(gallery, 1)]
  END
WHERE id = 'EC-005'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY[COALESCE(hero_image, 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_006_gal2_novo_hopovo_p2b.webp'), 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_006_gal2_novo_hopovo_p2b.webp']
    WHEN array_length(gallery, 1) = 1 THEN ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_006_gal2_novo_hopovo_p2b.webp']
    WHEN array_length(gallery, 1) = 2 THEN ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_006_gal2_novo_hopovo_p2b.webp']
    ELSE ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_006_gal2_novo_hopovo_p2b.webp'] || gallery[3:array_length(gallery, 1)]
  END
WHERE id = 'EC-006'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  hero_image = 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_007_hero_stara_planina_p2b.webp',
  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY[COALESCE(hero_image, 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_007_gal2_divcibare_trail_p2b.webp'), 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_007_gal2_divcibare_trail_p2b.webp']
    WHEN array_length(gallery, 1) = 1 THEN ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_007_gal2_divcibare_trail_p2b.webp']
    WHEN array_length(gallery, 1) = 2 THEN ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_007_gal2_divcibare_trail_p2b.webp']
    ELSE ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_007_gal2_divcibare_trail_p2b.webp'] || gallery[3:array_length(gallery, 1)]
  END
WHERE id = 'EC-007'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY[COALESCE(hero_image, 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_008_gal2_rajacke_doorway_p2b.webp'), 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_008_gal2_rajacke_doorway_p2b.webp']
    WHEN array_length(gallery, 1) = 1 THEN ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_008_gal2_rajacke_doorway_p2b.webp']
    WHEN array_length(gallery, 1) = 2 THEN ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_008_gal2_rajacke_doorway_p2b.webp']
    ELSE ARRAY[gallery[1], 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_008_gal2_rajacke_doorway_p2b.webp'] || gallery[3:array_length(gallery, 1)]
  END
WHERE id = 'EC-008'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  hero_image = 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_009_hero_nature_trails.webp',
  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_009_gal1_banjska_stena_p2b.webp']
    WHEN array_length(gallery, 1) = 1 THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_009_gal1_banjska_stena_p2b.webp']
    ELSE ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_009_gal1_banjska_stena_p2b.webp'] || gallery[2:array_length(gallery, 1)]
  END
WHERE id = 'EC-009'
  AND country_code = 'RS';

UPDATE public.editorial_collections
SET
  gallery = CASE
    WHEN gallery IS NULL OR array_length(gallery, 1) IS NULL THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_010_gal1_zagajicka_hills_p2c_cb.webp']
    WHEN array_length(gallery, 1) = 1 THEN ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_010_gal1_zagajicka_hills_p2c_cb.webp']
    ELSE ARRAY['https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/rs_ec_010_gal1_zagajicka_hills_p2c_cb.webp'] || gallery[2:array_length(gallery, 1)]
  END
WHERE id = 'EC-010'
  AND country_code = 'RS';

-- ----------------------------------------------------------------------------
-- PART 3: OPTIONAL DESTINATION PACKAGE MANIFEST VERSION BUMP (FOR iOS CACHE SYNC)
-- Only runs if public.destination_manifests exists in this Supabase project.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.destination_manifests') IS NOT NULL THEN
    UPDATE public.destination_manifests
    SET
      package_version = '2026.12.17-rs-visual-v2',
      content_version = '2026.12.17-rs-visual-v2',
      published_at = NOW()
    WHERE destination_id IN ('serbia', 'RS', 'rs')
      AND status = 'published';
  END IF;
END $$;

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-EXECUTION VERIFICATION QUERIES (RUN IN SUPABASE SQL EDITOR AFTER COMMIT)
-- ----------------------------------------------------------------------------
SELECT
  COUNT(*) AS updated_rs_recommendations,
  COUNT(*) FILTER (WHERE image_url LIKE 'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/%') AS curated_cdn_rows,
  COUNT(*) FILTER (WHERE metadata->'mediaApproval'->>'status' = 'approved'
                     AND metadata->'mediaApproval'->>'approvedImageUrl' = image_url) AS signed_priority2b_matches,
  COUNT(*) FILTER (WHERE image_url LIKE '%wikimedia.org%') AS remaining_wikimedia_hotlinks
FROM public.recommendations
WHERE country_code = 'RS'
  AND source_id IN ('4','7','17','21','23','25','51','60','72','73','76','85','104','105','106','107','108','110','111','112','115','116','117','118','120','122','123','128','129','130','131','132','133','134','138','139','141','142','143','148','149','150','151','152','153','154','156','158','159','161','F1-02','F1-03','F1-04','F1-07','FT-01','FT-02','FT-03','G-06','G-10','PKG-024','PKG-028','WW-01','WW-03');

SELECT
  id,
  hero_image,
  gallery[1] AS gallery_1,
  gallery[2] AS gallery_2
FROM public.editorial_collections
WHERE country_code = 'RS'
  AND id IN ('EC-001','EC-002','EC-005','EC-006','EC-007','EC-008','EC-009','EC-010')
ORDER BY id;
