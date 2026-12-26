/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Group — Unified Multi-Country Configuration Registry (SSOT)
 *
 * Designed for zero code duplication across national IDEMO experiences:
 *   - Serbia (RS)     — LIVE flagship destination
 *   - Montenegro (ME) — LIVE destination
 *   - Croatia (HR)    — LIVE destination
 *   - Hungary (HU)    — LIVE destination
 */

import { safeStorage } from '../lib/safeStorage';
import { COUNTRY_SPOTLIGHTS, type CountrySpotlightConfig } from './countrySpotlights';

const serbiaWheelImg = '/assets/countries/serbia.jpg';
const montenegroWheelImg = '/assets/countries/montenegro.jpg';
const croatiaWheelImg = '/assets/countries/croatia.jpg';
const hungaryWheelImg = '/assets/countries/hungary.jpg';

export type BuiltInCountryId = 'serbia' | 'montenegro' | 'croatia' | 'hungary';
export type BuiltInCountryIsoCode = 'RS' | 'ME' | 'HR' | 'HU';
export type CountryId = BuiltInCountryId | (string & {});
export type CountryIsoCode = BuiltInCountryIsoCode | (string & {});
export type CountryLaunchStatus = 'LIVE' | 'STUDIO_DRAFT' | 'PLANNED' | 'SUSPENDED';

export interface CountryServiceAreaSeed {
  slug: string;
  nameEn: string;
  nameLocal: string;
}

export interface CountryPartnerMeta {
  taxIdLabel: string;
  taxIdDigits: string;
  sampleDomain: string;
  defaultLanguageName: string;
  ambulanceNumber: string;
  partnerHeroFallback: string;
  sampleDestinations: string;
}

export interface CountryConfig {
  id: CountryId;
  countryCode: CountryIsoCode;
  brandTitle: string;
  name: Record<string, string>;
  nativeName: string;
  currencyCode: string;
  currencySymbol: string;
  phonePrefix: string;
  ianaTimeZone: string;
  defaultCenter: { lat: number; lng: number };
  bounds?: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  capitalHub?: { id: string; name: Record<string, string>; coords: { lat: number; lng: number } };
  isTestCountry?: boolean;
  invariantBrandSuffix?: string;
  publicLaunchStatus: CountryLaunchStatus;
  allowFranchiseDirectPublishByDefault: boolean;
  wheelImage: string;
  wheelImageAlt: string;
  heroHeadline: Record<string, string>;
  serviceAreas: CountryServiceAreaSeed[];
  partnerMeta: CountryPartnerMeta;
  /** Optional Creator-approved editorial spotlight rendered discreetly beneath the selected country name */
  spotlight?: CountrySpotlightConfig | null;
}

export const ACTIVE_COUNTRY_STORAGE_KEY = 'idemo_selected_country_v1';
export const DEFAULT_COUNTRY_ID: CountryId = 'serbia';

export const COUNTRIES: readonly CountryConfig[] = [
  {
    id: 'serbia',
    countryCode: 'RS',
    brandTitle: 'IDEMO Serbia',
    name: {
      en: 'SERBIA',
      sr: 'SRBIJA',
      hu: 'SZERBIA',
      de: 'SERBIEN',
      es: 'SERBIA',
      ru: 'СЕРБИЯ',
      zh: '塞尔维亚',
    },
    nativeName: 'Srbija',
    currencyCode: 'RSD',
    currencySymbol: '€ / RSD',
    phonePrefix: '+381',
    ianaTimeZone: 'Europe/Belgrade',
    defaultCenter: { lat: 44.8176, lng: 20.4633 },
    publicLaunchStatus: 'LIVE',
    allowFranchiseDirectPublishByDefault: true,
    wheelImage: serbiaWheelImg,
    wheelImageAlt: 'Belgrade Kalemegdan Fortress overlooking the Sava and Danube confluence at sunset',
    heroHeadline: {
      en: 'BECAUSE THE BEST OF SERBIA SHOULD BE EASY TO FIND',
      sr: 'ZATO ŠTO NAJBOLJE IZ SRBIJE TREBA DA BUDE LAKO PRONAĆI',
      hu: 'MERT SZERBIA LEGJAVA KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
      de: 'WEIL DAS BESTE SERBIENS LEICHT ZU FINDEN SEIN SOLLTE',
      es: 'PORQUE LO MEJOR DE SERBIA DEBERÍA SER FÁCIL DE ENCONTRAR',
      ru: 'ПОТОМУ ЧТО ЛУЧШЕЕ В СЕРБИИ ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
      zh: '因为塞尔维亚最美好的一切，本应触手可及',
    },
    serviceAreas: [
      { slug: 'belgrade', nameEn: 'Belgrade', nameLocal: 'Beograd' },
      { slug: 'vojvodina', nameEn: 'Vojvodina', nameLocal: 'Vojvodina' },
      { slug: 'sumadija', nameEn: 'Šumadija & Central Serbia', nameLocal: 'Šumadija i Centralna Srbija' },
      { slug: 'west_serbia', nameEn: 'Western Serbia', nameLocal: 'Zapadna Srbija' },
      { slug: 'east_serbia', nameEn: 'Eastern Serbia', nameLocal: 'Istočna Srbija' },
      { slug: 'south_serbia', nameEn: 'Southern Serbia', nameLocal: 'Južna Srbija' },
    ],
    partnerMeta: {
      taxIdLabel: 'PIB',
      taxIdDigits: '9',
      sampleDomain: 'serbiaguide.rs',
      defaultLanguageName: 'Serbian',
      ambulanceNumber: '194',
      partnerHeroFallback: '/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp',
      sampleDestinations: 'Belgrade, Fruška Gora, Zlatibor',
    },
    spotlight: COUNTRY_SPOTLIGHTS.serbia,
  },
  {
    id: 'montenegro',
    countryCode: 'ME',
    brandTitle: 'IDEMO Montenegro',
    name: {
      en: 'MONTENEGRO',
      sr: 'CRNA GORA',
      hu: 'MONTENEGRÓ',
      de: 'MONTENEGRO',
      es: 'MONTENEGRO',
      ru: 'ЧЕРНОГОРИЯ',
      zh: '黑山',
    },
    nativeName: 'Crna Gora',
    currencyCode: 'EUR',
    currencySymbol: '€',
    phonePrefix: '+382',
    ianaTimeZone: 'Europe/Podgorica',
    defaultCenter: { lat: 42.4410, lng: 19.2627 }, // Podgorica (Capital)
    publicLaunchStatus: 'LIVE',
    allowFranchiseDirectPublishByDefault: false,
    wheelImage: montenegroWheelImg,
    wheelImageAlt: 'Perast bell tower, historic stone waterfront, and turquoise Boka Bay framed by Montenegrin mountains',
    heroHeadline: {
      en: 'BECAUSE THE BEST OF MONTENEGRO SHOULD BE EASY TO FIND',
      sr: 'ZATO ŠTO NAJBOLJE IZ CRNE GORE TREBA DA BUDE LAKO PRONAĆI',
      hu: 'MERT MONTENEGRÓ LEGJAVA KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
      de: 'WEIL DAS BESTE MONTENEGROS LEICHT ZU FINDEN SEIN SOLLTE',
      es: 'PORQUE LO MEJOR DE MONTENEGRO DEBERÍA SER FÁCIL DE ENCONTRAR',
      ru: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ЧЕРНОГОРИИ ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
      zh: '因为黑山最美好的一切，本应触手可及',
    },
    serviceAreas: [
      { slug: 'boka_kotor', nameEn: 'Boka Bay & Kotor', nameLocal: 'Boka Kotorska i Kotor' },
      { slug: 'budva_riviera', nameEn: 'Budva & Coastal Riviera', nameLocal: 'Budva i Primorje' },
      { slug: 'lovcen_cetinje', nameEn: 'Lovćen & Cetinje', nameLocal: 'Lovćen i Cetinje' },
      { slug: 'durmitor_tara', nameEn: 'Durmitor & Tara North', nameLocal: 'Durmitor i kanjon Tare' },
      { slug: 'skadar_podgorica', nameEn: 'Skadar Lake & Podgorica', nameLocal: 'Skadarsko jezero i Podgorica' },
      { slug: 'ulcinj_bar', nameEn: 'Ulcinj & Bar Coast', nameLocal: 'Ulcinj i Bar' },
    ],
    partnerMeta: {
      taxIdLabel: 'PIB',
      taxIdDigits: '8',
      sampleDomain: 'montenegroguide.me',
      defaultLanguageName: 'Montenegrin',
      ambulanceNumber: '124',
      partnerHeroFallback: '/assets/countries/montenegro-hero/boka.jpg',
      sampleDestinations: 'Kotor, Perast, Durmitor',
    },
  },
  {
    id: 'croatia',
    countryCode: 'HR',
    brandTitle: 'IDEMO Croatia',
    name: {
      en: 'CROATIA',
      sr: 'HRVATSKA',
      hu: 'HORVÁTORSZÁG',
      de: 'KROATIEN',
      es: 'CROACIA',
      ru: 'ХОРВАТИЯ',
      zh: '克罗地亚',
    },
    nativeName: 'Hrvatska',
    currencyCode: 'EUR',
    currencySymbol: '€',
    phonePrefix: '+385',
    ianaTimeZone: 'Europe/Zagreb',
    defaultCenter: { lat: 45.8150, lng: 15.9819 }, // Zagreb (Capital)
    publicLaunchStatus: 'LIVE',
    allowFranchiseDirectPublishByDefault: false,
    wheelImage: croatiaWheelImg,
    wheelImageAlt: 'Dubrovnik Old Town stone walls and terracotta rooftops along the Adriatic Sea in Croatia',
    heroHeadline: {
      en: 'BECAUSE THE BEST OF CROATIA SHOULD BE EASY TO FIND',
      sr: 'ZATO ŠTO NAJBOLJE IZ HRVATSKE TREBA DA BUDE LAKO PRONAĆI',
      hu: 'MERT HORVÁTORSZÁG LEGJAVA KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
      de: 'WEIL DAS BESTE KROATIENS LEICHT ZU FINDEN SEIN SOLLTE',
      es: 'PORQUE LO MEJOR DE CROACIA DEBERÍA SER FÁCIL DE ENCONTRAR',
      ru: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ХОРВАТИИ ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
      zh: '因为克罗地亚最美好的一切，本应触手可及',
    },
    serviceAreas: [
      { slug: 'dubrovnik_south', nameEn: 'Dubrovnik & South Dalmatia', nameLocal: 'Dubrovnik i Južna Dalmacija' },
      { slug: 'split_islands', nameEn: 'Split & Central Islands', nameLocal: 'Split i Srednja Dalmacija' },
      { slug: 'istria', nameEn: 'Istria', nameLocal: 'Istra' },
      { slug: 'zagreb_continental', nameEn: 'Zagreb & Zagorje', nameLocal: 'Zagreb i Zagorje' },
      { slug: 'kvarner', nameEn: 'Kvarner & Opatija', nameLocal: 'Kvarner i Opatija' },
      { slug: 'zadar_plitvice', nameEn: 'Zadar & Plitvice Lakes', nameLocal: 'Zadar i Plitvička jezera' },
    ],
    partnerMeta: {
      taxIdLabel: 'OIB',
      taxIdDigits: '11',
      sampleDomain: 'croatiaguide.hr',
      defaultLanguageName: 'Croatian',
      ambulanceNumber: '194',
      partnerHeroFallback: '/assets/countries/croatia-hero/dubrovnik.jpg',
      sampleDestinations: 'Dubrovnik, Split, Rovinj',
    },
  },
  {
    id: 'hungary',
    countryCode: 'HU',
    brandTitle: 'IDEMO Hungary',
    name: {
      en: 'HUNGARY',
      hu: 'MAGYARORSZÁG',
      sr: 'MAĐARSKA',
      de: 'UNGARN',
      es: 'HUNGRÍA',
      ru: 'ВЕНГРИЯ',
      zh: '匈牙利',
    },
    nativeName: 'Magyarország',
    currencyCode: 'HUF',
    currencySymbol: 'Ft / €',
    phonePrefix: '+36',
    ianaTimeZone: 'Europe/Budapest',
    defaultCenter: { lat: 47.4979, lng: 19.0402 }, // Budapest
    publicLaunchStatus: 'LIVE',
    allowFranchiseDirectPublishByDefault: false,
    wheelImage: hungaryWheelImg,
    wheelImageAlt: 'Budapest Hungarian Parliament, Chain Bridge, and golden Danube River at twilight',
    heroHeadline: {
      en: 'BECAUSE THE BEST OF HUNGARY SHOULD BE EASY TO FIND',
      hu: 'MERT MAGYARORSZÁG LEGJAVA KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
      sr: 'ZATO ŠTO NAJBOLJE IZ MAĐARSKE TREBA DA BUDE LAKO PRONAĆI',
      de: 'WEIL DAS BESTE UNGARNS LEICHT ZU FINDEN SEIN SOLLTE',
      es: 'PORQUE LO MEJOR DE HUNGRÍA DEBERÍA SER FÁCIL DE ENCONTRAR',
      ru: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ВЕНГРИИ ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
      zh: '因为匈牙利最美好的一切，本应触手可及',
    },
    serviceAreas: [
      { slug: 'budapest_danube', nameEn: 'Budapest & Danube Bend', nameLocal: 'Budapest és a Dunakanyar' },
      { slug: 'balaton_tihany', nameEn: 'Lake Balaton & Tihany', nameLocal: 'Balaton és Tihany' },
      { slug: 'tokaj_northeast', nameEn: 'Tokaj & Zemplén Wine Country', nameLocal: 'Tokaj-Hegyalja és Zemplén' },
      { slug: 'eger_bukk', nameEn: 'Eger, Bükk & Hortobágy', nameLocal: 'Eger, Bükk és Hortobágy' },
      { slug: 'pecs_villany', nameEn: 'Pécs & Villány South', nameLocal: 'Pécs és Villány' },
      { slug: 'gyor_pannonhalma', nameEn: 'Győr, Pannonhalma & Sopron', nameLocal: 'Győr, Pannonhalma és Sopron' },
    ],
    partnerMeta: {
      taxIdLabel: 'Adószám',
      taxIdDigits: '8–11',
      sampleDomain: 'hungaryguide.hu',
      defaultLanguageName: 'Hungarian',
      ambulanceNumber: '104',
      partnerHeroFallback: '/assets/countries/hungary-hero/budapest.jpg',
      sampleDestinations: 'Budapest, Balaton, Tokaj',
    },
  },
] as const;

export const COUNTRY_BY_ID: Record<string, CountryConfig> = {
  serbia: COUNTRIES[0],
  montenegro: COUNTRIES[1],
  croatia: COUNTRIES[2],
  hungary: COUNTRIES[3],
};

export const COUNTRY_BY_CODE: Record<string, CountryConfig> = {
  RS: COUNTRIES[0],
  ME: COUNTRIES[1],
  HR: COUNTRIES[2],
  HU: COUNTRIES[3],
};

const DYNAMIC_COUNTRY_BY_ID = new Map<string, CountryConfig>();
const DYNAMIC_COUNTRY_BY_CODE = new Map<string, CountryConfig>();
const LIVE_COUNTRIES_CACHE_KEY = 'idemo_live_dynamic_countries_v1';
const DYNAMIC_COUNTRIES_LISTENERS = new Set<() => void>();

export function subscribeDynamicCountryRegistry(listener: () => void): () => void {
  DYNAMIC_COUNTRIES_LISTENERS.add(listener);
  return () => {
    DYNAMIC_COUNTRIES_LISTENERS.delete(listener);
  };
}

function notifyDynamicCountryRegistryChanged(): void {
  for (const fn of DYNAMIC_COUNTRIES_LISTENERS) {
    try {
      fn();
    } catch {
      // ignore listener error
    }
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('idemo_countries_registry_updated'));
    } catch {
      // ignore
    }
  }
}

export function registerDynamicCountryConfig(cfg: CountryConfig): void {
  if (!cfg || !cfg.id || !cfg.countryCode) return;
  const idKey = String(cfg.id).trim().toLowerCase();
  const codeKey = String(cfg.countryCode).trim().toUpperCase();
  if (!idKey || !codeKey) return;
  const normalized: CountryConfig = {
    ...cfg,
    id: idKey,
    countryCode: codeKey,
    publicLaunchStatus: cfg.isTestCountry && cfg.publicLaunchStatus === 'LIVE' ? 'STUDIO_DRAFT' : cfg.publicLaunchStatus,
  };
  DYNAMIC_COUNTRY_BY_ID.set(idKey, normalized);
  DYNAMIC_COUNTRY_BY_CODE.set(codeKey, normalized);
  notifyDynamicCountryRegistryChanged();
}

export function clearDynamicCountryConfigs(): void {
  DYNAMIC_COUNTRY_BY_ID.clear();
  DYNAMIC_COUNTRY_BY_CODE.clear();
  notifyDynamicCountryRegistryChanged();
}

export function buildDynamicCountryConfigFromDbRow(row: Record<string, any>): CountryConfig | null {
  const code = String(row.country_code || row.code || '').trim().toUpperCase();
  const slug = String(row.slug || code.toLowerCase()).trim().toLowerCase();
  if (!code || !slug) return null;
  const cfgObj = row.config && typeof row.config === 'object' ? row.config : {};
  const nameEn = String(row.name_en || code).trim();
  const nameUpper = nameEn.toUpperCase();
  const bounds = cfgObj.bounds && typeof cfgObj.bounds === 'object' ? cfgObj.bounds : undefined;
  const derivedCenter =
    cfgObj.defaultCenter &&
    Number.isFinite(Number(cfgObj.defaultCenter.lat)) &&
    Number.isFinite(Number(cfgObj.defaultCenter.lng)) &&
    !(Number(cfgObj.defaultCenter.lat) === 0 && Number(cfgObj.defaultCenter.lng) === 0)
      ? { lat: Number(cfgObj.defaultCenter.lat), lng: Number(cfgObj.defaultCenter.lng) }
      : bounds &&
          Number.isFinite(Number(bounds.minLat)) &&
          Number.isFinite(Number(bounds.maxLat)) &&
          Number.isFinite(Number(bounds.minLng)) &&
          Number.isFinite(Number(bounds.maxLng))
        ? {
            lat: (Number(bounds.minLat) + Number(bounds.maxLat)) / 2,
            lng: (Number(bounds.minLng) + Number(bounds.maxLng)) / 2,
          }
        : { lat: 0, lng: 0 };

  const rawWheel = String(cfgObj.wheelImage || '').trim();
  const safeWheel = rawWheel && !/^(javascript:|data:|vbscript:|file:)/i.test(rawWheel) ? rawWheel : '';
  const rawHeroHeadline = cfgObj.heroHeadline && typeof cfgObj.heroHeadline === 'object' ? cfgObj.heroHeadline : {};
  const defaultHeadlineEn = `BECAUSE THE BEST OF ${nameUpper} SHOULD BE EASY TO FIND`;

  return {
    id: slug,
    countryCode: code,
    brandTitle: String(cfgObj.brandTitle || `IDEMO ${nameEn}`),
    invariantBrandSuffix: String(cfgObj.invariantBrandSuffix || nameUpper),
    name: { en: nameUpper, ...(cfgObj.localizedNames || {}) },
    nativeName: String(row.name_local || nameEn),
    currencyCode: String(row.currency_code || cfgObj.currencyCode || 'EUR'),
    currencySymbol: String(cfgObj.currencySymbol || (String(row.currency_code || 'EUR') === 'EUR' ? '€' : String(row.currency_code || ''))),
    phonePrefix: String(row.phone_prefix || cfgObj.phonePrefix || '+'),
    ianaTimeZone: String(cfgObj.ianaTimeZone || cfgObj.timeZone || 'UTC'),
    defaultCenter: derivedCenter,
    bounds,
    capitalHub: cfgObj.capitalHub,
    isTestCountry: Boolean(row.is_test_country),
    publicLaunchStatus: (row.public_launch_status || 'STUDIO_DRAFT') as CountryLaunchStatus,
    allowFranchiseDirectPublishByDefault: Boolean(row.allow_franchise_direct_publish),
    wheelImage: safeWheel,
    wheelImageAlt: String(cfgObj.wheelImageAlt || nameEn),
    heroHeadline: {
      en: String(rawHeroHeadline.en || defaultHeadlineEn),
      sr: String(rawHeroHeadline.sr || defaultHeadlineEn),
      hu: String(rawHeroHeadline.hu || defaultHeadlineEn),
      de: String(rawHeroHeadline.de || defaultHeadlineEn),
      es: String(rawHeroHeadline.es || defaultHeadlineEn),
      ru: String(rawHeroHeadline.ru || defaultHeadlineEn),
      zh: String(rawHeroHeadline.zh || defaultHeadlineEn),
    },
    serviceAreas: Array.isArray(cfgObj.serviceAreas) ? cfgObj.serviceAreas : [],
    partnerMeta: cfgObj.partnerMeta || {
      taxIdLabel: 'TAX ID',
      taxIdDigits: '9',
      sampleDomain: `example.${code.toLowerCase()}`,
      defaultLanguageName: 'English',
      ambulanceNumber: '112',
      partnerHeroFallback: '',
      sampleDestinations: nameEn,
    },
    // Gate 4 invariant: dynamic Supabase configuration must never activate or override spotlights
    spotlight: null,
  };
}

export function hydrateCachedLiveDynamicCountries(): CountryConfig[] {
  const loaded: CountryConfig[] = [];
  try {
    const raw = safeStorage.getItem(LIVE_COUNTRIES_CACHE_KEY);
    if (!raw) return loaded;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return loaded;
    for (const item of parsed) {
      if (item && item.publicLaunchStatus === 'LIVE' && item.isTestCountry !== true && !COUNTRY_BY_CODE[String(item.countryCode || '').toUpperCase()]) {
        // Gate 4 invariant: offline cached dynamic countries must never carry or activate spotlights
        const sanitizedItem: CountryConfig = { ...(item as CountryConfig), spotlight: null };
        registerDynamicCountryConfig(sanitizedItem);
        loaded.push(sanitizedItem);
      }
    }
  } catch {
    // ignore cache parse errors
  }
  return loaded;
}

export async function bootstrapLiveCountriesFromSupabase(supabaseClient: any): Promise<CountryConfig[]> {
  // Always hydrate offline cache first so offline visitors keep newly activated countries
  const cached = hydrateCachedLiveDynamicCountries();
  if (!supabaseClient || typeof supabaseClient.from !== 'function') {
    return cached;
  }

  try {
    const { data, error } = await supabaseClient
      .from('countries')
      .select('code, slug, name_en, name_local, currency_code, phone_prefix, default_locale, public_launch_status, allow_franchise_direct_publish, is_test_country, config')
      .eq('public_launch_status', 'LIVE');

    if (error || !Array.isArray(data)) {
      return cached;
    }

    const liveDynamic: CountryConfig[] = [];
    for (const row of data) {
      if (!row || row.is_test_country === true) continue;
      const code = String(row.code || '').trim().toUpperCase();
      if (!code || COUNTRY_BY_CODE[code]) continue;
      const built = buildDynamicCountryConfigFromDbRow(row);
      if (built && built.publicLaunchStatus === 'LIVE' && built.isTestCountry !== true) {
        registerDynamicCountryConfig(built);
        liveDynamic.push(built);
      }
    }

    try {
      safeStorage.setItem(LIVE_COUNTRIES_CACHE_KEY, JSON.stringify(liveDynamic));
    } catch {
      // ignore storage quota
    }

    return liveDynamic;
  } catch {
    return cached;
  }
}

export function getAllRegisteredCountries(): CountryConfig[] {
  const byCode = new Map<string, CountryConfig>();
  for (const c of COUNTRIES) byCode.set(c.countryCode.toUpperCase(), c);
  for (const [code, cfg] of DYNAMIC_COUNTRY_BY_CODE.entries()) {
    if (!byCode.has(code)) byCode.set(code, cfg);
  }
  return Array.from(byCode.values());
}

export function findCountryConfigStrict(raw?: CountryId | CountryIsoCode | string | null): CountryConfig | null {
  const clean = String(raw ?? '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const upper = clean.toUpperCase();
  if (COUNTRY_BY_ID[lower]) return COUNTRY_BY_ID[lower];
  if (COUNTRY_BY_CODE[upper]) return COUNTRY_BY_CODE[upper];
  if (DYNAMIC_COUNTRY_BY_ID.has(lower)) return DYNAMIC_COUNTRY_BY_ID.get(lower)!;
  if (DYNAMIC_COUNTRY_BY_CODE.has(upper)) return DYNAMIC_COUNTRY_BY_CODE.get(upper)!;
  const resolvedId = resolveKnownCountryId(clean);
  if (!resolvedId) return null;
  return COUNTRY_BY_ID[resolvedId] || DYNAMIC_COUNTRY_BY_ID.get(resolvedId) || null;
}

export function isValidCountryId(value: unknown): value is CountryId {
  if (typeof value !== 'string') return false;
  const lower = value.trim().toLowerCase();
  return Boolean(COUNTRY_BY_ID[lower] || DYNAMIC_COUNTRY_BY_ID.has(lower));
}

export function resolveKnownCountryId(raw: unknown): CountryId | null {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (!clean) return null;
  if (clean === 'serbia' || clean === 'rs' || clean === 'srb' || clean === 'srbija') {
    return 'serbia';
  }
  if (clean === 'montenegro' || clean === 'me' || clean === 'mne' || clean === 'cg' || clean === 'crna gora') {
    return 'montenegro';
  }
  if (clean === 'croatia' || clean === 'hr' || clean === 'hrv' || clean === 'cro' || clean === 'hrvatska') {
    return 'croatia';
  }
  if (clean === 'hungary' || clean === 'hu' || clean === 'hun' || clean === 'magyarorszag' || clean === 'magyarország' || clean === 'madjarska' || clean === 'mađarska') {
    return 'hungary';
  }
  if (DYNAMIC_COUNTRY_BY_ID.has(clean)) {
    return DYNAMIC_COUNTRY_BY_ID.get(clean)!.id;
  }
  const upper = clean.toUpperCase();
  if (DYNAMIC_COUNTRY_BY_CODE.has(upper)) {
    return DYNAMIC_COUNTRY_BY_CODE.get(upper)!.id;
  }
  for (const cfg of DYNAMIC_COUNTRY_BY_ID.values()) {
    if (cfg.nativeName.toLowerCase() === clean || String(cfg.name?.en || '').toLowerCase() === clean) {
      return cfg.id;
    }
  }
  return null;
}

export function getCountryTimeZoneStrict(countryId?: CountryId | string | null): string | null {
  const cfg = findCountryConfigStrict(countryId);
  return cfg ? cfg.ianaTimeZone : null;
}

export function normalizeCountryId(raw: unknown): CountryId {
  return resolveKnownCountryId(raw) ?? DEFAULT_COUNTRY_ID;
}

export function getCountryConfig(countryId?: CountryId | string | null): CountryConfig {
  return findCountryConfigStrict(countryId) ?? COUNTRY_BY_ID[DEFAULT_COUNTRY_ID];
}

export type InvariantCountryBrandSuffix = 'SERBIA' | 'MONTENEGRO' | 'CROATIA' | 'HUNGARY';
export type InvariantCountryBrandName =
  | 'IDEMO SERBIA'
  | 'IDEMO MONTENEGRO'
  | 'IDEMO CROATIA'
  | 'IDEMO HUNGARY';

export const INVARIANT_COUNTRY_BRAND_SUFFIX: Record<CountryId, InvariantCountryBrandSuffix> = {
  serbia: 'SERBIA',
  montenegro: 'MONTENEGRO',
  croatia: 'CROATIA',
  hungary: 'HUNGARY',
};

export const INVARIANT_COUNTRY_BRAND_NAME: Record<CountryId, InvariantCountryBrandName> = {
  serbia: 'IDEMO SERBIA',
  montenegro: 'IDEMO MONTENEGRO',
  croatia: 'IDEMO CROATIA',
  hungary: 'IDEMO HUNGARY',
};

/**
 * Official invariant country suffix for IDEMO logo lockups and brand headers.
 * Never translated across any of the 7 interface languages (EN, SR, HU, DE, ES, RU, ZH).
 */
export function getInvariantCountryBrandSuffix(
  countryId?: CountryId | string | null
): string {
  const cfg = findCountryConfigStrict(countryId);
  if (cfg) {
    if (INVARIANT_COUNTRY_BRAND_SUFFIX[cfg.id as BuiltInCountryId]) {
      return INVARIANT_COUNTRY_BRAND_SUFFIX[cfg.id as BuiltInCountryId];
    }
    return (cfg.invariantBrandSuffix || cfg.name?.en || cfg.countryCode).toUpperCase();
  }
  return INVARIANT_COUNTRY_BRAND_SUFFIX[DEFAULT_COUNTRY_ID];
}

/**
 * Official invariant IDEMO country brand name (e.g. "IDEMO SERBIA").
 * Never translated across any of the 7 interface languages (EN, SR, HU, DE, ES, RU, ZH).
 */
export function getInvariantBrandName(
  countryId?: CountryId | string | null
): string {
  const cfg = findCountryConfigStrict(countryId);
  if (cfg) {
    if (INVARIANT_COUNTRY_BRAND_NAME[cfg.id as BuiltInCountryId]) {
      return INVARIANT_COUNTRY_BRAND_NAME[cfg.id as BuiltInCountryId];
    }
    return `IDEMO ${getInvariantCountryBrandSuffix(cfg.id)}`;
  }
  return INVARIANT_COUNTRY_BRAND_NAME[DEFAULT_COUNTRY_ID];
}

export function getLivePublicCountries(): CountryConfig[] {
  return getAllRegisteredCountries().filter(
    (c) => c.publicLaunchStatus === 'LIVE' && c.isTestCountry !== true
  );
}

export function shouldShowPublicCountrySelector(): boolean {
  // Apple Guideline 2.1 guard: only show the public Country Selector once >= 2 countries are LIVE
  return getLivePublicCountries().length >= 2;
}

export function getPersistedCountryId(): CountryId {
  try {
    const saved = safeStorage.getItem(ACTIVE_COUNTRY_STORAGE_KEY);
    const cfg = findCountryConfigStrict(saved);
    if (cfg && cfg.publicLaunchStatus === 'LIVE' && cfg.isTestCountry !== true) {
      return cfg.id;
    }
  } catch {
    // fallback to default
  }
  return DEFAULT_COUNTRY_ID;
}

export function setPersistedCountryId(countryId: CountryId): void {
  try {
    const cfg = findCountryConfigStrict(countryId);
    if (!cfg || cfg.publicLaunchStatus !== 'LIVE' || cfg.isTestCountry === true) {
      return;
    }
    safeStorage.setItem(ACTIVE_COUNTRY_STORAGE_KEY, cfg.id);
  } catch {
    // ignore storage failures
  }
}
