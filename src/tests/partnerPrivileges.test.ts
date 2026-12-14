/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { formatPrivilegeTimeRemaining } from '../lib/partnerPrivilegesApi';

const root = process.cwd();

function readText(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function runTest(id: string, name: string, fn: () => void) {
  fn();
  console.log(`PASS [${id}] ${name}`);
}

const migrationSql = readText('supabase/migrations/20261214020000_partner_privileges_foundation.sql');
const privEdgeFn = readText('supabase/functions/partner_privileges/index.ts');
const inquiryEdgeFn = readText('supabase/functions/create_public_inquiry/index.ts');
const inquiryServiceTs = readText('src/lib/inquiryService.ts');
const partnerPrivSection = readText('src/components/PartnerPrivilegesSection.tsx');
const visitorPrivModal = readText('src/components/PrivatePrivilegesModal.tsx');
const studioPartners = readText('src/components/studio/StudioPartners.tsx');
const partnerEditor = readText('src/components/studio/PartnerEditorModal.tsx');
const appTsx = readText('src/App.tsx');

runTest(
  'PP-01',
  'SQL migration defines all-country partner_privileges table, fail-safe partner flag, RLS, and 7-day cap',
  () => {
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS can_publish_privileges BOOLEAN NOT NULL DEFAULT FALSE/);
    assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS public\.partner_privileges/);
    assert.match(migrationSql, /country_code VARCHAR\(8\) NOT NULL REFERENCES public\.countries\(code\) ON UPDATE CASCADE/);
    assert.match(migrationSql, /recommendation_id UUID NULL REFERENCES public\.recommendations\(id\) ON DELETE SET NULL/);
    assert.match(migrationSql, /expires_at <= created_at \+ INTERVAL '7 days'/);
    assert.match(migrationSql, /ALTER TABLE public\.partner_privileges ENABLE ROW LEVEL SECURITY/);
    assert.match(migrationSql, /REVOKE ALL ON public\.partner_privileges FROM PUBLIC, anon, authenticated/);
    assert.match(migrationSql, /GRANT ALL ON public\.partner_privileges TO service_role/);
    assert.match(migrationSql, /inquiry_domain = 'partner_privilege' AND partner_privilege_id IS NOT NULL/);
    assert.match(migrationSql, /ALTER COLUMN recommendation_id DROP NOT NULL/);
  }
);

runTest(
  'PP-02',
  'create_public_inquiry routes partner_privilege directly to owning partner and confirm_proposal atomically decrements spots with FOR UPDATE',
  () => {
    assert.match(migrationSql, /p_partner_privilege_id UUID DEFAULT NULL/);
    assert.match(migrationSql, /IF p_partner_privilege_id IS NOT NULL THEN/);
    assert.match(migrationSql, /COALESCE\(can_publish_privileges, FALSE\)/);
    assert.match(migrationSql, /'country_code', v_priv\.country_code/);
    assert.match(migrationSql, /IF v_inquiry\.inquiry_domain = 'partner_privilege' AND v_inquiry\.partner_privilege_id IS NOT NULL THEN/);
    assert.match(migrationSql, /FROM public\.partner_privileges[\s\S]*FOR UPDATE/);
    assert.match(migrationSql, /spots_remaining = GREATEST\(0, spots_remaining - 1\)/);
    assert.match(migrationSql, /WHEN spots_remaining - 1 <= 0 THEN 'filled'/);
  }
);

runTest(
  'PP-03',
  'partner_privileges Edge Function dynamically validates public.countries, enforces auth, ownership, max 2 active, and Studio Admin kill switch',
  () => {
    assert.match(privEdgeFn, /MAX_ACTIVE_PRIVILEGES_PER_PARTNER = 2/);
    assert.match(privEdgeFn, /MAX_DURATION_MS = 7 \* 24 \* 60 \* 60 \* 1000/);
    assert.match(privEdgeFn, /\.from\("countries"\)/);
    assert.match(privEdgeFn, /\.eq\("partners\.can_publish_privileges", true\)/);
    assert.match(privEdgeFn, /validate_partner_session/);
    assert.match(privEdgeFn, /\.eq\("partner_id", partner\.id\)/);
    assert.match(privEdgeFn, /isCountryWithinAdminScope/);
    assert.match(privEdgeFn, /\/admin\/toggle-partner-permission/);
    assert.match(privEdgeFn, /\/admin\/pause/);
    assert.match(privEdgeFn, /\/admin\/resume/);
    // Ensure authenticated routes never hardcode wildcard '*' origin
    assert.doesNotMatch(privEdgeFn, /"Access-Control-Allow-Origin": "\*"/);
  }
);

runTest(
  'PP-04',
  'create_public_inquiry Edge Function and inquiryService.ts support partner_privilege_id across all countries',
  () => {
    assert.match(inquiryEdgeFn, /partner_privilege_id/);
    assert.match(inquiryEdgeFn, /p_partner_privilege_id/);
    assert.match(inquiryEdgeFn, /Cannot combine made_in_serbia_offer_id and partner_privilege_id/);
    assert.match(inquiryServiceTs, /partnerPrivilegeId\?: string/);
    assert.match(inquiryServiceTs, /partner_privilege_id: isPartnerPrivilege \? partnerPrivilegeId\?\.trim\(\) : undefined/);
    assert.match(inquiryServiceTs, /resData\.first_partner_id/);
    assert.match(inquiryServiceTs, /resData\.country_code \|\| resolvedCountryCode/);
  }
);

runTest(
  'PP-05',
  'formatPrivilegeTimeRemaining formats multi-day, hour, minute, and expired countdowns cleanly',
  () => {
    const base = Date.parse('2026-12-14T12:00:00.000Z');
    assert.equal(formatPrivilegeTimeRemaining('2026-12-17T02:00:00.000Z', base), '2d 14h left');
    assert.equal(formatPrivilegeTimeRemaining('2026-12-14T15:30:00.000Z', base), '3h 30m left');
    assert.equal(formatPrivilegeTimeRemaining('2026-12-14T12:12:00.000Z', base), '12m left');
    assert.equal(formatPrivilegeTimeRemaining('2026-12-14T11:59:00.000Z', base), 'Expired');
  }
);

runTest(
  'PP-06',
  'UI preserves zero-clutter when empty, offline safety, associate venue support, and Studio kill switch',
  () => {
    assert.match(appTsx, /home-private-openings-trigger/);
    assert.match(appTsx, /publicPrivileges\.length > 0/);
    assert.match(appTsx, /if \(lowSignalMode\)/);
    assert.match(appTsx, /details-private-opening-strip/);
    assert.match(partnerPrivSection, /if \(loading \|\| \(!canPublish && privileges\.length === 0\)\)/);
    assert.match(partnerPrivSection, /Standalone associate venue/);
    assert.match(partnerPrivSection, /Mark Filled/);
    assert.match(partnerPrivSection, /Withdraw/);
    assert.match(visitorPrivModal, /partnerPrivilegeId: priv\.id/);
    assert.match(studioPartners, /studio-tab-private-openings/);
    assert.match(studioPartners, /Pause Now/);
    assert.match(partnerEditor, /studio-toggle-can-publish-privileges/);
  }
);

console.log('ALL 6 PARTNER PRIVATE PRIVILEGES TESTS PASSED.');
