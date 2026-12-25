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

  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
