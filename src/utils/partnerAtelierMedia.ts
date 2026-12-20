/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Atelier — Authoritative Read-Only Media Helper
 *
 * Strictly delegates recommendation thumbnail resolution to the existing
 * Principle 40 human-approved media pipeline (`resolveControlledPrimaryMedia`)
 * and `getOptimizedImageUrl`. Never mutates canonical media, never invents
 * URLs, and never substitutes imagery from another country or unrelated venue.
 */

import { COUNTRY_BY_CODE, type CountryIsoCode } from '../config/countries';
import {
  resolveControlledPrimaryMedia,
  extractPersistedMediaApproval,
  type PersistedMediaApprovalMeta,
} from '../lib/recommendationMediaService';
import { getOptimizedImageUrl } from './assetHelper';

export interface AtelierHeroAsset {
  src: string;
  srcSet: string;
  sizes: string;
  width: number;
  height: number;
  aspectRatio: string;
}

/**
 * Approved collaborative Partner Atelier hero artwork encoded directly from
 * the Creator-supplied IMG_9580_45b400d8.png (1586x992 native, no upscaling).
 */
export const ATELIER_COLLABORATIVE_HERO: AtelierHeroAsset = {
  src: '/assets/partner-atelier/atelier-hero-800.webp',
  srcSet:
    '/assets/partner-atelier/atelier-hero-800.webp 800w, /assets/partner-atelier/atelier-hero-1586.webp 1586w',
  sizes: '(max-width: 768px) 100vw, 760px',
  width: 1586,
  height: 992,
  aspectRatio: '1586 / 992',
};

export interface AtelierRecommendationMediaSource {
  id?: string | number | null;
  source_id?: string | number | null;
  recommendation_id?: string | number | null;
  db_id?: string | null;
  title?: string | null;
  location?: string | null;
  category?: string | null;
  country_id?: string | null;
  country_code?: string | null;
  image?: string | null;
  image_url?: string | null;
  approved_image_url?: string | null;
  metadata?: unknown;
  mediaApproval?: PersistedMediaApprovalMeta | null;
}

export interface AtelierThumbnailResolution {
  resolvedUrl: string | null;
  hasApprovedMedia: boolean;
  authoritySource:
    | 'session_human_approval'
    | 'supabase_governed_storage'
    | 'supabase_human_approved_ssot'
    | 'canonical_static_safeguard'
    | 'supabase_new_record'
    | 'none';
  matchedRecommendationId: string | null;
}

export interface AtelierOpenRequestMediaResolution {
  resolvedUrl: string | null;
  alt: string;
  matchKind: 'exact_recommendation_activity' | 'approved_gateway_city' | 'none';
  matchedRecommendationId: string | null;
}

const COUNTRY_ID_TO_CODE: Record<string, string> = {
  serbia: 'RS',
  montenegro: 'ME',
  croatia: 'HR',
  hungary: 'HU',
};

/**
 * Strictly verified gateway city aliases matching the exact city depicted in
 * each country's already-approved `COUNTRY_BY_CODE[code].wheelImage` asset.
 * Never maps unrelated towns or regions to a capital photo.
 */
const APPROVED_GATEWAY_CITY_ALIASES: Record<CountryIsoCode, readonly string[]> = {
  RS: ['belgrade', 'beograd', 'belgrad', 'kalemegdan'],
  ME: ['perast', 'kotor', 'boka bay', 'boka kotorska', 'bay of kotor'],
  HR: ['dubrovnik'],
  HU: ['budapest'],
};

/**
 * Known bilingual place aliases used solely to verify geographical equality
 * between a visitor's destination label and an existing recommendation's title/location.
 */
const PLACE_ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['belgrade', 'beograd', 'belgrad'],
  ['novi sad', 'ujvidek'],
  ['fruska gora', 'fruška gora'],
  ['djerdap', 'đerdap', 'iron gates'],
  ['boka kotorska', 'boka bay', 'bay of kotor', 'kotor'],
];

const GENERIC_ACTIVITY_STOPWORDS = new Set<string>([
  'with', 'from', 'that', 'this', 'near', 'around', 'into', 'over', 'about',
  'looking', 'want', 'would', 'like', 'love', 'need', 'interested', 'seeking',
  'experience', 'experiences', 'visit', 'trip', 'tour', 'tours', 'guide', 'guided',
  'private', 'local', 'authentic', 'special', 'unique', 'custom', 'personalized',
  'half', 'full', 'hours', 'hour', 'days', 'morning', 'afternoon', 'evening', 'sunset',
  'guests', 'guest', 'people', 'person', 'group', 'family', 'friends', 'couple', 'adults',
  'serbia', 'montenegro', 'croatia', 'hungary', 'srbija', 'crna', 'gora', 'hrvatska',
  'region', 'district', 'area', 'country', 'city', 'town', 'village', 'place',
  'western', 'eastern', 'southern', 'northern', 'central', 'north', 'south', 'east', 'west',
  'mountain', 'mountains', 'highlands', 'valley', 'national', 'park', 'best', 'good', 'nice',
  'please', 'recommendations', 'recommendation', 'arrange', 'something', 'explore',
]);

export function normalizeAtelierCountryCode(
  countryCode?: string | null,
  countryId?: string | null
): string | null {
  const rawCode = (countryCode || '').trim().toUpperCase();
  if (rawCode && rawCode.length === 2) return rawCode;

  const rawId = (countryId || '').trim().toLowerCase();
  if (!rawId) return null;
  if (COUNTRY_ID_TO_CODE[rawId]) return COUNTRY_ID_TO_CODE[rawId];
  if (rawId.length === 2) return rawId.toUpperCase();
  return rawId.toUpperCase();
}

function normalizeId(value?: string | number | null): string {
  if (value === null || value === undefined) return '';
  return String(value).trim().toLowerCase();
}

function normalizeTitle(value?: string | null): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeAsciiFold(value?: string | null): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'dj')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDistinctiveTokens(text: string, excludeTokens: Set<string>): Set<string> {
  const folded = normalizeAsciiFold(text);
  const tokens = new Set<string>();
  for (const raw of folded.split(' ')) {
    if (raw.length < 4) continue;
    if (GENERIC_ACTIVITY_STOPWORDS.has(raw)) continue;
    if (excludeTokens.has(raw)) continue;
    tokens.add(raw);
  }
  return tokens;
}

function expandPlaceVariants(foldedPlace: string): string[] {
  const variants = new Set<string>();
  if (foldedPlace) variants.add(foldedPlace);
  for (const group of PLACE_ALIAS_GROUPS) {
    const foldedGroup = group.map((g) => normalizeAsciiFold(g));
    if (foldedGroup.some((alias) => foldedPlace === alias || foldedPlace.includes(alias))) {
      for (const alias of foldedGroup) {
        if (alias) variants.add(alias);
      }
    }
  }
  return Array.from(variants);
}

function isSafeImageRef(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed === '/' || trimmed === '/assets/' || trimmed.endsWith('/.webp')) return false;
  if (trimmed.includes('undefined') || trimmed.includes('null')) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('recommendation-media/') ||
    trimmed.startsWith('assets/')
  );
}

/**
 * Resolves an approved thumbnail URL for a recommendation inside the Partner Atelier.
 *
 * Guarantees:
 * - Strict country isolation: never returns media from a different country.
 * - Strict Principle 40 authority via `resolveControlledPrimaryMedia`.
 * - Never invents fallback stock photos or cross-recommendation substitutes.
 * - Returns `resolvedUrl: null` whenever an exact approved match is unavailable.
 */
export function resolveAtelierRecommendationThumbnail(params: {
  recommendationId?: string | number | null;
  recommendationTitle?: string | null;
  countryId?: string | null;
  countryCode?: string | null;
  recommendations?: AtelierRecommendationMediaSource[];
}): AtelierThumbnailResolution {
  const {
    recommendationId,
    recommendationTitle,
    countryId,
    countryCode,
    recommendations = [],
  } = params;

  const targetCountry = normalizeAtelierCountryCode(countryCode, countryId);
  const targetId = normalizeId(recommendationId);
  const targetTitle = normalizeTitle(recommendationTitle);

  // Filter catalogue strictly to matching country when country metadata is present
  const countryScopedRecs = recommendations.filter((rec) => {
    const recCountry = normalizeAtelierCountryCode(rec.country_code, rec.country_id);
    if (targetCountry && recCountry && recCountry !== targetCountry) {
      return false;
    }
    return true;
  });

  // 1. Exact ID match first (id, source_id, recommendation_id, db_id)
  let matchedRec: AtelierRecommendationMediaSource | undefined;
  if (targetId) {
    matchedRec = countryScopedRecs.find((rec) => {
      const recCountry = normalizeAtelierCountryCode(rec.country_code, rec.country_id);
      if (targetCountry && recCountry && recCountry !== targetCountry) return false;
      return (
        normalizeId(rec.id) === targetId ||
        normalizeId(rec.source_id) === targetId ||
        normalizeId(rec.recommendation_id) === targetId ||
        normalizeId(rec.db_id) === targetId
      );
    });
  }

  // 2. Exact title match strictly within verified country scope (when ID didn't resolve)
  if (!matchedRec && targetTitle) {
    matchedRec = countryScopedRecs.find((rec) => {
      const recCountry = normalizeAtelierCountryCode(rec.country_code, rec.country_id);
      if (targetCountry && recCountry !== targetCountry) return false;
      return normalizeTitle(rec.title) === targetTitle;
    });
  }

  // Determine canonical lookup ID for Principle 40 media resolver
  const canonicalLookupId = matchedRec
    ? String(matchedRec.source_id || matchedRec.id || matchedRec.recommendation_id || '').trim()
    : targetId
      ? String(recommendationId).trim()
      : '';

  if (!canonicalLookupId) {
    return {
      resolvedUrl: null,
      hasApprovedMedia: false,
      authoritySource: 'none',
      matchedRecommendationId: null,
    };
  }

  // Prevent Serbia static canonical map from accidentally leaking onto a non-Serbia inquiry
  // that happens to share a numeric ID when no matching country recommendation record exists.
  const isNonSerbiaWithoutRec = Boolean(targetCountry && targetCountry !== 'RS' && !matchedRec);
  if (isNonSerbiaWithoutRec) {
    return {
      resolvedUrl: null,
      hasApprovedMedia: false,
      authoritySource: 'none',
      matchedRecommendationId: null,
    };
  }

  const candidateImage =
    matchedRec?.approved_image_url || matchedRec?.image_url || matchedRec?.image || null;
  const persistedApproval =
    matchedRec?.mediaApproval ||
    (matchedRec?.metadata ? extractPersistedMediaApproval(matchedRec.metadata) : null);

  // If the matched recommendation explicitly belongs to a non-RS country, do NOT pass the RS static map
  const matchedCountry = matchedRec
    ? normalizeAtelierCountryCode(matchedRec.country_code, matchedRec.country_id)
    : targetCountry;
  const useEmptyStaticMap = Boolean(matchedCountry && matchedCountry !== 'RS');

  const controlled = resolveControlledPrimaryMedia({
    recommendationId: canonicalLookupId,
    supabaseImageUrl: candidateImage,
    supabaseApproval: persistedApproval,
    ...(useEmptyStaticMap ? { canonicalStaticMap: {} } : {}),
  });

  if (!controlled.resolvedUrl || !isSafeImageRef(controlled.resolvedUrl)) {
    return {
      resolvedUrl: null,
      hasApprovedMedia: false,
      authoritySource: 'none',
      matchedRecommendationId: matchedRec ? canonicalLookupId : null,
    };
  }

  // Governed private storage paths require signed URL resolution; do not output broken raw paths
  if (
    controlled.resolvedUrl.startsWith('recommendation-media/') ||
    controlled.resolvedUrl.startsWith('/recommendation-media/')
  ) {
    return {
      resolvedUrl: null,
      hasApprovedMedia: false,
      authoritySource: 'none',
      matchedRecommendationId: canonicalLookupId,
    };
  }

  const displayUrl = getOptimizedImageUrl(controlled.resolvedUrl);
  if (!displayUrl || !isSafeImageRef(displayUrl)) {
    return {
      resolvedUrl: null,
      hasApprovedMedia: false,
      authoritySource: 'none',
      matchedRecommendationId: canonicalLookupId,
    };
  }

  return {
    resolvedUrl: displayUrl,
    hasApprovedMedia: true,
    authoritySource: controlled.authoritySource === 'empty' ? 'none' : controlled.authoritySource,
    matchedRecommendationId: canonicalLookupId,
  };
}

/**
 * Principle 40-safe destination photography resolver for Open Visitor Requests.
 *
 * Resolution tiers (read-only, strictly country-isolated):
 * 1. Exact same-country recommendation match where the recommendation's title or
 *    location contains the requested destination AND its title shares at least one
 *    distinctive non-generic activity/landmark token with the visitor's request
 *    description (e.g. Zlatibor + horseback riding -> canonical rec id "82").
 *    Delegated strictly through `resolveAtelierRecommendationThumbnail`.
 * 2. Exact approved iconic gateway city photograph already bundled in `COUNTRY_BY_CODE`
 *    (e.g. Belgrade -> Serbia Kalemegdan sunset hero, Dubrovnik -> Croatia Old Town,
 *    Perast/Kotor/Boka Bay -> Montenegro Boka Bay, Budapest -> Hungary Parliament).
 *    Never substitutes unrelated venues, clinics, clubs, or other cities.
 * 3. Photography-free editorial layout (`resolvedUrl: null`). Never returns monograms.
 */
export function resolveAtelierOpenRequestMedia(params: {
  destinationLabel?: string | null;
  serviceAreaName?: string | null;
  description?: string | null;
  countryCode?: string | null;
  countryId?: string | null;
  recommendations?: AtelierRecommendationMediaSource[];
}): AtelierOpenRequestMediaResolution {
  const {
    destinationLabel,
    description,
    countryCode,
    countryId,
    recommendations = [],
  } = params;

  const cleanDest = (destinationLabel || '').trim();
  const targetCountry = normalizeAtelierCountryCode(countryCode, countryId);
  const foldedDest = normalizeAsciiFold(cleanDest);

  if (!foldedDest || foldedDest.length < 3 || !targetCountry) {
    return {
      resolvedUrl: null,
      alt: cleanDest || 'Destination',
      matchKind: 'none',
      matchedRecommendationId: null,
    };
  }

  const destVariants = expandPlaceVariants(foldedDest);
  const destTokenSet = new Set<string>(
    destVariants.flatMap((v) => v.split(' ').filter((w) => w.length >= 3))
  );
  const requestActivityTokens = extractDistinctiveTokens(
    `${cleanDest} ${description || ''}`,
    destTokenSet
  );

  // Tier 1: Exact same-country recommendation matching destination + distinctive activity/landmark
  if (recommendations.length > 0) {
    let bestCandidate: AtelierRecommendationMediaSource | null = null;
    let bestScore = 0;

    for (const rec of recommendations) {
      const recCountry = normalizeAtelierCountryCode(rec.country_code, rec.country_id);
      if (recCountry && recCountry !== targetCountry) continue;
      if (!recCountry && targetCountry !== 'RS') continue;

      const foldedTitle = normalizeAsciiFold(rec.title);
      const foldedLocation = normalizeAsciiFold(rec.location);
      if (!foldedTitle) continue;

      // Exact title equality with destination label (e.g. "Studenica Monastery")
      if (foldedTitle === foldedDest) {
        bestCandidate = rec;
        bestScore = 100;
        break;
      }

      // Check geographical match in recommendation title or location
      const matchesDestination = destVariants.some(
        (variant) =>
          variant.length >= 3 &&
          (foldedTitle.includes(variant) || foldedLocation.includes(variant))
      );
      if (!matchesDestination) continue;

      // Require >= 1 distinctive activity/landmark token overlap with recommendation title
      // so generic city requests NEVER substitute unrelated clinics, clubs, or hotels
      if (requestActivityTokens.size === 0) continue;
      const titleTokens = extractDistinctiveTokens(foldedTitle, destTokenSet);
      let overlap = 0;
      for (const token of titleTokens) {
        if (requestActivityTokens.has(token)) {
          overlap += 1;
        }
      }

      if (overlap > bestScore) {
        bestScore = overlap;
        bestCandidate = rec;
      }
    }

    if (bestCandidate && bestScore > 0) {
      const resolved = resolveAtelierRecommendationThumbnail({
        recommendationId:
          bestCandidate.source_id ||
          bestCandidate.id ||
          bestCandidate.recommendation_id ||
          null,
        recommendationTitle: bestCandidate.title || null,
        countryCode: targetCountry,
        recommendations: [bestCandidate],
      });
      if (resolved.resolvedUrl) {
        return {
          resolvedUrl: resolved.resolvedUrl,
          alt: bestCandidate.title || cleanDest,
          matchKind: 'exact_recommendation_activity',
          matchedRecommendationId: resolved.matchedRecommendationId,
        };
      }
    }
  }

  // Tier 2: Exact approved gateway city photograph strictly within matching country
  if (targetCountry in APPROVED_GATEWAY_CITY_ALIASES) {
    const iso = targetCountry as CountryIsoCode;
    const aliases = APPROVED_GATEWAY_CITY_ALIASES[iso];
    const isExactGatewayCity = aliases.some(
      (alias) =>
        foldedDest === alias ||
        foldedDest.startsWith(`${alias} `) ||
        foldedDest.endsWith(` ${alias}`)
    );

    if (isExactGatewayCity) {
      const countryCfg = COUNTRY_BY_CODE[iso];
      if (countryCfg?.wheelImage) {
        const displayUrl = getOptimizedImageUrl(countryCfg.wheelImage);
        if (displayUrl && isSafeImageRef(displayUrl)) {
          return {
            resolvedUrl: displayUrl,
            alt: countryCfg.wheelImageAlt || cleanDest,
            matchKind: 'approved_gateway_city',
            matchedRecommendationId: null,
          };
        }
      }
    }
  }

  // Tier 3: Photography-free editorial layout
  return {
    resolvedUrl: null,
    alt: cleanDest,
    matchKind: 'none',
    matchedRecommendationId: null,
  };
}

/**
 * Validates and resolves a partner's own portrait URL, returning null when absent or invalid
 * so the Atelier renders a restrained monogram rather than a broken image.
 */
export function resolveAtelierPartnerPortrait(portraitUrl?: string | null): string | null {
  const raw = (portraitUrl || '').trim();
  if (!raw) return null;
  if (raw.startsWith('data:image/')) return raw;
  if (!isSafeImageRef(raw)) return null;
  const resolved = getOptimizedImageUrl(raw);
  return resolved && isSafeImageRef(resolved) ? resolved : null;
}

/**
 * Extracts 1-2 clean uppercase initials for partner identity monograms.
 */
export function getAtelierInitials(label?: string | null, fallback = 'ID'): string {
  const clean = (label || '').trim();
  if (!clean) return fallback;
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase() || fallback;
}
