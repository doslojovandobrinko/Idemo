/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { safeStorage } from './safeStorage';

export type LocationHubId = 'republic_square' | 'expo_hub' | 'zemun' | 'live_gps';

export type LocationErrorCode = 'unsupported' | 'denied' | 'timeout' | 'unavailable' | null;

export interface HubDefinition {
  id: LocationHubId;
  name: { en: string; sr: string; es: string; de: string; ru: string; zh: string };
  coordinates: { lat: number; lng: number };
}

export const BASE_LOCATION_HUBS: HubDefinition[] = [
  {
    id: 'republic_square',
    name: {
      en: 'Republic Square (City Center)',
      sr: 'Trg Republike (Centar)',
      es: 'Plaza de la República (Centro)',
      de: 'Republiksplatz (Zentrum)',
      ru: 'Площадь Республики (Центр)',
      zh: '共和国广场（市中心）',
    },
    coordinates: { lat: 44.8154, lng: 20.4607 },
  },
  {
    id: 'expo_hub',
    name: {
      en: 'EXPO 2027 Belgrade Complex',
      sr: 'Kompleks EXPO 2027',
      es: 'Recinto de la EXPO 2027',
      de: 'EXPO 2027 Gelände',
      ru: 'Комплекс ЭКСПО 2027',
      zh: '2027世博会园区',
    },
    coordinates: { lat: 44.7176, lng: 20.2794 },
  },
  {
    id: 'zemun',
    name: {
      en: 'Zemun Old Quarter',
      sr: 'Zemun (Staro jezgro)',
      es: 'Barrio Antiguo Zemun',
      de: 'Zemun Altstadt',
      ru: 'Земун (Старый город)',
      zh: '泽蒙老城区',
    },
    coordinates: { lat: 44.8415, lng: 20.4136 },
  },
];

export interface LocationState {
  selectedHubId: LocationHubId;
  deviceCoords: { lat: number; lng: number } | null;
  isLocating: boolean;
  isWatching: boolean;
  locError: string | null;
  locErrorCode: LocationErrorCode;
  isAbroad: boolean;
  distanceFromBelgradeKm: number | null;
  lastUpdatedAt: number | null;
}

export interface TransitMetrics {
  /** Road-calibrated estimated distance in km */
  distanceKm: number;
  /** Pure straight-line Haversine distance in km */
  straightDistanceKm: number;
  walkingMins: number;
  drivingMins: number;
  recommendedMode: 'walking' | 'taxi' | 'car';
  taxi: { rsd: string; eur: string; rsdNum: number; eurNum: number };
  originLabelSr: string;
  originLabelEn: string;
  originLabels: Record<string, string>;
  isLiveGps: boolean;
  isWatching: boolean;
  isAbroad: boolean;
  distanceFromBelgradeKm: number | null;
}

const BELGRADE_CENTER = { lat: 44.8154, lng: 20.4607 };

/**
 * Geographic bounding box covering all of Serbia (Subotica to Preševo, Tara/Drina to Stara Planina/Đerdap)
 * with slight border margin so travelers anywhere in Serbia receive live recalculated distances.
 */
export const SERBIA_BOUNDS = {
  minLat: 41.85,
  maxLat: 46.25,
  minLng: 18.8,
  maxLng: 23.05,
} as const;

/** Minimum movement (in km) before a live GPS watch triggers a UI recalculation (200 m). */
export const LIVE_WATCH_MIN_MOVE_KM = 0.2;

/** Minimum interval (in ms) between non-initial live GPS recalculations unless moved > 500 m. */
export const LIVE_WATCH_MIN_INTERVAL_MS = 15000;

/**
 * Returns true if coordinates fall within Serbia's geographic bounds.
 */
export function isWithinSerbiaBounds(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= SERBIA_BOUNDS.minLat &&
    lat <= SERBIA_BOUNDS.maxLat &&
    lng >= SERBIA_BOUNDS.minLng &&
    lng <= SERBIA_BOUNDS.maxLng
  );
}

/**
 * Pure straight-line Haversine distance in km (rounded to 0.1 km).
 */
export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Offline road-calibrated distance estimate in km.
 * Applies a realistic road-tortuosity factor to Haversine straight-line distance
 * without requiring external routing APIs.
 */
export function calculateRoadDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): { straightKm: number; roadKm: number } {
  const straightKm = calculateDistanceKm(lat1, lon1, lat2, lon2);
  if (straightKm <= 0) {
    return { straightKm: 0, roadKm: 0 };
  }
  const factor = straightKm <= 1.2 ? 1.15 : straightKm <= 25 ? 1.22 : 1.28;
  const roadKm = Math.round(straightKm * factor * 10) / 10;
  return { straightKm, roadKm };
}

/**
 * Standard Belgrade Taxi Tariff 1 estimate.
 */
export function calculateTaxiFare(distanceKm: number): {
  rsd: string;
  eur: string;
  rsdNum: number;
  eurNum: number;
} {
  const baseStart = 270;
  const ratePerKm = 100;
  const estimatedRsd = Math.round(baseStart + distanceKm * ratePerKm);
  const estimatedEur = Math.round(estimatedRsd / 117);

  const minRsd = Math.max(350, Math.round(estimatedRsd * 0.95));
  const maxRsd = Math.round(estimatedRsd * 1.15);
  const minEur = Math.max(3, Math.round(estimatedEur * 0.95));
  const maxEur = Math.round(estimatedEur * 1.15);

  return {
    rsd: `${minRsd} - ${maxRsd} RSD`,
    eur: `€${minEur} - €${maxEur}`,
    rsdNum: estimatedRsd,
    eurNum: estimatedEur,
  };
}

const LIVE_ORIGIN_LABELS: Record<string, string> = {
  en: 'Your Live Location',
  sr: 'Vaša trenutna lokacija',
  es: 'Tu ubicación actual',
  de: 'Ihr aktueller Standort',
  ru: 'Ваша текущая локация',
  zh: '您的当前位置',
};

const LOCATION_ERROR_MESSAGES: Record<Exclude<LocationErrorCode, null>, Record<string, string>> = {
  unsupported: {
    en: 'Location is not supported on this device. Using Belgrade Center.',
    sr: 'Geolociranje nije podržano na ovom uređaju. Koristi se centar Beograda.',
    es: 'La geolocalización no es compatible en este dispositivo. Usando el centro de Belgrado.',
    de: 'Standortdienste werden auf diesem Gerät nicht unterstützt. Belgrad-Zentrum wird verwendet.',
    ru: 'Геолокация не поддерживается на этом устройстве. Используется центр Белграда.',
    zh: '此设备不支持定位，已默认使用贝尔格莱德市中心。',
  },
  denied: {
    en: 'Location permission was declined. Distances remain calculated from Belgrade Center.',
    sr: 'Pristup lokaciji je odbijen. Udaljenosti ostaju iz centra Beograda.',
    es: 'Permiso de ubicación denegado. Las distancias se calculan desde el centro de Belgrado.',
    de: 'Standortberechtigung abgelehnt. Entfernungen werden ab Belgrad-Zentrum berechnet.',
    ru: 'Доступ к геолокации отклонён. Расстояния рассчитываются от центра Белграда.',
    zh: '已拒绝位置权限，距离仍按贝尔格莱德市中心计算。',
  },
  timeout: {
    en: 'GPS signal timed out. You can retry or keep Belgrade Center.',
    sr: 'Isteklo je vreme za očitavanje GPS signala. Možete pokušati ponovo.',
    es: 'Tiempo de espera GPS agotado. Puede volver a intentarlo.',
    de: 'GPS-Zeitüberschreitung. Bitte versuchen Sie es erneut.',
    ru: 'Превышено время ожидания GPS-сигнала. Попробуйте снова.',
    zh: 'GPS定位超时，请重试或继续使用贝尔格莱德市中心。',
  },
  unavailable: {
    en: 'GPS location is currently unavailable. Using Belgrade Center.',
    sr: 'GPS lokacija trenutno nije dostupna. Koristi se centar Beograda.',
    es: 'Ubicación GPS no disponible temporalmente. Usando el centro de Belgrado.',
    de: 'GPS-Standort derzeit nicht verfügbar. Belgrad-Zentrum wird verwendet.',
    ru: 'GPS-локация временно недоступна. Используется центр Белграда.',
    zh: '当前无法获取GPS位置，已使用贝尔格莱德市中心。',
  },
};

export function getLocalizedLocationError(
  errorCode: LocationErrorCode,
  language: string = 'en'
): string | null {
  if (!errorCode) return null;
  const lang = String(language || 'en').toLowerCase();
  return LOCATION_ERROR_MESSAGES[errorCode][lang] || LOCATION_ERROR_MESSAGES[errorCode].en;
}

export function getLocalizedAbroadNotice(
  distanceFromBelgradeKm: number | null,
  language: string = 'en'
): string {
  const km = Math.round(distanceFromBelgradeKm || 0);
  const lang = String(language || 'en').toLowerCase();
  switch (lang) {
    case 'sr':
      return `Nalazite se van Srbije (~${km} km od Beograda). Udaljenosti se prikazuju od izabranog centra.`;
    case 'es':
      return `Tu ubicación está fuera de Serbia (~${km} km de Belgrado). Distancias calculadas desde el centro.`;
    case 'de':
      return `Ihr Standort liegt außerhalb Serbiens (~${km} km von Belgrad). Entfernungen ab Zentrum.`;
    case 'ru':
      return `Вы находитесь за пределами Сербии (~${km} км от Белграда). Расстояния указаны от центра.`;
    case 'zh':
      return `您目前位于塞尔维亚境外（距贝尔格莱德约 ${km} 公里），距离按所选中心计算。`;
    default:
      return `You are outside Serbia (~${km} km from Belgrade). Distances are shown from your selected hub.`;
  }
}

export function formatDynamicTravelTime(transit: TransitMetrics, language: string = 'en'): string {
  const lang = String(language || 'en').toLowerCase();
  const isWalking = transit.recommendedMode === 'walking';
  const totalMins = isWalking ? transit.walkingMins : transit.drivingMins;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;

  const formatDurationParts = (): string => {
    if (hours > 0) {
      if (lang === 'zh') return mins > 0 ? `${hours}小时${mins}分` : `${hours}小时`;
      if (lang === 'ru') return mins > 0 ? `${hours} ч ${mins} мин` : `${hours} ч`;
      if (lang === 'de') return mins > 0 ? `${hours} Std. ${mins} Min.` : `${hours} Std.`;
      if (lang === 'sr') return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
    if (lang === 'zh') return `${totalMins}分钟`;
    if (lang === 'ru') return `${totalMins} мин`;
    if (lang === 'de') return `${totalMins} Min.`;
    return `${totalMins} min`;
  };

  const dur = formatDurationParts();

  if (isWalking) {
    switch (lang) {
      case 'sr':
        return `~${dur} peške (od Vas)`;
      case 'es':
        return `~${dur} a pie (desde ti)`;
      case 'de':
        return `~${dur} zu Fuß (ab Standort)`;
      case 'ru':
        return `~${dur} пешком (от вас)`;
      case 'zh':
        return `步行约 ${dur}（距您）`;
      default:
        return `~${dur} walk (from you)`;
    }
  }

  switch (lang) {
    case 'sr':
      return `~${dur} vožnje (od Vas)`;
    case 'es':
      return `~${dur} en coche (desde ti)`;
    case 'de':
      return `~${dur} Fahrt (ab Standort)`;
    case 'ru':
      return `~${dur} на авто (от вас)`;
    case 'zh':
      return `车程约 ${dur}（距您）`;
    default:
      return `~${dur} drive (from you)`;
  }
}

// Persistent preference keys (coordinates stay strictly local on device)
const STORAGE_KEY_HUB = 'idemo_visitor_hub_v1';
const STORAGE_KEY_COORDS = 'idemo_visitor_coords_v1';

function buildInitialState(): LocationState {
  let initialHub: LocationHubId = 'republic_square';
  let initialCoords: { lat: number; lng: number } | null = null;
  let isAbroad = false;
  let distFromBelgrade: number | null = null;

  try {
    const savedHub = safeStorage.getItem(STORAGE_KEY_HUB);
    if (
      savedHub === 'republic_square' ||
      savedHub === 'expo_hub' ||
      savedHub === 'zemun' ||
      savedHub === 'live_gps'
    ) {
      initialHub = savedHub as LocationHubId;
    }
    const savedCoordsRaw = safeStorage.getItem(STORAGE_KEY_COORDS);
    if (savedCoordsRaw) {
      const parsed = JSON.parse(savedCoordsRaw);
      if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
        initialCoords = parsed;
        distFromBelgrade = calculateDistanceKm(
          BELGRADE_CENTER.lat,
          BELGRADE_CENTER.lng,
          parsed.lat,
          parsed.lng
        );
        if (!isWithinSerbiaBounds(parsed.lat, parsed.lng)) {
          isAbroad = true;
          if (initialHub === 'live_gps') {
            initialHub = 'republic_square';
          }
        }
      }
    }
  } catch {
    // Fail-safe to Belgrade Center default
  }

  return {
    selectedHubId: initialHub,
    deviceCoords: initialCoords,
    isLocating: false,
    isWatching: false,
    locError: null,
    locErrorCode: null,
    isAbroad,
    distanceFromBelgradeKm: distFromBelgrade,
    lastUpdatedAt: null,
  };
}

let currentState: LocationState = buildInitialState();
let activeWatchId: number | null = null;
let visibilityListenerAttached = false;

type Listener = (state: LocationState) => void;
const listeners = new Set<Listener>();

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn(currentState);
    } catch (e) {
      console.warn('Location listener error:', e);
    }
  });
}

function clearActiveWatch() {
  if (activeWatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      navigator.geolocation.clearWatch(activeWatchId);
    } catch {
      // Ignore cleanup failures
    }
  }
  activeWatchId = null;
  if (currentState.isWatching) {
    currentState = { ...currentState, isWatching: false };
  }
}

function applyReceivedCoordinates(
  coords: { lat: number; lng: number },
  options: { forceEmit?: boolean; now?: number } = {}
): boolean {
  const now = options.now ?? Date.now();
  const prevCoords = currentState.deviceCoords;

  // Movement & time throttle for battery-safe, flicker-free live updates
  if (!options.forceEmit && prevCoords && currentState.lastUpdatedAt) {
    const movedKm = calculateDistanceKm(prevCoords.lat, prevCoords.lng, coords.lat, coords.lng);
    const elapsedMs = now - currentState.lastUpdatedAt;
    if (movedKm < LIVE_WATCH_MIN_MOVE_KM) {
      return false;
    }
    if (elapsedMs < LIVE_WATCH_MIN_INTERVAL_MS && movedKm < 0.5) {
      return false;
    }
  }

  const distFromCenter = calculateDistanceKm(
    BELGRADE_CENTER.lat,
    BELGRADE_CENTER.lng,
    coords.lat,
    coords.lng
  );
  const isAbroad = !isWithinSerbiaBounds(coords.lat, coords.lng);
  const effectiveHub: LocationHubId = isAbroad ? 'republic_square' : 'live_gps';

  if (isAbroad) {
    clearActiveWatch();
  }

  currentState = {
    ...currentState,
    selectedHubId: effectiveHub,
    deviceCoords: coords,
    isLocating: false,
    isWatching: isAbroad ? false : activeWatchId !== null,
    locError: null,
    locErrorCode: null,
    isAbroad,
    distanceFromBelgradeKm: distFromCenter,
    lastUpdatedAt: now,
  };

  try {
    safeStorage.setItem(STORAGE_KEY_HUB, effectiveHub);
    safeStorage.setItem(STORAGE_KEY_COORDS, JSON.stringify(coords));
  } catch {
    // Ignore storage quota errors
  }

  notifyListeners();
  return true;
}

function attachVisibilityGuard() {
  if (visibilityListenerAttached || typeof document === 'undefined') return;
  visibilityListenerAttached = true;

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      // Pause GPS watch in background to protect battery
      if (activeWatchId !== null) {
        clearActiveWatch();
        notifyListeners();
      }
    } else if (
      document.visibilityState === 'visible' &&
      currentState.selectedHubId === 'live_gps' &&
      !currentState.isAbroad
    ) {
      locationService.startLiveWatch();
    }
  });
}

// Silently resume live watching on startup ONLY if user previously opted in AND permission is already 'granted'
function trySilentResumeIfAlreadyGranted() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (currentState.selectedHubId !== 'live_gps' || currentState.isAbroad) return;
  if (!navigator.geolocation) return;

  attachVisibilityGuard();

  const perms = (navigator as Navigator & { permissions?: Permissions }).permissions;
  if (!perms || typeof perms.query !== 'function') return;

  perms
    .query({ name: 'geolocation' as PermissionName })
    .then((status) => {
      if (
        status.state === 'granted' &&
        currentState.selectedHubId === 'live_gps' &&
        !currentState.isAbroad
      ) {
        locationService.startLiveWatch();
      }
    })
    .catch(() => {
      // Never prompt automatically if Permissions API is unavailable
    });
}

trySilentResumeIfAlreadyGranted();

export const locationService = {
  getState(): LocationState {
    return currentState;
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  startLiveWatch(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.geolocation) {
      return false;
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return false;
    }
    if (activeWatchId !== null) {
      return true;
    }

    attachVisibilityGuard();

    try {
      activeWatchId = navigator.geolocation.watchPosition(
        (position) => {
          applyReceivedCoordinates({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          // On permission revocation, cleanly stop watching and fall back to Belgrade Center
          if (error.code === error.PERMISSION_DENIED) {
            clearActiveWatch();
            currentState = {
              ...currentState,
              selectedHubId: 'republic_square',
              isLocating: false,
              isWatching: false,
              locErrorCode: 'denied',
              locError: LOCATION_ERROR_MESSAGES.denied.sr,
            };
            try {
              safeStorage.setItem(STORAGE_KEY_HUB, 'republic_square');
            } catch {}
            notifyListeners();
          }
        },
        {
          enableHighAccuracy: false,
          timeout: 15000,
          maximumAge: 30000,
        }
      );

      if (!currentState.isWatching) {
        currentState = { ...currentState, isWatching: true };
        notifyListeners();
      }
      return true;
    } catch {
      activeWatchId = null;
      return false;
    }
  },

  stopLiveWatch(): void {
    const wasWatching = activeWatchId !== null || currentState.isWatching;
    clearActiveWatch();
    if (wasWatching) {
      notifyListeners();
    }
  },

  setSelectedHub(hubId: LocationHubId): void {
    if (hubId === 'live_gps') {
      if (!currentState.deviceCoords || currentState.isAbroad) {
        this.requestDeviceLocation();
        return;
      }
      currentState = {
        ...currentState,
        selectedHubId: 'live_gps',
        locError: null,
        locErrorCode: null,
      };
      try {
        safeStorage.setItem(STORAGE_KEY_HUB, 'live_gps');
      } catch {}
      this.startLiveWatch();
      notifyListeners();
      return;
    }

    // Switching to any fixed Belgrade hub immediately stops GPS watching
    clearActiveWatch();

    if (currentState.selectedHubId === hubId && !currentState.locError && !currentState.locErrorCode) {
      notifyListeners();
      return;
    }

    currentState = {
      ...currentState,
      selectedHubId: hubId,
      isWatching: false,
      locError: null,
      locErrorCode: null,
    };

    try {
      safeStorage.setItem(STORAGE_KEY_HUB, hubId);
    } catch {}

    notifyListeners();
  },

  requestDeviceLocation(onComplete?: (success: boolean) => void): void {
    if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.geolocation) {
      currentState = {
        ...currentState,
        isLocating: false,
        isWatching: false,
        locErrorCode: 'unsupported',
        locError: LOCATION_ERROR_MESSAGES.unsupported.sr,
      };
      notifyListeners();
      onComplete?.(false);
      return;
    }

    currentState = {
      ...currentState,
      isLocating: true,
      locError: null,
      locErrorCode: null,
    };
    notifyListeners();

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        applyReceivedCoordinates(coords, { forceEmit: true });
        if (!currentState.isAbroad) {
          this.startLiveWatch();
        }
        onComplete?.(true);
      },
      (error) => {
        console.warn('Geolocation acquisition error:', error);
        let code: Exclude<LocationErrorCode, null> = 'denied';
        if (error.code === error.TIMEOUT) {
          code = 'timeout';
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          code = 'unavailable';
        }

        clearActiveWatch();
        currentState = {
          ...currentState,
          isLocating: false,
          isWatching: false,
          locErrorCode: code,
          locError: LOCATION_ERROR_MESSAGES[code].sr,
        };
        notifyListeners();
        onComplete?.(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
    );
  },

  getActiveOrigin(): {
    coords: { lat: number; lng: number };
    labelSr: string;
    labelEn: string;
    labels: Record<string, string>;
    isLiveGps: boolean;
    isWatching: boolean;
    isAbroad: boolean;
  } {
    const isLiveActive =
      currentState.selectedHubId === 'live_gps' &&
      !!currentState.deviceCoords &&
      !currentState.isAbroad;

    if (isLiveActive) {
      return {
        coords: currentState.deviceCoords!,
        labelSr: LIVE_ORIGIN_LABELS.sr,
        labelEn: LIVE_ORIGIN_LABELS.en,
        labels: LIVE_ORIGIN_LABELS,
        isLiveGps: true,
        isWatching: currentState.isWatching,
        isAbroad: false,
      };
    }

    const hub =
      BASE_LOCATION_HUBS.find((h) => h.id === currentState.selectedHubId) || BASE_LOCATION_HUBS[0];
    return {
      coords: hub.coordinates,
      labelSr: hub.name.sr,
      labelEn: hub.name.en,
      labels: hub.name,
      isLiveGps: false,
      isWatching: false,
      isAbroad: currentState.isAbroad,
    };
  },

  calculateTransitTo(destinationCoords?: { lat: number; lng: number } | null): TransitMetrics {
    const defaultCoords = { lat: 44.8154, lng: 20.4607 };
    const dest =
      destinationCoords &&
      typeof destinationCoords.lat === 'number' &&
      typeof destinationCoords.lng === 'number' &&
      destinationCoords.lat !== 0
        ? destinationCoords
        : defaultCoords;

    const origin = this.getActiveOrigin();
    const { straightKm, roadKm } = calculateRoadDistanceKm(
      origin.coords.lat,
      origin.coords.lng,
      dest.lat,
      dest.lng
    );

    // Walking speed: ~4.6 km/h on city paths
    const walkingMins = Math.max(2, Math.round((roadKm / 4.6) * 60));

    // Driving speed: ~38 km/h urban, ~78 km/h Serbian intercity/highway
    const avgDrivingSpeed = roadKm > 35 ? 78 : 38;
    const drivingMins = Math.max(4, Math.round((roadKm / avgDrivingSpeed) * 60));

    let recommendedMode: 'walking' | 'taxi' | 'car' = 'taxi';
    if (roadKm <= 1.8) {
      recommendedMode = 'walking';
    } else if (roadKm > 35) {
      recommendedMode = 'car';
    }

    const taxi = calculateTaxiFare(roadKm);

    return {
      distanceKm: roadKm,
      straightDistanceKm: straightKm,
      walkingMins,
      drivingMins,
      recommendedMode,
      taxi,
      originLabelSr: origin.labelSr,
      originLabelEn: origin.labelEn,
      originLabels: origin.labels,
      isLiveGps: origin.isLiveGps,
      isWatching: origin.isWatching,
      isAbroad: origin.isAbroad,
      distanceFromBelgradeKm: currentState.distanceFromBelgradeKm,
    };
  },

  /**
   * Returns a dynamic travel-time label from the visitor's live location when Live GPS is active
   * and coordinates are valid; otherwise preserves the original static editorial travelTime text.
   */
  resolveDisplayTravelTime(
    destinationCoords: { lat: number; lng: number } | null | undefined,
    staticTravelTime: string | undefined,
    language: string = 'en'
  ): string {
    const isCalibrated =
      Boolean(destinationCoords) &&
      typeof destinationCoords?.lat === 'number' &&
      typeof destinationCoords?.lng === 'number' &&
      destinationCoords.lat !== 0 &&
      destinationCoords.lng !== 0;

    const origin = this.getActiveOrigin();
    if (origin.isLiveGps && isCalibrated) {
      const transit = this.calculateTransitTo(destinationCoords);
      return formatDynamicTravelTime(transit, language);
    }

    return staticTravelTime || '';
  },

  /** Internal test helper to reset state cleanly between automated unit tests. */
  __resetForTests(): void {
    clearActiveWatch();
    currentState = {
      selectedHubId: 'republic_square',
      deviceCoords: null,
      isLocating: false,
      isWatching: false,
      locError: null,
      locErrorCode: null,
      isAbroad: false,
      distanceFromBelgradeKm: null,
      lastUpdatedAt: null,
    };
    try {
      safeStorage.removeItem(STORAGE_KEY_HUB);
      safeStorage.removeItem(STORAGE_KEY_COORDS);
    } catch {}
    notifyListeners();
  },

  /** Internal test helper to simulate live GPS updates through the exact same throttle & geofence logic. */
  __simulateLivePositionForTests(
    coords: { lat: number; lng: number },
    options?: { forceEmit?: boolean; now?: number }
  ): boolean {
    return applyReceivedCoordinates(coords, options);
  },
};
