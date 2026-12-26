-- ============================================================================
-- IDEMO — SELF-CONTAINED NON-DESTRUCTIVE ROLLBACK FOR 20261226070000
-- File: docs/recovery/2a3_final_automated_onboarding_checkpoint/ROLLBACK_20261226070000.sql
-- Governance Version: 1.2
--
-- SAFETY & RECOVERY INTEGRITY GUARANTEES:
--   - Fully self-contained: does NOT require optional re-execution of older migrations.
--   - Restores exact verified pre-migration baseline definitions, dependencies, and
--     privileges for:
--       * public.idemo_user_has_country_access(TEXT)            (Package 2A.2b)
--       * public.idemo_get_my_studio_country_scope()            (Package 2A.3a / 20261226010000)
--       * public.idemo_get_country_readiness_summary_secure(TEXT) (Package 2A.3d / 20261226030000)
--   - Preserves 20261226040000_package_2a3_audit_resource_uuid_hotfix.sql untouched
--     (including idemo_internal.country_audit_resource_uuid(TEXT)).
--   - Drops ONLY the exact storage.objects policies introduced by 20261226070000,
--     preserving all pre-existing storage policies and permissions.
--   - Restores the exact pre-migration public.countries RLS policies (20261226010000)
--     while preserving all pre-existing country policies and table privileges.
--   - Preserves all live countries (RS, ME, HR, HU), Spain (ES) 26+ drafts,
--     public.system_settings['recommendation_media_upload_enabled'] = 'true',
--     and all rows in public.recommendation_media_assets.
--   - Preserves non-empty destination_manifests, creator_authority_registry, and
--     creator_designated_successor audit history AND keeps Creator succession
--     history strictly protected against unauthorized modification or deletion.
--   - Verifies in-transaction that no retained function references removed helpers.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. DROP MIGRATION-INTRODUCED TABLE TRIGGERS (Preserve Creator ledger guards)
-- ============================================================================
DROP TRIGGER IF EXISTS trg_idemo_enforce_country_activation_media_standard ON public.countries;
DROP TRIGGER IF EXISTS trg_idemo_enforce_future_country_rec_media_standard ON public.recommendations;

-- ============================================================================
-- 2. MANDATORY SELF-CONTAINED RESTORATION OF PRE-MIGRATION STUDIO FUNCTIONS
--    Restored BEFORE dropping 070000 helpers so dependent RLS policies and
--    Studio RPCs never experience a broken reference.
-- ============================================================================

-- 2A. Restore verified Package 2A.2b public.idemo_user_has_country_access(TEXT)
CREATE OR REPLACE FUNCTION public.idemo_user_has_country_access(p_country_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT idemo_internal.user_has_country_role(
    auth.uid(),
    p_country_code,
    ARRAY['editorial_lead', 'curator', 'translator', 'partner_manager', 'release_manager']
  );
$$;

ALTER FUNCTION public.idemo_user_has_country_access(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_user_has_country_access(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_user_has_country_access(TEXT) TO authenticated, service_role;

-- 2B. Restore verified Package 2A.3a (20261226010000) public.idemo_get_my_studio_country_scope()
CREATE OR REPLACE FUNCTION public.idemo_get_my_studio_country_scope()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_super BOOLEAN;
  v_countries JSONB;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = v_uid
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until <= timezone('utc'::text, now()))
  ) THEN
    RETURN jsonb_build_object(
      'authenticated', FALSE,
      'is_super_admin', FALSE,
      'allowed_countries', '[]'::jsonb
    );
  END IF;

  v_is_super := idemo_internal.user_is_super_admin(v_uid);

  IF v_is_super THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code,
          'slug', c.slug,
          'name_en', c.name_en,
          'public_launch_status', c.public_launch_status,
          'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'is_test_country', COALESCE(c.is_test_country, FALSE),
          'config', COALESCE(c.config, '{}'::jsonb) - 'teamInvitations',
          'can_publish_public', TRUE,
          'assigned_role', 'super_admin'
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END, c.code ASC
      ),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.countries c;
  ELSE
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'country_code', c.code,
          'slug', c.slug,
          'name_en', c.name_en,
          'public_launch_status', c.public_launch_status,
          'allow_franchise_direct_publish', c.allow_franchise_direct_publish,
          'is_test_country', COALESCE(c.is_test_country, FALSE),
          'config', COALESCE(c.config, '{}'::jsonb) - 'teamInvitations',
          'can_publish_public', (
            sca.assigned_role IN ('editorial_lead', 'release_manager')
            AND sca.can_publish_public = TRUE
            AND c.allow_franchise_direct_publish = TRUE
          ),
          'assigned_role', sca.assigned_role
        )
        ORDER BY CASE c.code WHEN 'RS' THEN 1 WHEN 'ME' THEN 2 WHEN 'HR' THEN 3 WHEN 'HU' THEN 4 ELSE 99 END, c.code ASC
      ),
      '[]'::jsonb
    ) INTO v_countries
    FROM public.studio_country_access sca
    JOIN public.countries c ON c.code = sca.country_code
    WHERE sca.auth_user_id = v_uid
      AND sca.is_active = TRUE;
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_super_admin', v_is_super,
    'allowed_countries', v_countries
  );
END;
$$;

ALTER FUNCTION public.idemo_get_my_studio_country_scope() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_my_studio_country_scope() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO authenticated, service_role;

-- 2C. Restore verified Package 2A.3d (20261226030000) public.idemo_get_country_readiness_summary_secure(TEXT)
CREATE OR REPLACE FUNCTION public.idemo_get_country_readiness_summary_secure(
  p_country_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_cc TEXT := UPPER(BTRIM(COALESCE(p_country_code, '')));
  v_country RECORD;
  v_service_areas_count INT := 0;
  v_rec_total INT := 0;
  v_rec_draft INT := 0;
  v_rec_published INT := 0;
  v_rec_missing_media INT := 0;
  v_mandatory_roots_count INT := 0;
  v_roots_col_exists BOOLEAN := FALSE;
  v_roots_col_raw_count INT := 0;
  v_roots_col_valid_count INT := 0;
  v_roots_col_integrity_valid BOOLEAN := FALSE;
  v_roots_col_ids TEXT[] := ARRAY[]::TEXT[];
  v_team_active INT := 0;
  v_team_revoked INT := 0;
  v_team_pub_enabled INT := 0;
  v_team_sent INT := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  IF v_cc = '' OR v_cc !~ '^[A-Z]{2,8}$' THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INVALID_COUNTRY_CODE');
  END IF;

  IF NOT public.idemo_user_has_country_access(v_cc) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  SELECT
    c.code,
    c.name_en,
    c.name_local,
    c.currency_code,
    c.default_locale,
    c.phone_prefix,
    c.public_launch_status,
    c.allow_franchise_direct_publish,
    c.is_test_country
  INTO v_country
  FROM public.countries c
  WHERE c.code = v_cc;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', TRUE,
      'country_exists', FALSE,
      'country_code', v_cc
    );
  END IF;

  SELECT COUNT(*)::int INTO v_service_areas_count
  FROM public.service_areas sa
  WHERE UPPER(BTRIM(sa.country_code)) = v_cc;

  SELECT
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE COALESCE(r.is_published, FALSE) = FALSE)::int,
    COUNT(*) FILTER (WHERE COALESCE(r.is_published, FALSE) = TRUE)::int,
    COUNT(*) FILTER (WHERE r.image_url IS NULL OR BTRIM(r.image_url) = '')::int,
    COUNT(*) FILTER (
      WHERE LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    )::int
  INTO
    v_rec_total,
    v_rec_draft,
    v_rec_published,
    v_rec_missing_media,
    v_mandatory_roots_count
  FROM public.recommendations r
  WHERE UPPER(BTRIM(r.country_code)) = v_cc;

  -- Strictly inspect canonical EC-{CC}-ROOTS collection and verify every member key
  SELECT
    TRUE,
    COALESCE(ec.recommendation_ids, ARRAY[]::TEXT[])
  INTO v_roots_col_exists, v_roots_col_ids
  FROM public.editorial_collections ec
  WHERE ec.id = 'EC-' || v_cc || '-ROOTS'
    AND UPPER(BTRIM(ec.country_code)) = v_cc
  LIMIT 1;

  IF NOT FOUND THEN
    v_roots_col_exists := FALSE;
    v_roots_col_raw_count := 0;
    v_roots_col_valid_count := 0;
    v_roots_col_integrity_valid := FALSE;
  ELSE
    v_roots_col_raw_count := COALESCE(array_length(v_roots_col_ids, 1), 0);

    SELECT COUNT(DISTINCT k)::int
    INTO v_roots_col_valid_count
    FROM unnest(v_roots_col_ids) AS k
    WHERE EXISTS (
      SELECT 1
      FROM public.recommendations r
      WHERE r.source_id = k
        AND UPPER(BTRIM(r.country_code)) = v_cc
        AND LOWER(COALESCE(r.metadata ->> 'mandatoryRoots', 'false')) = 'true'
    );

    v_roots_col_integrity_valid := (
      v_roots_col_exists
      AND v_mandatory_roots_count = 5
      AND v_roots_col_raw_count = 5
      AND v_roots_col_valid_count = 5
    );
  END IF;

  -- Strictly persisted confirmed studio_country_access counts (pending/sent/cancelled NEVER included)
  SELECT
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL)::int,
    COUNT(*) FILTER (WHERE sca.is_active = FALSE)::int,
    COUNT(*) FILTER (WHERE sca.is_active = TRUE AND u.email_confirmed_at IS NOT NULL AND sca.can_publish_public = TRUE)::int
  INTO v_team_active, v_team_revoked, v_team_pub_enabled
  FROM public.studio_country_access sca
  JOIN auth.users u ON u.id = sca.auth_user_id
  WHERE UPPER(BTRIM(sca.country_code)) = v_cc;

  -- Separately count persisted 'sent' invitations strictly from private idemo_internal store
  SELECT COUNT(*)::int
  INTO v_team_sent
  FROM idemo_internal.studio_country_team_invitations inv
  WHERE UPPER(BTRIM(inv.country_code)) = v_cc
    AND inv.status = 'sent'
    AND NOT EXISTS (
      SELECT 1
      FROM public.studio_country_access sca2
      JOIN auth.users u2 ON u2.id = sca2.auth_user_id
      WHERE UPPER(BTRIM(sca2.country_code)) = v_cc
        AND LOWER(COALESCE(u2.email, '')) = inv.email
    );

  RETURN jsonb_build_object(
    'success', TRUE,
    'country_exists', TRUE,
    'country_code', v_country.code,
    'name_en', v_country.name_en,
    'name_local', v_country.name_local,
    'currency_code', v_country.currency_code,
    'default_locale', v_country.default_locale,
    'phone_prefix', v_country.phone_prefix,
    'public_launch_status', v_country.public_launch_status,
    'allow_franchise_direct_publish', v_country.allow_franchise_direct_publish,
    'is_test_country', v_country.is_test_country,
    'service_areas_count', v_service_areas_count,
    'recommendations_total', v_rec_total,
    'recommendations_draft', v_rec_draft,
    'recommendations_published', v_rec_published,
    'recommendations_missing_approved_media', v_rec_missing_media,
    'mandatory_roots_count', v_mandatory_roots_count,
    'roots_collection_exists', v_roots_col_exists,
    'roots_collection_member_count', v_roots_col_valid_count,
    'roots_collection_raw_count', v_roots_col_raw_count,
    'roots_collection_integrity_valid', v_roots_col_integrity_valid,
    'team_active_count', v_team_active,
    'team_revoked_count', v_team_revoked,
    'team_sent_invitations_count', v_team_sent,
    'team_publishing_enabled_count', v_team_pub_enabled
  );
END;
$$;

ALTER FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_country_readiness_summary_secure(TEXT) TO authenticated, service_role;

-- ============================================================================
-- 3. DROP ONLY FUNCTIONS INTRODUCED BY 20261226070000 (EXACT SIGNATURES)
--    Preserves 20261226040000 idemo_internal.country_audit_resource_uuid(TEXT)
--    and conditionally retains idemo_internal.prevent_creator_ledger_delete()
--    when Creator succession history tables are non-empty.
-- ============================================================================
DROP FUNCTION IF EXISTS idemo_internal.execute_emergency_creator_succession(TEXT, TEXT, TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS idemo_internal.bootstrap_initial_creator_authority(UUID, TEXT);
DROP FUNCTION IF EXISTS public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.idemo_revoke_designated_successor_secure(TEXT);
DROP FUNCTION IF EXISTS public.idemo_nominate_designated_successor_secure(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.idemo_get_creator_continuity_status_secure();
DROP FUNCTION IF EXISTS public.idemo_list_my_pending_team_invitations_secure();
DROP FUNCTION IF EXISTS public.idemo_stage_published_recommendation_revision_secure(TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.idemo_list_country_releases_secure(TEXT);
DROP FUNCTION IF EXISTS public.idemo_rollback_country_release_secure(TEXT, UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.idemo_commit_country_release_secure(TEXT, UUID, JSONB, TEXT[], TEXT, BOOLEAN, UUID);
DROP FUNCTION IF EXISTS public.idemo_mark_country_release_failed_secure(UUID, TEXT, UUID);
DROP FUNCTION IF EXISTS public.idemo_prepare_country_release_secure(TEXT, TEXT, TEXT, TEXT[], UUID);
DROP FUNCTION IF EXISTS public.idemo_apply_recommendation_media_approval_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN);
DROP FUNCTION IF EXISTS public.idemo_creator_approve_recommendation_media_secure(TEXT, TEXT, TEXT, JSONB, JSONB, BOOLEAN);
DROP FUNCTION IF EXISTS public.idemo_stage_country_media_asset_secure(TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB, INTEGER);
DROP FUNCTION IF EXISTS public.idemo_evaluate_country_translations_internal(TEXT);
DROP FUNCTION IF EXISTS public.idemo_evaluate_country_media_standard_secure(TEXT);
DROP FUNCTION IF EXISTS public.idemo_evaluate_country_media_standard_internal(TEXT);
DROP FUNCTION IF EXISTS public.idemo_evaluate_single_rec_media_internal(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS public.idemo_update_country_presentation_config_secure(TEXT, JSONB, BOOLEAN);
DROP FUNCTION IF EXISTS public.idemo_enforce_country_activation_media_standard();
DROP FUNCTION IF EXISTS public.idemo_enforce_future_country_rec_media_standard();
DROP FUNCTION IF EXISTS public.idemo_is_creator();
DROP FUNCTION IF EXISTS idemo_internal.user_is_designated_successor(UUID);
DROP FUNCTION IF EXISTS idemo_internal.user_is_creator(UUID);
DROP FUNCTION IF EXISTS idemo_internal.caller_has_fresh_aal2_mfa(INTEGER);
DROP FUNCTION IF EXISTS idemo_internal.user_has_verified_mfa(UUID);

-- ============================================================================
-- 4. STORAGE RLS ROLLBACK (EXACT 20261226070000 POLICY NAMES ONLY)
--    Preserves all pre-existing storage.objects policies & privileges.
-- ============================================================================
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS idemo_super_admin_insert_country_recommendation_media ON storage.objects;
    DROP POLICY IF EXISTS idemo_super_admin_select_country_recommendation_media ON storage.objects;
    DROP POLICY IF EXISTS idemo_super_admin_update_country_recommendation_media ON storage.objects;
  END IF;
END $$;

-- ============================================================================
-- 5. COUNTRY RLS ROLLBACK (EXACT PRE-MIGRATION 20261226010000 BASELINE)
--    Preserves all pre-existing public.countries privileges and unrelated
--    policies (e.g. "Super admin manages countries").
-- ============================================================================
DROP POLICY IF EXISTS "Public read live countries" ON public.countries;
DROP POLICY IF EXISTS countries_anon_live ON public.countries;
DROP POLICY IF EXISTS countries_auth_read ON public.countries;

CREATE POLICY countries_anon_live
  ON public.countries
  FOR SELECT
  TO anon
  USING (
    public_launch_status = 'LIVE'
    AND COALESCE(is_test_country, FALSE) = FALSE
  );

CREATE POLICY countries_auth_read
  ON public.countries
  FOR SELECT
  TO authenticated
  USING (
    (public_launch_status = 'LIVE' AND COALESCE(is_test_country, FALSE) = FALSE)
    OR public.idemo_user_has_country_access(code)
  );

-- ============================================================================
-- 6. DROP 070000 DESTINATION MANIFEST POLICIES & ADDITIVE MEDIA INDEXES
--    (Preserves all columns and data in public.recommendation_media_assets)
-- ============================================================================
DO $$
BEGIN
  IF to_regclass('public.destination_manifests') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Public read published destination manifests" ON public.destination_manifests;
    DROP POLICY IF EXISTS destination_manifests_anon_live ON public.destination_manifests;
    DROP POLICY IF EXISTS destination_manifests_auth_read ON public.destination_manifests;
  END IF;
END $$;

DROP INDEX IF EXISTS public.idx_rec_media_country_source_role;
DROP INDEX IF EXISTS public.idx_rec_media_sha256_active;

-- ============================================================================
-- 7. SAFE LEDGER TABLE HANDLING & IMMUTABLE AUDIT HISTORY PROTECTION
--    - Empty tables are dropped cleanly.
--    - Non-empty historical tables are PRESERVED and strictly locked against
--      unauthorized modification or deletion.
--    - idemo_internal.prevent_creator_ledger_delete() is dropped ONLY when
--      both Creator succession tables are empty and dropped.
-- ============================================================================
DO $$
DECLARE
  v_count BIGINT := 0;
  v_retained_creator_history BOOLEAN := FALSE;
BEGIN
  -- 7A. public.destination_manifests
  IF to_regclass('public.destination_manifests') IS NOT NULL THEN
    EXECUTE 'SELECT COUNT(*) FROM public.destination_manifests' INTO v_count;
    IF v_count = 0 THEN
      DROP TABLE public.destination_manifests;
    ELSE
      ALTER TABLE public.destination_manifests ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON TABLE public.destination_manifests FROM PUBLIC, anon, authenticated;
      REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.destination_manifests FROM service_role;
      GRANT SELECT ON TABLE public.destination_manifests TO service_role;
      RAISE NOTICE 'Preserving public.destination_manifests (read-only protected) because % historical release rows exist.', v_count;
    END IF;
  END IF;

  -- 7B. public.creator_designated_successor
  IF to_regclass('public.creator_designated_successor') IS NOT NULL THEN
    EXECUTE 'SELECT COUNT(*) FROM public.creator_designated_successor' INTO v_count;
    IF v_count = 0 THEN
      DROP TRIGGER IF EXISTS trg_protect_retained_creator_successor_ledger ON public.creator_designated_successor;
      DROP TRIGGER IF EXISTS trg_prevent_creator_successor_delete ON public.creator_designated_successor;
      DROP TABLE public.creator_designated_successor;
    ELSE
      v_retained_creator_history := TRUE;
      ALTER TABLE public.creator_designated_successor ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON TABLE public.creator_designated_successor FROM PUBLIC, anon, authenticated;
      REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.creator_designated_successor FROM service_role;
      GRANT SELECT ON TABLE public.creator_designated_successor TO service_role;

      -- Keep delete-protection trigger AND enforce full read-only immutability while rolled back
      DROP TRIGGER IF EXISTS trg_protect_retained_creator_successor_ledger ON public.creator_designated_successor;
      CREATE TRIGGER trg_protect_retained_creator_successor_ledger
        BEFORE INSERT OR UPDATE OR DELETE ON public.creator_designated_successor
        FOR EACH ROW
        EXECUTE FUNCTION idemo_internal.prevent_creator_ledger_delete();

      RAISE NOTICE 'Preserving public.creator_designated_successor (immutable & write-protected) because % audit history rows exist.', v_count;
    END IF;
  END IF;

  -- 7C. public.creator_authority_registry
  IF to_regclass('public.creator_authority_registry') IS NOT NULL THEN
    EXECUTE 'SELECT COUNT(*) FROM public.creator_authority_registry' INTO v_count;
    IF v_count = 0 THEN
      DROP TRIGGER IF EXISTS trg_protect_retained_creator_authority_ledger ON public.creator_authority_registry;
      DROP TRIGGER IF EXISTS trg_prevent_creator_authority_delete ON public.creator_authority_registry;
      DROP TABLE public.creator_authority_registry;
    ELSE
      v_retained_creator_history := TRUE;
      ALTER TABLE public.creator_authority_registry ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON TABLE public.creator_authority_registry FROM PUBLIC, anon, authenticated;
      REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.creator_authority_registry FROM service_role;
      GRANT SELECT ON TABLE public.creator_authority_registry TO service_role;

      -- Keep delete-protection trigger AND enforce full read-only immutability while rolled back
      DROP TRIGGER IF EXISTS trg_protect_retained_creator_authority_ledger ON public.creator_authority_registry;
      CREATE TRIGGER trg_protect_retained_creator_authority_ledger
        BEFORE INSERT OR UPDATE OR DELETE ON public.creator_authority_registry
        FOR EACH ROW
        EXECUTE FUNCTION idemo_internal.prevent_creator_ledger_delete();

      RAISE NOTICE 'Preserving public.creator_authority_registry (immutable & write-protected) because % audit history rows exist.', v_count;
    END IF;
  END IF;

  IF NOT v_retained_creator_history THEN
    DROP FUNCTION IF EXISTS idemo_internal.prevent_creator_ledger_delete();
  END IF;
END $$;

-- ============================================================================
-- 8. POSTFLIGHT ROLLBACK INTEGRITY ASSERTIONS
--    Fails transaction if 040000 hotfix, restored Studio RPCs, privilege
--    boundaries, or helper references are inconsistent after rollback.
-- ============================================================================
DO $$
DECLARE
  v_dangling_fn TEXT;
BEGIN
  -- 8A. Confirm 20261226040000 UUID hotfix helper survived untouched
  IF to_regprocedure('idemo_internal.country_audit_resource_uuid(text)') IS NULL THEN
    RAISE EXCEPTION 'ROLLBACK_INTEGRITY_FAILED: idemo_internal.country_audit_resource_uuid(text) from 20261226040000 must remain intact.';
  END IF;

  -- 8B. Confirm restored Studio functions exist with exact privilege boundaries
  IF to_regprocedure('public.idemo_user_has_country_access(text)') IS NULL
     OR to_regprocedure('public.idemo_get_my_studio_country_scope()') IS NULL
     OR to_regprocedure('public.idemo_get_country_readiness_summary_secure(text)') IS NULL THEN
    RAISE EXCEPTION 'ROLLBACK_INTEGRITY_FAILED: One or more restored baseline Studio functions are missing.';
  END IF;

  IF has_function_privilege('anon', 'public.idemo_user_has_country_access(text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.idemo_get_my_studio_country_scope()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.idemo_get_country_readiness_summary_secure(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'ROLLBACK_INTEGRITY_FAILED: anon must never have EXECUTE on restored Studio functions.';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.idemo_user_has_country_access(text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.idemo_get_my_studio_country_scope()', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.idemo_get_country_readiness_summary_secure(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'ROLLBACK_INTEGRITY_FAILED: authenticated must have EXECUTE on restored Studio functions.';
  END IF;

  -- 8C. Confirm NO retained function in public/idemo_internal references any dropped 070000 helper
  SELECT n.nspname || '.' || p.proname
  INTO v_dangling_fn
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public', 'idemo_internal')
    AND (
      p.prosrc ~* 'idemo_internal\.user_is_creator\s*\('
      OR p.prosrc ~* 'idemo_internal\.user_is_designated_successor\s*\('
      OR p.prosrc ~* 'idemo_internal\.caller_has_fresh_aal2_mfa\s*\('
      OR p.prosrc ~* 'idemo_internal\.user_has_verified_mfa\s*\('
      OR p.prosrc ~* 'public\.idemo_evaluate_country_media_standard_internal\s*\('
      OR p.prosrc ~* 'public\.idemo_evaluate_country_translations_internal\s*\('
      OR p.prosrc ~* 'public\.idemo_evaluate_single_rec_media_internal\s*\('
    )
  LIMIT 1;

  IF v_dangling_fn IS NOT NULL THEN
    RAISE EXCEPTION 'ROLLBACK_INTEGRITY_FAILED: Retained function % still references a dropped 20261226070000 helper.', v_dangling_fn;
  END IF;
END $$;

COMMIT;
