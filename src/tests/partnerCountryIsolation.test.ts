/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression Test Suite: Partner Portal Strict Country Isolation
 * Verifies that when any country (Serbia, Montenegro, Croatia, Hungary) is selected,
 * partners can ONLY view and apply for that country's Recommendations and
 * Made-in-[Country] products/offers — with zero cross-country leakage.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  isRecommendationForCountry,
  isMadeInProductForCountry,
  isRecordForCountry,
} from '../lib/destinationIsolation';
import { DEFAULT_MADE_IN_SERBIA_PRODUCERS } from '../data/madeInSerbiaProducers';
import { DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS } from '../data/madeInMontenegroProducers';
import { DEFAULT_MADE_IN_CROATIA_PRODUCERS } from '../data/madeInCroatiaProducers';
import { DEFAULT_MADE_IN_HUNGARY_PRODUCERS } from '../data/madeInHungaryProducers';
import {
  savePartnerRecommendationProposal,
  getPartnerProposalsByPartnerId,
} from '../lib/partnerProposalService';
import type { CountryId } from '../config/countries';

let passed = 0;
let failed = 0;

function assert(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  PASS: ${name}`);
    passed++;
  } else {
    console.error(`  FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

const COUNTRIES: CountryId[] = ['serbia', 'montenegro', 'croatia', 'hungary'];

console.log('\n[1] Recommendation camelCase & snake_case Strict Isolation Matrix (4x4)');
const SAMPLE_RECS: Record<CountryId, Array<Record<string, any>>> = {
  serbia: [
    { id: '1', countryCode: 'RS', title: 'Uvac Meanders', location: 'Sjenica, Western Serbia' },
    { id: 'rec-rs-belgrade', country_code: 'RS', title: 'Kalemegdan Fortress', location: 'Belgrade' },
    { id: '12', title: 'Banjska Stena Viewpoint', location: 'Tara National Park' },
  ],
  montenegro: [
    { id: 'me-kotor-old-town', countryCode: 'ME', title: 'Kotor Old Town', location: 'Kotor, Montenegro' },
    { id: 'me-durmitor-ring', country_code: 'ME', title: 'Durmitor Ring', location: 'Žabljak' },
  ],
  croatia: [
    { id: 'hr-dubrovnik-walls', countryCode: 'HR', title: 'Dubrovnik City Walls', location: 'Dubrovnik, Croatia' },
    { id: 'hr-plitvice-lakes', country_code: 'HR', title: 'Plitvice Lakes', location: 'Lika, Croatia' },
  ],
  hungary: [
    { id: 'hu-tokaj-cellars', countryCode: 'HU', title: 'Tokaj Historic Cellars', location: 'Tokaj, Hungary' },
    { id: 'hu-budapest-castle', country_code: 'HU', title: 'Buda Castle District', location: 'Budapest, Hungary' },
  ],
};

for (const targetCountry of COUNTRIES) {
  for (const sourceCountry of COUNTRIES) {
    for (const rec of SAMPLE_RECS[sourceCountry]) {
      const allowed = isRecommendationForCountry(targetCountry, rec);
      const expected = targetCountry === sourceCountry;
      assert(
        `Recommendation "${rec.title}" (${sourceCountry}) in ${targetCountry} portal -> ${expected}`,
        allowed === expected,
        `expected ${expected}, got ${allowed}`
      );
    }
  }
}

// Regression check for the exact bug previously in PartnersScreen.tsx (camelCase countryCode passed directly to isRecordForCountry)
assert(
  'isRecordForCountry accepts camelCase countryCode=HU for hungary',
  isRecordForCountry('hungary', { countryCode: 'HU', id: 'hu-1', title: 'Eger Thermal Bath' }) === true
);
assert(
  'isRecordForCountry rejects camelCase countryCode=HU for serbia',
  isRecordForCountry('serbia', { countryCode: 'HU', id: 'hu-1', title: 'Eger Thermal Bath' }) === false
);
assert(
  'isRecordForCountry rejects camelCase countryCode=RS for hungary',
  isRecordForCountry('hungary', { countryCode: 'RS', id: '1', title: 'Uvac Meanders' }) === false
);

console.log('\n[2] Made-in-Country Strict Isolation Matrix Across All 4 Datasets (4x4)');
const PRODUCER_BUNDLES: Record<CountryId, typeof DEFAULT_MADE_IN_SERBIA_PRODUCERS> = {
  serbia: DEFAULT_MADE_IN_SERBIA_PRODUCERS,
  montenegro: DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS,
  croatia: DEFAULT_MADE_IN_CROATIA_PRODUCERS,
  hungary: DEFAULT_MADE_IN_HUNGARY_PRODUCERS,
};

const ISO_BY_COUNTRY: Record<CountryId, string> = {
  serbia: 'RS',
  montenegro: 'ME',
  croatia: 'HR',
  hungary: 'HU',
};

// Test BOTH with country_code populated (live Supabase post-fix) AND without country_code (legacy payload fallback)
for (const withExplicitCode of [true, false]) {
  for (const targetCountry of COUNTRIES) {
    for (const sourceCountry of COUNTRIES) {
      const items = PRODUCER_BUNDLES[sourceCountry].map((p) => ({
        id: p.dbId || p.id,
        slug: p.id,
        product_name_en: p.productName,
        origin_locality: p.originPlace,
        origin_region_code: p.originRegionId,
        ...(withExplicitCode ? { country_code: ISO_BY_COUNTRY[sourceCountry] } : {}),
      }));

      const matched = items.filter((item) => isMadeInProductForCountry(targetCountry, item));
      const expectedCount = targetCountry === sourceCountry ? items.length : 0;
      assert(
        `Made-in-${sourceCountry} (${withExplicitCode ? 'with country_code' : 'slug/region only'}) in ${targetCountry} -> ${expectedCount}/${items.length}`,
        matched.length === expectedCount,
        `expected ${expectedCount}, got ${matched.length} (${matched.map((m) => m.slug).join(', ')})`
      );
    }
  }
}

console.log('\n[3] Partner Proposals Country Scoping');
const testPartnerId = `test-partner-iso-${Date.now()}`;
savePartnerRecommendationProposal(
  {
    partnerId: testPartnerId,
    partnerCode: 'HU-TEST',
    partnerName: 'Budapest Heritage Guide',
    partnerEmail: 'hu@example.hu',
    countryId: 'hungary',
    countryCode: 'HU',
    proposalType: 'NEW_RECOMMENDATION',
    title: 'Szentendre Riverside Atelier',
    category: 'Culture',
    location: 'Szentendre, Hungary',
    proposalReason: 'NEW_SPOT',
    description: 'Curated private artist studio walk in Szentendre along the Danube Bend.',
  },
  { overrideId: `PROP-HU-${Date.now()}` }
);
savePartnerRecommendationProposal(
  {
    partnerId: testPartnerId,
    partnerCode: 'HU-TEST',
    partnerName: 'Budapest Heritage Guide',
    partnerEmail: 'hu@example.hu',
    countryId: 'serbia',
    countryCode: 'RS',
    proposalType: 'NEW_RECOMMENDATION',
    title: 'Zemun Danube Cellar',
    category: 'Gastronomy',
    location: 'Belgrade, Serbia',
    proposalReason: 'NEW_SPOT',
    description: 'Historic wine cellar tour in Zemun above the Danube promenade.',
  },
  { overrideId: `PROP-RS-${Date.now()}` }
);

const huProps = getPartnerProposalsByPartnerId(testPartnerId, 'hungary');
const rsProps = getPartnerProposalsByPartnerId(testPartnerId, 'serbia');
const hrProps = getPartnerProposalsByPartnerId(testPartnerId, 'croatia');
assert('Hungary proposal list contains ONLY Hungarian proposal', huProps.length === 1 && huProps[0].title === 'Szentendre Riverside Atelier');
assert('Serbia proposal list contains ONLY Serbian proposal', rsProps.length === 1 && rsProps[0].title === 'Zemun Danube Cellar');
assert('Croatia proposal list contains 0 foreign proposals', hrProps.length === 0);

console.log('\n[4] Static Source Contract Verification');
const partnersScreenSrc = fs.readFileSync(
  path.resolve('src/components/PartnersScreen.tsx'),
  'utf8'
);
const madeInSectionSrc = fs.readFileSync(
  path.resolve('src/components/PartnerMadeInSerbiaSection.tsx'),
  'utf8'
);
const edgeFnSrc = fs.readFileSync(
  path.resolve('supabase/functions/partner_resolution/index.ts'),
  'utf8'
);

assert(
  'PartnersScreen uses isRecommendationForCountry SSOT guard',
  partnersScreenSrc.includes('isRecommendationForCountry(activeCountryId, r)')
);
assert(
  'PartnersScreen removed legacy Serbia-only capabilityCards from approved_recs',
  !partnersScreenSrc.includes('capabilityCards.map(')
);
assert(
  'PartnersScreen scopes appliedRecs to countryScopedAppliedRecs',
  partnersScreenSrc.includes('countryScopedAppliedRecs') &&
    partnersScreenSrc.includes('countryScopedAppliedRecRanks')
);
assert(
  'PartnersScreen guards handleToggleRecommendationSlot against foreign recIds',
  partnersScreenSrc.includes('if (!activeCountryCatalogIdSet.has(String(recId)))')
);
assert(
  'PartnerMadeInSerbiaSection passes activeCountryCode to passport/product-role/propose-entry APIs',
  madeInSectionSrc.includes('fetchPartnerMadeInSerbiaPassport(activeCountryCode)') &&
    madeInSectionSrc.includes('isMadeInProductForCountry(countryId, prod)') &&
    madeInSectionSrc.includes('country_code: activeCountryCode')
);
assert(
  'Edge Function /made-in-serbia/passport filters by country_code and validates COUNTRY_MISMATCH',
  edgeFnSrc.includes('url.searchParams.get("country_code")') &&
    edgeFnSrc.includes('COUNTRY_MISMATCH') &&
    edgeFnSrc.includes('HU: "Made in Hungary"')
);

console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
