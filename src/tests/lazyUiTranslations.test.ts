/**
 * Lazy UI Translations & Visitor Bundle Code-Splitting Verification Suite
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  UI_TRANSLATIONS,
  ensureUiTranslationLoaded,
  isUiTranslationLoaded,
  subscribeUiTranslations,
} from '../data/translations/loader';
import { TRANSLATIONS as FULL_TRANSLATIONS } from '../data/translations';

const ROOT = process.cwd();

async function runTests() {
  // 1. Initial state: only EN is eagerly present
  assert.equal(isUiTranslationLoaded('en'), true, 'EN must be eagerly loaded');
  for (const lang of ['sr', 'es', 'de', 'ru', 'zh']) {
    assert.equal(isUiTranslationLoaded(lang), false, `${lang} must NOT be eagerly loaded at startup`);
  }
  console.log('PASS [1]: UI_TRANSLATIONS starts with EN only; sr/es/de/ru/zh remain unloaded at startup');

  // 2. Dynamic loading populates every locale with 100% parity and triggers subscriber notification
  let notifications = 0;
  const unsubscribe = subscribeUiTranslations(() => {
    notifications++;
  });

  for (const lang of ['sr', 'es', 'de', 'ru', 'zh']) {
    const ok = await ensureUiTranslationLoaded(lang);
    assert.equal(ok, true, `ensureUiTranslationLoaded('${lang}') must succeed`);
    assert.equal(isUiTranslationLoaded(lang), true, `${lang} must be marked loaded`);
    assert.deepEqual(Object.keys(UI_TRANSLATIONS[lang]), Object.keys(FULL_TRANSLATIONS[lang]));
    assert.equal(
      UI_TRANSLATIONS[lang].event_description('Nature', 'Uvac'),
      FULL_TRANSLATIONS[lang].event_description('Nature', 'Uvac')
    );
    assert.deepEqual(
      UI_TRANSLATIONS[lang].category_editorial,
      FULL_TRANSLATIONS[lang].category_editorial
    );
  }
  unsubscribe();
  assert.equal(notifications, 5, 'Subscriber must be notified once per newly loaded locale');
  console.log('PASS [2]: Dynamic loader hydrates all 5 non-English locales with 100% key/function parity');

  // 3. Guarded runtime files must not eagerly import full translations barrel or Studio workflow engine
  const guardedRuntimeFiles = [
    'src/App.tsx',
    'src/components/PlanCard.tsx',
    'src/components/ProfileScreen.tsx',
    'src/components/MiniMoodGrid.tsx',
    'src/components/PartnersScreen.tsx',
  ];
  for (const relPath of guardedRuntimeFiles) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    assert.equal(
      /^import\s+.*from\s+['"][^'"]*data\/translations['"];?/m.test(src),
      false,
      `${relPath} must import from data/translations/loader instead of full barrel`
    );
  }

  const mediaSvc = fs.readFileSync(path.join(ROOT, 'src/lib/recommendationMediaService.ts'), 'utf8');
  assert.equal(
    /^import\s+.*from\s+['"]\.\/recommendationWorkflowService['"];?/m.test(mediaSvc),
    false,
    'recommendationMediaService.ts must not eagerly import Studio-only recommendationWorkflowService'
  );
  console.log('PASS [3]: Verified zero eager full-locale or Studio-workflow imports across visitor runtime files');

  console.log('\nALL 3/3 LAZY UI TRANSLATION & CODE-SPLIT TESTS PASSED.');
}

runTests().catch((err) => {
  console.error('LAZY UI TRANSLATIONS TEST FAILED:', err);
  process.exit(1);
});
