/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES (GATE 3B) VERIFICATION SUITE
 * Verifies Partner Atelier, Conditional Hospitality Passport, Studio Governance,
 * 7-Language Localisation, Exact BigInt Discount Bounds, Anonymity Contract,
 * and Protected Subsystem Preservation.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import {
  AVAILABILITY_PATTERNS,
  BOARD_BASES,
  EXPERIENCE_CATEGORIES,
  HOSPITALITY_FACILITIES,
  INCLUSION_CODES,
  MACRO_REGIONS_BY_COUNTRY,
  MAX_HOSPITALITY_PHOTOS,
  PROPERTY_CATEGORIES,
  STAR_CLASSIFICATIONS,
  type SupportedLang,
  calculatePrivateEscapeDiscountPreview,
  formatMinorCurrency,
  getMacroRegionLabel,
  getPrivateEscapesCopy,
  isStandaloneSpaCategory,
  parseMajorAmountToMinor,
} from '../lib/privateEscapesConfig';

const ROOT = process.cwd();
const readRepoFile = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;

function runTest(id: string, name: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ [PASS] ${id}: ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`❌ [FAIL] ${id}: ${name}`);
    console.error('   ', err?.message || err);
    failed++;
  }
}

runTest('G3B-01', 'Exact BigInt discount preview enforces 20%-80% unrounded bounds and floors display', () => {
  // 19.99% rejected
  const tooLow = calculatePrivateEscapeDiscountPreview(10000, 8001);
  assert.equal(tooLow.valid, false);
  assert.equal(tooLow.code, 'DISCOUNT_BELOW_MINIMUM');

  // 20.00% accepted
  const minOk = calculatePrivateEscapeDiscountPreview(10000, 8000);
  assert.equal(minOk.valid, true);
  assert.equal(minOk.discountPercentFloored, 20);
  assert.equal(minOk.monetarySavingMinor, 2000);

  // 40.90% accepted and floored to 40 (never rounded up to 41)
  const floored = calculatePrivateEscapeDiscountPreview(10000, 5910);
  assert.equal(floored.valid, true);
  assert.equal(floored.discountPercentFloored, 40);

  // 80.00% accepted
  const maxOk = calculatePrivateEscapeDiscountPreview(10000, 2000);
  assert.equal(maxOk.valid, true);
  assert.equal(maxOk.discountPercentFloored, 80);

  // 80.01% rejected
  const tooHigh = calculatePrivateEscapeDiscountPreview(10000, 1999);
  assert.equal(tooHigh.valid, false);
  assert.equal(tooHigh.code, 'DISCOUNT_ABOVE_MAXIMUM');

  // Equal or higher preferential price rejected
  const notLower = calculatePrivateEscapeDiscountPreview(10000, 10000);
  assert.equal(notLower.valid, false);
  assert.equal(notLower.code, 'PREFERENTIAL_NOT_LOWER');

  // High-value RSD/HUF minor units without overflow
  const highVal = calculatePrivateEscapeDiscountPreview(10_000_000_000, 6_000_000_000);
  assert.equal(highVal.valid, true);
  assert.equal(highVal.discountPercentFloored, 40);
  assert.equal(highVal.monetarySavingMinor, 4_000_000_000);

  // Major-to-minor parsing
  assert.equal(parseMajorAmountToMinor('640'), 64000);
  assert.equal(parseMajorAmountToMinor('380,50'), 38050);
  assert.ok(Number.isNaN(parseMajorAmountToMinor('-10')));
});

runTest('G3B-02', 'All 7 IDEMO languages (en, sr, de, es, hu, ru, zh) have complete Private Escapes copy & macro regions', () => {
  const langs: SupportedLang[] = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];
  for (const lang of langs) {
    const copy = getPrivateEscapesCopy(lang);
    assert.ok(copy.atelierTitle.trim().length > 0, `atelierTitle missing for ${lang}`);
    assert.ok(copy.passportSectionTitle.trim().length > 0, `passportSectionTitle missing for ${lang}`);
    assert.ok(copy.requestPrivateOfferCta.trim().length > 0, `CTA missing for ${lang}`);
    assert.ok(copy.illustrativeArtworkDisclaimer.trim().length > 0, `illustrative disclaimer missing for ${lang}`);
    assert.ok(copy.identityRevealedCaption.trim().length > 0, `identity caption missing for ${lang}`);
    assert.ok(copy.privateSavingLine(40).includes('40'), `privateSavingLine missing 40 for ${lang}`);
    assert.ok(copy.durationOccupancyLine(2, 2, 0, null).trim().length > 0, `durationOccupancyLine empty for ${lang}`);
    assert.ok(copy.durationOccupancyLine(0, 2, 0, 'Full-day thermal pass').includes('Full-day'), `day spa line missing label for ${lang}`);

    for (const pc of PROPERTY_CATEGORIES) {
      assert.ok(copy.propertyCategories[pc]?.trim().length > 0, `propertyCategory ${pc} missing for ${lang}`);
    }
    for (const sc of STAR_CLASSIFICATIONS) {
      assert.ok(copy.starClassifications[sc]?.trim().length > 0, `starClassification ${sc} missing for ${lang}`);
    }
    for (const f of HOSPITALITY_FACILITIES) {
      assert.ok(copy.facilities[f]?.trim().length > 0, `facility ${f} missing for ${lang}`);
    }
    for (const ec of EXPERIENCE_CATEGORIES) {
      assert.ok(copy.experienceCategories[ec]?.trim().length > 0, `experienceCategory ${ec} missing for ${lang}`);
      assert.ok(copy.experienceTitles[ec]?.trim().length > 0, `experienceTitle ${ec} missing for ${lang}`);
    }
    for (const bb of BOARD_BASES) {
      assert.ok(copy.boardBases[bb]?.trim().length > 0, `boardBasis ${bb} missing for ${lang}`);
    }
    for (const inc of INCLUSION_CODES) {
      assert.ok(copy.inclusions[inc]?.trim().length > 0, `inclusion ${inc} missing for ${lang}`);
    }
    for (const ap of AVAILABILITY_PATTERNS) {
      assert.ok(copy.availabilityPatterns[ap]?.trim().length > 0, `availabilityPattern ${ap} missing for ${lang}`);
    }

    for (const cc of ['RS', 'ME', 'HR', 'HU']) {
      for (const reg of MACRO_REGIONS_BY_COUNTRY[cc]) {
        const label = getMacroRegionLabel(cc, reg.code, lang);
        assert.ok(label.trim().length > 0, `macro region ${reg.code} missing for ${lang}`);
      }
    }

    // Currency formatting works cleanly across all 7 languages
    assert.ok(formatMinorCurrency(38000, 'EUR', lang).includes('380'));
  }
});

runTest('G3B-03', 'Conditional Hospitality Passport hides hotel-only fields for standalone spas and shows UI to Organisation or Private-Escapes-permitted partners', () => {
  assert.equal(MAX_HOSPITALITY_PHOTOS, 4);
  assert.equal(isStandaloneSpaCategory('spa_wellness'), true);
  assert.equal(isStandaloneSpaCategory('luxury_hotel'), false);
  assert.equal(isStandaloneSpaCategory('thermal_resort'), false);

  const editorSrc = readRepoFile('src/components/HospitalityPassportEditorSection.tsx');
  assert.ok(editorSrc.includes('isStandaloneSpaCategory(activeDraft.property_category)'));
  assert.ok(editorSrc.includes('standalone-spa-notice'));
  assert.ok(editorSrc.includes('MAX_HOSPITALITY_PHOTOS'));
  assert.ok(editorSrc.includes('passportApprovedSummaryTitle'));

  const workspaceSrc = readRepoFile('src/components/PartnerPassportWorkspace.tsx');
  assert.ok(workspaceSrc.includes("passportPartnerType === 'Organisation' || Boolean(canPublishPrivateEscapes)"));
  assert.ok(workspaceSrc.includes("id: 'hospitality_profile'"));
  assert.ok(workspaceSrc.includes("section === 'hospitality_profile' && canAccessHospitalityPassport"));
});

runTest('G3B-04', 'Anonymous Visitor Card Preview strictly excludes public prices, hotel identity, property photos, and contacts', () => {
  const previewSrc = readRepoFile('src/components/PrivateEscapeAnonymousCardPreview.tsx');
  const forbiddenTokens = [
    'regular_price_minor',
    'preferential_price_minor',
    'monetary_saving_minor',
    'internal_hotel_ref',
    'reservation_phone',
    'reservation_email',
    'property_photo_paths',
  ];
  for (const token of forbiddenTokens) {
    assert.equal(previewSrc.includes(token), false, `Anonymous preview must NEVER reference ${token}`);
  }
  assert.ok(previewSrc.includes('copy.illustrativeArtworkDisclaimer'));
  assert.ok(previewSrc.includes('copy.identityRevealedCaption'));
  assert.ok(previewSrc.includes('copy.privateSavingLine'));
  assert.ok(previewSrc.includes('copy.requestPrivateOfferCta'));
});

runTest('G3B-05', 'Partner Atelier enforces duplicate re-confirmation, immediate Pause, Close confirmation, and PartnerPortalErrorBoundary isolation', () => {
  const atelierSrc = readRepoFile('src/components/PartnerPrivateEscapesSection.tsx');
  assert.ok(atelierSrc.includes('if (!loading && !canPublish)'));
  assert.ok(atelierSrc.includes('private-escape-pause-'));
  assert.ok(atelierSrc.includes('confirm-close-private-escape'));
  assert.ok(atelierSrc.includes('duplicate-reconfirm-checkbox'));
  assert.ok(atelierSrc.includes('formDuplicateBanner'));
  assert.ok(atelierSrc.includes('PrivateEscapeAnonymousCardPreview'));

  const partnersScreenSrc = readRepoFile('src/components/PartnersScreen.tsx');
  assert.ok(partnersScreenSrc.includes('<PartnerPortalErrorBoundary'));
  assert.ok(partnersScreenSrc.includes('<PartnerPrivateEscapesSection'));
  // Ensure no extra bottom tab was added for Private Escapes
  assert.equal(partnersScreenSrc.includes("partnerWorkspaceTab === 'private_escapes'"), false);
});

runTest('G3B-06', 'Studio Governance enforces mandatory pricing credibility + anonymity checks, Hospitality Passport verification, and eligibility toggle', () => {
  const studioPanelSrc = readRepoFile('src/components/studio/StudioPrivateEscapesPanel.tsx');
  assert.ok(studioPanelSrc.includes('studio-check-pricing-'));
  assert.ok(studioPanelSrc.includes('studio-check-anonymity-'));
  assert.ok(studioPanelSrc.includes('disabled={busy || !pricingOk || !anonOk}'));
  assert.ok(studioPanelSrc.includes('PrivateEscapeAnonymousCardPreview'));
  assert.ok(studioPanelSrc.includes('studioConfidentialPricingTitle'));

  const passportReviewSrc = readRepoFile('src/components/studio/StudioPassportReviewView.tsx');
  assert.ok(passportReviewSrc.includes('studio-passport-hospitality-review'));
  assert.ok(passportReviewSrc.includes('verifyPartnerHospitalityProfileAdmin'));
  assert.ok(passportReviewSrc.includes('studio-verify-hospitality-btn'));
  assert.ok(passportReviewSrc.includes('studio-suspend-hospitality-btn'));

  const editorModalSrc = readRepoFile('src/components/studio/PartnerEditorModal.tsx');
  assert.ok(editorModalSrc.includes('studio-toggle-can-publish-private-escapes'));
  assert.ok(editorModalSrc.includes('togglePartnerPrivateEscapesPermissionAdmin'));

  const studioPartnersSrc = readRepoFile('src/components/studio/StudioPartners.tsx');
  assert.ok(studioPartnersSrc.includes('studio-tab-private-escapes'));
  assert.ok(studioPartnersSrc.includes('<StudioPrivateEscapesPanel'));
});

runTest('G3B-07', 'Protected Service Worker public/sw.js remains byte-identical to verified Option A v9 baseline', () => {
  const swBytes = fs.readFileSync(path.join(ROOT, 'public/sw.js'));
  const sha = crypto.createHash('sha256').update(swBytes).digest('hex');
  assert.equal(
    sha,
    '05d3c1ce052a89897051ab3f22c0c16a7b00a9c61a0dc2edbfdba451f56b3aa7',
    `public/sw.js was modified! SHA-256=${sha}`
  );
});

console.log(`\nGate 3B Verification Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
