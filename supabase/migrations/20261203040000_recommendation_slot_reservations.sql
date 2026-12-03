-- ============================================================================
-- IDEMO GOVERNANCE MIGRATION: 20261203040000_recommendation_slot_reservations.sql
-- Work Package: Atomic Recommendation Slot Reservation (1st / 2nd / 3rd)
-- Description:
--   1. Adds 'rejected' to partner_profile_review_status enum (idempotent).
--   2. Adds applied_rec_ranks JSONB column to public.partner_profile_content.
--   3. Creates public.recommendation_slot_reservations with partial unique
--      indexes guaranteeing atomic exclusivity per (recommendation_id, priority_rank)
--      and per (recommendation_id, partner_id) for active ('reserved','approved') rows.
--   4. Backfills existing active permanent recommendation_partner_eligibility ranks.
--   5. Adds SECURITY DEFINER RPCs for privacy-safe availability lookup, atomic
--      reservation, release, Curator approval promotion, and rejection cleanup.
--   6. Updates review_partner_profile_secure (supports 'reject' with slot release)
--      and withdraw_partner_profile_v2_secure (releases reserved slots on withdrawal).
-- ============================================================================

-- 1. Idempotently extend partner_profile_review_status enum with 'rejected'
ALTER TYPE public.partner_profile_review_status ADD VALUE IF NOT EXISTS 'rejected';

BEGIN;

-- 2. Additive column on partner_profile_content to track partner's requested 1st/2nd/3rd ranks
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'partner_profile_content'
      AND column_name = 'applied_rec_ranks'
  ) THEN
    ALTER TABLE public.partner_profile_content
      ADD COLUMN applied_rec_ranks JSONB NOT NULL DEFAULT '{}'::jsonb;
  END IF;
END $$;

-- 3. Authoritative Recommendation Slot Reservations table
CREATE TABLE IF NOT EXISTS public.recommendation_slot_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id VARCHAR(100) NOT NULL,
  priority_rank INTEGER NOT NULL CHECK (priority_rank IN (1, 2, 3)),
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'approved', 'released')),
  reserved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ NULL,
  released_at TIMESTAMPTZ NULL,
  released_reason TEXT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Atomic exclusivity: only one partner can hold (recommendation_id, priority_rank) while reserved or approved
CREATE UNIQUE INDEX IF NOT EXISTS idx_rec_slot_res_unique_active_slot
  ON public.recommendation_slot_reservations (recommendation_id, priority_rank)
  WHERE status IN ('reserved', 'approved');

-- Single rank per partner per recommendation while reserved or approved
CREATE UNIQUE INDEX IF NOT EXISTS idx_rec_slot_res_unique_partner_rec
  ON public.recommendation_slot_reservations (recommendation_id, partner_id)
  WHERE status IN ('reserved', 'approved');

CREATE INDEX IF NOT EXISTS idx_rec_slot_res_partner_status
  ON public.recommendation_slot_reservations (partner_id, status);

CREATE INDEX IF NOT EXISTS idx_rec_slot_res_rec_status
  ON public.recommendation_slot_reservations (recommendation_id, status);

-- Strict RLS: service_role and SECURITY DEFINER RPCs only; no direct anon/authenticated table access
ALTER TABLE public.recommendation_slot_reservations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.recommendation_slot_reservations FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.recommendation_slot_reservations TO service_role;

-- 4. Idempotent backfill of existing permanent Curator-approved slots
INSERT INTO public.recommendation_slot_reservations (
  recommendation_id,
  priority_rank,
  partner_id,
  status,
  reserved_at,
  approved_at,
  updated_at
)
SELECT
  TRIM(rpe.recommendation_id),
  rpe.priority_rank,
  p.id,
  'approved',
  COALESCE(rpe.created_at, NOW()),
  COALESCE(rpe.updated_at, NOW()),
  NOW()
FROM public.recommendation_partner_eligibility rpe
JOIN public.partners p
  ON (p.id::text = TRIM(rpe.partner_id) OR UPPER(p.public_code) = UPPER(TRIM(rpe.partner_id)))
WHERE rpe.qualification_state = 'idemo_selected'::public.qualification_state
  AND rpe.routing_state = 'active'::public.routing_pool_state
  AND rpe.priority_rank IN (1, 2, 3)
ON CONFLICT DO NOTHING;

-- 5. Helper: Synchronize partner_profile_content.applied_recs & applied_rec_ranks from active reservations
CREATE OR REPLACE FUNCTION public.sync_partner_applied_recs_from_reservations_internal(
  p_partner_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec_ids TEXT[];
  v_ranks_json JSONB;
BEGIN
  SELECT
    COALESCE(array_agg(r.recommendation_id ORDER BY r.priority_rank ASC, r.reserved_at ASC), ARRAY[]::TEXT[]),
    COALESCE(jsonb_object_agg(r.recommendation_id, r.priority_rank), '{}'::jsonb)
  INTO v_rec_ids, v_ranks_json
  FROM public.recommendation_slot_reservations r
  WHERE r.partner_id = p_partner_id
    AND r.status IN ('reserved', 'approved');

  INSERT INTO public.partner_profile_content (
    partner_id,
    applied_recs,
    applied_rec_ranks,
    updated_at
  ) VALUES (
    p_partner_id,
    v_rec_ids,
    v_ranks_json,
    NOW()
  )
  ON CONFLICT (partner_id) DO UPDATE SET
    applied_recs = EXCLUDED.applied_recs,
    applied_rec_ranks = EXCLUDED.applied_rec_ranks,
    updated_at = NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.sync_partner_applied_recs_from_reservations_internal(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_partner_applied_recs_from_reservations_internal(UUID) TO service_role;

-- 6. Privacy-Safe Slot Availability Lookup RPC
-- Returns ONLY anonymous slot state for other partners (never leaks competitor partner IDs or names).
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

-- 7. Atomic Reserve Slot RPC (called immediately when a partner selects 1st / 2nd / 3rd)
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

  -- Serialize slot reservations & quota checks to prevent concurrent double-booking
  PERFORM pg_advisory_xact_lock(742918375);

  -- Enforce proprietary partner exclusivity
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

  -- Check if already permanently assigned in recommendation_partner_eligibility to another partner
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

  -- Check if another partner currently holds an active reservation or approval for this exact slot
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

  -- Check if THIS partner already has a slot on this recommendation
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

-- 8. Release Slot RPC (partner deselects a reserved slot OR Curator rejects/releases a slot)
CREATE OR REPLACE FUNCTION public.release_recommendation_slot_secure(
  p_partner_id UUID,
  p_recommendation_id VARCHAR(100) DEFAULT NULL,
  p_reason TEXT DEFAULT 'partner_unselected',
  p_allow_approved BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec_id TEXT := NULLIF(TRIM(COALESCE(p_recommendation_id, '')), '');
  v_released_count INTEGER := 0;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'Partner ID is required.');
  END IF;

  PERFORM pg_advisory_xact_lock(742918375);

  IF v_rec_id IS NOT NULL THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = COALESCE(NULLIF(TRIM(p_reason), ''), 'partner_unselected'),
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND recommendation_id = v_rec_id
      AND (
        status = 'reserved'
        OR (p_allow_approved = TRUE AND status = 'approved')
      );
    GET DIAGNOSTICS v_released_count = ROW_COUNT;
  ELSE
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = COALESCE(NULLIF(TRIM(p_reason), ''), 'curator_rejected'),
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND (
        status = 'reserved'
        OR (p_allow_approved = TRUE AND status = 'approved')
      );
    GET DIAGNOSTICS v_released_count = ROW_COUNT;
  END IF;

  PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

  RETURN jsonb_build_object(
    'success', TRUE,
    'released_count', v_released_count,
    'message', 'Reserved slot(s) released back to the availability pool.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.release_recommendation_slot_secure(UUID, VARCHAR, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_recommendation_slot_secure(UUID, VARCHAR, TEXT, BOOLEAN) TO service_role;

-- 9. Curator Approval Promotion RPC: marks approved slots as permanent & releases unselected reserved slots
CREATE OR REPLACE FUNCTION public.approve_partner_slot_reservations_secure(
  p_partner_id UUID,
  p_approved_items JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
  v_rec_id TEXT;
  v_rank INTEGER;
  v_approved_rec_ids TEXT[] := ARRAY[]::TEXT[];
  v_approved_count INTEGER := 0;
  v_released_count INTEGER := 0;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'Partner ID is required.');
  END IF;

  PERFORM pg_advisory_xact_lock(742918375);

  IF p_approved_items IS NOT NULL AND jsonb_typeof(p_approved_items) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_approved_items)
    LOOP
      v_rec_id := TRIM(COALESCE(v_item ->> 'recommendation_id', ''));
      v_rank := COALESCE((v_item ->> 'priority_rank')::INTEGER, 1);

      IF v_rec_id <> '' AND v_rank IN (1, 2, 3) THEN
        v_approved_rec_ids := array_append(v_approved_rec_ids, v_rec_id);

        -- Release any conflicting reserved row held by another partner on this exact rank if Curator explicitly overrides
        UPDATE public.recommendation_slot_reservations
        SET status = 'released',
            released_at = NOW(),
            released_reason = 'curator_reassigned',
            updated_at = NOW()
        WHERE recommendation_id = v_rec_id
          AND priority_rank = v_rank
          AND partner_id <> p_partner_id
          AND status = 'reserved';

        -- Update existing partner row or insert permanent approved row
        UPDATE public.recommendation_slot_reservations
        SET priority_rank = v_rank,
            status = 'approved',
            approved_at = NOW(),
            updated_at = NOW()
        WHERE partner_id = p_partner_id
          AND recommendation_id = v_rec_id
          AND status IN ('reserved', 'approved');

        IF NOT FOUND THEN
          INSERT INTO public.recommendation_slot_reservations (
            recommendation_id,
            priority_rank,
            partner_id,
            status,
            reserved_at,
            approved_at,
            updated_at
          ) VALUES (
            v_rec_id,
            v_rank,
            p_partner_id,
            'approved',
            NOW(),
            NOW(),
            NOW()
          )
          ON CONFLICT DO NOTHING;
        END IF;

        v_approved_count := v_approved_count + 1;
      END IF;
    END LOOP;
  END IF;

  -- Any remaining 'reserved' slots for this partner that were NOT approved return immediately to the pool
  UPDATE public.recommendation_slot_reservations
  SET status = 'released',
      released_at = NOW(),
      released_reason = 'curator_unselected',
      updated_at = NOW()
  WHERE partner_id = p_partner_id
    AND status = 'reserved'
    AND NOT (recommendation_id = ANY(v_approved_rec_ids));
  GET DIAGNOSTICS v_released_count = ROW_COUNT;

  PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

  RETURN jsonb_build_object(
    'success', TRUE,
    'approved_count', v_approved_count,
    'released_count', v_released_count,
    'message', 'Approved slots promoted to permanent and unselected reservations released.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.approve_partner_slot_reservations_secure(UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_partner_slot_reservations_secure(UUID, JSONB) TO service_role;

-- 10. Update review_partner_profile_secure: support 'reject' action & release reserved slots on reject/unpublish
CREATE OR REPLACE FUNCTION public.review_partner_profile_secure(
  p_partner_id UUID,
  p_reviewer_id UUID,
  p_action TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record public.partner_profile_content%ROWTYPE;
  v_effective_phone TEXT;
  v_effective_email TEXT;
  v_released_count INTEGER := 0;
BEGIN
  SELECT * INTO v_record FROM public.partner_profile_content WHERE partner_id = p_partner_id;

  IF v_record.partner_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'RECORD_NOT_FOUND',
      'message', 'Partner profile content record not found.'
    );
  END IF;

  IF p_action = 'approve' THEN
    v_effective_phone := COALESCE(v_record.draft_contact_phone, v_record.published_contact_phone);
    v_effective_email := COALESCE(v_record.draft_contact_email, v_record.published_contact_email);

    IF v_effective_phone IS NULL AND v_effective_email IS NULL THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'OPERATIONAL_CONTACT_REQUIRED',
        'message', 'Partner must have at least one approved contact channel (phone or email) before profile can be approved.'
      );
    END IF;

    UPDATE public.partner_profile_content
    SET
      intro_published = COALESCE(v_record.intro_draft, v_record.intro_published),
      published_photo_path = COALESCE(v_record.draft_photo_path, v_record.published_photo_path),
      published_photo_mime = COALESCE(v_record.draft_photo_mime, v_record.published_photo_mime),
      published_contact_phone = v_effective_phone,
      published_contact_email = v_effective_email,
      review_status = 'approved',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      content_version = v_record.content_version + 1,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'approved',
      'message', 'Passport profile approved and published.'
    );

  ELSIF p_action = 'request_changes' THEN
    UPDATE public.partner_profile_content
    SET
      review_status = 'changes_requested',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'changes_requested',
      'message', 'Changes requested for partner passport profile.'
    );

  ELSIF p_action = 'reject' THEN
    -- Release all pending reserved recommendation slots back to the availability pool
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = 'curator_rejected',
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND status = 'reserved';
    GET DIAGNOSTICS v_released_count = ROW_COUNT;

    UPDATE public.partner_profile_content
    SET
      review_status = 'rejected',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'rejected',
      'released_slots_count', v_released_count,
      'message', 'Partner passport rejected and reserved recommendation slots returned to the availability pool.'
    );

  ELSIF p_action = 'unpublish' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = 'curator_unpublished',
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND status = 'reserved';

    UPDATE public.partner_profile_content
    SET
      intro_published = NULL,
      published_photo_path = NULL,
      published_photo_mime = NULL,
      published_contact_phone = NULL,
      published_contact_email = NULL,
      review_status = 'withdrawn',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    UPDATE public.partners
    SET is_open_for_inquiries = FALSE
    WHERE id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'unpublished',
      'message', 'Passport profile unpublished and inquiry routing paused.'
    );

  ELSE
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_ACTION',
      'message', 'Unsupported review action.'
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) TO service_role;

-- 11. Update withdraw_partner_profile_v2_secure: release reserved slots on draft/all withdrawal
CREATE OR REPLACE FUNCTION public.withdraw_partner_profile_v2_secure(
  p_partner_id UUID,
  p_scope TEXT DEFAULT 'all'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_scope NOT IN ('draft', 'introduction', 'photo', 'consent', 'all') THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_SCOPE',
      'message', 'Scope must be one of: draft, introduction, photo, consent, all.'
    );
  END IF;

  IF p_scope = 'draft' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = 'partner_withdrawn_draft',
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND status = 'reserved';

    UPDATE public.partner_profile_content
    SET
      intro_draft = NULL,
      draft_photo_path = NULL,
      draft_photo_mime = NULL,
      draft_contact_phone = NULL,
      draft_contact_email = NULL,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

  ELSIF p_scope = 'introduction' THEN
    UPDATE public.partner_profile_content
    SET
      intro_draft = NULL,
      intro_published = NULL,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

  ELSIF p_scope = 'photo' THEN
    UPDATE public.partner_profile_content
    SET
      draft_photo_path = NULL,
      draft_photo_mime = NULL,
      published_photo_path = NULL,
      published_photo_mime = NULL,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

  ELSIF p_scope = 'consent' THEN
    UPDATE public.partner_profile_content
    SET
      draft_photo_path = NULL,
      draft_photo_mime = NULL,
      published_photo_path = NULL,
      published_photo_mime = NULL,
      photo_consent_given = FALSE,
      photo_consent_withdrawn_at = NOW(),
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

  ELSIF p_scope = 'all' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = 'partner_withdrawn_all',
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND status = 'reserved';

    UPDATE public.partner_profile_content
    SET
      intro_published = NULL,
      published_photo_path = NULL,
      published_photo_mime = NULL,
      published_contact_phone = NULL,
      published_contact_email = NULL,
      draft_photo_path = NULL,
      draft_photo_mime = NULL,
      draft_contact_phone = NULL,
      draft_contact_email = NULL,
      intro_draft = NULL,
      review_status = 'withdrawn',
      photo_consent_given = FALSE,
      photo_consent_withdrawn_at = NOW(),
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    UPDATE public.partners
    SET is_open_for_inquiries = FALSE
    WHERE id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'status', 'withdrawn',
    'message', 'Passport profile content withdrawn and routing synchronized.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.withdraw_partner_profile_v2_secure(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_partner_profile_v2_secure(UUID, TEXT) TO service_role;

-- 12. Extend fetch_partner_profile_review_queue_secure to return applied_rec_ranks and support rejected status
CREATE OR REPLACE FUNCTION public.fetch_partner_profile_review_queue_secure(
  p_status TEXT DEFAULT 'pending_review'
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
  v_results JSONB;
  v_status TEXT;
BEGIN
  v_auth_role := COALESCE(auth.role(), '');

  IF v_auth_role != 'service_role' THEN
    IF auth.uid() IS NULL THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'UNAUTHORIZED',
        'message', 'Authentication required.'
      );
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

    IF v_normalized_role NOT IN ('editoriallead', 'superadmin', 'curator', 'partnermanager') THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'FORBIDDEN',
        'message', 'Editorial review access is restricted.'
      );
    END IF;
  END IF;

  v_status := LOWER(TRIM(COALESCE(p_status, 'pending_review')));

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'partner_id', ppc.partner_id,
        'partner_code', COALESCE(p.public_code, 'PARTNER'),
        'partner_name', COALESCE(p.name, 'Partner'),
        'partner_status', COALESCE(p.status, 'active'),
        'partner_type', COALESCE(ppc.partner_type, 'Individual'),
        'website', ppc.website,
        'guide_licence', ppc.guide_licence,
        'pib', ppc.pib,
        'languages', COALESCE(ppc.languages, '{}'::TEXT[]),
        'transport_capacity', COALESCE(ppc.transport_capacity, 'none'),
        'transport_arrangement', ppc.transport_arrangement,
        'transport_capacities', ppc.transport_capacities,
        'notice_window', COALESCE(ppc.notice_window, '24h'),
        'review_status', ppc.review_status,
        'introduction_draft', ppc.intro_draft,
        'introduction_published', ppc.intro_published,
        'introduction_word_count', CASE
          WHEN ppc.intro_draft IS NULL OR TRIM(ppc.intro_draft) = '' THEN 0
          ELSE array_length(regexp_split_to_array(TRIM(ppc.intro_draft), '\s+'), 1)
        END,
        'photo_consent_given', COALESCE(ppc.photo_consent_given, FALSE),
        'photo_consent_withdrawn', (ppc.photo_consent_withdrawn_at IS NOT NULL),
        'photo_available', (ppc.draft_photo_path IS NOT NULL AND TRIM(ppc.draft_photo_path) != ''),
        'photo_url', ppc.draft_photo_path,
        'draft_contact_phone', ppc.draft_contact_phone,
        'draft_contact_email', ppc.draft_contact_email,
        'published_contact_phone', ppc.published_contact_phone,
        'published_contact_email', ppc.published_contact_email,
        'canonical_region', ppc.canonical_region,
        'service_coverage_scope', ppc.service_coverage_scope,
        'service_coverage_regions', ppc.service_coverage_regions,
        'applied_recs', ppc.applied_recs,
        'applied_rec_ranks', COALESCE(ppc.applied_rec_ranks, '{}'::jsonb),
        'applied_recs_note', ppc.applied_recs_note,
        'proposed_rec_title', to_jsonb(ppc)->>'proposed_rec_title',
        'proposed_rec_category', to_jsonb(ppc)->>'proposed_rec_category',
        'proposed_rec_location', to_jsonb(ppc)->>'proposed_rec_location',
        'proposed_rec_rationale', to_jsonb(ppc)->>'proposed_rec_rationale',
        'submitted_at', ppc.submitted_at,
        'reviewed_at', ppc.reviewed_at,
        'reviewer_note', ppc.review_note,
        'content_version', ppc.content_version,
        'created_at', ppc.created_at,
        'updated_at', ppc.updated_at
      )
      ORDER BY
        CASE ppc.review_status::TEXT
          WHEN 'pending_review' THEN 1
          WHEN 'changes_requested' THEN 2
          WHEN 'approved' THEN 3
          WHEN 'rejected' THEN 4
          ELSE 5
        END,
        ppc.submitted_at DESC NULLS LAST,
        ppc.updated_at DESC
    ),
    '[]'::jsonb
  ) INTO v_results
  FROM public.partner_profile_content ppc
  JOIN public.partners p ON p.id = ppc.partner_id
  WHERE (v_status = 'all' AND ppc.review_status::TEXT IN ('pending_review', 'changes_requested', 'approved', 'rejected'))
     OR (v_status != 'all' AND ppc.review_status::TEXT = v_status);

  RETURN jsonb_build_object(
    'success', TRUE,
    'status_filter', v_status,
    'count', jsonb_array_length(COALESCE(v_results, '[]'::jsonb)),
    'profiles', COALESCE(v_results, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) TO authenticated, service_role;

COMMIT;
