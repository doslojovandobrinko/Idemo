/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CountryId } from '../config/countries';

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

export const ALL_CANONICAL_REGION_IDS = [
  ...CANONICAL_REGION_IDS,
  ...MONTENEGRO_CANONICAL_REGION_IDS,
  ...CROATIA_CANONICAL_REGION_IDS,
  ...HUNGARY_CANONICAL_REGION_IDS,
  ...TURKEY_CANONICAL_REGION_IDS,
] as const;

export type SerbiaCanonicalRegionId = (typeof CANONICAL_REGION_IDS)[number];
export type MontenegroCanonicalRegionId = (typeof MONTENEGRO_CANONICAL_REGION_IDS)[number];
export type CroatiaCanonicalRegionId = (typeof CROATIA_CANONICAL_REGION_IDS)[number];
export type HungaryCanonicalRegionId = (typeof HUNGARY_CANONICAL_REGION_IDS)[number];
export type TurkeyCanonicalRegionId = (typeof TURKEY_CANONICAL_REGION_IDS)[number];
export type CanonicalRegionId = (typeof ALL_CANONICAL_REGION_IDS)[number];

export function getCanonicalRegionIdsForCountry(countryId: CountryId = 'serbia'): readonly CanonicalRegionId[] {
  if (countryId === 'montenegro') return MONTENEGRO_CANONICAL_REGION_IDS;
  if (countryId === 'croatia') return CROATIA_CANONICAL_REGION_IDS;
  if (countryId === 'hungary') return HUNGARY_CANONICAL_REGION_IDS;
  if (countryId === 'turkey') return TURKEY_CANONICAL_REGION_IDS;
  return CANONICAL_REGION_IDS;
}

export function getDefaultCanonicalRegionForCountry(countryId: CountryId = 'serbia'): CanonicalRegionId {
  if (countryId === 'montenegro') return 'sa-me-boka-kotor';
  if (countryId === 'croatia') return 'sa-hr-dubrovnik-south';
  if (countryId === 'hungary') return 'sa-hu-budapest-danube';
  if (countryId === 'turkey') return 'sa-tr-istanbul-bosphorus';
  return 'sa-belgrade-001';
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
  const allowedOrder: readonly CanonicalRegionId[] = countryId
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
            : 'serbia');
  const defaultRegion = getDefaultCanonicalRegionForCountry(inferredCountry);
  const canonicalRegion = isCanonicalRegionId(input.canonicalRegion)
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
