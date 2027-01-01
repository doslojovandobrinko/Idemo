-- ============================================================================
-- IDEMO — CREATOR-EXCLUSIVE READ-ONLY PARTNER ONBOARDING STATUS RPC
-- Migration: supabase/migrations/20261230150000_creator_onboarding_status_read_rpc.sql
-- Governance: Version 1.3 (Authoritative & Binding) — Principles 36, 38, 39
--
-- PURPOSE & SECURITY GUARANTEES:
--   1. Provides ONE minimal, read-only, Global Creator-exclusive RPC
--      (`public.idemo_creator_get_partner_onboarding_status_secure()`) returning
--      per-country partner onboarding status metadata for all non-test countries:
--        - onboarding_enabled (boolean)
--        - template_status ('active' | 'suspended' | 'missing')
--        - credential_configured (boolean)
--        - onboarding_code ('IDEMO-<ISO2>')
--        - country_updated_at (public.countries.updated_at)
--        - template_created_at / template_pin_changed_at / template_pin_reset_at
--          (verified public.partners timestamptz columns; does NOT reference
--           non-existent public.partners.updated_at)
--   2. STRICT FAIL-CLOSED LIVE-DB CREATOR AUTHORIZATION:
--        - Requires authenticated `auth.uid()` AND
--          `idemo_internal.user_is_creator(v_uid) IS TRUE`
--          (rejects NULL and FALSE via `IS NOT TRUE`).
--        - Generic Super Admin, Country Super Admin, Curators, Partners, and anon
--          are rejected with `{ success: false, error: 'FORBIDDEN_CREATOR_ONLY' }`.
--   3. ZERO CREDENTIAL EXPOSURE:
--        - NEVER selects, logs, or returns PINs, `passport_pin_hash`, salts,
--          session tokens, or auth secrets.
--        - Computes `credential_configured` strictly as a boolean inside SQL.
--   4. ZERO RLS WEAKENING:
--        - Makes ZERO modifications to RLS policies or grants on `public.countries`
--          or `public.partners`.
--   5. STRICT TEST-COUNTRY EXCLUSION:
--        - Requires `c.is_test_country IS FALSE` (fail-closed on NULL/TRUE) and
--          permanently excludes synthetic country `'ZZ'`.
--   6. PRODUCTION SCHEMA COMPATIBILITY:
--        - `public.partners.status` is compared directly as `public.partner_status`
--          enum (`invited`, `active`, `paused`, `suspended`, `closed`).
--        - Uses only verified `public.partners` timestamps (`created_at`,
--          `pin_changed_at`, `pin_reset_at`).
-- ============================================================================

BEGIN;

-- 1. Fail-closed preflight checks
DO $$
BEGIN
  IF pg_catalog.to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_creator(uuid) is required.';
  END IF;

  IF pg_catalog.to_regtype('public.partner_status') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: enum type public.partner_status is required.';
  END IF;
END $$;

-- 2. Minimal Creator-exclusive read-only onboarding status metadata RPC
CREATE OR REPLACE FUNCTION public.idemo_creator_get_partner_onboarding_status_secure()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_rows JSONB := '[]'::JSONB;
BEGIN
  -- Strict fail-closed live-DB Global Creator identity check
  -- (no JWT metadata trust, no Super Admin fallback, rejects NULL and FALSE)
  IF v_uid IS NULL OR idemo_internal.user_is_creator(v_uid) IS NOT TRUE THEN
    RETURN pg_catalog.jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the verified active Global Creator may inspect per-country partner onboarding status.'
    );
  END IF;

  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'country_code', pg_catalog.upper(pg_catalog.btrim(c.code)),
        'country_name', COALESCE(
          NULLIF(pg_catalog.btrim(c.name_en), ''),
          pg_catalog.upper(pg_catalog.btrim(c.code))
        ),
        'public_launch_status', COALESCE(
          NULLIF(pg_catalog.upper(pg_catalog.btrim(c.public_launch_status)), ''),
          'STUDIO_DRAFT'
        ),
        'onboarding_code', COALESCE(
          NULLIF(pg_catalog.upper(pg_catalog.btrim(tpl.public_code)), ''),
          'IDEMO-' || pg_catalog.upper(pg_catalog.btrim(c.code))
        ),
        'onboarding_enabled', COALESCE(c.partner_onboarding_enabled, FALSE),
        'template_status', CASE
          WHEN tpl.id IS NULL THEN 'missing'
          WHEN tpl.status = 'active'::public.partner_status THEN 'active'
          ELSE 'suspended'
        END,
        'credential_configured', (
          tpl.id IS NOT NULL
          AND tpl.passport_pin_hash IS NOT NULL
          AND pg_catalog.btrim(tpl.passport_pin_hash) <> ''
        ),
        'country_updated_at', c.updated_at,
        'template_created_at', tpl.created_at,
        'template_pin_changed_at', tpl.pin_changed_at,
        'template_pin_reset_at', tpl.pin_reset_at
      )
      ORDER BY
        CASE pg_catalog.upper(pg_catalog.btrim(c.code))
          WHEN 'RS' THEN 1
          WHEN 'ME' THEN 2
          WHEN 'HR' THEN 3
          WHEN 'HU' THEN 4
          WHEN 'ES' THEN 5
          WHEN 'IT' THEN 6
          WHEN 'GR' THEN 7
          WHEN 'TR' THEN 8
          ELSE 99
        END,
        pg_catalog.upper(pg_catalog.btrim(c.code))
    ),
    '[]'::JSONB
  )
  INTO v_rows
  FROM public.countries c
  LEFT JOIN LATERAL (
    SELECT
      p.id,
      p.public_code,
      p.status,
      p.passport_pin_hash,
      p.created_at,
      p.pin_changed_at,
      p.pin_reset_at
    FROM public.partners p
    WHERE pg_catalog.upper(pg_catalog.btrim(COALESCE(p.country_code, ''))) = pg_catalog.upper(pg_catalog.btrim(c.code))
      AND p.is_onboarding_template IS TRUE
    ORDER BY
      CASE WHEN p.status = 'active'::public.partner_status THEN 0 ELSE 1 END,
      GREATEST(
        p.created_at,
        COALESCE(p.pin_changed_at, p.created_at),
        COALESCE(p.pin_reset_at, p.created_at)
      ) DESC NULLS LAST,
      p.id ASC
    LIMIT 1
  ) tpl ON TRUE
  WHERE pg_catalog.upper(pg_catalog.btrim(COALESCE(c.code, ''))) ~ '^[A-Z]{2}$'
    AND pg_catalog.upper(pg_catalog.btrim(c.code)) <> 'ZZ'
    AND c.is_test_country IS FALSE;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'countries', v_rows
  );
END;
$$;

ALTER FUNCTION public.idemo_creator_get_partner_onboarding_status_secure() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_creator_get_partner_onboarding_status_secure()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_creator_get_partner_onboarding_status_secure()
  TO authenticated;

COMMIT;
