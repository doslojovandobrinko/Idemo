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
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia/index';
import { TRANSLATIONS } from '../data/translations';
import { getRankedRecommendations, type UserPreferences } from '../lib/recommendationEngine';
import {
  PLAN_START_HUBS,
  type TimeBoxedPlanRequest,
  buildPlannerPreferenceSignature,
  evaluatePlannerEmptyStateAlternatives,
  generateTimeBoxedPlans,
  getPlanStartHubsForCountry,
  isWeatherTransitionMaterialForStops,
  resolveStableTimeBoxedPlans,
} from '../lib/timeBoxedPlanEngine';

// Register minimal CSS stub so TimeBoxedPlanComposer imports cleanly under Node tsx
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function load(url, context, nextLoad) {
        if (url.endsWith('.css')) {
          return { format: 'module', shortCircuit: true, source: 'export default {};' };
        }
        return nextLoad(url, context);
      }
    `)
);

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

async function runAsyncTest(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

function makeRec(overrides: Partial<Recommendation> & { id: string; title: string }): Recommendation {
  return {
    id: overrides.id,
    title: overrides.title,
    category: overrides.category ?? 'History',
    location: overrides.location ?? 'Belgrade',
    shortDescription: overrides.shortDescription ?? 'Editorial local experience.',
    longDescription: overrides.longDescription ?? 'Curated heritage venue.',
    image: overrides.image ?? '/placeholder.jpg',
    duration: overrides.duration ?? '90 min',
    recommendedVisitDuration: overrides.recommendedVisitDuration ?? 90,
    estimatedCost: overrides.estimatedCost ?? '€20',
    coordinates: overrides.coordinates ?? PLAN_START_HUBS.new_belgrade.coords,
    energy: overrides.energy ?? 4,
    urbanity: overrides.urbanity ?? 7,
    luxury: overrides.luxury ?? 5,
    weatherDependency: overrides.weatherDependency ?? 2,
    badge: overrides.badge ?? 'gold',
    travelTime: overrides.travelTime ?? '15 min',
    travelTimeMinutes: overrides.travelTimeMinutes ?? 15,
    preferredTransport: overrides.preferredTransport ?? 'walk',
    countryCode: overrides.countryCode,
    practicalInfo: overrides.practicalInfo,
  };
}

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

async function loadFreshComposerModule(tag: string) {
  return await import(`../components/TimeBoxedPlanComposer.tsx?gate3e=${tag}_${Date.now()}`);
}

// =========================================================================
// 1 & 2. NAVIGATION STABILITY (PLANNER -> DETAILS -> PLANNER & HOME/EXPLORE)
// =========================================================================

runTest('1. Planner -> Details -> Planner retains identical ordered proposals without reshuffling', () => {
  const now1050 = new Date('2026-07-15T08:50:00Z'); // 10:50 CEST
  const req: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 4,
    startHubId: 'new_belgrade',
    mobility: 'no_car',
    language: 'en',
    budget: 100,
    budgetMode: 'preferred',
    currentWeather: 'Sunny',
    now: now1050,
  };

  // Initial Planner visit
  const first = resolveStableTimeBoxedPlans(INITIAL_RECOMMENDATIONS, req, null, { maxPlans: 3 });
  assert.equal(first.usedSnapshot, false);
  assert.ok(first.plans.length >= 2, 'Expected multiple plans from Serbia catalogue');
  assert.ok(first.snapshot, 'Expected minimal proposal snapshot');

  // Verify snapshot stores ONLY minimal identifiers & ranking context (zero duplicated Recommendation objects)
  const serialized = JSON.stringify(first.snapshot);
  assert.ok(!serialized.includes('shortDescription'), 'Snapshot must never duplicate Recommendation objects');
  assert.ok(!serialized.includes('coordinates'), 'Snapshot must never store GPS/coordinates');
  assert.equal(first.snapshot.rankingHour, 10);
  assert.equal(first.snapshot.rankingWeather, 'Sunny');

  // Return from Details 4 minutes later (same preferences)
  const returnNow = new Date('2026-07-15T08:54:00Z'); // 10:54 CEST
  const second = resolveStableTimeBoxedPlans(
    INITIAL_RECOMMENDATIONS,
    { ...req, now: returnNow },
    first.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(second.usedSnapshot, true, 'Returning from Details must reuse session snapshot');
  assert.equal(second.invalidatedCount, 0);
  assert.deepEqual(
    second.plans.map((p) => p.id),
    first.plans.map((p) => p.id),
    'Ordered proposals must remain identical after Details round-trip'
  );
  assert.deepEqual(
    second.plans.map((p) => p.stops.map((s) => s.id)),
    first.plans.map((p) => p.stops.map((s) => s.id))
  );
});

// =========================================================================
// 3. CROSSING AN HOURLY SCORING BOUNDARY PRESERVES VALID PROPOSALS
// =========================================================================

runTest('3. Crossing an hourly scoring boundary (10:58 -> 11:05, 16:55 -> 17:10) preserves valid proposals', () => {
  const hub = PLAN_START_HUBS.city_center.coords;
  // Construct indoor + outdoor viewpoints that score differently before vs after 11:00 (sunrise vs midday heat)
  const outdoorViewpoint = makeRec({
    id: 'h3-outdoor-viewpoint',
    title: 'Kalemegdan Fortress Viewpoint',
    category: 'History',
    weatherDependency: 8,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€10',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 },
  });
  const indoorMuseum = makeRec({
    id: 'h3-indoor-museum',
    title: 'Belgrade City Heritage Hall',
    category: 'History',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€10',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 },
  });
  const catalog = [outdoorViewpoint, indoorMuseum];

  const t1058 = new Date('2026-07-15T08:58:00Z'); // 10:58 CEST (hour 10: outdoor viewpoint +25 sunrise boost)
  const t1105 = new Date('2026-07-15T09:05:00Z'); // 11:05 CEST (hour 11: indoor +20, outdoor -15 midday heat)

  // Verify raw un-frozen generation WOULD flip order across 10:58 -> 11:05
  const baseReq: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 80,
    budgetMode: 'preferred',
    currentWeather: 'Cloudy',
  };
  const raw1058 = generateTimeBoxedPlans(catalog, { ...baseReq, now: t1058 }, 2);
  const raw1105 = generateTimeBoxedPlans(catalog, { ...baseReq, now: t1105 }, 2);
  assert.notEqual(
    raw1058[0].stops[0].id,
    raw1105[0].stops[0].id,
    'Fixture must demonstrate a genuine hourly scoring boundary flip without stability'
  );

  // With Gate 3E frozen rankingHour, crossing 10:58 -> 11:05 preserves active valid order
  const first = resolveStableTimeBoxedPlans(catalog, { ...baseReq, now: t1058 }, null, { maxPlans: 2 });
  const afterBoundary = resolveStableTimeBoxedPlans(
    catalog,
    { ...baseReq, now: t1105 },
    first.snapshot,
    { maxPlans: 2 }
  );
  assert.equal(afterBoundary.usedSnapshot, true);
  assert.equal(afterBoundary.snapshot?.rankingHour, 10, 'Frozen destination-local ranking hour must be retained');
  assert.deepEqual(
    afterBoundary.plans.map((p) => p.stops[0].id),
    first.plans.map((p) => p.stops[0].id),
    'Crossing an hourly scoring boundary must preserve valid proposal ordering'
  );
});

// =========================================================================
// 4. NON-MATERIAL ASYNC UPDATES PRESERVE ORDER; MATERIAL WEATHER INVALIDATES OUTDOOR
// =========================================================================

runTest('4. Non-material async catalogue refresh & Sunny<->Cloudy preserve order; Rainy invalidates outdoor only', () => {
  const hub = PLAN_START_HUBS.city_center.coords;
  const outdoorStop = makeRec({
    id: 'w4-outdoor',
    title: 'Riverfront Sunset Kayak',
    category: 'Nature',
    weatherDependency: 9,
    duration: '75 min',
    recommendedVisitDuration: 75,
    estimatedCost: '€25',
    coordinates: { lat: hub.lat + 0.003, lng: hub.lng + 0.002 },
  });
  const indoorStop1 = makeRec({
    id: 'w4-indoor-1',
    title: 'National Printmaking Gallery',
    category: 'History',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.001 },
  });
  const indoorStop2 = makeRec({
    id: 'w4-indoor-2',
    title: 'Belgrade Artisan Salon',
    category: 'Gastronomy',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€20',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.003 },
  });
  const now1200 = new Date('2026-07-15T10:00:00Z');
  const req: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 80,
    budgetMode: 'preferred',
    currentWeather: 'Sunny',
    now: now1200,
  };

  const initial = resolveStableTimeBoxedPlans([outdoorStop, indoorStop1, indoorStop2], req, null, { maxPlans: 3 });
  assert.equal(initial.plans.length, 3);
  const initialIds = initial.plans.map((p) => p.stops[0].id);

  // Non-material async catalogue refresh (reordered array + minor copy refinement) + Cloudy weather
  const refreshedCatalog = [
    { ...indoorStop2, shortDescription: 'Updated calm editorial summary.' },
    { ...indoorStop1 },
    { ...outdoorStop },
  ];
  const afterNonMaterial = resolveStableTimeBoxedPlans(
    refreshedCatalog,
    { ...req, currentWeather: 'Cloudy' },
    initial.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(afterNonMaterial.usedSnapshot, true);
  assert.equal(afterNonMaterial.invalidatedCount, 0);
  assert.deepEqual(
    afterNonMaterial.plans.map((p) => p.stops[0].id),
    initialIds,
    'Non-material catalogue refresh and Sunny->Cloudy transition must preserve exact ordering'
  );

  // Material inclement weather (Sunny -> Rainy): outdoor stop invalidated, indoor stops preserved in relative order
  assert.equal(isWeatherTransitionMaterialForStops([outdoorStop], 'Sunny', 'Rainy'), true);
  assert.equal(isWeatherTransitionMaterialForStops([indoorStop1], 'Sunny', 'Rainy'), false);

  const indoorReplacement = makeRec({
    id: 'w4-indoor-3',
    title: 'Historic Wine Cellar Tasting',
    category: 'Gastronomy',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€20',
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.002 },
  });
  const afterRain = resolveStableTimeBoxedPlans(
    [outdoorStop, indoorStop1, indoorStop2, indoorReplacement],
    { ...req, currentWeather: 'Rainy' },
    afterNonMaterial.snapshot,
    { maxPlans: 3 }
  );
  assert.ok(afterRain.invalidatedCount >= 1, 'Rainy transition must invalidate outdoor proposal');
  const expectedPreservedIndoorOrder = initialIds.filter((id) => id !== 'w4-outdoor');
  assert.deepEqual(
    afterRain.plans.slice(0, expectedPreservedIndoorOrder.length).map((p) => p.stops[0].id),
    expectedPreservedIndoorOrder,
    'Unaffected indoor proposals must stay in their exact relative order'
  );
});

// =========================================================================
// 5. WITHDRAWAL OF ONE RECOMMENDATION REMOVES AFFECTED PROPOSALS ONLY
// =========================================================================

runTest('5. Withdrawing one recommendation removes affected proposals only and preserves unaffected relative order', () => {
  const hub = PLAN_START_HUBS.city_center.coords;
  const r1 = makeRec({ id: 'w5-1', title: 'Salon Alpha', category: 'History', estimatedCost: '€15', duration: '60 min', recommendedVisitDuration: 60, coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 }, badge: 'platinum' });
  const r2 = makeRec({ id: 'w5-2', title: 'Salon Beta', category: 'History', estimatedCost: '€15', duration: '60 min', recommendedVisitDuration: 60, coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 }, badge: 'gold' });
  const r3 = makeRec({ id: 'w5-3', title: 'Salon Gamma', category: 'History', estimatedCost: '€15', duration: '60 min', recommendedVisitDuration: 60, coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 }, badge: 'silver' });
  const r4 = makeRec({ id: 'w5-4', title: 'Salon Delta', category: 'History', estimatedCost: '€15', duration: '60 min', recommendedVisitDuration: 60, coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 }, badge: 'silver' });

  const now1200 = new Date('2026-07-15T10:00:00Z');
  const req: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 80,
    budgetMode: 'preferred',
    currentWeather: 'Sunny',
    now: now1200,
  };

  const initial = resolveStableTimeBoxedPlans([r1, r2, r3, r4], req, null, { maxPlans: 3 });
  assert.equal(initial.plans.length, 3);
  const withdrawnId = initial.plans[1].stops[0].id;
  const preservedOrder = [initial.plans[0].stops[0].id, initial.plans[2].stops[0].id];

  // Withdraw middle recommendation
  const afterWithdraw = resolveStableTimeBoxedPlans(
    [r1, r2, r3, r4].filter((r) => r.id !== withdrawnId),
    req,
    initial.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(afterWithdraw.invalidatedCount, 1);
  assert.ok(!afterWithdraw.plans.some((p) => p.stops.some((s) => s.id === withdrawnId)), 'Withdrawn stop must not appear');
  assert.deepEqual(
    afterWithdraw.plans.slice(0, 2).map((p) => p.stops[0].id),
    preservedOrder,
    'Unaffected proposals #1 and #3 must retain their exact relative order'
  );
  assert.equal(afterWithdraw.plans.length, 3, 'Vacated slot should backfill from remaining eligible catalogue');
});

// =========================================================================
// 6. MATERIAL PRICE, DURATION & OPENING-HOURS CHANGES TRIGGER REVALIDATION
// =========================================================================

runTest('6. Material price, duration, or opening-hours changes invalidate affected proposals while keeping unaffected ones', () => {
  const hub = PLAN_START_HUBS.city_center.coords;
  const s1 = makeRec({
    id: 'm6-1',
    title: 'Studio One',
    category: 'History',
    estimatedCost: '€20',
    duration: '60 min',
    recommendedVisitDuration: 60,
    practicalInfo: { opening_hours: 'Daily: 09:00–19:00' },
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 },
  });
  const s2 = makeRec({
    id: 'm6-2',
    title: 'Studio Two',
    category: 'History',
    estimatedCost: '€20',
    duration: '60 min',
    recommendedVisitDuration: 60,
    practicalInfo: { opening_hours: 'Daily: 09:00–19:00' },
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 },
  });
  const s3 = makeRec({
    id: 'm6-3',
    title: 'Studio Three',
    category: 'History',
    estimatedCost: '€20',
    duration: '60 min',
    recommendedVisitDuration: 60,
    practicalInfo: { opening_hours: 'Daily: 09:00–19:00' },
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 },
  });

  const now1200 = new Date('2026-07-15T10:00:00Z');
  const strictReq: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 50,
    budgetMode: 'strict',
    currentWeather: 'Sunny',
    now: now1200,
  };

  const initial = resolveStableTimeBoxedPlans([s1, s2, s3], strictReq, null, { maxPlans: 3 });
  assert.deepEqual(initial.plans.map((p) => p.stops[0].id), ['m6-1', 'm6-2', 'm6-3']);

  // 6a. Material price jump on m6-1 (€20 -> €150) invalidates m6-1 under Strict €50
  const priceUpdated = resolveStableTimeBoxedPlans(
    [{ ...s1, estimatedCost: '€150' }, s2, s3],
    strictReq,
    initial.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(priceUpdated.invalidatedCount, 1);
  assert.deepEqual(priceUpdated.plans.map((p) => p.stops[0].id), ['m6-2', 'm6-3']);

  // 6b. Material duration jump on m6-2 (60 min -> 5 hours fixed) invalidates m6-2 under 2h window
  const s2Long = { ...s2, duration: '5 hours', recommendedVisitDuration: 300 };
  (s2Long as unknown as Record<string, unknown>).fixedDuration = true;
  const durUpdated = resolveStableTimeBoxedPlans(
    [s1, s2Long, s3],
    strictReq,
    initial.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(durUpdated.invalidatedCount, 1);
  assert.deepEqual(durUpdated.plans.map((p) => p.stops[0].id), ['m6-1', 'm6-3']);

  // 6c. Opening-hours change on m6-3 (now closed by 11:00 when checked at 12:00) invalidates m6-3 only
  const ohUpdated = resolveStableTimeBoxedPlans(
    [s1, s2, { ...s3, practicalInfo: { opening_hours: 'Daily: 07:00–11:00' } }],
    strictReq,
    initial.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(ohUpdated.invalidatedCount, 1);
  assert.deepEqual(ohUpdated.plans.map((p) => p.stops[0].id), ['m6-1', 'm6-2']);
});

// =========================================================================
// 7. EXPIRED DEADLINES & DATE ROLLOVER NEVER RETAIN STALE ELIGIBLE OUTINGS
// =========================================================================

runTest('7. Expired return deadlines and destination-local date rollover immediately invalidate retained outings', () => {
  const hub = PLAN_START_HUBS.new_belgrade.coords;
  const nearby = makeRec({
    id: 'd7-nearby',
    title: 'River Museum',
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.001 },
  });

  const now1200 = new Date('2026-07-15T10:00:00Z'); // 12:00 CEST
  const req1200: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 4,
    startHubId: 'new_belgrade',
    mobility: 'no_car',
    language: 'en',
    budget: 100,
    budgetMode: 'preferred',
    returnDeadlineTime: '15:00',
    returnDeadlineDateIso: '2026-07-15',
    now: now1200,
  };

  const initial = resolveStableTimeBoxedPlans([nearby], req1200, null, { maxPlans: 3 });
  assert.equal(initial.plans.length, 1);

  // Advance clock to 14:20 CEST (<60m before 15:00 -> expired)
  const now1420 = new Date('2026-07-15T12:20:00Z');
  const expired = resolveStableTimeBoxedPlans([nearby], { ...req1200, now: now1420 }, initial.snapshot, { maxPlans: 3 });
  assert.equal(expired.plans.length, 0, 'Expired deadline must never retain previously cached outings');
  assert.equal(expired.snapshot, null);

  // Destination-local date rollover (next day) invalidates snapshot even in Flexible mode
  const flexInitial = resolveStableTimeBoxedPlans(
    [nearby],
    { ...req1200, returnDeadlineTime: null, returnDeadlineDateIso: null },
    null,
    { maxPlans: 3 }
  );
  assert.equal(flexInitial.snapshot?.destinationIsoDate, '2026-07-15');

  const nextDay = new Date('2026-07-16T08:00:00Z'); // 2026-07-16 CEST
  const rolled = resolveStableTimeBoxedPlans(
    [nearby],
    { ...req1200, returnDeadlineTime: null, returnDeadlineDateIso: null, now: nextDay },
    flexInitial.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(rolled.usedSnapshot, false, 'Date rollover must invalidate yesterday snapshot');
  assert.equal(rolled.snapshot?.destinationIsoDate, '2026-07-16');
});

// =========================================================================
// 8. COUNTRY SWITCHING PREVENTS ALL CROSS-COUNTRY CONTAMINATION
// =========================================================================

runTest('8. Country switching prevents all cross-country snapshot or recommendation contamination', () => {
  const rsRec = makeRec({
    id: 'c8-rs',
    title: 'Belgrade Citadel Walk',
    countryCode: 'RS',
    coordinates: PLAN_START_HUBS.new_belgrade.coords,
  });
  const hrRec = makeRec({
    id: 'c8-hr',
    title: 'Zagreb Upper Town Museum',
    countryCode: 'HR',
    coordinates: PLAN_START_HUBS.zagreb_ban_jelacic.coords,
  });
  const now1200 = new Date('2026-07-15T10:00:00Z');

  const rsRes = resolveStableTimeBoxedPlans(
    [rsRec, hrRec],
    { countryId: 'serbia', hours: 4, startHubId: 'new_belgrade', mobility: 'no_car', language: 'en', now: now1200 },
    null,
    { maxPlans: 3 }
  );
  assert.deepEqual(rsRes.plans.map((p) => p.stops[0].id), ['c8-rs']);

  // Passing Serbia snapshot into Croatia request MUST NOT reuse Serbia snapshot or return RS recs
  const hrRes = resolveStableTimeBoxedPlans(
    [rsRec, hrRec],
    { countryId: 'croatia', hours: 4, startHubId: 'zagreb_ban_jelacic', mobility: 'no_car', language: 'en', now: now1200 },
    rsRes.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(hrRes.usedSnapshot, false, 'Wrong-country snapshot must never be reused');
  assert.deepEqual(hrRes.plans.map((p) => p.stops[0].id), ['c8-hr']);
});

// =========================================================================
// 9. EXPLICIT REFRESH WORKS WITHOUT RESETTING CONSTRAINTS
// =========================================================================

runTest('9. Explicit refresh updates ranking clock/weather without resetting constraints or forcing fake churn', () => {
  const hub = PLAN_START_HUBS.city_center.coords;
  const rA = makeRec({
    id: 'r9-a',
    title: 'Kalemegdan Fortress Viewpoint',
    category: 'History',
    weatherDependency: 8,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 },
  });
  const rB = makeRec({
    id: 'r9-b',
    title: 'Belgrade City Heritage Hall',
    category: 'History',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 },
  });

  const t1058 = new Date('2026-07-15T08:58:00Z'); // 10:58 CEST
  const t1105 = new Date('2026-07-15T09:05:00Z'); // 11:05 CEST
  const req: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 50,
    budgetMode: 'strict',
    returnDeadlineTime: '15:30',
    returnDeadlineDateIso: '2026-07-15',
    currentWeather: 'Sunny',
    now: t1058,
  };

  const initial = resolveStableTimeBoxedPlans([rA, rB], req, null, { maxPlans: 2 });
  assert.equal(initial.snapshot?.rankingHour, 10);

  // Explicit refresh at SAME time & weather does NOT artificially force different results
  const sameTimeRefresh = resolveStableTimeBoxedPlans([rA, rB], req, initial.snapshot, {
    maxPlans: 2,
    forceRefresh: true,
  });
  assert.equal(sameTimeRefresh.usedSnapshot, false);
  assert.deepEqual(
    sameTimeRefresh.plans.map((p) => p.stops[0].id),
    initial.plans.map((p) => p.stops[0].id),
    'Explicit refresh must not force artificially different results when same results remain optimal'
  );

  // Explicit refresh after 11:05 adopts fresh rankingHour (11) while keeping Strict budget & Strict Return intact
  const laterRefresh = resolveStableTimeBoxedPlans(
    [rA, rB],
    { ...req, now: t1105 },
    initial.snapshot,
    { maxPlans: 2, forceRefresh: true }
  );
  assert.equal(laterRefresh.snapshot?.rankingHour, 11);
  assert.equal(laterRefresh.plans[0].timing?.mode, 'strict_return');
  assert.equal(laterRefresh.plans[0].timing?.returnDeadlineTime, '15:30');
  assert.equal(laterRefresh.plans[0].budgetEvaluation?.qualifiesForStrict, true);
});

// =========================================================================
// 10. ACTIONABLE EMPTY STATES — ONLY GENUINELY VIABLE ALTERNATIVES
// =========================================================================

runTest('10. Empty-state alternatives are genuinely viable and never misattribute geographic/time limits to budget', () => {
  const now1200 = new Date('2026-07-15T10:00:00Z');

  // Case 10A: 2-hour outing from a remote hub / event venue (EXPO 2027) with Strict €30.
  // Nearby stop is ~32 min away one-way (> 24 min maxOneWay for 2h no_car), so NEITHER Strict nor Preferred works in 2h!
  // Extending to 4h unlocks the outing even while keeping Strict €30? Wait: check with €80 strict so taxi+venue fits 4h.
  const expoCoords = PLAN_START_HUBS.expo_2027.coords;
  const mediumDistanceStop = makeRec({
    id: 'e10-remote-stop',
    title: 'Danube Riverside Museum',
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    // ~16 km from EXPO (~28-35m taxi, impossible in 2h no_car where maxOneWay=24m, viable in 4h where maxOneWay=38m)
    coordinates: { lat: expoCoords.lat + 0.11, lng: expoCoords.lng + 0.12 },
  });

  const remoteStrict2hReq: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'expo_2027',
    mobility: 'no_car',
    language: 'en',
    budget: 90,
    budgetMode: 'strict',
    currentWeather: 'Sunny',
    now: now1200,
  };
  assert.equal(generateTimeBoxedPlans([mediumDistanceStop], remoteStrict2hReq, 3).length, 0);

  const eval10A = evaluatePlannerEmptyStateAlternatives([mediumDistanceStop], remoteStrict2hReq);
  assert.equal(
    eval10A.canSwitchToPreferred,
    false,
    'Must NOT attribute 2h geographic/distance empty state to budget when Preferred also returns 0'
  );
  assert.equal(eval10A.nextViableHours, 4, 'Must identify 4h as the smallest viable time window');
  assert.equal(eval10A.primaryConstraint, 'time_window');
  // Verify the offered 4h alternative genuinely yields valid outings!
  assert.ok(
    generateTimeBoxedPlans([mediumDistanceStop], { ...remoteStrict2hReq, hours: 4 }, 3).length >= 1,
    'Offered next viable time window must actually produce valid results'
  );
  // Verify short-circuiting stopped after 4h (1 preferred probe + 1 window probe = 2, did NOT probe 6h or 8h!)
  assert.equal(eval10A.probeCount, 2, 'Empty-state probing must stop once next viable window is established');

  // Case 10B: Strict €50 budget blocks a €110 local stop that DOES fit in 4h Preferred -> blames budget honestly
  const zagrebHub = PLAN_START_HUBS.zagreb_ban_jelacic.coords;
  const priceyLocal = makeRec({
    id: 'e10-pricey',
    title: 'Zagreb Fine Tasting Room',
    countryCode: 'HR',
    duration: '90 min',
    recommendedVisitDuration: 90,
    estimatedCost: '€110',
    coordinates: { lat: zagrebHub.lat + 0.002, lng: zagrebHub.lng + 0.002 },
  });
  const strictBudgetReq: TimeBoxedPlanRequest = {
    countryId: 'croatia',
    hours: 4,
    startHubId: 'zagreb_ban_jelacic',
    mobility: 'no_car',
    language: 'en',
    budget: 50,
    budgetMode: 'strict',
    now: now1200,
  };
  assert.equal(generateTimeBoxedPlans([priceyLocal], strictBudgetReq, 3).length, 0);
  const eval10B = evaluatePlannerEmptyStateAlternatives([priceyLocal], strictBudgetReq);
  assert.equal(eval10B.primaryConstraint, 'budget_strict');
  assert.equal(eval10B.canSwitchToPreferred, true);
  assert.equal(eval10B.nextViableHours, null, 'Longer window cannot fix a Strict €50 constraint on a €110 venue');
  assert.ok(
    generateTimeBoxedPlans([priceyLocal], { ...strictBudgetReq, budgetMode: 'preferred' }, 3).length >= 1
  );

  // Case 10C: Strict Return deadline is the sole blocker -> offers Clear deadline (verified!)
  const longWalk = makeRec({
    id: 'e10-long',
    title: 'Upper Town Guided Walk',
    countryCode: 'HR',
    duration: '150 min',
    recommendedVisitDuration: 150,
    estimatedCost: '€20',
    coordinates: { lat: zagrebHub.lat + 0.002, lng: zagrebHub.lng + 0.002 },
  });
  (longWalk as unknown as Record<string, unknown>).fixedDuration = true;
  const tightDeadlineReq: TimeBoxedPlanRequest = {
    countryId: 'croatia',
    hours: 4,
    startHubId: 'zagreb_ban_jelacic',
    mobility: 'no_car',
    language: 'en',
    budget: 100,
    budgetMode: 'preferred',
    returnDeadlineTime: '13:30', // 90m left from 12:00 CEST
    returnDeadlineDateIso: '2026-07-15',
    now: now1200,
  };
  assert.equal(generateTimeBoxedPlans([longWalk], tightDeadlineReq, 3).length, 0);
  const eval10C = evaluatePlannerEmptyStateAlternatives([longWalk], tightDeadlineReq);
  assert.equal(eval10C.primaryConstraint, 'return_deadline');
  assert.equal(eval10C.canClearDeadline, true);
  assert.ok(
    generateTimeBoxedPlans(
      [longWalk],
      { ...tightDeadlineReq, returnDeadlineTime: null, returnDeadlineDateIso: null },
      3
    ).length >= 1
  );
});

// =========================================================================
// 11. DETERMINISTIC ORDERING WITH REORDERED CATALOGUE INPUT
// =========================================================================

runTest('11. Reordered catalogue input produces identical deterministic ranking & planner proposals', () => {
  const hub = PLAN_START_HUBS.new_belgrade.coords;
  // Create tied-score items with identical attributes except ID
  const tiedCatalog: Recommendation[] = [
    makeRec({ id: 'tie-03', title: 'Gallery C', coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 } }),
    makeRec({ id: 'tie-01', title: 'Gallery A', coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 } }),
    makeRec({ id: 'tie-04', title: 'Gallery D', coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 } }),
    makeRec({ id: 'tie-02', title: 'Gallery B', coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 } }),
  ];
  const reversedTied = [...tiedCatalog].reverse();

  const prefs: UserPreferences = {
    budget: 120,
    time: 6,
    days: '1-2',
    timeOfDay: 'Any',
    selectedCategories: ['History'],
    currentWeather: 'Sunny',
    currentDayOfWeek: 'Wednesday',
    currentTimeMinutes: 720,
    isCustomOrbit: true,
    orbitX: 0.4,
    orbitY: 0.6,
  };
  assert.deepEqual(
    getRankedRecommendations(tiedCatalog, prefs).map((r) => r.id),
    getRankedRecommendations(reversedTied, prefs).map((r) => r.id),
    'getRankedRecommendations must be invariant to catalogue order on ties'
  );
  assert.deepEqual(
    getRankedRecommendations(tiedCatalog, prefs).map((r) => r.id),
    ['tie-01', 'tie-02', 'tie-03', 'tie-04']
  );

  // Full 207-item Serbia catalogue vs reversed & interleaved permutations
  const fullNormal = INITIAL_RECOMMENDATIONS;
  const fullReversed = [...INITIAL_RECOMMENDATIONS].reverse();
  const fullInterleaved = [
    ...INITIAL_RECOMMENDATIONS.filter((_, i) => i % 2 === 1),
    ...INITIAL_RECOMMENDATIONS.filter((_, i) => i % 2 === 0),
  ];

  const now1200 = new Date('2026-07-15T10:00:00Z');
  const planReq: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 4,
    startHubId: 'new_belgrade',
    mobility: 'no_car',
    language: 'en',
    budget: 100,
    budgetMode: 'preferred',
    currentWeather: 'Sunny',
    now: now1200,
  };

  const pNormal = generateTimeBoxedPlans(fullNormal, planReq, 3).map((p) => p.id);
  const pReversed = generateTimeBoxedPlans(fullReversed, planReq, 3).map((p) => p.id);
  const pInterleaved = generateTimeBoxedPlans(fullInterleaved, planReq, 3).map((p) => p.id);
  assert.deepEqual(pNormal, pReversed, 'generateTimeBoxedPlans must be identical for reversed catalogue');
  assert.deepEqual(pNormal, pInterleaved, 'generateTimeBoxedPlans must be identical for interleaved catalogue');

  const rNormal = getRankedRecommendations(fullNormal, prefs).map((r) => r.id);
  const rReversed = getRankedRecommendations(fullReversed, prefs).map((r) => r.id);
  assert.deepEqual(rNormal, rReversed, 'getRankedRecommendations must be identical on full reversed catalogue');
});

// =========================================================================
// 12 & 13. EVENT HUB ENABLED/DISABLED & OFFLINE CACHED-CATALOGUE OPERATION
// =========================================================================

runTest('12 & 13. Event hub enabled/disabled scenarios and offline cached-catalogue determinism', () => {
  const now1200 = new Date('2026-07-15T10:00:00Z');
  const reqEnabled: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 4,
    startHubId: 'expo_2027',
    mobility: 'no_car',
    language: 'en',
    budget: 120,
    budgetMode: 'preferred',
    currentWeather: 'Sunny',
    now: now1200,
  };
  const reqDisabled: TimeBoxedPlanRequest = {
    ...reqEnabled,
    hubAvailability: { disabledHubIds: ['expo_2027'] },
  };

  // Preference signatures must differ when hubAvailability disables the active event hub
  assert.notEqual(
    buildPlannerPreferenceSignature(reqEnabled),
    buildPlannerPreferenceSignature(reqDisabled)
  );
  assert.ok(!getPlanStartHubsForCountry('serbia', { disabledHubIds: ['expo_2027'] }).some((h) => h.id === 'expo_2027'));

  // Offline cached catalogue (deep JSON clone simulating IndexedDB/cache load, zero network calls)
  const offlineCachedCatalog: Recommendation[] = JSON.parse(JSON.stringify(INITIAL_RECOMMENDATIONS));
  const enabledRes = resolveStableTimeBoxedPlans(offlineCachedCatalog, reqEnabled, null, { maxPlans: 3 });
  assert.ok(enabledRes.plans.length >= 1, 'Enabled event hub must produce valid outings offline');

  const disabledRes = resolveStableTimeBoxedPlans(offlineCachedCatalog, reqDisabled, enabledRes.snapshot, { maxPlans: 3 });
  assert.equal(disabledRes.usedSnapshot, false, 'Disabling event hub must cleanly invalidate old event-hub snapshot');
  assert.ok(disabledRes.plans.length >= 1, 'Disabled event hub must fall back cleanly to active default hub');
  assert.notEqual(disabledRes.plans[0].startHubLabel, 'EXPO 2027');
});

// =========================================================================
// 2, 10, 14. SSR INTEGRATION, NAVIGATION STATE, 4 COUNTRIES x 7 LANGUAGES
// =========================================================================

async function runComposerIntegrationTests() {
  await runAsyncTest(
    '2, 10 & 14. Composer session state (Home/Explore return), Refresh ideas, Personal Request empty state, 4 countries x 7 languages',
    async () => {
      const languages = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;
      const requiredKeys = [
        'planner_refresh_ideas',
        'planner_empty_time_window',
        'planner_empty_try_window',
        'planner_empty_combined',
        'planner_empty_personal_request',
      ];

      for (const lang of languages) {
        const dict = TRANSLATIONS[lang] as Record<string, string>;
        for (const key of requiredKeys) {
          assert.ok(
            typeof dict[key] === 'string' && dict[key].trim().length > 0,
            `Missing Gate 3E translation key "${key}" for locale "${lang}"`
          );
        }
      }

      const mockSession = createMemoryStorage();
      const origWindow = (globalThis as Record<string, unknown>).window;
      (globalThis as Record<string, unknown>).window = { sessionStorage: mockSession };

      try {
        const mod = await loadFreshComposerModule('gate3e_ssr');
        const now1200 = new Date('2026-07-15T10:00:00Z');

        // 4 countries render cleanly with discreet localized Refresh ideas button
        const countrySamples: Array<{ countryId: CountryId; hubId: keyof typeof PLAN_START_HUBS; lang: (typeof languages)[number] }> = [
          { countryId: 'serbia', hubId: 'new_belgrade', lang: 'en' },
          { countryId: 'montenegro', hubId: 'kotor_old_town', lang: 'sr' },
          { countryId: 'croatia', hubId: 'zagreb_ban_jelacic', lang: 'de' },
          { countryId: 'hungary', hubId: 'budapest_deak', lang: 'hu' },
        ];

        for (const sample of countrySamples) {
          mod.resetCountryProposalSnapshot(sample.countryId);
          const hub = PLAN_START_HUBS[sample.hubId];
          const rec = makeRec({
            id: `c14-${sample.countryId}`,
            title: `Heritage Walk ${sample.countryId}`,
            duration: '60 min',
            recommendedVisitDuration: 60,
            estimatedCost: '€20',
            coordinates: { lat: hub.coords.lat + 0.002, lng: hub.coords.lng + 0.002 },
          });

          const html = renderToStaticMarkup(
            React.createElement(mod.TimeBoxedPlanComposer, {
              allRecommendations: [rec],
              scheduledItemIds: new Set<string>(),
              language: sample.lang,
              selectedCountryId: sample.countryId,
              budget: 100,
              now: now1200,
              onSavePlan: () => true,
              onAskLocalToTailor: () => {},
            })
          );
          assert.ok(html.includes('timeboxed-refresh-ideas-btn'), `Refresh ideas button missing for ${sample.countryId}`);
          assert.ok(
            html.includes((TRANSLATIONS[sample.lang] as Record<string, string>).planner_refresh_ideas),
            `Localized Refresh ideas copy missing for ${sample.lang}`
          );
        }

        // Simulate Home/Explore unmount & remount with stored session snapshot preserved
        const stableRes = resolveStableTimeBoxedPlans(
          INITIAL_RECOMMENDATIONS,
          {
            countryId: 'serbia',
            hours: 4,
            startHubId: 'new_belgrade',
            mobility: 'no_car',
            language: 'en',
            budget: 100,
            budgetMode: 'preferred',
            currentWeather: 'Sunny',
            now: now1200,
          },
          null,
          { maxPlans: 3 }
        );
        mod.setCountryProposalSnapshot('serbia', stableRes.snapshot);
        assert.deepEqual(mod.getCountryProposalSnapshot('serbia'), stableRes.snapshot);

        // Verify mounted composer uses the preserved session snapshot across remount even at 11:05/Cloudy
        const laterCloudyHtml = renderToStaticMarkup(
          React.createElement(mod.TimeBoxedPlanComposer, {
            allRecommendations: INITIAL_RECOMMENDATIONS,
            scheduledItemIds: new Set<string>(),
            language: 'en',
            selectedCountryId: 'serbia',
            budget: 100,
            currentWeather: 'Cloudy',
            now: new Date('2026-07-15T11:05:00Z'),
            onSavePlan: () => true,
            onAskLocalToTailor: () => {},
          })
        );
        const expectedEscapedTitle = stableRes.plans[0].editorialTitle.replace(/&/g, '&amp;');
        assert.ok(
          laterCloudyHtml.includes(expectedEscapedTitle),
          'Remounting Planner after Home/Explore navigation must preserve top proposal'
        );

        // Empty-state SSR: Personal Request button appears ONLY when personalRequestsEnabled=true
        const farStop = makeRec({
          id: 'e14-far',
          title: 'Distant Mountain Sanctuary',
          countryCode: 'HR',
          duration: '120 min',
          recommendedVisitDuration: 120,
          estimatedCost: '€200',
          coordinates: { lat: PLAN_START_HUBS.dubrovnik_old_town.coords.lat, lng: PLAN_START_HUBS.dubrovnik_old_town.coords.lng },
        });
        mod.commitCountryBudgetMode('croatia', 'strict');
        const emptyNoPr = renderToStaticMarkup(
          React.createElement(mod.TimeBoxedPlanComposer, {
            allRecommendations: [farStop],
            scheduledItemIds: new Set<string>(),
            language: 'en',
            selectedCountryId: 'croatia',
            budget: 40,
            personalRequestsEnabled: false,
            onOpenPersonalRequest: () => {},
            now: now1200,
            onSavePlan: () => true,
            onAskLocalToTailor: () => {},
          })
        );
        assert.ok(emptyNoPr.includes('timeboxed-empty-state'));
        assert.ok(!emptyNoPr.includes('timeboxed-empty-switch-preferred-btn'), 'Must not show Switch to Preferred when unreachable geographically');
        assert.ok(!emptyNoPr.includes('timeboxed-empty-personal-request-btn'), 'Must not show Personal Request when disabled');

        const emptyWithPr = renderToStaticMarkup(
          React.createElement(mod.TimeBoxedPlanComposer, {
            allRecommendations: [farStop],
            scheduledItemIds: new Set<string>(),
            language: 'en',
            selectedCountryId: 'croatia',
            budget: 40,
            personalRequestsEnabled: true,
            onOpenPersonalRequest: () => {},
            now: now1200,
            onSavePlan: () => true,
            onAskLocalToTailor: () => {},
          })
        );
        assert.ok(emptyWithPr.includes('timeboxed-empty-personal-request-btn'), 'Must offer Personal Request entry point when enabled');

        // Verify App.tsx memoizes prefs & rankedRecommendations and wires personalRequestsEnabled into TimeBoxedPlanComposer
        const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
        assert.ok(
          appSrc.includes('const rankedRecommendations = useMemo(') &&
            appSrc.includes('getRankedRecommendations(userFacingRecommendations, prefs)'),
          'App.tsx must memoize rankedRecommendations with complete dependencies'
        );
        assert.ok(
          appSrc.includes('personalRequestsEnabled={personalRequestsEnabled}') &&
            appSrc.includes('onOpenPersonalRequest={onOpenPersonalRequest}'),
          'App.tsx must forward Personal Request props to TimeBoxedPlanComposer'
        );
      } finally {
        (globalThis as Record<string, unknown>).window = origWindow;
      }
    }
  );
}

// =========================================================================
// GATE 3E.1 — TARGETED WEATHER INVALIDATION CORRECTION TESTS
// =========================================================================

runTest('15. Gate 3E.1: Controlled reproduction (Sunny -> Rainy & Snowy) prevents invalidated outdoor stop re-entry, preserves indoor order, and prefers fewer valid proposals', () => {
  const hub = PLAN_START_HUBS.city_center.coords;
  const indoorB = makeRec({
    id: 'g3e1-indoor-B',
    title: 'National Museum Gallery',
    category: 'History',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    badge: 'platinum',
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 },
  });
  const indoorC = makeRec({
    id: 'g3e1-indoor-C',
    title: 'Belgrade Artisan Salon',
    category: 'Gastronomy',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€18',
    badge: 'gold',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.001 },
  });
  const outdoorA = makeRec({
    id: 'g3e1-outdoor-A',
    title: 'Kalemegdan Sunset Riverfront Walk',
    category: 'Nature',
    weatherDependency: 9,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€10',
    badge: 'silver',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 },
  });
  const outdoorD = makeRec({
    id: 'g3e1-outdoor-D',
    title: 'Danube Open-Air Kayak Trail',
    category: 'Nature',
    weatherDependency: 9,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    badge: 'silver',
    coordinates: { lat: hub.lat + 0.003, lng: hub.lng + 0.002 },
  });

  const now1200 = new Date('2026-07-15T10:00:00Z');
  const reqSunny: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 80,
    budgetMode: 'preferred',
    currentWeather: 'Sunny',
    now: now1200,
  };

  for (const inclement of ['Rainy', 'Snowy'] as const) {
    // 1) Controlled 3-item catalog: [B, C, A] -> after Rainy/Snowy must become [B, C] (never [B, C, A])
    const before = resolveStableTimeBoxedPlans([outdoorA, indoorB, indoorC], reqSunny, null, { maxPlans: 3 });
    const beforeIds = before.plans.map((p) => p.stops[0].id);
    assert.equal(beforeIds.length, 3, `Initial Sunny set must include all 3 stops (${inclement} test)`);
    assert.ok(beforeIds.includes('g3e1-outdoor-A'), 'Initial Sunny set must include outdoor stop A');
    const expectedIndoorOrder = beforeIds.filter((id) => id !== 'g3e1-outdoor-A');
    assert.equal(expectedIndoorOrder.length, 2);

    const afterInclement = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      before.snapshot,
      { maxPlans: 3 }
    );
    assert.equal(afterInclement.invalidatedCount, 1, `Sunny -> ${inclement} must invalidate outdoor stop A`);
    assert.deepEqual(
      afterInclement.plans.map((p) => p.stops[0].id),
      expectedIndoorOrder,
      `After Sunny -> ${inclement}, invalidated outdoor stop A must NOT reappear and unaffected indoor order must hold`
    );

    // 2) Repeated navigation while inclement persists must keep [B, C] and never backfill A
    const afterReturn = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      afterInclement.snapshot,
      { maxPlans: 3 }
    );
    assert.equal(afterReturn.usedSnapshot, true);
    assert.equal(afterReturn.invalidatedCount, 0);
    assert.deepEqual(
      afterReturn.plans.map((p) => p.stops[0].id),
      expectedIndoorOrder,
      `Repeated navigation while ${inclement} must not re-introduce invalidated outdoor stop A`
    );

    // 3) Another unsuitable outdoor stop D in pool must NOT enter as an invalid replacement
    const withExtraOutdoor = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC, outdoorD],
      { ...reqSunny, currentWeather: inclement },
      afterReturn.snapshot,
      { maxPlans: 3 }
    );
    assert.deepEqual(
      withExtraOutdoor.plans.map((p) => p.stops[0].id),
      expectedIndoorOrder,
      `Must prefer 2 valid indoor proposals over replacing with unsuitable outdoor stop D during ${inclement}`
    );

    // 4) Explicit refresh while inclement persists must NOT re-introduce A or D
    const afterRefreshWhileInclement = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC, outdoorD],
      { ...reqSunny, currentWeather: inclement },
      afterInclement.snapshot,
      { maxPlans: 3, forceRefresh: true }
    );
    assert.equal(afterRefreshWhileInclement.usedSnapshot, false);
    assert.equal(
      afterRefreshWhileInclement.plans.some((p) => p.stops[0].id === 'g3e1-outdoor-A' || p.stops[0].id === 'g3e1-outdoor-D'),
      false,
      `Explicit refresh while ${inclement} remains active must not re-introduce restricted outdoor stops`
    );
    assert.equal(afterRefreshWhileInclement.plans.length, 2);

    // 4b) Immediate explicit refresh directly on Sunny -> inclement transition must also exclude A
    const immediateRefreshOnTransition = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      before.snapshot,
      { maxPlans: 3, forceRefresh: true }
    );
    assert.equal(
      immediateRefreshOnTransition.plans.some((p) => p.stops[0].id === 'g3e1-outdoor-A'),
      false,
      `Immediate explicit refresh on Sunny -> ${inclement} must not re-introduce outdoor stop A`
    );

    // 5) When weather clears (Rainy -> Sunny or Snowy -> Cloudy), eligibility for A is restored
    const clearWeather = inclement === 'Rainy' ? ('Sunny' as const) : ('Cloudy' as const);
    const afterWeatherClears = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: clearWeather },
      afterRefreshWhileInclement.snapshot,
      { maxPlans: 3 }
    );
    assert.equal(
      afterWeatherClears.plans.length,
      3,
      `When ${inclement} clears to ${clearWeather}, outdoor stop A eligibility must be restored`
    );
    assert.ok(
      afterWeatherClears.plans.some((p) => p.stops[0].id === 'g3e1-outdoor-A'),
      `Outdoor stop A must be eligible again once ${inclement} clears to ${clearWeather}`
    );
    assert.equal(afterWeatherClears.snapshot?.weatherRestrictedStopIds, undefined);

    // 5b) Subsequent return of inclement weather after clearing invalidates A again cleanly
    const secondInclement = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      afterWeatherClears.snapshot,
      { maxPlans: 3 }
    );
    assert.equal(secondInclement.invalidatedCount, 1);
    assert.equal(
      secondInclement.plans.some((p) => p.stops[0].id === 'g3e1-outdoor-A'),
      false,
      `Returning to ${inclement} after clearing must invalidate outdoor stop A again`
    );
  }
});

runTest('16. Gate 3E.1: All-outdoor insufficient inventory, Kopaonik Snowy exception, no blanket cold-start exclusion, and budget/deadline/country isolation', () => {
  const hub = PLAN_START_HUBS.city_center.coords;
  const outdoorOnly = makeRec({
    id: 'g3e1-only-outdoor',
    title: 'Ada Riverfront Sunset Pier',
    category: 'Nature',
    weatherDependency: 9,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    countryCode: 'RS',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.001 },
  });
  const kopaonikRec = makeRec({
    id: 'g3e1-kopaonik',
    title: 'Kopaonik Alpine Ridge Panorama',
    location: 'Kopaonik',
    category: 'Nature',
    weatherDependency: 9,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€25',
    countryCode: 'RS',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 },
  });
  const indoorCheap = makeRec({
    id: 'g3e1-indoor-cheap',
    title: 'Old Town Tea Salon',
    category: 'Gastronomy',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    countryCode: 'RS',
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 },
  });
  const indoorExpensive = makeRec({
    id: 'g3e1-indoor-expensive',
    title: 'Private Fine Dining Tasting Vault',
    category: 'Gastronomy',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€150',
    countryCode: 'RS',
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.002 },
  });
  const indoorLongDuration = makeRec({
    id: 'g3e1-indoor-long',
    title: 'Full Afternoon Restoration Workshop',
    category: 'History',
    weatherDependency: 2,
    duration: '240 min',
    recommendedVisitDuration: 240,
    estimatedCost: '€20',
    countryCode: 'RS',
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.002 },
  });

  const now1200 = new Date('2026-07-15T10:00:00Z');
  const baseReq: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 80,
    budgetMode: 'preferred',
    currentWeather: 'Sunny',
    now: now1200,
  };

  // A) All-outdoor inventory transitions Sunny -> Rainy => returns 0 plans (not stale outdoor), stays 0 on nav & refresh, restores on Sunny
  const allOutSunny = resolveStableTimeBoxedPlans([outdoorOnly], baseReq, null, { maxPlans: 3 });
  assert.equal(allOutSunny.plans.length, 1);
  const allOutRainy = resolveStableTimeBoxedPlans(
    [outdoorOnly],
    { ...baseReq, currentWeather: 'Rainy' },
    allOutSunny.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(allOutRainy.invalidatedCount, 1);
  assert.equal(allOutRainy.plans.length, 0, 'Must prefer 0 valid proposals over re-introducing invalidated outdoor stop');
  const allOutRainyNav = resolveStableTimeBoxedPlans(
    [outdoorOnly],
    { ...baseReq, currentWeather: 'Rainy' },
    allOutRainy.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(allOutRainyNav.plans.length, 0, 'Repeated navigation while Rainy must keep 0 proposals');
  const allOutRainyRefresh = resolveStableTimeBoxedPlans(
    [outdoorOnly],
    { ...baseReq, currentWeather: 'Rainy' },
    allOutRainyNav.snapshot,
    { maxPlans: 3, forceRefresh: true }
  );
  assert.equal(allOutRainyRefresh.plans.length, 0, 'Explicit refresh while Rainy must keep 0 proposals');
  const allOutRestored = resolveStableTimeBoxedPlans(
    [outdoorOnly],
    { ...baseReq, currentWeather: 'Sunny' },
    allOutRainyRefresh.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(allOutRestored.plans.length, 1, 'Clearing back to Sunny must restore outdoor stop eligibility');

  // B) No blanket outdoor exclusion on cold start during Rainy (no prior snapshot)
  const coldRainy = resolveStableTimeBoxedPlans(
    [outdoorOnly],
    { ...baseReq, currentWeather: 'Rainy' },
    null,
    { maxPlans: 3 }
  );
  assert.equal(coldRainy.plans.length, 1, 'Cold start during Rainy must NOT apply a blanket outdoor exclusion');

  // C) Existing Kopaonik Snowy exception preserved: Sunny -> Snowy keeps Kopaonik; Sunny -> Rainy invalidates it; Rainy -> Snowy restores it
  const kopSunny = resolveStableTimeBoxedPlans([kopaonikRec], baseReq, null, { maxPlans: 3 });
  const kopSnowy = resolveStableTimeBoxedPlans(
    [kopaonikRec],
    { ...baseReq, currentWeather: 'Snowy' },
    kopSunny.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(kopSnowy.invalidatedCount, 0);
  assert.equal(kopSnowy.plans.length, 1, 'Kopaonik remains suitable during Snowy conditions');
  const kopRainy = resolveStableTimeBoxedPlans(
    [kopaonikRec],
    { ...baseReq, currentWeather: 'Rainy' },
    kopSunny.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(kopRainy.invalidatedCount, 1);
  assert.equal(kopRainy.plans.length, 0, 'Kopaonik is invalidated during Rainy and cannot re-enter');
  const kopRainyToSnowy = resolveStableTimeBoxedPlans(
    [kopaonikRec],
    { ...baseReq, currentWeather: 'Snowy' },
    kopRainy.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(kopRainyToSnowy.plans.length, 1, 'Kopaonik eligibility is restored when Rainy shifts to Snowy');

  // D) Strict budget + Strict Return deadline remain strictly enforced during weather invalidation backfill
  const strictReq: TimeBoxedPlanRequest = {
    ...baseReq,
    budget: 40,
    budgetMode: 'strict',
    returnDeadlineTime: '14:00',
    returnDeadlineDateIso: '2026-07-15',
  };
  const strictSunny = resolveStableTimeBoxedPlans(
    [indoorCheap, outdoorOnly, indoorExpensive, indoorLongDuration],
    strictReq,
    null,
    { maxPlans: 3 }
  );
  assert.deepEqual(
    strictSunny.plans.map((p) => p.stops[0].id).sort(),
    ['g3e1-indoor-cheap', 'g3e1-only-outdoor']
  );
  const strictRainy = resolveStableTimeBoxedPlans(
    [indoorCheap, outdoorOnly, indoorExpensive, indoorLongDuration],
    { ...strictReq, currentWeather: 'Rainy' },
    strictSunny.snapshot,
    { maxPlans: 3 }
  );
  assert.deepEqual(
    strictRainy.plans.map((p) => p.stops[0].id),
    ['g3e1-indoor-cheap'],
    'Weather backfill must still enforce Strict budget (exclude €150) and Strict Return deadline (exclude 240 min) and exclude invalidated outdoor stop'
  );

  // E) Country isolation: Serbia Rainy snapshot restriction must never affect Croatia
  const zagrebHub = PLAN_START_HUBS.zagreb_ban_jelacic.coords;
  const croatiaOutdoor = makeRec({
    id: 'g3e1-only-outdoor', // even with an identical ID, country boundary must isolate
    title: 'Zagreb Park Promenade',
    location: 'Zagreb',
    category: 'Nature',
    weatherDependency: 9,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€10',
    countryCode: 'HR',
    coordinates: { lat: zagrebHub.lat + 0.001, lng: zagrebHub.lng + 0.001 },
  });
  const croatiaRes = resolveStableTimeBoxedPlans(
    [croatiaOutdoor],
    {
      ...baseReq,
      countryId: 'croatia',
      startHubId: 'zagreb_ban_jelacic',
      currentWeather: 'Rainy',
    },
    allOutRainy.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(croatiaRes.usedSnapshot, false);
  assert.equal(croatiaRes.plans.length, 1, 'Serbia weather restriction must never leak into Croatia');
});

// =========================================================================
// GATE 3E.2 — WEATHER RESTRICTION CONTINUITY ACROSS TEMPORARY CATALOGUE ABSENCE
// =========================================================================

runTest('17. Gate 3E.2: Temporary catalogue withdrawal & restoration preserves weather restrictions across nav/refresh (Rainy & Snowy) and re-evaluates on return or clearance', () => {
  const hub = PLAN_START_HUBS.city_center.coords;
  const indoorB = makeRec({
    id: 'g3e2-indoor-B',
    title: 'National Museum Gallery',
    category: 'History',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€15',
    badge: 'platinum',
    coordinates: { lat: hub.lat + 0.001, lng: hub.lng + 0.001 },
  });
  const indoorC = makeRec({
    id: 'g3e2-indoor-C',
    title: 'Belgrade Artisan Salon',
    category: 'Gastronomy',
    weatherDependency: 2,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€18',
    badge: 'gold',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.001 },
  });
  const outdoorA = makeRec({
    id: 'g3e2-outdoor-A',
    title: 'Kalemegdan Sunset Riverfront Walk',
    category: 'Nature',
    weatherDependency: 9,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€10',
    badge: 'silver',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 },
  });

  const now1200 = new Date('2026-07-15T10:00:00Z');
  const reqSunny: TimeBoxedPlanRequest = {
    countryId: 'serbia',
    hours: 2,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    budget: 80,
    budgetMode: 'preferred',
    currentWeather: 'Sunny',
    now: now1200,
  };

  for (const inclement of ['Rainy', 'Snowy'] as const) {
    // Step 1: Sunny -> B, C, A
    const sunnyRes = resolveStableTimeBoxedPlans([outdoorA, indoorB, indoorC], reqSunny, null, { maxPlans: 3 });
    const sunnyIds = sunnyRes.plans.map((p) => p.stops[0].id);
    assert.equal(sunnyIds.length, 3);
    assert.ok(sunnyIds.includes('g3e2-outdoor-A'));
    const expectedIndoorOrder = sunnyIds.filter((id) => id !== 'g3e2-outdoor-A');
    assert.equal(expectedIndoorOrder.length, 2);

    // Step 2: Rainy/Snowy -> B, C (A invalidated)
    const inclementRes = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      sunnyRes.snapshot,
      { maxPlans: 3 }
    );
    assert.equal(inclementRes.invalidatedCount, 1);
    assert.deepEqual(inclementRes.plans.map((p) => p.stops[0].id), expectedIndoorOrder);
    assert.deepEqual(inclementRes.snapshot?.weatherRestrictedStopIds, ['g3e2-outdoor-A']);

    // Step 3: Temporarily withdraw A from catalogue while still Rainy/Snowy -> B, C and restriction preserved
    const absentRes = resolveStableTimeBoxedPlans(
      [indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      inclementRes.snapshot,
      { maxPlans: 3 }
    );
    assert.deepEqual(absentRes.plans.map((p) => p.stops[0].id), expectedIndoorOrder);
    assert.deepEqual(
      absentRes.snapshot?.weatherRestrictedStopIds,
      ['g3e2-outdoor-A'],
      `Temporarily absent A must remain tracked under active ${inclement} restriction`
    );

    // Step 3b: Repeated navigation & explicit refresh while A is still absent preserve restriction
    const absentNavRes = resolveStableTimeBoxedPlans(
      [indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      absentRes.snapshot,
      { maxPlans: 3 }
    );
    assert.deepEqual(absentNavRes.plans.map((p) => p.stops[0].id), expectedIndoorOrder);
    assert.deepEqual(absentNavRes.snapshot?.weatherRestrictedStopIds, ['g3e2-outdoor-A']);

    const absentRefreshRes = resolveStableTimeBoxedPlans(
      [indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      absentNavRes.snapshot,
      { maxPlans: 3, forceRefresh: true }
    );
    assert.deepEqual(absentRefreshRes.plans.map((p) => p.stops[0].id), expectedIndoorOrder);
    assert.deepEqual(absentRefreshRes.snapshot?.weatherRestrictedStopIds, ['g3e2-outdoor-A']);

    // Step 4: Restore A to catalogue while still Rainy/Snowy -> MUST stay B, C (never B, C, A)
    const restoredWhileInclement = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      absentRefreshRes.snapshot,
      { maxPlans: 3 }
    );
    assert.deepEqual(
      restoredWhileInclement.plans.map((p) => p.stops[0].id),
      expectedIndoorOrder,
      `Restoring A while still ${inclement} must NOT allow A to re-enter`
    );
    assert.deepEqual(restoredWhileInclement.snapshot?.weatherRestrictedStopIds, ['g3e2-outdoor-A']);

    // Step 4b: Repeated navigation & explicit refresh after A returns while still inclement -> MUST stay B, C
    const postRestoreNav = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      restoredWhileInclement.snapshot,
      { maxPlans: 3 }
    );
    assert.deepEqual(postRestoreNav.plans.map((p) => p.stops[0].id), expectedIndoorOrder);

    const postRestoreRefresh = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      postRestoreNav.snapshot,
      { maxPlans: 3, forceRefresh: true }
    );
    assert.equal(
      postRestoreRefresh.plans.some((p) => p.stops[0].id === 'g3e2-outdoor-A'),
      false,
      `Explicit refresh after A returns under ${inclement} must still exclude A`
    );
    assert.equal(postRestoreRefresh.plans.length, 2);

    // Step 5: Weather clears (Rainy -> Sunny / Snowy -> Cloudy) -> A eligibility genuinely restored
    const clearWeather = inclement === 'Rainy' ? ('Sunny' as const) : ('Cloudy' as const);
    const clearedRes = resolveStableTimeBoxedPlans(
      [outdoorA, indoorB, indoorC],
      { ...reqSunny, currentWeather: clearWeather },
      postRestoreRefresh.snapshot,
      { maxPlans: 3 }
    );
    assert.equal(clearedRes.plans.length, 3);
    assert.ok(
      clearedRes.plans.some((p) => p.stops[0].id === 'g3e2-outdoor-A'),
      `Clearing ${inclement} to ${clearWeather} must restore A eligibility`
    );
    assert.equal(clearedRes.snapshot?.weatherRestrictedStopIds, undefined);

    // Step 5b: Re-evaluation upon return when editorial metadata changes to indoor while still inclement
    const outdoorAReclassifiedIndoor = makeRec({
      ...outdoorA,
      title: 'Belgrade Indoor Heritage Gallery',
      category: 'History',
      weatherDependency: 2,
    });
    const reevaluatedIndoor = resolveStableTimeBoxedPlans(
      [outdoorAReclassifiedIndoor, indoorB, indoorC],
      { ...reqSunny, currentWeather: inclement },
      absentRes.snapshot,
      { maxPlans: 3 }
    );
    assert.equal(
      reevaluatedIndoor.plans.length,
      3,
      `Re-evaluating returned item now suitable indoors under ${inclement} must restore eligibility`
    );
    assert.equal(reevaluatedIndoor.snapshot?.weatherRestrictedStopIds, undefined);
  }

  // Step 6: All-outdoor transient empty catalogue [] continuity under Rainy
  const onlyASunny = resolveStableTimeBoxedPlans([outdoorA], reqSunny, null, { maxPlans: 3 });
  assert.equal(onlyASunny.plans.length, 1);
  const onlyARainy = resolveStableTimeBoxedPlans(
    [outdoorA],
    { ...reqSunny, currentWeather: 'Rainy' },
    onlyASunny.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(onlyARainy.plans.length, 0);
  const transientEmpty = resolveStableTimeBoxedPlans(
    [],
    { ...reqSunny, currentWeather: 'Rainy' },
    onlyARainy.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(transientEmpty.plans.length, 0);
  assert.deepEqual(transientEmpty.snapshot?.weatherRestrictedStopIds, ['g3e2-outdoor-A']);
  const restoredAfterEmpty = resolveStableTimeBoxedPlans(
    [outdoorA],
    { ...reqSunny, currentWeather: 'Rainy' },
    transientEmpty.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(
    restoredAfterEmpty.plans.length,
    0,
    'Restoring A after transient empty catalogue while still Rainy must keep A excluded'
  );
  const clearedAfterEmpty = resolveStableTimeBoxedPlans(
    [outdoorA],
    { ...reqSunny, currentWeather: 'Sunny' },
    restoredAfterEmpty.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(clearedAfterEmpty.plans.length, 1, 'Clearing Rainy -> Sunny restores A after empty catalogue');

  // Step 7: Kopaonik (in-season in January) absent during Rainy -> returns under Snowy -> re-evaluated as suitable and restored
  const winterReq: TimeBoxedPlanRequest = {
    ...reqSunny,
    now: new Date('2026-01-15T10:00:00Z'),
  };
  const kopaonik = makeRec({
    id: 'g3e2-kopaonik',
    title: 'Kopaonik Alpine Ridge Panorama',
    location: 'Kopaonik',
    category: 'Nature',
    weatherDependency: 9,
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€25',
    coordinates: { lat: hub.lat + 0.002, lng: hub.lng + 0.002 },
  });
  const kopSunny = resolveStableTimeBoxedPlans([kopaonik, indoorB], winterReq, null, { maxPlans: 3 });
  assert.equal(kopSunny.plans.length, 2);
  const kopRainy = resolveStableTimeBoxedPlans(
    [kopaonik, indoorB],
    { ...winterReq, currentWeather: 'Rainy' },
    kopSunny.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(kopRainy.plans.length, 1);
  const kopAbsentRainy = resolveStableTimeBoxedPlans(
    [indoorB],
    { ...winterReq, currentWeather: 'Rainy' },
    kopRainy.snapshot,
    { maxPlans: 3 }
  );
  assert.deepEqual(kopAbsentRainy.snapshot?.weatherRestrictedStopIds, ['g3e2-kopaonik']);
  const kopReturnedSnowy = resolveStableTimeBoxedPlans(
    [kopaonik, indoorB],
    { ...winterReq, currentWeather: 'Snowy' },
    kopAbsentRainy.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(kopReturnedSnowy.plans.length, 2, 'Kopaonik returning under Snowy must be re-evaluated as eligible');
  assert.equal(kopReturnedSnowy.snapshot?.weatherRestrictedStopIds, undefined);

  // Step 8: Context boundary (next destination date) does NOT carry absent weather restriction forward
  const nextDay1200 = new Date('2026-07-16T10:00:00Z');
  const nextDayRes = resolveStableTimeBoxedPlans(
    [outdoorA, indoorB, indoorC],
    { ...reqSunny, currentWeather: 'Rainy', now: nextDay1200 },
    onlyARainy.snapshot,
    { maxPlans: 3 }
  );
  assert.equal(nextDayRes.usedSnapshot, false);
  assert.equal(nextDayRes.plans.length, 3, 'Destination date change must not carry prior day weather restriction');
});

runComposerIntegrationTests().then(() => {
  console.log(`\nGate 3E summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
});
