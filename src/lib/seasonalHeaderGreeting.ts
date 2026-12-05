/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BelgradeCalendarDate,
  getBelgradeCalendarDate,
  getDevSeasonalDateOverride,
  getDevSeasonalHolidayOverride,
  isDevSeasonalPreviewQueryEnabled,
  parseIsoCalendarDate,
} from './seasonalHolidayDates';
import {
  ActiveSeasonalHeaderHoliday,
  ENABLED_LIVE_HOLIDAY_IDS,
  SEASONAL_HOLIDAY_CALENDAR,
  SeasonalHolidayDefinition,
  SeasonalMotifId,
  buildActiveSeasonalHoliday,
  findHolidayDefinition,
  getHolidayDatesForYear,
  getHolidaysForLanguage,
  getPrimaryDateForHoliday,
  isSeasonalHolidayLiveEnabled,
  resolveSeasonalHolidayForDate,
} from './seasonalHolidayCalendar';
import {
  SEASONAL_HEADER_GREETINGS,
  SeasonalHeaderHolidayId,
  SeasonalLanguageCode,
  getSeasonalHeaderGreetingText,
  normalizeSeasonalLanguage,
} from '../data/translations/seasonalGreetings';

export type {
  ActiveSeasonalHeaderHoliday,
  BelgradeCalendarDate,
  SeasonalHeaderHolidayId,
  SeasonalHolidayDefinition,
  SeasonalLanguageCode,
  SeasonalMotifId,
};

export {
  ENABLED_LIVE_HOLIDAY_IDS,
  SEASONAL_HEADER_GREETINGS,
  SEASONAL_HOLIDAY_CALENDAR,
  buildActiveSeasonalHoliday,
  findHolidayDefinition,
  getBelgradeCalendarDate,
  getDevSeasonalDateOverride,
  getDevSeasonalHolidayOverride,
  getHolidayDatesForYear,
  getHolidaysForLanguage,
  getPrimaryDateForHoliday,
  getSeasonalHeaderGreetingText,
  isDevSeasonalPreviewQueryEnabled,
  isSeasonalHolidayLiveEnabled,
  normalizeSeasonalLanguage,
  parseIsoCalendarDate,
  resolveSeasonalHolidayForDate,
};

const SESSION_STORAGE_KEY = 'idemo_seasonal_header_seen_v1';
const completedInMemory = new Set<string>();

export interface ActiveSeasonalHolidayOptions {
  language?: string;
  allowDevOverride?: boolean;
  isDev?: boolean;
  /** When true (strictly dev preview), allows resolving holidays not yet enabled live. */
  includeUnenabled?: boolean;
  /** Explicit dev preview date override (YYYY-MM-DD or BelgradeCalendarDate). */
  simulatedDate?: BelgradeCalendarDate | null;
  /** Explicit dev preview holiday ID override for the active language. */
  previewHolidayId?: SeasonalHeaderHolidayId | null;
}

/**
 * Resolves the active seasonal header holiday for the visitor's language and Europe/Belgrade date.
 * - Production / live mode: activates ONLY holidays in ENABLED_LIVE_HOLIDAY_IDS (currently Halloween).
 * - Development preview mode (strictly DEV): supports simulated dates and previewing all 28 occasions.
 */
export function getActiveSeasonalHeaderHoliday(
  now: Date = new Date(),
  options?: ActiveSeasonalHolidayOptions
): ActiveSeasonalHeaderHoliday | null {
  const lang = normalizeSeasonalLanguage(options?.language);
  const isDev = options?.isDev ?? Boolean(import.meta.env?.DEV);
  const allowDevOverride = options?.allowDevOverride !== false;

  // Explicit dev-only holiday selection (used by DevSeasonalPreviewDrawer or ?seasonalHoliday=...)
  const forcedHolidayId =
    isDev && allowDevOverride
      ? options?.previewHolidayId || (getDevSeasonalHolidayOverride(isDev) as SeasonalHeaderHolidayId | null)
      : null;

  const date =
    isDev && allowDevOverride && options?.simulatedDate
      ? options.simulatedDate
      : getBelgradeCalendarDate(now, { allowDevOverride, isDev });

  if (forcedHolidayId) {
    const def = findHolidayDefinition(lang, forcedHolidayId);
    if (def) {
      return buildActiveSeasonalHoliday(def, date.year);
    }
    // If the forced holiday belongs to another language, return null for this language
    // so switching language during preview immediately evaluates the new language accurately.
    return null;
  }

  const includeUnenabled = Boolean(isDev && options?.includeUnenabled);
  return resolveSeasonalHolidayForDate(lang, date, { includeUnenabled });
}

/**
 * Builds the session-once occurrence key.
 * Because two-day holidays (e.g. sr_nova_godina Jan 1–2, sr_sretenje Feb 15–16,
 * sr_vaskrs Orthodox Sun & Mon) share the same holidayId and occurrence year,
 * both days automatically share one single session key and never replay across days.
 */
export function buildSeasonalGreetingSessionKey(
  holidayId: SeasonalHeaderHolidayId,
  year: number,
  language: string
): string {
  const normalizedLang = normalizeSeasonalLanguage(language);
  return `${holidayId}:${year}:${normalizedLang}`;
}

function readStoredCompletedKeys(): Set<string> {
  const merged = new Set<string>(completedInMemory);
  if (typeof window === 'undefined') return merged;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string') merged.add(item);
        }
      }
    }
  } catch {
    // In-memory Set remains authoritative when sessionStorage is unavailable
  }
  return merged;
}

export function hasCompletedSeasonalGreeting(
  holidayId: SeasonalHeaderHolidayId,
  year: number,
  language: string
): boolean {
  const key = buildSeasonalGreetingSessionKey(holidayId, year, language);
  return readStoredCompletedKeys().has(key);
}

export function markSeasonalGreetingCompleted(
  holidayId: SeasonalHeaderHolidayId,
  year: number,
  language: string
): void {
  const key = buildSeasonalGreetingSessionKey(holidayId, year, language);
  completedInMemory.add(key);
  if (typeof window === 'undefined') return;
  try {
    const all = Array.from(readStoredCompletedKeys());
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Safe ignore under restricted storage modes
  }
}

export function resetSeasonalGreetingSessionForTests(): void {
  completedInMemory.clear();
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Safe ignore
  }
}
