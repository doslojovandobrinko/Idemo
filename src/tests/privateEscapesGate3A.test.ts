/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES GATE 3A BACKEND & CONFIDENTIALITY VERIFICATION SUITE
 *
 * Executes real runtime checks against:
 *   1. Exact BigInt unrounded 20%–80% discount boundary enforcement (rejects 19.99% & 80.01%),
 *      downward integer floor rounding, and large-currency overflow safety (HUF/RSD/EUR).
 *   2. Offer payload validation (day spa duration rules, comparability attestation, ignores client discount).
 *   3. Duplicate offer contract (new unpublished draft, cleared approval & review audit).
 *   4. Commercial accuracy inquiry validation (dates, overnight exact nights, day-spa same-day,
 *      weekdays_only, weekends_only, adults & children occupancy bounds).
 *   5. Stage 1 public projection allow-list (strictly zero forbidden keys).
 *   6. Stage 1/2/3/4 disclosure boundary enforcement & direct-introduction handoff terminology.
 *   7. Hospitality profile draft sanitization (max 4 photos, partner-prefix path confinement, https URLs).
 *   8. Static contract verification of SQL migration, rollback script, Edge Functions,
 *      zero overload to public.create_public_inquiry, and untouched public/sw.js protection.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {
  FORBIDDEN_PUBLIC_KEYS,
  PRIVATE_ESCAPE_HANDOFF_MESSAGE,
  buildDuplicatedDraftPayload,
  computeExactPrivateEscapeDiscount,
  deriveOfferDisplayState,
  projectPrivateEscapeVisitorDisclosure,
  projectPublicPrivateEscapeCard,
  sanitizeHospitalityProfileDraft,
  validatePrivateEscapeInquiryWindow,
  validatePrivateEscapeOfferInput,
} from '../../supabase/functions/private_escapes/commercial.ts';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

let passed = 0;
function test(id: string, name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS [${id}] ${name}`);
}

// -----------------------------------------------------------------------------
// 1. EXACT UNROUNDED 20%–80% DISCOUNT ARITHMETIC & OVERFLOW PROTECTION
// -----------------------------------------------------------------------------

test('PE-01', 'Exact 20.00% and 80.00% boundaries pass with exact integer floor', () => {
  const min20 = computeExactPrivateEscapeDiscount(10000, 8000);
  assert.equal(min20.ok, true);
  if (min20.ok) {
    assert.equal(min20.discountPercentFloored, 20);
    assert.equal(min20.monetarySavingMinor, 2000);
  }

  const max80 = computeExactPrivateEscapeDiscount(10000, 2000);
  assert.equal(max80.ok, true);
  if (max80.ok) {
    assert.equal(max80.discountPercentFloored, 80);
    assert.equal(max80.monetarySavingMinor, 8000);
  }
});

test('PE-02', 'Rejects 19.99% (<20%) and 80.01% (>80%) based on ACTUAL UNROUNDED discount', () => {
  // 19.99% actual unrounded discount -> MUST reject
  const below20 = computeExactPrivateEscapeDiscount(10000, 8001);
  assert.equal(below20.ok, false);
  if (!below20.ok) assert.equal(below20.code, 'DISCOUNT_BELOW_MINIMUM');

  // 80.01% actual unrounded discount -> FLOOR would be 80%, MUST STILL REJECT!
  const above80 = computeExactPrivateEscapeDiscount(10000, 1999);
  assert.equal(above80.ok, false);
  if (!above80.ok) assert.equal(above80.code, 'DISCOUNT_ABOVE_MAXIMUM');
});

test('PE-03', 'Displayed discount always rounds DOWN (never overstates savings)', () => {
  // (39900 - 24000) / 39900 = 39.8496...% -> MUST display 39%, never 40%
  const res1 = computeExactPrivateEscapeDiscount(39900, 24000);
  assert.equal(res1.ok, true);
  if (res1.ok) assert.equal(res1.discountPercentFloored, 39);

  // (50000 - 30000) / 50000 = 40.00% -> 40%
  const res2 = computeExactPrivateEscapeDiscount(50000, 30000);
  assert.equal(res2.ok, true);
  if (res2.ok) assert.equal(res2.discountPercentFloored, 40);
});

test('PE-04', 'Overflow-safe BigInt arithmetic handles large HUF/RSD minor units accurately', () => {
  // 50,000,000,000 minor units (500M major currency units) -> zero overflow
  const huge = computeExactPrivateEscapeDiscount(50_000_000_000, 30_000_000_000);
  assert.equal(huge.ok, true);
  if (huge.ok) {
    assert.equal(huge.discountPercentFloored, 40);
    assert.equal(huge.monetarySavingMinor, 20_000_000_000);
  }

  // Above hard sanity cap -> rejected cleanly
  const overCap = computeExactPrivateEscapeDiscount(200_000_000_000, 100_000_000_000);
  assert.equal(overCap.ok, false);
  if (!overCap.ok) assert.equal(overCap.code, 'PRICE_OUT_OF_BOUNDS');
});

// -----------------------------------------------------------------------------
// 2. PARTNER OFFER VALIDATION, DAY-SPA RULES & DUPLICATE OFFER CONTRACT
// -----------------------------------------------------------------------------

const validOvernightOfferInput = {
  region_code: 'rs_northern_serbia',
  experience_category: 'thermal_wellness',
  duration_nights: 2,
  occupancy_adults: 2,
  occupancy_children: 0,
  board_basis: 'half_board',
  inclusions: ['unlimited_thermal_spa', 'late_checkout'],
  stay_window_start: '2026-05-01',
  stay_window_end: '2026-06-30',
  availability_pattern: 'selected_dates',
  currency_code: 'EUR',
  regular_price_minor: 50000,
  preferential_price_minor: 30000,
  discount_percent: 75, // Malicious client attempt to inflate discount — MUST BE IGNORED
  mandatory_charges_summary: 'Local tourist tax EUR 1.60 per person per night payable at hotel.',
  cancellation_conditions: 'Free cancellation up to 7 days prior to arrival.',
  reference_price_basis: 'Direct hotel website flexible half-board deluxe package for May–June 2026.',
  comparable_conditions_attested: true,
  internal_hotel_ref: 'IDM-THRM-40',
  publication_start_at: '2026-04-01T00:00:00Z',
  publication_end_at: '2026-06-25T23:59:59Z',
};

test('PE-05', 'Offer validation ignores client-inflated discount_percent and enforces attestation', () => {
  const valid = validatePrivateEscapeOfferInput(validOvernightOfferInput);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.computedDiscountPercent, 40);
    assert.equal('discount_percent' in valid.payload, false);
  }

  const missingAttestation = validatePrivateEscapeOfferInput({
    ...validOvernightOfferInput,
    comparable_conditions_attested: false,
  });
  assert.equal(missingAttestation.ok, false);
});

test('PE-06', 'Standalone premium day spas (duration_nights = 0) require access duration and label', () => {
  const missingSpaDur = validatePrivateEscapeOfferInput({
    ...validOvernightOfferInput,
    experience_category: 'day_spa_escape',
    duration_nights: 0,
    board_basis: 'day_pass',
  });
  assert.equal(missingSpaDur.ok, false);
  if (!missingSpaDur.ok) assert.equal(missingSpaDur.code, 'DAY_SPA_DURATION_REQUIRED');

  const validDaySpa = validatePrivateEscapeOfferInput({
    ...validOvernightOfferInput,
    experience_category: 'day_spa_escape',
    duration_nights: 0,
    day_spa_access_duration_minutes: 360,
    day_spa_access_label: '6-hour thermal sanctuary access',
    board_basis: 'day_pass',
  });
  assert.equal(validDaySpa.ok, true);
});

test('PE-07', 'Duplicate offer creates unpublished draft with new public_code and cleared approval state', () => {
  const approvedSource = {
    id: '11111111-1111-4111-8111-111111111111',
    partner_id: '22222222-2222-4222-8222-222222222222',
    country_code: 'RS',
    public_code: 'PE-RS-ORIG01',
    status: 'approved',
    pricing_credibility_verified: true,
    reviewed_by: '33333333-3333-4333-8333-333333333333',
    reviewed_at: '2026-04-02T10:00:00Z',
    review_notes: 'Verified against official hotel website',
    ...validOvernightOfferInput,
  };

  const dup = buildDuplicatedDraftPayload(approvedSource, 'PE-RS-NEW999');
  assert.equal(dup.public_code, 'PE-RS-NEW999');
  assert.equal(dup.status, 'draft');
  assert.equal(dup.pricing_credibility_verified, false);
  assert.equal(dup.reviewed_by, null);
  assert.equal(dup.reviewed_at, null);
  assert.equal(dup.review_notes, null);
  assert.equal(dup.duplicated_from_offer_id, approvedSource.id);
  assert.equal('id' in dup, false);
});

// -----------------------------------------------------------------------------
// 3. COMMERCIAL ACCURACY — DATES, DURATION, AVAILABILITY & OCCUPANCY
// -----------------------------------------------------------------------------

test('PE-08', 'Overnight inquiry validates exact nights, stay window, weekday/weekend rules & occupancy', () => {
  const offer = {
    duration_nights: 2,
    occupancy_adults: 2,
    occupancy_children: 1,
    stay_window_start: '2026-05-01',
    stay_window_end: '2026-06-30',
    availability_pattern: 'weekdays_only',
  };

  // Mon 2026-05-04 to Wed 2026-05-06 -> Mon & Tue nights (valid weekdays)
  const okRes = validatePrivateEscapeInquiryWindow({
    offer,
    requestedStartIso: '2026-05-04T14:00:00Z',
    requestedEndIso: '2026-05-06T11:00:00Z',
    requestedAdults: 2,
    requestedChildren: 1,
    todayUtcDate: '2026-04-20',
  });
  assert.equal(okRes.ok, true);

  // Wrong duration (3 nights instead of 2)
  const wrongNights = validatePrivateEscapeInquiryWindow({
    offer,
    requestedStartIso: '2026-05-04T14:00:00Z',
    requestedEndIso: '2026-05-07T11:00:00Z',
    requestedAdults: 2,
    requestedChildren: 0,
    todayUtcDate: '2026-04-20',
  });
  assert.equal(wrongNights.ok, false);
  if (!wrongNights.ok) assert.equal(wrongNights.code, 'DURATION_MISMATCH');

  // Fri 2026-05-08 to Sun 2026-05-10 includes Saturday night -> violates weekdays_only
  const weekendViol = validatePrivateEscapeInquiryWindow({
    offer,
    requestedStartIso: '2026-05-08T14:00:00Z',
    requestedEndIso: '2026-05-10T11:00:00Z',
    requestedAdults: 2,
    requestedChildren: 0,
    todayUtcDate: '2026-04-20',
  });
  assert.equal(weekendViol.ok, false);
  if (!weekendViol.ok) assert.equal(weekendViol.code, 'WEEKDAYS_ONLY');

  // Occupancy exceeded (3 adults when max is 2)
  const tooManyAdults = validatePrivateEscapeInquiryWindow({
    offer,
    requestedStartIso: '2026-05-04T14:00:00Z',
    requestedEndIso: '2026-05-06T11:00:00Z',
    requestedAdults: 3,
    requestedChildren: 0,
    todayUtcDate: '2026-04-20',
  });
  assert.equal(tooManyAdults.ok, false);
  if (!tooManyAdults.ok) assert.equal(tooManyAdults.code, 'ADULTS_EXCEED_OCCUPANCY');
});

test('PE-09', 'Day-spa inquiry enforces same-day visit and weekend restriction', () => {
  const spaOffer = {
    duration_nights: 0,
    occupancy_adults: 2,
    occupancy_children: 0,
    stay_window_start: '2026-05-01',
    stay_window_end: '2026-06-30',
    availability_pattern: 'weekends_only',
  };

  // Sat 2026-05-09 same day -> valid
  const okSpa = validatePrivateEscapeInquiryWindow({
    offer: spaOffer,
    requestedStartIso: '2026-05-09T10:00:00Z',
    requestedEndIso: '2026-05-09T16:00:00Z',
    requestedAdults: 2,
    requestedChildren: 0,
    todayUtcDate: '2026-04-20',
  });
  assert.equal(okSpa.ok, true);

  // Multi-day span on day spa -> rejected
  const multiDay = validatePrivateEscapeInquiryWindow({
    offer: spaOffer,
    requestedStartIso: '2026-05-09T10:00:00Z',
    requestedEndIso: '2026-05-10T16:00:00Z',
    requestedAdults: 2,
    requestedChildren: 0,
    todayUtcDate: '2026-04-20',
  });
  assert.equal(multiDay.ok, false);
  if (!multiDay.ok) assert.equal(multiDay.code, 'DAY_SPA_MUST_BE_SAME_DAY');

  // Mon 2026-05-11 -> violates weekends_only
  const weekdaySpa = validatePrivateEscapeInquiryWindow({
    offer: spaOffer,
    requestedStartIso: '2026-05-11T10:00:00Z',
    requestedEndIso: '2026-05-11T16:00:00Z',
    requestedAdults: 2,
    requestedChildren: 0,
    todayUtcDate: '2026-04-20',
  });
  assert.equal(weekdaySpa.ok, false);
  if (!weekdaySpa.ok) assert.equal(weekdaySpa.code, 'WEEKENDS_ONLY');
});

// -----------------------------------------------------------------------------
// 4. CONFIDENTIALITY — STAGE 1 PUBLIC PROJECTION & 4-STAGE DISCLOSURE GATE
// -----------------------------------------------------------------------------

test('PE-10', 'Stage 1 public card projection strips ALL forbidden confidential & pricing fields', () => {
  const fullDbRow = {
    id: '11111111-1111-4111-8111-111111111111',
    public_code: 'PE-RS-4821AA',
    partner_id: '22222222-2222-4222-8222-222222222222',
    partner_name: 'Fruške Terme Secret Luxury Resort',
    country_code: 'RS',
    region_code: 'rs_northern_serbia',
    experience_category: 'thermal_wellness',
    discount_percent: 40,
    duration_nights: 2,
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'half_board',
    inclusions: ['unlimited_thermal_spa'],
    stay_window_start: '2026-05-01',
    stay_window_end: '2026-06-30',
    availability_pattern: 'selected_dates',
    currency_code: 'EUR',
    regular_price_minor: 50000,
    preferential_price_minor: 30000,
    monetary_saving_minor: 20000,
    mandatory_charges_summary: 'Tourist tax EUR 1.60',
    cancellation_conditions: 'Free up to 7 days',
    reference_price_basis: 'Official hotel website',
    internal_hotel_ref: 'CONFIDENTIAL-RATE-40',
    property_photo_paths: ['22222222-2222-4222-8222-222222222222/hospitality/01.webp'],
    reservation_email: 'vip@secret.example',
    reservation_phone: '+38111123456',
    official_website: 'https://secret.example',
    latitude: 45.1234,
    longitude: 19.8765,
    address: 'Secret Street 1',
  };

  const publicCard = projectPublicPrivateEscapeCard(fullDbRow);
  const serialized = JSON.stringify(publicCard);

  for (const key of FORBIDDEN_PUBLIC_KEYS) {
    assert.equal(key in publicCard, false, `Forbidden key leaked into public card: ${key}`);
  }
  assert.equal(serialized.includes('Fruške Terme'), false);
  assert.equal(serialized.includes('CONFIDENTIAL-RATE-40'), false);
  assert.equal(serialized.includes('50000'), false);
  assert.equal(serialized.includes('30000'), false);
  assert.equal(publicCard.discount_percent, 40);
});

test('PE-11', 'Stage 1/2 locked, Stage 3 reveals identity+pricing only, Stage 4 releases contact+ref+exact notice', () => {
  const immutableSnapshot = {
    public_code: 'PE-RS-4821AA',
    country_code: 'RS',
    region_code: 'rs_northern_serbia',
    experience_category: 'thermal_wellness',
    duration_nights: 2,
    day_spa_access_duration_minutes: null,
    day_spa_access_label: null,
    requested_adults: 2,
    requested_children: 0,
    board_basis: 'half_board',
    inclusions: ['unlimited_thermal_spa'],
    currency_code: 'EUR',
    regular_price_minor: 50000,
    preferential_price_minor: 30000,
    monetary_saving_minor: 20000,
    discount_percent: 40,
    mandatory_charges_summary: 'Local tourist tax EUR 1.60/person/night',
    cancellation_conditions: 'Free cancellation up to 7 days before arrival',
    property_name_snapshot: 'Grand Thermal Sanctuary',
    property_intro_snapshot: 'An understated thermal sanctuary framed by oak forests.',
    hospitality_profile_snapshot: {
      property_category: 'thermal_resort',
      star_classification: '5_star',
      accommodation_categories: ['Thermal Suite'],
      facilities: ['thermal_pool', 'spa_center'],
    },
    internal_hotel_ref: 'IDM-PRIV-40',
    reservation_phone_snapshot: '+38111999888',
    reservation_email_snapshot: 'reservations@sanctuary.example',
    official_website_snapshot: 'https://sanctuary.example',
    reservation_instructions_snapshot: 'Quote code IDM-PRIV-40 when contacting Reservations.',
    snapshot_captured_at: '2026-04-15T12:00:00Z',
  };

  // Stage 2 (matching / offered) -> strictly locked
  const stage2 = projectPrivateEscapeVisitorDisclosure({
    inquiryStatus: 'matching',
    matchStatus: 'offered',
    snapshot: immutableSnapshot,
    signedPropertyPhotos: ['https://signed.example/1'],
  });
  assert.equal(stage2.disclosure_stage, 'locked_pre_response');
  assert.equal(stage2.introduction_available, false);
  assert.equal('partner_name' in stage2, false);
  assert.equal('offer_terms' in stage2, false);

  // Stage 3 (awaiting_visitor / responded) -> identity + photos + pricing, NO contact/ref!
  const stage3 = projectPrivateEscapeVisitorDisclosure({
    inquiryStatus: 'awaiting_visitor',
    matchStatus: 'responded',
    snapshot: immutableSnapshot,
    signedPropertyPhotos: ['https://signed.example/1', 'https://signed.example/2'],
  });
  assert.equal(stage3.disclosure_stage, 'stage_3_proposal');
  assert.equal(stage3.partner_name, 'Grand Thermal Sanctuary');
  assert.equal((stage3.offer_terms as any).regular_price_minor, 50000);
  assert.equal((stage3.offer_terms as any).preferential_price_minor, 30000);
  assert.equal((stage3.offer_terms as any).monetary_saving_minor, 20000);
  assert.equal(stage3.contact_phone, null);
  assert.equal(stage3.contact_email, null);
  assert.equal(stage3.official_website, null);
  assert.equal(stage3.reservation_instructions, null);
  assert.equal(stage3.confidential_reference, null);

  // Stage 4 (confirmed / selected) -> releases direct contact, website, instructions, ref & exact notice
  const stage4 = projectPrivateEscapeVisitorDisclosure({
    inquiryStatus: 'confirmed',
    matchStatus: 'selected',
    snapshot: immutableSnapshot,
    signedPropertyPhotos: ['https://signed.example/1'],
  });
  assert.equal(stage4.disclosure_stage, 'stage_4_confirmed');
  assert.equal(stage4.contact_phone, '+38111999888');
  assert.equal(stage4.contact_email, 'reservations@sanctuary.example');
  assert.equal(stage4.official_website, 'https://sanctuary.example');
  assert.equal(stage4.confidential_reference, 'IDM-PRIV-40');
  assert.equal(stage4.confirmation_type, 'direct_property_introduction');
  assert.equal(stage4.handoff_notice, PRIVATE_ESCAPE_HANDOFF_MESSAGE);
});

test('PE-12', 'Hospitality profile draft sanitization enforces max 4 photos & partner folder confinement', () => {
  const partnerId = '22222222-2222-4222-8222-222222222222';
  const tooMany = sanitizeHospitalityProfileDraft(
    {
      property_category: 'luxury_hotel',
      property_photo_paths: [
        `${partnerId}/hospitality/1.webp`,
        `${partnerId}/hospitality/2.webp`,
        `${partnerId}/hospitality/3.webp`,
        `${partnerId}/hospitality/4.webp`,
        `${partnerId}/hospitality/5.webp`,
      ],
    },
    partnerId
  );
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.code, 'TOO_MANY_PROPERTY_PHOTOS');

  const pathTraversal = sanitizeHospitalityProfileDraft(
    {
      property_category: 'luxury_hotel',
      property_photo_paths: [`${partnerId}/hospitality/../other/1.webp`],
    },
    partnerId
  );
  assert.equal(pathTraversal.ok, false);

  const badUrl = sanitizeHospitalityProfileDraft(
    {
      property_category: 'luxury_hotel',
      official_website: 'javascript:alert(1)',
    },
    partnerId
  );
  assert.equal(badUrl.ok, false);
});

test('PE-13', 'Zero-cron server-side derived display states transition accurately by timestamp', () => {
  const now = Date.parse('2026-05-15T12:00:00Z');
  assert.equal(deriveOfferDisplayState('approved', '2026-06-01T00:00:00Z', '2026-06-30T00:00:00Z', now), 'scheduled');
  assert.equal(deriveOfferDisplayState('approved', '2026-05-01T00:00:00Z', '2026-06-30T00:00:00Z', now), 'active');
  assert.equal(deriveOfferDisplayState('approved', '2026-04-01T00:00:00Z', '2026-05-15T12:00:00Z', now), 'expired');
  assert.equal(deriveOfferDisplayState('paused', '2026-05-01T00:00:00Z', '2026-06-30T00:00:00Z', now), 'paused');
});

// -----------------------------------------------------------------------------
// 5. STATIC CONTRACT VERIFICATION OF MIGRATION, ROLLBACK, EDGE FUNCTIONS & SW
// -----------------------------------------------------------------------------

test('PE-14', 'Migration enforces 20%–80% unrounded NUMERIC check, immutable snapshot trigger, ON DELETE RESTRICT, and zero overload on create_public_inquiry', () => {
  const sql = read('supabase/migrations/20261221000000_private_escapes_foundation.sql');
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS private_escapes_enabled BOOLEAN NOT NULL DEFAULT FALSE'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS can_publish_private_escapes BOOLEAN NOT NULL DEFAULT FALSE'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS hospitality_profile_draft JSONB DEFAULT NULL'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS hospitality_profile_published JSONB DEFAULT NULL'));
  assert.ok(sql.includes('REFERENCES public.private_escape_offers(id) ON DELETE RESTRICT'));
  assert.ok(sql.includes('peo_unrounded_discount_range_chk'));
  assert.ok(sql.includes('CHECK (discount_percent BETWEEN 20 AND 80)'));
  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.inquiry_private_escape_snapshots'));
  assert.ok(sql.includes('BEFORE UPDATE OR DELETE ON public.inquiry_private_escape_snapshots'));
  assert.ok(sql.includes("'private_escapes_partner_sla_hours',\n  '12'"));
  assert.ok(sql.includes('CREATE OR REPLACE FUNCTION public.create_private_escape_inquiry'));
  assert.equal(
    sql.includes('CREATE OR REPLACE FUNCTION public.create_public_inquiry'),
    false,
    'public.create_public_inquiry must remain 100% untouched to avoid overload ambiguity'
  );
  assert.ok(sql.includes("inquiry_domain = 'tour'"));
  assert.ok(sql.includes("inquiry_domain = 'made_in_serbia'"));
  assert.ok(sql.includes("inquiry_domain = 'partner_privilege'"));
  assert.ok(sql.includes("inquiry_domain = 'personal_request'"));
  assert.ok(sql.includes("inquiry_domain = 'private_escape'"));
  assert.ok(sql.includes(PRIVATE_ESCAPE_HANDOFF_MESSAGE));
});

test('PE-15', 'Edge Functions enforce anonymity, snapshot reads, draft/published split, and untouched protected public/sw.js', () => {
  const createFn = read('supabase/functions/create_public_inquiry/index.ts');
  assert.ok(createFn.includes('supabase.rpc("create_private_escape_inquiry"'));
  assert.ok(createFn.includes('delete (sanitizedPeResponse as Record<string, unknown>).first_partner_id'));
  assert.ok(createFn.includes('delete (sanitizedPeResponse as Record<string, unknown>).partner_id'));

  const visitorFn = read('supabase/functions/visitor_resolution/index.ts');
  assert.ok(visitorFn.includes('.from("inquiry_private_escape_snapshots")'));
  assert.ok(visitorFn.includes(PRIVATE_ESCAPE_HANDOFF_MESSAGE));

  const partnerFn = read('supabase/functions/partner_resolution/index.ts');
  assert.ok(partnerFn.includes('upsertPayload.hospitality_profile_draft ='));
  assert.equal(
    partnerFn.includes('upsertPayload.hospitality_profile_published ='),
    false,
    'Partner draft endpoint must NEVER write directly to hospitality_profile_published'
  );

  // Verify public/sw.js remained 100% byte-identical to restored v9 baseline
  const swBytes = fs.readFileSync(path.join(root, 'public/sw.js'));
  const swSha256 = crypto.createHash('sha256').update(swBytes).digest('hex');
  assert.equal(
    swSha256,
    '05d3c1ce052a89897051ab3f22c0c16a7b00a9c61a0dc2edbfdba451f56b3aa7',
    'public/sw.js MUST remain completely untouched during Gate 3A'
  );
});

test('PE-16', 'Rollback script contains live-data guard and restores pre-Private-Escapes constraints cleanly', () => {
  const rb = read('supabase/migrations/rollbacks/20261221000000_private_escapes_foundation_rollback.sql');
  assert.ok(rb.includes('ROLLBACK_BLOCKED'));
  assert.ok(rb.includes('DROP FUNCTION IF EXISTS public.create_private_escape_inquiry'));
  assert.ok(rb.includes('DROP TABLE IF EXISTS public.inquiry_private_escape_snapshots'));
  assert.ok(rb.includes('DROP TABLE IF EXISTS public.private_escape_offers'));
  assert.ok(rb.includes('DROP COLUMN IF EXISTS private_escapes_enabled'));
});

console.log(`\nALL ${passed} PRIVATE ESCAPES GATE 3A TESTS PASSED.`);
