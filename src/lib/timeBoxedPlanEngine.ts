/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Recommendation } from '../types';
import type { CountryId } from '../config/countries';
import { calculateRoadDistanceKm, calculateTaxiFare, locationService } from './locationService';
import { scoreRecommendation } from './recommendationEngine';
import {
  getRecommendationSeasonalProfile,
  isOutdoorRecommendation,
  isRecommendationInSeason,
} from './weatherAdvisoryService';
import { getDestinationNowParts } from './plannerDates';
import {
  type HubAvailabilityConfig,
  type JourneyOriginContext,
  type PersistedJourneyOriginMeta,
  getGenericStartingAreaLabel,
  isHubIdActive,
  isSensitiveMedicalLocationLabel,
  isSensitiveMedicalRecommendation,
  resolveCanonicalHub,
  sanitizeOriginForPartnerPrefill,
  sanitizeOriginForPersistence,
} from './journeyOrigin';
import {
  type BudgetMode,
  type BudgetStatus,
  type OutingBudgetEvaluation,
  type ParsedCost,
  evaluateOutingBudget,
  parseCost,
  toLegacySpendEur,
} from './costParser';

export type { BudgetMode, BudgetStatus, OutingBudgetEvaluation, ParsedCost };

export type PlanTimeWindowHours = 2 | 4 | 6 | 8;
export type SerbiaStartHubId = 'new_belgrade' | 'expo_2027' | 'city_center' | 'zemun';
export type MontenegroStartHubId =
  | 'kotor_old_town'
  | 'budva_riviera'
  | 'tivat_porto'
  | 'podgorica_hub'
  | 'zabljak_durmitor'
  | 'ulcinj_bar';
export type CroatiaStartHubId =
  | 'dubrovnik_old_town'
  | 'split_riva'
  | 'rovinj_harbour'
  | 'zagreb_ban_jelacic'
  | 'opatija_lungomare'
  | 'zadar_peninsula';
export type HungaryStartHubId =
  | 'budapest_deak'
  | 'balaton_tihany_hub'
  | 'tokaj_square'
  | 'eger_dobo_square'
  | 'pecs_szechenyi'
  | 'gyor_baroque_center';
export type PlanStartHubId =
  | SerbiaStartHubId
  | MontenegroStartHubId
  | CroatiaStartHubId
  | HungaryStartHubId
  | 'live_gps';
export type PlanMobilityMode = 'no_car' | 'with_car';

export interface StartHubOption {
  id: PlanStartHubId;
  countryId?: CountryId;
  coords: { lat: number; lng: number };
  labels: Record<string, string>;
}

export const PLAN_START_HUBS: Record<Exclude<PlanStartHubId, 'live_gps'>, StartHubOption> = {
  new_belgrade: {
    id: 'new_belgrade',
    countryId: 'serbia',
    coords: { lat: 44.8125, lng: 20.4139 }, // Ušće / Sava Center / New Belgrade business hub
    labels: {
      en: 'New Belgrade',
      sr: 'Novi Beograd',
      hu: 'Újbelgrád',
      es: 'Nuevo Belgrado',
      de: 'Neu-Belgrad',
      ru: 'Новый Белград',
      zh: '新贝尔格莱德',
    },
  },
  expo_2027: {
    id: 'expo_2027',
    countryId: 'serbia',
    coords: { lat: 44.7176, lng: 20.2794 }, // EXPO 2027 Belgrade Complex (Surčin)
    labels: {
      en: 'EXPO 2027',
      sr: 'EXPO 2027',
      hu: 'EXPO 2027',
      es: 'EXPO 2027',
      de: 'EXPO 2027',
      ru: 'ЭКСПО 2027',
      zh: 'EXPO 2027 园区',
    },
  },
  city_center: {
    id: 'city_center',
    countryId: 'serbia',
    coords: { lat: 44.8154, lng: 20.4607 }, // Republic Square
    labels: {
      en: 'City Center',
      sr: 'Centar grada',
      hu: 'Belváros',
      es: 'Centro',
      de: 'Stadtzentrum',
      ru: 'Центр города',
      zh: '市中心',
    },
  },
  zemun: {
    id: 'zemun',
    countryId: 'serbia',
    coords: { lat: 44.8415, lng: 20.4136 }, // Zemun Old Quarter
    labels: {
      en: 'Zemun',
      sr: 'Zemun',
      hu: 'Zimony',
      es: 'Zemun',
      de: 'Zemun',
      ru: 'Земун',
      zh: '泽蒙老城',
    },
  },
  kotor_old_town: {
    id: 'kotor_old_town',
    countryId: 'montenegro',
    coords: { lat: 42.4247, lng: 18.7712 }, // Kotor Sea Gate / Old Town
    labels: {
      en: 'Kotor Old Town',
      sr: 'Stari grad Kotor',
      hu: 'Kotori óváros',
      es: 'Casco Antiguo de Kotor',
      de: 'Altstadt Kotor',
      ru: 'Старый город Котор',
      zh: '科托尔古城',
    },
  },
  budva_riviera: {
    id: 'budva_riviera',
    countryId: 'montenegro',
    coords: { lat: 42.2864, lng: 18.8400 }, // Budva Old Town & Marina
    labels: {
      en: 'Budva Riviera',
      sr: 'Budvanska rivijera',
      hu: 'Budvai riviéra',
      es: 'Riviera de Budva',
      de: 'Riviera von Budva',
      ru: 'Будванская ривьера',
      zh: '布德瓦海岸',
    },
  },
  tivat_porto: {
    id: 'tivat_porto',
    countryId: 'montenegro',
    coords: { lat: 42.4352, lng: 18.6961 }, // Tivat & Porto Montenegro
    labels: {
      en: 'Tivat & Porto Montenegro',
      sr: 'Tivat i Porto Montenegro',
      hu: 'Tivat és Porto Montenegro',
      es: 'Tivat y Porto Montenegro',
      de: 'Tivat & Porto Montenegro',
      ru: 'Тиват и Порто Монтенегро',
      zh: '蒂瓦特与黑山港',
    },
  },
  podgorica_hub: {
    id: 'podgorica_hub',
    countryId: 'montenegro',
    coords: { lat: 42.4411, lng: 19.2636 }, // Podgorica City Centre & Skadar Gateway
    labels: {
      en: 'Podgorica & Skadar',
      sr: 'Podgorica i Skadar',
      hu: 'Podgorica és Shkodrai-tó',
      es: 'Podgorica y Skadar',
      de: 'Podgorica & Skadar',
      ru: 'Подгорица и Скадар',
      zh: '波德戈里察与斯库台湖',
    },
  },
  zabljak_durmitor: {
    id: 'zabljak_durmitor',
    countryId: 'montenegro',
    coords: { lat: 43.1542, lng: 19.1233 }, // Žabljak / Durmitor Alpine Hub
    labels: {
      en: 'Žabljak & Durmitor',
      sr: 'Žabljak i Durmitor',
      hu: 'Žabljak és Durmitor',
      es: 'Žabljak y Durmitor',
      de: 'Žabljak & Durmitor',
      ru: 'Жабляк и Дурмитор',
      zh: '扎布利亚克与杜米托尔',
    },
  },
  ulcinj_bar: {
    id: 'ulcinj_bar',
    countryId: 'montenegro',
    coords: { lat: 41.9294, lng: 19.2244 }, // Ulcinj Old Town & Bar Southern Coast
    labels: {
      en: 'Ulcinj & Bar Coast',
      sr: 'Ulcinj i Bar',
      hu: 'Ulcinj és Bar partvidék',
      es: 'Costa de Ulcinj y Bar',
      de: 'Küste von Ulcinj & Bar',
      ru: 'Побережье Улциня и Бара',
      zh: '乌尔齐尼与巴尔海岸',
    },
  },
  dubrovnik_old_town: {
    id: 'dubrovnik_old_town',
    countryId: 'croatia',
    coords: { lat: 42.6412, lng: 18.1072 }, // Pile Gate / Stradun, Dubrovnik Old Town
    labels: {
      en: 'Dubrovnik Old Town',
      sr: 'Stari grad Dubrovnik',
      hu: 'Dubrovniki óváros',
      es: 'Casco Antiguo de Dubrovnik',
      de: 'Altstadt Dubrovnik',
      ru: 'Старый город Дубровник',
      zh: '杜布罗夫尼克古城',
    },
  },
  split_riva: {
    id: 'split_riva',
    countryId: 'croatia',
    coords: { lat: 43.5081, lng: 16.4402 }, // Split Riva & Diocletian's Palace
    labels: {
      en: 'Split & Diocletian’s Palace',
      sr: 'Split i Riva',
      hu: 'Split és Diocletianus-palota',
      es: 'Split y Palacio de Diocleciano',
      de: 'Split & Diokletianpalast',
      ru: 'Сплит и дворец Диоклетиана',
      zh: '斯普利特与戴克里先宫',
    },
  },
  rovinj_harbour: {
    id: 'rovinj_harbour',
    countryId: 'croatia',
    coords: { lat: 45.0812, lng: 13.6387 }, // Rovinj Harbour & Istria Gateway
    labels: {
      en: 'Rovinj & Istria',
      sr: 'Rovinj i Istra',
      hu: 'Rovinj és Isztria',
      es: 'Rovinj e Istria',
      de: 'Rovinj & Istrien',
      ru: 'Ровинь и Истрия',
      zh: '罗维尼与伊斯特拉',
    },
  },
  zagreb_ban_jelacic: {
    id: 'zagreb_ban_jelacic',
    countryId: 'croatia',
    coords: { lat: 45.8131, lng: 15.9773 }, // Ban Jelačić Square, Zagreb
    labels: {
      en: 'Zagreb City Centre',
      sr: 'Zagreb — Trg bana Jelačića',
      hu: 'Zágráb belvárosa',
      es: 'Centro de Zagreb',
      de: 'Zentrum Zagreb',
      ru: 'Центр Загреба',
      zh: '萨格勒布市中心',
    },
  },
  opatija_lungomare: {
    id: 'opatija_lungomare',
    countryId: 'croatia',
    coords: { lat: 45.3376, lng: 14.3052 }, // Opatija Lungomare & Kvarner Bay
    labels: {
      en: 'Opatija & Kvarner Bay',
      sr: 'Opatija i Kvarner',
      hu: 'Abbázia és Kvarner-öböl',
      es: 'Opatija y Bahía de Kvarner',
      de: 'Opatija & Kvarner Bucht',
      ru: 'Опатия и залив Кварнер',
      zh: '奥帕蒂亚与克瓦内尔湾',
    },
  },
  zadar_peninsula: {
    id: 'zadar_peninsula',
    countryId: 'croatia',
    coords: { lat: 44.1157, lng: 15.2248 }, // Zadar Old Peninsula & Roman Forum
    labels: {
      en: 'Zadar & Plitvice Gateway',
      sr: 'Zadar i Poluotok',
      hu: 'Zára és Plitvice kapuja',
      es: 'Zadar y Puerta a Plitvice',
      de: 'Zadar & Tor zu Plitvice',
      ru: 'Задар и ворота Плитвиц',
      zh: '扎达尔与十六湖门户',
    },
  },
  budapest_deak: {
    id: 'budapest_deak',
    countryId: 'hungary',
    coords: { lat: 47.4979, lng: 19.0540 }, // Deák Ferenc tér, Central Budapest
    labels: {
      en: 'Budapest City Centre',
      sr: 'Budimpešta — Deák tér',
      hu: 'Budapest belvárosa',
      es: 'Centro de Budapest',
      de: 'Zentrum Budapest',
      ru: 'Центр Будапешта',
      zh: '布达佩斯市中心',
    },
  },
  balaton_tihany_hub: {
    id: 'balaton_tihany_hub',
    countryId: 'hungary',
    coords: { lat: 46.9136, lng: 17.8892 }, // Tihany Peninsula & Lake Balaton North Shore
    labels: {
      en: 'Tihany & Lake Balaton',
      sr: 'Tihanj i Balaton',
      hu: 'Tihany és Balaton',
      es: 'Tihany y Lago Balatón',
      de: 'Tihany & Balaton',
      ru: 'Тихань и озеро Балатон',
      zh: '蒂豪尼与巴拉顿湖',
    },
  },
  tokaj_square: {
    id: 'tokaj_square',
    countryId: 'hungary',
    coords: { lat: 48.1225, lng: 21.4094 }, // Tokaj Town Square & Bodrog Confluence
    labels: {
      en: 'Tokaj Wine Country',
      sr: 'Tokaj — vinska regija',
      hu: 'Tokaji borvidék',
      es: 'Tokaj y Zemplén',
      de: 'Weinregion Tokaj',
      ru: 'Токай и Земплен',
      zh: '托卡伊酒乡',
    },
  },
  eger_dobo_square: {
    id: 'eger_dobo_square',
    countryId: 'hungary',
    coords: { lat: 47.9025, lng: 20.3772 }, // Dobó István tér, Eger
    labels: {
      en: 'Eger & Bükk Hills',
      sr: 'Eger i planine Bik',
      hu: 'Eger és a Bükk',
      es: 'Eger y Montes Bükk',
      de: 'Eger & Bükk-Gebirge',
      ru: 'Эгер и горы Бюкк',
      zh: '埃格尔与比克山',
    },
  },
  pecs_szechenyi: {
    id: 'pecs_szechenyi',
    countryId: 'hungary',
    coords: { lat: 46.0764, lng: 18.2280 }, // Széchenyi tér, Pécs
    labels: {
      en: 'Pécs & Villány South',
      sr: 'Pečuj i Vilanj',
      hu: 'Pécs és Villány',
      es: 'Pécs y Villány',
      de: 'Pécs & Villány',
      ru: 'Печ и Виллань',
      zh: '佩奇与维拉尼',
    },
  },
  gyor_baroque_center: {
    id: 'gyor_baroque_center',
    countryId: 'hungary',
    coords: { lat: 47.6875, lng: 17.6344 }, // Széchenyi tér, Győr & Pannonhalma Gateway
    labels: {
      en: 'Győr & Pannonhalma',
      sr: 'Đer i Panonhalma',
      hu: 'Győr és Pannonhalma',
      es: 'Győr y Pannonhalma',
      de: 'Győr & Pannonhalma',
      ru: 'Дьёр и Паннонхальма',
      zh: '杰尔与潘诺恩哈尔马',
    },
  },
};

export function getDefaultStartHubForCountry(
  countryId: CountryId = 'serbia',
  hubAvailability?: HubAvailabilityConfig | readonly string[]
): Exclude<PlanStartHubId, 'live_gps'> {
  const candidates = getPlanStartHubsForCountry(countryId, hubAvailability);
  if (candidates.length > 0 && candidates[0].id !== 'live_gps') {
    return candidates[0].id as Exclude<PlanStartHubId, 'live_gps'>;
  }
  if (countryId === 'montenegro') return 'podgorica_hub';
  if (countryId === 'croatia') return 'zagreb_ban_jelacic';
  if (countryId === 'hungary') return 'budapest_deak';
  return 'new_belgrade';
}

export function getPlanStartHubsForCountry(
  countryId: CountryId = 'serbia',
  hubAvailability?: HubAvailabilityConfig | readonly string[]
): StartHubOption[] {
  const allForCountry: StartHubOption[] =
    countryId === 'montenegro'
      ? [
          PLAN_START_HUBS.podgorica_hub,
          PLAN_START_HUBS.kotor_old_town,
          PLAN_START_HUBS.budva_riviera,
          PLAN_START_HUBS.tivat_porto,
          PLAN_START_HUBS.zabljak_durmitor,
          PLAN_START_HUBS.ulcinj_bar,
        ]
      : countryId === 'croatia'
        ? [
            PLAN_START_HUBS.zagreb_ban_jelacic,
            PLAN_START_HUBS.dubrovnik_old_town,
            PLAN_START_HUBS.split_riva,
            PLAN_START_HUBS.rovinj_harbour,
            PLAN_START_HUBS.opatija_lungomare,
            PLAN_START_HUBS.zadar_peninsula,
          ]
        : countryId === 'hungary'
          ? [
              PLAN_START_HUBS.budapest_deak,
              PLAN_START_HUBS.balaton_tihany_hub,
              PLAN_START_HUBS.tokaj_square,
              PLAN_START_HUBS.eger_dobo_square,
              PLAN_START_HUBS.pecs_szechenyi,
              PLAN_START_HUBS.gyor_baroque_center,
            ]
          : [
              PLAN_START_HUBS.new_belgrade,
              PLAN_START_HUBS.expo_2027,
              PLAN_START_HUBS.city_center,
              PLAN_START_HUBS.zemun,
            ];

  const active = allForCountry.filter((hub) => isHubIdActive(hub.id, hubAvailability));
  return active.length > 0 ? active : allForCountry;
}

export interface TimeBoxedPlanRequest {
  countryId?: CountryId;
  hours: PlanTimeWindowHours;
  startHubId: PlanStartHubId;
  mobility: PlanMobilityMode;
  language: string;
  orbitX?: number;
  orbitY?: number;
  hasAppliedMoodOrbit?: boolean;
  budget?: number;
  budgetMode?: BudgetMode;
  selectedCategories?: string[];
  currentWeather?: 'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy';
  targetMonth?: number; // 1..12 calendar month for seasonal mountain & indoor/outdoor suitability
  customOrigin?: { coords: { lat: number; lng: number }; label: string };
  recoveryPace?: 'gentle_calm' | 'indoor_uv_safe';
  hubAvailability?: HubAvailabilityConfig;
}

export interface OutingSpendBreakdownLines {
  totalLine: string | null;
  venueLine: string | null;
  transportLine: string | null;
  disclosureLine: string | null;
}

export interface CuratedTimeBoxedPlanLeg {
  stopId: string;
  legKind: 'departure' | 'previous_stop';
  originLabel: string;
  roadKm: number;
  mins: number;
  mode: 'walk' | 'taxi' | 'car';
  taxiEur: number;
}

export interface CuratedTimeBoxedPlan {
  id: string;
  editorialTitle: string;
  stops: Recommendation[];
  totalMinutes: number;
  totalTimeLabel: string;
  compactTimeLabel: string;
  outboundMinutes: number;
  returnMinutes: number;
  travelAndReturnSummary: string;
  compactTravelSummary: string;
  estimatedSpendLabel: string | null;
  compactSpendLabel: string | null;
  spendIncludesNote: string | null;
  budgetStatus?: BudgetStatus | null;
  budgetStatusLabel?: string | null;
  budgetEvaluation?: OutingBudgetEvaluation;
  spendBreakdownLines?: OutingSpendBreakdownLines;
  advanceConfirmationNote: string | null;
  materialNotice: string | null;
  beforeYouGoNote: string | null;
  moodOrbitEnhanced: boolean;
  startHubLabel: string;
  /** Transient runtime journey origin context (never persisted directly when sensitive/GPS) */
  originContext?: JourneyOriginContext;
  /** Allowlist-sanitized metadata safe for optional storage on saved idemo_schedule items */
  persistedOriginMeta?: PersistedJourneyOriginMeta;
  /** Consecutive leg breakdown: stop 1 from departure origin, stop 2 from stop 1 */
  legSummaries?: CuratedTimeBoxedPlanLeg[];
  /** Return leg back to the original departure location */
  returnLegSummary?: {
    destinationLabel: string;
    roadKm: number;
    mins: number;
    mode: 'walk' | 'taxi' | 'car';
    taxiEur: number;
  };
  tailorDraft: {
    primaryRecId: string;
    pickupPlace: string;
    transportMode: 'partner_pickup' | 'own_car';
    notes: string;
  };
}

function getLang(language: string): string {
  const l = String(language || 'en').toLowerCase();
  return ['en', 'sr', 'hu', 'es', 'de', 'ru', 'zh'].includes(l) ? l : 'en';
}

export function getStartHubOrigin(
  startHubId: PlanStartHubId,
  language: string,
  countryId: CountryId = 'serbia',
  hubAvailability?: HubAvailabilityConfig | readonly string[]
): { coords: { lat: number; lng: number }; label: string; resolvedHubId: PlanStartHubId; isLiveGps: boolean } {
  const lang = getLang(language);
  const defaultHubId = getDefaultStartHubForCountry(countryId, hubAvailability);
  if (startHubId === 'live_gps') {
    const active = locationService.getActiveOrigin(countryId);
    if (active.isLiveGps) {
      return {
        coords: active.coords,
        label: active.labels[lang] || active.labelEn,
        resolvedHubId: 'live_gps',
        isLiveGps: true,
      };
    }
  }
  const activeHubs = getPlanStartHubsForCountry(countryId, hubAvailability);
  const canonicalRequested = resolveCanonicalHub(startHubId, countryId)?.canonicalId || startHubId;
  const matchedActive =
    startHubId === 'live_gps'
      ? null
      : activeHubs.find((h) => h.id === startHubId || h.id === canonicalRequested) || null;
  const hub =
    matchedActive ||
    PLAN_START_HUBS[defaultHubId] ||
    activeHubs[0] ||
    PLAN_START_HUBS.new_belgrade;
  return {
    coords: hub.coords,
    label: hub.labels[lang] || hub.labels.en,
    resolvedHubId: hub.id,
    isLiveGps: false,
  };
}

/**
 * Deterministically parses a recommendation's realistic visit duration in minutes.
 */
export function parseVisitDurationMinutes(rec: Partial<Recommendation>): number {
  if (typeof rec.recommendedVisitDuration === 'number' && rec.recommendedVisitDuration >= 20) {
    return Math.min(360, Math.round(rec.recommendedVisitDuration));
  }

  const raw = String(rec.duration || '').toLowerCase();
  if (raw.includes('full day') || raw.includes('ceo dan') || raw.includes('celodnev')) {
    return 300;
  }
  if (raw.includes('half day') || raw.includes('pola dana')) {
    return 180;
  }

  // Match ranges like "2-3 hours" or "1.5–2h" or "45 min"
  const hourRange = raw.match(/(\d+(?:\.\d+)?)\s*[-–to]+\s*(\d+(?:\.\d+)?)\s*(h|hr|hour|sat)/);
  if (hourRange) {
    const low = parseFloat(hourRange[1]);
    const high = parseFloat(hourRange[2]);
    if (Number.isFinite(low) && Number.isFinite(high)) {
      return Math.round(((low + high) / 2) * 60);
    }
  }

  const singleHour = raw.match(/(\d+(?:\.\d+)?)\s*(h|hr|hour|sat)/);
  if (singleHour) {
    const h = parseFloat(singleHour[1]);
    if (Number.isFinite(h) && h > 0) {
      return Math.min(360, Math.max(45, Math.round(h * 60)));
    }
  }

  const minsMatch = raw.match(/(\d+)\s*(min|m\b)/);
  if (minsMatch) {
    const m = parseInt(minsMatch[1], 10);
    if (Number.isFinite(m) && m >= 20) return Math.min(300, m);
  }

  const cat = String(rec.category || '').toLowerCase();
  if (cat.includes('gastronomy')) return 95;
  if (cat.includes('wellbeing') || cat.includes('medical')) return 110;
  if (cat.includes('history')) return 85;
  if (cat.includes('nature')) return 120;
  return 90;
}

/**
 * Parses numeric EUR spend range from a recommendation's real `estimatedCost` field.
 * Delegates to the single authoritative parser in `src/lib/costParser.ts`.
 * Returns null if no reliable numeric figure exists (never fabricates spend).
 */
export function parseEstimatedSpendEur(
  rawCost: string | undefined | null
): { min: number; max: number; isFree: boolean } | null {
  return toLegacySpendEur(parseCost(rawCost));
}

interface ConfirmationClassification {
  materialNotice: string | null;
  beforeYouGoNote: string | null;
  legacyNote: string | null;
}

/**
 * Classifies advance-booking requirements vs. ordinary visitor advice using strict
 * word-boundary patterns (preventing substring false positives like "space" -> "spa"
 * or "wine list" -> "winery").
 */
export function classifyAdvanceGuidance(
  stops: Recommendation[],
  language: string
): ConfirmationClassification {
  const lang = getLang(language);
  const titleAndCat = stops
    .map((s) => `${s.category || ''} ${s.title || ''}`)
    .join(' ')
    .toLowerCase();
  const fullText = stops
    .map((s) => `${s.category || ''} ${s.title || ''} ${s.shortDescription || ''}`)
    .join(' ')
    .toLowerCase();

  const needsSpaOrMedical =
    /\b(spa|wellbeing|thermal|medical|dental|clinic|massage|hammam|regenerative)\b/.test(titleAndCat) ||
    /\b(spa\s+slot|thermal\s+bath|medical\s+appointment)\b/.test(fullText);

  const needsHostOrBoat =
    /\b(boat|cruise|kayak|rafting|distillery|winery|pottery|artisan|atelier|workshop|private\s+tour)\b/.test(titleAndCat);

  const needsTable =
    /\b(gastronomy|fine\s+dining|restaurant|kafana|salon|bistro|rakia\s+bar|cucina|terasa|terrace|tasting)\b/.test(titleAndCat);

  const shortMaterial: Record<'spa' | 'host', Record<string, string>> = {
    spa: {
      en: 'Advance booking required',
      sr: 'Potrebna rezervacija termina unapred',
      hu: 'Előzetes foglalás szükséges',
      es: 'Se requiere reserva previa',
      de: 'Vorherige Buchung erforderlich',
      ru: 'Требуется предварительная запись',
      zh: '需提前预约时段',
    },
    host: {
      en: 'Advance confirmation required',
      sr: 'Potrebna potvrda unapred',
      hu: 'Előzetes egyeztetés szükséges',
      es: 'Se requiere confirmación previa',
      de: 'Vorherige Bestätigung erforderlich',
      ru: 'Требуется предварительное подтверждение',
      zh: '需提前确认时段',
    },
  };

  const fullGuidance: Record<'spa' | 'host' | 'table', Record<string, string>> = {
    spa: {
      en: 'Advance slot confirmation recommended for spa / wellness entry.',
      sr: 'Preporučena je potvrda termina unapred za spa / wellness.',
      hu: 'A spa- és wellnessbelépéshez előzetes időpont-egyeztetés ajánlott.',
      es: 'Se recomienda confirmar horario previo para spa / bienestar.',
      de: 'Vorherige Terminbestätigung für Spa / Wellness empfohlen.',
      ru: 'Рекомендуется заранее подтвердить время для спа / велнеса.',
      zh: '建议提前确认水疗或康养预约时段。',
    },
    host: {
      en: 'Advance confirmation with the local host, winery, or boat operator.',
      sr: 'Potrebna potvrda unapred sa lokalnim domaćinom, vinarijom ili vodičem.',
      hu: 'Előzetes visszaigazolás ajánlott a helyi vendéglátóval, borászattal vagy hajóssal.',
      es: 'Confirmación previa con el anfitrión local, bodega o barco.',
      de: 'Vorabbestätigung beim lokalen Gastgeber, Weingut oder Bootsanbieter.',
      ru: 'Заранее подтвердите визит с местным гидом, винодельней или лодкой.',
      zh: '请提前与当地向导、酒庄或游船运营方确认时段。',
    },
    table: {
      en: 'Table reservation recommended',
      sr: 'Preporučena rezervacija stola',
      hu: 'Asztalfoglalás ajánlott',
      es: 'Se recomienda reservar mesa',
      de: 'Tischreservierung empfohlen',
      ru: 'Рекомендуется бронь столика',
      zh: '建议提前预订餐位',
    },
  };

  if (needsSpaOrMedical) {
    return {
      materialNotice: shortMaterial.spa[lang] || shortMaterial.spa.en,
      beforeYouGoNote: fullGuidance.spa[lang] || fullGuidance.spa.en,
      legacyNote: fullGuidance.spa[lang] || fullGuidance.spa.en,
    };
  }
  if (needsHostOrBoat) {
    return {
      materialNotice: shortMaterial.host[lang] || shortMaterial.host.en,
      beforeYouGoNote: fullGuidance.host[lang] || fullGuidance.host.en,
      legacyNote: fullGuidance.host[lang] || fullGuidance.host.en,
    };
  }
  if (needsTable) {
    return {
      materialNotice: null,
      beforeYouGoNote: fullGuidance.table[lang] || fullGuidance.table.en,
      legacyNote: fullGuidance.table[lang] || fullGuidance.table.en,
    };
  }

  // Ordinary non-blocking timing advice from editorial data when available
  const firstBestTime = stops
    .map((s) => {
      const translated = (s as any)?.translations?.[lang]?.bestTimeToVisit;
      if (typeof translated === 'string' && translated.trim()) return translated.trim();
      if (lang === 'sr' && typeof s.bestTimeToVisitSr === 'string' && s.bestTimeToVisitSr.trim()) {
        return s.bestTimeToVisitSr.trim();
      }
      return typeof s.bestTimeToVisitEn === 'string' ? s.bestTimeToVisitEn.trim() : '';
    })
    .find((v) => v.length > 0 && v.length <= 72);

  return {
    materialNotice: null,
    beforeYouGoNote: firstBestTime || null,
    legacyNote: null,
  };
}

/**
 * Detects whether a stop genuinely benefits from advance confirmation (table, spa slot,
 * private host, boat/guided tour). Returns localized concise note or null.
 */
export function detectAdvanceConfirmation(
  stops: Recommendation[],
  language: string
): string | null {
  return classifyAdvanceGuidance(stops, language).legacyNote;
}

function estimateLegMinutes(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  mobility: PlanMobilityMode,
  countryId: CountryId = 'serbia'
): { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number } {
  const { roadKm } = calculateRoadDistanceKm(from.lat, from.lng, to.lat, to.lng);
  if (roadKm <= 1.5) {
    return {
      roadKm,
      mins: Math.max(5, Math.round((roadKm / 4.6) * 60)),
      mode: 'walk',
      taxiEur: 0,
    };
  }
  const isAdriaticMountain = countryId === 'montenegro' || countryId === 'croatia';
  const avgSpeed = isAdriaticMountain
    ? roadKm > 45
      ? 58
      : 36
    : roadKm > 35
      ? 76
      : 34;
  const mins = Math.max(8, Math.round((roadKm / avgSpeed) * 60));
  const taxi =
    mobility === 'no_car'
      ? calculateTaxiFare(roadKm, countryId).eurNum
      : 0;
  return {
    roadKm,
    mins,
    mode: mobility === 'no_car' ? 'taxi' : 'car',
    taxiEur: taxi,
  };
}

function formatTotalDuration(totalMinutes: number, language: string): string {
  const lang = getLang(language);
  const rounded = Math.round(totalMinutes / 15) * 15;
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;

  if (lang === 'zh') {
    if (hours > 0 && mins > 0) return `约 ${hours}小时${mins}分`;
    if (hours > 0) return `约 ${hours}小时`;
    return `约 ${mins}分钟`;
  }
  if (lang === 'ru') {
    if (hours > 0 && mins > 0) return `~${hours} ч ${mins} мин`;
    if (hours > 0) return `~${hours} ч`;
    return `~${mins} мин`;
  }
  if (lang === 'de') {
    if (hours > 0 && mins > 0) return `~${hours} Std. ${mins} Min.`;
    if (hours > 0) return `~${hours} Std.`;
    return `~${mins} Min.`;
  }
  if (lang === 'hu') {
    if (hours > 0 && mins > 0) return `~${hours} ó ${mins} p`;
    if (hours > 0) return `~${hours} óra`;
    return `~${mins} perc`;
  }
  if (hours > 0 && mins > 0) return `~${hours}h ${mins}m`;
  if (hours > 0) return `~${hours}h`;
  return `~${mins}m`;
}

function formatCompactDuration(totalMinutes: number, language: string): string {
  const lang = getLang(language);
  const rounded = Math.round(totalMinutes / 15) * 15;
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;

  if (lang === 'zh') {
    if (hours > 0 && mins > 0) return `${hours}小时${mins}分`;
    if (hours > 0) return `${hours}小时`;
    return `${mins}分钟`;
  }
  if (lang === 'ru') {
    if (hours > 0 && mins > 0) return `${hours} ч ${mins} мин`;
    if (hours > 0) return `${hours} ч`;
    return `${mins} мин`;
  }
  if (lang === 'de') {
    if (hours > 0 && mins > 0) return `${hours} Std. ${mins} Min.`;
    if (hours > 0) return `${hours} Std.`;
    return `${mins} Min.`;
  }
  if (lang === 'hu') {
    if (hours > 0 && mins > 0) return `${hours} ó ${mins} p`;
    if (hours > 0) return `${hours} óra`;
    return `${mins} perc`;
  }
  if (lang === 'sr') {
    if (hours > 0 && mins > 0) return `${hours} h ${mins} min`;
    if (hours > 0) return `${hours} h`;
    return `${mins} min`;
  }
  if (lang === 'es') {
    if (hours > 0 && mins > 0) return `${hours} h ${mins} min`;
    if (hours > 0) return `${hours} h`;
    return `${mins} min`;
  }
  if (hours > 0 && mins > 0) return `${hours} hr ${mins} min`;
  if (hours > 0) return `${hours} hr`;
  return `${mins} min`;
}

function getLocalizedStopName(rec: Recommendation, language: string): string {
  const lang = getLang(language);
  const translated = (rec as any)?.translations?.[lang]?.title;
  if (typeof translated === 'string' && translated.trim()) return translated.trim();
  if (lang === 'sr' && (rec as any).titleSr) return String((rec as any).titleSr).trim();
  return String(rec.title || '').trim();
}

interface StopEditorialPhrase {
  match: RegExp;
  paired: Record<string, string>;
  solo: Record<string, string>;
}

const STOP_EDITORIAL_PHRASES: StopEditorialPhrase[] = [
  {
    match: /rakia\s+bar/i,
    paired: {
      en: 'Rakija',
      sr: 'Rakija',
      hu: 'Rakija',
      es: 'Rakija',
      de: 'Rakija',
      ru: 'Ракия',
      zh: '拉基亚品鉴',
    },
    solo: {
      en: 'Artisan rakija tasting',
      sr: 'Degustacija domaće rakije',
      hu: 'Kézműves rakijakóstoló',
      es: 'Cata de rakija artesanal',
      de: 'Handwerkliche Rakija-Verkostung',
      ru: 'Дегустация сербской ракии',
      zh: '手工拉基亚品鉴',
    },
  },
  {
    match: /princess\s+ljubica|konak\s+kneginje\s+ljubice/i,
    paired: {
      en: 'a royal residence',
      sr: 'knežev konak',
      hu: 'fejedelmi konak',
      es: 'una residencia real',
      de: 'eine Fürstenresidenz',
      ru: 'княжеский конак',
      zh: '王室官邸',
    },
    solo: {
      en: 'Inside Princess Ljubica’s Residence',
      sr: 'Konak kneginje Ljubice',
      hu: 'Ljubica hercegné palotája',
      es: 'La residencia de la princesa Ljubica',
      de: 'Residenz der Fürstin Ljubica',
      ru: 'Конак княгини Любицы',
      zh: '柳比察王妃官邸',
    },
  },
  {
    match: /salon\s+1905/i,
    paired: {
      en: 'Savamala fine dining',
      sr: 'večera u Savamali',
      hu: 'szavamalai fine dining',
      es: 'alta cocina en Savamala',
      de: 'Fine Dining in Savamala',
      ru: 'ужин в Савамале',
      zh: '萨瓦马拉精致餐饮',
    },
    solo: {
      en: 'Fine dining at Salon 1905',
      sr: 'Gastronomija u Salonu 1905',
      hu: 'Fine dining a Salon 1905 étteremben',
      es: 'Alta cocina en Salon 1905',
      de: 'Fine Dining im Salon 1905',
      ru: 'Высокая кухня в Salon 1905',
      zh: 'Salon 1905 精致餐饮',
    },
  },
  {
    match: /museum\s+of\s+contemporary\s+art|muzej\s+savremene\s+umetnosti/i,
    paired: {
      en: 'modern art at Ušće',
      sr: 'savremena umetnost na Ušću',
      hu: 'kortárs művészet az Ušćén',
      es: 'arte moderno en Ušće',
      de: 'moderne Kunst am Ušće',
      ru: 'современное искусство на Ушче',
      zh: '乌什切现代艺术',
    },
    solo: {
      en: 'Contemporary art at Ušće',
      sr: 'Savremena umetnost na Ušću',
      hu: 'Kortárs művészet az Ušćén',
      es: 'Arte contemporáneo en Ušće',
      de: 'Zeitgenössische Kunst am Ušće',
      ru: 'Современное искусство на Ушче',
      zh: '乌什切当代艺术馆',
    },
  },
  {
    match: /neboj[šs]a\s+tower|kula\s+neboj/i,
    paired: {
      en: 'the riverfront tower',
      sr: 'Kula Nebojša',
      hu: 'a folyóparti Nebojša-torony',
      es: 'la torre junto al río',
      de: 'der Nebojša-Turm',
      ru: 'башня Небойша',
      zh: '内博伊沙古塔',
    },
    solo: {
      en: 'History inside Nebojša Tower',
      sr: 'Istorija u Kuli Nebojša',
      hu: 'Történelem a Nebojša-toronyban',
      es: 'Historia en la Torre Nebojša',
      de: 'Geschichte im Nebojša-Turm',
      ru: 'История в башне Небойша',
      zh: '内博伊沙古塔探史',
    },
  },
  {
    match: /nikola\s+tesla/i,
    paired: {
      en: 'Tesla’s legacy',
      sr: 'Teslino nasleđe',
      hu: 'Tesla öröksége',
      es: 'el legado de Tesla',
      de: 'Teslas Erbe',
      ru: 'наследие Теслы',
      zh: '特斯拉传奇',
    },
    solo: {
      en: 'Inside the Nikola Tesla Museum',
      sr: 'Muzej Nikole Tesle',
      hu: 'A Nikola Tesla Múzeum',
      es: 'Museo Nikola Tesla',
      de: 'Im Nikola-Tesla-Museum',
      ru: 'Музей Николы Теслы',
      zh: '尼古拉·特斯拉博物馆',
    },
  },
  {
    match: /saint\s+sava|svetog\s+save/i,
    paired: {
      en: 'Saint Sava’s dome',
      sr: 'Hram Svetog Save',
      hu: 'a Szent Száva-székesegyház',
      es: 'la cúpula de San Sava',
      de: 'der Dom des Hl. Sava',
      ru: 'Храм Святого Саввы',
      zh: '圣萨瓦大教堂',
    },
    solo: {
      en: 'Temple of Saint Sava',
      sr: 'Hram Svetog Save',
      hu: 'Szent Száva-székesegyház',
      es: 'Templo de San Sava',
      de: 'Dom des Heiligen Sava',
      ru: 'Храм Святого Саввы',
      zh: '圣萨瓦大教堂',
    },
  },
  {
    match: /tri\s+[šs]e[šs]ira/i,
    paired: {
      en: 'bohemian Skadarlija',
      sr: 'boemska Skadarlija',
      hu: 'a bohém Skadarlija',
      es: 'la bohemia Skadarlija',
      de: 'das Künstlerviertel Skadarlija',
      ru: 'богемная Скадарлия',
      zh: '斯卡达利亚老街餐馆',
    },
    solo: {
      en: 'Bohemian dining in Skadarlija',
      sr: 'Boemsko veče u Tri Šešira',
      hu: 'Bohém vacsora a Skadarliján',
      es: 'Mesa bohemia en Skadarlija',
      de: 'Böhmische Küche in Skadarlija',
      ru: 'Богемный ужин в Скадарлии',
      zh: '斯卡达利亚波西米亚晚宴',
    },
  },
  {
    match: /ambar\s+restaurant|\bambar\b/i,
    paired: {
      en: 'Balkan tapas at Beton Hala',
      sr: 'balkanski ukusi u Beton Hali',
      hu: 'balkáni ízek a Beton Halában',
      es: 'tapas balcánicas en Beton Hala',
      de: 'Balkan-Tapas in der Beton Hala',
      ru: 'балканская кухня в Бетон Хале',
      zh: '混凝土大厅巴尔干小食',
    },
    solo: {
      en: 'Balkan tapas at Beton Hala',
      sr: 'Balkanski ukusi u Ambaru',
      hu: 'Balkáni ízek a Beton Halában',
      es: 'Tapas balcánicas en Beton Hala',
      de: 'Balkan-Tapas in der Beton Hala',
      ru: 'Балканский ужин в Ambar',
      zh: 'Ambar 巴尔干风味餐桌',
    },
  },
  {
    match: /comunale/i,
    paired: {
      en: 'riverfront Italian dining',
      sr: 'italijanska trpeza na Savi',
      hu: 'olasz vacsora a Száva-parton',
      es: 'cocina italiana frente al Sava',
      de: 'italienische Küche am Fluss',
      ru: 'итальянская кухня у Савы',
      zh: '萨瓦河畔意式餐桌',
    },
    solo: {
      en: 'Italian dining at Beton Hala',
      sr: 'Comunale u Beton Hali',
      hu: 'Olasz vacsora a Beton Halában',
      es: 'Cocina italiana en Beton Hala',
      de: 'Italienisch essen in der Beton Hala',
      ru: 'Итальянский ужин в Comunale',
      zh: 'Comunale 河畔意式料理',
    },
  },
  {
    match: /homa\s+restaurant|\bhoma\b/i,
    paired: {
      en: 'Dorćol tasting menu',
      sr: 'degustacioni meni na Dorćolu',
      hu: 'dorćoli kóstolómenü',
      es: 'menú degustación en Dorćol',
      de: 'Degustationsmenü in Dorćol',
      ru: 'дегустационный ужин в Дорчоле',
      zh: '多尔乔尔品鉴菜单',
    },
    solo: {
      en: 'Modern Serbian dining at Homa',
      sr: 'Moderna gastronomija u Homi',
      hu: 'Modern szerb konyha a Homában',
      es: 'Cocina serbia moderna en Homa',
      de: 'Moderne serbische Küche im Homa',
      ru: 'Современная кухня в Homa',
      zh: 'Homa 现代塞尔维亚料理',
    },
  },
  {
    match: /architecture\s+of\s+yugoslav|modernist\s+architecture/i,
    paired: {
      en: 'Yugoslav modernism',
      sr: 'jugoslovenski modernizam',
      hu: 'jugoszláv modernizmus',
      es: 'modernismo yugoslavo',
      de: 'jugoslawische Moderne',
      ru: 'югославский модернизм',
      zh: '南斯拉夫现代主义建筑',
    },
    solo: {
      en: 'Modernist Belgrade on foot',
      sr: 'Modernistički Beograd peške',
      hu: 'Modernista Belgrád gyalog',
      es: 'Belgrado modernista a pie',
      de: 'Das modernistische Belgrad zu Fuß',
      ru: 'Модернистский Белград пешком',
      zh: '徒步探访现代主义贝尔格莱德',
    },
  },
  {
    match: /silosi\s+belgrade/i,
    paired: {
      en: 'Danube art silos',
      sr: 'umetnički silosi na Dunavu',
      hu: 'dunai művészeti silók',
      es: 'los silos culturales del Danubio',
      de: 'die Kunstsilos an der Donau',
      ru: 'арт-силосы на Дунае',
      zh: '多瑙河艺术筒仓',
    },
    solo: {
      en: 'Art & river air at Silosi',
      sr: 'Umetnost i reka u Silosima',
      hu: 'Művészet és Duna-part a Silosiban',
      es: 'Arte junto al río en Silosi',
      de: 'Kunst am Fluss in den Silosi',
      ru: 'Искусство у реки в Silosi',
      zh: '多瑙河 Silosi 艺术空间',
    },
  },
  {
    match: /belgrade\s+fortress|kalemegdan/i,
    paired: {
      en: 'Belgrade Fortress',
      sr: 'Beogradska tvrđava',
      hu: 'a belgrádi vár',
      es: 'la Fortaleza de Belgrado',
      de: 'die Festung von Belgrad',
      ru: 'Белградская крепость',
      zh: '贝尔格莱德要塞',
    },
    solo: {
      en: 'Belgrade Fortress & confluence views',
      sr: 'Beogradska tvrđava i pogled na ušće',
      hu: 'Belgrádi vár és panoráma a torkolatra',
      es: 'Fortaleza de Belgrado y el río',
      de: 'Festung Belgrad & Flussblick',
      ru: 'Белградская крепость и слияние рек',
      zh: '贝尔格莱德要塞与两河交汇',
    },
  },
  {
    match: /thermal\s+spa|wellbeing\s+sanctuary/i,
    paired: {
      en: 'a thermal spa pause',
      sr: 'termalni spa predah',
      hu: 'termálfürdős pihenő',
      es: 'una pausa termal',
      de: 'eine Thermal-Auszeit',
      ru: 'термальный спа-отдых',
      zh: '温泉水疗静谧时光',
    },
    solo: {
      en: 'A quiet thermal spa pause',
      sr: 'Miran termalni spa predah',
      hu: 'Nyugodt termálfürdős kikapcsolódás',
      es: 'Una pausa termal serena',
      de: 'Eine ruhige Thermal-Auszeit',
      ru: 'Спокойный термальный спа-отдых',
      zh: '静谧温泉水疗时光',
    },
  },
  {
    match: /zemun|gardo[šs]/i,
    paired: {
      en: 'Zemun by the Danube',
      sr: 'Zemun kraj Dunava',
      hu: 'Zimony a Duna partján',
      es: 'Zemun junto al Danubio',
      de: 'Zemun an der Donau',
      ru: 'Земун у Дуная',
      zh: '多瑙河畔泽蒙老城',
    },
    solo: {
      en: 'Old Zemun & the Danube quay',
      sr: 'Stari Zemun i dunavski kej',
      hu: 'Ó-Zimony és a Duna-part',
      es: 'El viejo Zemun y el Danubio',
      de: 'Alt-Zemun & Donauufer',
      ru: 'Старый Земун и набережная Дуная',
      zh: '泽蒙老城与多瑙河畔',
    },
  },
  {
    match: /waterfront\s+clubbing|hype\s+belgrade/i,
    paired: {
      en: 'Sava riverfront nightlife',
      sr: 'noćni život na Savi',
      hu: 'száva-parti éjszakai élet',
      es: 'noche junto al río Sava',
      de: 'Nachtleben am Sava-Ufer',
      ru: 'ночная жизнь у Савы',
      zh: '萨瓦河畔夜生活',
    },
    solo: {
      en: 'After-hours on the Sava',
      sr: 'Veče na savskoj obali',
      hu: 'Esti program a Száva partján',
      es: 'Noche junto al Sava',
      de: 'Abendkultur am Sava-Ufer',
      ru: 'Вечер на набережной Савы',
      zh: '萨瓦河畔夜晚时光',
    },
  },
  {
    match: /bajrakli\s+mosque/i,
    paired: {
      en: 'historic Dorćol',
      sr: 'istorijski Dorćol',
      hu: 'a történelmi Dorćol',
      es: 'el Dorćol histórico',
      de: 'das historische Dorćol',
      ru: 'исторический Дорчол',
      zh: '历史街区多尔乔尔',
    },
    solo: {
      en: 'Ottoman heritage in Dorćol',
      sr: 'Bajrakli džamija na Dorćolu',
      hu: 'Oszmán örökség Dorćolban',
      es: 'Patrimonio otomano en Dorćol',
      de: 'Osmanisches Erbe in Dorćol',
      ru: 'Историческая мечеть в Дорчоле',
      zh: '多尔乔尔巴伊拉克利清真寺',
    },
  },
  {
    match: /kayak/i,
    paired: {
      en: 'kayaking the confluence',
      sr: 'kajak pod tvrđavom',
      hu: 'kajakozás a vár alatt',
      es: 'kayak bajo la fortaleza',
      de: 'Kajakfahren am Zusammenfluss',
      ru: 'каякинг у крепости',
      zh: '要塞下的河面皮划艇',
    },
    solo: {
      en: 'Sunset kayaking beneath the fortress',
      sr: 'Kajak u zalazak sunca pod tvrđavom',
      hu: 'Naplementés kajakozás a vár alatt',
      es: 'Kayak al atardecer bajo la fortaleza',
      de: 'Sonnenuntergangs-Kajak unter der Festung',
      ru: 'Каякинг на закате у крепости',
      zh: '要塞日落皮划艇',
    },
  },
  {
    match: /ada\s+ciganlija/i,
    paired: {
      en: 'Ada Ciganlija lakeside',
      sr: 'šetnja kraj Ade Ciganlije',
      hu: 'az Ada Ciganlija partja',
      es: 'la orilla de Ada Ciganlija',
      de: 'das Seeufer von Ada Ciganlija',
      ru: 'озеро Ада Циганлия',
      zh: '阿达湖畔悠闲时光',
    },
    solo: {
      en: 'Lakeside hours at Ada Ciganlija',
      sr: 'Opuštanje na Adi Ciganliji',
      hu: 'Vízparti órák az Ada Ciganliján',
      es: 'Horas junto al lago en Ada Ciganlija',
      de: 'Stunden am See von Ada Ciganlija',
      ru: 'Отдых у воды на Аде Циганлии',
      zh: '阿达湖畔慢时光',
    },
  },
];

const MONTENEGRO_STOP_EDITORIAL_PHRASES: StopEditorialPhrase[] = [
  {
    match: /perast|our\s+lady\s+of\s+the\s+rocks|gospa\s+od\s+[šs]krpjela/i,
    paired: {
      en: 'Perast & the baroque bay',
      sr: 'Perast i Gospa od Škrpjela',
      hu: 'Perast és a barokk öböl',
      es: 'Perast y la bahía barroca',
      de: 'Perast & die Barockbucht',
      ru: 'Пераст и барочная бухта',
      zh: '佩拉斯特与巴洛克海湾',
    },
    solo: {
      en: 'Baroque waterfront in Perast',
      sr: 'Barokna obala Perasta',
      hu: 'Barokk tengerpart Perastban',
      es: 'Frente barroco de Perast',
      de: 'Barockes Ufer in Perast',
      ru: 'Барочная набережная Пераста',
      zh: '佩拉斯特巴洛克海岸时光',
    },
  },
  {
    match: /kotor\s+old\s+town|san\s+giovanni|st\.\s*john|ladder\s+of\s+kotor/i,
    paired: {
      en: 'Kotor ramparts & Old Town',
      sr: 'kotorske zidine i Stari grad',
      hu: 'Kotor várfalai és óvárosa',
      es: 'murallas y casco antiguo de Kotor',
      de: 'Festungsmauern & Altstadt Kotor',
      ru: 'крепостные стены Котора',
      zh: '科托尔古城与城墙',
    },
    solo: {
      en: 'Venetian stone & heights of Kotor',
      sr: 'Venecijanski kamen i visine Kotora',
      hu: 'Velencei kövek és Kotor magasai',
      es: 'Piedra veneciana y alturas de Kotor',
      de: 'Venezianischer Stein über Kotor',
      ru: 'Венецианский камень Котора',
      zh: '科托尔威尼斯古城与全景',
    },
  },
  {
    match: /lov[ćc]en|njego[šs]|serpentine/i,
    paired: {
      en: 'the Lovćen mountain crest',
      sr: 'vrh Lovćena i serpentine',
      hu: 'a Lovćen hegytetője',
      es: 'la cresta alpina de Lovćen',
      de: 'die Höhen des Lovćen',
      ru: 'вершина горы Ловчен',
      zh: '洛夫琴山巅观景',
    },
    solo: {
      en: 'Above the bay on Mount Lovćen',
      sr: 'Iznad zaliva na Lovćenu',
      hu: 'Az öböl felett a Lovćen-hegyen',
      es: 'Sobre la bahía en el Monte Lovćen',
      de: 'Über der Bucht am Berg Lovćen',
      ru: 'Над заливом на горе Ловчен',
      zh: '登临洛夫琴山俯瞰海湾',
    },
  },
  {
    match: /cetinje|njegu[šs]i/i,
    paired: {
      en: 'royal Cetinje & highland heritage',
      sr: 'kraljevsko Cetinje i Njeguši',
      hu: 'a királyi Cetinje és hegyi hagyományok',
      es: 'Cetinje real y tradición de montaña',
      de: 'königliches Cetinje & Bergtradition',
      ru: 'королевский Цетине и Негуши',
      zh: '采蒂涅王室遗韵与高地风味',
    },
    solo: {
      en: 'Montenegro’s old royal capital',
      sr: 'Stara prijestonica Cetinje',
      hu: 'Montenegró régi királyi fővárosa',
      es: 'La antigua capital real de Montenegro',
      de: 'Montenegros alte Königsstadt',
      ru: 'Старая королевская столица Цетине',
      zh: '黑山古王都采蒂涅漫游',
    },
  },
  {
    match: /sveti\s+stefan|milo[čc]er|pr[žz]no/i,
    paired: {
      en: 'pine coves of Sveti Stefan',
      sr: 'borove uvale Svetog Stefana',
      hu: 'Sveti Stefan fenyős öblei',
      es: 'calas de pinos en Sveti Stefan',
      de: 'Pinienbuchten von Sveti Stefan',
      ru: 'сосновые бухты Свети-Стефана',
      zh: '圣斯特凡松林海湾',
    },
    solo: {
      en: 'Coastal pines & Sveti Stefan',
      sr: 'Primorski borovi i Sveti Stefan',
      hu: 'Part menti fenyvesek és Sveti Stefan',
      es: 'Pinos costeros y Sveti Stefan',
      de: 'Küstenpinien & Sveti Stefan',
      ru: 'Прибрежные сосны и Свети-Стефан',
      zh: '圣斯特凡海岸松林漫步',
    },
  },
  {
    match: /budva|mogren|petrovac/i,
    paired: {
      en: 'Budva Old Town & Adriatic coves',
      sr: 'Stari grad Budva i uvale',
      hu: 'Budva óvárosa és adriai öblei',
      es: 'Budva antigua y calas del Adriático',
      de: 'Altstadt Budva & Adriabuchten',
      ru: 'Старый город Будвы и бухты',
      zh: '布德瓦古城与海湾',
    },
    solo: {
      en: 'Adriatic stone & coves of Budva',
      sr: 'Jadranski kamen i uvale Budve',
      hu: 'Adriai kövek és Budva öblei',
      es: 'Piedra adriática y calas de Budva',
      de: 'Adriastein & Buchten von Budva',
      ru: 'Адриатический камень Будвы',
      zh: '布德瓦古城与海岸时光',
    },
  },
  {
    match: /skadar|virpazar|rijeka\s+crnojevi[ćc]a|pavlova\s+strana/i,
    paired: {
      en: 'Skadar Lake water-lily channels',
      sr: 'lokvanji i kanali Skadarskog jezera',
      hu: 'a Shkodrai-tó tavirózsás csatornái',
      es: 'canales de nenúfares en el lago Skadar',
      de: 'Seerosenkanäle des Skutarisees',
      ru: 'каналы Скадарского озера',
      zh: '斯库台湖睡莲水道',
    },
    solo: {
      en: 'Quiet waters of Lake Skadar',
      sr: 'Mirne vode Skadarskog jezera',
      hu: 'A Shkodrai-tó csendes vizei',
      es: 'Aguas serenas del lago Skadar',
      de: 'Stille Wasser des Skutarisees',
      ru: 'Тихие воды Скадарского озера',
      zh: '斯库台湖静谧水乡之旅',
    },
  },
  {
    match: /black\s+lake|crno\s+jezero|durmitor|bobotov|sedlo/i,
    paired: {
      en: 'glacial pines of Durmitor',
      sr: 'glečerski borovi Durmitora',
      hu: 'a Durmitor gleccsertavai és fenyvesei',
      es: 'pinos glaciares de Durmitor',
      de: 'Gletscherkiefern im Durmitor',
      ru: 'ледниковые озёра Дурмитора',
      zh: '杜米托尔冰川林海',
    },
    solo: {
      en: 'Alpine stillness at Durmitor',
      sr: 'Planinski mir Durmitora',
      hu: 'Alpesi csend a Durmitorban',
      es: 'Quietud alpina en Durmitor',
      de: 'Alpine Stille im Durmitor',
      ru: 'Альпийская тишина Дурмитора',
      zh: '杜米托尔高山秘境',
    },
  },
  {
    match: /tara\s+canyon|[đd]ur[đd]evi[ćc]a|biogradska/i,
    paired: {
      en: 'Tara Canyon & emerald gorges',
      sr: 'kanjon Tare i smaragdne rijeke',
      hu: 'a Tara-kanyon és smaragdzöld szurdokok',
      es: 'cañón del Tara y aguas esmeralda',
      de: 'Tara-Schlucht & Smaragdflüsse',
      ru: 'каньон Тары и изумрудные воды',
      zh: '塔拉峡谷与翡翠河谷',
    },
    solo: {
      en: 'High over the Tara River Gorge',
      sr: 'Iznad kanjona rijeke Tare',
      hu: 'Magasan a Tara-kanyon felett',
      es: 'Sobre el cañón del río Tara',
      de: 'Hoch über der Tara-Schlucht',
      ru: 'Над каньоном реки Тара',
      zh: '俯瞰塔拉河大峡谷',
    },
  },
  {
    match: /ulcinj|ada\s+bojana|valdanos|stari\s+bar|olive\s+tree/i,
    paired: {
      en: 'southern olive groves & Adriatic sands',
      sr: 'južni maslinjaci i obala',
      hu: 'déli olajfaligetek és az Adria partja',
      es: 'olivares del sur y costa adriática',
      de: 'südliche Olivenhaine & Adriaküste',
      ru: 'южные оливковые рощи и побережье',
      zh: '南部橄榄林与亚得里亚海岸',
    },
    solo: {
      en: 'Ancient olives & southern coast',
      sr: 'Drevne masline i južna obala',
      hu: 'Ősi olajfák és a déli partvidék',
      es: 'Olivos milenarios y costa sur',
      de: 'Uralte Olivenbäume & Südküste',
      ru: 'Древние оливы и южный берег',
      zh: '千年古橄榄与南部海岸',
    },
  },
];

const CROATIA_STOP_EDITORIAL_PHRASES: Array<{
  match: RegExp;
  paired: Record<string, string>;
  solo: Record<string, string>;
}> = [
  {
    match: /dubrovnik|lovrijenac|lokrum/i,
    paired: {
      en: 'Dubrovnik stone ramparts & sea coves',
      sr: 'dubrovačke zidine i morske uvale',
      hu: 'Dubrovnik kőfalai és tengeri öblei',
      es: 'murallas de Dubrovnik y calas turquesa',
      de: 'Dubrovniks Stadtmauern & Buchten',
      ru: 'стены Дубровника и бирюзовые бухты',
      zh: '杜布罗夫尼克古城墙与碧蓝海湾',
    },
    solo: {
      en: 'Stone ramparts of Dubrovnik',
      sr: 'Kamene zidine Dubrovnika',
      hu: 'Dubrovnik kővárfalai',
      es: 'Murallas de piedra de Dubrovnik',
      de: 'Steinerne Mauern von Dubrovnik',
      ru: 'Каменные стены Дубровника',
      zh: '杜布罗夫尼克古城墙晨行',
    },
  },
  {
    match: /ston|pelje[šs]ac|dinga[čc]|kor[čc]ula/i,
    paired: {
      en: 'Pelješac vineyards & Mali Ston bay',
      sr: 'vinogradi Pelješca i zaljev Malog Stona',
      hu: 'a Pelješac szőlőhegyei és Mali Ston öble',
      es: 'viñedos de Pelješac y ostras de Ston',
      de: 'Pelješac-Weinberge & Bucht von Ston',
      ru: 'виноградники Пелешаца и бухта Стона',
      zh: '佩列沙茨酒庄与马利斯通海湾',
    },
    solo: {
      en: 'Oysters, salt & Pelješac wine country',
      sr: 'Kamenice, sol i vinogradi Pelješca',
      hu: 'Osztriga, sólepárlók és a Pelješac borvidék',
      es: 'Ostras, salinas y vinos de Pelješac',
      de: 'Austern, Salinen & Pelješac-Wein',
      ru: 'Устрицы, соль и вина Пелешаца',
      zh: '佩列沙茨海湾生蚝与佳酿之旅',
    },
  },
  {
    match: /diocletian|dioklecijan|split|trogir/i,
    paired: {
      en: 'Diocletian’s Roman stone & Dalmatian quays',
      sr: 'Dioklecijanov kamen i dalmatinska riva',
      hu: 'Diocletianus római kövei és dalmát kikötők',
      es: 'piedra romana en Split y muelles de Trogir',
      de: 'Diokletians Palast & dalmatinische Kais',
      ru: 'римские своды Сплита и набережные',
      zh: '戴克里先宫罗马石廊与达尔马提亚港湾',
    },
    solo: {
      en: 'Roman vaults & marble lanes of Split',
      sr: 'Rimski svodovi i kamene ulice Splita',
      hu: 'Római boltívek és Split kőutcái',
      es: 'Bóvedas romanas y piedra de Split',
      de: 'Römische Gewölbe & Gassen von Split',
      ru: 'Римские своды и улочки Сплита',
      zh: '斯普利特罗马拱廊与石巷漫步',
    },
  },
  {
    match: /hvar|pakleni|bra[čc]|pu[čc]i[šs][ćc]a|vis|stiniva/i,
    paired: {
      en: 'Dalmatian islands & turquoise coves',
      sr: 'dalmatinski otoci i tirkizne uvale',
      hu: 'dalmát szigetek és türkiz öblök',
      es: 'islas dálmatas y calas escondidas',
      de: 'dalmatinische Inseln & stille Buchten',
      ru: 'далматинские острова и тихие бухты',
      zh: '达尔马提亚群岛与秘境海湾',
    },
    solo: {
      en: 'Island stone & coves of central Dalmatia',
      sr: 'Otočni kamen i uvale srednje Dalmacije',
      hu: 'Közép-Dalmácia szigetei és öblei',
      es: 'Piedra isleña y calas de Dalmacia',
      de: 'Inselstein & Buchten Mitteldalmatiens',
      ru: 'Острова и бухты Средней Далмации',
      zh: '达尔马提亚海岛石村与海湾时光',
    },
  },
  {
    match: /rovinj|pula|motovun|gro[žz]njan|brijuni/i,
    paired: {
      en: 'Istrian hilltops, truffles & Adriatic bays',
      sr: 'istarski brežuljci, tartufi i uvale',
      hu: 'isztriai dombtetők, szarvasgomba és öblök',
      es: 'colinas de Istria, trufas y bahías',
      de: 'istrische Hügel, Trüffel & Küstenbuchten',
      ru: 'холмы Истрии, трюфели и бухты',
      zh: '伊斯特拉山城、松露与海岸',
    },
    solo: {
      en: 'Venetian harbours & hilltops of Istria',
      sr: 'Mletačke luke i brežuljci Istre',
      hu: 'Velencei kikötők és Isztria dombvárosai',
      es: 'Puertos venecianos y colinas de Istria',
      de: 'Venezianische Häfen & Hügel Istriens',
      ru: 'Венецианские гавани и холмы Истрии',
      zh: '伊斯特拉威尼斯渔港与山顶古镇',
    },
  },
  {
    match: /zagreb|dolac|trako[šs][ćc]an|samobor|ple[šs]ivica|vara[žz]din/i,
    paired: {
      en: 'Zagreb café rituals & baroque hills',
      sr: 'zagrebačke kavane i barokni brežuljci',
      hu: 'zágrábi kávéházak és barokk dombok',
      es: 'cafés de Zagreb y colinas barrocas',
      de: 'Zagreber Kaffeehäuser & Barockhügel',
      ru: 'кофейни Загреба и барочные холмы',
      zh: '萨格勒布咖啡馆与巴洛克山丘',
    },
    solo: {
      en: 'Upper Town lanes & Zagorje castles',
      sr: 'Gornji grad, dvorci i vinogradi Zagorja',
      hu: 'Zágráb Felsővárosa és Zagorje kastélyai',
      es: 'Ciudad Alta de Zagreb y castillos verdes',
      de: 'Oberstadt Zagreb & Schlösser im Zagorje',
      ru: 'Верхний город Загреба и замки Загорья',
      zh: '萨格勒布上城与扎戈列城堡酒庄',
    },
  },
  {
    match: /opatija|volosko|vrbnik|krk|lo[šs]inj|u[čc]ka|vojak/i,
    paired: {
      en: 'Kvarner Lungomare & island wine cliffs',
      sr: 'kvarnerski Lungomare i otočni podrumi',
      hu: 'a kvarneri Lungomare és szigeti borpincék',
      es: 'paseo Lungomare y acantilados de Kvarner',
      de: 'Kvarner Lungomare & Inselweinkeller',
      ru: 'набережная Лунгомаре и скалы Кварнера',
      zh: '克瓦内尔海滨步道与海岛酒窖',
    },
    solo: {
      en: 'Seafront villas & pine islands of Kvarner',
      sr: 'Obalne vile i borovi otoci Kvarnera',
      hu: 'Tengerparti villák és a Kvarner fenyős szigetei',
      es: 'Villas costeras e islas de Kvarner',
      de: 'Küstenvillen & Kieferninseln im Kvarner',
      ru: 'Виллы Опатии и хвойные острова Кварнера',
      zh: '克瓦内尔海滨别墅与松林海岛',
    },
  },
  {
    match: /plitvice|plitvi[čc]k|zadar|kornati|[šs]ibenik|pag/i,
    paired: {
      en: 'Plitvice cascades & northern Dalmatia',
      sr: 'Plitvički slapovi i sjeverna Dalmacija',
      hu: 'a Plitvicei vízesések és Észak-Dalmácia',
      es: 'cascadas de Plitvice y Dalmacia norte',
      de: 'Plitvicer Wasserfälle & Norddalmatien',
      ru: 'водопады Плитвиц и Северная Далмация',
      zh: '十六湖瀑布与北达尔马提亚海岸',
    },
    solo: {
      en: 'Travertine waterfalls & Zadar sea light',
      sr: 'Sedreni slapovi i zadarski zalazak',
      hu: 'Mésztufa vízesések és zárai naplemente',
      es: 'Cascadas de travertino y costa de Zadar',
      de: 'Travertin-Wasserfälle & Zadar-Küste',
      ru: 'Травертиновые водопады и закат Задара',
      zh: '喀斯特瀑布与扎达尔海风琴日落',
    },
  },
];

const HUNGARY_STOP_EDITORIAL_PHRASES: Array<{
  match: RegExp;
  paired: Record<string, string>;
  solo: Record<string, string>;
}> = [
  {
    match: /budapest|castle|fisherman|sz[ée]chenyi|gell[ée]rt|parliament|szentendre|visegr[áa]d|esztergom|market hall/i,
    paired: {
      en: 'Buda bastions & Danube thermal rituals',
      sr: 'budimski bedemi i termalne banje Dunava',
      hu: 'a budai bástyák és dunai gyógyfürdők',
      es: 'bastiones de Buda y baños termales',
      de: 'Budaer Bastionen & Thermalbäder',
      ru: 'бастионы Буды и термальные купальни',
      zh: '布达城堡与多瑙河温泉浴场',
    },
    solo: {
      en: 'Danube skyline & grand thermal halls',
      sr: 'Panorama Dunava i carske termalne banje',
      hu: 'Dunai panoráma és történelmi gyógyfürdők',
      es: 'Panorámica del Danubio y termas históricas',
      de: 'Donaupanorama & historische Thermalbäder',
      ru: 'Панорама Дуная и исторические термы',
      zh: '多瑙河天际线与百年温泉礼堂',
    },
  },
  {
    match: /balaton|tihany|badacsony|h[ée]v[íi]z|keszthely|festetics/i,
    paired: {
      en: 'Balaton volcanic hills & lakeside abbeys',
      sr: 'vulkanska brda Balatona i obala Tihanja',
      hu: 'a Balaton tanúhegyei és vízparti apátságok',
      es: 'colinas volcánicas del Balatón y abadías',
      de: 'Vulkanhügel am Balaton & Tihany-Abtei',
      ru: 'вулканические холмы Балатона и Тихань',
      zh: '巴拉顿火山丘陵与湖畔修道院',
    },
    solo: {
      en: 'Tihany lavender ridges & Balaton wine terraces',
      sr: 'Polja lavande Tihanja i vinogradi Balatona',
      hu: 'Tihanyi levendulamezők és balatoni borteraszok',
      es: 'Lavanda de Tihany y terrazas del Balatón',
      de: 'Lavendel von Tihany & Balaton-Weinterrassen',
      ru: 'Лаванда Тихани и виноградники Балатона',
      zh: '蒂豪尼薰衣草半岛与巴拉顿酒庄',
    },
  },
  {
    match: /tokaj|m[áa]d|tarcal|bodrog|zempl[ée]n|s[áa]rospatak|hercegk[úu]t|aggtelek/i,
    paired: {
      en: 'Tokaj cellar labyrinths & Zemplén valleys',
      sr: 'tokajski podrumi i doline Zemplena',
      hu: 'tokaji pincelabirintusok és a Zemplén völgyei',
      es: 'bodegas de Tokaj y valles de Zemplén',
      de: 'Tokajer Kellerlabyrinthe & Zemplén-Täler',
      ru: 'погреба Токая и долины Земплена',
      zh: '托卡伊酒窖迷宫与泽姆普伦山谷',
    },
    solo: {
      en: 'Noble-rot Furmint cellars & volcanic slopes',
      sr: 'Podrumi tokajskog asua i vulkanske padine',
      hu: 'Tokaji aszúpincék és vulkáni dűlők',
      es: 'Bodegas de Aszú y laderas volcánicas',
      de: 'Aszú-Weinkeller & vulkanische Hänge',
      ru: 'Погреба токайского асу и вулканические склоны',
      zh: '托卡伊贵腐酒窖与火山坡葡萄园',
    },
  },
  {
    match: /eger|sz[ée]passzony|b[üu]kk|lillaf[üu]red|hortob[áa]gy|holl[óo]k[őo]/i,
    paired: {
      en: 'Eger baroque squares & Bükk forest valleys',
      sr: 'barokni trgovi Egera i šume Bika',
      hu: 'Eger barokk terei és a Bükk erdei völgyei',
      es: 'plazas barrocas de Eger y bosques de Bükk',
      de: 'Barockes Eger & Wälder des Bükk',
      ru: 'барочный Эгер и лесные долины Бюкка',
      zh: '埃格尔巴洛克古城与比克森林山谷',
    },
    solo: {
      en: 'Eger tuff cellars & Great Plain horizons',
      sr: 'Vinski podrumi Egera i prostranstva Hortobađa',
      hu: 'Egri tufapincék és az Alföld távlatai',
      es: 'Bodegas de toba de Eger y llanura de Hortobágy',
      de: 'Tuffsteinkeller von Eger & Weite der Puszta',
      ru: 'Туфовые погреба Эгера и степь Хортобадь',
      zh: '埃格尔凝灰岩酒窖与大平原风光',
    },
  },
  {
    match: /p[ée]cs|zsolnay|vill[áa]ny|mecsek|sikl[óo]s|hark[áa]ny/i,
    paired: {
      en: 'Pécs Zsolnay tiles & Villány red cellars',
      sr: 'pečujska Zsolnay keramika i podrumi Vilanja',
      hu: 'pécsi Zsolnay-kerámia és villányi vörösborpincék',
      es: 'cerámica Zsolnay de Pécs y bodegas de Villány',
      de: 'Zsolnay-Keramik in Pécs & Villányer Keller',
      ru: 'керамика Жолнаи в Пече и погреба Вилланя',
      zh: '佩奇乔尔瑙伊釉瓷与维拉尼红酒窖',
    },
    solo: {
      en: 'Mediterranean Pécs squares & Villány slopes',
      sr: 'Mediteranski trgovi Pečuja i padine Vilanja',
      hu: 'Mediterrán pécsi terek és villányi dűlők',
      es: 'Plazas mediterráneas de Pécs y viñas de Villány',
      de: 'Mediterranes Pécs & Weinberge von Villány',
      ru: 'Южный Печ и виноградники Вилланя',
      zh: '佩奇南欧风情广场与维拉尼酒坡',
    },
  },
  {
    match: /gy[őo]r|pannonhalma|sopron|fert[őo]|esterh[áa]zy|k[őo]szeg/i,
    paired: {
      en: 'Pannonhalma abbey hills & baroque Sopron',
      sr: 'opatija Panonhalma i barokni Šopron',
      hu: 'a pannonhalmi apátság és a barokk Sopron',
      es: 'abadía de Pannonhalma y Sopron barroco',
      de: 'Erzabtei Pannonhalma & barockes Sopron',
      ru: 'аббатство Паннонхальма и барочный Шопрон',
      zh: '潘诺恩哈尔马千年修道院与肖普朗古城',
    },
    solo: {
      en: 'Millennial Benedictine abbey & Esterházy palaces',
      sr: 'Milenijumska opatija i dvorac Esterhazi',
      hu: 'Ezeréves bencés főapátság és Esterházy-kastélyok',
      es: 'Abadía benedictina milenaria y palacio Esterházy',
      de: 'Tausendjährige Benediktinerabtei & Schloss Esterházy',
      ru: 'Тысячелетнее аббатство и дворец Эстерхази',
      zh: '千年本笃会修道院与埃斯特哈齐宫殿',
    },
  },
];

function cleanShortStopTitle(rec: Recommendation, language: string): string {
  const raw = getLocalizedStopName(rec, language);
  const withoutParens = raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const stripped = withoutParens
    .replace(/\s+Belgrade$/i, '')
    .replace(/^Belgrade\s+/i, '')
    .trim();
  const candidate = stripped.length >= 6 ? stripped : withoutParens;
  if (candidate.length <= 28) return candidate;
  const words = candidate.split(' ');
  return words.slice(0, 3).join(' ');
}

function capitalizeFirst(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function getStopEditorialPhrase(
  rec: Recommendation,
  language: string,
  mode: 'paired' | 'solo',
  countryId: CountryId = 'serbia'
): string {
  const lang = getLang(language);
  const combined = `${rec.title || ''} ${getLocalizedStopName(rec, language)}`;
  const isMontenegroRec =
    countryId === 'montenegro' || rec.countryCode === 'ME' || /^me-/i.test(String(rec.id || ''));
  const isCroatiaRec =
    countryId === 'croatia' || rec.countryCode === 'HR' || /^hr-/i.test(String(rec.id || ''));
  const isHungaryRec =
    countryId === 'hungary' || rec.countryCode === 'HU' || /^hu-/i.test(String(rec.id || ''));

  if (isMontenegroRec) {
    for (const entry of MONTENEGRO_STOP_EDITORIAL_PHRASES) {
      if (entry.match.test(combined)) {
        return entry[mode][lang] || entry[mode].en;
      }
    }
    return cleanShortStopTitle(rec, lang);
  }

  if (isCroatiaRec) {
    for (const entry of CROATIA_STOP_EDITORIAL_PHRASES) {
      if (entry.match.test(combined)) {
        return entry[mode][lang] || entry[mode].en;
      }
    }
    return cleanShortStopTitle(rec, lang);
  }

  if (isHungaryRec) {
    for (const entry of HUNGARY_STOP_EDITORIAL_PHRASES) {
      if (entry.match.test(combined)) {
        return entry[mode][lang] || entry[mode].en;
      }
    }
    return cleanShortStopTitle(rec, lang);
  }

  for (const entry of STOP_EDITORIAL_PHRASES) {
    if (entry.match.test(combined)) {
      return entry[mode][lang] || entry[mode].en;
    }
  }
  return cleanShortStopTitle(rec, lang);
}

/**
 * Generates a distinctive, non-generic editorial title directly grounded in the actual stops.
 * Example: [Rakia Bar Belgrade, Princess Ljubica's Residence] -> "Rakija & a royal residence".
 */
export function buildGroundedEditorialTitle(
  stops: Recommendation[],
  language: string,
  usedTitles?: Set<string>,
  countryId: CountryId = 'serbia'
): string {
  const lang = getLang(language);
  const connector =
    lang === 'zh'
      ? '与'
      : lang === 'sr'
        ? 'i'
        : lang === 'hu'
          ? 'és'
          : lang === 'es'
            ? 'y'
            : lang === 'ru'
              ? 'и'
              : '&';

  let title = '';
  if (stops.length >= 2) {
    const first = getStopEditorialPhrase(stops[0], lang, 'paired', countryId);
    const second = getStopEditorialPhrase(stops[1], lang, 'paired', countryId);
    if (first.toLowerCase() !== second.toLowerCase()) {
      title = lang === 'zh' ? `${first}${connector}${second}` : `${capitalizeFirst(first)} ${connector} ${second}`;
    } else {
      title = `${cleanShortStopTitle(stops[0], lang)} ${connector} ${cleanShortStopTitle(stops[1], lang)}`;
    }
  } else if (stops.length === 1) {
    title = capitalizeFirst(getStopEditorialPhrase(stops[0], lang, 'solo', countryId));
  }

  if (!title) {
    title = stops[0]
      ? getLocalizedStopName(stops[0], lang)
      : lang === 'hu'
        ? countryId === 'montenegro'
          ? 'Montenegrói kirándulás'
          : countryId === 'croatia'
            ? 'Horvátországi kirándulás'
            : countryId === 'hungary'
              ? 'Magyarországi kirándulás'
              : 'Szerbiai kirándulás'
        : countryId === 'montenegro'
          ? 'Montenegro Outing'
          : countryId === 'croatia'
            ? 'Croatia Outing'
            : countryId === 'hungary'
              ? 'Hungary Outing'
              : 'Serbia Outing';
  }

  // Guarantee uniqueness within the current plan list
  if (usedTitles && usedTitles.has(title.toLowerCase()) && stops[0]) {
    const fallbackName = cleanShortStopTitle(stops[0], lang);
    if (fallbackName && !usedTitles.has(fallbackName.toLowerCase())) {
      title = fallbackName;
    }
  }
  usedTitles?.add(title.toLowerCase());
  return title;
}

function buildTravelReturnSummary(
  outbound: { mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number },
  ret: { mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number },
  startHubLabel: string,
  mobility: PlanMobilityMode,
  language: string
): string {
  const lang = getLang(language);
  const avgMins = Math.round((outbound.mins + ret.mins) / 2);

  if (outbound.mode === 'walk' && ret.mode === 'walk') {
    switch (lang) {
      case 'sr':
        return `~${avgMins} min peške u jednom pravcu od ${startHubLabel} · lagan povratak`;
      case 'hu':
        return `~${avgMins} perc séta irányonként (${startHubLabel}) · könnyű visszaút`;
      case 'es':
        return `~${avgMins} min a pie por trayecto desde ${startHubLabel} · regreso sencillo`;
      case 'de':
        return `~${avgMins} Min. zu Fuß pro Weg ab ${startHubLabel} · bequemer Rückweg`;
      case 'ru':
        return `~${avgMins} мин пешком в одну сторону от ${startHubLabel} · лёгкий возврат`;
      case 'zh':
        return `从${startHubLabel}单程步行约 ${avgMins} 分钟 · 往返轻松`;
      default:
        return `~${avgMins} min walk each way from ${startHubLabel} · easy return`;
    }
  }

  if (mobility === 'no_car') {
    const oneWayEur = Math.max(4, Math.round((outbound.taxiEur + ret.taxiEur) / 2));
    switch (lang) {
      case 'sr':
        return `~${avgMins} min taksijem u jednom pravcu od ${startHubLabel} (~€${oneWayEur}/pravac) · jednostavan povratak`;
      case 'hu':
        return `~${avgMins} perc taxival irányonként (${startHubLabel}, ~€${oneWayEur}/út) · kényelmes visszaút`;
      case 'es':
        return `~${avgMins} min en taxi por trayecto desde ${startHubLabel} (~€${oneWayEur}/trayecto) · regreso fácil`;
      case 'de':
        return `~${avgMins} Min. Taxi pro Weg ab ${startHubLabel} (~€${oneWayEur}/Fahrt) · einfache Rückkehr`;
      case 'ru':
        return `~${avgMins} мин на такси в одну сторону от ${startHubLabel} (~€${oneWayEur}/поездка) · удобный возврат`;
      case 'zh':
        return `从${startHubLabel}单程出租车约 ${avgMins} 分钟（约 €${oneWayEur}/程）· 往返便捷`;
      default:
        return `~${avgMins} min taxi each way from ${startHubLabel} (~€${oneWayEur}/way) · easy return`;
    }
  }

  switch (lang) {
    case 'sr':
      return `~${avgMins} min vožnje u jednom pravcu od ${startHubLabel} · direktan povratak autom`;
    case 'hu':
      return `~${avgMins} perc autóval irányonként (${startHubLabel}) · egyszerű visszaút`;
    case 'es':
      return `~${avgMins} min en coche por trayecto desde ${startHubLabel} · regreso directo`;
    case 'de':
      return `~${avgMins} Min. Fahrt pro Weg ab ${startHubLabel} · direkte Rückfahrt`;
    case 'ru':
      return `~${avgMins} мин на авто в одну сторону от ${startHubLabel} · прямой возврат`;
    case 'zh':
      return `从${startHubLabel}单程驾车约 ${avgMins} 分钟 · 往返顺畅`;
    default:
      return `~${avgMins} min drive each way from ${startHubLabel} · straightforward return`;
  }
}

function buildCompactTravelSummary(
  outbound: { mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number },
  ret: { mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number },
  startHubLabel: string,
  mobility: PlanMobilityMode,
  language: string
): string {
  const lang = getLang(language);
  const avgMins = Math.round((outbound.mins + ret.mins) / 2);

  if (outbound.mode === 'walk' && ret.mode === 'walk') {
    switch (lang) {
      case 'sr':
        return `Peške u oba pravca od ${startHubLabel} (~${avgMins} min)`;
      case 'hu':
        return `Gyalog oda-vissza: ${startHubLabel} (~${avgMins} perc)`;
      case 'es':
        return `A pie ida y vuelta desde ${startHubLabel} (~${avgMins} min)`;
      case 'de':
        return `Zu Fuß hin & zurück ab ${startHubLabel} (~${avgMins} Min.)`;
      case 'ru':
        return `Пешком туда и обратно от ${startHubLabel} (~${avgMins} мин)`;
      case 'zh':
        return `从${startHubLabel}往返步行（约 ${avgMins} 分钟）`;
      default:
        return `Walk both ways from ${startHubLabel} (~${avgMins} min)`;
    }
  }

  if (mobility === 'no_car') {
    switch (lang) {
      case 'sr':
        return `Taksi u oba pravca iz ${startHubLabel} (~${avgMins} min/pravac)`;
      case 'hu':
        return `Taxi oda-vissza: ${startHubLabel} (~${avgMins} perc/út)`;
      case 'es':
        return `Taxi ida y vuelta desde ${startHubLabel} (~${avgMins} min/trayecto)`;
      case 'de':
        return `Taxi hin & zurück ab ${startHubLabel} (~${avgMins} Min./Weg)`;
      case 'ru':
        return `Такси туда и обратно из ${startHubLabel} (~${avgMins} мин/путь)`;
      case 'zh':
        return `从${startHubLabel}往返出租车（单程约 ${avgMins} 分钟）`;
      default:
        return `Taxi both ways from ${startHubLabel} (~${avgMins} min/way)`;
    }
  }

  switch (lang) {
    case 'sr':
      return `Autom u oba pravca iz ${startHubLabel} (~${avgMins} min/pravac)`;
    case 'hu':
      return `Autóval oda-vissza: ${startHubLabel} (~${avgMins} perc/út)`;
    case 'es':
      return `En coche ida y vuelta desde ${startHubLabel} (~${avgMins} min/trayecto)`;
    case 'de':
      return `Mit dem Auto ab ${startHubLabel} (~${avgMins} Min./Weg)`;
    case 'ru':
      return `На авто туда и обратно из ${startHubLabel} (~${avgMins} мин/путь)`;
    case 'zh':
      return `从${startHubLabel}往返驾车（单程约 ${avgMins} 分钟）`;
    default:
      return `Drive both ways from ${startHubLabel} (~${avgMins} min/way)`;
  }
}

export function getBudgetStatusLabel(
  status: BudgetStatus | null,
  language: string
): string | null {
  if (!status) return null;
  const lang = getLang(language);
  const labels: Record<BudgetStatus, Record<string, string>> = {
    within_budget: {
      en: 'Within estimated budget',
      sr: 'U okviru procenjenog budžeta',
      hu: 'A becsült költségkereten belül',
      de: 'Im geschätzten Budget',
      es: 'Dentro del presupuesto estimado',
      ru: 'В рамках ориентировочного бюджета',
      zh: '在预计预算内',
    },
    may_exceed_budget: {
      en: 'May exceed budget',
      sr: 'Može premašiti budžet',
      hu: 'Túllépheti a költségkeretet',
      de: 'Kann das Budget überschreiten',
      es: 'Puede superar el presupuesto',
      ru: 'Может превысить бюджет',
      zh: '可能超出预算',
    },
    above_budget: {
      en: 'Above budget',
      sr: 'Iznad budžeta',
      hu: 'A költségkeret felett',
      de: 'Über dem Budget',
      es: 'Por encima del presupuesto',
      ru: 'Выше бюджета',
      zh: '超出预算',
    },
    requires_confirmation: {
      en: 'Cost requires confirmation',
      sr: 'Potrebna provera cene',
      hu: 'Az ár megerősítést igényel',
      de: 'Kosten vorab bestätigen',
      es: 'Coste sujeto a confirmación',
      ru: 'Стоимость требует уточнения',
      zh: '费用需提前确认',
    },
  };
  return labels[status][lang] || labels[status].en;
}

interface SpendBreakdown {
  legacyLabel: string | null;
  compactLabel: string | null;
  includesNote: string | null;
  lines: OutingSpendBreakdownLines;
}

function formatEurDisplayRange(
  minEur: number,
  maxEur: number | null,
  isOpenEnded: boolean,
  statedAnchorEur: number | null
): string {
  const minR = Math.round(minEur);
  if (!isOpenEnded && maxEur !== null) {
    const maxR = Math.max(minR, Math.round(maxEur));
    return minR === maxR ? `€${minR}` : `€${minR}–€${maxR}`;
  }
  const anchorR = statedAnchorEur !== null ? Math.round(statedAnchorEur) : null;
  if (anchorR !== null && anchorR > minR) {
    return `€${minR}–€${anchorR}+`;
  }
  return `€${minR}+`;
}

function buildTransportBreakdownLine(
  budgetEval: OutingBudgetEvaluation,
  lang: string
): string {
  if (budgetEval.isAllWalk) {
    const map: Record<string, string> = {
      sr: 'Peške (bez troška prevoza)',
      hu: 'Gyalogosan (közlekedési költség nélkül)',
      es: 'A pie (sin coste de transporte)',
      de: 'Zu Fuß (keine Transportkosten)',
      ru: 'Пешком (без затрат на транспорт)',
      zh: '步行往返（无交通费用）',
      en: 'Walking (no transport cost)',
    };
    return map[lang] || map.en;
  }
  if (budgetEval.excludesFuelAndParking) {
    const map: Record<string, string> = {
      sr: 'Sopstveno vozilo (bez goriva i parkinga)',
      hu: 'Saját autó (üzemanyag és parkolás nélkül)',
      es: 'Vehículo propio (sin combustible ni aparcamiento)',
      de: 'Eigenes Fahrzeug (ohne Kraftstoff und Parken)',
      ru: 'Личный автомобиль (без учёта топлива и парковки)',
      zh: '自驾（不含燃油及停车费）',
      en: 'Own vehicle (excluding fuel and parking)',
    };
    return map[lang] || map.en;
  }
  if (budgetEval.hasUnknownTransportCost || budgetEval.transportTotalEur === null) {
    const map: Record<string, string> = {
      sr: 'Cena prevoza zahteva potvrdu',
      hu: 'A közlekedési költség megerősítést igényel',
      es: 'El transporte requiere confirmación',
      de: 'Transportkosten erfordern Bestätigung',
      ru: 'Стоимость транспорта требует уточнения',
      zh: '交通费用需提前确认',
      en: 'Transport cost requires confirmation',
    };
    return map[lang] || map.en;
  }
  const taxiR = Math.round(budgetEval.transportTotalEur);
  if (taxiR > 0) {
    const map: Record<string, string> = {
      sr: `Oko €${taxiR} zajednički povratni taksi`,
      hu: `Kb. €${taxiR} megosztott oda-vissza taxi`,
      es: `Aprox. €${taxiR} en taxi compartido ida y vuelta`,
      de: `Ca. €${taxiR} gemeinsames Taxi hin & zurück`,
      ru: `Около €${taxiR} за общее такси туда и обратно`,
      zh: `往返合乘出租车约 €${taxiR}`,
      en: `Approximately €${taxiR} shared return taxi`,
    };
    return map[lang] || map.en;
  }
  const noneMap: Record<string, string> = {
    sr: 'Bez troška prevoza',
    hu: 'Közlekedési költség nélkül',
    es: 'Sin coste de transporte',
    de: 'Keine Transportkosten',
    ru: 'Без затрат на транспорт',
    zh: '无交通费用',
    en: 'No transport cost',
  };
  return noneMap[lang] || noneMap.en;
}

function buildEstimatedSpendBreakdown(
  budgetEval: OutingBudgetEvaluation,
  language: string
): SpendBreakdown {
  const lang = getLang(language);
  const taxiTotal =
    !budgetEval.excludesFuelAndParking &&
    !budgetEval.isAllWalk &&
    budgetEval.transportTotalEur !== null
      ? Math.round(budgetEval.transportTotalEur)
      : 0;

  const estPrefix: Record<string, string> = {
    en: 'Est. ',
    sr: 'Okvirno ',
    hu: 'Kb. ',
    es: 'Est. ',
    de: 'Ca. ',
    ru: 'Около ',
    zh: '约 ',
  };
  const prefix = estPrefix[lang] || estPrefix.en;

  const freeByLang: Record<string, string> = {
    sr: 'Besplatno',
    hu: 'Ingyenes',
    es: 'Gratuito',
    de: 'Kostenfrei',
    ru: 'Бесплатно',
    zh: '免费',
    en: 'Free',
  };
  const freeWord = freeByLang[lang] || freeByLang.en;

  const transportLine = buildTransportBreakdownLine(budgetEval, lang);

  // Case 1: Any stop or required transport has unknown expenditure — NEVER imply a bounded cap
  if (budgetEval.hasUnknownVenueCost || budgetEval.hasUnknownTransportCost) {
    const confirmLabel = getBudgetStatusLabel('requires_confirmation', lang)!;
    const knownFloor = budgetEval.totalMinEur !== null ? Math.round(budgetEval.totalMinEur) : 0;

    if (!budgetEval.hasAnyKnownVenueCost && taxiTotal > 0) {
      const legacyByLang: Record<string, string> = {
        sr: `~€${taxiTotal} povratni taksi (trošak na mestu zahteva proveru)`,
        hu: `~€${taxiTotal} oda-vissza taxi (helyszíni ár megerősítést igényel)`,
        es: `~€${taxiTotal} taxi ida y vuelta (coste en el lugar por confirmar)`,
        de: `~€${taxiTotal} Taxi hin & zurück (Kosten vor Ort zu bestätigen)`,
        ru: `~€${taxiTotal} такси туда и обратно (расходы на месте требуют уточнения)`,
        zh: `往返出租车约 €${taxiTotal}（现场费用需提前确认）`,
        en: `~€${taxiTotal} return taxi (venue cost requires confirmation)`,
      };
      const venueUnknownByLang: Record<string, string> = {
        sr: 'Mesta: cena zahteva proveru',
        hu: 'Helyszínek: az ár megerősítést igényel',
        es: 'Paradas: coste sujeto a confirmación',
        de: 'Orte: Kosten vorab bestätigen',
        ru: 'Локации: стоимость требует уточнения',
        zh: '景点消费：需提前确认',
        en: 'Venues: cost requires confirmation',
      };
      const venueLine = venueUnknownByLang[lang] || venueUnknownByLang.en;
      const totalLine = legacyByLang[lang] || legacyByLang.en;
      return {
        legacyLabel: totalLine,
        compactLabel: `${prefix}€${taxiTotal}+`,
        includesNote: `${transportLine} · ${venueLine}`,
        lines: {
          totalLine,
          venueLine,
          transportLine,
          disclosureLine: confirmLabel,
        },
      };
    }

    if (knownFloor > 0) {
      const fromPrefixByLang: Record<string, string> = {
        en: 'From ',
        sr: 'Od ',
        hu: 'Min. ',
        es: 'Desde ',
        de: 'Ab ',
        ru: 'От ',
        zh: '起价 ',
      };
      const fromPrefix = fromPrefixByLang[lang] || fromPrefixByLang.en;
      const partialNoteByLang: Record<string, string> = {
        sr: `Poznati minimum €${knownFloor}+; deo troška zahteva proveru`,
        hu: `Ismert minimum €${knownFloor}+; egyes költségek megerősítést igényelnek`,
        es: `Mínimo conocido €${knownFloor}+; una parada requiere confirmación`,
        de: `Bekanntes Minimum €${knownFloor}+; weitere Kosten vorab bestätigen`,
        ru: `Известный минимум €${knownFloor}+; часть расходов требует уточнения`,
        zh: `已知最低费用 €${knownFloor}+；部分费用需提前确认`,
        en: `Known minimum €${knownFloor}+; unpriced portion requires confirmation`,
      };
      const disclosureLine = partialNoteByLang[lang] || partialNoteByLang.en;
      const venuePart =
        budgetEval.venueMinEur !== null
          ? formatEurDisplayRange(
              budgetEval.venueMinEur,
              null,
              true,
              budgetEval.venueStatedUpperAnchorEur
            )
          : null;
      const venueLine = venuePart
        ? `${
            lang === 'sr'
              ? 'Poznata mesta'
              : lang === 'hu'
                ? 'Ismert helyszínek'
                : lang === 'es'
                  ? 'Paradas conocidas'
                  : lang === 'de'
                    ? 'Bekannte Orte'
                    : lang === 'ru'
                      ? 'Известные локации'
                      : lang === 'zh'
                        ? '已知景点费用'
                        : 'Known venues'
          }: ${venuePart}`
        : confirmLabel;
      return {
        legacyLabel: `${fromPrefix}€${knownFloor}+ (${confirmLabel})`,
        compactLabel: `${fromPrefix}€${knownFloor}+`,
        includesNote: `${disclosureLine} · ${transportLine}`,
        lines: {
          totalLine: `${fromPrefix}€${knownFloor}+`,
          venueLine,
          transportLine,
          disclosureLine,
        },
      };
    }

    return {
      legacyLabel: confirmLabel,
      compactLabel: confirmLabel,
      includesNote: `${confirmLabel} · ${transportLine}`,
      lines: {
        totalLine: confirmLabel,
        venueLine: confirmLabel,
        transportLine,
        disclosureLine: null,
      },
    };
  }

  // Case 2: All stops genuinely free and zero transport cost
  if (budgetEval.allStopsFree && taxiTotal <= 0) {
    const donationNoteByLang: Record<string, string> = {
      sr: 'Dobrovoljna donacija po želji',
      hu: 'Önkéntes adomány lehetséges',
      es: 'Donación voluntaria opcional',
      de: 'Freiwillige Spende möglich',
      ru: 'Добровольное пожертвование по желанию',
      zh: '可自愿捐赠',
      en: 'Optional voluntary donation',
    };
    const donationLine = budgetEval.hasVoluntaryDonation
      ? donationNoteByLang[lang] || donationNoteByLang.en
      : null;
    const venueLine = donationLine ? `${freeWord} (${donationLine})` : freeWord;
    return {
      legacyLabel: freeWord,
      compactLabel: freeWord,
      includesNote: `${venueLine} · ${transportLine}`,
      lines: {
        totalLine: freeWord,
        venueLine,
        transportLine,
        disclosureLine: donationLine,
      },
    };
  }

  // Case 3: All venue and transport floors known (bounded range/exact OR open-ended)
  const totalMin = budgetEval.totalMinEur ?? 0;
  const rawTotalRange = formatEurDisplayRange(
    totalMin,
    budgetEval.totalMaxEur,
    budgetEval.hasOpenEndedVenueCost,
    budgetEval.totalStatedUpperAnchorEur
  );
  const tildeRange = `~${rawTotalRange}`;

  const venueRangeStr = budgetEval.allStopsFree
    ? freeWord
    : formatEurDisplayRange(
        budgetEval.venueMinEur ?? 0,
        budgetEval.venueMaxEur,
        budgetEval.hasOpenEndedVenueCost,
        budgetEval.venueStatedUpperAnchorEur
      );

  const venueUnitSuffix = budgetEval.allStopsFree
    ? budgetEval.hasVoluntaryDonation
      ? lang === 'sr'
        ? ' (dobrovoljna donacija)'
        : lang === 'hu'
          ? ' (önkéntes adomány)'
          : lang === 'es'
            ? ' (donación voluntaria)'
            : lang === 'de'
              ? ' (freiwillige Spende)'
              : lang === 'ru'
                ? ' (добровольное пожертвование)'
                : lang === 'zh'
                  ? '（自愿捐赠）'
                  : ' (voluntary donation)'
      : ''
    : budgetEval.hasGroupPricing
      ? lang === 'sr'
        ? ' (uključuje grupnu cenu)'
        : lang === 'hu'
          ? ' (csoportos árazással)'
          : lang === 'es'
            ? ' (incluye tarifa por grupo)'
            : lang === 'de'
              ? ' (inkl. Gruppenpreis)'
              : lang === 'ru'
                ? ' (включает групповой тариф)'
                : lang === 'zh'
                  ? '（含团体计价）'
                  : ' (includes group-based pricing)'
      : lang === 'sr'
        ? ' po osobi'
        : lang === 'hu'
          ? ' / fő'
          : lang === 'es'
            ? ' por persona'
            : lang === 'de'
              ? ' pro Person'
              : lang === 'ru'
                ? ' на человека'
                : lang === 'zh'
                  ? ' / 人'
                  : ' per person';

  const venuePrefixByLang: Record<string, string> = {
    en: 'Venues',
    sr: 'Mesta',
    hu: 'Helyszínek',
    es: 'Paradas',
    de: 'Orte',
    ru: 'Локации',
    zh: '景点消费',
  };
  const venueLine = `${venuePrefixByLang[lang] || venuePrefixByLang.en}: ${venueRangeStr}${venueUnitSuffix}`;

  const openEndedNoteByLang: Record<string, string> = {
    sr: 'Gornji iznos zavisi od izbora na mestu',
    hu: 'A felső összeg a helyszíni választástól függ',
    es: 'El importe superior depende de la elección en el lugar',
    de: 'Der obere Betrag hängt von der Auswahl vor Ort ab',
    ru: 'Верхняя граница зависит от выбора на месте',
    zh: '上限费用视现场具体选择而定',
    en: 'Upper spend is open-ended and depends on selections',
  };
  const disclosureLine = budgetEval.hasOpenEndedVenueCost
    ? openEndedNoteByLang[lang] || openEndedNoteByLang.en
    : null;

  const totalLine = `${prefix}${rawTotalRange}`;
  const includesParts = [venueLine, transportLine, disclosureLine].filter(Boolean);

  if (taxiTotal > 0) {
    const legacyByLang: Record<string, string> = {
      sr: `${tildeRange} (uključujući ~€${taxiTotal} taksi)`,
      hu: `${tildeRange} (~€${taxiTotal} oda-vissza taxival)`,
      es: `${tildeRange} (incl. ~€${taxiTotal} taxi)`,
      de: `${tildeRange} (inkl. ~€${taxiTotal} Taxi)`,
      ru: `${tildeRange} (вкл. ~€${taxiTotal} такси)`,
      zh: `${tildeRange}（含约 €${taxiTotal} 出租车）`,
      en: `${tildeRange} (incl. ~€${taxiTotal} return taxi)`,
    };
    return {
      legacyLabel: legacyByLang[lang] || legacyByLang.en,
      compactLabel: totalLine,
      includesNote: includesParts.join(' · '),
      lines: {
        totalLine,
        venueLine,
        transportLine,
        disclosureLine,
      },
    };
  }

  return {
    legacyLabel: tildeRange,
    compactLabel: totalLine,
    includesNote: includesParts.join(' · '),
    lines: {
      totalLine,
      venueLine,
      transportLine,
      disclosureLine,
    },
  };
}

function buildTailorBriefNote(
  stops: Recommendation[],
  hours: PlanTimeWindowHours,
  startHubLabel: string,
  mobility: PlanMobilityMode,
  language: string
): string {
  const lang = getLang(language);
  const stopTitles = stops.map((s) => s.title).join(' + ');
  const mobilityText =
    mobility === 'no_car'
      ? lang === 'sr'
        ? 'bez auta'
        : lang === 'hu'
          ? 'autó nélkül'
          : 'no car'
      : lang === 'sr'
        ? 'sopstveni auto'
        : lang === 'hu'
          ? 'saját autóval'
          : 'with car';

  const raw =
    lang === 'sr'
      ? `${hours}h plan iz ${startHubLabel} (${mobilityText}): ${stopTitles}. Molim prilagodite tempo, prevoz i eventualne rezervacije.`
      : lang === 'hu'
        ? `${hours} órás terv (${startHubLabel}, ${mobilityText}): ${stopTitles}. Kérjük, igazítsák hozzá az ütemezést, a transzfert és a foglalásokat.`
        : `${hours}h plan from ${startHubLabel} (${mobilityText}): ${stopTitles}. Please tailor timing, transfers, and any confirmations.`;

  return raw.slice(0, 250);
}

/**
 * Deterministically builds 2–3 editorially curated time-boxed plans from real published
 * recommendations, honoring starting hub, time window, mobility, weather, and Mood Orbit.
 */
export function generateTimeBoxedPlans(
  allRecommendations: Recommendation[],
  request: TimeBoxedPlanRequest,
  maxPlans: number = 3
): CuratedTimeBoxedPlan[] {
  if (!Array.isArray(allRecommendations) || allRecommendations.length === 0) return [];

  const countryId: CountryId = request.countryId || 'serbia';
  const resolvedHubOrigin = request.customOrigin
    ? null
    : getStartHubOrigin(request.startHubId, request.language, countryId, request.hubAvailability);
  const origin = request.customOrigin
    ? request.customOrigin
    : { coords: resolvedHubOrigin!.coords, label: resolvedHubOrigin!.label };
  const effectiveHubIdForId: PlanStartHubId = request.customOrigin
    ? request.startHubId
    : resolvedHubOrigin!.resolvedHubId;
  const windowMinutes = request.hours * 60;
  const isRecoveryMode = Boolean(request.recoveryPace);
  const isCoastalMountain = countryId === 'montenegro' || countryId === 'croatia';

  // Max practical one-way transit by time window & mobility so plans remain realistic & unhurried
  const baseMaxOneWay =
    request.mobility === 'no_car'
      ? request.hours <= 2
        ? isCoastalMountain
          ? 28
          : 24
        : request.hours <= 4
          ? isCoastalMountain
            ? 45
            : 38
          : request.hours <= 6
            ? isCoastalMountain
              ? 65
              : 55
            : isCoastalMountain
              ? 95
              : 75
      : request.hours <= 2
        ? isCoastalMountain
          ? 35
          : 30
        : request.hours <= 4
          ? isCoastalMountain
            ? 55
            : 50
          : request.hours <= 6
            ? isCoastalMountain
              ? 95
              : 85
            : isCoastalMountain
              ? 180
              : 150;
  const maxOneWayMinutes = request.customOrigin ? Math.max(baseMaxOneWay, 45) : baseMaxOneWay;

  const activeBudgetEur =
    typeof request.budget === 'number' && Number.isFinite(request.budget) && request.budget > 0
      ? request.budget
      : null;
  const budgetMode: BudgetMode = request.budgetMode === 'strict' ? 'strict' : 'preferred';

  interface ScoredCandidate {
    rec: Recommendation;
    coords: { lat: number; lng: number };
    visitMins: number;
    outbound: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number };
    roundTripTotalMins: number;
    score: number;
    primaryCat: string;
    inSeason: boolean;
    parsedCost: ParsedCost;
    soloBudgetEval: OutingBudgetEvaluation;
  }

  const eligible: ScoredCandidate[] = [];

  for (const rec of allRecommendations) {
    if (!rec || !rec.id) continue;
    const primaryCat = String(rec.category || '').split(',')[0].trim().toLowerCase();

    // When generating calm leisure plans between medical appointments, exclude clinical listings themselves
    if (isRecoveryMode && (primaryCat.includes('medical') || Boolean(rec.medicalClinic))) {
      continue;
    }

    const coords = rec.coordinates;
    if (
      !coords ||
      typeof coords.lat !== 'number' ||
      typeof coords.lng !== 'number' ||
      (coords.lat === 0 && coords.lng === 0)
    ) {
      continue;
    }

    const outbound = estimateLegMinutes(origin.coords, coords, request.mobility, countryId);
    if (outbound.mins > maxOneWayMinutes) continue;

    // For short windows (2h/4h), cap visit duration reasonably for single/paired visits if needed
    const rawVisitMins = parseVisitDurationMinutes(rec);
    const visitMins =
      request.hours <= 2
        ? Math.min(rawVisitMins, 90)
        : request.hours <= 4
          ? Math.min(rawVisitMins, 165)
          : rawVisitMins;

    const roundTripTotalMins = outbound.mins * 2 + visitMins;
    if (roundTripTotalMins > windowMinutes + 15) continue;

    const activeMonth =
      typeof request.targetMonth === 'number' && request.targetMonth >= 1 && request.targetMonth <= 12
        ? Math.round(request.targetMonth)
        : getDestinationNowParts(countryId).month;

    const engineScore = scoreRecommendation(rec, {
      budget: request.budget ?? 120,
      time: request.hours,
      days: '1-2',
      timeOfDay: 'Any',
      selectedCategories: request.selectedCategories || [],
      currentWeather: request.currentWeather || 'Sunny',
      currentMonth: activeMonth,
      orbitX: request.orbitX,
      orbitY: request.orbitY,
      isCustomOrbit: Boolean(request.hasAppliedMoodOrbit),
    });

    // Favor accessible distance slightly so 2h–4h plans feel effortlessly doable without rushing
    const proximityBonus = Math.max(0, 45 - outbound.mins * 0.8);

    // Prefer year-round immediately visitable places over date-specific annual festivals
    const lowerTitle = String(rec.title || '').toLowerCase();
    const isAnnualFestival =
      lowerTitle.includes('beer fest') ||
      lowerTitle.includes('festival') ||
      lowerTitle.includes('exit ') ||
      lowerTitle.includes('guča') ||
      lowerTitle.includes('guca');
    const evergreenPenalty = isAnnualFestival ? -120 : 0;

    // Seasonality & indoor/outdoor suitability: mountain excursions (May–Sep), warm-season water/caves (Apr–Oct)
    const seasonalProfile = getRecommendationSeasonalProfile(rec);
    const inSeason = isRecommendationInSeason(rec, activeMonth);
    const isOutdoor = isOutdoorRecommendation(rec);
    let seasonalAdjustment = 0;
    if (!inSeason) {
      seasonalAdjustment -= 160;
    } else if (seasonalProfile.seasonWindow === 'mountain_may_sep') {
      seasonalAdjustment += 25;
    }
    const isInclementWeather = request.currentWeather === 'Rainy' || request.currentWeather === 'Snowy';
    const isCoolMonth = activeMonth >= 11 || activeMonth <= 3;
    if (!isOutdoor && (isInclementWeather || isCoolMonth)) {
      seasonalAdjustment += 25;
    }

    // Recovery-aware weighting when anchored to a medical appointment
    let recoveryAdjustment = 0;
    if (isRecoveryMode) {
      const energy = typeof rec.energy === 'number' ? rec.energy : 5;
      const weatherDep = typeof rec.weatherDependency === 'number' ? rec.weatherDependency : 5;
      if (outbound.mins <= 15) recoveryAdjustment += 35;
      if (energy <= 5) recoveryAdjustment += 40;
      if (energy >= 7.5 || primaryCat.includes('clubbing') || primaryCat.includes('nightlife')) {
        recoveryAdjustment -= 95;
      }
      if (rec.accessibility) recoveryAdjustment += 15;
      if (request.recoveryPace === 'indoor_uv_safe') {
        if (weatherDep <= 3) recoveryAdjustment += 45;
        else if (weatherDep >= 7) recoveryAdjustment -= 85;
      }
    }

    const parsedCost = parseCost(rec.estimatedCost);
    const soloBudgetEval = evaluateOutingBudget({
      stopCosts: [parsedCost],
      transport: {
        mobility: request.mobility,
        outboundEur: outbound.taxiEur,
        interStopEur: 0,
        returnEur: outbound.taxiEur,
        isAllWalk: outbound.mode === 'walk',
      },
      budgetEur: activeBudgetEur,
    });

    eligible.push({
      rec,
      coords,
      visitMins,
      outbound,
      roundTripTotalMins,
      score: engineScore + proximityBonus + evergreenPenalty + seasonalAdjustment + recoveryAdjustment,
      primaryCat,
      inSeason,
      parsedCost,
      soloBudgetEval,
    });
  }

  eligible.sort((a, b) => b.score - a.score);
  const hasInSeasonCandidate = eligible.some((c) => c.inSeason);

  const plans: CuratedTimeBoxedPlan[] = [];
  const usedPrimaryIds = new Set<string>();
  const usedAllIds = new Set<string>();
  const usedTitles = new Set<string>();

  // Gate 3C: Budget-aware tier passes BEFORE selecting final top outings.
  // - Strict mode: ONLY Tier 1 outings with verified complete upper expenditure <= budgetEur (never silently relaxes).
  // - Preferred mode: prioritize Tier 1 (within budget) before Tier 2 (may exceed / confirm) before Tier 3 (above budget).
  // - When request.budget is omitted, preserve legacy single-pass selection.
  const allowedPasses: Array<1 | 2 | 3> =
    activeBudgetEur === null
      ? [1]
      : budgetMode === 'strict'
        ? [1]
        : [1, 2, 3];

  for (const targetTier of allowedPasses) {
    if (plans.length >= maxPlans) break;

    for (const primary of eligible) {
      if (plans.length >= maxPlans) break;
      if (hasInSeasonCandidate && !primary.inSeason) continue;
      if (usedPrimaryIds.has(primary.rec.id) || usedAllIds.has(primary.rec.id)) continue;

      if (activeBudgetEur !== null) {
        if (targetTier === 1) {
          if (!primary.soloBudgetEval.qualifiesForStrict) continue;
        } else if (primary.soloBudgetEval.tier !== targetTier) {
          continue;
        }
      }

      let stops: Recommendation[] = [primary.rec];
      let totalMinutes = primary.roundTripTotalMins;
      let returnLeg = primary.outbound;
      let interStopLeg: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number } | null = null;
      let outingBudgetEval: OutingBudgetEvaluation = primary.soloBudgetEval;

      // For 4h+ windows, opportunistically pair with a nearby complementary stop (different category)
      // while preserving the active budget tier so an expensive/unknown neighbor never pushes an affordable primary over budget.
      if (request.hours >= 4) {
        let bestPair: {
          cand: ScoredCandidate;
          hop: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number };
          ret: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number };
          combinedMins: number;
          budgetEval: OutingBudgetEvaluation;
        } | null = null;

        for (const second of eligible) {
          if (second.rec.id === primary.rec.id || usedAllIds.has(second.rec.id)) continue;
          if (!second.inSeason) continue;
          if (second.primaryCat === primary.primaryCat) continue;

          const hop = estimateLegMinutes(primary.coords, second.coords, request.mobility, countryId);
          const maxHopMins = isCoastalMountain
            ? request.hours <= 4
              ? 24
              : 40
            : request.hours <= 4
              ? 15
              : 30;
          if (hop.mins > maxHopMins) continue;

          const ret = estimateLegMinutes(second.coords, origin.coords, request.mobility, countryId);
          const adjustedVisit1 = Math.min(primary.visitMins, request.hours <= 4 ? 95 : primary.visitMins);
          const adjustedVisit2 = Math.min(second.visitMins, request.hours <= 4 ? 85 : second.visitMins);
          const combinedMins = primary.outbound.mins + adjustedVisit1 + hop.mins + adjustedVisit2 + ret.mins;

          if (combinedMins > windowMinutes + 10) continue;

          const pairBudgetEval = evaluateOutingBudget({
            stopCosts: [primary.parsedCost, second.parsedCost],
            transport: {
              mobility: request.mobility,
              outboundEur: primary.outbound.taxiEur,
              interStopEur: hop.taxiEur,
              returnEur: ret.taxiEur,
              isAllWalk:
                primary.outbound.mode === 'walk' &&
                hop.mode === 'walk' &&
                ret.mode === 'walk',
            },
            budgetEur: activeBudgetEur,
          });

          if (activeBudgetEur !== null) {
            if (targetTier === 1 && !pairBudgetEval.qualifiesForStrict) continue;
            if (targetTier === 2 && pairBudgetEval.tier > 2) continue;
          }

          bestPair = { cand: second, hop, ret, combinedMins, budgetEval: pairBudgetEval };
          break; // Eligible is already sorted by highest score
        }

        if (bestPair) {
          stops = [primary.rec, bestPair.cand.rec];
          totalMinutes = bestPair.combinedMins;
          returnLeg = bestPair.ret;
          interStopLeg = bestPair.hop;
          outingBudgetEval = bestPair.budgetEval;
        }
      }

      // Defensive Strict guard: never emit an outing that does not strictly qualify
      if (activeBudgetEur !== null && budgetMode === 'strict' && !outingBudgetEval.qualifiesForStrict) {
        continue;
      }

      stops.forEach((s) => usedAllIds.add(s.id));
      usedPrimaryIds.add(primary.rec.id);

      const spend = buildEstimatedSpendBreakdown(outingBudgetEval, request.language);
      const budgetStatusLabel = getBudgetStatusLabel(outingBudgetEval.status, request.language);
      const guidance = classifyAdvanceGuidance(stops, request.language);
      const planId = `tbplan_${effectiveHubIdForId}_${request.hours}h_${stops.map((s) => s.id).join('_')}`;

      const isLiveGpsOrigin = Boolean(resolvedHubOrigin?.isLiveGps);
      const resolvedCanonicalHub =
        !request.customOrigin && !isLiveGpsOrigin
          ? resolveCanonicalHub(effectiveHubIdForId, countryId)
          : null;

      const isMedicalOrSensitiveOrigin =
        isRecoveryMode ||
        (Boolean(request.customOrigin) && isSensitiveMedicalLocationLabel(origin.label));
      const genericOriginLabel = getGenericStartingAreaLabel(request.language);
      const safeDisplayOriginLabel = isMedicalOrSensitiveOrigin ? genericOriginLabel : origin.label;

      const originContext: JourneyOriginContext = request.customOrigin
        ? {
            source: isMedicalOrSensitiveOrigin ? 'medical_recovery' : 'custom_pickup',
            countryId,
            label: safeDisplayOriginLabel,
            coords: origin.coords,
            mobility: request.mobility,
            isSensitive: true,
            visitorConfirmedDisclosure: false,
            planBundleId: planId,
          }
        : isLiveGpsOrigin
          ? {
              source: 'live_gps',
              countryId,
              label: origin.label,
              coords: origin.coords,
              mobility: request.mobility,
              isSensitive: true,
              visitorConfirmedDisclosure: false,
              planBundleId: planId,
            }
          : {
              source: 'hub',
              countryId,
              hubId: resolvedCanonicalHub?.canonicalId || effectiveHubIdForId,
              label: origin.label,
              labels: resolvedCanonicalHub?.labels,
              coords: origin.coords,
              mobility: request.mobility,
              isSensitive: false,
              planBundleId: planId,
            };

      const persistedOriginMeta = sanitizeOriginForPersistence(originContext, countryId);
      const partnerPickup = sanitizeOriginForPartnerPrefill(originContext, countryId, request.language);
      const safeNotesOriginLabel = partnerPickup.pickupPlace || genericOriginLabel;

      const legSummaries: CuratedTimeBoxedPlanLeg[] = [
        {
          stopId: primary.rec.id,
          legKind: 'departure',
          originLabel: safeDisplayOriginLabel,
          roadKm: primary.outbound.roadKm,
          mins: primary.outbound.mins,
          mode: primary.outbound.mode,
          taxiEur: primary.outbound.taxiEur,
        },
      ];
      if (stops.length > 1 && interStopLeg) {
        const safePrevStopLabel = isSensitiveMedicalRecommendation(primary.rec)
          ? genericOriginLabel
          : getLocalizedStopName(primary.rec, request.language);
        legSummaries.push({
          stopId: stops[1].id,
          legKind: 'previous_stop',
          originLabel: safePrevStopLabel,
          roadKm: interStopLeg.roadKm,
          mins: interStopLeg.mins,
          mode: interStopLeg.mode,
          taxiEur: interStopLeg.taxiEur,
        });
      }

      plans.push({
        id: planId,
        editorialTitle: buildGroundedEditorialTitle(stops, request.language, usedTitles, countryId),
        stops,
        totalMinutes,
        totalTimeLabel: formatTotalDuration(totalMinutes, request.language),
        compactTimeLabel: formatCompactDuration(totalMinutes, request.language),
        outboundMinutes: primary.outbound.mins,
        returnMinutes: returnLeg.mins,
        travelAndReturnSummary: buildTravelReturnSummary(
          primary.outbound,
          returnLeg,
          safeDisplayOriginLabel,
          request.mobility,
          request.language
        ),
        compactTravelSummary: buildCompactTravelSummary(
          primary.outbound,
          returnLeg,
          safeDisplayOriginLabel,
          request.mobility,
          request.language
        ),
        estimatedSpendLabel: spend.legacyLabel,
        compactSpendLabel: spend.compactLabel,
        spendIncludesNote: spend.includesNote,
        budgetStatus: outingBudgetEval.status,
        budgetStatusLabel,
        budgetEvaluation: outingBudgetEval,
        spendBreakdownLines: spend.lines,
        advanceConfirmationNote: guidance.legacyNote,
        materialNotice: guidance.materialNotice,
        beforeYouGoNote: guidance.beforeYouGoNote,
        moodOrbitEnhanced: Boolean(request.hasAppliedMoodOrbit),
        startHubLabel: safeDisplayOriginLabel,
        originContext,
        persistedOriginMeta,
        legSummaries,
        returnLegSummary: {
          destinationLabel: safeDisplayOriginLabel,
          roadKm: returnLeg.roadKm,
          mins: returnLeg.mins,
          mode: returnLeg.mode,
          taxiEur: returnLeg.taxiEur,
        },
        tailorDraft: {
          primaryRecId: primary.rec.id,
          pickupPlace: partnerPickup.pickupPlace,
          transportMode: request.mobility === 'no_car' ? 'partner_pickup' : 'own_car',
          notes: buildTailorBriefNote(stops, request.hours, safeNotesOriginLabel, request.mobility, request.language),
        },
      });
    }
  }

  return plans;
}
