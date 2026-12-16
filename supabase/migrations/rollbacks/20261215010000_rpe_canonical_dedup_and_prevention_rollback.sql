-- =============================================================================
-- IDEMO — OPTION 1 ROLLBACK: RPE CANONICAL DEDUPLICATION & DUPLICATE PREVENTION
-- Rollback for: 20261215010000_rpe_canonical_dedup_and_prevention.sql
--
-- Safeguards:
--   1. Atomic transaction serialized with pg_advisory_xact_lock(742918374).
--   2. Preserves ALL subsequent legitimate changes (any row with updated_at >
--      migrated_at is NEVER overwritten, and its deleted duplicate is NOT
--      re-inserted).
--   3. Restores untouched pre-migration rows from the private service_role-only
--      backup table (public.rpe_canonical_migration_backup_20261215).
--   4. Restores all 7 pre-migration RPC definitions and exact original GRANTs.
--   5. Logs strictly PII-free structural counts to public.audit_logs (ZERO
--      private contact emails or phone numbers).
--   6. Never mutates public.partners lifecycle states.
--
-- DO NOT EXECUTE AUTOMATICALLY. Run only upon explicit rollback authorization.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Drop Canonicalization Trigger & Trigger Function
-- -----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_01_rpe_canonicalize_recommendation_id ON public.recommendation_partner_eligibility;
DROP TRIGGER IF EXISTS trg_rpe_canonicalize_recommendation_id ON public.recommendation_partner_eligibility;
DROP FUNCTION IF EXISTS public.trg_canonicalize_rpe_recommendation_id();

-- -----------------------------------------------------------------------------
-- 2. Restore Pre-Migration RPE Rows Safely (Preserving Subsequent Edits)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_backup_exists BOOLEAN := (to_regclass('public.rpe_canonical_migration_backup_20261215') IS NOT NULL);
  v_b RECORD;
  v_live public.recommendation_partner_eligibility%ROWTYPE;
  v_restore_row public.recommendation_partner_eligibility%ROWTYPE;
  v_survivor_modified BOOLEAN := FALSE;
  v_conflict_exists BOOLEAN := FALSE;
  v_restored_survivors INTEGER := 0;
  v_restored_singles INTEGER := 0;
  v_restored_deleted_dups INTEGER := 0;
  v_preserved_subsequent_edits INTEGER := 0;
  v_skipped_conflicts INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(742918374);

  IF v_backup_exists THEN
    -- 2a. Restore untouched canonicalized_key & merged_survivor rows first
    FOR v_b IN
      SELECT *
      FROM public.rpe_canonical_migration_backup_20261215
      WHERE action_taken IN ('canonicalized_key', 'merged_survivor')
      ORDER BY migrated_at DESC, original_rpe_id ASC
    LOOP
      SELECT * INTO v_live
      FROM public.recommendation_partner_eligibility
      WHERE id = v_b.original_rpe_id;

      IF NOT FOUND THEN
        v_preserved_subsequent_edits := v_preserved_subsequent_edits + 1;
        CONTINUE;
      END IF;

      -- Strictly preserve any legitimate post-migration modification
      IF v_live.updated_at > v_b.migrated_at THEN
        v_preserved_subsequent_edits := v_preserved_subsequent_edits + 1;
        CONTINUE;
      END IF;

      -- Guard against collision with any newly inserted post-migration row
      SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility other
        WHERE other.id <> v_live.id
          AND (
            (other.recommendation_id = v_b.original_recommendation_id AND other.partner_id = v_b.partner_id)
            OR (
              (v_b.original_row ->> 'priority_rank') IS NOT NULL
              AND other.recommendation_id = v_b.original_recommendation_id
              AND other.priority_rank = (v_b.original_row ->> 'priority_rank')::integer
            )
          )
      ) INTO v_conflict_exists;

      IF v_conflict_exists THEN
        v_skipped_conflicts := v_skipped_conflicts + 1;
        CONTINUE;
      END IF;

      IF v_b.action_taken = 'canonicalized_key' THEN
        UPDATE public.recommendation_partner_eligibility
        SET
          recommendation_id = v_b.original_recommendation_id,
          updated_at = COALESCE((v_b.original_row ->> 'updated_at')::timestamptz, v_live.updated_at)
        WHERE id = v_live.id;

        v_restored_singles := v_restored_singles + 1;
      ELSE
        UPDATE public.recommendation_partner_eligibility
        SET
          recommendation_id = v_b.original_recommendation_id,
          priority_rank = NULLIF(v_b.original_row ->> 'priority_rank', '')::integer,
          contact_email = v_b.original_row ->> 'contact_email',
          contact_phone = v_b.original_row ->> 'contact_phone',
          notes = v_b.original_row ->> 'notes',
          updated_at = COALESCE((v_b.original_row ->> 'updated_at')::timestamptz, v_live.updated_at)
        WHERE id = v_live.id;

        v_restored_survivors := v_restored_survivors + 1;
      END IF;
    END LOOP;

    -- 2b. Re-insert deleted_duplicate rows ONLY if their survivor was NOT modified post-migration
    FOR v_b IN
      SELECT *
      FROM public.rpe_canonical_migration_backup_20261215
      WHERE action_taken = 'deleted_duplicate'
      ORDER BY migrated_at DESC, original_rpe_id ASC
    LOOP
      SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility cur
        WHERE cur.recommendation_id = v_b.canonical_recommendation_id
          AND cur.partner_id = v_b.partner_id
          AND cur.updated_at > v_b.migrated_at
      ) INTO v_survivor_modified;

      IF v_survivor_modified THEN
        v_preserved_subsequent_edits := v_preserved_subsequent_edits + 1;
        CONTINUE;
      END IF;

      v_restore_row := jsonb_populate_record(NULL::public.recommendation_partner_eligibility, v_b.original_row);

      SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility existing
        WHERE existing.id = v_restore_row.id
           OR (existing.recommendation_id = v_restore_row.recommendation_id AND existing.partner_id = v_restore_row.partner_id)
           OR (
             v_restore_row.priority_rank IS NOT NULL
             AND existing.recommendation_id = v_restore_row.recommendation_id
             AND existing.priority_rank = v_restore_row.priority_rank
           )
      ) INTO v_conflict_exists;

      IF v_conflict_exists THEN
        v_skipped_conflicts := v_skipped_conflicts + 1;
        CONTINUE;
      END IF;

      INSERT INTO public.recommendation_partner_eligibility VALUES (v_restore_row.*);
      v_restored_deleted_dups := v_restored_deleted_dups + 1;
    END LOOP;

    -- 2c. PII-Free Summary Audit Entry (ZERO contact emails or phone numbers)
    BEGIN
      INSERT INTO public.audit_logs (
        actor_role,
        action,
        resource_type,
        result,
        safe_metadata
      ) VALUES (
        'system',
        'RPE_CANONICAL_DEDUP_ROLLBACK',
        'partner_coverage',
        'success',
        jsonb_build_object(
          'migration_id', '20261215010000_rpe_canonical_dedup_and_prevention',
          'restored_survivors', v_restored_survivors,
          'restored_canonicalized_singles', v_restored_singles,
          'restored_deleted_duplicates', v_restored_deleted_dups,
          'preserved_subsequent_edits', v_preserved_subsequent_edits,
          'skipped_conflicts', v_skipped_conflicts
        )
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;

    -- Only drop the private backup snapshot if rollback was 100% clean with zero preserved post-migration edits
    IF v_preserved_subsequent_edits = 0 AND v_skipped_conflicts = 0 THEN
      DROP TABLE public.rpe_canonical_migration_backup_20261215;
    END IF;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 3. Restore Exact Pre-Migration RPCs & Original GRANTs
-- -----------------------------------------------------------------------------

-- 3a. Restore select_and_release_partner_coverage_secure (from 20261203030000)
CREATE OR REPLACE FUNCTION public.select_and_release_partner_coverage_secure(
  p_recommendation_id VARCHAR(100),
  p_partner_id VARCHAR(100),
  p_contact_email TEXT DEFAULT NULL,
  p_contact_phone TEXT DEFAULT NULL,
  p_operator_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth_role TEXT;
  v_raw_role JSONB;
  v_caller_role TEXT;
  v_normalized_role TEXT;
  v_record public.recommendation_partner_eligibility%ROWTYPE;
  v_partner_uuid UUID;
  v_owner_id UUID;
  v_owner_code TEXT;
BEGIN
  v_auth_role := COALESCE(auth.role(), '');

  IF v_auth_role != 'service_role' THEN
    IF auth.uid() IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;

    v_raw_role := auth.jwt() -> 'app_metadata' -> 'role';
    IF v_raw_role IS NOT NULL AND jsonb_typeof(v_raw_role) = 'array' AND jsonb_array_length(v_raw_role) > 0 THEN
      v_caller_role := COALESCE(v_raw_role ->> 0, '');
    ELSE
      v_caller_role := COALESCE(
        auth.jwt() -> 'app_metadata' ->> 'role',
        auth.jwt() ->> 'role',
        ''
      );
    END IF;

    v_normalized_role := LOWER(REGEXP_REPLACE(v_caller_role, '[\s_-]+', '', 'g'));

    IF v_normalized_role NOT IN ('superadmin', 'editoriallead', 'curator', 'partnermanager') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Admin authorization required for Select & Release.');
    END IF;
  END IF;

  IF p_recommendation_id IS NULL OR TRIM(p_recommendation_id) = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_REC_ID', 'message', 'Recommendation ID is required.');
  END IF;

  IF p_partner_id IS NULL OR TRIM(p_partner_id) = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'Partner ID is required.');
  END IF;

  SELECT r.exclusive_partner_id, p.public_code
  INTO v_owner_id, v_owner_code
  FROM public.recommendations r
  LEFT JOIN public.partners p ON p.id = r.exclusive_partner_id
  WHERE r.id::text = TRIM(p_recommendation_id)
     OR r.source_id = TRIM(p_recommendation_id)
  LIMIT 1;

  IF v_owner_id IS NOT NULL
     AND TRIM(p_partner_id) <> v_owner_id::text
     AND (v_owner_code IS NULL OR UPPER(TRIM(p_partner_id)) <> UPPER(v_owner_code)) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'PROPRIETARY_EXCLUSIVITY_VIOLATION',
      'message', 'This recommendation/package is proprietary and strictly locked to its proposing partner.'
    );
  END IF;

  INSERT INTO public.recommendation_partner_eligibility (
    recommendation_id,
    partner_id,
    qualification_state,
    participation_state,
    passport_state,
    routing_state,
    contact_email,
    contact_phone,
    updated_at
  ) VALUES (
    TRIM(p_recommendation_id),
    TRIM(p_partner_id),
    'idemo_selected'::public.qualification_state,
    'introduction_ready'::public.participation_state,
    'not_started'::public.passport_verification_state,
    'active'::public.routing_pool_state,
    NULLIF(TRIM(p_contact_email), ''),
    NULLIF(TRIM(p_contact_phone), ''),
    NOW()
  )
  ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
    qualification_state = 'idemo_selected'::public.qualification_state,
    participation_state = CASE
      WHEN public.recommendation_partner_eligibility.participation_state = 'declined' THEN 'introduction_ready'::public.participation_state
      ELSE public.recommendation_partner_eligibility.participation_state
    END,
    routing_state = 'active'::public.routing_pool_state,
    contact_email = COALESCE(NULLIF(TRIM(p_contact_email), ''), public.recommendation_partner_eligibility.contact_email),
    contact_phone = COALESCE(NULLIF(TRIM(p_contact_phone), ''), public.recommendation_partner_eligibility.contact_phone),
    updated_at = NOW()
  RETURNING * INTO v_record;

  SELECT p.id INTO v_partner_uuid
  FROM public.partners p
  WHERE p.id::text = TRIM(p_partner_id)
     OR UPPER(p.public_code) = UPPER(TRIM(p_partner_id))
  LIMIT 1;

  IF v_partner_uuid IS NOT NULL THEN
    PERFORM public.provision_partner_routing_taxonomy_internal(v_partner_uuid);
  END IF;

  BEGIN
    INSERT INTO public.audit_logs (
      actor_auth_user_id,
      actor_role,
      action,
      resource_type,
      resource_id,
      result,
      safe_metadata
    ) VALUES (
      COALESCE(auth.uid(), p_operator_id),
      COALESCE(NULLIF(v_normalized_role, ''), 'superadmin'),
      'SELECT_AND_RELEASE_COVERAGE',
      'partner_coverage',
      v_record.id,
      'success',
      jsonb_build_object(
        'recommendation_id', p_recommendation_id,
        'partner_id', p_partner_id,
        'routing_state', v_record.routing_state,
        'participation_state', v_record.participation_state
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object(
    'success', TRUE,
    'record', jsonb_build_object(
      'id', v_record.id,
      'recommendation_id', v_record.recommendation_id,
      'partner_id', v_record.partner_id,
      'qualification_state', v_record.qualification_state,
      'participation_state', v_record.participation_state,
      'passport_state', v_record.passport_state,
      'routing_state', v_record.routing_state,
      'contact_email', v_record.contact_email,
      'contact_phone', v_record.contact_phone,
      'updated_at', v_record.updated_at
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.select_and_release_partner_coverage_secure(VARCHAR, VARCHAR, TEXT, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.select_and_release_partner_coverage_secure(VARCHAR, VARCHAR, TEXT, TEXT, UUID) TO authenticated, service_role;

-- 3b. Restore set_partner_coverage_priority_rank_secure (from 20261016000000)
CREATE OR REPLACE FUNCTION public.set_partner_coverage_priority_rank_secure(
    p_recommendation_id VARCHAR(100),
    p_partner_id VARCHAR(100),
    p_priority_rank INTEGER,
    p_operator_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_caller_role TEXT;
    v_auth_role TEXT;
    v_target_record public.recommendation_partner_eligibility%ROWTYPE;
    v_incumbent_record public.recommendation_partner_eligibility%ROWTYPE;
    v_old_rank INTEGER := NULL;
    v_swapped_partner_id VARCHAR(100) := NULL;
    v_target_tier_count INTEGER := 0;
    v_incumbent_tier_count INTEGER := 0;
BEGIN
    v_auth_role := COALESCE(auth.role(), '');

    IF v_auth_role != 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'error', 'UNAUTHORIZED',
                'message', 'Authentication required for priority rank updates.'
            );
        END IF;

        v_caller_role := COALESCE(
            auth.jwt() -> 'app_metadata' ->> 'role',
            auth.jwt() ->> 'role',
            ''
        );

        IF v_caller_role NOT IN ('super_admin', 'admin', 'editoriallead', 'curator', 'partnermanager') THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'error', 'FORBIDDEN',
                'message', 'Studio administrative authorization required.'
            );
        END IF;
    END IF;

    IF p_recommendation_id IS NULL OR TRIM(p_recommendation_id) = '' THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_REC_ID', 'message', 'Recommendation ID is required.');
    END IF;

    IF p_partner_id IS NULL OR TRIM(p_partner_id) = '' THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'Partner ID is required.');
    END IF;

    IF p_priority_rank IS NOT NULL AND p_priority_rank NOT IN (1, 2, 3) THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_RANK', 'message', 'Priority rank must be 1, 2, 3 or NULL.');
    END IF;

    PERFORM pg_advisory_xact_lock(742918374);

    SELECT * INTO v_target_record
    FROM public.recommendation_partner_eligibility
    WHERE recommendation_id = TRIM(p_recommendation_id)
      AND partner_id = TRIM(p_partner_id);

    IF v_target_record.id IS NULL THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'error', 'RECORD_NOT_FOUND',
            'message', 'No existing recommendation assignment found for this partner.'
        );
    END IF;

    v_old_rank := v_target_record.priority_rank;

    IF (p_priority_rank IS NULL AND v_old_rank IS NULL) OR (p_priority_rank IS NOT NULL AND v_old_rank IS NOT NULL AND p_priority_rank = v_old_rank) THEN
        RETURN jsonb_build_object(
            'success', TRUE,
            'recommendation_id', p_recommendation_id,
            'partner_id', p_partner_id,
            'old_rank', v_old_rank,
            'new_rank', p_priority_rank,
            'swapped_partner_id', NULL,
            'message', 'Priority rank is already up to date.'
        );
    END IF;

    IF p_priority_rank IS NOT NULL THEN
        SELECT COUNT(*) INTO v_target_tier_count
        FROM public.recommendation_partner_eligibility
        WHERE partner_id = TRIM(p_partner_id)
          AND priority_rank = p_priority_rank
          AND id != v_target_record.id;

        IF v_target_tier_count >= 4 THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'error', 'QUOTA_EXCEEDED',
                'message', format('Partner %s already holds the maximum of 4 recommendations as Priority %s.', p_partner_id, p_priority_rank)
            );
        END IF;
    END IF;

    IF p_priority_rank IS NOT NULL THEN
        SELECT * INTO v_incumbent_record
        FROM public.recommendation_partner_eligibility
        WHERE recommendation_id = TRIM(p_recommendation_id)
          AND partner_id != TRIM(p_partner_id)
          AND priority_rank = p_priority_rank
        LIMIT 1;
    END IF;

    IF v_incumbent_record.id IS NOT NULL AND v_old_rank IS NOT NULL THEN
        SELECT COUNT(*) INTO v_incumbent_tier_count
        FROM public.recommendation_partner_eligibility
        WHERE partner_id = v_incumbent_record.partner_id
          AND priority_rank = v_old_rank
          AND id != v_incumbent_record.id;

        IF v_incumbent_tier_count >= 4 THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'error', 'QUOTA_EXCEEDED',
                'message', format('Incumbent partner %s already holds the maximum of 4 recommendations as Priority %s.', v_incumbent_record.partner_id, v_old_rank)
            );
        END IF;
    END IF;

    IF v_incumbent_record.id IS NOT NULL THEN
        v_swapped_partner_id := v_incumbent_record.partner_id;

        UPDATE public.recommendation_partner_eligibility
        SET priority_rank = NULL,
            updated_at = NOW()
        WHERE id = v_incumbent_record.id;
    END IF;

    UPDATE public.recommendation_partner_eligibility
    SET priority_rank = p_priority_rank,
        updated_at = NOW()
    WHERE id = v_target_record.id;

    IF v_incumbent_record.id IS NOT NULL THEN
        UPDATE public.recommendation_partner_eligibility
        SET priority_rank = v_old_rank,
            updated_at = NOW()
        WHERE id = v_incumbent_record.id;
    END IF;

    BEGIN
        INSERT INTO public.audit_logs (
            actor_auth_user_id,
            actor_role,
            action,
            resource_type,
            resource_id,
            result,
            safe_metadata
        ) VALUES (
            COALESCE(auth.uid(), p_operator_id),
            COALESCE(v_caller_role, 'admin'),
            'UPDATE_PRIORITY_RANK',
            'partner_coverage',
            v_target_record.id,
            'success',
            jsonb_build_object(
                'recommendation_id', p_recommendation_id,
                'partner_id', p_partner_id,
                'old_rank', v_old_rank,
                'new_rank', p_priority_rank,
                'swapped_partner_id', v_swapped_partner_id
            )
        );
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;

    RETURN jsonb_build_object(
        'success', TRUE,
        'recommendation_id', p_recommendation_id,
        'partner_id', p_partner_id,
        'old_rank', v_old_rank,
        'new_rank', p_priority_rank,
        'swapped_partner_id', v_swapped_partner_id,
        'message', 'Priority rank updated successfully.'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.set_partner_coverage_priority_rank_secure(VARCHAR, VARCHAR, INTEGER, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_partner_coverage_priority_rank_secure(VARCHAR, VARCHAR, INTEGER, UUID) TO authenticated, service_role;

-- 3c. Restore update_partner_coverage_status_secure (from 20260811000000)
CREATE OR REPLACE FUNCTION public.update_partner_coverage_status_secure(
  p_recommendation_id VARCHAR(100),
  p_partner_id VARCHAR(100),
  p_routing_state public.routing_pool_state DEFAULT NULL,
  p_participation_state public.participation_state DEFAULT NULL,
  p_passport_state public.passport_verification_state DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_operator_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_auth_role TEXT;
  v_record public.recommendation_partner_eligibility%ROWTYPE;
BEGIN
  v_auth_role := COALESCE(auth.role(), '');

  IF v_auth_role != 'service_role' THEN
    IF auth.uid() IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;

    v_caller_role := COALESCE(
      auth.jwt() -> 'app_metadata' ->> 'role',
      auth.jwt() ->> 'role',
      ''
    );

    IF p_routing_state = 'active' THEN
      IF v_caller_role != 'super_admin' THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Super Admin authorization required to activate routing.');
      END IF;
    ELSE
      IF v_caller_role NOT IN ('super_admin', 'admin') THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Studio administrative authorization required.');
      END IF;
    END IF;
  END IF;

  SELECT * INTO v_record
  FROM public.recommendation_partner_eligibility
  WHERE recommendation_id = TRIM(p_recommendation_id)
    AND partner_id = TRIM(p_partner_id);

  IF v_record.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND', 'message', 'Eligibility record not found.');
  END IF;

  UPDATE public.recommendation_partner_eligibility
  SET
    routing_state = COALESCE(p_routing_state, routing_state),
    participation_state = COALESCE(p_participation_state, participation_state),
    passport_state = COALESCE(p_passport_state, passport_state),
    notes = COALESCE(p_notes, notes),
    updated_at = NOW()
  WHERE id = v_record.id
  RETURNING * INTO v_record;

  BEGIN
    INSERT INTO public.audit_logs (
      actor_auth_user_id,
      actor_role,
      action,
      resource_type,
      resource_id,
      result,
      safe_metadata
    ) VALUES (
      COALESCE(auth.uid(), p_operator_id),
      COALESCE(v_caller_role, 'admin'),
      'UPDATE_COVERAGE_STATUS',
      'partner_coverage',
      v_record.id,
      'success',
      jsonb_build_object(
        'recommendation_id', p_recommendation_id,
        'partner_id', p_partner_id,
        'new_routing_state', v_record.routing_state,
        'new_participation_state', v_record.participation_state,
        'new_passport_state', v_record.passport_state
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object(
    'success', TRUE,
    'record', jsonb_build_object(
      'id', v_record.id,
      'recommendation_id', v_record.recommendation_id,
      'partner_id', v_record.partner_id,
      'qualification_state', v_record.qualification_state,
      'participation_state', v_record.participation_state,
      'passport_state', v_record.passport_state,
      'routing_state', v_record.routing_state,
      'updated_at', v_record.updated_at
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_partner_coverage_status_secure(VARCHAR, VARCHAR, public.routing_pool_state, public.participation_state, public.passport_verification_state, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_partner_coverage_status_secure(VARCHAR, VARCHAR, public.routing_pool_state, public.participation_state, public.passport_verification_state, TEXT, UUID) TO authenticated, service_role;

-- 3d. Restore replace_partner_coverage_secure (from 20260811000000)
CREATE OR REPLACE FUNCTION public.replace_partner_coverage_secure(
  p_recommendation_id VARCHAR(100),
  p_outgoing_partner_id VARCHAR(100),
  p_incoming_partner_id VARCHAR(100),
  p_contact_email TEXT DEFAULT NULL,
  p_contact_phone TEXT DEFAULT NULL,
  p_operator_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_auth_role TEXT;
  v_outgoing_record public.recommendation_partner_eligibility%ROWTYPE;
  v_incoming_record public.recommendation_partner_eligibility%ROWTYPE;
BEGIN
  v_auth_role := COALESCE(auth.role(), '');

  IF v_auth_role != 'service_role' THEN
    IF auth.uid() IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;

    v_caller_role := COALESCE(
      auth.jwt() -> 'app_metadata' ->> 'role',
      auth.jwt() ->> 'role',
      ''
    );

    IF v_caller_role != 'super_admin' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Super Admin authorization required for final partner replacement.');
    END IF;
  END IF;

  IF p_recommendation_id IS NULL OR TRIM(p_recommendation_id) = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_REC_ID', 'message', 'Recommendation ID is required.');
  END IF;

  IF p_outgoing_partner_id IS NULL OR TRIM(p_outgoing_partner_id) = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_OUTGOING_ID', 'message', 'Outgoing Partner ID is required.');
  END IF;

  IF p_incoming_partner_id IS NULL OR TRIM(p_incoming_partner_id) = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_INCOMING_ID', 'message', 'Incoming Partner ID is required.');
  END IF;

  UPDATE public.recommendation_partner_eligibility
  SET
    routing_state = 'suspended'::public.routing_pool_state,
    participation_state = 'withdrawn'::public.participation_state,
    notes = COALESCE(p_notes, 'Replaced by ' || TRIM(p_incoming_partner_id)),
    updated_at = NOW()
  WHERE recommendation_id = TRIM(p_recommendation_id)
    AND partner_id = TRIM(p_outgoing_partner_id)
  RETURNING * INTO v_outgoing_record;

  INSERT INTO public.recommendation_partner_eligibility (
    recommendation_id,
    partner_id,
    qualification_state,
    participation_state,
    passport_state,
    routing_state,
    contact_email,
    contact_phone,
    updated_at
  ) VALUES (
    TRIM(p_recommendation_id),
    TRIM(p_incoming_partner_id),
    'idemo_selected'::public.qualification_state,
    'introduction_ready'::public.participation_state,
    'not_started'::public.passport_verification_state,
    'active'::public.routing_pool_state,
    NULLIF(TRIM(p_contact_email), ''),
    NULLIF(TRIM(p_contact_phone), ''),
    NOW()
  )
  ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
    qualification_state = 'idemo_selected'::public.qualification_state,
    participation_state = CASE
      WHEN public.recommendation_partner_eligibility.participation_state = 'declined' THEN 'introduction_ready'::public.participation_state
      ELSE public.recommendation_partner_eligibility.participation_state
    END,
    routing_state = 'active'::public.routing_pool_state,
    contact_email = COALESCE(NULLIF(TRIM(p_contact_email), ''), public.recommendation_partner_eligibility.contact_email),
    contact_phone = COALESCE(NULLIF(TRIM(p_contact_phone), ''), public.recommendation_partner_eligibility.contact_phone),
    updated_at = NOW()
  RETURNING * INTO v_incoming_record;

  BEGIN
    INSERT INTO public.audit_logs (
      actor_auth_user_id,
      actor_role,
      action,
      resource_type,
      resource_id,
      result,
      safe_metadata
    ) VALUES (
      COALESCE(auth.uid(), p_operator_id),
      'super_admin',
      'REPLACE_PARTNER_COVERAGE',
      'partner_coverage',
      v_incoming_record.id,
      'success',
      jsonb_build_object(
        'recommendation_id', p_recommendation_id,
        'outgoing_partner_id', p_outgoing_partner_id,
        'incoming_partner_id', p_incoming_partner_id
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object(
    'success', TRUE,
    'message', 'Partner replacement executed atomically.',
    'outgoing_record', jsonb_build_object(
      'partner_id', v_outgoing_record.partner_id,
      'routing_state', v_outgoing_record.routing_state
    ),
    'incoming_record', jsonb_build_object(
      'partner_id', v_incoming_record.partner_id,
      'routing_state', v_incoming_record.routing_state
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.replace_partner_coverage_secure(VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_partner_coverage_secure(VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT, UUID, TEXT) TO authenticated, service_role;

-- 3e. Restore curator_reconsider_assignment_secure (from 20261015000000)
CREATE OR REPLACE FUNCTION public.curator_reconsider_assignment_secure(
  p_recommendation_id VARCHAR(100),
  p_partner_id VARCHAR(100)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.recommendation_partner_eligibility
  SET curator_locked = FALSE,
      curator_override_state = 'reconsideration_requested',
      updated_at = NOW()
  WHERE recommendation_id = p_recommendation_id AND partner_id = p_partner_id;

  UPDATE public.partner_proposals
  SET curator_locked = FALSE,
      review_state = 'reconsideration_requested',
      updated_at = NOW()
  WHERE partner_id = p_partner_id AND (recommendation_id = p_recommendation_id OR recommendation_id IS NULL);

  RETURN jsonb_build_object(
    'success', TRUE,
    'message', format('Assignment between partner %s and recommendation %s is unlocked and queued for Agent 007 reconsideration.', p_partner_id, p_recommendation_id)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.curator_reconsider_assignment_secure(VARCHAR, VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.curator_reconsider_assignment_secure(VARCHAR, VARCHAR) TO authenticated, service_role;

-- 3f. Restore fetch_recommendation_slot_availability_secure (from 20261203040000)
CREATE OR REPLACE FUNCTION public.fetch_recommendation_slot_availability_secure(
  p_partner_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slots JSONB;
BEGIN
  WITH permanent_slots AS (
    SELECT
      TRIM(rpe.recommendation_id) AS recommendation_id,
      rpe.priority_rank,
      p.id AS owner_partner_id,
      'approved'::TEXT AS slot_source
    FROM public.recommendation_partner_eligibility rpe
    LEFT JOIN public.partners p
      ON (p.id::text = TRIM(rpe.partner_id) OR UPPER(p.public_code) = UPPER(TRIM(rpe.partner_id)))
    WHERE rpe.qualification_state = 'idemo_selected'::public.qualification_state
      AND rpe.routing_state = 'active'::public.routing_pool_state
      AND rpe.priority_rank IN (1, 2, 3)
  ),
  reservation_slots AS (
    SELECT
      TRIM(rsr.recommendation_id) AS recommendation_id,
      rsr.priority_rank,
      rsr.partner_id AS owner_partner_id,
      rsr.status AS slot_source
    FROM public.recommendation_slot_reservations rsr
    WHERE rsr.status IN ('reserved', 'approved')
  ),
  combined AS (
    SELECT DISTINCT ON (recommendation_id, priority_rank)
      recommendation_id,
      priority_rank,
      owner_partner_id,
      slot_source
    FROM (
      SELECT recommendation_id, priority_rank, owner_partner_id, slot_source, 1 AS precedence FROM permanent_slots
      UNION ALL
      SELECT recommendation_id, priority_rank, owner_partner_id, slot_source, 2 AS precedence FROM reservation_slots
    ) all_slots
    ORDER BY recommendation_id, priority_rank, precedence ASC
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'recommendation_id', c.recommendation_id,
        'priority_rank', c.priority_rank,
        'state',
          CASE
            WHEN p_partner_id IS NOT NULL AND c.owner_partner_id = p_partner_id AND c.slot_source = 'approved' THEN 'mine_approved'
            WHEN p_partner_id IS NOT NULL AND c.owner_partner_id = p_partner_id THEN 'mine_reserved'
            WHEN c.slot_source = 'approved' THEN 'taken'
            ELSE 'reserved_by_other'
          END
      )
      ORDER BY c.recommendation_id ASC, c.priority_rank ASC
    ),
    '[]'::jsonb
  )
  INTO v_slots
  FROM combined c;

  RETURN jsonb_build_object(
    'success', TRUE,
    'slots', v_slots
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fetch_recommendation_slot_availability_secure(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fetch_recommendation_slot_availability_secure(UUID) TO service_role;

-- 3g. Restore reserve_recommendation_slot_secure (from 20261203040000)
CREATE OR REPLACE FUNCTION public.reserve_recommendation_slot_secure(
  p_partner_id UUID,
  p_recommendation_id VARCHAR(100),
  p_priority_rank INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec_id TEXT := TRIM(COALESCE(p_recommendation_id, ''));
  v_exclusive_owner UUID;
  v_permanent_owner UUID;
  v_reserved_owner UUID;
  v_existing_mine public.recommendation_slot_reservations%ROWTYPE;
  v_total_count INTEGER := 0;
  v_tier_count INTEGER := 0;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'Partner ID is required.');
  END IF;

  IF v_rec_id = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_REC_ID', 'message', 'Recommendation ID is required.');
  END IF;

  IF p_priority_rank IS NULL OR p_priority_rank NOT IN (1, 2, 3) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_RANK', 'message', 'Priority rank must be 1, 2, or 3.');
  END IF;

  PERFORM pg_advisory_xact_lock(742918375);

  SELECT r.exclusive_partner_id
  INTO v_exclusive_owner
  FROM public.recommendations r
  WHERE r.source_id = v_rec_id OR r.id::text = v_rec_id
  LIMIT 1;

  IF v_exclusive_owner IS NOT NULL AND v_exclusive_owner <> p_partner_id THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'PROPRIETARY_RECOMMENDATION_LOCKED',
      'message', 'This recommendation is exclusively linked to its proposing partner.'
    );
  END IF;

  SELECT COALESCE(p.id, NULL)
  INTO v_permanent_owner
  FROM public.recommendation_partner_eligibility rpe
  LEFT JOIN public.partners p
    ON (p.id::text = TRIM(rpe.partner_id) OR UPPER(p.public_code) = UPPER(TRIM(rpe.partner_id)))
  WHERE TRIM(rpe.recommendation_id) = v_rec_id
    AND rpe.priority_rank = p_priority_rank
    AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
    AND rpe.routing_state = 'active'::public.routing_pool_state
    AND (p.id IS NULL OR p.id <> p_partner_id)
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SLOT_ALREADY_TAKEN',
      'message', 'This slot is already taken.'
    );
  END IF;

  SELECT rsr.partner_id
  INTO v_reserved_owner
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.recommendation_id = v_rec_id
    AND rsr.priority_rank = p_priority_rank
    AND rsr.status IN ('reserved', 'approved')
    AND rsr.partner_id <> p_partner_id
  LIMIT 1;

  IF v_reserved_owner IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SLOT_ALREADY_TAKEN',
      'message', 'This slot is already taken.'
    );
  END IF;

  SELECT *
  INTO v_existing_mine
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.recommendation_id = v_rec_id
    AND rsr.partner_id = p_partner_id
    AND rsr.status IN ('reserved', 'approved')
  LIMIT 1;

  IF v_existing_mine.id IS NOT NULL THEN
    IF v_existing_mine.priority_rank = p_priority_rank THEN
      PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);
      RETURN jsonb_build_object(
        'success', TRUE,
        'recommendation_id', v_rec_id,
        'priority_rank', p_priority_rank,
        'status', v_existing_mine.status,
        'message', 'Slot already held by partner.'
      );
    END IF;

    IF v_existing_mine.status = 'approved' THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'SLOT_PERMANENTLY_APPROVED',
        'message', 'This recommendation slot is already permanently approved by the Curator.'
      );
    END IF;
  END IF;

  SELECT COUNT(*)
  INTO v_total_count
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.partner_id = p_partner_id
    AND rsr.status IN ('reserved', 'approved')
    AND (v_existing_mine.id IS NULL OR rsr.id <> v_existing_mine.id);

  IF v_total_count >= 12 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'QUOTA_EXCEEDED_TOTAL',
      'message', 'Maximum of 12 recommendations reached (4 as 1st, 4 as 2nd, 4 as 3rd priority).'
    );
  END IF;

  SELECT COUNT(*)
  INTO v_tier_count
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.partner_id = p_partner_id
    AND rsr.priority_rank = p_priority_rank
    AND rsr.status IN ('reserved', 'approved')
    AND (v_existing_mine.id IS NULL OR rsr.id <> v_existing_mine.id);

  IF v_tier_count >= 4 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'QUOTA_EXCEEDED_TIER',
      'message', format('Maximum of 4 recommendations already reserved for priority %s.', p_priority_rank)
    );
  END IF;

  IF v_existing_mine.id IS NOT NULL THEN
    UPDATE public.recommendation_slot_reservations
    SET priority_rank = p_priority_rank,
        reserved_at = NOW(),
        updated_at = NOW()
    WHERE id = v_existing_mine.id;
  ELSE
    INSERT INTO public.recommendation_slot_reservations (
      recommendation_id,
      priority_rank,
      partner_id,
      status,
      reserved_at,
      updated_at
    ) VALUES (
      v_rec_id,
      p_priority_rank,
      p_partner_id,
      'reserved',
      NOW(),
      NOW()
    );
  END IF;

  PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

  RETURN jsonb_build_object(
    'success', TRUE,
    'recommendation_id', v_rec_id,
    'priority_rank', p_priority_rank,
    'status', 'reserved',
    'message', 'Slot reserved pending Curator approval.'
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object(
    'success', FALSE,
    'error', 'SLOT_ALREADY_TAKEN',
    'message', 'This slot is already taken.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_recommendation_slot_secure(UUID, VARCHAR, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_recommendation_slot_secure(UUID, VARCHAR, INTEGER) TO service_role;

-- -----------------------------------------------------------------------------
-- 4. Drop Canonical Resolution Helper (after restoring all dependent RPCs)
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.resolve_canonical_rpe_recommendation_id(TEXT, TEXT);

COMMIT;
