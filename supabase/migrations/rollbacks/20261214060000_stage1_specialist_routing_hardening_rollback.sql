-- =============================================================================
-- IDEMO OPTION D REFINED — STAGE 1 COMPATIBILITY-SAFE OPERATIONAL ROLLBACK
-- Target Migration: 20261214060000_stage1_specialist_routing_hardening.sql
--
-- IMPORTANT DISTINCTION — TWO ROLLBACK MODES:
--   1. COMPATIBILITY-SAFE OPERATIONAL ROLLBACK (DEFAULT — EXECUTED BY THIS FILE):
--      - Removes the 5 Stage 1 Studio capability management RPCs cleanly.
--      - Preserves public.capabilities, public.recommendation_capabilities, and
--        public.partner_capabilities non-destructively (zero data deletion).
--      - Restores pre-Stage-1 public.create_public_inquiry routing structure WITH
--        two essential safety guards retained:
--          (a) Legacy Blanket Client Capability Array Safeguard: ignores client
--              arrays that send all catalog capabilities (or unknown UUIDs), so
--              older cached clients reading the 6 seeded rows in public.capabilities
--              NEVER accidentally restrict ordinary enquiries.
--          (b) Mandatory DB Specialist Protection Preservation: if any
--              recommendation already has requirement_level = 'required' rows in
--              public.recommendation_capabilities, those mandatory specialist
--              requirements remain enforced and cannot be silently bypassed or
--              stripped by rolling back.
--   2. EXACT HISTORICAL RESTORATION (NOT EXECUTED — DOCUMENTED AT BOTTOM):
--      - Restoring the literal byte-for-byte pre-Stage-1 RPC from
--        20261214020000_partner_privileges_foundation.sql is UNSAFE whenever
--        public.capabilities has >= 1 row (older cached clients will submit all
--        seeded capability IDs on ordinary enquiries and match 0 partners) OR
--        whenever recommendation_capabilities has specialist assignments.
--      - Exact historical restoration may ONLY be used in an environment verified
--        to have 0 rows in public.capabilities, 0 rows in
--        public.recommendation_capabilities, and 0 rows in public.partner_capabilities.
--
-- DO NOT EXECUTE AUTOMATICALLY. Run only upon explicit rollback authorization.
-- =============================================================================

-- 1. Drop Stage 1 Studio capability RPCs
DROP FUNCTION IF EXISTS public.studio_set_partner_capability(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.studio_get_partner_capabilities(UUID);
DROP FUNCTION IF EXISTS public.studio_set_recommendation_capability(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS public.studio_get_recommendation_capabilities(UUID);
DROP FUNCTION IF EXISTS public.studio_list_capabilities();

-- 2. Restore Compatibility-Safe Operational Rollback of public.create_public_inquiry (18 parameters)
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
    p_client_request_id UUID DEFAULT NULL,
    p_made_in_serbia_offer_id UUID DEFAULT NULL,
    p_party_size INTEGER DEFAULT NULL,
    p_partner_privilege_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_inquiry_id UUID;
    v_public_ref VARCHAR(20);
    v_raw_token TEXT;
    v_token_hash TEXT;
    v_visitor_notes_clean TEXT;
    v_visitor_auth_id UUID;
    v_cap_ids UUID[] := ARRAY[]::uuid[];
    v_db_required_cap_ids UUID[] := ARRAY[]::uuid[];
    v_client_valid_cap_ids UUID[] := ARRAY[]::uuid[];
    v_total_catalog_caps INTEGER := 0;
    v_cap_id UUID;
    v_queue_order INTEGER := 1;
    v_partner_record RECORD;
    v_first_partner_id UUID := NULL;
    v_match_id UUID := NULL;
    v_meta JSONB;
    v_result JSONB;
    v_expiry_interval INTERVAL := INTERVAL '30 minutes';
    v_expires_at TIMESTAMP WITH TIME ZONE;
    v_existing_id UUID;
    v_existing_ref VARCHAR(20);
    v_existing_count INTEGER;
    v_has_explicit_eligibility BOOLEAN := FALSE;
    v_rec_source_id TEXT := NULL;
    v_rec_service_area_id UUID := NULL;
    v_effective_service_area_id UUID := NULL;
    v_exclusive_partner_id UUID := NULL;
    v_is_proprietary BOOLEAN := FALSE;
    v_offer public.made_in_serbia_offers%ROWTYPE;
    v_priv public.partner_privileges%ROWTYPE;
    v_resolved_rec_id UUID := p_recommendation_id;
    v_resolved_start_at TIMESTAMP WITH TIME ZONE := p_requested_start_at;
    v_resolved_end_at TIMESTAMP WITH TIME ZONE := p_requested_end_at;
    v_partner_active BOOLEAN := FALSE;
    v_partner_priv_allowed BOOLEAN := FALSE;
    v_cap_verified BOOLEAN := FALSE;
    v_role_verified BOOLEAN := FALSE;
    v_timeout_setting TEXT;
    v_mis_timeout INTERVAL := INTERVAL '12 hours';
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

    IF p_made_in_serbia_offer_id IS NOT NULL AND p_partner_privilege_id IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot combine made_in_serbia_offer_id and partner_privilege_id in one inquiry.' USING ERRCODE = '22000';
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

    -- BRANCH A1: PARTNER PRIVATE PRIVILEGE
    IF p_partner_privilege_id IS NOT NULL THEN
        SELECT * INTO v_priv
        FROM public.partner_privileges
        WHERE id = p_partner_privilege_id
        FOR SHARE;

        IF v_priv.id IS NULL THEN
            RAISE EXCEPTION 'Selected private opening was not found.' USING ERRCODE = '22000';
        END IF;

        IF v_priv.status <> 'active' THEN
            RAISE EXCEPTION 'This private opening is no longer active.' USING ERRCODE = '22000';
        END IF;

        IF v_priv.expires_at <= NOW() THEN
            RAISE EXCEPTION 'This private opening has expired.' USING ERRCODE = '22000';
        END IF;

        IF v_priv.spots_remaining <= 0 THEN
            RAISE EXCEPTION 'All spots for this private opening have already been claimed.' USING ERRCODE = '22000';
        END IF;

        SELECT
          (status = 'active'::public.partner_status),
          COALESCE(can_publish_privileges, FALSE)
        INTO v_partner_active, v_partner_priv_allowed
        FROM public.partners
        WHERE id = v_priv.partner_id;

        IF NOT (COALESCE(v_partner_active, FALSE) AND COALESCE(v_partner_priv_allowed, FALSE)) THEN
            RAISE EXCEPTION 'This partner is not currently active for private openings.' USING ERRCODE = '22000';
        END IF;

        v_expires_at := LEAST(NOW() + INTERVAL '4 hours', v_priv.expires_at);
        v_resolved_rec_id := COALESCE(p_recommendation_id, v_priv.recommendation_id);

        BEGIN
            INSERT INTO public.inquiries (
                recommendation_id, visitor_auth_user_id, status, visitor_notes,
                preferred_language_id, service_area_id, requested_start_at, requested_end_at,
                public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
                inquiry_domain, partner_privilege_id, party_size
            ) VALUES (
                v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
                p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
                v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
                'partner_privilege', v_priv.id, p_party_size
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

        INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
        VALUES (v_inquiry_id, v_priv.partner_id, 1, 'offered'::public.candidate_status);

        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_priv.partner_id, 'offered'::public.match_status, NOW(), v_expires_at)
        RETURNING id INTO v_match_id;

        UPDATE public.inquiries
        SET status = 'matching'::public.inquiry_status
        WHERE id = v_inquiry_id;

        v_meta := jsonb_build_object(
            'public_reference_code', v_public_ref,
            'inquiry_domain', 'partner_privilege',
            'partner_privilege_id', v_priv.id,
            'country_code', v_priv.country_code,
            'party_size', p_party_size,
            'candidates_count', 1,
            'has_active_offer', true,
            'matched_partner_id', v_priv.partner_id,
            'client_request_id', p_client_request_id
        );

        INSERT INTO public.audit_logs (
            actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
        ) VALUES (
            v_visitor_auth_id,
            CASE WHEN v_visitor_auth_id IS NOT NULL THEN 'visitor_authenticated' ELSE 'visitor_anonymous' END,
            'inquiry_created', 'inquiries', v_inquiry_id, 'success', v_meta
        );

        RETURN jsonb_build_object(
            'inquiry_id', v_inquiry_id,
            'public_reference_code', v_public_ref,
            'raw_recovery_token', v_raw_token,
            'candidates_count', 1,
            'first_partner_id', v_priv.partner_id,
            'first_match_id', v_match_id,
            'expires_at', v_expires_at,
            'inquiry_domain', 'partner_privilege',
            'partner_privilege_id', v_priv.id,
            'country_code', v_priv.country_code
        );
    END IF;

    -- BRANCH A2: MADE IN COUNTRY SCHEDULED TASTING
    IF p_made_in_serbia_offer_id IS NOT NULL THEN
        SELECT * INTO v_offer
        FROM public.made_in_serbia_offers
        WHERE id = p_made_in_serbia_offer_id
        FOR SHARE;

        IF v_offer.id IS NULL THEN
            RAISE EXCEPTION 'Selected tasting session was not found.' USING ERRCODE = '22000';
        END IF;

        IF v_offer.status <> 'published' THEN
            RAISE EXCEPTION 'This tasting session is no longer open for requests.' USING ERRCODE = '22000';
        END IF;

        IF v_offer.request_deadline <= (NOW() + INTERVAL '30 minutes') THEN
            RAISE EXCEPTION 'The request deadline for this tasting session has passed.' USING ERRCODE = '22000';
        END IF;

        IF p_party_size IS NULL OR p_party_size < v_offer.min_guests OR p_party_size > v_offer.max_guests THEN
            RAISE EXCEPTION 'Party size must be between % and % guests for this session.', v_offer.min_guests, v_offer.max_guests USING ERRCODE = '22000';
        END IF;

        SELECT EXISTS (
            SELECT 1 FROM public.partners
            WHERE id = v_offer.partner_id
              AND status = 'active'::public.partner_status
        ) INTO v_partner_active;

        SELECT EXISTS (
            SELECT 1 FROM public.partner_made_in_serbia_capabilities
            WHERE partner_id = v_offer.partner_id
              AND role = 'tasting_host'
              AND is_enabled = TRUE
              AND verification_status = 'verified'
        ) INTO v_cap_verified;

        SELECT EXISTS (
            SELECT 1 FROM public.partner_made_in_serbia_product_roles
            WHERE id = v_offer.product_role_id
              AND partner_id = v_offer.partner_id
              AND product_id = v_offer.product_id
              AND role = 'tasting_host'
              AND verification_status = 'verified'
        ) INTO v_role_verified;

        IF NOT (v_partner_active AND v_cap_verified AND v_role_verified) THEN
            RAISE EXCEPTION 'This tasting host is currently awaiting Studio verification.' USING ERRCODE = '22000';
        END IF;

        SELECT value INTO v_timeout_setting
        FROM public.system_settings
        WHERE key = 'made_in_serbia_partner_response_timeout'
        LIMIT 1;

        IF v_timeout_setting IS NOT NULL AND BTRIM(v_timeout_setting) <> '' THEN
            BEGIN
                v_mis_timeout := v_timeout_setting::INTERVAL;
            EXCEPTION WHEN OTHERS THEN
                v_mis_timeout := INTERVAL '12 hours';
            END;
        END IF;

        v_expires_at := LEAST(NOW() + v_mis_timeout, v_offer.request_deadline);
        v_resolved_start_at := v_offer.starts_at;
        v_resolved_end_at := v_offer.ends_at;
        v_resolved_rec_id := COALESCE(
            p_recommendation_id,
            (SELECT primary_recommendation_id FROM public.made_in_serbia_products WHERE id = v_offer.product_id)
        );

        BEGIN
            INSERT INTO public.inquiries (
                recommendation_id, visitor_auth_user_id, status, visitor_notes,
                preferred_language_id, service_area_id, requested_start_at, requested_end_at,
                public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
                inquiry_domain, made_in_serbia_offer_id, party_size
            ) VALUES (
                v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
                p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
                v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
                'made_in_serbia', v_offer.id, p_party_size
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

        INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
        VALUES (v_inquiry_id, v_offer.partner_id, 1, 'offered'::public.candidate_status);

        INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
        VALUES (v_inquiry_id, v_offer.partner_id, 'offered'::public.match_status, NOW(), v_expires_at)
        RETURNING id INTO v_match_id;

        UPDATE public.inquiries
        SET status = 'matching'::public.inquiry_status
        WHERE id = v_inquiry_id;

        v_meta := jsonb_build_object(
            'public_reference_code', v_public_ref,
            'inquiry_domain', 'made_in_serbia',
            'made_in_serbia_offer_id', v_offer.id,
            'party_size', p_party_size,
            'candidates_count', 1,
            'has_active_offer', true,
            'matched_partner_id', v_offer.partner_id,
            'client_request_id', p_client_request_id
        );

        INSERT INTO public.audit_logs (
            actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
        ) VALUES (
            v_visitor_auth_id,
            CASE WHEN v_visitor_auth_id IS NOT NULL THEN 'visitor_authenticated' ELSE 'visitor_anonymous' END,
            'inquiry_created', 'inquiries', v_inquiry_id, 'success', v_meta
        );

        RETURN jsonb_build_object(
            'inquiry_id', v_inquiry_id,
            'public_reference_code', v_public_ref,
            'raw_recovery_token', v_raw_token,
            'candidates_count', 1,
            'first_partner_id', v_offer.partner_id,
            'first_match_id', v_match_id,
            'expires_at', v_expires_at,
            'inquiry_domain', 'made_in_serbia',
            'made_in_serbia_offer_id', v_offer.id
        );
    END IF;

    -- BRANCH B: COMPATIBILITY-SAFE OPERATIONAL ROLLBACK ROUTING
    IF p_recommendation_id IS NULL THEN
        RAISE EXCEPTION 'recommendation_id is required for tour inquiries.' USING ERRCODE = '22000';
    END IF;

    -- Safeguard 1 (Mandatory Specialist Protection): Always enforce DB-configured
    -- mandatory recommendation_capabilities even after operational rollback so
    -- specialist recommendations never silently lose protection.
    SELECT COALESCE(array_agg(DISTINCT capability_id), ARRAY[]::uuid[])
    INTO v_db_required_cap_ids
    FROM public.recommendation_capabilities
    WHERE recommendation_id = p_recommendation_id
      AND requirement_level = 'required'::public.requirement_level;

    v_cap_ids := v_db_required_cap_ids;

    -- Safeguard 2 (Legacy Blanket Client Capability Array Protection):
    -- Older cached clients fetch all rows in public.capabilities (including the 6 seeded
    -- rows preserved by this rollback) and submit them on every ordinary enquiry.
    -- Ignore blanket arrays covering the full catalog and discard unknown UUIDs, while
    -- preserving ordinary enquiries for both legacy and updated clients.
    IF p_required_capability_ids IS NOT NULL AND array_length(p_required_capability_ids, 1) > 0 THEN
        SELECT COUNT(*)::int INTO v_total_catalog_caps FROM public.capabilities;

        SELECT COALESCE(array_agg(DISTINCT c.id), ARRAY[]::uuid[])
        INTO v_client_valid_cap_ids
        FROM public.capabilities c
        WHERE c.id = ANY(p_required_capability_ids);

        -- Never allow client arrays to weaken v_db_required_cap_ids; discard blanket catalog arrays
        IF array_length(v_client_valid_cap_ids, 1) IS NOT NULL
           AND (v_total_catalog_caps > 0 AND array_length(v_client_valid_cap_ids, 1) >= v_total_catalog_caps) THEN
            v_client_valid_cap_ids := ARRAY[]::uuid[];
        END IF;
    END IF;

    SELECT source_id, service_area_id, exclusive_partner_id, COALESCE(is_partner_proprietary, FALSE)
    INTO v_rec_source_id, v_rec_service_area_id, v_exclusive_partner_id, v_is_proprietary
    FROM public.recommendations
    WHERE id = p_recommendation_id;

    v_effective_service_area_id := COALESCE(v_rec_service_area_id, p_service_area_id);
    IF v_effective_service_area_id IS NULL THEN
        RAISE EXCEPTION 'Recommendation is missing a service area mapping.' USING ERRCODE = '22000';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility rpe_check
        JOIN public.partners p_check ON p_check.id::text = rpe_check.partner_id
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state = 'active'::public.routing_pool_state
          AND p_check.status = 'active'::public.partner_status
          AND p_check.is_open_for_inquiries = TRUE
    ) INTO v_has_explicit_eligibility;

    BEGIN
        INSERT INTO public.inquiries (
            recommendation_id, visitor_auth_user_id, status, visitor_notes,
            preferred_language_id, service_area_id, requested_start_at, requested_end_at,
            public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
            inquiry_domain
        ) VALUES (
            p_recommendation_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
            p_preferred_language_id, v_effective_service_area_id, p_requested_start_at, p_requested_end_at,
            v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
            'tour'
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

    IF COALESCE(array_length(v_cap_ids, 1), 0) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'required'::public.requirement_level)
            ON CONFLICT (inquiry_id, capability_id) DO NOTHING;
        END LOOP;
    END IF;

    IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.id = v_exclusive_partner_id
              AND p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = true
              AND (p.paused_until IS NULL OR p.paused_until <= NOW())
              AND (
                  COALESCE(array_length(v_cap_ids, 1), 0) = 0 OR
                  NOT EXISTS (
                      SELECT 1 FROM unnest(v_cap_ids) req_cap_id
                      WHERE req_cap_id NOT IN (
                          SELECT pc.capability_id FROM public.partner_capabilities pc
                          WHERE pc.partner_id = p.id
                            AND pc.status = 'approved'::public.moderation_status
                      )
                  )
              )
            LIMIT 1
        LOOP
            INSERT INTO public.inquiry_candidates (inquiry_id, partner_id, queue_order, candidate_status)
            VALUES (v_inquiry_id, v_partner_record.id, v_queue_order, 'queued'::public.candidate_status);

            v_first_partner_id := v_partner_record.id;
            v_queue_order := v_queue_order + 1;
        END LOOP;
    ELSE
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.status = 'active'::public.partner_status
            AND p.is_open_for_inquiries = true
            AND (p.paused_until IS NULL OR p.paused_until <= NOW())
            AND EXISTS (
                SELECT 1 FROM public.partner_service_areas psa
                WHERE psa.partner_id = p.id
                  AND psa.service_area_id = v_effective_service_area_id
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
                (v_has_explicit_eligibility = FALSE)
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
        'rollback_mode', 'compatibility_safe_operational_rollback',
        'mandatory_capabilities_preserved_count', COALESCE(array_length(v_cap_ids, 1), 0),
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

REVOKE ALL ON FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) TO service_role;

-- Note: public.inquiries.service_area_id remains nullable non-destructively so
-- any existing controlled-exception inquiries are never broken on rollback.

-- =============================================================================
-- REFERENCE NOTE — EXACT HISTORICAL RESTORATION (NOT EXECUTED ABOVE)
-- =============================================================================
-- Exact historical restoration of 20261214020000_partner_privileges_foundation.sql
-- is intentionally NOT the default rollback because:
--   1. If public.capabilities contains any rows (such as the 6 Stage 1 taxonomy
--      definitions), older cached frontends submit all rows in p_required_capability_ids,
--      and the exact historical RPC enforces them literally — causing ordinary
--      enquiries to match 0 partners.
--   2. If any recommendation has mandatory specialist rows in
--      public.recommendation_capabilities, the exact historical RPC allows client
--      arrays to override them.
-- Only restore the literal 20261214020000 function body if you have verified:
--   SELECT count(*) FROM public.capabilities;                -- MUST be 0
--   SELECT count(*) FROM public.recommendation_capabilities; -- MUST be 0
--   SELECT count(*) FROM public.partner_capabilities;        -- MUST be 0
-- =============================================================================
