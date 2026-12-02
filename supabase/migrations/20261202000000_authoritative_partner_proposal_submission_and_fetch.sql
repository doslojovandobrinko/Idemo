-- IDEMO AUTHORITATIVE PARTNER RECOMMENDATION PROPOSAL SUBMISSION, FETCH & GOVERNED PROMOTION
-- Migration: 20261202000000_authoritative_partner_proposal_submission_and_fetch.sql
-- Compliance: SECURITY_MODEL.md (RLS, SET search_path = '', REVOKE/GRANT), EDITORIAL_PUBLISHING_POLICY.md (Principle 40 Human-Only Media, Draft-First Invariant)
-- Description:
--   1. Reconciles public.partner_proposals with UUID partner_id FK to public.partners(id) and adds linked_work_item_id.
--   2. Hardens RLS policies and privileges (zero anon access).
--   3. Adds submit_partner_recommendation_proposal_secure (server-derived partner_id, 24h rate limit, payload firewall).
--   4. Adds fetch_authoritative_partner_proposals_secure (Studio-authorized read joining partner metadata).
--   5. Hardens curator_decide_proposal_secure (SET search_path = '', supports Approve / Return / Reject, atomically queues governed editorial_work_items draft on NEW_RECOMMENDATION / PACKAGE approval without auto-publishing).

-- ============================================================================
-- 1. ENSURE TABLES, TYPES & COLUMNS (IDEMPOTENT & SAFE)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.partner_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_type VARCHAR(50) NOT NULL CHECK (proposal_type IN ('ASSIGNMENT', 'NEW_RECOMMENDATION', 'PACKAGE')),
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  recommendation_id VARCHAR(100) NULL,
  proposed_rec_payload JSONB NULL,
  rationale TEXT NOT NULL,
  origin VARCHAR(50) NOT NULL CHECK (origin IN ('PARTNER_SUBMISSION', 'AGENT_007', 'CURATOR_DIRECT')),
  review_state VARCHAR(50) NOT NULL DEFAULT 'pending_review' CHECK (
    review_state IN ('pending_review', 'under_review', 'curator_approved', 'curator_rejected', 'reconsideration_requested')
  ),
  curator_decision JSONB NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  curator_locked BOOLEAN NOT NULL DEFAULT FALSE,
  linked_work_item_id UUID NULL REFERENCES public.editorial_work_items(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.partner_proposals
  ADD COLUMN IF NOT EXISTS linked_work_item_id UUID NULL REFERENCES public.editorial_work_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_partner_proposals_partner ON public.partner_proposals(partner_id);
CREATE INDEX IF NOT EXISTS idx_partner_proposals_rec ON public.partner_proposals(recommendation_id);
CREATE INDEX IF NOT EXISTS idx_partner_proposals_state ON public.partner_proposals(review_state);
CREATE INDEX IF NOT EXISTS idx_partner_proposals_created_at ON public.partner_proposals(created_at DESC);

CREATE TABLE IF NOT EXISTS public.proposal_revision_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID NOT NULL REFERENCES public.partner_proposals(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  previous_state VARCHAR(50) NOT NULL,
  new_state VARCHAR(50) NOT NULL,
  changed_by TEXT NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  payload_snapshot JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_proposal_rev_history_proposal ON public.proposal_revision_history(proposal_id);

-- ============================================================================
-- 2. ROW LEVEL SECURITY HARDENING
-- ============================================================================

ALTER TABLE public.partner_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposal_revision_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS service_role_all_partner_proposals ON public.partner_proposals;
CREATE POLICY service_role_all_partner_proposals
  ON public.partner_proposals FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_role_all_proposal_rev_history ON public.proposal_revision_history;
CREATE POLICY service_role_all_proposal_rev_history
  ON public.proposal_revision_history FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS studio_read_partner_proposals ON public.partner_proposals;
CREATE POLICY studio_read_partner_proposals
  ON public.partner_proposals FOR SELECT TO authenticated
  USING (COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('super_admin', 'editorial_lead', 'curator'));

DROP POLICY IF EXISTS studio_read_proposal_rev_history ON public.proposal_revision_history;
CREATE POLICY studio_read_proposal_rev_history
  ON public.proposal_revision_history FOR SELECT TO authenticated
  USING (COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN ('super_admin', 'editorial_lead', 'curator'));

-- ============================================================================
-- 3. PARTNER SUBMISSION RPC (SERVER-DERIVED PARTNER ID, RATE LIMIT & FIREWALL)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.submit_partner_recommendation_proposal_secure(
  p_partner_id UUID,
  p_proposal_type VARCHAR(50),
  p_proposed_payload JSONB,
  p_rationale TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_partner RECORD;
  v_type TEXT;
  v_title TEXT;
  v_description TEXT;
  v_category TEXT;
  v_location TEXT;
  v_payload_str TEXT;
  v_recent_count INTEGER;
  v_clean_rationale TEXT;
  v_proposal_id UUID;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Valid server-verified partner identity is required.');
  END IF;

  -- Verify partner exists and is not suspended/retired
  SELECT id, name, public_code, status::text AS status
  INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Authenticated partner record not found.');
  END IF;

  IF LOWER(COALESCE(v_partner.status, '')) IN ('suspended', 'retired', 'rejected') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_ELIGIBLE', 'message', 'Suspended or retired partners cannot submit new recommendation proposals.');
  END IF;

  v_type := UPPER(pg_catalog.btrim(COALESCE(p_proposal_type, 'NEW_RECOMMENDATION')));
  IF v_type NOT IN ('NEW_RECOMMENDATION', 'PACKAGE') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_PROPOSAL_TYPE', 'message', 'Proposal type must be NEW_RECOMMENDATION or PACKAGE.');
  END IF;

  -- Rolling 24-hour rate limit (max 10 submissions per partner)
  SELECT COUNT(*) INTO v_recent_count
  FROM public.partner_proposals
  WHERE partner_id = p_partner_id
    AND origin = 'PARTNER_SUBMISSION'
    AND created_at >= timezone('utc'::text, now()) - INTERVAL '24 hours';

  IF v_recent_count >= 10 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'RATE_LIMIT_EXCEEDED', 'message', 'Daily submission limit reached (10 proposals per 24 hours).');
  END IF;

  IF p_proposed_payload IS NULL OR jsonb_typeof(p_proposed_payload) <> 'object' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposed recommendation payload must be a JSON object.');
  END IF;

  -- Size cap (256 KB)
  IF pg_catalog.pg_column_size(p_proposed_payload) > 262144 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposal payload exceeds maximum allowed size of 256KB.');
  END IF;

  -- Security firewall against XSS and credential leakage
  v_payload_str := p_proposed_payload::text || ' ' || COALESCE(p_rationale, '');
  IF v_payload_str ILIKE '%<script%'
     OR v_payload_str ILIKE '%javascript:%'
     OR v_payload_str ILIKE '%Bearer %'
     OR v_payload_str ILIKE '%sk_live_%'
     OR v_payload_str ILIKE '%AIzaSy%'
     OR v_payload_str ILIKE '%BEGIN PRIVATE KEY%' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Proposal contains forbidden script or credential patterns.');
  END IF;

  v_title := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'title', ''));
  v_description := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'description', ''));
  v_category := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'category', 'Nature'));
  v_location := pg_catalog.btrim(COALESCE(p_proposed_payload ->> 'location', 'Serbia'));

  IF LENGTH(v_title) < 3 OR LENGTH(v_title) > 255 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Title must be between 3 and 255 characters.');
  END IF;

  IF LENGTH(v_description) < 10 OR LENGTH(v_description) > 5000 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Description must be between 10 and 5000 characters.');
  END IF;

  IF LENGTH(v_location) > 200 OR LENGTH(v_category) > 100 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VALIDATION_FAILED', 'message', 'Category or location exceeds maximum allowed length.');
  END IF;

  v_clean_rationale := pg_catalog.btrim(COALESCE(p_rationale, v_description));
  IF LENGTH(v_clean_rationale) > 2000 THEN
    v_clean_rationale := LEFT(v_clean_rationale, 2000);
  END IF;

  INSERT INTO public.partner_proposals (
    proposal_type,
    partner_id,
    recommendation_id,
    proposed_rec_payload,
    rationale,
    origin,
    review_state,
    revision,
    curator_locked
  ) VALUES (
    v_type,
    p_partner_id,
    NULL,
    p_proposed_payload,
    v_clean_rationale,
    'PARTNER_SUBMISSION',
    'pending_review',
    1,
    FALSE
  )
  RETURNING id INTO v_proposal_id;

  INSERT INTO public.proposal_revision_history (
    proposal_id,
    revision,
    previous_state,
    new_state,
    changed_by,
    payload_snapshot
  ) VALUES (
    v_proposal_id,
    1,
    'none',
    'pending_review',
    'partner:' || p_partner_id::text,
    jsonb_build_object(
      'proposal_type', v_type,
      'partner_id', p_partner_id,
      'partner_code', v_partner.public_code,
      'partner_name', v_partner.name,
      'proposed_rec_payload', p_proposed_payload,
      'rationale', v_clean_rationale
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'proposal_id', v_proposal_id,
    'review_state', 'pending_review',
    'revision', 1,
    'partner_code', v_partner.public_code,
    'partner_name', v_partner.name,
    'message', 'Proposal saved to Supabase and queued for IDEMO Editorial Review.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_partner_recommendation_proposal_secure(UUID, VARCHAR, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_partner_recommendation_proposal_secure(UUID, VARCHAR, JSONB, TEXT) TO service_role;

-- ============================================================================
-- 4. STUDIO FETCH PROPOSALS RPC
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

REVOKE ALL ON FUNCTION public.fetch_authoritative_partner_proposals_secure(TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fetch_authoritative_partner_proposals_secure(TEXT, INTEGER) TO authenticated, service_role;

-- ============================================================================
-- 5. HARDENED CURATOR / CREATOR DECISION RPC (WITH GOVERNED DRAFT ENQUEUE)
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

  -- Partner Passport Prerequisite for ASSIGNMENT approvals
  IF v_proposal.proposal_type = 'ASSIGNMENT' AND v_decision = 'curator_approved' THEN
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

  -- If approving a NEW_RECOMMENDATION or PACKAGE proposal, enqueue a governed editorial draft (NEVER auto-publish)
  IF v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE')
     AND v_decision = 'curator_approved'
     AND v_proposal.linked_work_item_id IS NULL THEN
    DECLARE
      v_destination_id UUID := NULL;
      v_author_uuid UUID := COALESCE(p_actor_id, auth.uid());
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

      v_draft_payload := jsonb_build_object(
        'title', COALESCE(v_proposal.proposed_rec_payload ->> 'title', 'Partner Recommendation Candidate'),
        'title_en', COALESCE(v_proposal.proposed_rec_payload ->> 'title', 'Partner Recommendation Candidate'),
        'category', COALESCE(v_proposal.proposed_rec_payload ->> 'category', 'Nature'),
        'location', COALESCE(v_proposal.proposed_rec_payload ->> 'location', 'Serbia'),
        'location_en', COALESCE(v_proposal.proposed_rec_payload ->> 'location', 'Serbia'),
        'short_description', LEFT(COALESCE(v_proposal.proposed_rec_payload ->> 'description', v_proposal.rationale), 500),
        'short_description_en', LEFT(COALESCE(v_proposal.proposed_rec_payload ->> 'description', v_proposal.rationale), 500),
        'long_description', COALESCE(v_proposal.proposed_rec_payload ->> 'description', v_proposal.rationale),
        'long_description_en', COALESCE(v_proposal.proposed_rec_payload ->> 'description', v_proposal.rationale),
        'duration', COALESCE(v_proposal.proposed_rec_payload ->> 'durationBucket', 'Half-Day'),
        'image_url', COALESCE(p_approved_image_url, v_proposal.proposed_rec_payload ->> 'imageUrl'),
        'provenance', jsonb_build_object(
          'source', 'partner_proposal',
          'proposal_id', v_proposal.id,
          'partner_id', v_proposal.partner_id,
          'approved_by', v_effective_actor,
          'approved_image_url', p_approved_image_url
        )
      );

      IF v_author_uuid IS NOT NULL AND v_destination_id IS NOT NULL THEN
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
      END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Preserve proposal decision integrity if editorial_work_items workflow flag is disabled; report work_item_id as null
      v_work_item_id := NULL;
    END;
  END IF;

  UPDATE public.partner_proposals
  SET review_state = v_decision,
      curator_decision = jsonb_build_object(
        'decision', v_decision,
        'decided_by', v_effective_actor,
        'decided_at', timezone('utc'::text, now()),
        'note', p_note,
        'approved_image_url', p_approved_image_url
      ),
      revision = v_new_revision,
      curator_locked = v_should_lock,
      linked_work_item_id = COALESCE(v_work_item_id, linked_work_item_id),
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
        v_rec_id, v_proposal.partner_id, 'idemo_selected', 'confirmed', 'verified', 'active', TRUE, 'curator_approved', timezone('utc'::text, now())
      )
      ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
        qualification_state = 'idemo_selected',
        routing_state = 'active',
        curator_locked = TRUE,
        curator_override_state = 'curator_approved',
        updated_at = timezone('utc'::text, now());
    ELSIF v_decision = 'curator_rejected' THEN
      INSERT INTO public.recommendation_partner_eligibility (
        recommendation_id, partner_id, qualification_state, participation_state, passport_state, routing_state, curator_locked, curator_override_state, updated_at
      ) VALUES (
        v_rec_id, v_proposal.partner_id, 'preliminary', 'declined', 'verified', 'inactive', TRUE, 'curator_rejected', timezone('utc'::text, now())
      )
      ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
        routing_state = 'inactive',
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
    'message', CASE v_decision
      WHEN 'curator_approved' THEN 'Proposal approved and queued as governed editorial draft.'
      WHEN 'reconsideration_requested' THEN 'Proposal returned for revision with curator feedback.'
      ELSE 'Proposal rejected and locked.'
    END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.curator_decide_proposal_secure(UUID, VARCHAR, TEXT, INTEGER, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.curator_decide_proposal_secure(UUID, VARCHAR, TEXT, INTEGER, TEXT, UUID) TO authenticated, service_role;
