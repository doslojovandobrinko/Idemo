-- ============================================================================
-- IDEMO — STAGE P2.4: STUDIO PARTNER PROVISIONING NON-DESTRUCTIVE CONTAINMENT
-- Companion File: supabase/migrations/rollbacks/20261229040000_studio_partner_provisioning_containment.sql
-- Governance: Version 1.3 (Authoritative & Binding) — Principles 36, 38, 39, 41
--
-- SAFETY INVARIANTS:
--   1. Strictly NON-DESTRUCTIVE emergency containment script.
--   2. ZERO DELETE, ZERO DROP, ZERO CASCADE, ZERO TRUNCATE.
--   3. Preserves all already-provisioned partners, partner sessions, inquiries,
--      idempotency ledger records, and audit logs untouched.
--   4. Halts new Studio manual partner provisioning by revoking EXECUTE on
--      `public.admin_provision_partner_secure` from `authenticated`, and records
--      an immutable credential-free audit log entry.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF pg_catalog.to_regprocedure('public.admin_provision_partner_secure(text, text, text, text, jsonb, uuid)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.admin_provision_partner_secure(TEXT, TEXT, TEXT, TEXT, JSONB, UUID)
      FROM PUBLIC, anon, authenticated, service_role;
  END IF;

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
    'STUDIO_PARTNER_PROVISIONING_CONTAINMENT_EXECUTED',
    'partners',
    '00000000-0000-0000-0000-000000000000'::UUID,
    'success',
    pg_catalog.jsonb_build_object(
      'rpc_revoked', 'public.admin_provision_partner_secure',
      'non_destructive', TRUE,
      'partners_deleted', 0,
      'idempotency_rows_deleted', 0
    )
  );
END $$;

COMMIT;
