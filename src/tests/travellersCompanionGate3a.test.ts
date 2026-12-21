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
  COMPANION_HELP_CONTEXT_MAP,
  getCompanionOneMinuteLabel,
  getCompanionHelpAriaLabel,
  type CompanionHelpContextId,
} from '../components/travellersCompanion/companionContextMap';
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

  await runTest('4. Page 06 country visuals match real depicted landmarks across all 4 countries × 7 languages', () => {
    const expectedMap: Record<
      string,
      { urlEndsWith: string; altMustContain: string; captionsByLang: Record<'en' | 'sr' | 'de' | 'es' | 'hu' | 'ru' | 'zh', string> }
    > = {
      serbia: {
        urlEndsWith: '/countries/serbia.jpg',
        altMustContain: 'Kalemegdan',
        captionsByLang: {
          en: 'Belgrade',
          sr: 'Beograd',
          de: 'Belgrad',
          es: 'Belgrado',
          hu: 'Belgrád',
          ru: 'Белград',
          zh: '贝尔格莱德',
        },
      },
      montenegro: {
        urlEndsWith: '/countries/montenegro.jpg',
        altMustContain: 'Perast',
        captionsByLang: {
          en: 'Perast',
          sr: 'Perast',
          de: 'Perast',
          es: 'Perast',
          hu: 'Perast',
          ru: 'Пераст',
          zh: '佩拉斯特',
        },
      },
      croatia: {
        urlEndsWith: '/countries/croatia.jpg',
        altMustContain: 'Dubrovnik',
        captionsByLang: {
          en: 'Dubrovnik',
          sr: 'Dubrovnik',
          de: 'Dubrovnik',
          es: 'Dubrovnik',
          hu: 'Dubrovnik',
          ru: 'Дубровник',
          zh: '杜布罗夫尼克',
        },
      },
      hungary: {
        urlEndsWith: '/countries/hungary.jpg',
        altMustContain: 'Budapest',
        captionsByLang: {
          en: 'Budapest',
          sr: 'Budimpešta',
          de: 'Budapest',
          es: 'Budapest',
          hu: 'Budapest',
          ru: 'Будапешт',
          zh: '布达佩斯',
        },
      },
    };

    for (const [countryId, expected] of Object.entries(expectedMap)) {
      for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
        const visual = getCountryPersonalRequestExample(countryId, lang);
        assert.ok(
          visual.imageSrc.startsWith('https://') && visual.imageSrc.endsWith(expected.urlEndsWith),
          `${countryId}/${lang} imageSrc did not resolve to CDN: ${visual.imageSrc}`
        );
        assert.ok(
          visual.imageAlt.includes(expected.altMustContain),
          `${countryId}/${lang} imageAlt mismatch: ${visual.imageAlt}`
        );
        assert.ok(
          visual.locationCaption.includes(expected.captionsByLang[lang]),
          `${countryId}/${lang} caption mismatch: ${visual.locationCaption}`
        );
        assert.ok(visual.quote.trim().length >= 16, `${countryId}/${lang} quote too short`);
      }
    }

    for (const lang of ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const) {
      const futureVisual = getCountryPersonalRequestExample('slovenia', lang);
      assert.ok(futureVisual.imageSrc.startsWith('https://'), `Fallback imageSrc for ${lang} must resolve to approved CDN URL`);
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

    // Verify public/sw.js no longer eagerly pre-caches onboarding posters on install
    const swContent = fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'), 'utf8');
    assert.ok(!swContent.includes('ONBOARDING_POSTER_ASSETS'), 'public/sw.js must not eagerly pre-cache ONBOARDING_POSTER_ASSETS');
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
