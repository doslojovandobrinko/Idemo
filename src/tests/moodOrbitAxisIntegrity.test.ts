/**
 * Regression & Axis Integrity Test Suite for IDEMO Mood Orbit
 *
 * Verifies:
 * 1. Nature-quadrant archetypes never contain contradictory Urban/City labels in any language.
 * 2. All 4 Mood Orbit extremes + center resolve to the exact intended archetype even under adversarial budget/time/category inputs.
 * 3. Hard X/Y axis-pole guards prevent Urban archetypes from ever leaking into the Nature half (y >= 0.56) and vice versa.
 * 4. End-to-end axis parity across deriveArchetype, ExploreMoodOrbitModal summary, recommendationEngine scoring, and MiniMoodGrid plotting.
 */

import assert from 'node:assert/strict';
import { ARCHETYPES, deriveArchetype, getMoodQuadrantTheme } from '../lib/archetypeHelper';
import { scoreRecommendation } from '../lib/recommendationEngine';
import { mapMoodCoordinatesToGridPoint } from '../components/MiniMoodGrid';
import { formatAppliedMoodSummary } from '../components/ExploreMoodOrbitModal';
import { TRANSLATIONS } from '../data/translations';
import { Category, Recommendation } from '../types';

const LANGS = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;
const FORBIDDEN_URBAN_TOKENS = [
  'urban',
  'urbani',
  'urbano',
  'stadt',
  'город',
  '都市',
  'city',
  'metropolis',
];

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test('Nature archetypes (active_naturalist, wellness_escapist) contain zero Urban/City wording across all 6 languages', () => {
  const natureArchs = ARCHETYPES.filter(
    (a) => a.axisQuadrant === 'nature_adventurer' || a.axisQuadrant === 'nature_hedonist'
  );
  assert.equal(natureArchs.length, 2);

  for (const arch of natureArchs) {
    for (const lang of LANGS) {
      const combined = `${arch.name[lang] || ''} ${arch.tagline[lang] || ''} ${arch.desc[lang] || ''}`.toLowerCase();
      for (const token of FORBIDDEN_URBAN_TOKENS) {
        assert.equal(
          combined.includes(token),
          false,
          `Nature archetype ${arch.id} (${lang}) unexpectedly contained forbidden urban token "${token}": "${combined}"`
        );
      }
    }
  }
});

test('Max Nature + Max Adventurer (0.92, 0.92) returns Active Nature Explorer regardless of budget, time, or categories', () => {
  const adversarialCases = [
    { budget: 100, time: 24, cats: [] as Category[] },
    { budget: 500, time: 72, cats: [Category.HISTORY, Category.GASTRONOMY, Category.CLUBBING] },
    { budget: 50, time: 4, cats: [Category.MEDICAL] },
  ];

  for (const c of adversarialCases) {
    const arch = deriveArchetype(0.92, 0.92, c.budget, c.time, c.cats);
    assert.equal(arch.id, 'active_naturalist');
    assert.equal(arch.name.en, 'Active Nature Explorer');
    assert.equal(arch.name.en.toLowerCase().includes('urban'), false);
  }
});

test('All four Mood Orbit extreme corners and center map to their exact quadrants', () => {
  // Bottom-Right: Adventurer + Nature
  assert.equal(deriveArchetype(0.92, 0.92, 100, 24, []).id, 'active_naturalist');
  // Bottom-Left: Hedonist + Nature
  assert.equal(deriveArchetype(0.08, 0.92, 100, 24, []).id, 'wellness_escapist');
  // Top-Right: Adventurer + Urban
  assert.equal(deriveArchetype(0.92, 0.08, 100, 24, []).id, 'cultural_strategist');
  // Top-Left: Hedonist + Urban
  assert.equal(deriveArchetype(0.08, 0.08, 100, 24, []).id, 'culinary_explorer');
  // Center: Balanced
  assert.equal(deriveArchetype(0.50, 0.50, 100, 24, []).id, 'legacy_family');
});

test('Hard X/Y axis-pole guards prevent opposite-pole leakage across the grid under adversarial secondary weights', () => {
  const adversarialCats = [Category.HISTORY, Category.GASTRONOMY, Category.NATURE, Category.WELLBEING];

  for (let xi = 0; xi <= 20; xi++) {
    for (let yi = 0; yi <= 20; yi++) {
      const x = xi / 20;
      const y = yi / 20;
      for (const budget of [50, 250, 500]) {
        const arch = deriveArchetype(x, y, budget, 24, adversarialCats);
        if (y >= 0.56) {
          assert.notEqual(arch.axisQuadrant, 'urban_hedonist', `Urban leaked into Nature at (${x}, ${y})`);
          assert.notEqual(arch.axisQuadrant, 'urban_adventurer', `Urban leaked into Nature at (${x}, ${y})`);
        }
        if (y <= 0.44) {
          assert.notEqual(arch.axisQuadrant, 'nature_hedonist', `Nature leaked into Urban at (${x}, ${y})`);
          assert.notEqual(arch.axisQuadrant, 'nature_adventurer', `Nature leaked into Urban at (${x}, ${y})`);
        }
        if (x >= 0.56) {
          assert.notEqual(arch.axisQuadrant, 'urban_hedonist', `Hedonist leaked into Adventurer at (${x}, ${y})`);
          assert.notEqual(arch.axisQuadrant, 'nature_hedonist', `Hedonist leaked into Adventurer at (${x}, ${y})`);
        }
        if (x <= 0.44) {
          assert.notEqual(arch.axisQuadrant, 'urban_adventurer', `Adventurer leaked into Hedonist at (${x}, ${y})`);
          assert.notEqual(arch.axisQuadrant, 'nature_adventurer', `Adventurer leaked into Hedonist at (${x}, ${y})`);
        }
      }
    }
  }
});

test('Cross-system axis parity: Explore summary, Recommendation scoring, and MiniMoodGrid agree on max Adventurer + max Nature', () => {
  // 1. Explore summary at (0.92, 0.92) -> Adventurer · Nature
  const summary = formatAppliedMoodSummary({
    orbitX: 0.92,
    orbitY: 0.92,
    time: 24,
    budget: 100,
    hasAppliedMoodOrbit: true,
    language: 'en',
    translations: TRANSLATIONS.en,
  });
  assert.equal(summary.moodLabel, 'Adventurer · Nature');

  // 2. Recommendation engine at (0.92, 0.92) ranks Nature+Adventurer (+4.0, -4.5) far above Urban+Adventurer (+3.5, +3.5)
  const natureRec: Recommendation = {
    id: 'test-nature',
    title: 'Wild Canyon Expedition',
    category: Category.NATURE,
    shortDescription: 'Canyon hiking and kayaking',
    longDescription: 'Canyon hiking and kayaking',
    image: '',
    duration: '6 hours',
    travelTime: '2 hours',
    travelTimeMinutes: 120,
    location: 'Eastern Serbia',
    estimatedCost: '€50',
    preferredTransport: 'Car',
    coordinateX: 4.0,
    coordinateY: -4.5,
  };
  const urbanRec: Recommendation = {
    ...natureRec,
    id: 'test-urban',
    title: 'City Nightlife & Architecture',
    category: Category.CLUBBING,
    location: 'Belgrade',
    coordinateX: 3.5,
    coordinateY: 3.5,
  };

  const prefs = {
    budget: 100,
    time: 24,
    days: '1',
    timeOfDay: 'Any',
    selectedCategories: [],
    orbitX: 0.92,
    orbitY: 0.92,
    isCustomOrbit: true,
  };

  const natureScore = scoreRecommendation(natureRec, prefs);
  const urbanScore = scoreRecommendation(urbanRec, prefs);
  assert.ok(
    natureScore > urbanScore + 400,
    `Expected Nature+Adventurer (${natureScore}) to outrank Urban+Adventurer (${urbanScore}) at (0.92, 0.92)`
  );

  // 3. MiniMoodGrid plots Nature+Adventurer (+4.0, -4.5) in lower-right (plotX > 50, plotY > 50)
  //    and Urban+Adventurer (+3.5, +3.5) in upper-right (plotX > 50, plotY < 50)
  const naturePlot = mapMoodCoordinatesToGridPoint(4.0, -4.5);
  const urbanPlot = mapMoodCoordinatesToGridPoint(3.5, 3.5);
  assert.ok(naturePlot && naturePlot.plotX > 50 && naturePlot.plotY > 50);
  assert.ok(urbanPlot && urbanPlot.plotX > 50 && urbanPlot.plotY < 50);
});

test('Quadrant color mapping assigns Blue (top-left), Green (top-right), Red #800020 (bottom-right), Amber (bottom-left), and Neutral (center/unset)', () => {
  // Top-Left (Urban + Hedonist) -> Blue
  const tlArch = deriveArchetype(0.15, 0.15, 200, 12, []);
  const tlTheme = getMoodQuadrantTheme(0.15, 0.15, tlArch.axisQuadrant, true);
  assert.equal(tlTheme.colorName, 'blue');
  assert.equal(tlTheme.quadrant, 'urban_hedonist');

  // Top-Right (Urban + Adventurer) -> Green
  const trArch = deriveArchetype(0.85, 0.15, 120, 24, []);
  const trTheme = getMoodQuadrantTheme(0.85, 0.15, trArch.axisQuadrant, true);
  assert.equal(trTheme.colorName, 'green');
  assert.equal(trTheme.quadrant, 'urban_adventurer');

  // Bottom-Right (Nature + Adventurer) -> Red (keep current #800020)
  const brArch = deriveArchetype(0.92, 0.92, 100, 24, []);
  const brTheme = getMoodQuadrantTheme(0.92, 0.92, brArch.axisQuadrant, true);
  assert.equal(brTheme.colorName, 'red');
  assert.equal(brTheme.hex, '#800020');
  assert.equal(brTheme.quadrant, 'nature_adventurer');

  // Bottom-Left (Nature + Hedonist) -> Amber
  const blArch = deriveArchetype(0.15, 0.85, 180, 36, []);
  const blTheme = getMoodQuadrantTheme(0.15, 0.85, blArch.axisQuadrant, true);
  assert.equal(blTheme.colorName, 'amber');
  assert.equal(blTheme.quadrant, 'nature_hedonist');

  // Center / Unset -> Neutral
  const centerArch = deriveArchetype(0.50, 0.50, 140, 16, []);
  const centerTheme = getMoodQuadrantTheme(0.50, 0.50, centerArch.axisQuadrant, true);
  assert.equal(centerTheme.colorName, 'neutral');

  const unsetTheme = getMoodQuadrantTheme(0.92, 0.92, brArch.axisQuadrant, false);
  assert.equal(unsetTheme.colorName, 'neutral');
});

console.log(`Summary: ${passed}/${passed} passed.`);
