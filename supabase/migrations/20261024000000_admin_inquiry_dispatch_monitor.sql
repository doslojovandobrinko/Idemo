-- IDEMO STUDIO ADMIN INQUIRY DISPATCH MONITOR
-- Migration: 20261024000000_admin_inquiry_dispatch_monitor.sql
-- Purpose:
--   Provide a read-only, Studio RBAC-enforced SECURITY DEFINER RPC so authorized
--   IDEMO Studio admins/curators can inspect live routed visitor inquiries per partner
--   (e.g. LENA88), including match status, SLA timestamps, view status, and response state,
--   without exposing raw visitor contact PII (email/phone).

BEGIN;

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
  v_auth_role TEXT;
  v_raw_role JSONB;
  v_caller_role TEXT;
  v_normalized_role TEXT;
  v_status TEXT;
  v_limit INT;
  v_items JSONB;
  v_waiting_count INT := 0;
  v_responded_confirmed_count INT := 0;
  v_fallback_count INT := 0;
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
        'message', 'Admin authorization required for inquiry dispatch monitoring.'
      );
    END IF;
  END IF;

  v_status := LOWER(BTRIM(COALESCE(p_status, 'all')));
  IF v_status NOT IN ('all', 'active', 'offered', 'confirmed', 'needs_assistance', 'closed') THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_STATUS_FILTER',
      'message', 'Unsupported dispatch status filter.'
    );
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

REVOKE ALL ON FUNCTION public.fetch_admin_inquiry_dispatch_log_secure(UUID, TEXT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fetch_admin_inquiry_dispatch_log_secure(UUID, TEXT, INT) TO authenticated, service_role;

COMMIT;
