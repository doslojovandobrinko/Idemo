-- =============================================================================
-- IDEMO — PACKAGE 2A.2b MINIMAL FORWARD SQL
-- Unified Country & Per-Country Role Capability Enforcement
--
-- Governance Version: 1.2 (Authoritative)
-- Preconditions:
--   - Package 2A.1a deployed (idemo_internal schema & can_read_inactive_editorial_pillars exist)
--   - Package 2A.2a deployed (Edge Function containment active)
--   - Existing 4 countries (RS, ME, HR, HU) and public.studio_country_access present
--
-- Design Invariants:
--   1. public.studio_country_access is the single authoritative country assignment source.
--   2. Zero dependency on missing public.studio_users or legacy app_metadata.country_scope.
--   3. Non-exposed idemo_internal schema houses all privileged SECURITY DEFINER helpers.
--   4. Global Super Admin (auth.users raw_app_meta_data role = super_admin, active & not banned)
--      retains global authority across all countries even with zero studio_country_access rows.
--   5. Per-country assigned_role never transfers across countries.
--   6. Publication requires global super_admin OR (active editorial_lead / release_manager +
--      studio_country_access.can_publish_public = TRUE + countries.allow_franchise_direct_publish = TRUE).
--   7. All 5 existing direct RPC callers preserve exact signatures, authenticated grants,
--      and JSON response contracts, while strictly requiring real authenticated operator identity
--      (preventing service_role identity substitution).
--   8. Both partner proposal RLS policies (studio_read_partner_proposals &
--      studio_read_proposal_rev_history) enforce per-country editorial_lead / curator access.
-- =============================================================================

BEGIN;

-- ============================================================================
-- PREFLIGHT CHECKS (Fail fast if prerequisite baseline objects are missing)
-- ============================================================================
DO $$
BEGIN
  IF to_regnamespace('idemo_internal') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Schema idemo_internal is missing. Deploy Package 2A.1a first.';
  END IF;

  IF to_regclass('public.studio_country_access') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Table public.studio_country_access is missing.';
  END IF;

  IF to_regclass('public.countries') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Table public.countries is missing.';
  END IF;

  IF to_regprocedure('idemo_internal.can_read_inactive_editorial_pillars()') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Function idemo_internal.can_read_inactive_editorial_pillars() is missing.';
  END IF;
END
$$;

-- ============================================================================
-- STEP 1 — NON-EXPOSED INTERNAL AUTHORITY HELPERS (SCHEMA: idemo_internal)
-- ============================================================================

-- 1A. Authoritative per-user Super Admin check against auth.users (respects ban/delete)
CREATE OR REPLACE FUNCTION idemo_internal.user_is_super_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    p_user_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM auth.users u
      WHERE u.id = p_user_id
        AND u.deleted_at IS NULL
        AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
        AND (
          (
            jsonb_typeof(u.raw_app_meta_data -> 'role') = 'string'
            AND LOWER(REGEXP_REPLACE(COALESCE(u.raw_app_meta_data ->> 'role', ''), '[\s_-]+', '', 'g')) = 'superadmin'
          )
          OR (
            jsonb_typeof(u.raw_app_meta_data -> 'role') = 'array'
            AND EXISTS (
              SELECT 1
              FROM jsonb_array_elements_text(u.raw_app_meta_data -> 'role') AS r(val)
              WHERE LOWER(REGEXP_REPLACE(COALESCE(r.val, ''), '[\s_-]+', '', 'g')) = 'superadmin'
            )
          )
        )
    ),
    FALSE
  );
$$;

ALTER FUNCTION idemo_internal.user_is_super_admin(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_is_super_admin(UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_is_super_admin(UUID) TO authenticated, service_role;

-- 1B. Authoritative per-country role check (single source of truth: public.studio_country_access)
CREATE OR REPLACE FUNCTION idemo_internal.user_has_country_role(
  p_user_id UUID,
  p_country_code TEXT,
  p_allowed_roles TEXT[]
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    p_user_id IS NOT NULL
    AND (
      idemo_internal.user_is_super_admin(p_user_id)
      OR (
        NULLIF(BTRIM(COALESCE(p_country_code, '')), '') IS NOT NULL
        AND p_allowed_roles IS NOT NULL
        AND cardinality(p_allowed_roles) > 0
        AND EXISTS (
          SELECT 1
          FROM auth.users u
          JOIN public.studio_country_access sca ON sca.auth_user_id = u.id
          WHERE u.id = p_user_id
            AND u.deleted_at IS NULL
            AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
            AND sca.is_active = TRUE
            AND UPPER(BTRIM(sca.country_code)) = UPPER(BTRIM(p_country_code))
            AND sca.assigned_role = ANY(p_allowed_roles)
        )
      )
    ),
    FALSE
  );
$$;

ALTER FUNCTION idemo_internal.user_has_country_role(UUID, TEXT, TEXT[]) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_has_country_role(UUID, TEXT, TEXT[]) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_has_country_role(UUID, TEXT, TEXT[]) TO authenticated, service_role;

-- 1C. Authoritative per-country publication predicate (distinct from drafting/management)
CREATE OR REPLACE FUNCTION idemo_internal.user_can_publish_country(
  p_user_id UUID,
  p_country_code TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    p_user_id IS NOT NULL
    AND (
      idemo_internal.user_is_super_admin(p_user_id)
      OR (
        NULLIF(BTRIM(COALESCE(p_country_code, '')), '') IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM auth.users u
          JOIN public.studio_country_access sca ON sca.auth_user_id = u.id
          JOIN public.countries c ON c.code = sca.country_code
          WHERE u.id = p_user_id
            AND u.deleted_at IS NULL
            AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
            AND sca.is_active = TRUE
            AND UPPER(BTRIM(sca.country_code)) = UPPER(BTRIM(p_country_code))
            AND sca.assigned_role IN ('editorial_lead', 'release_manager')
            AND sca.can_publish_public = TRUE
            AND c.allow_franchise_direct_publish = TRUE
        )
      )
    ),
    FALSE
  );
$$;

ALTER FUNCTION idemo_internal.user_can_publish_country(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.user_can_publish_country(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.user_can_publish_country(UUID, TEXT) TO authenticated, service_role;

-- 1D. Internal RLS helper for partner_proposals (fails closed on missing or conflicting partner/proposal country)
CREATE OR REPLACE FUNCTION idemo_internal.can_read_partner_proposal(
  p_partner_id UUID,
  p_fallback_country_code TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.user_has_country_role(
    auth.uid(),
    (
      SELECT CASE
        WHEN NULLIF(UPPER(BTRIM(COALESCE(p.country_code, ''))), '') IS NOT NULL
         AND NULLIF(UPPER(BTRIM(COALESCE(p_fallback_country_code, ''))), '') IS NOT NULL
         AND UPPER(BTRIM(p.country_code)) = UPPER(BTRIM(p_fallback_country_code))
        THEN UPPER(BTRIM(p.country_code))
        ELSE NULL
      END
      FROM public.partners p
      WHERE p.id = p_partner_id
    ),
    ARRAY['editorial_lead', 'curator']
  );
$$;

ALTER FUNCTION idemo_internal.can_read_partner_proposal(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.can_read_partner_proposal(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.can_read_partner_proposal(UUID, TEXT) TO authenticated, service_role;

-- 1E. Single authoritative operator authority resolver (consumed by Edge Functions via service_role bridge)
CREATE OR REPLACE FUNCTION idemo_internal.resolve_studio_operator_authority(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_active_account BOOLEAN := FALSE;
  v_is_super BOOLEAN := FALSE;
  v_grants JSONB := '[]'::jsonb;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'authenticated', FALSE,
      'user_id', NULL,
      'is_active_account', FALSE,
      'is_super_admin', FALSE,
      'grants', '[]'::jsonb
    );
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = p_user_id
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
  ) INTO v_active_account;

  IF NOT v_active_account THEN
    RETURN jsonb_build_object(
      'authenticated', FALSE,
      'user_id', p_user_id,
      'is_active_account', FALSE,
      'is_super_admin', FALSE,
      'grants', '[]'::jsonb
    );
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(p_user_id);

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'country_code', UPPER(BTRIM(sca.country_code)),
        'assigned_role', sca.assigned_role,
        'can_publish_public', sca.can_publish_public,
        'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
        'effective_can_publish', (
          sca.assigned_role IN ('editorial_lead', 'release_manager')
          AND sca.can_publish_public = TRUE
          AND c.allow_franchise_direct_publish = TRUE
        )
      )
      ORDER BY UPPER(BTRIM(sca.country_code)) ASC
    ),
    '[]'::jsonb
  ) INTO v_grants
  FROM public.studio_country_access sca
  JOIN public.countries c ON c.code = sca.country_code
  WHERE sca.auth_user_id = p_user_id
    AND sca.is_active = TRUE;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'user_id', p_user_id,
    'is_active_account', TRUE,
    'is_super_admin', v_is_super,
    'grants', v_grants
  );
END;
$$;

ALTER FUNCTION idemo_internal.resolve_studio_operator_authority(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.resolve_studio_operator_authority(UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.resolve_studio_operator_authority(UUID) TO service_role;

-- 1F. Thin service_role-only bridge so Edge Functions can invoke resolver without exposing idemo_internal in PostgREST
CREATE OR REPLACE FUNCTION public.idemo_resolve_studio_operator_authority_service(p_user_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.resolve_studio_operator_authority(p_user_id);
$$;

ALTER FUNCTION public.idemo_resolve_studio_operator_authority_service(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_resolve_studio_operator_authority_service(UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_resolve_studio_operator_authority_service(UUID) TO service_role;

-- 1G. Update Package 2A.1a helper in-place to use per-country studio_country_access + active account check
CREATE OR REPLACE FUNCTION idemo_internal.can_read_inactive_editorial_pillars()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    auth.uid() IS NOT NULL
    AND (
      idemo_internal.user_is_super_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM auth.users u
        JOIN public.studio_country_access sca ON sca.auth_user_id = u.id
        WHERE u.id = auth.uid()
          AND u.deleted_at IS NULL
          AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
          AND sca.is_active = TRUE
          AND sca.assigned_role IN ('editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager')
      )
    ),
    FALSE
  );
$$;

ALTER FUNCTION idemo_internal.can_read_inactive_editorial_pillars() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION idemo_internal.can_read_inactive_editorial_pillars() TO authenticated, service_role;

-- ============================================================================
-- STEP 2 — ALIGN EXISTING public.idemo_* HELPERS TO SINGLE COUNTRY AUTHORITY
-- Preserves exact signatures and Package 2A.1a privilege boundaries (no PUBLIC/anon).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.idemo_is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.user_is_super_admin(auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.user_has_country_role(
    auth.uid(),
    p_country_code,
    ARRAY['editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager']
  );
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_publish_country(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.user_can_publish_country(auth.uid(), p_country_code);
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_preview_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.user_has_country_role(
    auth.uid(),
    p_country_code,
    ARRAY['editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager']
  );
$$;

CREATE OR REPLACE FUNCTION public.idemo_user_can_manage_country_editorial(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.user_can_publish_country(auth.uid(), p_country_code);
$$;

CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_super BOOLEAN;
  v_countries JSONB;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = v_uid
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
  ) THEN
    RETURN jsonb_build_object(
      'authenticated', FALSE,
      'is_super_admin', FALSE,
      'allowed_countries', '[]'::jsonb
    );
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(v_uid);

  IF v_is_super THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code,
          'slug', c.slug,
          'name_en', c.name_en,
          'public_launch_status', c.public_launch_status,
          'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'can_publish_public', TRUE,
          'assigned_role', 'super_admin'
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END
      ),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.countries c;
  ELSE
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code,
          'slug', c.slug,
          'name_en', c.name_en,
          'public_launch_status', c.public_launch_status,
          'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'can_publish_public', (
            sca.assigned_role IN ('editorial_lead', 'release_manager')
            AND sca.can_publish_public = TRUE
            AND c.allow_franchise_direct_publish = TRUE
          ),
          'assigned_role', sca.assigned_role
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END
      ),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.studio_country_access sca
    JOIN public.countries c ON c.code = sca.country_code
    WHERE sca.auth_user_id = v_uid
      AND sca.is_active = TRUE;
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_super_admin', v_is_super,
    'allowed_countries', v_countries
  );
END;
$$;

-- Re-affirm Package 2A.1a zero-PUBLIC / zero-anon EXECUTE boundaries
REVOKE ALL ON FUNCTION public.idemo_is_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_is_super_admin() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.idemo_user_has_country_access(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_user_has_country_access(TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.idemo_user_can_publish_country(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_publish_country(TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.idemo_user_can_manage_country_editorial(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_manage_country_editorial(TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.idemo_get_my_studio_country_scope() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO authenticated, service_role;

-- ============================================================================
-- STEP 3 — HARDEN BOTH PARTNER PROPOSAL RLS POLICIES (COUNTRY-SCOPED F6)
-- ============================================================================

DROP POLICY IF EXISTS studio_read_partner_proposals ON public.partner_proposals;
CREATE POLICY studio_read_partner_proposals
  ON public.partner_proposals FOR SELECT TO authenticated
  USING (
    idemo_internal.can_read_partner_proposal(partner_id, country_code)
  );

DROP POLICY IF EXISTS studio_read_proposal_rev_history ON public.proposal_revision_history;
CREATE POLICY studio_read_proposal_rev_history
  ON public.proposal_revision_history FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.partner_proposals pp
      WHERE pp.id = proposal_revision_history.proposal_id
        AND idemo_internal.can_read_partner_proposal(pp.partner_id, pp.country_code)
    )
  );

-- ============================================================================
-- STEP 4 — HARDEN ALL 5 EXISTING DIRECT-CALLED RPCS (EXACT SIGNATURES & CONTRACTS)
-- Strict authenticated operator identity (auth.uid() required; no service_role substitution).
-- ============================================================================

-- 4.1 public.admin_update_partner_lifecycle_secure (Super Admin OR country-scoped partner_manager)
CREATE OR REPLACE FUNCTION public.admin_update_partner_lifecycle_secure(
  p_partner_id UUID,
  p_action TEXT,
  p_note TEXT DEFAULT NULL,
  p_profile_overrides JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_actor_role TEXT;
  v_action TEXT;
  v_partner RECORD;
  v_passport_review TEXT;
  v_is_verified BOOLEAN;
  v_is_active BOOLEAN;
  v_today TEXT;
  v_clean_name TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authenticated Studio operator session is required.');
  END IF;

  IF p_partner_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_PARTNER_ID', 'message', 'partner_id is required.');
  END IF;

  v_action := LOWER(BTRIM(COALESCE(p_action, '')));
  IF v_action NOT IN ('verify', 'activate', 'enable_routing', 'disable_routing', 'suspend', 'retire', 'reactivate', 'save_profile') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ACTION', 'message', 'Unsupported partner lifecycle action.');
  END IF;

  SELECT * INTO v_partner
  FROM public.partners
  WHERE id = p_partner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PARTNER_NOT_FOUND', 'message', 'Partner record not found in Supabase.');
  END IF;

  IF NOT idemo_internal.user_has_country_role(v_caller_id, v_partner.country_code, ARRAY['partner_manager']) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Super Admin or country-scoped Partner Manager authorization is required for partner lifecycle updates.');
  END IF;

  v_actor_role := CASE
    WHEN idemo_internal.user_is_super_admin(v_caller_id) THEN 'super_admin'
    ELSE 'partner_manager'
  END;

  SELECT LOWER(review_status::text) INTO v_passport_review
  FROM public.partner_profile_content
  WHERE partner_id = p_partner_id;

  v_is_verified := (
    LOWER(COALESCE(v_partner.studio_verification_status, '')) IN ('verified', 'approved', 'public contact verified')
    OR COALESCE(v_partner.studio_lifecycle_stage, '') IN ('Approved', 'Active', 'Suspended', 'Archived')
    OR v_passport_review = 'approved'
  );
  v_is_active := (COALESCE(v_partner.studio_lifecycle_stage, '') = 'Active' OR v_partner.status = 'active'::public.partner_status);
  v_today := to_char(timezone('utc'::text, NOW()), 'YYYY-MM-DD');

  IF v_action = 'verify' THEN
    UPDATE public.partners
    SET studio_verification_status = 'verified',
        studio_lifecycle_stage = CASE WHEN studio_lifecycle_stage = 'Active' THEN 'Active' ELSE 'Approved' END,
        studio_verification_details = COALESCE(NULLIF(BTRIM(p_note), ''), 'Explicitly verified by Admin on ' || timezone('utc'::text, NOW())::text),
        studio_last_verified = v_today
    WHERE id = p_partner_id;

  ELSIF v_action = 'activate' THEN
    IF NOT v_is_verified THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_VERIFIED', 'message', 'Partner cannot be activated before explicit Admin verification.');
    END IF;
    UPDATE public.partners
    SET studio_verification_status = 'verified',
        studio_lifecycle_stage = 'Active',
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

  ELSIF v_action = 'enable_routing' THEN
    IF NOT v_is_verified OR NOT v_is_active THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_ACTIVE', 'message', 'Partner must be verified and active before enabling concierge routing.');
    END IF;
    UPDATE public.partners
    SET concierge_routing_eligible = TRUE,
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

  ELSIF v_action = 'disable_routing' THEN
    UPDATE public.partners
    SET concierge_routing_eligible = FALSE
    WHERE id = p_partner_id;

  ELSIF v_action = 'suspend' THEN
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Suspended',
        status = 'suspended'::public.partner_status,
        concierge_routing_eligible = FALSE,
        is_open_for_inquiries = FALSE,
        studio_verification_details = COALESCE(NULLIF(BTRIM(p_note), ''), studio_verification_details)
    WHERE id = p_partner_id;

  ELSIF v_action = 'retire' THEN
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Archived',
        status = 'closed'::public.partner_status,
        concierge_routing_eligible = FALSE,
        is_open_for_inquiries = FALSE,
        studio_verification_details = COALESCE(NULLIF(BTRIM(p_note), ''), studio_verification_details)
    WHERE id = p_partner_id;

  ELSIF v_action = 'reactivate' THEN
    IF NOT v_is_verified THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'CANDIDATE_NOT_REACTIVATABLE', 'message', 'Cannot reactivate an unverified candidate partner.');
    END IF;
    UPDATE public.partners
    SET studio_lifecycle_stage = 'Active',
        status = 'active'::public.partner_status,
        is_open_for_inquiries = TRUE,
        paused_until = NULL
    WHERE id = p_partner_id;
    PERFORM public.provision_partner_routing_taxonomy_internal(p_partner_id);

  ELSIF v_action = 'save_profile' THEN
    v_clean_name := NULLIF(BTRIM(COALESCE(p_profile_overrides->>'nameEn', '')), '');
    UPDATE public.partners
    SET name = COALESCE(v_clean_name, name),
        studio_profile_overrides = COALESCE(studio_profile_overrides, '{}'::jsonb) || COALESCE(p_profile_overrides, '{}'::jsonb)
    WHERE id = p_partner_id;
  END IF;

  SELECT * INTO v_partner FROM public.partners WHERE id = p_partner_id;

  BEGIN
    INSERT INTO public.audit_logs (
      actor_auth_user_id,
      actor_partner_id,
      actor_role,
      action,
      resource_type,
      resource_id,
      result,
      safe_metadata
    ) VALUES (
      v_caller_id,
      p_partner_id,
      v_actor_role,
      'PARTNER_LIFECYCLE_' || UPPER(v_action),
      'partners',
      p_partner_id,
      'success',
      jsonb_build_object(
        'country_code', v_partner.country_code,
        'studio_lifecycle_stage', v_partner.studio_lifecycle_stage,
        'studio_verification_status', v_partner.studio_verification_status,
        'concierge_routing_eligible', v_partner.concierge_routing_eligible,
        'status', v_partner.status
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object(
    'success', TRUE,
    'partner_id', v_partner.id,
    'studio_lifecycle_stage', v_partner.studio_lifecycle_stage,
    'studio_verification_status', v_partner.studio_verification_status,
    'concierge_routing_eligible', v_partner.concierge_routing_eligible,
    'partner_status', v_partner.status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_partner_lifecycle_secure(UUID, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_partner_lifecycle_secure(UUID, TEXT, TEXT, JSONB) TO authenticated, service_role;

-- 4.2 public.fetch_partner_profile_review_queue_secure (F3: Super Admin OR country-scoped partner_manager read-only)
CREATE OR REPLACE FUNCTION public.fetch_partner_profile_review_queue_secure(
  p_status TEXT DEFAULT 'pending_review'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_is_super BOOLEAN;
  v_has_pm_scope BOOLEAN;
  v_results JSONB;
  v_status TEXT;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(v_caller_id);
  IF NOT v_is_super THEN
    SELECT EXISTS (
      SELECT 1
      FROM auth.users u
      JOIN public.studio_country_access sca ON sca.auth_user_id = u.id
      WHERE u.id = v_caller_id
        AND u.deleted_at IS NULL
        AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
        AND sca.is_active = TRUE
        AND sca.assigned_role = 'partner_manager'
    ) INTO v_has_pm_scope;

    IF NOT v_has_pm_scope THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Partner profile review queue access is restricted to Super Admin and country-scoped Partner Manager.');
    END IF;
  END IF;

  v_status := LOWER(BTRIM(COALESCE(p_status, 'pending_review')));

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'partner_id', ppc.partner_id,
        'partner_code', COALESCE(p.public_code, 'PARTNER'),
        'partner_name', COALESCE(p.name, 'Partner'),
        'country_code', p.country_code,
        'partner_status', COALESCE(p.status::text, 'active'),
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
          WHEN ppc.intro_draft IS NULL OR BTRIM(ppc.intro_draft) = '' THEN 0
          ELSE array_length(regexp_split_to_array(BTRIM(ppc.intro_draft), '\s+'), 1)
        END,
        'photo_consent_given', COALESCE(ppc.photo_consent_given, FALSE),
        'photo_consent_withdrawn', (ppc.photo_consent_withdrawn_at IS NOT NULL),
        'photo_available', (ppc.draft_photo_path IS NOT NULL AND BTRIM(ppc.draft_photo_path) != ''),
        'photo_url', ppc.draft_photo_path,
        'draft_contact_phone', ppc.draft_contact_phone,
        'draft_contact_email', ppc.draft_contact_email,
        'published_contact_phone', ppc.published_contact_phone,
        'published_contact_email', ppc.published_contact_email,
        'canonical_region', ppc.canonical_region,
        'service_coverage_scope', ppc.service_coverage_scope,
        'service_coverage_regions', ppc.service_coverage_regions,
        'applied_recs', ppc.applied_recs,
        'applied_rec_ranks', COALESCE(ppc.applied_rec_ranks, '{}'::jsonb),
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
        CASE ppc.review_status::TEXT
          WHEN 'pending_review' THEN 1
          WHEN 'changes_requested' THEN 2
          WHEN 'approved' THEN 3
          WHEN 'rejected' THEN 4
          ELSE 5
        END,
        ppc.submitted_at DESC NULLS LAST,
        ppc.updated_at DESC
    ),
    '[]'::jsonb
  ) INTO v_results
  FROM public.partner_profile_content ppc
  JOIN public.partners p ON p.id = ppc.partner_id
  WHERE (
      (v_status = 'all' AND ppc.review_status::TEXT IN ('pending_review', 'changes_requested', 'approved', 'rejected'))
      OR (v_status != 'all' AND ppc.review_status::TEXT = v_status)
    )
    AND (
      v_is_super
      OR idemo_internal.user_has_country_role(v_caller_id, p.country_code, ARRAY['partner_manager'])
    );

  RETURN jsonb_build_object(
    'success', TRUE,
    'status_filter', v_status,
    'count', jsonb_array_length(COALESCE(v_results, '[]'::jsonb)),
    'profiles', COALESCE(v_results, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fetch_partner_profile_review_queue_secure(TEXT) TO authenticated, service_role;

-- 4.3 public.fetch_admin_inquiry_dispatch_log_secure (F2: Super Admin OR country-scoped partner_manager)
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
  v_caller_id UUID := auth.uid();
  v_is_super BOOLEAN;
  v_has_pm_scope BOOLEAN;
  v_partner_country TEXT;
  v_status TEXT;
  v_limit INT;
  v_items JSONB;
  v_waiting_count INT := 0;
  v_responded_confirmed_count INT := 0;
  v_fallback_count INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(v_caller_id);
  IF NOT v_is_super THEN
    SELECT EXISTS (
      SELECT 1
      FROM auth.users u
      JOIN public.studio_country_access sca ON sca.auth_user_id = u.id
      WHERE u.id = v_caller_id
        AND u.deleted_at IS NULL
        AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
        AND sca.is_active = TRUE
        AND sca.assigned_role = 'partner_manager'
    ) INTO v_has_pm_scope;

    IF NOT v_has_pm_scope THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Inquiry dispatch monitoring is restricted to Super Admin and country-scoped Partner Manager.');
    END IF;

    IF p_partner_id IS NOT NULL THEN
      SELECT p.country_code INTO v_partner_country
      FROM public.partners p
      WHERE p.id = p_partner_id;

      IF NOT idemo_internal.user_has_country_role(v_caller_id, v_partner_country, ARRAY['partner_manager']) THEN
        RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_SCOPE_FORBIDDEN', 'message', 'Requested partner belongs to a country outside your assigned Partner Manager scope.');
      END IF;
    END IF;
  END IF;

  v_status := LOWER(BTRIM(COALESCE(p_status, 'all')));
  IF v_status NOT IN ('all', 'active', 'offered', 'confirmed', 'needs_assistance', 'closed') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_STATUS_FILTER', 'message', 'Unsupported dispatch status filter.');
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
  LEFT JOIN public.partners p ON p.id = m.partner_id
  LEFT JOIN public.recommendations r ON r.id = i.recommendation_id
  LEFT JOIN public.service_areas sa ON sa.id = i.service_area_id
  WHERE (p_partner_id IS NULL OR m.partner_id = p_partner_id)
    AND (
      v_is_super
      OR idemo_internal.user_has_country_role(
        v_caller_id,
        CASE
          WHEN NULLIF(UPPER(BTRIM(COALESCE(i.country_code, ''))), '') IS NULL THEN NULL
          WHEN m.partner_id IS NOT NULL
           AND (
             NULLIF(UPPER(BTRIM(COALESCE(p.country_code, ''))), '') IS NULL
             OR UPPER(BTRIM(p.country_code)) <> UPPER(BTRIM(i.country_code))
           ) THEN NULL
          ELSE UPPER(BTRIM(i.country_code))
        END,
        ARRAY['partner_manager']
      )
    );

  SELECT COALESCE(jsonb_agg(sub.row_obj), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT
      jsonb_build_object(
        'inquiry_id', i.id,
        'public_reference_code', i.public_reference_code,
        'country_code', NULLIF(UPPER(BTRIM(COALESCE(i.country_code, ''))), ''),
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
        v_is_super
        OR idemo_internal.user_has_country_role(
          v_caller_id,
          CASE
            WHEN NULLIF(UPPER(BTRIM(COALESCE(i.country_code, ''))), '') IS NULL THEN NULL
            WHEN m.partner_id IS NOT NULL
             AND (
               NULLIF(UPPER(BTRIM(COALESCE(p.country_code, ''))), '') IS NULL
               OR UPPER(BTRIM(p.country_code)) <> UPPER(BTRIM(i.country_code))
             ) THEN NULL
            ELSE UPPER(BTRIM(i.country_code))
          END,
          ARRAY['partner_manager']
        )
      )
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

-- 4.4 public.fetch_authoritative_partner_proposals_secure (F6 read: Super Admin OR country-scoped editorial_lead / curator)
CREATE OR REPLACE FUNCTION public.fetch_authoritative_partner_proposals_secure(
  p_review_state TEXT DEFAULT 'all',
  p_limit INTEGER DEFAULT 100
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_is_super BOOLEAN;
  v_has_editorial_scope BOOLEAN;
  v_state TEXT;
  v_safe_limit INTEGER;
  v_rows JSONB;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(v_caller_id);
  IF NOT v_is_super THEN
    SELECT EXISTS (
      SELECT 1
      FROM auth.users u
      JOIN public.studio_country_access sca ON sca.auth_user_id = u.id
      WHERE u.id = v_caller_id
        AND u.deleted_at IS NULL
        AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
        AND sca.is_active = TRUE
        AND sca.assigned_role IN ('editorial_lead', 'curator')
    ) INTO v_has_editorial_scope;

    IF NOT v_has_editorial_scope THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Studio editorial authorization required.');
    END IF;
  END IF;

  v_state := LOWER(pg_catalog.btrim(COALESCE(p_review_state, 'all')));
  v_safe_limit := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 250);

  SELECT COALESCE(
    jsonb_agg(item ORDER BY sort_priority ASC, created_at DESC),
    '[]'::jsonb
  )
  INTO v_rows
  FROM (
    SELECT
      CASE pp.review_state
        WHEN 'pending_review' THEN 1
        WHEN 'under_review' THEN 2
        WHEN 'reconsideration_requested' THEN 3
        WHEN 'curator_approved' THEN 4
        ELSE 5
      END AS sort_priority,
      pp.created_at,
      jsonb_build_object(
        'id', pp.id,
        'proposal_type', pp.proposal_type,
        'partner_id', pp.partner_id,
        'partner_code', COALESCE(p.public_code, 'PARTNER'),
        'partner_name', COALESCE(p.name, 'IDEMO Partner'),
        'country_code', CASE
          WHEN NULLIF(UPPER(BTRIM(COALESCE(p.country_code, ''))), '') IS NOT NULL
           AND NULLIF(UPPER(BTRIM(COALESCE(pp.country_code, ''))), '') IS NOT NULL
           AND UPPER(BTRIM(p.country_code)) = UPPER(BTRIM(pp.country_code))
          THEN UPPER(BTRIM(p.country_code))
          ELSE NULL
        END,
        'recommendation_id', pp.recommendation_id,
        'linked_recommendation_id', pp.linked_recommendation_id,
        'proposed_rec_payload', pp.proposed_rec_payload,
        'rationale', pp.rationale,
        'origin', pp.origin,
        'review_state', pp.review_state,
        'curator_decision', pp.curator_decision,
        'revision', pp.revision,
        'curator_locked', pp.curator_locked,
        'linked_work_item_id', pp.linked_work_item_id,
        'created_at', pp.created_at,
        'updated_at', pp.updated_at
      ) AS item
    FROM public.partner_proposals pp
    LEFT JOIN public.partners p ON p.id = pp.partner_id
    WHERE (v_state = 'all' OR pp.review_state = v_state)
      AND (
        v_is_super
        OR idemo_internal.user_has_country_role(
          v_caller_id,
          CASE
            WHEN NULLIF(UPPER(BTRIM(COALESCE(p.country_code, ''))), '') IS NOT NULL
             AND NULLIF(UPPER(BTRIM(COALESCE(pp.country_code, ''))), '') IS NOT NULL
             AND UPPER(BTRIM(p.country_code)) = UPPER(BTRIM(pp.country_code))
            THEN UPPER(BTRIM(p.country_code))
            ELSE NULL
          END,
          ARRAY['editorial_lead', 'curator']
        )
      )
    ORDER BY sort_priority ASC, pp.created_at DESC
    LIMIT v_safe_limit
  ) sub;

  RETURN jsonb_build_object(
    'success', TRUE,
    'filter', v_state,
    'count', jsonb_array_length(COALESCE(v_rows, '[]'::jsonb)),
    'proposals', COALESCE(v_rows, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fetch_authoritative_partner_proposals_secure(TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fetch_authoritative_partner_proposals_secure(TEXT, INTEGER) TO authenticated, service_role;

-- 4.5 public.curator_decide_proposal_secure (F6 decision: Super Admin OR country-scoped editorial_lead ONLY; curator prepares/reviews, never decides)
CREATE OR REPLACE FUNCTION public.curator_decide_proposal_secure(
  p_proposal_id UUID,
  p_decision VARCHAR(50),
  p_note TEXT DEFAULT NULL,
  p_expected_revision INTEGER DEFAULT 1,
  p_approved_image_url TEXT DEFAULT NULL,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_effective_actor TEXT;
  v_decision TEXT;
  v_proposal public.partner_proposals%ROWTYPE;
  v_proposal_country TEXT;
  v_partner_profile_review TEXT;
  v_new_revision INTEGER;
  v_should_lock BOOLEAN;
  v_rec_id VARCHAR(100);
  v_draft_payload JSONB;
  v_work_item_res JSONB;
  v_work_item_id UUID := NULL;
  v_linked_rec_uuid UUID := NULL;
  v_prop_source_id TEXT := NULL;
  v_existing_owner_id UUID := NULL;
  v_partner_contact_email TEXT := NULL;
  v_partner_contact_phone TEXT := NULL;
BEGIN
  -- Strictly require authenticated operator identity; never allow service_role substitution or spoofed p_actor_id.
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'message', 'Authenticated Editorial Lead or Super Admin session is required.');
  END IF;

  v_effective_actor := v_caller_id::text;

  v_decision := LOWER(pg_catalog.btrim(COALESCE(p_decision, '')));
  IF v_decision NOT IN ('curator_approved', 'curator_rejected', 'reconsideration_requested') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_DECISION', 'message', 'Decision must be curator_approved, curator_rejected, or reconsideration_requested.');
  END IF;

  SELECT * INTO v_proposal
  FROM public.partner_proposals
  WHERE id = p_proposal_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NOT_FOUND', 'message', 'Proposal not found.');
  END IF;

  SELECT CASE
    WHEN NULLIF(UPPER(BTRIM(COALESCE(p.country_code, ''))), '') IS NOT NULL
     AND NULLIF(UPPER(BTRIM(COALESCE(v_proposal.country_code, ''))), '') IS NOT NULL
     AND UPPER(BTRIM(p.country_code)) = UPPER(BTRIM(v_proposal.country_code))
    THEN UPPER(BTRIM(p.country_code))
    ELSE NULL
  END
  INTO v_proposal_country
  FROM public.partners p
  WHERE p.id = v_proposal.partner_id;

  IF v_proposal_country IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'COUNTRY_ASSIGNMENT_INVALID',
      'message', 'Partner and proposal country assignments must both be present and matching before deciding this proposal.'
    );
  END IF;

  IF NOT idemo_internal.user_has_country_role(v_caller_id, v_proposal_country, ARRAY['editorial_lead']) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'message', 'Editorial Lead (assigned country) or Super Admin authorization is required for proposal decisions.');
  END IF;

  IF v_proposal.revision <> p_expected_revision THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CONCURRENCY_CONFLICT',
      'message', format('Proposal was updated by another reviewer. Expected revision %s, current revision is %s.', p_expected_revision, v_proposal.revision)
    );
  END IF;

  IF v_proposal.proposal_type = 'ASSIGNMENT' AND v_decision = 'curator_approved' THEN
    SELECT r.exclusive_partner_id INTO v_existing_owner_id
    FROM public.recommendations r
    WHERE r.id::text = BTRIM(COALESCE(v_proposal.recommendation_id, ''))
       OR r.source_id = BTRIM(COALESCE(v_proposal.recommendation_id, ''))
    LIMIT 1;

    IF v_existing_owner_id IS NOT NULL AND v_existing_owner_id <> v_proposal.partner_id THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'PROPRIETARY_EXCLUSIVITY_VIOLATION',
        'message', 'This recommendation/package is proprietary and strictly locked to its proposing partner.'
      );
    END IF;

    SELECT review_status::text INTO v_partner_profile_review
    FROM public.partner_profile_content
    WHERE partner_id = v_proposal.partner_id;

    IF v_partner_profile_review IS NULL OR LOWER(v_partner_profile_review) <> 'approved' THEN
      RETURN jsonb_build_object(
        'success', FALSE,
        'error', 'PREREQUISITE_PROFILE_NOT_APPROVED',
        'message', 'Partner passport must be explicitly approved before approving recommendation assignment.'
      );
    END IF;
  END IF;

  v_new_revision := v_proposal.revision + 1;
  v_should_lock := v_decision IN ('curator_approved', 'curator_rejected');

  IF v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE')
     AND v_decision = 'curator_approved' THEN
    DECLARE
      v_destination_id UUID := NULL;
      v_author_uuid UUID := v_caller_id;
      v_title TEXT := LEFT(COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'title'), ''), 'Partner Recommendation Candidate'), 255);
      v_category TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'category'), ''), CASE WHEN v_proposal.proposal_type = 'PACKAGE' THEN 'Travel' ELSE 'Nature' END);
      v_location TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'location'), ''), v_proposal_country);
      v_desc TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'description'), ''), v_proposal.rationale, '');
      v_duration TEXT := COALESCE(NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'durationBucket'), ''), 'Half-Day');
      v_img TEXT := COALESCE(NULLIF(pg_catalog.btrim(p_approved_image_url), ''), NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'collageImageUrl'), ''), NULLIF(pg_catalog.btrim(v_proposal.proposed_rec_payload ->> 'imageUrl'), ''));
    BEGIN
      IF (v_proposal.proposed_rec_payload ->> 'destination_id') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        SELECT id INTO v_destination_id
        FROM public.service_areas
        WHERE id = (v_proposal.proposed_rec_payload ->> 'destination_id')::uuid
          AND country_code = v_proposal_country
        LIMIT 1;
      END IF;
      IF v_destination_id IS NULL THEN
        SELECT id INTO v_destination_id
        FROM public.service_areas
        WHERE country_code = v_proposal_country
        ORDER BY id ASC
        LIMIT 1;
      END IF;

      v_prop_source_id := CASE WHEN v_proposal.proposal_type = 'PACKAGE' THEN 'PKG-PROP-' ELSE 'REC-PROP-' END
        || UPPER(SUBSTR(REPLACE(v_proposal.id::text, '-', ''), 1, 8));

      INSERT INTO public.recommendations (
        source_id,
        country_code,
        title_en,
        title_sr,
        service_area_id,
        category,
        short_description_en,
        short_description_sr,
        long_description_en,
        long_description_sr,
        image_url,
        duration,
        location_en,
        location_sr,
        is_published,
        exclusive_partner_id,
        source_proposal_id,
        is_partner_proprietary
      ) VALUES (
        v_prop_source_id,
        v_proposal_country,
        v_title,
        v_title,
        v_destination_id,
        v_category,
        LEFT(v_desc, 500),
        LEFT(v_desc, 500),
        v_desc,
        v_desc,
        v_img,
        v_duration,
        v_location,
        v_location,
        FALSE,
        v_proposal.partner_id,
        v_proposal.id,
        TRUE
      )
      ON CONFLICT (source_id) DO UPDATE SET
        title_en = EXCLUDED.title_en,
        title_sr = EXCLUDED.title_sr,
        category = EXCLUDED.category,
        short_description_en = EXCLUDED.short_description_en,
        short_description_sr = EXCLUDED.short_description_sr,
        long_description_en = EXCLUDED.long_description_en,
        long_description_sr = EXCLUDED.long_description_sr,
        image_url = COALESCE(EXCLUDED.image_url, public.recommendations.image_url),
        duration = EXCLUDED.duration,
        location_en = EXCLUDED.location_en,
        location_sr = EXCLUDED.location_sr,
        exclusive_partner_id = public.recommendations.exclusive_partner_id,
        is_partner_proprietary = TRUE
      RETURNING id INTO v_linked_rec_uuid;

      SELECT
        COALESCE(ppc.published_contact_email, ppc.draft_contact_email, p.contact_email),
        COALESCE(ppc.published_contact_phone, ppc.draft_contact_phone, p.contact_phone)
      INTO v_partner_contact_email, v_partner_contact_phone
      FROM public.partners p
      LEFT JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
      WHERE p.id = v_proposal.partner_id;

      DELETE FROM public.recommendation_partner_eligibility
      WHERE recommendation_id IN (v_prop_source_id, v_linked_rec_uuid::text)
        AND partner_id <> v_proposal.partner_id::text;

      INSERT INTO public.recommendation_partner_eligibility (
        recommendation_id,
        partner_id,
        qualification_state,
        participation_state,
        passport_state,
        routing_state,
        priority_rank,
        contact_email,
        contact_phone,
        curator_locked,
        curator_override_state,
        notes,
        updated_at
      ) VALUES (
        v_prop_source_id,
        v_proposal.partner_id::text,
        'idemo_selected'::public.qualification_state,
        'confirmed'::public.participation_state,
        'verified'::public.passport_verification_state,
        'active'::public.routing_pool_state,
        1,
        v_partner_contact_email,
        v_partner_contact_phone,
        TRUE,
        'proprietary_owner',
        'Automatically linked and exclusively locked to proposing partner.',
        timezone('utc'::text, now())
      )
      ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
        qualification_state = 'idemo_selected'::public.qualification_state,
        participation_state = 'confirmed'::public.participation_state,
        routing_state = 'active'::public.routing_pool_state,
        priority_rank = 1,
        contact_email = COALESCE(EXCLUDED.contact_email, public.recommendation_partner_eligibility.contact_email),
        contact_phone = COALESCE(EXCLUDED.contact_phone, public.recommendation_partner_eligibility.contact_phone),
        curator_locked = TRUE,
        curator_override_state = 'proprietary_owner',
        updated_at = timezone('utc'::text, now());

      BEGIN
        PERFORM public.provision_partner_routing_taxonomy_internal(v_proposal.partner_id);
      EXCEPTION WHEN OTHERS THEN
        NULL;
      END;

      IF v_proposal.linked_work_item_id IS NULL THEN
        v_draft_payload := jsonb_build_object(
          'recommendation_id', v_linked_rec_uuid,
          'source_id', v_prop_source_id,
          'country_code', v_proposal_country,
          'exclusive_partner_id', v_proposal.partner_id,
          'is_partner_proprietary', TRUE,
          'title', v_title,
          'title_en', v_title,
          'category', v_category,
          'location', v_location,
          'location_en', v_location,
          'short_description', LEFT(v_desc, 500),
          'short_description_en', LEFT(v_desc, 500),
          'long_description', v_desc,
          'long_description_en', v_desc,
          'duration', v_duration,
          'image_url', v_img,
          'provenance', jsonb_build_object(
            'source', 'partner_proposal',
            'proposal_id', v_proposal.id,
            'partner_id', v_proposal.partner_id,
            'country_code', v_proposal_country,
            'exclusive_partner_id', v_proposal.partner_id,
            'is_partner_proprietary', TRUE,
            'linked_recommendation_id', v_linked_rec_uuid,
            'linked_source_id', v_prop_source_id,
            'approved_by', v_effective_actor,
            'approved_image_url', p_approved_image_url
          )
        );

        IF v_author_uuid IS NOT NULL AND v_destination_id IS NOT NULL THEN
          BEGIN
            v_work_item_res := public.submit_recommendation_create_secure(
              p_author_id := v_author_uuid,
              p_destination_id := v_destination_id,
              p_proposed_recommendation := v_draft_payload,
              p_idempotency_key := 'partner_proposal_' || v_proposal.id::text,
              p_correlation_id := v_proposal.id
            );
            IF (v_work_item_res ->> 'success')::boolean IS TRUE
               AND (v_work_item_res -> 'work_item' ->> 'id') IS NOT NULL THEN
              v_work_item_id := (v_work_item_res -> 'work_item' ->> 'id')::uuid;
            END IF;
          EXCEPTION WHEN OTHERS THEN
            v_work_item_id := NULL;
          END;
        END IF;
      END IF;
    END;
  END IF;

  UPDATE public.partner_proposals
  SET review_state = v_decision,
      curator_decision = jsonb_build_object(
        'decision', v_decision,
        'decided_by', v_effective_actor,
        'decided_at', timezone('utc'::text, now()),
        'note', p_note,
        'approved_image_url', p_approved_image_url,
        'exclusive_partner_id', CASE WHEN v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE') AND v_decision = 'curator_approved' THEN v_proposal.partner_id ELSE NULL END
      ),
      revision = v_new_revision,
      curator_locked = v_should_lock,
      linked_work_item_id = COALESCE(v_work_item_id, linked_work_item_id),
      linked_recommendation_id = COALESCE(v_linked_rec_uuid, linked_recommendation_id),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_proposal_id;

  INSERT INTO public.proposal_revision_history (
    proposal_id,
    revision,
    previous_state,
    new_state,
    changed_by,
    payload_snapshot
  ) VALUES (
    p_proposal_id,
    v_new_revision,
    v_proposal.review_state,
    v_decision,
    v_effective_actor,
    to_jsonb(v_proposal)
  );

  IF v_proposal.proposal_type = 'ASSIGNMENT' AND v_proposal.recommendation_id IS NOT NULL THEN
    v_rec_id := v_proposal.recommendation_id;
    IF v_decision = 'curator_approved' THEN
      INSERT INTO public.recommendation_partner_eligibility (
        recommendation_id, partner_id, qualification_state, participation_state, passport_state, routing_state, curator_locked, curator_override_state, updated_at
      ) VALUES (
        v_rec_id, v_proposal.partner_id::text, 'idemo_selected'::public.qualification_state, 'confirmed'::public.participation_state, 'verified'::public.passport_verification_state, 'active'::public.routing_pool_state, TRUE, 'curator_approved', timezone('utc'::text, now())
      )
      ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
        qualification_state = 'idemo_selected'::public.qualification_state,
        routing_state = 'active'::public.routing_pool_state,
        curator_locked = TRUE,
        curator_override_state = 'curator_approved',
        updated_at = timezone('utc'::text, now());
    ELSIF v_decision = 'curator_rejected' THEN
      INSERT INTO public.recommendation_partner_eligibility (
        recommendation_id, partner_id, qualification_state, participation_state, passport_state, routing_state, curator_locked, curator_override_state, updated_at
      ) VALUES (
        v_rec_id, v_proposal.partner_id::text, 'preliminary'::public.qualification_state, 'declined'::public.participation_state, 'verified'::public.passport_verification_state, 'inactive'::public.routing_pool_state, TRUE, 'curator_rejected', timezone('utc'::text, now())
      )
      ON CONFLICT (recommendation_id, partner_id) DO UPDATE SET
        routing_state = 'inactive'::public.routing_pool_state,
        curator_locked = TRUE,
        curator_override_state = 'curator_rejected',
        updated_at = timezone('utc'::text, now());
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'proposal_id', p_proposal_id,
    'new_state', v_decision,
    'revision', v_new_revision,
    'linked_work_item_id', COALESCE(v_work_item_id, v_proposal.linked_work_item_id),
    'linked_recommendation_id', COALESCE(v_linked_rec_uuid, v_proposal.linked_recommendation_id),
    'linked_source_id', v_prop_source_id,
    'exclusive_partner_id', CASE WHEN v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE') AND v_decision = 'curator_approved' THEN v_proposal.partner_id ELSE NULL END,
    'is_partner_proprietary', (v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE') AND v_decision = 'curator_approved'),
    'message', CASE v_decision
      WHEN 'curator_approved' THEN
        CASE WHEN v_proposal.proposal_type IN ('NEW_RECOMMENDATION', 'PACKAGE')
          THEN 'Proposal approved, queued as governed editorial draft, and strictly locked to the proposing partner only.'
          ELSE 'Proposal approved.'
        END
      WHEN 'reconsideration_requested' THEN 'Proposal returned for revision with editorial feedback.'
      ELSE 'Proposal rejected and locked.'
    END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.curator_decide_proposal_secure(UUID, VARCHAR, TEXT, INTEGER, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.curator_decide_proposal_secure(UUID, VARCHAR, TEXT, INTEGER, TEXT, UUID) TO authenticated, service_role;

-- ============================================================================
-- POSTFLIGHT VERIFICATION (Fails transaction on any invariant breach)
-- ============================================================================
DO $$
DECLARE
  v_internal_count INT;
  v_public_anon_grants INT;
BEGIN
  SELECT count(*) INTO v_internal_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'idemo_internal';

  IF v_internal_count <> 6 THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: Expected 6 functions in idemo_internal, found %', v_internal_count;
  END IF;

  SELECT count(*) INTO v_public_anon_grants
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE (
    (n.nspname = 'idemo_internal')
    OR (n.nspname = 'public' AND p.proname IN (
      'idemo_resolve_studio_operator_authority_service',
      'idemo_is_super_admin',
      'idemo_user_has_country_access',
      'idemo_user_can_publish_country',
      'idemo_user_can_preview_country_editorial',
      'idemo_user_can_manage_country_editorial',
      'idemo_get_my_studio_country_scope',
      'admin_update_partner_lifecycle_secure',
      'fetch_partner_profile_review_queue_secure',
      'fetch_admin_inquiry_dispatch_log_secure',
      'fetch_authoritative_partner_proposals_secure',
      'curator_decide_proposal_secure'
    ))
  )
  AND (
    has_function_privilege('public', p.oid, 'EXECUTE')
    OR has_function_privilege('anon', p.oid, 'EXECUTE')
  );

  IF v_public_anon_grants <> 0 THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: Detected % PUBLIC/anon EXECUTE grants on protected functions.', v_public_anon_grants;
  END IF;

  IF has_function_privilege('authenticated', to_regprocedure('public.idemo_resolve_studio_operator_authority_service(uuid)'), 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: authenticated must NOT have EXECUTE on idemo_resolve_studio_operator_authority_service.';
  END IF;
END
$$;

COMMIT;
