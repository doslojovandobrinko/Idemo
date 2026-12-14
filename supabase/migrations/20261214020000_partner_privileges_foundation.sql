-- ============================================================================
-- IDEMO PARTNER PRIVATE PRIVILEGES (URGENT LIMITED-TIME OPENINGS)
-- Migration: 20261214020000_partner_privileges_foundation.sql
-- Scope: ALL COUNTRIES dynamically via public.countries(code) (RS, ME, HR, HU,
--        and any future country onboarded via IDEMO Studio).
-- Governance: Gate 2 Approved Design (Option B Trusted-Partner Instant Publish
--             + Admin Kill Switch, Associate Off-Catalogue Support, Hybrid
--             Auto-Decrement + Manual Spot Control).
-- ============================================================================

-- 1. Fail-safe partner privilege publishing flag on public.partners (Principle 39)
ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS can_publish_privileges BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.partners.can_publish_privileges IS
  'Explicit Admin-governed permission allowing an active partner to publish time-limited Private Openings in their assigned country. Strictly defaults to FALSE.';

-- 2. Isolated public.partner_privileges table (dynamically scoped to every country)
CREATE TABLE IF NOT EXISTS public.partner_privileges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON UPDATE CASCADE,
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  recommendation_id UUID NULL REFERENCES public.recommendations(id) ON DELETE SET NULL,
  headline TEXT NOT NULL CHECK (char_length(btrim(headline)) BETWEEN 3 AND 90),
  venue_name TEXT NOT NULL CHECK (char_length(btrim(venue_name)) BETWEEN 2 AND 90),
  locality TEXT NOT NULL CHECK (char_length(btrim(locality)) BETWEEN 2 AND 80),
  summary TEXT NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 10 AND 280),
  indicative_rate TEXT NULL CHECK (indicative_rate IS NULL OR char_length(btrim(indicative_rate)) <= 60),
  spots_total INTEGER NOT NULL CHECK (spots_total BETWEEN 1 AND 50),
  spots_remaining INTEGER NOT NULL CHECK (spots_remaining >= 0 AND spots_remaining <= spots_total),
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'filled', 'expired', 'withdrawn', 'admin_paused')),
  admin_pause_reason TEXT NULL,
  admin_paused_by UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT partner_privileges_duration_cap_chk
    CHECK (expires_at > created_at AND expires_at <= created_at + INTERVAL '7 days' + INTERVAL '5 minutes')
);

CREATE INDEX IF NOT EXISTS idx_partner_privileges_country_live
  ON public.partner_privileges (country_code, status, expires_at)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_partner_privileges_partner_status
  ON public.partner_privileges (partner_id, status);

CREATE INDEX IF NOT EXISTS idx_partner_privileges_recommendation
  ON public.partner_privileges (recommendation_id)
  WHERE recommendation_id IS NOT NULL;

ALTER TABLE public.partner_privileges ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.partner_privileges FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.partner_privileges TO service_role;

-- 3. Extend public.inquiries for ALL-COUNTRY partner_privilege routing
--    (Preserves existing 'tour' and 'made_in_serbia' rows completely untouched)
ALTER TABLE public.inquiries
  ALTER COLUMN recommendation_id DROP NOT NULL;

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS partner_privilege_id UUID REFERENCES public.partner_privileges(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inquiries'::regclass
      AND conname = 'inquiries_domain_offer_consistency_chk'
  ) THEN
    ALTER TABLE public.inquiries
      DROP CONSTRAINT inquiries_domain_offer_consistency_chk;
  END IF;

  ALTER TABLE public.inquiries
    ADD CONSTRAINT inquiries_domain_offer_consistency_chk
    CHECK (
      (inquiry_domain = 'tour' AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL)
      OR (inquiry_domain = 'made_in_serbia' AND made_in_serbia_offer_id IS NOT NULL AND partner_privilege_id IS NULL)
      OR (inquiry_domain = 'partner_privilege' AND partner_privilege_id IS NOT NULL AND made_in_serbia_offer_id IS NULL)
    );
END $$;

CREATE INDEX IF NOT EXISTS idx_inquiries_partner_privilege
  ON public.inquiries (partner_privilege_id)
  WHERE partner_privilege_id IS NOT NULL;

-- 4. Update create_public_inquiry RPC:
--    - Adds optional p_partner_privilege_id (all countries, direct single-partner routing)
--    - Preserves Made in Serbia (Branch A) & Live-Tour routing (Branch B) verbatim
DROP FUNCTION IF EXISTS public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER
);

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
    v_cap_ids UUID[];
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
    -- BRANCH A1: PARTNER PRIVATE PRIVILEGE (DIRECT SINGLE-PARTNER — ALL COUNTRIES)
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
    -- BRANCH A2: MADE IN COUNTRY SCHEDULED TASTING (DIRECT SINGLE-HOST ROUTING)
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

    -- ========================================================================
    -- BRANCH B: STANDARD & PROPRIETARY LIVE-TOUR ROUTING (PRESERVED VERBATIM)
    -- ========================================================================
    IF p_recommendation_id IS NULL THEN
        RAISE EXCEPTION 'recommendation_id is required for tour inquiries.' USING ERRCODE = '22000';
    END IF;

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
            public_reference_code, recovery_token_hash, recovery_token_expires_at, client_request_id,
            inquiry_domain
        ) VALUES (
            p_recommendation_id, v_visitor_auth_id, 'new'::public.inquiry_status, v_visitor_notes_clean,
            p_preferred_language_id, p_service_area_id, p_requested_start_at, p_requested_end_at,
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

    IF array_length(v_cap_ids, 1) > 0 THEN
        FOREACH v_cap_id IN ARRAY v_cap_ids LOOP
            INSERT INTO public.inquiry_required_capabilities (inquiry_id, capability_id, requirement_level)
            VALUES (v_inquiry_id, v_cap_id, 'required'::public.requirement_level);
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

REVOKE ALL ON FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_public_inquiry(
  UUID, TEXT, UUID, UUID, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, UUID[], UUID, UUID, UUID, INTEGER, UUID
) TO service_role;

-- 5. Update confirm_proposal RPC with atomic FOR UPDATE spot decrement for partner_privilege
--    Preserves EXACT live signature: (p_inquiry_id UUID, p_raw_token TEXT, p_match_id UUID)
CREATE OR REPLACE FUNCTION public.confirm_proposal(
    p_inquiry_id UUID,
    p_raw_token TEXT,
    p_match_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_inquiry public.inquiries;
    v_match_rec RECORD;
    v_latest_resp RECORD;
    v_offer_status TEXT;
    v_priv_rec RECORD;
    v_result JSONB;
BEGIN
    -- 1. Validate caller identity and lock inquiry
    v_inquiry := public.validate_and_get_inquiry(p_inquiry_id, p_raw_token);

    -- 2a. Row-lock Made in Serbia scheduled session so cancellation and confirmation serialize cleanly
    IF v_inquiry.inquiry_domain = 'made_in_serbia' AND v_inquiry.made_in_serbia_offer_id IS NOT NULL THEN
        SELECT status INTO v_offer_status
        FROM public.made_in_serbia_offers
        WHERE id = v_inquiry.made_in_serbia_offer_id
        FOR SHARE;

        IF v_offer_status IS NULL OR v_offer_status IN ('cancelled', 'suspended', 'expired') THEN
            RAISE EXCEPTION 'SESSION_CANCELLED: This tasting session was cancelled by the host and cannot be confirmed.';
        END IF;
    END IF;

    -- 2b. Row-lock Partner Private Privilege (all countries) to prevent last-spot race conditions
    IF v_inquiry.inquiry_domain = 'partner_privilege' AND v_inquiry.partner_privilege_id IS NOT NULL THEN
        SELECT id, status, spots_remaining, expires_at
        INTO v_priv_rec
        FROM public.partner_privileges
        WHERE id = v_inquiry.partner_privilege_id
        FOR UPDATE;

        IF v_priv_rec.id IS NULL OR v_priv_rec.status <> 'active' THEN
            RAISE EXCEPTION 'PRIVILEGE_UNAVAILABLE: This private opening is no longer active and cannot be confirmed.';
        END IF;

        IF v_priv_rec.expires_at <= pg_catalog.now() THEN
            UPDATE public.partner_privileges
            SET status = 'expired', updated_at = pg_catalog.now()
            WHERE id = v_priv_rec.id;
            RAISE EXCEPTION 'PRIVILEGE_EXPIRED: This private opening has expired and cannot be confirmed.';
        END IF;

        IF v_priv_rec.spots_remaining <= 0 THEN
            UPDATE public.partner_privileges
            SET status = 'filled', updated_at = pg_catalog.now()
            WHERE id = v_priv_rec.id;
            RAISE EXCEPTION 'PRIVILEGE_FILLED: All spots for this private opening have already been claimed.';
        END IF;
    END IF;

    -- 3. Validate current inquiry status (must be awaiting visitor resolution)
    IF v_inquiry.status != 'awaiting_visitor'::public.inquiry_status THEN
        RAISE EXCEPTION 'Inquiry is not awaiting visitor resolution';
    END IF;

    -- 4. Retrieve and lock target match
    SELECT id, status, partner_id INTO v_match_rec
    FROM public.inquiry_matches
    WHERE id = p_match_id AND inquiry_id = p_inquiry_id
    FOR UPDATE;

    IF v_match_rec.id IS NULL THEN
        RAISE EXCEPTION 'Proposal not found';
    END IF;

    -- 5. State transition validation & idempotency checks
    IF v_match_rec.status = 'selected'::public.match_status THEN
        RAISE EXCEPTION 'Proposal already accepted';
    ELSIF v_match_rec.status != 'responded'::public.match_status THEN
        RAISE EXCEPTION 'Illegal state transition from %', v_match_rec.status;
    END IF;

    -- 6. Retrieve latest submitted partner response for this match
    SELECT id, response_type, status INTO v_latest_resp
    FROM public.partner_responses
    WHERE match_id = p_match_id AND status = 'submitted'::public.partner_response_status
    ORDER BY created_at DESC, id DESC
    LIMIT 1;

    IF v_latest_resp.id IS NULL THEN
        RAISE EXCEPTION 'No active partner proposal found to confirm';
    END IF;

    IF v_latest_resp.response_type NOT IN ('accept_as_requested'::public.response_type, 'propose_alternative'::public.response_type) THEN
        IF v_latest_resp.response_type = 'counter_by_visitor'::public.response_type THEN
            RAISE EXCEPTION 'Cannot confirm proposal while awaiting partner review of counter-date proposal';
        ELSE
            RAISE EXCEPTION 'Cannot confirm proposal with response type %', v_latest_resp.response_type;
        END IF;
    END IF;

    -- 7. Perform transactional updates (including atomic privilege spot decrement)
    UPDATE public.inquiry_matches
    SET status = 'selected'::public.match_status
    WHERE id = p_match_id;

    UPDATE public.partner_responses
    SET status = 'accepted_by_visitor'::public.partner_response_status,
        updated_at = pg_catalog.now()
    WHERE match_id = p_match_id;

    UPDATE public.inquiries
    SET status = 'confirmed'::public.inquiry_status
    WHERE id = p_inquiry_id;

    IF v_inquiry.inquiry_domain = 'partner_privilege' AND v_inquiry.partner_privilege_id IS NOT NULL THEN
        UPDATE public.partner_privileges
        SET spots_remaining = GREATEST(0, spots_remaining - 1),
            status = CASE WHEN spots_remaining - 1 <= 0 THEN 'filled' ELSE status END,
            updated_at = pg_catalog.now()
        WHERE id = v_inquiry.partner_privilege_id;
    END IF;

    -- 8. Insert immutable audit record
    INSERT INTO public.audit_logs (
        actor_role,
        action,
        resource_type,
        resource_id,
        result,
        safe_metadata
    ) VALUES (
        'visitor_anonymous',
        'proposal_confirmed',
        'inquiry_matches',
        p_match_id,
        'success',
        pg_catalog.jsonb_build_object(
            'action_type', 'confirm',
            'inquiry_id', p_inquiry_id,
            'match_id', p_match_id,
            'partner_id', v_match_rec.partner_id,
            'inquiry_domain', v_inquiry.inquiry_domain,
            'partner_privilege_id', v_inquiry.partner_privilege_id,
            'result', 'success'
        )
    );

    v_result := pg_catalog.jsonb_build_object(
        'success', true,
        'inquiry_id', p_inquiry_id,
        'match_id', p_match_id,
        'status', 'confirmed'
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.confirm_proposal(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_proposal(UUID, TEXT, UUID) TO service_role;

NOTIFY pgrst, 'reload schema';
