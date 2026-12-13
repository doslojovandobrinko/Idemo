-- =============================================================================
-- IDEMO STUDIO SHARED INITIAL ONBOARDING & SUPER ADMIN APPROVAL (OPTION B)
-- Migration: 20261213010000_studio_shared_onboarding_option_b.sql
-- Governance: Principles 29, 36, 38, 39 & SECURITY_MODEL.md
--
-- Notes:
--   - Additive, idempotent migration. Zero changes to existing Studio accounts
--     (e.g. office@idemo.group) or existing Visitor / Partner tables.
--   - New Studio operators sign in once with shared server-verified initial
--     credentials, set their own personal email + password, and enter
--     'pending_approval' with NO app_metadata.role until Super Admin approves.
--   - RLS enabled with deny-all default for anon/authenticated (managed via
--     service_role inside studio_onboarding Edge Function).
-- =============================================================================

BEGIN;

-- 1. Studio onboarding requests ledger (audit-backed, human-approved)
CREATE TABLE IF NOT EXISTS public.studio_onboarding_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  requested_role VARCHAR(40) NOT NULL
    CHECK (requested_role IN ('super_admin', 'editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager')),
  requested_country_code VARCHAR(8) NOT NULL DEFAULT 'ALL'
    CHECK (requested_country_code IN ('ALL', 'RS', 'ME', 'HR', 'HU')),
  assigned_role VARCHAR(40)
    CHECK (assigned_role IS NULL OR assigned_role IN ('super_admin', 'editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager')),
  assigned_country_code VARCHAR(8)
    CHECK (assigned_country_code IS NULL OR assigned_country_code IN ('ALL', 'RS', 'ME', 'HR', 'HU')),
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

-- Deny direct public/authenticated mutations; Super Admin may read via RLS if needed
DROP POLICY IF EXISTS studio_onboarding_requests_super_admin_select ON public.studio_onboarding_requests;
CREATE POLICY studio_onboarding_requests_super_admin_select
  ON public.studio_onboarding_requests
  FOR SELECT
  TO authenticated
  USING (public.idemo_is_super_admin());

-- 2. Durable server-side brute-force protection for shared initial Studio entry
CREATE TABLE IF NOT EXISTS public.studio_onboarding_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.studio_onboarding_rate_limits ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke direct client access to rate-limit table (service_role only)
REVOKE ALL ON public.studio_onboarding_rate_limits FROM PUBLIC, anon, authenticated;

COMMIT;
