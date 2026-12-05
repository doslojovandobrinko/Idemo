/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  computeItineraryFingerprint,
  formatLocalCalendarDateIso,
  formatPlannerDisplayDate,
  parseLocalCalendarDate,
} from '../lib/plannerDates.ts';

// 1. Local calendar date parsing preserves exact Y/M/D without UTC -1 day shift
const dec24 = parseLocalCalendarDate('2026-12-24');
assert.ok(dec24, '2026-12-24 should parse cleanly');
assert.equal(dec24.getFullYear(), 2026);
assert.equal(dec24.getMonth(), 11);
assert.equal(dec24.getDate(), 24);
assert.equal(formatLocalCalendarDateIso(dec24), '2026-12-24');

// Invalid calendar dates (e.g., Feb 30, malformed strings) return null
assert.equal(parseLocalCalendarDate('2026-02-30'), null);
assert.equal(parseLocalCalendarDate('not-a-date'), null);
assert.equal(parseLocalCalendarDate(''), null);
assert.equal(parseLocalCalendarDate(undefined), null);

// 2. Display formatting preserves exact day (24) in all 6 languages
const languages = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;
for (const lang of languages) {
  const formatted = formatPlannerDisplayDate('2026-12-24', lang);
  assert.ok(formatted, `Formatted date should not be null for ${lang}`);
  assert.ok(
    formatted.includes('24'),
    `Formatted date for ${lang} must contain day 24 (never UTC-shifted to 23), got: "${formatted}"`
  );
}

const enDec24 = formatPlannerDisplayDate('2026-12-24', 'en');
assert.equal(enDec24, 'Thursday, Dec 24');

// 3. Itinerary fingerprint invalidates approval when dates or items change
const baseFp = computeItineraryFingerprint([
  { id: 'rec_uvac', scheduledDate: '2026-12-24' },
  { id: 'rec_tara', scheduledDate: '2026-12-26' },
]);
const reorderedFp = computeItineraryFingerprint([
  { id: 'rec_tara', scheduledDate: '2026-12-26' },
  { id: 'rec_uvac', scheduledDate: '2026-12-24' },
]);
assert.equal(baseFp, reorderedFp, 'Fingerprint should be order-independent for identical items/dates');

const editedDateFp = computeItineraryFingerprint([
  { id: 'rec_uvac', scheduledDate: '2026-12-25' },
  { id: 'rec_tara', scheduledDate: '2026-12-26' },
]);
assert.notEqual(baseFp, editedDateFp, 'Editing a date must change the itinerary fingerprint');

const addedItemFp = computeItineraryFingerprint([
  { id: 'rec_uvac', scheduledDate: '2026-12-24' },
  { id: 'rec_tara', scheduledDate: '2026-12-26' },
  { id: 'rec_golubac', scheduledDate: undefined },
]);
assert.notEqual(baseFp, addedItemFp, 'Adding an item must change the itinerary fingerprint');

console.log('ALL PLANNER DATE TESTS PASSED');
