/**
 * Pure, deterministic helpers for Partner Recommendation Slot Reservations (1st / 2nd / 3rd).
 * Enforces:
 *  - Privacy-safe slot availability states ('available' | 'mine_reserved' | 'mine_approved' | 'taken' | 'reserved_by_other')
 *  - Mutual exclusion per (recommendationId, priorityRank)
 *  - Partner quota limits: max 12 total recommendations, max 4 per rank tier (4x1st, 4x2nd, 4x3rd)
 *  - Permanent lock once Curator-approved, automatic release back to the availability pool when rejected/unselected
 */

export type SlotPriorityRank = 1 | 2 | 3;

export type SlotAvailabilityState =
  | 'available'
  | 'mine_reserved'
  | 'mine_approved'
  | 'taken'
  | 'reserved_by_other';

export interface RecommendationSlotEntry {
  recommendation_id: string;
  priority_rank: SlotPriorityRank;
  state: Exclude<SlotAvailabilityState, 'available'>;
}

export type SlotAvailabilityMap = Record<string, Partial<Record<SlotPriorityRank, SlotAvailabilityState>>>;

export const SLOT_PRIORITY_RANKS: readonly SlotPriorityRank[] = [1, 2, 3] as const;
export const MAX_TOTAL_RECOMMENDATION_SLOTS = 12;
export const MAX_SLOTS_PER_RANK_TIER = 4;

export function sanitizeSlotPriorityRank(value: unknown): SlotPriorityRank | null {
  const num = Number(value);
  if (num === 1 || num === 2 || num === 3) return num;
  return null;
}

export function sanitizeAppliedRecRanks(
  raw: unknown
): Record<string, SlotPriorityRank> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, SlotPriorityRank> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const recId = String(k).trim();
    const rank = sanitizeSlotPriorityRank(v);
    if (recId && rank !== null) {
      result[recId] = rank;
    }
  }
  return result;
}

/**
 * Converts a flat array of privacy-safe slot entries returned by Supabase into a fast lookup map.
 */
export function buildSlotAvailabilityMap(
  entries: readonly RecommendationSlotEntry[]
): SlotAvailabilityMap {
  const map: SlotAvailabilityMap = {};
  for (const entry of entries) {
    const recId = String(entry.recommendation_id || '').trim();
    const rank = sanitizeSlotPriorityRank(entry.priority_rank);
    if (!recId || rank === null) continue;
    if (!map[recId]) map[recId] = {};
    map[recId][rank] = entry.state;
  }
  return map;
}

/**
 * Returns the availability state for a single (recommendationId, rank) slot.
 */
export function getSlotState(
  availabilityMap: SlotAvailabilityMap,
  recommendationId: string,
  rank: SlotPriorityRank
): SlotAvailabilityState {
  return availabilityMap[recommendationId]?.[rank] || 'available';
}

/**
 * Returns true if the slot is occupied by another partner (either reserved pending review or permanently approved).
 */
export function isSlotUnavailableToPartner(state: SlotAvailabilityState): boolean {
  return state === 'taken' || state === 'reserved_by_other';
}

/**
 * Returns the rank currently held by the logged-in partner on a recommendation (if any).
 */
export function getMySlotForRecommendation(
  availabilityMap: SlotAvailabilityMap,
  recommendationId: string
): { rank: SlotPriorityRank; state: 'mine_reserved' | 'mine_approved' } | null {
  for (const rank of SLOT_PRIORITY_RANKS) {
    const state = getSlotState(availabilityMap, recommendationId, rank);
    if (state === 'mine_reserved' || state === 'mine_approved') {
      return { rank, state };
    }
  }
  return null;
}

/**
 * Returns true when all three slots (1st, 2nd, 3rd) on a recommendation are occupied by other partners.
 */
export function areAllSlotsTakenByOthers(
  availabilityMap: SlotAvailabilityMap,
  recommendationId: string
): boolean {
  return SLOT_PRIORITY_RANKS.every((rank) =>
    isSlotUnavailableToPartner(getSlotState(availabilityMap, recommendationId, rank))
  );
}

/**
 * Computes current partner slot counts per priority tier and overall total.
 */
export function computeMySlotQuotaCounts(
  appliedRecs: readonly string[],
  appliedRecRanks: Record<string, SlotPriorityRank>
): { rank1: number; rank2: number; rank3: number; total: number } {
  let rank1 = 0;
  let rank2 = 0;
  let rank3 = 0;
  const uniqueRecs = Array.from(new Set(appliedRecs.map((id) => String(id).trim()).filter(Boolean)));
  for (const recId of uniqueRecs) {
    const r = appliedRecRanks[recId];
    if (r === 1) rank1++;
    else if (r === 2) rank2++;
    else if (r === 3) rank3++;
  }
  return { rank1, rank2, rank3, total: uniqueRecs.length };
}

export interface SlotSelectionValidationResult {
  allowed: boolean;
  errorCode?:
    | 'SLOT_ALREADY_TAKEN'
    | 'SLOT_PERMANENTLY_APPROVED'
    | 'QUOTA_EXCEEDED_TOTAL'
    | 'QUOTA_EXCEEDED_TIER';
}

/**
 * Deterministic client-side pre-check matching the server-side SQL RPC rules.
 * Server-side RPC remains the authoritative concurrency guard.
 */
export function canPartnerReserveSlot(params: {
  recommendationId: string;
  targetRank: SlotPriorityRank;
  availabilityMap: SlotAvailabilityMap;
  appliedRecs: readonly string[];
  appliedRecRanks: Record<string, SlotPriorityRank>;
}): SlotSelectionValidationResult {
  const { recommendationId, targetRank, availabilityMap, appliedRecs, appliedRecRanks } = params;
  const targetState = getSlotState(availabilityMap, recommendationId, targetRank);

  if (isSlotUnavailableToPartner(targetState)) {
    return { allowed: false, errorCode: 'SLOT_ALREADY_TAKEN' };
  }

  const existingMine = getMySlotForRecommendation(availabilityMap, recommendationId);
  if (existingMine?.state === 'mine_approved' && existingMine.rank !== targetRank) {
    return { allowed: false, errorCode: 'SLOT_PERMANENTLY_APPROVED' };
  }

  // Re-clicking the same slot is treated as toggle/release by the UI, not a new reservation
  if (existingMine?.rank === targetRank) {
    return { allowed: true };
  }

  const withoutCurrentRec = appliedRecs.filter((id) => id !== recommendationId);
  if (withoutCurrentRec.length >= MAX_TOTAL_RECOMMENDATION_SLOTS) {
    return { allowed: false, errorCode: 'QUOTA_EXCEEDED_TOTAL' };
  }

  const tierCountExcludingThisRec = withoutCurrentRec.filter(
    (id) => appliedRecRanks[id] === targetRank
  ).length;
  if (tierCountExcludingThisRec >= MAX_SLOTS_PER_RANK_TIER) {
    return { allowed: false, errorCode: 'QUOTA_EXCEEDED_TIER' };
  }

  return { allowed: true };
}
