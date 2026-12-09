/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  CANDIDATE_CATEGORIES,
  CANDIDATE_DOSSIER_META,
  CANDIDATE_REGIONS,
  MADE_IN_SERBIA_CANDIDATE_DOSSIER,
  formatCandidateReviewSheet,
  validateCandidateDossier,
} from '../data/madeInSerbiaCandidateDossier';
import { DEFAULT_MADE_IN_SERBIA_PRODUCERS } from '../data/madeInSerbiaProducers';
import { canPreviewUnpublishedCollection } from '../lib/editorialCollectionPilot';

let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('contains exactly 18 associates with 1 per category across all 6 canonical regions', () => {
  const result = validateCandidateDossier(MADE_IN_SERBIA_CANDIDATE_DOSSIER);
  assert.equal(result.totalCount, 18);
  assert.deepEqual(result.missingSlots, []);
  assert.equal(result.valid, true);
  assert.equal(CANDIDATE_REGIONS.length, 6);
  assert.equal(CANDIDATE_CATEGORIES.length, 3);
});

test('enforces kilim exclusivity strictly to South Serbia / Craft (Zadruga Damsko srce Pirot)', () => {
  const result = validateCandidateDossier(MADE_IN_SERBIA_CANDIDATE_DOSSIER);
  assert.deepEqual(result.kilimViolations, []);
  const kilimItem = MADE_IN_SERBIA_CANDIDATE_DOSSIER.find(
    (item) => item.productSlug === 'mis-pirot-kilim'
  );
  assert.ok(kilimItem, 'mis-pirot-kilim must exist');
  assert.equal(kilimItem.originRegionId, 'south_serbia');
  assert.equal(kilimItem.category, 'craft');
  assert.equal(kilimItem.associate.legalOrBrandName, 'Zadruga Damsko srce Pirot');
  assert.equal(
    kilimItem.associate.belgradeSalesOrViewingPartner.name,
    'Kilim Arts&Crafts doo Beograd'
  );
});

test('enforces Principle 30 (unpublished) and Principle 40 (no unauthorized media)', () => {
  assert.equal(CANDIDATE_DOSSIER_META.isPublished, false);
  for (const item of MADE_IN_SERBIA_CANDIDATE_DOSSIER) {
    assert.equal(item.publicationStatus, 'draft_review_only');
    assert.equal(item.heroImageStatus, 'pending_partner_approval');
  }
});

test('preserves public baseline Made in Serbia catalog completely untouched', () => {
  assert.equal(DEFAULT_MADE_IN_SERBIA_PRODUCERS.length, 5);
  for (const pub of DEFAULT_MADE_IN_SERBIA_PRODUCERS) {
    assert.equal(pub.makerVerified, false);
  }
});

test('formats clean SR and EN partner review sheets with photo approval notice and no call pitch', () => {
  const kilim = MADE_IN_SERBIA_CANDIDATE_DOSSIER.find(
    (item) => item.productSlug === 'mis-pirot-kilim'
  )!;
  const srSheet = formatCandidateReviewSheet(kilim, 'sr');
  const enSheet = formatCandidateReviewSheet(kilim, 'en');

  assert.match(srSheet, /Zadruga Damsko srce Pirot/);
  assert.match(srSheet, /Kilim Arts&Crafts doo Beograd/);
  assert.match(srSheet, /fotografije/i);
  assert.doesNotMatch(srSheet, /video poziv|telefonom.*razgovar/i);

  assert.match(enSheet, /UNPUBLISHED DRAFT FOR YOUR REVIEW/);
  assert.match(enSheet, /Approved photos/i);
  assert.doesNotMatch(enSheet, /video call|phone call/i);
});

test('blocks unpublished candidate preview for signed-out visitors in production builds', () => {
  assert.equal(
    canPreviewUnpublishedCollection({
      isDevBuild: false,
      isAdmin: false,
      hasAuthorizedStudioSession: false,
      hasPreviewParam: true,
    }),
    false
  );
  assert.equal(
    canPreviewUnpublishedCollection({
      isDevBuild: true,
      isAdmin: false,
      hasAuthorizedStudioSession: false,
      hasPreviewParam: true,
    }),
    true
  );
  assert.equal(
    canPreviewUnpublishedCollection({
      isDevBuild: false,
      isAdmin: true,
      hasAuthorizedStudioSession: true,
      hasPreviewParam: true,
    }),
    true
  );
});

console.log(`\nALL ${passed} MADE IN SERBIA CANDIDATE DOSSIER TESTS PASSED.`);
