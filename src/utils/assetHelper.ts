/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabaseClient';

interface CachedSignedUrl {
  url: string;
  expiresAt: number;
}

const signedUrlCache = new Map<string, CachedSignedUrl>();

// Canonical local assets that exist strictly as .png without a .webp sibling
const PNG_ONLY_ASSETS = new Set<string>([
  'serbia_bre_suitcase_1778769434178.png',
]);

// Verified public read-only Supabase Storage CDN bucket hosting all 153 baseline images
const FALLBACK_SUPABASE_ORIGIN = 'https://xapjtuvhrncxdlgqhckc.supabase.co';
const PUBLIC_ASSETS_BUCKET = 'idemo-public-assets';

const ONBOARDING_VIDEOS_BUCKET = 'onboarding';

function getConfiguredSupabaseOrigin(): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
  const configuredOrigin =
    metaEnv.VITE_SUPABASE_URL ||
    (typeof process !== 'undefined' && process.env ? process.env.VITE_SUPABASE_URL : '') ||
    FALLBACK_SUPABASE_ORIGIN;
  return configuredOrigin.replace(/\/+$/, '');
}

function getPublicAssetsCdnBase(): string {
  return `${getConfiguredSupabaseOrigin()}/storage/v1/object/public/${PUBLIC_ASSETS_BUCKET}`;
}

/**
 * Resolves the canonical Supabase Storage CDN URL for onboarding preview MP4 videos
 * hosted in the public read-only `onboarding` bucket.
 */
export function getOnboardingVideoCdnUrl(filename: string): string {
  const cleanName = filename.trim().replace(/^\/+/, '').replace(/^onboarding\//, '');
  if (!cleanName) return '';
  return `${getConfiguredSupabaseOrigin()}/storage/v1/object/public/${ONBOARDING_VIDEOS_BUCKET}/${encodeURIComponent(cleanName)}`;
}

/**
 * Validates that an onboarding MP4 asset URL is either a same-origin onboarding path
 * or IDEMO's official Supabase Storage `onboarding` bucket URL.
 */
export function isTrustedOnboardingVideoUrl(assetUrl: string): boolean {
  if (!assetUrl) return false;
  if (assetUrl.startsWith('/media/onboarding/')) return true;
  const supabaseOnboardingPrefix = `${getConfiguredSupabaseOrigin()}/storage/v1/object/public/${ONBOARDING_VIDEOS_BUCKET}/`;
  return assetUrl.startsWith(supabaseOnboardingPrefix);
}

function normalizeStaticAssetFilename(rawFilename: string): string {
  const lower = rawFilename.toLowerCase();
  if (lower.endsWith('.png') && !PNG_ONLY_ASSETS.has(lower)) {
    return `${rawFilename.slice(0, -4)}.webp`;
  }
  return rawFilename;
}

function isLocalPartnerSubpath(pathStr: string): boolean {
  return (
    pathStr.startsWith('/assets/images/partners/') ||
    pathStr.startsWith('assets/images/partners/') ||
    pathStr.startsWith('/src/assets/images/partners/') ||
    pathStr.startsWith('src/assets/images/partners/')
  );
}

function encodeStorageSubpath(relPath: string): string {
  return relPath
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
}

/**
 * Returns the canonical public URL for baseline static images:
 * - Local partner vector assets (/assets/images/partners/*) stay bundled locally.
 * - All 153 Serbia baseline images resolve to Supabase Storage public CDN
 *   (https://<project>.supabase.co/storage/v1/object/public/idemo-public-assets/<file>).
 * - All 75 multi-country images (/assets/countries/*) resolve to Supabase Storage public CDN
 *   (https://<project>.supabase.co/storage/v1/object/public/idemo-public-assets/countries/<subpath>).
 * - All 18 Made-in-Serbia/Montenegro/Croatia images (/media/made-in-<country>/<file>) resolve to Supabase Storage public CDN
 *   (https://<project>.supabase.co/storage/v1/object/public/idemo-public-assets/media/made-in-<country>/<file>).
 * - All 75 Serbia Visual Upgrade curated images (/media/serbia-curated/<file>) resolve to Supabase Storage public CDN
 *   (https://<project>.supabase.co/storage/v1/object/public/idemo-public-assets/media/serbia-curated/<file>).
 */
export function getDirectStaticImageUrl(src: string): string {
  if (!src) return '';
  if (src.startsWith('blob:') || src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) {
    return src;
  }

  if (isLocalPartnerSubpath(src)) {
    const cleanPartnerPath = src
      .replace(/^\/?src\/assets\/images\/partners\//, '/assets/images/partners/')
      .replace(/^assets\/images\/partners\//, '/assets/images/partners/');
    return cleanPartnerPath;
  }

  if (src.includes('made_in_serbia_tile_1796578596856.jpg')) {
    return `${getPublicAssetsCdnBase()}/media/made-in-serbia/made_in_serbia_tile.jpg`;
  }
  if (src.includes('karlovci_bermet_cellar_1796578597443.jpg')) {
    return `${getPublicAssetsCdnBase()}/media/made-in-serbia/karlovci_bermet_cellar.jpg`;
  }
  if (src.includes('mackat_prsuta_board_1796578598459.jpg')) {
    return `${getPublicAssetsCdnBase()}/media/made-in-serbia/mackat_prsuta_board.jpg`;
  }

  if (
    src.startsWith('/media/serbia-curated/') ||
    src.startsWith('media/serbia-curated/') ||
    src.startsWith('/media/made-in-serbia/') ||
    src.startsWith('media/made-in-serbia/') ||
    src.startsWith('/media/made-in-montenegro/') ||
    src.startsWith('media/made-in-montenegro/') ||
    src.startsWith('/media/made-in-croatia/') ||
    src.startsWith('media/made-in-croatia/') ||
    src.startsWith('/media/made-in-hungary/') ||
    src.startsWith('media/made-in-hungary/')
  ) {
    return `${getPublicAssetsCdnBase()}/${encodeStorageSubpath(src)}`;
  }

  if (
    src.startsWith('/assets/countries/') ||
    src.startsWith('assets/countries/') ||
    src.startsWith('/src/assets/countries/') ||
    src.startsWith('src/assets/countries/')
  ) {
    const relAfterCountries = src.replace(/^\/?(?:src\/)?assets\/countries\//, '');
    if (relAfterCountries) {
      return `${getPublicAssetsCdnBase()}/countries/${encodeStorageSubpath(relAfterCountries)}`;
    }
  }

  const parts = src.split('/');
  const rawFilename = (parts[parts.length - 1] || '').trim();
  if (!rawFilename) return '';

  if (
    src.startsWith('/src/assets/images/') ||
    src.startsWith('src/assets/images/') ||
    src.startsWith('/assets/images/') ||
    src.startsWith('assets/images/')
  ) {
    const normalized = normalizeStaticAssetFilename(rawFilename);
    return `${getPublicAssetsCdnBase()}/${encodeURIComponent(normalized)}`;
  }

  return '';
}

/**
 * Utility to map image assets to optimized WebP versions and canonical Supabase CDN URLs.
 * Provides authoritative asset resolution for the entire IDEMO platform across all deployment environments.
 */
export function getOptimizedImageUrl(src: string): string {
  if (!src) return '';
  if (src.startsWith('blob:') || src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) {
    return src;
  }

  const direct = getDirectStaticImageUrl(src);
  if (direct) {
    return direct;
  }

  // Fallback for root-relative or custom paths outside /assets/images/ (e.g. /idemo_hero_custom.png, /media/onboarding/*)
  let cleaned = src;
  if (cleaned.startsWith('/src/assets/images/')) {
    cleaned = cleaned.replace('/src/assets/images/', '/assets/images/');
  } else if (cleaned.startsWith('src/assets/images/')) {
    cleaned = cleaned.replace('src/assets/images/', '/assets/images/');
  } else if (cleaned.startsWith('assets/images/')) {
    cleaned = '/' + cleaned;
  }

  const parts = cleaned.split('/');
  const rawFilename = (parts[parts.length - 1] || '').trim();
  if (
    cleaned.startsWith('/assets/images/') &&
    !isLocalPartnerSubpath(cleaned) &&
    rawFilename
  ) {
    const normalized = normalizeStaticAssetFilename(rawFilename);
    return `${getPublicAssetsCdnBase()}/${encodeURIComponent(normalized)}`;
  }

  return cleaned;
}

export const resolveImage = getOptimizedImageUrl;

/**
 * Invalidates cached signed URLs for private media assets.
 * If specific path is provided, invalidates only that path; otherwise clears full cache.
 */
export function invalidateMediaCache(objectPath?: string): void {
  if (!objectPath) {
    signedUrlCache.clear();
    return;
  }
  let cleanPath = objectPath.trim().replace(/^\/+/, '');
  while (cleanPath.startsWith('recommendation-media/')) {
    cleanPath = cleanPath.slice('recommendation-media/'.length).replace(/^\/+/, '');
  }
  signedUrlCache.delete(cleanPath);
}

/**
 * Authoritative Single Source of Truth (SSOT) for resolving any IDEMO media reference
 * into a valid, displayable browser URL.
 * 
 * Supports:
 * 1. Temporary local blob URLs ('blob:...') -> returned directly for immediate interactive previews
 * 2. Data URLs ('data:...') -> returned directly
 * 3. Remote HTTP/HTTPS URLs ('http://', 'https://') -> returned directly
 * 4. Bundled/static assets ('/src/assets/...', '/assets/...') -> mapped via getOptimizedImageUrl
 * 5. Governed private media storage references ('recommendation-media/...', 'recommendations/...') -> fetches signed read URL via Supabase Storage
 */
export async function resolveMediaDisplayUrl(src: string, expiresInSeconds: number = 3600): Promise<string> {
  if (!src || typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  if (
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('src/assets/images/') ||
    trimmed.startsWith('assets/images/') ||
    trimmed.startsWith('/assets/images/')
  ) {
    return getOptimizedImageUrl(trimmed);
  }

  // Check if src is a storage path reference (bucket-prefixed or bucket-relative)
  const isStorageReference =
    trimmed.startsWith('recommendation-media/') ||
    trimmed.startsWith('/recommendation-media/') ||
    trimmed.startsWith('recommendations/') ||
    trimmed.startsWith('/recommendations/');

  if (isStorageReference) {
    // Strip leading slashes and any leading 'recommendation-media/' bucket prefix(es)
    let cleanPath = trimmed.replace(/^\/+/, '');
    while (cleanPath.startsWith('recommendation-media/')) {
      cleanPath = cleanPath.slice('recommendation-media/'.length).replace(/^\/+/, '');
    }
    
    // Check in-memory cache first (with 60-second safety buffer)
    const cached = signedUrlCache.get(cleanPath);
    if (cached && cached.expiresAt > Date.now() + 60000) {
      return cached.url;
    }

    if (!isSupabaseConfigured()) {
      throw new Error('MEDIA_STORAGE_UNAVAILABLE: Supabase is not configured to resolve private media.');
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('MEDIA_STORAGE_UNAVAILABLE: Supabase client is uninitialized.');
    }

    const { data, error } = await supabase.storage
      .from('recommendation-media')
      .createSignedUrl(cleanPath, expiresInSeconds);

    if (!error && data?.signedUrl) {
      // Cache valid signed URL
      signedUrlCache.set(cleanPath, {
        url: data.signedUrl,
        expiresAt: Date.now() + Math.max(expiresInSeconds - 60, 60) * 1000,
      });

      return data.signedUrl;
    }

    // Fallback attempt: getPublicUrl for public-bucket assets if createSignedUrl fails
    try {
      const publicResult = supabase.storage
        .from('recommendation-media')
        .getPublicUrl(cleanPath);
      if (publicResult?.data?.publicUrl) {
        return publicResult.data.publicUrl;
      }
    } catch {
      // ignore fallback error and throw signedUrl error below
    }

    throw new Error(error?.message || 'MEDIA_SIGNED_URL_FAILED: Could not generate signed read URL.');
  }

  // Default fallback to getOptimizedImageUrl for any other static/relative paths
  return getOptimizedImageUrl(trimmed);
}

