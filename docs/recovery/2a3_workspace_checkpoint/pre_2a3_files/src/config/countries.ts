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

const serbiaWheelImg = '/assets/countries/serbia.jpg';
const montenegroWheelImg = '/assets/countries/montenegro.jpg';
const croatiaWheelImg = '/assets/countries/croatia.jpg';
const hungaryWheelImg = '/assets/countries/hungary.jpg';

export type CountryId = 'serbia' | 'montenegro' | 'croatia' | 'hungary';
export type CountryIsoCode = 'RS' | 'ME' | 'HR' | 'HU';
export type CountryLaunchStatus = 'LIVE' | 'STUDIO_DRAFT' | 'PLANNED';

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
  currencyCode: 'RSD' | 'EUR' | 'HUF';
  currencySymbol: string;
  phonePrefix: string;
  ianaTimeZone: string;
  defaultCenter: { lat: number; lng: number };
  publicLaunchStatus: CountryLaunchStatus;
  allowFranchiseDirectPublishByDefault: boolean;
  wheelImage: string;
  wheelImageAlt: string;
  heroHeadline: Record<string, string>;
  serviceAreas: CountryServiceAreaSeed[];
  partnerMeta: CountryPartnerMeta;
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

export const COUNTRY_BY_ID: Record<CountryId, CountryConfig> = {
  serbia: COUNTRIES[0],
  montenegro: COUNTRIES[1],
  croatia: COUNTRIES[2],
  hungary: COUNTRIES[3],
};

export const COUNTRY_BY_CODE: Record<CountryIsoCode, CountryConfig> = {
  RS: COUNTRIES[0],
  ME: COUNTRIES[1],
  HR: COUNTRIES[2],
  HU: COUNTRIES[3],
};

export function isValidCountryId(value: unknown): value is CountryId {
  return value === 'serbia' || value === 'montenegro' || value === 'croatia' || value === 'hungary';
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
  return null;
}

export function getCountryTimeZoneStrict(countryId?: CountryId | string | null): string | null {
  const known = resolveKnownCountryId(countryId);
  return known ? COUNTRY_BY_ID[known].ianaTimeZone : null;
}

export function normalizeCountryId(raw: unknown): CountryId {
  return resolveKnownCountryId(raw) ?? DEFAULT_COUNTRY_ID;
}

export function getCountryConfig(countryId?: CountryId | string | null): CountryConfig {
  return COUNTRY_BY_ID[normalizeCountryId(countryId)];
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
): InvariantCountryBrandSuffix {
  return INVARIANT_COUNTRY_BRAND_SUFFIX[normalizeCountryId(countryId)];
}

/**
 * Official invariant IDEMO country brand name (e.g. "IDEMO SERBIA").
 * Never translated across any of the 7 interface languages (EN, SR, HU, DE, ES, RU, ZH).
 */
export function getInvariantBrandName(
  countryId?: CountryId | string | null
): InvariantCountryBrandName {
  return INVARIANT_COUNTRY_BRAND_NAME[normalizeCountryId(countryId)];
}

export function getLivePublicCountries(): CountryConfig[] {
  return COUNTRIES.filter((c) => c.publicLaunchStatus === 'LIVE');
}

export function shouldShowPublicCountrySelector(): boolean {
  // Apple Guideline 2.1 guard: only show the public Country Selector once >= 2 countries are LIVE
  return getLivePublicCountries().length >= 2;
}

export function getPersistedCountryId(): CountryId {
  try {
    const saved = safeStorage.getItem(ACTIVE_COUNTRY_STORAGE_KEY);
    if (isValidCountryId(saved)) {
      const cfg = COUNTRY_BY_ID[saved];
      if (cfg.publicLaunchStatus === 'LIVE') {
        return saved;
      }
    }
  } catch {
    // fallback to default
  }
  return DEFAULT_COUNTRY_ID;
}

export function setPersistedCountryId(countryId: CountryId): void {
  try {
    safeStorage.setItem(ACTIVE_COUNTRY_STORAGE_KEY, countryId);
  } catch {
    // ignore storage failures
  }
}
