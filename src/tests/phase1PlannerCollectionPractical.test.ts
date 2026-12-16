/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatCopyableItinerary,
  getLocalizedKnowBeforeYouGoBullets,
  getLocalizedPreviewCopy,
  getLocalizedWeatherForecast,
  getPdfEnglishFallbackDisclosure,
  resolveLocalizedPlanField,
} from '../lib/plannerLocalization';
import {
  getDetailsScreenUiLabels,
  parseInsiderInsightWithPracticalNotes,
} from '../lib/practicalNotes';
import {
  BELGRADE_PILOT_COLLECTION_ID,
  buildPlainCollectionQrUrl,
  canPreviewUnpublishedCollection,
  resolvePublicCollectionById,
} from '../lib/editorialCollectionPilot';
import {
  getLocalizedCollectionIntroduction,
  getLocalizedCollectionSubtitle,
  getLocalizedCollectionTitle,
  getRecommendationsForCollection,
} from '../lib/editorialCollectionService';
import { INITIAL_EDITORIAL_COLLECTIONS } from '../data/editorialCollections';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import { getLocalizedValue } from '../lib/utils';

const SIX_LANGUAGES = ['en', 'sr', 'de', 'es', 'ru', 'zh'] as const;

function runTests() {
  console.log('--- PHASE 1 PLANNER, PRACTICAL DETAILS & BELGRADE COLLECTION TEST SUITE ---');

  // 1. Native Cyrillic RU & Simplified Chinese ZH preview labels + zero ASCII Russian
  const ru = getLocalizedPreviewCopy('ru');
  assert.match(ru.title, /[А-Яа-яЁё]/, 'RU title must use native Cyrillic');
  assert.match(ru.insiderTipTitle, /[А-Яа-яЁё]/, 'RU insider tip heading must use native Cyrillic');
  assert.equal(ru.months[5], 'ИЮНЬ');
  assert.ok(!ru.title.includes('PLAN POEZDKI'), 'RU title must not use ASCII transliteration');

  const zh = getLocalizedPreviewCopy('zh');
  assert.match(zh.title, /[\u4e00-\u9fff]/, 'ZH title must use Simplified Chinese');
  assert.match(zh.insiderTipTitle, /[\u4e00-\u9fff]/, 'ZH insider tip heading must use Simplified Chinese');
  assert.equal(zh.months[5], '6月');
  assert.equal(zh.labelCalm, '静谧');

  for (const lang of SIX_LANGUAGES) {
    const wx = getLocalizedWeatherForecast(6, lang);
    assert.ok(wx.tempRange.length > 3, `Weather tempRange missing for ${lang}`);
    assert.ok(wx.advise.length > 10, `Weather advise missing for ${lang}`);
    const bullets = getLocalizedKnowBeforeYouGoBullets({ category: 'History', location: 'Belgrade' }, lang);
    assert.ok(bullets.length >= 2, `Know-before-you-go bullets missing for ${lang}`);
  }
  console.log('✅ PASS: Native 6-language HTML preview labels, weather, and tips verified.');

  // 2. Translation precedence across de, es, ru, zh over legacy English columns
  const item = {
    id: 'test-1',
    category: 'History',
    insiderTipEn: 'English legacy tip',
    insiderTip: 'English top-level tip',
    bestTimeToVisitEn: 'English morning',
    bestTimeToVisit: 'English top-level morning',
    translations: {
      de: { insiderTip: 'Deutscher Insider-Tipp', bestTimeToVisit: 'Vormittags' },
      es: { insiderTip: 'Consejo en español', bestTimeToVisit: 'Por la mañana' },
      ru: { insiderTip: 'Совет на русском языке', bestTimeToVisit: 'Утром' },
      zh: { insiderTip: '中文行家建议', bestTimeToVisit: '上午最佳' },
    },
  };

  assert.equal(resolveLocalizedPlanField(item, 'insiderTip', 'de'), 'Deutscher Insider-Tipp');
  assert.equal(resolveLocalizedPlanField(item, 'bestTimeToVisit', 'de'), 'Vormittags');
  assert.equal(resolveLocalizedPlanField(item, 'insiderTip', 'es'), 'Consejo en español');
  assert.equal(resolveLocalizedPlanField(item, 'insiderTip', 'ru'), 'Совет на русском языке');
  assert.equal(resolveLocalizedPlanField(item, 'bestTimeToVisit', 'ru'), 'Утром');
  assert.equal(resolveLocalizedPlanField(item, 'insiderTip', 'zh'), '中文行家建议');
  assert.equal(resolveLocalizedPlanField(item, 'bestTimeToVisit', 'zh'), '上午最佳');
  console.log('✅ PASS: Translation precedence over legacy English columns verified.');

  // 3. RU/ZH English PDF disclosure covering both Download PDF and mobile Share PDF
  assert.equal(getPdfEnglishFallbackDisclosure('en'), null);
  assert.equal(getPdfEnglishFallbackDisclosure('sr'), null);
  assert.equal(getPdfEnglishFallbackDisclosure('de'), null);
  assert.equal(getPdfEnglishFallbackDisclosure('es'), null);

  const ruDisclosure = getPdfEnglishFallbackDisclosure('ru');
  assert.ok(ruDisclosure, 'RU disclosure must exist');
  assert.ok(ruDisclosure.body.includes('Скачать PDF'));
  assert.ok(ruDisclosure.body.includes('Поделиться PDF'));

  const zhDisclosure = getPdfEnglishFallbackDisclosure('zh');
  assert.ok(zhDisclosure, 'ZH disclosure must exist');
  assert.ok(zhDisclosure.body.includes('下载 PDF'));
  assert.ok(zhDisclosure.body.includes('分享 PDF'));
  console.log('✅ PASS: RU/ZH English PDF fallback disclosures verified for both PDF actions.');

  // 4. Copy Itinerary across all 6 languages + Principle 41 contact exclusion
  const stops = [
    {
      id: '54',
      title: 'Temple of Saint Sava',
      location: 'Vračar, Belgrade',
      duration: '1 - 3 hours',
      scheduledDate: '2027-06-15',
      scheduledTime: '14:00',
      coordinates: { lat: 44.7981, lng: 20.4685 },
      partnerPhone: '+381601234567',
      partnerEmail: 'secret-partner@example.com',
      visitorNote: 'Private passport note',
    },
  ];

  for (const lang of SIX_LANGUAGES) {
    const output = formatCopyableItinerary(stops, lang);
    assert.ok(output.includes('14:00'), `Time missing in Copy Itinerary for ${lang}`);
    assert.ok(
      output.includes('https://www.google.com/maps/search/?api=1&query=44.798100,20.468500'),
      `Public map link missing for ${lang}`
    );
    assert.ok(!output.includes('+381601234567'), 'Partner phone must never leak');
    assert.ok(!output.includes('secret-partner@example.com'), 'Partner email must never leak');
    assert.ok(!output.includes('Private passport note'), 'Visitor private note must never leak');
  }
  assert.ok(formatCopyableItinerary(stops, 'ru').includes('IDEMO SERBIA — Маршрут'));
  assert.ok(formatCopyableItinerary(stops, 'zh').includes('IDEMO SERBIA — 行程安排'));
  console.log('✅ PASS: Copy Itinerary formatting and Principle 41 contact exclusion verified.');

  // 5. Verified date-stamped practical notes separation + hardcoded Accessibility tile removed
  const rawInsight =
    'Arrive early for calm morning light.\n[VERIFIED_PRACTICAL:2026-12-07] Step-free ramp on north side; seating along courtyard.';
  const parsed = parseInsiderInsightWithPracticalNotes(rawInsight);
  assert.equal(parsed.editorialTip, 'Arrive early for calm morning light.');
  assert.deepEqual(parsed.practicalNotes, {
    verifiedDate: '2026-12-07',
    details: 'Step-free ramp on north side; seating along courtyard.',
  });

  const editorialOnly = parseInsiderInsightWithPracticalNotes('Ask the curator about evening lighting.');
  assert.equal(editorialOnly.editorialTip, 'Ask the curator about evening lighting.');
  assert.equal(editorialOnly.practicalNotes, null);

  const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(!appSource.includes("isRugged ? (isSr ? 'Težak teren'"), 'Hardcoded Accessibility tile must be removed');
  assert.ok(
    !appSource.includes("label: isSr ? 'Pristup' : isZh ? '无障碍通行' : 'Accessibility'"),
    'Hardcoded Accessibility Quick Fact label must be removed'
  );
  assert.ok(!appSource.includes('const handleSharePDF ='), 'Dead bare-URL handleSharePDF should be removed');
  for (const lang of SIX_LANGUAGES) {
    const labels = getDetailsScreenUiLabels(lang);
    assert.ok(labels.verifiedPracticalHeading.length > 2);
    assert.ok(labels.quickFacts.duration.length > 2);
  }
  console.log('✅ PASS: Verified practical notes parser & hardcoded Accessibility tile removal verified.');

  // 6. Belgrade pilot Editorial Collection viewer gate & 6-language guest flow
  // 6a. Production build + signed-out visitor WITHOUT &preview=true -> BLOCKED
  const prodSignedOutNoParam = canPreviewUnpublishedCollection({
    isDevBuild: false,
    isAdmin: false,
    hasAuthorizedStudioSession: false,
    hasPreviewParam: false,
  });
  assert.equal(prodSignedOutNoParam, false, 'Production signed-out visitor without preview param must be blocked');
  const publicRes = resolvePublicCollectionById(
    BELGRADE_PILOT_COLLECTION_ID,
    INITIAL_EDITORIAL_COLLECTIONS,
    prodSignedOutNoParam
  );
  assert.equal(publicRes.collection, null, 'Unpublished pilot must not open publicly');
  assert.equal(publicRes.blockedAsUnpublished, true, 'Public attempt must report blockedAsUnpublished');

  // 6b. Production build + signed-out visitor WITH &preview=true -> STILL BLOCKED
  const prodSignedOutWithParam = canPreviewUnpublishedCollection({
    isDevBuild: false,
    isAdmin: false,
    hasAuthorizedStudioSession: false,
    hasPreviewParam: true,
  });
  assert.equal(
    prodSignedOutWithParam,
    false,
    'Production signed-out visitor with &preview=true must NOT expose unpublished draft'
  );
  const prodQuerySpoofRes = resolvePublicCollectionById(
    BELGRADE_PILOT_COLLECTION_ID,
    INITIAL_EDITORIAL_COLLECTIONS,
    prodSignedOutWithParam
  );
  assert.equal(prodQuerySpoofRes.collection, null, 'Production &preview=true spoof must stay blocked');
  assert.equal(prodQuerySpoofRes.blockedAsUnpublished, true);

  // 6c. Production build + authorized Studio session + &preview=true -> ALLOWED
  const prodStudioAuthed = canPreviewUnpublishedCollection({
    isDevBuild: false,
    isAdmin: false,
    hasAuthorizedStudioSession: true,
    hasPreviewParam: true,
  });
  assert.equal(prodStudioAuthed, true, 'Authorized Studio session in production must be allowed to preview');

  // 6d. Development build + &preview=true -> ALLOWED
  const devWithParam = canPreviewUnpublishedCollection({
    isDevBuild: true,
    isAdmin: false,
    hasAuthorizedStudioSession: false,
    hasPreviewParam: true,
  });
  assert.equal(devWithParam, true, 'Development build with &preview=true must be allowed to preview');

  const previewRes = resolvePublicCollectionById(
    BELGRADE_PILOT_COLLECTION_ID,
    INITIAL_EDITORIAL_COLLECTIONS,
    prodStudioAuthed
  );
  assert.equal(previewRes.blockedAsUnpublished, false);
  assert.ok(previewRes.collection, 'Preview mode must resolve candidate pilot collection');
  assert.equal(previewRes.collection.isPublished, false, 'Candidate pilot must remain unpublished');

  const resolvedStops = getRecommendationsForCollection(previewRes.collection, INITIAL_RECOMMENDATIONS);
  assert.deepEqual(
    resolvedStops.map((s) => s.id),
    ['54', '7', '10'],
    'Candidate stops must remain St. Sava (54) -> Tesla Museum (7) -> Rakia Bar (10)'
  );

  const distinctCollectionTitles = new Set<string>();
  for (const lang of SIX_LANGUAGES) {
    const title = getLocalizedCollectionTitle(previewRes.collection, lang);
    const subtitle = getLocalizedCollectionSubtitle(previewRes.collection, lang);
    const intro = getLocalizedCollectionIntroduction(previewRes.collection, lang);
    assert.ok(title.length > 4, `Collection title missing for ${lang}`);
    assert.ok(subtitle.length > 4, `Collection subtitle missing for ${lang}`);
    assert.ok(intro.length > 10, `Collection intro missing for ${lang}`);
    distinctCollectionTitles.add(title);

    for (const stop of resolvedStops) {
      const stopTitle = getLocalizedValue(stop, 'title', lang);
      assert.ok(stopTitle.length > 2, `Stop ${stop.id} title missing for ${lang}`);
    }
  }
  assert.equal(distinctCollectionTitles.size, 6, 'All 6 languages must resolve distinct collection titles');

  const qrUrl = buildPlainCollectionQrUrl(
    'https://idemo-tgr-68224939457.europe-west2.run.app/',
    BELGRADE_PILOT_COLLECTION_ID
  );
  assert.equal(qrUrl, 'https://idemo-tgr-68224939457.europe-west2.run.app/?collection=EC-BELGRADE-4H');
  assert.ok(!qrUrl.includes('src='), 'Plain QR URL must not include hotel attribution');
  console.log('✅ PASS: Belgrade pilot collection viewer, 6-language guest flow, and plain QR URL verified.');
  console.log('--- ALL PHASE 1 TESTS PASSED ---');
}

runTests();
