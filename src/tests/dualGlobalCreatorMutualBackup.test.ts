/**
 * IDEMO — Dual Global Creator Mutual Backup (Option A · Hard Cap 2 · MFA) Test Suite
 *
 * Executes the ACTUAL migration & rollback SQL inside in-memory PostgreSQL (PGlite).
 * NOTE: PGlite tests are SIMULATED local PostgreSQL verification — NOT live Supabase staging verification.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20270101022000_dual_global_creator_mutual_backup.sql'
);
const ROLLBACK_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/rollbacks/20270101022000_dual_global_creator_mutual_backup_rollback.sql'
);

const UID = {
  creator1: '10000000-0000-4000-8000-000000000001',
  creator2: '10000000-0000-4000-8000-000000000002',
  creator3: '10000000-0000-4000-8000-000000000003',
  noMfa: '10000000-0000-4000-8000-000000000004',
  unverified: '10000000-0000-4000-8000-000000000005',
  successor: '10000000-0000-4000-8000-000000000006',
  regularUser: '10000000-0000-4000-8000-000000000007',
};

let passed = 0;

async function test(name: string, fn: () => Promise<void> | void) {
  await fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

async function setAuthContext(
  db: PGlite,
  uid: string | null,
  aal: 'aal1' | 'aal2' = 'aal1',
  freshMfaTs?: number
) {
  const claims = uid
    ? {
        sub: uid,
        role: 'authenticated',
        aal,
        ...(freshMfaTs
          ? { amr: [{ method: 'totp', timestamp: freshMfaTs }] }
          : { amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }] }),
      }
    : {};
  await db.exec(`
    SELECT set_config('request.jwt.claim.sub', ${uid ? `'${uid}'` : "''"}, FALSE);
    SELECT set_config('request.jwt.claims', '${JSON.stringify(claims).replace(/'/g, "''")}', FALSE);
  `);
}

async function bootstrapBaseline(db: PGlite) {
  await db.exec(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
    END;
    $$;

    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE SCHEMA IF NOT EXISTS idemo_internal;

    CREATE TABLE auth.users (
      id UUID PRIMARY KEY,
      email TEXT,
      email_confirmed_at TIMESTAMPTZ,
      banned_until TIMESTAMPTZ,
      deleted_at TIMESTAMPTZ,
      raw_app_meta_data JSONB DEFAULT '{}'::jsonb
    );

    CREATE TABLE auth.mfa_factors (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES auth.users(id),
      status TEXT NOT NULL
    );

    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS UUID
    LANGUAGE sql
    STABLE
    AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', TRUE), '')::UUID;
    $$;

    CREATE TABLE public.audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_auth_user_id UUID,
      actor_role TEXT,
      action TEXT,
      resource_type TEXT,
      resource_id UUID,
      result TEXT,
      safe_metadata JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
    );

    CREATE TABLE public.creator_authority_registry (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      creator_user_id UUID NOT NULL REFERENCES auth.users(id),
      status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'TRANSFERRED', 'EMERGENCY_REPLACED')),
      authority_source TEXT NOT NULL CHECK (authority_source IN ('INITIAL_BOOTSTRAP', 'VOLUNTARY_TRANSFER', 'EMERGENCY_SUCCESSION')),
      granted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
      granted_by_user_id UUID NULL REFERENCES auth.users(id),
      ended_at TIMESTAMPTZ NULL,
      ended_reason TEXT NULL,
      evidence_reference TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
    );

    CREATE UNIQUE INDEX uq_creator_authority_single_active
      ON public.creator_authority_registry ((1))
      WHERE status = 'ACTIVE';

    ALTER TABLE public.creator_authority_registry ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON TABLE public.creator_authority_registry FROM PUBLIC, anon, authenticated;
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.creator_authority_registry FROM service_role;
    GRANT SELECT ON TABLE public.creator_authority_registry TO service_role;

    CREATE TABLE public.creator_designated_successor (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      successor_user_id UUID NOT NULL REFERENCES auth.users(id),
      nominated_by_creator_id UUID NOT NULL REFERENCES auth.users(id),
      status TEXT NOT NULL CHECK (status IN ('DORMANT', 'REPLACED', 'REVOKED', 'ACTIVATED')),
      nomination_note TEXT NULL,
      nominated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
      ended_at TIMESTAMPTZ NULL,
      ended_by_user_id UUID NULL REFERENCES auth.users(id),
      ended_reason TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
      CONSTRAINT chk_creator_successor_independent_account CHECK (successor_user_id <> nominated_by_creator_id)
    );

    CREATE UNIQUE INDEX uq_creator_successor_single_dormant
      ON public.creator_designated_successor ((1))
      WHERE status = 'DORMANT';

    CREATE OR REPLACE FUNCTION idemo_internal.prevent_creator_ledger_delete()
    RETURNS TRIGGER LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'CREATOR_LEDGER_IMMUTABLE';
    END;
    $$;

    CREATE TRIGGER trg_prevent_creator_authority_delete
      BEFORE DELETE ON public.creator_authority_registry
      FOR EACH ROW EXECUTE FUNCTION idemo_internal.prevent_creator_ledger_delete();

    CREATE OR REPLACE FUNCTION idemo_internal.user_has_verified_mfa(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT EXISTS (
        SELECT 1 FROM auth.mfa_factors mf
        WHERE mf.user_id = p_user_id AND LOWER(mf.status) = 'verified'
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.caller_has_fresh_aal2_mfa(p_max_age_seconds INTEGER DEFAULT 600)
    RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
    DECLARE
      v_claims JSONB;
      v_amr JSONB;
      v_entry JSONB;
      v_ts BIGINT;
      v_now BIGINT := EXTRACT(EPOCH FROM timezone('utc'::text, now()))::BIGINT;
    BEGIN
      IF auth.uid() IS NULL OR NOT idemo_internal.user_has_verified_mfa(auth.uid()) THEN
        RETURN FALSE;
      END IF;
      v_claims := NULLIF(current_setting('request.jwt.claims', TRUE), '')::jsonb;
      IF COALESCE(LOWER(v_claims ->> 'aal'), '') <> 'aal2' THEN
        RETURN FALSE;
      END IF;
      v_amr := v_claims -> 'amr';
      IF v_amr IS NULL OR jsonb_typeof(v_amr) <> 'array' THEN
        RETURN FALSE;
      END IF;
      FOR v_entry IN SELECT value FROM jsonb_array_elements(v_amr) LOOP
        IF LOWER(COALESCE(v_entry ->> 'method', '')) IN ('totp', 'webauthn', 'mfa') THEN
          v_ts := (v_entry ->> 'timestamp')::BIGINT;
          IF v_ts > 0 AND (v_now - v_ts) <= LEAST(COALESCE(p_max_age_seconds, 600), 600) THEN
            RETURN TRUE;
          END IF;
        END IF;
      END LOOP;
      RETURN FALSE;
    END;
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_creator(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT EXISTS (
        SELECT 1
        FROM public.creator_authority_registry car
        JOIN auth.users u ON u.id = car.creator_user_id
        WHERE car.status = 'ACTIVE'
          AND car.creator_user_id = p_user_id
          AND u.banned_until IS NULL
          AND u.deleted_at IS NULL
          AND u.email_confirmed_at IS NOT NULL
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_super_admin(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT EXISTS (
        SELECT 1 FROM auth.users u
        WHERE u.id = p_user_id
          AND LOWER(COALESCE(u.raw_app_meta_data ->> 'role', '')) = 'super_admin'
      );
    $$;

    CREATE OR REPLACE FUNCTION idemo_internal.user_is_designated_successor(p_user_id UUID)
    RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT EXISTS (
        SELECT 1 FROM public.creator_designated_successor cds
        WHERE cds.status = 'DORMANT' AND cds.successor_user_id = p_user_id
      );
    $$;

    INSERT INTO auth.users (id, email, email_confirmed_at, banned_until, deleted_at, raw_app_meta_data) VALUES
      ('${UID.creator1}', 'creator1@idemo.test', NOW(), NULL, NULL, '{"role":"super_admin"}'::jsonb),
      ('${UID.creator2}', 'creator2@idemo.test', NOW(), NULL, NULL, '{}'::jsonb),
      ('${UID.creator3}', 'creator3@idemo.test', NOW(), NULL, NULL, '{}'::jsonb),
      ('${UID.noMfa}', 'nomfa@idemo.test', NOW(), NULL, NULL, '{}'::jsonb),
      ('${UID.unverified}', 'unverified@idemo.test', NULL, NULL, NULL, '{}'::jsonb),
      ('${UID.successor}', 'successor@idemo.test', NOW(), NULL, NULL, '{}'::jsonb),
      ('${UID.regularUser}', 'regular@idemo.test', NOW(), NULL, NULL, '{}'::jsonb);

    INSERT INTO auth.mfa_factors (user_id, status) VALUES
      ('${UID.creator1}', 'verified'),
      ('${UID.creator2}', 'verified'),
      ('${UID.creator3}', 'verified'),
      ('${UID.unverified}', 'verified'),
      ('${UID.successor}', 'verified');

    -- Seed initial sole Creator row
    INSERT INTO public.creator_authority_registry (creator_user_id, status, authority_source, granted_by_user_id, evidence_reference)
    VALUES ('${UID.creator1}', 'ACTIVE', 'INITIAL_BOOTSTRAP', '${UID.creator1}', 'Initial Creator');
  `);
}

async function main() {
  console.log('=== IDEMO Dual Global Creator Mutual Backup Suite (SIMULATED PGlite) ===');

  const migrationSql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  const rollbackSql = fs.readFileSync(ROLLBACK_PATH, 'utf8');
  const db = new PGlite();

  try {
    await bootstrapBaseline(db);
    await db.exec(migrationSql);

    await test('DGC-01: Static checks confirm Option A lock-down & no client delete/revoke RPC', () => {
      assert.ok(migrationSql.includes('uq_creator_authority_active_user'));
      assert.ok(migrationSql.includes('trg_enforce_max_two_active_creators'));
      assert.ok(migrationSql.includes('pg_advisory_xact_lock(724100201)'));
      assert.ok(!/GRANT EXECUTE ON FUNCTION idemo_internal\.revoke_global_creator_dba_only.*authenticated/i.test(migrationSql));
      assert.ok(!/GRANT EXECUTE ON FUNCTION idemo_internal\.grant_backup_global_creator.*authenticated/i.test(migrationSql));
    });

    await test('DGC-02 [SIMULATED PGlite]: grant_backup_global_creator enforces MFA, verified email, uniqueness', async () => {
      const noMfa = await db.query<{ r: any }>(
        `SELECT idemo_internal.grant_backup_global_creator($1::uuid, 'Missing MFA') AS r`,
        [UID.noMfa]
      );
      assert.equal(noMfa.rows[0].r.success, false);
      assert.equal(noMfa.rows[0].r.error, 'BACKUP_MFA_REQUIRED');

      const unverified = await db.query<{ r: any }>(
        `SELECT idemo_internal.grant_backup_global_creator($1::uuid, 'Unverified email') AS r`,
        [UID.unverified]
      );
      assert.equal(unverified.rows[0].r.success, false);
      assert.equal(unverified.rows[0].r.error, 'BACKUP_ACCOUNT_NOT_VERIFIED');

      const dup = await db.query<{ r: any }>(
        `SELECT idemo_internal.grant_backup_global_creator($1::uuid, 'Duplicate seat') AS r`,
        [UID.creator1]
      );
      assert.equal(dup.rows[0].r.success, false);
      assert.equal(dup.rows[0].r.error, 'CREATOR_ALREADY_ACTIVE');

      const ok = await db.query<{ r: any }>(
        `SELECT idemo_internal.grant_backup_global_creator($1::uuid, 'Mutual backup appointment') AS r`,
        [UID.creator2]
      );
      assert.equal(ok.rows[0].r.success, true);
      assert.equal(ok.rows[0].r.active_creator_count, 2);
      assert.equal(ok.rows[0].r.backup_creator_mfa_verified, true);
    });

    await test('DGC-03 [SIMULATED PGlite]: Hard cap of 2 enforced in both RPC and raw trigger', async () => {
      const rpc3rd = await db.query<{ r: any }>(
        `SELECT idemo_internal.grant_backup_global_creator($1::uuid, 'Should fail 3rd') AS r`,
        [UID.creator3]
      );
      assert.equal(rpc3rd.rows[0].r.success, false);
      assert.equal(rpc3rd.rows[0].r.error, 'CREATOR_MAX_ACTIVE_LIMIT_EXCEEDED');

      await assert.rejects(
        async () => {
          await db.query(
            `INSERT INTO public.creator_authority_registry (creator_user_id, status, authority_source)
             VALUES ($1::uuid, 'ACTIVE', 'CO_CREATOR_BACKUP')`,
            [UID.creator3]
          );
        },
        /CREATOR_MAX_ACTIVE_LIMIT_EXCEEDED/
      );
    });

    await test('DGC-04 [SIMULATED PGlite]: Both Global Creators hold active Creator authority simultaneously', async () => {
      const res = await db.query<{ c1: boolean; c2: boolean; c3: boolean; reg: boolean }>(
        `SELECT
           idemo_internal.user_is_creator($1::uuid) AS c1,
           idemo_internal.user_is_creator($2::uuid) AS c2,
           idemo_internal.user_is_creator($3::uuid) AS c3,
           idemo_internal.user_is_creator($4::uuid) AS reg`,
        [UID.creator1, UID.creator2, UID.creator3, UID.regularUser]
      );
      assert.equal(res.rows[0].c1, true);
      assert.equal(res.rows[0].c2, true);
      assert.equal(res.rows[0].c3, false);
      assert.equal(res.rows[0].reg, false);
    });

    await test('DGC-05 [SIMULATED PGlite]: Privileges deny authenticated/anon direct writes and DBA RPCs', async () => {
      const priv = await db.query<{
        auth_grant: boolean;
        auth_revoke: boolean;
        anon_grant: boolean;
        auth_del: boolean;
        svc_del: boolean;
      }>(`
        SELECT
          has_function_privilege('authenticated', 'idemo_internal.grant_backup_global_creator(uuid,text)', 'EXECUTE') AS auth_grant,
          has_function_privilege('authenticated', 'idemo_internal.revoke_global_creator_dba_only(uuid,text,text)', 'EXECUTE') AS auth_revoke,
          has_function_privilege('anon', 'idemo_internal.grant_backup_global_creator(uuid,text)', 'EXECUTE') AS anon_grant,
          has_table_privilege('authenticated', 'public.creator_authority_registry', 'DELETE') AS auth_del,
          has_table_privilege('service_role', 'public.creator_authority_registry', 'DELETE') AS svc_del
      `);
      assert.equal(priv.rows[0].auth_grant, false);
      assert.equal(priv.rows[0].auth_revoke, false);
      assert.equal(priv.rows[0].anon_grant, false);
      assert.equal(priv.rows[0].auth_del, false);
      assert.equal(priv.rows[0].svc_del, false);
    });

    await test('DGC-06 [SIMULATED PGlite]: Dormant successor rejects active co-Creator, accepts 3rd account', async () => {
      await setAuthContext(db, UID.creator1);
      const nomCoCreator = await db.query<{ r: any }>(
        `SELECT public.idemo_nominate_designated_successor_secure('creator2@idemo.test', 'Invalid') AS r`
      );
      assert.equal(nomCoCreator.rows[0].r.success, false);
      assert.equal(nomCoCreator.rows[0].r.error, 'SUCCESSOR_CANNOT_BE_ACTIVE_CREATOR');

      const nomOk = await db.query<{ r: any }>(
        `SELECT public.idemo_nominate_designated_successor_secure('successor@idemo.test', '3rd emergency backup') AS r`
      );
      assert.equal(nomOk.rows[0].r.success, true);
      assert.equal(nomOk.rows[0].r.status, 'DORMANT');
    });

    await test('DGC-07 [SIMULATED PGlite]: Continuity RPC returns both seats for Creator & hides PII from successor', async () => {
      await setAuthContext(db, UID.creator2);
      const creatorView = await db.query<{ r: any }>(
        `SELECT public.idemo_get_creator_continuity_status_secure() AS r`
      );
      assert.equal(creatorView.rows[0].r.success, true);
      assert.equal(creatorView.rows[0].r.mutual_backup_mode, true);
      assert.equal(creatorView.rows[0].r.active_creator_count, 2);
      assert.equal(creatorView.rows[0].r.max_active_creators, 2);
      assert.equal(creatorView.rows[0].r.can_remove_co_creator_from_ui, false);
      assert.equal(creatorView.rows[0].r.active_creators.length, 2);
      assert.equal(creatorView.rows[0].r.active_creator.email, 'creator2@idemo.test');

      const callerSeat = creatorView.rows[0].r.active_creators.find((s: any) => s.email === 'creator2@idemo.test');
      assert.equal(callerSeat.is_caller, true);

      await setAuthContext(db, UID.successor);
      const succView = await db.query<{ r: any }>(
        `SELECT public.idemo_get_creator_continuity_status_secure() AS r`
      );
      assert.equal(succView.rows[0].r.success, true);
      assert.equal(succView.rows[0].r.active_creator_count, 2);
      assert.equal(succView.rows[0].r.active_creators.length, 0);
      assert.equal(succView.rows[0].r.active_creator.email, undefined);
    });

    await test('DGC-08 [SIMULATED PGlite]: Voluntary transfer moves ONLY caller seat, co-Creator stays ACTIVE', async () => {
      const nowEpoch = Math.floor(Date.now() / 1000);
      await setAuthContext(db, UID.creator1, 'aal2', nowEpoch);
      const tr = await db.query<{ r: any }>(
        `SELECT public.idemo_transfer_creator_authority_voluntary_secure(
           'successor@idemo.test',
           'TRANSFER CREATOR AUTHORITY',
           'Planned seat handoff'
         ) AS r`
      );
      assert.equal(tr.rows[0].r.success, true);
      assert.equal(tr.rows[0].r.active_creator_count, 2);

      const states = await db.query<{ c1: boolean; c2: boolean; succ: boolean }>(
        `SELECT
           idemo_internal.user_is_creator($1::uuid) AS c1,
           idemo_internal.user_is_creator($2::uuid) AS c2,
           idemo_internal.user_is_creator($3::uuid) AS succ`,
        [UID.creator1, UID.creator2, UID.successor]
      );
      assert.equal(states.rows[0].c1, false);
      assert.equal(states.rows[0].c2, true);
      assert.equal(states.rows[0].succ, true);
    });

    await test('DGC-09 [SIMULATED PGlite]: Emergency succession fails closed when 2 active Creators exist', async () => {
      const em = await db.query<{ r: any }>(
        `SELECT idemo_internal.execute_emergency_creator_succession(
           'CASE-2027-01',
           'Custodian One',
           'Custodian Two',
           'Substantive independent verification evidence provided.',
           $1::uuid
         ) AS r`,
        [UID.creator3]
      );
      assert.equal(em.rows[0].r.success, false);
      assert.equal(em.rows[0].r.error, 'TARGET_CREATOR_REQUIRED_WHEN_MULTIPLE_ACTIVE');
    });

    await test('DGC-10 [SIMULATED PGlite]: Rollback blocks with 2 active seats, succeeds after DBA revokes 1 seat', async () => {
      await assert.rejects(
        async () => {
          await db.exec(rollbackSql);
        },
        /ROLLBACK_BLOCKED_MULTIPLE_ACTIVE_CREATORS/
      );
      await db.exec('ROLLBACK;');

      // Revoke successor seat via DBA-only function
      const rev = await db.query<{ r: any }>(
        `SELECT idemo_internal.revoke_global_creator_dba_only($1::uuid, 'CASE-2027-02', 'Planned rollback to single Creator seat') AS r`,
        [UID.successor]
      );
      assert.equal(rev.rows[0].r.success, true);
      assert.equal(rev.rows[0].r.active_creator_count, 1);

      // Cannot revoke last remaining Creator
      const revLast = await db.query<{ r: any }>(
        `SELECT idemo_internal.revoke_global_creator_dba_only($1::uuid, 'CASE-2027-03', 'Must refuse revoking final active Creator') AS r`,
        [UID.creator2]
      );
      assert.equal(revLast.rows[0].r.success, false);
      assert.equal(revLast.rows[0].r.error, 'CANNOT_REVOKE_LAST_ACTIVE_CREATOR');

      // Rollback now succeeds cleanly and keeps immutable history
      await db.exec(rollbackSql);
      const idx = await db.query<{ exists_single: boolean }>(
        `SELECT to_regclass('public.uq_creator_authority_single_active') IS NOT NULL AS exists_single`
      );
      assert.equal(idx.rows[0].exists_single, true);

      const historyCount = await db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM public.creator_authority_registry WHERE status = 'DBA_REVOKED'`
      );
      assert.equal(historyCount.rows[0].n, 1);
    });

    console.log(`ALL ${passed} TESTS PASSED (Static + Simulated PGlite).`);
    console.log('NOTE: Live Supabase staging verification has NOT been executed yet.');
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
