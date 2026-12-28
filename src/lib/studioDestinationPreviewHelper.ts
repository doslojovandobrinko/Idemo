/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Studio — Shared Spain (ES) & Greece (GR) Authorized Draft Preview Helper
 *
 * Lightweight, non-UI module shared by StudioDestinationPreview and App.tsx
 * without breaking lazy code-splitting of IdemoStudio / StudioLayout.
 *
 * Governance 1.3 invariants:
 * - Never writes draft recommendations or draft country configs to public caches.
 * - Registered preview CountryConfigs are strictly `publicLaunchStatus: 'STUDIO_DRAFT'`
 *   so `getLivePublicCountries()`, `CountrySelectorScreen`, and `setPersistedCountryId()`
 *   never expose or persist Spain or Greece as live public destinations.
 * - Private `recommendation-media` paths are resolved to short-lived signed URLs
 *   only after authoritative `idemo_user_can_preview_country_editorial` verification.
 */

import { Recommendation } from '../types';
import {
  CountryConfig,
  CountryIsoCode,
  findCountryConfigStrict,
  registerDynamicCountryConfig,
} from '../config/countries';
import { getStudioCardPreviewMedia } from './countryOnboardingSelfService';
import { loadRecommendations } from './recommendationsLoader';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { resolveMediaDisplayUrl } from '../utils/assetHelper';
import spainSelectorOptImg from '../assets/images/selector_opt/selector_spain.webp';
import greeceSelectorOptImg from '../assets/images/selector_opt/selector_greece.webp';
import turkeySelectorOptImg from '../assets/images/selector_opt/selector_turkey.webp';
import italySelectorOptImg from '../assets/images/selector_opt/selector_italy.webp';

export type PreviewFeaturedCode = 'ES' | 'GR' | 'TR' | 'IT';

export interface PreviewDestinationSpec {
  code: PreviewFeaturedCode;
  countryId: 'spain' | 'greece' | 'turkey' | 'italy';
  nameEn: string;
  nativeName: string;
  subtitle: string;
  heroImage: string;
  heroAlt: string;
  regionsLabel: string;
  culturalModules: string[];
}

export const PREVIEW_FEATURED_DESTINATIONS: readonly PreviewDestinationSpec[] = [
  {
    code: 'ES',
    countryId: 'spain',
    nameEn: 'Spain',
    nativeName: 'España',
    subtitle: 'Alhambra, Sobremesa, Rioja Cellars, Basque Coast & Canary Horizons',
    heroImage: spainSelectorOptImg,
    heroAlt: 'Alhambra in Granada bathed in warm Mediterranean evening light',
    regionsLabel:
      'Andalusia · Catalonia · Madrid · Basque Country · Galicia · Balearic & Canary Islands',
    culturalModules: [
      'Spain Decoded (6 briefings)',
      'Insider Discoveries (5)',
      'Cultural Quiz (7 langs)',
      'Social Codes (6 phrases)',
      '12-Month Calendar',
    ],
  },
  {
    code: 'GR',
    countryId: 'greece',
    nameEn: 'Greece',
    nativeName: 'Ελλάδα',
    subtitle: 'Acropolis, Meteora, Cyclades, Peloponnese Estates & Crete Gorges',
    heroImage: greeceSelectorOptImg,
    heroAlt: 'Santorini Caldera terraces overlooking the Aegean Sea at sunset',
    regionsLabel:
      'Athens & Attica · Cyclades · Crete · Peloponnese · Meteora & Epirus · Ionian Islands',
    culturalModules: [
      'Greece Decoded (6 briefings)',
      'Insider Discoveries (5)',
      'Cultural Quiz (7 langs)',
      'Social Codes (6 phrases)',
      '12-Month Calendar',
    ],
  },
  {
    code: 'TR',
    countryId: 'turkey',
    nameEn: 'Turkey',
    nativeName: 'Türkiye',
    subtitle: 'Bosphorus Palaces, Cappadocia Valleys, Ephesus, Turquoise Coast & Gaziantep',
    heroImage: turkeySelectorOptImg,
    heroAlt: 'Cappadocia volcanic valleys and sunrise hot-air balloons over central Anatolia',
    regionsLabel:
      'Istanbul & Bosphorus · Cappadocia · Aegean & Ephesus · Turquoise Coast · Gaziantep & Mesopotamia',
    culturalModules: [
      'Turkey Decoded (6 briefings)',
      'Insider Discoveries (5)',
      'Cultural Quiz (7 langs)',
      'Social Codes (6 phrases)',
      '12-Month Calendar',
    ],
  },
  {
    code: 'IT',
    countryId: 'italy',
    nameEn: 'Italy',
    nativeName: 'Italia',
    subtitle: 'Rome, Florence, Venice, Dolomites, Amalfi Coast, Puglia & Sicily',
    heroImage: italySelectorOptImg,
    heroAlt: 'The Colosseum in Rome bathed in warm Mediterranean golden-hour light',
    regionsLabel:
      'Rome & Lazio · Florence & Tuscany · Venice & Dolomites · Milan & Lakes · Amalfi, Puglia & Sicily',
    culturalModules: [
      'Italy Decoded (6 briefings)',
      'Insider Discoveries (5)',
      'Cultural Quiz (7 langs)',
      'Social Codes (6 phrases)',
      '12-Month Calendar',
    ],
  },
] as const;

export function buildDraftPreviewCountryConfig(code: PreviewFeaturedCode): CountryConfig {
  if (code === 'ES') {
    return {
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
      isTestCountry: false,
      publicLaunchStatus: 'STUDIO_DRAFT',
      allowFranchiseDirectPublishByDefault: false,
      wheelImage: spainSelectorOptImg,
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
        partnerHeroFallback: spainSelectorOptImg,
        sampleDestinations: 'Madrid, Seville, Granada, San Sebastián, Mallorca',
      },
      spotlight: null,
    };
  }

  if (code === 'GR') {
    return {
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
      isTestCountry: false,
      publicLaunchStatus: 'STUDIO_DRAFT',
      allowFranchiseDirectPublishByDefault: false,
      wheelImage: greeceSelectorOptImg,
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
        partnerHeroFallback: greeceSelectorOptImg,
        sampleDestinations: 'Athens, Santorini, Crete, Nafplio, Meteora',
      },
      spotlight: null,
    };
  }

  if (code === 'TR') {
    return {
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
      isTestCountry: false,
      publicLaunchStatus: 'STUDIO_DRAFT',
      allowFranchiseDirectPublishByDefault: false,
      wheelImage: turkeySelectorOptImg,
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
        partnerHeroFallback: turkeySelectorOptImg,
        sampleDestinations: 'Istanbul, Cappadocia, Ephesus, Kaş, Gaziantep',
      },
      spotlight: null,
    };
  }

  return {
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
    isTestCountry: false,
    publicLaunchStatus: 'STUDIO_DRAFT',
    allowFranchiseDirectPublishByDefault: false,
    wheelImage: italySelectorOptImg,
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
      partnerHeroFallback: italySelectorOptImg,
      sampleDestinations: 'Rome, Florence, Venice, Amalfi, Dolomites',
    },
    spotlight: null,
  };
}

export function ensureDraftPreviewCountryRegistered(code: PreviewFeaturedCode): CountryConfig {
  const canonicalId = code === 'ES' ? 'spain' : code === 'GR' ? 'greece' : code === 'TR' ? 'turkey' : 'italy';
  const existingByCanonical = findCountryConfigStrict(canonicalId);
  if (existingByCanonical && existingByCanonical.id === canonicalId && existingByCanonical.countryCode === code) {
    return existingByCanonical;
  }
  const existingByCode = findCountryConfigStrict(code);
  const built = buildDraftPreviewCountryConfig(code);
  const merged: CountryConfig = existingByCode
    ? {
        ...built,
        ...existingByCode,
        id: canonicalId,
        countryCode: code,
        brandTitle: built.brandTitle,
        invariantBrandSuffix: built.invariantBrandSuffix,
        name: { ...built.name, ...(existingByCode.name || {}) },
        heroHeadline: { ...built.heroHeadline, ...(existingByCode.heroHeadline || {}) },
        publicLaunchStatus: existingByCode.publicLaunchStatus || 'STUDIO_DRAFT',
      }
    : built;
  registerDynamicCountryConfig(merged);
  return merged;
}

function isPrivateMediaPath(raw: unknown): boolean {
  const s = String(raw || '').trim();
  return (
    s.startsWith('recommendation-media/') ||
    s.startsWith('/recommendation-media/') ||
    s.startsWith('recommendations/') ||
    s.startsWith('/recommendations/')
  );
}

/**
 * Resolves private Supabase Storage signed read URLs for approved draft recommendations
 * strictly for an authorized in-memory Studio Visitor Preview session.
 */
export async function resolveDraftPreviewRecommendations(
  recs: Recommendation[],
  countryCode: CountryIsoCode
): Promise<{
  resolvedRecs: Recommendation[];
  approvedPhotoCount: number;
}> {
  const targetCc = String(countryCode || '').trim().toUpperCase();
  const scoped = recs.filter(
    (r) => String(r?.countryCode || '').trim().toUpperCase() === targetCc
  );

  let approvedPhotoCount = 0;

  const resolvedRecs = await Promise.all(
    scoped.map(async (rec) => {
      const cardMedia = getStudioCardPreviewMedia(rec as any, targetCc);
      if (cardMedia.isApprovedMedia) {
        approvedPhotoCount += 1;
      }

      let resolvedHero = cardMedia.src;
      if (cardMedia.privateStoragePath) {
        try {
          const signed = await resolveMediaDisplayUrl(cardMedia.privateStoragePath, 3600);
          if (signed) {
            resolvedHero = signed;
          }
        } catch {
          resolvedHero = cardMedia.src;
        }
      }

      let resolvedMediaGallery = rec.mediaGallery;
      if (Array.isArray(rec.mediaGallery) && rec.mediaGallery.length > 0) {
        const mappedMedia = await Promise.all(
          rec.mediaGallery.map(async (entry) => {
            if (!entry) return entry;
            const refToSign = isPrivateMediaPath(entry.storageRef)
              ? entry.storageRef
              : isPrivateMediaPath(entry.publicCdnUrl)
                ? entry.publicCdnUrl!
                : '';
            if (refToSign) {
              try {
                const signed = await resolveMediaDisplayUrl(refToSign, 3600);
                if (signed) {
                  return { ...entry, publicCdnUrl: signed };
                }
              } catch {
                return { ...entry, publicCdnUrl: resolvedHero };
              }
            }
            return entry;
          })
        );
        resolvedMediaGallery = mappedMedia;
      }

      const rawImages = (rec as any).images;
      let resolvedImages: string[] | undefined = Array.isArray(rawImages) ? rawImages : undefined;
      if (Array.isArray(rawImages) && rawImages.length > 0) {
        const mappedImages = await Promise.all(
          rawImages.map(async (item: unknown) => {
            const s = String(item || '').trim();
            if (!s) return '';
            if (isPrivateMediaPath(s)) {
              try {
                return (await resolveMediaDisplayUrl(s, 3600)) || '';
              } catch {
                return '';
              }
            }
            return s;
          })
        );
        const filtered = mappedImages.filter(Boolean);
        resolvedImages = filtered.length > 0 ? filtered : [resolvedHero];
      }

      return {
        ...rec,
        image: resolvedHero,
        ...(resolvedImages ? { images: resolvedImages } : {}),
        mediaGallery: resolvedMediaGallery,
      };
    })
  );

  return { resolvedRecs, approvedPhotoCount };
}

/**
 * Authorizes & loads a draft preview country (`ES` or `GR`) directly via Supabase RLS
 * (`idemo_user_can_preview_country_editorial`) for fast ES ↔ GR switching inside the
 * live Visitor Preview top bar.
 */
export async function loadAuthorizedDraftPreviewCountry(
  code: PreviewFeaturedCode
): Promise<
  | { ok: true; countryId: 'spain' | 'greece' | 'turkey' | 'italy'; recs: Recommendation[]; approvedPhotoCount: number }
  | { ok: false; error: string }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase client unavailable.' };
  }

  try {
    const { data: allowed, error: permError } = await supabase.rpc(
      'idemo_user_can_preview_country_editorial',
      { p_country_code: code }
    );
    if (permError || allowed !== true) {
      return {
        ok: false,
        error: permError?.message || `Not authorized to preview ${code} draft editorial.`,
      };
    }

    ensureDraftPreviewCountryRegistered(code);
    const res = await loadRecommendations({ includeDraftsForCountryCode: code });
    if (!res.isLive || res.error || !Array.isArray(res.data)) {
      return { ok: false, error: res.error || `Failed to load ${code} drafts.` };
    }

    const { resolvedRecs, approvedPhotoCount } = await resolveDraftPreviewRecommendations(
      res.data,
      code
    );
    return {
      ok: true,
      countryId: code === 'ES' ? 'spain' : code === 'GR' ? 'greece' : code === 'TR' ? 'turkey' : 'italy',
      recs: resolvedRecs,
      approvedPhotoCount,
    };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err || `Failed to load ${code} preview.`) };
  }
}
