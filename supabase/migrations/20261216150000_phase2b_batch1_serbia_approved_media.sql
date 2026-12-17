-- ============================================================================
-- IDEMO SERBIA — PHASE 2B BATCH 1 APPROVED MEDIA PUBLICATION (10 ASSIGNMENTS)
-- Migration: 20261216150000_phase2b_batch1_serbia_approved_media.sql
--
-- Governance & Design Invariants:
--   - Principle 36 (Supabase SSOT): Persists authoritative image_url + signed
--     metadata.mediaApproval JSONB (including provenance & SHA-256) in
--     public.recommendations (104, 115, 123, 131, 132, 138, 139, 151, WW-01)
--     and hero_image in public.editorial_collections (EC-001).
--   - Principle 40 (Human-Only Media Change Authority): Every update is signed
--     by explicit Creator approval (2026-12-16T14:21:50.885Z) and explicit
--     Batch 1 Production Publication authorisation.
--   - Original Asset Preservation: Original Supabase Storage assets remain
--     100% untouched; previousImageUrl is preserved for instant rollback via:
--     supabase/migrations/rollbacks/20261216150000_phase2b_batch1_serbia_approved_media_rollback.sql
--   - Scope Lock: Strictly Serbia (country_code = 'RS'). Zero other countries,
--     schema DDL, RLS policies, or unrelated recommendation IDs modified.
--   - Schema Safety: Does NOT reference non-existent updated_at column on
--     public.recommendations.
--   - Atomic & Idempotent: Safe to re-run without duplicating history entries.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- PART A: 9 Approved Serbia Recommendations (104, 115, 123, 131, 132, 138, 139, 151, WW-01)
-- ----------------------------------------------------------------------------
WITH batch1_updates (
  source_id,
  new_image_url,
  prev_fallback_url,
  provenance,
  approving_human,
  approval_timestamp,
  reason_for_change,
  license_type,
  attribution_text,
  asset_sha256
) AS (
  VALUES
    (
      '104',
      '/media/serbia-curated/rs_104_vratna_natural_bridges_p2b.webp',
      '/src/assets/images/vratna_natural_bridges.jpg',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic full-arch Vratna Natural Bridges photograph (Pass 2, 96/100)',
      'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 4.0 Ref)',
      'IDEMO Editorial · Reference: File:Prerast u kanjonu Vratne 2.jpg (Anja Ignjatovic, CC BY-SA 4.0)',
      '73cdd64aaea1d40a18e4da4d2e8539504b87a1a95649a7a063e103c21fc59bf9'
    ),
    (
      '115',
      '/media/serbia-curated/rs_115_maglic_fortress_p2b.webp',
      '/src/assets/images/maglic_fortress_ibar_river.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Maglič Fortress above Ibar Valley morning mist (Pass 1, 96/100)',
      'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 3.0 Ref)',
      'IDEMO Editorial · Reference: maglic_fortress_ibar_river.webp (CC BY-SA 3.0)',
      '9560689ffc3e5d51e367a27bcf1918538adf4b595e5f52ba7940752dcfc98d1f'
    ),
    (
      '123',
      '/media/serbia-curated/rs_123_novi_pazar_altun_alem_p2b.webp',
      '/src/assets/images/novi_pazar_bazaar.jpg',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Altun-Alem Mosque & Stara Čaršija Novi Pazar v2 (Pass 3, 97/100)',
      'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 3.0 Ref)',
      'IDEMO Editorial · Reference: novi_pazar_bazaar.jpg — Altun-Alem Mosque (CC BY-SA 3.0)',
      '12e8cedc431c4d96a272bf44f5001086e67718beb295040c109e2b2108703c62'
    ),
    (
      '131',
      '/media/serbia-curated/rs_131_kragujevac_amidza_konak_p2b.webp',
      '/src/assets/images/kragujevac_milos_konak.jpg',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Amidža Konak Kragujevac winter architectural study (Pass 1, 95/100)',
      'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA Ref)',
      'IDEMO Editorial · Reference: kragujevac_milos_konak.jpg (CC BY-SA)',
      'ab5cb94f2ff899503f4748a486340e3ec65fd490856c1cf551e78242a060aab9'
    ),
    (
      '132',
      '/media/serbia-curated/rs_132_rajacke_pimnice_p2b.webp',
      '/src/assets/images/rajacke_pimnice_village_1778843436699.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Rajačke Pimnice stone wine cellars at dusk (Pass 1, 96/100)',
      'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 4.0 Ref)',
      'IDEMO Editorial · Reference: rajacke_pimnice.jpg (CC BY-SA 4.0)',
      '72c8ea2453beb8e044f164548929c00bd6839232412ea94df639a1dc6249fcc7'
    ),
    (
      '138',
      '/media/serbia-curated/rs_138_toplica_prokupac_p2b.webp',
      '/src/assets/images/prokuplje_toplica_hisar.jpg',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Toplica Valley old Prokupac autumn vineyards (Pass 2, 94/100)',
      'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 4.0/3.0 Refs)',
      'IDEMO Editorial · References: Prokupac Rebstöcke (Orjen, CC BY-SA 4.0) & Prokuplje Hisar Toplica (CC BY-SA 3.0)',
      '6b1cdf4c802ea26c35c10c4ac108866dc0903f2231a6aaf8d667bdb91e206b0d'
    ),
    (
      '139',
      '/media/serbia-curated/rs_139_donja_lokosnica_p2b.webp',
      '/src/assets/images/donja_lokosnica_peppers.jpg',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Donja Lokošnica red pepper harvest lane v2 (Pass 2, 97/100)',
      'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 4.0 Ref)',
      'IDEMO Editorial · Reference: donja_lokosnica_peppers.jpg (CC BY-SA 4.0)',
      'a3c3e70713532ea600695668d9116e1531e3114feaaee69e5c0c30db2dbf287a'
    ),
    (
      '151',
      '/media/serbia-curated/rs_151_nebojsa_tower_p2b.webp',
      '/src/assets/images/nebojsa_tower_belgrade_fortress.webp',
      'enhanced',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Authentic CC0 darkroom-enhanced Nebojša Tower Belgrade Lower Town photograph (Pass 1, 82/100)',
      'CC0 Public Domain (Darkroom Enhanced)',
      'Authentic CC0 Public Domain photograph · IDEMO Non-Generative Darkroom Enhancement',
      'd2c47f9836b36595b1f7311b30653a8c62b49a25de7a80378f0a6e9132a107c3'
    ),
    (
      'WW-01',
      '/media/serbia-curated/rs_ww01_gradac_flyfishing_p2b.webp',
      '/src/assets/images/gradac_river_canyon.jpg',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T14:21:50.885Z',
      'Phase 2B Batch 1 Creator-Approved Publication: Reference-based hyperrealistic Gradac Fly-Fishing Reserve & River Guardians (Pass 2, 96/100)',
      'IDEMO Phase 2B Reference-Based Editorial (CC BY-SA 3.0 Ref)',
      'IDEMO Editorial · Reference: rs_108 Gradac River Gorge (Nenad Sakovic, CC BY-SA 3.0)',
      '2f5f1747099398b7ed2dccf26dea3939c19dbcf5a79bcd7aba5fb878e79a4304'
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
        'batch', 'PHASE_2B_BATCH_1'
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
        'batch', 'PHASE_2B_BATCH_1'
      )))
    END,
    true
  )
FROM batch1_updates AS u
WHERE r.source_id = u.source_id
  AND r.country_code = 'RS';

-- ----------------------------------------------------------------------------
-- PART B: 1 Approved Editorial Collection Hero (EC-001 — Palata Srbija v2)
-- ----------------------------------------------------------------------------
UPDATE public.editorial_collections
SET hero_image = '/media/serbia-curated/rs_ec_001_hero_palata_srbija_p2b.webp'
WHERE id = 'EC-001'
  AND country_code = 'RS';

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-EXECUTION READ-ONLY VERIFICATION QUERY
-- ----------------------------------------------------------------------------
-- SELECT
--   source_id,
--   image_url,
--   metadata->'mediaApproval'->>'status' AS approval_status,
--   metadata->'mediaApproval'->>'provenance' AS provenance,
--   metadata->'mediaApproval'->>'approvingHuman' AS approved_by,
--   metadata->'mediaApproval'->>'previousImageUrl' AS prev_url
-- FROM public.recommendations
-- WHERE country_code = 'RS'
--   AND source_id IN ('104','115','123','131','132','138','139','151','WW-01')
-- ORDER BY source_id;
--
-- SELECT id, hero_image
-- FROM public.editorial_collections
-- WHERE country_code = 'RS' AND id = 'EC-001';
