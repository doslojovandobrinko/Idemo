-- =============================================================================
-- IDEMO STUDIO ONBOARDING — DYNAMIC COUNTRY SSOT & HARDENING MIGRATION
-- Migration: 20261213020000_studio_onboarding_dynamic_countries_hardening.sql
-- Governance: Principles 26, 29, 36 (SSOT), 38, 39 & SECURITY_MODEL.md
--
-- Notes:
--   - Separate, additive, idempotent corrective migration.
--   - Does NOT modify 20261213010000_studio_shared_onboarding_option_b.sql.
--   - Does NOT touch auth.users, existing activated Studio accounts, or the
--     existing IDEMO Serbia Super Admin credentials, privileges, or metadata.
--   - Replaces hardcoded 4-country CHECK constraints on studio_onboarding_requests
--     with dynamic validation against public.countries (SSOT), enabling any
--     future eligible country (e.g., SI, CZ) without future onboarding migrations.
--   - Rejects invalid or SUSPENDED countries at the database layer.
--   - Explicitly revokes direct client mutations on studio_onboarding_requests.
-- =============================================================================

BEGIN;

-- 1. Drop legacy hardcoded country CHECK constraints and replacement format constraints by exact name (idempotent)
--    Preserves all role and status CHECK constraints untouched.
ALTER TABLE public.studio_onboarding_requests
  DROP CONSTRAINT IF EXISTS studio_onboarding_requests_assigned_country_code_check,
  DROP CONSTRAINT IF EXISTS studio_onboarding_requests_requested_country_code_check,
  DROP CONSTRAINT IF EXISTS chk_studio_onboarding_requested_country_format,
  DROP CONSTRAINT IF EXISTS chk_studio_onboarding_assigned_country_format;

-- 2. Add future-proof uppercase ISO / 'ALL' format constraints (no hardcoded country list)
ALTER TABLE public.studio_onboarding_requests
  ADD CONSTRAINT chk_studio_onboarding_requested_country_format
  CHECK (
    requested_country_code = 'ALL'
    OR requested_country_code ~ '^[A-Z]{2,8}$'
  );

ALTER TABLE public.studio_onboarding_requests
  ADD CONSTRAINT chk_studio_onboarding_assigned_country_format
  CHECK (
    assigned_country_code IS NULL
    OR assigned_country_code = 'ALL'
    OR assigned_country_code ~ '^[A-Z]{2,8}$'
  );

-- 3. Dynamic trigger validating requested/assigned country codes against public.countries (SSOT)
CREATE OR REPLACE FUNCTION public.validate_studio_onboarding_country_scope()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eligible BOOLEAN;
BEGIN
  NEW.requested_country_code := UPPER(TRIM(COALESCE(NEW.requested_country_code, '')));

  IF NEW.requested_country_code = '' THEN
    RAISE EXCEPTION 'requested_country_code cannot be empty'
      USING ERRCODE = '22023';
  END IF;

  IF TG_OP = 'INSERT' OR NEW.requested_country_code IS DISTINCT FROM OLD.requested_country_code THEN
    IF NEW.requested_country_code <> 'ALL' THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.countries c
        WHERE c.code = NEW.requested_country_code
          AND c.public_launch_status IN ('LIVE', 'STUDIO_DRAFT', 'PLANNED')
      ) INTO v_eligible;

      IF NOT v_eligible THEN
        RAISE EXCEPTION 'Country code % is not an eligible active country in public.countries', NEW.requested_country_code
          USING ERRCODE = '23503';
      END IF;
    END IF;
  END IF;

  IF NEW.assigned_country_code IS NOT NULL THEN
    NEW.assigned_country_code := UPPER(TRIM(NEW.assigned_country_code));

    IF TG_OP = 'INSERT'
       OR NEW.assigned_country_code IS DISTINCT FROM OLD.assigned_country_code
       OR (NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved')
    THEN
      IF NEW.assigned_country_code <> 'ALL' THEN
        SELECT EXISTS (
          SELECT 1
          FROM public.countries c
          WHERE c.code = NEW.assigned_country_code
            AND c.public_launch_status IN ('LIVE', 'STUDIO_DRAFT', 'PLANNED')
        ) INTO v_eligible;

        IF NOT v_eligible THEN
          RAISE EXCEPTION 'Assigned country code % is not an eligible active country in public.countries', NEW.assigned_country_code
            USING ERRCODE = '23503';
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_studio_onboarding_country_scope
  ON public.studio_onboarding_requests;

CREATE TRIGGER trg_validate_studio_onboarding_country_scope
  BEFORE INSERT OR UPDATE ON public.studio_onboarding_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_studio_onboarding_country_scope();

-- 4. Defense-in-depth privilege hardening (all writes exclusively via service_role Edge Function)
REVOKE INSERT, UPDATE, DELETE ON public.studio_onboarding_requests FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.studio_onboarding_rate_limits FROM PUBLIC, anon, authenticated;

COMMIT;
