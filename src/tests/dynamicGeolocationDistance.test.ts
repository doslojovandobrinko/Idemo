import assert from 'node:assert/strict';
import {
  BASE_LOCATION_HUBS,
  SERBIA_BOUNDS,
  LIVE_WATCH_MIN_MOVE_KM,
  LIVE_WATCH_MIN_INTERVAL_MS,
  isWithinSerbiaBounds,
  calculateDistanceKm,
  calculateRoadDistanceKm,
  formatDynamicTravelTime,
  getLocalizedAbroadNotice,
  getLocalizedLocationError,
  locationService,
} from '../lib/locationService';

const BELGRADE_CENTER = BASE_LOCATION_HUBS[0].coordinates;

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

console.log('Running Dynamic Geolocation Distance Tests...');

runTest('Serbia-wide geofence accepts destinations across all of Serbia (>180 km from Belgrade)', () => {
  const serbiaLocations = [
    { name: 'Belgrade', lat: 44.8162, lng: 20.4605 },
    { name: 'Novi Sad', lat: 45.2671, lng: 19.8335 },
    { name: 'Subotica', lat: 46.1005, lng: 19.6651 },
    { name: 'Niš', lat: 43.3209, lng: 21.8958 },
    { name: 'Zlatibor', lat: 43.7279, lng: 19.6997 },
    { name: 'Uvac Meanders', lat: 43.3547, lng: 19.9562 },
    { name: 'Tara National Park', lat: 43.9167, lng: 19.4500 },
    { name: 'Kopaonik', lat: 43.2856, lng: 20.8089 },
    { name: 'Pirot', lat: 43.1531, lng: 22.5861 },
  ];

  for (const loc of serbiaLocations) {
    assert.equal(
      isWithinSerbiaBounds(loc.lat, loc.lng),
      true,
      `${loc.name} (${loc.lat}, ${loc.lng}) should be inside Serbia bounds`
    );
  }

  // Confirm Niš is indeed >180km from Belgrade (previously rejected by old 180km Belgrade cutoff)
  const belgradeToNis = calculateDistanceKm(BELGRADE_CENTER.lat, BELGRADE_CENTER.lng, 43.3209, 21.8958);
  assert.ok(belgradeToNis > 195, `Belgrade to Niš should exceed old 180km cutoff (got ${belgradeToNis.toFixed(1)} km)`);
});

runTest('Serbia-wide geofence rejects international coordinates and safely falls back to Republic Square', () => {
  const abroadLocations = [
    { name: 'London', lat: 51.5074, lng: -0.1278 },
    { name: 'New York', lat: 40.7128, lng: -74.0060 },
    { name: 'Berlin', lat: 52.5200, lng: 13.4050 },
    { name: 'Tokyo', lat: 35.6762, lng: 139.6503 },
    { name: 'Invalid NaN', lat: Number.NaN, lng: 20.46 },
  ];

  for (const loc of abroadLocations) {
    assert.equal(
      isWithinSerbiaBounds(loc.lat, loc.lng),
      false,
      `${loc.name} should be outside Serbia bounds`
    );
  }

  locationService.__resetForTests();
  locationService.__simulateLivePositionForTests({ lat: 51.5074, lng: -0.1278 }, { forceEmit: true });
  const state = locationService.getState();
  assert.equal(state.isAbroad, true);
  assert.equal(state.selectedHubId, 'republic_square');
  const origin = locationService.getActiveOrigin();
  assert.equal(origin.isLiveGps, false);
  assert.equal(origin.coords.lat, BELGRADE_CENTER.lat);
  assert.equal(origin.coords.lng, BELGRADE_CENTER.lng);
});

runTest('Road-calibrated offline distance applies realistic tortuosity multipliers', () => {
  // Short urban walk (~0.8 km straight line -> ~1.15x)
  const shortRes = calculateRoadDistanceKm(44.8162, 20.4605, 44.8230, 20.4570);
  assert.ok(shortRes.roadKm > shortRes.straightKm, 'Road distance should exceed straight-line distance');
  assert.ok(Math.abs(shortRes.roadKm / shortRes.straightKm - 1.15) < 0.08, 'Short distance multiplier should be ~1.15x');

  // Intercity Belgrade -> Novi Sad (~70 km straight line -> ~1.28x ≈ 90 km road)
  const bgNsRes = calculateRoadDistanceKm(44.8162, 20.4605, 45.2671, 19.8335);
  assert.ok(
    bgNsRes.roadKm >= 80 && bgNsRes.roadKm <= 105,
    `Belgrade->Novi Sad road estimate should be realistic (got ${bgNsRes.roadKm.toFixed(1)} km)`
  );
  assert.ok(Math.abs(bgNsRes.roadKm / bgNsRes.straightKm - 1.28) < 0.02, 'Intercity multiplier should be ~1.28x');
});

runTest('Dynamic live updates throttle GPS jitter (<200m), debounce short walks (<15s), and fire immediately on fast moves (>=500m)', () => {
  locationService.__resetForTests();

  let notifications = 0;
  const unsub = locationService.subscribe(() => {
    notifications++;
  });

  const t0 = 1_700_000_000_000;
  // First fix in Niš
  const acceptedInitial = locationService.__simulateLivePositionForTests(
    { lat: 43.3209, lng: 21.8958 },
    { forceEmit: true, now: t0 }
  );
  assert.equal(acceptedInitial, true);
  assert.equal(notifications, 1);
  assert.equal(locationService.getActiveOrigin().isLiveGps, true);

  // Tiny GPS jitter (~35 meters) -> always ignored even after 30s
  const acceptedJitter = locationService.__simulateLivePositionForTests(
    { lat: 43.3212, lng: 21.8959 },
    { forceEmit: false, now: t0 + 30_000 }
  );
  assert.equal(acceptedJitter, false, `Jitter under ${LIVE_WATCH_MIN_MOVE_KM * 1000}m should be throttled`);
  assert.equal(notifications, 1);

  // Moderate walk (~330 meters) only 4s later -> debounced until 15s interval elapses
  const debouncedWalk = locationService.__simulateLivePositionForTests(
    { lat: 43.3239, lng: 21.8958 },
    { forceEmit: false, now: t0 + 4_000 }
  );
  assert.equal(debouncedWalk, false, 'Move between 200m and 500m within 15s should be debounced');
  assert.equal(notifications, 1);

  // Same ~330m walk after >15s interval -> accepted!
  const acceptedWalkAfterInterval = locationService.__simulateLivePositionForTests(
    { lat: 43.3239, lng: 21.8958 },
    { forceEmit: false, now: t0 + LIVE_WATCH_MIN_INTERVAL_MS + 500 }
  );
  assert.equal(acceptedWalkAfterInterval, true, 'Move >= 200m after 15s interval should emit');
  assert.equal(notifications, 2);

  // Large driving move (~800m) only 2s later -> accepted immediately!
  const acceptedFastMove = locationService.__simulateLivePositionForTests(
    { lat: 43.3311, lng: 21.8958 },
    { forceEmit: false, now: t0 + LIVE_WATCH_MIN_INTERVAL_MS + 2_500 }
  );
  assert.equal(acceptedFastMove, true, 'Move >= 500m should emit immediately');
  assert.equal(notifications, 3);

  unsub();
});

runTest('Dynamic distance recalculates dramatically as visitor travels from Belgrade -> Niš -> Zlatibor toward Uvac', () => {
  locationService.__resetForTests();
  const uvacCoords = { lat: 43.3547, lng: 19.9562 };

  // 1. Default Belgrade Center
  const fromBelgrade = locationService.calculateTransitTo(uvacCoords);
  assert.ok(fromBelgrade.distanceKm > 190, `Belgrade to Uvac road distance should be >190 km (got ${fromBelgrade.distanceKm})`);

  // 2. Live GPS in Niš
  locationService.__simulateLivePositionForTests({ lat: 43.3209, lng: 21.8958 }, { forceEmit: true });
  const fromNis = locationService.calculateTransitTo(uvacCoords);
  assert.equal(locationService.getActiveOrigin().isLiveGps, true);
  assert.ok(fromNis.distanceKm > 170 && fromNis.distanceKm < 230, `Niš to Uvac road distance got ${fromNis.distanceKm}`);

  // 3. Visitor moves to Zlatibor (much closer to Uvac!)
  locationService.__simulateLivePositionForTests({ lat: 43.7279, lng: 19.6997 }, { forceEmit: false, now: Date.now() + 20_000 });
  const fromZlatibor = locationService.calculateTransitTo(uvacCoords);
  assert.ok(fromZlatibor.distanceKm < 80, `Zlatibor to Uvac road distance should be <80 km (got ${fromZlatibor.distanceKm})`);
  assert.ok(fromZlatibor.drivingMins < fromBelgrade.drivingMins, 'Driving time from Zlatibor should be much shorter than from Belgrade');

  // 4. Switching back to Belgrade hub cleanly disables Live GPS and restores Belgrade distance
  locationService.setSelectedHub('republic_square');
  assert.equal(locationService.getActiveOrigin().isLiveGps, false);
  const restoredBelgrade = locationService.calculateTransitTo(uvacCoords);
  assert.equal(restoredBelgrade.distanceKm, fromBelgrade.distanceKm);
});

runTest('resolveDisplayTravelTime preserves static editorial travelTime when GPS is off and returns localized dynamic time when Live GPS is active', () => {
  locationService.__resetForTests();
  const uvacCoords = { lat: 43.3547, lng: 19.9562 };
  const staticEditorial = '4h from Belgrade';

  // GPS OFF -> preserve editorial text verbatim
  assert.equal(
    locationService.resolveDisplayTravelTime(uvacCoords, staticEditorial, 'en'),
    staticEditorial
  );

  // GPS ON in Zlatibor -> dynamically recomputed in all 6 languages
  locationService.__simulateLivePositionForTests({ lat: 43.7279, lng: 19.6997 }, { forceEmit: true });
  const langs = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;
  for (const lang of langs) {
    const resolved = locationService.resolveDisplayTravelTime(uvacCoords, staticEditorial, lang);
    assert.notEqual(resolved, staticEditorial, `Live GPS (${lang}) should replace static Belgrade travelTime`);
    assert.ok(
      lang === 'zh' ? resolved.includes('约') : resolved.startsWith('~'),
      `Live GPS travel time (${lang}) should show approximate indicator (got "${resolved}")`
    );
    assert.ok(resolved.length >= 6, `Live GPS travel time (${lang}) should be non-empty`);
  }

  // Verify walking format for very nearby destination (<= 1.8 km)
  const nearbyTransit = locationService.calculateTransitTo({ lat: 43.7320, lng: 19.7010 });
  const nearbyText = formatDynamicTravelTime(nearbyTransit, 'en');
  assert.ok(nearbyText.includes('walk'), `Nearby distance should recommend walking (got "${nearbyText}")`);

  // Verify all 6 languages provide localized abroad & error messages
  for (const lang of langs) {
    assert.ok(getLocalizedAbroadNotice(1690, lang).length > 10, `Abroad notice missing for ${lang}`);
    assert.ok((getLocalizedLocationError('denied', lang) || '').length > 10, `Denied error missing for ${lang}`);
    assert.ok((getLocalizedLocationError('timeout', lang) || '').length > 10, `Timeout error missing for ${lang}`);
    assert.ok((getLocalizedLocationError('unsupported', lang) || '').length > 10, `Unsupported error missing for ${lang}`);
  }
});

runTest('SERBIA_BOUNDS sanity check', () => {
  assert.ok(SERBIA_BOUNDS.minLat < SERBIA_BOUNDS.maxLat);
  assert.ok(SERBIA_BOUNDS.minLng < SERBIA_BOUNDS.maxLng);
});

console.log(`All ${passed} dynamic geolocation distance tests passed!`);
