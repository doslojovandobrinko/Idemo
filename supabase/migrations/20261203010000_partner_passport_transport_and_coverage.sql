-- IDEMO Partner Passport: Transport Arrangement, Multi-Capacity & Service Coverage
-- Migration: 20261203010000_partner_passport_transport_and_coverage.sql
-- Status: ADDITIVE & BACKWARD-COMPATIBLE (PENDING PRODUCTION AUTHORIZATION)
--
-- Purpose:
--   1. Extend public.partner_profile_content with additive nullable columns:
--      - transport_arrangement: NULL (legacy unspecified) | 'own_fleet' | 'licensed_carriers' | 'own_and_licensed' | 'none'
--      - transport_capacities:  NULL (legacy untouched) | subset of ARRAY['1-4','5-8','9-19','20+']
--      - service_coverage_scope: NULL (legacy unconfirmed) | 'regional' | 'nationwide'
--      - service_coverage_regions: NULL (legacy unconfirmed) | '{}' when nationwide | non-empty subset of canonical Serbia regions when regional
--   2. Preserve existing `transport_capacity` and `canonical_region` ("Sedište partnera") columns untouched for legacy compatibility.
--   3. Expose the new fields in `fetch_partner_profile_review_queue_secure` and `fetch_public_approved_partner_directory_secure`
--      while preserving all existing RBAC guards, signatures, and RLS protections.
--   4. Do NOT alter `public.create_public_inquiry` (live visitor routing remains governed by Curator-approved
--      `recommendation_partner_eligibility` and existing `partner_service_areas` provisioning).

BEGIN;

-- 1. Add additive nullable columns to public.partner_profile_content
ALTER TABLE public.partner_profile_content
  ADD COLUMN IF NOT EXISTS transport_arrangement TEXT NULL,
  ADD COLUMN IF NOT EXISTS transport_capacities TEXT[] NULL,
  ADD COLUMN IF NOT EXISTS service_coverage_scope TEXT NULL,
  ADD COLUMN IF NOT EXISTS service_coverage_regions TEXT[] NULL;

-- 2. Add idempotent CHECK constraints to enforce valid domains & exclusivity
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'partner_profile_content_transport_arrangement_check'
      AND conrelid = 'public.partner_profile_content'::regclass
  ) THEN
    ALTER TABLE public.partner_profile_content
      ADD CONSTRAINT partner_profile_content_transport_arrangement_check
      CHECK (
        transport_arrangement IS NULL
        OR transport_arrangement IN ('own_fleet', 'licensed_carriers', 'own_and_licensed', 'none')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'partner_profile_content_transport_capacities_check'
      AND conrelid = 'public.partner_profile_content'::regclass
  ) THEN
    ALTER TABLE public.partner_profile_content
      ADD CONSTRAINT partner_profile_content_transport_capacities_check
      CHECK (
        transport_capacities IS NULL
        OR (
          transport_capacities <@ ARRAY['1-4', '5-8', '9-19', '20+']::TEXT[]
          AND (
            transport_arrangement IS DISTINCT FROM 'none'
            OR COALESCE(array_length(transport_capacities, 1), 0) = 0
          )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'partner_profile_content_service_coverage_scope_check'
      AND conrelid = 'public.partner_profile_content'::regclass
  ) THEN
    ALTER TABLE public.partner_profile_content
      ADD CONSTRAINT partner_profile_content_service_coverage_scope_check
      CHECK (
        service_coverage_scope IS NULL
        OR service_coverage_scope IN ('regional', 'nationwide')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'partner_profile_content_service_coverage_regions_check'
      AND conrelid = 'public.partner_profile_content'::regclass
  ) THEN
    ALTER TABLE public.partner_profile_content
      ADD CONSTRAINT partner_profile_content_service_coverage_regions_check
      CHECK (
        service_coverage_regions IS NULL
        OR (
          service_coverage_regions <@ ARRAY[
            'sa-belgrade-001',
            'sa-novisad-002',
            'sa-west-003',
            'sa-sumadija-004',
            'sa-east-005',
            'sa-south-006'
          ]::TEXT[]
          AND (
            service_coverage_scope IS DISTINCT FROM 'nationwide'
            OR COALESCE(array_length(service_coverage_regions, 1), 0) = 0
          )
          AND (
            service_coverage_scope IS DISTINCT FROM 'regional'
            OR COALESCE(array_length(service_coverage_regions, 1), 0) >= 1
          )
        )
      );
  END IF;
END
$$;

-- 3. Extend fetch_partner_profile_review_queue_secure with the 4 new additive fields
--    Preserves exact Studio/Curator RBAC, ordering, and all existing JSON keys.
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
        'transport_arrangement', ppc.transport_arrangement,
        'transport_capacities', ppc.transport_capacities,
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
        'service_coverage_scope', ppc.service_coverage_scope,
        'service_coverage_regions', ppc.service_coverage_regions,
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

-- 4. Extend fetch_public_approved_partner_directory_secure to include the 4 additive fields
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

-- Preserve strict execution grants
REVOKE ALL ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.fetch_public_approved_partner_directory_secure() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fetch_public_approved_partner_directory_secure() TO anon, authenticated, service_role;

COMMIT;
