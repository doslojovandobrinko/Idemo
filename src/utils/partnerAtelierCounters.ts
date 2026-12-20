/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Atelier — Option B Activity Counter Classifier
 *
 * Implements the Creator-approved Option B operational counters:
 *   1. Needs your attention (`needsAttention`)
 *   2. Awaiting visitor (`awaitingVisitor`)
 *   3. To acknowledge (`toAcknowledge`)
 *
 * Invariants:
 * - Positive allow-list classification ONLY (never infers actionable status from absence of flags).
 * - Terminal states ALWAYS take precedence over stale positive indicators.
 * - Acknowledged confirmations belong in archive and NEVER inflate active workload counters.
 * - Unknown, malformed, empty, or unrelated records are excluded from all three counters.
 * - Cross-scope duplicates ('new' + 'active') are deterministically deduplicated.
 * - Strict partner ownership and country isolation.
 * - Load-state safeguard: returns `null` counters during loading/partial/error/stale states
 *   so the UI renders "—" instead of misleading false zero values.
 */

import { normalizeAtelierCountryCode } from './partnerAtelierMedia';

export type AtelierLoadState = 'loading' | 'ready' | 'partial' | 'error';

export type AtelierInquiryBucket =
  | 'to_acknowledge'
  | 'needs_attention'
  | 'awaiting_visitor'
  | 'archived_confirmed'
  | 'terminal'
  | 'unknown';

export interface AtelierInquiryLike {
  id?: string | null;
  matchId?: string | null;
  match_id?: string | null;
  inquiryId?: string | null;
  inquiry_id?: string | null;
  recId?: string | number | null;
  partnerId?: string | null;
  partnerName?: string | null;
  country_id?: string | null;
  country_code?: string | null;
  status?: string | null;
  matchStatus?: string | null;
  rawMatchStatus?: string | null;
  inquiryStatus?: string | null;
  visitorConfirmed?: boolean | null;
  partnerAcknowledgedConfirmation?: boolean | null;
  alternativeOffer?: unknown;
}

export interface AtelierActivityCounts {
  needsAttention: number | null;
  awaitingVisitor: number | null;
  toAcknowledge: number | null;
  isReliable: boolean;
  loadState: AtelierLoadState;
  buckets: {
    needsAttention: AtelierInquiryLike[];
    awaitingVisitor: AtelierInquiryLike[];
    toAcknowledge: AtelierInquiryLike[];
    archivedConfirmed: AtelierInquiryLike[];
    terminal: AtelierInquiryLike[];
    unknown: AtelierInquiryLike[];
  };
}

const TERMINAL_STATUSES = new Set<string>([
  'released',
  'declined',
  'expired',
  'not_selected',
  'withdrawn',
  'answered / completed',
  'completed',
  'closed',
  'canceled',
  'cancelled',
  'archived',
  'failed',
  'rejected',
  'superseded',
]);

const CONFIRMED_MATCH_OR_UI_STATUSES = new Set<string>([
  'selected',
  'confirmed by traveler',
  'arrangement confirmed',
]);

const AWAITING_VISITOR_STATUSES = new Set<string>([
  'responded',
  'proposed',
  'accepted',
  'awaiting_visitor',
  'locked / accepted',
  'alternative proposed',
]);

const ACTIONABLE_INCOMING_STATUSES = new Set<string>([
  'offered',
  'viewed',
  'pending',
  'dispatched',
  'new',
  'dispatched stage 1',
  'dispatched stage 2',
  'dispatched stage 3',
]);

const BUCKET_PRECEDENCE: Record<AtelierInquiryBucket, number> = {
  terminal: 6,
  archived_confirmed: 5,
  to_acknowledge: 4,
  needs_attention: 3, // Counter-proposal overrides awaiting_visitor when merged; handled explicitly below
  awaiting_visitor: 2,
  unknown: 0,
};

function normStatus(val?: string | null): string {
  return typeof val === 'string' ? val.trim().toLowerCase() : '';
}

function getAllStatusTokens(inq: AtelierInquiryLike): string[] {
  return [
    normStatus(inq.status),
    normStatus(inq.matchStatus),
    normStatus(inq.rawMatchStatus),
    normStatus(inq.inquiryStatus),
  ].filter(Boolean);
}

function isCounterProposal(inq: AtelierInquiryLike): boolean {
  return (
    normStatus(inq.matchStatus) === 'counter_by_visitor' ||
    normStatus(inq.rawMatchStatus) === 'counter_by_visitor' ||
    normStatus(inq.status) === 'counter_by_visitor'
  );
}

/**
 * Classifies a single inquiry record using strict positive allow-list rules
 * where terminal states always take precedence over stale positive flags.
 */
export function classifyAtelierInquiry(inq: AtelierInquiryLike | null | undefined): AtelierInquiryBucket {
  if (!inq || typeof inq !== 'object') return 'unknown';

  const statusTokens = getAllStatusTokens(inq);
  const statusVal = normStatus(inq.status);
  const matchVal = normStatus(inq.matchStatus);
  const rawMatchVal = normStatus(inq.rawMatchStatus);
  const inquiryVal = normStatus(inq.inquiryStatus);

  // 1. Terminal states ALWAYS take precedence over stale positive indicators
  if (statusTokens.some((tok) => TERMINAL_STATUSES.has(tok))) {
    return 'terminal';
  }

  // 2. Traveler confirmation (positive authoritative indicators only)
  const isConfirmed =
    inq.visitorConfirmed === true ||
    CONFIRMED_MATCH_OR_UI_STATUSES.has(statusVal) ||
    CONFIRMED_MATCH_OR_UI_STATUSES.has(matchVal) ||
    CONFIRMED_MATCH_OR_UI_STATUSES.has(rawMatchVal) ||
    inquiryVal === 'confirmed';

  if (isConfirmed) {
    return inq.partnerAcknowledgedConfirmation === true ? 'archived_confirmed' : 'to_acknowledge';
  }

  // 3. Visitor counter-proposal requires partner attention
  if (isCounterProposal(inq)) {
    return 'needs_attention';
  }

  // 4. Partner already responded / proposed and is awaiting visitor decision
  const isAwaitingVisitor =
    AWAITING_VISITOR_STATUSES.has(statusVal) ||
    AWAITING_VISITOR_STATUSES.has(matchVal) ||
    AWAITING_VISITOR_STATUSES.has(rawMatchVal) ||
    Boolean(inq.alternativeOffer);

  if (isAwaitingVisitor) {
    return 'awaiting_visitor';
  }

  // 5. Known actionable incoming request states (positive allow-list only)
  const isActionableIncoming =
    ACTIONABLE_INCOMING_STATUSES.has(statusVal) ||
    ACTIONABLE_INCOMING_STATUSES.has(matchVal) ||
    ACTIONABLE_INCOMING_STATUSES.has(rawMatchVal);

  if (isActionableIncoming) {
    return 'needs_attention';
  }

  // 6. Unknown, empty, or malformed status — strictly fail-safe (never count as actionable)
  return 'unknown';
}

function getCanonicalKeys(inq: AtelierInquiryLike): string[] {
  const keys: string[] = [];
  const candidates = [inq.matchId, inq.match_id, inq.inquiryId, inq.inquiry_id, inq.id];
  for (const raw of candidates) {
    const clean = typeof raw === 'string' ? raw.trim() : '';
    if (clean && !keys.includes(clean)) {
      keys.push(clean);
    }
  }
  return keys;
}

function getMergeRank(inq: AtelierInquiryLike, bucket: AtelierInquiryBucket): number {
  if (bucket === 'needs_attention' && isCounterProposal(inq)) {
    return 3.5; // Counter-proposal supersedes earlier awaiting_visitor proposal
  }
  if (bucket === 'needs_attention') {
    return 1; // Plain incoming request is superseded by awaiting_visitor once partner responds
  }
  return BUCKET_PRECEDENCE[bucket];
}

export interface ComputeAtelierActivityParams {
  inquiries: AtelierInquiryLike[];
  partnerId?: string | null;
  partnerCode?: string | null;
  partnerName?: string | null;
  assignedRecIds?: Array<string | number>;
  activeCountryId?: string | null;
  activeCountryCode?: string | null;
  loadState: AtelierLoadState;
}

/**
 * Computes Option B Partner Atelier activity counters with partner isolation,
 * country isolation, cross-scope deduplication, conflict resolution, and load-state safety.
 */
export function computeAtelierActivityCounts(
  params: ComputeAtelierActivityParams
): AtelierActivityCounts {
  const {
    inquiries,
    partnerId,
    partnerCode,
    partnerName,
    assignedRecIds = [],
    activeCountryId,
    activeCountryCode,
    loadState,
  } = params;

  const emptyBuckets = {
    needsAttention: [] as AtelierInquiryLike[],
    awaitingVisitor: [] as AtelierInquiryLike[],
    toAcknowledge: [] as AtelierInquiryLike[],
    archivedConfirmed: [] as AtelierInquiryLike[],
    terminal: [] as AtelierInquiryLike[],
    unknown: [] as AtelierInquiryLike[],
  };

  if (loadState !== 'ready' || !partnerId) {
    return {
      needsAttention: null,
      awaitingVisitor: null,
      toAcknowledge: null,
      isReliable: false,
      loadState,
      buckets: emptyBuckets,
    };
  }

  const targetPartnerId = partnerId.trim().toLowerCase();
  const targetPartnerCode = (partnerCode || '').trim().toLowerCase();
  const targetPartnerName = (partnerName || '').trim().toLowerCase();
  const assignedRecSet = new Set(assignedRecIds.map((r) => String(r).trim()).filter(Boolean));
  const targetCountry = normalizeAtelierCountryCode(activeCountryCode, activeCountryId);

  // Step 1: Filter strictly by partner ownership & country scope
  const scoped: AtelierInquiryLike[] = [];
  for (const inq of inquiries) {
    if (!inq || typeof inq !== 'object') continue;

    // Country isolation: reject inquiries explicitly belonging to another country
    const inqCountry = normalizeAtelierCountryCode(inq.country_code, inq.country_id);
    if (targetCountry && inqCountry && inqCountry !== targetCountry) {
      continue;
    }

    // Partner ownership: check explicit partner fields first
    const pId = (inq.partnerId || '').trim().toLowerCase();
    const pName = (inq.partnerName || '').trim().toLowerCase();
    const directPartnerMatch =
      (pId && pId === targetPartnerId) ||
      (targetPartnerCode && pId === targetPartnerCode) ||
      (!pId && targetPartnerName && pName === targetPartnerName);

    const belongsToDifferentPartner =
      Boolean(pId) &&
      pId !== targetPartnerId &&
      (!targetPartnerCode || pId !== targetPartnerCode);

    const recMatch =
      !belongsToDifferentPartner &&
      Boolean(inq.recId !== null && inq.recId !== undefined && assignedRecSet.has(String(inq.recId).trim()));

    if (!directPartnerMatch && !recMatch) {
      continue;
    }

    scoped.push(inq);
  }

  // Step 2: Deterministic deduplication across 'new' and 'active' scopes
  // Records sharing matchId, inquiryId, or id collapse into one canonical entry.
  interface DedupGroup {
    representative: AtelierInquiryLike;
    bucket: AtelierInquiryBucket;
    rank: number;
    keys: Set<string>;
  }

  const groups: DedupGroup[] = [];
  const keyToGroup = new Map<string, DedupGroup>();

  for (const inq of scoped) {
    const keys = getCanonicalKeys(inq);
    const bucket = classifyAtelierInquiry(inq);
    const rank = getMergeRank(inq, bucket);

    // Find any existing group sharing one of this record's keys
    let matchedGroup: DedupGroup | undefined;
    for (const k of keys) {
      const existing = keyToGroup.get(k);
      if (existing) {
        matchedGroup = existing;
        break;
      }
    }

    if (!matchedGroup) {
      const newGroup: DedupGroup = {
        representative: inq,
        bucket,
        rank,
        keys: new Set(keys),
      };
      groups.push(newGroup);
      for (const k of keys) keyToGroup.set(k, newGroup);
    } else {
      // Merge keys and retain higher-precedence state deterministically
      for (const k of keys) {
        matchedGroup.keys.add(k);
        keyToGroup.set(k, matchedGroup);
      }
      // If both copies are confirmed and either has acknowledged, acknowledged wins (rank 5 > 4)
      if (rank > matchedGroup.rank) {
        matchedGroup.representative = inq;
        matchedGroup.bucket = bucket;
        matchedGroup.rank = rank;
      }
    }
  }

  // Step 3: Populate Option B operational buckets
  for (const g of groups) {
    switch (g.bucket) {
      case 'needs_attention':
        emptyBuckets.needsAttention.push(g.representative);
        break;
      case 'awaiting_visitor':
        emptyBuckets.awaitingVisitor.push(g.representative);
        break;
      case 'to_acknowledge':
        emptyBuckets.toAcknowledge.push(g.representative);
        break;
      case 'archived_confirmed':
        emptyBuckets.archivedConfirmed.push(g.representative);
        break;
      case 'terminal':
        emptyBuckets.terminal.push(g.representative);
        break;
      default:
        emptyBuckets.unknown.push(g.representative);
        break;
    }
  }

  return {
    needsAttention: emptyBuckets.needsAttention.length,
    awaitingVisitor: emptyBuckets.awaitingVisitor.length,
    toAcknowledge: emptyBuckets.toAcknowledge.length,
    isReliable: true,
    loadState,
    buckets: emptyBuckets,
  };
}
