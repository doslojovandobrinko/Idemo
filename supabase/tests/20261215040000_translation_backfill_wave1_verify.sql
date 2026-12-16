-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 1: POST-MIGRATION READ-ONLY VERIFICATION SQL
-- Companion to: supabase/migrations/20261215040000_translation_backfill_wave1_ssot_promotion.sql
--
-- Strictly READ-ONLY (SELECT only — zero mutations).
-- Run in Supabase SQL Editor immediately after executing Wave 1 forward migration
-- (or after rollback to confirm restoration).
-- =============================================================================

WITH
hu_recs AS (
  SELECT
    r.source_id,
    r.is_published,
    r.translations -> 'hu' AS hu,
    r.translations -> 'de' AS de
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = 'HU'
    AND r.source_id IN (
      'hu-budapest-01','hu-budapest-02','hu-budapest-03','hu-budapest-04','hu-budapest-05',
      'hu-balaton-01','hu-balaton-02','hu-balaton-03','hu-balaton-04','hu-balaton-05',
      'hu-tokaj-01','hu-tokaj-02','hu-tokaj-03','hu-tokaj-04','hu-tokaj-05',
      'hu-eger-01','hu-eger-02','hu-eger-03','hu-eger-04','hu-eger-05',
      'hu-pecs-01','hu-pecs-02','hu-pecs-03','hu-pecs-04','hu-pecs-05',
      'hu-gyor-01','hu-gyor-02','hu-gyor-03','hu-gyor-04','hu-gyor-05'
    )
),
rs_pilots AS (
  SELECT
    r.source_id,
    r.is_published,
    r.short_description_en,
    r.translations
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = 'RS'
    AND r.source_id IN (
      '121','122','2','128','116',
      '73','28','53','90','111',
      'G-01','G-02','G-03','G-04','G-07','132'
    )
),
rs_all_pub AS (
  SELECT
    r.source_id,
    r.short_description_en,
    r.translations
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = 'RS'
    AND r.is_published = TRUE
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
),
ec_pub AS (
  SELECT
    ec.id,
    ec.is_published,
    ec.translations
  FROM public.editorial_collections ec
  WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
    AND ec.id IN ('EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005')
)
SELECT * FROM (
  -- 1. Hungary 30 recommendations: hu 6/6 complete + existing de titles preserved
  SELECT
    1 AS ord,
    'hu_30_recommendations' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE BTRIM(COALESCE(hu ->> 'title', '')) <> ''
        AND BTRIM(COALESCE(hu ->> 'shortDescription', '')) <> ''
        AND BTRIM(COALESCE(hu ->> 'longDescription', '')) <> ''
        AND BTRIM(COALESCE(hu ->> 'location', '')) <> ''
        AND BTRIM(COALESCE(hu ->> 'bestTimeToVisit', '')) <> ''
        AND BTRIM(COALESCE(hu ->> 'insiderTip', '')) <> ''
    )::INT AS passed_count,
    30 AS expected_pass,
    jsonb_build_object(
      'published_rows', COUNT(*) FILTER (WHERE is_published = TRUE),
      'existing_de_titles_preserved', COUNT(*) FILTER (WHERE BTRIM(COALESCE(de ->> 'title', '')) <> '')
    ) AS details
  FROM hu_recs

  UNION ALL

  -- 2. Serbia 16 pilot stops: hu 16/16 + de/es/ru/zh/sr populated across all 16 stops
  SELECT
    2 AS ord,
    'rs_16_pilot_stops_locales' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE (
        SELECT COUNT(*)
        FROM unnest(ARRAY['sr','hu','de','es','ru','zh']) AS l
        WHERE BTRIM(COALESCE(translations -> l ->> 'title', '')) <> ''
          AND BTRIM(COALESCE(translations -> l ->> 'shortDescription', '')) <> ''
          AND BTRIM(COALESCE(translations -> l ->> 'longDescription', '')) <> ''
          AND BTRIM(COALESCE(translations -> l ->> 'location', '')) <> ''
      ) = 6
    )::INT AS passed_count,
    16 AS expected_pass,
    jsonb_build_object(
      'hu_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'hu' ->> 'shortDescription', '')) <> ''),
      'de_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'de' ->> 'shortDescription', '')) <> ''),
      'es_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'es' ->> 'shortDescription', '')) <> ''),
      'ru_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'ru' ->> 'shortDescription', '')) <> ''),
      'zh_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'zh' ->> 'shortDescription', '')) <> ''),
      'sr_complete', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations -> 'sr' ->> 'shortDescription', '')) <> '')
    ) AS details
  FROM rs_pilots

  UNION ALL

  -- 3. Safeguard: 13 SR & 13 ZH suspected English placeholders untouched (incl. 116 & 132)
  SELECT
    3 AS ord,
    'rs_placeholders_untouched' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE source_id IN ('116', '132')
        AND BTRIM(COALESCE(translations -> 'sr' ->> 'shortDescription', '')) = BTRIM(COALESCE(short_description_en, ''))
        AND BTRIM(COALESCE(translations -> 'zh' ->> 'shortDescription', '')) = BTRIM(COALESCE(short_description_en, ''))
    )::INT AS passed_count,
    2 AS expected_pass,
    jsonb_build_object(
      'all_rs_sr_en_placeholders', COUNT(*) FILTER (
        WHERE BTRIM(COALESCE(short_description_en, '')) <> ''
          AND BTRIM(COALESCE(translations -> 'sr' ->> 'shortDescription', '')) = BTRIM(COALESCE(short_description_en, ''))
      ),
      'all_rs_zh_en_placeholders', COUNT(*) FILTER (
        WHERE BTRIM(COALESCE(short_description_en, '')) <> ''
          AND BTRIM(COALESCE(translations -> 'zh' ->> 'shortDescription', '')) = BTRIM(COALESCE(short_description_en, ''))
      ),
      'all_rs_hu_complete', COUNT(*) FILTER (
        WHERE BTRIM(COALESCE(translations -> 'hu' ->> 'title', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'hu' ->> 'shortDescription', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'hu' ->> 'longDescription', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'hu' ->> 'location', '')) <> ''
      ),
      'all_rs_de_complete', COUNT(*) FILTER (
        WHERE BTRIM(COALESCE(translations -> 'de' ->> 'title', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'de' ->> 'shortDescription', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'de' ->> 'longDescription', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'de' ->> 'location', '')) <> ''
      ),
      'all_rs_zh_complete', COUNT(*) FILTER (
        WHERE BTRIM(COALESCE(translations -> 'zh' ->> 'title', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'zh' ->> 'shortDescription', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'zh' ->> 'longDescription', '')) <> ''
          AND BTRIM(COALESCE(translations -> 'zh' ->> 'location', '')) <> ''
      )
    ) AS details
  FROM rs_all_pub

  UNION ALL

  -- 4. EC-006..EC-008 unpublished pilots: 7/7 visitorTakeaway + 7/7 full journeyRationale + is_published = FALSE
  SELECT
    4 AS ord,
    'ec_006_008_pilots_complete_and_draft' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE is_published = FALSE
        AND (
          SELECT COUNT(*)
          FROM unnest(ARRAY['en','sr','hu','de','es','ru','zh']) AS l
          WHERE BTRIM(COALESCE(translations -> l ->> 'visitorTakeaway', '')) <> ''
            AND (
              SELECT COUNT(*)
              FROM unnest(recommendation_ids) AS sid
              WHERE BTRIM(COALESCE(translations -> l -> 'journeyRationale' ->> sid, '')) <> ''
            ) = COALESCE(array_length(recommendation_ids, 1), 0)
        ) = 7
    )::INT AS passed_count,
    3 AS expected_pass,
    jsonb_build_object(
      'published_pilots_must_be_zero', COUNT(*) FILTER (WHERE is_published = TRUE),
      'existing_titles_preserved_all_7_langs', COUNT(*) FILTER (
        WHERE (
          SELECT COUNT(*)
          FROM unnest(ARRAY['en','sr','hu','de','es','ru','zh']) AS l
          WHERE BTRIM(COALESCE(translations -> l ->> 'title', '')) <> ''
        ) = 7
      )
    ) AS details
  FROM ec_pilots

  UNION ALL

  -- 5. Safeguard: EC-001..EC-005 published collections untouched by Wave 1
  SELECT
    5 AS ord,
    'ec_001_005_published_untouched' AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE is_published = TRUE
        AND BTRIM(COALESCE(translations -> 'hu' ->> 'visitorTakeaway', '')) = ''
        AND BTRIM(COALESCE(translations -> 'de' ->> 'visitorTakeaway', '')) = ''
    )::INT AS passed_count,
    5 AS expected_pass,
    jsonb_build_object(
      'published_rows', COUNT(*) FILTER (WHERE is_published = TRUE)
    ) AS details
  FROM ec_pub
) checks
ORDER BY ord;
