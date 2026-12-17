-- ============================================================================
-- IDEMO SERBIA — ROLLBACK FOR 18 LEGACY WIKIMEDIA URL CLEANUP
-- Rollback for: 20261216140000_phase1c_cleanup_18_legacy_wikimedia_urls_rs.sql
-- ============================================================================

BEGIN;

UPDATE public.recommendations AS r
SET
  image_url = COALESCE(
    NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''),
    r.image_url
  ),
  metadata = jsonb_set(
    COALESCE(r.metadata, '{}'::jsonb),
    '{mediaApproval}',
    jsonb_build_object(
      'status', 'rolled_back',
      'approvedImageUrl', COALESCE(NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''), r.image_url),
      'previousImageUrl', r.image_url,
      'approvingHuman', 'Creator (office@idemo.group)',
      'approvalTimestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'reasonForChange', 'Rollback of Phase 1C 18 legacy Wikimedia URL cleanup'
    ),
    true
  )
WHERE r.country_code = 'RS'
  AND r.source_id IN (
    '104','105','107','112','115','122','123','131','139',
    '141','149','150','151','152','156','158','159','161'
  );

COMMIT;
