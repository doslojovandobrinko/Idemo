/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES VISIBILITY FIX VERIFICATION SUITE
 * Verifies real production code paths (ZERO demo mode) across RS, ME, HR, and HU:
 *  1. Studio Super Admin dedicated Private Escapes sidebar entry visible even when country activation is OFF.
 *  2. Partner Hospitality Passport visible, savable, and submittable for active Private-Escapes-permitted partners
 *     (including partner_type = 'Individual', hospitality_verification_status = 'not_applicable', country OFF).
 *  3. Partner Private Escapes API calls send required Supabase Edge Function gateway Authorization + apikey headers.
 *  4. Partner offer preparation & draft saving allowed before hospitality verification & country activation;
 *     public publication & resume strictly require verified hospitality status AND country activation.
 *  5. Visitor public visibility restrictions remain strictly preserved when country activation is OFF.
 *  6. PostgreSQL least-privilege grant migration executed against real PGlite engine.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const ROOT = process.cwd();
const readRepoFile = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;

async function runTest(id: string, name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`✅ [PASS] ${id}: ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`❌ [FAIL] ${id}: ${name}`);
    console.error('   ', err?.message || err);
    failed++;
  }
}

async function main() {
  await runTest('PEV-01', 'Studio Super Admin navigation exposes dedicated Private Escapes sidebar entry across RS, ME, HR, HU even when country activation is OFF', () => {
    const typesSrc = readRepoFile('src/components/studio/types.ts');
    const sidebarSrc = readRepoFile('src/components/studio/StudioSidebar.tsx');
    const layoutSrc = readRepoFile('src/components/studio/StudioLayout.tsx');
    const panelSrc = readRepoFile('src/components/studio/StudioPrivateEscapesPanel.tsx');

    assert.ok(typesSrc.includes("| 'private-escapes'"), 'StudioTab must include private-escapes');
    assert.ok(sidebarSrc.includes("id: 'private-escapes', label: 'Private Escapes'"), 'StudioSidebar NAV_ITEMS must include Private Escapes');
    assert.ok(sidebarSrc.includes("case 'private-escapes': return <Building2 size={18} />;"), 'StudioSidebar must render Building2 icon for private-escapes');
    // Verify private-escapes is NEVER filtered out for ME, HR, HU or by country activation flag
    assert.equal(sidebarSrc.includes("item.id === 'private-escapes' && activeCountryCode"), false, 'Private Escapes nav item must apply uniformly across RS, ME, HR, HU');
    assert.equal(sidebarSrc.includes('private_escapes_enabled'), false, 'Studio sidebar entry must not be hidden when country activation is OFF');

    assert.ok(layoutSrc.includes("case 'private-escapes':"), 'StudioLayout must mount StudioPrivateEscapesPanel for private-escapes tab');
    assert.ok(layoutSrc.includes('<StudioPrivateEscapesPanel'), 'StudioLayout must render existing StudioPrivateEscapesPanel');
    assert.ok(layoutSrc.includes("setPartnersInitialSubTab('passport-review')"), 'StudioLayout must link to Hospitality Verification queue');

    // Existing controls preserved
    assert.ok(panelSrc.includes('studio-pe-country-activation'), 'Country activation controls must be preserved');
    assert.ok(panelSrc.includes('studio-pe-toggle-country-btn'), 'Country activation toggle button must be preserved');
    assert.ok(panelSrc.includes('studio-pe-open-hospitality-review-btn'), 'Hospitality verification queue shortcut must be exposed');
    assert.ok(panelSrc.includes('studio-check-pricing-'), 'Moderation / audit controls must be preserved');
  });

  await runTest('PEV-02', 'Active partners granted Private Escapes permission see Hospitality Passport and can complete, save, and submit before country activation', () => {
    const workspaceSrc = readRepoFile('src/components/PartnerPassportWorkspace.tsx');
    const partnersScreenSrc = readRepoFile('src/components/PartnersScreen.tsx');
    const reviewViewSrc = readRepoFile('src/components/studio/StudioPassportReviewView.tsx');

    assert.ok(workspaceSrc.includes('canPublishPrivateEscapes?: boolean;'), 'PartnerPassportWorkspace must accept canPublishPrivateEscapes');
    assert.ok(
      workspaceSrc.includes("const canAccessHospitalityPassport =\n    passportPartnerType === 'Organisation' || Boolean(canPublishPrivateEscapes);"),
      'Hospitality Passport visibility must unlock for Organisation OR Private-Escapes-permitted partners (including Individual)'
    );
    assert.ok(workspaceSrc.includes('...(canAccessHospitalityPassport'), 'Overview row must use canAccessHospitalityPassport');
    assert.ok(workspaceSrc.includes("if (section === 'hospitality_profile' && canAccessHospitalityPassport)"), 'Editor must use canAccessHospitalityPassport');
    assert.ok(workspaceSrc.includes('data-testid="save-hospitality-profile-btn"'), 'Save Hospitality Profile button must exist');
    assert.equal(workspaceSrc.includes('data-testid="submit-hospitality-profile-btn"'), false, 'Redundant Submit for Studio Verification button must be removed');

    assert.ok(partnersScreenSrc.includes('canPublishPrivateEscapes={privateEscapesEligible}'), 'PartnersScreen must pass privateEscapesEligible into PartnerPassportWorkspace');
    assert.ok(
      partnersScreenSrc.includes("passportPartnerType === 'Organisation' || privateEscapesEligible"),
      'PartnersScreen must save & submit hospitalityProfileDraft when partner has Private Escapes permission'
    );
    assert.ok(
      partnersScreenSrc.includes("setPassportSection('hospitality_profile')"),
      'PartnersScreen must wire direct shortcut from Private Escapes section to Hospitality Passport'
    );

    // Studio Passport review shows Hospitality verification card for any submitted hospitality draft (not restricted to Organisation)
    assert.ok(
      reviewViewSrc.includes('(selectedProfile.hospitality_profile_draft?.enabled || selectedProfile.hospitality_profile_published?.enabled)'),
      'StudioPassportReviewView must render hospitality verification card whenever a hospitality draft/profile is enabled'
    );
  });

  await runTest('PEV-03', 'Production API client sends Supabase Edge Function gateway Authorization header on all partner, public, and visitor calls', () => {
    const apiSrc = readRepoFile('src/lib/privateEscapesApi.ts');

    // Every single partner/public/visitor endpoint call must include Authorization: `Bearer ${cfg.anonKey}` alongside apikey
    const getPartnerIdx = apiSrc.indexOf('`${cfg.url}/partner/offers`');
    assert.ok(getPartnerIdx > 0);
    const getPartnerBlock = apiSrc.slice(getPartnerIdx, getPartnerIdx + 300);
    assert.ok(getPartnerBlock.includes('Authorization: `Bearer ${cfg.anonKey}`'), 'GET /partner/offers must send Authorization: Bearer anonKey');
    assert.ok(getPartnerBlock.includes("'x-partner-session': session.sessionToken"), 'GET /partner/offers must send x-partner-session');

    const postPartnerIdx = apiSrc.indexOf('`${cfg.url}/partner/offers`', getPartnerIdx + 10);
    assert.ok(postPartnerIdx > 0);
    const postPartnerBlock = apiSrc.slice(postPartnerIdx, postPartnerIdx + 300);
    assert.ok(postPartnerBlock.includes('Authorization: `Bearer ${cfg.anonKey}`'), 'POST /partner/offers must send Authorization: Bearer anonKey');

    const actionIdx = apiSrc.indexOf('`${cfg.url}/partner/offers/action`');
    assert.ok(actionIdx > 0);
    const actionBlock = apiSrc.slice(actionIdx, actionIdx + 300);
    assert.ok(actionBlock.includes('Authorization: `Bearer ${cfg.anonKey}`'), 'POST /partner/offers/action must send Authorization: Bearer anonKey');

    const uploadIdx = apiSrc.indexOf('`${cfg.url}/upload-photo`');
    assert.ok(uploadIdx > 0);
    const uploadBlock = apiSrc.slice(uploadIdx, uploadIdx + 300);
    assert.ok(uploadBlock.includes('Authorization: `Bearer ${cfg.anonKey}`'), 'POST /upload-photo must send Authorization: Bearer anonKey');

    const publicIdx = apiSrc.indexOf('`${cfg.url}/public?country_code=');
    assert.ok(publicIdx > 0);
    const publicBlock = apiSrc.slice(publicIdx, publicIdx + 300);
    assert.ok(publicBlock.includes('Authorization: `Bearer ${cfg.anonKey}`'), 'GET /public must send Authorization: Bearer anonKey');

    assert.ok(apiSrc.includes('countryPrivateEscapesEnabled: Boolean(data.country_private_escapes_enabled)'), 'fetchPartnerPrivateEscapes must parse country_private_escapes_enabled');
  });

  await runTest('PEV-04', 'Partner Atelier UI & Edge Function allow offer draft preparation before hospitality verification/country activation, and strictly block public publish until both are true', () => {
    const sectionSrc = readRepoFile('src/components/PartnerPrivateEscapesSection.tsx');
    const edgeSrc = readRepoFile('supabase/functions/private_escapes/index.ts');

    // UI: Create Offer enabled for permitted active partner (unless suspended); Publish requires complete hospitality profile AND country activation
    assert.ok(sectionSrc.includes("const isHospitalityProfileComplete =\n    (hospStatus === 'profile_complete' || hospStatus === 'verified') && hasPublishedHosp;"));
    assert.ok(sectionSrc.includes('const canCreateOrSubmit = isHospitalityProfileComplete && countryPrivateEscapesEnabled;'));
    assert.ok(sectionSrc.includes('const canPrepareDrafts = canPublish && !isHospitalitySuspended;'));
    assert.ok(sectionSrc.includes('disabled={!canPrepareDrafts}'), 'Create Offer button must allow draft preparation');
    assert.ok(sectionSrc.includes('disabled={saving || !canCreateOrSubmit || !discountCalc.valid}'), 'Publish button must require complete hospitality profile + country activation');
    assert.ok(sectionSrc.includes("const canResumeNow = !isStudioLocked && state === 'paused' && canCreateOrSubmit;"), 'Resume must require complete hospitality profile + country activation');
    assert.ok(sectionSrc.includes('data-testid="private-escapes-publish-prerequisites"'));
    assert.ok(sectionSrc.includes('data-testid="private-escapes-open-hospitality-btn"'));

    // Edge Function: GET /partner/offers returns active-scoped permission + country activation
    assert.ok(edgeSrc.includes('auth.partner.status === "active" && auth.partner.can_publish_private_escapes'));
    assert.ok(edgeSrc.includes('country_private_escapes_enabled: Boolean(countryRow?.private_escapes_enabled)'));

    // Edge Function: POST /partner/offers separates draft permission from publish_immediately prerequisites
    assert.ok(edgeSrc.includes('error: "PRIVATE_ESCAPES_PERMISSION_REQUIRED"'));
    assert.ok(edgeSrc.includes('if (publishImmediately) {'));
    assert.ok(edgeSrc.includes('error: "HOSPITALITY_PROFILE_INCOMPLETE"'));
    assert.ok(edgeSrc.includes('error: "COUNTRY_PRIVATE_ESCAPES_DISABLED"'));

    // Edge Function: /admin/* unconditionally rejects x-partner-session
    assert.ok(edgeSrc.includes('if (req.headers.has("x-partner-session")) {'));

    // Visitor GET /public remains strictly gated on countries.private_escapes_enabled === true
    assert.ok(edgeSrc.includes('if (!countryRow || countryRow.private_escapes_enabled !== true)'));
    assert.ok(edgeSrc.includes('{ success: true, country_code: requestedCode, enabled: false, offers: [] }'));
  });

  await runTest('PEV-05', 'Live PGlite PostgreSQL verification of least-privilege service_role grants across RS, ME, HR, HU without automatic country activation', async () => {
    const db = new PGlite();
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role BYPASSRLS;

      ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC;

      CREATE TABLE public.countries (
        code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE
      );

      CREATE TABLE public.partner_profile_content (
        partner_id UUID PRIMARY KEY,
        review_status TEXT NOT NULL DEFAULT 'draft',
        intro_published TEXT,
        hospitality_verification_status TEXT NOT NULL DEFAULT 'not_applicable',
        hospitality_profile_published JSONB
      );

      INSERT INTO public.countries (code, name, private_escapes_enabled) VALUES
        ('RS', 'Serbia', FALSE),
        ('ME', 'Montenegro', FALSE),
        ('HR', 'Croatia', FALSE),
        ('HU', 'Hungary', FALSE);

      INSERT INTO public.partner_profile_content (partner_id, review_status, hospitality_verification_status)
      VALUES ('11111111-1111-4111-8111-111111111111', 'approved', 'not_applicable');

      REVOKE ALL ON public.countries FROM PUBLIC, anon, authenticated, service_role;
      REVOKE ALL ON public.partner_profile_content FROM PUBLIC, anon, authenticated, service_role;
      GRANT SELECT ON public.countries TO service_role;
    `);

    // Confirm pre-migration failure reproduces missing UPDATE on countries & missing SELECT on partner_profile_content
    let preCountryErr = false;
    try {
      await db.exec(`SET ROLE service_role; UPDATE public.countries SET private_escapes_enabled = TRUE WHERE code = 'RS'; RESET ROLE;`);
    } catch {
      preCountryErr = true;
      await db.exec('RESET ROLE;');
    }
    assert.equal(preCountryErr, true, 'Pre-migration service_role must fail UPDATE on countries.private_escapes_enabled');

    let preProfileErr = false;
    try {
      await db.exec(`SET ROLE service_role; SELECT hospitality_verification_status FROM public.partner_profile_content; RESET ROLE;`);
    } catch {
      preProfileErr = true;
      await db.exec('RESET ROLE;');
    }
    assert.equal(preProfileErr, true, 'Pre-migration service_role must fail SELECT on partner_profile_content');

    // Apply exact migration SQL
    const migrationSql = readRepoFile(
      'supabase/migrations/20261221040000_fix_service_role_private_escapes_country_and_profile_grants.sql'
    );
    await db.exec(migrationSql);

    // 1. All 4 countries remain private_escapes_enabled = FALSE (NO automatic country activation!)
    const countryStates = await db.query<{ code: string; private_escapes_enabled: boolean }>(
      `SELECT code, private_escapes_enabled FROM public.countries ORDER BY code;`
    );
    assert.equal(countryStates.rows.length, 4);
    for (const row of countryStates.rows) {
      assert.equal(row.private_escapes_enabled, false, `Migration must NOT auto-activate ${row.code}`);
    }

    // 2. RLS remains ENABLED on both tables
    const rlsRes = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('countries', 'partner_profile_content') ORDER BY relname;`
    );
    for (const row of rlsRes.rows) {
      assert.equal(row.relrowsecurity, true, `RLS must remain enabled on ${row.relname}`);
    }

    // 3. service_role CAN read partner_profile_content and toggle countries.private_escapes_enabled across RS, ME, HR, HU
    await db.exec('SET ROLE service_role;');
    const profileCheck = await db.query<{ hospitality_verification_status: string }>(
      `SELECT hospitality_verification_status FROM public.partner_profile_content;`
    );
    await db.exec('RESET ROLE;');
    assert.equal(profileCheck.rows[0]?.hospitality_verification_status, 'not_applicable');

    for (const cc of ['RS', 'ME', 'HR', 'HU']) {
      await db.exec(`SET ROLE service_role; UPDATE public.countries SET private_escapes_enabled = TRUE WHERE code = '${cc}'; UPDATE public.countries SET private_escapes_enabled = FALSE WHERE code = '${cc}'; RESET ROLE;`);
    }

    // 4. Column-scoped least privilege: service_role CANNOT update countries.name
    let nonTargetColBlocked = false;
    try {
      await db.exec(`SET ROLE service_role; UPDATE public.countries SET name = 'Mutated' WHERE code = 'RS'; RESET ROLE;`);
    } catch {
      nonTargetColBlocked = true;
      await db.exec('RESET ROLE;');
    }
    assert.equal(nonTargetColBlocked, true, 'service_role must NOT be able to update non-granted columns on countries');

    // 5. anon and authenticated gain ZERO privileges
    for (const role of ['anon', 'authenticated']) {
      let blocked = false;
      try {
        await db.exec(`SET ROLE ${role}; UPDATE public.countries SET private_escapes_enabled = TRUE WHERE code = 'RS'; RESET ROLE;`);
      } catch {
        blocked = true;
        await db.exec('RESET ROLE;');
      }
      assert.equal(blocked, true, `${role} must remain blocked from updating countries`);
    }

    await db.close();
  });

  console.log(`\nPrivate Escapes Visibility Fix Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

void main();
