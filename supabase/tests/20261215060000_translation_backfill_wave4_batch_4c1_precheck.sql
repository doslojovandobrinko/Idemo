-- =============================================================================
-- IDEMO — WAVE 4 BATCH 4C-1: COMPACT READ-ONLY PRE-MIGRATION VERIFICATION SQL
-- Companion to: supabase/migrations/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr.sql
--
-- Strictly READ-ONLY (SELECT only — zero mutations).
-- Run in Supabase SQL Editor BEFORE Gate 5 execution authorisation.
-- =============================================================================

WITH
rs_pub AS (
  SELECT
    r.source_id,
    r.country_code,
    r.is_published,
    r.title_en,
    r.short_description_en,
    r.long_description_en,
    r.location_en,
    r.title_sr,
    r.short_description_sr,
    r.long_description_sr,
    r.location_sr,
    r.translations
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = 'RS'
    AND r.is_published = TRUE
),
checks AS (
  -- 1. Missing ZH core (22 rows × 4 fields = 88)
  SELECT
    1 AS ord,
    'zh_missing_core_22_rows'::TEXT AS scope,
    22 AS expected_rows,
    COUNT(*)::INT AS matched_explicit_rs_rows,
    (
      COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'zh'->>'title','')) = '')
      + COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'zh'->>'shortDescription','')) = '')
      + COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'zh'->>'longDescription','')) = '')
      + COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'zh'->>'location','')) = '')
    )::INT AS fields_ready_to_write,
    88 AS expected_writes,
    COUNT(*) FILTER (
      WHERE (translations IS NOT NULL AND jsonb_typeof(translations) <> 'object')
         OR ((COALESCE(translations,'{}'::jsonb) ? 'zh') AND jsonb_typeof(translations->'zh') <> 'object')
    )::INT AS type_anomalies,
    jsonb_build_object(
      'g09_present', BOOL_OR(source_id = 'G-09')
    ) AS details
  FROM rs_pub
  WHERE source_id = ANY(ARRAY['149','150','151','152','153','154','F1-01','F1-02','F1-03','F1-04','F1-05','F1-06','F1-07','F1-08','F1-09','F1-10','G-05','G-06','G-08','G-09','G-10','PKG-028']::TEXT[])

  UNION ALL

  -- 2. Missing ZH location-only (10 rows: 155..164 = 10)
  SELECT
    2 AS ord,
    'zh_missing_location_10_rows'::TEXT AS scope,
    10 AS expected_rows,
    COUNT(*)::INT AS matched_explicit_rs_rows,
    COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'zh'->>'location','')) = '')::INT AS fields_ready_to_write,
    10 AS expected_writes,
    COUNT(*) FILTER (
      WHERE (translations IS NOT NULL AND jsonb_typeof(translations) <> 'object')
         OR ((COALESCE(translations,'{}'::jsonb) ? 'zh') AND jsonb_typeof(translations->'zh') <> 'object')
    )::INT AS type_anomalies,
    jsonb_build_object(
      'existing_zh_titles_preserved', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'zh'->>'title','')) <> '')
    ) AS details
  FROM rs_pub
  WHERE source_id = ANY(ARRAY['155','156','157','158','159','160','161','162','163','164']::TEXT[])

  UNION ALL

  -- 3. Confirmed SR English placeholders (13 rows: 36 logical -> 72 mirrored JSONB + _sr writes)
  SELECT
    3 AS ord,
    'sr_placeholders_13_rows_mirrored'::TEXT AS scope,
    13 AS expected_rows,
    COUNT(*)::INT AS matched_explicit_rs_rows,
    (
      COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(translations->'sr'->>'shortDescription',''))) = LOWER(BTRIM(COALESCE(short_description_en,''))))
      + COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(translations->'sr'->>'longDescription',''))) = LOWER(BTRIM(COALESCE(long_description_en,''))))
      + COUNT(*) FILTER (WHERE source_id = ANY(ARRAY['103','109','113','116','117','129','132','136','143','147']::TEXT[]) AND LOWER(BTRIM(COALESCE(translations->'sr'->>'location',''))) = LOWER(BTRIM(COALESCE(location_en,''))))
      + COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(short_description_sr,''))) = LOWER(BTRIM(COALESCE(short_description_en,''))))
      + COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(long_description_sr,''))) = LOWER(BTRIM(COALESCE(long_description_en,''))))
      + COUNT(*) FILTER (WHERE source_id = ANY(ARRAY['103','109','113','116','117','129','132','136','143','147']::TEXT[]) AND LOWER(BTRIM(COALESCE(location_sr,''))) = LOWER(BTRIM(COALESCE(location_en,''))))
    )::INT AS fields_ready_to_write,
    72 AS expected_writes,
    COUNT(*) FILTER (
      WHERE (translations IS NOT NULL AND jsonb_typeof(translations) <> 'object')
         OR ((COALESCE(translations,'{}'::jsonb) ? 'sr') AND jsonb_typeof(translations->'sr') <> 'object')
    )::INT AS type_anomalies,
    jsonb_build_object(
      'invariant_sr_locations_kept', COUNT(*) FILTER (WHERE source_id IN ('125','126','144')),
      'pilots_116_132_included', COUNT(*) FILTER (WHERE source_id IN ('116','132'))
    ) AS details
  FROM rs_pub
  WHERE source_id = ANY(ARRAY['103','109','113','116','117','125','126','129','132','136','143','144','147']::TEXT[])

  UNION ALL

  -- 4. Confirmed ZH English placeholders (13 rows: 39 JSONB writes)
  SELECT
    4 AS ord,
    'zh_placeholders_13_rows'::TEXT AS scope,
    13 AS expected_rows,
    COUNT(*)::INT AS matched_explicit_rs_rows,
    (
      COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(translations->'zh'->>'shortDescription',''))) = LOWER(BTRIM(COALESCE(short_description_en,''))))
      + COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(translations->'zh'->>'longDescription',''))) = LOWER(BTRIM(COALESCE(long_description_en,''))))
      + COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(translations->'zh'->>'location',''))) = LOWER(BTRIM(COALESCE(location_en,''))))
    )::INT AS fields_ready_to_write,
    39 AS expected_writes,
    COUNT(*) FILTER (
      WHERE (translations IS NOT NULL AND jsonb_typeof(translations) <> 'object')
         OR ((COALESCE(translations,'{}'::jsonb) ? 'zh') AND jsonb_typeof(translations->'zh') <> 'object')
    )::INT AS type_anomalies,
    jsonb_build_object(
      'pilots_116_132_included', COUNT(*) FILTER (WHERE source_id IN ('116','132'))
    ) AS details
  FROM rs_pub
  WHERE source_id = ANY(ARRAY['103','109','113','116','117','125','126','129','132','136','143','144','147']::TEXT[])

  UNION ALL

  -- 5. Authorized ZH title refinements (126 & 132 = 2 exact-original-value matches)
  SELECT
    5 AS ord,
    'zh_title_refinements_126_132'::TEXT AS scope,
    2 AS expected_rows,
    COUNT(*)::INT AS matched_explicit_rs_rows,
    COUNT(*) FILTER (
      WHERE (source_id = '126' AND BTRIM(COALESCE(translations->'zh'->>'title','')) = '通过人民了解尼斯')
         OR (source_id = '132' AND BTRIM(COALESCE(translations->'zh'->>'title','')) = '石库中的美酒（黄昏时分的拉扎茨皮姆尼采）')
    )::INT AS fields_ready_to_write,
    2 AS expected_writes,
    0 AS type_anomalies,
    jsonb_build_object(
      'title_126', MAX(translations->'zh'->>'title') FILTER (WHERE source_id = '126'),
      'title_132', MAX(translations->'zh'->>'title') FILTER (WHERE source_id = '132')
    ) AS details
  FROM rs_pub
  WHERE source_id IN ('126', '132')

  UNION ALL

  -- 6. G-09 SR JSONB mirror sync (1 row × 4 fields = 4 writes)
  SELECT
    6 AS ord,
    'g09_sr_jsonb_mirror_sync'::TEXT AS scope,
    1 AS expected_rows,
    COUNT(*)::INT AS matched_explicit_rs_rows,
    (
      COUNT(*) FILTER (WHERE BTRIM(COALESCE(title_sr,'')) <> '' AND BTRIM(COALESCE(translations->'sr'->>'title','')) = '')
      + COUNT(*) FILTER (WHERE BTRIM(COALESCE(short_description_sr,'')) <> '' AND BTRIM(COALESCE(translations->'sr'->>'shortDescription','')) = '')
      + COUNT(*) FILTER (WHERE BTRIM(COALESCE(long_description_sr,'')) <> '' AND BTRIM(COALESCE(translations->'sr'->>'longDescription','')) = '')
      + COUNT(*) FILTER (WHERE BTRIM(COALESCE(location_sr,'')) <> '' AND BTRIM(COALESCE(translations->'sr'->>'location','')) = '')
    )::INT AS fields_ready_to_write,
    4 AS expected_writes,
    0 AS type_anomalies,
    jsonb_build_object(
      'authoritative_sr_cols_present', BOOL_AND(
        BTRIM(COALESCE(title_sr,'')) <> ''
        AND BTRIM(COALESCE(short_description_sr,'')) <> ''
        AND BTRIM(COALESCE(long_description_sr,'')) <> ''
        AND BTRIM(COALESCE(location_sr,'')) <> ''
      )
    ) AS details
  FROM rs_pub
  WHERE source_id = 'G-09'
)
SELECT
  ord,
  scope,
  expected_rows,
  matched_explicit_rs_rows,
  fields_ready_to_write,
  expected_writes,
  type_anomalies,
  CASE
    WHEN matched_explicit_rs_rows = expected_rows
     AND fields_ready_to_write = expected_writes
     AND type_anomalies = 0
    THEN 'READY'
    ELSE 'REVIEW_DETAILS'
  END AS preflight_status,
  details
FROM checks
ORDER BY ord;
