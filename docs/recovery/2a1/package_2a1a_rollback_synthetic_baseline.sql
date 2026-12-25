-- ============================================================================
-- IDEMO — PACKAGE 2A.1a FULL SYNTHETIC EXACT-BASELINE ROLLBACK (SCRIPT 2B)
-- *** ISOLATED DISPOSABLE REHEARSAL ONLY — DO NOT EXECUTE IN PRODUCTION ***
--
-- PURPOSE:
--   Validates exact baseline ACL/policy/schema round-trip parity inside an
--   isolated synthetic PG17+ rehearsal environment.
--   Production disaster recovery MUST use Script 2A (Safe Emergency Rollback)
--   or Supabase Backup / PITR — NEVER reopen anonymous moderation or Dxtm
--   privileges in production without separate explicit Creator approval.
-- ============================================================================

BEGIN;

-- ============================================================================
-- PREFLIGHT — CONFIRM FORWARD STATE & ZERO FOREIGN OBJECTS IN idemo_internal
-- ============================================================================
DO $$
DECLARE
  v_foreign_objs INT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'idemo_internal') THEN
    RAISE EXCEPTION 'SYNTHETIC ROLLBACK PREFLIGHT FAILED: schema idemo_internal does not exist';
  END IF;

  SELECT
    (SELECT COUNT(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'idemo_internal')
    + (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'idemo_internal'
         AND p.proname <> 'can_read_inactive_editorial_pillars')
    INTO v_foreign_objs;

  IF v_foreign_objs <> 0 THEN
    RAISE EXCEPTION 'SYNTHETIC ROLLBACK PREFLIGHT FAILED: % unexpected objects in idemo_internal', v_foreign_objs;
  END IF;
END
$$;


-- ============================================================================
-- R1 — RESTORE EXACT ORIGINAL EXECUTE GRANTS ON 5 idemo_* HELPERS
-- Restores exact {=X/postgres,postgres=X/postgres,authenticated=X/postgres}
-- on the first 4 functions (zero stray service_role entry).
-- ============================================================================
GRANT EXECUTE ON FUNCTION public.idemo_is_super_admin() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_has_country_access(TEXT) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_user_can_publish_country(TEXT) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.idemo_get_my_studio_country_scope() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.idemo_user_can_preview_country_editorial(TEXT) TO anon;


-- ============================================================================
-- R2 — RESTORE EXACT 7 ORIGINAL POLICIES ACROSS 5 TABLES
-- ============================================================================
DROP POLICY "Public read live countries" ON public.countries;
DROP POLICY "Authenticated read live or scoped countries" ON public.countries;
CREATE POLICY "Public read live countries"
  ON public.countries
  FOR SELECT
  TO public
  USING (
    ((public_launch_status)::text = 'LIVE'::text)
    OR public.idemo_user_has_country_access((code)::text)
  );

DROP POLICY "Super admin manages countries" ON public.countries;
CREATE POLICY "Super admin manages countries"
  ON public.countries
  FOR ALL
  TO public
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

DROP POLICY "Operators read own country access" ON public.studio_country_access;
CREATE POLICY "Operators read own country access"
  ON public.studio_country_access
  FOR SELECT
  TO public
  USING (
    (auth.uid() = auth_user_id)
    OR public.idemo_is_super_admin()
  );

DROP POLICY "Super admin manages studio country access" ON public.studio_country_access;
CREATE POLICY "Super admin manages studio country access"
  ON public.studio_country_access
  FOR ALL
  TO public
  USING (public.idemo_is_super_admin())
  WITH CHECK (public.idemo_is_super_admin());

DROP POLICY "Public read active editorial pillars" ON public.editorial_pillars;
DROP POLICY "Authenticated read active or studio editorial pillars" ON public.editorial_pillars;
CREATE POLICY "Public read active editorial pillars"
  ON public.editorial_pillars
  FOR SELECT
  TO anon, authenticated
  USING (
    (is_active = TRUE)
    OR public.idemo_is_super_admin()
    OR (
      COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') IN (
        'editorial_lead',
        'curator',
        'translator',
        'partner_manager',
        'release_manager'
      )
      AND EXISTS (
        SELECT 1
        FROM public.studio_country_access sca
        WHERE sca.auth_user_id = auth.uid()
          AND sca.is_active = TRUE
      )
    )
  );

DROP POLICY "Public read published editorial collections" ON public.editorial_collections;
DROP POLICY "Authenticated read published or studio preview collections" ON public.editorial_collections;
CREATE POLICY "Public read published or country-scoped studio preview collecti"
  ON public.editorial_collections
  FOR SELECT
  TO anon, authenticated
  USING (
    (is_published = TRUE)
    OR public.idemo_user_can_preview_country_editorial((country_code)::text)
  );

DROP POLICY "Public read published editorial collection pillars" ON public.editorial_collection_pillars;
DROP POLICY "Authenticated read published or studio preview col pillars" ON public.editorial_collection_pillars;
CREATE POLICY "Public read published or country-scoped studio preview collecti"
  ON public.editorial_collection_pillars
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.editorial_collections ec
      WHERE ec.id = collection_id
        AND (
          ec.is_published = TRUE
          OR public.idemo_user_can_preview_country_editorial((ec.country_code)::text)
        )
    )
  );


-- ============================================================================
-- R3 — DROP INTERNAL HELPER & SCHEMA STRICTLY VIA RESTRICT
-- ============================================================================
DROP FUNCTION idemo_internal.can_read_inactive_editorial_pillars() RESTRICT;
DROP SCHEMA idemo_internal RESTRICT;


-- ============================================================================
-- R4 — SYNTHETIC-ONLY: RESTORE BASELINE Dxtm ON 12 TABLES TO anon & authenticated
-- ============================================================================
GRANT TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE
  public.countries,
  public.editorial_collection_pillars,
  public.editorial_collections,
  public.editorial_pillars,
  public.inquiries,
  public.made_in_serbia_producers,
  public.partner_proposals,
  public.partners,
  public.recommendations,
  public.service_areas,
  public.studio_country_access,
  public.studio_onboarding_requests
TO anon, authenticated;


-- ============================================================================
-- R5 — SYNTHETIC-ONLY: RESTORE ORIGINAL admin_review_partner_profile_secure
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_review_partner_profile_secure(
  p_partner_id    UUID,
  p_action        TEXT,
  p_review_note   TEXT DEFAULT NULL,
  p_reviewer_name TEXT DEFAULT 'Studio Operator'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reviewer_id UUID := '00000000-0000-0000-0000-000000000001'::uuid;
  v_res JSONB;
BEGIN
  v_res := public.review_partner_profile_secure(
    p_partner_id,
    v_reviewer_id,
    p_action,
    p_review_note
  );
  RETURN v_res;
END;
$$;

ALTER FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT) OWNER TO postgres;

GRANT EXECUTE ON FUNCTION public.admin_review_partner_profile_secure(UUID, TEXT, TEXT, TEXT)
  TO PUBLIC, anon, authenticated, service_role;

COMMIT;
