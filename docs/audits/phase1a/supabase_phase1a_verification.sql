-- IDEMO SERBIA — PHASE 1A CONSOLIDATED READ-ONLY SUPABASE MEDIA VERIFICATION QUERY
-- Strictly READ-ONLY (SELECT only). Run in Supabase SQL Editor to verify live DB & Storage state.

WITH rs_recs AS (
  SELECT
    source_id,
    title_en,
    category,
    is_published,
    image_url,
    CASE
      WHEN image_url IS NULL OR btrim(image_url) = '' THEN 'MISSING'
      WHEN image_url LIKE 'recommendation-media/%' OR image_url LIKE '/recommendation-media/%' THEN 'PRIVATE_STORAGE'
      WHEN image_url LIKE 'http%' THEN 'EXTERNAL_OR_CDN_URL'
      ELSE 'STATIC_ASSET_PATH'
    END AS image_source_type,
    regexp_replace(split_part(COALESCE(image_url, ''), '?', 1), '^.*/', '') AS filename
  FROM public.recommendations
  WHERE COALESCE(UPPER(country_code), 'RS') = 'RS'
),
dup_filenames AS (
  SELECT filename, COUNT(*) AS share_count, array_agg(source_id ORDER BY source_id) AS shared_ids
  FROM rs_recs
  WHERE is_published = true AND filename <> ''
  GROUP BY filename
  HAVING COUNT(*) > 1
),
rs_collections AS (
  SELECT id, slug, is_published, hero_image, gallery
  FROM public.editorial_collections
  WHERE UPPER(country_code) = 'RS'
),
rs_mis AS (
  SELECT slug, product_name_en, publication_status, hero_image_path
  FROM public.made_in_serbia_products
),
rs_privileges AS (
  SELECT pp.id, pp.headline, pp.status, r.source_id AS linked_rec_id, r.image_url AS inherited_image_url
  FROM public.partner_privileges pp
  LEFT JOIN public.recommendations r ON r.id = pp.recommendation_id
  WHERE UPPER(pp.country_code) = 'RS' AND pp.status = 'active' AND pp.expires_at > NOW()
),
storage_summary AS (
  SELECT bucket_id, COUNT(*) AS object_count
  FROM storage.objects
  WHERE bucket_id IN ('idemo-public-assets', 'recommendation-media', 'onboarding')
  GROUP BY bucket_id
)
SELECT jsonb_build_object(
  'live_rs_recommendations', (
    SELECT jsonb_build_object(
      'total_rows', COUNT(*),
      'published_rows', COUNT(*) FILTER (WHERE is_published = true),
      'draft_rows', COUNT(*) FILTER (WHERE is_published = false),
      'published_unique_filenames', COUNT(DISTINCT filename) FILTER (WHERE is_published = true AND filename <> ''),
      'published_missing_image', COUNT(*) FILTER (WHERE is_published = true AND image_source_type = 'MISSING'),
      'published_private_storage_count', COUNT(*) FILTER (WHERE is_published = true AND image_source_type = 'PRIVATE_STORAGE'),
      'published_static_path_count', COUNT(*) FILTER (WHERE is_published = true AND image_source_type = 'STATIC_ASSET_PATH'),
      'published_repeated_filename_clusters', (SELECT COUNT(*) FROM dup_filenames),
      'published_cards_sharing_images', COALESCE((SELECT SUM(share_count) FROM dup_filenames), 0),
      'published_extra_assignments_beyond_first', COALESCE((SELECT SUM(share_count - 1) FROM dup_filenames), 0)
    ) FROM rs_recs
  ),
  'priority_17_live_db_values', (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'source_id', source_id,
      'is_published', is_published,
      'image_url', image_url,
      'image_source_type', image_source_type
    ) ORDER BY source_id), '[]'::jsonb)
    FROM rs_recs
    WHERE source_id IN (
      '119','148','116','114','111',
      'G-05','G-06','G-07','G-08','G-10',
      'PKG-028','G-03','36',
      '134','137','133','141','154','35','106'
    )
  ),
  'heritage_drafts_live_db_values', (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'source_id', source_id,
      'is_published', is_published,
      'image_url', image_url
    ) ORDER BY source_id), '[]'::jsonb)
    FROM rs_recs
    WHERE source_id IN ('WW-01','WW-02','WW-03','WW-04','FT-01','FT-02','FT-03','FT-04')
  ),
  'rs_editorial_collections', (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', id,
      'slug', slug,
      'is_published', is_published,
      'hero_image', hero_image,
      'gallery_count', COALESCE(array_length(gallery, 1), 0)
    ) ORDER BY id), '[]'::jsonb)
    FROM rs_collections
  ),
  'made_in_serbia_products', (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'slug', slug,
      'publication_status', publication_status,
      'hero_image_path', hero_image_path
    ) ORDER BY slug), '[]'::jsonb)
    FROM rs_mis
  ),
  'active_rs_private_openings', (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'headline', headline,
      'linked_rec_id', linked_rec_id,
      'inherited_image_url', inherited_image_url
    )), '[]'::jsonb)
    FROM rs_privileges
  ),
  'storage_bucket_counts', (
    SELECT COALESCE(jsonb_object_agg(bucket_id, object_count), '{}'::jsonb)
    FROM storage_summary
  ),
  'duplicate_clusters_top_25', (
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'filename', filename,
      'share_count', share_count,
      'shared_ids', shared_ids
    ) ORDER BY share_count DESC, filename ASC), '[]'::jsonb)
    FROM (SELECT * FROM dup_filenames ORDER BY share_count DESC, filename ASC LIMIT 25) t
  )
) AS phase1a_live_db_audit;
