-- =============================================================================
-- ROLLBACK: 20261217030000_serbia_tier1_tier2_deduplication_soft_retire.sql
-- Restores exact pre-deduplication is_published & metadata for all 22 Serbia
-- recommendations and restores EC-004's previous recommendation_ids array.
-- =============================================================================

BEGIN;

SELECT pg_advisory_xact_lock(2026121703);

UPDATE public.recommendations r
SET
  is_published = b.previous_is_published,
  metadata = b.previous_metadata
FROM public.serbia_dedup_backup_20261217 b
WHERE r.source_id = b.source_id
  AND UPPER(COALESCE(NULLIF(BTRIM(r.country_code), ''), 'RS')) = 'RS';

UPDATE public.editorial_collections ec
SET
  recommendation_ids = cb.previous_recommendation_ids,
  updated_at = timezone('utc'::text, now())
FROM public.serbia_dedup_collection_backup_20261217 cb
WHERE ec.id = cb.collection_id
  AND UPPER(COALESCE(NULLIF(BTRIM(ec.country_code), ''), 'RS')) = 'RS';

COMMIT;
