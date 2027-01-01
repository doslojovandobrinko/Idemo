/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CountryId, findCountryConfigStrict, resolveKnownCountryId } from '../config/countries';

export const SUPPORTED_INTERFACE_LANGS = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;
export type SupportedInterfaceLang = (typeof SUPPORTED_INTERFACE_LANGS)[number];

const SUPPORTED_LANG_SET = new Set<string>(SUPPORTED_INTERFACE_LANGS);

export function normalizeInterfaceLang(raw: string | null | undefined): SupportedInterfaceLang | null {
  if (!raw) return null;
  const cleaned = String(raw).trim().toLowerCase().split(/[-_]/)[0];
  if (SUPPORTED_LANG_SET.has(cleaned)) {
    return cleaned as SupportedInterfaceLang;
  }
  return null;
}

export function resolveCountryIsoCodeStrict(countryId: CountryId | string | null | undefined): string | null {
  const cfg = findCountryConfigStrict(countryId);
  if (cfg) return cfg.countryCode.toUpperCase();
  const cleaned = String(countryId ?? '').trim().toLowerCase();
  if (!cleaned) return null;
  const upcomingId = UPCOMING_COUNTRY_ALIAS_MAP[cleaned];
  return upcomingId ? UPCOMING_COUNTRY_ISO_MAP[upcomingId] : null;
}

export function countryIdToUrlCode(countryId: CountryId | string): string {
  const iso = resolveCountryIsoCodeStrict(countryId);
  return iso ? iso.toLowerCase() : '';
}

export function countryIdToIsoCode(countryId: CountryId | string): string {
  return resolveCountryIsoCodeStrict(countryId) ?? '';
}

export const UPCOMING_COUNTRY_IDS = ['turkey', 'greece', 'italy', 'spain'] as const;
export type UpcomingCountryId = (typeof UPCOMING_COUNTRY_IDS)[number];

const UPCOMING_COUNTRY_ALIAS_MAP: Record<string, UpcomingCountryId> = {
  turkey: 'turkey',
  tr: 'turkey',
  turkiye: 'turkey',
  'türkiye': 'turkey',
  greece: 'greece',
  gr: 'greece',
  el: 'greece',
  italy: 'italy',
  it: 'italy',
  italia: 'italy',
  spain: 'spain',
  es: 'spain',
  espana: 'spain',
  'españa': 'spain',
};

const UPCOMING_COUNTRY_ISO_MAP: Readonly<Record<UpcomingCountryId, string>> = {
  turkey: 'TR',
  greece: 'GR',
  italy: 'IT',
  spain: 'ES',
};

export function parseUpcomingCountryId(raw: string | null | undefined): UpcomingCountryId | null {
  if (!raw) return null;
  const cleaned = String(raw).trim().toLowerCase();
  const liveCfg = findCountryConfigStrict(cleaned);
  if (
    liveCfg &&
    liveCfg.publicLaunchStatus === 'LIVE' &&
    liveCfg.isTestCountry !== true &&
    liveCfg.countryCode.toUpperCase() !== 'ZZ'
  ) {
    return null;
  }
  return UPCOMING_COUNTRY_ALIAS_MAP[cleaned] ?? null;
}

export interface ParsedCampaignDeepLink {
  countryParam: string | null;
  countryId: CountryId | null;
  upcomingCountryId: UpcomingCountryId | null;
  langParam: SupportedInterfaceLang | null;
  collectionParam: string | null;
  recIdParam: string | null;
  screenParam: string | null;
  isPreviewParam: boolean;
  selectorPreviewParam: boolean;
  misReviewParam: boolean;
  /** True when URL opens the Signature Opening Animations Review Space (?opening=review or ?screen=opening-review) */
  openingReviewParam: boolean;
  srcAttribution: string | null;
  proposalInquiryIdParam: string | null;
  /** True ONLY when URL explicitly targets Partner Portal recruitment (?screen=partners&partner_invite=1&country=<LIVE|STUDIO_DRAFT>) */
  partnerInviteParam: boolean;
  /** Resolved eligible LIVE or STUDIO_DRAFT country for Partner Portal invitation (never ZZ, never PLANNED/SUSPENDED) */
  partnerInviteCountryId: CountryId | null;
}

export function resolveEligiblePartnerInviteCountryId(raw: string | null | undefined): CountryId | null {
  if (!raw) return null;
  const cleaned = String(raw).trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (lower === 'zz') return null;

  const cfg = findCountryConfigStrict(cleaned);
  if (cfg) {
    if (cfg.isTestCountry === true || cfg.countryCode.toUpperCase() === 'ZZ') {
      return null;
    }
    const status = String(cfg.publicLaunchStatus || '').toUpperCase();
    if (status !== 'LIVE' && status !== 'STUDIO_DRAFT') {
      return null;
    }
    return cfg.id;
  }

  // Known STUDIO_DRAFT expansion countries are not statically registered in live visitor COUNTRIES,
  // but remain eligible for credential-free pre-launch Partner Portal invitations.
  const upcoming = UPCOMING_COUNTRY_ALIAS_MAP[lower];
  if (upcoming) {
    return upcoming;
  }

  return null;
}

export function parseCampaignDeepLink(search: string): ParsedCampaignDeepLink {
  const qParams = new URLSearchParams(search || '');
  const countryParam = qParams.get('country');
  const langRaw = qParams.get('lang');
  const collectionParam = qParams.get('collection')?.trim() || null;
  const recIdParam =
    (
      qParams.get('rec') ||
      qParams.get('rec_id') ||
      qParams.get('recId') ||
      qParams.get('recommendation') ||
      ''
    ).trim() || null;
  const screenParam = (qParams.get('screen') || qParams.get('route') || '').trim() || null;
  const isPreviewParam =
    qParams.get('preview') === 'true' ||
    qParams.get('showPreview') === 'true' ||
    qParams.get('includeDrafts') === 'true' ||
    qParams.get('includeResearchCandidates') === 'true';
  const selectorRaw = qParams.get('selector_preview');
  const misRaw = qParams.get('mis_review');
  const openingRaw = (qParams.get('opening') || '').trim().toLowerCase();
  const openingReviewParam =
    openingRaw === 'review' || (screenParam || '').trim().toLowerCase() === 'opening-review';
  const partnerInviteRaw = (qParams.get('partner_invite') || '').trim().toLowerCase();
  const isPartnerInviteRequested =
    (screenParam || '').toLowerCase() === 'partners' &&
    (partnerInviteRaw === '1' || partnerInviteRaw === 'true');
  const partnerInviteCountryId = isPartnerInviteRequested
    ? resolveEligiblePartnerInviteCountryId(countryParam)
    : null;
  const partnerInviteParam = Boolean(isPartnerInviteRequested && partnerInviteCountryId);

  // For visitor links (non-partner-invite), STUDIO_DRAFT upcoming countries remain strictly blocked
  const upcomingCountryId = partnerInviteParam ? null : parseUpcomingCountryId(countryParam);

  return {
    countryParam,
    countryId: partnerInviteParam
      ? partnerInviteCountryId
      : upcomingCountryId
        ? null
        : countryParam
          ? resolveKnownCountryId(countryParam)
          : null,
    upcomingCountryId,
    langParam: normalizeInterfaceLang(langRaw),
    collectionParam,
    recIdParam,
    screenParam,
    isPreviewParam,
    selectorPreviewParam: selectorRaw === 'true' || selectorRaw === '1',
    misReviewParam: misRaw === 'true' || misRaw === '1',
    openingReviewParam,
    srcAttribution: qParams.get('src')?.trim() || null,
    proposalInquiryIdParam: (qParams.get('proposal_inquiry_id') || qParams.get('inquiry_id') || '').trim() || null,
    partnerInviteParam,
    partnerInviteCountryId,
  };
}

/**
 * Builds a credential-free Partner Portal recruitment invitation path for a LIVE or STUDIO_DRAFT country.
 * NEVER includes PINs, tokens, or secrets in URL parameters, and returns '' for ZZ/ineligible countries.
 */
export function buildPartnerInvitePath(params: {
  countryId: CountryId | string;
  lang: string;
}): string {
  const eligibleId = resolveEligiblePartnerInviteCountryId(String(params.countryId || ''));
  if (!eligibleId) return '';
  const isoLower = countryIdToUrlCode(eligibleId);
  if (!isoLower || isoLower === 'zz') return '';
  const search = new URLSearchParams();
  search.set('country', isoLower);
  search.set('lang', normalizeInterfaceLang(params.lang) || 'en');
  search.set('screen', 'partners');
  search.set('partner_invite', '1');
  return `/?${search.toString()}`;
}

export function buildCanonicalCollectionPath(params: {
  countryId: CountryId | string;
  lang: string;
  collectionSlugOrId: string;
  includePreview?: boolean;
}): string {
  const search = new URLSearchParams();
  search.set('country', countryIdToUrlCode(params.countryId));
  search.set('lang', normalizeInterfaceLang(params.lang) || 'en');
  search.set('collection', String(params.collectionSlugOrId || '').trim());
  if (params.includePreview) {
    search.set('preview', 'true');
  }
  return `/?${search.toString()}`;
}

export function buildCanonicalCollectionUrl(params: {
  origin: string;
  countryId: CountryId | string;
  lang: string;
  collectionSlugOrId: string;
  includePreview?: boolean;
}): string {
  const cleanOrigin = String(params.origin || '').replace(/\/+$/, '');
  return `${cleanOrigin}${buildCanonicalCollectionPath(params)}`;
}

export function buildCanonicalRecommendationPath(params: {
  countryId: CountryId | string;
  lang: string;
  recId: string;
  includePreview?: boolean;
}): string {
  const search = new URLSearchParams();
  search.set('country', countryIdToUrlCode(params.countryId));
  search.set('lang', normalizeInterfaceLang(params.lang) || 'en');
  search.set('rec', String(params.recId || '').trim());
  if (params.includePreview) {
    search.set('preview', 'true');
  }
  return `/?${search.toString()}`;
}

export function buildCanonicalRecommendationUrl(params: {
  origin: string;
  countryId: CountryId | string;
  lang: string;
  recId: string;
  includePreview?: boolean;
}): string {
  const cleanOrigin = String(params.origin || '').replace(/\/+$/, '');
  return `${cleanOrigin}${buildCanonicalRecommendationPath(params)}`;
}

const URL_RESTORABLE_SCREENS = new Set<string>([
  'country-selector',
  'landing',
  'home',
  'explore',
  'plan',
  'partners',
  'profile',
]);

/**
 * Builds a clean canonical URL for non-detail, non-collection app screens.
 * Strips obsolete recommendation (`rec`), collection (`collection`), attribution,
 * and non-public parameters while preserving active destination country,
 * interface language, preview flag, and restorable screen context.
 */
export function buildCanonicalAppScreenPath(params: {
  screen: string;
  countryId: CountryId | string;
  lang: string;
  includePreview?: boolean;
  currentSearch?: string;
  partnerInvite?: boolean;
}): string {
  const search = new URLSearchParams();
  const cleanScreen = String(params.screen || '').trim().toLowerCase();
  const cleanLang = normalizeInterfaceLang(params.lang) || 'en';

  if (cleanScreen !== 'country-selector') {
    search.set('country', countryIdToUrlCode(params.countryId));
  }
  search.set('lang', cleanLang);
  if (URL_RESTORABLE_SCREENS.has(cleanScreen)) {
    search.set('screen', cleanScreen);
  }
  if (params.includePreview) {
    search.set('preview', 'true');
  }
  if (params.currentSearch) {
    try {
      const existing = new URLSearchParams(params.currentSearch);
      const launch = (existing.get('launch') || '').trim().toLowerCase();
      if (launch === 'landing' || launch === 'home') {
        search.set('launch', launch);
      }
      const partnerInvite = (existing.get('partner_invite') || '').trim().toLowerCase();
      if (cleanScreen === 'partners' && (partnerInvite === '1' || partnerInvite === 'true')) {
        search.set('partner_invite', '1');
      }
    } catch {
      // Ignore malformed search strings
    }
  }
  if (cleanScreen === 'partners' && params.partnerInvite && !search.has('partner_invite')) {
    search.set('partner_invite', '1');
  }
  return `/?${search.toString()}`;
}

