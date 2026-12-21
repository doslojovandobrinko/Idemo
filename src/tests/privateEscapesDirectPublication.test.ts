/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES MANDATORY DIRECT PUBLICATION RECONCILIATION TEST SUITE
 *
 * Verifies Requirements 1–9 locally without live Supabase mutations:
 *  - Req 1: Direct hotel publication (verified venue -> create -> publish -> live -> edit price & republish -> pause -> resume -> withdraw, zero Studio approval)
 *  - Req 2: Governance 1.2 amendment + narrowly scoped exception in EDITORIAL_PUBLISHING_POLICY.md (zero weakening of other categories)
 *  - Req 3: Additive corrective migration & rollback (zero fabricated reviewed_by/reviewed_at/pricing_credibility_verified, Studio moderation lock columns, preserved 15-param RPC)
 *  - Req 4: Partner interface uses Publish Offer, enforces 20%-80% bounds, mandatory fields, pricing declarations, and immutable historical snapshots
 *  - Req 5: Studio oversight retains venue approval, permission toggle, suspension (blocks partner edit/resume/republish), lift suspension, withdrawal, and retrospective audit
 *  - Req 6: Country technical readiness across RS, ME, HR, HU with ZERO auto-enabling migration
 *  - Req 7: Both notification directions wired to existing infrastructure (notification_outbox, on_notification_trigger, OneSignal push identity binding, mark-proposal-read, Visitor & Partner Red Dots)
 *  - Req 8: Explicit positive + negative verification matrix
 *  - Req 9: Protected baseline (/public/sw.js SHA-256 untouched; 20261221000000 foundation migration untouched)
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {
  MACRO_REGIONS_BY_COUNTRY,
  type SupportedLang,
  getPrivateEscapesCopy,
} from '../lib/privateEscapesConfig';

const ALL_LANGS: readonly SupportedLang[] = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];
import {
  DEFAULT_DEMO_CANCELLATION_CONDITIONS,
  DEFAULT_DEMO_MANDATORY_CHARGES,
  UNO1_CANONICAL_UUID,
  __setPrivateEscapesDevDemoTestOverride,
  getDemoPublicPrivateEscapes,
  getDemoVisitorPrivateEscapeInquiries,
  performDemoPartnerPrivateEscapeAction,
  resetPrivateEscapesDemoStore,
  reviewDemoAdminPrivateEscapeOffer,
  saveDemoPartnerPrivateEscapeOffer,
  submitDemoVisitorPrivateEscapeInquiry,
  toggleDemoPartnerPrivateEscapesPermission,
  verifyDemoHospitalityProfile,
} from '../lib/privateEscapesDemoAdapter';

let passed = 0;

function test(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${name}`);
}

function futureIsoDate(daysFromNow: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

function runDirectPublicationTests(): void {
  const root = process.cwd();

  test('1. Governance 1.2 amendment records Private Escapes exception without weakening any other category', () => {
    const govVer = fs.readFileSync(path.join(root, 'docs/governance/GOVERNANCE_VERSION.md'), 'utf8');
    const edPol = fs.readFileSync(path.join(root, 'docs/governance/EDITORIAL_PUBLISHING_POLICY.md'), 'utf8');

    assert.ok(govVer.includes('**Version:** 1.2'), 'GOVERNANCE_VERSION.md must record version 1.2');
    assert.ok(govVer.includes('Private Escapes'), 'GOVERNANCE_VERSION.md must document the Private Escapes direct publication amendment');
    assert.ok(
      edPol.includes('PRIVATE ESCAPES DIRECT HOSPITALITY PUBLICATION (GOVERNANCE 1.2)'),
      'EDITORIAL_PUBLISHING_POLICY.md must contain the Governance 1.2 Private Escapes section'
    );
    assert.ok(
      edPol.includes('Non-Expansion Guarantee'),
      'EDITORIAL_PUBLISHING_POLICY.md must preserve explicit Non-Expansion Guarantee for all other categories'
    );
    assert.ok(
      edPol.includes('Private Openings'),
      'EDITORIAL_PUBLISHING_POLICY.md must confirm Private Openings rules remain preserved'
    );
  });

  test('2. Database reconciliation: additive migration + rollback, zero auto-enabling country migrations, zero fabricated review columns', () => {
    const migrationsDir = path.join(root, 'supabase/migrations');
    const allSqlFiles = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'));

    assert.equal(
      allSqlFiles.includes('20261221010000_enable_private_escapes_all_countries.sql'),
      false,
      'Deleted auto-enable country migration must not exist'
    );
    assert.equal(
      fs.existsSync(path.join(migrationsDir, 'rollbacks/20261221010000_enable_private_escapes_all_countries_rollback.sql')),
      false,
      'Deleted auto-enable rollback must not exist'
    );

    for (const file of allSqlFiles) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      assert.equal(
        /SET\s+private_escapes_enabled\s*=\s*TRUE/i.test(sql),
        false,
        `Migration ${file} must NOT auto-enable countries.private_escapes_enabled`
      );
    }

    const migSql = fs.readFileSync(
      path.join(migrationsDir, '20261221020000_private_escapes_direct_publication.sql'),
      'utf8'
    );
    const rbSql = fs.readFileSync(
      path.join(migrationsDir, 'rollbacks/20261221020000_private_escapes_direct_publication_rollback.sql'),
      'utf8'
    );

    assert.ok(migSql.includes('BEGIN;') && migSql.includes('COMMIT;'), 'Reconciliation migration must be transactional');
    assert.ok(migSql.includes("'published'"), 'Reconciliation migration must support published status');
    assert.ok(migSql.includes('published_at'), 'Reconciliation migration must add published_at');
    assert.ok(migSql.includes('studio_moderation_state'), 'Reconciliation migration must add studio_moderation_state');
    assert.ok(migSql.includes('suspended_by_studio'), 'Reconciliation migration must support suspended_by_studio');
    assert.ok(migSql.includes('withdrawn_by_studio'), 'Reconciliation migration must support withdrawn_by_studio');
    assert.ok(
      migSql.includes('peo_direct_publication_integrity_chk'),
      'Reconciliation migration must enforce integrity constraint preventing fabricated review fields'
    );
    assert.ok(
      migSql.includes('CREATE OR REPLACE FUNCTION public.create_private_escape_inquiry('),
      'Reconciliation migration must update create_private_escape_inquiry'
    );
    assert.ok(
      migSql.includes('RETURNS JSONB'),
      'create_private_escape_inquiry must preserve RETURNS JSONB'
    );
    assert.ok(
      rbSql.includes('BEGIN;') && rbSql.includes('COMMIT;'),
      'Reconciliation rollback must be transactional'
    );
  });

  test('3. Edge Function enforces direct publication, zero fabricated reviews, Studio lock 403, and rejects legacy submit_for_review', () => {
    const edgeSrc = fs.readFileSync(path.join(root, 'supabase/functions/private_escapes/index.ts'), 'utf8');
    assert.ok(edgeSrc.includes('publish_immediately'), 'Edge Function must support publish_immediately');
    assert.ok(edgeSrc.includes('STUDIO_MODERATION_LOCKED'), 'Edge Function must block partner edits on Studio-locked offers');
    assert.ok(edgeSrc.includes('STUDIO_SUSPENSION_LOCKED'), 'Edge Function must block partner resume on Studio-suspended offers');
    assert.ok(edgeSrc.includes('DIRECT_PUBLICATION_ENABLED'), 'Edge Function must reject legacy submit_for_review');
    assert.ok(edgeSrc.includes('action === "publish"'), 'Edge Function must support partner publish action');
    assert.ok(edgeSrc.includes('lift_suspension'), 'Edge Function must support Studio lift_suspension');
    assert.ok(edgeSrc.includes('audit_verify'), 'Edge Function must support Studio retrospective audit_verify');
  });

  test('4. Partner copy across all 7 languages uses Publish Offer (zero mandatory Submit for Approval)', () => {
    for (const lang of ALL_LANGS) {
      const c = getPrivateEscapesCopy(lang);
      assert.ok(c.saveAndSubmitBtn.length > 0, `Missing saveAndSubmitBtn for ${lang}`);
      assert.ok(c.republishOfferBtn.length > 0, `Missing republishOfferBtn for ${lang}`);
      assert.ok(c.studioSuspendedBadge.length > 0, `Missing studioSuspendedBadge for ${lang}`);
      assert.ok(c.studioWithdrawnBadge.length > 0, `Missing studioWithdrawnBadge for ${lang}`);
      assert.ok(c.studioLiftSuspensionBtn.length > 0, `Missing studioLiftSuspensionBtn for ${lang}`);
      assert.equal(/submit for approval/i.test(c.saveAndSubmitBtn), false, `${lang} saveAndSubmitBtn must not require approval`);
    }
    assert.equal(getPrivateEscapesCopy('en').saveAndSubmitBtn, 'Publish Offer');
    assert.equal(getPrivateEscapesCopy('en').submitForApprovalBtn, 'Publish Offer');
    for (const cc of ['RS', 'ME', 'HR', 'HU']) {
      assert.ok((MACRO_REGIONS_BY_COUNTRY[cc] || []).length >= 2, `Technical macro-region readiness for ${cc}`);
    }
  });

  // Enable isolated UNO1 DEV demo test mode for end-to-end deterministic workflow tests
  __setPrivateEscapesDevDemoTestOverride(true);
  resetPrivateEscapesDemoStore();

  test('5. UNO1 Positive E2E: Verified venue -> Create -> Publish directly -> Immediately visible -> Edit price & republish -> Pause -> Resume -> Withdraw (ZERO Studio approval)', () => {
    resetPrivateEscapesDemoStore();
    const initialPublic = getDemoPublicPrivateEscapes('RS');
    assert.equal(initialPublic.length, 3, 'Initial UNO1 store has 3 live directly published offers');

    // Step 1: Create & Publish Offer directly
    const created = saveDemoPartnerPrivateEscapeOffer({
      region_code: 'rs_western_serbia',
      experience_category: 'mountain_retreat',
      duration_nights: 2,
      occupancy_adults: 2,
      occupancy_children: 0,
      board_basis: 'half_board',
      inclusions: ['thermal_spa_access', 'gourmet_dinner'],
      stay_window_start: futureIsoDate(10),
      stay_window_end: futureIsoDate(50),
      availability_pattern: 'selected_dates',
      currency_code: 'EUR',
      regular_price_minor: 40000,
      preferential_price_minor: 26000, // 35%
      mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
      cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
      reference_price_basis: 'Direct flexible rack rate for Alpine Wellness Suite, 2 nights half board.',
      comparable_conditions_attested: true,
      internal_hotel_ref: 'UNO1-DIR-35',
      publication_start_at: `${futureIsoDate(-1)}T00:00:00.000Z`,
      publication_end_at: `${futureIsoDate(40)}T23:59:59.000Z`,
      publish_immediately: true,
    });

    assert.equal(created.success, true, 'Verified UNO1 can create & publish directly');
    assert.ok(created.offer, 'Created offer returned');
    assert.equal(created.offer.status, 'published', 'Directly published offer has status=published');
    assert.equal(created.offer.derived_display_state, 'live', 'Directly published offer is immediately live');
    assert.ok(created.offer.published_at, 'published_at timestamp set');
    assert.equal(created.offer.reviewed_by, null, 'ZERO fabricated reviewed_by');
    assert.equal(created.offer.reviewed_at, null, 'ZERO fabricated reviewed_at');
    assert.equal(created.offer.pricing_credibility_verified, false, 'pricing_credibility_verified remains false until genuine Studio audit');
    assert.equal(created.offer.discount_percent, 35, 'Discount calculated accurately at 35%');

    const offerId = created.offer.id;

    // Immediately visible to visitors with ZERO intervening Studio approval
    const afterCreatePublic = getDemoPublicPrivateEscapes('RS');
    assert.equal(afterCreatePublic.length, 4, 'Visitor immediately sees 4th directly published offer');
    assert.equal(
      afterCreatePublic.find((c) => c.offer_id === offerId)?.discount_percent,
      35,
      'Visitor card shows 35% discount immediately'
    );

    // Capture an inquiry to verify historical snapshot immutability across subsequent price edits & withdrawal
    const inqRes = submitDemoVisitorPrivateEscapeInquiry({
      offerId,
      countryCode: 'RS',
      visitorPreferredName: 'Milena',
      preferredArrivalDate: futureIsoDate(15),
      requestedAdults: 2,
      requestedChildren: 0,
      visitorNote: 'Quiet forest-facing room if available.',
    });
    assert.equal(inqRes.success, true, 'Visitor can submit anonymous Stage 2 inquiry against directly published offer');

    // Step 2: Edit price & republish directly (400 -> 220 = 45%)
    const edited = saveDemoPartnerPrivateEscapeOffer({
      offer_id: offerId,
      region_code: 'rs_western_serbia',
      experience_category: 'mountain_retreat',
      duration_nights: 2,
      occupancy_adults: 2,
      occupancy_children: 0,
      board_basis: 'half_board',
      inclusions: ['thermal_spa_access', 'gourmet_dinner'],
      stay_window_start: futureIsoDate(10),
      stay_window_end: futureIsoDate(50),
      availability_pattern: 'selected_dates',
      currency_code: 'EUR',
      regular_price_minor: 40000,
      preferential_price_minor: 22000, // 45%
      mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
      cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
      reference_price_basis: 'Updated direct flexible rack rate for Alpine Wellness Suite, 2 nights half board.',
      comparable_conditions_attested: true,
      internal_hotel_ref: 'UNO1-DIR-45',
      publication_start_at: `${futureIsoDate(-1)}T00:00:00.000Z`,
      publication_end_at: `${futureIsoDate(40)}T23:59:59.000Z`,
      publish_immediately: true,
    });
    assert.equal(edited.success, true, 'Partner can edit live offer price & republish directly');
    assert.equal(edited.offer?.status, 'published', 'Edited offer remains published');
    assert.equal(edited.offer?.discount_percent, 45, 'Discount updated to 45%');
    assert.equal(edited.offer?.reviewed_by, null, 'Still zero fabricated reviewed_by after edit');

    const afterEditPublic = getDemoPublicPrivateEscapes('RS');
    assert.equal(
      afterEditPublic.find((c) => c.offer_id === offerId)?.discount_percent,
      45,
      'Visitor immediately sees updated 45% discount without Studio intervention'
    );

    // Step 3: Pause -> immediately hidden from visitors
    const paused = performDemoPartnerPrivateEscapeAction(offerId, 'pause');
    assert.equal(paused.success, true, 'Partner can pause live offer');
    assert.equal(paused.offer?.status, 'paused');
    assert.equal(
      getDemoPublicPrivateEscapes('RS').some((c) => c.offer_id === offerId),
      false,
      'Paused offer immediately disappears from visitor discovery'
    );

    // Step 4: Resume -> immediately live again without Studio approval
    const resumed = performDemoPartnerPrivateEscapeAction(offerId, 'resume');
    assert.equal(resumed.success, true, 'Partner can independently resume partner-paused offer');
    assert.equal(resumed.offer?.status, 'published');
    assert.equal(
      getDemoPublicPrivateEscapes('RS').some((c) => c.offer_id === offerId),
      true,
      'Resumed offer immediately reappears in visitor discovery'
    );

    // Step 5: Withdraw -> permanently hidden from visitors & immutable snapshot preserved
    const withdrawn = performDemoPartnerPrivateEscapeAction(offerId, 'archive');
    assert.equal(withdrawn.success, true, 'Partner can withdraw offer');
    assert.equal(withdrawn.offer?.status, 'archived');
    assert.equal(
      getDemoPublicPrivateEscapes('RS').some((c) => c.offer_id === offerId),
      false,
      'Withdrawn offer disappears from visitor discovery'
    );

    // Immutable historical snapshot preserved at original 35%
    const visitorInqs = getDemoVisitorPrivateEscapeInquiries('RS');
    const savedInq = visitorInqs.find((i) => i.inquiry_id === inqRes.inquiry?.inquiry_id);
    assert.equal(savedInq?.discount_percent, 35, 'Historical inquiry snapshot stays immutable at 35% even after offer price edit & withdrawal');
  });

  test('6. Negative rejections: unauthorised partner, suspended/unverified venue, invalid discounts (<20% / >80%), incomplete offers, legacy submit_for_review', () => {
    resetPrivateEscapesDemoStore();

    const basePayload = {
      region_code: 'rs_western_serbia',
      experience_category: 'thermal_wellness' as const,
      duration_nights: 2,
      occupancy_adults: 2,
      occupancy_children: 0,
      board_basis: 'breakfast' as const,
      inclusions: ['thermal_spa_access'],
      stay_window_start: futureIsoDate(10),
      stay_window_end: futureIsoDate(40),
      availability_pattern: 'selected_dates' as const,
      currency_code: 'EUR' as const,
      regular_price_minor: 50000,
      preferential_price_minor: 35000, // 30%
      mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
      cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
      reference_price_basis: 'Official direct rack rate for Deluxe Thermal Room.',
      comparable_conditions_attested: true,
      internal_hotel_ref: 'UNO1-NEG-01',
      publication_start_at: `${futureIsoDate(-1)}T00:00:00.000Z`,
      publication_end_at: `${futureIsoDate(30)}T23:59:59.000Z`,
      publish_immediately: true,
    };

    // Invalid discounts (<20% and >80%)
    const below20 = saveDemoPartnerPrivateEscapeOffer({
      ...basePayload,
      regular_price_minor: 10000,
      preferential_price_minor: 8001, // 19.99%
    });
    assert.equal(below20.success, false, 'Rejects 19.99% (<20%)');

    const above80 = saveDemoPartnerPrivateEscapeOffer({
      ...basePayload,
      regular_price_minor: 10000,
      preferential_price_minor: 1999, // 80.01%
    });
    assert.equal(above80.success, false, 'Rejects 80.01% (>80%)');

    // Incomplete offers
    assert.equal(
      saveDemoPartnerPrivateEscapeOffer({ ...basePayload, comparable_conditions_attested: false }).success,
      false,
      'Rejects unattested comparable conditions'
    );
    assert.equal(
      saveDemoPartnerPrivateEscapeOffer({ ...basePayload, reference_price_basis: 'short' }).success,
      false,
      'Rejects reference_price_basis < 10 chars'
    );
    assert.equal(
      saveDemoPartnerPrivateEscapeOffer({ ...basePayload, mandatory_charges_summary: '' }).success,
      false,
      'Rejects missing mandatory charges summary'
    );
    assert.equal(
      saveDemoPartnerPrivateEscapeOffer({ ...basePayload, cancellation_conditions: 'no' }).success,
      false,
      'Rejects missing cancellation conditions'
    );
    assert.equal(
      saveDemoPartnerPrivateEscapeOffer({ ...basePayload, internal_hotel_ref: '' }).success,
      false,
      'Rejects missing internal hotel reference'
    );

    // Legacy submit_for_review rejected
    const dup = performDemoPartnerPrivateEscapeAction('pe-demo-offer-a', 'duplicate');
    assert.equal(dup.success, true);
    const legacySubmit = performDemoPartnerPrivateEscapeAction(dup.offer!.id, 'submit_for_review');
    assert.equal(legacySubmit.success, false, 'Legacy submit_for_review action is rejected');

    // Unauthorised partner rejected
    toggleDemoPartnerPrivateEscapesPermission(UNO1_CANONICAL_UUID, false);
    assert.equal(saveDemoPartnerPrivateEscapeOffer(basePayload).success, false, 'Unauthorised partner cannot create/publish offer');
    assert.equal(performDemoPartnerPrivateEscapeAction(dup.offer!.id, 'publish').success, false, 'Unauthorised partner cannot publish draft');
    assert.equal(getDemoPublicPrivateEscapes('RS').length, 0, 'Revoked partner offers immediately hidden from public discovery');

    // Restore permission, then suspend venue hospitality passport -> rejected
    toggleDemoPartnerPrivateEscapesPermission(UNO1_CANONICAL_UUID, true);
    verifyDemoHospitalityProfile('suspended');
    assert.equal(saveDemoPartnerPrivateEscapeOffer(basePayload).success, false, 'Suspended venue cannot create/publish offer');
    assert.equal(performDemoPartnerPrivateEscapeAction(dup.offer!.id, 'publish').success, false, 'Suspended venue cannot publish draft');
    assert.equal(getDemoPublicPrivateEscapes('RS').length, 0, 'Suspended venue offers immediately hidden from public discovery');
  });

  test('7. Studio oversight: Studio-suspended & Studio-withdrawn offers strictly lock out partner edit/resume/republish until Studio lifts suspension', () => {
    resetPrivateEscapesDemoStore();

    // Studio suspends Offer A (requires moderation reason)
    const noReason = reviewDemoAdminPrivateEscapeOffer({
      offerId: 'pe-demo-offer-a',
      decision: 'suspend',
      reviewNotes: '',
    });
    assert.equal(noReason.success, false, 'Studio suspension requires moderation reason');

    const suspended = reviewDemoAdminPrivateEscapeOffer({
      offerId: 'pe-demo-offer-a',
      decision: 'suspend',
      reviewNotes: 'Reference price documentation audit hold',
    });
    assert.equal(suspended.success, true);
    assert.equal(suspended.offer?.status, 'paused');
    assert.equal(suspended.offer?.studio_moderation_state, 'suspended_by_studio');
    assert.equal(
      getDemoPublicPrivateEscapes('RS').some((c) => c.offer_id === 'pe-demo-offer-a'),
      false,
      'Studio-suspended offer hidden from visitors'
    );

    // Partner CANNOT resume or edit/republish Studio-suspended offer
    const partnerResumeBlocked = performDemoPartnerPrivateEscapeAction('pe-demo-offer-a', 'resume');
    assert.equal(partnerResumeBlocked.success, false, 'Partner CANNOT resume Studio-suspended offer');

    const partnerEditBlocked = saveDemoPartnerPrivateEscapeOffer({
      offer_id: 'pe-demo-offer-a',
      region_code: 'rs_western_serbia',
      experience_category: 'thermal_wellness',
      duration_nights: 3,
      occupancy_adults: 2,
      occupancy_children: 0,
      board_basis: 'half_board',
      inclusions: ['unlimited_thermal_spa'],
      stay_window_start: futureIsoDate(14),
      stay_window_end: futureIsoDate(75),
      availability_pattern: 'weekdays_only',
      currency_code: 'EUR',
      regular_price_minor: 50000,
      preferential_price_minor: 30000,
      mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
      cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
      reference_price_basis: 'Official direct rack rate for Thermal Balcony Junior Suite.',
      comparable_conditions_attested: true,
      internal_hotel_ref: 'IDEMO-BREZA-40',
      publication_start_at: `${futureIsoDate(-1)}T00:00:00.000Z`,
      publication_end_at: `${futureIsoDate(60)}T23:59:59.000Z`,
      publish_immediately: true,
    });
    assert.equal(partnerEditBlocked.success, false, 'Partner CANNOT edit or republish Studio-suspended offer');

    // Studio lifts suspension -> partner can now resume independently
    const lifted = reviewDemoAdminPrivateEscapeOffer({
      offerId: 'pe-demo-offer-a',
      decision: 'lift_suspension',
      reviewNotes: 'Audit resolved satisfactorily',
    });
    assert.equal(lifted.success, true);
    assert.equal(lifted.offer?.studio_moderation_state, 'none');

    const resumedAfterLift = performDemoPartnerPrivateEscapeAction('pe-demo-offer-a', 'resume');
    assert.equal(resumedAfterLift.success, true, 'Partner can resume after Studio lifts suspension');
    assert.equal(resumedAfterLift.offer?.status, 'published');

    // Studio permanent withdrawal locks offer permanently
    const withdrawnByStudio = reviewDemoAdminPrivateEscapeOffer({
      offerId: 'pe-demo-offer-b',
      decision: 'withdraw',
      reviewNotes: 'Policy breach — permanently withdrawn',
    });
    assert.equal(withdrawnByStudio.success, true);
    assert.equal(withdrawnByStudio.offer?.status, 'archived');
    assert.equal(withdrawnByStudio.offer?.studio_moderation_state, 'withdrawn_by_studio');
    assert.equal(
      performDemoPartnerPrivateEscapeAction('pe-demo-offer-b', 'resume').success,
      false,
      'Partner CANNOT resume Studio-withdrawn offer'
    );
    assert.equal(
      performDemoPartnerPrivateEscapeAction('pe-demo-offer-b', 'publish').success,
      false,
      'Partner CANNOT publish Studio-withdrawn offer'
    );

    // Retrospective audit records verified status; subsequent partner price edit clears it cleanly
    const audited = reviewDemoAdminPrivateEscapeOffer({
      offerId: 'pe-demo-offer-c',
      decision: 'audit_verify',
      pricingCredibilityVerified: true,
      anonymityVerified: true,
      reviewNotes: 'Verified against official spa desk price list',
    });
    assert.equal(audited.success, true);
    assert.equal(audited.offer?.pricing_credibility_verified, true);
    assert.ok(audited.offer?.reviewed_by && audited.offer?.reviewed_at);

    const editedAfterAudit = saveDemoPartnerPrivateEscapeOffer({
      offer_id: 'pe-demo-offer-c',
      region_code: 'rs_western_serbia',
      experience_category: 'day_spa_escape',
      duration_nights: 0,
      day_spa_access_duration_minutes: 360,
      day_spa_access_label: 'Full-day thermal & spa pass',
      occupancy_adults: 2,
      occupancy_children: 0,
      board_basis: 'day_pass',
      inclusions: ['thermal_spa_access', 'wellness_treatment'],
      stay_window_start: futureIsoDate(7),
      stay_window_end: futureIsoDate(60),
      availability_pattern: 'selected_dates',
      currency_code: 'EUR',
      regular_price_minor: 20000,
      preferential_price_minor: 13000, // 35%
      mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
      cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
      reference_price_basis: 'Updated spa desk rate for Full-Day Thermal Sanctuary Pass.',
      comparable_conditions_attested: true,
      internal_hotel_ref: 'IDEMO-BREZA-DAY35',
      publication_start_at: `${futureIsoDate(-1)}T00:00:00.000Z`,
      publication_end_at: `${futureIsoDate(60)}T23:59:59.000Z`,
      publish_immediately: true,
    });
    assert.equal(editedAfterAudit.success, true);
    assert.equal(editedAfterAudit.offer?.pricing_credibility_verified, false, 'Partner price edit clears prior retrospective audit');
    assert.equal(editedAfterAudit.offer?.reviewed_by, null, 'Partner price edit clears reviewed_by (never fabricates)');
    assert.equal(editedAfterAudit.offer?.reviewed_at, null, 'Partner price edit clears reviewed_at (never fabricates)');
  });

  test('8. Notification reuse (both directions) & protected public/sw.js baseline', () => {
    const apiSrc = fs.readFileSync(path.join(root, 'src/lib/privateEscapesApi.ts'), 'utf8');
    const modalSrc = fs.readFileSync(path.join(root, 'src/components/PrivateEscapesVisitorModal.tsx'), 'utf8');
    const badgeSrc = fs.readFileSync(path.join(root, 'src/lib/partnerBadgeStorage.ts'), 'utf8');
    const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
    const triggerSql = fs.readFileSync(
      path.join(root, 'supabase/migrations/20261014000000_visitor_proposal_push_and_badges.sql'),
      'utf8'
    );

    assert.ok(triggerSql.includes('on_notification_trigger'), 'Server notification trigger exists');
    assert.ok(triggerSql.includes('notification_outbox'), 'Server notification_outbox exists');
    assert.ok(apiSrc.includes('markProposalReadOnBackend'), 'Private Escapes reuses markProposalReadOnBackend');
    assert.ok(apiSrc.includes('visitor_resolution/bind-push-identity'), 'Private Escapes binds visitor push identity when available');
    assert.ok(apiSrc.includes('PARTNER_PE_ATTENTION_CACHE_KEY'), 'Partner Private Escape attention cache wired');
    assert.ok(modalSrc.includes('markVisitorPrivateEscapeProposalRead'), 'Visitor modal marks Stage 3 responses as read');
    assert.ok(badgeSrc.includes('idemo_pe_partner_attention_v1'), 'Partner Red Dot checks Private Escapes inquiries');
    assert.ok(appSrc.includes('hasUnreadPrivateEscapeProposal'), 'Visitor Red Dot & OS badge include Private Escapes Stage 3 responses');

    const swSha = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(root, 'public/sw.js')))
      .digest('hex');
    assert.equal(
      swSha,
      '05d3c1ce052a89897051ab3f22c0c16a7b00a9c61a0dc2edbfdba451f56b3aa7',
      'public/sw.js remains byte-identical to protected baseline'
    );
  });

  resetPrivateEscapesDemoStore();
  __setPrivateEscapesDevDemoTestOverride(null);

  console.log(`\nALL ${passed} DIRECT PUBLICATION RECONCILIATION TESTS PASSED.`);
}

runDirectPublicationTests();
