/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES GATE 3C VISITOR JOURNEY TEST SUITE
 *
 * Verifies:
 *  1. Stage 1 public anonymity & country isolation (zero prices/identity/photos/contacts)
 *  2. Differentiated editorial descriptions & complete 7-language localization
 *  3. Exact Stage 4 non-booking handoff wording
 *  4. Strict 4-stage disclosure boundaries (Stage 2 -> Stage 3 -> Stage 4)
 *  5. Offer is NEVER auto-withdrawn on Stage 4 confirmation
 *  6. Immutable commercial snapshot preservation across subsequent offer edits/pause/close
 *  7. Removing last live offer yields [] (0px on Home) while preserving historical inquiries
 *  8. Partner confirmation acknowledgement
 *  9. Production isolation (isDev: false never activates demo)
 * 10. Service worker (public/sw.js) untouched integrity
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  acknowledgeDemoPartnerPrivateEscapeConfirmation,
  decideDemoVisitorPrivateEscapeInquiry,
  evaluatePrivateEscapesDevDemoFlag,
  getDemoPartnerPrivateEscapeInquiries,
  getDemoPartnerPrivateEscapes,
  getDemoPublicPrivateEscapes,
  getDemoVisitorPrivateEscapeInquiries,
  performDemoPartnerPrivateEscapeAction,
  resetPrivateEscapesDemoStore,
  respondDemoPartnerPrivateEscapeInquiry,
  reviewDemoAdminPrivateEscapeOffer,
  saveDemoPartnerPrivateEscapeOffer,
  submitDemoVisitorPrivateEscapeInquiry,
} from '../lib/privateEscapesDemoAdapter';
import {
  STAGE_4_HANDOFF_EXACT_EN,
  buildPrivateEscapeEditorialDescription,
  getPrivateEscapesVisitorCopy,
} from '../lib/privateEscapesVisitorCopy';
import {
  EXPERIENCE_CATEGORIES,
  MACRO_REGIONS_BY_COUNTRY,
  PRIVATE_ESCAPES_CATEGORY_ARTWORK,
  PRIVATE_ESCAPES_PREVIEW_ARTWORK_URL,
  formatMinorCurrency,
  getPrivateEscapeArtworkUrl,
  getPrivateEscapesCopy,
  type SupportedLang,
} from '../lib/privateEscapesConfig';
import { computePrivateEscapeStayTimestamps } from '../lib/privateEscapesApi';

const SUPPORTED_LANGUAGES: SupportedLang[] = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];

// Isolated in-memory localStorage polyfill for Node execution
const memoryStorage = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  get length() {
    return memoryStorage.size;
  },
  clear() {
    memoryStorage.clear();
  },
  getItem(key: string) {
    return memoryStorage.has(key) ? memoryStorage.get(key)! : null;
  },
  key(index: number) {
    return Array.from(memoryStorage.keys())[index] ?? null;
  },
  removeItem(key: string) {
    memoryStorage.delete(key);
  },
  setItem(key: string, value: string) {
    memoryStorage.set(key, String(value));
  },
};

function runGate3CTests() {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`PASS [${passed}]: ${name}`);
  };

  resetPrivateEscapesDemoStore();

  check('1. 7-language visitor copy completeness & exact EN Stage 4 wording', () => {
    assert.equal(
      STAGE_4_HANDOFF_EXACT_EN,
      'Introduction confirmed. Contact the property directly to complete your reservation.'
    );
    for (const lang of SUPPORTED_LANGUAGES) {
      const copy = getPrivateEscapesVisitorCopy(lang);
      assert.ok(copy.modalTitle.length > 0, `Missing modalTitle for ${lang}`);
      assert.ok(copy.stage4HandoffHeadline.length > 10, `Missing stage4HandoffHeadline for ${lang}`);
      assert.ok(copy.homeEntryTitle(2).includes('2'), `Missing count in homeEntryTitle for ${lang}`);
      assert.ok(
        copy.homeEntrySubtitle(35, 1).includes('35'),
        `Missing discount in homeEntrySubtitle for ${lang}`
      );
    }
    assert.equal(getPrivateEscapesVisitorCopy('en').stage4HandoffHeadline, STAGE_4_HANDOFF_EXACT_EN);
  });

  check('2. Stage 1 public discovery returns 3 live RS offers & strictly excludes confidential fields', () => {
    const rsOffers = getDemoPublicPrivateEscapes('RS');
    assert.equal(rsOffers.length, 3, 'Seeded UNO1 store has 3 simultaneously active approved offers');
    const byId = new Map(rsOffers.map((o) => [o.offer_id, o]));
    assert.equal(byId.get('pe-demo-offer-a')?.discount_percent, 40, 'Thermal Wellness Escape = 40%');
    assert.equal(byId.get('pe-demo-offer-b')?.discount_percent, 25, 'Romantic Spa Retreat = 25%');
    assert.equal(byId.get('pe-demo-offer-c')?.discount_percent, 30, 'Private Wellness Day = 30%');

    const forbiddenKeys = [
      'regular_price_minor',
      'preferential_price_minor',
      'monetary_saving_minor',
      'partner_name',
      'partner_id',
      'private_label',
      'reservation_phone',
      'reservation_email',
      'official_website',
      'confidential_reference',
      'internal_hotel_ref',
      'property_photos',
      'mandatory_charges_summary',
      'cancellation_conditions',
    ];
    for (const offer of rsOffers) {
      const rec = offer as unknown as Record<string, unknown>;
      for (const key of forbiddenKeys) {
        assert.equal(key in rec, false, `Forbidden Stage 1 key leaked on ${offer.offer_id}: ${key}`);
      }
    }

    assert.equal(getDemoPublicPrivateEscapes('ME').length, 0);
    assert.equal(getDemoPublicPrivateEscapes('HR').length, 0);
    assert.equal(getDemoPublicPrivateEscapes('HU').length, 0);
  });

  check('3. Differentiated editorial descriptions across all 3 active offers in all 7 languages', () => {
    const liveOffers = getDemoPublicPrivateEscapes('RS');
    assert.equal(liveOffers.length, 3);
    for (const lang of SUPPORTED_LANGUAGES) {
      const descs = liveOffers.map((o) => buildPrivateEscapeEditorialDescription(o, lang));
      for (const d of descs) {
        assert.ok(d.length > 30, `Description too short in ${lang}`);
      }
      assert.equal(
        new Set(descs).size,
        3,
        `All 3 active offers must have distinct editorial descriptions in ${lang}`
      );
    }
  });

  let createdInquiryId = '';

  check('4. Stage 2 anonymous inquiry locks immutable snapshot & withholds Stage 3/4 secrets', () => {
    const liveOfferA = getDemoPublicPrivateEscapes('RS')[0];
    const submitRes = submitDemoVisitorPrivateEscapeInquiry({
      offerId: liveOfferA.offer_id,
      countryCode: 'RS',
      visitorPreferredName: 'Elena',
      preferredArrivalDate: liveOfferA.stay_window_start,
      requestedAdults: 2,
      requestedChildren: 0,
      visitorNote: 'Quiet upper-floor room preferred.',
    });
    assert.equal(submitRes.success, true, submitRes.error || 'Submission failed');
    assert.ok(submitRes.inquiry);
    createdInquiryId = submitRes.inquiry!.inquiry_id;

    const inq = submitRes.inquiry!;
    assert.equal(inq.disclosure_stage, 'locked_pre_response');
    assert.equal(inq.partner_name, null, 'Stage 2 must NOT reveal property identity');
    assert.equal(inq.property_photos.length, 0, 'Stage 2 must NOT reveal property photos');
    assert.equal(inq.commercial_terms, null, 'Stage 2 must NOT reveal regular/preferential prices');
    assert.equal(inq.contact_phone, null, 'Stage 2 must NOT reveal reservation phone');
    assert.equal(inq.contact_email, null, 'Stage 2 must NOT reveal reservation email');
    assert.equal(inq.confidential_reference, null, 'Stage 2 must NOT reveal confidential reference');

    const partnerInqs = getDemoPartnerPrivateEscapeInquiries();
    assert.equal(partnerInqs.length, 1);
    assert.equal(partnerInqs[0].status, 'submitted');
    assert.equal(partnerInqs[0].snapshot.regular_price_minor, 50000);
    assert.equal(partnerInqs[0].snapshot.preferential_price_minor, 30000);
    assert.equal(partnerInqs[0].snapshot.monetary_saving_minor, 20000);
    assert.equal(partnerInqs[0].snapshot.internal_hotel_ref, 'IDEMO-BREZA-40');
  });

  check('5. Stage 3 positive hotel response reveals identity/photos/prices while withholding Stage 4 handoff', () => {
    const resp = respondDemoPartnerPrivateEscapeInquiry(
      createdInquiryId,
      'accept',
      'We are pleased to welcome you for July 12 with complimentary late check-out.'
    );
    assert.equal(resp.success, true);

    const visitorInqs = getDemoVisitorPrivateEscapeInquiries('RS');
    assert.equal(visitorInqs.length, 1);
    const inq = visitorInqs[0];
    assert.equal(inq.disclosure_stage, 'stage_3_proposal');
    assert.equal(inq.partner_name, 'UNO1 — Vila Breza Wellness Hotel (Demo)');
    assert.equal(inq.property_photos.length, 4);
    assert.ok(inq.commercial_terms, 'Stage 3 must reveal commercial terms');
    assert.equal(inq.commercial_terms!.regular_price_minor, 50000);
    assert.equal(inq.commercial_terms!.preferential_price_minor, 30000);
    assert.equal(inq.commercial_terms!.monetary_saving_minor, 20000);
    assert.equal(inq.commercial_terms!.discount_percent, 40);
    assert.equal(inq.contact_phone, null, 'Stage 3 must withhold Stage 4 phone');
    assert.equal(inq.contact_email, null, 'Stage 3 must withhold Stage 4 email');
    assert.equal(inq.official_website, null, 'Stage 3 must withhold Stage 4 website');
    assert.equal(inq.reservation_instructions, null, 'Stage 3 must withhold Stage 4 instructions');
    assert.equal(inq.confidential_reference, null, 'Stage 3 must withhold Stage 4 reference');
  });

  check('6. Stage 4 mutual handshake releases direct reservation handoff & NEVER withdraws offer', () => {
    const confirmRes = decideDemoVisitorPrivateEscapeInquiry(createdInquiryId, 'confirm');
    assert.equal(confirmRes.success, true);
    assert.ok(confirmRes.inquiry);

    const inq = confirmRes.inquiry!;
    assert.equal(inq.disclosure_stage, 'stage_4_confirmed');
    assert.equal(inq.contact_phone, '+381 21 555 0140');
    assert.equal(inq.contact_email, 'reservations@vilabreza-demo.example');
    assert.equal(inq.official_website, 'https://vilabreza-demo.example');
    assert.equal(inq.confidential_reference, 'IDEMO-BREZA-40');
    assert.equal(inq.handoff_notice, STAGE_4_HANDOFF_EXACT_EN);
    assert.ok((inq.reservation_instructions || '').length > 20);

    // Invariant: all 3 offers MUST stay live and NOT be auto-withdrawn
    const stillLive = getDemoPublicPrivateEscapes('RS');
    assert.equal(stillLive.length, 3);
    assert.ok(stillLive.some((o) => o.offer_id === 'pe-demo-offer-a'));
  });

  check('7. Partner Stage 4 confirmation acknowledgement works cleanly', () => {
    const beforeAck = getDemoPartnerPrivateEscapeInquiries()[0];
    assert.equal(beforeAck.status, 'visitor_confirmed');
    assert.equal(beforeAck.partner_acknowledged_at, null);

    const ackRes = acknowledgeDemoPartnerPrivateEscapeConfirmation(createdInquiryId);
    assert.equal(ackRes.success, true);

    const afterAck = getDemoPartnerPrivateEscapeInquiries()[0];
    assert.ok(afterAck.partner_acknowledged_at, 'partner_acknowledged_at must be recorded');
  });

  check('8. Immutable commercial snapshot survives subsequent offer pause, edit, and close', () => {
    assert.equal(performDemoPartnerPrivateEscapeAction('pe-demo-offer-a', 'pause').success, true);
    assert.equal(performDemoPartnerPrivateEscapeAction('pe-demo-offer-b', 'pause').success, true);
    assert.equal(performDemoPartnerPrivateEscapeAction('pe-demo-offer-c', 'pause').success, true);

    assert.equal(
      getDemoPublicPrivateEscapes('RS').length,
      0,
      'Pausing all live offers must immediately return 0 public offers'
    );

    const offerA = getDemoPartnerPrivateEscapes('RS').offers.find((o) => o.id === 'pe-demo-offer-a')!;
    const editRes = saveDemoPartnerPrivateEscapeOffer({
      offer_id: offerA.id,
      experience_category: offerA.experience_category,
      region_code: offerA.region_code,
      duration_nights: offerA.duration_nights,
      occupancy_adults: offerA.occupancy_adults,
      occupancy_children: offerA.occupancy_children,
      board_basis: offerA.board_basis,
      inclusions: offerA.inclusions,
      stay_window_start: offerA.stay_window_start,
      stay_window_end: offerA.stay_window_end,
      availability_pattern: offerA.availability_pattern,
      publication_start_at: offerA.publication_start_at,
      publication_end_at: offerA.publication_end_at,
      currency_code: 'EUR',
      regular_price_minor: 90000,
      preferential_price_minor: 45000,
      mandatory_charges_summary: 'CHANGED LATER',
      cancellation_conditions: 'CHANGED LATER',
      reference_price_basis: offerA.reference_price_basis || 'Direct hotel published rate',
      internal_hotel_ref: 'NEW-REF-999',
      comparable_conditions_attested: true,
    });
    assert.equal(editRes.success, true, editRes.error || 'Edit failed');

    const closeRes = performDemoPartnerPrivateEscapeAction('pe-demo-offer-a', 'archive');
    assert.equal(closeRes.success, true);

    // Visitor's historical inquiry & immutable commercial snapshot MUST remain intact!
    const preserved = getDemoVisitorPrivateEscapeInquiries('RS');
    assert.equal(preserved.length, 1);
    assert.equal(preserved[0].disclosure_stage, 'stage_4_confirmed');
    assert.equal(preserved[0].commercial_terms!.regular_price_minor, 50000);
    assert.equal(preserved[0].commercial_terms!.preferential_price_minor, 30000);
    assert.equal(preserved[0].commercial_terms!.monetary_saving_minor, 20000);
    assert.equal(preserved[0].commercial_terms!.discount_percent, 40);
    assert.notEqual(preserved[0].commercial_terms!.cancellation_conditions, 'CHANGED LATER');
    assert.equal(preserved[0].confidential_reference, 'IDEMO-BREZA-40');
  });

  check('9. Production isolation guard (isDev: false never enables DEV demo)', () => {
    assert.equal(evaluatePrivateEscapesDevDemoFlag({ isDev: false, search: '?pe_demo=1', storedFlag: '1' }), false);
    assert.equal(evaluatePrivateEscapesDevDemoFlag({ isDev: true, search: '', storedFlag: null }), false);
    assert.equal(evaluatePrivateEscapesDevDemoFlag({ isDev: true, search: '?pe_demo=1', storedFlag: null }), true);
    assert.equal(evaluatePrivateEscapesDevDemoFlag({ isDev: true, search: '?pe_demo=0', storedFlag: '1' }), false);
  });

  check('10. Service worker (public/sw.js) remains completely untouched', () => {
    const swPath = path.resolve(process.cwd(), 'public/sw.js');
    const swBytes = fs.readFileSync(swPath);
    const sha256 = crypto.createHash('sha256').update(swBytes).digest('hex');
    assert.equal(sha256, '05d3c1ce052a89897051ab3f22c0c16a7b00a9c61a0dc2edbfdba451f56b3aa7');
  });

  check('11. Gate 3C.2 permanent 6-asset WebP library (<200 KB each), preserved universal-card.webp & deterministic mapping', () => {
    assert.equal(PRIVATE_ESCAPES_PREVIEW_ARTWORK_URL, '/assets/private-escapes/universal-card.webp');
    const assetDir = path.resolve(process.cwd(), 'public/assets/private-escapes');
    const files = fs.readdirSync(assetDir).sort();
    const expectedFiles = [
      'coastal.webp',
      'day-spa.webp',
      'mountain.webp',
      'romantic.webp',
      'thermal.webp',
      'universal-card.webp',
      'urban.webp',
    ];
    assert.deepEqual(files, expectedFiles, 'All 6 permanent category WebP assets plus preserved universal-card.webp must exist');

    for (const fileName of expectedFiles) {
      const fullPath = path.join(assetDir, fileName);
      const bytes = fs.readFileSync(fullPath);
      assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF', `${fileName} must be RIFF`);
      assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP', `${fileName} must be WEBP`);
      assert.ok(bytes.length < 204_800, `${fileName} must be below 200 KB (actual ${bytes.length} B)`);
    }

    // Deterministic category mapping across all 7 ExperienceCategory values
    assert.equal(getPrivateEscapeArtworkUrl('thermal_wellness'), '/assets/private-escapes/thermal.webp');
    assert.equal(getPrivateEscapeArtworkUrl('spa_sanctuary'), '/assets/private-escapes/romantic.webp');
    assert.equal(getPrivateEscapeArtworkUrl('boutique_heritage'), '/assets/private-escapes/romantic.webp');
    assert.equal(getPrivateEscapeArtworkUrl('day_spa_escape'), '/assets/private-escapes/day-spa.webp');
    assert.equal(getPrivateEscapeArtworkUrl('mountain_retreat'), '/assets/private-escapes/mountain.webp');
    assert.equal(getPrivateEscapeArtworkUrl('coastal_escape'), '/assets/private-escapes/coastal.webp');
    assert.equal(getPrivateEscapeArtworkUrl('luxury_city_sanctuary'), '/assets/private-escapes/urban.webp');
    assert.equal(getPrivateEscapeArtworkUrl('unknown_fallback'), '/assets/private-escapes/thermal.webp');

    for (const cat of EXPERIENCE_CATEGORIES) {
      const mapped = PRIVATE_ESCAPES_CATEGORY_ARTWORK[cat];
      assert.ok(mapped.startsWith('/assets/private-escapes/') && mapped.endsWith('.webp'), `Invalid mapping for ${cat}`);
    }

    // Concise 7-language labels
    for (const lang of SUPPORTED_LANGUAGES) {
      const c = getPrivateEscapesCopy(lang);
      assert.ok(c.illustrativeImageShort.length > 0 && c.illustrativeImageShort.length <= 32, `Short illustrative label invalid for ${lang}`);
      assert.ok(c.viewOfferDetailsBtn.length > 0, `Missing viewOfferDetailsBtn for ${lang}`);
      assert.ok(c.hideOfferDetailsBtn.length > 0, `Missing hideOfferDetailsBtn for ${lang}`);
    }
  });

  check('12. Gate 3C.2 single shared card component across Visitor, Partner, and Studio & clean copy', () => {
    const modalSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PrivateEscapesVisitorModal.tsx'),
      'utf8'
    );
    const partnerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PartnerPrivateEscapesSection.tsx'),
      'utf8'
    );
    const studioSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/studio/StudioPrivateEscapesPanel.tsx'),
      'utf8'
    );
    const previewSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PrivateEscapeAnonymousCardPreview.tsx'),
      'utf8'
    );

    assert.ok(modalSrc.includes('<PrivateEscapeAnonymousCardPreview'), 'Visitor modal must use shared PrivateEscapeAnonymousCardPreview');
    assert.ok(partnerSrc.includes('<PrivateEscapeAnonymousCardPreview'), 'Partner Atelier must use shared PrivateEscapeAnonymousCardPreview');
    assert.ok(studioSrc.includes('<PrivateEscapeAnonymousCardPreview'), 'Studio panel must use shared PrivateEscapeAnonymousCardPreview');
    assert.ok(previewSrc.includes('getPrivateEscapeArtworkUrl'), 'Shared card must resolve category artwork deterministically');
    assert.ok(previewSrc.includes('loading="lazy"'), 'Shared card must lazy-load artwork');
    assert.ok(previewSrc.includes('aspect-[16/10]'), 'Shared card list view must use 55%-65% height ratio');
    assert.ok(previewSrc.includes('aspect-[3/4]'), 'Shared card expanded view must allow full 3:4 artwork');
    assert.ok(previewSrc.includes('copy.illustrativeImageShort'), 'Shared card must use concise Illustrative image label');
    assert.equal(modalSrc.includes('noPublicPricesBadge'), false, 'Visitor modal must not render Prices hidden publicly');
    assert.equal(previewSrc.includes('noPublicPricesBadge'), false, 'Shared card must not render Prices hidden publicly');
    assert.ok(modalSrc.includes('copy.identityRevealedCaption'), 'Visitor modal must retain identityRevealedCaption once at list level');
    assert.ok(previewSrc.includes('copy.identityRevealedCaption'), 'Shared preview card must retain identityRevealedCaption');
  });

  check('13. Technical country readiness separated from commercial activation (zero auto-enable migration) + additive direct-publication migration & rollback', () => {
    const removedAutoEnablePath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261221010000_enable_private_escapes_all_countries.sql'
    );
    assert.equal(
      fs.existsSync(removedAutoEnablePath),
      false,
      'Auto-enabling country migration must be removed (commercial activation is Studio SuperAdmin controlled)'
    );

    const migPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261221020000_private_escapes_direct_publication.sql'
    );
    const rbPath = path.resolve(
      process.cwd(),
      'supabase/migrations/rollbacks/20261221020000_private_escapes_direct_publication_rollback.sql'
    );
    const migSql = fs.readFileSync(migPath, 'utf8');
    const rbSql = fs.readFileSync(rbPath, 'utf8');

    assert.ok(migSql.includes('BEGIN;') && migSql.includes('COMMIT;'), 'Direct publication migration must be transactional');
    assert.ok(migSql.includes("'published'"), 'Migration must add published status');
    assert.ok(migSql.includes('studio_moderation_state'), 'Migration must add studio_moderation_state');
    assert.ok(migSql.includes('peo_direct_publication_integrity_chk'), 'Migration must prevent fabricated Studio review records');
    assert.equal(migSql.includes('SET private_escapes_enabled = TRUE'), false, 'Migration must NOT auto-enable any country');
    assert.ok(migSql.includes("NOTIFY pgrst, 'reload schema'"), 'Migration must reload PostgREST schema');
    assert.ok(rbSql.includes('BEGIN;') && rbSql.includes('COMMIT;'), 'Rollback must be transactional');
  });

  check('14. Edge Function & Studio expose country activation status and SuperAdmin-gated country toggle with audit logging', () => {
    const fnSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/private_escapes/index.ts'),
      'utf8'
    );
    const studioSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/studio/StudioPrivateEscapesPanel.tsx'),
      'utf8'
    );

    assert.ok(fnSrc.includes('country_private_escapes_enabled'), 'GET /admin/offers must return country_private_escapes_enabled');
    assert.ok(fnSrc.includes('/admin/toggle-country-activation'), 'Edge Function must expose POST /admin/toggle-country-activation');
    assert.ok(fnSrc.includes('if (!admin.isSuperAdmin)'), 'Country toggle must enforce SuperAdmin role');
    assert.ok(fnSrc.includes('country_private_escapes_activation_updated'), 'Country toggle must write audit log');
    assert.ok(studioSrc.includes('toggleCountryPrivateEscapesAdmin'), 'Studio panel must call toggleCountryPrivateEscapesAdmin');
    assert.ok(studioSrc.includes('studio-pe-country-activation'), 'Studio panel must render country activation governance bar');
  });

  check('15. Full production Edge Function wiring (zero Gate 5 stubs, isolated token storage, exact stay timestamp math)', () => {
    const apiSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/privateEscapesApi.ts'), 'utf8');
    const modalSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PrivateEscapesVisitorModal.tsx'),
      'utf8'
    );

    assert.equal(apiSrc.includes('on hold pending Gate 5'), false, 'Zero Gate 5 placeholder stubs may remain');
    assert.ok(apiSrc.includes('/create_public_inquiry'), 'Must call live create_public_inquiry');
    assert.ok(apiSrc.includes('/visitor_resolution/status'), 'Must call live visitor_resolution/status');
    assert.ok(apiSrc.includes('/visitor_resolution/partner-introduction'), 'Must call live visitor_resolution/partner-introduction');
    assert.ok(apiSrc.includes('/visitor_resolution/proposal'), 'Must call live visitor_resolution/proposal');
    assert.ok(apiSrc.includes('/visitor_resolution/${endpoint}'), 'Must call live visitor_resolution/confirm|decline');
    assert.ok(apiSrc.includes('/partner_resolution'), 'Must configure live partner_resolution base URL');
    assert.ok(apiSrc.includes('/opportunities?scope='), 'Must call live partner_resolution/opportunities');
    assert.ok(apiSrc.includes('/opportunities/${endpoint}'), 'Must call live partner_resolution/opportunities/accept|decline');
    assert.ok(apiSrc.includes('saveVisitorCredential('), 'Must store raw_recovery_token via isolated saveVisitorCredential');
    assert.ok(modalSrc.includes('pe-inquiry-contact-input'), 'Visitor inquiry modal must capture private contact');
    assert.ok(modalSrc.includes('offerCard: card'), 'Visitor inquiry modal must pass offerCard metadata');

    // Exact stay timestamp calculation matching create_private_escape_inquiry SQL invariant
    const daySpa = computePrivateEscapeStayTimestamps('2026-08-15', 0);
    assert.equal(daySpa.startIso, '2026-08-15T09:00:00.000Z');
    assert.equal(daySpa.endIso, '2026-08-15T19:00:00.000Z');

    const threeNights = computePrivateEscapeStayTimestamps('2026-08-15', 3);
    assert.equal(threeNights.startIso, '2026-08-15T14:00:00.000Z');
    assert.equal(threeNights.endIso, '2026-08-18T11:00:00.000Z');

    const monthRollover = computePrivateEscapeStayTimestamps('2026-08-30', 3);
    assert.equal(monthRollover.startIso, '2026-08-30T14:00:00.000Z');
    assert.equal(monthRollover.endIso, '2026-09-02T11:00:00.000Z');
  });

  check('16. All 4 LIVE countries (RS, ME, HR, HU) have localized macro-regions, currencies, and 7-language private contact copy', () => {
    for (const cc of ['RS', 'ME', 'HR', 'HU']) {
      const regions = MACRO_REGIONS_BY_COUNTRY[cc];
      assert.ok(Array.isArray(regions) && regions.length >= 2, `Country ${cc} must have macro-regions`);
      for (const r of regions) {
        for (const lang of SUPPORTED_LANGUAGES) {
          assert.ok(r.labels[lang] && r.labels[lang].length > 0, `Missing ${lang} label for ${cc}/${r.code}`);
        }
      }
    }
    assert.ok(formatMinorCurrency(30000, 'EUR', 'en').length > 0);
    assert.ok(formatMinorCurrency(3500000, 'RSD', 'sr').length > 0);
    assert.ok(formatMinorCurrency(12000000, 'HUF', 'hu').length > 0);

    for (const lang of SUPPORTED_LANGUAGES) {
      const vc = getPrivateEscapesVisitorCopy(lang);
      assert.ok(vc.privateContactLabel.length > 0, `Missing privateContactLabel for ${lang}`);
      assert.ok(vc.privateContactPlaceholder.length > 0, `Missing privateContactPlaceholder for ${lang}`);
      assert.ok(vc.privateContactHint.length > 0, `Missing privateContactHint for ${lang}`);
      assert.ok(vc.contactRequiredError.length > 0, `Missing contactRequiredError for ${lang}`);
    }
  });

  console.log(`\nALL ${passed} GATE 3C TESTS PASSED.`);
}

runGate3CTests();
