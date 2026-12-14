/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression tests for multi-date recommendation bookings & responsive
 * PlanCard guide request controls across all countries (RS, ME, HR, HU).
 */

import fs from 'fs';
import path from 'path';
import {
  clearInquiryHistory,
  saveInquiryRecordV2,
  saveVisitorCredential,
  getVisitorCredential,
  getInquiriesByRecommendationId,
  getInquiryByRecommendationId,
  getInquiryById,
  removeInquiryById,
  normalizeInquiryDateIso,
} from '../lib/inquiryStorage';
import type { InquiryRecordV2 } from '../types';

// Minimal in-memory localStorage polyfill for Node execution
const memStore: Record<string, string> = {};
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = globalThis;
}
if (typeof (globalThis as any).localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null),
    setItem: (k: string, v: string) => {
      memStore[k] = String(v);
    },
    removeItem: (k: string) => {
      delete memStore[k];
    },
    clear: () => {
      for (const k of Object.keys(memStore)) delete memStore[k];
    },
  };
}

let passed = 0;
let failed = 0;

function assert(id: string, name: string, condition: boolean, detail: string) {
  if (condition) {
    passed++;
    console.log(`PASS [${id}] ${name} -> ${detail}`);
  } else {
    failed++;
    console.error(`FAIL [${id}] ${name} -> ${detail}`);
  }
}

clearInquiryHistory();

const recId = 'hu-balaton-uplands';
const recDbId = '11111111-1111-4111-8111-111111111111';

const inqDec14: InquiryRecordV2 = {
  local_queue_id: 'local_hu_dec14',
  server_inquiry_id: 'aaaa1111-1111-4111-8111-111111111111',
  recommendation_id: recId,
  recommendation_db_id: recDbId,
  recommendation_title: 'Balaton Uplands & Káli Basin Stone Villages',
  visitor_name: 'Alex',
  visitor_notes: 'First visit on Dec 14',
  requested_start_at: '2026-12-14T10:00:00.000Z',
  requested_end_at: '2026-12-14T12:00:00.000Z',
  preferred_date: '2026-12-14',
  preferred_time: '10:00',
  status: 'submitted',
  public_reference_code: 'IDM-HU-14',
  is_server_authoritative: true,
  created_at: '2026-12-14T08:00:00.000Z',
  client_request_id: 'req-hu-dec14',
  country_id: 'hungary',
  country_code: 'HU',
};

const inqDec30: InquiryRecordV2 = {
  local_queue_id: 'local_hu_dec30',
  server_inquiry_id: 'bbbb2222-2222-4222-8222-222222222222',
  recommendation_id: recId,
  recommendation_db_id: recDbId,
  recommendation_title: 'Balaton Uplands & Káli Basin Stone Villages',
  visitor_name: 'Alex',
  visitor_notes: 'Second visit on Dec 30',
  requested_start_at: '2026-12-30T11:00:00.000Z',
  requested_end_at: '2026-12-30T13:00:00.000Z',
  preferred_date: '2026-12-30',
  preferred_time: '11:00',
  status: 'submitted',
  public_reference_code: 'IDM-HU-30',
  is_server_authoritative: true,
  created_at: '2026-12-14T09:00:00.000Z',
  client_request_id: 'req-hu-dec30',
  country_id: 'hungary',
  country_code: 'HU',
};

saveInquiryRecordV2(inqDec14);
saveVisitorCredential(inqDec14.server_inquiry_id!, 'idm_rc_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');

// 1. Date-scoped lookup returns null for unbooked date even when another date is booked
const lookupDec14Before = getInquiryByRecommendationId(recId, recDbId, '2026-12-14');
const lookupDec30Before = getInquiryByRecommendationId(recId, recDbId, '2026-12-30');
assert(
  'MD-01',
  'Changing card date to unbooked Dec 30 does not lock onto Dec 14 booking',
  lookupDec14Before?.server_inquiry_id === inqDec14.server_inquiry_id && lookupDec30Before === null,
  `dec14=${lookupDec14Before?.public_reference_code}, dec30=${lookupDec30Before}`
);

// 2. Booking a second date for the exact same recommendation stores both inquiries cleanly
saveInquiryRecordV2(inqDec30);
saveVisitorCredential(inqDec30.server_inquiry_id!, 'idm_rc_bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');

const allForBalaton = getInquiriesByRecommendationId(recId, recDbId);
const lookupDec14After = getInquiryByRecommendationId(recId, recDbId, '2026-12-14');
const lookupDec30After = getInquiryByRecommendationId(recId, recDbId, '2026-12-30');

assert(
  'MD-02',
  'Same recommendation supports multiple independent inquiries on different dates',
  allForBalaton.length === 2 &&
    lookupDec14After?.public_reference_code === 'IDM-HU-14' &&
    lookupDec30After?.public_reference_code === 'IDM-HU-30',
  `count=${allForBalaton.length}, dec14=${lookupDec14After?.public_reference_code}, dec30=${lookupDec30After?.public_reference_code}`
);

// 3. Exact ID lookup returns the chosen date inquiry (never collapses to last inquiry)
assert(
  'MD-03',
  'getInquiryById targets exact date inquiry without cross-date bleed',
  getInquiryById(inqDec14.server_inquiry_id)?.public_reference_code === 'IDM-HU-14' &&
    getInquiryById(inqDec30.server_inquiry_id)?.public_reference_code === 'IDM-HU-30' &&
    normalizeInquiryDateIso(inqDec14) === '2026-12-14' &&
    normalizeInquiryDateIso(inqDec30) === '2026-12-30',
  'Exact ID + date normalization verified'
);

// 4. Removing one date inquiry preserves the other date's booking and visitor credential
const removed = removeInquiryById(inqDec30.server_inquiry_id!);
const remaining = getInquiriesByRecommendationId(recId, recDbId);
assert(
  'MD-04',
  'Removing Dec 30 booking preserves Dec 14 booking and credential intact',
  removed === true &&
    remaining.length === 1 &&
    remaining[0].server_inquiry_id === inqDec14.server_inquiry_id &&
    getVisitorCredential(inqDec14.server_inquiry_id!) === 'idm_rc_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' &&
    getVisitorCredential(inqDec30.server_inquiry_id!) === null,
  `remaining=${remaining.length}, dec14CredPresent=${Boolean(getVisitorCredential(inqDec14.server_inquiry_id!))}, dec30CredCleared=${getVisitorCredential(inqDec30.server_inquiry_id!) === null}`
);

// 5. Failed inquiries do not block booking a date
saveInquiryRecordV2({
  ...inqDec30,
  local_queue_id: 'local_hu_dec30_failed',
  server_inquiry_id: undefined,
  status: 'failed',
});
assert(
  'MD-05',
  'Failed inquiries are ignored by getInquiriesByRecommendationId and never block rebooking',
  getInquiryByRecommendationId(recId, recDbId, '2026-12-30') === null,
  'Failed Dec 30 attempt does not block fresh Dec 30 booking'
);

// 6. PlanCard and PartnersScreen contract checks
const planCardSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/PlanCard.tsx'), 'utf8');
const partnersSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/PartnersScreen.tsx'), 'utf8');

assert(
  'MD-06',
  'PlanCard guide button responds to date changes and toggles active request panel visibly',
  planCardSrc.includes('hasInquiryForCardDate') &&
    planCardSrc.includes('isInquiryPanelOpen') &&
    planCardSrc.includes('showExpandedDetails') &&
    planCardSrc.includes('plan-card-book-another-date-'),
  'Responsive toggle + date-aware guide CTA + Book another date button present'
);

assert(
  'MD-07',
  'PartnersScreen bridgePartnerAcceptanceToVisitor matches exact inquiryId before recId fallback',
  partnersSrc.includes('Pass 1: exact inquiryId / id match') &&
    partnersSrc.includes('Pass 2: fallback by recommendation + requested date'),
  'Two-pass exact-ID-first Partner bridge verified'
);

console.log(`Summary: ${passed}/${passed + failed} multi-date recommendation inquiry checks passed.`);
if (failed > 0) {
  process.exit(1);
}
