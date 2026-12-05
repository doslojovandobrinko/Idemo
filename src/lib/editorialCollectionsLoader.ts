/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EditorialCollection, LoadEditorialCollectionsResult, SupabaseEditorialCollectionRow } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { isSerbiaDestinationRecord } from './destinationIsolation';
import { safeStorage } from './safeStorage';

const LAST_KNOWN_COLLECTIONS_STORAGE_KEY = 'idemo_last_known_live_collections_v1';
const CANONICAL_SERBIA_COLLECTION_IDS = new Set(['EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005']);

let lazyStaticCollectionsPromise: Promise<EditorialCollection[]> | null = null;

async function getStaticEditorialCollections(): Promise<EditorialCollection[]> {
  if (!lazyStaticCollectionsPromise) {
    lazyStaticCollectionsPromise = import('../data/editorialCollections')
      .then((mod) => mod.INITIAL_EDITORIAL_COLLECTIONS)
      .catch(() => []);
  }
  return lazyStaticCollectionsPromise;
}

function readCachedEditorialCollections(): EditorialCollection[] | null {
  try {
    const raw = safeStorage.getItem(LAST_KNOWN_COLLECTIONS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed) ? parsed : parsed?.collections;
    return Array.isArray(items) && items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

function persistCachedEditorialCollections(collections: EditorialCollection[]): void {
  if (!Array.isArray(collections) || collections.length === 0) return;
  try {
    safeStorage.setItem(
      LAST_KNOWN_COLLECTIONS_STORAGE_KEY,
      JSON.stringify({ savedAt: new Date().toISOString(), collections })
    );
  } catch {
    // Non-fatal offline cache write error
  }
}

async function resolveFallbackCollections(error: string | null, isLive = false): Promise<LoadEditorialCollectionsResult> {
  const cached = readCachedEditorialCollections();
  if (cached && cached.length > 0) {
    return { data: cached, error, isLive };
  }
  const staticFallback = await getStaticEditorialCollections();
  return { data: staticFallback, error, isLive };
}

/**
 * Loads Editorial Collections from Supabase backend if available,
 * falling back gracefully to cached snapshot or lazy static collections for offline-first support.
 */
export const loadEditorialCollections = async (): Promise<LoadEditorialCollectionsResult> => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return resolveFallbackCollections(null, false);
  }

  if (!isSupabaseConfigured()) {
    return resolveFallbackCollections(
      'MISSING_CONFIG: Supabase environment variables not set. Using local static baseline.',
      false
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return resolveFallbackCollections(
      'CLIENT_INIT_FAILED: Unable to initialize Supabase client instance. Using local static baseline.',
      false
    );
  }

  try {
    const { data, error } = await supabase
      .from('editorial_collections')
      .select(`
        id,
        source_id,
        title_en,
        title_sr,
        title_zh,
        subtitle_en,
        subtitle_sr,
        subtitle_zh,
        introduction_en,
        introduction_sr,
        introduction_zh,
        hero_image,
        gallery,
        category,
        estimated_duration,
        visitor_profile,
        recommended_season,
        estimated_budget,
        geographic_scope,
        recommendation_ids,
        recommended_order,
        map_route,
        is_published,
        created_at,
        updated_at
      `)
      .eq('is_published', true);

    if (error) {
      return resolveFallbackCollections(
        `QUERY_FAILED: ${error.message} (code: ${error.code || 'N/A'}). Using local static baseline.`,
        false
      );
    }

    if (!data || data.length === 0) {
      return resolveFallbackCollections(null, true);
    }

    const rows = data as SupabaseEditorialCollectionRow[];
    const needsStaticHydration = rows.some(
      (row) => !row.title_en || !row.subtitle_en || !row.introduction_en || !row.hero_image
    );
    const staticCollectionsMap = needsStaticHydration
      ? new Map((await getStaticEditorialCollections()).map((c) => [c.id, c]))
      : new Map<string, EditorialCollection>();

    const mappedCollections: EditorialCollection[] = [];

    for (const row of rows) {
      const collectionId = row.source_id || row.id;
      const staticMatch = staticCollectionsMap.get(collectionId);

      // Multi-Country Destination Isolation Guard:
      // Strictly exclude Montenegro, Croatia, North Macedonia, Bulgaria, and any other non-Serbia collections
      if (
        !isSerbiaDestinationRecord(row as Record<string, any>, {
          isKnownCanonicalSerbiaRecord: CANONICAL_SERBIA_COLLECTION_IDS.has(collectionId) || Boolean(staticMatch),
          idCandidates: [collectionId],
          textCandidates: [
            row.geographic_scope,
            row.title_en,
            row.title_sr,
            row.subtitle_en,
            row.subtitle_sr,
          ],
        })
      ) {
        continue;
      }

      mappedCollections.push({
        id: collectionId,
        dbId: row.id,
        titleEn: row.title_en || staticMatch?.titleEn || '',
        titleSr: row.title_sr || staticMatch?.titleSr,
        titleZh: row.title_zh || staticMatch?.titleZh,
        subtitleEn: row.subtitle_en || staticMatch?.subtitleEn || '',
        subtitleSr: row.subtitle_sr || staticMatch?.subtitleSr,
        subtitleZh: row.subtitle_zh || staticMatch?.subtitleZh,
        introductionEn: row.introduction_en || staticMatch?.introductionEn || '',
        introductionSr: row.introduction_sr || staticMatch?.introductionSr,
        introductionZh: row.introduction_zh || staticMatch?.introductionZh,
        heroImage: row.hero_image || staticMatch?.heroImage || '',
        gallery: row.gallery || staticMatch?.gallery,
        category: row.category || staticMatch?.category || 'Special Journey',
        estimatedDuration: row.estimated_duration || staticMatch?.estimatedDuration,
        visitorProfile: row.visitor_profile || staticMatch?.visitorProfile,
        recommendedSeason: row.recommended_season || staticMatch?.recommendedSeason,
        estimatedBudget: row.estimated_budget || staticMatch?.estimatedBudget,
        geographicScope: row.geographic_scope || staticMatch?.geographicScope,
        recommendationIds: row.recommendation_ids || staticMatch?.recommendationIds || [],
        recommendedOrder: row.recommended_order || staticMatch?.recommendedOrder,
        mapRoute: row.map_route || staticMatch?.mapRoute,
        isPublished: row.is_published ?? true,
        createdAt: row.created_at || undefined,
        updatedAt: row.updated_at || undefined,
        translations: {
          sr: {
            title: row.title_sr || staticMatch?.translations?.sr?.title,
            subtitle: row.subtitle_sr || staticMatch?.translations?.sr?.subtitle,
            introduction: row.introduction_sr || staticMatch?.translations?.sr?.introduction,
            estimatedDuration: row.estimated_duration || staticMatch?.translations?.sr?.estimatedDuration,
            geographicScope: row.geographic_scope || staticMatch?.translations?.sr?.geographicScope,
            estimatedBudget: row.estimated_budget || staticMatch?.translations?.sr?.estimatedBudget,
          },
          zh: {
            title: row.title_zh || staticMatch?.translations?.zh?.title,
            subtitle: row.subtitle_zh || staticMatch?.translations?.zh?.subtitle,
            introduction: row.introduction_zh || staticMatch?.translations?.zh?.introduction,
          },
        },
      });
    }

    if (mappedCollections.length === 0) {
      return resolveFallbackCollections(null, true);
    }

    persistCachedEditorialCollections(mappedCollections);

    return {
      data: mappedCollections,
      error: null,
      isLive: true,
    };
  } catch (err: any) {
    return resolveFallbackCollections(
      `UNEXPECTED_EXCEPTION: ${err?.message || String(err)}. Using local static baseline.`,
      false
    );
  }
};
