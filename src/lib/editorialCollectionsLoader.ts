/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  EditorialCollection,
  EditorialPillar,
  LoadEditorialCollectionsResult,
  SupabaseEditorialCollectionRow,
  SupabaseEditorialPillarRow,
} from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { safeStorage } from './safeStorage';
import { DEFAULT_EDITORIAL_PILLARS } from '../data/editorialCollections';

const CACHE_KEY_PREFIX = 'idemo_live_collections_v2_';

export interface LoadEditorialCollectionsOptions {
  countryCode?: string;
  includeUnpublished?: boolean;
}

let lazyStaticSerbiaCollectionsPromise: Promise<EditorialCollection[]> | null = null;

async function getStaticSerbiaEditorialCollections(): Promise<EditorialCollection[]> {
  if (!lazyStaticSerbiaCollectionsPromise) {
    lazyStaticSerbiaCollectionsPromise = import('../data/editorialCollections')
      .then((mod) => mod.INITIAL_EDITORIAL_COLLECTIONS.filter((c) => c.isPublished === true))
      .catch(() => []);
  }
  return lazyStaticSerbiaCollectionsPromise;
}

export function getCountryCollectionsCacheKey(countryCode: string): string {
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  return `${CACHE_KEY_PREFIX}${cc}`;
}

export function readCachedEditorialCollections(countryCode: string = 'RS'): EditorialCollection[] | null {
  try {
    const raw = safeStorage.getItem(getCountryCollectionsCacheKey(countryCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed) ? parsed : parsed?.collections;
    if (!Array.isArray(items)) return null;
    // Hard invariant: drafts MUST NEVER be read from public offline cache
    const publishedOnly = items.filter((item: EditorialCollection) => item && item.isPublished === true);
    return publishedOnly.length > 0 ? publishedOnly : null;
  } catch {
    return null;
  }
}

export function persistCachedEditorialCollections(
  countryCode: string,
  collections: EditorialCollection[]
): void {
  if (!Array.isArray(collections)) return;
  // Hard invariant: drafts MUST NEVER enter public offline caches
  const publishedOnly = collections.filter((c) => c && c.isPublished === true);
  try {
    if (publishedOnly.length === 0) {
      safeStorage.removeItem(getCountryCollectionsCacheKey(countryCode));
      return;
    }
    safeStorage.setItem(
      getCountryCollectionsCacheKey(countryCode),
      JSON.stringify({
        savedAt: new Date().toISOString(),
        countryCode: String(countryCode || 'RS').trim().toUpperCase(),
        collections: publishedOnly,
      })
    );
  } catch {
    // Non-fatal offline cache write error
  }
}

async function resolveOfflineOrErrorFallback(
  countryCode: string,
  error: string | null
): Promise<LoadEditorialCollectionsResult> {
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  const cached = readCachedEditorialCollections(cc);
  if (cached && cached.length > 0) {
    return { data: cached, pillars: DEFAULT_EDITORIAL_PILLARS, error, isLive: false };
  }
  // Static fallback applies strictly to RS published baseline when offline or unreachable
  if (cc === 'RS') {
    const staticFallback = await getStaticSerbiaEditorialCollections();
    return { data: staticFallback, pillars: DEFAULT_EDITORIAL_PILLARS, error, isLive: false };
  }
  return { data: [], pillars: DEFAULT_EDITORIAL_PILLARS, error, isLive: false };
}

function mapSupabasePillarRow(row: SupabaseEditorialPillarRow): EditorialPillar {
  return {
    code: String(row.code),
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 100,
    translations: row.translations && typeof row.translations === 'object' ? row.translations : {},
    isActive: row.is_active !== false,
  };
}

export function mapSupabaseEditorialCollectionRow(
  row: SupabaseEditorialCollectionRow
): EditorialCollection {
  const translations = row.translations && typeof row.translations === 'object' ? row.translations : {};
  const enTr = translations.en || {};
  const srTr = translations.sr || {};
  const zhTr = translations.zh || {};

  const pillarJoins = Array.isArray(row.editorial_collection_pillars)
    ? row.editorial_collection_pillars
    : [];
  const pillarCodes: string[] = [];
  const pillars: EditorialPillar[] = [];

  for (const join of pillarJoins) {
    if (!join?.pillar_code) continue;
    pillarCodes.push(join.pillar_code);
    const rawPillar = Array.isArray(join.editorial_pillars)
      ? join.editorial_pillars[0]
      : join.editorial_pillars;
    if (rawPillar && rawPillar.code) {
      pillars.push(mapSupabasePillarRow(rawPillar));
    }
  }
  pillars.sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    id: row.source_id || row.id,
    dbId: row.id,
    countryCode: String(row.country_code || 'RS').trim().toUpperCase(),
    slug: row.slug || undefined,
    pillarCodes,
    pillars: pillars.length > 0 ? pillars : undefined,
    presentationMode:
      row.presentation_mode === 'ordered_journey' ? 'ordered_journey' : 'curated_selection',
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 100,
    titleEn: enTr.title || row.title_en || '',
    titleSr: srTr.title || row.title_sr || undefined,
    titleZh: zhTr.title || row.title_zh || undefined,
    subtitleEn: enTr.subtitle || row.subtitle_en || '',
    subtitleSr: srTr.subtitle || row.subtitle_sr || undefined,
    subtitleZh: zhTr.subtitle || row.subtitle_zh || undefined,
    introductionEn: enTr.introduction || row.introduction_en || '',
    introductionSr: srTr.introduction || row.introduction_sr || undefined,
    introductionZh: zhTr.introduction || row.introduction_zh || undefined,
    heroImage: row.hero_image || '',
    gallery: Array.isArray(row.gallery) ? row.gallery : undefined,
    category: row.category || 'Special Journey',
    estimatedDuration: enTr.estimatedDuration || row.estimated_duration || undefined,
    visitorProfile: Array.isArray(row.visitor_profile) ? row.visitor_profile : undefined,
    recommendedSeason: Array.isArray(row.recommended_season) ? row.recommended_season : undefined,
    estimatedBudget: enTr.estimatedBudget || row.estimated_budget || undefined,
    geographicScope: enTr.geographicScope || row.geographic_scope || undefined,
    recommendationIds: Array.isArray(row.recommendation_ids) ? row.recommendation_ids : [],
    recommendedOrder: Array.isArray(row.recommended_order) ? row.recommended_order : undefined,
    mapRoute: row.map_route || undefined,
    visitorTakeawayEn: enTr.visitorTakeaway || undefined,
    visitorTakeawaySr: srTr.visitorTakeaway || undefined,
    visitorTakeawayZh: zhTr.visitorTakeaway || undefined,
    journeyRationale: enTr.journeyRationale || undefined,
    translations,
    isPublished: row.is_published === true,
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
  };
}

/**
 * Loads Editorial Collections for a specific country from Supabase.
 * - When Supabase responds successfully, strictly respects its authoritative publication
 *   state (never resurrects intentionally unpublished collections via static fallback).
 * - Draft collections (`isPublished === false`) are NEVER written to public offline cache.
 * - Static fallback is used ONLY when offline, unconfigured, or when Supabase errors.
 */
export const loadEditorialCollections = async (
  options?: LoadEditorialCollectionsOptions
): Promise<LoadEditorialCollectionsResult> => {
  const countryCode = String(options?.countryCode || 'RS').trim().toUpperCase();
  const includeUnpublished = Boolean(options?.includeUnpublished);

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return resolveOfflineOrErrorFallback(countryCode, null);
  }

  if (!isSupabaseConfigured()) {
    return resolveOfflineOrErrorFallback(
      countryCode,
      'MISSING_CONFIG: Supabase environment variables not set. Using local offline baseline.'
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return resolveOfflineOrErrorFallback(
      countryCode,
      'CLIENT_INIT_FAILED: Unable to initialize Supabase client instance. Using local offline baseline.'
    );
  }

  try {
    let query = supabase
      .from('editorial_collections')
      .select(`
        id,
        country_code,
        slug,
        category,
        presentation_mode,
        sort_order,
        hero_image,
        gallery,
        recommendation_ids,
        visitor_profile,
        recommended_season,
        map_route,
        translations,
        is_published,
        created_at,
        updated_at,
        editorial_collection_pillars (
          pillar_code,
          editorial_pillars (
            code,
            sort_order,
            translations,
            is_active
          )
        )
      `)
      .eq('country_code', countryCode)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });

    if (!includeUnpublished) {
      query = query.eq('is_published', true);
    }

    const { data, error } = await query;

    if (error) {
      return resolveOfflineOrErrorFallback(
        countryCode,
        `QUERY_FAILED: ${error.message} (code: ${error.code || 'N/A'}). Using local offline baseline.`
      );
    }

    // Supabase responded authoritatively — respect its exact published/unpublished state!
    const rows = Array.isArray(data) ? (data as SupabaseEditorialCollectionRow[]) : [];
    const mappedCollections = rows
      .filter((r) => String(r.country_code || '').trim().toUpperCase() === countryCode)
      .map(mapSupabaseEditorialCollectionRow);

    // Cache ONLY published collections for this country; drafts NEVER enter public cache.
    const publishedCollections = mappedCollections.filter((c) => c.isPublished === true);
    persistCachedEditorialCollections(countryCode, publishedCollections);

    // Collect distinct pillars from loaded collections (or default fallback list)
    const pillarMap = new Map<string, EditorialPillar>();
    for (const p of DEFAULT_EDITORIAL_PILLARS) {
      pillarMap.set(p.code, p);
    }
    for (const c of mappedCollections) {
      for (const p of c.pillars || []) {
        pillarMap.set(p.code, p);
      }
    }

    return {
      data: mappedCollections,
      pillars: Array.from(pillarMap.values()).sort((a, b) => a.sortOrder - b.sortOrder),
      error: null,
      isLive: true,
    };
  } catch (err: any) {
    return resolveOfflineOrErrorFallback(
      countryCode,
      `UNEXPECTED_EXCEPTION: ${err?.message || String(err)}. Using local offline baseline.`
    );
  }
};
