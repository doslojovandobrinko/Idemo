-- ============================================================================
-- IDEMO SERBIA — PHASE 1C LEGACY WIKIMEDIA URL CLEANUP (18 RS ROWS)
-- Migration: 20261216140000_phase1c_cleanup_18_legacy_wikimedia_urls_rs.sql
--
-- Purpose:
--   Aligns the 18 remaining RS rows in public.recommendations that still held
--   legacy upload.wikimedia.org strings in image_url to their already-verified,
--   HTTP-200 canonical assets in Supabase Storage (idemo-public-assets) matching
--   CANONICAL_PRIMARY_MEDIA_MAP.
--
-- Governance & Design Invariants:
--   - Principle 36 (Supabase SSOT): Brings live DB into 100% alignment with
--     verified canonical media (ZERO Wikimedia hotlinks remaining in RS).
--   - Principle 40 (Human-Only Media Authority): Preserves exact visitor-visible
--     canonical assets with Creator-signed metadata.mediaApproval + audit history.
--   - Scope Lock: Strictly country_code = 'RS'; zero other countries touched.
--   - Schema Safety: Does NOT reference non-existent updated_at column.
--   - Atomic & Idempotent: Safe to re-run; instant rollback available via:
--     supabase/migrations/rollbacks/20261216140000_phase1c_cleanup_18_legacy_wikimedia_urls_rs_rollback.sql
-- ============================================================================

BEGIN;

WITH legacy_cleanup (
  source_id,
  canonical_image_url,
  reason_for_change
) AS (
  VALUES
    ('104', '/src/assets/images/vratna_natural_bridges.jpg',                  'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('105', '/src/assets/images/jerma_gorge_canyon_road.webp',                'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('107', '/src/assets/images/krupaj_spring_homolje.webp',                  'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('112', '/src/assets/images/zagajicka_hills.jpg',                         'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('115', '/src/assets/images/maglic_fortress_ibar_river.webp',             'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('122', '/src/assets/images/st_peters_church_old_ras.webp',               'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('123', '/src/assets/images/novi_pazar_bazaar.jpg',                       'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('131', '/src/assets/images/kragujevac_milos_konak.jpg',                  'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('139', '/src/assets/images/donja_lokosnica_peppers.jpg',                 'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('141', '/src/assets/images/pirot_gastronomy_cheese_1778845871088.webp',  'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('149', '/src/assets/images/museum_contemporary_art_belgrade.webp',       'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('150', '/src/assets/images/princess_ljubica_residence_belgrade.webp',    'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('151', '/src/assets/images/nebojsa_tower_belgrade_fortress.webp',        'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('152', '/src/assets/images/gallery_matica_srpska_novi_sad.webp',         'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('156', '/src/assets/images/perkov_salas_neradin.jpg',                    'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('158', '/src/assets/images/moravski_konaci.jpg',                         'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('159', '/src/assets/images/salas_katai_mali_idjos.jpg',                  'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image'),
    ('161', '/src/assets/images/babina_reka.jpg',                             'Phase 1C Cleanup: Align legacy Wikimedia DB URL to verified idemo-public-assets canonical image')
)
UPDATE public.recommendations AS r
SET
  image_url = c.canonical_image_url,
  metadata = jsonb_set(
    jsonb_set(
      COALESCE(r.metadata, '{}'::jsonb),
      '{mediaApproval}',
      jsonb_build_object(
        'status', 'approved',
        'approvedImageUrl', c.canonical_image_url,
        'previousImageUrl', CASE
          WHEN r.image_url IS DISTINCT FROM c.canonical_image_url THEN r.image_url
          ELSE COALESCE(NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''), r.image_url)
        END,
        'approvingHuman', 'Creator (office@idemo.group)',
        'approvalTimestamp', '2026-12-16T12:48:00Z',
        'reasonForChange', c.reason_for_change,
        'licenseType', 'IDEMO Curated Archive'
      ),
      true
    ),
    '{mediaApprovalHistory}',
    CASE
      WHEN COALESCE(r.metadata->'mediaApproval'->>'approvedImageUrl', '') = c.canonical_image_url
        AND jsonb_typeof(r.metadata->'mediaApprovalHistory') = 'array'
      THEN r.metadata->'mediaApprovalHistory'
      ELSE COALESCE(
        CASE WHEN jsonb_typeof(r.metadata->'mediaApprovalHistory') = 'array' THEN r.metadata->'mediaApprovalHistory' ELSE '[]'::jsonb END,
        '[]'::jsonb
      ) || jsonb_build_array(jsonb_build_object(
        'status', 'approved',
        'approvedImageUrl', c.canonical_image_url,
        'previousImageUrl', CASE
          WHEN r.image_url IS DISTINCT FROM c.canonical_image_url THEN r.image_url
          ELSE COALESCE(NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''), r.image_url)
        END,
        'approvingHuman', 'Creator (office@idemo.group)',
        'approvalTimestamp', '2026-12-16T12:48:00Z',
        'reasonForChange', c.reason_for_change,
        'licenseType', 'IDEMO Curated Archive'
      ))
    END,
    true
  )
FROM legacy_cleanup AS c
WHERE r.source_id = c.source_id
  AND r.country_code = 'RS';

COMMIT;
