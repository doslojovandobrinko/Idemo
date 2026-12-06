/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BelgradeCalendarDate,
  addDaysToCalendarDate,
  getChineseLunarFestivals,
  getOrthodoxEasterDate,
  getUsThanksgivingDate,
  getWesternEasterDate,
  isSameCalendarDate,
} from './seasonalHolidayDates';
import {
  SeasonalHeaderHolidayId,
  SeasonalLanguageCode,
  getSeasonalHeaderGreetingText,
  normalizeSeasonalLanguage,
} from '../data/translations/seasonalGreetings';

export type SeasonalMotifId =
  | 'bat'
  | 'deda_mraz_sleigh'
  | 'badnjak_sprig'
  | 'serbian_ribbon'
  | 'red_egg'
  | 'natalijina_ramonda'
  | 'gold_spark'
  | 'pink_bunny'
  | 'us_firework'
  | 'thanksgiving_turkey'
  | 'santa_sleigh_reindeer'
  | 'twelve_grapes'
  | 'decorated_egg'
  | 'gold_star'
  | 'evergreen_berries'
  | 'snowflake'
  | 'red_lantern'
  | 'two_lanterns'
  | 'mid_autumn_moon';

export type SeasonalDateRule =
  | { kind: 'fixed'; month: number; day: number }
  | { kind: 'fixed_range'; month: number; startDay: number; endDay: number }
  | { kind: 'western_easter_sunday' }
  | { kind: 'orthodox_easter_sunday' }
  | { kind: 'orthodox_easter_sun_mon' }
  | { kind: 'us_thanksgiving' }
  | { kind: 'chinese_spring_festival' }
  | { kind: 'chinese_lantern_festival' }
  | { kind: 'chinese_mid_autumn' };

export interface SeasonalHolidayDefinition {
  id: SeasonalHeaderHolidayId;
  language: SeasonalLanguageCode;
  occasionName: string;
  dateRuleLabel: string;
  motif: SeasonalMotifId;
  rule: SeasonalDateRule;
  /** Commemorative occasions keep calm, still presentation. */
  commemorative?: boolean;
}

export interface ActiveSeasonalHeaderHoliday {
  id: SeasonalHeaderHolidayId;
  language: SeasonalLanguageCode;
  year: number;
  motif: SeasonalMotifId;
  occasionName: string;
  dateRuleLabel: string;
  greeting: string;
  liveEnabled: boolean;
  commemorative?: boolean;
  /** Backwards-compatible translation key reference for Halloween */
  translationKey?: 'seasonal_greeting_halloween';
}

/**
 * Staged rollout gate:
 * Only Halloween is enabled live for visitors initially.
 * All other occasions remain complete in the calendar and available in the dev-only preview
 * until visually approved.
 */
export const ENABLED_LIVE_HOLIDAY_IDS: ReadonlySet<SeasonalHeaderHolidayId> = new Set([
  'halloween',
]);

export function isSeasonalHolidayLiveEnabled(id: SeasonalHeaderHolidayId): boolean {
  return ENABLED_LIVE_HOLIDAY_IDS.has(id);
}

/**
 * Authoritative 28-entry language-scoped holiday calendar for IDEMO Serbia.
 * Display dates follow the specified observance dates in Europe/Belgrade,
 * even when a substitute public holiday falls elsewhere.
 */
export const SEASONAL_HOLIDAY_CALENDAR: readonly SeasonalHolidayDefinition[] = [
  // SERBIAN — SR (6)
  {
    id: 'sr_nova_godina',
    language: 'sr',
    occasionName: 'Nova godina',
    dateRuleLabel: '1–2 January',
    motif: 'deda_mraz_sleigh',
    rule: { kind: 'fixed_range', month: 1, startDay: 1, endDay: 2 },
  },
  {
    id: 'sr_bozic',
    language: 'sr',
    occasionName: 'Božić',
    dateRuleLabel: '7 January',
    motif: 'badnjak_sprig',
    rule: { kind: 'fixed', month: 1, day: 7 },
  },
  {
    id: 'sr_sretenje',
    language: 'sr',
    occasionName: 'Sretenje',
    dateRuleLabel: '15–16 February',
    motif: 'serbian_ribbon',
    rule: { kind: 'fixed_range', month: 2, startDay: 15, endDay: 16 },
  },
  {
    id: 'sr_vaskrs',
    language: 'sr',
    occasionName: 'Vaskrs',
    dateRuleLabel: 'Orthodox Easter Sunday & Monday',
    motif: 'red_egg',
    rule: { kind: 'orthodox_easter_sun_mon' },
  },
  {
    id: 'halloween',
    language: 'sr',
    occasionName: 'Noć veštica',
    dateRuleLabel: '31 October',
    motif: 'bat',
    rule: { kind: 'fixed', month: 10, day: 31 },
  },
  {
    id: 'sr_dan_primirja',
    language: 'sr',
    occasionName: 'Dan primirja',
    dateRuleLabel: '11 November',
    motif: 'natalijina_ramonda',
    rule: { kind: 'fixed', month: 11, day: 11 },
    commemorative: true,
  },

  // ENGLISH — EN (6)
  {
    id: 'en_new_year',
    language: 'en',
    occasionName: 'New Year',
    dateRuleLabel: '1 January',
    motif: 'gold_spark',
    rule: { kind: 'fixed', month: 1, day: 1 },
  },
  {
    id: 'en_easter',
    language: 'en',
    occasionName: 'Easter',
    dateRuleLabel: 'Western Easter Sunday',
    motif: 'pink_bunny',
    rule: { kind: 'western_easter_sunday' },
  },
  {
    id: 'en_independence_day',
    language: 'en',
    occasionName: 'Independence Day',
    dateRuleLabel: '4 July',
    motif: 'us_firework',
    rule: { kind: 'fixed', month: 7, day: 4 },
  },
  {
    id: 'halloween',
    language: 'en',
    occasionName: 'Halloween',
    dateRuleLabel: '31 October',
    motif: 'bat',
    rule: { kind: 'fixed', month: 10, day: 31 },
  },
  {
    id: 'en_thanksgiving',
    language: 'en',
    occasionName: 'Thanksgiving',
    dateRuleLabel: '4th Thursday of November',
    motif: 'thanksgiving_turkey',
    rule: { kind: 'us_thanksgiving' },
  },
  {
    id: 'en_christmas',
    language: 'en',
    occasionName: 'Christmas',
    dateRuleLabel: '25 December',
    motif: 'santa_sleigh_reindeer',
    rule: { kind: 'fixed', month: 12, day: 25 },
  },

  // SPANISH — ES (4)
  {
    id: 'es_ano_nuevo',
    language: 'es',
    occasionName: 'Año Nuevo',
    dateRuleLabel: '1 January',
    motif: 'twelve_grapes',
    rule: { kind: 'fixed', month: 1, day: 1 },
  },
  {
    id: 'es_pascua',
    language: 'es',
    occasionName: 'Pascua',
    dateRuleLabel: 'Western Easter Sunday',
    motif: 'decorated_egg',
    rule: { kind: 'western_easter_sunday' },
  },
  {
    id: 'halloween',
    language: 'es',
    occasionName: 'Halloween',
    dateRuleLabel: '31 October',
    motif: 'bat',
    rule: { kind: 'fixed', month: 10, day: 31 },
  },
  {
    id: 'es_navidad',
    language: 'es',
    occasionName: 'Navidad',
    dateRuleLabel: '25 December',
    motif: 'gold_star',
    rule: { kind: 'fixed', month: 12, day: 25 },
  },

  // GERMAN — DE (4)
  {
    id: 'de_neujahr',
    language: 'de',
    occasionName: 'Neujahr',
    dateRuleLabel: '1 January',
    motif: 'gold_spark',
    rule: { kind: 'fixed', month: 1, day: 1 },
  },
  {
    id: 'de_ostern',
    language: 'de',
    occasionName: 'Ostern',
    dateRuleLabel: 'Western Easter Sunday',
    motif: 'pink_bunny',
    rule: { kind: 'western_easter_sunday' },
  },
  {
    id: 'halloween',
    language: 'de',
    occasionName: 'Halloween',
    dateRuleLabel: '31 October',
    motif: 'bat',
    rule: { kind: 'fixed', month: 10, day: 31 },
  },
  {
    id: 'de_weihnachten',
    language: 'de',
    occasionName: 'Weihnachten',
    dateRuleLabel: '25 December',
    motif: 'evergreen_berries',
    rule: { kind: 'fixed', month: 12, day: 25 },
  },

  // RUSSIAN — RU (4)
  {
    id: 'ru_new_year',
    language: 'ru',
    occasionName: 'Новый год',
    dateRuleLabel: '1 January',
    motif: 'snowflake',
    rule: { kind: 'fixed', month: 1, day: 1 },
  },
  {
    id: 'ru_christmas',
    language: 'ru',
    occasionName: 'Рождество',
    dateRuleLabel: '7 January',
    motif: 'gold_star',
    rule: { kind: 'fixed', month: 1, day: 7 },
  },
  {
    id: 'ru_easter',
    language: 'ru',
    occasionName: 'Пасха',
    dateRuleLabel: 'Orthodox Easter Sunday',
    motif: 'red_egg',
    rule: { kind: 'orthodox_easter_sunday' },
  },
  {
    id: 'halloween',
    language: 'ru',
    occasionName: 'Хэллоуин',
    dateRuleLabel: '31 October',
    motif: 'bat',
    rule: { kind: 'fixed', month: 10, day: 31 },
  },

  // CHINESE — ZH (4)
  {
    id: 'zh_spring_festival',
    language: 'zh',
    occasionName: '春节 (Spring Festival)',
    dateRuleLabel: 'Lunar 1/1',
    motif: 'red_lantern',
    rule: { kind: 'chinese_spring_festival' },
  },
  {
    id: 'zh_lantern_festival',
    language: 'zh',
    occasionName: '元宵节 (Lantern Festival)',
    dateRuleLabel: 'Lunar 1/15',
    motif: 'two_lanterns',
    rule: { kind: 'chinese_lantern_festival' },
  },
  {
    id: 'zh_mid_autumn',
    language: 'zh',
    occasionName: '中秋节 (Mid-Autumn Festival)',
    dateRuleLabel: 'Lunar 8/15',
    motif: 'mid_autumn_moon',
    rule: { kind: 'chinese_mid_autumn' },
  },
  {
    id: 'halloween',
    language: 'zh',
    occasionName: '万圣节 (Halloween)',
    dateRuleLabel: '31 October',
    motif: 'bat',
    rule: { kind: 'fixed', month: 10, day: 31 },
  },
];

/**
 * Returns the concrete Belgrade calendar date(s) for a holiday rule in a given year.
 */
export function getHolidayDatesForYear(
  rule: SeasonalDateRule,
  year: number
): BelgradeCalendarDate[] {
  switch (rule.kind) {
    case 'fixed':
      return [{ year, month: rule.month, day: rule.day }];
    case 'fixed_range': {
      const dates: BelgradeCalendarDate[] = [];
      for (let day = rule.startDay; day <= rule.endDay; day++) {
        dates.push({ year, month: rule.month, day });
      }
      return dates;
    }
    case 'western_easter_sunday':
      return [getWesternEasterDate(year)];
    case 'orthodox_easter_sunday':
      return [getOrthodoxEasterDate(year)];
    case 'orthodox_easter_sun_mon': {
      const sunday = getOrthodoxEasterDate(year);
      return [sunday, addDaysToCalendarDate(sunday, 1)];
    }
    case 'us_thanksgiving':
      return [getUsThanksgivingDate(year)];
    case 'chinese_spring_festival': {
      const festivals = getChineseLunarFestivals(year);
      return festivals ? [festivals.springFestival] : [];
    }
    case 'chinese_lantern_festival': {
      const festivals = getChineseLunarFestivals(year);
      return festivals ? [festivals.lanternFestival] : [];
    }
    case 'chinese_mid_autumn': {
      const festivals = getChineseLunarFestivals(year);
      return festivals ? [festivals.midAutumnFestival] : [];
    }
  }
}

export function doesHolidayMatchDate(
  definition: SeasonalHolidayDefinition,
  date: BelgradeCalendarDate
): boolean {
  const candidates = getHolidayDatesForYear(definition.rule, date.year);
  return candidates.some((candidate) => isSameCalendarDate(candidate, date));
}

export function buildActiveSeasonalHoliday(
  definition: SeasonalHolidayDefinition,
  year: number
): ActiveSeasonalHeaderHoliday {
  return {
    id: definition.id,
    language: definition.language,
    year,
    motif: definition.motif,
    occasionName: definition.occasionName,
    dateRuleLabel: definition.dateRuleLabel,
    greeting: getSeasonalHeaderGreetingText(definition.language, definition.id),
    liveEnabled: isSeasonalHolidayLiveEnabled(definition.id),
    commemorative: definition.commemorative,
    translationKey: definition.id === 'halloween' ? 'seasonal_greeting_halloween' : undefined,
  };
}

export function getHolidaysForLanguage(language: string): SeasonalHolidayDefinition[] {
  const lang = normalizeSeasonalLanguage(language);
  return SEASONAL_HOLIDAY_CALENDAR.filter((entry) => entry.language === lang);
}

export function findHolidayDefinition(
  language: string,
  holidayId: string
): SeasonalHolidayDefinition | null {
  const lang = normalizeSeasonalLanguage(language);
  return (
    SEASONAL_HOLIDAY_CALENDAR.find(
      (entry) => entry.language === lang && entry.id === holidayId
    ) || null
  );
}

export function getPrimaryDateForHoliday(
  definition: SeasonalHolidayDefinition,
  year: number
): BelgradeCalendarDate | null {
  const dates = getHolidayDatesForYear(definition.rule, year);
  return dates[0] || null;
}

/**
 * Resolves the active seasonal header holiday for a language and Belgrade calendar date.
 * By default (`includeUnenabled: false`), only holidays in `ENABLED_LIVE_HOLIDAY_IDS`
 * (currently Halloween only) activate automatically for visitors.
 */
export function resolveSeasonalHolidayForDate(
  language: string,
  date: BelgradeCalendarDate,
  options?: { includeUnenabled?: boolean }
): ActiveSeasonalHeaderHoliday | null {
  const lang = normalizeSeasonalLanguage(language);
  const includeUnenabled = Boolean(options?.includeUnenabled);

  for (const definition of SEASONAL_HOLIDAY_CALENDAR) {
    if (definition.language !== lang) continue;
    if (!includeUnenabled && !isSeasonalHolidayLiveEnabled(definition.id)) continue;
    if (doesHolidayMatchDate(definition, date)) {
      return buildActiveSeasonalHoliday(definition, date.year);
    }
  }

  return null;
}
