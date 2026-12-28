-- ============================================================================
-- Rollback for 20261227060000_fix_country_slug_generation_and_repair_es_gr_it_tr.sql
-- Note: Does NOT re-corrupt repaired canonical country slugs (spain/greece/italy/turkey)
--       or alter LIVE countries, recommendations, media, or translations.
--       Restores prior idemo_upsert_country_draft_setup_secure update behavior only if needed.
-- ============================================================================

BEGIN;

-- Intentionally preserves canonical slugs spain/greece/italy/turkey.
-- Re-running 20261227010000_franchise_country_super_admin_authority.sql restores the prior RPC body if ever required.
SELECT 1;

COMMIT;
