/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Group — Studio Multi-Country Scope & Franchise Governance Service
 *
 * Queries Supabase (`idemo_get_my_studio_country_scope` + `countries`) as the
 * Single Source of Truth (Principle 36).
 * Strictly FAILS CLOSED when Supabase RPC is unavailable, malformed, or
 * unauthenticated: never fabricates Super Admin, never grants public publish
 * authority, and never falls back to Serbia ('RS') on missing scope.
 */

import {
  COUNTRIES,
  COUNTRY_BY_CODE,
  CountryId,
  CountryIsoCode,
  CountryLaunchStatus,
  buildDynamicCountryConfigFromDbRow,
  findCountryConfigStrict,
  registerDynamicCountryConfig,
} from '../config/countries';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { ServiceAreaOption, SERVICE_AREA_OPTIONS } from './recommendationWorkflowService';
import { StudioRole } from '../components/studio/types';

export interface StudioCountryAccessEntry {
  countryCode: CountryIsoCode;
  slug: CountryId;
  nameEn: string;
  publicLaunchStatus: CountryLaunchStatus | 'SUSPENDED';
  allowFranchiseDirectPublish: boolean;
  isTestCountry?: boolean;
  config?: Record<string, any>;
  canPublishPublic: boolean;
  assignedRole: string;
  isCountrySuperAdmin?: boolean;
  canApproveMedia?: boolean;
  canManageCountryTeam?: boolean;
  canManageCountryDrafts?: boolean;
  canPublishLiveUpdates?: boolean;
  canActivateCountry?: boolean;
}

export interface StudioCountryScopeResult {
  authenticated: boolean;
  isSuperAdmin: boolean;
  isCreator: boolean;
  isDesignatedSuccessor?: boolean;
  allowedCountries: StudioCountryAccessEntry[];
  source: 'supabase' | 'local_fallback';
  migrationPending: boolean;
}

export const MONTENEGRO_SERVICE_AREA_OPTIONS: ServiceAreaOption[] = [
  { id: 'sa-me-boka-kotor', code: 'sa-me-boka-kotor', name_en: 'Boka Bay & Kotor', name_sr: 'Boka Kotorska i Kotor', destination_code: 'ME' },
  { id: 'sa-me-budva-riviera', code: 'sa-me-budva-riviera', name_en: 'Budva & Coastal Riviera', name_sr: 'Budva i Primorje', destination_code: 'ME' },
  { id: 'sa-me-lovcen-cetinje', code: 'sa-me-lovcen-cetinje', name_en: 'Lovćen & Cetinje', name_sr: 'Lovćen i Cetinje', destination_code: 'ME' },
  { id: 'sa-me-durmitor-tara', code: 'sa-me-durmitor-tara', name_en: 'Durmitor & Tara North', name_sr: 'Durmitor i kanjon Tare', destination_code: 'ME' },
  { id: 'sa-me-skadar-podgorica', code: 'sa-me-skadar-podgorica', name_en: 'Skadar Lake & Podgorica', name_sr: 'Skadarsko jezero i Podgorica', destination_code: 'ME' },
  { id: 'sa-me-ulcinj-bar', code: 'sa-me-ulcinj-bar', name_en: 'Ulcinj & Bar Coast', name_sr: 'Ulcinj i Bar', destination_code: 'ME' },
];

export const CROATIA_SERVICE_AREA_OPTIONS: ServiceAreaOption[] = [
  { id: 'sa-hr-dubrovnik-south', code: 'sa-hr-dubrovnik-south', name_en: 'Dubrovnik & South Dalmatia', name_sr: 'Dubrovnik i Južna Dalmacija', destination_code: 'HR' },
  { id: 'sa-hr-split-islands', code: 'sa-hr-split-islands', name_en: 'Split & Central Islands', name_sr: 'Split i Srednja Dalmacija', destination_code: 'HR' },
  { id: 'sa-hr-istria', code: 'sa-hr-istria', name_en: 'Istria', name_sr: 'Istra', destination_code: 'HR' },
  { id: 'sa-hr-zagreb-continental', code: 'sa-hr-zagreb-continental', name_en: 'Zagreb & Zagorje', name_sr: 'Zagreb i Zagorje', destination_code: 'HR' },
  { id: 'sa-hr-kvarner', code: 'sa-hr-kvarner', name_en: 'Kvarner & Opatija', name_sr: 'Kvarner i Opatija', destination_code: 'HR' },
  { id: 'sa-hr-zadar-plitvice', code: 'sa-hr-zadar-plitvice', name_en: 'Zadar & Plitvice Lakes', name_sr: 'Zadar i Plitvička jezera', destination_code: 'HR' },
];

export const HUNGARY_SERVICE_AREA_OPTIONS: ServiceAreaOption[] = [
  { id: 'sa-hu-budapest-danube', code: 'sa-hu-budapest-danube', name_en: 'Budapest & Danube Bend', name_sr: 'Budimpešta i okućnica Dunava', destination_code: 'HU' },
  { id: 'sa-hu-balaton-tihany', code: 'sa-hu-balaton-tihany', name_en: 'Lake Balaton & Tihany', name_sr: 'Jezero Balaton i Tihanj', destination_code: 'HU' },
  { id: 'sa-hu-tokaj-northeast', code: 'sa-hu-tokaj-northeast', name_en: 'Tokaj & Zemplén Wine Country', name_sr: 'Tokaj i vinska regija Zemplen', destination_code: 'HU' },
  { id: 'sa-hu-eger-bukk', code: 'sa-hu-eger-bukk', name_en: 'Eger, Bükk & Hortobágy', name_sr: 'Eger, Bik i Hortobađ', destination_code: 'HU' },
  { id: 'sa-hu-pecs-villany', code: 'sa-hu-pecs-villany', name_en: 'Pécs & Villány South', name_sr: 'Pečuj i Vilanj', destination_code: 'HU' },
  { id: 'sa-hu-gyor-pannonhalma', code: 'sa-hu-gyor-pannonhalma', name_en: 'Győr, Pannonhalma & Sopron', name_sr: 'Đer, Panonhalma i Šopron', destination_code: 'HU' },
];

export function countryCodeToId(code?: CountryIsoCode | string | null): CountryId {
  const cfg = findCountryConfigStrict(code);
  if (cfg) return cfg.id;
  const clean = String(code ?? '').trim().toLowerCase();
  return clean || '';
}

export function countryIdToCode(id?: CountryId | string | null): CountryIsoCode {
  const cfg = findCountryConfigStrict(id);
  if (cfg) return cfg.countryCode;
  const clean = String(id ?? '').trim().toUpperCase();
  return /^[A-Z]{2,8}$/.test(clean) ? clean : '';
}

export function getCountryServiceAreaSeeds(countryCode: CountryIsoCode): ServiceAreaOption[] {
  const clean = String(countryCode || '').trim().toUpperCase();
  if (!clean) return [];
  if (clean === 'RS') return SERVICE_AREA_OPTIONS;
  if (clean === 'ME') return MONTENEGRO_SERVICE_AREA_OPTIONS;
  if (clean === 'HR') return CROATIA_SERVICE_AREA_OPTIONS;
  if (clean === 'HU') return HUNGARY_SERVICE_AREA_OPTIONS;

  // Dynamic registry support for future / synthetic / franchise countries (ES, IT, GR, TR, ZZ, ZQ, PT, XA, etc.)
  const cfg = findCountryConfigStrict(clean);
  if (cfg && Array.isArray(cfg.serviceAreas) && cfg.serviceAreas.length > 0) {
    const ccLower = cfg.countryCode.toLowerCase();
    return cfg.serviceAreas.map((area) => {
      const rawSlug = String(area.slug || '').trim().toLowerCase();
      const canonicalCode = rawSlug.startsWith('sa-')
        ? rawSlug
        : `sa-${ccLower}-${rawSlug.replace(/_/g, '-')}`;
      return {
        id: canonicalCode,
        code: canonicalCode,
        name_en: area.nameEn,
        name_sr: area.nameLocal || area.nameEn,
        destination_code: cfg.countryCode,
      };
    });
  }

  return [];
}

export function registerCountryFromScopeRow(row: Record<string, any>): void {
  const code = String(row.country_code || row.code || '').trim().toUpperCase();
  if (!code || COUNTRY_BY_CODE[code]) return;
  const existing = findCountryConfigStrict(code);
  const dynamicCfg = buildDynamicCountryConfigFromDbRow(row);
  if (dynamicCfg) {
    if (existing && (!dynamicCfg.serviceAreas || dynamicCfg.serviceAreas.length === 0) && existing.serviceAreas?.length) {
      registerDynamicCountryConfig({
        ...dynamicCfg,
        serviceAreas: existing.serviceAreas,
      });
    } else {
      registerDynamicCountryConfig(dynamicCfg);
    }
  }
}

/**
 * Fetches country-scoped service areas from Supabase `public.service_areas`
 * using verified SQL columns only (never unverified columns such as `is_active`),
 * merging with canonical registry seeds for the requested country.
 */
export async function fetchServiceAreasForCountry(
  countryCode: CountryIsoCode
): Promise<ServiceAreaOption[]> {
  const cleanCountry = String(countryCode || '').trim().toUpperCase();
  if (!cleanCountry || !/^[A-Z]{2,8}$/.test(cleanCountry)) {
    return [];
  }

  const seeds = getCountryServiceAreaSeeds(cleanCountry);
  let dbAreas: ServiceAreaOption[] = [];

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('service_areas')
          .select('id, code, name_en, name_sr, country_code')
          .eq('country_code', cleanCountry)
          .order('id', { ascending: true });

        if (!error && Array.isArray(data) && data.length > 0) {
          dbAreas = (data as Array<Record<string, any>>)
            .filter((row) => {
              const rowCountry = String(row?.country_code || '').trim().toUpperCase();
              return !rowCountry || rowCountry === cleanCountry;
            })
            .map((row) => ({
              id: String(row.id || ''),
              code: row.code ? String(row.code) : undefined,
              name_en: String(row.name_en || row.code || row.id || ''),
              name_sr: row.name_sr ? String(row.name_sr) : undefined,
              destination_code: cleanCountry,
            }))
            .filter((row) => row.id.length > 0);
        } else if (error && cleanCountry === 'RS') {
          // Pre-migration fallback for Serbia when country_code column is not yet present
          const fallbackRes = await supabase
            .from('service_areas')
            .select('id, code, name_en, name_sr')
            .order('id', { ascending: true });
          if (!fallbackRes.error && Array.isArray(fallbackRes.data)) {
            dbAreas = (fallbackRes.data as Array<Record<string, any>>)
              .filter((row) => {
                const rawCode = String(row?.code || '').trim().toLowerCase();
                return !/^sa-(?!rs-|belgrade|novisad|vojvodina|west|western|macva|sumadija|east|eastern|south|southern)[a-z]{2,3}-/.test(
                  rawCode
                );
              })
              .map((row) => ({
                id: String(row.id || ''),
                code: row.code ? String(row.code) : undefined,
                name_en: String(row.name_en || row.code || row.id || ''),
                name_sr: row.name_sr ? String(row.name_sr) : undefined,
                destination_code: 'RS',
              }))
              .filter((row) => row.id.length > 0);
          }
        }
      } catch {
        // Use canonical seeds below
      }
    }
  }

  const merged: ServiceAreaOption[] = [];
  const seenNames = new Set<string>();
  const seenIds = new Set<string>();

  for (const area of dbAreas) {
    const keyName = (area.name_en || '').trim().toLowerCase();
    const matchedSeed = seeds.find(
      (s) => s.id === area.id || s.code === area.code || s.name_en.toLowerCase() === keyName
    );
    merged.push({
      ...area,
      code: area.code || matchedSeed?.code || area.id,
      destination_code: cleanCountry,
    });
    if (area.id) seenIds.add(area.id);
    if (keyName) seenNames.add(keyName);
  }

  for (const seed of seeds) {
    const keyName = seed.name_en.trim().toLowerCase();
    if (!seenIds.has(seed.id) && !seenNames.has(keyName)) {
      merged.push(seed);
      seenIds.add(seed.id);
      seenNames.add(keyName);
    }
  }

  return merged;
}

/**
 * Resolves a Montenegro or Croatia location string to one of its 6 canonical Service Areas.
 */
export function resolveServiceAreaForCountryLocation(
  countryCode: CountryIsoCode,
  locationQuery: string,
  availableAreas?: ServiceAreaOption[]
): ServiceAreaOption | null {
  const q = String(locationQuery || '').trim().toLowerCase();
  if (!q) return null;

  const areas = availableAreas && availableAreas.length > 0
    ? availableAreas
    : getCountryServiceAreaSeeds(countryCode);

  if (countryCode === 'ME') {
    const rules: Array<{ matchArea: (s: ServiceAreaOption) => boolean; keywords: string[] }> = [
      {
        matchArea: (s) => (s.code || s.id).includes('boka') || s.name_en.toLowerCase().includes('kotor'),
        keywords: ['kotor', 'boka', 'perast', 'tivat', 'porto montenegro', 'herceg novi', 'risan', 'dobrota', 'prčanj', 'prcanj', 'luštica', 'lustica', 'our lady of the rocks', 'gospa od škrpjela'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('budva') || s.name_en.toLowerCase().includes('budva'),
        keywords: ['budva', 'sveti stefan', 'bečići', 'becici', 'petrovac', 'miločer', 'milocer', 'pržno', 'przno', 'jaz'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('lovcen') || s.name_en.toLowerCase().includes('lovćen') || s.name_en.toLowerCase().includes('cetinje'),
        keywords: ['lovćen', 'lovcen', 'cetinje', 'njeguši', 'njegusi', 'ivanova korita', 'rijeka crnojevića', 'rijeka crnojevica', 'lipa cave'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('durmitor') || s.name_en.toLowerCase().includes('durmitor'),
        keywords: ['durmitor', 'žabljak', 'zabljak', 'tara', 'black lake', 'crno jezero', 'biogradska', 'kolašin', 'kolasin', 'piva', 'plužine', 'pluzine', 'prokletije', 'komovi'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('skadar') || s.name_en.toLowerCase().includes('skadar'),
        keywords: ['skadar', 'skadarsko', 'virpazar', 'podgorica', 'ostrog', 'plantaže', 'plantaze', 'šipčanik', 'sipcanik', 'danilovgrad', 'niagara'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('ulcinj') || s.name_en.toLowerCase().includes('ulcinj'),
        keywords: ['ulcinj', 'ada bojana', 'velika plaža', 'velika plaza', 'stari bar', 'bar coast', 'bar,', 'bar ', 'sutomore', 'valdanos'],
      },
    ];

    for (const rule of rules) {
      if (rule.keywords.some((kw) => q.includes(kw))) {
        const hit = areas.find(rule.matchArea);
        if (hit) return hit;
      }
    }
  }

  if (countryCode === 'HR') {
    const rules: Array<{ matchArea: (s: ServiceAreaOption) => boolean; keywords: string[] }> = [
      {
        matchArea: (s) => (s.code || s.id).includes('dubrovnik') || s.name_en.toLowerCase().includes('dubrovnik'),
        keywords: ['dubrovnik', 'cavtat', 'lokrum', 'pelješac', 'peljesac', 'ston', 'korčula', 'korcula', 'mljet'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('split') || s.name_en.toLowerCase().includes('split'),
        keywords: ['split', 'hvar', 'brač', 'brac', 'vis', 'trogir', 'makarska', 'šolta', 'solta'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('istria') || s.name_en.toLowerCase().includes('istria'),
        keywords: ['istria', 'istra', 'rovinj', 'pula', 'motovun', 'poreč', 'porec', 'brijuni', 'grožnjan', 'groznjan'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('zagreb') || s.name_en.toLowerCase().includes('zagreb'),
        keywords: ['zagreb', 'zagorje', 'samobor', 'varaždin', 'varazdin', 'trakošćan', 'trakoscan'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('kvarner') || s.name_en.toLowerCase().includes('kvarner'),
        keywords: ['kvarner', 'opatija', 'rijeka', 'krk', 'cres', 'lošinj', 'losinj', 'rab'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('zadar') || s.name_en.toLowerCase().includes('zadar'),
        keywords: ['zadar', 'plitvice', 'plitvička', 'plitvicka', 'šibenik', 'sibenik', 'krka', 'kornati'],
      },
    ];

    for (const rule of rules) {
      if (rule.keywords.some((kw) => q.includes(kw))) {
        const hit = areas.find(rule.matchArea);
        if (hit) return hit;
      }
    }
  }

  if (countryCode === 'HU') {
    const rules: Array<{ matchArea: (s: ServiceAreaOption) => boolean; keywords: string[] }> = [
      {
        matchArea: (s) => (s.code || s.id).includes('budapest') || s.name_en.toLowerCase().includes('budapest'),
        keywords: ['budapest', 'buda', 'pest', 'szentendre', 'visegrád', 'visegrad', 'esztergom', 'danube bend', 'széchenyi', 'szechenyi', 'gellért', 'gellert', 'rudas', 'parliament'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('balaton') || s.name_en.toLowerCase().includes('balaton'),
        keywords: ['balaton', 'tihany', 'balatonfüred', 'balatonfured', 'badacsony', 'hévíz', 'heviz', 'keszthely', 'festetics', 'siófok', 'siofok', 'szigliget'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('tokaj') || s.name_en.toLowerCase().includes('tokaj'),
        keywords: ['tokaj', 'zemplén', 'zemplen', 'sárospatak', 'sarospatak', 'boldogkő', 'boldogko', 'hercegkút', 'hercegkut', 'mád', 'tarcal', 'bodrog'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('eger') || s.name_en.toLowerCase().includes('eger'),
        keywords: ['eger', 'egerszalók', 'egerszalok', 'szilvásvárad', 'szilvasvarad', 'bükk', 'bukk', 'hortobágy', 'hortobagy', 'puszta', 'szépasszonyvölgy', 'lillafüred'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('pecs') || s.name_en.toLowerCase().includes('pécs'),
        keywords: ['pécs', 'pecs', 'villány', 'villany', 'zsolnay', 'siklós', 'siklos', 'szekszárd', 'szekszard', 'gemenc', 'baranya', 'mecsek'],
      },
      {
        matchArea: (s) => (s.code || s.id).includes('gyor') || s.name_en.toLowerCase().includes('győr'),
        keywords: ['győr', 'gyor', 'pannonhalma', 'sopron', 'fertőd', 'fertod', 'esterházy', 'esterhazy', 'fertő', 'ferto', 'neusiedl', 'balf'],
      },
    ];

    for (const rule of rules) {
      if (rule.keywords.some((kw) => q.includes(kw))) {
        const hit = areas.find(rule.matchArea);
        if (hit) return hit;
      }
    }
  }

  return null;
}

/**
 * Strictly fail-closed fallback country scope when Supabase RPC is unavailable,
 * unconfigured, or returns a malformed/contradictory payload (AUD-059).
 * NEVER fabricates Super Admin, NEVER grants canPublishPublic, and NEVER
 * defaults operators to Serbia ('RS') without authoritative server confirmation.
 */
export function buildFallbackStudioCountryScope(_role?: StudioRole): StudioCountryScopeResult {
  return {
    authenticated: false,
    isSuperAdmin: false,
    isCreator: false,
    isDesignatedSuccessor: false,
    allowedCountries: [],
    source: 'local_fallback',
    migrationPending: true,
  };
}

/**
 * Fetches the authoritative Studio country scope for the logged-in operator.
 * Authentication is strictly separated from authorization:
 * - Client-provided `role` can NEVER elevate `isSuperAdmin`, `isCreator`,
 *   `allowedCountries`, or `canPublishPublic`.
 * - Missing, malformed, or contradictory RPC payloads strictly fail closed.
 */
export async function fetchMyStudioCountryScope(
  role: StudioRole,
  options?: { supabaseClientOverride?: any }
): Promise<StudioCountryScopeResult> {
  const supabase =
    options?.supabaseClientOverride !== undefined
      ? options.supabaseClientOverride
      : isSupabaseConfigured()
        ? getSupabaseClient()
        : null;

  if (!supabase || typeof supabase.rpc !== 'function') {
    return buildFallbackStudioCountryScope(role);
  }

  try {
    const { data, error } = await supabase.rpc('idemo_get_my_studio_country_scope');
    if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
      return buildFallbackStudioCountryScope(role);
    }

    const payload = data as Record<string, any>;
    if (typeof payload.authenticated !== 'boolean') {
      return buildFallbackStudioCountryScope(role);
    }

    if (payload.allowed_countries !== undefined && !Array.isArray(payload.allowed_countries)) {
      return buildFallbackStudioCountryScope(role);
    }

    const authenticated = payload.authenticated === true;
    const isSuperAdmin = payload.is_super_admin === true;
    const isCreator = payload.is_creator === true;
    const isDesignatedSuccessor = payload.is_designated_successor === true;
    const rawCountries: unknown[] = Array.isArray(payload.allowed_countries)
      ? payload.allowed_countries
      : [];

    if (!authenticated) {
      // Contradictory unauthenticated payload claiming privileges or countries fails closed.
      if (isSuperAdmin || isCreator || isDesignatedSuccessor || rawCountries.length > 0) {
        return buildFallbackStudioCountryScope(role);
      }
      return {
        authenticated: false,
        isSuperAdmin: false,
        isCreator: false,
        isDesignatedSuccessor: false,
        allowedCountries: [],
        source: 'supabase',
        migrationPending: false,
      };
    }

    const mapped: StudioCountryAccessEntry[] = [];
    const seenCountryCodes = new Set<string>();

    for (const rawRow of rawCountries) {
      if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
        continue;
      }
      const row = rawRow as Record<string, any>;
      const cc = String(row.country_code || '').trim().toUpperCase();
      if (!cc || !/^[A-Z]{2,8}$/.test(cc) || seenCountryCodes.has(cc)) {
        continue;
      }
      seenCountryCodes.add(cc);
      registerCountryFromScopeRow(row);

      const resolvedSlug = String(row.slug || countryCodeToId(cc)).trim().toLowerCase();
      if (!resolvedSlug) {
        continue;
      }

      const isTestCountry = row.is_test_country === true;
      const isCountrySuperAdmin = row.is_country_super_admin === true;
      const allowFranchiseDirectPublish = isTestCountry
        ? false
        : row.allow_franchise_direct_publish === true;
      const canPublishPublic = isTestCountry ? false : row.can_publish_public === true;
      const canApproveMedia = row.can_approve_media === true;
      const canManageCountryTeam = row.can_manage_country_team === true;
      const canManageCountryDrafts = row.can_manage_country_drafts === true;
      const canPublishLiveUpdates = isTestCountry ? false : row.can_publish_live_updates === true;
      const canActivateCountry = isTestCountry ? false : row.can_activate_country === true;

      mapped.push({
        countryCode: cc as CountryIsoCode,
        slug: resolvedSlug as CountryId,
        nameEn: String(row.name_en || cc),
        publicLaunchStatus: (row.public_launch_status || 'STUDIO_DRAFT') as
          | CountryLaunchStatus
          | 'SUSPENDED',
        allowFranchiseDirectPublish,
        isTestCountry,
        config: row.config && typeof row.config === 'object' ? row.config : undefined,
        canPublishPublic,
        assignedRole: String(row.assigned_role || 'curator'),
        isCountrySuperAdmin,
        canApproveMedia,
        canManageCountryTeam,
        canManageCountryDrafts,
        canPublishLiveUpdates,
        canActivateCountry,
      });
    }

    return {
      authenticated: true,
      isSuperAdmin,
      isCreator,
      isDesignatedSuccessor,
      allowedCountries: mapped,
      source: 'supabase',
      migrationPending: false,
    };
  } catch {
    return buildFallbackStudioCountryScope(role);
  }
}

/**
 * Discovers any pending country team invitations for the confirmed authenticated user
 * and activates each country via the existing authoritative
 * `idemo_activate_country_team_invitation_secure(p_country_code)` RPC.
 * Supports multi-country membership and NEVER grants automatic public publishing authority.
 */
export async function activatePendingCountryTeamInvitationsOnLogin(): Promise<{
  activatedCountryCodes: string[];
  errors: string[];
}> {
  const activatedCountryCodes: string[] = [];
  const errors: string[] = [];
  if (!isSupabaseConfigured()) return { activatedCountryCodes, errors };
  const supabase = getSupabaseClient();
  if (!supabase) return { activatedCountryCodes, errors };

  try {
    const { data: pendingData, error: pendingErr } = await supabase.rpc(
      'idemo_list_my_pending_team_invitations_secure'
    );
    if (pendingErr || !pendingData || typeof pendingData !== 'object') {
      return { activatedCountryCodes, errors };
    }
    const rawCodes: string[] = Array.isArray((pendingData as any).pending_country_codes)
      ? (pendingData as any).pending_country_codes.map((c: unknown) => String(c || '').trim().toUpperCase())
      : Array.isArray((pendingData as any).pending_invitations)
        ? (pendingData as any).pending_invitations.map((inv: any) => String(inv?.country_code || '').trim().toUpperCase())
        : [];
    const countryCodes: string[] = Array.from(new Set(rawCodes.filter((c): c is string => c.length > 0)));

    for (const cc of countryCodes) {
      const { error: actErr } = await supabase.rpc(
        'idemo_activate_country_team_invitation_secure',
        { p_country_code: cc }
      );
      if (actErr) {
        errors.push(`${cc}: ${actErr.message}`);
      } else {
        activatedCountryCodes.push(cc);
      }
    }
  } catch (err: any) {
    errors.push(String(err?.message || err || 'Activation check failed'));
  }

  return { activatedCountryCodes, errors };
}

/**
 * Global Creator ONLY: appoints, updates, or revokes a country-scoped Country Super Admin
 * via the audited server RPC `idemo_creator_set_country_super_admin_secure`.
 */
export async function setCountrySuperAdminViaSupabase(
  params: {
    countryCode: CountryIsoCode;
    targetEmail: string;
    active: boolean;
    canPublishPublic?: boolean;
    notes?: string;
  },
  options?: { supabaseClientOverride?: any }
): Promise<{
  success: boolean;
  error?: string;
  message?: string;
  countryCode?: string;
  targetEmail?: string;
  active?: boolean;
  canPublishPublic?: boolean;
}> {
  const supabase =
    options?.supabaseClientOverride !== undefined
      ? options.supabaseClientOverride
      : isSupabaseConfigured()
        ? getSupabaseClient()
        : null;
  if (!supabase || typeof supabase.rpc !== 'function') {
    return {
      success: false,
      error: 'SUPABASE_UNAVAILABLE',
      message: 'Supabase is not configured in this environment.',
    };
  }

  const { data, error } = await supabase.rpc('idemo_creator_set_country_super_admin_secure', {
    p_country_code: String(params.countryCode || '').trim().toUpperCase(),
    p_target_email: String(params.targetEmail || '').trim().toLowerCase(),
    p_active: Boolean(params.active),
    p_can_publish_public: Boolean(params.canPublishPublic),
    p_notes: params.notes?.trim() || null,
  });

  if (error) {
    return {
      success: false,
      error: 'RPC_ERROR',
      message: error.message || 'Could not update Country Super Admin appointment.',
    };
  }
  if (!data || !(data as any).success) {
    return {
      success: false,
      error: String((data as any)?.error || 'APPOINTMENT_FAILED'),
      message: String(
        (data as any)?.message ||
          (data as any)?.error ||
          'Server rejected Country Super Admin update.'
      ),
    };
  }

  return {
    success: true,
    countryCode: String((data as any).country_code || params.countryCode).toUpperCase(),
    targetEmail: String((data as any).target_email || params.targetEmail).toLowerCase(),
    active: Boolean((data as any).is_active),
    canPublishPublic: Boolean((data as any).can_publish_public),
    message: String(
      (data as any).message ||
        (params.active
          ? 'Country Super Admin appointed for this country.'
          : 'Country Super Admin authority revoked.')
    ),
  };
}

/**
 * Global Creator ONLY: toggles a country's franchise direct-publish entitlement
 * via the audited server RPC `idemo_creator_set_country_publish_entitlement_secure`.
 * Test countries (such as ZZ) are permanently denied server-side.
 */
export async function setCountryPublishEntitlementViaSupabase(
  params: {
    countryCode: CountryIsoCode;
    allowFranchiseDirectPublish: boolean;
    reason?: string;
  },
  options?: { supabaseClientOverride?: any }
): Promise<{
  success: boolean;
  error?: string;
  message?: string;
  allowFranchiseDirectPublish?: boolean;
}> {
  const supabase =
    options?.supabaseClientOverride !== undefined
      ? options.supabaseClientOverride
      : isSupabaseConfigured()
        ? getSupabaseClient()
        : null;
  if (!supabase || typeof supabase.rpc !== 'function') {
    return {
      success: false,
      error: 'SUPABASE_UNAVAILABLE',
      message: 'Supabase is not configured in this environment.',
    };
  }

  const { data, error } = await supabase.rpc(
    'idemo_creator_set_country_publish_entitlement_secure',
    {
      p_country_code: String(params.countryCode || '').trim().toUpperCase(),
      p_allow_franchise_direct_publish: Boolean(params.allowFranchiseDirectPublish),
      p_reason: params.reason?.trim() || null,
    }
  );

  if (error) {
    return {
      success: false,
      error: 'RPC_ERROR',
      message: error.message || 'Could not update country publish entitlement.',
    };
  }
  if (!data || !(data as any).success) {
    return {
      success: false,
      error: String((data as any)?.error || 'ENTITLEMENT_UPDATE_FAILED'),
      message: String(
        (data as any)?.message ||
          (data as any)?.error ||
          'Server rejected country publish entitlement update.'
      ),
    };
  }

  return {
    success: true,
    allowFranchiseDirectPublish: Boolean((data as any).allow_franchise_direct_publish),
    message: String(
      (data as any).message ||
        'Country franchise publish entitlement updated.'
    ),
  };
}

/**
 * Global Creator ONLY: updates country-level franchise release gate or launch status in Supabase.
 */
export async function updateCountryFranchiseGovernance(
  countryCode: CountryIsoCode,
  patch: {
    allowFranchiseDirectPublish?: boolean;
    publicLaunchStatus?: CountryLaunchStatus | 'SUSPENDED';
  }
): Promise<{ success: boolean; error?: string }> {
  if (
    typeof patch.allowFranchiseDirectPublish === 'boolean' &&
    !patch.publicLaunchStatus
  ) {
    const res = await setCountryPublishEntitlementViaSupabase({
      countryCode,
      allowFranchiseDirectPublish: patch.allowFranchiseDirectPublish,
      reason: 'Updated via Studio country governance controls',
    });
    return { success: res.success, error: res.success ? undefined : (res.message || res.error) };
  }

  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase is not configured in this environment.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { success: false, error: 'Supabase client unavailable.' };
  }

  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (typeof patch.allowFranchiseDirectPublish === 'boolean') {
    payload.allow_franchise_direct_publish = patch.allowFranchiseDirectPublish;
  }
  if (patch.publicLaunchStatus) {
    payload.public_launch_status = patch.publicLaunchStatus;
  }

  const { error } = await supabase
    .from('countries')
    .update(payload)
    .eq('code', countryCode);

  if (error) {
    return {
      success: false,
      error: error.message || 'Failed to update country governance (ensure multi-country migration is applied).',
    };
  }

  return { success: true };
}

// ============================================================================
// CREATOR CONTINUITY & CONTROLLED SUCCESSION (Proposed Principle 42)
// Uses explicit server-enforced public.creator_authority_registry &
// public.creator_designated_successor + native Supabase Auth MFA (AAL2).
// ============================================================================

export interface CreatorContinuityHistoryEntry {
  action: string;
  result: string;
  created_at: string;
  summary: Record<string, any>;
}

export interface ActiveCreatorSeat {
  user_id?: string;
  email?: string;
  authority_source?: string;
  granted_at?: string;
  mfa_verified?: boolean;
  is_caller?: boolean;
  assigned?: boolean;
}

export interface CreatorContinuityStatus {
  success: boolean;
  error?: string;
  migrationPending?: boolean;
  is_creator: boolean;
  is_super_admin: boolean;
  is_designated_successor: boolean;
  can_manage_succession: boolean;
  creator_initialized: boolean;
  mutual_backup_mode?: boolean;
  max_active_creators?: number;
  active_creator_count?: number;
  can_remove_co_creator_from_ui?: boolean;
  caller_mfa_verified: boolean;
  caller_fresh_mfa_ready: boolean;
  active_creator: ActiveCreatorSeat | null;
  active_creators?: ActiveCreatorSeat[];
  designated_successor: {
    id: string;
    user_id: string;
    email: string;
    status: 'DORMANT';
    nominated_at: string;
    nomination_note?: string | null;
    account_verified: boolean;
    mfa_verified: boolean;
    operational_privileges_granted: false;
    can_self_activate: false;
  } | null;
  history: CreatorContinuityHistoryEntry[];
}

export async function getCreatorContinuityStatusViaSupabase(): Promise<CreatorContinuityStatus> {
  const empty: CreatorContinuityStatus = {
    success: false,
    is_creator: false,
    is_super_admin: false,
    is_designated_successor: false,
    can_manage_succession: false,
    creator_initialized: false,
    mutual_backup_mode: false,
    max_active_creators: 1,
    active_creator_count: 0,
    can_remove_co_creator_from_ui: false,
    caller_mfa_verified: false,
    caller_fresh_mfa_ready: false,
    active_creator: null,
    active_creators: [],
    designated_successor: null,
    history: [],
  };
  if (!isSupabaseConfigured()) {
    return { ...empty, error: 'Supabase is not configured.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) return { ...empty, error: 'Supabase client unavailable.' };

  const { data, error } = await supabase.rpc('idemo_get_creator_continuity_status_secure');
  if (error) {
    const msg = String(error.message || '');
    const missing = /Could not find the function|does not exist/i.test(msg);
    return {
      ...empty,
      error: missing ? 'Creator Continuity migration (20261226070000) is not deployed yet.' : msg,
      migrationPending: missing,
    };
  }
  if (!data || typeof data !== 'object' || !(data as any).success) {
    return { ...empty, error: String((data as any)?.error || 'Unavailable') };
  }

  const rawActiveCreator = (data as any).active_creator || null;
  const rawActiveCreators = Array.isArray((data as any).active_creators)
    ? (data as any).active_creators
    : rawActiveCreator
      ? [rawActiveCreator]
      : [];
  const rawCount = typeof (data as any).active_creator_count === 'number'
    ? (data as any).active_creator_count
    : rawActiveCreators.length;

  return {
    success: true,
    is_creator: Boolean((data as any).is_creator),
    is_super_admin: Boolean((data as any).is_super_admin),
    is_designated_successor: Boolean((data as any).is_designated_successor),
    can_manage_succession: Boolean((data as any).can_manage_succession),
    creator_initialized: Boolean((data as any).creator_initialized),
    mutual_backup_mode: Boolean((data as any).mutual_backup_mode),
    max_active_creators:
      typeof (data as any).max_active_creators === 'number' ? (data as any).max_active_creators : 1,
    active_creator_count: rawCount,
    can_remove_co_creator_from_ui: false,
    caller_mfa_verified: Boolean((data as any).caller_mfa_verified),
    caller_fresh_mfa_ready: Boolean((data as any).caller_fresh_mfa_ready),
    active_creator: rawActiveCreator,
    active_creators: rawActiveCreators,
    designated_successor: (data as any).designated_successor || null,
    history: Array.isArray((data as any).history) ? (data as any).history : [],
  };
}

export async function nominateDesignatedSuccessorViaSupabase(
  successorEmail: string,
  nominationNote?: string
): Promise<{ success: boolean; error?: string; message?: string; replacedPrevious?: boolean }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'SUPABASE_UNAVAILABLE', message: 'Supabase is not connected.' };

  const { data, error } = await supabase.rpc('idemo_nominate_designated_successor_secure', {
    p_successor_email: successorEmail.trim().toLowerCase(),
    p_nomination_note: nominationNote?.trim() || null,
  });
  if (error) return { success: false, error: 'RPC_ERROR', message: error.message };
  if (!data || !(data as any).success) {
    return {
      success: false,
      error: String((data as any)?.error || 'NOMINATION_FAILED'),
      message: String((data as any)?.message || (data as any)?.error || 'Could not nominate Designated Successor.'),
    };
  }
  return {
    success: true,
    replacedPrevious: Boolean((data as any).replaced_previous),
    message: String((data as any).message || 'Designated Successor saved in DORMANT status with zero operational access.'),
  };
}

export async function revokeDesignatedSuccessorViaSupabase(
  reason?: string
): Promise<{ success: boolean; error?: string; message?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'SUPABASE_UNAVAILABLE', message: 'Supabase is not connected.' };

  const { data, error } = await supabase.rpc('idemo_revoke_designated_successor_secure', {
    p_reason: reason?.trim() || null,
  });
  if (error) return { success: false, error: 'RPC_ERROR', message: error.message };
  if (!data || !(data as any).success) {
    return {
      success: false,
      error: String((data as any)?.error || 'REVOKE_FAILED'),
      message: String((data as any)?.message || (data as any)?.error || 'Could not revoke Designated Successor.'),
    };
  }
  return { success: true, message: 'Designated Successor nomination revoked and recorded permanently.' };
}

/**
 * Performs a fresh native Supabase Auth MFA (AAL2) challenge & verification
 * using the Creator's enrolled TOTP factor so the JWT carries a fresh MFA timestamp.
 */
export async function verifyFreshMfaChallengeViaSupabase(
  totpCode: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Supabase is not connected.' };

  const cleanCode = totpCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    return { success: false, error: 'Enter the 6-digit code from your authenticator app.' };
  }

  try {
    const { data: factorsData, error: listErr } = await supabase.auth.mfa.listFactors();
    if (listErr) return { success: false, error: listErr.message };

    const verifiedTotp = (factorsData?.totp || []).find((f: any) => f.status === 'verified');
    if (!verifiedTotp) {
      return {
        success: false,
        error: 'No verified authenticator (TOTP) factor is enrolled on your account. Enroll MFA in your account security settings first.',
      };
    }

    const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
      factorId: verifiedTotp.id,
      code: cleanCode,
    });
    if (verifyErr) {
      return { success: false, error: verifyErr.message || 'MFA verification failed. Check the 6-digit code and try again.' };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: String(err?.message || 'MFA verification failed.') };
  }
}

export async function transferCreatorAuthorityVoluntaryViaSupabase(
  expectedSuccessorEmail: string,
  confirmationPhrase: string,
  reason?: string
): Promise<{ success: boolean; error?: string; message?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'SUPABASE_UNAVAILABLE', message: 'Supabase is not connected.' };

  const { data, error } = await supabase.rpc('idemo_transfer_creator_authority_voluntary_secure', {
    p_expected_successor_email: expectedSuccessorEmail.trim().toLowerCase(),
    p_confirmation_phrase: confirmationPhrase.trim(),
    p_reason: reason?.trim() || null,
  });
  if (error) return { success: false, error: 'RPC_ERROR', message: error.message };
  if (!data || !(data as any).success) {
    return {
      success: false,
      error: String((data as any)?.error || 'TRANSFER_FAILED'),
      message: String((data as any)?.message || (data as any)?.error || 'Creator authority transfer blocked by server.'),
    };
  }
  return {
    success: true,
    message: `Creator authority transferred atomically to ${String((data as any).new_creator_email || expectedSuccessorEmail)}. Your previous Creator authority has been removed and recorded permanently.`,
  };
}
