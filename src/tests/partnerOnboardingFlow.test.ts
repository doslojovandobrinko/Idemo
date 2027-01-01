/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Universal Partner Onboarding Correction — Stage P1 & Stage P1.1 Verification Suite
 *
 * HONEST VERIFICATION CLASSIFICATION:
 * - TIER 1 (Behavioral Unit Tests): Directly executes exported Stage P1 & Stage P1.1 pure modules
 *   (`partnerOnboardingState`, `partnerService` reconciliation/sanitization/PIN-change failure paths,
 *    `partnerPassportSummary`, `atelierCopy`, `PartnerOnboardingGuideModal` copy helpers, `canonicalLinks`).
 * - TIER 2 (Static Source-Contract Tests): Inspects Stage P1 & Stage P1.1 source modules to verify
 *   required invariants, security hygiene, RC-7/RC-8/RC-9 wiring, and UI contracts.
 * - TIER 3 (Real Browser / Mobile Rendering) & TIER 4 (Live Authenticated E2E):
 *   NOT executed in this standalone test file (explicitly reported as NOT RUN).
 *
 * ZERO SECRETS: Contains no invitation PINs, template PINs, hashes, or live credentials.
 * ZERO LIVE BACKEND CALLS: Performs no live Supabase, Edge Function, or external network calls.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  PARTNER_ONBOARDING_TEMPLATE_ID,
  PARTNER_ASSISTANCE_EMAIL,
  isOnboardingTemplatePartner,
  evaluateFirstTimeRegistrationGuard,
  deriveCountryOnboardingTemplateCode,
  normalizeActivationPinInput,
  evaluateOnboardingStep1Readiness,
  evaluateMustChangePinGuard,
  classifyAccountCreationOutcome,
  classifyDraftSaveOutcome,
  classifySubmissionOutcome,
  evaluatePassportReadiness,
  resolvePostLoginWorkspaceTab,
  shouldRestoreCommunityUnlockState,
} from '../lib/partnerOnboardingState';
import {
  buildPartnerPassportOverviewSummaries,
  buildBaseCoverageSummary,
  buildContactLicenceSummary,
} from '../lib/partnerPassportSummary';
import { getPartnerOnboardingCopy, type AtelierLangCode } from '../components/partnerAtelier/atelierCopy';
import {
  getPartnerOnboardingHelpCopy,
  type PartnerOnboardingHelpTopic,
} from '../components/partnerAtelier/PartnerOnboardingGuideModal';
import { buildCanonicalAppScreenPath } from '../lib/canonicalLinks';
import { getPartnerTaxSpec } from '../lib/partnerPassportConfig';
import {
  reconcilePassportSubmissionStatus,
  canSubmitPassportForReview,
  sanitizePortalPartnersList,
  sanitizeCachedPortalPartnersStorage,
  changePartnerPin,
  PORTAL_PARTNERS_STORAGE_KEY,
  type FetchProfileContentResult,
  type PartnerProfileContent,
  type StorageLike,
} from '../lib/partnerService';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

const ALL_LANGS: readonly AtelierLangCode[] = ['sr', 'en', 'hu', 'de', 'es', 'ru', 'zh'];
const ACTIVE_FRANCHISE_COUNTRIES = ['RS', 'ME', 'HR', 'HU', 'ES', 'IT', 'GR', 'TR'] as const;
const NON_RS_COUNTRIES = ['ME', 'HR', 'HU', 'ES', 'IT', 'GR', 'TR'] as const;
const HELP_TOPICS: readonly PartnerOnboardingHelpTopic[] = [
  'community_pin',
  'first_time_activation',
  'returning_login',
  'passport_steps',
];

let tier1Count = 0;
let tier2Count = 0;

async function runTier1(name: string, fn: () => void | Promise<void>) {
  await fn();
  tier1Count += 1;
  console.log(`  [TIER 1 PASS] ${name}`);
}

function runTier2(name: string, fn: () => void) {
  fn();
  tier2Count += 1;
  console.log(`  [TIER 2 PASS] ${name}`);
}

console.log('=== IDEMO Stage P1 + Stage P1.1 Universal Partner Onboarding Test Suite ===');

async function main() {

// ============================================================================
// TIER 1: BEHAVIORAL UNIT TESTS
// ============================================================================

await runTier1('T1-01 Stage P2.3 first-time registration guard requires authoritative server availability across all 8+ countries and blocks ZZ/unknown', () => {
  // Without authoritative server availability, ALL countries (including RS) fail closed
  for (const code of ACTIVE_FRANCHISE_COUNTRIES) {
    const missingAvail = evaluateFirstTimeRegistrationGuard(code);
    assert.equal(missingAvail.allowed, false, `${code} must fail closed when server availability is absent`);
    assert.equal(missingAvail.countryCode, code);
    assert.equal(missingAvail.reason, 'AUTHORITATIVE_AVAILABILITY_REQUIRED');

    const disabledAvail = evaluateFirstTimeRegistrationGuard(code, { available: false, country_code: code });
    assert.equal(disabledAvail.allowed, false, `${code} must be blocked when server reports available=false`);
    assert.equal(disabledAvail.reason, 'COUNTRY_ONBOARDING_UNAVAILABLE');

    const mismatchedAvail = evaluateFirstTimeRegistrationGuard(code, {
      available: true,
      country_code: code === 'RS' ? 'ME' : 'RS',
    });
    assert.equal(mismatchedAvail.allowed, false, `${code} must fail closed on country_code mismatch`);
    assert.equal(mismatchedAvail.reason, 'COUNTRY_ONBOARDING_UNAVAILABLE');

    const enabledAvail = evaluateFirstTimeRegistrationGuard(code, { available: true, country_code: code });
    assert.equal(enabledAvail.allowed, true, `${code} must be allowed when server confirms available=true`);
    assert.equal(enabledAvail.countryCode, code);
    assert.equal(enabledAvail.reason, undefined);
  }

  // Case normalization works for future ISO-2 codes too (e.g. PT)
  const ptEnabled = evaluateFirstTimeRegistrationGuard(' pt ', { available: true, country_code: 'PT' });
  assert.equal(ptEnabled.allowed, true);
  assert.equal(ptEnabled.countryCode, 'PT');

  // ZZ and invalid codes are permanently blocked even if availability claims available=true
  for (const invalid of ['ZZ', 'zz', '', null, undefined]) {
    const res = evaluateFirstTimeRegistrationGuard(invalid as string | null | undefined, {
      available: true,
      country_code: 'ZZ',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reason, 'TEST_COUNTRY_BLOCKED');
  }
});

await runTier1('T1-02 Stage P2.3 mustChangePin guard separates template accounts to dedicated onboarding while permitting individual admin PIN reset across all non-ZZ countries', () => {
  assert.equal(isOnboardingTemplatePartner(PARTNER_ONBOARDING_TEMPLATE_ID, 'ANY'), true);
  assert.equal(isOnboardingTemplatePartner('b1111111-1111-1111-1111-111111111111', 'IDEMO'), true);
  assert.equal(isOnboardingTemplatePartner('b1111111-1111-1111-1111-111111111111', 'IDEMO-RS'), true);
  assert.equal(isOnboardingTemplatePartner('b1111111-1111-1111-1111-111111111111', 'IDEMO-ES'), true);
  assert.equal(isOnboardingTemplatePartner('b1111111-1111-1111-1111-111111111111', 'ME-GUIDE-01'), false);

  // Template accounts NEVER use /change-pin (they must use dedicated POST /onboarding/complete)
  for (const code of ACTIVE_FRANCHISE_COUNTRIES) {
    const blockedById = evaluateMustChangePinGuard({
      activeCountryIsoCode: code,
      partnerId: PARTNER_ONBOARDING_TEMPLATE_ID,
      partnerPublicCode: 'SOMECODE',
    });
    assert.equal(blockedById.allowed, false, `Template ID must require dedicated onboarding on ${code}`);
    assert.equal(blockedById.isTemplate, true);
    assert.equal(blockedById.reason, 'TEMPLATE_REQUIRES_DEDICATED_ONBOARDING');

    const blockedByCode = evaluateMustChangePinGuard({
      activeCountryIsoCode: code,
      partnerId: 'c2222222-2222-2222-2222-222222222222',
      partnerPublicCode: `IDEMO-${code}`,
    });
    assert.equal(blockedByCode.allowed, false, `Template code IDEMO-${code} must require dedicated onboarding`);
    assert.equal(blockedByCode.isTemplate, true);
    assert.equal(blockedByCode.reason, 'TEMPLATE_REQUIRES_DEDICATED_ONBOARDING');

    // Existing properly assigned individual partner with admin temp PIN reset: allowed
    const existingIndividual = evaluateMustChangePinGuard({
      activeCountryIsoCode: code,
      partnerId: 'c3333333-3333-3333-3333-333333333333',
      partnerPublicCode: `${code}-PARTNER-01`,
      partnerServerCountryCode: code,
    });
    assert.equal(existingIndividual.allowed, true, `Existing assigned ${code} partner PIN reset must remain allowed`);
    assert.equal(existingIndividual.isTemplate, false);
  }

  // Cross-country mismatch on individual partner is blocked
  const mismatch = evaluateMustChangePinGuard({
    activeCountryIsoCode: 'ES',
    partnerId: 'c3333333-3333-3333-3333-333333333333',
    partnerPublicCode: 'ME-PARTNER-01',
    partnerServerCountryCode: 'ME',
  });
  assert.equal(mismatch.allowed, false);
  assert.equal(mismatch.reason, 'COUNTRY_MISMATCH');

  // ZZ always blocked for both template and non-template
  const zzExisting = evaluateMustChangePinGuard({
    activeCountryIsoCode: 'ZZ',
    partnerId: 'c3333333-3333-3333-3333-333333333333',
    partnerPublicCode: 'ZZ-TEST-01',
  });
  assert.equal(zzExisting.allowed, false);
  assert.equal(zzExisting.reason, 'TEST_COUNTRY_BLOCKED');
});

await runTier1('T1-03 Account creation outcome classifier distinguishes created, duplicate, unknown, rejected', () => {
  assert.equal(classifyAccountCreationOutcome({ success: true }).kind, 'created');
  assert.equal(
    classifyAccountCreationOutcome({ success: false, error: 'Partner code already exists' }).kind,
    'duplicate_code'
  );
  assert.equal(
    classifyAccountCreationOutcome({ success: false, error: 'Šifra već postoji' }).kind,
    'duplicate_code'
  );
  assert.equal(
    classifyAccountCreationOutcome({ success: false, error: 'NETWORK_FAILURE' }).kind,
    'outcome_unknown'
  );
  assert.equal(
    classifyAccountCreationOutcome({ success: false, error: 'Request timeout aborted' }).kind,
    'outcome_unknown'
  );
  assert.equal(
    classifyAccountCreationOutcome({ success: false, error: 'Invalid 4-digit PIN format' }).kind,
    'rejected'
  );
});

await runTier1('T1-04 RC-8 authoritative save and 6-state submission classification (A–F)', () => {
  // Draft outcomes
  assert.equal(classifyDraftSaveOutcome({ success: true }), 'draft_saved_remote');
  assert.equal(
    classifyDraftSaveOutcome({ success: false, status: 'local_only', error: 'BACKEND_UNAVAILABLE' }),
    'draft_saved_local_only'
  );
  assert.equal(
    classifyDraftSaveOutcome({ success: false, status: 'local_only', error: 'NETWORK_FAILURE' }),
    'draft_saved_local_only'
  );
  assert.equal(
    classifyDraftSaveOutcome({ success: false, error: 'Permission denied' }),
    'draft_rejected'
  );

  // Submission outcomes (NEVER confirm when backend unavailable or network failed)
  assert.equal(
    classifySubmissionOutcome({ success: true }, { success: true }),
    'submission_confirmed'
  );
  assert.equal(
    classifySubmissionOutcome({ success: false, status: 'local_only', error: 'BACKEND_UNAVAILABLE' }, null),
    'backend_unavailable'
  );
  assert.equal(
    classifySubmissionOutcome({ success: true }, { success: false, error: 'BACKEND_UNAVAILABLE' }),
    'backend_unavailable'
  );
  assert.equal(
    classifySubmissionOutcome({ success: true }, { success: false, error: 'NETWORK_FAILURE' }),
    'submission_outcome_unknown'
  );
  assert.equal(
    classifySubmissionOutcome({ success: true }, { success: false, error: 'Failed to fetch (timeout)' }),
    'submission_outcome_unknown'
  );
  assert.equal(
    classifySubmissionOutcome({ success: false, status: 'local_only', error: 'NETWORK_FAILURE' }, null),
    'submission_outcome_unknown'
  );
  assert.equal(
    classifySubmissionOutcome({ success: true }, { success: false, error: 'Validation failed: intro required' }),
    'submission_rejected'
  );
});

await runTier1('T1-05 Guided 4-step Partner Passport readiness preserves existing rules with zero new mandatory fields', () => {
  // Minimal empty draft -> blocked only by existing intro_or_photo rule
  const empty = evaluatePassportReadiness({
    selectedCountryId: 'serbia',
    partnerType: 'Individual',
    phone: '',
    email: '',
    guideLicence: '',
    pib: '',
    languages: [],
    canonicalRegion: '',
    transportArrangement: 'none',
    transportCapacities: [],
    legacyTransportCapacity: '',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: [],
    introText: '',
    hasPhoto: false,
    reviewStatus: 'draft',
  });
  assert.equal(empty.totalSteps, 4);
  assert.equal(empty.completedCoreSteps, 0);
  assert.equal(empty.canSubmit, false);
  assert.deepEqual(empty.blockingSubmissionKeys, ['intro_or_photo']);
  assert.equal(empty.firstIncompleteTargetSection, 'contact_licence');

  // Existing server contract allows submit with intro OR photo even if phone/email/languages empty
  // (guided checklist highlights missing helpful items, but NEVER adds new mandatory submission blockers!)
  const introOnly = evaluatePassportReadiness({
    selectedCountryId: 'serbia',
    partnerType: 'Individual',
    phone: '',
    email: '',
    guideLicence: '',
    pib: '',
    languages: [],
    canonicalRegion: '',
    transportArrangement: 'none',
    transportCapacities: [],
    legacyTransportCapacity: '',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: [],
    introText: 'Experienced local guide.',
    hasPhoto: false,
    reviewStatus: 'draft',
  });
  assert.equal(introOnly.canSubmit, true, 'Must not introduce new mandatory submit blockers beyond existing contract');
  assert.equal(introOnly.blockingSubmissionKeys.length, 0);
  assert.equal(introOnly.missingKeys.includes('contact_phone_or_email'), true);

  // Over 200 words blocks submit (existing rule)
  const longIntro = Array.from({ length: 205 }, (_, i) => `word${i}`).join(' ');
  const tooLong = evaluatePassportReadiness({
    selectedCountryId: 'serbia',
    partnerType: 'Individual',
    phone: '+381 60 111 2222',
    email: 'a@b.rs',
    guideLicence: '',
    pib: '',
    languages: ['Serbian'],
    canonicalRegion: 'sa-belgrade-001',
    transportArrangement: 'none',
    transportCapacities: [],
    legacyTransportCapacity: '',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: [],
    introText: longIntro,
    hasPhoto: true,
    reviewStatus: 'draft',
  });
  assert.equal(tooLong.canSubmit, false);
  assert.equal(tooLong.blockingSubmissionKeys.includes('intro_word_limit'), true);

  // Complete & pending_review -> 4/4 steps complete
  const submitted = evaluatePassportReadiness({
    selectedCountryId: 'montenegro',
    partnerType: 'Organisation',
    phone: '+382 67 111 222',
    email: 'partner@me.example',
    guideLicence: '',
    pib: '12345678',
    languages: ['English'],
    canonicalRegion: 'me-kotor',
    transportArrangement: 'none',
    transportCapacities: [],
    legacyTransportCapacity: '',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: [],
    introText: 'Boutique coastal tours across Montenegro.',
    hasPhoto: true,
    reviewStatus: 'pending_review',
  });
  assert.equal(submitted.completedCoreSteps, 4);
  assert.equal(submitted.isSubmittedOrApproved, true);
  assert.equal(submitted.canSubmit, true);
});

await runTier1('T1-06 Post-login workspace landing & RC-7 community unlock restoration', () => {
  assert.equal(resolvePostLoginWorkspaceTab({ isNewlyCreatedAccount: true, reviewStatus: 'draft' }), 'profile');
  assert.equal(resolvePostLoginWorkspaceTab({ isNewlyCreatedAccount: false, reviewStatus: 'draft' }), 'opportunities');
  assert.equal(resolvePostLoginWorkspaceTab({ isNewlyCreatedAccount: false, reviewStatus: 'approved' }), 'opportunities');

  // RC-7: Stored community unlock flag persists across remounts without granting partner authority
  assert.equal(shouldRestoreCommunityUnlockState({ storedFlag: 'true', hasActiveSession: false }), true);
  assert.equal(shouldRestoreCommunityUnlockState({ storedFlag: 'false', hasActiveSession: false }), false);
  assert.equal(shouldRestoreCommunityUnlockState({ storedFlag: null, hasActiveSession: false }), false);
  assert.equal(shouldRestoreCommunityUnlockState({ storedFlag: null, hasActiveSession: true }), true);
});

await runTier1('T1-07 Multi-country & 7-language Partner Passport summaries (RS, ME, HR, HU, ES, IT, GR, TR, ZZ/future)', () => {
  // Country-specific nationwide labels across all 8 countries & no Serbian fallback in foreign/ZZ countries
  const countryCases: Array<{ countryId: string; region: string; expectedSubstring: string }> = [
    { countryId: 'serbia', region: 'sa-belgrade-001', expectedSubstring: 'Serbia' },
    { countryId: 'montenegro', region: 'me-kotor', expectedSubstring: 'Montenegro' },
    { countryId: 'croatia', region: 'hr-dubrovnik', expectedSubstring: 'Croatia' },
    { countryId: 'hungary', region: 'hu-budapest', expectedSubstring: 'Hungary' },
    { countryId: 'spain', region: 'es-madrid', expectedSubstring: 'Spain' },
    { countryId: 'italy', region: 'it-rome', expectedSubstring: 'Italy' },
    { countryId: 'greece', region: 'gr-athens', expectedSubstring: 'Greece' },
    { countryId: 'turkey', region: 'tr-istanbul', expectedSubstring: 'Turkey' },
  ];

  for (const c of countryCases) {
    const cov = buildBaseCoverageSummary({
      lang: 'en',
      countryId: c.countryId,
      canonicalRegion: c.region,
      serviceCoverageScope: 'nationwide',
      serviceCoverageRegions: [],
    });
    assert.ok(
      cov.includes(c.expectedSubstring),
      `Expected nationwide coverage for ${c.countryId} to include "${c.expectedSubstring}", got "${cov}"`
    );
    if (c.countryId !== 'serbia') {
      assert.equal(cov.includes('Serbia'), false, `Foreign country ${c.countryId} must never fall back to Serbia`);
    }
  }

  // Unknown / future / ZZ country must use neutral nationwide wording, NEVER Serbia
  for (const lang of ALL_LANGS) {
    const unknownCov = buildBaseCoverageSummary({
      lang,
      countryId: 'zz',
      canonicalRegion: 'zz-region-01',
      serviceCoverageScope: 'nationwide',
      serviceCoverageRegions: [],
    });
    assert.equal(/serbia|srbija|szerbia|serbien|serbie|сербия|塞尔维亚/i.test(unknownCov), false, `ZZ/${lang} leaked Serbia: ${unknownCov}`);
  }

  // Country-specific tax code labels for Organisation partners (against SSOT)
  const taxCountries = ['serbia', 'montenegro', 'croatia', 'hungary', 'spain', 'italy', 'greece', 'turkey'] as const;
  for (const countryId of taxCountries) {
    const spec = getPartnerTaxSpec(countryId);
    const line = buildContactLicenceSummary({
      lang: 'en',
      countryId,
      partnerType: 'Organisation',
      phone: '+36 30 111 2222',
      email: '',
      guideLicence: '',
      website: '',
      pib: '99887766',
    });
    assert.ok(line.includes(spec.taxCode), `Expected ${countryId} tax label ${spec.taxCode}, got "${line}"`);
    if (countryId !== 'serbia' && countryId !== 'montenegro') {
      assert.equal(line.includes('PIB'), false, `Foreign country ${countryId} must not leak Serbian PIB label: "${line}"`);
    }
  }

  // Hungarian ('hu') end-to-end summary works cleanly
  const huSummary = buildPartnerPassportOverviewSummaries({
    lang: 'hu',
    countryId: 'hungary',
    partnerType: 'Organisation',
    introText: 'Budapesti kulturális partner.',
    hasPhoto: true,
    photoConsent: true,
    reviewStatus: 'pending_review',
    phone: '+36 30 555 1234',
    email: 'info@hu.example',
    guideLicence: '',
    website: 'https://hu.example',
    pib: '12345678-2-41',
    noticeWindow: '24h',
    languages: ['Hungarian', 'English'],
    transportArrangement: 'none',
    transportCapacities: [],
    canonicalRegion: 'sa-hu-budapest-danube',
    serviceCoverageScope: 'nationwide',
    serviceCoverageRegions: [],
  });
  assert.ok(huSummary.baseCoverage.includes('Budapest'));
  assert.ok(huSummary.baseCoverage.includes('Magyarország'));
  assert.ok(huSummary.contactLicence.includes('Adószám'));
});

await runTier1('T1-08 7-language onboarding & help copy preserves exact Serbian confirmation, neutral support, and zero secrets', () => {
  const sr = getPartnerOnboardingCopy('sr');
  assert.equal(sr.stateSubmissionConfirmedLine1, 'Hvala vam.');
  assert.equal(sr.stateSubmissionConfirmedLine2, 'Vaš partnerski pasoš je uspešno poslat na pregled.');
  assert.equal(sr.stateSubmissionConfirmedLine3, 'Status možete proveriti u Mojoj radionici.');

  for (const lang of ALL_LANGS) {
    const c = getPartnerOnboardingCopy(lang);
    assert.ok(c.firstTimeCta.trim().length > 0, `Missing firstTimeCta in ${lang}`);
    assert.ok(c.returningCta.trim().length > 0, `Missing returningCta in ${lang}`);
    assert.ok(c.nonRsContainmentBody.includes(PARTNER_ASSISTANCE_EMAIL), `Missing assistance email in nonRsContainmentBody (${lang})`);
    assert.ok(c.returningHelpBody.includes(PARTNER_ASSISTANCE_EMAIL), `Missing assistance email in returningHelpBody (${lang})`);
    assert.equal(c.step4Title.trim().length > 0, true);
    assert.equal(c.navBackToVisitorLabel.trim().length > 0, true);

    // Must never promise automated email PIN reset
    assert.equal(/reset link|email reset|automatsk.*reset/i.test(c.returningHelpBody), false);

    // Every help topic must exist in all 7 languages and include neutral assistance email
    for (const topic of HELP_TOPICS) {
      const help = getPartnerOnboardingHelpCopy(lang, topic);
      assert.ok(help.title.trim().length > 0);
      assert.ok(help.bullets.length >= 3);
      assert.ok(help.footerNote.includes(PARTNER_ASSISTANCE_EMAIL));
    }
  }
});

await runTier1('T1-09 Canonical app screen links preserve screen=partners across all countries and languages', () => {
  const rsSr = buildCanonicalAppScreenPath({ screen: 'partners', countryId: 'serbia', lang: 'sr' });
  assert.ok(rsSr.includes('country=rs'), `Expected country=rs in ${rsSr}`);
  assert.ok(rsSr.includes('lang=sr'), `Expected lang=sr in ${rsSr}`);
  assert.ok(rsSr.includes('screen=partners'), `Expected screen=partners in ${rsSr}`);

  const huPath = buildCanonicalAppScreenPath({ screen: 'partners', countryId: 'hungary', lang: 'hu' });
  assert.ok(huPath.includes('country=hu'), `Expected country=hu in ${huPath}`);
  assert.ok(huPath.includes('lang=hu'), `Expected lang=hu in ${huPath}`);
  assert.ok(huPath.includes('screen=partners'), `Expected screen=partners in ${huPath}`);

  const homePath = buildCanonicalAppScreenPath({ screen: 'home', countryId: 'montenegro', lang: 'en' });
  assert.ok(homePath.includes('screen=home'));
});

await runTier1('T1-10 Stage P1.1 Passport reconciliation: confirmed pending_review, approved, changes_requested, and draft', () => {
  const makeContent = (
    reviewStatus: PartnerProfileContent['review_status'],
    partnerId = 'partner-uuid-rs-01'
  ): PartnerProfileContent => ({
    partner_id: partnerId,
    intro_draft: 'Licensed heritage guide.',
    intro_published: null,
    draft_photo_path: null,
    draft_photo_mime: null,
    draft_photo_signed_url: null,
    published_photo_path: null,
    published_photo_mime: null,
    published_photo_signed_url: null,
    review_status: reviewStatus,
    photo_consent_given: false,
    photo_consent_at: null,
    photo_consent_withdrawn_at: null,
    submitted_at: null,
    reviewed_at: null,
    reviewed_by: null,
    review_note: null,
    content_version: 1,
  });

  // 1. Confirmed pending_review
  const pending = reconcilePassportSubmissionStatus(
    { success: true, partner_id: 'partner-uuid-rs-01', content: makeContent('pending_review') },
    'partner-uuid-rs-01'
  );
  assert.equal(pending.resolved, true);
  assert.equal(pending.authoritativeReviewStatus, 'pending_review');
  assert.equal(pending.nextSubmissionOutcomeState, 'submission_confirmed');
  assert.equal(pending.allowResubmit, false);
  assert.equal(pending.clearModifiedFlag, true);

  // 2. Confirmed approved
  const approved = reconcilePassportSubmissionStatus(
    { success: true, partner_id: 'PARTNER-UUID-RS-01', content: makeContent('approved') },
    'partner-uuid-rs-01'
  );
  assert.equal(approved.resolved, true);
  assert.equal(approved.authoritativeReviewStatus, 'approved');
  assert.equal(approved.nextSubmissionOutcomeState, 'submission_confirmed');
  assert.equal(approved.allowResubmit, false);
  assert.equal(approved.clearModifiedFlag, true);

  // 3. Confirmed changes_requested (preserved accurately, not coerced to draft)
  const changesReq = reconcilePassportSubmissionStatus(
    { success: true, partner_id: 'partner-uuid-rs-01', content: makeContent('changes_requested') },
    'partner-uuid-rs-01'
  );
  assert.equal(changesReq.resolved, true);
  assert.equal(changesReq.authoritativeReviewStatus, 'changes_requested');
  assert.equal(changesReq.nextSubmissionOutcomeState, null);
  assert.equal(changesReq.allowResubmit, true);
  assert.equal(changesReq.clearModifiedFlag, false);

  // 4. Confirmed draft
  const draft = reconcilePassportSubmissionStatus(
    { success: true, partner_id: 'partner-uuid-rs-01', content: makeContent('draft') },
    'partner-uuid-rs-01'
  );
  assert.equal(draft.resolved, true);
  assert.equal(draft.authoritativeReviewStatus, 'draft');
  assert.equal(draft.nextSubmissionOutcomeState, null);
  assert.equal(draft.allowResubmit, true);
  assert.equal(draft.clearModifiedFlag, false);
});

await runTier1('T1-11 Stage P1.1 Passport reconciliation fails closed on missing content, missing/invalid review_status, failed response, or mismatched partner identity', () => {
  const baseContent = {
    partner_id: 'partner-uuid-rs-01',
    intro_draft: 'Draft text',
    intro_published: null,
    draft_photo_path: null,
    draft_photo_mime: null,
    draft_photo_signed_url: null,
    published_photo_path: null,
    published_photo_mime: null,
    published_photo_signed_url: null,
    photo_consent_given: false,
    photo_consent_at: null,
    photo_consent_withdrawn_at: null,
    submitted_at: null,
    reviewed_at: null,
    reviewed_by: null,
    review_note: null,
    content_version: 1,
  };

  // Missing review_status must NEVER fall back to 'draft'
  const missingStatus = reconcilePassportSubmissionStatus(
    { success: true, partner_id: 'partner-uuid-rs-01', content: { ...baseContent } as unknown as PartnerProfileContent },
    'partner-uuid-rs-01'
  );
  assert.equal(missingStatus.resolved, false);
  assert.equal(missingStatus.reason, 'missing_review_status');
  assert.equal(missingStatus.authoritativeReviewStatus, null);
  assert.equal(missingStatus.nextSubmissionOutcomeState, 'submission_outcome_unknown');
  assert.equal(missingStatus.allowResubmit, false);

  // Malformed / unknown review_status must NEVER fall back to 'draft'
  const malformedStatus = reconcilePassportSubmissionStatus(
    {
      success: true,
      partner_id: 'partner-uuid-rs-01',
      content: { ...baseContent, review_status: 'unexpected_garbage_state' } as unknown as PartnerProfileContent,
    },
    'partner-uuid-rs-01'
  );
  assert.equal(malformedStatus.resolved, false);
  assert.equal(malformedStatus.reason, 'invalid_review_status');
  assert.equal(malformedStatus.nextSubmissionOutcomeState, 'submission_outcome_unknown');
  assert.equal(malformedStatus.allowResubmit, false);

  // Missing content
  const missingContent = reconcilePassportSubmissionStatus(
    { success: true, partner_id: 'partner-uuid-rs-01' },
    'partner-uuid-rs-01'
  );
  assert.equal(missingContent.resolved, false);
  assert.equal(missingContent.reason, 'missing_content');
  assert.equal(missingContent.nextSubmissionOutcomeState, 'submission_outcome_unknown');

  // Failed server response
  const failedResponse = reconcilePassportSubmissionStatus(
    { success: false, error: 'NETWORK_FAILURE' },
    'partner-uuid-rs-01'
  );
  assert.equal(failedResponse.resolved, false);
  assert.equal(failedResponse.reason, 'request_failed');
  assert.equal(failedResponse.nextSubmissionOutcomeState, 'submission_outcome_unknown');

  // Null / undefined server response
  const nullResponse = reconcilePassportSubmissionStatus(null, 'partner-uuid-rs-01');
  assert.equal(nullResponse.resolved, false);
  assert.equal(nullResponse.nextSubmissionOutcomeState, 'submission_outcome_unknown');

  // Mismatched top-level partner_id
  const mismatchedTop = reconcilePassportSubmissionStatus(
    {
      success: true,
      partner_id: 'partner-uuid-other',
      content: { ...baseContent, partner_id: 'partner-uuid-rs-01', review_status: 'draft' } as PartnerProfileContent,
    },
    'partner-uuid-rs-01'
  );
  assert.equal(mismatchedTop.resolved, false);
  assert.equal(mismatchedTop.reason, 'partner_identity_mismatch');
  assert.equal(mismatchedTop.nextSubmissionOutcomeState, 'submission_outcome_unknown');

  // Mismatched content.partner_id
  const mismatchedContent = reconcilePassportSubmissionStatus(
    {
      success: true,
      partner_id: 'partner-uuid-rs-01',
      content: { ...baseContent, partner_id: 'partner-uuid-other', review_status: 'draft' } as PartnerProfileContent,
    },
    'partner-uuid-rs-01'
  );
  assert.equal(mismatchedContent.resolved, false);
  assert.equal(mismatchedContent.reason, 'partner_identity_mismatch');
  assert.equal(mismatchedContent.nextSubmissionOutcomeState, 'submission_outcome_unknown');

  // Missing partner identity in response
  const missingIdentity = reconcilePassportSubmissionStatus(
    {
      success: true,
      content: { ...baseContent, partner_id: '', review_status: 'draft' } as PartnerProfileContent,
    } as FetchProfileContentResult,
    'partner-uuid-rs-01'
  );
  assert.equal(missingIdentity.resolved, false);
  assert.equal(missingIdentity.reason, 'missing_partner_identity');
  assert.equal(missingIdentity.nextSubmissionOutcomeState, 'submission_outcome_unknown');
});

await runTier1('T1-12 Stage P1.1 duplicate submission prevention blocks submits while reconciliation is unresolved or in flight', () => {
  // Blocked when previous outcome is still unknown
  const blockedUnknown = canSubmitPassportForReview({
    passportSaving: false,
    submitInFlight: false,
    submissionOutcomeState: 'submission_outcome_unknown',
    reconcilingSubmitStatus: false,
  });
  assert.equal(blockedUnknown.allowed, false);
  assert.equal(blockedUnknown.reason, 'reconciliation_unresolved');

  // Blocked while server reconciliation request is in progress
  const blockedReconciling = canSubmitPassportForReview({
    passportSaving: false,
    submitInFlight: false,
    submissionOutcomeState: null,
    reconcilingSubmitStatus: true,
  });
  assert.equal(blockedReconciling.allowed, false);
  assert.equal(blockedReconciling.reason, 'reconciliation_unresolved');

  // Blocked while saving or submit already in flight
  const blockedInFlight = canSubmitPassportForReview({
    passportSaving: false,
    submitInFlight: true,
    submissionOutcomeState: null,
    reconcilingSubmitStatus: false,
  });
  assert.equal(blockedInFlight.allowed, false);
  assert.equal(blockedInFlight.reason, 'in_flight');

  const blockedSaving = canSubmitPassportForReview({
    passportSaving: true,
    submitInFlight: false,
    submissionOutcomeState: null,
    reconcilingSubmitStatus: false,
  });
  assert.equal(blockedSaving.allowed, false);
  assert.equal(blockedSaving.reason, 'in_flight');

  // Allowed once reconciliation clears submissionOutcomeState to null (e.g. authoritative draft / changes_requested)
  const allowedAfterResolve = canSubmitPassportForReview({
    passportSaving: false,
    submitInFlight: false,
    submissionOutcomeState: null,
    reconcilingSubmitStatus: false,
  });
  assert.equal(allowedAfterResolve.allowed, true);
  assert.equal(allowedAfterResolve.reason, undefined);
});

await runTier1('T1-13 Stage P1.1 non-destructive legacy plaintext PIN sanitization (idempotent, preserves unrelated data, safe on malformed/unavailable storage)', () => {
  const backingMap = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => (backingMap.has(k) ? backingMap.get(k)! : null),
    setItem: (k, v) => {
      backingMap.set(k, v);
    },
  };

  // Seed unrelated localStorage data + legacy portal partners with legacy plaintext pin fields
  backingMap.set('idemo_unrelated_visitor_prefs', JSON.stringify({ lang: 'sr', theme: 'ivory' }));
  backingMap.set(
    PORTAL_PARTNERS_STORAGE_KEY,
    JSON.stringify([
      {
        id: 'p-legacy-1',
        publicCode: 'LEGACY01',
        name: 'Legacy Heritage Guide',
        pin: '9081',
        category: 'Tourist Guide',
        capabilities: ['Historical Walk'],
        languages: ['Serbian', 'English'],
        assignedRecs: ['1', '2'],
        reliability: 99,
      },
      {
        id: 'p-clean-2',
        publicCode: 'CLEAN02',
        name: 'Already Clean Guide',
        pin: '',
        category: 'Tourist Guide',
        capabilities: ['Culinary Tours'],
      },
    ])
  );

  // 1. First pass strips legacy plaintext PIN while preserving all unrelated partner fields & storage keys
  const firstRun = sanitizeCachedPortalPartnersStorage(mockStorage);
  assert.equal(firstRun.status, 'sanitized');
  assert.equal(firstRun.scrubbedCount, 1);
  assert.ok(firstRun.parsedPartners && firstRun.parsedPartners.length === 2);
  assert.equal(firstRun.parsedPartners[0].pin, '');
  assert.equal(firstRun.parsedPartners[0].name, 'Legacy Heritage Guide');
  assert.equal(firstRun.parsedPartners[0].publicCode, 'LEGACY01');
  assert.deepEqual(firstRun.parsedPartners[0].capabilities, ['Historical Walk']);
  assert.deepEqual(firstRun.parsedPartners[0].assignedRecs, ['1', '2']);
  assert.equal(firstRun.parsedPartners[0].reliability, 99);
  assert.equal(firstRun.parsedPartners[1].pin, '');

  // Verify persisted storage has zero plaintext PINs and unrelated key is untouched
  const persisted = JSON.parse(backingMap.get(PORTAL_PARTNERS_STORAGE_KEY)!);
  assert.equal(persisted[0].pin, '');
  assert.equal(persisted[1].pin, '');
  assert.equal(
    backingMap.get('idemo_unrelated_visitor_prefs'),
    JSON.stringify({ lang: 'sr', theme: 'ivory' })
  );

  // 2. Repeated sanitization is strictly idempotent
  const secondRun = sanitizeCachedPortalPartnersStorage(mockStorage);
  assert.equal(secondRun.status, 'clean');
  assert.equal(secondRun.scrubbedCount, 0);
  assert.deepEqual(secondRun.parsedPartners, persisted);

  // 3. Missing key returns 'missing' without mutating storage
  backingMap.delete(PORTAL_PARTNERS_STORAGE_KEY);
  const missingRun = sanitizeCachedPortalPartnersStorage(mockStorage);
  assert.equal(missingRun.status, 'missing');
  assert.equal(missingRun.scrubbedCount, 0);
  assert.equal(missingRun.parsedPartners, null);
  assert.equal(backingMap.has(PORTAL_PARTNERS_STORAGE_KEY), false);

  // 4. Malformed JSON handled safely without destructive clear or touching unrelated keys
  backingMap.set(PORTAL_PARTNERS_STORAGE_KEY, '{broken_json:::');
  const malformedJsonRun = sanitizeCachedPortalPartnersStorage(mockStorage);
  assert.equal(malformedJsonRun.status, 'malformed');
  assert.equal(malformedJsonRun.scrubbedCount, 0);
  assert.equal(malformedJsonRun.parsedPartners, null);
  assert.equal(
    backingMap.get('idemo_unrelated_visitor_prefs'),
    JSON.stringify({ lang: 'sr', theme: 'ivory' })
  );

  // 5. Non-array JSON handled safely without destructive reset
  backingMap.set(PORTAL_PARTNERS_STORAGE_KEY, JSON.stringify({ not: 'an-array' }));
  const nonArrayRun = sanitizeCachedPortalPartnersStorage(mockStorage);
  assert.equal(nonArrayRun.status, 'malformed');
  assert.equal(nonArrayRun.parsedPartners, null);

  // 6. Unavailable storage (throwing getItem / setItem) handled safely without throwing
  const throwingReadStorage: StorageLike = {
    getItem: () => {
      throw new Error('SecurityError: storage disabled');
    },
    setItem: () => {
      throw new Error('SecurityError: storage disabled');
    },
  };
  const unavailableRead = sanitizeCachedPortalPartnersStorage(throwingReadStorage);
  assert.equal(unavailableRead.status, 'storage_unavailable');
  assert.equal(unavailableRead.parsedPartners, null);

  // 7. List sanitizer prevents plaintext PIN reintroduction from default/merged records
  const merged = sanitizePortalPartnersList([
    { id: 'default-1', pin: '4829', name: 'Default Entry', category: 'Tourist Guide' },
    { id: 'no-pin-2', name: 'No Pin Field Entry', category: 'Tourist Guide' },
  ]);
  assert.equal(merged.scrubbedCount, 1);
  assert.equal(merged.sanitized[0].pin, '');
  assert.equal(merged.sanitized[0].name, 'Default Entry');
  assert.equal('pin' in merged.sanitized[1], false);
});

await runTier1('T1-14 Stage P1.1 changePartnerPin fails closed when backend is unavailable or mock session is active (never simulates success)', async () => {
  const prevUrl = process.env.VITE_SUPABASE_URL;
  const metaEnvObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const prevMetaUrl = metaEnvObj ? metaEnvObj.VITE_SUPABASE_URL : undefined;
  const prevFetch = globalThis.fetch;

  try {
    // Case A: mock_session_* token MUST fail closed with BACKEND_UNAVAILABLE and MUST NOT simulate success
    partnerSessionStorage.savePartnerSession({
      sessionToken: 'mock_session_offline_test',
      partnerId: 'partner-test-uuid-01',
      publicCode: 'TESTPARTNER',
      name: 'Test Partner',
      mustChangePin: true,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      createdAt: new Date().toISOString(),
    });

    const mockSessionRes = await changePartnerPin('2468', '7391', '7391', 'TESTPARTNER');
    assert.equal(mockSessionRes.success, false, 'mock_session_ must NEVER return simulated success');
    assert.equal(mockSessionRes.status, 'BACKEND_UNAVAILABLE');
    assert.ok(String(mockSessionRes.error || '').includes('BACKEND_UNAVAILABLE'));
    assert.notEqual(classifyAccountCreationOutcome(mockSessionRes).kind, 'created');
    // Session must not be cleared prematurely on backend unavailable
    assert.equal(partnerSessionStorage.getPartnerSession()?.sessionToken, 'mock_session_offline_test');

    // Case B: missing VITE_SUPABASE_URL with non-mock session MUST fail closed with BACKEND_UNAVAILABLE
    delete process.env.VITE_SUPABASE_URL;
    if (metaEnvObj && 'VITE_SUPABASE_URL' in metaEnvObj) {
      metaEnvObj.VITE_SUPABASE_URL = '';
    }
    partnerSessionStorage.savePartnerSession({
      sessionToken: 'valid_test_token_no_url',
      partnerId: 'partner-test-uuid-02',
      publicCode: 'TESTPARTNER2',
      name: 'Test Partner 2',
      mustChangePin: true,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      createdAt: new Date().toISOString(),
    });

    const noUrlRes = await changePartnerPin('2468', '7391', '7391', 'TESTPARTNER2');
    assert.equal(noUrlRes.success, false, 'Missing backend URL must NEVER return simulated success');
    assert.equal(noUrlRes.status, 'BACKEND_UNAVAILABLE');
    assert.notEqual(classifyAccountCreationOutcome(noUrlRes).kind, 'created');
    assert.equal(partnerSessionStorage.getPartnerSession()?.sessionToken, 'valid_test_token_no_url');

    // Case C: configured URL with network failure returns explicit failure (not simulated success)
    process.env.VITE_SUPABASE_URL = 'https://unit-test.invalid';
    if (metaEnvObj) {
      metaEnvObj.VITE_SUPABASE_URL = 'https://unit-test.invalid';
    }
    globalThis.fetch = (async () => {
      throw new Error('Simulated offline network error');
    }) as typeof globalThis.fetch;

    const networkFailRes = await changePartnerPin('2468', '7391', '7391', 'TESTPARTNER2');
    assert.equal(networkFailRes.success, false);
    assert.ok(String(networkFailRes.error || '').includes('NETWORK_FAILURE'));
    assert.equal(classifyAccountCreationOutcome(networkFailRes).kind, 'outcome_unknown');
    assert.equal(partnerSessionStorage.getPartnerSession()?.sessionToken, 'valid_test_token_no_url');
  } finally {
    partnerSessionStorage.clearPartnerSession();
    globalThis.fetch = prevFetch;
    if (prevUrl === undefined) {
      delete process.env.VITE_SUPABASE_URL;
    } else {
      process.env.VITE_SUPABASE_URL = prevUrl;
    }
    if (metaEnvObj) {
      if (prevMetaUrl === undefined) {
        delete metaEnvObj.VITE_SUPABASE_URL;
      } else {
        metaEnvObj.VITE_SUPABASE_URL = prevMetaUrl;
      }
    }
  }
});

// ============================================================================
// TIER 2: STATIC SOURCE-CONTRACT TESTS
// ============================================================================

runTier2('T2-01 App.tsx restores partners screen on refresh and hides visitor bottom nav in partner mode', () => {
  const appSrc = readSrc('src/App.tsx');
  assert.match(appSrc, /validScreens[\s\S]{0,200}'partners'/);
  assert.match(appSrc, /currentScreen\s*!==\s*'partners'/);
});

runTier2('T2-02 PartnersScreen.tsx enforces security hygiene (no hardcoded fallback PIN, no plaintext PIN persistence, clears transient state)', () => {
  const src = readSrc('src/components/PartnersScreen.tsx');
  // Must not persist plaintext `pin: changePinNew` or `pin: trimmed` inside idemo_portal_partners
  assert.equal(src.includes('pin: changePinNew'), false, 'Plaintext PIN must not be stored in localStorage');
  assert.equal(src.includes('pin: trimmed'), false, 'Legacy handleUpdatePortalPin must not write plaintext PINs');
  // Must wire non-destructive sanitization on load & write paths
  assert.ok(src.includes('sanitizeCachedPortalPartnersStorage('));
  assert.ok(src.includes('sanitizePortalPartnersList('));
  // Must read nested authoritative review_status via reconcilePassportSubmissionStatus (no top-level serverProfile.review_status)
  assert.equal(src.includes('serverProfile.review_status'), false, 'Must not read non-existent top-level serverProfile.review_status');
  assert.ok(src.includes('reconcilePassportSubmissionStatus('));
  assert.ok(src.includes('canSubmitPassportForReview('));
  // Must not contain a hardcoded 4-digit fallback PIN passed into loginPartner during session restore
  assert.equal(/loginPartner\([^)]*\|\|\s*['"]\d{4}['"]/.test(src), false, 'Hardcoded fallback PIN must not exist');
  // Must clear transient credentials on unmount / logout / country change
  assert.ok(src.includes('clearTransientCredentials'));
  assert.ok(src.includes('clear all transient PIN/credential inputs on unmount'));
});

runTier2('T2-08 partnerService.ts never simulates offline PIN-change success and sanitizes portal partner cache writes', () => {
  const src = readSrc('src/lib/partnerService.ts');
  assert.equal(src.includes('PIN successfully updated offline.'), false, 'Simulated offline PIN-change success must be removed');
  assert.ok(src.includes('export function reconcilePassportSubmissionStatus('));
  assert.ok(src.includes('export function canSubmitPassportForReview('));
  assert.ok(src.includes('export function sanitizePortalPartnersList'));
  assert.ok(src.includes('export function sanitizeCachedPortalPartnersStorage('));
});

runTier2('T2-03 PartnersScreen.tsx wires RC-7 unlock restoration and RC-9 containment across all entry routes', () => {
  const src = readSrc('src/components/PartnersScreen.tsx');
  assert.ok(src.includes('shouldRestoreCommunityUnlockState('));
  assert.ok(src.includes('evaluateFirstTimeRegistrationGuard('));
  // evaluateMustChangePinGuard must be enforced across session validation, portal login, Step 2 submit, and Step 2 render
  const guardOccurrences = (src.match(/evaluateMustChangePinGuard\(/g) || []).length;
  assert.ok(guardOccurrences >= 4, `Expected >=4 RC-9 mustChangePin guard sites, found ${guardOccurrences}`);
  assert.ok(src.includes('non-rs-onboarding-containment-notice'));
});

runTier2('T2-04 PartnersScreen.tsx wires two-path lobby, single server auto-login, RC-8 reconciliation, and Partner-Context bottom nav', () => {
  const src = readSrc('src/components/PartnersScreen.tsx');
  assert.ok(src.includes('data-testid="become-partner-cta"'));
  assert.ok(src.includes('data-testid="returning-partner-open-login-btn"'));
  assert.ok(src.includes('changePinSubmitting'));
  assert.ok(src.includes('submitInFlightRef'));
  assert.ok(src.includes('handleReconcilePassportSubmissionStatus'));
  assert.ok(src.includes('getPartnerProfileContent()'));
  assert.ok(src.includes('data-testid="partner-context-bottom-nav"'));
  assert.ok(src.includes('data-testid="partner-unsaved-exit-modal"'));
  assert.ok(src.includes('data-testid="returning-incomplete-passport-banner"'));
  assert.ok(src.includes('data-testid="newly-created-account-banner"'));
  assert.ok(src.includes('<PartnerOnboardingGuideModal'));
  assert.ok(src.includes('onboardingHelpOriginRef'));
});

runTier2('T2-05 PartnerPassportWorkspace.tsx implements guided 4-step overview, RC-8 outcome cards, and preserves all 10 PassportSectionIds', () => {
  const src = readSrc('src/components/PartnerPassportWorkspace.tsx');
  assert.ok(src.includes('countryId: selectedCountryId'));
  assert.ok(src.includes('data-testid="passport-guided-progress"'));
  assert.ok(src.includes('data-testid="passport-step4-review-submit"'));
  assert.ok(src.includes('data-testid="overview-submit-review-btn"'));
  assert.ok(src.includes('data-testid="intro-submit-review-btn"'));
  assert.ok(src.includes("submissionOutcomeState === 'submission_outcome_unknown'"));
  assert.ok(src.includes('disabled:opacity-55 disabled:cursor-not-allowed'));
  assert.ok(src.includes('data-testid="passport-missing-checklist"'));
  assert.ok(src.includes('data-testid="passport-continue-later-btn"'));
  assert.ok(src.includes('data-testid="passport-submission-confirmed-card"'));
  assert.ok(src.includes('data-testid="passport-submission-unknown-card"'));
  assert.ok(src.includes('data-testid="passport-backend-unavailable-card"'));
  assert.ok(src.includes('data-testid="passport-local-only-notice"'));
  assert.ok(src.includes('testId="passport-steps-help-btn"'));
  assert.ok(src.includes('id="partner-base-region-select"'));

  const requiredSections = [
    "'overview'",
    "'intro_photo'",
    "'contact_licence'",
    "'transport_languages'",
    "'service_area'",
    "'medical_clinical'",
    "'made_in_serbia'",
    "'hospitality_profile'",
    "'expertise_existing'",
    "'propose_new'",
    "'approved_recs'",
  ];
  for (const sec of requiredSections) {
    assert.ok(src.includes(sec), `Missing preserved PassportSectionId ${sec}`);
  }
});

runTier2('T2-06 PartnerOnboardingGuideModal.tsx enforces standardized dark sage convex ? spec and accessibility', () => {
  const src = readSrc('src/components/partnerAtelier/PartnerOnboardingGuideModal.tsx');
  assert.ok(src.includes('bg-[#65765F]'));
  assert.ok(src.includes('text-[#FAF9F5]'));
  assert.ok(src.includes('w-[24px] h-[24px]'));
  assert.ok(src.includes('w-[44px] h-[44px]'));
  assert.ok(src.includes('role="dialog"'));
  assert.ok(src.includes('aria-modal="true"'));
  assert.ok(src.includes("e.key === 'Escape'"));
});

runTier2('T2-07 All 7 handbook locale files cover first-time onboarding and neutral support without secrets', () => {
  for (const lang of ALL_LANGS) {
    const src = readSrc(`src/components/partnerAtelier/handbook/locales/${lang}.ts`);
    assert.ok(
      src.includes(PARTNER_ASSISTANCE_EMAIL),
      `Handbook locale ${lang}.ts must include neutral assistance email ${PARTNER_ASSISTANCE_EMAIL}`
    );
    // Must not hardcode 4-digit PIN literals in handbook copy
    assert.equal(/\bPIN\s*[:=]\s*['"]?\d{4}['"]?/i.test(src), false, `Handbook locale ${lang}.ts must not contain hardcoded PIN literals`);
  }
});

// Confirm universal country list constant stays aligned with Stage P1 scope
assert.equal(ACTIVE_FRANCHISE_COUNTRIES.length, 8);

runTier1('T1-15 Step 1 activation code auto-derivation, PIN normalization, and Continue readiness work across all 8 countries without manual code entry', () => {
  const expectedByCountry: Record<string, string> = {
    RS: 'IDEMO-RS',
    ME: 'IDEMO-ME',
    HR: 'IDEMO-HR',
    HU: 'IDEMO-HU',
    ES: 'IDEMO-ES',
    IT: 'IDEMO-IT',
    GR: 'IDEMO-GR',
    TR: 'IDEMO-TR',
  };

  for (const [cc, expectedCode] of Object.entries(expectedByCountry)) {
    assert.equal(deriveCountryOnboardingTemplateCode(cc), expectedCode);
    assert.equal(deriveCountryOnboardingTemplateCode(` ${cc.toLowerCase()} `), expectedCode);

    // Waiting for 4-digit PIN -> blocked with INCOMPLETE_PIN (never silent)
    const emptyPin = evaluateOnboardingStep1Readiness({
      activeCountryIsoCode: cc,
      pinInput: '',
      availabilityStatus: 'ready',
      availabilityCountryCode: cc,
      available: true,
    });
    assert.equal(emptyPin.canSubmit, false);
    assert.equal(emptyPin.resolvedCode, expectedCode);
    assert.equal(emptyPin.blockedReason, 'INCOMPLETE_PIN');

    const partialPin = evaluateOnboardingStep1Readiness({
      activeCountryIsoCode: cc,
      pinInput: '74a1',
      availabilityStatus: 'ready',
      availabilityCountryCode: cc,
      available: true,
    });
    assert.equal(partialPin.canSubmit, false);
    assert.equal(partialPin.normalizedPin, '741');
    assert.equal(partialPin.enteredPinDigits, 3);
    assert.equal(partialPin.blockedReason, 'INCOMPLETE_PIN');

    // Exactly 4 numeric digits (including iOS Safari pasted/spaced string) -> Continue immediately enabled!
    const validPin = evaluateOnboardingStep1Readiness({
      activeCountryIsoCode: cc,
      pinInput: ' 74 19 ',
      availabilityStatus: 'ready',
      availabilityCountryCode: cc,
      available: true,
    });
    assert.equal(validPin.canSubmit, true);
    assert.equal(validPin.resolvedCode, expectedCode);
    assert.equal(validPin.normalizedPin, '7419');
    assert.equal(validPin.blockedReason, null);

    // Unavailable country -> blocked with COUNTRY_UNAVAILABLE
    const unavailable = evaluateOnboardingStep1Readiness({
      activeCountryIsoCode: cc,
      pinInput: '7419',
      availabilityStatus: 'ready',
      availabilityCountryCode: cc,
      available: false,
    });
    assert.equal(unavailable.canSubmit, false);
    assert.equal(unavailable.blockedReason, 'COUNTRY_UNAVAILABLE');
  }

  // ZZ and invalid codes are strictly blocked
  assert.equal(deriveCountryOnboardingTemplateCode('ZZ'), '');
  assert.equal(deriveCountryOnboardingTemplateCode(''), '');
  assert.equal(normalizeActivationPinInput('12-34-56'), '1234');
  const zzBlocked = evaluateOnboardingStep1Readiness({
    activeCountryIsoCode: 'ZZ',
    pinInput: '7419',
    availabilityStatus: 'ready',
    availabilityCountryCode: 'ZZ',
    available: true,
  });
  assert.equal(zzBlocked.canSubmit, false);
  assert.equal(zzBlocked.blockedReason, 'COUNTRY_UNAVAILABLE');
});

runTier2('T2-09 PartnersScreen.tsx binds Step 1 activation code as read-only country-derived value and never relies on empty placeholder state', () => {
  const src = readSrc('src/components/PartnersScreen.tsx');
  assert.ok(src.includes('deriveCountryOnboardingTemplateCode(activeCountryIsoCode)'));
  assert.ok(src.includes('evaluateOnboardingStep1Readiness('));
  assert.ok(src.includes('value={onboardingStep1Readiness.resolvedCode}'));
  assert.ok(src.includes('aria-readonly="true"'));
  assert.ok(src.includes('data-testid="first-time-step1-status-hint"'));
  assert.ok(src.includes('disabled={!canSubmitOnboardingStep1}'));
  assert.equal(
    src.includes('placeholder={`IDEMO-${activeCountryIsoCode}`}'),
    false,
    'Step 1 activation code must use real derived value, never a placeholder fallback'
  );
});

console.log(
  `\nALL STAGE P1 + P1.1 AUTOMATED CHECKS PASSED — Tier 1 Behavioral: ${tier1Count}, Tier 2 Static-Contract: ${tier2Count} (Tier 3 Browser & Tier 4 Live E2E: NOT RUN)`
);
}

main().catch((err) => {
  console.error('Stage P1 + P1.1 test suite failed:', err);
  process.exit(1);
});
