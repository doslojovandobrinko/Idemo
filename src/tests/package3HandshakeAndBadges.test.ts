/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 3A Scoped Behavioral Verification Suite
 *
 * Directly invokes real exported production helpers and services (zero duplicated logic,
 * zero real network/notification traffic):
 *  - Group 1: Authorized synthetic DEV boundary & partner action safeguards
 *  - Group 2: Response-scoped seen/reset keys & Safeguard 4/6 proposal persistence
 *  - Group 3: Destination-local date/time windows, DST, midnight rollover & non-destructive expiry
 *  - Group 4: Visitor action duplicate-submit locks, network uncertainty & server-origin counterproposals
 *  - Group 5: 9-country (4 LIVE + 4 DRAFT + ZZ synthetic) + dynamic registry isolation
 */

import {
  buildDestinationLocalTimeWindow,
  buildProposalSeenSignature,
  buildSanitizedSyntheticBridgeProposal,
  evaluateProposalExpiry,
  formatDestinationScheduleWindow,
  formatDestinationTimestamp,
  isAuthorizedSyntheticDevContext,
  isProposalSignatureSeen,
  isSyntheticMockCountry,
  parseStrictWallClockTime,
  resolveDestinationTimeZoneSafe,
  resolvePartnerOpportunityCountry,
  resolveServerCounterProposal,
  sanitizeSeenSignatureForWrite,
  UNAVAILABLE_PROPOSAL_SEEN_SIG,
  type CachedProposalWithLifecycleMeta,
} from '../lib/proposalLifecycleUtils';
import {
  clearInquiryHistory,
  getAllInquiriesV2,
  getCachedProposalByServerId,
  getSeenProposals,
  getUnreadProposalsCount,
  getVisitorCredential,
  isProposalSeen,
  markProposalAsSeen,
  removeSeenProposal,
  removeVisitorCredential,
  saveInquiryRecordV2,
  saveVisitorCredential,
  updateInquiryCachedProposalV2,
} from '../lib/inquiryStorage';
import {
  cancelInquiry,
  counterProposal,
  markProposalReadOnBackend,
  requestAlternativeProposal,
  validateInquiryCountryRouting,
} from '../lib/inquiryService';
import {
  acceptPartnerCounterOffer,
  acceptPartnerOpportunity,
  declinePartnerCounterOffer,
  declinePartnerOpportunity,
  proposePartnerAlternative,
  withdrawPartnerOpportunity,
} from '../lib/partnerService';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';
import { safeStorage } from '../lib/safeStorage';
import {
  clearDynamicCountryConfigs,
  registerDynamicCountryConfig,
  type CountryConfig,
} from '../config/countries';
import type { InquiryRecordV2 } from '../types';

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

function makeInquiryRecord(overrides: Partial<InquiryRecordV2> & { server_inquiry_id: string }): InquiryRecordV2 {
  const { server_inquiry_id, ...rest } = overrides;
  return {
    local_queue_id: overrides.local_queue_id || `local_${server_inquiry_id}`,
    server_inquiry_id,
    public_reference_code: overrides.public_reference_code || `IDM-${server_inquiry_id.slice(-4).toUpperCase()}`,
    recommendation_id: overrides.recommendation_id || 'rec_test_1',
    recommendation_db_id: overrides.recommendation_db_id || 'db_test_1',
    recommendation_title: overrides.recommendation_title || 'Danube Gorge Private Visit',
    visitor_name: overrides.visitor_name || 'Test Traveler',
    visitor_notes: overrides.visitor_notes || 'Looking for a private guided visit.',
    requested_start_at: overrides.requested_start_at || '2026-08-15T08:00:00.000Z',
    requested_end_at: overrides.requested_end_at || '2026-08-15T10:00:00.000Z',
    preferred_date: overrides.preferred_date || '2026-08-15',
    preferred_time: overrides.preferred_time || '10:00',
    client_request_id: overrides.client_request_id || `req_${server_inquiry_id}`,
    country_id: overrides.country_id || 'serbia',
    country_code: overrides.country_code || 'RS',
    created_at: overrides.created_at || new Date().toISOString(),
    status: overrides.status || 'submitted',
    server_status: overrides.server_status || 'awaiting_visitor',
    is_server_authoritative: true,
    ...rest,
  };
}

function makePartnerSession(sessionToken = 'real_partner_token_abc') {
  const now = Date.now();
  return {
    sessionToken,
    partnerId: 'ptr_1',
    publicCode: 'IDM-BG01',
    name: 'Belgrade Guide',
    countryCode: 'RS',
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 3600_000).toISOString(),
  };
}

function makeDraftCountryConfig(
  id: string,
  countryCode: string,
  name: string,
  ianaTimeZone: string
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
    publicLaunchStatus: 'STUDIO_DRAFT',
    allowFranchiseDirectPublishByDefault: false,
    wheelImage: '/idemo_hero_custom.png',
    wheelImageAlt: `IDEMO ${name}`,
    heroHeadline: { en: name },
    serviceAreas: [{ slug: `${countryCode.toLowerCase()}_capital`, nameEn: name, nameLocal: name }],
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

const DRAFT_COUNTRIES: CountryConfig[] = [
  makeDraftCountryConfig('spain', 'ES', 'Spain', 'Europe/Madrid'),
  makeDraftCountryConfig('italy', 'IT', 'Italy', 'Europe/Rome'),
  makeDraftCountryConfig('greece', 'GR', 'Greece', 'Europe/Athens'),
  makeDraftCountryConfig('turkey', 'TR', 'Turkey', 'Europe/Istanbul'),
];

function makeProposal(overrides?: Partial<CachedProposalWithLifecycleMeta>): CachedProposalWithLifecycleMeta {
  return {
    schema_version: 1,
    match_id: 'match_alpha',
    response_id: 'resp_001',
    response_type: 'accept_as_requested',
    message: 'We can host your group at 10:00 Belgrade time.',
    proposed_start_at: '2026-08-15T08:00:00.000Z',
    proposed_end_at: '2026-08-15T10:00:00.000Z',
    visitor_read_at: null,
    expires_at: '2026-08-16T08:00:00.000Z',
    partner_name: 'Belgrade River Guides',
    partner_code: 'IDM-BG01',
    partner_photo_url: 'https://cdn.example.invalid/approved-partner.jpg',
    partner_intro: 'Licensed local river specialist operating along the Danube.',
    contact_phone: null,
    contact_email: null,
    cached_at: Date.now(),
    ...overrides,
  };
}

function resetAllStorage(): void {
  clearInquiryHistory();
  safeStorage.removeItem('idemo_seen_proposals_v1');
  safeStorage.removeItem('idemo_visitor_credentials_v1');
  partnerSessionStorage.clearPartnerSession();
}

const DYNAMIC_PORTUGAL_CONFIG: CountryConfig = {
  id: 'portugal',
  countryCode: 'PT',
  brandTitle: 'IDEMO PORTUGAL',
  name: { en: 'Portugal' },
  nativeName: 'Portugal',
  currencyCode: 'EUR',
  currencySymbol: '€',
  phonePrefix: '+351',
  ianaTimeZone: 'Europe/Lisbon',
  defaultCenter: { lat: 38.7223, lng: -9.1393 },
  publicLaunchStatus: 'LIVE',
  allowFranchiseDirectPublishByDefault: false,
  wheelImage: '/idemo_hero_custom.png',
  wheelImageAlt: 'IDEMO Portugal',
  heroHeadline: { en: 'Portugal' },
  serviceAreas: [
    { slug: 'pt_lisbon', nameEn: 'Lisbon', nameLocal: 'Lisboa' },
    { slug: 'pt_porto', nameEn: 'Porto', nameLocal: 'Porto' },
  ],
  partnerMeta: {
    taxIdLabel: 'NIF',
    taxIdDigits: '9 digits',
    sampleDomain: 'lisbon-guides.pt',
    defaultLanguageName: 'Portuguese',
    ambulanceNumber: '112',
    partnerHeroFallback: '/idemo_hero_custom.png',
    sampleDestinations: 'Lisbon, Porto',
  },
};

const SYNTHETIC_ZZ_CONFIG: CountryConfig = {
  id: 'zedland',
  countryCode: 'ZZ',
  brandTitle: 'IDEMO ZEDLAND',
  name: { en: 'Zedland (Synthetic Test)' },
  nativeName: 'Zedland',
  currencyCode: 'EUR',
  currencySymbol: '€',
  phonePrefix: '+999',
  ianaTimeZone: 'UTC',
  defaultCenter: { lat: 0, lng: 0 },
  isTestCountry: true,
  publicLaunchStatus: 'STUDIO_DRAFT',
  allowFranchiseDirectPublishByDefault: false,
  wheelImage: '/idemo_hero_custom.png',
  wheelImageAlt: 'IDEMO Zedland Synthetic',
  heroHeadline: { en: 'Zedland Synthetic' },
  serviceAreas: [{ slug: 'zz_central', nameEn: 'Synthetic Zone', nameLocal: 'Synthetic Zone' }],
  partnerMeta: {
    taxIdLabel: 'TEST-ID',
    taxIdDigits: '6 digits',
    sampleDomain: 'zz.example.invalid',
    defaultLanguageName: 'English',
    ambulanceNumber: '112',
    partnerHeroFallback: '/idemo_hero_custom.png',
    sampleDestinations: 'Synthetic Zone',
  },
};

async function run(): Promise<void> {
  console.log('=== IDEMO Package 3A Behavioral Verification Suite ===');

  // ---------------------------------------------------------------------------
  // GROUP 1: Authorized Synthetic DEV Boundary & Partner Action Safeguards
  // ---------------------------------------------------------------------------

  await test('P3A-SYNTH-01', 'Production mode (isDevOverride=false) NEVER authorizes synthetic DEV context even with mock markers', () => {
    assertEqual(
      isAuthorizedSyntheticDevContext({
        isDevOverride: false,
        sessionToken: 'mock_session_abc',
        matchId: 'local_match_123',
        explicitSyntheticHarness: true,
      }),
      false,
      'Production must always deny synthetic shortcut'
    );
  });

  await test('P3A-SYNTH-02', 'DEV alone (ordinary session/matchId) does NOT authorize synthetic DEV shortcuts', () => {
    assertEqual(
      isAuthorizedSyntheticDevContext({
        isDevOverride: true,
        sessionToken: 'real_jwt_token_xyz',
        matchId: '9f8e7d6c-5b4a-3210-9876-543210abcdef',
      }),
      false,
      'Ordinary DEV requests must not trigger synthetic shortcuts'
    );
    assertEqual(
      isAuthorizedSyntheticDevContext({ isDevOverride: true }),
      false,
      'Bare DEV without explicit synthetic marker must fail closed'
    );
  });

  await test('P3A-SYNTH-03', 'DEV + explicit synthetic markers (mock_session_, local_match_, dev_fixture_, zz_synth_, explicitSyntheticHarness) authorizes synthetic context', () => {
    assertEqual(
      isAuthorizedSyntheticDevContext({ isDevOverride: true, sessionToken: 'mock_session_p3a' }),
      true,
      'mock_session_ in DEV should be authorized'
    );
    assertEqual(
      isAuthorizedSyntheticDevContext({ isDevOverride: true, matchId: 'local_match_p3a' }),
      true,
      'local_match_ in DEV should be authorized'
    );
    assertEqual(
      isAuthorizedSyntheticDevContext({ isDevOverride: true, matchId: 'zz_synth_match_1' }),
      true,
      'zz_synth_ in DEV should be authorized'
    );
    assertEqual(
      isAuthorizedSyntheticDevContext({ isDevOverride: true, explicitSyntheticHarness: true }),
      true,
      'explicitSyntheticHarness in DEV should be authorized'
    );
  });

  await test('P3A-SYNTH-04', 'buildSanitizedSyntheticBridgeProposal denies non-synthetic contexts and strips contacts/drafts when authorized', () => {
    const deniedProd = buildSanitizedSyntheticBridgeProposal({
      isDevOverride: false,
      sessionToken: 'mock_session_1',
      serverInquiryId: 'inq_1',
      matchId: 'local_match_1',
      responseId: 'resp_1',
      partnerName: 'Test Partner',
      partnerCode: 'IDM-TP01',
      publishedIntro: 'Approved published intro.',
      message: 'Accepted.',
      responseType: 'accept_as_requested',
    });
    assertEqual(deniedProd, null, 'Must return null outside DEV');

    const deniedOrdinaryDev = buildSanitizedSyntheticBridgeProposal({
      isDevOverride: true,
      sessionToken: 'real_session_1',
      serverInquiryId: 'inq_1',
      matchId: 'uuid_match_1',
      responseId: 'resp_1',
      partnerName: 'Test Partner',
      partnerCode: 'IDM-TP01',
      publishedIntro: 'Approved published intro.',
      message: 'Accepted.',
      responseType: 'accept_as_requested',
    });
    assertEqual(deniedOrdinaryDev, null, 'Must return null for ordinary DEV request');

    const sanitized = buildSanitizedSyntheticBridgeProposal({
      isDevOverride: true,
      sessionToken: 'mock_session_1',
      serverInquiryId: 'inq_1',
      matchId: 'zz_synth_match_1',
      responseId: 'resp_1',
      partnerName: 'Synthetic Host',
      partnerCode: 'IDM-ZZ01',
      publishedPhotoUrl: null,
      publishedIntro: null,
      message: 'Ready at 10:00.',
      responseType: 'accept_as_requested',
    });
    assert(sanitized !== null, 'Authorized synthetic context should produce sanitized proposal');
    assertEqual(sanitized!.contact_phone, null, 'Pre-confirmation contact_phone must ALWAYS be null');
    assertEqual(sanitized!.contact_email, null, 'Pre-confirmation contact_email must ALWAYS be null');
    assertEqual(sanitized!.partner_intro, null, 'Must never fabricate default intro when publishedIntro is null');
    assertEqual(sanitized!.partner_photo_url, null, 'Must never fabricate fallback photo URL');
  });

  await test('P3A-PARTNER-01', 'Partner actions fail closed with CONFIG_ERROR when VITE_SUPABASE_URL is missing in non-synthetic session', async () => {
    resetAllStorage();
    const prevUrl = process.env.VITE_SUPABASE_URL;
    const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
    try {
      delete process.env.VITE_SUPABASE_URL;
      delete process.env.VITE_SUPABASE_ANON_KEY;

      partnerSessionStorage.savePartnerSession(makePartnerSession('real_partner_token_abc'));

      const r1 = await acceptPartnerOpportunity('real_match_001', 'Happy to host');
      assertEqual(r1.success, false, 'acceptPartnerOpportunity must fail closed without backend URL');
      assert(String(r1.error || '').includes('CONFIG_ERROR'), `Expected CONFIG_ERROR, got ${r1.error}`);

      const r2 = await declinePartnerOpportunity('real_match_001', 'Fully booked');
      assertEqual(r2.success, false, 'declinePartnerOpportunity must fail closed');
      assert(String(r2.error || '').includes('CONFIG_ERROR'), `Expected CONFIG_ERROR on decline`);

      const r3 = await proposePartnerAlternative(
        'real_match_001',
        '2026-08-15T08:00:00.000Z',
        '2026-08-15T10:00:00.000Z',
        '10:00 Belgrade time'
      );
      assertEqual(r3.success, false, 'proposePartnerAlternative must fail closed');
      assert(String(r3.error || '').includes('CONFIG_ERROR'), `Expected CONFIG_ERROR on propose_alternative`);

      const r4 = await acceptPartnerCounterOffer('real_match_001', 'Agreed');
      assertEqual(r4.success, false, 'acceptPartnerCounterOffer must fail closed');

      const r5 = await declinePartnerCounterOffer('real_match_001', 'Unavailable');
      assertEqual(r5.success, false, 'declinePartnerCounterOffer must fail closed');

      const r6 = await withdrawPartnerOpportunity('real_match_001', 'Schedule conflict');
      assertEqual(r6.success, false, 'withdrawPartnerOpportunity must fail closed');
    } finally {
      if (prevUrl !== undefined) process.env.VITE_SUPABASE_URL = prevUrl;
      if (prevKey !== undefined) process.env.VITE_SUPABASE_ANON_KEY = prevKey;
      resetAllStorage();
    }
  });

  await test('P3A-PARTNER-02', 'proposePartnerAlternative rejects invalid/non-positive schedule windows before hitting network', async () => {
    resetAllStorage();
    const prevUrl = process.env.VITE_SUPABASE_URL;
    const prevFetch = globalThis.fetch;
    let fetchCalls = 0;
    try {
      process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.invalid';
      partnerSessionStorage.savePartnerSession(makePartnerSession('real_partner_token_abc'));
      globalThis.fetch = (async () => {
        fetchCalls++;
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }) as typeof fetch;

      const zeroDur = await proposePartnerAlternative(
        'match_dur_1',
        '2026-08-15T10:00:00.000Z',
        '2026-08-15T10:00:00.000Z',
        'Same start and end'
      );
      assertEqual(zeroDur.success, false, 'Zero-duration alternative must be rejected');
      assertEqual(fetchCalls, 0, 'Must not dispatch network request on zero-duration window');

      const invalidStr = await proposePartnerAlternative(
        'match_dur_2',
        'not-a-date',
        '2026-08-15T12:00:00.000Z',
        'Bad start'
      );
      assertEqual(invalidStr.success, false, 'Invalid timestamp must be rejected');
      assertEqual(fetchCalls, 0, 'Must not dispatch network request on invalid timestamp');
    } finally {
      globalThis.fetch = prevFetch;
      if (prevUrl !== undefined) process.env.VITE_SUPABASE_URL = prevUrl;
      else delete process.env.VITE_SUPABASE_URL;
      resetAllStorage();
    }
  });

  await test('P3A-PARTNER-03', 'Partner actions deduplicate concurrent duplicate submits and surface NETWORK_FAILURE honestly', async () => {
    resetAllStorage();
    const prevUrl = process.env.VITE_SUPABASE_URL;
    const prevFetch = globalThis.fetch;
    let fetchCalls = 0;
    try {
      process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.invalid';
      partnerSessionStorage.savePartnerSession(makePartnerSession('real_partner_token_dup'));

      globalThis.fetch = (async () => {
        fetchCalls++;
        await new Promise((r) => setTimeout(r, 20));
        return new Response(
          JSON.stringify({ success: true, match_id: 'match_dup_1', response_id: 'resp_99', status: 'accepted' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const [resA, resB] = await Promise.all([
        acceptPartnerOpportunity('match_dup_1', 'Confirming'),
        acceptPartnerOpportunity('match_dup_1', 'Confirming'),
      ]);
      assertEqual(fetchCalls, 1, 'Concurrent duplicate accept clicks must coalesce into 1 network call');
      assertEqual(resA.success, true, 'First promise resolves with server result');
      assertEqual(resB.success, true, 'Coalesced second promise resolves with identical result');
      assertEqual(resA.response_id, 'resp_99', 'Response ID preserved');

      // Now simulate network outage -> honest NETWORK_FAILURE, no fabricated success
      globalThis.fetch = (async () => {
        throw new TypeError('Failed to fetch');
      }) as typeof fetch;

      const netRes = await withdrawPartnerOpportunity('match_net_1', 'Offline test');
      assertEqual(netRes.success, false, 'Offline failure must not fabricate success');
      assert(String(netRes.error || '').startsWith('NETWORK_FAILURE:'), `Expected NETWORK_FAILURE prefix, got ${netRes.error}`);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevUrl !== undefined) process.env.VITE_SUPABASE_URL = prevUrl;
      else delete process.env.VITE_SUPABASE_URL;
      resetAllStorage();
    }
  });

  // ---------------------------------------------------------------------------
  // GROUP 2: Response-Scoped Seen/Reset Keys & Safeguard 4/6 Persistence
  // ---------------------------------------------------------------------------

  await test('P3A-SEEN-01', 'Blank or legacy wildcard "seen" signatures are rejected and never written to storage', () => {
    resetAllStorage();
    assertEqual(buildProposalSeenSignature('', 'resp_1'), null, 'Missing matchId returns null');
    assertEqual(buildProposalSeenSignature('match_1', ''), null, 'Missing responseId returns null');
    assertEqual(buildProposalSeenSignature('match_1', 'resp_1'), 'match_1_resp_1', 'Valid tuple formats cleanly');

    assertEqual(sanitizeSeenSignatureForWrite(''), null, 'Blank rejected');
    assertEqual(sanitizeSeenSignatureForWrite('seen'), null, 'Legacy blanket "seen" rejected');
    assertEqual(isProposalSignatureSeen('seen', 'match_1_resp_1'), false, 'Stored "seen" must never match real signature');

    markProposalAsSeen('inq_wild_1');
    markProposalAsSeen('inq_wild_1', 'seen');
    const stored = getSeenProposals();
    assertEqual(stored['inq_wild_1'], undefined, 'Blank and "seen" must not be persisted');
    assertEqual(isProposalSeen('inq_wild_1', 'match_1_resp_1'), false, 'Real signature remains unseen');
  });

  await test('P3A-SEEN-02', 'Legacy stored "seen" in safeStorage does NOT suppress unread count; new response_id or rematch resets unread', () => {
    resetAllStorage();
    const inqId = 'inq_scope_001';
    saveInquiryRecordV2(makeInquiryRecord({ server_inquiry_id: inqId, country_id: 'serbia', country_code: 'RS' }));
    updateInquiryCachedProposalV2(inqId, makeProposal({ match_id: 'm1', response_id: 'r1' }));

    // Inject legacy blanket 'seen' directly into storage as an existing browser might have
    safeStorage.setItem('idemo_seen_proposals_v1', JSON.stringify({ [inqId]: 'seen' }));
    assertEqual(isProposalSeen(inqId, 'm1_r1'), false, 'Legacy blanket "seen" must NOT silence m1_r1');
    assertEqual(getUnreadProposalsCount('serbia'), 1, 'Unread badge count must still be 1 with legacy "seen"');

    // Mark exact m1_r1 seen -> unread drops to 0
    markProposalAsSeen(inqId, 'm1_r1');
    assertEqual(isProposalSeen(inqId, 'm1_r1'), true, 'Exact signature m1_r1 should now be seen');
    assertEqual(getUnreadProposalsCount('serbia'), 0, 'Unread count drops to 0 once exact response is read');

    // Same match_id, NEW response_id (e.g. partner revised/counter-responded) -> immediately unread again!
    updateInquiryCachedProposalV2(inqId, makeProposal({ match_id: 'm1', response_id: 'r2', message: 'Updated time' }));
    assertEqual(isProposalSeen(inqId, 'm1_r2'), false, 'New response_id r2 on same match must be unseen');
    assertEqual(getUnreadProposalsCount('serbia'), 1, 'Unread count rises back to 1 for new response_id');

    // Mark m1_r2 seen, then rematch to new partner m2_r1 -> immediately unread again!
    markProposalAsSeen(inqId, 'm1_r2');
    assertEqual(getUnreadProposalsCount('serbia'), 0, 'm1_r2 now read');
    updateInquiryCachedProposalV2(inqId, makeProposal({ match_id: 'm2', response_id: 'r1', partner_name: 'Second Partner' }));
    assertEqual(getUnreadProposalsCount('serbia'), 1, 'Rematch m2_r1 immediately triggers unread badge');

    // UNAVAILABLE_PROPOSAL_SEEN_SIG works strictly without blocking a real proposal signature
    markProposalAsSeen(inqId, UNAVAILABLE_PROPOSAL_SEEN_SIG);
    assertEqual(isProposalSeen(inqId, UNAVAILABLE_PROPOSAL_SEEN_SIG), true, 'Unavailable sentinel matches itself');
    assertEqual(isProposalSeen(inqId, 'm2_r1'), false, 'Unavailable sentinel does not silence real proposal m2_r1');
    removeSeenProposal(inqId);
    resetAllStorage();
  });

  await test('P3A-CACHE-01', 'updateInquiryCachedProposalV2 preserves expires_at & has_countered on same identity and resets on new response_id', () => {
    resetAllStorage();
    const inqId = 'inq_meta_001';
    saveInquiryRecordV2(makeInquiryRecord({ server_inquiry_id: inqId }));

    updateInquiryCachedProposalV2(
      inqId,
      makeProposal({
        match_id: 'm_meta',
        response_id: 'r_v1',
        expires_at: '2026-09-01T12:00:00.000Z',
        has_countered: true,
        counter_proposed_start_at: '2026-09-02T09:00:00.000Z',
        counter_proposed_end_at: '2026-09-02T11:00:00.000Z',
      })
    );

    // Subsequent poll of same identity omitting optional client-tracked has_countered preserves it
    updateInquiryCachedProposalV2(
      inqId,
      makeProposal({
        match_id: 'm_meta',
        response_id: 'r_v1',
        expires_at: undefined,
        has_countered: undefined,
      })
    );
    const sameIdCached = getCachedProposalByServerId(inqId) as CachedProposalWithLifecycleMeta | null;
    assert(sameIdCached !== null, 'Cached proposal exists');
    assertEqual(sameIdCached!.expires_at, '2026-09-01T12:00:00.000Z', 'expires_at preserved across same identity poll');
    assertEqual(sameIdCached!.has_countered, true, 'has_countered preserved across reload/poll for same identity');
    assertEqual(sameIdCached!.counter_proposed_start_at, '2026-09-02T09:00:00.000Z', 'counter start preserved');

    // New response_id clears stale has_countered / counter timestamps
    updateInquiryCachedProposalV2(
      inqId,
      makeProposal({
        match_id: 'm_meta',
        response_id: 'r_v2',
        expires_at: '2026-09-05T12:00:00.000Z',
      })
    );
    const nextIdCached = getCachedProposalByServerId(inqId) as CachedProposalWithLifecycleMeta | null;
    assertEqual(nextIdCached!.expires_at, '2026-09-05T12:00:00.000Z', 'New response expires_at applied');
    assertEqual(nextIdCached!.has_countered, undefined, 'Stale has_countered cleared on new response_id');
    assertEqual(nextIdCached!.counter_proposed_start_at, undefined, 'Stale counter start cleared on new response_id');
    resetAllStorage();
  });

  // ---------------------------------------------------------------------------
  // GROUP 3: Destination-Local Date/Time Windows, DST, Midnight Rollover & Expiry
  // ---------------------------------------------------------------------------

  await test('P3A-TIME-01', 'parseStrictWallClockTime & buildDestinationLocalTimeWindow reject free text, 25:00, and invalid dates without throwing', () => {
    assertEqual(parseStrictWallClockTime('Morning').valid, false, '"Morning" must fail safely');
    assertEqual(parseStrictWallClockTime('25:00').valid, false, '"25:00" must fail safely');
    assertEqual(parseStrictWallClockTime('10:60').valid, false, '"10:60" must fail safely');
    assertEqual(parseStrictWallClockTime('9:05').normalized, '09:05', '9:05 normalizes cleanly');

    const badTime = buildDestinationLocalTimeWindow({
      dateIso: '2026-08-15',
      timeHHMM: 'Morning',
      durationHours: 2,
      countryInput: 'RS',
    });
    assertEqual(badTime.ok, false, 'Free-text time returns ok=false instead of throwing RangeError');

    const badDate = buildDestinationLocalTimeWindow({
      dateIso: '2026-02-30',
      timeHHMM: '10:00',
      durationHours: 2,
      countryInput: 'RS',
    });
    assertEqual(badDate.ok, false, 'Non-existent Feb 30 date returns ok=false');
  });

  await test('P3A-TIME-02', 'Destination-local wall clock accurately applies Europe/Belgrade CEST (+02:00) & CET (+01:00) and rolls cleanly past midnight', () => {
    // Summer DST (CEST = UTC+2): 2026-08-15 10:00 Belgrade = 08:00Z .. 10:00Z
    const summer = buildDestinationLocalTimeWindow({
      dateIso: '2026-08-15',
      timeHHMM: '10:00',
      durationHours: 2,
      countryInput: 'RS',
    });
    assertEqual(summer.ok, true, 'Summer Belgrade window succeeds');
    assertEqual(summer.timeZone, 'Europe/Belgrade', 'Uses Belgrade IANA timezone');
    assertEqual(summer.startIso, '2026-08-15T08:00:00.000Z', 'CEST 10:00 = 08:00Z (not 10:00Z)');
    assertEqual(summer.endIso, '2026-08-15T10:00:00.000Z', '2h duration ends at 10:00Z');

    // Winter Standard (CET = UTC+1): 2026-01-15 10:00 Belgrade = 09:00Z .. 11:00Z
    const winter = buildDestinationLocalTimeWindow({
      dateIso: '2026-01-15',
      timeHHMM: '10:00',
      durationHours: 2,
      countryInput: 'RS',
    });
    assertEqual(winter.ok, true, 'Winter Belgrade window succeeds');
    assertEqual(winter.startIso, '2026-01-15T09:00:00.000Z', 'CET 10:00 = 09:00Z');
    assertEqual(winter.endIso, '2026-01-15T11:00:00.000Z', 'Winter end = 11:00Z');

    // Midnight rollover: 23:00 + 2h in Belgrade CEST = 21:00Z .. 23:00Z (01:00 next day local)
    const midnight = buildDestinationLocalTimeWindow({
      dateIso: '2026-08-15',
      timeHHMM: '23:00',
      durationHours: 2,
      countryInput: 'RS',
    });
    assertEqual(midnight.ok, true, 'Midnight rollover succeeds without producing 25:00');
    assertEqual(midnight.startIso, '2026-08-15T21:00:00.000Z', '23:00 CEST = 21:00Z');
    assertEqual(midnight.endIso, '2026-08-15T23:00:00.000Z', '01:00 next day CEST = 23:00Z');

    // Formatting uses destination timezone and displays both start and end
    const sameDayFormatted = formatDestinationScheduleWindow(summer.startIso, summer.endIso, 'RS', 'en');
    assert(sameDayFormatted.includes('10:00') && sameDayFormatted.includes('12:00'), `Expected 10:00 – 12:00 Belgrade local, got "${sameDayFormatted}"`);

    const rolloverFormatted = formatDestinationScheduleWindow(midnight.startIso, midnight.endIso, 'RS', 'en');
    assert(rolloverFormatted.includes('23:00') && rolloverFormatted.includes('01:00'), `Expected 23:00 – next day 01:00 Belgrade local, got "${rolloverFormatted}"`);

    // Greece (Europe/Athens, EEST = UTC+3 in August) once registered in draft registry
    try {
      for (const cfg of DRAFT_COUNTRIES) registerDynamicCountryConfig(cfg);
      const athens = buildDestinationLocalTimeWindow({
        dateIso: '2026-08-15',
        timeHHMM: '10:00',
        durationHours: 3,
        countryInput: 'GR',
      });
      assertEqual(athens.ok, true, 'Greece window succeeds');
      assertEqual(athens.timeZone, 'Europe/Athens', 'Uses Athens timezone');
      assertEqual(athens.startIso, '2026-08-15T07:00:00.000Z', 'Athens 10:00 EEST = 07:00Z');
      assertEqual(athens.endIso, '2026-08-15T10:00:00.000Z', 'Athens 3h ends at 10:00Z');

      const tsOnly = formatDestinationTimestamp('2026-08-15T07:00:00.000Z', 'GR', 'en');
      assert(tsOnly.includes('10:00'), `Expected 10:00 Athens time, got "${tsOnly}"`);
    } finally {
      clearDynamicCountryConfigs();
    }
  });

  await test('P3A-EXPIRY-01', 'evaluateProposalExpiry detects expired proposals non-destructively (Safeguard 6: cache intact)', () => {
    resetAllStorage();
    const inqId = 'inq_exp_001';
    const fixedNow = Date.parse('2026-08-15T12:00:00.000Z');
    saveInquiryRecordV2(makeInquiryRecord({ server_inquiry_id: inqId }));
    updateInquiryCachedProposalV2(
      inqId,
      makeProposal({ expires_at: '2026-08-15T11:30:00.000Z' })
    );

    const expired = evaluateProposalExpiry('2026-08-15T11:30:00.000Z', fixedNow);
    assertEqual(expired.hasExpiry, true, 'Has expiry');
    assertEqual(expired.isLocallyExpired, true, 'Past expires_at marked locally expired');
    assert(expired.remainingMs !== null && expired.remainingMs < 0, 'Remaining ms negative');

    const active = evaluateProposalExpiry('2026-08-15T12:30:00.000Z', fixedNow);
    assertEqual(active.hasExpiry, true, 'Future expiry recognized');
    assertEqual(active.isLocallyExpired, false, 'Future expires_at not expired');

    const missing = evaluateProposalExpiry(null, fixedNow);
    assertEqual(missing.hasExpiry, false, 'Missing expiry fails safe');
    assertEqual(missing.isLocallyExpired, false, 'Missing expiry never falsely expires');

    // Cached proposal remains untouched in local storage (Safeguard 6)
    const stillCached = getCachedProposalByServerId(inqId);
    assert(stillCached !== null && stillCached.match_id === 'match_alpha', 'Expiry check must NEVER erase cached proposal');
    resetAllStorage();
  });

  // ---------------------------------------------------------------------------
  // GROUP 4: Visitor Action Duplicate-Submit, Offline Uncertainty & Counterproposals
  // ---------------------------------------------------------------------------

  await test('P3A-VISITOR-01', 'cancelInquiry purges credential ONLY on authoritative server success; preserves on 400 and NETWORK_FAILURE', async () => {
    resetAllStorage();
    const prevUrl = process.env.VITE_SUPABASE_URL;
    const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
    const prevFetch = globalThis.fetch;
    const tokNet = 'idm_rc_11111111111111111111111111111111';
    const tokRej = 'idm_rc_22222222222222222222222222222222';
    const tokOk  = 'idm_rc_33333333333333333333333333333333';
    try {
      process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.invalid';
      process.env.VITE_SUPABASE_ANON_KEY = 'anon_unit_test_key';

      // Case A: Network failure -> preserves credential
      saveVisitorCredential('inq_cancel_net', tokNet);
      globalThis.fetch = (async () => {
        throw new TypeError('offline');
      }) as typeof fetch;
      const netRes = await cancelInquiry('inq_cancel_net', 'Changed plans');
      assertEqual(netRes.success, false, 'Offline cancel fails');
      assert(String(netRes.error || '').startsWith('NETWORK_FAILURE:'), `Expected NETWORK_FAILURE, got ${netRes.error}`);
      assertEqual(getVisitorCredential('inq_cancel_net'), tokNet, 'Credential MUST stay intact on network failure');

      // Case B: Server 400 rejection -> preserves credential
      saveVisitorCredential('inq_cancel_rej', tokRej);
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ success: false, error: 'Already confirmed' }), { status: 400 })
      ) as typeof fetch;
      const rejRes = await cancelInquiry('inq_cancel_rej', 'Late cancel');
      assertEqual(rejRes.success, false, '400 rejection fails');
      assertEqual(getVisitorCredential('inq_cancel_rej'), tokRej, 'Credential preserved on rejection');

      // Case C: Concurrent duplicate submit on happy path -> 1 fetch, credential purged after success
      saveVisitorCredential('inq_cancel_ok', tokOk);
      let calls = 0;
      globalThis.fetch = (async () => {
        calls++;
        await new Promise((r) => setTimeout(r, 20));
        return new Response(JSON.stringify({ success: true, status: 'cancelled' }), { status: 200 });
      }) as typeof fetch;
      const [c1, c2] = await Promise.all([
        cancelInquiry('inq_cancel_ok', 'Done'),
        cancelInquiry('inq_cancel_ok', 'Done'),
      ]);
      assertEqual(calls, 1, 'Duplicate cancel calls coalesce into 1 fetch');
      assertEqual(c1.success, true, 'Authoritative cancel succeeds');
      assertEqual(c2.success, true, 'Coalesced cancel resolves identically');
      assertEqual(getVisitorCredential('inq_cancel_ok'), null, 'Credential purged on authoritative cancel');
    } finally {
      globalThis.fetch = prevFetch;
      if (prevUrl !== undefined) process.env.VITE_SUPABASE_URL = prevUrl;
      else delete process.env.VITE_SUPABASE_URL;
      if (prevKey !== undefined) process.env.VITE_SUPABASE_ANON_KEY = prevKey;
      else delete process.env.VITE_SUPABASE_ANON_KEY;
      removeVisitorCredential('inq_cancel_net');
      removeVisitorCredential('inq_cancel_rej');
      resetAllStorage();
    }
  });

  await test('P3A-VISITOR-02', 'counterProposal validates timestamps, deduplicates submits, and markProposalReadOnBackend/requestAlternativeProposal report offline honestly', async () => {
    resetAllStorage();
    const prevUrl = process.env.VITE_SUPABASE_URL;
    const prevKey = process.env.VITE_SUPABASE_ANON_KEY;
    const prevFetch = globalThis.fetch;
    const tokAct = 'idm_rc_44444444444444444444444444444444';
    try {
      process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.invalid';
      process.env.VITE_SUPABASE_ANON_KEY = 'anon_unit_test_key';
      saveVisitorCredential('inq_act_1', tokAct);

      let calls = 0;
      globalThis.fetch = (async () => {
        calls++;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(JSON.stringify({ success: true, status: 'counter_proposed' }), { status: 200 });
      }) as typeof fetch;

      // Invalid end <= start rejected locally before network
      const badCounter = await counterProposal(
        'inq_act_1',
        'match_1',
        '2026-08-15T10:00:00.000Z',
        '2026-08-15T10:00:00.000Z',
        'Same timestamp'
      );
      assertEqual(badCounter.success, false, 'Zero-duration counterProposal rejected');
      assertEqual(calls, 0, 'No fetch fired for invalid counterProposal');

      // Concurrent duplicate counterProposal -> 1 fetch
      const [cp1, cp2] = await Promise.all([
        counterProposal('inq_act_1', 'match_1', '2026-08-15T10:00:00.000Z', '2026-08-15T12:00:00.000Z', '2 hours later'),
        counterProposal('inq_act_1', 'match_1', '2026-08-15T10:00:00.000Z', '2026-08-15T12:00:00.000Z', '2 hours later'),
      ]);
      assertEqual(calls, 1, 'Duplicate counterProposal submits coalesce into 1 fetch');
      assertEqual(cp1.success, true, 'counterProposal happy path');
      assertEqual(cp2.success, true, 'Coalesced counterProposal happy path');

      // Concurrent requestAlternativeProposal -> 1 fetch
      calls = 0;
      const [alt1, alt2] = await Promise.all([
        requestAlternativeProposal('inq_act_1', 'match_1', 'Prefer afternoon'),
        requestAlternativeProposal('inq_act_1', 'match_1', 'Prefer afternoon'),
      ]);
      assertEqual(calls, 1, 'Duplicate requestAlternativeProposal submits coalesce into 1 fetch');
      assertEqual(alt1.success, true, 'requestAlternativeProposal happy path');
      assertEqual(alt2.success, true, 'Coalesced requestAlternativeProposal happy path');

      // Offline markProposalReadOnBackend returns NETWORK_FAILURE (never fabricated success)
      globalThis.fetch = (async () => {
        throw new Error('Network down');
      }) as typeof fetch;
      const readOffline = await markProposalReadOnBackend('inq_act_1', 'resp_1');
      assertEqual(readOffline.success, false, 'markProposalReadOnBackend must NOT fabricate success when offline');
      assert(String(readOffline.error || '').startsWith('NETWORK_FAILURE:'), `Expected NETWORK_FAILURE on read sync, got ${readOffline.error}`);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevUrl !== undefined) process.env.VITE_SUPABASE_URL = prevUrl;
      else delete process.env.VITE_SUPABASE_URL;
      if (prevKey !== undefined) process.env.VITE_SUPABASE_ANON_KEY = prevKey;
      else delete process.env.VITE_SUPABASE_ANON_KEY;
      resetAllStorage();
    }
  });

  await test('P3A-COUNTER-01', 'resolveServerCounterProposal only returns true server-origin counterproposals (never fabricates fallback terms)', () => {
    assertEqual(resolveServerCounterProposal(undefined), undefined, 'Undefined yields undefined');
    assertEqual(resolveServerCounterProposal(null), undefined, 'Null yields undefined');
    assertEqual(resolveServerCounterProposal({}), undefined, 'Empty object yields undefined');
    assertEqual(resolveServerCounterProposal({ notes: '   ' }), undefined, 'Blank notes yields undefined');

    const snake = resolveServerCounterProposal({
      proposed_start_at: '2026-08-20T09:00:00.000Z',
      proposed_end_at: '2026-08-20T11:00:00.000Z',
      notes: 'Could we meet at 11:00 local?',
    });
    assert(snake !== undefined, 'Valid server snake_case counterproposal extracted');
    assertEqual(snake!.proposedStartAt, '2026-08-20T09:00:00.000Z', 'Exact server start preserved');
    assertEqual(snake!.proposedEndAt, '2026-08-20T11:00:00.000Z', 'Exact server end preserved');
    assertEqual(snake!.notes, 'Could we meet at 11:00 local?', 'Exact server note preserved');
  });

  // ---------------------------------------------------------------------------
  // GROUP 5: 9-Country (4 LIVE + 4 DRAFT + ZZ Synthetic) + Dynamic Registry Isolation
  // ---------------------------------------------------------------------------

  await test('P3A-COUNTRY-01', 'resolvePartnerOpportunityCountry handles 4 LIVE (RS/ME/HR/HU), 4 DRAFT (ES/IT/GR/TR), ZZ synthetic, dynamic registry (PT), and fails closed on unknown', () => {
    try {
      // 4 LIVE operational countries
      for (const [id, code] of [
        ['serbia', 'RS'],
        ['montenegro', 'ME'],
        ['croatia', 'HR'],
        ['hungary', 'HU'],
      ] as const) {
        const res = resolvePartnerOpportunityCountry({ country_id: id, country_code: code });
        assertEqual(res.countryId, id, `LIVE ${code} resolves countryId`);
        assertEqual(res.countryCode, code, `LIVE ${code} resolves countryCode`);
      }

      // 4 DRAFT countries (unregistered fails closed; when registered as STUDIO_DRAFT resolves code/TZ yet remains fail-closed publicly)
      assertEqual(
        resolvePartnerOpportunityCountry({ country_id: 'spain', country_code: 'ES' }).countryCode,
        null,
        'Unregistered ES fails closed before dynamic draft registration'
      );
      for (const cfg of DRAFT_COUNTRIES) registerDynamicCountryConfig(cfg);
      for (const [id, code] of [
        ['spain', 'ES'],
        ['italy', 'IT'],
        ['greece', 'GR'],
        ['turkey', 'TR'],
      ] as const) {
        const res = resolvePartnerOpportunityCountry({ country_id: id, country_code: code });
        assertEqual(res.countryId, id, `DRAFT ${code} resolves countryId once registered`);
        assertEqual(res.countryCode, code, `DRAFT ${code} resolves countryCode once registered`);
        assertEqual(isSyntheticMockCountry(code), false, `DRAFT ${code} is not synthetic ZZ`);
        // Public inquiry routing must fail closed for all 4 draft countries
        const pubRoute = validateInquiryCountryRouting({
          providedCountryCode: code,
          recommendation: { countryId: id, countryCode: code },
          allowAuthorizedNonPublic: false,
        });
        assertEqual(pubRoute.ok, false, `DRAFT ${code} MUST fail closed for public inquiry routing`);
      }

      // 9th country: ZZ synthetic mock (strictly non-public test-only)
      registerDynamicCountryConfig(SYNTHETIC_ZZ_CONFIG);
      assertEqual(isSyntheticMockCountry('ZZ'), true, 'ZZ identified as synthetic mock country');
      const zzRes = resolvePartnerOpportunityCountry({ country_id: 'zedland', country_code: 'ZZ' });
      assertEqual(zzRes.countryCode, 'ZZ', 'ZZ resolves countryCode');
      assertEqual(resolveDestinationTimeZoneSafe('ZZ'), 'UTC', 'ZZ resolves safe UTC timezone');
      const zzPublic = validateInquiryCountryRouting({
        providedCountryCode: 'ZZ',
        recommendation: { countryId: 'zedland', countryCode: 'ZZ' },
        allowAuthorizedNonPublic: false,
      });
      assertEqual(zzPublic.ok, false, 'ZZ MUST NEVER pass public routing');
      const zzSynthetic = validateInquiryCountryRouting({
        providedCountryCode: 'ZZ',
        recommendation: { countryId: 'zedland', countryCode: 'ZZ' },
        allowAuthorizedNonPublic: true,
      });
      assertEqual(zzSynthetic.ok, true, 'ZZ passes ONLY when allowAuthorizedNonPublic=true in authorized synthetic harness');

      // Dynamic registry country (PT Portugal)
      registerDynamicCountryConfig(DYNAMIC_PORTUGAL_CONFIG);
      const ptRes = resolvePartnerOpportunityCountry({ country_id: 'portugal', country_code: 'PT' });
      assertEqual(ptRes.countryId, 'portugal', 'Dynamic country PT resolves countryId');
      assertEqual(ptRes.countryCode, 'PT', 'Dynamic country PT resolves countryCode');
      assertEqual(resolveDestinationTimeZoneSafe('PT'), 'Europe/Lisbon', 'Dynamic country PT resolves Europe/Lisbon timezone');

      // Unknown country fails closed (never defaults to RS)
      const unknownRes = resolvePartnerOpportunityCountry({
        country_id: 'atlantis',
        country_code: 'XQ',
        recommendation_id: 'rec_unknown_99',
        recommendation_title: 'Unknown Place',
      });
      assertEqual(unknownRes.countryId, null, 'Unknown countryId fails closed as null (never serbia)');
      assertEqual(unknownRes.countryCode, null, 'Unknown countryCode fails closed as null (never RS)');
    } finally {
      clearDynamicCountryConfigs();
    }
  });

  await test('P3A-COUNTRY-02', 'getUnreadProposalsCount enforces strict country isolation across 4 LIVE + 4 DRAFT + ZZ synthetic + dynamic country', () => {
    resetAllStorage();
    try {
      for (const cfg of DRAFT_COUNTRIES) registerDynamicCountryConfig(cfg);
      registerDynamicCountryConfig(SYNTHETIC_ZZ_CONFIG);
      registerDynamicCountryConfig(DYNAMIC_PORTUGAL_CONFIG);

      const matrix: Array<{ id: string; code: string; recPrefix: string }> = [
        { id: 'serbia', code: 'RS', recPrefix: 'rs' },
        { id: 'montenegro', code: 'ME', recPrefix: 'me' },
        { id: 'croatia', code: 'HR', recPrefix: 'hr' },
        { id: 'hungary', code: 'HU', recPrefix: 'hu' },
        { id: 'spain', code: 'ES', recPrefix: 'es' },
        { id: 'italy', code: 'IT', recPrefix: 'it' },
        { id: 'greece', code: 'GR', recPrefix: 'gr' },
        { id: 'turkey', code: 'TR', recPrefix: 'tr' },
        { id: 'zedland', code: 'ZZ', recPrefix: 'zz' },
        { id: 'portugal', code: 'PT', recPrefix: 'pt' },
      ];

      for (const entry of matrix) {
        const serverId = `inq_iso_${entry.code.toLowerCase()}`;
        saveInquiryRecordV2(
          makeInquiryRecord({
            server_inquiry_id: serverId,
            recommendation_id: `rec_${entry.recPrefix}_1`,
            country_id: entry.id,
            country_code: entry.code,
          })
        );
        updateInquiryCachedProposalV2(
          serverId,
          makeProposal({ match_id: `m_${entry.code}`, response_id: `r_${entry.code}` })
        );
      }

      // Every single country sees EXACTLY 1 unread proposal (its own) — zero cross-country leakage
      for (const entry of matrix) {
        assertEqual(
          getUnreadProposalsCount(entry.id),
          1,
          `Country ${entry.code} (${entry.id}) must see exactly 1 isolated unread proposal`
        );
      }

      // Reading RS proposal drops RS to 0 without affecting ME/HR/HU/ES/IT/GR/TR/ZZ/PT
      markProposalAsSeen('inq_iso_rs', 'm_RS_r_RS');
      assertEqual(getUnreadProposalsCount('serbia'), 0, 'RS drops to 0 after marking exact signature seen');
      for (const entry of matrix.filter((e) => e.code !== 'RS')) {
        assertEqual(
          getUnreadProposalsCount(entry.id),
          1,
          `Marking RS seen must NOT affect ${entry.code}`
        );
      }

      // Verify all 10 records exist cleanly in V2 storage
      assertEqual(getAllInquiriesV2().length, 10, 'All 10 test country records tracked cleanly');
    } finally {
      clearDynamicCountryConfigs();
      resetAllStorage();
    }
  });

  console.log(`\n=== Package 3A Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) {
    console.error('Failures:\n' + failures.join('\n'));
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Unhandled test runner error:', err);
  process.exit(1);
});
