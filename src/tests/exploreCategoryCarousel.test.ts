import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Category } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import {
  FEATURE_FLAGS,
  isExploreCategoryCarouselEnabled,
  EXPLORE_CATEGORY_CAROUSEL_STORAGE_KEY,
} from '../lib/featureFlags';
import { safeStorage } from '../lib/safeStorage';
import {
  APPROVED_CATEGORY_COVER_IMAGES,
  buildExploreCategoryItems,
} from '../components/ExploreCategoryCarousel';

const EXPECTED_CATEGORY_ORDER = [
  Category.WELLBEING,
  Category.MEDICAL,
  Category.NATURE,
  Category.HISTORY,
  Category.GASTRONOMY,
  Category.TRAVEL,
  Category.CLUBBING,
] as const;

function computeLegacyCount(recommendations: any[], catId: string | null): number {
  if (!catId) return recommendations.length;
  return recommendations.filter((r) => {
    if (!r.category) return false;
    const rCats = typeof r.category === 'string'
      ? r.category.split(',').map((s: string) => s.trim())
      : [r.category];
    return rCats.includes(catId);
  }).length;
}

function run() {
  // 1. Default flag must be disabled (false)
  safeStorage.removeItem(EXPLORE_CATEGORY_CAROUSEL_STORAGE_KEY);
  assert.equal(FEATURE_FLAGS.EXPLORE_CATEGORY_CAROUSEL_ENABLED, false);
  assert.equal(isExploreCategoryCarouselEnabled(), false);

  // 2. Reversible toggle check (and restore immediately)
  safeStorage.setItem(EXPLORE_CATEGORY_CAROUSEL_STORAGE_KEY, 'true');
  assert.equal(isExploreCategoryCarouselEnabled(), true);
  safeStorage.removeItem(EXPLORE_CATEGORY_CAROUSEL_STORAGE_KEY);
  assert.equal(isExploreCategoryCarouselEnabled(), false);

  // 3. Approved local images must exist on disk in src/assets/images
  for (const [catKey, assetPath] of Object.entries(APPROVED_CATEGORY_COVER_IMAGES)) {
    assert.ok(
      assetPath.startsWith('/src/assets/images/') && assetPath.endsWith('.webp'),
      `Category "${catKey}" must use approved local WebP asset, got ${assetPath}`
    );
    const localDiskPath = path.join(process.cwd(), assetPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(localDiskPath), `Missing local asset on disk: ${localDiskPath}`);
  }

  // 4. Category order, labels, counts, and selection parity across all 6 languages
  const categoriesDef = EXPECTED_CATEGORY_ORDER.map((id) => ({
    id,
    icon: null,
    label: id,
  }));

  for (const lang of ['en', 'sr', 'es', 'de', 'ru', 'zh']) {
    const t = TRANSLATIONS[lang];
    const items = buildExploreCategoryItems({
      categories: categoriesDef,
      selectedCategory: Category.GASTRONOMY,
      getCategoryCount: (catId) => computeLegacyCount(INITIAL_RECOMMENDATIONS, catId),
      translations: t,
      recommendations: INITIAL_RECOMMENDATIONS,
    });

    assert.equal(items.length, 8, `Expected 8 items (All + 7 categories) for ${lang}`);
    assert.equal(items[0].id, null);
    assert.equal(items[0].label, t.all);
    assert.equal(items[0].count, INITIAL_RECOMMENDATIONS.length);
    assert.equal(items[0].isActive, false);

    EXPECTED_CATEGORY_ORDER.forEach((catId, idx) => {
      const item = items[idx + 1];
      assert.equal(item.id, catId);
      assert.equal(item.label, t['category_' + catId.toLowerCase()]);
      assert.equal(item.count, computeLegacyCount(INITIAL_RECOMMENDATIONS, catId));
      assert.equal(item.isActive, catId === Category.GASTRONOMY);
    });
  }

  // 5. All state when selectedCategory === null
  const allActiveItems = buildExploreCategoryItems({
    categories: categoriesDef,
    selectedCategory: null,
    getCategoryCount: (catId) => computeLegacyCount(INITIAL_RECOMMENDATIONS, catId),
    translations: TRANSLATIONS.en,
    recommendations: INITIAL_RECOMMENDATIONS,
  });
  assert.equal(allActiveItems[0].isActive, true);
  assert.equal(allActiveItems.slice(1).every((item) => !item.isActive), true);

  // 6. Editorial summary parity across all 6 languages and exact English headings
  const EXPECTED_EN_HEADINGS: Record<string, string> = {
    all: 'Discover your Serbia.',
    [Category.WELLBEING]: 'Rediscover your balance.',
    [Category.MEDICAL]: 'Explore specialist care.',
    [Category.NATURE]: 'Reconnect with nature.',
    [Category.HISTORY]: 'Walk through centuries.',
    [Category.GASTRONOMY]: 'Discover authentic flavours.',
    [Category.TRAVEL]: 'Take the road less travelled.',
    [Category.CLUBBING]: 'Experience the night.',
  };

  for (const [key, expectedHeading] of Object.entries(EXPECTED_EN_HEADINGS)) {
    assert.equal(
      TRANSLATIONS.en.category_editorial?.[key]?.heading,
      expectedHeading,
      `Exact English heading mismatch for "${key}"`
    );
  }

  for (const lang of ['en', 'sr', 'es', 'de', 'ru', 'zh']) {
    const editorial = TRANSLATIONS[lang]?.category_editorial;
    assert.ok(editorial, `Missing category_editorial for locale ${lang}`);
    for (const key of Object.keys(EXPECTED_EN_HEADINGS)) {
      const entry = editorial[key];
      assert.ok(entry?.heading?.trim().length > 0, `Missing heading for ${lang}.${key}`);
      assert.ok(entry?.description?.trim().length > 0, `Missing description for ${lang}.${key}`);
    }
  }

  console.log('✅ exploreCategoryCarousel regression tests passed (6 locales, 8 items, editorial summaries & default-off flag verified).');
}

run();
