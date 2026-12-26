-- ============================================================================
-- IDEMO — Rollback for 20261226060000_package_2a3_bulk_media_import_approval.sql
-- Removes only the additive bulk media approval RPC and scoped Storage RLS
-- policies. Leaves existing buckets, stored objects, and recommendation rows
-- completely untouched.
-- ============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.idemo_apply_recommendation_media_approval_secure(
  TEXT,
  TEXT,
  TEXT,
  JSONB,
  JSONB,
  BOOLEAN
);

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS idemo_super_admin_insert_country_recommendation_media ON storage.objects;
    DROP POLICY IF EXISTS idemo_super_admin_select_country_recommendation_media ON storage.objects;
    DROP POLICY IF EXISTS idemo_super_admin_update_country_recommendation_media ON storage.objects;
  END IF;
END $$;

COMMIT;
