-- =============================================================================
-- IDEMO — ROLLBACK: SERBIA TRANSLATION ID MISALIGNMENT REPAIR
-- Rollback for: 20261217020000_serbia_translation_id_misalignment_repair_ssot.sql
-- =============================================================================

BEGIN;

SELECT pg_advisory_xact_lock(2026121702);

UPDATE public.recommendations r
SET
  translations = b.previous_translations,
  title_sr = b.previous_title_sr,
  short_description_sr = b.previous_short_description_sr,
  long_description_sr = b.previous_long_description_sr,
  location_sr = b.previous_location_sr
FROM public.translation_misalignment_repair_backup_20261217 b
WHERE r.id::text = b.recommendation_id
  AND UPPER(BTRIM(COALESCE(r.country_code, ''))) = 'RS';

COMMIT;
