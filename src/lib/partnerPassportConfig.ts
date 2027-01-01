/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  findCountryConfigStrict,
  getCountryPartnerMetaStrict,
  type CountryId,
} from '../config/countries';

export type TransportArrangement =
  | 'own_fleet'
  | 'licensed_carriers'
  | 'own_and_licensed'
  | 'none';

export type TransportCapacityCategory = '1-4' | '5-8' | '9-19' | '20+';

export type ServiceCoverageScope = 'regional' | 'nationwide';

export const TRANSPORT_ARRANGEMENT_VALUES: readonly TransportArrangement[] = [
  'own_fleet',
  'licensed_carriers',
  'own_and_licensed',
  'none',
] as const;

export const TRANSPORT_CAPACITY_CATEGORIES: readonly TransportCapacityCategory[] = [
  '1-4',
  '5-8',
  '9-19',
  '20+',
] as const;

export const SERVICE_COVERAGE_SCOPE_VALUES: readonly ServiceCoverageScope[] = [
  'regional',
  'nationwide',
] as const;

export const CANONICAL_REGION_IDS = [
  'sa-belgrade-001',
  'sa-novisad-002',
  'sa-west-003',
  'sa-sumadija-004',
  'sa-east-005',
  'sa-south-006',
] as const;

export const MONTENEGRO_CANONICAL_REGION_IDS = [
  'sa-me-boka-kotor',
  'sa-me-budva-riviera',
  'sa-me-lovcen-cetinje',
  'sa-me-durmitor-tara',
  'sa-me-skadar-podgorica',
  'sa-me-ulcinj-bar',
] as const;

export const CROATIA_CANONICAL_REGION_IDS = [
  'sa-hr-dubrovnik-south',
  'sa-hr-split-dalmatia',
  'sa-hr-istria-rovinj',
  'sa-hr-zagreb-continental',
  'sa-hr-kvarner-opatija',
  'sa-hr-zadar-plitvice',
] as const;

export const HUNGARY_CANONICAL_REGION_IDS = [
  'sa-hu-budapest-danube',
  'sa-hu-balaton-tihany',
  'sa-hu-tokaj-northeast',
  'sa-hu-eger-bukk',
  'sa-hu-pecs-villany',
  'sa-hu-gyor-pannonhalma',
] as const;

export const TURKEY_CANONICAL_REGION_IDS = [
  'sa-tr-istanbul-bosphorus',
  'sa-tr-cappadocia-anatolia',
  'sa-tr-aegean-ephesus',
  'sa-tr-turquoise-lycia',
  'sa-tr-gaziantep-southeast',
] as const;

export const SPAIN_CANONICAL_REGION_IDS = [
  'sa-es-madrid',
  'sa-es-andalusia',
  'sa-es-catalonia',
  'sa-es-basque-north',
  'sa-es-islands',
] as const;

export const GREECE_CANONICAL_REGION_IDS = [
  'sa-gr-athens-attica',
  'sa-gr-cyclades',
  'sa-gr-crete',
  'sa-gr-peloponnese',
  'sa-gr-northern-greece',
] as const;

export const ITALY_CANONICAL_REGION_IDS = [
  'sa-it-rome-lazio',
  'sa-it-florence-tuscany',
  'sa-it-venice-dolomites',
  'sa-it-milan-lakes',
  'sa-it-south-islands',
] as const;

export const ALL_CANONICAL_REGION_IDS = [
  ...CANONICAL_REGION_IDS,
  ...MONTENEGRO_CANONICAL_REGION_IDS,
  ...CROATIA_CANONICAL_REGION_IDS,
  ...HUNGARY_CANONICAL_REGION_IDS,
  ...TURKEY_CANONICAL_REGION_IDS,
  ...SPAIN_CANONICAL_REGION_IDS,
  ...GREECE_CANONICAL_REGION_IDS,
  ...ITALY_CANONICAL_REGION_IDS,
] as const;

export type SerbiaCanonicalRegionId = (typeof CANONICAL_REGION_IDS)[number];
export type MontenegroCanonicalRegionId = (typeof MONTENEGRO_CANONICAL_REGION_IDS)[number];
export type CroatiaCanonicalRegionId = (typeof CROATIA_CANONICAL_REGION_IDS)[number];
export type HungaryCanonicalRegionId = (typeof HUNGARY_CANONICAL_REGION_IDS)[number];
export type TurkeyCanonicalRegionId = (typeof TURKEY_CANONICAL_REGION_IDS)[number];
export type SpainCanonicalRegionId = (typeof SPAIN_CANONICAL_REGION_IDS)[number];
export type GreeceCanonicalRegionId = (typeof GREECE_CANONICAL_REGION_IDS)[number];
export type ItalyCanonicalRegionId = (typeof ITALY_CANONICAL_REGION_IDS)[number];
export type CanonicalRegionId = (typeof ALL_CANONICAL_REGION_IDS)[number];

export const EXPANSION_CANONICAL_REGION_LABELS: Readonly<
  Record<string, { nameEn: string; nameLocal: string }>
> = {
  'sa-tr-istanbul-bosphorus': { nameEn: 'Istanbul & Bosphorus', nameLocal: 'İstanbul & Boğaziçi' },
  'sa-tr-cappadocia-anatolia': { nameEn: 'Cappadocia & Central Anatolia', nameLocal: 'Kapadokya & İç Anadolu' },
  'sa-tr-aegean-ephesus': { nameEn: 'Aegean Coast & Ephesus', nameLocal: 'Ege & Efes' },
  'sa-tr-turquoise-lycia': { nameEn: 'Turquoise Coast & Lycia', nameLocal: 'Turkuaz Kıyı & Likya' },
  'sa-tr-gaziantep-southeast': { nameEn: 'Gaziantep, Mesopotamia & North', nameLocal: 'Gaziantep & Mezopotamya' },
  'sa-es-madrid': { nameEn: 'Madrid & Castile', nameLocal: 'Madrid y Castilla' },
  'sa-es-andalusia': { nameEn: 'Andalusia', nameLocal: 'Andalucía' },
  'sa-es-catalonia': { nameEn: 'Catalonia', nameLocal: 'Cataluña' },
  'sa-es-basque-north': { nameEn: 'Basque Country & North', nameLocal: 'País Vasco y Norte' },
  'sa-es-islands': { nameEn: 'Balearic & Canary Islands', nameLocal: 'Islas Baleares y Canarias' },
  'sa-gr-athens-attica': { nameEn: 'Athens & Attica', nameLocal: 'Αθήνα & Αττική' },
  'sa-gr-cyclades': { nameEn: 'Cyclades', nameLocal: 'Κυκλάδες' },
  'sa-gr-crete': { nameEn: 'Crete', nameLocal: 'Κρήτη' },
  'sa-gr-peloponnese': { nameEn: 'Peloponnese', nameLocal: 'Πελοπόννησος' },
  'sa-gr-northern-greece': { nameEn: 'Meteora, Epirus & North', nameLocal: 'Μετέωρα & Βόρεια Ελλάδα' },
  'sa-it-rome-lazio': { nameEn: 'Rome & Lazio', nameLocal: 'Roma e Lazio' },
  'sa-it-florence-tuscany': { nameEn: 'Florence & Tuscany', nameLocal: 'Firenze e Toscana' },
  'sa-it-venice-dolomites': { nameEn: 'Venice, Veneto & Dolomites', nameLocal: 'Venezia, Veneto e Dolomiti' },
  'sa-it-milan-lakes': { nameEn: 'Milan, Lakes & Piedmont', nameLocal: 'Milano, Laghi e Piemonte' },
  'sa-it-south-islands': { nameEn: 'Naples, Amalfi, Puglia & Sicily', nameLocal: 'Napoli, Amalfi, Puglia e Sicilia' },
};

export function getCanonicalRegionLabel(regionId: string, preferLocal = false): string | null {
  const entry = EXPANSION_CANONICAL_REGION_LABELS[regionId];
  if (!entry) return null;
  return preferLocal ? entry.nameLocal : entry.nameEn;
}

function normalizePassportCountryKey(countryId?: CountryId | string | null): string {
  const raw = String(countryId ?? '').trim().toLowerCase();
  if (!raw) return '';
  if (raw === 'rs' || raw === 'serbia' || raw === 'srb' || raw === 'srbija') return 'serbia';
  if (raw === 'me' || raw === 'montenegro' || raw === 'mne' || raw === 'cg') return 'montenegro';
  if (raw === 'hr' || raw === 'croatia' || raw === 'hrv' || raw === 'hrvatska') return 'croatia';
  if (raw === 'hu' || raw === 'hungary' || raw === 'hun' || raw === 'magyarorszag') return 'hungary';
  if (raw === 'tr' || raw === 'turkey' || raw === 'tur' || raw === 'turkiye' || raw === 'türkiye') return 'turkey';
  if (raw === 'es' || raw === 'spain' || raw === 'esp' || raw === 'espana' || raw === 'españa') return 'spain';
  if (raw === 'gr' || raw === 'greece' || raw === 'grc' || raw === 'ellada') return 'greece';
  if (raw === 'it' || raw === 'italy' || raw === 'ita' || raw === 'italia') return 'italy';
  if (raw === 'zz' || raw === 'zedland') return 'zz';
  return raw;
}

/**
 * Returns the canonical region IDs for the given country.
 * Omitting `countryId` preserves legacy `'serbia'` behavior for existing callers.
 * Passing any unknown, unconfigured, or test (`ZZ`) country strictly fails closed
 * by returning `[]` (NEVER falls back to Serbia's regions).
 */
export function getCanonicalRegionIdsForCountry(
  countryId: CountryId | string | undefined = 'serbia'
): readonly CanonicalRegionId[] {
  const key = normalizePassportCountryKey(countryId);
  if (key === 'serbia') return CANONICAL_REGION_IDS;
  if (key === 'montenegro') return MONTENEGRO_CANONICAL_REGION_IDS;
  if (key === 'croatia') return CROATIA_CANONICAL_REGION_IDS;
  if (key === 'hungary') return HUNGARY_CANONICAL_REGION_IDS;
  if (key === 'turkey') return TURKEY_CANONICAL_REGION_IDS;
  if (key === 'spain') return SPAIN_CANONICAL_REGION_IDS;
  if (key === 'greece') return GREECE_CANONICAL_REGION_IDS;
  if (key === 'italy') return ITALY_CANONICAL_REGION_IDS;
  return [];
}

/**
 * Returns the default canonical base region ID for the given country.
 * Omitting `countryId` preserves legacy `'serbia'` behavior.
 * Unknown, unconfigured, or test (`ZZ`) countries strictly return `''` (NEVER `'sa-belgrade-001'`).
 */
export function getDefaultCanonicalRegionForCountry(
  countryId: CountryId | string | undefined = 'serbia'
): CanonicalRegionId | '' {
  const regions = getCanonicalRegionIdsForCountry(countryId);
  return regions.length > 0 ? regions[0] : '';
}

export function isMontenegroCanonicalRegionId(value: unknown): value is MontenegroCanonicalRegionId {
  return (
    typeof value === 'string' &&
    (MONTENEGRO_CANONICAL_REGION_IDS as readonly string[]).includes(value)
  );
}

export function isCroatiaCanonicalRegionId(value: unknown): value is CroatiaCanonicalRegionId {
  return (
    typeof value === 'string' &&
    (CROATIA_CANONICAL_REGION_IDS as readonly string[]).includes(value)
  );
}

export function isHungaryCanonicalRegionId(value: unknown): value is HungaryCanonicalRegionId {
  return (
    typeof value === 'string' &&
    (HUNGARY_CANONICAL_REGION_IDS as readonly string[]).includes(value)
  );
}

export function isTurkeyCanonicalRegionId(value: unknown): value is TurkeyCanonicalRegionId {
  return (
    typeof value === 'string' &&
    (TURKEY_CANONICAL_REGION_IDS as readonly string[]).includes(value)
  );
}

export function isSpainCanonicalRegionId(value: unknown): value is SpainCanonicalRegionId {
  return (
    typeof value === 'string' &&
    (SPAIN_CANONICAL_REGION_IDS as readonly string[]).includes(value)
  );
}

export function isGreeceCanonicalRegionId(value: unknown): value is GreeceCanonicalRegionId {
  return (
    typeof value === 'string' &&
    (GREECE_CANONICAL_REGION_IDS as readonly string[]).includes(value)
  );
}

export function isItalyCanonicalRegionId(value: unknown): value is ItalyCanonicalRegionId {
  return (
    typeof value === 'string' &&
    (ITALY_CANONICAL_REGION_IDS as readonly string[]).includes(value)
  );
}

export interface PartnerTaxSpec {
  taxCode: string;
  digitsHint: string;
  alphanumeric: boolean;
  maxLength: number;
  placeholder: string;
  sampleWebsite: string;
  sampleEmail: string;
  samplePhone: string;
  sampleLicence: string;
  configured: boolean;
}

const KNOWN_PARTNER_TAX_SPECS: Readonly<Record<string, PartnerTaxSpec>> = {
  serbia: {
    taxCode: 'PIB',
    digitsHint: '9',
    alphanumeric: false,
    maxLength: 9,
    placeholder: '101234567',
    sampleWebsite: 'https://example.rs',
    sampleEmail: 'contact@serbiaguide.rs',
    samplePhone: '+381 64 1234567',
    sampleLicence: 'RS-VOD-0129',
    configured: true,
  },
  montenegro: {
    taxCode: 'PIB',
    digitsHint: '8',
    alphanumeric: false,
    maxLength: 9,
    placeholder: '02123456',
    sampleWebsite: 'https://example.me',
    sampleEmail: 'contact@montenegroguide.me',
    samplePhone: '+382 67 123 456',
    sampleLicence: 'ME-VOD-0129',
    configured: true,
  },
  croatia: {
    taxCode: 'OIB',
    digitsHint: '11',
    alphanumeric: false,
    maxLength: 11,
    placeholder: '12345678901',
    sampleWebsite: 'https://example.hr',
    sampleEmail: 'contact@croatiaguide.hr',
    samplePhone: '+385 91 123 4567',
    sampleLicence: 'HR-VOD-0129',
    configured: true,
  },
  hungary: {
    taxCode: 'Adószám',
    digitsHint: '8/11',
    alphanumeric: false,
    maxLength: 11,
    placeholder: '12345678241',
    sampleWebsite: 'https://example.hu',
    sampleEmail: 'contact@hungaryguide.hu',
    samplePhone: '+36 30 123 4567',
    sampleLicence: 'HU-VOD-0129',
    configured: true,
  },
  turkey: {
    taxCode: 'VKN',
    digitsHint: '10',
    alphanumeric: false,
    maxLength: 10,
    placeholder: '1234567890',
    sampleWebsite: 'https://example.com.tr',
    sampleEmail: 'contact@anatolia-curated.tr',
    samplePhone: '+90 532 123 4567',
    sampleLicence: 'TR-TUR-0129',
    configured: true,
  },
  spain: {
    taxCode: 'NIF / CIF',
    digitsHint: '9',
    alphanumeric: true,
    maxLength: 9,
    placeholder: 'B12345678',
    sampleWebsite: 'https://espana-curated.es',
    sampleEmail: 'contact@espana-curated.es',
    samplePhone: '+34 612 345 678',
    sampleLicence: 'ES-GUI-0129',
    configured: true,
  },
  greece: {
    taxCode: 'AFM',
    digitsHint: '9',
    alphanumeric: false,
    maxLength: 9,
    placeholder: '094014201',
    sampleWebsite: 'https://hellas-curated.gr',
    sampleEmail: 'contact@hellas-curated.gr',
    samplePhone: '+30 694 123 4567',
    sampleLicence: 'GR-GUI-0129',
    configured: true,
  },
  italy: {
    taxCode: 'Partita IVA',
    digitsHint: '11',
    alphanumeric: false,
    maxLength: 11,
    placeholder: '01234567890',
    sampleWebsite: 'https://italia-curated.it',
    sampleEmail: 'contact@italia-curated.it',
    samplePhone: '+39 340 123 4567',
    sampleLicence: 'IT-GUI-0129',
    configured: true,
  },
};

const NEUTRAL_UNCONFIGURED_TAX_SPEC: Readonly<PartnerTaxSpec> = Object.freeze({
  taxCode: 'Tax ID',
  digitsHint: '5–20',
  alphanumeric: true,
  maxLength: 20,
  placeholder: 'TAX-12345678',
  sampleWebsite: 'https://example.org',
  sampleEmail: 'contact@example.org',
  samplePhone: '+00 123 456 789',
  sampleLicence: 'LIC-0129',
  configured: false,
});

/**
 * Resolves authoritative per-country tax ID & contact metadata for Partner Passport
 * qualification. Backed by Wave 1 SSOT (`getCountryPartnerMetaStrict`) and known
 * country rules; NEVER falls back to Serbia's `PIB` / `example.rs` / `+381` for
 * unknown, unconfigured, or test (`ZZ`) countries.
 */
export function getPartnerTaxSpec(countryId?: CountryId | string | null): PartnerTaxSpec {
  const key = normalizePassportCountryKey(countryId);
  if (!key || key === 'zz') {
    return { ...NEUTRAL_UNCONFIGURED_TAX_SPEC };
  }
  const known = KNOWN_PARTNER_TAX_SPECS[key];
  const strictMeta = getCountryPartnerMetaStrict(countryId);
  const strictCfg = findCountryConfigStrict(countryId);

  if (known) {
    const domain = strictMeta?.sampleDomain;
    return {
      ...known,
      taxCode: strictMeta?.taxIdLabel || known.taxCode,
      sampleWebsite: domain ? `https://${domain}` : known.sampleWebsite,
      sampleEmail: domain ? `contact@${domain}` : known.sampleEmail,
    };
  }

  if (strictMeta && strictCfg && strictCfg.isTestCountry !== true) {
    const domain = strictMeta.sampleDomain || 'example.org';
    const prefix = strictCfg.phonePrefix && strictCfg.phonePrefix !== '+' ? strictCfg.phonePrefix : '+00';
    return {
      taxCode: strictMeta.taxIdLabel || 'Tax ID',
      digitsHint: strictMeta.taxIdDigits || '5–20',
      alphanumeric: true,
      maxLength: 20,
      placeholder: `${strictCfg.countryCode}-12345678`,
      sampleWebsite: `https://${domain}`,
      sampleEmail: `contact@${domain}`,
      samplePhone: `${prefix} 123 456 789`,
      sampleLicence: `${strictCfg.countryCode}-LIC-0129`,
      configured: true,
    };
  }

  return { ...NEUTRAL_UNCONFIGURED_TAX_SPEC };
}

export function sanitizePartnerTaxInput(raw: string, countryId?: CountryId | string | null): string {
  const spec = getPartnerTaxSpec(countryId);
  if (spec.alphanumeric) {
    return String(raw ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, spec.maxLength);
  }
  return String(raw ?? '')
    .replace(/\D/g, '')
    .slice(0, spec.maxLength);
}

/**
 * Deterministic per-country partner tax ID validator.
 * - RS: 9 digits (PIB)
 * - ME: 8–9 digits (PIB)
 * - HR: 11 digits (OIB)
 * - HU: 8 or 11 digits (Adószám)
 * - TR: 10 digits (VKN)
 * - GR: 9 digits (AFM)
 * - IT: 11 digits (Partita IVA)
 * - ES: 9-character Spanish NIF / NIE / CIF
 * - Unconfigured / neutral: 5–20 alphanumeric characters (never forces Serbian PIB)
 */
export function validatePartnerTaxId(raw: string, countryId?: CountryId | string | null): boolean {
  const trimmed = String(raw ?? '').trim().toUpperCase();
  if (!trimmed) return false;
  const key = normalizePassportCountryKey(countryId);
  if (key === 'serbia') return /^\d{9}$/.test(trimmed);
  if (key === 'montenegro') return /^\d{8,9}$/.test(trimmed);
  if (key === 'croatia') return /^\d{11}$/.test(trimmed);
  if (key === 'hungary') return /^\d{8}$|^\d{11}$/.test(trimmed);
  if (key === 'turkey') return /^\d{10}$/.test(trimmed);
  if (key === 'greece') return /^\d{9}$/.test(trimmed);
  if (key === 'italy') return /^\d{11}$/.test(trimmed);
  if (key === 'spain') {
    return /^(?:[0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J])$/.test(trimmed);
  }
  if (key === 'zz' || !key) return false;
  return /^[A-Z0-9-]{5,20}$/.test(trimmed);
}

const TRANSPORT_CAPACITY_ORDER: Record<TransportCapacityCategory, number> = {
  '1-4': 1,
  '5-8': 2,
  '9-19': 3,
  '20+': 4,
};

export function isTransportArrangement(value: unknown): value is TransportArrangement {
  return (
    typeof value === 'string' &&
    (TRANSPORT_ARRANGEMENT_VALUES as readonly string[]).includes(value)
  );
}

export function isTransportCapacityCategory(
  value: unknown
): value is TransportCapacityCategory {
  return (
    typeof value === 'string' &&
    (TRANSPORT_CAPACITY_CATEGORIES as readonly string[]).includes(value)
  );
}

export function isServiceCoverageScope(value: unknown): value is ServiceCoverageScope {
  return (
    typeof value === 'string' &&
    (SERVICE_COVERAGE_SCOPE_VALUES as readonly string[]).includes(value)
  );
}

export function isCanonicalRegionId(value: unknown): value is CanonicalRegionId {
  return (
    typeof value === 'string' &&
    (ALL_CANONICAL_REGION_IDS as readonly string[]).includes(value)
  );
}

export function sanitizeTransportArrangement(
  value: unknown
): TransportArrangement | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return isTransportArrangement(trimmed) ? trimmed : null;
}

export function sanitizeTransportCapacities(
  values: unknown
): TransportCapacityCategory[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<TransportCapacityCategory>();
  for (const raw of values) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (isTransportCapacityCategory(trimmed)) {
      seen.add(trimmed);
    }
  }
  return Array.from(seen).sort(
    (a, b) => TRANSPORT_CAPACITY_ORDER[a] - TRANSPORT_CAPACITY_ORDER[b]
  );
}

export function sanitizeServiceCoverageScope(
  value: unknown
): ServiceCoverageScope | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return isServiceCoverageScope(trimmed) ? trimmed : null;
}

export function sanitizeServiceCoverageRegions(
  values: unknown,
  countryId?: CountryId
): CanonicalRegionId[] {
  if (!Array.isArray(values)) return [];
  const allowedOrder: readonly CanonicalRegionId[] =
    countryId !== undefined
      ? getCanonicalRegionIdsForCountry(countryId)
      : ALL_CANONICAL_REGION_IDS;
  const seen = new Set<CanonicalRegionId>();
  for (const raw of values) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (isCanonicalRegionId(trimmed) && allowedOrder.includes(trimmed)) {
      seen.add(trimmed);
    }
  }
  return allowedOrder.filter((id) => seen.has(id));
}

export function offersTransport(arrangement: TransportArrangement | null): boolean {
  return (
    arrangement === 'own_fleet' ||
    arrangement === 'licensed_carriers' ||
    arrangement === 'own_and_licensed'
  );
}

/**
 * Resolves the effective list of selected passenger capacity categories.
 * - Explicit 'none' arrangement -> always []
 * - Explicit array present -> sanitized array
 * - Legacy profile (arrangement null, capacities null/undefined) -> preserves single legacy capacity as [legacyCapacity]
 */
export function resolveEffectiveTransportCapacities(
  transportCapacities: readonly string[] | null | undefined,
  legacyTransportCapacity: string | null | undefined,
  transportArrangement: TransportArrangement | null | undefined
): TransportCapacityCategory[] {
  if (transportArrangement === 'none') {
    return [];
  }
  if (Array.isArray(transportCapacities)) {
    return sanitizeTransportCapacities(transportCapacities);
  }
  if (legacyTransportCapacity && isTransportCapacityCategory(legacyTransportCapacity.trim())) {
    return [legacyTransportCapacity.trim() as TransportCapacityCategory];
  }
  return [];
}

/**
 * Group-size categories are shown when the partner offers transport,
 * OR when a legacy profile has an unspecified arrangement but already holds a legacy single capacity
 * (so the legacy value stays visible as one selected category).
 */
export function shouldShowTransportCapacityField(
  transportArrangement: TransportArrangement | null,
  effectiveCapacities: readonly TransportCapacityCategory[]
): boolean {
  if (offersTransport(transportArrangement)) return true;
  if (transportArrangement === null && effectiveCapacities.length > 0) return true;
  return false;
}

/**
 * Computes the backward-compatible legacy `transport_capacity` column value.
 * - 'none' arrangement -> 'none'
 * - Non-empty capacities -> single value if 1 selected, or highest selected category when multiple
 * - Untouched legacy profile (arrangement null and capacities null) -> preserves existing legacy capacity
 */
export function deriveLegacyTransportCapacity(
  transportArrangement: TransportArrangement | null,
  transportCapacities: readonly TransportCapacityCategory[] | null,
  existingLegacyCapacity?: string | null
): string {
  if (transportArrangement === 'none') {
    return 'none';
  }
  if (Array.isArray(transportCapacities) && transportCapacities.length > 0) {
    const ordered = sanitizeTransportCapacities(transportCapacities);
    return ordered[ordered.length - 1] || 'none';
  }
  if (transportArrangement === null && transportCapacities === null) {
    if (existingLegacyCapacity && isTransportCapacityCategory(existingLegacyCapacity.trim())) {
      return existingLegacyCapacity.trim();
    }
    return existingLegacyCapacity === 'none' ? 'none' : (existingLegacyCapacity || 'none');
  }
  return 'none';
}

export interface PassportTransportAndCoverageState {
  canonicalRegion: string;
  transportArrangement: TransportArrangement | null;
  transportCapacities: TransportCapacityCategory[] | null;
  legacyTransportCapacity: string;
  serviceCoverageScope: ServiceCoverageScope | null;
  serviceCoverageRegions: CanonicalRegionId[] | null;
}

export interface PassportTransportAndCoverageValidation {
  valid: boolean;
  errorCode?: 'TRANSPORT_CAPACITY_REQUIRED' | 'SERVICE_COVERAGE_REGIONS_REQUIRED';
  normalized: {
    canonical_region: string;
    transport_arrangement: TransportArrangement | null;
    transport_capacities: TransportCapacityCategory[] | null;
    transport_capacity: string;
    service_coverage_scope: ServiceCoverageScope | null;
    service_coverage_regions: CanonicalRegionId[] | null;
  };
}

/**
 * Validates and normalizes transport + service coverage fields prior to draft/submit persistence.
 * Strictly preserves legacy null states when the partner has not yet confirmed the new fields.
 */
export function validateAndNormalizePassportTransportAndCoverage(
  input: PassportTransportAndCoverageState,
  countryId?: CountryId
): PassportTransportAndCoverageValidation {
  const inferredCountry: CountryId =
    countryId ||
    (isMontenegroCanonicalRegionId(input.canonicalRegion)
      ? 'montenegro'
      : isCroatiaCanonicalRegionId(input.canonicalRegion)
        ? 'croatia'
        : isHungaryCanonicalRegionId(input.canonicalRegion)
          ? 'hungary'
          : isTurkeyCanonicalRegionId(input.canonicalRegion)
            ? 'turkey'
            : isSpainCanonicalRegionId(input.canonicalRegion)
              ? 'spain'
              : isGreeceCanonicalRegionId(input.canonicalRegion)
                ? 'greece'
                : isItalyCanonicalRegionId(input.canonicalRegion)
                  ? 'italy'
                  : 'serbia');
  const allowedCountryRegions = getCanonicalRegionIdsForCountry(inferredCountry);
  const defaultRegion = getDefaultCanonicalRegionForCountry(inferredCountry);
  const canonicalRegion =
    isCanonicalRegionId(input.canonicalRegion) &&
    allowedCountryRegions.includes(input.canonicalRegion)
      ? input.canonicalRegion
      : defaultRegion;

  const arrangement = sanitizeTransportArrangement(input.transportArrangement);
  let normalizedCapacities: TransportCapacityCategory[] | null;

  if (arrangement === 'none') {
    normalizedCapacities = [];
  } else if (offersTransport(arrangement)) {
    const cleanCaps = sanitizeTransportCapacities(input.transportCapacities ?? []);
    if (cleanCaps.length === 0) {
      return {
        valid: false,
        errorCode: 'TRANSPORT_CAPACITY_REQUIRED',
        normalized: {
          canonical_region: canonicalRegion,
          transport_arrangement: arrangement,
          transport_capacities: [],
          transport_capacity: 'none',
          service_coverage_scope: sanitizeServiceCoverageScope(input.serviceCoverageScope),
          service_coverage_regions:
            input.serviceCoverageScope === 'nationwide'
              ? []
              : input.serviceCoverageScope === 'regional'
                ? sanitizeServiceCoverageRegions(input.serviceCoverageRegions ?? [], inferredCountry)
                : null,
        },
      };
    }
    normalizedCapacities = cleanCaps;
  } else {
    // Legacy unspecified arrangement: keep transport_arrangement null,
    // preserve capacities null if untouched or sanitized array if partner modified capacities directly.
    normalizedCapacities =
      input.transportCapacities === null
        ? null
        : sanitizeTransportCapacities(input.transportCapacities);
  }

  const normalizedLegacyCapacity = deriveLegacyTransportCapacity(
    arrangement,
    normalizedCapacities,
    input.legacyTransportCapacity
  );

  const scope = sanitizeServiceCoverageScope(input.serviceCoverageScope);
  let normalizedRegions: CanonicalRegionId[] | null = null;

  if (scope === 'nationwide') {
    normalizedRegions = [];
  } else if (scope === 'regional') {
    const cleanRegions = sanitizeServiceCoverageRegions(input.serviceCoverageRegions ?? [], inferredCountry);
    if (cleanRegions.length === 0) {
      return {
        valid: false,
        errorCode: 'SERVICE_COVERAGE_REGIONS_REQUIRED',
        normalized: {
          canonical_region: canonicalRegion,
          transport_arrangement: arrangement,
          transport_capacities: normalizedCapacities,
          transport_capacity: normalizedLegacyCapacity,
          service_coverage_scope: scope,
          service_coverage_regions: [],
        },
      };
    }
    normalizedRegions = cleanRegions;
  } else {
    // Unconfirmed legacy coverage: keep both scope and regions null
    normalizedRegions = null;
  }

  return {
    valid: true,
    normalized: {
      canonical_region: canonicalRegion,
      transport_arrangement: arrangement,
      transport_capacities: normalizedCapacities,
      transport_capacity: normalizedLegacyCapacity,
      service_coverage_scope: scope,
      service_coverage_regions: normalizedRegions,
    },
  };
}

export interface CoverageEvaluationInput {
  canonicalRegion?: string | null;
  serviceCoverageScope?: ServiceCoverageScope | string | null;
  serviceCoverageRegions?: readonly string[] | null;
}

export interface CoverageMatchResult {
  matched: boolean;
  mode: 'nationwide' | 'regional' | 'legacy_base';
  evaluatedRegionIds: string[];
  matchedRegionIds: string[];
}

/**
 * Evaluates whether a recommendation (title + location) falls within a partner's
 * regional coverage.
 * - Confirmed 'nationwide' ("Cela Srbija") -> accepts any Serbian region (matched = true).
 * - Confirmed 'regional' with selected regions -> evaluates against all selected coverage regions.
 * - Unconfirmed legacy profile (scope null/empty) -> retains exact prior behavior using canonicalRegion only.
 */
export function evaluateServiceCoverageMatch(
  recDetails: { title?: string; location?: string } | undefined,
  coverage: CoverageEvaluationInput,
  regionsMap: Record<string, { id: string; keywords: string[] }>
): CoverageMatchResult {
  const scope = sanitizeServiceCoverageScope(coverage.serviceCoverageScope);
  const title = (recDetails?.title || '').toLowerCase();
  const loc = (recDetails?.location || '').toLowerCase();

  if (scope === 'nationwide') {
    const allIds = Object.keys(regionsMap);
    return {
      matched: true,
      mode: 'nationwide',
      evaluatedRegionIds: allIds,
      matchedRegionIds: allIds,
    };
  }

  if (scope === 'regional') {
    const selectedIds = sanitizeServiceCoverageRegions(coverage.serviceCoverageRegions ?? []).filter(
      (id) => Boolean(regionsMap[id])
    );
    if (selectedIds.length > 0) {
      const matchedIds = selectedIds.filter((id) =>
        regionsMap[id].keywords.some((k) => title.includes(k) || loc.includes(k))
      );
      return {
        matched: matchedIds.length > 0,
        mode: 'regional',
        evaluatedRegionIds: selectedIds,
        matchedRegionIds: matchedIds,
      };
    }
  }

  // Legacy unconfirmed coverage: evaluate strictly against partner's canonicalRegion (no Serbia-only fallback)
  const fallbackBaseId =
    coverage.canonicalRegion && regionsMap[coverage.canonicalRegion]
      ? coverage.canonicalRegion
      : '';
  const baseDef = fallbackBaseId ? regionsMap[fallbackBaseId] : undefined;
  const baseMatched = baseDef
    ? baseDef.keywords.some((k) => title.includes(k) || loc.includes(k))
    : false;

  return {
    matched: baseMatched,
    mode: 'legacy_base',
    evaluatedRegionIds: fallbackBaseId ? [fallbackBaseId] : [],
    matchedRegionIds: baseMatched && fallbackBaseId ? [fallbackBaseId] : [],
  };
}
