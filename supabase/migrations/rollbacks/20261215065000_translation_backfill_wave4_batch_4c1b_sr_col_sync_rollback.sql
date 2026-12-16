-- =============================================================================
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
