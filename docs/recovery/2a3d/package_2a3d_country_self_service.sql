-- =============================================================================
-- IDEMO — PACKAGE 2A.3d MINIMAL SELF-SERVICE COUNTRY ONBOARDING SQL
-- Governance Version: 1.2 (Authoritative)
--
-- Preconditions:
--   - Package 2A.2b deployed (idemo_internal.user_is_super_admin(UUID),
--     public.idemo_user_has_country_access(TEXT))
--   - Package 2A.3a deployed (countries.config, countries.is_test_country,
--     draft import & team provisioning RPCs)
--   - Package 2A.3b deployed (patch_draft & 7-language/media validation)
--
-- Purpose:
--   Enable an authorized Super Admin to register a new country draft and its
--   service areas, save/resume wizard draft state, and inspect live country
--   service areas and team assignments directly through Studio — with ZERO
--   SQL, programming, or technical knowledge required.
--
-- Security Invariants:
--   1. Strictly reuses idemo_internal.user_is_super_admin(auth.uid()) for writes
--      and team directory reads; anon has ZERO EXECUTE privileges.
--   2. New countries are ALWAYS created as public_launch_status = 'STUDIO_DRAFT'
--      and allow_franchise_direct_publish = FALSE.
--   3. Existing countries NEVER have their public_launch_status or
--      allow_franchise_direct_publish modified by this RPC (RS LIVE protected).
--   4. Test countries (is_test_country = TRUE) remain permanently blocked from
--      becoming LIVE via existing chk_countries_test_never_live.
--   5. Every setup mutation records an accountable row in public.audit_logs.
--   6. Invitation emails and personal metadata live ONLY in private schema
--      idemo_internal.studio_country_team_invitations (ZERO exposure in
--      visitor-accessible public.countries.config).
--   7. Cancelled invitations are durably tombstoned and can NEVER activate
--      country-role access; confirmed identity (email_confirmed_at IS NOT NULL)
--      is strictly required before activation.
--   8. Canonical EC-{CC}-ROOTS readiness verifies exact 5 distinct mandatory
--      ROOTS recommendation keys belonging to that country.
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_super_admin(uuid) missing. Deploy Package 2A.2b first.';
  END IF;
  IF to_regprocedure('public.idemo_apply_country_draft_import_secure(text,jsonb,text)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: Package 2A.3a/2A.3b importer RPC missing. Deploy Package 2A.3a and 2A.3b first.';
  END IF;
END
$$;

-- ============================================================================
-- 0. Private server-side country team invitation store (NEVER exposed to anon
--    or visitor-readable public.countries.config)
-- ============================================================================
CREATE TABLE IF NOT EXISTS idemo_internal.studio_country_team_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code TEXT NOT NULL REFERENCES public.countries(code) ON DELETE CASCADE,
  email TEXT NOT NULL CHECK (email = LOWER(BTRIM(email)) AND email <> ''),
  display_name TEXT NOT NULL DEFAULT '',
  assigned_role TEXT NOT NULL CHECK (
    assigned_role IN ('editorial_lead', 'curator', 'partner_manager', 'translator', 'release_manager')
  ),
  can_publish_public BOOLEAN NOT NULL DEFAULT FALSE CHECK (can_publish_public = FALSE),
  status TEXT NOT NULL CHECK (status IN ('sent', 'activated', 'cancelled')),
  auth_user_id UUID,
  provider_mode TEXT NOT NULL DEFAULT 'supabase_auth_admin_invite',
  invited_by UUID NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  activated_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancelled_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (country_code, email)
);

ALTER TABLE idemo_internal.studio_country_team_invitations OWNER TO postgres;
REVOKE ALL ON TABLE idemo_internal.studio_country_team_invitations FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE idemo_internal.studio_country_team_invitations TO service_role;

CREATE INDEX IF NOT EXISTS idx_idemo_internal_team_invitations_country_status
  ON idemo_internal.studio_country_team_invitations (country_code, status);

-- Strip any legacy personal invitation metadata from visitor-readable public.countries.config
UPDATE public.countries
SET
  config = config - 'teamInvitations',
  updated_at = timezone('utc'::text, now())
WHERE config ? 'teamInvitations';

-- ============================================================================
-- 1. Super-Admin-only self-service draft country & service areas upsert RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_upsert_country_draft_setup_secure(
  p_country JSONB,
  p_service_areas JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_code TEXT;
  v_slug TEXT;
  v_name_en TEXT;
  v_name_local TEXT;
  v_currency TEXT;
  v_phone TEXT;
  v_locale TEXT;
  v_is_test BOOLEAN;
  v_config JSONB;
  v_existing RECORD;
  v_created_country BOOLEAN := FALSE;
  v_sa JSONB;
  v_sa_code TEXT;
  v_sa_name_en TEXT;
  v_sa_name_local TEXT;
  v_existing_sa RECORD;
  v_sa_created INT := 0;
  v_sa_updated INT := 0;
  v_saved_areas JSONB;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  IF p_country IS NULL OR jsonb_typeof(p_country) <> 'object' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_PAYLOAD');
  END IF;

  v_code := UPPER(BTRIM(COALESCE(p_country ->> 'code', '')));
  IF v_code = '' OR v_code !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  v_name_en := BTRIM(COALESCE(p_country ->> 'name_en', ''));
  IF v_name_en = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'MISSING_COUNTRY_NAME');
  END IF;

  v_slug := LOWER(REGEXP_REPLACE(
    BTRIM(COALESCE(NULLIF(p_country ->> 'slug', ''), v_name_en)),
    '[^a-z0-9]+', '-', 'g'
  ));
  v_slug := BTRIM(v_slug, '-');
  IF v_slug = '' THEN
    v_slug := LOWER(v_code);
  END IF;

  v_name_local := COALESCE(NULLIF(BTRIM(COALESCE(p_country ->> 'name_local', '')), ''), v_name_en);
  v_currency := UPPER(BTRIM(COALESCE(NULLIF(p_country ->> 'currency_code', ''), 'EUR')));
  v_phone := NULLIF(BTRIM(COALESCE(p_country ->> 'phone_prefix', '')), '');
  v_locale := LOWER(BTRIM(COALESCE(NULLIF(p_country ->> 'default_locale', ''), 'en')));
  v_is_test := COALESCE((p_country ->> 'is_test_country')::boolean, FALSE);
  v_config := CASE
    WHEN jsonb_typeof(p_country -> 'config') = 'object' THEN p_country -> 'config'
    ELSE '{}'::jsonb
  END;

  -- Strictly forbid storing personal invitation emails or metadata inside visitor-readable countries.config
  IF v_config ? 'teamInvitations' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVITATION_METADATA_FORBIDDEN_IN_PUBLIC_CONFIG',
      'message', 'Team invitation records are private and may never be stored inside public country configuration.'
    );
  END IF;

  -- Reject attempts to escalate launch status or franchise publishing via self-service setup
  IF UPPER(BTRIM(COALESCE(p_country ->> 'public_launch_status', ''))) = 'LIVE' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'LIVE_ACTIVATION_FORBIDDEN_IN_DRAFT_SETUP',
      'message', 'New countries are always saved as private drafts. Public launch requires explicit Creator release governance.'
    );
  END IF;

  IF COALESCE((p_country ->> 'allow_franchise_direct_publish')::boolean, FALSE) = TRUE THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'PUBLIC_PUBLISHING_DISABLED_BY_DEFAULT'
    );
  END IF;

  SELECT c.code, c.slug, c.public_launch_status, c.allow_franchise_direct_publish, c.is_test_country, c.config
  INTO v_existing
  FROM public.countries c
  WHERE c.code = v_code
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Prevent slug collision with another country
    IF EXISTS (SELECT 1 FROM public.countries c2 WHERE c2.slug = v_slug AND c2.code <> v_code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_SLUG_ALREADY_EXISTS');
    END IF;

    INSERT INTO public.countries (
      code,
      slug,
      name_en,
      name_local,
      currency_code,
      phone_prefix,
      default_locale,
      public_launch_status,
      allow_franchise_direct_publish,
      is_test_country,
      config
    ) VALUES (
      v_code,
      v_slug,
      v_name_en,
      v_name_local,
      v_currency,
      v_phone,
      v_locale,
      'STUDIO_DRAFT',
      FALSE,
      v_is_test,
      v_config - 'teamInvitations'
    );
    v_created_country := TRUE;
  ELSE
    -- Preserve existing public_launch_status, allow_franchise_direct_publish, and is_test_country safety
    UPDATE public.countries
    SET
      name_en = v_name_en,
      name_local = v_name_local,
      currency_code = v_currency,
      phone_prefix = COALESCE(v_phone, phone_prefix),
      default_locale = v_locale,
      config = (COALESCE(config, '{}'::jsonb) - 'teamInvitations') || (v_config - 'teamInvitations'),
      updated_at = timezone('utc'::text, now())
    WHERE code = v_code;
  END IF;

  -- Upsert country-scoped service areas when provided
  IF p_service_areas IS NOT NULL AND jsonb_typeof(p_service_areas) = 'array' THEN
    FOR v_sa IN SELECT value FROM jsonb_array_elements(p_service_areas) LOOP
      IF jsonb_typeof(v_sa) <> 'object' THEN
        CONTINUE;
      END IF;

      v_sa_name_en := BTRIM(COALESCE(v_sa ->> 'name_en', v_sa ->> 'nameEn', ''));
      IF v_sa_name_en = '' THEN
        CONTINUE;
      END IF;

      v_sa_name_local := COALESCE(
        NULLIF(BTRIM(COALESCE(v_sa ->> 'name_sr', v_sa ->> 'name_local', v_sa ->> 'nameLocal', '')), ''),
        v_sa_name_en
      );

      v_sa_code := LOWER(BTRIM(COALESCE(v_sa ->> 'code', '')));
      IF v_sa_code = '' THEN
        v_sa_code := 'sa-' || LOWER(v_code) || '-' || BTRIM(REGEXP_REPLACE(LOWER(v_sa_name_en), '[^a-z0-9]+', '-', 'g'), '-');
      END IF;

      SELECT sa.id, sa.country_code
      INTO v_existing_sa
      FROM public.service_areas sa
      WHERE sa.code = v_sa_code
      FOR UPDATE;

      IF FOUND THEN
        IF UPPER(BTRIM(v_existing_sa.country_code)) <> v_code THEN
          RAISE EXCEPTION 'SERVICE_AREA_COUNTRY_COLLISION: Service area % already belongs to %', v_sa_code, v_existing_sa.country_code;
        END IF;

        UPDATE public.service_areas
        SET
          name_en = v_sa_name_en,
          name_sr = v_sa_name_local
        WHERE id = v_existing_sa.id;
        v_sa_updated := v_sa_updated + 1;
      ELSE
        INSERT INTO public.service_areas (code, name_en, name_sr, country_code)
        VALUES (v_sa_code, v_sa_name_en, v_sa_name_local, v_code);
        v_sa_created := v_sa_created + 1;
      END IF;
    END LOOP;
  END IF;

  -- Sync authoritative service areas array inside countries.config for instant Studio display
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', sa.id,
        'code', sa.code,
        'name_en', sa.name_en,
        'name_sr', sa.name_sr
      )
      ORDER BY sa.created_at ASC, sa.code ASC
    ),
    '[]'::jsonb
  ) INTO v_saved_areas
  FROM public.service_areas sa
  WHERE sa.country_code = v_code;

  UPDATE public.countries
  SET
    config = (COALESCE(config, '{}'::jsonb) - 'teamInvitations') || jsonb_build_object('serviceAreas', v_saved_areas),
    updated_at = timezone('utc'::text, now())
  WHERE code = v_code;

  INSERT INTO public.audit_logs (
    actor_auth_user_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    v_caller_id,
    'super_admin',
    'COUNTRY_DRAFT_SETUP_SAVED',
    'country',
    v_code,
    'success',
    jsonb_build_object(
      'created_country', v_created_country,
      'service_areas_created', v_sa_created,
      'service_areas_updated', v_sa_updated,
      'is_test_country', v_is_test
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_code', v_code,
    'created_country', v_created_country,
    'public_launch_status', COALESCE(v_existing.public_launch_status, 'STUDIO_DRAFT'),
    'service_areas_created', v_sa_created,
    'service_areas_updated', v_sa_updated,
    'service_areas', v_saved_areas
  );
END;
$$;

ALTER FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) TO authenticated, service_role;

-- ============================================================================
-- 1B. Private service_role-only bridge RPCs for studio_country_team_invite
--     Edge Function (writes ONLY to idemo_internal.studio_country_team_invitations)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_record_country_team_invitation_secure(
  p_country_code TEXT,
  p_email TEXT,
  p_display_name TEXT,
  p_assigned_role TEXT,
  p_auth_user_id UUID,
  p_invited_by UUID,
  p_provider_mode TEXT DEFAULT 'supabase_auth_admin_invite'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_email TEXT := LOWER(BTRIM(COALESCE(p_email, '')));
  v_role TEXT := LOWER(BTRIM(COALESCE(p_assigned_role, '')));
  v_display TEXT := BTRIM(COALESCE(p_display_name, ''));
  v_provider TEXT := COALESCE(NULLIF(BTRIM(COALESCE(p_provider_mode, '')), ''), 'supabase_auth_admin_invite');
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF p_invited_by IS NULL OR NOT idemo_internal.user_is_super_admin(p_invited_by) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.countries c WHERE c.code = v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;

  IF v_email = '' OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_EMAIL');
  END IF;

  IF v_role NOT IN ('editorial_lead', 'curator', 'partner_manager', 'translator', 'release_manager') THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_ROLE');
  END IF;

  INSERT INTO idemo_internal.studio_country_team_invitations (
    country_code,
    email,
    display_name,
    assigned_role,
    can_publish_public,
    status,
    auth_user_id,
    provider_mode,
    invited_by,
    sent_at,
    activated_at,
    cancelled_at,
    cancelled_by,
    updated_at
  ) VALUES (
    v_cc,
    v_email,
    v_display,
    v_role,
    FALSE,
    'sent',
    p_auth_user_id,
    v_provider,
    p_invited_by,
    v_now,
    NULL,
    NULL,
    NULL,
    v_now
  )
  ON CONFLICT (country_code, email) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    assigned_role = EXCLUDED.assigned_role,
    can_publish_public = FALSE,
    status = 'sent',
    auth_user_id = EXCLUDED.auth_user_id,
    provider_mode = EXCLUDED.provider_mode,
    invited_by = EXCLUDED.invited_by,
    sent_at = EXCLUDED.sent_at,
    activated_at = NULL,
    cancelled_at = NULL,
    cancelled_by = NULL,
    updated_at = EXCLUDED.updated_at;

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_code', v_cc,
    'email', v_email,
    'assigned_role', v_role,
    'status', 'sent',
    'auth_user_id', p_auth_user_id,
    'sent_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_record_country_team_invitation_secure(TEXT, TEXT, TEXT, TEXT, UUID, UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_record_country_team_invitation_secure(TEXT, TEXT, TEXT, TEXT, UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_record_country_team_invitation_secure(TEXT, TEXT, TEXT, TEXT, UUID, UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.idemo_cancel_country_team_invitation_secure(
  p_country_code TEXT,
  p_email TEXT,
  p_cancelled_by UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_email TEXT := LOWER(BTRIM(COALESCE(p_email, '')));
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_inv RECORD;
  v_removed BOOLEAN := FALSE;
  v_revoked_count INT := 0;
BEGIN
  IF p_cancelled_by IS NULL OR NOT idemo_internal.user_is_super_admin(p_cancelled_by) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.countries c WHERE c.code = v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_NOT_FOUND');
  END IF;

  IF v_email = '' OR v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_EMAIL');
  END IF;

  SELECT inv.id, inv.status
  INTO v_inv
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE inv.country_code = v_cc
    AND inv.email = v_email
  FOR UPDATE;

  IF FOUND THEN
    v_removed := (v_inv.status = 'sent');

    UPDATE idemo_internal.studio_country_team_invitations
    SET
      status = 'cancelled',
      cancelled_at = v_now,
      cancelled_by = p_cancelled_by,
      updated_at = v_now
    WHERE id = v_inv.id;
  ELSE
    -- Record an explicit cancellation tombstone so any prior or replayed invite for this email is blocked
    INSERT INTO idemo_internal.studio_country_team_invitations (
      country_code,
      email,
      display_name,
      assigned_role,
      can_publish_public,
      status,
      auth_user_id,
      provider_mode,
      invited_by,
      sent_at,
      cancelled_at,
      cancelled_by,
      updated_at
    ) VALUES (
      v_cc,
      v_email,
      '',
      'curator',
      FALSE,
      'cancelled',
      NULL,
      'cancelled_tombstone',
      p_cancelled_by,
      v_now,
      v_now,
      p_cancelled_by,
      v_now
    );
  END IF;

  -- Invalidate any country-scoped access grant strictly for (email, v_cc) without deleting
  -- the user's Supabase Auth account or affecting grants in any other country/service.
  UPDATE public.studio_country_access sca
  SET
    is_active = FALSE,
    updated_at = v_now
  FROM auth.users u
  WHERE u.id = sca.auth_user_id
    AND LOWER(BTRIM(COALESCE(u.email, ''))) = v_email
    AND UPPER(BTRIM(sca.country_code)) = v_cc
    AND sca.is_active = TRUE;

  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'success', TRUE,
    'removed', v_removed,
    'revoked_country_access', (v_revoked_count > 0),
    'status', 'cancelled',
    'country_code', v_cc,
    'email', v_email
  );
END;
$$;

ALTER FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) TO service_role;

-- ============================================================================
-- 1C. Confirmed-Identity Invitation Activation RPC (Authenticated User)
--     Requires confirmed identity (auth.users.email_confirmed_at IS NOT NULL).
--     Cancelled invitations and revoked grants can NEVER activate country access.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_activate_country_team_invitation_secure(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_u RECORD;
  v_inv RECORD;
  v_existing_grant RECORD;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  SELECT u.id, LOWER(BTRIM(COALESCE(u.email, ''))) AS email, u.email_confirmed_at, u.deleted_at, u.banned_until
  INTO v_u
  FROM auth.users u
  WHERE u.id = v_caller_id;

  IF NOT FOUND
     OR v_u.deleted_at IS NOT NULL
     OR (v_u.banned_until IS NOT NULL AND v_u.banned_until > v_now) THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'ACCOUNT_INACTIVE');
  END IF;

  IF v_u.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'activated', FALSE,
      'error', 'IDENTITY_CONFIRMATION_REQUIRED',
      'message', 'You must confirm your personal account identity before country access can be activated.'
    );
  END IF;

  SELECT inv.id, inv.assigned_role, inv.status, inv.invited_by
  INTO v_inv
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE inv.country_code = v_cc
    AND inv.email = v_u.email
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'activated', FALSE,
      'error', 'INVITATION_NOT_FOUND',
      'message', 'No pending country invitation was found for your verified account.'
    );
  END IF;

  IF v_inv.status = 'cancelled' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'activated', FALSE,
      'error', 'INVITATION_CANCELLED',
      'message', 'This invitation was cancelled and cannot activate country access.'
    );
  END IF;

  IF v_inv.status = 'activated' THEN
    SELECT sca.is_active, sca.assigned_role, sca.can_publish_public
    INTO v_existing_grant
    FROM public.studio_country_access sca
    WHERE sca.auth_user_id = v_caller_id
      AND UPPER(BTRIM(sca.country_code)) = v_cc
    LIMIT 1;

    IF FOUND AND v_existing_grant.is_active = TRUE THEN
      RETURN jsonb_build_object(
        'success', TRUE,
        'activated', FALSE,
        'already_active', TRUE,
        'country_code', v_cc,
        'assigned_role', v_existing_grant.assigned_role,
        'can_publish_public', v_existing_grant.can_publish_public
      );
    END IF;

    RETURN jsonb_build_object(
      'success', FALSE,
      'activated', FALSE,
      'error', 'ACCESS_REVOKED',
      'message', 'Your access for this country has been revoked and cannot be self-reactivated.'
    );
  END IF;

  -- Activate confirmed invitation with publication authority disabled by default
  INSERT INTO public.studio_country_access (
    auth_user_id,
    country_code,
    assigned_role,
    can_publish_public,
    is_active,
    granted_by,
    notes
  ) VALUES (
    v_caller_id,
    v_cc,
    v_inv.assigned_role,
    FALSE,
    TRUE,
    v_inv.invited_by,
    'Activated after confirmed personal invitation'
  )
  ON CONFLICT (auth_user_id, country_code) DO UPDATE SET
    assigned_role = EXCLUDED.assigned_role,
    can_publish_public = FALSE,
    is_active = TRUE,
    granted_by = EXCLUDED.granted_by,
    notes = EXCLUDED.notes,
    updated_at = v_now;

  UPDATE idemo_internal.studio_country_team_invitations
  SET
    status = 'activated',
    auth_user_id = v_caller_id,
    activated_at = v_now,
    updated_at = v_now
  WHERE id = v_inv.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    v_caller_id,
    v_inv.assigned_role,
    'STUDIO_COUNTRY_TEAM_INVITE_ACTIVATED',
    'studio_country_access',
    v_cc,
    'success',
    jsonb_build_object(
      'country_code', v_cc,
      'assigned_role', v_inv.assigned_role,
      'can_publish_public', FALSE
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'activated', TRUE,
    'status', 'active',
    'country_code', v_cc,
    'assigned_role', v_inv.assigned_role,
    'can_publish_public', FALSE
  );
END;
$$;

ALTER FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) TO authenticated, service_role;

-- ============================================================================
-- 2. Super-Admin-only country team roster reader (Team & Access screen)
--    Reads sent invitations STRICTLY from private idemo_internal store.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_list_country_team_members_secure(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_members JSONB;
  v_sent_invitations JSONB := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'members', '[]'::jsonb);
  END IF;

  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'members', '[]'::jsonb);
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE', 'members', '[]'::jsonb);
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'auth_user_id', sca.auth_user_id,
        'email', LOWER(COALESCE(u.email, '')),
        'display_name', COALESCE(
          NULLIF(BTRIM(COALESCE(u.raw_user_meta_data ->> 'full_name', '')), ''),
          NULLIF(BTRIM(COALESCE(u.raw_user_meta_data ->> 'name', '')), ''),
          LOWER(COALESCE(u.email, ''))
        ),
        'assigned_role', sca.assigned_role,
        'can_publish_public', sca.can_publish_public,
        'is_active', sca.is_active,
        'email_confirmed', (u.email_confirmed_at IS NOT NULL),
        'notes', sca.notes,
        'created_at', sca.created_at,
        'updated_at', sca.updated_at
      )
      ORDER BY sca.is_active DESC, sca.created_at ASC
    ),
    '[]'::jsonb
  ) INTO v_members
  FROM public.studio_country_access sca
  JOIN auth.users u ON u.id = sca.auth_user_id
  WHERE UPPER(BTRIM(sca.country_code)) = v_cc;

  -- Surface authoritative server-dispatched 'sent' invitations strictly from private idemo_internal store
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'email', inv.email,
        'display_name', inv.display_name,
        'assigned_role', inv.assigned_role,
        'status', inv.status,
        'auth_user_id', inv.auth_user_id,
        'sent_at', inv.sent_at,
        'invited_by', inv.invited_by,
        'provider_mode', inv.provider_mode
      )
      ORDER BY inv.sent_at DESC
    ),
    '[]'::jsonb
  ) INTO v_sent_invitations
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE UPPER(BTRIM(inv.country_code)) = v_cc
    AND inv.status = 'sent'
    AND NOT EXISTS (
      SELECT 1
      FROM public.studio_country_access sca2
      JOIN auth.users u2 ON u2.id = sca2.auth_user_id
      WHERE UPPER(BTRIM(sca2.country_code)) = v_cc
        AND LOWER(COALESCE(u2.email, '')) = inv.email
    );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_code', v_cc,
    'members', v_members,
    'sent_invitations', v_sent_invitations
  );
END;
$$;

ALTER FUNCTION public.idemo_list_country_team_members_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_list_country_team_members_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_list_country_team_members_secure(TEXT) TO authenticated, service_role;

-- ============================================================================
-- 3. Country-scoped service areas reader (authorized Studio operators)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_list_country_service_areas_secure(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_areas JSONB;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED', 'service_areas', '[]'::jsonb);
  END IF;

  IF NOT public.idemo_user_has_country_access(v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN', 'service_areas', '[]'::jsonb);
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', sa.id,
        'code', sa.code,
        'name_en', sa.name_en,
        'name_sr', sa.name_sr
      )
      ORDER BY sa.created_at ASC, sa.code ASC
    ),
    '[]'::jsonb
  ) INTO v_areas
  FROM public.service_areas sa
  WHERE UPPER(BTRIM(sa.country_code)) = v_cc;

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_code', v_cc,
    'service_areas', v_areas
  );
END;
$$;

ALTER FUNCTION public.idemo_list_country_service_areas_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_list_country_service_areas_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_list_country_service_areas_secure(TEXT) TO authenticated, service_role;

-- ============================================================================
-- 4. Authoritative Persisted Country Readiness Summary RPC (ZERO assumptions)
--    Computes every readiness count directly from persisted Postgres tables.
--    Pending/Sent/Cancelled invitations NEVER count as active team members.
--    Canonical EC-{CC}-ROOTS integrity verifies exact 5 distinct mandatory
--    ROOTS keys belonging to that country.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.idemo_get_country_readiness_summary_secure(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_country RECORD;
  v_service_areas_count INT := 0;
  v_rec_total INT := 0;
  v_rec_draft INT := 0;
  v_rec_published INT := 0;
  v_rec_missing_media INT := 0;
  v_mandatory_roots_count INT := 0;
  v_roots_col_exists BOOLEAN := FALSE;
  v_roots_col_raw_count INT := 0;
  v_roots_col_valid_count INT := 0;
  v_roots_col_integrity_valid BOOLEAN := FALSE;
  v_roots_col_ids TEXT[] := ARRAY[]::TEXT[];
  v_team_active INT := 0;
  v_team_revoked INT := 0;
  v_team_pub_enabled INT := 0;
  v_team_sent INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  IF NOT public.idemo_user_has_country_access(v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  SELECT
    c.code,
    c.name_en,
    c.name_local,
    c.currency_code,
    c.default_locale,
    c.phone_prefix,
    c.public_launch_status,
    c.allow_franchise_direct_publish,
    c.is_test_country
  INTO v_country
  FROM public.countries c
  WHERE c.code = v_cc;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', TRUE,
      'country_exists', FALSE,
      'country_code', v_cc
    );
  END IF;

  SELECT COUNT(*)::int INTO v_service_areas_count
  FROM public.service_areas sa
  WHERE UPPER(BTRIM(sa.country_code)) = v_cc;

  SELECT
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE COALESCE(r.is_published, FALSE) = FALSE)::int,
    COUNT(*) FILTER (WHERE COALESCE(r.is_published, FALSE) = TRUE)::int,
    COUNT(*) FILTER (WHERE r.image_url IS NULL OR BTRIM(r.image_url) = '')::int,
    COUNT(*) FILTER (
      WHERE LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    )::int
  INTO
    v_rec_total,
    v_rec_draft,
    v_rec_published,
    v_rec_missing_media,
    v_mandatory_roots_count
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = v_cc;

  -- Strictly inspect canonical EC-{CC}-ROOTS collection and verify every member key
  SELECT
    TRUE,
    COALESCE(ec.recommendation_ids, ARRAY[]::TEXT[])
  INTO v_roots_col_exists, v_roots_col_ids
  FROM public.editorial_collections ec
  WHERE ec.id = 'EC-' || v_cc || '-ROOTS'
    AND UPPER(BTRIM(ec.country_code)) = v_cc
  LIMIT 1;

  IF NOT FOUND THEN
    v_roots_col_exists := FALSE;
    v_roots_col_raw_count := 0;
    v_roots_col_valid_count := 0;
    v_roots_col_integrity_valid := FALSE;
  ELSE
    v_roots_col_raw_count := COALESCE(array_length(v_roots_col_ids, 1), 0);

    SELECT COUNT(DISTINCT k)::int
    INTO v_roots_col_valid_count
    FROM unnest(v_roots_col_ids) AS k
    WHERE EXISTS (
      SELECT 1
      FROM public.recommendations r
      WHERE r.source_id = k
        AND UPPER(BTRIM(r.country_code)) = v_cc
        AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    );

    v_roots_col_integrity_valid := (
      v_roots_col_exists
      AND v_mandatory_roots_count = 5
      AND v_roots_col_raw_count = 5
      AND v_roots_col_valid_count = 5
    );
  END IF;

  -- Strictly persisted confirmed studio_country_access counts (pending/sent/cancelled NEVER included)
  SELECT
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL)::int,
    COUNT(*) FILTER (WHERE sca.is_active = FALSE)::int,
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL AND sca.can_publish_public = TRUE)::int
  INTO v_team_active, v_team_revoked, v_team_pub_enabled
  FROM public.studio_country_access sca
  JOIN auth.users u ON u.id = sca.auth_user_id
  WHERE UPPER(BTRIM(sca.country_code)) = v_cc;

  -- Separately count persisted 'sent' invitations strictly from private idemo_internal store
  SELECT COUNT(*)::int
  INTO v_team_sent
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE UPPER(BTRIM(inv.country_code)) = v_cc
    AND inv.status = 'sent'
    AND NOT EXISTS (
      SELECT 1
      FROM public.studio_country_access sca2
      JOIN auth.users u2 ON u2.id = sca2.auth_user_id
      WHERE UPPER(BTRIM(sca2.country_code)) = v_cc
        AND LOWER(COALESCE(u2.email, '')) = inv.email
    );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_exists', TRUE,
    'country_code', v_country.code,
    'name_en', v_country.name_en,
    'name_local', v_country.name_local,
    'currency_code', v_country.currency_code,
    'default_locale', v_country.default_locale,
    'phone_prefix', v_country.phone_prefix,
    'public_launch_status', v_country.public_launch_status,
    'allow_franchise_direct_publish', v_country.allow_franchise_direct_publish,
    'is_test_country', v_country.is_test_country,
    'service_areas_count', v_service_areas_count,
    'recommendations_total', v_rec_total,
    'recommendations_draft', v_rec_draft,
    'recommendations_published', v_rec_published,
    'recommendations_missing_approved_media', v_rec_missing_media,
    'mandatory_roots_count', v_mandatory_roots_count,
    'roots_collection_exists', v_roots_col_exists,
    'roots_collection_member_count', v_roots_col_valid_count,
    'roots_collection_raw_count', v_roots_col_raw_count,
    'roots_collection_integrity_valid', v_roots_col_integrity_valid,
    'team_active_count', v_team_active,
    'team_revoked_count', v_team_revoked,
    'team_sent_invitations_count', v_team_sent,
    'team_publishing_enabled_count', v_team_pub_enabled
  );
END;
$$;

ALTER FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) TO authenticated, service_role;

-- ============================================================================
-- POSTFLIGHT SECURITY VERIFICATION
-- ============================================================================
DO $$
BEGIN
  IF has_function_privilege('anon', 'public.idemo_upsert_country_draft_setup_secure(jsonb,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.idemo_list_country_team_members_secure(text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.idemo_list_country_service_areas_secure(text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.idemo_get_country_readiness_summary_secure(text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.idemo_activate_country_team_invitation_secure(text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.idemo_record_country_team_invitation_secure(text,text,text,text,uuid,uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.idemo_cancel_country_team_invitation_secure(text,text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: anon must never have EXECUTE on 2A.3d self-service Studio RPCs';
  END IF;

  IF has_function_privilege('authenticated', 'public.idemo_record_country_team_invitation_secure(text,text,text,text,uuid,uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.idemo_cancel_country_team_invitation_secure(text,text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: authenticated must never have EXECUTE on service_role-only invitation bridge RPCs';
  END IF;

  IF has_table_privilege('anon', 'idemo_internal.studio_country_team_invitations', 'SELECT')
     OR has_table_privilege('authenticated', 'idemo_internal.studio_country_team_invitations', 'SELECT')
     OR has_table_privilege('anon', 'idemo_internal.studio_country_team_invitations', 'INSERT')
     OR has_table_privilege('authenticated', 'idemo_internal.studio_country_team_invitations', 'INSERT') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: anon/authenticated must have ZERO privileges on idemo_internal.studio_country_team_invitations';
  END IF;

  IF EXISTS (SELECT 1 FROM public.countries WHERE config ? 'teamInvitations') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: public.countries.config still contains private teamInvitations metadata';
  END IF;
END
$$;

COMMIT;
