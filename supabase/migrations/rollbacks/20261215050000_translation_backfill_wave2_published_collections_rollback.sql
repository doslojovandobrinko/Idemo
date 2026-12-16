-- =============================================================================
-- IDEMO — TRANSLATION BACKFILL WAVE 2: PROVENANCE-DRIVEN NON-DESTRUCTIVE ROLLBACK
-- Rollback for: supabase/migrations/20261215050000_translation_backfill_wave2_published_collections.sql
--
-- STATUS: PREPARED FOR CREATOR REVIEW — DO NOT EXECUTE AUTOMATICALLY.
--         Run ONLY upon explicit rollback authorisation.
--
-- Safety Guarantees (Provenance-Backed, Preserves Pre-Existing & Subsequent Edits):
--   1. Atomic transaction (BEGIN ... COMMIT) serialized with pg_advisory_xact_lock.
--   2. Provenance-Only Reversion via public.translation_backfill_wave2_backup_20261215:
--        - Reverts ONLY fields actually modified by Wave 2 on EC-001..EC-005.
--        - Pre-existing identical translations have ZERO provenance rows and are
--          100% PRESERVED UNTOUCHED.
--   3. Exact Pre-Wave-2 Form Restoration:
--        - Originally missing key (field_existed_before = FALSE) -> key removed.
--        - Originally JSON null (previous_value = 'null'::jsonb) -> restored to JSON null.
--        - Originally empty/whitespace string ("", "   ") -> restored to exact string.
--        - Originally absent locale / journeyRationale container -> removed ONLY if
--          empty AND container did not exist before Wave 2 (pre-existing {} preserved).
--   4. Subsequent Human Edit Protection:
--        - Reverts a provenance-tracked field ONLY if its current live value is
--          still a JSON string identical to promoted_value.
--        - Any field modified, replaced, or cleared after Wave 2 is 100% PRESERVED
--          UNTOUCHED and counted in preserved_editorial_edits.
--   5. Strict Country Isolation & Scope Boundary:
--        - Restricts updates strictly to EC-001..EC-005 with explicit
--          UPPER(BTRIM(country_code)) = 'RS' AND is_published = TRUE.
--        - Never touches EC-006..EC-008, imagery, recommendation_ids, or publication state.
--   6. Clean Backup Lifecycle & Idempotency:
--        - Deletes each reverted provenance row; drops the private backup table ONLY
--          when zero provenance rows remain and preserved_editorial_edits = 0.
-- =============================================================================

BEGIN;

DO $wave2_rollback$
DECLARE
  v_backup_exists BOOLEAN := (to_regclass('public.translation_backfill_wave2_backup_20261215') IS NOT NULL);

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

  v_ec_rows_reverted INTEGER := 0;
  v_fields_reverted INTEGER := 0;
  v_preserved_edits INTEGER := 0;
  v_remaining_backup_rows INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121505);

  IF NOT v_backup_exists THEN
    RAISE NOTICE
      'IDEMO Wave 2 rollback: private provenance table public.translation_backfill_wave2_backup_20261215 does not exist; 0 rows reverted.';
    RETURN;
  END IF;

  FOR v_target IN
    SELECT
      target_row_id,
      country_code
    FROM public.translation_backfill_wave2_backup_20261215
    WHERE target_table = 'editorial_collections'
      AND target_row_id IN ('EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005')
    GROUP BY target_row_id, country_code
    ORDER BY target_row_id
  LOOP
    SELECT ec.translations
    INTO v_live_tr
    FROM public.editorial_collections ec
    WHERE ec.id = v_target.target_row_id
      AND UPPER(BTRIM(ec.country_code)) = 'RS'
      AND ec.is_published = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      SELECT v_preserved_edits + COUNT(*)::int
      INTO v_preserved_edits
      FROM public.translation_backfill_wave2_backup_20261215
      WHERE target_table = 'editorial_collections'
        AND target_row_id = v_target.target_row_id;
      CONTINUE;
    END IF;

    IF v_live_tr IS NULL OR jsonb_typeof(v_live_tr) <> 'object' THEN
      SELECT v_preserved_edits + COUNT(*)::int
      INTO v_preserved_edits
      FROM public.translation_backfill_wave2_backup_20261215
      WHERE target_table = 'editorial_collections'
        AND target_row_id = v_target.target_row_id;
      CONTINUE;
    END IF;

    v_new_tr := v_live_tr;

    FOR v_loc IN
      SELECT
        locale,
        BOOL_OR(locale_existed_before) AS locale_existed_before
      FROM public.translation_backfill_wave2_backup_20261215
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
        FROM public.translation_backfill_wave2_backup_20261215
        WHERE target_table = 'editorial_collections'
          AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale;
        CONTINUE;
      END IF;

      v_lang_obj := v_new_tr -> v_loc.locale;
      v_jr_existed_before := TRUE;

      -- 1a. visitorTakeaway provenance reversion
      FOR v_prov IN
        SELECT *
        FROM public.translation_backfill_wave2_backup_20261215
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

          DELETE FROM public.translation_backfill_wave2_backup_20261215
          WHERE target_table = 'editorial_collections'
            AND target_row_id = v_prov.target_row_id
            AND locale = v_prov.locale
            AND field_path = v_prov.field_path;

          v_fields_reverted := v_fields_reverted + 1;
        ELSE
          v_preserved_edits := v_preserved_edits + 1;
        END IF;
      END LOOP;

      -- 1b. journeyRationale.<stopId> provenance reversion
      IF EXISTS (
        SELECT 1
        FROM public.translation_backfill_wave2_backup_20261215
        WHERE target_table = 'editorial_collections'
          AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale
          AND field_path LIKE 'journeyRationale.%'
      ) THEN
        SELECT BOOL_OR(container_existed_before)
        INTO v_jr_existed_before
        FROM public.translation_backfill_wave2_backup_20261215
        WHERE target_table = 'editorial_collections'
          AND target_row_id = v_target.target_row_id
          AND locale = v_loc.locale
          AND field_path LIKE 'journeyRationale.%';

        IF NOT (v_lang_obj ? 'journeyRationale')
           OR jsonb_typeof(v_lang_obj -> 'journeyRationale') <> 'object' THEN
          SELECT v_preserved_edits + COUNT(*)::int
          INTO v_preserved_edits
          FROM public.translation_backfill_wave2_backup_20261215
          WHERE target_table = 'editorial_collections'
            AND target_row_id = v_target.target_row_id
            AND locale = v_loc.locale
            AND field_path LIKE 'journeyRationale.%';
        ELSE
          v_jr_obj := v_lang_obj -> 'journeyRationale';

          FOR v_prov IN
            SELECT *
            FROM public.translation_backfill_wave2_backup_20261215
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

              DELETE FROM public.translation_backfill_wave2_backup_20261215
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
        AND is_published = TRUE;
      v_ec_rows_reverted := v_ec_rows_reverted + 1;
    END IF;
  END LOOP;

  -- Drop the private backup table ONLY when 100% of Wave 2 rows reverted cleanly
  SELECT COUNT(*)::int
  INTO v_remaining_backup_rows
  FROM public.translation_backfill_wave2_backup_20261215;

  IF v_remaining_backup_rows = 0 AND v_preserved_edits = 0 THEN
    DROP TABLE public.translation_backfill_wave2_backup_20261215;
  END IF;

  RAISE NOTICE
    'IDEMO Wave 2 rollback complete: ec_rows_reverted=%, fields_reverted=%, preserved_editorial_edits=%, remaining_backup_rows=%',
    v_ec_rows_reverted,
    v_fields_reverted,
    v_preserved_edits,
    v_remaining_backup_rows;
END;
$wave2_rollback$;

COMMIT;
