/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { safeStorage } from './safeStorage';
import { type CountryId, findCountryConfigStrict } from '../config/countries';

export type LocationHubId = 'republic_square' | 'expo_hub' | 'zemun' | 'live_gps';

export type LocationErrorCode = 'unsupported' | 'denied' | 'timeout' | 'unavailable' | null;

export interface HubDefinition {
  id: LocationHubId;
  name: Record<string, string> & { en: string; sr: string; es: string; de: string; ru: string; zh: string };
  coordinates: { lat: number; lng: number };
}

export const BASE_LOCATION_HUBS: HubDefinition[] = [
  {
    id: 'republic_square',
    name: {
      en: 'Republic Square (City Center)',
      sr: 'Trg Republike (Centar)',
      hu: 'Köztársaság tér (Belgrád központ)',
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
      hu: 'EXPO 2027 Belgrád komplexum',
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
      hu: 'Zimony óváros',
      es: 'Barrio Antiguo Zemun',
      de: 'Zemun Altstadt',
      ru: 'Земун (Старый город)',
      zh: '泽蒙老城区',
    },
    coordinates: { lat: 44.8415, lng: 20.4136 },
  },
];

export interface CountryCapitalDefinition {
  countryId: CountryId;
  coords: { lat: number; lng: number };
  capitalName: Record<string, string>;
  countryName: Record<string, string>;
  hubLabels: Record<string, string>;
  bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number };
}

export function getCountryCapitalDefinition(countryId: CountryId): CountryCapitalDefinition {
  const builtIn = COUNTRY_CAPITAL_HUBS[countryId];
  if (builtIn) return builtIn;
  const cfg = findCountryConfigStrict(countryId);
  if (cfg) {
    const center = cfg.capitalHub?.coords || cfg.defaultCenter || { lat: 0, lng: 0 };
    const enLabel = cfg.capitalHub?.name?.en || cfg.nativeName || cfg.countryCode;
    return {
      countryId: cfg.id,
      coords: center,
      capitalName: { en: enLabel, ...(cfg.capitalHub?.name || {}) },
      countryName: { en: cfg.nativeName, ...(cfg.name || {}) },
      hubLabels: { en: enLabel, sr: enLabel, ...(cfg.capitalHub?.name || {}) },
      bounds: cfg.bounds || {
        minLat: center.lat - 1.5,
        maxLat: center.lat + 1.5,
        minLng: center.lng - 1.5,
        maxLng: center.lng + 1.5,
      },
    };
  }
  return COUNTRY_CAPITAL_HUBS.serbia;
}

export const COUNTRY_CAPITAL_HUBS: Record<string, CountryCapitalDefinition> = {
  serbia: {
    countryId: 'serbia',
    coords: { lat: 44.8154, lng: 20.4607 },
    capitalName: {
      en: 'Belgrade',
      sr: 'Beograd',
      hu: 'Belgrád',
      es: 'Belgrado',
      de: 'Belgrad',
      ru: 'Белград',
      zh: '贝尔格莱德',
    },
    countryName: {
      en: 'Serbia',
      sr: 'Srbije',
      hu: 'Szerbia',
      es: 'Serbia',
      de: 'Serbien',
      ru: 'Сербии',
      zh: '塞尔维亚',
    },
    hubLabels: BASE_LOCATION_HUBS[0].name,
    bounds: {
      minLat: 41.85,
      maxLat: 46.25,
      minLng: 18.8,
      maxLng: 23.05,
    },
  },
  montenegro: {
    countryId: 'montenegro',
    coords: { lat: 42.4410, lng: 19.2627 }, // Podgorica — Independence Square (Trg Nezavisnosti)
    capitalName: {
      en: 'Podgorica',
      sr: 'Podgorica',
      hu: 'Podgorica',
      es: 'Podgorica',
      de: 'Podgorica',
      ru: 'Подгорица',
      zh: '波德戈里察',
    },
    countryName: {
      en: 'Montenegro',
      sr: 'Crne Gore',
      hu: 'Montenegró',
      es: 'Montenegro',
      de: 'Montenegro',
      ru: 'Черногории',
      zh: '黑山',
    },
    hubLabels: {
      en: 'Podgorica (Capital Center)',
      sr: 'Podgorica (Centar grada)',
      hu: 'Podgorica (Főváros központ)',
      es: 'Podgorica (Centro capital)',
      de: 'Podgorica (Hauptstadtzentrum)',
      ru: 'Подгорица (Центр столицы)',
      zh: '波德戈里察（首都中心）',
    },
    bounds: {
      minLat: 41.80,
      maxLat: 43.60,
      minLng: 18.35,
      maxLng: 20.40,
    },
  },
  croatia: {
    countryId: 'croatia',
    coords: { lat: 45.8150, lng: 15.9819 }, // Zagreb — Ban Jelačić Square (Trg bana Jelačića)
    capitalName: {
      en: 'Zagreb',
      sr: 'Zagreb',
      hu: 'Zágráb',
      es: 'Zagreb',
      de: 'Zagreb',
      ru: 'Загреб',
      zh: '萨格勒布',
    },
    countryName: {
      en: 'Croatia',
      sr: 'Hrvatske',
      hu: 'Horvátország',
      es: 'Croacia',
      de: 'Kroatien',
      ru: 'Хорватии',
      zh: '克罗地亚',
    },
    hubLabels: {
      en: 'Zagreb (Ban Jelačić Square)',
      sr: 'Zagreb (Trg bana Jelačića)',
      hu: 'Zágráb (Jelačić bán tér)',
      es: 'Zagreb (Plaza Ban Jelačić)',
      de: 'Zagreb (Ban-Jelačić-Platz)',
      ru: 'Загреб (Площадь Бана Елачича)',
      zh: '萨格勒布（耶拉契奇广场）',
    },
    bounds: {
      minLat: 42.35,
      maxLat: 46.60,
      minLng: 13.40,
      maxLng: 19.50,
    },
  },
  hungary: {
    countryId: 'hungary',
    coords: { lat: 47.4979, lng: 19.0402 }, // Budapest — Deák Ferenc tér / Central Budapest
    capitalName: {
      en: 'Budapest',
      sr: 'Budimpešta',
      hu: 'Budapest',
      es: 'Budapest',
      de: 'Budapest',
      ru: 'Будапешт',
      zh: '布达佩斯',
    },
    countryName: {
      en: 'Hungary',
      sr: 'Mađarske',
      hu: 'Magyarország',
      es: 'Hungría',
      de: 'Ungarn',
      ru: 'Венгрии',
      zh: '匈牙利',
    },
    hubLabels: {
      en: 'Budapest (Deák Ferenc tér)',
      sr: 'Budimpešta (Deák Ferenc tér)',
      hu: 'Budapest (Deák Ferenc tér)',
      es: 'Budapest (Deák Ferenc tér)',
      de: 'Budapest (Deák-Ferenc-Platz)',
      ru: 'Будапешт (площадь Деака Ференца)',
      zh: '布达佩斯（戴阿克广场）',
    },
    bounds: {
      minLat: 45.70,
      maxLat: 48.62,
      minLng: 16.05,
      maxLng: 22.95,
    },
  },
  turkey: {
    countryId: 'turkey',
    coords: { lat: 41.0082, lng: 28.9784 }, // Istanbul — Sultanahmet & Historic Peninsula
    capitalName: {
      en: 'Istanbul',
      sr: 'Istanbul',
      hu: 'Isztambul',
      es: 'Estambul',
      de: 'Istanbul',
      ru: 'Стамбул',
      zh: '伊斯坦布尔',
    },
    countryName: {
      en: 'Turkey',
      sr: 'Turske',
      hu: 'Törökország',
      es: 'Turquía',
      de: 'der Türkei',
      ru: 'Турции',
      zh: '土耳其',
    },
    hubLabels: {
      en: 'Istanbul (Sultanahmet)',
      sr: 'Istanbul (Sultanahmet)',
      hu: 'Isztambul (Sultanahmet)',
      es: 'Estambul (Sultanahmet)',
      de: 'Istanbul (Sultanahmet)',
      ru: 'Стамбул (Султанахмет)',
      zh: '伊斯坦布尔（苏丹阿合麦特）',
    },
    bounds: {
      minLat: 35.80,
      maxLat: 42.15,
      minLng: 25.65,
      maxLng: 44.85,
    },
  },
};

export interface LocationState {
  activeCountryId: CountryId;
  selectedHubId: LocationHubId;
  deviceCoords: { lat: number; lng: number } | null;
  isLocating: boolean;
  isWatching: boolean;
  locError: string | null;
  locErrorCode: LocationErrorCode;
  isAbroad: boolean;
  distanceFromCapitalKm: number | null;
  /** Backward-compatible alias equal to distanceFromCapitalKm */
  distanceFromBelgradeKm: number | null;
  lastUpdatedAt: number | null;
}

export interface TaxiFareEstimate {
  /** Serbia RSD display (kept for backward compatibility on Serbia routes) */
  rsd: string;
  /** EUR display range */
  eur: string;
  /** Numeric estimate in RSD (or local equivalent on non-Serbia routes) */
  rsdNum: number;
  /** Numeric estimate in EUR */
  eurNum: number;
  /** Authoritative local-currency fare display for the active country */
  localDisplay: string;
  /** Active country currency code */
  currencyCode: 'RSD' | 'EUR' | 'HUF' | 'TRY';
}

export interface TransitMetrics {
  /** Road-calibrated estimated distance in km */
  distanceKm: number;
  /** Pure straight-line Haversine distance in km */
  straightDistanceKm: number;
  walkingMins: number;
  drivingMins: number;
  recommendedMode: 'walking' | 'taxi' | 'car';
  taxi: TaxiFareEstimate;
  originLabelSr: string;
  originLabelEn: string;
  originLabels: Record<string, string>;
  isLiveGps: boolean;
  isWatching: boolean;
  isAbroad: boolean;
  activeCountryId: CountryId;
  distanceFromCapitalKm: number | null;
  distanceFromBelgradeKm: number | null;
}

export interface TransitOriginOverride {
  coords: { lat: number; lng: number };
  labelEn: string;
  labelSr?: string;
  labels?: Record<string, string>;
  isLiveGps?: boolean;
  isWatching?: boolean;
  isAbroad?: boolean;
  distanceFromCapitalKm?: number | null;
}

const LOCATION_HUB_ALIASES: Record<string, string> = {
  city_center: 'republic_square',
  republic_square: 'republic_square',
  expo_2027: 'expo_hub',
  expo_hub: 'expo_hub',
  zemun: 'zemun',
};

/**
 * Returns BASE_LOCATION_HUBS filtered by optional disabled hub IDs (supporting canonical
 * aliases such as `expo_2027` / `expo_hub`) without mutating BASE_LOCATION_HUBS.
 */
export function getAvailableBaseLocationHubs(
  disabledHubIds?: readonly string[]
): HubDefinition[] {
  if (!disabledHubIds || disabledHubIds.length === 0) {
    return BASE_LOCATION_HUBS;
  }
  const disabledSet = new Set(
    disabledHubIds
      .map((id) => String(id || '').trim().toLowerCase())
      .filter(Boolean)
      .flatMap((id) => {
        const mapped = LOCATION_HUB_ALIASES[id];
        return mapped ? [id, mapped] : [id];
      })
  );
  const active = BASE_LOCATION_HUBS.filter((hub) => {
    const id = hub.id.toLowerCase();
    const mapped = LOCATION_HUB_ALIASES[id] || id;
    return !disabledSet.has(id) && !disabledSet.has(mapped);
  });
  return active.length > 0 ? active : BASE_LOCATION_HUBS;
}

/**
 * Pure, stateless transit metrics calculation from an explicit origin to a destination.
 * Never mutates global locationService state or local storage.
 */
export function calculateTransitMetricsFromOrigin(
  origin: TransitOriginOverride,
  destinationCoords?: { lat: number; lng: number } | null,
  countryId: CountryId = 'serbia'
): TransitMetrics {
  const capitalDef = getCountryCapitalDefinition(countryId);
  const defaultCoords = capitalDef.coords;
  const dest =
    destinationCoords &&
    typeof destinationCoords.lat === 'number' &&
    typeof destinationCoords.lng === 'number' &&
    destinationCoords.lat !== 0
      ? destinationCoords
      : defaultCoords;

  const { straightKm, roadKm } = calculateRoadDistanceKm(
    origin.coords.lat,
    origin.coords.lng,
    dest.lat,
    dest.lng
  );

  // Walking speed: ~4.6 km/h on city paths
  const walkingMins = Math.max(2, Math.round((roadKm / 4.6) * 60));

  // Driving speed calibrated by terrain:
  // Adriatic/mountain corridors (Montenegro & Croatia): ~36 km/h urban, ~64 km/h coastal/mountain intercity
  // Motorway corridors (Serbia & Hungary): ~38 km/h urban, ~78 km/h intercity/highway
  const isAdriaticMountain = countryId === 'montenegro' || countryId === 'croatia';
  const avgDrivingSpeed = isAdriaticMountain
    ? roadKm > 35
      ? 64
      : 36
    : roadKm > 35
      ? 78
      : 38;
  const drivingMins = Math.max(4, Math.round((roadKm / avgDrivingSpeed) * 60));

  let recommendedMode: 'walking' | 'taxi' | 'car' = 'taxi';
  if (roadKm <= 1.8) {
    recommendedMode = 'walking';
  } else if (roadKm > 35) {
    recommendedMode = 'car';
  }

  const taxi = calculateTaxiFare(roadKm, countryId);
  const labelEn = origin.labelEn || capitalDef.hubLabels.en;
  const labelSr = origin.labelSr || origin.labels?.sr || labelEn;
  const originLabels: Record<string, string> = origin.labels
    ? { ...origin.labels, en: origin.labels.en || labelEn, sr: origin.labels.sr || labelSr }
    : {
        en: labelEn,
        sr: labelSr,
        hu: labelEn,
        es: labelEn,
        de: labelEn,
        ru: labelEn,
        zh: labelEn,
      };
  const distFromCapital =
    origin.distanceFromCapitalKm !== undefined ? origin.distanceFromCapitalKm : null;

  return {
    distanceKm: roadKm,
    straightDistanceKm: straightKm,
    walkingMins,
    drivingMins,
    recommendedMode,
    taxi,
    originLabelSr: labelSr,
    originLabelEn: labelEn,
    originLabels,
    isLiveGps: Boolean(origin.isLiveGps),
    isWatching: Boolean(origin.isWatching),
    isAbroad: Boolean(origin.isAbroad),
    activeCountryId: countryId,
    distanceFromCapitalKm: distFromCapital,
    distanceFromBelgradeKm: distFromCapital,
  };
}

/**
 * Geographic bounding box covering all of Serbia (Subotica to Preševo, Tara/Drina to Stara Planina/Đerdap)
 * with slight border margin so travelers anywhere in Serbia receive live recalculated distances.
 */
export const SERBIA_BOUNDS = COUNTRY_CAPITAL_HUBS.serbia.bounds;

/** Minimum movement (in km) before a live GPS watch triggers a UI recalculation (200 m). */
export const LIVE_WATCH_MIN_MOVE_KM = 0.2;

/** Minimum interval (in ms) between non-initial live GPS recalculations unless moved > 500 m. */
export const LIVE_WATCH_MIN_INTERVAL_MS = 15000;

/**
 * Returns true if coordinates fall within the specified country's geographic bounds.
 */
export function isWithinCountryBounds(
  lat: number,
  lng: number,
  countryId: CountryId = 'serbia'
): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const bounds = getCountryCapitalDefinition(countryId).bounds;
  return (
    lat >= bounds.minLat &&
    lat <= bounds.maxLat &&
    lng >= bounds.minLng &&
    lng <= bounds.maxLng
  );
}

/**
 * Returns true if coordinates fall within Serbia's geographic bounds.
 */
export function isWithinSerbiaBounds(lat: number, lng: number): boolean {
  return isWithinCountryBounds(lat, lng, 'serbia');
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
 * Country-specific capital licensed taxi tariff estimator:
 * - Serbia (Belgrade Tariff 1): 270 RSD start + 100 RSD/km (1 EUR ≈ 117 RSD)
 * - Montenegro (Podgorica licensed Tariff 1): €1.00 start + €0.75/km (min €2.50)
 * - Croatia (Zagreb licensed Tariff 1): €2.50 start + €1.10/km (min €4.00)
 * - Hungary (Budapest official regulated BKK tariff): 1,100 Ft start + 440 Ft/km (1 EUR ≈ 395 HUF)
 */
export function calculateTaxiFare(
  distanceKm: number,
  countryId: CountryId = 'serbia'
): TaxiFareEstimate {
  const safeKm = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);

  if (countryId === 'montenegro') {
    const baseStartEur = 1.0;
    const ratePerKmEur = 0.75;
    const estimatedEur = Math.max(3, Math.round(baseStartEur + safeKm * ratePerKmEur));
    const minEur = Math.max(3, Math.round(estimatedEur * 0.95));
    const maxEur = Math.max(minEur + 1, Math.round(estimatedEur * 1.15));
    const eurDisplay = `€${minEur} - €${maxEur}`;
    return {
      rsd: eurDisplay,
      eur: eurDisplay,
      rsdNum: Math.round(estimatedEur * 117),
      eurNum: estimatedEur,
      localDisplay: eurDisplay,
      currencyCode: 'EUR',
    };
  }

  if (countryId === 'croatia') {
    const baseStartEur = 2.5;
    const ratePerKmEur = 1.1;
    const estimatedEur = Math.max(4, Math.round(baseStartEur + safeKm * ratePerKmEur));
    const minEur = Math.max(4, Math.round(estimatedEur * 0.95));
    const maxEur = Math.max(minEur + 1, Math.round(estimatedEur * 1.15));
    const eurDisplay = `€${minEur} - €${maxEur}`;
    return {
      rsd: eurDisplay,
      eur: eurDisplay,
      rsdNum: Math.round(estimatedEur * 117),
      eurNum: estimatedEur,
      localDisplay: eurDisplay,
      currencyCode: 'EUR',
    };
  }

  if (countryId === 'hungary') {
    const baseStartHuf = 1100;
    const ratePerKmHuf = 440;
    const hufPerEur = 395;
    const estimatedHuf = Math.max(1500, Math.round((baseStartHuf + safeKm * ratePerKmHuf) / 100) * 100);
    const minHuf = Math.max(1500, Math.round((estimatedHuf * 0.95) / 100) * 100);
    const maxHuf = Math.max(minHuf + 200, Math.round((estimatedHuf * 1.15) / 100) * 100);
    const estimatedEur = Math.max(4, Math.round(estimatedHuf / hufPerEur));
    const minEur = Math.max(4, Math.round(minHuf / hufPerEur));
    const maxEur = Math.max(minEur + 1, Math.round(maxHuf / hufPerEur));
    const hufDisplay = `${minHuf.toLocaleString('en-US')} - ${maxHuf.toLocaleString('en-US')} Ft (€${minEur} - €${maxEur})`;
    return {
      rsd: hufDisplay,
      eur: `€${minEur} - €${maxEur}`,
      rsdNum: estimatedHuf,
      eurNum: estimatedEur,
      localDisplay: hufDisplay,
      currencyCode: 'HUF',
    };
  }

  if (countryId === 'turkey') {
    // Istanbul official yellow taxi meter reference: 42 TRY start + 28 TRY/km (min short hop 135 TRY; 1 EUR ≈ 38 TRY)
    const baseStartTry = 42;
    const ratePerKmTry = 28;
    const tryPerEur = 38;
    const estimatedTry = Math.max(135, Math.round((baseStartTry + safeKm * ratePerKmTry) / 10) * 10);
    const minTry = Math.max(135, Math.round((estimatedTry * 0.95) / 10) * 10);
    const maxTry = Math.max(minTry + 30, Math.round((estimatedTry * 1.15) / 10) * 10);
    const estimatedEur = Math.max(4, Math.round(estimatedTry / tryPerEur));
    const minEur = Math.max(4, Math.round(minTry / tryPerEur));
    const maxEur = Math.max(minEur + 1, Math.round(maxTry / tryPerEur));
    const tryDisplay = `${minTry.toLocaleString('en-US')} - ${maxTry.toLocaleString('en-US')} ₺ (€${minEur} - €${maxEur})`;
    return {
      rsd: tryDisplay,
      eur: `€${minEur} - €${maxEur}`,
      rsdNum: estimatedTry,
      eurNum: estimatedEur,
      localDisplay: tryDisplay,
      currencyCode: 'TRY',
    };
  }

  if (countryId !== 'serbia') {
    // Clean Eurozone metered tariff reference for non-Serbia EUR destinations (e.g. Spain, Greece, Italy)
    const baseStartEur = 3.0;
    const ratePerKmEur = 1.25;
    const estimatedEur = Math.max(5, Math.round(baseStartEur + safeKm * ratePerKmEur));
    const minEur = Math.max(5, Math.round(estimatedEur * 0.95));
    const maxEur = Math.max(minEur + 1, Math.round(estimatedEur * 1.15));
    const eurDisplay = `€${minEur} - €${maxEur}`;
    return {
      rsd: eurDisplay,
      eur: eurDisplay,
      rsdNum: Math.round(estimatedEur * 117),
      eurNum: estimatedEur,
      localDisplay: eurDisplay,
      currencyCode: 'EUR',
    };
  }

  // Serbia — Belgrade Taxi Tariff 1 (preserved unchanged)
  const baseStart = 270;
  const ratePerKm = 100;
  const estimatedRsd = Math.round(baseStart + safeKm * ratePerKm);
  const estimatedEur = Math.round(estimatedRsd / 117);

  const minRsd = Math.max(350, Math.round(estimatedRsd * 0.95));
  const maxRsd = Math.round(estimatedRsd * 1.15);
  const minEur = Math.max(3, Math.round(estimatedEur * 0.95));
  const maxEur = Math.round(estimatedEur * 1.15);
  const rsdDisplay = `${minRsd} - ${maxRsd} RSD`;

  return {
    rsd: rsdDisplay,
    eur: `€${minEur} - €${maxEur}`,
    rsdNum: estimatedRsd,
    eurNum: estimatedEur,
    localDisplay: rsdDisplay,
    currencyCode: 'RSD',
  };
}

const LIVE_ORIGIN_LABELS: Record<string, string> = {
  en: 'Your Live Location',
  sr: 'Vaša trenutna lokacija',
  hu: 'Aktuális helyzete',
  es: 'Tu ubicación actual',
  de: 'Ihr aktueller Standort',
  ru: 'Ваша текущая локация',
  zh: '您的当前位置',
};

export function getLocalizedLocationError(
  errorCode: LocationErrorCode,
  language: string = 'en',
  countryId?: CountryId
): string | null {
  if (!errorCode) return null;
  const lang = String(language || 'en').toLowerCase();
  const activeCountry = countryId || currentState.activeCountryId || 'serbia';
  const capital = getCountryCapitalDefinition(activeCountry).capitalName;
  const cap = capital[lang] || capital.en;

  if (errorCode === 'unsupported') {
    switch (lang) {
      case 'sr':
        return `Geolociranje nije podržano na ovom uređaju. Koristi se centar (${cap}).`;
      case 'hu':
        return `A helymeghatározás nem támogatott ezen az eszközön. Alapértelmezett: ${cap} központja.`;
      case 'es':
        return `La geolocalización no es compatible en este dispositivo. Usando el centro de ${cap}.`;
      case 'de':
        return `Standortdienste werden auf diesem Gerät nicht unterstützt. ${cap}-Zentrum wird verwendet.`;
      case 'ru':
        return `Геолокация не поддерживается на этом устройстве. Используется центр (${cap}).`;
      case 'zh':
        return `此设备不支持定位，已默认使用${cap}市中心。`;
      default:
        return `Location is not supported on this device. Using ${cap} Center.`;
    }
  }

  if (errorCode === 'denied') {
    switch (lang) {
      case 'sr':
        return `Pristup lokaciji je odbijen. Udaljenosti ostaju iz centra (${cap}).`;
      case 'hu':
        return `A helymeghatározási engedély elutasítva. A távolságok ${cap} központjától számítódnak.`;
      case 'es':
        return `Permiso de ubicación denegado. Las distancias se calculan desde el centro de ${cap}.`;
      case 'de':
        return `Standortberechtigung abgelehnt. Entfernungen werden ab ${cap}-Zentrum berechnet.`;
      case 'ru':
        return `Доступ к геолокации отклонён. Расстояния рассчитываются от центра (${cap}).`;
      case 'zh':
        return `已拒绝位置权限，距离仍按${cap}市中心计算。`;
      default:
        return `Location permission was declined. Distances remain calculated from ${cap} Center.`;
    }
  }

  if (errorCode === 'timeout') {
    switch (lang) {
      case 'sr':
        return 'Isteklo je vreme za očitavanje GPS signala. Možete pokušati ponovo.';
      case 'hu':
        return `A GPS-jel időtúllépése. Megpróbálhatja újra, vagy maradhat ${cap} központjánál.`;
      case 'es':
        return 'Tiempo de espera GPS agotado. Puede volver a intentarlo.';
      case 'de':
        return 'GPS-Zeitüberschreitung. Bitte versuchen Sie es erneut.';
      case 'ru':
        return 'Превышено время ожидания GPS-сигнала. Попробуйте снова.';
      case 'zh':
        return `GPS定位超时，请重试或继续使用${cap}市中心。`;
      default:
        return `GPS signal timed out. You can retry or keep ${cap} Center.`;
    }
  }

  // unavailable
  switch (lang) {
    case 'sr':
      return `GPS lokacija trenutno nije dostupna. Koristi se centar (${cap}).`;
    case 'hu':
      return `A GPS-helyzet jelenleg nem elérhető. Alapértelmezett: ${cap} központja.`;
    case 'es':
      return `Ubicación GPS no disponible temporalmente. Usando el centro de ${cap}.`;
    case 'de':
      return `GPS-Standort derzeit nicht verfügbar. ${cap}-Zentrum wird verwendet.`;
    case 'ru':
      return `GPS-локация временно недоступна. Используется центр (${cap}).`;
    case 'zh':
      return `当前无法获取GPS位置，已使用${cap}市中心。`;
    default:
      return `GPS location is currently unavailable. Using ${cap} Center.`;
  }
}

export function getLocalizedAbroadNotice(
  distanceFromCapitalKm: number | null,
  language: string = 'en',
  countryId?: CountryId
): string {
  const km = Math.round(distanceFromCapitalKm || 0);
  const lang = String(language || 'en').toLowerCase();
  const activeCountry = countryId || currentState.activeCountryId || 'serbia';
  const cfg = getCountryCapitalDefinition(activeCountry);
  const cap = cfg.capitalName[lang] || cfg.capitalName.en;
  const cName = cfg.countryName[lang] || cfg.countryName.en;

  switch (lang) {
    case 'sr':
      return `Nalazite se van ${cName} (~${km} km od: ${cap}). Udaljenosti se prikazuju od izabranog centra.`;
    case 'hu':
      return `Jelenleg ${cName} területén kívül tartózkodik (~${km} km ${cap} központjától). A távolságok a fővárosból számítódnak.`;
    case 'es':
      return `Tu ubicación está fuera de ${cName} (~${km} km de ${cap}). Distancias calculadas desde la capital.`;
    case 'de':
      return `Ihr Standort liegt außerhalb von ${cName} (~${km} km von ${cap}). Entfernungen ab Hauptstadtzentrum.`;
    case 'ru':
      return `Вы находитесь за пределами ${cName} (~${km} км от: ${cap}). Расстояния указаны от столицы.`;
    case 'zh':
      return `您目前位于${cName}境外（距${cap}约 ${km} 公里），距离按首都中心计算。`;
    default:
      return `You are outside ${cName} (~${km} km from ${cap}). Distances are shown from ${cap} Center.`;
  }
}

function formatDurationParts(totalMins: number, lang: string): string {
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours > 0) {
    if (lang === 'zh') return mins > 0 ? `${hours}小时${mins}分` : `${hours}小时`;
    if (lang === 'ru') return mins > 0 ? `${hours} ч ${mins} мин` : `${hours} ч`;
    if (lang === 'de') return mins > 0 ? `${hours} Std. ${mins} Min.` : `${hours} Std.`;
    if (lang === 'hu') return mins > 0 ? `${hours} ó ${mins} perc` : `${hours} óra`;
    if (lang === 'sr') return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  if (lang === 'zh') return `${totalMins}分钟`;
  if (lang === 'ru') return `${totalMins} мин`;
  if (lang === 'de') return `${totalMins} Min.`;
  if (lang === 'hu') return `${totalMins} perc`;
  return `${totalMins} min`;
}

export function formatDynamicTravelTime(transit: TransitMetrics, language: string = 'en'): string {
  const lang = String(language || 'en').toLowerCase();
  const isWalking = transit.recommendedMode === 'walking';
  const totalMins = isWalking ? transit.walkingMins : transit.drivingMins;
  const dur = formatDurationParts(totalMins, lang);

  if (isWalking) {
    switch (lang) {
      case 'sr':
        return `~${dur} peške (od Vas)`;
      case 'hu':
        return `~${dur} séta (Öntől)`;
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
    case 'hu':
      return `~${dur} autóval (Öntől)`;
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

export function formatCapitalTravelTime(
  transit: TransitMetrics,
  countryId: CountryId,
  language: string = 'en'
): string {
  const lang = String(language || 'en').toLowerCase();
  const isWalking = transit.recommendedMode === 'walking';
  const totalMins = isWalking ? transit.walkingMins : transit.drivingMins;
  const dur = formatDurationParts(totalMins, lang);
  const capObj = getCountryCapitalDefinition(countryId).capitalName;
  const cap = capObj[lang] || capObj.en;

  if (isWalking) {
    switch (lang) {
      case 'sr':
        return `~${dur} peške (${cap})`;
      case 'hu':
        return `~${dur} séta (${cap})`;
      case 'es':
        return `~${dur} a pie (${cap})`;
      case 'de':
        return `~${dur} zu Fuß (${cap})`;
      case 'ru':
        return `~${dur} пешком (${cap})`;
      case 'zh':
        return `步行约 ${dur}（${cap}）`;
      default:
        return `~${dur} walk from ${cap}`;
    }
  }

  switch (lang) {
    case 'sr':
      return `~${dur} vožnje (${cap})`;
    case 'hu':
      return `~${dur} autóval (${cap} központjától)`;
    case 'es':
      return `~${dur} en coche desde ${cap}`;
    case 'de':
      return `~${dur} Fahrt ab ${cap}`;
    case 'ru':
      return `~${dur} на авто от: ${cap}`;
    case 'zh':
      return `距${cap}车程约 ${dur}`;
    default:
      return `~${dur} drive from ${cap}`;
  }
}

// Persistent preference keys (coordinates stay strictly local on device)
const STORAGE_KEY_HUB = 'idemo_visitor_hub_v1';
const STORAGE_KEY_COORDS = 'idemo_visitor_coords_v1';

function computeAbroadAndDistance(
  coords: { lat: number; lng: number } | null,
  countryId: CountryId
): { isAbroad: boolean; distanceFromCapitalKm: number | null } {
  if (!coords) {
    return { isAbroad: false, distanceFromCapitalKm: null };
  }
  const capital = getCountryCapitalDefinition(countryId).coords;
  const distFromCapital = calculateDistanceKm(capital.lat, capital.lng, coords.lat, coords.lng);
  const isAbroad = !isWithinCountryBounds(coords.lat, coords.lng, countryId);
  return { isAbroad, distanceFromCapitalKm: distFromCapital };
}

function buildInitialState(): LocationState {
  const activeCountryId: CountryId = 'serbia';
  let initialHub: LocationHubId = 'republic_square';
  let initialCoords: { lat: number; lng: number } | null = null;
  let isAbroad = false;
  let distFromCapital: number | null = null;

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
        const evaluated = computeAbroadAndDistance(parsed, activeCountryId);
        distFromCapital = evaluated.distanceFromCapitalKm;
        isAbroad = evaluated.isAbroad;
        if (isAbroad && initialHub === 'live_gps') {
          initialHub = 'republic_square';
        }
      }
    }
  } catch {
    // Fail-safe to Capital Center default
  }

  return {
    activeCountryId,
    selectedHubId: initialHub,
    deviceCoords: initialCoords,
    isLocating: false,
    isWatching: false,
    locError: null,
    locErrorCode: null,
    isAbroad,
    distanceFromCapitalKm: distFromCapital,
    distanceFromBelgradeKm: distFromCapital,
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

  const { isAbroad, distanceFromCapitalKm } = computeAbroadAndDistance(
    coords,
    currentState.activeCountryId
  );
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
    distanceFromCapitalKm,
    distanceFromBelgradeKm: distanceFromCapitalKm,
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

  getActiveCountry(): CountryId {
    return currentState.activeCountryId;
  },

  setActiveCountry(countryId: CountryId): void {
    const normalized: CountryId =
      countryId === 'montenegro' ||
      countryId === 'croatia' ||
      countryId === 'hungary' ||
      countryId === 'turkey' ||
      countryId === 'spain' ||
      countryId === 'greece' ||
      countryId === 'italy'
        ? countryId
        : findCountryConfigStrict(countryId)?.id || 'serbia';

    if (currentState.activeCountryId === normalized) return;

    const { isAbroad, distanceFromCapitalKm } = computeAbroadAndDistance(
      currentState.deviceCoords,
      normalized
    );

    const nextHub: LocationHubId =
      currentState.selectedHubId === 'live_gps' && !isAbroad && currentState.deviceCoords
        ? 'live_gps'
        : normalized === 'serbia'
          ? currentState.selectedHubId === 'live_gps'
            ? 'republic_square'
            : currentState.selectedHubId
          : 'republic_square';

    if (isAbroad) {
      clearActiveWatch();
    }

    currentState = {
      ...currentState,
      activeCountryId: normalized,
      selectedHubId: nextHub,
      isAbroad,
      distanceFromCapitalKm,
      distanceFromBelgradeKm: distanceFromCapitalKm,
      locError: currentState.locErrorCode
        ? getLocalizedLocationError(currentState.locErrorCode, 'sr', normalized)
        : null,
    };

    notifyListeners();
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
          // On permission revocation, cleanly stop watching and fall back to active Capital Center
          if (error.code === error.PERMISSION_DENIED) {
            clearActiveWatch();
            currentState = {
              ...currentState,
              selectedHubId: 'republic_square',
              isLocating: false,
              isWatching: false,
              locErrorCode: 'denied',
              locError: getLocalizedLocationError('denied', 'sr', currentState.activeCountryId),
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

    // Switching to any fixed capital hub immediately stops GPS watching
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
        locError: getLocalizedLocationError('unsupported', 'sr', currentState.activeCountryId),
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
          locError: getLocalizedLocationError(code, 'sr', currentState.activeCountryId),
        };
        notifyListeners();
        onComplete?.(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
    );
  },

  getActiveOrigin(countryOverride?: CountryId): {
    coords: { lat: number; lng: number };
    labelSr: string;
    labelEn: string;
    labels: Record<string, string>;
    isLiveGps: boolean;
    isWatching: boolean;
    isAbroad: boolean;
    countryId: CountryId;
  } {
    const countryId = countryOverride || currentState.activeCountryId || 'serbia';
    const evaluated =
      countryOverride && countryOverride !== currentState.activeCountryId
        ? computeAbroadAndDistance(currentState.deviceCoords, countryId)
        : { isAbroad: currentState.isAbroad, distanceFromCapitalKm: currentState.distanceFromCapitalKm };

    const isLiveActive =
      currentState.selectedHubId === 'live_gps' &&
      !!currentState.deviceCoords &&
      !evaluated.isAbroad;

    if (isLiveActive) {
      return {
        coords: currentState.deviceCoords!,
        labelSr: LIVE_ORIGIN_LABELS.sr,
        labelEn: LIVE_ORIGIN_LABELS.en,
        labels: LIVE_ORIGIN_LABELS,
        isLiveGps: true,
        isWatching: currentState.isWatching,
        isAbroad: false,
        countryId,
      };
    }

    if (countryId === 'serbia') {
      const hub =
        BASE_LOCATION_HUBS.find((h) => h.id === currentState.selectedHubId) || BASE_LOCATION_HUBS[0];
      return {
        coords: hub.coordinates,
        labelSr: hub.name.sr,
        labelEn: hub.name.en,
        labels: hub.name,
        isLiveGps: false,
        isWatching: false,
        isAbroad: evaluated.isAbroad,
        countryId,
      };
    }

    const capital = getCountryCapitalDefinition(countryId);
    return {
      coords: capital.coords,
      labelSr: capital.hubLabels.sr,
      labelEn: capital.hubLabels.en,
      labels: capital.hubLabels,
      isLiveGps: false,
      isWatching: false,
      isAbroad: evaluated.isAbroad,
      countryId,
    };
  },

  calculateTransitTo(
    destinationCoords?: { lat: number; lng: number } | null,
    countryOverride?: CountryId
  ): TransitMetrics {
    const countryId = countryOverride || currentState.activeCountryId || 'serbia';
    const origin = this.getActiveOrigin(countryId);
    const distFromCapital =
      countryOverride && countryOverride !== currentState.activeCountryId
        ? computeAbroadAndDistance(currentState.deviceCoords, countryId).distanceFromCapitalKm
        : currentState.distanceFromCapitalKm;

    return calculateTransitMetricsFromOrigin(
      {
        coords: origin.coords,
        labelEn: origin.labelEn,
        labelSr: origin.labelSr,
        labels: origin.labels,
        isLiveGps: origin.isLiveGps,
        isWatching: origin.isWatching,
        isAbroad: origin.isAbroad,
        distanceFromCapitalKm: distFromCapital,
      },
      destinationCoords,
      countryId
    );
  },

  /**
   * Computes TransitMetrics from an explicit transient origin (e.g., Planner hub or
   * previous itinerary stop) without mutating global active hub, GPS, or storage state.
   */
  calculateTransitFromOrigin(
    origin: TransitOriginOverride,
    destinationCoords?: { lat: number; lng: number } | null,
    countryOverride?: CountryId
  ): TransitMetrics {
    const countryId = countryOverride || currentState.activeCountryId || 'serbia';
    return calculateTransitMetricsFromOrigin(origin, destinationCoords, countryId);
  },

  /**
   * Returns a dynamic travel-time label from the visitor's live location when Live GPS is active;
   * for non-Serbia countries without Live GPS, calculates travel time directly from the country's capital
   * (Podgorica, Zagreb, Budapest) whenever coordinates are calibrated. For Serbia without Live GPS,
   * preserves the original static editorial travelTime text.
   */
  resolveDisplayTravelTime(
    destinationCoords: { lat: number; lng: number } | null | undefined,
    staticTravelTime: string | undefined,
    language: string = 'en',
    countryOverride?: CountryId
  ): string {
    const countryId = countryOverride || currentState.activeCountryId || 'serbia';
    const isCalibrated =
      Boolean(destinationCoords) &&
      typeof destinationCoords?.lat === 'number' &&
      typeof destinationCoords?.lng === 'number' &&
      destinationCoords.lat !== 0 &&
      destinationCoords.lng !== 0;

    const origin = this.getActiveOrigin(countryId);
    if (origin.isLiveGps && isCalibrated) {
      const transit = this.calculateTransitTo(destinationCoords, countryId);
      return formatDynamicTravelTime(transit, language);
    }

    if (countryId !== 'serbia' && isCalibrated) {
      const transit = this.calculateTransitTo(destinationCoords, countryId);
      return formatCapitalTravelTime(transit, countryId, language);
    }

    return staticTravelTime || '';
  },

  /** Internal test helper to reset state cleanly between automated unit tests. */
  __resetForTests(): void {
    clearActiveWatch();
    currentState = {
      activeCountryId: 'serbia',
      selectedHubId: 'republic_square',
      deviceCoords: null,
      isLocating: false,
      isWatching: false,
      locError: null,
      locErrorCode: null,
      isAbroad: false,
      distanceFromCapitalKm: null,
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
