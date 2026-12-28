/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CountryId } from '../config/countries';
import { normalizeCountryId } from '../config/countries';
import type { Recommendation } from '../types';
import { countryIdToIsoCode } from './canonicalLinks';
import {
  checkExplicitCountryDestination,
  isRecordForCountry,
} from './destinationIsolation';
import { computeItineraryFingerprint } from './plannerDates';
import {
  COUNTRY_CAPITAL_HUBS,
  type TaxiFareEstimate,
  type TransitMetrics,
  calculateRoadDistanceKm,
  calculateTaxiFare,
} from './locationService';

export type JourneyOriginSource =
  | 'hub'
  | 'live_gps'
  | 'custom_pickup'
  | 'medical_recovery'
  | 'default';

export type JourneyTransportMode = 'no_car' | 'with_car';

export type JourneyLegKind = 'departure' | 'previous_stop' | 'return_to_departure';

export interface HubAvailabilityConfig {
  /** Generic list of inactive hub IDs (alias-aware). Never hardcoded to any single event. */
  disabledHubIds?: readonly string[];
}

export interface JourneyOriginContext {
  source: JourneyOriginSource;
  countryId: CountryId;
  /** Canonical country-scoped hub ID when source === 'hub' */
  hubId?: string;
  /** Transient display label for current session */
  label: string;
  /** Optional localized labels keyed by language code */
  labels?: Record<string, string>;
  /** Transient coordinates used strictly in memory during session */
  coords?: { lat: number; lng: number };
  /** Mobility choice preserved from Planner without mutating global preferences */
  mobility?: JourneyTransportMode;
  /** True for live GPS, raw GPS addresses, or medical/private origins */
  isSensitive?: boolean;
  /** Explicit visitor confirmation required before disclosing custom/private/medical pickup */
  visitorConfirmedDisclosure?: boolean;
  /** Optional planner outing/bundle identifier */
  planBundleId?: string;
  /** Optional 0-based stop index in the active journey */
  stopIndex?: number;
  /** Optional leg kind when opened from stop 2+ */
  legKind?: 'departure' | 'previous_stop';
  /** Previous stop title & coords when viewing a consecutive leg */
  previousStopTitle?: string;
  previousStopCoords?: { lat: number; lng: number };
}

/**
 * Strictly allowlist-sanitized metadata persisted on optional `journeyOrigin`
 * property of saved `idemo_schedule` items.
 *
 * PRIVACY INVARIANT:
 * - Never contains precise GPS coordinates (`lat`, `lng`, `coords`).
 * - Never stores `live_gps` origins or raw GPS-derived addresses.
 * - Never stores sensitive medical/private pickup labels without explicit visitor confirmation.
 */
export interface PersistedJourneyOriginMeta {
  schemaVersion: 1;
  source: 'hub' | 'custom_pickup' | 'default';
  countryId: CountryId;
  hubId?: string;
  publicLabel?: string;
  mobility?: JourneyTransportMode;
  planBundleId?: string;
  originConfirmedForDisclosure?: boolean;
}

export interface ReturnJourneyLeg {
  destinationLabel: string;
  originSource: JourneyOriginSource;
  distanceKm: number;
  straightDistanceKm: number;
  walkingMins: number;
  drivingMins: number;
  recommendedMode: 'walking' | 'taxi' | 'car';
  taxi: TaxiFareEstimate;
}

export interface ResolvedJourneyLeg {
  itemId: string;
  stopIndex: number;
  legKind: 'departure' | 'previous_stop';
  countryId: CountryId;
  /** Privacy-safe origin label suitable for UI display */
  originLabel: string;
  /** Privacy-safe label suitable for PDF / Print / ICS exports (null if suppressed for privacy) */
  exportSafeOriginLabel: string | null;
  originSource: JourneyOriginSource;
  originHubId?: string;
  originCoords: { lat: number; lng: number };
  departureOriginLabel: string;
  exportSafeDepartureLabel: string | null;
  departureOriginCoords: { lat: number; lng: number };
  departureOriginSource: JourneyOriginSource;
  departureOriginHubId?: string;
  distanceKm: number;
  straightDistanceKm: number;
  walkingMins: number;
  drivingMins: number;
  recommendedMode: 'walking' | 'taxi' | 'car';
  transportMode: JourneyTransportMode;
  taxi: TaxiFareEstimate;
  previousStopTitle?: string;
  previousStopId?: string;
  /** True when the immediately preceding stop is a sensitive medical recommendation whose name must not be reproduced */
  previousStopIsSensitive?: boolean;
  /** Non-sensitive bundle identifier when part of an explicit itinerary outing */
  planBundleId?: string;
  /** Scheduled calendar date (YYYY-MM-DD) when present */
  scheduledDate?: string;
  isAvailable: boolean;
  /** True when this leg carries an explicit non-default origin or consecutive previous-stop chain */
  hasExplicitJourneyContext: boolean;
  /** Present on the final available stop in a journey chain with an explicit departure origin */
  returnLeg?: ReturnJourneyLeg;
}

export interface CanonicalHubDescriptor {
  canonicalId: string;
  aliases: readonly string[];
  countryId: CountryId;
  coords: { lat: number; lng: number };
  labels: Record<string, string>;
}

/**
 * Single authoritative country-scoped hub registry reconciling IDs across
 * locationService, areaAndTransitHelper, and timeBoxedPlanEngine.
 *
 * NOTE: Coordinates are preserved verbatim from existing baseline definitions.
 */
export const CANONICAL_JOURNEY_HUBS: readonly CanonicalHubDescriptor[] = [
  // Serbia
  {
    canonicalId: 'new_belgrade',
    aliases: ['new_belgrade'],
    countryId: 'serbia',
    coords: { lat: 44.8125, lng: 20.4139 },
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
  {
    canonicalId: 'expo_2027',
    aliases: ['expo_2027', 'expo_hub'],
    countryId: 'serbia',
    coords: { lat: 44.7176, lng: 20.2794 },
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
  {
    canonicalId: 'city_center',
    aliases: ['city_center', 'republic_square'],
    countryId: 'serbia',
    coords: { lat: 44.8154, lng: 20.4607 },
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
  {
    canonicalId: 'zemun',
    aliases: ['zemun'],
    countryId: 'serbia',
    coords: { lat: 44.8415, lng: 20.4136 },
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
  // Montenegro
  {
    canonicalId: 'podgorica_hub',
    aliases: ['podgorica_hub', 'podgorica_center'],
    countryId: 'montenegro',
    coords: { lat: 42.4411, lng: 19.2636 },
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
  {
    canonicalId: 'kotor_old_town',
    aliases: ['kotor_old_town'],
    countryId: 'montenegro',
    coords: { lat: 42.4247, lng: 18.7712 },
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
  {
    canonicalId: 'budva_riviera',
    aliases: ['budva_riviera'],
    countryId: 'montenegro',
    coords: { lat: 42.2864, lng: 18.84 },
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
  {
    canonicalId: 'tivat_porto',
    aliases: ['tivat_porto'],
    countryId: 'montenegro',
    coords: { lat: 42.4352, lng: 18.6961 },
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
  {
    canonicalId: 'zabljak_durmitor',
    aliases: ['zabljak_durmitor'],
    countryId: 'montenegro',
    coords: { lat: 43.1542, lng: 19.1233 },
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
  {
    canonicalId: 'ulcinj_bar',
    aliases: ['ulcinj_bar'],
    countryId: 'montenegro',
    coords: { lat: 41.9294, lng: 19.2244 },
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
  // Croatia
  {
    canonicalId: 'zagreb_ban_jelacic',
    aliases: ['zagreb_ban_jelacic', 'zagreb_center'],
    countryId: 'croatia',
    coords: { lat: 45.8131, lng: 15.9773 },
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
  {
    canonicalId: 'dubrovnik_old_town',
    aliases: ['dubrovnik_old_town'],
    countryId: 'croatia',
    coords: { lat: 42.6412, lng: 18.1072 },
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
  {
    canonicalId: 'split_riva',
    aliases: ['split_riva'],
    countryId: 'croatia',
    coords: { lat: 43.5081, lng: 16.4402 },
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
  {
    canonicalId: 'rovinj_harbour',
    aliases: ['rovinj_harbour'],
    countryId: 'croatia',
    coords: { lat: 45.0812, lng: 13.6387 },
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
  {
    canonicalId: 'opatija_lungomare',
    aliases: ['opatija_lungomare'],
    countryId: 'croatia',
    coords: { lat: 45.3376, lng: 14.3052 },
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
  {
    canonicalId: 'zadar_peninsula',
    aliases: ['zadar_peninsula'],
    countryId: 'croatia',
    coords: { lat: 44.1157, lng: 15.2248 },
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
  // Hungary
  {
    canonicalId: 'budapest_deak',
    aliases: ['budapest_deak'],
    countryId: 'hungary',
    coords: { lat: 47.4979, lng: 19.054 },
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
  {
    canonicalId: 'balaton_tihany_hub',
    aliases: ['balaton_tihany_hub', 'balaton_tihany'],
    countryId: 'hungary',
    coords: { lat: 46.9136, lng: 17.8892 },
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
  {
    canonicalId: 'tokaj_square',
    aliases: ['tokaj_square', 'tokaj_center'],
    countryId: 'hungary',
    coords: { lat: 48.1225, lng: 21.4094 },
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
  {
    canonicalId: 'eger_dobo_square',
    aliases: ['eger_dobo_square'],
    countryId: 'hungary',
    coords: { lat: 47.9025, lng: 20.3772 },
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
  {
    canonicalId: 'pecs_szechenyi',
    aliases: ['pecs_szechenyi'],
    countryId: 'hungary',
    coords: { lat: 46.0764, lng: 18.228 },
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
  {
    canonicalId: 'gyor_baroque_center',
    aliases: ['gyor_baroque_center'],
    countryId: 'hungary',
    coords: { lat: 47.6875, lng: 17.6344 },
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
  // Turkey
  {
    canonicalId: 'istanbul_sultanahmet',
    aliases: ['istanbul_sultanahmet', 'tr_capital_hub'],
    countryId: 'turkey',
    coords: { lat: 41.0082, lng: 28.9784 },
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
  {
    canonicalId: 'istanbul_karakoy',
    aliases: ['istanbul_karakoy'],
    countryId: 'turkey',
    coords: { lat: 41.0256, lng: 28.9742 },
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
  {
    canonicalId: 'cappadocia_goreme',
    aliases: ['cappadocia_goreme'],
    countryId: 'turkey',
    coords: { lat: 38.6431, lng: 34.8289 },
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
  {
    canonicalId: 'izmir_ephesus',
    aliases: ['izmir_ephesus'],
    countryId: 'turkey',
    coords: { lat: 38.4237, lng: 27.1428 },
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
  {
    canonicalId: 'istanbul_airport',
    aliases: ['istanbul_airport'],
    countryId: 'turkey',
    coords: { lat: 41.2753, lng: 28.7519 },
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
];

const HUB_BY_ALIAS = new Map<string, CanonicalHubDescriptor>();
for (const hub of CANONICAL_JOURNEY_HUBS) {
  HUB_BY_ALIAS.set(hub.canonicalId, hub);
  for (const alias of hub.aliases) {
    HUB_BY_ALIAS.set(alias, hub);
  }
}

function normLang(language?: string): string {
  const l = String(language || 'en').toLowerCase();
  return ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'].includes(l) ? l : 'en';
}

export function resolveCanonicalHub(
  hubId: string | null | undefined,
  expectedCountryId?: CountryId
): CanonicalHubDescriptor | null {
  if (!hubId || typeof hubId !== 'string') return null;
  const key = hubId.trim();
  if (!key || key === 'live_gps') return null;
  const found = HUB_BY_ALIAS.get(key) || null;
  if (!found) return null;
  if (expectedCountryId && found.countryId !== normalizeCountryId(expectedCountryId)) {
    return null;
  }
  return found;
}

export function resolveCanonicalHubId(
  hubId: string | null | undefined,
  expectedCountryId?: CountryId
): string | null {
  return resolveCanonicalHub(hubId, expectedCountryId)?.canonicalId || null;
}

/**
 * Generic configurable active/inactive hub status evaluator (alias-aware).
 * Contains zero event-specific logic or exceptions.
 */
export function isHubIdActive(
  hubId: string | null | undefined,
  config?: HubAvailabilityConfig | readonly string[]
): boolean {
  if (!hubId || typeof hubId !== 'string') return false;
  const trimmed = hubId.trim();
  if (!trimmed) return false;
  const disabledList = Array.isArray(config)
    ? config
    : (config as HubAvailabilityConfig | undefined)?.disabledHubIds;
  if (!disabledList || disabledList.length === 0) return true;

  const targetHub = resolveCanonicalHub(trimmed);
  for (const rawDisabled of disabledList) {
    if (!rawDisabled) continue;
    const d = String(rawDisabled).trim();
    if (!d) continue;
    if (d === trimmed) return false;
    const disabledHub = resolveCanonicalHub(d);
    if (targetHub && disabledHub && targetHub.canonicalId === disabledHub.canonicalId) {
      return false;
    }
  }
  return true;
}

export function getActiveCanonicalHubsForCountry(
  countryId: CountryId = 'serbia',
  config?: HubAvailabilityConfig | readonly string[]
): CanonicalHubDescriptor[] {
  const normalized = normalizeCountryId(countryId);
  return CANONICAL_JOURNEY_HUBS.filter(
    (hub) => hub.countryId === normalized && isHubIdActive(hub.canonicalId, config)
  );
}

/**
 * Resolves a human-readable hub label even if that hub has later been deactivated
 * in active selection — ensuring existing saved itineraries never silently rewrite
 * or misrepresent their historical departure origin.
 */
export function getLocalizedHubLabel(
  hubId: string | null | undefined,
  language: string = 'en',
  expectedCountryId?: CountryId
): string | null {
  const hub = resolveCanonicalHub(hubId, expectedCountryId);
  if (!hub) return null;
  const lang = normLang(language);
  return hub.labels[lang] || hub.labels.en;
}

// ============================================================================
// NON-NEGOTIABLE PRIVACY GUARDS (GPS & SENSITIVE LOCATION SANITIZATION)
// ============================================================================

const RAW_COORDINATE_PATTERN =
  /(?:^|[\s(,;=])[-+]?(?:[1-8]?\d(?:\.\d{3,})|90(?:\.0{3,}))\s*(?:°\s*[NS])?\s*[,;/\s]\s*[-+]?(?:180(?:\.0{3,})|(?:1[0-7]\d|[1-9]?\d)(?:\.\d{3,}))(?:\s*°\s*[EW])?/i;

const LABELED_COORD_PATTERN = /\b(?:lat|latitude|lng|lon|longitude|gps)\s*[:=]\s*[-+]?\d+\.\d+/i;

const RAW_GPS_LABEL_PATTERN =
  /\b(?:my\s+live\s+location|your\s+live\s+location|my\s+current\s+location|your\s+current\s+location|live\s+gps|current\s+gps|gps\s+location|gps\s+coords|vaša\s+trenutna\s+lokacija|moja\s+lokacija|aktuális\s+helyzet|jelenlegi\s+helyzetem|ihr\s+aktueller\s+standort|mein\s+aktueller\s+standort|tu\s+ubicación\s+actual|mi\s+ubicación\s+actual|ваша\s+текущая\s+локация|моя\s+геопозиция)\b|您的当前位置|我的实时位置/i;

const SENSITIVE_MEDICAL_LABEL_PATTERN =
  /\b(?:clinic|klinika|poliklinika|hospital|bolnica|dental|stomatolog|dermatolog|surgery|hirurg|oncolog|gynecol|fertility|ivf|medical\s+center|medicinski\s+centar|ordinacija|kórház|klinik|krankenhaus|clínica|клиник|больниц|госпитал)\b|诊所|医院|医疗中心/i;

export function containsRawCoordinates(text: string | null | undefined): boolean {
  if (!text || typeof text !== 'string') return false;
  return RAW_COORDINATE_PATTERN.test(text) || LABELED_COORD_PATTERN.test(text);
}

export function isLiveGpsOriginLabel(text: string | null | undefined): boolean {
  if (!text || typeof text !== 'string') return false;
  return RAW_GPS_LABEL_PATTERN.test(text.trim());
}

export function isSensitiveMedicalLocationLabel(text: string | null | undefined): boolean {
  if (!text || typeof text !== 'string') return false;
  return SENSITIVE_MEDICAL_LABEL_PATTERN.test(text.trim());
}

/**
 * Identifies a sensitive medical recommendation using structured recommendation
 * metadata first (`medicalClinic`, `category === 'Medical'`), with localized label
 * matching as a secondary safeguard.
 */
export function isSensitiveMedicalRecommendation(
  item: { category?: unknown; medicalClinic?: unknown; title?: unknown } | null | undefined
): boolean {
  if (!item || typeof item !== 'object') return false;
  if (item.medicalClinic && typeof item.medicalClinic === 'object') return true;
  if (typeof item.category === 'string' && item.category.trim().toLowerCase() === 'medical') {
    return true;
  }
  if (typeof item.title === 'string' && isSensitiveMedicalLocationLabel(item.title)) {
    return true;
  }
  return false;
}

/**
 * Returns generic, privacy-safe localized wording for a withheld or sensitive
 * starting area across all 7 supported IDEMO languages.
 */
export function getGenericStartingAreaLabel(language: string = 'en'): string {
  switch (normLang(language)) {
    case 'sr':
      return 'dogovorena polazna tačka';
    case 'hu':
      return 'egyeztetett kiindulópont';
    case 'de':
      return 'gewählter Startbereich';
    case 'es':
      return 'punto de partida elegido';
    case 'ru':
      return 'выбранная точка отправления';
    case 'zh':
      return '所选出发区域';
    default:
      return 'selected starting area';
  }
}

const LIVE_GPS_FROM_YOU_PATTERN =
  /\(\s*(?:from\s+you|od\s+vas|öntől|desde\s+ti|ab\s+standort|от\s+вас)\s*\)|（距您）|\(距您\)/i;

/**
 * Resolves a strictly location-independent, privacy-safe travel time string for
 * exported PDF, Print Preview, and ICS documents when no explicit privacy-safe
 * journey leg summary is available.
 *
 * Never invokes live device GPS calculations and never emits raw coordinates,
 * sensitive medical facility names, or "from you" proximity phrases.
 */
export function resolvePrivacySafeExportTravelTime(
  legSummary: string | null | undefined,
  staticTravelTime: string | null | undefined
): string {
  if (
    typeof legSummary === 'string' &&
    legSummary.trim().length > 0 &&
    !containsRawCoordinates(legSummary) &&
    !isLiveGpsOriginLabel(legSummary) &&
    !isSensitiveMedicalLocationLabel(legSummary) &&
    !LIVE_GPS_FROM_YOU_PATTERN.test(legSummary)
  ) {
    return legSummary.trim();
  }
  if (
    typeof staticTravelTime === 'string' &&
    staticTravelTime.trim().length > 0 &&
    !containsRawCoordinates(staticTravelTime) &&
    !isLiveGpsOriginLabel(staticTravelTime) &&
    !isSensitiveMedicalLocationLabel(staticTravelTime) &&
    !LIVE_GPS_FROM_YOU_PATTERN.test(staticTravelTime)
  ) {
    return staticTravelTime.trim();
  }
  return '';
}

/**
 * Explicit allowlist-based sanitization for persisted origin metadata (`idemo_schedule`).
 *
 * Strictly strips:
 * - Any `coords`, `lat`, `lng`, or coordinate strings
 * - Any `live_gps` origin or raw GPS-derived addresses
 * - Any `medical_recovery` or sensitive medical label unless explicitly visitor-confirmed
 * - Any cross-country hub IDs
 */
export function sanitizeOriginForPersistence(
  origin: JourneyOriginContext | PersistedJourneyOriginMeta | null | undefined,
  expectedCountryId?: CountryId
): PersistedJourneyOriginMeta | undefined {
  if (!origin || typeof origin !== 'object') return undefined;

  const targetCountry = normalizeCountryId(expectedCountryId || origin.countryId);
  if (origin.countryId && normalizeCountryId(origin.countryId) !== targetCountry) {
    return undefined;
  }

  // Never persist live GPS or raw coordinate-bearing origins
  if (origin.source === 'live_gps') {
    return undefined;
  }

  // Public predefined hub: allowlist exact fields only (never coordinates)
  if (origin.source === 'hub') {
    const canonicalHub = resolveCanonicalHub(origin.hubId, targetCountry);
    if (!canonicalHub) return undefined;

    const rawCandidateLabel =
      'publicLabel' in origin ? origin.publicLabel : 'label' in origin ? origin.label : undefined;
    const safeLabel =
      typeof rawCandidateLabel === 'string' &&
      rawCandidateLabel.trim().length > 0 &&
      !containsRawCoordinates(rawCandidateLabel) &&
      !isLiveGpsOriginLabel(rawCandidateLabel) &&
      !isSensitiveMedicalLocationLabel(rawCandidateLabel)
        ? rawCandidateLabel.trim().slice(0, 80)
        : canonicalHub.labels.en;

    const meta: PersistedJourneyOriginMeta = {
      schemaVersion: 1,
      source: 'hub',
      countryId: targetCountry,
      hubId: canonicalHub.canonicalId,
      publicLabel: safeLabel,
    };

    if (origin.mobility === 'no_car' || origin.mobility === 'with_car') {
      meta.mobility = origin.mobility;
    }
    if (typeof origin.planBundleId === 'string' && origin.planBundleId.trim()) {
      meta.planBundleId = origin.planBundleId.trim().slice(0, 120);
    }
    return meta;
  }

  // Medical recovery or custom pickup: NEVER automatically persist without explicit visitor confirmation
  const confirmed =
    ('visitorConfirmedDisclosure' in origin && origin.visitorConfirmedDisclosure === true) ||
    ('originConfirmedForDisclosure' in origin && origin.originConfirmedForDisclosure === true);

  if (origin.source === 'medical_recovery') {
    // Medical recovery anchors are sensitive by default; never auto-persist
    return undefined;
  }

  if (origin.source === 'custom_pickup') {
    if (!confirmed) return undefined;
    const rawLabel =
      'publicLabel' in origin ? origin.publicLabel : 'label' in origin ? origin.label : '';
    const trimmed = String(rawLabel || '').trim();
    if (
      !trimmed ||
      containsRawCoordinates(trimmed) ||
      isLiveGpsOriginLabel(trimmed) ||
      isSensitiveMedicalLocationLabel(trimmed)
    ) {
      return undefined;
    }
    const meta: PersistedJourneyOriginMeta = {
      schemaVersion: 1,
      source: 'custom_pickup',
      countryId: targetCountry,
      publicLabel: trimmed.slice(0, 80),
      originConfirmedForDisclosure: true,
    };
    if (origin.mobility === 'no_car' || origin.mobility === 'with_car') {
      meta.mobility = origin.mobility;
    }
    if (typeof origin.planBundleId === 'string' && origin.planBundleId.trim()) {
      meta.planBundleId = origin.planBundleId.trim().slice(0, 120);
    }
    return meta;
  }

  return undefined;
}

/**
 * Re-validates a persisted `journeyOrigin` loaded from `idemo_schedule` against
 * a target country and the strict allowlist (protects against corrupted or
 * cross-country persisted objects without mutating legacy records).
 */
export function readSanitizedPersistedOrigin(
  item: { journeyOrigin?: unknown; countryCode?: string; countryId?: string } | null | undefined,
  activeCountryId?: CountryId
): PersistedJourneyOriginMeta | undefined {
  if (!item || !item.journeyOrigin || typeof item.journeyOrigin !== 'object') {
    return undefined;
  }
  return sanitizeOriginForPersistence(
    item.journeyOrigin as PersistedJourneyOriginMeta,
    activeCountryId
  );
}

/**
 * Returns a privacy-safe origin display label for exports (PDF, Print Preview, ICS, Share)
 * or `null` when the origin must not be disclosed (live GPS, raw coords, unconfirmed private/medical).
 */
export function sanitizeOriginForExport(
  origin: JourneyOriginContext | PersistedJourneyOriginMeta | null | undefined,
  countryId: CountryId,
  language: string = 'en'
): string | null {
  if (!origin || typeof origin !== 'object') return null;
  const targetCountry = normalizeCountryId(countryId);
  if (origin.countryId && normalizeCountryId(origin.countryId) !== targetCountry) {
    return null;
  }
  if (origin.source === 'live_gps' || origin.source === 'medical_recovery') {
    return null;
  }

  if (origin.source === 'hub') {
    const localized = getLocalizedHubLabel(origin.hubId, language, targetCountry);
    if (localized) return localized;
    const raw =
      'publicLabel' in origin ? origin.publicLabel : 'label' in origin ? origin.label : '';
    const trimmed = String(raw || '').trim();
    if (
      trimmed &&
      !containsRawCoordinates(trimmed) &&
      !isLiveGpsOriginLabel(trimmed) &&
      !isSensitiveMedicalLocationLabel(trimmed)
    ) {
      return trimmed;
    }
    return null;
  }

  if (origin.source === 'custom_pickup') {
    const confirmed =
      ('visitorConfirmedDisclosure' in origin && origin.visitorConfirmedDisclosure === true) ||
      ('originConfirmedForDisclosure' in origin && origin.originConfirmedForDisclosure === true);
    if (!confirmed) return null;
    const raw =
      'publicLabel' in origin ? origin.publicLabel : 'label' in origin ? origin.label : '';
    const trimmed = String(raw || '').trim();
    if (
      !trimmed ||
      containsRawCoordinates(trimmed) ||
      isLiveGpsOriginLabel(trimmed) ||
      isSensitiveMedicalLocationLabel(trimmed)
    ) {
      return null;
    }
    return trimmed;
  }

  return null;
}

export interface SanitizedPartnerPickupResult {
  /** Safe initial value for the editable partner pickup input (empty string when withheld) */
  pickupPlace: string;
  /** True when visitor must explicitly enter or confirm pickup before disclosing to partner */
  requiresConfirmation: boolean;
  /** Non-PII reason code when prefill was intentionally withheld */
  withheldReason?: 'live_gps' | 'sensitive_medical' | 'unconfirmed_custom' | 'raw_coordinates';
}

/**
 * Evaluates whether a journey origin may be prefilled into the editable Partner
 * inquiry `pickupPlace` field.
 *
 * - Predefined public hubs (e.g. New Belgrade, Kotor Old Town): safe to prefill (remains editable).
 * - Live GPS, raw coordinates, sensitive medical locations, or unconfirmed custom pickups:
 *   NEVER automatically prefilled without explicit visitor confirmation.
 */
export function sanitizeOriginForPartnerPrefill(
  origin: JourneyOriginContext | PersistedJourneyOriginMeta | string | null | undefined,
  countryId: CountryId = 'serbia',
  language: string = 'en'
): SanitizedPartnerPickupResult {
  if (!origin) {
    return { pickupPlace: '', requiresConfirmation: false };
  }

  if (typeof origin === 'string') {
    const trimmed = origin.trim();
    if (!trimmed) return { pickupPlace: '', requiresConfirmation: false };
    if (containsRawCoordinates(trimmed)) {
      return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'raw_coordinates' };
    }
    if (isLiveGpsOriginLabel(trimmed)) {
      return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'live_gps' };
    }
    if (isSensitiveMedicalLocationLabel(trimmed)) {
      return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'sensitive_medical' };
    }
    return { pickupPlace: trimmed.slice(0, 100), requiresConfirmation: false };
  }

  if (origin.source === 'live_gps') {
    return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'live_gps' };
  }

  if (origin.source === 'medical_recovery') {
    const confirmed =
      'visitorConfirmedDisclosure' in origin && origin.visitorConfirmedDisclosure === true;
    if (!confirmed) {
      return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'sensitive_medical' };
    }
    const raw = 'label' in origin ? String(origin.label || '').trim() : '';
    if (!raw || containsRawCoordinates(raw)) {
      return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'raw_coordinates' };
    }
    return { pickupPlace: raw.slice(0, 100), requiresConfirmation: false };
  }

  if (origin.source === 'custom_pickup') {
    const confirmed =
      ('visitorConfirmedDisclosure' in origin && origin.visitorConfirmedDisclosure === true) ||
      ('originConfirmedForDisclosure' in origin && origin.originConfirmedForDisclosure === true);
    const raw =
      'publicLabel' in origin ? String(origin.publicLabel || '') : 'label' in origin ? String(origin.label || '') : '';
    const trimmed = raw.trim();
    if (containsRawCoordinates(trimmed)) {
      return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'raw_coordinates' };
    }
    if (isLiveGpsOriginLabel(trimmed)) {
      return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'live_gps' };
    }
    if (!confirmed) {
      return { pickupPlace: '', requiresConfirmation: true, withheldReason: 'unconfirmed_custom' };
    }
    return { pickupPlace: trimmed.slice(0, 100), requiresConfirmation: false };
  }

  if (origin.source === 'hub') {
    const targetCountry = normalizeCountryId(countryId || origin.countryId);
    const hubLabel = getLocalizedHubLabel(origin.hubId, language, targetCountry);
    if (hubLabel) {
      return { pickupPlace: hubLabel, requiresConfirmation: false };
    }
    const raw =
      'publicLabel' in origin ? String(origin.publicLabel || '') : 'label' in origin ? String(origin.label || '') : '';
    return sanitizeOriginForPartnerPrefill(raw, targetCountry, language);
  }

  return { pickupPlace: '', requiresConfirmation: false };
}

/**
 * Strips any visitor GPS or private origin query parameters from shared URLs.
 */
export function sanitizeSharedUrlForPrivacy(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  try {
    const parsed = new URL(rawUrl, 'https://idemo.app');
    const forbiddenParams = new Set([
      'lat',
      'lng',
      'lon',
      'coords',
      'gps',
      'userlat',
      'userlng',
      'origin',
      'originlat',
      'originlng',
      'origincoords',
      'originlabel',
      'pickup',
      'pickupaddress',
      'medicalorigin',
      'clinic',
      'address',
    ]);
    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((val, key) => {
      const lowerKey = key.toLowerCase();
      if (
        forbiddenParams.has(lowerKey) ||
        containsRawCoordinates(val) ||
        isLiveGpsOriginLabel(val) ||
        isSensitiveMedicalLocationLabel(val)
      ) {
        keysToDelete.push(key);
      }
    });
    for (const key of keysToDelete) {
      parsed.searchParams.delete(key);
    }
    if (/^https?:\/\//i.test(rawUrl)) {
      return parsed.toString();
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return rawUrl;
  }
}

// ============================================================================
// PURE CONSECUTIVE JOURNEY LEGS ENGINE
// ============================================================================

function computeSegmentMetrics(
  fromCoords: { lat: number; lng: number },
  toCoords: { lat: number; lng: number },
  countryId: CountryId,
  transportMode: JourneyTransportMode
): {
  distanceKm: number;
  straightDistanceKm: number;
  walkingMins: number;
  drivingMins: number;
  recommendedMode: 'walking' | 'taxi' | 'car';
  taxi: TaxiFareEstimate;
} {
  const { straightKm, roadKm } = calculateRoadDistanceKm(
    fromCoords.lat,
    fromCoords.lng,
    toCoords.lat,
    toCoords.lng
  );
  const walkingMins = Math.max(2, Math.round((roadKm / 4.6) * 60));
  const isAdriaticMountain = countryId === 'montenegro' || countryId === 'croatia';
  const avgDrivingSpeed = isAdriaticMountain
    ? roadKm > 35
      ? 64
      : 36
    : roadKm > 35
      ? 78
      : 38;
  const drivingMins = Math.max(4, Math.round((roadKm / avgDrivingSpeed) * 60));

  let recommendedMode: 'walking' | 'taxi' | 'car' =
    transportMode === 'with_car' ? 'car' : 'taxi';
  if (roadKm <= 1.8) {
    recommendedMode = 'walking';
  } else if (roadKm > 35) {
    recommendedMode = 'car';
  }

  const taxi = calculateTaxiFare(roadKm, countryId);
  return {
    distanceKm: roadKm,
    straightDistanceKm: straightKm,
    walkingMins,
    drivingMins,
    recommendedMode,
    taxi,
  };
}

function hasCalibratedCoords(coords: unknown): coords is { lat: number; lng: number } {
  if (!coords || typeof coords !== 'object') return false;
  const c = coords as { lat?: unknown; lng?: unknown };
  return (
    typeof c.lat === 'number' &&
    typeof c.lng === 'number' &&
    Number.isFinite(c.lat) &&
    Number.isFinite(c.lng) &&
    !(c.lat === 0 && c.lng === 0)
  );
}

function getItemLocalizedTitle(item: Recommendation, language: string): string {
  const lang = normLang(language);
  const translated = (item as any)?.translations?.[lang]?.title;
  if (typeof translated === 'string' && translated.trim()) return translated.trim();
  if (lang === 'sr' && typeof (item as any)?.titleSr === 'string' && (item as any).titleSr.trim()) {
    return (item as any).titleSr.trim();
  }
  return String(item.title || '').trim();
}

export type ScheduledJourneyItem = Recommendation & {
  isAvailable?: boolean;
  journeyOrigin?: PersistedJourneyOriginMeta;
};

/**
 * Builds a transient `JourneyOriginContext` from a resolved itinerary leg so opening
 * a saved stop in Recommendation Details & Area & Transit inherits the exact leg origin
 * without mutating global `locationService` preferences.
 */
export function buildJourneyOriginContextFromLeg(
  leg: ResolvedJourneyLeg | null | undefined,
  language: string = 'en'
): JourneyOriginContext | null {
  if (!leg || !leg.hasExplicitJourneyContext) return null;
  if (leg.previousStopIsSensitive) {
    return {
      source: 'medical_recovery',
      countryId: leg.countryId,
      label: getGenericStartingAreaLabel(language),
      coords: leg.originCoords,
      mobility: leg.transportMode,
      stopIndex: leg.stopIndex,
      legKind: 'previous_stop',
      isSensitive: true,
      visitorConfirmedDisclosure: false,
      previousStopCoords: leg.originCoords,
    };
  }
  const lang = normLang(language);
  const canonicalHub =
    leg.originSource === 'hub' ? resolveCanonicalHub(leg.originHubId, leg.countryId) : null;

  return {
    source: leg.originSource,
    countryId: leg.countryId,
    hubId: canonicalHub?.canonicalId || leg.originHubId,
    label: leg.originLabel,
    labels: canonicalHub
      ? canonicalHub.labels
      : { [lang]: leg.originLabel, en: leg.originLabel },
    coords: leg.originCoords,
    mobility: leg.transportMode,
    planBundleId: leg.planBundleId,
    stopIndex: leg.stopIndex,
    legKind: leg.legKind,
    previousStopTitle: leg.previousStopTitle,
    previousStopCoords: leg.legKind === 'previous_stop' ? leg.originCoords : undefined,
  };
}

/**
 * Dynamically calculates consecutive journey legs across the current ordered
 * scheduled items for `activeCountryId`.
 *
 * Key invariants:
 * - Always recomputes from the current array order and `isAvailable` flags:
 *   removing, reordering, or archiving a stop NEVER leaves stale previous-leg metadata.
 * - Stop 1 departs from its sanitized persisted departure hub (or country default capital
 *   for legacy items without `journeyOrigin`).
 * - Stop 2..N on the same scheduled date & journey chain depart from the immediately
 *   preceding available stop.
 * - The final available stop in a departure-anchored chain receives `returnLeg` back to
 *   the original departure origin.
 * - Existing saved itinerary hub labels remain preserved even if that hub is later disabled
 *   for new selection.
 * - Cross-country persisted origins are strictly ignored.
 */
export function resolveConsecutiveJourneyLegs(
  scheduledItems: readonly ScheduledJourneyItem[],
  countryId: CountryId,
  language: string = 'en',
  transientFallbackOrigin?: JourneyOriginContext | null
): Map<string, ResolvedJourneyLeg> {
  const result = new Map<string, ResolvedJourneyLeg>();
  if (!Array.isArray(scheduledItems) || scheduledItems.length === 0) return result;

  const activeCountry = normalizeCountryId(countryId);
  const lang = normLang(language);
  const capitalDef = COUNTRY_CAPITAL_HUBS[activeCountry] || COUNTRY_CAPITAL_HUBS.serbia;
  const capitalLabel = capitalDef.hubLabels[lang] || capitalDef.hubLabels.en;

  // Group available items into consecutive chains ONLY when they share:
  // 1) an explicit valid planBundleId,
  // 2) the same active country, AND
  // 3) the same valid scheduled calendar date (YYYY-MM-DD).
  // A shared departure hub or calendar date alone NEVER establishes continuity.
  // Undated, independent, and legacy items remain strictly independent.
  interface ChainState {
    chainKey: string;
    isExplicitBundle: boolean;
    departureLabel: string;
    exportSafeDepartureLabel: string | null;
    departureCoords: { lat: number; lng: number };
    departureSource: JourneyOriginSource;
    departureHubId?: string;
    transportMode: JourneyTransportMode;
    hasExplicitOrigin: boolean;
    availableLegs: ResolvedJourneyLeg[];
    lastAvailableCoords: { lat: number; lng: number } | null;
    lastAvailableTitle: string | null;
    lastAvailableId: string | null;
    lastAvailableIsSensitiveMedical: boolean;
  }

  const ISO_TO_COUNTRY: Record<string, CountryId> = {
    RS: 'serbia',
    ME: 'montenegro',
    HR: 'croatia',
    HU: 'hungary',
  };

  const chains = new Map<string, ChainState>();

  for (let itemIdx = 0; itemIdx < scheduledItems.length; itemIdx += 1) {
    const item = scheduledItems[itemIdx];
    if (!item || !item.id) continue;
    const itemId = String(item.id).trim();
    const isAvailable = item.isAvailable !== false;
    const itemCoords = hasCalibratedCoords(item.coordinates)
      ? item.coordinates
      : capitalDef.coords;

    const itemCountryIso =
      typeof item.countryCode === 'string' ? item.countryCode.trim().toUpperCase() : '';
    const itemMatchesActiveCountry =
      !itemCountryIso || !ISO_TO_COUNTRY[itemCountryIso] || ISO_TO_COUNTRY[itemCountryIso] === activeCountry;

    const persisted = itemMatchesActiveCountry
      ? readSanitizedPersistedOrigin(item, activeCountry)
      : undefined;
    const persistedHub =
      persisted?.source === 'hub' ? resolveCanonicalHub(persisted.hubId, activeCountry) : null;

    const usableTransient =
      itemMatchesActiveCountry &&
      !persisted &&
      transientFallbackOrigin &&
      normalizeCountryId(transientFallbackOrigin.countryId) === activeCountry
        ? transientFallbackOrigin
        : null;

    const hasValidDate =
      typeof item.scheduledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.scheduledDate.trim());
    const dateBucket = hasValidDate ? item.scheduledDate!.trim() : '__undated__';
    const validBundleId =
      typeof persisted?.planBundleId === 'string' && persisted.planBundleId.trim().length > 0
        ? persisted.planBundleId.trim()
        : null;
    const isExplicitBundle = Boolean(itemMatchesActiveCountry && hasValidDate && validBundleId);
    const chainKey = isExplicitBundle
      ? `${dateBucket}::bundle:${validBundleId}::country:${activeCountry}`
      : `standalone::${itemId}::${itemIdx}`;

    // Resolve departure origin for this item/chain
    let depLabel = capitalLabel;
    let exportSafeDepLabel: string | null = null;
    let depCoords = capitalDef.coords;
    let depSource: JourneyOriginSource = 'default';
    let depHubId: string | undefined = undefined;
    let transportMode: JourneyTransportMode = persisted?.mobility || usableTransient?.mobility || 'no_car';
    let hasExplicitOrigin = false;

    if (persistedHub) {
      depLabel = persistedHub.labels[lang] || persistedHub.labels.en;
      exportSafeDepLabel = depLabel;
      depCoords = persistedHub.coords;
      depSource = 'hub';
      depHubId = persistedHub.canonicalId;
      hasExplicitOrigin = true;
    } else if (persisted?.source === 'custom_pickup' && persisted.publicLabel) {
      depLabel = persisted.publicLabel;
      exportSafeDepLabel = sanitizeOriginForExport(persisted, activeCountry, lang);
      depCoords = capitalDef.coords;
      depSource = 'custom_pickup';
      hasExplicitOrigin = true;
    } else if (usableTransient) {
      const transientHub =
        usableTransient.source === 'hub'
          ? resolveCanonicalHub(usableTransient.hubId, activeCountry)
          : null;
      if (transientHub) {
        depLabel = transientHub.labels[lang] || transientHub.labels.en;
        exportSafeDepLabel = depLabel;
        depCoords = transientHub.coords;
        depSource = 'hub';
        depHubId = transientHub.canonicalId;
        hasExplicitOrigin = true;
      } else if (usableTransient.coords && hasCalibratedCoords(usableTransient.coords)) {
        const isSensitiveTransient =
          usableTransient.source === 'medical_recovery' ||
          usableTransient.isSensitive === true ||
          isSensitiveMedicalLocationLabel(usableTransient.label);
        depLabel = isSensitiveTransient
          ? getGenericStartingAreaLabel(lang)
          : usableTransient.labels?.[lang] || usableTransient.label || capitalLabel;
        exportSafeDepLabel = isSensitiveTransient
          ? null
          : sanitizeOriginForExport(usableTransient, activeCountry, lang);
        depCoords = usableTransient.coords;
        depSource = isSensitiveTransient ? 'medical_recovery' : usableTransient.source;
        hasExplicitOrigin = usableTransient.source !== 'default';
      }
    }

    let chain = chains.get(chainKey);
    if (!chain) {
      chain = {
        chainKey,
        isExplicitBundle,
        departureLabel: depLabel,
        exportSafeDepartureLabel: exportSafeDepLabel,
        departureCoords: depCoords,
        departureSource: depSource,
        departureHubId: depHubId,
        transportMode,
        hasExplicitOrigin,
        availableLegs: [],
        lastAvailableCoords: null,
        lastAvailableTitle: null,
        lastAvailableId: null,
        lastAvailableIsSensitiveMedical: false,
      };
      chains.set(chainKey, chain);
    }

    if (!isAvailable) {
      // Unavailable stop: compute standalone departure metrics, do NOT advance chain cursor
      const metrics = computeSegmentMetrics(
        chain.departureCoords,
        itemCoords,
        activeCountry,
        chain.transportMode
      );
      result.set(itemId, {
        itemId,
        stopIndex: chain.availableLegs.length,
        legKind: 'departure',
        countryId: activeCountry,
        originLabel: chain.departureLabel,
        exportSafeOriginLabel: chain.exportSafeDepartureLabel,
        originSource: chain.departureSource,
        originHubId: chain.departureHubId,
        originCoords: chain.departureCoords,
        departureOriginLabel: chain.departureLabel,
        exportSafeDepartureLabel: chain.exportSafeDepartureLabel,
        departureOriginCoords: chain.departureCoords,
        departureOriginSource: chain.departureSource,
        departureOriginHubId: chain.departureHubId,
        ...metrics,
        transportMode: chain.transportMode,
        isAvailable: false,
        hasExplicitJourneyContext: chain.hasExplicitOrigin,
      });
      continue;
    }

    const stopIndex = chain.availableLegs.length;
    const isConsecutiveStop =
      chain.isExplicitBundle &&
      stopIndex > 0 &&
      chain.lastAvailableCoords !== null &&
      chain.lastAvailableTitle !== null;

    const prevStopSensitive = isConsecutiveStop && chain.lastAvailableIsSensitiveMedical;
    const legOriginCoords = isConsecutiveStop
      ? chain.lastAvailableCoords!
      : chain.departureCoords;
    const legOriginLabel = isConsecutiveStop
      ? prevStopSensitive
        ? ''
        : chain.lastAvailableTitle!
      : chain.departureLabel;
    const legExportSafeLabel = isConsecutiveStop
      ? prevStopSensitive
        ? null
        : chain.lastAvailableTitle!
      : chain.exportSafeDepartureLabel;
    const legOriginSource: JourneyOriginSource = isConsecutiveStop
      ? prevStopSensitive
        ? 'medical_recovery'
        : 'default'
      : chain.departureSource;
    const legOriginHubId = isConsecutiveStop ? undefined : chain.departureHubId;

    const metrics = computeSegmentMetrics(
      legOriginCoords,
      itemCoords,
      activeCountry,
      chain.transportMode
    );

    const leg: ResolvedJourneyLeg = {
      itemId,
      stopIndex,
      legKind: isConsecutiveStop ? 'previous_stop' : 'departure',
      countryId: activeCountry,
      originLabel: legOriginLabel,
      exportSafeOriginLabel: legExportSafeLabel,
      originSource: legOriginSource,
      originHubId: legOriginHubId,
      originCoords: legOriginCoords,
      departureOriginLabel: chain.departureLabel,
      exportSafeDepartureLabel: chain.exportSafeDepartureLabel,
      departureOriginCoords: chain.departureCoords,
      departureOriginSource: chain.departureSource,
      departureOriginHubId: chain.departureHubId,
      ...metrics,
      transportMode: chain.transportMode,
      previousStopTitle: isConsecutiveStop && !prevStopSensitive ? chain.lastAvailableTitle! : undefined,
      previousStopId: isConsecutiveStop ? chain.lastAvailableId! : undefined,
      previousStopIsSensitive: prevStopSensitive ? true : undefined,
      planBundleId: validBundleId || undefined,
      scheduledDate: hasValidDate ? dateBucket : undefined,
      isAvailable: true,
      hasExplicitJourneyContext: chain.hasExplicitOrigin,
    };

    chain.availableLegs.push(leg);
    chain.lastAvailableCoords = itemCoords;
    chain.lastAvailableTitle = getItemLocalizedTitle(item, lang);
    chain.lastAvailableId = itemId;
    chain.lastAvailableIsSensitiveMedical = isSensitiveMedicalRecommendation(item);
    result.set(itemId, leg);
  }

  // Attach return-to-departure leg ONLY to chains with an explicit departure origin
  // (never to legacy/independent items without explicit journeyOrigin).
  for (const chain of chains.values()) {
    if (chain.availableLegs.length === 0) continue;
    if (!chain.hasExplicitOrigin) continue;

    const lastLeg = chain.availableLegs[chain.availableLegs.length - 1];
    const lastCoords = chain.lastAvailableCoords;
    if (!lastCoords) continue;

    const retMetrics = computeSegmentMetrics(
      lastCoords,
      chain.departureCoords,
      activeCountry,
      chain.transportMode
    );
    lastLeg.returnLeg = {
      destinationLabel: chain.departureLabel,
      originSource: chain.departureSource,
      ...retMetrics,
    };
  }

  return result;
}

// ============================================================================
// CONCISE LOCALIZED FORMATTING FOR UI & EXPORTS
// ============================================================================

export function formatMinutesCompact(totalMins: number, language: string = 'en'): string {
  const mins = Math.max(1, Math.round(totalMins));
  const lang = normLang(language);
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours > 0) {
    if (lang === 'zh') return rem > 0 ? `${hours}小时${rem}分` : `${hours}小时`;
    if (lang === 'ru') return rem > 0 ? `${hours} ч ${rem} мин` : `${hours} ч`;
    if (lang === 'de') return rem > 0 ? `${hours} Std. ${rem} Min.` : `${hours} Std.`;
    if (lang === 'hu') return rem > 0 ? `${hours} ó ${rem} perc` : `${hours} óra`;
    if (lang === 'sr') return rem > 0 ? `${hours} h ${rem} min` : `${hours} h`;
    return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
  }
  if (lang === 'zh') return `${mins}分钟`;
  if (lang === 'ru') return `${mins} мин`;
  if (lang === 'de') return `${mins} Min.`;
  if (lang === 'hu') return `${mins} perc`;
  return `${mins} min`;
}

function interpolateTemplate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
    template
  );
}

const FALLBACK_ORIGIN_TEMPLATES: Record<
  string,
  { fromOrigin: string; fromPrevious: string; returnTo: string }
> = {
  en: {
    fromOrigin: 'From {origin}',
    fromPrevious: 'From previous stop: {stop}',
    returnTo: 'Return to {origin}',
  },
  sr: {
    fromOrigin: 'Od: {origin}',
    fromPrevious: 'Od prethodne stanice: {stop}',
    returnTo: 'Povratak: {origin}',
  },
  hu: {
    fromOrigin: 'Innen: {origin}',
    fromPrevious: 'Előző megállótól: {stop}',
    returnTo: 'Visszatérés: {origin}',
  },
  de: {
    fromOrigin: 'Ab {origin}',
    fromPrevious: 'Vom vorherigen Stopp: {stop}',
    returnTo: 'Rückweg nach {origin}',
  },
  es: {
    fromOrigin: 'Desde {origin}',
    fromPrevious: 'Desde la parada anterior: {stop}',
    returnTo: 'Regreso a {origin}',
  },
  ru: {
    fromOrigin: 'От: {origin}',
    fromPrevious: 'От предыдущей остановки: {stop}',
    returnTo: 'Возврат: {origin}',
  },
  zh: {
    fromOrigin: '出发自 {origin}',
    fromPrevious: '从上一站出发：{stop}',
    returnTo: '返回 {origin}',
  },
};

export function formatLegOriginHeadline(
  leg: ResolvedJourneyLeg,
  language: string = 'en',
  translations?: Record<string, any>,
  forExport: boolean = false
): string | null {
  const lang = normLang(language);
  const fb = FALLBACK_ORIGIN_TEMPLATES[lang] || FALLBACK_ORIGIN_TEMPLATES.en;

  if (leg.legKind === 'previous_stop') {
    if (
      leg.previousStopIsSensitive ||
      !leg.previousStopTitle ||
      isSensitiveMedicalLocationLabel(leg.previousStopTitle) ||
      containsRawCoordinates(leg.previousStopTitle) ||
      isLiveGpsOriginLabel(leg.previousStopTitle)
    ) {
      return null;
    }
    const tpl =
      (typeof translations?.journey_from_previous_stop === 'string' &&
        translations.journey_from_previous_stop) ||
      fb.fromPrevious;
    return interpolateTemplate(tpl, { stop: leg.previousStopTitle });
  }

  if (leg.originSource === 'medical_recovery') return null;
  if (forExport && leg.originSource === 'live_gps') return null;

  const label = forExport ? leg.exportSafeOriginLabel : leg.originLabel;
  if (
    !label ||
    isSensitiveMedicalLocationLabel(label) ||
    containsRawCoordinates(label) ||
    (forExport && isLiveGpsOriginLabel(label))
  ) {
    return null;
  }

  const tpl =
    (typeof translations?.journey_from_origin === 'string' && translations.journey_from_origin) ||
    fb.fromOrigin;
  return interpolateTemplate(tpl, { origin: label });
}

export function formatLegTravelSummary(
  leg: ResolvedJourneyLeg,
  language: string = 'en',
  translations?: Record<string, any>,
  forExport: boolean = false
): string | null {
  const headline = formatLegOriginHeadline(leg, language, translations, forExport);
  if (!headline) return null;
  const mins = leg.recommendedMode === 'walking' ? leg.walkingMins : leg.drivingMins;
  const dur = formatMinutesCompact(mins, language);
  return `${headline} · ~${dur} (~${leg.distanceKm.toFixed(1)} km)`;
}

export function formatReturnLegSummary(
  leg: ResolvedJourneyLeg,
  language: string = 'en',
  translations?: Record<string, any>,
  forExport: boolean = false
): string | null {
  if (!leg.returnLeg) return null;
  if (leg.returnLeg.originSource === 'medical_recovery') return null;
  if (forExport && leg.returnLeg.originSource === 'live_gps') return null;

  const label = forExport ? leg.exportSafeDepartureLabel : leg.returnLeg.destinationLabel;
  if (
    !label ||
    isSensitiveMedicalLocationLabel(label) ||
    containsRawCoordinates(label) ||
    (forExport && isLiveGpsOriginLabel(label))
  ) {
    return null;
  }

  const lang = normLang(language);
  const fb = FALLBACK_ORIGIN_TEMPLATES[lang] || FALLBACK_ORIGIN_TEMPLATES.en;
  const tpl =
    (typeof translations?.journey_return_to_origin === 'string' &&
      translations.journey_return_to_origin) ||
    fb.returnTo;
  const headline = interpolateTemplate(tpl, { origin: label });
  const mins =
    leg.returnLeg.recommendedMode === 'walking'
      ? leg.returnLeg.walkingMins
      : leg.returnLeg.drivingMins;
  const dur = formatMinutesCompact(mins, language);
  return `${headline} · ~${dur} (~${leg.returnLeg.distanceKm.toFixed(1)} km)`;
}

/**
 * Formats a concise transit travel-time string from an explicit `JourneyOriginContext`
 * or `ResolvedJourneyLeg` (used across DetailsScreen, PDF Dossier, and Print Preview).
 */
export function formatContextualTravelTime(
  transit: TransitMetrics,
  originDisplayLabel: string | null,
  language: string = 'en'
): string {
  const lang = normLang(language);
  const isWalking = transit.recommendedMode === 'walking';
  const totalMins = isWalking ? transit.walkingMins : transit.drivingMins;
  const dur = formatMinutesCompact(totalMins, lang);
  const safeOriginDisplay =
    originDisplayLabel && !isSensitiveMedicalLocationLabel(originDisplayLabel)
      ? originDisplayLabel
      : null;
  const originSuffix = safeOriginDisplay ? ` (${safeOriginDisplay})` : '';

  if (isWalking) {
    switch (lang) {
      case 'sr':
        return `~${dur} peške${originSuffix}`;
      case 'hu':
        return `~${dur} séta${originSuffix}`;
      case 'es':
        return `~${dur} a pie${originSuffix}`;
      case 'de':
        return `~${dur} zu Fuß${originSuffix}`;
      case 'ru':
        return `~${dur} пешком${originSuffix}`;
      case 'zh':
        return `步行约 ${dur}${originSuffix}`;
      default:
        return `~${dur} walk${originSuffix}`;
    }
  }

  switch (lang) {
    case 'sr':
      return `~${dur} vožnje${originSuffix}`;
    case 'hu':
      return `~${dur} autóval${originSuffix}`;
    case 'es':
      return `~${dur} en coche${originSuffix}`;
    case 'de':
      return `~${dur} Fahrt${originSuffix}`;
    case 'ru':
      return `~${dur} на авто${originSuffix}`;
    case 'zh':
      return `车程约 ${dur}${originSuffix}`;
    default:
      return `~${dur} drive${originSuffix}`;
  }
}

/**
 * Builds privacy-safe origin & consecutive-leg description lines for single and bulk ICS exports.
 * Never outputs precise visitor GPS coordinates, raw GPS addresses, or sensitive medical labels.
 */
export function buildPrivacySafeIcsJourneyLines(
  leg: ResolvedJourneyLeg | null | undefined,
  language: string = 'en',
  translations?: Record<string, any>
): string[] {
  if (!leg || !leg.hasExplicitJourneyContext) return [];
  const lines: string[] = [];
  const legLine = formatLegTravelSummary(leg, language, translations, true);
  if (
    legLine &&
    !containsRawCoordinates(legLine) &&
    !isLiveGpsOriginLabel(legLine) &&
    !isSensitiveMedicalLocationLabel(legLine)
  ) {
    lines.push(legLine);
  }
  const returnLine = formatReturnLegSummary(leg, language, translations, true);
  if (
    returnLine &&
    !containsRawCoordinates(returnLine) &&
    !isLiveGpsOriginLabel(returnLine) &&
    !isSensitiveMedicalLocationLabel(returnLine)
  ) {
    lines.push(returnLine);
  }
  return lines;
}

// ============================================================================
// COUNTRY-SCOPED ITINERARY ISOLATION & APPROVAL (GATE 3B.2)
// ============================================================================

const SUPPORTED_ITINERARY_COUNTRIES: readonly CountryId[] = [
  'serbia',
  'montenegro',
  'croatia',
  'hungary',
];

const SCHEDULED_ID_PREFIX_BY_COUNTRY: Record<CountryId, RegExp> = {
  serbia: /^(?:sa-)?(rs|srb)(?:[-_]|o?\d)/i,
  montenegro: /^(?:sa-)?(me|mne|cg)(?:[-_]|o?\d)/i,
  croatia: /^(?:sa-)?(hr|cro|hrv)(?:[-_]|o?\d)/i,
  hungary: /^(?:sa-)?(hu|hun)(?:[-_]|o?\d)/i,
};

const EXPLICIT_SERBIA_GEO_MARKERS: readonly string[] = [
  'serbia',
  'srbija',
  'belgrade',
  'beograd',
  'zemun',
  'novi sad',
  'vojvodina',
  'zlatibor',
  'kopaonik',
  'niš',
  'nis',
  'subotica',
  'tara',
  'uvac',
  'šumadija',
  'sumadija',
  'đerdap',
  'djerdap',
  'fruška gora',
  'fruska gora',
  'sremski karlovci',
  'vrnjačka',
  'vrnjacka',
  'sokobanja',
  'pirot',
  'valjevo',
  'kragujevac',
  'čačak',
  'cacak',
  'užice',
  'uzice',
  'mokra gora',
  'golubac',
  'lepenski vir',
  'viminacium',
  'studenica',
  'oplenac',
  'guča',
  'guca',
  'rtanj',
  'avala',
  'kalemegdan',
  'skadarlija',
  'dorćol',
  'dorcol',
  'vračar',
  'vracar',
  'sjenica',
  'zasavica',
  'stara planina',
  'sirogojno',
  'kovačica',
  'kovacica',
  'zlakusa',
  'petrovaradin',
  'ada ciganlija',
];

function matchesSerbiaGeoMarker(text: string | null | undefined): boolean {
  if (!text) return false;
  const normalized = String(text).toLowerCase();
  return EXPLICIT_SERBIA_GEO_MARKERS.some((marker) => {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zčćžšđа-яáéíóöőúüű])${escaped}($|[^a-zčćžšđа-яáéíóöőúüű])`, 'i');
    return regex.test(normalized);
  });
}

function resolveExplicitCountryFromRawValue(raw: unknown): CountryId | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  for (const country of SUPPORTED_ITINERARY_COUNTRIES) {
    if (checkExplicitCountryDestination(country, { country_code: clean }) === true) {
      return country;
    }
  }
  return null;
}

function resolveCatalogRecordCountry(rec: Record<string, any>): CountryId | null {
  for (const country of SUPPORTED_ITINERARY_COUNTRIES) {
    if (checkExplicitCountryDestination(country, rec) === true) {
      return country;
    }
  }
  const idStr = String(rec.id ?? '').trim();
  for (const country of SUPPORTED_ITINERARY_COUNTRIES) {
    if (idStr && SCHEDULED_ID_PREFIX_BY_COUNTRY[country].test(idStr)) {
      return country;
    }
  }
  const textCandidates = [rec.location, rec.region, rec.title];
  for (const nonSerbia of ['montenegro', 'croatia', 'hungary'] as const) {
    if (isRecordForCountry(nonSerbia, rec, { idCandidates: [idStr], textCandidates })) {
      return nonSerbia;
    }
  }
  if (!rec.countryCode && !rec.country_code && !rec.destination_id && !rec.destinationId) {
    return 'serbia';
  }
  return null;
}

/**
 * Deterministically resolves the destination country owner for a saved `idemo_schedule` item.
 *
 * Fail-closed legacy rule:
 * - Explicit country fields (`countryCode`, `country_code`, `countryId`, `destination_id`, etc.)
 *   and persisted `journeyOrigin.countryId` always take precedence.
 * - Legacy records without explicit country identity are resolved ONLY when unambiguous
 *   evidence exists (country ID prefix, unambiguous catalog match, or clear geographic markers).
 * - Legacy records with missing or ambiguous country identity return `null` so they are
 *   NEVER silently assigned to the wrong country and NEVER destructively removed from storage.
 */
export function resolveScheduledItemCountry(
  item: ScheduledJourneyItem | Record<string, any> | null | undefined,
  catalogRecommendations?: readonly Recommendation[]
): CountryId | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, any>;

  // 1. Explicit country / destination field on the saved item
  for (const country of SUPPORTED_ITINERARY_COUNTRIES) {
    if (checkExplicitCountryDestination(country, rec) === true) {
      return country;
    }
  }

  // 2. Explicit persisted journeyOrigin.countryId
  const persistedOriginCountry = resolveExplicitCountryFromRawValue(rec.journeyOrigin?.countryId);
  if (persistedOriginCountry) {
    return persistedOriginCountry;
  }

  // 3. Explicit country ID prefix (RS-, ME-, MNE-, HR-, HU-, etc.)
  const normId = String(rec.id ?? '').trim();
  if (normId) {
    for (const country of SUPPORTED_ITINERARY_COUNTRIES) {
      if (SCHEDULED_ID_PREFIX_BY_COUNTRY[country].test(normId)) {
        return country;
      }
    }
  }

  // 4. Geographic markers on the saved item itself (strong non-Serbia markers checked first)
  const itemTextCandidates = [rec.location, rec.region, rec.title, rec.locationEn, rec.locationSr];
  const matchedNonSerbiaByGeo: CountryId[] = [];
  for (const nonSerbia of ['montenegro', 'croatia', 'hungary'] as const) {
    if (isRecordForCountry(nonSerbia, rec, { idCandidates: [normId], textCandidates: itemTextCandidates })) {
      matchedNonSerbiaByGeo.push(nonSerbia);
    }
  }
  if (matchedNonSerbiaByGeo.length === 1) {
    return matchedNonSerbiaByGeo[0];
  }
  if (matchedNonSerbiaByGeo.length > 1) {
    return null;
  }

  // 5. Catalog disambiguation for legacy items lacking explicit countryCode
  if (normId && Array.isArray(catalogRecommendations) && catalogRecommendations.length > 0) {
    const matchingRecs = catalogRecommendations.filter((r) => r && String(r.id).trim() === normId);
    if (matchingRecs.length > 0) {
      const owners = new Set<CountryId>();
      const recByCountry = new Map<CountryId, Recommendation[]>();
      for (const candidate of matchingRecs) {
        const owner = resolveCatalogRecordCountry(candidate as Record<string, any>);
        if (owner) {
          owners.add(owner);
          const list = recByCountry.get(owner) || [];
          list.push(candidate);
          recByCountry.set(owner, list);
        }
      }

      if (owners.size === 1) {
        const [soleOwner] = Array.from(owners);
        return soleOwner;
      }

      // Identical ID exists in multiple countries: attempt exact title match disambiguation
      if (owners.size > 1 && typeof rec.title === 'string' && rec.title.trim()) {
        const normTitle = rec.title.trim().toLowerCase();
        const titleMatchedOwners = new Set<CountryId>();
        for (const [owner, list] of recByCountry.entries()) {
          if (list.some((c) => String(c.title || '').trim().toLowerCase() === normTitle)) {
            titleMatchedOwners.add(owner);
          }
        }
        if (titleMatchedOwners.size === 1) {
          const [soleTitleOwner] = Array.from(titleMatchedOwners);
          return soleTitleOwner;
        }
      }
      // Ambiguous cross-country ID with no distinguishing metadata -> fail closed
      return null;
    }
  }

  // 6. Explicit Serbia geographic marker fallback (e.g. archived legacy Serbia item)
  if (itemTextCandidates.some((txt) => matchesSerbiaGeoMarker(typeof txt === 'string' ? txt : null))) {
    return 'serbia';
  }

  // Missing or ambiguous country identity: fail closed (preserve in storage, assign to no country)
  return null;
}

/**
 * Returns true if a saved `idemo_schedule` item belongs strictly to `activeCountryId`.
 */
export function isScheduledItemInCountry(
  item: ScheduledJourneyItem | Record<string, any> | null | undefined,
  activeCountryId: CountryId,
  catalogRecommendations?: readonly Recommendation[]
): boolean {
  const target = normalizeCountryId(activeCountryId);
  return resolveScheduledItemCountry(item, catalogRecommendations) === target;
}

/**
 * Single shared country-scoped selection helper for saved itinerary items.
 * Never mutates the source array and never discards foreign or legacy items from persistence.
 */
export function selectScheduledItemsForCountry<T extends ScheduledJourneyItem>(
  storedItems: readonly T[],
  activeCountryId: CountryId,
  catalogRecommendations?: readonly Recommendation[]
): T[] {
  if (!Array.isArray(storedItems) || storedItems.length === 0) return [];
  const target = normalizeCountryId(activeCountryId);
  return storedItems.filter((item) => resolveScheduledItemCountry(item, catalogRecommendations) === target);
}

/**
 * Builds a country-scoped deduplication key for `idemo_schedule` loading so identical
 * recommendation IDs in different countries (e.g. RS::1 and ME::1) never collide.
 */
export function makeScheduledItemStorageKey(
  item: ScheduledJourneyItem | Record<string, any>,
  catalogRecommendations?: readonly Recommendation[]
): string {
  const normId = String((item as any)?.id ?? '').trim();
  if (!normId) return '';
  const owner = resolveScheduledItemCountry(item, catalogRecommendations);
  const scope = owner ? countryIdToIsoCode(owner) : '__LEGACY__';
  return `${scope}::${normId}`;
}

export const PLANNER_APPROVAL_STORAGE_KEY = 'idemo_planner_approved_fingerprint_v1';

interface MinimalKeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Computes a country-scoped deterministic itinerary approval fingerprint so
 * identical recommendation IDs and dates in different countries can never share approval.
 */
export function computeCountryItineraryFingerprint(
  countryId: CountryId,
  items: Array<{ id?: string | number; scheduledDate?: string | null }>
): string {
  const base = computeItineraryFingerprint(items);
  if (!base) return '';
  const iso = countryIdToIsoCode(normalizeCountryId(countryId));
  return `${iso}::${base}`;
}

function readApprovalMap(storage: MinimalKeyValueStorage): Record<string, string> {
  try {
    const raw = storage.getItem(PLANNER_APPROVAL_STORAGE_KEY);
    if (!raw || !raw.trim().startsWith('{')) {
      // Fail closed on legacy unscoped plain-string fingerprints so approval never bleeds across countries
      return {};
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim()) {
        clean[String(k).trim().toUpperCase()] = v.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function readApprovedFingerprintForCountry(
  storage: MinimalKeyValueStorage,
  countryId: CountryId
): string {
  const iso = countryIdToIsoCode(normalizeCountryId(countryId));
  const map = readApprovalMap(storage);
  const val = map[iso] || '';
  return val.startsWith(`${iso}::`) ? val : '';
}

export function writeApprovedFingerprintForCountry(
  storage: MinimalKeyValueStorage,
  countryId: CountryId,
  fingerprint: string
): void {
  const iso = countryIdToIsoCode(normalizeCountryId(countryId));
  const map = readApprovalMap(storage);
  const cleanFp = String(fingerprint || '').trim();
  if (cleanFp && cleanFp.startsWith(`${iso}::`)) {
    map[iso] = cleanFp;
  } else {
    delete map[iso];
  }
  try {
    if (Object.keys(map).length === 0) {
      storage.removeItem(PLANNER_APPROVAL_STORAGE_KEY);
    } else {
      storage.setItem(PLANNER_APPROVAL_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage write failures
  }
}

export function clearApprovedFingerprintForCountry(
  storage: MinimalKeyValueStorage,
  countryId: CountryId
): void {
  writeApprovedFingerprintForCountry(storage, countryId, '');
}

// ============================================================================
// SESSION-ONLY JOURNEY ORIGIN CONTINUITY ACROSS BROWSER REFRESH (GATE 3B.2)
// ============================================================================

export const SESSION_ITINERARY_ORIGIN_REF_KEY = 'idemo_active_itinerary_detail_ctx_v1';

/**
 * Minimal non-sensitive session-only pointer distinguishing a Recommendation Details
 * view opened from a saved Planner itinerary stop vs. independent browsing / deep links.
 *
 * PRIVACY INVARIANT:
 * - Stored strictly in sessionStorage (never URL, never localStorage).
 * - Contains ONLY non-sensitive identifiers (`recId`, `countryId`, optional `planBundleId`, optional `scheduledDate`).
 * - Never stores GPS coordinates, addresses, medical labels, custom pickups, or full journey objects.
 */
export interface SessionItineraryOriginRef {
  recId: string;
  countryId: CountryId;
  planBundleId?: string;
  scheduledDate?: string;
}

function getDefaultSessionStorage(): MinimalKeyValueStorage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore restricted sessionStorage contexts
  }
  return null;
}

/**
 * Returns true only when a Planner journey origin is non-sensitive and safely
 * reconstructable from sanitized `idemo_schedule` metadata across a browser refresh.
 */
export function canPersistSessionItineraryOriginRef(
  origin: JourneyOriginContext | null | undefined
): boolean {
  if (!origin) return false;
  if (origin.isSensitive === true) return false;
  if (origin.source === 'live_gps' || origin.source === 'medical_recovery') return false;
  if (origin.source === 'custom_pickup' && origin.visitorConfirmedDisclosure !== true) return false;
  if (isLiveGpsOriginLabel(origin.label) || isSensitiveMedicalLocationLabel(origin.label)) return false;
  if (containsRawCoordinates(origin.label)) return false;
  return true;
}

export function saveSessionItineraryOriginRef(
  ref: SessionItineraryOriginRef,
  storage?: MinimalKeyValueStorage | null
): void {
  const target = storage === undefined ? getDefaultSessionStorage() : storage;
  if (!target) return;
  const normRecId = String(ref.recId || '').trim();
  if (!normRecId) return;
  const payload: SessionItineraryOriginRef = {
    recId: normRecId,
    countryId: normalizeCountryId(ref.countryId),
  };
  if (typeof ref.planBundleId === 'string' && ref.planBundleId.trim()) {
    payload.planBundleId = ref.planBundleId.trim().slice(0, 80);
  }
  if (typeof ref.scheduledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ref.scheduledDate.trim())) {
    payload.scheduledDate = ref.scheduledDate.trim();
  }
  try {
    target.setItem(SESSION_ITINERARY_ORIGIN_REF_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function readSessionItineraryOriginRef(
  storage?: MinimalKeyValueStorage | null
): SessionItineraryOriginRef | null {
  const target = storage === undefined ? getDefaultSessionStorage() : storage;
  if (!target) return null;
  try {
    const raw = target.getItem(SESSION_ITINERARY_ORIGIN_REF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const normRecId = String(parsed.recId || '').trim();
    const countryId = resolveExplicitCountryFromRawValue(parsed.countryId);
    if (!normRecId || !countryId) return null;
    const result: SessionItineraryOriginRef = {
      recId: normRecId,
      countryId,
    };
    if (typeof parsed.planBundleId === 'string' && parsed.planBundleId.trim()) {
      result.planBundleId = parsed.planBundleId.trim().slice(0, 80);
    }
    if (typeof parsed.scheduledDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.scheduledDate.trim())) {
      result.scheduledDate = parsed.scheduledDate.trim();
    }
    return result;
  } catch {
    return null;
  }
}

export function clearSessionItineraryOriginRef(
  storage?: MinimalKeyValueStorage | null
): void {
  const target = storage === undefined ? getDefaultSessionStorage() : storage;
  if (!target) return;
  try {
    target.removeItem(SESSION_ITINERARY_ORIGIN_REF_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Reconstructs a fresh, live-calculated `JourneyOriginContext` for a saved itinerary
 * recommendation across a browser refresh using ONLY:
 * 1. The minimal non-sensitive `sessionRef` proving the view originated from Planner, AND
 * 2. Live recalculation of `resolveConsecutiveJourneyLegs` over the current country-scoped
 *    `resolvedScheduledItems` (so reordered, removed, or rescheduled stops always recalculate accurately).
 *
 * Returns `null` (honest neutral fallback to normal global origin preference) whenever:
 * - No matching `sessionRef` exists (independent browsing or external shared link),
 * - Country or recommendation ID does not match,
 * - The stop was removed or archived,
 * - The bundle reference no longer matches the saved stop, OR
 * - The resolved origin is sensitive (live GPS, medical recovery, sensitive previous stop, or unconfirmed custom pickup).
 */
export function reconstructJourneyOriginFromSavedItinerary(params: {
  recId: string | null | undefined;
  countryId: CountryId;
  resolvedScheduledItems: readonly ScheduledJourneyItem[];
  language?: string;
  sessionRef: SessionItineraryOriginRef | null | undefined;
}): JourneyOriginContext | null {
  const { recId, countryId, resolvedScheduledItems, language = 'en', sessionRef } = params;
  if (!sessionRef || !recId) return null;

  const normRecId = String(recId).trim();
  const activeCountry = normalizeCountryId(countryId);
  if (!normRecId || sessionRef.recId !== normRecId || normalizeCountryId(sessionRef.countryId) !== activeCountry) {
    return null;
  }

  const scopedItems = selectScheduledItemsForCountry(resolvedScheduledItems, activeCountry);
  const matchingItem = scopedItems.find(
    (item) => String(item.id).trim() === normRecId && item.isAvailable !== false
  );
  if (!matchingItem) {
    return null;
  }

  if (sessionRef.planBundleId) {
    const persisted = readSanitizedPersistedOrigin(matchingItem, activeCountry);
    if (!persisted?.planBundleId || persisted.planBundleId.trim() !== sessionRef.planBundleId) {
      return null;
    }
  }

  const legs = resolveConsecutiveJourneyLegs(scopedItems, activeCountry, language);
  const leg = legs.get(normRecId);
  if (!leg || !leg.isAvailable || !leg.hasExplicitJourneyContext) {
    return null;
  }

  // Non-negotiable privacy boundary: never reconstruct sensitive, medical, live GPS, or unconfirmed origins
  if (
    leg.originSource === 'live_gps' ||
    leg.originSource === 'medical_recovery' ||
    leg.previousStopIsSensitive === true ||
    !leg.exportSafeOriginLabel ||
    containsRawCoordinates(leg.originLabel) ||
    isLiveGpsOriginLabel(leg.originLabel) ||
    isSensitiveMedicalLocationLabel(leg.originLabel)
  ) {
    return null;
  }

  return buildJourneyOriginContextFromLeg(leg, language);
}

