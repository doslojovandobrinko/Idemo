-- =============================================================================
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

CREATE TABLE IF NOT EXISTS public.translation_backfill_wave3_sync_backup_20261215 (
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
GRANT ALL ON TABLE public.translation_backfill_wave3_sync_backup_20261215 TO service_role;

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
