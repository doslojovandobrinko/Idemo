/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EditorialCollection, EditorialPillar, Recommendation } from '../types';
import { DEFAULT_EDITORIAL_PILLARS } from '../data/editorialCollections';
import { UNPUBLISHED_PILOT_COLLECTIONS } from './editorialCollectionPilot';
import {
  getLocalizedValue,
  localizeDurationExpression,
  localizeIndicativeCost,
} from './utils';

export { localizeDurationExpression, localizeIndicativeCost };

/**
 * Higher-level Editorial Collection Service.
 * Provides canonical query, stop resolution (`r.id` and `r.dbId`),
 * 7-language localization with graceful fallback, shared deterministic duration/cost
 * phrase localization (re-exported from src/lib/utils.ts), and pillar label helpers.
 */

/**
 * Strips redundant parenthetical qualifiers ("(indicative)", "(Richtwert)",
 * "(curated selection)", etc.) for crisp practical info cards.
 */
function stripRedundantQualifiers(raw: string): string {
  return String(raw || '')
    .replace(
      /\s*[(（]\s*(indicative|okvirno|tájékoztató|richtwert|orientativo|ориентировочно|参考范围|curated selection|urednički izbor|válogatás|kuratierte auswahl|selección curada|подборка|精选合集)\s*[)）]/gi,
      ''
    )
    .replace(
      /\s+(per experience|po iskustvu|élményenként|je erlebnis|por experiencia|за опыт|\/\s*项)\b/gi,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function findUnpublishedPilotOverlay(collection: EditorialCollection): EditorialCollection | undefined {
  if (!collection || collection.isPublished === true) return undefined;
  const idLower = String(collection.id || '').trim().toLowerCase();
  const slugLower = String(collection.slug || '').trim().toLowerCase();
  return UNPUBLISHED_PILOT_COLLECTIONS.find((p) => {
    const pId = String(p.id || '').trim().toLowerCase();
    const pSlug = String(p.slug || '').trim().toLowerCase();
    return (idLower && pId === idLower) || (slugLower && pSlug === slugLower);
  });
}

/**
 * Resolves a recommendation field in the requested language via the single shared
 * getLocalizedValue helper (preserving live Supabase translations first and applying
 * consolidated read-only fallbacks only when a locale is absent or verbatim English).
 */
export function getLocalizedPilotStopField(
  rec: Recommendation,
  field: 'title' | 'shortDescription' | 'longDescription' | 'location',
  lang: string = 'en'
): string {
  const val = getLocalizedValue(rec, field, normalizeLang(lang));
  return val === `[${field}]` ? '' : val;
}

/**
 * Resolves linked Recommendation objects for a given collection without duplication.
 * Uses `recommendationIds` as authoritative ordering (falling back to legacy `recommendedOrder`
 * only when explicitly supplied on legacy records).
 * Matches both `rec.id` (source_id) and `rec.dbId` (canonical UUID).
 */
export const getRecommendationsForCollection = (
  collection: EditorialCollection,
  allRecommendations: Recommendation[]
): Recommendation[] => {
  if (!collection || !collection.recommendationIds || collection.recommendationIds.length === 0) {
    return [];
  }

  const byId = new Map<string, Recommendation>();
  const byDbId = new Map<string, Recommendation>();
  for (const rec of allRecommendations || []) {
    if (rec.id) byId.set(String(rec.id).trim(), rec);
    if (rec.dbId) byDbId.set(String(rec.dbId).trim(), rec);
  }

  const resolved: Recommendation[] = [];
  const seenCanonicalKeys = new Set<string>();

  let orderedIds = [...collection.recommendationIds];
  if (
    collection.recommendedOrder &&
    collection.recommendedOrder.length === collection.recommendationIds.length
  ) {
    const paired = collection.recommendationIds.map((id, index) => ({
      id,
      order: collection.recommendedOrder![index] ?? index,
    }));
    paired.sort((a, b) => a.order - b.order);
    orderedIds = paired.map((p) => p.id);
  }

  for (const rawId of orderedIds) {
    const key = String(rawId || '').trim();
    if (!key) continue;
    const rec = byId.get(key) || byDbId.get(key);
    if (!rec) continue;
    const dedupKey = String(rec.id || rec.dbId || key);
    if (seenCanonicalKeys.has(dedupKey)) continue;
    resolved.push(rec);
    seenCanonicalKeys.add(dedupKey);
  }

  return resolved;
};

/**
 * Finds all collections that include a specific recommendation ID (or canonical dbId).
 */
export const getCollectionsForRecommendation = (
  recommendationId: string,
  collections: EditorialCollection[]
): EditorialCollection[] => {
  if (!recommendationId || !collections) return [];
  const target = String(recommendationId).trim();
  return collections.filter(
    (c) =>
      Array.isArray(c.recommendationIds) &&
      c.recommendationIds.some((id) => String(id).trim() === target)
  );
};

/**
 * Filters collections by category.
 */
export const filterCollectionsByCategory = (
  collections: EditorialCollection[],
  category: string
): EditorialCollection[] => {
  if (!category || category === 'All') return collections;
  return collections.filter((c) => c.category.toLowerCase() === category.toLowerCase());
};

/**
 * Filters collections by editorial pillar code.
 */
export const filterCollectionsByPillar = (
  collections: EditorialCollection[],
  pillarCode: string
): EditorialCollection[] => {
  if (!pillarCode || pillarCode === 'all') return collections;
  const target = String(pillarCode).trim().toLowerCase();
  return collections.filter(
    (c) =>
      Array.isArray(c.pillarCodes) &&
      c.pillarCodes.some((code) => String(code).trim().toLowerCase() === target)
  );
};

function normalizeLang(lang?: string): string {
  return String(lang || 'en').trim().toLowerCase().split(/[-_]/)[0] || 'en';
}

export const getLocalizedCollectionTitle = (
  collection: EditorialCollection,
  lang: string = 'en'
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  if (collection.translations?.[code]?.title) return collection.translations[code].title!;
  if (code === 'sr' && collection.titleSr) return collection.titleSr;
  if (code === 'zh' && collection.titleZh) return collection.titleZh;
  const pilotOverlay = findUnpublishedPilotOverlay(collection);
  if (pilotOverlay?.translations?.[code]?.title) return pilotOverlay.translations[code].title!;
  return collection.translations?.en?.title || collection.titleEn || '';
};

export const getLocalizedCollectionSubtitle = (
  collection: EditorialCollection,
  lang: string = 'en'
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  if (collection.translations?.[code]?.subtitle) return collection.translations[code].subtitle!;
  if (code === 'sr' && collection.subtitleSr) return collection.subtitleSr;
  if (code === 'zh' && collection.subtitleZh) return collection.subtitleZh;
  const pilotOverlay = findUnpublishedPilotOverlay(collection);
  if (pilotOverlay?.translations?.[code]?.subtitle) return pilotOverlay.translations[code].subtitle!;
  return collection.translations?.en?.subtitle || collection.subtitleEn || '';
};

export const getLocalizedCollectionIntroduction = (
  collection: EditorialCollection,
  lang: string = 'en'
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  if (collection.translations?.[code]?.introduction) {
    return collection.translations[code].introduction!;
  }
  if (code === 'sr' && collection.introductionSr) return collection.introductionSr;
  if (code === 'zh' && collection.introductionZh) return collection.introductionZh;
  const pilotOverlay = findUnpublishedPilotOverlay(collection);
  if (pilotOverlay?.translations?.[code]?.introduction) {
    return pilotOverlay.translations[code].introduction!;
  }
  return collection.translations?.en?.introduction || collection.introductionEn || '';
};

export const getLocalizedCollectionDuration = (
  collection: EditorialCollection,
  lang: string = 'en'
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  const pilotOverlay = findUnpublishedPilotOverlay(collection);
  const raw =
    collection.translations?.[code]?.estimatedDuration ||
    pilotOverlay?.translations?.[code]?.estimatedDuration ||
    collection.translations?.en?.estimatedDuration ||
    collection.estimatedDuration ||
    '';

  // Keep practical info cards concise for unpublished drafts even prior to optional SQL refinement
  if (pilotOverlay?.translations?.[code]?.estimatedDuration && raw.length > 28) {
    return pilotOverlay.translations[code].estimatedDuration!;
  }
  return stripRedundantQualifiers(raw);
};

export const getLocalizedCollectionBudget = (
  collection: EditorialCollection,
  lang: string = 'en'
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  const pilotOverlay = findUnpublishedPilotOverlay(collection);
  const raw =
    collection.translations?.[code]?.estimatedBudget ||
    pilotOverlay?.translations?.[code]?.estimatedBudget ||
    collection.translations?.en?.estimatedBudget ||
    collection.estimatedBudget ||
    '';
  return stripRedundantQualifiers(raw);
};

export const getLocalizedCollectionSeason = (
  collection: EditorialCollection,
  lang: string = 'en'
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  const pilotOverlay = findUnpublishedPilotOverlay(collection);
  const direct =
    collection.translations?.[code]?.recommendedSeasonLabel ||
    pilotOverlay?.translations?.[code]?.recommendedSeasonLabel ||
    collection.translations?.en?.recommendedSeasonLabel;
  if (direct) return direct;
  if (Array.isArray(collection.recommendedSeason) && collection.recommendedSeason.length > 0) {
    return collection.recommendedSeason.join(' · ');
  }
  return '';
};

export const getLocalizedCollectionScope = (
  collection: EditorialCollection,
  lang: string = 'en'
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  const pilotOverlay = findUnpublishedPilotOverlay(collection);
  const raw =
    collection.translations?.[code]?.geographicScope ||
    pilotOverlay?.translations?.[code]?.geographicScope ||
    collection.translations?.en?.geographicScope ||
    collection.geographicScope ||
    '';
  return stripRedundantQualifiers(raw);
};

export const getLocalizedCollectionTakeaway = (
  collection: EditorialCollection,
  lang: string = 'en'
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  const pilotOverlay = findUnpublishedPilotOverlay(collection);

  const rawDirect =
    collection.translations?.[code]?.visitorTakeaway ||
    (code === 'sr' ? collection.visitorTakeawaySr : undefined) ||
    (code === 'zh' ? collection.visitorTakeawayZh : undefined);

  // If an unpublished pilot row in live DB still carries the pre-refinement directional
  // wording ("below" / "ispod") or lacks a translation for `code`, surface the refined draft note.
  const hasBrokenBelowRef =
    typeof rawDirect === 'string' &&
    /\b(below|ispod)\b/i.test(rawDirect) &&
    Boolean(pilotOverlay?.translations?.[code]?.visitorTakeaway);

  if (rawDirect && !hasBrokenBelowRef) {
    return rawDirect;
  }

  if (pilotOverlay?.translations?.[code]?.visitorTakeaway) {
    return pilotOverlay.translations[code].visitorTakeaway!;
  }

  return collection.translations?.en?.visitorTakeaway || collection.visitorTakeawayEn || '';
};

export const getLocalizedCollectionStopRationale = (
  collection: EditorialCollection,
  rec: Pick<Recommendation, 'id' | 'dbId'>,
  lang: string = 'en',
  options?: { allowEnglishFallback?: boolean }
): string => {
  if (!collection) return '';
  const code = normalizeLang(lang);
  const keys = [String(rec.id || '').trim(), String(rec.dbId || '').trim()].filter(Boolean);
  for (const key of keys) {
    const localized = collection.translations?.[code]?.journeyRationale?.[key];
    if (localized) return localized;
  }

  // Non-destructive draft pilot localization fallback (fills missing locales on unpublished drafts)
  const pilotOverlay = findUnpublishedPilotOverlay(collection);
  if (pilotOverlay) {
    for (const key of keys) {
      const pilotLocalized = pilotOverlay.translations?.[code]?.journeyRationale?.[key];
      if (pilotLocalized) return pilotLocalized;
    }
  }

  if (options?.allowEnglishFallback === false && code !== 'en') {
    return '';
  }

  for (const key of keys) {
    const fallback =
      collection.translations?.en?.journeyRationale?.[key] || collection.journeyRationale?.[key];
    if (fallback) return fallback;
  }
  return '';
};

export const getLocalizedPillarLabelsForCollection = (
  collection: EditorialCollection,
  lang: string = 'en',
  knownPillars: EditorialPillar[] = DEFAULT_EDITORIAL_PILLARS
): Array<{ code: string; label: string }> => {
  if (!collection) return [];
  const code = normalizeLang(lang);
  const pillarMap = new Map<string, EditorialPillar>();
  for (const p of knownPillars || []) {
    pillarMap.set(p.code, p);
  }
  for (const p of collection.pillars || []) {
    pillarMap.set(p.code, p);
  }

  const codes =
    Array.isArray(collection.pillarCodes) && collection.pillarCodes.length > 0
      ? collection.pillarCodes
      : (collection.pillars || []).map((p) => p.code);

  const results: Array<{ code: string; label: string }> = [];
  for (const pCode of codes) {
    const pillar = pillarMap.get(pCode);
    const label =
      pillar?.translations?.[code]?.label ||
      pillar?.translations?.en?.label ||
      pCode.replace(/_/g, ' ');
    results.push({ code: pCode, label });
  }
  return results;
};

/**
 * Generates coordinate map points for an Editorial Collection.
 */
export const getCollectionMapCoordinates = (
  collection: EditorialCollection,
  allRecommendations: Recommendation[]
): Array<{ lat: number; lng: number; label: string; recommendationId?: string }> => {
  if (!collection) return [];

  if (collection.mapRoute && collection.mapRoute.length > 0) {
    return collection.mapRoute.map((r) => ({
      lat: r.latitude,
      lng: r.longitude,
      label: r.label || collection.titleEn,
      recommendationId: r.recommendationId,
    }));
  }

  const linkedRecs = getRecommendationsForCollection(collection, allRecommendations);
  const coords: Array<{ lat: number; lng: number; label: string; recommendationId?: string }> = [];

  for (const rec of linkedRecs) {
    if (rec.coordinates && rec.coordinates.lat && rec.coordinates.lng) {
      coords.push({
        lat: rec.coordinates.lat,
        lng: rec.coordinates.lng,
        label: rec.title,
        recommendationId: rec.id,
      });
    }
  }

  return coords;
};
