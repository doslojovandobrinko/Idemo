/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Unit tests for IDEMO Partner Atelier Media Helper (Batch A1).
 * Verifies strict Principle 40 authority, geographical isolation,
 * photography-free fallback behavior, and collaborative hero metadata.
 */

import assert from 'node:assert/strict';
import {
  ATELIER_COLLABORATIVE_HERO,
  resolveAtelierRecommendationThumbnail,
  resolveAtelierOpenRequestMedia,
  resolveAtelierPartnerPortrait,
  getAtelierInitials,
  normalizeAtelierCountryCode,
} from '../utils/partnerAtelierMedia';

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`[FAIL] ${name}: ${err?.message || err}`);
    failed++;
  }
}

runTest('ATM-01: Collaborative hero metadata uses native 1586x992 WebP derivatives without upscaling', () => {
  assert.equal(ATELIER_COLLABORATIVE_HERO.width, 1586);
  assert.equal(ATELIER_COLLABORATIVE_HERO.height, 992);
  assert.equal(ATELIER_COLLABORATIVE_HERO.aspectRatio, '1586 / 992');
  assert.ok(ATELIER_COLLABORATIVE_HERO.srcSet.includes('atelier-hero-800.webp 800w'));
  assert.ok(ATELIER_COLLABORATIVE_HERO.srcSet.includes('atelier-hero-1586.webp 1586w'));
  assert.ok(!ATELIER_COLLABORATIVE_HERO.srcSet.includes('aistudio'));
});

runTest('ATM-02: Resolves exact Serbia recommendation through authoritative canonical/approved pipeline', () => {
  const res = resolveAtelierRecommendationThumbnail({
    recommendationId: '12',
    countryId: 'serbia',
    recommendations: [
      {
        id: '12',
        source_id: '12',
        title: 'Banjska Stena Viewpoint',
        country_id: 'serbia',
        country_code: 'RS',
        image: '/assets/banjska-stena.webp',
      },
    ],
  });
  assert.equal(res.hasApprovedMedia, true);
  assert.ok(res.resolvedUrl && res.resolvedUrl.length > 0);
  assert.equal(res.matchedRecommendationId, '12');
});

runTest('ATM-03: Strict country isolation prevents Serbia media leaking onto Montenegro ID collision', () => {
  const res = resolveAtelierRecommendationThumbnail({
    recommendationId: '12',
    countryId: 'montenegro',
    recommendations: [
      {
        id: '12',
        source_id: '12',
        title: 'Banjska Stena Viewpoint',
        country_id: 'serbia',
        country_code: 'RS',
        image: '/assets/banjska-stena.webp',
      },
    ],
  });
  assert.equal(res.hasApprovedMedia, false);
  assert.equal(res.resolvedUrl, null);
  assert.equal(res.authoritySource, 'none');
});

runTest('ATM-04: Resolves Montenegro recommendation cleanly when exact ME record exists', () => {
  const res = resolveAtelierRecommendationThumbnail({
    recommendationId: 'me-durmitor-06',
    countryCode: 'ME',
    recommendations: [
      {
        id: 'me-durmitor-06',
        source_id: 'me-durmitor-06',
        title: 'Durmitor Black Lake',
        country_id: 'montenegro',
        country_code: 'ME',
        image_url: '/assets/countries/montenegro/me-durmitor-06.webp',
      },
    ],
  });
  assert.equal(res.hasApprovedMedia, true);
  assert.ok(res.resolvedUrl?.includes('me-durmitor-06.webp'));
  assert.equal(res.matchedRecommendationId, 'me-durmitor-06');
});

runTest('ATM-05: Missing or malformed image returns null for photography-free fallback (never substitutes)', () => {
  const res = resolveAtelierRecommendationThumbnail({
    recommendationId: 'hr-unknown-999',
    countryId: 'croatia',
    recommendations: [
      {
        id: 'hr-unknown-999',
        country_code: 'HR',
        image_url: '/assets/.webp',
      },
    ],
  });
  assert.equal(res.hasApprovedMedia, false);
  assert.equal(res.resolvedUrl, null);
});

runTest('ATM-06: Private governed storage path does not leak raw unsigned path into img src', () => {
  const res = resolveAtelierRecommendationThumbnail({
    recommendationId: 'hu-private-01',
    countryCode: 'HU',
    recommendations: [
      {
        id: 'hu-private-01',
        country_code: 'HU',
        image_url: 'recommendation-media/hu-private-01/hero.webp',
      },
    ],
  });
  assert.equal(res.hasApprovedMedia, false);
  assert.equal(res.resolvedUrl, null);
});

runTest('ATM-07: Partner portrait validator accepts safe URLs & data URIs, rejects malformed strings', () => {
  assert.ok(resolveAtelierPartnerPortrait('https://example.com/milan.webp'));
  assert.ok(resolveAtelierPartnerPortrait('data:image/webp;base64,AAAA'));
  assert.equal(resolveAtelierPartnerPortrait(''), null);
  assert.equal(resolveAtelierPartnerPortrait('   '), null);
  assert.equal(resolveAtelierPartnerPortrait('javascript:alert(1)'), null);
});

runTest('ATM-08: Initials helper and dynamic country normalization work for current & future countries', () => {
  assert.equal(getAtelierInitials('Milan Petrović'), 'MP');
  assert.equal(getAtelierInitials('Zlatibor'), 'ZL');
  assert.equal(getAtelierInitials(''), 'ID');
  assert.equal(normalizeAtelierCountryCode(null, 'serbia'), 'RS');
  assert.equal(normalizeAtelierCountryCode(null, 'montenegro'), 'ME');
  assert.equal(normalizeAtelierCountryCode('si', 'slovenia'), 'SI');
});

runTest('ATM-09: Zlatibor horseback riding open request resolves exact canonical rec #82 in RS and never leaks into ME', () => {
  const sampleRecs = [
    {
      id: '82',
      source_id: '82',
      title: 'Horseback Riding on Zlatibor Highlands',
      location: 'Zlatibor Region',
      country_id: 'serbia',
      country_code: 'RS',
      image: '/src/assets/images/zlatibor_horseback_riding_1778848289413.webp',
    },
  ];
  const rsRes = resolveAtelierOpenRequestMedia({
    destinationLabel: 'Zlatibor',
    serviceAreaName: 'Western Serbia',
    description: 'Horseback riding in Zlatibor for six friends',
    countryCode: 'RS',
    recommendations: sampleRecs,
  });
  assert.equal(rsRes.matchKind, 'exact_recommendation_activity');
  assert.equal(rsRes.matchedRecommendationId, '82');
  assert.ok(rsRes.resolvedUrl?.includes('zlatibor_horseback_riding_1778848289413.webp'));

  const meRes = resolveAtelierOpenRequestMedia({
    destinationLabel: 'Zlatibor',
    description: 'Horseback riding in Zlatibor',
    countryCode: 'ME',
    recommendations: sampleRecs,
  });
  assert.equal(meRes.resolvedUrl, null);
  assert.equal(meRes.matchKind, 'none');
});

runTest('ATM-10: Belgrade generic request uses approved Belgrade skyline hero and NEVER substitutes unrelated clinic or club', () => {
  const unrelatedBelgradeRecs = [
    {
      id: '901',
      title: 'Belgrade Dental Implant Clinic',
      location: 'Belgrade',
      country_code: 'RS',
      image: '/src/assets/images/clinic_sample.webp',
    },
    {
      id: '902',
      title: 'Belgrade Nightclub Boat',
      location: 'Belgrade',
      country_code: 'RS',
      image: '/src/assets/images/club_sample.webp',
    },
  ];
  const res = resolveAtelierOpenRequestMedia({
    destinationLabel: 'Belgrade',
    serviceAreaName: 'Belgrade',
    description: 'Private evening walk and local stories for two guests',
    countryCode: 'RS',
    recommendations: unrelatedBelgradeRecs,
  });
  assert.equal(res.matchKind, 'approved_gateway_city');
  assert.equal(res.matchedRecommendationId, null);
  assert.ok(res.resolvedUrl?.includes('/countries/serbia.jpg'));
  assert.ok(!res.resolvedUrl?.includes('clinic_sample'));
  assert.ok(!res.resolvedUrl?.includes('club_sample'));
});

runTest('ATM-11: Unmatched destination returns null for photography-free editorial layout (never substitutes unrelated photo)', () => {
  const res = resolveAtelierOpenRequestMedia({
    destinationLabel: 'Ivanjica',
    serviceAreaName: 'Western Serbia',
    description: 'Quiet village cooking afternoon with local hosts',
    countryCode: 'RS',
    recommendations: [
      {
        id: '82',
        title: 'Horseback Riding on Zlatibor Highlands',
        location: 'Zlatibor Region',
        country_code: 'RS',
        image: '/src/assets/images/zlatibor_horseback_riding_1778848289413.webp',
      },
    ],
  });
  assert.equal(res.resolvedUrl, null);
  assert.equal(res.matchKind, 'none');
});

runTest('ATM-12: Approved gateway cities resolve strictly within matching country code', () => {
  const hrRes = resolveAtelierOpenRequestMedia({
    destinationLabel: 'Dubrovnik',
    description: 'Private old town sunset walk',
    countryCode: 'HR',
    recommendations: [],
  });
  assert.equal(hrRes.matchKind, 'approved_gateway_city');
  assert.ok(hrRes.resolvedUrl?.includes('/countries/croatia.jpg'));

  const wrongCountry = resolveAtelierOpenRequestMedia({
    destinationLabel: 'Dubrovnik',
    description: 'Private old town sunset walk',
    countryCode: 'RS',
    recommendations: [],
  });
  assert.equal(wrongCountry.resolvedUrl, null);
  assert.equal(wrongCountry.matchKind, 'none');
});

console.log(`\nPartner Atelier Media Tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
