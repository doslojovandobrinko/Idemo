/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  MOOD_BUDGET_MIN,
  MOOD_BUDGET_MAX,
  MOOD_TIME_MIN_HOURS,
  MOOD_TIME_MAX_HOURS,
  MOOD_SNAP_TIMES,
  MOOD_SNAP_ANGLES,
  MOOD_BUDGET_SLIDER_STOPS,
  MOOD_TIME_SLIDER_STOPS,
  budgetToNormalizedRatio,
  normalizedRatioToBudget,
  computeMoodOrbDiameter,
  computeMoodOrbBezelWidth,
  stepMoodBudget,
  timeToNormalizedRatio,
  getSnappedMoodTime,
  computeMoodAngleFromTime,
  computeMoodTimeFromAngle,
  findClosestStopIndex,
  formatMoodDurationCompact,
  formatMoodDurationLabel,
  formatMoodBudgetDisplay,
} from '../lib/moodOrbitRange';
import { deriveArchetype } from '../lib/archetypeHelper';
import { formatAppliedMoodSummary, formatLocalizedHours } from '../components/ExploreMoodOrbitModal';

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`, err);
    failed++;
  }
}

runTest('Constants define €50–€2,000 budget and 2h–240h (10 days) time limits', () => {
  assert.equal(MOOD_BUDGET_MIN, 50);
  assert.equal(MOOD_BUDGET_MAX, 2000);
  assert.equal(MOOD_TIME_MIN_HOURS, 2);
  assert.equal(MOOD_TIME_MAX_HOURS, 240);
  assert.equal(MOOD_SNAP_TIMES.length, MOOD_SNAP_ANGLES.length);
  assert.equal(MOOD_SNAP_TIMES[0], 4);
  assert.equal(MOOD_SNAP_TIMES[MOOD_SNAP_TIMES.length - 1], 240);
  assert.equal(MOOD_BUDGET_SLIDER_STOPS[0], 50);
  assert.equal(MOOD_BUDGET_SLIDER_STOPS[MOOD_BUDGET_SLIDER_STOPS.length - 1], 2000);
  assert.equal(MOOD_TIME_SLIDER_STOPS[0], 2);
  assert.equal(MOOD_TIME_SLIDER_STOPS[MOOD_TIME_SLIDER_STOPS.length - 1], 240);
});

runTest('Orb diameter and bezel stay strictly bounded [54..170] and [6..10] across extreme budgets', () => {
  const sampleBudgets = [-100, 0, 50, 100, 250, 500, 1000, 1500, 2000, 5000, Number.NaN];
  for (const b of sampleBudgets) {
    const d = computeMoodOrbDiameter(b);
    const bezel = computeMoodOrbBezelWidth(b);
    assert.ok(d >= 54 && d <= 170, `Diameter ${d} out of [54, 170] for budget ${b}`);
    assert.ok(bezel >= 6 && bezel <= 10, `Bezel ${bezel} out of [6, 10] for budget ${b}`);
  }
  assert.equal(computeMoodOrbDiameter(50), 54);
  assert.equal(computeMoodOrbDiameter(2000), 170);
  assert.ok(computeMoodOrbDiameter(500) > computeMoodOrbDiameter(100));
  assert.ok(computeMoodOrbDiameter(2000) > computeMoodOrbDiameter(1000));
});

runTest('Budget radial curve preserves fine precision in €50–€500 and reaches €2,000 cleanly', () => {
  assert.equal(normalizedRatioToBudget(0), 50);
  assert.equal(normalizedRatioToBudget(1), 2000);
  const midBudget = normalizedRatioToBudget(0.5);
  assert.ok(midBudget >= 500 && midBudget <= 800, `Expected smooth mid-range budget, got ${midBudget}`);
  // Monotonicity check
  let prev = 0;
  for (let i = 0; i <= 20; i++) {
    const val = normalizedRatioToBudget(i / 20);
    assert.ok(val >= prev, `Non-monotonic budget at ratio ${i / 20}: ${val} < ${prev}`);
    prev = val;
  }
  // Accessibility stepper climbs cleanly from €50 to €2,000 and clamps
  let cursor = 50;
  for (let i = 0; i < 30; i++) cursor = stepMoodBudget(cursor, 'up');
  assert.equal(cursor, 2000);
  for (let i = 0; i < 30; i++) cursor = stepMoodBudget(cursor, 'down');
  assert.equal(cursor, 50);
});

runTest('Time dial detents map 4h..240h (10 days) cleanly around 0°..320°', () => {
  for (let i = 0; i < MOOD_SNAP_TIMES.length; i++) {
    const hours = MOOD_SNAP_TIMES[i];
    const angle = computeMoodAngleFromTime(hours);
    assert.equal(angle, MOOD_SNAP_ANGLES[i]);
    const back = computeMoodTimeFromAngle(angle);
    assert.equal(back.timeValue, hours);
  }
  // Legacy 36h interpolates cleanly between 24h (120°) and 48h (160°)
  assert.equal(computeMoodAngleFromTime(36), 140);
  assert.ok(timeToNormalizedRatio(2) === 0);
  assert.ok(timeToNormalizedRatio(240) === 1);
  assert.equal(getSnappedMoodTime(240), 240);
  assert.equal(findClosestStopIndex(36, MOOD_TIME_SLIDER_STOPS), MOOD_TIME_SLIDER_STOPS.indexOf(36));
});

runTest('Compact and localized duration labels display hours <24h and localized days up to 10 days', () => {
  assert.equal(formatMoodDurationCompact(4, 'en'), '4h');
  assert.equal(formatMoodDurationCompact(24, 'en'), '1d');
  assert.equal(formatMoodDurationCompact(72, 'en'), '3d');
  assert.equal(formatMoodDurationCompact(240, 'en'), '10d');
  assert.equal(formatMoodDurationCompact(240, 'de'), '10T');
  assert.equal(formatMoodDurationCompact(240, 'zh'), '10天');
  assert.equal(formatMoodDurationCompact(240, 'hu'), '10n');

  assert.equal(formatMoodDurationLabel(12, 'en'), '12 hours');
  assert.equal(formatMoodDurationLabel(24, 'en'), '1 day');
  assert.equal(formatMoodDurationLabel(240, 'en'), '10 days');
  assert.equal(formatMoodDurationLabel(36, 'en'), '36 hours');

  assert.equal(formatMoodDurationLabel(24, 'sr'), '1 dan');
  assert.equal(formatMoodDurationLabel(48, 'sr'), '2 dana');
  assert.equal(formatMoodDurationLabel(240, 'sr'), '10 dana');

  assert.equal(formatMoodDurationLabel(24, 'ru'), '1 день');
  assert.equal(formatMoodDurationLabel(72, 'ru'), '3 дня');
  assert.equal(formatMoodDurationLabel(240, 'ru'), '10 дней');

  assert.equal(formatMoodDurationLabel(240, 'es'), '10 días');
  assert.equal(formatMoodDurationLabel(240, 'de'), '10 Tage');
  assert.equal(formatMoodDurationLabel(240, 'hu'), '10 nap');
  assert.equal(formatMoodDurationLabel(240, 'zh'), '10 天');

  assert.equal(formatLocalizedHours(240, 'en'), '10 days');
  assert.equal(formatMoodBudgetDisplay(2000, 'en'), '€2,000');
  assert.equal(formatMoodBudgetDisplay(2000, 'sr'), '2,000 €');
});

runTest('Archetype derivation and Explore summary remain accurate at €2,000 and 10 days', () => {
  assert.equal(deriveArchetype(0.92, 0.92, 2000, 240, []).id, 'active_naturalist');
  assert.equal(deriveArchetype(0.08, 0.92, 2000, 240, []).id, 'wellness_escapist');
  assert.equal(deriveArchetype(0.92, 0.08, 2000, 240, []).id, 'cultural_strategist');
  assert.equal(deriveArchetype(0.08, 0.08, 2000, 240, []).id, 'culinary_explorer');

  const summary = formatAppliedMoodSummary({
    orbitX: 0.15,
    orbitY: 0.85,
    time: 240,
    budget: 2000,
    hasAppliedMoodOrbit: true,
    language: 'en',
    translations: {},
  });
  assert.equal(summary.moodLabel, 'Hedonist · Nature');
  assert.equal(summary.timeBudgetLabel, '10 days · €2,000');
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
