/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CountryId, getCountryTimeZoneStrict } from '../config/countries';

const ISO_DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})/;

const DISPLAY_LOCALE_MAP: Record<string, string> = {
  sr: 'sr-Latn-RS',
  hu: 'hu-HU',
  ru: 'ru-RU',
  es: 'es-ES',
  de: 'de-DE',
  zh: 'zh-CN',
  en: 'en-US',
};

export interface DestinationNowParts {
  isoDate: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  minutesSinceMidnight: number;
  timeZone: string | null;
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone?: string): Intl.DateTimeFormat {
  const cacheKey = timeZone || '__device_local__';
  const existing = dtfCache.get(cacheKey);
  if (existing) return existing;

  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  };
  if (timeZone) {
    options.timeZone = timeZone;
  }
  const formatter = new Intl.DateTimeFormat('en-US', options);
  dtfCache.set(cacheKey, formatter);
  return formatter;
}

/**
 * Resolves the authoritative IANA timezone for a supported destination country.
 * Unknown or unsupported identifiers always return null and never silently select
 * an unrelated destination timezone.
 */
export function resolveDestinationTimeZone(countryId?: CountryId | string | null): string | null {
  return getCountryTimeZoneStrict(countryId);
}

/**
 * Deterministically resolves calendar date and 24-hour clock components using
 * Intl.DateTimeFormat.formatToParts (normalizing midnight hour 24 -> 00).
 * When countryId is unknown/unsupported, falls back to device-local calendar time
 * with timeZone: null rather than silently substituting an unrelated destination timezone.
 */
export function getDestinationNowParts(
  countryId?: CountryId | string | null,
  now: Date = new Date()
): DestinationNowParts {
  const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
  const resolvedTz = resolveDestinationTimeZone(countryId);

  try {
    const formatter = getPartsFormatter(resolvedTz ?? undefined);
    const parts = formatter.formatToParts(safeNow);
    const map: Record<string, string> = {};
    for (const part of parts) {
      if (part.type !== 'literal') {
        map[part.type] = part.value;
      }
    }

    const year = Number(map.year);
    const month = Number(map.month);
    const day = Number(map.day);
    const rawHour = Number(map.hour);
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = Number(map.minute);

    if (
      Number.isInteger(year) &&
      Number.isInteger(month) &&
      month >= 1 &&
      month <= 12 &&
      Number.isInteger(day) &&
      day >= 1 &&
      day <= 31 &&
      Number.isInteger(hour) &&
      hour >= 0 &&
      hour <= 23 &&
      Number.isInteger(minute) &&
      minute >= 0 &&
      minute <= 59
    ) {
      const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return {
        isoDate,
        year,
        month,
        day,
        hour,
        minute,
        minutesSinceMidnight: hour * 60 + minute,
        timeZone: resolvedTz,
      };
    }
  } catch {
    // Fallback to device-local getters below if Intl fails in a constrained runtime
  }

  const year = safeNow.getFullYear();
  const month = safeNow.getMonth() + 1;
  const day = safeNow.getDate();
  const rawHour = safeNow.getHours();
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = safeNow.getMinutes();
  return {
    isoDate: formatLocalCalendarDateIso(safeNow),
    year,
    month,
    day,
    hour,
    minute,
    minutesSinceMidnight: hour * 60 + minute,
    timeZone: null,
  };
}

/**
 * Returns the canonical destination-local calendar date (YYYY-MM-DD) for a supported
 * country, or the device-local calendar date when countryId is unknown/unsupported.
 */
export function getDestinationTodayIso(
  countryId?: CountryId | string | null,
  now: Date = new Date()
): string {
  return getDestinationNowParts(countryId, now).isoDate;
}

/**
 * RFC 5545 text escaping for ICS SUMMARY, DESCRIPTION, and LOCATION fields.
 */
export function escapeIcsText(str: string): string {
  if (!str) return '';
  return str
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Builds RFC 5545 all-day VALUE=DATE start and exclusive end (+1 day) strings
 * using destination-local calendar date fallback when scheduledDate is unset.
 */
export function buildIcsAllDayDateRange(
  scheduledDate?: string | null,
  fallbackCountryId?: CountryId | string | null,
  now: Date = new Date()
): { startDateStr: string; endDateStr: string } {
  const startDate =
    parseLocalCalendarDate(scheduledDate) ??
    parseLocalCalendarDate(getDestinationTodayIso(fallbackCountryId, now)) ??
    new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const startYear = startDate.getFullYear();
  const startMonth = String(startDate.getMonth() + 1).padStart(2, '0');
  const startDay = String(startDate.getDate()).padStart(2, '0');
  const startDateStr = `${startYear}${startMonth}${startDay}`;

  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 1);
  const endYear = endDate.getFullYear();
  const endMonth = String(endDate.getMonth() + 1).padStart(2, '0');
  const endDay = String(endDate.getDate()).padStart(2, '0');
  const endDateStr = `${endYear}${endMonth}${endDay}`;

  return { startDateStr, endDateStr };
}

/**
 * Parses a YYYY-MM-DD (or ISO timestamp starting with YYYY-MM-DD) into a local
 * calendar Date (midnight local time) so date displays and ICS exports never
 * shift by +/- 1 day across UTC offsets.
 */
export function parseLocalCalendarDate(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  const match = trimmed.match(ISO_DATE_PREFIX_RE);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const localDate = new Date(year, month - 1, day);
    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === month - 1 &&
      localDate.getDate() === day
    ) {
      return localDate;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

/**
 * Formats a local Date into canonical YYYY-MM-DD calendar date string.
 */
export function formatLocalCalendarDateIso(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Formats a stored calendar date for Planner display (e.g. "Thursday, Dec 24")
 * using local calendar date parsing to prevent timezone day-shifts.
 */
export function formatPlannerDisplayDate(dateStr: string | undefined | null, language: string): string {
  const localDate = parseLocalCalendarDate(dateStr);
  if (!localDate) return '';
  const langKey = String(language || 'en').toLowerCase();
  const locale = DISPLAY_LOCALE_MAP[langKey] || 'en-US';
  try {
    return localDate.toLocaleDateString(locale, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return localDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }
}

/**
 * Deterministic fingerprint of itinerary items and their assigned calendar dates.
 * Used to keep Draft / Approved status accurate whenever items or dates change.
 */
export function computeItineraryFingerprint(
  items: Array<{ id?: string | number; scheduledDate?: string | null }>
): string {
  if (!Array.isArray(items) || items.length === 0) return '';
  return items
    .map((item) => {
      const id = String(item?.id ?? '').trim();
      const normalizedDate = item?.scheduledDate
        ? (parseLocalCalendarDate(item.scheduledDate)
            ? formatLocalCalendarDateIso(parseLocalCalendarDate(item.scheduledDate)!)
            : '')
        : '';
      return `${id}@${normalizedDate}`;
    })
    .filter((entry) => !entry.startsWith('@'))
    .sort()
    .join('|');
}
