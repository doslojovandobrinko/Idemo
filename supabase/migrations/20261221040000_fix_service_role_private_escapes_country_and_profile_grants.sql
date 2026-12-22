-- ============================================================================
-- IDEMO — MINIMAL LEAST-PRIVILEGE SERVICE_ROLE GRANTS FOR PRIVATE ESCAPES
-- Migration: 20261221040000_fix_service_role_private_escapes_country_and_profile_grants.sql
--
-- ROOT CAUSE:
--   1. 20261214010000 granted only `SELECT ON public.countries TO service_role`,
--      omitting column-scoped `UPDATE (private_escapes_enabled)` required by
--      Studio SuperAdmin's `POST /private_escapes/admin/toggle-country-activation`.
--   2. `public.partner_profile_content` had no explicit `GRANT SELECT TO service_role`,
--      which `private_escapes` Edge Function requires to verify
--      `hospitality_verification_status`, `hospitality_profile_published`, and
--      `review_status`/`intro_published` across RS, ME, HR, and HU.
--
-- SECURITY INVARIANTS PRESERVED:
--   - RLS remains ENABLED on `public.countries` and `public.partner_profile_content`.
--   - ZERO new privileges granted to `PUBLIC`, `anon`, or `authenticated`.
--   - Column-scoped UPDATE on `public.countries` restricted STRICTLY to
--     `(private_escapes_enabled)` for `service_role`.
--   - Does NOT activate Private Escapes for any country (keeps `false`).
--   - Does NOT mutate any partner, country, or profile row.
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('public.countries') IS NOT NULL THEN
    ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;

    GRANT SELECT ON public.countries TO service_role;
    GRANT UPDATE (private_escapes_enabled)
      ON public.countries TO service_role;
  END IF;

  IF to_regclass('public.partner_profile_content') IS NOT NULL THEN
    ALTER TABLE public.partner_profile_content ENABLE ROW LEVEL SECURITY;

    GRANT SELECT ON public.partner_profile_content TO service_role;
  END IF;
END
$$;

-- Ask PostgREST to reload schema/privilege metadata immediately
NOTIFY pgrst, 'reload schema';
