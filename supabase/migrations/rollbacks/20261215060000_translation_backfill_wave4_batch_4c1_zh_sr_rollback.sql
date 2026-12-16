-- =============================================================================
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
