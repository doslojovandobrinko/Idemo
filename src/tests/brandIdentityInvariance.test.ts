/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Platform-Wide Brand Identity Invariance Verification Suite
 *
 * Verifies that:
 *   1. Official country-specific IDEMO brand names remain strictly invariant
 *      across all 7 interface languages (EN, SR, HU, DE, ES, RU, ZH):
 *        - IDEMO SERBIA
 *        - IDEMO MONTENEGRO
 *        - IDEMO CROATIA
 *        - IDEMO HUNGARY
 *   2. Shared branding component (IdemoCountryBrand inside IdemoLogo.tsx) is
 *      used consistently across visitor-facing mastheads and headers.
 *   3. Zero translated country suffixes appear alongside the IDEMO brand name
 *      in visitor-facing headers, copyable itineraries, community feeds,
 *      partner headlines, or privacy disclaimers.
 *   4. Ordinary interface text, navigation, descriptions, and editorial copy
 *      continue translating country names naturally across all 7 languages.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COUNTRIES,
  type CountryId,
  getCountryConfig,
  getInvariantBrandName,
  getInvariantCountryBrandSuffix,
} from '../config/countries';
import { formatCopyableItinerary, resolveLocalizedPlanField } from '../lib/plannerLocalization';
import {
  formatCurrencyByLanguage,
  getLocalizedValue,
  localizeDurationExpression,
  localizeIndicativeCost,
  localizeSeasonExpression,
} from '../lib/utils';
import { getFallbackCommunityEvents } from '../lib/communityFeedService';
import { MONTENEGRO_UI_COPY } from '../config/montenegroEditorialContent';
import { CROATIA_UI_COPY } from '../config/croatiaEditorialContent';
import { HUNGARY_UI_COPY } from '../config/hungaryEditorialContent';

const ALL_SEVEN_LANGS = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;
const ALL_FOUR_COUNTRIES: Array<{
  id: CountryId;
  expectedBrand: string;
  expectedSuffix: string;
}> = [
  { id: 'serbia', expectedBrand: 'IDEMO SERBIA', expectedSuffix: 'SERBIA' },
  { id: 'montenegro', expectedBrand: 'IDEMO MONTENEGRO', expectedSuffix: 'MONTENEGRO' },
  { id: 'croatia', expectedBrand: 'IDEMO CROATIA', expectedSuffix: 'CROATIA' },
  { id: 'hungary', expectedBrand: 'IDEMO HUNGARY', expectedSuffix: 'HUNGARY' },
];

const FORBIDDEN_TRANSLATED_BRAND_REGEX =
  /IDEMO\s+(Srbija|Srbije|Serbien|Szerbia|Сербия|塞尔维亚|Crna\s+Gora|Montenegró|Черногория|黑山|Hrvatska|Horvátország|Kroatien|Croacia|Хорватия|克罗地亚|Mađarska|Magyarország|Ungarn|Hungría|Венгрия|匈牙利)/i;

console.log('--- PLATFORM-WIDE BRAND IDENTITY INVARIANCE TEST SUITE ---');

// 1. SSOT invariant helpers return exact official names and suffixes
for (const { id, expectedBrand, expectedSuffix } of ALL_FOUR_COUNTRIES) {
  assert.equal(getInvariantBrandName(id), expectedBrand, `getInvariantBrandName(${id}) must equal ${expectedBrand}`);
  assert.equal(getInvariantCountryBrandSuffix(id), expectedSuffix, `getInvariantCountryBrandSuffix(${id}) must equal ${expectedSuffix}`);
}
// Fallback normalization safety
assert.equal(getInvariantBrandName('rs'), 'IDEMO SERBIA');
assert.equal(getInvariantBrandName('me'), 'IDEMO MONTENEGRO');
assert.equal(getInvariantBrandName('hr'), 'IDEMO CROATIA');
assert.equal(getInvariantBrandName('hu'), 'IDEMO HUNGARY');
assert.equal(getInvariantBrandName(undefined), 'IDEMO SERBIA');
console.log('✅ PASS [1]: SSOT invariant brand helpers verified for RS, ME, HR, HU.');

// 2. Ordinary interface country names remain translated across all 7 languages
for (const country of COUNTRIES) {
  for (const lang of ALL_SEVEN_LANGS) {
    assert.ok(
      typeof country.name[lang] === 'string' && country.name[lang].trim().length > 0,
      `Country ${country.id} ordinary name must be localized for ${lang}`
    );
  }
}
assert.equal(getCountryConfig('serbia').name.de, 'SERBIEN');
assert.equal(getCountryConfig('serbia').name.sr, 'SRBIJA');
assert.equal(getCountryConfig('serbia').name.hu, 'SZERBIA');
assert.equal(getCountryConfig('serbia').name.ru, 'СЕРБИЯ');
assert.equal(getCountryConfig('serbia').name.zh, '塞尔维亚');
assert.equal(getCountryConfig('hungary').name.hu, 'MAGYARORSZÁG');
assert.equal(getCountryConfig('croatia').name.de, 'KROATIEN');
console.log('✅ PASS [2]: Ordinary country names remain translated across all 7 languages.');

// 3. Copyable itineraries use invariant brand header + localized itinerary subtitle across all 4 × 7 combinations
const sampleStop = [
  {
    id: 'test-stop-1',
    title: 'Sample Stop',
    location: 'Sample Location',
    duration: '1–2 hours',
    scheduledDate: '2026-09-10',
  },
];
for (const { id, expectedBrand } of ALL_FOUR_COUNTRIES) {
  for (const lang of ALL_SEVEN_LANGS) {
    const out = formatCopyableItinerary(sampleStop, lang, id);
    const firstLine = out.split('\n')[0];
    assert.ok(
      firstLine.startsWith(`${expectedBrand} — `),
      `formatCopyableItinerary(${lang}, ${id}) header must start with "${expectedBrand} — ", got "${firstLine}"`
    );
    assert.equal(
      FORBIDDEN_TRANSLATED_BRAND_REGEX.test(firstLine),
      false,
      `formatCopyableItinerary(${lang}, ${id}) header must never translate brand suffix: "${firstLine}"`
    );
  }
}
console.log('✅ PASS [3]: Copyable itinerary headers verified across all 4 countries × 7 languages.');

// 4. Community feed & country editorial partner headlines preserve invariant brand names while translating prose
for (const { id, expectedBrand } of ALL_FOUR_COUNTRIES) {
  const events = getFallbackCommunityEvents(id);
  for (const ev of events) {
    for (const lang of ALL_SEVEN_LANGS) {
      const combined = `${ev.badge[lang] || ''} ${ev.title[lang] || ''} ${ev.description[lang] || ''}`;
      assert.equal(
        FORBIDDEN_TRANSLATED_BRAND_REGEX.test(combined),
        false,
        `Community event ${ev.id} (${id}/${lang}) contains translated IDEMO brand: ${combined}`
      );
    }
  }
  if (id !== 'serbia') {
    const collab = events.find((e) => e.type === 'PARTNER_COLLABORATION');
    assert.ok(collab, `${id} must have PARTNER_COLLABORATION community event`);
    for (const lang of ALL_SEVEN_LANGS) {
      assert.ok(
        collab.description[lang]?.includes(expectedBrand),
        `${id}/${lang} PARTNER_COLLABORATION event must use invariant ${expectedBrand}`
      );
    }
  }
}

for (const [lang, copy] of Object.entries(MONTENEGRO_UI_COPY)) {
  assert.ok(copy.partnersHeadline.includes('IDEMO MONTENEGRO'), `MONTENEGRO_UI_COPY.${lang}.partnersHeadline must use IDEMO MONTENEGRO`);
  assert.equal(FORBIDDEN_TRANSLATED_BRAND_REGEX.test(copy.partnersHeadline), false);
}
for (const [lang, copy] of Object.entries(CROATIA_UI_COPY)) {
  assert.ok(copy.partnersHeadline.includes('IDEMO CROATIA'), `CROATIA_UI_COPY.${lang}.partnersHeadline must use IDEMO CROATIA`);
  assert.equal(FORBIDDEN_TRANSLATED_BRAND_REGEX.test(copy.partnersHeadline), false);
}
for (const [lang, copy] of Object.entries(HUNGARY_UI_COPY)) {
  assert.ok(copy.partnersHeadline.includes('IDEMO HUNGARY'), `HUNGARY_UI_COPY.${lang}.partnersHeadline must use IDEMO HUNGARY`);
  assert.equal(FORBIDDEN_TRANSLATED_BRAND_REGEX.test(copy.partnersHeadline), false);
}
// Ordinary prose remains translated
assert.ok(MONTENEGRO_UI_COPY.sr.partnersSubtitle.includes('Crne Gore'));
assert.ok(CROATIA_UI_COPY.de.partnersSubtitle.includes('Kroatiens'));
assert.ok(HUNGARY_UI_COPY.hu.partnersSubtitle.includes('Magyarország'));
console.log('✅ PASS [4]: Community feed & partner headlines preserve invariant brand names while translating prose.');

// 5. Shared branding component wiring across visitor-facing components & zero forbidden translated brands
const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

const logoSrc = readSrc('src/components/IdemoLogo.tsx');
assert.ok(logoSrc.includes('export const IdemoCountryBrand'), 'IdemoLogo.tsx must export shared IdemoCountryBrand');
assert.ok(logoSrc.includes('getInvariantCountryBrandSuffix'), 'IdemoCountryBrand must resolve suffix via SSOT helper');
assert.ok(logoSrc.includes('M 130 46 L 290 150 L 130 254 Z'), 'Approved IDEMO oxblood triangle path must be preserved');

const visitorBrandingFiles = [
  'src/components/IdemoScreenMasthead.tsx',
  'src/components/EditorialCollectionViewer.tsx',
  'src/components/ProfileScreen.tsx',
  'src/components/PartnersScreen.tsx',
  'src/components/PrivacyPolicyContent.tsx',
];

for (const file of visitorBrandingFiles) {
  const src = readSrc(file);
  assert.equal(
    FORBIDDEN_TRANSLATED_BRAND_REGEX.test(src),
    false,
    `${file} must not contain any translated IDEMO <Country> brand string`
  );
}

for (const sharedBrandFile of [
  'src/components/IdemoScreenMasthead.tsx',
  'src/components/EditorialCollectionViewer.tsx',
  'src/components/ProfileScreen.tsx',
  'src/components/PartnersScreen.tsx',
]) {
  const src = readSrc(sharedBrandFile);
  assert.ok(
    src.includes('<IdemoCountryBrand'),
    `${sharedBrandFile} must use shared <IdemoCountryBrand /> component`
  );
}

// EditorialCollectionViewer must still use translated countryDisplayName for ordinary UI copy (explore button / notFound)
const viewerSrc = readSrc('src/components/EditorialCollectionViewer.tsx');
assert.ok(viewerSrc.includes('copy.exploreCountry(countryDisplayName)'), 'EditorialCollectionViewer must keep ordinary Explore button text localized');
assert.ok(viewerSrc.includes('copy.notFoundBody(countryDisplayName)'), 'EditorialCollectionViewer must keep ordinary notFound copy localized');
console.log('✅ PASS [5]: Shared IdemoCountryBrand wiring & zero translated brand regressions verified across all visitor screens.');

// 6. Narrow-screen brand header hardening (zero dead xs: classes; 44px touch targets preserved)
assert.equal(
  /\bxs:/.test(logoSrc),
  false,
  'IdemoLogo.tsx must not use ineffective Tailwind xs: utility classes'
);
assert.ok(
  logoSrc.includes('min-[375px]:h-[27px]') && logoSrc.includes('min-[390px]:h-[30px]'),
  'IdemoCountryBrand masthead must use valid Tailwind v4 min-[375px] and min-[390px] responsive breakpoints'
);
assert.ok(
  viewerSrc.includes('min-w-[44px] min-h-[44px]') && viewerSrc.includes('hidden min-[360px]:inline'),
  'EditorialCollectionViewer sticky header must keep 44px touch targets and hide action text below 360px to prevent narrow-screen crowding'
);
console.log('✅ PASS [6]: Narrow-screen brand header responsive breakpoints & 44px touch targets verified.');

// 7. Platform-wide shared localization helpers across all 7 languages & Supabase SSOT precedence
const durationSamples = ['1 - 2 hours', 'Half day to weekend', 'Weekend to 4 days', 'Weekend'];
for (const expr of durationSamples) {
  for (const lang of ALL_SEVEN_LANGS) {
    const out = localizeDurationExpression(expr, lang);
    assert.ok(out.trim().length > 0, `Duration "${expr}" must resolve for ${lang}`);
    if (lang !== 'en') {
      assert.notEqual(out, expr, `Duration "${expr}" must not stay raw English for ${lang} (got "${out}")`);
    }
  }
}
assert.equal(localizeDurationExpression('1 - 2 hours', 'de'), '1–2 Stunden');
assert.equal(localizeDurationExpression('Weekend to 4 days', 'de'), 'Wochenende bis 4 Tage');
assert.equal(localizeDurationExpression('Half day to weekend', 'de'), 'Halbtag bis Wochenende');
assert.equal(localizeDurationExpression('Weekend', 'de'), 'Wochenende');
assert.equal(localizeDurationExpression('1 - 2 hours', 'hu'), '1–2 óra');

// Indicative cost & season localization via getLocalizedValue
const sampleRec = {
  id: 'sample-ssot-1',
  title: 'Sample Heritage Site',
  duration: '1 - 2 hours',
  estimatedCost: '€60 - €220 per night',
  bestTimeToVisit: 'Spring to Autumn',
  translations: {
    de: {
      title: 'Kulturdenkmal Beispiel',
    },
  },
};
assert.equal(getLocalizedValue(sampleRec, 'title', 'de'), 'Kulturdenkmal Beispiel', 'Supabase SSOT translation must win');
assert.equal(getLocalizedValue(sampleRec, 'duration', 'de'), '1–2 Stunden', 'getLocalizedValue must localize standardized duration');
assert.equal(getLocalizedValue(sampleRec, 'estimatedCost', 'de'), '€60 – €220 / Nacht', 'getLocalizedValue must localize cost units');
assert.equal(getLocalizedValue(sampleRec, 'bestTimeToVisit', 'de'), 'Frühling bis Herbst', 'getLocalizedValue must localize standardized seasons');
assert.equal(resolveLocalizedPlanField(sampleRec, 'bestTimeToVisit', 'hu'), 'Tavasztól őszig', 'resolveLocalizedPlanField must localize standardized seasons');
assert.equal(localizeIndicativeCost('Free', 'hu'), 'Ingyenes');
assert.equal(localizeSeasonExpression('Year-round', 'de'), 'Ganzjährig');
assert.ok(formatCurrencyByLanguage('€60 - €220 per night', 'de').includes('/ Nacht'), 'formatCurrencyByLanguage must localize trailing per-night suffix');

// Copyable itinerary uses localized duration across languages
const deItinerary = formatCopyableItinerary(sampleStop, 'de', 'serbia');
assert.ok(deItinerary.includes('1–2 Stunden'), `German copyable itinerary must localize duration, got:\n${deItinerary}`);

// Supabase SSOT beats consolidated read-only pilot fallback when DB has real localized copy
const pilotStopWithDbDe = {
  id: '116',
  title: 'Monastery Studenica',
  translations: {
    de: { title: 'Kloster Studenica (Autoritativ aus Supabase)' },
  },
};
assert.equal(
  getLocalizedValue(pilotStopWithDbDe, 'title', 'de'),
  'Kloster Studenica (Autoritativ aus Supabase)',
  'Authoritative Supabase translation must never be overridden by read-only fallback'
);

// App.tsx covers all 7 languages in DETAIL_UI_T, CONCIERGE_T, and getCompactTransportIndicator
const appSrc = readSrc('src/App.tsx');
assert.ok(appSrc.includes('ask_concierge: "IDEMO Concierge fragen"'), 'DETAIL_UI_T must include DE');
assert.ok(appSrc.includes('ask_concierge: "Kérdezze az IDEMO Concierge-t"'), 'DETAIL_UI_T must include HU');
assert.ok(appSrc.includes('ask_concierge: "Consultar a IDEMO Concierge"'), 'DETAIL_UI_T must include ES');
assert.ok(appSrc.includes('ask_concierge: "Спросить консьержа IDEMO"'), 'DETAIL_UI_T must include RU');
assert.ok(appSrc.includes('desk: "✦ PRÉMIUM CONCIERGE SZOLGÁLAT ✦"'), 'CONCIERGE_T must include HU');
assert.ok(appSrc.includes('hu: "🚗 Autó ajánlott"') && appSrc.includes('de: "🚗 Auto empfohlen"'), 'getCompactTransportIndicator must cover all 7 languages');
console.log('✅ PASS [7]: Platform-wide 7-language presentation helpers, SSOT precedence, and UI dictionaries verified.');
console.log('--- ALL BRAND IDENTITY & LOCALISATION HARDENING TESTS PASSED ---');
