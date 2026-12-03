/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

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

export type CanonicalRegionId = (typeof CANONICAL_REGION_IDS)[number];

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
    (CANONICAL_REGION_IDS as readonly string[]).includes(value)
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
  values: unknown
): CanonicalRegionId[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<CanonicalRegionId>();
  for (const raw of values) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (isCanonicalRegionId(trimmed)) {
      seen.add(trimmed);
    }
  }
  return CANONICAL_REGION_IDS.filter((id) => seen.has(id));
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
  input: PassportTransportAndCoverageState
): PassportTransportAndCoverageValidation {
  const canonicalRegion = isCanonicalRegionId(input.canonicalRegion)
    ? input.canonicalRegion
    : 'sa-belgrade-001';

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
                ? sanitizeServiceCoverageRegions(input.serviceCoverageRegions ?? [])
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
    const cleanRegions = sanitizeServiceCoverageRegions(input.serviceCoverageRegions ?? []);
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

  // Legacy unconfirmed coverage: preserve prior behavior strictly using canonicalRegion
  const fallbackBaseId =
    coverage.canonicalRegion && regionsMap[coverage.canonicalRegion]
      ? coverage.canonicalRegion
      : 'sa-belgrade-001';
  const baseDef = regionsMap[fallbackBaseId];
  const baseMatched = baseDef
    ? baseDef.keywords.some((k) => title.includes(k) || loc.includes(k))
    : false;

  return {
    matched: baseMatched,
    mode: 'legacy_base',
    evaluatedRegionIds: [fallbackBaseId],
    matchedRegionIds: baseMatched ? [fallbackBaseId] : [],
  };
}
