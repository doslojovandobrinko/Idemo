/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Recommendation } from '../types';
import {
  CANONICAL_JOURNEY_HUBS,
  buildJourneyOriginContextFromLeg,
  buildPrivacySafeIcsJourneyLines,
  containsRawCoordinates,
  formatContextualTravelTime,
  formatLegOriginHeadline,
  formatLegTravelSummary,
  formatReturnLegSummary,
  getActiveCanonicalHubsForCountry,
  getGenericStartingAreaLabel,
  getLocalizedHubLabel,
  isHubIdActive,
  isLiveGpsOriginLabel,
  isSensitiveMedicalLocationLabel,
  isSensitiveMedicalRecommendation,
  readSanitizedPersistedOrigin,
  resolveCanonicalHub,
  resolveCanonicalHubId,
  resolveConsecutiveJourneyLegs,
  resolvePrivacySafeExportTravelTime,
  sanitizeOriginForExport,
  sanitizeOriginForPartnerPrefill,
  sanitizeOriginForPersistence,
  sanitizeSharedUrlForPrivacy,
  type JourneyOriginContext,
  type PersistedJourneyOriginMeta,
  type ScheduledJourneyItem,
} from '../lib/journeyOrigin';
import {
  BASE_LOCATION_HUBS,
  getAvailableBaseLocationHubs,
  locationService,
} from '../lib/locationService';
import {
  BASE_HUBS,
  getBaseHubsForCountry,
  resolveLocalTransitForRecommendation,
} from '../lib/areaAndTransitHelper';
import {
  PLAN_START_HUBS,
  generateTimeBoxedPlans,
  getDefaultStartHubForCountry,
  getPlanStartHubsForCountry,
} from '../lib/timeBoxedPlanEngine';
import { safeStorage } from '../lib/safeStorage';
import { buildIcsAllDayDateRange, escapeIcsText } from '../lib/plannerDates';

import { en as EN_LOCALE } from '../data/translations/locales/en';
import { sr as SR_LOCALE } from '../data/translations/locales/sr';
import { hu as HU_LOCALE } from '../data/translations/locales/hu';
import { de as DE_LOCALE } from '../data/translations/locales/de';
import { es as ES_LOCALE } from '../data/translations/locales/es';
import { ru as RU_LOCALE } from '../data/translations/locales/ru';
import { zh as ZH_LOCALE } from '../data/translations/locales/zh';

function makeRec(overrides: Partial<Recommendation> & { id: string }): Recommendation {
  const { id, ...rest } = overrides;
  return {
    id,
    title: overrides.title || `Experience ${id}`,
    category: overrides.category || 'Culture',
    location: overrides.location || 'Belgrade, Serbia',
    shortDescription: overrides.shortDescription || 'Curated cultural experience.',
    longDescription: overrides.longDescription || 'Curated cultural experience in full detail.',
    image: overrides.image || '/images/sample.jpg',
    duration: overrides.duration || '2 hours',
    travelTime: overrides.travelTime || '25 min from Republic Square',
    preferredTransport: overrides.preferredTransport || 'Taxi',
    estimatedCost: overrides.estimatedCost || '€20 - €35',
    coordinateX: overrides.coordinateX ?? 0,
    coordinateY: overrides.coordinateY ?? 0,
    coordinates: overrides.coordinates || { lat: 44.8231, lng: 20.4503 },
    countryCode: overrides.countryCode || 'RS',
    ...rest,
    travelTimeMinutes: overrides.travelTimeMinutes ?? 25,
  } as Recommendation;
}

const SERBIA_RECS: Recommendation[] = [
  makeRec({
    id: 'rs-kalemegdan',
    title: 'Kalemegdan Fortress Walk',
    category: 'History',
    location: 'Belgrade Historic Center',
    coordinates: { lat: 44.8231, lng: 20.4503 },
    travelTime: '12 min walk from Republic Square',
    estimatedCost: 'Free',
    recommendedVisitDuration: 90,
    countryCode: 'RS',
  }),
  makeRec({
    id: 'rs-zemun-quay',
    title: 'Zemun Danube Promenade & Gardoš',
    category: 'Culture',
    location: 'Zemun, Belgrade',
    coordinates: { lat: 44.8482, lng: 20.4096 },
    travelTime: '22 min from Republic Square',
    estimatedCost: '€15 - €25',
    recommendedVisitDuration: 90,
    countryCode: 'RS',
  }),
  makeRec({
    id: 'rs-ada-river',
    title: 'Ada Ciganlija Lakeside Stroll',
    category: 'Nature',
    location: 'Sava River, Belgrade',
    coordinates: { lat: 44.7897, lng: 20.4071 },
    travelTime: '20 min from Republic Square',
    estimatedCost: '€10 - €20',
    recommendedVisitDuration: 75,
    countryCode: 'RS',
  }),
];

const MONTENEGRO_RECS: Recommendation[] = [
  makeRec({
    id: 'me-perast',
    title: 'Perast & Our Lady of the Rocks',
    category: 'History',
    location: 'Boka Bay, Montenegro',
    coordinates: { lat: 42.4867, lng: 18.6989 },
    travelTime: '1h 35m from Podgorica',
    countryCode: 'ME',
  }),
  makeRec({
    id: 'me-budva-citadel',
    title: 'Budva Old Town Citadel',
    category: 'Culture',
    location: 'Budva, Montenegro',
    coordinates: { lat: 42.2775, lng: 18.8384 },
    travelTime: '1h 10m from Podgorica',
    countryCode: 'ME',
  }),
];

const CROATIA_RECS: Recommendation[] = [
  makeRec({
    id: 'hr-lokrum',
    title: 'Lokrum Island Botanical Reserve',
    category: 'Nature',
    location: 'Dubrovnik, Croatia',
    coordinates: { lat: 42.6263, lng: 18.1202 },
    travelTime: '6h from Zagreb',
    countryCode: 'HR',
  }),
  makeRec({
    id: 'hr-gornji-grad',
    title: 'Zagreb Upper Town & Lotrščak Tower',
    category: 'History',
    location: 'Zagreb, Croatia',
    coordinates: { lat: 45.8146, lng: 15.9732 },
    travelTime: '8 min walk from Zagreb Center',
    countryCode: 'HR',
  }),
];

const HUNGARY_RECS: Recommendation[] = [
  makeRec({
    id: 'hu-szentendre',
    title: 'Szentendre Riverside Galleries',
    category: 'Art',
    location: 'Danube Bend, Hungary',
    coordinates: { lat: 47.6694, lng: 19.0756 },
    travelTime: '35 min from Budapest',
    countryCode: 'HU',
  }),
  makeRec({
    id: 'hu-tihany-abbey',
    title: 'Tihany Benedictine Abbey & Lavender Hills',
    category: 'Culture',
    location: 'Lake Balaton, Hungary',
    coordinates: { lat: 46.9141, lng: 17.8892 },
    travelTime: '1h 50m from Budapest',
    countryCode: 'HU',
  }),
];

let passedCount = 0;

function runCase(name: string, fn: () => void): void {
  locationService.__resetForTests();
  fn();
  passedCount += 1;
  console.log(`✓ [${passedCount}] ${name}`);
}

function runAllGate3BTests(): void {
  console.log('--- PHASE 1 GATE 3B: JOURNEY ORIGIN CONTINUITY, PRIVACY & EXPORT CONSISTENCY ---');

  // =========================================================================
  // A. END-TO-END ORIGIN CONTINUITY
  // =========================================================================
  runCase(
    'A1. End-to-End Origin Continuity: New Belgrade propagates Planner -> Details -> Local Transit -> Saved Schedule -> PDF/Print/ICS -> Partner Pickup',
    () => {
      const plans = generateTimeBoxedPlans(
        SERBIA_RECS,
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'new_belgrade',
          mobility: 'no_car',
          language: 'en',
        },
        3
      );
      assert.ok(plans.length > 0, 'Expected at least 1 generated plan');
      const chosenPlan = plans[0];
      assert.ok(chosenPlan.originContext, 'Expected chosenPlan.originContext');
      const originCtx = chosenPlan.originContext;

      // 1. Planner origin context & allowlist-sanitized persisted metadata
      assert.equal(originCtx.hubId, 'new_belgrade');
      assert.equal(originCtx.countryId, 'serbia');
      assert.ok(originCtx.label.includes('New Belgrade'));
      assert.ok(chosenPlan.persistedOriginMeta, 'Expected persistedOriginMeta');
      assert.equal(chosenPlan.persistedOriginMeta?.hubId, 'new_belgrade');
      assert.equal((chosenPlan.persistedOriginMeta as unknown as Record<string, unknown>).coords, undefined);

      // 2. Recommendation Details & LocalTransitCard stateless calculation
      const firstStop = chosenPlan.stops[0];
      const localTransit = resolveLocalTransitForRecommendation(
        firstStop.coordinates,
        'serbia',
        originCtx
      );
      assert.equal(localTransit.usingJourneyOrigin, true);
      assert.ok(localTransit.transit.originLabelEn.includes('New Belgrade'));
      assert.ok(!localTransit.transit.originLabelEn.includes('Republic Square'));

      const contextualTravel = formatContextualTravelTime(
        localTransit.transit,
        localTransit.effectiveOriginLabel,
        'en'
      );
      assert.ok(contextualTravel.includes('New Belgrade'));
      assert.ok(!contextualTravel.includes('Republic Square'));

      // 3. Saved idemo_schedule items preserve sanitized persisted origin
      const safeOrigin = sanitizeOriginForPersistence(chosenPlan.persistedOriginMeta, 'serbia');
      assert.equal(safeOrigin?.hubId, 'new_belgrade');
      const savedItems: ScheduledJourneyItem[] = chosenPlan.stops.map((s) => ({
        ...s,
        scheduledDate: '2026-12-23',
        isAvailable: true,
        ...(safeOrigin ? { journeyOrigin: safeOrigin } : {}),
      }));

      // 4. Consecutive leg resolution -> PDF/Print & Single/Bulk ICS exports
      const legs = resolveConsecutiveJourneyLegs(savedItems, 'serbia', 'en');
      const leg0 = legs.get(savedItems[0].id);
      assert.ok(leg0, 'Expected resolved leg0');
      assert.equal(leg0.hasExplicitJourneyContext, true);
      assert.equal(leg0.legKind, 'departure');
      assert.ok(leg0.originLabel.includes('New Belgrade'));

      const pdfSummary = formatLegTravelSummary(leg0, 'en', EN_LOCALE, true) || '';
      assert.ok(pdfSummary.includes('New Belgrade'));
      assert.ok(!pdfSummary.includes('Republic Square'));

      const icsLines = buildPrivacySafeIcsJourneyLines(leg0, 'en', EN_LOCALE);
      assert.ok(icsLines.join('\n').includes('New Belgrade'));
      assert.ok(!icsLines.join('\n').includes('Republic Square'));

      // Single ICS date range compatibility with Gate 3A
      const dateRange = buildIcsAllDayDateRange(savedItems[0].scheduledDate, 'serbia');
      assert.equal(dateRange.startDateStr, '20261223');
      assert.equal(dateRange.endDateStr, '20261224');
      assert.ok(escapeIcsText(icsLines.join('\n')).includes('New Belgrade'));

      // 5. Partner pickup prefill: public hub New Belgrade is prefilled and editable
      const pickupPrefill = sanitizeOriginForPartnerPrefill(
        savedItems[0].journeyOrigin,
        'serbia',
        'en'
      );
      assert.equal(pickupPrefill.requiresConfirmation, false);
      assert.ok(pickupPrefill.pickupPlace.includes('New Belgrade'));
      assert.ok(chosenPlan.tailorDraft.pickupPlace.includes('New Belgrade'));
    }
  );

  // =========================================================================
  // B. MULTI-ORIGIN & 4-COUNTRY TESTS (RS, ME, HR, HU)
  // =========================================================================
  const multiCountryMatrix: Array<{
    countryId: 'serbia' | 'montenegro' | 'croatia' | 'hungary';
    hubId: string;
    rec: Recommendation;
    expected: string;
  }> = [
    { countryId: 'serbia', hubId: 'city_center', rec: SERBIA_RECS[0], expected: 'City Center' },
    { countryId: 'serbia', hubId: 'new_belgrade', rec: SERBIA_RECS[1], expected: 'New Belgrade' },
    { countryId: 'serbia', hubId: 'zemun', rec: SERBIA_RECS[0], expected: 'Zemun' },
    { countryId: 'serbia', hubId: 'expo_2027', rec: SERBIA_RECS[2], expected: 'EXPO 2027' },
    { countryId: 'montenegro', hubId: 'kotor_old_town', rec: MONTENEGRO_RECS[0], expected: 'Kotor' },
    { countryId: 'montenegro', hubId: 'budva_riviera', rec: MONTENEGRO_RECS[1], expected: 'Budva' },
    { countryId: 'montenegro', hubId: 'podgorica_hub', rec: MONTENEGRO_RECS[0], expected: 'Podgorica' },
    { countryId: 'croatia', hubId: 'dubrovnik_old_town', rec: CROATIA_RECS[0], expected: 'Dubrovnik' },
    { countryId: 'croatia', hubId: 'zagreb_ban_jelacic', rec: CROATIA_RECS[1], expected: 'Zagreb' },
    { countryId: 'hungary', hubId: 'budapest_deak', rec: HUNGARY_RECS[0], expected: 'Budapest' },
    { countryId: 'hungary', hubId: 'balaton_tihany_hub', rec: HUNGARY_RECS[1], expected: 'Balaton' },
  ];

  for (const entry of multiCountryMatrix) {
    runCase(
      `B. Multi-Origin (${entry.countryId} / ${entry.hubId}): canonical origin & transit metrics`,
      () => {
        const hub = resolveCanonicalHub(entry.hubId, entry.countryId);
        assert.ok(hub, `Expected canonical hub for ${entry.countryId}/${entry.hubId}`);
        assert.equal(hub.countryId, entry.countryId);

        const localizedLabel = getLocalizedHubLabel(hub.canonicalId, 'en', entry.countryId);
        assert.ok(localizedLabel && localizedLabel.includes(entry.expected));

        const ctx: JourneyOriginContext = {
          source: 'hub',
          countryId: entry.countryId,
          hubId: hub.canonicalId,
          label: localizedLabel,
          labels: hub.labels,
          coords: hub.coords,
          legKind: 'departure',
        };

        const res = resolveLocalTransitForRecommendation(
          entry.rec.coordinates,
          entry.countryId,
          ctx
        );
        assert.equal(res.usingJourneyOrigin, true);
        assert.equal(res.transit.activeCountryId, entry.countryId);
        assert.ok(res.transit.originLabelEn.includes(entry.expected));
        assert.ok(res.transit.distanceKm >= 0);
        assert.ok(res.transit.drivingMins >= 4);
      }
    );
  }

  // =========================================================================
  // C. CONSECUTIVE LEGS & DYNAMIC RECALCULATION
  // =========================================================================
  runCase(
    'C1. Consecutive Legs, Return Leg & Reorder/Removal/Unavailable Dynamic Recalculation',
    () => {
      const originMeta = sanitizeOriginForPersistence(
        {
          schemaVersion: 1,
          source: 'hub',
          countryId: 'serbia',
          hubId: 'new_belgrade',
          publicLabel: 'New Belgrade',
          mobility: 'no_car',
          planBundleId: 'tbplan_new_belgrade_4h_c1_bundle',
        },
        'serbia'
      );
      assert.ok(originMeta, 'Expected sanitized originMeta');

      const items: ScheduledJourneyItem[] = SERBIA_RECS.map((rec) => ({
        ...rec,
        scheduledDate: '2026-12-23',
        isAvailable: true,
        journeyOrigin: originMeta,
      }));

      const legs = resolveConsecutiveJourneyLegs(items, 'serbia', 'en');
      const l1 = legs.get('rs-kalemegdan');
      const l2 = legs.get('rs-zemun-quay');
      const l3 = legs.get('rs-ada-river');
      assert.ok(l1 && l2 && l3);

      assert.equal(l1.legKind, 'departure');
      assert.ok(l1.originLabel.includes('New Belgrade'));
      assert.equal(l1.returnLeg, undefined);

      assert.equal(l2.legKind, 'previous_stop');
      assert.equal(l2.previousStopId, 'rs-kalemegdan');
      assert.equal(l2.previousStopTitle, 'Kalemegdan Fortress Walk');
      assert.equal(l2.returnLeg, undefined);

      assert.equal(l3.legKind, 'previous_stop');
      assert.equal(l3.previousStopId, 'rs-zemun-quay');
      assert.ok(l3.returnLeg);
      assert.ok(l3.returnLeg.destinationLabel.includes('New Belgrade'));
      assert.ok(l3.returnLeg.distanceKm > 0);

      // Build transient context from leg 2 for clicking into DetailsScreen
      const leg2Ctx = buildJourneyOriginContextFromLeg(l2, 'en');
      assert.equal(leg2Ctx?.legKind, 'previous_stop');
      assert.equal(leg2Ctx?.previousStopTitle, 'Kalemegdan Fortress Walk');

      // Reorder: swap Stop 1 and Stop 2 -> legs dynamically recalculate with zero stale metadata
      const reordered: ScheduledJourneyItem[] = [items[1], items[0], items[2]];
      const reorderedLegs = resolveConsecutiveJourneyLegs(reordered, 'serbia', 'en');
      assert.equal(reorderedLegs.get('rs-zemun-quay')?.legKind, 'departure');
      assert.equal(reorderedLegs.get('rs-kalemegdan')?.legKind, 'previous_stop');
      assert.equal(reorderedLegs.get('rs-kalemegdan')?.previousStopId, 'rs-zemun-quay');

      // Remove Stop 1 -> Stop 2 becomes departure leg, Stop 3 chains from Stop 2
      const afterRemoval = items.slice(1);
      const removedLegs = resolveConsecutiveJourneyLegs(afterRemoval, 'serbia', 'en');
      assert.equal(removedLegs.get('rs-zemun-quay')?.legKind, 'departure');
      assert.equal(removedLegs.get('rs-ada-river')?.previousStopId, 'rs-zemun-quay');
      assert.ok(removedLegs.get('rs-ada-river')?.returnLeg?.destinationLabel.includes('New Belgrade'));

      // Unavailable / archived stop skipped from leg chaining
      const withUnavailable: ScheduledJourneyItem[] = [
        items[0],
        { ...items[1], isAvailable: false },
        items[2],
      ];
      const availLegs = resolveConsecutiveJourneyLegs(withUnavailable, 'serbia', 'en');
      assert.equal(availLegs.get('rs-zemun-quay')?.isAvailable, false);
      assert.equal(availLegs.get('rs-ada-river')?.previousStopId, 'rs-kalemegdan');
      assert.ok(availLegs.get('rs-ada-river')?.returnLeg?.destinationLabel.includes('New Belgrade'));
    }
  );

  // =========================================================================
  // D. GLOBAL PREFERENCE PROTECTION
  // =========================================================================
  runCase(
    'D1. Global Preference Protection: Planner overrides never mutate locationService state or safeStorage',
    () => {
      locationService.setSelectedHub('zemun');
      const stateBefore = { ...locationService.getState() };
      const originBefore = { ...locationService.getActiveOrigin('serbia') };
      const storedHubBefore = safeStorage.getItem('idemo_visitor_hub_v1');
      const storedCoordsBefore = safeStorage.getItem('idemo_visitor_coords_v1');

      const plans = generateTimeBoxedPlans(
        SERBIA_RECS,
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'new_belgrade',
          mobility: 'with_car',
          language: 'en',
        },
        3
      );
      resolveLocalTransitForRecommendation(
        SERBIA_RECS[0].coordinates,
        'serbia',
        plans[0].originContext
      );
      locationService.calculateTransitFromOrigin(
        {
          coords: { lat: 44.8125, lng: 20.4152 },
          labelEn: 'New Belgrade',
        },
        SERBIA_RECS[2].coordinates,
        'serbia'
      );

      assert.deepEqual(locationService.getState(), stateBefore);
      assert.deepEqual(locationService.getActiveOrigin('serbia'), originBefore);
      assert.equal(safeStorage.getItem('idemo_visitor_hub_v1'), storedHubBefore);
      assert.equal(safeStorage.getItem('idemo_visitor_coords_v1'), storedCoordsBefore);
    }
  );

  // =========================================================================
  // E. GPS PRIVACY, SENSITIVE MEDICAL ANCHORS & EXPLICIT CONFIRMATION
  // =========================================================================
  const SYNTHETIC_GPS_COORDS = '44.812345, 20.456789';
  const SYNTHETIC_GPS_ADDRESS = 'My Live Location — Bulevar Mihajla Pupina 115 (44.812345, 20.456789)';
  const SYNTHETIC_MEDICAL_CLINIC = 'Belgrade Dental Aesthetics Clinic — Private Surgery Center';

  runCase('E1. Privacy Detectors: raw coordinates, live GPS labels, sensitive medical labels', () => {
    assert.equal(containsRawCoordinates(SYNTHETIC_GPS_COORDS), true);
    assert.equal(containsRawCoordinates('New Belgrade'), false);
    assert.equal(isLiveGpsOriginLabel('Your Live Location'), true);
    assert.equal(isLiveGpsOriginLabel('My Current Location'), true);
    assert.equal(isSensitiveMedicalLocationLabel(SYNTHETIC_MEDICAL_CLINIC), true);
    assert.equal(isSensitiveMedicalLocationLabel('New Belgrade'), false);
  });

  runCase(
    'E2. Privacy Protection: blocks live GPS, raw coordinates & medical recovery anchors from persistence, exports, partner prefill & shared URLs',
    () => {
      // 1. Live GPS blocked from persistence
      const persistedGps = sanitizeOriginForPersistence(
        {
          source: 'live_gps',
          countryId: 'serbia',
          label: SYNTHETIC_GPS_ADDRESS,
          coords: { lat: 44.812345, lng: 20.456789 },
        },
        'serbia'
      );
      assert.equal(persistedGps, undefined);

      // 2. Medical recovery anchor blocked from persistence
      const persistedMed = sanitizeOriginForPersistence(
        {
          source: 'medical_recovery',
          countryId: 'serbia',
          label: SYNTHETIC_MEDICAL_CLINIC,
          coords: { lat: 44.801, lng: 20.461 },
        },
        'serbia'
      );
      assert.equal(persistedMed, undefined);

      // 3. Unconfirmed custom pickup blocked from persistence
      const persistedUnconfirmedCustom = sanitizeOriginForPersistence(
        {
          source: 'custom_pickup',
          countryId: 'serbia',
          label: 'Apartment 4B, Dorćol',
          visitorConfirmedDisclosure: false,
        },
        'serbia'
      );
      assert.equal(persistedUnconfirmedCustom, undefined);

      // 4. Confirmed custom pickup WITHOUT raw coords or medical wording allowed, coords stripped
      const persistedConfirmedCustom = sanitizeOriginForPersistence(
        {
          source: 'custom_pickup',
          countryId: 'serbia',
          label: 'Hotel Square Nine Lobby',
          visitorConfirmedDisclosure: true,
          coords: { lat: 44.819, lng: 20.458 },
        },
        'serbia'
      );
      assert.ok(persistedConfirmedCustom);
      assert.equal(persistedConfirmedCustom.publicLabel, 'Hotel Square Nine Lobby');
      assert.equal((persistedConfirmedCustom as unknown as Record<string, unknown>).coords, undefined);
      assert.ok(!JSON.stringify(persistedConfirmedCustom).includes('44.819'));

      // 5. Export sanitization returns null for GPS and medical clinic labels
      const gpsExport = sanitizeOriginForExport(
        {
          source: 'live_gps',
          countryId: 'serbia',
          label: SYNTHETIC_GPS_ADDRESS,
          coords: { lat: 44.812345, lng: 20.456789 },
        },
        'serbia',
        'en'
      );
      assert.equal(gpsExport, null);

      const medExport = sanitizeOriginForExport(
        {
          source: 'medical_recovery',
          countryId: 'serbia',
          label: SYNTHETIC_MEDICAL_CLINIC,
          coords: { lat: 44.801, lng: 20.461 },
        },
        'serbia',
        'en'
      );
      assert.equal(medExport, null);

      // 6. TimeBoxedPlanEngine with live GPS / medical recovery never leaks into persistedOriginMeta or tailorDraft
      locationService.__simulateLivePositionForTests(
        { lat: 44.812345, lng: 20.456789 },
        { forceEmit: true }
      );
      const gpsPlans = generateTimeBoxedPlans(
        SERBIA_RECS,
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'live_gps',
          mobility: 'no_car',
          language: 'en',
        },
        2
      );
      assert.ok(gpsPlans.length > 0);
      assert.equal(gpsPlans[0].persistedOriginMeta, undefined);
      assert.equal(gpsPlans[0].tailorDraft.pickupPlace, '');
      assert.ok(!gpsPlans[0].tailorDraft.notes.includes('44.812345'));
      assert.ok(!gpsPlans[0].tailorDraft.notes.includes('Your Live Location'));

      const medPlans = generateTimeBoxedPlans(
        SERBIA_RECS,
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'new_belgrade',
          mobility: 'no_car',
          language: 'en',
          customOrigin: {
            coords: { lat: 44.801234, lng: 20.461234 },
            label: SYNTHETIC_MEDICAL_CLINIC,
          },
          recoveryPace: 'gentle_calm',
        },
        2
      );
      assert.ok(medPlans.length > 0);
      assert.equal(medPlans[0].persistedOriginMeta, undefined);
      assert.equal(medPlans[0].tailorDraft.pickupPlace, '');
      assert.ok(!medPlans[0].tailorDraft.notes.includes('Dental'));
      assert.ok(!medPlans[0].tailorDraft.notes.includes('Clinic'));
      assert.ok(!medPlans[0].tailorDraft.notes.includes('44.801234'));

      // 7. Partner prefill withholds GPS/medical/unconfirmed custom, allows explicit opt-in confirmation
      const gpsPrefill = sanitizeOriginForPartnerPrefill(
        { source: 'live_gps', countryId: 'serbia', label: SYNTHETIC_GPS_ADDRESS },
        'serbia',
        'en'
      );
      assert.equal(gpsPrefill.pickupPlace, '');
      assert.equal(gpsPrefill.requiresConfirmation, true);

      const medPrefill = sanitizeOriginForPartnerPrefill(
        { source: 'medical_recovery', countryId: 'serbia', label: SYNTHETIC_MEDICAL_CLINIC },
        'serbia',
        'en'
      );
      assert.equal(medPrefill.pickupPlace, '');
      assert.equal(medPrefill.requiresConfirmation, true);

      const confirmedPrefill = sanitizeOriginForPartnerPrefill(
        {
          schemaVersion: 1,
          source: 'custom_pickup',
          countryId: 'serbia',
          publicLabel: 'Hotel Square Nine Lobby',
          originConfirmedForDisclosure: true,
        },
        'serbia',
        'en'
      );
      assert.equal(confirmedPrefill.pickupPlace, 'Hotel Square Nine Lobby');
      assert.equal(confirmedPrefill.requiresConfirmation, false);

      // 8. Shared URL sanitizer removes sensitive lat/lng/gps/origin/pickup/clinic query parameters
      const leakyUrl =
        'https://idemo.app/rs/en/experience/rs-kalemegdan?lat=44.812345&lng=20.456789&origin=clinic&pickup=Dental&utm_source=share';
      const cleanUrl = sanitizeSharedUrlForPrivacy(leakyUrl);
      assert.ok(!cleanUrl.includes('44.812345'));
      assert.ok(!cleanUrl.includes('20.456789'));
      assert.ok(!cleanUrl.includes('origin='));
      assert.ok(!cleanUrl.includes('pickup='));
      assert.ok(cleanUrl.includes('/rs/en/experience/rs-kalemegdan'));
      assert.ok(cleanUrl.includes('utm_source=share'));
    }
  );

  // =========================================================================
  // F. COUNTRY ISOLATION (RS / ME / HR / HU)
  // =========================================================================
  runCase('F1. Strict Country Isolation Across RS / ME / HR / HU', () => {
    const serbiaOrigin: PersistedJourneyOriginMeta = {
      schemaVersion: 1,
      source: 'hub',
      countryId: 'serbia',
      hubId: 'new_belgrade',
      publicLabel: 'New Belgrade',
    };

    assert.equal(sanitizeOriginForPersistence(serbiaOrigin, 'montenegro'), undefined);
    assert.equal(sanitizeOriginForPersistence(serbiaOrigin, 'croatia'), undefined);
    assert.equal(sanitizeOriginForPersistence(serbiaOrigin, 'hungary'), undefined);

    const meItemWithLeakedSerbiaOrigin: ScheduledJourneyItem = {
      ...MONTENEGRO_RECS[0],
      scheduledDate: '2026-12-23',
      isAvailable: true,
      journeyOrigin: serbiaOrigin,
    };
    assert.equal(readSanitizedPersistedOrigin(meItemWithLeakedSerbiaOrigin, 'montenegro'), undefined);

    const meLegs = resolveConsecutiveJourneyLegs([meItemWithLeakedSerbiaOrigin], 'montenegro', 'en');
    const meLeg = meLegs.get(MONTENEGRO_RECS[0].id);
    assert.ok(meLeg);
    assert.equal(meLeg.hasExplicitJourneyContext, false);
    assert.ok(!meLeg.originLabel.includes('New Belgrade'));

    const crossCountryCtx: JourneyOriginContext = {
      source: 'hub',
      countryId: 'serbia',
      hubId: 'new_belgrade',
      label: 'New Belgrade',
      coords: { lat: 44.8125, lng: 20.4152 },
      legKind: 'departure',
    };
    const hrRes = resolveLocalTransitForRecommendation(
      CROATIA_RECS[0].coordinates,
      'croatia',
      crossCountryCtx
    );
    assert.equal(hrRes.usingJourneyOrigin, false);
    assert.equal(hrRes.transit.activeCountryId, 'croatia');
    assert.ok(!hrRes.transit.originLabelEn.includes('New Belgrade'));
  });

  // =========================================================================
  // G. LEGACY idemo_schedule COMPATIBILITY
  // =========================================================================
  runCase('G1. Legacy idemo_schedule Compatibility without mutation', () => {
    const legacyItems: ScheduledJourneyItem[] = [
      { ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true },
      { ...SERBIA_RECS[1], scheduledDate: '2026-12-23', isAvailable: true },
    ];
    const snapshotBefore = JSON.stringify(legacyItems);

    const legs = resolveConsecutiveJourneyLegs(legacyItems, 'serbia', 'en');
    assert.equal(legs.size, 2);
    assert.equal(legs.get('rs-kalemegdan')?.hasExplicitJourneyContext, false);
    assert.equal(legs.get('rs-zemun-quay')?.hasExplicitJourneyContext, false);

    assert.deepEqual(buildPrivacySafeIcsJourneyLines(legs.get('rs-kalemegdan'), 'en', EN_LOCALE), []);
    assert.deepEqual(buildPrivacySafeIcsJourneyLines(legs.get('rs-zemun-quay'), 'en', EN_LOCALE), []);

    assert.equal(JSON.stringify(legacyItems), snapshotBefore);
  });

  // =========================================================================
  // H. EVENT-DISABLED REGRESSION & EXPO COORDINATE PRESERVATION
  // =========================================================================
  runCase('H1. EXPO 2027 Coordinate Preservation (deferred per Gate 2)', () => {
    const canonicalExpo = resolveCanonicalHub('expo_2027', 'serbia');
    assert.deepEqual(canonicalExpo?.coords, { lat: 44.7176, lng: 20.2794 });
    assert.deepEqual(PLAN_START_HUBS.expo_2027.coords, { lat: 44.7176, lng: 20.2794 });
    const locExpo = BASE_LOCATION_HUBS.find((h) => h.id === 'expo_hub');
    assert.deepEqual(locExpo?.coordinates, { lat: 44.7176, lng: 20.2794 });
    const areaExpo = BASE_HUBS.find((h) => h.id === 'expo_hub');
    assert.deepEqual(areaExpo?.coordinates, { lat: 44.7176, lng: 20.2794 });
  });

  runCase(
    'H2. Event-Disabled Regression: generic hub deactivation removes active option while preserving historical itineraries and ME/HR/HU',
    () => {
      const disabledCfg = { disabledHubIds: ['expo_2027'] };

      assert.equal(isHubIdActive('expo_2027', disabledCfg), false);
      assert.equal(isHubIdActive('expo_hub', disabledCfg), false);
      assert.equal(isHubIdActive('new_belgrade', disabledCfg), true);
      assert.equal(resolveCanonicalHubId('expo_hub', 'serbia'), 'expo_2027');

      const activeCanonicalRs = getActiveCanonicalHubsForCountry('serbia', disabledCfg);
      assert.equal(activeCanonicalRs.some((h) => h.canonicalId === 'expo_2027'), false);
      assert.equal(activeCanonicalRs.some((h) => h.canonicalId === 'new_belgrade'), true);

      const activePlanHubsRs = getPlanStartHubsForCountry('serbia', disabledCfg);
      assert.equal(activePlanHubsRs.some((h) => h.id === 'expo_2027'), false);
      assert.equal(getDefaultStartHubForCountry('serbia', disabledCfg), 'new_belgrade');

      const activeLocationHubs = getAvailableBaseLocationHubs(['expo_2027']);
      assert.equal(activeLocationHubs.some((h) => h.id === 'expo_hub'), false);
      assert.equal(activeLocationHubs.some((h) => h.id === 'republic_square'), true);

      const activeAreaHubsRs = getBaseHubsForCountry('serbia', disabledCfg);
      assert.equal(activeAreaHubsRs.some((h) => h.id === 'expo_hub'), false);

      const plansWithDisabled = generateTimeBoxedPlans(
        SERBIA_RECS,
        {
          countryId: 'serbia',
          hours: 4,
          startHubId: 'expo_2027',
          mobility: 'no_car',
          language: 'en',
          hubAvailability: disabledCfg,
        },
        3
      );
      assert.ok(plansWithDisabled.length > 0);
      assert.equal(plansWithDisabled[0].originContext?.hubId, 'new_belgrade');

      // Existing historical saved itinerary retains historical label
      const historicalItem: ScheduledJourneyItem = {
        ...SERBIA_RECS[0],
        scheduledDate: '2026-12-23',
        isAvailable: true,
        journeyOrigin: {
          schemaVersion: 1,
          source: 'hub',
          countryId: 'serbia',
          hubId: 'expo_2027',
          publicLabel: 'EXPO 2027 Area',
        },
      };
      const historicalLegs = resolveConsecutiveJourneyLegs([historicalItem], 'serbia', 'en');
      const histLeg = historicalLegs.get('rs-kalemegdan');
      assert.ok(histLeg);
      assert.equal(histLeg.hasExplicitJourneyContext, true);
      assert.ok(histLeg.originLabel.includes('EXPO 2027'));
      assert.ok(!histLeg.originLabel.includes('Republic Square'));

      // Unrelated countries unaffected
      for (const c of ['montenegro', 'croatia', 'hungary'] as const) {
        assert.deepEqual(
          getPlanStartHubsForCountry(c, disabledCfg).map((h) => h.id),
          getPlanStartHubsForCountry(c).map((h) => h.id)
        );
        assert.deepEqual(
          getBaseHubsForCountry(c, disabledCfg).map((h) => h.id),
          getBaseHubsForCountry(c).map((h) => h.id)
        );
      }
    }
  );

  // =========================================================================
  // I. OFFLINE EXECUTION & 7-LANGUAGE TRANSLATION PARITY
  // =========================================================================
  const ALL_LOCALES: Record<string, Record<string, unknown>> = {
    en: EN_LOCALE as unknown as Record<string, unknown>,
    sr: SR_LOCALE as unknown as Record<string, unknown>,
    hu: HU_LOCALE as unknown as Record<string, unknown>,
    de: DE_LOCALE as unknown as Record<string, unknown>,
    es: ES_LOCALE as unknown as Record<string, unknown>,
    ru: RU_LOCALE as unknown as Record<string, unknown>,
    zh: ZH_LOCALE as unknown as Record<string, unknown>,
  };

  const REQUIRED_KEYS = [
    'journey_from_origin',
    'journey_from_previous_stop',
    'journey_return_to_origin',
    'journey_departure_label',
    'journey_leg_label',
    'journey_pickup_confirm_note',
  ] as const;

  runCase('I1. 7-Language Translation Parity for all 6 Gate 3B keys & placeholders', () => {
    for (const [lang, dict] of Object.entries(ALL_LOCALES)) {
      for (const key of REQUIRED_KEYS) {
        const val = dict[key];
        assert.equal(typeof val, 'string', `Missing ${key} in ${lang}`);
        assert.ok(String(val).trim().length > 0, `Empty ${key} in ${lang}`);
      }
      assert.ok(String(dict.journey_from_origin).includes('{origin}'), `${lang} missing {origin}`);
      assert.ok(
        String(dict.journey_from_previous_stop).includes('{stop}'),
        `${lang} missing {stop}`
      );
      assert.ok(
        String(dict.journey_return_to_origin).includes('{origin}'),
        `${lang} missing return {origin}`
      );
    }
  });

  runCase(
    'I2. Offline formatting of leg headlines, leg summaries, return summaries & canonical hub labels in all 7 languages',
    () => {
      const items: ScheduledJourneyItem[] = [
        {
          ...SERBIA_RECS[0],
          scheduledDate: '2026-12-23',
          isAvailable: true,
          journeyOrigin: {
            schemaVersion: 1,
            source: 'hub',
            countryId: 'serbia',
            hubId: 'new_belgrade',
            publicLabel: 'New Belgrade',
            planBundleId: 'tbplan_new_belgrade_i2_bundle',
          },
        },
        {
          ...SERBIA_RECS[1],
          scheduledDate: '2026-12-23',
          isAvailable: true,
          journeyOrigin: {
            schemaVersion: 1,
            source: 'hub',
            countryId: 'serbia',
            hubId: 'new_belgrade',
            publicLabel: 'New Belgrade',
            planBundleId: 'tbplan_new_belgrade_i2_bundle',
          },
        },
      ];

      for (const [lang, dict] of Object.entries(ALL_LOCALES)) {
        const legs = resolveConsecutiveJourneyLegs(items, 'serbia', lang);
        const leg1 = legs.get('rs-kalemegdan');
        const leg2 = legs.get('rs-zemun-quay');
        assert.ok(leg1 && leg2);

        const h1 = formatLegOriginHeadline(leg1, lang, dict as Record<string, string>);
        const s1 = formatLegTravelSummary(leg1, lang, dict as Record<string, string>);
        const s2 = formatLegTravelSummary(leg2, lang, dict as Record<string, string>);
        const r2 = formatReturnLegSummary(leg2, lang, dict as Record<string, string>);

        assert.ok(h1 && h1.length > 3);
        assert.ok(s1 && !s1.includes('{origin}'));
        assert.ok(s2 && !s2.includes('{stop}'));
        assert.ok(r2 && !r2.includes('{origin}'));
      }

      assert.ok(CANONICAL_JOURNEY_HUBS.length >= 12);
      for (const hub of CANONICAL_JOURNEY_HUBS) {
        for (const lang of Object.keys(ALL_LOCALES)) {
          assert.ok(
            Boolean(hub.labels[lang] && hub.labels[lang].trim().length > 0),
            `Hub ${hub.canonicalId} missing ${lang}`
          );
        }
      }
    }
  );

  // =========================================================================
  // J. GATE 3B.1 TARGETED CORRECTIVE REGRESSION TESTS
  // =========================================================================
  runCase(
    'J1. Independent Journey Isolation: two unrelated undated items sharing a hub remain strictly independent',
    () => {
      const sharedHubNoBundle: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
      };
      const undatedNoBundle: ScheduledJourneyItem[] = [
        { ...SERBIA_RECS[0], scheduledDate: undefined, isAvailable: true, journeyOrigin: sharedHubNoBundle },
        { ...SERBIA_RECS[1], scheduledDate: undefined, isAvailable: true, journeyOrigin: sharedHubNoBundle },
      ];
      const legsNoBundle = resolveConsecutiveJourneyLegs(undatedNoBundle, 'serbia', 'en');
      assert.equal(legsNoBundle.get('rs-kalemegdan')?.legKind, 'departure');
      assert.equal(legsNoBundle.get('rs-zemun-quay')?.legKind, 'departure');
      assert.equal(legsNoBundle.get('rs-zemun-quay')?.previousStopId, undefined);
      assert.equal(legsNoBundle.get('rs-zemun-quay')?.previousStopTitle, undefined);

      // Even with a planBundleId, undated items must remain independent
      const sharedHubWithBundle: PersistedJourneyOriginMeta = {
        ...sharedHubNoBundle,
        planBundleId: 'tbplan_undated_test',
      };
      const undatedWithBundle: ScheduledJourneyItem[] = [
        { ...SERBIA_RECS[0], scheduledDate: undefined, isAvailable: true, journeyOrigin: sharedHubWithBundle },
        { ...SERBIA_RECS[1], scheduledDate: undefined, isAvailable: true, journeyOrigin: sharedHubWithBundle },
      ];
      const legsUndatedBundle = resolveConsecutiveJourneyLegs(undatedWithBundle, 'serbia', 'en');
      assert.equal(legsUndatedBundle.get('rs-zemun-quay')?.legKind, 'departure');
      assert.equal(legsUndatedBundle.get('rs-zemun-quay')?.previousStopId, undefined);
    }
  );

  runCase(
    'J2. Independent Journey Isolation: two independent dated items (legacy or shared hub without planBundleId) never chain',
    () => {
      // 1. Two independent dated Explore/Details items without journeyOrigin
      const datedIndependentNoOrigin: ScheduledJourneyItem[] = [
        { ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true },
        { ...SERBIA_RECS[1], scheduledDate: '2026-12-23', isAvailable: true },
      ];
      const legsNoOrigin = resolveConsecutiveJourneyLegs(datedIndependentNoOrigin, 'serbia', 'en');
      assert.equal(legsNoOrigin.get('rs-kalemegdan')?.legKind, 'departure');
      assert.equal(legsNoOrigin.get('rs-zemun-quay')?.legKind, 'departure');
      assert.equal(legsNoOrigin.get('rs-zemun-quay')?.previousStopId, undefined);
      assert.equal(legsNoOrigin.get('rs-zemun-quay')?.previousStopTitle, undefined);
      assert.equal(legsNoOrigin.get('rs-zemun-quay')?.returnLeg, undefined);
      assert.equal(legsNoOrigin.get('rs-zemun-quay')?.hasExplicitJourneyContext, false);

      // 2. Two independent dated items sharing a hubId WITHOUT a shared planBundleId
      const sharedHubOnly: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
      };
      const datedSharedHubOnly: ScheduledJourneyItem[] = [
        { ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: sharedHubOnly },
        { ...SERBIA_RECS[1], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: sharedHubOnly },
      ];
      const legsHubOnly = resolveConsecutiveJourneyLegs(datedSharedHubOnly, 'serbia', 'en');
      assert.equal(legsHubOnly.get('rs-kalemegdan')?.legKind, 'departure');
      assert.equal(legsHubOnly.get('rs-zemun-quay')?.legKind, 'departure');
      assert.equal(legsHubOnly.get('rs-zemun-quay')?.previousStopId, undefined);
      assert.equal(legsHubOnly.get('rs-zemun-quay')?.previousStopTitle, undefined);
    }
  );

  runCase(
    'J3. Bundle Isolation: same-day separate bundles, different calendar days, and valid consecutive bundled stops',
    () => {
      const bundleA: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        planBundleId: 'tbplan_morning_A',
      };
      const bundleB: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        planBundleId: 'tbplan_afternoon_B',
      };

      // Same day: Bundle A (2 stops) + Bundle B (1 stop) -> Bundle A chains internally; Bundle B starts fresh
      const sameDayTwoBundles: ScheduledJourneyItem[] = [
        { ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: bundleA },
        { ...SERBIA_RECS[1], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: bundleA },
        { ...SERBIA_RECS[2], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: bundleB },
      ];
      const legsSameDay = resolveConsecutiveJourneyLegs(sameDayTwoBundles, 'serbia', 'en');
      assert.equal(legsSameDay.get('rs-kalemegdan')?.legKind, 'departure');
      assert.equal(legsSameDay.get('rs-zemun-quay')?.legKind, 'previous_stop');
      assert.equal(legsSameDay.get('rs-zemun-quay')?.previousStopId, 'rs-kalemegdan');
      assert.ok(legsSameDay.get('rs-zemun-quay')?.returnLeg);
      assert.equal(legsSameDay.get('rs-ada-river')?.legKind, 'departure');
      assert.equal(legsSameDay.get('rs-ada-river')?.previousStopId, undefined);
      assert.ok(legsSameDay.get('rs-ada-river')?.originLabel.includes('New Belgrade'));

      // Different calendar days (even with identical planBundleId) -> Day 2 starts fresh
      const differentDays: ScheduledJourneyItem[] = [
        { ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: bundleA },
        { ...SERBIA_RECS[1], scheduledDate: '2026-12-24', isAvailable: true, journeyOrigin: bundleA },
      ];
      const legsDiffDays = resolveConsecutiveJourneyLegs(differentDays, 'serbia', 'en');
      assert.equal(legsDiffDays.get('rs-kalemegdan')?.legKind, 'departure');
      assert.equal(legsDiffDays.get('rs-zemun-quay')?.legKind, 'departure');
      assert.equal(legsDiffDays.get('rs-zemun-quay')?.previousStopId, undefined);
      assert.ok(legsDiffDays.get('rs-zemun-quay')?.originLabel.includes('New Belgrade'));
    }
  );

  runCase(
    'J4. Medical Location Privacy: structured & label-based medical previous-stop names never leak into summaries or ICS/PDF exports',
    () => {
      const bundleMeta: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        planBundleId: 'tbplan_med_chain_guard',
      };

      // Non-English-keyword title identified purely by structured metadata (`category: 'Medical'` & `medicalClinic`)
      const structuredMedicalStop = makeRec({
        id: 'rs-med-structured',
        title: 'Vračar Private Wellness House',
        category: 'Medical',
        location: 'Vračar, Belgrade',
        coordinates: { lat: 44.8012, lng: 20.4712 },
        countryCode: 'RS',
        medicalClinic: {
          subcategory: 'aesthetic_dermatology',
          cityHub: 'belgrade',
          onboardingStatus: 'idemo_onboarding_pending',
          recoveryPace: 'gentle_calm',
        },
      });
      assert.equal(isSensitiveMedicalRecommendation(structuredMedicalStop), true);
      assert.equal(isSensitiveMedicalLocationLabel(structuredMedicalStop.title), false);

      // Intentional viewing of the medical recommendation itself remains intact
      assert.equal(structuredMedicalStop.title, 'Vračar Private Wellness House');

      const chainedAfterStructuredMed: ScheduledJourneyItem[] = [
        { ...structuredMedicalStop, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: bundleMeta },
        { ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: bundleMeta },
      ];
      const legsStruct = resolveConsecutiveJourneyLegs(chainedAfterStructuredMed, 'serbia', 'en');
      const stop2Leg = legsStruct.get('rs-kalemegdan');
      assert.ok(stop2Leg);
      assert.equal(stop2Leg.previousStopIsSensitive, true);
      assert.equal(stop2Leg.previousStopTitle, undefined);
      assert.equal(formatLegOriginHeadline(stop2Leg, 'en', EN_LOCALE, false), null);
      assert.equal(formatLegOriginHeadline(stop2Leg, 'en', EN_LOCALE, true), null);
      assert.equal(formatLegTravelSummary(stop2Leg, 'en', EN_LOCALE, false), null);
      assert.equal(formatLegTravelSummary(stop2Leg, 'en', EN_LOCALE, true), null);

      const icsLinesStruct = buildPrivacySafeIcsJourneyLines(stop2Leg, 'en', EN_LOCALE);
      assert.ok(!icsLinesStruct.join('\n').includes('Vračar Private Wellness House'));
      // Safe departure return leg (to New Belgrade) still exports cleanly
      assert.ok(icsLinesStruct.some((l) => l.includes('New Belgrade')));

      // Transient context built from sensitive leg does not expose medical stop name
      const legCtx = buildJourneyOriginContextFromLeg(stop2Leg, 'en');
      assert.ok(legCtx);
      assert.equal(legCtx.source, 'medical_recovery');
      assert.ok(!legCtx.label.includes('Vračar Private Wellness House'));

      // Keyword-named medical stop (e.g. Clinic) also blocked across summaries & ICS
      const namedClinicStop = makeRec({
        id: 'rs-med-clinic',
        title: 'Belgrade Dental Aesthetics Clinic',
        category: 'Culture',
        coordinates: { lat: 44.8012, lng: 20.4612 },
        countryCode: 'RS',
      });
      const legsNamed = resolveConsecutiveJourneyLegs(
        [
          { ...namedClinicStop, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: bundleMeta },
          { ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: bundleMeta },
        ],
        'serbia',
        'en'
      );
      const stop2Named = legsNamed.get('rs-kalemegdan')!;
      assert.equal(formatLegTravelSummary(stop2Named, 'en', EN_LOCALE, true), null);
      const icsNamed = buildPrivacySafeIcsJourneyLines(stop2Named, 'en', EN_LOCALE).join('\n');
      assert.ok(!icsNamed.includes('Dental'));
      assert.ok(!icsNamed.includes('Clinic'));
    }
  );

  runCase(
    'J5. Medical Recovery Planner Summaries: clinic name never reproduced in journey summaries, return summaries, leg summaries, or partner prefills',
    () => {
      const clinicLabel = 'Belgrade Dental Aesthetics Clinic — Private Surgery Center';
      for (const lang of ['en', 'sr', 'hu', 'de'] as const) {
        const medPlans = generateTimeBoxedPlans(
          SERBIA_RECS,
          {
            countryId: 'serbia',
            hours: 4,
            startHubId: 'new_belgrade',
            mobility: 'no_car',
            language: lang,
            customOrigin: {
              coords: { lat: 44.801234, lng: 20.461234 },
              label: clinicLabel,
            },
            recoveryPace: 'gentle_calm',
          },
          2
        );
        assert.ok(medPlans.length > 0, `Expected recovery plan for ${lang}`);
        const plan = medPlans[0];
        const expectedGeneric = getGenericStartingAreaLabel(lang);

        const allSummaryFields = [
          plan.startHubLabel,
          plan.travelAndReturnSummary,
          plan.compactTravelSummary,
          plan.returnLegSummary?.destinationLabel || '',
          plan.originContext?.label || '',
          ...(plan.legSummaries || []).map((l) => l.originLabel),
          plan.tailorDraft.pickupPlace,
          plan.tailorDraft.notes,
        ].join(' | ');

        assert.ok(!allSummaryFields.includes('Dental'), `${lang} leaked Dental: ${allSummaryFields}`);
        assert.ok(!allSummaryFields.includes('Clinic'), `${lang} leaked Clinic: ${allSummaryFields}`);
        assert.ok(!allSummaryFields.includes('Surgery'), `${lang} leaked Surgery: ${allSummaryFields}`);
        assert.ok(!allSummaryFields.includes('44.801234'), `${lang} leaked coords`);
        assert.equal(plan.startHubLabel, expectedGeneric);
        assert.equal(plan.persistedOriginMeta, undefined);
        assert.equal(plan.tailorDraft.pickupPlace, '');
        // Coords remain intact transiently on-device for accurate nearby calculation
        assert.deepEqual(plan.originContext?.coords, { lat: 44.801234, lng: 20.461234 });
      }
    }
  );

  runCase(
    'J6. Live GPS Export Privacy: PDF, Print Preview, and Single/Bulk ICS never export live-GPS calculations or "from you" phrases while preserving on-device GPS',
    () => {
      // Activate live GPS on device
      locationService.__simulateLivePositionForTests(
        { lat: 44.812345, lng: 20.456789 },
        { forceEmit: true }
      );

      // 1. Normal on-device GPS functionality remains completely intact
      const onDeviceTravel = locationService.resolveDisplayTravelTime(
        SERBIA_RECS[0].coordinates,
        SERBIA_RECS[0].travelTime,
        'en',
        'serbia'
      );
      assert.ok(onDeviceTravel.includes('from you'), 'On-device GPS behavior must remain unchanged');

      // 2. Export travel time helper is strictly location-independent even with live GPS active
      assert.equal(
        resolvePrivacySafeExportTravelTime(null, SERBIA_RECS[0].travelTime),
        '12 min walk from Republic Square'
      );
      assert.equal(resolvePrivacySafeExportTravelTime(null, '~21 min walk (from you)'), '');
      assert.equal(resolvePrivacySafeExportTravelTime(null, '~15 min vožnje (od Vas)'), '');
      assert.equal(resolvePrivacySafeExportTravelTime(null, '10 min (44.812345, 20.456789)'), '');
      assert.equal(
        resolvePrivacySafeExportTravelTime(null, '10 min from Belgrade Dental Clinic'),
        ''
      );
      assert.equal(resolvePrivacySafeExportTravelTime(null, ''), '');

      // 3. Single & Bulk ICS lines never emit live GPS, raw coords, or medical names
      const gpsLegs = resolveConsecutiveJourneyLegs(
        [{ ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true }],
        'serbia',
        'en',
        {
          source: 'live_gps',
          countryId: 'serbia',
          label: 'Your Live Location (44.812345, 20.456789)',
          coords: { lat: 44.812345, lng: 20.456789 },
        }
      );
      const gpsLeg = gpsLegs.get('rs-kalemegdan')!;
      assert.equal(formatLegTravelSummary(gpsLeg, 'en', EN_LOCALE, true), null);
      assert.equal(formatReturnLegSummary(gpsLeg, 'en', EN_LOCALE, true), null);
      assert.deepEqual(buildPrivacySafeIcsJourneyLines(gpsLeg, 'en', EN_LOCALE), []);

      // 4. Source-level guard confirming PDF Dossier and Print Preview in App.tsx do not invoke live-GPS resolveDisplayTravelTime
      const appSource = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
      const pdfStart = appSource.indexOf('const pdfItemLeg = pdfLegs.get(');
      assert.ok(pdfStart > 0, 'Expected pdfItemLeg block in App.tsx PDF generator');
      const pdfSection = appSource.slice(pdfStart, pdfStart + 2600);
      assert.ok(
        !pdfSection.includes('locationService.resolveDisplayTravelTime'),
        'PDF generator must not call live-GPS locationService.resolveDisplayTravelTime'
      );
      assert.ok(
        pdfSection.includes('resolvePrivacySafeExportTravelTime('),
        'PDF generator must use resolvePrivacySafeExportTravelTime'
      );

      const previewIdx = appSource.indexOf('const previewItemLeg = previewLegs.get(');
      assert.ok(previewIdx > 0, 'Expected Print Preview leg section in App.tsx');
      const previewSlice = appSource.slice(previewIdx, previewIdx + 900);
      assert.ok(
        !previewSlice.includes('locationService.resolveDisplayTravelTime'),
        'Print Preview must not call live-GPS locationService.resolveDisplayTravelTime'
      );
      assert.ok(
        previewSlice.includes('resolvePrivacySafeExportTravelTime('),
        'Print Preview must use resolvePrivacySafeExportTravelTime'
      );
    }
  );

  console.log(`ALL ${passedCount} PHASE 1 GATE 3B TESTS PASSED ✓`);
}

runAllGate3BTests();
