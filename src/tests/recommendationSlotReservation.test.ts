import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  areAllSlotsTakenByOthers,
  buildSlotAvailabilityMap,
  canPartnerReserveSlot,
  computeMySlotQuotaCounts,
  getMySlotForRecommendation,
  getSlotState,
  isSlotUnavailableToPartner,
  sanitizeAppliedRecRanks,
  sanitizeSlotPriorityRank,
  type RecommendationSlotEntry,
  type SlotPriorityRank,
} from '../lib/recommendationSlotReservation';
import { TRANSLATIONS } from '../data/translations';

let passed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

runTest('Sanitizes priority ranks and applied_rec_ranks strictly to 1 | 2 | 3', () => {
  assert.equal(sanitizeSlotPriorityRank(1), 1);
  assert.equal(sanitizeSlotPriorityRank('2'), 2);
  assert.equal(sanitizeSlotPriorityRank(3), 3);
  assert.equal(sanitizeSlotPriorityRank(0), null);
  assert.equal(sanitizeSlotPriorityRank(4), null);
  assert.equal(sanitizeSlotPriorityRank('first'), null);

  const cleaned = sanitizeAppliedRecRanks({
    'rec-1': 1,
    'rec-2': '2',
    'rec-3': 3,
    'rec-bad': 9,
    '': 1,
  });
  assert.deepEqual(cleaned, { 'rec-1': 1, 'rec-2': 2, 'rec-3': 3 });
});

runTest('Partner A reserving 1st blocks Partner B on 1st while keeping 2nd and 3rd open', () => {
  const entriesForPartnerB: RecommendationSlotEntry[] = [
    { recommendation_id: 'rec-kalemegdan', priority_rank: 1, state: 'reserved_by_other' },
  ];
  const mapB = buildSlotAvailabilityMap(entriesForPartnerB);

  assert.equal(getSlotState(mapB, 'rec-kalemegdan', 1), 'reserved_by_other');
  assert.equal(isSlotUnavailableToPartner(getSlotState(mapB, 'rec-kalemegdan', 1)), true);
  assert.equal(getSlotState(mapB, 'rec-kalemegdan', 2), 'available');
  assert.equal(getSlotState(mapB, 'rec-kalemegdan', 3), 'available');
  assert.equal(areAllSlotsTakenByOthers(mapB, 'rec-kalemegdan'), false);

  const attempt1st = canPartnerReserveSlot({
    recommendationId: 'rec-kalemegdan',
    targetRank: 1,
    availabilityMap: mapB,
    appliedRecs: [],
    appliedRecRanks: {},
  });
  assert.deepEqual(attempt1st, { allowed: false, errorCode: 'SLOT_ALREADY_TAKEN' });

  const attempt2nd = canPartnerReserveSlot({
    recommendationId: 'rec-kalemegdan',
    targetRank: 2,
    availabilityMap: mapB,
    appliedRecs: [],
    appliedRecRanks: {},
  });
  assert.deepEqual(attempt2nd, { allowed: true });
});

runTest('All 3 slots taken by other partners locks the recommendation for subsequent partners', () => {
  const map = buildSlotAvailabilityMap([
    { recommendation_id: 'rec-uvac', priority_rank: 1, state: 'taken' },
    { recommendation_id: 'rec-uvac', priority_rank: 2, state: 'reserved_by_other' },
    { recommendation_id: 'rec-uvac', priority_rank: 3, state: 'taken' },
  ]);

  assert.equal(areAllSlotsTakenByOthers(map, 'rec-uvac'), true);
  for (const rank of [1, 2, 3] as SlotPriorityRank[]) {
    const res = canPartnerReserveSlot({
      recommendationId: 'rec-uvac',
      targetRank: rank,
      availabilityMap: map,
      appliedRecs: [],
      appliedRecRanks: {},
    });
    assert.deepEqual(res, { allowed: false, errorCode: 'SLOT_ALREADY_TAKEN' });
  }
});

runTest('Partner can switch own reserved slot, but permanently approved slots are locked', () => {
  const reservedMap = buildSlotAvailabilityMap([
    { recommendation_id: 'rec-tara', priority_rank: 1, state: 'mine_reserved' },
  ]);
  assert.deepEqual(getMySlotForRecommendation(reservedMap, 'rec-tara'), {
    rank: 1,
    state: 'mine_reserved',
  });
  assert.deepEqual(
    canPartnerReserveSlot({
      recommendationId: 'rec-tara',
      targetRank: 2,
      availabilityMap: reservedMap,
      appliedRecs: ['rec-tara'],
      appliedRecRanks: { 'rec-tara': 1 },
    }),
    { allowed: true }
  );

  const approvedMap = buildSlotAvailabilityMap([
    { recommendation_id: 'rec-tara', priority_rank: 1, state: 'mine_approved' },
  ]);
  assert.deepEqual(getMySlotForRecommendation(approvedMap, 'rec-tara'), {
    rank: 1,
    state: 'mine_approved',
  });
  assert.deepEqual(
    canPartnerReserveSlot({
      recommendationId: 'rec-tara',
      targetRank: 2,
      availabilityMap: approvedMap,
      appliedRecs: ['rec-tara'],
      appliedRecRanks: { 'rec-tara': 1 },
    }),
    { allowed: false, errorCode: 'SLOT_PERMANENTLY_APPROVED' }
  );
});

runTest('Enforces 4-per-tier and 12-total recommendation slot quotas accurately', () => {
  const appliedRecs = [
    'r1', 'r2', 'r3', 'r4',
    'r5', 'r6', 'r7', 'r8',
    'r9', 'r10', 'r11', 'r12',
  ];
  const appliedRecRanks: Record<string, SlotPriorityRank> = {
    r1: 1, r2: 1, r3: 1, r4: 1,
    r5: 2, r6: 2, r7: 2, r8: 2,
    r9: 3, r10: 3, r11: 3, r12: 3,
  };

  const counts = computeMySlotQuotaCounts(appliedRecs, appliedRecRanks);
  assert.deepEqual(counts, { rank1: 4, rank2: 4, rank3: 4, total: 12 });

  // 13th recommendation hits total quota
  const totalCheck = canPartnerReserveSlot({
    recommendationId: 'r13',
    targetRank: 1,
    availabilityMap: {},
    appliedRecs,
    appliedRecRanks,
  });
  assert.deepEqual(totalCheck, { allowed: false, errorCode: 'QUOTA_EXCEEDED_TOTAL' });

  // 5th 1st-slot while total < 12 hits tier quota
  const tierCheck = canPartnerReserveSlot({
    recommendationId: 'r5',
    targetRank: 1,
    availabilityMap: {},
    appliedRecs: ['r1', 'r2', 'r3', 'r4'],
    appliedRecRanks: { r1: 1, r2: 1, r3: 1, r4: 1 },
  });
  assert.deepEqual(tierCheck, { allowed: false, errorCode: 'QUOTA_EXCEEDED_TIER' });

  // Same partner can still reserve a 2nd-slot on r5
  const okCheck = canPartnerReserveSlot({
    recommendationId: 'r5',
    targetRank: 2,
    availabilityMap: {},
    appliedRecs: ['r1', 'r2', 'r3', 'r4'],
    appliedRecRanks: { r1: 1, r2: 1, r3: 1, r4: 1 },
  });
  assert.deepEqual(okCheck, { allowed: true });
});

runTest('Curator rejection returns reserved slot to availability pool for next partner', () => {
  // Simulated pool transition: Partner A reserves -> Curator rejects -> status becomes released -> Pool open for Partner B
  const activeReservations: Array<{
    recommendation_id: string;
    priority_rank: SlotPriorityRank;
    partner_id: string;
    status: 'reserved' | 'approved' | 'released';
  }> = [
    {
      recommendation_id: 'rec-drina',
      priority_rank: 1,
      partner_id: 'partner-a',
      status: 'reserved',
    },
  ];

  const viewForPartner = (viewerId: string) =>
    buildSlotAvailabilityMap(
      activeReservations
        .filter((r) => r.status === 'reserved' || r.status === 'approved')
        .map((r) => ({
          recommendation_id: r.recommendation_id,
          priority_rank: r.priority_rank,
          state:
            r.partner_id === viewerId
              ? r.status === 'approved'
                ? 'mine_approved'
                : 'mine_reserved'
              : r.status === 'approved'
                ? 'taken'
                : 'reserved_by_other',
        }))
    );

  // While reserved by Partner A, Partner B cannot take 1st
  assert.equal(getSlotState(viewForPartner('partner-b'), 'rec-drina', 1), 'reserved_by_other');

  // Curator rejects Partner A -> status transitions to 'released'
  activeReservations[0].status = 'released';

  // Immediately available to Partner B
  const mapAfterReject = viewForPartner('partner-b');
  assert.equal(getSlotState(mapAfterReject, 'rec-drina', 1), 'available');
  assert.deepEqual(
    canPartnerReserveSlot({
      recommendationId: 'rec-drina',
      targetRank: 1,
      availabilityMap: mapAfterReject,
      appliedRecs: [],
      appliedRecRanks: {},
    }),
    { allowed: true }
  );

  // Partner B reserves and Curator approves -> becomes permanent ('taken' for others, 'mine_approved' for Partner B)
  activeReservations.push({
    recommendation_id: 'rec-drina',
    priority_rank: 1,
    partner_id: 'partner-b',
    status: 'approved',
  });
  assert.equal(getSlotState(viewForPartner('partner-b'), 'rec-drina', 1), 'mine_approved');
  assert.equal(getSlotState(viewForPartner('partner-c'), 'rec-drina', 1), 'taken');
});

runTest('SQL migration enforces RLS, concurrency lock, unique active slots, privacy-safe availability, and Curator reject release', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261203040000_recommendation_slot_reservations.sql'
  );
  const sql = fs.readFileSync(migrationPath, 'utf8');

  assert.match(sql, /ALTER TYPE public\.partner_profile_review_status ADD VALUE IF NOT EXISTS 'rejected'/);
  assert.match(sql, /ADD COLUMN applied_rec_ranks JSONB NOT NULL DEFAULT '\{\}'::jsonb/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.recommendation_slot_reservations/);
  assert.match(sql, /ALTER TABLE public\.recommendation_slot_reservations ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /idx_rec_slot_res_unique_active_slot/);
  assert.match(sql, /idx_rec_slot_res_unique_partner_rec/);
  assert.match(sql, /pg_advisory_xact_lock\(742918375\)/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.fetch_recommendation_slot_availability_secure/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.reserve_recommendation_slot_secure/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.release_recommendation_slot_secure/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.approve_partner_slot_reservations_secure/);
  assert.match(sql, /ELSIF p_action = 'reject' THEN/);
  assert.match(sql, /released_reason = 'curator_rejected'/);
  assert.match(sql, /released_reason = 'partner_withdrawn_draft'/);
  assert.match(sql, /released_reason = 'partner_withdrawn_all'/);

  // Ensure availability RPC jsonb_build_object emits ONLY anonymous fields (no competitor partner_id or partner_name)
  const fetchFnMatch = sql.match(
    /CREATE OR REPLACE FUNCTION public\.fetch_recommendation_slot_availability_secure[\s\S]*?jsonb_agg\(\s*jsonb_build_object\(([\s\S]*?)\)\s*ORDER BY/
  );
  assert.ok(fetchFnMatch, 'fetch_recommendation_slot_availability_secure jsonb payload found');
  const payloadSpec = fetchFnMatch[1];
  assert.match(payloadSpec, /'recommendation_id'/);
  assert.match(payloadSpec, /'priority_rank'/);
  assert.match(payloadSpec, /'state'/);
  assert.doesNotMatch(payloadSpec, /'partner_id'|'partner_name'|'email'|'phone'/i);
});

runTest('Edge Function exposes authenticated partner & Studio admin slot endpoints', () => {
  const edgePath = path.resolve(process.cwd(), 'supabase/functions/partner_resolution/index.ts');
  const code = fs.readFileSync(edgePath, 'utf8');

  assert.match(code, /pathname\.endsWith\("\/slot-reservations\/availability"\)/);
  assert.match(code, /pathname\.endsWith\("\/slot-reservations\/reserve"\)/);
  assert.match(code, /pathname\.endsWith\("\/slot-reservations\/release"\)/);
  assert.match(code, /pathname\.endsWith\("\/admin\/slot-reservations\/approve"\)/);
  assert.match(code, /pathname\.endsWith\("\/admin\/slot-reservations\/release"\)/);
  assert.match(code, /hasAllowedStudioRole\(user\)/);
});

runTest('All 6 UI languages include all 11 slot reservation translation keys with clear wording', () => {
  const requiredKeys = [
    'partner_passport_slot_1st',
    'partner_passport_slot_2nd',
    'partner_passport_slot_3rd',
    'partner_passport_slot_already_taken',
    'partner_passport_slot_all_taken',
    'partner_passport_slot_reserved_mine',
    'partner_passport_slot_confirmed_mine',
    'partner_passport_slot_help',
    'partner_passport_slot_conflict_error',
    'partner_passport_slot_tier_limit_error',
    'partner_passport_slot_permanent_locked',
  ] as const;

  for (const lang of ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const) {
    const dict = TRANSLATIONS[lang] as Record<string, string>;
    for (const key of requiredKeys) {
      assert.ok(
        typeof dict[key] === 'string' && dict[key].trim().length > 0,
        `Missing translation key ${key} in language ${lang}`
      );
    }
  }

  assert.equal(TRANSLATIONS.en.partner_passport_slot_already_taken, 'Already Taken');
  assert.equal(TRANSLATIONS.sr.partner_passport_slot_already_taken, 'Već zauzeto');
});

console.log(`\nALL ${passed} RECOMMENDATION SLOT RESERVATION TESTS PASSED.`);
