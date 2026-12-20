/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Unit tests for IDEMO Partner Atelier Option B Activity Counters (Batch A1).
 * Verifies positive allow-list classification, terminal precedence, cross-scope
 * deduplication, partner & country isolation, and load-state safeguards.
 */

import assert from 'node:assert/strict';
import {
  classifyAtelierInquiry,
  computeAtelierActivityCounts,
  type AtelierInquiryLike,
} from '../utils/partnerAtelierCounters';

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`[FAIL] ${name}: ${err?.message || err}`);
    failed++;
  }
}

runTest('ATC-01: Positive allow-list classifies known incoming states into needs_attention', () => {
  assert.equal(classifyAtelierInquiry({ matchStatus: 'offered' }), 'needs_attention');
  assert.equal(classifyAtelierInquiry({ matchStatus: 'viewed' }), 'needs_attention');
  assert.equal(classifyAtelierInquiry({ status: 'Dispatched Stage 1' }), 'needs_attention');
  assert.equal(classifyAtelierInquiry({ matchStatus: 'counter_by_visitor' }), 'needs_attention');
});

runTest('ATC-02: Unknown, empty, or malformed statuses are NEVER falsely counted as needs_attention', () => {
  assert.equal(classifyAtelierInquiry({}), 'unknown');
  assert.equal(classifyAtelierInquiry({ status: '' }), 'unknown');
  assert.equal(classifyAtelierInquiry({ matchStatus: 'queued_stage_2_internal' }), 'unknown');
  assert.equal(classifyAtelierInquiry({ status: 'draft_unassigned' }), 'unknown');
});

runTest('ATC-03: Terminal states ALWAYS take precedence over stale positive indicators', () => {
  assert.equal(
    classifyAtelierInquiry({
      status: 'declined',
      visitorConfirmed: true,
      alternativeOffer: { note: 'stale' },
    }),
    'terminal'
  );
  assert.equal(
    classifyAtelierInquiry({
      matchStatus: 'expired',
      status: 'Offered',
    }),
    'terminal'
  );
  assert.equal(
    classifyAtelierInquiry({
      inquiryStatus: 'canceled',
      visitorConfirmed: true,
      matchStatus: 'selected',
    }),
    'terminal'
  );
  assert.equal(
    classifyAtelierInquiry({
      status: 'Released',
      matchStatus: 'responded',
    }),
    'terminal'
  );
  assert.equal(
    classifyAtelierInquiry({
      inquiryStatus: 'completed',
      visitorConfirmed: true,
      partnerAcknowledgedConfirmation: false,
    }),
    'terminal'
  );
});

runTest('ATC-04: Confirmations split cleanly into to_acknowledge vs archived_confirmed', () => {
  assert.equal(
    classifyAtelierInquiry({
      matchStatus: 'selected',
      visitorConfirmed: true,
      partnerAcknowledgedConfirmation: false,
    }),
    'to_acknowledge'
  );
  assert.equal(
    classifyAtelierInquiry({
      matchStatus: 'selected',
      visitorConfirmed: true,
      partnerAcknowledgedConfirmation: true,
    }),
    'archived_confirmed'
  );
});

runTest('ATC-05: Awaiting visitor captures responded and alternative proposals without counter override', () => {
  assert.equal(classifyAtelierInquiry({ matchStatus: 'responded' }), 'awaiting_visitor');
  assert.equal(classifyAtelierInquiry({ status: 'Locked / Accepted' }), 'awaiting_visitor');
  assert.equal(classifyAtelierInquiry({ status: 'Alternative Proposed' }), 'awaiting_visitor');
  // Visitor counter overrides awaiting_visitor
  assert.equal(
    classifyAtelierInquiry({
      status: 'Locked / Accepted',
      matchStatus: 'counter_by_visitor',
    }),
    'needs_attention'
  );
});

runTest('ATC-06: Cross-scope deduplication collapses duplicate new+active copies deterministically', () => {
  const inquiries: AtelierInquiryLike[] = [
    // Copy from 'new' scope
    {
      id: 'm-101',
      matchId: 'm-101',
      inquiryId: 'inq-101',
      partnerId: 'partner-a',
      country_code: 'RS',
      matchStatus: 'offered',
    },
    // Newer copy from 'active' scope (same inquiryId, partner already responded)
    {
      id: 'inq-101',
      matchId: 'm-101',
      inquiryId: 'inq-101',
      partnerId: 'partner-a',
      country_code: 'RS',
      matchStatus: 'responded',
    },
    // Duplicate confirmation where one copy is acknowledged -> archived_confirmed wins
    {
      id: 'm-202',
      inquiryId: 'inq-202',
      partnerId: 'partner-a',
      country_code: 'RS',
      visitorConfirmed: true,
      partnerAcknowledgedConfirmation: false,
    },
    {
      id: 'm-202',
      inquiryId: 'inq-202',
      partnerId: 'partner-a',
      country_code: 'RS',
      visitorConfirmed: true,
      partnerAcknowledgedConfirmation: true,
    },
    // Unacknowledged confirmation -> counts as 1 toAcknowledge
    {
      id: 'm-303',
      inquiryId: 'inq-303',
      partnerId: 'partner-a',
      country_code: 'RS',
      visitorConfirmed: true,
      partnerAcknowledgedConfirmation: false,
    },
  ];

  const res = computeAtelierActivityCounts({
    inquiries,
    partnerId: 'partner-a',
    activeCountryCode: 'RS',
    loadState: 'ready',
  });

  assert.equal(res.isReliable, true);
  assert.equal(res.needsAttention, 0);
  assert.equal(res.awaitingVisitor, 1);
  assert.equal(res.toAcknowledge, 1);
  assert.equal(res.buckets.archivedConfirmed.length, 1);
});

runTest('ATC-07: Strict partner and country isolation prevents cross-partner & cross-country contamination', () => {
  const inquiries: AtelierInquiryLike[] = [
    // Active partner, active country (RS) -> included
    { id: '1', partnerId: 'partner-a', country_code: 'RS', matchStatus: 'offered' },
    // Different partner, same country -> excluded
    { id: '2', partnerId: 'partner-b', country_code: 'RS', matchStatus: 'offered' },
    // Same partner, different country (ME) -> excluded when viewing RS
    { id: '3', partnerId: 'partner-a', country_code: 'ME', matchStatus: 'offered' },
    // Malformed / unknown status -> excluded
    { id: '4', partnerId: 'partner-a', country_code: 'RS', matchStatus: 'mystery_state' },
  ];

  const res = computeAtelierActivityCounts({
    inquiries,
    partnerId: 'partner-a',
    activeCountryId: 'serbia',
    loadState: 'ready',
  });

  assert.equal(res.needsAttention, 1);
  assert.equal(res.awaitingVisitor, 0);
  assert.equal(res.toAcknowledge, 0);
});

runTest('ATC-08: Load-state safeguard returns null counters (never false zero) on loading, partial, or error', () => {
  const sample: AtelierInquiryLike[] = [
    { id: '1', partnerId: 'partner-a', country_code: 'RS', matchStatus: 'offered' },
  ];

  for (const state of ['loading', 'partial', 'error'] as const) {
    const res = computeAtelierActivityCounts({
      inquiries: sample,
      partnerId: 'partner-a',
      activeCountryCode: 'RS',
      loadState: state,
    });
    assert.equal(res.isReliable, false);
    assert.equal(res.needsAttention, null);
    assert.equal(res.awaitingVisitor, null);
    assert.equal(res.toAcknowledge, null);
  }
});

console.log(`\nPartner Atelier Counter Tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
