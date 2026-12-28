/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Recommendation } from '../types';
import { resolveKnownCountryId } from '../config/countries';
import { getDestinationTodayIso } from './plannerDates';
import { safeStorage } from './safeStorage';
import { calculateRoadDistanceKm, locationService } from './locationService';

export type WeatherCategory = 'Sunny' | 'Cloudy' | 'Rainy' | 'Snowy';
export type AdvisorySeverity = 'favorable' | 'advisory' | 'warning';
export type RiverFlowStatus = 'normal' | 'elevated' | 'high';
export type SeasonWindow = 'year_round' | 'mountain_may_sep' | 'warm_water_apr_oct' | 'winter_ski';

export interface RecommendationSeasonalProfile {
  setting: 'indoor' | 'outdoor';
  seasonWindow: SeasonWindow;
  suitableMonths: number[]; // 1..12
  seasonLabelEn: string;
}

export interface DailyWeatherEntry {
  date: string; // YYYY-MM-DD
  weatherCode: number;
  tempMaxC: number;
  tempMinC: number;
  precipitationMm: number;
  precipitationProbPct: number;
  windSpeedMaxKmh: number;
  windGustsMaxKmh: number;
}

export interface WeatherForecastBundle {
  fetchedAt: number;
  quantizedLat: number;
  quantizedLng: number;
  current: {
    tempC: number;
    apparentTempC: number;
    weatherCode: number;
    precipitationMm: number;
    windSpeedKmh: number;
    windGustsKmh: number;
  };
  daily: DailyWeatherEntry[];
}

export interface RiverDischargeBundle {
  fetchedAt: number;
  quantizedLat: number;
  quantizedLng: number;
  daily: Array<{
    date: string;
    dischargeM3s: number;
    meanM3s: number;
    maxM3s: number;
  }>;
}

export interface EvaluatedWeatherAdvisory {
  severity: AdvisorySeverity;
  weatherCategory: WeatherCategory;
  isOutdoor: boolean;
  isWaterActivity: boolean;
  isWinterResort: boolean;
  isTargetDateForecast: boolean;
  targetDate: string;
  tempC: number;
  tempMinC?: number;
  tempMaxC?: number;
  windGustsKmh: number;
  precipitationMm: number;
  precipitationProbPct: number;
  conditionLabel: string;
  headline: string;
  guidance: string;
  riverStatus: RiverFlowStatus | null;
  riverRatio: number | null;
  riverNote: string | null;
  shouldSuggestIndoors: boolean;
  seasonWindow?: SeasonWindow;
  isOutOfSeason?: boolean;
  seasonalNote?: string | null;
  disclaimer: string;
}

export interface IndoorAlternativeOption {
  recommendation: Recommendation;
  /** Road-calibrated distance from the current outdoor destination (km) */
  distanceKm: number;
  /** Estimated urban/suburban drive time from the current destination (minutes, strictly <= 15) */
  driveMinutes: number;
  /** Walking time in minutes when comfortably walkable (<= 1.5 km), else null */
  walkingMinutes: number | null;
}

/** Strict maximum drive time (in minutes) to qualify as "Nearby" across IDEMO. */
export const NEARBY_MAX_DRIVE_MINUTES = 15;

const WEATHER_CACHE_PREFIX = 'idemo_weather_cache_v1_';
const RIVER_CACHE_PREFIX = 'idemo_river_cache_v1_';
const WEATHER_TTL_MS = 30 * 60 * 1000; // 30 minutes
const RIVER_TTL_MS = 60 * 60 * 1000; // 60 minutes
const FETCH_TIMEOUT_MS = 4000;

const memoryWeatherCache = new Map<string, WeatherForecastBundle>();
const memoryRiverCache = new Map<string, RiverDischargeBundle>();
const inflightWeather = new Map<string, Promise<WeatherForecastBundle | null>>();
const inflightRiver = new Map<string, Promise<RiverDischargeBundle | null>>();

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
let activeFetcher: FetchLike | null = null;

/**
 * Privacy-first coordinate quantization (~10 km grid).
 * Ensures exact visitor GPS coordinates are never transmitted to external services.
 */
export function quantizeCoordinate(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Normalizes editorial weatherDependency to a 0..1 scale.
 * Supports both legacy 0..10 catalog scores (e.g. 2, 3 = indoor; 6..10 = outdoor)
 * and normalized 0..1 scores (e.g. 0.1 = indoor; 0.8 = outdoor).
 */
export function normalizeWeatherDependency(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return null;
  return raw > 1 ? Math.min(1, raw / 10) : raw;
}

/**
 * Deterministic check for outdoor experiences (aligned with recommendationEngine.ts + weatherDependency).
 */
export function isOutdoorRecommendation(rec: Partial<Recommendation> | null | undefined): boolean {
  if (!rec) return false;
  const normalizedWd = normalizeWeatherDependency(rec.weatherDependency);
  if (normalizedWd !== null && normalizedWd >= 0.55) {
    return true;
  }

  const category = String(rec.category || '').toLowerCase();
  const locationText = String(rec.location || '').toLowerCase();
  const titleText = String(rec.title || '').toLowerCase();

  if (category.includes('nature') || (category.includes('clubbing') && locationText.includes('riverfront'))) {
    return true;
  }

  // Explicit outdoor/open-air title cues always take precedence
  const explicitOutdoorTitleKeywords = [
    'rooftop', 'terasa', 'terrace', 'open-air', 'open-water', 'kayak', 'sunset', 'cruise',
    'fortress', 'kalemegdan', 'park', 'canyon', 'mountain', 'lake', 'river', 'gorge',
    'wilderness', 'confluence', 'silosi', 'gold gondola', 'viewpoint', 'hike', 'trail',
    'meander', 'waterfall', 'vodopad', 'beer fest', 'wetlands', 'waterfront', 'riverfront',
    'architecture route', 'modernism route',
    // Montenegro outdoor, alpine, coastal & water-activity cues
    'durmitor', 'sedlo', 'katun', 'highland', 'rainforest', 'biogradska', 'crno jezero',
    'black lake', 'rafting', 'cable car', 'switchback', 'mausoleum', 'jezerski',
    'san giovanni', 'blue cave', 'citadel', 'rampart', 'aqueduct', 'olive tree',
    'olive grove', 'pine walk', 'red-cliff', 'salina', 'lagoon', 'valdanos',
    'ada bojana', 'stilt-house', 'boat', 'karst cave', 'lipa', 'sveti stefan',
    // Croatia outdoor, coastal, island, mountain & heritage-walk cues
    'city walls', 'lovrijenac', 'lokrum', 'salt pans', 'promenade', 'lungomare',
    'amphitheatre', 'amphitheater', 'cycling', 'truffle hunt', 'sea organ',
    'sailing', 'boardwalk', 'vojak', 'učka', 'ucka', 'pakleni', 'stiniva',
    'kornati', 'brijuni', 'plitvice', 'dry-walls',
    // Turkey outdoor, Anatolian, archaeological, coastal & balloon cues
    'cappadocia', 'kapadokija', 'hot air balloon', 'balloon', 'bosphorus', 'bosporus',
    'ephesus', 'efes', 'pamukkale', 'hierapolis', 'travertine', 'lycian', 'kekova',
    'patara', 'ölüdeniz', 'oludeniz', 'fethiye', 'göcek', 'gocek', 'sümela', 'sumela',
    'nemrut', 'göbekli', 'gobekli', 'ihlara', 'göreme', 'goreme', 'uçhisar', 'uchisar',
    'gulet', 'ferry', 'princes islands', 'bozcaada',
  ];
  if (explicitOutdoorTitleKeywords.some((kw) => titleText.includes(kw))) {
    return true;
  }

  // Explicitly indoor venue types with low weather dependency (<= 0.4) stay indoor
  // even when located near a park or riverfront district (e.g. MoCA in Ušće Park, Salon 1905 in Savamala).
  const indoorVenueKeywords = [
    'museum', 'gallery', 'residence', 'temple', 'mosque', 'restaurant', 'caffè', 'caffe',
    'cucina', 'salon', 'kafana', 'lounge', 'spa', 'clinic', 'theatre', 'theater', 'cellar',
    'atelier', 'design district', 'drugstore', 'bar', 'šešira', 'sesira',
    // Montenegro indoor heritage, wine, culinary & sanctuary cues
    'wine vault', 'smokehouse', 'pršut', 'prsut', 'konoba', 'monastery', 'palace',
    'embassies', 'royal capital', 'podrum', 'vinarija',
    // Croatia indoor heritage, cellar, culinary & artisan cues
    'substructures', 'cathedral', 'olive oil mill', 'stonemasonry', 'castle',
    'dairy', 'coffee ritual', 'kremšnita', 'kremsnita',
    // Turkey indoor heritage, hammam, cistern, bazaar & culinary cues
    'hammam', 'hamam', 'cistern', 'grand bazaar', 'spice bazaar', 'meyhane', 'lokanta',
  ];
  if ((normalizedWd === null || normalizedWd <= 0.4) && indoorVenueKeywords.some((kw) => titleText.includes(kw))) {
    return false;
  }

  const outdoorLocationKeywords = [
    'fortress', 'park', 'canyon', 'mountain', 'lake', 'river', 'gorge', 'wilderness',
    'confluence', 'silosi', 'belgrade fortress', 'kalemegdan', 'tara', 'uvac', 'tvrđava',
    'tvrdjava', 'dunav', 'danube', 'sava', 'drina', 'gold gondola', 'kopaonik',
    'zlatibor', 'waterfront', 'riverfront', 'viewpoint', 'hike', 'trail', 'meander',
    'waterfall', 'vodopad', 'đerdap', 'djerdap', 'golubac', 'ada ciganlija', 'avala',
    'fruška', 'fruska', 'reserve', 'klisura', 'jezero', 'ovčar', 'ovcar', 'kablar',
    // Montenegro alpine & outdoor regions
    'durmitor', 'žabljak', 'zabljak', 'lovćen', 'lovcen', 'biogradska', 'ada bojana',
    'luštica', 'lustica', 'valdanos', 'salina',
    // Croatia alpine, island & national-park outdoor regions
    'učka', 'ucka', 'plitvice', 'plitvička', 'plitvicka', 'kornati', 'brijuni',
    'lokrum', 'pakleni', 'stiniva',
    // Turkey outdoor regions
    'cappadocia', 'göreme', 'goreme', 'ihlara', 'pamukkale', 'ephesus', 'kekova',
    'patara', 'ölüdeniz', 'oludeniz', 'kaş', 'fethiye', 'datça', 'datca', 'nemrut', 'kaçkar', 'kackar',
  ];

  return outdoorLocationKeywords.some((kw) => titleText.includes(kw) || locationText.includes(kw));
}

/**
 * Deterministic check for river, lake, boat, gorge, or waterfront activities where
 * water flow, gusts, and rainfall directly affect comfort and safety.
 */
export function isWaterActivityRecommendation(rec: Partial<Recommendation> | null | undefined): boolean {
  if (!rec) return false;
  const combined = `${rec.title || ''} ${rec.location || ''} ${rec.shortDescription || ''}`.toLowerCase();
  const waterKeywords = [
    'uvac', 'danube', 'dunav', 'sava', 'drina', 'river', 'lake', 'jezero', 'gorge',
    'canyon', 'kayak', 'boat', 'cruise', 'rafting', 'waterfront', 'riverfront',
    'confluence', 'ada ciganlija', 'đerdap', 'djerdap', 'golubac', 'splav',
    'krupajsko', 'zaovine', 'perućac', 'perucac', 'srebrno', 'waterfall', 'vodopad',
    'meander', 'klisura', 'silosi', 'iron gate', 'tara river', 'lim', 'morava',
    // Montenegro bay, lake, cove & river-sea cues
    'skadar', 'blue cave', 'ada bojana', 'rijeka crnojevića', 'rijeka crnojevica',
    'pavlova strana', 'crno jezero', 'black lake', 'oyster', 'mussel', 'barka',
    // Croatia Adriatic sailing, island cove, bay & waterfall cues
    'kornati', 'pakleni', 'stiniva', 'lokrum', 'sailing', 'batana',
    'mali ston', 'sea organ', 'plitvice', 'plitvička', 'plitvicka',
    // Turkey Bosphorus, Aegean & Turquoise Coast water/sailing cues
    'bosphorus', 'bosporus', 'golden horn', 'kekova', 'gulet', 'göcek', 'gocek',
    'ölüdeniz', 'oludeniz', 'patara', 'fethiye', 'kaş', 'datça', 'datca', 'bozcaada', 'ferry',
  ];
  return waterKeywords.some((kw) => combined.includes(kw));
}

/**
 * Detects winter mountain resorts where normal snowfall is a favorable ski signal
 * rather than a rain/snow outdoor disruption.
 */
export function isWinterMountainRecommendation(rec: Partial<Recommendation> | null | undefined): boolean {
  if (!rec) return false;
  const combined = `${rec.title || ''} ${rec.location || ''}`.toLowerCase();
  return (
    combined.includes('kopaonik') ||
    combined.includes('stara planina') ||
    /\bski(ing|s|\s+resort|\s+center|\s+centre|\s+slope|\s+lift)?\b/i.test(combined)
  );
}

const MOUNTAIN_MAY_SEP_IDS = new Set<string>([
  'me-durmitor-01',
  'me-durmitor-02',
  'me-durmitor-03',
  'me-durmitor-04',
  'me-durmitor-05',
  'me-lovcen-01',
  'me-lovcen-04',
  // Croatia high-mountain / alpine summit (May–Sep)
  'hr-kvarner-05',
]);

const WARM_WATER_APR_OCT_IDS = new Set<string>([
  'me-boka-03',
  'me-boka-04',
  'me-lovcen-05',
  'me-skadar-01',
  'me-skadar-03',
  'me-ulcinj-03',
  'me-ulcinj-05',
  // Croatia open-sea island boat, coastal cycling & icy-winter boardwalk excursions (Apr–Oct)
  'hr-dubrovnik-02',
  'hr-split-03',
  'hr-split-05',
  'hr-istria-05',
  'hr-zadar-01',
  'hr-zadar-03',
  // Hungary warm-season river wetlands, open Puszta steppe & karst lake outdoor excursions (Apr–Oct)
  'hu-tokaj-02',
  'hu-eger-04',
  'hu-pecs-04',
]);

/**
 * Single authoritative indoor/outdoor + seasonality profile for recommendations.
 * - Mountain / high-altitude alpine passes, peaks, katuns, rainforests, cable cars & alpine rafting: May – September (months 5–9)
 * - Warm-season boat, kayak, karst cave & river-sea cove excursions: April – October (months 4–10)
 * - Winter ski resorts: December – March (months 12, 1, 2, 3)
 * - Indoor venues & mild coastal/city heritage: Year-round (months 1–12)
 */
export function getRecommendationSeasonalProfile(
  rec: Partial<Recommendation> | null | undefined
): RecommendationSeasonalProfile {
  if (!rec) {
    return {
      setting: 'indoor',
      seasonWindow: 'year_round',
      suitableMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      seasonLabelEn: 'Year-round',
    };
  }

  const id = String(rec.id || '').toLowerCase();
  const isOutdoor = isOutdoorRecommendation(rec);
  const setting: 'indoor' | 'outdoor' = isOutdoor ? 'outdoor' : 'indoor';

  if (isWinterMountainRecommendation(rec)) {
    return {
      setting: 'outdoor',
      seasonWindow: 'winter_ski',
      suitableMonths: [12, 1, 2, 3],
      seasonLabelEn: 'December – March',
    };
  }

  const titleLoc = `${rec.title || ''} ${rec.location || ''}`.toLowerCase();
  const rawSeasonality = String(rec.seasonality || '').toLowerCase().trim();
  const isMountainMaySepCue =
    MOUNTAIN_MAY_SEP_IDS.has(id) ||
    rawSeasonality === 'may-sep' ||
    [
      'durmitor',
      'sedlo pass',
      'bobotov',
      'crno jezero',
      'black lake',
      'biogradska',
      'katun',
      'jezerski peak',
      'njegoš mausoleum',
      'njegos mausoleum',
      'lovćen panoramic cable car',
      'lovcen panoramic cable car',
      'kotor–lovćen',
      'kotor-lovcen',
      'tara river canyon',
      'đurđevića',
      'djurdjevica',
      'prokletije',
      'bjelasica',
      'sinjajevina',
      'učka',
      'ucka',
      'vojak',
      'velebit',
      'biokovo',
      'paklenica',
      'risnjak',
      'dinara',
      'alpine drive',
      'alpine pass',
      'mountain peak',
      'mountain summit',
      'highland',
      'rainforest',
    ].some((kw) => titleLoc.includes(kw));

  if (isMountainMaySepCue) {
    return {
      setting: 'outdoor',
      seasonWindow: 'mountain_may_sep',
      suitableMonths: [5, 6, 7, 8, 9],
      seasonLabelEn: 'May – September',
    };
  }

  const isWarmWaterAprOctCue =
    WARM_WATER_APR_OCT_IDS.has(id) ||
    (isOutdoor && (rawSeasonality === 'apr-oct' || rawSeasonality === 'may-oct')) ||
    (isOutdoor &&
      [
        'blue cave',
        'kayak',
        'lipa karst cave',
        'lipa cave',
        'pavlova strana',
        'rijeka crnojevića',
        'rijeka crnojevica',
        'lake skadar',
        'skadar lake',
        'ada bojana',
        'oyster & mussel boat',
        'valdanos cove',
        'kornati',
        'pakleni',
        'stiniva',
        'lokrum',
        'brijuni',
        'plitvice',
        'plitvička',
        'plitvicka',
      ].some((kw) => titleLoc.includes(kw)));

  if (isWarmWaterAprOctCue) {
    return {
      setting: 'outdoor',
      seasonWindow: 'warm_water_apr_oct',
      suitableMonths: [4, 5, 6, 7, 8, 9, 10],
      seasonLabelEn: 'April – October',
    };
  }

  // Respect explicit editorial 'summer' seasonality on outdoor nature items (May–September)
  if (isOutdoor && rawSeasonality === 'summer') {
    return {
      setting: 'outdoor',
      seasonWindow: 'mountain_may_sep',
      suitableMonths: [5, 6, 7, 8, 9],
      seasonLabelEn: 'May – September',
    };
  }

  return {
    setting,
    seasonWindow: 'year_round',
    suitableMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    seasonLabelEn: 'Year-round',
  };
}

/**
 * Checks whether a recommendation is within its recommended operating / weather season
 * for the given 1-indexed calendar month (1 = January .. 12 = December).
 */
export function isRecommendationInSeason(
  rec: Partial<Recommendation> | null | undefined,
  month1to12: number
): boolean {
  const m = Math.max(1, Math.min(12, Math.round(month1to12)));
  const profile = getRecommendationSeasonalProfile(rec);
  return profile.suitableMonths.includes(m);
}

/**
 * Maps WMO meteorological weather codes to IDEMO's 4-state weather context engine.
 */
export function mapWmoCodeToWeatherCategory(code: number): WeatherCategory {
  if (!Number.isFinite(code)) return 'Sunny';
  if (code === 0 || code === 1) return 'Sunny';
  if (code === 2 || code === 3 || code === 45 || code === 48) return 'Cloudy';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snowy';
  // Rain, drizzle, freezing rain, showers, thunderstorms
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) {
    return 'Rainy';
  }
  return 'Cloudy';
}

function getLocalizedConditionLabel(code: number, language: string): string {
  const lang = String(language || 'en').toLowerCase();
  const isStorm = code >= 95;
  const isHeavyRain = code === 65 || code === 67 || code === 82;
  const isFreezingRain = code === 66 || code === 67 || code === 56 || code === 57;
  const isSnow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const isRain = (code >= 51 && code <= 65) || (code >= 80 && code <= 82);
  const isFog = code === 45 || code === 48;
  const isCloudy = code === 2 || code === 3;

  const dict: Record<string, Record<string, string>> = {
    storm: {
      en: 'Thunderstorms',
      sr: 'Grmljavina i oluja',
      es: 'Tormentas eléctricas',
      de: 'Gewitter',
      ru: 'Гроза',
      zh: '雷暴天气',
    },
    heavy_rain: {
      en: 'Heavy Rain',
      sr: 'Jaka kiša',
      es: 'Lluvia intensa',
      de: 'Starkregen',
      ru: 'Сильный дождь',
      zh: '强降雨',
    },
    freezing_rain: {
      en: 'Freezing Rain',
      sr: 'Ledena kiša',
      es: 'Lluvia helada',
      de: 'Gefrierender Regen',
      ru: 'Ледяной дождь',
      zh: '冻雨',
    },
    snow: {
      en: 'Snowfall',
      sr: 'Snežne padavine',
      es: 'Nieve',
      de: 'Schneefall',
      ru: 'Снегопад',
      zh: '降雪',
    },
    rain: {
      en: 'Rain Showers',
      sr: 'Kiša i pljuskovi',
      es: 'Lluvias',
      de: 'Regenschauer',
      ru: 'Дождь',
      zh: '阵雨',
    },
    fog: {
      en: 'Fog & Mist',
      sr: 'Magla',
      es: 'Niebla',
      de: 'Nebel',
      ru: 'Туман',
      zh: '大雾',
    },
    cloudy: {
      en: 'Partly Cloudy',
      sr: 'Promenljivo oblačno',
      es: 'Parcialmente nublado',
      de: 'Bewölkt',
      ru: 'Облачно',
      zh: '多云',
    },
    clear: {
      en: 'Clear & Bright',
      sr: 'Vedro i sunčano',
      es: 'Despejado y soleado',
      de: 'Klar & sonnig',
      ru: 'Ясно и солнечно',
      zh: '晴朗',
    },
  };

  const key = isStorm
    ? 'storm'
    : isFreezingRain
      ? 'freezing_rain'
      : isHeavyRain
        ? 'heavy_rain'
        : isSnow
          ? 'snow'
          : isRain
            ? 'rain'
            : isFog
              ? 'fog'
              : isCloudy
                ? 'cloudy'
                : 'clear';

  return dict[key][lang] || dict[key].en;
}

function getLocalizedCopy(language: string) {
  const lang = String(language || 'en').toLowerCase();
  const copies: Record<string, {
    favorableOutdoorHeadline: string;
    favorableOutdoorGuidance: string;
    favorableWaterGuidance: string;
    favorableIndoorHeadline: string;
    favorableIndoorGuidance: string;
    stormWarningHeadline: string;
    stormWarningGuidance: string;
    heavyPrecipWarningHeadline: string;
    heavyPrecipWarningGuidance: string;
    windWarningHeadline: string;
    windWarningGuidance: string;
    heatWarningHeadline: string;
    heatWarningGuidance: string;
    coldWarningHeadline: string;
    coldWarningGuidance: string;
    riverHighWarningHeadline: string;
    riverHighNote: string;
    riverElevatedNote: string;
    riverNormalNote: string;
    rainAdvisoryHeadline: string;
    rainAdvisoryGuidance: string;
    windAdvisoryHeadline: string;
    windAdvisoryGuidance: string;
    snowSkiHeadline: string;
    snowSkiGuidance: string;
    snowAdvisoryHeadline: string;
    snowAdvisoryGuidance: string;
    tempAdvisoryHeadline: string;
    tempAdvisoryGuidance: string;
    waterElevatedHeadline: string;
    waterElevatedGuidance: string;
    indoorRefugeHeadline: string;
    indoorRefugeGuidance: string;
    mountainOffSeasonHeadline: string;
    mountainOffSeasonGuidance: string;
    warmWaterOffSeasonHeadline: string;
    warmWaterOffSeasonGuidance: string;
    disclaimer: string;
  }> = {
    en: {
      favorableOutdoorHeadline: 'Favorable Outdoor Conditions',
      favorableOutdoorGuidance: 'Comfortable weather expected for exploring outdoors.',
      favorableWaterGuidance: 'Calm weather and seasonal river conditions for waterside visits.',
      favorableIndoorHeadline: 'Local Weather Forecast',
      favorableIndoorGuidance: 'Indoor experience — comfortable in any weather.',
      stormWarningHeadline: 'Storm Warning for Outdoor Plans',
      stormWarningGuidance: 'Thunderstorms forecast. Postpone exposed outdoor or water excursions and consider an indoor alternative below.',
      heavyPrecipWarningHeadline: 'Heavy Weather Warning',
      heavyPrecipWarningGuidance: 'Heavy precipitation forecast. Trails and roads may be slippery — consider an indoor refuge below.',
      windWarningHeadline: 'High Wind Warning',
      windWarningGuidance: 'Strong gusts forecast. Exposed viewpoints, gondolas, and boat rides may pause — consider an indoor alternative.',
      heatWarningHeadline: 'Extreme Heat Warning',
      heatWarningGuidance: 'Very high temperatures forecast. Avoid midday sun exposure, hydrate frequently, or choose a cool indoor venue.',
      coldWarningHeadline: 'Severe Cold Warning',
      coldWarningGuidance: 'Freezing conditions forecast. Dress in insulated layers or opt for a warm indoor experience below.',
      riverHighWarningHeadline: 'High River Flow & Water Advisory',
      riverHighNote: 'River discharge is significantly above seasonal average — confirm boat, kayak, or gorge schedules with local operators.',
      riverElevatedNote: 'River flow is moderately elevated above seasonal normal — check shore paths and boat departure updates.',
      riverNormalNote: 'Seasonal river flow levels appear normal.',
      rainAdvisoryHeadline: 'Rain Advisory for Outdoor Visit',
      rainAdvisoryGuidance: 'Rain showers likely. Pack waterproof layers or switch to one of the nearby indoor alternatives below.',
      windAdvisoryHeadline: 'Breezy Conditions Advisory',
      windAdvisoryGuidance: 'Gusty winds expected — bring a windbreaker and confirm open-water or viewpoint conditions.',
      snowSkiHeadline: 'Winter Snow Conditions',
      snowSkiGuidance: 'Fresh winter conditions expected — dress warmly and check mountain road / lift status before departure.',
      snowAdvisoryHeadline: 'Snow & Slippery Paths Advisory',
      snowAdvisoryGuidance: 'Snowfall expected. Wear winter footwear or explore a warm indoor experience nearby.',
      tempAdvisoryHeadline: 'Temperature Comfort Advisory',
      tempAdvisoryGuidance: 'Plan around peak heat or chill with appropriate layers, water, and flexible timing.',
      waterElevatedHeadline: 'Elevated River Flow Advisory',
      waterElevatedGuidance: 'Water levels are running above seasonal average. Confirm river excursions locally or consider an indoor alternative.',
      indoorRefugeHeadline: 'Great Indoor Choice Today',
      indoorRefugeGuidance: 'Unsettled weather outside makes this indoor destination an ideal shelter.',
      mountainOffSeasonHeadline: 'Seasonal Mountain Window: May – September',
      mountainOffSeasonGuidance: 'High-altitude passes, trails, katuns, and alpine excursions operate safely between May and September. Outside this window, snow or closures are common — consider an indoor or coastal alternative below.',
      warmWaterOffSeasonHeadline: 'Warm-Season Window: April – October',
      warmWaterOffSeasonGuidance: 'This boat, kayak, or cave experience is best suited to April–October. In cooler months, confirm seasonal operation locally or choose an indoor experience below.',
      disclaimer: 'Informational forecast via Open-Meteo. Always verify mountain, trail, and river conditions locally.',
    },
    sr: {
      favorableOutdoorHeadline: 'Povoljni uslovi za boravak napolju',
      favorableOutdoorGuidance: 'Očekuje se prijatno vreme za aktivnosti na otvorenom.',
      favorableWaterGuidance: 'Mirno vreme i uobičajen vodostaj za boravak kraj vode.',
      favorableIndoorHeadline: 'Lokalna vremenska prognoza',
      favorableIndoorGuidance: 'Aktivnost u zatvorenom prostoru — prijatna u svim vremenskim uslovima.',
      stormWarningHeadline: 'Upozorenje na oluju za aktivnosti napolju',
      stormWarningGuidance: 'Najavljena je grmljavina. Odložite izlete na otvorenom ili vodi i razmotrite zatvorene alternative ispod.',
      heavyPrecipWarningHeadline: 'Upozorenje na obilne padavine',
      heavyPrecipWarningGuidance: 'Očekuju se jače padavine i klizave staze — predlažemo zatvorenu alternativu ispod.',
      windWarningHeadline: 'Upozorenje na jak vetar',
      windWarningGuidance: 'Najavljeni su snažni udari vetra. Vidikovci, gondola i plovidbe mogu biti obustavljeni — pogledajte zatvorene predloge.',
      heatWarningHeadline: 'Upozorenje na visoke temperature',
      heatWarningGuidance: 'Očekuje se ekstremna vrućina. Izbegavajte podnevno sunce ili odaberite klimatizovan zatvoreni prostor.',
      coldWarningHeadline: 'Upozorenje na jak mraz',
      coldWarningGuidance: 'Najavljena je jaka hladnoća. Obucite toplu zimsku opremu ili izaberite toplu zatvorenu alternativu.',
      riverHighWarningHeadline: 'Upozorenje: Povišen protok reke',
      riverHighNote: 'Protok reke je znatno iznad sezonskog proseka — proverite sa lokalnim vodičima da li čamci i ture saobraćaju.',
      riverElevatedNote: 'Protok reke je umereno povišen — proverite stanje obale i red vožnje čamaca.',
      riverNormalNote: 'Sezonski protok reke je u granicama normale.',
      rainAdvisoryHeadline: 'Preporuka za kišu (na otvorenom)',
      rainAdvisoryGuidance: 'Mogući su pljuskovi. Ponesite kišobran/kabanicu ili izaberite neku od zatvorenih alternativa ispod.',
      windAdvisoryHeadline: 'Pojačan vetar — preporuka opreza',
      windAdvisoryGuidance: 'Očekuju se udari vetra — ponesite jaknu i proverite uslove na reci ili vidikovcu.',
      snowSkiHeadline: 'Zimski snežni uslovi',
      snowSkiGuidance: 'Očekuje se sneg — pripremite zimsku opremu i proverite prohodnost planinskih puteva i žičara.',
      snowAdvisoryHeadline: 'Preporuka za sneg i klizave staze',
      snowAdvisoryGuidance: 'Očekuje se sneg. Koristite adekvatnu obuću ili posetite neki od zatvorenih sadržaja u blizini.',
      tempAdvisoryHeadline: 'Preporuka za temperaturu',
      tempAdvisoryGuidance: 'Prilagodite garderobu i termin obilaska trenutnim temperaturama.',
      waterElevatedHeadline: 'Povišen protok reke — preporuka',
      waterElevatedGuidance: 'Vodostaj je iznad sezonskog proseka. Proverite dostupnost vožnje čamcem ili razmotrite zatvorenu alternativu.',
      indoorRefugeHeadline: 'Odličan izbor za loše vreme',
      indoorRefugeGuidance: 'Nestabilno vreme napolju čini ovaj zatvoreni prostor idealnim izborom.',
      mountainOffSeasonHeadline: 'Planinska sezona: Maj – Septembar',
      mountainOffSeasonGuidance: 'Planinski prevoji, staze, katuni i izleti na velikoj nadmorskoj visini najbezbedniji su od maja do septembra. Van sezone mogući su sneg ili zatvaranja — razmotrite zatvorene ili primorske predloge ispod.',
      warmWaterOffSeasonHeadline: 'Topla sezona: April – Oktobar',
      warmWaterOffSeasonGuidance: 'Vožnje brodom, kajak i obilasci pećina preporučuju se od aprila do oktobra. U hladnijim mesecima proverite radno vreme ili izaberite zatvorenu alternativu ispod.',
      disclaimer: 'Informativna prognoza (Open-Meteo). Uvek proverite uslove na planinama i rekama na licu mesta.',
    },
    es: {
      favorableOutdoorHeadline: 'Condiciones favorables al aire libre',
      favorableOutdoorGuidance: 'Se espera un clima agradable para actividades al aire libre.',
      favorableWaterGuidance: 'Clima tranquilo y caudal fluvial normal para visitar la zona.',
      favorableIndoorHeadline: 'Pronóstico local del tiempo',
      favorableIndoorGuidance: 'Experiencia en interior — cómoda con cualquier clima.',
      stormWarningHeadline: 'Alerta de tormenta para actividades exteriores',
      stormWarningGuidance: 'Se pronostican tormentas eléctricas. Posponga excursiones al aire libre o en río y considere las opciones en interior.',
      heavyPrecipWarningHeadline: 'Alerta de precipitaciones intensas',
      heavyPrecipWarningGuidance: 'Lluvias fuertes previstas. Senderos resbaladizos — considere una alternativa bajo techo.',
      windWarningHeadline: 'Alerta de vientos fuertes',
      windWarningGuidance: 'Rachas intensas previstas. Miradores y paseos en barco pueden suspenderse — explore alternativas en interior.',
      heatWarningHeadline: 'Alerta de calor extremo',
      heatWarningGuidance: 'Temperaturas muy altas previstas. Evite el sol al mediodía o elija un espacio interior fresco.',
      coldWarningHeadline: 'Alerta de frío intenso',
      coldWarningGuidance: 'Temperaturas bajo cero previstas. Abríguese bien o elija un plan interior acogedor.',
      riverHighWarningHeadline: 'Alerta de caudal fluvial elevado',
      riverHighNote: 'El caudal del río supera ampliamente el promedio estacional — confirme paseos en barco o kayak con operadores locales.',
      riverElevatedNote: 'Caudal del río moderadamente elevado — verifique senderos ribereños y salidas en barco.',
      riverNormalNote: 'El caudal estacional del río se mantiene normal.',
      rainAdvisoryHeadline: 'Aviso de lluvia al aire libre',
      rainAdvisoryGuidance: 'Probabilidad de lluvias. Lleve impermeable o elija una alternativa en interior cercana.',
      windAdvisoryHeadline: 'Aviso de viento moderado',
      windAdvisoryGuidance: 'Se prevén rachas de viento — lleve cortavientos y confirme excursiones acuáticas.',
      snowSkiHeadline: 'Condiciones invernales de nieve',
      snowSkiGuidance: 'Se espera nieve — lleve ropa térmica y verifique carreteras de montaña y remontes.',
      snowAdvisoryHeadline: 'Aviso de nieve y caminos resbaladizos',
      snowAdvisoryGuidance: 'Se espera nieve. Use calzado adecuado o descubra un plan en interior cercano.',
      tempAdvisoryHeadline: 'Recomendación térmica',
      tempAdvisoryGuidance: 'Adapte su vestimenta y horario al calor o frío previstos.',
      waterElevatedHeadline: 'Aviso de caudal fluvial elevado',
      waterElevatedGuidance: 'El nivel fluvial está por encima de lo habitual. Confirme salidas acuáticas o pruebe una opción en interior.',
      indoorRefugeHeadline: 'Excelente opción bajo techo hoy',
      indoorRefugeGuidance: 'El clima inestable hace que esta visita en interior sea ideal.',
      mountainOffSeasonHeadline: 'Temporada de montaña: Mayo – Septiembre',
      mountainOffSeasonGuidance: 'Los puertos de montaña, senderos alpinos y katuns son aptos de mayo a septiembre. Fuera de temporada puede haber nieve o cierres — explore opciones interiores o costeras abajo.',
      warmWaterOffSeasonHeadline: 'Temporada cálida: Abril – Octubre',
      warmWaterOffSeasonGuidance: 'Esta experiencia en barco, kayak o cueva opera mejor entre abril y octubre. En meses fríos confirme horarios o elija una opción bajo techo.',
      disclaimer: 'Pronóstico informativo vía Open-Meteo. Confirme siempre las condiciones locales en montaña y ríos.',
    },
    de: {
      favorableOutdoorHeadline: 'Günstige Outdoor-Bedingungen',
      favorableOutdoorGuidance: 'Angenehmes Wetter für Aktivitäten im Freien erwartet.',
      favorableWaterGuidance: 'Ruhiges Wetter und normaler Flusspegel für Ausflüge am Wasser.',
      favorableIndoorHeadline: 'Lokale Wettervorhersage',
      favorableIndoorGuidance: 'Indoor-Erlebnis — bei jedem Wetter angenehm.',
      stormWarningHeadline: 'Gewitterwarnung für Outdoor-Pläne',
      stormWarningGuidance: 'Gewitter vorhergesagt. Verschieben Sie Outdoor- oder Bootstouren und nutzen Sie die Indoor-Alternativen unten.',
      heavyPrecipWarningHeadline: 'Unwetterwarnung: Starker Niederschlag',
      heavyPrecipWarningGuidance: 'Starke Niederschläge erwartet. Wege können rutschig sein — entdecken Sie Indoor-Alternativen unten.',
      windWarningHeadline: 'Starkwindwarnung',
      windWarningGuidance: 'Starke Böen erwartet. Aussichtspunkte, Gondeln und Bootsfahrten können pausieren — Indoor-Tipps unten.',
      heatWarningHeadline: 'Hitzewarnung',
      heatWarningGuidance: 'Sehr hohe Temperaturen erwartet. Meiden Sie die Mittagssonne oder wählen Sie ein kühles Indoor-Ziel.',
      coldWarningHeadline: 'Kältewarnung',
      coldWarningGuidance: 'Starker Frost erwartet. Warme Kleidung tragen oder eine gemütliche Indoor-Alternative wählen.',
      riverHighWarningHeadline: 'Warnung: Hoher Flussabfluss',
      riverHighNote: 'Der Flussabfluss liegt deutlich über dem Saisondurchschnitt — Boots- und Kajaktouren vorab lokal bestätigen.',
      riverElevatedNote: 'Leicht erhöhter Flussabfluss — Uferwege und Bootszeiten kurz prüfen.',
      riverNormalNote: 'Saisonaler Flussabfluss im Normalbereich.',
      rainAdvisoryHeadline: 'Regenhinweis für draußen',
      rainAdvisoryGuidance: 'Regenschauer möglich. Regenschutz mitnehmen oder auf eine Indoor-Alternative unten ausweichen.',
      windAdvisoryHeadline: 'Windhinweis',
      windAdvisoryGuidance: 'Böiger Wind erwartet — Windjacke einpacken und Bedingungen am Wasser prüfen.',
      snowSkiHeadline: 'Winterliche Schneebedingungen',
      snowSkiGuidance: 'Schneefall erwartet — Winterausrüstung mitnehmen und Bergstraßen sowie Lifte prüfen.',
      snowAdvisoryHeadline: 'Schnee- & Glättehinweis',
      snowAdvisoryGuidance: 'Schneefall erwartet. Rutschfestes Schuhwerk tragen oder ein Indoor-Ziel in der Nähe wählen.',
      tempAdvisoryHeadline: 'Temperaturhinweis',
      tempAdvisoryGuidance: 'Planen Sie passende Kleidung und flexible Zeiten ein.',
      waterElevatedHeadline: 'Erhöhter Flusspegel — Hinweis',
      waterElevatedGuidance: 'Überdurchschnittlicher Wasserstand. Bootstouren lokal bestätigen oder Indoor-Alternative wählen.',
      indoorRefugeHeadline: 'Ideale Indoor-Wahl heute',
      indoorRefugeGuidance: 'Bei unbeständigem Wetter bietet dieser Innenbereich optimalen Komfort.',
      mountainOffSeasonHeadline: 'Bergsaison: Mai – September',
      mountainOffSeasonGuidance: 'Hochgebirgspässe, Bergpfade und Almen sind zwischen Mai und September sicher begehbar. Außerhalb dieser Saison empfehlen sich Indoor- oder Küstenalternativen unten.',
      warmWaterOffSeasonHeadline: 'Warme Saison: April – Oktober',
      warmWaterOffSeasonGuidance: 'Diese Boots-, Kajak- oder Höhlentour eignet sich von April bis Oktober. In kühleren Monaten lokal prüfen oder eine Indoor-Alternative wählen.',
      disclaimer: 'Unverbindliche Prognose über Open-Meteo. Berg- und Flussbedingungen stets lokal prüfen.',
    },
    ru: {
      favorableOutdoorHeadline: 'Благоприятная погода на улице',
      favorableOutdoorGuidance: 'Ожидается комфортная погода для прогулок на свежем воздухе.',
      favorableWaterGuidance: 'Спокойная погода и сезонный уровень воды для прогулок у реки.',
      favorableIndoorHeadline: 'Местный прогноз погоды',
      favorableIndoorGuidance: 'В помещении — комфортно в любую погоду.',
      stormWarningHeadline: 'Предупреждение о грозе',
      stormWarningGuidance: 'Ожидается гроза. Отложите прогулки на открытом воздухе или на воде и рассмотрите варианты в помещении ниже.',
      heavyPrecipWarningHeadline: 'Предупреждение о сильных осадках',
      heavyPrecipWarningGuidance: 'Прогнозируются сильные осадки и скользкие тропы — рекомендуем альтернативу в помещении.',
      windWarningHeadline: 'Предупреждение о сильном ветре',
      windWarningGuidance: 'Сильные порывы ветра. Смотровые площадки и речные прогулки могут быть приостановлены.',
      heatWarningHeadline: 'Предупреждение о сильной жаре',
      heatWarningGuidance: 'Очень высокая температура. Избегайте полуденного солнца или выберите прохладное место в помещении.',
      coldWarningHeadline: 'Предупреждение о сильном морозе',
      coldWarningGuidance: 'Сильный холод. Оденьтесь тепло или выберите уютную альтернативу в помещении ниже.',
      riverHighWarningHeadline: 'Высокий уровень воды в реке',
      riverHighNote: 'Сток реки значительно выше сезонной нормы — уточните расписание лодок и туров на месте.',
      riverElevatedNote: 'Повышенный уровень реки — проверьте состояние береговых троп и рейсов.',
      riverNormalNote: 'Сезонный уровень реки в пределах нормы.',
      rainAdvisoryHeadline: 'Рекомендация: возможен дождь',
      rainAdvisoryGuidance: 'Вероятны осадки. Возьмите зонт/дождевик или выберите вариант в помещении ниже.',
      windAdvisoryHeadline: 'Ветреная погода — будьте внимательны',
      windAdvisoryGuidance: 'Ожидаются порывы ветра — возьмите ветровку и проверьте условия на воде.',
      snowSkiHeadline: 'Зимние снежные условия',
      snowSkiGuidance: 'Ожидается снег — подготовьте теплую одежду и проверьте состояние горных дорог и подъемников.',
      snowAdvisoryHeadline: 'Снег и скользкие дорожки',
      snowAdvisoryGuidance: 'Ожидается снегопад. Выберите зимнюю обувь или проведите время в помещении рядом.',
      tempAdvisoryHeadline: 'Температурная рекомендация',
      tempAdvisoryGuidance: 'Подберите одежду и время визита с учетом прохлады или жары.',
      waterElevatedHeadline: 'Повышенный сток реки',
      waterElevatedGuidance: 'Уровень воды выше сезонной нормы. Подтвердите водные экскурсии на месте или выберите помещение.',
      indoorRefugeHeadline: 'Отличный выбор в помещении',
      indoorRefugeGuidance: 'Непогода на улице делает это закрытое пространство идеальным вариантом.',
      mountainOffSeasonHeadline: 'Горный сезон: Май – Сентябрь',
      mountainOffSeasonGuidance: 'Высокогорные перевалы, тропы и катуны открыты и безопасны с мая по сентябрь. Вне сезона возможны снег и закрытия — рассмотрите крытые или прибрежные варианты ниже.',
      warmWaterOffSeasonHeadline: 'Тёплый сезон: Апрель – Октябрь',
      warmWaterOffSeasonGuidance: 'Прогулки на лодке, каякинг и экскурсии в пещеру лучше всего подходят для апреля–октября. В холодные месяцы выберите вариант в помещении ниже.',
      disclaimer: 'Информационный прогноз Open-Meteo. Всегда уточняйте условия в горах и на реках на месте.',
    },
    zh: {
      favorableOutdoorHeadline: '适宜户外游览',
      favorableOutdoorGuidance: '天气舒适，适合户外探索与观光。',
      favorableWaterGuidance: '天气平稳，河流水情处于季节正常范围。',
      favorableIndoorHeadline: '当地天气预报',
      favorableIndoorGuidance: '室内体验——不受天气变化影响。',
      stormWarningHeadline: '户外雷暴预警',
      stormWarningGuidance: '预报有雷暴天气。建议推迟户外或水上行程，优先选择下方推荐的室内体验。',
      heavyPrecipWarningHeadline: '强降水预警',
      heavyPrecipWarningGuidance: '预计有强降水，路面及步道可能湿滑，建议改选下方室内场所。',
      windWarningHeadline: '大风预警',
      windWarningGuidance: '预计有强阵风，观景台、缆车及游船可能暂停，建议参考下方室内替代方案。',
      heatWarningHeadline: '高温预警',
      heatWarningGuidance: '预计气温极高，请避开正午暴晒、注意补水，或选择凉爽的室内体验。',
      coldWarningHeadline: '严寒预警',
      coldWarningGuidance: '预计严寒低温，请穿戴保暖防寒衣物，或改选下方温暖的室内行程。',
      riverHighWarningHeadline: '河流水量偏高预警',
      riverHighNote: '河流水流量明显高于季节均值——出行前请与当地运营商确认游船、皮划艇或峡谷行程是否开放。',
      riverElevatedNote: '河流水量略高于季节正常值——请注意岸边步道并确认船班信息。',
      riverNormalNote: '河流水量处于季节正常水平。',
      rainAdvisoryHeadline: '户外降雨提示',
      rainAdvisoryGuidance: '预计有阵雨，请携带雨具，或直接切换至下方附近室内推荐。',
      windAdvisoryHeadline: '阵风出行提示',
      windAdvisoryGuidance: '预计风力较大，建议携带防风外套并确认水上及观景台开放情况。',
      snowSkiHeadline: '冬季降雪路况提示',
      snowSkiGuidance: '预计有降雪，适合冬季体验——请穿戴保暖装备并关注山路及缆车状态。',
      snowAdvisoryHeadline: '降雪湿滑提示',
      snowAdvisoryGuidance: '预计降雪，请穿着防滑鞋履，或选择附近的室内景点。',
      tempAdvisoryHeadline: '气温着装提示',
      tempAdvisoryGuidance: '请根据气温变化合理安排出行时段与穿着。',
      waterElevatedHeadline: '河流水情偏高提示',
      waterElevatedGuidance: '当前水流量高于季节平均水平，请提前确认水上项目或参考下方室内方案。',
      indoorRefugeHeadline: '今日理想的室内之选',
      indoorRefugeGuidance: '户外天气欠佳，此处室内空间舒适宜人。',
      mountainOffSeasonHeadline: '山地适宜季节：5月至9月',
      mountainOffSeasonGuidance: '高山山口、徒步路线、山地牧场及峡谷漂流适宜在5月至9月进行。非开放季节可能积雪或封路，建议参考下方室内或沿海替代体验。',
      warmWaterOffSeasonHeadline: '暖季适宜窗口：4月至10月',
      warmWaterOffSeasonGuidance: '该游船、皮划艇或溶洞体验最适宜在4月至10月进行。低温季节建议提前确认开放情况或选择下方室内体验。',
      disclaimer: '预报数据由 Open-Meteo 提供仅供参考，山区及河道出行前请务必确认当地实时情况。',
    },
  };
  return copies[lang] || copies.en;
}

function readCachedBundle<T extends { fetchedAt: number }>(
  memoryMap: Map<string, T>,
  storagePrefix: string,
  key: string,
  ttlMs: number
): T | null {
  const now = Date.now();
  const mem = memoryMap.get(key);
  if (mem && now - mem.fetchedAt < ttlMs) {
    return mem;
  }

  try {
    const raw = safeStorage.getItem(`${storagePrefix}${key}`);
    if (raw) {
      const parsed = JSON.parse(raw) as T;
      if (parsed && typeof parsed.fetchedAt === 'number' && now - parsed.fetchedAt < ttlMs) {
        memoryMap.set(key, parsed);
        return parsed;
      }
    }
  } catch {
    // Ignore cache parse issues
  }
  return null;
}

function writeCachedBundle<T>(
  memoryMap: Map<string, T>,
  storagePrefix: string,
  key: string,
  bundle: T
): void {
  memoryMap.set(key, bundle);
  try {
    safeStorage.setItem(`${storagePrefix}${key}`, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchJsonWithTimeout(url: string): Promise<any | null> {
  const fetcher: FetchLike | undefined =
    activeFetcher || (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined);
  if (!fetcher) return null;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;

  try {
    const response = await fetcher(url, {
      method: 'GET',
      signal: controller?.signal,
    });
    if (!response || !response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Fetches 14-day + current weather forecast from keyless Open-Meteo API
 * using privacy-snapped ~10 km coordinates. Silently returns null if offline or low-signal.
 */
export async function fetchWeatherForecast(
  lat: number,
  lng: number,
  options?: { lowSignalMode?: boolean }
): Promise<WeatherForecastBundle | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return null;
  }

  const qLat = quantizeCoordinate(lat);
  const qLng = quantizeCoordinate(lng);
  const key = `${qLat.toFixed(1)}_${qLng.toFixed(1)}`;

  const cached = readCachedBundle(memoryWeatherCache, WEATHER_CACHE_PREFIX, key, WEATHER_TTL_MS);
  if (cached) return cached;

  if (options?.lowSignalMode) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false && !activeFetcher) {
    return null;
  }

  const existing = inflightWeather.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<WeatherForecastBundle | null> => {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${qLat.toFixed(1)}&longitude=${qLng.toFixed(1)}` +
      `&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max` +
      `&forecast_days=14&timezone=Europe%2FBelgrade`;

    const data = await fetchJsonWithTimeout(url);
    if (!data || !data.current || !data.daily || !Array.isArray(data.daily.time)) {
      return null;
    }

    const daily: DailyWeatherEntry[] = data.daily.time.map((dateStr: string, idx: number) => ({
      date: String(dateStr),
      weatherCode: Number(data.daily.weather_code?.[idx] ?? 0),
      tempMaxC: Number(data.daily.temperature_2m_max?.[idx] ?? data.current.temperature_2m ?? 18),
      tempMinC: Number(data.daily.temperature_2m_min?.[idx] ?? data.current.temperature_2m ?? 10),
      precipitationMm: Number(data.daily.precipitation_sum?.[idx] ?? 0),
      precipitationProbPct: Number(data.daily.precipitation_probability_max?.[idx] ?? 0),
      windSpeedMaxKmh: Number(data.daily.wind_speed_10m_max?.[idx] ?? 0),
      windGustsMaxKmh: Number(data.daily.wind_gusts_10m_max?.[idx] ?? 0),
    }));

    const bundle: WeatherForecastBundle = {
      fetchedAt: Date.now(),
      quantizedLat: qLat,
      quantizedLng: qLng,
      current: {
        tempC: Number(data.current.temperature_2m ?? 18),
        apparentTempC: Number(data.current.apparent_temperature ?? data.current.temperature_2m ?? 18),
        weatherCode: Number(data.current.weather_code ?? 0),
        precipitationMm: Number(data.current.precipitation ?? 0),
        windSpeedKmh: Number(data.current.wind_speed_10m ?? 0),
        windGustsKmh: Number(data.current.wind_gusts_10m ?? 0),
      },
      daily,
    };

    writeCachedBundle(memoryWeatherCache, WEATHER_CACHE_PREFIX, key, bundle);
    return bundle;
  })();

  inflightWeather.set(key, promise);
  try {
    return await promise;
  } finally {
    inflightWeather.delete(key);
  }
}

/**
 * Fetches 7-day river discharge forecast from keyless Open-Meteo Flood API for
 * water/river/gorge recommendations. Silently returns null if unavailable or offline.
 */
export async function fetchRiverDischargeForecast(
  lat: number,
  lng: number,
  options?: { lowSignalMode?: boolean }
): Promise<RiverDischargeBundle | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return null;
  }

  const qLat = quantizeCoordinate(lat);
  const qLng = quantizeCoordinate(lng);
  const key = `${qLat.toFixed(1)}_${qLng.toFixed(1)}`;

  const cached = readCachedBundle(memoryRiverCache, RIVER_CACHE_PREFIX, key, RIVER_TTL_MS);
  if (cached) return cached;

  if (options?.lowSignalMode) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false && !activeFetcher) {
    return null;
  }

  const existing = inflightRiver.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<RiverDischargeBundle | null> => {
    const url =
      `https://flood-api.open-meteo.com/v1/flood` +
      `?latitude=${qLat.toFixed(1)}&longitude=${qLng.toFixed(1)}` +
      `&daily=river_discharge,river_discharge_mean,river_discharge_max` +
      `&forecast_days=7`;

    const data = await fetchJsonWithTimeout(url);
    if (!data || !data.daily || !Array.isArray(data.daily.time)) {
      return null;
    }

    const daily = data.daily.time
      .map((dateStr: string, idx: number) => ({
        date: String(dateStr),
        dischargeM3s: Number(data.daily.river_discharge?.[idx] ?? NaN),
        meanM3s: Number(data.daily.river_discharge_mean?.[idx] ?? NaN),
        maxM3s: Number(data.daily.river_discharge_max?.[idx] ?? NaN),
      }))
      .filter((entry: { dischargeM3s: number; meanM3s: number }) =>
        Number.isFinite(entry.dischargeM3s) && Number.isFinite(entry.meanM3s) && entry.meanM3s > 0
      );

    if (daily.length === 0) return null;

    const bundle: RiverDischargeBundle = {
      fetchedAt: Date.now(),
      quantizedLat: qLat,
      quantizedLng: qLng,
      daily,
    };

    writeCachedBundle(memoryRiverCache, RIVER_CACHE_PREFIX, key, bundle);
    return bundle;
  })();

  inflightRiver.set(key, promise);
  try {
    return await promise;
  } finally {
    inflightRiver.delete(key);
  }
}

/**
 * Pure, deterministic evaluator that classifies weather & river safety for a given
 * recommendation (for today or a specific planned date up to 14 days ahead).
 */
export function evaluateWeatherAdvisory(
  recommendation: Partial<Recommendation>,
  weather: WeatherForecastBundle,
  options?: {
    river?: RiverDischargeBundle | null;
    targetDate?: string | null; // YYYY-MM-DD
    language?: string;
    countryId?: string | null;
  }
): EvaluatedWeatherAdvisory {
  const language = options?.language || 'en';
  const copy = getLocalizedCopy(language);
  const isOutdoor = isOutdoorRecommendation(recommendation);
  const isWaterActivity = isWaterActivityRecommendation(recommendation);
  const isWinterResort = isWinterMountainRecommendation(recommendation);

  const normalizedTargetDate =
    typeof options?.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(options.targetDate)
      ? options.targetDate.slice(0, 10)
      : null;

  const matchedDay = normalizedTargetDate
    ? weather.daily.find((d) => d.date === normalizedTargetDate) || null
    : null;

  const todayEntry = weather.daily[0] || null;
  const activeDay = matchedDay || todayEntry;
  const isTargetDateForecast = Boolean(matchedDay);

  const weatherCode = isTargetDateForecast
    ? activeDay!.weatherCode
    : weather.current.weatherCode;
  const tempC = isTargetDateForecast
    ? Math.round((activeDay!.tempMaxC + activeDay!.tempMinC) / 2)
    : Math.round(weather.current.tempC);
  const tempMaxC = activeDay ? Math.round(activeDay.tempMaxC) : Math.round(weather.current.tempC);
  const tempMinC = activeDay ? Math.round(activeDay.tempMinC) : Math.round(weather.current.tempC);
  const windGustsKmh = Math.round(
    isTargetDateForecast
      ? activeDay!.windGustsMaxKmh
      : Math.max(weather.current.windGustsKmh, activeDay?.windGustsMaxKmh ?? 0)
  );
  const precipitationMm = Number(
    (isTargetDateForecast
      ? activeDay!.precipitationMm
      : Math.max(weather.current.precipitationMm, activeDay?.precipitationMm ?? 0)
    ).toFixed(1)
  );
  const precipitationProbPct = Math.round(activeDay?.precipitationProbPct ?? 0);

  const weatherCategory = mapWmoCodeToWeatherCategory(weatherCode);
  const conditionLabel = getLocalizedConditionLabel(weatherCode, language);

  // Evaluate river discharge if this is a water/river activity
  let riverStatus: RiverFlowStatus | null = null;
  let riverRatio: number | null = null;
  let riverNote: string | null = null;

  if (isWaterActivity && options?.river && options.river.daily.length > 0) {
    const riverDay =
      (normalizedTargetDate
        ? options.river.daily.find((d) => d.date === normalizedTargetDate)
        : null) || options.river.daily[0];

    if (riverDay && riverDay.meanM3s > 0) {
      riverRatio = Math.round((riverDay.dischargeM3s / riverDay.meanM3s) * 100) / 100;
      if (riverRatio >= 1.85) {
        riverStatus = 'high';
        riverNote = copy.riverHighNote;
      } else if (riverRatio >= 1.35) {
        riverStatus = 'elevated';
        riverNote = copy.riverElevatedNote;
      } else {
        riverStatus = 'normal';
        riverNote = copy.riverNormalNote;
      }
    }
  }

  const isStorm = weatherCode >= 95;
  const isHeavyPrecip =
    weatherCode === 65 ||
    weatherCode === 66 ||
    weatherCode === 67 ||
    weatherCode === 75 ||
    weatherCode === 82 ||
    weatherCode === 86 ||
    precipitationMm >= 15;
  const isSnow = (weatherCode >= 71 && weatherCode <= 77) || weatherCode === 85 || weatherCode === 86;
  const isRain =
    (weatherCode >= 51 && weatherCode <= 64) ||
    weatherCode === 80 ||
    weatherCode === 81 ||
    precipitationMm >= 2.5 ||
    precipitationProbPct >= 55;

  const windWarningThreshold = isWaterActivity ? 42 : 50;
  const windAdvisoryThreshold = isWaterActivity ? 26 : 32;
  const coldWarningThreshold = isWinterResort ? -15 : -6;

  const seasonalProfile = getRecommendationSeasonalProfile(recommendation);
  const recIdStr = String(recommendation.id || '').trim().toLowerCase();
  const recIdCountryHint = recIdStr.startsWith('me-')
    ? 'montenegro'
    : recIdStr.startsWith('hr-')
      ? 'croatia'
      : recIdStr.startsWith('hu-')
        ? 'hungary'
        : null;
  const resolvedCountry =
    resolveKnownCountryId(options?.countryId) ??
    resolveKnownCountryId(recommendation.countryCode) ??
    resolveKnownCountryId((recommendation as any)?.countryId) ??
    recIdCountryHint;
  const fallbackTodayIso = getDestinationTodayIso(resolvedCountry);
  const resolvedDateStr = activeDay?.date || normalizedTargetDate || fallbackTodayIso;
  const seasonalDateStr = normalizedTargetDate || activeDay?.date || fallbackTodayIso;
  const parsedMonthMatch = seasonalDateStr.match(/^\d{4}-(\d{2})-\d{2}/);
  const targetMonth = parsedMonthMatch ? Number(parsedMonthMatch[1]) : Number(fallbackTodayIso.slice(5, 7));
  const isOutOfSeason = !isRecommendationInSeason(recommendation, targetMonth);

  // Indoor recommendations: never raise outdoor alarm; instead reassure when outside weather is poor
  if (!isOutdoor) {
    const roughOutside = isStorm || isHeavyPrecip || isRain || isSnow || windGustsKmh >= 45 || tempMaxC >= 35 || tempMinC <= -5;
    return {
      severity: 'favorable',
      weatherCategory,
      isOutdoor: false,
      isWaterActivity: false,
      isWinterResort: false,
      isTargetDateForecast,
      targetDate: resolvedDateStr,
      tempC,
      tempMinC,
      tempMaxC,
      windGustsKmh,
      precipitationMm,
      precipitationProbPct,
      conditionLabel,
      headline: roughOutside ? copy.indoorRefugeHeadline : copy.favorableIndoorHeadline,
      guidance: roughOutside ? copy.indoorRefugeGuidance : copy.favorableIndoorGuidance,
      riverStatus: null,
      riverRatio: null,
      riverNote: null,
      shouldSuggestIndoors: false,
      seasonWindow: seasonalProfile.seasonWindow,
      isOutOfSeason: false,
      seasonalNote: null,
      disclaimer: copy.disclaimer,
    };
  }

  // Outdoor & water-activity severity evaluation
  let severity: AdvisorySeverity = 'favorable';
  let headline = copy.favorableOutdoorHeadline;
  let guidance = isWaterActivity ? copy.favorableWaterGuidance : copy.favorableOutdoorGuidance;
  let seasonalNote: string | null = null;

  if (isOutOfSeason) {
    if (seasonalProfile.seasonWindow === 'mountain_may_sep') {
      seasonalNote = copy.mountainOffSeasonGuidance;
    } else if (seasonalProfile.seasonWindow === 'warm_water_apr_oct') {
      seasonalNote = copy.warmWaterOffSeasonGuidance;
    }
  }

  if (isStorm) {
    severity = 'warning';
    headline = copy.stormWarningHeadline;
    guidance = copy.stormWarningGuidance;
  } else if (riverStatus === 'high') {
    severity = 'warning';
    headline = copy.riverHighWarningHeadline;
    guidance = copy.riverHighNote;
  } else if (isHeavyPrecip && !(isWinterResort && isSnow && windGustsKmh < 45)) {
    severity = 'warning';
    headline = copy.heavyPrecipWarningHeadline;
    guidance = copy.heavyPrecipWarningGuidance;
  } else if (windGustsKmh >= windWarningThreshold) {
    severity = 'warning';
    headline = copy.windWarningHeadline;
    guidance = copy.windWarningGuidance;
  } else if (tempMaxC >= 36) {
    severity = 'warning';
    headline = copy.heatWarningHeadline;
    guidance = copy.heatWarningGuidance;
  } else if (tempMinC <= coldWarningThreshold) {
    severity = 'warning';
    headline = copy.coldWarningHeadline;
    guidance = copy.coldWarningGuidance;
  } else if (isOutOfSeason && seasonalProfile.seasonWindow === 'mountain_may_sep') {
    severity = 'advisory';
    headline = copy.mountainOffSeasonHeadline;
    guidance = copy.mountainOffSeasonGuidance;
  } else if (isOutOfSeason && seasonalProfile.seasonWindow === 'warm_water_apr_oct') {
    severity = 'advisory';
    headline = copy.warmWaterOffSeasonHeadline;
    guidance = copy.warmWaterOffSeasonGuidance;
  } else if (riverStatus === 'elevated') {
    severity = 'advisory';
    headline = copy.waterElevatedHeadline;
    guidance = copy.waterElevatedGuidance;
  } else if (isRain) {
    severity = 'advisory';
    headline = copy.rainAdvisoryHeadline;
    guidance = copy.rainAdvisoryGuidance;
  } else if (isSnow) {
    severity = 'advisory';
    headline = isWinterResort ? copy.snowSkiHeadline : copy.snowAdvisoryHeadline;
    guidance = isWinterResort ? copy.snowSkiGuidance : copy.snowAdvisoryGuidance;
  } else if (windGustsKmh >= windAdvisoryThreshold) {
    severity = 'advisory';
    headline = copy.windAdvisoryHeadline;
    guidance = copy.windAdvisoryGuidance;
  } else if (tempMaxC >= 32 || (!isWinterResort && tempMinC <= 2)) {
    severity = 'advisory';
    headline = copy.tempAdvisoryHeadline;
    guidance = copy.tempAdvisoryGuidance;
  }

  const shouldSuggestIndoors =
    isOutdoor &&
    (isOutOfSeason ||
      severity === 'warning' ||
      (severity === 'advisory' && !(isWinterResort && isSnow)));

  return {
    severity,
    weatherCategory,
    isOutdoor,
    isWaterActivity,
    isWinterResort,
    isTargetDateForecast,
    targetDate: resolvedDateStr,
    tempC,
    tempMinC,
    tempMaxC,
    windGustsKmh,
    precipitationMm,
    precipitationProbPct,
    conditionLabel,
    headline,
    guidance,
    riverStatus,
    riverRatio,
    riverNote,
    shouldSuggestIndoors,
    seasonWindow: seasonalProfile.seasonWindow,
    isOutOfSeason,
    seasonalNote,
    disclaimer: copy.disclaimer,
  };
}

const TOWN_MATCHERS: Array<{ town: string; patterns: string[] }> = [
  // Check distinct Serbian towns/municipalities BEFORE Belgrade so titles like
  // "Beyond Belgrade (Smederevo)" or "Near Belgrade (Obedska Bara, Pećinci)" resolve to their actual town.
  { town: 'kovacica', patterns: ['kovačica', 'kovacica'] },
  { town: 'pancevo', patterns: ['pančevo', 'pancevo'] },
  { town: 'smederevo', patterns: ['smederevo'] },
  { town: 'pecinci', patterns: ['pećinci', 'pecinci', 'obedska bara'] },
  { town: 'novi_sad', patterns: ['novi sad', 'petrovaradin'] },
  { town: 'sremski_karlovci', patterns: ['sremski karlovci', 'karlovci'] },
  { town: 'subotica', patterns: ['subotica', 'palić', 'palic'] },
  { town: 'nis', patterns: ['niš', 'nis,', ' niš', 'mediana', 'ćele kula', 'cele kula'] },
  { town: 'kragujevac', patterns: ['kragujevac'] },
  { town: 'zlatibor', patterns: ['zlatibor', 'sirogojno', 'stopića', 'stopica', 'gostilje'] },
  { town: 'uzice', patterns: ['užice', 'uzice', 'zlakusa'] },
  { town: 'tara', patterns: ['tara national', 'perućac', 'perucac', 'zaovine', 'bajina bašta', 'bajina basta'] },
  { town: 'uvac', patterns: ['uvac', 'sjenica', 'pešter', 'pester'] },
  { town: 'kopaonik', patterns: ['kopaonik'] },
  { town: 'vrnjacka_banja', patterns: ['vrnjačka banja', 'vrnjacka banja'] },
  { town: 'golubac', patterns: ['golubac', 'đerdap', 'djerdap', 'lepenski vir'] },
  { town: 'topola', patterns: ['topola', 'oplenac', 'aranđelovac', 'arandjelovac'] },
  { town: 'valjevo', patterns: ['valjevo', 'gradac'] },
  { town: 'cacak', patterns: ['čačak', 'cacak', 'ovčar', 'ovcar'] },
  { town: 'kraljevo', patterns: ['kraljevo', 'studenica', 'žiča', 'zica'] },
  { town: 'pirot', patterns: ['pirot', 'stara planina'] },
  { town: 'sombor', patterns: ['sombor'] },
  { town: 'vrsac', patterns: ['vršac', 'vrsac'] },
  { town: 'zrenjanin', patterns: ['zrenjanin'] },
  { town: 'zasavica', patterns: ['zasavica', 'sremska mitrovica'] },
  // Montenegro municipalities & alpine hubs (for strict same-town nearby indoor matching)
  { town: 'perast', patterns: ['perast', 'ljuta'] },
  { town: 'kotor', patterns: ['kotor', 'san giovanni', 'dobrota'] },
  { town: 'tivat', patterns: ['tivat', 'porto montenegro', 'luštica', 'lustica'] },
  { town: 'petrovac', patterns: ['petrovac', 'reževići', 'rezevici', 'paštrovići', 'pastrovici'] },
  { town: 'budva', patterns: ['budva', 'sveti stefan', 'miločer', 'milocer'] },
  { town: 'njegusi', patterns: ['njeguši', 'njegusi'] },
  { town: 'cetinje', patterns: ['cetinje', 'lipa cave', 'lipa karst', 'lovćen', 'lovcen'] },
  { town: 'zabljak', patterns: ['žabljak', 'zabljak', 'durmitor', 'crno jezero', 'sedlo', 'đurđevića', 'djurdjevica'] },
  { town: 'kolasin', patterns: ['kolašin', 'kolasin', 'biogradska'] },
  { town: 'virpazar', patterns: ['virpazar', 'crmnica', 'rijeka crnojevića', 'rijeka crnojevica', 'pavlova strana'] },
  { town: 'podgorica', patterns: ['podgorica', 'šipčanik', 'sipcanik', 'ostrog', 'danilovgrad'] },
  { town: 'bar', patterns: ['stari bar', ', bar', 'bar coast', 'bar, montenegro'] },
  { town: 'ulcinj', patterns: ['ulcinj', 'ada bojana', 'valdanos', 'salina'] },
  // Croatia municipalities & island hubs (for strict same-town nearby indoor matching)
  { town: 'dubrovnik', patterns: ['dubrovnik', 'lokrum', 'lovrijenac', 'stradun'] },
  { town: 'ston', patterns: ['mali ston', 'veliki ston', 'stonske', ' ston ', ' ston,', ', ston'] },
  { town: 'peljesac', patterns: ['pelješac', 'peljesac', 'dingač', 'dingac', 'potomje'] },
  { town: 'korcula', patterns: ['korčula', 'korcula', 'moreška', 'moreska'] },
  { town: 'trogir', patterns: ['trogir'] },
  { town: 'hvar', patterns: ['hvar', 'pakleni'] },
  { town: 'brac', patterns: ['brač', 'brac', 'pučišća', 'pucisca', 'škrip', 'skrip'] },
  { town: 'vis', patterns: ['stiniva', 'otok vis', 'vis island', ', vis'] },
  { town: 'split', patterns: ['split', 'diocletian', 'dioklecijan', 'peristyle', 'peristil'] },
  { town: 'rovinj', patterns: ['rovinj', 'batana', 'euphemia', 'eufemija'] },
  { town: 'brijuni', patterns: ['brijuni', 'fažana', 'fazana'] },
  { town: 'pula', patterns: ['pula', 'sergii', 'sergijevaca'] },
  { town: 'motovun', patterns: ['motovun'] },
  { town: 'groznjan', patterns: ['grožnjan', 'groznjan'] },
  { town: 'samobor', patterns: ['samobor', 'plešivica', 'plesivica'] },
  { town: 'trakoscan', patterns: ['trakošćan', 'trakoscan', 'zagorje'] },
  { town: 'varazdin', patterns: ['varaždin', 'varazdin'] },
  { town: 'zagreb', patterns: ['zagreb', 'gornji grad', 'dolac', 'ban jelačić', 'ban jelacic'] },
  { town: 'volosko', patterns: ['volosko'] },
  { town: 'opatija', patterns: ['opatija', 'lungomare', 'angiolina'] },
  { town: 'krk', patterns: ['vrbnik', 'krk'] },
  { town: 'losinj', patterns: ['lošinj', 'losinj', 'apoxyomenos', 'apoksiomen'] },
  { town: 'ucka', patterns: ['učka', 'ucka', 'vojak'] },
  { town: 'plitvice', patterns: ['plitvice', 'plitvička', 'plitvicka'] },
  { town: 'kornati', patterns: ['kornati', 'murter'] },
  { town: 'sibenik', patterns: ['šibenik', 'sibenik'] },
  { town: 'pag', patterns: ['otok pag', 'pag island', 'paški', 'paski', ', pag'] },
  { town: 'zadar', patterns: ['zadar', 'sea organ', 'morske orgulje'] },
  {
    town: 'belgrade',
    patterns: [
      'belgrade', 'beograd', 'new belgrade', 'novi beograd', 'zemun', 'dorćol', 'dorcol',
      'vračar', 'vracar', 'savamala', 'stari grad', 'kalemegdan', 'beton hala', 'skadarlija',
      'ada ciganlija', 'ušće', 'usce', 'dedinje', 'senjak', 'palilula', 'zvezdara', 'voždovac',
      'vozdovac', 'čukarica', 'cukarica', 'surčin', 'surcin', 'expo 2027', 'kosančićev', 'kosancicev',
      'karađorđeva', 'karadjordjeva', 'knez mihailova', 'sava riverfront', 'silosi',
    ],
  },
];

/**
 * Extracts a normalized Serbian town/city identifier from a recommendation's location/title.
 * Returns null if no specific municipality is recognized.
 */
export function extractNormalizedTown(rec: Partial<Recommendation> | null | undefined): string | null {
  if (!rec) return null;
  const text = ` ${rec.location || ''} ${rec.title || ''} `.toLowerCase();
  for (const entry of TOWN_MATCHERS) {
    if (entry.patterns.some((p) => text.includes(p))) {
      return entry.town;
    }
  }
  return null;
}

/**
 * Realistic urban/suburban drive time in minutes for a road-calibrated distance (km).
 * Uses ~36 km/h urban average + 2 min departure/traffic buffer (so <= 15 min drive ≈ <= 7.8 km road).
 */
export function estimateNearbyDriveMinutes(roadKm: number): number {
  if (!Number.isFinite(roadKm) || roadKm <= 0) return 0;
  return Math.max(2, Math.round((roadKm / 36) * 60 + 2));
}

/**
 * Evaluates whether a candidate recommendation is strictly "Nearby" to a source recommendation:
 *  - Valid non-zero coordinates on both sides
 *  - Road-calibrated drive time strictly <= NEARBY_MAX_DRIVE_MINUTES (15 min)
 *  - Never crosses into a different recognized town/municipality (e.g. Belgrade != Kovačica)
 */
export function isStrictlyNearbyDestination(
  sourceRec: Partial<Recommendation>,
  candidateRec: Partial<Recommendation>,
  maxDriveMinutes: number = NEARBY_MAX_DRIVE_MINUTES
): { nearby: boolean; roadKm: number; driveMinutes: number; walkingMinutes: number | null } {
  const sCoords = sourceRec.coordinates;
  const cCoords = candidateRec.coordinates;
  if (
    !sCoords ||
    !cCoords ||
    typeof sCoords.lat !== 'number' ||
    typeof sCoords.lng !== 'number' ||
    typeof cCoords.lat !== 'number' ||
    typeof cCoords.lng !== 'number' ||
    (sCoords.lat === 0 && sCoords.lng === 0) ||
    (cCoords.lat === 0 && cCoords.lng === 0)
  ) {
    return { nearby: false, roadKm: 999, driveMinutes: 999, walkingMinutes: null };
  }

  const { roadKm } = calculateRoadDistanceKm(sCoords.lat, sCoords.lng, cCoords.lat, cCoords.lng);
  const driveMinutes = estimateNearbyDriveMinutes(roadKm);
  const walkingMinutes = roadKm <= 1.5 ? Math.max(2, Math.round((roadKm / 4.6) * 60)) : null;

  if (driveMinutes > maxDriveMinutes) {
    return { nearby: false, roadKm, driveMinutes, walkingMinutes };
  }

  const sourceTown = extractNormalizedTown(sourceRec);
  const candidateTown = extractNormalizedTown(candidateRec);
  if (sourceTown && candidateTown && sourceTown !== candidateTown) {
    return { nearby: false, roadKm, driveMinutes, walkingMinutes };
  }

  return { nearby: true, roadKm, driveMinutes, walkingMinutes };
}

/**
 * Deterministically selects up to `limit` curated indoor alternatives strictly within
 * 15 minutes drive and in the same town/city, ranked by proximity and category variety.
 */
export function selectIndoorAlternatives(
  currentRec: Partial<Recommendation>,
  allRecommendations: Recommendation[],
  limit: number = 3
): IndoorAlternativeOption[] {
  if (!Array.isArray(allRecommendations) || allRecommendations.length === 0) return [];

  const currentIsMedical = String(currentRec.category || '').toLowerCase().includes('medical');

  const indoorCandidates = allRecommendations
    .filter((rec) => {
      if (!rec || rec.id === currentRec.id || isOutdoorRecommendation(rec)) return false;
      const recIsMedical = String(rec.category || '').toLowerCase().includes('medical');
      // Avoid suggesting medical/dental clinics as rainy-day alternatives for leisure outings
      if (recIsMedical && !currentIsMedical) return false;
      return true;
    })
    .map((rec) => {
      const check = isStrictlyNearbyDestination(currentRec, rec, NEARBY_MAX_DRIVE_MINUTES);
      return {
        recommendation: rec,
        nearby: check.nearby,
        roadKm: check.roadKm,
        driveMinutes: check.driveMinutes,
        walkingMinutes: check.walkingMinutes,
        primaryCategory: String(rec.category || '').split(',')[0].trim().toLowerCase(),
      };
    })
    .filter((cand) => cand.nearby)
    .sort((a, b) => a.driveMinutes - b.driveMinutes || a.roadKm - b.roadKm);

  if (indoorCandidates.length === 0) return [];

  // Pick diverse indoor categories first — strictly from the verified <=15 min nearby pool
  const selected: IndoorAlternativeOption[] = [];
  const usedCats = new Set<string>();

  for (const cand of indoorCandidates) {
    if (selected.length >= limit) break;
    if (!usedCats.has(cand.primaryCategory)) {
      usedCats.add(cand.primaryCategory);
      selected.push({
        recommendation: cand.recommendation,
        distanceKm: cand.roadKm,
        driveMinutes: cand.driveMinutes,
        walkingMinutes: cand.walkingMinutes,
      });
    }
  }

  // Fill remaining slots with closest remaining verified nearby indoor options
  if (selected.length < limit) {
    const selectedIds = new Set(selected.map((s) => s.recommendation.id));
    for (const cand of indoorCandidates) {
      if (selected.length >= limit) break;
      if (!selectedIds.has(cand.recommendation.id)) {
        selected.push({
          recommendation: cand.recommendation,
          distanceKm: cand.roadKm,
          driveMinutes: cand.driveMinutes,
          walkingMinutes: cand.walkingMinutes,
        });
      }
    }
  }

  return selected;
}

/**
 * Convenience loader that fetches weather (+ river discharge if water activity)
 * and evaluates the full advisory in one call. Fails silently to null on offline/error.
 */
export async function loadRecommendationWeatherAdvisory(
  recommendation: Partial<Recommendation>,
  options?: {
    targetDate?: string | null;
    language?: string;
    lowSignalMode?: boolean;
    countryId?: string | null;
  }
): Promise<EvaluatedWeatherAdvisory | null> {
  const coords =
    recommendation.coordinates &&
    typeof recommendation.coordinates.lat === 'number' &&
    typeof recommendation.coordinates.lng === 'number' &&
    recommendation.coordinates.lat !== 0
      ? recommendation.coordinates
      : locationService.getActiveOrigin().coords;

  const isWater = isWaterActivityRecommendation(recommendation);

  const [weather, river] = await Promise.all([
    fetchWeatherForecast(coords.lat, coords.lng, { lowSignalMode: options?.lowSignalMode }),
    isWater
      ? fetchRiverDischargeForecast(coords.lat, coords.lng, { lowSignalMode: options?.lowSignalMode })
      : Promise.resolve(null),
  ]);

  if (!weather) return null;

  return evaluateWeatherAdvisory(recommendation, weather, {
    river,
    targetDate: options?.targetDate,
    language: options?.language || 'en',
    countryId: options?.countryId,
  });
}

/** Internal test helpers for deterministic unit tests without external network dependency. */
export function __setWeatherFetcherForTests(fetcher: FetchLike | null): void {
  activeFetcher = fetcher;
}

export function __clearWeatherCacheForTests(): void {
  memoryWeatherCache.clear();
  memoryRiverCache.clear();
  inflightWeather.clear();
  inflightRiver.clear();
}
