/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import { DEFAULT_MADE_IN_SERBIA_PRODUCERS } from '../data/madeInSerbiaProducers';
import {
  buildProducerEnquiryPayload,
  getActivePublishedStockists,
  getActivePublishedTastingSessions,
  getLinkedProducersForRecommendation,
  getPrimaryProducerAction,
  type MadeInSerbiaLang,
  type MadeInSerbiaProducer,
} from '../lib/madeInSerbiaConfig';
import {
  computeRealisticReplyDeadline,
  resolveOperationalNote,
} from '../lib/madeInSerbiaService';
import { buildMadeInSerbiaSummary } from '../lib/partnerPassportSummary';
import { resolveEffectiveProducerPlanState } from '../components/MadeInSerbiaPlannerSection';
import {
  saveInquiryRecordV2,
  saveConfirmedArrangementV2,
  removeInquiryRecordV2,
} from '../lib/inquiryStorage';
import type { InquiryRecordV2 } from '../types';

const ROOT = process.cwd();
const readRepoFile = (relPath: string): string =>
  fs.readFileSync(path.join(ROOT, relPath), 'utf8');

function runGate4Tests() {
  // ---------------------------------------------------------------------------
  // 1. Standalone Pre-Confirmation Partner Contact Disclosure Security Fix
  // ---------------------------------------------------------------------------
  const visitorResSrc = readRepoFile('supabase/functions/visitor_resolution/index.ts');
  assert.ok(
    visitorResSrc.includes('const isConfirmedHandoff =') &&
      visitorResSrc.includes('match.status === "selected"') &&
      visitorResSrc.includes('inquiryStatus === "confirmed" || inquiryStatus === "in_progress"'),
    'visitor_resolution must gate partner contact disclosure strictly on match.status === "selected" AND inquiryStatus in (confirmed, in_progress)'
  );
  assert.ok(
    !visitorResSrc.includes('draft_contact_phone') &&
      !visitorResSrc.includes('draft_contact_email'),
    'visitor_resolution must NEVER leak draft_contact_phone or draft_contact_email to visitors'
  );
  assert.ok(
    visitorResSrc.includes('if (isConfirmedHandoff)') &&
      visitorResSrc.includes('profileRow.published_contact_phone') &&
      visitorResSrc.includes('profileRow.published_contact_email'),
    'visitor_resolution must only expose published_contact_* inside isConfirmedHandoff'
  );

  const inquiryServiceSrc = readRepoFile('src/lib/inquiryService.ts');
  assert.ok(
    inquiryServiceSrc.includes('const isMutuallyConfirmed =') &&
      inquiryServiceSrc.includes('let resolvedPhone: string | null = isMutuallyConfirmed') &&
      inquiryServiceSrc.includes('let resolvedEmail: string | null = isMutuallyConfirmed'),
    'inquiryService fallback path must gate partner contact strictly on mutual confirmation'
  );
  assert.ok(
    !inquiryServiceSrc.includes('draft_contact_phone') &&
      !inquiryServiceSrc.includes('draft_contact_email'),
    'inquiryService must NEVER query or return draft_contact_* to visitors'
  );

  // ---------------------------------------------------------------------------
  // 2. Karlovci Bermet Tasting Journey: Realistic Reply Deadline & 30-min Guard
  // ---------------------------------------------------------------------------
  const baseNow = new Date('2026-12-10T08:00:00Z');

  // Case A: Request deadline is > 12h away -> uses 12h default window
  const farCutoff = computeRealisticReplyDeadline(baseNow, '2026-12-12T16:00:00Z', 12);
  assert.equal(farCutoff.boundedByCutoff, false);
  assert.equal(farCutoff.isViable, true);
  assert.equal(farCutoff.replyBy.toISOString(), '2026-12-10T20:00:00.000Z');

  // Case B: Request deadline is 4h away -> bounded by session cutoff
  const nearCutoff = computeRealisticReplyDeadline(baseNow, '2026-12-10T12:00:00Z', 12);
  assert.equal(nearCutoff.boundedByCutoff, true);
  assert.equal(nearCutoff.isViable, true);
  assert.equal(nearCutoff.replyBy.toISOString(), '2026-12-10T12:00:00.000Z');

  // Case C: Request deadline is 20 minutes away -> violates 30-min viability guard
  const tooLate = computeRealisticReplyDeadline(baseNow, '2026-12-10T08:20:00Z', 12);
  assert.equal(tooLate.isViable, false);

  // Payload includes stable clientRequestId and replyDeadlineIso for double-tap idempotency
  const bermet = DEFAULT_MADE_IN_SERBIA_PRODUCERS.find((p) => p.id === 'mis-karlovci-bermet')!;
  const previewSession = getActivePublishedTastingSessions(bermet)[0];
  assert.ok(previewSession, 'Expected baseline Karlovci bermet session');
  const tastingPayload = buildProducerEnquiryPayload({
    producer: bermet,
    kind: 'tasting',
    session: previewSession,
    partySize: 2,
    visitorName: 'Ana',
    visitorEmail: 'ana@example.com',
    clientRequestId: '11111111-2222-4333-8444-555555555555',
    replyDeadlineIso: farCutoff.replyBy.toISOString(),
    language: 'en',
  });
  assert.equal(tastingPayload.clientRequestId, '11111111-2222-4333-8444-555555555555');
  assert.equal(tastingPayload.replyDeadlineIso, farCutoff.replyBy.toISOString());
  assert.equal(tastingPayload.partySize, 2);

  // Exclude preview fixtures when Supabase SSOT read is active
  assert.equal(
    getActivePublishedTastingSessions(bermet, new Date(), { excludePreviewFixtures: true }).length,
    0,
    'Preview fixture tasting sessions must be excluded when Supabase SSOT mode is active'
  );
  assert.equal(
    getActivePublishedStockists(bermet, { excludePreviewFixtures: true }).length,
    0,
    'Preview fixture stockists must be excluded when Supabase SSOT mode is active'
  );

  // ---------------------------------------------------------------------------
  // 3. Mačkat Pršuta Stockist, Bidirectional Links & Operational Note Overrides
  // ---------------------------------------------------------------------------
  const prsuta = DEFAULT_MADE_IN_SERBIA_PRODUCERS.find((p) => p.id === 'mis-mackat-prsuta')!;
  assert.ok(
    getLinkedProducersForRecommendation('44', DEFAULT_MADE_IN_SERBIA_PRODUCERS).some(
      (p) => p.id === 'mis-mackat-prsuta'
    ),
    'Zlatibor / Sirogojno recommendation must link to Mačkat pršuta'
  );
  assert.equal(getPrimaryProducerAction(prsuta), 'where_to_buy');

  // Full/cancelled/suspended tasting sessions must NOT appear as bookable
  const cancelledOnlyProducer: MadeInSerbiaProducer = {
    ...bermet,
    stockists: [],
    tastingSessions: bermet.tastingSessions.map((s) => ({ ...s, status: 'cancelled' })),
  };
  assert.equal(getActivePublishedTastingSessions(cancelledOnlyProducer).length, 0);
  assert.equal(getPrimaryProducerAction(cancelledOnlyProducer), 'editorial_only');

  const fullOnlyProducer: MadeInSerbiaProducer = {
    ...bermet,
    stockists: [],
    tastingSessions: bermet.tastingSessions.map((s) => ({ ...s, status: 'full' })),
  };
  assert.equal(getActivePublishedTastingSessions(fullOnlyProducer).length, 0);
  assert.equal(getPrimaryProducerAction(fullOnlyProducer), 'editorial_only');

  // Operational note resolves Studio translation override and falls back cleanly
  assert.equal(
    resolveOperationalNote(
      'Open daily 10:00–18:00',
      { de: { opening_note: 'Täglich geöffnet 10:00–18:00' } },
      'de',
      'opening_note'
    ),
    'Täglich geöffnet 10:00–18:00'
  );
  assert.equal(
    resolveOperationalNote(
      'Open daily 10:00–18:00',
      { de: { opening_note: 'Täglich geöffnet 10:00–18:00' } },
      'es',
      'opening_note'
    ),
    'Open daily 10:00–18:00'
  );

  // ---------------------------------------------------------------------------
  // 4. Planner Reconciliation (Requested, Proposed, Confirmed, Declined, Cancelled)
  // ---------------------------------------------------------------------------
  const testQueueId = 'gate4_local_q_001';
  const testServerId = '99999999-8888-4777-8666-555555555555';
  const basePlanItem = {
    id: 'tasting_mis-karlovci-bermet_gate4',
    producerId: 'mis-karlovci-bermet',
    producerName: 'Karlovci bermet',
    originDisplay: 'Sremski Karlovci · Vojvodina',
    heroImage: bermet.heroImage,
    kind: 'tasting' as const,
    state: 'requested' as const,
    savedAt: new Date().toISOString(),
    inquiryReferenceCode: 'IDM-GATE4',
    inquiryLocalQueueId: testQueueId,
    agreedDate: '2026-12-14',
    agreedLocalTime: '16:00',
    agreedVenue: 'Historic Cellar',
  };

  // Declined / needs_assistance state
  const declinedInq: InquiryRecordV2 = {
    local_queue_id: testQueueId,
    server_inquiry_id: testServerId,
    public_reference_code: 'IDM-GATE4',
    recommendation_id: '6',
    recommendation_title: 'Karlovci bermet',
    visitor_name: 'Ana',
    visitor_notes: '[Guest: Ana]',
    requested_start_at: '2026-12-14T16:00:00.000Z',
    requested_end_at: '2026-12-14T18:00:00.000Z',
    preferred_date: '2026-12-14',
    preferred_time: '16:00',
    status: 'submitted',
    is_server_authoritative: true,
    created_at: new Date().toISOString(),
    client_request_id: 'gate4-client-req-1',
    ...({ server_status: 'needs_assistance' } as Record<string, unknown>),
  };
  saveInquiryRecordV2(declinedInq);
  assert.equal(resolveEffectiveProducerPlanState(basePlanItem).state, 'declined');

  // Cancelled after confirmation preserves history and surfaces cancelled state
  const confirmedArrangementFixture = {
    schema_version: 1,
    match_id: 'gate4-match-1',
    response_id: 'gate4-resp-1',
    partner_id: 'gate4-partner-1',
    partner_name: 'Karlovci Cellar Host',
    partner_code: 'KCH1',
    confirmed_terms: 'Pay host directly at the cellar.',
    proposed_start_at: '2026-12-14T16:00:00.000Z',
    confirmed_at: new Date().toISOString(),
  } as any;
  saveConfirmedArrangementV2(testServerId, confirmedArrangementFixture);
  saveInquiryRecordV2({
    ...declinedInq,
    confirmed_arrangement: confirmedArrangementFixture,
    ...({ server_status: 'confirmed' } as Record<string, unknown>),
  });
  assert.equal(resolveEffectiveProducerPlanState(basePlanItem).state, 'confirmed');

  saveInquiryRecordV2({
    ...declinedInq,
    confirmed_arrangement: confirmedArrangementFixture,
    ...({ server_status: 'canceled' } as Record<string, unknown>),
  });
  assert.equal(resolveEffectiveProducerPlanState(basePlanItem).state, 'cancelled');
  removeInquiryRecordV2(testQueueId);

  // ---------------------------------------------------------------------------
  // 5. Associate Passport Summary (6 languages, optional default, verified/pending)
  // ---------------------------------------------------------------------------
  const langs: MadeInSerbiaLang[] = ['en', 'sr', 'de', 'es', 'ru', 'zh'];
  for (const lang of langs) {
    const emptySummary = buildMadeInSerbiaSummary({
      lang,
      enabledRoles: [],
      linkedProductsCount: 0,
      verifiedCount: 0,
      pendingCount: 0,
    });
    assert.ok(emptySummary.length > 0, `Empty Passport summary missing for ${lang}`);
    const mixedSummary = buildMadeInSerbiaSummary({
      lang,
      enabledRoles: ['retail_stockist', 'tasting_host'],
      linkedProductsCount: 2,
      verifiedCount: 1,
      pendingCount: 1,
    });
    assert.ok(mixedSummary.includes('1'), `Mixed Passport summary should show counts for ${lang}`);
  }

  // ---------------------------------------------------------------------------
  // 6. Zero Fake Local MIS-... References in App.tsx
  // ---------------------------------------------------------------------------
  const appSrc = readRepoFile('src/App.tsx');
  assert.ok(
    !appSrc.includes('`MIS-${Date.now()'),
    'App.tsx must NEVER generate fake local MIS-... inquiry reference codes'
  );
  assert.ok(
    appSrc.includes('madeInSerbiaOfferId: payload.sessionId') &&
      appSrc.includes('clientRequestId: payload.clientRequestId'),
    'App.tsx must route Made in Serbia tasting requests through submitInquiry with madeInSerbiaOfferId and clientRequestId'
  );

  // ---------------------------------------------------------------------------
  // 7. SQL & Edge Function Gate 3 Frozen Contract Static Invariants
  // ---------------------------------------------------------------------------
  const schemaSql = readRepoFile(
    'supabase/migrations/20261206140000_made_in_serbia_canonical_schema_and_rls.sql'
  );
  assert.ok(
    schemaSql.includes("'made_in_serbia_supabase_read'") &&
      schemaSql.includes("'false'") &&
      schemaSql.includes("'made_in_serbia_partner_response_timeout'") &&
      schemaSql.includes("'12 hours'"),
    'Schema migration must seed reversible read flag = false and 12h default reply timeout'
  );
  assert.ok(
    schemaSql.includes("'MADE_IN_SERBIA_ENTRY'") &&
      schemaSql.includes("inquiry_domain = 'tour'") &&
      schemaSql.includes("inquiry_domain = 'made_in_serbia'"),
    'Schema migration must add MADE_IN_SERBIA_ENTRY proposal type and inquiry_domain CHECK'
  );

  const rpcSql = readRepoFile(
    'supabase/migrations/20261206140100_made_in_serbia_rpcs_and_concierge_routing.sql'
  );
  assert.ok(
    rpcSql.includes('FOR SHARE') &&
      rpcSql.includes("v_offer_status IN ('cancelled', 'suspended', 'expired')"),
    'confirm_proposal must row-lock and block confirmation of cancelled/non-published tasting sessions'
  );
  assert.ok(
    rpcSql.includes('uses_retail_venue = TRUE') &&
      rpcSql.includes("p_role = 'tasting_host'"),
    'save_partner_mis_capability_secure must cascade retail_stockist address edits to shared-venue tasting_host'
  );
  assert.ok(
    rpcSql.includes('update_mis_offer_status_secure') &&
      rpcSql.includes("'action', 'session_cancelled'"),
    'update_mis_offer_status_secure must withdraw open proposals and enqueue session_cancelled notifications without leaking visitor PII'
  );
  assert.ok(
    rpcSql.includes('decline_partner_opportunity_secure') &&
      rpcSql.includes('PERFORM public.advance_inquiry_queue(v_match_rec.inquiry_id)') &&
      rpcSql.includes("IF NEW.inquiry_domain = 'made_in_serbia'"),
    'decline_partner_opportunity_secure must immediately advance single-host Made in Serbia declines and trigger visitor notification'
  );
  assert.ok(
    rpcSql.includes('p_client_request_id') &&
      rpcSql.includes("INTERVAL '30 minutes'"),
    'create_public_inquiry must support client_request_id idempotency and preserve 30-min viability/tour SLA'
  );

  const seedSql = readRepoFile(
    'supabase/migrations/20261206140200_made_in_serbia_seed_editorial_baseline.sql'
  );
  assert.ok(
    seedSql.includes("'mis-karlovci-bermet'") &&
      seedSql.includes("'mis-mackat-prsuta'") &&
      seedSql.includes("'mis-sumadija-rakia'") &&
      seedSql.includes("'mis-pirot-kilim'") &&
      seedSql.includes("'mis-homolje-honey'") &&
      seedSql.includes('maker_verified') &&
      !seedSql.includes('isPreviewFixture'),
    'Baseline seed migration must seed all 5 editorial stories (bermet, prsuta, rakia, Pirot kilim, Homolje honey) with zero preview fixtures'
  );
  for (const imgFile of [
    'sumadija_plum_rakia.jpg',
    'pirot_kilim_loom.jpg',
    'homolje_mountain_honey.jpg',
  ]) {
    const resolvedUrl = getOptimizedImageUrl(`/media/made-in-serbia/${imgFile}`);
    assert.ok(
      resolvedUrl.includes(`/storage/v1/object/public/idemo-public-assets/media/made-in-serbia/${imgFile}`),
      `Editorial asset /media/made-in-serbia/${imgFile} must resolve to Supabase Storage CDN, got ${resolvedUrl}`
    );
  }

  const publicFnSrc = readRepoFile('supabase/functions/made_in_serbia_public/index.ts');
  assert.ok(
    publicFnSrc.includes('if-none-match') &&
      publicFnSrc.includes('status: 304') &&
      publicFnSrc.includes('computeWeakEtag'),
    'made_in_serbia_public Edge Function must support weak ETag / 304 caching'
  );

  const workerSrc = readRepoFile('supabase/functions/notification_worker/index.ts');
  assert.ok(
    workerSrc.includes('payload?.action === "session_cancelled"') &&
      workerSrc.includes('pushIdempotencyUuid'),
    'notification_worker must process session_cancelled visitor notifications with valid UUID idempotency key'
  );

  console.log('ALL MADE IN SERBIA GATE 4 VERIFICATION TESTS PASSED (7/7 SUITES)');
}

runGate4Tests();
