/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import {
  inferCountryFromCanonicalRegion,
  isForeignServiceAreaRow,
  isSerbiaServiceAreaRow,
  normalizeCanonicalServiceAreaCodeForCountry,
  resolveRegisteredCountryIdentity,
} from './destinationIsolation';
import { findCountryConfigStrict } from '../config/countries';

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
  isIncomplete?: boolean;
  loadError: string | null;
}

export const SERVICE_AREA_PAGE_SIZE = 100;
export const SERVICE_AREA_MAX_PAGES = 50;

function createEmptyCache(): TaxonomyCache {
  return {
    defaultLanguageId: null,
    defaultServiceAreaId: null,
    defaultCapabilityIds: [],
    serviceAreasByCountry: {},
    availableCapabilities: [],
    availableLanguages: [],
    isLoaded: false,
    isIncomplete: false,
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
 * - Validates `countryCode` strictly against the unified country registry (rejects unknown,
 *   suspended, and non-LIVE/test countries in public routing unless `allowNonPublic: true`).
 * - Matches ONLY an explicit recommendation serviceAreaId (UUID, canonical code, or
 *   country-scoped legacy alias such as RS sa-vojvodina -> sa-novisad-002, sa-macva -> sa-west-003,
 *   HR sa-hr-split-dalmatia -> sa-hr-split-islands, sa-hr-istria-rovinj -> sa-hr-istria,
 *   sa-hr-kvarner-opatija -> sa-hr-kvarner) against active service areas in that exact country.
 * - NEVER substitutes countryAreas[0] or allows cross-country alias resolution.
 */
export function resolveServiceAreaIdForCountry(
  countryCode: string | null | undefined,
  preferredServiceAreaId?: string | null,
  cacheOverride?: TaxonomyCache,
  options?: { allowNonPublic?: boolean }
): string | null {
  const source = cacheOverride || cache;
  const resolvedCountry = resolveRegisteredCountryIdentity({
    countryCode,
    requirePublicLive: options?.allowNonPublic !== true,
    allowAuthorizedNonPublic: options?.allowNonPublic === true,
  });
  if (!resolvedCountry.ok) return null;
  const normalizedCountry = resolvedCountry.countryCode;

  const countryAreas = (source.serviceAreasByCountry[normalizedCountry] || []).filter(
    (a) => a.isActive !== false && normalizeCountryCode(a.countryCode) === normalizedCountry
  );
  if (countryAreas.length === 0) {
    return null;
  }

  const trimmedPreferred = preferredServiceAreaId?.trim();
  if (!trimmedPreferred) {
    return null;
  }

  // Exact UUID match inside this country's active rows
  const exactIdMatch = countryAreas.find((a) => a.id === trimmedPreferred);
  if (exactIdMatch) {
    return exactIdMatch.id;
  }

  // Country-scoped canonical/alias code normalization (rejects cross-country aliases/prefixes)
  const normalizedPreferredCode = normalizeCanonicalServiceAreaCodeForCountry(
    normalizedCountry,
    trimmedPreferred
  );
  if (!normalizedPreferredCode) {
    return null;
  }

  const codeMatch = countryAreas.find((a) => {
    if (typeof a.code !== 'string' || !a.code.trim()) return false;
    const rawAreaCode = a.code.trim().toLowerCase();
    if (rawAreaCode === normalizedPreferredCode || rawAreaCode === trimmedPreferred.toLowerCase()) {
      return true;
    }
    const normalizedAreaCode = normalizeCanonicalServiceAreaCodeForCountry(
      normalizedCountry,
      rawAreaCode
    );
    return Boolean(normalizedAreaCode && normalizedAreaCode === normalizedPreferredCode);
  });

  return codeMatch ? codeMatch.id : null;
}

/**
 * Narrow fallback strictly for standalone non-recommendation inquiries
 * (off-catalogue Private Openings or Made-in-Country tastings with no linked recommendation).
 * Enforces identical unified registry + public-live / non-public eligibility checks.
 * Never used for tour recommendation routing.
 */
export function resolveStandaloneCountryServiceAreaId(
  countryCode: string | null | undefined,
  preferredServiceAreaId?: string | null,
  cacheOverride?: TaxonomyCache,
  options?: { allowNonPublic?: boolean }
): string | null {
  const direct = resolveServiceAreaIdForCountry(
    countryCode,
    preferredServiceAreaId,
    cacheOverride,
    options
  );
  if (direct) return direct;

  const resolvedCountry = resolveRegisteredCountryIdentity({
    countryCode,
    requirePublicLive: options?.allowNonPublic !== true,
    allowAuthorizedNonPublic: options?.allowNonPublic === true,
  });
  if (!resolvedCountry.ok) return null;
  const normalizedCountry = resolvedCountry.countryCode;

  const source = cacheOverride || cache;
  const countryAreas = (source.serviceAreasByCountry[normalizedCountry] || []).filter(
    (a) => a.isActive !== false && normalizeCountryCode(a.countryCode) === normalizedCountry
  );
  return countryAreas.length > 0 ? countryAreas[0].id : null;
}

export interface PaginatedServiceAreasResult {
  ok: boolean;
  rows: Array<Record<string, any>>;
  pagesFetched: number;
  incomplete: boolean;
  error: string | null;
}

/**
 * Schema-safe deterministic bounded pagination for `public.service_areas`.
 * Verified SQL columns: id, code, name_en, name_sr, parent_id, created_at, country_code.
 * NEVER selects or filters a non-existent `is_active` column.
 */
export async function fetchPaginatedServiceAreas(
  supabase: any,
  options?: {
    countryCode?: string | null;
    pageSize?: number;
    maxPages?: number;
  }
): Promise<PaginatedServiceAreasResult> {
  const pageSize = Math.max(1, Math.min(500, Math.floor(options?.pageSize || SERVICE_AREA_PAGE_SIZE)));
  const maxPages = Math.max(1, Math.min(100, Math.floor(options?.maxPages || SERVICE_AREA_MAX_PAGES)));
  const scopedCountry = normalizeCountryCode(options?.countryCode);

  const collected: Array<Record<string, any>> = [];
  const seenIds = new Set<string>();
  let pagesFetched = 0;

  for (let page = 0; page < maxPages; page++) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from('service_areas')
      .select('id, code, name_en, country_code')
      .order('id', { ascending: true });

    if (scopedCountry) {
      query = query.eq('country_code', scopedCountry);
    }

    const res =
      typeof query.range === 'function'
        ? await query.range(from, to)
        : await query.limit(pageSize);

    if (res?.error) {
      return {
        ok: false,
        rows: [],
        pagesFetched: page + 1,
        incomplete: true,
        error: `Service areas query failed on page ${page + 1}: ${res.error.message || String(res.error)}`,
      };
    }

    const pageRows = Array.isArray(res?.data) ? res.data : null;
    if (!pageRows) {
      return {
        ok: false,
        rows: [],
        pagesFetched: page + 1,
        incomplete: true,
        error: `Service areas query returned non-array payload on page ${page + 1}.`,
      };
    }

    pagesFetched++;

    for (const row of pageRows) {
      if (!row || typeof row !== 'object') {
        return {
          ok: false,
          rows: [],
          pagesFetched,
          incomplete: true,
          error: 'Service areas payload contained malformed non-object row.',
        };
      }
      if (typeof row.id !== 'string' || !row.id.trim()) {
        return {
          ok: false,
          rows: [],
          pagesFetched,
          incomplete: true,
          error: 'Service areas payload missing required column id.',
        };
      }
      if (!('country_code' in row)) {
        return {
          ok: false,
          rows: [],
          pagesFetched,
          incomplete: true,
          error: 'Service areas payload missing required column country_code.',
        };
      }
      if (!seenIds.has(row.id)) {
        seenIds.add(row.id);
        collected.push(row);
      }
    }

    // If this page had fewer rows than pageSize (or query mock doesn't support range), pagination is complete.
    if (pageRows.length < pageSize || typeof query.range !== 'function') {
      return {
        ok: true,
        rows: collected,
        pagesFetched,
        incomplete: false,
        error: null,
      };
    }
  }

  // Hit maxPages while still receiving full pages -> dataset truncated; fail closed explicitly.
  return {
    ok: false,
    rows: [],
    pagesFetched,
    incomplete: true,
    error: `Service areas pagination exceeded safety bound (${maxPages} pages x ${pageSize} rows); refusing truncated taxonomy.`,
  };
}

/**
 * Pure deterministic builder from verified service_areas rows into country-grouped taxonomy buckets.
 * Rejects rows with missing/unregistered/conflicting country ownership and honors injected `row.is_active === false`.
 */
export function groupServiceAreaRowsByCountry(
  areaRows: Array<Record<string, any>>
): Record<string, TaxonomyServiceArea[]> {
  const serviceAreasByCountry: Record<string, TaxonomyServiceArea[]> = {};
  const seenPerCountry = new Map<string, Set<string>>();

  for (const row of areaRows) {
    if (!row || typeof row.id !== 'string' || !row.id.trim()) continue;
    const cc = normalizeCountryCode(row.country_code);
    if (!cc) continue;

    // Ownership consistency: if row.code declares a canonical country prefix, it must match row.country_code
    if (typeof row.code === 'string' && row.code.trim()) {
      const codeCountryId = inferCountryFromCanonicalRegion(row.code);
      if (codeCountryId) {
        const expectedCfg = findCountryConfigStrict(cc);
        const codeCfg = findCountryConfigStrict(codeCountryId);
        const expectedCode = expectedCfg ? expectedCfg.countryCode : cc;
        const inferredCode = codeCfg ? codeCfg.countryCode : codeCountryId.toUpperCase();
        if (inferredCode !== expectedCode) {
          continue;
        }
      }
    }

    if (!serviceAreasByCountry[cc]) {
      serviceAreasByCountry[cc] = [];
      seenPerCountry.set(cc, new Set<string>());
    }
    const countrySeen = seenPerCountry.get(cc)!;
    if (countrySeen.has(row.id)) continue;
    countrySeen.add(row.id);

    serviceAreasByCountry[cc].push({
      id: String(row.id),
      code: row.code ?? null,
      nameEn: row.name_en ?? null,
      countryCode: cc,
      // Honor explicit false only when present on an injected/future payload; SQL does not query is_active
      isActive: row.is_active !== false,
    });
  }

  return serviceAreasByCountry;
}

export async function bootstrapTaxonomy(options?: {
  countryCode?: string | null;
  pageSize?: number;
  maxPages?: number;
  supabaseClientOverride?: any;
}): Promise<TaxonomyCache> {
  if (cache.isLoaded && !options?.countryCode && !options?.supabaseClientOverride) return cache;

  const supabase =
    options?.supabaseClientOverride || (isSupabaseConfigured() ? getSupabaseClient() : null);

  if (!supabase) {
    cache.loadError = isSupabaseConfigured()
      ? 'Failed to initialize Supabase client for taxonomy.'
      : 'Supabase environment not configured for taxonomy bootstrap.';
    cache.isIncomplete = true;
    return cache;
  }

  try {
    const [langRes, areaPageRes, capRes] = await Promise.all([
      supabase.from('languages').select('id, code, name').limit(50),
      fetchPaginatedServiceAreas(supabase, {
        countryCode: options?.countryCode,
        pageSize: options?.pageSize,
        maxPages: options?.maxPages,
      }),
      supabase.from('capabilities').select('id, code, label_en').limit(100),
    ]);

    if (langRes?.error || !areaPageRes.ok || areaPageRes.incomplete) {
      cache.loadError = `Taxonomy query failed: ${langRes?.error?.message || areaPageRes.error || 'incomplete service areas'}`;
      cache.isLoaded = false;
      cache.isIncomplete = true;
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

    // Group service areas strictly by verified DB country_code with ownership validation
    const areaRows = areaPageRes.rows;
    const serviceAreasByCountry = groupServiceAreaRowsByCountry(areaRows);

    // Preserve deterministic defaultServiceAreaId for legacy callers without breaking country isolation
    const preferredArea =
      areaRows.find((a: any) => normalizeCountryCode(a.country_code) === 'RS') ||
      areaRows.find((a: any) => isSerbiaServiceAreaRow(a)) ||
      areaRows.find((a: any) => !isForeignServiceAreaRow(a)) ||
      areaRows[0];
    const areaId = preferredArea?.id || null;

    const availableCapabilities: TaxonomyCapability[] = (capRes?.data || [])
      .filter((c: any) => Boolean(c?.id && c?.code))
      .map((c: any) => ({
        id: String(c.id),
        code: String(c.code),
        labelEn: c.label_en ?? null,
      }));

    if (!langId || !areaId) {
      cache.loadError = 'Taxonomy tables returned empty results for primary language or service area.';
      cache.isLoaded = false;
      cache.isIncomplete = true;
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
      isIncomplete: false,
      loadError: null,
    };
    return cache;
  } catch (err: any) {
    cache.loadError = `Taxonomy bootstrap exception: ${err?.message || String(err)}`;
    cache.isLoaded = false;
    cache.isIncomplete = true;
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
