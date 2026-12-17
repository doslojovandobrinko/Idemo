-- ============================================================================
-- ROLLBACK — IDEMO SERBIA MASTER VISUAL UPGRADE SUPABASE & iOS SYNC
-- Rollback for: 20261217010000_serbia_visual_upgrade_master_ios_supabase_sync.sql
--
-- Restores every updated RS recommendation to its preserved previousImageUrl
-- and marks metadata.mediaApproval.status = 'rolled_back'.
-- ============================================================================

BEGIN;

UPDATE public.recommendations AS r
SET
  image_url = COALESCE(NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', ''), r.image_url),
  metadata = jsonb_set(
    COALESCE(r.metadata, '{}'::jsonb),
    '{mediaApproval}',
    jsonb_set(
      COALESCE(r.metadata->'mediaApproval', '{}'::jsonb),
      '{status}',
      '"rolled_back"'::jsonb,
      true
    ),
    true
  )
WHERE r.country_code = 'RS'
  AND r.source_id IN ('4','7','17','21','23','25','51','60','72','73','76','85','104','105','106','107','108','110','111','112','115','116','117','118','120','122','123','128','129','130','131','132','133','134','138','139','141','142','143','148','149','150','151','152','153','154','156','158','159','161','F1-02','F1-03','F1-04','F1-07','FT-01','FT-02','FT-03','G-06','G-10','PKG-024','PKG-028','WW-01','WW-03')
  AND NULLIF(r.metadata->'mediaApproval'->>'previousImageUrl', '') IS NOT NULL;

COMMIT;
