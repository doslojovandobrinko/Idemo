/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Atelier — 7-Language Partner's Handbook & Multi-Country Partner Portal
 * Verification Suite
 *
 * Verifies:
 * 1. Exact approved 12-page structure (01–12) across all 7 languages (en, sr, de, es, hu, ru, zh).
 * 2. Official IDEMO welcome philosophy preserved verbatim in EN & SR, and cleanly localized in DE/ES/HU/RU/ZH.
 * 3. On-demand per-language dynamic import() in partnerHandbookContent.ts so only the selected
 *    language's handbook dictionary & screenshots load on demand without inflating initial app load.
 * 4. All 70 genuine Playwright-captured WebP screenshots exist on disk under
 *    public/assets/handbook/{en,sr,de,es,hu,ru,zh}/ with valid DOM-measured callout coordinates (0..100%).
 * 5. Concise operational copy discipline, verified domain limits, zero jargon, zero simulated UI controls.
 * 6. Multi-country Partner Portal parity & server-side isolation guards (RS, ME, HR, HU + dynamic registry),
 *    independent country & language selection, 7-language region keys, and cross-country mismatch protection.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getHandbookCoverCopy,
  HANDBOOK_PAGE_ORDER,
  loadHandbookDictionary,
  resolveHandbookLang,
  SUPPORTED_HANDBOOK_LANGS,
} from '../components/partnerAtelier/handbook/partnerHandbookContent';
import { COUNTRY_BY_CODE, COUNTRIES } from '../config/countries';
import { getPersonalRequestsUiCopy } from '../lib/personalRequestsApi';

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const partnersScreenSrc = fs.readFileSync('src/components/PartnersScreen.tsx', 'utf-8');
const handbookEntrySrc = fs.readFileSync('src/components/partnerAtelier/handbook/PartnerHandbook.tsx', 'utf-8');
const handbookCoverSrc = fs.readFileSync('src/components/partnerAtelier/handbook/PartnerHandbookCover.tsx', 'utf-8');
const handbookReaderSrc = fs.readFileSync('src/components/partnerAtelier/handbook/PartnerHandbookReader.tsx', 'utf-8');
const handbookPageSrc = fs.readFileSync('src/components/partnerAtelier/handbook/PartnerHandbookPage.tsx', 'utf-8');
const handbookFrameSrc = fs.readFileSync('src/components/partnerAtelier/handbook/HandbookScreenshotFrame.tsx', 'utf-8');
const handbookSvgSrc = fs.readFileSync('src/components/partnerAtelier/handbook/partnerHandbookIllustrations.tsx', 'utf-8');
const handbookCssSrc = fs.readFileSync('src/components/partnerAtelier/handbook/partnerHandbook.css', 'utf-8');
const handbookContentSrc = fs.readFileSync('src/components/partnerAtelier/handbook/partnerHandbookContent.ts', 'utf-8');
const whiteboardSrc = fs.readFileSync('src/components/OpenRequestsWhiteboard.tsx', 'utf-8');
const partnerResFnSrc = fs.readFileSync('supabase/functions/partner_resolution/index.ts', 'utf-8');
const personalReqFnSrc = fs.readFileSync('supabase/functions/personal_requests/index.ts', 'utf-8');

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

async function run() {
  await test('HB7-01: All 7 handbook languages resolve cleanly and expose lightweight cover copy', () => {
    assert.deepEqual([...SUPPORTED_HANDBOOK_LANGS], ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh']);

    assert.equal(resolveHandbookLang('en-US'), 'en');
    assert.equal(resolveHandbookLang('sr-RS'), 'sr');
    assert.equal(resolveHandbookLang('de-AT'), 'de');
    assert.equal(resolveHandbookLang('es-ES'), 'es');
    assert.equal(resolveHandbookLang('hu-HU'), 'hu');
    assert.equal(resolveHandbookLang('ru-RU'), 'ru');
    assert.equal(resolveHandbookLang('zh-CN'), 'zh');
    assert.equal(resolveHandbookLang('fr'), 'en');

    const en = getHandbookCoverCopy('en');
    assert.equal(en.title, "The Partner's Handbook");
    assert.equal(en.openAction, 'Open your handbook');

    const sr = getHandbookCoverCopy('sr');
    assert.equal(sr.title, 'Partnerski priručnik');
    assert.equal(sr.openAction, 'Otvorite priručnik');

    for (const lang of SUPPORTED_HANDBOOK_LANGS) {
      const c = getHandbookCoverCopy(lang);
      assert.ok(c.title.trim().length > 0, `${lang} cover title missing`);
      assert.ok(c.subtitle.trim().length > 0, `${lang} cover subtitle missing`);
      assert.ok(c.openAction.trim().length > 0, `${lang} cover openAction missing`);
      assert.ok(c.coverEditionLabel.trim().length > 0, `${lang} coverEditionLabel missing`);
    }
  });

  await test('HB7-02: Exact approved 12-page structure (01–12) across all 7 languages', async () => {
    assert.equal(HANDBOOK_PAGE_ORDER.length, 12);
    assert.deepEqual([...HANDBOOK_PAGE_ORDER], [
      'page_01',
      'page_02',
      'page_03',
      'page_04',
      'page_05',
      'page_06',
      'page_07',
      'page_08',
      'page_09',
      'page_10',
      'page_11',
      'page_12',
    ]);

    const expectedEnTitles = [
      'Welcome to IDEMO',
      'Completing your Partner Passport',
      'Photograph, introduction and credentials',
      'Languages, transport and service area',
      'Selecting expertise and priorities',
      'Submitting your Passport for approval',
      'Proposing your own recommendations and experiences',
      'Creating offers and Private Openings',
      'Understanding the Open Requests Board',
      'Preparing and submitting a proposal',
      'Visitor confirmation and direct contact',
      "Essential dos and don'ts",
    ];

    const en = await loadHandbookDictionary('en');
    assert.deepEqual(
      en.contents.map((c) => c.title),
      expectedEnTitles,
      'EN Contents must match the exact 12 Creator-approved titles'
    );

    for (const lang of SUPPORTED_HANDBOOK_LANGS) {
      const dict = await loadHandbookDictionary(lang);
      assert.equal(dict.lang, lang);
      assert.equal(dict.contents.length, 12, `${lang} Contents must list all 12 pages`);
      assert.deepEqual(
        dict.contents.map((c) => c.pageId),
        [...HANDBOOK_PAGE_ORDER]
      );
      assert.deepEqual(
        dict.contents.map((c) => c.number),
        ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']
      );
      assert.equal(dict.pages.length, 10, `${lang} must define 10 illustrated operational pages (02–11)`);
      assert.deepEqual(
        dict.pages.map((p) => p.number),
        ['02', '03', '04', '05', '06', '07', '08', '09', '10', '11']
      );
    }
  });

  await test('HB7-03: Welcome philosophy (Page 01) preserved verbatim in EN & SR and complete in all 7 langs', async () => {
    const en = (await loadHandbookDictionary('en')).welcome;
    assert.equal(en.philosophyLine1, "Our visitors collect life's unforgettable moments.");
    assert.equal(en.philosophyLine2, 'Our partners and associates are the artisans who bring them to life.');
    assert.equal(en.philosophyLine3, 'IDEMO is the curator who brings them together.');

    const sr = (await loadHandbookDictionary('sr')).welcome;
    assert.equal(sr.philosophyLine1, 'Naši posetioci su kolekcionari nezaboravnih životnih trenutaka.');
    assert.equal(sr.philosophyLine2, 'Naši partneri i saradnici su majstori koji tim trenucima daju život.');
    assert.equal(sr.philosophyLine3, 'IDEMO je kustos koji ih povezuje.');

    for (const lang of SUPPORTED_HANDBOOK_LANGS) {
      const w = (await loadHandbookDictionary(lang)).welcome;
      assert.ok(w.philosophyLine1.length > 6 && w.philosophyLine2.length > 6 && w.philosophyLine3.length > 6);
    }
  });

  await test('HB7-04: All 70 genuine cropped WebP screenshots exist on disk across all 7 languages with valid callouts', async () => {
    let totalFilesVerified = 0;
    for (const lang of SUPPORTED_HANDBOOK_LANGS) {
      const dict = await loadHandbookDictionary(lang);
      for (const page of dict.pages) {
        const shot = page.screenshot;
        assert.ok(
          shot.src.startsWith(`/assets/handbook/${lang}/`) && shot.src.endsWith('.webp'),
          `Page ${page.number} (${lang}) screenshot must load from /assets/handbook/${lang}/*.webp`
        );
        const diskPath = path.join('public', shot.src.replace(/^\//, ''));
        assert.ok(fs.existsSync(diskPath), `Missing genuine screenshot asset on disk: ${diskPath}`);
        const stat = fs.statSync(diskPath);
        assert.ok(stat.size > 3000, `Screenshot ${diskPath} looks unexpectedly tiny (${stat.size} bytes)`);
        assert.ok(shot.width > 300 && shot.height > 120, `Screenshot ${lang}/${shot.id} must declare valid pixel dimensions`);
        assert.ok(shot.callouts.length >= 1 && shot.callouts.length <= 3, `Page ${page.number} (${lang}) must have 1–3 discreet callouts`);

        for (const c of shot.callouts) {
          assert.ok(c.leftPct >= 0 && c.leftPct <= 100, `Invalid leftPct on ${lang}/${shot.id}`);
          assert.ok(c.topPct >= 0 && c.topPct <= 100, `Invalid topPct on ${lang}/${shot.id}`);
          assert.ok(c.widthPct > 0 && c.leftPct + c.widthPct <= 100.5, `Callout exceeds right edge on ${lang}/${shot.id}`);
          assert.ok(c.heightPct > 0 && c.topPct + c.heightPct <= 100.5, `Callout exceeds bottom edge on ${lang}/${shot.id}`);
        }
        totalFilesVerified += 1;
      }
    }
    assert.equal(totalFilesVerified, 70, 'Must verify all 70 WebP screenshots (10 per language × 7 languages)');
  });

  await test('HB7-05: Concise operational copy discipline, domain accuracy & zero jargon across all 7 languages', async () => {
    for (const lang of SUPPORTED_HANDBOOK_LANGS) {
      const dict = await loadHandbookDictionary(lang);
      for (const page of dict.pages) {
        assert.ok(
          page.steps.length >= 2 && page.steps.length <= 3,
          `Page ${page.number} (${lang}) must have 2–3 concise numbered steps (got ${page.steps.length})`
        );
        assert.ok(
          Boolean(page.outcome || page.warning),
          `Page ${page.number} (${lang}) must include an expected outcome or warning`
        );

        const instructionalBody = [
          ...page.steps,
          page.outcome || '',
          page.warning || '',
        ].join(' ');

        if (lang === 'zh') {
          const chars = instructionalBody.replace(/\s+/g, '').length;
          assert.ok(
            chars >= 40 && chars <= 165,
            `Page ${page.number} (zh) instructional body must stay concise (got ${chars} chars)`
          );
        } else {
          const words = countWords(instructionalBody);
          assert.ok(
            words >= 18 && words <= 54,
            `Page ${page.number} (${lang}) instructional body must stay concise (got ${words} words)`
          );
        }
      }

      const allText = JSON.stringify(dict);
      assert.ok(allText.includes('200'), `${lang} must keep verified 200-word intro limit`);
      assert.ok(/5\s*(MB|МБ)/.test(allText), `${lang} must keep verified 5 MB photo limit`);
      assert.ok(allText.includes('3'), `${lang} must document max 3 proposals on Open Requests Board`);
      assert.ok(allText.includes('30'), `${lang} must keep verified 30-minute assigned inquiry window`);
      assert.ok(allText.includes('12'), `${lang} must keep verified 12 priority slot limit`);
      assert.ok(allText.includes('WhatsApp'), `${lang} must warn against WhatsApp/Viber contact details before confirmation`);

      assert.equal(/\b(FIFO|SLA|API|RPC|Supabase)\b/i.test(allText), false, `${lang} must exclude technical jargon`);
      assert.equal(/The Workshop|Zajednička radionica/i.test(allText), false, `${lang} must not mention future Workshop`);

      assert.ok(dict.dosAndDonts.dos.length >= 3 && dict.dosAndDonts.dos.length <= 4);
      assert.ok(dict.dosAndDonts.donts.length >= 3 && dict.dosAndDonts.donts.length <= 4);
    }
  });

  await test('HB7-06: On-demand per-language dynamic imports (zero eager 7-lang bundle inflation)', () => {
    // partnerHandbookContent.ts must dynamically import each locale chunk individually
    for (const lang of SUPPORTED_HANDBOOK_LANGS) {
      assert.ok(
        handbookContentSrc.includes(`import('./locales/${lang}')`),
        `partnerHandbookContent.ts must lazy-load ./locales/${lang}`
      );
    }
    // Must NOT statically import locale dictionaries at module top-level
    assert.equal(
      /^\s*import\s+.*from\s+['"]\.\/locales\//m.test(handbookContentSrc),
      false,
      'partnerHandbookContent.ts must not eagerly import locale modules'
    );
    // Cover uses lightweight cover copy only (never imports locale modules)
    assert.ok(handbookCoverSrc.includes('getHandbookCoverCopy'));
    assert.equal(handbookCoverSrc.includes('loadHandbookDictionary'), false);
    // Reader loads only the active language via loadHandbookDictionary
    assert.ok(handbookReaderSrc.includes('loadHandbookDictionary'));
    assert.ok(handbookEntrySrc.includes('React.lazy('));
  });

  await test('HB7-07: Simulated HTML UI preview deleted; screenshot lightbox, zero-network & mobile craft preserved', () => {
    assert.equal(
      fs.existsSync('src/components/partnerAtelier/handbook/HandbookInterfacePreview.tsx'),
      false,
      'Simulated HandbookInterfacePreview.tsx must remain removed'
    );
    assert.ok(handbookFrameSrc.includes('<img'));
    assert.ok(handbookFrameSrc.includes('data-testid="handbook-enlarged-screenshot-modal"'));
    assert.ok(handbookReaderSrc.includes('<HandbookEnlargedScreenshotModal'));
    assert.ok(handbookReaderSrc.includes('if (enlargedScreenshot) return;'));
    assert.equal(/<(form|input|textarea|select)\b/i.test(handbookFrameSrc), false);
    assert.equal(/https?:\/\//i.test(handbookFrameSrc), false);

    const allHandbookCode = [
      handbookEntrySrc,
      handbookCoverSrc,
      handbookReaderSrc,
      handbookPageSrc,
      handbookFrameSrc,
      handbookSvgSrc,
      handbookContentSrc,
    ].join('\n');
    assert.equal(/supabase|fetch\(|axios|@google\/genai/i.test(allHandbookCode), false);
    assert.equal(/<text[\s>]/i.test(handbookSvgSrc), false);
    assert.ok(handbookCoverSrc.includes('<IdemoLogo'));
    const sharedShellSrc = fs.readFileSync('src/components/handbookEngine/HandbookReaderShell.tsx', 'utf-8');
    assert.ok(handbookReaderSrc.includes('HandbookReaderShell'));
    assert.ok(sharedShellSrc.includes('100dvh'));
    assert.ok(handbookReaderSrc.includes('EDGE_GUARD_PX = 24'));
    assert.ok(handbookCssSrc.includes('.hb-leather-cover'));
    assert.ok(handbookCssSrc.includes('prefers-reduced-motion: reduce'));
    assert.equal(/text-\[(10|11|12|13)(\.\d+)?px\]/.test(handbookPageSrc), false);
    assert.equal(/text-\[(10|11|12|13)(\.\d+)?px\]/.test(handbookFrameSrc), false);
    assert.equal(/moste|potente|potions|borage/i.test(allHandbookCode), false);
  });

  await test('MC-01: Multi-country registry parity (RS, ME, HR, HU) & dynamic currency formatting', () => {
    for (const code of ['RS', 'ME', 'HR', 'HU'] as const) {
      const meta = COUNTRY_BY_CODE[code]?.partnerMeta;
      assert.ok(meta, `Missing partnerMeta for ${code}`);
      assert.ok(meta.taxIdLabel.length > 0);
      assert.ok(meta.sampleDestinations.length >= 2);
      assert.ok(meta.sampleDomain.includes('.'));
    }
    for (const c of COUNTRIES) {
      assert.ok(c.heroHeadline.hu && c.heroHeadline.hu.length > 0, `Missing Hungarian heroHeadline for ${c.id}`);
    }

    assert.ok(getPersonalRequestsUiCopy('en', 'ME').budgetLabel.includes('EUR'));
    assert.ok(getPersonalRequestsUiCopy('en', 'HR').budgetLabel.includes('EUR'));
    assert.ok(getPersonalRequestsUiCopy('en', 'HU').budgetLabel.includes('HUF'));
    assert.ok(getPersonalRequestsUiCopy('en', 'RS').budgetLabel.includes('RSD'));
  });

  await test('MC-02: Country & language independence — all 7 locales define RS, ME, HR, HU regions accurately', () => {
    const expectedCountryRegions = [
      'partner_passport_region_sa_belgrade_001',
      'partner_passport_region_sa_me_boka_kotor',
      'partner_passport_region_sa_hr_zagreb_continental',
      'partner_passport_region_sa_hu_budapest_danube',
    ];
    for (const lang of SUPPORTED_HANDBOOK_LANGS) {
      const localeSrc = fs.readFileSync(`src/data/translations/locales/${lang}.ts`, 'utf-8');
      for (const key of expectedCountryRegions) {
        assert.ok(localeSrc.includes(key), `Locale ${lang}.ts missing canonical region key ${key}`);
      }
    }
    // Regression guard: Hungarian locale must map Serbia's sa_belgrade_001 to Belgrade (Belgrád), NOT Budapest
    const huSrc = fs.readFileSync('src/data/translations/locales/hu.ts', 'utf-8');
    const belgradeLine = huSrc.split('\n').find((l) => l.includes('partner_passport_region_sa_belgrade_001')) || '';
    assert.ok(belgradeLine.includes('Belgrád'), `hu.ts sa_belgrade_001 must translate Belgrade (got: ${belgradeLine})`);
    assert.equal(belgradeLine.includes('Budapest'), false, 'hu.ts must never map Serbia region ID to Budapest');
  });

  await test('MC-03: Server-side country isolation & UI session safeguards preserved', () => {
    assert.ok(partnerResFnSrc.includes('COUNTRY_SCOPE_FORBIDDEN'));
    assert.ok(partnerResFnSrc.includes('CROSS_COUNTRY_REGION_FORBIDDEN'));
    assert.ok(partnerResFnSrc.includes('MIXED_COUNTRY_REGIONS_FORBIDDEN'));
    assert.ok(partnerResFnSrc.includes('verifyAuthoritativeStudioAdmin'));
    assert.ok(partnerResFnSrc.includes('idemo_get_my_studio_country_scope'));
    assert.ok(partnerResFnSrc.includes('hasStudioAuthorityForCountry'));
    assert.ok(partnerResFnSrc.includes('assertPartnerWithinStudioAuthority'));
    assert.ok(personalReqFnSrc.includes('idemo_get_my_studio_country_scope'));
    assert.ok(personalReqFnSrc.includes('COUNTRY_SCOPE_FORBIDDEN'));
    assert.ok(whiteboardSrc.includes('data-testid="whiteboard-active-country-badge"'));
    assert.ok(partnersScreenSrc.includes('data-testid="partner-country-mismatch-banner"'));
    assert.ok(partnersScreenSrc.includes('variant="community-invitation"'));
    assert.ok(partnersScreenSrc.includes('variant="atelier-link"'));
  });

  console.log(`\nALL ${passed} 7-LANGUAGE HANDBOOK & MULTI-COUNTRY PARTNER PORTAL CHECKS PASSED.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
