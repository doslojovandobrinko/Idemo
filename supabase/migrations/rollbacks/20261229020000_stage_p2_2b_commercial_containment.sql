-- ============================================================================
-- IDEMO — STAGE P2.2B-SQL: NON-DESTRUCTIVE COMMERCIAL CONTAINMENT & DIAGNOSTICS
-- Companion File: supabase/migrations/rollbacks/20261229020000_stage_p2_2b_commercial_containment.sql
-- Governance: Version 1.3 (Authoritative & Binding) — Principles 36, 38, 39, 40, 41
--
-- PURPOSE & SAFETY INVARIANTS:
--   1. Strictly NON-DESTRUCTIVE containment & operational verification script.
--   2. NEVER deletes partners, inquiries, contacts, offers, privileges, capabilities,
--      product roles, snapshots, or audit logs.
--   3. NEVER weakens commercial isolation, country isolation, template isolation,
--      or single-approval hospitality invariants.
--   4. NEVER restores legacy raw_app_meta_data superadmin checks or silent 'RS' defaults.
--   5. NEVER disables unrelated services or healthy countries globally.
--   6. Safe to execute directly for containment of strictly ineligible active/published
--      commercial rows (transitioning them ONLY to safe paused/suspended states via
--      the hardened safe-deactivation trigger path) and emitting an immutable audit summary.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. READ-ONLY INTEGRITY PRECHECK (FAIL CLOSED IF P2.2B-SQL OBJECTS MISSING)
-- ============================================================================
DO $$
DECLARE
  v_missing_count INTEGER := 0;
BEGIN
  SELECT COUNT(*) INTO v_missing_count
  FROM (VALUES
    ('idemo_internal', 'is_partner_studio_verified'),
    ('idemo_internal', 'is_country_publicly_live'),
    ('idemo_internal', 'reject_unverified_partner_commercial_row'),
    ('idemo_internal', 'reject_ineligible_mis_offer_row'),
    ('public', 'create_public_inquiry'),
    ('public', 'create_private_escape_inquiry')
  ) AS req(sch, nm)
  WHERE NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = req.sch
      AND p.proname = req.nm
  );

  IF v_missing_count > 0 THEN
    RAISE EXCEPTION 'CONTAINMENT_PRECHECK_FAILED: % required P2.2B-SQL enforcement function(s) are missing.', v_missing_count
      USING ERRCODE = 'P0001';
  END IF;
END $$;

-- ============================================================================
-- 2. TARGETED NON-DESTRUCTIVE CONTAINMENT OF INELIGIBLE COMMERCIAL ROWS
--    - Only touches currently 'active'/'published'/'approved' commercial rows
--      whose owning partner or country violates P2.2B-SQL eligibility invariants.
--    - Leaves ALL healthy, eligible, live-country rows 100% UNTOUCHED.
--    - Leaves ALL historical inquiries, snapshots, partners, and audit logs UNTOUCHED.
--    - Uses strictly safe deactivation transitions validated by the P2.2B-SQL triggers.
-- ============================================================================
DO $$
DECLARE
  v_paused_privileges INTEGER := 0;
  v_paused_private_escapes INTEGER := 0;
  v_suspended_mis_offers INTEGER := 0;
BEGIN
  -- 2a. Pause active Partner Privileges owned by ineligible partners or mismatched/non-live countries
  WITH contained_priv AS (
    UPDATE public.partner_privileges pp
    SET
      status = 'admin_paused',
      admin_pause_reason = COALESCE(
        NULLIF(pg_catalog.btrim(COALESCE(pp.admin_pause_reason, '')), ''),
        'P2.2B-SQL non-destructive containment: owning partner or country failed commercial eligibility check.'
      ),
      updated_at = pg_catalog.now()
    FROM public.partners p
    WHERE p.id = pp.partner_id
      AND pp.status = 'active'
      AND (
        p.is_onboarding_template IS NOT FALSE
        OR COALESCE(p.must_change_pin, FALSE) IS TRUE
        OR p.status <> 'active'::public.partner_status
        OR NOT idemo_internal.is_partner_studio_verified(p.studio_verification_status)
        OR COALESCE(p.can_publish_privileges, FALSE) IS NOT TRUE
        OR UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) <> UPPER(pg_catalog.btrim(COALESCE(pp.country_code, '')))
        OR UPPER(pg_catalog.btrim(COALESCE(pp.country_code, ''))) = 'ZZ'
        OR NOT idemo_internal.is_country_publicly_live(pp.country_code)
      )
    RETURNING pp.id
  )
  SELECT COUNT(*) INTO v_paused_privileges FROM contained_priv;

  -- 2b. Pause published/approved Private Escape offers owned by ineligible partners,
  --     incomplete/suspended hospitality profiles, or ZZ/test countries
  --     (Preserves Creator-test offers on real non-test countries when partner & profile remain eligible!)
  WITH contained_pe AS (
    UPDATE public.private_escape_offers peo
    SET
      status = 'paused',
      studio_moderation_state = 'suspended_by_studio',
      studio_moderated_at = pg_catalog.now(),
      studio_moderation_reason = COALESCE(
        NULLIF(pg_catalog.btrim(COALESCE(peo.studio_moderation_reason, '')), ''),
        'P2.2B-SQL non-destructive containment: owning partner, hospitality profile, or country failed commercial eligibility check.'
      ),
      updated_at = pg_catalog.now()
    FROM public.partners p
    LEFT JOIN public.partner_profile_content ppc ON ppc.partner_id = p.id
    WHERE p.id = peo.partner_id
      AND peo.status IN ('published', 'approved')
      AND COALESCE(peo.studio_moderation_state, 'none') = 'none'
      AND (
        p.is_onboarding_template IS NOT FALSE
        OR COALESCE(p.must_change_pin, FALSE) IS TRUE
        OR p.status <> 'active'::public.partner_status
        OR NOT idemo_internal.is_partner_studio_verified(p.studio_verification_status)
        OR COALESCE(p.can_publish_private_escapes, FALSE) IS NOT TRUE
        OR UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) <> UPPER(pg_catalog.btrim(COALESCE(peo.country_code, '')))
        OR UPPER(pg_catalog.btrim(COALESCE(peo.country_code, ''))) = 'ZZ'
        OR NOT EXISTS (
          SELECT 1
          FROM public.countries c
          WHERE UPPER(pg_catalog.btrim(c.code)) = UPPER(pg_catalog.btrim(COALESCE(peo.country_code, '')))
            AND COALESCE(c.is_test_country, FALSE) IS FALSE
            AND (
              peo.creator_test_auth_user_id IS NOT NULL
              OR (
                UPPER(pg_catalog.btrim(COALESCE(c.public_launch_status, ''))) = 'LIVE'
                AND COALESCE(c.private_escapes_enabled, FALSE) IS TRUE
              )
            )
        )
        OR ppc.partner_id IS NULL
        OR ppc.hospitality_verification_status NOT IN ('profile_complete', 'verified')
        OR ppc.hospitality_profile_published IS NULL
      )
    RETURNING peo.id
  )
  SELECT COUNT(*) INTO v_paused_private_escapes FROM contained_pe;

  -- 2c. Suspend published Made in Serbia offers owned by ineligible partners, non-RS partners/products,
  --     unverified tasting_host capabilities/roles, or when RS is not LIVE
  WITH contained_mis AS (
    UPDATE public.made_in_serbia_offers mio
    SET
      status = 'suspended',
      cancellation_reason = COALESCE(
        NULLIF(pg_catalog.btrim(COALESCE(mio.cancellation_reason, '')), ''),
        'P2.2B-SQL non-destructive containment: host, product, or RS publication eligibility check failed.'
      ),
      updated_at = pg_catalog.now()
    FROM public.partners p,
         public.made_in_serbia_products prod,
         public.made_in_serbia_producers pr
    WHERE p.id = mio.partner_id
      AND prod.id = mio.product_id
      AND pr.id = prod.producer_id
      AND mio.status = 'published'
      AND (
        NOT idemo_internal.is_country_publicly_live('RS')
        OR p.is_onboarding_template IS NOT FALSE
        OR COALESCE(p.must_change_pin, FALSE) IS TRUE
        OR p.status <> 'active'::public.partner_status
        OR NOT idemo_internal.is_partner_studio_verified(p.studio_verification_status)
        OR UPPER(pg_catalog.btrim(COALESCE(p.country_code, ''))) <> 'RS'
        OR UPPER(pg_catalog.btrim(COALESCE(prod.country_code, ''))) <> 'RS'
        OR prod.publication_status <> 'published'
        OR pr.publication_status <> 'published'
        OR NOT EXISTS (
          SELECT 1 FROM public.partner_made_in_serbia_capabilities cap
          WHERE cap.partner_id = mio.partner_id
            AND cap.role = 'tasting_host'
            AND cap.is_enabled = TRUE
            AND cap.verification_status = 'verified'
        )
        OR NOT EXISTS (
          SELECT 1 FROM public.partner_made_in_serbia_product_roles rl
          WHERE rl.id = mio.product_role_id
            AND rl.partner_id = mio.partner_id
            AND rl.product_id = mio.product_id
            AND rl.role = 'tasting_host'
            AND rl.verification_status = 'verified'
        )
      )
    RETURNING mio.id
  )
  SELECT COUNT(*) INTO v_suspended_mis_offers FROM contained_mis;

  -- 2d. Emit immutable audit record summarizing non-destructive containment counts (zero PII)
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
    'p2_2b_sql_commercial_containment_executed',
    'commercial_enforcement',
    '00000000-0000-4000-8000-202612290200'::UUID,
    'success',
    pg_catalog.jsonb_build_object(
      'paused_partner_privileges_count', v_paused_privileges,
      'paused_private_escape_offers_count', v_paused_private_escapes,
      'suspended_made_in_serbia_offers_count', v_suspended_mis_offers,
      'non_destructive', TRUE,
      'security_invariants_preserved', TRUE
    )
  );
END $$;

COMMIT;
