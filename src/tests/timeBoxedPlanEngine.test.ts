import assert from 'node:assert/strict';
import type { Recommendation } from '../types';
import {
  PLAN_START_HUBS,
  parseVisitDurationMinutes,
  parseEstimatedSpendEur,
  detectAdvanceConfirmation,
  classifyAdvanceGuidance,
  buildGroundedEditorialTitle,
  generateTimeBoxedPlans,
} from '../lib/timeBoxedPlanEngine';

let passed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    throw err;
  }
}

const sampleCatalogue: Recommendation[] = [
  {
    id: 'bg_kalemegdan',
    title: 'Belgrade Fortress & Kalemegdan Park',
    category: 'History',
    location: 'Kalemegdan, Belgrade',
    duration: '1.5-2 hours',
    estimatedCost: 'Free',
    coordinates: { lat: 44.8231, lng: 20.4503 },
    coordinateX: -1.5,
    coordinateY: 2.2,
    energy: 4,
    urbanity: 7,
    luxury: 4,
  },
  {
    id: 'bg_salon1905',
    title: 'Salon 1905 Fine Dining',
    category: 'Gastronomy',
    location: 'Karađorđeva, Belgrade',
    duration: '1.5 hours',
    estimatedCost: '€45-65',
    coordinates: { lat: 44.8129, lng: 20.4519 },
    coordinateX: -2.8,
    coordinateY: 2.8,
    energy: 3,
    urbanity: 8,
    luxury: 9,
  },
  {
    id: 'bg_tesla',
    title: 'Nikola Tesla Museum',
    category: 'History',
    location: 'Vračar, Belgrade',
    duration: '1 hour',
    estimatedCost: '€10',
    coordinates: { lat: 44.8051, lng: 20.4707 },
    coordinateX: -2.0,
    coordinateY: 2.5,
    energy: 4,
    urbanity: 8,
    luxury: 5,
  },
  {
    id: 'bg_spa',
    title: 'Belgrade Thermal Spa Retreat',
    category: 'Wellbeing',
    location: 'New Belgrade Waterfront',
    duration: '2 hours',
    estimatedCost: '€50-80',
    coordinates: { lat: 44.8155, lng: 20.4220 },
    coordinateX: -4.0,
    coordinateY: -3.0,
    energy: 2,
    urbanity: 5,
    luxury: 8,
  },
  {
    id: 'bg_zemun',
    title: 'Zemun Danube Quay & Gardoš Tower',
    category: 'Nature',
    location: 'Zemun, Belgrade',
    duration: '2 hours',
    estimatedCost: '€15-25',
    coordinates: { lat: 44.8468, lng: 20.4095 },
    coordinateX: 1.5,
    coordinateY: -1.5,
    energy: 5,
    urbanity: 5,
    luxury: 5,
  },
  {
    id: 'bg_nocost',
    title: 'Sava Riverfront Art Walk',
    category: 'Culture',
    location: 'Savamala, Belgrade',
    duration: '1 hour',
    estimatedCost: 'Curated Experience',
    coordinates: { lat: 44.8102, lng: 20.4498 },
    coordinateX: 0.5,
    coordinateY: 2.0,
    energy: 5,
    urbanity: 7,
    luxury: 4,
  },
  {
    id: 'far_uvac',
    title: 'Uvac Meanders',
    category: 'Nature',
    location: 'Western Serbia',
    duration: 'Full day',
    estimatedCost: '€80',
    coordinates: { lat: 43.3547, lng: 19.9562 },
    coordinateX: 4.0,
    coordinateY: -4.0,
    energy: 8,
    urbanity: 1,
    luxury: 5,
  },
] as Recommendation[];

console.log('Running Time-Boxed Editorial Plan Engine Tests...');

runTest('Duration & spend parsers handle real editorial values without fabricating missing costs', () => {
  assert.equal(parseVisitDurationMinutes({ duration: '1.5-2 hours' }), 105);
  assert.equal(parseVisitDurationMinutes({ duration: '45 min' }), 45);
  assert.deepEqual(parseEstimatedSpendEur('€45-65'), { min: 45, max: 65, isFree: false });
  assert.deepEqual(parseEstimatedSpendEur('Free'), { min: 0, max: 0, isFree: true });
  assert.equal(parseEstimatedSpendEur('Curated Experience'), null);
});

runTest('EXPO scenario: "Four hours, starting in New Belgrade, no car" produces realistic plans excluding far destinations', () => {
  const plans = generateTimeBoxedPlans(sampleCatalogue, {
    hours: 4,
    startHubId: 'new_belgrade',
    mobility: 'no_car',
    language: 'en',
  });

  assert.ok(plans.length >= 2 && plans.length <= 3, `Expected 2-3 plans, got ${plans.length}`);

  for (const plan of plans) {
    assert.ok(plan.totalMinutes <= 255, `Plan "${plan.editorialTitle}" exceeded 4h window (${plan.totalMinutes} min)`);
    assert.ok(plan.stops.every((s) => s.id !== 'far_uvac'), 'Far destination Uvac must be excluded from 4h no-car plan');
    assert.ok(plan.travelAndReturnSummary.includes('New Belgrade'), 'Travel summary should mention New Belgrade');
    assert.equal(plan.tailorDraft.transportMode, 'partner_pickup');
    assert.equal(plan.tailorDraft.pickupPlace, 'New Belgrade');
    assert.ok(plan.tailorDraft.notes.length <= 256, 'Tailor note must obey Principle 41 <=256 char limit');
  }
});

runTest('EXPO 2027 Complex hub works with realistic Surčin travel & return details', () => {
  const plans = generateTimeBoxedPlans(sampleCatalogue, {
    hours: 4,
    startHubId: 'expo_2027',
    mobility: 'no_car',
    language: 'en',
  });

  assert.ok(plans.length >= 1, 'Expected valid plans from EXPO 2027 Complex');
  assert.ok(plans[0].travelAndReturnSummary.includes('EXPO 2027'));
  assert.ok(PLAN_START_HUBS.expo_2027.coords.lat > 44.7 && PLAN_START_HUBS.expo_2027.coords.lat < 44.75);
});

runTest('Advance confirmation note appears for spa/fine dining and stays absent for open self-guided walks', () => {
  const spaNote = detectAdvanceConfirmation([sampleCatalogue[3]], 'en');
  assert.ok(spaNote && spaNote.toLowerCase().includes('spa'));

  const diningNote = detectAdvanceConfirmation([sampleCatalogue[1]], 'en');
  assert.ok(diningNote && diningNote.toLowerCase().includes('reservation'));

  const walkNote = detectAdvanceConfirmation([sampleCatalogue[0]], 'en');
  assert.equal(walkNote, null);
});

runTest('Mood Orbit influences top-selected plan when visitor has set Mood Orbit', () => {
  // Calm restorative Mood Orbit coordinate (near spaRec: coordinateX=-4, coordinateY=-3 -> orbitX=0.1, orbitY=0.8)
  const calmPlans = generateTimeBoxedPlans(sampleCatalogue, {
    hours: 4,
    startHubId: 'new_belgrade',
    mobility: 'no_car',
    language: 'en',
    orbitX: 0.1,
    orbitY: 0.8,
    hasAppliedMoodOrbit: true,
    budget: 200,
  });

  assert.ok(calmPlans.length >= 1);
  assert.equal(calmPlans[0].moodOrbitEnhanced, true);
  assert.ok(
    calmPlans[0].stops.some((s) => s.id === 'bg_spa'),
    `Expected restorative Mood Orbit to prioritize Belgrade Thermal Spa Retreat in top plan (got ${calmPlans[0].stops.map((s) => s.id).join(', ')})`
  );
});

runTest('All 6 supported languages return localized plan titles, travel summaries, and confirmation notes', () => {
  const langs = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;
  for (const lang of langs) {
    const plans = generateTimeBoxedPlans(sampleCatalogue, {
      hours: 4,
      startHubId: 'new_belgrade',
      mobility: 'no_car',
      language: lang,
    });
    assert.ok(plans.length >= 1, `Expected plans for ${lang}`);
    assert.ok(plans[0].editorialTitle.length > 2, `Missing editorialTitle for ${lang}`);
    assert.ok(plans[0].travelAndReturnSummary.length > 8, `Missing travelAndReturnSummary for ${lang}`);
    assert.ok(plans[0].totalTimeLabel.length > 2, `Missing totalTimeLabel for ${lang}`);
  }
});

runTest('Grounded editorial titles derive directly from stops without repeating generic labels', () => {
  const rakiaBar = { id: '10', title: 'Rakia Bar Belgrade', category: 'Gastronomy' } as Recommendation;
  const ljubica = { id: '150', title: 'Princess Ljubica’s Residence', category: 'History' } as Recommendation;
  assert.equal(buildGroundedEditorialTitle([rakiaBar, ljubica], 'en'), 'Rakija & a royal residence');

  const plans = generateTimeBoxedPlans(sampleCatalogue, {
    hours: 4,
    startHubId: 'new_belgrade',
    mobility: 'no_car',
    language: 'en',
  });
  const uniqueTitles = new Set(plans.map((p) => p.editorialTitle.toLowerCase()));
  assert.equal(uniqueTitles.size, plans.length, 'Every generated outing must have a distinct title');
  for (const plan of plans) {
    assert.ok(plan.compactTimeLabel.length > 0, 'compactTimeLabel must be populated');
    assert.ok(plan.compactTravelSummary.length > 0, 'compactTravelSummary must be populated');
  }
});

runTest('classifyAdvanceGuidance separates material booking notices from ordinary dining advice and ignores substring false positives', () => {
  const spaGuidance = classifyAdvanceGuidance([sampleCatalogue[3]], 'en');
  assert.equal(spaGuidance.materialNotice, 'Advance booking required');
  assert.ok(spaGuidance.beforeYouGoNote && spaGuidance.beforeYouGoNote.toLowerCase().includes('spa'));

  const diningGuidance = classifyAdvanceGuidance([sampleCatalogue[1]], 'en');
  assert.equal(diningGuidance.materialNotice, null, 'Ordinary table reservation advice belongs inside Plan details, not as a blocking card notice');
  assert.equal(diningGuidance.beforeYouGoNote, 'Table reservation recommended');

  // Guard against substring "space" matching "spa"
  const architectureRec = {
    id: 'arch_1',
    title: 'The Architecture of Yugoslav Belgrade',
    category: 'History',
    shortDescription: 'Public space and modernist plazas across New Belgrade.',
  } as Recommendation;
  const archGuidance = classifyAdvanceGuidance([architectureRec], 'en');
  assert.equal(archGuidance.materialNotice, null, '"space" in description must NEVER trigger a spa notice');
});

console.log(`All ${passed} time-boxed editorial plan tests passed!`);
