/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES GATE 3B.1 VERIFICATION SUITE
 * Verifies:
 * 1. Strict DEV-only & opt-in (?pe_demo=1) production isolation
 * 2. Strict country isolation (RS only; ME/HR/HU see zero RS demo offers)
 * 3. Strict UNO1 partner scoping & preservation of existing UNO1 record
 * 4. Fictional 4-star wellness hotel portfolio & 3 prepopulated future-dated offers
 * 5. Full interactive Partner + Studio workflow, discount bounds (<20% / >80%), and Reset
 * 6. Temporary /public/_review/gate3b/ screenshot integrity & production dist/_review pruning config
 * 7. Service Worker v9 SHA-256 invariance
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  DEFAULT_DEMO_CANCELLATION_CONDITIONS,
  DEFAULT_DEMO_MANDATORY_CHARGES,
  DEMO_SYNTHETIC_PHOTO_MAP,
  UNO1_CANONICAL_UUID,
  UNO1_DEMO_PARTNER_NAME,
  __setPrivateEscapesDevDemoTestOverride,
  createInitialUno1DemoHospitalityProfile,
  evaluatePrivateEscapesDevDemoFlag,
  getDemoAdminPrivateEscapes,
  getDemoHospitalityState,
  getDemoPartnerPrivateEscapes,
  isUno1PartnerIdentifier,
  performDemoPartnerPrivateEscapeAction,
  resetPrivateEscapesDemoStore,
  reviewDemoAdminPrivateEscapeOffer,
  saveDemoHospitalityDraft,
  saveDemoPartnerPrivateEscapeOffer,
  toggleDemoPartnerPrivateEscapesPermission,
  verifyDemoHospitalityProfile,
} from '../lib/privateEscapesDemoAdapter';
import { PARTNERS } from '../data/partners';

let passed = 0;
let failed = 0;

function assert(condition: unknown, label: string): void {
  if (!condition) {
    failed += 1;
    console.error(`FAIL: ${label}`);
  } else {
    passed += 1;
  }
}

async function run(): Promise<void> {
  // 1. Strict production & opt-in isolation
  assert(
    evaluatePrivateEscapesDevDemoFlag({ isDev: false, search: '?pe_demo=1', storedFlag: '1' }) === false,
    'Gate 3B.1: Production (isDev=false) MUST always disable demo mode even with ?pe_demo=1 and storedFlag=1'
  );
  assert(
    evaluatePrivateEscapesDevDemoFlag({ isDev: true, search: '', storedFlag: null }) === false,
    'Gate 3B.1: DEV mode without ?pe_demo=1 or stored session flag MUST remain disabled by default'
  );
  assert(
    evaluatePrivateEscapesDevDemoFlag({ isDev: true, search: '?pe_demo=1', storedFlag: null }) === true,
    'Gate 3B.1: DEV mode with ?pe_demo=1 enables isolated demo mode'
  );
  assert(
    evaluatePrivateEscapesDevDemoFlag({ isDev: true, search: '?pe_demo=0', storedFlag: '1' }) === false,
    'Gate 3B.1: ?pe_demo=0 overrides stored session flag and disables demo mode'
  );

  // 2. Partner scoping & preservation of existing UNO1 record
  assert(isUno1PartnerIdentifier('UNO1'), 'UNO1 code matches demo partner scope');
  assert(isUno1PartnerIdentifier('uno1'), 'uno1 lowercase matches demo partner scope');
  assert(isUno1PartnerIdentifier(UNO1_CANONICAL_UUID), 'UNO1 canonical UUID matches demo partner scope');
  assert(!isUno1PartnerIdentifier('UNO2'), 'UNO2 does NOT match UNO1 demo scope');
  assert(!isUno1PartnerIdentifier('P-001'), 'Other partner IDs do NOT match UNO1 demo scope');

  const canonicalUno1 = PARTNERS.find((p) => p.id === UNO1_CANONICAL_UUID);
  assert(Boolean(canonicalUno1), 'Existing canonical UNO1 record preserved in src/data/partners.ts');
  assert(
    canonicalUno1?.nameEn === 'UNO1 — Ethno Village Sunčana Reka',
    'Existing UNO1 identity name preserved untouched in src/data/partners.ts'
  );

  // Enable isolated test override for store workflow checks
  __setPrivateEscapesDevDemoTestOverride(true);
  resetPrivateEscapesDemoStore();

  // 3. Country isolation (Serbia RS only)
  for (const otherCountry of ['ME', 'HR', 'HU']) {
    const pRes = getDemoPartnerPrivateEscapes(otherCountry);
    assert(pRes.canPublishPrivateEscapes === false && pRes.offers.length === 0, `Partner demo isolated for ${otherCountry}`);
    const aRes = getDemoAdminPrivateEscapes(otherCountry);
    assert(aRes.offers.length === 0, `Studio demo queue returns 0 RS offers for ${otherCountry}`);
  }

  // 4. Fictional 4-star wellness hotel portfolio verification
  const hosp = createInitialUno1DemoHospitalityProfile();
  assert(hosp.enabled === true, 'Demo hospitality profile enabled');
  assert(hosp.star_classification === '4_star_superior', 'Fictional hotel is 4-star superior');
  assert(hosp.accommodation_categories.length >= 3, 'Accommodation room categories populated');
  assert(hosp.facilities.includes('indoor_pool'), 'Facility includes indoor_pool');
  assert(hosp.facilities.includes('sauna_world'), 'Facility includes sauna_world');
  assert(hosp.facilities.includes('spa_center'), 'Facility includes spa_center');
  assert(hosp.facilities.includes('restaurant'), 'Facility includes restaurant');
  assert(hosp.facilities.includes('private_parking'), 'Facility includes private_parking');
  assert(hosp.property_photo_paths.length === 4, 'Exactly 4 synthetic property photos configured');
  assert(
    hosp.reservation_email?.endsWith('.example') && hosp.official_website?.endsWith('.example'),
    'Synthetic reservation contacts use RFC 2606 .example domain'
  );
  const portfolioBlob = JSON.stringify({ name: UNO1_DEMO_PARTNER_NAME, hosp });
  for (const realHotelToken of ['Fruške', 'Fruske', 'Hilton', 'Hyatt', 'Square Nine', 'Viceroy', 'Mona Plaza']) {
    assert(!portfolioBlob.includes(realHotelToken), `Zero real hotel identity (${realHotelToken}) in demo portfolio`);
  }

  // 5. Prepopulated 3 offers verification
  const rsPartner = getDemoPartnerPrivateEscapes('RS');
  assert(rsPartner.canPublishPrivateEscapes === true, 'UNO1 demo eligibility enabled in RS');
  assert(rsPartner.hospitalityVerificationStatus === 'verified', 'UNO1 demo hospitality verified in RS');
  assert(rsPartner.offers.length === 3, 'Exactly 3 prepopulated offers present');

  const todayIso = new Date().toISOString().slice(0, 10);
  const offerA = rsPartner.offers.find((o) => o.id === 'pe-demo-offer-a')!;
  const offerB = rsPartner.offers.find((o) => o.id === 'pe-demo-offer-b')!;
  const offerC = rsPartner.offers.find((o) => o.id === 'pe-demo-offer-c')!;

  assert(offerA.private_label === 'Thermal Wellness Escape', 'Offer A label matches');
  assert(offerA.duration_nights === 3 && offerA.occupancy_adults === 2 && offerA.board_basis === 'half_board', 'Offer A stay/board matches');
  assert(offerA.regular_price_minor === 50000 && offerA.preferential_price_minor === 30000 && offerA.discount_percent === 40, 'Offer A pricing 500->300 = 40%');
  assert(offerA.status === 'published' && offerA.derived_display_state === 'live', 'Offer A status is Published/Live');
  assert(offerA.stay_window_start > todayIso && offerA.stay_window_end > offerA.stay_window_start, 'Offer A has valid future dates');

  assert(offerB.private_label === 'Romantic Spa Retreat', 'Offer B label matches');
  assert(offerB.duration_nights === 2 && offerB.occupancy_adults === 2 && offerB.board_basis === 'breakfast', 'Offer B stay/board matches');
  assert(offerB.regular_price_minor === 40000 && offerB.preferential_price_minor === 30000 && offerB.discount_percent === 25, 'Offer B pricing 400->300 = 25%');
  assert(offerB.status === 'published' && offerB.derived_display_state === 'live', 'Offer B status is Published/Live');
  assert(offerB.stay_window_start > todayIso && offerB.stay_window_end > offerB.stay_window_start, 'Offer B has valid future dates');

  assert(offerC.private_label === 'Private Wellness Day', 'Offer C label matches');
  assert(offerC.duration_nights === 0 && offerC.occupancy_adults === 2 && offerC.board_basis === 'day_pass', 'Offer C day spa format matches');
  assert(offerC.regular_price_minor === 20000 && offerC.preferential_price_minor === 14000 && offerC.discount_percent === 30, 'Offer C pricing 200->140 = 30%');
  assert(offerC.status === 'published' && offerC.derived_display_state === 'live', 'Offer C status is Published/Live');
  assert(offerC.stay_window_start > todayIso && offerC.stay_window_end > offerC.stay_window_start, 'Offer C has valid future dates');

  // Verify public_card_preview anonymity across all 3 offers
  for (const offer of [offerA, offerB, offerC]) {
    const card = offer.public_card_preview as unknown as Record<string, unknown>;
    assert(!('regular_price_minor' in card), `Offer ${offer.id} public preview hides regular_price_minor`);
    assert(!('preferential_price_minor' in card), `Offer ${offer.id} public preview hides preferential_price_minor`);
    assert(!('internal_hotel_ref' in card), `Offer ${offer.id} public preview hides internal_hotel_ref`);
    assert(!('private_label' in card), `Offer ${offer.id} public preview hides private_label`);
    assert(!JSON.stringify(card).includes('Vila Breza'), `Offer ${offer.id} public preview hides hotel name`);
  }

  // 6. Interactive Partner + Studio workflows & discount bounds
  const lowDiscount = saveDemoPartnerPrivateEscapeOffer({
    region_code: 'rs_western_serbia',
    experience_category: 'spa_sanctuary',
    duration_nights: 2,
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'breakfast',
    inclusions: ['thermal_spa_access'],
    stay_window_start: offerA.stay_window_start,
    stay_window_end: offerA.stay_window_end,
    availability_pattern: 'selected_dates',
    currency_code: 'EUR',
    regular_price_minor: 10000,
    preferential_price_minor: 8001, // 19.99% -> MUST REJECT
    mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
    cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
    reference_price_basis: 'Official direct flexible rate for test validation.',
    comparable_conditions_attested: true,
    internal_hotel_ref: 'IDEMO-LOW',
    publication_start_at: offerA.publication_start_at,
    publication_end_at: offerA.publication_end_at,
  });
  assert(lowDiscount.success === false && /20%/.test(lowDiscount.error || ''), 'Rejects <20% unrounded discount (19.99%)');

  const highDiscount = saveDemoPartnerPrivateEscapeOffer({
    region_code: 'rs_western_serbia',
    experience_category: 'spa_sanctuary',
    duration_nights: 2,
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'breakfast',
    inclusions: ['thermal_spa_access'],
    stay_window_start: offerA.stay_window_start,
    stay_window_end: offerA.stay_window_end,
    availability_pattern: 'selected_dates',
    currency_code: 'EUR',
    regular_price_minor: 10000,
    preferential_price_minor: 1999, // 80.01% -> MUST REJECT
    mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
    cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
    reference_price_basis: 'Official direct flexible rate for test validation.',
    comparable_conditions_attested: true,
    internal_hotel_ref: 'IDEMO-HIGH',
    publication_start_at: offerA.publication_start_at,
    publication_end_at: offerA.publication_end_at,
  });
  assert(highDiscount.success === false && /80%/.test(highDiscount.error || ''), 'Rejects >80% unrounded discount (80.01%)');

  // Duplicate Offer C -> fresh Draft -> Direct Publish -> Studio Retrospective Audit (blocked without checkboxes, succeeds with both)
  const freshDraft = performDemoPartnerPrivateEscapeAction('pe-demo-offer-c', 'duplicate');
  assert(freshDraft.success && freshDraft.offer?.status === 'draft', 'Duplicated Offer C starts as Draft');
  const draftId = freshDraft.offer!.id;

  const publishC = performDemoPartnerPrivateEscapeAction(draftId, 'publish');
  assert(
    publishC.success &&
      publishC.offer?.status === 'published' &&
      publishC.offer?.reviewed_by === null &&
      publishC.offer?.pricing_credibility_verified === false,
    'Partner publishes draft offer directly without fabricated Studio review'
  );

  const badAuditC = reviewDemoAdminPrivateEscapeOffer({
    offerId: draftId,
    decision: 'audit_verify',
    pricingCredibilityVerified: true,
    anonymityVerified: false,
  });
  assert(badAuditC.success === false, 'Studio retrospective audit blocked unless BOTH checkboxes confirmed');

  const goodAuditC = reviewDemoAdminPrivateEscapeOffer({
    offerId: draftId,
    decision: 'audit_verify',
    pricingCredibilityVerified: true,
    anonymityVerified: true,
  });
  assert(
    goodAuditC.success &&
      goodAuditC.offer?.status === 'published' &&
      goodAuditC.offer?.pricing_credibility_verified === true,
    'Studio retrospective audit verifies live offer when both checkboxes confirmed'
  );

  // Studio return Offer B for correction (requires review note)
  const badReturnB = reviewDemoAdminPrivateEscapeOffer({
    offerId: 'pe-demo-offer-b',
    decision: 'request_changes',
    reviewNotes: '',
  });
  assert(badReturnB.success === false, 'Studio return for correction requires editorial note');

  const goodReturnB = reviewDemoAdminPrivateEscapeOffer({
    offerId: 'pe-demo-offer-b',
    decision: 'request_changes',
    reviewNotes: 'Clarify suite category in substantiation.',
  });
  assert(goodReturnB.success && goodReturnB.offer?.status === 'draft', 'Studio returns Offer B to draft with editorial note');

  // Partner Pause / Resume / Duplicate / Archive
  const pauseA = performDemoPartnerPrivateEscapeAction('pe-demo-offer-a', 'pause');
  assert(pauseA.success && pauseA.offer?.status === 'paused', 'Partner pauses Live Offer A');
  const resumeA = performDemoPartnerPrivateEscapeAction('pe-demo-offer-a', 'resume');
  assert(resumeA.success && resumeA.offer?.status === 'published', 'Partner resumes Paused Offer A directly');
  const dupA = performDemoPartnerPrivateEscapeAction('pe-demo-offer-a', 'duplicate');
  assert(
    dupA.success &&
      dupA.offer?.status === 'draft' &&
      dupA.offer?.duplicated_from_offer_id === 'pe-demo-offer-a' &&
      dupA.offer?.pricing_credibility_verified === false,
    'Duplicate creates fresh unpublished draft with cleared approval'
  );
  const archiveDup = performDemoPartnerPrivateEscapeAction(dupA.offer!.id, 'archive');
  assert(archiveDup.success && archiveDup.offer?.status === 'archived', 'Partner archives duplicated offer');

  // Hospitality draft save stays separate from published until Studio verifies
  saveDemoHospitalityDraft({ ...hosp, reservation_phone: '+381 21 555 0199' });
  const afterDraft = getDemoHospitalityState();
  assert(afterDraft.hospitalityProfileDraft?.reservation_phone === '+381 21 555 0199', 'Draft hospitality phone updated locally');
  assert(afterDraft.hospitalityProfilePublished?.reservation_phone === '+381 21 555 0140', 'Published hospitality phone unchanged until Studio verifies');
  verifyDemoHospitalityProfile('verified');
  assert(getDemoHospitalityState().hospitalityProfilePublished?.reservation_phone === '+381 21 555 0199', 'Studio verification promotes draft to published');

  // Studio eligibility toggle
  toggleDemoPartnerPrivateEscapesPermission(UNO1_CANONICAL_UUID, false);
  assert(getDemoPartnerPrivateEscapes('RS').canPublishPrivateEscapes === false, 'Studio can revoke UNO1 demo eligibility');

  // Reset demonstration data
  resetPrivateEscapesDemoStore();
  const afterReset = getDemoPartnerPrivateEscapes('RS');
  assert(afterReset.canPublishPrivateEscapes === true, 'Reset restores UNO1 demo eligibility');
  assert(afterReset.offers.length === 3, 'Reset restores exact 3 prepopulated offers');
  assert(afterReset.offers.find((o) => o.id === 'pe-demo-offer-a')?.status === 'published', 'Reset restores Offer A = Published (40%)');
  assert(afterReset.offers.find((o) => o.id === 'pe-demo-offer-b')?.status === 'published', 'Reset restores Offer B = Published (25%)');
  assert(afterReset.offers.find((o) => o.id === 'pe-demo-offer-c')?.status === 'published', 'Reset restores Offer C = Published (30%)');
  assert(getDemoHospitalityState().hospitalityProfilePublished?.reservation_phone === '+381 21 555 0140', 'Reset restores initial synthetic phone');

  __setPrivateEscapesDevDemoTestOverride(null);

  // 7. Temporary review assets & build exclusion verification
  const root = process.cwd();
  for (const letter of ['A', 'B', 'C', 'D', 'E', 'F']) {
    const filePath = path.join(root, `public/_review/gate3b/gate3b_${letter}_en_390x844.png`);
    assert(fs.existsSync(filePath), `Review screenshot ${letter} exists at public/_review/gate3b/`);
    const buf = fs.readFileSync(filePath);
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    assert(isPng && buf.length > 20_000, `Review screenshot ${letter} is a valid non-empty PNG`);
  }

  for (const urlPath of Object.values(DEMO_SYNTHETIC_PHOTO_MAP)) {
    const diskPath = path.join(root, 'public', urlPath.replace(/^\/+/, ''));
    assert(fs.existsSync(diskPath), `Synthetic photo asset exists at public${urlPath}`);
    const svg = fs.readFileSync(diskPath, 'utf8');
    assert(svg.includes('<svg') && !svg.includes('Fruške'), `Synthetic photo ${urlPath} is valid SVG with zero real hotel names`);
  }

  const viteCfg = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
  assert(viteCfg.includes("dist/_review"), 'vite.config.ts explicitly prunes dist/_review from production builds');

  const swRaw = fs.readFileSync(path.join(root, 'public/sw.js'));
  const swSha256 = crypto.createHash('sha256').update(swRaw).digest('hex');
  assert(
    swSha256 === '05d3c1ce052a89897051ab3f22c0c16a7b00a9c61a0dc2edbfdba451f56b3aa7',
    `public/sw.js SHA-256 unchanged (${swSha256})`
  );

  console.log(`\nGate 3B.1 Verification Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

void run();
