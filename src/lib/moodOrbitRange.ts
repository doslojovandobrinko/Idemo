/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Canonical Mood Orbit budget & duration range helpers.
 *
 * - Budget: €50 to €2,000 (stored as numeric EUR)
 * - Time: 2h to 240h / 10 days max (stored in hours for 100% backwards-compatibility
 *   with saved profiles, recommendation scoring, and existing URLs)
 */

export const MOOD_BUDGET_MIN = 50;
export const MOOD_BUDGET_MAX = 2000;

export const MOOD_TIME_MIN_HOURS = 2;
export const MOOD_TIME_MAX_HOURS = 240; // 10 days

/**
 * 9 evenly-spaced magnetic detents around the 360° Mood Orbit dial (40° apart):
 * 4h, 8h, 12h, 1d (24h), 2d (48h), 3d (72h), 5d (120h), 7d (168h), 10d (240h)
 */
export const MOOD_SNAP_TIMES: readonly number[] = [4, 8, 12, 24, 48, 72, 120, 168, 240];
export const MOOD_SNAP_ANGLES: readonly number[] = [0, 40, 80, 120, 160, 200, 240, 280, 320];

/**
 * Fine-tuning slider stops for time (hours), covering short hourly windows
 * plus every full day up to 10 days (plus legacy 36h).
 */
export const MOOD_TIME_SLIDER_STOPS: readonly number[] = [
  2, 4, 6, 8, 12, 16, 24, 36, 48, 72, 96, 120, 144, 168, 192, 216, 240,
];

/**
 * Fine-tuning slider stops for budget (EUR):
 * €25 steps from €50 to €500, €50 steps from €550 to €1,000, €100 steps from €1,100 to €2,000.
 */
export const MOOD_BUDGET_SLIDER_STOPS: readonly number[] = [
  50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 375, 400, 425, 450, 475, 500,
  550, 600, 650, 700, 750, 800, 850, 900, 950, 1000,
  1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000,
];

const BUDGET_CURVE_EXPONENT = 0.6;
const TIME_CURVE_EXPONENT = 0.7;

export function clampMoodBudget(budget: number): number {
  if (typeof budget !== 'number' || !Number.isFinite(budget)) return 100;
  return Math.max(MOOD_BUDGET_MIN, Math.min(MOOD_BUDGET_MAX, budget));
}

export function clampMoodTimeHours(hours: number): number {
  if (typeof hours !== 'number' || !Number.isFinite(hours)) return 24;
  return Math.max(MOOD_TIME_MIN_HOURS, Math.min(MOOD_TIME_MAX_HOURS, hours));
}

/**
 * Maps a budget value (€50..€2,000) to a strictly bounded [0, 1] ratio using a
 * smooth concave curve so €50..€500 keeps generous tactile/visual resolution
 * while €500..€2,000 scales smoothly without ever overflowing the orb canvas.
 */
export function budgetToNormalizedRatio(budget: number): number {
  const clamped = clampMoodBudget(budget);
  const linear = (clamped - MOOD_BUDGET_MIN) / (MOOD_BUDGET_MAX - MOOD_BUDGET_MIN);
  return Math.max(0, Math.min(1, Math.pow(linear, BUDGET_CURVE_EXPONENT)));
}

/**
 * Inverse mapping from a normalized radial gesture ratio [0, 1] back to a clean
 * snapped EUR budget value in [€50, €2,000].
 */
export function normalizedRatioToBudget(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const raw =
    MOOD_BUDGET_MIN +
    Math.pow(clamped, 1 / BUDGET_CURVE_EXPONENT) * (MOOD_BUDGET_MAX - MOOD_BUDGET_MIN);
  const step = raw <= 500 ? 25 : raw <= 1000 ? 50 : 100;
  const snapped = Math.round(raw / step) * step;
  return Math.max(MOOD_BUDGET_MIN, Math.min(MOOD_BUDGET_MAX, snapped));
}

/**
 * Computes the Mood Orbit orb diameter in pixels, strictly bounded within [54, 170]
 * across the entire €50..€2,000 budget range (and beyond for extreme values).
 */
export function computeMoodOrbDiameter(budget: number): number {
  const ratio = budgetToNormalizedRatio(budget);
  return Math.max(54, Math.min(170, Math.round(54 + ratio * (170 - 54))));
}

/**
 * Computes the Mood Orbit titanium outer bezel width in pixels, strictly bounded [6, 10].
 */
export function computeMoodOrbBezelWidth(budget: number): number {
  const ratio = budgetToNormalizedRatio(budget);
  return Math.max(6, Math.min(10, Math.round((8 + ratio * 4) * 0.8)));
}

/**
 * Accessibility +/- budget step helper covering €50..€2,000 cleanly.
 */
export function stepMoodBudget(currentBudget: number, direction: 'up' | 'down'): number {
  const safe = clampMoodBudget(currentBudget);
  if (direction === 'up') {
    const delta = safe < 500 ? 50 : safe < 1000 ? 100 : 200;
    return Math.min(MOOD_BUDGET_MAX, Math.round((safe + delta) / 25) * 25);
  }
  const delta = safe > 1000 ? 200 : safe > 500 ? 100 : 50;
  return Math.max(MOOD_BUDGET_MIN, Math.round((safe - delta) / 25) * 25);
}

/**
 * Maps duration in hours (2..240) to a strictly bounded [0, 1] ratio.
 */
export function timeToNormalizedRatio(hours: number): number {
  const clamped = clampMoodTimeHours(hours);
  const linear = (clamped - MOOD_TIME_MIN_HOURS) / (MOOD_TIME_MAX_HOURS - MOOD_TIME_MIN_HOURS);
  return Math.max(0, Math.min(1, Math.pow(linear, TIME_CURVE_EXPONENT)));
}

/**
 * Finds the nearest magnetic detent in MOOD_SNAP_TIMES for any duration in hours.
 */
export function getSnappedMoodTime(hours: number): number {
  const safe = clampMoodTimeHours(hours);
  let closest = MOOD_SNAP_TIMES[0];
  let minDiff = Infinity;
  for (const t of MOOD_SNAP_TIMES) {
    const diff = Math.abs(safe - t);
    if (diff < minDiff) {
      minDiff = diff;
      closest = t;
    }
  }
  return closest;
}

/**
 * Converts a duration in hours (2..240) to its polar dial angle (0..320 degrees).
 */
export function computeMoodAngleFromTime(hours: number): number {
  const safe = clampMoodTimeHours(hours);
  if (safe <= MOOD_SNAP_TIMES[0]) return MOOD_SNAP_ANGLES[0];
  const lastIdx = MOOD_SNAP_TIMES.length - 1;
  if (safe >= MOOD_SNAP_TIMES[lastIdx]) return MOOD_SNAP_ANGLES[lastIdx];

  for (let i = 0; i < lastIdx; i++) {
    if (safe >= MOOD_SNAP_TIMES[i] && safe <= MOOD_SNAP_TIMES[i + 1]) {
      const t = (safe - MOOD_SNAP_TIMES[i]) / (MOOD_SNAP_TIMES[i + 1] - MOOD_SNAP_TIMES[i]);
      return MOOD_SNAP_ANGLES[i] + t * (MOOD_SNAP_ANGLES[i + 1] - MOOD_SNAP_ANGLES[i]);
    }
  }
  return MOOD_SNAP_ANGLES[lastIdx];
}

/**
 * Maps a polar dial angle (0..360 degrees) back to the closest magnetic time detent.
 */
export function computeMoodTimeFromAngle(angle: number): {
  timeValue: number;
  snapAngle: number;
  diff: number;
} {
  let rawAngle = ((angle % 360) + 360) % 360;
  let closestIndex = 0;
  let minDiff = Infinity;

  for (let i = 0; i < MOOD_SNAP_ANGLES.length; i++) {
    let diff = Math.abs(rawAngle - MOOD_SNAP_ANGLES[i]);
    if (diff > 180) diff = 360 - diff;
    if (diff < minDiff) {
      minDiff = diff;
      closestIndex = i;
    }
  }

  return {
    timeValue: MOOD_SNAP_TIMES[closestIndex],
    snapAngle: MOOD_SNAP_ANGLES[closestIndex],
    diff: minDiff,
  };
}

/**
 * Finds the closest index in a sorted slider stop array for a numeric value.
 */
export function findClosestStopIndex(value: number, stops: readonly number[]): number {
  let closestIdx = 0;
  let minDiff = Infinity;
  for (let i = 0; i < stops.length; i++) {
    const diff = Math.abs(value - stops[i]);
    if (diff < minDiff) {
      minDiff = diff;
      closestIdx = i;
    }
  }
  return closestIdx;
}

/**
 * Compact duration format for tight dial / badge surfaces:
 * - Below 24h: `4h`, `8h`, `12h` (localized unit)
 * - Exact day multiples (>= 24h): `1d`, `2d`, `3d`, `5d`, `7d`, `10d`
 * - Non-multiple >= 24h (e.g. legacy 36h): `1.5d` if half-day, otherwise `${h}h`
 */
export function formatMoodDurationCompact(hours: number, language: string = 'en'): string {
  const n = Math.max(1, Math.round(typeof hours === 'number' && Number.isFinite(hours) ? hours : 24));
  const hourUnit = language === 'ru' ? 'ч' : language === 'zh' ? '小时' : 'h';
  const dayUnit =
    language === 'de'
      ? 'T'
      : language === 'ru'
      ? 'д'
      : language === 'zh'
      ? '天'
      : language === 'hu'
      ? 'n'
      : 'd';

  if (n < 24) {
    return `${n}${hourUnit}`;
  }
  if (n % 24 === 0) {
    return `${n / 24}${dayUnit}`;
  }
  if (n % 12 === 0) {
    return `${n / 24}${dayUnit}`;
  }
  return `${n}${hourUnit}`;
}

/**
 * Full localized duration format for summaries, cards, and modals:
 * - Below 24h (or non-multiple of 24h like legacy 36h): localized hours (`12 hours`, `36 hours`)
 * - Exact day multiples >= 24h: localized days (`1 day`, `2 days`, `10 days`)
 */
export function formatMoodDurationLabel(hours: number, language: string = 'en'): string {
  const n = Math.max(1, Math.round(typeof hours === 'number' && Number.isFinite(hours) ? hours : 24));

  if (n >= 24 && n % 24 === 0) {
    const days = n / 24;
    switch (language) {
      case 'sr': {
        const mod10 = days % 10;
        const mod100 = days % 100;
        if (mod10 === 1 && mod100 !== 11) return `${days} dan`;
        return `${days} dana`;
      }
      case 'es':
        return days === 1 ? '1 día' : `${days} días`;
      case 'de':
        return days === 1 ? '1 Tag' : `${days} Tage`;
      case 'ru': {
        const mod10 = days % 10;
        const mod100 = days % 100;
        if (mod10 === 1 && mod100 !== 11) return `${days} день`;
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${days} дня`;
        return `${days} дней`;
      }
      case 'zh':
        return `${days} 天`;
      case 'hu':
        return `${days} nap`;
      default:
        return days === 1 ? '1 day' : `${days} days`;
    }
  }

  switch (language) {
    case 'sr': {
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) return `${n} sat`;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} sata`;
      return `${n} sati`;
    }
    case 'es':
      return n === 1 ? '1 hora' : `${n} horas`;
    case 'de':
      return n === 1 ? '1 Stunde' : `${n} Stunden`;
    case 'ru': {
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) return `${n} час`;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} часа`;
      return `${n} часов`;
    }
    case 'zh':
      return `${n} 小时`;
    case 'hu':
      return `${n} óra`;
    default:
      return n === 1 ? '1 hour' : `${n} hours`;
  }
}

/**
 * Formats EUR budget cleanly with thousands separator above €999 when desired,
 * or compact `€2,000` / `2.000 €` (sr).
 */
export function formatMoodBudgetDisplay(budget: number, language: string = 'en'): string {
  const safe = Math.max(0, Math.round(typeof budget === 'number' && Number.isFinite(budget) ? budget : 100));
  const formatted = safe >= 1000 ? safe.toLocaleString('en-US') : String(safe);
  return language === 'sr' ? `${formatted} €` : `€${formatted}`;
}
