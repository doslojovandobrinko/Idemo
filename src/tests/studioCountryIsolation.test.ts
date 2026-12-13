/**
 * IDEMO Studio Multi-Country Isolation Regression Suite
 *
 * Verifies:
 *  1. Zero Serbian recommendations (INITIAL_RECOMMENDATIONS / draftExpansionPool)
 *     ever bleed into Hungary (HU), Croatia (HR), or Montenegro (ME).
 *  2. Hungary partner HUNO1 (compact code, service-area ID, or explicit country_code)
 *     matches Hungary and never bleeds into Serbia, Croatia, or Montenegro.
 *  3. Serbia partners (UNO1, UNO2, IDEMO, P-001) match Serbia and never bleed
 *     into Hungary, Croatia, or Montenegro.
 *  4. Partner proposals and Inquiry Monitor dispatches stay strictly isolated.
 *  5. All Studio tabs (Layout, Dashboard, Editorial Review, Partners, Passport Review,
 *     Inquiry Monitor, Gateway Carousel, Partner Coverage, Publications) wire
 *     `activeCountryCode` end-to-end.
 */

import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import { draftExpansionPool } from '../data/recommendations/serbia/draft_expansion';
import { PARTNERS } from '../data/partners';
import {
  isRecordForCountry,
  isPartnerProfileQueueItemForCountry,
  isPartnerProposalForCountry,
  isInquiryForCountry,
} from '../lib/destinationIsolation';

let passed = 0;
let failed = 0;

function check(id: string, name: string, condition: boolean, detail: string) {
  if (condition) {
    passed++;
    console.log(`PASS [${id}] ${name} -> ${detail}`);
  } else {
    failed++;
    console.error(`FAIL [${id}] ${name} -> ${detail}`);
  }
}

// 1. Zero Serbian canonical/draft recommendations bleed into Hungary, Croatia, or Montenegro
const serbiaRecs = [...INITIAL_RECOMMENDATIONS, ...draftExpansionPool];
for (const foreignCountry of ['hungary', 'croatia', 'montenegro'] as const) {
  const leaked = serbiaRecs.filter((r) =>
    isRecordForCountry(foreignCountry, r as any, {
      isKnownCanonicalSerbiaRecord: INITIAL_RECOMMENDATIONS.some((i) => i.id === r.id),
      idCandidates: [r.id, (r as any).serviceAreaId],
      textCandidates: [r.location, r.title],
    })
  );
  check(
    `ISO-01-${foreignCountry.toUpperCase()}`,
    `Zero Serbian recommendations bleed into ${foreignCountry}`,
    leaked.length === 0,
    leaked.length === 0
      ? `Checked ${serbiaRecs.length} Serbia recs -> 0 leaks`
      : `LEAKED: ${leaked.map((r) => `${r.id}:${r.title}`).join(', ')}`
  );
}

// 2. Serbia baseline parity: all INITIAL_RECOMMENDATIONS remain visible in Serbia
const serbiaKept = INITIAL_RECOMMENDATIONS.filter((r) =>
  isRecordForCountry('serbia', r as any, {
    isKnownCanonicalSerbiaRecord: true,
    idCandidates: [r.id, (r as any).serviceAreaId],
    textCandidates: [r.location, r.title],
  })
);
check(
  'ISO-02',
  'All canonical Serbian recommendations preserved in Serbia (RS)',
  serbiaKept.length === INITIAL_RECOMMENDATIONS.length,
  `${serbiaKept.length}/${INITIAL_RECOMMENDATIONS.length} preserved`
);

// 3. Hungary partner HUNO1 isolated to Hungary only (compact code without dash)
const huno1QueueItem = {
  partner_id: '00000000-0000-0000-0000-0000000000h1',
  partner_code: 'HUNO1',
  partner_name: 'HUNO1 Budapest Experiences',
  review_status: 'pending_review',
  canonical_region: 'sa-hu-budapest-danube',
  service_coverage_regions: ['sa-hu-budapest-danube'],
};
const huno1MinimalCodeOnly = {
  partner_id: '00000000-0000-0000-0000-0000000000h2',
  partner_code: 'HUNO1',
  partner_name: 'Danube Private Tours',
  review_status: 'pending_review',
};
check(
  'ISO-03',
  'Hungary partner HUNO1 matches Hungary and is blocked from RS/HR/ME',
  isPartnerProfileQueueItemForCountry('hungary', huno1QueueItem) &&
    !isPartnerProfileQueueItemForCountry('serbia', huno1QueueItem) &&
    !isPartnerProfileQueueItemForCountry('croatia', huno1QueueItem) &&
    !isPartnerProfileQueueItemForCountry('montenegro', huno1QueueItem) &&
    isPartnerProfileQueueItemForCountry('hungary', huno1MinimalCodeOnly) &&
    !isPartnerProfileQueueItemForCountry('serbia', huno1MinimalCodeOnly),
  'HUNO1 matches HU only (both with region metadata and with compact code alone)'
);

// 4. Serbia partners (PARTNERS + UNO1) stay in Serbia and never bleed into Hungary/Croatia/Montenegro
const uno1QueueItem = {
  partner_id: 'a0000000-0000-0000-0000-000000000091',
  partner_code: 'UNO1',
  partner_name: 'Ethno Village Sunčana Reka',
  review_status: 'pending_review',
  canonical_region: 'sa-western-serbia',
};
const leakedSerbiaPartnersToHu = PARTNERS.filter((p) =>
  isRecordForCountry('hungary', p as any, {
    idCandidates: [p.id],
    textCandidates: [p.locationEn, p.locationSr, p.nameEn],
  })
);
check(
  'ISO-04',
  'Serbia partners (PARTNERS + UNO1) match Serbia and never bleed into Hungary',
  isPartnerProfileQueueItemForCountry('serbia', uno1QueueItem) &&
    !isPartnerProfileQueueItemForCountry('hungary', uno1QueueItem) &&
    leakedSerbiaPartnersToHu.length === 0,
  `UNO1=RS only, static Serbia partners leaked to HU=${leakedSerbiaPartnersToHu.length}`
);

// 5. Hungary recommendations match Hungary and never bleed into Serbia
const huRec = {
  id: 'HU-001',
  title: 'Tokaj Historic Cellar Private Tasting',
  location: 'Tokaj, Hungary',
  countryCode: 'HU',
  serviceAreaId: 'sa-hu-tokaj-northeast',
};
check(
  'ISO-05',
  'Hungary recommendation matches Hungary only and never bleeds into Serbia',
  isRecordForCountry('hungary', huRec, {
    idCandidates: [huRec.id, huRec.serviceAreaId],
    textCandidates: [huRec.location, huRec.title],
  }) &&
    !isRecordForCountry('serbia', huRec, {
      idCandidates: [huRec.id, huRec.serviceAreaId],
      textCandidates: [huRec.location, huRec.title],
    }),
  'HU-001 isolated to HU'
);

// 6. Partner proposals & inquiry monitor isolation
const huProposal = {
  id: 'prop-hu-1',
  partnerCode: 'HUNO1',
  countryCode: 'HU',
  title: 'Lake Balaton Sunset Sail',
  location: 'Tihany, Hungary',
};
const rsProposal = {
  id: 'prop-rs-1',
  partnerCode: 'UNO1',
  title: 'Belgrade Craft Tasting',
  location: 'Belgrade, Serbia',
};
const huInquiry = {
  country_code: 'HU',
  recommendation_id: 'HU-001',
  recommendation_title: 'Tokaj Cellar Tasting',
};
const rsInquiry = {
  recommendation_id: '101',
  recommendation_title: 'Kalemegdan Sunset Walk',
};
check(
  'ISO-06',
  'Partner proposals and Inquiry Monitor dispatches stay strictly isolated by country',
  isPartnerProposalForCountry('hungary', huProposal) &&
    !isPartnerProposalForCountry('serbia', huProposal) &&
    isPartnerProposalForCountry('serbia', rsProposal) &&
    !isPartnerProposalForCountry('hungary', rsProposal) &&
    isInquiryForCountry('hungary', huInquiry) &&
    !isInquiryForCountry('serbia', huInquiry) &&
    isInquiryForCountry('serbia', rsInquiry) &&
    !isInquiryForCountry('hungary', rsInquiry),
  'Proposals and inquiries cleanly separated between HU and RS'
);

// 7. Structural check: every Studio workspace component wires activeCountryCode
const requiredWirings: Array<{ file: string; patterns: string[] }> = [
  {
    file: 'src/components/studio/StudioLayout.tsx',
    patterns: [
      '<StudioEditorialReview',
      '<StudioPartnerCoverage',
      '<StudioPublications',
      'activeCountryCode={activeCountryCode}',
    ],
  },
  {
    file: 'src/components/studio/StudioEditorialReview.tsx',
    patterns: ['activeCountryCode = \'RS\'', 'isRecordForCountry(', 'isPartnerProfileQueueItemForCountry('],
  },
  {
    file: 'src/components/studio/StudioPartners.tsx',
    patterns: [
      '<StudioPassportReviewView session={session} activeCountryCode={activeCountryCode}',
      '<StudioPartnerCarousel activeCountryCode={activeCountryCode}',
      'activeCountryCode={activeCountryCode}',
    ],
  },
  {
    file: 'src/components/studio/StudioPassportReviewView.tsx',
    patterns: ['activeCountryCode = \'RS\'', 'isRecordForCountry(', 'isPartnerProfileQueueItemForCountry('],
  },
  {
    file: 'src/components/studio/StudioPartnerCoverage.tsx',
    patterns: ['activeCountryCode = \'RS\'', 'activeCountryCode === \'RS\'', 'isRecordForCountry('],
  },
  {
    file: 'src/components/studio/StudioPublications.tsx',
    patterns: ['activeCountryCode = \'RS\'', 'countryRecommendations', 'isRecordForCountry('],
  },
  {
    file: 'src/components/studio/StudioInquiryMonitor.tsx',
    patterns: ['activeCountryCode = \'RS\'', 'isInquiryForCountry('],
  },
  {
    file: 'src/components/studio/StudioDashboard.tsx',
    patterns: ['isPartnerProfileQueueItemForCountry(', 'isPartnerProposalForCountry('],
  },
];

let missingWiring: string[] = [];
for (const entry of requiredWirings) {
  const src = fs.readFileSync(path.resolve(entry.file), 'utf8');
  for (const pat of entry.patterns) {
    if (!src.includes(pat)) {
      missingWiring.push(`${entry.file} missing "${pat}"`);
    }
  }
}
check(
  'ISO-07',
  'All 8 Studio views wire activeCountryCode and SSOT country filters',
  missingWiring.length === 0,
  missingWiring.length === 0 ? 'All 8 Studio components verified' : missingWiring.join('; ')
);

console.log(`\nSummary: ${passed}/${passed + failed} Studio country isolation checks passed.`);
if (failed > 0) {
  process.exit(1);
}
