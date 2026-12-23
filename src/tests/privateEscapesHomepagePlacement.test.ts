/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES HOMEPAGE PLACEMENT VERIFICATION SUITE (PART 1)
 *
 * Verifies:
 *  1. Exact homepage ordering in src/App.tsx:
 *     "Make a personal request" -> PrivateEscapesHomeCard -> "Curator's Picks"
 *     with zero duplicate trigger and Curator's Picks untouched.
 *  2. Zero layout space (empty DOM markup) when no eligible offers exist.
 *  3. Dynamic offer count, dynamic max discount, and earliest-expiring
 *     eligible offer artwork selection (publication_end_at with stay_window_end fallback).
 *  4. Exact Creator-approved English copy & complete 7-language coverage across
 *     all 4 countries (RS, ME, HR, HU) and all 6 approved generic artworks.
 *  5. Strict Stage 1 anonymity when projecting publication_end_at.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  PrivateEscapesHomeCard,
  buildPrivateEscapesHomeCardSummary,
  selectEarliestExpiringPrivateEscapeOffer,
} from '../components/PrivateEscapesHomeCard';
import {
  type PublicPrivateEscapeCardPreview,
  type SupportedLang,
  getPrivateEscapeArtworkUrl,
} from '../lib/privateEscapesConfig';
import { getPrivateEscapesVisitorCopy } from '../lib/privateEscapesVisitorCopy';
import {
  FORBIDDEN_PUBLIC_KEYS,
  projectPublicPrivateEscapeCard,
} from '../../supabase/functions/private_escapes/commercial';

let passed = 0;
let failed = 0;

function runTest(id: string, name: string, fn: () => void) {
  try {
    fn();
    console.log(`  PASS [${id}] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  FAIL [${id}] ${name}`);
    console.error(`       ${err?.stack || err?.message || err}`);
    failed++;
  }
}

function makeOffer(overrides: Partial<PublicPrivateEscapeCardPreview>): PublicPrivateEscapeCardPreview {
  return {
    offer_id: '00000000-0000-4000-8000-000000000001',
    public_code: 'PE-RS-100001',
    country_code: 'RS',
    region_code: 'rs_northern_serbia',
    experience_category: 'thermal_wellness',
    discount_percent: 30,
    duration_nights: 2,
    day_spa_access_duration_minutes: null,
    day_spa_access_label: null,
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'half_board',
    inclusions: ['unlimited_thermal_spa'],
    stay_window_start: '2026-07-01',
    stay_window_end: '2026-07-31',
    availability_pattern: 'selected_dates',
    ...overrides,
  };
}

console.log('IDEMO — Private Escapes Homepage Placement Verification (Part 1)');

runTest('HP-01', 'Exact homepage placement: Make a personal request -> PrivateEscapesHomeCard -> Curator’s Picks', () => {
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const personalReqIdx = appSrc.indexOf('data-testid="welcome-personal-request-cta"');
  const homeCardIdx = appSrc.indexOf('<PrivateEscapesHomeCard');
  const curatorsPicksIdx = appSrc.indexOf('id="recommendations-section"');
  const legacyTriggerCount = (appSrc.match(/data-testid="home-private-escapes-trigger"/g) || []).length;

  assert.ok(personalReqIdx > 0, 'welcome-personal-request-cta must exist in src/App.tsx');
  assert.ok(homeCardIdx > personalReqIdx, 'PrivateEscapesHomeCard must render immediately below Make a personal request');
  assert.ok(curatorsPicksIdx > homeCardIdx, 'PrivateEscapesHomeCard must render immediately above Curator’s Picks');
  assert.equal(legacyTriggerCount, 0, 'Legacy inline home-private-escapes-trigger must not remain duplicated in src/App.tsx');
});

runTest('HP-02', 'Zero layout space (empty DOM markup) when no eligible offers exist', () => {
  assert.equal(buildPrivateEscapesHomeCardSummary([]), null);
  const html = renderToStaticMarkup(
    React.createElement(PrivateEscapesHomeCard, {
      offers: [],
      language: 'en',
      onOpen: () => {},
    })
  );
  assert.equal(html, '', 'Empty offer list must render zero DOM elements and zero layout space');
});

runTest('HP-03', 'Dynamic offer count, max discount, and earliest-expiring artwork (publication_end_at priority + stay_window_end fallback)', () => {
  const offerMountainLater = makeOffer({
    offer_id: 'offer-mountain',
    public_code: 'PE-RS-100001',
    experience_category: 'mountain_retreat',
    discount_percent: 40,
    stay_window_end: '2026-07-10',
    publication_end_at: '2026-06-28T23:59:59Z',
  });
  const offerCoastalEarliest = makeOffer({
    offer_id: 'offer-coastal',
    public_code: 'PE-RS-100002',
    experience_category: 'coastal_escape',
    discount_percent: 25,
    stay_window_end: '2026-08-30',
    publication_end_at: '2026-06-15T12:00:00Z',
  });
  const offerUrbanMiddle = makeOffer({
    offer_id: 'offer-urban',
    public_code: 'PE-RS-100003',
    experience_category: 'luxury_city_sanctuary',
    discount_percent: 32,
    stay_window_end: '2026-07-20',
    publication_end_at: '2026-06-20T18:00:00Z',
  });

  const summary = buildPrivateEscapesHomeCardSummary([
    offerMountainLater,
    offerCoastalEarliest,
    offerUrbanMiddle,
  ]);
  assert.ok(summary);
  assert.equal(summary.offerCount, 3);
  assert.equal(summary.maxDiscount, 40);
  assert.equal(summary.earliestOffer.offer_id, 'offer-coastal');
  assert.equal(summary.artworkUrl, '/assets/private-escapes/coastal.webp');

  // Fallback to stay_window_end when publication_end_at is omitted
  const earliestFallback = selectEarliestExpiringPrivateEscapeOffer([
    makeOffer({ offer_id: 'late', experience_category: 'thermal_wellness', stay_window_end: '2026-09-01' }),
    makeOffer({ offer_id: 'soon', experience_category: 'day_spa_escape', stay_window_end: '2026-07-05' }),
  ]);
  assert.equal(earliestFallback?.offer_id, 'soon');
  assert.equal(getPrivateEscapeArtworkUrl(earliestFallback?.experience_category), '/assets/private-escapes/day-spa.webp');
});

runTest('HP-04', 'Rendered card matches Creator-approved English copy, ivory/champagne/oxblood styling, and 6 approved artworks', () => {
  const offers = [
    makeOffer({ offer_id: '1', experience_category: 'thermal_wellness', discount_percent: 40, publication_end_at: '2026-06-18T00:00:00Z' }),
    makeOffer({ offer_id: '2', experience_category: 'mountain_retreat', discount_percent: 25, publication_end_at: '2026-06-25T00:00:00Z' }),
    makeOffer({ offer_id: '3', experience_category: 'luxury_city_sanctuary', discount_percent: 35, publication_end_at: '2026-06-30T00:00:00Z' }),
  ];

  const html = renderToStaticMarkup(
    React.createElement(PrivateEscapesHomeCard, {
      offers,
      language: 'en',
      onOpen: () => {},
    })
  );

  assert.ok(html.includes('Private Escapes'), 'Heading must include Private Escapes');
  assert.ok(html.includes('Exceptional stays. Privately offered.'), 'Subtitle must match approved English copy');
  assert.ok(html.includes('3 available · Up to 40% savings'), 'Meta line must match exact dynamic count & max discount');
  assert.ok(html.includes('bg-[#FAF9F5]'), 'Card must use ivory background');
  assert.ok(html.includes('border-[#D4B886]/75'), 'Card must use subtle champagne border');
  assert.ok(html.includes('font-serif'), 'Heading must use Playfair Display serif');
  assert.ok(html.includes('text-[#800020]'), 'Heading and arrow must use oxblood accent');
  assert.ok(html.includes('/assets/private-escapes/thermal.webp'), 'Left thumbnail must render earliest-expiring approved artwork');

  // Verify all 6 approved generic artwork files exist on disk
  const approvedFiles = [
    'thermal.webp',
    'romantic.webp',
    'day-spa.webp',
    'mountain.webp',
    'coastal.webp',
    'urban.webp',
  ];
  for (const filename of approvedFiles) {
    const absPath = path.resolve(process.cwd(), 'public/assets/private-escapes', filename);
    assert.ok(fs.existsSync(absPath), `Approved artwork missing on disk: ${filename}`);
  }
});

runTest('HP-05', 'All 7 languages (en, sr, de, es, hu, ru, zh) & all 4 countries (RS, ME, HR, HU) render cleanly', () => {
  const languages: SupportedLang[] = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];
  const countries = ['RS', 'ME', 'HR', 'HU'] as const;

  for (const lang of languages) {
    const copy = getPrivateEscapesVisitorCopy(lang);
    assert.ok(copy.homeCardTitle.trim().length > 0, `Missing homeCardTitle for ${lang}`);
    assert.ok(copy.homeCardSubtitle.trim().length > 0, `Missing homeCardSubtitle for ${lang}`);
    const meta = copy.homeCardMeta(3, 40);
    assert.ok(meta.includes('3') && meta.includes('40%'), `Meta line must contain count and discount for ${lang}: ${meta}`);

    const html = renderToStaticMarkup(
      React.createElement(PrivateEscapesHomeCard, {
        offers: [
          makeOffer({
            country_code: countries[languages.indexOf(lang) % countries.length],
            discount_percent: 40,
            experience_category: 'boutique_heritage',
          }),
        ],
        language: lang,
        onOpen: () => {},
      })
    );
    assert.ok(html.includes(copy.homeCardTitle), `Rendered card missing localized title for ${lang}`);
    assert.ok(html.includes(copy.homeCardSubtitle), `Rendered card missing localized subtitle for ${lang}`);
  }
});

runTest('HP-06', 'Stage 1 projection includes publication_end_at while strictly blocking all forbidden private keys', () => {
  const projected = projectPublicPrivateEscapeCard({
    id: 'offer-anon-1',
    public_code: 'PE-RS-900001',
    country_code: 'RS',
    region_code: 'rs_northern_serbia',
    experience_category: 'thermal_wellness',
    discount_percent: 40,
    duration_nights: 2,
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'half_board',
    inclusions: ['unlimited_thermal_spa'],
    stay_window_start: '2026-07-01',
    stay_window_end: '2026-07-31',
    availability_pattern: 'selected_dates',
    publication_end_at: '2026-06-25T23:59:59Z',
    partner_id: 'secret-partner-id',
    property_name: 'Secret Hotel',
    regular_price_minor: 50000,
    preferential_price_minor: 30000,
    internal_hotel_ref: 'CONFIDENTIAL-1',
    reservation_email: 'desk@secret.example',
  });

  assert.equal(projected.publication_end_at, '2026-06-25T23:59:59Z');
  for (const forbidden of FORBIDDEN_PUBLIC_KEYS) {
    assert.equal(forbidden in projected, false, `Forbidden key leaked: ${forbidden}`);
  }
});

console.log(`\nResult: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
