/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const ISO_DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})/;

const DISPLAY_LOCALE_MAP: Record<string, string> = {
  sr: 'sr-Latn-RS',
  ru: 'ru-RU',
  es: 'es-ES',
  de: 'de-DE',
  zh: 'zh-CN',
  en: 'en-US',
};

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
  const locale = DISPLAY_LOCALE_MAP[language] || 'en-US';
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
