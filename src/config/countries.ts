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

export interface CountryCapabilities {
  /** Country has an approved partner portal hero/carousel schedule (F01) */
  partnerCarouselConfigured: boolean;
  /** Country has verified Planner suggested-outing hubs & transport rules (F12) */
  suggestedOutingsEnabled: boolean;
  /** Country has approved macro-regions & currency policy for Private Escapes (F06) */
  privateEscapesEnabled: boolean;
  /** Country has curated Made-in-Country regional producer catalog (F06) */
  madeInCountryEnabled: boolean;
  /** Country has an active/configured personal request workflow (F05) */
  personalRequestsConfigured: boolean;
  /** Country displays the Serbia-specific EXPO 2027 campaign footer (F13) */
  expo2027CampaignEnabled: boolean;
  /** Country has a verified canonical region/service-area registry for Partner Passport onboarding (F02) */
  partnerOnboardingRegionsConfigured: boolean;
}

/**
 * Authoritative fail-closed capability default for unconfigured, unknown,
 * expansion, or test countries. Downstream features MUST consult
 * `getCountryCapabilities(countryId)` instead of falling back to Serbia.
 */
export const DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES: Readonly<CountryCapabilities> = Object.freeze({
  partnerCarouselConfigured: false,
  suggestedOutingsEnabled: false,
  privateEscapesEnabled: false,
  madeInCountryEnabled: false,
  personalRequestsConfigured: false,
  expo2027CampaignEnabled: false,
  partnerOnboardingRegionsConfigured: false,
});

function sanitizeCapabilitiesOverride(
  raw: unknown,
  base: Readonly<CountryCapabilities>,
  options: { countryCode: string; isTestCountry: boolean }
): CountryCapabilities {
  if (options.isTestCountry || options.countryCode.toUpperCase() === 'ZZ') {
    return { ...DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES };
  }
  const src =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const isSerbia = options.countryCode.toUpperCase() === 'RS';
  const pickBool = (key: keyof CountryCapabilities): boolean =>
    typeof src[key] === 'boolean' ? (src[key] as boolean) : base[key];

  return {
    partnerCarouselConfigured: pickBool('partnerCarouselConfigured'),
    suggestedOutingsEnabled: pickBool('suggestedOutingsEnabled'),
    privateEscapesEnabled: pickBool('privateEscapesEnabled'),
    madeInCountryEnabled: pickBool('madeInCountryEnabled'),
    personalRequestsConfigured: pickBool('personalRequestsConfigured'),
    // Invariant: Serbia-specific EXPO 2027 campaign can NEVER be enabled for non-RS countries
    expo2027CampaignEnabled: isSerbia ? pickBool('expo2027CampaignEnabled') : false,
    partnerOnboardingRegionsConfigured: pickBool('partnerOnboardingRegionsConfigured'),
  };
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
  /** Authoritative per-country feature capability flags; omitted values fail closed */
  capabilities?: CountryCapabilities;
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
    capabilities: {
      partnerCarouselConfigured: true,
      suggestedOutingsEnabled: true,
      privateEscapesEnabled: true,
      madeInCountryEnabled: true,
      personalRequestsConfigured: true,
      expo2027CampaignEnabled: true,
      partnerOnboardingRegionsConfigured: true,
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
    capabilities: {
      partnerCarouselConfigured: true,
      suggestedOutingsEnabled: true,
      privateEscapesEnabled: true,
      madeInCountryEnabled: true,
      personalRequestsConfigured: true,
      expo2027CampaignEnabled: false,
      partnerOnboardingRegionsConfigured: true,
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
    capabilities: {
      partnerCarouselConfigured: true,
      suggestedOutingsEnabled: true,
      privateEscapesEnabled: true,
      madeInCountryEnabled: true,
      personalRequestsConfigured: true,
      expo2027CampaignEnabled: false,
      partnerOnboardingRegionsConfigured: true,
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
    capabilities: {
      partnerCarouselConfigured: true,
      suggestedOutingsEnabled: true,
      privateEscapesEnabled: true,
      madeInCountryEnabled: true,
      personalRequestsConfigured: true,
      expo2027CampaignEnabled: false,
      partnerOnboardingRegionsConfigured: true,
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
  const isTest = Boolean(cfg.isTestCountry) || codeKey === 'ZZ' || idKey === 'zedland';
  const normalized: CountryConfig = {
    ...cfg,
    id: idKey,
    countryCode: codeKey,
    isTestCountry: isTest,
    publicLaunchStatus: isTest && cfg.publicLaunchStatus === 'LIVE' ? 'STUDIO_DRAFT' : cfg.publicLaunchStatus,
    capabilities: sanitizeCapabilitiesOverride(
      cfg.capabilities,
      DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES,
      { countryCode: codeKey, isTestCountry: isTest }
    ),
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

type ExpansionCountryMetadataTemplate = Omit<
  CountryConfig,
  'publicLaunchStatus' | 'allowFranchiseDirectPublishByDefault' | 'isTestCountry' | 'spotlight'
>;

/**
 * Non-status geographic & localization metadata for expansion countries.
 * NEVER carries `publicLaunchStatus: 'LIVE'` and is NEVER registered statically.
 * A country is activated ONLY when authoritative Supabase status is verified `LIVE`
 * (either via `public.countries` or via the `anon`-granted `idemo_is_country_publicly_live` RPC).
 */
const EXPANSION_COUNTRY_METADATA: Readonly<Record<string, ExpansionCountryMetadataTemplate>> = {
  ES: {
    id: 'spain',
    countryCode: 'ES',
    brandTitle: 'IDEMO Spain',
    invariantBrandSuffix: 'SPAIN',
    name: {
      en: 'SPAIN',
      sr: 'ŠPANIJA',
      hu: 'SPANYOLORSZÁG',
      de: 'SPANIEN',
      es: 'ESPAÑA',
      ru: 'ИСПАНИЯ',
      zh: '西班牙',
    },
    nativeName: 'España',
    currencyCode: 'EUR',
    currencySymbol: '€',
    phonePrefix: '+34',
    ianaTimeZone: 'Europe/Madrid',
    defaultCenter: { lat: 40.4168, lng: -3.7038 },
    bounds: { minLat: 27.6, maxLat: 43.8, minLng: -18.2, maxLng: 4.4 },
    capitalHub: {
      id: 'madrid',
      name: {
        en: 'Madrid',
        sr: 'Madrid',
        hu: 'Madrid',
        de: 'Madrid',
        es: 'Madrid',
        ru: 'Мадрид',
        zh: '马德里',
      },
      coords: { lat: 40.4168, lng: -3.7038 },
    },
    wheelImage: '',
    wheelImageAlt: 'Alhambra in Granada overlooking Sierra Nevada at golden hour',
    heroHeadline: {
      en: 'BECAUSE THE BEST OF SPAIN SHOULD BE EASY TO FIND',
      sr: 'ZATO ŠTO NAJBOLJE IZ ŠPANIJE TREBA DA BUDE LAKO PRONAĆI',
      hu: 'MERT SPANYOLORSZÁG LEGJAVA KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
      de: 'WEIL DAS BESTE SPANIENS LEICHT ZU FINDEN SEIN SOLLTE',
      es: 'PORQUE LO MEJOR DE ESPAÑA DEBERÍA SER FÁCIL DE ENCONTRAR',
      ru: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ИСПАНИИ ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
      zh: '因为西班牙最美好的一切，本应触手可及',
    },
    serviceAreas: [
      { slug: 'madrid', nameEn: 'Madrid & Castile', nameLocal: 'Madrid y Castilla' },
      { slug: 'andalusia', nameEn: 'Andalusia', nameLocal: 'Andalucía' },
      { slug: 'catalonia', nameEn: 'Catalonia', nameLocal: 'Cataluña' },
      { slug: 'basque_north', nameEn: 'Basque Country & North', nameLocal: 'País Vasco y Norte' },
      { slug: 'islands', nameEn: 'Balearic & Canary Islands', nameLocal: 'Islas Baleares y Canarias' },
    ],
    partnerMeta: {
      taxIdLabel: 'NIF / CIF',
      taxIdDigits: '9',
      sampleDomain: 'espana-curated.es',
      defaultLanguageName: 'Spanish',
      ambulanceNumber: '112',
      partnerHeroFallback: '',
      sampleDestinations: 'Madrid, Seville, Granada, San Sebastián, Mallorca',
    },
    capabilities: { ...DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES },
  },
  GR: {
    id: 'greece',
    countryCode: 'GR',
    brandTitle: 'IDEMO Greece',
    invariantBrandSuffix: 'GREECE',
    name: {
      en: 'GREECE',
      sr: 'GRČKA',
      hu: 'GÖRÖGORSZÁG',
      de: 'GRIECHENLAND',
      es: 'GRECIA',
      ru: 'ГРЕЦИЯ',
      zh: '希腊',
    },
    nativeName: 'Ελλάδα',
    currencyCode: 'EUR',
    currencySymbol: '€',
    phonePrefix: '+30',
    ianaTimeZone: 'Europe/Athens',
    defaultCenter: { lat: 37.9838, lng: 23.7275 },
    bounds: { minLat: 34.8, maxLat: 41.8, minLng: 19.3, maxLng: 29.7 },
    capitalHub: {
      id: 'athens',
      name: {
        en: 'Athens',
        sr: 'Atina',
        hu: 'Athén',
        de: 'Athen',
        es: 'Atenas',
        ru: 'Афины',
        zh: '雅典',
      },
      coords: { lat: 37.9838, lng: 23.7275 },
    },
    wheelImage: '',
    wheelImageAlt: 'Santorini Caldera overlooking the Aegean Sea at sunset',
    heroHeadline: {
      en: 'BECAUSE THE BEST OF GREECE SHOULD BE EASY TO FIND',
      sr: 'ZATO ŠTO NAJBOLJE IZ GRČKE TREBA DA BUDE LAKO PRONAĆI',
      hu: 'MERT GÖRÖGORSZÁG LEGJAVA KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
      de: 'WEIL DAS BESTE GRIECHENLANDS LEICHT ZU FINDEN SEIN SOLLTE',
      es: 'PORQUE LO MEJOR DE GRECIA DEBERÍA SER FÁCIL DE ENCONTRAR',
      ru: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ГРЕЦИИ ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
      zh: '因为希腊最美好的一切，本应触手可及',
    },
    serviceAreas: [
      { slug: 'athens_attica', nameEn: 'Athens & Attica', nameLocal: 'Αθήνα & Αττική' },
      { slug: 'cyclades', nameEn: 'Cyclades', nameLocal: 'Κυκλάδες' },
      { slug: 'crete', nameEn: 'Crete', nameLocal: 'Κρήτη' },
      { slug: 'peloponnese', nameEn: 'Peloponnese', nameLocal: 'Πελοπόννησος' },
      { slug: 'northern_greece', nameEn: 'Meteora, Epirus & North', nameLocal: 'Μετέωρα & Βόρεια Ελλάδα' },
    ],
    partnerMeta: {
      taxIdLabel: 'AFM',
      taxIdDigits: '9',
      sampleDomain: 'hellas-curated.gr',
      defaultLanguageName: 'Greek',
      ambulanceNumber: '166',
      partnerHeroFallback: '',
      sampleDestinations: 'Athens, Santorini, Crete, Nafplio, Meteora',
    },
    capabilities: { ...DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES },
  },
  IT: {
    id: 'italy',
    countryCode: 'IT',
    brandTitle: 'IDEMO Italy',
    invariantBrandSuffix: 'ITALY',
    name: {
      en: 'ITALY',
      sr: 'ITALIJA',
      hu: 'OLASZORSZÁG',
      de: 'ITALIEN',
      es: 'ITALIA',
      ru: 'ИТАЛИЯ',
      zh: '意大利',
    },
    nativeName: 'Italia',
    currencyCode: 'EUR',
    currencySymbol: '€',
    phonePrefix: '+39',
    ianaTimeZone: 'Europe/Rome',
    defaultCenter: { lat: 41.9028, lng: 12.4964 },
    bounds: { minLat: 36.6, maxLat: 47.1, minLng: 6.6, maxLng: 18.6 },
    capitalHub: {
      id: 'rome',
      name: {
        en: 'Rome',
        sr: 'Rim',
        hu: 'Róma',
        de: 'Rom',
        es: 'Roma',
        ru: 'Рим',
        zh: '罗马',
      },
      coords: { lat: 41.9028, lng: 12.4964 },
    },
    wheelImage: '',
    wheelImageAlt: 'The Colosseum in Rome illuminated by Mediterranean golden-hour light',
    heroHeadline: {
      en: 'BECAUSE THE BEST OF ITALY SHOULD BE EASY TO FIND',
      sr: 'ZATO ŠTO NAJBOLJE IZ ITALIJE TREBA DA BUDE LAKO PRONAĆI',
      hu: 'MERT OLASZORSZÁG LEGJAVA KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
      de: 'WEIL DAS BESTE ITALIENS LEICHT ZU FINDEN SEIN SOLLTE',
      es: 'PORQUE LO MEJOR DE ITALIA DEBERÍA SER FÁCIL DE ENCONTRAR',
      ru: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ИТАЛИИ ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
      zh: '因为意大利最美好的一切，本应触手可及',
    },
    serviceAreas: [
      { slug: 'rome_lazio', nameEn: 'Rome & Lazio', nameLocal: 'Roma e Lazio' },
      { slug: 'florence_tuscany', nameEn: 'Florence & Tuscany', nameLocal: 'Firenze e Toscana' },
      { slug: 'venice_dolomites', nameEn: 'Venice, Veneto & Dolomites', nameLocal: 'Venezia, Veneto e Dolomiti' },
      { slug: 'milan_lakes', nameEn: 'Milan, Lakes & Piedmont', nameLocal: 'Milano, Laghi e Piemonte' },
      { slug: 'south_islands', nameEn: 'Naples, Amalfi, Puglia & Sicily', nameLocal: 'Napoli, Amalfi, Puglia e Sicilia' },
    ],
    partnerMeta: {
      taxIdLabel: 'Partita IVA',
      taxIdDigits: '11',
      sampleDomain: 'italia-curated.it',
      defaultLanguageName: 'Italian',
      ambulanceNumber: '112',
      partnerHeroFallback: '',
      sampleDestinations: 'Rome, Florence, Venice, Amalfi, Dolomites',
    },
    capabilities: { ...DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES },
  },
  TR: {
    id: 'turkey',
    countryCode: 'TR',
    brandTitle: 'IDEMO Turkey',
    invariantBrandSuffix: 'TURKEY',
    name: {
      en: 'TURKEY',
      sr: 'TURSKA',
      hu: 'TÖRÖKORSZÁG',
      de: 'TÜRKEI',
      es: 'TURQUÍA',
      ru: 'ТУРЦИЯ',
      zh: '土耳其',
    },
    nativeName: 'Türkiye',
    currencyCode: 'TRY',
    currencySymbol: '₺',
    phonePrefix: '+90',
    ianaTimeZone: 'Europe/Istanbul',
    defaultCenter: { lat: 41.0082, lng: 28.9784 },
    bounds: { minLat: 35.8, maxLat: 42.1, minLng: 25.6, maxLng: 44.8 },
    capitalHub: {
      id: 'istanbul',
      name: {
        en: 'Istanbul',
        sr: 'Istanbul',
        hu: 'Isztambul',
        de: 'Istanbul',
        es: 'Estambul',
        ru: 'Стамбул',
        zh: '伊斯坦布尔',
      },
      coords: { lat: 41.0082, lng: 28.9784 },
    },
    wheelImage: '',
    wheelImageAlt: 'Cappadocia volcanic valleys illuminated by sunrise hot-air balloons',
    heroHeadline: {
      en: 'BECAUSE THE BEST OF TURKEY SHOULD BE EASY TO FIND',
      sr: 'ZATO ŠTO NAJBOLJE IZ TURSKE TREBA DA BUDE LAKO PRONAĆI',
      hu: 'MERT TÖRÖKORSZÁG LEGJAVA KÖNNYEN ELÉRHETŐ KELL, HOGY LEGYEN',
      de: 'WEIL DAS BESTE DER TÜRKEI LEICHT ZU FINDEN SEIN SOLLTE',
      es: 'PORQUE LO MEJOR DE TURQUÍA DEBERÍA SER FÁCIL DE ENCONTRAR',
      ru: 'ПОТОМУ ЧТО ЛУЧШЕЕ В ТУРЦИИ ДОЛЖНО БЫТЬ ЛЕГКО НАЙТИ',
      zh: '因为土耳其最美好的一切，本应触手可及',
    },
    serviceAreas: [
      { slug: 'istanbul_bosphorus', nameEn: 'Istanbul & Bosphorus', nameLocal: 'İstanbul & Boğaziçi' },
      { slug: 'cappadocia', nameEn: 'Cappadocia & Central Anatolia', nameLocal: 'Kapadokya & İç Anadolu' },
      { slug: 'aegean_ephesus', nameEn: 'Aegean Coast & Ephesus', nameLocal: 'Ege & Efes' },
      { slug: 'turquoise_coast', nameEn: 'Turquoise Coast & Lycia', nameLocal: 'Turkuaz Kıyı & Likya' },
      { slug: 'southeast_north', nameEn: 'Gaziantep, Mesopotamia & North', nameLocal: 'Gaziantep & Mezopotamya' },
    ],
    partnerMeta: {
      taxIdLabel: 'VKN',
      taxIdDigits: '10',
      sampleDomain: 'anatolia-curated.tr',
      defaultLanguageName: 'Turkish',
      ambulanceNumber: '112',
      partnerHeroFallback: '',
      sampleDestinations: 'Istanbul, Cappadocia, Ephesus, Kaş, Gaziantep',
    },
    capabilities: { ...DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES },
  },
};

const ANON_PUBLIC_LIVE_PROBE_CODES: readonly string[] = ['ES', 'GR', 'IT', 'TR'];

export function buildDynamicCountryConfigFromDbRow(row: Record<string, any>): CountryConfig | null {
  const code = String(row.country_code || row.code || '').trim().toUpperCase();
  const template = EXPANSION_COUNTRY_METADATA[code];
  const slug = String(row.slug || template?.id || code.toLowerCase()).trim().toLowerCase();
  if (!code || !slug) return null;
  const cfgObj = row.config && typeof row.config === 'object' ? row.config : {};
  const nameEn = String(row.name_en || template?.name?.en || code).trim();
  const nameUpper = nameEn.toUpperCase();
  const bounds =
    cfgObj.bounds && typeof cfgObj.bounds === 'object' ? cfgObj.bounds : template?.bounds;
  const derivedCenter =
    cfgObj.defaultCenter &&
    Number.isFinite(Number(cfgObj.defaultCenter.lat)) &&
    Number.isFinite(Number(cfgObj.defaultCenter.lng)) &&
    !(Number(cfgObj.defaultCenter.lat) === 0 && Number(cfgObj.defaultCenter.lng) === 0)
      ? { lat: Number(cfgObj.defaultCenter.lat), lng: Number(cfgObj.defaultCenter.lng) }
      : template?.defaultCenter
        ? template.defaultCenter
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
  const safeWheel =
    rawWheel && !/^(javascript:|data:|vbscript:|file:)/i.test(rawWheel)
      ? rawWheel
      : template?.wheelImage || '';
  const rawHeroHeadline =
    cfgObj.heroHeadline && typeof cfgObj.heroHeadline === 'object' ? cfgObj.heroHeadline : {};
  const defaultHeadlineEn =
    template?.heroHeadline?.en || `BECAUSE THE BEST OF ${nameUpper} SHOULD BE EASY TO FIND`;

  const isTestCountry = Boolean(row.is_test_country) || code === 'ZZ' || slug === 'zedland';
  const capabilities = sanitizeCapabilitiesOverride(
    cfgObj.capabilities,
    template?.capabilities ?? DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES,
    { countryCode: code, isTestCountry }
  );

  return {
    id: slug,
    countryCode: code,
    brandTitle: String(cfgObj.brandTitle || template?.brandTitle || `IDEMO ${nameEn}`),
    invariantBrandSuffix: String(
      cfgObj.invariantBrandSuffix || template?.invariantBrandSuffix || nameUpper
    ),
    name: {
      ...(template?.name || {}),
      en: template?.name?.en || nameUpper,
      ...(cfgObj.localizedNames || {}),
    },
    nativeName: String(row.name_local || template?.nativeName || nameEn),
    currencyCode: String(row.currency_code || cfgObj.currencyCode || template?.currencyCode || 'EUR'),
    currencySymbol: String(
      cfgObj.currencySymbol ||
        template?.currencySymbol ||
        (String(row.currency_code || 'EUR') === 'EUR' ? '€' : String(row.currency_code || ''))
    ),
    phonePrefix: String(row.phone_prefix || cfgObj.phonePrefix || template?.phonePrefix || '+'),
    ianaTimeZone: String(cfgObj.ianaTimeZone || cfgObj.timeZone || template?.ianaTimeZone || 'UTC'),
    defaultCenter: derivedCenter,
    bounds,
    capitalHub: cfgObj.capitalHub || template?.capitalHub,
    isTestCountry,
    publicLaunchStatus: (row.public_launch_status || 'STUDIO_DRAFT') as CountryLaunchStatus,
    allowFranchiseDirectPublishByDefault: Boolean(row.allow_franchise_direct_publish),
    wheelImage: safeWheel,
    wheelImageAlt: String(cfgObj.wheelImageAlt || template?.wheelImageAlt || nameEn),
    heroHeadline: {
      en: String(rawHeroHeadline.en || template?.heroHeadline?.en || defaultHeadlineEn),
      sr: String(rawHeroHeadline.sr || template?.heroHeadline?.sr || defaultHeadlineEn),
      hu: String(rawHeroHeadline.hu || template?.heroHeadline?.hu || defaultHeadlineEn),
      de: String(rawHeroHeadline.de || template?.heroHeadline?.de || defaultHeadlineEn),
      es: String(rawHeroHeadline.es || template?.heroHeadline?.es || defaultHeadlineEn),
      ru: String(rawHeroHeadline.ru || template?.heroHeadline?.ru || defaultHeadlineEn),
      zh: String(rawHeroHeadline.zh || template?.heroHeadline?.zh || defaultHeadlineEn),
    },
    serviceAreas:
      Array.isArray(cfgObj.serviceAreas) && cfgObj.serviceAreas.length > 0
        ? cfgObj.serviceAreas
        : template?.serviceAreas || [],
    partnerMeta: cfgObj.partnerMeta || template?.partnerMeta || {
      taxIdLabel: 'TAX ID',
      taxIdDigits: '9',
      sampleDomain: `example.${code.toLowerCase()}`,
      defaultLanguageName: 'English',
      ambulanceNumber: '112',
      partnerHeroFallback: '',
      sampleDestinations: nameEn,
    },
    capabilities,
    // Gate 4 invariant: dynamic Supabase configuration must never activate or override spotlights
    spotlight: null,
  };
}

function syncVerifiedLiveDynamicCountries(liveDynamic: CountryConfig[]): CountryConfig[] {
  const verifiedCodes = new Set(liveDynamic.map((c) => c.countryCode.toUpperCase()));
  let removedAny = false;
  for (const [code, existing] of Array.from(DYNAMIC_COUNTRY_BY_CODE.entries())) {
    if (existing.publicLaunchStatus === 'LIVE' && !verifiedCodes.has(code.toUpperCase())) {
      DYNAMIC_COUNTRY_BY_CODE.delete(code);
      DYNAMIC_COUNTRY_BY_ID.delete(existing.id.toLowerCase());
      removedAny = true;
    }
  }
  for (const cfg of liveDynamic) {
    registerDynamicCountryConfig(cfg);
  }
  if (removedAny && liveDynamic.length === 0) {
    notifyDynamicCountryRegistryChanged();
  }
  try {
    safeStorage.setItem(LIVE_COUNTRIES_CACHE_KEY, JSON.stringify(liveDynamic));
  } catch {
    // ignore storage quota
  }
  return liveDynamic;
}

export function hydrateCachedLiveDynamicCountries(): CountryConfig[] {
  const loaded: CountryConfig[] = [];
  try {
    const raw = safeStorage.getItem(LIVE_COUNTRIES_CACHE_KEY);
    if (!raw) return loaded;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return loaded;
    for (const item of parsed) {
      const itemCode = String(item?.countryCode || '').toUpperCase();
      if (
        item &&
        item.publicLaunchStatus === 'LIVE' &&
        item.isTestCountry !== true &&
        itemCode !== 'ZZ' &&
        String(item.id || '').toLowerCase() !== 'zedland' &&
        !COUNTRY_BY_CODE[itemCode]
      ) {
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

async function getValidatedAuthSession(supabaseClient: any): Promise<{
  hasValidSession: boolean;
}> {
  if (typeof supabaseClient?.auth?.getSession !== 'function') {
    return { hasValidSession: false };
  }
  try {
    const res = await supabaseClient.auth.getSession();
    if (res?.error) {
      console.warn(
        '[IDEMO] Supabase session retrieval failed; falling back to public LIVE-country discovery:',
        res.error?.message || res.error
      );
      return { hasValidSession: false };
    }
    const session = res?.data?.session;
    if (!session || typeof session.access_token !== 'string' || !session.access_token.trim()) {
      return { hasValidSession: false };
    }
    if (typeof session.expires_at === 'number' && Number.isFinite(session.expires_at)) {
      if (session.expires_at * 1000 <= Date.now()) {
        return { hasValidSession: false };
      }
    }
    return { hasValidSession: true };
  } catch (err) {
    console.warn(
      '[IDEMO] Supabase session retrieval threw; falling back to public LIVE-country discovery:',
      err instanceof Error ? err.message : String(err)
    );
    return { hasValidSession: false };
  }
}

async function resolveVerifiedStudioLiveMetadata(
  supabaseClient: any
): Promise<Map<string, Record<string, any>>> {
  const studioLiveByCode = new Map<string, Record<string, any>>();
  if (typeof supabaseClient?.rpc !== 'function') {
    return studioLiveByCode;
  }
  try {
    const { data, error } = await supabaseClient.rpc('idemo_get_my_studio_country_scope');
    if (error) {
      console.warn(
        '[IDEMO] Studio country scope check failed; using standard public LIVE-country discovery:',
        error?.message || error
      );
      return studioLiveByCode;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data) || data.authenticated !== true) {
      return studioLiveByCode;
    }
    const rawAllowed: unknown[] = Array.isArray(data.allowed_countries)
      ? data.allowed_countries
      : [];
    const hasStudioAuthority =
      data.is_creator === true ||
      data.is_super_admin === true ||
      data.is_designated_successor === true ||
      rawAllowed.length > 0;
    if (!hasStudioAuthority) {
      // Valid Supabase session without Studio/admin authority must use public LIVE discovery only.
      return studioLiveByCode;
    }
    for (const entry of rawAllowed) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const row = entry as Record<string, any>;
      const code = String(row.country_code || row.code || '').trim().toUpperCase();
      if (!code || code === 'ZZ' || COUNTRY_BY_CODE[code]) continue;
      if (row.is_test_country === true) continue;
      if (String(row.public_launch_status || '').trim().toUpperCase() !== 'LIVE') continue;
      studioLiveByCode.set(code, row);
    }
  } catch (err) {
    console.warn(
      '[IDEMO] Studio country scope check threw; using standard public LIVE-country discovery:',
      err instanceof Error ? err.message : String(err)
    );
  }
  return studioLiveByCode;
}

async function resolveAnonLiveCountriesViaAuthoritativeRpc(
  supabaseClient: any,
  cached: CountryConfig[],
  studioLiveMetadataByCode?: Map<string, Record<string, any>>
): Promise<CountryConfig[]> {
  if (typeof supabaseClient?.rpc !== 'function') {
    return cached;
  }

  // Discover any additional non-built-in country codes exposed via anon-readable service_areas
  // (which are RLS-gated server-side by public.idemo_is_country_publicly_live(country_code)).
  const candidateCodes = new Set<string>(ANON_PUBLIC_LIVE_PROBE_CODES);
  if (studioLiveMetadataByCode) {
    for (const code of studioLiveMetadataByCode.keys()) {
      if (code && code !== 'ZZ' && !COUNTRY_BY_CODE[code]) {
        candidateCodes.add(code);
      }
    }
  }
  const serviceAreasByCode = new Map<string, CountryServiceAreaSeed[]>();

  if (typeof supabaseClient.from === 'function') {
    try {
      const { data: saRows, error: saErr } = await supabaseClient
        .from('service_areas')
        .select('country_code, code, name_en, name_sr');
      if (saErr) {
        console.warn(
          '[IDEMO] Public service_areas discovery query failed; continuing with authoritative LIVE RPC checks:',
          saErr?.message || saErr
        );
      } else if (Array.isArray(saRows)) {
        for (const row of saRows) {
          const cc = String(row?.country_code || '').trim().toUpperCase();
          if (!cc || cc === 'ZZ' || COUNTRY_BY_CODE[cc]) continue;
          candidateCodes.add(cc);
          const list = serviceAreasByCode.get(cc) || [];
          const rawCode = String(row?.code || '').trim();
          const slug = rawCode.toLowerCase();
          const rawNameEn = String(row?.name_en || '').trim();
          const rawNameLocal = String(row?.name_sr || '').trim();
          const nameEn = rawNameEn || rawCode || slug;
          const nameLocal = rawNameLocal || rawNameEn || rawCode || slug;
          if (slug && nameEn && !list.some((s) => s.slug === slug)) {
            list.push({ slug, nameEn, nameLocal });
            serviceAreasByCode.set(cc, list);
          }
        }
      }
    } catch (err) {
      console.warn(
        '[IDEMO] Public service_areas discovery query threw; continuing with authoritative LIVE RPC checks:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // Strictly enforce permanent ZZ isolation — never probe or unlock test countries
  candidateCodes.delete('ZZ');

  const codesToProbe = Array.from(candidateCodes).filter((cc) => !COUNTRY_BY_CODE[cc]);
  if (codesToProbe.length === 0) {
    return cached;
  }

  const probeResults = await Promise.all(
    codesToProbe.map(async (code) => {
      try {
        const { data, error } = await supabaseClient.rpc('idemo_is_country_publicly_live', {
          p_country_code: code,
        });
        if (error) {
          console.warn(
            `[IDEMO] LIVE country probe failed for ${code}:`,
            error?.message || error
          );
          return { code, ok: false, isLive: false };
        }
        if (typeof data !== 'boolean') {
          return { code, ok: false, isLive: false };
        }
        return { code, ok: true, isLive: data === true };
      } catch (err) {
        console.warn(
          `[IDEMO] LIVE country probe threw for ${code}:`,
          err instanceof Error ? err.message : String(err)
        );
        return { code, ok: false, isLive: false };
      }
    })
  );

  // If every server probe failed (e.g., offline or transient outage), preserve verified offline cache
  const hadAuthoritativeResponse = probeResults.some((r) => r.ok);
  if (!hadAuthoritativeResponse) {
    return cached;
  }

  const liveDynamic: CountryConfig[] = [];
  for (const res of probeResults) {
    if (!res.ok || !res.isLive) continue;
    if (res.code === 'ZZ' || COUNTRY_BY_CODE[res.code]) continue;
    const liveServiceAreas = serviceAreasByCode.get(res.code);
    const studioRow = studioLiveMetadataByCode?.get(res.code);
    const studioCfg =
      studioRow?.config && typeof studioRow.config === 'object' ? studioRow.config : {};
    const mergedConfig = {
      ...studioCfg,
      ...(liveServiceAreas && liveServiceAreas.length > 0
        ? { serviceAreas: liveServiceAreas }
        : {}),
    };
    const built = buildDynamicCountryConfigFromDbRow({
      ...(studioRow || {}),
      code: res.code,
      public_launch_status: 'LIVE',
      is_test_country: false,
      config: mergedConfig,
    });
    if (built && built.publicLaunchStatus === 'LIVE' && built.isTestCountry !== true) {
      liveDynamic.push(built);
    }
  }

  return syncVerifiedLiveDynamicCountries(liveDynamic);
}

export async function bootstrapLiveCountriesFromSupabase(supabaseClient: any): Promise<CountryConfig[]> {
  // Always hydrate offline cache first so offline visitors keep newly activated countries
  const cached = hydrateCachedLiveDynamicCountries();
  if (!supabaseClient || (typeof supabaseClient.from !== 'function' && typeof supabaseClient.rpc !== 'function')) {
    return cached;
  }

  try {
    // Never query public.countries directly from public/anonymous sessions (Governance 2A.1/2A.3
    // withholds direct table SELECT on public.countries from anon, producing HTTP 401 / 42501).
    // If a valid non-expired authenticated session exists, verify Studio/admin authority
    // server-side via the SECURITY DEFINER RPC `idemo_get_my_studio_country_scope` before
    // enriching LIVE-only metadata. A valid session alone is never treated as Studio authority.
    const { hasValidSession } = await getValidatedAuthSession(supabaseClient);
    const studioLiveMetadataByCode = hasValidSession
      ? await resolveVerifiedStudioLiveMetadata(supabaseClient)
      : undefined;

    return await resolveAnonLiveCountriesViaAuthoritativeRpc(
      supabaseClient,
      cached,
      studioLiveMetadataByCode
    );
  } catch (err) {
    console.warn(
      '[IDEMO] Live country bootstrap failed; preserving verified offline cache:',
      err instanceof Error ? err.message : String(err)
    );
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
  if (clean === 'spain' || clean === 'es' || clean === 'esp' || clean === 'espana' || clean === 'españa' || clean === 'spanija' || clean === 'španija') {
    const dyn = DYNAMIC_COUNTRY_BY_ID.get('spain') || DYNAMIC_COUNTRY_BY_CODE.get('ES');
    if (dyn) return dyn.id;
  }
  if (clean === 'greece' || clean === 'gr' || clean === 'grc' || clean === 'ellada' || clean === 'ελλάδα' || clean === 'grcka' || clean === 'grčka') {
    const dyn = DYNAMIC_COUNTRY_BY_ID.get('greece') || DYNAMIC_COUNTRY_BY_CODE.get('GR');
    if (dyn) return dyn.id;
  }
  if (
    clean === 'turkey' ||
    clean === 'tr' ||
    clean === 'tur' ||
    clean === 'turkiye' ||
    clean === 'türkiye' ||
    clean === 'turska' ||
    clean === 'türkei' ||
    clean === 'turquia' ||
    clean === 'turquía' ||
    clean === 'törökország'
  ) {
    const dyn = DYNAMIC_COUNTRY_BY_ID.get('turkey') || DYNAMIC_COUNTRY_BY_CODE.get('TR');
    if (dyn) return dyn.id;
  }
  if (
    clean === 'italy' ||
    clean === 'it' ||
    clean === 'ita' ||
    clean === 'italia' ||
    clean === 'italija' ||
    clean === 'italien' ||
    clean === 'olaszország' ||
    clean === 'olaszorszag'
  ) {
    const dyn = DYNAMIC_COUNTRY_BY_ID.get('italy') || DYNAMIC_COUNTRY_BY_CODE.get('IT');
    if (dyn) return dyn.id;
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

/**
 * Authoritative capability resolver. Uses strict country lookup and fails closed
 * (all `false`) for unknown, unregistered, or test (`ZZ`) countries — NEVER falls
 * back to Serbia capabilities.
 */
export function getCountryCapabilities(
  countryId?: CountryId | CountryIsoCode | string | null
): CountryCapabilities {
  const cfg = findCountryConfigStrict(countryId);
  if (!cfg || cfg.isTestCountry === true || cfg.countryCode.toUpperCase() === 'ZZ') {
    return { ...DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES };
  }
  return sanitizeCapabilitiesOverride(
    cfg.capabilities,
    DEFAULT_UNCONFIGURED_COUNTRY_CAPABILITIES,
    { countryCode: cfg.countryCode, isTestCountry: Boolean(cfg.isTestCountry) }
  );
}

/**
 * Strict per-country partner metadata lookup (tax label, digits, sample domain).
 * Returns `null` for unknown, unregistered, or test (`ZZ`) countries — NEVER falls
 * back to Serbia's `PIB` metadata.
 */
export function getCountryPartnerMetaStrict(
  countryId?: CountryId | CountryIsoCode | string | null
): CountryPartnerMeta | null {
  const cfg = findCountryConfigStrict(countryId);
  if (!cfg || cfg.isTestCountry === true || cfg.countryCode.toUpperCase() === 'ZZ') {
    return null;
  }
  return cfg.partnerMeta ?? null;
}

/**
 * Strict per-country canonical service-area lookup.
 * Returns an empty array for unknown, unregistered, or test (`ZZ`) countries —
 * NEVER falls back to Serbia's 6 regions.
 */
export function getCountryServiceAreasStrict(
  countryId?: CountryId | CountryIsoCode | string | null
): readonly CountryServiceAreaSeed[] {
  const cfg = findCountryConfigStrict(countryId);
  if (!cfg || cfg.isTestCountry === true || cfg.countryCode.toUpperCase() === 'ZZ') {
    return [];
  }
  return Array.isArray(cfg.serviceAreas) ? cfg.serviceAreas : [];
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
    if (DYNAMIC_COUNTRY_BY_ID.size === 0) {
      hydrateCachedLiveDynamicCountries();
    }
    const saved = safeStorage.getItem(ACTIVE_COUNTRY_STORAGE_KEY);
    const cfg = findCountryConfigStrict(saved);
    if (
      cfg &&
      cfg.publicLaunchStatus === 'LIVE' &&
      cfg.isTestCountry !== true &&
      cfg.countryCode.toUpperCase() !== 'ZZ'
    ) {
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
    if (
      !cfg ||
      cfg.publicLaunchStatus !== 'LIVE' ||
      cfg.isTestCountry === true ||
      cfg.countryCode.toUpperCase() === 'ZZ'
    ) {
      return;
    }
    safeStorage.setItem(ACTIVE_COUNTRY_STORAGE_KEY, cfg.id);
  } catch {
    // ignore storage failures
  }
}
