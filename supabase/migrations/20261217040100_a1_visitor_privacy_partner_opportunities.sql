-- =============================================================================
-- IDEMO PART A1 — MINIMUM VISITOR PRIVACY CORRECTION ONLY
-- Migration: 20261217040100_a1_visitor_privacy_partner_opportunities.sql
--
-- Scope (Strictly Minimal & Independently Deployable):
--   Hardens ONLY public.get_partner_opportunities_secure(UUID, TEXT):
--     1. Permanently strips visitor email and phone_number from visitor_contact
--        (returns ONLY visitor_name).
--     2. Restricts visitor_contact strictly to the selected partner
--        (m.status = 'selected') on confirmed or in_progress inquiries.
--     3. Tightens scope = 'active' WHERE predicate so previously matched
--        unselected partners (declined/expired/not_selected/withdrawn) can
--        never retrieve another partner's confirmed or awaiting inquiry.
--
-- Preserves all existing JOINs (JOIN public.recommendations), JSON keys,
-- must_change_pin guard, scope = 'new', and scope = 'history' verbatim.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_partner_opportunities_secure(
    p_partner_id UUID,
    p_scope TEXT DEFAULT 'new'
)
RETURNS JSONB AS $$
DECLARE
    v_opportunities JSONB;
    v_must_change BOOLEAN;
BEGIN
    SELECT must_change_pin INTO v_must_change FROM public.partners WHERE id = p_partner_id;
    IF v_must_change IS TRUE THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', false,
            'code', 'PIN_CHANGE_REQUIRED',
            'message', 'You must replace your temporary PIN before continuing.'
        );
    END IF;

    IF p_scope = 'new' THEN
        SELECT pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
                'match_id', m.id,
                'inquiry_id', i.id,
                'public_reference_code', i.public_reference_code,
                'recommendation_id', r.id,
                'recommendation_title', r.title_en,
                'visitor_notes', i.visitor_notes,
                'requested_start_at', i.requested_start_at,
                'requested_end_at', i.requested_end_at,
                'created_at', i.created_at,
                'offered_at', m.offered_at,
                'expires_at', m.expires_at,
                'viewed_at', m.viewed_at,
                'match_status', m.status,
                'inquiry_status', i.status
            )
        ) INTO v_opportunities
        FROM public.inquiry_matches m
        JOIN public.inquiries i ON i.id = m.inquiry_id
        JOIN public.recommendations r ON r.id = i.recommendation_id
        WHERE m.partner_id = p_partner_id
          AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
          AND m.expires_at > timezone('utc'::text, now())
          AND i.status IN ('matching'::public.inquiry_status, 'new'::public.inquiry_status);

    ELSIF p_scope = 'active' THEN
        SELECT pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
                'match_id', m.id,
                'inquiry_id', i.id,
                'public_reference_code', i.public_reference_code,
                'recommendation_id', r.id,
                'recommendation_title', r.title_en,
                'visitor_notes', i.visitor_notes,
                'requested_start_at', i.requested_start_at,
                'requested_end_at', i.requested_end_at,
                'created_at', i.created_at,
                'offered_at', m.offered_at,
                'expires_at', m.expires_at,
                'match_status', m.status,
                'inquiry_status', i.status,
                'visitor_contact', CASE
                    WHEN m.status = 'selected'::public.match_status
                     AND i.status IN ('confirmed'::public.inquiry_status, 'in_progress'::public.inquiry_status)
                    THEN (
                        SELECT pg_catalog.jsonb_build_object(
                            'visitor_name', c.visitor_name
                        )
                        FROM public.inquiry_private_contacts c
                        WHERE c.inquiry_id = i.id
                    )
                    ELSE NULL
                END
            )
        ) INTO v_opportunities
        FROM public.inquiry_matches m
        JOIN public.inquiries i ON i.id = m.inquiry_id
        JOIN public.recommendations r ON r.id = i.recommendation_id
        WHERE m.partner_id = p_partner_id
          AND (
              (m.status = 'selected'::public.match_status
               AND i.status IN (
                   'awaiting_visitor'::public.inquiry_status,
                   'confirmed'::public.inquiry_status,
                   'in_progress'::public.inquiry_status
               ))
              OR (m.status = 'responded'::public.match_status
                  AND i.status = 'awaiting_visitor'::public.inquiry_status)
          );

    ELSE -- 'history'
        SELECT pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
                'match_id', m.id,
                'inquiry_id', i.id,
                'public_reference_code', i.public_reference_code,
                'recommendation_id', r.id,
                'recommendation_title', r.title_en,
                'requested_start_at', i.requested_start_at,
                'requested_end_at', i.requested_end_at,
                'created_at', i.created_at,
                'match_status', m.status,
                'inquiry_status', i.status
            )
        ) INTO v_opportunities
        FROM public.inquiry_matches m
        JOIN public.inquiries i ON i.id = m.inquiry_id
        JOIN public.recommendations r ON r.id = i.recommendation_id
        WHERE m.partner_id = p_partner_id
          AND (m.status IN ('declined'::public.match_status, 'expired'::public.match_status, 'withdrawn'::public.match_status, 'not_selected'::public.match_status)
               OR i.status IN ('completed'::public.inquiry_status, 'closed'::public.inquiry_status, 'canceled'::public.inquiry_status));
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'opportunities', COALESCE(v_opportunities, '[]'::jsonb)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_partner_opportunities_secure(UUID, TEXT) TO service_role;
