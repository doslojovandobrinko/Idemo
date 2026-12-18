/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure, deterministic Home Carousel anti-duplicate guardrail & canonical alias resolver.
 *
 * Responsibilities:
 * 1. Prevents duplicate recommendation IDs from ever appearing twice in the carousel.
 * 2. Prevents visually identical images (even across different path prefixes or
 *    .png / .webp / .jpg extensions) from appearing adjacent or within a configurable
 *    sliding window (default: 4 cards), preserving ranked relevance while eliminating
 *    back-to-back photo repetition (e.g., Manasija '2' next to Valley of the Kings '121').
 * 3. Preserves pinned first-impression prefix items untouched at the front of the deck.
 * 4. Resolves soft-retired Serbia duplicate IDs cleanly to their canonical winner so
 *    existing bookmarks, itineraries, quick plans, and seasonal highlights never break.
 */

export interface CarouselGuardrailItem {
  id: string;
  image?: string | null;
}

export interface CarouselGuardrailOptions {
  /** Minimum number of cards between two items sharing the same visual image key. Defaults to 4. */
  minImageSpacing?: number;
  /** Number of leading items whose exact order should be preserved (e.g. pinned first-impression cards). */
  preservePrefixCount?: number;
}

/**
 * Canonical redirect map for Serbia Tier 1 & Tier 2 soft-retired duplicate records.
 * Keeps saved user itineraries, bookmarks, seasonal highlights, and deep links working seamlessly.
 */
export const MERGED_SERBIA_RECOMMENDATION_ALIAS_MAP: Readonly<Record<string, string>> = Object.freeze({
  '36': 'G-03',
  'PKG-028': 'G-03',
  '67': 'G-02',
  'PKG-006': 'G-02',
  '52': '140',
  '8': 'G-01',
  '142': 'G-01',
  '109': '38',
  '145': '38',
  '147': '61',
  'PKG-017': '61',
  '4': 'PKG-024',
  '34': '124',
  '25': '132',
  'PKG-007': '16',
  '113': '62',
  'PKG-018': '46',
  '103': '48',
  '125': '56',
  '135': '6',
  '75': '12',
  'G-10': '141',
});

/**
 * Resolves a recommendation ID to its canonical winner when the ID has been soft-retired.
 * If `availableIds` is provided, returns the canonical ID only when the canonical target is
 * available (and the original ID is not preferred or already missing).
 */
export function resolveCanonicalRecommendationId(
  id: string,
  availableIds?: ReadonlySet<string>
): string {
  const normalized = String(id ?? '').trim();
  if (!normalized) return normalized;
  const canonical = MERGED_SERBIA_RECOMMENDATION_ALIAS_MAP[normalized];
  if (!canonical) return normalized;
  if (!availableIds) return canonical;
  if (availableIds.has(canonical)) return canonical;
  return normalized;
}

/**
 * Extracts a normalized visual fingerprint for an image URL/path so that
 * `/src/assets/images/foo_123.webp` and `https://.../assets/images/foo_123.png?v=2`
 * produce the exact same image key (`foo_123`).
 */
export function normalizeCarouselImageKey(image?: string | null): string {
  const raw = String(image ?? '').trim();
  if (!raw) return '';
  const withoutQuery = raw.split(/[?#]/)[0] || '';
  const segments = withoutQuery.split('/').filter(Boolean);
  const filename = (segments[segments.length - 1] || withoutQuery).toLowerCase();
  return filename.replace(/\.(webp|png|jpe?g|avif|gif)$/i, '');
}

/**
 * Deduplicates by ID and greedily spaces out any recommendations that share the same
 * normalized visual image key so two cards with identical photography never appear
 * side-by-side in the Home carousel. Never drops unique recommendations.
 */
export function applyCarouselAntiDuplicateGuardrail<T extends CarouselGuardrailItem>(
  items: readonly T[],
  options: CarouselGuardrailOptions = {}
): T[] {
  if (!Array.isArray(items) || items.length <= 1) {
    return Array.isArray(items) ? [...items] : [];
  }

  const minSpacing = Math.max(1, Math.floor(options.minImageSpacing ?? 4));
  const preservePrefixCount = Math.max(0, Math.floor(options.preservePrefixCount ?? 0));

  // Step 1: Strict ID deduplication (first occurrence wins)
  const seenIds = new Set<string>();
  const uniqueItems: T[] = [];
  for (const item of items) {
    const id = String(item?.id ?? '').trim();
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    uniqueItems.push(item);
  }

  if (uniqueItems.length <= 1) {
    return uniqueItems;
  }

  // Step 2: Preserve pinned prefix items in exact order
  const prefixLen = Math.min(preservePrefixCount, uniqueItems.length);
  const result: T[] = uniqueItems.slice(0, prefixLen);
  const recentKeys: string[] = result.map((item) => normalizeCarouselImageKey(item.image));
  const pool: T[] = uniqueItems.slice(prefixLen);

  // Step 3: Greedy image-spacing selection (preserves ranking as closely as possible)
  while (pool.length > 0) {
    const windowStart = Math.max(0, recentKeys.length - minSpacing);
    const recentWindow = new Set<string>();
    for (let i = windowStart; i < recentKeys.length; i++) {
      if (recentKeys[i]) recentWindow.add(recentKeys[i]);
    }

    let chosenIndex = -1;
    for (let i = 0; i < pool.length; i++) {
      const key = normalizeCarouselImageKey(pool[i].image);
      if (!key || !recentWindow.has(key)) {
        chosenIndex = i;
        break;
      }
    }

    // Graceful fallback: if every remaining item shares an image with the recent window,
    // pick the item whose image appeared longest ago (never drop valid items).
    if (chosenIndex === -1) {
      let bestIdx = 0;
      let earliestLastSeen = Infinity;
      for (let i = 0; i < pool.length; i++) {
        const key = normalizeCarouselImageKey(pool[i].image);
        const lastIdx = recentKeys.lastIndexOf(key);
        if (lastIdx < earliestLastSeen) {
          earliestLastSeen = lastIdx;
          bestIdx = i;
        }
      }
      chosenIndex = bestIdx;
    }

    const [chosen] = pool.splice(chosenIndex, 1);
    result.push(chosen);
    recentKeys.push(normalizeCarouselImageKey(chosen.image));
  }

  return result;
}
