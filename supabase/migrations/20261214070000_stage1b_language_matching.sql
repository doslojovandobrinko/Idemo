-- =============================================================================
-- IDEMO OPTION D REFINED — STAGE 1B: AUTHORITATIVE LANGUAGE MATCHING
-- Migration: 20261214070000_stage1b_language_matching.sql
-- Governance: IDEMO Platform Constitution v1.0, Core Engine Freeze, Supabase SSOT,
--             Human-Governed Partner Lifecycle, Frozen 4-Stage Handshake
--
-- DEPENDENCY ORDER (MANDATORY):
--   1. Prerequisite: Serbia recommendations.service_area_id backfill (approved separately)
--   2. Stage 1A:     20261214060000_stage1_specialist_routing_hardening.sql
--   3. Stage 1B:     20261214070000_stage1b_language_matching.sql  (THIS MIGRATION)
--
-- COORDINATION GUARANTEE:
--   This migration explicitly layers Stage 1B verified service-language matching
--   ON TOP OF Stage 1A's create_public_inquiry and 20261203040000's
--   review_partner_profile_secure. Every Stage 1A geographical service-area guard,
--   blanket client capability guard, mandatory/preferred specialist capability gate,
--   nationwide/multi-region coverage rule, exclusive/proprietary rule, Branch A1
--   (Private Openings), and Branch A2 (Made in Country) is preserved verbatim.
--
-- STRICT SAFETY INVARIANTS:
--   - Never infers spoken English from legacy 'en-test'.
--   - Never fabricates or auto-grants unverified language abilities to partners
--     with empty or unapproved Passports (including the 4 RS + 1 HU approved
--     Passports requiring Studio operational completion).
--   - Preserves existing 'en-test' rows in public.languages and
--     public.partner_languages untouched until legacy cached clients are retired.
--   - Never silently substitutes another language when 0 eligible partners speak
--     the visitor-requested service language; returns verified available service
--     languages so the visitor explicitly chooses an alternative language.
--   - Preserves the frozen 4-stage visitor-partner handshake and contact
--     disclosure rules unchanged.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Seed Canonical ISO-639-1 Service Languages in public.languages
--    Extensible registry independent of UI locales. Preserves existing 'en-test'.
-- -----------------------------------------------------------------------------
INSERT INTO public.languages (code, name)
VALUES
  ('en',  'English'),
  ('sr',  'Serbian'),
  ('de',  'German'),
  ('hu',  'Hungarian'),
  ('es',  'Spanish'),
  ('ru',  'Russian'),
  ('zh',  'Chinese'),
  ('fr',  'French'),
  ('it',  'Italian'),
  ('hr',  'Croatian'),
  ('cnr', 'Montenegrin')
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Add Authoritative Published Languages Snapshot on partner_profile_content
--    Separates partner draft language edits (languages) from human-approved
--    published service languages (published_languages).
-- -----------------------------------------------------------------------------
ALTER TABLE public.partner_profile_content
  ADD COLUMN IF NOT EXISTS published_languages TEXT[] DEFAULT NULL;

COMMENT ON COLUMN public.partner_profile_content.published_languages IS
  'Stage 1B: Human-approved snapshot of Partner Passport service languages synced into public.partner_languages on Studio approval. Draft edits in languages do not take effect until approved.';

-- Safely snapshot already-approved Passports that explicitly declared languages.
-- NEVER fabricates languages for approved Passports with empty arrays or unapproved drafts.
UPDATE public.partner_profile_content
SET published_languages = languages
WHERE review_status = 'approved'
  AND published_languages IS NULL
  AND COALESCE(array_length(languages, 1), 0) > 0;

-- -----------------------------------------------------------------------------
-- 3. Deterministic Canonical Language Normalization & Approval Sync Helpers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_partner_language_code(p_raw TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_clean TEXT;
BEGIN
  v_clean := LOWER(BTRIM(COALESCE(p_raw, '')));
  IF v_clean = '' OR v_clean = 'en-test' OR v_clean = 'english test' THEN
    -- NEVER infer spoken English from legacy en-test
    RETURN NULL;
  END IF;

  CASE v_clean
    WHEN 'en', 'english', 'engleski' THEN RETURN 'en';
    WHEN 'sr', 'serbian', 'srpski' THEN RETURN 'sr';
    WHEN 'de', 'german', 'deutsch', 'nemački', 'nemacki' THEN RETURN 'de';
    WHEN 'hu', 'hungarian', 'magyar', 'mađarski', 'madjarski' THEN RETURN 'hu';
    WHEN 'es', 'spanish', 'español', 'espanol', 'španski', 'spanski' THEN RETURN 'es';
    WHEN 'ru', 'russian', 'русский', 'ruski' THEN RETURN 'ru';
    WHEN 'zh', 'zh-cn', 'zh-hans', 'chinese', 'mandarin', '中文', 'kineski' THEN RETURN 'zh';
    WHEN 'fr', 'french', 'français', 'francais', 'francuski' THEN RETURN 'fr';
    WHEN 'it', 'italian', 'italiano', 'italijanski' THEN RETURN 'it';
    WHEN 'hr', 'croatian', 'hrvatski' THEN RETURN 'hr';
    WHEN 'cnr', 'me', 'montenegrin', 'crnogorski' THEN RETURN 'cnr';
    ELSE
      -- Extensible fallback: accept valid canonical ISO-639 codes already registered
      -- in public.languages (excluding en-test) via caller join; return cleaned code if 2-3 ascii letters.
      IF v_clean ~ '^[a-z]{2,3}$' THEN
        RETURN v_clean;
      END IF;
      RETURN NULL;
  END CASE;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_partner_languages_from_published_passport(
  p_partner_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_review_status TEXT;
  v_published_langs TEXT[];
  v_canonical_codes TEXT[] := ARRAY[]::TEXT[];
  v_synced_count INTEGER := 0;
  v_removed_count INTEGER := 0;
BEGIN
  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_PARTNER_ID');
  END IF;

  SELECT review_status::text, published_languages
  INTO v_review_status, v_published_langs
  FROM public.partner_profile_content
  WHERE partner_id = p_partner_id;

  -- Only approved Passports with non-empty published_languages produce approved canonical partner_languages rows.
  IF v_review_status = 'approved' AND COALESCE(array_length(v_published_langs, 1), 0) > 0 THEN
    SELECT COALESCE(array_agg(DISTINCT norm_code), ARRAY[]::TEXT[])
    INTO v_canonical_codes
    FROM (
      SELECT public.normalize_partner_language_code(raw_label) AS norm_code
      FROM unnest(v_published_langs) AS raw_label
    ) normalized
    WHERE norm_code IS NOT NULL
      AND norm_code <> 'en-test';
  END IF;

  -- Upsert approved canonical languages (strictly excluding en-test)
  IF COALESCE(array_length(v_canonical_codes, 1), 0) > 0 THEN
    INSERT INTO public.partner_languages (partner_id, language_id, status, reviewed_at)
    SELECT p_partner_id, l.id, 'approved'::public.moderation_status, NOW()
    FROM public.languages l
    WHERE LOWER(l.code) = ANY(v_canonical_codes)
      AND LOWER(l.code) <> 'en-test'
    ON CONFLICT (partner_id, language_id)
    DO UPDATE SET
      status = 'approved'::public.moderation_status,
      reviewed_at = NOW();
    GET DIAGNOSTICS v_synced_count = ROW_COUNT;
  END IF;

  -- Remove stale canonical non-en-test rows no longer present in approved published_languages.
  -- CRITICAL: Preserve existing 'en-test' rows untouched for legacy transition safety.
  DELETE FROM public.partner_languages pl
  USING public.languages l
  WHERE pl.language_id = l.id
    AND pl.partner_id = p_partner_id
    AND LOWER(l.code) <> 'en-test'
    AND (
      COALESCE(array_length(v_canonical_codes, 1), 0) = 0
      OR NOT (LOWER(l.code) = ANY(v_canonical_codes))
    );
  GET DIAGNOSTICS v_removed_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'success', TRUE,
    'partner_id', p_partner_id,
    'synced_codes', to_jsonb(v_canonical_codes),
    'synced_count', v_synced_count,
    'removed_count', v_removed_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sync_partner_languages_from_published_passport(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_partner_languages_from_published_passport(UUID) TO service_role;

-- One-time safe synchronization strictly for already-approved Passports with explicit published_languages.
-- Approved Passports with empty languages (4 RS) and unapproved Passports remain untouched (zero fabrication).
DO $$
DECLARE
  v_pid UUID;
BEGIN
  FOR v_pid IN
    SELECT ppc.partner_id
    FROM public.partner_profile_content ppc
    WHERE ppc.review_status = 'approved'
      AND COALESCE(array_length(ppc.published_languages, 1), 0) > 0
  LOOP
    PERFORM public.sync_partner_languages_from_published_passport(v_pid);
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 4. Update review_partner_profile_secure (Preserves 20261203040000 Verbatim +
--    Publishes & Syncs Verified Passport Languages on Human Approval)
-- -----------------------------------------------------------------------------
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

    RETURN jsonb_build_object(
      'success', TRUE,
      'status', 'approved',
      'language_sync', v_lang_sync,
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

-- -----------------------------------------------------------------------------
-- 5. Studio Operational Readiness Audit RPC (Zero PII)
--    Identifies approved Passports missing verified service languages or local
--    language declarations (e.g. 4 RS + 1 HU Passports) for human completion.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.studio_audit_partner_language_readiness(
  p_country_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_filter_country TEXT := NULLIF(UPPER(BTRIM(COALESCE(p_country_code, ''))), '');
  v_items JSONB := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Studio authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.idemo_is_super_admin() AND NOT EXISTS (
    SELECT 1 FROM public.studio_country_access sca
    WHERE sca.user_id = auth.uid()
      AND (v_filter_country IS NULL OR UPPER(sca.country_code) = v_filter_country)
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Studio country access required.' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(row_item) ORDER BY row_item.country_code, row_item.public_code), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT
      p.id AS partner_id,
      p.public_code,
      UPPER(COALESCE(p.country_code, 'RS')) AS country_code,
      p.status::text AS partner_status,
      COALESCE(ppc.review_status::text, 'no_passport') AS passport_review_status,
      COALESCE(ppc.published_languages, ARRAY[]::TEXT[]) AS published_languages,
      COALESCE((
        SELECT array_agg(DISTINCT l.code ORDER BY l.code)
        FROM public.partner_languages pl
        JOIN public.languages l ON l.id = pl.language_id
        WHERE pl.partner_id = p.id
          AND pl.status = 'approved'::public.moderation_status
          AND LOWER(l.code) <> 'en-test'
      ), ARRAY[]::TEXT[]) AS verified_canonical_language_codes,
      EXISTS (
        SELECT 1
        FROM public.partner_languages pl
        JOIN public.languages l ON l.id = pl.language_id
        WHERE pl.partner_id = p.id
          AND LOWER(l.code) = 'en-test'
      ) AS has_legacy_en_test_link,
      (
        ppc.review_status = 'approved'
        AND COALESCE(array_length(ppc.published_languages, 1), 0) = 0
      ) AS missing_verified_languages,
      (
        ppc.review_status = 'approved'
        AND UPPER(COALESCE(p.country_code, 'RS')) = 'HU'
        AND NOT EXISTS (
          SELECT 1
          FROM public.partner_languages pl
          JOIN public.languages l ON l.id = pl.language_id
          WHERE pl.partner_id = p.id
            AND pl.status = 'approved'::public.moderation_status
            AND LOWER(l.code) = 'hu'
        )
      ) AS hu_partner_missing_hungarian
    FROM public.partners p
    LEFT JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
    WHERE p.status = 'active'::public.partner_status
      AND p.is_open_for_inquiries = TRUE
      AND (v_filter_country IS NULL OR UPPER(COALESCE(p.country_code, 'RS')) = v_filter_country)
      AND (
        public.idemo_is_super_admin()
        OR EXISTS (
          SELECT 1 FROM public.studio_country_access sca
          WHERE sca.user_id = auth.uid()
            AND UPPER(sca.country_code) = UPPER(COALESCE(p.country_code, 'RS'))
        )
      )
  ) row_item;

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_filter', v_filter_country,
    'partners', v_items
  );
END;
$$;

REVOKE ALL ON FUNCTION public.studio_audit_partner_language_readiness(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_audit_partner_language_readiness(TEXT) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. Coordinated create_public_inquiry (Stage 1A + Stage 1B Combined)
--    Preserves 100% of Stage 1A (20261214060000) geographical & specialist
--    routing hardening, and layers Stage 1B verified language matching +
--    explicit available alternative service languages on zero language match.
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
    -- Authoritative Stage 1A specialist capability sets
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
    -- Stage 1B verified service language state
    v_requested_lang_code TEXT := NULL;
    v_requested_lang_name TEXT := NULL;
    v_is_legacy_en_test BOOLEAN := FALSE;
    v_available_service_languages JSONB := '[]'::jsonb;
    v_routing_reason TEXT := 'no_available_partners';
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

    -- Stage 1B: Validate requested service language exists in canonical registry
    -- Never infers spoken English from 'en-test'.
    SELECT LOWER(code), name
    INTO v_requested_lang_code, v_requested_lang_name
    FROM public.languages
    WHERE id = p_preferred_language_id;

    IF v_requested_lang_code IS NULL THEN
        RAISE EXCEPTION 'Requested service language is invalid or unsupported.' USING ERRCODE = '22000';
    END IF;

    v_is_legacy_en_test := (v_requested_lang_code = 'en-test');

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
            'requested_language_code', v_requested_lang_code,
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
            'requested_language_code', v_requested_lang_code,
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
    -- BRANCH B: STAGE 1A (GEO + SPECIALIST) + STAGE 1B (VERIFIED LANGUAGE)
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

    -- B2. Stage 1A Authoritative Backend Geographical Service Area & Controlled Exception Resolution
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
        v_effective_country_code := COALESCE(UPPER(v_rec_country_code), 'RS');
        v_effective_service_area_id := NULL;
        v_client_service_area_overridden := (p_service_area_id IS NOT NULL);
    ELSE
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

    -- B3. Stage 1A Authoritative DB-side Mandatory & Preferred Capability Resolution (PRESERVED VERBATIM)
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

    -- B4. Stage 1A Authoritative Explicit Eligibility State Check (PRESERVED VERBATIM)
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

    -- B6. Deterministic Partner Selection (Stage 1A Geo+Exceptions+Specialist + Stage 1B Verified Language)
    IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
        -- Exclusive / partner-owned recommendation:
        -- Preserves exclusivity (zero general fallback) and enforces active partner
        -- lifecycle + verified service language for canonical languages.
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.id = v_exclusive_partner_id
              AND p.status = 'active'::public.partner_status
              AND p.is_open_for_inquiries = true
              AND (p.paused_until IS NULL OR p.paused_until <= NOW())
              AND (
                  v_is_legacy_en_test
                  OR EXISTS (
                      SELECT 1 FROM public.partner_languages pl
                      WHERE pl.partner_id = p.id
                        AND pl.language_id = p_preferred_language_id
                        AND pl.status = 'approved'::public.moderation_status
                  )
              )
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
        NULL;
    ELSIF v_missing_authoritative_service_area = TRUE
          AND NOT v_has_active_explicit_eligibility
          AND NOT v_is_multi_region_or_transfer THEN
        NULL;
    ELSE
        FOR v_partner_record IN
            SELECT p.id
            FROM public.partners p
            WHERE p.status = 'active'::public.partner_status
            AND p.is_open_for_inquiries = true
            AND (p.paused_until IS NULL OR p.paused_until <= NOW())
            AND UPPER(COALESCE(p.country_code, 'RS')) = UPPER(v_effective_country_code)
            -- Stage 1A: Preserves single-region, full-itinerary multi-region (Rec 91/94),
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
            -- Stage 1B: Exact verified service language gate (NEVER matches 'en' via 'en-test',
            -- NEVER substitutes another language silently)
            AND EXISTS (
                SELECT 1 FROM public.partner_languages pl
                WHERE pl.partner_id = p.id
                  AND pl.language_id = p_preferred_language_id
                  AND pl.status = 'approved'::public.moderation_status
            )
            -- Stage 1A: Authoritative mandatory specialist capability gate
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
            -- Stage 1A: Authoritative explicit eligibility gate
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

    -- B6b. Stage 1B Alternative Verified Service Language Discovery (Strictly Read-Only, Zero Substitution)
    --      When 0 partners matched a canonical requested language, inspect eligible non-test partners
    --      satisfying ALL non-language gates and return their distinct verified canonical languages.
    IF v_first_partner_id IS NULL
       AND NOT v_is_legacy_en_test
       AND NOT (v_geo_exception_type = 'cross_border' AND NOT v_has_active_explicit_eligibility)
       AND NOT (v_missing_authoritative_service_area AND NOT v_has_active_explicit_eligibility AND NOT v_is_multi_region_or_transfer) THEN
        IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN
            SELECT COALESCE(jsonb_agg(jsonb_build_object('id', lang_row.id, 'code', lang_row.code, 'name', lang_row.name) ORDER BY lang_row.name), '[]'::jsonb)
            INTO v_available_service_languages
            FROM (
                SELECT DISTINCT l.id, l.code, l.name
                FROM public.partners p
                JOIN public.partner_languages pl ON pl.partner_id = p.id AND pl.status = 'approved'::public.moderation_status
                JOIN public.languages l ON l.id = pl.language_id
                WHERE p.id = v_exclusive_partner_id
                  AND p.status = 'active'::public.partner_status
                  AND p.is_open_for_inquiries = true
                  AND (p.paused_until IS NULL OR p.paused_until <= NOW())
                  AND LOWER(l.code) <> 'en-test'
                  AND l.id <> p_preferred_language_id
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
            ) lang_row;
        ELSE
            SELECT COALESCE(jsonb_agg(jsonb_build_object('id', lang_row.id, 'code', lang_row.code, 'name', lang_row.name) ORDER BY lang_row.name), '[]'::jsonb)
            INTO v_available_service_languages
            FROM (
                SELECT DISTINCT l.id, l.code, l.name
                FROM public.partners p
                JOIN public.partner_languages pl ON pl.partner_id = p.id AND pl.status = 'approved'::public.moderation_status
                JOIN public.languages l ON l.id = pl.language_id
                WHERE p.status = 'active'::public.partner_status
                  AND p.is_open_for_inquiries = true
                  AND (p.paused_until IS NULL OR p.paused_until <= NOW())
                  AND UPPER(COALESCE(p.country_code, 'RS')) = UPPER(v_effective_country_code)
                  AND LOWER(l.code) <> 'en-test'
                  AND l.id <> p_preferred_language_id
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
            ) lang_row;
        END IF;
    END IF;

    -- B7. Offer to #1 candidate OR deterministically route to needs_assistance (zero silent substitution)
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

    v_routing_reason := CASE
        WHEN v_first_partner_id IS NOT NULL THEN 'matched'
        WHEN v_geo_exception_type = 'cross_border' THEN 'cross_border_manual_review'
        WHEN v_geo_exception_type IN ('multi_region_alternative', 'multi_region_journey') THEN 'multi_region_needs_assistance'
        WHEN v_missing_authoritative_service_area THEN 'missing_authoritative_service_area'
        WHEN jsonb_array_length(v_available_service_languages) > 0 THEN 'no_language_match'
        WHEN v_has_mandatory_capabilities THEN 'no_qualified_specialist'
        WHEN v_has_restricted_eligibility THEN 'restricted_eligibility_unavailable'
        WHEN v_exclusive_partner_id IS NOT NULL OR v_is_proprietary THEN 'exclusive_partner_unavailable'
        ELSE 'no_available_partners'
    END;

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
        'requested_language_code', v_requested_lang_code,
        'requested_language_name', v_requested_lang_name,
        'available_service_languages', v_available_service_languages,
        'routing_reason', v_routing_reason,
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
        'routing_reason', v_routing_reason,
        'requested_language_code', v_requested_lang_code,
        'requested_language_name', v_requested_lang_name,
        'available_service_languages', v_available_service_languages,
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
