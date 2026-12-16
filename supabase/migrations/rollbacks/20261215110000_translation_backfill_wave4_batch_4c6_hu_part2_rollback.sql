-- =============================================================================
-- IDEMO — WAVE 4 BATCH 4C-6 (HU) ROLLBACK
-- Independently reverses batch_id = '4C-6' while preserving other batches
-- and any subsequent editorial edits.
-- =============================================================================

BEGIN;

DO $wave4_4c_6_rollback$
DECLARE
  v_batch_id CONSTANT TEXT := '4C-6';
  v_locale CONSTANT TEXT := 'hu';
  v_target RECORD;
  v_live RECORD;
  v_prov RECORD;
  v_new_tr JSONB;
  v_lang JSONB;
  v_locale_existed BOOLEAN;
  v_restored INTEGER := 0;
  v_preserved INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121511);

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
$wave4_4c_6_rollback$;

COMMIT;
