/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Recommendation, Partner } from '../../types';
import { validateCanonicalRecommendationForPublication } from './publicationGate';
import { CanonicalRecommendation } from '../../types/idemo007v2';

export type DestinationHealthSeverity = 'BLOCKING' | 'WARNING' | 'INFO';

export type DestinationHealthCategory =
  | 'PUBLICATION_READINESS'
  | 'COORDINATES_LOCATION'
  | 'LOCALIZATION'
  | 'PRIMARY_MEDIA'
  | 'PARTNER_COVERAGE';

export interface DestinationHealthFinding {
  id: string;
  destinationId: string;
  destinationName: string;
  recommendationId?: string;
  recommendationTitle?: string;
  category: DestinationHealthCategory;
  code: string;
  severity: DestinationHealthSeverity;
  actionableReason: string;
  remediationAdvice: string;
  evaluatedAt: string;
}

export interface DestinationHealthRootCauseGroup {
  groupKey: string;
  code: string;
  category: DestinationHealthCategory;
  severity: DestinationHealthSeverity;
  count: number;
  affectedPercentage: number;
  headline: string;
  diagnosticDetail: string;
  remediationAdvice: string;
  sampleTitles: string[];
  findings: DestinationHealthFinding[];
}

export interface DestinationHealthReport {
  destinationId: string;
  destinationName: string;
  totalRecommendationsEvaluated: number;
  healthScore: number; // 0 to 100 (scale-invariant per-recommendation average)
  status: 'HEALTHY' | 'NEEDS_ATTENTION' | 'CRITICAL';
  findings: DestinationHealthFinding[];
  groupedFindings: DestinationHealthRootCauseGroup[];
  summary: {
    blockingCount: number;
    warningCount: number;
    infoCount: number;
  };
  evaluatedAt: string;
}

export interface DestinationScopeInput {
  id: string;
  name: string;
  serviceAreaCode?: string;
  recommendations: Partial<Recommendation>[];
  partners?: Partial<Partner>[];
}

const CANONICAL_LANG_CODES = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const;

const SEVERITY_ORDER: Record<DestinationHealthSeverity, number> = {
  BLOCKING: 0,
  WARNING: 1,
  INFO: 2,
};

function describeRootCauseHeadline(code: string): string {
  switch (code) {
    case 'INVALID_PROVENANCE':
      return 'Missing or unverified source provenance metadata';
    case 'INVALID_PUBLICATION_STATUS':
      return 'Invalid or missing publication lifecycle status';
    case 'MISSING_IDENTITY':
      return 'Missing core recommendation identity fields';
    case 'MISSING_REQUIRED_EDITORIAL_CONTENT':
      return 'Missing required editorial short description';
    case 'PROHIBITED_RAW_PAYLOAD':
      return 'Contains prohibited raw search or LLM payload keys';
    case 'INVALID_LOCATION_STATE':
      return 'Unresolved location contains conflicting verified coordinates';
    case 'UNASSIGNED_SERVICE_AREA':
      return 'Experiences not assigned to a canonical service area';
    case 'MISSING_GEOGRAPHIC_COORDINATES':
      return 'Missing or zero GPS coordinates';
    case 'COORDINATES_OUT_OF_BOUNDS':
      return 'GPS coordinates fall outside destination bounds';
    case 'MISSING_PRIMARY_MEDIA':
      return 'Missing approved primary recommendation image';
    case 'INCOMPLETE_LOCALIZATION':
      return 'Incomplete 7-language visitor localization coverage';
    default:
      return code.replace(/_/g, ' ').toLowerCase();
  }
}

/**
 * Deterministically scans a destination package scope for actionable health conditions.
 * PURE READ-ONLY FUNCTION. Zero LLM calls, zero network calls, zero data mutations.
 * Preserves all genuine findings without weakening publicationGate invariants.
 */
export function scanDestinationHealth(scope: DestinationScopeInput): DestinationHealthReport {
  const evaluatedAt = new Date().toISOString();
  const findings: DestinationHealthFinding[] = [];
  const recs = Array.isArray(scope.recommendations) ? scope.recommendations : [];

  // Factual diagnostic counters for provenance sub-causes (zero fabrication, read-only)
  let missingProvenanceObjectCount = 0;
  let partialProvenanceMissingVerificationCount = 0;

  let totalPerRecScore = 0;

  for (const rec of recs) {
    const recId = String(rec.id || rec.dbId || 'unidentified-rec');
    const recTitle = rec.title || rec.titleEn || (rec as any).canonicalName || 'Untitled Recommendation';

    let recBlocking = 0;
    let recWarning = 0;
    let recInfo = 0;

    // 1. Publication Readiness Check via publicationGate (strict invariants untouched)
    const pubValidation = validateCanonicalRecommendationForPublication(rec as CanonicalRecommendation);
    if (!pubValidation.publishable && pubValidation.blockingReasons) {
      for (const reasonCode of pubValidation.blockingReasons) {
        let actionableReason = `Publication Gate Blocking: ${reasonCode}. Recommendation cannot enter published state.`;
        let remediationAdvice = `Open recommendation in Studio Editor to complete mandatory ${reasonCode.toLowerCase()} fields.`;

        if (reasonCode === 'INVALID_PROVENANCE') {
          const prov = (rec as any).provenance;
          if (!prov || typeof prov !== 'object') {
            missingProvenanceObjectCount += 1;
            actionableReason =
              'Legacy or draft record has no structured source provenance object (`provenance` is missing).';
            remediationAdvice =
              'Record verified human/editorial source attribution and verification status before republishing.';
          } else if (!prov.verificationStatus) {
            partialProvenanceMissingVerificationCount += 1;
            actionableReason =
              'Source attribution exists on `provenance`, but `verificationStatus` is missing.';
            remediationAdvice =
              'Verify source attribution in Studio Editor and set an explicit verification status.';
          }
        }

        recBlocking += 1;
        findings.push({
          id: `dhf_${recId}_pub_${reasonCode}`,
          destinationId: scope.id,
          destinationName: scope.name,
          recommendationId: recId,
          recommendationTitle: recTitle,
          category: 'PUBLICATION_READINESS',
          code: reasonCode,
          severity: 'BLOCKING',
          actionableReason,
          remediationAdvice,
          evaluatedAt,
        });
      }
    }

    // 2. Coordinates & Location Health Check
    const coords = rec.coordinates;
    const hasCoordinates = coords && typeof coords.lat === 'number' && typeof coords.lng === 'number';
    const isZeroCoords = hasCoordinates && coords.lat === 0 && coords.lng === 0;

    if (!hasCoordinates || isZeroCoords) {
      recWarning += 1;
      findings.push({
        id: `dhf_${recId}_geo_missing`,
        destinationId: scope.id,
        destinationName: scope.name,
        recommendationId: recId,
        recommendationTitle: recTitle,
        category: 'COORDINATES_LOCATION',
        code: 'MISSING_GEOGRAPHIC_COORDINATES',
        severity: 'WARNING',
        actionableReason: 'Geographic coordinates (latitude / longitude) are missing or set to zero.',
        remediationAdvice: 'Set precise GPS coordinates in Step 1 (General & Spatial) of the recommendation editor.',
        evaluatedAt,
      });
    } else {
      // Validate bounding box only for Serbia/Balkans legacy scope; international countries validate global lat/lng bounds
      const isSerbiaScope =
        !scope.id ||
        scope.id.toLowerCase() === 'serbia' ||
        scope.id.toLowerCase().startsWith('serbia-') ||
        (scope.serviceAreaCode || '').toUpperCase().startsWith('RS');
      const isOutOfBounds = isSerbiaScope
        ? coords.lat < 40.0 || coords.lat > 48.0 || coords.lng < 17.0 || coords.lng > 24.5
        : coords.lat < -90 || coords.lat > 90 || coords.lng < -180 || coords.lng > 180;
      if (isOutOfBounds) {
        recWarning += 1;
        findings.push({
          id: `dhf_${recId}_geo_bounds`,
          destinationId: scope.id,
          destinationName: scope.name,
          recommendationId: recId,
          recommendationTitle: recTitle,
          category: 'COORDINATES_LOCATION',
          code: 'COORDINATES_OUT_OF_BOUNDS',
          severity: 'WARNING',
          actionableReason: `Coordinates (${coords.lat.toFixed(2)}, ${coords.lng.toFixed(2)}) fall outside destination regional bounds.`,
          remediationAdvice: 'Verify map marker pin or manual coordinate inputs in Studio editor.',
          evaluatedAt,
        });
      }
    }

    // 3. Primary Media / Image Availability Check
    const imagePath = rec.image || (rec as any).photoUrl || (rec as any).primaryMediaUrl;
    if (!imagePath || typeof imagePath !== 'string' || !imagePath.trim()) {
      recWarning += 1;
      findings.push({
        id: `dhf_${recId}_media_missing`,
        destinationId: scope.id,
        destinationName: scope.name,
        recommendationId: recId,
        recommendationTitle: recTitle,
        category: 'PRIMARY_MEDIA',
        code: 'MISSING_PRIMARY_MEDIA',
        severity: 'WARNING',
        actionableReason: 'No primary recommendation image is attached to this experience.',
        remediationAdvice: 'Upload an approved primary image via the governed Media Pipeline in Step 2 of the editor.',
        evaluatedAt,
      });
    }

    // 4. Localization Completeness Check across 7 Canonical Languages (EN, SR, DE, ES, HU, RU, ZH)
    const translations = rec.translations || {};
    const missingLangs: string[] = [];

    for (const langCode of CANONICAL_LANG_CODES) {
      if (langCode === 'en') {
        const hasEnShortDesc = Boolean(
          (rec.shortDescription && rec.shortDescription.trim() !== '' && rec.shortDescription !== 'PENDING LOCALIZATION') ||
          (translations.en?.shortDescription && translations.en.shortDescription.trim() !== '' && translations.en.shortDescription !== 'PENDING LOCALIZATION')
        );
        if (!hasEnShortDesc) missingLangs.push('EN');
        continue;
      }
      const trans = translations[langCode];
      const hasShortDesc = trans && trans.shortDescription && trans.shortDescription.trim() !== '' && trans.shortDescription !== 'PENDING LOCALIZATION';
      if (!hasShortDesc) {
        missingLangs.push(langCode.toUpperCase());
      }
    }

    if (missingLangs.length > 0) {
      recInfo += 1;
      findings.push({
        id: `dhf_${recId}_loc_incomplete`,
        destinationId: scope.id,
        destinationName: scope.name,
        recommendationId: recId,
        recommendationTitle: recTitle,
        category: 'LOCALIZATION',
        code: 'INCOMPLETE_LOCALIZATION',
        severity: 'INFO',
        actionableReason: `Localization is incomplete or pending for ${missingLangs.length} of 7 languages: ${missingLangs.join(', ')}.`,
        remediationAdvice: 'Import or review localizations across all 7 canonical visitor languages (EN, SR, DE, ES, HU, RU, ZH).',
        evaluatedAt,
      });
    }

    // 5. Service Area & Partner Coverage Check
    if (!rec.serviceAreaId && !(rec as any).serviceArea) {
      recWarning += 1;
      findings.push({
        id: `dhf_${recId}_sa_missing`,
        destinationId: scope.id,
        destinationName: scope.name,
        recommendationId: recId,
        recommendationTitle: recTitle,
        category: 'PARTNER_COVERAGE',
        code: 'UNASSIGNED_SERVICE_AREA',
        severity: 'WARNING',
        actionableReason: 'Recommendation is not assigned to a canonical Destination Service Area.',
        remediationAdvice: 'Select an authoritative service area in Step 1 of the recommendation editor.',
        evaluatedAt,
      });
    }

    // Per-recommendation normalized readiness score (scale-invariant across 1 or 500+ records):
    // Each BLOCKING deducts 35 pts, WARNING deducts 15 pts, INFO deducts 5 pts on that record.
    const recPenalty = recBlocking * 35 + recWarning * 15 + recInfo * 5;
    totalPerRecScore += Math.max(0, 100 - recPenalty);
  }

  // Calculate health summary & scale-invariant average score
  let blockingCount = 0;
  let warningCount = 0;
  let infoCount = 0;

  for (const f of findings) {
    if (f.severity === 'BLOCKING') blockingCount++;
    else if (f.severity === 'WARNING') warningCount++;
    else if (f.severity === 'INFO') infoCount++;
  }

  const healthScore = recs.length === 0 ? 100 : Math.round(totalPerRecScore / recs.length);

  let status: 'HEALTHY' | 'NEEDS_ATTENTION' | 'CRITICAL' = 'HEALTHY';
  if (blockingCount > 0 || healthScore < 60) {
    status = 'CRITICAL';
  } else if (warningCount > 0 || infoCount > 3 || healthScore < 85) {
    status = 'NEEDS_ATTENTION';
  }

  // Build deterministic root-cause clusters so systemic issues never drown operators in 600+ flat rows
  const groupMap = new Map<string, DestinationHealthRootCauseGroup>();
  for (const f of findings) {
    const groupKey = `${f.severity}:${f.category}:${f.code}`;
    let grp = groupMap.get(groupKey);
    if (!grp) {
      let diagnosticDetail = f.actionableReason;
      if (f.code === 'INVALID_PROVENANCE') {
        const parts: string[] = [];
        if (missingProvenanceObjectCount > 0) {
          parts.push(`${missingProvenanceObjectCount} legacy record${missingProvenanceObjectCount === 1 ? '' : 's'} missing provenance object`);
        }
        if (partialProvenanceMissingVerificationCount > 0) {
          parts.push(`${partialProvenanceMissingVerificationCount} record${partialProvenanceMissingVerificationCount === 1 ? '' : 's'} have source attribution but lack verificationStatus`);
        }
        if (parts.length > 0) {
          diagnosticDetail = parts.join(' · ');
        }
      }
      grp = {
        groupKey,
        code: f.code,
        category: f.category,
        severity: f.severity,
        count: 0,
        affectedPercentage: 0,
        headline: describeRootCauseHeadline(f.code),
        diagnosticDetail,
        remediationAdvice: f.remediationAdvice,
        sampleTitles: [],
        findings: [],
      };
      groupMap.set(groupKey, grp);
    }
    grp.count += 1;
    grp.findings.push(f);
    if (f.recommendationTitle && grp.sampleTitles.length < 3 && !grp.sampleTitles.includes(f.recommendationTitle)) {
      grp.sampleTitles.push(f.recommendationTitle);
    }
  }

  const groupedFindings = Array.from(groupMap.values())
    .map((grp) => ({
      ...grp,
      affectedPercentage: recs.length > 0 ? Math.round((grp.count / recs.length) * 100) : 0,
    }))
    .sort((a, b) => {
      const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (sevDiff !== 0) return sevDiff;
      if (b.count !== a.count) return b.count - a.count;
      return a.code.localeCompare(b.code);
    });

  return {
    destinationId: scope.id,
    destinationName: scope.name,
    totalRecommendationsEvaluated: recs.length,
    healthScore,
    status,
    findings,
    groupedFindings,
    summary: {
      blockingCount,
      warningCount,
      infoCount,
    },
    evaluatedAt,
  };
}
