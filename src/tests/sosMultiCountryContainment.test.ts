/**
 * Package 1 Regression Suite — Multi-Country SOS & Travel Support Containment
 *
 * Verifies:
 * 1. All 56 country × language combinations (8 destinations × 7 UI languages)
 *    using real React SSR rendering of ConciergeSOSHub.
 * 2. Complete preservation of RS, ME, HR, HU full operational directories.
 * 3. Minimal verified 112-only emergency access for IT, ES, GR (EU 112) and TR (112.gov.tr),
 *    decoupled from UI language, with physical-location scope and zero unverified local data.
 * 4. Fail-closed neutral unavailable fallback for unknown, missing, invalid, ZZ, and future
 *    destinations with zero tel:, zero sms:, zero clipboard actions, and zero assumed 112.
 * 5. Country-switch state resets and guarded SMS / clipboard handlers without placing real calls/SMS.
 */

import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  COUNTRY_TRAVEL_SUPPORT_CONFIG,
  SOS_MINIMAL_UI_STRINGS,
  SOS_UNAVAILABLE_UI_STRINGS,
  VERIFIED_MINIMAL_EMERGENCY_SUPPORT_CONFIG,
  getCountryTravelSupportConfig,
  type FullTravelSupportCountryId,
  type VerifiedMinimalEmergencyCountryId,
} from '../data/countryTravelSupportData';
import {
  ConciergeSOSHub,
  buildParkingSmsIntent,
  createInitialConciergeSosState,
  resolveClipboardCopyPayload,
} from '../components/ConciergeSOSHub';

const UI_LANGUAGES = ['en', 'sr', 'hu', 'es', 'de', 'ru', 'zh'] as const;

const FULL_COUNTRIES: Array<{
  id: FullTravelSupportCountryId;
  iso: string;
  expectedEmergencyNumbers: string[];
  expectedFirstParkingSms: string;
  expectedFirstTaxiDial: string;
  forbiddenTokens: string[];
}> = [
  {
    id: 'serbia',
    iso: 'RS',
    expectedEmergencyNumbers: ['112', '192', '193', '194', '1987'],
    expectedFirstParkingSms: '9111',
    expectedFirstTaxiDial: '19803',
    forbiddenTokens: ['Podgorica', 'Zagreb', 'Budapest', '+382', '+385', '+36'],
  },
  {
    id: 'montenegro',
    iso: 'ME',
    expectedEmergencyNumbers: ['112', '122', '123', '124', '19807', '129'],
    expectedFirstParkingSms: '14551',
    expectedFirstTaxiDial: '+38267019714',
    forbiddenTokens: ['Belgrade', 'Beograd', 'EXPO', 'AMSS', 'Pink Taxi', 'Naxis', '+381', '9111'],
  },
  {
    id: 'croatia',
    iso: 'HR',
    expectedEmergencyNumbers: ['112', '192', '193', '194', '1987', '195'],
    expectedFirstParkingSms: '700101',
    expectedFirstTaxiDial: '+38511717',
    forbiddenTokens: ['Belgrade', 'Beograd', 'EXPO', 'AMSS', 'Pink Taxi', 'Naxis', '+381', '9111'],
  },
  {
    id: 'hungary',
    iso: 'HU',
    expectedEmergencyNumbers: ['112', '107', '105', '104', '188'],
    expectedFirstParkingSms: '+36307630101',
    expectedFirstTaxiDial: '+3612222222',
    forbiddenTokens: ['Belgrade', 'Beograd', 'EXPO', 'AMSS', 'Pink Taxi', 'Naxis', '+381', '9111'],
  },
];

const MINIMAL_112_COUNTRIES: Array<{
  id: VerifiedMinimalEmergencyCountryId;
  iso: string;
  expectedReferenceUrl: string;
  localizedNames: Record<(typeof UI_LANGUAGES)[number], string>;
}> = [
  {
    id: 'italy',
    iso: 'IT',
    expectedReferenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    localizedNames: {
      en: 'Italy',
      sr: 'Italija',
      hu: 'Olaszország',
      es: 'Italia',
      de: 'Italien',
      ru: 'Италия',
      zh: '意大利',
    },
  },
  {
    id: 'spain',
    iso: 'ES',
    expectedReferenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    localizedNames: {
      en: 'Spain',
      sr: 'Španija',
      hu: 'Spanyolország',
      es: 'España',
      de: 'Spanien',
      ru: 'Испания',
      zh: '西班牙',
    },
  },
  {
    id: 'greece',
    iso: 'GR',
    expectedReferenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    localizedNames: {
      en: 'Greece',
      sr: 'Grčka',
      hu: 'Görögország',
      es: 'Grecia',
      de: 'Griechenland',
      ru: 'Греция',
      zh: '希腊',
    },
  },
  {
    id: 'turkey',
    iso: 'TR',
    expectedReferenceUrl: 'https://112.gov.tr/',
    localizedNames: {
      en: 'Turkey',
      sr: 'Turska',
      hu: 'Törökország',
      es: 'Turquía',
      de: 'Türkei',
      ru: 'Турция',
      zh: '土耳其',
    },
  },
];

const FORBIDDEN_CONTAMINATION_TOKENS = [
  '192',
  '193',
  '194',
  '1987',
  'AMSS',
  'EXPO',
  'Belgrade',
  'Beograd',
  'RSD',
  'Pink Taxi',
  'Naxis',
  '+381',
  '+382',
  '+385',
  '+36',
  '9111',
  '9112',
  '9113',
  '9114',
  '14551',
  '700101',
  'Podgorica',
  'Zagreb',
  'Budapest',
  'Embassy of the Federal Republic',
  'Botschaft der Bundesrepublik',
  'Ambasada Savezne Republike',
  'British Embassy',
  'Neznanog Junaka',
  'Kneza Miloša',
  'Hercegovačka',
  'Úri utca',
];

function extractHrefAttributes(html: string): string[] {
  const matches: string[] = [];
  const regex = /href="([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    matches.push(match[1]);
  }
  return matches;
}

function renderHub(countryId: string | null | undefined, language: string): string {
  return renderToStaticMarkup(
    React.createElement(ConciergeSOSHub, {
      selectedCountryId: countryId,
      language,
    })
  );
}

let passedChecks = 0;
function pass(label: string) {
  passedChecks += 1;
  console.log(`PASS [${passedChecks}]: ${label}`);
}

// ---------------------------------------------------------------------------
// 1. Preserve existing 4-country full config contract
// ---------------------------------------------------------------------------
assert.deepEqual(
  Object.keys(COUNTRY_TRAVEL_SUPPORT_CONFIG).sort(),
  ['croatia', 'hungary', 'montenegro', 'serbia'],
  'COUNTRY_TRAVEL_SUPPORT_CONFIG must keep exactly the 4 established full countries'
);
assert.deepEqual(
  Object.keys(VERIFIED_MINIMAL_EMERGENCY_SUPPORT_CONFIG).sort(),
  ['greece', 'italy', 'spain', 'turkey'],
  'VERIFIED_MINIMAL_EMERGENCY_SUPPORT_CONFIG must define exactly IT, ES, GR, TR'
);
pass('Registry keys preserved (4 full countries + 4 minimal verified 112 countries)');

// ---------------------------------------------------------------------------
// 2. Full 56-combination matrix: 4 full countries × 7 languages (28 combinations)
// ---------------------------------------------------------------------------
const matrixResults: string[] = [];

for (const country of FULL_COUNTRIES) {
  const bySlug = getCountryTravelSupportConfig(country.id);
  const byIso = getCountryTravelSupportConfig(country.iso);
  const byLowerIso = getCountryTravelSupportConfig(`  ${country.iso.toLowerCase()}  `);
  assert.equal(bySlug.countryId, country.id);
  assert.equal(byIso?.countryId, country.id);
  assert.equal(byLowerIso?.countryId, country.id);
  assert.deepEqual(
    bySlug.emergencyContacts.map((c) => c.number),
    country.expectedEmergencyNumbers,
    `${country.id} emergency numbers must remain unchanged`
  );
  assert.equal(bySlug.parkingZones[0]?.sms, country.expectedFirstParkingSms);
  assert.equal(bySlug.taxis[0]?.dialNumber, country.expectedFirstTaxiDial);

  for (const lang of UI_LANGUAGES) {
    const html = renderHub(country.id, lang);
    assert.ok(
      html.includes(`data-testid="concierge-sos-hub-${country.id}"`),
      `${country.iso}/${lang}: missing country testid`
    );
    assert.ok(
      html.includes('data-support-tier="full"'),
      `${country.iso}/${lang}: expected full support tier`
    );

    const hrefs = extractHrefAttributes(html);
    const telHrefs = hrefs.filter((h) => h.startsWith('tel:'));
    for (const num of country.expectedEmergencyNumbers) {
      assert.ok(
        telHrefs.includes(`tel:${num}`),
        `${country.iso}/${lang}: missing expected emergency tel:${num}`
      );
    }
    assert.ok(
      telHrefs.includes(`tel:${country.expectedFirstTaxiDial}`),
      `${country.iso}/${lang}: missing expected taxi dial link`
    );
    assert.ok(html.includes('<input'), `${country.iso}/${lang}: parking input missing`);
    assert.ok(html.includes('<select'), `${country.iso}/${lang}: embassy selector missing`);

    for (const forbidden of country.forbiddenTokens) {
      assert.ok(
        !html.includes(forbidden),
        `${country.iso}/${lang}: leaked forbidden foreign token "${forbidden}"`
      );
    }

    matrixResults.push(`${country.iso}/${lang}=PASS(full,tel=${telHrefs.length})`);
  }
}
pass('28/28 full-country combinations (RS, ME, HR, HU × 7 languages) verified unchanged');

// ---------------------------------------------------------------------------
// 3. Full 56-combination matrix: 4 minimal 112 countries × 7 languages (28 combinations)
// ---------------------------------------------------------------------------
for (const country of MINIMAL_112_COUNTRIES) {
  const bySlug = getCountryTravelSupportConfig(country.id);
  const byIso = getCountryTravelSupportConfig(country.iso);
  const byLowerIso = getCountryTravelSupportConfig(` ${country.iso.toLowerCase()} `);
  assert.equal(bySlug.countryId, country.id);
  assert.equal(bySlug.supportTier, 'minimal_emergency_112');
  assert.equal(bySlug.officialReferenceUrl, country.expectedReferenceUrl);
  assert.equal(byIso?.countryId, country.id);
  assert.equal(byLowerIso?.countryId, country.id);
  assert.equal(bySlug.emergencyContacts.length, 1);
  assert.equal(bySlug.emergencyContacts[0].number, '112');
  assert.equal(bySlug.emergencyContacts[0].dialHref, 'tel:112');
  assert.equal(bySlug.parkingZones.length, 0);
  assert.equal(bySlug.taxis.length, 0);
  assert.equal(bySlug.embassies.length, 0);

  for (const lang of UI_LANGUAGES) {
    const html = renderHub(country.id, lang);
    assert.ok(
      html.includes(`data-testid="concierge-sos-hub-${country.id}"`),
      `${country.iso}/${lang}: missing destination testid`
    );
    assert.ok(
      html.includes('data-support-tier="minimal_emergency_112"'),
      `${country.iso}/${lang}: expected minimal_emergency_112 tier`
    );

    const hrefs = extractHrefAttributes(html);
    const telHrefs = hrefs.filter((h) => h.startsWith('tel:'));
    const smsHrefs = hrefs.filter((h) => h.startsWith('sms:'));
    const webHrefs = hrefs.filter((h) => h.startsWith('https://'));

    assert.deepEqual(
      telHrefs,
      ['tel:112'],
      `${country.iso}/${lang}: must render ONLY tel:112, got ${JSON.stringify(telHrefs)}`
    );
    assert.deepEqual(
      smsHrefs,
      [],
      `${country.iso}/${lang}: must render ZERO sms: links`
    );
    assert.deepEqual(
      webHrefs,
      [country.expectedReferenceUrl],
      `${country.iso}/${lang}: must cite official reference ${country.expectedReferenceUrl}`
    );

    // Must NOT render parking input, embassy dropdown, or clipboard/SMS buttons
    assert.ok(!html.includes('<input'), `${country.iso}/${lang}: unexpected parking <input>`);
    assert.ok(!html.includes('<select'), `${country.iso}/${lang}: unexpected embassy <select>`);
    assert.ok(!html.includes('<button'), `${country.iso}/${lang}: unexpected action <button>`);

    // Destination identity & localized minimal copy must be decoupled from UI language
    const expectedCountryName = country.localizedNames[lang];
    assert.ok(
      html.includes(expectedCountryName),
      `${country.iso}/${lang}: missing localized destination name "${expectedCountryName}"`
    );
    assert.ok(
      html.includes(SOS_MINIMAL_UI_STRINGS[lang].subtitle),
      `${country.iso}/${lang}: missing localized minimal subtitle`
    );
    assert.ok(
      html.includes(SOS_MINIMAL_UI_STRINGS[lang].local_directory_pending),
      `${country.iso}/${lang}: missing localized pending-directory notice`
    );

    // Must never leak Serbian or other foreign country emergency/taxi/parking/embassy data
    for (const forbidden of FORBIDDEN_CONTAMINATION_TOKENS) {
      assert.ok(
        !html.includes(forbidden),
        `${country.iso}/${lang}: leaked forbidden token "${forbidden}"`
      );
    }

    // ISO-code prop input must render identically to canonical slug
    const htmlFromIso = renderHub(country.iso, lang);
    assert.equal(htmlFromIso, html, `${country.iso}/${lang}: ISO code must render identically to slug`);

    matrixResults.push(`${country.iso}/${lang}=PASS(minimal_112,tel=[112],sms=0)`);
  }
}
assert.equal(matrixResults.length, 56, 'Must verify all 56 country-language combinations');
pass('28/28 minimal-112 combinations (IT, ES, GR, TR × 7 languages) verified clean (56/56 total)');

// ---------------------------------------------------------------------------
// 4. Safe fallback for unknown, missing, invalid, ZZ, and future destinations
// ---------------------------------------------------------------------------
const UNAVAILABLE_INPUTS: Array<string | null | undefined> = [
  undefined,
  null,
  '',
  '   ',
  'zz',
  'ZZ',
  'zedland',
  'unknown',
  'portugal',
  'pt',
  'france',
  'us',
  'jp',
  'serbia-invalid',
];

for (const badCountry of UNAVAILABLE_INPUTS) {
  assert.equal(
    getCountryTravelSupportConfig(badCountry),
    null,
    `Expected fail-closed null config for input "${String(badCountry)}"`
  );
  for (const lang of UI_LANGUAGES) {
    const html = renderHub(badCountry, lang);
    assert.ok(
      html.includes('data-testid="concierge-sos-hub-unavailable"'),
      `Unavailable testid missing for "${String(badCountry)}" (${lang})`
    );
    const hrefs = extractHrefAttributes(html);
    assert.deepEqual(
      hrefs,
      [],
      `Unavailable fallback must render ZERO links (no tel:, sms:, or external links) for "${String(badCountry)}" (${lang})`
    );
    assert.ok(!html.includes('tel:'), `Unexpected tel: in unavailable view (${String(badCountry)}/${lang})`);
    assert.ok(!html.includes('sms:'), `Unexpected sms: in unavailable view (${String(badCountry)}/${lang})`);
    assert.ok(!html.includes('112'), `Must NOT assume 112 in unavailable view (${String(badCountry)}/${lang})`);
    assert.ok(!html.includes('<input'), `Unexpected <input> in unavailable view (${String(badCountry)}/${lang})`);
    assert.ok(!html.includes('<select'), `Unexpected <select> in unavailable view (${String(badCountry)}/${lang})`);
    assert.ok(!html.includes('<button'), `Unexpected <button> in unavailable view (${String(badCountry)}/${lang})`);
    assert.ok(
      html.includes(SOS_UNAVAILABLE_UI_STRINGS[lang].heading),
      `Missing localized unavailable heading for ${lang}`
    );
    assert.ok(
      html.includes(SOS_UNAVAILABLE_UI_STRINGS[lang].body),
      `Missing localized unavailable body for ${lang}`
    );
    for (const forbidden of FORBIDDEN_CONTAMINATION_TOKENS) {
      assert.ok(
        !html.includes(forbidden),
        `Unavailable view (${String(badCountry)}/${lang}) leaked forbidden token "${forbidden}"`
      );
    }
  }
}
pass(
  `Fail-closed unavailable fallback verified across ${UNAVAILABLE_INPUTS.length} invalid/ZZ/future inputs × 7 languages (${UNAVAILABLE_INPUTS.length * UI_LANGUAGES.length} renders)`
);

// ---------------------------------------------------------------------------
// 5. SMS intent & clipboard handler isolation (zero real calls/SMS placed)
// ---------------------------------------------------------------------------
const rsConfig = getCountryTravelSupportConfig('serbia');
const huConfig = getCountryTravelSupportConfig('hungary');
const itConfig = getCountryTravelSupportConfig('italy');
const esConfig = getCountryTravelSupportConfig('spain');
const grConfig = getCountryTravelSupportConfig('greece');
const trConfig = getCountryTravelSupportConfig('turkey');
const zzConfig = getCountryTravelSupportConfig('zz');

// Authorized RS parking SMS works on Android and iOS
const rsAndroidSms = buildParkingSmsIntent({
  countrySupport: rsConfig,
  smsNumber: '9111',
  bodyText: 'BG123AB',
  userAgent: 'Mozilla/5.0 (Linux; Android 14)',
});
assert.deepEqual(rsAndroidSms, {
  smsUrl: 'sms:9111?body=BG123AB',
  copyText: '9111: BG123AB',
});

const rsIosSms = buildParkingSmsIntent({
  countrySupport: rsConfig,
  smsNumber: '9111',
  bodyText: 'BG123AB',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
});
assert.deepEqual(rsIosSms, {
  smsUrl: 'sms:9111&body=BG123AB',
  copyText: '9111: BG123AB',
});

// Stale RS SMS 9111 is strictly blocked when active country is HU, IT, ES, GR, TR, or ZZ/null
assert.equal(
  buildParkingSmsIntent({ countrySupport: huConfig, smsNumber: '9111', bodyText: 'BG123AB' }),
  null,
  'Hungary must reject stale Serbian SMS number 9111'
);
for (const blockedConfig of [itConfig, esConfig, grConfig, trConfig, zzConfig]) {
  assert.equal(
    buildParkingSmsIntent({ countrySupport: blockedConfig, smsNumber: '9111', bodyText: 'BG123AB' }),
    null,
    `Minimal/unavailable config (${blockedConfig?.countryId ?? 'null'}) must reject SMS intents`
  );
  assert.equal(
    resolveClipboardCopyPayload({ countrySupport: blockedConfig, text: 'BG123AB' }),
    null,
    `Minimal/unavailable config (${blockedConfig?.countryId ?? 'null'}) must reject clipboard copy payloads`
  );
}

// Valid clipboard copy payload works for full countries and rejects blank input
assert.equal(resolveClipboardCopyPayload({ countrySupport: rsConfig, text: 'BG123AB' }), 'BG123AB');
assert.equal(resolveClipboardCopyPayload({ countrySupport: huConfig, text: 'AAAB123' }), 'AAAB123');
assert.equal(resolveClipboardCopyPayload({ countrySupport: rsConfig, text: '   ' }), null);
pass('SMS intent builder & clipboard payload guards reject stale/cross-country/minimal/unavailable invocations');

// ---------------------------------------------------------------------------
// 6. Country-switch state reset verification
// ---------------------------------------------------------------------------
const switchTransitions: Array<{
  from: string;
  to: string | null;
  expectedZone: string;
  expectedEmbassy: string;
}> = [
  { from: 'serbia', to: 'italy', expectedZone: '', expectedEmbassy: '' },
  { from: 'serbia', to: 'spain', expectedZone: '', expectedEmbassy: '' },
  { from: 'serbia', to: 'greece', expectedZone: '', expectedEmbassy: '' },
  { from: 'serbia', to: 'turkey', expectedZone: '', expectedEmbassy: '' },
  { from: 'serbia', to: 'zz', expectedZone: '', expectedEmbassy: '' },
  { from: 'serbia', to: null, expectedZone: '', expectedEmbassy: '' },
  { from: 'serbia', to: 'hungary', expectedZone: 'hu-zone-a', expectedEmbassy: 'de' },
  { from: 'hungary', to: 'croatia', expectedZone: 'hr-zone1', expectedEmbassy: 'de' },
  { from: 'croatia', to: 'montenegro', expectedZone: 'me-zone1', expectedEmbassy: 'de' },
  { from: 'italy', to: 'serbia', expectedZone: 'red', expectedEmbassy: 'de' },
];

for (const transition of switchTransitions) {
  const nextConfig = getCountryTravelSupportConfig(transition.to);
  const resetState = createInitialConciergeSosState(nextConfig);
  assert.equal(resetState.selectedZone, transition.expectedZone, `Switch ${transition.from}->${String(transition.to)} zone`);
  assert.equal(resetState.selectedEmbassy, transition.expectedEmbassy, `Switch ${transition.from}->${String(transition.to)} embassy`);
  assert.equal(resetState.plateNumber, '', `Switch ${transition.from}->${String(transition.to)} must clear plateNumber`);
  assert.equal(resetState.copiedText, null, `Switch ${transition.from}->${String(transition.to)} must clear copiedText`);
}
pass(`Country-switch state resets verified across ${switchTransitions.length} transitions (zero stale plate/zone/embassy/clipboard state)`);

// ---------------------------------------------------------------------------
// 7. Parity verification mirroring multiCountryFoundation.test.ts Test 35
// ---------------------------------------------------------------------------
const meSos = getCountryTravelSupportConfig('montenegro');
const hrSos = getCountryTravelSupportConfig('croatia');
assert.deepEqual(rsConfig.parkingZones.map((z) => z.sms), ['9111', '9112', '9113', '9119']);
assert.ok(rsConfig.taxis.some((t) => t.dialNumber === '19803'));
assert.ok(rsConfig.embassies.every((e) => e.phone.startsWith('+381') && e.address.includes('Beograd')));
assert.ok(meSos.parkingZones.every((z) => z.fee.includes('EUR') && z.sms.startsWith('1455')));
assert.ok(meSos.taxis.every((t) => t.dialNumber.startsWith('+382')));
assert.ok(meSos.embassies.every((e) => e.phone.startsWith('+382') && e.address.includes('Podgorica')));
assert.equal(
  /belgrade|beograd|serbia|srbij|expo|rsd|amss|\+381|9111|19803|pink taxi|naxis|zagreb|budapest|hrk|huf/i.test(JSON.stringify(meSos)),
  false
);
assert.ok(hrSos.parkingZones.every((z) => z.fee.includes('EUR') && z.sms.startsWith('7001')));
assert.ok(hrSos.taxis.every((t) => t.dialNumber.startsWith('+385')));
assert.ok(hrSos.embassies.every((e) => e.phone.startsWith('+385') && e.address.includes('Zagreb')));
assert.equal(
  /belgrade|beograd|serbia|srbij|expo|rsd|amss|\+381|9111|19803|pink taxi|naxis|podgorica|budapest|\+382|\+36/i.test(JSON.stringify(hrSos)),
  false
);
assert.ok(huConfig.parkingZones.every((z) => z.fee.includes('Ft') && z.sms.startsWith('+36')));
assert.ok(huConfig.taxis.every((t) => t.dialNumber.startsWith('+36')));
assert.ok(huConfig.embassies.every((e) => e.phone.startsWith('+36') && e.address.includes('Budapest')));
assert.equal(
  /belgrade|beograd|serbia|srbij|expo|rsd|amss|\+381|9111|19803|pink taxi|naxis|podgorica|zagreb|\+382|\+385/i.test(JSON.stringify(huConfig)),
  false
);
pass('RS/ME/HR/HU serialized parity checks (matching Test 35 contract) verified intact');

// Print full 56-combination verification matrix for audit evidence
console.log('\n--- 56-COMBINATION MATRIX SUMMARY ---');
console.log(matrixResults.join('\n'));
console.log(`\nALL PACKAGE 1 SOS CONTAINMENT CHECKS PASSED (${passedChecks} test groups, 56/56 matrix combinations).`);
