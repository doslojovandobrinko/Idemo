/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — The Traveller's Companion · Gate 3A Regression & Integrity Test Suite
 *
 * Validates:
 * 1. Exact 7-language 1-minute invitation copy (EN & SR match Creator approval verbatim).
 * 2. Exact 9-entry structure (Cover + 8 instructional pages) across EN and SR.
 * 3. All 12 genuine EN & SR WebP screenshots exist on disk with valid dimensions & callouts.
 * 4. Country-aware Page 06 landmark matching (Serbia/Montenegro/Croatia/Hungary + dynamic fallback).
 * 5. Editorial truth guard (no forbidden hype, no "opening soon", no guaranteed offline promises).
 * 6. Shared Mood Orbit labels separated cleanly across all 7 languages.
 * 7. Legacy OnboardingOverlay.tsx and /public/media/onboarding/* preserved untouched for rollback.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COMPANION_INSTRUCTIONAL_PAGES,
  COMPANION_PAGE_ORDER,
  getCompanionInvitationCopy,
  getCountryPersonalRequestExample,
  loadCompanionDictionary,
} from '../components/travellersCompanion/companionContent';
import {
  ALL_COMPANION_CONTEXT_IDS,
  CHAPTER_TOPICS_MAP,
  COMPANION_HELP_CONTEXT_MAP,
  getCompanionOneMinuteLabel,
  getCompanionHelpAriaLabel,
  type CompanionHelpContextId,
} from '../components/travellersCompanion/companionContextMap';
import {
  ALL_HANDBOOK_ILLUSTRATION_URLS,
  HANDBOOK_ILLUSTRATIONS,
} from '../components/travellersCompanion/handbookIllustrations';
import { getMoodOrbitCardLabels, MOOD_ORBIT_CARD_LABELS } from '../data/moodOrbitLabels';
import { COUNTRIES } from '../config/countries';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');

interface TestResult {
  name: string;
  passed: boolean;
  detail?: string;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, detail: msg });
    console.error(`  FAIL  ${name}\n        ${msg}`);
  }
}

async function main() {
  console.log('\nIDEMO — The Traveller’s Companion (Gate 3A) Verification Suite\n');

  await runTest('1. Exact 1-minute invitation copy across all 7 languages', () => {
    const en = getCompanionInvitationCopy('en');
    assert.equal(en.title, 'The Traveller’s Companion');
    assert.equal(en.invitation, 'New to IDEMO? Open the 1-minute guide.');

    const sr = getCompanionInvitationCopy('sr');
    assert.equal(sr.title, 'Putnički vodič');
    assert.equal(sr.invitation, 'Prvi put koristite IDEMO? Otvorite vodič za jedan minut.');

    for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
      const copy = getCompanionInvitationCopy(lang);
      assert.ok(copy.title.trim().length > 0, `Missing title for ${lang}`);
      assert.ok(copy.invitation.trim().length > 0, `Missing invitation for ${lang}`);
      assert.ok(copy.profileLinkLabel.trim().length > 0, `Missing profileLinkLabel for ${lang}`);
      assert.ok(copy.openAria.trim().length > 0, `Missing openAria for ${lang}`);
    }
  });

  await runTest('2. Cover + exactly 8 instructional pages across all 7 languages with clean fallback', async () => {
    assert.equal(COMPANION_INSTRUCTIONAL_PAGES.length, 8);
    assert.equal(COMPANION_PAGE_ORDER.length, 9);
    assert.equal(COMPANION_PAGE_ORDER[0], 'cover');

    const expectedTitles: Record<'en' | 'sr' | 'de' | 'es' | 'hu' | 'ru' | 'zh', string> = {
      en: 'The Traveller’s Companion',
      sr: 'Putnički vodič',
      de: 'Reisebegleiter',
      es: 'Guía del Viajero',
      hu: 'Utazói Kísérő',
      ru: 'Спутник путешественника',
      zh: '旅人随行手册',
    };

    for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
      const dict = await loadCompanionDictionary(lang);
      assert.equal(dict.lang, lang, `Expected dictionary lang=${lang}`);
      assert.equal(dict.title, expectedTitles[lang], `Expected exact title for ${lang}`);
      assert.ok(dict.subtitle.trim().length > 0, `Missing subtitle for ${lang}`);
      assert.ok(dict.controls.contents.trim().length > 0, `Missing controls.contents for ${lang}`);
      assert.ok(dict.controls.close.trim().length > 0, `Missing controls.close for ${lang}`);

      const pageKeys = Object.keys(dict.pages);
      assert.equal(pageKeys.length, 8, `${lang} must have exactly 8 pages`);
      for (let i = 1; i <= 8; i++) {
        const id = `page_0${i}` as keyof typeof dict.pages;
        const page = dict.pages[id];
        assert.equal(page.number, `0${i}`);
        assert.ok(page.steps.length >= 2 && page.steps.length <= 3, `${lang} ${id} must have 2–3 concise steps (got ${page.steps.length})`);
        assert.ok(page.actionLabel.trim().length > 0, `${lang} ${id} actionLabel`);
      }
    }

    // Unknown language cleanly falls back to EN
    const fallbackDict = await loadCompanionDictionary('fr' as any);
    assert.equal(fallbackDict.lang, 'en');
  });

  await runTest('3. All 42 genuine 7-language WebP screenshots exist on disk with valid callouts', async () => {
    let screenshotCount = 0;
    for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
      const dict = await loadCompanionDictionary(lang);
      for (const page of Object.values(dict.pages)) {
        if (page.id === 'page_02' || page.id === 'page_06') {
          assert.equal(page.screenshot, undefined, `${lang} ${page.id} should not use a static screenshot`);
          continue;
        }
        assert.ok(page.screenshot, `${lang} ${page.id} must define screenshot`);
        assert.ok(
          page.screenshot.src.startsWith(`/assets/companion/${lang}/`),
          `${lang} ${page.id} screenshot must be language-specific: ${page.screenshot.src}`
        );
        const relSrc = page.screenshot.src.replace(/^\/+/, '');
        const fullPath = path.join(PUBLIC_DIR, relSrc);
        assert.ok(fs.existsSync(fullPath), `Missing WebP asset: ${fullPath}`);
        const stat = fs.statSync(fullPath);
        assert.ok(stat.size > 4000, `Suspiciously small WebP asset (${stat.size}B): ${fullPath}`);
        assert.ok(page.screenshot.width >= 600 && page.screenshot.height >= 350, `Invalid dimensions on ${page.screenshot.id}`);
        for (const c of page.screenshot.callouts) {
          assert.ok(c.leftPct >= 0 && c.leftPct + c.widthPct <= 100, `Out-of-bounds callout X on ${page.screenshot.id}`);
          assert.ok(c.topPct >= 0 && c.topPct + c.heightPct <= 100, `Out-of-bounds callout Y on ${page.screenshot.id}`);
        }
        screenshotCount++;
      }
    }
    assert.equal(screenshotCount, 42, 'Must verify exactly 42 WebP screenshots (6 × 7 languages)');
  });

  await runTest('4. Page 06 country examples stay strictly country-isolated across all 8 countries + future fallback × 7 languages', () => {
    const allEightCountries = [
      { id: 'serbia', enToken: 'Belgrade', nonSerbiaForbidden: false },
      { id: 'montenegro', enToken: 'Perast', nonSerbiaForbidden: true },
      { id: 'croatia', enToken: 'Dubrovnik', nonSerbiaForbidden: true },
      { id: 'hungary', enToken: 'Budapest', nonSerbiaForbidden: true },
      { id: 'spain', enToken: 'Seville', nonSerbiaForbidden: true },
      { id: 'italy', enToken: 'Rome', nonSerbiaForbidden: true },
      { id: 'greece', enToken: 'Athens', nonSerbiaForbidden: true },
      { id: 'turkey', enToken: 'Istanbul', nonSerbiaForbidden: true },
    ] as const;

    const serbianLeakTokens = ['belgrade', 'beograd', 'belgrad', 'belgrado', 'belgrád', 'белград', '贝尔格莱德', 'kalemegdan', 'serbia', 'srbija'];

    for (const c of allEightCountries) {
      for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
        const visual = getCountryPersonalRequestExample(c.id, lang);
        assert.equal(
          visual.imageSrc,
          '/assets/companion/illustrations/06_personal_requests.webp',
          `${c.id}/${lang} must use universal watercolour illustration 06_personal_requests.webp`
        );
        assert.ok(visual.imageAlt.trim().length >= 10, `${c.id}/${lang} missing imageAlt`);
        assert.ok(visual.locationCaption.trim().length >= 3, `${c.id}/${lang} missing locationCaption`);
        assert.ok(visual.quote.trim().length >= 14, `${c.id}/${lang} quote too short`);
        if (lang === 'en') {
          assert.ok(
            visual.locationCaption.includes(c.enToken),
            `${c.id}/en caption should reference ${c.enToken}, got: ${visual.locationCaption}`
          );
        }
        if (c.nonSerbiaForbidden) {
          const combined = `${visual.locationCaption} ${visual.quote} ${visual.imageAlt}`.toLowerCase();
          for (const leak of serbianLeakTokens) {
            assert.ok(
              !combined.includes(leak),
              `Serbian bleed ("${leak}") found in ${c.id}/${lang}: ${combined}`
            );
          }
        }
      }
    }

    for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
      const futureVisual = getCountryPersonalRequestExample('slovenia', lang);
      assert.equal(futureVisual.imageSrc, '/assets/companion/illustrations/06_personal_requests.webp');
      assert.ok(futureVisual.locationCaption.trim().length > 0, `Fallback locationCaption for ${lang} must be non-empty`);
      assert.ok(futureVisual.quote.trim().length >= 12, `Fallback quote for ${lang} must be non-empty`);
    }
    assert.ok(COUNTRIES.length >= 4, 'Authoritative COUNTRIES registry must stay intact');
  });

  await runTest('5. Editorial honesty guard across all 7 languages (zero hype, zero forbidden claims, accurate Page 07 disclaimer)', async () => {
    const forbiddenByLang: Record<'en' | 'sr' | 'de' | 'es' | 'hu' | 'ru' | 'zh', string[]> = {
      en: ['never crowded', 'opening soon', 'works completely offline', 'guaranteed offline', 'instant booking'],
      sr: ['uskoro', 'nikada gužva', 'radi potpuno oflajn', 'instant rezervacija'],
      de: ['nie überfüllt', 'bald verfügbar', 'garantiert offline', 'sofortbuchung'],
      es: ['nunca lleno', 'próximamente', 'garantizado sin conexión', 'reserva instantánea'],
      hu: ['soha nincs tömeg', 'hamarosan', 'garantáltan offline', 'azonnali foglalás'],
      ru: ['никогда не бывает людно', 'скоро откроется', 'гарантированно офлайн', 'мгновенное бронирование'],
      zh: ['永不拥挤', '即将上线', '保证完全离线', '即时预订'],
    };

    const nonPaymentTokenByLang: Record<'en' | 'sr' | 'de' | 'es' | 'hu' | 'ru' | 'zh', string> = {
      en: 'not a payment',
      sr: 'nije plaćanje',
      de: 'keine zahlung',
      es: 'no es pago',
      hu: 'nem fizetés',
      ru: 'не оплата',
      zh: '并非在线支付',
    };

    for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
      const dict = await loadCompanionDictionary(lang);
      const blob = JSON.stringify(dict).toLowerCase();
      for (const forbidden of forbiddenByLang[lang]) {
        assert.ok(!blob.includes(forbidden), `Forbidden claim found in ${lang} companion: "${forbidden}"`);
      }
      assert.ok(
        dict.pages.page_07.note?.toLowerCase().includes(nonPaymentTokenByLang[lang]),
        `${lang} Page 07 must explicitly clarify non-payment/direct coordination`
      );
    }
  });

  await runTest('6. Decoupled Mood Orbit labels preserve all 7 languages cleanly', () => {
    const expectedLangs = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const;
    for (const lang of expectedLangs) {
      assert.ok(MOOD_ORBIT_CARD_LABELS[lang], `Missing MOOD_ORBIT_CARD_LABELS for ${lang}`);
      const labels = getMoodOrbitCardLabels(lang);
      for (const field of ['axis_urban', 'axis_nature', 'axis_hedonist', 'axis_adventurer', 'apply_verb', 'apply_label', 'core_message'] as const) {
        assert.ok(labels[field].trim().length > 0, `Missing Mood Orbit label ${field} for ${lang}`);
      }
      assert.equal(labels.actions.length, 3, `Expected 3 Mood Orbit actions for ${lang}`);
      for (const act of labels.actions) {
        assert.ok(act.verb.trim().length > 0 && act.label.trim().length > 0, `Empty action in ${lang}`);
      }
    }
  });

  await runTest('7. Legacy video onboarding assets and OnboardingOverlay.tsx preserved untouched on disk', () => {
    const legacyOverlay = path.join(ROOT, 'src/components/OnboardingOverlay.tsx');
    assert.ok(fs.existsSync(legacyOverlay), 'Legacy OnboardingOverlay.tsx must remain preserved on disk');

    const mediaDir = path.join(PUBLIC_DIR, 'media/onboarding');
    assert.ok(fs.existsSync(mediaDir), '/public/media/onboarding must remain preserved on disk');
    const files = fs.readdirSync(mediaDir);
    assert.ok(files.some((f) => f.endsWith('.webp')), 'Legacy onboarding poster assets must remain on disk');

    // Verify public/sw.js remains present and intact on disk
    assert.ok(fs.existsSync(path.join(PUBLIC_DIR, 'sw.js')), 'public/sw.js must remain present on disk');
  });

  await runTest('8. Contextual help map covers all 8 chapters across all 7 languages cleanly', () => {
    const entries = Object.entries(COMPANION_HELP_CONTEXT_MAP) as [
      CompanionHelpContextId,
      (typeof COMPANION_HELP_CONTEXT_MAP)[CompanionHelpContextId],
    ][];
    assert.equal(entries.length, 15, 'Expected 15 authoritative contextual help entries');

    const coveredPages = new Set<string>();
    for (const [contextId, meta] of entries) {
      assert.ok(
        (COMPANION_INSTRUCTIONAL_PAGES as readonly string[]).includes(meta.pageId),
        `${contextId} points to invalid pageId: ${meta.pageId}`
      );
      coveredPages.add(meta.pageId);
      for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
        const label = getCompanionHelpAriaLabel(contextId, lang);
        assert.ok(label.trim().length >= 4, `Missing/short aria-label for ${contextId}/${lang}`);
      }
    }

    for (const pageId of COMPANION_INSTRUCTIONAL_PAGES) {
      assert.ok(coveredPages.has(pageId), `Chapter ${pageId} is not covered by COMPANION_HELP_CONTEXT_MAP`);
    }

    for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
      assert.ok(getCompanionOneMinuteLabel(lang).trim().length >= 3, `Missing cover kicker for ${lang}`);
    }
  });

  await runTest('9. All 8 monochromatic graphite panoramic illustrations exist on disk with valid WebP headers and zero overlaid markers', () => {
    assert.equal(ALL_HANDBOOK_ILLUSTRATION_URLS.length, 8, 'Expected exactly 8 handbook illustrations');
    const readerSrc = fs.readFileSync(path.join(ROOT, 'src/components/travellersCompanion/TravellersCompanionReader.tsx'), 'utf8');
    assert.ok(!readerSrc.includes('handbook-pin-'), 'Full Handbook must not overlay numbered markers on illustrations');
    for (const chapterId of COMPANION_INSTRUCTIONAL_PAGES) {
      const spec = HANDBOOK_ILLUSTRATIONS[chapterId];
      assert.ok(spec, `Missing illustration spec for ${chapterId}`);
      assert.ok(spec.src.startsWith('/assets/companion/illustrations/'), `Unexpected illustration path: ${spec.src}`);
      assert.equal(spec.width, 780, `Expected panoramic width 780 on ${chapterId}`);
      assert.equal(spec.height, 360, `Expected shallow panoramic height 360 on ${chapterId}`);
      const fullPath = path.join(PUBLIC_DIR, spec.src.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(fullPath), `Missing WebP illustration file: ${fullPath}`);
      const buf = fs.readFileSync(fullPath);
      assert.ok(buf.length > 15000, `Suspiciously small illustration (${buf.length}B): ${fullPath}`);
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `Invalid RIFF header: ${fullPath}`);
      assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `Invalid WEBP header: ${fullPath}`);
    }
  });

  await runTest('10. All 15 contextual Quick Help & Handbook topics + handbookUi complete natively across all 7 languages', async () => {
    const enDict = await loadCompanionDictionary('en');
    assert.equal(ALL_COMPANION_CONTEXT_IDS.length, 15, 'Expected 15 authoritative context IDs');

    // Verify CHAPTER_TOPICS_MAP partitions all 15 topics cleanly across 8 chapters
    const partitioned = Object.values(CHAPTER_TOPICS_MAP).flat();
    assert.equal(partitioned.length, 15, 'CHAPTER_TOPICS_MAP must cover all 15 topics');
    assert.equal(new Set(partitioned).size, 15, 'CHAPTER_TOPICS_MAP must not duplicate topics');

    for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
      const dict = await loadCompanionDictionary(lang);
      assert.ok(dict.handbookUi.kicker.trim().length > 0, `${lang} missing handbookUi.kicker`);
      assert.ok(dict.handbookUi.gotIt.trim().length > 0, `${lang} missing handbookUi.gotIt`);
      assert.ok(dict.handbookUi.allTopics.trim().length > 0, `${lang} missing handbookUi.allTopics`);
      if (lang !== 'en') {
        assert.notEqual(dict.handbookUi.kicker, enDict.handbookUi.kicker, `${lang} handbookUi.kicker leaked English`);
        assert.notEqual(dict.handbookUi.gotIt, enDict.handbookUi.gotIt, `${lang} handbookUi.gotIt leaked English`);
        assert.notEqual(dict.handbookUi.allTopics, enDict.handbookUi.allTopics, `${lang} handbookUi.allTopics leaked English`);
      }

      for (const cid of ALL_COMPANION_CONTEXT_IDS) {
        const topic = dict.topics[cid];
        assert.ok(topic, `${lang} missing topic ${cid}`);
        assert.equal(topic.id, cid, `${lang} topic.id mismatch for ${cid}`);
        assert.equal(topic.chapterId, COMPANION_HELP_CONTEXT_MAP[cid].pageId, `${lang} topic.chapterId mismatch for ${cid}`);
        assert.ok(topic.title.trim().length >= 3, `${lang}/${cid} missing title`);
        assert.ok(topic.benefit.trim().length >= 6, `${lang}/${cid} missing benefit`);
        assert.ok(topic.subTabLabel.trim().length >= 2, `${lang}/${cid} missing subTabLabel`);
        assert.ok(topic.instructions.length >= 1 && topic.instructions.length <= 3, `${lang}/${cid} must have 1-3 instructions`);
        for (const step of topic.instructions) {
          assert.ok(step.heading.trim().length >= 3, `${lang}/${cid} step ${step.num} missing heading`);
          assert.ok(step.detail.trim().length >= 5, `${lang}/${cid} step ${step.num} missing detail`);
        }
        if (lang !== 'en') {
          assert.notEqual(
            topic.benefit,
            enDict.topics[cid].benefit,
            `${lang}/${cid} benefit appears to be untranslated English fallback`
          );
        }
      }
    }
  });

  await runTest('11. All 17 visitor CompanionHelpButton mounts across codebase resolve to valid 15-topic entries', () => {
    const srcFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === 'tests' || entry.name === 'node_modules') continue;
          walk(full);
        } else if (entry.name.endsWith('.tsx')) {
          srcFiles.push(full);
        }
      }
    };
    walk(path.join(ROOT, 'src'));

    const tagRegex = /<CompanionHelpButton\b([\s\S]*?)\/>/g;
    const foundMounts: { file: string; contexts: string[] }[] = [];
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      let m: RegExpExecArray | null;
      while ((m = tagRegex.exec(content)) !== null) {
        const attrs = m[1];
        const staticMatch = attrs.match(/context=["']([a-z0-9_]+)["']/);
        if (staticMatch) {
          foundMounts.push({ file: path.relative(ROOT, file), contexts: [staticMatch[1]] });
        } else {
          const exprMatch = attrs.match(/context=\{([\s\S]*?)\}/);
          assert.ok(exprMatch, `Unrecognized CompanionHelpButton context prop in ${file}: ${attrs}`);
          const literals = Array.from(exprMatch[1].matchAll(/['"]([a-z0-9_]+)['"]/g))
            .map((lm) => lm[1])
            .filter((tok) => (ALL_COMPANION_CONTEXT_IDS as readonly string[]).includes(tok));
          assert.ok(literals.length >= 1, `Dynamic CompanionHelpButton in ${file} must resolve to valid context IDs`);
          foundMounts.push({ file: path.relative(ROOT, file), contexts: literals });
        }
      }
    }

    assert.equal(foundMounts.length, 17, `Expected exactly 17 visitor CompanionHelpButton mounts (found ${foundMounts.length})`);
    const distinctContexts = new Set<string>();
    for (const mount of foundMounts) {
      for (const ctx of mount.contexts) {
        assert.ok(
          (ALL_COMPANION_CONTEXT_IDS as readonly string[]).includes(ctx),
          `Invalid CompanionHelpButton context "${ctx}" in ${mount.file}`
        );
        distinctContexts.add(ctx);
      }
    }
    assert.equal(distinctContexts.size, 15, `Expected all 15 distinct topics to be mounted across the 17 buttons (got ${distinctContexts.size})`);
  });

  await runTest('12. Standardised dark-sage help buttons, zero 95ms delay, Home flicker fix, and SW cache contract preserved', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/components/travellersCompanion/travellersCompanion.css'), 'utf8');
    assert.ok(css.toLowerCase().includes('#596b50'), 'Visitor help button CSS must use dark sage #596B50');
    assert.ok(css.toLowerCase().includes('#faf9f5'), 'Visitor help button CSS must use off-white #FAF9F5');

    const btnSrc = fs.readFileSync(path.join(ROOT, 'src/components/travellersCompanion/CompanionHelpButton.tsx'), 'utf8');
    assert.ok(!btnSrc.includes('setTimeout'), 'CompanionHelpButton must not introduce artificial setTimeout delay');

    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    assert.ok(!appSrc.includes('isSeasonalGreetingReady={!showOnboarding}'), 'Home seasonal greeting must not flicker on Quick Help open');

    const readerSrc = fs.readFileSync(path.join(ROOT, 'src/components/travellersCompanion/TravellersCompanionReader.tsx'), 'utf8');
    assert.ok(readerSrc.includes("caches.open('idemo-images-v9')"), 'TravellersCompanionReader must warm into idemo-images-v9 (OPTA-04)');
    assert.ok(readerSrc.includes('naturalWidth < 120'), 'TravellersCompanionReader must detect SW 100x100 Media Offline SVG placeholder');
  });

  const failed = results.filter((r) => !r.passed);
  console.log(`\nResult: ${results.length - failed.length}/${results.length} passed.\n`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
