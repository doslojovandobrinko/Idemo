-- ============================================================================
-- IDEMO — Dual Global Creator Mutual Backup (Option A · Hard Cap 2 · MFA)
-- Migration: 20270101022000_dual_global_creator_mutual_backup.sql
--
-- Creator-Authorised Constitutional & Architecture Change:
--   1. Evolves public.creator_authority_registry from a single active Creator
--      to at most TWO (2) active Global Creator accounts acting as equal peers
--      and mutual backups for each other.
--   2. Option A Mutual Lockout Protection:
--      - Neither active Global Creator can remove, demote, or overwrite the
--        other through any UI or authenticated RPC.
--      - Adding the 2nd Global Creator and revoking a seat are strictly
--        controlled DBA / SQL Editor / service_role functions inside
--        idemo_internal (zero EXECUTE privileges for PUBLIC/anon/authenticated).
--      - Voluntary transfer is strictly scoped to the caller's OWN active row
--        (creator_user_id = auth.uid()), leaving the co-Creator untouched.
--   3. Mandatory MFA & Verification:
--      - Adding a backup Global Creator requires an active, email-verified
--        auth.users record AND verified MFA in auth.mfa_factors.
--      - Hard cap of 2 active rows enforced BOTH by advisory-locked trigger
--        (concurrent-safe) AND unique partial index per creator_user_id.
--   4. Designated Successor Preservation:
--      - Retains public.creator_designated_successor as an optional dormant
--        backup (zero privileges), distinct from ALL active Global Creators.
--
-- STAGING-FIRST: Do NOT apply to production until staging verification passes.
-- Rollback: supabase/migrations/rollbacks/20270101022000_dual_global_creator_mutual_backup_rollback.sql
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. PREFLIGHT DEPENDENCY & SAFETY CHECKS (Fail closed)
-- ============================================================================
DO $$
BEGIN
  IF pg_catalog.to_regclass('public.creator_authority_registry') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.creator_authority_registry is required.';
  END IF;

  IF pg_catalog.to_regclass('public.creator_designated_successor') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.creator_designated_successor is required.';
  END IF;

  IF pg_catalog.to_regclass('public.audit_logs') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: public.audit_logs is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.user_is_creator(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_creator(uuid) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.user_has_verified_mfa(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_has_verified_mfa(uuid) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.caller_has_fresh_aal2_mfa(integer)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.caller_has_fresh_aal2_mfa(integer) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.user_is_super_admin(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_super_admin(uuid) is required.';
  END IF;

  IF pg_catalog.to_regprocedure('idemo_internal.user_is_designated_successor(uuid)') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT_FAILED: idemo_internal.user_is_designated_successor(uuid) is required.';
  END IF;
END;
$$;

-- ============================================================================
-- 2. WIDEN CHECK CONSTRAINTS ON IMMUTABLE CREATOR LEDGER (Additive, Non-Destructive)
-- ============================================================================
DO $$
DECLARE
  v_con RECORD;
BEGIN
  -- Drop any existing CHECK constraint referencing status or authority_source
  -- using exact pg_attribute column matching (deterministic across PG versions)
  FOR v_con IN
    SELECT DISTINCT c.conname
    FROM pg_catalog.pg_constraint c
    JOIN pg_catalog.pg_class t ON t.oid = c.conrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_catalog.pg_attribute a
      ON a.attrelid = t.oid
     AND a.attnum = ANY(c.conkey)
    WHERE n.nspname = 'public'
      AND t.relname = 'creator_authority_registry'
      AND c.contype = 'c'
      AND a.attname IN ('status', 'authority_source')
  LOOP
    EXECUTE pg_catalog.format(
      'ALTER TABLE public.creator_authority_registry DROP CONSTRAINT %I',
      v_con.conname
    );
  END LOOP;
END;
$$;

ALTER TABLE public.creator_authority_registry
  ADD CONSTRAINT chk_creator_authority_status
  CHECK (status IN ('ACTIVE', 'TRANSFERRED', 'EMERGENCY_REPLACED', 'DBA_REVOKED'));

ALTER TABLE public.creator_authority_registry
  ADD CONSTRAINT chk_creator_authority_source
  CHECK (authority_source IN ('INITIAL_BOOTSTRAP', 'VOLUNTARY_TRANSFER', 'EMERGENCY_SUCCESSION', 'CO_CREATOR_BACKUP'));

-- ============================================================================
-- 3. REPLACE SINGLE-CREATOR INDEX WITH PER-USER UNIQUE INDEX + HARD CAP (2) TRIGGER
-- ============================================================================
DROP INDEX IF EXISTS public.uq_creator_authority_single_active;

-- Physically prevents the same user from occupying both Creator slots
CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_authority_active_user
  ON public.creator_authority_registry (creator_user_id)
  WHERE status = 'ACTIVE';

-- Advisory-locked trigger guarantees hard cap of AT MOST 2 ACTIVE Global Creators
CREATE OR REPLACE FUNCTION idemo_internal.enforce_max_two_active_creators()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_active_count INTEGER;
BEGIN
  IF NEW.status <> 'ACTIVE' THEN
    RETURN NEW;
  END IF;

  -- Updating an already-ACTIVE row does not increase the active count
  IF TG_OP = 'UPDATE' AND OLD.status = 'ACTIVE' THEN
    RETURN NEW;
  END IF;

  -- Serialize concurrent seat mutations across transactions
  PERFORM pg_catalog.pg_advisory_xact_lock(724100201);

  SELECT pg_catalog.count(*)::INTEGER
  INTO v_active_count
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE';

  IF v_active_count >= 2 THEN
    RAISE EXCEPTION 'CREATOR_MAX_ACTIVE_LIMIT_EXCEEDED: At most 2 active Global Creator accounts are permitted.';
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION idemo_internal.enforce_max_two_active_creators() OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.enforce_max_two_active_creators() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_max_two_active_creators ON public.creator_authority_registry;
CREATE TRIGGER trg_enforce_max_two_active_creators
  BEFORE INSERT OR UPDATE ON public.creator_authority_registry
  FOR EACH ROW
  EXECUTE FUNCTION idemo_internal.enforce_max_two_active_creators();

-- Keep table grants strictly locked down (no client/UI/service_role direct writes)
ALTER TABLE public.creator_authority_registry ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.creator_authority_registry FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.creator_authority_registry FROM service_role;
GRANT SELECT ON TABLE public.creator_authority_registry TO service_role;

-- ============================================================================
-- 4. CONTROLLED DBA / SQL EDITOR / service_role FUNCTIONS (OPTION A)
--    Neither Global Creator can grant, remove, or demote a co-Creator via UI.
-- ============================================================================

-- 4.1 Grant 2nd (Backup) Active Global Creator (MFA + Verified Email Mandatory)
CREATE OR REPLACE FUNCTION idemo_internal.grant_backup_global_creator(
  p_backup_user_id UUID,
  p_confirmation_note TEXT DEFAULT 'Authorised dual Global Creator mutual backup appointment'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.timezone('utc'::text, pg_catalog.now());
  v_active_count INTEGER := 0;
  v_primary_id UUID;
  v_user RECORD;
  v_dormant RECORD;
  v_new_id UUID;
BEGIN
  IF p_backup_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'BACKUP_USER_ID_REQUIRED',
      'message', 'A target auth.users UUID is required.'
    );
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(724100201);

  SELECT pg_catalog.count(*)::INTEGER, pg_catalog.min(creator_user_id::text)::UUID
  INTO v_active_count, v_primary_id
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE';

  IF v_active_count = 0 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INITIAL_CREATOR_REQUIRED',
      'message', 'Initialize the first Global Creator with idemo_internal.bootstrap_initial_creator_authority() before adding a backup.'
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.creator_authority_registry
    WHERE status = 'ACTIVE'
      AND creator_user_id = p_backup_user_id
  ) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CREATOR_ALREADY_ACTIVE',
      'message', 'This account is already an active Global Creator.'
    );
  END IF;

  IF v_active_count >= 2 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CREATOR_MAX_ACTIVE_LIMIT_EXCEEDED',
      'message', 'Hard cap reached: 2 active Global Creator accounts are already registered.'
    );
  END IF;

  SELECT id, pg_catalog.lower(COALESCE(email, '')) AS email, email_confirmed_at, banned_until, deleted_at
  INTO v_user
  FROM auth.users
  WHERE id = p_backup_user_id;

  IF NOT FOUND OR v_user.banned_until IS NOT NULL OR v_user.deleted_at IS NOT NULL OR v_user.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'BACKUP_ACCOUNT_NOT_VERIFIED',
      'message', 'Backup Global Creator account must exist, be active, and have a verified email address.'
    );
  END IF;

  -- Mandatory verified MFA factor for the 2nd Global Creator
  IF NOT idemo_internal.user_has_verified_mfa(v_user.id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'BACKUP_MFA_REQUIRED',
      'message', 'Backup Global Creator account must enroll and verify MFA (TOTP/WebAuthn) before activation.'
    );
  END IF;

  -- If this user was previously the dormant Designated Successor, activate that record atomically
  SELECT * INTO v_dormant
  FROM public.creator_designated_successor
  WHERE status = 'DORMANT'
    AND successor_user_id = v_user.id
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.creator_designated_successor
    SET
      status = 'ACTIVATED',
      ended_at = v_now,
      ended_by_user_id = NULL,
      ended_reason = 'Promoted to active backup Global Creator via DBA grant'
    WHERE id = v_dormant.id;
  END IF;

  INSERT INTO public.creator_authority_registry (
    creator_user_id,
    status,
    authority_source,
    granted_at,
    granted_by_user_id,
    evidence_reference
  ) VALUES (
    v_user.id,
    'ACTIVE',
    'CO_CREATOR_BACKUP',
    v_now,
    NULL,
    pg_catalog.left(COALESCE(NULLIF(pg_catalog.btrim(p_confirmation_note), ''), 'Authorised dual Global Creator mutual backup appointment'), 300)
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_user.id,
    'dba_recovery',
    'CREATOR_BACKUP_GRANTED',
    'creator_authority_registry',
    v_new_id,
    'success',
    jsonb_build_object(
      'backup_creator_user_id', v_user.id,
      'backup_creator_email', v_user.email,
      'backup_creator_mfa_verified', TRUE,
      'authority_source', 'CO_CREATOR_BACKUP',
      'active_creator_count_after', v_active_count + 1,
      'activated_dormant_successor_id', v_dormant.id,
      'note', pg_catalog.left(COALESCE(p_confirmation_note, ''), 300)
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'registry_id', v_new_id,
    'backup_creator_user_id', v_user.id,
    'backup_creator_email', v_user.email,
    'backup_creator_mfa_verified', TRUE,
    'active_creator_count', v_active_count + 1,
    'granted_at', v_now
  );
END;
$$;

ALTER FUNCTION idemo_internal.grant_backup_global_creator(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.grant_backup_global_creator(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.grant_backup_global_creator(UUID, TEXT) TO service_role;

-- 4.2 Controlled DBA Revocation (Option A: UI/co-Creator CANNOT revoke the other)
CREATE OR REPLACE FUNCTION idemo_internal.revoke_global_creator_dba_only(
  p_target_creator_user_id UUID,
  p_case_reference TEXT,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_case_ref TEXT := pg_catalog.btrim(COALESCE(p_case_reference, ''));
  v_reason TEXT := pg_catalog.btrim(COALESCE(p_reason, ''));
  v_now TIMESTAMPTZ := pg_catalog.timezone('utc'::text, pg_catalog.now());
  v_active_count INTEGER := 0;
  v_target RECORD;
BEGIN
  IF p_target_creator_user_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'TARGET_CREATOR_REQUIRED');
  END IF;

  IF pg_catalog.length(v_case_ref) < 6 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CASE_REFERENCE_REQUIRED',
      'message', 'A documented case reference (>= 6 characters) is required.'
    );
  END IF;

  IF pg_catalog.length(v_reason) < 12 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'REASON_REQUIRED',
      'message', 'A substantive documented reason (>= 12 characters) is required.'
    );
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(724100201);

  SELECT pg_catalog.count(*)::INTEGER
  INTO v_active_count
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE';

  SELECT * INTO v_target
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE'
    AND creator_user_id = p_target_creator_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'TARGET_NOT_ACTIVE_CREATOR',
      'message', 'Target user is not currently an active Global Creator.'
    );
  END IF;

  IF v_active_count <= 1 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CANNOT_REVOKE_LAST_ACTIVE_CREATOR',
      'message', 'Refusing to revoke the sole remaining active Global Creator. Appoint a backup or execute emergency succession first.'
    );
  END IF;

  UPDATE public.creator_authority_registry
  SET
    status = 'DBA_REVOKED',
    ended_at = v_now,
    ended_reason = pg_catalog.left(v_case_ref || ' | ' || v_reason, 300)
  WHERE id = v_target.id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_target.creator_user_id,
    'dba_recovery',
    'CREATOR_AUTHORITY_DBA_REVOKED',
    'creator_authority_registry',
    v_target.id,
    'success',
    jsonb_build_object(
      'case_reference', v_case_ref,
      'revoked_creator_user_id', v_target.creator_user_id,
      'reason', pg_catalog.left(v_reason, 300),
      'active_creator_count_after', v_active_count - 1
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'revoked_registry_id', v_target.id,
    'revoked_creator_user_id', v_target.creator_user_id,
    'active_creator_count', v_active_count - 1,
    'revoked_at', v_now
  );
END;
$$;

ALTER FUNCTION idemo_internal.revoke_global_creator_dba_only(UUID, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.revoke_global_creator_dba_only(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.revoke_global_creator_dba_only(UUID, TEXT, TEXT) TO service_role;

-- ============================================================================
-- 5. UPDATE CONTINUITY RPCs FOR DUAL ACTIVE GLOBAL CREATORS
--    Preserves ALL existing signatures for backward compatibility.
-- ============================================================================

-- 5.1 Read-Only Continuity Status RPC (returns active_creators array + legacy active_creator)
CREATE OR REPLACE FUNCTION public.idemo_get_creator_continuity_status_secure()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_is_creator BOOLEAN := FALSE;
  v_is_super BOOLEAN := FALSE;
  v_is_successor BOOLEAN := FALSE;
  v_active_count INTEGER := 0;
  v_active_creator RECORD;
  v_active_creators JSONB := '[]'::jsonb;
  v_dormant RECORD;
  v_history JSONB := '[]'::jsonb;
  v_caller_has_mfa BOOLEAN := FALSE;
  v_caller_fresh_mfa BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'UNAUTHORIZED');
  END IF;

  v_is_creator := idemo_internal.user_is_creator(v_caller_id);
  v_is_super := idemo_internal.user_is_super_admin(v_caller_id);
  v_is_successor := idemo_internal.user_is_designated_successor(v_caller_id);

  IF NOT v_is_creator AND NOT v_is_super AND NOT v_is_successor THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN');
  END IF;

  v_caller_has_mfa := idemo_internal.user_has_verified_mfa(v_caller_id);
  v_caller_fresh_mfa := idemo_internal.caller_has_fresh_aal2_mfa(600);

  SELECT pg_catalog.count(*)::INTEGER
  INTO v_active_count
  FROM public.creator_authority_registry car
  WHERE car.status = 'ACTIVE';

  -- Legacy single-object field prefers the caller's own seat if caller is an active Creator
  SELECT car.id, car.creator_user_id, car.authority_source, car.granted_at, pg_catalog.lower(COALESCE(u.email, '')) AS email
  INTO v_active_creator
  FROM public.creator_authority_registry car
  JOIN auth.users u ON u.id = car.creator_user_id
  WHERE car.status = 'ACTIVE'
  ORDER BY (car.creator_user_id = v_caller_id) DESC, car.granted_at ASC
  LIMIT 1;

  IF v_is_creator OR v_is_super THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'user_id', car.creator_user_id,
          'email', pg_catalog.lower(COALESCE(u.email, '')),
          'authority_source', car.authority_source,
          'granted_at', car.granted_at,
          'mfa_verified', idemo_internal.user_has_verified_mfa(car.creator_user_id),
          'is_caller', (car.creator_user_id = v_caller_id)
        )
        ORDER BY car.granted_at ASC, car.id ASC
      ),
      '[]'::jsonb
    )
    INTO v_active_creators
    FROM public.creator_authority_registry car
    JOIN auth.users u ON u.id = car.creator_user_id
    WHERE car.status = 'ACTIVE';
  ELSE
    -- Dormant successor sees count only — never active Creator emails or UUIDs
    v_active_creators := '[]'::jsonb;
  END IF;

  SELECT cds.id, cds.successor_user_id, cds.nominated_at, cds.nomination_note, pg_catalog.lower(COALESCE(u.email, '')) AS email,
         (u.email_confirmed_at IS NOT NULL AND u.banned_until IS NULL AND u.deleted_at IS NULL) AS account_verified
  INTO v_dormant
  FROM public.creator_designated_successor cds
  JOIN auth.users u ON u.id = cds.successor_user_id
  WHERE cds.status = 'DORMANT'
  LIMIT 1;

  IF v_is_creator OR v_is_super THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'action', al.action,
          'result', al.result,
          'created_at', al.created_at,
          'summary', COALESCE(al.safe_metadata, '{}'::jsonb)
        )
        ORDER BY al.created_at DESC
      ),
      '[]'::jsonb
    ) INTO v_history
    FROM (
      SELECT action, result, created_at, safe_metadata
      FROM public.audit_logs
      WHERE action IN (
        'CREATOR_AUTHORITY_INITIALIZED',
        'CREATOR_BACKUP_GRANTED',
        'CREATOR_AUTHORITY_DBA_REVOKED',
        'CREATOR_SUCCESSOR_NOMINATED',
        'CREATOR_SUCCESSOR_REPLACED',
        'CREATOR_SUCCESSOR_REVOKED',
        'CREATOR_AUTHORITY_VOLUNTARY_TRANSFER',
        'CREATOR_AUTHORITY_EMERGENCY_SUCCESSION'
      )
      ORDER BY created_at DESC
      LIMIT 20
    ) al;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'is_creator', v_is_creator,
    'is_super_admin', v_is_super,
    'is_designated_successor', v_is_successor,
    'can_manage_succession', v_is_creator,
    'creator_initialized', (v_active_count > 0),
    'mutual_backup_mode', TRUE,
    'max_active_creators', 2,
    'active_creator_count', v_active_count,
    'can_remove_co_creator_from_ui', FALSE,
    'caller_mfa_verified', v_caller_has_mfa,
    'caller_fresh_mfa_ready', v_caller_fresh_mfa,
    'active_creator', CASE
      WHEN v_active_creator.id IS NULL THEN NULL
      WHEN v_is_creator OR v_is_super THEN jsonb_build_object(
        'user_id', v_active_creator.creator_user_id,
        'email', v_active_creator.email,
        'authority_source', v_active_creator.authority_source,
        'granted_at', v_active_creator.granted_at,
        'mfa_verified', idemo_internal.user_has_verified_mfa(v_active_creator.creator_user_id)
      )
      ELSE jsonb_build_object('assigned', TRUE)
    END,
    'active_creators', v_active_creators,
    'designated_successor', CASE
      WHEN v_dormant.id IS NULL THEN NULL
      WHEN v_is_creator OR v_is_super OR v_is_successor THEN jsonb_build_object(
        'id', v_dormant.id,
        'user_id', v_dormant.successor_user_id,
        'email', v_dormant.email,
        'status', 'DORMANT',
        'nominated_at', v_dormant.nominated_at,
        'nomination_note', v_dormant.nomination_note,
        'account_verified', v_dormant.account_verified,
        'mfa_verified', idemo_internal.user_has_verified_mfa(v_dormant.successor_user_id),
        'operational_privileges_granted', FALSE,
        'can_self_activate', FALSE
      )
      ELSE NULL
    END,
    'history', v_history
  );
END;
$$;

ALTER FUNCTION public.idemo_get_creator_continuity_status_secure() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_get_creator_continuity_status_secure() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_get_creator_continuity_status_secure() TO authenticated, service_role;

-- 5.2 Nominate Dormant Designated Successor (must be distinct from ALL active Global Creators)
CREATE OR REPLACE FUNCTION public.idemo_nominate_designated_successor_secure(
  p_successor_email TEXT,
  p_nomination_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_email TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_successor_email, '')));
  v_note TEXT := NULLIF(pg_catalog.left(pg_catalog.btrim(COALESCE(p_nomination_note, '')), 300), '');
  v_target RECORD;
  v_prev RECORD;
  v_new_id UUID;
  v_now TIMESTAMPTZ := pg_catalog.timezone('utc'::text, pg_catalog.now());
  v_was_replacement BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL OR NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only an active Global Creator may nominate or replace a Designated Successor.'
    );
  END IF;

  IF v_email = '' OR pg_catalog.strpos(v_email, '@') = 0 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'INVALID_EMAIL',
      'message', 'Enter a valid individual email address for the Designated Successor.'
    );
  END IF;

  SELECT id, pg_catalog.lower(COALESCE(email, '')) AS email, email_confirmed_at, banned_until, deleted_at
  INTO v_target
  FROM auth.users
  WHERE pg_catalog.lower(COALESCE(email, '')) = v_email
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'ACCOUNT_NOT_FOUND',
      'message', 'No verified IDEMO user account exists for this email address. The successor must hold an independent verified account first.'
    );
  END IF;

  IF v_target.id = v_caller_id THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_MUST_BE_INDEPENDENT_ACCOUNT',
      'message', 'The Designated Successor must be a separate, independent verified account.'
    );
  END IF;

  -- Prevent nominating any account that already holds an active Global Creator seat
  IF EXISTS (
    SELECT 1
    FROM public.creator_authority_registry
    WHERE status = 'ACTIVE'
      AND creator_user_id = v_target.id
  ) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_CANNOT_BE_ACTIVE_CREATOR',
      'message', 'This account is already an active Global Creator. Choose a separate independent account as the dormant Designated Successor.'
    );
  END IF;

  IF v_target.banned_until IS NOT NULL OR v_target.deleted_at IS NOT NULL OR v_target.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'ACCOUNT_NOT_VERIFIED',
      'message', 'The target account must be active and email-verified before nomination.'
    );
  END IF;

  IF NOT idemo_internal.user_has_verified_mfa(v_target.id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_MFA_REQUIRED',
      'message', 'The Designated Successor account must enroll and verify Multi-Factor Authentication (MFA) before nomination.'
    );
  END IF;

  SELECT * INTO v_prev
  FROM public.creator_designated_successor
  WHERE status = 'DORMANT'
  FOR UPDATE;

  IF FOUND THEN
    IF v_prev.successor_user_id = v_target.id THEN
      RETURN jsonb_build_object(
        'success', TRUE,
        'id', v_prev.id,
        'successor_user_id', v_target.id,
        'successor_email', v_target.email,
        'status', 'DORMANT',
        'replaced_previous', FALSE,
        'operational_privileges_granted', FALSE,
        'message', 'This account is already the active dormant Designated Successor.'
      );
    END IF;

    v_was_replacement := TRUE;
    UPDATE public.creator_designated_successor
    SET
      status = 'REPLACED',
      ended_at = v_now,
      ended_by_user_id = v_caller_id,
      ended_reason = 'Replaced by Creator with a new Designated Successor'
    WHERE id = v_prev.id;

    INSERT INTO public.audit_logs (
      actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
    ) VALUES (
      v_caller_id,
      'creator',
      'CREATOR_SUCCESSOR_REPLACED',
      'creator_designated_successor',
      v_prev.id,
      'success',
      jsonb_build_object(
        'previous_successor_user_id', v_prev.successor_user_id,
        'new_successor_user_id', v_target.id,
        'new_successor_email', v_target.email
      )
    );
  END IF;

  INSERT INTO public.creator_designated_successor (
    successor_user_id,
    nominated_by_creator_id,
    status,
    nomination_note,
    nominated_at
  ) VALUES (
    v_target.id,
    v_caller_id,
    'DORMANT',
    v_note,
    v_now
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_SUCCESSOR_NOMINATED',
    'creator_designated_successor',
    v_new_id,
    'success',
    jsonb_build_object(
      'successor_user_id', v_target.id,
      'successor_email', v_target.email,
      'status', 'DORMANT',
      'operational_privileges_granted', FALSE,
      'replaced_previous', v_was_replacement,
      'note', v_note
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'id', v_new_id,
    'successor_user_id', v_target.id,
    'successor_email', v_target.email,
    'status', 'DORMANT',
    'replaced_previous', v_was_replacement,
    'operational_privileges_granted', FALSE,
    'nominated_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_nominate_designated_successor_secure(TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_nominate_designated_successor_secure(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_nominate_designated_successor_secure(TEXT, TEXT) TO authenticated, service_role;

-- 5.3 Voluntary Atomic Creator Transfer — SCOPED STRICTLY TO CALLER'S OWN SEAT
--     Never touches, removes, or demotes the other active co-Creator (Option A).
CREATE OR REPLACE FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(
  p_expected_successor_email TEXT,
  p_confirmation_phrase TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_expected_email TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_expected_successor_email, '')));
  v_phrase TEXT := pg_catalog.upper(pg_catalog.btrim(COALESCE(p_confirmation_phrase, '')));
  v_reason TEXT := COALESCE(NULLIF(pg_catalog.left(pg_catalog.btrim(COALESCE(p_reason, '')), 300), ''), 'Voluntary Creator seat transfer');
  v_now TIMESTAMPTZ := pg_catalog.timezone('utc'::text, pg_catalog.now());
  v_active RECORD;
  v_dormant RECORD;
  v_successor_user RECORD;
  v_new_registry_id UUID;
  v_active_count_after INTEGER := 0;
BEGIN
  IF v_caller_id IS NULL OR NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only an active Global Creator may transfer their own seat.'
    );
  END IF;

  IF v_phrase <> 'TRANSFER CREATOR AUTHORITY' THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'CONFIRMATION_PHRASE_REQUIRED',
      'message', 'Type the exact confirmation phrase: TRANSFER CREATOR AUTHORITY'
    );
  END IF;

  IF NOT idemo_internal.caller_has_fresh_aal2_mfa(600) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FRESH_MFA_REQUIRED',
      'message', 'Complete a fresh Multi-Factor Authentication (MFA / AAL2) verification within the last 10 minutes before transferring Creator authority.'
    );
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(724100201);

  -- Option A invariant: lock and transfer ONLY the caller's own active row
  SELECT * INTO v_active
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE'
    AND creator_user_id = v_caller_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'FORBIDDEN_CREATOR_ONLY');
  END IF;

  SELECT * INTO v_dormant
  FROM public.creator_designated_successor
  WHERE status = 'DORMANT'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'NO_DORMANT_SUCCESSOR',
      'message', 'Nominate a verified Designated Successor before initiating a transfer.'
    );
  END IF;

  SELECT id, pg_catalog.lower(COALESCE(email, '')) AS email, email_confirmed_at, banned_until, deleted_at
  INTO v_successor_user
  FROM auth.users
  WHERE id = v_dormant.successor_user_id;

  IF NOT FOUND OR v_successor_user.id = v_caller_id OR v_successor_user.banned_until IS NOT NULL OR v_successor_user.deleted_at IS NOT NULL OR v_successor_user.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_ACCOUNT_INVALID',
      'message', 'The Designated Successor account is no longer active or verified.'
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.creator_authority_registry
    WHERE status = 'ACTIVE'
      AND creator_user_id = v_successor_user.id
  ) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_ALREADY_ACTIVE_CREATOR',
      'message', 'The Designated Successor already holds an active Global Creator seat.'
    );
  END IF;

  IF v_expected_email = '' OR v_expected_email <> v_successor_user.email THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_EMAIL_MISMATCH',
      'message', 'The confirmed email must match the currently nominated Designated Successor.'
    );
  END IF;

  IF NOT idemo_internal.user_has_verified_mfa(v_successor_user.id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_MFA_REQUIRED',
      'message', 'The Designated Successor must maintain a verified MFA factor to receive Creator authority.'
    );
  END IF;

  -- Atomic transfer of caller's seat only (co-Creator row, if present, stays untouched)
  UPDATE public.creator_authority_registry
  SET
    status = 'TRANSFERRED',
    ended_at = v_now,
    ended_reason = v_reason
  WHERE id = v_active.id;

  UPDATE public.creator_designated_successor
  SET
    status = 'ACTIVATED',
    ended_at = v_now,
    ended_by_user_id = v_caller_id,
    ended_reason = v_reason
  WHERE id = v_dormant.id;

  INSERT INTO public.creator_authority_registry (
    creator_user_id,
    status,
    authority_source,
    granted_at,
    granted_by_user_id,
    evidence_reference
  ) VALUES (
    v_successor_user.id,
    'ACTIVE',
    'VOLUNTARY_TRANSFER',
    v_now,
    v_caller_id,
    v_reason
  )
  RETURNING id INTO v_new_registry_id;

  SELECT pg_catalog.count(*)::INTEGER
  INTO v_active_count_after
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE';

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_caller_id,
    'creator',
    'CREATOR_AUTHORITY_VOLUNTARY_TRANSFER',
    'creator_authority_registry',
    v_new_registry_id,
    'success',
    jsonb_build_object(
      'previous_creator_user_id', v_caller_id,
      'new_creator_user_id', v_successor_user.id,
      'new_creator_email', v_successor_user.email,
      'activated_successor_record_id', v_dormant.id,
      'active_creator_count_after', v_active_count_after,
      'fresh_aal2_verified', TRUE,
      'reason', v_reason
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'new_registry_id', v_new_registry_id,
    'previous_creator_user_id', v_caller_id,
    'new_creator_user_id', v_successor_user.id,
    'new_creator_email', v_successor_user.email,
    'active_creator_count', v_active_count_after,
    'transferred_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) TO authenticated, service_role;

-- 5.4 Emergency Custodian Succession — keeps exact 5-arg signature; fails closed when >1 active
CREATE OR REPLACE FUNCTION idemo_internal.execute_emergency_creator_succession(
  p_case_reference TEXT,
  p_custodian_1_name TEXT,
  p_custodian_2_name TEXT,
  p_verification_evidence_summary TEXT,
  p_expected_successor_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_case_ref TEXT := pg_catalog.btrim(COALESCE(p_case_reference, ''));
  v_cust1 TEXT := pg_catalog.btrim(COALESCE(p_custodian_1_name, ''));
  v_cust2 TEXT := pg_catalog.btrim(COALESCE(p_custodian_2_name, ''));
  v_evidence TEXT := pg_catalog.btrim(COALESCE(p_verification_evidence_summary, ''));
  v_now TIMESTAMPTZ := pg_catalog.timezone('utc'::text, pg_catalog.now());
  v_active_count INTEGER := 0;
  v_active RECORD;
  v_dormant RECORD;
  v_successor_user RECORD;
  v_new_registry_id UUID;
BEGIN
  IF pg_catalog.length(v_case_ref) < 6 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'CASE_REFERENCE_REQUIRED', 'message', 'A documented case reference (>= 6 characters) is required.');
  END IF;

  IF pg_catalog.length(v_cust1) < 3 OR pg_catalog.length(v_cust2) < 3 OR pg_catalog.lower(v_cust1) = pg_catalog.lower(v_cust2) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'INDEPENDENT_CUSTODIANS_REQUIRED', 'message', 'Two distinct, named independent custodians are required to verify emergency succession.');
  END IF;

  IF pg_catalog.length(v_evidence) < 20 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'VERIFICATION_EVIDENCE_REQUIRED', 'message', 'A substantive documented verification summary (>= 20 characters) is required; inactivity alone is never sufficient.');
  END IF;

  IF p_expected_successor_user_id IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'EXPECTED_SUCCESSOR_UUID_REQUIRED');
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(724100201);

  SELECT pg_catalog.count(*)::INTEGER
  INTO v_active_count
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE';

  IF v_active_count = 0 THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NO_ACTIVE_CREATOR_REGISTERED');
  END IF;

  IF v_active_count > 1 THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'TARGET_CREATOR_REQUIRED_WHEN_MULTIPLE_ACTIVE',
      'message', 'Two active Global Creators are registered. First revoke the inaccessible seat via idemo_internal.revoke_global_creator_dba_only(), then grant or activate the replacement.'
    );
  END IF;

  SELECT * INTO v_active
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE'
  FOR UPDATE;

  SELECT * INTO v_dormant
  FROM public.creator_designated_successor
  WHERE status = 'DORMANT'
  FOR UPDATE;

  IF NOT FOUND OR v_dormant.successor_user_id <> p_expected_successor_user_id THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'SUCCESSOR_MISMATCH_OR_NONE_DORMANT',
      'message', 'Emergency succession may only activate the exact Creator-nominated dormant Designated Successor.'
    );
  END IF;

  SELECT id, pg_catalog.lower(COALESCE(email, '')) AS email, email_confirmed_at, banned_until, deleted_at
  INTO v_successor_user
  FROM auth.users
  WHERE id = v_dormant.successor_user_id;

  IF NOT FOUND OR v_successor_user.id = v_active.creator_user_id OR v_successor_user.banned_until IS NOT NULL OR v_successor_user.deleted_at IS NOT NULL OR v_successor_user.email_confirmed_at IS NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'SUCCESSOR_ACCOUNT_INVALID');
  END IF;

  IF NOT idemo_internal.user_has_verified_mfa(v_successor_user.id) THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'SUCCESSOR_MFA_REQUIRED', 'message', 'Designated Successor must have verified MFA.');
  END IF;

  UPDATE public.creator_authority_registry
  SET
    status = 'EMERGENCY_REPLACED',
    ended_at = v_now,
    ended_reason = pg_catalog.left('Emergency Custodian Succession (' || v_case_ref || ')', 300)
  WHERE id = v_active.id;

  UPDATE public.creator_designated_successor
  SET
    status = 'ACTIVATED',
    ended_at = v_now,
    ended_by_user_id = NULL,
    ended_reason = pg_catalog.left('Emergency Custodian Succession (' || v_case_ref || ')', 300)
  WHERE id = v_dormant.id;

  INSERT INTO public.creator_authority_registry (
    creator_user_id,
    status,
    authority_source,
    granted_at,
    granted_by_user_id,
    evidence_reference
  ) VALUES (
    v_successor_user.id,
    'ACTIVE',
    'EMERGENCY_SUCCESSION',
    v_now,
    NULL,
    pg_catalog.left(v_case_ref || ' | Custodians: ' || v_cust1 || ', ' || v_cust2, 300)
  )
  RETURNING id INTO v_new_registry_id;

  INSERT INTO public.audit_logs (
    actor_auth_user_id, actor_role, action, resource_type, resource_id, result, safe_metadata
  ) VALUES (
    v_successor_user.id,
    'emergency_custodian_recovery',
    'CREATOR_AUTHORITY_EMERGENCY_SUCCESSION',
    'creator_authority_registry',
    v_new_registry_id,
    'success',
    jsonb_build_object(
      'case_reference', v_case_ref,
      'custodian_1', v_cust1,
      'custodian_2', v_cust2,
      'verification_evidence_summary', pg_catalog.left(v_evidence, 500),
      'previous_creator_user_id', v_active.creator_user_id,
      'new_creator_user_id', v_successor_user.id,
      'new_creator_email', v_successor_user.email,
      'activated_successor_record_id', v_dormant.id
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'new_registry_id', v_new_registry_id,
    'case_reference', v_case_ref,
    'previous_creator_user_id', v_active.creator_user_id,
    'new_creator_user_id', v_successor_user.id,
    'new_creator_email', v_successor_user.email,
    'activated_at', v_now
  );
END;
$$;

ALTER FUNCTION idemo_internal.execute_emergency_creator_succession(TEXT, TEXT, TEXT, TEXT, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION idemo_internal.execute_emergency_creator_succession(TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION idemo_internal.execute_emergency_creator_succession(TEXT, TEXT, TEXT, TEXT, UUID) TO service_role;

-- ============================================================================
-- 6. POSTFLIGHT SECURITY ASSERTIONS (Fail closed on privilege boundaries)
-- ============================================================================
DO $$
DECLARE
  v_fn TEXT;
  v_dba_fns TEXT[] := ARRAY[
    'idemo_internal.grant_backup_global_creator(uuid,text)',
    'idemo_internal.revoke_global_creator_dba_only(uuid,text,text)',
    'idemo_internal.execute_emergency_creator_succession(text,text,text,text,uuid)',
    'idemo_internal.enforce_max_two_active_creators()'
  ];
BEGIN
  IF pg_catalog.to_regclass('public.uq_creator_authority_single_active') IS NOT NULL THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: legacy uq_creator_authority_single_active index must be removed.';
  END IF;

  IF pg_catalog.to_regclass('public.uq_creator_authority_active_user') IS NULL THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: uq_creator_authority_active_user index missing.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'creator_authority_registry'
      AND t.tgname = 'trg_enforce_max_two_active_creators'
      AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: trg_enforce_max_two_active_creators trigger missing.';
  END IF;

  FOREACH v_fn IN ARRAY v_dba_fns LOOP
    IF pg_catalog.has_function_privilege('anon', v_fn, 'EXECUTE')
       OR pg_catalog.has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'POSTFLIGHT_FAILED: % must not be executable by anon or authenticated.', v_fn;
    END IF;
  END LOOP;

  IF pg_catalog.has_table_privilege('anon', 'public.creator_authority_registry', 'INSERT')
     OR pg_catalog.has_table_privilege('authenticated', 'public.creator_authority_registry', 'INSERT')
     OR pg_catalog.has_table_privilege('authenticated', 'public.creator_authority_registry', 'UPDATE')
     OR pg_catalog.has_table_privilege('authenticated', 'public.creator_authority_registry', 'DELETE')
     OR pg_catalog.has_table_privilege('service_role', 'public.creator_authority_registry', 'DELETE') THEN
    RAISE EXCEPTION 'POSTFLIGHT_FAILED: public.creator_authority_registry direct write privileges detected.';
  END IF;
END;
$$;

COMMIT;
