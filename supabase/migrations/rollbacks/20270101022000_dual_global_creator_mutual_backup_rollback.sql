-- ============================================================================
-- IDEMO — Rollback: Dual Global Creator Mutual Backup
-- Rollback for: 20270101022000_dual_global_creator_mutual_backup.sql
--
-- SAFE FAIL-CLOSED ROLLBACK:
--   - Refuses to execute if more than 1 ACTIVE Global Creator exists.
--     Explicitly revoke one seat first using:
--       SELECT idemo_internal.revoke_global_creator_dba_only(<uuid>, '<case_ref>', '<reason>');
--   - Never deletes immutable history rows from public.creator_authority_registry.
--   - Restores single-active index uq_creator_authority_single_active and the
--     original 20261226070000 continuity RPC bodies.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_active_count INTEGER := 0;
BEGIN
  IF pg_catalog.to_regclass('public.creator_authority_registry') IS NULL THEN
    RAISE EXCEPTION 'ROLLBACK_FAILED: public.creator_authority_registry does not exist.';
  END IF;

  SELECT pg_catalog.count(*)::INTEGER
  INTO v_active_count
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE';

  IF v_active_count > 1 THEN
    RAISE EXCEPTION 'ROLLBACK_BLOCKED_MULTIPLE_ACTIVE_CREATORS: % active Global Creators exist. Revoke one seat explicitly via idemo_internal.revoke_global_creator_dba_only() before rolling back.', v_active_count;
  END IF;
END;
$$;

-- Drop Option A DBA-only helper functions & cap trigger
DROP TRIGGER IF EXISTS trg_enforce_max_two_active_creators ON public.creator_authority_registry;
DROP FUNCTION IF EXISTS idemo_internal.enforce_max_two_active_creators();
DROP FUNCTION IF EXISTS idemo_internal.grant_backup_global_creator(UUID, TEXT);
DROP FUNCTION IF EXISTS idemo_internal.revoke_global_creator_dba_only(UUID, TEXT, TEXT);

-- Restore single-active index
DROP INDEX IF EXISTS public.uq_creator_authority_active_user;
CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_authority_single_active
  ON public.creator_authority_registry ((1))
  WHERE status = 'ACTIVE';

-- Narrow CHECK constraints ONLY if no immutable ledger rows reference the new values
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.creator_authority_registry WHERE status = 'DBA_REVOKED'
  ) THEN
    ALTER TABLE public.creator_authority_registry DROP CONSTRAINT IF EXISTS chk_creator_authority_status;
    ALTER TABLE public.creator_authority_registry
      ADD CONSTRAINT chk_creator_authority_status
      CHECK (status IN ('ACTIVE', 'TRANSFERRED', 'EMERGENCY_REPLACED'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.creator_authority_registry WHERE authority_source = 'CO_CREATOR_BACKUP'
  ) THEN
    ALTER TABLE public.creator_authority_registry DROP CONSTRAINT IF EXISTS chk_creator_authority_source;
    ALTER TABLE public.creator_authority_registry
      ADD CONSTRAINT chk_creator_authority_source
      CHECK (authority_source IN ('INITIAL_BOOTSTRAP', 'VOLUNTARY_TRANSFER', 'EMERGENCY_SUCCESSION'));
  END IF;
END;
$$;

-- Restore original 20261226070000 idemo_get_creator_continuity_status_secure()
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
  v_active_creator RECORD;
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

  SELECT car.id, car.creator_user_id, car.authority_source, car.granted_at, pg_catalog.lower(COALESCE(u.email, '')) AS email
  INTO v_active_creator
  FROM public.creator_authority_registry car
  JOIN auth.users u ON u.id = car.creator_user_id
  WHERE car.status = 'ACTIVE'
  LIMIT 1;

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
        'CREATOR_SUCCESSOR_NOMINATED',
        'CREATOR_SUCCESSOR_REPLACED',
        'CREATOR_SUCCESSOR_REVOKED',
        'CREATOR_AUTHORITY_VOLUNTARY_TRANSFER',
        'CREATOR_AUTHORITY_EMERGENCY_SUCCESSION'
      )
      ORDER BY created_at DESC
      LIMIT 15
    ) al;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'is_creator', v_is_creator,
    'is_super_admin', v_is_super,
    'is_designated_successor', v_is_successor,
    'can_manage_succession', v_is_creator,
    'creator_initialized', (v_active_creator.id IS NOT NULL),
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

-- Restore original 20261226070000 idemo_nominate_designated_successor_secure()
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
      'message', 'Only the active Creator may nominate or replace a Designated Successor.'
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

-- Restore original 20261226070000 idemo_transfer_creator_authority_voluntary_secure()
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
  v_reason TEXT := COALESCE(NULLIF(pg_catalog.left(pg_catalog.btrim(COALESCE(p_reason, '')), 300), ''), 'Voluntary Creator authority transfer');
  v_now TIMESTAMPTZ := pg_catalog.timezone('utc'::text, pg_catalog.now());
  v_active RECORD;
  v_dormant RECORD;
  v_successor_user RECORD;
  v_new_registry_id UUID;
BEGIN
  IF v_caller_id IS NULL OR NOT idemo_internal.user_is_creator(v_caller_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'FORBIDDEN_CREATOR_ONLY',
      'message', 'Only the active Creator may execute a voluntary Creator transfer.'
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

  SELECT * INTO v_active
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE'
  FOR UPDATE;

  IF NOT FOUND OR v_active.creator_user_id <> v_caller_id THEN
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
    'transferred_at', v_now
  );
END;
$$;

ALTER FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.idemo_transfer_creator_authority_voluntary_secure(TEXT, TEXT, TEXT) TO authenticated, service_role;

-- Restore original 20261226070000 idemo_internal.execute_emergency_creator_succession()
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

  SELECT * INTO v_active
  FROM public.creator_authority_registry
  WHERE status = 'ACTIVE'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'NO_ACTIVE_CREATOR_REGISTERED');
  END IF;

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

COMMIT;
