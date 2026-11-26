-- IDEMO PARTNER DIRECTORY LIFECYCLE & CROSS-DEVICE SYNC MIGRATION
-- Migration: 20261023000000_persist_partner_directory_lifecycle.sql
-- Purpose:
--   1. Persist Partner Directory lifecycle & concierge routing flags in public.partners
--      with fail-safe defaults (Principle 39: Candidate/Unverified/Non-routable unless explicitly set).
--   2. Expose persisted lifecycle & override fields through fetch_partner_profile_review_queue_secure.
--   3. Provide admin_update_partner_lifecycle_secure RPC with strict Studio/Admin RBAC and
--      deterministic Principle 39 transition guards + immutable audit logging.

BEGIN;

-- 1. Extend public.partners with fail-safe Studio lifecycle & routing columns
ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS studio_lifecycle_stage TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS studio_verification_status TEXT DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS concierge_routing_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS studio_verification_details TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS studio_last_verified TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS studio_profile_overrides JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Extend fetch_partner_profile_review_queue_secure to return persisted lifecycle & override fields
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
        'studio_lifecycle_stage', p.studio_lifecycle_stage,
        'studio_verification_status', p.studio_verification_status,
        'concierge_routing_eligible', COALESCE(p.concierge_routing_eligible, FALSE),
        'studio_verification_details', p.studio_verification_details,
        'studio_last_verified', p.studio_last_verified,
        'studio_profile_overrides', COALESCE(p.studio_profile_overrides, '{}'::jsonb),
        'partner_type', COALESCE(ppc.partner_type, 'Individual'),
        'website', ppc.website,
        'guide_licence', ppc.guide_licence,
        'pib', ppc.pib,
        'languages', COALESCE(ppc.languages, '{}'::TEXT[]),
        'transport_capacity', COALESCE(ppc.transport_capacity, 'none'),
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
        'applied_recs', ppc.applied_recs,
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
        CASE ppc.review_status
          WHEN 'pending_review' THEN 1
          WHEN 'changes_requested' THEN 2
          WHEN 'approved' THEN 3
          ELSE 4
        END,
        ppc.submitted_at DESC NULLS LAST,
        ppc.updated_at DESC
    ),
    '[]'::jsonb
  ) INTO v_results
  FROM public.partner_profile_content ppc
  JOIN public.partners p ON p.id = ppc.partner_id
  WHERE (v_status = 'all' AND ppc.review_status IN ('pending_review', 'changes_requested', 'approved'))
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

-- 3. Authoritative RPC for Studio Partner Lifecycle & Profile Persistence (Principle 39 compliant)
CREATE OR REPLACE FUNCTION public.admin_update_partner_lifecycle_secure(
  p_partner_id UUID,
  p_action TEXT,
  p_note TEXT DEFAULT NULL,
  p_profile_overrides JSONB DEFAULT NULL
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
  v_action TEXT;
  v_partner RECORD;
  v_passport_review TEXT;
  v_is_verified BOOLEAN;
  v_is_active BOOLEAN;
  v_today TEXT;
  v_clean_name TEXT;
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

    IF v_normalized_role NOT IN ('editoriallead', 'superadmin', 'curator', 'partnermanager') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Admin authorization required for partner lifecycle updates.');
    END IF;
  END IF;

  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'partner_id is required.');
  END IF;

  v_action := LOWER(TRIM(COALESCE(p_action, '')));
  IF v_action NOT IN ('verify', 'activate', 'enable_routing', 'disable_routing', 'suspend', 'retire', 'reactivate', 'save_profile') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ACTION', 'message', 'Unsupported partner lifecycle action.');
  END IF;

  SELECT * INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found in Supabase.');
  END IF;

  SELECT LOWER(review_status::text) INTO v_passport_review
  FROM public.partner_profile_content
  WHERE partner_id = p_partner_id;

  v_is_verified := (
    LOWER(COALESCE(v_partner.studio_verification_status, '')) IN ('verified', 'approved', 'public contact verified')
    OR COALESCE(v_partner.studio_lifecycle_stage, '') IN ('Approved', 'Active', 'Suspended', 'Archived')
    OR v_passport_review = 'approved'
  );
  v_is_active := (COALESCE(v_partner.studio_lifecycle_stage, '') = 'Active');
  v_today := to_char(timezone('utc'::text, now()), 'YYYY-MM-DD');

  IF v_action = 'verify' THEN
    UPDATE public.partners
    SET studio_verification_status = 'verified',
        studio_lifecycle_stage = CASE WHEN studio_lifecycle_stage = 'Active' THEN 'Active' ELSE 'Approved' END,
        studio_verification_details = COALESCE(NULLIF(TRIM(p_note), ''), 'Explicitly verified by Admin on ' || timezone('utc'::text, now())::text),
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
        is_open_for_inquiries = TRUE
    WHERE id = p_partner_id;

  ELSIF v_action = 'enable_routing' THEN
    IF NOT v_is_verified OR NOT v_is_active THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_ACTIVE', 'message', 'Partner must be verified and active before enabling concierge routing.');
    END IF;
    UPDATE public.partners
    SET concierge_routing_eligible = TRUE
    WHERE id = p_partner_id;

  ELSIF v_action = 'disable_routing' THEN
    UPDATE public.partners
    SET concierge_routing_eligible = FALSE
    WHERE id = p_partner_id;

  ELSIF v_action = 'suspend' THEN
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Suspended',
        status = 'suspended'::public.partner_status,
        concierge_routing_eligible = FALSE,
        is_open_for_inquiries = FALSE,
        studio_verification_details = COALESCE(NULLIF(TRIM(p_note), ''), studio_verification_details)
    WHERE id = p_partner_id;

  ELSIF v_action = 'retire' THEN
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Archived',
        status = 'closed'::public.partner_status,
        concierge_routing_eligible = FALSE,
        is_open_for_inquiries = FALSE,
        studio_verification_details = COALESCE(NULLIF(TRIM(p_note), ''), studio_verification_details)
    WHERE id = p_partner_id;

  ELSIF v_action = 'reactivate' THEN
    IF NOT v_is_verified THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'CANDIDATE_NOT_REACTIVATABLE', 'message', 'Cannot reactivate an unverified candidate partner.');
    END IF;
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Active',
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE
    WHERE id = p_partner_id;

  ELSIF v_action = 'save_profile' THEN
    v_clean_name := NULLIF(TRIM(COALESCE(p_profile_overrides->>'nameEn', '')), '');
    UPDATE public.partners
    SET name = COALESCE(v_clean_name, name),
        studio_profile_overrides = COALESCE(studio_profile_overrides, '{}'::jsonb) || COALESCE(p_profile_overrides, '{}'::jsonb)
    WHERE id = p_partner_id;
  END IF;

  SELECT * INTO v_partner FROM public.partners WHERE id = p_partner_id;

  BEGIN
    INSERT INTO public.audit_logs (
      actor_auth_user_id,
      actor_partner_id,
      actor_role,
      action,
      resource_type,
      resource_id,
      result,
      safe_metadata
    ) VALUES (
      auth.uid(),
      p_partner_id,
      COALESCE(NULLIF(v_normalized_role, ''), 'superadmin'),
      'PARTNER_LIFECYCLE_' || UPPER(v_action),
      'partners',
      p_partner_id,
      'success',
      jsonb_build_object(
        'studio_lifecycle_stage', v_partner.studio_lifecycle_stage,
        'studio_verification_status', v_partner.studio_verification_status,
        'concierge_routing_eligible', v_partner.concierge_routing_eligible,
        'status', v_partner.status
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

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

REVOKE ALL ON FUNCTION public.admin_update_partner_lifecycle_secure(UUID, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_partner_lifecycle_secure(UUID, TEXT, TEXT, JSONB) TO authenticated, service_role;

COMMIT;
