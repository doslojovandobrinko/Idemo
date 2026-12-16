-- =============================================================================
-- IDEMO — CONSOLIDATED READ-ONLY VERIFICATION SQL (WAVES 1–4 COMPLETE)
-- Verifies all 282 published recommendations across RS (192), ME (30), HR (30),
-- HU (30) across all 7 languages (EN, SR, HU, DE, ES, RU, ZH) plus RS legacy
-- _sr column alignment and provenance backup tables.
-- =============================================================================

WITH pub AS (
  SELECT
    UPPER(BTRIM(country_code)) AS cc,
    source_id,
    title_en, short_description_en, long_description_en, location_en,
    best_time_to_visit_en, insider_tip_en,
    title_sr, short_description_sr, long_description_sr, location_sr,
    translations
  FROM public.recommendations
  WHERE is_published = TRUE
    AND UPPER(BTRIM(country_code)) IN ('RS', 'ME', 'HR', 'HU')
)
SELECT
  cc,
  COUNT(*) AS published_rows,
  COUNT(*) FILTER (WHERE BTRIM(COALESCE(title_en,'')) <> '' AND BTRIM(COALESCE(short_description_en,'')) <> '' AND BTRIM(COALESCE(long_description_en,'')) <> '' AND BTRIM(COALESCE(location_en,'')) <> '') AS en_4_of_4,
  COUNT(*) FILTER (
    WHERE BTRIM(COALESCE(NULLIF(title_sr,''), translations->'sr'->>'title', '')) <> ''
      AND BTRIM(COALESCE(NULLIF(short_description_sr,''), translations->'sr'->>'shortDescription', '')) <> ''
      AND BTRIM(COALESCE(NULLIF(long_description_sr,''), translations->'sr'->>'longDescription', '')) <> ''
      AND BTRIM(COALESCE(NULLIF(location_sr,''), translations->'sr'->>'location', '')) <> ''
      AND LOWER(BTRIM(COALESCE(short_description_sr,''))) <> LOWER(BTRIM(COALESCE(short_description_en,'')))
      AND LOWER(BTRIM(COALESCE(long_description_sr,''))) <> LOWER(BTRIM(COALESCE(long_description_en,'')))
  ) AS sr_live_rendered_clean,
  COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'de'->>'title','')) <> '' AND BTRIM(COALESCE(translations->'de'->>'shortDescription','')) <> '' AND BTRIM(COALESCE(translations->'de'->>'longDescription','')) <> '' AND BTRIM(COALESCE(translations->'de'->>'location','')) <> '') AS de_4_of_4,
  COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'es'->>'title','')) <> '' AND BTRIM(COALESCE(translations->'es'->>'shortDescription','')) <> '' AND BTRIM(COALESCE(translations->'es'->>'longDescription','')) <> '' AND BTRIM(COALESCE(translations->'es'->>'location','')) <> '') AS es_4_of_4,
  COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'ru'->>'title','')) <> '' AND BTRIM(COALESCE(translations->'ru'->>'shortDescription','')) <> '' AND BTRIM(COALESCE(translations->'ru'->>'longDescription','')) <> '' AND BTRIM(COALESCE(translations->'ru'->>'location','')) <> '') AS ru_4_of_4,
  COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'hu'->>'title','')) <> '' AND BTRIM(COALESCE(translations->'hu'->>'shortDescription','')) <> '' AND BTRIM(COALESCE(translations->'hu'->>'longDescription','')) <> '' AND BTRIM(COALESCE(translations->'hu'->>'location','')) <> '') AS hu_4_of_4,
  COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'zh'->>'title','')) <> '' AND BTRIM(COALESCE(translations->'zh'->>'shortDescription','')) <> '' AND BTRIM(COALESCE(translations->'zh'->>'longDescription','')) <> '' AND BTRIM(COALESCE(translations->'zh'->>'location','')) <> '') AS zh_4_of_4,
  COUNT(*) FILTER (
    WHERE cc <> 'RS' AND (
      BTRIM(COALESCE(translations->'de'->>'bestTimeToVisit','')) = '' OR BTRIM(COALESCE(translations->'de'->>'insiderTip','')) = ''
      OR BTRIM(COALESCE(translations->'es'->>'bestTimeToVisit','')) = '' OR BTRIM(COALESCE(translations->'es'->>'insiderTip','')) = ''
      OR BTRIM(COALESCE(translations->'ru'->>'bestTimeToVisit','')) = '' OR BTRIM(COALESCE(translations->'ru'->>'insiderTip','')) = ''
      OR BTRIM(COALESCE(translations->'hu'->>'bestTimeToVisit','')) = '' OR BTRIM(COALESCE(translations->'hu'->>'insiderTip','')) = ''
      OR BTRIM(COALESCE(translations->'zh'->>'bestTimeToVisit','')) = '' OR BTRIM(COALESCE(translations->'zh'->>'insiderTip','')) = ''
    )
  ) AS non_rs_missing_optional_fields,
  (to_regclass('public.translation_backfill_wave4_backup_20261215') IS NOT NULL) AS wave4_backup_ok,
  (to_regclass('public.translation_backfill_wave3_sync_backup_20261215') IS NOT NULL) AS wave3_sync_backup_ok
FROM pub
GROUP BY cc
ORDER BY CASE cc WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 END;
