/**
 * Home Editorial Carousel Card Verification Suite
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  extractSingleEditorialSentence,
  formatHomeCategoryRegion,
  formatHomeDiscoveryAction,
} from '../components/HomeRecommendationCard';
import { mapMoodCoordinatesToGridPoint } from '../components/MiniMoodGrid';
import { UI_TRANSLATIONS, ensureUiTranslationLoaded } from '../data/translations/loader';

const ROOT = process.cwd();

async function runTests() {
  for (const lang of ['sr', 'es', 'de', 'ru', 'zh']) {
    await ensureUiTranslationLoaded(lang);
  }

  // 1. All 6 locales define home_discover_place, home_discover_short, and Home masthead/preferences/insider keys
  for (const lang of ['en', 'sr', 'es', 'de', 'ru', 'zh']) {
    const dict = UI_TRANSLATIONS[lang];
    assert.ok(dict.home_discover_place && dict.home_discover_place.includes('{place}'), `${lang} missing home_discover_place`);
    assert.ok(dict.home_discover_short && dict.home_discover_short.trim().length > 0, `${lang} missing home_discover_short`);
    for (const key of [
      'home_heading',
      'home_set_preferences',
      'home_mood_short',
      'home_insider_discoveries',
      'home_discovery_kafana',
      'home_discovery_vista',
      'home_discovery_after_hours',
    ]) {
      assert.ok(dict[key] && String(dict[key]).trim().length > 0, `${lang} missing ${key}`);
    }
  }
  console.log('PASS [1]: All 6 locales define all Home masthead, preferences, discovery, and Insider Discoveries keys');

  // 2. Uvac card discovery link across all 6 languages
  const uvacItem = {
    id: '1',
    title: 'Uvac Meanders',
    category: 'Nature, Travel',
    location: 'Sjenica',
    shortDescription: 'The Uvac Gorge is home to the most dramatic river meanders in Europe. Griffon vultures soar above the limestone canyon.',
    coordinateX: 2,
    coordinateY: -4,
    translations: {
      sr: { title: 'Meandri Uvca', location: 'Sjenica' },
      de: { title: 'Uvac-Mäander', location: 'Sjenica' },
      es: { title: 'Meandros de Uvac', location: 'Sjenica' },
      ru: { title: 'Меандры Уваца', location: 'Сьеница' },
      zh: { title: '乌瓦茨河曲', location: '谢尼察' },
    },
  };

  assert.equal(formatHomeDiscoveryAction(uvacItem, 'en', UI_TRANSLATIONS.en), 'Discover Uvac');
  assert.equal(formatHomeDiscoveryAction(uvacItem, 'sr', UI_TRANSLATIONS.sr), 'Otkrij Uvac');
  assert.equal(formatHomeDiscoveryAction(uvacItem, 'es', UI_TRANSLATIONS.es), 'Descubre Uvac');
  assert.equal(formatHomeDiscoveryAction(uvacItem, 'de', UI_TRANSLATIONS.de), 'Uvac entdecken');
  assert.equal(formatHomeDiscoveryAction(uvacItem, 'ru', UI_TRANSLATIONS.ru), 'Открыть Увац');
  assert.equal(formatHomeDiscoveryAction(uvacItem, 'zh', UI_TRANSLATIONS.zh), '探索乌瓦茨');
  console.log('PASS [2]: Uvac discovery action localizes cleanly across all 6 languages');

  // 3. Long destination title falls back to concise localized action
  const longTitleItem = {
    id: '147',
    title: 'Southern Serbia in Slow Time (Prolom Banja + Carefully Curated Regional Experience)',
    category: 'Nature, Relaxation',
    location: 'Southern Serbia',
    translations: {
      de: { title: 'Südserbien im langsamen Rhythmus (Prolom Banja + Kuratiertes Erlebnis)' },
      sr: { title: 'Južna Srbija u sporom ritmu (Prolom Banja + pažljivo odabrano iskustvo)' },
    },
  };
  assert.equal(formatHomeDiscoveryAction(longTitleItem, 'en', UI_TRANSLATIONS.en), 'Explore');
  assert.equal(formatHomeDiscoveryAction(longTitleItem, 'de', UI_TRANSLATIONS.de), 'Entdecken');
  assert.equal(formatHomeDiscoveryAction(longTitleItem, 'sr', UI_TRANSLATIONS.sr), 'Istraži');
  assert.equal(
    formatHomeDiscoveryAction(
      { id: '92', title: 'Medical Package: Prolom Banja Alkaline Water Recovery' },
      'en',
      UI_TRANSLATIONS.en
    ),
    'Explore'
  );
  console.log('PASS [3]: Long destination names and colon-prefixed titles use concise localized short action');

  // 4. Category + region formatting & graceful missing-field handling
  assert.equal(formatHomeCategoryRegion(uvacItem, 'en', UI_TRANSLATIONS.en), 'Nature · Sjenica');
  assert.equal(formatHomeCategoryRegion(uvacItem, 'de', UI_TRANSLATIONS.de), 'Natur · Sjenica');
  assert.equal(formatHomeCategoryRegion({ id: 'x', title: 'Test', category: 'Culture' }, 'en', UI_TRANSLATIONS.en), 'Culture');
  assert.equal(formatHomeCategoryRegion({ id: 'y', title: 'Test', location: 'Belgrade' }, 'en', UI_TRANSLATIONS.en), 'Belgrade');
  console.log('PASS [4]: Category · Region metadata formats cleanly and omits missing fields');

  // 5. Single editorial sentence extraction
  assert.equal(
    extractSingleEditorialSentence(uvacItem.shortDescription),
    'The Uvac Gorge is home to the most dramatic river meanders in Europe.'
  );
  assert.equal(extractSingleEditorialSentence(''), '');
  console.log('PASS [5]: Single editorial sentence extractor returns exactly one clean sentence');

  // 6. Mood Orbit canonical coordinate mapping for Uvac (2, -4) -> Nature + Adventurer quadrant
  const uvacPoint = mapMoodCoordinatesToGridPoint(uvacItem.coordinateX, uvacItem.coordinateY);
  assert.ok(uvacPoint, 'Uvac coordinates must map to a valid grid point');
  assert.ok(uvacPoint.plotX > 50, 'Uvac X=+2 must sit on Adventurer (right) side');
  assert.ok(uvacPoint.plotY > 50, 'Uvac Y=-4 must sit on Nature (bottom) side');
  console.log('PASS [6]: Uvac Mood Orbit plots strictly in Nature + Adventurer quadrant from data');

  // 7. Regression guard: no "Bandwidth Optimized" technical text in Home card or HomeScreen
  const homeCardSrc = fs.readFileSync(path.join(ROOT, 'src/components/HomeRecommendationCard.tsx'), 'utf8');
  assert.equal(homeCardSrc.includes('Bandwidth Optimized'), false, 'HomeRecommendationCard must never render Bandwidth Optimized');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  const homeSectionStart = appSrc.indexOf('id="recommendations-section"');
  const homeSectionSnippet = appSrc.slice(homeSectionStart, homeSectionStart + 1600);
  assert.equal(homeSectionSnippet.includes('Bandwidth Optimized'), false, 'HomeScreen carousel must not render Bandwidth Optimized');
  console.log('PASS [7]: Verified removal of "Bandwidth Optimized" from Home carousel');

  console.log('ALL HOME EDITORIAL CAROUSEL CARD TESTS PASSED');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
