/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BelgradeCalendarDate {
  year: number;
  month: number; // 1–12
  day: number;   // 1–31
}

export interface ChineseLunarFestivalDates {
  springFestival: BelgradeCalendarDate; // Lunar 1/1
  lanternFestival: BelgradeCalendarDate; // Lunar 1/15
  midAutumnFestival: BelgradeCalendarDate; // Lunar 8/15
}

const DEV_DATE_OVERRIDE_SESSION_KEY = 'idemo_dev_seasonal_date';

/**
 * Authoritative official Chinese lunar festival dates (Purple Mountain Observatory / GB/T 33661-2017,
 * UTC+8 Beijing time) for 2025–2035. Bundled offline to remain immune to ICU timezone boundary quirks
 * (for example, the 2027 Lunar New Year new moon at 23:56 CST on 6 Feb 2027).
 */
const CHINESE_LUNAR_FESTIVAL_TABLE: Record<
  number,
  { spring: [number, number]; lantern: [number, number]; midAutumn: [number, number] }
> = {
  2025: { spring: [1, 29], lantern: [2, 12], midAutumn: [10, 6] },
  2026: { spring: [2, 17], lantern: [3, 3], midAutumn: [9, 25] },
  2027: { spring: [2, 6], lantern: [2, 20], midAutumn: [9, 15] },
  2028: { spring: [1, 26], lantern: [2, 9], midAutumn: [10, 3] },
  2029: { spring: [2, 13], lantern: [2, 27], midAutumn: [9, 22] },
  2030: { spring: [2, 2], lantern: [2, 16], midAutumn: [9, 12] },
  2031: { spring: [1, 23], lantern: [2, 6], midAutumn: [10, 1] },
  2032: { spring: [2, 11], lantern: [2, 25], midAutumn: [9, 19] },
  2033: { spring: [1, 31], lantern: [2, 14], midAutumn: [9, 8] },
  2034: { spring: [2, 19], lantern: [3, 5], midAutumn: [9, 27] },
  2035: { spring: [2, 8], lantern: [2, 22], midAutumn: [9, 16] },
};

/**
 * Parses a strict YYYY-MM-DD calendar date string into validated numeric parts.
 */
export function parseIsoCalendarDate(raw: string | null | undefined): BelgradeCalendarDate | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const verify = new Date(Date.UTC(year, month - 1, day));
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() + 1 !== month ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function formatIsoCalendarDate(date: BelgradeCalendarDate): string {
  const y = String(date.year).padStart(4, '0');
  const m = String(date.month).padStart(2, '0');
  const d = String(date.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isSameCalendarDate(a: BelgradeCalendarDate, b: BelgradeCalendarDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function addDaysToCalendarDate(date: BelgradeCalendarDate, days: number): BelgradeCalendarDate {
  const utc = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

/**
 * Anonymous Gregorian algorithm (Meeus/Jones/Butcher) for Western Easter Sunday.
 */
export function getWesternEasterDate(year: number): BelgradeCalendarDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { year, month, day };
}

/**
 * Meeus Julian algorithm converted to the Gregorian calendar for Orthodox Easter Sunday.
 */
export function getOrthodoxEasterDate(year: number): BelgradeCalendarDate {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const julianMonth = Math.floor((d + e + 114) / 31);
  const julianDay = ((d + e + 114) % 31) + 1;
  const century = Math.floor(year / 100);
  const gregorianOffset = century - Math.floor(century / 4) - 2;
  return addDaysToCalendarDate({ year, month: julianMonth, day: julianDay }, gregorianOffset);
}

/**
 * U.S. Thanksgiving: 4th Thursday of November.
 */
export function getUsThanksgivingDate(year: number): BelgradeCalendarDate {
  const nov1DayOfWeek = new Date(Date.UTC(year, 10, 1)).getUTCDay(); // 0=Sun .. 4=Thu
  const firstThursdayDay = 1 + ((4 - nov1DayOfWeek + 7) % 7);
  const fourthThursdayDay = firstThursdayDay + 21;
  return { year, month: 11, day: fourthThursdayDay };
}

/**
 * Offline Chinese lunar festival resolver:
 * Uses the verified Purple Mountain Observatory table for 2025–2035 and falls back to
 * Intl.DateTimeFormat('en-u-ca-chinese') in Asia/Shanghai for years outside the table.
 */
export function getChineseLunarFestivals(year: number): ChineseLunarFestivalDates | null {
  const bundled = CHINESE_LUNAR_FESTIVAL_TABLE[year];
  if (bundled) {
    return {
      springFestival: { year, month: bundled.spring[0], day: bundled.spring[1] },
      lanternFestival: { year, month: bundled.lantern[0], day: bundled.lantern[1] },
      midAutumnFestival: { year, month: bundled.midAutumn[0], day: bundled.midAutumn[1] },
    };
  }

  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-chinese', {
      timeZone: 'Asia/Shanghai',
      month: 'numeric',
      day: 'numeric',
    });
    let springFestival: BelgradeCalendarDate | null = null;
    let lanternFestival: BelgradeCalendarDate | null = null;
    let midAutumnFestival: BelgradeCalendarDate | null = null;

    // Scan Jan 15–Mar 15 for Lunar 1/1 & 1/15, and Aug 25–Oct 15 for Lunar 8/15
    const scanRange = (startMonth: number, startDay: number, days: number) => {
      const start: BelgradeCalendarDate = { year, month: startMonth, day: startDay };
      for (let offset = 0; offset <= days; offset++) {
        const candidate = addDaysToCalendarDate(start, offset);
        if (candidate.year !== year) continue;
        const dt = new Date(Date.UTC(candidate.year, candidate.month - 1, candidate.day, 4, 0, 0));
        const parts = fmt.formatToParts(dt);
        const lunarMonth = parts.find((p) => p.type === 'month')?.value;
        const lunarDay = parts.find((p) => p.type === 'day')?.value;
        if (lunarMonth === '1' && lunarDay === '1' && !springFestival) {
          springFestival = candidate;
        } else if (lunarMonth === '1' && lunarDay === '15' && !lanternFestival) {
          lanternFestival = candidate;
        } else if (lunarMonth === '8' && lunarDay === '15' && !midAutumnFestival) {
          midAutumnFestival = candidate;
        }
      }
    };

    scanRange(1, 15, 60);
    scanRange(8, 25, 52);

    if (springFestival && lanternFestival && midAutumnFestival) {
      return { springFestival, lanternFestival, midAutumnFestival };
    }
  } catch {
    // Graceful null fallback when Intl Chinese calendar is unavailable
  }

  return null;
}

/**
 * Reads an optional development-only date override (strictly disabled in production builds).
 * Supported in DEV via:
 * - URL query parameter: ?seasonalDate=2027-10-31
 * - window.__IDEMO_DEV_SEASONAL_DATE__
 * - sessionStorage key: idemo_dev_seasonal_date
 */
export function getDevSeasonalDateOverride(
  isDev: boolean = Boolean(import.meta.env?.DEV)
): BelgradeCalendarDate | null {
  if (!isDev || typeof window === 'undefined') return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = parseIsoCalendarDate(params.get('seasonalDate'));
    if (fromQuery) return fromQuery;
  } catch {
    // Ignore URL parsing errors
  }

  try {
    const fromWindow = parseIsoCalendarDate(
      (window as unknown as { __IDEMO_DEV_SEASONAL_DATE__?: string }).__IDEMO_DEV_SEASONAL_DATE__
    );
    if (fromWindow) return fromWindow;
  } catch {
    // Ignore global read errors
  }

  try {
    const fromSession = parseIsoCalendarDate(
      window.sessionStorage.getItem(DEV_DATE_OVERRIDE_SESSION_KEY)
    );
    if (fromSession) return fromSession;
  } catch {
    // Ignore restricted sessionStorage errors
  }

  return null;
}

/**
 * Reads an optional development-only holiday ID override (?seasonalHoliday=sr_bozic).
 * Strictly disabled in production builds.
 */
export function getDevSeasonalHolidayOverride(
  isDev: boolean = Boolean(import.meta.env?.DEV)
): string | null {
  if (!isDev || typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('seasonalHoliday');
    return raw ? raw.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

/**
 * Checks whether the development preview drawer was explicitly opened via ?seasonalPreview=1.
 * Strictly false in production builds.
 */
export function isDevSeasonalPreviewQueryEnabled(
  isDev: boolean = Boolean(import.meta.env?.DEV)
): boolean {
  if (!isDev || typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const flag = params.get('seasonalPreview');
    return flag === '1' || flag === 'true';
  } catch {
    return false;
  }
}

/**
 * Resolves the calendar date (year, month, day) in the Europe/Belgrade timezone.
 * Offline-capable via standard Intl.DateTimeFormat with a deterministic UTC+1 fallback.
 */
export function getBelgradeCalendarDate(
  now: Date = new Date(),
  options?: { allowDevOverride?: boolean; isDev?: boolean }
): BelgradeCalendarDate {
  const allowDevOverride = options?.allowDevOverride !== false;
  if (allowDevOverride) {
    const devOverride = getDevSeasonalDateOverride(options?.isDev);
    if (devOverride) return devOverride;
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Belgrade',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(now);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day)) {
      return { year, month, day };
    }
  } catch {
    // Fallback below if Intl timeZone data is unavailable
  }

  // Deterministic offline fallback: Europe/Belgrade standard offset (UTC+1)
  const belgradeApprox = new Date(now.getTime() + 60 * 60 * 1000);
  return {
    year: belgradeApprox.getUTCFullYear(),
    month: belgradeApprox.getUTCMonth() + 1,
    day: belgradeApprox.getUTCDate(),
  };
}
