/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * IDEMO — Unified Programmatic SQL Generator for Wave 4 (4C-1B, 4C-2..4C-6) & Wave 3 (3-ME, 3-HR, 3-HU)
 *
 * Reuses the exact proven atomic, idempotent, fail-closed, provenance-backed
 * migration & edit-preserving rollback architecture from Waves 1, 2, and 4C-1.
 *
 * Usage:
 *   npx tsx scripts/generateTranslationBatches.ts 4C-1B
 *   npx tsx scripts/generateTranslationBatches.ts 4C-2
 *   npx tsx scripts/generateTranslationBatches.ts all
 */

import fs from 'node:fs';
import path from 'node:path';

export interface CoreTranslationFields {
  title: string;
  shortDescription: string;
  longDescription: string;
  location: string;
}

export interface FullTranslationFields extends Partial<CoreTranslationFields> {
  bestTimeToVisit?: string;
  insiderTip?: string;
}

export type Wave3CountryPayload = Record<
  string,
  Partial<Record<'de' | 'es' | 'hu' | 'ru' | 'zh', FullTranslationFields>>
>;

function sqlStringLiteral(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

function sqlTextArray(values: readonly string[]): string {
  return `ARRAY[${values.map(sqlStringLiteral).join(',')}]::TEXT[]`;
}

function writeOut(relPath: string, content: string): void {
  const fullPath = path.resolve(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
  console.log(`Generated ${relPath} (${content.length} bytes)`);
}

// =============================================================================
// SHARED DDL FRAGMENT: Wave 3 + 4C-1B Private Provenance Backup Table
// (Keeps public.translation_backfill_wave4_backup_20261215 CHECK constraints
// untouched for Batches 4C-1..4C-6 while giving 4C-1B & Wave 3 identical RLS
// and field-level edit-preserving rollback guarantees.)
// =============================================================================
const WAVE3_SYNC_BACKUP_TABLE_DDL = `CREATE TABLE IF NOT EXISTS public.translation_backfill_wave3_sync_backup_20261215 (
  batch_id TEXT NOT NULL CHECK (batch_id IN ('4C-1B', '3-ME', '3-HR', '3-HU')),
  target_table TEXT NOT NULL CHECK (target_table = 'recommendations'),
  target_row_id TEXT NOT NULL CHECK (BTRIM(target_row_id) <> ''),
  country_code VARCHAR(2) NOT NULL CHECK (country_code IN ('RS', 'ME', 'HR', 'HU')),
  locale TEXT NOT NULL CHECK (locale IN ('sr', 'hu', 'de', 'es', 'ru', 'zh')),
  target_storage TEXT NOT NULL CHECK (target_storage IN ('jsonb', 'column')),
  field_path TEXT NOT NULL CHECK (BTRIM(field_path) <> ''),
  operation_kind TEXT NOT NULL CHECK (operation_kind IN ('missing_fill', 'sr_col_sync')),
  row_translations_was_null BOOLEAN NOT NULL DEFAULT FALSE,
  locale_existed_before BOOLEAN NOT NULL DEFAULT FALSE,
  field_existed_before BOOLEAN NOT NULL,
  previous_value JSONB,
  promoted_value TEXT NOT NULL CHECK (BTRIM(promoted_value) <> ''),
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (batch_id, target_table, target_row_id, locale, target_storage, field_path),
  CONSTRAINT chk_wave3_sync_backup_prev_consistency CHECK (
    (field_existed_before = FALSE AND previous_value IS NULL)
    OR (field_existed_before = TRUE AND previous_value IS NOT NULL)
  )
);

ALTER TABLE public.translation_backfill_wave3_sync_backup_20261215 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.translation_backfill_wave3_sync_backup_20261215 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.translation_backfill_wave3_sync_backup_20261215 TO service_role;`;

// =============================================================================
// 1. BATCH 4C-1B — SR LEGACY COLUMN MIRROR SYNC (ZERO NEW TRANSLATIONS)
//    Updates title_sr / short_description_sr / long_description_sr / location_sr
//    on published explicit-RS rows ONLY where the legacy _sr column is NULL/blank
//    or equals the English column AND differs from the authoritative Serbian value
//    already present in translations->'sr'.
// =============================================================================
export function generateBatch4C1B(): void {
  const forwardSql = `-- =============================================================================
-- IDEMO — WAVE 4 BATCH 4C-1B: SR LEGACY COLUMN MIRROR SYNC (RS PUBLISHED)
-- Migration: 20261215065000_translation_backfill_wave4_batch_4c1b_sr_col_sync.sql
--
-- Fixes visitor-facing rendering bug where recommendationsLoader.ts and
-- destinationPackageManager.ts prioritize top-level _sr columns over
-- translations->'sr'. Copies authoritative Serbian text from translations->'sr'
-- into title_sr, short_description_sr, long_description_sr, location_sr ONLY
-- where the legacy column is NULL/blank or equals the English column AND differs
-- from translations->'sr'.
--
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(2026121565).
--   - Explicit country isolation: UPPER(BTRIM(country_code)) = 'RS' AND is_published = TRUE.
--   - Never modifies translations JSONB, imagery, publication flags, or custom SR edits.
--   - Full edit-preserving rollback provenance in public.translation_backfill_wave3_sync_backup_20261215.
--   - Idempotent: re-running performs 0 UPDATEs.
-- =============================================================================

BEGIN;

${WAVE3_SYNC_BACKUP_TABLE_DDL}

DO $wave4_4c1b_forward$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-1B';
  v_rec RECORD;
  v_tr_sr JSONB;
  v_new_title TEXT;
  v_new_short TEXT;
  v_new_long TEXT;
  v_new_loc TEXT;
  v_sr_title TEXT;
  v_sr_short TEXT;
  v_sr_long TEXT;
  v_sr_loc TEXT;
  v_row_changed BOOLEAN;
  v_rows_updated INTEGER := 0;
  v_col_writes INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121565);

  FOR v_rec IN
    SELECT
      id, source_id,
      title_en, short_description_en, long_description_en, location_en,
      title_sr, short_description_sr, long_description_sr, location_sr,
      translations
    FROM public.recommendations
    WHERE UPPER(BTRIM(country_code)) = 'RS'
      AND is_published = TRUE
    ORDER BY source_id
    FOR UPDATE
  LOOP
    IF v_rec.translations IS NULL OR jsonb_typeof(v_rec.translations) <> 'object' THEN
      CONTINUE;
    END IF;
    IF NOT (v_rec.translations ? 'sr') OR jsonb_typeof(v_rec.translations -> 'sr') <> 'object' THEN
      CONTINUE;
    END IF;

    v_tr_sr := v_rec.translations -> 'sr';
    v_sr_title := NULLIF(BTRIM(COALESCE(v_tr_sr ->> 'title', '')), '');
    v_sr_short := NULLIF(BTRIM(COALESCE(v_tr_sr ->> 'shortDescription', '')), '');
    v_sr_long  := NULLIF(BTRIM(COALESCE(v_tr_sr ->> 'longDescription', '')), '');
    v_sr_loc   := NULLIF(BTRIM(COALESCE(v_tr_sr ->> 'location', '')), '');

    v_new_title := v_rec.title_sr;
    v_new_short := v_rec.short_description_sr;
    v_new_long  := v_rec.long_description_sr;
    v_new_loc   := v_rec.location_sr;
    v_row_changed := FALSE;

    -- title_sr
    IF v_sr_title IS NOT NULL
       AND BTRIM(COALESCE(v_rec.title_sr, '')) <> v_sr_title
       AND (BTRIM(COALESCE(v_rec.title_sr, '')) = '' OR LOWER(BTRIM(v_rec.title_sr)) = LOWER(BTRIM(COALESCE(v_rec.title_en, ''))))
    THEN
      INSERT INTO public.translation_backfill_wave3_sync_backup_20261215 (
        batch_id, target_table, target_row_id, country_code, locale, target_storage,
        field_path, operation_kind, row_translations_was_null, locale_existed_before,
        field_existed_before, previous_value, promoted_value
      ) VALUES (
        v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'column',
        'title_sr', 'sr_col_sync', FALSE, TRUE,
        TRUE, CASE WHEN v_rec.title_sr IS NULL THEN 'null'::jsonb ELSE to_jsonb(v_rec.title_sr) END, v_sr_title
      ) ON CONFLICT DO NOTHING;
      v_new_title := v_sr_title;
      v_row_changed := TRUE;
      v_col_writes := v_col_writes + 1;
    END IF;

    -- short_description_sr
    IF v_sr_short IS NOT NULL
       AND BTRIM(COALESCE(v_rec.short_description_sr, '')) <> v_sr_short
       AND (BTRIM(COALESCE(v_rec.short_description_sr, '')) = '' OR LOWER(BTRIM(v_rec.short_description_sr)) = LOWER(BTRIM(COALESCE(v_rec.short_description_en, ''))))
    THEN
      INSERT INTO public.translation_backfill_wave3_sync_backup_20261215 (
        batch_id, target_table, target_row_id, country_code, locale, target_storage,
        field_path, operation_kind, row_translations_was_null, locale_existed_before,
        field_existed_before, previous_value, promoted_value
      ) VALUES (
        v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'column',
        'short_description_sr', 'sr_col_sync', FALSE, TRUE,
        TRUE, CASE WHEN v_rec.short_description_sr IS NULL THEN 'null'::jsonb ELSE to_jsonb(v_rec.short_description_sr) END, v_sr_short
      ) ON CONFLICT DO NOTHING;
      v_new_short := v_sr_short;
      v_row_changed := TRUE;
      v_col_writes := v_col_writes + 1;
    END IF;

    -- long_description_sr
    IF v_sr_long IS NOT NULL
       AND BTRIM(COALESCE(v_rec.long_description_sr, '')) <> v_sr_long
       AND (BTRIM(COALESCE(v_rec.long_description_sr, '')) = '' OR LOWER(BTRIM(v_rec.long_description_sr)) = LOWER(BTRIM(COALESCE(v_rec.long_description_en, ''))))
    THEN
      INSERT INTO public.translation_backfill_wave3_sync_backup_20261215 (
        batch_id, target_table, target_row_id, country_code, locale, target_storage,
        field_path, operation_kind, row_translations_was_null, locale_existed_before,
        field_existed_before, previous_value, promoted_value
      ) VALUES (
        v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'column',
        'long_description_sr', 'sr_col_sync', FALSE, TRUE,
        TRUE, CASE WHEN v_rec.long_description_sr IS NULL THEN 'null'::jsonb ELSE to_jsonb(v_rec.long_description_sr) END, v_sr_long
      ) ON CONFLICT DO NOTHING;
      v_new_long := v_sr_long;
      v_row_changed := TRUE;
      v_col_writes := v_col_writes + 1;
    END IF;

    -- location_sr
    IF v_sr_loc IS NOT NULL
       AND BTRIM(COALESCE(v_rec.location_sr, '')) <> v_sr_loc
       AND (BTRIM(COALESCE(v_rec.location_sr, '')) = '' OR LOWER(BTRIM(v_rec.location_sr)) = LOWER(BTRIM(COALESCE(v_rec.location_en, ''))))
    THEN
      INSERT INTO public.translation_backfill_wave3_sync_backup_20261215 (
        batch_id, target_table, target_row_id, country_code, locale, target_storage,
        field_path, operation_kind, row_translations_was_null, locale_existed_before,
        field_existed_before, previous_value, promoted_value
      ) VALUES (
        v_batch_id, 'recommendations', v_rec.source_id, 'RS', 'sr', 'column',
        'location_sr', 'sr_col_sync', FALSE, TRUE,
        TRUE, CASE WHEN v_rec.location_sr IS NULL THEN 'null'::jsonb ELSE to_jsonb(v_rec.location_sr) END, v_sr_loc
      ) ON CONFLICT DO NOTHING;
      v_new_loc := v_sr_loc;
      v_row_changed := TRUE;
      v_col_writes := v_col_writes + 1;
    END IF;

    IF v_row_changed THEN
      UPDATE public.recommendations
      SET
        title_sr = v_new_title,
        short_description_sr = v_new_short,
        long_description_sr = v_new_long,
        location_sr = v_new_loc
      WHERE id = v_rec.id
        AND UPPER(BTRIM(country_code)) = 'RS'
        AND is_published = TRUE;
      v_rows_updated := v_rows_updated + 1;
    END IF;
  END LOOP;

  RAISE NOTICE 'IDEMO Wave 4 Batch 4C-1B (SR col sync) complete: rows_updated=%, column_writes=%', v_rows_updated, v_col_writes;
END;
$wave4_4c1b_forward$;

COMMIT;
`;

  const rollbackSql = `-- =============================================================================
-- IDEMO — WAVE 4 BATCH 4C-1B ROLLBACK: SR LEGACY COLUMN MIRROR SYNC
-- Provenance-based, edit-preserving rollback for batch_id = '4C-1B'.
-- =============================================================================

BEGIN;

DO $wave4_4c1b_rollback$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-1B';
  v_target RECORD;
  v_live RECORD;
  v_prov RECORD;
  v_cur TEXT;
  v_prev TEXT;
  v_title TEXT;
  v_short TEXT;
  v_long TEXT;
  v_loc TEXT;
  v_changed BOOLEAN;
  v_restored INTEGER := 0;
  v_preserved INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121565);

  IF to_regclass('public.translation_backfill_wave3_sync_backup_20261215') IS NULL THEN
    RAISE NOTICE 'Wave 4 Batch 4C-1B rollback: backup table not found — no-op.';
    RETURN;
  END IF;

  FOR v_target IN
    SELECT DISTINCT target_row_id
    FROM public.translation_backfill_wave3_sync_backup_20261215
    WHERE batch_id = v_batch_id AND target_storage = 'column'
    ORDER BY target_row_id
  LOOP
    SELECT id, title_sr, short_description_sr, long_description_sr, location_sr
    INTO v_live
    FROM public.recommendations
    WHERE UPPER(BTRIM(country_code)) = 'RS'
      AND source_id = v_target.target_row_id
    FOR UPDATE;

    IF NOT FOUND THEN CONTINUE; END IF;

    v_title := v_live.title_sr;
    v_short := v_live.short_description_sr;
    v_long  := v_live.long_description_sr;
    v_loc   := v_live.location_sr;
    v_changed := FALSE;

    FOR v_prov IN
      SELECT field_path, previous_value, promoted_value
      FROM public.translation_backfill_wave3_sync_backup_20261215
      WHERE batch_id = v_batch_id
        AND target_row_id = v_target.target_row_id
        AND target_storage = 'column'
    LOOP
      v_cur := CASE v_prov.field_path
        WHEN 'title_sr' THEN v_live.title_sr
        WHEN 'short_description_sr' THEN v_live.short_description_sr
        WHEN 'long_description_sr' THEN v_live.long_description_sr
        WHEN 'location_sr' THEN v_live.location_sr
      END;

      IF v_cur IS NOT DISTINCT FROM v_prov.promoted_value THEN
        v_prev := CASE WHEN v_prov.previous_value = 'null'::jsonb THEN NULL ELSE v_prov.previous_value #>> '{}' END;
        IF v_prov.field_path = 'title_sr' THEN v_title := v_prev;
        ELSIF v_prov.field_path = 'short_description_sr' THEN v_short := v_prev;
        ELSIF v_prov.field_path = 'long_description_sr' THEN v_long := v_prev;
        ELSIF v_prov.field_path = 'location_sr' THEN v_loc := v_prev;
        END IF;
        v_changed := TRUE;
        v_restored := v_restored + 1;
      ELSE
        v_preserved := v_preserved + 1;
      END IF;
    END LOOP;

    IF v_changed THEN
      UPDATE public.recommendations
      SET title_sr = v_title, short_description_sr = v_short, long_description_sr = v_long, location_sr = v_loc
      WHERE id = v_live.id AND UPPER(BTRIM(country_code)) = 'RS';
    END IF;
  END LOOP;

  DELETE FROM public.translation_backfill_wave3_sync_backup_20261215 WHERE batch_id = v_batch_id;
  RAISE NOTICE 'IDEMO Wave 4 Batch 4C-1B rollback complete: restored=%, preserved=%', v_restored, v_preserved;
END;
$wave4_4c1b_rollback$;

COMMIT;
`;

  writeOut('supabase/migrations/20261215065000_translation_backfill_wave4_batch_4c1b_sr_col_sync.sql', forwardSql);
  writeOut('supabase/migrations/rollbacks/20261215065000_translation_backfill_wave4_batch_4c1b_sr_col_sync_rollback.sql', rollbackSql);
}

// =============================================================================
// 2. GENERIC WAVE 4 RS SINGLE-LANGUAGE MISSING-ONLY GENERATOR (4C-2 .. 4C-6)
//    Reuses public.translation_backfill_wave4_backup_20261215 cleanly.
// =============================================================================
export interface Wave4BatchSpec {
  batchId: '4C-2' | '4C-3' | '4C-4' | '4C-5' | '4C-6';
  locale: 'de' | 'es' | 'ru' | 'hu';
  label: string;
  migrationFile: string;
  rollbackFile: string;
  lockKey: number;
  payload: Record<string, CoreTranslationFields>;
}

export function generateWave4SingleLangBatch(spec: Wave4BatchSpec): void {
  const ids = Object.keys(spec.payload).sort();
  const payloadJson = JSON.stringify(spec.payload, null, 2);
  const tag = spec.batchId.toLowerCase().replace('-', '_');

  const forwardSql = `-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 4, BATCH ${spec.batchId}: ${spec.label}
-- Migration: ${path.basename(spec.migrationFile)}
--
-- Scope: ${ids.length} published explicit-RS recommendations × 4 core fields (${ids.length * 4} fields), locale '${spec.locale}'.
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(${spec.lockKey}).
--   - Reuses shared private RLS-locked provenance table:
--       public.translation_backfill_wave4_backup_20261215 (batch_id = '${spec.batchId}').
--   - Blank/null/missing-only: NEVER overwrites existing non-empty translations.
--   - Strict explicit RS isolation & JSONB type safety (aborts on type anomaly).
--   - Zero mutations to imagery, publication flags, coordinates, or other locales.
-- =============================================================================

BEGIN;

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

DO $wave4_${tag}_forward$
DECLARE
  v_batch_id CONSTANT TEXT := ${sqlStringLiteral(spec.batchId)};
  v_locale CONSTANT TEXT := ${sqlStringLiteral(spec.locale)};
  v_payload CONSTANT JSONB := $payload_${tag}$
${payloadJson}
$payload_${tag}$::jsonb;
  v_target_ids CONSTANT TEXT[] := ${sqlTextArray(ids)};
  v_null_country_ids TEXT[];
  v_missing_ids TEXT[];
  v_rec RECORD;
  v_row_tr_was_null BOOLEAN;
  v_orig_tr JSONB;
  v_new_tr JSONB;
  v_locale_existed BOOLEAN;
  v_orig_lang JSONB;
  v_lang JSONB;
  v_field TEXT;
  v_new_val TEXT;
  v_field_existed BOOLEAN;
  v_existing_type TEXT;
  v_should_write BOOLEAN;
  v_prev_val JSONB;
  v_rows_updated INTEGER := 0;
  v_fields_written INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(${spec.lockKey});

  SELECT ARRAY_AGG(r.source_id ORDER BY r.source_id) INTO v_null_country_ids
  FROM public.recommendations r
  WHERE r.source_id = ANY(v_target_ids) AND (r.country_code IS NULL OR BTRIM(r.country_code) = '');
  IF COALESCE(array_length(v_null_country_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: NULL/blank country_code on: %', v_batch_id, v_null_country_ids;
  END IF;

  SELECT ARRAY_AGG(tid ORDER BY tid) INTO v_missing_ids
  FROM unnest(v_target_ids) AS tid
  WHERE NOT EXISTS (
    SELECT 1 FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = 'RS' AND r.is_published = TRUE AND r.source_id = tid
  );
  IF COALESCE(array_length(v_missing_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: Missing published RS rows: %', v_batch_id, v_missing_ids;
  END IF;

  FOR v_rec IN
    SELECT id, source_id, translations
    FROM public.recommendations
    WHERE UPPER(BTRIM(country_code)) = 'RS' AND is_published = TRUE AND source_id = ANY(v_target_ids)
    ORDER BY source_id
    FOR UPDATE
  LOOP
    v_row_tr_was_null := (v_rec.translations IS NULL);
    IF NOT v_row_tr_was_null AND jsonb_typeof(v_rec.translations) <> 'object' THEN
      RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: Non-object translations on %', v_batch_id, v_rec.source_id;
    END IF;

    v_orig_tr := COALESCE(v_rec.translations, '{}'::jsonb);
    v_new_tr := v_orig_tr;
    v_locale_existed := (v_orig_tr ? v_locale);
    IF v_locale_existed AND jsonb_typeof(v_orig_tr -> v_locale) <> 'object' THEN
      RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: Non-object translations->% on %', v_batch_id, v_locale, v_rec.source_id;
    END IF;

    v_orig_lang := CASE WHEN v_locale_existed THEN v_orig_tr -> v_locale ELSE '{}'::jsonb END;
    v_lang := v_orig_lang;

    FOREACH v_field IN ARRAY ARRAY['title', 'shortDescription', 'longDescription', 'location']
    LOOP
      v_new_val := (v_payload -> v_rec.source_id) ->> v_field;
      IF BTRIM(COALESCE(v_new_val, '')) = '' THEN CONTINUE; END IF;

      v_field_existed := (v_orig_lang ? v_field);
      v_should_write := FALSE;
      v_prev_val := NULL;

      IF NOT v_field_existed THEN
        v_should_write := TRUE;
      ELSE
        v_existing_type := jsonb_typeof(v_orig_lang -> v_field);
        IF v_existing_type = 'null' THEN
          v_should_write := TRUE;
          v_prev_val := 'null'::jsonb;
        ELSIF v_existing_type = 'string' THEN
          IF BTRIM(v_orig_lang ->> v_field) = '' THEN
            v_should_write := TRUE;
            v_prev_val := v_orig_lang -> v_field;
          END IF;
        ELSE
          RAISE EXCEPTION 'WAVE 4 BATCH % ABORTED: Non-string leaf on % (%->% = %)', v_batch_id, v_rec.source_id, v_locale, v_field, v_existing_type;
        END IF;
      END IF;

      IF v_should_write THEN
        v_lang := jsonb_set(v_lang, ARRAY[v_field], to_jsonb(v_new_val), TRUE);
        INSERT INTO public.translation_backfill_wave4_backup_20261215 (
          batch_id, target_table, target_row_id, country_code, locale, target_storage,
          field_path, operation_kind, row_translations_was_null, locale_existed_before,
          field_existed_before, previous_value, promoted_value
        ) VALUES (
          v_batch_id, 'recommendations', v_rec.source_id, 'RS', v_locale, 'jsonb',
          v_field, 'missing_fill', v_row_tr_was_null, v_locale_existed,
          v_field_existed, v_prev_val, v_new_val
        ) ON CONFLICT DO NOTHING;
        v_fields_written := v_fields_written + 1;
      END IF;
    END LOOP;

    IF v_lang IS DISTINCT FROM v_orig_lang THEN
      v_new_tr := jsonb_set(v_new_tr, ARRAY[v_locale], v_lang, TRUE);
      UPDATE public.recommendations
      SET translations = v_new_tr
      WHERE id = v_rec.id AND UPPER(BTRIM(country_code)) = 'RS' AND is_published = TRUE;
      v_rows_updated := v_rows_updated + 1;
    END IF;
  END LOOP;

  RAISE NOTICE 'IDEMO Wave 4 Batch % (%) complete: rows_updated=%, fields_written=%', v_batch_id, v_locale, v_rows_updated, v_fields_written;
END;
$wave4_${tag}_forward$;

COMMIT;
`;

  const rollbackSql = `-- =============================================================================
-- IDEMO — WAVE 4 BATCH ${spec.batchId} (${spec.locale.toUpperCase()}) ROLLBACK
-- Independently reverses batch_id = '${spec.batchId}' while preserving other batches
-- and any subsequent editorial edits.
-- =============================================================================

BEGIN;

DO $wave4_${tag}_rollback$
DECLARE
  v_batch_id CONSTANT TEXT := ${sqlStringLiteral(spec.batchId)};
  v_locale CONSTANT TEXT := ${sqlStringLiteral(spec.locale)};
  v_target RECORD;
  v_live RECORD;
  v_prov RECORD;
  v_new_tr JSONB;
  v_lang JSONB;
  v_locale_existed BOOLEAN;
  v_restored INTEGER := 0;
  v_preserved INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(${spec.lockKey});

  IF to_regclass('public.translation_backfill_wave4_backup_20261215') IS NULL THEN
    RAISE NOTICE 'Wave 4 Batch % rollback: backup table not found — no-op.', v_batch_id;
    RETURN;
  END IF;

  FOR v_target IN
    SELECT target_row_id, BOOL_OR(row_translations_was_null) AS row_was_null, BOOL_OR(locale_existed_before) AS loc_existed
    FROM public.translation_backfill_wave4_backup_20261215
    WHERE batch_id = v_batch_id AND target_storage = 'jsonb'
    GROUP BY target_row_id
    ORDER BY target_row_id
  LOOP
    SELECT id, translations INTO v_live
    FROM public.recommendations
    WHERE UPPER(BTRIM(country_code)) = 'RS' AND source_id = v_target.target_row_id
    FOR UPDATE;
    IF NOT FOUND OR v_live.translations IS NULL OR jsonb_typeof(v_live.translations) <> 'object' THEN CONTINUE; END IF;

    v_new_tr := v_live.translations;
    IF NOT (v_new_tr ? v_locale) OR jsonb_typeof(v_new_tr -> v_locale) <> 'object' THEN CONTINUE; END IF;

    v_lang := v_new_tr -> v_locale;
    v_locale_existed := v_target.loc_existed;

    FOR v_prov IN
      SELECT field_path, field_existed_before, previous_value, promoted_value
      FROM public.translation_backfill_wave4_backup_20261215
      WHERE batch_id = v_batch_id AND target_row_id = v_target.target_row_id AND target_storage = 'jsonb'
    LOOP
      IF (v_lang ? v_prov.field_path) AND jsonb_typeof(v_lang -> v_prov.field_path) = 'string'
         AND (v_lang ->> v_prov.field_path) = v_prov.promoted_value THEN
        IF v_prov.field_existed_before THEN
          v_lang := jsonb_set(v_lang, ARRAY[v_prov.field_path], v_prov.previous_value, TRUE);
        ELSE
          v_lang := v_lang - v_prov.field_path;
        END IF;
        v_restored := v_restored + 1;
      ELSE
        v_preserved := v_preserved + 1;
      END IF;
    END LOOP;

    IF v_lang = '{}'::jsonb AND NOT v_locale_existed THEN
      v_new_tr := v_new_tr - v_locale;
    ELSE
      v_new_tr := jsonb_set(v_new_tr, ARRAY[v_locale], v_lang, TRUE);
    END IF;

    IF v_new_tr = '{}'::jsonb AND v_target.row_was_null THEN
      UPDATE public.recommendations SET translations = NULL WHERE id = v_live.id AND UPPER(BTRIM(country_code)) = 'RS';
    ELSIF v_new_tr IS DISTINCT FROM v_live.translations THEN
      UPDATE public.recommendations SET translations = v_new_tr WHERE id = v_live.id AND UPPER(BTRIM(country_code)) = 'RS';
    END IF;
  END LOOP;

  DELETE FROM public.translation_backfill_wave4_backup_20261215 WHERE batch_id = v_batch_id;
  RAISE NOTICE 'IDEMO Wave 4 Batch % rollback complete: restored=%, preserved=%', v_batch_id, v_restored, v_preserved;
END;
$wave4_${tag}_rollback$;

COMMIT;
`;

  writeOut(spec.migrationFile, forwardSql);
  writeOut(spec.rollbackFile, rollbackSql);
}

// =============================================================================
// 3. GENERIC WAVE 3 MULTI-LANGUAGE MISSING-ONLY GENERATOR (3-ME, 3-HR, 3-HU)
//    Supports all 6 visitor-facing fields (title, shortDescription, longDescription,
//    location, bestTimeToVisit, insiderTip) while preserving any pre-existing values.
// =============================================================================
export interface Wave3BatchSpec {
  batchId: '3-ME' | '3-HR' | '3-HU';
  countryCode: 'ME' | 'HR' | 'HU';
  label: string;
  migrationFile: string;
  rollbackFile: string;
  lockKey: number;
  payload: Wave3CountryPayload;
}

export function generateWave3CountryBatch(spec: Wave3BatchSpec): void {
  const LOCALE_SET = new Set(['sr', 'hu', 'de', 'es', 'ru', 'zh']);
  const rawKeys = Object.keys(spec.payload);
  const isLocaleKeyed = rawKeys.length > 0 && rawKeys.every((k) => LOCALE_SET.has(k));

  const normalizedPayload: Record<string, Record<string, Record<string, string>>> = {};
  if (isLocaleKeyed) {
    for (const [locale, bySourceId] of Object.entries(spec.payload as Record<string, Record<string, Record<string, string>>>)) {
      if (!bySourceId) continue;
      for (const [sourceId, fields] of Object.entries(bySourceId)) {
        if (!fields) continue;
        if (!normalizedPayload[sourceId]) normalizedPayload[sourceId] = {};
        normalizedPayload[sourceId][locale] = fields;
      }
    }
  } else {
    Object.assign(normalizedPayload, spec.payload);
  }

  const ids = Object.keys(normalizedPayload).sort();
  if (ids.length === 0 || ids.some((id) => LOCALE_SET.has(id))) {
    throw new Error(`Invalid Wave 3 target IDs for ${spec.batchId}: ${JSON.stringify(ids.slice(0, 10))}`);
  }

  const payloadJson = JSON.stringify(normalizedPayload, null, 2);
  const tag = spec.batchId.toLowerCase().replace('-', '_');

  let fieldCount = 0;
  for (const row of Object.values(normalizedPayload)) {
    for (const langObj of Object.values(row)) {
      if (langObj) fieldCount += Object.keys(langObj).length;
    }
  }

  const forwardSql = `-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 3, BATCH ${spec.batchId}: ${spec.label}
-- Migration: ${path.basename(spec.migrationFile)}
--
-- Scope: ${ids.length} published explicit-${spec.countryCode} recommendations (${fieldCount} missing fields).
-- Safeguards:
--   - Atomic (BEGIN ... COMMIT), pg_advisory_xact_lock(${spec.lockKey}).
--   - Shared private RLS-locked provenance table:
--       public.translation_backfill_wave3_sync_backup_20261215 (batch_id = '${spec.batchId}').
--   - Blank/null/missing-only: preserves ALL existing translations (titles, locations, HU Wave 1, SR/EN).
--   - Strict explicit country isolation: UPPER(BTRIM(country_code)) = '${spec.countryCode}' AND is_published = TRUE.
--   - Zero mutations to imagery, publication flags, coordinates, or other countries.
-- =============================================================================

BEGIN;

${WAVE3_SYNC_BACKUP_TABLE_DDL}

DO $wave3_${tag}_forward$
DECLARE
  v_batch_id CONSTANT TEXT := ${sqlStringLiteral(spec.batchId)};
  v_cc CONSTANT TEXT := ${sqlStringLiteral(spec.countryCode)};
  v_payload CONSTANT JSONB := $payload_${tag}$
${payloadJson}
$payload_${tag}$::jsonb;
  v_target_ids CONSTANT TEXT[] := ${sqlTextArray(ids)};
  v_null_country_ids TEXT[];
  v_missing_ids TEXT[];
  v_rec RECORD;
  v_row_tr_was_null BOOLEAN;
  v_orig_tr JSONB;
  v_new_tr JSONB;
  v_row_payload JSONB;
  v_locale TEXT;
  v_locale_payload JSONB;
  v_locale_existed BOOLEAN;
  v_orig_lang JSONB;
  v_lang JSONB;
  v_field TEXT;
  v_new_val TEXT;
  v_field_existed BOOLEAN;
  v_existing_type TEXT;
  v_should_write BOOLEAN;
  v_prev_val JSONB;
  v_rows_updated INTEGER := 0;
  v_fields_written INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(${spec.lockKey});

  SELECT ARRAY_AGG(r.source_id ORDER BY r.source_id) INTO v_null_country_ids
  FROM public.recommendations r
  WHERE r.source_id = ANY(v_target_ids) AND (r.country_code IS NULL OR BTRIM(r.country_code) = '');
  IF COALESCE(array_length(v_null_country_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: NULL/blank country_code on: %', v_batch_id, v_null_country_ids;
  END IF;

  SELECT ARRAY_AGG(tid ORDER BY tid) INTO v_missing_ids
  FROM unnest(v_target_ids) AS tid
  WHERE NOT EXISTS (
    SELECT 1 FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = v_cc AND r.is_published = TRUE AND r.source_id = tid
  );
  IF COALESCE(array_length(v_missing_ids, 1), 0) > 0 THEN
    RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: Missing published % rows: %', v_batch_id, v_cc, v_missing_ids;
  END IF;

  FOR v_rec IN
    SELECT id, source_id, translations
    FROM public.recommendations
    WHERE UPPER(BTRIM(country_code)) = v_cc AND is_published = TRUE AND source_id = ANY(v_target_ids)
    ORDER BY source_id
    FOR UPDATE
  LOOP
    v_row_tr_was_null := (v_rec.translations IS NULL);
    IF NOT v_row_tr_was_null AND jsonb_typeof(v_rec.translations) <> 'object' THEN
      RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: Non-object translations on %', v_batch_id, v_rec.source_id;
    END IF;

    v_orig_tr := COALESCE(v_rec.translations, '{}'::jsonb);
    v_new_tr := v_orig_tr;
    v_row_payload := v_payload -> v_rec.source_id;

    FOR v_locale IN SELECT jsonb_object_keys(v_row_payload)
    LOOP
      v_locale_payload := v_row_payload -> v_locale;
      v_locale_existed := (v_orig_tr ? v_locale);
      IF v_locale_existed AND jsonb_typeof(v_orig_tr -> v_locale) <> 'object' THEN
        RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: Non-object translations->% on %', v_batch_id, v_locale, v_rec.source_id;
      END IF;

      v_orig_lang := CASE WHEN v_locale_existed THEN v_orig_tr -> v_locale ELSE '{}'::jsonb END;
      v_lang := CASE WHEN v_new_tr ? v_locale THEN v_new_tr -> v_locale ELSE '{}'::jsonb END;

      FOREACH v_field IN ARRAY ARRAY['title', 'shortDescription', 'longDescription', 'location', 'bestTimeToVisit', 'insiderTip']
      LOOP
        IF NOT (v_locale_payload ? v_field) THEN CONTINUE; END IF;
        v_new_val := v_locale_payload ->> v_field;
        IF BTRIM(COALESCE(v_new_val, '')) = '' THEN CONTINUE; END IF;

        v_field_existed := (v_orig_lang ? v_field);
        v_should_write := FALSE;
        v_prev_val := NULL;

        IF NOT v_field_existed THEN
          v_should_write := TRUE;
        ELSE
          v_existing_type := jsonb_typeof(v_orig_lang -> v_field);
          IF v_existing_type = 'null' THEN
            v_should_write := TRUE;
            v_prev_val := 'null'::jsonb;
          ELSIF v_existing_type = 'string' THEN
            IF BTRIM(v_orig_lang ->> v_field) = '' THEN
              v_should_write := TRUE;
              v_prev_val := v_orig_lang -> v_field;
            END IF;
          ELSE
            RAISE EXCEPTION 'WAVE 3 BATCH % ABORTED: Non-string leaf on % (%->% = %)', v_batch_id, v_rec.source_id, v_locale, v_field, v_existing_type;
          END IF;
        END IF;

        IF v_should_write THEN
          v_lang := jsonb_set(v_lang, ARRAY[v_field], to_jsonb(v_new_val), TRUE);
          INSERT INTO public.translation_backfill_wave3_sync_backup_20261215 (
            batch_id, target_table, target_row_id, country_code, locale, target_storage,
            field_path, operation_kind, row_translations_was_null, locale_existed_before,
            field_existed_before, previous_value, promoted_value
          ) VALUES (
            v_batch_id, 'recommendations', v_rec.source_id, v_cc, v_locale, 'jsonb',
            v_field, 'missing_fill', v_row_tr_was_null, v_locale_existed,
            v_field_existed, v_prev_val, v_new_val
          ) ON CONFLICT DO NOTHING;
          v_fields_written := v_fields_written + 1;
        END IF;
      END LOOP;

      IF v_lang IS DISTINCT FROM v_orig_lang THEN
        v_new_tr := jsonb_set(v_new_tr, ARRAY[v_locale], v_lang, TRUE);
      END IF;
    END LOOP;

    IF v_new_tr IS DISTINCT FROM v_orig_tr THEN
      UPDATE public.recommendations
      SET translations = v_new_tr
      WHERE id = v_rec.id AND UPPER(BTRIM(country_code)) = v_cc AND is_published = TRUE;
      v_rows_updated := v_rows_updated + 1;
    END IF;
  END LOOP;

  RAISE NOTICE 'IDEMO Wave 3 Batch % (%) complete: rows_updated=%, fields_written=%', v_batch_id, v_cc, v_rows_updated, v_fields_written;
END;
$wave3_${tag}_forward$;

COMMIT;
`;

  const rollbackSql = `-- =============================================================================
-- IDEMO — WAVE 3 BATCH ${spec.batchId} (${spec.countryCode}) ROLLBACK
-- Independently reverses batch_id = '${spec.batchId}' while preserving other batches
-- and any subsequent editorial edits.
-- =============================================================================

BEGIN;

DO $wave3_${tag}_rollback$
DECLARE
  v_batch_id CONSTANT TEXT := ${sqlStringLiteral(spec.batchId)};
  v_cc CONSTANT TEXT := ${sqlStringLiteral(spec.countryCode)};
  v_target RECORD;
  v_live RECORD;
  v_loc RECORD;
  v_prov RECORD;
  v_new_tr JSONB;
  v_lang JSONB;
  v_restored INTEGER := 0;
  v_preserved INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(${spec.lockKey});

  IF to_regclass('public.translation_backfill_wave3_sync_backup_20261215') IS NULL THEN
    RAISE NOTICE 'Wave 3 Batch % rollback: backup table not found — no-op.', v_batch_id;
    RETURN;
  END IF;

  FOR v_target IN
    SELECT target_row_id, BOOL_OR(row_translations_was_null) AS row_was_null
    FROM public.translation_backfill_wave3_sync_backup_20261215
    WHERE batch_id = v_batch_id AND target_storage = 'jsonb'
    GROUP BY target_row_id
    ORDER BY target_row_id
  LOOP
    SELECT id, translations INTO v_live
    FROM public.recommendations
    WHERE UPPER(BTRIM(country_code)) = v_cc AND source_id = v_target.target_row_id
    FOR UPDATE;
    IF NOT FOUND OR v_live.translations IS NULL OR jsonb_typeof(v_live.translations) <> 'object' THEN CONTINUE; END IF;

    v_new_tr := v_live.translations;

    FOR v_loc IN
      SELECT locale, BOOL_OR(locale_existed_before) AS loc_existed
      FROM public.translation_backfill_wave3_sync_backup_20261215
      WHERE batch_id = v_batch_id AND target_row_id = v_target.target_row_id AND target_storage = 'jsonb'
      GROUP BY locale
    LOOP
      IF NOT (v_new_tr ? v_loc.locale) OR jsonb_typeof(v_new_tr -> v_loc.locale) <> 'object' THEN CONTINUE; END IF;
      v_lang := v_new_tr -> v_loc.locale;

      FOR v_prov IN
        SELECT field_path, field_existed_before, previous_value, promoted_value
        FROM public.translation_backfill_wave3_sync_backup_20261215
        WHERE batch_id = v_batch_id AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale AND target_storage = 'jsonb'
      LOOP
        IF (v_lang ? v_prov.field_path) AND jsonb_typeof(v_lang -> v_prov.field_path) = 'string'
           AND (v_lang ->> v_prov.field_path) = v_prov.promoted_value THEN
          IF v_prov.field_existed_before THEN
            v_lang := jsonb_set(v_lang, ARRAY[v_prov.field_path], v_prov.previous_value, TRUE);
          ELSE
            v_lang := v_lang - v_prov.field_path;
          END IF;
          v_restored := v_restored + 1;
        ELSE
          v_preserved := v_preserved + 1;
        END IF;
      END LOOP;

      IF v_lang = '{}'::jsonb AND NOT v_loc.loc_existed THEN
        v_new_tr := v_new_tr - v_loc.locale;
      ELSE
        v_new_tr := jsonb_set(v_new_tr, ARRAY[v_loc.locale], v_lang, TRUE);
      END IF;
    END LOOP;

    IF v_new_tr = '{}'::jsonb AND v_target.row_was_null THEN
      UPDATE public.recommendations SET translations = NULL WHERE id = v_live.id AND UPPER(BTRIM(country_code)) = v_cc;
    ELSIF v_new_tr IS DISTINCT FROM v_live.translations THEN
      UPDATE public.recommendations SET translations = v_new_tr WHERE id = v_live.id AND UPPER(BTRIM(country_code)) = v_cc;
    END IF;
  END LOOP;

  DELETE FROM public.translation_backfill_wave3_sync_backup_20261215 WHERE batch_id = v_batch_id;
  RAISE NOTICE 'IDEMO Wave 3 Batch % rollback complete: restored=%, preserved=%', v_batch_id, v_restored, v_preserved;
END;
$wave3_${tag}_rollback$;

COMMIT;
`;

  writeOut(spec.migrationFile, forwardSql);
  writeOut(spec.rollbackFile, rollbackSql);
}

// =============================================================================
// 4. CONSOLIDATED READ-ONLY VERIFICATION SQL (ALL 4 COUNTRIES × ALL 7 LANGS)
// =============================================================================
export function generateConsolidatedVerifySql(): void {
  const verifySql = `-- =============================================================================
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
`;
  writeOut('supabase/tests/20261215140000_translation_backfill_all_waves_verify.sql', verifySql);
}

// =============================================================================
// CLI ENTRYPOINT (dynamically imports only requested batch data modules)
// =============================================================================
async function main(): Promise<void> {
  const arg = (process.argv[2] || 'all').toUpperCase();
  const run = (k: string) => arg === 'ALL' || arg === k;

  if (run('4C-1B')) generateBatch4C1B();

  if (run('4C-2')) {
    const { BATCH_4C2_DE } = await import('./wave4/batch4c2DeData');
    generateWave4SingleLangBatch({
      batchId: '4C-2',
      locale: 'de',
      label: 'GERMAN (DE) COMPLETION — 50 RS RECOMMENDATIONS',
      migrationFile: 'supabase/migrations/20261215070000_translation_backfill_wave4_batch_4c2_de.sql',
      rollbackFile: 'supabase/migrations/rollbacks/20261215070000_translation_backfill_wave4_batch_4c2_de_rollback.sql',
      lockKey: 2026121507,
      payload: BATCH_4C2_DE,
    });
  }

  if (run('4C-3')) {
    const { BATCH_4C3_ES } = await import('./wave4/batch4c3EsData');
    generateWave4SingleLangBatch({
      batchId: '4C-3',
      locale: 'es',
      label: 'SPANISH (ES) COMPLETION — 50 RS RECOMMENDATIONS',
      migrationFile: 'supabase/migrations/20261215080000_translation_backfill_wave4_batch_4c3_es.sql',
      rollbackFile: 'supabase/migrations/rollbacks/20261215080000_translation_backfill_wave4_batch_4c3_es_rollback.sql',
      lockKey: 2026121508,
      payload: BATCH_4C3_ES,
    });
  }

  if (run('4C-4')) {
    const { BATCH_4C4_RU } = await import('./wave4/batch4c4RuData');
    generateWave4SingleLangBatch({
      batchId: '4C-4',
      locale: 'ru',
      label: 'RUSSIAN (RU) COMPLETION — 50 RS RECOMMENDATIONS',
      migrationFile: 'supabase/migrations/20261215090000_translation_backfill_wave4_batch_4c4_ru.sql',
      rollbackFile: 'supabase/migrations/rollbacks/20261215090000_translation_backfill_wave4_batch_4c4_ru_rollback.sql',
      lockKey: 2026121509,
      payload: BATCH_4C4_RU,
    });
  }

  if (run('4C-5')) {
    const { BATCH_4C5_HU_PART1 } = await import('./wave4/batch4c5HuPart1Data');
    generateWave4SingleLangBatch({
      batchId: '4C-5',
      locale: 'hu',
      label: 'HUNGARIAN (HU) PART 1 — 88 RS RECOMMENDATIONS',
      migrationFile: 'supabase/migrations/20261215100000_translation_backfill_wave4_batch_4c5_hu_part1.sql',
      rollbackFile: 'supabase/migrations/rollbacks/20261215100000_translation_backfill_wave4_batch_4c5_hu_part1_rollback.sql',
      lockKey: 2026121510,
      payload: BATCH_4C5_HU_PART1,
    });
  }

  if (run('4C-6')) {
    const { BATCH_4C6_HU_PART2 } = await import('./wave4/batch4c6HuPart2Data');
    generateWave4SingleLangBatch({
      batchId: '4C-6',
      locale: 'hu',
      label: 'HUNGARIAN (HU) PART 2 — 88 RS RECOMMENDATIONS',
      migrationFile: 'supabase/migrations/20261215110000_translation_backfill_wave4_batch_4c6_hu_part2.sql',
      rollbackFile: 'supabase/migrations/rollbacks/20261215110000_translation_backfill_wave4_batch_4c6_hu_part2_rollback.sql',
      lockKey: 2026121511,
      payload: BATCH_4C6_HU_PART2,
    });
  }

  if (run('3-ME')) {
    const { BATCH_3_ME } = await import('./wave3/batch3MeData');
    generateWave3CountryBatch({
      batchId: '3-ME',
      countryCode: 'ME',
      label: 'MONTENEGRO (ME) — 30 RECOMMENDATIONS (DE, ES, HU, RU, ZH)',
      migrationFile: 'supabase/migrations/20261215120000_translation_backfill_wave3_montenegro.sql',
      rollbackFile: 'supabase/migrations/rollbacks/20261215120000_translation_backfill_wave3_montenegro_rollback.sql',
      lockKey: 2026121512,
      payload: BATCH_3_ME,
    });
  }

  if (run('3-HR')) {
    const { BATCH_3_HR } = await import('./wave3/batch3HrData');
    generateWave3CountryBatch({
      batchId: '3-HR',
      countryCode: 'HR',
      label: 'CROATIA (HR) — 30 RECOMMENDATIONS (HU + DE/ES/RU/ZH MISSING FIELDS)',
      migrationFile: 'supabase/migrations/20261215130000_translation_backfill_wave3_croatia.sql',
      rollbackFile: 'supabase/migrations/rollbacks/20261215130000_translation_backfill_wave3_croatia_rollback.sql',
      lockKey: 2026121513,
      payload: BATCH_3_HR,
    });
  }

  if (run('3-HU')) {
    const { BATCH_3_HU } = await import('./wave3/batch3HuData');
    generateWave3CountryBatch({
      batchId: '3-HU',
      countryCode: 'HU',
      label: 'HUNGARY (HU) — 30 RECOMMENDATIONS (DE/ES/RU/ZH MISSING FIELDS)',
      migrationFile: 'supabase/migrations/20261215140000_translation_backfill_wave3_hungary.sql',
      rollbackFile: 'supabase/migrations/rollbacks/20261215140000_translation_backfill_wave3_hungary_rollback.sql',
      lockKey: 2026121514,
      payload: BATCH_3_HU,
    });
  }

  if (run('VERIFY') || arg === 'ALL') {
    generateConsolidatedVerifySql();
  }
}

const isCli =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('generateTranslationBatches');

if (isCli) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
