-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 1: PRE-MIGRATION READ-ONLY VERIFICATION SQL
-- Companion to: supabase/migrations/20261215040000_translation_backfill_wave1_ssot_promotion.sql
--
-- Strictly READ-ONLY (SELECT only — zero mutations).
-- Run in Supabase SQL Editor BEFORE Gate 5 execution authorisation.
--
-- Verifies:
--   1. Actual current target rows matched via EXPLICIT country_code ('HU' / 'RS').
--      NEVER classifies NULL/blank country_code rows as Serbian; explicitly surfaces
--      any NULL/blank country_code rows matching Wave 1 identifiers.
--   2. Exact count of target fields requiring backfill (missing key, JSON null,
--      blank whitespace) alongside existing populated non-empty string fields.
--   3. JSONB type safety: detects any unexpected non-object containers
--      (translations, translations->locale, journeyRationale) or unexpected
--      populated non-string leaf values before Gate 5.
--   4. Guardrails: confirms EC-006..EC-008 remain is_published = FALSE and
--      stops 116 & 132 (sr/zh suspected English placeholders) are excluded.
-- =============================================================================

WITH
rec_targets(scope, country_code, source_id, locale, fields) AS (
  -- 1. Hungary: 30 canonical HU recommendations × 'hu' × 6 fields = 180 fields
  SELECT
    'hu_30_recommendations'::TEXT,
    'HU'::TEXT,
    sid,
    'hu'::TEXT,
    ARRAY['title','shortDescription','longDescription','location','bestTimeToVisit','insiderTip']::TEXT[]
  FROM unnest(ARRAY[
    'hu-budapest-01','hu-budapest-02','hu-budapest-03','hu-budapest-04','hu-budapest-05',
    'hu-balaton-01','hu-balaton-02','hu-balaton-03','hu-balaton-04','hu-balaton-05',
    'hu-tokaj-01','hu-tokaj-02','hu-tokaj-03','hu-tokaj-04','hu-tokaj-05',
    'hu-eger-01','hu-eger-02','hu-eger-03','hu-eger-04','hu-eger-05',
    'hu-pecs-01','hu-pecs-02','hu-pecs-03','hu-pecs-04','hu-pecs-05',
    'hu-gyor-01','hu-gyor-02','hu-gyor-03','hu-gyor-04','hu-gyor-05'
  ]) AS sid

  UNION ALL

  -- 2a. Serbia 16 pilot stops: 'hu' (all 16 stops × 4 fields = 64 fields)
  SELECT
    'rs_16_pilot_stops'::TEXT,
    'RS'::TEXT,
    sid,
    'hu'::TEXT,
    ARRAY['title','shortDescription','longDescription','location']::TEXT[]
  FROM unnest(ARRAY[
    '121','122','2','128','116',
    '73','28','53','90','111',
    'G-01','G-02','G-03','G-04','G-07','132'
  ]) AS sid

  UNION ALL

  -- 2b. Serbia 7 missing pilot stops: 'de', 'es', 'ru' (7 × 3 × 4 = 84 fields)
  SELECT
    'rs_16_pilot_stops'::TEXT,
    'RS'::TEXT,
    sid,
    l,
    ARRAY['title','shortDescription','longDescription','location']::TEXT[]
  FROM unnest(ARRAY['116','132','G-01','G-02','G-03','G-04','G-07']) AS sid
  CROSS JOIN unnest(ARRAY['de','es','ru']) AS l

  UNION ALL

  -- 2c. Serbia 5 missing craft stops ONLY: 'zh' (5 × 4 = 20 fields; 116 & 132 excluded)
  SELECT
    'rs_16_pilot_stops'::TEXT,
    'RS'::TEXT,
    sid,
    'zh'::TEXT,
    ARRAY['title','shortDescription','longDescription','location']::TEXT[]
  FROM unnest(ARRAY['G-01','G-02','G-03','G-04','G-07']) AS sid
),
rec_joined AS (
  SELECT
    t.scope,
    t.country_code,
    t.locale,
    t.source_id,
    t.fields,
    r.id AS matched_row_id,
    r.translations,
    (
      SELECT COUNT(*)::INT
      FROM public.recommendations r_null
      WHERE r_null.source_id = t.source_id
        AND (r_null.country_code IS NULL OR BTRIM(r_null.country_code) = '')
    ) AS null_country_matches
  FROM rec_targets t
  LEFT JOIN public.recommendations r
    ON r.source_id = t.source_id
   AND UPPER(BTRIM(r.country_code)) = t.country_code
),
rec_field_states AS (
  SELECT
    rj.scope,
    rj.country_code,
    rj.locale,
    rj.source_id,
    rj.matched_row_id,
    f.field_name,
    CASE
      WHEN rj.matched_row_id IS NULL THEN 'missing_row'
      WHEN rj.translations IS NOT NULL AND jsonb_typeof(rj.translations) <> 'object' THEN 'unexpected_container'
      WHEN (COALESCE(rj.translations, '{}'::jsonb) ? rj.locale)
           AND jsonb_typeof(COALESCE(rj.translations, '{}'::jsonb) -> rj.locale) <> 'object' THEN 'unexpected_container'
      WHEN NOT (COALESCE(rj.translations -> rj.locale, '{}'::jsonb) ? f.field_name) THEN 'missing_key'
      WHEN jsonb_typeof((rj.translations -> rj.locale) -> f.field_name) = 'null' THEN 'json_null'
      WHEN jsonb_typeof((rj.translations -> rj.locale) -> f.field_name) = 'string'
           AND BTRIM((rj.translations -> rj.locale) ->> f.field_name) = '' THEN 'blank_string'
      WHEN jsonb_typeof((rj.translations -> rj.locale) -> f.field_name) = 'string' THEN 'populated_string'
      ELSE 'unexpected_non_string'
    END AS field_state,
    CASE
      WHEN rj.matched_row_id IS NULL THEN NULL
      WHEN rj.translations IS NOT NULL AND jsonb_typeof(rj.translations) <> 'object'
        THEN 'translations:' || jsonb_typeof(rj.translations)
      WHEN (COALESCE(rj.translations, '{}'::jsonb) ? rj.locale)
           AND jsonb_typeof(COALESCE(rj.translations, '{}'::jsonb) -> rj.locale) <> 'object'
        THEN rj.locale || ':' || jsonb_typeof(rj.translations -> rj.locale)
      WHEN (COALESCE(rj.translations -> rj.locale, '{}'::jsonb) ? f.field_name)
           AND jsonb_typeof((rj.translations -> rj.locale) -> f.field_name) NOT IN ('string', 'null')
        THEN rj.locale || '.' || f.field_name || ':' || jsonb_typeof((rj.translations -> rj.locale) -> f.field_name)
      ELSE NULL
    END AS type_anomaly
  FROM rec_joined rj
  CROSS JOIN LATERAL unnest(rj.fields) AS f(field_name)
),
rec_summary AS (
  SELECT
    CASE WHEN rj.scope = 'hu_30_recommendations' THEN 1 ELSE 2 END AS ord_group,
    rj.scope,
    rj.country_code,
    rj.locale,
    COUNT(DISTINCT rj.source_id)::INT AS expected_target_rows,
    COUNT(DISTINCT rj.source_id) FILTER (WHERE rj.matched_row_id IS NOT NULL)::INT AS matched_explicit_country_rows,
    COUNT(DISTINCT rj.source_id) FILTER (WHERE rj.null_country_matches > 0)::INT AS null_country_rows_found,
    (SELECT COUNT(*)::INT FROM rec_field_states s WHERE s.scope = rj.scope AND s.locale = rj.locale) AS target_fields_total,
    (SELECT COUNT(*)::INT FROM rec_field_states s WHERE s.scope = rj.scope AND s.locale = rj.locale AND s.field_state IN ('missing_key','json_null','blank_string')) AS fields_requiring_backfill,
    (SELECT COUNT(*)::INT FROM rec_field_states s WHERE s.scope = rj.scope AND s.locale = rj.locale AND s.field_state = 'missing_key') AS fields_missing_key,
    (SELECT COUNT(*)::INT FROM rec_field_states s WHERE s.scope = rj.scope AND s.locale = rj.locale AND s.field_state = 'json_null') AS fields_json_null,
    (SELECT COUNT(*)::INT FROM rec_field_states s WHERE s.scope = rj.scope AND s.locale = rj.locale AND s.field_state = 'blank_string') AS fields_blank_string,
    (SELECT COUNT(*)::INT FROM rec_field_states s WHERE s.scope = rj.scope AND s.locale = rj.locale AND s.field_state = 'populated_string') AS fields_already_populated_string,
    (SELECT COUNT(*)::INT FROM rec_field_states s WHERE s.scope = rj.scope AND s.locale = rj.locale AND s.field_state IN ('unexpected_container','unexpected_non_string')) AS unexpected_non_string_or_container_count,
    jsonb_strip_nulls(jsonb_build_object(
      'missing_explicit_country_source_ids', (
        SELECT jsonb_agg(DISTINCT rj2.source_id ORDER BY rj2.source_id)
        FROM rec_joined rj2
        WHERE rj2.scope = rj.scope AND rj2.locale = rj.locale AND rj2.matched_row_id IS NULL
      ),
      'null_country_source_ids', (
        SELECT jsonb_agg(DISTINCT rj2.source_id ORDER BY rj2.source_id)
        FROM rec_joined rj2
        WHERE rj2.scope = rj.scope AND rj2.locale = rj.locale AND rj2.null_country_matches > 0
      ),
      'type_anomalies', (
        SELECT jsonb_agg(DISTINCT (s.source_id || ' -> ' || s.type_anomaly) ORDER BY (s.source_id || ' -> ' || s.type_anomaly))
        FROM rec_field_states s
        WHERE s.scope = rj.scope AND s.locale = rj.locale AND s.type_anomaly IS NOT NULL
      )
    )) AS blocker_details
  FROM rec_joined rj
  GROUP BY rj.scope, rj.country_code, rj.locale
),
ec_targets(collection_id, locale, include_takeaway, stop_ids) AS (
  SELECT cid, l, (l <> 'sr'), stops
  FROM (VALUES
    ('EC-006', ARRAY['121','122','2','128','116']::TEXT[]),
    ('EC-007', ARRAY['73','28','53','90','111']::TEXT[]),
    ('EC-008', ARRAY['G-01','G-02','G-03','G-04','G-07','132']::TEXT[])
  ) AS c(cid, stops)
  CROSS JOIN unnest(ARRAY['sr','hu','de','es','ru','zh']) AS l
),
ec_joined AS (
  SELECT
    t.collection_id,
    t.locale,
    t.include_takeaway,
    t.stop_ids,
    ec.id AS matched_row_id,
    ec.is_published,
    ec.translations
  FROM ec_targets t
  LEFT JOIN public.editorial_collections ec
    ON ec.id = t.collection_id
   AND UPPER(BTRIM(ec.country_code)) = 'RS'
),
ec_field_states AS (
  -- visitorTakeaway (hu, de, es, ru, zh)
  SELECT
    ej.locale,
    ej.collection_id,
    'visitorTakeaway'::TEXT AS field_path,
    CASE
      WHEN ej.matched_row_id IS NULL THEN 'missing_row'
      WHEN ej.is_published IS TRUE THEN 'published_pilot_blocker'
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

  -- journeyRationale.<stopId> (sr, hu, de, es, ru, zh)
  SELECT
    ej.locale,
    ej.collection_id,
    ('journeyRationale.' || sid.stop_id)::TEXT AS field_path,
    CASE
      WHEN ej.matched_row_id IS NULL THEN 'missing_row'
      WHEN ej.is_published IS TRUE THEN 'published_pilot_blocker'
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
    3 AS ord_group,
    'ec_006_008_pilots'::TEXT AS scope,
    'RS'::TEXT AS country_code,
    ej.locale,
    COUNT(DISTINCT ej.collection_id)::INT AS expected_target_rows,
    COUNT(DISTINCT ej.collection_id) FILTER (WHERE ej.matched_row_id IS NOT NULL AND ej.is_published = FALSE)::INT AS matched_explicit_country_rows,
    0::INT AS null_country_rows_found,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale) AS target_fields_total,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state IN ('missing_key','json_null','blank_string')) AS fields_requiring_backfill,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state = 'missing_key') AS fields_missing_key,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state = 'json_null') AS fields_json_null,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state = 'blank_string') AS fields_blank_string,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state = 'populated_string') AS fields_already_populated_string,
    (SELECT COUNT(*)::INT FROM ec_field_states s WHERE s.locale = ej.locale AND s.field_state IN ('unexpected_container','unexpected_non_string')) AS unexpected_non_string_or_container_count,
    jsonb_strip_nulls(jsonb_build_object(
      'missing_or_published_collections', (
        SELECT jsonb_agg(DISTINCT ej2.collection_id ORDER BY ej2.collection_id)
        FROM ec_joined ej2
        WHERE ej2.locale = ej.locale AND (ej2.matched_row_id IS NULL OR ej2.is_published IS TRUE)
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
  -- Guardrail A: Confirm EC-006..EC-008 remain unpublished drafts with explicit RS
  SELECT
    4 AS ord_group,
    'guardrail_ec_006_008_draft_check'::TEXT AS scope,
    'RS'::TEXT AS country_code,
    'all'::TEXT AS locale,
    3 AS expected_target_rows,
    COUNT(*) FILTER (WHERE UPPER(BTRIM(ec.country_code)) = 'RS' AND ec.is_published = FALSE)::INT AS matched_explicit_country_rows,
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

  UNION ALL

  -- Guardrail B: Confirm stops 116 & 132 (sr/zh placeholders) are explicitly excluded from Wave 1
  SELECT
    5 AS ord_group,
    'guardrail_rs_116_132_placeholders_excluded'::TEXT AS scope,
    'RS'::TEXT AS country_code,
    'sr,zh'::TEXT AS locale,
    2 AS expected_target_rows,
    COUNT(*) FILTER (WHERE UPPER(BTRIM(r.country_code)) = 'RS')::INT AS matched_explicit_country_rows,
    COUNT(*) FILTER (WHERE r.country_code IS NULL OR BTRIM(r.country_code) = '')::INT AS null_country_rows_found,
    0 AS target_fields_total,
    0 AS fields_requiring_backfill,
    0 AS fields_missing_key,
    0 AS fields_json_null,
    0 AS fields_blank_string,
    COUNT(*) FILTER (
      WHERE UPPER(BTRIM(r.country_code)) = 'RS'
        AND BTRIM(COALESCE(r.translations -> 'sr' ->> 'shortDescription', '')) <> ''
        AND BTRIM(COALESCE(r.translations -> 'zh' ->> 'shortDescription', '')) <> ''
    )::INT AS fields_already_populated_string,
    0 AS unexpected_non_string_or_container_count,
    jsonb_build_object(
      'sr_matching_en_placeholder', COUNT(*) FILTER (
        WHERE UPPER(BTRIM(r.country_code)) = 'RS'
          AND BTRIM(COALESCE(r.translations -> 'sr' ->> 'shortDescription', '')) = BTRIM(COALESCE(r.short_description_en, ''))
      ),
      'zh_matching_en_placeholder', COUNT(*) FILTER (
        WHERE UPPER(BTRIM(r.country_code)) = 'RS'
          AND BTRIM(COALESCE(r.translations -> 'zh' ->> 'shortDescription', '')) = BTRIM(COALESCE(r.short_description_en, ''))
      )
    ) AS blocker_details
  FROM public.recommendations r
  WHERE r.source_id IN ('116','132')
),
combined AS (
  SELECT * FROM rec_summary
  UNION ALL
  SELECT * FROM ec_summary
  UNION ALL
  SELECT * FROM guardrails
)
SELECT
  scope,
  country_code,
  locale,
  expected_target_rows,
  matched_explicit_country_rows,
  null_country_rows_found,
  target_fields_total,
  fields_requiring_backfill,
  fields_missing_key,
  fields_json_null,
  fields_blank_string,
  fields_already_populated_string,
  unexpected_non_string_or_container_count,
  CASE
    WHEN matched_explicit_country_rows = expected_target_rows
     AND null_country_rows_found = 0
     AND unexpected_non_string_or_container_count = 0
    THEN 'READY'
    ELSE 'BLOCKED_REVIEW_DETAILS'
  END AS preflight_status,
  blocker_details
FROM combined
ORDER BY ord_group, locale;
