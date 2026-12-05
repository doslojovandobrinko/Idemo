/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Recommendation } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import { getActiveDestinationPackage } from './destinationPackageManager';
import { getApprovedPrimaryMedia } from './recommendationMediaService';
import { isSerbiaDestinationRecord } from './destinationIsolation';
import { safeStorage } from './safeStorage';

const staticRecsMap = new Map(INITIAL_RECOMMENDATIONS.map(r => [r.id, r]));

export const LAST_KNOWN_RECOMMENDATIONS_STORAGE_KEY = 'idemo_last_known_live_recs_v1';

export interface LoadRecommendationsResult {
  data: Recommendation[] | null;
  error: string | null;
  isLive: boolean;
  packageVersion?: string;
  fromLocalCache?: boolean;
}

interface CachedRecommendationsEnvelope {
  savedAt: string;
  recommendations: Recommendation[];
}

export function readCachedRecommendationsSnapshot(): Recommendation[] | null {
  try {
    const raw = safeStorage.getItem(LAST_KNOWN_RECOMMENDATIONS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRecommendationsEnvelope | Recommendation[];
    const items = Array.isArray(parsed) ? parsed : parsed?.recommendations;
    if (!Array.isArray(items) || items.length === 0) return null;

    const validItems: Recommendation[] = [];
    for (const item of items) {
      if (!item || typeof item !== 'object' || !item.id || !item.title || !item.category) {
        continue;
      }
      if (item.id === 'G-09') continue;
      const staticMatch = staticRecsMap.get(item.id);
      if (
        !isSerbiaDestinationRecord(item as unknown as Record<string, any>, {
          isKnownCanonicalSerbiaRecord: Boolean(staticMatch),
          idCandidates: [item.id],
          textCandidates: [item.location, item.translations?.sr?.location],
        })
      ) {
        continue;
      }
      validItems.push({
        ...item,
        image: getApprovedPrimaryMedia(item.id, item.image),
      });
    }

    return validItems.length > 0 ? validItems : null;
  } catch {
    return null;
  }
}

export function persistCachedRecommendationsSnapshot(recommendations: Recommendation[]): boolean {
  if (!Array.isArray(recommendations) || recommendations.length === 0) {
    return false;
  }
  try {
    const payload: CachedRecommendationsEnvelope = {
      savedAt: new Date().toISOString(),
      recommendations,
    };
    safeStorage.setItem(LAST_KNOWN_RECOMMENDATIONS_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('[IDEMO Recommendations Loader] Could not persist offline snapshot:', err);
    return false;
  }
}

async function resolveLocalFallbackRecommendations(errorMessage: string | null = null): Promise<LoadRecommendationsResult> {
  const cachedSnapshot = readCachedRecommendationsSnapshot();
  if (cachedSnapshot && cachedSnapshot.length > 0) {
    return {
      data: cachedSnapshot,
      error: errorMessage,
      isLive: false,
      fromLocalCache: true,
    };
  }

  const pkg = await getActiveDestinationPackage();
  return {
    data: pkg.recommendations,
    error: errorMessage,
    isLive: false,
    packageVersion: pkg.manifest.packageVersion,
    fromLocalCache: false,
  };
}

export interface SupabaseRecommendationRow {
  id: string;
  source_id?: string | null;
  title_en: string;
  title_sr?: string | null;
  category?: string | null;
  short_description_en?: string | null;
  short_description_sr?: string | null;
  long_description_en?: string | null;
  long_description_sr?: string | null;
  image_url?: string | null;
  duration?: string | null;
  travel_time?: string | null;
  travel_time_minutes?: number | null;
  location_en?: string | null;
  location_sr?: string | null;
  estimated_cost?: string | null;
  preferred_transport?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  best_time_to_visit_en?: string | null;
  best_time_to_visit_sr?: string | null;
  insider_tip_en?: string | null;
  insider_tip_sr?: string | null;
  moods?: string[] | null;
  ranking_score?: number | null;
  is_published?: boolean;
  coordinate_x?: number | null;
  coordinate_y?: number | null;
  exclusive_partner_id?: string | null;
  is_partner_proprietary?: boolean | null;
  source_proposal_id?: string | null;
}

export function deriveCategoryFallbackCoordinates(category?: string): { x: number; y: number } {
  const cat = typeof category === 'string' ? category.split(',')[0].trim().toLowerCase() : '';
  if (cat.includes('nature')) return { x: 3.5, y: -3.8 };
  if (cat.includes('history')) return { x: -2.0, y: 2.5 };
  if (cat.includes('gastronomy')) return { x: -2.5, y: 1.5 };
  if (cat.includes('clubbing')) return { x: 2.0, y: 3.5 };
  if (cat.includes('wellbeing')) return { x: -3.0, y: -2.5 };
  if (cat.includes('travel')) return { x: 2.0, y: -1.5 };
  if (cat.includes('medical')) return { x: -3.5, y: 1.0 };
  return { x: 1.5, y: -1.5 };
}

export const loadRecommendations = async (): Promise<LoadRecommendationsResult> => {
  // Fast offline short-circuit: never block cold offline startup on a remote network call
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return resolveLocalFallbackRecommendations(null);
  }

  if (!isSupabaseConfigured()) {
    return resolveLocalFallbackRecommendations(null);
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return resolveLocalFallbackRecommendations(null);
  }

  try {
    const baseSelectColumns = `
        id,
        source_id,
        title_en,
        title_sr,
        category,
        short_description_en,
        short_description_sr,
        long_description_en,
        long_description_sr,
        image_url,
        duration,
        travel_time,
        travel_time_minutes,
        location_en,
        location_sr,
        estimated_cost,
        preferred_transport,
        latitude,
        longitude,
        best_time_to_visit_en,
        best_time_to_visit_sr,
        insider_tip_en,
        insider_tip_sr,
        moods,
        ranking_score,
        is_published
      `;

    const moodCoordColumns = 'coordinate_x, coordinate_y';
    const proprietaryColumns = 'exclusive_partner_id, is_partner_proprietary, source_proposal_id';

    let { data, error } = await supabase
      .from('recommendations')
      .select(`${baseSelectColumns}, ${moodCoordColumns}, ${proprietaryColumns}`)
      .eq('is_published', true);

    // Backward-compatible progressive fallback if migrations 20261203030000 or 20261205050000
    // have not yet been applied on live Supabase.
    if (error && /coordinate_x|coordinate_y|exclusive_partner_id|is_partner_proprietary|source_proposal_id|42703/i.test(error.message || '')) {
      const missingMoodCols = /coordinate_x|coordinate_y/i.test(error.message || '');
      const intermediateColumns = missingMoodCols
        ? `${baseSelectColumns}, ${proprietaryColumns}`
        : `${baseSelectColumns}, ${moodCoordColumns}`;

      const retryIntermediate = await supabase
        .from('recommendations')
        .select(intermediateColumns)
        .eq('is_published', true);
      data = retryIntermediate.data as any;
      error = retryIntermediate.error;

      if (error && /coordinate_x|coordinate_y|exclusive_partner_id|is_partner_proprietary|source_proposal_id|42703/i.test(error.message || '')) {
        const retryBase = await supabase
          .from('recommendations')
          .select(baseSelectColumns)
          .eq('is_published', true);
        data = retryBase.data as any;
        error = retryBase.error;
      }
    }

    if (error || !data || data.length === 0) {
      return resolveLocalFallbackRecommendations(
        error ? `FALLBACK_TO_LOCAL: Database error (${error.message}). Preserved local recommendations.` : null
      );
    }

    const mappedRecommendations: Recommendation[] = [];
    let rejectedRowCount = 0;

    for (const row of data as SupabaseRecommendationRow[]) {
      if (!row.source_id || !row.title_en || !row.category || !row.short_description_en) {
        rejectedRowCount++;
        continue;
      }

      const recId = row.source_id;
      if (recId === 'G-09') {
        continue;
      }
      const staticMatch = staticRecsMap.get(recId);

      // Multi-Country Destination Isolation Guard:
      // Strictly exclude Montenegro, Croatia, North Macedonia, Bulgaria, and any other non-Serbia rows
      if (
        !isSerbiaDestinationRecord(row as Record<string, any>, {
          isKnownCanonicalSerbiaRecord: Boolean(staticMatch),
          idCandidates: [recId],
          textCandidates: [row.location_en, row.location_sr],
        })
      ) {
        continue;
      }

      const fallbackCoords = deriveCategoryFallbackCoordinates(row.category);
      const parseMoodCoord = (value: unknown): number | null => {
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        if (typeof value === 'string' && value.trim() !== '') {
          const parsed = Number(value);
          if (Number.isFinite(parsed)) return parsed;
        }
        return null;
      };
      const coordX =
        parseMoodCoord(row.coordinate_x) ??
        parseMoodCoord((row as any).coordinateX) ??
        parseMoodCoord(staticMatch?.coordinateX) ??
        fallbackCoords.x;
      const coordY =
        parseMoodCoord(row.coordinate_y) ??
        parseMoodCoord((row as any).coordinateY) ??
        parseMoodCoord(staticMatch?.coordinateY) ??
        fallbackCoords.y;

      const candidateImage = row.image_url || staticMatch?.image || '/src/assets/images/uvac_meanders_1778841048759.png';
      const approvedImage = getApprovedPrimaryMedia(recId, candidateImage);

      mappedRecommendations.push({
        id: recId,
        dbId: row.id,
        title: row.title_en,
        category: row.category,
        shortDescription: row.short_description_en,
        longDescription: row.long_description_en || row.short_description_en || staticMatch?.longDescription || '',
        image: approvedImage,
        duration: row.duration || staticMatch?.duration || '2-4 hours',
        travelTime: row.travel_time || staticMatch?.travelTime || '1-2 hours',
        travelTimeMinutes: row.travel_time_minutes ?? staticMatch?.travelTimeMinutes ?? 60,
        location: row.location_en || staticMatch?.location || 'Serbia',
        estimatedCost: row.estimated_cost || staticMatch?.estimatedCost || 'Moderate',
        preferredTransport: row.preferred_transport || staticMatch?.preferredTransport || 'Car',
        coordinateX: coordX,
        coordinateY: coordY,
        badge: staticMatch?.badge,
        equivalents: staticMatch?.equivalents,
        radius: staticMatch?.radius,
        energy: staticMatch?.energy,
        social: staticMatch?.social,
        luxury: staticMatch?.luxury,
        urbanity: staticMatch?.urbanity,
        nature: staticMatch?.nature,
        weatherDependency: staticMatch?.weatherDependency,
        seasonality: staticMatch?.seasonality,
        familySuitability: staticMatch?.familySuitability,
        accessibility: staticMatch?.accessibility,
        premiumLevel: staticMatch?.premiumLevel,
        budgetLevel: staticMatch?.budgetLevel,
        recommendedVisitDuration: staticMatch?.recommendedVisitDuration,
        website: staticMatch?.website,
        phone: staticMatch?.phone,
        conciergePhone: staticMatch?.conciergePhone,
        coordinates:
          row.latitude != null && row.longitude != null
            ? { lat: Number(row.latitude), lng: Number(row.longitude) }
            : staticMatch?.coordinates,
        exclusivePartnerId: row.exclusive_partner_id ?? null,
        isPartnerProprietary: Boolean(row.is_partner_proprietary || row.exclusive_partner_id),
        sourceProposalId: row.source_proposal_id ?? null,
        translations: {
          sr: {
            title: row.title_sr || staticMatch?.translations?.sr?.title,
            shortDescription: row.short_description_sr || staticMatch?.translations?.sr?.shortDescription,
            longDescription: row.long_description_sr || staticMatch?.translations?.sr?.longDescription,
            location: row.location_sr || staticMatch?.translations?.sr?.location,
          },
        },
      });
    }

    if (mappedRecommendations.length === 0) {
      return resolveLocalFallbackRecommendations(
        `MAPPER_REJECTION: ${data.length} database row(s) returned, but none matched Serbia validation (${rejectedRowCount} row(s) rejected). Preserved local recommendations.`
      );
    }

    persistCachedRecommendationsSnapshot(mappedRecommendations);

    return {
      data: mappedRecommendations,
      error: null,
      isLive: true,
    };
  } catch (err: any) {
    return resolveLocalFallbackRecommendations(
      `OFFLINE_OR_NETWORK_EXCEPTION: ${err?.message || String(err)}`
    );
  }
};


