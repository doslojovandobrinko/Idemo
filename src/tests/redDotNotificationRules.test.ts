/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression Test Suite: Strict Red Dot Notification Rules Across All Countries
 *
 * Verifies the IDEMO Red Dot Invariant across Serbia, Montenegro, Croatia, and Hungary:
 * 1. Visitor Red Dot (PLANNER) appears ONLY when the visitor receives an unread active offer
 *    from a partner for the CURRENTLY SELECTED COUNTRY.
 * 2. Partner Red Dot (PARTNERS) appears ONLY when an AUTHENTICATED partner receives an
 *    unseen visitor inquiry (or unacknowledged traveler confirmation of an inquiry) for
 *    the CURRENTLY SELECTED COUNTRY.
 * 3. Neither red dot leaks across countries (e.g., Serbia -> Hungary/Montenegro/Croatia).
 * 4. Logged-out visitors NEVER see the Partner Red Dot.
 * 5. Non-inquiry admin messages NEVER trigger the Partner Red Dot.
 */

import { safeStorage } from '../lib/safeStorage';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';
import {
  checkHasUnreadProposals,
  getUnreadProposalsCount,
  markProposalAsSeen,
} from '../lib/inquiryStorage';
import {
  checkAnyPartnerUnseenBadge,
  markPartnerInquiriesAsSeen,
} from '../lib/partnerBadgeStorage';
import {
  inferCountryFromInquiry,
  isInquiryForCountry,
} from '../lib/destinationIsolation';
import type { CountryId } from '../config/countries';

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail?: string): void {
  if (condition) {
    passed++;
    console.log(`PASS: ${label}`);
  } else {
    failed++;
    console.error(`FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

const ALL_COUNTRIES: CountryId[] = ['serbia', 'montenegro', 'croatia', 'hungary'];

function resetAll(): void {
  partnerSessionStorage.clearPartnerSession();
  safeStorage.clear();
}

// ---------------------------------------------------------------------------
// 1. Clean slate: zero red dots in every country
// ---------------------------------------------------------------------------
resetAll();
for (const c of ALL_COUNTRIES) {
  assert(checkHasUnreadProposals(c) === false, `Clean slate: Visitor red dot OFF in ${c}`);
  assert(checkAnyPartnerUnseenBadge(c) === false, `Clean slate: Partner red dot OFF in ${c}`);
}

// ---------------------------------------------------------------------------
// 2. Serbia visitor offer MUST NOT trigger Visitor red dot in HU / ME / HR
//    AND MUST NOT trigger Partner red dot anywhere when no partner is logged in
// ---------------------------------------------------------------------------
resetAll();
safeStorage.setItem(
  'idemo_inquiries_v2',
  JSON.stringify([
    {
      local_queue_id: 'loc_rs_1',
      server_inquiry_id: '11111111-1111-4111-8111-111111111111',
      recommendation_id: '12',
      recommendation_title: 'Banjska Stena',
      visitor_name: 'Ana',
      visitor_notes: 'Morning trip',
      requested_start_at: new Date().toISOString(),
      requested_end_at: new Date().toISOString(),
      preferred_date: '2026-12-20',
      preferred_time: '09:00',
      status: 'submitted',
      is_server_authoritative: true,
      created_at: new Date().toISOString(),
      client_request_id: 'req_rs_1',
      cached_proposal: {
        schema_version: 1,
        match_id: 'match_rs_1',
        response_id: 'resp_rs_1',
        response_type: 'accept_as_requested',
        message: 'Ready to guide you at Banjska Stena!',
        visitor_read_at: null,
        cached_at: Date.now(),
      },
    },
  ])
);

assert(checkHasUnreadProposals('serbia') === true, 'Serbia unread partner offer lights Visitor red dot in Serbia');
assert(getUnreadProposalsCount('serbia') === 1, 'Serbia unread offer count === 1');
assert(checkHasUnreadProposals('hungary') === false, 'Serbia offer NEVER lights Visitor red dot in Hungary');
assert(checkHasUnreadProposals('montenegro') === false, 'Serbia offer NEVER lights Visitor red dot in Montenegro');
assert(checkHasUnreadProposals('croatia') === false, 'Serbia offer NEVER lights Visitor red dot in Croatia');

// Without an active partner session, Partner red dot is OFF in all 4 countries
for (const c of ALL_COUNTRIES) {
  assert(checkAnyPartnerUnseenBadge(c) === false, `Logged-out visitor NEVER sees Partner red dot in ${c}`);
}

// ---------------------------------------------------------------------------
// 3. Each country's visitor offer lights ONLY that country's Visitor red dot
// ---------------------------------------------------------------------------
const countrySamples: Array<{ country: CountryId; code: 'RS' | 'ME' | 'HR' | 'HU'; recId: string; title: string }> = [
  { country: 'serbia', code: 'RS', recId: '12', title: 'Banjska Stena' },
  { country: 'montenegro', code: 'ME', recId: 'me-boka-01', title: 'Kotor Old Town & Bay' },
  { country: 'croatia', code: 'HR', recId: 'hr-dubrovnik-01', title: 'Dubrovnik City Walls' },
  { country: 'hungary', code: 'HU', recId: 'hu-balaton-01', title: 'Balaton Uplands & Káli Basin' },
];

for (const sample of countrySamples) {
  resetAll();
  safeStorage.setItem(
    'idemo_inquiries_v2',
    JSON.stringify([
      {
        local_queue_id: `loc_${sample.country}`,
        server_inquiry_id: `srv_${sample.country}`,
        recommendation_id: sample.recId,
        recommendation_title: sample.title,
        country_id: sample.country,
        country_code: sample.code,
        status: 'submitted',
        cached_proposal: {
          schema_version: 1,
          match_id: `m_${sample.country}`,
          response_id: `r_${sample.country}`,
          response_type: 'accept_as_requested',
          message: 'Welcome!',
          visitor_read_at: null,
          cached_at: Date.now(),
        },
      },
    ])
  );

  for (const checkCountry of ALL_COUNTRIES) {
    const expected = checkCountry === sample.country;
    assert(
      checkHasUnreadProposals(checkCountry) === expected,
      `Offer for ${sample.country} -> Visitor red dot in ${checkCountry} is ${expected}`
    );
  }

  // Marking offer seen clears Visitor red dot
  markProposalAsSeen(`srv_${sample.country}`, `m_${sample.country}_r_${sample.country}`);
  assert(checkHasUnreadProposals(sample.country) === false, `Marking offer seen clears Visitor red dot in ${sample.country}`);
}

// ---------------------------------------------------------------------------
// 4. Visitor inquiry WITHOUT partner offer NEVER lights Visitor red dot
// ---------------------------------------------------------------------------
resetAll();
safeStorage.setItem(
  'idemo_inquiries_v2',
  JSON.stringify([
    {
      local_queue_id: 'loc_hu_no_offer',
      server_inquiry_id: 'srv_hu_no_offer',
      recommendation_id: 'hu-balaton-01',
      recommendation_title: 'Balaton Uplands & Káli Basin',
      country_id: 'hungary',
      country_code: 'HU',
      status: 'submitted',
      cached_proposal: null,
    },
  ])
);
assert(checkHasUnreadProposals('hungary') === false, 'Submitted inquiry with NO partner offer NEVER lights Visitor red dot');

// ---------------------------------------------------------------------------
// 5. Partner red dot: ONLY when logged in as partner + incoming inquiry in active country
// ---------------------------------------------------------------------------
resetAll();
safeStorage.setItem(
  'idemo_portal_inquiries',
  JSON.stringify([
    {
      id: 'inq_rs_only',
      inquiryId: 'inq_rs_only',
      recId: '12',
      recTitle: 'Banjska Stena',
      partnerId: 'partner-001',
      status: 'Active',
      matchStatus: 'dispatched',
    },
  ])
);

// Logged out -> OFF everywhere (fixes Hungary false red dot when not logged in)
for (const c of ALL_COUNTRIES) {
  assert(checkAnyPartnerUnseenBadge(c) === false, `Logged-out: portal inquiry in Serbia does NOT light Partner red dot in ${c}`);
}

// Logged in as partner-001 -> ON ONLY in Serbia, OFF in HU / ME / HR
partnerSessionStorage.savePartnerSession({
  sessionToken: 'tok_1',
  partnerId: 'partner-001',
  publicCode: 'P001',
  name: 'Partner 001',
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
  createdAt: new Date().toISOString(),
});
assert(checkAnyPartnerUnseenBadge('serbia') === true, 'Logged-in partner sees Partner red dot in Serbia for Serbia inquiry');
assert(checkAnyPartnerUnseenBadge('hungary') === false, 'Logged-in partner does NOT see Serbia inquiry red dot in Hungary');
assert(checkAnyPartnerUnseenBadge('montenegro') === false, 'Logged-in partner does NOT see Serbia inquiry red dot in Montenegro');
assert(checkAnyPartnerUnseenBadge('croatia') === false, 'Logged-in partner does NOT see Serbia inquiry red dot in Croatia');

// Mark Serbia inquiry seen -> OFF in Serbia too
markPartnerInquiriesAsSeen(['inq_rs_only']);
assert(checkAnyPartnerUnseenBadge('serbia') === false, 'Marking Serbia inquiry seen clears Partner red dot');

// Non-inquiry admin message MUST NOT trigger Partner red dot
safeStorage.setItem(
  'idemo_partner_portal_messages_v1',
  JSON.stringify({
    'partner-001': [{ id: 'msg_1', sender: 'Admin', text: 'System notice' }],
  })
);
for (const c of ALL_COUNTRIES) {
  assert(checkAnyPartnerUnseenBadge(c) === false, `Non-inquiry admin message NEVER triggers Partner red dot in ${c}`);
}

// Incoming Hungarian inquiry for logged-in partner lights Partner red dot ONLY in Hungary
safeStorage.setItem(
  'idemo_portal_inquiries',
  JSON.stringify([
    {
      id: 'inq_hu_1',
      inquiryId: 'inq_hu_1',
      recId: 'hu-balaton-01',
      recTitle: 'Balaton Uplands & Káli Basin',
      country_id: 'hungary',
      country_code: 'HU',
      partnerId: 'partner-001',
      status: 'Active',
      matchStatus: 'dispatched',
    },
  ])
);
assert(checkAnyPartnerUnseenBadge('hungary') === true, 'Hungarian inquiry lights Partner red dot in Hungary');
assert(checkAnyPartnerUnseenBadge('serbia') === false, 'Hungarian inquiry NEVER lights Partner red dot in Serbia');
assert(checkAnyPartnerUnseenBadge('montenegro') === false, 'Hungarian inquiry NEVER lights Partner red dot in Montenegro');
assert(checkAnyPartnerUnseenBadge('croatia') === false, 'Hungarian inquiry NEVER lights Partner red dot in Croatia');

// Logout immediately turns Partner red dot OFF in Hungary
partnerSessionStorage.clearPartnerSession();
assert(checkAnyPartnerUnseenBadge('hungary') === false, 'Partner logout immediately clears Partner red dot in Hungary');

// ---------------------------------------------------------------------------
// 6. Country inference unit checks for legacy untagged inquiries
// ---------------------------------------------------------------------------
assert(inferCountryFromInquiry({ recId: 'hu-tokaj-01' }) === 'hungary', 'Infers hungary from hu- prefix');
assert(inferCountryFromInquiry({ recId: 'me-boka-01' }) === 'montenegro', 'Infers montenegro from me- prefix');
assert(inferCountryFromInquiry({ recId: 'hr-split-02' }) === 'croatia', 'Infers croatia from hr- prefix');
assert(inferCountryFromInquiry({ recId: '12', recTitle: 'Banjska Stena' }) === 'serbia', 'Infers serbia for legacy Serbia inquiry');
assert(isInquiryForCountry('hungary', { recId: '12', recTitle: 'Banjska Stena' }) === false, 'Legacy Serbia inquiry fails closed for Hungary');

resetAll();
console.log(`\nRed Dot Notification Rules Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
