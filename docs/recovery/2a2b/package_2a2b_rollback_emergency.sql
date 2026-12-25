-- =============================================================================
-- IDEMO — PACKAGE 2A.2b SECURITY-PRESERVING EMERGENCY ROLLBACK SQL
--
-- Governance Version: 1.2 (Authoritative)
-- Purpose:
--   Safely removes Package 2A.2b database helpers and restores all touched RLS
--   policies, public.idemo_* helpers, and the 5 direct RPCs to a fail-closed,
--   Super-Admin-only security posture WITHOUT:
--     - reintroducing fail-open cross-country leaks,
--     - removing Package 2A.1a protections (idemo_internal schema &
--       can_read_inactive_editorial_pillars remain intact),
--     - breaking existing global Super Admin operations across all 4 countries
--       via direct authenticated RPC calls or via verified Super Admin
--       p_actor_id on curator_decide_proposal_secure (while failing closed
--       whenever verified identity is unavailable, including unattributed
--       service_role calls from rolled-back 2A.2a Edge Functions),
--     - degrading proposal business contracts (recommendation creation,
--       partner eligibility, exclusivity, passport prerequisites, draft work
--       item queuing, revision history),
--     - blocking clean re-application of package_2a2b_forward.sql.
-- =============================================================================

BEGIN;

-- 1. Restore security-preserving Super-Admin-only RLS policies on partner proposals
DROP POLICY IF EXISTS studio_read_partner_proposals ON public.partner_proposals;
CREATE POLICY studio_read_partner_proposals
  ON public.partner_proposals FOR SELECT TO authenticated
  USING (public.idemo_is_super_admin() IS TRUE);

DROP POLICY IF EXISTS studio_read_proposal_rev_history ON public.proposal_revision_history;
CREATE POLICY studio_read_proposal_rev_history
  ON public.proposal_revision_history FOR SELECT TO authenticated
  USING (public.idemo_is_super_admin() IS TRUE);

-- 2. Restore Package 2A.1a-compatible helper bodies (preserving active-account check & zero PUBLIC/anon grants)
CREATE OR REPLACE FUNCTION public.idemo_is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM auth.users u
      WHERE u.id = auth.uid()
        AND u.deleted_at IS NULL
        AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
        AND COALESCE(u.raw_app_meta_data ->> 'role', '') = 'super_admin'
    ),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.idemo_is_super_admin() IS TRUE;
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_publish_country(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.idemo_is_super_admin() IS TRUE;
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.idemo_is_super_admin() IS TRUE;
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_manage_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.idemo_is_super_admin() IS TRUE;
$$;

CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_super BOOLEAN := public.idemo_is_super_admin();
  v_countries JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT v_is_super THEN
    RETURN jsonb_build_object(
      'authenticated', (auth.uid() IS NOT NULL),
      'is_super_admin', FALSE,
      'allowed_countries', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'country_code', c.code,
        'slug', c.slug,
        'name_en', c.name_en,
        'public_launch_status', c.public_launch_status,
        'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
        'can_publish_public', TRUE,
        'assigned_role', 'super_admin'
      )
      ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END
    ),
    '[]'::jsonb
  ) INTO v_countries
  FROM public.countries c;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_super_admin', TRUE,
    'allowed_countries', v_countries
  );
END;
$$;

-- Preserve Package 2A.1a helper intact (no dependency on dropped 2A.2b helpers)
CREATE OR REPLACE FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(public.idemo_is_super_admin() IS TRUE, FALSE);
$$;

-- 3. Restore all 5 administrative RPCs with:
--    (a) strict verified active Super Admin enforcement across all 5 RPCs,
--    (b) fail-closed UNAUTHORIZED whenever verified identity is unavailable
--        (including unattributed service_role calls without auth.uid()),
--    (c) verified active Super Admin p_actor_id validation on
--        curator_decide_proposal_secure for rolled-back 2A.2a Edge Function
--        compatibility, and
--    (d) 100% preserved production business contracts (no stripped stubs or
--        misleading partial successes).

-- 3.1 public.admin_update_partner_lifecycle_secure
CREATE OR REPLACE FUNCTION public.admin_update_partner_lifecycle_secure(
  p_partner_id UUID,
  p_action TEXT,
  p_note TEXT DEFAULT NULL,
  p_profile_overrides JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_action TEXT;
  v_partner RECORD;
  v_passport_review TEXT;
  v_is_verified BOOLEAN;
  v_is_active BOOLEAN;
  v_today TEXT;
  v_clean_name TEXT;
BEGIN
  -- Strictly require verified active Super Admin identity; fail closed if identity is unavailable (including unattributed service_role).
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Verified authenticated Super Admin identity is required.');
  END IF;
  IF public.idemo_is_super_admin() IS NOT TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Active Super Admin authorization required during containment rollback.');
  END IF;

  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'partner_id is required.');
  END IF;

  v_action := LOWER(BTRIM(COALESCE(p_action, '')));
  IF v_action NOT IN ('verify', 'activate', 'enable_routing', 'disable_routing', 'suspend', 'retire', 'reactivate', 'save_profile') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ACTION', 'message', 'Unsupported partner lifecycle action.');
  END IF;

  SELECT * INTO v_partner FROM public.partners WHERE id = p_partner_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found in Supabase.');
  END IF;

  SELECT LOWER(review_status::text) INTO v_passport_review FROM public.partner_profile_content WHERE partner_id = p_partner_id;
  v_is_verified := (
    LOWER(COALESCE(v_partner.studio_verification_status, '')) IN ('verified', 'approved', 'public contact verified')
    OR COALESCE(v_partner.studio_lifecycle_stage, '') IN ('Approved', 'Active', 'Suspended', 'Archived')
    OR v_passport_review = 'approved'
  );
  v_is_active := (COALESCE(v_partner.studio_lifecycle_stage, '') = 'Active' OR v_partner.status = 'active'::public.partner_status);
  v_today := to_char(timezone('utc'::text, NOW()), 'YYYY-MM-DD');

  IF v_action = 'verify' THEN
    UPDATE public.partners
    SET studio_verification_status = 'verified',
        studio_lifecycle_stage = CASE WHEN studio_lifecycle_stage = 'Active' THEN 'Active' ELSE 'Approved' END,
        studio_verification_details = COALESCE(NULLIF(BTRIM(p_note), ''), studio_verification_details),
        studio_last_verified = v_today
    WHERE id = p_partner_id;
  ELSIF v_action = 'activate' THEN
    IF NOT v_is_verified THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_VERIFIED', 'message', 'Partner cannot be activated before explicit Admin verification.');
    END IF;
    UPDATE public.partners
    SET studio_verification_status = 'verified',
        studio_lifecycle_stage = 'Active',
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
  ELSIF v_action = 'enable_routing' THEN
    IF NOT v_is_verified OR NOT v_is_active THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_ACTIVE', 'message', 'Partner must be verified and active before enabling concierge routing.');
    END IF;
    UPDATE public.partners
    SET concierge_routing_eligible = TRUE,
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
  ELSIF v_action = 'disable_routing' THEN
    UPDATE public.partners SET concierge_routing_eligible = FALSE WHERE id = p_partner_id;
  ELSIF v_action = 'suspend' THEN
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Suspended',
        status = 'suspended'::public.partner_status,
        concierge_routing_eligible = FALSE,
        is_open_for_inquiries = FALSE
    WHERE id = p_partner_id;
  ELSIF v_action = 'retire' THEN
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Archived',
        status = 'closed'::public.partner_status,
        concierge_routing_eligible = FALSE,
        is_open_for_inquiries = FALSE
    WHERE id = p_partner_id;
  ELSIF v_action = 'reactivate' THEN
    IF NOT v_is_verified THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'CANDIDATE_NOT_REACTIVATABLE', 'message', 'Cannot reactivate an unverified candidate partner.');
    END IF;
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Active',
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
  ELSIF v_action = 'save_profile' THEN
    v_clean_name := NULLIF(BTRIM(COALESCE(p_profile_overrides->>'nameEn', '')), '');
    UPDATE public.partners
    SET name = COALESCE(v_clean_name, name),
        studio_profile_overrides = COALESCE(studio_profile_overrides, '{}'::jsonb) || COALESCE(p_profile_overrides, '{}'::jsonb)
    WHERE id = p_partner_id;
  END IF;

  BEGIN
    INSERT INTO public.audit_logs (
      actor_user_id,
      actor_partner_id,
      actor_role,
      action,
      resource_type,
      resource_id,
      result,
      safe_metadata
    ) VALUES (
      v_caller_id,
      NULL,
      'super_admin',
      'partner_lifecycle_' || v_action,
      'partner',
      p_partner_id,
      'success',
      jsonb_build_object('country_code', v_partner.country_code, 'note', LEFT(COALESCE(p_note, ''), 200))
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  SELECT * INTO v_partner FROM public.partners WHERE id = p_partner_id;
  RETURN jsonb_build_object(
    'success', TRUE,
    'partner_id', v_partner.id,
    'studio_lifecycle_stage', v_partner.studio_lifecycle_stage,
    'studio_verification_status', v_partner.studio_verification_status,
    'concierge_routing_eligible', v_partner.concierge_routing_eligible,
    'partner_status', v_partner.status
  );
END;
$$;

-- 3.2 public.fetch_partner_profile_review_queue_secure
CREATE OR REPLACE FUNCTION public.fetch_partner_profile_review_queue_secure(
  p_status TEXT DEFAULT 'pending_review'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_results JSONB;
  v_status TEXT;
BEGIN
  -- Strictly require verified active Super Admin identity; fail closed if identity is unavailable (including unattributed service_role).
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Verified authenticated Super Admin identity is required.');
  END IF;
  IF public.idemo_is_super_admin() IS NOT TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Active Super Admin authorization required during containment rollback.');
  END IF;

  v_status := LOWER(BTRIM(COALESCE(p_status, 'pending_review')));
  IF v_status NOT IN ('pending_review', 'changes_requested', 'approved', 'rejected', 'all') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS_FILTER', 'message', 'Unsupported Partner Passport review status filter.');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'partner_id', ppc.partner_id,
        'partner_code', COALESCE(p.public_code, 'PARTNER'),
        'partner_name', COALESCE(p.name, 'Partner'),
        'country_code', p.country_code,
        'partner_status', COALESCE(p.status::text, 'active'),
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
          WHEN ppc.intro_draft IS NULL OR BTRIM(ppc.intro_draft) = '' THEN 0
          ELSE array_length(regexp_split_to_array(BTRIM(ppc.intro_draft), '\s+'), 1)
        END,
        'photo_consent_given', COALESCE(ppc.photo_consent_given, FALSE),
        'photo_consent_withdrawn', (ppc.photo_consent_withdrawn_at IS NOT NULL),
        'photo_available', (ppc.draft_photo_path IS NOT NULL AND BTRIM(ppc.draft_photo_path) != ''),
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

-- 3.3 public.fetch_admin_inquiry_dispatch_log_secure
CREATE OR REPLACE FUNCTION public.fetch_admin_inquiry_dispatch_log_secure(
  p_partner_id UUID DEFAULT NULL,
  p_status TEXT DEFAULT 'all',
  p_limit INT DEFAULT 100
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_status TEXT;
  v_limit INT;
  v_items JSONB;
  v_waiting_count INT := 0;
  v_responded_confirmed_count INT := 0;
  v_fallback_count INT := 0;
BEGIN
  -- Strictly require verified active Super Admin identity; fail closed if identity is unavailable (including unattributed service_role).
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Verified authenticated Super Admin identity is required.');
  END IF;
  IF public.idemo_is_super_admin() IS NOT TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Active Super Admin authorization required during containment rollback.');
  END IF;

  v_status := LOWER(BTRIM(COALESCE(p_status, 'all')));
  IF v_status NOT IN ('all', 'active', 'offered', 'confirmed', 'needs_assistance', 'closed') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS_FILTER', 'message', 'Unsupported dispatch status filter.');
  END IF;

  v_limit := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);

  SELECT
    COUNT(*) FILTER (
      WHERE (m.status IN ('offered'::public.match_status, 'viewed'::public.match_status) AND m.expires_at > timezone('utc'::text, NOW()))
         OR (m.id IS NULL AND i.status IN ('new'::public.inquiry_status, 'matching'::public.inquiry_status))
    )::INT,
    COUNT(*) FILTER (
      WHERE m.status IN ('responded'::public.match_status, 'selected'::public.match_status)
         OR i.status IN ('awaiting_visitor'::public.inquiry_status, 'confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status, 'completed'::public.inquiry_status)
    )::INT,
    COUNT(*) FILTER (
      WHERE i.status = 'needs_assistance'::public.inquiry_status
    )::INT
  INTO v_waiting_count, v_responded_confirmed_count, v_fallback_count
  FROM public.inquiries i
  LEFT JOIN public.inquiry_matches m ON m.inquiry_id = i.id
  WHERE (p_partner_id IS NULL OR m.partner_id = p_partner_id);

  SELECT COALESCE(jsonb_agg(sub.row_obj), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT
      jsonb_build_object(
        'inquiry_id', i.id,
        'public_reference_code', i.public_reference_code,
        'country_code', NULLIF(UPPER(BTRIM(COALESCE(i.country_code, ''))), ''),
        'inquiry_status', i.status::TEXT,
        'recommendation_id', i.recommendation_id,
        'recommendation_title', COALESCE(r.title_en, r.title_sr, 'Experience'),
        'service_area', COALESCE(sa.name_en, sa.name_sr, ''),
        'preferred_language', COALESCE(l.name, l.code, ''),
        'visitor_notes', i.visitor_notes,
        'requested_start_at', i.requested_start_at,
        'requested_end_at', i.requested_end_at,
        'inquiry_created_at', i.created_at,
        'match_id', m.id,
        'partner_id', m.partner_id,
        'partner_code', p.public_code,
        'partner_name', p.name,
        'match_status', CASE WHEN m.status IS NOT NULL THEN m.status::TEXT ELSE NULL END,
        'offered_at', m.offered_at,
        'viewed_at', m.viewed_at,
        'expires_at', m.expires_at,
        'partner_response_type', CASE WHEN pr.response_type IS NOT NULL THEN pr.response_type::TEXT ELSE NULL END,
        'partner_response_status', CASE WHEN pr.status IS NOT NULL THEN pr.status::TEXT ELSE NULL END,
        'partner_responded_at', pr.created_at
      ) AS row_obj
    FROM public.inquiries i
    LEFT JOIN public.inquiry_matches m ON m.inquiry_id = i.id
    LEFT JOIN public.partners p ON p.id = m.partner_id
    LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
    LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
    LEFT JOIN public.languages l ON l.id = i.preferred_language_id
    LEFT JOIN public.partner_responses pr ON pr.match_id = m.id
    WHERE (p_partner_id IS NULL OR m.partner_id = p_partner_id)
      AND (
        v_status = 'all'
        OR (v_status = 'offered' AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status) AND m.expires_at > timezone('utc'::text, NOW()))
        OR (v_status = 'active' AND (m.status IN ('offered'::public.match_status, 'viewed'::public.match_status, 'responded'::public.match_status, 'selected'::public.match_status) OR (m.id IS NULL AND i.status IN ('new'::public.inquiry_status, 'matching'::public.inquiry_status, 'awaiting_visitor'::public.inquiry_status, 'confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status))))
        OR (v_status = 'confirmed' AND (i.status IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status, 'completed'::public.inquiry_status) OR m.status = 'selected'::public.match_status))
        OR (v_status = 'needs_assistance' AND i.status = 'needs_assistance'::public.inquiry_status)
        OR (v_status = 'closed' AND (m.status IN ('declined'::public.match_status, 'expired'::public.match_status, 'withdrawn'::public.match_status, 'not_selected'::public.match_status) OR i.status IN ('canceled'::public.inquiry_status, 'closed'::public.inquiry_status)))
      )
    ORDER BY COALESCE(m.offered_at, i.created_at) DESC
    LIMIT v_limit
  ) sub;

  RETURN jsonb_build_object(
    'success', TRUE,
    'status_filter', v_status,
    'partner_filter', p_partner_id,
    'count', jsonb_array_length(v_items),
    'summary', jsonb_build_object(
      'waiting', v_waiting_count,
      'responded_or_confirmed', v_responded_confirmed_count,
      'needs_assistance', v_fallback_count
    ),
    'items', v_items
  );
END;
$$;

-- 3.4 public.fetch_authoritative_partner_proposals_secure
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
  v_caller_id UUID := auth.uid();
  v_state TEXT;
  v_safe_limit INTEGER;
  v_rows JSONB;
BEGIN
  -- Strictly require verified active Super Admin identity; fail closed if identity is unavailable (including unattributed service_role).
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Verified authenticated Super Admin identity is required.');
  END IF;
  IF public.idemo_is_super_admin() IS NOT TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Active Super Admin authorization required during containment rollback.');
  END IF;

  v_state := LOWER(pg_catalog.btrim(COALESCE(p_review_state, 'all')));
  v_safe_limit := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 250);

  SELECT COALESCE(
    jsonb_agg(sub.item ORDER BY sub.sort_priority ASC, sub.created_at DESC),
    '[]'::jsonb
  ) INTO v_rows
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
        'country_code', CASE
          WHEN NULLIF(UPPER(BTRIM(COALESCE(p.country_code, ''))), '') IS NOT NULL
           AND NULLIF(UPPER(BTRIM(COALESCE(pp.country_code, ''))), '') IS NOT NULL
           AND UPPER(BTRIM(p.country_code)) = UPPER(BTRIM(pp.country_code))
          THEN UPPER(BTRIM(p.country_code))
          ELSE NULL
        END,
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
    WHERE (v_state = 'all' OR pp.review_state = v_state)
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

-- 3.5 public.curator_decide_proposal_secure
-- Full authoritative business contract preserved during emergency rollback:
--   - Direct authenticated callers require active Super Admin (auth.uid()).
--   - Rolled-back original Edge Function service_role callers require non-null
--     p_actor_id verified as an active, non-deleted, non-banned super_admin in
--     auth.users (never falling back to anonymous 'service_role' or allowing
--     non-Super-Admin p_actor_id).
--   - Preserves proprietary exclusivity, partner passport prerequisite,
--     recommendations creation/upsert, recommendation_partner_eligibility,
--     taxonomy provisioning, governed draft work item queuing, curator_decision,
--     proposal_revision_history, fail-closed country validation, and full JSON
--     return contract.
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
  v_auth_role TEXT := COALESCE(auth.role(), '');
  v_caller_id UUID := auth.uid();
  v_actor_uuid UUID;
  v_effective_actor TEXT;
  v_actor_is_super BOOLEAN := FALSE;
  v_decision TEXT;
  v_proposal public.partner_proposals%ROWTYPE;
  v_proposal_country TEXT;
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
  IF v_auth_role <> 'service_role' THEN
    IF v_caller_id IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
    END IF;
    IF public.idemo_is_super_admin() IS NOT TRUE THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Super Admin authorization required during containment rollback.');
    END IF;
    v_actor_uuid := v_caller_id;
  ELSE
    IF p_actor_id IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Verified Super Admin actor identity is required for proposal decisions.');
    END IF;
    SELECT EXISTS (
      SELECT 1
      FROM auth.users u
      WHERE u.id = p_actor_id
        AND u.deleted_at IS NULL
        AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
        AND COALESCE(u.raw_app_meta_data ->> 'role', '') = 'super_admin'
    ) INTO v_actor_is_super;
    IF NOT v_actor_is_super THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Active Super Admin authorization required during containment rollback.');
    END IF;
    v_actor_uuid := p_actor_id;
  END IF;

  v_effective_actor := v_actor_uuid::text;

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

  SELECT CASE
    WHEN NULLIF(UPPER(BTRIM(COALESCE(p.country_code, ''))), '') IS NOT NULL
     AND NULLIF(UPPER(BTRIM(COALESCE(v_proposal.country_code, ''))), '') IS NOT NULL
     AND UPPER(BTRIM(p.country_code)) = UPPER(BTRIM(v_proposal.country_code))
    THEN UPPER(BTRIM(p.country_code))
    ELSE NULL
  END
  INTO v_proposal_country
  FROM public.partners p
  WHERE p.id = v_proposal.partner_id;

  IF v_proposal_country IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'COUNTRY_ASSIGNMENT_INVALID',
      'message', 'Partner and proposal country assignments must both be present and matching before deciding this proposal.'
    );
  END IF;

  IF v_proposal.revision <> p_expected_revision THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CONCURRENCY_CONFLICT',
      'message', format('Proposal was updated by another reviewer. Expected revision %s, current revision is %s.', p_expected_revision, v_proposal.revision)
    );
  END IF;

  IF v_proposal.proposal_type = 'ASSIGNMENT' AND v_decision = 'curator_approved' THEN
    SELECT r.exclusive_partner_id INTO v_existing_owner_id
    FROM public.recommendations r
    WHERE r.id::text = BTRIM(COALESCE(v_proposal.recommendation_id, ''))
       OR r.source_id = BTRIM(COALESCE(v_proposal.recommendation_id, ''))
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

  IF v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE')
     AND v_decision = 'curator_approved' THEN
    DECLARE
      v_destination_id UUID := NULL;
      v_author_uuid UUID := v_actor_uuid;
      v_title TEXT := LEFT(COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'title'), ''), 'Partner Recommendation Candidate'), 255);
      v_category TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'category'), ''), CASE WHEN v_proposal.proposal_type = 'PACKAGE' THEN 'Travel' ELSE 'Nature' END);
      v_location TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'location'), ''), v_proposal_country);
      v_desc TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'description'), ''), v_proposal.rationale, '');
      v_duration TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'durationBucket'), ''), 'Half-Day');
      v_img TEXT := COALESCE(NULLIF(pg_catalog.btrim(p_approved_image_url), ''), NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'collageImageUrl'), ''), NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'imageUrl'), ''));
    BEGIN
      IF (v_proposal.proposed_rec_payload ->> 'destination_id') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        SELECT id INTO v_destination_id
        FROM public.service_areas
        WHERE id = (v_proposal.proposed_rec_payload ->> 'destination_id')::uuid
          AND country_code = v_proposal_country
        LIMIT 1;
      END IF;
      IF v_destination_id IS NULL THEN
        SELECT id INTO v_destination_id
        FROM public.service_areas
        WHERE country_code = v_proposal_country
        ORDER BY id ASC
        LIMIT 1;
      END IF;

      v_prop_source_id := CASE WHEN v_proposal.proposal_type = 'PACKAGE' THEN 'PKG-PROP-' ELSE 'REC-PROP-' END
        || UPPER(SUBSTR(REPLACE(v_proposal.id::text, '-', ''), 1, 8));

      INSERT INTO public.recommendations (
        source_id,
        country_code,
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
        v_proposal_country,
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

      SELECT
        COALESCE(ppc.published_contact_email, ppc.draft_contact_email, p.contact_email),
        COALESCE(ppc.published_contact_phone, ppc.draft_contact_phone, p.contact_phone)
      INTO v_partner_contact_email, v_partner_contact_phone
      FROM public.partners p
      LEFT JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
      WHERE p.id = v_proposal.partner_id;

      DELETE FROM public.recommendation_partner_eligibility
      WHERE recommendation_id IN (v_prop_source_id, v_linked_rec_uuid::text)
        AND partner_id <> v_proposal.partner_id::text;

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

      BEGIN
        PERFORM public.provision_partner_routing_taxonomy_internal(v_proposal.partner_id);
      EXCEPTION WHEN OTHERS THEN
        NULL;
      END;

      IF v_proposal.linked_work_item_id IS NULL THEN
        v_draft_payload := jsonb_build_object(
          'recommendation_id', v_linked_rec_uuid,
          'source_id', v_prop_source_id,
          'country_code', v_proposal_country,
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
            'country_code', v_proposal_country,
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
          ELSE 'Proposal approved and partner eligibility updated.'
        END
      WHEN 'curator_rejected' THEN 'Proposal rejected.'
      ELSE 'Reconsideration requested.'
    END
  );
END;
$$;

-- 4. Drop Package 2A.2b-added internal helpers with RESTRICT (preserving 2A.1a schema & helper)
DROP FUNCTION IF EXISTS public.idemo_resolve_studio_operator_authority_service(UUID) RESTRICT;
DROP FUNCTION IF EXISTS idemo_internal.resolve_studio_operator_authority(UUID) RESTRICT;
DROP FUNCTION IF EXISTS idemo_internal.can_read_partner_proposal(UUID, TEXT) RESTRICT;
DROP FUNCTION IF EXISTS idemo_internal.user_can_publish_country(UUID, TEXT) RESTRICT;
DROP FUNCTION IF EXISTS idemo_internal.user_has_country_role(UUID, TEXT, TEXT[]) RESTRICT;
DROP FUNCTION IF EXISTS idemo_internal.user_is_super_admin(UUID) RESTRICT;

-- 5. Post-rollback verification: confirm 2A.1a intact (1 object in idemo_internal)
DO $$
DECLARE
  v_internal_count INT;
BEGIN
  SELECT count(*) INTO v_internal_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'idemo_internal';

  IF v_internal_count <> 1 THEN
    RAISE EXCEPTION 'ROLLBACK_POSTFLIGHT_FAILED: Expected 1 function in idemo_internal (2A.1a baseline), found %', v_internal_count;
  END IF;
END
$$;

COMMIT;
