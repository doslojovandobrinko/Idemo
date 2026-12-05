/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  buildPartnerPassportOverviewSummaries,
  formatLocalizedLanguageList,
  buildBaseCoverageSummary,
  buildContactLicenceSummary,
  buildIntroPhotoSummary,
  buildTransportNoticeLanguagesSummary,
} from '../lib/partnerPassportSummary';

function runTests() {
  // 1. Populated Serbian individual partner summary matches real saved values
  const srPopulated = buildPartnerPassportOverviewSummaries({
    lang: 'sr',
    partnerType: 'Individual',
    introText: 'Licencirani vodič sa iskustvom u Beogradu.',
    hasPhoto: true,
    photoConsent: true,
    reviewStatus: 'approved',
    phone: '+381 62 187 3260',
    email: 'guide@example.rs',
    guideLicence: 'RS-VOD-0129',
    website: '',
    pib: '',
    noticeWindow: '24h',
    languages: ['Serbian', 'English'],
    transportArrangement: 'licensed_carriers',
    transportCapacities: ['1-4'],
    canonicalRegion: 'sa-belgrade-001',
    serviceCoverageScope: 'regional',
    serviceCoverageRegions: ['sa-belgrade-001', 'sa-west-003'],
  });

  assert.equal(srPopulated.introPhoto, 'Predstavljanje odobreno');
  assert.equal(srPopulated.contactLicence, '+381 62 187 3260 · Licenca RS-VOD-0129');
  assert.equal(srPopulated.transportNoticeLanguages, '24 sata · Srpski, engleski');
  assert.equal(srPopulated.baseCoverage, 'Beograd · 2 oblasti');

  // 2. Nationwide coverage summary
  assert.equal(
    buildBaseCoverageSummary({
      lang: 'sr',
      canonicalRegion: 'sa-novisad-002',
      serviceCoverageScope: 'nationwide',
      serviceCoverageRegions: [],
    }),
    'Novi Sad · Cela Srbija'
  );
  assert.equal(
    buildBaseCoverageSummary({
      lang: 'en',
      canonicalRegion: 'sa-belgrade-001',
      serviceCoverageScope: 'nationwide',
      serviceCoverageRegions: [],
    }),
    'Belgrade · All of Serbia'
  );

  // 3. Unconfirmed / legacy coverage summary
  assert.equal(
    buildBaseCoverageSummary({
      lang: 'sr',
      canonicalRegion: 'sa-belgrade-001',
      serviceCoverageScope: null,
      serviceCoverageRegions: null,
    }),
    'Beograd · Izaberite područje rada'
  );

  // 4. Empty-state prompts are clear and never fabricate saved data
  assert.equal(
    buildIntroPhotoSummary({
      lang: 'sr',
      introText: '',
      hasPhoto: false,
      reviewStatus: 'draft',
    }),
    'Dodajte predstavljanje i fotografiju'
  );
  assert.equal(
    buildTransportNoticeLanguagesSummary({
      lang: 'sr',
      noticeWindow: '24h',
      languages: [],
      transportArrangement: null,
    }),
    '24 sata · Dodajte jezike'
  );
  assert.equal(
    buildContactLicenceSummary({
      lang: 'sr',
      partnerType: 'Organisation',
      phone: '',
      email: '',
      guideLicence: '',
      website: '',
      pib: '',
    }),
    'Dodajte kontakt i podatke agencije'
  );

  // 5. Organisation shows PIB / website cleanly instead of Guide Licence
  assert.equal(
    buildContactLicenceSummary({
      lang: 'sr',
      partnerType: 'Organisation',
      phone: '+381 11 555 0100',
      email: 'office@agency.rs',
      guideLicence: 'SHOULD-NOT-SHOW',
      website: 'https://agency.rs/',
      pib: '101234567',
    }),
    '+381 11 555 0100 · PIB 101234567'
  );

  // 6. Language list truncation with +N for 3+ languages
  assert.equal(
    formatLocalizedLanguageList(['Serbian', 'English', 'German', 'Russian'], 'sr'),
    'Srpski, engleski +2'
  );
  assert.equal(
    formatLocalizedLanguageList(['Serbian', 'English', 'German'], 'en'),
    'Serbian, English +1'
  );

  // 7. Pending review & changes requested statuses
  assert.equal(
    buildIntroPhotoSummary({
      lang: 'sr',
      introText: 'Moje predstavljanje',
      hasPhoto: false,
      reviewStatus: 'pending_review',
    }),
    'Poslato na urednički pregled'
  );
  assert.equal(
    buildIntroPhotoSummary({
      lang: 'sr',
      introText: 'Moje predstavljanje',
      hasPhoto: false,
      reviewStatus: 'changes_requested',
    }),
    'Zatražene izmene urednika'
  );

  console.log('✅ partnerPassportSummary.test.ts: All assertions passed.');
}

runTests();
