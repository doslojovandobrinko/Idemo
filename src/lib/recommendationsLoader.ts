/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Recommendation } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { CANONICAL_PRIMARY_MEDIA_MAP } from '../data/canonicalPrimaryMediaMap';
import { getActiveDestinationPackage } from './destinationPackageManager';
import {
  getApprovedPrimaryMedia,
  extractPersistedMediaApproval,
  extractPersistedMediaGallery,
} from './recommendationMediaService';
import { isRecordForCountry, isSerbiaDestinationRecord } from './destinationIsolation';
import { safeStorage } from './safeStorage';
import { CountryIsoCode, findCountryConfigStrict, getAllRegisteredCountries } from '../config/countries';
import { PILOT_STOP_MISSING_TRANSLATIONS } from '../data/translations/serbia/pilotStopTranslations';

export function normalizeLoadedCountryCode(raw: unknown, recId?: string): CountryIsoCode | null {
  const clean = String(raw || '').trim();
  if (clean) {
    const cfg = findCountryConfigStrict(clean);
    return cfg ? cfg.countryCode : null;
  }
  const idClean = String(recId || '').trim().toLowerCase();
  const prefixMatch = idClean.match(/^([a-z]{2,3})[-_]/);
  if (prefixMatch) {
    const cfg = findCountryConfigStrict(prefixMatch[1]);
    if (cfg) return cfg.countryCode;
  }
  return 'RS';
}

function isSupportedGroupRecord(
  row: Record<string, any>,
  options: {
    isKnownCanonicalSerbiaRecord?: boolean;
    idCandidates?: Array<string | null | undefined>;
    textCandidates?: Array<string | null | undefined>;
  }
): boolean {
  if (isSerbiaDestinationRecord(row, options)) return true;
  for (const cfg of getAllRegisteredCountries()) {
    if (cfg.id === 'serbia') continue;
    if (isRecordForCountry(cfg.id, row, options)) return true;
  }
  return false;
}

let lazyStaticRecsMapPromise: Promise<Map<string, Recommendation>> | null = null;

async function getStaticFallbackRecommendationsMap(): Promise<Map<string, Recommendation>> {
  if (!lazyStaticRecsMapPromise) {
    lazyStaticRecsMapPromise = import('../data/recommendations/serbia')
      .then((mod) => new Map(mod.INITIAL_RECOMMENDATIONS.map((r) => [r.id, r])))
      .catch(() => new Map<string, Recommendation>());
  }
  return lazyStaticRecsMapPromise;
}

export const LAST_KNOWN_RECOMMENDATIONS_STORAGE_KEY = 'idemo_last_known_live_recs_v2';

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
      if (
        !isSupportedGroupRecord(item as unknown as Record<string, any>, {
          isKnownCanonicalSerbiaRecord: Boolean(CANONICAL_PRIMARY_MEDIA_MAP[item.id]),
          idCandidates: [item.id],
          textCandidates: [item.location, item.translations?.sr?.location],
        })
      ) {
        continue;
      }
      validItems.push({
        ...item,
        image: getApprovedPrimaryMedia(item.id, item.image, item.mediaApproval ?? null),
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
  // Hard invariant: never write unpublished drafts, non-LIVE countries, or test countries to visitor offline cache
  const publicLiveOnly = recommendations.filter((r) => {
    if (!r || (r as any).isPublished === false) return false;
    const cfg = findCountryConfigStrict(r.countryCode || 'RS');
    return Boolean(cfg && cfg.publicLaunchStatus === 'LIVE' && cfg.isTestCountry !== true);
  });
  if (publicLiveOnly.length === 0) {
    return false;
  }
  try {
    const payload: CachedRecommendationsEnvelope = {
      savedAt: new Date().toISOString(),
      recommendations: publicLiveOnly,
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
  service_area_id?: string | null;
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
  metadata?: Record<string, any> | null;
  translations?: Record<string, any> | null;
  truth_curation?: Record<string, any> | null;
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

function hasPopulatedObject(val: unknown): val is Record<string, any> {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val) && Object.keys(val as Record<string, any>).length > 0);
}

/**
 * Determines whether live Supabase rows still need one-time static hydration
 * (only true if <80% of canonical Serbia rows have metadata or translations populated).
 */
export function shouldHydrateFromStaticFallback(rows: SupabaseRecommendationRow[]): boolean {
  let canonicalCount = 0;
  let withMetadata = 0;
  let withTranslations = 0;

  for (const row of rows) {
    const recId = row.source_id;
    if (!recId || !CANONICAL_PRIMARY_MEDIA_MAP[recId]) continue;
    canonicalCount++;
    if (hasPopulatedObject(row.metadata)) withMetadata++;
    if (hasPopulatedObject(row.translations)) withTranslations++;
  }

  if (canonicalCount === 0) return false;
  return withMetadata / canonicalCount < 0.8 || withTranslations / canonicalCount < 0.8;
}

function mergeRecommendationTranslations(
  row: SupabaseRecommendationRow,
  staticTranslations?: Recommendation['translations']
): Recommendation['translations'] {
  const merged: Record<string, any> = {};

  if (staticTranslations && typeof staticTranslations === 'object') {
    for (const [lang, entry] of Object.entries(staticTranslations)) {
      if (entry && typeof entry === 'object') {
        merged[lang] = { ...entry };
      }
    }
  }

  if (row.translations && typeof row.translations === 'object' && !Array.isArray(row.translations)) {
    for (const [lang, entry] of Object.entries(row.translations)) {
      if (entry && typeof entry === 'object') {
        merged[lang] = { ...(merged[lang] || {}), ...entry };
      }
    }
  }

  // Strictly additive fallback for missing pilot-stop locales (e.g. hu, or missing de/es/ru/zh on 116/132/G-01..G-07).
  // NEVER overwrites any translation already present on the live Supabase recommendation row.
  const recKey = String(row.source_id || '').trim();
  if (recKey) {
    for (const [lang, recMap] of Object.entries(PILOT_STOP_MISSING_TRANSLATIONS)) {
      const candidate = recMap?.[recKey];
      if (!candidate) continue;
      if (!merged[lang] || (!merged[lang].title && !merged[lang].shortDescription)) {
        merged[lang] = { ...candidate, ...(merged[lang] || {}) };
      }
    }
  }

  const existingEn = merged.en || {};
  if (row.best_time_to_visit_en || row.insider_tip_en || Object.keys(existingEn).length > 0) {
    merged.en = {
      ...existingEn,
      title: row.title_en || existingEn.title,
      shortDescription: row.short_description_en || existingEn.shortDescription,
      longDescription: row.long_description_en || existingEn.longDescription,
      location: row.location_en || existingEn.location,
      bestTimeToVisit: row.best_time_to_visit_en || existingEn.bestTimeToVisit,
      insiderTip: row.insider_tip_en || existingEn.insiderTip,
    };
  }

  const existingSr = merged.sr || {};
  merged.sr = {
    ...existingSr,
    title: row.title_sr || existingSr.title,
    shortDescription: row.short_description_sr || existingSr.shortDescription,
    longDescription: row.long_description_sr || existingSr.longDescription,
    location: row.location_sr || existingSr.location,
    bestTimeToVisit: row.best_time_to_visit_sr || existingSr.bestTimeToVisit,
    insiderTip: row.insider_tip_sr || existingSr.insiderTip,
  };

  return merged as Recommendation['translations'];
}

export interface LoadRecommendationsOptions {
  includeDraftsForCountryCode?: string;
  /** Optional injected Supabase-compatible client for isolated unit/acceptance testing. */
  supabaseClientOverride?: any;
}

export const loadRecommendations = async (
  options?: LoadRecommendationsOptions
): Promise<LoadRecommendationsResult> => {
  const hasDraftScopeArg =
    options !== undefined &&
    options.includeDraftsForCountryCode !== undefined &&
    options.includeDraftsForCountryCode !== null &&
    String(options.includeDraftsForCountryCode).trim() !== '';
  const requestedDraftCode = hasDraftScopeArg
    ? String(options!.includeDraftsForCountryCode).trim().toUpperCase()
    : null;

  // Fail closed for scoped Studio draft requests: only authorized registered countries
  // (populated via authoritative Studio country scope / static config) may be queried.
  // Arbitrary ISO syntax must NEVER authorize access or fall back to public LIVE caches.
  let draftCountryCode: string | null = null;
  if (requestedDraftCode) {
    const registeredCfg = findCountryConfigStrict(requestedDraftCode);
    if (!registeredCfg) {
      return {
        data: [],
        error: `UNREGISTERED_OR_UNAUTHORIZED_COUNTRY: "${requestedDraftCode}" is not an authorized registered country.`,
        isLive: false,
      };
    }
    draftCountryCode = registeredCfg.countryCode.toUpperCase();
  }

  // Fast offline short-circuit: never block cold offline startup on a remote network call
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (draftCountryCode) {
      return {
        data: [],
        error: 'OFFLINE_DRAFT_PREVIEW_UNAVAILABLE: Connect to load private country drafts.',
        isLive: false,
      };
    }
    return resolveLocalFallbackRecommendations(null);
  }

  const injectedClient = options?.supabaseClientOverride;
  if (!injectedClient && !isSupabaseConfigured()) {
    if (draftCountryCode) {
      return {
        data: [],
        error: 'SUPABASE_UNCONFIGURED_FOR_DRAFT_PREVIEW: Database connection is required to preview private drafts.',
        isLive: false,
      };
    }
    return resolveLocalFallbackRecommendations(null);
  }

  const supabase = injectedClient || getSupabaseClient();
  if (!supabase) {
    if (draftCountryCode) {
      return {
        data: [],
        error: 'SUPABASE_UNAVAILABLE_FOR_DRAFT_PREVIEW: Database client unavailable.',
        isLive: false,
      };
    }
    return resolveLocalFallbackRecommendations(null);
  }

  try {
    const baseSelectColumns = `
        id,
        source_id,
        service_area_id,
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
    const ssotJsonColumns = 'metadata, translations, truth_curation';
    const multiCountryColumn = 'country_code';

    let primaryQuery = supabase
      .from('recommendations')
      .select(`${baseSelectColumns}, ${multiCountryColumn}, ${moodCoordColumns}, ${proprietaryColumns}, ${ssotJsonColumns}`);
    if (draftCountryCode) {
      primaryQuery = primaryQuery.eq('country_code', draftCountryCode);
    } else {
      primaryQuery = primaryQuery.eq('is_published', true);
    }
    let { data, error } = await primaryQuery;

    // Progressive fallback if multi-country or Phase 2 SSOT columns are not yet present
    if (draftCountryCode) {
      // Scoped draft queries MUST NEVER drop `.eq('country_code', draftCountryCode)` or switch to `.eq('is_published', true)`.
      if (error && /country_code/i.test(error.message || '')) {
        return {
          data: [],
          error: `COUNTRY_SCOPE_COLUMN_UNAVAILABLE: ${error.message}`,
          isLive: false,
        };
      }
      if (
        error &&
        /metadata|translations|truth_curation|coordinate_x|coordinate_y|exclusive_partner_id|is_partner_proprietary|source_proposal_id|42703/i.test(
          error.message || ''
        )
      ) {
        const retryScopedWithOptional = await supabase
          .from('recommendations')
          .select(`${baseSelectColumns}, ${multiCountryColumn}, ${moodCoordColumns}, ${proprietaryColumns}`)
          .eq('country_code', draftCountryCode);
        data = retryScopedWithOptional.data as any;
        error = retryScopedWithOptional.error;

        if (error && /country_code/i.test(error.message || '')) {
          return {
            data: [],
            error: `COUNTRY_SCOPE_COLUMN_UNAVAILABLE: ${error.message}`,
            isLive: false,
          };
        }

        if (
          error &&
          /coordinate_x|coordinate_y|exclusive_partner_id|is_partner_proprietary|source_proposal_id|42703/i.test(
            error.message || ''
          )
        ) {
          const retryScopedBase = await supabase
            .from('recommendations')
            .select(`${baseSelectColumns}, ${multiCountryColumn}`)
            .eq('country_code', draftCountryCode);
          data = retryScopedBase.data as any;
          error = retryScopedBase.error;
        }
      }
    } else {
      if (error && /country_code|metadata|translations|truth_curation|42703/i.test(error.message || '')) {
        const retryWithCountryOnly = await supabase
          .from('recommendations')
          .select(`${baseSelectColumns}, ${multiCountryColumn}, ${moodCoordColumns}, ${proprietaryColumns}`)
          .eq('is_published', true);
        data = retryWithCountryOnly.data as any;
        error = retryWithCountryOnly.error;

        if (error && /country_code|42703/i.test(error.message || '')) {
          const retryWithoutCountry = await supabase
            .from('recommendations')
            .select(`${baseSelectColumns}, ${moodCoordColumns}, ${proprietaryColumns}, ${ssotJsonColumns}`)
            .eq('is_published', true);
          data = retryWithoutCountry.data as any;
          error = retryWithoutCountry.error;
        }

        if (error && /metadata|translations|truth_curation|42703/i.test(error.message || '')) {
          const retryWithoutSsotJson = await supabase
            .from('recommendations')
            .select(`${baseSelectColumns}, ${moodCoordColumns}, ${proprietaryColumns}`)
            .eq('is_published', true);
          data = retryWithoutSsotJson.data as any;
          error = retryWithoutSsotJson.error;
        }
      }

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
    }

    if (error || !data || data.length === 0) {
      if (draftCountryCode) {
        if (error) {
          return {
            data: [],
            error: `DRAFT_QUERY_ERROR: ${error.message}`,
            isLive: false,
          };
        }
        return {
          data: [],
          error: null,
          isLive: true,
        };
      }
      return resolveLocalFallbackRecommendations(
        error ? `FALLBACK_TO_LOCAL: Database error (${error.message}). Preserved local recommendations.` : null
      );
    }

    const rows = data as SupabaseRecommendationRow[];

    // Only dynamically import the 512 KB static Serbia baseline if live Supabase rows are largely
    // unmigrated (<80% canonical metadata or translation coverage). Individual items that genuinely
    // have no extra metadata (e.g., PKG-028) or newly created live rows must NOT trigger this chunk.
    const needsStaticHydration = shouldHydrateFromStaticFallback(rows);

    const staticRecsMap = needsStaticHydration
      ? await getStaticFallbackRecommendationsMap()
      : new Map<string, Recommendation>();

    const mappedRecommendations: Recommendation[] = [];
    let rejectedRowCount = 0;

    for (const row of rows) {
      if (!row.source_id || !row.title_en || !row.category || !row.short_description_en) {
        rejectedRowCount++;
        continue;
      }

      const recId = row.source_id;
      if (recId === 'G-09') {
        continue;
      }
      const staticMatch = staticRecsMap.get(recId);
      const isKnownCanonical = Boolean(CANONICAL_PRIMARY_MEDIA_MAP[recId] || staticMatch);

      // Strict scoped draft equality guard: returned row MUST carry an explicit country_code
      // matching the requested authorized draft country — never allow cross-country or untagged bleed.
      if (draftCountryCode) {
        const rawRowCc = String((row as any).country_code || '').trim();
        const explicitRowCfg = rawRowCc ? findCountryConfigStrict(rawRowCc) : null;
        if (!explicitRowCfg || explicitRowCfg.countryCode.toUpperCase() !== draftCountryCode) {
          rejectedRowCount++;
          continue;
        }
      }

      // Multi-Country Group Guard:
      // Allow verified IDEMO Group countries (RS, ME, HR) and reject foreign/unconfigured destinations
      if (
        !isSupportedGroupRecord(row as Record<string, any>, {
          isKnownCanonicalSerbiaRecord: isKnownCanonical,
          idCandidates: [recId],
          textCandidates: [row.location_en, row.location_sr],
        })
      ) {
        rejectedRowCount++;
        continue;
      }

      const rowCountryCode = normalizeLoadedCountryCode((row as any).country_code, recId);
      if (!rowCountryCode || (draftCountryCode && rowCountryCode.toUpperCase() !== draftCountryCode)) {
        rejectedRowCount++;
        continue;
      }
      const rowCountryCfg = findCountryConfigStrict(rowCountryCode);
      const fallbackCountryLabel = rowCountryCfg?.nativeName || rowCountryCfg?.name?.en || rowCountryCode;
      const fallbackCountryImage =
        rowCountryCode === 'RS'
          ? '/src/assets/images/uvac_meanders_1778841048759.png'
          : rowCountryCfg?.wheelImage || '/assets/countries/serbia.jpg';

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

      const meta = hasPopulatedObject(row.metadata) ? row.metadata : {};
      const candidateImage =
        row.image_url ||
        CANONICAL_PRIMARY_MEDIA_MAP[recId] ||
        staticMatch?.image ||
        fallbackCountryImage;
      const persistedMediaApproval = extractPersistedMediaApproval(meta);
      const persistedMediaGallery = extractPersistedMediaGallery(meta);
      const persistedMediaReviewStatus =
        typeof meta.mediaReviewStatus === 'string' && meta.mediaReviewStatus.trim()
          ? meta.mediaReviewStatus.trim()
          : undefined;
      const isMandatoryRoots =
        meta.mandatoryRoots === true || String(meta.mandatoryRoots || '').toLowerCase() === 'true';
      const approvedImage = getApprovedPrimaryMedia(recId, candidateImage, persistedMediaApproval);

      mappedRecommendations.push({
        id: recId,
        dbId: row.id,
        countryCode: rowCountryCode,
        ...(row.is_published === false ? { isPublished: false } : {}),
        serviceAreaId: row.service_area_id || staticMatch?.serviceAreaId || undefined,
        title: row.title_en,
        category: row.category,
        shortDescription: row.short_description_en,
        longDescription: row.long_description_en || row.short_description_en || staticMatch?.longDescription || '',
        image: approvedImage,
        mediaApproval: persistedMediaApproval,
        ...(persistedMediaGallery.length > 0 ? { mediaGallery: persistedMediaGallery } : {}),
        ...(persistedMediaReviewStatus ? { mediaReviewStatus: persistedMediaReviewStatus } : {}),
        ...(isMandatoryRoots ? { mandatoryRoots: true } : {}),
        duration: row.duration || staticMatch?.duration || '2-4 hours',
        travelTime: row.travel_time || staticMatch?.travelTime || '1-2 hours',
        travelTimeMinutes: row.travel_time_minutes ?? staticMatch?.travelTimeMinutes ?? 60,
        location: row.location_en || staticMatch?.location || fallbackCountryLabel,
        estimatedCost: row.estimated_cost || staticMatch?.estimatedCost || 'Moderate',
        preferredTransport: row.preferred_transport || staticMatch?.preferredTransport || 'Car',
        coordinateX: coordX,
        coordinateY: coordY,
        badge: meta.badge ?? staticMatch?.badge,
        equivalents: meta.equivalents ?? staticMatch?.equivalents,
        radius: meta.radius ?? staticMatch?.radius,
        energy: meta.energy ?? staticMatch?.energy,
        social: meta.social ?? staticMatch?.social,
        luxury: meta.luxury ?? staticMatch?.luxury,
        urbanity: meta.urbanity ?? staticMatch?.urbanity,
        nature: meta.nature ?? staticMatch?.nature,
        weatherDependency: meta.weatherDependency ?? staticMatch?.weatherDependency,
        seasonality: meta.seasonality ?? staticMatch?.seasonality,
        familySuitability: meta.familySuitability ?? staticMatch?.familySuitability,
        accessibility: meta.accessibility ?? staticMatch?.accessibility,
        premiumLevel: meta.premiumLevel ?? staticMatch?.premiumLevel,
        budgetLevel: meta.budgetLevel ?? staticMatch?.budgetLevel,
        recommendedVisitDuration: meta.recommendedVisitDuration ?? staticMatch?.recommendedVisitDuration,
        website: meta.website ?? staticMatch?.website,
        phone: meta.phone ?? staticMatch?.phone,
        conciergePhone: meta.conciergePhone ?? staticMatch?.conciergePhone,
        coordinates:
          row.latitude != null && row.longitude != null
            ? { lat: Number(row.latitude), lng: Number(row.longitude) }
            : staticMatch?.coordinates,
        exclusivePartnerId: row.exclusive_partner_id ?? null,
        isPartnerProprietary: Boolean(row.is_partner_proprietary || row.exclusive_partner_id),
        sourceProposalId: row.source_proposal_id ?? null,
        bestTimeToVisitEn: row.best_time_to_visit_en || staticMatch?.bestTimeToVisitEn,
        bestTimeToVisitSr: row.best_time_to_visit_sr || staticMatch?.bestTimeToVisitSr,
        insiderTipEn: row.insider_tip_en || staticMatch?.insiderTipEn,
        insiderTipSr: row.insider_tip_sr || staticMatch?.insiderTipSr,
        moods: Array.isArray(row.moods) && row.moods.length > 0 ? row.moods : staticMatch?.moods,
        truthCuration: hasPopulatedObject(row.truth_curation) ? row.truth_curation : staticMatch?.truthCuration,
        translations: mergeRecommendationTranslations(row, staticMatch?.translations),
      });
    }

    if (mappedRecommendations.length === 0) {
      if (draftCountryCode) {
        return {
          data: [],
          error: `DRAFT_MAPPER_REJECTION: ${rows.length} database row(s) returned for ${draftCountryCode}, but none passed strict country validation (${rejectedRowCount} rejected).`,
          isLive: false,
        };
      }
      return resolveLocalFallbackRecommendations(
        `MAPPER_REJECTION: ${rows.length} database row(s) returned, but none matched IDEMO destination validation (${rejectedRowCount} row(s) rejected). Preserved local recommendations.`
      );
    }

    if (!draftCountryCode) {
      persistCachedRecommendationsSnapshot(mappedRecommendations);
    }

    return {
      data: mappedRecommendations,
      error: null,
      isLive: true,
    };
  } catch (err: any) {
    if (draftCountryCode) {
      return {
        data: [],
        error: `OFFLINE_OR_NETWORK_EXCEPTION: ${err?.message || String(err)}`,
        isLive: false,
      };
    }
    return resolveLocalFallbackRecommendations(
      `OFFLINE_OR_NETWORK_EXCEPTION: ${err?.message || String(err)}`
    );
  }
};


