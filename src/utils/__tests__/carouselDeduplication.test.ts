/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCarouselAntiDuplicateGuardrail,
  normalizeCarouselImageKey,
  resolveCanonicalRecommendationId,
  MERGED_SERBIA_RECOMMENDATION_ALIAS_MAP,
} from '../carouselDeduplication';

test('normalizeCarouselImageKey normalizes paths, query strings, and extensions identically', () => {
  assert.equal(
    normalizeCarouselImageKey('/src/assets/images/manasija_monastery_1778841065960.webp'),
    'manasija_monastery_1778841065960'
  );
  assert.equal(
    normalizeCarouselImageKey(
      'https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/assets/images/manasija_monastery_1778841065960.png?v=2'
    ),
    'manasija_monastery_1778841065960'
  );
  assert.equal(normalizeCarouselImageKey(''), '');
  assert.equal(normalizeCarouselImageKey(undefined), '');
});

test('applyCarouselAntiDuplicateGuardrail strips exact duplicate IDs while preserving first occurrence', () => {
  const input = [
    { id: '1', image: '/a.webp' },
    { id: '2', image: '/b.webp' },
    { id: '1', image: '/a.webp' },
    { id: '3', image: '/c.webp' },
  ];
  const out = applyCarouselAntiDuplicateGuardrail(input);
  assert.deepEqual(
    out.map((x) => x.id),
    ['1', '2', '3']
  );
});

test('applyCarouselAntiDuplicateGuardrail separates Manasija (2) and Valley of the Kings (121) sharing the same photo', () => {
  const input = [
    { id: '1', image: '/img/uvac.webp' },
    { id: '12', image: '/img/banjska.webp' },
    { id: '9', image: '/img/belgrade.webp' },
    { id: '2', image: '/src/assets/images/manasija_monastery_1778841065960.webp' },
    { id: '121', image: 'https://cdn.example.com/assets/images/manasija_monastery_1778841065960.png' },
    { id: '17', image: '/img/viminacium.webp' },
    { id: '18', image: '/img/djerdap.webp' },
    { id: '19', image: '/img/golubac.webp' },
    { id: '20', image: '/img/studenica.webp' },
  ];

  const out = applyCarouselAntiDuplicateGuardrail(input, {
    minImageSpacing: 4,
    preservePrefixCount: 3,
  });

  // Pinned first 3 cards remain untouched in exact order
  assert.deepEqual(
    out.slice(0, 3).map((x) => x.id),
    ['1', '12', '9']
  );

  // Zero items lost
  assert.equal(out.length, input.length);

  // '2' and '121' must be separated by at least 4 cards
  const idx2 = out.findIndex((x) => x.id === '2');
  const idx121 = out.findIndex((x) => x.id === '121');
  assert.ok(idx2 >= 0 && idx121 >= 0);
  assert.ok(
    Math.abs(idx121 - idx2) >= 4,
    `Expected '2' (${idx2}) and '121' (${idx121}) to be spaced by >= 4 cards`
  );
});

test('applyCarouselAntiDuplicateGuardrail never drops items even when every remaining card shares an image', () => {
  const input = [
    { id: 'a', image: '/same.webp' },
    { id: 'b', image: '/same.webp' },
    { id: 'c', image: '/same.webp' },
  ];
  const out = applyCarouselAntiDuplicateGuardrail(input, { minImageSpacing: 4 });
  assert.deepEqual(
    out.map((x) => x.id),
    ['a', 'b', 'c']
  );
});

test('resolveCanonicalRecommendationId resolves all 22 soft-retired Serbia IDs cleanly', () => {
  assert.equal(Object.keys(MERGED_SERBIA_RECOMMENDATION_ALIAS_MAP).length, 22);
  assert.equal(resolveCanonicalRecommendationId('36'), 'G-03');
  assert.equal(resolveCanonicalRecommendationId('PKG-028'), 'G-03');
  assert.equal(resolveCanonicalRecommendationId('PKG-007'), '16');
  assert.equal(resolveCanonicalRecommendationId('4'), 'PKG-024');
  assert.equal(resolveCanonicalRecommendationId('2'), '2');

  // When availableIds contains the canonical winner, redirect succeeds
  const live = new Set(['G-03', '16', 'PKG-024']);
  assert.equal(resolveCanonicalRecommendationId('36', live), 'G-03');
  // When canonical winner is NOT in availableIds, safely keep original ID
  assert.equal(resolveCanonicalRecommendationId('36', new Set(['36'])), '36');
});
