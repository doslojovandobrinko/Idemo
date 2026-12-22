import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const ROOT = process.cwd();
const readRepoFile = (relPath: string) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

let passed = 0;
let failed = 0;

async function runTest(id: string, name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS [${id}] ${name}`);
  } catch (err: any) {
    failed += 1;
    console.error(`FAIL [${id}] ${name}: ${err?.message || err}`);
  }
}

async function main() {
  const migrationSql = readRepoFile(
    'supabase/migrations/20261221030000_fix_service_role_partners_permission_grants.sql'
  );

  // 1. Real PostgreSQL (PGlite) proof: reproduces exact error & validates least-privilege fix across RS, ME, HR, HU
  await runTest(
    'PERM-01',
    'PostgreSQL reproduces exact "permission denied for table partners" pre-fix and confirms column-scoped service_role fix across RS, ME, HR, HU without weakening RLS',
    async () => {
      const db = new PGlite();
      await db.exec(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            CREATE ROLE anon NOLOGIN;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            CREATE ROLE authenticated NOLOGIN;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
            CREATE ROLE service_role NOLOGIN BYPASSRLS;
          END IF;
        END $$;

        GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC;

        CREATE TABLE public.partners (
          id UUID PRIMARY KEY,
          auth_user_id UUID NULL,
          public_code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          country_code TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'active',
          can_publish_privileges BOOLEAN NOT NULL DEFAULT FALSE,
          can_publish_private_escapes BOOLEAN NOT NULL DEFAULT FALSE
        );

        CREATE TABLE public.studio_users (
          auth_user_id UUID PRIMARY KEY,
          role TEXT NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          assigned_country_code TEXT NULL
        );

        CREATE TABLE public.audit_logs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          actor_auth_user_id UUID,
          actor_role TEXT,
          action TEXT NOT NULL,
          resource_type TEXT,
          resource_id TEXT,
          result TEXT,
          safe_metadata JSONB
        );

        -- Exact pre-fix state from 20260712000000 + 20261206140000
        REVOKE ALL ON public.partners FROM PUBLIC, anon, authenticated, service_role;
        REVOKE ALL ON public.studio_users FROM PUBLIC, anon, authenticated, service_role;
        REVOKE ALL ON public.audit_logs FROM PUBLIC, anon, authenticated, service_role;

        GRANT SELECT, UPDATE ON public.partners TO authenticated;
        GRANT SELECT ON public.partners TO service_role;

        ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
        CREATE POLICY select_own_partner_profile ON public.partners
          FOR SELECT TO authenticated USING (auth_user_id = '11111111-1111-1111-1111-111111111111'::uuid);
        CREATE POLICY update_own_partner_profile ON public.partners
          FOR UPDATE TO authenticated
          USING (auth_user_id = '11111111-1111-1111-1111-111111111111'::uuid)
          WITH CHECK (auth_user_id = '11111111-1111-1111-1111-111111111111'::uuid);

        INSERT INTO public.partners (id, public_code, name, country_code, status) VALUES
          ('a0000000-0000-0000-0000-000000000091', 'UNO1', 'UNO1 Serbia', 'RS', 'active'),
          ('a0000000-0000-0000-0000-000000000092', 'MNE1', 'Adriatic Montenegro', 'ME', 'active'),
          ('a0000000-0000-0000-0000-000000000093', 'HRV1', 'Dalmatia Croatia', 'HR', 'active'),
          ('a0000000-0000-0000-0000-000000000094', 'HUN1', 'Danube Hungary', 'HU', 'active');

        INSERT INTO public.studio_users (auth_user_id, role, is_active, assigned_country_code) VALUES
          ('22222222-2222-2222-2222-222222222222', 'superadmin', TRUE, NULL);
      `);

      // Verify exact pre-fix failure on BOTH columns as service_role
      await db.exec('SET ROLE service_role;');
      let privErr = '';
      try {
        await db.query(
          `UPDATE public.partners SET can_publish_privileges = TRUE WHERE public_code = 'UNO1';`
        );
      } catch (err: any) {
        privErr = String(err?.message || err);
      }
      assert.match(privErr, /permission denied for table partners/i);

      let peErr = '';
      try {
        await db.query(
          `UPDATE public.partners SET can_publish_private_escapes = TRUE WHERE public_code = 'UNO1';`
        );
      } catch (err: any) {
        peErr = String(err?.message || err);
      }
      await db.exec('RESET ROLE;');
      assert.match(peErr, /permission denied for table partners/i);

      // Apply minimal migration
      await db.exec(migrationSql);

      // Confirm migration did NOT manually flip UNO1 or any partner row
      const preToggle = await db.query<{ public_code: string; can_publish_privileges: boolean; can_publish_private_escapes: boolean }>(
        `SELECT public_code, can_publish_privileges, can_publish_private_escapes FROM public.partners ORDER BY public_code;`
      );
      for (const row of preToggle.rows) {
        assert.equal(row.can_publish_privileges, false, `${row.public_code} must remain false until Admin action`);
        assert.equal(row.can_publish_private_escapes, false, `${row.public_code} must remain false until Admin action`);
      }

      // Confirm RLS remains ENABLED
      const rlsCheck = await db.query<{ relrowsecurity: boolean }>(
        `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.partners'::regclass;`
      );
      assert.equal(rlsCheck.rows[0]?.relrowsecurity, true, 'RLS must stay enabled on public.partners');

      // Confirm service_role can GRANT and REVOKE both columns across all 4 countries (RS, ME, HR, HU)
      await db.exec('SET ROLE service_role;');
      for (const code of ['UNO1', 'MNE1', 'HRV1', 'HUN1']) {
        const g1 = await db.query<{ can_publish_privileges: boolean }>(
          `UPDATE public.partners SET can_publish_privileges = TRUE WHERE public_code = $1 RETURNING can_publish_privileges;`,
          [code]
        );
        assert.equal(g1.rows[0]?.can_publish_privileges, true, `Grant privileges failed for ${code}`);

        const g2 = await db.query<{ can_publish_private_escapes: boolean }>(
          `UPDATE public.partners SET can_publish_private_escapes = TRUE WHERE public_code = $1 RETURNING can_publish_private_escapes;`,
          [code]
        );
        assert.equal(g2.rows[0]?.can_publish_private_escapes, true, `Grant private escapes failed for ${code}`);

        const r1 = await db.query<{ can_publish_privileges: boolean }>(
          `UPDATE public.partners SET can_publish_privileges = FALSE WHERE public_code = $1 RETURNING can_publish_privileges;`,
          [code]
        );
        assert.equal(r1.rows[0]?.can_publish_privileges, false, `Revoke privileges failed for ${code}`);

        const r2 = await db.query<{ can_publish_private_escapes: boolean }>(
          `UPDATE public.partners SET can_publish_private_escapes = FALSE WHERE public_code = $1 RETURNING can_publish_private_escapes;`,
          [code]
        );
        assert.equal(r2.rows[0]?.can_publish_private_escapes, false, `Revoke private escapes failed for ${code}`);
      }

      // Least-privilege check: service_role must STILL be denied updating unrelated columns like status
      let statusErr = '';
      try {
        await db.query(`UPDATE public.partners SET status = 'suspended' WHERE public_code = 'UNO1';`);
      } catch (err: any) {
        statusErr = String(err?.message || err);
      }
      assert.match(statusErr, /permission denied for table partners/i, 'Column-scoped UPDATE grant must block unrelated columns');

      // Confirm service_role can read studio_users and insert/read audit_logs
      const su = await db.query(`SELECT role FROM public.studio_users;`);
      assert.equal(su.rows.length, 1);
      await db.query(
        `INSERT INTO public.audit_logs (actor_role, action, resource_type, resource_id, result) VALUES ('superadmin', 'partner_privilege_permission_granted', 'partners', 'UNO1', 'success');`
      );
      await db.exec('RESET ROLE;');

      // Confirm anon remains completely denied
      await db.exec('SET ROLE anon;');
      let anonErr = '';
      try {
        await db.query(`UPDATE public.partners SET can_publish_privileges = TRUE WHERE public_code = 'UNO1';`);
      } catch (err: any) {
        anonErr = String(err?.message || err);
      }
      await db.exec('RESET ROLE;');
      assert.match(anonErr, /permission denied for table partners/i, 'anon must never update public.partners');

      // Confirm authenticated cannot bypass RLS on another partner row
      await db.exec('SET ROLE authenticated;');
      const authRes = await db.query(
        `UPDATE public.partners SET can_publish_privileges = TRUE WHERE public_code = 'UNO1' RETURNING id;`
      );
      await db.exec('RESET ROLE;');
      assert.equal(authRes.rows.length, 0, 'authenticated must be blocked by RLS from modifying non-owned partner rows');

      await db.close();
    }
  );

  // 2. Edge Function Security, Persistence Verification & Country-Scope Checks
  await runTest(
    'PERM-02',
    'Both Admin Edge Functions enforce verifyStudioAdmin, country scope, active-partner check, and verified DB persistence',
    () => {
      const privFn = readRepoFile('supabase/functions/partner_privileges/index.ts');
      const peFn = readRepoFile('supabase/functions/private_escapes/index.ts');

      for (const [label, src] of [
        ['partner_privileges', privFn],
        ['private_escapes', peFn],
      ] as const) {
        assert.ok(src.includes('verifyStudioAdmin(supabase, req)'), `${label} must verify Studio Admin JWT`);
        assert.ok(src.includes('if (!target) return false;'), `${label} must reject empty country code in scope check`);
        assert.ok(src.includes('PERSISTENCE_VERIFICATION_FAILED'), `${label} must verify DB persistence before success`);
        assert.ok(src.includes('PARTNER_NOT_ACTIVE'), `${label} must require active partner status on grant`);
        assert.ok(src.includes('.ilike("public_code", lookupKey)'), `${label} must support public_code lookup`);
      }

      // private_escapes GET /admin/offers must enforce cross-country scope & return partners list for refresh hydration
      assert.ok(peFn.includes('FORBIDDEN_COUNTRY_SCOPE'), 'private_escapes GET /admin/offers must block cross-country scope');
      assert.ok(peFn.includes('can_publish_private_escapes, country_code'), 'private_escapes must select authoritative partner permission rows');
      assert.ok(peFn.includes('partners: partnerRows || []'), 'private_escapes GET /admin/offers must return country-scoped partners');
    }
  );

  // 3. Frontend API + Studio UI Button States, Refresh Hydration, Revocation & Inline Errors
  await runTest(
    'PERM-03',
    'Frontend APIs & PartnerEditorModal implement Black GRANT ACCESS, SAVING…, Green GRANTED ✓, revocation, refresh hydration, and inline errors beside both buttons',
    () => {
      const privApi = readRepoFile('src/lib/partnerPrivilegesApi.ts');
      const peApi = readRepoFile('src/lib/privateEscapesApi.ts');
      const modal = readRepoFile('src/components/studio/PartnerEditorModal.tsx');
      const studioPartners = readRepoFile('src/components/studio/StudioPartners.tsx');
      const pePanel = readRepoFile('src/components/studio/StudioPrivateEscapesPanel.tsx');

      // API persistence checks & no-store fetch
      assert.ok(privApi.includes("cache: 'no-store'"), 'partnerPrivilegesApi must disable HTTP cache on Admin list');
      assert.ok(privApi.includes("typeof persisted !== 'boolean' || persisted !== params.canPublishPrivileges"));
      assert.ok(peApi.includes("typeof persisted !== 'boolean' || persisted !== params.allowed"));
      assert.ok(peApi.includes('public_code: params.publicCode'));

      // PartnerEditorModal hydration + exact button labels + green/black styling + inline errors
      assert.ok(modal.includes('fetchAdminPartnerPrivileges(effectiveCountryCode)'));
      assert.ok(modal.includes('fetchAdminPrivateEscapes(effectiveCountryCode)'));
      assert.ok(modal.includes("? 'SAVING…'"));
      assert.ok(modal.includes("? 'GRANTED ✓'"));
      assert.ok(modal.includes(": 'GRANT ACCESS'"));
      assert.ok(modal.includes('bg-[#2E7D32] hover:bg-[#1B5E20] text-white'));
      assert.ok(modal.includes('bg-[#23251E] hover:bg-[#34372D] text-white'));
      assert.ok(modal.includes('data-testid="studio-privileges-permission-error"'));
      assert.ok(modal.includes('data-testid="studio-private-escapes-permission-error"'));
      assert.ok(modal.includes('Click to revoke'));

      // Consistent buttons in StudioPartners Private Openings & StudioPrivateEscapesPanel
      assert.ok(studioPartners.includes("'GRANTED ✓'") && studioPartners.includes("'GRANT ACCESS'") && studioPartners.includes("'SAVING…'"));
      assert.ok(pePanel.includes("'GRANTED ✓'") && pePanel.includes("'GRANT ACCESS'") && pePanel.includes("'SAVING…'"));
      assert.ok(pePanel.includes('setServerPartners(res.partners)'));
    }
  );

  // 4. Migration Safety Invariant Check
  await runTest('PERM-04', 'SQL migration never weakens RLS, never grants anon/authenticated, and never mutates partner rows', () => {
    assert.ok(migrationSql.includes('ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;'));
    assert.ok(migrationSql.includes('GRANT UPDATE (can_publish_privileges, can_publish_private_escapes)'));
    assert.equal(/\bTO\s+(anon|authenticated|PUBLIC)\b/i.test(migrationSql), false, 'Migration must not grant anything to anon/authenticated/PUBLIC');
    assert.equal(/\bUPDATE\s+public\.partners\s+SET\b/i.test(migrationSql), false, 'Migration must not manually modify any partner permissions');
    assert.equal(/\bDISABLE\s+ROW\s+LEVEL\s+SECURITY\b/i.test(migrationSql), false, 'Migration must never disable RLS');
  });

  console.log(`\nStudio Partner Permissions Fix Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
