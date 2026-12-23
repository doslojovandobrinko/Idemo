/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Phase 1 Gate 3A Verification Suite
 * Destination-Local Calendar Dates, ICS Consistency, Offline Resilience & 7-Language / 4-Country Parity
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COUNTRIES,
  type CountryId,
  getCountryTimeZoneStrict,
  resolveKnownCountryId,
} from '../config/countries';
import {
  buildIcsAllDayDateRange,
  computeItineraryFingerprint,
  escapeIcsText,
  formatLocalCalendarDateIso,
  formatPlannerDisplayDate,
  getDestinationNowParts,
  getDestinationTodayIso,
  parseLocalCalendarDate,
  resolveDestinationTimeZone,
} from '../lib/plannerDates';
import {
  PLAN_START_HUBS,
  buildGroundedEditorialTitle,
  classifyAdvanceGuidance,
  generateTimeBoxedPlans,
  getPlanStartHubsForCountry,
} from '../lib/timeBoxedPlanEngine';
import {
  type WeatherForecastBundle,
  evaluateWeatherAdvisory,
} from '../lib/weatherAdvisoryService';
import type { Recommendation } from '../types';

const FOUR_COUNTRIES: Array<{ id: CountryId; code: string; tz: string }> = [
  { id: 'serbia', code: 'RS', tz: 'Europe/Belgrade' },
  { id: 'montenegro', code: 'ME', tz: 'Europe/Podgorica' },
  { id: 'croatia', code: 'HR', tz: 'Europe/Zagreb' },
  { id: 'hungary', code: 'HU', tz: 'Europe/Budapest' },
];

const SEVEN_LANGUAGES = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;

function makeSampleRec(overrides: Partial<Recommendation>): Recommendation {
  return {
    id: overrides.id || 'test-rec-1',
    title: overrides.title || 'Belgrade Fortress',
    category: overrides.category || 'History',
    location: overrides.location || 'Belgrade',
    shortDescription: overrides.shortDescription || 'Historic riverside fortress.',
    longDescription: overrides.longDescription || 'Historic riverside fortress overlooking the confluence.',
    image: '/assets/test.jpg',
    coordinates: overrides.coordinates || { lat: 44.823, lng: 20.45 },
    duration: overrides.duration ?? '1.5 hours',
    estimatedCost: overrides.estimatedCost ?? '€15–€25',
    recommendedVisitDuration: overrides.recommendedVisitDuration ?? 90,
    countryCode: overrides.countryCode || 'RS',
    ...overrides,
  } as Recommendation;
}

function runTests(): void {
  const activeProcessTz = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone || 'system-default';
  console.log(`--- PHASE 1 GATE 3A DATE & LOCALIZATION VERIFICATION (Process TZ: ${activeProcessTz}) ---`);

  // 1. Four-country IANA timezone registry + strict unknown-country safety (no silent Belgrade fallback)
  assert.equal(COUNTRIES.length, 4, 'Expected exactly 4 configured destination countries');
  for (const c of FOUR_COUNTRIES) {
    assert.equal(resolveKnownCountryId(c.id), c.id);
    assert.equal(resolveKnownCountryId(c.code), c.id);
    assert.equal(resolveKnownCountryId(c.code.toLowerCase()), c.id);
    assert.equal(getCountryTimeZoneStrict(c.id), c.tz);
    assert.equal(getCountryTimeZoneStrict(c.code), c.tz);
    assert.equal(resolveDestinationTimeZone(c.id), c.tz);
    assert.equal(resolveDestinationTimeZone(c.code), c.tz);
  }

  const unknownInputs: Array<string | null | undefined> = ['jp', 'FR', 'US', 'xx', '', '   ', null, undefined];
  const probeUtc = new Date('2026-06-15T22:30:00Z');
  for (const bad of unknownInputs) {
    assert.equal(resolveKnownCountryId(bad), null, `Unknown country "${String(bad)}" must resolve to null`);
    assert.equal(getCountryTimeZoneStrict(bad), null, `Unknown country "${String(bad)}" must return null TZ`);
    assert.equal(resolveDestinationTimeZone(bad), null, `Unknown country "${String(bad)}" must return null destination TZ`);
    const parts = getDestinationNowParts(bad, probeUtc);
    assert.equal(parts.timeZone, null, `Unknown country "${String(bad)}" must never silently assign a destination TZ`);
    assert.equal(
      parts.isoDate,
      formatLocalCalendarDateIso(probeUtc),
      `Unknown country "${String(bad)}" must fall back to device-local calendar date`
    );
  }
  console.log('✓ 1. Four-country IANA timezone registry & strict unknown-country safety passed');

  // 2. Midnight boundary & hour === 24 normalization across all 4 destinations
  const midnightCest = new Date('2026-06-15T22:00:00Z'); // 00:00 CEST on 2026-06-16
  const afterMidnightCest = new Date('2026-06-15T22:30:00Z'); // 00:30 CEST on 2026-06-16
  const beforeMidnightCest = new Date('2026-06-15T21:59:00Z'); // 23:59 CEST on 2026-06-15
  const midnightCet = new Date('2026-01-15T23:00:00Z'); // 00:00 CET on 2026-01-16
  const afterMidnightCet = new Date('2026-01-15T23:30:00Z'); // 00:30 CET on 2026-01-16

  for (const c of FOUR_COUNTRIES) {
    const pMidCest = getDestinationNowParts(c.id, midnightCest);
    assert.equal(pMidCest.isoDate, '2026-06-16', `${c.code} midnight CEST date`);
    assert.equal(pMidCest.hour, 0, `${c.code} midnight CEST hour must normalize 24 -> 0`);
    assert.equal(pMidCest.minute, 0);
    assert.equal(pMidCest.minutesSinceMidnight, 0);
    assert.equal(pMidCest.timeZone, c.tz);

    const pAfterCest = getDestinationNowParts(c.id, afterMidnightCest);
    assert.equal(pAfterCest.isoDate, '2026-06-16', `${c.code} 22:30Z must be next calendar day in CEST`);
    assert.equal(pAfterCest.hour, 0);
    assert.equal(pAfterCest.minute, 30);

    const pBeforeCest = getDestinationNowParts(c.id, beforeMidnightCest);
    assert.equal(pBeforeCest.isoDate, '2026-06-15');
    assert.equal(pBeforeCest.hour, 23);
    assert.equal(pBeforeCest.minute, 59);

    const pMidCet = getDestinationNowParts(c.id, midnightCet);
    assert.equal(pMidCet.isoDate, '2026-01-16', `${c.code} midnight CET date`);
    assert.equal(pMidCet.hour, 0, `${c.code} midnight CET hour must normalize 24 -> 0`);
    assert.equal(pMidCet.minutesSinceMidnight, 0);

    const pAfterCet = getDestinationNowParts(c.id, afterMidnightCet);
    assert.equal(pAfterCet.isoDate, '2026-01-16', `${c.code} 23:30Z must be next calendar day in CET`);
    assert.equal(pAfterCet.hour, 0);
    assert.equal(pAfterCet.minute, 30);
  }
  console.log('✓ 2. Midnight boundary & hour 24 -> 00 normalization passed (all 4 countries)');

  // 3. Spring & Autumn DST transitions across all 4 destinations (2026)
  const springBefore = new Date('2026-03-29T00:30:00Z'); // 01:30 CET
  const springJump = new Date('2026-03-29T01:00:00Z'); // 03:00 CEST
  const springAfter = new Date('2026-03-29T01:30:00Z'); // 03:30 CEST
  const autumnFirst = new Date('2026-10-25T00:30:00Z'); // 02:30 CEST
  const autumnSecond = new Date('2026-10-25T01:30:00Z'); // 02:30 CET
  const autumnMidnight = new Date('2026-10-25T23:15:00Z'); // 00:15 CET next day

  for (const c of FOUR_COUNTRIES) {
    const sb = getDestinationNowParts(c.id, springBefore);
    assert.equal(sb.isoDate, '2026-03-29');
    assert.equal(sb.hour, 1);
    assert.equal(sb.minute, 30);

    const sj = getDestinationNowParts(c.id, springJump);
    assert.equal(sj.isoDate, '2026-03-29');
    assert.equal(sj.hour, 3);
    assert.equal(sj.minute, 0);

    const sa = getDestinationNowParts(c.id, springAfter);
    assert.equal(sa.isoDate, '2026-03-29');
    assert.equal(sa.hour, 3);
    assert.equal(sa.minute, 30);

    const af = getDestinationNowParts(c.id, autumnFirst);
    assert.equal(af.isoDate, '2026-10-25');
    assert.equal(af.hour, 2);
    assert.equal(af.minute, 30);

    const as = getDestinationNowParts(c.id, autumnSecond);
    assert.equal(as.isoDate, '2026-10-25');
    assert.equal(as.hour, 2);
    assert.equal(as.minute, 30);

    const am = getDestinationNowParts(c.id, autumnMidnight);
    assert.equal(am.isoDate, '2026-10-26');
    assert.equal(am.hour, 0);
    assert.equal(am.minute, 15);
  }
  console.log('✓ 3. Spring & Autumn DST transitions passed (all 4 countries)');

  // 4. Month-end, year-end, leap-day, and foreign-device-timezone isolation
  const janMonthEndUtc = new Date('2026-01-31T23:30:00Z'); // Feb 1 in CET
  const aprMonthEndUtc = new Date('2026-04-30T22:15:00Z'); // May 1 in CEST
  const yearEndUtc = new Date('2026-12-31T23:30:00Z'); // 2027-01-01 in CET
  const leapDayStartUtc = new Date('2028-02-28T23:30:00Z'); // 2028-02-29 in CET
  const leapDayEndUtc = new Date('2028-02-29T23:30:00Z'); // 2028-03-01 in CET
  const tokyoAheadUtc = new Date('2026-06-15T16:30:00Z'); // 18:30 CEST (still Jun 15), 01:30 JST (Jun 16)

  for (const c of FOUR_COUNTRIES) {
    assert.equal(getDestinationTodayIso(c.id, janMonthEndUtc), '2026-02-01');
    assert.equal(getDestinationTodayIso(c.id, aprMonthEndUtc), '2026-05-01');
    assert.equal(getDestinationTodayIso(c.id, yearEndUtc), '2027-01-01');
    assert.equal(getDestinationTodayIso(c.id, leapDayStartUtc), '2028-02-29');
    assert.equal(getDestinationTodayIso(c.id, leapDayEndUtc), '2028-03-01');
    assert.equal(getDestinationTodayIso(c.id, tokyoAheadUtc), '2026-06-15');
  }
  console.log('✓ 4. Month-end, year-end, leap-day & foreign-device-timezone isolation passed');

  // 5. ICS all-day date range & RFC 5545 escaping consistency
  assert.deepEqual(buildIcsAllDayDateRange('2026-01-31', 'serbia'), {
    startDateStr: '20260131',
    endDateStr: '20260201',
  });
  assert.deepEqual(buildIcsAllDayDateRange('2026-02-28', 'croatia'), {
    startDateStr: '20260228',
    endDateStr: '20260301',
  });
  assert.deepEqual(buildIcsAllDayDateRange('2028-02-29', 'hungary'), {
    startDateStr: '20280229',
    endDateStr: '20280301',
  });
  assert.deepEqual(buildIcsAllDayDateRange('2026-12-31', 'montenegro'), {
    startDateStr: '20261231',
    endDateStr: '20270101',
  });
  assert.deepEqual(buildIcsAllDayDateRange(undefined, 'montenegro', afterMidnightCest), {
    startDateStr: '20260616',
    endDateStr: '20260617',
  });
  assert.equal(
    escapeIcsText('St. Sava, Belgrade; Line 1\nLine 2\r\nPath\\Test'),
    'St. Sava\\, Belgrade\\; Line 1\\nLine 2\\nPath\\\\Test'
  );
  assert.equal(escapeIcsText(''), '');
  console.log('✓ 5. ICS all-day date ranges (incl. month/year/leap-day) & RFC 5545 escaping passed');

  // 6. Explicit dates & existing saved itineraries preserved without shift
  const parsedFuture = parseLocalCalendarDate('2026-08-19');
  assert.ok(parsedFuture, 'Explicit future date must parse cleanly');
  assert.equal(formatLocalCalendarDateIso(parsedFuture!), '2026-08-19');
  const existingItinerary = [
    { id: 'rec-1', scheduledDate: '2026-05-03' },
    { id: 'rec-2', scheduledDate: '2026-08-19' },
    { id: 'rec-3', scheduledDate: undefined },
  ];
  assert.equal(
    computeItineraryFingerprint(existingItinerary),
    'rec-1@2026-05-03|rec-2@2026-08-19|rec-3@'
  );
  console.log('✓ 6. Explicit date & existing itinerary preservation passed');

  // 7. Offline weather advisory date fallback (zero network calls)
  const emptyDailyWeather: WeatherForecastBundle = {
    fetchedAt: Date.now(),
    quantizedLat: 47.5,
    quantizedLng: 19.05,
    current: {
      tempC: 22,
      apparentTempC: 22,
      weatherCode: 1,
      precipitationMm: 0,
      windSpeedKmh: 8,
      windGustsKmh: 12,
    },
    daily: [],
  };
  const huAdvisory = evaluateWeatherAdvisory(
    makeSampleRec({ id: 'hu-1', title: 'Buda Castle', countryCode: 'HU' }),
    emptyDailyWeather,
    { language: 'hu', countryId: 'hungary' }
  );
  assert.equal(huAdvisory.targetDate, getDestinationTodayIso('hungary'));

  const explicitDateAdvisory = evaluateWeatherAdvisory(
    makeSampleRec({ id: 'rs-1', title: 'Belgrade Fortress', countryCode: 'RS' }),
    emptyDailyWeather,
    { language: 'en', countryId: 'serbia', targetDate: '2026-09-20' }
  );
  assert.equal(explicitDateAdvisory.targetDate, '2026-09-20');

  const unknownCountryAdvisory = evaluateWeatherAdvisory(
    { id: 'custom-99', title: 'Unknown Place', category: 'History' },
    emptyDailyWeather,
    { language: 'en', countryId: 'zz' }
  );
  assert.equal(unknownCountryAdvisory.targetDate, getDestinationTodayIso(null));
  console.log('✓ 7. Offline weather advisory destination-date fallback & explicit-date preservation passed');

  // 8. Seven-language & four-country verification (plannerDates + timeBoxedPlanEngine + EXPO coordinates untouched)
  for (const lang of SEVEN_LANGUAGES) {
    const display = formatPlannerDisplayDate('2026-06-15', lang);
    assert.ok(display.length >= 4, `Display date must be non-empty for ${lang}`);
  }
  const huDisplay = formatPlannerDisplayDate('2026-06-15', 'hu');
  assert.ok(
    /hétfő|jún/i.test(huDisplay) && !/Monday|Jun\b/.test(huDisplay),
    `Expected Hungarian display date, got: "${huDisplay}"`
  );

  // Verify all 22 hubs have all 7 language labels AND EXPO 2027 coordinates remain frozen
  const allHubs = Object.values(PLAN_START_HUBS);
  assert.equal(allHubs.length, 22, 'Expected all 22 start hubs');
  for (const hub of allHubs) {
    for (const lang of SEVEN_LANGUAGES) {
      assert.ok(
        typeof hub.labels[lang] === 'string' && hub.labels[lang].trim().length > 0,
        `Hub ${hub.id} missing non-empty label for language "${lang}"`
      );
    }
  }
  assert.deepEqual(
    PLAN_START_HUBS.expo_2027.coords,
    { lat: 44.7176, lng: 20.2794 },
    'EXPO 2027 hub coordinates must remain completely unchanged in Gate 3A'
  );

  // Verify Hungarian + all 7 languages across all 4 countries in timeBoxedPlanEngine
  const sampleRecsByCountry: Record<CountryId, Recommendation[]> = {
    serbia: [
      makeSampleRec({
        id: 'rs-fortress',
        title: 'Belgrade Fortress',
        category: 'History',
        coordinates: { lat: 44.823, lng: 20.45 },
        estimatedCost: '€10–€20',
        countryCode: 'RS',
      }),
      makeSampleRec({
        id: 'rs-rakia',
        title: 'Rakia Bar Belgrade',
        category: 'Gastronomy',
        coordinates: { lat: 44.818, lng: 20.456 },
        estimatedCost: '€25–€40',
        countryCode: 'RS',
      }),
    ],
    montenegro: [
      makeSampleRec({
        id: 'me-kotor',
        title: 'Kotor Old Town',
        category: 'History',
        coordinates: { lat: 42.4247, lng: 18.7712 },
        estimatedCost: '€15–€25',
        countryCode: 'ME',
      }),
      makeSampleRec({
        id: 'me-perast',
        title: 'Perast & Our Lady of the Rocks',
        category: 'Nature',
        coordinates: { lat: 42.4867, lng: 18.6989 },
        estimatedCost: '€20–€35',
        countryCode: 'ME',
      }),
    ],
    croatia: [
      makeSampleRec({
        id: 'hr-zagreb',
        title: 'Zagreb Upper Town & Dolac',
        category: 'History',
        coordinates: { lat: 45.815, lng: 15.977 },
        estimatedCost: '€15–€30',
        countryCode: 'HR',
      }),
      makeSampleRec({
        id: 'hr-samobor',
        title: 'Samobor & Plešivica',
        category: 'Gastronomy',
        coordinates: { lat: 45.801, lng: 15.711 },
        estimatedCost: '€25–€45',
        countryCode: 'HR',
      }),
    ],
    hungary: [
      makeSampleRec({
        id: 'hu-castle',
        title: 'Buda Castle & Fisherman’s Bastion',
        category: 'History',
        coordinates: { lat: 47.502, lng: 19.034 },
        estimatedCost: '€15–€30',
        countryCode: 'HU',
      }),
      makeSampleRec({
        id: 'hu-spa',
        title: 'Széchenyi Thermal Spa',
        category: 'Wellbeing',
        coordinates: { lat: 47.5186, lng: 19.0823 },
        estimatedCost: '€30–€45',
        countryCode: 'HU',
      }),
    ],
  };

  for (const c of FOUR_COUNTRIES) {
    const countryHubs = getPlanStartHubsForCountry(c.id);
    assert.ok(countryHubs.length > 0);
    const startHubId =
      c.id === 'montenegro' ? 'kotor_old_town' : countryHubs[0].id;

    for (const lang of SEVEN_LANGUAGES) {
      const plans = generateTimeBoxedPlans(sampleRecsByCountry[c.id], {
        countryId: c.id,
        hours: 4,
        startHubId,
        mobility: 'no_car',
        language: lang,
        targetMonth: 6,
      });
      assert.ok(plans.length >= 1, `Expected >= 1 plan for ${c.code}/${lang}`);
      const first = plans[0];
      assert.ok(first.editorialTitle.length > 3, `Title missing for ${c.code}/${lang}`);
      assert.ok(first.totalTimeLabel.length > 2, `totalTimeLabel missing for ${c.code}/${lang}`);
      assert.ok(first.compactTimeLabel.length > 2, `compactTimeLabel missing for ${c.code}/${lang}`);
      assert.ok(first.travelAndReturnSummary.length > 5, `travelAndReturnSummary missing for ${c.code}/${lang}`);
      assert.ok(first.compactTravelSummary.length > 5, `compactTravelSummary missing for ${c.code}/${lang}`);
      assert.ok(first.startHubLabel.length > 2, `startHubLabel missing for ${c.code}/${lang}`);

      if (lang === 'hu') {
        assert.match(first.totalTimeLabel, /ó|perc/, `HU totalTimeLabel must be Hungarian: ${first.totalTimeLabel}`);
        assert.match(first.compactTimeLabel, /ó|perc/, `HU compactTimeLabel must be Hungarian: ${first.compactTimeLabel}`);
        assert.match(
          first.travelAndReturnSummary,
          /perc.*visszaút/,
          `HU travelAndReturnSummary must be Hungarian: ${first.travelAndReturnSummary}`
        );
        assert.match(
          first.compactTravelSummary,
          /oda-vissza/,
          `HU compactTravelSummary must be Hungarian: ${first.compactTravelSummary}`
        );
        assert.ok(
          !first.travelAndReturnSummary.includes('each way'),
          `HU travel summary leaked English: ${first.travelAndReturnSummary}`
        );
        assert.ok(
          first.compactSpendLabel && first.compactSpendLabel.startsWith('Kb. '),
          `HU compactSpendLabel must use "Kb. ": ${first.compactSpendLabel}`
        );
        assert.ok(
          first.tailorDraft.notes.includes('órás terv'),
          `HU tailorDraft note must be Hungarian: ${first.tailorDraft.notes}`
        );
      }
    }
  }

  // Verify Hungarian advance guidance and empty-stops fallback title
  const huSpaGuidance = classifyAdvanceGuidance([sampleRecsByCountry.hungary[1]], 'hu');
  assert.equal(huSpaGuidance.materialNotice, 'Előzetes foglalás szükséges');
  assert.ok(huSpaGuidance.beforeYouGoNote?.includes('időpont-egyeztetés'));
  assert.equal(buildGroundedEditorialTitle([], 'hu', undefined, 'hungary'), 'Magyarországi kirándulás');
  console.log('✓ 8. All 7 languages × 4 countries (including full Hungarian support) & frozen EXPO coords passed');

  // 9. Source-level regression guards on App.tsx, PlanCard.tsx, inquiryService.ts, weatherAdvisoryService.ts
  const rootDir = process.cwd();
  const appSource = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
  const planCardSource = fs.readFileSync(path.join(rootDir, 'src/components/PlanCard.tsx'), 'utf8');
  const inquirySource = fs.readFileSync(path.join(rootDir, 'src/lib/inquiryService.ts'), 'utf8');
  const weatherSource = fs.readFileSync(path.join(rootDir, 'src/lib/weatherAdvisoryService.ts'), 'utf8');

  assert.ok(
    !appSource.includes('tomorrow.setDate(tomorrow.getDate() + 1)'),
    'App.tsx must no longer hardcode tomorrow in addBundleToPlan'
  );
  assert.ok(
    appSource.includes('const addBundleToPlan = (bundleRecIds: string[], targetDate?: string): boolean =>'),
    'App.tsx addBundleToPlan must accept optional targetDate'
  );
  assert.ok(
    appSource.includes('onAddBundle(ids, getDestinationTodayIso(activeCountryId))'),
    'App.tsx today-plan handlers must pass destination-local today ISO'
  );
  assert.ok(
    appSource.includes('onSchedule(getDestinationTodayIso(selectedCountryId), true);'),
    'App.tsx DetailsScreen.handleAdd must pass canonical destination-local YYYY-MM-DD'
  );
  assert.ok(
    appSource.includes('buildIcsAllDayDateRange(item.scheduledDate, activeCountryId)'),
    'App.tsx bulk ICS export must use shared buildIcsAllDayDateRange'
  );
  assert.ok(
    appSource.includes("icsContent.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`);"),
    'App.tsx bulk ICS export must preserve genuine UTC DTSTAMP'
  );

  assert.ok(
    planCardSource.includes('buildIcsAllDayDateRange(item.scheduledDate, resolvedItemCountry)'),
    'PlanCard.tsx single ICS export must use shared buildIcsAllDayDateRange'
  );
  assert.ok(
    planCardSource.includes('SUMMARY:${escapeIcsText(itemTitle)}') &&
      planCardSource.includes('LOCATION:${escapeIcsText(itemLocation)}'),
    'PlanCard.tsx single ICS export must escape SUMMARY and LOCATION via escapeIcsText'
  );
  assert.ok(
    planCardSource.includes("`DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`"),
    'PlanCard.tsx single ICS export must preserve genuine UTC DTSTAMP'
  );
  assert.ok(
    !planCardSource.includes("new Date().toISOString().split('T')[0]"),
    'PlanCard.tsx must not use UTC toISOString date split for calendar dates'
  );
  assert.ok(
    planCardSource.includes("hu: ['Január', 'Február'") &&
      planCardSource.includes('google_title: "Google Naptár"'),
    'PlanCard.tsx calendar picker & modal must include Hungarian labels'
  );

  assert.ok(
    !inquirySource.includes("preferredDate || new Date().toISOString().split('T')[0]"),
    'inquiryService.ts must not fall back to UTC toISOString date split'
  );
  assert.ok(
    inquirySource.includes('preferredDate || getDestinationTodayIso(dateCountryHint)'),
    'inquiryService.ts must use destination-local today ISO fallback'
  );

  assert.ok(
    !weatherSource.includes('new Date().toISOString().slice(0, 10)'),
    'weatherAdvisoryService.ts must not use UTC toISOString date slice'
  );
  assert.ok(
    weatherSource.includes('const fallbackTodayIso = getDestinationTodayIso(resolvedCountry);'),
    'weatherAdvisoryService.ts must use destination-local today ISO fallback'
  );
  console.log('✓ 9. Source-level regression guards passed across App, PlanCard, inquiryService & weatherAdvisoryService');

  console.log('ALL PHASE 1 GATE 3A TESTS PASSED ✓');
}

runTests();
