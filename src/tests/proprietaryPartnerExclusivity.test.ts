/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Proprietary Partner-Exclusive Recommendations & Packages Verification Suite
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  isProprietaryRecommendation,
  isPartnerExclusiveOwner,
  isRecommendationLockedToOtherPartner,
  canPartnerApplyToRecommendation,
  filterApplicableCatalogRecommendations,
  canAssignPartnerToRecommendation,
} from '../lib/partnerExclusivity';

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label}`);
    failed++;
  }
}

console.log('=== Proprietary Partner Exclusivity Tests ===');

const exploreSerbia = {
  partnerId: '11111111-1111-1111-1111-111111111111',
  partnerCode: 'EXPLORESERBIA',
};
const otherPartner = {
  partnerId: '22222222-2222-2222-2222-222222222222',
  partnerCode: 'LENA88',
};

const proprietaryPackage = {
  id: 'PKG-PROP-A1B2C3D4',
  title: 'Explore Serbia Secret Tara Expedition',
  exclusivePartnerId: exploreSerbia.partnerId,
  proposedByPartnerCode: exploreSerbia.partnerCode,
  isPartnerProprietary: true,
};

const sharedCanonicalRec = {
  id: '1',
  title: 'Uvac Meanders',
  exclusivePartnerId: null,
  isPartnerProprietary: false,
};

// [1] Ownership & Lock detection
console.log('[1] Proprietary ownership & lock guards');
assert(isProprietaryRecommendation(proprietaryPackage) === true, 'Proprietary package is identified as proprietary');
assert(isProprietaryRecommendation(sharedCanonicalRec) === false, 'Shared canonical recommendation is not proprietary');
assert(isPartnerExclusiveOwner(proprietaryPackage, exploreSerbia) === true, 'Proposing partner matches exclusive owner');
assert(isPartnerExclusiveOwner(proprietaryPackage, otherPartner) === false, 'Non-owner partner does not match exclusive owner');
assert(isRecommendationLockedToOtherPartner(proprietaryPackage, otherPartner) === true, 'Proprietary item is locked against other partner');
assert(isRecommendationLockedToOtherPartner(proprietaryPackage, exploreSerbia) === false, 'Proprietary item is NOT locked against its owner');
assert(isRecommendationLockedToOtherPartner(sharedCanonicalRec, otherPartner) === false, 'Shared canonical item is open to all partners');

// [2] Partner Passport catalog filtering
console.log('[2] Partner Passport expertise catalog filtering');
const catalog = [sharedCanonicalRec, proprietaryPackage];
const ownerCatalog = filterApplicableCatalogRecommendations(catalog, exploreSerbia);
const otherCatalog = filterApplicableCatalogRecommendations(catalog, otherPartner);

assert(ownerCatalog.length === 2, 'Owner sees both shared canonical items and their own proprietary package');
assert(otherCatalog.length === 1 && otherCatalog[0].id === '1', 'Other partner sees only shared canonical items (proprietary package hidden)');
assert(canPartnerApplyToRecommendation(proprietaryPackage, exploreSerbia) === true, 'Owner can apply/keep their own proprietary item');
assert(canPartnerApplyToRecommendation(proprietaryPackage, otherPartner) === false, 'Other partner cannot apply to Explore Serbia proprietary item');

// [3] Studio assignment guard
console.log('[3] Studio Curator assignment guard');
const assignOwner = canAssignPartnerToRecommendation(proprietaryPackage, exploreSerbia);
const assignOther = canAssignPartnerToRecommendation(proprietaryPackage, otherPartner);
const assignShared = canAssignPartnerToRecommendation(sharedCanonicalRec, otherPartner);

assert(assignOwner.allowed === true, 'Studio allows assigning exclusive owner');
assert(assignOther.allowed === false && assignOther.errorCode === 'PROPRIETARY_EXCLUSIVITY_VIOLATION', 'Studio blocks assigning non-owner partner with PROPRIETARY_EXCLUSIVITY_VIOLATION');
assert(assignShared.allowed === true, 'Studio still allows assigning any partner to non-proprietary canonical spots');

// [4] Database migration & Edge Function invariants
console.log('[4] Migration & Edge Function static invariants');
const migrationPath = path.resolve(process.cwd(), 'supabase/migrations/20261203030000_proprietary_partner_exclusivity.sql');
const migrationSql = fs.readFileSync(migrationPath, 'utf8');

assert(migrationSql.includes('ADD COLUMN IF NOT EXISTS exclusive_partner_id UUID'), 'Migration adds exclusive_partner_id column');
assert(migrationSql.includes('ADD COLUMN IF NOT EXISTS is_partner_proprietary BOOLEAN'), 'Migration adds is_partner_proprietary column');
assert(migrationSql.includes('CREATE TRIGGER trg_enforce_proprietary_recommendation_exclusivity'), 'Migration installs DB-level exclusivity trigger on recommendation_partner_eligibility');
assert(migrationSql.includes('is_published,') && migrationSql.includes('FALSE,'), 'curator_decide_proposal_secure creates proprietary recommendations as unpublished drafts (is_published = FALSE)');
assert(migrationSql.includes("'proprietary_owner'"), 'curator_decide_proposal_secure automatically links proposing partner as proprietary_owner');
assert(migrationSql.includes('IF v_exclusive_partner_id IS NOT NULL OR v_is_proprietary = TRUE THEN'), 'create_public_inquiry enforces strict exclusive routing without fallback to competitors');
assert(migrationSql.includes('PROPRIETARY_EXCLUSIVITY_VIOLATION'), 'RPCs and trigger enforce PROPRIETARY_EXCLUSIVITY_VIOLATION');

const edgeFnPath = path.resolve(process.cwd(), 'supabase/functions/partner_resolution/index.ts');
const edgeFnSrc = fs.readFileSync(edgeFnPath, 'utf8');
assert(edgeFnSrc.includes('PROPRIETARY_RECOMMENDATION_LOCKED'), 'partner_resolution Edge Function blocks non-owner applied_recs submissions');

console.log(`Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
