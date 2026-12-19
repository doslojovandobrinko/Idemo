/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Country-Scoped Bookmark Persistence Helper
 *
 * Stores bookmarks inside the existing `idemo_favorites_v1` Set<string> using
 * composite `<COUNTRY_SCOPE>::<REC_ID>` entries while preserving backwards
 * compatibility with legacy bare `<REC_ID>` entries without assuming any
 * default country, inferring ownership from partial/offline catalogues, or
 * destructively discarding unresolved legacy IDs.
 */

import { COUNTRIES, getLivePublicCountries } from '../config/countries';

export const BOOKMARK_SCOPE_SEPARATOR = '::';

export interface BookmarkOwnershipRecord {
  id: string;
  countryCode?: string | null;
  country_code?: string | null;
  countryId?: string | null;
  country_id?: string | null;
}

export interface BookmarkCatalogContext {
  /**
   * Country scopes that must be loaded before legacy bare bookmark IDs may be
   * conclusively assigned to a single country owner.
   * Defaults to all currently LIVE public countries in `COUNTRIES` (never hardcoded).
   */
  expectedCountries?: Iterable<string>;
  /**
   * Country scopes whose recommendation catalogues have actually been loaded.
   * Unioned with explicit country scopes observed on `recommendations`.
   */
  loadedCountries?: Iterable<string>;
  /**
   * Explicit completeness guard. When `false` (e.g. offline fallback or partial
   * in-flight loading), legacy bare ID ownership is never inferred or persisted.
   */
  isCompleteCatalog?: boolean;
}

/**
 * Normalizes any country identifier or ISO code dynamically.
 * Uses the active COUNTRIES registry when present and accepts any future
 * dynamically added country identifier without hardcoding a fixed country list.
 */
export function normalizeBookmarkCountryKey(countryKey: unknown): string {
  const raw = String(countryKey ?? '').trim();
  if (!raw) return '';

  const lower = raw.toLowerCase();
  for (const cfg of COUNTRIES) {
    if (cfg.id.toLowerCase() === lower || cfg.countryCode.toLowerCase() === lower) {
      return cfg.countryCode.toUpperCase();
    }
  }

  // Strip separator defensively so future dynamic keys can never corrupt key parsing
  return raw.replace(/::/g, '_').toUpperCase();
}

export function isScopedBookmarkEntry(entry: string): boolean {
  const idx = entry.indexOf(BOOKMARK_SCOPE_SEPARATOR);
  return idx > 0 && idx < entry.length - BOOKMARK_SCOPE_SEPARATOR.length;
}

export function parseScopedBookmarkEntry(
  entry: string
): { countryScope: string | null; recId: string } {
  const clean = String(entry ?? '').trim();
  if (!clean) return { countryScope: null, recId: '' };

  const idx = clean.indexOf(BOOKMARK_SCOPE_SEPARATOR);
  if (idx > 0 && idx < clean.length - BOOKMARK_SCOPE_SEPARATOR.length) {
    const scope = normalizeBookmarkCountryKey(clean.slice(0, idx));
    const recId = clean.slice(idx + BOOKMARK_SCOPE_SEPARATOR.length).trim();
    if (scope && recId) {
      return { countryScope: scope, recId };
    }
  }

  return { countryScope: null, recId: clean };
}

export function makeScopedBookmarkKey(countryKey: unknown, recId: unknown): string {
  const scope = normalizeBookmarkCountryKey(countryKey);
  const normId = String(recId ?? '').trim();
  if (!normId || normId === '[object Object]') return '';
  if (!scope) return normId;
  return `${scope}${BOOKMARK_SCOPE_SEPARATOR}${normId}`;
}

/**
 * Extracts explicit reliable country ownership from a recommendation record.
 * Never guesses or defaults to any country when explicit ownership is absent.
 */
function extractReliableRecordCountry(rec: BookmarkOwnershipRecord): string {
  const explicit = rec.countryCode ?? rec.country_code ?? rec.countryId ?? rec.country_id;
  if (!explicit) return '';
  return normalizeBookmarkCountryKey(explicit);
}

/**
 * Builds a country-scoped deduplication key `(countryScope, id)` so identical
 * recommendation IDs in different countries never collide inside `uniqueMap`.
 */
export function makeScopedRecommendationKey(record: BookmarkOwnershipRecord): string {
  const normId = String(record?.id ?? '').trim();
  if (!normId) return '';
  const countryScope = extractReliableRecordCountry(record);
  if (!countryScope) return normId;
  return `${countryScope}${BOOKMARK_SCOPE_SEPARATOR}${normId}`;
}

/**
 * Deduplicates recommendation records by country-scoped key `(countryScope, id)`
 * so cross-country records sharing the same `id` are both preserved, while
 * duplicate entries within the same country deduplicate cleanly (last-write-wins).
 */
export function deduplicateRecommendationsByCountry<T extends BookmarkOwnershipRecord>(
  items: ReadonlyArray<T>,
  deletedIds?: ReadonlySet<string>
): T[] {
  const uniqueMap = new Map<string, T>();
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }

  for (const item of items) {
    if (!item) continue;
    const normId = String(item.id ?? '').trim();
    if (!normId) continue;
    const scopedKey = makeScopedRecommendationKey(item);
    if (deletedIds && (deletedIds.has(scopedKey) || deletedIds.has(normId))) {
      continue;
    }
    uniqueMap.set(scopedKey, item);
  }

  return Array.from(uniqueMap.values());
}

/**
 * Determines whether the provided recommendation catalogue covers every expected
 * country scope so legacy bare bookmark ownership can be established conclusively.
 *
 * Fail-closed: returns `false` on offline/partial loads, empty expected scopes,
 * or whenever any expected country has not yet been loaded.
 */
export function isCatalogCompleteForLegacyResolution(
  recommendations?: ReadonlyArray<BookmarkOwnershipRecord>,
  context?: BookmarkCatalogContext
): boolean {
  if (context?.isCompleteCatalog === false) {
    return false;
  }

  const expectedScopes = new Set<string>();
  if (context?.expectedCountries !== undefined) {
    for (const country of context.expectedCountries) {
      const normalized = normalizeBookmarkCountryKey(country);
      if (normalized) expectedScopes.add(normalized);
    }
  } else {
    for (const cfg of getLivePublicCountries()) {
      const normalized = normalizeBookmarkCountryKey(cfg.countryCode);
      if (normalized) expectedScopes.add(normalized);
    }
  }

  if (expectedScopes.size === 0) {
    return false;
  }

  const loadedScopes = new Set<string>();
  if (Array.isArray(recommendations)) {
    for (const rec of recommendations) {
      if (!rec) continue;
      const owner = extractReliableRecordCountry(rec);
      if (owner) loadedScopes.add(owner);
    }
  }

  if (context?.loadedCountries !== undefined) {
    for (const country of context.loadedCountries) {
      const normalized = normalizeBookmarkCountryKey(country);
      if (normalized) loadedScopes.add(normalized);
    }
  }

  for (const expected of expectedScopes) {
    if (!loadedScopes.has(expected)) {
      return false;
    }
  }

  return true;
}

interface OwnershipIndexResult {
  ownersByRecId: Map<string, Set<string>>;
  unattributedRecIds: Set<string>;
}

function buildOwnershipIndexInternal(
  recommendations?: ReadonlyArray<BookmarkOwnershipRecord>
): OwnershipIndexResult {
  const ownersByRecId = new Map<string, Set<string>>();
  const unattributedRecIds = new Set<string>();
  if (!Array.isArray(recommendations) || recommendations.length === 0) {
    return { ownersByRecId, unattributedRecIds };
  }

  for (const rec of recommendations) {
    if (!rec) continue;
    const normId = String(rec.id ?? '').trim();
    if (!normId) continue;
    const owner = extractReliableRecordCountry(rec);
    if (!owner) {
      unattributedRecIds.add(normId);
      continue;
    }

    let set = ownersByRecId.get(normId);
    if (!set) {
      set = new Set<string>();
      ownersByRecId.set(normId, set);
    }
    set.add(owner);
  }

  return { ownersByRecId, unattributedRecIds };
}

/**
 * Indexes recommendation IDs to their reliable explicit country owner(s).
 * If two different countries contain the same ID, both country scopes are recorded
 * so callers can detect ambiguity instead of guessing.
 */
export function buildReliableCountryOwnershipIndex(
  recommendations?: ReadonlyArray<BookmarkOwnershipRecord>
): Map<string, Set<string>> {
  return buildOwnershipIndexInternal(recommendations).ownersByRecId;
}

function resolveConclusiveLegacyOwner(
  recId: string,
  index: OwnershipIndexResult,
  catalogComplete: boolean
): string | null {
  if (!catalogComplete) return null;
  if (index.unattributedRecIds.has(recId)) return null;
  const owners = index.ownersByRecId.get(recId);
  if (!owners || owners.size !== 1) return null;
  const [soleOwner] = Array.from(owners);
  return soleOwner || null;
}

/**
 * Non-destructively reconciles legacy bare bookmark IDs into country-scoped keys
 * ONLY when:
 *   1. The catalogue is conclusively complete across all expected countries, AND
 *   2. Exactly one unambiguous country owner is confirmed by reliable record metadata.
 *
 * - Already-scoped entries are always normalized & deduplicated (even offline/partial).
 * - Legacy bare IDs during incomplete/offline loading are preserved untouched.
 * - Unresolved legacy IDs (0 owners) are preserved untouched.
 * - Ambiguous legacy IDs (>1 owners across countries, or unattributed record collision)
 *   are preserved untouched.
 * - Idempotent: repeated calls produce no duplicates and report `changed: false`.
 */
export function reconcileLegacyBookmarks(
  storedEntries: Iterable<string>,
  recommendations?: ReadonlyArray<BookmarkOwnershipRecord>,
  context?: BookmarkCatalogContext
): { next: Set<string>; changed: boolean } {
  const original = new Set<string>();
  for (const raw of storedEntries) {
    const clean = String(raw ?? '').trim();
    if (clean && clean !== '[object Object]') {
      original.add(clean);
    }
  }

  const catalogComplete = isCatalogCompleteForLegacyResolution(recommendations, context);
  const index = catalogComplete
    ? buildOwnershipIndexInternal(recommendations)
    : { ownersByRecId: new Map<string, Set<string>>(), unattributedRecIds: new Set<string>() };
  const next = new Set<string>();

  for (const entry of original) {
    const parsed = parseScopedBookmarkEntry(entry);
    if (!parsed.recId) continue;

    if (parsed.countryScope) {
      next.add(`${parsed.countryScope}${BOOKMARK_SCOPE_SEPARATOR}${parsed.recId}`);
      continue;
    }

    const soleOwner = resolveConclusiveLegacyOwner(parsed.recId, index, catalogComplete);
    if (soleOwner) {
      next.add(`${soleOwner}${BOOKMARK_SCOPE_SEPARATOR}${parsed.recId}`);
    } else {
      // Preserve unresolved, incomplete-catalog, or ambiguous legacy entry untouched
      next.add(parsed.recId);
    }
  }

  let changed = next.size !== original.size;
  if (!changed) {
    for (const item of next) {
      if (!original.has(item)) {
        changed = true;
        break;
      }
    }
  }

  return { next, changed };
}

/**
 * Returns the Set of raw recommendation IDs bookmarked within `countryKey`.
 * Strictly isolates identical IDs across different countries.
 *
 * Already country-scoped bookmarks always work offline or with partial catalogues.
 * Legacy bare IDs only match when the catalogue is conclusively complete and
 * confirms `countryKey` as the sole unambiguous owner.
 */
export function getCountryBookmarkedIds(
  storedEntries: Iterable<string>,
  countryKey: unknown,
  recommendations?: ReadonlyArray<BookmarkOwnershipRecord>,
  context?: BookmarkCatalogContext
): Set<string> {
  const activeScope = normalizeBookmarkCountryKey(countryKey);
  const result = new Set<string>();
  if (!activeScope) return result;

  const catalogComplete = isCatalogCompleteForLegacyResolution(recommendations, context);
  const index = catalogComplete
    ? buildOwnershipIndexInternal(recommendations)
    : { ownersByRecId: new Map<string, Set<string>>(), unattributedRecIds: new Set<string>() };

  for (const raw of storedEntries) {
    const parsed = parseScopedBookmarkEntry(raw);
    if (!parsed.recId) continue;

    if (parsed.countryScope) {
      if (parsed.countryScope === activeScope) {
        result.add(parsed.recId);
      }
      continue;
    }

    // Legacy bare entry: match ONLY when catalogue is complete and activeScope is sole owner
    if (resolveConclusiveLegacyOwner(parsed.recId, index, catalogComplete) === activeScope) {
      result.add(parsed.recId);
    }
  }

  return result;
}

export function isBookmarkedInCountry(
  storedEntries: Iterable<string>,
  countryKey: unknown,
  recId: unknown,
  recommendations?: ReadonlyArray<BookmarkOwnershipRecord>,
  context?: BookmarkCatalogContext
): boolean {
  const normId = String(recId ?? '').trim();
  if (!normId) return false;
  return getCountryBookmarkedIds(storedEntries, countryKey, recommendations, context).has(normId);
}

/**
 * Toggles a recommendation bookmark strictly within `countryKey`.
 * Never removes or alters bookmarks belonging to other countries or unresolved/ambiguous
 * legacy IDs (including when the catalogue is incomplete or offline).
 */
export function toggleCountryBookmark(
  storedEntries: Iterable<string>,
  countryKey: unknown,
  recId: unknown,
  recommendations?: ReadonlyArray<BookmarkOwnershipRecord>,
  context?: BookmarkCatalogContext
): { next: Set<string>; isAdding: boolean; scopedKey: string } {
  const normId = String(recId ?? '').trim();
  const activeScope = normalizeBookmarkCountryKey(countryKey);
  const next = new Set<string>();
  for (const raw of storedEntries) {
    const clean = String(raw ?? '').trim();
    if (clean && clean !== '[object Object]') {
      next.add(clean);
    }
  }

  if (!normId || normId === '[object Object]' || !activeScope) {
    return { next, isAdding: false, scopedKey: '' };
  }

  const scopedKey = `${activeScope}${BOOKMARK_SCOPE_SEPARATOR}${normId}`;
  const catalogComplete = isCatalogCompleteForLegacyResolution(recommendations, context);
  const index = catalogComplete
    ? buildOwnershipIndexInternal(recommendations)
    : { ownersByRecId: new Map<string, Set<string>>(), unattributedRecIds: new Set<string>() };
  const legacyOwnedUnambiguouslyByActive =
    next.has(normId) &&
    resolveConclusiveLegacyOwner(normId, index, catalogComplete) === activeScope;

  // Normalize any case-variant scoped entry for the same country & recId
  const matchingScopedKeys: string[] = [];
  for (const entry of next) {
    const parsed = parseScopedBookmarkEntry(entry);
    if (parsed.countryScope === activeScope && parsed.recId === normId) {
      matchingScopedKeys.push(entry);
    }
  }

  const currentlyLiked = matchingScopedKeys.length > 0 || legacyOwnedUnambiguouslyByActive;

  if (currentlyLiked) {
    for (const k of matchingScopedKeys) {
      next.delete(k);
    }
    if (legacyOwnedUnambiguouslyByActive) {
      next.delete(normId);
    }
    return { next, isAdding: false, scopedKey };
  }

  next.add(scopedKey);
  if (legacyOwnedUnambiguouslyByActive) {
    next.delete(normId);
  }
  return { next, isAdding: true, scopedKey };
}
