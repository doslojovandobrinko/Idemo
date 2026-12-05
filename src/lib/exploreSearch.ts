/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure, local, offline-first Explore search helper for IDEMO.
 *
 * Capabilities:
 * - Normalizes case, Serbian Latin diacritics, Serbian & Russian Cyrillic scripts
 *   (including đ/ђ, lj/љ, nj/њ, dž/џ), punctuation, and repeated whitespace.
 * - Pre-indexes recommendations once per (recommendations, language) tuple so
 *   full descriptions are never re-normalized on every keystroke.
 * - Matches meaningful query tokens in any order (logical AND), ranking exact
 *   titles, canonical place names, and approved aliases ahead of location and
 *   description mentions, with original order as a stable tie-breaker.
 * - Offers a one-letter typo suggestion ("Did you mean ...?") only on zero-result
 *   queries when an unambiguous title or alias of sufficient length matches.
 */

export interface ExploreSearchRecommendationLike {
  id: string;
  title?: string;
  location?: string;
  category?: string;
  shortDescription?: string;
  longDescription?: string;
  translations?: Record<
    string,
    {
      title?: string;
      location?: string;
      shortDescription?: string;
      longDescription?: string;
    }
  >;
}

export interface ApprovedAliasEntry {
  display: string;
  normalized: string;
}

export interface IndexedExploreRecommendation<T extends ExploreSearchRecommendationLike = ExploreSearchRecommendationLike> {
  item: T;
  originalIndex: number;
  displayTitle: string;
  /** Primary title variants (active-language title + canonical title + đ→d variant) */
  titleVariants: string[];
  titleTokenSets: string[][];
  /** Approved alias variants */
  aliasVariants: string[];
  aliasTokenSets: string[][];
  /** Location variants (active-language location + canonical location + đ→d variant) */
  locationVariants: string[];
  locationTokenSets: string[][];
  /** Category text */
  categoryText: string;
  categoryTokens: string[];
  /** Editorial descriptions */
  shortDescText: string;
  shortDescTokens: string[];
  longDescText: string;
  longDescTokens: string[];
  /** Combined fast-path token lookup for the full item */
  allTokens: string[];
  allNormalizedText: string;
  /** Candidates eligible for zero-results 1-edit typo suggestions (titles & aliases only) */
  suggestionCandidates: Array<{
    display: string;
    normalized: string;
    tokens: string[];
  }>;
}

export interface ExploreSearchResult<T extends ExploreSearchRecommendationLike = ExploreSearchRecommendationLike> {
  items: T[];
  isQueryActive: boolean;
  normalizedQuery: string;
  suggestion: string | null;
}

const CYRILLIC_TO_LATIN: Record<string, string> = {
  // Serbian Cyrillic (including digraphs љ, њ, џ and đ/ђ)
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  ђ: 'dj',
  е: 'e',
  ж: 'z',
  з: 'z',
  и: 'i',
  ј: 'j',
  к: 'k',
  л: 'l',
  љ: 'lj',
  м: 'm',
  н: 'n',
  њ: 'nj',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  ћ: 'c',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'c',
  џ: 'dz',
  ш: 's',
  // Russian Cyrillic extras so Cyrillic queries from RU visitors also match seamlessly
  ё: 'e',
  й: 'j',
  щ: 'sc',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'ju',
  я: 'ja',
};

const CJK_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

/**
 * Small, verified alias table for canonical Serbian places where visitors
 * commonly search by shortened or alternate names.
 */
export const APPROVED_EXPLORE_ALIASES: Record<string, string[]> = {
  '1': ['Uvac', 'Uvac Gorge', 'Meandri Uvca'],
  '4': ['Vrnjačka Banja'],
  '54': ['St Sava', 'Saint Sava', 'Temple of St Sava', 'St Sava Temple', 'Hram Svetog Save'],
};

/**
 * Normalizes text for deterministic, script- and diacritic-insensitive matching.
 * Does NOT alter displayed strings.
 */
export function normalizeSearchText(raw: string | null | undefined): string {
  if (!raw) return '';
  let out = String(raw).normalize('NFC').toLowerCase();

  // Map Serbian đ and special Latin ligatures before NFD diacritic stripping
  out = out
    .replace(/đ/g, 'dj')
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l');

  // Transliterate Serbian & Russian Cyrillic characters
  let transliterated = '';
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    const mapped = CYRILLIC_TO_LATIN[ch];
    transliterated += mapped !== undefined ? mapped : ch;
  }

  // Strip combining diacritical marks (č/ć→c, š→s, ž→z, ä/ö/ü→a/o/u, etc.)
  const asciiFolded = transliterated
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Replace punctuation/separators with single spaces while preserving letters & digits (including CJK)
  return asciiFolded
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Secondary ASCII-stripped đ→d variant so queries like "Derdap" match "Đerdap"
 * in addition to "Djerdap" / "Ђердап".
 */
function buildAsciiDVariant(raw: string | null | undefined): string | null {
  if (!raw || !/[đĐђЂ]/.test(raw)) return null;
  const replaced = raw.replace(/[đĐђЂ]/g, 'd');
  const norm = normalizeSearchText(replaced);
  return norm || null;
}

function tokenize(normalized: string): string[] {
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

function uniqueStrings(list: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const s of list) {
    if (!s) continue;
    if (!seen.has(s)) {
      seen.add(s);
      result.push(s);
    }
  }
  return result;
}

function getLocalizedField(
  rec: ExploreSearchRecommendationLike,
  field: 'title' | 'location' | 'shortDescription' | 'longDescription',
  language: string
): string {
  if (language && language !== 'en' && rec.translations && rec.translations[language]) {
    const localized = rec.translations[language]?.[field];
    if (localized && localized.trim()) return localized;
  }
  return rec[field] || '';
}

/**
 * Generates minimal abbreviation-equivalent variants (e.g., "Saint X" <-> "St X")
 * without inventing unrelated aliases.
 */
function expandSaintVariants(normalized: string): string[] {
  if (!normalized) return [];
  const variants = [normalized];
  if (/\bsaint\b/.test(normalized)) {
    variants.push(normalized.replace(/\bsaint\b/g, 'st'));
  }
  if (/\bst\b/.test(normalized)) {
    variants.push(normalized.replace(/\bst\b/g, 'saint'));
  }
  return uniqueStrings(variants);
}

/**
 * Pre-builds normalized search index entries once per (recommendations, language).
 */
export function buildExploreSearchIndex<T extends ExploreSearchRecommendationLike>(
  recommendations: T[],
  language: string,
  translations?: Record<string, any>
): IndexedExploreRecommendation<T>[] {
  return recommendations.map((item, originalIndex) => {
    const activeTitle = getLocalizedField(item, 'title', language);
    const canonicalTitle = item.title || '';
    const activeLocation = getLocalizedField(item, 'location', language);
    const canonicalLocation = item.location || '';
    const activeShort = getLocalizedField(item, 'shortDescription', language);
    const activeLong = getLocalizedField(item, 'longDescription', language);
    const canonicalShort = language !== 'en' ? item.shortDescription || '' : '';

    const rawTitles = uniqueStrings([activeTitle, canonicalTitle]);
    const titleVariants = uniqueStrings(
      rawTitles.flatMap((t) => {
        const norm = normalizeSearchText(t);
        return [...expandSaintVariants(norm), buildAsciiDVariant(t)];
      })
    );

    const approvedRawAliases = APPROVED_EXPLORE_ALIASES[item.id] || [];
    const aliasVariants = uniqueStrings(
      approvedRawAliases.flatMap((a) => {
        const norm = normalizeSearchText(a);
        return [...expandSaintVariants(norm), buildAsciiDVariant(a)];
      })
    );

    const rawLocations = uniqueStrings([activeLocation, canonicalLocation]);
    const locationVariants = uniqueStrings(
      rawLocations.flatMap((loc) => [normalizeSearchText(loc), buildAsciiDVariant(loc)])
    );

    // Category text (canonical + localized labels)
    const rawCats = item.category
      ? item.category.split(',').map((c) => c.trim()).filter(Boolean)
      : [];
    const localizedCats = rawCats.map((c) => translations?.['category_' + c.toLowerCase()] || '');
    const categoryText = normalizeSearchText([...rawCats, ...localizedCats].join(' '));

    const shortDescText = normalizeSearchText(
      canonicalShort ? `${activeShort} ${canonicalShort}` : activeShort
    );
    const longDescText = normalizeSearchText(activeLong);

    const titleTokenSets = titleVariants.map(tokenize);
    const aliasTokenSets = aliasVariants.map(tokenize);
    const locationTokenSets = locationVariants.map(tokenize);
    const categoryTokens = tokenize(categoryText);
    const shortDescTokens = tokenize(shortDescText);
    const longDescTokens = tokenize(longDescText);

    const allTokenSet = new Set<string>();
    for (const ts of [...titleTokenSets, ...aliasTokenSets, ...locationTokenSets]) {
      for (const tok of ts) allTokenSet.add(tok);
    }
    for (const tok of categoryTokens) allTokenSet.add(tok);
    for (const tok of shortDescTokens) allTokenSet.add(tok);
    for (const tok of longDescTokens) allTokenSet.add(tok);

    const allNormalizedText = [
      ...titleVariants,
      ...aliasVariants,
      ...locationVariants,
      categoryText,
      shortDescText,
      longDescText,
    ]
      .filter(Boolean)
      .join(' ');

    // Typo-suggestion candidates: strictly titles and approved aliases (never long descriptions)
    const suggestionMap = new Map<string, { display: string; normalized: string; tokens: string[] }>();
    const addSuggestionCandidate = (display: string) => {
      const cleanDisplay = display.trim();
      const norm = normalizeSearchText(cleanDisplay);
      if (!cleanDisplay || !norm) return;
      if (!suggestionMap.has(norm)) {
        suggestionMap.set(norm, {
          display: cleanDisplay,
          normalized: norm,
          tokens: tokenize(norm),
        });
      }
    };
    if (activeTitle) addSuggestionCandidate(activeTitle);
    if (canonicalTitle) addSuggestionCandidate(canonicalTitle);
    for (const alias of approvedRawAliases) {
      addSuggestionCandidate(alias);
    }

    return {
      item,
      originalIndex,
      displayTitle: activeTitle || canonicalTitle,
      titleVariants,
      titleTokenSets,
      aliasVariants,
      aliasTokenSets,
      locationVariants,
      locationTokenSets,
      categoryText,
      categoryTokens,
      shortDescText,
      shortDescTokens,
      longDescText,
      longDescTokens,
      allTokens: Array.from(allTokenSet),
      allNormalizedText,
      suggestionCandidates: Array.from(suggestionMap.values()),
    };
  });
}

function tokenMatchesField(qToken: string, fieldTokens: string[], fieldText: string): 'exact' | 'prefix' | null {
  if (CJK_REGEX.test(qToken)) {
    return fieldText.includes(qToken) ? 'exact' : null;
  }
  let hasPrefix = false;
  for (let i = 0; i < fieldTokens.length; i++) {
    const ft = fieldTokens[i];
    if (ft === qToken) return 'exact';
    if (qToken.length >= 3 && ft.startsWith(qToken)) {
      hasPrefix = true;
    }
  }
  return hasPrefix ? 'prefix' : null;
}

function containsWholePhrase(fieldText: string, queryPhrase: string): boolean {
  if (!fieldText || !queryPhrase) return false;
  if (CJK_REGEX.test(queryPhrase)) {
    return fieldText.includes(queryPhrase);
  }
  const idx = fieldText.indexOf(queryPhrase);
  if (idx === -1) return false;
  const beforeOk = idx === 0 || fieldText[idx - 1] === ' ';
  const afterIdx = idx + queryPhrase.length;
  const afterOk = afterIdx === fieldText.length || fieldText[afterIdx] === ' ';
  if (beforeOk && afterOk) return true;
  // Check subsequent occurrences in case first match was mid-word
  let pos = idx + 1;
  while (pos < fieldText.length) {
    const next = fieldText.indexOf(queryPhrase, pos);
    if (next === -1) return false;
    const bOk = next === 0 || fieldText[next - 1] === ' ';
    const aIdx = next + queryPhrase.length;
    const aOk = aIdx === fieldText.length || fieldText[aIdx] === ' ';
    if (bOk && aOk) return true;
    pos = next + 1;
  }
  return false;
}

function allTokensMatchList(
  queryTokens: string[],
  fieldTokens: string[],
  fieldText: string
): { matched: boolean; allExact: boolean } {
  let allExact = true;
  for (let i = 0; i < queryTokens.length; i++) {
    const res = tokenMatchesField(queryTokens[i], fieldTokens, fieldText);
    if (!res) return { matched: false, allExact: false };
    if (res !== 'exact') allExact = false;
  }
  return { matched: true, allExact };
}

/**
 * Computes a deterministic relevance score (> 0 if matched, 0 if not matched).
 * Exact titles & approved aliases rank first, then title phrases & unordered title matches,
 * then location matches, then description mentions.
 */
function scoreIndexedRecommendation(
  entry: IndexedExploreRecommendation,
  normalizedQuery: string,
  queryTokens: string[]
): number {
  // Fast reject: every query token must match somewhere in the recommendation
  const fullCheck = allTokensMatchList(queryTokens, entry.allTokens, entry.allNormalizedText);
  if (!fullCheck.matched) return 0;

  let bestScore = 0;

  // 1. Title matches (active & canonical)
  for (let i = 0; i < entry.titleVariants.length; i++) {
    const tv = entry.titleVariants[i];
    const tt = entry.titleTokenSets[i];
    if (tv === normalizedQuery) {
      bestScore = Math.max(bestScore, 1000);
    } else if (containsWholePhrase(tv, normalizedQuery)) {
      const startsBonus = tv.startsWith(normalizedQuery) ? 35 : 0;
      bestScore = Math.max(bestScore, 840 + startsBonus);
    } else {
      const m = allTokensMatchList(queryTokens, tt, tv);
      if (m.matched) {
        const sameWordCountBonus = m.allExact && tt.length === queryTokens.length ? 90 : 0;
        const exactBonus = m.allExact ? 30 : 0;
        bestScore = Math.max(bestScore, 760 + exactBonus + sameWordCountBonus);
      }
    }
  }

  // 2. Approved alias matches
  for (let i = 0; i < entry.aliasVariants.length; i++) {
    const av = entry.aliasVariants[i];
    const at = entry.aliasTokenSets[i];
    if (av === normalizedQuery) {
      bestScore = Math.max(bestScore, 960);
    } else if (containsWholePhrase(av, normalizedQuery)) {
      bestScore = Math.max(bestScore, 830);
    } else {
      const m = allTokensMatchList(queryTokens, at, av);
      if (m.matched) {
        bestScore = Math.max(bestScore, m.allExact ? 780 : 740);
      }
    }
  }

  if (bestScore >= 740) {
    return bestScore;
  }

  // 3. Location matches (strictly below direct title/alias matches so destinations outrank events)
  for (let i = 0; i < entry.locationVariants.length; i++) {
    const lv = entry.locationVariants[i];
    const lt = entry.locationTokenSets[i];
    if (lv === normalizedQuery) {
      bestScore = Math.max(bestScore, 600);
    } else if (containsWholePhrase(lv, normalizedQuery)) {
      bestScore = Math.max(bestScore, 540);
    } else {
      const m = allTokensMatchList(queryTokens, lt, lv);
      if (m.matched) {
        bestScore = Math.max(bestScore, m.allExact ? 490 : 450);
      }
    }
  }

  if (bestScore >= 450) {
    return bestScore;
  }

  // 4. Combined title + alias + location token coverage (e.g. "Sjenica Uvac" or "Vracar Sava")
  const primaryText = [...entry.titleVariants, ...entry.aliasVariants, ...entry.locationVariants].join(' ');
  const primaryTokens = [
    ...entry.titleTokenSets.flat(),
    ...entry.aliasTokenSets.flat(),
    ...entry.locationTokenSets.flat(),
  ];
  const primaryCheck = allTokensMatchList(queryTokens, primaryTokens, primaryText);
  if (primaryCheck.matched) {
    return primaryCheck.allExact ? 420 : 390;
  }

  // 5. Category & short description matches
  if (containsWholePhrase(entry.categoryText, normalizedQuery)) {
    return 350;
  }
  if (containsWholePhrase(entry.shortDescText, normalizedQuery)) {
    return 320;
  }
  const shortCombinedTokens = [...primaryTokens, ...entry.categoryTokens, ...entry.shortDescTokens];
  const shortCombinedText = `${primaryText} ${entry.categoryText} ${entry.shortDescText}`;
  const shortCheck = allTokensMatchList(queryTokens, shortCombinedTokens, shortCombinedText);
  if (shortCheck.matched) {
    return shortCheck.allExact ? 250 : 220;
  }

  // 6. Long description mentions (lowest tier)
  if (containsWholePhrase(entry.longDescText, normalizedQuery)) {
    return 170;
  }
  return fullCheck.allExact ? 120 : 100;
}

/**
 * Returns true if strings `a` and `b` are within Damerau-Levenshtein distance 1
 * (single substitution, single insertion, single deletion, or adjacent transposition).
 */
export function isEditDistanceOne(a: string, b: string): boolean {
  if (a === b) return false;
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > 1) return false;

  if (lenA === lenB) {
    let diffs = 0;
    let firstDiff = -1;
    let secondDiff = -1;
    for (let i = 0; i < lenA; i++) {
      if (a[i] !== b[i]) {
        diffs++;
        if (diffs === 1) firstDiff = i;
        else if (diffs === 2) secondDiff = i;
        else return false;
      }
    }
    if (diffs === 1) return true;
    // Adjacent transposition (e.g. "uvca" vs "uvac")
    if (
      diffs === 2 &&
      secondDiff === firstDiff + 1 &&
      a[firstDiff] === b[secondDiff] &&
      a[secondDiff] === b[firstDiff]
    ) {
      return true;
    }
    return false;
  }

  // Insertion / deletion (|lenA - lenB| === 1)
  const shorter = lenA < lenB ? a : b;
  const longer = lenA < lenB ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i++;
      j++;
    } else {
      if (skipped) return false;
      skipped = true;
      j++;
    }
  }
  return true;
}

/**
 * Finds an unambiguous 1-edit typo suggestion strictly against titles and approved aliases
 * of sufficient length (>= 4 characters). Never fuzzy-matches against long descriptions.
 */
function findUnambiguousTypoSuggestion(
  indexed: IndexedExploreRecommendation[],
  normalizedQuery: string,
  queryTokens: string[]
): string | null {
  if (!normalizedQuery || normalizedQuery.length < 4 || CJK_REGEX.test(normalizedQuery)) {
    return null;
  }

  // 1. Check full-title or full-alias 1-edit matches first (works for single & multi-word queries)
  const fullMatches = new Map<string, { display: string; recIds: Set<string> }>();
  for (let i = 0; i < indexed.length; i++) {
    const entry = indexed[i];
    for (const cand of entry.suggestionCandidates) {
      if (cand.normalized.length < 4) continue;
      if (isEditDistanceOne(normalizedQuery, cand.normalized)) {
        const existing = fullMatches.get(cand.normalized);
        if (existing) {
          existing.recIds.add(entry.item.id);
        } else {
          fullMatches.set(cand.normalized, {
            display: cand.display,
            recIds: new Set([entry.item.id]),
          });
        }
      }
    }
  }

  if (fullMatches.size === 1) {
    const only = Array.from(fullMatches.values())[0];
    return only.display;
  }
  if (fullMatches.size > 1) {
    return null;
  }

  // 2. For single-word queries (length >= 4), check unambiguous 1-edit match against distinct title/alias words
  if (queryTokens.length === 1) {
    const qTok = queryTokens[0];
    const wordMatches = new Map<string, { display: string; recIds: Set<string> }>();

    for (let i = 0; i < indexed.length; i++) {
      const entry = indexed[i];
      for (const cand of entry.suggestionCandidates) {
        const rawWords = cand.display.split(/[\s\-–—,/()]+/).filter(Boolean);
        for (const rawWord of rawWords) {
          const normWord = normalizeSearchText(rawWord);
          if (normWord.length < 4) continue;
          if (isEditDistanceOne(qTok, normWord)) {
            const existing = wordMatches.get(normWord);
            if (existing) {
              existing.recIds.add(entry.item.id);
            } else {
              wordMatches.set(normWord, {
                display: rawWord,
                recIds: new Set([entry.item.id]),
              });
            }
          }
        }
      }
    }

    if (wordMatches.size === 1) {
      const only = Array.from(wordMatches.values())[0];
      return only.display;
    }
  }

  return null;
}

/**
 * Searches pre-indexed Explore recommendations locally.
 * - Blank query returns the input items unchanged in their original order.
 * - Non-empty query filters by normalized token matching and ranks by relevance
 *   (with stable original order as tie-breaker).
 * - Zero matches runs the unambiguous 1-edit typo check against titles/aliases only.
 */
export function runExploreSearch<T extends ExploreSearchRecommendationLike>(
  indexed: IndexedExploreRecommendation<T>[],
  rawQuery: string,
  options?: {
    preserveInputOrder?: boolean;
  }
): ExploreSearchResult<T> {
  const trimmed = (rawQuery || '').trim();
  if (!trimmed) {
    return {
      items: indexed.map((entry) => entry.item),
      isQueryActive: false,
      normalizedQuery: '',
      suggestion: null,
    };
  }

  const normalizedQuery = normalizeSearchText(trimmed);
  const queryTokens = tokenize(normalizedQuery);
  if (queryTokens.length === 0) {
    return {
      items: [],
      isQueryActive: true,
      normalizedQuery: '',
      suggestion: null,
    };
  }

  const scored: Array<{ entry: IndexedExploreRecommendation<T>; score: number }> = [];
  for (let i = 0; i < indexed.length; i++) {
    const entry = indexed[i];
    const score = scoreIndexedRecommendation(entry, normalizedQuery, queryTokens);
    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  if (scored.length === 0) {
    const suggestion = findUnambiguousTypoSuggestion(indexed, normalizedQuery, queryTokens);
    return {
      items: [],
      isQueryActive: true,
      normalizedQuery,
      suggestion,
    };
  }

  if (!options?.preserveInputOrder) {
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.entry.originalIndex - b.entry.originalIndex;
    });
  }

  return {
    items: scored.map((s) => s.entry.item),
    isQueryActive: true,
    normalizedQuery,
    suggestion: null,
  };
}
