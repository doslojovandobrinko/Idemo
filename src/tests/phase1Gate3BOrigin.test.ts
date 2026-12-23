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
  PLANNER_APPROVAL_STORAGE_KEY,
  SESSION_ITINERARY_ORIGIN_REF_KEY,
  buildJourneyOriginContextFromLeg,
  buildPrivacySafeIcsJourneyLines,
  canPersistSessionItineraryOriginRef,
  clearApprovedFingerprintForCountry,
  clearSessionItineraryOriginRef,
  computeCountryItineraryFingerprint,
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
  isScheduledItemInCountry,
  isSensitiveMedicalLocationLabel,
  isSensitiveMedicalRecommendation,
  makeScheduledItemStorageKey,
  readApprovedFingerprintForCountry,
  readSanitizedPersistedOrigin,
  readSessionItineraryOriginRef,
  reconstructJourneyOriginFromSavedItinerary,
  resolveCanonicalHub,
  resolveCanonicalHubId,
  resolveConsecutiveJourneyLegs,
  resolvePrivacySafeExportTravelTime,
  resolveScheduledItemCountry,
  sanitizeOriginForExport,
  sanitizeOriginForPartnerPrefill,
  sanitizeOriginForPersistence,
  sanitizeSharedUrlForPrivacy,
  saveSessionItineraryOriginRef,
  selectScheduledItemsForCountry,
  writeApprovedFingerprintForCountry,
  type JourneyOriginContext,
  type PersistedJourneyOriginMeta,
  type ScheduledJourneyItem,
  type SessionItineraryOriginRef,
} from '../lib/journeyOrigin';
import {
  buildCanonicalAppScreenPath,
  buildCanonicalRecommendationPath,
  parseCampaignDeepLink,
} from '../lib/canonicalLinks';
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

  // =========================================================================
  // K. GATE 3B.2 — COUNTRY ISOLATION REGRESSION TESTS (RS / ME / HR / HU)
  // =========================================================================
  function createMemoryStorage() {
    const map = new Map<string, string>();
    return {
      getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
      setItem: (key: string, value: string) => {
        map.set(key, String(value));
      },
      removeItem: (key: string) => {
        map.delete(key);
      },
      snapshot: () => Object.fromEntries(map.entries()),
    };
  }

  runCase(
    'K1. Country Isolation E2E: Save 2 RS recs -> switch to ME/HU/HR -> save 2 ME recs -> return to RS intact without cross-country bleed',
    () => {
      const rsBundle: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        planBundleId: 'tbplan_rs_new_belgrade_k1',
      };
      const meBundle: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'montenegro',
        hubId: 'kotor_old_town',
        publicLabel: 'Kotor Old Town',
        planBundleId: 'tbplan_me_kotor_k1',
      };

      const allCatalog: Recommendation[] = [
        ...SERBIA_RECS,
        ...MONTENEGRO_RECS,
        ...CROATIA_RECS,
        ...HUNGARY_RECS,
      ];

      // 1. Save 2 Serbian recommendations into shared idemo_schedule storage
      let rawSchedule: ScheduledJourneyItem[] = [
        { ...SERBIA_RECS[0], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: rsBundle },
        { ...SERBIA_RECS[1], scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: rsBundle },
      ];

      // 2. Switch to Montenegro, Hungary, Croatia -> zero Serbia items visible, zero Unavailable/Archived ghost entries
      for (const otherCountry of ['montenegro', 'hungary', 'croatia'] as const) {
        const scoped = selectScheduledItemsForCountry(rawSchedule, otherCountry, allCatalog);
        assert.equal(scoped.length, 0, `${otherCountry} must see 0 Serbia items`);
        const legs = resolveConsecutiveJourneyLegs(scoped, otherCountry, 'en');
        assert.equal(legs.size, 0, `${otherCountry} must compute 0 legs from Serbia items`);
      }

      // 3. Save 2 Montenegro recommendations -> Montenegro sees ONLY its 2 items (NOT 4)
      rawSchedule = [
        ...rawSchedule,
        { ...MONTENEGRO_RECS[0], scheduledDate: '2026-12-24', isAvailable: true, journeyOrigin: meBundle },
        { ...MONTENEGRO_RECS[1], scheduledDate: '2026-12-24', isAvailable: true, journeyOrigin: meBundle },
      ];
      const meScoped = selectScheduledItemsForCountry(rawSchedule, 'montenegro', allCatalog);
      assert.equal(meScoped.length, 2);
      assert.deepEqual(
        meScoped.map((i) => i.id),
        ['me-perast', 'me-budva-citadel']
      );

      // Montenegro legs / copy / ICS / PDF payloads contain zero Serbian items
      const meLegs = resolveConsecutiveJourneyLegs(meScoped, 'montenegro', 'en');
      assert.equal(meLegs.size, 2);
      assert.equal(meLegs.has('rs-kalemegdan'), false);
      assert.equal(meLegs.has('rs-zemun-quay'), false);
      const meExportText = meScoped
        .map((item) => {
          const leg = meLegs.get(item.id);
          return [
            item.title,
            leg ? formatLegTravelSummary(leg, 'en', EN_LOCALE, true) || '' : '',
            buildPrivacySafeIcsJourneyLines(leg, 'en', EN_LOCALE).join('\n'),
          ].join('\n');
        })
        .join('\n');
      assert.ok(meExportText.includes('Perast'));
      assert.ok(meExportText.includes('Kotor'));
      assert.ok(!meExportText.includes('Kalemegdan'));
      assert.ok(!meExportText.includes('New Belgrade'));

      // 4. Add 1 Hungary and 1 Croatia stop -> each country stays strictly isolated
      rawSchedule = [
        ...rawSchedule,
        { ...HUNGARY_RECS[0], scheduledDate: '2026-12-25', isAvailable: true },
        { ...CROATIA_RECS[0], scheduledDate: '2026-12-26', isAvailable: true },
      ];
      assert.deepEqual(
        selectScheduledItemsForCountry(rawSchedule, 'hungary', allCatalog).map((i) => i.id),
        ['hu-szentendre']
      );
      assert.deepEqual(
        selectScheduledItemsForCountry(rawSchedule, 'croatia', allCatalog).map((i) => i.id),
        ['hr-lokrum']
      );

      // 5. Return to Serbia -> both original Serbian items, dates, and journeyOrigin intact
      const rsScoped = selectScheduledItemsForCountry(rawSchedule, 'serbia', allCatalog);
      assert.equal(rsScoped.length, 2);
      assert.deepEqual(
        rsScoped.map((i) => i.id),
        ['rs-kalemegdan', 'rs-zemun-quay']
      );
      assert.equal(rsScoped[0].scheduledDate, '2026-12-23');
      assert.equal(rsScoped[1].scheduledDate, '2026-12-23');
      assert.equal(rsScoped[0].journeyOrigin?.hubId, 'new_belgrade');
      assert.equal(rsScoped[1].journeyOrigin?.planBundleId, 'tbplan_rs_new_belgrade_k1');
    }
  );

  runCase(
    'K2. Cross-Country Identical Recommendation IDs: zero storage-key collision, edit isolation & delete isolation',
    () => {
      const rsSharedId = makeRec({
        id: '1',
        title: 'Princess Ljubica Residence',
        location: 'Belgrade, Serbia',
        countryCode: 'RS',
      });
      const meSharedId = makeRec({
        id: '1',
        title: 'Kotor Maritime Museum',
        location: 'Kotor, Montenegro',
        countryCode: 'ME',
      });
      const huSharedId = makeRec({
        id: '1',
        title: 'Budapest Parliament Walk',
        location: 'Budapest, Hungary',
        countryCode: 'HU',
      });

      const rsItem: ScheduledJourneyItem = { ...rsSharedId, scheduledDate: '2026-12-23', isAvailable: true };
      const meItem: ScheduledJourneyItem = { ...meSharedId, scheduledDate: '2026-12-24', isAvailable: true };
      const huItem: ScheduledJourneyItem = { ...huSharedId, scheduledDate: '2026-12-25', isAvailable: true };

      // Distinct country-scoped deduplication keys
      assert.equal(makeScheduledItemStorageKey(rsItem), 'RS::1');
      assert.equal(makeScheduledItemStorageKey(meItem), 'ME::1');
      assert.equal(makeScheduledItemStorageKey(huItem), 'HU::1');

      const combined: ScheduledJourneyItem[] = [rsItem, meItem, huItem];
      assert.equal(selectScheduledItemsForCountry(combined, 'serbia')[0].title, 'Princess Ljubica Residence');
      assert.equal(selectScheduledItemsForCountry(combined, 'montenegro')[0].title, 'Kotor Maritime Museum');
      assert.equal(selectScheduledItemsForCountry(combined, 'hungary')[0].title, 'Budapest Parliament Walk');
      assert.equal(selectScheduledItemsForCountry(combined, 'croatia').length, 0);

      // Country-scoped date edit on Montenegro id='1' never alters Serbia or Hungary id='1'
      const afterMeDateEdit = combined.map((item) =>
        String(item.id) === '1' && isScheduledItemInCountry(item, 'montenegro')
          ? { ...item, scheduledDate: '2026-12-29' }
          : item
      );
      assert.equal(selectScheduledItemsForCountry(afterMeDateEdit, 'montenegro')[0].scheduledDate, '2026-12-29');
      assert.equal(selectScheduledItemsForCountry(afterMeDateEdit, 'serbia')[0].scheduledDate, '2026-12-23');
      assert.equal(selectScheduledItemsForCountry(afterMeDateEdit, 'hungary')[0].scheduledDate, '2026-12-25');

      // Country-scoped removal of Montenegro id='1' preserves Serbia and Hungary id='1'
      const afterMeDelete = afterMeDateEdit.filter(
        (item) => !(String(item.id) === '1' && isScheduledItemInCountry(item, 'montenegro'))
      );
      assert.equal(selectScheduledItemsForCountry(afterMeDelete, 'montenegro').length, 0);
      assert.equal(selectScheduledItemsForCountry(afterMeDelete, 'serbia').length, 1);
      assert.equal(selectScheduledItemsForCountry(afterMeDelete, 'hungary').length, 1);
    }
  );

  runCase(
    'K3. Genuine Active-Country Archived Items vs Foreign Items & Fail-Closed Preservation of Ambiguous Legacy Records',
    () => {
      // Genuine archived Serbia item still belongs to Serbia (so Planner can show Unavailable/Archived only in Serbia)
      const archivedSerbiaItem: ScheduledJourneyItem = {
        ...makeRec({
          id: 'rs-archived-legacy',
          title: 'Old Savamala Gallery',
          location: 'Belgrade, Serbia',
          countryCode: 'RS',
        }),
        scheduledDate: '2026-12-23',
        isAvailable: false,
      };
      // Ambiguous legacy record with missing countryCode, neutral numeric ID, and neutral location
      const ambiguousLegacyItem = {
        id: '999',
        title: 'Mystery Café Stop',
        location: 'Old Town',
        scheduledDate: '2026-12-23',
      } as unknown as ScheduledJourneyItem;

      const rawStore: ScheduledJourneyItem[] = [
        archivedSerbiaItem,
        { ...MONTENEGRO_RECS[0], scheduledDate: '2026-12-24', isAvailable: true },
        ambiguousLegacyItem,
      ];
      const rawSnapshotBefore = JSON.stringify(rawStore);

      // Serbia sees its own archived item, NOT Montenegro, NOT ambiguous legacy
      const rsScoped = selectScheduledItemsForCountry(rawStore, 'serbia');
      assert.equal(rsScoped.length, 1);
      assert.equal(rsScoped[0].id, 'rs-archived-legacy');
      assert.equal(rsScoped[0].isAvailable, false);

      // Montenegro sees ONLY its own item, NOT archived Serbia, NOT ambiguous legacy
      const meScoped = selectScheduledItemsForCountry(rawStore, 'montenegro');
      assert.equal(meScoped.length, 1);
      assert.equal(meScoped[0].id, 'me-perast');

      // Ambiguous legacy item fails closed (null country owner) and is NEVER mutated or deleted from rawStore
      assert.equal(resolveScheduledItemCountry(ambiguousLegacyItem), null);
      assert.equal(makeScheduledItemStorageKey(ambiguousLegacyItem), '__LEGACY__::999');
      for (const country of ['serbia', 'montenegro', 'croatia', 'hungary'] as const) {
        assert.equal(
          selectScheduledItemsForCountry(rawStore, country).some((i) => i.id === '999'),
          false
        );
      }
      assert.equal(JSON.stringify(rawStore), rawSnapshotBefore);
    }
  );

  runCase(
    'K4. Country-Scoped Approval Isolation: approving Serbia never authorises Montenegro/Croatia/Hungary & legacy unscoped approval fails closed',
    () => {
      const storage = createMemoryStorage();
      const identicalItems = [{ id: '1', scheduledDate: '2026-12-23' }];

      const rsFp = computeCountryItineraryFingerprint('serbia', identicalItems);
      const meFp = computeCountryItineraryFingerprint('montenegro', identicalItems);
      const huFp = computeCountryItineraryFingerprint('hungary', identicalItems);
      const hrFp = computeCountryItineraryFingerprint('croatia', identicalItems);

      assert.ok(rsFp.startsWith('RS::'));
      assert.ok(meFp.startsWith('ME::'));
      assert.notEqual(rsFp, meFp);
      assert.notEqual(rsFp, huFp);
      assert.notEqual(rsFp, hrFp);

      // Approve Serbia
      writeApprovedFingerprintForCountry(storage, 'serbia', rsFp);
      assert.equal(readApprovedFingerprintForCountry(storage, 'serbia'), rsFp);
      assert.equal(readApprovedFingerprintForCountry(storage, 'montenegro'), '');
      assert.equal(readApprovedFingerprintForCountry(storage, 'hungary'), '');
      assert.equal(readApprovedFingerprintForCountry(storage, 'croatia'), '');

      // Approve Montenegro -> preserves Serbia approval independently
      writeApprovedFingerprintForCountry(storage, 'montenegro', meFp);
      assert.equal(readApprovedFingerprintForCountry(storage, 'serbia'), rsFp);
      assert.equal(readApprovedFingerprintForCountry(storage, 'montenegro'), meFp);

      // Clearing Montenegro does not clear Serbia
      clearApprovedFingerprintForCountry(storage, 'montenegro');
      assert.equal(readApprovedFingerprintForCountry(storage, 'serbia'), rsFp);
      assert.equal(readApprovedFingerprintForCountry(storage, 'montenegro'), '');

      // Legacy plain-string approval fails closed across all countries
      storage.setItem(PLANNER_APPROVAL_STORAGE_KEY, '1@2026-12-23');
      for (const country of ['serbia', 'montenegro', 'croatia', 'hungary'] as const) {
        assert.equal(readApprovedFingerprintForCountry(storage, country), '');
      }
    }
  );

  runCase(
    'K5. Source-Level Country Isolation Guards in App.tsx (Planner, Print, Schedule Mutations, Approval)',
    () => {
      const appSource = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
      assert.ok(
        appSource.includes('selectScheduledItemsForCountry(storedItems, activeCountryId'),
        'resolvePlannerItems must scope storedItems via selectScheduledItemsForCountry'
      );
      assert.ok(
        appSource.includes('makeScheduledItemStorageKey({ ...item, id: normId })'),
        'getInitialSchedule must deduplicate with country-scoped makeScheduledItemStorageKey'
      );
      assert.ok(
        appSource.includes('computeCountryItineraryFingerprint(activeCountryId,'),
        'PlanScreen must compute country-scoped approval fingerprints'
      );
      assert.ok(
        appSource.includes('readApprovedFingerprintForCountry(safeStorage, activeCountryId)'),
        'PlanScreen must read country-scoped approval state'
      );
      assert.ok(
        appSource.includes('writeApprovedFingerprintForCountry(safeStorage, activeCountryId,'),
        'PlanScreen must persist country-scoped approval state'
      );
      const printBlockIdx = appSource.indexOf('const printLegs = resolveConsecutiveJourneyLegs(');
      assert.ok(printBlockIdx > 0, 'Expected printLegs itinerary block in App.tsx');
      const printSlice = appSource.slice(printBlockIdx, printBlockIdx + 5000);
      assert.ok(
        printSlice.includes('resolvedScheduledItems'),
        'Print itinerary block must render country-scoped resolvedScheduledItems'
      );
      assert.ok(
        !printSlice.includes('locationService.resolveDisplayTravelTime'),
        'Print itinerary block must not invoke live-GPS locationService.resolveDisplayTravelTime'
      );
      assert.ok(
        printSlice.includes('resolvePrivacySafeExportTravelTime('),
        'Print itinerary block must use privacy-safe export travel time helper'
      );
    }
  );

  // =========================================================================
  // L. GATE 3B.2 — NAVIGATION & JOURNEY ORIGIN CONTINUITY ACROSS REFRESH
  // =========================================================================
  const PRINCESS_LJUBICA = makeRec({
    id: '58',
    title: "Princess Ljubica's Residence",
    category: 'History',
    location: 'Kosančićev Venac, Belgrade',
    coordinates: { lat: 44.8174, lng: 20.4521 },
    travelTime: '10 min walk from Republic Square',
    countryCode: 'RS',
  });
  const ZEMUN_KAFANAS = makeRec({
    id: '74',
    title: 'Kafanas of Old Zemun',
    category: 'Gastronomy',
    location: 'Zemun, Belgrade',
    coordinates: { lat: 44.8453, lng: 20.4136 },
    travelTime: '22 min from Republic Square',
    countryCode: 'RS',
  });

  runCase(
    'L1. Live Reproduction — Saved New Belgrade 2-Stop Itinerary Preserves Stop 1 (~3.7 km) & Stop 2 (~5.1 km) Origins Across Refresh',
    () => {
      const sessionStore = createMemoryStorage();
      // Global user preference remains Republic Square (default) and must NOT be mutated
      locationService.setSelectedHub('republic_square');
      const globalBefore = { ...locationService.getActiveOrigin('serbia') };

      const nbBundle: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        mobility: 'no_car',
        planBundleId: 'tbplan_nb_live_repro',
      };

      const savedTwoStops: ScheduledJourneyItem[] = [
        { ...PRINCESS_LJUBICA, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: nbBundle },
        { ...ZEMUN_KAFANAS, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: nbBundle },
      ];

      // Initial Planner legs before refresh
      const initialLegs = resolveConsecutiveJourneyLegs(savedTwoStops, 'serbia', 'en');
      const stop1Leg = initialLegs.get('58')!;
      const stop2Leg = initialLegs.get('74')!;
      assert.equal(stop1Leg.legKind, 'departure');
      assert.ok(stop1Leg.originLabel.includes('New Belgrade'));
      assert.equal(stop2Leg.legKind, 'previous_stop');
      assert.equal(stop2Leg.previousStopId, '58');

      // --- STOP 1: Open from Planner -> persist minimal session ref -> simulate full browser refresh ---
      const stop1InitialCtx = buildJourneyOriginContextFromLeg(stop1Leg, 'en')!;
      assert.equal(canPersistSessionItineraryOriginRef(stop1InitialCtx), true);
      saveSessionItineraryOriginRef(
        {
          recId: '58',
          countryId: 'serbia',
          planBundleId: stop1InitialCtx.planBundleId,
          scheduledDate: '2026-12-23',
        },
        sessionStore
      );

      // Verify minimal non-sensitive payload in sessionStorage (zero coords/labels/addresses)
      const rawRefStop1 = sessionStore.getItem(SESSION_ITINERARY_ORIGIN_REF_KEY)!;
      assert.ok(!rawRefStop1.includes('44.'));
      assert.ok(!rawRefStop1.includes('New Belgrade'));

      // After refresh: in-memory activeJourneyOrigin is null, reconstruct from sessionRef + savedTwoStops
      const restoredRef1 = readSessionItineraryOriginRef(sessionStore);
      const reconstructed1 = reconstructJourneyOriginFromSavedItinerary({
        recId: '58',
        countryId: 'serbia',
        resolvedScheduledItems: savedTwoStops,
        language: 'en',
        sessionRef: restoredRef1,
      });
      assert.ok(reconstructed1, 'Stop 1 journey origin must reconstruct across refresh');
      assert.equal(reconstructed1.hubId, 'new_belgrade');
      assert.equal(reconstructed1.legKind, 'departure');
      const stop1Transit = resolveLocalTransitForRecommendation(
        PRINCESS_LJUBICA.coordinates,
        'serbia',
        reconstructed1
      );
      assert.equal(stop1Transit.usingJourneyOrigin, true);
      assert.ok(stop1Transit.transit.originLabelEn.includes('New Belgrade'));
      assert.ok(!stop1Transit.transit.originLabelEn.includes('Republic Square'));
      assert.ok(
        stop1Transit.transit.distanceKm >= 2.8 && stop1Transit.transit.distanceKm <= 4.6,
        `Expected Stop 1 road distance near ~3.7 km from New Belgrade, got ${stop1Transit.transit.distanceKm}`
      );

      // --- STOP 2: Open from Planner -> persist minimal session ref -> simulate full browser refresh ---
      const stop2InitialCtx = buildJourneyOriginContextFromLeg(stop2Leg, 'en')!;
      assert.equal(canPersistSessionItineraryOriginRef(stop2InitialCtx), true);
      saveSessionItineraryOriginRef(
        {
          recId: '74',
          countryId: 'serbia',
          planBundleId: stop2InitialCtx.planBundleId,
          scheduledDate: '2026-12-23',
        },
        sessionStore
      );

      const restoredRef2 = readSessionItineraryOriginRef(sessionStore);
      const reconstructed2 = reconstructJourneyOriginFromSavedItinerary({
        recId: '74',
        countryId: 'serbia',
        resolvedScheduledItems: savedTwoStops,
        language: 'en',
        sessionRef: restoredRef2,
      });
      assert.ok(reconstructed2, 'Stop 2 journey origin must reconstruct across refresh');
      assert.equal(reconstructed2.legKind, 'previous_stop');
      assert.equal(reconstructed2.previousStopTitle, "Princess Ljubica's Residence");
      const stop2Transit = resolveLocalTransitForRecommendation(
        ZEMUN_KAFANAS.coordinates,
        'serbia',
        reconstructed2
      );
      assert.equal(stop2Transit.usingJourneyOrigin, true);
      assert.ok(stop2Transit.transit.originLabelEn.includes("Princess Ljubica's Residence"));
      assert.ok(!stop2Transit.transit.originLabelEn.includes('Republic Square'));
      assert.ok(
        stop2Transit.transit.distanceKm >= 4.0 && stop2Transit.transit.distanceKm <= 5.8,
        `Expected Stop 2 road distance near ~5.1 km from Stop 1, got ${stop2Transit.transit.distanceKm}`
      );

      // Global locationService preference remained completely untouched
      assert.deepEqual(locationService.getActiveOrigin('serbia'), globalBefore);
    }
  );

  runCase(
    'L2. Dynamic Recalculation Across Refresh: Rescheduled, Reordered, Removed & Archived Itinerary Stops Never Use Stale Origins',
    () => {
      const nbBundle: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        planBundleId: 'tbplan_nb_dynamic_l2',
      };
      const baseStops: ScheduledJourneyItem[] = [
        { ...PRINCESS_LJUBICA, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: nbBundle },
        { ...ZEMUN_KAFANAS, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: nbBundle },
      ];
      const stop2Ref: SessionItineraryOriginRef = {
        recId: '74',
        countryId: 'serbia',
        planBundleId: 'tbplan_nb_dynamic_l2',
        scheduledDate: '2026-12-23',
      };

      // 1. Stop 2 rescheduled to a different day -> dynamically recalculates as fresh departure from New Belgrade
      const rescheduled: ScheduledJourneyItem[] = [
        baseStops[0],
        { ...baseStops[1], scheduledDate: '2026-12-24' },
      ];
      const afterReschedule = reconstructJourneyOriginFromSavedItinerary({
        recId: '74',
        countryId: 'serbia',
        resolvedScheduledItems: rescheduled,
        language: 'en',
        sessionRef: stop2Ref,
      });
      assert.ok(afterReschedule);
      assert.equal(afterReschedule.legKind, 'departure');
      assert.equal(afterReschedule.previousStopTitle, undefined);
      assert.ok(afterReschedule.label.includes('New Belgrade'));

      // 2. Stops reordered (Stop 2 moved before Stop 1) -> Stop 2 departs New Belgrade, Stop 1 chains from Stop 2
      const reordered: ScheduledJourneyItem[] = [baseStops[1], baseStops[0]];
      const reorderedStop2 = reconstructJourneyOriginFromSavedItinerary({
        recId: '74',
        countryId: 'serbia',
        resolvedScheduledItems: reordered,
        language: 'en',
        sessionRef: stop2Ref,
      });
      assert.equal(reorderedStop2?.legKind, 'departure');
      assert.ok(reorderedStop2?.label.includes('New Belgrade'));

      const reorderedStop1 = reconstructJourneyOriginFromSavedItinerary({
        recId: '58',
        countryId: 'serbia',
        resolvedScheduledItems: reordered,
        language: 'en',
        sessionRef: { recId: '58', countryId: 'serbia', planBundleId: 'tbplan_nb_dynamic_l2' },
      });
      assert.equal(reorderedStop1?.legKind, 'previous_stop');
      assert.equal(reorderedStop1?.previousStopTitle, 'Kafanas of Old Zemun');

      // 3. Stop 1 removed -> Stop 2 becomes departure from New Belgrade; removed Stop 1 returns null
      const stop1Removed: ScheduledJourneyItem[] = [baseStops[1]];
      const afterRemovalStop2 = reconstructJourneyOriginFromSavedItinerary({
        recId: '74',
        countryId: 'serbia',
        resolvedScheduledItems: stop1Removed,
        language: 'en',
        sessionRef: stop2Ref,
      });
      assert.equal(afterRemovalStop2?.legKind, 'departure');
      assert.ok(afterRemovalStop2?.label.includes('New Belgrade'));

      const afterRemovalStop1 = reconstructJourneyOriginFromSavedItinerary({
        recId: '58',
        countryId: 'serbia',
        resolvedScheduledItems: stop1Removed,
        language: 'en',
        sessionRef: { recId: '58', countryId: 'serbia', planBundleId: 'tbplan_nb_dynamic_l2' },
      });
      assert.equal(afterRemovalStop1, null);

      // 4. Stop 1 archived (`isAvailable: false`) -> Stop 2 becomes departure from New Belgrade; archived Stop 1 returns null
      const stop1Archived: ScheduledJourneyItem[] = [
        { ...baseStops[0], isAvailable: false },
        baseStops[1],
      ];
      assert.equal(
        reconstructJourneyOriginFromSavedItinerary({
          recId: '58',
          countryId: 'serbia',
          resolvedScheduledItems: stop1Archived,
          language: 'en',
          sessionRef: { recId: '58', countryId: 'serbia', planBundleId: 'tbplan_nb_dynamic_l2' },
        }),
        null
      );
      const afterArchiveStop2 = reconstructJourneyOriginFromSavedItinerary({
        recId: '74',
        countryId: 'serbia',
        resolvedScheduledItems: stop1Archived,
        language: 'en',
        sessionRef: stop2Ref,
      });
      assert.equal(afterArchiveStop2?.legKind, 'departure');
      assert.ok(afterArchiveStop2?.label.includes('New Belgrade'));
    }
  );

  runCase(
    'L3. Navigation URL Consistency: Leaving Details & Country Switching Clear Stale ?rec= While Preserving Valid Deep Links & Language',
    () => {
      // 1. Valid direct recommendation URL still parses cleanly
      const recPath = buildCanonicalRecommendationPath({
        countryId: 'serbia',
        lang: 'en',
        recId: '58',
      });
      assert.equal(recPath, '/?country=rs&lang=en&rec=58');
      const parsedRec = parseCampaignDeepLink(recPath.slice(1));
      assert.equal(parsedRec.countryId, 'serbia');
      assert.equal(parsedRec.langParam, 'en');
      assert.equal(parsedRec.recIdParam, '58');

      // 2. Details -> Planner clears rec & preserves country/lang/screen=plan
      const plannerPath = buildCanonicalAppScreenPath({
        screen: 'plan',
        countryId: 'serbia',
        lang: 'en',
        currentSearch: '?country=rs&lang=en&rec=58&src=qr_hotel',
      });
      assert.equal(plannerPath, '/?country=rs&lang=en&screen=plan');
      const parsedPlanner = parseCampaignDeepLink(plannerPath.slice(1));
      assert.equal(parsedPlanner.recIdParam, null);
      assert.equal(parsedPlanner.collectionParam, null);
      assert.equal(parsedPlanner.countryId, 'serbia');
      assert.equal(parsedPlanner.screenParam, 'plan');

      // 3. Details -> Home clears rec & preserves country/lang/screen=home
      const homePath = buildCanonicalAppScreenPath({
        screen: 'home',
        countryId: 'serbia',
        lang: 'sr',
        currentSearch: '?country=rs&lang=sr&rec=58',
      });
      assert.equal(homePath, '/?country=rs&lang=sr&screen=home');
      assert.equal(parseCampaignDeepLink(homePath.slice(1)).recIdParam, null);

      // 4. Serbian Details -> Switch to Hungary -> Hungarian Planner refresh NEVER reopens Serbian rec 58
      const huPlannerPath = buildCanonicalAppScreenPath({
        screen: 'plan',
        countryId: 'hungary',
        lang: 'en',
        currentSearch: '?country=rs&lang=en&rec=58',
      });
      assert.equal(huPlannerPath, '/?country=hu&lang=en&screen=plan');
      const parsedHuRefresh = parseCampaignDeepLink(huPlannerPath.slice(1));
      assert.equal(parsedHuRefresh.countryId, 'hungary');
      assert.equal(parsedHuRefresh.recIdParam, null);
      assert.equal(parsedHuRefresh.screenParam, 'plan');

      // 5. Country Selector clears obsolete country & rec
      const selectorPath = buildCanonicalAppScreenPath({
        screen: 'country-selector',
        countryId: 'serbia',
        lang: 'hu',
        currentSearch: '?country=rs&lang=hu&rec=58&preview=true',
        includePreview: true,
      });
      assert.equal(selectorPath, '/?lang=hu&screen=country-selector&preview=true');
      const parsedSelector = parseCampaignDeepLink(selectorPath.slice(1));
      assert.equal(parsedSelector.countryId, null);
      assert.equal(parsedSelector.recIdParam, null);
      assert.equal(parsedSelector.screenParam, 'country-selector');
      assert.equal(parsedSelector.isPreviewParam, true);

      // 6. Preserves explicit launch flag while stripping private/GPS/origin/collection params
      const cleanWithLaunch = buildCanonicalAppScreenPath({
        screen: 'explore',
        countryId: 'montenegro',
        lang: 'en',
        currentSearch: '?country=rs&rec=58&collection=top&lat=44.8&lng=20.4&pickup=Clinic&launch=home',
      });
      assert.equal(cleanWithLaunch, '/?country=me&lang=en&screen=explore&launch=home');
      assert.ok(!cleanWithLaunch.includes('lat='));
      assert.ok(!cleanWithLaunch.includes('Clinic'));
      assert.ok(!cleanWithLaunch.includes('rec='));
      assert.ok(!cleanWithLaunch.includes('collection='));
    }
  );

  runCase(
    'L4. External Deep Links & Independent Browsing Remain Unaffected (Global Origin Preference, No False Itinerary Context)',
    () => {
      const sessionStore = createMemoryStorage();
      const nbBundle: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        planBundleId: 'tbplan_nb_l4',
      };
      const savedStops: ScheduledJourneyItem[] = [
        { ...PRINCESS_LJUBICA, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: nbBundle },
      ];

      // 1. Direct external deep link (no session ref) -> returns null -> uses normal global origin preference
      assert.equal(readSessionItineraryOriginRef(sessionStore), null);
      assert.equal(
        reconstructJourneyOriginFromSavedItinerary({
          recId: '58',
          countryId: 'serbia',
          resolvedScheduledItems: savedStops,
          language: 'en',
          sessionRef: null,
        }),
        null
      );

      // 2. Session ref cleared when leaving Planner / opening from Home/Explore -> returns null
      saveSessionItineraryOriginRef({ recId: '58', countryId: 'serbia', planBundleId: 'tbplan_nb_l4' }, sessionStore);
      clearSessionItineraryOriginRef(sessionStore);
      assert.equal(readSessionItineraryOriginRef(sessionStore), null);

      // 3. Independent saved recommendation without explicit journeyOrigin -> returns null even if sessionRef exists
      const independentSaved: ScheduledJourneyItem[] = [
        { ...PRINCESS_LJUBICA, scheduledDate: '2026-12-23', isAvailable: true },
      ];
      assert.equal(
        reconstructJourneyOriginFromSavedItinerary({
          recId: '58',
          countryId: 'serbia',
          resolvedScheduledItems: independentSaved,
          language: 'en',
          sessionRef: { recId: '58', countryId: 'serbia' },
        }),
        null
      );
    }
  );

  runCase(
    'L5. Session Continuity Privacy Exclusions & App.tsx Navigation/History Guards',
    () => {
      // 1. Live GPS, medical recovery, sensitive previous stops, raw coords & unconfirmed custom pickups are strictly excluded
      assert.equal(
        canPersistSessionItineraryOriginRef({
          source: 'live_gps',
          countryId: 'serbia',
          label: 'Your Live Location',
          coords: { lat: 44.812345, lng: 20.456789 },
        }),
        false
      );
      assert.equal(
        canPersistSessionItineraryOriginRef({
          source: 'medical_recovery',
          countryId: 'serbia',
          label: 'Your starting area',
          coords: { lat: 44.8012, lng: 20.4612 },
          isSensitive: true,
        }),
        false
      );
      assert.equal(
        canPersistSessionItineraryOriginRef({
          source: 'custom_pickup',
          countryId: 'serbia',
          label: 'Private Apartment 4B',
          coords: { lat: 44.81, lng: 20.45 },
          visitorConfirmedDisclosure: false,
        }),
        false
      );
      assert.equal(
        canPersistSessionItineraryOriginRef({
          source: 'hub',
          countryId: 'serbia',
          hubId: 'new_belgrade',
          label: '44.812345, 20.456789',
          coords: { lat: 44.812345, lng: 20.456789 },
        }),
        false
      );
      assert.equal(
        canPersistSessionItineraryOriginRef({
          source: 'hub',
          countryId: 'serbia',
          hubId: 'new_belgrade',
          label: 'New Belgrade',
          coords: { lat: 44.8125, lng: 20.4152 },
        }),
        true
      );

      // 2. Sensitive medical previous stop NEVER reconstructs across refresh
      const medBundle: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        planBundleId: 'tbplan_med_l5',
      };
      const medStop = makeRec({
        id: 'rs-clinic-l5',
        title: 'Belgrade Dental Aesthetics Clinic',
        category: 'Medical',
        coordinates: { lat: 44.8012, lng: 20.4612 },
        countryCode: 'RS',
      });
      const reconstructedAfterMed = reconstructJourneyOriginFromSavedItinerary({
        recId: '58',
        countryId: 'serbia',
        resolvedScheduledItems: [
          { ...medStop, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: medBundle },
          { ...PRINCESS_LJUBICA, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: medBundle },
        ],
        language: 'en',
        sessionRef: { recId: '58', countryId: 'serbia', planBundleId: 'tbplan_med_l5' },
      });
      assert.equal(reconstructedAfterMed, null);

      // 3. Cross-country or mismatched-bundle session ref fails closed
      const nbBundle: PersistedJourneyOriginMeta = {
        schemaVersion: 1,
        source: 'hub',
        countryId: 'serbia',
        hubId: 'new_belgrade',
        publicLabel: 'New Belgrade',
        planBundleId: 'tbplan_nb_actual',
      };
      assert.equal(
        reconstructJourneyOriginFromSavedItinerary({
          recId: '58',
          countryId: 'hungary',
          resolvedScheduledItems: [
            { ...PRINCESS_LJUBICA, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: nbBundle },
          ],
          language: 'en',
          sessionRef: { recId: '58', countryId: 'serbia', planBundleId: 'tbplan_nb_actual' },
        }),
        null
      );
      assert.equal(
        reconstructJourneyOriginFromSavedItinerary({
          recId: '58',
          countryId: 'serbia',
          resolvedScheduledItems: [
            { ...PRINCESS_LJUBICA, scheduledDate: '2026-12-23', isAvailable: true, journeyOrigin: nbBundle },
          ],
          language: 'en',
          sessionRef: { recId: '58', countryId: 'serbia', planBundleId: 'tbplan_nb_stale_other' },
        }),
        null
      );

      // 4. App.tsx source guards for URL synchronization, session ref cleanup, and Back/Forward restoration
      const appSource = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
      assert.ok(
        appSource.includes('buildCanonicalAppScreenPath({'),
        'App.tsx must update browser URL via buildCanonicalAppScreenPath on screen/country transitions'
      );
      assert.ok(
        appSource.includes('reconstructJourneyOriginFromSavedItinerary({'),
        'App.tsx must reconstruct journey origin dynamically across refresh'
      );
      assert.ok(
        appSource.includes('saveSessionItineraryOriginRef(') &&
          appSource.includes('clearSessionItineraryOriginRef('),
        'App.tsx must manage minimal session-only itinerary origin reference'
      );
      assert.ok(
        appSource.includes("state?.screen === 'details' && (state.recId || parsedUrl.recIdParam)"),
        'handlePopState must support browser Forward/Back restoration into Recommendation Details'
      );
    }
  );

  console.log(`ALL ${passedCount} PHASE 1 GATE 3B TESTS PASSED ✓`);
}

runAllGate3BTests();
