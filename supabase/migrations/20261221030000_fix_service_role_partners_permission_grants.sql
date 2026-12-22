-- ============================================================================
-- IDEMO — MINIMAL LEAST-PRIVILEGE SERVICE_ROLE GRANTS FOR STUDIO PARTNER PERMISSIONS
-- Migration: 20261221030000_fix_service_role_partners_permission_grants.sql
--
-- ROOT CAUSE:
--   1. 20260712000000_phase1_foundation.sql executed:
--        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC;
--      and granted SELECT, UPDATE on public.partners only to `authenticated`.
--   2. 20261206140000_made_in_serbia_canonical_schema_and_rls.sql granted only:
--        GRANT SELECT ON public.partners TO service_role;
--      leaving `service_role` with NO UPDATE privilege on public.partners.
--   3. Even though `service_role` has BYPASSRLS, PostgreSQL strictly enforces
--      table/column-level SQL privileges. Both authenticated Studio Admin Edge
--      Functions (`partner_privileges` and `private_escapes`) therefore failed
--      with PostgreSQL 42501: "permission denied for table partners".
--
-- SECURITY INVARIANTS PRESERVED:
--   - RLS remains ENABLED on public.partners (no policy weakened or removed).
--   - ZERO new privileges granted to `anon`, `authenticated`, or `PUBLIC`.
--   - Column-scoped UPDATE grant on public.partners restricted STRICTLY to
--     `(can_publish_privileges, can_publish_private_escapes)` for `service_role`.
--   - Applies uniformly to all countries (RS, ME, HR, HU); does not mutate any
--     partner row or permission flag.
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('public.partners') IS NOT NULL THEN
    -- Confirm RLS remains strictly enforced on public.partners
    ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;

    -- Least-privilege server-side grants for authenticated Admin Edge Functions
    GRANT SELECT ON public.partners TO service_role;
    GRANT UPDATE (can_publish_privileges, can_publish_private_escapes)
      ON public.partners TO service_role;
  END IF;

  -- Ensure Studio Admin Edge Functions can authoritatively verify studio_users
  -- role and country scope without silent fallback
  IF to_regclass('public.studio_users') IS NOT NULL THEN
    GRANT SELECT ON public.studio_users TO service_role;
  END IF;

  -- Ensure Studio Admin Edge Functions can record immutable audit_logs entries
  IF to_regclass('public.audit_logs') IS NOT NULL THEN
    GRANT SELECT, INSERT ON public.audit_logs TO service_role;
  END IF;
END
$$;

-- Ask PostgREST to reload schema/privilege metadata immediately
NOTIFY pgrst, 'reload schema';
