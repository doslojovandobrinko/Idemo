-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 2: POST-MIGRATION READ-ONLY VERIFICATION SQL
-- Companion to: supabase/migrations/20261215050000_translation_backfill_wave2_published_collections.sql
--
-- Strictly READ-ONLY (SELECT only — zero mutations).
-- Run in Supabase SQL Editor immediately after executing Wave 2 forward migration
-- (or after rollback to confirm restoration).
-- =============================================================================

WITH
ec_pub AS (
  SELECT
    ec.id,
    ec.is_published,
    ec.hero_image,
    ec.recommendation_ids,
    ec.translations
  FROM public.editorial_collections ec
  WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
    AND ec.id IN ('EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005')
),
ec_pilots AS (
  SELECT
    ec.id,
    ec.is_published,
    ec.recommendation_ids,
    ec.translations
  FROM public.editorial_collections ec
  WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
    AND ec.id IN ('EC-006', 'EC-007', 'EC-008')
)
SELECT * FROM (
  -- 1. EC-001..EC-005 visitorTakeaway complete across all 7 languages + is_published = TRUE
  SELECT
    1 AS ord,
    'ec_001_005_visitor_takeaway_7_langs' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE is_published = TRUE
        AND (
          SELECT COUNT(*)
          FROM unnest(ARRAY['en','sr','de','es','hu','ru','zh']) AS l
          WHERE BTRIM(COALESCE(translations -> l ->> 'visitorTakeaway', '')) <> ''
        ) = 7
    )::INT AS passed_count,
    5 AS expected_pass,
    jsonb_build_object(
      'en_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'en' ->> 'visitorTakeaway', '')) <> ''),
      'sr_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'sr' ->> 'visitorTakeaway', '')) <> ''),
      'de_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'de' ->> 'visitorTakeaway', '')) <> ''),
      'es_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'es' ->> 'visitorTakeaway', '')) <> ''),
      'hu_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'hu' ->> 'visitorTakeaway', '')) <> ''),
      'ru_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'ru' ->> 'visitorTakeaway', '')) <> ''),
      'zh_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'zh' ->> 'visitorTakeaway', '')) <> '')
    ) AS details
  FROM ec_pub

  UNION ALL

  -- 2. EC-001..EC-005 journeyRationale complete across all 7 languages × 22 stops
  SELECT
    2 AS ord,
    'ec_001_005_journey_rationale_7_langs_22_stops' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE is_published = TRUE
        AND (
          SELECT COUNT(*)
          FROM unnest(ARRAY['en','sr','de','es','hu','ru','zh']) AS l
          WHERE (
            SELECT COUNT(*)
            FROM unnest(recommendation_ids) AS sid
            WHERE BTRIM(COALESCE(translations -> l -> 'journeyRationale' ->> sid, '')) <> ''
          ) = COALESCE(array_length(recommendation_ids, 1), 0)
        ) = 7
    )::INT AS passed_count,
    5 AS expected_pass,
    jsonb_build_object(
      'total_stops_checked', COALESCE(SUM(array_length(recommendation_ids, 1)), 0),
      'sr_stops_populated', (
        SELECT COUNT(*)::INT
        FROM ec_pub p, LATERAL unnest(p.recommendation_ids) AS sid
        WHERE BTRIM(COALESCE(p.translations -> 'sr' -> 'journeyRationale' ->> sid, '')) <> ''
      ),
      'de_stops_populated', (
        SELECT COUNT(*)::INT
        FROM ec_pub p, LATERAL unnest(p.recommendation_ids) AS sid
        WHERE BTRIM(COALESCE(p.translations -> 'de' -> 'journeyRationale' ->> sid, '')) <> ''
      ),
      'es_stops_populated', (
        SELECT COUNT(*)::INT
        FROM ec_pub p, LATERAL unnest(p.recommendation_ids) AS sid
        WHERE BTRIM(COALESCE(p.translations -> 'es' -> 'journeyRationale' ->> sid, '')) <> ''
      ),
      'hu_stops_populated', (
        SELECT COUNT(*)::INT
        FROM ec_pub p, LATERAL unnest(p.recommendation_ids) AS sid
        WHERE BTRIM(COALESCE(p.translations -> 'hu' -> 'journeyRationale' ->> sid, '')) <> ''
      ),
      'ru_stops_populated', (
        SELECT COUNT(*)::INT
        FROM ec_pub p, LATERAL unnest(p.recommendation_ids) AS sid
        WHERE BTRIM(COALESCE(p.translations -> 'ru' -> 'journeyRationale' ->> sid, '')) <> ''
      ),
      'zh_stops_populated', (
        SELECT COUNT(*)::INT
        FROM ec_pub p, LATERAL unnest(p.recommendation_ids) AS sid
        WHERE BTRIM(COALESCE(p.translations -> 'zh' -> 'journeyRationale' ->> sid, '')) <> ''
      )
    ) AS details
  FROM ec_pub

  UNION ALL

  -- 3. Safeguard: Existing titles/subtitles/intros/imagery/published state preserved on EC-001..EC-005
  SELECT
    3 AS ord,
    'ec_001_005_existing_core_and_published_preserved' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE is_published = TRUE
        AND BTRIM(COALESCE(hero_image, '')) <> ''
        AND (
          SELECT COUNT(*)
          FROM unnest(ARRAY['en','sr','de','es','hu','ru','zh']) AS l
          WHERE BTRIM(COALESCE(translations -> l ->> 'title', '')) <> ''
            AND BTRIM(COALESCE(translations -> l ->> 'subtitle', '')) <> ''
            AND BTRIM(COALESCE(translations -> l ->> 'introduction', '')) <> ''
        ) = 7
    )::INT AS passed_count,
    5 AS expected_pass,
    jsonb_build_object(
      'published_rows', COUNT(*) FILTER (WHERE is_published = TRUE),
      'wave2_backup_table_present', (to_regclass('public.translation_backfill_wave2_backup_20261215') IS NOT NULL)
    ) AS details
  FROM ec_pub

  UNION ALL

  -- 4. Safeguard: EC-006..EC-008 remain unpublished drafts untouched by Wave 2
  SELECT
    4 AS ord,
    'ec_006_008_pilots_untouched_drafts' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (WHERE is_published = FALSE)::INT AS passed_count,
    3 AS expected_pass,
    jsonb_build_object(
      'published_pilots_must_be_zero', COUNT(*) FILTER (WHERE is_published = TRUE)
    ) AS details
  FROM ec_pilots
) checks
ORDER BY ord;
