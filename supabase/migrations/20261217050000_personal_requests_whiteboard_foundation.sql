-- =============================================================================
-- IDEMO PART B — PERSONAL REQUESTS & PARTNER OPEN REQUESTS WHITEBOARD
-- Migration: 20261217050000_personal_requests_whiteboard_foundation.sql
--
-- Scope (Strictly Isolated, Additive & Independently Reversible):
--   1. Minimal additive extension on public.inquiries to permit converted
--      inquiry_domain = 'personal_request' rows (service_area_id nullable only
--      for personal_request). Preserves unique_active_match_per_inquiry and
--      all existing inquiry flows verbatim.
--   2. Feature flag & cap in public.system_settings — DISABLED BY DEFAULT
--      (personal_requests_enabled_countries = '').
--   3. Isolated pre-selection tables:
--      - public.personal_requests
--      - public.personal_request_proposals
--   4. Eight SECURITY DEFINER RPCs (service_role only) enforcing:
--      - Anonymous strict-allowlist Whiteboard projection (zero PII)
--      - Full server-side response-time partner authorisation
--      - Atomic FIFO max-3 proposals per round & 1 per partner per round
--      - Atomic conversion on visitor selection into standard single-partner
--        inquiries + inquiry_matches + partner_responses (preserving existing
--        visitor-initiated contact unlock via visitor_resolution verbatim)
--   5. Additive 48h / pre-start expiry sweep inside public.run_operational_watchdog().
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Additive public.inquiries Domain Support for Converted Personal Requests
-- -----------------------------------------------------------------------------
ALTER TABLE public.inquiries
  ALTER COLUMN service_area_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.inquiries'::regclass
      AND conname = 'inquiries_service_area_required_chk'
  ) THEN
    ALTER TABLE public.inquiries
      ADD CONSTRAINT inquiries_service_area_required_chk
      CHECK (inquiry_domain = 'personal_request' OR service_area_id IS NOT NULL);
  END IF;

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
      OR (inquiry_domain = 'personal_request' AND made_in_serbia_offer_id IS NULL AND partner_privilege_id IS NULL)
    );
END $$;

-- -----------------------------------------------------------------------------
-- 2. Feature Flag & Cap in public.system_settings (DISABLED BY DEFAULT)
-- -----------------------------------------------------------------------------
INSERT INTO public.system_settings (key, value, description)
VALUES
  (
    'personal_requests_enabled_countries',
    '',
    'Comma-separated ISO country codes (e.g. RS) where Personal Requests & Partner Open Requests Whiteboard are enabled. Empty = disabled.'
  ),
  (
    'personal_requests_max_proposals',
    '3',
    'Maximum complete valid partner proposals accepted per Personal Request round (FIFO).'
  )
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. Isolated Pre-Selection Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.personal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_reference_code VARCHAR(12) UNIQUE NOT NULL,
  country_code VARCHAR(8) NOT NULL REFERENCES public.countries(code) ON UPDATE CASCADE,
  service_area_id UUID NULL REFERENCES public.service_areas(id) ON DELETE SET NULL,
  destination_label VARCHAR(120) NOT NULL CHECK (char_length(btrim(destination_label)) BETWEEN 2 AND 120),
  preferred_date TIMESTAMPTZ NOT NULL,
  alternative_date TIMESTAMPTZ NULL,
  duration_label VARCHAR(60) NULL CHECK (duration_label IS NULL OR char_length(btrim(duration_label)) <= 60),
  party_size INT NOT NULL CHECK (party_size BETWEEN 1 AND 50),
  preferred_language_id UUID NOT NULL REFERENCES public.languages(id),
  budget_amount INT NULL CHECK (budget_amount IS NULL OR budget_amount > 0),
  budget_currency VARCHAR(8) NOT NULL DEFAULT 'EUR',
  budget_scope VARCHAR(16) NULL CHECK (budget_scope IS NULL OR budget_scope IN ('total', 'per_person')),
  experience_category VARCHAR(40) NULL CHECK (
    experience_category IS NULL OR experience_category IN (
      'culture_heritage',
      'nature_outdoor',
      'gastronomy_wine',
      'wellness_medical',
      'transfer_logistics',
      'other'
    )
  ),
  description TEXT NOT NULL CHECK (char_length(btrim(description)) BETWEEN 10 AND 500),
  -- Private fields: NEVER projected onto the Whiteboard or exposed to partners
  visitor_preferred_name VARCHAR(80) NULL,
  visitor_external_id TEXT NULL,
  recovery_token_hash VARCHAR(64) NOT NULL,
  recovery_token_expires_at TIMESTAMPTZ NOT NULL,
  -- Lifecycle & FIFO proposal cap
  status VARCHAR(24) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'proposals_full', 'selected', 'expired', 'cancelled', 'hidden')),
  round_number INT NOT NULL DEFAULT 1 CHECK (round_number BETWEEN 1 AND 2),
  max_proposals INT NOT NULL DEFAULT 3 CHECK (max_proposals BETWEEN 1 AND 5),
  proposal_count INT NOT NULL DEFAULT 0 CHECK (proposal_count >= 0 AND proposal_count <= max_proposals),
  expires_at TIMESTAMPTZ NOT NULL,
  selected_proposal_id UUID NULL,
  converted_inquiry_id UUID NULL REFERENCES public.inquiries(id) ON DELETE SET NULL,
  client_request_id UUID NULL,
  hidden_reason TEXT NULL,
  hidden_by UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_personal_requests_whiteboard_open
  ON public.personal_requests (country_code, status, expires_at DESC)
  WHERE status = 'open';

CREATE UNIQUE INDEX IF NOT EXISTS idx_personal_requests_client_request_id
  ON public.personal_requests (client_request_id)
  WHERE client_request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_personal_requests_expiry
  ON public.personal_requests (expires_at)
  WHERE status IN ('open', 'proposals_full');

ALTER TABLE public.personal_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.personal_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.personal_requests TO service_role;

CREATE TABLE IF NOT EXISTS public.personal_request_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  personal_request_id UUID NOT NULL REFERENCES public.personal_requests(id) ON DELETE CASCADE,
  round_number INT NOT NULL DEFAULT 1 CHECK (round_number BETWEEN 1 AND 2),
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  response_type public.response_type NOT NULL,
  message TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 5 AND 1000),
  proposed_start_at TIMESTAMPTZ NULL,
  proposed_end_at TIMESTAMPTZ NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'selected', 'declined', 'not_selected', 'expired', 'withdrawn')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_personal_request_proposal_partner_round
    UNIQUE (personal_request_id, round_number, partner_id)
);

CREATE INDEX IF NOT EXISTS idx_personal_request_proposals_req_round
  ON public.personal_request_proposals (personal_request_id, round_number, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_personal_request_proposals_partner
  ON public.personal_request_proposals (partner_id, created_at DESC);

ALTER TABLE public.personal_request_proposals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.personal_request_proposals FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.personal_request_proposals TO service_role;

-- -----------------------------------------------------------------------------
-- 4. Helper: Dynamic Feature Flag Check (Multi-Country via system_settings)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_personal_requests_country_enabled(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw TEXT;
  v_target TEXT;
BEGIN
  v_target := UPPER(BTRIM(COALESCE(p_country_code, '')));
  IF v_target = '' THEN
    RETURN FALSE;
  END IF;

  SELECT value INTO v_raw
  FROM public.system_settings
  WHERE key = 'personal_requests_enabled_countries';

  IF v_raw IS NULL OR BTRIM(v_raw) = '' THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM unnest(string_to_array(v_raw, ',')) AS item
    WHERE UPPER(BTRIM(item)) = v_target
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_personal_requests_country_enabled(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_personal_requests_country_enabled(TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 5. RPC 1: create_personal_request_secure
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_personal_request_secure(
  p_country_code TEXT,
  p_service_area_id UUID DEFAULT NULL,
  p_destination_label TEXT DEFAULT NULL,
  p_preferred_date TIMESTAMPTZ DEFAULT NULL,
  p_alternative_date TIMESTAMPTZ DEFAULT NULL,
  p_duration_label TEXT DEFAULT NULL,
  p_party_size INT DEFAULT 2,
  p_preferred_language_id UUID DEFAULT NULL,
  p_budget_amount INT DEFAULT NULL,
  p_budget_currency TEXT DEFAULT 'EUR',
  p_budget_scope TEXT DEFAULT NULL,
  p_experience_category TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_visitor_preferred_name TEXT DEFAULT NULL,
  p_visitor_external_id TEXT DEFAULT NULL,
  p_client_request_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_country TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_dest TEXT := BTRIM(COALESCE(p_destination_label, ''));
  v_desc TEXT := BTRIM(COALESCE(p_description, ''));
  v_existing RECORD;
  v_sa_country TEXT;
  v_lang_code TEXT;
  v_max_proposals INT := 3;
  v_raw_token TEXT;
  v_token_hash TEXT;
  v_ref_code VARCHAR(12);
  v_expires_at TIMESTAMPTZ;
  v_request_id UUID;
  v_attempt INT := 0;
BEGIN
  -- 1. Idempotency check
  IF p_client_request_id IS NOT NULL THEN
    SELECT id, public_reference_code, status, expires_at
    INTO v_existing
    FROM public.personal_requests
    WHERE client_request_id = p_client_request_id;

    IF v_existing.id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', TRUE,
        'is_duplicate', TRUE,
        'request_id', v_existing.id,
        'public_reference_code', v_existing.public_reference_code,
        'status', v_existing.status,
        'expires_at', v_existing.expires_at
      );
    END IF;
  END IF;

  -- 2. Dynamic country activation & existence check
  IF NOT EXISTS (SELECT 1 FROM public.countries WHERE UPPER(code) = v_country) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY', 'message', 'Unsupported country.');
  END IF;

  IF NOT public.is_personal_requests_country_enabled(v_country) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FEATURE_DISABLED',
      'message', 'Personal requests are not currently active in this destination.'
    );
  END IF;

  -- 3. Core input validation
  IF char_length(v_dest) < 2 OR char_length(v_dest) > 120 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_DESTINATION', 'message', 'Destination must be between 2 and 120 characters.');
  END IF;

  IF char_length(v_desc) < 10 OR char_length(v_desc) > 500 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_DESCRIPTION', 'message', 'Description must be between 10 and 500 characters.');
  END IF;

  IF p_preferred_date IS NULL OR p_preferred_date <= NOW() THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_DATE', 'message', 'Preferred date must be in the future.');
  END IF;

  IF p_party_size IS NULL OR p_party_size < 1 OR p_party_size > 50 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_PARTY_SIZE', 'message', 'Party size must be between 1 and 50.');
  END IF;

  IF p_service_area_id IS NOT NULL THEN
    SELECT UPPER(country_code) INTO v_sa_country
    FROM public.service_areas
    WHERE id = p_service_area_id;

    IF v_sa_country IS NULL OR v_sa_country <> v_country THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_SERVICE_AREA', 'message', 'Selected region does not belong to this country.');
    END IF;
  END IF;

  SELECT LOWER(code) INTO v_lang_code
  FROM public.languages
  WHERE id = p_preferred_language_id;

  IF v_lang_code IS NULL OR v_lang_code = 'en-test' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_LANGUAGE', 'message', 'Preferred language is invalid.');
  END IF;

  v_max_proposals := LEAST(5, GREATEST(1, public.get_system_setting_int('personal_requests_max_proposals', 3)));
  v_expires_at := LEAST(NOW() + INTERVAL '48 hours', p_preferred_date);
  IF v_expires_at <= NOW() THEN
    v_expires_at := NOW() + INTERVAL '1 hour';
  END IF;

  v_raw_token := 'idm_rc_' || replace(gen_random_uuid()::text, '-', '');
  v_token_hash := encode(sha256(v_raw_token::bytea), 'hex');

  -- Generate unique <= 12-char reference code (e.g. RS-P-4K9M2A) compatible with inquiries.public_reference_code VARCHAR(12)
  LOOP
    v_attempt := v_attempt + 1;
    v_ref_code := LEFT(v_country, 2) || '-P-' || UPPER(SUBSTRING(replace(gen_random_uuid()::text, '-', '') FROM 1 FOR 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.personal_requests WHERE public_reference_code = v_ref_code)
          AND NOT EXISTS (SELECT 1 FROM public.inquiries WHERE public_reference_code = v_ref_code);
    IF v_attempt >= 10 THEN
      RAISE EXCEPTION 'Unable to allocate unique reference code.' USING ERRCODE = '22000';
    END IF;
  END LOOP;

  INSERT INTO public.personal_requests (
    public_reference_code,
    country_code,
    service_area_id,
    destination_label,
    preferred_date,
    alternative_date,
    duration_label,
    party_size,
    preferred_language_id,
    budget_amount,
    budget_currency,
    budget_scope,
    experience_category,
    description,
    visitor_preferred_name,
    visitor_external_id,
    recovery_token_hash,
    recovery_token_expires_at,
    status,
    round_number,
    max_proposals,
    proposal_count,
    expires_at,
    client_request_id
  ) VALUES (
    v_ref_code,
    v_country,
    p_service_area_id,
    v_dest,
    p_preferred_date,
    p_alternative_date,
    NULLIF(BTRIM(COALESCE(p_duration_label, '')), ''),
    p_party_size,
    p_preferred_language_id,
    p_budget_amount,
    COALESCE(NULLIF(UPPER(BTRIM(COALESCE(p_budget_currency, 'EUR'))), ''), 'EUR'),
    CASE WHEN p_budget_amount IS NULL THEN NULL ELSE COALESCE(p_budget_scope, 'total') END,
    NULLIF(BTRIM(COALESCE(p_experience_category, '')), ''),
    v_desc,
    NULLIF(LEFT(BTRIM(COALESCE(p_visitor_preferred_name, '')), 80), ''),
    NULLIF(BTRIM(COALESCE(p_visitor_external_id, '')), ''),
    v_token_hash,
    NOW() + INTERVAL '30 days',
    'open',
    1,
    v_max_proposals,
    0,
    v_expires_at,
    p_client_request_id
  )
  RETURNING id INTO v_request_id;

  INSERT INTO public.audit_logs (
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    'visitor_anonymous',
    'personal_request_created',
    'personal_requests',
    v_request_id,
    'success',
    jsonb_build_object(
      'public_reference_code', v_ref_code,
      'country_code', v_country,
      'service_area_id', p_service_area_id,
      'party_size', p_party_size,
      'language_code', v_lang_code,
      'experience_category', p_experience_category
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'request_id', v_request_id,
    'public_reference_code', v_ref_code,
    'raw_recovery_token', v_raw_token,
    'status', 'open',
    'max_proposals', v_max_proposals,
    'expires_at', v_expires_at,
    'country_code', v_country
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_personal_request_secure(
  TEXT, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, INT, UUID, INT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_personal_request_secure(
  TEXT, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, INT, UUID, INT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID
) TO service_role;

-- -----------------------------------------------------------------------------
-- 6. RPC 2: list_open_requests_public_secure (Strict Anonymous Allowlist)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_open_requests_public_secure(
  p_country_code TEXT,
  p_service_area_id UUID DEFAULT NULL,
  p_page INT DEFAULT 1,
  p_page_size INT DEFAULT 20
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_country TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_page INT := GREATEST(1, COALESCE(p_page, 1));
  v_page_size INT := LEAST(20, GREATEST(1, COALESCE(p_page_size, 20)));
  v_offset INT := (v_page - 1) * v_page_size;
  v_enabled BOOLEAN;
  v_total INT := 0;
  v_items JSONB := '[]'::jsonb;
BEGIN
  v_enabled := public.is_personal_requests_country_enabled(v_country);
  IF NOT v_enabled THEN
    RETURN jsonb_build_object(
      'success', TRUE,
      'enabled', FALSE,
      'country_code', v_country,
      'page', v_page,
      'page_size', v_page_size,
      'total_count', 0,
      'requests', '[]'::jsonb
    );
  END IF;

  SELECT COUNT(*)::int INTO v_total
  FROM public.personal_requests pr
  WHERE UPPER(pr.country_code) = v_country
    AND pr.status = 'open'
    AND pr.proposal_count < pr.max_proposals
    AND pr.expires_at > NOW()
    AND (p_service_area_id IS NULL OR pr.service_area_id = p_service_area_id);

  -- Strict Allowlist Projection: ZERO visitor_preferred_name, ZERO contact data,
  -- ZERO recovery tokens, ZERO competing partner proposal details.
  SELECT COALESCE(jsonb_agg(item_json ORDER BY sort_created DESC), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT
      pr.created_at AS sort_created,
      jsonb_build_object(
        'id', pr.id,
        'public_reference_code', pr.public_reference_code,
        'country_code', pr.country_code,
        'service_area_id', pr.service_area_id,
        'service_area_name', sa.name_en,
        'destination_label', pr.destination_label,
        'preferred_date', pr.preferred_date,
        'alternative_date', pr.alternative_date,
        'duration_label', pr.duration_label,
        'party_size', pr.party_size,
        'preferred_language_id', pr.preferred_language_id,
        'preferred_language_code', l.code,
        'preferred_language_name', l.name,
        'budget_amount', pr.budget_amount,
        'budget_currency', pr.budget_currency,
        'budget_scope', pr.budget_scope,
        'experience_category', pr.experience_category,
        'description', pr.description,
        'round_number', pr.round_number,
        'remaining_slots', GREATEST(0, pr.max_proposals - pr.proposal_count),
        'max_proposals', pr.max_proposals,
        'expires_at', pr.expires_at,
        'created_at', pr.created_at
      ) AS item_json
    FROM public.personal_requests pr
    JOIN public.languages l ON l.id = pr.preferred_language_id
    LEFT JOIN public.service_areas sa ON sa.id = pr.service_area_id
    WHERE UPPER(pr.country_code) = v_country
      AND pr.status = 'open'
      AND pr.proposal_count < pr.max_proposals
      AND pr.expires_at > NOW()
      AND (p_service_area_id IS NULL OR pr.service_area_id = p_service_area_id)
    ORDER BY pr.created_at DESC
    LIMIT v_page_size
    OFFSET v_offset
  ) paged;

  RETURN jsonb_build_object(
    'success', TRUE,
    'enabled', TRUE,
    'country_code', v_country,
    'page', v_page,
    'page_size', v_page_size,
    'total_count', v_total,
    'requests', v_items
  );
END;
$$;

REVOKE ALL ON FUNCTION public.list_open_requests_public_secure(TEXT, UUID, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_open_requests_public_secure(TEXT, UUID, INT, INT) TO service_role;

-- -----------------------------------------------------------------------------
-- 7. RPC 3: check_partner_open_request_eligibility_internal
--    Enforces all 9 server-side partner authorisation checks at reply & selection time.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_partner_open_request_eligibility_internal(
  p_partner_id UUID,
  p_country_code TEXT,
  p_service_area_id UUID,
  p_language_id UUID,
  p_experience_category TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_partner RECORD;
  v_ppc RECORD;
  v_country TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_has_coverage BOOLEAN := FALSE;
  v_has_language BOOLEAN := FALSE;
BEGIN
  SELECT
    p.id,
    p.public_code,
    p.status::text AS status_text,
    COALESCE(p.must_change_pin, FALSE) AS must_change_pin,
    COALESCE(p.is_open_for_inquiries, FALSE) AS is_open_for_inquiries,
    p.paused_until,
    LOWER(COALESCE(p.studio_verification_status, '')) AS studio_verif,
    COALESCE(p.concierge_routing_eligible, FALSE) AS concierge_routing_eligible,
    UPPER(COALESCE(p.country_code, '')) AS country_code
  INTO v_partner
  FROM public.partners p
  WHERE p.id = p_partner_id;

  IF v_partner.id IS NULL THEN
    RETURN jsonb_build_object('eligible', FALSE, 'code', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found.');
  END IF;

  IF v_partner.status_text <> 'active' THEN
    RETURN jsonb_build_object('eligible', FALSE, 'code', 'PARTNER_NOT_ACTIVE', 'message', 'Your partner account must be active to respond.');
  END IF;

  IF v_partner.must_change_pin THEN
    RETURN jsonb_build_object('eligible', FALSE, 'code', 'PIN_CHANGE_REQUIRED', 'message', 'Replace your temporary PIN before responding.');
  END IF;

  IF UPPER(COALESCE(v_partner.public_code, '')) = 'IDEMO' THEN
    RETURN jsonb_build_object('eligible', FALSE, 'code', 'TEMPLATE_ACCOUNT_BLOCKED', 'message', 'Demonstration template accounts cannot submit proposals.');
  END IF;

  IF NOT v_partner.is_open_for_inquiries OR (v_partner.paused_until IS NOT NULL AND v_partner.paused_until > NOW()) THEN
    RETURN jsonb_build_object('eligible', FALSE, 'code', 'PARTNER_PAUSED', 'message', 'Your account is currently paused or closed for inquiries.');
  END IF;

  IF v_partner.studio_verif NOT IN ('verified', 'approved', 'public contact verified') THEN
    RETURN jsonb_build_object('eligible', FALSE, 'code', 'STUDIO_VERIFICATION_REQUIRED', 'message', 'Studio verification is required to respond to Open Requests.');
  END IF;

  IF NOT v_partner.concierge_routing_eligible THEN
    RETURN jsonb_build_object('eligible', FALSE, 'code', 'NOT_ROUTING_ELIGIBLE', 'message', 'Concierge routing eligibility is required to respond to Open Requests.');
  END IF;

  -- Approved & published Partner Passport with valid published contact
  SELECT
    review_status::text AS review_status_text,
    intro_published,
    published_contact_phone,
    published_contact_email,
    COALESCE(service_coverage_scope, '') AS service_coverage_scope,
    COALESCE(medical_verification_status, 'not_applicable') AS medical_verification_status
  INTO v_ppc
  FROM public.partner_profile_content
  WHERE partner_id = p_partner_id;

  IF v_ppc.review_status_text IS DISTINCT FROM 'approved'
     OR NULLIF(BTRIM(COALESCE(v_ppc.intro_published, '')), '') IS NULL
     OR (
       NULLIF(BTRIM(COALESCE(v_ppc.published_contact_phone, '')), '') IS NULL
       AND NULLIF(BTRIM(COALESCE(v_ppc.published_contact_email, '')), '') IS NULL
     ) THEN
    RETURN jsonb_build_object(
      'eligible', FALSE,
      'code', 'PASSPORT_APPROVAL_REQUIRED',
      'message', 'An approved Partner Passport with published introduction and contact details is required.'
    );
  END IF;

  -- Country authorisation check
  IF v_partner.country_code <> v_country THEN
    RETURN jsonb_build_object(
      'eligible', FALSE,
      'code', 'COUNTRY_NOT_AUTHORISED',
      'message', 'Your partner profile is not authorised for requests in this country.'
    );
  END IF;

  -- Regional / nationwide approved coverage check
  IF v_ppc.service_coverage_scope = 'nationwide' THEN
    v_has_coverage := TRUE;
  ELSIF p_service_area_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.partner_service_areas psa
      JOIN public.service_areas sa ON sa.id = psa.service_area_id
      WHERE psa.partner_id = p_partner_id
        AND psa.service_area_id = p_service_area_id
        AND psa.status = 'approved'::public.moderation_status
        AND UPPER(sa.country_code) = v_country
    ) INTO v_has_coverage;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.partner_service_areas psa
      JOIN public.service_areas sa ON sa.id = psa.service_area_id
      WHERE psa.partner_id = p_partner_id
        AND psa.status = 'approved'::public.moderation_status
        AND UPPER(sa.country_code) = v_country
    ) INTO v_has_coverage;
  END IF;

  IF NOT v_has_coverage THEN
    RETURN jsonb_build_object(
      'eligible', FALSE,
      'code', 'COVERAGE_NOT_AUTHORISED',
      'message', 'Your approved service coverage does not include this region.'
    );
  END IF;

  -- Approved service language check (strict Stage 1B canonical matching)
  SELECT EXISTS (
    SELECT 1
    FROM public.partner_languages pl
    JOIN public.languages l ON l.id = pl.language_id
    WHERE pl.partner_id = p_partner_id
      AND pl.language_id = p_language_id
      AND pl.status = 'approved'::public.moderation_status
      AND LOWER(l.code) <> 'en-test'
  ) INTO v_has_language;

  IF NOT v_has_language THEN
    RETURN jsonb_build_object(
      'eligible', FALSE,
      'code', 'LANGUAGE_NOT_AUTHORISED',
      'message', 'Your approved Partner Passport languages do not include the requested language.'
    );
  END IF;

  -- Medical / licensed verification gate for wellness_medical requests
  IF COALESCE(p_experience_category, '') = 'wellness_medical'
     AND v_ppc.medical_verification_status <> 'verified' THEN
    RETURN jsonb_build_object(
      'eligible', FALSE,
      'code', 'MEDICAL_VERIFICATION_REQUIRED',
      'message', 'Verified medical credentials are required to respond to medical/wellness requests.'
    );
  END IF;

  RETURN jsonb_build_object('eligible', TRUE);
END;
$$;

REVOKE ALL ON FUNCTION public.check_partner_open_request_eligibility_internal(UUID, TEXT, UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_partner_open_request_eligibility_internal(UUID, TEXT, UUID, UUID, TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 8. RPC 4: submit_personal_request_proposal_secure (Atomic FIFO Cap)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_personal_request_proposal_secure(
  p_partner_id UUID,
  p_request_id UUID,
  p_response_type TEXT,
  p_message TEXT,
  p_proposed_start_at TIMESTAMPTZ DEFAULT NULL,
  p_proposed_end_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.personal_requests%ROWTYPE;
  v_elig JSONB;
  v_resp_type public.response_type;
  v_msg TEXT := BTRIM(COALESCE(p_message, ''));
  v_proposal_id UUID;
  v_new_count INT;
  v_new_status VARCHAR(24);
BEGIN
  IF char_length(v_msg) < 5 OR char_length(v_msg) > 1000 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_MESSAGE', 'message', 'Proposal message must be between 5 and 1000 characters.');
  END IF;

  IF p_response_type NOT IN ('accept_as_requested', 'propose_alternative') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_RESPONSE_TYPE', 'message', 'Unsupported proposal type.');
  END IF;
  v_resp_type := p_response_type::public.response_type;

  -- Lock request row for atomic FIFO slot enforcement
  SELECT * INTO v_req
  FROM public.personal_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF v_req.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'REQUEST_NOT_FOUND', 'message', 'Personal request not found.');
  END IF;

  IF NOT public.is_personal_requests_country_enabled(v_req.country_code) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FEATURE_DISABLED', 'message', 'Personal requests are currently paused in this country.');
  END IF;

  IF v_req.expires_at <= NOW() AND v_req.status IN ('open', 'proposals_full') THEN
    UPDATE public.personal_requests
    SET status = 'expired', updated_at = NOW()
    WHERE id = v_req.id;
    RETURN jsonb_build_object('success', FALSE, 'error', 'REQUEST_EXPIRED', 'message', 'This request has expired.');
  END IF;

  IF v_req.status <> 'open' OR v_req.proposal_count >= v_req.max_proposals THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'PROPOSALS_CLOSED',
      'message', 'This request has already reached its proposal limit or is no longer open.'
    );
  END IF;

  -- Full response-time partner authorisation check
  v_elig := public.check_partner_open_request_eligibility_internal(
    p_partner_id,
    v_req.country_code,
    v_req.service_area_id,
    v_req.preferred_language_id,
    v_req.experience_category
  );

  IF COALESCE((v_elig->>'eligible')::boolean, FALSE) IS NOT TRUE THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', COALESCE(v_elig->>'code', 'NOT_ELIGIBLE'),
      'message', COALESCE(v_elig->>'message', 'Partner is not authorised to reply to this request.')
    );
  END IF;

  -- One proposal per partner per round
  IF EXISTS (
    SELECT 1 FROM public.personal_request_proposals
    WHERE personal_request_id = v_req.id
      AND round_number = v_req.round_number
      AND partner_id = p_partner_id
  ) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'ALREADY_SUBMITTED',
      'message', 'You have already submitted a proposal for this request.'
    );
  END IF;

  INSERT INTO public.personal_request_proposals (
    personal_request_id,
    round_number,
    partner_id,
    response_type,
    message,
    proposed_start_at,
    proposed_end_at,
    status
  ) VALUES (
    v_req.id,
    v_req.round_number,
    p_partner_id,
    v_resp_type,
    v_msg,
    p_proposed_start_at,
    p_proposed_end_at,
    'submitted'
  )
  RETURNING id INTO v_proposal_id;

  v_new_count := v_req.proposal_count + 1;
  v_new_status := CASE WHEN v_new_count >= v_req.max_proposals THEN 'proposals_full' ELSE 'open' END;

  UPDATE public.personal_requests
  SET
    proposal_count = v_new_count,
    status = v_new_status,
    updated_at = NOW()
  WHERE id = v_req.id;

  INSERT INTO public.audit_logs (
    actor_partner_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    p_partner_id,
    'partner',
    'personal_request_proposal_submitted',
    'personal_requests',
    v_req.id,
    'success',
    jsonb_build_object(
      'proposal_id', v_proposal_id,
      'public_reference_code', v_req.public_reference_code,
      'round_number', v_req.round_number,
      'proposal_count', v_new_count,
      'new_status', v_new_status,
      'response_type', p_response_type
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'proposal_id', v_proposal_id,
    'request_status', v_new_status,
    'proposal_count', v_new_count,
    'remaining_slots', GREATEST(0, v_req.max_proposals - v_new_count),
    'visitor_external_id', v_req.visitor_external_id,
    'public_reference_code', v_req.public_reference_code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_personal_request_proposal_secure(
  UUID, UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_personal_request_proposal_secure(
  UUID, UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ
) TO service_role;

-- -----------------------------------------------------------------------------
-- 9. RPC 5: get_visitor_personal_request_secure (Token-Authenticated Status + Proposals)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_visitor_personal_request_secure(
  p_request_id UUID,
  p_raw_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.personal_requests%ROWTYPE;
  v_token_hash TEXT;
  v_proposals JSONB := '[]'::jsonb;
  v_lang_code TEXT;
  v_lang_name TEXT;
  v_sa_name TEXT;
BEGIN
  IF p_request_id IS NULL OR NULLIF(BTRIM(COALESCE(p_raw_token, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Valid request token is required.');
  END IF;

  v_token_hash := encode(sha256(BTRIM(p_raw_token)::bytea), 'hex');

  SELECT * INTO v_req
  FROM public.personal_requests
  WHERE id = p_request_id
    AND recovery_token_hash = v_token_hash;

  IF v_req.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Request not found or token invalid.');
  END IF;

  SELECT code, name INTO v_lang_code, v_lang_name
  FROM public.languages WHERE id = v_req.preferred_language_id;

  IF v_req.service_area_id IS NOT NULL THEN
    SELECT name_en INTO v_sa_name FROM public.service_areas WHERE id = v_req.service_area_id;
  END IF;

  -- Project approved Partner Passport summaries WITHOUT partner phone/email prior to selection
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'proposal_id', prp.id,
      'round_number', prp.round_number,
      'partner_id', p.id,
      'partner_name', p.name,
      'partner_code', p.public_code,
      'response_type', prp.response_type::text,
      'message', prp.message,
      'proposed_start_at', prp.proposed_start_at,
      'proposed_end_at', prp.proposed_end_at,
      'status', prp.status,
      'created_at', prp.created_at,
      'passport', jsonb_build_object(
        'intro_published', ppc.intro_published,
        'published_photo_path', CASE WHEN COALESCE(ppc.photo_consent_given, FALSE) THEN ppc.published_photo_path ELSE NULL END,
        'partner_type', ppc.partner_type,
        'published_languages', COALESCE(ppc.published_languages, ARRAY[]::TEXT[]),
        'transport_capacity', ppc.transport_capacity,
        'guide_licence', ppc.guide_licence
      )
    )
    ORDER BY prp.created_at ASC
  ), '[]'::jsonb)
  INTO v_proposals
  FROM public.personal_request_proposals prp
  JOIN public.partners p ON p.id = prp.partner_id
  LEFT JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
  WHERE prp.personal_request_id = v_req.id
    AND prp.round_number = v_req.round_number;

  RETURN jsonb_build_object(
    'success', TRUE,
    'request', jsonb_build_object(
      'id', v_req.id,
      'public_reference_code', v_req.public_reference_code,
      'country_code', v_req.country_code,
      'service_area_id', v_req.service_area_id,
      'service_area_name', v_sa_name,
      'destination_label', v_req.destination_label,
      'preferred_date', v_req.preferred_date,
      'alternative_date', v_req.alternative_date,
      'duration_label', v_req.duration_label,
      'party_size', v_req.party_size,
      'preferred_language_id', v_req.preferred_language_id,
      'preferred_language_code', v_lang_code,
      'preferred_language_name', v_lang_name,
      'budget_amount', v_req.budget_amount,
      'budget_currency', v_req.budget_currency,
      'budget_scope', v_req.budget_scope,
      'experience_category', v_req.experience_category,
      'description', v_req.description,
      'status', CASE WHEN v_req.status IN ('open', 'proposals_full') AND v_req.expires_at <= NOW() THEN 'expired' ELSE v_req.status END,
      'round_number', v_req.round_number,
      'max_proposals', v_req.max_proposals,
      'proposal_count', v_req.proposal_count,
      'expires_at', v_req.expires_at,
      'selected_proposal_id', v_req.selected_proposal_id,
      'converted_inquiry_id', v_req.converted_inquiry_id,
      'created_at', v_req.created_at
    ),
    'proposals', v_proposals
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_visitor_personal_request_secure(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_visitor_personal_request_secure(UUID, TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 10. RPC 6: select_personal_request_proposal_secure
--     Atomically converts chosen proposal into a single-partner confirmed
--     public.inquiries + inquiry_matches + partner_responses row so existing
--     visitor_resolution /partner-introduction & Partner Workspace work verbatim.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.select_personal_request_proposal_secure(
  p_request_id UUID,
  p_raw_token TEXT,
  p_proposal_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.personal_requests%ROWTYPE;
  v_prop public.personal_request_proposals%ROWTYPE;
  v_token_hash TEXT;
  v_elig JSONB;
  v_inquiry_id UUID;
  v_match_id UUID;
  v_lang_name TEXT;
  v_structured_notes TEXT;
  v_guest_label TEXT;
  v_budget_str TEXT;
  v_effective_start TIMESTAMPTZ;
  v_effective_end TIMESTAMPTZ;
BEGIN
  IF p_request_id IS NULL OR p_proposal_id IS NULL OR NULLIF(BTRIM(COALESCE(p_raw_token, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_REQUEST', 'message', 'Valid request, token, and proposal are required.');
  END IF;

  v_token_hash := encode(sha256(BTRIM(p_raw_token)::bytea), 'hex');

  SELECT * INTO v_req
  FROM public.personal_requests
  WHERE id = p_request_id
    AND recovery_token_hash = v_token_hash
  FOR UPDATE;

  IF v_req.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Request not found or token invalid.');
  END IF;

  -- Idempotent replay if already converted for the same proposal
  IF v_req.status = 'selected' AND v_req.selected_proposal_id = p_proposal_id AND v_req.converted_inquiry_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', TRUE,
      'is_duplicate', TRUE,
      'inquiry_id', v_req.converted_inquiry_id,
      'public_reference_code', v_req.public_reference_code
    );
  END IF;

  IF v_req.status NOT IN ('open', 'proposals_full') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'REQUEST_NOT_SELECTABLE', 'message', 'This personal request is no longer open for selection.');
  END IF;

  IF v_req.expires_at <= NOW() THEN
    UPDATE public.personal_requests SET status = 'expired', updated_at = NOW() WHERE id = v_req.id;
    RETURN jsonb_build_object('success', FALSE, 'error', 'REQUEST_EXPIRED', 'message', 'This personal request has expired.');
  END IF;

  SELECT * INTO v_prop
  FROM public.personal_request_proposals
  WHERE id = p_proposal_id
    AND personal_request_id = v_req.id
    AND round_number = v_req.round_number
    AND status = 'submitted'
  FOR UPDATE;

  IF v_prop.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PROPOSAL_NOT_AVAILABLE', 'message', 'Selected proposal is no longer available.');
  END IF;

  -- Re-verify partner eligibility at selection time
  v_elig := public.check_partner_open_request_eligibility_internal(
    v_prop.partner_id,
    v_req.country_code,
    v_req.service_area_id,
    v_req.preferred_language_id,
    v_req.experience_category
  );

  IF COALESCE((v_elig->>'eligible')::boolean, FALSE) IS NOT TRUE THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', COALESCE(v_elig->>'code', 'PARTNER_UNAVAILABLE'),
      'message', 'This partner is no longer eligible to fulfil this request.'
    );
  END IF;

  SELECT name INTO v_lang_name FROM public.languages WHERE id = v_req.preferred_language_id;
  v_guest_label := COALESCE(NULLIF(BTRIM(v_req.visitor_preferred_name), ''), 'IDEMO Guest');
  v_budget_str := CASE
    WHEN v_req.budget_amount IS NOT NULL THEN
      v_req.budget_amount::text || ' ' || COALESCE(v_req.budget_currency, 'EUR') ||
      CASE WHEN v_req.budget_scope = 'per_person' THEN ' / person' ELSE ' total' END
    ELSE 'Flexible'
  END;

  v_structured_notes :=
    '[Guest: ' || v_guest_label ||
    ' | Party: ' || v_req.party_size::text ||
    ' | Language: ' || COALESCE(v_lang_name, 'English') ||
    ' | Destination: ' || v_req.destination_label ||
    ' | Duration: ' || COALESCE(v_req.duration_label, 'Flexible') ||
    ' | Budget: ' || v_budget_str || ']' || E'\n' ||
    v_req.description;

  v_effective_start := COALESCE(v_prop.proposed_start_at, v_req.preferred_date);
  v_effective_end := COALESCE(v_prop.proposed_end_at, v_effective_start + INTERVAL '4 hours');

  -- 1. Create standard single-partner confirmed inquiry (reusing visitor's recovery_token_hash!)
  INSERT INTO public.inquiries (
    recommendation_id,
    status,
    visitor_notes,
    preferred_language_id,
    service_area_id,
    requested_start_at,
    requested_end_at,
    public_reference_code,
    recovery_token_hash,
    recovery_token_expires_at,
    inquiry_domain,
    party_size,
    country_code
  ) VALUES (
    NULL,
    'confirmed'::public.inquiry_status,
    v_structured_notes,
    v_req.preferred_language_id,
    v_req.service_area_id,
    v_effective_start,
    v_effective_end,
    v_req.public_reference_code,
    v_req.recovery_token_hash,
    GREATEST(v_req.recovery_token_expires_at, NOW() + INTERVAL '30 days'),
    'personal_request',
    v_req.party_size,
    v_req.country_code
  )
  RETURNING id INTO v_inquiry_id;

  -- 2. Private contact row stores preferred name ONLY (NULL email & NULL phone — visitor-initiated contact preserved)
  INSERT INTO public.inquiry_private_contacts (inquiry_id, visitor_name, email, phone_number)
  VALUES (v_inquiry_id, v_guest_label, NULL, NULL);

  INSERT INTO public.visitor_consents (inquiry_id, consent_text_version, purpose, channel)
  VALUES (v_inquiry_id, 'personal_request_v1.0', 'visitor_initiated_partner_selection', 'personal_request_whiteboard');

  -- 3. Single selected match & accepted partner response (never violates unique_active_match_per_inquiry)
  INSERT INTO public.inquiry_matches (inquiry_id, partner_id, status, offered_at, expires_at)
  VALUES (v_inquiry_id, v_prop.partner_id, 'selected'::public.match_status, v_prop.created_at, NOW() + INTERVAL '48 hours')
  RETURNING id INTO v_match_id;

  INSERT INTO public.partner_responses (match_id, response_type, message, proposed_start_at, proposed_end_at, status)
  VALUES (v_match_id, v_prop.response_type, v_prop.message, v_prop.proposed_start_at, v_prop.proposed_end_at, 'accepted_by_visitor'::public.partner_response_status);

  -- 4. Close Personal Request & mark unselected competing proposals cleanly
  UPDATE public.personal_request_proposals
  SET status = 'selected', updated_at = NOW()
  WHERE id = v_prop.id;

  UPDATE public.personal_request_proposals
  SET status = 'not_selected', updated_at = NOW()
  WHERE personal_request_id = v_req.id
    AND round_number = v_req.round_number
    AND id <> v_prop.id
    AND status = 'submitted';

  UPDATE public.personal_requests
  SET
    status = 'selected',
    selected_proposal_id = v_prop.id,
    converted_inquiry_id = v_inquiry_id,
    updated_at = NOW()
  WHERE id = v_req.id;

  INSERT INTO public.audit_logs (
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    'visitor_anonymous',
    'personal_request_proposal_selected',
    'personal_requests',
    v_req.id,
    'success',
    jsonb_build_object(
      'proposal_id', v_prop.id,
      'partner_id', v_prop.partner_id,
      'converted_inquiry_id', v_inquiry_id,
      'match_id', v_match_id,
      'public_reference_code', v_req.public_reference_code
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'inquiry_id', v_inquiry_id,
    'match_id', v_match_id,
    'partner_id', v_prop.partner_id,
    'public_reference_code', v_req.public_reference_code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.select_personal_request_proposal_secure(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.select_personal_request_proposal_secure(UUID, TEXT, UUID) TO service_role;

-- -----------------------------------------------------------------------------
-- 11. RPC 7: resolve_personal_request_visitor_action_secure (decline | reopen | cancel)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_personal_request_visitor_action_secure(
  p_request_id UUID,
  p_raw_token TEXT,
  p_action TEXT,
  p_proposal_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.personal_requests%ROWTYPE;
  v_token_hash TEXT;
  v_remaining_submitted INT := 0;
  v_new_expiry TIMESTAMPTZ;
BEGIN
  IF p_request_id IS NULL OR NULLIF(BTRIM(COALESCE(p_raw_token, '')), '') IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Valid request token is required.');
  END IF;

  v_token_hash := encode(sha256(BTRIM(p_raw_token)::bytea), 'hex');

  SELECT * INTO v_req
  FROM public.personal_requests
  WHERE id = p_request_id
    AND recovery_token_hash = v_token_hash
  FOR UPDATE;

  IF v_req.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Request not found or token invalid.');
  END IF;

  IF p_action = 'decline_proposal' THEN
    IF p_proposal_id IS NULL THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_PROPOSAL', 'message', 'Proposal ID is required.');
    END IF;

    UPDATE public.personal_request_proposals
    SET status = 'declined', updated_at = NOW()
    WHERE id = p_proposal_id
      AND personal_request_id = v_req.id
      AND round_number = v_req.round_number
      AND status = 'submitted';

    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'PROPOSAL_NOT_FOUND', 'message', 'Proposal not found or already resolved.');
    END IF;

    RETURN jsonb_build_object('success', TRUE, 'action', 'decline_proposal', 'proposal_id', p_proposal_id);

  ELSIF p_action = 'reopen' THEN
    IF v_req.status NOT IN ('open', 'proposals_full') THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'CANNOT_REOPEN', 'message', 'Only open or full requests can be reopened.');
    END IF;

    IF v_req.round_number >= 2 THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'REOPEN_LIMIT_REACHED', 'message', 'This personal request has already been reopened once.');
    END IF;

    IF v_req.preferred_date <= NOW() + INTERVAL '1 hour' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'DATE_TOO_SOON', 'message', 'Preferred experience date is too close to reopen.');
    END IF;

    -- Mark any remaining submitted proposals in round 1 as declined
    UPDATE public.personal_request_proposals
    SET status = 'declined', updated_at = NOW()
    WHERE personal_request_id = v_req.id
      AND round_number = v_req.round_number
      AND status = 'submitted';

    v_new_expiry := LEAST(NOW() + INTERVAL '48 hours', v_req.preferred_date);

    UPDATE public.personal_requests
    SET
      round_number = v_req.round_number + 1,
      proposal_count = 0,
      status = 'open',
      expires_at = v_new_expiry,
      updated_at = NOW()
    WHERE id = v_req.id;

    INSERT INTO public.audit_logs (
      actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      'visitor_anonymous', 'personal_request_reopened', 'personal_requests', v_req.id, 'success',
      jsonb_build_object('new_round_number', v_req.round_number + 1, 'expires_at', v_new_expiry)
    );

    RETURN jsonb_build_object('success', TRUE, 'action', 'reopen', 'round_number', v_req.round_number + 1, 'expires_at', v_new_expiry);

  ELSIF p_action = 'cancel' THEN
    IF v_req.status = 'selected' THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'ALREADY_SELECTED', 'message', 'A partner has already been confirmed for this request.');
    END IF;

    UPDATE public.personal_request_proposals
    SET status = 'expired', updated_at = NOW()
    WHERE personal_request_id = v_req.id
      AND status = 'submitted';

    UPDATE public.personal_requests
    SET status = 'cancelled', updated_at = NOW()
    WHERE id = v_req.id;

    RETURN jsonb_build_object('success', TRUE, 'action', 'cancel', 'status', 'cancelled');

  ELSE
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ACTION', 'message', 'Unsupported visitor action.');
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_personal_request_visitor_action_secure(UUID, TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_personal_request_visitor_action_secure(UUID, TEXT, TEXT, UUID, TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 12. RPC 8: admin_moderate_personal_request_secure (Studio Hide / Close)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_moderate_personal_request_secure(
  p_request_id UUID,
  p_admin_uid UUID,
  p_action TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.personal_requests%ROWTYPE;
  v_next_status VARCHAR(24);
BEGIN
  IF p_action NOT IN ('hide', 'close') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ACTION', 'message', 'Action must be hide or close.');
  END IF;

  SELECT * INTO v_req FROM public.personal_requests WHERE id = p_request_id FOR UPDATE;
  IF v_req.id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND', 'message', 'Personal request not found.');
  END IF;

  v_next_status := CASE WHEN p_action = 'hide' THEN 'hidden' ELSE 'cancelled' END;

  UPDATE public.personal_requests
  SET
    status = v_next_status,
    hidden_reason = COALESCE(NULLIF(BTRIM(COALESCE(p_reason, '')), ''), 'Moderated by Studio Admin'),
    hidden_by = p_admin_uid,
    updated_at = NOW()
  WHERE id = v_req.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    p_admin_uid, 'admin', 'personal_request_moderated', 'personal_requests', v_req.id, 'success',
    jsonb_build_object('moderation_action', p_action, 'new_status', v_next_status, 'public_reference_code', v_req.public_reference_code)
  );

  RETURN jsonb_build_object('success', TRUE, 'status', v_next_status, 'request_id', v_req.id);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_moderate_personal_request_secure(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_moderate_personal_request_secure(UUID, UUID, TEXT, TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 13. Additive Expiry Sweep inside public.run_operational_watchdog()
--     Preserves live 20260713000001 body verbatim + expires open/full personal
--     requests whose expires_at has elapsed.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.run_operational_watchdog()
RETURNS INT AS $$
DECLARE
    v_lock_acquired BOOLEAN;
    v_stalled_rec RECORD;
    v_stuck_rec RECORD;
    v_failed_notif RECORD;
    v_resolved_count INT := 0;
    v_expired_pr_count INT := 0;
    v_stalled_threshold INTERVAL;
    v_lease_timeout INTERVAL;
    v_retry_delay INTERVAL;
    v_max_retries INT;
    v_next_retry INT;
    v_backoff INTERVAL;
BEGIN
    SELECT pg_catalog.pg_try_advisory_xact_lock(135792468) INTO v_lock_acquired;
    IF NOT v_lock_acquired THEN
        RETURN 0;
    END IF;

    v_stalled_threshold := public.get_system_setting_interval('stalled_inquiry_threshold', INTERVAL '15 minutes');
    v_lease_timeout := public.get_system_setting_interval('processing_lease_timeout', INTERVAL '10 minutes');
    v_retry_delay := public.get_system_setting_interval('notification_retry_delay', INTERVAL '5 minutes');
    v_max_retries := public.get_system_setting_int('notification_max_retries', 3);

    -- 1. Automatically run the Expiry Processing first to clean up expired offers
    v_resolved_count := v_resolved_count + public.process_expired_offers();

    -- 2. Detect stalled inquiries
    FOR v_stalled_rec IN
        SELECT i.id, i.public_reference_code
        FROM public.inquiries i
        WHERE i.status = 'matching'::public.inquiry_status
          AND NOT EXISTS (
              SELECT 1 FROM public.inquiry_matches m
              WHERE m.inquiry_id = i.id
                AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
          )
          AND EXISTS (
              SELECT 1 FROM public.inquiry_candidates c
              WHERE c.inquiry_id = i.id
                AND c.candidate_status = 'queued'::public.candidate_status
          )
          AND i.created_at < pg_catalog.now() - v_stalled_threshold
    LOOP
        INSERT INTO public.audit_logs (
            actor_role, action, resource_type, resource_id, result, safe_metadata
        ) VALUES (
            'system_cron', 'watchdog_stalled_inquiry_detected', 'inquiries', v_stalled_rec.id, 'success',
            pg_catalog.jsonb_build_object(
                'public_reference_code', v_stalled_rec.public_reference_code,
                'message', 'Inquiry was found in matching status with no active offer but queued candidates remain. Attempting recovery.'
            )
        );
        PERFORM public.advance_inquiry_queue(v_stalled_rec.id);
        v_resolved_count := v_resolved_count + 1;
    END LOOP;

    -- 3. Detect failed queue advancement
    FOR v_stuck_rec IN
        SELECT i.id, i.public_reference_code
        FROM public.inquiries i
        WHERE i.status = 'matching'::public.inquiry_status
          AND NOT EXISTS (
              SELECT 1 FROM public.inquiry_matches m
              WHERE m.inquiry_id = i.id
                AND m.status IN ('offered'::public.match_status, 'viewed'::public.match_status)
          )
          AND NOT EXISTS (
              SELECT 1 FROM public.inquiry_candidates c
              WHERE c.inquiry_id = i.id
                AND c.candidate_status IN ('queued'::public.candidate_status, 'offered'::public.candidate_status)
          )
    LOOP
        UPDATE public.inquiries
        SET status = 'needs_assistance'::public.inquiry_status
        WHERE id = v_stuck_rec.id;

        INSERT INTO public.audit_logs (
            actor_role, action, resource_type, resource_id, result, safe_metadata
        ) VALUES (
            'system_cron', 'watchdog_failed_advancement_fallback', 'inquiries', v_stuck_rec.id, 'success',
            pg_catalog.jsonb_build_object(
                'public_reference_code', v_stuck_rec.public_reference_code,
                'message', 'Inquiry has matching status but zero queued/offered candidates and no active offer. Escalated.'
            )
        );
        v_resolved_count := v_resolved_count + 1;
    END LOOP;

    -- 4. Detect notification retry exhaustion or expired processing leases
    FOR v_failed_notif IN
        SELECT n.id, n.retry_count, n.max_retries, n.recipient_type, n.recipient_id, n.channel
        FROM public.notification_outbox n
        WHERE n.status = 'processing'
          AND n.updated_at < pg_catalog.now() - v_lease_timeout
    LOOP
        v_next_retry := v_failed_notif.retry_count + 1;
        IF v_next_retry >= v_failed_notif.max_retries THEN
            UPDATE public.notification_outbox
            SET status = 'permanently_failed',
                retry_count = v_next_retry,
                last_error_code = 'LEASE_EXPIRED_TERMINAL',
                last_error = 'Processing lease expired and retry limit reached.',
                updated_at = pg_catalog.now()
            WHERE id = v_failed_notif.id;

            INSERT INTO public.audit_logs (
                actor_role, action, resource_type, resource_id, result, safe_metadata
            ) VALUES (
                'system_cron', 'watchdog_notification_exhausted_alert', 'notification_outbox', v_failed_notif.id, 'success',
                pg_catalog.jsonb_build_object(
                    'recipient_type', v_failed_notif.recipient_type,
                    'recipient_id', v_failed_notif.recipient_id,
                    'channel', v_failed_notif.channel,
                    'message', 'Notification processing lease expired and retry limit reached.'
                )
            );
        ELSE
            v_backoff := v_next_retry * v_retry_delay;
            UPDATE public.notification_outbox
            SET status = 'failed',
                retry_count = v_next_retry,
                scheduled_at = pg_catalog.now() + v_backoff,
                last_error_code = 'LEASE_EXPIRED_RETRY',
                last_error = 'Processing lease expired. Scheduled for retry.',
                updated_at = pg_catalog.now()
            WHERE id = v_failed_notif.id;
        END IF;
        v_resolved_count := v_resolved_count + 1;
    END LOOP;

    FOR v_failed_notif IN
        SELECT n.id, n.recipient_type, n.recipient_id, n.channel
        FROM public.notification_outbox n
        WHERE n.status = 'failed'
          AND n.retry_count >= n.max_retries
          AND NOT EXISTS (
              SELECT 1 FROM public.audit_logs a
              WHERE a.action = 'watchdog_notification_exhausted_alert'
                AND a.resource_id = n.id
          )
    LOOP
        UPDATE public.notification_outbox
        SET status = 'permanently_failed',
            last_error_code = 'RETRY_LIMIT_EXHAUSTED',
            updated_at = pg_catalog.now()
        WHERE id = v_failed_notif.id;

        INSERT INTO public.audit_logs (
            actor_role, action, resource_type, resource_id, result, safe_metadata
        ) VALUES (
            'system_cron', 'watchdog_notification_exhausted_alert', 'notification_outbox', v_failed_notif.id, 'success',
            pg_catalog.jsonb_build_object(
                'recipient_type', v_failed_notif.recipient_type,
                'recipient_id', v_failed_notif.recipient_id,
                'channel', v_failed_notif.channel,
                'message', 'Notification retry limit exhausted.'
            )
        );
        v_resolved_count := v_resolved_count + 1;
    END LOOP;

    -- 5. Additive Personal Requests auto-expiry sweep (48h or before experience start)
    UPDATE public.personal_requests
    SET status = 'expired',
        updated_at = pg_catalog.now()
    WHERE status IN ('open', 'proposals_full')
      AND expires_at <= pg_catalog.now();
    GET DIAGNOSTICS v_expired_pr_count = ROW_COUNT;

    IF v_expired_pr_count > 0 THEN
        UPDATE public.personal_request_proposals prp
        SET status = 'expired',
            updated_at = pg_catalog.now()
        FROM public.personal_requests pr
        WHERE prp.personal_request_id = pr.id
          AND pr.status = 'expired'
          AND prp.status = 'submitted';

        v_resolved_count := v_resolved_count + v_expired_pr_count;
    END IF;

    RETURN v_resolved_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.run_operational_watchdog() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_operational_watchdog() TO service_role;
