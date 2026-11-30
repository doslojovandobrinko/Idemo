-- IDEMO UNIVERSAL PARTNER INQUIRY ROUTING READINESS MIGRATION
-- Migration: 20261026000000_universal_partner_routing_readiness.sql
-- Purpose:
--   1. Ensure EVERY active current and future partner automatically receives approved
--      Layer-A routing taxonomy rows (service areas, en/sr languages, capabilities)
--      when explicitly activated, enabled for routing, reactivated, or released by an Admin
--      (preserving Principle 39: never auto-activates unverified/candidate/suspended partners).
--   2. Backfill approved Layer-A routing taxonomy rows for all currently active partners.
--   3. Keep public.create_public_inquiry synchronized with priority_rank (1st -> 2nd -> 3rd),
--      UUID + source_id dual-key matching, and 30-minute SLA expiration.

BEGIN;

-- ============================================================================
-- 1. INTERNAL HELPER: Provision Approved Layer-A Routing Taxonomy for Active Partner
--    Strictly revoked from PUBLIC, anon, and authenticated; callable only from
--    RBAC-enforced SECURITY DEFINER Admin RPCs or service_role.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.provision_partner_routing_taxonomy_internal(
  p_partner_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN;
  END IF;

  -- Safety guard (Principle 39): only provision taxonomy for active partners
  IF NOT EXISTS (
    SELECT 1
    FROM public.partners p
    WHERE p.id = p_partner_id
      AND p.status = 'active'::public.partner_status
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.partner_service_areas (partner_id, service_area_id, status, reviewed_at)
  SELECT p_partner_id, sa.id, 'approved'::public.moderation_status, NOW()
  FROM public.service_areas sa
  ON CONFLICT (partner_id, service_area_id)
  DO UPDATE SET status = 'approved'::public.moderation_status, reviewed_at = NOW();

  INSERT INTO public.partner_languages (partner_id, language_id, status, reviewed_at)
  SELECT p_partner_id, l.id, 'approved'::public.moderation_status, NOW()
  FROM public.languages l
  WHERE LOWER(l.code) IN ('en', 'sr')
  ON CONFLICT (partner_id, language_id)
  DO UPDATE SET status = 'approved'::public.moderation_status, reviewed_at = NOW();

  INSERT INTO public.partner_capabilities (partner_id, capability_id, status, reviewed_at)
  SELECT p_partner_id, c.id, 'approved'::public.moderation_status, NOW()
  FROM public.capabilities c
  ON CONFLICT (partner_id, capability_id)
  DO UPDATE SET status = 'approved'::public.moderation_status, reviewed_at = NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.provision_partner_routing_taxonomy_internal(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_partner_routing_taxonomy_internal(UUID) TO service_role;

-- ============================================================================
-- 2. ONE-TIME BACKFILL: Provision Layer-A Taxonomy for All Currently Active Partners
-- ============================================================================
INSERT INTO public.partner_service_areas (partner_id, service_area_id, status, reviewed_at)
SELECT p.id, sa.id, 'approved'::public.moderation_status, NOW()
FROM public.partners p
CROSS JOIN public.service_areas sa
WHERE p.status = 'active'::public.partner_status
  AND p.is_open_for_inquiries = TRUE
ON CONFLICT (partner_id, service_area_id)
DO UPDATE SET status = 'approved'::public.moderation_status, reviewed_at = NOW();

INSERT INTO public.partner_languages (partner_id, language_id, status, reviewed_at)
SELECT p.id, l.id, 'approved'::public.moderation_status, NOW()
FROM public.partners p
CROSS JOIN public.languages l
WHERE p.status = 'active'::public.partner_status
  AND p.is_open_for_inquiries = TRUE
  AND LOWER(l.code) IN ('en', 'sr')
ON CONFLICT (partner_id, language_id)
DO UPDATE SET status = 'approved'::public.moderation_status, reviewed_at = NOW();

INSERT INTO public.partner_capabilities (partner_id, capability_id, status, reviewed_at)
SELECT p.id, c.id, 'approved'::public.moderation_status, NOW()
FROM public.partners p
CROSS JOIN public.capabilities c
WHERE p.status = 'active'::public.partner_status
  AND p.is_open_for_inquiries = TRUE
ON CONFLICT (partner_id, capability_id)
DO UPDATE SET status = 'approved'::public.moderation_status, reviewed_at = NOW();

-- ============================================================================
-- 3. UPDATE admin_update_partner_lifecycle_secure
--    Automatically provisions Layer-A taxonomy whenever an Admin explicitly
--    activates, enables routing for, or reactivates any current/future partner.
-- ============================================================================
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
  v_is_active := (COALESCE(v_partner.studio_lifecycle_stage, '') = 'Active' OR v_partner.status = 'active'::public.partner_status);
  v_today := to_char(timezone('utc'::text, NOW()), 'YYYY-MM-DD');

  IF v_action = 'verify' THEN
    UPDATE public.partners
    SET studio_verification_status = 'verified',
        studio_lifecycle_stage = CASE WHEN studio_lifecycle_stage = 'Active' THEN 'Active' ELSE 'Approved' END,
        studio_verification_details = COALESCE(NULLIF(TRIM(p_note), ''), 'Explicitly verified by Admin on ' || timezone('utc'::text, NOW())::text),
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
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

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
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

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
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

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

-- ============================================================================
-- 4. UPDATE select_and_release_partner_coverage_secure
--    Ensures active partners released to a recommendation automatically have
--    approved Layer-A routing taxonomy so inquiries immediately route to them.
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

  -- Provision Layer-A taxonomy if this partner is already active in public.partners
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

-- ============================================================================
-- 5. CANONICAL public.create_public_inquiry (UUID + source_id dual matching,
--    priority_rank 1st -> 2nd -> 3rd ordering, 30-minute SLA expiration)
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

    SELECT source_id INTO v_rec_source_id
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
        'has_explicit_eligibility', v_has_explicit_eligibility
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
        'expires_at', (NOW() + v_expiry_interval)
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.create_public_inquiry(
    UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
    VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID
) TO anon, authenticated, service_role;

COMMIT;
