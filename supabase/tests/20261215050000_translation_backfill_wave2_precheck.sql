-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 2: PRE-MIGRATION READ-ONLY VERIFICATION SQL
-- Companion to: supabase/migrations/20261215050000_translation_backfill_wave2_published_collections.sql
--
-- Strictly READ-ONLY (SELECT only — zero mutations).
-- Run in Supabase SQL Editor BEFORE Gate 5 execution authorisation.
--
-- Verifies:
--   1. EC-001..EC-005 matched via explicit UPPER(BTRIM(country_code)) = 'RS' and
--      is_published = TRUE (zero NULL/blank country_code classification).
--   2. Exact live recommendation_ids parity across all 22 stops.
--   3. Exact count of target fields requiring backfill (missing_key, json_null,
--      blank_string) alongside existing populated non-empty string fields
--      across all 6 Wave 2 locales (sr, de, es, hu, ru, zh) — 157 fields total
--      (25 visitorTakeaway + 132 journeyRationale).
--   4. JSONB type safety: detects any unexpected non-object containers or
--      populated non-string leaf values before Gate 5.
--   5. Guardrails: confirms existing EN/SR visitorTakeaway and EN journeyRationale
--      are intact, and EC-006..EC-008 remain unpublished drafts (is_published = FALSE).
-- =============================================================================

WITH
ec_targets(collection_id, locale, include_takeaway, stop_ids) AS (
  SELECT cid, l, (l <> 'sr'), stops
  FROM (VALUES
    ('EC-001', ARRAY['130','65','64','7','PKG-024']::TEXT[]),
    ('EC-002', ARRAY['130','68','7']::TEXT[]),
    ('EC-003', ARRAY['54','124','123','2']::TEXT[]),
    ('EC-004', ARRAY['17','16','49','45','PKG-007','PKG-016']::TEXT[]),
    ('EC-005', ARRAY['51','58','23','10']::TEXT[])
  ) AS c(cid, stops)
  CROSS JOIN unnest(ARRAY['sr','de','es','hu','ru','zh']) AS l
),
ec_joined AS (
  SELECT
    t.collection_id,
    t.locale,
    t.include_takeaway,
    t.stop_ids,
    ec.id AS matched_row_id,
    ec.is_published,
    ec.recommendation_ids,
    ec.translations,
    (
      SELECT COUNT(*)::INT
      FROM public.editorial_collections ec_null
      WHERE ec_null.id = t.collection_id
        AND (ec_null.country_code IS NULL OR BTRIM(ec_null.country_code) = '')
    ) AS null_country_matches,
    CASE
      WHEN ec.id IS NULL THEN FALSE
      WHEN (SELECT ARRAY_AGG(s ORDER BY s) FROM unnest(ec.recommendation_ids) AS s)
           IS DISTINCT FROM
           (SELECT ARRAY_AGG(s ORDER BY s) FROM unnest(t.stop_ids) AS s)
      THEN TRUE
      ELSE FALSE
    END AS stop_ids_mismatch
  FROM ec_targets t
  LEFT JOIN public.editorial_collections ec
    ON ec.id = t.collection_id
   AND UPPER(BTRIM(ec.country_code)) = 'RS'
),
ec_field_states AS (
  -- visitorTakeaway (DE, ES, HU, RU, ZH)
  SELECT
    ej.locale,
    ej.collection_id,
    'visitorTakeaway'::TEXT AS field_path,
    CASE
      WHEN ej.matched_row_id IS NULL THEN 'missing_row'
      WHEN ej.is_published IS NOT TRUE THEN 'unpublished_blocker'
      WHEN ej.translations IS NOT NULL AND jsonb_typeof(ej.translations) <> 'object' THEN 'unexpected_container'
      WHEN (COALESCE(ej.translations, '{}'::jsonb) ? ej.locale)
           AND jsonb_typeof(COALESCE(ej.translations, '{}'::jsonb) -> ej.locale) <> 'object' THEN 'unexpected_container'
      WHEN NOT (COALESCE(ej.translations -> ej.locale, '{}'::jsonb) ? 'visitorTakeaway') THEN 'missing_key'
      WHEN jsonb_typeof((ej.translations -> ej.locale) -> 'visitorTakeaway') = 'null' THEN 'json_null'
      WHEN jsonb_typeof((ej.translations -> ej.locale) -> 'visitorTakeaway') = 'string'
           AND BTRIM((ej.translations -> ej.locale) ->> 'visitorTakeaway') = '' THEN 'blank_string'
      WHEN jsonb_typeof((ej.translations -> ej.locale) -> 'visitorTakeaway') = 'string' THEN 'populated_string'
      ELSE 'unexpected_non_string'
    END AS field_state,
    CASE
      WHEN ej.matched_row_id IS NULL THEN NULL
      WHEN ej.translations IS NOT NULL AND jsonb_typeof(ej.translations) <> 'object'
        THEN 'translations:' || jsonb_typeof(ej.translations)
      WHEN (COALESCE(ej.translations, '{}'::jsonb) ? ej.locale)
           AND jsonb_typeof(COALESCE(ej.translations, '{}'::jsonb) -> ej.locale) <> 'object'
        THEN ej.locale || ':' || jsonb_typeof(ej.translations -> ej.locale)
      WHEN (COALESCE(ej.translations -> ej.locale, '{}'::jsonb) ? 'visitorTakeaway')
           AND jsonb_typeof((ej.translations -> ej.locale) -> 'visitorTakeaway') NOT IN ('string', 'null')
        THEN ej.locale || '.visitorTakeaway:' || jsonb_typeof((ej.translations -> ej.locale) -> 'visitorTakeaway')
      ELSE NULL
    END AS type_anomaly
  FROM ec_joined ej
  WHERE ej.include_takeaway = TRUE

  UNION ALL

  -- journeyRationale.<stopId> (SR, DE, ES, HU, RU, ZH across all 22 stops)
  SELECT
    ej.locale,
    ej.collection_id,
    ('journeyRationale.' || sid.stop_id)::TEXT AS field_path,
    CASE
      WHEN ej.matched_row_id IS NULL THEN 'missing_row'
      WHEN ej.is_published IS NOT TRUE THEN 'unpublished_blocker'
      WHEN ej.translations IS NOT NULL AND jsonb_typeof(ej.translations) <> 'object' THEN 'unexpected_container'
      WHEN (COALESCE(ej.translations, '{}'::jsonb) ? ej.locale)
           AND jsonb_typeof(COALESCE(ej.translations, '{}'::jsonb) -> ej.locale) <> 'object' THEN 'unexpected_container'
      WHEN (COALESCE(ej.translations -> ej.locale, '{}'::jsonb) ? 'journeyRationale')
           AND jsonb_typeof((ej.translations -> ej.locale) -> 'journeyRationale') <> 'object' THEN 'unexpected_container'
      WHEN NOT (COALESCE((ej.translations -> ej.locale) -> 'journeyRationale', '{}'::jsonb) ? sid.stop_id) THEN 'missing_key'
      WHEN jsonb_typeof(((ej.translations -> ej.locale) -> 'journeyRationale') -> sid.stop_id) = 'null' THEN 'json_null'
      WHEN jsonb_typeof(((ej.translations -> ej.locale) -> 'journeyRationale') -> sid.stop_id) = 'string'
           AND BTRIM(((ej.translations -> ej.locale) -> 'journeyRationale') ->> sid.stop_id) = '' THEN 'blank_string'
      WHEN jsonb_typeof(((ej.translations -> ej.locale) -> 'journeyRationale') -> sid.stop_id) = 'string' THEN 'populated_string'
      ELSE 'unexpected_non_string'
    END AS field_state,
    CASE
      WHEN ej.matched_row_id IS NULL THEN NULL
      WHEN ej.translations IS NOT NULL AND jsonb_typeof(ej.translations) <> 'object'
        THEN 'translations:' || jsonb_typeof(ej.translations)
      WHEN (COALESCE(ej.translations, '{}'::jsonb) ? ej.locale)
           AND jsonb_typeof(COALESCE(ej.translations, '{}'::jsonb) -> ej.locale) <> 'object'
        THEN ej.locale || ':' || jsonb_typeof(ej.translations -> ej.locale)
      WHEN (COALESCE(ej.translations -> ej.locale, '{}'::jsonb) ? 'journeyRationale')
           AND jsonb_typeof((ej.translations -> ej.locale) -> 'journeyRationale') <> 'object'
        THEN ej.locale || '.journeyRationale:' || jsonb_typeof((ej.translations -> ej.locale) -> 'journeyRationale')
      WHEN (COALESCE((ej.translations -> ej.locale) -> 'journeyRationale', '{}'::jsonb) ? sid.stop_id)
           AND jsonb_typeof(((ej.translations -> ej.locale) -> 'journeyRationale') -> sid.stop_id) NOT IN ('string', 'null')
        THEN ej.locale || '.journeyRationale.' || sid.stop_id || ':' || jsonb_typeof(((ej.translations -> ej.locale) -> 'journeyRationale') -> sid.stop_id)
      ELSE NULL
    END AS type_anomaly
  FROM ec_joined ej
  CROSS JOIN LATERAL unnest(ej.stop_ids) AS sid(stop_id)
),
ec_summary AS (
  SELECT
    1 AS ord_group,
    'ec_001_005_published'::TEXT AS scope,
    'RS'::TEXT AS country_code,
    ej.locale,
    COUNT(DISTINCT ej.collection_id)::INT AS expected_target_rows,
    COUNT(DISTINCT ej.collection_id) FILTER (
      WHERE ej.matched_row_id IS NOT NULL AND ej.is_published = TRUE AND ej.stop_ids_mismatch = FALSE
    )::INT AS matched_explicit_rs_published_rows,
    COUNT(DISTINCT ej.collection_id) FILTER (WHERE ej.null_country_matches > 0)::INT AS null_country_rows_found,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale) AS target_fields_total,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state IN ('missing_key','json_null','blank_string')) AS fields_requiring_backfill,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state = 'missing_key') AS fields_missing_key,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state = 'json_null') AS fields_json_null,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state = 'blank_string') AS fields_blank_string,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state = 'populated_string') AS fields_already_populated_string,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state IN ('unexpected_container','unexpected_non_string')) AS unexpected_non_string_or_container_count,
    jsonb_strip_nulls(jsonb_build_object(
      'missing_or_unpublished_collections', (
        SELECT jsonb_agg(DISTINCT ej2.collection_id ORDER BY ej2.collection_id)
        FROM ec_joined ej2
        WHERE ej2.locale = ej.locale AND (ej2.matched_row_id IS NULL OR ej2.is_published IS NOT TRUE)
      ),
      'stop_ids_mismatch_collections', (
        SELECT jsonb_agg(DISTINCT ej2.collection_id ORDER BY ej2.collection_id)
        FROM ec_joined ej2
        WHERE ej2.locale = ej.locale AND ej2.stop_ids_mismatch = TRUE
      ),
      'type_anomalies', (
        SELECT jsonb_agg(DISTINCT (s.collection_id || ' -> ' || s.type_anomaly) ORDER BY (s.collection_id || ' -> ' || s.type_anomaly))
        FROM ec_field_states s
        WHERE s.locale = ej.locale AND s.type_anomaly IS NOT NULL
      )
    )) AS blocker_details
  FROM ec_joined ej
  GROUP BY ej.locale
),
guardrails AS (
  -- Guardrail A: Existing EN & SR visitorTakeaway and EN journeyRationale already populated on EC-001..EC-005
  SELECT
    2 AS ord_group,
    'guardrail_ec_001_005_existing_en_sr_preserved'::TEXT AS scope,
    'RS'::TEXT AS country_code,
    'en,sr'::TEXT AS locale,
    5 AS expected_target_rows,
    COUNT(*) FILTER (
      WHERE UPPER(BTRIM(ec.country_code)) = 'RS'
        AND ec.is_published = TRUE
        AND BTRIM(COALESCE(ec.translations -> 'en' ->> 'visitorTakeaway', '')) <> ''
        AND BTRIM(COALESCE(ec.translations -> 'sr' ->> 'visitorTakeaway', '')) <> ''
        AND (
          SELECT COUNT(*)
          FROM unnest(ec.recommendation_ids) AS sid
          WHERE BTRIM(COALESCE(ec.translations -> 'en' -> 'journeyRationale' ->> sid, '')) <> ''
        ) = COALESCE(array_length(ec.recommendation_ids, 1), 0)
    )::INT AS matched_explicit_rs_published_rows,
    COUNT(*) FILTER (WHERE ec.country_code IS NULL OR BTRIM(ec.country_code) = '')::INT AS null_country_rows_found,
    0 AS target_fields_total,
    0 AS fields_requiring_backfill,
    0 AS fields_missing_key,
    0 AS fields_json_null,
    0 AS fields_blank_string,
    (
      SELECT SUM(
        2 + COALESCE(array_length(ec2.recommendation_ids, 1), 0)
      )::INT
      FROM public.editorial_collections ec2
      WHERE UPPER(BTRIM(ec2.country_code)) = 'RS'
        AND ec2.id IN ('EC-001','EC-002','EC-003','EC-004','EC-005')
    ) AS fields_already_populated_string,
    0 AS unexpected_non_string_or_container_count,
    jsonb_build_object(
      'total_live_stops_ec_001_005', COALESCE(SUM(array_length(ec.recommendation_ids, 1)), 0)
    ) AS blocker_details
  FROM public.editorial_collections ec
  WHERE ec.id IN ('EC-001','EC-002','EC-003','EC-004','EC-005')

  UNION ALL

  -- Guardrail B: Confirm EC-006..EC-008 remain unpublished drafts untouched by Wave 2
  SELECT
    3 AS ord_group,
    'guardrail_ec_006_008_pilots_draft_untouched'::TEXT AS scope,
    'RS'::TEXT AS country_code,
    'all'::TEXT AS locale,
    3 AS expected_target_rows,
    COUNT(*) FILTER (WHERE UPPER(BTRIM(ec.country_code)) = 'RS' AND ec.is_published = FALSE)::INT AS matched_explicit_rs_published_rows,
    COUNT(*) FILTER (WHERE ec.country_code IS NULL OR BTRIM(ec.country_code) = '')::INT AS null_country_rows_found,
    0 AS target_fields_total,
    0 AS fields_requiring_backfill,
    0 AS fields_missing_key,
    0 AS fields_json_null,
    0 AS fields_blank_string,
    0 AS fields_already_populated_string,
    0 AS unexpected_non_string_or_container_count,
    jsonb_build_object(
      'published_pilots_must_be_zero', COUNT(*) FILTER (WHERE ec.is_published IS TRUE)
    ) AS blocker_details
  FROM public.editorial_collections ec
  WHERE ec.id IN ('EC-006','EC-007','EC-008')
),
combined AS (
  SELECT * FROM ec_summary
  UNION ALL
  SELECT * FROM guardrails
)
SELECT
  scope,
  country_code,
  locale,
  expected_target_rows,
  matched_explicit_rs_published_rows,
  null_country_rows_found,
  target_fields_total,
  fields_requiring_backfill,
  fields_missing_key,
  fields_json_null,
  fields_blank_string,
  fields_already_populated_string,
  unexpected_non_string_or_container_count,
  CASE
    WHEN matched_explicit_rs_published_rows = expected_target_rows
     AND null_country_rows_found = 0
     AND unexpected_non_string_or_container_count = 0
    THEN 'READY'
    ELSE 'BLOCKED_REVIEW_DETAILS'
  END AS preflight_status,
  blocker_details
FROM combined
ORDER BY ord_group, locale;
