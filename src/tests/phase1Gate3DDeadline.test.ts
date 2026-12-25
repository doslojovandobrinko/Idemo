/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Recommendation } from '../types';
import type { CountryId } from '../config/countries';
import {
  GATE_3D_PLANNING_CONSTANTS,
  PLAN_START_HUBS,
  calculateContingencyBuffer,
  calculateRealisticMinimumVisitMins,
  canOptionalStopFitStrictReturn,
  evaluateOpeningHoursForVisit,
  formatDestinationClockTime,
  generateTimeBoxedPlans,
  getDefaultStartHubForCountry,
  getFlexibleOverrunDisclosure,
  getOpeningHoursUnverifiedAdvisory,
  getPlanStartHubsForCountry,
  getReturnBufferReassurance,
  getSameDayReturnDeadlineAvailability,
  resolveVisitDurationProfile,
  revalidateCuratedPlanFeasibility,
  validateReturnDeadline,
} from '../lib/timeBoxedPlanEngine';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia/index';
import { TRANSLATIONS } from '../data/translations';
import { safeStorage } from '../lib/safeStorage';
import { getDestinationNowParts, getDestinationTodayIso } from '../lib/plannerDates';

// Minimal CSS module loader hook so TimeBoxedPlanComposer.tsx can be dynamically imported in Node tsx
const cssHookSource = `
export async function load(url, context, nextLoad) {
  if (url.endsWith('.css')) {
    return { format: 'module', shortCircuit: true, source: 'export default {};' };
  }
  return nextLoad(url, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(cssHookSource)}`);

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

async function runAsyncTest(name: string, fn: () => Promise<void>) {
  try {
    await fn();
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
    duration: '2 hours',
    recommendedVisitDuration: 120,
    estimatedCost: '€15',
    coordinates: { lat: 44.8154, lng: 20.4607 },
    coordinateX: 0,
    coordinateY: 0,
    energy: 5,
    urbanity: 7,
    luxury: 5,
    ...overrides,
  } as Recommendation;
}

/**
 * Finds coordinates east of a hub that produce an exact integer one-way transit duration
 * under locationService/timeBoxedPlanEngine road speed model, allowing deterministic math tests.
 */
function findCoordsForExactTransitMins(
  hubCoords: { lat: number; lng: number },
  targetOneWayMins: number,
  mobility: 'no_car' | 'with_car',
  countryId: CountryId = 'serbia'
): { lat: number; lng: number } {
  const probeBase: Recommendation = makeRec({
    id: 'probe-transit',
    title: 'Transit Probe Gallery',
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€10',
    coordinates: hubCoords,
  });

  // Search longitude offset along Belgrade/destination latitude
  for (let i = 1; i <= 4000; i += 1) {
    const candidate = { lat: hubCoords.lat, lng: hubCoords.lng + i * 0.0005 };
    const plans = generateTimeBoxedPlans(
      [{ ...probeBase, coordinates: candidate }],
      {
        countryId,
        hours: 8,
        startHubId: countryId === 'serbia' ? 'new_belgrade' : getDefaultStartHubForCountry(countryId),
        mobility,
        language: 'en',
      },
      1
    );
    if (plans[0] && plans[0].outboundMinutes === targetOneWayMins && plans[0].returnMinutes === targetOneWayMins) {
      return candidate;
    }
  }
  throw new Error(`Could not locate coordinates yielding exact ${targetOneWayMins}m one-way transit`);
}

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem(key: string): string | null {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, String(value));
    },
    removeItem(key: string): void {
      map.delete(key);
    },
    clear(): void {
      map.clear();
    },
  };
}

async function loadFreshComposerModule(tag: string) {
  return import(`../components/TimeBoxedPlanComposer.tsx?gate3d_reload=${tag}`);
}

console.log('Running Phase 1 Gate 3D Realistic Duration Integrity & Optional Return Deadline Tests...');

// =========================================================================
// A. VISIT DURATION REALISM & FLEXIBLE OVERRUN TRANSPARENCY
// =========================================================================

runTest('A1. Minimum visit floor math for 30, 60, 120, 180 and 240 minute recommendations', () => {
  assert.equal(calculateRealisticMinimumVisitMins(30), 30, '30m visit must never be inflated above raw 30m');
  assert.equal(calculateRealisticMinimumVisitMins(60), 45, '60m -> max(45, round(39)) = 45');
  assert.equal(calculateRealisticMinimumVisitMins(120), 78, '120m -> round(120 * 0.65) = 78');
  assert.equal(calculateRealisticMinimumVisitMins(180), 117, '180m -> round(180 * 0.65) = 117');
  assert.equal(calculateRealisticMinimumVisitMins(240), 156, '240m -> round(240 * 0.65) = 156');
});

runTest('A2. Explicit minimum visit durations, fixed-duration experiences, and unknown/ambiguous durations', () => {
  // Explicit numeric minimum visit duration takes precedence
  const explicitRec = makeRec({
    id: 'a2-explicit',
    title: 'Thermal Bath Circuit',
    recommendedVisitDuration: 180,
    duration: '3 hours (min 150 min)',
  });
  const explicitProfile = resolveVisitDurationProfile(explicitRec);
  assert.equal(explicitProfile.rawVisitMins, 180);
  assert.equal(explicitProfile.explicitMinVisitMins, 150);
  assert.equal(explicitProfile.minimumVisitMins, 150);
  assert.equal(explicitProfile.isDurationReliable, true);

  // Explicit numeric field
  const explicitNumRec = makeRec({
    id: 'a2-explicit-num',
    title: 'Curated Museum Wing',
    recommendedVisitDuration: 180,
  });
  (explicitNumRec as unknown as Record<string, unknown>).minimumVisitDuration = 135;
  assert.equal(resolveVisitDurationProfile(explicitNumRec).minimumVisitMins, 135);

  // Fixed-duration experiences must NEVER be shortened
  const fixedOpera = makeRec({
    id: 'a2-fixed-opera',
    title: 'National Theatre Opera Performance',
    duration: '2.5 hours',
    recommendedVisitDuration: 150,
  });
  const fixedProfile = resolveVisitDurationProfile(fixedOpera);
  assert.equal(fixedProfile.isFixedDuration, true);
  assert.equal(fixedProfile.minimumVisitMins, 150, 'Fixed-duration experience must never be compressed');

  const fixedFlagRec = makeRec({
    id: 'a2-fixed-flag',
    title: 'River Atelier Workshop',
    duration: '2 hours',
    recommendedVisitDuration: 120,
  });
  (fixedFlagRec as unknown as Record<string, unknown>).fixedDuration = true;
  assert.equal(resolveVisitDurationProfile(fixedFlagRec).isFixedDuration, true);
  assert.equal(resolveVisitDurationProfile(fixedFlagRec).minimumVisitMins, 120);

  // Unknown and ambiguous durations marked unreliable for Strict Return
  const missingDuration = makeRec({
    id: 'a2-missing',
    title: 'Unlisted Courtyard',
    duration: '',
    recommendedVisitDuration: undefined,
  });
  assert.equal(resolveVisitDurationProfile(missingDuration).isDurationReliable, false);

  const ambiguousDuration = makeRec({
    id: 'a2-ambiguous',
    title: 'Seasonal Street Market',
    duration: 'Varies (1-3 hours)',
    recommendedVisitDuration: undefined,
  });
  assert.equal(resolveVisitDurationProfile(ambiguousDuration).isDurationReliable, false);

  // Strict Return conservatively excludes unreliable durations
  const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 Europe/Belgrade (UTC+2)
  const strictUnreliable = generateTimeBoxedPlans(
    [missingDuration, ambiguousDuration],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'city_center',
      mobility: 'no_car',
      language: 'en',
      returnDeadlineTime: '16:00',
      now: now1200,
    },
    3
  );
  assert.equal(strictUnreliable.length, 0, 'Strict Return must conservatively exclude recommendations with unreliable durations');
});

runTest('A3. Single and combined outings preserve realistic visit floors and never compress full-day/fixed visits', () => {
  const hubCoords = PLAN_START_HUBS.city_center.coords;

  // Full-day 600m experience cannot be compressed into a 2h or 4h window
  const fullDayRec = makeRec({
    id: 'a3-fullday',
    title: 'Tara Canyon Full Day Expedition',
    duration: 'Full day',
    recommendedVisitDuration: 600,
    coordinates: hubCoords,
  });
  const plans2h = generateTimeBoxedPlans(
    [fullDayRec],
    { countryId: 'serbia', hours: 2, startHubId: 'city_center', mobility: 'no_car', language: 'en' },
    3
  );
  assert.equal(plans2h.length, 0, 'Full-day 600m experience must NOT be compressed into 2h');

  const plans4h = generateTimeBoxedPlans(
    [fullDayRec],
    { countryId: 'serbia', hours: 4, startHubId: 'city_center', mobility: 'no_car', language: 'en' },
    3
  );
  assert.equal(plans4h.length, 0, 'Full-day 600m experience must NOT be compressed into 4h');

  // Combined 2-stop outing: each stop retains >= its realistic minimum visit duration
  const stopA = makeRec({
    id: 'a3-stop-a',
    title: 'Belgrade Fortress Heritage Walk',
    category: 'History',
    duration: '2 hours',
    recommendedVisitDuration: 120, // min 78
    coordinates: { lat: hubCoords.lat + 0.002, lng: hubCoords.lng + 0.002 },
  });
  const stopB = makeRec({
    id: 'a3-stop-b',
    title: 'Kosančićev Venac Bistro',
    category: 'Gastronomy',
    duration: '1.5 hours',
    recommendedVisitDuration: 90, // min 59
    coordinates: { lat: hubCoords.lat + 0.004, lng: hubCoords.lng + 0.003 },
  });
  const combined4h = generateTimeBoxedPlans(
    [stopA, stopB],
    { countryId: 'serbia', hours: 4, startHubId: 'city_center', mobility: 'no_car', language: 'en' },
    3
  );
  const twoStop = combined4h.find((p) => p.stops.length === 2);
  assert.ok(twoStop && twoStop.timing, 'Expected a realistic 2-stop outing in 4h');
  twoStop.timing.plannedVisitMinutesByStop.forEach((plannedMins, idx) => {
    assert.ok(
      plannedMins >= twoStop.timing!.minimumVisitMinutesByStop[idx],
      `Stop ${idx + 1} planned visit (${plannedMins}m) must be >= minimum (${twoStop.timing!.minimumVisitMinutesByStop[idx]}m)`
    );
  });
});

runTest('A4. Flexible mode overrun transparency: preserves +15m/+10m allowances, discloses overruns, and NEVER rounds down totals', () => {
  const hubCoords = PLAN_START_HUBS.new_belgrade.coords;
  const coords25 = findCoordsForExactTransitMins(hubCoords, 25, 'no_car', 'serbia');

  // Outbound 25 + Fixed visit 200 + Return 25 = 250 min (10m beyond 4h = 240m -> within +15m flexible single allowance)
  const overrunRec = makeRec({
    id: 'a4-flexible-overrun',
    title: 'Danube Symphony Concert',
    duration: '200 min',
    recommendedVisitDuration: 200,
    coordinates: coords25,
  });
  (overrunRec as unknown as Record<string, unknown>).fixedDuration = true;

  const flexiblePlans = generateTimeBoxedPlans(
    [overrunRec],
    { countryId: 'serbia', hours: 4, startHubId: 'new_belgrade', mobility: 'no_car', language: 'en' },
    3
  );
  assert.equal(flexiblePlans.length, 1, 'Flexible mode must still allow +10m single-stop overrun within +15m cap');
  const plan = flexiblePlans[0];
  assert.equal(plan.totalMinutes, 250);
  assert.equal(plan.timing?.mode, 'flexible');
  assert.equal(plan.timing?.flexibleOverrunMinutes, 10);
  assert.equal(plan.timing?.flexibleOverrunNote, 'Approximately 10 minutes beyond your selected time.');
  // Never round down 250m to "4 hr"
  assert.ok(
    plan.compactTimeLabel.includes('4 hr 10 min') && plan.totalTimeLabel.includes('4h 10m'),
    `Displayed labels must never disguise overrun by rounding down: got "${plan.compactTimeLabel}" / "${plan.totalTimeLabel}"`
  );

  // Overrun of +16m (256m > 255m) must be rejected even in Flexible mode
  const tooLongRec = makeRec({
    id: 'a4-over-cap',
    title: 'Danube Extended Opera',
    duration: '206 min',
    recommendedVisitDuration: 206,
    coordinates: coords25,
  });
  (tooLongRec as unknown as Record<string, unknown>).fixedDuration = true;
  const rejectedFlex = generateTimeBoxedPlans(
    [tooLongRec],
    { countryId: 'serbia', hours: 4, startHubId: 'new_belgrade', mobility: 'no_car', language: 'en' },
    3
  );
  assert.equal(rejectedFlex.length, 0, 'Flexible single-stop outing exceeding +15m cap (256m > 255m) must be excluded');
});

// =========================================================================
// B. STRICT RETURN MATHEMATICS & CONTINGENCY BUFFERS
// =========================================================================

runTest('B1. Contingency buffer constants: base (15m no_car / 10m with_car), long return leg (>=15km +5m), and walking-only neutral basis', () => {
  const noCarShort = calculateContingencyBuffer('no_car', 6, false);
  assert.equal(noCarShort.bufferMins, 15);
  assert.equal(noCarShort.longLegExtraMins, 0);
  assert.equal(noCarShort.bufferBasis, 'no_car');

  const noCarLong = calculateContingencyBuffer('no_car', 15, false);
  assert.equal(noCarLong.bufferMins, 20);
  assert.equal(noCarLong.longLegExtraMins, 5);

  const withCarShort = calculateContingencyBuffer('with_car', 14.9, false);
  assert.equal(withCarShort.bufferMins, 10);
  assert.equal(withCarShort.longLegExtraMins, 0);
  assert.equal(withCarShort.bufferBasis, 'with_car');

  const withCarLong = calculateContingencyBuffer('with_car', 22, false);
  assert.equal(withCarLong.bufferMins, 15);
  assert.equal(withCarLong.longLegExtraMins, 5);

  // Walking-only outing uses neutral walk basis (no taxi/parking wording) and no long-leg motor extra
  const walkNoCar = calculateContingencyBuffer('no_car', 1.2, true);
  assert.equal(walkNoCar.bufferMins, 15);
  assert.equal(walkNoCar.longLegExtraMins, 0);
  assert.equal(walkNoCar.bufferBasis, 'walk');
});

runTest('B2. Strict Return exact boundary (completeOutingMinutes === availableMinutes vs +1 min) & zero hidden overrun', () => {
  const hubCoords = PLAN_START_HUBS.new_belgrade.coords;
  const coords15 = findCoordsForExactTransitMins(hubCoords, 15, 'no_car', 'serbia');
  const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 Belgrade (UTC+2)

  // Return deadline 15:00 => remainingMinutes = 180. Selected duration 4h (240m) => availableMinutes = min(240, 180) = 180.
  // Outbound 15 + Visit 135 + Return 15 + Buffer 15 = 180 (EXACT BOUNDARY -> ELIGIBLE)
  const exactBoundaryRec = makeRec({
    id: 'b2-exact-180',
    title: 'Exact Boundary Gallery Tour',
    duration: '135 min',
    recommendedVisitDuration: 135,
    coordinates: coords15,
  });
  (exactBoundaryRec as unknown as Record<string, unknown>).fixedDuration = true;

  const exactRes = generateTimeBoxedPlans(
    [exactBoundaryRec],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'new_belgrade',
      mobility: 'no_car',
      language: 'en',
      returnDeadlineTime: '15:00',
      now: now1200,
    },
    3
  );
  assert.equal(exactRes.length, 1, 'Strict Return exact boundary (180 === 180) must be eligible');
  assert.equal(exactRes[0].timing?.mode, 'strict_return');
  assert.equal(exactRes[0].timing?.completeOutingMinutes, 180);
  assert.equal(exactRes[0].timing?.availableMinutes, 180);
  assert.equal(exactRes[0].timing?.contingencyBufferMinutes, 15);
  assert.equal(exactRes[0].timing?.estimatedReturnTimeLabel, '15:00');
  assert.equal(exactRes[0].timing?.flexibleOverrunMinutes, 0);
  assert.equal(exactRes[0].timing?.flexibleOverrunNote, null);

  // +1 minute: Outbound 15 + Fixed Visit 136 + Return 15 + Buffer 15 = 181 > 180 -> EXCLUDED (zero hidden overrun!)
  const plusOneRec = makeRec({
    id: 'b2-over-181',
    title: 'Over Boundary Gallery Tour',
    duration: '136 min',
    recommendedVisitDuration: 136,
    coordinates: coords15,
  });
  (plusOneRec as unknown as Record<string, unknown>).fixedDuration = true;

  const plusOneRes = generateTimeBoxedPlans(
    [plusOneRec],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'new_belgrade',
      mobility: 'no_car',
      language: 'en',
      returnDeadlineTime: '15:00',
      now: now1200,
    },
    3
  );
  assert.equal(plusOneRes.length, 0, 'Strict Return +1 min over availableMinutes (181 > 180) must be strictly excluded');
});

runTest('B3. Strict Return respects min(selectedDurationMinutes, remainingMinutes) in BOTH directions', () => {
  const hubCoords = PLAN_START_HUBS.new_belgrade.coords;
  const coords15 = findCoordsForExactTransitMins(hubCoords, 15, 'with_car', 'serbia');
  const now1000 = new Date('2026-07-15T08:00:00Z'); // 10:00 Belgrade

  // Case 1: Selected duration 2h (120m) is SHORTER than return deadline 18:00 (480m remaining) => cap is 120m
  // Outbound 15 + Fixed Visit 95 + Return 15 + Buffer 10 = 135m > 120m -> EXCLUDED even though deadline is 18:00
  const rec135 = makeRec({
    id: 'b3-longer-than-window',
    title: 'River Architecture Session',
    duration: '95 min',
    recommendedVisitDuration: 95,
    coordinates: coords15,
  });
  (rec135 as unknown as Record<string, unknown>).fixedDuration = true;

  const cappedByWindow = generateTimeBoxedPlans(
    [rec135],
    {
      countryId: 'serbia',
      hours: 2,
      startHubId: 'new_belgrade',
      mobility: 'with_car',
      language: 'en',
      returnDeadlineTime: '18:00',
      now: now1000,
    },
    3
  );
  assert.equal(cappedByWindow.length, 0, 'Selected duration (120m) shorter than deadline (480m) must cap at 120m');

  // Case 2: Same outing in 4h (240m) with deadline 12:00 (120m remaining) => cap is 120m -> EXCLUDED
  const cappedByDeadline = generateTimeBoxedPlans(
    [rec135],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'new_belgrade',
      mobility: 'with_car',
      language: 'en',
      returnDeadlineTime: '12:00',
      now: now1000,
    },
    3
  );
  assert.equal(cappedByDeadline.length, 0, 'Return deadline (120m) shorter than selected duration (240m) must cap at 120m');

  // Case 3: In 4h (240m) with deadline 13:00 (180m remaining) => 135m <= 180m -> ELIGIBLE
  const eligibleBoth = generateTimeBoxedPlans(
    [rec135],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'new_belgrade',
      mobility: 'with_car',
      language: 'en',
      returnDeadlineTime: '13:00',
      now: now1000,
    },
    3
  );
  assert.equal(eligibleBoth.length, 1);
  assert.equal(eligibleBoth[0].timing?.availableMinutes, 180);
  assert.equal(eligibleBoth[0].timing?.completeOutingMinutes, 135);
});

runTest('B4. Combined 2-stop outing in Strict Return includes outbound + inter-stop + return + SINGLE contingency buffer', () => {
  const hubCoords = PLAN_START_HUBS.city_center.coords;
  const now1100 = new Date('2026-07-15T09:00:00Z'); // 11:00 Belgrade

  const stop1 = makeRec({
    id: 'b4-s1',
    title: 'Kalemegdan Morning Walk',
    category: 'History',
    duration: '60 min',
    recommendedVisitDuration: 60,
    coordinates: { lat: hubCoords.lat + 0.002, lng: hubCoords.lng + 0.001 },
  });
  const stop2 = makeRec({
    id: 'b4-s2',
    title: 'Dorćol Coffee & Pastry House',
    category: 'Gastronomy',
    duration: '60 min',
    recommendedVisitDuration: 60,
    coordinates: { lat: hubCoords.lat + 0.003, lng: hubCoords.lng + 0.002 },
  });

  const plans = generateTimeBoxedPlans(
    [stop1, stop2],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'city_center',
      mobility: 'no_car',
      language: 'en',
      returnDeadlineTime: '15:00',
      now: now1100,
    },
    3
  );
  const pairPlan = plans.find((p) => p.stops.length === 2);
  assert.ok(pairPlan && pairPlan.timing, 'Expected a 2-stop Strict Return outing');
  assert.equal(pairPlan.timing.contingencyBufferMinutes, 15, 'Contingency buffer must be applied ONCE per complete outing');
  const sumVisits = pairPlan.timing.plannedVisitMinutesByStop.reduce((a, b) => a + b, 0);
  assert.equal(
    pairPlan.timing.completeOutingMinutes,
    sumVisits + pairPlan.timing.transitMinutesTotal + pairPlan.timing.contingencyBufferMinutes,
    'Complete outing minutes must equal visits + total transit (outbound + inter-stop + return) + single buffer'
  );
  assert.ok(pairPlan.timing.completeOutingMinutes <= pairPlan.timing.availableMinutes);
  assert.equal(pairPlan.totalMinutes, pairPlan.timing.completeOutingMinutes);
});

// =========================================================================
// C. REALISTIC VISITOR SCENARIOS (SECTION 15C EXACT ARITHMETIC)
// =========================================================================

runTest('C1. Exact Section 15C scenarios: Destination 12:00, 4h window, Be back by 15:00 (180m) — 175m eligible vs 185m ineligible', () => {
  const hubCoords = PLAN_START_HUBS.new_belgrade.coords;
  const coords25 = findCoordsForExactTransitMins(hubCoords, 25, 'no_car', 'serbia');
  const now1200Belgrade = new Date('2026-07-15T10:00:00Z'); // 12:00 Europe/Belgrade (UTC+2)
  assert.equal(formatDestinationClockTime(now1200Belgrade.getTime(), 'serbia'), '12:00');

  // Verify road distance < 15km so base no_car buffer = 15m (not +5m long-leg)
  // Scenario 1: Outbound 25 + Visit 110 + Return 25 + Buffer 15 = 175 <= 180 -> ELIGIBLE
  const scenario1Rec = makeRec({
    id: 'c1-scenario-1-eligible',
    title: 'Zemun Heritage Gallery',
    duration: '110 min',
    recommendedVisitDuration: 110,
    coordinates: coords25,
  });

  // Scenario 2: Outbound 25 + Fixed/min 120 + Return 25 + Buffer 15 = 185 > 180 -> INELIGIBLE
  const scenario2Rec = makeRec({
    id: 'c1-scenario-2-ineligible',
    title: 'Danube Guided Tour (120 min)',
    duration: '120 min',
    recommendedVisitDuration: 120,
    coordinates: coords25,
  });
  (scenario2Rec as unknown as Record<string, unknown>).minimumVisitDuration = 120;

  const s1Plans = generateTimeBoxedPlans(
    [scenario1Rec],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'new_belgrade',
      mobility: 'no_car',
      language: 'en',
      returnDeadlineTime: '15:00',
      now: now1200Belgrade,
    },
    3
  );
  assert.equal(s1Plans.length, 1, 'Scenario 1 (25+110+25+15 = 175 <= 180) must be eligible');
  assert.equal(s1Plans[0].outboundMinutes, 25);
  assert.equal(s1Plans[0].returnMinutes, 25);
  assert.equal(s1Plans[0].timing?.plannedVisitMinutesByStop[0], 110);
  assert.equal(s1Plans[0].timing?.contingencyBufferMinutes, 15);
  assert.equal(s1Plans[0].timing?.completeOutingMinutes, 175);
  assert.equal(s1Plans[0].timing?.availableMinutes, 180);
  assert.equal(s1Plans[0].timing?.estimatedReturnTimeLabel, '14:55');

  const s2Plans = generateTimeBoxedPlans(
    [scenario2Rec],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'new_belgrade',
      mobility: 'no_car',
      language: 'en',
      returnDeadlineTime: '15:00',
      now: now1200Belgrade,
    },
    3
  );
  assert.equal(s2Plans.length, 0, 'Scenario 2 (25+120+25+15 = 185 > 180) must be ineligible');
});

// =========================================================================
// E. OPENING-HOURS COMPATIBILITY (ALL THREE HONEST CLASSIFICATIONS)
// =========================================================================

runTest('E1. Opening hours evaluation: verified_compatible, known_closed_or_incompatible, and unverified', () => {
  // Wed 2026-07-15 Europe/Belgrade (UTC+2)
  const wed1100 = new Date('2026-07-15T09:00:00Z').getTime(); // 11:00 Wed
  const wed1630 = new Date('2026-07-15T14:30:00Z').getTime(); // 16:30 Wed
  const wed1900 = new Date('2026-07-15T17:00:00Z').getTime(); // 19:00 Wed
  // Tue 2026-07-14 Europe/Belgrade (UTC+2)
  const tue1200 = new Date('2026-07-14T10:00:00Z').getTime(); // 12:00 Tue
  // Thu 2026-07-16 Europe/Belgrade (UTC+2)
  const thu1830 = new Date('2026-07-16T16:30:00Z').getTime(); // 18:30 Thu

  const museumWithOverride = makeRec({
    id: 'e1-museum',
    title: 'Museum of Contemporary Art',
    practicalInfo: {
      opening_hours: 'Wed-Mon: 10:00–18:00 (Thu: 12:00–20:00), Tue: Closed',
    },
  });

  // 1. Open throughout visit (11:00 -> 13:00 inside 10:00-18:00)
  assert.equal(
    evaluateOpeningHoursForVisit(museumWithOverride, 'serbia', wed1100, 120).classification,
    'verified_compatible'
  );

  // 2. Closes during visit (16:30 -> 18:30 exceeds 18:00 close)
  assert.equal(
    evaluateOpeningHoursForVisit(museumWithOverride, 'serbia', wed1630, 120).classification,
    'known_closed_or_incompatible'
  );

  // 3. Closed before arrival (19:00 after 18:00 close)
  assert.equal(
    evaluateOpeningHoursForVisit(museumWithOverride, 'serbia', wed1900, 60).classification,
    'known_closed_or_incompatible'
  );

  // 4. Known closed weekday (Tuesday)
  assert.equal(
    evaluateOpeningHoursForVisit(museumWithOverride, 'serbia', tue1200, 60).classification,
    'known_closed_or_incompatible'
  );

  // 5. Parenthetical day override (Thursday open until 20:00 -> 18:30-19:30 fits)
  assert.equal(
    evaluateOpeningHoursForVisit(museumWithOverride, 'serbia', thu1830, 60).classification,
    'verified_compatible'
  );

  // 6. Seasonal split (May-Sep vs Oct-Apr)
  const seasonalMuseum = makeRec({
    id: 'e1-seasonal',
    title: 'Nikola Tesla Open Air Pavilion',
    practicalInfo: {
      opening_hours: 'Wed-Sun: 10:00–18:00 (May–Sep) / 10:00–16:00 (Oct–Apr)',
    },
  });
  // July (May-Sep) 16:30 + 60m = 17:30 <= 18:00 -> verified_compatible
  assert.equal(
    evaluateOpeningHoursForVisit(seasonalMuseum, 'serbia', wed1630, 60).classification,
    'verified_compatible'
  );
  // Nov (Oct-Apr, CET UTC+1) Wed 2026-11-18 15:30 + 60m = 16:30 > 16:00 -> known_closed_or_incompatible
  const novWed1530 = new Date('2026-11-18T14:30:00Z').getTime();
  assert.equal(
    evaluateOpeningHoursForVisit(seasonalMuseum, 'serbia', novWed1530, 60).classification,
    'known_closed_or_incompatible'
  );

  // 7. Missing hours -> unverified
  const missingHoursRec = makeRec({ id: 'e1-missing', title: 'Hidden Courtyard' });
  assert.equal(
    evaluateOpeningHoursForVisit(missingHoursRec, 'serbia', wed1100, 90).classification,
    'unverified'
  );

  // 8. Ambiguous populated strings -> unverified (NEVER falsely certified)
  for (const ambiguousText of [
    'Daily outside prayer hours',
    'Late August annual festival dates; square events 10:00 - 22:00',
    'By appointment only',
    'Weather permitting',
  ]) {
    const ambRec = makeRec({
      id: `e1-amb-${ambiguousText.slice(0, 8)}`,
      title: 'Ambiguous Venue',
      practicalInfo: { opening_hours: ambiguousText },
    });
    assert.equal(
      evaluateOpeningHoursForVisit(ambRec, 'serbia', wed1100, 60).classification,
      'unverified',
      `Ambiguous opening_hours "${ambiguousText}" must classify as unverified`
    );
  }
});

runTest('E2. Strict Return excludes known-closed/closing venues and surfaces honest advisory for unverified opening hours', () => {
  const hubCoords = PLAN_START_HUBS.city_center.coords;
  // Tue 2026-07-14 12:00 Belgrade (UTC+2)
  const tue1200 = new Date('2026-07-14T10:00:00Z');

  const closedTuesdayRec = makeRec({
    id: 'e2-closed-tue',
    title: 'Tuesday Closed Museum',
    duration: '60 min',
    recommendedVisitDuration: 60,
    coordinates: hubCoords,
    practicalInfo: { opening_hours: 'Wed-Mon: 10:00–18:00, Tue: Closed' },
  });

  const closingTooSoonRec = makeRec({
    id: 'e2-closing-soon',
    title: 'Early Closing Gallery',
    duration: '90 min',
    recommendedVisitDuration: 90,
    coordinates: hubCoords,
    practicalInfo: { opening_hours: 'Daily: 09:00–12:30' },
  });

  const openVerifiedRec = makeRec({
    id: 'e2-open-verified',
    title: 'All-Day Heritage Pavilion',
    duration: '60 min',
    recommendedVisitDuration: 60,
    coordinates: hubCoords,
    practicalInfo: { opening_hours: 'Daily: 09:00–20:00' },
  });

  const unverifiedRec = makeRec({
    id: 'e2-unverified',
    title: 'Kalemegdan Terraces',
    duration: '60 min',
    recommendedVisitDuration: 60,
    coordinates: { lat: hubCoords.lat + 0.002, lng: hubCoords.lng },
  });

  const plans = generateTimeBoxedPlans(
    [closedTuesdayRec, closingTooSoonRec, openVerifiedRec, unverifiedRec],
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'city_center',
      mobility: 'no_car',
      language: 'en',
      returnDeadlineTime: '16:00',
      now: tue1200,
    },
    6
  );

  const allStopIds = plans.flatMap((p) => p.stops.map((s) => s.id));
  assert.ok(!allStopIds.includes('e2-closed-tue'), 'Known-closed weekday venue must be excluded in Strict Return');
  assert.ok(!allStopIds.includes('e2-closing-soon'), 'Venue closing during visit must be excluded in Strict Return');

  const verifiedPlan = plans.find((p) => p.stops.length === 1 && p.stops[0].id === 'e2-open-verified');
  assert.ok(verifiedPlan, 'Verified open venue should be eligible');
  assert.equal(verifiedPlan.timing?.openingHoursStatus, 'verified_compatible');
  assert.equal(verifiedPlan.timing?.openingHoursAdvisory, null);

  const unverifiedPlan = plans.find((p) => p.stops.length === 1 && p.stops[0].id === 'e2-unverified');
  assert.ok(unverifiedPlan, 'Unverified opening-hours venue may appear with explicit advisory');
  assert.equal(unverifiedPlan.timing?.openingHoursStatus, 'unverified');
  assert.equal(
    unverifiedPlan.timing?.openingHoursAdvisory,
    'Opening hours not verified. Confirm before departure.'
  );
  assert.equal(
    unverifiedPlan.timing?.includesBufferReassurance,
    'Includes a return buffer. Arrival times are estimates.'
  );
});

// =========================================================================
// F. COMBINED BUDGET MODE x RETURN TIMING MODE (ALL 4 COMBINATIONS)
// =========================================================================

runTest('F1. All 4 combinations (Preferred/Strict budget x Flexible/Strict return) enforce both constraints independently', () => {
  const hubCoords = PLAN_START_HUBS.new_belgrade.coords;
  const coords15 = findCoordsForExactTransitMins(hubCoords, 15, 'no_car', 'serbia');
  const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 Belgrade

  // 1. Affordable & Fast: €15 venue + ~€20 taxi <= €60; 15+60+15+15 = 105m <= 150m
  const cheapFast = makeRec({
    id: 'f1-cheap-fast',
    title: 'Affordable Fast Museum',
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    coordinates: coords15,
  });

  // 2. Expensive & Fast: €140 venue > €60; 105m <= 150m
  const expensiveFast = makeRec({
    id: 'f1-expensive-fast',
    title: 'Luxury Private Tasting',
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€140',
    coordinates: coords15,
  });

  // 3. Affordable & Long (fixed 160m): €10 venue <= €60; 15+160+15+15 = 205m > 150m (strict return fails, 4h flexible fits)
  const cheapLong = makeRec({
    id: 'f1-cheap-long',
    title: 'Long Affordable Walking Tour',
    duration: '160 min',
    recommendedVisitDuration: 160,
    estimatedCost: '€10',
    coordinates: coords15,
  });
  (cheapLong as unknown as Record<string, unknown>).fixedDuration = true;

  const catalog = [cheapFast, expensiveFast, cheapLong];
  const baseReq = {
    countryId: 'serbia' as CountryId,
    hours: 4 as const,
    startHubId: 'new_belgrade' as const,
    mobility: 'no_car' as const,
    language: 'en',
    budget: 60,
    now: now1200,
  };

  // Combo 1: Preferred budget + Flexible time -> all three eligible
  const combo1 = generateTimeBoxedPlans(
    catalog,
    { ...baseReq, budgetMode: 'preferred', returnDeadlineTime: null },
    6
  );
  const c1Ids = new Set(combo1.flatMap((p) => p.stops.map((s) => s.id)));
  assert.ok(c1Ids.has('f1-cheap-fast') && c1Ids.has('f1-cheap-long'), 'Combo 1 must include affordable outings');

  // Combo 2: Strict budget (€60) + Flexible time -> expensiveFast excluded; cheapFast & cheapLong eligible
  const combo2 = generateTimeBoxedPlans(
    catalog,
    { ...baseReq, budgetMode: 'strict', returnDeadlineTime: null },
    6
  );
  const c2Ids = new Set(combo2.flatMap((p) => p.stops.map((s) => s.id)));
  assert.ok(c2Ids.has('f1-cheap-fast'), 'Combo 2 must include cheapFast');
  assert.ok(c2Ids.has('f1-cheap-long'), 'Combo 2 must include cheapLong (Flexible time allows 190m)');
  assert.ok(!c2Ids.has('f1-expensive-fast'), 'Combo 2 must exclude expensiveFast under Strict budget');

  // Combo 3: Preferred budget + Strict return (14:30 = 150m) -> cheapLong excluded; cheapFast & expensiveFast eligible
  const combo3 = generateTimeBoxedPlans(
    catalog,
    { ...baseReq, budgetMode: 'preferred', returnDeadlineTime: '14:30' },
    6
  );
  const c3Ids = new Set(combo3.flatMap((p) => p.stops.map((s) => s.id)));
  assert.ok(c3Ids.has('f1-cheap-fast'), 'Combo 3 must include cheapFast');
  assert.ok(c3Ids.has('f1-expensive-fast'), 'Combo 3 Preferred budget may still show expensiveFast if timing fits');
  assert.ok(!c3Ids.has('f1-cheap-long'), 'Combo 3 Strict return must exclude cheapLong (205m > 150m)');

  // Combo 4: Strict budget (€60) + Strict return (14:30 = 150m) -> ONLY cheapFast qualifies
  const combo4 = generateTimeBoxedPlans(
    catalog,
    { ...baseReq, budgetMode: 'strict', returnDeadlineTime: '14:30' },
    6
  );
  assert.ok(combo4.length >= 1, 'Combo 4 must include qualifying cheapFast');
  for (const p of combo4) {
    assert.ok(!p.stops.some((s) => s.id === 'f1-expensive-fast'), 'Combo 4 must exclude over-budget stop');
    assert.ok(!p.stops.some((s) => s.id === 'f1-cheap-long'), 'Combo 4 must exclude over-deadline stop');
    assert.ok((p.timing?.completeOutingMinutes ?? Infinity) <= 150);
    assert.equal(p.budgetEvaluation?.qualifiesForStrict, true);
  }

  // Negative combined case: budget €20 Strict + deadline 14:30 -> zero qualifying outings
  const combo4Empty = generateTimeBoxedPlans(
    [expensiveFast, cheapLong],
    { ...baseReq, budget: 20, budgetMode: 'strict', returnDeadlineTime: '14:30' },
    6
  );
  assert.equal(combo4Empty.length, 0, 'Combined Strict budget + Strict return must return empty when nothing satisfies both');
});

// =========================================================================
// G. DESTINATION-LOCAL TIME, DST BOUNDARIES, 4 COUNTRIES x 7 LANGUAGES, HUBS
// =========================================================================

runTest('G1. Return deadline validation: format, past/equal, <60m, rollover, and DST spring-forward / fall-back', () => {
  // Normal summer day in Belgrade (CEST = UTC+2): 2026-07-15 12:00 local = 10:00Z
  const nowNormal = new Date('2026-07-15T10:00:00Z');
  assert.equal(validateReturnDeadline('invalid', 'serbia', nowNormal).reason, 'invalid_format');
  assert.equal(validateReturnDeadline('11:59', 'serbia', nowNormal).reason, 'past_or_now');
  assert.equal(validateReturnDeadline('12:00', 'serbia', nowNormal).reason, 'past_or_now');
  assert.equal(validateReturnDeadline('12:59', 'serbia', nowNormal).reason, 'too_soon');

  const ok60 = validateReturnDeadline('13:00', 'serbia', nowNormal);
  assert.equal(ok60.isValid, true);
  assert.equal(ok60.remainingMinutes, 60);

  // Midnight rollover check (applied yesterday 2026-07-14, now 2026-07-15)
  const rolledOver = validateReturnDeadline('15:00', 'serbia', nowNormal, '2026-07-14');
  assert.equal(rolledOver.isValid, false);
  assert.equal(rolledOver.reason, 'date_rolled_over');

  // DST Spring-Forward in Europe/Belgrade: 2026-03-29 (02:00 CET jumps to 03:00 CEST)
  // At 01:30 CET = 2026-03-29T00:30:00Z:
  const springNow = new Date('2026-03-29T00:30:00Z');
  assert.equal(formatDestinationClockTime(springNow.getTime(), 'serbia'), '01:30');
  const springNonexistent = validateReturnDeadline('02:30', 'serbia', springNow);
  assert.equal(springNonexistent.isValid, false);
  assert.equal(springNonexistent.reason, 'dst_nonexistent');

  // 01:30 CET -> 04:30 CEST is 120 ACTUAL elapsed minutes (NOT 180!)
  const springActual = validateReturnDeadline('04:30', 'serbia', springNow);
  assert.equal(springActual.isValid, true);
  assert.equal(springActual.remainingMinutes, 120, 'Spring-forward 01:30 -> 04:30 must measure 120 actual elapsed mins');

  // 01:30 CET -> 03:20 CEST is only 50 actual elapsed minutes (<60m -> too_soon!)
  const springTooSoon = validateReturnDeadline('03:20', 'serbia', springNow);
  assert.equal(springTooSoon.isValid, false);
  assert.equal(springTooSoon.reason, 'too_soon');
  assert.equal(springTooSoon.remainingMinutes, 50);

  // DST Fall-Back in Europe/Belgrade: 2026-10-25 (03:00 CEST falls back to 02:00 CET)
  // At 01:30 CEST = 2026-10-24T23:30:00Z:
  const fallNow = new Date('2026-10-24T23:30:00Z');
  assert.equal(formatDestinationClockTime(fallNow.getTime(), 'serbia'), '01:30');
  const fallAmbiguous = validateReturnDeadline('02:30', 'serbia', fallNow);
  assert.equal(fallAmbiguous.isValid, false);
  assert.equal(fallAmbiguous.reason, 'dst_ambiguous');

  // 01:30 CEST -> 04:30 CET is 240 ACTUAL elapsed minutes (NOT 180!)
  const fallActual = validateReturnDeadline('04:30', 'serbia', fallNow);
  assert.equal(fallActual.isValid, true);
  assert.equal(fallActual.remainingMinutes, 240, 'Fall-back 01:30 -> 04:30 must measure 240 actual elapsed mins');
});

runTest('G2. All 4 countries, peripheral + EXPO 2027 + disabled event hub, and 7-language translation parity', () => {
  const languages = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;
  const requiredKeys = [
    'planner_return_deadline_label',
    'planner_return_deadline_flexible',
    'planner_return_deadline_select',
    'planner_return_deadline_summary',
    'planner_return_deadline_local_now',
    'planner_return_deadline_estimated_return',
    'planner_return_deadline_buffer',
    'planner_return_deadline_buffer_mins',
    'planner_return_deadline_clear',
    'planner_return_deadline_err_invalid',
    'planner_return_deadline_err_past',
    'planner_return_deadline_err_too_soon',
    'planner_return_deadline_err_dst',
    'planner_return_deadline_expired_empty',
    'planner_return_deadline_strict_empty',
    'planner_return_deadline_both_strict_empty',
    'planner_return_deadline_action_blocked',
  ];

  for (const lang of languages) {
    const dict = TRANSLATIONS[lang] as Record<string, string>;
    for (const key of requiredKeys) {
      assert.ok(
        typeof dict[key] === 'string' && dict[key].trim().length > 0,
        `Missing Gate 3D translation key "${key}" for locale "${lang}"`
      );
    }
    assert.ok(getOpeningHoursUnverifiedAdvisory(lang).length > 5);
    assert.ok(getFlexibleOverrunDisclosure(10, lang).includes('10'));
    assert.ok(getReturnBufferReassurance(lang).length > 5);
  }

  // City centre, peripheral (Zemun), EXPO 2027, and disabled EXPO 2027 all work universally
  const now1100 = new Date('2026-07-15T09:00:00Z');
  for (const hubId of ['city_center', 'zemun', 'expo_2027'] as const) {
    const plans = generateTimeBoxedPlans(
      INITIAL_RECOMMENDATIONS,
      {
        countryId: 'serbia',
        hours: 4,
        startHubId: hubId,
        mobility: 'no_car',
        language: 'en',
        returnDeadlineTime: '15:00',
        now: now1100,
      },
      3
    );
    assert.ok(plans.length >= 1, `Expected Strict Return plans from hub ${hubId}`);
    for (const p of plans) {
      assert.ok((p.timing?.completeOutingMinutes ?? Infinity) <= 240);
      assert.equal(p.timing?.mode, 'strict_return');
    }
  }

  // Disabling EXPO 2027 hub keeps Strict Return functioning seamlessly with default active hub
  const hubsWithoutExpo = getPlanStartHubsForCountry('serbia', { disabledHubIds: ['expo_2027'] });
  assert.ok(!hubsWithoutExpo.some((h) => h.id === 'expo_2027'));
  const disabledExpoPlans = generateTimeBoxedPlans(
    INITIAL_RECOMMENDATIONS,
    {
      countryId: 'serbia',
      hours: 4,
      startHubId: 'expo_2027',
      mobility: 'no_car',
      language: 'en',
      hubAvailability: { disabledHubIds: ['expo_2027'] },
      returnDeadlineTime: '15:00',
      now: now1100,
    },
    3
  );
  assert.ok(disabledExpoPlans.length >= 1, 'Disabled event hub must fall back cleanly without event-specific logic');
  assert.notEqual(disabledExpoPlans[0].startHubLabel, 'EXPO 2027');

  // All 4 destination countries compute Strict Return in their own destination timezone
  const countrySamples: Array<{ countryId: CountryId; hubId: keyof typeof PLAN_START_HUBS; title: string }> = [
    { countryId: 'serbia', hubId: 'new_belgrade', title: 'Belgrade Waterfront Gallery' },
    { countryId: 'montenegro', hubId: 'kotor_old_town', title: 'Kotor Maritime Museum' },
    { countryId: 'croatia', hubId: 'zagreb_ban_jelacic', title: 'Zagreb Upper Town Walk' },
    { countryId: 'hungary', hubId: 'budapest_deak', title: 'Budapest Basilica Walk' },
  ];
  for (const sample of countrySamples) {
    const hub = PLAN_START_HUBS[sample.hubId];
    const rec = makeRec({
      id: `g2-${sample.countryId}`,
      title: sample.title,
      duration: '60 min',
      recommendedVisitDuration: 60,
      coordinates: { lat: hub.coords.lat + 0.002, lng: hub.coords.lng + 0.002 },
    });
    const plans = generateTimeBoxedPlans(
      [rec],
      {
        countryId: sample.countryId,
        hours: 4,
        startHubId: sample.hubId,
        mobility: 'no_car',
        language: 'en',
        returnDeadlineTime: '14:30',
        now: now1100,
      },
      2
    );
    assert.equal(plans.length, 1, `Expected valid Strict Return plan for ${sample.countryId}`);
    assert.equal(plans[0].timing?.mode, 'strict_return');
    assert.equal(plans[0].timing?.returnDeadlineTime, '14:30');
  }
});

// =========================================================================
// D. DEADLINE LIFECYCLE, SESSION PERSISTENCE, ROLLOVER, EXPIRY & REVALIDATION
// =========================================================================

async function runGate3DLifecycleTests() {
  await runAsyncTest(
    'D1. Session-scoped lifecycle: Flexible default, Apply survives simulated reload, Cancel/Dismiss/Escape do NOT persist, no GPS/localStorage leak',
    async () => {
      const mockSession = createMemoryStorage();
      const origWindow = (globalThis as Record<string, unknown>).window;
      (globalThis as Record<string, unknown>).window = { sessionStorage: mockSession };

      try {
        const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 Belgrade
        const mod1 = await loadFreshComposerModule('d1_session_1');

        // 1. Default Flexible
        assert.equal(mod1.readSessionReturnDeadline('serbia', now1200), null);

        // 2. Apply valid deadline -> persisted in sessionStorage ONLY (not localStorage)
        const commitRes = mod1.commitCountryReturnDeadline('serbia', '15:30', now1200);
        assert.equal(commitRes.ok, true);
        assert.deepEqual(commitRes.record, { time: '15:30', dateIso: '2026-07-15' });

        const storageKey = mod1.getReturnDeadlineStorageKey('serbia');
        const rawStored = mockSession.getItem(storageKey);
        assert.ok(rawStored, 'Deadline must be stored in sessionStorage');
        assert.equal(safeStorage.getItem(storageKey), null, 'Return deadline must NEVER be written to localStorage');
        // Privacy: stored payload contains ONLY {time, dateIso}, never GPS or location
        const parsedStored = JSON.parse(rawStored!);
        assert.deepEqual(Object.keys(parsedStored).sort(), ['dateIso', 'time']);

        // 3. Simulated browser reload (fresh module instance, same sessionStorage) -> deadline persists
        const mod2 = await loadFreshComposerModule('d1_session_2_reload');
        assert.deepEqual(mod2.readSessionReturnDeadline('serbia', now1200), {
          time: '15:30',
          dateIso: '2026-07-15',
        });

        // 4. SSR render on reload shows Be back by 15:30 and survives language & budget changes
        const rec = makeRec({
          id: 'd1-rec',
          title: 'Belgrade City Museum',
          duration: '60 min',
          recommendedVisitDuration: 60,
          estimatedCost: '€15',
          coordinates: PLAN_START_HUBS.new_belgrade.coords,
        });
        const htmlEn = renderToStaticMarkup(
          React.createElement(mod2.TimeBoxedPlanComposer, {
            allRecommendations: [rec],
            scheduledItemIds: new Set<string>(),
            language: 'en',
            selectedCountryId: 'serbia',
            budget: 100,
            now: now1200,
            onSavePlan: () => true,
            onAskLocalToTailor: () => {},
          })
        );
        assert.ok(htmlEn.includes('Be back by 15:30'), 'Restored summary must show Be back by 15:30');

        const htmlDe = renderToStaticMarkup(
          React.createElement(mod2.TimeBoxedPlanComposer, {
            allRecommendations: [rec],
            scheduledItemIds: new Set<string>(),
            language: 'de',
            selectedCountryId: 'serbia',
            budget: 200,
            now: now1200,
            onSavePlan: () => true,
            onAskLocalToTailor: () => {},
          })
        );
        assert.ok(htmlDe.includes('Zurück bis 15:30'), 'Language & budget change must preserve valid deadline');

        // 5. Cancel / Dismiss / Escape wiring must NOT commit draft deadline
        const composerSrc = fs.readFileSync(
          path.resolve('src/components/TimeBoxedPlanComposer.tsx'),
          'utf8'
        );
        const dismissBlock =
          composerSrc.match(/const dismissFilterSheet[\s\S]*?const applyFilterSheet/)?.[0] || '';
        assert.ok(
          dismissBlock.length > 0 && !dismissBlock.includes('commitCountryReturnDeadline'),
          'dismissFilterSheet must not persist unapplied draft deadline'
        );
        const escapeBlock = composerSrc.match(/if \(e\.key === 'Escape'\)[\s\S]*?\};/)?.[0] || '';
        assert.ok(
          escapeBlock.length > 0 && !escapeBlock.includes('commitCountryReturnDeadline'),
          'Escape dismissal must not persist unapplied draft deadline'
        );

        // 6. Reject invalid deadline commits without overwriting existing valid deadline
        const badCommit = mod2.commitCountryReturnDeadline('serbia', '12:20', now1200);
        assert.equal(badCommit.ok, false);
        assert.equal(badCommit.evaluation?.reason, 'too_soon');
        assert.equal(mod2.readSessionReturnDeadline('serbia', now1200)?.time, '15:30');
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
      }
    }
  );

  await runAsyncTest(
    'D2. Country isolation, destination-local midnight rollover, same-day expiry empty state, and throwing sessionStorage fallback',
    async () => {
      const mockSession = createMemoryStorage();
      const origWindow = (globalThis as Record<string, unknown>).window;
      (globalThis as Record<string, unknown>).window = { sessionStorage: mockSession };

      try {
        const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 CEST
        const mod = await loadFreshComposerModule('d2_country_rollover_expiry');

        // Country isolation: apply deadline in Serbia, switch to Croatia -> Croatia remains Flexible; return to Serbia -> preserved
        mod.commitCountryReturnDeadline('serbia', '16:00', now1200);
        assert.equal(mod.readSessionReturnDeadline('croatia', now1200), null, 'Deadline must never transfer across countries');
        assert.equal(mod.readSessionReturnDeadline('montenegro', now1200), null);
        assert.equal(mod.readSessionReturnDeadline('hungary', now1200), null);
        assert.equal(mod.readSessionReturnDeadline('serbia', now1200)?.time, '16:00');

        // Same-day expiry: at 15:20 (<60m left before 16:00), record stays present so UI explains expiry (NEVER silently shows flexible outings!)
        const now1520 = new Date('2026-07-15T13:20:00Z'); // 15:20 CEST
        const sameDayExpiredRecord = mod.readSessionReturnDeadline('serbia', now1520);
        assert.deepEqual(sameDayExpiredRecord, { time: '16:00', dateIso: '2026-07-15' });

        const nearbyRec = makeRec({
          id: 'd2-nearby',
          title: 'Sava Promenade Gallery',
          duration: '60 min',
          recommendedVisitDuration: 60,
          coordinates: PLAN_START_HUBS.new_belgrade.coords,
        });
        const expiredHtml = renderToStaticMarkup(
          React.createElement(mod.TimeBoxedPlanComposer, {
            allRecommendations: [nearbyRec],
            scheduledItemIds: new Set<string>(),
            language: 'en',
            selectedCountryId: 'serbia',
            budget: 150,
            now: now1520,
            onSavePlan: () => true,
            onAskLocalToTailor: () => {},
          })
        );
        assert.ok(
          expiredHtml.includes('Your 16:00 return time has passed'),
          'Same-day expired deadline must render explicit expired empty state'
        );
        assert.ok(
          expiredHtml.includes('Use Flexible time'),
          'Expired state must offer explicit Use Flexible time action'
        );
        assert.ok(
          !expiredHtml.includes('Sava Promenade Gallery'),
          'Same-day expired deadline must NEVER silently fall back to unrestricted Flexible outings'
        );

        // Destination-local midnight rollover: next day 2026-07-16 00:05 CEST automatically clears stale deadline to Flexible
        const nextDay0005 = new Date('2026-07-15T22:05:00Z'); // 2026-07-16 00:05 Europe/Belgrade
        assert.equal(getDestinationTodayIso('serbia', nextDay0005), '2026-07-16');
        assert.equal(
          mod.readSessionReturnDeadline('serbia', nextDay0005),
          null,
          'Destination-local midnight rollover must clear yesterday deadline cleanly to Flexible'
        );
        assert.equal(
          mockSession.getItem(mod.getReturnDeadlineStorageKey('serbia')),
          null,
          'Stale rolled-over storage key must be removed'
        );

        // Unavailable/throwing sessionStorage falls back safely in-memory without crashing
        const throwingSession = {
          getItem: () => {
            throw new Error('SecurityError: sessionStorage disabled');
          },
          setItem: () => {
            throw new Error('QuotaExceededError: sessionStorage blocked');
          },
          removeItem: () => {
            throw new Error('SecurityError: sessionStorage disabled');
          },
        };
        const fallbackCommit = mod.commitCountryReturnDeadline('montenegro', '15:30', now1200, throwingSession);
        assert.equal(fallbackCommit.ok, true);
        assert.deepEqual(mod.readSessionReturnDeadline('montenegro', now1200, throwingSession), {
          time: '15:30',
          dateIso: '2026-07-15',
        });
        // Rollover also clears in-memory fallback cleanly
        assert.equal(mod.readSessionReturnDeadline('montenegro', nextDay0005, throwingSession), null);

        // Malformed storage payloads safely return null
        for (const bad of ['', '{', '{"time":"99:99","dateIso":"2026-07-15"}', '{"time":"15:00"}']) {
          assert.equal(mod.parseStoredReturnDeadline(bad), null);
        }
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
      }
    }
  );

  await runAsyncTest(
    'D3. Application resume wiring & pre-save / pre-tailor revalidation blocks stale or newly closing outings',
    async () => {
      const hubCoords = PLAN_START_HUBS.city_center.coords;
      const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 Belgrade

      const museum = makeRec({
        id: 'd3-museum',
        title: 'Belgrade City Heritage Museum',
        duration: '90 min',
        recommendedVisitDuration: 90,
        coordinates: hubCoords,
        practicalInfo: { opening_hours: 'Daily: 10:00–14:30' },
      });

      const plans = generateTimeBoxedPlans(
        [museum],
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'city_center',
          mobility: 'no_car',
          language: 'en',
          returnDeadlineTime: '15:00',
          now: now1200,
        },
        1
      );
      assert.equal(plans.length, 1);
      const generatedPlan = plans[0];

      // Immediately at 12:00 -> still feasible
      const okNow = revalidateCuratedPlanFeasibility(
        generatedPlan,
        { countryId: 'serbia', hours: 4, returnDeadlineTime: '15:00', returnDeadlineDateIso: '2026-07-15' },
        now1200
      );
      assert.equal(okNow.feasible, true);

      // At 13:15 with 15:00 deadline (105m left < ~115m outing) -> blocked with exceeds_remaining_time
      const now1315 = new Date('2026-07-15T11:15:00Z'); // 13:15 Belgrade
      const timeExceeded = revalidateCuratedPlanFeasibility(
        generatedPlan,
        { countryId: 'serbia', hours: 4, returnDeadlineTime: '15:00', returnDeadlineDateIso: '2026-07-15' },
        now1315
      );
      assert.equal(timeExceeded.feasible, false);
      assert.equal(timeExceeded.reason, 'exceeds_remaining_time');

      // At 13:15 with 16:00 deadline (165m left >= ~115m outing, but venue closes at 14:30 before 90m visit ends) -> blocked with closed_or_closing
      const closedLater = revalidateCuratedPlanFeasibility(
        generatedPlan,
        { countryId: 'serbia', hours: 4, returnDeadlineTime: '16:00', returnDeadlineDateIso: '2026-07-15' },
        now1315
      );
      assert.equal(closedLater.feasible, false);
      assert.equal(closedLater.reason, 'closed_or_closing');

      // At 14:05 with 15:00 deadline (55m left < 60m minimum window) -> blocked with too_soon
      const now1405 = new Date('2026-07-15T12:05:00Z');
      const expiredLater = revalidateCuratedPlanFeasibility(
        generatedPlan,
        { countryId: 'serbia', hours: 4, returnDeadlineTime: '15:00', returnDeadlineDateIso: '2026-07-15' },
        now1405
      );
      assert.equal(expiredLater.feasible, false);
      assert.equal(expiredLater.reason, 'too_soon');

      // Verify TimeBoxedPlanComposer wires visibilitychange, focus, expiry setTimeout, AND pre-save / pre-tailor blocks
      const composerSrc = fs.readFileSync(
        path.resolve('src/components/TimeBoxedPlanComposer.tsx'),
        'utf8'
      );
      assert.ok(composerSrc.includes("addEventListener('visibilitychange', handleRevalidate)"));
      assert.ok(composerSrc.includes("addEventListener('focus', handleRevalidate)"));
      assert.ok(composerSrc.includes('window.clearTimeout(timerId)'));
      const verifyBlock =
        composerSrc.match(/const verifyPlanBeforeAction[\s\S]*?const handlePrimarySaveAction/)?.[0] || '';
      assert.ok(
        verifyBlock.includes('revalidateCuratedPlanFeasibility'),
        'verifyPlanBeforeAction must call revalidateCuratedPlanFeasibility'
      );
      const saveBlock =
        composerSrc.match(/const handlePrimarySaveAction[\s\S]*?const handleTailorAction/)?.[0] || '';
      assert.ok(
        saveBlock.includes('if (!verifyPlanBeforeAction(plan))'),
        'handlePrimarySaveAction must gate onSavePlan behind verifyPlanBeforeAction'
      );
      const tailorBlock =
        composerSrc.match(/const handleTailorAction[\s\S]*?const sheetPortal/)?.[0] || '';
      assert.ok(
        tailorBlock.includes('if (!verifyPlanBeforeAction(plan))'),
        'handleTailorAction must gate onAskLocalToTailor behind verifyPlanBeforeAction'
      );
    }
  );

  await runAsyncTest(
    'D4. Gate 3C.1 preservation: country-scoped budgetMode in localStorage remains completely independent of session-scoped returnDeadline',
    async () => {
      const mockSession = createMemoryStorage();
      const origWindow = (globalThis as Record<string, unknown>).window;
      (globalThis as Record<string, unknown>).window = { sessionStorage: mockSession };

      try {
        const now1200 = new Date('2026-07-15T10:00:00Z');
        const mod1 = await loadFreshComposerModule('d4_gate3c1_preserve_1');
        mod1.commitCountryBudgetMode('croatia', 'strict');
        mod1.commitCountryReturnDeadline('croatia', '15:30', now1200);

        // Clearing sessionStorage (simulating new browser session) clears returnDeadline to Flexible
        // while preserving Gate 3C.1 country-scoped Strict budgetMode in localStorage!
        mockSession.clear();
        const mod2 = await loadFreshComposerModule('d4_gate3c1_preserve_2');
        assert.equal(mod2.resolveCountryBudgetMode('croatia'), 'strict', 'Gate 3C.1 Strict budgetMode must survive new session');
        assert.equal(mod2.readSessionReturnDeadline('croatia', now1200), null, 'Return deadline resets cleanly to Flexible in new session');

        // Cleanup
        safeStorage.removeItem(mod2.getBudgetModeStorageKey('croatia'));
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
      }
    }
  );

  // Confirm destination clock under current process TZ (supports running under TZ=America/Los_Angeles / Asia/Tokyo)
  await runAsyncTest('G3. Destination-local deadline math is invariant under foreign device timezones', async () => {
    const instant = new Date('2026-07-15T10:00:00Z'); // 12:00 Europe/Belgrade, regardless of process.env.TZ
    const parts = getDestinationNowParts('serbia', instant);
    assert.equal(parts.hour, 12);
    assert.equal(parts.minute, 0);
    const evalRes = validateReturnDeadline('15:00', 'serbia', instant);
    assert.equal(evalRes.isValid, true);
    assert.equal(evalRes.remainingMinutes, 180);
    assert.equal(evalRes.nowTimeLabel, '12:00');
  });

  // =========================================================================
  // H. GATE 3D.1 TARGETED REGRESSION TESTS (FINDINGS 1 - 6)
  // =========================================================================

  await runAsyncTest(
    'H1. Optional stop compatibility: fits, exceeds, or unknown additional travel time under Strict Return vs Flexible',
    async () => {
      const hubCoords = PLAN_START_HUBS.city_center.coords;
      const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 Belgrade
      const closeRec = makeRec({
        id: 'h1-stop',
        title: 'Kosančićev Venac Heritage Walk',
        duration: '60 min',
        recommendedVisitDuration: 60,
        coordinates: { lat: hubCoords.lat + 0.001, lng: hubCoords.lng + 0.001 },
      });

      const strictPlans = generateTimeBoxedPlans(
        [closeRec],
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'city_center',
          mobility: 'no_car',
          language: 'en',
          returnDeadlineTime: '14:00', // 120m remaining
          now: now1200,
        },
        1
      );
      assert.equal(strictPlans.length, 1);
      const strictPlan = strictPlans[0];
      assert.equal(strictPlan.timing?.mode, 'strict_return');
      const remainingSlack =
        (strictPlan.timing?.availableMinutes ?? 0) - (strictPlan.timing?.completeOutingMinutes ?? 0);
      assert.ok(remainingSlack >= 15, `Expected >=15m remaining slack, got ${remainingSlack}`);

      // Fits: duration + confirmed additional travel <= remainingSlack
      assert.equal(
        canOptionalStopFitStrictReturn(strictPlan, {
          durationMins: remainingSlack - 5,
          additionalTravelMins: 5,
        }),
        true,
        'Optional stop with confirmed duration + travel fitting exact remaining slack must be allowed'
      );

      // Exceeds by 1 min: rejected
      assert.equal(
        canOptionalStopFitStrictReturn(strictPlan, {
          durationMins: remainingSlack - 4,
          additionalTravelMins: 5,
        }),
        false,
        'Optional stop exceeding remaining Strict Return time by 1m must be suppressed'
      );

      // Unknown / missing additional travel time: rejected conservatively in Strict Return
      assert.equal(
        canOptionalStopFitStrictReturn(strictPlan, { durationMins: 20, additionalTravelMins: undefined }),
        false,
        'Optional stop with unknown additional travel time must be suppressed in Strict Return'
      );
      assert.equal(
        canOptionalStopFitStrictReturn(strictPlan, { durationMins: 20, additionalTravelMins: null }),
        false,
        'Optional stop with null additional travel time must be suppressed in Strict Return'
      );

      // Flexible mode preserves existing standalone Made-in-Country optional stop behavior
      const flexPlans = generateTimeBoxedPlans(
        [closeRec],
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'city_center',
          mobility: 'no_car',
          language: 'en',
          now: now1200,
        },
        1
      );
      assert.equal(flexPlans.length, 1);
      assert.equal(
        canOptionalStopFitStrictReturn(flexPlans[0], { durationMins: 35, additionalTravelMins: undefined }),
        true,
        'Flexible mode must preserve existing optional stop compatibility'
      );
    }
  );

  await runAsyncTest(
    'H2. Structured time incompatibility (incl. 23:39) vs unverified descriptive prose (San Giovanni editorial limitation)',
    async () => {
      const kotorHub = PLAN_START_HUBS.kotor_old_town.coords;
      // 23:39 Europe/Podgorica (CEST = UTC+2) on Wed 2026-07-15
      const lateNight2339 = new Date('2026-07-15T21:39:00Z');
      assert.equal(formatDestinationClockTime(lateNight2339.getTime(), 'montenegro'), '23:39');
      // 07:30 Europe/Podgorica on Wed 2026-07-15
      const morning0730 = new Date('2026-07-15T05:30:00Z');
      assert.equal(formatDestinationClockTime(morning0730.getTime(), 'montenegro'), '07:30');

      // 1. Structured opening_hours 06:30-08:30 -> excluded at 23:39 even in Flexible mode!
      const structuredDawn = makeRec({
        id: 'h2-structured-dawn',
        countryCode: 'ME',
        title: 'Structured Dawn Trail',
        duration: '2 hours',
        recommendedVisitDuration: 120,
        coordinates: { lat: kotorHub.lat + 0.001, lng: kotorHub.lng + 0.001 },
        practicalInfo: { opening_hours: 'Daily: 06:30–08:30' },
      });

      // 2. Structured opening_hours 10:00-18:00 -> excluded at 23:39, eligible at 07:30 in Flexible mode, excluded at 07:30 in Strict Return
      const structuredMuseum = makeRec({
        id: 'h2-structured-museum',
        countryCode: 'ME',
        title: 'Structured Kotor Maritime Museum',
        duration: '90 min',
        recommendedVisitDuration: 90,
        coordinates: { lat: kotorHub.lat + 0.001, lng: kotorHub.lng + 0.001 },
        practicalInfo: { opening_hours: 'Daily: 10:00–18:00' },
      });

      // 3. Unverified recommendation mirroring me-boka-02 (descriptive bestTimeToVisit ONLY, no practicalInfo.opening_hours)
      const sanGiovanniEditorial = makeRec({
        id: 'h2-san-giovanni-unverified',
        countryCode: 'ME',
        title: 'San Giovanni Fortress Dawn Ascent',
        duration: '2.5 hours',
        recommendedVisitDuration: 150,
        bestTimeToVisitEn: '06:30–08:30 before summer sun hits the stone wall',
        coordinates: { lat: 42.4239, lng: 18.7746 },
      });

      // At 23:39 Flexible: structured daytime/dawn venues MUST be excluded; unverified prose-only item is NOT keyword-excluded
      const latePlans = generateTimeBoxedPlans(
        [structuredDawn, structuredMuseum, sanGiovanniEditorial],
        {
          countryId: 'montenegro',
          hours: 4,
          startHubId: 'kotor_old_town',
          mobility: 'no_car',
          language: 'en',
          now: lateNight2339,
        },
        3
      );
      const lateIds = latePlans.flatMap((p) => p.stops.map((s) => s.id));
      assert.ok(!lateIds.includes('h2-structured-dawn'), 'Structured 06:30–08:30 venue must be excluded at 23:39');
      assert.ok(!lateIds.includes('h2-structured-museum'), 'Structured 10:00–18:00 venue must be excluded at 23:39');
      assert.ok(
        lateIds.includes('h2-san-giovanni-unverified'),
        'Descriptive bestTimeToVisit must NOT be scraped as authoritative opening_hours (editorial limitation)'
      );
      assert.equal(
        evaluateOpeningHoursForVisit(sanGiovanniEditorial, 'montenegro', lateNight2339.getTime(), 150, 'flexible_today')
          .classification,
        'unverified'
      );

      // At 07:30 Flexible: museum opening at 10:00 is still compatible for today
      const morningFlex = generateTimeBoxedPlans(
        [structuredMuseum],
        {
          countryId: 'montenegro',
          hours: 4,
          startHubId: 'kotor_old_town',
          mobility: 'no_car',
          language: 'en',
          now: morning0730,
        },
        1
      );
      assert.equal(morningFlex.length, 1, 'Structured 10:00–18:00 museum remains eligible at 07:30 in Flexible mode');

      // At 07:30 Strict Return (be back by 10:30): departing now arrives ~07:33 before 10:00 opening -> excluded!
      const morningStrict = generateTimeBoxedPlans(
        [structuredMuseum],
        {
          countryId: 'montenegro',
          hours: 4,
          startHubId: 'kotor_old_town',
          mobility: 'no_car',
          language: 'en',
          returnDeadlineTime: '10:30',
          now: morning0730,
        },
        1
      );
      assert.equal(morningStrict.length, 0, 'Structured 10:00–18:00 museum must be excluded at 07:30 under Strict Return');
    }
  );

  await runAsyncTest(
    'H3. Walking-only contingency buffer is identically 15 min with or without car, preserving motor calculations',
    async () => {
      // Unit check: walking-only always 15m regardless of car availability
      const walkNoCar = calculateContingencyBuffer('no_car', 0.8, true);
      const walkWithCar = calculateContingencyBuffer('with_car', 0.8, true);
      assert.equal(walkNoCar.bufferMins, 15);
      assert.equal(walkWithCar.bufferMins, 15);
      assert.equal(walkNoCar.bufferBasis, 'walk');
      assert.equal(walkWithCar.bufferBasis, 'walk');

      // Motor calculations preserved unchanged
      assert.equal(calculateContingencyBuffer('no_car', 8, false).bufferMins, 15);
      assert.equal(calculateContingencyBuffer('no_car', 18, false).bufferMins, 20);
      assert.equal(calculateContingencyBuffer('with_car', 8, false).bufferMins, 10);
      assert.equal(calculateContingencyBuffer('with_car', 18, false).bufferMins, 15);

      // End-to-end plan engine check for walking-distance outing under Strict Return
      const hub = PLAN_START_HUBS.city_center.coords;
      const now1200 = new Date('2026-07-15T10:00:00Z');
      const walkRec = makeRec({
        id: 'h3-walk-stop',
        title: 'Republic Square Walking Gallery',
        duration: '60 min',
        recommendedVisitDuration: 60,
        coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.001 },
      });

      const noCarPlans = generateTimeBoxedPlans(
        [walkRec],
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'city_center',
          mobility: 'no_car',
          language: 'en',
          returnDeadlineTime: '15:00',
          now: now1200,
        },
        1
      );
      const withCarPlans = generateTimeBoxedPlans(
        [walkRec],
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'city_center',
          mobility: 'with_car',
          language: 'en',
          returnDeadlineTime: '15:00',
          now: now1200,
        },
        1
      );
      assert.equal(noCarPlans.length, 1);
      assert.equal(withCarPlans.length, 1);
      assert.equal(noCarPlans[0].timing?.bufferBasis, 'walk');
      assert.equal(withCarPlans[0].timing?.bufferBasis, 'walk');
      assert.equal(noCarPlans[0].timing?.contingencyBufferMinutes, 15);
      assert.equal(withCarPlans[0].timing?.contingencyBufferMinutes, 15);
      assert.equal(
        noCarPlans[0].timing?.completeOutingMinutes,
        withCarPlans[0].timing?.completeOutingMinutes,
        'Walking-only Strict Return outing duration must be identical with or without car'
      );
    }
  );

  await runAsyncTest(
    'H4. Destination clock synchronization across minute boundaries with zero continuous polling',
    async () => {
      // Minute boundary check: 14:00:59 -> 14:01:00 Europe/Belgrade (UTC+2)
      const t1400 = new Date('2026-07-15T12:00:59Z');
      const t1401 = new Date('2026-07-15T12:01:00Z');
      const eval1400 = validateReturnDeadline('14:30', 'serbia', t1400);
      const eval1401 = validateReturnDeadline('14:30', 'serbia', t1401);
      assert.equal(eval1400.nowTimeLabel, '14:00');
      assert.equal(eval1401.nowTimeLabel, '14:01');
      assert.equal(eval1400.reason, 'too_soon');
      assert.equal(eval1401.reason, 'too_soon');

      // Verify TimeBoxedPlanComposer updates setRevalidationNow(freshNow) BEFORE validation early returns
      // and uses zero setInterval polling
      const composerSrc = fs.readFileSync(
        path.resolve('src/components/TimeBoxedPlanComposer.tsx'),
        'utf8'
      );
      assert.ok(!composerSrc.includes('setInterval'), 'Composer must NOT use continuous setInterval polling');

      const applyBlock =
        composerSrc.match(/const applyFilterSheet = useCallback\([\s\S]*?const switchToPreferredBudgetMode/)?.[0] ||
        '';
      const setNowIdx = applyBlock.indexOf('setRevalidationNow(freshNow)');
      const commitIdx = applyBlock.indexOf('commitCountryReturnDeadline(');
      assert.ok(
        setNowIdx > 0 && commitIdx > setNowIdx,
        'applyFilterSheet must call setRevalidationNow(freshNow) BEFORE validation/early-return so displayed clock matches error message'
      );
    }
  );

  await runAsyncTest(
    'H5. Empty deadline validation: cleared time input rejects commit, preserves committed preferences, and requires explicit Flexible selection',
    async () => {
      const mockSession = createMemoryStorage();
      const origWindow = (globalThis as Record<string, unknown>).window;
      (globalThis as Record<string, unknown>).window = { sessionStorage: mockSession };

      try {
        const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 Belgrade
        const mod = await loadFreshComposerModule('h5_empty_deadline_validation');

        // Visitor commits valid 15:30 deadline + Strict budget
        const initial = mod.commitCountryReturnDeadline('serbia', '15:30', now1200);
        assert.equal(initial.ok, true);
        mod.commitCountryBudgetMode('serbia', 'strict');

        // Clearing the time field ('' or whitespace) while Select time is active MUST FAIL and NOT silently switch to Flexible!
        for (const emptyInput of ['', '   ']) {
          const emptyRes = mod.commitCountryReturnDeadline('serbia', emptyInput, now1200);
          assert.equal(emptyRes.ok, false, `Empty deadline "${emptyInput}" must be rejected`);
          assert.equal(emptyRes.evaluation?.reason, 'invalid_format');
          assert.deepEqual(
            mod.readSessionReturnDeadline('serbia', now1200),
            { time: '15:30', dateIso: '2026-07-15' },
            'Rejected empty deadline must preserve previously committed 15:30 deadline'
          );
          assert.equal(
            mod.resolveCountryBudgetMode('serbia'),
            'strict',
            'Rejected empty deadline must preserve previously committed Strict budget mode'
          );
        }

        // Only explicit null (selecting Flexible / clicking Use Flexible time) clears the deadline
        const explicitFlexible = mod.commitCountryReturnDeadline('serbia', null, now1200);
        assert.equal(explicitFlexible.ok, true);
        assert.equal(explicitFlexible.record, null);
        assert.equal(mod.readSessionReturnDeadline('serbia', now1200), null);

        // Cleanup
        safeStorage.removeItem(mod.getBudgetModeStorageKey('serbia'));
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
      }
    }
  );

  await runAsyncTest(
    'H6. Late-night deadline availability: 22:59 last valid, 23:00/23:37 unavailable (never suggests 23:30), 00:00 resets, 4 countries x 7 languages',
    async () => {
      const mockSession = createMemoryStorage();
      const origWindow = (globalThis as Record<string, unknown>).window;
      (globalThis as Record<string, unknown>).window = { sessionStorage: mockSession };

      try {
        // 1. 22:59:00 Europe/Belgrade (UTC+2) -> 23:59 is EXACTLY 60m away (last valid same-day deadline)
        const at225900 = new Date('2026-07-15T20:59:00Z');
        const avail225900 = getSameDayReturnDeadlineAvailability('serbia', at225900);
        assert.equal(avail225900.nowTimeLabel, '22:59');
        assert.equal(avail225900.hasValidSameDayDeadline, true);
        assert.equal(avail225900.latestValidDeadlineTime, '23:59');
        assert.equal(avail225900.suggestedDeadlineTime, '23:59');
        assert.equal(validateReturnDeadline(avail225900.suggestedDeadlineTime!, 'serbia', at225900).isValid, true);

        // 2. 22:59:01 -> 59m 59s remaining -> floor = 59m < 60m -> NO valid same-day deadline
        const at225901 = new Date('2026-07-15T20:59:01Z');
        const avail225901 = getSameDayReturnDeadlineAvailability('serbia', at225901);
        assert.equal(avail225901.hasValidSameDayDeadline, false);
        assert.equal(avail225901.suggestedDeadlineTime, null);

        // 3. 23:00:00 and 23:37:00 across ALL 4 countries -> NEVER suggests 23:30 or any past/invalid time
        const at2300 = new Date('2026-07-15T21:00:00Z');
        const at2337 = new Date('2026-07-15T21:37:00Z');
        for (const cid of ['serbia', 'montenegro', 'croatia', 'hungary'] as CountryId[]) {
          const a2300 = getSameDayReturnDeadlineAvailability(cid, at2300);
          const a2337 = getSameDayReturnDeadlineAvailability(cid, at2337);
          assert.equal(a2300.hasValidSameDayDeadline, false, `23:00 must have no valid same-day deadline in ${cid}`);
          assert.equal(a2300.suggestedDeadlineTime, null);
          assert.equal(a2337.hasValidSameDayDeadline, false, `23:37 must have no valid same-day deadline in ${cid}`);
          assert.equal(a2337.suggestedDeadlineTime, null);
        }

        // 4. 22:45:00 -> 23:30 is only 45m away (invalid!), so suggestion must jump to a VALID time (23:45), NOT 23:30!
        const at2245 = new Date('2026-07-15T20:45:00Z');
        const avail2245 = getSameDayReturnDeadlineAvailability('serbia', at2245);
        assert.equal(avail2245.hasValidSameDayDeadline, true);
        assert.equal(avail2245.suggestedDeadlineTime, '23:45');
        assert.equal(validateReturnDeadline(avail2245.suggestedDeadlineTime!, 'serbia', at2245).isValid, true);

        // 5. Midnight 00:00:00 next day -> valid same-day deadlines resume cleanly (02:00 suggested)
        const atMidnight = new Date('2026-07-15T22:00:00Z'); // 2026-07-16 00:00 CEST
        const availMidnight = getSameDayReturnDeadlineAvailability('serbia', atMidnight);
        assert.equal(availMidnight.destinationIsoDate, '2026-07-16');
        assert.equal(availMidnight.nowTimeLabel, '00:00');
        assert.equal(availMidnight.hasValidSameDayDeadline, true);
        assert.equal(availMidnight.suggestedDeadlineTime, '02:00');
        assert.equal(validateReturnDeadline(availMidnight.suggestedDeadlineTime!, 'serbia', atMidnight).isValid, true);

        // 6. Existing same-day expired deadline at 23:37 preserves expired safeguard (never silently reverts to Flexible)
        const mod = await loadFreshComposerModule('h6_late_night_expired');
        const earlier1200 = new Date('2026-07-15T10:00:00Z');
        mod.commitCountryReturnDeadline('serbia', '16:00', earlier1200);
        assert.equal(mod.getSuggestedDefaultDeadlineTime('serbia', at2337), null);

        const nearbyRec = makeRec({
          id: 'h6-nearby',
          title: 'Belgrade Waterfront Promenade',
          duration: '60 min',
          recommendedVisitDuration: 60,
          coordinates: PLAN_START_HUBS.new_belgrade.coords,
        });
        const expiredLateHtml = renderToStaticMarkup(
          React.createElement(mod.TimeBoxedPlanComposer, {
            allRecommendations: [nearbyRec],
            scheduledItemIds: new Set<string>(),
            language: 'en',
            selectedCountryId: 'serbia',
            budget: 150,
            now: at2337,
            onSavePlan: () => true,
            onAskLocalToTailor: () => {},
          })
        );
        assert.ok(expiredLateHtml.includes('Your 16:00 return time has passed'));
        assert.ok(expiredLateHtml.includes('Use Flexible time'));
        assert.ok(!expiredLateHtml.includes('Belgrade Waterfront Promenade'));

        // 7. Midnight rollover clears yesterday's expired deadline to Flexible cleanly
        assert.equal(mod.readSessionReturnDeadline('serbia', atMidnight), null);

        // 8. Translation parity for planner_return_deadline_unavailable_today across all 7 languages
        for (const lang of ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const) {
          const dict = TRANSLATIONS[lang] as Record<string, string>;
          assert.ok(
            typeof dict.planner_return_deadline_unavailable_today === 'string' &&
              dict.planner_return_deadline_unavailable_today.trim().length > 0,
            `Missing planner_return_deadline_unavailable_today for ${lang}`
          );
        }
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
      }
    }
  );

  console.log(`All ${passed} Phase 1 Gate 3D + 3D.1 realistic duration & optional return deadline tests passed!`);
}

await runGate3DLifecycleTests();
