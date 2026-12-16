/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SIGNATURE_COLLECTION_FEATURED_IDS,
  selectFeaturedSignatureCollections,
} from '../components/ExploreSignatureCollectionsSection';
import {
  getOfficialResourcesForCollection,
  VERIFIED_COLLECTION_OFFICIAL_RESOURCES,
} from '../components/EditorialCollectionViewer';
import {
  persistCachedEditorialCollections,
  readCachedEditorialCollections,
  getCountryCollectionsCacheKey,
} from '../lib/editorialCollectionsLoader';
import { safeStorage } from '../lib/safeStorage';
import type { EditorialCollection } from '../types';

const ROOT = process.cwd();
const APP_SRC = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
const PLAN_CARD_SRC = fs.readFileSync(path.join(ROOT, 'src/components/PlanCard.tsx'), 'utf8');
const VIEWER_SRC = fs.readFileSync(path.join(ROOT, 'src/components/EditorialCollectionViewer.tsx'), 'utf8');
const EXPLORE_COLLECTIONS_SRC = fs.readFileSync(
  path.join(ROOT, 'src/components/ExploreSignatureCollectionsSection.tsx'),
  'utf8'
);
const DRAFTS_SQL = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261216010000_stage2_fishing_hunting_draft_recommendations.sql'),
  'utf8'
);
const DRAFTS_ROLLBACK_SQL = fs.readFileSync(
  path.join(
    ROOT,
    'supabase/migrations/rollbacks/20261216010000_stage2_fishing_hunting_draft_recommendations_rollback.sql'
  ),
  'utf8'
);
const WEBSITES_SQL = fs.readFileSync(
  path.join(ROOT, 'supabase/migrations/20261216020000_stage2_official_websites_ec009_ec010_stops.sql'),
  'utf8'
);
const WEBSITES_ROLLBACK_SQL = fs.readFileSync(
  path.join(
    ROOT,
    'supabase/migrations/rollbacks/20261216020000_stage2_official_websites_ec009_ec010_stops_rollback.sql'
  ),
  'utf8'
);

const SEVEN_LANGS = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;

function makeCollection(id: string, overrides: Partial<EditorialCollection> = {}): EditorialCollection {
  return {
    id,
    countryCode: 'RS',
    slug: id.toLowerCase(),
    titleEn: `Collection ${id}`,
    subtitleEn: `Subtitle ${id}`,
    introductionEn: `Intro ${id}`,
    heroImage: '/src/assets/images/gradac_river_canyon.jpg',
    category: 'Nature & Trails',
    recommendationIds: ['108', '76'],
    isPublished: true,
    sortOrder: Number(id.replace(/\D+/g, '')) * 10,
    ...overrides,
  };
}

test('1. Universal Concierge eliminates every legacy simulated progress/confirmation path', () => {
  const forbiddenTokens = [
    'submissionProgress',
    'showConcierge',
    'conciergeStep',
    'pendingConciergeAutoOpen',
    'Initializing premium proxy secure brokering',
    'designated Belgrade VIP hotline',
  ];
  for (const token of forbiddenTokens) {
    assert.ok(!APP_SRC.includes(token), `App.tsx must not contain legacy token: ${token}`);
    assert.ok(!PLAN_CARD_SRC.includes(token), `PlanCard.tsx must not contain legacy token: ${token}`);
  }
});

test('2. Editorial Collections and Details open unified real server-backed PlanCard sheet directly without extra Planner step', () => {
  assert.ok(APP_SRC.includes('data-testid="direct-concierge-sheet"'));
  assert.ok(APP_SRC.includes('onInquireRec={openDirectConciergeForRecommendation}'));
  assert.ok(APP_SRC.includes('data-testid="details-direct-concierge-btn"'));
  assert.ok(APP_SRC.includes('autoOpenInquiry={true}'));
  assert.ok(APP_SRC.includes('onSubmissionSuccess={(rec, effectiveDate) => {'));

  const successBlockIdx = PLAN_CARD_SRC.indexOf('if (res.success && res.referenceCode)');
  const callbackIdx = PLAN_CARD_SRC.indexOf('onSubmissionSuccess?.(item, effectiveDate)');
  assert.ok(successBlockIdx > -1, 'PlanCard must gate confirmation on authoritative server res.success && res.referenceCode');
  assert.ok(callbackIdx > successBlockIdx, 'PlanCard onSubmissionSuccess must execute only inside authoritative server success branch');
});

test('3. Organic Explore Signature Collections prioritizes EC-006..EC-010, excludes drafts, and auto-hides when empty', () => {
  const allTen = Array.from({ length: 10 }, (_, idx) =>
    makeCollection(`EC-${String(idx + 1).padStart(3, '0')}`)
  );
  allTen.push(makeCollection('EC-999', { isPublished: false }));

  const featured = selectFeaturedSignatureCollections(allTen);
  assert.deepEqual(
    featured.map((c) => c.id),
    [...SIGNATURE_COLLECTION_FEATURED_IDS]
  );
  assert.ok(featured.every((c) => c.isPublished === true));

  assert.deepEqual(selectFeaturedSignatureCollections([]), []);
  assert.deepEqual(
    selectFeaturedSignatureCollections([
      makeCollection('ME-001', { countryCode: 'ME', isPublished: false }),
    ]),
    []
  );

  assert.ok(APP_SRC.includes("currentScreen === 'explore'"));
  assert.ok(APP_SRC.includes('handleOpenCollectionFromExplore'));
  assert.ok(APP_SRC.includes('buildCanonicalCollectionPath'));
  assert.ok(EXPLORE_COLLECTIONS_SRC.includes('explore-view-all-collections-btn'));
  assert.ok(EXPLORE_COLLECTIONS_SRC.includes('explore-all-collections-modal'));
  for (const lang of SEVEN_LANGS) {
    assert.match(EXPLORE_COLLECTIONS_SRC, new RegExp(`\\b${lang}:\\s*\\{`));
  }
});

test('4. Eight fishing & hunting heritage drafts (WW-01..WW-04, FT-01..FT-04) are strictly unpublished drafts, 7-language, and zero-weapons', () => {
  for (const id of ['WW-01', 'WW-02', 'WW-03', 'WW-04', 'FT-01', 'FT-02', 'FT-03', 'FT-04']) {
    assert.ok(DRAFTS_SQL.includes(`'${id}'`), `Draft SQL missing ${id}`);
    assert.ok(DRAFTS_ROLLBACK_SQL.includes(`'${id}'`), `Rollback SQL missing ${id}`);
  }
  assert.ok(DRAFTS_SQL.includes('FALSE -- Strictly UNPUBLISHED DRAFT'));
  assert.ok(DRAFTS_SQL.includes('is_published = public.recommendations.is_published;'));
  assert.ok(DRAFTS_SQL.includes('REUSED_APPROVED_PLACEHOLDER_PENDING_HUMAN_PHOTO'));
  assert.ok(DRAFTS_ROLLBACK_SQL.includes('AND is_published = FALSE'));

  for (const lang of SEVEN_LANGS) {
    const occurrences = (DRAFTS_SQL.match(new RegExp(`"${lang}":\\s*\\{`, 'g')) || []).length;
    assert.ok(occurrences >= 8, `Expected >= 8 translations for ${lang}, found ${occurrences}`);
  }

  // Strip SQL single-line comments before testing actual visitor-facing SQL data payload for weapons terms
  const sqlDataPayload = DRAFTS_SQL.replace(/--.*$/gm, '');
  const forbiddenWeaponsRegex =
    /\b(firearm|firearms|rifle|rifles|shotgun|shotguns|ammunition|ammo|caliber|calibre|ballistic|ballistics|gunsmith|puška|puške|municija|vatreno oružje)\b/i;
  assert.doesNotMatch(sqlDataPayload, forbiddenWeaponsRegex);

  assert.ok(DRAFTS_SQL.includes('https://rekagradac.org'));
  assert.ok(DRAFTS_SQL.includes('https://www.vojvodinasume.rs'));
  assert.ok(DRAFTS_SQL.includes('https://www.srbijasume.rs'));
  assert.ok(WEBSITES_SQL.includes('https://rekagradac.org'));
  assert.ok(WEBSITES_SQL.includes('https://npdjerdap.rs'));
  assert.ok(WEBSITES_SQL.includes('https://nptara.rs'));
  assert.ok(WEBSITES_SQL.includes("COALESCE(NULLIF(trim(r.metadata->>'website'), ''), '') = ''"));
  assert.ok(WEBSITES_ROLLBACK_SQL.includes("r.metadata->>'website' = ol.official_url"));
});

test('5. Discreet Official Visitor Resources cover EC-009 and EC-010 in all 7 languages with regulatory caution', () => {
  const wwResources = getOfficialResourcesForCollection(makeCollection('EC-009', { slug: 'wild-waters' }));
  const ftResources = getOfficialResourcesForCollection(makeCollection('EC-010', { slug: 'forest-traditions' }));

  assert.deepEqual(
    wwResources.map((r) => r.url),
    [
      'https://rekagradac.org',
      'https://www.srbijasume.rs',
      'https://www.vodevojvodine.com',
      'https://npdjerdap.rs',
    ]
  );
  assert.deepEqual(
    ftResources.map((r) => r.url),
    [
      'https://www.vojvodinasume.rs',
      'https://www.srbijasume.rs',
      'https://lovackisavezsrbije.rs',
      'https://nptara.rs',
    ]
  );

  for (const list of Object.values(VERIFIED_COLLECTION_OFFICIAL_RESOURCES)) {
    for (const item of list) {
      for (const lang of SEVEN_LANGS) {
        assert.ok((item.scope[lang] || '').trim().length > 5);
      }
    }
  }

  assert.ok(VIEWER_SRC.includes('data-testid="collection-official-resources"'));
  assert.ok(VIEWER_SRC.includes('rel="noopener noreferrer"'));
  assert.ok(VIEWER_SRC.includes('officialResourcesCaution'));
});

test('6. Offline caching preserves all 10 published RS collections (EC-001..EC-010) while isolating countries and excluding drafts', () => {
  for (const cc of ['RS', 'ME', 'HR', 'HU']) {
    safeStorage.removeItem(getCountryCollectionsCacheKey(cc));
  }

  const tenPublished = Array.from({ length: 10 }, (_, idx) =>
    makeCollection(`EC-${String(idx + 1).padStart(3, '0')}`, { countryCode: 'RS', isPublished: true })
  );
  const draftCollection = makeCollection('EC-011', { countryCode: 'RS', isPublished: false });

  persistCachedEditorialCollections('RS', [...tenPublished, draftCollection]);

  const cachedRs = readCachedEditorialCollections('RS');
  assert.ok(cachedRs !== null);
  assert.deepEqual(
    cachedRs.map((c) => c.id),
    [
      'EC-001',
      'EC-002',
      'EC-003',
      'EC-004',
      'EC-005',
      'EC-006',
      'EC-007',
      'EC-008',
      'EC-009',
      'EC-010',
    ]
  );

  assert.equal(readCachedEditorialCollections('ME'), null);
  assert.equal(readCachedEditorialCollections('HR'), null);
  assert.equal(readCachedEditorialCollections('HU'), null);
});
