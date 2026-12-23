/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import type { Recommendation } from '../types';
import type { CountryId } from '../config/countries';
import {
  REFERENCE_EUR_CONVERSION_RATES,
  evaluateOutingBudget,
  parseCost,
  parseNumericToken,
} from '../lib/costParser';
import {
  generateTimeBoxedPlans,
  getBudgetStatusLabel,
  getDefaultStartHubForCountry,
  parseEstimatedSpendEur,
} from '../lib/timeBoxedPlanEngine';
import { scoreRecommendation } from '../lib/recommendationEngine';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia/index';
import { TRANSLATIONS } from '../data/translations';

let passed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    throw err;
  }
}

function makeRec(overrides: Partial<Recommendation> & { id: string; title: string }): Recommendation {
  return {
    category: 'History',
    location: 'Belgrade',
    duration: '1.5 hours',
    estimatedCost: '€15',
    coordinates: { lat: 44.8154, lng: 20.4607 },
    coordinateX: 0,
    coordinateY: 0,
    energy: 5,
    urbanity: 5,
    luxury: 5,
    ...overrides,
  } as Recommendation;
}

console.log('Running Phase 1 Gate 3C Budget Integrity Tests...');

// =========================================================================
// A. COST PARSING — MANDATORY FORMATS, 4-COUNTRY CATALOGUES & EDGE CASES
// =========================================================================

runTest('A1. Mandatory cost string examples parse accurately without conflating free/open-ended/unknown', () => {
  const free = parseCost('Free');
  assert.equal(free.kind, 'free');
  assert.equal(free.minEur, 0);
  assert.equal(free.maxEur, 0);
  assert.equal(free.isFree, true);
  assert.equal(free.isOpenEnded, false);

  const freeDonation = parseCost('Free / Donation');
  assert.equal(freeDonation.kind, 'free');
  assert.equal(freeDonation.minEur, 0);
  assert.equal(freeDonation.maxEur, 0);
  assert.equal(freeDonation.isFree, true);
  assert.equal(freeDonation.hasVoluntaryDonation, true);

  const freeTo50 = parseCost('Free – €50');
  assert.equal(freeTo50.kind, 'range');
  assert.equal(freeTo50.minEur, 0);
  assert.equal(freeTo50.maxEur, 50);
  assert.equal(freeTo50.isFree, false);

  const exact15 = parseCost('€15');
  assert.equal(exact15.kind, 'exact');
  assert.equal(exact15.minEur, 15);
  assert.equal(exact15.maxEur, 15);
  assert.equal(exact15.isOpenEnded, false);

  const range50to120 = parseCost('€50–€120');
  assert.equal(range50to120.kind, 'range');
  assert.equal(range50to120.minEur, 50);
  assert.equal(range50to120.maxEur, 120);
  assert.equal(range50to120.isOpenEnded, false);

  const plus100 = parseCost('€100+');
  assert.equal(plus100.kind, 'open_ended');
  assert.equal(plus100.minEur, 100);
  assert.equal(plus100.maxEur, null);
  assert.equal(plus100.isOpenEnded, true);

  const from100 = parseCost('From €100');
  assert.equal(from100.kind, 'open_ended');
  assert.equal(from100.minEur, 100);
  assert.equal(from100.maxEur, null);
  assert.equal(from100.isOpenEnded, true);

  const medical = parseCost('€1800–€6500+');
  assert.equal(medical.kind, 'open_ended');
  assert.equal(medical.minEur, 1800);
  assert.equal(medical.maxEur, null);
  assert.equal(medical.isOpenEnded, true);
  assert.equal(medical.statedUpperAnchorEur, 6500);

  for (const unknownInput of ['Moderate', 'Ticket dependent', '', null, undefined, 'Curated Experience']) {
    const u = parseCost(unknownInput);
    assert.equal(u.kind, 'unknown', `Expected "${String(unknownInput)}" to be unknown`);
    assert.equal(u.minEur, null);
    assert.equal(u.maxEur, null);
    assert.equal(u.isFree, false);
  }
});

runTest('A2. Real 4-country catalogue patterns (RS, ME, HR, HU), dual currencies, additive clauses, and RSD/HUF reference conversion', () => {
  assert.equal(REFERENCE_EUR_CONVERSION_RATES.RSD, 117);
  assert.equal(REFERENCE_EUR_CONVERSION_RATES.HUF, 395);

  // Hungary dual currency prefers authoritative EUR range
  const huDual = parseCost('11,000–14,000 Ft (€28–€36)');
  assert.equal(huDual.kind, 'range');
  assert.equal(huDual.sourceCurrency, 'EUR');
  assert.equal(huDual.minEur, 28);
  assert.equal(huDual.maxEur, 36);

  // Standalone HUF and RSD conversion with European & English separators
  const hufStandalone = parseCost('11,850–19,750 Ft');
  assert.equal(hufStandalone.kind, 'range');
  assert.equal(hufStandalone.sourceCurrency, 'HUF');
  assert.equal(hufStandalone.minEur, 30);
  assert.equal(hufStandalone.maxEur, 50);

  const hufSpace = parseCost('39 500 HUF');
  assert.equal(hufSpace.kind, 'exact');
  assert.equal(hufSpace.minEur, 100);
  assert.equal(hufSpace.maxEur, 100);

  const rsdStandalone = parseCost('1.170–3.510 RSD');
  assert.equal(rsdStandalone.kind, 'range');
  assert.equal(rsdStandalone.sourceCurrency, 'RSD');
  assert.equal(rsdStandalone.minEur, 10);
  assert.equal(rsdStandalone.maxEur, 30);

  // Montenegro additive & alternative formats
  const meAdditive1 = parseCost('€40–€70 + €5 park');
  assert.equal(meAdditive1.kind, 'range');
  assert.equal(meAdditive1.minEur, 45);
  assert.equal(meAdditive1.maxEur, 75);

  const meAdditive2 = parseCost('€5 park entry + €90–€150 guide');
  assert.equal(meAdditive2.kind, 'range');
  assert.equal(meAdditive2.minEur, 95);
  assert.equal(meAdditive2.maxEur, 155);

  const meMixed = parseCost('Free / €90–€140 private driver');
  assert.equal(meMixed.kind, 'range');
  assert.equal(meMixed.minEur, 0);
  assert.equal(meMixed.maxEur, 140);
  assert.equal(meMixed.isFree, false);
  assert.equal(meMixed.pricingUnit, 'group');

  const meAlt = parseCost('€25 fuel / €120 driver');
  assert.equal(meAlt.kind, 'range');
  assert.equal(meAlt.minEur, 25);
  assert.equal(meAlt.maxEur, 120);

  // Serbia mixed free + open-ended
  const rsMixedOpen = parseCost('Free - €120+');
  assert.equal(rsMixedOpen.kind, 'open_ended');
  assert.equal(rsMixedOpen.minEur, 0);
  assert.equal(rsMixedOpen.maxEur, null);
  assert.equal(rsMixedOpen.isOpenEnded, true);
  assert.equal(rsMixedOpen.statedUpperAnchorEur, 120);

  const rsSquare = parseCost('Free entry for square events; €20 - €30 for tastings & regional food');
  assert.equal(rsSquare.kind, 'range');
  assert.equal(rsSquare.minEur, 0);
  assert.equal(rsSquare.maxEur, 30);

  // Number token separator parsing
  assert.equal(parseNumericToken('1,234.56'), 1234.56);
  assert.equal(parseNumericToken('1.234,56'), 1234.56);
  assert.equal(parseNumericToken('11 000'), 11000);
  assert.equal(parseNumericToken('100,01'), 100.01);
  assert.equal(parseNumericToken('100.01'), 100.01);
});

runTest('A3. Unrelated numbers, percentages, durations, years, and unsupported currencies are rejected conservatively as unknown', () => {
  const nonPriceInputs = [
    '10% off',
    '2 hours',
    '4 people',
    '2027',
    'EXPO 2027',
    'Valid for 2 hours, 15% discount',
    '$50',
    '$50–$120',
    '£40',
    '100 USD',
    'CHF 85',
  ];
  for (const input of nonPriceInputs) {
    const parsed = parseCost(input);
    assert.equal(parsed.kind, 'unknown', `Expected "${input}" to be rejected as unknown, got ${parsed.kind}`);
    assert.equal(parsed.minEur, null);
    assert.equal(parsed.maxEur, null);
    assert.equal(parseEstimatedSpendEur(input), null);
  }
});

runTest('A4. Full Serbia catalogue (207 recommendations) parses deterministically with zero invalid bounds', () => {
  assert.ok(INITIAL_RECOMMENDATIONS.length >= 180, 'Expected full Serbia catalogue');
  let knownCount = 0;
  for (const rec of INITIAL_RECOMMENDATIONS) {
    const p = parseCost(rec.estimatedCost);
    if (p.minEur !== null) {
      assert.ok(Number.isFinite(p.minEur) && p.minEur >= 0, `Invalid minEur on ${rec.id}: ${rec.estimatedCost}`);
      knownCount += 1;
    }
    if (p.maxEur !== null) {
      assert.ok(
        Number.isFinite(p.maxEur) && p.minEur !== null && p.maxEur >= p.minEur,
        `Inverted bounds on ${rec.id}: ${rec.estimatedCost}`
      );
    }
  }
  assert.ok(knownCount >= 180, `Expected majority of Serbia catalogue to have known parsed costs, got ${knownCount}`);
});

// =========================================================================
// B. COMPLETE OUTING EXPENDITURE & BOUNDARY PRECISION
// =========================================================================

runTest('B1. Complete outing expenditure accounts for Stop 1 + Stop 2 + all transport legs without double-counting', () => {
  const stop1 = parseCost('€25–€40');
  const stop2 = parseCost('€15–€20');

  // 2-stop with taxi: outbound €8 + inter-stop €5 + return €9 = €22
  const withTaxi = evaluateOutingBudget({
    stopCosts: [stop1, stop2],
    transport: { mobility: 'no_car', outboundEur: 8, interStopEur: 5, returnEur: 9, isAllWalk: false },
    budgetEur: 100,
  });
  assert.equal(withTaxi.venueMinEur, 40);
  assert.equal(withTaxi.venueMaxEur, 60);
  assert.equal(withTaxi.transportTotalEur, 22);
  assert.equal(withTaxi.totalMinEur, 62);
  assert.equal(withTaxi.totalMaxEur, 82);
  assert.equal(withTaxi.status, 'within_budget');
  assert.equal(withTaxi.qualifiesForStrict, true);

  // Transport pushes affordable €90 venue over €100 budget (€90 + €16 taxi = €106)
  const transportPushesOver = evaluateOutingBudget({
    stopCosts: [parseCost('€60–€90')],
    transport: { mobility: 'no_car', outboundEur: 8, interStopEur: 0, returnEur: 8, isAllWalk: false },
    budgetEur: 100,
  });
  assert.equal(transportPushesOver.totalMinEur, 76);
  assert.equal(transportPushesOver.totalMaxEur, 106);
  assert.equal(transportPushesOver.status, 'may_exceed_budget');
  assert.equal(transportPushesOver.qualifiesForStrict, false);

  // Walking: zero transport cost
  const walking = evaluateOutingBudget({
    stopCosts: [parseCost('€10–€20')],
    transport: { mobility: 'no_car', outboundEur: 0, interStopEur: 0, returnEur: 0, isAllWalk: true },
    budgetEur: 100,
  });
  assert.equal(walking.isAllWalk, true);
  assert.equal(walking.transportTotalEur, 0);
  assert.equal(walking.totalMaxEur, 20);
  assert.equal(walking.status, 'within_budget');

  // Own vehicle: excludes fuel & parking explicitly
  const ownCar = evaluateOutingBudget({
    stopCosts: [parseCost('€30–€60')],
    transport: { mobility: 'with_car', outboundEur: 0, interStopEur: 0, returnEur: 0 },
    budgetEur: 100,
  });
  assert.equal(ownCar.excludesFuelAndParking, true);
  assert.equal(ownCar.transportTotalEur, 0);
  assert.equal(ownCar.totalMaxEur, 60);
  assert.equal(ownCar.status, 'within_budget');

  // Unknown Stop 2: NEVER bounded, requires confirmation, excluded from Strict
  const unknownStop2 = evaluateOutingBudget({
    stopCosts: [parseCost('€20'), parseCost('Ticket dependent')],
    transport: { mobility: 'no_car', outboundEur: 5, interStopEur: 4, returnEur: 5 },
    budgetEur: 100,
  });
  assert.equal(unknownStop2.hasUnknownVenueCost, true);
  assert.equal(unknownStop2.totalMaxEur, null);
  assert.equal(unknownStop2.isCompleteUpperKnown, false);
  assert.equal(unknownStop2.status, 'requires_confirmation');
  assert.equal(unknownStop2.qualifiesForStrict, false);
});

runTest('B2. Exact pre-rounding boundary precision: €100.00 qualifies for €100 budget, €100.01 does NOT', () => {
  const exact100 = evaluateOutingBudget({
    stopCosts: [parseCost('€100.00')],
    transport: { mobility: 'no_car', outboundEur: 0, interStopEur: 0, returnEur: 0, isAllWalk: true },
    budgetEur: 100,
  });
  assert.equal(exact100.totalMaxEur, 100);
  assert.equal(exact100.status, 'within_budget');
  assert.equal(exact100.qualifiesForStrict, true);

  const overByCent = evaluateOutingBudget({
    stopCosts: [parseCost('€50–€100.01')],
    transport: { mobility: 'no_car', outboundEur: 0, interStopEur: 0, returnEur: 0, isAllWalk: true },
    budgetEur: 100,
  });
  assert.equal(overByCent.totalMaxEur, 100.01);
  assert.equal(overByCent.status, 'may_exceed_budget');
  assert.equal(overByCent.qualifiesForStrict, false);

  const minOverByCent = evaluateOutingBudget({
    stopCosts: [parseCost('€100.01')],
    transport: { mobility: 'no_car', outboundEur: 0, interStopEur: 0, returnEur: 0, isAllWalk: true },
    budgetEur: 100,
  });
  assert.equal(minOverByCent.status, 'above_budget');
  assert.equal(minOverByCent.qualifiesForStrict, false);
});

// =========================================================================
// C. PREFERRED VS STRICT SELECTION ACROSS BUDGETS, MOBILITY & 4 COUNTRIES
// =========================================================================

runTest('C1. Preferred mode prioritizes affordable Tier 1 outings even when an expensive Tier 3 stop has a closer Mood Orbit match', () => {
  const fixture: Recommendation[] = [
    makeRec({
      id: 'exp_orbit_match',
      title: 'Ultra Luxury Tasting Room',
      category: 'Gastronomy',
      estimatedCost: '€150 - €280',
      coordinateX: 0,
      coordinateY: 0,
    }),
    makeRec({
      id: 'open_ended_match',
      title: 'Rooftop Lounge',
      category: 'Clubbing',
      estimatedCost: '€50 - €300+',
      coordinateX: 0.1,
      coordinateY: 0.1,
    }),
    makeRec({
      id: 'unknown_match',
      title: 'Private Gallery',
      category: 'Culture',
      estimatedCost: 'Ticket dependent',
      coordinateX: 0.2,
      coordinateY: 0.2,
    }),
    makeRec({
      id: 'affordable_far_orbit_1',
      title: 'Kalemegdan Fortress Walk',
      category: 'History',
      estimatedCost: 'Free',
      coordinateX: -4.5,
      coordinateY: -4.5,
    }),
    makeRec({
      id: 'affordable_far_orbit_2',
      title: 'Zemun River Café',
      category: 'Gastronomy',
      estimatedCost: '€15 - €30',
      coordinateX: 4.5,
      coordinateY: 4.5,
    }),
  ];

  // Preferred mode with €100 budget & custom orbit right on top of expensive stop (0.5, 0.5 -> 0, 0)
  const preferred = generateTimeBoxedPlans(fixture, {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    orbitX: 0.5,
    orbitY: 0.5,
    hasAppliedMoodOrbit: true,
    budget: 100,
    budgetMode: 'preferred',
  });

  assert.equal(preferred.length, 3);
  assert.equal(preferred[0].budgetStatus, 'within_budget');
  assert.equal(preferred[1].budgetStatus, 'within_budget');
  // Third slot falls back to Tier 2 (open-ended / unknown), NOT Tier 3 above-budget
  assert.ok(
    preferred[2].budgetStatus === 'may_exceed_budget' || preferred[2].budgetStatus === 'requires_confirmation',
    `Expected Tier 2 fallback before Tier 3, got ${preferred[2].budgetStatus}`
  );

  // Strict mode returns ONLY the 2 qualifying within-budget outings — excludes open-ended, unknown, and above-budget
  const strict = generateTimeBoxedPlans(fixture, {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    orbitX: 0.5,
    orbitY: 0.5,
    hasAppliedMoodOrbit: true,
    budget: 100,
    budgetMode: 'strict',
  });

  assert.equal(strict.length, 2, `Expected exactly 2 strict outings, got ${strict.length}`);
  for (const plan of strict) {
    assert.equal(plan.budgetStatus, 'within_budget');
    assert.equal(plan.budgetEvaluation?.qualifiesForStrict, true);
    assert.equal(plan.budgetEvaluation?.hasUnknownVenueCost, false);
    assert.equal(plan.budgetEvaluation?.hasOpenEndedVenueCost, false);
    assert.ok((plan.budgetEvaluation?.totalMaxEur ?? Infinity) <= 100);
  }
});

runTest('C2. Strict mode returns empty list when no outing qualifies — NEVER silently relaxes', () => {
  const priceyOnly: Recommendation[] = [
    makeRec({ id: 'p1', title: 'Grand Yacht Charter', estimatedCost: '€180 - €300' }),
    makeRec({ id: 'p2', title: 'Bespoke Experience', estimatedCost: 'Moderate' }),
    makeRec({ id: 'p3', title: 'Wine Reserve', estimatedCost: 'From €60' }),
  ];

  const strict = generateTimeBoxedPlans(priceyOnly, {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 50,
    budgetMode: 'strict',
  });
  assert.equal(strict.length, 0, 'Strict mode must return [] when zero outings qualify');
});

runTest('C3. All 4 countries (RS, ME, HR, HU), budgets €50/€100/€200/€500/€2000, both mobility modes uphold Strict & Preferred invariants', () => {
  const countryFixtures: Record<CountryId, Recommendation[]> = {
    serbia: [
      makeRec({ id: 'rs_1', title: 'Belgrade Fortress', category: 'History', estimatedCost: 'Free', coordinates: { lat: 44.8231, lng: 20.4503 } }),
      makeRec({ id: 'rs_2', title: 'Local Bistro', category: 'Gastronomy', estimatedCost: '€20 - €35', coordinates: { lat: 44.8154, lng: 20.4607 } }),
      makeRec({ id: 'rs_3', title: 'Thermal Spa', category: 'Wellbeing', estimatedCost: '€70 - €140', coordinates: { lat: 44.8125, lng: 20.4220 } }),
      makeRec({ id: 'rs_4', title: 'Medical Clinic', category: 'Medical', estimatedCost: '€450 - €1800', coordinates: { lat: 44.8050, lng: 20.4300 } }),
    ],
    montenegro: [
      makeRec({ id: 'me_1', countryCode: 'ME', title: 'Kotor Old Town Walk', category: 'History', estimatedCost: 'Free (donations welcome)', coordinates: { lat: 42.4247, lng: 18.7712 } }),
      makeRec({ id: 'me_2', countryCode: 'ME', title: 'Bay Boat & Park', category: 'Nature', estimatedCost: '€40–€70 + €5 park', coordinates: { lat: 42.4352, lng: 18.7650 } }),
      makeRec({ id: 'me_3', countryCode: 'ME', title: 'Private Bay Transfer', category: 'Travel', estimatedCost: 'Free / €90–€140 private driver', coordinates: { lat: 42.4300, lng: 18.7750 } }),
      makeRec({ id: 'me_4', countryCode: 'ME', title: 'Coastal Yacht Day', category: 'Travel', estimatedCost: '€400–€650', coordinates: { lat: 42.4260, lng: 18.7700 } }),
    ],
    croatia: [
      makeRec({ id: 'hr_1', countryCode: 'HR', title: 'Upper Town Stroll', category: 'History', estimatedCost: '€0–€20', coordinates: { lat: 45.8165, lng: 15.9738 } }),
      makeRec({ id: 'hr_2', countryCode: 'HR', title: 'Zagreb Wine Bistro', category: 'Gastronomy', estimatedCost: '€45–€85', coordinates: { lat: 45.8131, lng: 15.9773 } }),
      makeRec({ id: 'hr_3', countryCode: 'HR', title: 'Truffle Tasting', category: 'Gastronomy', estimatedCost: '€90–€180', coordinates: { lat: 45.8140, lng: 15.9800 } }),
    ],
    hungary: [
      makeRec({ id: 'hu_1', countryCode: 'HU', title: 'Danube Walk', category: 'History', estimatedCost: 'Free', coordinates: { lat: 47.4979, lng: 19.0540 } }),
      makeRec({ id: 'hu_2', countryCode: 'HU', title: 'Széchenyi Thermal Bath', category: 'Wellbeing', estimatedCost: '11,000–14,000 Ft (€28–€36)', coordinates: { lat: 47.5186, lng: 19.0823 } }),
      makeRec({ id: 'hu_3', countryCode: 'HU', title: 'Michelin Tasting Budapest', category: 'Gastronomy', estimatedCost: '55,000–75,000 Ft (€140–€190)', coordinates: { lat: 47.5005, lng: 19.0530 } }),
    ],
  };

  const budgets = [50, 100, 200, 500, 2000] as const;
  const mobilities = ['no_car', 'with_car'] as const;

  for (const countryId of ['serbia', 'montenegro', 'croatia', 'hungary'] as CountryId[]) {
    const startHubId =
      countryId === 'montenegro' ? 'kotor_old_town' : getDefaultStartHubForCountry(countryId);

    for (const budget of budgets) {
      for (const mobility of mobilities) {
        const strictPlans = generateTimeBoxedPlans(countryFixtures[countryId], {
          countryId,
          hours: 4,
          startHubId,
          mobility,
          language: 'en',
          budget,
          budgetMode: 'strict',
        });

        // Positive guarantee: every fixture has at least one Free/€0-€20 stop at hub, so Strict MUST return >=1 qualifying outing!
        assert.ok(
          strictPlans.length >= 1,
          `Expected >=1 strict outing for ${countryId} €${budget} ${mobility}, got 0`
        );

        for (const p of strictPlans) {
          assert.equal(p.budgetStatus, 'within_budget');
          assert.equal(p.budgetEvaluation?.qualifiesForStrict, true);
          assert.ok(
            (p.budgetEvaluation?.totalMaxEur ?? Infinity) <= budget,
            `${countryId} €${budget} ${mobility}: plan "${p.editorialTitle}" max ${p.budgetEvaluation?.totalMaxEur} exceeded €${budget}`
          );
          if (mobility === 'with_car') {
            if (p.budgetEvaluation?.isAllWalk) {
              assert.ok(
                p.spendBreakdownLines?.transportLine?.toLowerCase().includes('walking'),
                'Walkable outing should disclose walking (no transport cost)'
              );
            } else {
              assert.equal(p.budgetEvaluation?.excludesFuelAndParking, true);
              assert.ok(
                p.spendBreakdownLines?.transportLine?.toLowerCase().includes('fuel'),
                'Own-car driving breakdown must disclose fuel and parking exclusion'
              );
            }
          }
        }
      }
    }
  }

  // Explicit driving-distance own-car disclosure check (> 4 km from New Belgrade hub)
  const drivingCarPlans = generateTimeBoxedPlans(
    [
      makeRec({
        id: 'drive_stop',
        title: 'Zemun Waterfront Bistro',
        category: 'Gastronomy',
        estimatedCost: '€30 - €45',
        coordinates: { lat: 44.8468, lng: 20.4095 },
      }),
    ],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'new_belgrade',
      mobility: 'with_car',
      language: 'en',
      budget: 100,
      budgetMode: 'strict',
    }
  );
  assert.equal(drivingCarPlans.length, 1);
  assert.equal(drivingCarPlans[0].budgetEvaluation?.isAllWalk, false);
  assert.equal(drivingCarPlans[0].budgetEvaluation?.excludesFuelAndParking, true);
  assert.ok(drivingCarPlans[0].spendBreakdownLines?.transportLine?.toLowerCase().includes('fuel'));
});

// =========================================================================
// D. REAL SERBIA CATALOGUE €100 VISITOR SCENARIOS (AFTER VERIFICATION)
// =========================================================================

runTest('D1. Live Serbia catalogue €100 visitor scenarios return verified within-budget outings in Preferred & Strict modes', () => {
  const scenarios = [
    {
      label: 'RS 4h New Belgrade no_car €100 (default)',
      req: { countryId: 'serbia' as CountryId, hours: 4 as const, startHubId: 'new_belgrade' as const, mobility: 'no_car' as const, language: 'en', budget: 100 },
    },
    {
      label: 'RS 4h City Center no_car €100 (default)',
      req: { countryId: 'serbia' as CountryId, hours: 4 as const, startHubId: 'city_center' as const, mobility: 'no_car' as const, language: 'en', budget: 100 },
    },
    {
      label: 'RS 4h New Belgrade no_car €100 (custom orbit 0.22, 0.35)',
      req: { countryId: 'serbia' as CountryId, hours: 4 as const, startHubId: 'new_belgrade' as const, mobility: 'no_car' as const, language: 'en', budget: 100, orbitX: 0.22, orbitY: 0.35, hasAppliedMoodOrbit: true },
    },
    {
      label: 'RS 6h New Belgrade with_car €100',
      req: { countryId: 'serbia' as CountryId, hours: 6 as const, startHubId: 'new_belgrade' as const, mobility: 'with_car' as const, language: 'en', budget: 100 },
    },
  ];

  for (const s of scenarios) {
    for (const mode of ['preferred', 'strict'] as const) {
      const plans = generateTimeBoxedPlans(INITIAL_RECOMMENDATIONS, { ...s.req, budgetMode: mode }, 3);
      assert.equal(plans.length, 3, `${s.label} [${mode}]: expected 3 qualifying outings, got ${plans.length}`);
      for (const p of plans) {
        assert.equal(p.budgetStatus, 'within_budget', `${s.label} [${mode}] "${p.editorialTitle}" expected within_budget`);
        assert.equal(p.budgetEvaluation?.qualifiesForStrict, true);
        assert.ok(
          (p.budgetEvaluation?.totalMaxEur ?? Infinity) <= 100,
          `${s.label} [${mode}] "${p.editorialTitle}" max €${p.budgetEvaluation?.totalMaxEur} > €100`
        );
      }
    }
  }
});

// =========================================================================
// E. RECOMMENDATION ENGINE SCORING & 7-LANGUAGE PARITY
// =========================================================================

runTest('E1. recommendationEngine scores within-budget > unknown > above-budget and never treats unknown as Free', () => {
  const basePrefs = {
    budget: 100,
    time: 4,
    days: '1-2',
    timeOfDay: 'Any',
    selectedCategories: ['History'],
    currentWeather: 'Sunny' as const,
    currentDayOfWeek: 'Tuesday' as const,
    currentTimeMinutes: 14 * 60,
    currentMonth: 6,
  };

  const affordable = makeRec({ id: 'a', title: 'Museum A', estimatedCost: '€40 - €80' });
  const unknown = makeRec({ id: 'u', title: 'Museum U', estimatedCost: 'Ticket dependent' });
  const over = makeRec({ id: 'o', title: 'Museum O', estimatedCost: '€160 - €260' });
  const free = makeRec({ id: 'f', title: 'Museum F', estimatedCost: 'Free' });

  const sAffordable = scoreRecommendation(affordable, basePrefs);
  const sUnknown = scoreRecommendation(unknown, basePrefs);
  const sOver = scoreRecommendation(over, basePrefs);
  const sFree = scoreRecommendation(free, basePrefs);

  assert.ok(sAffordable > sUnknown, `Affordable (${sAffordable}) should score above unknown (${sUnknown})`);
  assert.ok(sFree > sUnknown, `Free (${sFree}) should score above unknown (${sUnknown})`);
  assert.ok(sUnknown > sOver, `Unknown (${sUnknown}) should score above clearly over-budget (${sOver})`);
});

runTest('E2. All 7 languages have complete Gate 3C translation keys and localized status/breakdown copy', () => {
  const langs = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;
  const requiredKeys = [
    'planner_budget_mode_label',
    'planner_budget_mode_preferred',
    'planner_budget_mode_strict',
    'planner_budget_mode_helper',
    'planner_budget_status_within',
    'planner_budget_status_may_exceed',
    'planner_budget_status_above',
    'planner_budget_status_confirm',
    'planner_budget_strict_empty',
    'planner_budget_switch_preferred',
    'planner_budget_strict_summary',
  ] as const;

  for (const lang of langs) {
    const dict = TRANSLATIONS[lang];
    assert.ok(dict, `Missing locale dictionary for ${lang}`);
    for (const key of requiredKeys) {
      assert.ok(
        typeof dict[key] === 'string' && dict[key].trim().length > 0,
        `Missing or empty translation key "${key}" for locale "${lang}"`
      );
    }
    for (const status of ['within_budget', 'may_exceed_budget', 'above_budget', 'requires_confirmation'] as const) {
      const label = getBudgetStatusLabel(status, lang);
      assert.ok(label && label.length > 2, `Missing status label ${status} for ${lang}`);
    }
    const plans = generateTimeBoxedPlans(
      INITIAL_RECOMMENDATIONS,
      { countryId: 'serbia', hours: 4, startHubId: 'new_belgrade', mobility: 'no_car', language: lang, budget: 100, budgetMode: 'preferred' },
      1
    );
    assert.equal(plans.length, 1);
    assert.ok(plans[0].budgetStatusLabel && plans[0].budgetStatusLabel.length > 2);
    assert.ok(plans[0].spendBreakdownLines?.venueLine);
    assert.ok(plans[0].spendBreakdownLines?.transportLine);
  }
});

console.log(`All ${passed} Phase 1 Gate 3C budget integrity tests passed!`);
