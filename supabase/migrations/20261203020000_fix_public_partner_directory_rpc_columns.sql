-- IDEMO Hotfix Migration: Fix column references & UUID/VARCHAR join in fetch_public_approved_partner_directory_secure
-- Migration: 20261203020000_fix_public_partner_directory_rpc_columns.sql
-- Status: ADDITIVE & REVERSIBLE HOTFIX (PENDING PRODUCTION AUTHORIZATION)
--
-- Root Cause Observed on Live Supabase (2026-12-03):
--   POST /rest/v1/rpc/fetch_public_approved_partner_directory_secure returned HTTP 400:
--     42703: column p.category does not exist
--   `public.partners` does not define `category`, `location`, or `description` columns,
--   and `recommendation_partner_eligibility.partner_id` is VARCHAR(100) while `partners.id` is UUID.

BEGIN;

CREATE OR REPLACE FUNCTION public.fetch_public_approved_partner_directory_secure()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_results JSONB;
BEGIN
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'public_code', COALESCE(p.public_code, 'PARTNER'),
        'name', COALESCE(p.name, 'Partner'),
        'category', COALESCE(to_jsonb(p)->>'category', 'General'),
        'partner_type', COALESCE(ppc.partner_type, 'Individual'),
        'location', COALESCE(ppc.canonical_region, to_jsonb(p)->>'location', 'Serbia'),
        'canonical_region', ppc.canonical_region,
        'service_coverage_scope', ppc.service_coverage_scope,
        'service_coverage_regions', ppc.service_coverage_regions,
        'description', COALESCE(ppc.intro_published, to_jsonb(p)->>'description', ''),
        'website', ppc.website,
        'languages', COALESCE(ppc.languages, '{}'::TEXT[]),
        'transport_capacity', COALESCE(ppc.transport_capacity, 'none'),
        'transport_arrangement', ppc.transport_arrangement,
        'transport_capacities', ppc.transport_capacities,
        'notice_window', COALESCE(ppc.notice_window, '24h'),
        'photo_url', ppc.published_photo_path,
        'published_contact_phone', ppc.published_contact_phone,
        'published_contact_email', ppc.published_contact_email,
        'review_status', ppc.review_status,
        'status', p.status,
        'active_assignments_count', (
          SELECT COUNT(*)
          FROM public.recommendation_partner_eligibility rpe
          WHERE (
            rpe.partner_id = p.id::text
            OR (p.public_code IS NOT NULL AND rpe.partner_id = p.public_code)
          )
            AND rpe.routing_state = 'active'
        )
      )
      ORDER BY p.name ASC
    ),
    '[]'::jsonb
  ) INTO v_results
  FROM public.partners p
  JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
  WHERE LOWER(ppc.review_status::text) = 'approved'
    AND LOWER(p.status::text) = 'active'
    AND LOWER(p.id::text) NOT IN ('a0000000-0000-0000-0000-000000000099', '00000000-0000-0000-0000-000000000000')
    AND LOWER(COALESCE(p.public_code, '')) != 'p-onboarding-template-000';

  RETURN jsonb_build_object(
    'success', TRUE,
    'partners', COALESCE(v_results, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fetch_public_approved_partner_directory_secure() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fetch_public_approved_partner_directory_secure() TO anon, authenticated, service_role;

COMMIT;
