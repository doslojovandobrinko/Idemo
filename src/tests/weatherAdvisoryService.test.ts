import assert from 'node:assert/strict';
import type { Recommendation } from '../types';
import {
  quantizeCoordinate,
  isOutdoorRecommendation,
  isWaterActivityRecommendation,
  isWinterMountainRecommendation,
  mapWmoCodeToWeatherCategory,
  NEARBY_MAX_DRIVE_MINUTES,
  extractNormalizedTown,
  estimateNearbyDriveMinutes,
  isStrictlyNearbyDestination,
  evaluateWeatherAdvisory,
  selectIndoorAlternatives,
  fetchWeatherForecast,
  fetchRiverDischargeForecast,
  loadRecommendationWeatherAdvisory,
  __setWeatherFetcherForTests,
  __clearWeatherCacheForTests,
  type WeatherForecastBundle,
  type RiverDischargeBundle,
} from '../lib/weatherAdvisoryService';

let passed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    throw err;
  }
}

const uvacRec: Partial<Recommendation> = {
  id: 'rec_uvac',
  title: 'Uvac Meanders',
  category: 'Nature',
  location: 'Uvac Special Nature Reserve, Western Serbia',
  coordinates: { lat: 43.3547, lng: 19.9562 },
  weatherDependency: 0.9,
};

const kopaonikRec: Partial<Recommendation> = {
  id: 'rec_kop',
  title: 'Kopaonik Mountain Resort',
  category: 'Nature',
  location: 'Kopaonik National Park',
  coordinates: { lat: 43.2856, lng: 20.8089 },
  weatherDependency: 0.8,
};

const teslaMuseumRec = {
  id: 'rec_tesla',
  title: 'Nikola Tesla Museum',
  category: 'History',
  location: 'Vračar, Belgrade',
  coordinates: { lat: 44.8051, lng: 20.4707 },
  weatherDependency: 0.1,
} as Recommendation;

const spaRec = {
  id: 'rec_spa',
  title: 'Belgrade Thermal Wellbeing Sanctuary',
  category: 'Wellbeing',
  location: 'Dorćol, Belgrade',
  coordinates: { lat: 44.8211, lng: 20.4631 },
  weatherDependency: 0.1,
} as Recommendation;

const gastroRec = {
  id: 'rec_gastro',
  title: 'Salon 1905 Fine Dining',
  category: 'Gastronomy',
  location: 'Karađorđeva, Belgrade',
  coordinates: { lat: 44.8129, lng: 20.4519 },
  weatherDependency: 0.1,
} as Recommendation;

const kalemegdanRec = {
  id: 'rec_kale',
  title: 'Belgrade Fortress & Kalemegdan Park',
  category: 'History',
  location: 'Kalemegdan, Belgrade',
  coordinates: { lat: 44.8231, lng: 20.4503 },
  weatherDependency: 0.8,
} as Recommendation;

const betonHalaRec = {
  id: 'rec_beton_hala',
  title: 'Beton Hala Waterfront',
  category: 'Gastronomy',
  location: 'Sava Riverfront, Beton Hala, Belgrade',
  coordinates: { lat: 44.8195, lng: 20.4488 },
  weatherDependency: 0.7,
} as Recommendation;

const kovacicaRec = {
  id: 'rec_kovacica',
  title: 'Kovačica Naive Art Gallery',
  category: 'Culture',
  location: 'Kovačica, Vojvodina',
  coordinates: { lat: 45.1117, lng: 20.6214 },
  weatherDependency: 0.1,
} as Recommendation;

const pancevoRec = {
  id: 'rec_pancevo',
  title: 'Pančevo National Museum',
  category: 'History',
  location: 'Pančevo',
  coordinates: { lat: 44.8708, lng: 20.6403 },
  weatherDependency: 0.1,
} as Recommendation;

const farBelgradeOutskirtsRec = {
  id: 'rec_avala_far',
  title: 'Avala Foothills Indoor Wine Cellar',
  category: 'Gastronomy',
  location: 'Avala, Belgrade',
  coordinates: { lat: 44.6901, lng: 20.5162 },
  weatherDependency: 0.1,
} as Recommendation;

function makeWeatherBundle(overrides?: Partial<WeatherForecastBundle['current']> & {
  dailyOverride?: Partial<WeatherForecastBundle['daily'][0]>;
}): WeatherForecastBundle {
  const baseCurrent = {
    tempC: 22,
    apparentTempC: 22,
    weatherCode: 0,
    precipitationMm: 0,
    windSpeedKmh: 9,
    windGustsKmh: 14,
    ...overrides,
  };
  const baseDay = {
    date: '2026-12-06',
    weatherCode: baseCurrent.weatherCode,
    tempMaxC: baseCurrent.tempC + 3,
    tempMinC: baseCurrent.tempC - 4,
    precipitationMm: baseCurrent.precipitationMm,
    precipitationProbPct: baseCurrent.precipitationMm > 0 ? 75 : 5,
    windSpeedMaxKmh: baseCurrent.windSpeedKmh,
    windGustsMaxKmh: baseCurrent.windGustsKmh,
    ...(overrides?.dailyOverride || {}),
  };
  return {
    fetchedAt: Date.now(),
    quantizedLat: 43.4,
    quantizedLng: 20.0,
    current: baseCurrent,
    daily: [
      baseDay,
      {
        date: '2026-12-09',
        weatherCode: 95,
        tempMaxC: 16,
        tempMinC: 9,
        precipitationMm: 22.4,
        precipitationProbPct: 92,
        windSpeedMaxKmh: 38,
        windGustsMaxKmh: 58,
      },
    ],
  };
}

function makeRiverBundle(dischargeM3s: number, meanM3s: number): RiverDischargeBundle {
  return {
    fetchedAt: Date.now(),
    quantizedLat: 43.4,
    quantizedLng: 20.0,
    daily: [
      { date: '2026-12-06', dischargeM3s, meanM3s, maxM3s: dischargeM3s * 1.1 },
      { date: '2026-12-09', dischargeM3s: meanM3s * 2.1, meanM3s, maxM3s: meanM3s * 2.3 },
    ],
  };
}

console.log('Running Weather & River Advisory Service Tests...');

await runTest('Privacy coordinate quantization snaps exact GPS to ~10km grid (0.1 deg)', () => {
  assert.equal(quantizeCoordinate(44.815432), 44.8);
  assert.equal(quantizeCoordinate(20.460789), 20.5);
  assert.equal(quantizeCoordinate(43.3547), 43.4);
});

await runTest('Outdoor, water-activity, and winter-resort classification handles both 0-1 and 0-10 catalog weatherDependency scales', () => {
  assert.equal(isOutdoorRecommendation(uvacRec), true);
  assert.equal(isWaterActivityRecommendation(uvacRec), true);
  assert.equal(isOutdoorRecommendation(kalemegdanRec), true);
  assert.equal(isOutdoorRecommendation(teslaMuseumRec), false);
  assert.equal(isWaterActivityRecommendation(teslaMuseumRec), false);
  assert.equal(isWinterMountainRecommendation(kopaonikRec), true);
  assert.equal(isWinterMountainRecommendation(uvacRec), false);

  // Real catalog uses 0-10 weatherDependency scale (2-3 = indoor, 8.5 = outdoor)
  assert.equal(
    isOutdoorRecommendation({
      id: 'cat_moca',
      title: 'Museum of Contemporary Art Belgrade',
      category: 'History',
      location: 'Ušće Park, Belgrade',
      weatherDependency: 2,
    }),
    false,
    'Museum with 0-10 weatherDependency=2 inside Ušće Park must be classified as indoor'
  );
  assert.equal(
    isOutdoorRecommendation({
      id: 'cat_salon1905',
      title: 'Salon 1905',
      category: 'Gastronomy',
      location: 'Savamala, Belgrade',
      weatherDependency: 3,
    }),
    false,
    'Restaurant with 0-10 weatherDependency=3 in Savamala must be classified as indoor'
  );
  assert.equal(
    isOutdoorRecommendation({
      id: 'cat_kayak',
      title: 'Sunset Kayaking Beneath Belgrade Fortress',
      category: 'Nature',
      location: 'Confluence, Belgrade',
      weatherDependency: 8.5,
    }),
    true,
    'Kayaking with 0-10 weatherDependency=8.5 must be classified as outdoor'
  );
});

await runTest('WMO weather codes map cleanly to IDEMO 4-state weather context', () => {
  assert.equal(mapWmoCodeToWeatherCategory(0), 'Sunny');
  assert.equal(mapWmoCodeToWeatherCategory(2), 'Cloudy');
  assert.equal(mapWmoCodeToWeatherCategory(45), 'Cloudy');
  assert.equal(mapWmoCodeToWeatherCategory(61), 'Rainy');
  assert.equal(mapWmoCodeToWeatherCategory(95), 'Rainy');
  assert.equal(mapWmoCodeToWeatherCategory(73), 'Snowy');
});

await runTest('Favorable sunny weather + normal river flow produces calm favorable status without indoor override', () => {
  const res = evaluateWeatherAdvisory(uvacRec, makeWeatherBundle(), {
    river: makeRiverBundle(12, 11.5),
    language: 'en',
  });
  assert.equal(res.severity, 'favorable');
  assert.equal(res.riverStatus, 'normal');
  assert.equal(res.shouldSuggestIndoors, false);
});

await runTest('Thunderstorm triggers warning + indoor alternatives suggestion on outdoor/water activity', () => {
  const res = evaluateWeatherAdvisory(
    uvacRec,
    makeWeatherBundle({ weatherCode: 95, precipitationMm: 18, windGustsKmh: 54 }),
    { river: makeRiverBundle(24, 11), language: 'en' }
  );
  assert.equal(res.severity, 'warning');
  assert.equal(res.riverStatus, 'high');
  assert.equal(res.shouldSuggestIndoors, true);
  assert.ok(res.riverNote && res.riverNote.length > 20);
});

await runTest('High river discharge alone triggers water-activity warning even under sunny sky', () => {
  const res = evaluateWeatherAdvisory(uvacRec, makeWeatherBundle({ weatherCode: 0, windGustsKmh: 10 }), {
    river: makeRiverBundle(22, 10), // 2.2x seasonal mean
    language: 'en',
  });
  assert.equal(res.severity, 'warning');
  assert.equal(res.riverStatus, 'high');
  assert.equal(res.shouldSuggestIndoors, true);
});

await runTest('Elevated river discharge triggers advisory (not alarmist warning)', () => {
  const res = evaluateWeatherAdvisory(uvacRec, makeWeatherBundle({ weatherCode: 1, windGustsKmh: 12 }), {
    river: makeRiverBundle(15, 10), // 1.5x seasonal mean
    language: 'en',
  });
  assert.equal(res.severity, 'advisory');
  assert.equal(res.riverStatus, 'elevated');
  assert.equal(res.shouldSuggestIndoors, true);
});

await runTest('Kopaonik winter resort treats normal snow as winter-conditions advisory without pushing away to indoor city spots', () => {
  const res = evaluateWeatherAdvisory(
    kopaonikRec,
    makeWeatherBundle({
      tempC: -3,
      weatherCode: 73,
      precipitationMm: 6,
      windGustsKmh: 22,
      dailyOverride: { tempMaxC: -1, tempMinC: -6, weatherCode: 73, precipitationMm: 6, windGustsMaxKmh: 22 },
    }),
    { language: 'en' }
  );
  assert.equal(res.severity, 'advisory');
  assert.equal(res.isWinterResort, true);
  assert.equal(res.shouldSuggestIndoors, false);
});

await runTest('Indoor venue in stormy weather stays favorable and highlights itself as a great indoor refuge', () => {
  const res = evaluateWeatherAdvisory(
    teslaMuseumRec,
    makeWeatherBundle({ weatherCode: 95, precipitationMm: 20, windGustsKmh: 55 }),
    { language: 'en' }
  );
  assert.equal(res.severity, 'favorable');
  assert.equal(res.isOutdoor, false);
  assert.equal(res.shouldSuggestIndoors, false);
  assert.ok(res.headline.toLowerCase().includes('indoor'));
});

await runTest('Target-date Planner lookup evaluates future scheduled date forecast accurately', () => {
  const res = evaluateWeatherAdvisory(uvacRec, makeWeatherBundle(), {
    river: makeRiverBundle(10, 10),
    targetDate: '2026-12-09', // Stormy future day in fixture!
    language: 'en',
  });
  assert.equal(res.isTargetDateForecast, true);
  assert.equal(res.targetDate, '2026-12-09');
  assert.equal(res.severity, 'warning');
  assert.equal(res.riverStatus, 'high');
  assert.equal(res.shouldSuggestIndoors, true);
});

await runTest('extractNormalizedTown groups Belgrade districts together while isolating separate towns like Kovačica and Pančevo', () => {
  assert.equal(NEARBY_MAX_DRIVE_MINUTES, 15);
  assert.equal(extractNormalizedTown(betonHalaRec), 'belgrade');
  assert.equal(extractNormalizedTown(teslaMuseumRec), 'belgrade');
  assert.equal(extractNormalizedTown(spaRec), 'belgrade');
  assert.equal(extractNormalizedTown(kovacicaRec), 'kovacica');
  assert.equal(extractNormalizedTown(pancevoRec), 'pancevo');
  assert.equal(extractNormalizedTown(uvacRec), 'uvac');
});

await runTest('selectIndoorAlternatives for Beton Hala strictly excludes Kovačica, Pančevo, >15 min outskirts, and outdoor venues', () => {
  const all: Recommendation[] = [
    betonHalaRec,
    kalemegdanRec,
    kovacicaRec,
    pancevoRec,
    farBelgradeOutskirtsRec,
    teslaMuseumRec,
    spaRec,
    gastroRec,
  ];
  const alts = selectIndoorAlternatives(betonHalaRec, all, 3);
  assert.equal(alts.length, 3);
  const ids = alts.map((a) => a.recommendation.id);
  assert.ok(!ids.includes(kovacicaRec.id), 'Kovačica (different town) must NEVER be suggested for Beton Hala');
  assert.ok(!ids.includes(pancevoRec.id), 'Pančevo (different town) must NEVER be suggested for Beton Hala');
  assert.ok(!ids.includes(farBelgradeOutskirtsRec.id), 'Venues > 15 min drive must be excluded');
  assert.ok(!ids.includes(kalemegdanRec.id), 'Outdoor venues must be excluded');
  for (const alt of alts) {
    assert.notEqual(alt.recommendation.id, betonHalaRec.id);
    assert.equal(isOutdoorRecommendation(alt.recommendation), false, `${alt.recommendation.title} must be indoor`);
    assert.ok(
      alt.driveMinutes <= NEARBY_MAX_DRIVE_MINUTES,
      `${alt.recommendation.title} driveMinutes (${alt.driveMinutes}) must be <= ${NEARBY_MAX_DRIVE_MINUTES}`
    );
  }
});

await runTest('selectIndoorAlternatives returns empty list when no indoor venue exists within 15 min drive (e.g. remote Uvac)', () => {
  const all: Recommendation[] = [uvacRec as Recommendation, kalemegdanRec, teslaMuseumRec, spaRec, gastroRec, kovacicaRec];
  const alts = selectIndoorAlternatives(uvacRec, all, 3);
  assert.equal(alts.length, 0, 'Remote Uvac must not suggest Belgrade or Kovačica venues');
});

await runTest('isStrictlyNearbyDestination enforces both same-town match and <= 15 min drive limit', () => {
  const nearBelgrade = isStrictlyNearbyDestination(betonHalaRec, gastroRec);
  assert.equal(nearBelgrade.nearby, true, 'Beton Hala to Karađorđeva should be strictly nearby');
  assert.ok(nearBelgrade.driveMinutes <= 15);
  assert.equal(isStrictlyNearbyDestination(betonHalaRec, kovacicaRec).nearby, false);
  assert.equal(isStrictlyNearbyDestination(betonHalaRec, pancevoRec).nearby, false);
  assert.equal(isStrictlyNearbyDestination(betonHalaRec, farBelgradeOutskirtsRec).nearby, false);
  assert.ok(estimateNearbyDriveMinutes(7.5) <= 15);
  assert.ok(estimateNearbyDriveMinutes(12) > 15);
});

await runTest('All 6 supported languages return complete localized copy and disclaimer', () => {
  const langs = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;
  for (const lang of langs) {
    const res = evaluateWeatherAdvisory(
      uvacRec,
      makeWeatherBundle({ weatherCode: 95, precipitationMm: 20, windGustsKmh: 55 }),
      { river: makeRiverBundle(25, 10), language: lang }
    );
    assert.ok(res.headline.length > 4, `Headline missing for ${lang}`);
    assert.ok(res.guidance.length > 10, `Guidance missing for ${lang}`);
    assert.ok(res.conditionLabel.length > 1, `Condition label missing for ${lang}`);
    assert.ok(res.disclaimer.length > 10, `Disclaimer missing for ${lang}`);
    assert.ok((res.riverNote || '').length > 10, `River note missing for ${lang}`);
  }
});

await runTest('Offline, Low-Signal Mode, and network failures fail silently with null (zero thrown errors)', async () => {
  __clearWeatherCacheForTests();
  let fetchCalled = false;
  __setWeatherFetcherForTests(async () => {
    fetchCalled = true;
    throw new Error('Simulated network failure');
  });

  // Low-signal mode must NOT even call fetch
  const lowSigRes = await fetchWeatherForecast(43.3547, 19.9562, { lowSignalMode: true });
  assert.equal(lowSigRes, null);
  assert.equal(fetchCalled, false, 'Low-signal mode must skip network fetch');

  // Network error must resolve silently to null
  const errRes = await loadRecommendationWeatherAdvisory(uvacRec, { language: 'en', lowSignalMode: false });
  assert.equal(errRes, null);
  assert.equal(fetchCalled, true);

  // Clean up test hook
  __setWeatherFetcherForTests(null);
  __clearWeatherCacheForTests();
});

await runTest('Mocked Open-Meteo Weather + River API responses parse and cache cleanly', async () => {
  __clearWeatherCacheForTests();
  let weatherCalls = 0;
  let riverCalls = 0;

  __setWeatherFetcherForTests(async (url: string) => {
    if (url.includes('flood-api.open-meteo.com')) {
      riverCalls++;
      return {
        ok: true,
        json: async () => ({
          daily: {
            time: ['2026-12-06'],
            river_discharge: [24.0],
            river_discharge_mean: [10.0],
            river_discharge_max: [26.0],
          },
        }),
      } as Response;
    }
    weatherCalls++;
    return {
      ok: true,
      json: async () => ({
        current: {
          temperature_2m: 14.4,
          apparent_temperature: 13.0,
          precipitation: 4.2,
          weather_code: 63,
          wind_speed_10m: 22,
          wind_gusts_10m: 38,
        },
        daily: {
          time: ['2026-12-06'],
          weather_code: [63],
          temperature_2m_max: [16],
          temperature_2m_min: [9],
          precipitation_sum: [8.5],
          precipitation_probability_max: [80],
          wind_speed_10m_max: [24],
          wind_gusts_10m_max: [38],
        },
      }),
    } as Response;
  });

  const first = await loadRecommendationWeatherAdvisory(uvacRec, { language: 'en' });
  assert.ok(first);
  assert.equal(first.severity, 'warning'); // High river flow (2.4x)
  assert.equal(first.riverStatus, 'high');
  assert.equal(weatherCalls, 1);
  assert.equal(riverCalls, 1);

  // Second call hits cache -> zero extra network calls!
  const second = await loadRecommendationWeatherAdvisory(uvacRec, { language: 'en' });
  assert.ok(second);
  assert.equal(weatherCalls, 1, 'Weather cache should prevent duplicate fetch');
  assert.equal(riverCalls, 1, 'River cache should prevent duplicate fetch');

  // Verify river API only runs when requested
  const riverCached = await fetchRiverDischargeForecast(43.3547, 19.9562);
  assert.ok(riverCached);
  assert.equal(riverCalls, 1);

  __setWeatherFetcherForTests(null);
  __clearWeatherCacheForTests();
});

console.log(`All ${passed} weather & river advisory tests passed!`);
