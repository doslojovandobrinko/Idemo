/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Package 1 Handshake Integrity, Partner Identity & Contact Privacy Test Suite
 * Scope: AUD-016, AUD-018, AUD-022, AUD-037, AUD-038, AUD-039, AUD-040
 * Governance Version 1.2 — Mandatory Safeguards 1–8
 */

import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { createRequire } from 'module';
import * as esbuild from 'esbuild';
import {
  saveInquiryRecordV2,
  saveVisitorCredential,
  removeVisitorCredential,
  getCachedProposalByServerId,
  updateInquiryCachedProposalV2,
  clearCachedProposalV2,
  saveConfirmedArrangementV2,
  getConfirmedArrangementByServerId,
  isExplicitDevLocalFixtureMatch,
  isValidProposalIdentityMatch,
  getUnreadProposalsCount,
  markProposalAsSeen,
} from '../lib/inquiryStorage';
import {
  confirmProposal,
  declineProposal,
  executeAuthoritativeConfirmProposal,
  executeAuthoritativeDeclineProposal,
  fetchPartnerIntroduction,
} from '../lib/inquiryService';
import { safeStorage } from '../lib/safeStorage';
import type { InquiryRecordV2 } from '../types';

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail?: string): void {
  if (condition) {
    passed++;
    console.log(`[PASS] ${label}`);
  } else {
    failed++;
    console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function resetStorage(): void {
  safeStorage.removeItem('idemo_inquiries_v2');
  safeStorage.removeItem('idemo_visitor_credentials_v1');
  safeStorage.removeItem('idemo_seen_proposals');
  safeStorage.removeItem('idemo_partner_passport_SYN1');
  safeStorage.removeItem('idemo_partner_passport_SYN2');
  safeStorage.removeItem('idemo_partner_passport_PRTX');
  safeStorage.removeItem('idemo_partner_passport_PRTY');
}

function makeInquiry(serverId: string, overrides?: Partial<InquiryRecordV2>): InquiryRecordV2 {
  return {
    local_queue_id: `local_${serverId}`,
    server_inquiry_id: serverId,
    recommendation_id: 'rec_bg_kalemegdan',
    recommendation_title: 'Kalemegdan Fortress',
    visitor_name: 'Test Visitor',
    visitor_notes: 'Private walking tour',
    requested_start_at: '2026-07-01T09:00:00Z',
    requested_end_at: '2026-07-01T12:00:00Z',
    preferred_date: '2026-07-01',
    preferred_time: '09:00',
    status: 'submitted',
    is_server_authoritative: true,
    created_at: new Date().toISOString(),
    client_request_id: `req_${serverId}`,
    country_id: 'serbia',
    country_code: 'RS',
    ...overrides,
  };
}

const UUID_INQ_1 = '11111111-1111-4111-8111-111111111111';
const UUID_INQ_2 = '22222222-2222-4222-8222-222222222222';
const UUID_MATCH_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const UUID_MATCH_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const UUID_RESP_A = '10101010-1010-4010-8010-101010101010';
const UUID_RESP_A2 = '12121212-1212-4212-8212-121212121212';
const UUID_RESP_B = '20202020-2020-4020-8020-202020202020';
const VALID_TOKEN_1 = 'idm_rc_0123456789abcdef0123456789abcdef';
const VALID_TOKEN_2 = 'idm_rc_fedcba9876543210fedcba9876543210';

const originalFetch = globalThis.fetch;
const originalSupabaseUrl = process.env.VITE_SUPABASE_URL;
const originalAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

async function runTests() {
  process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.co';
  process.env.VITE_SUPABASE_ANON_KEY = 'unit-test-anon-key';

  try {
    // =========================================================================
    // 1. AUD-016: Failed confirmation NEVER fabricates confirmation success
    // =========================================================================
    resetStorage();
    saveInquiryRecordV2(makeInquiry(UUID_INQ_1));
    saveVisitorCredential(UUID_INQ_1, VALID_TOKEN_1);

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: false, error: 'Offer already expired' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const rejectedConfirm = await confirmProposal(UUID_INQ_1, UUID_MATCH_A);
    assert(
      rejectedConfirm.success === false &&
        rejectedConfirm.failureKind === 'rejected' &&
        rejectedConfirm.httpStatus === 409,
      'AUD-016.1: Explicit HTTP 409 rejection returns failureKind=rejected without fabricating success'
    );

    const authRejectedConfirm = await executeAuthoritativeConfirmProposal(UUID_INQ_1, UUID_MATCH_A);
    assert(
      authRejectedConfirm.outcome === 'rejected' && !getConfirmedArrangementByServerId(UUID_INQ_1),
      'AUD-016.2: Authoritative confirm helper returns outcome=rejected and persists zero confirmed arrangement'
    );

    removeVisitorCredential(UUID_INQ_1);
    const noCredConfirm = await confirmProposal(UUID_INQ_1, UUID_MATCH_A);
    assert(
      noCredConfirm.success === false && noCredConfirm.failureKind === 'no_credential',
      'AUD-016.3: Missing visitor credential fails closed with failureKind=no_credential'
    );

    const nonUuidProdConfirm = await confirmProposal('local_inq_1', 'local_match_1');
    assert(
      nonUuidProdConfirm.success === false && nonUuidProdConfirm.failureKind === 'invalid_input',
      'AUD-016.4 / Safeguard 7: Non-UUID IDs fail closed in non-DEV runtime (zero production bypass)'
    );

    // =========================================================================
    // 2. AUD-018: Failed decline NEVER fabricates "matching" or clears proposal
    // =========================================================================
    resetStorage();
    saveInquiryRecordV2(makeInquiry(UUID_INQ_1));
    saveVisitorCredential(UUID_INQ_1, VALID_TOKEN_1);
    updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_A,
      response_id: UUID_RESP_A,
      response_type: 'accept_as_requested',
      message: 'Partner A ready to host you.',
      partner_name: 'Partner Alpha',
      partner_code: 'PRTA',
      cached_at: Date.now(),
    });

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: false, error: 'Cannot decline confirmed match' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const rejectedDecline = await declineProposal(UUID_INQ_1, UUID_MATCH_A, 'Too late');
    assert(
      rejectedDecline.success === false &&
        rejectedDecline.failureKind === 'rejected' &&
        rejectedDecline.httpStatus === 400,
      'AUD-018.1: Explicit HTTP 400 decline rejection returns failureKind=rejected'
    );

    const authRejectedDecline = await executeAuthoritativeDeclineProposal(UUID_INQ_1, UUID_MATCH_A, 'Too late');
    const cachedAfterRejectedDecline = getCachedProposalByServerId(UUID_INQ_1);
    assert(
      authRejectedDecline.outcome === 'rejected' && cachedAfterRejectedDecline?.match_id === UUID_MATCH_A,
      'AUD-018.2: Rejected decline keeps existing cached proposal intact (never falsely moves to matching)'
    );

    const nonUuidProdDecline = await declineProposal('local_inq_1', 'local_match_1');
    assert(
      nonUuidProdDecline.success === false && nonUuidProdDecline.failureKind === 'invalid_input',
      'AUD-018.3 / Safeguard 7: Non-UUID decline fails closed in non-DEV runtime'
    );

    // =========================================================================
    // 3. Safeguard 2: Duplicate submission prevention & network reconciliation
    // =========================================================================
    resetStorage();
    saveInquiryRecordV2(makeInquiry(UUID_INQ_1));
    saveVisitorCredential(UUID_INQ_1, VALID_TOKEN_1);

    let confirmCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/visitor_resolution/confirm')) {
        confirmCalls++;
        await new Promise((r) => setTimeout(r, 25));
        return new Response(
          JSON.stringify({ success: true, inquiry_id: UUID_INQ_1, match_id: UUID_MATCH_A, status: 'confirmed' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ success: false }), { status: 404 });
    }) as typeof fetch;

    const [dupConfirm1, dupConfirm2] = await Promise.all([
      executeAuthoritativeConfirmProposal(UUID_INQ_1, UUID_MATCH_A),
      executeAuthoritativeConfirmProposal(UUID_INQ_1, UUID_MATCH_A),
    ]);
    assert(
      confirmCalls === 1 && dupConfirm1.outcome === 'confirmed' && dupConfirm2.outcome === 'confirmed',
      'Safeguard 2.1: Concurrent duplicate confirm attempts issue exactly 1 server POST request'
    );

    let declineCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/visitor_resolution/decline')) {
        declineCalls++;
        await new Promise((r) => setTimeout(r, 25));
        return new Response(
          JSON.stringify({ success: true, inquiry_id: UUID_INQ_1, match_id: UUID_MATCH_A, status: 'matching' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ success: false }), { status: 404 });
    }) as typeof fetch;

    const [dupDecline1, dupDecline2] = await Promise.all([
      executeAuthoritativeDeclineProposal(UUID_INQ_1, UUID_MATCH_A),
      executeAuthoritativeDeclineProposal(UUID_INQ_1, UUID_MATCH_A),
    ]);
    assert(
      declineCalls === 1 && dupDecline1.outcome === 'declined' && dupDecline2.outcome === 'declined',
      'Safeguard 2.2: Concurrent duplicate decline attempts issue exactly 1 server POST request'
    );

    // Network interruption during confirm when server actually committed confirmation
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/visitor_resolution/confirm')) {
        throw new Error('Network connection reset');
      }
      if (url.includes('/visitor_resolution/status')) {
        return new Response(
          JSON.stringify({ success: true, inquiry_id: UUID_INQ_1, status: 'confirmed' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ success: false }), { status: 500 });
    }) as typeof fetch;

    const reconciledConfirm = await executeAuthoritativeConfirmProposal(UUID_INQ_1, UUID_MATCH_A);
    assert(
      reconciledConfirm.outcome === 'reconciled_confirmed',
      'Safeguard 2.3: Network interruption on confirm reconciles server status=confirmed without duplicate retry'
    );

    // Network interruption during confirm when server still has proposal open
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/visitor_resolution/confirm')) {
        throw new Error('Network timeout');
      }
      if (url.includes('/visitor_resolution/status')) {
        return new Response(
          JSON.stringify({ success: true, inquiry_id: UUID_INQ_1, status: 'awaiting_visitor' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/visitor_resolution/proposal')) {
        return new Response(
          JSON.stringify({ success: true, proposal_found: true, match_id: UUID_MATCH_A, response_id: UUID_RESP_A }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ success: false }), { status: 500 });
    }) as typeof fetch;

    const uncertainConfirm = await executeAuthoritativeConfirmProposal(UUID_INQ_1, UUID_MATCH_A);
    assert(
      uncertainConfirm.outcome === 'network_uncertain' && uncertainConfirm.failureKind === 'network',
      'Safeguard 2.4: Network interruption when proposal still pending returns network_uncertain (never fabricates confirmed)'
    );

    // Network interruption during decline when server already advanced to Partner B
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/visitor_resolution/decline')) {
        throw new Error('Connection dropped');
      }
      if (url.includes('/visitor_resolution/proposal')) {
        return new Response(
          JSON.stringify({
            success: true,
            proposal_found: true,
            match_id: UUID_MATCH_B,
            response_id: UUID_RESP_B,
            response_type: 'accept_as_requested',
            message: 'Partner B available',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ success: false }), { status: 500 });
    }) as typeof fetch;

    const reconciledAdvance = await executeAuthoritativeDeclineProposal(UUID_INQ_1, UUID_MATCH_A);
    assert(
      reconciledAdvance.outcome === 'reconciled_advanced' &&
        reconciledAdvance.match_id === UUID_MATCH_B &&
        reconciledAdvance.reconciledProposal?.match_id === UUID_MATCH_B,
      'Safeguard 2.5: Network interruption on decline reconciles server advance to Partner B'
    );

    // =========================================================================
    // 4. AUD-037: Zero hardcoded contacts & zero UNO1/DEFAULT fabrication
    // =========================================================================
    resetStorage();
    saveInquiryRecordV2(makeInquiry(UUID_INQ_1));
    saveInquiryRecordV2(makeInquiry(UUID_INQ_2));

    saveConfirmedArrangementV2(UUID_INQ_1, {
      match_id: UUID_MATCH_A,
      partner_name: 'Synthetic Partner X',
      partner_code: 'PRTX',
      contact_phone: null,
      contact_email: null,
      introduction: 'Verified bio for Partner X',
      confirmed_terms: 'Confirmed X',
      proposed_start_at: null,
      confirmed_at: Date.now(),
    });
    saveConfirmedArrangementV2(UUID_INQ_2, {
      match_id: UUID_MATCH_B,
      partner_name: 'Synthetic Partner Y',
      partner_code: 'PRTY',
      contact_phone: null,
      contact_email: null,
      introduction: null,
      confirmed_terms: 'Confirmed Y',
      proposed_start_at: null,
      confirmed_at: Date.now(),
    });

    const introX = await fetchPartnerIntroduction(UUID_INQ_1);
    const introY = await fetchPartnerIntroduction(UUID_INQ_2);

    const FORBIDDEN_CONTACTS = [
      '+381 62 187 3260',
      '+381 62 186 9850',
      '+381 64 372 1524',
      'concierge@idemo.travel',
      'reservation@belgradeinsider.rs',
    ];
    assert(
      introX.contact_phone === null &&
        introX.contact_email === null &&
        introX.partner_name === 'Synthetic Partner X' &&
        introX.partner_code === 'PRTX',
      'AUD-037.1: Confirmed synthetic Partner X with null contacts keeps null contacts (zero hardcoded fallback)'
    );
    assert(
      introY.contact_phone === null &&
        introY.contact_email === null &&
        introY.introduction_available === false &&
        introY.partner_code !== 'UNO1' &&
        introY.partner_name !== 'Belgrade Undercover Walking' &&
        !FORBIDDEN_CONTACTS.includes(String(introY.contact_phone || '')) &&
        !FORBIDDEN_CONTACTS.includes(String(introY.contact_email || '')),
      'AUD-037.2: Confirmed synthetic Partner Y with null contacts & no intro never fabricates contacts or UNO1/DEFAULT identity'
    );

    // Remote endpoint returning introduction_available: false must NOT fall back to UNO1
    saveVisitorCredential(UUID_INQ_2, VALID_TOKEN_2);
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          introduction_available: false,
          partner_name: 'Synthetic Partner Y',
          partner_code: 'PRTY',
          contact_phone: null,
          contact_email: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const remoteNoIntro = await fetchPartnerIntroduction(UUID_INQ_2);
    assert(
      remoteNoIntro.introduction_available === false &&
        remoteNoIntro.partner_code === 'PRTY' &&
        remoteNoIntro.contact_phone === null &&
        remoteNoIntro.contact_email === null,
      'AUD-037.3: Authoritative remote introduction_available=false never falls back to UNO1 or hardcoded contacts'
    );

    // =========================================================================
    // 5. AUD-038: Draft / unapproved partner bio & photo NEVER exposed to Visitor
    // =========================================================================
    resetStorage();
    saveInquiryRecordV2(makeInquiry(UUID_INQ_1));
    updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_A,
      response_id: UUID_RESP_A,
      response_type: 'accept_as_requested',
      message: 'Proposal from draft-only partner',
      partner_name: 'Draft Partner One',
      partner_code: 'SYN1',
      cached_at: Date.now(),
    });
    safeStorage.setItem(
      'idemo_partner_passport_SYN1',
      JSON.stringify({
        review_status: 'draft',
        intro_draft: 'SECRET UNAPPROVED DRAFT BIO',
        bio: 'UNAPPROVED LEGACY BIO',
        draft_photo_path: '/assets/draft_unapproved.jpg',
        photo_url: '/assets/draft_unapproved.jpg',
      })
    );

    const draftOnlyIntro = await fetchPartnerIntroduction(UUID_INQ_1);
    assert(
      draftOnlyIntro.introduction_available === false &&
        !draftOnlyIntro.introduction &&
        draftOnlyIntro.photo_url === null,
      'AUD-038.1: Unapproved intro_draft, bio, and draft_photo_path are NEVER exposed to Visitor'
    );

    // Pending revision over already-published passport exposes ONLY published content
    saveInquiryRecordV2(makeInquiry(UUID_INQ_2));
    updateInquiryCachedProposalV2(UUID_INQ_2, {
      schema_version: 1,
      match_id: UUID_MATCH_B,
      response_id: UUID_RESP_B,
      response_type: 'accept_as_requested',
      message: 'Proposal from published partner with pending draft',
      partner_name: 'Published Partner Two',
      partner_code: 'SYN2',
      cached_at: Date.now(),
    });
    safeStorage.setItem(
      'idemo_partner_passport_SYN2',
      JSON.stringify({
        review_status: 'pending_review',
        intro_published: 'Approved Canonical Published Bio',
        published_photo_path: '/assets/approved_photo.jpg',
        intro_draft: 'UNAPPROVED PENDING REVISION',
        draft_photo_path: '/assets/unapproved_new_photo.jpg',
      })
    );

    const publishedOverDraftIntro = await fetchPartnerIntroduction(UUID_INQ_2);
    assert(
      publishedOverDraftIntro.introduction_available === true &&
        publishedOverDraftIntro.introduction === 'Approved Canonical Published Bio' &&
        publishedOverDraftIntro.photo_url === '/assets/approved_photo.jpg',
      'AUD-038.2: Pending revision exposes strictly intro_published and published_photo_path (never intro_draft or draft_photo_path)'
    );

    // =========================================================================
    // 6. AUD-022 & AUD-039 + Safeguard 4: Rematch clearing, non-empty IDs, explicit null clearing
    // =========================================================================
    resetStorage();
    saveInquiryRecordV2(makeInquiry(UUID_INQ_1));
    const tBase = Date.now() - 5000;

    updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_A,
      response_id: UUID_RESP_A,
      response_type: 'accept_as_requested',
      message: 'Partner A offer',
      visitor_read_at: '2026-06-01T10:00:00Z',
      partner_name: 'Partner Alpha',
      partner_code: 'PRTA',
      partner_category: 'Guide',
      partner_photo_url: '/assets/alpha.jpg',
      partner_intro: 'Alpha bio',
      partner_languages: ['English', 'Serbian'],
      contact_phone: '+381 60 111 2222',
      contact_email: 'alpha@example.com',
      cached_at: tBase,
    });

    // Empty / whitespace identifiers must NEVER preserve Partner A data
    assert(
      !isValidProposalIdentityMatch(getCachedProposalByServerId(UUID_INQ_1), '', UUID_RESP_A) &&
        !isValidProposalIdentityMatch(getCachedProposalByServerId(UUID_INQ_1), UUID_MATCH_A, '   '),
      'Safeguard 4.1: Empty or whitespace match_id/response_id never matches cached identity'
    );
    const emptyIdWrite = updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: '   ',
      response_id: UUID_RESP_A,
      response_type: 'accept_as_requested',
      message: 'Malformed',
      cached_at: Date.now(),
    });
    assert(
      emptyIdWrite === false && getCachedProposalByServerId(UUID_INQ_1)?.match_id === UUID_MATCH_A,
      'Safeguard 4.2: Writing proposal with empty match_id is rejected cleanly'
    );

    // Explicit server nulls on SAME (match_id, response_id) MUST clear cached sensitive fields
    const nullClearApplied = updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_A,
      response_id: UUID_RESP_A,
      response_type: 'accept_as_requested',
      message: 'Partner A updated',
      contact_phone: null,
      contact_email: null,
      partner_photo_url: null,
      partner_intro: null,
      visitor_read_at: null,
      cached_at: tBase + 1000,
    });
    const afterExplicitNull = getCachedProposalByServerId(UUID_INQ_1);
    assert(
      nullClearApplied === true &&
        afterExplicitNull?.contact_phone === null &&
        afterExplicitNull?.contact_email === null &&
        afterExplicitNull?.partner_photo_url === null &&
        afterExplicitNull?.partner_intro === null &&
        afterExplicitNull?.visitor_read_at === null &&
        afterExplicitNull?.partner_name === 'Partner Alpha',
      'Safeguard 4.3: Explicit server nulls clear cached sensitive fields while undefined preserves same-match non-sensitive metadata'
    );

    // Re-populate Partner A fields, then rematch to Partner B
    updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_A,
      response_id: UUID_RESP_A,
      response_type: 'accept_as_requested',
      message: 'Partner A offer',
      visitor_read_at: '2026-06-01T10:00:00Z',
      partner_name: 'Partner Alpha',
      partner_code: 'PRTA',
      partner_photo_url: '/assets/alpha.jpg',
      partner_intro: 'Alpha bio',
      contact_phone: '+381 60 111 2222',
      contact_email: 'alpha@example.com',
      cached_at: tBase + 2000,
    });

    // Same match_id but NEW response_id clears prior read status & metadata
    updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_A,
      response_id: UUID_RESP_A2,
      response_type: 'propose_alternative',
      message: 'New counter-response without metadata',
      cached_at: tBase + 2500,
    });
    const afterNewRespId = getCachedProposalByServerId(UUID_INQ_1);
    assert(
      afterNewRespId?.response_id === UUID_RESP_A2 &&
        afterNewRespId?.partner_name === undefined &&
        afterNewRespId?.contact_phone === undefined &&
        afterNewRespId?.visitor_read_at === null,
      'AUD-039.1: Changing response_id clears previous metadata and visitor_read_at'
    );

    // Re-seed Partner A then switch to Partner B (rematch)
    updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_A,
      response_id: UUID_RESP_A,
      response_type: 'accept_as_requested',
      message: 'Partner A offer',
      visitor_read_at: '2026-06-01T10:00:00Z',
      partner_name: 'Partner Alpha',
      partner_code: 'PRTA',
      partner_photo_url: '/assets/alpha.jpg',
      partner_intro: 'Alpha bio',
      contact_phone: '+381 60 111 2222',
      contact_email: 'alpha@example.com',
      cached_at: tBase + 3000,
    });
    updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_B,
      response_id: UUID_RESP_B,
      response_type: 'accept_as_requested',
      message: 'Partner B offer',
      cached_at: tBase + 4000,
    });
    const afterRematchB = getCachedProposalByServerId(UUID_INQ_1);
    assert(
      afterRematchB?.match_id === UUID_MATCH_B &&
        afterRematchB?.response_id === UUID_RESP_B &&
        afterRematchB?.partner_name === undefined &&
        afterRematchB?.partner_code === undefined &&
        afterRematchB?.partner_photo_url === undefined &&
        afterRematchB?.partner_intro === undefined &&
        afterRematchB?.contact_phone === undefined &&
        afterRematchB?.contact_email === undefined &&
        afterRematchB?.visitor_read_at === null,
      'AUD-022 / AUD-039.2: Rematch Partner A -> Partner B clears all Partner A identity, bio, photo, contacts, and read status'
    );

    // =========================================================================
    // 7. Safeguard 3: Delayed / out-of-order responses NEVER restore obsolete state
    // =========================================================================
    const delayedStaleWrite = updateInquiryCachedProposalV2(
      UUID_INQ_1,
      {
        schema_version: 1,
        match_id: UUID_MATCH_A,
        response_id: UUID_RESP_A,
        response_type: 'accept_as_requested',
        message: 'Delayed stale Partner A response',
        partner_name: 'Partner Alpha',
        contact_phone: '+381 60 111 2222',
        visitor_read_at: '2026-06-01T10:00:00Z',
        cached_at: tBase + 3500,
      },
      { expectedStartedAt: tBase + 3100 }
    );
    const afterDelayedA = getCachedProposalByServerId(UUID_INQ_1);
    assert(
      delayedStaleWrite === false &&
        afterDelayedA?.match_id === UUID_MATCH_B &&
        afterDelayedA?.partner_name === undefined &&
        afterDelayedA?.contact_phone === undefined,
      'Safeguard 3.1: Delayed Partner A response arriving after Partner B is ignored and cannot restore obsolete identity/contacts'
    );

    const delayedClear = clearCachedProposalV2(UUID_INQ_1, { expectedStartedAt: tBase + 3100 });
    assert(
      delayedClear === false && getCachedProposalByServerId(UUID_INQ_1)?.match_id === UUID_MATCH_B,
      'Safeguard 3.2: Delayed proposal_found=false clear started before Partner B cannot erase newer Partner B proposal'
    );

    // Mark Partner B as read at tBase + 4500, then test delayed unread poll started at tBase + 4100
    updateInquiryCachedProposalV2(UUID_INQ_1, {
      ...afterDelayedA!,
      visitor_read_at: '2026-06-02T12:00:00Z',
      cached_at: tBase + 4500,
    });
    const delayedUnreadOverwrite = updateInquiryCachedProposalV2(
      UUID_INQ_1,
      {
        schema_version: 1,
        match_id: UUID_MATCH_B,
        response_id: UUID_RESP_B,
        response_type: 'accept_as_requested',
        message: 'Partner B offer',
        visitor_read_at: null,
        cached_at: tBase + 4600,
      },
      { expectedStartedAt: tBase + 4100 }
    );
    assert(
      delayedUnreadOverwrite === false &&
        getCachedProposalByServerId(UUID_INQ_1)?.visitor_read_at === '2026-06-02T12:00:00Z',
      'Safeguard 3.3: Delayed poll started before read-mark cannot reset visitor_read_at back to null'
    );

    // Confirm arrangement, then verify delayed proposal poll cannot resurrect cached_proposal
    saveConfirmedArrangementV2(UUID_INQ_1, {
      match_id: UUID_MATCH_B,
      partner_name: 'Partner Beta',
      partner_code: 'PRTB',
      contact_phone: '+381 60 999 0000',
      contact_email: 'beta@example.com',
      introduction: 'Beta intro',
      confirmed_terms: 'Partner B offer',
      proposed_start_at: null,
      confirmed_at: Date.now(),
    });
    const postConfirmResurrect = updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_B,
      response_id: UUID_RESP_B,
      response_type: 'accept_as_requested',
      message: 'Delayed resurrect',
      cached_at: Date.now(),
    });
    assert(
      postConfirmResurrect === false && getCachedProposalByServerId(UUID_INQ_1) === null,
      'Safeguard 3.4: Delayed proposal update cannot resurrect cached_proposal after arrangement confirmation'
    );

    // =========================================================================
    // 8. AUD-040 + Safeguards 6 & 7: Expired proposal clearing & dev fixture isolation
    // =========================================================================
    resetStorage();
    saveInquiryRecordV2(makeInquiry(UUID_INQ_1));
    saveVisitorCredential(UUID_INQ_1, VALID_TOKEN_1);
    const cachedAt = Date.now() - 1000;
    updateInquiryCachedProposalV2(UUID_INQ_1, {
      schema_version: 1,
      match_id: UUID_MATCH_A,
      response_id: UUID_RESP_A,
      response_type: 'accept_as_requested',
      message: 'Named server proposal',
      partner_name: 'Named Server Host',
      partner_intro: 'Published intro text',
      cached_at: cachedAt,
    });

    assert(
      getUnreadProposalsCount('serbia') === 1,
      'Safeguard 8.1: Legitimate unread proposal still lights Visitor Red Dot count accurately'
    );
    markProposalAsSeen(UUID_INQ_1, `${UUID_MATCH_A}_${UUID_RESP_A}`);
    assert(
      getUnreadProposalsCount('serbia') === 0,
      'Safeguard 8.2: Marking proposal seen still clears Visitor Red Dot accurately'
    );

    const clearedNamedServerProposal = clearCachedProposalV2(UUID_INQ_1, { expectedStartedAt: Date.now() });
    assert(
      clearedNamedServerProposal === true && getCachedProposalByServerId(UUID_INQ_1) === null,
      'AUD-040.1: Authoritative clear removes expired server proposal even when partner_name and partner_intro were cached'
    );

    assert(
      isExplicitDevLocalFixtureMatch('local_match_123', false) === false &&
        isExplicitDevLocalFixtureMatch('dev_fixture_123', false) === false &&
        isExplicitDevLocalFixtureMatch('match_123', true) === false &&
        isExplicitDevLocalFixtureMatch(UUID_MATCH_A, true) === false &&
        isExplicitDevLocalFixtureMatch('local_match_123', true) === true &&
        isExplicitDevLocalFixtureMatch('dev_fixture_123', true) === true,
      'AUD-040.2 / Safeguard 7: Synthetic fixture exemption restricted strictly to DEV + explicit local_match_/dev_fixture_ prefix'
    );

    // =========================================================================
    // 9. Static / Structural Verification of App.tsx & PlanCard.tsx Safeguards
    // =========================================================================
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const planCardSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PlanCard.tsx'), 'utf8');
    const serviceSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/inquiryService.ts'), 'utf8');

    assert(
      !appSrc.includes('Boolean(existingCache.partner_intro || existingCache.partner_name)') &&
        !planCardSrc.includes('Boolean(existingCached.partner_intro || existingCached.partner_name)'),
      'AUD-040.3: Removed partner_name/partner_intro bypass that prevented clearing expired server proposals in App.tsx & PlanCard.tsx'
    );
    assert(
      !planCardSrc.includes('Graceful fallback when proposal was bridged via Partner Portal') &&
        !planCardSrc.includes('Graceful fallback if local queue or bridged proposal in preview environment') &&
        planCardSrc.includes('executeAuthoritativeConfirmProposal') &&
        planCardSrc.includes('executeAuthoritativeDeclineProposal') &&
        planCardSrc.includes('actionInFlightRef') &&
        planCardSrc.includes('introFetchSeqRef') &&
        planCardSrc.includes('syncSeqRef'),
      'AUD-016 / AUD-018 / Safeguards 1-3: PlanCard.tsx removes fabricated fallbacks and wires authoritative reconciliation + sequence/in-flight guards'
    );
    assert(
      !serviceSrc.includes('+381 62 187 3260') &&
        !serviceSrc.includes('+381 62 186 9850') &&
        !serviceSrc.includes('+381 64 372 1524') &&
        !serviceSrc.includes('reservation@belgradeinsider.rs') &&
        !serviceSrc.includes('parsed.intro_draft') &&
        !serviceSrc.includes('parsed.draft_photo_path'),
      'AUD-037 / AUD-038: inquiryService.ts contains zero hardcoded fallback contacts and zero visitor-side draft bio/photo reads'
    );

    // =========================================================================
    // 10. AUD-038 Closure: Actual PlanCard.tsx Runtime Introduction Resolution
    //     (RS, non-RS, synthetic ZZ Zedland, and all 7 supported languages)
    // =========================================================================
    const planCardEntry = path.resolve(process.cwd(), 'src/components/PlanCard.tsx');
    const builtPlanCard = await esbuild.build({
      entryPoints: [planCardEntry],
      bundle: true,
      write: false,
      format: 'cjs',
      platform: 'node',
      jsx: 'automatic',
      plugins: [
        {
          name: 'stub-non-intro-plancard-deps',
          setup(build) {
            // Stub sibling/UI/asset imports so the real compiled PlanCard.tsx exports
            // (PARTNER_INTRO_UNAVAILABLE_COPY & resolveVisitorPartnerIntroductionDisplay)
            // execute directly in Node without pulling browser CSS/images/App.tsx.
            build.onResolve({ filter: /.*/ }, (args) => {
              if (args.kind === 'entry-point') return null;
              return { path: args.path, namespace: 'plan-card-stub' };
            });
            build.onLoad({ filter: /.*/, namespace: 'plan-card-stub' }, () => ({
              contents: 'module.exports = new Proxy({}, { get: () => () => null });',
              loader: 'js',
            }));
          },
        },
      ],
    });

    const nodeRequire = createRequire(import.meta.url);
    const planCardModule: { exports: Record<string, any> } = { exports: {} };
    const compiledCode = builtPlanCard.outputFiles[0].text;
    vm.runInNewContext(compiledCode, {
      module: planCardModule,
      exports: planCardModule.exports,
      require: nodeRequire,
      console,
      process,
      Buffer,
      setTimeout,
      clearTimeout,
      URL,
    });

    const resolveVisitorPartnerIntroductionDisplay =
      planCardModule.exports.resolveVisitorPartnerIntroductionDisplay as (params: any) => {
        hasApprovedIntro: boolean;
        text: string;
        source: 'active_proposal' | 'intro_data' | 'unavailable';
      };
    const PARTNER_INTRO_UNAVAILABLE_COPY =
      planCardModule.exports.PARTNER_INTRO_UNAVAILABLE_COPY as Record<string, string>;

    const FORBIDDEN_FABRICATED_RE =
      /belgrade|beograd|serbian|serbia|srbija|licensed local guide|traditional gastronomy/i;

    assert(
      typeof resolveVisitorPartnerIntroductionDisplay === 'function' &&
        Boolean(PARTNER_INTRO_UNAVAILABLE_COPY),
      'AUD-038.C1 (Runtime): Compiled PlanCard.tsx exports resolveVisitorPartnerIntroductionDisplay and PARTNER_INTRO_UNAVAILABLE_COPY'
    );

    // 10.1 Approved current identity-matched introductions remain visible for RS, non-RS (ME/HR/HU/ES), and ZZ Zedland
    const countryApprovedSamples = [
      {
        country: 'RS',
        partnerCode: 'RS01',
        intro: 'Licensed Nis and Southern Serbia heritage guide specializing in Roman archaeological corridors.',
      },
      {
        country: 'ME',
        partnerCode: 'ME01',
        intro: 'Licensed Kotor Bay maritime historian and private coastal host.',
      },
      {
        country: 'ES',
        partnerCode: 'ES01',
        intro: 'Official Andalusian architectural historian leading private Seville courtyard walks.',
      },
      {
        country: 'ZZ',
        partnerCode: 'ZZ01',
        intro: 'Verified Zedland synthetic sandbox concierge partner for Central Valley testing.',
      },
    ];

    const allApprovedVisible = countryApprovedSamples.every((sample) => {
      const fromProposal = resolveVisitorPartnerIntroductionDisplay({
        activeProposal: {
          proposal_found: true,
          match_id: UUID_MATCH_A,
          response_id: UUID_RESP_A,
          partner_code: sample.partnerCode,
          partner_intro: sample.intro,
        },
        introData: null,
        language: 'en',
        expectedIdentity: { match_id: UUID_MATCH_A, response_id: UUID_RESP_A },
      });
      const fromIntroData = resolveVisitorPartnerIntroductionDisplay({
        activeProposal: {
          proposal_found: true,
          match_id: UUID_MATCH_A,
          response_id: UUID_RESP_A,
          partner_code: sample.partnerCode,
        },
        introData: {
          success: true,
          introduction_available: true,
          partner_code: sample.partnerCode,
          introduction: sample.intro,
        },
        language: 'en',
        expectedIdentity: { match_id: UUID_MATCH_A, response_id: UUID_RESP_A },
      });
      return (
        fromProposal.hasApprovedIntro === true &&
        fromProposal.source === 'active_proposal' &&
        fromProposal.text === sample.intro &&
        fromIntroData.hasApprovedIntro === true &&
        fromIntroData.source === 'intro_data' &&
        fromIntroData.text === sample.intro
      );
    });
    assert(
      allApprovedVisible,
      'AUD-038.C2 (Runtime): Approved current identity-matched partner introductions remain visible across RS, non-RS (ME, ES), and ZZ Zedland'
    );

    // 10.2 Missing & empty/whitespace intros return neutral country-agnostic unavailable text (never fabricated Belgrade bio)
    const missingOrWhitespaceCases = [undefined, '', '   \n\t  '].every((blankVal) => {
      const res = resolveVisitorPartnerIntroductionDisplay({
        activeProposal: {
          proposal_found: true,
          match_id: UUID_MATCH_A,
          response_id: UUID_RESP_A,
          partner_code: 'ZZ01',
          partner_intro: blankVal,
        },
        introData: {
          success: true,
          introduction_available: true,
          partner_code: 'ZZ01',
          introduction: blankVal,
        },
        language: 'en',
      });
      return (
        res.hasApprovedIntro === false &&
        res.source === 'unavailable' &&
        res.text === PARTNER_INTRO_UNAVAILABLE_COPY.en &&
        !FORBIDDEN_FABRICATED_RE.test(res.text)
      );
    });
    assert(
      missingOrWhitespaceCases,
      'AUD-038.C3 (Runtime): Missing, empty, and whitespace-only introductions render neutral unavailable text with zero fabricated bio'
    );

    // 10.3 Suppressed / unapproved server introduction response suppresses even cached proposal intro across RS, non-RS, and ZZ
    resetStorage();
    const zzInquiryId = '33333333-3333-4333-8333-333333333333';
    saveInquiryRecordV2(
      makeInquiry(zzInquiryId, {
        country_id: 'zedland',
        country_code: 'ZZ' as any,
        recommendation_id: 'zz_central_square',
        recommendation_title: 'Zed City Central Square',
      })
    );
    saveVisitorCredential(zzInquiryId, VALID_TOKEN_1);
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          introduction_available: false,
          partner_code: 'ZZ01',
          partner_name: 'Zedland Test Host',
          introduction: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const zzSuppressedIntro = await fetchPartnerIntroduction(zzInquiryId);
    const zzSuppressedDisplay = resolveVisitorPartnerIntroductionDisplay({
      activeProposal: {
        proposal_found: true,
        match_id: UUID_MATCH_A,
        response_id: UUID_RESP_A,
        partner_code: 'ZZ01',
        partner_intro: 'Stale unapproved cached draft bio',
      },
      introData: zzSuppressedIntro,
      language: 'en',
    });
    const rsSuppressedDisplay = resolveVisitorPartnerIntroductionDisplay({
      activeProposal: {
        proposal_found: true,
        match_id: UUID_MATCH_A,
        response_id: UUID_RESP_A,
        partner_code: 'RS09',
        partner_intro: 'Stale RS cached draft bio',
      },
      introData: {
        success: true,
        introduction_available: false,
        partner_code: 'RS09',
      },
      language: 'sr',
    });
    assert(
      zzSuppressedIntro.introduction_available === false &&
        zzSuppressedDisplay.hasApprovedIntro === false &&
        zzSuppressedDisplay.source === 'unavailable' &&
        !FORBIDDEN_FABRICATED_RE.test(zzSuppressedDisplay.text) &&
        rsSuppressedDisplay.hasApprovedIntro === false &&
        rsSuppressedDisplay.text === PARTNER_INTRO_UNAVAILABLE_COPY.sr &&
        !FORBIDDEN_FABRICATED_RE.test(rsSuppressedDisplay.text),
      'AUD-038.C4 (Runtime): Authoritative suppressed/unapproved introduction suppresses stale text for RS and ZZ Zedland without fabricating Belgrade bio'
    );

    // 10.4 Mismatched / stale identity (partner_code, match_id, response_id, or expectedIdentity mismatch) never leaks unrelated intro
    const mismatchByPartnerCode = resolveVisitorPartnerIntroductionDisplay({
      activeProposal: {
        proposal_found: true,
        match_id: UUID_MATCH_B,
        response_id: UUID_RESP_B,
        partner_code: 'ME02',
      },
      introData: {
        success: true,
        introduction_available: true,
        partner_code: 'RS01',
        introduction: 'Previous RS01 partner bio that must never leak to ME02',
      },
      language: 'en',
    });
    const mismatchByMatchId = resolveVisitorPartnerIntroductionDisplay({
      activeProposal: {
        proposal_found: true,
        match_id: UUID_MATCH_B,
        response_id: UUID_RESP_B,
        partner_code: 'ZZ02',
      },
      introData: {
        success: true,
        introduction_available: true,
        match_id: UUID_MATCH_A,
        partner_code: 'ZZ02',
        introduction: 'Old match A introduction',
      },
      language: 'en',
    });
    const mismatchByExpectedIdentity = resolveVisitorPartnerIntroductionDisplay({
      activeProposal: {
        proposal_found: true,
        match_id: UUID_MATCH_A,
        response_id: UUID_RESP_A,
        partner_code: 'RS01',
        partner_intro: 'Stale activeProposal from replaced match A',
      },
      introData: null,
      language: 'en',
      expectedIdentity: { match_id: UUID_MATCH_B, response_id: UUID_RESP_B },
    });
    const missingIdentityIds = resolveVisitorPartnerIntroductionDisplay({
      activeProposal: {
        proposal_found: true,
        match_id: '   ',
        response_id: '',
        partner_intro: 'Should not display without authoritative match/response IDs',
      },
      introData: null,
      language: 'en',
    });
    assert(
      mismatchByPartnerCode.hasApprovedIntro === false &&
        mismatchByMatchId.hasApprovedIntro === false &&
        mismatchByExpectedIdentity.hasApprovedIntro === false &&
        missingIdentityIds.hasApprovedIntro === false &&
        !FORBIDDEN_FABRICATED_RE.test(mismatchByPartnerCode.text),
      'AUD-038.C5 (Runtime): Mismatched partner_code, match_id, expectedIdentity, or missing IDs block stale/unrelated intro leakage'
    );

    // 10.5 End-to-end replacement proposal & explicit-null clearing in inquiryStorage -> PlanCard intro resolver (RS, non-RS HR, ZZ Zedland)
    const replacementAndNullPassed = (
      [
        { id: UUID_INQ_1, countryId: 'serbia', countryCode: 'RS', codeA: 'RS10', codeB: 'RS20' },
        { id: UUID_INQ_2, countryId: 'croatia', countryCode: 'HR', codeA: 'HR10', codeB: 'HR20' },
        { id: zzInquiryId, countryId: 'zedland', countryCode: 'ZZ', codeA: 'ZZ10', codeB: 'ZZ20' },
      ] as const
    ).every((tc) => {
      resetStorage();
      saveInquiryRecordV2(
        makeInquiry(tc.id, {
          country_id: tc.countryId,
          country_code: tc.countryCode as any,
        })
      );

      // Step A: Partner A active proposal with approved intro
      updateInquiryCachedProposalV2(tc.id, {
        schema_version: 1,
        match_id: UUID_MATCH_A,
        response_id: UUID_RESP_A,
        response_type: 'accept_as_requested',
        message: 'Partner A ready',
        partner_code: tc.codeA,
        partner_name: `Partner ${tc.codeA}`,
        partner_intro: `Approved intro for ${tc.codeA}`,
        cached_at: Date.now(),
      });

      // Step B: Same-identity server update explicitly clears partner_intro to null
      updateInquiryCachedProposalV2(tc.id, {
        schema_version: 1,
        match_id: UUID_MATCH_A,
        response_id: UUID_RESP_A,
        response_type: 'accept_as_requested',
        message: 'Partner A updated',
        partner_code: tc.codeA,
        partner_intro: null as any,
        cached_at: Date.now() + 10,
      });
      const afterNullClear = getCachedProposalByServerId(tc.id);
      const displayAfterNull = resolveVisitorPartnerIntroductionDisplay({
        activeProposal: afterNullClear ? { proposal_found: true, ...afterNullClear } : null,
        introData: {
          success: true,
          introduction_available: true,
          introduction: `Unbound stale intro for ${tc.codeA}`,
        },
        language: 'en',
      });

      // Step C: Replacement proposal from Partner B (new match_id & response_id, no intro yet)
      updateInquiryCachedProposalV2(tc.id, {
        schema_version: 1,
        match_id: UUID_MATCH_B,
        response_id: UUID_RESP_B,
        response_type: 'accept_as_requested',
        message: 'Partner B ready',
        partner_code: tc.codeB,
        partner_name: `Partner ${tc.codeB}`,
        cached_at: Date.now() + 20,
      });
      const afterReplacement = getCachedProposalByServerId(tc.id);
      const displayAfterReplacement = resolveVisitorPartnerIntroductionDisplay({
        activeProposal: afterReplacement ? { proposal_found: true, ...afterReplacement } : null,
        introData: {
          success: true,
          introduction_available: true,
          partner_code: tc.codeA,
          introduction: `Previous partner ${tc.codeA} bio`,
        },
        language: 'en',
      });

      return (
        afterNullClear?.partner_intro === null &&
        displayAfterNull.hasApprovedIntro === false &&
        !FORBIDDEN_FABRICATED_RE.test(displayAfterNull.text) &&
        afterReplacement?.match_id === UUID_MATCH_B &&
        afterReplacement?.partner_intro === undefined &&
        displayAfterReplacement.hasApprovedIntro === false &&
        !displayAfterReplacement.text.includes(tc.codeA) &&
        !FORBIDDEN_FABRICATED_RE.test(displayAfterReplacement.text)
      );
    });
    assert(
      replacementAndNullPassed,
      'AUD-038.C6 (Runtime): Explicit-null clearing and partner replacement never retain or fabricate intros across RS, HR, and ZZ Zedland'
    );

    // 10.6 All 7 supported languages (EN, SR, HU, DE, ES, RU, ZH) + unknown locale fallback
    const SUPPORTED_7_LANGS = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;
    const seenCopy = new Set<string>();
    const all7LangsValid = SUPPORTED_7_LANGS.every((lang) => {
      const res = resolveVisitorPartnerIntroductionDisplay({
        activeProposal: {
          proposal_found: true,
          match_id: UUID_MATCH_A,
          response_id: UUID_RESP_A,
          partner_code: 'ZZ01',
        },
        introData: null,
        language: lang,
      });
      seenCopy.add(res.text);
      return (
        res.hasApprovedIntro === false &&
        res.source === 'unavailable' &&
        typeof res.text === 'string' &&
        res.text.trim().length > 8 &&
        res.text === PARTNER_INTRO_UNAVAILABLE_COPY[lang] &&
        !FORBIDDEN_FABRICATED_RE.test(res.text)
      );
    });
    const unknownLocaleFallback = resolveVisitorPartnerIntroductionDisplay({
      activeProposal: {
        proposal_found: true,
        match_id: UUID_MATCH_A,
        response_id: UUID_RESP_A,
      },
      introData: null,
      language: 'fr-FR',
    });
    assert(
      all7LangsValid &&
        seenCopy.size === 7 &&
        unknownLocaleFallback.hasApprovedIntro === false &&
        unknownLocaleFallback.text === PARTNER_INTRO_UNAVAILABLE_COPY.en,
      'AUD-038.C7 (Runtime): All 7 supported languages (EN, SR, HU, DE, ES, RU, ZH) return distinct, neutral, country-agnostic unavailable text + safe EN fallback'
    );

    // 10.7 Supplemental structural guard (distinct from runtime checks above)
    assert(
      !planCardSrc.includes('I am a licensed local guide with strong knowledge of Belgrade') &&
        !planCardSrc.includes('Serbian history, cultural heritage and traditional gastronomy') &&
        planCardSrc.includes('resolveVisitorPartnerIntroductionDisplay({') &&
        planCardSrc.includes('visitor-passport-intro-unavailable') &&
        planCardSrc.includes('effectivePhotoUrl && !passportPhotoError'),
      'AUD-038.C8 (Supplemental Source Guard): PlanCard.tsx removes fabricated Belgrade/Serbia fallback, wires resolver, and preserves photo/contact gates'
    );

    console.log(`\nPackage 1 Handshake Integrity Summary: ${passed} passed, ${failed} failed`);
    if (failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSupabaseUrl === undefined) delete process.env.VITE_SUPABASE_URL;
    else process.env.VITE_SUPABASE_URL = originalSupabaseUrl;
    if (originalAnonKey === undefined) delete process.env.VITE_SUPABASE_ANON_KEY;
    else process.env.VITE_SUPABASE_ANON_KEY = originalAnonKey;
    resetStorage();
  }
}

runTests().catch((err) => {
  console.error('Package 1 test runner crashed:', err);
  process.exitCode = 1;
});
