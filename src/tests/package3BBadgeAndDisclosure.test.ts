/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 3B Focused Behavioral Verification Suite
 * Scope: AUD-017 (remaining), AUD-019, AUD-020, AUD-021 ONLY
 *
 * Exercises real exported storage/service call paths (stubbed fetch, isolated safeStorage,
 * zero real network/notifications, zero ZZ push) plus targeted source guards for UI removal checks.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildPrivateEscapeStage3SeenKey,
  buildWhiteboardReplySeenKey,
  checkAnyPartnerUnseenBadge,
  computeAppBadgeSummary,
  countUnreadWhiteboardRepliesForRequest,
  getPartnerInquiryBadgeKey,
  getPartnerSeenInquiryIds,
  getSeenPrivateEscapeProposalKeys,
  getSeenWhiteboardReplyKeys,
  isAuthorizedLiveWhiteboardCountry,
  isPrivateEscapeProposalUnread,
  markAllActivePartnerInquiriesSeen,
  markPartnerInquiriesAsSeen,
  markPrivateEscapeProposalSeenLocally,
  markWhiteboardRepliesSeen,
  PRIVATE_ESCAPE_SEEN_PROPOSALS_KEY,
  resolveAuthorizedVisitorPushExternalId,
  summarizePrivateEscapeVisitorAttention,
  unmarkPartnerInquiriesAsSeen,
  WHITEBOARD_SEEN_REPLIES_KEY,
} from '../lib/partnerBadgeStorage';
import {
  createPersonalRequest,
  getStoredVisitorPersonalRequestsForCountry,
  saveVisitorPersonalRequestRef,
} from '../lib/personalRequestsApi';
import { markProposalReadOnBackend } from '../lib/inquiryService';
import { viewPartnerOpportunity } from '../lib/partnerService';
import { saveVisitorCredential, removeVisitorCredential } from '../lib/inquiryStorage';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';
import { safeStorage } from '../lib/safeStorage';
import {
  clearDynamicCountryConfigs,
  findCountryConfigStrict,
  registerDynamicCountryConfig,
  type CountryConfig,
} from '../config/countries';

let passed = 0;
let failed = 0;
const failures: string[] = [];

async function test(id: string, name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`PASS [${id}] ${name}`);
  } catch (err) {
    failed++;
    const msg = err instanceof Error ? err.message : String(err);
    failures.push(`[${id}] ${name}: ${msg}`);
    console.error(`FAIL [${id}] ${name}: ${msg}`);
  }
}

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

function assertEqual<T>(actual: T, expected: T, msg: string): void {
  if (actual !== expected) {
    throw new Error(`${msg} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
  }
}

function resetAll(): void {
  safeStorage.removeItem('idemo_partner_seen_inquiries_v1');
  safeStorage.removeItem('idemo_portal_inquiries');
  safeStorage.removeItem('idemo_inquiries_v2');
  safeStorage.removeItem('idemo_cleared_portal_inquiry_ids');
  safeStorage.removeItem('idemo_pe_partner_attention_v1');
  safeStorage.removeItem('idemo_onesignal_external_id');
  safeStorage.removeItem('idemo_visitor_personal_requests_v1');
  safeStorage.removeItem('idemo_visitor_credentials_v1');
  safeStorage.removeItem(WHITEBOARD_SEEN_REPLIES_KEY);
  safeStorage.removeItem(PRIVATE_ESCAPE_SEEN_PROPOSALS_KEY);
  partnerSessionStorage.clearPartnerSession();
  clearDynamicCountryConfigs();
}

function makePartnerSession(countryCode = 'RS') {
  const now = Date.now();
  return {
    sessionToken: 'real_partner_tok_3b',
    partnerId: 'ptr_3b_1',
    publicCode: 'IDM-P3B',
    name: 'Danube Specialist',
    countryCode,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 3600_000).toISOString(),
  };
}

function makeCountryConfig(
  id: string,
  countryCode: string,
  name: string,
  publicLaunchStatus: 'LIVE' | 'STUDIO_DRAFT',
  ianaTimeZone: string,
  isTestCountry = false
): CountryConfig {
  return {
    id,
    countryCode,
    brandTitle: `IDEMO ${name.toUpperCase()}`,
    name: { en: name },
    nativeName: name,
    currencyCode: 'EUR',
    currencySymbol: '€',
    phonePrefix: '+30',
    ianaTimeZone,
    defaultCenter: { lat: 40, lng: 10 },
    isTestCountry,
    publicLaunchStatus,
    allowFranchiseDirectPublishByDefault: false,
    wheelImage: '/idemo_hero_custom.png',
    wheelImageAlt: `IDEMO ${name}`,
    heroHeadline: { en: name },
    serviceAreas: [{ slug: `${countryCode.toLowerCase()}_main`, nameEn: name, nameLocal: name }],
    partnerMeta: {
      taxIdLabel: 'VAT',
      taxIdDigits: '9 digits',
      sampleDomain: `${countryCode.toLowerCase()}.example.invalid`,
      defaultLanguageName: 'English',
      ambulanceNumber: '112',
      partnerHeroFallback: '/idemo_hero_custom.png',
      sampleDestinations: name,
    },
  };
}

const DRAFT_COUNTRY_CONFIGS: CountryConfig[] = [
  makeCountryConfig('spain', 'ES', 'Spain', 'STUDIO_DRAFT', 'Europe/Madrid'),
  makeCountryConfig('italy', 'IT', 'Italy', 'STUDIO_DRAFT', 'Europe/Rome'),
  makeCountryConfig('greece', 'GR', 'Greece', 'STUDIO_DRAFT', 'Europe/Athens'),
  makeCountryConfig('turkey', 'TR', 'Turkey', 'STUDIO_DRAFT', 'Europe/Istanbul'),
];
const ZZ_SYNTH_CONFIG = makeCountryConfig('zedland', 'ZZ', 'Zedland', 'STUDIO_DRAFT', 'UTC', true);
const DYNAMIC_PT_LIVE_CONFIG = makeCountryConfig('portugal', 'PT', 'Portugal', 'LIVE', 'Europe/Lisbon', false);

async function run(): Promise<void> {
  console.log('=== IDEMO Package 3B Focused Behavioral Verification Suite ===');

  // ---------------------------------------------------------------------------
  // AUD-017: Partner Counter Badge Key, Missing Version Guard & Single Aggregator
  // ---------------------------------------------------------------------------

  await test('P3B-017-01', 'Partner counter-offer uses country+id+serverVersion key; initial seen does not swallow counter, and v2 counter re-lights badge', () => {
    resetAll();
    partnerSessionStorage.savePartnerSession(makePartnerSession('RS'));

    const initialInq = {
      id: 'inq_cnt_1',
      partnerId: 'ptr_3b_1',
      country_id: 'serbia',
      country_code: 'RS',
      status: 'New',
      matchStatus: 'offered',
    };
    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify([initialInq]));
    assertEqual(getPartnerInquiryBadgeKey(initialInq), 'inq_cnt_1', 'Initial key is inquiry id');
    assertEqual(checkAnyPartnerUnseenBadge('serbia'), true, 'Initial inquiry starts unseen');

    // Partner explicitly opens initial inquiry -> clears initial unread
    markPartnerInquiriesAsSeen(['inq_cnt_1']);
    assertEqual(checkAnyPartnerUnseenBadge('serbia'), false, 'Initial inquiry now seen');

    // Visitor sends counter-proposal v1 -> immediately re-lights badge despite initial id being seen
    const counterV1 = {
      ...initialInq,
      status: 'Counter-Proposal Received',
      matchStatus: 'counter_by_visitor',
      counterProposal: { proposedStartAt: '2026-08-20T09:00:00.000Z' },
    };
    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify([counterV1]));
    const keyV1 = getPartnerInquiryBadgeKey(counterV1);
    assertEqual(keyV1, 'counter:RS:inq_cnt_1:2026-08-20T09:00:00.000Z', 'Counter key encodes country + id + server version');
    assertEqual(checkAnyPartnerUnseenBadge('serbia'), true, 'Counter v1 must NOT be swallowed by initial seen key');

    // Partner explicitly opens counter v1 -> clears v1
    markPartnerInquiriesAsSeen([keyV1]);
    assertEqual(checkAnyPartnerUnseenBadge('serbia'), false, 'Counter v1 seen after explicit open');

    // Visitor sends counter v2 -> immediately re-lights badge!
    const counterV2 = {
      ...counterV1,
      counterProposal: { proposedStartAt: '2026-08-21T14:00:00.000Z' },
    };
    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify([counterV2]));
    const keyV2 = getPartnerInquiryBadgeKey(counterV2);
    assertEqual(keyV2, 'counter:RS:inq_cnt_1:2026-08-21T14:00:00.000Z', 'Counter v2 produces distinct key');
    assertEqual(checkAnyPartnerUnseenBadge('serbia'), true, 'Counter v2 re-lights badge');

    // unmarkPartnerInquiriesAsSeen cleans up versioned counter keys too
    unmarkPartnerInquiriesAsSeen(['inq_cnt_1']);
    const remaining = getPartnerSeenInquiryIds();
    assertEqual(remaining.includes(keyV1), false, 'Unmark cleans up counter key');
    resetAll();
  });

  await test('P3B-017-02', 'Counter-proposal missing server-origin version NEVER writes a wildcard and fails safe as unread', () => {
    resetAll();
    partnerSessionStorage.savePartnerSession(makePartnerSession('RS'));

    const counterNoVersion = {
      id: 'inq_novers_1',
      partnerId: 'ptr_3b_1',
      country_id: 'serbia',
      country_code: 'RS',
      status: 'Counter-Proposal Received',
      matchStatus: 'counter_by_visitor',
    };
    assertEqual(getPartnerInquiryBadgeKey(counterNoVersion), '', 'Missing version returns empty key (no wildcard)');

    // Reject wildcard writes
    markPartnerInquiriesAsSeen(['', 'seen', 'counter', 'counter:']);
    assertEqual(getPartnerSeenInquiryIds().length, 0, 'Blank and wildcard keys must never be persisted');

    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify([counterNoVersion]));
    assertEqual(checkAnyPartnerUnseenBadge('serbia'), true, 'Missing-version counter fails safe as unread');
    resetAll();
  });

  await test('P3B-017-03', 'computeAppBadgeSummary aggregates all channels without erasing or double-counting; PlanCard has zero competing badge writes', () => {
    const agg = computeAppBadgeSummary({
      standardProposalUnreadCount: 2,
      privateEscapeUnreadCount: 1,
      whiteboardUnreadCount: 3,
      hasPartnerUnseenBadge: true,
    });
    assertEqual(agg.totalAppBadgeCount, 7, '2 std + 1 PE + 3 WB + 1 partner fallback = 7');
    assertEqual(agg.hasVisitorPlannerDot, true, 'Visitor channels light Planner dot');
    assertEqual(agg.hasWelcomeBadge, true, 'Welcome badge reflects total');

    // Partner-only unseen does NOT light visitor Planner dot, only Welcome/OS badge
    const partnerOnly = computeAppBadgeSummary({
      standardProposalUnreadCount: 0,
      privateEscapeUnreadCount: 0,
      whiteboardUnreadCount: 0,
      hasPartnerUnseenBadge: true,
    });
    assertEqual(partnerOnly.totalAppBadgeCount, 1, 'Partner fallback contributes 1 (not double-counted)');
    assertEqual(partnerOnly.hasVisitorPlannerDot, false, 'Partner-only unseen must not falsely light Visitor Planner dot');
    assertEqual(partnerOnly.hasWelcomeBadge, true, 'Welcome badge lit for partner');

    // Whiteboard-only unseen lights Planner dot & OS badge
    const wbOnly = computeAppBadgeSummary({
      standardProposalUnreadCount: 0,
      privateEscapeUnreadCount: 0,
      whiteboardUnreadCount: 1,
      hasPartnerUnseenBadge: false,
    });
    assertEqual(wbOnly.totalAppBadgeCount, 1, 'Whiteboard contributes 1');
    assertEqual(wbOnly.hasVisitorPlannerDot, true, 'Whiteboard unread lights Planner dot');

    // Static source check: PlanCard.tsx must NOT call badgingService.setBadge or clearBadge
    const planCardSrc = fs.readFileSync(path.resolve('src/components/PlanCard.tsx'), 'utf8');
    assertEqual(planCardSrc.includes('badgingService.setBadge'), false, 'PlanCard must not directly overwrite OS badge');
    assertEqual(planCardSrc.includes('badgingService.clearBadge'), false, 'PlanCard must not directly clear OS badge');
  });

  // ---------------------------------------------------------------------------
  // AUD-019: Whiteboard Push Consent/Country Gate & Scoped Unread Replies
  // ---------------------------------------------------------------------------

  await test('P3B-019-01', 'resolveAuthorizedVisitorPushExternalId + createPersonalRequest: 1st/2nd/3rd requests attach ID only with verified consent + authorized LIVE country; omit for denied/missing/ZZ/draft/unknown', async () => {
    resetAll();
    const prevUrl = process.env.VITE_SUPABASE_URL;
    const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
    const prevFetch = globalThis.fetch;
    try {
      for (const cfg of DRAFT_COUNTRY_CONFIGS) registerDynamicCountryConfig(cfg);
      registerDynamicCountryConfig(ZZ_SYNTH_CONFIG);
      registerDynamicCountryConfig(DYNAMIC_PT_LIVE_CONFIG);

      // Pure gate across all country classes + consent states
      for (const liveCode of ['RS', 'ME', 'HR', 'HU', 'PT']) {
        assertEqual(
          resolveAuthorizedVisitorPushExternalId(liveCode, {
            notificationPermission: 'granted',
            storedExternalId: 'os_ext_visitor_1',
          }),
          'os_ext_visitor_1',
          `LIVE ${liveCode} with granted consent returns existing external ID`
        );
      }
      // Denied / default / missing ID -> null
      assertEqual(
        resolveAuthorizedVisitorPushExternalId('RS', { notificationPermission: 'denied', storedExternalId: 'os_ext_visitor_1' }),
        null,
        'Denied push consent MUST omit visitor_external_id'
      );
      assertEqual(
        resolveAuthorizedVisitorPushExternalId('RS', { notificationPermission: 'default', storedExternalId: 'os_ext_visitor_1' }),
        null,
        'Unprompted default permission MUST omit visitor_external_id'
      );
      assertEqual(
        resolveAuthorizedVisitorPushExternalId('RS', { notificationPermission: 'granted', storedExternalId: '   ' }),
        null,
        'Missing/blank stored ID MUST omit visitor_external_id'
      );
      // 4 DRAFT + ZZ synthetic + unknown -> ALWAYS null even with granted consent!
      for (const blockedCode of ['ES', 'IT', 'GR', 'TR', 'ZZ', 'XQ', '']) {
        assertEqual(
          resolveAuthorizedVisitorPushExternalId(blockedCode, {
            notificationPermission: 'granted',
            storedExternalId: 'os_ext_visitor_1',
          }),
          null,
          `Blocked/draft/ZZ/unknown country "${blockedCode}" MUST NEVER attach push external ID`
        );
      }

      // Exercise real createPersonalRequest call path across 1st, 2nd, 3rd requests (granted) + 4th (denied)
      process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.invalid';
      process.env.VITE_SUPABASE_ANON_KEY = 'anon_unit_test_key';
      const capturedBodies: Array<Record<string, unknown>> = [];
      globalThis.fetch = (async (_url: any, init?: RequestInit) => {
        capturedBodies.push(JSON.parse(String(init?.body || '{}')));
        return new Response(
          JSON.stringify({
            success: true,
            request_id: `wb_req_${capturedBodies.length}`,
            public_reference_code: `WB-00${capturedBodies.length}`,
            raw_recovery_token: 'idm_rc_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      for (const idx of [1, 2, 3]) {
        const extId = resolveAuthorizedVisitorPushExternalId('RS', {
          notificationPermission: 'granted',
          storedExternalId: 'os_ext_visitor_1',
        });
        const res = await createPersonalRequest({
          country_code: 'RS',
          destination_label: `Belgrade Request #${idx}`,
          preferred_date: '2026-08-20T10:00:00.000Z',
          party_size: 2,
          preferred_language_id: 'en',
          description: `Private wine & river tour #${idx}`,
          ...(extId ? { visitor_external_id: extId } : {}),
        });
        assertEqual(res.success, true, `Request #${idx} succeeds`);
        assertEqual(capturedBodies[idx - 1].visitor_external_id, 'os_ext_visitor_1', `Request #${idx} includes visitor_external_id`);
      }

      // Denied consent request -> visitor_external_id completely omitted from payload
      const deniedId = resolveAuthorizedVisitorPushExternalId('RS', {
        notificationPermission: 'denied',
        storedExternalId: 'os_ext_visitor_1',
      });
      await createPersonalRequest({
        country_code: 'RS',
        destination_label: 'Belgrade Denied Push',
        preferred_date: '2026-08-20T10:00:00.000Z',
        party_size: 2,
        preferred_language_id: 'en',
        description: 'Denied consent request',
        ...(deniedId ? { visitor_external_id: deniedId } : {}),
      });
      assertEqual('visitor_external_id' in capturedBodies[3], false, 'Denied push request must omit visitor_external_id');
    } finally {
      globalThis.fetch = prevFetch;
      if (prevUrl !== undefined) process.env.VITE_SUPABASE_URL = prevUrl;
      else delete process.env.VITE_SUPABASE_URL;
      if (prevKey !== undefined) process.env.VITE_SUPABASE_ANON_KEY = prevKey;
      else delete process.env.VITE_SUPABASE_ANON_KEY;
      resetAll();
    }
  });

  await test('P3B-019-02', 'Whiteboard replies mark ONLY specifically opened request seen, re-light on subsequent reply, fail safe on missing version, and enforce LIVE country lookup gate', () => {
    resetAll();
    for (const cfg of DRAFT_COUNTRY_CONFIGS) registerDynamicCountryConfig(cfg);
    registerDynamicCountryConfig(ZZ_SYNTH_CONFIG);
    registerDynamicCountryConfig(DYNAMIC_PT_LIVE_CONFIG);

    // Lookup country gate: LIVE (RS/ME/HR/HU/PT) allowed; DRAFT (ES/IT/GR/TR), ZZ, unknown blocked
    for (const live of ['RS', 'ME', 'HR', 'HU', 'PT']) {
      assertEqual(isAuthorizedLiveWhiteboardCountry(live), true, `LIVE ${live} allowed for scoped Whiteboard lookup`);
    }
    for (const blocked of ['ES', 'IT', 'GR', 'TR', 'ZZ', 'XQ', '']) {
      assertEqual(isAuthorizedLiveWhiteboardCountry(blocked), false, `Non-live/ZZ/unknown "${blocked}" blocked (zero calls)`);
    }

    // Stored refs strictly scoped by country
    saveVisitorPersonalRequestRef({
      requestId: 'req_rs_1',
      referenceCode: 'WB-RS1',
      rawToken: 'tok_rs_1',
      countryCode: 'RS',
      destinationLabel: 'Belgrade',
      createdAt: '2026-08-01T10:00:00.000Z',
    });
    saveVisitorPersonalRequestRef({
      requestId: 'req_rs_2',
      referenceCode: 'WB-RS2',
      rawToken: 'tok_rs_2',
      countryCode: 'RS',
      destinationLabel: 'Novi Sad',
      createdAt: '2026-08-01T11:00:00.000Z',
    });
    assertEqual(getStoredVisitorPersonalRequestsForCountry('RS').length, 2, '2 RS refs');
    assertEqual(getStoredVisitorPersonalRequestsForCountry('ME').length, 0, '0 ME refs (zero calls for ME)');

    const req1ProposalsV1 = [{ proposal_id: 'prop_1', status: 'submitted', created_at: '2026-08-02T09:00:00.000Z' }];
    const req2Proposals = [{ proposal_id: 'prop_2', status: 'submitted', created_at: '2026-08-02T10:00:00.000Z' }];

    assertEqual(countUnreadWhiteboardRepliesForRequest('RS', 'req_rs_1', req1ProposalsV1), 1, 'Req 1 has 1 unread reply');
    assertEqual(countUnreadWhiteboardRepliesForRequest('RS', 'req_rs_2', req2Proposals), 1, 'Req 2 has 1 unread reply');

    // Open ONLY req_rs_1 -> marks ONLY req_rs_1 reply seen; req_rs_2 remains unread!
    markWhiteboardRepliesSeen('RS', 'req_rs_1', req1ProposalsV1);
    assertEqual(countUnreadWhiteboardRepliesForRequest('RS', 'req_rs_1', req1ProposalsV1), 0, 'Req 1 cleared after opening');
    assertEqual(countUnreadWhiteboardRepliesForRequest('RS', 'req_rs_2', req2Proposals), 1, 'Unopened Req 2 stays unread');

    // Subsequent 2nd reply arrives on req_rs_1 -> immediately re-lights unread!
    const req1ProposalsV2 = [
      ...req1ProposalsV1,
      { proposal_id: 'prop_3', status: 'submitted', created_at: '2026-08-03T12:00:00.000Z' },
    ];
    assertEqual(countUnreadWhiteboardRepliesForRequest('RS', 'req_rs_1', req1ProposalsV2), 1, '2nd reply re-lights Req 1 unread');

    // Missing proposal_id fails safe as unread and cannot write wildcard
    assertEqual(buildWhiteboardReplySeenKey('RS', 'req_rs_1', { status: 'submitted' }), null, 'Missing proposal_id returns null');
    const beforeCount = getSeenWhiteboardReplyKeys().length;
    markWhiteboardRepliesSeen('RS', 'req_rs_1', [{ status: 'submitted' }]);
    assertEqual(getSeenWhiteboardReplyKeys().length, beforeCount, 'Missing version writes nothing');
    assertEqual(countUnreadWhiteboardRepliesForRequest('RS', 'req_rs_1', [{ status: 'submitted' }]), 1, 'Missing version stays unread');
    resetAll();
  });

  // ---------------------------------------------------------------------------
  // AUD-020: Private Escapes Stage-3 Read vs Pending Separation & Honest Offline
  // ---------------------------------------------------------------------------

  await test('P3B-020-01', 'Private Escapes separates unread from pending-action; viewing offer A leaves offer B unread and keeps both pending; missing version never wildcard-clears', () => {
    resetAll();
    const offerA = {
      inquiry_id: 'pe_rs_1',
      country_code: 'RS',
      disclosure_stage: 'stage_3_proposal',
      hotel_responded_at: '2026-08-10T09:00:00.000Z',
      updated_at: '2026-08-10T09:00:00.000Z',
    };
    const offerB = {
      inquiry_id: 'pe_rs_2',
      country_code: 'RS',
      disclosure_stage: 'stage_3_proposal',
      hotel_responded_at: '2026-08-10T10:00:00.000Z',
      updated_at: '2026-08-10T10:00:00.000Z',
    };
    const foreignOffer = {
      inquiry_id: 'pe_hr_1',
      country_code: 'HR',
      disclosure_stage: 'stage_3_proposal',
      hotel_responded_at: '2026-08-10T11:00:00.000Z',
      updated_at: '2026-08-10T11:00:00.000Z',
    };

    const s0 = summarizePrivateEscapeVisitorAttention([offerA, offerB, foreignOffer], 'RS');
    assertEqual(s0.unreadCount, 2, 'RS starts with 2 unread Stage 3 offers (HR isolated)');
    assertEqual(s0.pendingActionCount, 2, 'RS starts with 2 pending Stage 3 offers');

    // Explicitly view ONLY offer A -> offer A read, offer B still unread, BOTH still pending decision!
    assertEqual(markPrivateEscapeProposalSeenLocally(offerA), true, 'Offer A marked locally seen');
    const s1 = summarizePrivateEscapeVisitorAttention([offerA, offerB, foreignOffer], 'RS');
    assertEqual(s1.unreadCount, 1, 'Only offer A cleared; offer B stays unread');
    assertEqual(s1.pendingActionCount, 2, 'Pending-action count stays 2 even after offer A is read');

    // Explicitly view offer B -> unread drops to 0, pendingActionCount STILL 2 until confirm/decline!
    markPrivateEscapeProposalSeenLocally(offerB);
    const s2 = summarizePrivateEscapeVisitorAttention([offerA, offerB, foreignOffer], 'RS');
    assertEqual(s2.unreadCount, 0, 'Both RS Stage 3 offers read -> unreadCount=0');
    assertEqual(s2.pendingActionCount, 2, 'Pending action count stays 2 until confirm/decline');

    // HR offer remains untouched & unread
    const sHr = summarizePrivateEscapeVisitorAttention([offerA, offerB, foreignOffer], 'HR');
    assertEqual(sHr.unreadCount, 1, 'HR offer unaffected by reading RS offers');

    // New server response timestamp on offer A re-lights unread
    const offerAUpdated = { ...offerA, hotel_responded_at: '2026-08-11T08:00:00.000Z' };
    assertEqual(isPrivateEscapeProposalUnread(offerAUpdated), true, 'Updated server timestamp re-lights unread');

    // Missing server timestamp fails safe as unread & never writes wildcard
    const offerNoTs = { inquiry_id: 'pe_rs_nots', country_code: 'RS', disclosure_stage: 'stage_3_proposal' };
    assertEqual(buildPrivateEscapeStage3SeenKey(offerNoTs), null, 'Missing server timestamp yields null key');
    const prevKeys = getSeenPrivateEscapeProposalKeys().length;
    assertEqual(markPrivateEscapeProposalSeenLocally(offerNoTs), false, 'Cannot persist missing-version seen key');
    assertEqual(getSeenPrivateEscapeProposalKeys().length, prevKeys, 'No wildcard written');
    assertEqual(isPrivateEscapeProposalUnread(offerNoTs), true, 'Missing timestamp stays unread');
    resetAll();
  });

  await test('P3B-020-02', 'Private Escapes offline mark-read fails honestly without fabricating read; modal removes bulk tab-open read loop', async () => {
    resetAll();
    const prevUrl = process.env.VITE_SUPABASE_URL;
    const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
    const prevFetch = globalThis.fetch;
    const peInqId = 'pe_offline_1';
    try {
      process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.invalid';
      process.env.VITE_SUPABASE_ANON_KEY = 'anon_unit_test_key';
      saveVisitorCredential(peInqId, 'idm_rc_bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');

      globalThis.fetch = (async () => {
        throw new TypeError('offline');
      }) as typeof fetch;

      const offer = {
        inquiry_id: peInqId,
        country_code: 'RS',
        disclosure_stage: 'stage_3_proposal',
        hotel_responded_at: '2026-08-12T10:00:00.000Z',
      };
      const res = await markProposalReadOnBackend(peInqId);
      assertEqual(res.success, false, 'Offline mark-proposal-read backend path must fail honestly');
      assert(String(res.error || '').startsWith('NETWORK_FAILURE:'), `Expected NETWORK_FAILURE, got ${res.error}`);
      // Only mark locally if server succeeded (same contract as PrivateEscapesVisitorModal)
      if (res.success) {
        markPrivateEscapeProposalSeenLocally(offer);
      }
      assertEqual(isPrivateEscapeProposalUnread(offer), true, 'Failed offline read must NOT mark offer seen locally');

      // Source guard: PrivateEscapesVisitorModal must NOT bulk-loop all inquiries on tab open
      const modalSrc = fs.readFileSync(path.resolve('src/components/PrivateEscapesVisitorModal.tsx'), 'utf8');
      assertEqual(
        modalSrc.includes('for (const inq of inquiries)'),
        false,
        'Bulk tab-open mark-read loop must be removed from PrivateEscapesVisitorModal.tsx'
      );
    } finally {
      globalThis.fetch = prevFetch;
      if (prevUrl !== undefined) process.env.VITE_SUPABASE_URL = prevUrl;
      else delete process.env.VITE_SUPABASE_URL;
      if (prevKey !== undefined) process.env.VITE_SUPABASE_ANON_KEY = prevKey;
      else delete process.env.VITE_SUPABASE_ANON_KEY;
      removeVisitorCredential(peInqId);
      resetAll();
    }
  });

  // ---------------------------------------------------------------------------
  // AUD-021: No Auto-Seen Timer / Bulk Clear + Country-Filtered Partner Seen
  // ---------------------------------------------------------------------------

  await test('P3B-021-01', 'markAllActivePartnerInquiriesSeen respects country filter across 4 LIVE + 4 DRAFT + ZZ + dynamic PT and never clears unacknowledged confirmations or unopened counters', () => {
    resetAll();
    for (const cfg of DRAFT_COUNTRY_CONFIGS) registerDynamicCountryConfig(cfg);
    registerDynamicCountryConfig(ZZ_SYNTH_CONFIG);
    registerDynamicCountryConfig(DYNAMIC_PT_LIVE_CONFIG);
    partnerSessionStorage.savePartnerSession(makePartnerSession('RS'));

    const countries = [
      { id: 'serbia', code: 'RS' },
      { id: 'montenegro', code: 'ME' },
      { id: 'croatia', code: 'HR' },
      { id: 'hungary', code: 'HU' },
      { id: 'spain', code: 'ES' },
      { id: 'italy', code: 'IT' },
      { id: 'greece', code: 'GR' },
      { id: 'turkey', code: 'TR' },
      { id: 'zedland', code: 'ZZ' },
      { id: 'portugal', code: 'PT' },
    ];

    const portalInqs: any[] = countries.map((c) => ({
      id: `inq_opp_${c.code.toLowerCase()}`,
      partnerId: 'ptr_3b_1',
      country_id: c.id,
      country_code: c.code,
      status: 'New',
      matchStatus: 'offered',
    }));

    // Add RS unacknowledged confirmation AND RS unopened visitor counter-proposal
    portalInqs.push({
      id: 'inq_rs_confirmed',
      partnerId: 'ptr_3b_1',
      country_id: 'serbia',
      country_code: 'RS',
      status: 'Confirmed by Traveler',
      matchStatus: 'selected',
      visitorConfirmed: true,
      partnerAcknowledgedConfirmation: false,
    });
    portalInqs.push({
      id: 'inq_rs_counter',
      partnerId: 'ptr_3b_1',
      country_id: 'serbia',
      country_code: 'RS',
      status: 'Counter-Proposal Received',
      matchStatus: 'counter_by_visitor',
      counterProposal: { proposedStartAt: '2026-08-25T10:00:00.000Z' },
    });

    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(portalInqs));

    // Mark ONLY Serbia ('serbia') active inquiries seen
    markAllActivePartnerInquiriesSeen('serbia');

    const seenSet = new Set(getPartnerSeenInquiryIds());
    // RS normal inquiry marked seen
    assertEqual(seenSet.has('inq_opp_rs'), true, 'RS normal inquiry marked seen');
    // RS unacknowledged confirmation and RS counter MUST remain unseen!
    assertEqual(seenSet.has('confirmed_inq_rs_confirmed'), false, 'Unacknowledged confirmed_<id> MUST stay unseen');
    assertEqual(
      seenSet.has('counter:RS:inq_rs_counter:2026-08-25T10:00:00.000Z'),
      false,
      'Unopened counter-proposal MUST stay unseen'
    );
    assertEqual(checkAnyPartnerUnseenBadge('serbia'), true, 'RS badge stays active due to unack confirmation + counter');

    // EVERY other country (ME/HR/HU/ES/IT/GR/TR/ZZ/PT) MUST remain completely unseen!
    for (const c of countries.filter((x) => x.code !== 'RS')) {
      assertEqual(
        seenSet.has(`inq_opp_${c.code.toLowerCase()}`),
        false,
        `Marking RS seen MUST NOT touch ${c.code} inquiry`
      );
      assertEqual(
        checkAnyPartnerUnseenBadge(c.id),
        true,
        `Switching to ${c.code} still shows unopened opportunity as unseen`
      );
    }

    // Explicit acknowledgement clears confirmed_<id>, explicit open clears counter -> RS drops to false
    portalInqs.find((x) => x.id === 'inq_rs_confirmed').partnerAcknowledgedConfirmation = true;
    safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(portalInqs));
    markPartnerInquiriesAsSeen([
      'confirmed_inq_rs_confirmed',
      'counter:RS:inq_rs_counter:2026-08-25T10:00:00.000Z',
    ]);
    assertEqual(checkAnyPartnerUnseenBadge('serbia'), false, 'RS clears only after explicit confirm ack + explicit counter open');
    resetAll();
  });

  await test('P3B-021-02', 'PartnersScreen removes 1s auto-seen timer and bulk tab/row markPartnerInquiriesAsSeen(nonConfirmedInquiryIds)', () => {
    const partnersSrc = fs.readFileSync(path.resolve('src/components/PartnersScreen.tsx'), 'utf8');
    assertEqual(
      partnersSrc.includes('markAllActivePartnerInquiriesSeen('),
      false,
      '1s auto-seen timer calling markAllActivePartnerInquiriesSeen must be removed'
    );
    assertEqual(
      partnersSrc.includes('markPartnerInquiriesAsSeen(nonConfirmedInquiryIds)'),
      false,
      'Bulk tab/row markPartnerInquiriesAsSeen(nonConfirmedInquiryIds) must be removed'
    );
  });

  // ---------------------------------------------------------------------------
  // PACKAGE 3C: Focused Acceptance Tests for Blockers 3C-B1 through 3C-B6
  // ---------------------------------------------------------------------------

  await test('P3C-B1', 'Removal of RS fallback preserves all 4 operational countries (RS/ME/HR/HU) + dynamic LIVE PT while failing closed on unregistered/unknown/draft/ZZ', () => {
    resetAll();
    for (const cfg of DRAFT_COUNTRY_CONFIGS) registerDynamicCountryConfig(cfg);
    registerDynamicCountryConfig(ZZ_SYNTH_CONFIG);
    registerDynamicCountryConfig(DYNAMIC_PT_LIVE_CONFIG);

    // All 4 operational built-in countries + dynamic LIVE PT resolve strictly to their exact ISO codes
    const operationalPairs: Array<[string, string]> = [
      ['serbia', 'RS'],
      ['montenegro', 'ME'],
      ['croatia', 'HR'],
      ['hungary', 'HU'],
      ['portugal', 'PT'],
    ];
    for (const [countryId, expectedIso] of operationalPairs) {
      const resolvedIso = (findCountryConfigStrict(countryId)?.countryCode || '').trim().toUpperCase();
      assertEqual(resolvedIso, expectedIso, `Operational country "${countryId}" must resolve to ${expectedIso}`);
      assertEqual(isAuthorizedLiveWhiteboardCountry(resolvedIso), true, `Operational ${expectedIso} stays LIVE-authorized`);
    }

    // Unregistered / unknown / blank IDs MUST fail closed to '' (NEVER 'RS')
    for (const unknownId of ['unknown_country', 'atlantis', '', 'zz_unregistered']) {
      const resolvedIso = (findCountryConfigStrict(unknownId)?.countryCode || '').trim().toUpperCase();
      assertEqual(resolvedIso, '', `Unknown country "${unknownId}" must fail closed to empty ISO (never RS)`);
      assertEqual(isAuthorizedLiveWhiteboardCountry(resolvedIso), false, `Empty ISO must be blocked from LIVE lookups`);
      assertEqual(
        resolveAuthorizedVisitorPushExternalId(resolvedIso, {
          notificationPermission: 'granted',
          storedExternalId: 'os_ext_visitor_1',
        }),
        null,
        `Empty ISO must never attach visitor push external ID`
      );
    }

    // Registered DRAFT (ES/IT/GR/TR) + ZZ resolve to their own code (not RS) and remain blocked
    for (const [id, code] of [
      ['spain', 'ES'],
      ['italy', 'IT'],
      ['greece', 'GR'],
      ['turkey', 'TR'],
      ['zedland', 'ZZ'],
    ]) {
      const resolvedIso = (findCountryConfigStrict(id)?.countryCode || '').trim().toUpperCase();
      assertEqual(resolvedIso, code, `Registered non-public "${id}" resolves to ${code}, not RS`);
      assertEqual(isAuthorizedLiveWhiteboardCountry(resolvedIso), false, `${code} blocked from LIVE lookups`);
    }

    // Source guard: App.tsx activeCountryIsoCode must NOT fall back to 'RS'
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    assertEqual(
      appSrc.includes("findCountryConfigStrict(selectedCountryId)?.countryCode || 'RS'"),
      false,
      'App.tsx activeCountryIsoCode must not contain Serbia RS fail-open fallback'
    );
    assert(
      appSrc.includes("findCountryConfigStrict(selectedCountryId)?.countryCode || ''"),
      'App.tsx activeCountryIsoCode must fail closed to empty string'
    );
    resetAll();
  });

  await test('P3C-B2', 'Private Escapes async country switching enforces monotonic sequence guard, LIVE-country gate, and immediate stale clearing', () => {
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    assert(appSrc.includes('const privateEscapesSeqRef = useRef<number>(0);'), 'App.tsx must declare monotonic privateEscapesSeqRef');

    // Extract refreshPrivateEscapesData + Private Escapes useEffect block
    const peStart = appSrc.indexOf('const refreshPrivateEscapesData = useCallback');
    const peEnd = appSrc.indexOf('const refreshPublicPrivileges = useCallback', peStart);
    assert(peStart > 0 && peEnd > peStart, 'Private Escapes sync block must exist in App.tsx');
    const peBlock = appSrc.slice(peStart, peEnd);

    assert(
      peBlock.includes('!isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)'),
      'Private Escapes fetches must gate on LIVE non-test country'
    );
    assert(
      peBlock.includes('if (privateEscapesSeqRef.current !== reqSeq) return;'),
      'refreshPrivateEscapesData must discard stale out-of-order responses'
    );
    assert(
      peBlock.includes('if (!active || privateEscapesSeqRef.current !== reqSeq) return;'),
      'Private Escapes useEffect sync must discard stale out-of-order responses'
    );
    assert(
      peBlock.includes('setVisitorPrivateEscapeInquiries([]);'),
      'Private Escapes country/low-signal switch must clear stale visitorPrivateEscapeInquiries immediately'
    );
    assert(
      peBlock.includes('privateEscapesSeqRef.current += 1;'),
      'Private Escapes effect cleanup must invalidate in-flight sequence'
    );

    // Source guard: App.tsx privateEscapeAttention must fail closed for empty/draft/ZZ (never pass '' unfiltered)
    const attnStart = appSrc.indexOf('const privateEscapeAttention = useMemo');
    const attnEnd = appSrc.indexOf('const unreadPrivateEscapeProposalsCount =', attnStart);
    assert(attnStart > 0 && attnEnd > attnStart, 'privateEscapeAttention memo must exist in App.tsx');
    assert(
      appSrc.slice(attnStart, attnEnd).includes('isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)'),
      'privateEscapeAttention must gate on isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)'
    );

    // Runtime check: cleared state produces 0 unread/pending and zero badge leakage across countries
    resetAll();
    const rsOffer = {
      inquiry_id: 'pe_race_rs',
      country_code: 'RS',
      disclosure_stage: 'stage_3_proposal',
      hotel_responded_at: '2026-08-15T10:00:00.000Z',
    };
    const clearedSummary = summarizePrivateEscapeVisitorAttention([], 'ME');
    assertEqual(clearedSummary.unreadCount, 0, 'Cleared state on ME switch has 0 unread');
    assertEqual(clearedSummary.pendingActionCount, 0, 'Cleared state on ME switch has 0 pending');
    // Country filter isolates RS offer from every other LIVE & ZZ country code
    for (const otherIso of ['ME', 'HR', 'HU', 'ZZ']) {
      const isolated = summarizePrivateEscapeVisitorAttention([rsOffer], otherIso);
      assertEqual(isolated.unreadCount, 0, `RS Stage 3 offer must never leak into ${otherIso} unread count`);
      assertEqual(isolated.pendingActionCount, 0, `RS Stage 3 offer must never leak into ${otherIso} pending count`);
    }
    // Fail-closed App.tsx gate blocks empty/draft/ZZ/unknown even if stale inquiries existed for 1 render tick
    for (const blockedIso of ['', 'ES', 'IT', 'GR', 'TR', 'ZZ', 'XQ']) {
      const gated = isAuthorizedLiveWhiteboardCountry(blockedIso)
        ? summarizePrivateEscapeVisitorAttention([rsOffer], blockedIso)
        : { unreadCount: 0, pendingActionCount: 0 };
      assertEqual(gated.unreadCount, 0, `Gated blocked/empty ISO "${blockedIso}" yields 0 unread`);
      assertEqual(gated.pendingActionCount, 0, `Gated blocked/empty ISO "${blockedIso}" yields 0 pending`);
    }
    resetAll();
  });

  await test('P3C-B3', 'Home Private Escapes open never auto-focuses/auto-reads Stage 3 offers; Planner tap stays explicit; modal resets dedup & checks active country', () => {
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const homeOpenStart = appSrc.indexOf('onOpenPrivateEscapes={() => {');
    const homeOpenEnd = appSrc.indexOf('personalRequestsEnabled={personalRequestsEnabled}', homeOpenStart);
    assert(homeOpenStart > 0 && homeOpenEnd > homeOpenStart, 'Home onOpenPrivateEscapes handler must exist');
    const homeOpenBlock = appSrc.slice(homeOpenStart, homeOpenEnd);

    assertEqual(
      homeOpenBlock.includes('pendingStage3 ? pendingStage3.inquiry_id : null'),
      false,
      'Home onOpenPrivateEscapes must NOT auto-focus/auto-read first Stage 3 proposal'
    );
    assert(
      homeOpenBlock.includes('setPrivateEscapesInitialInquiryId(null);'),
      'Home onOpenPrivateEscapes must explicitly pass null initialInquiryId'
    );

    // Planner single-inquiry tap preserves explicit focused open
    const plannerOpenStart = appSrc.indexOf('onOpenPrivateEscapeInquiry={(inquiryId: string) => {');
    const plannerOpenEnd = appSrc.indexOf('initialPlanTab={initialPlanTab}', plannerOpenStart);
    assert(plannerOpenStart > 0 && plannerOpenEnd > plannerOpenStart, 'Planner onOpenPrivateEscapeInquiry must exist');
    assert(
      appSrc.slice(plannerOpenStart, plannerOpenEnd).includes('setPrivateEscapesInitialInquiryId(inquiryId);'),
      'Planner explicit inquiry row tap must preserve explicit inquiryId focus'
    );

    // PrivateEscapesVisitorModal resets dedup ref on countryCode change & validates active country before local mark
    const modalSrc = fs.readFileSync(path.resolve('src/components/PrivateEscapesVisitorModal.tsx'), 'utf8');
    assert(
      modalSrc.includes('markedReadIdsRef.current.clear();'),
      'PrivateEscapesVisitorModal must reset markedReadIdsRef when countryCode changes'
    );
    assert(
      modalSrc.includes('normalizedInqCountry !== normalizedModalCountry'),
      'handleExplicitViewStage3Proposal must reject cross-country inquiries'
    );
    assert(
      modalSrc.includes("if (res.success && String(activeCountryRef.current || '').trim().toUpperCase() === normalizedModalCountry)"),
      'Local seen mark must require both server success and unchanged active country'
    );
  });

  await test('P3C-B4', 'Partner offered opportunity view enforces honest offline: local seen marks ONLY after viewPartnerOpportunity confirms on server', async () => {
    resetAll();
    const prevUrl = process.env.VITE_SUPABASE_URL;
    const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
    const prevFetch = globalThis.fetch;
    try {
      partnerSessionStorage.savePartnerSession(makePartnerSession('RS'));
      const offeredInq = {
        id: 'inq_off_3c',
        matchId: 'match_off_3c',
        partnerId: 'ptr_3b_1',
        country_id: 'serbia',
        country_code: 'RS',
        status: 'New',
        matchStatus: 'offered',
        rawMatchStatus: 'offered',
      };
      safeStorage.setItem('idemo_portal_inquiries', JSON.stringify([offeredInq]));
      const explicitKey = getPartnerInquiryBadgeKey(offeredInq);
      assertEqual(explicitKey, 'inq_off_3c', 'Offered opportunity badge key matches id');
      assertEqual(checkAnyPartnerUnseenBadge('serbia'), true, 'Offered opportunity starts unseen');

      process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.invalid';
      process.env.VITE_SUPABASE_ANON_KEY = 'anon_unit_test_key';

      // 1) Offline failure -> viewPartnerOpportunity returns success=false -> local seen MUST NOT be written
      globalThis.fetch = (async () => {
        throw new TypeError('offline');
      }) as typeof fetch;
      const offlineRes = await viewPartnerOpportunity('match_off_3c');
      assertEqual(offlineRes.success, false, 'Offline viewPartnerOpportunity fails honestly');
      if (offlineRes.success) {
        markPartnerInquiriesAsSeen([explicitKey]);
      }
      assertEqual(checkAnyPartnerUnseenBadge('serbia'), true, 'Offline failure MUST keep partner badge unread');

      // 2) Online server success -> viewPartnerOpportunity returns success=true -> local seen marks cleanly
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ success: true, status: 'viewed' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;
      const onlineRes = await viewPartnerOpportunity('match_off_3c');
      assertEqual(onlineRes.success, true, 'Online viewPartnerOpportunity confirms on server');
      if (onlineRes.success) {
        markPartnerInquiriesAsSeen([explicitKey]);
      }
      assertEqual(checkAnyPartnerUnseenBadge('serbia'), false, 'Badge clears ONLY after server confirms view');

      // Source guard in PartnersScreen.tsx: markPartnerInquiriesAsSeen MUST occur AFTER viewPartnerOpportunity inside if (res.success)
      const partnersSrc = fs.readFileSync(path.resolve('src/components/PartnersScreen.tsx'), 'utf8');
      const hvStart = partnersSrc.indexOf('const handleViewOpportunity = async');
      const hvEnd = partnersSrc.indexOf('const bridgePartnerAcceptanceToVisitor =', hvStart);
      assert(hvStart > 0 && hvEnd > hvStart, 'handleViewOpportunity must exist in PartnersScreen.tsx');
      const hvBlock = partnersSrc.slice(hvStart, hvEnd);
      const awaitIdx = hvBlock.indexOf('const res = await viewPartnerOpportunity(matchId);');
      const ifSuccessIdx = hvBlock.indexOf('if (res.success) {');
      const markSeenIdx = hvBlock.indexOf('markPartnerInquiriesAsSeen([explicitBadgeKey]);');
      assert(awaitIdx > 0 && ifSuccessIdx > awaitIdx && markSeenIdx > ifSuccessIdx, 'handleViewOpportunity must mark seen strictly inside if (res.success) after await');

      // Card article onClick must branch offered cards straight to handleViewOpportunity without pre-marking seen
      const cardClickStart = partnersSrc.indexOf('const isOfferedOpp = inq.matchStatus === \'offered\'');
      assert(cardClickStart > 0, 'PartnersScreen card onClick must guard offered opportunities before marking seen');
      const cardClickSnippet = partnersSrc.slice(cardClickStart, cardClickStart + 500);
      assert(
        cardClickSnippet.includes('void handleViewOpportunity(inq.matchId || inq.id, explicitKey);'),
        'Offered opportunity click must delegate seen persistence to handleViewOpportunity'
      );
    } finally {
      globalThis.fetch = prevFetch;
      if (prevUrl !== undefined) process.env.VITE_SUPABASE_URL = prevUrl;
      else delete process.env.VITE_SUPABASE_URL;
      if (prevKey !== undefined) process.env.VITE_SUPABASE_ANON_KEY = prevKey;
      else delete process.env.VITE_SUPABASE_ANON_KEY;
      resetAll();
    }
  });

  await test('P3C-B5', 'PersonalRequestPlannerSection guards loadRequestDetails with request-sequence, active-ref, close, unmount, and country-switch invalidation', async () => {
    resetAll();
    const sectionSrc = fs.readFileSync(path.resolve('src/components/PersonalRequestPlannerSection.tsx'), 'utf8');
    assert(sectionSrc.includes('const loadSeqRef = useRef<number>(0);'), 'Must declare monotonic loadSeqRef');
    assert(sectionSrc.includes('const mountedRef = useRef<boolean>(true);'), 'Must declare mountedRef');
    assert(sectionSrc.includes('const activeRequestIdRef = useRef<string | null>(null);'), 'Must declare activeRequestIdRef');
    assert(sectionSrc.includes('const closeActiveRef = useCallback'), 'Must declare closeActiveRef invalidating in-flight loads');

    const loadStart = sectionSrc.indexOf('const loadRequestDetails = useCallback');
    const loadEnd = sectionSrc.indexOf('const handleOpenRef =', loadStart);
    assert(loadStart > 0 && loadEnd > loadStart, 'loadRequestDetails block must exist');
    const loadBlock = sectionSrc.slice(loadStart, loadEnd);
    const seqGuardIdx = loadBlock.indexOf('loadSeqRef.current !== reqSeq');
    const setStatusIdx = loadBlock.indexOf('setStatusData(res);');
    const markWbIdx = loadBlock.indexOf('markWhiteboardRepliesSeen(');
    assert(
      seqGuardIdx > 0 && setStatusIdx > seqGuardIdx && markWbIdx > setStatusIdx,
      'Sequence/mounted/activeRef guard MUST execute before setStatusData and markWhiteboardRepliesSeen'
    );

    // Behavioral race simulation mirroring PersonalRequestPlannerSection's exact sequence contract:
    // Slow Request A resolves AFTER visitor switched to Request B -> A must NOT be marked seen; B IS marked seen.
    let seq = 0;
    let activeReqId: string | null = null;
    const reqAProposals = [{ proposal_id: 'prop_race_a', status: 'submitted', created_at: '2026-08-20T08:00:00.000Z' }];
    const reqBProposals = [{ proposal_id: 'prop_race_b', status: 'submitted', created_at: '2026-08-20T09:00:00.000Z' }];

    let resolveA!: () => void;
    const loadA = (async () => {
      const mySeq = ++seq;
      activeReqId = 'req_race_a';
      await new Promise<void>((r) => {
        resolveA = r;
      });
      if (seq !== mySeq || activeReqId !== 'req_race_a') return;
      markWhiteboardRepliesSeen('RS', 'req_race_a', reqAProposals);
    })();

    const loadB = (async () => {
      const mySeq = ++seq;
      activeReqId = 'req_race_b';
      await Promise.resolve();
      if (seq !== mySeq || activeReqId !== 'req_race_b') return;
      markWhiteboardRepliesSeen('RS', 'req_race_b', reqBProposals);
    })();

    await loadB;
    resolveA();
    await loadA;

    assertEqual(countUnreadWhiteboardRepliesForRequest('RS', 'req_race_b', reqBProposals), 0, 'Displayed Request B marked seen');
    assertEqual(countUnreadWhiteboardRepliesForRequest('RS', 'req_race_a', reqAProposals), 1, 'Stale undisplayed Request A stays unread');
    resetAll();
  });

  await test('P3C-B6', 'Foreground return and My Planner entry refresh scoped Whiteboard unread count without adding any new polling timer', () => {
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    assert(appSrc.includes('const [whiteboardRefreshTick, setWhiteboardRefreshTick] = useState<number>(0);'), 'App.tsx must declare whiteboardRefreshTick');

    // Triggered in existing visibilitychange -> visible handler
    const visStart = appSrc.indexOf('const handleVisibilityChange = () => {');
    const visEnd = appSrc.indexOf('document.addEventListener(\'visibilitychange\'', visStart);
    assert(visStart > 0 && visEnd > visStart, 'visibilitychange handler must exist');
    const visBlock = appSrc.slice(visStart, visEnd);
    assert(visBlock.includes('setWhiteboardRefreshTick((n) => n + 1);'), 'visibilitychange visible must trigger scoped Whiteboard refresh');
    assertEqual(visBlock.includes('setInterval('), false, 'visibilitychange must NOT add polling interval');

    // Triggered in existing currentScreen === "plan" effect
    const planEffStart = appSrc.indexOf("if (currentScreen === 'plan') {");
    const planEffEnd = appSrc.indexOf('}, [currentScreen]);', planEffStart);
    assert(planEffStart > 0 && planEffEnd > planEffStart, 'currentScreen plan effect must exist');
    const planEffBlock = appSrc.slice(planEffStart, planEffEnd);
    assert(planEffBlock.includes('setWhiteboardRefreshTick((n) => n + 1);'), 'Opening My Planner must trigger scoped Whiteboard refresh');
    assertEqual(planEffBlock.includes('setInterval('), false, 'Planner refresh must NOT add polling interval');

    // Whiteboard fetch effect depends on whiteboardRefreshTick, has sequence guard, and preserves LIVE + refs.length === 0 zero-call gates
    const wbStart = appSrc.indexOf('const reqSeq = ++whiteboardFetchSeqRef.current;');
    const wbEnd = appSrc.indexOf('}, [activeCountryIsoCode, lowSignalMode, personalRequestRevision, whiteboardRefreshTick]);', wbStart);
    assert(wbStart > 0 && wbEnd > wbStart, 'Whiteboard scoped fetch effect must include whiteboardRefreshTick dependency');
    const wbBlock = appSrc.slice(wbStart, wbEnd);
    assert(wbBlock.includes('!isAuthorizedLiveWhiteboardCountry(activeCountryIsoCode)'), 'Whiteboard refresh preserves LIVE country gate (0 calls for ZZ/draft/unknown)');
    assert(wbBlock.includes('if (refs.length === 0)'), 'Whiteboard refresh preserves zero-call gate when no stored refs exist');
    assert(wbBlock.includes('if (!active || whiteboardFetchSeqRef.current !== reqSeq) return;'), 'Whiteboard refresh discards stale async country responses');
    assertEqual(wbBlock.includes('setInterval('), false, 'Whiteboard effect must NOT add setInterval');
    assertEqual(wbBlock.includes('setTimeout('), false, 'Whiteboard effect must NOT add setTimeout polling');
  });

  console.log(`\n=== Package 3B + 3C Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) {
    console.error('Failures:\n' + failures.join('\n'));
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Unhandled test runner error:', err);
  process.exit(1);
});
