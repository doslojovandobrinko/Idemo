-- =============================================================================
-- IDEMO — WAVE 4 BATCH 4C-1: COMPACT READ-ONLY POST-MIGRATION VERIFICATION SQL
-- Companion to: supabase/migrations/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr.sql
--
-- Strictly READ-ONLY (SELECT only — zero mutations).
-- Run immediately after executing Batch 4C-1 forward migration.
-- =============================================================================

WITH
rs_pub AS (
  SELECT
    r.source_id,
    r.is_published,
    r.short_description_en,
    r.long_description_en,
    r.location_en,
    r.short_description_sr,
    r.long_description_sr,
    r.location_sr,
    r.translations
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = 'RS'
    AND r.is_published = TRUE
)
SELECT * FROM (
  -- 1. All 192 RS published rows: ZH 4/4 core fields 100% complete + 0 EN prose placeholders
  SELECT
    1 AS ord,
    'rs_192_zh_100pct_complete_zero_placeholders'::TEXT AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE BTRIM(COALESCE(translations->'zh'->>'title','')) <> ''
        AND BTRIM(COALESCE(translations->'zh'->>'shortDescription','')) <> ''
        AND BTRIM(COALESCE(translations->'zh'->>'longDescription','')) <> ''
        AND BTRIM(COALESCE(translations->'zh'->>'location','')) <> ''
        AND LOWER(BTRIM(translations->'zh'->>'shortDescription')) <> LOWER(BTRIM(COALESCE(short_description_en,'')))
        AND LOWER(BTRIM(translations->'zh'->>'longDescription')) <> LOWER(BTRIM(COALESCE(long_description_en,'')))
    )::INT AS passed_count,
    192 AS expected_pass,
    jsonb_build_object(
      'title_126', MAX(translations->'zh'->>'title') FILTER (WHERE source_id = '126'),
      'title_132', MAX(translations->'zh'->>'title') FILTER (WHERE source_id = '132'),
      'zh_en_prose_remaining', COUNT(*) FILTER (
        WHERE LOWER(BTRIM(COALESCE(translations->'zh'->>'shortDescription',''))) = LOWER(BTRIM(COALESCE(short_description_en,'')))
           OR LOWER(BTRIM(COALESCE(translations->'zh'->>'longDescription',''))) = LOWER(BTRIM(COALESCE(long_description_en,'')))
      )
    ) AS details
  FROM rs_pub

  UNION ALL

  -- 2. All 192 RS published rows: SR 4/4 core fields 100% complete in JSONB + 0 EN prose placeholders (JSONB & _sr cols)
  SELECT
    2 AS ord,
    'rs_192_sr_100pct_complete_zero_placeholders'::TEXT AS check_name,
    COUNT(*)::INT AS rows_checked,
    COUNT(*) FILTER (
      WHERE BTRIM(COALESCE(translations->'sr'->>'title','')) <> ''
        AND BTRIM(COALESCE(translations->'sr'->>'shortDescription','')) <> ''
        AND BTRIM(COALESCE(translations->'sr'->>'longDescription','')) <> ''
        AND BTRIM(COALESCE(translations->'sr'->>'location','')) <> ''
        AND LOWER(BTRIM(translations->'sr'->>'shortDescription')) <> LOWER(BTRIM(COALESCE(short_description_en,'')))
        AND LOWER(BTRIM(translations->'sr'->>'longDescription')) <> LOWER(BTRIM(COALESCE(long_description_en,'')))
        AND LOWER(BTRIM(COALESCE(short_description_sr,''))) <> LOWER(BTRIM(COALESCE(short_description_en,'')))
        AND LOWER(BTRIM(COALESCE(long_description_sr,''))) <> LOWER(BTRIM(COALESCE(long_description_en,'')))
    )::INT AS passed_count,
    192 AS expected_pass,
    jsonb_build_object(
      'g09_sr_jsonb_synced', BOOL_AND(
        BTRIM(COALESCE(translations->'sr'->>'shortDescription','')) <> ''
      ) FILTER (WHERE source_id = 'G-09'),
      'invariant_sr_locations_preserved', COUNT(*) FILTER (
        WHERE (source_id = '125' AND translations->'sr'->>'location' = 'Topola')
           OR (source_id = '126' AND translations->'sr'->>'location' = 'Niš')
           OR (source_id = '144' AND translations->'sr'->>'location' = 'Subotica')
      ),
      'sr_en_prose_remaining', COUNT(*) FILTER (
        WHERE LOWER(BTRIM(COALESCE(translations->'sr'->>'shortDescription',''))) = LOWER(BTRIM(COALESCE(short_description_en,'')))
           OR LOWER(BTRIM(COALESCE(short_description_sr,''))) = LOWER(BTRIM(COALESCE(short_description_en,'')))
      )
    ) AS details
  FROM rs_pub

  UNION ALL

  -- 3. Safeguard: Other Wave 4 batches (DE, ES, RU, HU) untouched by Batch 4C-1 + provenance table active
  SELECT
    3 AS ord,
    'other_languages_untouched_and_provenance_recorded'::TEXT AS check_name,
    192 AS rows_checked,
    CASE
      WHEN COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'de'->>'shortDescription','')) = '') = 50
       AND COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'es'->>'shortDescription','')) = '') = 50
       AND COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'ru'->>'shortDescription','')) = '') = 50
       AND COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'hu'->>'shortDescription','')) = '') = 176
      THEN 1
      ELSE 0
    END AS passed_count,
    1 AS expected_pass,
    jsonb_build_object(
      'de_still_missing', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'de'->>'shortDescription','')) = ''),
      'es_still_missing', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'es'->>'shortDescription','')) = ''),
      'ru_still_missing', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'ru'->>'shortDescription','')) = ''),
      'hu_still_missing', COUNT(*) FILTER (WHERE BTRIM(COALESCE(translations->'hu'->>'shortDescription','')) = ''),
      'wave4_backup_table_present', (to_regclass('public.translation_backfill_wave4_backup_20261215') IS NOT NULL)
    ) AS details
  FROM rs_pub
) checks
ORDER BY ord;
