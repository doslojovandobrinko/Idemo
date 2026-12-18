-- =============================================================================
-- IDEMO PART A2 — PARTNER COUNTRY AUTHORITY CORRECTION ONLY
-- Migration: 20261217040200_a2_partner_country_authority_approval_sync.sql
--
-- Scope (Strictly Isolated & Independently Deployable):
--   Updates ONLY public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT)
--   as the server-side companion to removing unapproved draft writes to
--   public.partners.country_code in supabase/functions/partner_resolution/index.ts.
--
-- Behaviour Preserved Verbatim:
--   Preserves the exact verified live 20261214070000_stage1b_language_matching.sql
--   body for approve, request_changes, reject, unpublish, and language sync.
--
-- Additive Correction (Strictly on Admin 'approve'):
--   Dynamically resolves a single unambiguous country_code from public.service_areas
--   and public.countries (via approved service_coverage_regions or assigned
--   partner_service_areas) and updates public.partners.country_code ONLY on
--   explicit Admin approval. Never hard-codes country codes and never mutates
--   country_code on draft save, request_changes, reject, or unpublish.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.review_partner_profile_secure(
  p_partner_id UUID,
  p_reviewer_id UUID,
  p_action TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record public.partner_profile_content%ROWTYPE;
  v_effective_phone TEXT;
  v_effective_email TEXT;
  v_effective_languages TEXT[];
  v_released_count INTEGER := 0;
  v_lang_sync JSONB := NULL;
  v_approved_country_code TEXT := NULL;
  v_country_count INTEGER := 0;
BEGIN
  SELECT * INTO v_record FROM public.partner_profile_content WHERE partner_id = p_partner_id;

  IF v_record.partner_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'RECORD_NOT_FOUND',
      'message', 'Partner profile content record not found.'
    );
  END IF;

  IF p_action = 'approve' THEN
    v_effective_phone := COALESCE(v_record.draft_contact_phone, v_record.published_contact_phone);
    v_effective_email := COALESCE(v_record.draft_contact_email, v_record.published_contact_email);
    -- Preserve declared Passport languages without fabricating defaults when empty
    v_effective_languages := CASE
      WHEN COALESCE(array_length(v_record.languages, 1), 0) > 0 THEN v_record.languages
      ELSE v_record.published_languages
    END;

    IF v_effective_phone IS NULL AND v_effective_email IS NULL THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'OPERATIONAL_CONTACT_REQUIRED',
        'message', 'Partner must have at least one approved contact channel (phone or email) before profile can be approved.'
      );
    END IF;

    UPDATE public.partner_profile_content
    SET
      intro_published = COALESCE(v_record.intro_draft, v_record.intro_published),
      published_photo_path = COALESCE(v_record.draft_photo_path, v_record.published_photo_path),
      published_photo_mime = COALESCE(v_record.draft_photo_mime, v_record.published_photo_mime),
      published_contact_phone = v_effective_phone,
      published_contact_email = v_effective_email,
      published_languages = v_effective_languages,
      review_status = 'approved',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      content_version = v_record.content_version + 1,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    -- Deterministically sync approved published_languages into public.partner_languages
    v_lang_sync := public.sync_partner_languages_from_published_passport(p_partner_id);

    -- Approval-gated operational country synchronization (dynamic via countries + service_areas)
    WITH declared_regions AS (
      SELECT LOWER(BTRIM(val)) AS reg_key
      FROM unnest(
        COALESCE(v_record.service_coverage_regions, ARRAY[]::TEXT[])
        || CASE
             WHEN NULLIF(BTRIM(COALESCE(v_record.canonical_region, '')), '') IS NOT NULL
             THEN ARRAY[v_record.canonical_region]
             ELSE ARRAY[]::TEXT[]
           END
      ) AS t(val)
      WHERE NULLIF(BTRIM(COALESCE(val, '')), '') IS NOT NULL
    ),
    resolved_countries AS (
      -- 1. Dynamic ISO-prefixed canonical region keys (sa-me-*, sa-hr-*, sa-hu-*, or any future sa-<cc>-*)
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.countries c
        ON dr.reg_key LIKE 'sa-' || LOWER(c.code) || '-%'
      UNION
      -- 2. Legacy Serbia canonical region keys (sa-belgrade-001 .. sa-south-006)
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.countries c
        ON UPPER(c.code) = 'RS'
      WHERE dr.reg_key IN (
        'sa-belgrade-001',
        'sa-novisad-002',
        'sa-west-003',
        'sa-sumadija-004',
        'sa-east-005',
        'sa-south-006'
      )
      UNION
      -- 3. Direct match against authoritative public.service_areas.name_en
      SELECT UPPER(c.code) AS country_code
      FROM declared_regions dr
      JOIN public.service_areas sa
        ON LOWER(BTRIM(sa.name_en)) = dr.reg_key
        OR REPLACE(LOWER(BTRIM(sa.name_en)), ' ', '_') = dr.reg_key
      JOIN public.countries c
        ON UPPER(c.code) = UPPER(sa.country_code)
    )
    SELECT COUNT(DISTINCT country_code), MIN(country_code)
    INTO v_country_count, v_approved_country_code
    FROM resolved_countries;

    IF v_country_count <> 1 THEN
      SELECT COUNT(DISTINCT UPPER(c.code)), MIN(UPPER(c.code))
      INTO v_country_count, v_approved_country_code
      FROM public.partner_service_areas psa
      JOIN public.service_areas sa ON sa.id = psa.service_area_id
      JOIN public.countries c ON UPPER(c.code) = UPPER(sa.country_code)
      WHERE psa.partner_id = p_partner_id;
    END IF;

    IF v_country_count = 1 AND v_approved_country_code IS NOT NULL THEN
      UPDATE public.partners
      SET country_code = v_approved_country_code
      WHERE id = p_partner_id
        AND COALESCE(UPPER(country_code), '') <> v_approved_country_code;
    END IF;

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'approved',
      'language_sync', v_lang_sync,
      'synced_country_code', CASE WHEN v_country_count = 1 THEN v_approved_country_code ELSE NULL END,
      'message', 'Passport profile approved and published.'
    );

  ELSIF p_action = 'request_changes' THEN
    -- Draft language edits are NOT promoted to published_languages or partner_languages
    UPDATE public.partner_profile_content
    SET
      review_status = 'changes_requested',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'changes_requested',
      'message', 'Changes requested for partner passport profile.'
    );

  ELSIF p_action = 'reject' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = 'curator_rejected',
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND status = 'reserved';
    GET DIAGNOSTICS v_released_count = ROW_COUNT;

    UPDATE public.partner_profile_content
    SET
      review_status = 'rejected',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'rejected',
      'released_slots_count', v_released_count,
      'message', 'Partner passport rejected and reserved recommendation slots returned to the availability pool.'
    );

  ELSIF p_action = 'unpublish' THEN
    UPDATE public.recommendation_slot_reservations
    SET status = 'released',
        released_at = NOW(),
        released_reason = 'curator_unpublished',
        updated_at = NOW()
    WHERE partner_id = p_partner_id
      AND status = 'reserved';

    UPDATE public.partner_profile_content
    SET
      intro_published = NULL,
      published_photo_path = NULL,
      published_photo_mime = NULL,
      published_contact_phone = NULL,
      published_contact_email = NULL,
      published_languages = NULL,
      review_status = 'withdrawn',
      reviewed_at = NOW(),
      reviewed_by = p_reviewer_id,
      review_note = p_review_note,
      updated_at = NOW()
    WHERE partner_id = p_partner_id;

    UPDATE public.partners
    SET is_open_for_inquiries = FALSE
    WHERE id = p_partner_id;

    PERFORM public.sync_partner_applied_recs_from_reservations_internal(p_partner_id);
    PERFORM public.sync_partner_languages_from_published_passport(p_partner_id);

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'unpublished',
      'message', 'Passport profile unpublished and inquiry routing paused.'
    );

  ELSE
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_ACTION',
      'message', 'Unsupported review action.'
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_partner_profile_secure(UUID, UUID, TEXT, TEXT) TO service_role;
