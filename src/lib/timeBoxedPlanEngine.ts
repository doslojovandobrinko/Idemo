/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Recommendation } from '../types';
import { type CountryId, findCountryConfigStrict } from '../config/countries';
import { calculateRoadDistanceKm, calculateTaxiFare, locationService } from './locationService';
import { scoreRecommendation } from './recommendationEngine';
import {
  getRecommendationSeasonalProfile,
  isOutdoorRecommendation,
  isRecommendationInSeason,
} from './weatherAdvisoryService';
import { getDestinationNowParts, resolveDestinationTimeZone } from './plannerDates';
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
export type TurkeyStartHubId =
  | 'istanbul_sultanahmet'
  | 'istanbul_karakoy'
  | 'cappadocia_goreme'
  | 'izmir_ephesus'
  | 'istanbul_airport';
export type PlanStartHubId =
  | SerbiaStartHubId
  | MontenegroStartHubId
  | CroatiaStartHubId
  | HungaryStartHubId
  | TurkeyStartHubId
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
  istanbul_sultanahmet: {
    id: 'istanbul_sultanahmet',
    countryId: 'turkey',
    coords: { lat: 41.0082, lng: 28.9784 }, // Sultanahmet & Historic Peninsula, Istanbul
    labels: {
      en: 'Istanbul (Sultanahmet)',
      sr: 'Istanbul (Sultanahmet)',
      hu: 'Isztambul (Sultanahmet)',
      es: 'Estambul (Sultanahmet)',
      de: 'Istanbul (Sultanahmet)',
      ru: 'Стамбул (Султанахмет)',
      zh: '伊斯坦布尔（苏丹阿合麦特）',
    },
  },
  istanbul_karakoy: {
    id: 'istanbul_karakoy',
    countryId: 'turkey',
    coords: { lat: 41.0256, lng: 28.9742 }, // Karaköy & Galata, Istanbul
    labels: {
      en: 'Karaköy & Galata',
      sr: 'Karakoj i Galata',
      hu: 'Karaköy és Galata',
      es: 'Karaköy y Gálata',
      de: 'Karaköy & Galata',
      ru: 'Каракёй и Галата',
      zh: '卡拉柯伊与加拉太',
    },
  },
  cappadocia_goreme: {
    id: 'cappadocia_goreme',
    countryId: 'turkey',
    coords: { lat: 38.6431, lng: 34.8289 }, // Göreme & Uçhisar, Cappadocia
    labels: {
      en: 'Cappadocia (Göreme)',
      sr: 'Kapadokija (Goreme)',
      hu: 'Kappadókia (Göreme)',
      es: 'Capadocia (Göreme)',
      de: 'Kappadokien (Göreme)',
      ru: 'Каппадокия (Гёреме)',
      zh: '卡帕多奇亚（格雷梅）',
    },
  },
  izmir_ephesus: {
    id: 'izmir_ephesus',
    countryId: 'turkey',
    coords: { lat: 38.4237, lng: 27.1428 }, // Izmir & Urla Aegean Coast
    labels: {
      en: 'Izmir & Ephesus Coast',
      sr: 'Izmir i obala Efesa',
      hu: 'Izmir és Epheszosz',
      es: 'Esmirna y Éfeso',
      de: 'Izmir & Ephesos',
      ru: 'Измир и Эфес',
      zh: '伊兹密尔与以弗所',
    },
  },
  istanbul_airport: {
    id: 'istanbul_airport',
    countryId: 'turkey',
    coords: { lat: 41.2753, lng: 28.7519 }, // Istanbul International Airport (IST)
    labels: {
      en: 'Istanbul Airport (IST)',
      sr: 'Aerodrom Istanbul (IST)',
      hu: 'Isztambuli repülőtér (IST)',
      es: 'Aeropuerto Estambul (IST)',
      de: 'Flughafen Istanbul (IST)',
      ru: 'Аэропорт Стамбула (IST)',
      zh: '伊斯坦布尔机场 (IST)',
    },
  },
};

function buildDynamicStartHubsForCountry(countryId: CountryId): StartHubOption[] {
  const cfg = findCountryConfigStrict(countryId);
  if (!cfg) return [];
  const cap = cfg.capitalHub;
  const coords = cap?.coords || cfg.defaultCenter;
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return [];
  const hubId = (cap?.id || `${cfg.countryCode.toLowerCase()}_capital_hub`) as Exclude<PlanStartHubId, 'live_gps'>;
  const enLabel = cap?.name?.en || `${cfg.name?.en || cfg.countryCode} Central`;
  const labels: Record<string, string> = {
    en: enLabel,
    sr: cap?.name?.sr || enLabel,
    hu: cap?.name?.hu || enLabel,
    es: cap?.name?.es || enLabel,
    de: cap?.name?.de || enLabel,
    ru: cap?.name?.ru || enLabel,
    zh: cap?.name?.zh || enLabel,
  };
  return [
    {
      id: hubId,
      coords: { lat: coords.lat, lng: coords.lng },
      labels,
      shortLabels: labels,
    },
  ];
}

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
  if (countryId === 'turkey') return 'istanbul_sultanahmet';
  if (countryId === 'serbia') return 'new_belgrade';
  return '' as Exclude<PlanStartHubId, 'live_gps'>;
}

export function getPlanStartHubsForCountry(
  countryId: CountryId = 'serbia',
  hubAvailability?: HubAvailabilityConfig | readonly string[]
): StartHubOption[] {
  const allForCountry: StartHubOption[] =
    countryId === 'serbia'
      ? [
          PLAN_START_HUBS.new_belgrade,
          PLAN_START_HUBS.expo_2027,
          PLAN_START_HUBS.city_center,
          PLAN_START_HUBS.zemun,
        ]
      : countryId === 'montenegro'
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
            : countryId === 'turkey'
              ? [
                  PLAN_START_HUBS.istanbul_sultanahmet,
                  PLAN_START_HUBS.istanbul_karakoy,
                  PLAN_START_HUBS.cappadocia_goreme,
                  PLAN_START_HUBS.izmir_ephesus,
                  PLAN_START_HUBS.istanbul_airport,
                ]
              : buildDynamicStartHubsForCountry(countryId);

  const active = allForCountry.filter((hub) => isHubIdActive(hub.id, hubAvailability));
  return active.length > 0 ? active : allForCountry;
}

export const GATE_3D_PLANNING_CONSTANTS = {
  /** Provisional minimum visit floor ratio (65% of recommended visit duration). */
  minimumVisitFloorRatio: 0.65,
  /** Provisional absolute minimum visit floor in minutes (unless raw visit is shorter). */
  absoluteMinimumVisitMins: 45,
  /** Minimum remaining time window in minutes required for an active Strict Return deadline. */
  minimumReturnWindowMins: 60,
  /** Provisional no-car pickup and traffic contingency base in minutes. */
  noCarBaseBufferMins: 15,
  /** Provisional own-vehicle parking and traffic contingency base in minutes. */
  withCarBaseBufferMins: 10,
  /** Return-leg distance threshold (km) above which the long-leg buffer applies. */
  longReturnLegThresholdKm: 15,
  /** Additional contingency buffer in minutes for return legs >= longReturnLegThresholdKm. */
  longReturnLegExtraBufferMins: 5,
  /** Preserved existing flexible single-stop overrun allowance in minutes. */
  flexibleSingleOverrunAllowanceMins: 15,
  /** Preserved existing flexible combined-stop overrun allowance in minutes. */
  flexibleCombinedOverrunAllowanceMins: 10,
} as const;

export type ReturnDeadlineInvalidReason =
  | 'invalid_format'
  | 'date_rolled_over'
  | 'dst_nonexistent'
  | 'dst_ambiguous'
  | 'past_or_now'
  | 'too_soon';

export interface ReturnDeadlineEvaluation {
  isValid: boolean;
  reason?: ReturnDeadlineInvalidReason;
  deadlineTime: string | null;
  destinationIsoDate: string;
  destinationTimeZone: string | null;
  nowTimeLabel: string;
  nowTimestampMs: number;
  deadlineTimestampMs: number | null;
  remainingMinutes: number | null;
}

export type OpeningHoursClassification =
  | 'verified_compatible'
  | 'known_closed_or_incompatible'
  | 'unverified';

export interface OpeningHoursEvaluation {
  classification: OpeningHoursClassification;
  reason: string;
}

export interface VisitDurationProfile {
  rawVisitMins: number;
  minimumVisitMins: number;
  explicitMinVisitMins: number | null;
  isFixedDuration: boolean;
  isDurationReliable: boolean;
}

export interface ContingencyBufferResult {
  bufferMins: number;
  baseBufferMins: number;
  longLegExtraMins: number;
  bufferBasis: 'walk' | 'no_car' | 'with_car';
}

export interface CuratedTimeBoxedPlanTiming {
  mode: 'flexible' | 'strict_return';
  plannedVisitMinutesByStop: number[];
  minimumVisitMinutesByStop: number[];
  transitMinutesTotal: number;
  contingencyBufferMinutes: number;
  bufferBasis: 'none' | 'walk' | 'no_car' | 'with_car';
  completeOutingMinutes: number;
  availableMinutes: number;
  flexibleOverrunMinutes: number;
  flexibleOverrunNote: string | null;
  returnDeadlineTime: string | null;
  estimatedReturnTimestampMs: number | null;
  estimatedReturnTimeLabel: string | null;
  includesBufferReassurance: string | null;
  openingHoursStatus: OpeningHoursClassification;
  openingHoursAdvisory: string | null;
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
  /** Optional destination-local 24h return deadline ("HH:MM") enabling Strict Return mode */
  returnDeadlineTime?: string | null;
  /** Optional destination-local YYYY-MM-DD when the deadline was applied (for rollover detection) */
  returnDeadlineDateIso?: string | null;
  /** Optional deterministic current instant for testing and action revalidation */
  now?: Date;
  /** Optional frozen destination-local hour (0..23) preserving ranking stability across hourly boundaries */
  rankingHour?: number;
  /** Optional frozen weather context preserving ranking stability across non-material weather updates */
  rankingWeather?: 'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy';
  /** Optional stop IDs already claimed by preserved proposals during partial backfill */
  excludeStopIds?: ReadonlySet<string> | readonly string[];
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
  timing?: CuratedTimeBoxedPlanTiming;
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
    activeHubs.find((h) => h.id === defaultHubId) ||
    PLAN_START_HUBS[defaultHubId] ||
    activeHubs[0] ||
    (countryId === 'serbia' ? PLAN_START_HUBS.new_belgrade : null);
  if (!hub) {
    return {
      coords: { lat: 0, lng: 0 },
      label: '',
      resolvedHubId: defaultHubId,
      isLiveGps: false,
    };
  }
  return {
    coords: hub.coords,
    label: hub.labels[lang] || hub.labels.en,
    resolvedHubId: hub.id,
    isLiveGps: false,
  };
}

/**
 * Computes the approved Gate 3D realistic minimum visit duration in minutes.
 * Never shortens explicitly fixed-duration experiences and respects explicit
 * minimum visit metadata when present.
 */
export function calculateRealisticMinimumVisitMins(
  rawVisitMins: number,
  explicitMinVisitMins?: number | null,
  isFixedDuration: boolean = false
): number {
  const safeRaw = Math.max(15, Math.round(rawVisitMins));
  if (isFixedDuration) return safeRaw;
  if (
    typeof explicitMinVisitMins === 'number' &&
    Number.isFinite(explicitMinVisitMins) &&
    explicitMinVisitMins >= 15
  ) {
    return Math.min(safeRaw, Math.round(explicitMinVisitMins));
  }
  const scaled = Math.round(safeRaw * GATE_3D_PLANNING_CONSTANTS.minimumVisitFloorRatio);
  return Math.min(
    safeRaw,
    Math.max(GATE_3D_PLANNING_CONSTANTS.absoluteMinimumVisitMins, scaled)
  );
}

const FIXED_DURATION_TEXT_RE =
  /\b(fixed[- ]duration|fixed\s+schedule|scheduled\s+performance|live\s+performance|theatre\s+performance|theater\s+performance|opera|symphony|concert|guided\s+tour|walking\s+tour|private\s+tour|boat\s+tour|boat\s+cruise|river\s+cruise)\b/i;

const FIXED_DURATION_FIELD_RE =
  /\b(fixed|scheduled|performance|guided\s+tour|cruise|concert|opera|show|session|workshop)\b/i;

const AMBIGUOUS_DURATION_RE =
  /\b(varies|variable|depends|flexible|tbd|unknown|seasonal|open[- ]ended|on\s+request|upon\s+request)\b/i;

/**
 * Resolves a recommendation's realistic visit duration, minimum visit floor,
 * fixed-duration status, and whether duration metadata is reliable enough
 * for Strict Return eligibility.
 */
export function resolveVisitDurationProfile(rec: Partial<Recommendation>): VisitDurationProfile {
  const anyRec = rec as Record<string, unknown>;
  const rawText = String(rec.duration || '').trim();
  const rawLower = rawText.toLowerCase();

  let explicitMinVisitMins: number | null = null;
  for (const key of ['minimumVisitDuration', 'minVisitDuration', 'minVisitMinutes']) {
    const val = anyRec[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 15) {
      explicitMinVisitMins = Math.round(val);
      break;
    }
  }
  if (explicitMinVisitMins === null && rawLower) {
    const minTextMatch = rawLower.match(
      /\b(?:min(?:imum)?\.?|at\s+least)\s*(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|sat|sata|sati|min|mins|minute|minutes|m\b)/i
    );
    if (minTextMatch) {
      const num = parseFloat(minTextMatch[1]);
      const unit = minTextMatch[2].toLowerCase();
      if (Number.isFinite(num) && num > 0) {
        const mins =
          unit.startsWith('h') || unit.startsWith('sat')
            ? Math.round(num * 60)
            : Math.round(num);
        if (mins >= 15) explicitMinVisitMins = mins;
      }
    }
  }

  const titleAndCat = `${rec.title || ''} ${rec.category || ''}`;
  const isFixedDuration =
    anyRec.fixedDuration === true ||
    anyRec.isFixedDuration === true ||
    (rawLower.length > 0 && FIXED_DURATION_FIELD_RE.test(rawLower)) ||
    FIXED_DURATION_TEXT_RE.test(titleAndCat);

  let rawVisitMins: number | null = null;
  let isDurationReliable = false;

  if (
    typeof rec.recommendedVisitDuration === 'number' &&
    Number.isFinite(rec.recommendedVisitDuration) &&
    rec.recommendedVisitDuration >= 15
  ) {
    rawVisitMins = Math.round(rec.recommendedVisitDuration);
    isDurationReliable = true;
  } else if (rawLower) {
    // Multi-day or weekend excursions must never be compressed into a short outing
    const daysMatch = rawLower.match(/\b(\d+)\s*(?:[-–to]+\s*(\d+)\s*)?(?:days?|dana|nap)\b/);
    if (daysMatch || rawLower.includes('weekend') || rawLower.includes('vikend') || rawLower.includes('overnight')) {
      const daysNum = daysMatch ? Math.max(1, parseInt(daysMatch[1], 10)) : 2;
      rawVisitMins = Math.max(480, daysNum * 480);
      isDurationReliable = true;
    } else if (rawLower.includes('full day') || rawLower.includes('ceo dan') || rawLower.includes('celodnev')) {
      rawVisitMins = 300;
      isDurationReliable = true;
    } else if (rawLower.includes('half day') || rawLower.includes('pola dana')) {
      rawVisitMins = 180;
      isDurationReliable = true;
    } else {
      const hourRange = rawLower.match(
        /(\d+(?:\.\d+)?)\s*[-–to]+\s*(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours|sat|sata|sati)\b/
      );
      if (hourRange) {
        const low = parseFloat(hourRange[1]);
        const high = parseFloat(hourRange[2]);
        if (Number.isFinite(low) && Number.isFinite(high) && low > 0 && high >= low) {
          rawVisitMins = Math.max(15, Math.round(((low + high) / 2) * 60));
          isDurationReliable = true;
        }
      }

      if (rawVisitMins === null) {
        const singleHour = rawLower.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours|sat|sata|sati)\b/);
        if (singleHour) {
          const h = parseFloat(singleHour[1]);
          if (Number.isFinite(h) && h > 0) {
            rawVisitMins = Math.max(15, Math.round(h * 60));
            isDurationReliable = true;
          }
        }
      }

      if (rawVisitMins === null) {
        const minsRange = rawLower.match(/(\d+)\s*[-–to]+\s*(\d+)\s*(?:min|mins|minute|minutes|m\b)/);
        if (minsRange) {
          const low = parseInt(minsRange[1], 10);
          const high = parseInt(minsRange[2], 10);
          if (Number.isFinite(low) && Number.isFinite(high) && low >= 15 && high >= low) {
            rawVisitMins = Math.round((low + high) / 2);
            isDurationReliable = true;
          }
        }
      }

      if (rawVisitMins === null) {
        const minsMatch = rawLower.match(/(\d+)\s*(?:min|mins|minute|minutes|m\b)/);
        if (minsMatch) {
          const m = parseInt(minsMatch[1], 10);
          if (Number.isFinite(m) && m >= 15) {
            rawVisitMins = m;
            isDurationReliable = true;
          }
        }
      }
    }

    if (isDurationReliable && AMBIGUOUS_DURATION_RE.test(rawLower)) {
      isDurationReliable = false;
    }
  }

  if (rawVisitMins === null) {
    const cat = String(rec.category || '').toLowerCase();
    if (cat.includes('gastronomy')) rawVisitMins = 95;
    else if (cat.includes('wellbeing') || cat.includes('medical')) rawVisitMins = 110;
    else if (cat.includes('history')) rawVisitMins = 85;
    else if (cat.includes('nature')) rawVisitMins = 120;
    else rawVisitMins = 90;
    isDurationReliable = false;
  }

  const minimumVisitMins = calculateRealisticMinimumVisitMins(
    rawVisitMins,
    explicitMinVisitMins,
    isFixedDuration
  );

  return {
    rawVisitMins,
    minimumVisitMins,
    explicitMinVisitMins,
    isFixedDuration,
    isDurationReliable,
  };
}

/**
 * Deterministically parses a recommendation's realistic visit duration in minutes.
 */
export function parseVisitDurationMinutes(rec: Partial<Recommendation>): number {
  return resolveVisitDurationProfile(rec).rawVisitMins;
}

/**
 * Computes the single-outing contingency buffer using the approved Gate 2
 * provisional constants. Applied once per complete outing.
 * Walking-only outings always receive the consistent 15-minute contingency
 * regardless of car availability.
 */
export function calculateContingencyBuffer(
  mobility: PlanMobilityMode,
  returnLegRoadKm: number,
  isAllWalk: boolean
): ContingencyBufferResult {
  const baseBufferMins = isAllWalk
    ? GATE_3D_PLANNING_CONSTANTS.noCarBaseBufferMins
    : mobility === 'no_car'
      ? GATE_3D_PLANNING_CONSTANTS.noCarBaseBufferMins
      : GATE_3D_PLANNING_CONSTANTS.withCarBaseBufferMins;
  const longLegExtraMins =
    !isAllWalk && returnLegRoadKm >= GATE_3D_PLANNING_CONSTANTS.longReturnLegThresholdKm
      ? GATE_3D_PLANNING_CONSTANTS.longReturnLegExtraBufferMins
      : 0;
  return {
    bufferMins: baseBufferMins + longLegExtraMins,
    baseBufferMins,
    longLegExtraMins,
    bufferBasis: isAllWalk ? 'walk' : mobility,
  };
}

/**
 * Evaluates whether an optional addition (e.g., an optional Made-in-Country stop)
 * is confirmed to fit within the remaining time of a Strict Return outing,
 * including both its visit duration and confirmed additional travel time.
 * Unknown additional travel time fails conservatively in Strict Return mode.
 */
export function canOptionalStopFitStrictReturn(
  plan: CuratedTimeBoxedPlan,
  stop: { durationMins?: number | null; additionalTravelMins?: number | null }
): boolean {
  if (!plan.timing || plan.timing.mode !== 'strict_return') {
    return true;
  }
  const durationMins = stop.durationMins;
  const additionalTravelMins = stop.additionalTravelMins;
  if (
    typeof durationMins !== 'number' ||
    !Number.isFinite(durationMins) ||
    durationMins <= 0
  ) {
    return false;
  }
  if (
    typeof additionalTravelMins !== 'number' ||
    !Number.isFinite(additionalTravelMins) ||
    additionalTravelMins < 0
  ) {
    return false;
  }
  return (
    plan.timing.completeOutingMinutes + durationMins + additionalTravelMins <=
    plan.timing.availableMinutes
  );
}

const HHMM_STRICT_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

/**
 * Formats a UTC timestamp in destination-local 24-hour HH:MM clock notation using
 * the authoritative Gate 3A destination timezone helper.
 */
export function formatDestinationClockTime(
  timestampMs: number,
  countryId: CountryId = 'serbia'
): string {
  const parts = getDestinationNowParts(countryId, new Date(timestampMs));
  return `${pad2(parts.hour)}:${pad2(parts.minute)}`;
}

/**
 * Validates an optional destination-local HH:MM return deadline against the exact
 * current instant using actual elapsed time across DST boundaries.
 * Rejects invalid formats, date rollover, nonexistent/ambiguous DST clock times,
 * past/equal deadlines, midnight wraps, and remaining windows < 60 minutes.
 */
export function validateReturnDeadline(
  deadlineTime: string | null | undefined,
  countryId: CountryId = 'serbia',
  now: Date = new Date(),
  appliedDateIso?: string | null
): ReturnDeadlineEvaluation {
  const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
  const nowMs = safeNow.getTime();
  const nowParts = getDestinationNowParts(countryId, safeNow);
  const nowTimeLabel = `${pad2(nowParts.hour)}:${pad2(nowParts.minute)}`;

  const trimmed = typeof deadlineTime === 'string' ? deadlineTime.trim() : '';
  const match = trimmed.match(HHMM_STRICT_RE);
  if (!match) {
    return {
      isValid: false,
      reason: 'invalid_format',
      deadlineTime: trimmed || null,
      destinationIsoDate: nowParts.isoDate,
      destinationTimeZone: nowParts.timeZone,
      nowTimeLabel,
      nowTimestampMs: nowMs,
      deadlineTimestampMs: null,
      remainingMinutes: null,
    };
  }

  if (appliedDateIso && appliedDateIso.trim() && appliedDateIso.trim() !== nowParts.isoDate) {
    return {
      isValid: false,
      reason: 'date_rolled_over',
      deadlineTime: trimmed,
      destinationIsoDate: nowParts.isoDate,
      destinationTimeZone: nowParts.timeZone,
      nowTimeLabel,
      nowTimestampMs: nowMs,
      deadlineTimestampMs: null,
      remainingMinutes: null,
    };
  }

  const targetHour = Number(match[1]);
  const targetMinute = Number(match[2]);

  // Compute exact UTC offset of `now` in destination timezone (in whole minutes)
  const nowMinuteFlooredMs = Math.floor(nowMs / 60000) * 60000;
  const nowLocalAsUtcMs = Date.UTC(
    nowParts.year,
    nowParts.month - 1,
    nowParts.day,
    nowParts.hour,
    nowParts.minute,
    0,
    0
  );
  const nowOffsetMins = Math.round((nowLocalAsUtcMs - nowMinuteFlooredMs) / 60000);
  const targetLocalAsUtcMs = Date.UTC(
    nowParts.year,
    nowParts.month - 1,
    nowParts.day,
    targetHour,
    targetMinute,
    0,
    0
  );

  // Probe candidate UTC offsets around nowOffsetMins to detect exact DST transitions,
  // nonexistent spring-forward wall times, and ambiguous fall-back wall times.
  const matchingInstantsSet = new Set<number>();
  for (const deltaOffsetMins of [-120, -60, -30, 0, 30, 60, 120]) {
    const candOffsetMins = nowOffsetMins + deltaOffsetMins;
    const candMs = targetLocalAsUtcMs - candOffsetMins * 60000;
    const probe = getDestinationNowParts(countryId, new Date(candMs));
    if (
      probe.isoDate === nowParts.isoDate &&
      probe.hour === targetHour &&
      probe.minute === targetMinute
    ) {
      matchingInstantsSet.add(candMs);
    }
  }

  const matchingInstants = [...matchingInstantsSet].sort((a, b) => a - b);

  if (matchingInstants.length === 0) {
    return {
      isValid: false,
      reason: 'dst_nonexistent',
      deadlineTime: trimmed,
      destinationIsoDate: nowParts.isoDate,
      destinationTimeZone: nowParts.timeZone,
      nowTimeLabel,
      nowTimestampMs: nowMs,
      deadlineTimestampMs: null,
      remainingMinutes: null,
    };
  }

  if (matchingInstants.length > 1) {
    return {
      isValid: false,
      reason: 'dst_ambiguous',
      deadlineTime: trimmed,
      destinationIsoDate: nowParts.isoDate,
      destinationTimeZone: nowParts.timeZone,
      nowTimeLabel,
      nowTimestampMs: nowMs,
      deadlineTimestampMs: null,
      remainingMinutes: null,
    };
  }

  const deadlineMs = matchingInstants[0];
  if (deadlineMs <= nowMs) {
    return {
      isValid: false,
      reason: 'past_or_now',
      deadlineTime: trimmed,
      destinationIsoDate: nowParts.isoDate,
      destinationTimeZone: nowParts.timeZone,
      nowTimeLabel,
      nowTimestampMs: nowMs,
      deadlineTimestampMs: deadlineMs,
      remainingMinutes: Math.floor((deadlineMs - nowMs) / 60000),
    };
  }

  const remainingMinutes = Math.floor((deadlineMs - nowMs) / 60000);
  if (remainingMinutes < GATE_3D_PLANNING_CONSTANTS.minimumReturnWindowMins) {
    return {
      isValid: false,
      reason: 'too_soon',
      deadlineTime: trimmed,
      destinationIsoDate: nowParts.isoDate,
      destinationTimeZone: nowParts.timeZone,
      nowTimeLabel,
      nowTimestampMs: nowMs,
      deadlineTimestampMs: deadlineMs,
      remainingMinutes,
    };
  }

  return {
    isValid: true,
    deadlineTime: trimmed,
    destinationIsoDate: nowParts.isoDate,
    destinationTimeZone: nowParts.timeZone,
    nowTimeLabel,
    nowTimestampMs: nowMs,
    deadlineTimestampMs: deadlineMs,
    remainingMinutes,
  };
}

export interface SameDayReturnDeadlineAvailability {
  hasValidSameDayDeadline: boolean;
  suggestedDeadlineTime: string | null;
  latestValidDeadlineTime: string | null;
  destinationIsoDate: string;
  destinationTimeZone: string | null;
  nowTimeLabel: string;
}

function formatMinutesAsHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(totalMinutes)));
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

/**
 * Determines whether any valid same-day return deadline (>= 60 min from now,
 * <= 23:59 destination-local time, valid across DST transitions) remains today,
 * and computes a guaranteed-valid suggested default time (or null if none remains).
 * Never rolls over to tomorrow and never suggests a past or invalid deadline.
 */
export function getSameDayReturnDeadlineAvailability(
  countryId: CountryId = 'serbia',
  now: Date = new Date()
): SameDayReturnDeadlineAvailability {
  const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
  const nowParts = getDestinationNowParts(countryId, safeNow);
  const nowTimeLabel = `${pad2(nowParts.hour)}:${pad2(nowParts.minute)}`;

  // Find latest valid same-day wall time (normally 23:59; probes backwards if DST anomaly)
  let latestValidDeadlineTime: string | null = null;
  for (let m = 23 * 60 + 59; m >= nowParts.minutesSinceMidnight + GATE_3D_PLANNING_CONSTANTS.minimumReturnWindowMins; m--) {
    const candidate = formatMinutesAsHHMM(m);
    if (validateReturnDeadline(candidate, countryId, safeNow).isValid) {
      latestValidDeadlineTime = candidate;
      break;
    }
    // Outside rare late-night DST transitions, if 23:59 already failed too_soon/past_or_now,
    // no earlier time today can be valid either.
    const evalRes = validateReturnDeadline(candidate, countryId, safeNow);
    if (evalRes.reason === 'too_soon' || evalRes.reason === 'past_or_now') {
      break;
    }
  }

  if (!latestValidDeadlineTime) {
    return {
      hasValidSameDayDeadline: false,
      suggestedDeadlineTime: null,
      latestValidDeadlineTime: null,
      destinationIsoDate: nowParts.isoDate,
      destinationTimeZone: nowParts.timeZone,
      nowTimeLabel,
    };
  }

  // Prefer +2h rounded up to next 30-min mark (capped at 23:30), then 23:45, then latest valid same-day time.
  // Every candidate is strictly verified via validateReturnDeadline so no past/invalid/DST time is ever suggested.
  const preferredMinutes: number[] = [];
  const rawTwoHours = nowParts.minutesSinceMidnight + 120;
  const roundedThirty = Math.ceil(rawTwoHours / 30) * 30;
  if (roundedThirty <= 23 * 60 + 30) preferredMinutes.push(roundedThirty);
  preferredMinutes.push(23 * 60 + 30, 23 * 60 + 45, 23 * 60 + 59);

  let suggestedDeadlineTime: string | null = null;
  for (const mins of preferredMinutes) {
    if (mins > 23 * 60 + 59) continue;
    const candidate = formatMinutesAsHHMM(mins);
    if (validateReturnDeadline(candidate, countryId, safeNow).isValid) {
      suggestedDeadlineTime = candidate;
      break;
    }
  }

  if (!suggestedDeadlineTime) {
    suggestedDeadlineTime = latestValidDeadlineTime;
  }

  return {
    hasValidSameDayDeadline: true,
    suggestedDeadlineTime,
    latestValidDeadlineTime,
    destinationIsoDate: nowParts.isoDate,
    destinationTimeZone: nowParts.timeZone,
    nowTimeLabel,
  };
}

const WEEKDAY_TOKEN_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  sundays: 0,
  mon: 1,
  monday: 1,
  mondays: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  tuesdays: 2,
  wed: 3,
  wednesday: 3,
  wednesdays: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  thursdays: 4,
  fri: 5,
  friday: 5,
  fridays: 5,
  sat: 6,
  saturday: 6,
  saturdays: 6,
};

const MONTH_TOKEN_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const AMBIGUOUS_OPENING_HOURS_RE =
  /\b(outside\s+prayer|by\s+appointment|appointment\s+only|varies|variable|festival|weather\s+permitting|check\s+website|on\s+request|upon\s+request|irregular|seasonal\s+hours)\b/i;

const weekdayDtfCache = new Map<string, Intl.DateTimeFormat>();

function getDestinationWeekday(timestampMs: number, countryId: CountryId): number {
  const tz = resolveDestinationTimeZone(countryId);
  const key = tz || '__device_local__';
  let fmt = weekdayDtfCache.get(key);
  if (!fmt) {
    const opts: Intl.DateTimeFormatOptions = { weekday: 'short' };
    if (tz) opts.timeZone = tz;
    fmt = new Intl.DateTimeFormat('en-US', opts);
    weekdayDtfCache.set(key, fmt);
  }
  const label = fmt.format(new Date(timestampMs)).toLowerCase().slice(0, 3);
  return WEEKDAY_TOKEN_MAP[label] ?? new Date(timestampMs).getDay();
}

function expandWeekdaySpec(spec: string): number[] | null {
  const clean = spec.trim().toLowerCase();
  if (!clean) return null;
  if (clean === 'daily' || clean === 'every day' || clean === 'everyday' || clean === 'all days') {
    return [0, 1, 2, 3, 4, 5, 6];
  }
  const rangeMatch = clean.match(/^([a-z]+)\s*[-–to]+\s*([a-z]+)$/);
  if (rangeMatch) {
    const start = WEEKDAY_TOKEN_MAP[rangeMatch[1]];
    const end = WEEKDAY_TOKEN_MAP[rangeMatch[2]];
    if (start === undefined || end === undefined) return null;
    const days: number[] = [];
    let cur = start;
    for (let i = 0; i < 7; i++) {
      days.push(cur);
      if (cur === end) break;
      cur = (cur + 1) % 7;
    }
    return days;
  }
  const single = WEEKDAY_TOKEN_MAP[clean];
  if (single !== undefined) return [single];
  return null;
}

function parseClockToMinutes(clockStr: string, allow24: boolean = false): number | null {
  const m = clockStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isInteger(h) || !Number.isInteger(min) || min < 0 || min > 59) return null;
  if (allow24 && h === 24 && min === 0) return 1440;
  if (h < 0 || h > 23) return null;
  return h * 60 + min;
}

function parseTimeInterval(rangeStr: string): { openMins: number; closeMins: number } | null {
  const m = rangeStr.trim().match(/^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/);
  if (!m) return null;
  const openMins = parseClockToMinutes(m[1], false);
  const closeMins = parseClockToMinutes(m[2], true);
  if (openMins === null || closeMins === null || closeMins <= openMins) return null;
  return { openMins, closeMins };
}

function isMonthInRange(month: number, startMonth: number, endMonth: number): boolean {
  if (startMonth <= endMonth) return month >= startMonth && month <= endMonth;
  return month >= startMonth || month <= endMonth;
}

/**
 * Evaluates a recommendation's structured practicalInfo.opening_hours against the proposed
 * destination-local arrival and visit-completion interval.
 * Uses three honest classifications: verified_compatible, known_closed_or_incompatible,
 * and unverified. Populated ambiguous text never falsely certifies availability,
 * and descriptive prose fields (e.g. bestTimeToVisit) are never interpreted as opening hours.
 *
 * - `strict_immediate`: visit must begin at arrivalTimestampMs and finish before closing.
 * - `flexible_today`: today must not be a closed weekday, arrival must remain on the same
 *   destination calendar day, and the remaining same-day open window must fit plannedVisitMins.
 */
export function evaluateOpeningHoursForVisit(
  rec: Partial<Recommendation>,
  countryId: CountryId,
  arrivalTimestampMs: number,
  plannedVisitMins: number,
  mode: 'strict_immediate' | 'flexible_today' = 'strict_immediate',
  referenceIsoDate?: string
): OpeningHoursEvaluation {
  const rawField = rec.practicalInfo?.opening_hours as unknown;
  if (!rawField) {
    return { classification: 'unverified', reason: 'missing_opening_hours' };
  }

  const safeVisitMins = Math.max(0, Math.round(plannedVisitMins));
  const arrivalParts = getDestinationNowParts(countryId, new Date(arrivalTimestampMs));
  const visitEndTimestampMs = arrivalTimestampMs + safeVisitMins * 60000;
  const endParts = getDestinationNowParts(countryId, new Date(visitEndTimestampMs));
  const weekday = getDestinationWeekday(arrivalTimestampMs, countryId);
  const crossesMidnight = endParts.isoDate !== arrivalParts.isoDate;
  const arrivalRolledPastReferenceDay =
    mode === 'flexible_today' && Boolean(referenceIsoDate) && arrivalParts.isoDate !== referenceIsoDate;

  const fitsInterval = (interval: { openMins: number; closeMins: number }): boolean => {
    if (mode === 'flexible_today') {
      if (arrivalRolledPastReferenceDay) return false;
      const earliestStartMins = Math.max(arrivalParts.minutesSinceMidnight, interval.openMins);
      return earliestStartMins + safeVisitMins <= interval.closeMins;
    }
    return (
      !crossesMidnight &&
      arrivalParts.minutesSinceMidnight >= interval.openMins &&
      endParts.minutesSinceMidnight <= interval.closeMins
    );
  };

  // Support simple structured weekday-map object if present
  if (typeof rawField === 'object' && rawField !== null && !Array.isArray(rawField)) {
    const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const targetKey = dayKeys[weekday];
    const obj = rawField as Record<string, unknown>;
    const matchedVal = Object.entries(obj).find(
      ([k]) => WEEKDAY_TOKEN_MAP[k.trim().toLowerCase()] === weekday || k.trim().toLowerCase() === targetKey
    )?.[1];
    if (typeof matchedVal === 'string') {
      return evaluateOpeningHoursForVisit(
        { practicalInfo: { opening_hours: `${targetKey}: ${matchedVal}` } },
        countryId,
        arrivalTimestampMs,
        plannedVisitMins,
        mode,
        referenceIsoDate
      );
    }
    return { classification: 'unverified', reason: 'unrecognized_structured_hours' };
  }

  if (typeof rawField !== 'string') {
    return { classification: 'unverified', reason: 'unsupported_opening_hours_type' };
  }

  const raw = rawField.trim();
  if (!raw) {
    return { classification: 'unverified', reason: 'empty_opening_hours' };
  }

  if (AMBIGUOUS_OPENING_HOURS_RE.test(raw)) {
    return { classification: 'unverified', reason: 'ambiguous_opening_hours' };
  }

  if (/^(?:24\/7|open\s+24\s+hours?|00:00\s*[-–]\s*24:00)$/i.test(raw)) {
    return { classification: 'verified_compatible', reason: 'open_24_hours' };
  }

  // Handle unambiguous bare range (e.g. "09:00-18:00" or "Daily: 09:00–18:00")
  const bareMatch = raw.match(/^(?:daily\s*:?\s*)?(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2})$/i);
  if (bareMatch) {
    const interval = parseTimeInterval(bareMatch[1]);
    if (!interval) return { classification: 'unverified', reason: 'unparseable_bare_range' };
    if (fitsInterval(interval)) {
      return { classification: 'verified_compatible', reason: 'within_daily_hours' };
    }
    return { classification: 'known_closed_or_incompatible', reason: 'outside_daily_hours' };
  }

  // Handle seasonal split: e.g. "Wed-Sun: 10:00–18:00 (May–Sep) / 10:00–16:00 (Oct–Apr)"
  const seasonalMatch = raw.match(
    /^([a-z\s\-–]+?)\s*:\s*(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2})\s*\(([a-z]+)\s*[-–]\s*([a-z]+)\)\s*\/\s*(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2})\s*\(([a-z]+)\s*[-–]\s*([a-z]+)\)$/i
  );
  if (seasonalMatch) {
    const days = expandWeekdaySpec(seasonalMatch[1]);
    const intA = parseTimeInterval(seasonalMatch[2]);
    const mA1 = MONTH_TOKEN_MAP[seasonalMatch[3].toLowerCase()];
    const mA2 = MONTH_TOKEN_MAP[seasonalMatch[4].toLowerCase()];
    const intB = parseTimeInterval(seasonalMatch[5]);
    const mB1 = MONTH_TOKEN_MAP[seasonalMatch[6].toLowerCase()];
    const mB2 = MONTH_TOKEN_MAP[seasonalMatch[7].toLowerCase()];
    if (days && intA && intB && mA1 && mA2 && mB1 && mB2) {
      if (!days.includes(weekday)) {
        return { classification: 'known_closed_or_incompatible', reason: 'outside_seasonal_open_days' };
      }
      const activeInterval = isMonthInRange(arrivalParts.month, mA1, mA2)
        ? intA
        : isMonthInRange(arrivalParts.month, mB1, mB2)
          ? intB
          : null;
      if (!activeInterval) {
        return { classification: 'unverified', reason: 'month_not_covered_by_seasonal_rule' };
      }
      if (fitsInterval(activeInterval)) {
        return { classification: 'verified_compatible', reason: 'within_seasonal_hours' };
      }
      return { classification: 'known_closed_or_incompatible', reason: 'outside_seasonal_hours' };
    }
    return { classification: 'unverified', reason: 'unparseable_seasonal_hours' };
  }

  // Extract inline parenthetical day overrides (e.g., "(Thu: 12:00–20:00)") to apply after base clauses
  const overrideClauses: string[] = [];
  const withoutParens = raw.replace(/\(([^)]+)\)/g, (_m, inner: string) => {
    overrideClauses.push(inner.trim());
    return '';
  });

  const baseClauses = withoutParens
    .split(/[,;]+/)
    .map((c) => c.trim())
    .filter(Boolean);

  type DaySchedule = { closed: true } | { closed: false; openMins: number; closeMins: number };
  const scheduleByDay = new Map<number, DaySchedule>();
  let hasUnrecognizedClause = false;

  const parseAndApplyClause = (clause: string) => {
    // Pattern 1: "Closed Mon" / "Closed Mondays" / "Closed on Tue"
    const closedPrefix = clause.match(/^closed\s+(?:on\s+)?([a-z\s\-–]+)$/i);
    if (closedPrefix) {
      const days = expandWeekdaySpec(closedPrefix[1]);
      if (days) {
        for (const d of days) scheduleByDay.set(d, { closed: true });
        return;
      }
    }

    // Pattern 2: "<DaySpec>: Closed" or "<DaySpec> Closed"
    const closedSuffix = clause.match(/^([a-z\s\-–]+?)\s*:?\s*closed$/i);
    if (closedSuffix) {
      const days = expandWeekdaySpec(closedSuffix[1]);
      if (days) {
        for (const d of days) scheduleByDay.set(d, { closed: true });
        return;
      }
    }

    // Pattern 3: "<DaySpec>: HH:MM-HH:MM" or "<DaySpec> HH:MM-HH:MM"
    const dayRange = clause.match(/^([a-z\s\-–]+?)\s*:?\s*(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2})$/i);
    if (dayRange) {
      const days = expandWeekdaySpec(dayRange[1]);
      const interval = parseTimeInterval(dayRange[2]);
      if (days && interval) {
        for (const d of days) {
          scheduleByDay.set(d, { closed: false, ...interval });
        }
        return;
      }
    }

    hasUnrecognizedClause = true;
  };

  for (const clause of baseClauses) parseAndApplyClause(clause);
  for (const clause of overrideClauses) parseAndApplyClause(clause);

  const todayEntry = scheduleByDay.get(weekday);
  if (todayEntry?.closed) {
    return { classification: 'known_closed_or_incompatible', reason: 'closed_weekday' };
  }

  if (hasUnrecognizedClause || !todayEntry) {
    return { classification: 'unverified', reason: hasUnrecognizedClause ? 'unrecognized_clause' : 'weekday_not_specified' };
  }

  if (fitsInterval(todayEntry)) {
    return { classification: 'verified_compatible', reason: 'within_opening_hours' };
  }

  return { classification: 'known_closed_or_incompatible', reason: 'outside_opening_hours' };
}

export function getOpeningHoursUnverifiedAdvisory(language: string): string {
  const lang = getLang(language);
  const map: Record<string, string> = {
    en: 'Opening hours not verified. Confirm before departure.',
    sr: 'Radno vreme nije potvrđeno. Proverite pre polaska.',
    hu: 'A nyitvatartás nincs megerősítve. Indulás előtt ellenőrizze.',
    de: 'Öffnungszeiten nicht bestätigt. Vor der Abreise prüfen.',
    es: 'Horario no verificado. Confirma antes de salir.',
    ru: 'Часы работы не подтверждены. Уточните перед выездом.',
    zh: '开放时间未核实，出发前请先确认。',
  };
  return map[lang] || map.en;
}

export function getFlexibleOverrunDisclosure(overrunMins: number, language: string): string {
  const mins = Math.max(1, Math.round(overrunMins));
  const lang = getLang(language);
  switch (lang) {
    case 'sr':
      return `Približno ${mins} minuta iznad izabranog vremena.`;
    case 'hu':
      return `Körülbelül ${mins} perccel hosszabb a választott időkeretnél.`;
    case 'de':
      return `Etwa ${mins} Minuten über Ihrer gewählten Zeit.`;
    case 'es':
      return `Aproximadamente ${mins} minutos más allá del tiempo seleccionado.`;
    case 'ru':
      return `Примерно на ${mins} мин дольше выбранного времени.`;
    case 'zh':
      return `预计超出所选时间约 ${mins} 分钟。`;
    default:
      return `Approximately ${mins} minutes beyond your selected time.`;
  }
}

export function getReturnBufferReassurance(language: string): string {
  const lang = getLang(language);
  const map: Record<string, string> = {
    en: 'Includes a return buffer. Arrival times are estimates.',
    sr: 'Uključuje rezervu za povratak. Vremena povratka su okvirna.',
    hu: 'Tartalmaz visszaúti tartalékidőt. Az érkezési idők becslések.',
    de: 'Enthält einen Rückkehrpuffer. Ankunftszeiten sind Schätzwerte.',
    es: 'Incluye margen de regreso. Las horas de llegada son estimaciones.',
    ru: 'Включает запас времени на возврат. Время прибытия ориентировочное.',
    zh: '已包含返程缓冲时间，到达时间为估算值。',
  };
  return map[lang] || map.en;
}

/**
 * Revalidates a previously generated outing against a fresh clock instant
 * immediately before saving or opening the partner tailoring flow.
 */
export function revalidateCuratedPlanFeasibility(
  plan: CuratedTimeBoxedPlan,
  request: Pick<
    TimeBoxedPlanRequest,
    'countryId' | 'hours' | 'returnDeadlineTime' | 'returnDeadlineDateIso'
  >,
  now: Date = new Date()
): {
  feasible: boolean;
  reason?:
    | ReturnDeadlineInvalidReason
    | 'exceeds_remaining_time'
    | 'closed_or_closing'
    | 'unreliable_duration';
  remainingMinutes?: number;
} {
  if (!request.returnDeadlineTime || !request.returnDeadlineTime.trim()) {
    return { feasible: true };
  }

  const countryId: CountryId = request.countryId || 'serbia';
  const deadlineEval = validateReturnDeadline(
    request.returnDeadlineTime,
    countryId,
    now,
    request.returnDeadlineDateIso
  );
  if (!deadlineEval.isValid || deadlineEval.remainingMinutes === null) {
    return {
      feasible: false,
      reason: deadlineEval.reason || 'past_or_now',
      remainingMinutes: deadlineEval.remainingMinutes ?? undefined,
    };
  }

  const availableMinutes = Math.min(request.hours * 60, deadlineEval.remainingMinutes);
  const completeMins = plan.timing?.completeOutingMinutes ?? plan.totalMinutes;
  if (completeMins > availableMinutes) {
    return {
      feasible: false,
      reason: 'exceeds_remaining_time',
      remainingMinutes: deadlineEval.remainingMinutes,
    };
  }

  // Re-check opening hours for each stop against the fresh clock instant
  const nowMs = deadlineEval.nowTimestampMs;
  const legSummaries = plan.legSummaries || [];
  const plannedVisits = plan.timing?.plannedVisitMinutesByStop || [];
  let cursorMins = 0;

  for (let i = 0; i < plan.stops.length; i++) {
    const stop = plan.stops[i];
    const durProfile = resolveVisitDurationProfile(stop);
    if (!durProfile.isDurationReliable) {
      return {
        feasible: false,
        reason: 'unreliable_duration',
        remainingMinutes: deadlineEval.remainingMinutes,
      };
    }
    const legMins = i === 0 ? plan.outboundMinutes : (legSummaries[i]?.mins ?? 0);
    cursorMins += legMins;
    const visitMins = plannedVisits[i] ?? durProfile.minimumVisitMins;
    const ohEval = evaluateOpeningHoursForVisit(
      stop,
      countryId,
      nowMs + cursorMins * 60000,
      visitMins
    );
    if (ohEval.classification === 'known_closed_or_incompatible') {
      return {
        feasible: false,
        reason: 'closed_or_closing',
        remainingMinutes: deadlineEval.remainingMinutes,
      };
    }
    cursorMins += visitMins;
  }

  return {
    feasible: true,
    remainingMinutes: deadlineEval.remainingMinutes,
  };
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
  // Never round down below actual complete outing minutes (prevents disguising overruns)
  const exactMins = Math.max(1, Math.ceil(totalMinutes));
  const hours = Math.floor(exactMins / 60);
  const mins = exactMins % 60;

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
  // Never round down below actual complete outing minutes (prevents disguising overruns)
  const exactMins = Math.max(1, Math.ceil(totalMinutes));
  const hours = Math.floor(exactMins / 60);
  const mins = exactMins % 60;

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

  // Prevent Serbia-specific editorial phrases from firing on Turkey or other non-Serbia destinations
  if (countryId !== 'serbia') {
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
              : countryId === 'turkey'
                ? 'Törökországi kirándulás'
                : countryId === 'serbia'
                  ? 'Szerbiai kirándulás'
                  : 'Kurátori kirándulás'
        : countryId === 'montenegro'
          ? 'Montenegro Outing'
          : countryId === 'croatia'
            ? 'Croatia Outing'
            : countryId === 'hungary'
              ? 'Hungary Outing'
              : countryId === 'turkey'
                ? 'Turkey Outing'
                : countryId === 'serbia'
                  ? 'Serbia Outing'
                  : 'Curated Outing';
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
  const nowDate = request.now && !Number.isNaN(request.now.getTime()) ? request.now : new Date();

  // Optional Strict Return deadline mode (evaluated ONLY when returnDeadlineTime is provided)
  const hasDeadlineInput =
    typeof request.returnDeadlineTime === 'string' && request.returnDeadlineTime.trim().length > 0;
  const deadlineEval: ReturnDeadlineEvaluation | null = hasDeadlineInput
    ? validateReturnDeadline(
        request.returnDeadlineTime,
        countryId,
        nowDate,
        request.returnDeadlineDateIso
      )
    : null;
  // Never silently replace an invalid or expired Strict Return deadline with unrestricted flexible outings
  if (deadlineEval && !deadlineEval.isValid) {
    return [];
  }
  const isStrictReturn = Boolean(deadlineEval && deadlineEval.isValid && deadlineEval.remainingMinutes !== null);
  const availableMinutes = isStrictReturn
    ? Math.min(windowMinutes, deadlineEval!.remainingMinutes!)
    : windowMinutes;
  const nowDestinationParts = getDestinationNowParts(countryId, nowDate);
  const activeMonth =
    typeof request.targetMonth === 'number' && request.targetMonth >= 1 && request.targetMonth <= 12
      ? Math.round(request.targetMonth)
      : nowDestinationParts.month;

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

  const activeCountryIso =
    findCountryConfigStrict(countryId)?.countryCode?.toUpperCase() || '';
  const WEEKDAY_NAMES = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ] as const;
  const destinationWeekdayName = WEEKDAY_NAMES[getDestinationWeekday(nowDate.getTime(), countryId)] || 'Tuesday';
  const effectiveRankingHour =
    typeof request.rankingHour === 'number' &&
    Number.isInteger(request.rankingHour) &&
    request.rankingHour >= 0 &&
    request.rankingHour <= 23
      ? request.rankingHour
      : nowDestinationParts.hour;
  const effectiveRankingWeather: 'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy' =
    request.rankingWeather || request.currentWeather || 'Sunny';
  const excludedStopSet: ReadonlySet<string> | null = request.excludeStopIds
    ? request.excludeStopIds instanceof Set
      ? request.excludeStopIds
      : new Set(request.excludeStopIds)
    : null;

  interface ScoredCandidate {
    rec: Recommendation;
    coords: { lat: number; lng: number };
    durationProfile: VisitDurationProfile;
    soloPlannedVisitMins: number;
    soloBuffer: ContingencyBufferResult | null;
    soloOpeningHours: OpeningHoursEvaluation | null;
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
    if (excludedStopSet && excludedStopSet.has(rec.id)) continue;

    // Never allow an explicit wrong-country recommendation into another country's outings
    const rawRecCountry = typeof rec.countryCode === 'string' ? rec.countryCode.trim().toUpperCase() : '';
    if (rawRecCountry && (!activeCountryIso || rawRecCountry !== activeCountryIso)) {
      continue;
    }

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

    const durationProfile = resolveVisitDurationProfile(rec);

    // Fail conservatively in Strict Return mode when visit duration cannot be reliably established
    if (isStrictReturn && !durationProfile.isDurationReliable) {
      continue;
    }

    const soloAllWalk = outbound.mode === 'walk';
    const soloBuffer: ContingencyBufferResult | null = isStrictReturn
      ? calculateContingencyBuffer(request.mobility, outbound.roadKm, soloAllWalk)
      : null;
    const soloBufferMins = soloBuffer ? soloBuffer.bufferMins : 0;
    const soloTransitAndBuffer = outbound.mins * 2 + soloBufferMins;

    let soloPlannedVisitMins: number;
    if (isStrictReturn) {
      // Zero overrun allowance: completeOutingMinutes <= availableMinutes
      const maxVisitFit = availableMinutes - soloTransitAndBuffer;
      if (maxVisitFit < durationProfile.minimumVisitMins) continue;
      soloPlannedVisitMins = durationProfile.isFixedDuration
        ? durationProfile.rawVisitMins
        : Math.min(durationProfile.rawVisitMins, maxVisitFit);
      if (soloTransitAndBuffer + soloPlannedVisitMins > availableMinutes) continue;
    } else {
      // Flexible mode: preserve recommended visit duration when window allows, never compress below realistic minimum,
      // and keep existing 15-min single-stop flexible allowance only when needed (transparently disclosed).
      const fitWithinWindow = windowMinutes - soloTransitAndBuffer;
      const fitWithAllowance =
        windowMinutes + GATE_3D_PLANNING_CONSTANTS.flexibleSingleOverrunAllowanceMins - soloTransitAndBuffer;
      if (fitWithAllowance < durationProfile.minimumVisitMins) continue;
      if (durationProfile.isFixedDuration) {
        if (durationProfile.rawVisitMins > fitWithAllowance) continue;
        soloPlannedVisitMins = durationProfile.rawVisitMins;
      } else if (fitWithinWindow >= durationProfile.rawVisitMins) {
        soloPlannedVisitMins = durationProfile.rawVisitMins;
      } else if (fitWithinWindow >= durationProfile.minimumVisitMins) {
        soloPlannedVisitMins = fitWithinWindow;
      } else {
        soloPlannedVisitMins = durationProfile.minimumVisitMins;
      }
    }

    const roundTripTotalMins = soloTransitAndBuffer + soloPlannedVisitMins;

    // Structured opening-hours check:
    // - Strict Return: must be open across exact arrival-to-completion interval.
    // - Flexible: excludes venues whose structured opening_hours confirm they are closed today
    //   or already past their last possible visit window today (never parses descriptive prose).
    const soloOpeningHours = evaluateOpeningHoursForVisit(
      rec,
      countryId,
      (isStrictReturn ? deadlineEval!.nowTimestampMs : nowDate.getTime()) + outbound.mins * 60000,
      soloPlannedVisitMins,
      isStrictReturn ? 'strict_immediate' : 'flexible_today',
      nowDestinationParts.isoDate
    );
    if (soloOpeningHours.classification === 'known_closed_or_incompatible') {
      continue;
    }

    const engineScore = scoreRecommendation(rec, {
      budget: request.budget ?? 120,
      time: request.hours,
      days: '1-2',
      timeOfDay: 'Any',
      selectedCategories: request.selectedCategories || [],
      currentWeather: effectiveRankingWeather,
      currentDayOfWeek: destinationWeekdayName,
      currentTimeMinutes: effectiveRankingHour * 60,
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
    const isInclementWeather = effectiveRankingWeather === 'Rainy' || effectiveRankingWeather === 'Snowy';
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
        isAllWalk: soloAllWalk,
      },
      budgetEur: activeBudgetEur,
    });

    eligible.push({
      rec,
      coords,
      durationProfile,
      soloPlannedVisitMins,
      soloBuffer,
      soloOpeningHours,
      outbound,
      roundTripTotalMins,
      score: engineScore + proximityBonus + evergreenPenalty + seasonalAdjustment + recoveryAdjustment,
      primaryCat,
      inSeason,
      parsedCost,
      soloBudgetEval,
    });
  }

  eligible.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.001) return b.score - a.score;
    const idA = String(a.rec.id || '');
    const idB = String(b.rec.id || '');
    if (idA !== idB) return idA < idB ? -1 : 1;
    return 0;
  });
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

  const allocatePairVisits = (
    p1: VisitDurationProfile,
    p2: VisitDurationProfile,
    visitBudget: number
  ): [number, number] | null => {
    const minSum = p1.minimumVisitMins + p2.minimumVisitMins;
    if (visitBudget < minSum) return null;
    let v1 = p1.minimumVisitMins;
    let v2 = p2.minimumVisitMins;
    const slack = visitBudget - minSum;
    const cap1 = p1.isFixedDuration ? 0 : Math.max(0, p1.rawVisitMins - v1);
    const cap2 = p2.isFixedDuration ? 0 : Math.max(0, p2.rawVisitMins - v2);
    const totalCap = cap1 + cap2;
    if (slack > 0 && totalCap > 0) {
      if (slack >= totalCap) {
        v1 += cap1;
        v2 += cap2;
      } else {
        const add1 = Math.min(cap1, Math.round((slack * cap1) / totalCap));
        const add2 = Math.min(cap2, slack - add1);
        const rem = slack - add1 - add2;
        v1 += add1 + Math.min(cap1 - add1, rem);
        v2 += add2;
      }
    }
    return [v1, v2];
  };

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
      let plannedVisitMinsByStop: number[] = [primary.soloPlannedVisitMins];
      let minimumVisitMinsByStop: number[] = [primary.durationProfile.minimumVisitMins];
      let totalMinutes = primary.roundTripTotalMins;
      let returnLeg = primary.outbound;
      let interStopLeg: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number } | null = null;
      let outingBudgetEval: OutingBudgetEvaluation = primary.soloBudgetEval;
      let activeBuffer: ContingencyBufferResult | null = primary.soloBuffer;
      let openingHoursStatus: OpeningHoursClassification =
        primary.soloOpeningHours?.classification ?? 'unverified';

      // For 4h+ windows, opportunistically pair with a nearby complementary stop (different category)
      // while preserving active budget tier, realistic visit minimums, Strict Return ceiling, and opening hours.
      if (request.hours >= 4) {
        let bestPair: {
          cand: ScoredCandidate;
          hop: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number };
          ret: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number };
          visit1: number;
          visit2: number;
          combinedMins: number;
          buffer: ContingencyBufferResult | null;
          openingHoursStatus: OpeningHoursClassification;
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
          const pairAllWalk =
            primary.outbound.mode === 'walk' && hop.mode === 'walk' && ret.mode === 'walk';
          const pairBuffer: ContingencyBufferResult | null = isStrictReturn
            ? calculateContingencyBuffer(request.mobility, ret.roadKm, pairAllWalk)
            : null;
          const pairBufferMins = pairBuffer ? pairBuffer.bufferMins : 0;
          const pairTransitAndBuffer = primary.outbound.mins + hop.mins + ret.mins + pairBufferMins;

          let allocated: [number, number] | null = null;
          if (isStrictReturn) {
            allocated = allocatePairVisits(
              primary.durationProfile,
              second.durationProfile,
              availableMinutes - pairTransitAndBuffer
            );
          } else {
            // Flexible mode: try fitting strictly within windowMinutes first; use preserved +10m allowance only if needed
            allocated = allocatePairVisits(
              primary.durationProfile,
              second.durationProfile,
              windowMinutes - pairTransitAndBuffer
            );
            if (!allocated) {
              const withAllowance =
                windowMinutes +
                GATE_3D_PLANNING_CONSTANTS.flexibleCombinedOverrunAllowanceMins -
                pairTransitAndBuffer;
              if (
                withAllowance >=
                primary.durationProfile.minimumVisitMins + second.durationProfile.minimumVisitMins
              ) {
                allocated = [
                  primary.durationProfile.minimumVisitMins,
                  second.durationProfile.minimumVisitMins,
                ];
              }
            }
          }

          if (!allocated) continue;
          const [visit1, visit2] = allocated;
          const combinedMins = pairTransitAndBuffer + visit1 + visit2;

          if (isStrictReturn) {
            if (combinedMins > availableMinutes) continue;
          } else if (
            combinedMins >
            windowMinutes + GATE_3D_PLANNING_CONSTANTS.flexibleCombinedOverrunAllowanceMins
          ) {
            continue;
          }

          // Re-verify structured opening hours for both stops at their sequential arrival & finish intervals
          const pairOhMode = isStrictReturn ? 'strict_immediate' : 'flexible_today';
          const baseStartMs = isStrictReturn ? deadlineEval!.nowTimestampMs : nowDate.getTime();
          const stop1ArrivalMs = baseStartMs + primary.outbound.mins * 60000;
          const oh1 = evaluateOpeningHoursForVisit(
            primary.rec,
            countryId,
            stop1ArrivalMs,
            visit1,
            pairOhMode,
            nowDestinationParts.isoDate
          );
          if (oh1.classification === 'known_closed_or_incompatible') continue;

          const stop2ArrivalMs = stop1ArrivalMs + (visit1 + hop.mins) * 60000;
          const oh2 = evaluateOpeningHoursForVisit(
            second.rec,
            countryId,
            stop2ArrivalMs,
            visit2,
            pairOhMode,
            nowDestinationParts.isoDate
          );
          if (oh2.classification === 'known_closed_or_incompatible') continue;

          const pairOhStatus: OpeningHoursClassification =
            oh1.classification === 'verified_compatible' &&
            oh2.classification === 'verified_compatible'
              ? 'verified_compatible'
              : 'unverified';

          const pairBudgetEval = evaluateOutingBudget({
            stopCosts: [primary.parsedCost, second.parsedCost],
            transport: {
              mobility: request.mobility,
              outboundEur: primary.outbound.taxiEur,
              interStopEur: hop.taxiEur,
              returnEur: ret.taxiEur,
              isAllWalk: pairAllWalk,
            },
            budgetEur: activeBudgetEur,
          });

          if (activeBudgetEur !== null) {
            if (targetTier === 1 && !pairBudgetEval.qualifiesForStrict) continue;
            if (targetTier === 2 && pairBudgetEval.tier > 2) continue;
          }

          bestPair = {
            cand: second,
            hop,
            ret,
            visit1,
            visit2,
            combinedMins,
            buffer: pairBuffer,
            openingHoursStatus: pairOhStatus,
            budgetEval: pairBudgetEval,
          };
          break; // Eligible is already sorted by highest score
        }

        if (bestPair) {
          stops = [primary.rec, bestPair.cand.rec];
          plannedVisitMinsByStop = [bestPair.visit1, bestPair.visit2];
          minimumVisitMinsByStop = [
            primary.durationProfile.minimumVisitMins,
            bestPair.cand.durationProfile.minimumVisitMins,
          ];
          totalMinutes = bestPair.combinedMins;
          returnLeg = bestPair.ret;
          interStopLeg = bestPair.hop;
          outingBudgetEval = bestPair.budgetEval;
          activeBuffer = bestPair.buffer;
          openingHoursStatus = bestPair.openingHoursStatus;
        }
      }

      // Defensive Strict guards: never emit an outing that violates Strict budget OR Strict Return
      if (activeBudgetEur !== null && budgetMode === 'strict' && !outingBudgetEval.qualifiesForStrict) {
        continue;
      }
      if (isStrictReturn && totalMinutes > availableMinutes) {
        continue;
      }

      stops.forEach((s) => usedAllIds.add(s.id));
      usedPrimaryIds.add(primary.rec.id);

      const transitMinutesTotal =
        primary.outbound.mins + (interStopLeg?.mins ?? 0) + returnLeg.mins;
      const contingencyBufferMinutes = activeBuffer ? activeBuffer.bufferMins : 0;
      const flexibleOverrunMinutes = !isStrictReturn ? Math.max(0, totalMinutes - windowMinutes) : 0;
      const estimatedReturnTimestampMs = isStrictReturn
        ? deadlineEval!.nowTimestampMs + totalMinutes * 60000
        : null;
      const estimatedReturnTimeLabel =
        isStrictReturn && estimatedReturnTimestampMs !== null
          ? formatDestinationClockTime(estimatedReturnTimestampMs, countryId)
          : null;

      const timing: CuratedTimeBoxedPlanTiming = {
        mode: isStrictReturn ? 'strict_return' : 'flexible',
        plannedVisitMinutesByStop: plannedVisitMinsByStop,
        minimumVisitMinutesByStop: minimumVisitMinsByStop,
        transitMinutesTotal,
        contingencyBufferMinutes,
        bufferBasis: activeBuffer ? activeBuffer.bufferBasis : 'none',
        completeOutingMinutes: totalMinutes,
        availableMinutes,
        flexibleOverrunMinutes,
        flexibleOverrunNote:
          flexibleOverrunMinutes > 0
            ? getFlexibleOverrunDisclosure(flexibleOverrunMinutes, request.language)
            : null,
        returnDeadlineTime: isStrictReturn ? deadlineEval!.deadlineTime : null,
        estimatedReturnTimestampMs,
        estimatedReturnTimeLabel,
        includesBufferReassurance: isStrictReturn
          ? getReturnBufferReassurance(request.language)
          : null,
        openingHoursStatus: isStrictReturn ? openingHoursStatus : 'unverified',
        openingHoursAdvisory:
          isStrictReturn && openingHoursStatus === 'unverified'
            ? getOpeningHoursUnverifiedAdvisory(request.language)
            : null,
      };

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
        timing,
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

// ============================================================================
// GATE 3E: PROPOSAL STABILITY, LIVE ELIGIBILITY PROTECTION & ACTIONABLE EMPTY STATES
// ============================================================================

export type PlannerWeatherContext = 'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy';

export interface StablePlannerProposalRef {
  planId: string;
  stopIds: string[];
  budgetTier: number;
  totalMinEur: number | null;
  totalMaxEur: number | null;
  totalMinutes: number;
  hadFlexibleOverrun: boolean;
}

export interface StablePlannerProposalSnapshot {
  countryId: CountryId;
  destinationIsoDate: string;
  preferenceSignature: string;
  rankingHour: number;
  rankingWeather: PlannerWeatherContext;
  proposals: StablePlannerProposalRef[];
  /**
   * Optional in-memory stop IDs invalidated under an active inclement-weather
   * restriction (Rainy/Snowy) for this snapshot context. Prevents invalidated
   * stops from immediately re-entering via replacement backfill, repeated
   * navigation, or explicit refresh while the same restriction remains active;
   * cleared automatically once restrictions clear or country/date/preferences change.
   */
  weatherRestrictedStopIds?: string[];
  weatherRestrictionCondition?: 'Rainy' | 'Snowy';
}

export interface StablePlannerResolutionResult {
  plans: CuratedTimeBoxedPlan[];
  snapshot: StablePlannerProposalSnapshot | null;
  usedSnapshot: boolean;
  invalidatedCount: number;
}

function serializeHubAvailabilitySignature(
  hubAvailability?: HubAvailabilityConfig
): string {
  if (!hubAvailability) return '';
  const disabled = Array.isArray(hubAvailability.disabledHubIds)
    ? [...hubAvailability.disabledHubIds].map(String).sort().join(',')
    : '';
  return `d:${disabled}`;
}

/**
 * Computes a deterministic preference signature for proposal stability.
 * Deliberately excludes live clock (`now`), `rankingHour`, `currentWeather`,
 * and UI `language` so navigation, hourly boundaries, non-material weather
 * updates, and language toggles preserve active proposals without reshuffling.
 */
export function buildPlannerPreferenceSignature(request: TimeBoxedPlanRequest): string {
  const countryId: CountryId = request.countryId || 'serbia';
  const budgetKey =
    typeof request.budget === 'number' && Number.isFinite(request.budget) && request.budget > 0
      ? String(Math.round(request.budget))
      : 'none';
  const budgetMode: BudgetMode = request.budgetMode === 'strict' ? 'strict' : 'preferred';
  const deadlineTime =
    typeof request.returnDeadlineTime === 'string' && request.returnDeadlineTime.trim()
      ? request.returnDeadlineTime.trim()
      : 'flexible';
  const deadlineDate =
    deadlineTime !== 'flexible' && typeof request.returnDeadlineDateIso === 'string'
      ? request.returnDeadlineDateIso.trim()
      : '';
  const orbitKey = request.hasAppliedMoodOrbit
    ? `1:${typeof request.orbitX === 'number' ? request.orbitX.toFixed(3) : ''}:${
        typeof request.orbitY === 'number' ? request.orbitY.toFixed(3) : ''
      }`
    : '0';
  const catsKey = Array.isArray(request.selectedCategories)
    ? [...request.selectedCategories].map(String).sort().join(',')
    : '';
  const customOriginKey = request.customOrigin
    ? `${request.customOrigin.coords.lat.toFixed(3)},${request.customOrigin.coords.lng.toFixed(3)}:${request.customOrigin.label}`
    : '';
  const resolvedHubId = request.customOrigin
    ? request.startHubId
    : getStartHubOrigin(request.startHubId, 'en', countryId, request.hubAvailability).resolvedHubId;

  return [
    `c=${countryId}`,
    `h=${request.hours}`,
    `hub=${resolvedHubId}`,
    `mob=${request.mobility}`,
    `b=${budgetKey}:${budgetMode}`,
    `dl=${deadlineTime}@${deadlineDate}`,
    `orb=${orbitKey}`,
    `cat=${catsKey}`,
    `rec=${request.recoveryPace || ''}`,
    `co=${customOriginKey}`,
    `ha=${serializeHubAvailabilitySignature(request.hubAvailability)}`,
  ].join('|');
}

function isStopUnsuitableUnderInclementWeather(
  stop: Recommendation,
  liveWeather: PlannerWeatherContext
): boolean {
  if (liveWeather !== 'Rainy' && liveWeather !== 'Snowy') return false;
  if (!isOutdoorRecommendation(stop)) return false;
  // Winter alpine resort remains suitable during Snowy conditions
  if (liveWeather === 'Snowy') {
    const lowerTitle = String(stop.title || '').toLowerCase();
    const lowerLoc = String(stop.location || '').toLowerCase();
    if (lowerTitle.includes('kopaonik') || lowerLoc.includes('kopaonik')) {
      return false;
    }
  }
  return true;
}

/**
 * Determines whether a live weather transition materially invalidates an outing's
 * suitability (e.g., fair weather deteriorating to Rainy/Snowy for an outdoor stop).
 * Non-material transitions (e.g., Sunny <-> Cloudy, or inclement -> fair for indoor stops)
 * return false so active proposals remain stable.
 */
export function isWeatherTransitionMaterialForStops(
  stops: Recommendation[],
  frozenWeather: PlannerWeatherContext,
  liveWeather: PlannerWeatherContext
): boolean {
  if (frozenWeather === liveWeather) return false;
  if (liveWeather !== 'Rainy' && liveWeather !== 'Snowy') return false;
  return stops.some((stop) => isStopUnsuitableUnderInclementWeather(stop, liveWeather));
}

function buildProposalRef(plan: CuratedTimeBoxedPlan): StablePlannerProposalRef {
  return {
    planId: plan.id,
    stopIds: plan.stops.map((s) => s.id),
    budgetTier: plan.budgetEvaluation?.tier ?? 1,
    totalMinEur: plan.budgetEvaluation?.totalMinEur ?? null,
    totalMaxEur: plan.budgetEvaluation?.totalMaxEur ?? null,
    totalMinutes: plan.totalMinutes,
    hadFlexibleOverrun: (plan.timing?.flexibleOverrunMinutes ?? 0) > 0,
  };
}

function hasMaterialProposalChange(
  previous: StablePlannerProposalRef,
  rebuilt: CuratedTimeBoxedPlan
): boolean {
  const nextTier = rebuilt.budgetEvaluation?.tier ?? 1;
  if (nextTier > previous.budgetTier) return true;

  const nextMax = rebuilt.budgetEvaluation?.totalMaxEur ?? null;
  if (previous.totalMaxEur !== null && nextMax === null) return true;
  if (
    previous.totalMaxEur !== null &&
    nextMax !== null &&
    nextMax - previous.totalMaxEur >= 20 &&
    nextMax > previous.totalMaxEur * 1.25
  ) {
    return true;
  }

  const nextMin = rebuilt.budgetEvaluation?.totalMinEur ?? null;
  if (
    previous.totalMinEur !== null &&
    nextMin !== null &&
    nextMin - previous.totalMinEur >= 20 &&
    nextMin > previous.totalMinEur * 1.25
  ) {
    return true;
  }

  if (Math.abs(rebuilt.totalMinutes - previous.totalMinutes) >= 20) return true;
  const nextHasOverrun = (rebuilt.timing?.flexibleOverrunMinutes ?? 0) > 0;
  if (!previous.hadFlexibleOverrun && nextHasOverrun) return true;

  return false;
}

/**
 * Resolves ordered outing proposals with session-level ranking stability while
 * strictly enforcing live eligibility against the current authoritative catalogue
 * and existing planning rules (no parallel eligibility engine).
 */
export function resolveStableTimeBoxedPlans(
  allRecommendations: Recommendation[],
  request: TimeBoxedPlanRequest,
  previousSnapshot: StablePlannerProposalSnapshot | null | undefined,
  options?: { maxPlans?: number; forceRefresh?: boolean }
): StablePlannerResolutionResult {
  const maxPlans = options?.maxPlans ?? 3;
  const forceRefresh = Boolean(options?.forceRefresh);
  const countryId: CountryId = request.countryId || 'serbia';
  const nowDate = request.now && !Number.isNaN(request.now.getTime()) ? request.now : new Date();
  const nowParts = getDestinationNowParts(countryId, nowDate);
  const preferenceSignature = buildPlannerPreferenceSignature(request);
  const liveWeather: PlannerWeatherContext = request.currentWeather || 'Sunny';

  const liveIsInclement = liveWeather === 'Rainy' || liveWeather === 'Snowy';
  const sameContextSnapshot =
    Boolean(previousSnapshot) &&
    previousSnapshot!.countryId === countryId &&
    previousSnapshot!.destinationIsoDate === nowParts.isoDate &&
    previousSnapshot!.preferenceSignature === preferenceSignature;

  if (!Array.isArray(allRecommendations) || allRecommendations.length === 0) {
    const preservedAbsentRestrictedIds =
      sameContextSnapshot &&
      liveIsInclement &&
      Array.isArray(previousSnapshot!.weatherRestrictedStopIds)
        ? previousSnapshot!.weatherRestrictedStopIds.filter(
            (id): id is string => typeof id === 'string' && id.length > 0
          )
        : [];
    const preservedEmptySnapshot: StablePlannerProposalSnapshot | null =
      preservedAbsentRestrictedIds.length > 0
        ? {
            countryId,
            destinationIsoDate: nowParts.isoDate,
            preferenceSignature,
            rankingHour: forceRefresh ? nowParts.hour : previousSnapshot!.rankingHour,
            rankingWeather: liveWeather,
            proposals: [],
            weatherRestrictedStopIds: Array.from(new Set(preservedAbsentRestrictedIds)).sort(),
            weatherRestrictionCondition: liveWeather as 'Rainy' | 'Snowy',
          }
        : null;
    return { plans: [], snapshot: preservedEmptySnapshot, usedSnapshot: false, invalidatedCount: 0 };
  }

  // Never retain stale or expired outings when an active Strict Return deadline is invalid
  const hasDeadlineInput =
    typeof request.returnDeadlineTime === 'string' && request.returnDeadlineTime.trim().length > 0;
  if (hasDeadlineInput) {
    const deadlineCheck = validateReturnDeadline(
      request.returnDeadlineTime,
      countryId,
      nowDate,
      request.returnDeadlineDateIso
    );
    if (!deadlineCheck.isValid) {
      return { plans: [], snapshot: null, usedSnapshot: false, invalidatedCount: 0 };
    }
  }

  const recById = new Map<string, Recommendation>();
  const activeMonth =
    typeof request.targetMonth === 'number' && request.targetMonth >= 1 && request.targetMonth <= 12
      ? Math.round(request.targetMonth)
      : nowParts.month;

  let catalogHasInSeason = false;
  for (const rec of allRecommendations) {
    if (!rec || !rec.id) continue;
    recById.set(rec.id, rec);
    if (!catalogHasInSeason && isRecommendationInSeason(rec, activeMonth)) {
      catalogHasInSeason = true;
    }
  }

  // Carry forward weather-restricted stop IDs ONLY within the same country/date/preference
  // context while inclement weather persists. Temporarily absent IDs are preserved until they
  // return to the catalogue, at which point their eligibility is re-evaluated against liveWeather.
  const carriedWeatherRestrictedIds = new Set<string>();
  if (
    sameContextSnapshot &&
    liveIsInclement &&
    Array.isArray(previousSnapshot!.weatherRestrictedStopIds)
  ) {
    for (const stopId of previousSnapshot!.weatherRestrictedStopIds) {
      if (typeof stopId !== 'string' || !stopId) continue;
      const rec = recById.get(stopId);
      if (!rec || isStopUnsuitableUnderInclementWeather(rec, liveWeather)) {
        carriedWeatherRestrictedIds.add(stopId);
      }
    }
  }

  const hasPriorActiveWeatherRestriction =
    sameContextSnapshot && liveIsInclement && carriedWeatherRestrictedIds.size > 0;

  const canReuseSnapshot =
    !forceRefresh &&
    sameContextSnapshot &&
    (previousSnapshot!.proposals.length > 0 || hasPriorActiveWeatherRestriction);

  if (!canReuseSnapshot) {
    const rankingHour = nowParts.hour;
    const rankingWeather = liveWeather;
    const refreshRestrictedIds = new Set<string>(carriedWeatherRestrictedIds);

    // On explicit refresh in the same country/date/preference context during inclement weather,
    // also honor any active material-weather invalidation from the prior snapshot so unsuitable
    // outdoor stops cannot immediately re-enter while the same restriction remains active.
    if (forceRefresh && sameContextSnapshot && liveIsInclement && previousSnapshot) {
      for (const ref of previousSnapshot.proposals) {
        const stops: Recommendation[] = [];
        for (const stopId of ref.stopIds) {
          const rec = recById.get(stopId);
          if (rec) stops.push(rec);
        }
        if (
          stops.length > 0 &&
          isWeatherTransitionMaterialForStops(stops, previousSnapshot.rankingWeather, liveWeather)
        ) {
          for (const stop of stops) {
            if (isStopUnsuitableUnderInclementWeather(stop, liveWeather)) {
              refreshRestrictedIds.add(stop.id);
            }
          }
        }
      }
    }

    const applyRefreshWeatherExclusion =
      forceRefresh && sameContextSnapshot && liveIsInclement && refreshRestrictedIds.size > 0;
    const refreshExcludeStopIds = applyRefreshWeatherExclusion
      ? new Set<string>(refreshRestrictedIds)
      : undefined;
    if (refreshExcludeStopIds) {
      for (const rec of allRecommendations) {
        if (rec?.id && isStopUnsuitableUnderInclementWeather(rec, liveWeather)) {
          refreshExcludeStopIds.add(rec.id);
        }
      }
    }

    const freshPlans = generateTimeBoxedPlans(
      allRecommendations,
      {
        ...request,
        now: nowDate,
        rankingHour,
        rankingWeather,
        ...(refreshExcludeStopIds ? { excludeStopIds: refreshExcludeStopIds } : {}),
      },
      maxPlans
    );
    const nextSnapshot: StablePlannerProposalSnapshot | null =
      freshPlans.length > 0 || applyRefreshWeatherExclusion
        ? {
            countryId,
            destinationIsoDate: nowParts.isoDate,
            preferenceSignature,
            rankingHour,
            rankingWeather,
            proposals: freshPlans.map(buildProposalRef),
            ...(applyRefreshWeatherExclusion
              ? {
                  weatherRestrictedStopIds: Array.from(refreshRestrictedIds).sort(),
                  weatherRestrictionCondition: liveWeather as 'Rainy' | 'Snowy',
                }
              : {}),
          }
        : null;
    return {
      plans: freshPlans,
      snapshot: nextSnapshot,
      usedSnapshot: false,
      invalidatedCount: 0,
    };
  }

  const snap = previousSnapshot!;
  const preservedPlans: CuratedTimeBoxedPlan[] = [];
  const preservedRefs: StablePlannerProposalRef[] = [];
  const claimedStopIds = new Set<string>();
  const activeWeatherRestrictedIds = new Set<string>(carriedWeatherRestrictedIds);
  let invalidatedCount = 0;
  let hadMaterialWeatherInvalidation = false;

  for (const ref of snap.proposals) {
    if (preservedPlans.length >= maxPlans) break;

    const currentStops: Recommendation[] = [];
    let allPresentAndUnused = ref.stopIds.length > 0;
    for (const stopId of ref.stopIds) {
      const rec = recById.get(stopId);
      if (!rec || claimedStopIds.has(stopId)) {
        allPresentAndUnused = false;
        break;
      }
      currentStops.push(rec);
    }

    if (!allPresentAndUnused) {
      invalidatedCount += 1;
      continue;
    }

    // Seasonal eligibility protection
    if (catalogHasInSeason && currentStops.some((s) => !isRecommendationInSeason(s, activeMonth))) {
      invalidatedCount += 1;
      continue;
    }

    // Material weather suitability protection (e.g., fair -> Rainy/Snowy invalidating outdoor stop)
    if (isWeatherTransitionMaterialForStops(currentStops, snap.rankingWeather, liveWeather)) {
      invalidatedCount += 1;
      hadMaterialWeatherInvalidation = true;
      for (const stop of currentStops) {
        if (isStopUnsuitableUnderInclementWeather(stop, liveWeather)) {
          activeWeatherRestrictedIds.add(stop.id);
        }
      }
      continue;
    }

    // Revalidate using the single authoritative generateTimeBoxedPlans engine with frozen ranking context
    const rebuiltList = generateTimeBoxedPlans(
      currentStops,
      {
        ...request,
        now: nowDate,
        rankingHour: snap.rankingHour,
        rankingWeather: snap.rankingWeather,
      },
      1
    );

    const rebuilt = rebuiltList[0];
    const matchesExactStops =
      Boolean(rebuilt) &&
      rebuilt.stops.length === ref.stopIds.length &&
      ref.stopIds.every((id, idx) => rebuilt.stops[idx]?.id === id);

    if (!matchesExactStops || hasMaterialProposalChange(ref, rebuilt)) {
      invalidatedCount += 1;
      continue;
    }

    preservedPlans.push(rebuilt);
    preservedRefs.push(buildProposalRef(rebuilt));
    rebuilt.stops.forEach((s) => claimedStopIds.add(s.id));
  }

  const hasActiveWeatherRestriction =
    liveIsInclement && (hadMaterialWeatherInvalidation || activeWeatherRestrictedIds.size > 0);
  const weatherRestrictionCleared =
    Boolean(snap.weatherRestrictionCondition) && !hasActiveWeatherRestriction;

  // Backfill only vacated slots while strictly preserving unaffected proposals and their relative order.
  // When an inclement-weather restriction is active, exclude invalidated stops and any candidate
  // unsuitable under the same existing inclement-weather rule — preferring fewer valid proposals
  // over invalid replacements.
  if (preservedPlans.length < maxPlans) {
    const remainingSlots = maxPlans - preservedPlans.length;
    const backfillWeather =
      hadMaterialWeatherInvalidation || weatherRestrictionCleared
        ? liveWeather
        : snap.rankingWeather;
    const backfillExcludeStopIds = new Set<string>(claimedStopIds);
    if (hasActiveWeatherRestriction) {
      for (const stopId of activeWeatherRestrictedIds) {
        backfillExcludeStopIds.add(stopId);
      }
      for (const rec of allRecommendations) {
        if (rec?.id && isStopUnsuitableUnderInclementWeather(rec, liveWeather)) {
          backfillExcludeStopIds.add(rec.id);
        }
      }
    }
    const backfillPlans = generateTimeBoxedPlans(
      allRecommendations,
      {
        ...request,
        now: nowDate,
        rankingHour: snap.rankingHour,
        rankingWeather: backfillWeather,
        excludeStopIds: backfillExcludeStopIds,
      },
      remainingSlots
    );
    for (const bp of backfillPlans) {
      if (preservedPlans.length >= maxPlans) break;
      preservedPlans.push(bp);
      preservedRefs.push(buildProposalRef(bp));
      bp.stops.forEach((s) => claimedStopIds.add(s.id));
    }
  }

  const nextRankingWeather =
    hadMaterialWeatherInvalidation || weatherRestrictionCleared ? liveWeather : snap.rankingWeather;
  const nextSnapshot: StablePlannerProposalSnapshot | null =
    preservedPlans.length > 0 || hasActiveWeatherRestriction
      ? {
          countryId,
          destinationIsoDate: nowParts.isoDate,
          preferenceSignature,
          rankingHour: snap.rankingHour,
          rankingWeather: nextRankingWeather,
          proposals: preservedRefs,
          ...(hasActiveWeatherRestriction
            ? {
                weatherRestrictedStopIds: Array.from(activeWeatherRestrictedIds).sort(),
                weatherRestrictionCondition: liveWeather as 'Rainy' | 'Snowy',
              }
            : {}),
        }
      : null;

  return {
    plans: preservedPlans,
    snapshot: nextSnapshot,
    usedSnapshot: true,
    invalidatedCount,
  };
}

export type PlannerEmptyConstraint =
  | 'deadline_expired'
  | 'budget_strict'
  | 'return_deadline'
  | 'budget_and_deadline'
  | 'time_window'
  | 'combined_or_location';

export interface PlannerEmptyStateEvaluation {
  primaryConstraint: PlannerEmptyConstraint;
  isDeadlineExpired: boolean;
  canClearDeadline: boolean;
  canSwitchToPreferred: boolean;
  nextViableHours: PlanTimeWindowHours | null;
  probeCount: number;
}

const PLANNER_TIME_WINDOWS_ASC: readonly PlanTimeWindowHours[] = [2, 4, 6, 8];

/**
 * Evaluates empty-state alternatives ONLY when no outings qualify.
 * Probes with maxPlans=1 and short-circuits as soon as viability is confirmed,
 * ensuring the UI explains the true constraint honestly and offers only
 * alternatives demonstrated to produce valid outings.
 */
export function evaluatePlannerEmptyStateAlternatives(
  allRecommendations: Recommendation[],
  request: TimeBoxedPlanRequest
): PlannerEmptyStateEvaluation {
  const countryId: CountryId = request.countryId || 'serbia';
  const nowDate = request.now && !Number.isNaN(request.now.getTime()) ? request.now : new Date();
  const hasDeadline =
    typeof request.returnDeadlineTime === 'string' && request.returnDeadlineTime.trim().length > 0;
  const deadlineEval = hasDeadline
    ? validateReturnDeadline(
        request.returnDeadlineTime,
        countryId,
        nowDate,
        request.returnDeadlineDateIso
      )
    : null;
  const isDeadlineExpired = Boolean(deadlineEval && !deadlineEval.isValid);
  const hasStrictBudget =
    request.budgetMode === 'strict' &&
    typeof request.budget === 'number' &&
    Number.isFinite(request.budget) &&
    request.budget > 0;

  let probeCount = 0;

  // 1. Check whether clearing the optional return deadline yields at least one valid outing
  let canClearDeadline = false;
  if (hasDeadline && allRecommendations.length > 0) {
    probeCount += 1;
    const relaxedDeadline = generateTimeBoxedPlans(
      allRecommendations,
      {
        ...request,
        now: nowDate,
        returnDeadlineTime: null,
        returnDeadlineDateIso: null,
      },
      1
    );
    canClearDeadline = relaxedDeadline.length > 0;
  }

  // 2. Check whether switching Strict -> Preferred budget alone yields at least one valid outing
  let canSwitchToPreferred = false;
  if (hasStrictBudget && !isDeadlineExpired && allRecommendations.length > 0) {
    probeCount += 1;
    const relaxedBudget = generateTimeBoxedPlans(
      allRecommendations,
      {
        ...request,
        now: nowDate,
        budgetMode: 'preferred',
      },
      1
    );
    canSwitchToPreferred = relaxedBudget.length > 0;
  }

  // 3. Find the smallest larger time window that yields at least one valid outing (stop on first hit)
  let nextViableHours: PlanTimeWindowHours | null = null;
  if (!isDeadlineExpired && request.hours < 8 && allRecommendations.length > 0) {
    for (const candidateHours of PLANNER_TIME_WINDOWS_ASC) {
      if (candidateHours <= request.hours) continue;
      probeCount += 1;
      const expanded = generateTimeBoxedPlans(
        allRecommendations,
        {
          ...request,
          now: nowDate,
          hours: candidateHours,
        },
        1
      );
      if (expanded.length > 0) {
        nextViableHours = candidateHours;
        break;
      }
    }
  }

  let primaryConstraint: PlannerEmptyConstraint;
  if (isDeadlineExpired) {
    primaryConstraint = 'deadline_expired';
  } else if (canSwitchToPreferred && canClearDeadline) {
    primaryConstraint = 'budget_and_deadline';
  } else if (canSwitchToPreferred) {
    primaryConstraint = 'budget_strict';
  } else if (canClearDeadline) {
    primaryConstraint = 'return_deadline';
  } else if (nextViableHours !== null) {
    primaryConstraint = 'time_window';
  } else {
    primaryConstraint = 'combined_or_location';
  }

  return {
    primaryConstraint,
    isDeadlineExpired,
    canClearDeadline,
    canSwitchToPreferred,
    nextViableHours,
    probeCount,
  };
}
