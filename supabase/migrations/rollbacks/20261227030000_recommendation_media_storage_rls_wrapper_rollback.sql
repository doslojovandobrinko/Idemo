-- ============================================================================
-- IDEMO — ROLLBACK: STUDIO RECOMMENDATION-MEDIA STORAGE RLS PERMISSION WRAPPER
-- Rollback for: 20261227030000_recommendation_media_storage_rls_wrapper.sql
-- Governance Version: 1.3
--
-- Restores the exact three `recommendation-media` storage.objects RLS policies
-- from 20261227010000_franchise_country_super_admin_authority.sql and removes
-- public.idemo_user_can_access_recommendation_media_object(TEXT, TEXT).
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS idemo_super_admin_insert_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_insert_country_recommendation_media
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'recommendation-media' AND name NOT LIKE '%..%' AND name NOT LIKE '%\%'
        AND (
          ((idemo_internal.user_is_creator(auth.uid()) OR idemo_internal.user_is_super_admin(auth.uid()))
            AND (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'))
          OR (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL
            AND idemo_internal.user_is_country_super_admin(auth.uid(), idemo_internal.extract_canonical_media_country_code(name)))
        )
      );

    DROP POLICY IF EXISTS idemo_super_admin_select_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_select_country_recommendation_media
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id = 'recommendation-media' AND name NOT LIKE '%..%' AND name NOT LIKE '%\%'
        AND (
          ((idemo_internal.user_is_creator(auth.uid()) OR idemo_internal.user_is_super_admin(auth.uid()))
            AND (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'))
          OR (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL
            AND idemo_internal.user_is_country_super_admin(auth.uid(), idemo_internal.extract_canonical_media_country_code(name)))
        )
      );

    DROP POLICY IF EXISTS idemo_super_admin_update_country_recommendation_media ON storage.objects;
    CREATE POLICY idemo_super_admin_update_country_recommendation_media
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'recommendation-media' AND name NOT LIKE '%..%' AND name NOT LIKE '%\%'
        AND (
          ((idemo_internal.user_is_creator(auth.uid()) OR idemo_internal.user_is_super_admin(auth.uid()))
            AND (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'))
          OR (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL
            AND idemo_internal.user_is_country_super_admin(auth.uid(), idemo_internal.extract_canonical_media_country_code(name)))
        )
      )
      WITH CHECK (
        bucket_id = 'recommendation-media' AND name NOT LIKE '%..%' AND name NOT LIKE '%\%'
        AND (
          ((idemo_internal.user_is_creator(auth.uid()) OR idemo_internal.user_is_super_admin(auth.uid()))
            AND (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL OR name ~* '^destinations/[0-9a-f-]+/recommendations/drafts/[0-9a-f-]+/[0-9a-f-]+\.(webp|jpg|png)$'))
          OR (idemo_internal.extract_canonical_media_country_code(name) IS NOT NULL
            AND idemo_internal.user_is_country_super_admin(auth.uid(), idemo_internal.extract_canonical_media_country_code(name)))
        )
      );
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.idemo_user_can_access_recommendation_media_object(TEXT, TEXT);

COMMIT;
