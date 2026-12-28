/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Configuration-Driven Studio Country-Specific Media Registry
 * Governance Version: 1.2 (Authoritative)
 *
 * Enforces strict country media isolation across IDEMO Studio:
 *   1. Every geographically identifiable photograph strictly matches the active country.
 *   2. Reuses existing Creator-approved IDEMO country-specific assets.
 *   3. Never falls back to another country's photography under any circumstance.
 *   4. Uses neutral, geographically unidentifiable editorial illustrations whenever
 *      country-specific imagery is unavailable or for non-geographical operational cards.
 *   5. Preserves Principle 40 (Human-Only Media Change Authority): neutral illustrations
 *      and workspace visuals are presentation-only and never mark draft media as approved.
 *   6. Configuration-driven: future countries can supply `config.studioMedia` (in Supabase
 *      or preset registry) and automatically inherit strict isolation with zero code edits.
 */

import { getOptimizedImageUrl } from '../utils/assetHelper';

// Existing Creator-approved local country hero / selector assets
import studioHeroSerbia from '../assets/images/studio_hero_serbia_1798225294991.jpg';
import studioHeroSpain from '../assets/images/studio_hero_spain_1798225296936.jpg';
import selectorSerbiaUvac from '../assets/images/selector_serbia_uvac_1797010609626.jpg';
import selectorMontenegroKotor from '../assets/images/selector_montenegro_kotor_1797010610272.jpg';
import selectorCroatiaDubrovnik from '../assets/images/selector_croatia_dubrovnik_clean_1797010636153.jpg';
import selectorHungaryBudapest from '../assets/images/selector_hungary_budapest_1797010613159.jpg';
import selectorItalyColosseum from '../assets/images/selector_italy_colosseum_1798098540351.jpg';
import selectorGreeceSantorini from '../assets/images/selector_greece_santorini_1798098539519.jpg';
import selectorSpainSeville from '../assets/images/selector_spain_seville_1798098538457.jpg';
import selectorTurkeyCappadocia from '../assets/images/selector_turkey_cappadocia_1798098538748.jpg';

// Neutral, geographically unidentifiable editorial illustrations (shared safely across countries)
import neutralHeroPanorama from '../assets/images/studio_neutral_hero_panorama_1798226621337.jpg';
import neutralCardLandscape from '../assets/images/studio_neutral_card_landscape_1798226622178.jpg';
import neutralCardEditorial from '../assets/images/studio_neutral_card_editorial_1798226622272.jpg';
import neutralGuideWorkspace from '../assets/images/studio_guide_workspace_1798225298886.jpg';
import neutralGuideTeamInvite from '../assets/images/studio_guide_team_invite_1798225298669.jpg';
import neutralGuideImportList from '../assets/images/studio_guide_import_list_1798225297030.jpg';
import neutralGuideCompass from '../assets/images/studio_guide_neutral_compass_1798226623753.jpg';

export type StudioMediaSlotKey =
  | 'hero'
  | 'destinations'
  | 'recommendations'
  | 'partners'
  | 'teamAccess'
  | 'editorialReview'
  | 'releases'
  | 'madeInSerbia'
  | 'privateEscapes'
  | 'partnerCoverage'
  | 'operations';

export interface StudioMediaAsset {
  src: string;
  isCountryPhotograph: boolean;
  isNeutralIllustration: boolean;
}

export interface StudioCountryMediaProfile {
  /** Panoramic hero banner for Workspace, Destinations, and Onboarding Step 1 */
  hero?: string;
  /** Operational workspace cards (optional per slot; unset slots fall back to neutral illustrations) */
  destinations?: string;
  recommendations?: string;
  partners?: string;
  editorialReview?: string;
  releases?: string;
  madeInSerbia?: string;
  privateEscapes?: string;
  partnerCoverage?: string;
}

export interface ResolvedStudioCountryMedia {
  countryCode: string;
  hasApprovedCountryMedia: boolean;
  hero: StudioMediaAsset;
  cards: {
    destinations: StudioMediaAsset;
    recommendations: StudioMediaAsset;
    partners: StudioMediaAsset;
    teamAccess: StudioMediaAsset;
    editorialReview: StudioMediaAsset;
    releases: StudioMediaAsset;
    madeInSerbia: StudioMediaAsset;
    privateEscapes: StudioMediaAsset;
    partnerCoverage: StudioMediaAsset;
    operations: StudioMediaAsset;
  };
  neutralFallbacks: {
    hero: string;
    landscapeCard: string;
    editorialCard: string;
    teamCard: string;
    recommendationPreviewPool: readonly string[];
  };
}

/**
 * Neutral, geographically unidentifiable editorial artwork shared safely across
 * countries without approved photography and for non-geographical Studio tools.
 */
export const STUDIO_NEUTRAL_MEDIA = {
  hero: neutralHeroPanorama,
  landscapeCard: neutralCardLandscape,
  editorialCard: neutralCardEditorial,
  teamCard: neutralGuideTeamInvite,
  workspaceJournal: neutralGuideWorkspace,
  importLedger: neutralGuideImportList,
  compassMap: neutralGuideCompass,
  // Distinct neutral illustrations for unapproved draft recommendation card previews (Principle 40)
  recommendationPreviewPool: [
    neutralCardLandscape,
    neutralHeroPanorama,
    neutralCardEditorial,
    neutralGuideWorkspace,
  ] as const,
} as const;

/**
 * Country-identifying path markers used by the cross-country contamination guard.
 * Ensures a photograph belonging to Country A can NEVER render inside Country B's Studio workspace.
 */
const COUNTRY_GEO_MARKERS: Record<string, readonly string[]> = {
  RS: [
    'studio_hero_serbia',
    'selector_serbia',
    '/serbia-curated/',
    '/made-in-serbia/',
    '/countries/serbia',
    'uvac_meanders',
    'golubac_fortress',
    'manasija_monastery',
    'djerdap_gorge',
    'sremski_karlovci',
    'pirot_kilim',
    'sumadija_wine',
    'tara_national_park',
    'belgrade_',
    'zlatibor_',
    'subotica_',
    'ovcar_kablar',
    'kalemegdanska_',
    'sirogojno_',
  ],
  ME: [
    'selector_montenegro',
    '/countries/montenegro',
    '/made-in-montenegro/',
    'montenegro-hero',
    '/me-',
  ],
  HR: [
    'selector_croatia',
    '/countries/croatia',
    '/made-in-croatia/',
    'croatia-hero',
    '/hr-',
  ],
  HU: [
    'selector_hungary',
    '/countries/hungary',
    '/made-in-hungary/',
    'hungary-hero',
    '/hu-',
  ],
  ES: ['studio_hero_spain', 'selector_spain', '/countries/spain', '/made-in-spain/'],
  IT: ['selector_italy', '/countries/italy', '/made-in-italy/'],
  GR: ['selector_greece', '/countries/greece', '/made-in-greece/'],
  TR: ['selector_turkey', '/countries/turkey', '/made-in-turkey/'],
};

/**
 * Returns true if `assetUrl` is geographically identifiable as belonging to a DIFFERENT
 * country than `activeCountryCode`. Neutral illustrations always return false.
 */
export function isAssetForeignToCountry(
  assetUrl: string | undefined | null,
  activeCountryCode: string
): boolean {
  const cleanUrl = String(assetUrl || '').trim().toLowerCase();
  if (!cleanUrl) return false;
  const active = String(activeCountryCode || '').trim().toUpperCase();

  // Canonical private/public country storage path isolation (`countries/<iso>/...`)
  const canonicalCountryPathMatch = cleanUrl.match(/(?:^|\/)countries\/([a-z]{2})\//);
  if (canonicalCountryPathMatch && active) {
    const pathCountryIso = canonicalCountryPathMatch[1].toUpperCase();
    if (pathCountryIso !== active) {
      return true;
    }
  }

  for (const [ownerCode, markers] of Object.entries(COUNTRY_GEO_MARKERS)) {
    if (ownerCode === active) continue;
    for (const marker of markers) {
      if (cleanUrl.includes(marker)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Approved IDEMO country-specific media configuration.
 * Every photograph here is an existing Creator-approved asset belonging strictly
 * to its corresponding country, resolved through IDEMO's canonical asset helper.
 *
 * Future countries without entries automatically receive neutral editorial
 * illustrations everywhere until their own approved photography is configured.
 */
export const STUDIO_COUNTRY_MEDIA_CONFIG: Record<string, StudioCountryMediaProfile> = {
  RS: {
    hero: studioHeroSerbia,
    destinations: selectorSerbiaUvac,
    recommendations: '/src/assets/images/golubac_fortress_danube_1778842880053.webp',
    partners: '/src/assets/images/sremski_karlovci_town_1778841131222.webp',
    editorialReview: '/src/assets/images/manasija_monastery_1778841065960.webp',
    releases: '/src/assets/images/djerdap_gorge_danube_1778842863362.webp',
    madeInSerbia: '/media/made-in-serbia/karlovci_bermet_cellar.jpg',
    privateEscapes: '/src/assets/images/subotica_palic_lake_villa_1778843996440.webp',
    partnerCoverage: '/src/assets/images/sumadija_wine_route_1778845927893.webp',
  },
  ME: {
    hero: selectorMontenegroKotor,
    destinations: '/assets/countries/montenegro/me-durmitor-02.jpg',
    recommendations: '/assets/countries/montenegro/me-boka-01.jpg',
    partners: '/media/made-in-montenegro/crmnica_vranac_cellar.jpg',
    editorialReview: '/assets/countries/montenegro/me-lovcen-02.jpg',
    releases: '/assets/countries/montenegro/me-skadar-04.jpg',
    privateEscapes: '/assets/countries/montenegro/me-budva-01.jpg',
    partnerCoverage: '/assets/countries/montenegro/me-boka-05.jpg',
  },
  HR: {
    hero: selectorCroatiaDubrovnik,
    destinations: '/assets/countries/croatia/hr-istria-05.jpg',
    recommendations: '/assets/countries/croatia/hr-dubrovnik-01.jpg',
    partners: '/media/made-in-croatia/peljesac_dingac_wine.jpg',
    editorialReview: '/assets/countries/croatia/hr-zagreb-02.jpg',
    releases: '/assets/countries/croatia/hr-zadar-01.jpg',
    privateEscapes: '/assets/countries/croatia/hr-kvarner-05.jpg',
    partnerCoverage: '/assets/countries/croatia/hr-istria-03.jpg',
  },
  HU: {
    hero: selectorHungaryBudapest,
    destinations: '/assets/countries/hungary/hu-balaton-01.jpg',
    recommendations: '/assets/countries/hungary/hu-budapest-01.jpg',
    partners: '/media/made-in-hungary/tokaji_aszu_cellar.jpg',
    editorialReview: '/assets/countries/hungary/hu-pecs-01.jpg',
    releases: '/assets/countries/hungary/hu-budapest-02.jpg',
    privateEscapes: '/assets/countries/hungary/hu-balaton-04.jpg',
    partnerCoverage: '/assets/countries/hungary/hu-eger-05.jpg',
  },
  // Onboarding preset countries that already have approved local selector assets
  ES: {
    hero: studioHeroSpain,
    destinations: selectorSpainSeville,
    recommendations: studioHeroSpain,
  },
  IT: {
    hero: selectorItalyColosseum,
    destinations: selectorItalyColosseum,
    recommendations: selectorItalyColosseum,
  },
  GR: {
    hero: selectorGreeceSantorini,
    destinations: selectorGreeceSantorini,
    recommendations: selectorGreeceSantorini,
  },
  TR: {
    hero: selectorTurkeyCappadocia,
    destinations: selectorTurkeyCappadocia,
    recommendations: selectorTurkeyCappadocia,
  },
};

const LOCAL_BUNDLED_STUDIO_ASSETS = new Set<string>([
  studioHeroSerbia,
  studioHeroSpain,
  selectorSerbiaUvac,
  selectorMontenegroKotor,
  selectorCroatiaDubrovnik,
  selectorHungaryBudapest,
  selectorItalyColosseum,
  selectorGreeceSantorini,
  selectorSpainSeville,
  selectorTurkeyCappadocia,
  neutralHeroPanorama,
  neutralCardLandscape,
  neutralCardEditorial,
  neutralGuideWorkspace,
  neutralGuideTeamInvite,
  neutralGuideImportList,
  neutralGuideCompass,
]);

function resolveSafeCountryPhotoOrNeutral(
  rawCandidate: string | undefined | null,
  countryCode: string,
  neutralFallback: string
): StudioMediaAsset {
  const trimmed = String(rawCandidate || '').trim();
  if (!trimmed || isAssetForeignToCountry(trimmed, countryCode)) {
    return {
      src: neutralFallback,
      isCountryPhotograph: false,
      isNeutralIllustration: true,
    };
  }
  const resolved = LOCAL_BUNDLED_STUDIO_ASSETS.has(trimmed)
    ? trimmed
    : getOptimizedImageUrl(trimmed);
  if (!resolved || isAssetForeignToCountry(resolved, countryCode)) {
    return {
      src: neutralFallback,
      isCountryPhotograph: false,
      isNeutralIllustration: true,
    };
  }
  return {
    src: resolved,
    isCountryPhotograph: true,
    isNeutralIllustration: false,
  };
}

/**
 * Extracts optional `config.studioMedia` overrides stored on dynamic Supabase country records
 * so future countries can register approved country-specific media via configuration alone.
 */
function extractDynamicStudioMediaConfig(
  dynamicCountryConfig?: Record<string, any> | null
): StudioCountryMediaProfile | null {
  const media = dynamicCountryConfig?.studioMedia;
  if (!media || typeof media !== 'object') return null;
  const pick = (k: keyof StudioCountryMediaProfile) =>
    typeof media[k] === 'string' && media[k].trim() ? media[k].trim() : undefined;
  return {
    hero: pick('hero'),
    destinations: pick('destinations'),
    recommendations: pick('recommendations'),
    partners: pick('partners'),
    editorialReview: pick('editorialReview'),
    releases: pick('releases'),
    madeInSerbia: pick('madeInSerbia'),
    privateEscapes: pick('privateEscapes'),
    partnerCoverage: pick('partnerCoverage'),
  };
}

/**
 * Resolves the complete, strictly country-isolated Studio media set for `countryCode`.
 * Any unconfigured country or missing slot deterministically receives a premium neutral,
 * geographically unidentifiable editorial illustration — never another country's photo.
 */
export function resolveStudioCountryMedia(
  countryCode: string,
  dynamicCountryConfig?: Record<string, any> | null
): ResolvedStudioCountryMedia {
  const upper = String(countryCode || '').trim().toUpperCase();
  const staticProfile = STUDIO_COUNTRY_MEDIA_CONFIG[upper];
  const dynamicProfile = extractDynamicStudioMediaConfig(dynamicCountryConfig);

  const merged: StudioCountryMediaProfile = {
    ...(staticProfile || {}),
    ...(dynamicProfile || {}),
  };

  const hero = resolveSafeCountryPhotoOrNeutral(
    merged.hero,
    upper,
    STUDIO_NEUTRAL_MEDIA.hero
  );

  const destinations = resolveSafeCountryPhotoOrNeutral(
    merged.destinations,
    upper,
    STUDIO_NEUTRAL_MEDIA.landscapeCard
  );

  const recommendations = resolveSafeCountryPhotoOrNeutral(
    merged.recommendations,
    upper,
    STUDIO_NEUTRAL_MEDIA.landscapeCard
  );

  const partners = resolveSafeCountryPhotoOrNeutral(
    merged.partners,
    upper,
    STUDIO_NEUTRAL_MEDIA.editorialCard
  );

  // Team & Access is an operational role-management workspace (non-geographical)
  const teamAccess: StudioMediaAsset = {
    src: STUDIO_NEUTRAL_MEDIA.editorialCard,
    isCountryPhotograph: false,
    isNeutralIllustration: true,
  };

  const editorialReview = resolveSafeCountryPhotoOrNeutral(
    merged.editorialReview,
    upper,
    STUDIO_NEUTRAL_MEDIA.workspaceJournal
  );

  const releases = resolveSafeCountryPhotoOrNeutral(
    merged.releases,
    upper,
    STUDIO_NEUTRAL_MEDIA.hero
  );

  const madeInSerbia = resolveSafeCountryPhotoOrNeutral(
    merged.madeInSerbia,
    upper,
    STUDIO_NEUTRAL_MEDIA.editorialCard
  );

  const privateEscapes = resolveSafeCountryPhotoOrNeutral(
    merged.privateEscapes,
    upper,
    STUDIO_NEUTRAL_MEDIA.landscapeCard
  );

  const partnerCoverage = resolveSafeCountryPhotoOrNeutral(
    merged.partnerCoverage,
    upper,
    STUDIO_NEUTRAL_MEDIA.compassMap
  );

  // Operations diagnostics is an operational system workspace (non-geographical)
  const operations: StudioMediaAsset = {
    src: STUDIO_NEUTRAL_MEDIA.editorialCard,
    isCountryPhotograph: false,
    isNeutralIllustration: true,
  };

  return {
    countryCode: upper,
    hasApprovedCountryMedia: hero.isCountryPhotograph || destinations.isCountryPhotograph,
    hero,
    cards: {
      destinations,
      recommendations,
      partners,
      teamAccess,
      editorialReview,
      releases,
      madeInSerbia,
      privateEscapes,
      partnerCoverage,
      operations,
    },
    neutralFallbacks: {
      hero: STUDIO_NEUTRAL_MEDIA.hero,
      landscapeCard: STUDIO_NEUTRAL_MEDIA.landscapeCard,
      editorialCard: STUDIO_NEUTRAL_MEDIA.editorialCard,
      teamCard: STUDIO_NEUTRAL_MEDIA.teamCard,
      recommendationPreviewPool: STUDIO_NEUTRAL_MEDIA.recommendationPreviewPool,
    },
  };
}
