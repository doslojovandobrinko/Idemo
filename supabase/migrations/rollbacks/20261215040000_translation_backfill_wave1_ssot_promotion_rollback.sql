-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 1: PROVENANCE-DRIVEN NON-DESTRUCTIVE ROLLBACK
-- Rollback for: supabase/migrations/20261215040000_translation_backfill_wave1_ssot_promotion.sql
--
-- STATUS: PREPARED FOR CREATOR APPROVAL — DO NOT EXECUTE AUTOMATICALLY.
--         Run ONLY upon explicit rollback authorisation.
--
-- Safety Guarantees (Provenance-Backed, Preserves Pre-Existing & Subsequent Edits):
--   1. Atomic transaction (BEGIN ... COMMIT) serialized with pg_advisory_xact_lock.
--   2. Provenance-Only Reversion via public.translation_backfill_wave1_backup_20261215:
--        - Reverts ONLY fields actually modified by Wave 1 (recorded in the private
--          service_role-only backup table).
--        - Pre-existing identical translations have ZERO provenance rows and are
--          100% PRESERVED UNTOUCHED.
--   3. Exact Pre-Wave-1 Form Restoration:
--        - Originally missing key (field_existed_before = FALSE) -> key removed.
--        - Originally JSON null (previous_value = 'null'::jsonb) -> restored to JSON null.
--        - Originally empty/whitespace string ("", "   ") -> restored to exact string.
--        - Originally absent locale / journeyRationale container -> removed ONLY if
--          empty AND container did not exist before Wave 1 (pre-existing {} preserved).
--   4. Subsequent Human Edit Protection:
--        - A provenance-tracked field is reverted ONLY if its current live value is
--          still a JSON string identical to promoted_value.
--        - Any field modified, replaced, or cleared by an editor after Wave 1 is
--          100% PRESERVED UNTOUCHED and counted in preserved_editorial_edits.
--   5. Strict Country Isolation & Draft Protection:
--        - Requires explicit UPPER(BTRIM(country_code)) = backup.country_code.
--        - Restricts editorial_collections updates to UPPER(BTRIM(country_code)) = 'RS'
--          AND is_published = FALSE.
--   6. Clean Backup Lifecycle & Idempotency:
--        - Deletes each reverted provenance row; drops the private backup table ONLY
--          when zero provenance rows remain and preserved_editorial_edits = 0.
--        - Re-running after clean or partial rollback is a safe 0-diff no-op.
-- =============================================================================

BEGIN;

DO $wave1_rollback$
DECLARE
  v_backup_exists BOOLEAN := (to_regclass('public.translation_backfill_wave1_backup_20261215') IS NOT NULL);

  v_target RECORD;
  v_loc RECORD;
  v_prov RECORD;

  v_live_tr JSONB;
  v_new_tr JSONB;
  v_lang_obj JSONB;
  v_jr_obj JSONB;
  v_stop_id TEXT;

  v_locale_existed_before BOOLEAN;
  v_jr_existed_before BOOLEAN;
  v_jr_touched BOOLEAN;
  v_row_tr_was_null BOOLEAN;

  v_hu_rows_reverted INTEGER := 0;
  v_rs_rows_reverted INTEGER := 0;
  v_ec_rows_reverted INTEGER := 0;
  v_fields_reverted INTEGER := 0;
  v_preserved_edits INTEGER := 0;
  v_remaining_backup_rows INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121504);

  IF NOT v_backup_exists THEN
    RAISE NOTICE
      'IDEMO Wave 1 rollback: private provenance table public.translation_backfill_wave1_backup_20261215 does not exist; 0 rows reverted.';
    RETURN;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 1. RECOMMENDATIONS (HU & RS) — Provenance-driven per-row, per-field rollback
  -- ---------------------------------------------------------------------------
  FOR v_target IN
    SELECT
      target_row_id,
      country_code,
      BOOL_OR(row_translations_was_null) AS row_translations_was_null
    FROM public.translation_backfill_wave1_backup_20261215
    WHERE target_table = 'recommendations'
    GROUP BY target_row_id, country_code
    ORDER BY country_code, target_row_id
  LOOP
    SELECT r.translations
    INTO v_live_tr
    FROM public.recommendations r
    WHERE r.id::text = v_target.target_row_id
      AND UPPER(BTRIM(r.country_code)) = v_target.country_code
    FOR UPDATE;

    IF NOT FOUND THEN
      v_preserved_edits := v_preserved_edits + 1;
      CONTINUE;
    END IF;

    IF v_live_tr IS NULL OR jsonb_typeof(v_live_tr) <> 'object' THEN
      v_preserved_edits := v_preserved_edits + 1;
      CONTINUE;
    END IF;

    v_new_tr := v_live_tr;
    v_row_tr_was_null := v_target.row_translations_was_null;

    FOR v_loc IN
      SELECT
        locale,
        BOOL_OR(locale_existed_before) AS locale_existed_before
      FROM public.translation_backfill_wave1_backup_20261215
      WHERE target_table = 'recommendations'
        AND target_row_id = v_target.target_row_id
      GROUP BY locale
      ORDER BY locale
    LOOP
      v_locale_existed_before := v_loc.locale_existed_before;

      IF NOT (v_new_tr ? v_loc.locale)
         OR jsonb_typeof(v_new_tr -> v_loc.locale) <> 'object' THEN
        SELECT v_preserved_edits + COUNT(*)::int
        INTO v_preserved_edits
        FROM public.translation_backfill_wave1_backup_20261215
        WHERE target_table = 'recommendations'
          AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale;
        CONTINUE;
      END IF;

      v_lang_obj := v_new_tr -> v_loc.locale;

      FOR v_prov IN
        SELECT *
        FROM public.translation_backfill_wave1_backup_20261215
        WHERE target_table = 'recommendations'
          AND target_row_id = v_target.target_row_id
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

          DELETE FROM public.translation_backfill_wave1_backup_20261215
          WHERE target_table = 'recommendations'
            AND target_row_id = v_prov.target_row_id
            AND locale = v_prov.locale
            AND field_path = v_prov.field_path;

          v_fields_reverted := v_fields_reverted + 1;
        ELSE
          v_preserved_edits := v_preserved_edits + 1;
        END IF;
      END LOOP;

      IF v_lang_obj = '{}'::jsonb AND NOT v_locale_existed_before THEN
        v_new_tr := v_new_tr - v_loc.locale;
      ELSE
        v_new_tr := jsonb_set(v_new_tr, ARRAY[v_loc.locale], v_lang_obj, TRUE);
      END IF;
    END LOOP;

    IF v_new_tr = '{}'::jsonb AND v_row_tr_was_null THEN
      UPDATE public.recommendations
      SET translations = NULL
      WHERE id::text = v_target.target_row_id
        AND UPPER(BTRIM(country_code)) = v_target.country_code;

      IF v_target.country_code = 'HU' THEN
        v_hu_rows_reverted := v_hu_rows_reverted + 1;
      ELSE
        v_rs_rows_reverted := v_rs_rows_reverted + 1;
      END IF;
    ELSIF v_new_tr IS DISTINCT FROM v_live_tr THEN
      UPDATE public.recommendations
      SET translations = v_new_tr
      WHERE id::text = v_target.target_row_id
        AND UPPER(BTRIM(country_code)) = v_target.country_code;

      IF v_target.country_code = 'HU' THEN
        v_hu_rows_reverted := v_hu_rows_reverted + 1;
      ELSE
        v_rs_rows_reverted := v_rs_rows_reverted + 1;
      END IF;
    END IF;
  END LOOP;

  -- ---------------------------------------------------------------------------
  -- 2. EDITORIAL COLLECTIONS (EC-006..EC-008, explicit RS, is_published = FALSE)
  --    Provenance-driven reversion for visitorTakeaway and journeyRationale.<stopId>
  -- ---------------------------------------------------------------------------
  FOR v_target IN
    SELECT
      target_row_id,
      country_code
    FROM public.translation_backfill_wave1_backup_20261215
    WHERE target_table = 'editorial_collections'
    GROUP BY target_row_id, country_code
    ORDER BY target_row_id
  LOOP
    SELECT ec.translations
    INTO v_live_tr
    FROM public.editorial_collections ec
    WHERE ec.id = v_target.target_row_id
      AND UPPER(BTRIM(ec.country_code)) = 'RS'
      AND ec.is_published = FALSE
    FOR UPDATE;

    IF NOT FOUND THEN
      SELECT v_preserved_edits + COUNT(*)::int
      INTO v_preserved_edits
      FROM public.translation_backfill_wave1_backup_20261215
      WHERE target_table = 'editorial_collections'
        AND target_row_id = v_target.target_row_id;
      CONTINUE;
    END IF;

    IF v_live_tr IS NULL OR jsonb_typeof(v_live_tr) <> 'object' THEN
      SELECT v_preserved_edits + COUNT(*)::int
      INTO v_preserved_edits
      FROM public.translation_backfill_wave1_backup_20261215
      WHERE target_table = 'editorial_collections'
        AND target_row_id = v_target.target_row_id;
      CONTINUE;
    END IF;

    v_new_tr := v_live_tr;

    FOR v_loc IN
      SELECT
        locale,
        BOOL_OR(locale_existed_before) AS locale_existed_before
      FROM public.translation_backfill_wave1_backup_20261215
      WHERE target_table = 'editorial_collections'
        AND target_row_id = v_target.target_row_id
      GROUP BY locale
      ORDER BY locale
    LOOP
      v_locale_existed_before := v_loc.locale_existed_before;

      IF NOT (v_new_tr ? v_loc.locale)
         OR jsonb_typeof(v_new_tr -> v_loc.locale) <> 'object' THEN
        SELECT v_preserved_edits + COUNT(*)::int
        INTO v_preserved_edits
        FROM public.translation_backfill_wave1_backup_20261215
        WHERE target_table = 'editorial_collections'
          AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale;
        CONTINUE;
      END IF;

      v_lang_obj := v_new_tr -> v_loc.locale;
      v_jr_touched := FALSE;
      v_jr_existed_before := TRUE;

      -- 2a. visitorTakeaway provenance reversion
      FOR v_prov IN
        SELECT *
        FROM public.translation_backfill_wave1_backup_20261215
        WHERE target_table = 'editorial_collections'
          AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale
          AND field_path = 'visitorTakeaway'
      LOOP
        IF (v_lang_obj ? 'visitorTakeaway')
           AND jsonb_typeof(v_lang_obj -> 'visitorTakeaway') = 'string'
           AND (v_lang_obj ->> 'visitorTakeaway') = v_prov.promoted_value THEN
          IF v_prov.field_existed_before THEN
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY['visitorTakeaway'], v_prov.previous_value, TRUE);
          ELSE
            v_lang_obj := v_lang_obj - 'visitorTakeaway';
          END IF;

          DELETE FROM public.translation_backfill_wave1_backup_20261215
          WHERE target_table = 'editorial_collections'
            AND target_row_id = v_prov.target_row_id
            AND locale = v_prov.locale
            AND field_path = v_prov.field_path;

          v_fields_reverted := v_fields_reverted + 1;
        ELSE
          v_preserved_edits := v_preserved_edits + 1;
        END IF;
      END LOOP;

      -- 2b. journeyRationale.<stopId> provenance reversion
      IF EXISTS (
        SELECT 1
        FROM public.translation_backfill_wave1_backup_20261215
        WHERE target_table = 'editorial_collections'
          AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale
          AND field_path LIKE 'journeyRationale.%'
      ) THEN
        SELECT BOOL_OR(container_existed_before)
        INTO v_jr_existed_before
        FROM public.translation_backfill_wave1_backup_20261215
        WHERE target_table = 'editorial_collections'
          AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale
          AND field_path LIKE 'journeyRationale.%';

        IF NOT (v_lang_obj ? 'journeyRationale')
           OR jsonb_typeof(v_lang_obj -> 'journeyRationale') <> 'object' THEN
          SELECT v_preserved_edits + COUNT(*)::int
          INTO v_preserved_edits
          FROM public.translation_backfill_wave1_backup_20261215
          WHERE target_table = 'editorial_collections'
            AND target_row_id = v_target.target_row_id
            AND locale = v_loc.locale
            AND field_path LIKE 'journeyRationale.%';
        ELSE
          v_jr_obj := v_lang_obj -> 'journeyRationale';
          v_jr_touched := TRUE;

          FOR v_prov IN
            SELECT *
            FROM public.translation_backfill_wave1_backup_20261215
            WHERE target_table = 'editorial_collections'
              AND target_row_id = v_target.target_row_id
              AND locale = v_loc.locale
              AND field_path LIKE 'journeyRationale.%'
            ORDER BY field_path
          LOOP
            v_stop_id := SUBSTRING(v_prov.field_path FROM LENGTH('journeyRationale.') + 1);

            IF (v_jr_obj ? v_stop_id)
               AND jsonb_typeof(v_jr_obj -> v_stop_id) = 'string'
               AND (v_jr_obj ->> v_stop_id) = v_prov.promoted_value THEN
              IF v_prov.field_existed_before THEN
                v_jr_obj := jsonb_set(v_jr_obj, ARRAY[v_stop_id], v_prov.previous_value, TRUE);
              ELSE
                v_jr_obj := v_jr_obj - v_stop_id;
              END IF;

              DELETE FROM public.translation_backfill_wave1_backup_20261215
              WHERE target_table = 'editorial_collections'
                AND target_row_id = v_prov.target_row_id
                AND locale = v_prov.locale
                AND field_path = v_prov.field_path;

              v_fields_reverted := v_fields_reverted + 1;
            ELSE
              v_preserved_edits := v_preserved_edits + 1;
            END IF;
          END LOOP;

          IF v_jr_obj = '{}'::jsonb AND NOT v_jr_existed_before THEN
            v_lang_obj := v_lang_obj - 'journeyRationale';
          ELSE
            v_lang_obj := jsonb_set(v_lang_obj, ARRAY['journeyRationale'], v_jr_obj, TRUE);
          END IF;
        END IF;
      END IF;

      IF v_lang_obj = '{}'::jsonb AND NOT v_locale_existed_before THEN
        v_new_tr := v_new_tr - v_loc.locale;
      ELSE
        v_new_tr := jsonb_set(v_new_tr, ARRAY[v_loc.locale], v_lang_obj, TRUE);
      END IF;
    END LOOP;

    IF v_new_tr IS DISTINCT FROM v_live_tr THEN
      UPDATE public.editorial_collections
      SET translations = v_new_tr
      WHERE id = v_target.target_row_id
        AND UPPER(BTRIM(country_code)) = 'RS'
        AND is_published = FALSE;
      v_ec_rows_reverted := v_ec_rows_reverted + 1;
    END IF;
  END LOOP;

  -- Drop the private backup table ONLY when 100% of Wave 1 rows reverted cleanly
  SELECT COUNT(*)::int
  INTO v_remaining_backup_rows
  FROM public.translation_backfill_wave1_backup_20261215;

  IF v_remaining_backup_rows = 0 AND v_preserved_edits = 0 THEN
    DROP TABLE public.translation_backfill_wave1_backup_20261215;
  END IF;

  RAISE NOTICE
    'IDEMO Wave 1 rollback complete: hu_rows_reverted=%, rs_rows_reverted=%, ec_rows_reverted=%, fields_reverted=%, preserved_editorial_edits=%, remaining_backup_rows=%',
    v_hu_rows_reverted,
    v_rs_rows_reverted,
    v_ec_rows_reverted,
    v_fields_reverted,
    v_preserved_edits,
    v_remaining_backup_rows;
END;
$wave1_rollback$;

COMMIT;
