-- =============================================================================
-- IDEMO STUDIO ONBOARDING — TABLES, SERVICE_ROLE GRANTS & SCHEMA CACHE FIX
-- Migration: 20261214010000_fix_studio_onboarding_tables_and_service_role_grants.sql
-- Governance: Principles 26, 29, 36 (SSOT), 38, 39 & SECURITY_MODEL.md
--
-- Purpose:
--   Resolves "Rate-limit verification is currently unavailable" (503
--   RATE_LIMIT_UNAVAILABLE) in the studio_onboarding Edge Function for all
--   Studio roles & countries by:
--     1. Idempotently ensuring public.studio_onboarding_requests and
--        public.studio_onboarding_rate_limits exist with the dynamic country
--        validation trigger from 20261213020000.
--     2. Explicitly granting service_role access on both tables (plus
--        studio_country_access and countries) after revoking direct access
--        from PUBLIC, anon, and authenticated.
--     3. Triggering PostgREST schema cache reload (NOTIFY pgrst, 'reload schema').
--   Zero changes to existing Studio accounts, Partner accounts, or Visitor data.
-- =============================================================================

BEGIN;

-- 1. Ensure studio_onboarding_requests exists (idempotent)
CREATE TABLE IF NOT EXISTS public.studio_onboarding_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  requested_role VARCHAR(40) NOT NULL
    CHECK (requested_role IN ('super_admin', 'editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager')),
  requested_country_code VARCHAR(8) NOT NULL DEFAULT 'ALL',
  assigned_role VARCHAR(40)
    CHECK (assigned_role IS NULL OR assigned_role IN ('super_admin', 'editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager')),
  assigned_country_code VARCHAR(8),
  can_publish_public BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(32) NOT NULL DEFAULT 'pending_approval'
    CHECK (status IN ('pending_approval', 'approved', 'rejected', 'revoked')),
  reviewer_note TEXT,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_onboarding_requests_status
  ON public.studio_onboarding_requests (status, created_at DESC);

ALTER TABLE public.studio_onboarding_requests ENABLE ROW LEVEL SECURITY;

-- Replace any legacy hardcoded country CHECK constraints with dynamic format checks
ALTER TABLE public.studio_onboarding_requests
  DROP CONSTRAINT IF EXISTS studio_onboarding_requests_assigned_country_code_check,
  DROP CONSTRAINT IF EXISTS studio_onboarding_requests_requested_country_code_check,
  DROP CONSTRAINT IF EXISTS chk_studio_onboarding_requested_country_format,
  DROP CONSTRAINT IF EXISTS chk_studio_onboarding_assigned_country_format;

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

-- Dynamic trigger validating requested/assigned countries against public.countries (SSOT)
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

DROP POLICY IF EXISTS studio_onboarding_requests_super_admin_select ON public.studio_onboarding_requests;
CREATE POLICY studio_onboarding_requests_super_admin_select
  ON public.studio_onboarding_requests
  FOR SELECT
  TO authenticated
  USING (public.idemo_is_super_admin());

-- 2. Ensure studio_onboarding_rate_limits exists (idempotent)
CREATE TABLE IF NOT EXISTS public.studio_onboarding_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.studio_onboarding_rate_limits ENABLE ROW LEVEL SECURITY;

-- 3. Strict client revocations + explicit service_role grants for studio_onboarding Edge Function
REVOKE INSERT, UPDATE, DELETE ON public.studio_onboarding_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.studio_onboarding_requests TO service_role;

REVOKE ALL ON public.studio_onboarding_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.studio_onboarding_rate_limits TO service_role;

DO $$
BEGIN
  IF to_regclass('public.studio_country_access') IS NOT NULL THEN
    GRANT ALL ON public.studio_country_access TO service_role;
  END IF;
  IF to_regclass('public.countries') IS NOT NULL THEN
    GRANT SELECT ON public.countries TO service_role;
  END IF;
  IF to_regclass('public.audit_logs') IS NOT NULL THEN
    GRANT INSERT, SELECT ON public.audit_logs TO service_role;
  END IF;
END $$;

COMMIT;

-- 4. Force PostgREST to reload its schema cache immediately
NOTIFY pgrst, 'reload schema';
