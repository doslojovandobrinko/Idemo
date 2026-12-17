-- ============================================================================
-- IDEMO SERBIA — PHASE 2C RECLASSIFIED PHOTO V2 APPROVED MEDIA PUBLICATION
-- (3 APPROVED ASSIGNMENTS: PKG-028, PKG-024, 129 · EXCLUDING 125 KEEP_ORIGINAL)
-- Migration: 20261216180000_phase2c_class_c_photo_v2_serbia_approved_media.sql
--
-- Governance & Design Invariants:
--   - Principle 36 (Supabase SSOT): Persists authoritative image_url + signed
--     metadata.mediaApproval JSONB (provenance = 'ai_generated', version = 'v2',
--     verified SHA-256) in public.recommendations for PKG-028, PKG-024, and 129.
--   - Principle 40 (Human-Only Media Change Authority): Every update is signed
--     by explicit Creator approval (Creator (office@idemo.group), exported
--     2026-12-16T17:02:55.064Z) and explicit publication authorisation.
--   - Cross-Country Consistency Directive: Creator overruled Class C
--     illustrations so every country in IDEMO maintains 100% editorial
--     photographic consistency; all 3 published photos are grounded directly
--     in verified Wikimedia Commons public-domain photographs.
--   - Explicit Unpublished Exception Preserved Untouched:
--       * 125 (Oplenac — KEEP_ORIGINAL; untouched in app and database).
--   - Original Asset Preservation & Instant Rollback:
--     supabase/migrations/rollbacks/20261216180000_phase2c_class_c_photo_v2_serbia_approved_media_rollback.sql
--   - Scope Lock: Strictly Serbia (country_code = 'RS'). Zero DDL/RLS changes.
--   - Schema Safety: Does NOT reference non-existent updated_at column.
-- ============================================================================

BEGIN;

WITH class_c_photo_v2_updates (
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
      'PKG-028',
      '/media/serbia-curated/rs_pkg_028_kovacica_ateliers_p2c_v2.webp',
      '/src/assets/images/pancevo_silk_thread_craft_1778847501434.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T17:02:10.783Z',
      'Phase 2C Reclassified Class C -> Photo v2 Creator-Approved Publication: Kovačica Naïve Art Ateliers (grounded in Wikimedia Commons Gallery of Naive Art refs)',
      'IDEMO Phase 2C Reference-Based Editorial Photo',
      'IDEMO Editorial · Phase 2C Photo v2',
      '428d0f6a4b825e5ab361c16226b5b4b36b2eaa844c639c9e7c98596ff8fd92d2',
      'v2'
    ),
    (
      'PKG-024',
      '/media/serbia-curated/rs_pkg_024_vrnjacka_banja_p2c_v2.webp',
      '/src/assets/images/vrnjacka_banja_1778841098566.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T17:02:24.350Z',
      'Phase 2C Reclassified Class C -> Photo v2 Creator-Approved Publication: Vrnjačka Banja Bridge of Love & Belle Époque Park (grounded in Wikimedia Commons refs)',
      'IDEMO Phase 2C Reference-Based Editorial Photo',
      'IDEMO Editorial · Phase 2C Photo v2',
      'b76400dc182a5b652d212a60208ac729e6001572ea4ca6b86d54e425884d9229',
      'v2'
    ),
    (
      '129',
      '/media/serbia-curated/rs_129_sokograd_serbia_p2c_v2.webp',
      '/src/assets/images/gostusa_stone_village_1778846432213.webp',
      'ai_generated',
      'Creator (office@idemo.group)',
      '2026-12-16T17:02:51.067Z',
      'Phase 2C Reclassified Class C -> Photo v2 Creator-Approved Publication: Serbia Before the Crowds — Soko Grad Fortress (grounded in Wikimedia Commons ref)',
      'IDEMO Phase 2C Reference-Based Editorial Photo',
      'IDEMO Editorial · Phase 2C Photo v2',
      '5649b7acd63161ab94a3c0745dab08c51063ebeab2fbee0ab44e99e5a0db5531',
      'v2'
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
        'batch', 'PHASE_2C_CLASS_C_PHOTO_V2'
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
        'batch', 'PHASE_2C_CLASS_C_PHOTO_V2'
      )))
    END,
    true
  )
FROM class_c_photo_v2_updates AS u
WHERE r.source_id = u.source_id
  AND r.country_code = 'RS';

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-EXECUTION READ-ONLY VERIFICATION QUERY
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
--   AND source_id IN ('PKG-028','PKG-024','129','125')
-- ORDER BY source_id;
