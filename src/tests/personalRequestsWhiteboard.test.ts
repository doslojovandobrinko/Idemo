import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getPersonalRequestsUiCopy,
  screenForContactDetails,
  fetchOpenWhiteboardRequests,
  createPersonalRequest,
  submitPartnerWhiteboardProposal,
  fetchVisitorPersonalRequestStatus,
  selectPersonalRequestProposal,
  fetchStudioPersonalRequests,
  normalizePersonalRequestLanguages,
  selectDefaultPersonalRequestLanguageId,
  saveVisitorPersonalRequestRef,
  removeVisitorPersonalRequestRef,
  getStoredVisitorPersonalRequestsForCountry,
  sanitizePartySizeInput,
  parsePartySizeInput,
  parseConfirmedPartnerIntroResponse,
} from '../lib/personalRequestsApi';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function stripSqlComments(sql: string): string {
  return sql.replace(/--.*$/gm, '');
}

describe('Adjustment 1 — Optional Email Disabled & My Planner Retained', () => {
  const partBSql = readRepoFile(
    'supabase/migrations/20261217050000_personal_requests_whiteboard_foundation.sql'
  );
  const partBRollback = readRepoFile(
    'supabase/migrations/rollbacks/20261217050000_personal_requests_whiteboard_foundation_rollback.sql'
  );
  const prEdge = readRepoFile('supabase/functions/personal_requests/index.ts');
  const prApi = readRepoFile('src/lib/personalRequestsApi.ts');
  const prModal = readRepoFile('src/components/PersonalRequestModal.tsx');
  const prPlanner = readRepoFile('src/components/PersonalRequestPlannerSection.tsx');

  it('removes notification_email column, RPC parameter, UI field, and notification_outbox email queuing', () => {
    assert.doesNotMatch(partBSql, /notification_email/i);
    assert.doesNotMatch(partBSql, /INSERT\s+INTO\s+public\.notification_outbox/i);
    assert.doesNotMatch(partBSql, /personal_req_proposal_email_/i);
    assert.doesNotMatch(prEdge, /notification_email|notificationEmail|p_notification_email/i);
    assert.doesNotMatch(prApi, /notification_email|emailLabel|emailHint/);
    assert.doesNotMatch(prModal, /notificationEmail|notification_email|emailLabel|type="email"/);
    // Rollback DROP signature matches 16-arg create_personal_request_secure
    assert.match(
      partBRollback,
      /DROP FUNCTION IF EXISTS public\.create_personal_request_secure\(TEXT, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, INT, UUID, INT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID\);/
    );
  });

  it('retains My Planner section and visitor recovery flow', () => {
    assert.match(prPlanner, /fetchVisitorPersonalRequestStatus/);
    assert.match(prPlanner, /selectPersonalRequestProposal/);
    assert.match(prPlanner, /fetchConfirmedPartnerIntroduction/);
    assert.match(prModal, /openPlanner/);
  });
});

describe('Adjustment 2 — Isolated A1, A2, A3 Migrations & Non-Regressive Rollbacks', () => {
  const a1Sql = readRepoFile(
    'supabase/migrations/20261217040100_a1_visitor_privacy_partner_opportunities.sql'
  );
  const a1Rollback = readRepoFile(
    'supabase/migrations/rollbacks/20261217040100_a1_visitor_privacy_partner_opportunities_rollback.sql'
  );
  const a2Sql = readRepoFile(
    'supabase/migrations/20261217040200_a2_partner_country_authority_approval_sync.sql'
  );
  const a2Rollback = readRepoFile(
    'supabase/migrations/rollbacks/20261217040200_a2_partner_country_authority_approval_sync_rollback.sql'
  );
  const a3Sql = readRepoFile(
    'supabase/migrations/20261217040300_a3_off_catalogue_partner_opportunities_visibility.sql'
  );
  const a3Rollback = readRepoFile(
    'supabase/migrations/rollbacks/20261217040300_a3_off_catalogue_partner_opportunities_visibility_rollback.sql'
  );
  const partnerEdge = readRepoFile('supabase/functions/partner_resolution/index.ts');

  it('verifies combined Part A file is removed and replaced by independent A1, A2, A3 files', () => {
    assert.equal(
      fs.existsSync(
        path.join(
          ROOT,
          'supabase/migrations/20261217040000_privacy_fix_partner_opportunities_and_country_guard.sql'
        )
      ),
      false
    );
    assert.equal(
      fs.existsSync(
        path.join(
          ROOT,
          'supabase/migrations/rollbacks/20261217040000_privacy_fix_partner_opportunities_and_country_guard_rollback.sql'
        )
      ),
      false
    );
  });

  it('A1 applies ONLY minimum visitor privacy correction and preserves existing INNER JOIN', () => {
    const body = stripSqlComments(a1Sql);
    assert.match(body, /CREATE OR REPLACE FUNCTION public\.get_partner_opportunities_secure/i);
    assert.doesNotMatch(body, /review_partner_profile_secure/i);
    assert.doesNotMatch(body, /'email'\s*,\s*c\.email/i);
    assert.doesNotMatch(body, /'phone_number'\s*,\s*c\.phone_number/i);
    assert.match(body, /'visitor_name'\s*,\s*c\.visitor_name/i);
    assert.match(
      body,
      /WHEN\s+m\.status\s*=\s*'selected'::public\.match_status[\s\S]*?AND\s+i\.status\s+IN\s*\('confirmed'::public\.inquiry_status,\s*'in_progress'::public\.inquiry_status\)/i
    );
    assert.doesNotMatch(body, /OR\s+i\.status\s+IN\s*\('awaiting_visitor'/i);
    assert.doesNotMatch(body, /LEFT\s+JOIN\s+public\.recommendations/i);
    const innerJoins = body.match(/JOIN\s+public\.recommendations/gi) || [];
    assert.equal(innerJoins.length, 3, 'A1 must preserve existing JOIN public.recommendations in all 3 scopes');
    assert.match(
      body,
      /REVOKE ALL ON FUNCTION public\.get_partner_opportunities_secure\(UUID, TEXT\) FROM PUBLIC, anon, authenticated;/i
    );
    assert.match(
      body,
      /GRANT EXECUTE ON FUNCTION public\.get_partner_opportunities_secure\(UUID, TEXT\) TO service_role;/i
    );
  });

  it('A2 applies ONLY approval-gated partner country authority correction and draft mutation is removed', () => {
    const body = stripSqlComments(a2Sql);
    assert.match(body, /CREATE OR REPLACE FUNCTION public\.review_partner_profile_secure/i);
    assert.doesNotMatch(body, /get_partner_opportunities_secure/i);
    assert.match(body, /JOIN\s+public\.service_areas\s+sa/i);
    assert.match(body, /JOIN\s+public\.countries\s+c/i);
    assert.match(body, /UPDATE\s+public\.partners[\s\S]*?SET\s+country_code\s*=\s*v_approved_country_code/i);
    assert.doesNotMatch(
      partnerEdge,
      /\.from\("partners"\)\s*\.update\(\{\s*country_code:\s*inferredCountryCode\s*\}\)/s
    );
  });

  it('A3 applies ONLY off-catalogue LEFT JOIN visibility on top of A1 privacy guards', () => {
    const body = stripSqlComments(a3Sql);
    assert.match(body, /CREATE OR REPLACE FUNCTION public\.get_partner_opportunities_secure/i);
    assert.doesNotMatch(body, /review_partner_profile_secure/i);
    assert.doesNotMatch(body, /'email'\s*,\s*c\.email/i);
    assert.doesNotMatch(body, /'phone_number'\s*,\s*c\.phone_number/i);
    assert.match(
      body,
      /WHEN\s+m\.status\s*=\s*'selected'::public\.match_status[\s\S]*?AND\s+i\.status\s+IN\s*\('confirmed'::public\.inquiry_status,\s*'in_progress'::public\.inquiry_status\)/i
    );
    const leftJoins = body.match(/LEFT\s+JOIN\s+public\.recommendations/gi) || [];
    assert.equal(leftJoins.length, 3, 'A3 must upgrade all 3 scopes to LEFT JOIN public.recommendations');
    assert.match(body, /'inquiry_domain',\s*i\.inquiry_domain/i);
  });

  it('ensures NO recovery script (A1, A2, or A3) ever restores insecure visitor email/phone disclosure', () => {
    for (const [name, sql] of [
      ['A1 rollback', a1Rollback],
      ['A2 rollback', a2Rollback],
      ['A3 rollback', a3Rollback],
    ]) {
      const body = stripSqlComments(sql);
      assert.doesNotMatch(body, /'email'\s*,\s*c\.email/i, `${name} must never restore email disclosure`);
      assert.doesNotMatch(body, /'phone_number'\s*,\s*c\.phone_number/i, `${name} must never restore phone disclosure`);
      assert.doesNotMatch(body, /OR\s+i\.status\s+IN\s*\('awaiting_visitor'/i, `${name} must never restore unselected partner leakage`);
    }
    assert.match(stripSqlComments(a2Rollback), /CREATE OR REPLACE FUNCTION public\.review_partner_profile_secure/i);
    assert.doesNotMatch(stripSqlComments(a3Rollback), /LEFT\s+JOIN\s+public\.recommendations/i);
  });
});

describe('Adjustment 3 — Minimum Functional Verification (Local Contract & Synthetic Logic Suite)', () => {
  const partBSql = readRepoFile(
    'supabase/migrations/20261217050000_personal_requests_whiteboard_foundation.sql'
  );
  const prEdge = readRepoFile('supabase/functions/personal_requests/index.ts');

  it('1. Existing recommendation inquiries remain untouched (no mutation of create_public_inquiry or unique_active_match_per_inquiry)', () => {
    assert.doesNotMatch(partBSql, /CREATE OR REPLACE FUNCTION public\.create_public_inquiry/i);
    assert.doesNotMatch(partBSql, /DROP INDEX[\s\S]*?unique_active_match_per_inquiry/i);
    assert.match(
      partBSql,
      /CHECK\s*\(inquiry_domain\s*=\s*'personal_request'\s*OR\s*service_area_id\s+IS\s+NOT\s+NULL\)/i
    );
  });

  it('2. Visitor contact information remains protected across Whiteboard, conversion, and PII screener', () => {
    // Whiteboard RPC strict allowlist
    const wbFn = partBSql.match(
      /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.list_open_requests_public_secure[\s\S]*?\$\$;/i
    );
    assert.ok(wbFn);
    const wbBody = stripSqlComments(wbFn[0]);
    assert.doesNotMatch(wbBody, /visitor_preferred_name|recovery_token_hash|visitor_external_id/i);
    assert.match(wbBody, /sa\.name_en/);

    // Conversion inserts NULL email & phone_number into inquiry_private_contacts
    assert.match(
      partBSql,
      /INSERT\s+INTO\s+public\.inquiry_private_contacts\s*\(inquiry_id,\s*visitor_name,\s*email,\s*phone_number\)\s*VALUES\s*\(v_inquiry_id,\s*v_guest_label,\s*NULL,\s*NULL\)/i
    );

    // Deterministic PII screener blocks synthetic contact payloads
    assert.equal(screenForContactDetails('Email me at synthetic.guest@example.test').blocked, true);
    assert.equal(screenForContactDetails('Call +381 64 555 0199').blocked, true);
    assert.equal(screenForContactDetails('Find me on WhatsApp @test_handle').blocked, true);
    assert.equal(
      screenForContactDetails('Private cultural tour in Belgrade for 2 adults, 2026-09-10, EUR 300 total.').blocked,
      false
    );
  });

  it('3. Anonymous Whiteboard browsing endpoint requires no partner session and uses allowlisted public RPC', () => {
    const startIdx = prEdge.indexOf('pathname.endsWith("/whiteboard")');
    const endIdx = prEdge.indexOf('pathname.endsWith("/reply")');
    assert.ok(startIdx > 0 && endIdx > startIdx, '/whiteboard route must precede /reply');
    const wbRoute = prEdge.slice(startIdx, endIdx);
    assert.doesNotMatch(wbRoute, /x-partner-session|validate_partner_session|verifyStudioAdmin/);
    assert.match(wbRoute, /list_open_requests_public_secure/);
  });

  it('4 & 5. Unauthenticated/unapproved users cannot reply; approved partners reply using Passport eligibility RPC', () => {
    const startIdx = prEdge.indexOf('pathname.endsWith("/reply")');
    const endIdx = prEdge.indexOf('pathname.endsWith("/visitor/status")');
    assert.ok(startIdx > 0 && endIdx > startIdx, '/reply route must precede /visitor/status');
    const replyRoute = prEdge.slice(startIdx, endIdx);
    assert.match(replyRoute, /x-partner-session/);
    assert.match(replyRoute, /validate_partner_session/);
    assert.match(replyRoute, /submit_personal_request_proposal_secure/);

    // SQL eligibility enforces active status, studio verification, routing eligibility, approved Passport, published intro & contact, country & language match
    const eligFn = partBSql.match(
      /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.check_partner_open_request_eligibility_internal[\s\S]*?\$\$;/i
    );
    assert.ok(eligFn);
    const eligBody = stripSqlComments(eligFn[0]);
    assert.match(eligBody, /v_partner\.status_text\s*<>\s*'active'/i);
    assert.match(eligBody, /STUDIO_VERIFICATION_REQUIRED/);
    assert.match(eligBody, /NOT_ROUTING_ELIGIBLE/);
    assert.match(eligBody, /v_ppc\.review_status_text\s+IS\s+DISTINCT\s+FROM\s+'approved'/i);
    assert.match(eligBody, /intro_published/i);
    assert.match(eligBody, /published_contact_phone|published_contact_email/i);
    assert.match(eligBody, /v_partner\.country_code\s*<>\s*v_country/i);
    assert.match(eligBody, /public\.partner_languages/i);
  });

  it('6. Three-proposal FIFO limit and duplicate partner prevention enforced atomically at DB layer', () => {
    assert.match(partBSql, /UNIQUE\s*\(personal_request_id,\s*round_number,\s*partner_id\)/i);
    assert.match(partBSql, /FROM\s+public\.personal_requests\s+WHERE\s+id\s*=\s*p_request_id\s+FOR\s+UPDATE/i);
    assert.match(partBSql, /v_req\.proposal_count\s*>=\s*v_req\.max_proposals/i);
    assert.match(partBSql, /'PROPOSALS_CLOSED'/);
    assert.match(partBSql, /'ALREADY_SUBMITTED'/);
  });

  it('7. Visitor selection atomically enters existing handshake (inquiries + inquiry_matches + partner_responses)', () => {
    const selFn = partBSql.match(
      /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.select_personal_request_proposal_secure[\s\S]*?\$\$;/i
    );
    assert.ok(selFn);
    const selBody = stripSqlComments(selFn[0]);
    assert.match(selBody, /INSERT\s+INTO\s+public\.inquiries/i);
    assert.match(selBody, /'personal_request'/);
    assert.match(selBody, /INSERT\s+INTO\s+public\.inquiry_matches/i);
    assert.match(selBody, /'selected'::public\.match_status/i);
    assert.match(selBody, /INSERT\s+INTO\s+public\.partner_responses/i);
    assert.match(selBody, /INSERT\s+INTO\s+public\.inquiry_private_contacts/i);
    assert.match(selBody, /recovery_token_hash/i);
  });

  it('8. Protected visitor and Studio operations reject unauthorised requests', () => {
    // Visitor endpoints require x-visitor-token + SHA-256 hash match in SQL
    assert.match(prEdge, /pathname\.endsWith\("\/visitor\/status"\)[\s\S]*?x-visitor-token/);
    assert.match(prEdge, /pathname\.endsWith\("\/visitor\/select"\)[\s\S]*?x-visitor-token/);
    assert.match(prEdge, /pathname\.endsWith\("\/visitor\/action"\)[\s\S]*?x-visitor-token/);
    // Studio endpoints require verifyStudioAdmin
    assert.match(prEdge, /pathname\.endsWith\("\/admin\/list"\)[\s\S]*?verifyStudioAdmin/);
    assert.match(prEdge, /pathname\.endsWith\("\/admin\/toggle"\)[\s\S]*?verifyStudioAdmin/);
    assert.match(prEdge, /pathname\.endsWith\("\/admin\/moderate"\)[\s\S]*?verifyStudioAdmin/);
    // Zero anon/authenticated table or RPC grants
    assert.match(partBSql, /REVOKE\s+ALL\s+ON\s+public\.personal_requests\s+FROM\s+PUBLIC,\s*anon,\s*authenticated/i);
    assert.match(partBSql, /REVOKE\s+ALL\s+ON\s+public\.personal_request_proposals\s+FROM\s+PUBLIC,\s*anon,\s*authenticated/i);
  });

  it('9. Disabled countries cannot create or receive Whiteboard requests (disabled by default)', () => {
    assert.match(partBSql, /'personal_requests_enabled_countries',\s*''/);
    assert.match(partBSql, /IF\s+NOT\s+public\.is_personal_requests_country_enabled\(v_country\)\s+THEN[\s\S]*?'FEATURE_DISABLED'/i);
    assert.match(partBSql, /v_enabled\s*:=\s*public\.is_personal_requests_country_enabled\(v_country\);[\s\S]*?'enabled',\s*FALSE/i);
  });

  it('client API helpers fail safely when backend env vars are not configured and localized copy covers all 7 languages', async () => {
    // Without VITE_SUPABASE_URL in Node test env, helpers degrade safely without throwing
    const wb = await fetchOpenWhiteboardRequests({ countryCode: 'RS' });
    assert.equal(wb.success, false);
    assert.equal(wb.enabled, false);

    const created = await createPersonalRequest({
      country_code: 'RS',
      destination_label: 'Belgrade',
      preferred_date: '2026-09-10T10:00:00.000Z',
      party_size: 2,
      preferred_language_id: '00000000-0000-0000-0000-000000000001',
      description: 'Synthetic cultural request for test verification only.',
    });
    assert.equal(created.success, false);

    const reply = await submitPartnerWhiteboardProposal({
      partnerSessionToken: 'synthetic-unauth-token',
      requestId: '00000000-0000-0000-0000-000000000002',
      responseType: 'accept_as_requested',
      message: 'Synthetic proposal message for local client contract check.',
    });
    assert.equal(reply.success, false);

    const status = await fetchVisitorPersonalRequestStatus('00000000-0000-0000-0000-000000000002', 'invalid');
    assert.equal(status.success, false);

    const sel = await selectPersonalRequestProposal('00000000-0000-0000-0000-000000000002', 'invalid', '00000000-0000-0000-0000-000000000003');
    assert.equal(sel.success, false);

    const studio = await fetchStudioPersonalRequests('invalid-jwt');
    assert.equal(studio.success, false);

    const langs = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;
    const notices = new Set<string>();
    for (const lang of langs) {
      const copy = getPersonalRequestsUiCopy(lang);
      assert.ok(copy.ctaButton.length > 3);
      assert.ok(copy.privacyNotice.length > 40);
      assert.ok(copy.whiteboardTitle.length > 3);
      notices.add(copy.privacyNotice);
    }
    assert.equal(notices.size, 7);
  });

  it('normalizes canonical languages cleanly, excludes en-test, and renders in-flow accessible dropdowns in PersonalRequestModal', () => {
    const normalized = normalizePersonalRequestLanguages([
      { id: 'u-test', code: 'en-test', name: 'English Test' },
      { id: 'u-sr', code: 'sr', name: 'Serbian' },
      { id: 'u-en', code: 'en', name: 'English' },
      { id: 'u-en', code: 'en', name: 'English Duplicate' },
      { id: 'u-de', code: 'de', name: 'German' },
    ]);
    assert.deepEqual(
      normalized.map((l) => l.code),
      ['en', 'de', 'sr']
    );

    assert.equal(selectDefaultPersonalRequestLanguageId(normalized, 'sr-RS'), 'u-sr');
    assert.equal(selectDefaultPersonalRequestLanguageId(normalized, 'fr'), 'u-en');
    assert.equal(selectDefaultPersonalRequestLanguageId([], 'en'), '');

    const prModal = readRepoFile('src/components/PersonalRequestModal.tsx');
    const prApi = readRepoFile('src/lib/personalRequestsApi.ts');
    assert.doesNotMatch(prModal, /<select\b/);
    assert.match(prModal, /role="listbox"/);
    assert.match(prModal, /personal-request-language-select/);
    assert.match(prApi, /supabase[\s\S]*?\.from\('languages'\)/);
  });

  it('positions Explore primary CTA below search & above categories, adds Welcome secondary CTA & zero-search contextual CTA without duplication, and shares one PersonalRequestModal across all 7 languages', () => {
    const appSrc = readRepoFile('src/App.tsx');

    // 1. All 7 languages provide localized heading, supporting text, zero-search prompt, and CTA button
    const langs = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;
    const headings = new Set<string>();
    const supporting = new Set<string>();
    const emptyHeadings = new Set<string>();
    for (const lang of langs) {
      const copy = getPersonalRequestsUiCopy(lang);
      assert.ok(copy.ctaHeading.length > 3);
      assert.ok(copy.ctaSupportingText.length > 3);
      assert.ok(copy.searchEmptyCtaHeading.length > 3);
      headings.add(copy.ctaHeading);
      supporting.add(copy.ctaSupportingText);
      emptyHeadings.add(copy.searchEmptyCtaHeading);
    }
    assert.equal(headings.size, 7);
    assert.equal(supporting.size, 7);
    assert.equal(emptyHeadings.size, 7);
    assert.equal(getPersonalRequestsUiCopy('en').ctaHeading, 'Looking for something special?');
    assert.equal(getPersonalRequestsUiCopy('en').ctaSupportingText, 'Tell us what you have in mind.');
    assert.equal(getPersonalRequestsUiCopy('en').searchEmptyCtaHeading, "Didn't find what you were looking for?");
    assert.equal(getPersonalRequestsUiCopy('en').ctaButton, 'Make a personal request');

    // 2. Single shared PersonalRequestModal mounted in App (reused by Welcome, Explore, Search empty state & Planner)
    const modalMounts = appSrc.match(/<PersonalRequestModal\b/g) || [];
    assert.equal(modalMounts.length, 1, 'All entry points must share the single PersonalRequestModal instance');

    // 3. Explore primary placement is positioned after search input and BEFORE Category Selector, with old bottom CTA removed
    const searchIdx = appSrc.indexOf('data-testid="explore-search-input"');
    const primaryCtaIdx = appSrc.indexOf('data-testid="explore-personal-request-cta"');
    const categoryIdx = appSrc.indexOf('{/* 4. Category Selector');
    const resultsListIdx = appSrc.indexOf('data-testid="explore-results-list"');
    assert.ok(searchIdx > 0 && primaryCtaIdx > searchIdx, 'Explore primary CTA must appear below search input');
    assert.ok(categoryIdx > primaryCtaIdx, 'Explore primary CTA must appear above category selector');
    assert.equal(
      appSrc.indexOf('data-testid="explore-personal-request-cta"', primaryCtaIdx + 1),
      -1,
      'Old bottom-of-page Explore Personal Request CTA must be removed'
    );
    assert.ok(resultsListIdx > categoryIdx);

    // 4. Explore primary CTA suppresses itself during zero-result search to avoid duplicate buttons
    assert.match(
      appSrc,
      /!\(isSearchActive\s*&&\s*sortedFilteredRecs\.length\s*===\s*0\)[\s\S]{0,120}data-testid="explore-personal-request-cta"/
    );

    // 5. Contextual zero-search placement exists inside explore-search-empty-state and respects personalRequestsEnabled
    assert.match(
      appSrc,
      /data-testid="explore-search-empty-state"[\s\S]*?personalRequestsEnabled[\s\S]*?data-testid="explore-search-empty-personal-request-cta"/
    );

    // 6. Welcome secondary placement exists in HomeScreen immediately ABOVE discovery carousel with outlined ivory/oxblood styling and country gating
    assert.match(
      appSrc,
      /personalRequestsEnabled[\s\S]{0,180}data-testid="welcome-personal-request-cta"[\s\S]{0,360}bg-\[#FAF9F5\]\s+border\s+border-\[#800020\][\s\S]{0,120}text-\[#800020\]/
    );
    const welcomeCtaIdx = appSrc.indexOf('data-testid="welcome-personal-request-cta"');
    const homePrefsRowIdx = appSrc.indexOf('data-testid="home-preferences-row"');
    const homeCarouselIdx = appSrc.indexOf('id="recommendations-section"');
    assert.ok(homePrefsRowIdx > 0 && welcomeCtaIdx > homePrefsRowIdx, 'Welcome CTA must appear below preferences row');
    assert.ok(homeCarouselIdx > welcomeCtaIdx, 'Welcome CTA must appear immediately ABOVE discovery carousel');
    assert.equal(
      appSrc.indexOf('data-testid="welcome-personal-request-cta"', welcomeCtaIdx + 1),
      -1,
      'Welcome CTA must not be duplicated below discovery carousel'
    );
  });

  it('decouples My Planner PersonalRequestPlannerSection from scheduledItems.length > 0 and preserves access on empty itinerary and disabled countries', () => {
    const appSrc = readRepoFile('src/App.tsx');
    const prPlannerSrc = readRepoFile('src/components/PersonalRequestPlannerSection.tsx');

    // Locate PlanScreen boundaries and the scheduledItems.length === 0 conditional branch
    const planStart = appSrc.indexOf('function PlanScreen(');
    const planEnd = appSrc.indexOf('const BUSINESS_PAIRINGS =', planStart);
    assert.ok(planStart > 0 && planEnd > planStart);
    const planSrc = appSrc.slice(planStart, planEnd);

    const mastheadIdx = planSrc.indexOf('testIdPrefix="planner"');
    const topSlotIdx = planSrc.indexOf('placement="top"');
    const itinerarySectionIdx = planSrc.indexOf('id="planner-itinerary-section"');
    const emptyBranchIdx = planSrc.indexOf('{scheduledItems.length === 0 ? (');
    const composerIdx = planSrc.indexOf('<TimeBoxedPlanComposer');
    const discreetSlotIdx = planSrc.indexOf('placement="discreet"');

    // 1. Top placement sits immediately below Planner masthead and above itinerary section when visitor has stored requests
    assert.ok(mastheadIdx > 0 && topSlotIdx > mastheadIdx, 'Top Personal Requests slot must appear below Planner masthead');
    assert.ok(itinerarySectionIdx > topSlotIdx, 'Top Personal Requests slot must appear before Your itinerary section when stored requests exist');
    assert.match(
      planSrc,
      /\{hasStoredPersonalRequests\s*&&\s*\(\s*<PersonalRequestPlannerSection[\s\S]*?placement="top"/
    );
    // Top placement must NOT be gated by personalRequestsEnabled so existing requests remain accessible if country is later disabled
    const topSlotSnippet = planSrc.slice(Math.max(0, topSlotIdx - 320), topSlotIdx + 40);
    assert.doesNotMatch(topSlotSnippet, /hasStoredPersonalRequests\s*&&\s*personalRequestsEnabled/);

    // 2. No PersonalRequestPlannerSection remains inside the scheduledItems.length === 0 ? (...) : (...) branch
    assert.ok(emptyBranchIdx > itinerarySectionIdx);
    const discreetCommentIdx = planSrc.indexOf('{/* 2b. Discreet Personal Request');
    assert.ok(discreetCommentIdx > emptyBranchIdx && discreetSlotIdx > discreetCommentIdx && composerIdx > discreetSlotIdx);
    const insideItineraryTernary = planSrc.slice(emptyBranchIdx, discreetCommentIdx);
    assert.doesNotMatch(
      insideItineraryTernary,
      /<PersonalRequestPlannerSection\b/,
      'PersonalRequestPlannerSection must not be nested inside the scheduledItems.length > 0 branch'
    );

    // 3. Discreet creation option sits outside itinerary branch when visitor has no existing requests & country is enabled
    assert.match(
      planSrc,
      /\{!hasStoredPersonalRequests\s*&&\s*personalRequestsEnabled\s*&&\s*\(\s*<PersonalRequestPlannerSection[\s\S]*?placement="discreet"/
    );

    // 4. PersonalRequestPlannerSection itself keeps stored requests visible even when showCreateButton is false (country creation disabled)
    assert.match(prPlannerSrc, /if\s*\(refs\.length\s*===\s*0\s*&&\s*!showCreateButton\)\s*return\s*null;/);
    assert.match(prPlannerSrc, /\{showCreateButton\s*&&\s*onCreateNew\s*&&\s*\(/);

    // 5. Behavioral check on per-country visitor request storage (independent of itinerary state)
    const testIdRs = 'test-req-rs-empty-itinerary';
    const testIdHu = 'test-req-hu-empty-itinerary';
    try {
      saveVisitorPersonalRequestRef({
        requestId: testIdRs,
        referenceCode: 'PR-RS-TEST1',
        rawToken: 'synthetic-token-rs',
        countryCode: 'RS',
        destinationLabel: 'Belgrade',
        createdAt: new Date().toISOString(),
      });
      saveVisitorPersonalRequestRef({
        requestId: testIdHu,
        referenceCode: 'PR-HU-TEST1',
        rawToken: 'synthetic-token-hu',
        countryCode: 'HU',
        destinationLabel: 'Budapest',
        createdAt: new Date().toISOString(),
      });

      const rsRefs = getStoredVisitorPersonalRequestsForCountry('RS');
      const huRefs = getStoredVisitorPersonalRequestsForCountry('HU');
      assert.ok(rsRefs.some((r) => r.requestId === testIdRs));
      assert.ok(!rsRefs.some((r) => r.requestId === testIdHu));
      assert.ok(huRefs.some((r) => r.requestId === testIdHu));
    } finally {
      removeVisitorPersonalRequestRef(testIdRs);
      removeVisitorPersonalRequestRef(testIdHu);
    }
  });

  it('allows freely clearing and entering number of people on iOS without snapping back to 1 mid-typing', () => {
    // Clearing field returns empty string instead of snapping to "1"
    assert.equal(sanitizePartySizeInput(''), '');
    assert.equal(sanitizePartySizeInput('4'), '4');
    assert.equal(sanitizePartySizeInput('12'), '12');
    assert.equal(sanitizePartySizeInput('123', 2), '12');
    assert.equal(sanitizePartySizeInput(' 8a '), '8');

    // Range validation on submit/blur
    assert.equal(parsePartySizeInput('', 1, 50), null);
    assert.equal(parsePartySizeInput('0', 1, 50), null);
    assert.equal(parsePartySizeInput('51', 1, 50), null);
    assert.equal(parsePartySizeInput('1', 1, 50), 1);
    assert.equal(parsePartySizeInput('12', 1, 50), 12);
    assert.equal(parsePartySizeInput('04', 1, 50), 4);
    assert.equal(parsePartySizeInput('50', 1, 50), 50);

    // UI inputs use type="text" + inputMode="numeric" + pattern="[0-9]*" and never coerce empty value to 1 in onChange
    for (const relPath of [
      'src/components/PersonalRequestModal.tsx',
      'src/components/PrivatePrivilegesModal.tsx',
      'src/components/MadeInSerbiaDetailView.tsx',
    ]) {
      const src = readRepoFile(relPath);
      assert.match(src, /inputMode="numeric"/, `${relPath} must use numeric inputMode for iOS`);
      assert.match(src, /pattern="\[0-9\]\*"/, `${relPath} must set numeric pattern for iOS keypad`);
      assert.doesNotMatch(
        src,
        /setPartySize\(Math\.max\(1,\s*(?:Math\.min|parseInt)/,
        `${relPath} must not clamp empty partySize input back to 1 on every keystroke`
      );
    }
  });

  it('unlocks direct partner contact strictly post-selection and never renders an empty unlocked-contact card', () => {
    // 1. Parser rejects introduction_available: false even when success: true
    const unavailable = parseConfirmedPartnerIntroResponse({
      success: true,
      introduction_available: false,
      message: 'No eligible partner match found for this inquiry.',
    });
    assert.equal(unavailable.success, false);

    // 2. Parser rejects payloads with no published phone or email
    const noContact = parseConfirmedPartnerIntroResponse({
      success: true,
      introduction_available: true,
      partner_name: 'UNO1',
      introduction: 'Licensed local guide in Belgrade.',
      contact_phone: '   ',
      contact_email: null,
    });
    assert.equal(noContact.success, false);
    assert.equal(noContact.partner_name, 'UNO1');

    // 3. Parser correctly handles string `introduction` from visitor_resolution /partner-introduction
    const valid = parseConfirmedPartnerIntroResponse({
      success: true,
      introduction_available: true,
      partner_name: 'UNO1',
      partner_code: 'UNO1',
      introduction: 'Licensed local guide in Belgrade.',
      contact_phone: ' +381 64 555 0100 ',
      contact_email: ' uno1-test@idemo.group ',
    });
    assert.equal(valid.success, true);
    assert.equal(valid.partner_name, 'UNO1');
    assert.equal(valid.partner_code, 'UNO1');
    assert.equal(valid.intro_published, 'Licensed local guide in Belgrade.');
    assert.equal(valid.contact_phone, '+381 64 555 0100');
    assert.equal(valid.contact_email, 'uno1-test@idemo.group');

    // 4. personal_requests /visitor/status gates selected_partner_contact strictly on status === "selected" & approved published fields only
    const statusRouteStart = prEdge.indexOf('pathname.endsWith("/visitor/status")');
    const statusRouteEnd = prEdge.indexOf('pathname.endsWith("/visitor/select")');
    assert.ok(statusRouteStart > 0 && statusRouteEnd > statusRouteStart);
    const statusRoute = prEdge.slice(statusRouteStart, statusRouteEnd);
    assert.match(statusRoute, /data\.request\?\.status\s*===\s*"selected"/);
    assert.match(statusRoute, /\.eq\("review_status",\s*"approved"\)/);
    assert.match(statusRoute, /published_contact_phone,\s*published_contact_email/);
    assert.doesNotMatch(statusRoute, /draft_contact_phone|draft_contact_email/);

    // 5. visitor_resolution /partner-introduction is read-only rate-limited, avoids fragile embedded inquiries!inner filter, and keeps strict confirmation gate
    const vrEdge = readRepoFile('supabase/functions/visitor_resolution/index.ts');
    assert.match(vrEdge, /isReadOnly\s*=[\s\S]*?path\.endsWith\("\/partner-introduction"\)/);
    const introRouteStart = vrEdge.indexOf('path.endsWith("/partner-introduction")');
    const introRouteEnd = vrEdge.indexOf('Endpoint not found.', introRouteStart);
    assert.ok(introRouteStart > 0 && introRouteEnd > introRouteStart);
    const introRoute = vrEdge.slice(introRouteStart, introRouteEnd);
    assert.doesNotMatch(introRoute, /inquiries!inner/);
    assert.match(introRoute, /matches\.find\(\(m:\s*any\)\s*=>\s*m\.status\s*===\s*"selected"\)/);
    assert.match(introRoute, /match\.status\s*===\s*"selected"\s*&&\s*\(inquiryStatus\s*===\s*"confirmed"\s*\|\|\s*inquiryStatus\s*===\s*"in_progress"\)/);
    assert.doesNotMatch(introRoute, /draft_contact_phone|draft_contact_email/);

    // 6. PersonalRequestPlannerSection requires actual phone/email before rendering green unlocked card and provides retry banner otherwise
    const prPlannerSrc = readRepoFile('src/components/PersonalRequestPlannerSection.tsx');
    assert.match(
      prPlannerSrc,
      /confirmedContact\?\.success\s*&&\s*Boolean\(confirmedContact\.contact_phone\s*\|\|\s*confirmedContact\.contact_email\)/
    );
    assert.match(prPlannerSrc, /data-testid="personal-request-contact-unavailable"/);
  });
});
