-- ============================================================================
-- IDEMO — UNIVERSAL PARTNER TEMPLATE NAMING: NON-DESTRUCTIVE CONTAINMENT
-- Companion File: supabase/migrations/rollbacks/20261229030000_universal_partner_template_containment.sql
-- Governance: Version 1.3 (Authoritative & Binding) — Principles 36, 38, 39, 41
--
-- RECONSTRUCTION NOTICE:
--   Controlled local replacement reconstruction authorized by the Creator.
--   Prohibited from remote execution until remote migration history and
--   compatibility are separately verified.
--
-- SAFETY INVARIANTS:
--   1. Strictly NON-DESTRUCTIVE emergency containment script.
--   2. NEVER deletes partners, sessions, inquiries, or audit logs.
--   3. NEVER drops constraints, functions, or triggers.
--   4. NEVER restores legacy bare 'IDEMO' alias ('IDEMO-RS' remains permanent).
--   5. Disables country partner onboarding flags and revokes ONLY onboarding
--      template sessions while leaving ALL individual partner accounts and
--      individual partner sessions 100% untouched.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::TEXT, pg_catalog.now());
  v_disabled_countries INTEGER := 0;
  v_revoked_template_sessions INTEGER := 0;
BEGIN
  -- 1. Disable partner onboarding flags across countries (safe non-destructive toggle)
  UPDATE public.countries
  SET
    partner_onboarding_enabled = FALSE,
    updated_at = v_now
  WHERE partner_onboarding_enabled IS TRUE;
  GET DIAGNOSTICS v_disabled_countries = ROW_COUNT;

  -- 2. Increment credential_version ONLY on onboarding template accounts
  UPDATE public.partners
  SET credential_version = credential_version + 1
  WHERE is_onboarding_template IS TRUE;

  -- 3. Revoke ONLY active onboarding template sessions (ZERO individual sessions touched)
  UPDATE public.partner_sessions s
  SET revoked_at = v_now
  FROM public.partners p
  WHERE s.partner_id = p.id
    AND p.is_onboarding_template IS TRUE
    AND s.revoked_at IS NULL;
  GET DIAGNOSTICS v_revoked_template_sessions = ROW_COUNT;

  -- 4. Emit immutable credential-free audit log
  INSERT INTO public.audit_logs (
    actor_auth_user_id,
    actor_role,
    action,
    resource_type,
    resource_id,
    result,
    safe_metadata
  ) VALUES (
    auth.uid(),
    'system_containment',
    'UNIVERSAL_TEMPLATE_NAMING_CONTAINMENT_EXECUTED',
    'partner_onboarding',
    'a0000000-0000-0000-0000-000000000099'::UUID,
    'success',
    pg_catalog.jsonb_build_object(
      'disabled_countries_count', v_disabled_countries,
      'revoked_template_sessions_count', v_revoked_template_sessions,
      'individual_partner_sessions_touched', 0,
      'legacy_idemo_alias_restored', FALSE,
      'non_destructive', TRUE
    )
  );
END $$;

COMMIT;
