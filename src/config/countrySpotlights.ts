/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Country Spotlight Editorial Highlight Configuration & Validator
 *
 * Governance authority rule (Gate 4):
 * - The static Creator-approved registry (`COUNTRY_SPOTLIGHTS`) is the SOLE
 *   authority for spotlight content and activation.
 * - Dynamic Supabase configuration and offline cached configuration must NEVER
 *   independently activate, replace, or extend a spotlight.
 * - Explicit `countryId` matching the selected operational country is mandatory.
 */

export type SpotlightLanguage = 'en' | 'sr' | 'hu' | 'de' | 'es' | 'ru' | 'zh';

export interface CountrySpotlightConfig {
  approved: boolean;
  /** Mandatory country identifier matching the operational country slug (e.g. 'serbia'). */
  countryId: string;
  labels: Partial<Record<SpotlightLanguage, string>>;
  validFrom?: string;
  validUntil?: string;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_SPOTLIGHT_WORDS = 2;
const MAX_SPOTLIGHT_CHARS = 22;

function createUniformSpotlightLabels(
  label: string
): Readonly<Record<SpotlightLanguage, string>> {
  return Object.freeze({
    en: label,
    sr: label,
    hu: label,
    de: label,
    es: label,
    ru: label,
    zh: label,
  });
}

export const COUNTRY_SPOTLIGHTS: Readonly<Record<string, Readonly<CountrySpotlightConfig>>> = Object.freeze({
  serbia: Object.freeze({
    approved: true,
    countryId: 'serbia',
    labels: Object.freeze({
      en: 'EXPO',
      sr: 'EXPO',
      hu: 'EXPO',
      de: 'EXPO',
      es: 'EXPO',
      ru: 'ЭКСПО',
      zh: '世博会',
    }),
    validFrom: '2025-01-01',
    validUntil: '2027-12-31',
  }),
  montenegro: Object.freeze({
    approved: true,
    countryId: 'montenegro',
    labels: createUniformSpotlightLabels('KOTOR BAY'),
  }),
  croatia: Object.freeze({
    approved: true,
    countryId: 'croatia',
    labels: createUniformSpotlightLabels('ADRIATIC ISLANDS'),
  }),
  hungary: Object.freeze({
    approved: true,
    countryId: 'hungary',
    labels: createUniformSpotlightLabels('WORLD AQUATICS'),
  }),
  italy: Object.freeze({
    approved: true,
    countryId: 'italy',
    labels: createUniformSpotlightLabels("AMERICA'S CUP"),
  }),
  turkey: Object.freeze({
    approved: true,
    countryId: 'turkey',
    labels: createUniformSpotlightLabels('EUROPEAN GAMES'),
  }),
  spain: Object.freeze({
    approved: true,
    countryId: 'spain',
    labels: createUniformSpotlightLabels('CAMINO 2027'),
  }),
  greece: Object.freeze({
    approved: true,
    countryId: 'greece',
    labels: createUniformSpotlightLabels('OLYMPIA'),
  }),
});

function normalizeId(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

function parseStrictIsoDate(dateStr: string): string | null {
  const match = ISO_DATE_RE.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function toLocalIsoDate(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeSpotlightLabel(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned.length > MAX_SPOTLIGHT_CHARS) return null;
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length < 1 || words.length > MAX_SPOTLIGHT_WORDS) return null;
  return cleaned;
}

export function isCountrySpotlightValid(
  spotlight: CountrySpotlightConfig | null | undefined,
  expectedCountryId: string,
  now: Date = new Date()
): boolean {
  if (!spotlight || typeof spotlight !== 'object') return false;
  if (spotlight.approved !== true) return false;

  const targetId = normalizeId(expectedCountryId);
  if (!targetId) return false;

  // Mandatory explicit countryId match — missing or mismatched countryId fails closed
  if (typeof spotlight.countryId !== 'string') return false;
  const declaredCountryId = normalizeId(spotlight.countryId);
  if (!declaredCountryId || declaredCountryId !== targetId) {
    return false;
  }

  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    return false;
  }

  const todayIso = toLocalIsoDate(now);

  let parsedFrom: string | null = null;
  if (spotlight.validFrom !== undefined) {
    if (typeof spotlight.validFrom !== 'string') return false;
    parsedFrom = parseStrictIsoDate(spotlight.validFrom);
    if (!parsedFrom) return false;
    if (todayIso < parsedFrom) return false;
  }

  let parsedUntil: string | null = null;
  if (spotlight.validUntil !== undefined) {
    if (typeof spotlight.validUntil !== 'string') return false;
    parsedUntil = parseStrictIsoDate(spotlight.validUntil);
    if (!parsedUntil) return false;
    if (todayIso > parsedUntil) return false;
  }

  if (parsedFrom && parsedUntil && parsedFrom > parsedUntil) {
    return false;
  }

  return true;
}

/**
 * Resolves the editorial spotlight label for an operational country.
 *
 * Authority invariant:
 * - Static `COUNTRY_SPOTLIGHTS` is the sole authority.
 * - Any external/dynamic/cached `configSpotlight` passed by a caller is
 *   strictly ignored and can NEVER activate, replace, or extend a spotlight.
 */
export function resolveCountrySpotlightLabel(params: {
  countryId: string | null | undefined;
  language: string;
  /** Strictly ignored — retained only for signature safety; static registry is sole authority. */
  configSpotlight?: CountrySpotlightConfig | null;
  now?: Date;
}): string | null {
  const { countryId, language, now = new Date() } = params;
  const normalizedCountryId = normalizeId(countryId);
  if (!normalizedCountryId) return null;

  // Own-property check prevents prototype pollution and rejects unregistered countries
  if (!Object.prototype.hasOwnProperty.call(COUNTRY_SPOTLIGHTS, normalizedCountryId)) {
    return null;
  }

  const staticAuthoritative = COUNTRY_SPOTLIGHTS[normalizedCountryId];

  if (!isCountrySpotlightValid(staticAuthoritative, normalizedCountryId, now)) {
    return null;
  }

  const labels = staticAuthoritative.labels;
  if (!labels || typeof labels !== 'object') return null;

  const langKey = normalizeId(language) as SpotlightLanguage;
  const rawLabel = Object.prototype.hasOwnProperty.call(labels, langKey)
    ? labels[langKey]
    : labels.en;
  return sanitizeSpotlightLabel(rawLabel);
}
