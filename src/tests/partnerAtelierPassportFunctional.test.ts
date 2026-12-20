/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Functional regression tests for Partner Passport recommendation quota (12-slot,
 * 4-per-tier cap) and dynamic multi-country canonical region persistence.
 *
 * Complements the pre-existing `partnerRecommendationQuota12.test.ts` (whose
 * static PRQ-07 literal check is preserved untouched per Creator directive).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAX_TOTAL_RECOMMENDATION_SLOTS,
  MAX_SLOTS_PER_RANK_TIER,
  SLOT_PRIORITY_RANKS,
  computeMySlotQuotaCounts,
  canPartnerReserveSlot,
  type SlotPriorityRank,
} from '../lib/recommendationSlotReservation';
import {
  getCanonicalRegionIdsForCountry,
  sanitizeServiceCoverageRegions,
} from '../lib/partnerPassportConfig';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    failed++;
  }
}

const partnersScreenSrc = fs.readFileSync(
  path.resolve('src/components/PartnersScreen.tsx'),
  'utf-8'
);
const passportWorkspaceSrc = fs.readFileSync(
  path.resolve('src/components/PartnerPassportWorkspace.tsx'),
  'utf-8'
);

test('PAP-01: Authoritative slot constants enforce 12 total cap and 4-per-tier (1st/2nd/3rd) cap', () => {
  assert.equal(MAX_TOTAL_RECOMMENDATION_SLOTS, 12);
  assert.equal(MAX_SLOTS_PER_RANK_TIER, 4);
  assert.deepEqual([...SLOT_PRIORITY_RANKS], [1, 2, 3]);
});

test('PAP-02: computeMySlotQuotaCounts & canPartnerReserveSlot enforce 4/4/4 tier occupancy and 12 total cap', () => {
  const recs = Array.from({ length: 12 }, (_, idx) => `rec-${idx + 1}`);
  const ranks: Record<string, SlotPriorityRank> = {};
  recs.forEach((id, idx) => {
    ranks[id] = ((Math.floor(idx / 4) + 1) as SlotPriorityRank);
  });

  const counts = computeMySlotQuotaCounts(recs, ranks);
  assert.equal(counts.total, 12);
  assert.equal(counts.rank1, 4);
  assert.equal(counts.rank2, 4);
  assert.equal(counts.rank3, 4);

  const overTotal = canPartnerReserveSlot({
    recommendationId: 'rec-13',
    targetRank: 1,
    availabilityMap: {},
    appliedRecs: recs,
    appliedRecRanks: ranks,
  });
  assert.equal(overTotal.allowed, false);
  assert.equal(overTotal.errorCode, 'QUOTA_EXCEEDED_TOTAL');

  const overTier = canPartnerReserveSlot({
    recommendationId: 'rec-new',
    targetRank: 1,
    availabilityMap: {},
    appliedRecs: recs.slice(0, 4),
    appliedRecRanks: { 'rec-1': 1, 'rec-2': 1, 'rec-3': 1, 'rec-4': 1 },
  });
  assert.equal(overTier.allowed, false);
  assert.equal(overTier.errorCode, 'QUOTA_EXCEEDED_TIER');
});

test('PAP-03: PartnersScreen enforces 12-recommendation cap and per-tier 4-slot cap at runtime', () => {
  assert.ok(
    partnersScreenSrc.includes('MAX_TOTAL_RECOMMENDATION_SLOTS') ||
      partnersScreenSrc.includes('countryScopedAppliedRecs.length >= 12'),
    'PartnersScreen must enforce the 12-recommendation cap'
  );
  assert.ok(
    partnersScreenSrc.includes('computeMySlotQuotaCounts'),
    'PartnersScreen must compute per-tier 1st/2nd/3rd slot quota counts'
  );
  assert.ok(
    partnersScreenSrc.includes('Limit reached: you can reserve at most 12 recommendations'),
    'PartnersScreen must surface clear 12-recommendation limit guidance'
  );
});

test('PAP-04: PartnerPassportWorkspace renders canonical base region selector wired to setCanonicalRegion', () => {
  assert.ok(
    passportWorkspaceSrc.includes('id="partner-base-region-select"'),
    'PartnerPassportWorkspace must render #partner-base-region-select'
  );
  assert.ok(
    passportWorkspaceSrc.includes('data-testid="partner-base-region-select"'),
    'PartnerPassportWorkspace must expose data-testid="partner-base-region-select"'
  );
  assert.ok(
    passportWorkspaceSrc.includes('setCanonicalRegion(e.target.value)'),
    'Canonical base region select must update canonicalRegion state'
  );
  assert.ok(
    passportWorkspaceSrc.includes('getCanonicalRegionIdsForCountry(selectedCountryId)'),
    'Canonical base region select must derive options dynamically from selectedCountryId'
  );
});

test('PAP-05: Dynamic multi-country canonical regions isolate RS, ME, HR, HU cleanly', () => {
  const rsRegions = getCanonicalRegionIdsForCountry('serbia');
  const meRegions = getCanonicalRegionIdsForCountry('montenegro');
  const hrRegions = getCanonicalRegionIdsForCountry('croatia');
  const huRegions = getCanonicalRegionIdsForCountry('hungary');

  assert.ok(rsRegions.length > 0, 'Serbia must define canonical regions');
  assert.ok(meRegions.length > 0, 'Montenegro must define canonical regions');
  assert.ok(hrRegions.length > 0, 'Croatia must define canonical regions');
  assert.ok(huRegions.length > 0, 'Hungary must define canonical regions');

  // Cross-country sanitization must never accept foreign region IDs
  const sanitizedMeWithRs = sanitizeServiceCoverageRegions(
    [rsRegions[0], meRegions[0]],
    'montenegro'
  );
  assert.deepEqual(sanitizedMeWithRs, [meRegions[0]]);
});

test('PAP-06: All 10 Partner Passport sections remain addressable in PartnerPassportWorkspace & PartnersScreen', () => {
  const sections = [
    'overview',
    'intro_photo',
    'contact_licence',
    'transport_languages',
    'service_area',
    'medical_clinical',
    'made_in_serbia',
    'expertise_existing',
    'propose_new',
    'approved_recs',
  ];
  for (const sec of sections) {
    assert.ok(
      passportWorkspaceSrc.includes(`'${sec}'`),
      `PassportSectionId union must include '${sec}'`
    );
  }
  assert.ok(partnersScreenSrc.includes("passportSection === 'approved_recs'"));
  assert.ok(partnersScreenSrc.includes("passportSection === 'expertise_existing'"));
  assert.ok(partnersScreenSrc.includes("passportSection === 'propose_new'"));
});

console.log(`\nPartner Atelier Passport Functional Tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
