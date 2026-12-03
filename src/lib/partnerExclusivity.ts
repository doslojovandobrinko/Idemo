/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO PROPRIETARY PARTNER EXCLUSIVITY ENGINE
 * Pure, deterministic helpers ensuring partner-proposed recommendations and packages
 * remain strictly linked and locked to their proposing partner only.
 */

export interface ProprietaryOwnershipFields {
  id?: string;
  exclusivePartnerId?: string | null;
  isPartnerProprietary?: boolean | null;
  proposedByPartnerId?: string | null;
  proposedByPartnerCode?: string | null;
  sourceProposalId?: string | null;
}

export interface PartnerIdentityCandidate {
  partnerId?: string | null;
  partnerCode?: string | null;
}

function normalizeToken(value: string | null | undefined): string {
  return String(value || '').trim().toLowerCase();
}

/**
 * Resolves the authoritative exclusive partner owner identifier (if any) for a recommendation.
 */
export function resolveExclusiveOwnerId(rec: ProprietaryOwnershipFields | null | undefined): string | null {
  if (!rec) return null;
  const direct = String(rec.exclusivePartnerId || '').trim();
  if (direct) return direct;
  if (rec.isPartnerProprietary) {
    const proposed = String(rec.proposedByPartnerId || '').trim();
    if (proposed) return proposed;
  }
  return null;
}

/**
 * Returns true if the recommendation or package is proprietary to a single proposing partner.
 */
export function isProprietaryRecommendation(rec: ProprietaryOwnershipFields | null | undefined): boolean {
  if (!rec) return false;
  return Boolean(rec.isPartnerProprietary || resolveExclusiveOwnerId(rec));
}

/**
 * Checks whether a given partner matches the exclusive owner of a proprietary recommendation.
 */
export function isPartnerExclusiveOwner(
  rec: ProprietaryOwnershipFields | null | undefined,
  partner: PartnerIdentityCandidate | string | null | undefined
): boolean {
  const ownerId = resolveExclusiveOwnerId(rec);
  if (!ownerId) return false;

  const candidateId = typeof partner === 'string' ? partner : partner?.partnerId;
  const candidateCode = typeof partner === 'string' ? undefined : partner?.partnerCode;

  const normOwner = normalizeToken(ownerId);
  const normOwnerCode = normalizeToken(rec?.proposedByPartnerCode);
  const normCandId = normalizeToken(candidateId);
  const normCandCode = normalizeToken(candidateCode);

  if (normCandId && normCandId === normOwner) return true;
  if (normCandCode && normOwnerCode && normCandCode === normOwnerCode) return true;
  if (normCandId && normOwnerCode && normCandId === normOwnerCode) return true;
  if (normCandCode && normCandCode === normOwner) return true;
  return false;
}

/**
 * Returns true if the recommendation is proprietary and locked to a DIFFERENT partner.
 */
export function isRecommendationLockedToOtherPartner(
  rec: ProprietaryOwnershipFields | null | undefined,
  partner: PartnerIdentityCandidate | string | null | undefined
): boolean {
  if (!isProprietaryRecommendation(rec)) return false;
  return !isPartnerExclusiveOwner(rec, partner);
}

/**
 * Partner Passport catalog guard: non-owner partners cannot view or apply to another partner's
 * proprietary recommendation or package.
 */
export function canPartnerApplyToRecommendation(
  rec: ProprietaryOwnershipFields | null | undefined,
  partner: PartnerIdentityCandidate | string | null | undefined
): boolean {
  return !isRecommendationLockedToOtherPartner(rec, partner);
}

/**
 * Filters a recommendation catalog so a partner only sees shared canonical items plus their own
 * proprietary recommendations/packages.
 */
export function filterApplicableCatalogRecommendations<T extends ProprietaryOwnershipFields>(
  recommendations: T[],
  partner: PartnerIdentityCandidate | string | null | undefined
): T[] {
  return recommendations.filter((rec) => canPartnerApplyToRecommendation(rec, partner));
}

/**
 * Studio assignment guard: blocks assigning any non-owner partner to a proprietary recommendation.
 */
export function canAssignPartnerToRecommendation(
  rec: ProprietaryOwnershipFields | null | undefined,
  targetPartner: PartnerIdentityCandidate | string | null | undefined
): { allowed: boolean; errorCode?: 'PROPRIETARY_EXCLUSIVITY_VIOLATION'; reason?: string } {
  if (!isProprietaryRecommendation(rec)) {
    return { allowed: true };
  }
  if (isPartnerExclusiveOwner(rec, targetPartner)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    errorCode: 'PROPRIETARY_EXCLUSIVITY_VIOLATION',
    reason: 'This recommendation/package is proprietary and strictly locked to its proposing partner.',
  };
}
