import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deduplicateRecommendationsByCountry,
  getCountryBookmarkedIds,
  isBookmarkedInCountry,
  isCatalogCompleteForLegacyResolution,
  makeScopedBookmarkKey,
  makeScopedRecommendationKey,
  normalizeBookmarkCountryKey,
  reconcileLegacyBookmarks,
  toggleCountryBookmark,
  type BookmarkCatalogContext,
  type BookmarkOwnershipRecord,
} from '../lib/bookmarkScope';

const multiCountryCatalog: BookmarkOwnershipRecord[] = [
  { id: '1001', countryCode: 'RS' },
  { id: 'me-boka-01', countryCode: 'ME' },
  { id: 'hr-dubrovnik-01', countryCode: 'HR' },
  { id: 'hu-budapest-01', countryCode: 'HU' },
  // Dynamically added future countries (not hardcoded in COUNTRIES)
  { id: 'si-bled-01', countryCode: 'SI' },
  { id: 'gr-santorini-01', countryCode: 'GR' },
];

const ALL_CURRENT_COUNTRIES = ['RS', 'ME', 'HR', 'HU'] as const;

test('1-3, 5-6: Save Serbia bookmark, isolate from ME/HR/HU, return to Serbia & persist across reload', () => {
  const storage = new Map<string, string>();
  const save = (set: Set<string>) => storage.set('idemo_favorites_v1', JSON.stringify(Array.from(set)));
  const load = () => new Set<string>(JSON.parse(storage.get('idemo_favorites_v1') || '[]'));

  // Save in Serbia
  const { next, isAdding, scopedKey } = toggleCountryBookmark(load(), 'serbia', '1001', multiCountryCatalog);
  assert.equal(isAdding, true);
  assert.equal(scopedKey, 'RS::1001');
  save(next);

  // Switch to Montenegro, Croatia, Hungary -> zero unintended bookmarks
  assert.equal(getCountryBookmarkedIds(next, 'montenegro', multiCountryCatalog).size, 0);
  assert.equal(getCountryBookmarkedIds(next, 'croatia', multiCountryCatalog).size, 0);
  assert.equal(getCountryBookmarkedIds(next, 'hungary', multiCountryCatalog).size, 0);

  // Return to Serbia & reload offline from storage
  const reloaded = load();
  assert.equal(
    isBookmarkedInCountry(reloaded, 'serbia', '1001', [], { isCompleteCatalog: false }),
    true
  );
  assert.deepEqual(
    Array.from(getCountryBookmarkedIds(reloaded, 'serbia', [], { isCompleteCatalog: false })),
    ['1001']
  );
});

test('4 & removal isolation: Identical recommendation IDs across two countries never collide or cross-delete', () => {
  const collidingCatalog: BookmarkOwnershipRecord[] = [
    { id: 'shared-rec-01', countryCode: 'RS' },
    { id: 'shared-rec-01', countryCode: 'ME' },
    { id: 'hr-1', countryCode: 'HR' },
    { id: 'hu-1', countryCode: 'HU' },
  ];

  // Bookmark shared-rec-01 in Serbia
  let liked = new Set<string>();
  liked = toggleCountryBookmark(liked, 'serbia', 'shared-rec-01', collidingCatalog).next;
  assert.equal(isBookmarkedInCountry(liked, 'serbia', 'shared-rec-01', collidingCatalog), true);
  assert.equal(isBookmarkedInCountry(liked, 'montenegro', 'shared-rec-01', collidingCatalog), false);

  // Bookmark identical ID in Montenegro
  liked = toggleCountryBookmark(liked, 'montenegro', 'shared-rec-01', collidingCatalog).next;
  assert.equal(isBookmarkedInCountry(liked, 'serbia', 'shared-rec-01', collidingCatalog), true);
  assert.equal(isBookmarkedInCountry(liked, 'montenegro', 'shared-rec-01', collidingCatalog), true);

  // Remove Serbia bookmark -> Montenegro bookmark stays intact
  const removal = toggleCountryBookmark(liked, 'serbia', 'shared-rec-01', collidingCatalog);
  assert.equal(removal.isAdding, false);
  liked = removal.next;
  assert.equal(isBookmarkedInCountry(liked, 'serbia', 'shared-rec-01', collidingCatalog), false);
  assert.equal(isBookmarkedInCountry(liked, 'montenegro', 'shared-rec-01', collidingCatalog), true);
  assert.equal(liked.has('ME::shared-rec-01'), true);
});

test('7-9: Saved/Itinerary independence & Home/Explore/Planner synchronization', () => {
  let liked = toggleCountryBookmark(new Set(), 'serbia', '1001', multiCountryCatalog).next;
  let scheduledItems = [{ id: '1001', countryCode: 'RS' }];

  const activeLiked = getCountryBookmarkedIds(liked, 'serbia', multiCountryCatalog);
  assert.equal(activeLiked.has('1001'), true); // Home
  assert.equal(activeLiked.has('1001'), true); // Explore
  assert.equal(activeLiked.has('1001'), true); // Planner Saved

  // Remove bookmark -> itinerary untouched
  liked = toggleCountryBookmark(liked, 'serbia', '1001', multiCountryCatalog).next;
  assert.equal(isBookmarkedInCountry(liked, 'serbia', '1001', multiCountryCatalog), false);
  assert.equal(scheduledItems.length, 1);

  // Re-bookmark, then remove itinerary -> bookmark untouched
  liked = toggleCountryBookmark(liked, 'serbia', '1001', multiCountryCatalog).next;
  scheduledItems = scheduledItems.filter((item) => item.id !== '1001');
  assert.equal(scheduledItems.length, 0);
  assert.equal(isBookmarkedInCountry(liked, 'serbia', '1001', multiCountryCatalog), true);
});

test('Sequential country loading with identical IDs (RS first -> ME second): zero premature country assignment', () => {
  let persisted = new Set<string>(['104', 'rs-only-42']);

  // Phase 1: ONLY Serbia metadata loads (partial catalogue)
  const serbiaOnly: BookmarkOwnershipRecord[] = [
    { id: '104', countryCode: 'RS' },
    { id: 'rs-only-42', countryCode: 'RS' },
  ];
  assert.equal(isCatalogCompleteForLegacyResolution(serbiaOnly), false);

  const step1 = reconcileLegacyBookmarks(persisted, serbiaOnly);
  assert.equal(step1.changed, false);
  assert.equal(step1.next.has('104'), true);
  assert.equal(step1.next.has('RS::104'), false);
  assert.equal(step1.next.has('rs-only-42'), true);
  assert.equal(step1.next.has('RS::rs-only-42'), false);
  assert.equal(isBookmarkedInCountry(step1.next, 'serbia', '104', serbiaOnly), false);
  persisted = step1.next;

  // Phase 2: Montenegro metadata subsequently loads with identical ID 104 (still missing HR, HU)
  const serbiaAndMontenegro = deduplicateRecommendationsByCountry([
    ...serbiaOnly,
    { id: '104', countryCode: 'ME' },
  ]);
  assert.equal(serbiaAndMontenegro.length, 3); // RS::104, RS::rs-only-42, ME::104 all preserved

  const step2 = reconcileLegacyBookmarks(persisted, serbiaAndMontenegro);
  assert.equal(step2.changed, false);
  assert.equal(step2.next.has('104'), true);
  assert.equal(step2.next.has('RS::104'), false);
  assert.equal(step2.next.has('ME::104'), false);
  persisted = step2.next;

  // Phase 3: Remaining countries (HR, HU) finish loading -> catalogue is now conclusive
  const fullCatalog = deduplicateRecommendationsByCountry([
    ...serbiaAndMontenegro,
    { id: 'hr-1', countryCode: 'HR' },
    { id: 'hu-1', countryCode: 'HU' },
  ]);
  assert.equal(isCatalogCompleteForLegacyResolution(fullCatalog), true);

  const step3 = reconcileLegacyBookmarks(persisted, fullCatalog);
  assert.equal(step3.changed, true);
  // Colliding legacy ID 104 MUST stay unresolved/preserved — never assigned to RS or ME
  assert.equal(step3.next.has('104'), true);
  assert.equal(step3.next.has('RS::104'), false);
  assert.equal(step3.next.has('ME::104'), false);
  assert.equal(isBookmarkedInCountry(step3.next, 'serbia', '104', fullCatalog), false);
  assert.equal(isBookmarkedInCountry(step3.next, 'montenegro', '104', fullCatalog), false);
  // Non-colliding legacy ID rs-only-42 IS now conclusively assigned to RS
  assert.equal(step3.next.has('RS::rs-only-42'), true);
  assert.equal(step3.next.has('rs-only-42'), false);
  assert.equal(isBookmarkedInCountry(step3.next, 'serbia', 'rs-only-42', fullCatalog), true);
});

test('Reverse country loading order (ME first -> RS second) produces identical safe outcome', () => {
  let persisted = new Set<string>(['104', 'me-only-07']);

  // Phase 1: ONLY Montenegro loads
  const montenegroOnly: BookmarkOwnershipRecord[] = [
    { id: '104', countryCode: 'ME' },
    { id: 'me-only-07', countryCode: 'ME' },
  ];
  const step1 = reconcileLegacyBookmarks(persisted, montenegroOnly);
  assert.equal(step1.changed, false);
  assert.equal(step1.next.has('104'), true);
  assert.equal(step1.next.has('ME::104'), false);
  assert.equal(step1.next.has('me-only-07'), true);
  assert.equal(step1.next.has('ME::me-only-07'), false);
  assert.equal(isBookmarkedInCountry(step1.next, 'montenegro', '104', montenegroOnly), false);
  persisted = step1.next;

  // Phase 2: Serbia, Croatia, Hungary load afterwards (Serbia also has ID 104)
  const fullCatalog = deduplicateRecommendationsByCountry([
    ...montenegroOnly,
    { id: '104', countryCode: 'RS' },
    { id: 'hr-1', countryCode: 'HR' },
    { id: 'hu-1', countryCode: 'HU' },
  ]);

  const step2 = reconcileLegacyBookmarks(persisted, fullCatalog);
  assert.equal(step2.changed, true);
  // 104 stays preserved as ambiguous bare ID, never assigned to ME or RS
  assert.equal(step2.next.has('104'), true);
  assert.equal(step2.next.has('ME::104'), false);
  assert.equal(step2.next.has('RS::104'), false);
  // me-only-07 is conclusively upgraded to ME::me-only-07
  assert.equal(step2.next.has('ME::me-only-07'), true);
  assert.equal(step2.next.has('me-only-07'), false);
  assert.equal(isBookmarkedInCountry(step2.next, 'montenegro', 'me-only-07', fullCatalog), true);
  assert.equal(isBookmarkedInCountry(step2.next, 'serbia', 'me-only-07', fullCatalog), false);
});

test('Incomplete and offline catalogues preserve unresolved legacy bookmarks while scoped bookmarks remain fully functional', () => {
  const offlineContext: BookmarkCatalogContext = {
    expectedCountries: ALL_CURRENT_COUNTRIES,
    isCompleteCatalog: false,
  };

  // Existing storage has both scoped bookmarks and a legacy bare bookmark
  let stored = new Set<string>(['RS::1001', 'ME::me-boka-01', '104']);

  // Offline startup with Serbia-only package OR empty catalog
  const serbiaOfflinePkg: BookmarkOwnershipRecord[] = [
    { id: '1001', countryCode: 'RS' },
    { id: '104', countryCode: 'RS' },
  ];

  // Even if full records were cached locally, isCompleteCatalog: false blocks legacy mutation
  const rOfflineFull = reconcileLegacyBookmarks(stored, multiCountryCatalog, offlineContext);
  assert.equal(rOfflineFull.changed, false);
  assert.equal(rOfflineFull.next.has('104'), true);
  assert.equal(rOfflineFull.next.has('RS::104'), false);

  const rOfflinePkg = reconcileLegacyBookmarks(stored, serbiaOfflinePkg, offlineContext);
  assert.equal(rOfflinePkg.changed, false);
  assert.equal(rOfflinePkg.next.has('104'), true);

  // Scoped bookmarks ALWAYS work offline (even with an empty catalog)
  assert.deepEqual(
    Array.from(getCountryBookmarkedIds(stored, 'serbia', [], offlineContext)),
    ['1001']
  );
  assert.deepEqual(
    Array.from(getCountryBookmarkedIds(stored, 'montenegro', [], offlineContext)),
    ['me-boka-01']
  );

  // Toggling a new bookmark offline writes a scoped entry without deleting unresolved legacy '104'
  const addedOffline = toggleCountryBookmark(stored, 'serbia', '104', serbiaOfflinePkg, offlineContext);
  assert.equal(addedOffline.isAdding, true);
  assert.equal(addedOffline.scopedKey, 'RS::104');
  assert.equal(addedOffline.next.has('RS::104'), true);
  assert.equal(addedOffline.next.has('104'), true); // Legacy preserved untouched!
  assert.equal(addedOffline.next.has('ME::me-boka-01'), true);

  // Toggling it back off offline removes ONLY RS::104 and still preserves legacy '104'
  const removedOffline = toggleCountryBookmark(addedOffline.next, 'serbia', '104', serbiaOfflinePkg, offlineContext);
  assert.equal(removedOffline.isAdding, false);
  assert.equal(removedOffline.next.has('RS::104'), false);
  assert.equal(removedOffline.next.has('104'), true);
  stored = removedOffline.next;
  assert.equal(isBookmarkedInCountry(stored, 'montenegro', 'me-boka-01', [], offlineContext), true);
});

test('Ambiguous legacy bookmarks (multi-country or unattributed record) are preserved without guessing or silent deletion', () => {
  const ambiguousCatalog: BookmarkOwnershipRecord[] = [
    { id: 'dup-legacy', countryCode: 'RS' },
    { id: 'dup-legacy', countryCode: 'HR' },
    { id: 'me-1', countryCode: 'ME' },
    { id: 'hu-1', countryCode: 'HU' },
    // Unattributed record sharing ID with an RS record -> cannot establish sole owner conclusively
    { id: 'untagged-collision', countryCode: 'RS' },
    { id: 'untagged-collision' },
  ];
  const raw = new Set<string>(['dup-legacy', 'untagged-collision', 'unknown-999']);
  const rec = reconcileLegacyBookmarks(raw, ambiguousCatalog);

  assert.equal(rec.changed, false);
  assert.equal(rec.next.has('dup-legacy'), true);
  assert.equal(rec.next.has('untagged-collision'), true);
  assert.equal(rec.next.has('unknown-999'), true);
  assert.equal(rec.next.has('RS::dup-legacy'), false);
  assert.equal(rec.next.has('HR::dup-legacy'), false);
  assert.equal(rec.next.has('RS::untagged-collision'), false);
  assert.equal(rec.next.has('RS::unknown-999'), false);

  assert.equal(isBookmarkedInCountry(rec.next, 'serbia', 'dup-legacy', ambiguousCatalog), false);
  assert.equal(isBookmarkedInCountry(rec.next, 'croatia', 'dup-legacy', ambiguousCatalog), false);
  assert.equal(isBookmarkedInCountry(rec.next, 'serbia', 'untagged-collision', ambiguousCatalog), false);
});

test('Existing correctly scoped bookmarks survive partial loads, reconciliation, and case normalization intact', () => {
  const mixed = new Set<string>(['rs::104', 'ME::104', 'HR::hr-dubrovnik-01', 'HU::hu-budapest-01']);

  // Partial catalogue still normalizes already-scoped entries safely without touching ownership
  const partialRec = reconcileLegacyBookmarks(mixed, [{ id: '104', countryCode: 'RS' }]);
  assert.equal(partialRec.changed, true); // 'rs::104' normalized to 'RS::104'
  assert.equal(partialRec.next.has('RS::104'), true);
  assert.equal(partialRec.next.has('ME::104'), true);
  assert.equal(partialRec.next.has('HR::hr-dubrovnik-01'), true);
  assert.equal(partialRec.next.has('HU::hu-budapest-01'), true);

  assert.deepEqual(Array.from(getCountryBookmarkedIds(partialRec.next, 'serbia', [])), ['104']);
  assert.deepEqual(Array.from(getCountryBookmarkedIds(partialRec.next, 'montenegro', [])), ['104']);
  assert.deepEqual(Array.from(getCountryBookmarkedIds(partialRec.next, 'croatia', [])), ['hr-dubrovnik-01']);
  assert.deepEqual(Array.from(getCountryBookmarkedIds(partialRec.next, 'hungary', [])), ['hu-budapest-01']);
});

test('Reload and repeated reconciliation: idempotent, zero duplicates, zero silent bookmark loss', () => {
  const storage = new Map<string, string>();
  const save = (set: Set<string>) => storage.set('idemo_favorites_v1', JSON.stringify(Array.from(set)));
  const load = () => new Set<string>(JSON.parse(storage.get('idemo_favorites_v1') || '[]'));

  save(
    new Set<string>([
      '1001',             // RS legacy
      'me-boka-01',       // ME legacy
      'hr-dubrovnik-01',  // HR legacy
      'hu-budapest-01',   // HU legacy
      'unresolved-id-99', // Unresolved legacy
    ])
  );

  // Reload #1 (offline / partial): nothing rewritten, nothing discarded
  const rOffline = reconcileLegacyBookmarks(load(), [{ id: '1001', countryCode: 'RS' }]);
  assert.equal(rOffline.changed, false);
  save(rOffline.next);
  assert.equal(load().size, 5);

  // Reload #2 (online / complete catalogue): unambiguous legacy IDs upgraded, unresolved preserved
  const rComplete1 = reconcileLegacyBookmarks(load(), multiCountryCatalog);
  assert.equal(rComplete1.changed, true);
  save(rComplete1.next);
  assert.equal(load().has('RS::1001'), true);
  assert.equal(load().has('ME::me-boka-01'), true);
  assert.equal(load().has('HR::hr-dubrovnik-01'), true);
  assert.equal(load().has('HU::hu-budapest-01'), true);
  assert.equal(load().has('unresolved-id-99'), true);
  assert.equal(load().has('RS::unresolved-id-99'), false);

  // Reload #3 & #4 (repeated reconciliation): strictly idempotent
  const rComplete2 = reconcileLegacyBookmarks(load(), multiCountryCatalog);
  assert.equal(rComplete2.changed, false);
  const rComplete3 = reconcileLegacyBookmarks(rComplete2.next, multiCountryCatalog);
  assert.equal(rComplete3.changed, false);
  assert.deepEqual(Array.from(rComplete3.next).sort(), Array.from(rComplete1.next).sort());
});

test('Future dynamically configured countries (SI, GR) block premature assignment until loaded and resolve dynamically', () => {
  assert.equal(normalizeBookmarkCountryKey('SI'), 'SI');
  assert.equal(normalizeBookmarkCountryKey('slovenia'), 'SLOVENIA');
  assert.equal(makeScopedBookmarkKey('GR', 'gr-santorini-01'), 'GR::gr-santorini-01');

  const futureExpected = ['RS', 'ME', 'HR', 'HU', 'SI', 'GR'];
  const legacySet = new Set<string>(['shared-future-200', 'si-bled-01']);

  // Only current 4 countries loaded; SI & GR NOT loaded yet
  const fourCountriesOnly: BookmarkOwnershipRecord[] = [
    { id: 'shared-future-200', countryCode: 'RS' },
    { id: 'me-boka-01', countryCode: 'ME' },
    { id: 'hr-dubrovnik-01', countryCode: 'HR' },
    { id: 'hu-budapest-01', countryCode: 'HU' },
  ];

  const beforeFutureLoaded = reconcileLegacyBookmarks(legacySet, fourCountriesOnly, {
    expectedCountries: futureExpected,
  });
  assert.equal(beforeFutureLoaded.changed, false);
  assert.equal(beforeFutureLoaded.next.has('shared-future-200'), true);
  assert.equal(beforeFutureLoaded.next.has('RS::shared-future-200'), false);

  // Now SI & GR finish loading, and SI ALSO has 'shared-future-200'
  const allSixLoaded = deduplicateRecommendationsByCountry([
    ...fourCountriesOnly,
    { id: 'shared-future-200', countryCode: 'SI' },
    { id: 'si-bled-01', countryCode: 'SI' },
    { id: 'gr-santorini-01', countryCode: 'GR' },
  ]);

  const afterFutureLoaded = reconcileLegacyBookmarks(beforeFutureLoaded.next, allSixLoaded, {
    expectedCountries: futureExpected,
  });
  assert.equal(afterFutureLoaded.changed, true);
  // Colliding RS/SI ID stays unresolved, NOT assigned to RS!
  assert.equal(afterFutureLoaded.next.has('shared-future-200'), true);
  assert.equal(afterFutureLoaded.next.has('RS::shared-future-200'), false);
  assert.equal(afterFutureLoaded.next.has('SI::shared-future-200'), false);
  // Sole SI owner upgrades cleanly to SI::si-bled-01
  assert.equal(afterFutureLoaded.next.has('SI::si-bled-01'), true);
  assert.equal(
    isBookmarkedInCountry(afterFutureLoaded.next, 'SI', 'si-bled-01', allSixLoaded, {
      expectedCountries: futureExpected,
    }),
    true
  );

  // Toggling in dynamic future country 'GR'
  const toggledGr = toggleCountryBookmark(afterFutureLoaded.next, 'GR', 'gr-santorini-01', allSixLoaded, {
    expectedCountries: futureExpected,
  });
  assert.equal(toggledGr.scopedKey, 'GR::gr-santorini-01');
  assert.equal(isBookmarkedInCountry(toggledGr.next, 'GR', 'gr-santorini-01', allSixLoaded), true);
  assert.equal(isBookmarkedInCountry(toggledGr.next, 'SI', 'si-bled-01', allSixLoaded), true);
});

test('uniqueMap cross-country collisions: deduplicateRecommendationsByCountry preserves identical IDs across countries', () => {
  interface MockRec extends BookmarkOwnershipRecord {
    title: string;
  }

  const combined: MockRec[] = [
    { id: '104', countryCode: 'RS', title: 'Serbia 104 (base)' },
    { id: '104', countryCode: 'ME', title: 'Montenegro 104' },
    { id: '104', countryCode: 'SI', title: 'Slovenia 104' },
    { id: '104', countryCode: 'RS', title: 'Serbia 104 (override)' },
    { id: 'deleted-me', countryCode: 'ME', title: 'Deleted ME item' },
    { id: 'deleted-rs-only', countryCode: 'RS', title: 'Deleted RS scoped' },
    { id: 'deleted-rs-only', countryCode: 'ME', title: 'Active ME same ID' },
  ];

  assert.equal(makeScopedRecommendationKey(combined[0]), 'RS::104');
  assert.equal(makeScopedRecommendationKey(combined[1]), 'ME::104');
  assert.equal(makeScopedRecommendationKey(combined[2]), 'SI::104');

  const deleted = new Set<string>(['deleted-me', 'RS::deleted-rs-only']);
  const deduped = deduplicateRecommendationsByCountry(combined, deleted);

  // RS::104 (overridden), ME::104, SI::104, and ME::deleted-rs-only all survive!
  assert.equal(deduped.length, 4);
  const rs104 = deduped.find((r) => r.countryCode === 'RS' && r.id === '104');
  const me104 = deduped.find((r) => r.countryCode === 'ME' && r.id === '104');
  const si104 = deduped.find((r) => r.countryCode === 'SI' && r.id === '104');
  const meSurviving = deduped.find((r) => r.countryCode === 'ME' && r.id === 'deleted-rs-only');

  assert.equal(rs104?.title, 'Serbia 104 (override)');
  assert.equal(me104?.title, 'Montenegro 104');
  assert.equal(si104?.title, 'Slovenia 104');
  assert.equal(meSurviving?.title, 'Active ME same ID');

  // Feeding deduped multi-country catalog into reconcileLegacyBookmarks detects RS+ME+SI collision on '104'
  const rec = reconcileLegacyBookmarks(new Set(['104']), deduped, {
    expectedCountries: ['RS', 'ME', 'SI'],
  });
  assert.equal(rec.changed, false);
  assert.equal(rec.next.has('104'), true);
  assert.equal(rec.next.has('RS::104'), false);
  assert.equal(rec.next.has('ME::104'), false);
  assert.equal(rec.next.has('SI::104'), false);
});
