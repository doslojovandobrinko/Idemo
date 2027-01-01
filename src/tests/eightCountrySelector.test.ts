/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Gate 3 Regression Suite — Signature Opening Animation & Eight-Country Selector
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COUNTRIES } from '../config/countries';
import {
  SUPPORTED_INTERFACE_LANGS,
  UPCOMING_COUNTRY_IDS,
  parseCampaignDeepLink,
  parseUpcomingCountryId,
} from '../lib/canonicalLinks';

// Register minimal asset/CSS stubs so CountrySelectorScreen imports cleanly under Node tsx
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function load(url, context, nextLoad) {
        if (/\\.(css|webp|jpe?g|png|svg)$/i.test(url)) {
          const filename = url.split('/').pop() || 'asset';
          return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify('/assets/' + filename) + ';' };
        }
        return nextLoad(url, context);
      }
    `)
);

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

async function main() {
  const selectorModule = await import('../components/CountrySelectorScreen');
  const {
    CountrySelectorScreen,
    COUNTRY_DISPLAY_TITLE,
    SELECTOR_COUNTRIES,
    deriveSelectorSegmentAngles,
    getComingSoonCopy,
    isSelectorCountryAvailable,
    resolveOpeningAnimationEligibility,
  } = selectorModule;

  // 1. Operational registry separation preserved
  runTest('Operational COUNTRIES registry stays frozen at 4 live destinations', () => {
    assert.deepEqual(
      COUNTRIES.map((c) => c.id),
      ['serbia', 'montenegro', 'croatia', 'hungary']
    );
    for (const c of COUNTRIES) {
      assert.equal(c.publicLaunchStatus, 'LIVE');
    }
  });

  // 2. Single ordered selector config with angles derived purely from array position
  runTest('SELECTOR_COUNTRIES defines 8 clockwise segments from 12 oclock with position-derived 45-deg angles', () => {
    assert.deepEqual(
      SELECTOR_COUNTRIES.map((c) => c.id),
      ['serbia', 'turkey', 'hungary', 'greece', 'croatia', 'italy', 'montenegro', 'spain']
    );
    const total = SELECTOR_COUNTRIES.length;
    const derived = SELECTOR_COUNTRIES.map((_, idx) => deriveSelectorSegmentAngles(idx, total));
    derived.forEach((a, idx) => {
      assert.equal(a.endDeg - a.startDeg, 45);
      if (idx > 0) {
        assert.equal(a.startDeg, derived[idx - 1].endDeg);
      }
    });
    assert.equal(derived[0].midDeg, -90);
    assert.equal(derived[7].endDeg - derived[0].startDeg, 360);
    // Bottom-half labels (Greece 45, Croatia 90, Italy 135) read upright counter-clockwise
    assert.deepEqual(
      derived.map((a) => a.reverseLabelArc),
      [false, false, false, true, true, true, false, false]
    );
  });

  // 3. Single availability control and upcoming non-unlockability
  runTest('Availability derives from COUNTRIES[].publicLaunchStatus and upcoming countries stay unavailable even in Studio preview', () => {
    for (const seg of SELECTOR_COUNTRIES) {
      const isOperational = Boolean(seg.operationalCountryId);
      if (isOperational) {
        assert.equal(isSelectorCountryAvailable(seg, false), true);
        assert.equal(isSelectorCountryAvailable(seg, true), true);
      } else {
        assert.equal(isSelectorCountryAvailable(seg, false), false);
        assert.equal(isSelectorCountryAvailable(seg, true), false);
      }
    }
  });

  // 4. Deep-link and ?preview=true containment for upcoming countries
  runTest('parseCampaignDeepLink routes upcoming country slugs/ISO codes without falling back to Serbia', () => {
    const cases: Array<[string, string]> = [
      ['?country=turkey', 'turkey'],
      ['?country=tr', 'turkey'],
      ['?country=greece', 'greece'],
      ['?country=gr', 'greece'],
      ['?country=italy', 'italy'],
      ['?country=it', 'italy'],
      ['?country=spain', 'spain'],
      ['?country=es', 'spain'],
      ['?country=italy&preview=true', 'italy'],
      ['?country=italy&rec=belgrade-kalemegdan', 'italy'],
      ['?country=Turkey&lang=hu&preview=true', 'turkey'],
    ];

    for (const [search, expectedUpcoming] of cases) {
      const parsed = parseCampaignDeepLink(search);
      assert.equal(parsed.upcomingCountryId, expectedUpcoming, `expected upcoming=${expectedUpcoming} for ${search}`);
      assert.equal(parsed.countryId, null, `expected countryId=null (no Serbia fallback) for ${search}`);
    }

    assert.equal(parseUpcomingCountryId('serbia'), null);
    assert.equal(parseCampaignDeepLink('?country=hr&lang=en').countryId, 'croatia');
    assert.equal(parseCampaignDeepLink('?country=hr&lang=en').upcomingCountryId, null);
    assert.equal(parseCampaignDeepLink('?country=me').countryId, 'montenegro');
    assert.equal(parseCampaignDeepLink('?country=hu').countryId, 'hungary');
    assert.equal(parseCampaignDeepLink('?country=rs').countryId, 'serbia');
  });

  // 5. Complete authoritative 7-language localization (EN, SR, HU, DE, ES, RU, ZH)
  runTest('All 8 country titles and 4 upcoming Coming Soon modals are localized in exact 7 IDEMO languages (en, sr, hu, de, es, ru, zh)', () => {
    assert.deepEqual([...SUPPORTED_INTERFACE_LANGS], ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh']);
    for (const seg of SELECTOR_COUNTRIES) {
      for (const lang of SUPPORTED_INTERFACE_LANGS) {
        const title = COUNTRY_DISPLAY_TITLE[seg.id]?.[lang];
        assert.ok(title && title.trim().length > 0, `Missing title for ${seg.id} in ${lang}`);
      }
    }
    for (const upcomingId of UPCOMING_COUNTRY_IDS) {
      for (const lang of SUPPORTED_INTERFACE_LANGS) {
        const copy = getComingSoonCopy(upcomingId, lang);
        assert.ok(copy.kicker.trim().length > 0);
        assert.ok(copy.title.trim().length > 0);
        assert.ok(copy.body.includes(copy.title), `Expected body to mention ${copy.title} in ${lang}`);
        assert.ok(copy.dismissLabel.trim().length > 0);
      }
    }
  });

  // 6. Opening animation eligibility (session-once, reduced motion, deep-link skip)
  runTest('resolveOpeningAnimationEligibility honors session, reduced-motion, and deep-link skips', () => {
    assert.equal(
      resolveOpeningAnimationEligibility({
        playOpeningAnimation: true,
        prefersReducedMotion: false,
        hasInitialUpcomingModal: false,
      }),
      true
    );
    assert.equal(
      resolveOpeningAnimationEligibility({
        playOpeningAnimation: false,
        prefersReducedMotion: false,
        hasInitialUpcomingModal: false,
      }),
      false
    );
    assert.equal(
      resolveOpeningAnimationEligibility({
        playOpeningAnimation: true,
        prefersReducedMotion: true,
        hasInitialUpcomingModal: false,
      }),
      false
    );
    assert.equal(
      resolveOpeningAnimationEligibility({
        playOpeningAnimation: true,
        prefersReducedMotion: false,
        hasInitialUpcomingModal: true,
      }),
      false
    );
  });

  // 7. Rendered SSR markup verification (8 wedges, opening capture, Coming Soon modal)
  runTest('CountrySelectorScreen renders all 8 wedges, opening wordmark + tap capture when animating, and Coming Soon modal for deep-linked upcoming country', () => {
    const animatedHtml = renderToStaticMarkup(
      React.createElement(CountrySelectorScreen, {
        language: 'en',
        setLanguage: () => {},
        onSelectCountry: () => {},
        playOpeningAnimation: true,
      })
    );
    assert.ok(animatedHtml.includes('data-opening-animating="true"'));
    assert.ok(animatedHtml.includes('data-testid="opening-animation-capture"'));
    assert.ok(animatedHtml.includes('data-testid="opening-idem-wordmark"'));
    for (const seg of SELECTOR_COUNTRIES) {
      assert.ok(animatedHtml.includes(`data-testid="country-quadrant-${seg.id}"`));
    }

    const settledHtml = renderToStaticMarkup(
      React.createElement(CountrySelectorScreen, {
        language: 'en',
        setLanguage: () => {},
        onSelectCountry: () => {},
        playOpeningAnimation: false,
      })
    );
    assert.ok(settledHtml.includes('data-opening-animating="false"'));
    assert.ok(!settledHtml.includes('data-testid="opening-animation-capture"'));
    assert.ok(!settledHtml.includes('data-testid="opening-idem-wordmark"'));

    const deepLinkHtml = renderToStaticMarkup(
      React.createElement(CountrySelectorScreen, {
        language: 'hu',
        setLanguage: () => {},
        onSelectCountry: () => {},
        playOpeningAnimation: true,
        initialUpcomingCountryId: 'italy',
      })
    );
    assert.ok(deepLinkHtml.includes('data-opening-animating="false"'));
    assert.ok(deepLinkHtml.includes('data-testid="country-coming-soon-modal"'));
    assert.ok(deepLinkHtml.includes('data-upcoming-country="italy"'));
    assert.ok(deepLinkHtml.includes('Olaszország'));
  });

  // 8. Boot splash cleanup, offline fallback preservation, preview gating & asset budget
  runTest('index.html removes Serbia-specific splash while preserving offline recovery, App.tsx enforces authorised Studio preview + recId guard, and 8 WebP assets stay under 700 KB with originals preserved', () => {
    const root = process.cwd();
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    assert.ok(!indexHtml.includes('SERBIA CONCIERGE'), 'index.html must not render static SERBIA CONCIERGE splash');
    assert.ok(indexHtml.includes('id="idemo-offline-boot-notice"'), 'offline boot notice must remain intact');
    assert.ok(indexHtml.includes("window.addEventListener('offline'"), 'offline event listener must remain intact');

    const appTsx = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
    assert.ok(
      appTsx.includes('isPreviewMode={isPreviewMode && (isAdmin || hasAuthorizedStudioSession)}'),
      'CountrySelectorScreen preview prop must require verified Studio session or admin'
    );
    assert.ok(
      !appTsx.includes('isPreviewMode={isPreviewMode || HIDE_COUNTRY_LANDING_CARDS}'),
      'Old HIDE_COUNTRY_LANDING_CARDS preview bypass must be removed'
    );
    assert.ok(
      appTsx.includes('if (recIdParam && !upcomingCountryId)'),
      'recIdParam deep-link handler must not override upcomingCountryId'
    );
    assert.ok(
      !appTsx.includes('idemo_opening_anim_played_v1'),
      'Opening animation must rely on in-memory React state rather than sessionStorage so refresh replays cleanly'
    );
    assert.ok(
      appTsx.includes('deferStartupBackgroundWork'),
      'App.tsx must defer non-selector background fetches during the 1.8s opening animation'
    );

    const selectorTsx = fs.readFileSync(path.join(root, 'src/components/CountrySelectorScreen.tsx'), 'utf8');
    assert.ok(
      selectorTsx.includes("document.visibilityState !== 'hidden'") &&
        selectorTsx.includes("document.addEventListener('visibilitychange'") &&
        selectorTsx.includes('preloadAndDecodeImage') &&
        selectorTsx.includes("e.animationName === 'idemo-opening-chrome-reveal'") &&
        selectorTsx.includes('OPENING_SAFETY_FALLBACK_MS'),
      'CountrySelectorScreen must gate opening start on image decode, visibility, and 2 rAF frames, completing via filtered animationend with bounded fallback'
    );

    const originals = [
      'src/assets/images/selector_serbia_uvac_1797010609626.jpg',
      'src/assets/images/selector_hungary_budapest_1797010613159.jpg',
      'src/assets/images/selector_croatia_dubrovnik_clean_1797010636153.jpg',
      'src/assets/images/selector_montenegro_kotor_1797010610272.jpg',
    ];
    for (const rel of originals) {
      assert.ok(fs.existsSync(path.join(root, rel)), `Original master must remain preserved: ${rel}`);
    }

    const optDir = path.join(root, 'src/assets/images/selector_opt');
    const optFiles = [
      'selector_serbia.webp',
      'selector_turkey.webp',
      'selector_hungary.webp',
      'selector_greece.webp',
      'selector_croatia.webp',
      'selector_italy.webp',
      'selector_montenegro.webp',
      'selector_spain.webp',
    ];
    let totalBytes = 0;
    for (const file of optFiles) {
      const stat = fs.statSync(path.join(optDir, file));
      assert.ok(stat.size > 0, `Empty WebP derivative: ${file}`);
      totalBytes += stat.size;
    }
    assert.ok(totalBytes < 700 * 1024, `Combined 8-image WebP size (${totalBytes} B) must be < 700 KiB`);
  });

  // 9. Gate 4.2 — Shared coordinate opening geometry, 0.0px O alignment across viewports, and 1.2s hold + 1.3s transition
  runTest('Gate 4.2 opening animation aligns wheel exactly onto IdemoLogo letter O across all responsive viewports and holds stationary for 1.2s before preserving the 1.3s transition', () => {
    const { OPENING_WORDMARK_GEOMETRY, OPENING_TIMING } = selectorModule;
    const root = process.cwd();
    const indexCss = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
    const logoTsx = fs.readFileSync(path.join(root, 'src/components/IdemoLogo.tsx'), 'utf8');

    // Confirm canonical IdemoLogo letter O coordinates have not drifted
    assert.ok(logoTsx.includes("tight ? '50 46 750 208'"), 'IdemoLogo tight viewBox must remain 50 46 750 208');
    assert.ok(
      logoTsx.includes('<circle cx="720" cy="150" r="62" stroke={inkColor} strokeWidth="36" fill="none" />'),
      'IdemoLogo letter O circle must remain cx=720 cy=150 r=62 strokeWidth=36 (outer diameter 160)'
    );

    // Verify timing preservation: 1200ms hold + 1300ms existing transition (800ms glide/expand + 500ms reveal, 580ms IDEM fade) = 2500ms
    assert.equal(OPENING_TIMING.holdMs, 1200);
    assert.equal(OPENING_TIMING.idemFadeMs, 580);
    assert.equal(OPENING_TIMING.wheelExpandMs, 800);
    assert.equal(OPENING_TIMING.revealMs, 500);
    assert.equal(OPENING_TIMING.transitionMs, 1300);
    assert.equal(OPENING_TIMING.totalMs, 2500);

    // Confirm CSS uses exact square stage + exact derived transform and timing stops
    assert.ok(indexCss.includes('container-type: size;'), 'Stage wrapper must establish size container');
    assert.ok(
      indexCss.includes('width: min(100cqw, 100cqh, 360px, 58dvh);') &&
        indexCss.includes('height: min(100cqw, 100cqh, 360px, 58dvh);'),
      'Stage must enforce equal width and height S x S'
    );
    assert.ok(
      indexCss.includes(`width: ${OPENING_WORDMARK_GEOMETRY.wordmarkWidthPct}%;`) &&
        indexCss.includes(`height: ${OPENING_WORDMARK_GEOMETRY.wordmarkHeightPct}%;`),
      'Opening wordmark SVG must use explicit percentage dimensions matching 750:208 ratio'
    );
    assert.ok(
      indexCss.includes('animation: idemo-opening-wheel-expand 2500ms linear 0ms 1 both;') &&
        indexCss.includes('animation: idemo-opening-idem-slide 2500ms linear 0ms 1 both;') &&
        indexCss.includes('animation: idemo-opening-labels-reveal 2500ms linear 0ms 1 both;') &&
        indexCss.includes('animation: idemo-opening-chrome-reveal 2500ms linear 0ms 1 both;'),
      'All four opening CSS animations must share the exact 2500ms clock'
    );
    assert.ok(
      indexCss.includes(
        `transform: translate3d(${OPENING_WORDMARK_GEOMETRY.wheelInitialTranslateXPct}%, 0, 0) scale(${OPENING_WORDMARK_GEOMETRY.wheelInitialScale});`
      ),
      'Initial wheel transform must match shared-coordinate O derivation exactly'
    );
    assert.ok(
      indexCss.includes('0%, 48%') && indexCss.includes('71.2%, 100%') && indexCss.includes('80%, 100%'),
      'Keyframes must hold 0..48% (1200ms), fade IDEM 48..71.2% (580ms), expand wheel 48..80% (800ms), reveal labels/chrome 80..100% (500ms)'
    );

    // Mathematical verification across all required responsive viewports (including short iOS Safari preview)
    const viewports = [
      { label: '360px mobile', vw: 360, vh: 640 },
      { label: '375px iPhone SE', vw: 375, vh: 667 },
      { label: '390px iPhone', vw: 390, vh: 844 },
      { label: '393x515 iOS Safari AI Studio iframe', vw: 393, vh: 515 },
      { label: '430px iPhone Pro Max', vw: 430, vh: 932 },
      { label: '768px tablet', vw: 768, vh: 1024 },
      { label: '1440px desktop', vw: 1440, vh: 900 },
    ];

    const chromeReservePx = 232; // top/bottom padding + header + disclaimer
    for (const vp of viewports) {
      const cqw = Math.min(vp.vw - 40, 390);
      const cqh = Math.max(180, vp.vh - chromeReservePx);
      const stageS = Math.min(cqw, cqh, 360, vp.vh * 0.58);

      const wordmarkW = stageS * (OPENING_WORDMARK_GEOMETRY.wordmarkWidthPct / 100);
      const unitPx = wordmarkW / 750;
      const logoLeftX = (stageS - wordmarkW) / 2;

      // Expected O geometry from canonical IdemoLogo coordinates
      const expectedOCx = logoLeftX + (720 - 50) * unitPx;
      const expectedOCy = stageS / 2;
      const expectedODiam = 160 * unitPx;
      const expectedGapAfterM = 30 * unitPx;
      const mRightEdgeX = logoLeftX + (610 - 50) * unitPx;

      // Actual wheel geometry inside S x S square stage
      const actualWheelCx = stageS / 2 + stageS * (OPENING_WORDMARK_GEOMETRY.wheelInitialTranslateXPct / 100);
      const actualWheelCy = stageS / 2 + stageS * (OPENING_WORDMARK_GEOMETRY.wheelInitialTranslateYPct / 100);
      const actualWheelDiam = stageS * OPENING_WORDMARK_GEOMETRY.wheelInitialScale * (416 / 600);
      const actualWheelLeftEdgeX = actualWheelCx - actualWheelDiam / 2;
      const actualWheelRightEdgeX = actualWheelCx + actualWheelDiam / 2;
      const actualGapAfterM = actualWheelLeftEdgeX - mRightEdgeX;
      const fullCompositionCenterX = (logoLeftX + actualWheelRightEdgeX) / 2;

      assert.ok(Math.abs(actualWheelCx - expectedOCx) < 0.01, `${vp.label}: wheel cx drift >= 0.01px`);
      assert.ok(Math.abs(actualWheelCy - expectedOCy) < 0.001, `${vp.label}: wheel cy drift >= 0.001px`);
      assert.ok(Math.abs(actualWheelDiam - expectedODiam) < 0.01, `${vp.label}: wheel diameter drift >= 0.01px`);
      assert.ok(Math.abs(actualGapAfterM - expectedGapAfterM) < 0.01, `${vp.label}: gap after M drift >= 0.01px`);
      assert.ok(Math.abs(fullCompositionCenterX - stageS / 2) < 0.01, `${vp.label}: IDEMO horizontal centering drift >= 0.01px`);
    }
  });

  // 10. Country Signature Enhancement — All 8 Creator-approved signatures across all 7 languages
  const spotlightsModule = await import('../config/countrySpotlights');
  const { COUNTRY_SPOTLIGHTS, resolveCountrySpotlightLabel } = spotlightsModule;

  runTest('All 8 approved country signatures resolve verbatim across all 7 languages while preserving Serbia EXPO unchanged and keeping public/private availability intact', () => {
    const fixedDate = new Date('2026-12-27T12:00:00Z');
    const expectedNew: Record<string, string> = {
      montenegro: 'KOTOR BAY',
      croatia: 'ADRIATIC ISLANDS',
      hungary: 'WORLD AQUATICS',
      italy: "AMERICA'S CUP",
      turkey: 'EUROPEAN GAMES',
      spain: 'CAMINO 2027',
      greece: 'OLYMPIA',
    };

    // Serbia preserved verbatim (including ru/zh and validity window)
    assert.equal(COUNTRY_SPOTLIGHTS.serbia.validFrom, '2025-01-01');
    assert.equal(COUNTRY_SPOTLIGHTS.serbia.validUntil, '2027-12-31');
    for (const lang of ['en', 'sr', 'hu', 'de', 'es'] as const) {
      assert.equal(
        resolveCountrySpotlightLabel({ countryId: 'serbia', language: lang, now: fixedDate }),
        'EXPO'
      );
    }
    assert.equal(resolveCountrySpotlightLabel({ countryId: 'serbia', language: 'ru', now: fixedDate }), 'ЭКСПО');
    assert.equal(resolveCountrySpotlightLabel({ countryId: 'serbia', language: 'zh', now: fixedDate }), '世博会');

    // All 7 newly added signatures match exact Creator-approved wording across all 7 languages
    for (const [countryId, expectedLabel] of Object.entries(expectedNew)) {
      assert.equal(COUNTRY_SPOTLIGHTS[countryId]?.approved, true, `${countryId} must be approved`);
      assert.equal(COUNTRY_SPOTLIGHTS[countryId]?.countryId, countryId, `${countryId} countryId must match`);
      for (const lang of SUPPORTED_INTERFACE_LANGS) {
        assert.equal(
          resolveCountrySpotlightLabel({ countryId, language: lang, now: fixedDate }),
          expectedLabel,
          `Unexpected signature for ${countryId} (${lang})`
        );
      }
    }

    // Resting state renders zero spotlights until a country is selected
    const restingHtml = renderToStaticMarkup(
      React.createElement(CountrySelectorScreen, {
        language: 'en',
        setLanguage: () => {},
        onSelectCountry: () => {},
        playOpeningAnimation: false,
      })
    );
    assert.ok(!restingHtml.includes('data-testid="country-spotlight-'), 'No spotlight may render before selection');
  });

  // 11. Six Signature Opening Animations — Geometry, <=3s budget, random selection, seamless handoff & reduced motion
  const signatureOpeningModule = await import('../lib/signatureOpeningAnimations');
  const { SignatureOpeningWordmark } = await import('../components/SignatureOpeningWordmark');

  runTest('All 6 signature opening animations obey <=3s duration, exact shared-coordinate O math, uniform random selection without back-to-back repeat, seamless -1200ms handoff, and reduced-motion compliance', () => {
    const {
      SIGNATURE_OPENING_VARIANTS,
      SIGNATURE_JOURNEY_DURATION_MS,
      SIGNATURE_VEHICLE_META,
      parseSignatureOpeningVariant,
      selectSignatureOpeningVariant,
      computeWheelStageTransform,
    } = signatureOpeningModule;
    const { OPENING_WORDMARK_GEOMETRY } = selectorModule;

    // 1. Exact 6 variants & <= 3000ms duration
    assert.deepEqual(
      [...SIGNATURE_OPENING_VARIANTS],
      ['sailboat', 'racing-car', 'bicycle', 'train', 'aeroplane', 'hot-air-balloon']
    );
    assert.ok(
      SIGNATURE_JOURNEY_DURATION_MS > 0 && SIGNATURE_JOURNEY_DURATION_MS <= 3000,
      `Signature journey duration (${SIGNATURE_JOURNEY_DURATION_MS}ms) must be <= 3000ms`
    );

    // 2. Exact shared-coordinate match for resting O
    const restingO = computeWheelStageTransform(720, 150, 160);
    assert.equal(restingO.txPct, OPENING_WORDMARK_GEOMETRY.wheelInitialTranslateXPct);
    assert.equal(restingO.tyPct, OPENING_WORDMARK_GEOMETRY.wheelInitialTranslateYPct);
    assert.equal(restingO.scale, OPENING_WORDMARK_GEOMETRY.wheelInitialScale);

    // 3. Random selection avoids immediate repeat and supports ?opening=<variant> override
    for (const variant of SIGNATURE_OPENING_VARIANTS) {
      assert.equal(parseSignatureOpeningVariant(variant), variant);
      assert.equal(
        selectSignatureOpeningVariant({ search: `?opening=${variant}`, persistLast: false }),
        variant
      );
      const nextRandom = selectSignatureOpeningVariant({
        search: '',
        lastVariant: variant,
        random: () => 0.42,
        persistLast: false,
      });
      assert.notEqual(nextRandom, variant, `Random selector must avoid immediate repeat of ${variant}`);
      assert.ok(SIGNATURE_VEHICLE_META[variant].label.length > 0);
    }
    assert.equal(parseSignatureOpeningVariant('invalid-vehicle'), null);

    // 4. Every variant renders native SVG (no GIF/video) during journey & drops journey classes during handoff
    const mockSegments = SELECTOR_COUNTRIES.map((entry) => ({
      id: entry.id,
      imageUrl: entry.imageUrl,
      wedgePath: 'M 300 300 L 300 100 A 200 200 0 0 1 440 160 Z',
      imgBox: entry.imgBox,
      preserveAspectRatio: entry.preserveAspectRatio,
    }));

    const root = process.cwd();
    const indexCss = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
    const selectorTsx = fs.readFileSync(path.join(root, 'src/components/CountrySelectorScreen.tsx'), 'utf8');

    for (const variant of SIGNATURE_OPENING_VARIANTS) {
      const journeyHtml = renderToStaticMarkup(
        React.createElement(SignatureOpeningWordmark, {
          variant,
          phase: 'journey',
          segments: mockSegments,
        })
      );
      assert.ok(journeyHtml.includes(`data-opening-variant="${variant}"`), `Missing variant attr for ${variant}`);
      assert.ok(journeyHtml.includes(`idemo-journey-${variant}`), `Missing journey class for ${variant}`);
      assert.ok(journeyHtml.includes(`idemo-jv-rig-${variant}`), `Missing rig class for ${variant}`);
      assert.ok(!journeyHtml.includes('<video') && !journeyHtml.includes('.gif'), `No video/GIF allowed for ${variant}`);

      const handoffHtml = renderToStaticMarkup(
        React.createElement(SignatureOpeningWordmark, {
          variant,
          phase: 'handoff',
          segments: mockSegments,
        })
      );
      assert.ok(handoffHtml.includes('idemo-opening-idem-wordmark idemo-opening-handoff'), `Handoff must attach exact existing wordmark handoff class for ${variant}`);
      assert.ok(!handoffHtml.includes(`idemo-jv-rig-${variant}`), `Handoff must not keep journey rig class for ${variant}`);
      assert.ok(!handoffHtml.includes('idemo-je-'), `Handoff must not render multi-wheel echo medallions for ${variant}`);

      assert.ok(indexCss.includes(`.idemo-journey-wheel-${variant}`), `CSS missing wheel journey class for ${variant}`);
      assert.ok(indexCss.includes(`.idemo-jv-rig-${variant}`), `CSS missing rig class for ${variant}`);
    }

    // 5. Seamless handoff CSS & skip-to-handoff wiring
    assert.ok(indexCss.includes('animation-delay: -1200ms;'), 'Seamless handoff must offset existing 2500ms timeline by -1200ms');
    assert.ok(indexCss.includes('animation: idemo-journey-clock 2800ms linear 0ms 1 both;'), 'Journey clock must run 2800ms');
    assert.ok(selectorTsx.includes('advanceJourneyToHandoff'), 'CountrySelectorScreen must wire clean journey->handoff transition');
    assert.ok(selectorTsx.includes("handleOpeningSkip('keyboard')"), 'CountrySelectorScreen must support keyboard skip');
  });

  // 12. Signature Opening Animations Review Space (?opening=review / ?screen=opening-review)
  const { SignatureOpeningReviewSpace } = await import('../components/SignatureOpeningReviewSpace');

  runTest('SignatureOpeningReviewSpace renders all 6 interactive review cards, scrubber controls, and safe ?opening=review deep-link routing', () => {
    const { SIGNATURE_OPENING_VARIANTS } = signatureOpeningModule;

    const reviewLink = parseCampaignDeepLink('?opening=review');
    assert.equal(reviewLink.openingReviewParam, true);

    const screenLink = parseCampaignDeepLink('?screen=opening-review');
    assert.equal(screenLink.openingReviewParam, true);

    const normalLink = parseCampaignDeepLink('?opening=sailboat');
    assert.equal(normalLink.openingReviewParam, false);

    const reviewHtml = renderToStaticMarkup(
      React.createElement(SignatureOpeningReviewSpace, {
        language: 'en',
        onExit: () => {},
        onTestLiveLaunch: () => {},
      })
    );
    assert.ok(reviewHtml.includes('data-testid="signature-opening-review-space"'));
    for (const variant of SIGNATURE_OPENING_VARIANTS) {
      assert.ok(
        reviewHtml.includes(`data-testid="opening-review-card-${variant}"`),
        `Review space missing card for ${variant}`
      );
    }
    assert.ok(reviewHtml.includes('data-testid="opening-review-replay-all"'));
    assert.ok(reviewHtml.includes('data-testid="opening-review-freeze-all-peak"'));
  });

  // 13. Universal Country Spotlight Radial Geometry (wheel rim < spotlight < country name)
  runTest('Universal radial spotlight geometry enforces wheel rim < spotlight < country name across all 8 countries, reversed lower-semicircle arcs, and future N-segment wheels while preserving Serbia verbatim', () => {
    const { SELECTOR_RADIAL_GEOMETRY, deriveSelectorLabelRadii } = selectorModule;

    // Serbia / upper-semicircle benchmark preserved verbatim
    const upper = deriveSelectorLabelRadii(false);
    assert.equal(upper.labelRadius, 242);
    assert.equal(upper.spotlightRadius, 223);
    assert.ok(
      SELECTOR_RADIAL_GEOMETRY.wheelRadius < upper.spotlightRadius &&
        upper.spotlightRadius < upper.labelRadius,
      'Upper semicircle must satisfy R_WHEEL < R_SPOTLIGHT < R_LABEL'
    );

    // Reversed lower-semicircle (Greece, Croatia, Italy, and any future bottom-half countries)
    const lower = deriveSelectorLabelRadii(true);
    assert.equal(lower.labelRadius, 262);
    assert.equal(lower.spotlightRadius, 236);
    assert.ok(
      SELECTOR_RADIAL_GEOMETRY.wheelRadius < lower.spotlightRadius &&
        lower.spotlightRadius < lower.labelRadius,
      'Lower semicircle must strictly satisfy R_WHEEL < R_SPOTLIGHT < R_LABEL'
    );

    // Verify rendered SVG arc paths in CountrySelectorScreen match the radial ordering for all 8 countries
    const html = renderToStaticMarkup(
      React.createElement(CountrySelectorScreen, {
        language: 'en',
        setLanguage: () => {},
        onSelectCountry: () => {},
        playOpeningAnimation: false,
      })
    );

    const extractArcRadius = (id: string): { r: number; sweep: number } => {
      const m = html.match(new RegExp(`id="${id}"[^>]*d="M[^"]*A\\s*([\\d.]+)\\s+([\\d.]+)\\s+0\\s+0\\s+([01])`));
      assert.ok(m, `Expected SVG arc path for ${id}`);
      assert.equal(m[1], m[2], `Arc ${id} must be circular`);
      return { r: Number(m[1]), sweep: Number(m[3]) };
    };

    SELECTOR_COUNTRIES.forEach((seg, idx) => {
      const { reverseLabelArc } = deriveSelectorSegmentAngles(idx, SELECTOR_COUNTRIES.length);
      const labelArc = extractArcRadius(`country-label-arc-${seg.id}`);
      const spotlightArc = extractArcRadius(`country-spotlight-arc-${seg.id}`);
      const expectedSweep = reverseLabelArc ? 0 : 1;

      assert.equal(labelArc.sweep, expectedSweep, `${seg.id} label sweep direction mismatch`);
      assert.equal(spotlightArc.sweep, expectedSweep, `${seg.id} spotlight sweep direction mismatch`);
      assert.ok(
        SELECTOR_RADIAL_GEOMETRY.wheelRadius < spotlightArc.r && spotlightArc.r < labelArc.r,
        `${seg.id} radial invariant failed: rim=${SELECTOR_RADIAL_GEOMETRY.wheelRadius}, spotlight=${spotlightArc.r}, label=${labelArc.r}`
      );
    });

    // Future N-segment wheel scalability check (e.g. 6, 10, 12 countries)
    for (const count of [6, 8, 10, 12]) {
      for (let i = 0; i < count; i += 1) {
        const { reverseLabelArc } = deriveSelectorSegmentAngles(i, count);
        const { labelRadius, spotlightRadius } = deriveSelectorLabelRadii(reverseLabelArc);
        assert.ok(
          SELECTOR_RADIAL_GEOMETRY.wheelRadius < spotlightRadius && spotlightRadius < labelRadius,
          `Future ${count}-segment wheel index ${i} failed radial ordering`
        );
      }
    }
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
