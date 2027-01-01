-- ============================================================================
-- IDEMO — STAGE P2.1 NON-DESTRUCTIVE EMERGENCY ONBOARDING DISABLE ARTIFACT
-- File: supabase/migrations/rollbacks/20261229010000_stage_p2_1_partner_onboarding_emergency_disable.sql
-- Governance Version: 1.3 (Authoritative & Binding)
--
-- Purpose:
--   Emergency containment script for Stage P2.1 universal partner onboarding.
--   Immediately halts all new template-based partner onboarding and invalidates
--   all active onboarding template sessions globally WITHOUT destroying any
--   production business data or restoring legacy defective onboarding behavior.
--
-- Guarantees:
--   - Disables countries.partner_onboarding_enabled across ALL countries.
--   - Invalidates ALL active onboarding template sessions and increments
--     credential_version ONLY on is_onboarding_template = TRUE rows.
--   - Preserves ALL individual partner accounts (is_onboarding_template = FALSE).
--   - Preserves ALL individual personal partner sessions.
--   - Preserves ALL partner country_code ownership records.
--   - Preserves ALL Partner Passport drafts and approved profiles.
--   - Preserves ALL audit_logs history and partner_onboarding_idempotency records.
--   - Preserves ALL existing public_launch_status country activations.
--   - NEVER drops tables/columns, NEVER restores legacy template cloning in
--     change_partner_pin_secure, and NEVER restores hardcoded PINs.
-- ============================================================================

BEGIN;

-- 1. Disable partner onboarding globally across all countries
--    (AFTER UPDATE trigger trg_z_countries_revoke_templates_on_disable also fires
--     for every previously enabled country; public_launch_status untouched)
UPDATE public.countries
SET partner_onboarding_enabled = FALSE
WHERE partner_onboarding_enabled IS DISTINCT FROM FALSE;

-- 2. Belt-and-suspenders: revoke ALL unrevoked onboarding template sessions
--    and bump credential_version ONLY on onboarding template rows whose
--    sessions were still unrevoked (preserving individual partner sessions)
UPDATE public.partners
SET credential_version = credential_version + 1
WHERE is_onboarding_template IS TRUE
  AND EXISTS (
    SELECT 1
    FROM public.partner_sessions s
    WHERE s.partner_id = public.partners.id
      AND s.revoked_at IS NULL
  );

UPDATE public.partner_sessions s
SET revoked_at = timezone('utc'::TEXT, pg_catalog.now())
FROM public.partners p
WHERE s.partner_id = p.id
  AND p.is_onboarding_template IS TRUE
  AND s.revoked_at IS NULL;

-- 3. Post-disable invariant verification
DO $$
DECLARE
  v_still_enabled INT;
  v_active_tpl_sessions INT;
BEGIN
  SELECT COUNT(*) INTO v_still_enabled
  FROM public.countries
  WHERE partner_onboarding_enabled IS TRUE;

  IF v_still_enabled > 0 THEN
    RAISE EXCEPTION 'EMERGENCY_DISABLE_VERIFICATION_FAILED: % country row(s) still have partner_onboarding_enabled = TRUE.', v_still_enabled;
  END IF;

  SELECT COUNT(*) INTO v_active_tpl_sessions
  FROM public.partner_sessions s
  JOIN public.partners p ON p.id = s.partner_id
  WHERE p.is_onboarding_template IS TRUE
    AND s.revoked_at IS NULL;

  IF v_active_tpl_sessions > 0 THEN
    RAISE EXCEPTION 'EMERGENCY_DISABLE_VERIFICATION_FAILED: % onboarding template session(s) remain unrevoked.', v_active_tpl_sessions;
  END IF;
END $$;

COMMIT;
