/**
 * Phase 2 Supabase SSOT & Main-Bundle Decoupling Verification Suite
 *
 * Verifies:
 * 1. Lightweight CANONICAL_PRIMARY_MEDIA_MAP covers 100% of canonical Serbia recommendations (Principle 40).
 * 2. getTruthCurationForRecommendation() prioritizes Supabase `item.truthCuration` overrides over static fallback.
 * 3. Core runtime loaders & App.tsx have ZERO eager top-level imports of heavy static datasets
 *    (serbia recommendations, draft_expansion, editorialCollections, antiAdviceEngine).
 * 4. All 3 Phase 2 SQL migrations exist, are non-empty, and contain additive idempotent DDL/DML for
 *    metadata, truth_curation, and all 5 non-English languages (sr, zh, de, ru, es).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia/index';
import { CANONICAL_PRIMARY_MEDIA_MAP } from '../data/canonicalPrimaryMediaMap';
import { getApprovedPrimaryMedia } from '../lib/recommendationMediaService';
import { getTruthCurationForRecommendation } from '../lib/antiAdviceEngine';
import { shouldHydrateFromStaticFallback } from '../lib/recommendationsLoader';
import type { SupabaseRecommendationRow } from '../lib/recommendationsLoader';
import type { Recommendation } from '../types';

const ROOT = process.cwd();

async function runTests() {
  let passed = 0;

  // Test 1: Canonical Primary Media Map parity with INITIAL_RECOMMENDATIONS
  const canonicalWithImage = INITIAL_RECOMMENDATIONS.filter((r) => Boolean(r.id && r.image));
  assert.equal(
    Object.keys(CANONICAL_PRIMARY_MEDIA_MAP).length,
    canonicalWithImage.length,
    `Expected CANONICAL_PRIMARY_MEDIA_MAP to have ${canonicalWithImage.length} entries`
  );
  for (const rec of canonicalWithImage) {
    assert.equal(
      CANONICAL_PRIMARY_MEDIA_MAP[rec.id],
      rec.image,
      `Media mismatch for recommendation ${rec.id}`
    );
    assert.equal(
      getApprovedPrimaryMedia(rec.id),
      rec.image,
      `getApprovedPrimaryMedia(${rec.id}) must preserve Principle 40 approved image`
    );
  }
  console.log(`PASS [1]: CANONICAL_PRIMARY_MEDIA_MAP matches all ${canonicalWithImage.length} canonical Serbia images`);
  passed++;

  // Test 2: antiAdviceEngine prefers Supabase item.truthCuration over static fallback
  const customSupabaseTruthRec = {
    id: '1',
    title: 'Kalemegdan Fortress',
    category: 'History',
    shortDescription: 'Historic fortress',
    longDescription: 'Historic fortress',
    image: CANONICAL_PRIMARY_MEDIA_MAP['1'],
    duration: '2 hours',
    travelTime: '15 min',
    travelTimeMinutes: 15,
    location: 'Belgrade',
    estimatedCost: 'Free',
    preferredTransport: 'Walk',
    coordinateX: -1,
    coordinateY: 1,
    truthCuration: {
      desiredOutcome: { en: 'Supabase SSOT desired outcome override' },
      whyItsWorthYourTime: { en: 'Supabase SSOT worth-your-time override' },
      whyRecommended: { en: 'Supabase SSOT whyRecommended override' },
      whatMakesItSpecial: { en: 'Supabase SSOT special override' },
      coreValue: { en: 'Supabase SSOT core value' },
      idealFor: { en: 'Supabase SSOT ideal traveler' },
      notIdealFor: { en: 'Supabase SSOT not ideal' },
      unlearn: { en: ['Supabase unlearn point'] },
      worthKnowing: { en: ['Supabase worth knowing point'] },
    },
  } as Recommendation;

  const truthResult = getTruthCurationForRecommendation(customSupabaseTruthRec, 'en');
  assert.equal(truthResult.desiredOutcome, 'Supabase SSOT desired outcome override');
  assert.equal(truthResult.whyItsWorthYourTime, 'Supabase SSOT worth-your-time override');
  assert.equal(truthResult.whyRecommended, 'Supabase SSOT whyRecommended override');
  assert.deepEqual(truthResult.unlearn, ['Supabase unlearn point']);
  console.log('PASS [2]: antiAdviceEngine prioritizes Supabase item.truthCuration over static table');
  passed++;

  // Test 3: Core entry & loader modules have NO eager top-level imports of heavy static datasets
  const guardedFiles = [
    'src/App.tsx',
    'src/lib/recommendationMediaService.ts',
    'src/lib/recommendationsLoader.ts',
    'src/lib/destinationPackageManager.ts',
    'src/lib/editorialCollectionsLoader.ts',
    'src/components/PlanCard.tsx',
    'src/components/ProfileScreen.tsx',
  ];

  const forbiddenStaticImportPatterns = [
    /^import\s+.*from\s+['"][^'"]*data\/recommendations\/serbia/m,
    /^import\s+.*from\s+['"][^'"]*draft_expansion/m,
    /^import\s+.*from\s+['"][^'"]*data\/editorialCollections['"]/m,
    /^import\s+.*from\s+['"][^'"]*\/constants['"]/m,
    /^import\s+.*from\s+['"][^'"]*antiAdviceEngine['"]/m,
  ];

  for (const relPath of guardedFiles) {
    const content = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    for (const pattern of forbiddenStaticImportPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden eager static dataset import matching ${pattern} found in ${relPath}`
      );
    }
  }
  console.log(`PASS [3]: Verified zero eager static dataset imports across ${guardedFiles.length} core visitor-path files`);
  passed++;

  // Test 4: Phase 2 SQL migrations exist and contain valid idempotent statements
  const sql2a = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261205100000_phase2a_recommendations_ssot_schema_metadata_truth.sql'),
    'utf8'
  );
  const sql2b = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261205100100_phase2b_recommendations_translations_sr_zh.sql'),
    'utf8'
  );
  const sql2c = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261205100200_phase2c_recommendations_translations_de_ru_es.sql'),
    'utf8'
  );

  assert.match(sql2a, /ALTER TABLE public\.recommendations/);
  assert.match(sql2a, /ADD COLUMN IF NOT EXISTS metadata JSONB/);
  assert.match(sql2a, /ADD COLUMN IF NOT EXISTS translations JSONB/);
  assert.match(sql2a, /ADD COLUMN IF NOT EXISTS truth_curation JSONB/);
  assert.match(sql2a, /UPDATE public\.recommendations AS r/);
  assert.match(sql2b, /"sr":\{/);
  assert.match(sql2b, /"zh":\{/);
  assert.match(sql2c, /"de":\{/);
  assert.match(sql2c, /"ru":\{/);
  assert.match(sql2c, /"es":\{/);
  console.log('PASS [4]: All 3 Phase 2 additive SQL migrations validated (metadata, truth_curation, sr/zh/de/ru/es)');
  passed++;

  // Test 5: Live-hydrated Supabase rows (e.g. 190/192 metadata, 191/192 translations) do NOT trigger static chunk download
  const canonicalIds = Object.keys(CANONICAL_PRIMARY_MEDIA_MAP);
  const migratedRows: SupabaseRecommendationRow[] = canonicalIds.map((id, idx) => ({
    id: `uuid-${idx}`,
    source_id: id,
    title_en: `Item ${id}`,
    metadata: idx < 190 ? { badge: 'Authentic' } : {},
    translations: idx < 191 ? { sr: { title: `Stavka ${id}` } } : {},
  }));
  assert.equal(
    shouldHydrateFromStaticFallback(migratedRows),
    false,
    'Live Supabase rows with 190/192 metadata and 191/192 translations must NOT trigger 512 KB static chunk hydration'
  );

  const unmigratedRows: SupabaseRecommendationRow[] = canonicalIds.slice(0, 10).map((id, idx) => ({
    id: `uuid-${idx}`,
    source_id: id,
    title_en: `Item ${id}`,
    metadata: {},
    translations: {},
  }));
  assert.equal(
    shouldHydrateFromStaticFallback(unmigratedRows),
    true,
    'Unmigrated Supabase rows (0% metadata/translations) must still gracefully hydrate from static fallback'
  );
  console.log('PASS [5]: shouldHydrateFromStaticFallback skips 512 KB static chunk on live migrated Supabase rows');
  passed++;

  console.log(`\nALL ${passed}/5 PHASE 2 SUPABASE SSOT TESTS PASSED.`);
}

runTests().catch((err) => {
  console.error('PHASE 2 TEST FAILED:', err);
  process.exit(1);
});
