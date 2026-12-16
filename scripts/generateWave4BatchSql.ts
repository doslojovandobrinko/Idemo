/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * IDEMO — Wave 4 Programmatic SQL Generator (Batch 4C-1)
 *
 * Generates the four Wave 4 Batch 4C-1 SQL artifacts deterministically from
 * scripts/wave4/batch4c1Data.ts using the shared private provenance backup table
 * `public.translation_backfill_wave4_backup_20261215` (keyed by `batch_id`).
 *
 * Usage: npx tsx scripts/generateWave4BatchSql.ts 4C-1
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  BATCH_4C1_SR_MIRROR_SYNC_IDS,
  BATCH_4C1_SR_PLACEHOLDERS,
  BATCH_4C1_ZH_MISSING_CORE,
  BATCH_4C1_ZH_MISSING_LOCATIONS,
  BATCH_4C1_ZH_PLACEHOLDERS,
  BATCH_4C1_ZH_TITLE_REFINEMENTS,
} from './wave4/batch4c1Data';

function sqlStringLiteral(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

function sqlTextArray(values: readonly string[]): string {
  return `ARRAY[${values.map(sqlStringLiteral).join(',')}]::TEXT[]`;
}

function generateBatch4C1Artifacts(): void {
  const zhCoreIds = Object.keys(BATCH_4C1_ZH_MISSING_CORE).sort();
  const zhLocIds = Object.keys(BATCH_4C1_ZH_MISSING_LOCATIONS).sort();
  const phIds = Object.keys(BATCH_4C1_SR_PLACEHOLDERS).sort();
  const srLocPhIds = phIds.filter((id) => Boolean(BATCH_4C1_SR_PLACEHOLDERS[id].location));
  const titleRefineIds = Object.keys(BATCH_4C1_ZH_TITLE_REFINEMENTS).sort();
  const srMirrorIds = [...BATCH_4C1_SR_MIRROR_SYNC_IDS].sort();

  const allDistinctIds = Array.from(
    new Set([...zhCoreIds, ...zhLocIds, ...phIds, ...titleRefineIds, ...srMirrorIds])
  ).sort();

  const zhCoreJson = JSON.stringify(BATCH_4C1_ZH_MISSING_CORE, null, 2);
  const zhLocJson = JSON.stringify(BATCH_4C1_ZH_MISSING_LOCATIONS, null, 2);
  const srPhJson = JSON.stringify(BATCH_4C1_SR_PLACEHOLDERS, null, 2);
  const zhPhJson = JSON.stringify(BATCH_4C1_ZH_PLACEHOLDERS, null, 2);
  const zhTitleRefineJson = JSON.stringify(BATCH_4C1_ZH_TITLE_REFINEMENTS, null, 2);

  // ===========================================================================
  // 1. FORWARD MIGRATION SQL
  // ===========================================================================
  const forwardSql = `-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 4, BATCH 4C-1: ZH COMPLETION + SR/ZH PLACEHOLDERS + G-09 SR SYNC
-- Migration: 20261215060000_translation_backfill_wave4_batch_4c1_zh_sr.sql
--
-- STATUS: PREPARED FOR CREATOR REVIEW (GATE 2 / GATE 3 REPOSITORY ARTIFACT)
--         DO NOT EXECUTE WITHOUT EXPLICIT GATE 5 DEPLOYMENT AUTHORISATION.
--
-- Generated deterministically by: scripts/generateWave4BatchSql.ts 4C-1
-- Governance Framework v1.0 (APPROVED, 23 July 2026)
--
-- Reconciled Scope (${allDistinctIds.length} distinct published explicit-RS recommendations):
--   1. Missing ZH core (${zhCoreIds.length} rows × 4 fields = ${zhCoreIds.length * 4} logical/physical JSONB writes; incl. G-09)
--   2. Missing ZH location-only (${zhLocIds.length} rows × 1 field = ${zhLocIds.length} logical/physical JSONB writes; 155..164)
--   3. Confirmed SR English placeholders (${phIds.length} rows: 26 prose + ${srLocPhIds.length} non-invariant locations = ${26 + srLocPhIds.length} logical fields -> ${(26 + srLocPhIds.length) * 2} mirrored JSONB + _sr column writes; 125 Topola, 126 Niš, 144 Subotica preserved)
--   4. Confirmed ZH English placeholders (${phIds.length} rows: 26 prose + 13 locations = 39 logical/physical JSONB writes)
--   5. Authorized ZH title refinements (${titleRefineIds.length} rows: 126, 132 = ${titleRefineIds.length} logical/physical JSONB writes)
--   6. G-09 SR JSONB mirror sync (${srMirrorIds.length} row × 4 fields = ${srMirrorIds.length * 4} JSONB writes from live authoritative _sr columns)
--   Total: ${zhCoreIds.length * 4 + zhLocIds.length + (26 + srLocPhIds.length) + 39 + titleRefineIds.length + srMirrorIds.length * 4} logical fields / ${zhCoreIds.length * 4 + zhLocIds.length + (26 + srLocPhIds.length) * 2 + 39 + titleRefineIds.length + srMirrorIds.length * 4} physical writes.
--
-- Safeguards:
--   - Atomic transaction (BEGIN ... COMMIT) serialized with pg_advisory_xact_lock(2026121506).
--   - Shared private RLS-locked service_role-only provenance table:
--       public.translation_backfill_wave4_backup_20261215 (keyed by batch_id = '4C-1').
--   - Strict explicit country isolation: UPPER(BTRIM(country_code)) = 'RS' AND is_published = TRUE.
--   - Strict JSONB type safety: ABORTS on any unexpected non-object container or populated non-string leaf.
--   - Exact audited original-value matching required before replacing any populated placeholder or title.
--   - Zero mutations to imagery, publication flags, partner states, coordinates, or unrelated JSONB keys.
--   - Idempotent: re-running executes 0 UPDATEs and 0 backup INSERTs when already applied.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Shared Private Service-Role-Only Wave 4 Provenance Backup Table
--    Reused safely across all Wave 4 batches (4C-1 .. 4C-6); keyed by batch_id
--    so each batch remains independently reversible without extra tables.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.translation_backfill_wave4_backup_20261215 (
  batch_id TEXT NOT NULL CHECK (batch_id IN ('4C-1', '4C-2', '4C-3', '4C-4', '4C-5', '4C-6')),
  target_table TEXT NOT NULL CHECK (target_table = 'recommendations'),
  target_row_id TEXT NOT NULL CHECK (BTRIM(target_row_id) <> ''),
  country_code VARCHAR(2) NOT NULL CHECK (country_code = 'RS'),
  locale TEXT NOT NULL CHECK (locale IN ('sr', 'hu', 'de', 'es', 'ru', 'zh')),
  target_storage TEXT NOT NULL CHECK (target_storage IN ('jsonb', 'column')),
  field_path TEXT NOT NULL CHECK (BTRIM(field_path) <> ''),
  operation_kind TEXT NOT NULL CHECK (operation_kind IN ('missing_fill', 'placeholder_replace', 'title_refine', 'sr_mirror_sync')),
  row_translations_was_null BOOLEAN NOT NULL DEFAULT FALSE,
  locale_existed_before BOOLEAN NOT NULL DEFAULT FALSE,
  field_existed_before BOOLEAN NOT NULL,
  previous_value JSONB,
  promoted_value TEXT NOT NULL CHECK (BTRIM(promoted_value) <> ''),
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (batch_id, target_table, target_row_id, locale, target_storage, field_path),
  CONSTRAINT chk_wave4_backup_prev_value_consistency CHECK (
    (field_existed_before = FALSE AND previous_value IS NULL)
    OR (field_existed_before = TRUE AND previous_value IS NOT NULL)
  )
);

ALTER TABLE public.translation_backfill_wave4_backup_20261215 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.translation_backfill_wave4_backup_20261215 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.translation_backfill_wave4_backup_20261215 TO service_role;

COMMENT ON TABLE public.translation_backfill_wave4_backup_20261215 IS
  'Shared private service_role-only rollback provenance snapshot for Wave 4 Serbia recommendation translation batches (4C-1..4C-6). Keyed by batch_id so every batch is independently reversible while preserving pre-existing identical values, blank/null forms, and subsequent editorial edits.';

DO $wave4_4c1_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-1';

  v_zh_missing_core CONSTANT JSONB := $zh_core_payload$
${zhCoreJson}
$zh_core_payload$::jsonb;

  v_zh_missing_loc CONSTANT JSONB := $zh_loc_payload$
${zhLocJson}
$zh_loc_payload$::jsonb;

  v_sr_placeholders CONSTANT JSONB := $sr_ph_payload$
${srPhJson}
$sr_ph_payload$::jsonb;

  v_zh_placeholders CONSTANT JSONB := $zh_ph_payload$
${zhPhJson}
$zh_ph_payload$::jsonb;

  v_zh_title_refinements CONSTANT JSONB := $zh_title_payload$
${zhTitleRefineJson}
$zh_title_payload$::jsonb;

  v_sr_mirror_ids CONSTANT TEXT[] := ${sqlTextArray(srMirrorIds)};
  v_all_target_ids CONSTANT TEXT[] := ${sqlTextArray(allDistinctIds)};

  v_null_country_ids TEXT[];
  v_missing_target_ids TEXT[];

  v_rec RECORD;
  v_orig_tr JSONB;
  v_new_tr JSONB;
  v_row_tr_was_null BOOLEAN;

  v_orig_lang_obj JSONB;
  v_lang_obj JSONB;
  v_locale_existed_before BOOLEAN;

  v_field TEXT;
  v_new_val TEXT;
  v_en_src TEXT;
  v_existing_type TEXT;
  v_existing_text TEXT;
  v_field_existed_before BOOLEAN;
  v_should_populate BOOLEAN;
  v_prev_val JSONB;

  v_new_sr_short TEXT;
  v_new_sr_long TEXT;
  v_new_sr_loc TEXT;
  v_col_changed BOOLEAN;

  v_expected_title TEXT;
  v_refined_title TEXT;
  v_mirror_val TEXT;

  v_rows_updated INTEGER := 0;
  v_jsonb_writes INTEGER := 0;
  v_column_writes INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121506);

  -- ---------------------------------------------------------------------------
  -- 1. Transactional Precondition Verification (Strict RS Isolation, Fail-Closed)
  -- ---------------------------------------------------------------------------
  SELECT ARRAY_AGG(r.source_id ORDER BY r.source_id)
  INTO v_null_country_ids
  FROM public.recommendations r
  WHERE r.source_id = ANY(v_all_target_ids)
    AND (r.country_code IS NULL OR BTRIM(r.country_code) = '');

  IF COALESCE(array_length(v_null_country_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 4 BATCH 4C-1 ABORTED: Target recommendations have NULL or blank country_code (explicit RS required): %',
      v_null_country_ids;
  END IF;

  SELECT ARRAY_AGG(tid ORDER BY tid)
  INTO v_missing_target_ids
  FROM unnest(v_all_target_ids) AS tid
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = 'RS'
      AND r.is_published = TRUE
      AND r.source_id = tid
  );

  IF COALESCE(array_length(v_missing_target_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION
      'WAVE 4 BATCH 4C-1 ABORTED: Missing explicit RS published recommendations: %',
      v_missing_target_ids;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. Process all ${allDistinctIds.length} distinct Batch 4C-1 target records under row locks
  -- ---------------------------------------------------------------------------
  FOR v_rec IN
    SELECT
      r.id,
      r.source_id,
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
      AND r.source_id = ANY(v_all_target_ids)
    ORDER BY r.source_id
    FOR UPDATE
  LOOP
    v_row_tr_was_null := (v_rec.translations IS NULL);
    IF NOT v_row_tr_was_null AND jsonb_typeof(v_rec.translations) <> 'object' THEN
      RAISE EXCEPTION
        'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on public.recommendations.translations (source_id=%, type=%). Expected JSON object.',
        v_rec.source_id, jsonb_typeof(v_rec.translations);
    END IF;

    v_orig_tr := COALESCE(v_rec.translations, '{}'::jsonb);
    v_new_tr := v_orig_tr;

    v_new_sr_short := v_rec.short_description_sr;
    v_new_sr_long := v_rec.long_description_sr;
    v_new_sr_loc := v_rec.location_sr;
    v_col_changed := FALSE;

    -- -------------------------------------------------------------------------
    -- 2A. Missing ZH Core (22 rows × 4 fields) — blank/null/missing-only
    -- -------------------------------------------------------------------------
    IF v_zh_missing_core ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'zh');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'zh') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'zh');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'zh' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['title', 'shortDescription', 'longDescription', 'location']
      LOOP
        v_new_val := (v_zh_missing_core -> v_rec.source_id) ->> v_field;
        IF BTRIM(COALESCE(v_new_val, '')) = '' THEN
          CONTINUE;
        END IF;

        v_field_existed_before := (v_orig_lang_obj ? v_field);
        v_should_populate := FALSE;
        v_prev_val := NULL;

        IF NOT v_field_existed_before THEN
          v_should_populate := TRUE;
        ELSE
          v_existing_type := jsonb_typeof(v_orig_lang_obj -> v_field);
          IF v_existing_type = 'null' THEN
            v_should_populate := TRUE;
            v_prev_val := 'null'::jsonb;
          ELSIF v_existing_type = 'string' THEN
            IF BTRIM(v_orig_lang_obj ->> v_field) = '' THEN
              v_should_populate := TRUE;
              v_prev_val := v_orig_lang_obj -> v_field;
            END IF;
          ELSE
            RAISE EXCEPTION
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=zh, field=%, type=%). Refusing to overwrite non-string value.',
              v_rec.source_id, v_field, v_existing_type;
          END IF;
        END IF;

        IF v_should_populate THEN
          v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_new_val), TRUE);

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'zh', 'jsonb',
            v_field, 'missing_fill', v_row_tr_was_null, v_locale_existed_before,
            v_field_existed_before, v_prev_val, v_new_val
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_jsonb_writes := v_jsonb_writes + 1;
        END IF;
      END LOOP;

      IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['zh'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2B. Missing ZH Location-Only (10 rows: 155..164) — blank/null/missing-only
    -- -------------------------------------------------------------------------
    IF v_zh_missing_loc ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'zh');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'zh') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'zh');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'zh' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END;

      v_new_val := v_zh_missing_loc ->> v_rec.source_id;
      IF BTRIM(COALESCE(v_new_val, '')) <> '' THEN
        v_field_existed_before := (v_orig_lang_obj ? 'location');
        v_should_populate := FALSE;
        v_prev_val := NULL;

        IF NOT v_field_existed_before THEN
          v_should_populate := TRUE;
        ELSE
          v_existing_type := jsonb_typeof(v_orig_lang_obj -> 'location');
          IF v_existing_type = 'null' THEN
            v_should_populate := TRUE;
            v_prev_val := 'null'::jsonb;
          ELSIF v_existing_type = 'string' THEN
            IF BTRIM(v_orig_lang_obj ->> 'location') = '' THEN
              v_should_populate := TRUE;
              v_prev_val := v_orig_lang_obj -> 'location';
            END IF;
          ELSE
            RAISE EXCEPTION
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=zh, field=location, type=%). Refusing to overwrite non-string value.',
              v_rec.source_id, v_existing_type;
          END IF;
        END IF;

        IF v_should_populate THEN
          v_lang_obj := jsonb_set(v_lang_obj, ARRAY['location'], to_jsonb(v_new_val), TRUE);

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'zh', 'jsonb',
            'location', 'missing_fill', v_row_tr_was_null, v_locale_existed_before,
            v_field_existed_before, v_prev_val, v_new_val
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_jsonb_writes := v_jsonb_writes + 1;
        END IF;
      END IF;

      IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['zh'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2C. Confirmed SR English Placeholder Replacements (13 rows: 103..147)
    --     Requires exact audited original-value match against EN source before
    --     replacing populated JSONB or mirrored _sr columns.
    -- -------------------------------------------------------------------------
    IF v_sr_placeholders ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'sr');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'sr') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->sr (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'sr');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'sr' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'sr' THEN v_new_tr -> 'sr' ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['shortDescription', 'longDescription', 'location']
      LOOP
        IF NOT ((v_sr_placeholders -> v_rec.source_id) ? v_field) THEN
          CONTINUE;
        END IF;

        v_new_val := (v_sr_placeholders -> v_rec.source_id) ->> v_field;
        v_en_src := CASE v_field
          WHEN 'shortDescription' THEN NULLIF(BTRIM(COALESCE(v_rec.short_description_en, v_orig_tr -> 'en' ->> 'shortDescription', '')), '')
          WHEN 'longDescription'  THEN NULLIF(BTRIM(COALESCE(v_rec.long_description_en,  v_orig_tr -> 'en' ->> 'longDescription',  '')), '')
          WHEN 'location'         THEN NULLIF(BTRIM(COALESCE(v_rec.location_en,          v_orig_tr -> 'en' ->> 'location',         '')), '')
        END;

        IF v_en_src IS NULL OR BTRIM(COALESCE(v_new_val, '')) = '' THEN
          CONTINUE;
        END IF;

        -- 2C-i. JSONB translations->'sr'->>field (exact audited EN match required)
        IF v_orig_lang_obj ? v_field THEN
          v_existing_type := jsonb_typeof(v_orig_lang_obj -> v_field);
          IF v_existing_type NOT IN ('string', 'null') THEN
            RAISE EXCEPTION
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=sr, field=%, type=%).',
              v_rec.source_id, v_field, v_existing_type;
          END IF;

          IF v_existing_type = 'string'
             AND LOWER(BTRIM(v_orig_lang_obj ->> v_field)) = LOWER(v_en_src) THEN
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_new_val), TRUE);

            INSERT INTO public.translation_backfill_wave4_backup_20261215 (
              batch_id, target_table, target_row_id, country_code, locale, target_storage,
              field_path, operation_kind, row_translations_was_null, locale_existed_before,
              field_existed_before, previous_value, promoted_value
            ) VALUES (
              v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'jsonb',
              v_field, 'placeholder_replace', v_row_tr_was_null, v_locale_existed_before,
              TRUE, v_orig_lang_obj -> v_field, v_new_val
            )
            ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

            v_jsonb_writes := v_jsonb_writes + 1;
          END IF;
        END IF;

        -- 2C-ii. Mirrored top-level _sr column (exact audited EN match required)
        v_existing_text := CASE v_field
          WHEN 'shortDescription' THEN v_rec.short_description_sr
          WHEN 'longDescription'  THEN v_rec.long_description_sr
          WHEN 'location'         THEN v_rec.location_sr
        END;

        IF v_existing_text IS NOT NULL
           AND LOWER(BTRIM(v_existing_text)) = LOWER(v_en_src) THEN
          IF v_field = 'shortDescription' THEN
            v_new_sr_short := v_new_val;
          ELSIF v_field = 'longDescription' THEN
            v_new_sr_long := v_new_val;
          ELSIF v_field = 'location' THEN
            v_new_sr_loc := v_new_val;
          END IF;
          v_col_changed := TRUE;

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'column',
            CASE v_field
              WHEN 'shortDescription' THEN 'short_description_sr'
              WHEN 'longDescription'  THEN 'long_description_sr'
              WHEN 'location'         THEN 'location_sr'
            END,
            'placeholder_replace', FALSE, TRUE,
            TRUE, to_jsonb(v_existing_text), v_new_val
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_column_writes := v_column_writes + 1;
        END IF;
      END LOOP;

      IF v_lang_obj IS DISTINCT FROM v_orig_lang_obj THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['sr'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2D. Confirmed ZH English Placeholder Replacements (13 rows: 103..147)
    --     Requires exact audited original-value match against EN source.
    -- -------------------------------------------------------------------------
    IF v_zh_placeholders ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'zh');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'zh') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'zh');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'zh' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['shortDescription', 'longDescription', 'location']
      LOOP
        IF NOT ((v_zh_placeholders -> v_rec.source_id) ? v_field) THEN
          CONTINUE;
        END IF;

        v_new_val := (v_zh_placeholders -> v_rec.source_id) ->> v_field;
        v_en_src := CASE v_field
          WHEN 'shortDescription' THEN NULLIF(BTRIM(COALESCE(v_rec.short_description_en, v_orig_tr -> 'en' ->> 'shortDescription', '')), '')
          WHEN 'longDescription'  THEN NULLIF(BTRIM(COALESCE(v_rec.long_description_en,  v_orig_tr -> 'en' ->> 'longDescription',  '')), '')
          WHEN 'location'         THEN NULLIF(BTRIM(COALESCE(v_rec.location_en,          v_orig_tr -> 'en' ->> 'location',         '')), '')
        END;

        IF v_en_src IS NULL OR BTRIM(COALESCE(v_new_val, '')) = '' THEN
          CONTINUE;
        END IF;

        IF v_orig_lang_obj ? v_field THEN
          v_existing_type := jsonb_typeof(v_orig_lang_obj -> v_field);
          IF v_existing_type NOT IN ('string', 'null') THEN
            RAISE EXCEPTION
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=zh, field=%, type=%).',
              v_rec.source_id, v_field, v_existing_type;
          END IF;

          IF v_existing_type = 'string'
             AND LOWER(BTRIM(v_orig_lang_obj ->> v_field)) = LOWER(v_en_src) THEN
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_new_val), TRUE);

            INSERT INTO public.translation_backfill_wave4_backup_20261215 (
              batch_id, target_table, target_row_id, country_code, locale, target_storage,
              field_path, operation_kind, row_translations_was_null, locale_existed_before,
              field_existed_before, previous_value, promoted_value
            ) VALUES (
              v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'zh', 'jsonb',
              v_field, 'placeholder_replace', v_row_tr_was_null, v_locale_existed_before,
              TRUE, v_orig_lang_obj -> v_field, v_new_val
            )
            ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

            v_jsonb_writes := v_jsonb_writes + 1;
          END IF;
        END IF;
      END LOOP;

      IF v_lang_obj IS DISTINCT FROM (CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END) THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['zh'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2E. Explicitly Authorized ZH Title Refinements (126 & 132 ONLY)
    --     Requires exact audited original ZH title match before updating.
    -- -------------------------------------------------------------------------
    IF v_zh_title_refinements ? v_rec.source_id THEN
      v_locale_existed_before := (v_orig_tr ? 'zh');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'zh') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'zh');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'zh' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'zh' THEN v_new_tr -> 'zh' ELSE '{}'::jsonb END;

      v_expected_title := (v_zh_title_refinements -> v_rec.source_id) ->> 'expectedOriginalTitle';
      v_refined_title := (v_zh_title_refinements -> v_rec.source_id) ->> 'newTitle';

      IF (v_orig_lang_obj ? 'title') THEN
        v_existing_type := jsonb_typeof(v_orig_lang_obj -> 'title');
        IF v_existing_type NOT IN ('string', 'null') THEN
          RAISE EXCEPTION
            'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=zh, field=title, type=%).',
            v_rec.source_id, v_existing_type;
        END IF;

        IF v_existing_type = 'string'
           AND BTRIM(v_orig_lang_obj ->> 'title') = v_expected_title THEN
          v_lang_obj := jsonb_set(v_lang_obj, ARRAY['title'], to_jsonb(v_refined_title), TRUE);
          v_new_tr := jsonb_set(v_new_tr, ARRAY['zh'], v_lang_obj, TRUE);

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'zh', 'jsonb',
            'title', 'title_refine', v_row_tr_was_null, v_locale_existed_before,
            TRUE, v_orig_lang_obj -> 'title', v_refined_title
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_jsonb_writes := v_jsonb_writes + 1;
        END IF;
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2F. G-09 SR JSONB Mirror Sync (from authoritative live _sr columns)
    --     Blank/null/missing-only; never alters top-level _sr source columns.
    -- -------------------------------------------------------------------------
    IF v_rec.source_id = ANY(v_sr_mirror_ids) THEN
      v_locale_existed_before := (v_orig_tr ? 'sr');
      IF v_locale_existed_before AND jsonb_typeof(v_orig_tr -> 'sr') <> 'object' THEN
        RAISE EXCEPTION
          'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->sr (source_id=%, type=%). Expected JSON object.',
          v_rec.source_id, jsonb_typeof(v_orig_tr -> 'sr');
      END IF;

      v_orig_lang_obj := CASE WHEN v_locale_existed_before THEN v_orig_tr -> 'sr' ELSE '{}'::jsonb END;
      v_lang_obj := CASE WHEN v_new_tr ? 'sr' THEN v_new_tr -> 'sr' ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['title', 'shortDescription', 'longDescription', 'location']
      LOOP
        v_mirror_val := CASE v_field
          WHEN 'title'            THEN v_rec.title_sr
          WHEN 'shortDescription' THEN v_rec.short_description_sr
          WHEN 'longDescription'  THEN v_rec.long_description_sr
          WHEN 'location'         THEN v_rec.location_sr
        END;

        IF BTRIM(COALESCE(v_mirror_val, '')) = '' THEN
          CONTINUE;
        END IF;

        v_field_existed_before := (v_orig_lang_obj ? v_field);
        v_should_populate := FALSE;
        v_prev_val := NULL;

        IF NOT v_field_existed_before THEN
          v_should_populate := TRUE;
        ELSE
          v_existing_type := jsonb_typeof(v_orig_lang_obj -> v_field);
          IF v_existing_type = 'null' THEN
            v_should_populate := TRUE;
            v_prev_val := 'null'::jsonb;
          ELSIF v_existing_type = 'string' THEN
            IF BTRIM(v_orig_lang_obj ->> v_field) = '' THEN
              v_should_populate := TRUE;
              v_prev_val := v_orig_lang_obj -> v_field;
            END IF;
          ELSE
            RAISE EXCEPTION
              'WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on recommendations (source_id=%, locale=sr, field=%, type=%).',
              v_rec.source_id, v_field, v_existing_type;
          END IF;
        END IF;

        IF v_should_populate THEN
          v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_field], to_jsonb(v_mirror_val), TRUE);

          INSERT INTO public.translation_backfill_wave4_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'jsonb',
            v_field, 'sr_mirror_sync', v_row_tr_was_null, v_locale_existed_before,
            v_field_existed_before, v_prev_val, v_mirror_val
          )
          ON CONFLICT (batch_id, target_table, target_row_id, locale, target_storage, field_path) DO NOTHING;

          v_jsonb_writes := v_jsonb_writes + 1;
        END IF;
      END LOOP;

      IF v_lang_obj IS DISTINCT FROM (CASE WHEN v_new_tr ? 'sr' THEN v_new_tr -> 'sr' ELSE '{}'::jsonb END) THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY['sr'], v_lang_obj, TRUE);
      END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2G. Single Atomic Row Update (ONLY when translations or mirrored _sr cols changed)
    -- -------------------------------------------------------------------------
    IF (v_new_tr IS DISTINCT FROM v_orig_tr) OR v_col_changed THEN
      UPDATE public.recommendations
      SET
        translations = v_new_tr,
        short_description_sr = v_new_sr_short,
        long_description_sr = v_new_sr_long,
        location_sr = v_new_sr_loc
      WHERE id = v_rec.id
        AND UPPER(BTRIM(country_code)) = 'RS'
        AND is_published = TRUE;

      v_rows_updated := v_rows_updated + 1;
    END IF;
  END LOOP;

  RAISE NOTICE
    'IDEMO Wave 4 Batch 4C-1 complete: rows_updated=%, jsonb_writes=%, column_writes=%, total_physical_writes=%',
    v_rows_updated, v_jsonb_writes, v_column_writes, (v_jsonb_writes + v_column_writes);
END;
$wave4_4c1_forward$;

COMMIT;
`;

  // ===========================================================================
  // 2. PROVENANCE-DRIVEN ROLLBACK SQL (INDEPENDENTLY REVERSIBLE FOR BATCH 4C-1)
  // ===========================================================================
  const rollbackSql = `-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 4, BATCH 4C-1: PROVENANCE-DRIVEN ROLLBACK
-- Rollback for: supabase/migrations/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr.sql
--
-- STATUS: PREPARED FOR CREATOR REVIEW — DO NOT EXECUTE AUTOMATICALLY.
--         Run ONLY upon explicit rollback authorisation.
--
-- Safety Guarantees:
--   1. Independently reverses ONLY batch_id = '4C-1' in public.translation_backfill_wave4_backup_20261215
--      (never touches other Wave 4 batches).
--   2. Restores BOTH JSONB fields (translations->locale->field) AND mirrored top-level
--      _sr columns (short_description_sr, long_description_sr, location_sr) to exact
--      pre-4C-1 values (missing key removed, JSON null / "" / "   " / original EN placeholder /
--      original ZH title restored verbatim).
--   3. Preserves pre-existing identical values (zero provenance rows) and any subsequent
--      human editorial edits (reverts ONLY when live value still equals promoted_value).
--   4. Removes newly created locale containers ONLY when empty AND locale_existed_before = FALSE.
--   5. Drops shared backup table ONLY when 0 provenance rows remain across ALL Wave 4 batches
--      AND preserved_editorial_edits = 0.
-- =============================================================================

BEGIN;

DO $wave4_4c1_rollback$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-1';
  v_backup_exists BOOLEAN := (to_regclass('public.translation_backfill_wave4_backup_20261215') IS NOT NULL);

  v_target RECORD;
  v_loc RECORD;
  v_prov RECORD;

  v_live_rec RECORD;
  v_new_tr JSONB;
  v_lang_obj JSONB;
  v_new_sr_short TEXT;
  v_new_sr_long TEXT;
  v_new_sr_loc TEXT;
  v_col_changed BOOLEAN;

  v_cur_col_val TEXT;
  v_prev_col_val TEXT;

  v_rows_reverted INTEGER := 0;
  v_jsonb_reverted INTEGER := 0;
  v_column_reverted INTEGER := 0;
  v_preserved_edits INTEGER := 0;
  v_remaining_all_batches INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121506);

  IF NOT v_backup_exists THEN
    RAISE NOTICE
      'IDEMO Wave 4 Batch 4C-1 rollback: private provenance table does not exist; 0 rows reverted.';
    RETURN;
  END IF;

  FOR v_target IN
    SELECT DISTINCT target_row_id
    FROM public.translation_backfill_wave4_backup_20261215
    WHERE batch_id = v_batch_id
      AND target_table = 'recommendations'
    ORDER BY target_row_id
  LOOP
    SELECT
      r.id,
      r.source_id,
      r.translations,
      r.short_description_sr,
      r.long_description_sr,
      r.location_sr
    INTO v_live_rec
    FROM public.recommendations r
    WHERE r.source_id = v_target.target_row_id
      AND UPPER(BTRIM(r.country_code)) = 'RS'
      AND r.is_published = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      SELECT v_preserved_edits + COUNT(*)::INT
      INTO v_preserved_edits
      FROM public.translation_backfill_wave4_backup_20261215
      WHERE batch_id = v_batch_id
        AND target_table = 'recommendations'
        AND target_row_id = v_target.target_row_id;
      CONTINUE;
    END IF;

    v_new_tr := v_live_rec.translations;
    v_new_sr_short := v_live_rec.short_description_sr;
    v_new_sr_long := v_live_rec.long_description_sr;
    v_new_sr_loc := v_live_rec.location_sr;
    v_col_changed := FALSE;

    -- 1. Revert JSONB provenance entries
    IF v_new_tr IS NOT NULL AND jsonb_typeof(v_new_tr) = 'object' THEN
      FOR v_loc IN
        SELECT
          locale,
          BOOL_OR(locale_existed_before) AS locale_existed_before
        FROM public.translation_backfill_wave4_backup_20261215
        WHERE batch_id = v_batch_id
          AND target_table = 'recommendations'
          AND target_row_id = v_target.target_row_id
          AND target_storage = 'jsonb'
        GROUP BY locale
        ORDER BY locale
      LOOP
        IF NOT (v_new_tr ? v_loc.locale)
           OR jsonb_typeof(v_new_tr -> v_loc.locale) <> 'object' THEN
          SELECT v_preserved_edits + COUNT(*)::INT
          INTO v_preserved_edits
          FROM public.translation_backfill_wave4_backup_20261215
          WHERE batch_id = v_batch_id
            AND target_table = 'recommendations'
            AND target_row_id = v_target.target_row_id
            AND target_storage = 'jsonb'
            AND locale = v_loc.locale;
          CONTINUE;
        END IF;

        v_lang_obj := v_new_tr -> v_loc.locale;

        FOR v_prov IN
          SELECT *
          FROM public.translation_backfill_wave4_backup_20261215
          WHERE batch_id = v_batch_id
            AND target_table = 'recommendations'
            AND target_row_id = v_target.target_row_id
            AND target_storage = 'jsonb'
            AND locale = v_loc.locale
          ORDER BY field_path
        LOOP
          IF (v_lang_obj ? v_prov.field_path)
             AND jsonb_typeof(v_lang_obj -> v_prov.field_path) = 'string'
             AND (v_lang_obj ->> v_prov.field_path) = v_prov.promoted_value THEN
            IF v_prov.field_existed_before THEN
              v_lang_obj := jsonb_set(v_lang_obj, ARRAY[v_prov.field_path], v_prov.previous_value, TRUE);
            ELSE
              v_lang_obj := v_lang_obj - v_prov.field_path;
            END IF;

            DELETE FROM public.translation_backfill_wave4_backup_20261215
            WHERE batch_id = v_prov.batch_id
              AND target_table = v_prov.target_table
              AND target_row_id = v_prov.target_row_id
              AND locale = v_prov.locale
              AND target_storage = v_prov.target_storage
              AND field_path = v_prov.field_path;

            v_jsonb_reverted := v_jsonb_reverted + 1;
          ELSE
            v_preserved_edits := v_preserved_edits + 1;
          END IF;
        END LOOP;

        IF v_lang_obj = '{}'::jsonb AND NOT v_loc.locale_existed_before THEN
          v_new_tr := v_new_tr - v_loc.locale;
        ELSE
          v_new_tr := jsonb_set(v_new_tr, ARRAY[v_loc.locale], v_lang_obj, TRUE);
        END IF;
      END LOOP;
    ELSE
      SELECT v_preserved_edits + COUNT(*)::INT
      INTO v_preserved_edits
      FROM public.translation_backfill_wave4_backup_20261215
      WHERE batch_id = v_batch_id
        AND target_table = 'recommendations'
        AND target_row_id = v_target.target_row_id
        AND target_storage = 'jsonb';
    END IF;

    -- 2. Revert mirrored top-level _sr column provenance entries
    FOR v_prov IN
      SELECT *
      FROM public.translation_backfill_wave4_backup_20261215
      WHERE batch_id = v_batch_id
        AND target_table = 'recommendations'
        AND target_row_id = v_target.target_row_id
        AND target_storage = 'column'
      ORDER BY field_path
    LOOP
      v_cur_col_val := CASE v_prov.field_path
        WHEN 'short_description_sr' THEN v_live_rec.short_description_sr
        WHEN 'long_description_sr'  THEN v_live_rec.long_description_sr
        WHEN 'location_sr'          THEN v_live_rec.location_sr
        ELSE NULL
      END;

      IF v_cur_col_val IS NOT NULL AND v_cur_col_val = v_prov.promoted_value THEN
        v_prev_col_val := CASE
          WHEN v_prov.field_existed_before AND jsonb_typeof(v_prov.previous_value) = 'string'
            THEN v_prov.previous_value #>> '{}'
          ELSE NULL
        END;

        IF v_prov.field_path = 'short_description_sr' THEN
          v_new_sr_short := v_prev_col_val;
        ELSIF v_prov.field_path = 'long_description_sr' THEN
          v_new_sr_long := v_prev_col_val;
        ELSIF v_prov.field_path = 'location_sr' THEN
          v_new_sr_loc := v_prev_col_val;
        END IF;
        v_col_changed := TRUE;

        DELETE FROM public.translation_backfill_wave4_backup_20261215
        WHERE batch_id = v_prov.batch_id
          AND target_table = v_prov.target_table
          AND target_row_id = v_prov.target_row_id
          AND locale = v_prov.locale
          AND target_storage = v_prov.target_storage
          AND field_path = v_prov.field_path;

        v_column_reverted := v_column_reverted + 1;
      ELSE
        v_preserved_edits := v_preserved_edits + 1;
      END IF;
    END LOOP;

    IF (v_new_tr IS DISTINCT FROM v_live_rec.translations) OR v_col_changed THEN
      UPDATE public.recommendations
      SET
        translations = v_new_tr,
        short_description_sr = v_new_sr_short,
        long_description_sr = v_new_sr_long,
        location_sr = v_new_sr_loc
      WHERE id = v_live_rec.id
        AND UPPER(BTRIM(country_code)) = 'RS'
        AND is_published = TRUE;

      v_rows_reverted := v_rows_reverted + 1;
    END IF;
  END LOOP;

  SELECT COUNT(*)::INT
  INTO v_remaining_all_batches
  FROM public.translation_backfill_wave4_backup_20261215;

  IF v_remaining_all_batches = 0 AND v_preserved_edits = 0 THEN
    DROP TABLE public.translation_backfill_wave4_backup_20261215;
  END IF;

  RAISE NOTICE
    'IDEMO Wave 4 Batch 4C-1 rollback complete: rows_reverted=%, jsonb_reverted=%, column_reverted=%, preserved_editorial_edits=%, remaining_backup_rows_all_batches=%',
    v_rows_reverted, v_jsonb_reverted, v_column_reverted, v_preserved_edits, v_remaining_all_batches;
END;
$wave4_4c1_rollback$;

COMMIT;
`;

  // ===========================================================================
  // 3. COMPACT READ-ONLY PRE-MIGRATION VERIFICATION SQL
  // ===========================================================================
  const precheckSql = `-- =============================================================================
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
  WHERE source_id = ANY(${sqlTextArray(zhCoreIds)})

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
  WHERE source_id = ANY(${sqlTextArray(zhLocIds)})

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
      + COUNT(*) FILTER (WHERE source_id = ANY(${sqlTextArray(srLocPhIds)}) AND LOWER(BTRIM(COALESCE(translations->'sr'->>'location',''))) = LOWER(BTRIM(COALESCE(location_en,''))))
      + COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(short_description_sr,''))) = LOWER(BTRIM(COALESCE(short_description_en,''))))
      + COUNT(*) FILTER (WHERE LOWER(BTRIM(COALESCE(long_description_sr,''))) = LOWER(BTRIM(COALESCE(long_description_en,''))))
      + COUNT(*) FILTER (WHERE source_id = ANY(${sqlTextArray(srLocPhIds)}) AND LOWER(BTRIM(COALESCE(location_sr,''))) = LOWER(BTRIM(COALESCE(location_en,''))))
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
  WHERE source_id = ANY(${sqlTextArray(phIds)})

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
  WHERE source_id = ANY(${sqlTextArray(phIds)})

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
`;

  // ===========================================================================
  // 4. COMPACT READ-ONLY POST-MIGRATION VERIFICATION SQL
  // ===========================================================================
  const verifySql = `-- =============================================================================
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
`;

  const repoRoot = process.cwd();
  const outputs: Array<[string, string]> = [
    ['supabase/migrations/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr.sql', forwardSql],
    ['supabase/migrations/rollbacks/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr_rollback.sql', rollbackSql],
    ['supabase/tests/20261215060000_translation_backfill_wave4_batch_4c1_precheck.sql', precheckSql],
    ['supabase/tests/20261215060000_translation_backfill_wave4_batch_4c1_verify.sql', verifySql],
  ];

  for (const [relPath, content] of outputs) {
    const absPath = path.join(repoRoot, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, 'utf8');
    console.log(`[GENERATED] ${relPath} (${Buffer.byteLength(content, 'utf8')} bytes)`);
  }
}

const batchArg = process.argv[2] || '4C-1';
if (batchArg === '4C-1') {
  generateBatch4C1Artifacts();
} else {
  console.error(`Unsupported batch argument: ${batchArg}`);
  process.exit(1);
}
