/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Recommendation } from '../types';
import { calculateRoadDistanceKm, calculateTaxiFare, locationService } from './locationService';
import { scoreRecommendation } from './recommendationEngine';

export type PlanTimeWindowHours = 2 | 4 | 6 | 8;
export type PlanStartHubId = 'new_belgrade' | 'expo_2027' | 'city_center' | 'zemun' | 'live_gps';
export type PlanMobilityMode = 'no_car' | 'with_car';

export interface StartHubOption {
  id: PlanStartHubId;
  coords: { lat: number; lng: number };
  labels: Record<string, string>;
}

export const PLAN_START_HUBS: Record<Exclude<PlanStartHubId, 'live_gps'>, StartHubOption> = {
  new_belgrade: {
    id: 'new_belgrade',
    coords: { lat: 44.8125, lng: 20.4139 }, // Ušće / Sava Center / New Belgrade business hub
    labels: {
      en: 'New Belgrade',
      sr: 'Novi Beograd',
      es: 'Nuevo Belgrado',
      de: 'Neu-Belgrad',
      ru: 'Новый Белград',
      zh: '新贝尔格莱德',
    },
  },
  expo_2027: {
    id: 'expo_2027',
    coords: { lat: 44.7176, lng: 20.2794 }, // EXPO 2027 Belgrade Complex (Surčin)
    labels: {
      en: 'EXPO 2027',
      sr: 'EXPO 2027',
      es: 'EXPO 2027',
      de: 'EXPO 2027',
      ru: 'ЭКСПО 2027',
      zh: 'EXPO 2027 园区',
    },
  },
  city_center: {
    id: 'city_center',
    coords: { lat: 44.8154, lng: 20.4607 }, // Republic Square
    labels: {
      en: 'City Center',
      sr: 'Centar grada',
      es: 'Centro',
      de: 'Stadtzentrum',
      ru: 'Центр города',
      zh: '市中心',
    },
  },
  zemun: {
    id: 'zemun',
    coords: { lat: 44.8415, lng: 20.4136 }, // Zemun Old Quarter
    labels: {
      en: 'Zemun',
      sr: 'Zemun',
      es: 'Zemun',
      de: 'Zemun',
      ru: 'Земун',
      zh: '泽蒙老城',
    },
  },
};

export interface TimeBoxedPlanRequest {
  hours: PlanTimeWindowHours;
  startHubId: PlanStartHubId;
  mobility: PlanMobilityMode;
  language: string;
  orbitX?: number;
  orbitY?: number;
  hasAppliedMoodOrbit?: boolean;
  budget?: number;
  selectedCategories?: string[];
  currentWeather?: 'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy';
  customOrigin?: { coords: { lat: number; lng: number }; label: string };
  recoveryPace?: 'gentle_calm' | 'indoor_uv_safe';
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
  advanceConfirmationNote: string | null;
  materialNotice: string | null;
  beforeYouGoNote: string | null;
  moodOrbitEnhanced: boolean;
  startHubLabel: string;
  tailorDraft: {
    primaryRecId: string;
    pickupPlace: string;
    transportMode: 'partner_pickup' | 'own_car';
    notes: string;
  };
}

function getLang(language: string): string {
  const l = String(language || 'en').toLowerCase();
  return ['en', 'sr', 'es', 'de', 'ru', 'zh'].includes(l) ? l : 'en';
}

export function getStartHubOrigin(
  startHubId: PlanStartHubId,
  language: string
): { coords: { lat: number; lng: number }; label: string } {
  const lang = getLang(language);
  if (startHubId === 'live_gps') {
    const active = locationService.getActiveOrigin();
    if (active.isLiveGps) {
      return {
        coords: active.coords,
        label: active.labels[lang] || active.labelEn,
      };
    }
  }
  const hub =
    PLAN_START_HUBS[startHubId === 'live_gps' ? 'new_belgrade' : startHubId] ||
    PLAN_START_HUBS.new_belgrade;
  return {
    coords: hub.coords,
    label: hub.labels[lang] || hub.labels.en,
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
 * Returns null if no reliable numeric figure exists (never fabricates spend!).
 */
export function parseEstimatedSpendEur(
  rawCost: string | undefined | null
): { min: number; max: number; isFree: boolean } | null {
  if (!rawCost || typeof rawCost !== 'string') return null;
  const text = rawCost.trim().toLowerCase();
  if (!text) return null;
  if (/\bfree\b|besplatno|gratis|kostenlos|бесплатно|免费/.test(text)) {
    return { min: 0, max: 0, isFree: true };
  }

  const matches = text.match(/\d+(?:[.,]\d+)?/g);
  if (!matches || matches.length === 0) return null;

  const nums = matches
    .map((m) => parseFloat(m.replace(',', '.')))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 2000);

  if (nums.length === 0) return null;

  // Guard against RSD values accidentally parsed as EUR if 'rsd' or 'din' is explicitly stated without €
  if ((text.includes('rsd') || text.includes('din')) && !text.includes('€') && !text.includes('eur')) {
    const minEur = Math.round(nums[0] / 117);
    const maxEur = Math.round((nums[1] ?? nums[0]) / 117);
    return { min: minEur, max: Math.max(minEur, maxEur), isFree: false };
  }

  const min = Math.round(nums[0]);
  const max = Math.round(nums[1] ?? nums[0]);
  return { min, max: Math.max(min, max), isFree: false };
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
      es: 'Se requiere reserva previa',
      de: 'Vorherige Buchung erforderlich',
      ru: 'Требуется предварительная запись',
      zh: '需提前预约时段',
    },
    host: {
      en: 'Advance confirmation required',
      sr: 'Potrebna potvrda unapred',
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
      es: 'Se recomienda confirmar horario previo para spa / bienestar.',
      de: 'Vorherige Terminbestätigung für Spa / Wellness empfohlen.',
      ru: 'Рекомендуется заранее подтвердить время для спа / велнеса.',
      zh: '建议提前确认水疗或康养预约时段。',
    },
    host: {
      en: 'Advance confirmation with the local host, winery, or boat operator.',
      sr: 'Potrebna potvrda unapred sa lokalnim domaćinom, vinarijom ili vodičem.',
      es: 'Confirmación previa con el anfitrión local, bodega o barco.',
      de: 'Vorabbestätigung beim lokalen Gastgeber, Weingut oder Bootsanbieter.',
      ru: 'Заранее подтвердите визит с местным гидом, винодельней или лодкой.',
      zh: '请提前与当地向导、酒庄或游船运营方确认时段。',
    },
    table: {
      en: 'Table reservation recommended',
      sr: 'Preporučena rezervacija stola',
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
  mobility: PlanMobilityMode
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
  const avgSpeed = roadKm > 35 ? 76 : 34;
  const mins = Math.max(8, Math.round((roadKm / avgSpeed) * 60));
  const taxi = mobility === 'no_car' ? calculateTaxiFare(roadKm).eurNum : 0;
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
      es: 'Rakija',
      de: 'Rakija',
      ru: 'Ракия',
      zh: '拉基亚品鉴',
    },
    solo: {
      en: 'Artisan rakija tasting',
      sr: 'Degustacija domaće rakije',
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
      es: 'una residencia real',
      de: 'eine Fürstenresidenz',
      ru: 'княжеский конак',
      zh: '王室官邸',
    },
    solo: {
      en: 'Inside Princess Ljubica’s Residence',
      sr: 'Konak kneginje Ljubice',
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
      es: 'alta cocina en Savamala',
      de: 'Fine Dining in Savamala',
      ru: 'ужин в Савамале',
      zh: '萨瓦马拉精致餐饮',
    },
    solo: {
      en: 'Fine dining at Salon 1905',
      sr: 'Gastronomija u Salonu 1905',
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
      es: 'arte moderno en Ušće',
      de: 'moderne Kunst am Ušće',
      ru: 'современное искусство на Ушче',
      zh: '乌什切现代艺术',
    },
    solo: {
      en: 'Contemporary art at Ušće',
      sr: 'Savremena umetnost na Ušću',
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
      es: 'la torre junto al río',
      de: 'der Nebojša-Turm',
      ru: 'башня Небойша',
      zh: '内博伊沙古塔',
    },
    solo: {
      en: 'History inside Nebojša Tower',
      sr: 'Istorija u Kuli Nebojša',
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
      es: 'el legado de Tesla',
      de: 'Teslas Erbe',
      ru: 'наследие Теслы',
      zh: '特斯拉传奇',
    },
    solo: {
      en: 'Inside the Nikola Tesla Museum',
      sr: 'Muzej Nikole Tesle',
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
      es: 'la cúpula de San Sava',
      de: 'der Dom des Hl. Sava',
      ru: 'Храм Святого Саввы',
      zh: '圣萨瓦大教堂',
    },
    solo: {
      en: 'Temple of Saint Sava',
      sr: 'Hram Svetog Save',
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
      es: 'la bohemia Skadarlija',
      de: 'das Künstlerviertel Skadarlija',
      ru: 'богемная Скадарлия',
      zh: '斯卡达利亚老街餐馆',
    },
    solo: {
      en: 'Bohemian dining in Skadarlija',
      sr: 'Boemsko veče u Tri Šešira',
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
      es: 'tapas balcánicas en Beton Hala',
      de: 'Balkan-Tapas in der Beton Hala',
      ru: 'балканская кухня в Бетон Хале',
      zh: '混凝土大厅巴尔干小食',
    },
    solo: {
      en: 'Balkan tapas at Beton Hala',
      sr: 'Balkanski ukusi u Ambaru',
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
      es: 'cocina italiana frente al Sava',
      de: 'italienische Küche am Fluss',
      ru: 'итальянская кухня у Савы',
      zh: '萨瓦河畔意式餐桌',
    },
    solo: {
      en: 'Italian dining at Beton Hala',
      sr: 'Comunale u Beton Hali',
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
      es: 'menú degustación en Dorćol',
      de: 'Degustationsmenü in Dorćol',
      ru: 'дегустационный ужин в Дорчоле',
      zh: '多尔乔尔品鉴菜单',
    },
    solo: {
      en: 'Modern Serbian dining at Homa',
      sr: 'Moderna gastronomija u Homi',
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
      es: 'modernismo yugoslavo',
      de: 'jugoslawische Moderne',
      ru: 'югославский модернизм',
      zh: '南斯拉夫现代主义建筑',
    },
    solo: {
      en: 'Modernist Belgrade on foot',
      sr: 'Modernistički Beograd peške',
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
      es: 'los silos culturales del Danubio',
      de: 'die Kunstsilos an der Donau',
      ru: 'арт-силосы на Дунае',
      zh: '多瑙河艺术筒仓',
    },
    solo: {
      en: 'Art & river air at Silosi',
      sr: 'Umetnost i reka u Silosima',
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
      es: 'la Fortaleza de Belgrado',
      de: 'die Festung von Belgrad',
      ru: 'Белградская крепость',
      zh: '贝尔格莱德要塞',
    },
    solo: {
      en: 'Belgrade Fortress & confluence views',
      sr: 'Beogradska tvrđava i pogled na ušće',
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
      es: 'una pausa termal',
      de: 'eine Thermal-Auszeit',
      ru: 'термальный спа-отдых',
      zh: '温泉水疗静谧时光',
    },
    solo: {
      en: 'A quiet thermal spa pause',
      sr: 'Miran termalni spa predah',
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
      es: 'Zemun junto al Danubio',
      de: 'Zemun an der Donau',
      ru: 'Земун у Дуная',
      zh: '多瑙河畔泽蒙老城',
    },
    solo: {
      en: 'Old Zemun & the Danube quay',
      sr: 'Stari Zemun i dunavski kej',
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
      es: 'noche junto al río Sava',
      de: 'Nachtleben am Sava-Ufer',
      ru: 'ночная жизнь у Савы',
      zh: '萨瓦河畔夜生活',
    },
    solo: {
      en: 'After-hours on the Sava',
      sr: 'Veče na savskoj obali',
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
      es: 'el Dorćol histórico',
      de: 'das historische Dorćol',
      ru: 'исторический Дорчол',
      zh: '历史街区多尔乔尔',
    },
    solo: {
      en: 'Ottoman heritage in Dorćol',
      sr: 'Bajrakli džamija na Dorćolu',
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
      es: 'kayak bajo la fortaleza',
      de: 'Kajakfahren am Zusammenfluss',
      ru: 'каякинг у крепости',
      zh: '要塞下的河面皮划艇',
    },
    solo: {
      en: 'Sunset kayaking beneath the fortress',
      sr: 'Kajak u zalazak sunca pod tvrđavom',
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
      es: 'la orilla de Ada Ciganlija',
      de: 'das Seeufer von Ada Ciganlija',
      ru: 'озеро Ада Циганлия',
      zh: '阿达湖畔悠闲时光',
    },
    solo: {
      en: 'Lakeside hours at Ada Ciganlija',
      sr: 'Opuštanje na Adi Ciganliji',
      es: 'Horas junto al lago en Ada Ciganlija',
      de: 'Stunden am See von Ada Ciganlija',
      ru: 'Отдых у воды на Аде Циганлии',
      zh: '阿达湖畔慢时光',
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

function getStopEditorialPhrase(rec: Recommendation, language: string, mode: 'paired' | 'solo'): string {
  const lang = getLang(language);
  const combined = `${rec.title || ''} ${getLocalizedStopName(rec, language)}`;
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
  usedTitles?: Set<string>
): string {
  const lang = getLang(language);
  const connector = lang === 'zh' ? '与' : lang === 'sr' ? 'i' : lang === 'es' ? 'y' : lang === 'ru' ? 'и' : '&';

  let title = '';
  if (stops.length >= 2) {
    const first = getStopEditorialPhrase(stops[0], lang, 'paired');
    const second = getStopEditorialPhrase(stops[1], lang, 'paired');
    if (first.toLowerCase() !== second.toLowerCase()) {
      title = lang === 'zh' ? `${first}${connector}${second}` : `${capitalizeFirst(first)} ${connector} ${second}`;
    } else {
      title = `${cleanShortStopTitle(stops[0], lang)} ${connector} ${cleanShortStopTitle(stops[1], lang)}`;
    }
  } else if (stops.length === 1) {
    title = capitalizeFirst(getStopEditorialPhrase(stops[0], lang, 'solo'));
  }

  if (!title) {
    title = stops[0] ? getLocalizedStopName(stops[0], lang) : 'Serbia Outing';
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

interface SpendBreakdown {
  legacyLabel: string | null;
  compactLabel: string | null;
  includesNote: string | null;
}

function buildEstimatedSpendBreakdown(
  stops: Recommendation[],
  roundTripTaxiEur: number,
  mobility: PlanMobilityMode,
  language: string
): SpendBreakdown {
  const lang = getLang(language);
  let venueMin = 0;
  let venueMax = 0;
  let hasAnyVenueCost = false;
  let allParsedFree = true;

  for (const s of stops) {
    const parsed = parseEstimatedSpendEur(s.estimatedCost);
    if (parsed) {
      hasAnyVenueCost = true;
      venueMin += parsed.min;
      venueMax += parsed.max;
      if (!parsed.isFree) allParsedFree = false;
    } else {
      allParsedFree = false;
    }
  }

  const taxiTotal = mobility === 'no_car' ? Math.round(roundTripTaxiEur) : 0;

  if (!hasAnyVenueCost && taxiTotal <= 0) {
    return { legacyLabel: null, compactLabel: null, includesNote: null };
  }

  const estPrefix: Record<string, string> = {
    en: 'Est. ',
    sr: 'Okvirno ',
    es: 'Est. ',
    de: 'Ca. ',
    ru: 'Около ',
    zh: '约 ',
  };
  const prefix = estPrefix[lang] || estPrefix.en;

  if (!hasAnyVenueCost && taxiTotal > 0) {
    const legacyByLang: Record<string, string> = {
      sr: `~€${taxiTotal} povratni taksi (ulaznice/trošak na mestu po izboru)`,
      es: `~€${taxiTotal} taxi ida y vuelta (consumo en el lugar aparte)`,
      de: `~€${taxiTotal} Taxi hin & zurück (Ausgaben vor Ort variabel)`,
      ru: `~€${taxiTotal} такси туда и обратно (расходы на месте по выбору)`,
      zh: `往返出租车约 €${taxiTotal}（现场消费视个人选择）`,
      en: `~€${taxiTotal} return taxi (on-site spend varies)`,
    };
    const includesByLang: Record<string, string> = {
      sr: `Povratni taksi (~€${taxiTotal}); trošak na mestu zavisi od izbora`,
      es: `Taxi ida y vuelta (~€${taxiTotal}); consumo en el lugar aparte`,
      de: `Taxi hin & zurück (~€${taxiTotal}); Ausgaben vor Ort variabel`,
      ru: `Такси туда и обратно (~€${taxiTotal}); расходы на месте по выбору`,
      zh: `含往返出租车约 €${taxiTotal}，现场消费视个人选择`,
      en: `Return taxi (~€${taxiTotal}); on-site spend varies`,
    };
    return {
      legacyLabel: legacyByLang[lang] || legacyByLang.en,
      compactLabel: `${prefix}€${taxiTotal}`,
      includesNote: includesByLang[lang] || includesByLang.en,
    };
  }

  if (allParsedFree && taxiTotal <= 0) {
    const freeByLang: Record<string, string> = {
      sr: 'Besplatno',
      es: 'Gratuito',
      de: 'Kostenfrei',
      ru: 'Бесплатно',
      zh: '免费',
      en: 'Free',
    };
    const freeStr = freeByLang[lang] || freeByLang.en;
    return { legacyLabel: freeStr, compactLabel: freeStr, includesNote: null };
  }

  const totalMin = venueMin + taxiTotal;
  const totalMax = Math.max(totalMin, venueMax + taxiTotal);
  const rawRange = totalMin === totalMax ? `€${totalMin}` : `€${totalMin}–€${totalMax}`;
  const tildeRange = `~${rawRange}`;

  if (taxiTotal > 0) {
    const legacyByLang: Record<string, string> = {
      sr: `${tildeRange} (uključujući ~€${taxiTotal} taksi)`,
      es: `${tildeRange} (incl. ~€${taxiTotal} taxi)`,
      de: `${tildeRange} (inkl. ~€${taxiTotal} Taxi)`,
      ru: `${tildeRange} (вкл. ~€${taxiTotal} такси)`,
      zh: `${tildeRange}（含约 €${taxiTotal} 出租车）`,
      en: `${tildeRange} (incl. ~€${taxiTotal} return taxi)`,
    };
    const includesByLang: Record<string, string> = {
      sr: `Uključuje povratni taksi (~€${taxiTotal}) i okvirne cene mesta`,
      es: `Incluye taxi ida y vuelta (~€${taxiTotal}) y gasto estimado en paradas`,
      de: `Inkl. Taxi hin & zurück (~€${taxiTotal}) und geschätzte Eintritt-/Verzehrkosten`,
      ru: `Включает такси туда и обратно (~€${taxiTotal}) и примерные расходы на местах`,
      zh: `包含往返出租车（约 €${taxiTotal}）及各站预计消费`,
      en: `Includes ~€${taxiTotal} return taxi and venue estimates`,
    };
    return {
      legacyLabel: legacyByLang[lang] || legacyByLang.en,
      compactLabel: `${prefix}${rawRange}`,
      includesNote: includesByLang[lang] || includesByLang.en,
    };
  }

  const venueOnlyIncludes: Record<string, string> = {
    sr: 'Okvirni trošak na mestima (bez troška taksija)',
    es: 'Gasto estimado en las paradas (sin coste de taxi)',
    de: 'Geschätzte Ausgaben vor Ort (ohne Taxikosten)',
    ru: 'Ориентировочные расходы на местах (без такси)',
    zh: '各站预计消费（不含出租车费用）',
    en: 'Estimated venue spend (excluding fuel or parking)',
  };

  return {
    legacyLabel: tildeRange,
    compactLabel: `${prefix}${rawRange}`,
    includesNote: venueOnlyIncludes[lang] || venueOnlyIncludes.en,
  };
}

function buildTailorBriefNote(
  stops: Recommendation[],
  hours: PlanTimeWindowHours,
  startHubLabel: string,
  mobility: PlanMobilityMode,
  language: string
): string {
  const stopTitles = stops.map((s) => s.title).join(' + ');
  const mobilityText =
    mobility === 'no_car'
      ? language === 'sr'
        ? 'bez auta'
        : 'no car'
      : language === 'sr'
        ? 'sopstveni auto'
        : 'with car';

  const raw =
    language === 'sr'
      ? `${hours}h plan iz ${startHubLabel} (${mobilityText}): ${stopTitles}. Molim prilagodite tempo, prevoz i eventualne rezervacije.`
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

  const origin = request.customOrigin
    ? request.customOrigin
    : getStartHubOrigin(request.startHubId, request.language);
  const windowMinutes = request.hours * 60;
  const isRecoveryMode = Boolean(request.recoveryPace);

  // Max practical one-way transit by time window & mobility so plans remain realistic & unhurried
  const baseMaxOneWay =
    request.mobility === 'no_car'
      ? request.hours <= 2
        ? 24
        : request.hours <= 4
          ? 38
          : request.hours <= 6
            ? 55
            : 75
      : request.hours <= 2
        ? 30
        : request.hours <= 4
          ? 50
          : request.hours <= 6
            ? 85
            : 150;
  const maxOneWayMinutes = request.customOrigin ? Math.max(baseMaxOneWay, 45) : baseMaxOneWay;

  interface ScoredCandidate {
    rec: Recommendation;
    coords: { lat: number; lng: number };
    visitMins: number;
    outbound: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number };
    roundTripTotalMins: number;
    score: number;
    primaryCat: string;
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

    const outbound = estimateLegMinutes(origin.coords, coords, request.mobility);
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

    const engineScore = scoreRecommendation(rec, {
      budget: request.budget ?? 120,
      time: request.hours,
      days: '1-2',
      timeOfDay: 'Any',
      selectedCategories: request.selectedCategories || [],
      currentWeather: request.currentWeather || 'Sunny',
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

    eligible.push({
      rec,
      coords,
      visitMins,
      outbound,
      roundTripTotalMins,
      score: engineScore + proximityBonus + evergreenPenalty + recoveryAdjustment,
      primaryCat,
    });
  }

  eligible.sort((a, b) => b.score - a.score);

  const plans: CuratedTimeBoxedPlan[] = [];
  const usedPrimaryIds = new Set<string>();
  const usedAllIds = new Set<string>();
  const usedTitles = new Set<string>();

  for (const primary of eligible) {
    if (plans.length >= maxPlans) break;
    if (usedPrimaryIds.has(primary.rec.id) || usedAllIds.has(primary.rec.id)) continue;

    let stops: Recommendation[] = [primary.rec];
    let totalMinutes = primary.roundTripTotalMins;
    let returnLeg = primary.outbound;
    let hopTaxiEur = 0;

    // For 4h+ windows, opportunistically pair with a nearby complementary stop (different category)
    if (request.hours >= 4) {
      let bestPair: {
        cand: ScoredCandidate;
        hop: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number };
        ret: { roadKm: number; mins: number; mode: 'walk' | 'taxi' | 'car'; taxiEur: number };
        combinedMins: number;
      } | null = null;

      for (const second of eligible) {
        if (second.rec.id === primary.rec.id || usedAllIds.has(second.rec.id)) continue;
        if (second.primaryCat === primary.primaryCat) continue;

        const hop = estimateLegMinutes(primary.coords, second.coords, request.mobility);
        if (hop.mins > (request.hours <= 4 ? 15 : 30)) continue;

        const ret = estimateLegMinutes(second.coords, origin.coords, request.mobility);
        const adjustedVisit1 = Math.min(primary.visitMins, request.hours <= 4 ? 95 : primary.visitMins);
        const adjustedVisit2 = Math.min(second.visitMins, request.hours <= 4 ? 85 : second.visitMins);
        const combinedMins = primary.outbound.mins + adjustedVisit1 + hop.mins + adjustedVisit2 + ret.mins;

        if (combinedMins <= windowMinutes + 10) {
          bestPair = { cand: second, hop, ret, combinedMins };
          break; // Already sorted by highest score!
        }
      }

      if (bestPair) {
        stops = [primary.rec, bestPair.cand.rec];
        totalMinutes = bestPair.combinedMins;
        returnLeg = bestPair.ret;
        hopTaxiEur = bestPair.hop.taxiEur;
      }
    }

    stops.forEach((s) => usedAllIds.add(s.id));
    usedPrimaryIds.add(primary.rec.id);

    const roundTripTaxiEur = primary.outbound.taxiEur + hopTaxiEur + returnLeg.taxiEur;
    const spend = buildEstimatedSpendBreakdown(
      stops,
      roundTripTaxiEur,
      request.mobility,
      request.language
    );
    const guidance = classifyAdvanceGuidance(stops, request.language);

    plans.push({
      id: `tbplan_${request.startHubId}_${request.hours}h_${stops.map((s) => s.id).join('_')}`,
      editorialTitle: buildGroundedEditorialTitle(stops, request.language, usedTitles),
      stops,
      totalMinutes,
      totalTimeLabel: formatTotalDuration(totalMinutes, request.language),
      compactTimeLabel: formatCompactDuration(totalMinutes, request.language),
      outboundMinutes: primary.outbound.mins,
      returnMinutes: returnLeg.mins,
      travelAndReturnSummary: buildTravelReturnSummary(
        primary.outbound,
        returnLeg,
        origin.label,
        request.mobility,
        request.language
      ),
      compactTravelSummary: buildCompactTravelSummary(
        primary.outbound,
        returnLeg,
        origin.label,
        request.mobility,
        request.language
      ),
      estimatedSpendLabel: spend.legacyLabel,
      compactSpendLabel: spend.compactLabel,
      spendIncludesNote: spend.includesNote,
      advanceConfirmationNote: guidance.legacyNote,
      materialNotice: guidance.materialNotice,
      beforeYouGoNote: guidance.beforeYouGoNote,
      moodOrbitEnhanced: Boolean(request.hasAppliedMoodOrbit),
      startHubLabel: origin.label,
      tailorDraft: {
        primaryRecId: primary.rec.id,
        pickupPlace: origin.label,
        transportMode: request.mobility === 'no_car' ? 'partner_pickup' : 'own_car',
        notes: buildTailorBriefNote(stops, request.hours, origin.label, request.mobility, request.language),
      },
    });
  }

  return plans;
}
