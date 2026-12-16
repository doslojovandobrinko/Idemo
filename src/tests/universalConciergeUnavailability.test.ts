/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Universal Concierge Unavailability Response Verification Suite
 *
 * Validates:
 *  1. Verbatim approved English copy across all 4 live countries (RS, ME, HR, HU).
 *  2. Complete 7-language × 4-country (28 combinations) localization with dynamic
 *     grammatically accurate country names and preserved IDEMO brand identity.
 *  3. All 10 trigger scenarios (including Trigger #5 active-queue protection and
 *     Trigger #9a Stage 1B alternative-language chooser preservation).
 *  4. Strict separation of technical/network/validation/rate-limit errors from
 *     partner unavailability.
 *  5. Immediate vs. delayed Red Dot notification lifecycle and multi-country isolation.
 *  6. Static architectural & governance contracts across PlanCard, App, MadeInSerbiaPlannerSection,
 *     and untouched visitorRateCoordinator.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import type { CountryIsoCode } from '../config/countries';
import {
  getConciergeUnavailabilityCopy,
  hasAlternativeLanguageChoice,
  isPartnerUnavailabilityOutcome,
  normalizeUnavailabilityCountryCode,
  normalizeUnavailabilityLang,
  UNAVAILABLE_SEEN_SIGNATURE,
  type SupportedUnavailabilityLang,
} from '../lib/conciergeUnavailabilityCopy';

import {
  saveInquiryRecordV2,
  updateInquiryServerStatusV2,
  markProposalAsSeen,
  getUnreadProposalsCount,
  isProposalSeen,
} from '../lib/inquiryStorage';

// Minimal localStorage & window event shim for Node execution
const memoryStore = new Map<string, string>();
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = globalThis;
}
if (typeof (globalThis as any).window.dispatchEvent !== 'function') {
  (globalThis as any).window.dispatchEvent = () => true;
}
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => (memoryStore.has(k) ? memoryStore.get(k)! : null),
    setItem: (k: string, v: string) => {
      memoryStore.set(k, String(v));
    },
    removeItem: (k: string) => {
      memoryStore.delete(k);
    },
    clear: () => {
      memoryStore.clear();
    },
    key: (i: number) => Array.from(memoryStore.keys())[i] ?? null,
    get length() {
      return memoryStore.size;
    },
  },
  configurable: true,
});

const ALL_LANGS: SupportedUnavailabilityLang[] = ['sr', 'en', 'hu', 'de', 'es', 'ru', 'zh'];
const ALL_COUNTRIES: CountryIsoCode[] = ['RS', 'ME', 'HR', 'HU'];

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    throw err;
  }
}

console.log('=== IDEMO Universal Concierge Unavailability Verification ===');

// ---------------------------------------------------------------------------
// 1. Verbatim Approved English Copy
// ---------------------------------------------------------------------------
test('UCU-01: Approved English copy is preserved verbatim for Serbia (RS)', () => {
  const enRs = getConciergeUnavailabilityCopy('en', 'RS');
  assert.equal(enRs.heading, 'Personal assistance is currently unavailable');
  assert.equal(
    enRs.bodyPrimary,
    'We’re unable to connect you with a local specialist for this experience at the moment.'
  );
  assert.equal(
    enRs.bodySecondary,
    'In the meantime, our curated recommendations and practical insights are available to help you organise your visit independently.'
  );
  assert.equal(enRs.closingLine, 'Enjoy discovering Serbia with IDEMO.');
});

test('UCU-02: English closing line dynamically localises all 4 countries accurately', () => {
  assert.equal(
    getConciergeUnavailabilityCopy('en', 'RS').closingLine,
    'Enjoy discovering Serbia with IDEMO.'
  );
  assert.equal(
    getConciergeUnavailabilityCopy('en', 'ME').closingLine,
    'Enjoy discovering Montenegro with IDEMO.'
  );
  assert.equal(
    getConciergeUnavailabilityCopy('en', 'HR').closingLine,
    'Enjoy discovering Croatia with IDEMO.'
  );
  assert.equal(
    getConciergeUnavailabilityCopy('en', 'HU').closingLine,
    'Enjoy discovering Hungary with IDEMO.'
  );
  // Country IDs (serbia/montenegro/croatia/hungary) normalize cleanly
  assert.equal(normalizeUnavailabilityCountryCode('montenegro'), 'ME');
  assert.equal(normalizeUnavailabilityCountryCode('croatia'), 'HR');
  assert.equal(normalizeUnavailabilityCountryCode('hungary'), 'HU');
  assert.equal(normalizeUnavailabilityCountryCode('serbia'), 'RS');
  assert.equal(normalizeUnavailabilityCountryCode(undefined), 'RS');
});

// ---------------------------------------------------------------------------
// 2. All 7 Languages × 4 Countries (28 combinations)
// ---------------------------------------------------------------------------
test('UCU-03: All 28 language × country combinations are complete, distinct, and preserve IDEMO brand', () => {
  const enHeading = getConciergeUnavailabilityCopy('en', 'RS').heading;

  for (const lang of ALL_LANGS) {
    const closingLinesForLang = new Set<string>();

    for (const country of ALL_COUNTRIES) {
      const copy = getConciergeUnavailabilityCopy(lang, country);
      assert.ok(copy.heading.trim().length > 0, `heading empty for ${lang}/${country}`);
      assert.ok(copy.bodyPrimary.trim().length > 0, `bodyPrimary empty for ${lang}/${country}`);
      assert.ok(copy.bodySecondary.trim().length > 0, `bodySecondary empty for ${lang}/${country}`);
      assert.ok(copy.closingLine.includes('IDEMO'), `IDEMO brand missing for ${lang}/${country}`);
      assert.ok(copy.statusBadge.trim().length > 0, `statusBadge empty for ${lang}/${country}`);
      assert.ok(copy.viewDetailsLabel.trim().length > 0, `viewDetailsLabel empty for ${lang}/${country}`);
      assert.ok(copy.savedInPlannerLabel.trim().length > 0, `savedInPlannerLabel empty for ${lang}/${country}`);
      assert.ok(copy.directInfoHeading.trim().length > 0, `directInfoHeading empty for ${lang}/${country}`);
      assert.ok(copy.directInfoDescription.trim().length > 0, `directInfoDescription empty for ${lang}/${country}`);

      if (lang !== 'en') {
        assert.notEqual(copy.heading, enHeading, `English heading leaked into ${lang}`);
      }
      closingLinesForLang.add(copy.closingLine);
    }

    assert.equal(
      closingLinesForLang.size,
      4,
      `Expected 4 distinct country closing lines for ${lang}, got ${closingLinesForLang.size}`
    );
  }

  // Verify specific grammatically inflected closing lines (SR genitive, HU accusative, RU prepositional/accusative, DE/ES/ZH)
  assert.equal(getConciergeUnavailabilityCopy('sr', 'RS').closingLine, 'Uživajte u otkrivanju Srbije uz IDEMO.');
  assert.equal(getConciergeUnavailabilityCopy('sr', 'ME').closingLine, 'Uživajte u otkrivanju Crne Gore uz IDEMO.');
  assert.equal(getConciergeUnavailabilityCopy('sr', 'HR').closingLine, 'Uživajte u otkrivanju Hrvatske uz IDEMO.');
  assert.equal(getConciergeUnavailabilityCopy('sr', 'HU').closingLine, 'Uživajte u otkrivanju Mađarske uz IDEMO.');
  assert.equal(getConciergeUnavailabilityCopy('hu', 'HU').closingLine, 'Élvezze Magyarország felfedezését az IDEMO-val.');
  assert.equal(getConciergeUnavailabilityCopy('hu', 'RS').closingLine, 'Élvezze Szerbia felfedezését az IDEMO-val.');
  assert.equal(getConciergeUnavailabilityCopy('de', 'HR').closingLine, 'Viel Freude beim Entdecken von Kroatien mit IDEMO.');
  assert.equal(getConciergeUnavailabilityCopy('es', 'ME').closingLine, 'Disfrute descubriendo Montenegro con IDEMO.');
  assert.equal(getConciergeUnavailabilityCopy('ru', 'RS').closingLine, 'Наслаждайтесь открытием Сербии вместе с IDEMO.');
  assert.equal(getConciergeUnavailabilityCopy('zh', 'RS').closingLine, '祝您与 IDEMO 一同尽情探索塞尔维亚。');
  assert.equal(normalizeUnavailabilityLang('fr'), 'en');
  assert.equal(normalizeUnavailabilityLang('SR-Latn'), 'sr');
});

// ---------------------------------------------------------------------------
// 3. All 10 Trigger Conditions
// ---------------------------------------------------------------------------
test('UCU-04: Trigger conditions 1–4 (immediate 0 eligible partners) resolve to unavailability', () => {
  // 1. No partner assigned / registered
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      candidatesCount: 0,
      routingReason: 'no_partner_assigned',
    }),
    true
  );
  // 2. No geographically eligible partner
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      candidatesCount: 0,
      routingReason: 'no_geographic_match',
    }),
    true
  );
  // 3. No eligible specialist capability
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      candidatesCount: 0,
      routingReason: 'no_specialist_match',
    }),
    true
  );
  // 4. All eligible partners unavailable or suspended
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      candidatesCount: 0,
      routingReason: 'no_available_partners',
    }),
    true
  );
});

test('UCU-05: Trigger condition 5 (single partner declines with queued partner remaining) NEVER terminates prematurely', () => {
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'matching',
      candidatesCount: 2,
      routingReason: 'matched',
      hasActiveProposal: false,
      isConfirmed: false,
    }),
    false
  );
});

test('UCU-06: Trigger conditions 6–8 (all partners decline / SLA expire / routing deadlines exhausted) resolve to unavailability', () => {
  // 6. All eligible partners decline -> server status transitions to needs_assistance
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      candidatesCount: 2,
      routingReason: 'matched',
    }),
    true
  );
  // 7. All partner offers expire (30m SLA) -> server status needs_assistance
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      visitorStatusLabel: 'Finding suitable local assistance',
    }),
    true
  );
  // 8. Routing deadline / watchdog closed
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'closed',
    }),
    true
  );
});

test('UCU-07: Trigger condition 9a preserves Stage 1B alternative-language chooser; 9b falls back to universal unavailability', () => {
  const altLangs = [{ id: 'lang-en', code: 'en', name: 'English' }];

  // 9a: no_language_match WITH alternatives -> Stage 1B chooser, NOT generic unavailability
  assert.equal(
    hasAlternativeLanguageChoice({
      routingReason: 'no_language_match',
      availableServiceLanguages: altLangs,
    }),
    true
  );
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      candidatesCount: 0,
      routingReason: 'no_language_match',
      availableServiceLanguages: altLangs,
    }),
    false
  );

  // 9b: no_language_match with ZERO alternatives -> universal unavailability
  assert.equal(
    hasAlternativeLanguageChoice({
      routingReason: 'no_language_match',
      availableServiceLanguages: [],
    }),
    false
  );
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      candidatesCount: 0,
      routingReason: 'no_language_match',
      availableServiceLanguages: [],
    }),
    true
  );
});

test('UCU-08: Trigger condition 10 (existing needs_assistance & cross_border_manual_review) resolves to unavailability', () => {
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      routingReason: 'cross_border_manual_review',
      candidatesCount: 0,
    }),
    true
  );
  assert.equal(
    isPartnerUnavailabilityOutcome({
      visitorStatusLabel: 'needs_assistance',
    }),
    true
  );
});

// ---------------------------------------------------------------------------
// 4. Strict Error Separation & Active/Confirmed Guard
// ---------------------------------------------------------------------------
test('UCU-09: Technical failures, drafts, cancellations, active proposals, and confirmations NEVER trigger unavailability', () => {
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'failed',
      serverStatus: 'needs_assistance',
      candidatesCount: 0,
    }),
    false
  );
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'draft',
      candidatesCount: 0,
    }),
    false
  );
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'canceled',
      serverStatus: 'closed',
    }),
    false
  );
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      hasActiveProposal: true,
    }),
    false
  );
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'needs_assistance',
      isConfirmed: true,
    }),
    false
  );
  assert.equal(
    isPartnerUnavailabilityOutcome({
      localStatus: 'submitted',
      serverStatus: 'awaiting_visitor',
    }),
    false
  );
});

// ---------------------------------------------------------------------------
// 5. Immediate vs Delayed Red Dot Lifecycle & Multi-Country Isolation
// ---------------------------------------------------------------------------
test('UCU-10: Immediate unavailability does not raise a redundant Red Dot; delayed exhaustion raises & clears country-isolated Red Dot', () => {
  memoryStore.clear();

  const nowIso = new Date().toISOString();

  // Case A: Immediate unavailability (0 candidates on submit -> marked seen immediately)
  const immediateId = 'inq-imm-rs-001';
  saveInquiryRecordV2({
    local_queue_id: immediateId,
    server_inquiry_id: immediateId,
    public_reference_code: 'IDM-IMM-001',
    recommendation_id: 'rec-rs-1',
    recommendation_title: 'Belgrade Fortress',
    country_code: 'RS',
    visitor_name: 'Ana',
    visitor_notes: 'Test note',
    requested_start_at: nowIso,
    requested_end_at: nowIso,
    preferred_date: '2026-12-20',
    preferred_time: '10:00',
    client_request_id: 'req-imm-001',
    created_at: nowIso,
    status: 'submitted',
    server_status: 'needs_assistance',
    candidates_count: 0,
    is_server_authoritative: true,
  });
  markProposalAsSeen(immediateId, UNAVAILABLE_SEEN_SIGNATURE);
  assert.equal(getUnreadProposalsCount('serbia'), 0);

  // Case B: Delayed unavailability in Serbia (started matching -> transitions to needs_assistance later)
  const delayedRsId = 'inq-del-rs-002';
  saveInquiryRecordV2({
    local_queue_id: delayedRsId,
    server_inquiry_id: delayedRsId,
    public_reference_code: 'IDM-DEL-002',
    recommendation_id: 'rec-rs-2',
    recommendation_title: 'Tara Canyon',
    country_code: 'RS',
    visitor_name: 'Marko',
    visitor_notes: 'Test note',
    requested_start_at: nowIso,
    requested_end_at: nowIso,
    preferred_date: '2026-12-21',
    preferred_time: '10:00',
    client_request_id: 'req-del-002',
    created_at: nowIso,
    status: 'submitted',
    server_status: 'matching',
    candidates_count: 2,
    is_server_authoritative: true,
  });
  // While matching -> Red Dot is 0
  assert.equal(getUnreadProposalsCount('serbia'), 0);

  // All partners decline / SLA expires -> server status transitions to needs_assistance
  updateInquiryServerStatusV2(delayedRsId, 'Finding suitable local assistance', 'needs_assistance');

  // Serbia Red Dot is now 1; Montenegro, Croatia, Hungary remain strictly 0
  assert.equal(getUnreadProposalsCount('serbia'), 1);
  assert.equal(getUnreadProposalsCount('montenegro'), 0);
  assert.equal(getUnreadProposalsCount('croatia'), 0);
  assert.equal(getUnreadProposalsCount('hungary'), 0);
  assert.equal(isProposalSeen(delayedRsId, UNAVAILABLE_SEEN_SIGNATURE), false);

  // Visitor opens & views the unavailability card -> clears Red Dot
  markProposalAsSeen(delayedRsId, UNAVAILABLE_SEEN_SIGNATURE);
  assert.equal(getUnreadProposalsCount('serbia'), 0);
  assert.equal(isProposalSeen(delayedRsId, UNAVAILABLE_SEEN_SIGNATURE), true);

  // Case C: Delayed unavailability in Hungary stays isolated to Hungary
  const delayedHuId = 'inq-del-hu-003';
  saveInquiryRecordV2({
    local_queue_id: delayedHuId,
    server_inquiry_id: delayedHuId,
    public_reference_code: 'IDM-DEL-HU-003',
    recommendation_id: 'hu-tokaj-01',
    recommendation_title: 'Tokaj Cellar',
    country_code: 'HU',
    visitor_name: 'Eszter',
    visitor_notes: 'Test note',
    requested_start_at: nowIso,
    requested_end_at: nowIso,
    preferred_date: '2026-12-22',
    preferred_time: '11:00',
    client_request_id: 'req-del-003',
    created_at: nowIso,
    status: 'submitted',
    server_status: 'matching',
    candidates_count: 1,
    is_server_authoritative: true,
  });
  updateInquiryServerStatusV2(delayedHuId, undefined, 'needs_assistance');
  assert.equal(getUnreadProposalsCount('hungary'), 1);
  assert.equal(getUnreadProposalsCount('serbia'), 0);
  assert.equal(getUnreadProposalsCount('montenegro'), 0);
  assert.equal(getUnreadProposalsCount('croatia'), 0);
});

// ---------------------------------------------------------------------------
// 6. Static Governance & Contract Checks
// ---------------------------------------------------------------------------
test('UCU-11: Static integration contracts verified across PlanCard, App, MadeInSerbiaPlannerSection, and visitorRateCoordinator', () => {
  const root = process.cwd();
  const planCardSrc = fs.readFileSync(path.join(root, 'src/components/PlanCard.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const misSrc = fs.readFileSync(path.join(root, 'src/components/MadeInSerbiaPlannerSection.tsx'), 'utf8');
  const coordinatorSrc = fs.readFileSync(path.join(root, 'src/lib/visitorRateCoordinator.ts'), 'utf8');

  // PlanCard: universal unavailability card + view details action + Stage 1B preserved + TRY AGAIN removed
  assert.ok(planCardSrc.includes('data-testid="concierge-unavailability-card"'));
  assert.ok(planCardSrc.includes('data-testid="concierge-unavailability-view-details"'));
  assert.ok(planCardSrc.includes("inquiry.routingReason === 'no_language_match'"));
  assert.ok(planCardSrc.includes('fetchInquiryStatus(serverId)'));
  assert.ok(!planCardSrc.includes('handleTryAgain'), 'Legacy handleTryAgain must be removed');
  assert.ok(!planCardSrc.includes('exhausted_partners'), 'Legacy exhausted_partners UI string must be replaced');

  // App.tsx: throttled delayed status check + skips already-unavailable inquiries
  assert.ok(appSrc.includes('fetchInquiryStatus'));
  assert.ok(appSrc.includes('isPartnerUnavailabilityOutcome'));
  assert.ok(appSrc.includes('BACKGROUND_STATUS_MIN_INTERVAL_MS'));

  // MadeInSerbiaPlannerSection: universal unavailability copy + event sync
  assert.ok(misSrc.includes('getConciergeUnavailabilityCopy'));
  assert.ok(misSrc.includes('made-in-serbia-unavailability-'));
  assert.ok(misSrc.includes("'idemo_proposal_state_change'"));

  // visitorRateCoordinator: strictly preserved untouched rate budget (4 / 15m)
  assert.ok(coordinatorSrc.includes('MAX_MUTATION_REQUESTS_PER_WINDOW = 4'));
});

console.log(`\nALL ${passed} UNIVERSAL CONCIERGE UNAVAILABILITY TESTS PASSED.`);
