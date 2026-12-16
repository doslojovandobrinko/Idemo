-- =============================================================================
-- IDEMO — OPTION 1: RPE CANONICAL DEDUPLICATION & DUPLICATE PREVENTION
-- Migration: 20261215010000_rpe_canonical_dedup_and_prevention.sql
--
-- Governance Compliance:
--   - Governance Framework v1.0 (APPROVED, 23 July 2026)
--   - Principle 26 (Core Engine Architecture Freeze — hygiene only, no routing redesign)
--   - Principle 36 (Supabase Single Source of Truth — canonical recommendations.id::text)
--   - Principle 38 (Stage-Gated Execution — Gate 2 Approved Option 1 Scope Only)
--   - Principle 39 (Partner Lifecycle Preservation — zero changes to public.partners)
--
-- Scope & Safeguards:
--   1. Country-isolated canonical resolution helper:
--      public.resolve_canonical_rpe_recommendation_id(p_raw_recommendation_id, p_partner_id)
--      Resolves exact UUID first; resolves unique source_id unambiguously; if a source_id
--      exists in multiple countries, resolves ONLY via authoritative partner country_code
--      or FAILS SAFELY (never selects an arbitrary first matching recommendation).
--   2. Safe deduplication & canonicalization of public.recommendation_partner_eligibility:
--      - Merges the 4 verified duplicate (UUID + source_id) pairs without overwriting
--        conflicting non-null metadata (aborts on any genuine conflict).
--      - Preserves all 21 legitimate logical relationships, LENA88 priority_rank = 1,
--        and suspended partner lifecycle states (IDEMO, UNO1, UNO2 untouched).
--      - Distinguishes partner lifecycle status from eligibility routing_state (never
--        reactivates suspended relationships).
--      - Captures exact pre-migration rows in a private service_role-only RLS-locked
--        backup table (ZERO private contact PII written to public.audit_logs).
--   3. Recurrence & concurrency prevention:
--      - BEFORE INSERT OR UPDATE canonicalization trigger on rpe.
--      - Serialized pg_advisory_xact_lock + canonicalized recommendation_id across all
--        coverage write RPCs while preserving exact existing signatures, permissions,
--        ownership locks, priority rules, and legacy caller compatibility.
--   4. Slot availability & reservation compatibility:
--      - Preserves seamless source_id/UUID equivalence for Partner Portal slot locking.
--
-- DO NOT EXECUTE AUTOMATICALLY. Run only upon explicit Gate 5 deployment approval.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Country-Isolated Canonical Recommendation ID Resolution Helper
--    Never picks an arbitrary LIMIT 1 when a source_id is ambiguous across countries.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_canonical_rpe_recommendation_id(
  p_raw_recommendation_id TEXT,
  p_partner_id TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw TEXT := NULLIF(TRIM(COALESCE(p_raw_recommendation_id, '')), '');
  v_uuid_match TEXT;
  v_source_count INTEGER := 0;
  v_source_single_uuid TEXT;
  v_partner_country TEXT := NULL;
  v_country_count INTEGER := 0;
  v_country_single_uuid TEXT;
BEGIN
  IF v_raw IS NULL THEN
    RETURN NULL;
  END IF;

  -- Step 1: Exact UUID primary key match (globally unique across all countries)
  SELECT r.id::text
  INTO v_uuid_match
  FROM public.recommendations r
  WHERE r.id::text = v_raw
  LIMIT 1;

  IF v_uuid_match IS NOT NULL THEN
    RETURN v_uuid_match;
  END IF;

  -- Step 2: Match by source_id and verify global uniqueness
  SELECT COUNT(*)::int, MIN(r.id::text)
  INTO v_source_count, v_source_single_uuid
  FROM public.recommendations r
  WHERE r.source_id = v_raw;

  IF v_source_count = 1 THEN
    RETURN v_source_single_uuid;
  END IF;

  IF v_source_count > 1 THEN
    -- Ambiguous source_id across multiple recommendations/countries:
    -- Resolve strictly via authoritative partner country_code context or fail safely.
    IF NULLIF(TRIM(COALESCE(p_partner_id, '')), '') IS NOT NULL THEN
      SELECT UPPER(COALESCE(p.country_code, 'RS'))
      INTO v_partner_country
      FROM public.partners p
      WHERE p.id::text = TRIM(p_partner_id)
         OR UPPER(COALESCE(p.public_code, '')) = UPPER(TRIM(p_partner_id))
      LIMIT 1;
    END IF;

    IF v_partner_country IS NOT NULL THEN
      SELECT COUNT(*)::int, MIN(r.id::text)
      INTO v_country_count, v_country_single_uuid
      FROM public.recommendations r
      WHERE r.source_id = v_raw
        AND UPPER(COALESCE(r.country_code, 'RS')) = v_partner_country;

      IF v_country_count = 1 THEN
        RETURN v_country_single_uuid;
      END IF;
    END IF;

    RAISE EXCEPTION
      'AMBIGUOUS_RECOMMENDATION_ID: source_id "%" matches % recommendations across countries and cannot be resolved unambiguously without a unique country match.',
      v_raw, v_source_count
      USING ERRCODE = '22023';
  END IF;

  -- Step 3: Non-catalog / legacy identifier — preserve unchanged for backward compatibility
  RETURN v_raw;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_canonical_rpe_recommendation_id(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_canonical_rpe_recommendation_id(TEXT, TEXT) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. Private Service-Role-Only Rollback Backup Table (Zero PII in audit_logs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rpe_canonical_migration_backup_20261215 (
  original_rpe_id UUID PRIMARY KEY,
  action_taken TEXT NOT NULL CHECK (action_taken IN ('deleted_duplicate', 'merged_survivor', 'canonicalized_key')),
  canonical_recommendation_id TEXT NOT NULL,
  original_recommendation_id TEXT NOT NULL,
  partner_id TEXT NOT NULL,
  original_row JSONB NOT NULL,
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.rpe_canonical_migration_backup_20261215 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rpe_canonical_migration_backup_20261215 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.rpe_canonical_migration_backup_20261215 TO service_role;

COMMENT ON TABLE public.rpe_canonical_migration_backup_20261215 IS
  'Private service_role-only rollback snapshot for migration 20261215010000. Contains no public/authenticated access so private contact metadata is never exposed.';

-- -----------------------------------------------------------------------------
-- 3. Atomic Safe Deduplication & Canonicalization of Existing RPE Rows
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_migration_ts TIMESTAMPTZ := NOW();
  v_dup_group RECORD;
  v_survivor public.recommendation_partner_eligibility%ROWTYPE;
  v_dup_row public.recommendation_partner_eligibility%ROWTYPE;
  v_single_row RECORD;
  v_merged_priority_rank INTEGER;
  v_merged_email TEXT;
  v_merged_phone TEXT;
  v_merged_notes TEXT;
  v_merged_pairs_count INTEGER := 0;
  v_deleted_dups_count INTEGER := 0;
  v_canonicalized_singles_count INTEGER := 0;
  v_remaining_dups INTEGER := 0;
  v_remaining_non_canonical INTEGER := 0;
  v_conflict_count INTEGER := 0;
BEGIN
  -- Serialize against concurrent coverage / priority rank writes
  PERFORM pg_advisory_xact_lock(742918374);

  -- 3a. Pre-flight: Verify every existing RPE row resolves unambiguously
  PERFORM public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id)
  FROM public.recommendation_partner_eligibility rpe;

  -- 3b. Merge every duplicate (canonical_rec_id, partner_id) group with strict conflict checks
  FOR v_dup_group IN
    SELECT
      public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id) AS canonical_rec_id,
      rpe.partner_id,
      COUNT(*)::int AS row_count,
      COUNT(DISTINCT rpe.routing_state)::int AS distinct_routing_states,
      COUNT(DISTINCT rpe.qualification_state)::int AS distinct_qual_states,
      COUNT(DISTINCT rpe.priority_rank) FILTER (WHERE rpe.priority_rank IS NOT NULL)::int AS distinct_ranks,
      COUNT(DISTINCT LOWER(TRIM(rpe.contact_email))) FILTER (WHERE NULLIF(TRIM(rpe.contact_email), '') IS NOT NULL)::int AS distinct_emails,
      COUNT(DISTINCT TRIM(rpe.contact_phone)) FILTER (WHERE NULLIF(TRIM(rpe.contact_phone), '') IS NOT NULL)::int AS distinct_phones
    FROM public.recommendation_partner_eligibility rpe
    GROUP BY
      public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id),
      rpe.partner_id
    HAVING COUNT(*) > 1
  LOOP
    -- Never silently overwrite conflicting metadata or conflicting eligibility states
    IF v_dup_group.distinct_routing_states > 1
       OR v_dup_group.distinct_qual_states > 1
       OR v_dup_group.distinct_ranks > 1
       OR v_dup_group.distinct_emails > 1
       OR v_dup_group.distinct_phones > 1 THEN
      RAISE EXCEPTION
        'CONFLICTING_DUPLICATE_RPE_METADATA: Duplicate group (canonical_rec_id=%, partner_id=%) has conflicting states or metadata (routing=%, qual=%, ranks=%, emails=%, phones=%). Resolve manually before migrating.',
        v_dup_group.canonical_rec_id,
        v_dup_group.partner_id,
        v_dup_group.distinct_routing_states,
        v_dup_group.distinct_qual_states,
        v_dup_group.distinct_ranks,
        v_dup_group.distinct_emails,
        v_dup_group.distinct_phones;
    END IF;

    -- Choose survivor deterministically: existing canonical UUID row first, then ranked row, then latest updated
    SELECT rpe.*
    INTO v_survivor
    FROM public.recommendation_partner_eligibility rpe
    WHERE public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id) = v_dup_group.canonical_rec_id
      AND rpe.partner_id = v_dup_group.partner_id
    ORDER BY
      CASE WHEN rpe.recommendation_id = v_dup_group.canonical_rec_id THEN 0 ELSE 1 END ASC,
      CASE WHEN rpe.priority_rank IS NOT NULL THEN 0 ELSE 1 END ASC,
      rpe.updated_at DESC,
      rpe.id ASC
    LIMIT 1;

    -- Snapshot survivor before modification
    INSERT INTO public.rpe_canonical_migration_backup_20261215 (
      original_rpe_id, action_taken, canonical_recommendation_id, original_recommendation_id, partner_id, original_row, migrated_at
    ) VALUES (
      v_survivor.id, 'merged_survivor', v_dup_group.canonical_rec_id, v_survivor.recommendation_id, v_survivor.partner_id, to_jsonb(v_survivor), v_migration_ts
    ) ON CONFLICT (original_rpe_id) DO NOTHING;

    v_merged_priority_rank := v_survivor.priority_rank;
    v_merged_email := NULLIF(TRIM(v_survivor.contact_email), '');
    v_merged_phone := NULLIF(TRIM(v_survivor.contact_phone), '');
    v_merged_notes := NULLIF(TRIM(v_survivor.notes), '');

    -- Snapshot and fold NULL-only metadata from duplicate sibling row(s), then remove siblings
    FOR v_dup_row IN
      SELECT rpe.*
      FROM public.recommendation_partner_eligibility rpe
      WHERE public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id) = v_dup_group.canonical_rec_id
        AND rpe.partner_id = v_dup_group.partner_id
        AND rpe.id <> v_survivor.id
    LOOP
      INSERT INTO public.rpe_canonical_migration_backup_20261215 (
        original_rpe_id, action_taken, canonical_recommendation_id, original_recommendation_id, partner_id, original_row, migrated_at
      ) VALUES (
        v_dup_row.id, 'deleted_duplicate', v_dup_group.canonical_rec_id, v_dup_row.recommendation_id, v_dup_row.partner_id, to_jsonb(v_dup_row), v_migration_ts
      ) ON CONFLICT (original_rpe_id) DO NOTHING;

      v_merged_priority_rank := COALESCE(v_merged_priority_rank, v_dup_row.priority_rank);
      v_merged_email := COALESCE(v_merged_email, NULLIF(TRIM(v_dup_row.contact_email), ''));
      v_merged_phone := COALESCE(v_merged_phone, NULLIF(TRIM(v_dup_row.contact_phone), ''));
      v_merged_notes := COALESCE(v_merged_notes, NULLIF(TRIM(v_dup_row.notes), ''));

      DELETE FROM public.recommendation_partner_eligibility
      WHERE id = v_dup_row.id;

      v_deleted_dups_count := v_deleted_dups_count + 1;
    END LOOP;

    -- Update survivor with canonical UUID and preserved metadata (routing_state & lifecycle untouched)
    UPDATE public.recommendation_partner_eligibility
    SET
      recommendation_id = v_dup_group.canonical_rec_id,
      priority_rank = v_merged_priority_rank,
      contact_email = v_merged_email,
      contact_phone = v_merged_phone,
      notes = v_merged_notes,
      updated_at = v_migration_ts
    WHERE id = v_survivor.id;

    v_merged_pairs_count := v_merged_pairs_count + 1;
  END LOOP;

  -- 3c. Canonicalize any remaining non-duplicate source_id-keyed RPE rows to canonical UUID
  FOR v_single_row IN
    SELECT
      rpe.*,
      public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id) AS canonical_rec_id
    FROM public.recommendation_partner_eligibility rpe
    WHERE rpe.recommendation_id <> public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id)
  LOOP
    -- Guard against unexpected rank collision on canonical key
    IF v_single_row.priority_rank IS NOT NULL THEN
      SELECT COUNT(*)::int INTO v_conflict_count
      FROM public.recommendation_partner_eligibility existing_rpe
      WHERE existing_rpe.recommendation_id = v_single_row.canonical_rec_id
        AND existing_rpe.priority_rank = v_single_row.priority_rank
        AND existing_rpe.id <> v_single_row.id;

      IF v_conflict_count > 0 THEN
        RAISE EXCEPTION
          'PRIORITY_RANK_COLLISION: Cannot canonicalize RPE row % (% -> %) because priority_rank % is already held on the canonical recommendation.',
          v_single_row.id, v_single_row.recommendation_id, v_single_row.canonical_rec_id, v_single_row.priority_rank;
      END IF;
    END IF;

    INSERT INTO public.rpe_canonical_migration_backup_20261215 (
      original_rpe_id, action_taken, canonical_recommendation_id, original_recommendation_id, partner_id, original_row, migrated_at
    ) VALUES (
      v_single_row.id, 'canonicalized_key', v_single_row.canonical_rec_id, v_single_row.recommendation_id, v_single_row.partner_id, to_jsonb(v_single_row) - 'canonical_rec_id', v_migration_ts
    ) ON CONFLICT (original_rpe_id) DO NOTHING;

    UPDATE public.recommendation_partner_eligibility
    SET
      recommendation_id = v_single_row.canonical_rec_id,
      updated_at = v_migration_ts
    WHERE id = v_single_row.id;

    v_canonicalized_singles_count := v_canonicalized_singles_count + 1;
  END LOOP;

  -- 3d. Post-migration integrity assertions (fail-closed)
  SELECT COUNT(*)::int INTO v_remaining_dups
  FROM (
    SELECT
      public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id) AS cid,
      rpe.partner_id
    FROM public.recommendation_partner_eligibility rpe
    GROUP BY 1, 2
    HAVING COUNT(*) > 1
  ) d;

  IF v_remaining_dups > 0 THEN
    RAISE EXCEPTION 'POSTCONDITION FAILED: % duplicate RPE pairs remain after deduplication.', v_remaining_dups;
  END IF;

  SELECT COUNT(*)::int INTO v_remaining_non_canonical
  FROM public.recommendation_partner_eligibility rpe
  WHERE rpe.recommendation_id <> public.resolve_canonical_rpe_recommendation_id(rpe.recommendation_id, rpe.partner_id);

  IF v_remaining_non_canonical > 0 THEN
    RAISE EXCEPTION 'POSTCONDITION FAILED: % non-canonical RPE rows remain after canonicalization.', v_remaining_non_canonical;
  END IF;

  -- 3e. PII-Free Summary Audit Entry (strictly structural counts; zero contact emails/phones)
  BEGIN
    INSERT INTO public.audit_logs (
      actor_role,
      action,
      resource_type,
      result,
      safe_metadata
    ) VALUES (
      'system',
      'RPE_CANONICAL_DEDUP_MIGRATION',
      'partner_coverage',
      'success',
      jsonb_build_object(
        'migration_id', '20261215010000_rpe_canonical_dedup_and_prevention',
        'merged_duplicate_pairs', v_merged_pairs_count,
        'deleted_duplicate_rows', v_deleted_dups_count,
        'canonicalized_single_rows', v_canonicalized_singles_count,
        'migrated_at', v_migration_ts
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
END $$;

-- -----------------------------------------------------------------------------
-- 4. BEFORE INSERT OR UPDATE Trigger — Guarantees Canonical Key on All Writes
--    Prevents concurrent or raw-SQL UUID + source_id duplicates before unique checks.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_canonicalize_rpe_recommendation_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.recommendation_id IS NOT NULL AND TRIM(NEW.recommendation_id) <> '' THEN
    NEW.recommendation_id := public.resolve_canonical_rpe_recommendation_id(NEW.recommendation_id, NEW.partner_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rpe_canonicalize_recommendation_id ON public.recommendation_partner_eligibility;
DROP TRIGGER IF EXISTS trg_01_rpe_canonicalize_recommendation_id ON public.recommendation_partner_eligibility;
CREATE TRIGGER trg_01_rpe_canonicalize_recommendation_id
  BEFORE INSERT OR UPDATE OF recommendation_id
  ON public.recommendation_partner_eligibility
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_canonicalize_rpe_recommendation_id();

-- -----------------------------------------------------------------------------
-- 5. Canonicalize Coverage Write RPCs (Preserve Exact Signatures, RBAC & Locks)
-- -----------------------------------------------------------------------------

-- 5a. select_and_release_partner_coverage_secure (Preserves 20261203030000 verbatim + canonicalization + lock)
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
  v_canonical_rec_id TEXT;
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

  -- Serialize concurrent writes for UUID/source_id callers
  PERFORM pg_advisory_xact_lock(742918374);

  BEGIN
    v_canonical_rec_id := public.resolve_canonical_rpe_recommendation_id(TRIM(p_recommendation_id), TRIM(p_partner_id));
  EXCEPTION WHEN SQLSTATE '22023' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'AMBIGUOUS_RECOMMENDATION_ID', 'message', SQLERRM);
  END;

  -- Enforce proprietary partner exclusivity lock using unambiguous canonical recommendation UUID
  SELECT r.exclusive_partner_id, p.public_code
  INTO v_owner_id, v_owner_code
  FROM public.recommendations r
  LEFT JOIN public.partners p ON p.id = r.exclusive_partner_id
  WHERE r.id::text = v_canonical_rec_id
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
    v_canonical_rec_id,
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
        'recommendation_id', v_canonical_rec_id,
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

-- 5b. set_partner_coverage_priority_rank_secure (Preserves 20261016000000 verbatim + canonicalization)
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
    v_canonical_rec_id TEXT;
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

    BEGIN
        v_canonical_rec_id := public.resolve_canonical_rpe_recommendation_id(TRIM(p_recommendation_id), TRIM(p_partner_id));
    EXCEPTION WHEN SQLSTATE '22023' THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'AMBIGUOUS_RECOMMENDATION_ID', 'message', SQLERRM);
    END;

    SELECT * INTO v_target_record
    FROM public.recommendation_partner_eligibility
    WHERE recommendation_id = v_canonical_rec_id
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
        WHERE recommendation_id = v_canonical_rec_id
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
                'recommendation_id', v_canonical_rec_id,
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

-- 5c. update_partner_coverage_status_secure (Preserves 20260811000000 verbatim + canonicalization + lock)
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
  v_canonical_rec_id TEXT;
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

  PERFORM pg_advisory_xact_lock(742918374);

  BEGIN
    v_canonical_rec_id := public.resolve_canonical_rpe_recommendation_id(TRIM(p_recommendation_id), TRIM(p_partner_id));
  EXCEPTION WHEN SQLSTATE '22023' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'AMBIGUOUS_RECOMMENDATION_ID', 'message', SQLERRM);
  END;

  SELECT * INTO v_record
  FROM public.recommendation_partner_eligibility
  WHERE recommendation_id = v_canonical_rec_id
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
        'recommendation_id', v_canonical_rec_id,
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

-- 5d. replace_partner_coverage_secure (Preserves 20260811000000 verbatim + canonicalization + lock)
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
  v_canonical_rec_id TEXT;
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

  PERFORM pg_advisory_xact_lock(742918374);

  BEGIN
    v_canonical_rec_id := public.resolve_canonical_rpe_recommendation_id(TRIM(p_recommendation_id), TRIM(p_incoming_partner_id));
  EXCEPTION WHEN SQLSTATE '22023' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'AMBIGUOUS_RECOMMENDATION_ID', 'message', SQLERRM);
  END;

  UPDATE public.recommendation_partner_eligibility
  SET
    routing_state = 'suspended'::public.routing_pool_state,
    participation_state = 'withdrawn'::public.participation_state,
    notes = COALESCE(p_notes, 'Replaced by ' || TRIM(p_incoming_partner_id)),
    updated_at = NOW()
  WHERE recommendation_id = v_canonical_rec_id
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
    v_canonical_rec_id,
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
        'recommendation_id', v_canonical_rec_id,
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

-- 5e. curator_reconsider_assignment_secure (Preserves 20261015000000 + canonical lookup)
CREATE OR REPLACE FUNCTION public.curator_reconsider_assignment_secure(
  p_recommendation_id VARCHAR(100),
  p_partner_id VARCHAR(100)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_canonical_rec_id TEXT;
BEGIN
  BEGIN
    v_canonical_rec_id := public.resolve_canonical_rpe_recommendation_id(TRIM(p_recommendation_id), TRIM(p_partner_id));
  EXCEPTION WHEN SQLSTATE '22023' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'AMBIGUOUS_RECOMMENDATION_ID', 'message', SQLERRM);
  END;

  UPDATE public.recommendation_partner_eligibility
  SET curator_locked = FALSE,
      curator_override_state = 'reconsideration_requested',
      updated_at = NOW()
  WHERE recommendation_id = v_canonical_rec_id
    AND partner_id = p_partner_id;

  UPDATE public.partner_proposals
  SET curator_locked = FALSE,
      review_state = 'reconsideration_requested',
      updated_at = NOW()
  WHERE partner_id = p_partner_id
    AND (recommendation_id IN (p_recommendation_id, v_canonical_rec_id) OR recommendation_id IS NULL);

  RETURN jsonb_build_object(
    'success', TRUE,
    'message', format('Assignment between partner %s and recommendation %s is unlocked and queued for Agent 007 reconsideration.', p_partner_id, p_recommendation_id)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.curator_reconsider_assignment_secure(VARCHAR, VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.curator_reconsider_assignment_secure(VARCHAR, VARCHAR) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. Slot Availability & Reservation Equivalence for Canonical UUID RPE Rows
--    Preserves 20261203040000 verbatim (signatures, lock 742918375, error codes,
--    and service_role-only grants) while resolving canonical UUID RPE rows cleanly.
-- -----------------------------------------------------------------------------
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
      COALESCE(NULLIF(TRIM(rec.source_id), ''), TRIM(rpe.recommendation_id)) AS recommendation_id,
      rpe.priority_rank,
      p.id AS owner_partner_id,
      'approved'::TEXT AS slot_source
    FROM public.recommendation_partner_eligibility rpe
    LEFT JOIN public.recommendations rec
      ON rec.id::text = TRIM(rpe.recommendation_id)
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
  v_canonical_rec_id TEXT;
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

  -- Serialize slot reservations & quota checks to prevent concurrent double-booking
  PERFORM pg_advisory_xact_lock(742918375);

  BEGIN
    v_canonical_rec_id := public.resolve_canonical_rpe_recommendation_id(v_rec_id, p_partner_id::text);
  EXCEPTION WHEN SQLSTATE '22023' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'AMBIGUOUS_RECOMMENDATION_ID', 'message', SQLERRM);
  END;

  -- Enforce proprietary partner exclusivity using unambiguous canonical recommendation UUID
  SELECT r.exclusive_partner_id
  INTO v_exclusive_owner
  FROM public.recommendations r
  WHERE r.id::text = v_canonical_rec_id
  LIMIT 1;

  IF v_exclusive_owner IS NOT NULL AND v_exclusive_owner <> p_partner_id THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'PROPRIETARY_RECOMMENDATION_LOCKED',
      'message', 'This recommendation is exclusively linked to its proposing partner.'
    );
  END IF;

  -- Check if already permanently assigned in recommendation_partner_eligibility to another partner
  SELECT COALESCE(p.id, NULL)
  INTO v_permanent_owner
  FROM public.recommendation_partner_eligibility rpe
  LEFT JOIN public.partners p
    ON (p.id::text = TRIM(rpe.partner_id) OR UPPER(p.public_code) = UPPER(TRIM(rpe.partner_id)))
  WHERE TRIM(rpe.recommendation_id) IN (v_rec_id, v_canonical_rec_id)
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

  -- Check if another partner currently holds an active reservation or approval for this exact slot
  SELECT rsr.partner_id
  INTO v_reserved_owner
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.recommendation_id IN (v_rec_id, v_canonical_rec_id)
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

  -- Check if THIS partner already has a slot on this recommendation
  SELECT *
  INTO v_existing_mine
  FROM public.recommendation_slot_reservations rsr
  WHERE rsr.recommendation_id IN (v_rec_id, v_canonical_rec_id)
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

  -- Enforce partner quota: max 12 total recommendations and max 4 per priority tier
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

  -- Atomically switch partner's own reserved rank or insert new reservation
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

COMMIT;
