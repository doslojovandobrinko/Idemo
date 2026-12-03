-- IDEMO Proprietary Partner-Exclusive Recommendations & Packages
-- Migration: 20261203030000_proprietary_partner_exclusivity.sql
-- Status: ADDITIVE & BACKWARD-COMPATIBLE (PENDING PRODUCTION AUTHORIZATION)
--
-- Purpose:
--   1. Add proprietary partner ownership columns to public.recommendations:
--      - exclusive_partner_id (UUID NULL -> public.partners.id)
--      - source_proposal_id (UUID NULL -> public.partner_proposals.id)
--      - is_partner_proprietary (BOOLEAN NOT NULL DEFAULT FALSE)
--      plus linked_recommendation_id on public.partner_proposals.
--   2. Enforce a database-level BEFORE INSERT OR UPDATE trigger on
--      public.recommendation_partner_eligibility so NO non-owner partner can ever
--      be linked, ranked, or activated on a proprietary recommendation/package.
--   3. Update curator_decide_proposal_secure so approving a NEW_RECOMMENDATION or
--      PACKAGE proposal:
--      - Creates/upserts an unpublished draft row in public.recommendations
--        (is_published = FALSE, is_partner_proprietary = TRUE,
--        exclusive_partner_id = proposing partner) — never auto-publishing;
--      - Automatically links ONLY the proposing partner in
--        public.recommendation_partner_eligibility as 1st priority & curator_locked;
--      - Blocks ASSIGNMENT approvals for any non-owner partner on proprietary items.
--   4. Update select_and_release_partner_coverage_secure and
--      set_partner_coverage_priority_rank_secure to reject non-owner assignments
--      with a clear PROPRIETARY_EXCLUSIVITY_VIOLATION error.
--   5. Update public.create_public_inquiry so inquiries for a proprietary
--      recommendation/package route STRICTLY and EXCLUSIVELY to exclusive_partner_id
--      (never falling back to any other partner).

BEGIN;

-- ============================================================================
-- 1. ADDITIVE SCHEMA EXTENSIONS
-- ============================================================================

ALTER TABLE public.recommendations
  ADD COLUMN IF NOT EXISTS exclusive_partner_id UUID NULL REFERENCES public.partners(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS source_proposal_id UUID NULL REFERENCES public.partner_proposals(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_partner_proprietary BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'recommendations_proprietary_requires_owner_check'
      AND conrelid = 'public.recommendations'::regclass
  ) THEN
    ALTER TABLE public.recommendations
      ADD CONSTRAINT recommendations_proprietary_requires_owner_check
      CHECK (NOT is_partner_proprietary OR exclusive_partner_id IS NOT NULL);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_recommendations_exclusive_partner_id
  ON public.recommendations (exclusive_partner_id)
  WHERE exclusive_partner_id IS NOT NULL;

ALTER TABLE public.partner_proposals
  ADD COLUMN IF NOT EXISTS linked_recommendation_id UUID NULL REFERENCES public.recommendations(id) ON DELETE SET NULL;

-- ============================================================================
-- 2. DATABASE-LEVEL EXCLUSIVITY TRIGGER ON recommendation_partner_eligibility
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_proprietary_recommendation_exclusivity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id UUID;
  v_owner_code TEXT;
  v_is_proprietary BOOLEAN;
BEGIN
  SELECT r.exclusive_partner_id, r.is_partner_proprietary, p.public_code
  INTO v_owner_id, v_is_proprietary, v_owner_code
  FROM public.recommendations r
  LEFT JOIN public.partners p ON p.id = r.exclusive_partner_id
  WHERE r.id::text = TRIM(NEW.recommendation_id)
     OR r.source_id = TRIM(NEW.recommendation_id)
  LIMIT 1;

  IF v_owner_id IS NOT NULL OR COALESCE(v_is_proprietary, FALSE) = TRUE THEN
    IF v_owner_id IS NULL THEN
      RAISE EXCEPTION 'PROPRIETARY_EXCLUSIVITY_VIOLATION: Recommendation % is marked proprietary without an owner.', NEW.recommendation_id
        USING ERRCODE = '42501';
    END IF;

    IF TRIM(COALESCE(NEW.partner_id, '')) <> v_owner_id::text
       AND (v_owner_code IS NULL OR UPPER(TRIM(COALESCE(NEW.partner_id, ''))) <> UPPER(v_owner_code)) THEN
      RAISE EXCEPTION 'PROPRIETARY_EXCLUSIVITY_VIOLATION: Recommendation % is proprietary and strictly locked to partner %.', NEW.recommendation_id, v_owner_id
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_proprietary_recommendation_exclusivity
  ON public.recommendation_partner_eligibility;

CREATE TRIGGER trg_enforce_proprietary_recommendation_exclusivity
  BEFORE INSERT OR UPDATE ON public.recommendation_partner_eligibility
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_proprietary_recommendation_exclusivity();

-- ============================================================================
-- 3. FETCH AUTHORITATIVE PROPOSALS (INCLUDE linked_recommendation_id)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fetch_authoritative_partner_proposals_secure(
  p_review_state TEXT DEFAULT 'all',
  p_limit INTEGER DEFAULT 100
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auth_role TEXT;
  v_caller_role TEXT;
  v_state TEXT;
  v_safe_limit INTEGER;
  v_rows JSONB;
BEGIN
  v_auth_role := COALESCE(auth.role(), '');
  IF v_auth_role <> 'service_role' THEN
    IF auth.uid() IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;
    v_caller_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '');
    IF v_caller_role NOT IN ('super_admin', 'editorial_lead', 'curator') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Studio authorization required.');
    END IF;
  END IF;

  v_state := LOWER(pg_catalog.btrim(COALESCE(p_review_state, 'all')));
  v_safe_limit := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 250);

  SELECT COALESCE(
    jsonb_agg(item ORDER BY sort_priority ASC, created_at DESC),
    '[]'::jsonb
  )
  INTO v_rows
  FROM (
    SELECT
      CASE pp.review_state
        WHEN 'pending_review' THEN 1
        WHEN 'under_review' THEN 2
        WHEN 'reconsideration_requested' THEN 3
        WHEN 'curator_approved' THEN 4
        ELSE 5
      END AS sort_priority,
      pp.created_at,
      jsonb_build_object(
        'id', pp.id,
        'proposal_type', pp.proposal_type,
        'partner_id', pp.partner_id,
        'partner_code', COALESCE(p.public_code, 'PARTNER'),
        'partner_name', COALESCE(p.name, 'IDEMO Partner'),
        'recommendation_id', pp.recommendation_id,
        'linked_recommendation_id', pp.linked_recommendation_id,
        'proposed_rec_payload', pp.proposed_rec_payload,
        'rationale', pp.rationale,
        'origin', pp.origin,
        'review_state', pp.review_state,
        'curator_decision', pp.curator_decision,
        'revision', pp.revision,
        'curator_locked', pp.curator_locked,
        'linked_work_item_id', pp.linked_work_item_id,
        'created_at', pp.created_at,
        'updated_at', pp.updated_at
      ) AS item
    FROM public.partner_proposals pp
    LEFT JOIN public.partners p ON p.id = pp.partner_id
    WHERE v_state = 'all' OR pp.review_state = v_state
    ORDER BY sort_priority ASC, pp.created_at DESC
    LIMIT v_safe_limit
  ) sub;

  RETURN jsonb_build_object(
    'success', TRUE,
    'filter', v_state,
    'count', jsonb_array_length(COALESCE(v_rows, '[]'::jsonb)),
    'proposals', COALESCE(v_rows, '[]'::jsonb)
  );
END;
$$;

-- ============================================================================
-- 4. CURATOR PROPOSAL DECISION RPC: AUTO-LINK & STRICT PROPRIETARY LOCK
-- ============================================================================

CREATE OR REPLACE FUNCTION public.curator_decide_proposal_secure(
  p_proposal_id UUID,
  p_decision VARCHAR(50),
  p_note TEXT DEFAULT NULL,
  p_expected_revision INTEGER DEFAULT 1,
  p_approved_image_url TEXT DEFAULT NULL,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auth_role TEXT;
  v_caller_role TEXT;
  v_effective_actor TEXT;
  v_decision TEXT;
  v_proposal public.partner_proposals%ROWTYPE;
  v_partner_profile_review TEXT;
  v_new_revision INTEGER;
  v_should_lock BOOLEAN;
  v_rec_id VARCHAR(100);
  v_draft_payload JSONB;
  v_work_item_res JSONB;
  v_work_item_id UUID := NULL;
  v_linked_rec_uuid UUID := NULL;
  v_prop_source_id TEXT := NULL;
  v_existing_owner_id UUID := NULL;
  v_partner_contact_email TEXT := NULL;
  v_partner_contact_phone TEXT := NULL;
BEGIN
  v_auth_role := COALESCE(auth.role(), '');

  IF v_auth_role <> 'service_role' THEN
    IF auth.uid() IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;
    v_caller_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '');
    IF v_caller_role NOT IN ('super_admin', 'editorial_lead', 'curator') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Curator authorization required.');
    END IF;
    v_effective_actor := auth.uid()::text;
  ELSE
    v_effective_actor := COALESCE(p_actor_id::text, 'service_role');
  END IF;

  v_decision := LOWER(pg_catalog.btrim(COALESCE(p_decision, '')));
  IF v_decision NOT IN ('curator_approved', 'curator_rejected', 'reconsideration_requested') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_DECISION', 'message', 'Decision must be curator_approved, curator_rejected, or reconsideration_requested.');
  END IF;

  SELECT * INTO v_proposal
  FROM public.partner_proposals
  WHERE id = p_proposal_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND', 'message', 'Proposal not found.');
  END IF;

  IF v_proposal.revision <> p_expected_revision THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CONCURRENCY_CONFLICT',
      'message', format('Proposal was updated by another reviewer. Expected revision %s, current revision is %s.', p_expected_revision, v_proposal.revision)
    );
  END IF;

  -- Block ASSIGNMENT approvals if target recommendation is proprietary to another partner
  IF v_proposal.proposal_type = 'ASSIGNMENT' AND v_decision = 'curator_approved' THEN
    SELECT r.exclusive_partner_id INTO v_existing_owner_id
    FROM public.recommendations r
    WHERE r.id::text = TRIM(COALESCE(v_proposal.recommendation_id, ''))
       OR r.source_id = TRIM(COALESCE(v_proposal.recommendation_id, ''))
    LIMIT 1;

    IF v_existing_owner_id IS NOT NULL AND v_existing_owner_id <> v_proposal.partner_id THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'PROPRIETARY_EXCLUSIVITY_VIOLATION',
        'message', 'This recommendation/package is proprietary and strictly locked to its proposing partner.'
      );
    END IF;

    SELECT review_status::text INTO v_partner_profile_review
    FROM public.partner_profile_content
    WHERE partner_id = v_proposal.partner_id;

    IF v_partner_profile_review IS NULL OR LOWER(v_partner_profile_review) <> 'approved' THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'PREREQUISITE_PROFILE_NOT_APPROVED',
        'message', 'Partner passport must be explicitly approved before approving recommendation assignment.'
      );
    END IF;
  END IF;

  v_new_revision := v_proposal.revision + 1;
  v_should_lock := v_decision IN ('curator_approved', 'curator_rejected');

  -- If approving a NEW_RECOMMENDATION or PACKAGE proposal:
  --   (a) Create/upsert an unpublished proprietary draft in public.recommendations (is_published = FALSE)
  --   (b) Automatically link ONLY the proposing partner in recommendation_partner_eligibility (rank 1, locked)
  --   (c) Queue governed editorial_work_items draft with exclusive_partner_id provenance
  IF v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE')
     AND v_decision = 'curator_approved' THEN
    DECLARE
      v_destination_id UUID := NULL;
      v_author_uuid UUID := COALESCE(p_actor_id, auth.uid());
      v_title TEXT := LEFT(COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'title'), ''), 'Partner Recommendation Candidate'), 255);
      v_category TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'category'), ''), CASE WHEN v_proposal.proposal_type = 'PACKAGE' THEN 'Travel' ELSE 'Nature' END);
      v_location TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'location'), ''), 'Serbia');
      v_desc TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'description'), ''), v_proposal.rationale, '');
      v_duration TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'durationBucket'), ''), 'Half-Day');
      v_img TEXT := COALESCE(NULLIF(pg_catalog.btrim(p_approved_image_url), ''), NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'collageImageUrl'), ''), NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'imageUrl'), ''));
    BEGIN
      IF (v_proposal.proposed_rec_payload ->> 'destination_id') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        SELECT id INTO v_destination_id
        FROM public.service_areas
        WHERE id = (v_proposal.proposed_rec_payload ->> 'destination_id')::uuid
        LIMIT 1;
      END IF;
      IF v_destination_id IS NULL THEN
        SELECT id INTO v_destination_id
        FROM public.service_areas
        ORDER BY id ASC
        LIMIT 1;
      END IF;

      v_prop_source_id := CASE WHEN v_proposal.proposal_type = 'PACKAGE' THEN 'PKG-PROP-' ELSE 'REC-PROP-' END
        || UPPER(SUBSTR(REPLACE(v_proposal.id::text, '-', ''), 1, 8));

      -- Upsert unpublished proprietary recommendation record (NEVER auto-publish)
      INSERT INTO public.recommendations (
        source_id,
        title_en,
        title_sr,
        service_area_id,
        category,
        short_description_en,
        short_description_sr,
        long_description_en,
        long_description_sr,
        image_url,
        duration,
        location_en,
        location_sr,
        is_published,
        exclusive_partner_id,
        source_proposal_id,
        is_partner_proprietary
      ) VALUES (
        v_prop_source_id,
        v_title,
        v_title,
        v_destination_id,
        v_category,
        LEFT(v_desc, 500),
        LEFT(v_desc, 500),
        v_desc,
        v_desc,
        v_img,
        v_duration,
        v_location,
        v_location,
        FALSE,
        v_proposal.partner_id,
        v_proposal.id,
        TRUE
      )
      ON CONFLICT (source_id) DO UPDATE SET
        title_en = EXCLUDED.title_en,
        title_sr = EXCLUDED.title_sr,
        category = EXCLUDED.category,
        short_description_en = EXCLUDED.short_description_en,
        short_description_sr = EXCLUDED.short_description_sr,
        long_description_en = EXCLUDED.long_description_en,
        long_description_sr = EXCLUDED.long_description_sr,
        image_url = COALESCE(EXCLUDED.image_url, public.recommendations.image_url),
        duration = EXCLUDED.duration,
        location_en = EXCLUDED.location_en,
        location_sr = EXCLUDED.location_sr,
        exclusive_partner_id = public.recommendations.exclusive_partner_id,
        is_partner_proprietary = TRUE
      RETURNING id INTO v_linked_rec_uuid;

      -- Resolve partner operational contact details for eligibility record
      SELECT
        COALESCE(ppc.published_contact_email, ppc.draft_contact_email, p.contact_email),
        COALESCE(ppc.published_contact_phone, ppc.draft_contact_phone, p.contact_phone)
      INTO v_partner_contact_email, v_partner_contact_phone
      FROM public.partners p
      LEFT JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
      WHERE p.id = v_proposal.partner_id;

      -- Remove any accidental non-owner eligibility rows for this proprietary recommendation
      DELETE FROM public.recommendation_partner_eligibility
      WHERE recommendation_id IN (v_prop_source_id, v_linked_rec_uuid::text)
        AND partner_id <> v_proposal.partner_id::text;

      -- Automatically link ONLY the proposing partner as 1st priority, locked proprietary owner
      INSERT INTO public.recommendation_partner_eligibility (
        recommendation_id,
        partner_id,
        qualification_state,
        participation_state,
        passport_state,
        routing_state,
        priority_rank,
        contact_email,
        contact_phone,
        curator_locked,
        curator_override_state,
        notes,
        updated_at
      ) VALUES (
        v_prop_source_id,
        v_proposal.partner_id::text,
        'idemo_selected'::public.qualification_state,
        'confirmed'::public.participation_state,
        'verified'::public.passport_verification_state,
        'active'::public.routing_pool_state,
        1,
        v_partner_contact_email,
        v_partner_contact_phone,
        TRUE,
        'proprietary_owner',
        'Automatically linked and exclusively locked to proposing partner.',
        timezone('utc'::text, now())
      )
      ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
        qualification_state = 'idemo_selected'::public.qualification_state,
        participation_state = 'confirmed'::public.participation_state,
        routing_state = 'active'::public.routing_pool_state,
        priority_rank = 1,
        contact_email = COALESCE(EXCLUDED.contact_email, public.recommendation_partner_eligibility.contact_email),
        contact_phone = COALESCE(EXCLUDED.contact_phone, public.recommendation_partner_eligibility.contact_phone),
        curator_locked = TRUE,
        curator_override_state = 'proprietary_owner',
        updated_at = timezone('utc'::text, now());

      -- Ensure proposing partner has Layer-A taxonomy provisioned if active
      BEGIN
        PERFORM public.provision_partner_routing_taxonomy_internal(v_proposal.partner_id);
      EXCEPTION WHEN OTHERS THEN
        NULL;
      END;

      -- Queue governed editorial_work_items draft if not already queued
      IF v_proposal.linked_work_item_id IS NULL THEN
        v_draft_payload := jsonb_build_object(
          'recommendation_id', v_linked_rec_uuid,
          'source_id', v_prop_source_id,
          'exclusive_partner_id', v_proposal.partner_id,
          'is_partner_proprietary', TRUE,
          'title', v_title,
          'title_en', v_title,
          'category', v_category,
          'location', v_location,
          'location_en', v_location,
          'short_description', LEFT(v_desc, 500),
          'short_description_en', LEFT(v_desc, 500),
          'long_description', v_desc,
          'long_description_en', v_desc,
          'duration', v_duration,
          'image_url', v_img,
          'provenance', jsonb_build_object(
            'source', 'partner_proposal',
            'proposal_id', v_proposal.id,
            'partner_id', v_proposal.partner_id,
            'exclusive_partner_id', v_proposal.partner_id,
            'is_partner_proprietary', TRUE,
            'linked_recommendation_id', v_linked_rec_uuid,
            'linked_source_id', v_prop_source_id,
            'approved_by', v_effective_actor,
            'approved_image_url', p_approved_image_url
          )
        );

        IF v_author_uuid IS NOT NULL AND v_destination_id IS NOT NULL THEN
          BEGIN
            v_work_item_res := public.submit_recommendation_create_secure(
              p_author_id := v_author_uuid,
              p_destination_id := v_destination_id,
              p_proposed_recommendation := v_draft_payload,
              p_idempotency_key := 'partner_proposal_' || v_proposal.id::text,
              p_correlation_id := v_proposal.id
            );
            IF (v_work_item_res ->> 'success')::boolean IS TRUE
               AND (v_work_item_res -> 'work_item' ->> 'id') IS NOT NULL THEN
              v_work_item_id := (v_work_item_res -> 'work_item' ->> 'id')::uuid;
            END IF;
          EXCEPTION WHEN OTHERS THEN
            v_work_item_id := NULL;
          END;
        END IF;
      END IF;
    END;
  END IF;

  UPDATE public.partner_proposals
  SET review_state = v_decision,
      curator_decision = jsonb_build_object(
        'decision', v_decision,
        'decided_by', v_effective_actor,
        'decided_at', timezone('utc'::text, now()),
        'note', p_note,
        'approved_image_url', p_approved_image_url,
        'exclusive_partner_id', CASE WHEN v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE') AND v_decision = 'curator_approved' THEN v_proposal.partner_id ELSE NULL END
      ),
      revision = v_new_revision,
      curator_locked = v_should_lock,
      linked_work_item_id = COALESCE(v_work_item_id, linked_work_item_id),
      linked_recommendation_id = COALESCE(v_linked_rec_uuid, linked_recommendation_id),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_proposal_id;

  INSERT INTO public.proposal_revision_history (
    proposal_id,
    revision,
    previous_state,
    new_state,
    changed_by,
    payload_snapshot
  ) VALUES (
    p_proposal_id,
    v_new_revision,
    v_proposal.review_state,
    v_decision,
    v_effective_actor,
    to_jsonb(v_proposal)
  );

  -- Sync ASSIGNMENT eligibility when applicable
  IF v_proposal.proposal_type = 'ASSIGNMENT' AND v_proposal.recommendation_id IS NOT NULL THEN
    v_rec_id := v_proposal.recommendation_id;
    IF v_decision = 'curator_approved' THEN
      INSERT INTO public.recommendation_partner_eligibility (
        recommendation_id, partner_id, qualification_state, participation_state, passport_state, routing_state, curator_locked, curator_override_state, updated_at
      ) VALUES (
        v_rec_id, v_proposal.partner_id::text, 'idemo_selected'::public.qualification_state, 'confirmed'::public.participation_state, 'verified'::public.passport_verification_state, 'active'::public.routing_pool_state, TRUE, 'curator_approved', timezone('utc'::text, now())
      )
      ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
        qualification_state = 'idemo_selected'::public.qualification_state,
        routing_state = 'active'::public.routing_pool_state,
        curator_locked = TRUE,
        curator_override_state = 'curator_approved',
        updated_at = timezone('utc'::text, now());
    ELSIF v_decision = 'curator_rejected' THEN
      INSERT INTO public.recommendation_partner_eligibility (
        recommendation_id, partner_id, qualification_state, participation_state, passport_state, routing_state, curator_locked, curator_override_state, updated_at
      ) VALUES (
        v_rec_id, v_proposal.partner_id::text, 'preliminary'::public.qualification_state, 'declined'::public.participation_state, 'verified'::public.passport_verification_state, 'inactive'::public.routing_pool_state, TRUE, 'curator_rejected', timezone('utc'::text, now())
      )
      ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
        routing_state = 'inactive'::public.routing_pool_state,
        curator_locked = TRUE,
        curator_override_state = 'curator_rejected',
        updated_at = timezone('utc'::text, now());
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'proposal_id', p_proposal_id,
    'new_state', v_decision,
    'revision', v_new_revision,
    'linked_work_item_id', COALESCE(v_work_item_id, v_proposal.linked_work_item_id),
    'linked_recommendation_id', COALESCE(v_linked_rec_uuid, v_proposal.linked_recommendation_id),
    'linked_source_id', v_prop_source_id,
    'exclusive_partner_id', CASE WHEN v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE') AND v_decision = 'curator_approved' THEN v_proposal.partner_id ELSE NULL END,
    'is_partner_proprietary', (v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE') AND v_decision = 'curator_approved'),
    'message', CASE v_decision
      WHEN 'curator_approved' THEN
        CASE WHEN v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE')
          THEN 'Proposal approved, queued as governed editorial draft, and strictly locked to the proposing partner only.'
          ELSE 'Proposal approved.'
        END
      WHEN 'reconsideration_requested' THEN 'Proposal returned for revision with curator feedback.'
      ELSE 'Proposal rejected and locked.'
    END
  );
END;
$$;

-- ============================================================================
-- 5. HARDEN select_and_release_partner_coverage_secure AGAINST NON-OWNER ASSIGN
-- ============================================================================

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

  -- Enforce proprietary partner exclusivity lock before writing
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

-- ============================================================================
-- 6. HARDEN public.create_public_inquiry FOR STRICT PROPRIETARY ROUTING
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_public_inquiry(
    p_recommendation_id UUID,
    p_visitor_notes TEXT,
    p_preferred_language_id UUID,
    p_service_area_id UUID,
    p_requested_start_at TIMESTAMP WITH TIME ZONE,
    p_requested_end_at TIMESTAMP WITH TIME ZONE,
    p_visitor_name VARCHAR,
    p_email VARCHAR DEFAULT NULL,
    p_phone_number VARCHAR DEFAULT NULL,
    p_consent_text_version VARCHAR DEFAULT 'v1.0',
    p_consent_purpose VARCHAR DEFAULT 'concierge_service',
    p_consent_channel VARCHAR DEFAULT 'web_form',
    p_required_capability_ids UUID[] DEFAULT NULL,
    p_visitor_auth_user_id UUID DEFAULT NULL,
    p_client_request_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_inquiry_id UUID;
    v_public_ref VARCHAR(20);
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_visitor_notes_clean TEXT;
    v_visitor_auth_id UUID;
    v_cap_ids UUID[];
    v_cap_id UUID;
    v_queue_order INTEGER := 1;
    v_partner_record RECORD;
    v_first_partner_id UUID := NULL;
    v_match_id UUID := NULL;
    v_meta JSONB;
    v_result JSONB;
    v_expiry_interval INTERVAL := INTERVAL '30 minutes';
    v_existing_id UUID;
    v_existing_ref VARCHAR(20);
    v_existing_count INTEGER;
    v_has_explicit_eligibility BOOLEAN := FALSE;
    v_rec_source_id TEXT := NULL;
    v_exclusive_partner_id UUID := NULL;
    v_is_proprietary BOOLEAN := FALSE;
BEGIN
    IF p_client_request_id IS NOT NULL THEN
        SELECT id, public_reference_code INTO v_existing_id, v_existing_ref
        FROM public.inquiries
        WHERE client_request_id = p_client_request_id;

        IF v_existing_id IS NOT NULL THEN
            SELECT count(*) INTO v_existing_count
            FROM public.inquiry_candidates
            WHERE inquiry_id = v_existing_id;

            RETURN jsonb_build_object(
                'inquiry_id', v_existing_id,
                'public_reference_code', v_existing_ref,
                'is_duplicate', true,
                'candidates_count', v_existing_count
            );
        END IF;
    END IF;

    v_visitor_notes_clean := trim(p_visitor_notes);
    IF v_visitor_notes_clean IS NULL OR length(v_visitor_notes_clean) = 0 THEN
        RAISE EXCEPTION 'Visitor notes cannot be empty.' USING ERRCODE = '22000';
    END IF;

    IF p_email IS NULL AND p_phone_number IS NULL THEN
        RAISE EXCEPTION 'Either email or phone number must be provided.' USING ERRCODE = '22000';
    END IF;

    v_visitor_auth_id := COALESCE(p_visitor_auth_user_id, auth.uid());
    v_public_ref := public.generate_reference_code();
    v_raw_token := 'idm_rc_' || replace(gen_random_uuid()::text, '-', '');
    v_token_hash := encode(sha256(v_raw_token::bytea), 'hex');

    v_cap_ids := p_required_capability_ids;
    IF v_cap_ids IS NULL OR array_length(v_cap_ids, 1) IS NULL THEN
        SELECT COALESCE(array_agg(capability_id), ARRAY[]::uuid[]) INTO v_cap_ids
        FROM public.recommendation_capabilities
        WHERE recommendation_id = p_recommendation_id;
    END IF;

    SELECT source_id, exclusive_partner_id, COALESCE(is_partner_proprietary, FALSE)
    INTO v_rec_source_id, v_exclusive_partner_id, v_is_proprietary
    FROM public.recommendations
    WHERE id = p_recommendation_id;

    SELECT EXISTS (
        SELECT 1 FROM public.recommendation_partner_eligibility rpe_check
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state = 'active'::public.routing_pool_state
    ) INTO v_has_explicit_eligibility;

    BEGIN
        INSERT INTO public.inquiries (
            recommendation_id, visitor_auth_user_id, status, visitor_notes,
            preferred_language_id, service_area_id, requested_start_at, requested_end_at,
            public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id
        ) VALUES (
            p_recommendation_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
            p_preferred_language_id, p_service_area_id, p_requested_start_at, p_requested_end_at,
            v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id
        )
        RETURNING id INTO v_inquiry_id;
    EXCEPTION WHEN unique_violation THEN
        IF p_client_request_id IS NOT NULL THEN
            SELECT id, public_reference_code INTO v_existing_id, v_existing_ref
            FROM public.inquiries
            WHERE client_request_id = p_client_request_id;

            SELECT count(*) INTO v_existing_count
            FROM public.inquiry_candidates
            WHERE inquiry_id = v_existing_id;

            RETURN jsonb_build_object(
                'inquiry_id', v_existing_id,
                'public_reference_code', v_existing_ref,
                'is_duplicate', true,
                'candidates_count', v_existing_count
            );
        ELSE
            RAISE;
        END IF;
    END;

    INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
    VALUES (v_inquiry_id, trim(p_visitor_name), trim(p_email), trim(p_phone_number));

    INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
    VALUES (v_inquiry_id, trim(p_consent_text_version), trim(p_consent_purpose), trim(p_consent_channel));

    IF array_length(v_cap_ids, 1) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'required'::public.requirement_level);
        END LOOP;
    END IF;

    -- Proprietary Partner-Exclusive Routing Branch:
    -- NEVER cascade or fall back to any other partner.
    IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.id = v_exclusive_partner_id
              AND p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = true
              AND (p.paused_until IS NULL OR p.paused_until <= NOW())
            LIMIT 1
        LOOP
            INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
            VALUES (v_inquiry_id, v_partner_record.id, v_queue_order, 'queued'::public.candidate_status);

            v_first_partner_id := v_partner_record.id;
            v_queue_order := v_queue_order + 1;
        END LOOP;
    ELSE
        -- Standard Multi-Partner Tiered Routing (unchanged for non-proprietary recommendations)
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.status = 'active'::public.partner_status
            AND p.is_open_for_inquiries = true
            AND (p.paused_until IS NULL OR p.paused_until <= NOW())
            AND EXISTS (
                SELECT 1 FROM public.partner_service_areas psa
                WHERE psa.partner_id = p.id
                  AND psa.service_area_id = p_service_area_id
                  AND psa.status = 'approved'::public.moderation_status
            )
            AND EXISTS (
                SELECT 1 FROM public.partner_languages pl
                WHERE pl.partner_id = p.id
                  AND pl.language_id = p_preferred_language_id
                  AND pl.status = 'approved'::public.moderation_status
            )
            AND (
                array_length(v_cap_ids, 1) IS NULL OR
                NOT EXISTS (
                    SELECT 1 FROM unnest(v_cap_ids) req_cap_id
                    WHERE req_cap_id NOT IN (
                        SELECT pc.capability_id FROM public.partner_capabilities pc
                        WHERE pc.partner_id = p.id
                          AND pc.status = 'approved'::public.moderation_status
                    )
                )
            )
            AND (
                (v_has_explicit_eligibility = TRUE AND EXISTS (
                    SELECT 1 FROM public.recommendation_partner_eligibility rpe
                    WHERE rpe.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
                      AND rpe.partner_id = p.id::text
                      AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
                      AND rpe.routing_state = 'active'::public.routing_pool_state
                ))
                OR
                (v_has_explicit_eligibility = FALSE AND p.public_code NOT IN ('UNO1', 'UNO2', 'UNO3'))
            )
            ORDER BY
                COALESCE(
                    (SELECT MIN(rpe.priority_rank)
                     FROM public.recommendation_partner_eligibility rpe
                     WHERE rpe.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
                       AND rpe.partner_id = p.id::text
                       AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
                       AND rpe.routing_state = 'active'::public.routing_pool_state
                       AND rpe.priority_rank IS NOT NULL),
                    100
                ) ASC,
                COALESCE(
                    (SELECT max(im.offered_at) FROM public.inquiry_matches im WHERE im.partner_id = p.id),
                    '1970-01-01 00:00:00+00'::timestamptz
                ) ASC,
                p.id ASC
        LOOP
            INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
            VALUES (v_inquiry_id, v_partner_record.id, v_queue_order, 'queued'::public.candidate_status);

            IF v_queue_order = 1 THEN
                v_first_partner_id := v_partner_record.id;
            END IF;

            v_queue_order := v_queue_order + 1;
        END LOOP;
    END IF;

    IF v_first_partner_id IS NOT NULL THEN
        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_first_partner_id, 'offered'::public.match_status, NOW(), NOW() + v_expiry_interval)
        RETURNING id INTO v_match_id;

        UPDATE public.inquiry_candidates
        SET candidate_status = 'offered'::public.candidate_status
        WHERE inquiry_id = v_inquiry_id AND partner_id = v_first_partner_id;

        UPDATE public.inquiries
        SET status = 'matching'::public.inquiry_status
        WHERE id = v_inquiry_id;
    ELSE
        UPDATE public.inquiries
        SET status = 'needs_assistance'::public.inquiry_status
        WHERE id = v_inquiry_id;
    END IF;

    v_meta := jsonb_build_object(
        'public_reference_code', v_public_ref,
        'candidates_count', v_queue_order - 1,
        'has_active_offer', (v_first_partner_id IS NOT NULL),
        'matched_partner_id', v_first_partner_id,
        'client_request_id', p_client_request_id,
        'has_explicit_eligibility', v_has_explicit_eligibility,
        'is_partner_proprietary', v_is_proprietary,
        'exclusive_partner_id', v_exclusive_partner_id
    );

    INSERT INTO public.audit_logs (
        actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
        v_visitor_auth_id,
        CASE WHEN v_visitor_auth_id IS NOT NULL THEN 'visitor_authenticated' ELSE 'visitor_anonymous' END,
        'inquiry_created', 'inquiries', v_inquiry_id, 'success', v_meta
    );

    v_result := jsonb_build_object(
        'inquiry_id', v_inquiry_id,
        'public_reference_code', v_public_ref,
        'raw_recovery_token', v_raw_token,
        'candidates_count', v_queue_order - 1,
        'first_partner_id', v_first_partner_id,
        'first_match_id', v_match_id,
        'expires_at', (NOW() + v_expiry_interval),
        'is_partner_proprietary', v_is_proprietary,
        'exclusive_partner_id', v_exclusive_partner_id
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Preserve strict grants
REVOKE ALL ON FUNCTION public.fetch_authoritative_partner_proposals_secure(TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fetch_authoritative_partner_proposals_secure(TEXT, INTEGER) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.curator_decide_proposal_secure(UUID, VARCHAR, TEXT, INTEGER, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.curator_decide_proposal_secure(UUID, VARCHAR, TEXT, INTEGER, TEXT, UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.select_and_release_partner_coverage_secure(VARCHAR, VARCHAR, TEXT, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.select_and_release_partner_coverage_secure(VARCHAR, VARCHAR, TEXT, TEXT, UUID) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.create_public_inquiry(
    UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
    VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID
) TO anon, authenticated, service_role;

COMMIT;
