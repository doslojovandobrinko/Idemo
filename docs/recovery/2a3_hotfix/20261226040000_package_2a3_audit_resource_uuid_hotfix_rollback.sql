-- =============================================================================
-- IDEMO — PACKAGE 2A.3 AUDIT RESOURCE UUID HOTFIX EMERGENCY ROLLBACK
-- Rollback for: 20261226040000_package_2a3_audit_resource_uuid_hotfix.sql
-- Governance Version: 1.2 (Authoritative)
--
-- Purpose:
--   Restores the exact pre-hotfix Package 2A.3a / 2A.3b / 2A.3d function
--   definitions and drops idemo_internal.country_audit_resource_uuid(TEXT)
--   without touching any persisted data, countries, service areas,
--   recommendations, team grants, invitations, or audit_logs records.
--
-- Note:
--   Because live public.audit_logs.resource_id is UUID NOT NULL, rolling back
--   this hotfix restores the pre-hotfix SQL definitions strictly for
--   change-control parity; keep the hotfix applied for live country onboarding.
-- =============================================================================

BEGIN;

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
  IF v_config ? 'teamInvitations' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVITATION_METADATA_FORBIDDEN_IN_PUBLIC_CONFIG',
      'message', 'Team invitation records are private and may never be stored inside public country configuration.'
    );
  END IF;
  IF UPPER(BTRIM(COALESCE(p_country ->> 'public_launch_status', ''))) = 'LIVE' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'LIVE_ACTIVATION_FORBIDDEN_IN_DRAFT_SETUP',
      'message', 'New countries are always saved as private drafts. Public launch requires explicit Creator release governance.'
    );
  END IF;
  IF COALESCE((p_country ->> 'allow_franchise_direct_publish')::boolean, FALSE) = TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'PUBLIC_PUBLISHING_DISABLED_BY_DEFAULT');
  END IF;

  SELECT c.code, c.slug, c.public_launch_status, c.allow_franchise_direct_publish, c.is_test_country, c.config
  INTO v_existing
  FROM public.countries c
  WHERE c.code = v_code
  FOR UPDATE;

  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM public.countries c2 WHERE c2.slug = v_slug AND c2.code <> v_code) THEN
      RETURN jsonb_build_object('success', FALSE, 'error', 'COUNTRY_SLUG_ALREADY_EXISTS');
    END IF;
    INSERT INTO public.countries (
      code, slug, name_en, name_local, currency_code, phone_prefix,
      default_locale, public_launch_status, allow_franchise_direct_publish, is_test_country, config
    ) VALUES (
      v_code, v_slug, v_name_en, v_name_local, v_currency, v_phone,
      v_locale, 'STUDIO_DRAFT', FALSE, v_is_test, v_config - 'teamInvitations'
    );
    v_created_country := TRUE;
  ELSE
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

  IF p_service_areas IS NOT NULL AND jsonb_typeof(p_service_areas) = 'array' THEN
    FOR v_sa IN SELECT value FROM jsonb_array_elements(p_service_areas) LOOP
      IF jsonb_typeof(v_sa) <> 'object' THEN CONTINUE; END IF;
      v_sa_name_en := BTRIM(COALESCE(v_sa ->> 'name_en', v_sa ->> 'nameEn', ''));
      IF v_sa_name_en = '' THEN CONTINUE; END IF;
      v_sa_name_local := COALESCE(
        NULLIF(BTRIM(COALESCE(v_sa ->> 'name_sr', v_sa ->> 'name_local', v_sa ->> 'nameLocal', '')), ''),
        v_sa_name_en
      );
      v_sa_code := LOWER(BTRIM(COALESCE(v_sa ->> 'code', '')));
      IF v_sa_code = '' THEN
        v_sa_code := 'sa-' || LOWER(v_code) || '-' || BTRIM(REGEXP_REPLACE(LOWER(v_sa_name_en), '[^a-z0-9]+', '-', 'g'), '-');
      END IF;
      SELECT sa.id, sa.country_code INTO v_existing_sa FROM public.service_areas sa WHERE sa.code = v_sa_code FOR UPDATE;
      IF FOUND THEN
        IF UPPER(BTRIM(v_existing_sa.country_code)) <> v_code THEN
          RAISE EXCEPTION 'SERVICE_AREA_COUNTRY_COLLISION: Service area % already belongs to %', v_sa_code, v_existing_sa.country_code;
        END IF;
        UPDATE public.service_areas SET name_en = v_sa_name_en, name_sr = v_sa_name_local WHERE id = v_existing_sa.id;
        v_sa_updated := v_sa_updated + 1;
      ELSE
        INSERT INTO public.service_areas (code, name_en, name_sr, country_code) VALUES (v_sa_code, v_sa_name_en, v_sa_name_local, v_code);
        v_sa_created := v_sa_created + 1;
      END IF;
    END LOOP;
  END IF;

  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('id', sa.id, 'code', sa.code, 'name_en', sa.name_en, 'name_sr', sa.name_sr) ORDER BY sa.created_at ASC, sa.code ASC),
    '[]'::jsonb
  ) INTO v_saved_areas FROM public.service_areas sa WHERE sa.country_code = v_code;

  UPDATE public.countries
  SET config = (COALESCE(config, '{}'::jsonb) - 'teamInvitations') || jsonb_build_object('serviceAreas', v_saved_areas),
      updated_at = timezone('utc'::text, now())
  WHERE code = v_code;

  INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
  VALUES (v_caller_id, 'super_admin', 'COUNTRY_DRAFT_SETUP_SAVED', 'country', v_code, 'success',
    jsonb_build_object('created_country', v_created_country, 'service_areas_created', v_sa_created, 'service_areas_updated', v_sa_updated, 'is_test_country', v_is_test));

  RETURN jsonb_build_object(
    'success', TRUE, 'country_code', v_code, 'created_country', v_created_country,
    'public_launch_status', COALESCE(v_existing.public_launch_status, 'STUDIO_DRAFT'),
    'service_areas_created', v_sa_created, 'service_areas_updated', v_sa_updated, 'service_areas', v_saved_areas
  );
END;
$$;

ALTER FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_upsert_country_draft_setup_secure(JSONB, JSONB) TO authenticated, service_role;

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
    country_code, email, display_name, assigned_role, can_publish_public, status,
    auth_user_id, provider_mode, invited_by, sent_at, activated_at, cancelled_at, cancelled_by, updated_at
  ) VALUES (
    v_cc, v_email, v_display, v_role, FALSE, 'sent',
    p_auth_user_id, v_provider, p_invited_by, v_now, NULL, NULL, NULL, v_now
  )
  ON CONFLICT (country_code, email) DO UPDATE SET
    display_name = EXCLUDED.display_name, assigned_role = EXCLUDED.assigned_role, can_publish_public = FALSE,
    status = 'sent', auth_user_id = EXCLUDED.auth_user_id, provider_mode = EXCLUDED.provider_mode,
    invited_by = EXCLUDED.invited_by, sent_at = EXCLUDED.sent_at, activated_at = NULL,
    cancelled_at = NULL, cancelled_by = NULL, updated_at = EXCLUDED.updated_at;

  RETURN jsonb_build_object(
    'success', TRUE, 'country_code', v_cc, 'email', v_email,
    'assigned_role', v_role, 'status', 'sent', 'auth_user_id', p_auth_user_id, 'sent_at', v_now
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

  SELECT inv.id, inv.status INTO v_inv
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE inv.country_code = v_cc AND inv.email = v_email FOR UPDATE;

  IF FOUND THEN
    v_removed := (v_inv.status = 'sent');
    UPDATE idemo_internal.studio_country_team_invitations
    SET status = 'cancelled', cancelled_at = v_now, cancelled_by = p_cancelled_by, updated_at = v_now
    WHERE id = v_inv.id;
  ELSE
    INSERT INTO idemo_internal.studio_country_team_invitations (
      country_code, email, display_name, assigned_role, can_publish_public, status,
      auth_user_id, provider_mode, invited_by, sent_at, cancelled_at, cancelled_by, updated_at
    ) VALUES (
      v_cc, v_email, '', 'curator', FALSE, 'cancelled',
      NULL, 'cancelled_tombstone', p_cancelled_by, v_now, v_now, p_cancelled_by, v_now
    );
  END IF;

  UPDATE public.studio_country_access sca
  SET is_active = FALSE, updated_at = v_now
  FROM auth.users u
  WHERE u.id = sca.auth_user_id
    AND LOWER(BTRIM(COALESCE(u.email, ''))) = v_email
    AND UPPER(BTRIM(sca.country_code)) = v_cc
    AND sca.is_active = TRUE;

  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'success', TRUE, 'removed', v_removed, 'revoked_country_access', (v_revoked_count > 0),
    'status', 'cancelled', 'country_code', v_cc, 'email', v_email
  );
END;
$$;

ALTER FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_cancel_country_team_invitation_secure(TEXT, TEXT, UUID) TO service_role;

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
  INTO v_u FROM auth.users u WHERE u.id = v_caller_id;
  IF NOT FOUND OR v_u.deleted_at IS NOT NULL OR (v_u.banned_until IS NOT NULL AND v_u.banned_until > v_now) THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'ACCOUNT_INACTIVE');
  END IF;
  IF v_u.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'IDENTITY_CONFIRMATION_REQUIRED',
      'message', 'You must confirm your personal account identity before country access can be activated.');
  END IF;
  SELECT inv.id, inv.assigned_role, inv.status, inv.invited_by
  INTO v_inv FROM idemo_internal.studio_country_team_invitations inv
  WHERE inv.country_code = v_cc AND inv.email = v_u.email FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'INVITATION_NOT_FOUND',
      'message', 'No pending country invitation was found for your verified account.');
  END IF;
  IF v_inv.status = 'cancelled' THEN
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'INVITATION_CANCELLED',
      'message', 'This invitation was cancelled and cannot activate country access.');
  END IF;
  IF v_inv.status = 'activated' THEN
    SELECT sca.is_active, sca.assigned_role, sca.can_publish_public INTO v_existing_grant
    FROM public.studio_country_access sca WHERE sca.auth_user_id = v_caller_id AND UPPER(BTRIM(sca.country_code)) = v_cc LIMIT 1;
    IF FOUND AND v_existing_grant.is_active = TRUE THEN
      RETURN jsonb_build_object('success', TRUE, 'activated', FALSE, 'already_active', TRUE,
        'country_code', v_cc, 'assigned_role', v_existing_grant.assigned_role, 'can_publish_public', v_existing_grant.can_publish_public);
    END IF;
    RETURN jsonb_build_object('success', FALSE, 'activated', FALSE, 'error', 'ACCESS_REVOKED',
      'message', 'Your access for this country has been revoked and cannot be self-reactivated.');
  END IF;

  INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active, granted_by, notes)
  VALUES (v_caller_id, v_cc, v_inv.assigned_role, FALSE, TRUE, v_inv.invited_by, 'Activated after confirmed personal invitation')
  ON CONFLICT (auth_user_id, country_code) DO UPDATE SET
    assigned_role = EXCLUDED.assigned_role, can_publish_public = FALSE, is_active = TRUE,
    granted_by = EXCLUDED.granted_by, notes = EXCLUDED.notes, updated_at = v_now;

  UPDATE idemo_internal.studio_country_team_invitations
  SET status = 'activated', auth_user_id = v_caller_id, activated_at = v_now, updated_at = v_now
  WHERE id = v_inv.id;

  INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
  VALUES (v_caller_id, v_inv.assigned_role, 'STUDIO_COUNTRY_TEAM_INVITE_ACTIVATED', 'studio_country_access', v_cc, 'success',
    jsonb_build_object('country_code', v_cc, 'assigned_role', v_inv.assigned_role, 'can_publish_public', FALSE));

  RETURN jsonb_build_object('success', TRUE, 'activated', TRUE, 'status', 'active',
    'country_code', v_cc, 'assigned_role', v_inv.assigned_role, 'can_publish_public', FALSE);
END;
$$;

ALTER FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_activate_country_team_invitation_secure(TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.idemo_revoke_country_team_access_secure(
  p_country_code TEXT,
  p_auth_user_id UUID,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_reason TEXT := BTRIM(COALESCE(p_reason, ''));
  v_existing RECORD;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'FORBIDDEN');
  END IF;
  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;
  IF p_auth_user_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'INVALID_AUTH_USER_ID');
  END IF;
  IF v_reason = '' THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'REASON_REQUIRED');
  END IF;
  SELECT sca.id, sca.assigned_role, sca.is_active, sca.can_publish_public INTO v_existing
  FROM public.studio_country_access sca WHERE sca.auth_user_id = p_auth_user_id AND UPPER(BTRIM(sca.country_code)) = v_cc FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'revoked', FALSE, 'error', 'COUNTRY_ACCESS_NOT_FOUND');
  END IF;

  UPDATE public.studio_country_access
  SET is_active = FALSE, can_publish_public = FALSE,
      notes = LEFT(COALESCE(notes || ' | ', '') || 'REVOKED: ' || v_reason, 1000),
      updated_at = timezone('utc'::text, now())
  WHERE id = v_existing.id;

  INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
  VALUES (v_caller_id, 'super_admin', 'COUNTRY_TEAM_ACCESS_REVOKED', 'studio_country_access', v_cc, 'success',
    jsonb_build_object('country_code', v_cc, 'revoked_auth_user_id', p_auth_user_id, 'previous_role', v_existing.assigned_role, 'reason', v_reason));

  RETURN jsonb_build_object('success', TRUE, 'revoked', TRUE, 'country_code', v_cc, 'auth_user_id', p_auth_user_id, 'previous_role', v_existing.assigned_role);
END;
$$;

ALTER FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_revoke_country_team_access_secure(TEXT, UUID, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.idemo_apply_country_team_provisioning_secure(
  p_country_code TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_preview JSONB;
  v_member JSONB;
  v_email TEXT;
  v_role TEXT;
  v_notes TEXT;
  v_auth_uid UUID;
  v_existing_id UUID;
  v_created_count INT := 0;
  v_updated_count INT := 0;
  v_provisioned_roles JSONB := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'UNAUTHORIZED');
  END IF;
  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'FORBIDDEN');
  END IF;
  v_preview := public.idemo_preview_country_team_provisioning_secure(v_cc, p_payload);
  IF COALESCE((v_preview ->> 'success')::boolean, FALSE) = FALSE OR COALESCE((v_preview ->> 'valid')::boolean, FALSE) = FALSE THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', COALESCE(v_preview ->> 'error', 'TEAM_VALIDATION_FAILED'),
      'country_code', v_cc, 'blocking_errors', COALESCE(v_preview -> 'blocking_errors', '[]'::jsonb));
  END IF;
  IF COALESCE((v_preview ->> 'ready_to_apply')::boolean, FALSE) = FALSE THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'AUTH_INVITE_REQUIRED',
      'country_code', v_cc, 'invites_required_emails', COALESCE(v_preview -> 'invites_required_emails', '[]'::jsonb),
      'message', 'All team members must first be invited individually through Supabase Auth before country roles can be bound');
  END IF;

  FOR v_member IN SELECT value FROM jsonb_array_elements(p_payload -> 'members') LOOP
    v_email := LOWER(BTRIM(v_member ->> 'email'));
    v_role := LOWER(BTRIM(v_member ->> 'assignedRole'));
    v_notes := NULLIF(BTRIM(COALESCE(v_member ->> 'notes', '')), '');
    IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
      PERFORM 1 FROM idemo_internal.studio_country_team_invitations inv
      WHERE UPPER(BTRIM(inv.country_code)) = v_cc AND LOWER(BTRIM(inv.email)) = v_email AND inv.status = 'cancelled' FOR UPDATE;
      IF FOUND THEN RAISE EXCEPTION 'INVITATION_CANCELLED: Cancelled invitation for % in % cannot activate country-role access', v_email, v_cc; END IF;
    END IF;
    SELECT u.id INTO v_auth_uid FROM auth.users u
    WHERE LOWER(BTRIM(COALESCE(u.email, ''))) = v_email AND u.deleted_at IS NULL AND u.email_confirmed_at IS NOT NULL
      AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now())) LIMIT 1;
    IF v_auth_uid IS NULL THEN
      RAISE EXCEPTION 'IDENTITY_CONFIRMATION_REQUIRED: Confirmed individual auth identity required for % before activating country-role access', v_email;
    END IF;
    SELECT sca.id INTO v_existing_id FROM public.studio_country_access sca WHERE sca.auth_user_id = v_auth_uid AND UPPER(BTRIM(sca.country_code)) = v_cc FOR UPDATE;
    IF FOUND THEN
      UPDATE public.studio_country_access SET assigned_role = v_role, can_publish_public = FALSE, is_active = TRUE,
        granted_by = v_caller_id, notes = COALESCE(v_notes, notes), updated_at = timezone('utc'::text, now()) WHERE id = v_existing_id;
      v_updated_count := v_updated_count + 1;
    ELSE
      INSERT INTO public.studio_country_access (auth_user_id, country_code, assigned_role, can_publish_public, is_active, granted_by, notes)
      VALUES (v_auth_uid, v_cc, v_role, FALSE, TRUE, v_caller_id, COALESCE(v_notes, 'Provisioned via IDEMO-country-team-v1'));
      v_created_count := v_created_count + 1;
    END IF;
    IF to_regclass('idemo_internal.studio_country_team_invitations') IS NOT NULL THEN
      UPDATE idemo_internal.studio_country_team_invitations SET status = 'activated', auth_user_id = v_auth_uid,
        activated_at = timezone('utc'::text, now()), updated_at = timezone('utc'::text, now())
      WHERE UPPER(BTRIM(country_code)) = v_cc AND LOWER(BTRIM(email)) = v_email AND status = 'sent';
    END IF;
    v_provisioned_roles := v_provisioned_roles || jsonb_build_array(jsonb_build_object('auth_user_id', v_auth_uid, 'assigned_role', v_role, 'can_publish_public', FALSE));
  END LOOP;

  INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
  VALUES (v_caller_id, 'super_admin', 'COUNTRY_TEAM_PROVISIONED', 'studio_country_access', v_cc, 'success',
    jsonb_build_object('format', 'IDEMO-country-team-v1', 'country_code', v_cc, 'created', v_created_count, 'updated', v_updated_count,
      'default_publication_authority', FALSE, 'provisioned_roles', v_provisioned_roles));

  RETURN jsonb_build_object('success', TRUE, 'applied', TRUE, 'country_code', v_cc, 'created', v_created_count,
    'updated', v_updated_count, 'default_publication_authority', FALSE, 'provisioned_roles', v_provisioned_roles);
END;
$$;

ALTER FUNCTION public.idemo_apply_country_team_provisioning_secure(TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_apply_country_team_provisioning_secure(TEXT, JSONB) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_apply_country_team_provisioning_secure(TEXT, JSONB) TO authenticated, service_role;

-- Restore idemo_apply_country_draft_import_secure from 20261226020000_package_2a3b_draft_import_refinement.sql
CREATE OR REPLACE FUNCTION public.idemo_apply_country_draft_import_secure(
  p_country_code TEXT,
  p_payload JSONB,
  p_import_mode TEXT DEFAULT 'single_test'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_mode TEXT := LOWER(BTRIM(COALESCE(p_import_mode, 'single_test')));
  v_preview JSONB;
  v_country RECORD;
  v_batch_id TEXT := 'draft-import-' || to_char(timezone('utc'::text, now()), 'YYYYMMDDHH24MISS') || '-' || substr(gen_random_uuid()::text, 1, 8);
  v_item JSONB;
  v_key TEXT;
  v_sa_code TEXT;
  v_sa_id UUID;
  v_en JSONB;
  v_sr JSONB;
  v_merged_translations JSONB;
  v_existing RECORD;
  v_existing_meta JSONB;
  v_new_meta JSONB;
  v_preserved_image TEXT;
  v_preserved_media_approval JSONB;
  v_preserved_editorial_decision JSONB;
  v_duration_mins INT;
  v_duration_label TEXT;
  v_travel_mins INT;
  v_travel_origin TEXT;
  v_travel_label TEXT;
  v_coord_x DOUBLE PRECISION;
  v_coord_y DOUBLE PRECISION;
  v_moods TEXT[];
  v_is_roots BOOLEAN;
  v_roots_keys TEXT[] := ARRAY[]::TEXT[];
  v_merged_roots_keys TEXT[];
  v_roots_col_id TEXT;
  v_roots_col_slug TEXT;
  v_existing_col RECORD;
  v_created_count INT := 0;
  v_updated_count INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED'); END IF;
  IF NOT idemo_internal.user_is_super_admin(v_caller_id) THEN RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN'); END IF;
  v_preview := public.idemo_preview_country_draft_import_secure(v_cc, p_payload, v_mode);
  IF COALESCE((v_preview ->> 'success')::boolean, FALSE) IS NOT TRUE THEN RETURN v_preview; END IF;
  IF COALESCE((v_preview ->> 'valid')::boolean, FALSE) IS NOT TRUE THEN
    RETURN jsonb_build_object('success', FALSE, 'applied', FALSE, 'error', 'VALIDATION_FAILED', 'country_code', v_cc,
      'blocking_errors', v_preview -> 'blocking_errors', 'review_warnings', v_preview -> 'review_warnings');
  END IF;
  SELECT c.code, c.slug, c.name_en, COALESCE(c.config, '{}'::jsonb) AS config INTO v_country FROM public.countries c WHERE c.code = v_cc;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_payload -> 'recommendations') LOOP
    v_key := BTRIM(v_item ->> 'key');
    v_sa_code := BTRIM(v_item ->> 'serviceAreaId');
    SELECT sa.id INTO v_sa_id FROM public.service_areas sa WHERE sa.country_code = v_cc AND (sa.code = v_sa_code OR sa.id::text = v_sa_code) LIMIT 1;
    v_is_roots := (jsonb_typeof(v_item -> 'mandatoryRoots') = 'boolean' AND (v_item ->> 'mandatoryRoots')::boolean IS TRUE);
    IF v_is_roots THEN v_roots_keys := array_append(v_roots_keys, v_key); END IF;
    v_duration_mins := CASE WHEN (v_item ->> 'recommendedVisitDuration') ~ '^\d+$' THEN (v_item ->> 'recommendedVisitDuration')::int ELSE NULL END;
    v_duration_label := COALESCE(NULLIF(BTRIM(COALESCE(v_item ->> 'duration', '')), ''),
      CASE WHEN v_duration_mins IS NOT NULL AND v_duration_mins >= 60 AND (v_duration_mins % 60) = 0 THEN (v_duration_mins / 60)::text || CASE WHEN v_duration_mins = 60 THEN ' hour' ELSE ' hours' END
           WHEN v_duration_mins IS NOT NULL THEN v_duration_mins::text || ' min' ELSE '2 hours' END);
    v_travel_mins := CASE WHEN (v_item ->> 'travelTimeMinutes') ~ '^\d+$' THEN (v_item ->> 'travelTimeMinutes')::int ELSE NULL END;
    v_travel_origin := NULLIF(BTRIM(COALESCE(v_item ->> 'travelOrigin', '')), '');
    v_travel_label := COALESCE(NULLIF(BTRIM(COALESCE(v_item ->> 'travelTime', '')), ''),
      CASE WHEN v_travel_mins IS NOT NULL AND v_travel_origin IS NOT NULL THEN '~' || v_travel_mins::text || ' min from ' || v_travel_origin
           WHEN v_travel_mins IS NOT NULL THEN '~' || v_travel_mins::text || ' min' ELSE NULL END);
    v_coord_x := CASE WHEN (v_item ->> 'coordinateX') IS NOT NULL AND BTRIM(v_item ->> 'coordinateX') <> '' THEN (v_item ->> 'coordinateX')::double precision ELSE NULL END;
    v_coord_y := CASE WHEN (v_item ->> 'coordinateY') IS NOT NULL AND BTRIM(v_item ->> 'coordinateY') <> '' THEN (v_item ->> 'coordinateY')::double precision ELSE NULL END;
    IF v_item -> 'moods' IS NOT NULL AND jsonb_typeof(v_item -> 'moods') = 'array' THEN
      SELECT ARRAY(SELECT jsonb_array_elements_text(v_item -> 'moods')) INTO v_moods;
    ELSE v_moods := NULL; END IF;
    v_new_meta := jsonb_strip_nulls(jsonb_build_object(
      'mandatoryRoots', v_is_roots, 'pillar', NULLIF(UPPER(BTRIM(COALESCE(v_item ->> 'pillar', ''))), ''),
      'recommendedVisitDuration', v_duration_mins, 'travelOrigin', v_travel_origin,
      'seasonality', CASE WHEN LOWER(BTRIM(COALESCE(v_item ->> 'seasonality', ''))) = 'year-round' THEN 'all' ELSE NULLIF(BTRIM(COALESCE(v_item ->> 'seasonality', '')), '') END,
      'practicalInfo', CASE WHEN jsonb_typeof(v_item -> 'practicalInfo') = 'object' THEN v_item -> 'practicalInfo' ELSE NULL END,
      'website', NULLIF(BTRIM(COALESCE(v_item -> 'practicalInfo' ->> 'website', '')), ''),
      'energy', CASE WHEN jsonb_typeof(v_item -> 'energy') = 'number' THEN v_item -> 'energy' ELSE NULL END,
      'social', CASE WHEN jsonb_typeof(v_item -> 'social') = 'number' THEN v_item -> 'social' ELSE NULL END,
      'luxury', CASE WHEN jsonb_typeof(v_item -> 'luxury') = 'number' THEN v_item -> 'luxury' ELSE NULL END,
      'urbanity', CASE WHEN jsonb_typeof(v_item -> 'urbanity') = 'number' THEN v_item -> 'urbanity' ELSE NULL END,
      'nature', CASE WHEN jsonb_typeof(v_item -> 'nature') = 'number' THEN v_item -> 'nature' ELSE NULL END,
      'weatherDependency', CASE WHEN jsonb_typeof(v_item -> 'weatherDependency') = 'number' THEN v_item -> 'weatherDependency'
        WHEN NULLIF(BTRIM(COALESCE(v_item ->> 'weatherDependency', '')), '') IS NOT NULL THEN to_jsonb(BTRIM(v_item ->> 'weatherDependency')) ELSE NULL END,
      'budgetLevel', NULLIF(BTRIM(COALESCE(v_item ->> 'budgetLevel', '')), ''),
      'familySuitability', CASE WHEN jsonb_typeof(v_item -> 'familySuitability') = 'boolean' THEN v_item -> 'familySuitability' ELSE NULL END,
      'accessibility', CASE WHEN jsonb_typeof(v_item -> 'accessibility') = 'boolean' THEN v_item -> 'accessibility' ELSE NULL END,
      'premiumLevel', NULLIF(BTRIM(COALESCE(v_item ->> 'premiumLevel', '')), ''),
      'mediaReviewStatus', 'PENDING_HUMAN_MEDIA_APPROVAL',
      'draft_import', jsonb_build_object('format', 'IDEMO-country-draft-v1', 'batchId', v_batch_id, 'importedBy', v_caller_id,
        'importedAt', timezone('utc'::text, now()), 'humanityConnection', v_item -> 'humanityConnection', 'sources', v_item -> 'sources',
        'checkedOn', v_item -> 'checkedOn', 'editorialBrief', v_item -> 'editorialBrief',
        'reviewWarnings', COALESCE(v_item -> 'reviewWarnings', '[]'::jsonb), 'mediaCandidates', COALESCE(v_item -> 'media', '[]'::jsonb))
    ));
    SELECT r.id, r.country_code, r.is_published, r.image_url, r.metadata, r.translations INTO v_existing FROM public.recommendations r WHERE r.source_id = v_key FOR UPDATE;
    IF FOUND THEN
      IF v_existing.is_published = TRUE THEN RAISE EXCEPTION 'PUBLISHED_RECORD_PROTECTED: Cannot overwrite published recommendation %', v_key; END IF;
      IF UPPER(BTRIM(COALESCE(v_existing.country_code, ''))) <> v_cc THEN RAISE EXCEPTION 'CROSS_COUNTRY_KEY_COLLISION: Key % belongs to %', v_key, v_existing.country_code; END IF;
      v_merged_translations := COALESCE(v_existing.translations, '{}'::jsonb) || COALESCE(v_item -> 'translations', '{}'::jsonb);
      v_en := COALESCE(v_merged_translations -> 'en', '{}'::jsonb); v_sr := COALESCE(v_merged_translations -> 'sr', '{}'::jsonb);
      v_existing_meta := COALESCE(v_existing.metadata, '{}'::jsonb); v_preserved_image := v_existing.image_url;
      v_preserved_media_approval := v_existing_meta -> 'mediaApproval'; v_preserved_editorial_decision := v_existing_meta -> 'editorialDecision';
      IF v_preserved_media_approval IS NOT NULL THEN
        v_new_meta := v_new_meta || jsonb_build_object('mediaApproval', v_preserved_media_approval, 'mediaReviewStatus', COALESCE(v_existing_meta ->> 'mediaReviewStatus', 'HUMAN_APPROVED'));
      END IF;
      IF v_preserved_editorial_decision IS NOT NULL THEN v_new_meta := v_new_meta || jsonb_build_object('editorialDecision', v_preserved_editorial_decision); END IF;
      UPDATE public.recommendations SET service_area_id = v_sa_id, title_en = BTRIM(v_en ->> 'title'),
        title_sr = COALESCE(NULLIF(BTRIM(COALESCE(v_sr ->> 'title', '')), ''), BTRIM(v_en ->> 'title')), category = BTRIM(v_item ->> 'category'),
        short_description_en = BTRIM(v_en ->> 'shortDescription'), short_description_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'shortDescription', '')), ''),
        long_description_en = NULLIF(BTRIM(COALESCE(v_en ->> 'longDescription', '')), ''), long_description_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'longDescription', '')), ''),
        image_url = v_preserved_image, duration = v_duration_label, travel_time = v_travel_label, travel_time_minutes = v_travel_mins,
        location_en = NULLIF(BTRIM(COALESCE(v_en ->> 'location', '')), ''), location_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'location', '')), ''),
        estimated_cost = NULLIF(BTRIM(COALESCE(v_item ->> 'estimatedCost', '')), ''), preferred_transport = NULLIF(BTRIM(COALESCE(v_item ->> 'preferredTransport', '')), ''),
        latitude = (v_item -> 'coordinates' ->> 'lat')::double precision, longitude = (v_item -> 'coordinates' ->> 'lng')::double precision,
        best_time_to_visit_en = NULLIF(BTRIM(COALESCE(v_en ->> 'bestTimeToVisit', '')), ''), best_time_to_visit_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'bestTimeToVisit', '')), ''),
        insider_tip_en = NULLIF(BTRIM(COALESCE(v_en ->> 'insiderTip', '')), ''), insider_tip_sr = NULLIF(BTRIM(COALESCE(v_sr ->> 'insiderTip', '')), ''),
        moods = COALESCE(v_moods, moods), coordinate_x = COALESCE(v_coord_x, coordinate_x), coordinate_y = COALESCE(v_coord_y, coordinate_y),
        metadata = v_existing_meta || v_new_meta, translations = v_merged_translations, is_published = FALSE WHERE id = v_existing.id;
      v_updated_count := v_updated_count + 1;
    ELSE
      v_merged_translations := COALESCE(v_item -> 'translations', '{}'::jsonb);
      v_en := COALESCE(v_merged_translations -> 'en', '{}'::jsonb); v_sr := COALESCE(v_merged_translations -> 'sr', '{}'::jsonb);
      INSERT INTO public.recommendations (source_id, country_code, service_area_id, title_en, title_sr, category, short_description_en, short_description_sr,
        long_description_en, long_description_sr, image_url, duration, travel_time, travel_time_minutes, location_en, location_sr, estimated_cost,
        preferred_transport, latitude, longitude, best_time_to_visit_en, best_time_to_visit_sr, insider_tip_en, insider_tip_sr, moods,
        coordinate_x, coordinate_y, metadata, translations, is_published)
      VALUES (v_key, v_cc, v_sa_id, BTRIM(v_en ->> 'title'), COALESCE(NULLIF(BTRIM(COALESCE(v_sr ->> 'title', '')), ''), BTRIM(v_en ->> 'title')),
        BTRIM(v_item ->> 'category'), BTRIM(v_en ->> 'shortDescription'), NULLIF(BTRIM(COALESCE(v_sr ->> 'shortDescription', '')), ''),
        NULLIF(BTRIM(COALESCE(v_en ->> 'longDescription', '')), ''), NULLIF(BTRIM(COALESCE(v_sr ->> 'longDescription', '')), ''), NULL,
        v_duration_label, v_travel_label, v_travel_mins, NULLIF(BTRIM(COALESCE(v_en ->> 'location', '')), ''), NULLIF(BTRIM(COALESCE(v_sr ->> 'location', '')), ''),
        NULLIF(BTRIM(COALESCE(v_item ->> 'estimatedCost', '')), ''), NULLIF(BTRIM(COALESCE(v_item ->> 'preferredTransport', '')), ''),
        (v_item -> 'coordinates' ->> 'lat')::double precision, (v_item -> 'coordinates' ->> 'lng')::double precision,
        NULLIF(BTRIM(COALESCE(v_en ->> 'bestTimeToVisit', '')), ''), NULLIF(BTRIM(COALESCE(v_sr ->> 'bestTimeToVisit', '')), ''),
        NULLIF(BTRIM(COALESCE(v_en ->> 'insiderTip', '')), ''), NULLIF(BTRIM(COALESCE(v_sr ->> 'insiderTip', '')), ''),
        v_moods, v_coord_x, v_coord_y, v_new_meta, v_merged_translations, FALSE);
      v_created_count := v_created_count + 1;
    END IF;
  END LOOP;

  SELECT COALESCE(ARRAY(SELECT DISTINCT r.source_id FROM public.recommendations r
    WHERE UPPER(BTRIM(r.country_code)) = v_cc AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
      AND r.source_id ~ ('^' || v_cc || '-[A-Za-z0-9_-]+$') ORDER BY r.source_id ASC), ARRAY[]::TEXT[]) INTO v_merged_roots_keys;
  IF v_mode = 'full_30' AND cardinality(v_merged_roots_keys) <> 5 THEN
    RAISE EXCEPTION 'ROOTS_INTEGRITY_VIOLATION: EC-%-ROOTS must contain exactly 5 distinct mandatory ROOTS keys for %, found %', v_cc, v_cc, cardinality(v_merged_roots_keys);
  END IF;
  IF cardinality(v_merged_roots_keys) > 5 THEN
    RAISE EXCEPTION 'ROOTS_INTEGRITY_VIOLATION: EC-%-ROOTS cannot exceed 5 distinct mandatory ROOTS keys for %, found %', v_cc, v_cc, cardinality(v_merged_roots_keys);
  END IF;
  v_roots_col_id := 'EC-' || v_cc || '-ROOTS'; v_roots_col_slug := LOWER(v_cc) || '-roots-foundations';
  SELECT ec.id, ec.country_code, ec.is_published, ec.hero_image, ec.recommendation_ids INTO v_existing_col FROM public.editorial_collections ec WHERE ec.id = v_roots_col_id FOR UPDATE;
  IF cardinality(v_merged_roots_keys) > 0 OR v_existing_col.id IS NOT NULL THEN
    INSERT INTO public.editorial_pillars (code, sort_order, translations, is_active) VALUES ('roots', 10, '{"en":{"label":"Roots"}}'::jsonb, TRUE) ON CONFLICT (code) DO NOTHING;
    IF v_existing_col.id IS NOT NULL THEN
      IF UPPER(BTRIM(COALESCE(v_existing_col.country_code, ''))) <> v_cc THEN RAISE EXCEPTION 'CROSS_COUNTRY_COLLECTION_COLLISION: Collection % belongs to %', v_roots_col_id, v_existing_col.country_code; END IF;
      IF v_existing_col.is_published = TRUE AND v_existing_col.recommendation_ids IS DISTINCT FROM v_merged_roots_keys THEN RAISE EXCEPTION 'PUBLISHED_COLLECTION_PROTECTED: Cannot overwrite published collection %', v_roots_col_id; END IF;
      IF v_existing_col.is_published = FALSE THEN
        UPDATE public.editorial_collections SET recommendation_ids = v_merged_roots_keys, is_published = FALSE, updated_at = timezone('utc'::text, now()) WHERE id = v_roots_col_id;
      END IF;
    ELSE
      INSERT INTO public.editorial_collections (id, country_code, slug, category, presentation_mode, sort_order, hero_image, recommendation_ids, translations, is_published)
      VALUES (v_roots_col_id, v_cc, v_roots_col_slug, 'Heritage & Roots', 'curated_selection', 10,
        COALESCE(NULLIF(BTRIM(COALESCE(v_country.config ->> 'wheelImage', '')), ''), '/assets/countries/serbia.jpg'), v_merged_roots_keys,
        jsonb_build_object('en', jsonb_build_object('title', v_country.name_en || ' Roots — Foundational Heritage',
          'subtitle', 'Draft ROOTS editorial collection (pending curation & human media approval)',
          'introduction', 'Auto-linked draft ROOTS collection generated from IDEMO-country-draft-v1 import.')), FALSE);
    END IF;
    INSERT INTO public.editorial_collection_pillars (collection_id, pillar_code) VALUES (v_roots_col_id, 'roots') ON CONFLICT (collection_id, pillar_code) DO NOTHING;
  ELSE v_roots_col_id := NULL; END IF;

  INSERT INTO public.audit_logs (actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata)
  VALUES (v_caller_id, 'super_admin', 'COUNTRY_DRAFT_IMPORT_APPLIED', 'country', v_cc, 'success',
    jsonb_build_object('format', 'IDEMO-country-draft-v1', 'batch_id', v_batch_id, 'import_mode', v_mode, 'created', v_created_count,
      'updated', v_updated_count, 'roots_collection_id', v_roots_col_id, 'roots_keys', COALESCE(v_merged_roots_keys, v_roots_keys)));

  RETURN jsonb_build_object('success', TRUE, 'applied', TRUE, 'country_code', v_cc, 'import_mode', v_mode, 'batch_id', v_batch_id,
    'created', v_created_count, 'updated', v_updated_count, 'roots_collection_id', v_roots_col_id, 'review_warnings', v_preview -> 'review_warnings');
END;
$$;

ALTER FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_apply_country_draft_import_secure(TEXT, JSONB, TEXT) TO authenticated, service_role;

DROP FUNCTION IF EXISTS idemo_internal.country_audit_resource_uuid(TEXT);

COMMIT;
