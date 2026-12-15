-- =============================================================================
-- IDEMO OPTION D REFINED — STAGE 1: AUTHORITATIVE SPECIALIST CAPABILITY ROUTING HARDENING
-- Migration: 20261214060000_stage1_specialist_routing_hardening.sql
--
-- Governance Compliance:
--   - Governance Framework v1.0 (APPROVED, 23 July 2026)
--   - Principle 26 (Core Engine Architecture Freeze — surgical additive hardening only)
--   - Principle 36 (Supabase Single Source of Truth)
--   - Principle 39 (Human-Governed Partner Lifecycle — zero automatic specialist approval)
--   - Principle 41 (Frozen 4-Stage Visitor–Partner Handshake — completely untouched)
--
-- Guarantees:
--   1. Preserves EXACT 18-parameter public.create_public_inquiry signature & grants.
--   2. Preserves Branch A1 (Private Openings) and Branch A2 (Made in Country) verbatim.
--   3. Mandatory recommendation_capabilities (requirement_level = 'required') are ALWAYS
--      enforced authoritatively by PostgreSQL; client-supplied capability arrays can NEVER
--      override, replace, weaken, or bypass mandatory requirements.
--   4. Legacy cached clients sending blanket capability arrays cannot accidentally restrict
--      ordinary recommendations.
--   5. Preferred capabilities (requirement_level = 'preferred') act strictly as non-blocking
--      ranking preferences after priority_rank and before least-recently-offered fairness.
--   6. Zero silent general-partner fallback for mandatory specialist requirements, exclusive
--      partner ownership, or intentional idemo_selected restricted pools (active/suspended).
--      When zero qualified active partners exist, sets status = 'needs_assistance' with
--      zero ineligible inquiry_candidates.
--   7. Historical/preliminary/retired eligibility records (research, preliminary, or
--      inactive without any active/suspended idemo_selected row) do not falsely lock
--      ordinary recommendations.
--   8. Preserves strict RS/ME/HR/HU country isolation on service areas and preserves
--      existing public.languages records (including en-test) untouched.
--   9. Prepares initial specialist capability taxonomy definitions WITHOUT assigning
--      them to any existing recommendation or partner.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Prepare Initial Specialist Capability Definitions (Taxonomy Only — Unbound)
--    Zero existing recommendations or partners are modified or reclassified.
-- -----------------------------------------------------------------------------
INSERT INTO public.capabilities (code, label_en, label_sr)
VALUES
  ('botanical_herbal_guide', 'Botanical & Wild Herb Specialist', 'Specijalista za lekovito i samoniklo bilje'),
  ('apiary_honey_host', 'Traditional Beekeeping & Honey Host', 'Tradicionalno pčelarstvo i domaćin meda'),
  ('sacred_heritage_specialist', 'Sacred Heritage & Monastic History Specialist', 'Specijalista za sakralno i manastirsko nasleđe'),
  ('artisan_workshop_host', 'Traditional Craft & Artisan Workshop Host', 'Majstor starih zanata i radionica'),
  ('wine_cellar_specialist', 'Private Cellar, Wine & Spirits Specialist', 'Specijalista za privatne podrume, vino i rakiju'),
  ('living_history_specialist', 'Living History & Cultural Heritage Specialist', 'Specijalista za živu istoriju i kulturno nasleđe')
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 1b. Allow NULL inquiries.service_area_id for Governed Controlled Exceptions
--     (Multi-region and cross-border recommendations with service_area_id IS NULL
--      must never store an arbitrary fallback region on public.inquiries.)
-- -----------------------------------------------------------------------------
ALTER TABLE public.inquiries
  ALTER COLUMN service_area_id DROP NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. Authoritative Hardening of public.create_public_inquiry
--    EXACT 18-parameter signature preserved.
-- -----------------------------------------------------------------------------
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
    -- Authoritative Stage 1 specialist capability sets
    v_required_cap_ids UUID[] := ARRAY[]::uuid[];
    v_preferred_cap_ids UUID[] := ARRAY[]::uuid[];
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
    v_has_active_explicit_eligibility BOOLEAN := FALSE;
    v_has_restricted_eligibility BOOLEAN := FALSE;
    v_has_mandatory_capabilities BOOLEAN := FALSE;
    v_rec_source_id TEXT := NULL;
    v_rec_category TEXT := NULL;
    v_rec_country_code VARCHAR(8) := NULL;
    v_rec_service_area_id UUID := NULL;
    v_rec_metadata JSONB := '{}'::jsonb;
    v_geo_exception_type TEXT := NULL;
    v_is_controlled_exception BOOLEAN := FALSE;
    v_required_itinerary_sa_codes TEXT[] := ARRAY[]::TEXT[];
    v_required_itinerary_sa_ids UUID[] := ARRAY[]::UUID[];
    v_rec_sa_exists BOOLEAN := FALSE;
    v_rec_sa_active BOOLEAN := FALSE;
    v_rec_sa_country_code VARCHAR(8) := NULL;
    v_input_sa_exists BOOLEAN := FALSE;
    v_input_sa_active BOOLEAN := FALSE;
    v_input_sa_country_code VARCHAR(8) := NULL;
    v_effective_service_area_id UUID := NULL;
    v_effective_country_code VARCHAR(8) := 'RS';
    v_client_service_area_overridden BOOLEAN := FALSE;
    v_missing_authoritative_service_area BOOLEAN := FALSE;
    v_is_multi_region_or_transfer BOOLEAN := FALSE;
    v_exclusive_partner_id UUID := NULL;
    v_is_proprietary BOOLEAN := FALSE;
    -- Made in Serbia scheduled tasting state
    v_offer public.made_in_serbia_offers%ROWTYPE;
    -- All-country Partner Private Privilege state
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
    -- 1. Atomic double-tap idempotency via client_request_id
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

    -- ========================================================================
    -- BRANCH A1: PARTNER PRIVATE PRIVILEGE (DIRECT SINGLE-PARTNER — UNCHANGED)
    -- ========================================================================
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
                inquiry_domain, partner_privilege_id, party_size, country_code
            ) VALUES (
                v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
                p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
                v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
                'partner_privilege', v_priv.id, p_party_size, COALESCE(v_priv.country_code, 'RS')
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

        -- Direct single-partner routing (never cascades to unrelated partners)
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

    -- ========================================================================
    -- BRANCH A2: MADE IN COUNTRY SCHEDULED TASTING (DIRECT SINGLE-HOST — UNCHANGED)
    -- ========================================================================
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
        SELECT COALESCE(country_code, 'RS') INTO v_effective_country_code
        FROM public.made_in_serbia_products
        WHERE id = v_offer.product_id;

        BEGIN
            INSERT INTO public.inquiries (
                recommendation_id, visitor_auth_user_id, status, visitor_notes,
                preferred_language_id, service_area_id, requested_start_at, requested_end_at,
                public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
                inquiry_domain, made_in_serbia_offer_id, party_size, country_code
            ) VALUES (
                v_resolved_rec_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
                p_preferred_language_id, p_service_area_id, v_resolved_start_at, v_resolved_end_at,
                v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
                'made_in_serbia', v_offer.id, p_party_size, COALESCE(v_effective_country_code, 'RS')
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

    -- ========================================================================
    -- BRANCH B: STAGE 1 AUTHORITATIVE TOUR & SPECIALIST ROUTING
    -- ========================================================================
    IF p_recommendation_id IS NULL THEN
        RAISE EXCEPTION 'recommendation_id is required for tour inquiries.' USING ERRCODE = '22000';
    END IF;

    -- B1. Load authoritative recommendation ownership, category, country, service area, and metadata
    SELECT
        source_id,
        category,
        exclusive_partner_id,
        COALESCE(is_partner_proprietary, FALSE),
        country_code,
        service_area_id,
        COALESCE(metadata, '{}'::jsonb)
    INTO
        v_rec_source_id,
        v_rec_category,
        v_exclusive_partner_id,
        v_is_proprietary,
        v_rec_country_code,
        v_rec_service_area_id,
        v_rec_metadata
    FROM public.recommendations
    WHERE id = p_recommendation_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected recommendation was not found.' USING ERRCODE = '22000';
    END IF;

    v_geo_exception_type := NULLIF(
        LOWER(BTRIM(COALESCE(v_rec_metadata->'geographical_routing_exception'->>'type', ''))),
        ''
    );
    v_is_controlled_exception := (
        v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey', 'cross_border')
    );

    -- Optional full itinerary regional coverage requirements (e.g. Rec 91: sa-belgrade-001 + sa-west-003,
    -- or Rec 94 multi_region_journey: sa-sumadija-004 + sa-east-005).
    SELECT COALESCE(array_agg(DISTINCT code_val), ARRAY[]::TEXT[])
    INTO v_required_itinerary_sa_codes
    FROM (
        SELECT jsonb_array_elements_text(v_rec_metadata->'itinerary_required_service_area_codes') AS code_val
        WHERE jsonb_typeof(v_rec_metadata->'itinerary_required_service_area_codes') = 'array'
        UNION ALL
        SELECT jsonb_array_elements_text(v_rec_metadata->'geographical_routing_exception'->'required_service_area_codes') AS code_val
        WHERE jsonb_typeof(v_rec_metadata->'geographical_routing_exception'->'required_service_area_codes') = 'array'
    ) req_codes
    WHERE BTRIM(COALESCE(code_val, '')) <> '';

    IF COALESCE(array_length(v_required_itinerary_sa_codes, 1), 0) > 0 THEN
        SELECT COALESCE(array_agg(DISTINCT sa.id), ARRAY[]::UUID[])
        INTO v_required_itinerary_sa_ids
        FROM public.service_areas sa
        WHERE sa.code = ANY(v_required_itinerary_sa_codes)
          AND UPPER(COALESCE(sa.country_code, 'RS')) = UPPER(COALESCE(v_rec_country_code, 'RS'));
    END IF;

    v_is_multi_region_or_transfer := (
        v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey')
        OR UPPER(COALESCE(v_rec_source_id, '')) LIKE 'PKG-%'
        OR LOWER(COALESCE(v_rec_category, '')) ~ '(transfer|multi[- ]?day|package|circuit|cross[- ]?region)'
    );

    -- B2. Authoritative Backend Geographical Service Area Resolution
    --     - When recommendation has an authoritative service_area_id, ALWAYS enforce it.
    --     - Never allow a client-supplied region (same-country or cross-country) to override
    --       a valid authoritative recommendation service_area_id.
    --     - Governed controlled exceptions (multi_region_alternative, multi_region_journey,
    --       cross_border) are supported cleanly without arbitrary region invention.
    IF p_service_area_id IS NOT NULL THEN
        SELECT
            TRUE,
            (
                COALESCE((to_jsonb(sa)->>'is_active')::boolean, TRUE) = TRUE
                AND LOWER(COALESCE(to_jsonb(sa)->>'status', 'active')) NOT IN ('inactive', 'archived', 'disabled')
            ),
            sa.country_code
        INTO
            v_input_sa_exists,
            v_input_sa_active,
            v_input_sa_country_code
        FROM public.service_areas sa
        WHERE sa.id = p_service_area_id;
    END IF;

    IF v_rec_service_area_id IS NOT NULL THEN
        SELECT
            TRUE,
            (
                COALESCE((to_jsonb(sa)->>'is_active')::boolean, TRUE) = TRUE
                AND LOWER(COALESCE(to_jsonb(sa)->>'status', 'active')) NOT IN ('inactive', 'archived', 'disabled')
            ),
            sa.country_code
        INTO
            v_rec_sa_exists,
            v_rec_sa_active,
            v_rec_sa_country_code
        FROM public.service_areas sa
        WHERE sa.id = v_rec_service_area_id;

        IF NOT COALESCE(v_rec_sa_exists, FALSE) OR NOT COALESCE(v_rec_sa_active, FALSE) THEN
            RAISE EXCEPTION 'Authoritative service area for this recommendation is inactive or invalid.' USING ERRCODE = '22000';
        END IF;

        IF v_rec_country_code IS NOT NULL
           AND v_rec_sa_country_code IS NOT NULL
           AND UPPER(v_rec_sa_country_code) <> UPPER(v_rec_country_code) THEN
            RAISE EXCEPTION 'Authoritative service area country (%) does not match recommendation country (%).', v_rec_sa_country_code, v_rec_country_code USING ERRCODE = '22000';
        END IF;

        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), UPPER(v_rec_sa_country_code), 'RS');
        v_effective_service_area_id := v_rec_service_area_id;
        v_client_service_area_overridden := (p_service_area_id IS DISTINCT FROM v_rec_service_area_id);
    ELSIF v_geo_exception_type = 'multi_region_alternative' THEN
        -- Multi-region experience with alternative destinations (e.g. Recs 43, 53, 63, 93):
        -- Use a valid active in-country destination if explicitly supplied; otherwise NULL
        -- (matches verified nationwide partners or safely routes to needs_assistance).
        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), 'RS');
        IF p_service_area_id IS NOT NULL THEN
            IF NOT COALESCE(v_input_sa_exists, FALSE) OR NOT COALESCE(v_input_sa_active, FALSE) THEN
                RAISE EXCEPTION 'Selected destination service area is inactive or invalid.' USING ERRCODE = '22000';
            END IF;
            IF UPPER(COALESCE(v_input_sa_country_code, '')) <> UPPER(v_effective_country_code) THEN
                RAISE EXCEPTION 'Service area does not match the recommendation country (%).', v_effective_country_code USING ERRCODE = '22000';
            END IF;
            v_effective_service_area_id := p_service_area_id;
        ELSE
            v_effective_service_area_id := NULL;
        END IF;
    ELSIF v_geo_exception_type IN ('multi_region_journey', 'cross_border') THEN
        -- Multi-region full-itinerary journeys (Rec 94) & cross-border exceptions (Recs 77, 85):
        -- Never accept or store an arbitrary single domestic client service area.
        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), 'RS');
        v_effective_service_area_id := NULL;
        v_client_service_area_overridden := (p_service_area_id IS NOT NULL);
    ELSE
        -- Unintentionally unmapped recommendation (no authoritative service_area_id and no controlled exception):
        -- Do NOT invent a mapping or silently select the first region in the country.
        v_missing_authoritative_service_area := TRUE;
        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), UPPER(v_input_sa_country_code), 'RS');

        IF p_service_area_id IS NULL
           OR NOT COALESCE(v_input_sa_exists, FALSE)
           OR NOT COALESCE(v_input_sa_active, FALSE) THEN
            RAISE EXCEPTION 'Recommendation is missing an authoritative service area mapping.' USING ERRCODE = '22000';
        END IF;

        IF v_rec_country_code IS NOT NULL
           AND UPPER(COALESCE(v_input_sa_country_code, '')) <> UPPER(v_rec_country_code) THEN
            RAISE EXCEPTION 'Service area does not match the recommendation country (%).', v_rec_country_code USING ERRCODE = '22000';
        END IF;

        v_effective_service_area_id := p_service_area_id;
    END IF;

    -- B3. Authoritative DB-side Mandatory & Preferred Capability Resolution
    --     Client-supplied p_required_capability_ids can NEVER override, replace, weaken,
    --     or bypass mandatory recommendation_capabilities (requirement_level = 'required').
    SELECT COALESCE(array_agg(DISTINCT rc.capability_id), ARRAY[]::uuid[])
    INTO v_required_cap_ids
    FROM public.recommendation_capabilities rc
    WHERE rc.recommendation_id = p_recommendation_id
      AND rc.requirement_level = 'required'::public.requirement_level;

    SELECT COALESCE(array_agg(DISTINCT rc.capability_id), ARRAY[]::uuid[])
    INTO v_preferred_cap_ids
    FROM public.recommendation_capabilities rc
    WHERE rc.recommendation_id = p_recommendation_id
      AND rc.requirement_level = 'preferred'::public.requirement_level;

    -- Sanitize optional client-supplied capability IDs:
    --   - Discard unknown/invalid UUIDs not present in public.capabilities
    --   - Detect & ignore legacy blanket arrays containing every capability in the catalog
    --   - Merge any remaining valid client capability IDs ONLY as non-blocking preferences
    IF p_required_capability_ids IS NOT NULL AND array_length(p_required_capability_ids, 1) > 0 THEN
        SELECT COUNT(*)::int INTO v_total_catalog_caps FROM public.capabilities;

        SELECT COALESCE(array_agg(DISTINCT c.id), ARRAY[]::uuid[])
        INTO v_client_valid_cap_ids
        FROM public.capabilities c
        WHERE c.id = ANY(p_required_capability_ids);

        IF array_length(v_client_valid_cap_ids, 1) IS NOT NULL
           AND NOT (v_total_catalog_caps > 0 AND array_length(v_client_valid_cap_ids, 1) >= v_total_catalog_caps) THEN
            SELECT COALESCE(array_agg(DISTINCT cap_id), ARRAY[]::uuid[])
            INTO v_preferred_cap_ids
            FROM unnest(v_preferred_cap_ids || v_client_valid_cap_ids) AS cap_id
            WHERE NOT (cap_id = ANY(v_required_cap_ids));
        END IF;
    END IF;

    v_has_mandatory_capabilities := (COALESCE(array_length(v_required_cap_ids, 1), 0) > 0);

    -- B4. Authoritative Explicit Eligibility State Check
    --     - active_explicit: preserves all existing active idemo_selected eligibility pools
    --     - restricted_eligibility: active OR suspended idemo_selected rows denote an
    --       intentional restricted eligibility list (never falls back to general partners
    --       when temporarily suspended or paused).
    --     - Historical/draft research/preliminary/retired inactive rows with zero
    --       active/suspended idemo_selected rows do NOT silently lock ordinary recs.
    SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility rpe_check
        JOIN public.partners p_check ON p_check.id::text = rpe_check.partner_id
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state = 'active'::public.routing_pool_state
          AND p_check.status = 'active'::public.partner_status
          AND p_check.is_open_for_inquiries = TRUE
    ) INTO v_has_active_explicit_eligibility;

    SELECT EXISTS (
        SELECT 1
        FROM public.recommendation_partner_eligibility rpe_check
        JOIN public.partners p_check ON p_check.id::text = rpe_check.partner_id
        WHERE rpe_check.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
          AND rpe_check.qualification_state = 'idemo_selected'::public.qualification_state
          AND rpe_check.routing_state IN ('active'::public.routing_pool_state, 'suspended'::public.routing_pool_state)
          AND p_check.status = 'active'::public.partner_status
          AND p_check.is_open_for_inquiries = TRUE
    ) INTO v_has_restricted_eligibility;

    -- B5. Insert Inquiry + Private Contacts + Consent + Authoritative Capability Records
    BEGIN
        INSERT INTO public.inquiries (
            recommendation_id, visitor_auth_user_id, status, visitor_notes,
            preferred_language_id, service_area_id, requested_start_at, requested_end_at,
            public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
            inquiry_domain, country_code
        ) VALUES (
            p_recommendation_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
            p_preferred_language_id, v_effective_service_area_id, p_requested_start_at, p_requested_end_at,
            v_public_ref, v_token_hash, NOW() + INTERVAL '30 days', p_client_request_id,
            'tour', v_effective_country_code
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

    IF COALESCE(array_length(v_required_cap_ids, 1), 0) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_required_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'required'::public.requirement_level)
            ON CONFLICT (inquiry_id, capability_id) DO NOTHING;
        END LOOP;
    END IF;

    IF COALESCE(array_length(v_preferred_cap_ids, 1), 0) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_preferred_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'preferred'::public.requirement_level)
            ON CONFLICT (inquiry_id, capability_id) DO NOTHING;
        END LOOP;
    END IF;

    -- B6. Deterministic Partner Selection
    IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
        -- Exclusive / partner-owned recommendation:
        -- Preserves exclusivity even if owner is paused/inactive (zero general fallback).
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.id = v_exclusive_partner_id
              AND p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = true
              AND (p.paused_until IS NULL OR p.paused_until <= NOW())
              AND (
                  NOT v_has_mandatory_capabilities OR
                  NOT EXISTS (
                      SELECT 1 FROM unnest(v_required_cap_ids) req_cap_id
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
    ELSIF v_geo_exception_type = 'cross_border'
          AND NOT v_has_active_explicit_eligibility THEN
        -- Cross-border exceptions (Recs 77, 85): strictly excluded from automatic
        -- domestic partner routing unless an explicit verified cross-border arrangement exists.
        NULL;
    ELSIF v_missing_authoritative_service_area = TRUE
          AND NOT v_has_active_explicit_eligibility
          AND NOT v_is_multi_region_or_transfer THEN
        -- Ordinary recommendation genuinely missing an authoritative service_area_id:
        -- Do not trust an arbitrary client region to dispatch general partners; route explicitly to needs_assistance.
        NULL;
    ELSE
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.status = 'active'::public.partner_status
            AND p.is_open_for_inquiries = true
            AND (p.paused_until IS NULL OR p.paused_until <= NOW())
            AND UPPER(COALESCE(p.country_code, 'RS')) = UPPER(v_effective_country_code)
            -- Preserves single-region, full-itinerary multi-region (Rec 91/94),
            -- cross-border verified eligibility (Rec 77/85), and approved nationwide coverage
            AND (
                (v_geo_exception_type = 'cross_border' AND v_has_active_explicit_eligibility = TRUE)
                OR EXISTS (
                    SELECT 1 FROM public.partner_profile_content ppc
                    WHERE ppc.partner_id = p.id
                      AND ppc.review_status = 'approved'
                      AND ppc.service_coverage_scope = 'nationwide'
                      AND UPPER(COALESCE(p.country_code, 'RS')) = UPPER(v_effective_country_code)
                )
                OR (
                    COALESCE(array_length(v_required_itinerary_sa_ids, 1), 0) > 0
                    AND NOT EXISTS (
                        SELECT 1 FROM unnest(v_required_itinerary_sa_ids) req_sa_id
                        WHERE req_sa_id NOT IN (
                            SELECT psa.service_area_id FROM public.partner_service_areas psa
                            WHERE psa.partner_id = p.id
                              AND psa.status = 'approved'::public.moderation_status
                        )
                    )
                )
                OR (
                    COALESCE(array_length(v_required_itinerary_sa_ids, 1), 0) = 0
                    AND v_effective_service_area_id IS NOT NULL
                    AND EXISTS (
                        SELECT 1 FROM public.partner_service_areas psa
                        WHERE psa.partner_id = p.id
                          AND psa.service_area_id = v_effective_service_area_id
                          AND psa.status = 'approved'::public.moderation_status
                    )
                )
            )
            AND EXISTS (
                SELECT 1 FROM public.partner_languages pl
                WHERE pl.partner_id = p.id
                  AND pl.language_id = p_preferred_language_id
                  AND pl.status = 'approved'::public.moderation_status
            )
            -- Authoritative mandatory specialist capability gate (ALL required caps must be approved)
            AND (
                NOT v_has_mandatory_capabilities OR
                NOT EXISTS (
                    SELECT 1 FROM unnest(v_required_cap_ids) req_cap_id
                    WHERE req_cap_id NOT IN (
                        SELECT pc.capability_id FROM public.partner_capabilities pc
                        WHERE pc.partner_id = p.id
                          AND pc.status = 'approved'::public.moderation_status
                    )
                )
            )
            -- Explicit eligibility gate (combined via AND with mandatory capabilities when both exist;
            -- zero silent general-partner fallback if intentional restricted list is suspended/paused)
            AND (
                (v_has_restricted_eligibility = TRUE AND EXISTS (
                    SELECT 1 FROM public.recommendation_partner_eligibility rpe
                    WHERE rpe.recommendation_id IN (p_recommendation_id::text, COALESCE(v_rec_source_id, p_recommendation_id::text))
                      AND rpe.partner_id = p.id::text
                      AND rpe.qualification_state = 'idemo_selected'::public.qualification_state
                      AND rpe.routing_state = 'active'::public.routing_pool_state
                ))
                OR
                (v_has_restricted_eligibility = FALSE AND v_geo_exception_type IS DISTINCT FROM 'cross_border')
            )
            ORDER BY
                -- 1. Preserved explicit partner priority_rank (default 100)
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
                -- 2. Non-blocking optional/preferred capability bonus (0 when none configured)
                CASE
                    WHEN COALESCE(array_length(v_preferred_cap_ids, 1), 0) = 0 THEN 0
                    ELSE (
                        SELECT COUNT(*)::int
                        FROM public.partner_capabilities pc
                        WHERE pc.partner_id = p.id
                          AND pc.status = 'approved'::public.moderation_status
                          AND pc.capability_id = ANY(v_preferred_cap_ids)
                    )
                END DESC,
                -- 3. Preserved least-recently-offered fairness ordering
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

    -- B7. Offer to #1 candidate OR deterministically route to needs_assistance (zero ineligible candidates)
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
        'country_code', v_effective_country_code,
        'effective_service_area_id', v_effective_service_area_id,
        'client_service_area_overridden', v_client_service_area_overridden,
        'missing_authoritative_service_area', v_missing_authoritative_service_area,
        'geo_exception_type', v_geo_exception_type,
        'required_itinerary_service_areas_count', COALESCE(array_length(v_required_itinerary_sa_ids, 1), 0),
        'routing_reason', CASE
            WHEN v_first_partner_id IS NOT NULL THEN 'matched'
            WHEN v_geo_exception_type = 'cross_border' THEN 'cross_border_manual_review'
            WHEN v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey') THEN 'multi_region_needs_assistance'
            WHEN v_missing_authoritative_service_area THEN 'missing_authoritative_service_area'
            WHEN v_has_mandatory_capabilities THEN 'no_qualified_specialist'
            WHEN v_has_restricted_eligibility THEN 'restricted_eligibility_unavailable'
            WHEN v_exclusive_partner_id IS NOT NULL OR v_is_proprietary THEN 'exclusive_partner_unavailable'
            ELSE 'no_available_partners'
        END,
        'has_explicit_eligibility', v_has_active_explicit_eligibility,
        'has_restricted_eligibility', v_has_restricted_eligibility,
        'has_mandatory_capabilities', v_has_mandatory_capabilities,
        'required_capabilities_count', COALESCE(array_length(v_required_cap_ids, 1), 0),
        'preferred_capabilities_count', COALESCE(array_length(v_preferred_cap_ids, 1), 0),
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

-- -----------------------------------------------------------------------------
-- 3. Minimal Authoritative Studio Capability Governance RPCs
--    Enforces existing studio_country_access, role restrictions, and audit_logs
--    in PostgreSQL (zero separate specialist module).
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.studio_list_capabilities()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'UNAUTHORIZED: Studio authentication required.' USING ERRCODE = '42501';
    END IF;

    IF NOT public.idemo_is_super_admin() AND NOT EXISTS (
        SELECT 1 FROM public.studio_country_access sca
        WHERE sca.auth_user_id = auth.uid() AND sca.is_active = TRUE
    ) THEN
        RAISE EXCEPTION 'FORBIDDEN: Active Studio country access required.' USING ERRCODE = '42501';
    END IF;

    RETURN COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'id', c.id,
                'code', c.code,
                'label_en', c.label_en,
                'label_sr', c.label_sr
            ) ORDER BY c.code
        )
        FROM public.capabilities c
    ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_get_recommendation_capabilities(p_recommendation_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_country_code TEXT;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'UNAUTHORIZED: Studio authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT country_code INTO v_country_code
    FROM public.recommendations
    WHERE id = p_recommendation_id;

    IF v_country_code IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND: Recommendation not found.' USING ERRCODE = '22000';
    END IF;

    IF NOT public.idemo_user_has_country_access(v_country_code) THEN
        RAISE EXCEPTION 'FORBIDDEN: No Studio access to country %.', v_country_code USING ERRCODE = '42501';
    END IF;

    RETURN COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'capability_id', rc.capability_id,
                'code', c.code,
                'label_en', c.label_en,
                'label_sr', c.label_sr,
                'requirement_level', rc.requirement_level::text
            ) ORDER BY c.code
        )
        FROM public.recommendation_capabilities rc
        JOIN public.capabilities c ON c.id = rc.capability_id
        WHERE rc.recommendation_id = p_recommendation_id
    ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_set_recommendation_capability(
    p_recommendation_id UUID,
    p_capability_id UUID,
    p_requirement_level TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_country_code TEXT;
    v_cap_code TEXT;
    v_normalized TEXT := LOWER(TRIM(COALESCE(p_requirement_level, '')));
    v_allowed BOOLEAN := FALSE;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'UNAUTHORIZED: Studio authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT country_code INTO v_country_code
    FROM public.recommendations
    WHERE id = p_recommendation_id;

    IF v_country_code IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND: Recommendation not found.' USING ERRCODE = '22000';
    END IF;

    SELECT code INTO v_cap_code
    FROM public.capabilities
    WHERE id = p_capability_id;

    IF v_cap_code IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND: Capability not found.' USING ERRCODE = '22000';
    END IF;

    v_allowed := public.idemo_is_super_admin() OR EXISTS (
        SELECT 1 FROM public.studio_country_access sca
        WHERE sca.auth_user_id = auth.uid()
          AND sca.country_code = UPPER(TRIM(v_country_code))
          AND sca.is_active = TRUE
          AND sca.assigned_role IN ('editorial_lead', 'curator')
    );

    IF NOT v_allowed THEN
        RAISE EXCEPTION 'FORBIDDEN: Editorial lead or curator role required for country %.', v_country_code USING ERRCODE = '42501';
    END IF;

    IF v_normalized = 'remove' THEN
        DELETE FROM public.recommendation_capabilities
        WHERE recommendation_id = p_recommendation_id
          AND capability_id = p_capability_id;
    ELSIF v_normalized IN ('required', 'preferred') THEN
        INSERT INTO public.recommendation_capabilities (recommendation_id, capability_id, requirement_level)
        VALUES (p_recommendation_id, p_capability_id, v_normalized::public.requirement_level)
        ON CONFLICT (recommendation_id, capability_id)
        DO UPDATE SET requirement_level = EXCLUDED.requirement_level;
    ELSE
        RAISE EXCEPTION 'INVALID_REQUIREMENT_LEVEL: Must be required, preferred, or remove.' USING ERRCODE = '22000';
    END IF;

    INSERT INTO public.audit_logs (
        actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
        auth.uid(),
        CASE WHEN public.idemo_is_super_admin() THEN 'super_admin' ELSE 'studio_operator' END,
        'studio_set_recommendation_capability',
        'recommendations',
        p_recommendation_id,
        'success',
        jsonb_build_object(
            'country_code', v_country_code,
            'capability_id', p_capability_id,
            'capability_code', v_cap_code,
            'requirement_level', v_normalized
        )
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'recommendation_id', p_recommendation_id,
        'capability_id', p_capability_id,
        'requirement_level', v_normalized
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_get_partner_capabilities(p_partner_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_country_code TEXT;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'UNAUTHORIZED: Studio authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT country_code INTO v_country_code
    FROM public.partners
    WHERE id = p_partner_id;

    IF v_country_code IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND: Partner not found.' USING ERRCODE = '22000';
    END IF;

    IF NOT public.idemo_user_has_country_access(v_country_code) THEN
        RAISE EXCEPTION 'FORBIDDEN: No Studio access to country %.', v_country_code USING ERRCODE = '42501';
    END IF;

    RETURN COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'capability_id', pc.capability_id,
                'code', c.code,
                'label_en', c.label_en,
                'label_sr', c.label_sr,
                'status', pc.status::text,
                'reviewed_at', pc.reviewed_at
            ) ORDER BY c.code
        )
        FROM public.partner_capabilities pc
        JOIN public.capabilities c ON c.id = pc.capability_id
        WHERE pc.partner_id = p_partner_id
    ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.studio_set_partner_capability(
    p_partner_id UUID,
    p_capability_id UUID,
    p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_country_code TEXT;
    v_partner_status public.partner_status;
    v_cap_code TEXT;
    v_normalized TEXT := LOWER(TRIM(COALESCE(p_status, '')));
    v_allowed BOOLEAN := FALSE;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'UNAUTHORIZED: Studio authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT country_code, status
    INTO v_country_code, v_partner_status
    FROM public.partners
    WHERE id = p_partner_id;

    IF v_country_code IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND: Partner not found.' USING ERRCODE = '22000';
    END IF;

    SELECT code INTO v_cap_code
    FROM public.capabilities
    WHERE id = p_capability_id;

    IF v_cap_code IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND: Capability not found.' USING ERRCODE = '22000';
    END IF;

    v_allowed := public.idemo_is_super_admin() OR EXISTS (
        SELECT 1 FROM public.studio_country_access sca
        WHERE sca.auth_user_id = auth.uid()
          AND sca.country_code = UPPER(TRIM(v_country_code))
          AND sca.is_active = TRUE
          AND sca.assigned_role IN ('editorial_lead', 'partner_manager', 'curator')
    );

    IF NOT v_allowed THEN
        RAISE EXCEPTION 'FORBIDDEN: Partner manager, editorial lead, or curator role required for country %.', v_country_code USING ERRCODE = '42501';
    END IF;

    -- Principle 39 safeguard: do not approve specialist capabilities for suspended or closed partners
    IF v_normalized = 'approved' AND v_partner_status IN ('suspended'::public.partner_status, 'closed'::public.partner_status) THEN
        RAISE EXCEPTION 'PARTNER_INELIGIBLE: Cannot approve specialist capability for a % partner.', v_partner_status USING ERRCODE = '22000';
    END IF;

    IF v_normalized = 'remove' THEN
        DELETE FROM public.partner_capabilities
        WHERE partner_id = p_partner_id
          AND capability_id = p_capability_id;
    ELSIF v_normalized IN ('approved', 'suspended', 'rejected') THEN
        INSERT INTO public.partner_capabilities (partner_id, capability_id, status, reviewed_by, reviewed_at)
        VALUES (p_partner_id, p_capability_id, v_normalized::public.moderation_status, auth.uid(), NOW())
        ON CONFLICT (partner_id, capability_id)
        DO UPDATE SET
            status = EXCLUDED.status,
            reviewed_by = auth.uid(),
            reviewed_at = NOW();
    ELSE
        RAISE EXCEPTION 'INVALID_STATUS: Must be approved, suspended, rejected, or remove.' USING ERRCODE = '22000';
    END IF;

    INSERT INTO public.audit_logs (
        actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
        auth.uid(),
        CASE WHEN public.idemo_is_super_admin() THEN 'super_admin' ELSE 'studio_operator' END,
        'studio_set_partner_capability',
        'partners',
        p_partner_id,
        'success',
        jsonb_build_object(
            'country_code', v_country_code,
            'capability_id', p_capability_id,
            'capability_code', v_cap_code,
            'status', v_normalized
        )
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'partner_id', p_partner_id,
        'capability_id', p_capability_id,
        'status', v_normalized
    );
END;
$$;

REVOKE ALL ON FUNCTION public.studio_list_capabilities() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.studio_get_recommendation_capabilities(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.studio_set_recommendation_capability(UUID, UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.studio_get_partner_capabilities(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.studio_set_partner_capability(UUID, UUID, TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.studio_list_capabilities() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.studio_get_recommendation_capabilities(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.studio_set_recommendation_capability(UUID, UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.studio_get_partner_capabilities(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.studio_set_partner_capability(UUID, UUID, TEXT) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. Additive Partner Lifecycle Status on fetch_partner_coverage_matrix_secure
--    Preserves exact signature, RBAC, and onboarding review visibility while
--    enabling Studio active coverage calculations to exclude deactivated partners.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fetch_partner_coverage_matrix_secure()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_auth_role TEXT;
  v_results JSONB;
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

    IF v_caller_role NOT IN ('super_admin', 'admin', 'editoriallead', 'curator', 'partnermanager') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Studio administrative authorization required.');
    END IF;
  END IF;

  SELECT jsonb_agg(
    jsonb_build_object(
      'id', rpe.id,
      'recommendation_id', rpe.recommendation_id,
      'partner_id', rpe.partner_id,
      'partner_code', COALESCE(p.public_code, rpe.partner_id),
      'partner_name', COALESCE(p.name, rpe.partner_id),
      'partner_status', p.status::text,
      'partner_is_open_for_inquiries', COALESCE(p.is_open_for_inquiries, FALSE),
      'priority_rank', rpe.priority_rank,
      'qualification_state', rpe.qualification_state,
      'participation_state', rpe.participation_state,
      'passport_state', rpe.passport_state,
      'routing_state', rpe.routing_state,
      'contact_email', rpe.contact_email,
      'contact_phone', rpe.contact_phone,
      'notes', rpe.notes,
      'created_at', rpe.created_at,
      'updated_at', rpe.updated_at
    )
    ORDER BY COALESCE(rpe.priority_rank, 100) ASC, rpe.updated_at DESC
  ) INTO v_results
  FROM public.recommendation_partner_eligibility rpe
  LEFT JOIN public.partners p ON (p.id::text = rpe.partner_id OR p.public_code = rpe.partner_id);

  RETURN jsonb_build_object(
    'success', TRUE,
    'matrix', COALESCE(v_results, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fetch_partner_coverage_matrix_secure() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fetch_partner_coverage_matrix_secure() TO authenticated, service_role;
