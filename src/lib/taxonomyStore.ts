/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { isForeignServiceAreaRow, isSerbiaServiceAreaRow } from './destinationIsolation';

export interface TaxonomyServiceArea {
  id: string;
  code?: string | null;
  nameEn?: string | null;
  countryCode: string | null;
  isActive?: boolean;
}

export interface TaxonomyCapability {
  id: string;
  code: string;
  labelEn?: string | null;
}

export interface TaxonomyLanguage {
  id: string;
  code: string;
  name: string;
  isLegacyEnTest?: boolean;
}

export interface TaxonomyCache {
  defaultLanguageId: string | null;
  defaultServiceAreaId: string | null;
  /**
   * Stage 1 Hardening: Never auto-populate blanket capability IDs on ordinary visitor inquiries.
   * Retained as an empty array for backward-compatible type shape; authoritative mandatory
   * capabilities are enforced server-side in PostgreSQL via public.recommendation_capabilities.
   */
  defaultCapabilityIds: string[];
  serviceAreasByCountry: Record<string, TaxonomyServiceArea[]>;
  availableCapabilities: TaxonomyCapability[];
  /**
   * Stage 1B: Authoritative service languages loaded from public.languages (includes canonical
   * ISO-639 rows and preserves any legacy en-test row separately flagged via isLegacyEnTest).
   */
  availableLanguages?: TaxonomyLanguage[];
  isLoaded: boolean;
  loadError: string | null;
}

function createEmptyCache(): TaxonomyCache {
  return {
    defaultLanguageId: null,
    defaultServiceAreaId: null,
    defaultCapabilityIds: [],
    serviceAreasByCountry: {},
    availableCapabilities: [],
    availableLanguages: [],
    isLoaded: false,
    loadError: null,
  };
}

let cache: TaxonomyCache = createEmptyCache();

function normalizeCountryCode(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  return cleaned.length >= 2 ? cleaned : null;
}

const SERVICE_LANGUAGE_LABEL_TO_CODE: Record<string, string> = {
  en: 'en',
  english: 'en',
  engleski: 'en',
  sr: 'sr',
  serbian: 'sr',
  srpski: 'sr',
  de: 'de',
  german: 'de',
  deutsch: 'de',
  'nemački': 'de',
  nemacki: 'de',
  hu: 'hu',
  hungarian: 'hu',
  magyar: 'hu',
  'mađarski': 'hu',
  madjarski: 'hu',
  es: 'es',
  spanish: 'es',
  'español': 'es',
  espanol: 'es',
  'španski': 'es',
  spanski: 'es',
  ru: 'ru',
  russian: 'ru',
  'русский': 'ru',
  ruski: 'ru',
  zh: 'zh',
  'zh-cn': 'zh',
  'zh-hans': 'zh',
  chinese: 'zh',
  mandarin: 'zh',
  '中文': 'zh',
  kineski: 'zh',
  fr: 'fr',
  french: 'fr',
  'français': 'fr',
  francais: 'fr',
  francuski: 'fr',
  it: 'it',
  italian: 'it',
  italiano: 'it',
  italijanski: 'it',
  hr: 'hr',
  croatian: 'hr',
  hrvatski: 'hr',
  cnr: 'cnr',
  montenegrin: 'cnr',
  crnogorski: 'cnr',
};

/**
 * Normalizes a visitor-requested service language label or ISO code to a canonical ISO-639 code.
 * NEVER infers spoken English from legacy 'en-test'.
 */
export function normalizeServiceLanguageCode(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase();
  if (!clean || clean === 'en-test' || clean === 'english test') return null;
  if (SERVICE_LANGUAGE_LABEL_TO_CODE[clean]) {
    return SERVICE_LANGUAGE_LABEL_TO_CODE[clean];
  }
  if (/^[a-z]{2,3}$/.test(clean)) {
    return clean;
  }
  return null;
}

export interface ResolvedServiceLanguage {
  id: string | null;
  code: string | null;
  name: string | null;
  isLegacyEnTestOnlyCatalog: boolean;
}

/**
 * Pure Stage 1B service language resolver.
 * - Matches visitor-requested service language strictly against canonical (non-en-test) rows
 *   in public.languages.
 * - NEVER infers spoken English from 'en-test' and NEVER silently substitutes another language
 *   when canonical languages exist in the registry.
 * - Flags `isLegacyEnTestOnlyCatalog = true` ONLY when the DB has not yet been seeded with
 *   canonical languages (pre-Stage-1B deployment compatibility).
 */
export function resolveLanguageIdForServiceLanguage(
  requestedLanguage: string | null | undefined,
  cacheOverride?: TaxonomyCache
): ResolvedServiceLanguage {
  const source = cacheOverride || cache;
  const allLangs = source.availableLanguages || [];
  const canonicalLangs = allLangs.filter(
    (l) => !l.isLegacyEnTest && l.code.trim().toLowerCase() !== 'en-test'
  );

  if (canonicalLangs.length === 0) {
    // Pre-Stage-1B DB fallback: only legacy en-test row exists in public.languages
    const legacyRow = allLangs.find((l) => l.code.trim().toLowerCase() === 'en-test');
    return {
      id: legacyRow?.id || source.defaultLanguageId || null,
      code: normalizeServiceLanguageCode(requestedLanguage),
      name: requestedLanguage?.trim() || null,
      isLegacyEnTestOnlyCatalog: true,
    };
  }

  const trimmed = requestedLanguage?.trim() || '';
  if (!trimmed) {
    return { id: null, code: null, name: null, isLegacyEnTestOnlyCatalog: false };
  }

  // Exact UUID match against canonical non-en-test languages
  const byId = canonicalLangs.find((l) => l.id === trimmed);
  if (byId) {
    return { id: byId.id, code: byId.code, name: byId.name, isLegacyEnTestOnlyCatalog: false };
  }

  const normalizedCode = normalizeServiceLanguageCode(trimmed);
  if (normalizedCode) {
    const byCode = canonicalLangs.find((l) => l.code.trim().toLowerCase() === normalizedCode);
    if (byCode) {
      return { id: byCode.id, code: byCode.code, name: byCode.name, isLegacyEnTestOnlyCatalog: false };
    }
  }

  const byName = canonicalLangs.find((l) => l.name.trim().toLowerCase() === trimmed.toLowerCase());
  if (byName) {
    return { id: byName.id, code: byName.code, name: byName.name, isLegacyEnTestOnlyCatalog: false };
  }

  return { id: null, code: normalizedCode, name: trimmed, isLegacyEnTestOnlyCatalog: false };
}

/**
 * Pure authoritative recommendation service area resolver.
 * - Matches ONLY an explicit recommendation serviceAreaId (UUID or canonical code)
 *   against active service areas in the recommendation's exact country.
 * - NEVER substitutes countryAreas[0] when the recommendation lacks a serviceAreaId
 *   or carries an unrelated/inactive/foreign region.
 * - Returns null so callers delegate authoritative resolution to the backend via recommendation_id.
 */
export function resolveServiceAreaIdForCountry(
  countryCode: string | null | undefined,
  preferredServiceAreaId?: string | null,
  cacheOverride?: TaxonomyCache
): string | null {
  const source = cacheOverride || cache;
  const normalizedCountry = normalizeCountryCode(countryCode);
  if (!normalizedCountry) return null;

  const countryAreas = (source.serviceAreasByCountry[normalizedCountry] || []).filter(
    (a) => a.isActive !== false
  );
  if (countryAreas.length === 0) {
    return null;
  }

  const trimmedPreferred = preferredServiceAreaId?.trim();
  if (!trimmedPreferred) {
    return null;
  }

  const normalizedPreferredLower = trimmedPreferred.toLowerCase();
  const exactMatch = countryAreas.find(
    (a) =>
      a.id === trimmedPreferred ||
      (typeof a.code === 'string' && a.code.trim().toLowerCase() === normalizedPreferredLower)
  );
  return exactMatch ? exactMatch.id : null;
}

/**
 * Narrow fallback strictly for standalone non-recommendation inquiries
 * (off-catalogue Private Openings or Made-in-Country tastings with no linked recommendation).
 * Never used for tour recommendation routing.
 */
export function resolveStandaloneCountryServiceAreaId(
  countryCode: string | null | undefined,
  preferredServiceAreaId?: string | null,
  cacheOverride?: TaxonomyCache
): string | null {
  const direct = resolveServiceAreaIdForCountry(countryCode, preferredServiceAreaId, cacheOverride);
  if (direct) return direct;

  const source = cacheOverride || cache;
  const normalizedCountry = normalizeCountryCode(countryCode);
  if (!normalizedCountry) return null;

  const countryAreas = (source.serviceAreasByCountry[normalizedCountry] || []).filter(
    (a) => a.isActive !== false
  );
  return countryAreas.length > 0 ? countryAreas[0].id : null;
}

export async function bootstrapTaxonomy(): Promise<TaxonomyCache> {
  if (cache.isLoaded) return cache;

  if (!isSupabaseConfigured()) {
    cache.loadError = 'Supabase environment not configured for taxonomy bootstrap.';
    return cache;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    cache.loadError = 'Failed to initialize Supabase client for taxonomy.';
    return cache;
  }

  try {
    const [langRes, areaRes, capRes] = await Promise.all([
      supabase.from('languages').select('id, code, name').limit(50),
      supabase.from('service_areas').select('id, code, name_en, country_code').limit(200),
      supabase.from('capabilities').select('id, code, label_en').limit(100),
    ]);

    if (langRes.error || areaRes.error) {
      cache.loadError = `Taxonomy query failed: ${langRes.error?.message || areaRes.error?.message}`;
      return cache;
    }

    const langRows = langRes.data || [];
    const availableLanguages: TaxonomyLanguage[] = (langRows as any[])
      .filter((l) => Boolean(l?.id && l?.code))
      .map((l) => {
        const code = String(l.code).trim();
        return {
          id: String(l.id),
          code,
          name: String(l.name || code).trim(),
          isLegacyEnTest: code.toLowerCase() === 'en-test',
        };
      });

    // Prefer canonical 'en' or 'sr' when seeded; safely preserve legacy 'en-test' fallback pre-Stage-1B
    const preferredLang =
      availableLanguages.find((l) => l.code.toLowerCase() === 'en') ||
      availableLanguages.find((l) => l.code.toLowerCase() === 'sr') ||
      availableLanguages.find((l) => !l.isLegacyEnTest) ||
      availableLanguages[0];
    const langId = preferredLang?.id || null;

    // Group service areas strictly by authoritative DB country_code (no hardcoded country list)
    const areaRows = areaRes.data || [];
    const serviceAreasByCountry: Record<string, TaxonomyServiceArea[]> = {};
    for (const row of areaRows as any[]) {
      if (!row?.id) continue;
      const cc = normalizeCountryCode(row.country_code);
      if (!cc) continue;
      if (!serviceAreasByCountry[cc]) {
        serviceAreasByCountry[cc] = [];
      }
      serviceAreasByCountry[cc].push({
        id: String(row.id),
        code: row.code ?? null,
        nameEn: row.name_en ?? null,
        countryCode: cc,
        isActive: row.is_active !== false,
      });
    }

    // Preserve deterministic defaultServiceAreaId for legacy callers without breaking country isolation
    const preferredArea =
      areaRows.find((a: any) => normalizeCountryCode(a.country_code) === 'RS') ||
      areaRows.find((a: any) => isSerbiaServiceAreaRow(a)) ||
      areaRows.find((a: any) => !isForeignServiceAreaRow(a)) ||
      areaRows[0];
    const areaId = preferredArea?.id || null;

    const availableCapabilities: TaxonomyCapability[] = (capRes.data || [])
      .filter((c: any) => Boolean(c?.id && c?.code))
      .map((c: any) => ({
        id: String(c.id),
        code: String(c.code),
        labelEn: c.label_en ?? null,
      }));

    if (!langId || !areaId) {
      cache.loadError = 'Taxonomy tables returned empty results for primary language or service area.';
      return cache;
    }

    cache = {
      defaultLanguageId: langId,
      defaultServiceAreaId: areaId,
      // Stage 1: Never auto-submit all capability IDs from the frontend
      defaultCapabilityIds: [],
      serviceAreasByCountry,
      availableCapabilities,
      availableLanguages,
      isLoaded: true,
      loadError: null,
    };
    return cache;
  } catch (err: any) {
    cache.loadError = `Taxonomy bootstrap exception: ${err?.message || String(err)}`;
    return cache;
  }
}

export function getTaxonomyCache(): TaxonomyCache {
  return cache;
}

export function setTaxonomyCacheForTesting(next: TaxonomyCache): void {
  cache = next;
}

export function resetTaxonomyCacheForTesting(): void {
  cache = createEmptyCache();
}
