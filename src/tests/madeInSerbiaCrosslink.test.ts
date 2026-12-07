/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_MADE_IN_SERBIA_PRODUCERS } from '../data/madeInSerbiaProducers';
import {
  getMadeInSerbiaCopy,
  inferRecommendationMadeInSerbiaRegion,
  resolveRecommendationMadeInSerbiaLinks,
  type MadeInSerbiaLang,
  type MadeInSerbiaProducer,
} from '../lib/madeInSerbiaConfig';

const ROOT = process.cwd();
const readRepoFile = (relPath: string): string =>
  fs.readFileSync(path.join(ROOT, relPath), 'utf8');

function runCrosslinkTests() {
  // 1. Tier 1 Curated Links across all 5 baseline products
  const curatedChecks: Array<{ id: string; title: string; location: string; expectedSlug: string }> = [
    { id: '21', title: 'Fruška Gora', location: 'Fruška Gora National Park', expectedSlug: 'mis-karlovci-bermet' },
    { id: '8', title: 'Zlakusa Pottery Village', location: 'Zlakusa, Užice', expectedSlug: 'mis-mackat-prsuta' },
    { id: '55', title: 'Wine Routes of Šumadija', location: 'Central Serbia', expectedSlug: 'mis-sumadija-rakia' },
    { id: '59', title: 'Gostuša (The Stone Village)', location: 'Stara Planina Region', expectedSlug: 'mis-pirot-kilim' },
    { id: '19', title: 'Golubac Fortress', location: 'Golubac', expectedSlug: 'mis-homolje-honey' },
  ];

  for (const chk of curatedChecks) {
    const res = resolveRecommendationMadeInSerbiaLinks(chk, DEFAULT_MADE_IN_SERBIA_PRODUCERS);
    assert.equal(res.tier, 'curated', `Expected Tier 1 curated link for #${chk.id}`);
    assert.ok(
      res.producers.some((p) => p.id === chk.expectedSlug),
      `Expected ${chk.expectedSlug} linked to #${chk.id}`
    );
    assert.ok(res.producers.length <= 2, 'Tier 1 curated links must stay capped at max 2');
  }

  // Multi-linked destination (#10 Rakia Bar Belgrade -> bermet + rakia) stays capped at <= 2
  const rakiaBar = resolveRecommendationMadeInSerbiaLinks(
    { id: '10', title: 'Rakia Bar Belgrade', location: 'Belgrade City Center' },
    DEFAULT_MADE_IN_SERBIA_PRODUCERS,
    { maxCurated: 2 }
  );
  assert.equal(rakiaBar.tier, 'curated');
  assert.equal(rakiaBar.producers.length, 2);

  // 2. Tier 2 Regional Signature Fallback (capped at 1) for unlinked regional destinations
  const regionalChecks: Array<{ id: string; title: string; location: string; expectedSlug: string }> = [
    { id: '34', title: 'Subotica & Palić', location: 'Northern Vojvodina', expectedSlug: 'mis-karlovci-bermet' },
    { id: '50', title: 'Divčibare Air Spa', location: 'Western Serbia', expectedSlug: 'mis-mackat-prsuta' },
    { id: 'F1-06', title: 'Stolovi Wild Horse Ridge Trail', location: 'Kraljevo / Stolovi Mountain', expectedSlug: 'mis-sumadija-rakia' },
    { id: '57', title: 'Kopaonik Mountain Resort', location: 'Southern Serbia', expectedSlug: 'mis-pirot-kilim' },
    { id: '17', title: 'Viminacium Archaeological Park', location: 'Kostolac, Požarevac', expectedSlug: 'mis-homolje-honey' },
  ];

  for (const chk of regionalChecks) {
    const res = resolveRecommendationMadeInSerbiaLinks(chk, DEFAULT_MADE_IN_SERBIA_PRODUCERS);
    assert.equal(res.tier, 'regional', `Expected Tier 2 regional fallback for unlinked #${chk.id}`);
    assert.equal(res.producers.length, 1, `Tier 2 must return at most 1 product for #${chk.id}`);
    assert.equal(res.producers[0].id, chk.expectedSlug);
  }

  // 3. Safety Guardrails: Out-of-Serbia, multi-region, Belgrade unlinked, and non-signature/draft entries
  assert.equal(
    inferRecommendationMadeInSerbiaRegion({
      id: '77',
      title: 'Durmitor Mountain & Black Lake Extension',
      location: 'Northern Montenegro',
    }),
    null,
    'Out-of-Serbia Montenegro extension must NEVER match a Serbian regional craft'
  );
  assert.equal(
    resolveRecommendationMadeInSerbiaLinks(
      { id: '94', title: 'Serbian Thermal Spa Grand Tour', location: 'Multi-region Serbia' },
      DEFAULT_MADE_IN_SERBIA_PRODUCERS
    ).producers.length,
    0,
    'Multi-region entries must not guess a single regional craft'
  );
  assert.equal(
    resolveRecommendationMadeInSerbiaLinks(
      { id: '7', title: 'Nikola Tesla Museum', location: 'Belgrade, Vračar' },
      DEFAULT_MADE_IN_SERBIA_PRODUCERS
    ).producers.length,
    0,
    'Unlinked Belgrade destinations must not surface non-Belgrade regional crafts'
  );

  const nonSigOnly: MadeInSerbiaProducer[] = DEFAULT_MADE_IN_SERBIA_PRODUCERS.map((p) => ({
    ...p,
    regionalSignature: false,
  }));
  assert.equal(
    resolveRecommendationMadeInSerbiaLinks(
      { id: '34', title: 'Subotica & Palić', location: 'Northern Vojvodina' },
      nonSigOnly
    ).producers.length,
    0,
    'Products with regionalSignature=false must NEVER surface in Tier 2 fallback'
  );

  const draftOnly: MadeInSerbiaProducer[] = DEFAULT_MADE_IN_SERBIA_PRODUCERS.map((p) => ({
    ...p,
    publicationStatus: 'draft',
  }));
  assert.equal(
    resolveRecommendationMadeInSerbiaLinks(
      { id: '6', title: 'Sremski Karlovci', location: 'Near Novi Sad' },
      draftOnly
    ).producers.length,
    0,
    'Draft products must NEVER appear on Explore recommendation pages'
  );

  // 4. All 6 Languages have Tier 2 take-home copy
  const langs: MadeInSerbiaLang[] = ['en', 'sr', 'es', 'de', 'ru', 'zh'];
  for (const lang of langs) {
    const copy = getMadeInSerbiaCopy(lang);
    assert.ok(copy.regionalTakeHomeHeading.length > 0, `Missing regionalTakeHomeHeading for ${lang}`);
    assert.ok(copy.regionalTakeHomeSubtitle.length > 0, `Missing regionalTakeHomeSubtitle for ${lang}`);
  }

  // 5. Static SQL & Edge Function Contract Verification
  const migrationSql = readRepoFile(
    'supabase/migrations/20261207045000_made_in_serbia_crosslinking_and_regional_signatures.sql'
  );
  assert.ok(
    migrationSql.includes('ADD COLUMN IF NOT EXISTS regional_signature BOOLEAN NOT NULL DEFAULT FALSE') &&
      migrationSql.includes('ON CONFLICT (product_id, recommendation_id) DO NOTHING'),
    'Crosslink migration must default regional_signature to FALSE and insert links idempotently'
  );

  const publicFnSrc = readRepoFile('supabase/functions/made_in_serbia_public/index.ts');
  assert.ok(
    publicFnSrc.includes('regional_signature') && publicFnSrc.includes('regionalSignature: Boolean(row.regional_signature)'),
    'made_in_serbia_public must project regionalSignature'
  );

  const partnerResSrc = readRepoFile('supabase/functions/partner_resolution/index.ts');
  assert.ok(
    partnerResSrc.includes('/studio/made-in-serbia/product-links') &&
      partnerResSrc.includes('available_recommendations') &&
      partnerResSrc.includes('product_links'),
    'partner_resolution must expose Studio Supabase product-links read & write routes'
  );

  console.log('ALL MADE IN SERBIA CROSS-LINKING TESTS PASSED (5/5 SUITES)');
}

runCrosslinkTests();
