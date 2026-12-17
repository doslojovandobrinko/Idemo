-- ============================================================================
-- IDEMO SERBIA — PHASE 2C CLASS B APPROVED MEDIA PUBLICATION (8 ASSIGNMENTS)
-- Migration: 20261216170000_phase2c_class_b_serbia_approved_media.sql
--
-- Governance & Design Invariants:
--   - Principle 36 (Supabase SSOT): Persists authoritative image_url + signed
--     metadata.mediaApproval JSONB (provenance = 'enhanced', version = 'v1',
--     verified SHA-256) in public.recommendations (7 approved Serbia IDs:
--     105, 107, 112, 161, F1-02, F1-04, F1-07) and gallery[1] in
--     public.editorial_collections (EC-010 Forest Traditions).
--   - Principle 40 (Human-Only Media Change Authority): Every update is signed
--     by explicit Creator approval (Creator (office@idemo.group), exported
--     2026-12-16T16:15:21.755Z) and explicit Class B publication authorisation.
--   - Provenance Guarantee: 100% NON-GENERATIVE authentic original photography
--     enhanced via darkroom processing only (EXIF repair, editorial crop,
--     filmic tonal balance, sharpening). Zero AI generation used.
--   - Explicit Unpublished Exception Preserved Untouched:
--       * 156 (Perkov Salaš — RECLASSIFY_CLASS_D; kept untouched & routed to
--         official host photography queue).
--   - Original Asset Preservation: Original assets remain 100% untouched;
--     previousImageUrl is preserved for instant rollback via:
--     supabase/migrations/rollbacks/20261216170000_phase2c_class_b_serbia_approved_media_rollback.sql
--   - Scope Lock: Strictly Serbia (country_code = 'RS'). Zero other countries,
--     schema DDL, RLS policies, or unrelated recommendation IDs modified.
--   - Schema Safety: Does NOT reference non-existent updated_at column on
--     public.recommendations.
--   - Atomic & Idempotent: Safe to re-run without duplicating history entries.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- PART A: 7 Approved Serbia Recommendations (Class B Authentic Darkroom)
-- (105, 107, 112, 161, F1-02, F1-04, F1-07 — strictly excluding 156)
-- ----------------------------------------------------------------------------
WITH class_b_updates (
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
      '105',
      '/media/serbia-curated/rs_105_jerma_gorge_canyon_p2c_cb.webp',
      '/src/assets/images/jerma_gorge_canyon_road.webp',
      'enhanced',
      'Creator (office@idemo.group)',
      '2026-12-16T16:05:02.022Z',
      'Phase 2C Class B Creator-Approved Darkroom Enhancement: Jerma Gorge (v1, authentic non-generative)',
      'IDEMO Authentic Photography (Non-Generative Darkroom)',
      'IDEMO Curated Archive · Phase 2C Class B (v1)',
      'bcfd844bb2ba46889b0849a02c60e3e34dee98b62c23a86c033aaa1b9af4c642',
      'v1'
    ),
    (
      '107',
      '/media/serbia-curated/rs_107_krupaj_spring_homolje_p2c_cb.webp',
      '/src/assets/images/krupaj_spring_homolje.webp',
      'enhanced',
      'Creator (office@idemo.group)',
      '2026-12-16T16:14:08.708Z',
      'Phase 2C Class B Creator-Approved Darkroom Enhancement: Krupaj Spring (v1, authentic non-generative)',
      'IDEMO Authentic Photography (Non-Generative Darkroom)',
      'IDEMO Curated Archive · Phase 2C Class B (v1)',
      '4e0b03d5f34a55353729946dc8238ed29df16866c565a31cf0213dc99963fc55',
      'v1'
    ),
    (
      '112',
      '/media/serbia-curated/rs_112_zagajicka_hills_4x3_p2c_cb.webp',
      '/src/assets/images/zagajicka_hills.jpg',
      'enhanced',
      'Creator (office@idemo.group)',
      '2026-12-16T16:14:17.542Z',
      'Phase 2C Class B Creator-Approved Darkroom Enhancement: Zagajička Hills 4:3 (v1, EXIF orientation fixed, non-generative)',
      'IDEMO Authentic Photography (Non-Generative Darkroom)',
      'IDEMO Curated Archive · Phase 2C Class B (v1)',
      '6e5e1f8923da7a091911f818308bda56e750f491ac2b0562c1eca03572acb74f',
      'v1'
    ),
    (
      '161',
      '/media/serbia-curated/rs_161_babina_reka_ethno_p2c_cb.webp',
      '/src/assets/images/babina_reka.jpg',
      'enhanced',
      'Creator (office@idemo.group)',
      '2026-12-16T16:14:57.887Z',
      'Phase 2C Class B Creator-Approved Darkroom Enhancement: Babina Reka Ethno Estate (v1, fence crop & tonal balance, non-generative)',
      'IDEMO Authentic Photography (Non-Generative Darkroom)',
      'IDEMO Curated Archive · Phase 2C Class B (v1)',
      '9c4a3aa9be24cdf5a29ec72f01ad9c3ad0e5b51231233a4cc1ca43fc29bb6882',
      'v1'
    ),
    (
      'F1-02',
      '/media/serbia-curated/rs_f1_02_midzor_stara_planina_p2c_cb.webp',
      '/src/assets/images/midzor_stara_planina.webp',
      'enhanced',
      'Creator (office@idemo.group)',
      '2026-12-16T16:02:52.141Z',
      'Phase 2C Class B Creator-Approved Darkroom Enhancement: Midžor High-Peak Summit Ridge (v1, authentic non-generative)',
      'IDEMO Authentic Photography (Non-Generative Darkroom)',
      'IDEMO Curated Archive · Phase 2C Class B (v1)',
      '81b2e0353885df3c53cb36318194c71ee541d2d5f8fe774bc39330741b256cfd',
      'v1'
    ),
    (
      'F1-04',
      '/media/serbia-curated/rs_f1_04_rajac_meadow_kosidba_p2c_cb.webp',
      '/src/assets/images/rajac_meadow_trail.webp',
      'enhanced',
      'Creator (office@idemo.group)',
      '2026-12-16T16:14:47.484Z',
      'Phase 2C Class B Creator-Approved Darkroom Enhancement: Rajac Alpine Meadow Circuit (v1, editorial crop & polish, non-generative)',
      'IDEMO Authentic Photography (Non-Generative Darkroom)',
      'IDEMO Curated Archive · Phase 2C Class B (v1)',
      '3478c45513178e19bc98031a8fc3834c35326fcde6f36b1026258678b9ffcdd3',
      'v1'
    ),
    (
      'F1-07',
      '/media/serbia-curated/rs_f1_07_divcibare_maljen_p2c_cb.webp',
      '/src/assets/images/divcibare_maljen_trail.webp',
      'enhanced',
      'Creator (office@idemo.group)',
      '2026-12-16T16:14:36.238Z',
      'Phase 2C Class B Creator-Approved Darkroom Enhancement: Divčibare Twin Peaks Trail (v1, dehaze & sky balance, non-generative)',
      'IDEMO Authentic Photography (Non-Generative Darkroom)',
      'IDEMO Curated Archive · Phase 2C Class B (v1)',
      'c5af29284d990856abf71bbb9e61c76b2c767e9d9eecd3aaf960d8cafda56874',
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
        'batch', 'PHASE_2C_CLASS_B'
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
        'batch', 'PHASE_2C_CLASS_B'
      )))
    END,
    true
  )
FROM class_b_updates AS u
WHERE r.source_id = u.source_id
  AND r.country_code = 'RS';

-- ----------------------------------------------------------------------------
-- PART B: 1 Approved Editorial Collection Gallery Slot (EC-010 Gallery #1)
-- PostgreSQL TEXT[] arrays are 1-indexed: gallery[1] = Gallery #1
-- Approved SHA-256: 6076d37d2be2217e0af32db4176066d7899bff3fb88a7ab6489359a0c7d2c9db
-- ----------------------------------------------------------------------------
UPDATE public.editorial_collections
SET gallery[1] = '/media/serbia-curated/rs_ec_010_gal1_zagajicka_hills_p2c_cb.webp'
WHERE id = 'EC-010'
  AND country_code = 'RS';

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-EXECUTION READ-ONLY VERIFICATION QUERIES
-- ----------------------------------------------------------------------------
-- SELECT
--   source_id,
--   image_url,
--   metadata->'mediaApproval'->>'status' AS approval_status,
--   metadata->'mediaApproval'->>'provenance' AS provenance,
--   metadata->'mediaApproval'->>'version' AS asset_version,
--   metadata->'mediaApproval'->>'approvingHuman' AS approved_by,
--   metadata->'mediaApproval'->>'previousImageUrl' AS prev_url
-- FROM public.recommendations
-- WHERE country_code = 'RS'
--   AND source_id IN ('105','107','112','161','F1-02','F1-04','F1-07')
-- ORDER BY source_id;
--
-- SELECT id, hero_image, gallery
-- FROM public.editorial_collections
-- WHERE country_code = 'RS'
--   AND id = 'EC-010';
