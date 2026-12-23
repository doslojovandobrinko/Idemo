/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES (GATE 3B)
 * Controlled Taxonomies, Exact BigInt Discount Preview (20%-80% Unrounded),
 * Currency Formatting, and Complete 7-Language Localisation (en, sr, de, es, hu, ru, zh).
 *
 * Server remains authoritative for all validation, pricing, and lifecycle state.
 */

export type SupportedLang = 'en' | 'sr' | 'de' | 'es' | 'hu' | 'ru' | 'zh';

export type PropertyCategory =
  | 'luxury_hotel'
  | 'boutique_hotel'
  | 'spa_wellness'
  | 'thermal_resort'
  | 'mountain_resort'
  | 'coastal_resort';

export type StarClassification =
  | '5_star'
  | '5_star_superior'
  | '4_star_superior'
  | 'boutique_unrated';

export type HospitalityVerificationStatus =
  | 'not_applicable'
  | 'pending_review'
  | 'profile_complete'
  | 'verified'
  | 'suspended';

export type ExperienceCategory =
  | 'thermal_wellness'
  | 'luxury_city_sanctuary'
  | 'mountain_retreat'
  | 'coastal_escape'
  | 'boutique_heritage'
  | 'spa_sanctuary'
  | 'day_spa_escape';

export type BoardBasis =
  | 'room_only'
  | 'breakfast'
  | 'half_board'
  | 'full_board'
  | 'all_inclusive'
  | 'day_pass';

export type AvailabilityPattern = 'selected_dates' | 'weekdays_only' | 'weekends_only';
export type EscapeCurrency = 'EUR' | 'RSD' | 'HUF';
export type PrivateEscapeStatus = 'draft' | 'published' | 'pending_approval' | 'approved' | 'paused' | 'archived';
export type StudioModerationState = 'none' | 'suspended_by_studio' | 'withdrawn_by_studio';
export type DerivedOfferDisplayState =
  | 'draft'
  | 'pending_approval'
  | 'scheduled'
  | 'live'
  | 'paused'
  | 'expired'
  | 'archived';

export interface HospitalityProfileDraft {
  enabled?: boolean;
  property_category: PropertyCategory;
  star_classification?: StarClassification;
  accommodation_categories: string[];
  facilities: string[];
  reservation_phone: string | null;
  reservation_email: string | null;
  official_website: string | null;
  reservation_instructions: string | null;
  property_photo_paths: string[];
}

export interface PublicPrivateEscapeCardPreview {
  offer_id: string;
  public_code: string;
  country_code: string;
  region_code: string;
  experience_category: ExperienceCategory | string;
  discount_percent: number;
  duration_nights: number;
  day_spa_access_duration_minutes: number | null;
  day_spa_access_label: string | null;
  occupancy_adults: number;
  occupancy_children: number;
  board_basis: BoardBasis | string;
  inclusions: string[];
  stay_window_start: string;
  stay_window_end: string;
  availability_pattern: AvailabilityPattern | string;
  publication_end_at?: string;
}

export interface PrivateEscapeOffer {
  id: string;
  public_code: string;
  partner_id: string;
  country_code: string;
  region_code: string;
  experience_category: ExperienceCategory;
  duration_nights: number;
  day_spa_access_duration_minutes: number | null;
  day_spa_access_label: string | null;
  occupancy_adults: number;
  occupancy_children: number;
  board_basis: BoardBasis;
  inclusions: string[];
  stay_window_start: string;
  stay_window_end: string;
  availability_pattern: AvailabilityPattern;
  currency_code: EscapeCurrency;
  regular_price_minor: number;
  preferential_price_minor: number;
  monetary_saving_minor: number;
  discount_percent: number;
  mandatory_charges_summary: string;
  cancellation_conditions: string;
  reference_price_basis: string;
  comparable_conditions_attested: boolean;
  internal_hotel_ref: string;
  status: PrivateEscapeStatus;
  published_at?: string | null;
  publication_start_at: string;
  publication_end_at: string;
  pricing_credibility_verified: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  studio_moderation_state?: StudioModerationState;
  studio_moderated_by?: string | null;
  studio_moderated_at?: string | null;
  studio_moderation_reason?: string | null;
  duplicated_from_offer_id: string | null;
  created_at: string;
  updated_at: string;
  derived_display_state?: DerivedOfferDisplayState;
  public_card_preview?: PublicPrivateEscapeCardPreview;
  /** Optional internal partner/Studio label (never included in public anonymous cards) */
  private_label?: string | null;
}

export interface AdminPrivateEscapeOffer extends PrivateEscapeOffer {
  stage_1_public_preview?: PublicPrivateEscapeCardPreview;
  partners?: {
    id: string;
    name: string;
    public_code: string | null;
    status: string;
    can_publish_private_escapes: boolean;
    country_code: string;
  } | null;
}

export interface CreatePrivateEscapeOfferInput {
  offer_id?: string;
  region_code: string;
  experience_category: ExperienceCategory;
  duration_nights: number;
  day_spa_access_duration_minutes?: number | null;
  day_spa_access_label?: string | null;
  occupancy_adults: number;
  occupancy_children: number;
  board_basis: BoardBasis;
  inclusions: string[];
  stay_window_start: string;
  stay_window_end: string;
  availability_pattern: AvailabilityPattern;
  currency_code: EscapeCurrency;
  regular_price_minor: number;
  preferential_price_minor: number;
  mandatory_charges_summary: string;
  cancellation_conditions: string;
  reference_price_basis: string;
  comparable_conditions_attested: boolean;
  internal_hotel_ref: string;
  publication_start_at: string;
  publication_end_at: string;
  /** Governance 1.2: when true, verified hospitality partner publishes directly without Studio pre-approval */
  publish_immediately?: boolean;
}

export const MAX_HOSPITALITY_PHOTOS = 4;
export const MIN_DISCOUNT_PERCENT = 20;
export const MAX_DISCOUNT_PERCENT = 80;
export const MAX_PRICE_MINOR = 100_000_000_000;

export const PROPERTY_CATEGORIES: readonly PropertyCategory[] = [
  'luxury_hotel',
  'boutique_hotel',
  'spa_wellness',
  'thermal_resort',
  'mountain_resort',
  'coastal_resort',
] as const;

export const STAR_CLASSIFICATIONS: readonly StarClassification[] = [
  '5_star_superior',
  '5_star',
  '4_star_superior',
  'boutique_unrated',
] as const;

export const HOSPITALITY_FACILITIES = [
  'thermal_pool',
  'indoor_pool',
  'outdoor_pool',
  'spa_center',
  'sauna_world',
  'fine_dining',
  'wine_cellar',
  'private_beach',
  'ski_access',
  'adults_only_zone',
  'fitness_studio',
  'restaurant',
  'private_parking',
  'helipad_or_valet',
] as const;

export const EXPERIENCE_CATEGORIES: readonly ExperienceCategory[] = [
  'thermal_wellness',
  'luxury_city_sanctuary',
  'mountain_retreat',
  'coastal_escape',
  'boutique_heritage',
  'spa_sanctuary',
  'day_spa_escape',
] as const;

export const BOARD_BASES: readonly BoardBasis[] = [
  'room_only',
  'breakfast',
  'half_board',
  'full_board',
  'all_inclusive',
  'day_pass',
] as const;

export const INCLUSION_CODES = [
  'unlimited_thermal_spa',
  'thermal_spa_access',
  'private_spa_session',
  'wellness_treatment',
  'breakfast_included',
  'wellness_lunch',
  'gourmet_dinner',
  'late_checkout',
  'early_checkin',
  'room_upgrade',
  'welcome_wine',
  'private_parking',
  'airport_transfer',
  'private_beach_access',
  'ski_pass_privilege',
] as const;

export const AVAILABILITY_PATTERNS: readonly AvailabilityPattern[] = [
  'selected_dates',
  'weekdays_only',
  'weekends_only',
] as const;

export const MACRO_REGIONS_BY_COUNTRY: Record<string, Array<{ code: string; labels: Record<SupportedLang, string> }>> = {
  RS: [
    {
      code: 'rs_northern_serbia',
      labels: {
        en: 'Northern Serbia',
        sr: 'Severna Srbija',
        de: 'Nordserbien',
        es: 'Norte de Serbia',
        hu: 'Észak-Szerbia',
        ru: 'Северная Сербия',
        zh: '塞尔维亚北部',
      },
    },
    {
      code: 'rs_belgrade_region',
      labels: {
        en: 'Belgrade Region',
        sr: 'Beogradski region',
        de: 'Region Belgrad',
        es: 'Región de Belgrado',
        hu: 'Belgrád régió',
        ru: 'Белградский регион',
        zh: '贝尔格莱德地区',
      },
    },
    {
      code: 'rs_western_serbia',
      labels: {
        en: 'Western Serbia',
        sr: 'Zapadna Srbija',
        de: 'Westserbien',
        es: 'Oeste de Serbia',
        hu: 'Nyugat-Szerbia',
        ru: 'Западная Сербия',
        zh: '塞尔维亚西部',
      },
    },
    {
      code: 'rs_central_serbia',
      labels: {
        en: 'Central Serbia',
        sr: 'Centralna Srbija',
        de: 'Zentralserbien',
        es: 'Centro de Serbia',
        hu: 'Közép-Szerbia',
        ru: 'Центральная Сербия',
        zh: '塞尔维亚中部',
      },
    },
    {
      code: 'rs_eastern_serbia',
      labels: {
        en: 'Eastern Serbia',
        sr: 'Istočna Srbija',
        de: 'Ostserbien',
        es: 'Este de Serbia',
        hu: 'Kelet-Szerbia',
        ru: 'Восточная Сербия',
        zh: '塞尔维亚东部',
      },
    },
    {
      code: 'rs_southern_serbia',
      labels: {
        en: 'Southern Serbia',
        sr: 'Južna Srbija',
        de: 'Südserbien',
        es: 'Sur de Serbia',
        hu: 'Dél-Szerbia',
        ru: 'Южная Сербия',
        zh: '塞尔维亚南部',
      },
    },
  ],
  ME: [
    {
      code: 'me_adriatic_coast',
      labels: {
        en: 'Adriatic Coast',
        sr: 'Jadranska obala',
        de: 'Adriaküste',
        es: 'Costa Adriática',
        hu: 'Adriai-partvidék',
        ru: 'Адриатическое побережье',
        zh: '亚得里亚海岸',
      },
    },
    {
      code: 'me_boka_bay',
      labels: {
        en: 'Bay of Kotor Region',
        sr: 'Boka Kotorska',
        de: 'Bucht von Kotor',
        es: 'Bahía de Kotor',
        hu: 'Kotori-öböl',
        ru: 'Бока-Которская бухта',
        zh: '科托尔湾地区',
      },
    },
    {
      code: 'me_northern_mountains',
      labels: {
        en: 'Northern Mountains',
        sr: 'Severne planine',
        de: 'Nördliche Berge',
        es: 'Montañas del Norte',
        hu: 'Északi hegyvidék',
        ru: 'Северные горы',
        zh: '北部山区',
      },
    },
  ],
  HR: [
    {
      code: 'hr_istria_kvarner',
      labels: {
        en: 'Istria & Kvarner',
        sr: 'Istra i Kvarner',
        de: 'Istrien & Kvarner',
        es: 'Istria y Kvarner',
        hu: 'Isztria és Kvarner',
        ru: 'Истрия и Кварнер',
        zh: '伊斯特拉与克瓦内尔',
      },
    },
    {
      code: 'hr_dalmatia_coast',
      labels: {
        en: 'Dalmatian Coast',
        sr: 'Dalmatinska obala',
        de: 'Dalmatinische Küste',
        es: 'Costa Dálmata',
        hu: 'Dalmát partvidék',
        ru: 'Далматинское побережье',
        zh: '达尔马提亚海岸',
      },
    },
    {
      code: 'hr_continental_croatia',
      labels: {
        en: 'Continental Croatia',
        sr: 'Kontinentalna Hrvatska',
        de: 'Kontinentalkroatien',
        es: 'Croacia Continental',
        hu: 'Kontinentális Horvátország',
        ru: 'Континентальная Хорватия',
        zh: '克罗地亚内陆',
      },
    },
  ],
  HU: [
    {
      code: 'hu_budapest_danube',
      labels: {
        en: 'Budapest & Danube Bend',
        sr: 'Budimpešta i Dunav',
        de: 'Budapest & Donauknie',
        es: 'Budapest y Danubio',
        hu: 'Budapest és Dunakanyar',
        ru: 'Будапешт и излучина Дуная',
        zh: '布达佩斯与多瑙河湾',
      },
    },
    {
      code: 'hu_balaton_transdanubia',
      labels: {
        en: 'Lake Balaton & Transdanubia',
        sr: 'Balaton i Zapadna Mađarska',
        de: 'Balaton & Transdanubien',
        es: 'Lago Balatón y Transdanubia',
        hu: 'Balaton és Dunántúl',
        ru: 'Балатон и Задунавье',
        zh: '巴拉顿湖与外多瑙河',
      },
    },
    {
      code: 'hu_northern_thermal',
      labels: {
        en: 'Northern Thermal Region',
        sr: 'Severna termalna regija',
        de: 'Nördliche Thermenregion',
        es: 'Región Termal del Norte',
        hu: 'Észak-Magyarország termálvidék',
        ru: 'Северный термальный регион',
        zh: '北部温泉地区',
      },
    },
  ],
};

export function normalizeSupportedLang(lang?: string): SupportedLang {
  const code = String(lang || 'en').trim().toLowerCase().slice(0, 2);
  if (code === 'sr' || code === 'de' || code === 'es' || code === 'hu' || code === 'ru' || code === 'zh') {
    return code;
  }
  return 'en';
}

export function isStandaloneSpaCategory(cat?: string | null): boolean {
  return cat === 'spa_wellness';
}

export interface ClientDiscountCalculation {
  valid: boolean;
  code:
    | 'OK'
    | 'EMPTY'
    | 'INVALID_PRICE_INPUT'
    | 'PRICE_OUT_OF_BOUNDS'
    | 'PREFERENTIAL_NOT_LOWER'
    | 'DISCOUNT_BELOW_MINIMUM'
    | 'DISCOUNT_ABOVE_MAXIMUM';
  regularPriceMinor: number;
  preferentialPriceMinor: number;
  monetarySavingMinor: number;
  discountPercentFloored: number | null;
  unroundedPercentApprox: number | null;
}

/**
 * Exact BigInt mirror of server-side 20%-80% unrounded discount calculation.
 * Server remains authoritative; this helper powers instant preview & validation feedback.
 */
export function calculatePrivateEscapeDiscountPreview(
  regularPriceMinor: number,
  preferentialPriceMinor: number
): ClientDiscountCalculation {
  if (!Number.isFinite(regularPriceMinor) || !Number.isFinite(preferentialPriceMinor)) {
    return {
      valid: false,
      code: 'EMPTY',
      regularPriceMinor: 0,
      preferentialPriceMinor: 0,
      monetarySavingMinor: 0,
      discountPercentFloored: null,
      unroundedPercentApprox: null,
    };
  }
  if (!Number.isSafeInteger(regularPriceMinor) || !Number.isSafeInteger(preferentialPriceMinor)) {
    return {
      valid: false,
      code: 'INVALID_PRICE_INPUT',
      regularPriceMinor,
      preferentialPriceMinor,
      monetarySavingMinor: 0,
      discountPercentFloored: null,
      unroundedPercentApprox: null,
    };
  }
  if (
    regularPriceMinor <= 0 ||
    regularPriceMinor > MAX_PRICE_MINOR ||
    preferentialPriceMinor <= 0 ||
    preferentialPriceMinor > MAX_PRICE_MINOR
  ) {
    return {
      valid: false,
      code: 'PRICE_OUT_OF_BOUNDS',
      regularPriceMinor,
      preferentialPriceMinor,
      monetarySavingMinor: 0,
      discountPercentFloored: null,
      unroundedPercentApprox: null,
    };
  }
  if (preferentialPriceMinor >= regularPriceMinor) {
    return {
      valid: false,
      code: 'PREFERENTIAL_NOT_LOWER',
      regularPriceMinor,
      preferentialPriceMinor,
      monetarySavingMinor: 0,
      discountPercentFloored: null,
      unroundedPercentApprox: 0,
    };
  }

  const reg = BigInt(regularPriceMinor);
  const pref = BigInt(preferentialPriceMinor);
  const saving = reg - pref;
  const floored = Number((saving * 100n) / reg);
  const approx = Number((saving * 10000n) / reg) / 100;

  if (saving * 5n < reg) {
    return {
      valid: false,
      code: 'DISCOUNT_BELOW_MINIMUM',
      regularPriceMinor,
      preferentialPriceMinor,
      monetarySavingMinor: Number(saving),
      discountPercentFloored: floored,
      unroundedPercentApprox: approx,
    };
  }
  if (saving * 5n > reg * 4n) {
    return {
      valid: false,
      code: 'DISCOUNT_ABOVE_MAXIMUM',
      regularPriceMinor,
      preferentialPriceMinor,
      monetarySavingMinor: Number(saving),
      discountPercentFloored: floored,
      unroundedPercentApprox: approx,
    };
  }

  return {
    valid: true,
    code: 'OK',
    regularPriceMinor,
    preferentialPriceMinor,
    monetarySavingMinor: Number(saving),
    discountPercentFloored: floored,
    unroundedPercentApprox: approx,
  };
}

export function parseMajorAmountToMinor(input: string): number {
  const cleaned = String(input || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(',', '.');
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) return NaN;
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const minor = Number(wholePart) * 100 + Number(paddedFrac);
  return Number.isSafeInteger(minor) ? minor : NaN;
}

export function formatMinorToMajorInput(minor: number): string {
  if (!Number.isFinite(minor) || minor <= 0) return '';
  const whole = Math.floor(minor / 100);
  const frac = minor % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, '0')}`;
}

export function formatMinorCurrency(minor: number, currency: EscapeCurrency | string, lang: SupportedLang = 'en'): string {
  const major = minor / 100;
  const localeMap: Record<SupportedLang, string> = {
    en: 'en-IE',
    sr: 'sr-Latn-RS',
    de: 'de-DE',
    es: 'es-ES',
    hu: 'hu-HU',
    ru: 'ru-RU',
    zh: 'zh-CN',
  };
  const showDecimals = minor % 100 !== 0;
  try {
    return new Intl.NumberFormat(localeMap[lang] || 'en-IE', {
      style: 'currency',
      currency: currency === 'RSD' || currency === 'HUF' ? currency : 'EUR',
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    }).format(major);
  } catch {
    return `${major.toFixed(showDecimals ? 2 : 0)} ${currency}`;
  }
}

export function formatDateRangeCompact(startIso: string, endIso: string, lang: SupportedLang = 'en'): string {
  const localeMap: Record<SupportedLang, string> = {
    en: 'en-GB',
    sr: 'sr-Latn-RS',
    de: 'de-DE',
    es: 'es-ES',
    hu: 'hu-HU',
    ru: 'ru-RU',
    zh: 'zh-CN',
  };
  const s = Date.parse(`${startIso}T00:00:00Z`);
  const e = Date.parse(`${endIso}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return `${startIso} – ${endIso}`;
  try {
    const fmt = new Intl.DateTimeFormat(localeMap[lang] || 'en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
    return `${fmt.format(new Date(s))} – ${fmt.format(new Date(e))}`;
  } catch {
    return `${startIso} – ${endIso}`;
  }
}

export function getMacroRegionLabel(countryCode: string, regionCode: string, lang: SupportedLang): string {
  const list = MACRO_REGIONS_BY_COUNTRY[String(countryCode || 'RS').toUpperCase()] || MACRO_REGIONS_BY_COUNTRY.RS;
  const found = list.find((r) => r.code === regionCode);
  if (found) return found.labels[lang] || found.labels.en;
  for (const regions of Object.values(MACRO_REGIONS_BY_COUNTRY)) {
    const match = regions.find((r) => r.code === regionCode);
    if (match) return match.labels[lang] || match.labels.en;
  }
  return regionCode.replace(/^[a-z]{2}_/, '').replace(/_/g, ' ');
}

export function getDefaultMacroRegionForCountry(countryCode: string): string {
  const list = MACRO_REGIONS_BY_COUNTRY[String(countryCode || 'RS').toUpperCase()] || MACRO_REGIONS_BY_COUNTRY.RS;
  return list[0]?.code || 'rs_northern_serbia';
}

export function getDefaultCurrencyForCountry(countryCode: string): EscapeCurrency {
  const cc = String(countryCode || 'RS').toUpperCase();
  if (cc === 'HU') return 'HUF';
  return 'EUR';
}

export function createEmptyHospitalityProfileDraft(fallbackEmail?: string | null, fallbackPhone?: string | null, fallbackWebsite?: string | null): HospitalityProfileDraft {
  return {
    enabled: false,
    property_category: 'boutique_hotel',
    star_classification: 'boutique_unrated',
    accommodation_categories: [],
    facilities: [],
    reservation_phone: fallbackPhone || null,
    reservation_email: fallbackEmail || null,
    official_website: fallbackWebsite && /^https:\/\//i.test(fallbackWebsite) ? fallbackWebsite : null,
    reservation_instructions: null,
    property_photo_paths: [],
  };
}

export interface PrivateEscapesUiCopy {
  // Taxonomies
  propertyCategories: Record<PropertyCategory, string>;
  starClassifications: Record<StarClassification, string>;
  facilities: Record<string, string>;
  experienceCategories: Record<ExperienceCategory, string>;
  experienceTitles: Record<ExperienceCategory, string>;
  boardBases: Record<BoardBasis, string>;
  inclusions: Record<string, string>;
  availabilityPatterns: Record<AvailabilityPattern, string>;
  statuses: Record<DerivedOfferDisplayState, string>;
  verificationStatuses: Record<HospitalityVerificationStatus, string>;

  // Hospitality Passport (Partner Portal)
  passportSectionTitle: string;
  passportSectionSubtitle: string;
  passportEnableToggle: string;
  passportEnableHint: string;
  passportStandaloneSpaNotice: string;
  passportDraftVsApprovedNote: string;
  passportPropertyCategoryLabel: string;
  passportClassificationLabel: string;
  passportAccommodationLabel: string;
  passportAccommodationPlaceholder: string;
  passportFacilitiesLabel: string;
  passportReservationPhoneLabel: string;
  passportReservationEmailLabel: string;
  passportWebsiteLabel: string;
  passportInstructionsLabel: string;
  passportInstructionsPlaceholder: string;
  passportPhotosLabel: string;
  passportPhotosHint: string;
  passportUploadPhotoBtn: string;
  passportRemovePhotoBtn: string;
  passportApprovedSummaryTitle: string;
  passportSaveProfileBtn: string;
  passportProfileCompleteBadge: string;
  passportSuspendedNotice: string;

  // Partner Atelier (Private Escapes Overview)
  atelierTitle: string;
  atelierSubtitle: string;
  atelierNotEligibleNotice: string;
  atelierNeedsHospitalityVerification: string;
  atelierEmptyNotice: string;
  createOfferBtn: string;
  editOfferBtn: string;
  previewBtn: string;
  submitForApprovalBtn: string;
  republishOfferBtn: string;
  duplicateBtn: string;
  pauseBtn: string;
  resumeBtn: string;
  closeBtn: string;
  closeConfirmTitle: string;
  closeConfirmBody: string;
  closeConfirmAction: string;
  cancelBtn: string;
  saveDraftBtn: string;
  saveAndSubmitBtn: string;
  refreshBtn: string;
  studioSuspendedBadge: string;
  studioWithdrawnBadge: string;
  studioSuspendedPartnerNotice: string;
  studioWithdrawnPartnerNotice: string;
  studioLiftSuspensionBtn: string;
  studioAuditedBadge: string;
  studioDirectPublishedBadge: string;

  // Offer Form
  formNewTitle: string;
  formEditTitle: string;
  formDuplicateBanner: string;
  formPrefillNote: string;
  stepBasicsTitle: string;
  stepPricingTitle: string;
  stepConditionsTitle: string;
  experienceTypeLabel: string;
  regionLabel: string;
  stayDurationLabel: string;
  daySpaOptionLabel: string;
  nightsUnit: (n: number) => string;
  daySpaMinutesLabel: string;
  daySpaLabelInput: string;
  daySpaLabelPlaceholder: string;
  adultsLabel: string;
  childrenLabel: string;
  boardBasisLabel: string;
  inclusionsLabel: string;
  stayWindowLabel: string;
  availabilityPatternLabel: string;
  publicationWindowLabel: string;
  currencyLabel: string;
  regularPriceLabel: string;
  preferentialPriceLabel: string;
  calculatedSummaryTitle: string;
  calculatedSavingLabel: string;
  calculatedDiscountLabel: string;
  serverAuthoritativeNote: string;
  discountRuleHint: string;
  discountTooLowError: string;
  discountTooHighError: string;
  discountNotLowerError: string;
  mandatoryChargesLabel: string;
  mandatoryChargesPlaceholder: string;
  cancellationLabel: string;
  cancellationPlaceholder: string;
  referenceBasisLabel: string;
  referenceBasisPlaceholder: string;
  internalRefLabel: string;
  internalRefPlaceholder: string;
  comparableAttestationLabel: string;
  duplicateConfirmCheckbox: string;

  // Anonymous Visitor Card Preview
  visitorPreviewTitle: string;
  visitorPreviewSubtitle: string;
  privateSavingLine: (percent: number) => string;
  durationOccupancyLine: (nights: number, adults: number, children: number, daySpaLabel: string | null) => string;
  identityRevealedCaption: string;
  illustrativeArtworkDisclaimer: string;
  illustrativeImageShort: string;
  viewOfferDetailsBtn: string;
  hideOfferDetailsBtn: string;
  requestPrivateOfferCta: string;
  noPublicPricesBadge: string;

  // Studio Review UI
  studioTabTitle: string;
  studioHeading: string;
  studioSubtitle: string;
  studioEligibilityHeading: string;
  studioEligibilityDesc: string;
  studioOfferQueueHeading: string;
  studioFilterAll: string;
  studioFilterPending: string;
  studioFilterLive: string;
  studioFilterPaused: string;
  studioConfidentialPricingTitle: string;
  studioRegularPrice: string;
  studioPreferentialPrice: string;
  studioMonetarySaving: string;
  studioDisplayedDiscount: string;
  studioReferenceSubstantiation: string;
  studioInternalRef: string;
  studioMandatoryCharges: string;
  studioCancellation: string;
  studioCheckPricingCredibility: string;
  studioCheckAnonymity: string;
  studioReviewNoteLabel: string;
  studioApproveBtn: string;
  studioReturnBtn: string;
  studioPauseBtn: string;
  studioWithdrawBtn: string;
  studioHospitalitySectionTitle: string;
  studioApproveHospitalityBtn: string;
  studioSuspendHospitalityBtn: string;
  studioNoOffers: string;
}

const EN_COPY: PrivateEscapesUiCopy = {
  propertyCategories: {
    luxury_hotel: 'Luxury Hotel',
    boutique_hotel: 'Boutique Hotel',
    spa_wellness: 'Standalone Day Spa & Wellness Centre',
    thermal_resort: 'Thermal Resort',
    mountain_resort: 'Mountain Resort',
    coastal_resort: 'Coastal Resort',
  },
  starClassifications: {
    '5_star_superior': '5-Star Superior',
    '5_star': '5-Star Official',
    '4_star_superior': '4-Star Superior',
    boutique_unrated: 'Boutique / Unrated',
  },
  facilities: {
    thermal_pool: 'Thermal pool',
    indoor_pool: 'Indoor pool',
    outdoor_pool: 'Outdoor pool',
    spa_center: 'Spa centre',
    sauna_world: 'Sauna world',
    fine_dining: 'Fine dining',
    wine_cellar: 'Wine cellar',
    private_beach: 'Private beach',
    ski_access: 'Ski access',
    adults_only_zone: 'Adults-only quiet zone',
    fitness_studio: 'Fitness studio',
    restaurant: 'Restaurant',
    private_parking: 'Private parking',
    helipad_or_valet: 'Valet / private arrival',
  },
  experienceCategories: {
    thermal_wellness: 'Thermal Wellness Escape',
    luxury_city_sanctuary: 'Luxury City Sanctuary',
    mountain_retreat: 'Mountain Retreat',
    coastal_escape: 'Coastal Escape',
    boutique_heritage: 'Boutique Heritage Stay',
    spa_sanctuary: 'Spa Sanctuary Stay',
    day_spa_escape: 'Private Day Spa Escape',
  },
  experienceTitles: {
    thermal_wellness: 'Thermal Wellness Escape',
    luxury_city_sanctuary: 'A Luxury City Sanctuary',
    mountain_retreat: 'A Private Mountain Retreat',
    coastal_escape: 'A Discreet Coastal Escape',
    boutique_heritage: 'A Boutique Heritage Stay',
    spa_sanctuary: 'Romantic Spa Retreat',
    day_spa_escape: 'Private Wellness Day',
  },
  boardBases: {
    room_only: 'Room only',
    breakfast: 'Breakfast included',
    half_board: 'Half board',
    full_board: 'Full board',
    all_inclusive: 'All inclusive',
    day_pass: 'Day spa pass',
  },
  inclusions: {
    unlimited_thermal_spa: 'Unlimited thermal spa access',
    thermal_spa_access: 'Thermal spa access',
    private_spa_session: 'Private spa suite session',
    wellness_treatment: 'Signature wellness treatment',
    breakfast_included: 'Artisan breakfast included',
    wellness_lunch: 'Wellness lunch included',
    gourmet_dinner: 'Chef tasting dinner',
    late_checkout: 'Late check-out',
    early_checkin: 'Early check-in',
    room_upgrade: 'Complimentary suite upgrade',
    welcome_wine: 'Local welcome wine',
    private_parking: 'Complimentary private parking',
    airport_transfer: 'Private transfer included',
    private_beach_access: 'Private beach loungers',
    ski_pass_privilege: 'Ski pass privilege',
  },
  availabilityPatterns: {
    selected_dates: 'Selected dates within window',
    weekdays_only: 'Weekdays only (Mon–Fri)',
    weekends_only: 'Weekends only (Fri–Sun)',
  },
  statuses: {
    draft: 'Draft',
    pending_approval: 'Pending review',
    scheduled: 'Published · Scheduled',
    live: 'Live',
    paused: 'Paused',
    expired: 'Window ended',
    archived: 'Withdrawn',
  },
  verificationStatuses: {
    not_applicable: 'Not enabled',
    pending_review: 'Incomplete — save to validate',
    profile_complete: 'Profile complete ✓',
    verified: 'Profile complete ✓',
    suspended: 'Suspended by Studio',
  },

  passportSectionTitle: 'Hospitality Profile (Private Escapes)',
  passportSectionSubtitle: 'Only for luxury hotels, boutique stays, resorts, and standalone premium day spas.',
  passportEnableToggle: 'This organisation is a hospitality property or day spa',
  passportEnableHint: 'Complete your hospitality details once. Your profile is validated automatically on save — no second Studio approval required.',
  passportStandaloneSpaNotice: 'Standalone day spa selected — hotel star ratings and room categories are not required.',
  passportDraftVsApprovedNote: 'Your Hospitality Profile is validated and saved directly. Details remain private and are disclosed to travellers only after you respond positively to an inquiry.',
  passportPropertyCategoryLabel: 'Property category',
  passportClassificationLabel: 'Applicable official classification',
  passportAccommodationLabel: 'Accommodation categories (comma-separated)',
  passportAccommodationPlaceholder: 'e.g. Thermal Suite, Junior Suite, Vineyard Villa',
  passportFacilitiesLabel: 'Facilities & wellness amenities',
  passportReservationPhoneLabel: 'Reservation desk phone',
  passportReservationEmailLabel: 'Reservation desk email',
  passportWebsiteLabel: 'Official website (https://)',
  passportInstructionsLabel: 'Direct reservation instructions (revealed after mutual confirmation)',
  passportInstructionsPlaceholder: 'e.g. Call or email our reservations desk with your IDEMO private reference to finalise booking directly.',
  passportPhotosLabel: 'Private property photographs (max 4)',
  passportPhotosHint: 'Never shown publicly. Revealed privately only after you positively respond to a traveller inquiry.',
  passportUploadPhotoBtn: 'Upload property photo',
  passportRemovePhotoBtn: 'Remove',
  passportApprovedSummaryTitle: 'Profile complete ✓ — Active hospitality profile',
  passportSaveProfileBtn: 'Save Hospitality Profile',
  passportProfileCompleteBadge: 'Profile complete ✓',
  passportSuspendedNotice: 'Your Hospitality Profile has been suspended by IDEMO Studio. Profile updates and Private Escapes publication are paused until Studio lifts the suspension.',

  atelierTitle: 'Private Escapes',
  atelierSubtitle: 'Discreet percentage-led offers published directly by authorised hospitality properties. Zero commission.',
  atelierNotEligibleNotice: 'Private Escapes access is granted selectively by IDEMO Studio to invited hospitality properties.',
  atelierNeedsHospitalityVerification: 'Complete and save your Hospitality Profile above before publishing Private Escapes.',
  atelierEmptyNotice: 'No Private Escapes created yet. Prepare and publish your first discreet offer in under two minutes.',
  createOfferBtn: 'Create offer',
  editOfferBtn: 'Edit',
  previewBtn: 'Preview',
  submitForApprovalBtn: 'Publish Offer',
  republishOfferBtn: 'Save & Republish Offer',
  duplicateBtn: 'Duplicate',
  pauseBtn: 'Pause',
  resumeBtn: 'Resume',
  closeBtn: 'Withdraw',
  closeConfirmTitle: 'Withdraw this Private Escape?',
  closeConfirmBody: 'Withdrawn offers are permanently archived and cannot be reopened. Existing traveller inquiries keep their original confirmed terms. You can duplicate this offer later into a fresh draft.',
  closeConfirmAction: 'Confirm withdrawal',
  cancelBtn: 'Cancel',
  saveDraftBtn: 'Save draft',
  saveAndSubmitBtn: 'Publish Offer',
  refreshBtn: 'Refresh',
  studioSuspendedBadge: 'Suspended by IDEMO Studio',
  studioWithdrawnBadge: 'Withdrawn by IDEMO Studio',
  studioSuspendedPartnerNotice: 'This offer has been suspended by IDEMO Studio and cannot be edited, resumed, or republished until Studio lifts the suspension.',
  studioWithdrawnPartnerNotice: 'This offer has been permanently withdrawn by IDEMO Studio.',
  studioLiftSuspensionBtn: 'Lift Studio suspension',
  studioAuditedBadge: 'Retrospective audit recorded',
  studioDirectPublishedBadge: 'Published directly by verified property',

  formNewTitle: 'New Private Escape',
  formEditTitle: 'Edit Private Escape',
  formDuplicateBanner: 'Duplicated draft — previous publication and inquiry history cleared. Confirm dates, prices, comparable conditions, and availability before publishing.',
  formPrefillNote: 'Defaults prefilled from your verified Hospitality Passport.',
  stepBasicsTitle: '1. Experience & dates',
  stepPricingTitle: '2. Private pricing (never shown publicly)',
  stepConditionsTitle: '3. Conditions & reference',
  experienceTypeLabel: 'Experience category',
  regionLabel: 'Broad region (public)',
  stayDurationLabel: 'Duration',
  daySpaOptionLabel: 'Day spa escape (0 nights)',
  nightsUnit: (n) => (n === 1 ? '1 night' : `${n} nights`),
  daySpaMinutesLabel: 'Spa access duration (minutes)',
  daySpaLabelInput: 'Day spa access description',
  daySpaLabelPlaceholder: 'e.g. Full-day thermal sanctuary access',
  adultsLabel: 'Adults',
  childrenLabel: 'Children',
  boardBasisLabel: 'Board / access basis',
  inclusionsLabel: 'Included services (up to 6)',
  stayWindowLabel: 'Applicable stay / visit dates',
  availabilityPatternLabel: 'Availability pattern',
  publicationWindowLabel: 'Offer visibility window',
  currencyLabel: 'Currency',
  regularPriceLabel: 'Regular comparable package price',
  preferentialPriceLabel: 'Preferential IDEMO package price',
  calculatedSummaryTitle: 'Automatic private saving calculation',
  calculatedSavingLabel: 'Monetary saving',
  calculatedDiscountLabel: 'Displayed private saving',
  serverAuthoritativeNote: 'Rounded down to the nearest whole percentage. Server calculation is authoritative.',
  discountRuleHint: 'Actual unrounded saving must be between 20% and 80% inclusive.',
  discountTooLowError: 'Actual unrounded saving is below the 20% minimum.',
  discountTooHighError: 'Actual unrounded saving exceeds the 80% maximum.',
  discountNotLowerError: 'Preferential price must be strictly lower than the regular price.',
  mandatoryChargesLabel: 'Mandatory local taxes / charges (shown privately upon response)',
  mandatoryChargesPlaceholder: 'e.g. Local tourist tax €1.50 per adult per night payable at reception.',
  cancellationLabel: 'Cancellation conditions',
  cancellationPlaceholder: 'e.g. Free cancellation or date change up to 48 hours before arrival.',
  referenceBasisLabel: 'Reference price substantiation (IDEMO Studio audit only)',
  referenceBasisPlaceholder: 'e.g. Official hotel website flexible direct rate for identical suite, dates, and board basis.',
  internalRefLabel: 'Confidential reservation reference (revealed only after mutual confirmation)',
  internalRefPlaceholder: 'e.g. IDEMO-THERMAL-40',
  comparableAttestationLabel: 'I confirm the regular price reflects identical dates, room/spa category, occupancy, board, and cancellation conditions, and our property is authorised to offer this preferential rate.',
  duplicateConfirmCheckbox: 'I have reviewed and confirmed updated dates, prices, comparable conditions, and current availability for this duplicated offer.',

  visitorPreviewTitle: 'Anonymous Visitor Card Preview',
  visitorPreviewSubtitle: 'Exact public presentation — no hotel identity, exact address, property photos, or actual prices.',
  privateSavingLine: (percent) => `${percent}% private saving`,
  durationOccupancyLine: (nights, adults, children, daySpaLabel) => {
    const guests = children > 0 ? `${adults} adults, ${children} children` : adults === 2 ? 'for two' : adults === 1 ? 'for one' : `for ${adults}`;
    if (nights === 0) return `${daySpaLabel || 'Day spa escape'} · ${guests}`;
    return `${nights === 1 ? 'One night' : nights === 2 ? 'Two nights' : `${nights} nights`} ${guests}`;
  },
  identityRevealedCaption: 'Property identity and preferential price revealed upon positive hotel response.',
  illustrativeArtworkDisclaimer: 'Illustrative editorial artwork only. Actual property photographs are revealed privately after the hotel responds.',
  illustrativeImageShort: 'Illustrative image',
  viewOfferDetailsBtn: 'Offer details',
  hideOfferDetailsBtn: 'Hide details',
  requestPrivateOfferCta: 'Request private offer',
  noPublicPricesBadge: 'Prices hidden publicly',

  studioTabTitle: 'Private Escapes',
  studioHeading: 'Private Escapes Oversight',
  studioSubtitle: 'Verify hospitality venues once, manage partner permissions, audit published offers retrospectively, and suspend or withdraw offers when required.',
  studioEligibilityHeading: 'Property Eligibility',
  studioEligibilityDesc: 'Explicitly grant or revoke direct Private Escapes publishing permission per verified hospitality partner.',
  studioOfferQueueHeading: 'Published & Audited Offers',
  studioFilterAll: 'All',
  studioFilterPending: 'Unaudited live',
  studioFilterLive: 'Live',
  studioFilterPaused: 'Paused / Suspended',
  studioConfidentialPricingTitle: 'Confidential Pricing Comparison',
  studioRegularPrice: 'Regular price',
  studioPreferentialPrice: 'Preferential price',
  studioMonetarySaving: 'Private saving',
  studioDisplayedDiscount: 'Public saving %',
  studioReferenceSubstantiation: 'Reference price substantiation',
  studioInternalRef: 'Confidential redemption reference',
  studioMandatoryCharges: 'Mandatory charges',
  studioCancellation: 'Cancellation policy',
  studioCheckPricingCredibility: 'Retrospective pricing credibility verified (genuine comparable rate, 20%–80% unrounded)',
  studioCheckAnonymity: 'Anonymous public card verified (zero hotel identity, exact address, photos, or prices)',
  studioReviewNoteLabel: 'Studio audit / moderation note (required when returning or moderating)',
  studioApproveBtn: 'Record retrospective audit',
  studioReturnBtn: 'Return to draft',
  studioPauseBtn: 'Suspend offer (Studio lock)',
  studioWithdrawBtn: 'Withdraw offer (Studio lock)',
  studioHospitalitySectionTitle: 'Hospitality Passport Verification',
  studioApproveHospitalityBtn: 'Verify & Publish Hospitality Passport',
  studioSuspendHospitalityBtn: 'Suspend Hospitality Passport',
  studioNoOffers: 'No Private Escapes offers in this country yet.',
};

const SR_COPY: PrivateEscapesUiCopy = {
  propertyCategories: {
    luxury_hotel: 'Luksuzni hotel',
    boutique_hotel: 'Butik hotel',
    spa_wellness: 'Samostalni dnevni spa i velnes centar',
    thermal_resort: 'Termalni rizort',
    mountain_resort: 'Planinski rizort',
    coastal_resort: 'Primorski rizort',
  },
  starClassifications: {
    '5_star_superior': '5 zvezdica Superior',
    '5_star': '5 zvezdica (zvanična kategorizacija)',
    '4_star_superior': '4 zvezdice Superior',
    boutique_unrated: 'Butik / bez kategorizacije zvezdicama',
  },
  facilities: {
    thermal_pool: 'Termalni bazen',
    indoor_pool: 'Zatvoreni bazen',
    outdoor_pool: 'Otvoreni bazen',
    spa_center: 'Spa centar',
    sauna_world: 'Svet sauna',
    fine_dining: 'Fina gastronomija',
    wine_cellar: 'Vinski podrum',
    private_beach: 'Privatna plaža',
    ski_access: 'Pristup ski stazi',
    adults_only_zone: 'Mirna zona samo za odrasle',
    fitness_studio: 'Fitnes studio',
    restaurant: 'Restoran',
    private_parking: 'Privatni parking',
    helipad_or_valet: 'Valet / privatan dolazak',
  },
  experienceCategories: {
    thermal_wellness: 'Termalni velnes beg',
    luxury_city_sanctuary: 'Luksuzno gradsko utočište',
    mountain_retreat: 'Planinski odmor',
    coastal_escape: 'Primorski beg',
    boutique_heritage: 'Butik boravak sa nasleđem',
    spa_sanctuary: 'Spa utočište',
    day_spa_escape: 'Privatni dnevni spa boravak',
  },
  experienceTitles: {
    thermal_wellness: 'Termalni velnes beg',
    luxury_city_sanctuary: 'Luksuzno gradsko utočište',
    mountain_retreat: 'Privatni planinski odmor',
    coastal_escape: 'Diskretni primorski beg',
    boutique_heritage: 'Butik boravak u duhu nasleđa',
    spa_sanctuary: 'Romantični spa predah',
    day_spa_escape: 'Privatni velnes dan',
  },
  boardBases: {
    room_only: 'Samo noćenje',
    breakfast: 'Noćenje sa doručkom',
    half_board: 'Polupansion',
    full_board: 'Pun pansion',
    all_inclusive: 'All inclusive',
    day_pass: 'Dnevna spa propusnica',
  },
  inclusions: {
    unlimited_thermal_spa: 'Neograničen pristup termalnom spa centru',
    thermal_spa_access: 'Pristup termalnom spa centru',
    private_spa_session: 'Privatni spa termin',
    wellness_treatment: 'Velnes tretman',
    breakfast_included: 'Doručak uključen',
    wellness_lunch: 'Velnes ručak uključen',
    gourmet_dinner: 'Degustaciona večera',
    late_checkout: 'Kasna odjava',
    early_checkin: 'Rana prijava',
    room_upgrade: 'Besplatna nadogradnja smeštaja',
    welcome_wine: 'Lokalno vino dobrodošlice',
    private_parking: 'Besplatan privatni parking',
    airport_transfer: 'Privatni transfer uključen',
    private_beach_access: 'Privatna plaža i ležaljke',
    ski_pass_privilege: 'Ski-pas pogodnost',
  },
  availabilityPatterns: {
    selected_dates: 'Odabrani datumi u periodu',
    weekdays_only: 'Samo radnim danima (pon–pet)',
    weekends_only: 'Samo vikendom (pet–ned)',
  },
  statuses: {
    draft: 'Nacrt',
    pending_approval: 'Na proveri',
    scheduled: 'Objavljeno · Zakazano',
    live: 'Aktivno',
    paused: 'Pauzirano',
    expired: 'Period istekao',
    archived: 'Povučeno',
  },
  verificationStatuses: {
    not_applicable: 'Nije uključeno',
    pending_review: 'Nepotpuno — sačuvajte radi provere',
    profile_complete: 'Profil kompletiran ✓',
    verified: 'Profil kompletiran ✓',
    suspended: 'Suspendovano od Studija',
  },

  passportSectionTitle: 'Ugostiteljski profil (Privatni begovi)',
  passportSectionSubtitle: 'Samo za luksuzne hotele, butik smeštaje, rizorte i samostalne premijum dnevne spa centre.',
  passportEnableToggle: 'Ova organizacija je hotel, rizort ili dnevni spa centar',
  passportEnableHint: 'Popunite ugostiteljske podatke. Profil se automatski proverava pri čuvanju — nije potrebno dodatno odobrenje Studija.',
  passportStandaloneSpaNotice: 'Izabran je samostalni dnevni spa — hotelske zvezdice i tipovi soba nisu potrebni.',
  passportDraftVsApprovedNote: 'Vaš ugostiteljski profil se odmah proverava i čuva. Podaci ostaju privatni i otkrivaju se putniku tek nakon vašeg pozitivnog odgovora na upit.',
  passportPropertyCategoryLabel: 'Kategorija objekta',
  passportClassificationLabel: 'Zvanična kategorizacija',
  passportAccommodationLabel: 'Kategorije smeštaja (odvojene zarezom)',
  passportAccommodationPlaceholder: 'npr. Termalni apartman, Junior apartman, Vila',
  passportFacilitiesLabel: 'Sadržaji i velnes pogodnosti',
  passportReservationPhoneLabel: 'Telefon službe rezervacija',
  passportReservationEmailLabel: 'Email službe rezervacija',
  passportWebsiteLabel: 'Zvanični veb-sajt (https://)',
  passportInstructionsLabel: 'Uputstvo za direktnu rezervaciju (otkriva se nakon obostrane potvrde)',
  passportInstructionsPlaceholder: 'npr. Pozovite ili pišite našoj službi rezervacija uz IDEMO referencu radi direktne potvrde boravka.',
  passportPhotosLabel: 'Privatne fotografije objekta (maks. 4)',
  passportPhotosHint: 'Nikada nisu javno vidljive. Otkrivaju se privatno tek kada pozitivno odgovorite na upit gosta.',
  passportUploadPhotoBtn: 'Dodaj fotografiju objekta',
  passportRemovePhotoBtn: 'Ukloni',
  passportApprovedSummaryTitle: 'Profil kompletiran ✓ — Aktivan ugostiteljski profil',
  passportSaveProfileBtn: 'Sačuvaj ugostiteljski profil',
  passportProfileCompleteBadge: 'Profil kompletiran ✓',
  passportSuspendedNotice: 'IDEMO Studio je suspendovao vaš ugostiteljski profil. Izmene i objava ponuda su pauzirane dok Studio ne ukine suspenziju.',

  atelierTitle: 'Privatni begovi',
  atelierSubtitle: 'Diskretne ponude koje ovlašćeni ugostiteljski objekti objavljuju direktno. Bez provizije.',
  atelierNotEligibleNotice: 'Pristup Privatnim begovima odobrava IDEMO Studio odabranim hotelima i spa centrima.',
  atelierNeedsHospitalityVerification: 'Popunite i sačuvajte Ugostiteljski profil iznad pre objave Privatnih begova.',
  atelierEmptyNotice: 'Još nemate kreiranih Privatnih begova. Pripremite i objavite prvu diskretnu ponudu za manje od dva minuta.',
  createOfferBtn: 'Nova ponuda',
  editOfferBtn: 'Izmeni',
  previewBtn: 'Pregled',
  submitForApprovalBtn: 'Objavi ponudu',
  republishOfferBtn: 'Sačuvaj i ponovo objavi',
  duplicateBtn: 'Dupliraj',
  pauseBtn: 'Pauziraj',
  resumeBtn: 'Nastavi',
  closeBtn: 'Povuci',
  closeConfirmTitle: 'Povući ovaj Privatni beg?',
  closeConfirmBody: 'Povučena ponuda se trajno arhivira i ne može se ponovo otvoriti. Postojeći upiti putnika zadržavaju prvobitne uslove. Ponudu možete kasnije duplirati u novi nacrt.',
  closeConfirmAction: 'Potvrdi povlačenje',
  cancelBtn: 'Otkaži',
  saveDraftBtn: 'Sačuvaj nacrt',
  saveAndSubmitBtn: 'Objavi ponudu',
  refreshBtn: 'Osveži',
  studioSuspendedBadge: 'Suspendovano od strane IDEMO Studija',
  studioWithdrawnBadge: 'Povučeno od strane IDEMO Studija',
  studioSuspendedPartnerNotice: 'IDEMO Studio je suspendovao ovu ponudu. Ne možete je menjati, nastaviti niti ponovo objaviti dok Studio ne ukine suspenziju.',
  studioWithdrawnPartnerNotice: 'IDEMO Studio je trajno povukao ovu ponudu.',
  studioLiftSuspensionBtn: 'Ukini Studio suspenziju',
  studioAuditedBadge: 'Naknadna revizija evidentirana',
  studioDirectPublishedBadge: 'Direktno objavio verifikovani objekat',

  formNewTitle: 'Novi Privatni beg',
  formEditTitle: 'Izmena Privatnog bega',
  formDuplicateBanner: 'Duplirani nacrt — prethodna objava i istorija upita su uklonjeni. Potvrdite datume, cene, uporedive uslove i raspoloživost pre objave.',
  formPrefillNote: 'Osnovna polja su popunjena iz vašeg verifikovanog Ugostiteljskog pasoša.',
  stepBasicsTitle: '1. Doživljaj i datumi',
  stepPricingTitle: '2. Privatne cene (nikada se ne prikazuju javno)',
  stepConditionsTitle: '3. Uslovi i referenca',
  experienceTypeLabel: 'Kategorija doživljaja',
  regionLabel: 'Šira regija (javno)',
  stayDurationLabel: 'Trajanje',
  daySpaOptionLabel: 'Dnevni spa beg (0 noći)',
  nightsUnit: (n) => (n === 1 ? '1 noć' : n >= 2 && n <= 4 ? `${n} noći` : `${n} noći`),
  daySpaMinutesLabel: 'Trajanje spa pristupa (minuti)',
  daySpaLabelInput: 'Opis dnevnog spa pristupa',
  daySpaLabelPlaceholder: 'npr. Celodnevni pristup termalnoj spa zoni',
  adultsLabel: 'Odrasli',
  childrenLabel: 'Deca',
  boardBasisLabel: 'Usluga / pansion',
  inclusionsLabel: 'Uključene usluge (do 6)',
  stayWindowLabel: 'Važeći datumi boravka / posete',
  availabilityPatternLabel: 'Raspored raspoloživosti',
  publicationWindowLabel: 'Period vidljivosti ponude',
  currencyLabel: 'Valuta',
  regularPriceLabel: 'Redovna uporediva cena paketa',
  preferentialPriceLabel: 'Povlašćena IDEMO cena paketa',
  calculatedSummaryTitle: 'Automatski obračun privatne uštede',
  calculatedSavingLabel: 'Novčana ušteda',
  calculatedDiscountLabel: 'Prikazana privatna ušteda',
  serverAuthoritativeNote: 'Zaokruženo naniže na ceo procenat. Serverski obračun je merodavan.',
  discountRuleHint: 'Stvarna nezaokružena ušteda mora biti između 20% i 80% zaključno.',
  discountTooLowError: 'Stvarna nezaokružena ušteda je ispod minimuma od 20%.',
  discountTooHighError: 'Stvarna nezaokružena ušteda prelazi maksimum od 80%.',
  discountNotLowerError: 'Povlašćena cena mora biti strogo niža od redovne cene.',
  mandatoryChargesLabel: 'Obavezne takse i doplate (prikazuju se privatno nakon odgovora)',
  mandatoryChargesPlaceholder: 'npr. Boravišna taksa 1,50 € po osobi dnevno plaća se na recepciji.',
  cancellationLabel: 'Uslovi otkazivanja',
  cancellationPlaceholder: 'npr. Besplatno otkazivanje ili promena termina do 48 sati pre dolaska.',
  referenceBasisLabel: 'Osnov redovne cene (samo za proveru IDEMO Studija)',
  referenceBasisPlaceholder: 'npr. Zvanična direktna fleksibilna cena na sajtu hotela za isti apartman, datume i polupansion.',
  internalRefLabel: 'Poverljiva referenca rezervacije (otkriva se tek nakon obostrane potvrde)',
  internalRefPlaceholder: 'npr. IDEMO-TERMAL-40',
  comparableAttestationLabel: 'Potvrđujem da redovna cena odgovara istim datumima, kategoriji smeštaja/spa usluge, broju gostiju, pansionu i uslovima otkazivanja, i da naš objekat ima pravo da ponudi ovu povlašćenu cenu.',
  duplicateConfirmCheckbox: 'Proverio/la sam i potvrđujem ažurirane datume, cene, uporedive uslove i trenutnu raspoloživost ove duplirane ponude.',

  visitorPreviewTitle: 'Pregled anonimne kartice za putnike',
  visitorPreviewSubtitle: 'Tačan javni prikaz — bez identiteta hotela, tačne adrese, fotografija objekta i stvarnih cena.',
  privateSavingLine: (percent) => `${percent}% privatne uštede`,
  durationOccupancyLine: (nights, adults, children, daySpaLabel) => {
    const guests = children > 0 ? `${adults} odraslih, ${children} dece` : adults === 2 ? 'za dvoje' : adults === 1 ? 'za jednu osobu' : `za ${adults} gostiju`;
    if (nights === 0) return `${daySpaLabel || 'Dnevni spa boravak'} · ${guests}`;
    return `${nights === 1 ? 'Jedna noć' : nights === 2 ? 'Dve noći' : `${nights} noći`} ${guests}`;
  },
  identityRevealedCaption: 'Identitet objekta i povlašćena cena otkrivaju se nakon pozitivnog odgovora hotela.',
  illustrativeArtworkDisclaimer: 'Ilustrativna urednička grafika. Stvarne fotografije objekta otkrivaju se privatno nakon odgovora hotela.',
  illustrativeImageShort: 'Ilustrativni prikaz',
  viewOfferDetailsBtn: 'Detalji ponude',
  hideOfferDetailsBtn: 'Sakrij detalje',
  requestPrivateOfferCta: 'Zatraži privatnu ponudu',
  noPublicPricesBadge: 'Cene nisu javne',

  studioTabTitle: 'Privatni begovi',
  studioHeading: 'Nadzor Privatnih begova',
  studioSubtitle: 'Jednokratna verifikacija objekata, upravljanje ovlašćenjima partnera, naknadna revizija cena i suspenzija/povlačenje po potrebi.',
  studioEligibilityHeading: 'Ovlašćeni objekti',
  studioEligibilityDesc: 'Eksplicitno odobrite ili povucite pravo direktne objave Privatnih begova po verifikovanom partneru.',
  studioOfferQueueHeading: 'Objavljene ponude i revizija',
  studioFilterAll: 'Sve',
  studioFilterPending: 'Nerevidirane aktivne',
  studioFilterLive: 'Aktivne',
  studioFilterPaused: 'Pauzirane / Suspendovane',
  studioConfidentialPricingTitle: 'Poverljivo poređenje cena',
  studioRegularPrice: 'Redovna cena',
  studioPreferentialPrice: 'Povlašćena cena',
  studioMonetarySaving: 'Privatna ušteda',
  studioDisplayedDiscount: 'Javni procenat uštede',
  studioReferenceSubstantiation: 'Osnov redovne cene',
  studioInternalRef: 'Poverljiva referenca',
  studioMandatoryCharges: 'Obavezne doplate',
  studioCancellation: 'Uslovi otkazivanja',
  studioCheckPricingCredibility: 'Naknadna provera verodostojnosti cene potvrđena (nezaokruženo 20%–80%)',
  studioCheckAnonymity: 'Anonimnost javne kartice potvrđena (bez identiteta, adrese, fotografija i cena)',
  studioReviewNoteLabel: 'Napomena Studija (revizija ili moderacija)',
  studioApproveBtn: 'Evidentiraj naknadnu reviziju',
  studioReturnBtn: 'Vrati u nacrt',
  studioPauseBtn: 'Suspenduj ponudu (Studio blokada)',
  studioWithdrawBtn: 'Povuci ponudu (Studio blokada)',
  studioHospitalitySectionTitle: 'Verifikacija ugostiteljskog pasoša',
  studioApproveHospitalityBtn: 'Verifikuj i objavi ugostiteljski pasoš',
  studioSuspendHospitalityBtn: 'Suspenduj ugostiteljski pasoš',
  studioNoOffers: 'Još nema ponuda Privatnih begova u ovoj zemlji.',
};

function makeLocalizedOverlay(overrides: Partial<PrivateEscapesUiCopy>): PrivateEscapesUiCopy {
  return { ...EN_COPY, ...overrides };
}

const DE_COPY: PrivateEscapesUiCopy = makeLocalizedOverlay({
  propertyCategories: {
    luxury_hotel: 'Luxushotel',
    boutique_hotel: 'Boutique-Hotel',
    spa_wellness: 'Eigenständiges Day-Spa & Wellnesszentrum',
    thermal_resort: 'Thermalresort',
    mountain_resort: 'Bergresort',
    coastal_resort: 'Küstenresort',
  },
  experienceTitles: {
    thermal_wellness: 'Eine Thermal-Wellness-Auszeit',
    luxury_city_sanctuary: 'Ein luxuriöses Stadthotel',
    mountain_retreat: 'Ein privater Bergrückzugsort',
    coastal_escape: 'Eine diskrete Küstenauszeit',
    boutique_heritage: 'Ein Boutique-Heritage-Aufenthalt',
    spa_sanctuary: 'Ein ruhiges Spa-Refugium',
    day_spa_escape: 'Eine private Day-Spa-Auszeit',
  },
  boardBases: {
    room_only: 'Nur Übernachtung',
    breakfast: 'Mit Frühstück',
    half_board: 'Halbpension',
    full_board: 'Vollpension',
    all_inclusive: 'All Inclusive',
    day_pass: 'Tages-Spa-Zugang',
  },
  statuses: {
    draft: 'Entwurf',
    pending_approval: 'Prüfung durch Studio',
    scheduled: 'Genehmigt · Geplant',
    live: 'Aktiv',
    paused: 'Pausiert',
    expired: 'Zeitraum beendet',
    archived: 'Geschlossen',
  },
  verificationStatuses: {
    not_applicable: 'Nicht aktiviert',
    pending_review: 'Unvollständig — bitte speichern',
    profile_complete: 'Profil vollständig ✓',
    verified: 'Profil vollständig ✓',
    suspended: 'Durch Studio ausgesetzt',
  },
  passportSectionTitle: 'Gastgeber-Profil (Private Escapes)',
  passportEnableToggle: 'Dieser Betrieb ist ein Hotel, Resort oder Day-Spa',
  passportSaveProfileBtn: 'Gastgeber-Profil speichern',
  passportProfileCompleteBadge: 'Profil vollständig ✓',
  passportSuspendedNotice: 'Ihr Gastgeber-Profil wurde von IDEMO Studio ausgesetzt. Aktualisierungen und Veröffentlichungen sind bis zur Aufhebung pausiert.',
  atelierNeedsHospitalityVerification: 'Vervollständigen und speichern Sie oben Ihr Gastgeber-Profil, bevor Sie Private Escapes veröffentlichen.',
  atelierTitle: 'Private Escapes',
  atelierSubtitle: 'Diskrete prozentbasierte Angebote für ausgewählte Termine. Keine Provision.',
  createOfferBtn: 'Angebot erstellen',
  editOfferBtn: 'Bearbeiten',
  previewBtn: 'Vorschau',
  submitForApprovalBtn: 'Angebot veröffentlichen',
  republishOfferBtn: 'Speichern & neu veröffentlichen',
  duplicateBtn: 'Duplizieren',
  pauseBtn: 'Pausieren',
  resumeBtn: 'Fortsetzen',
  closeBtn: 'Zurückziehen',
  cancelBtn: 'Abbrechen',
  saveDraftBtn: 'Entwurf speichern',
  saveAndSubmitBtn: 'Angebot veröffentlichen',
  privateSavingLine: (p) => `${p}% privater Vorteil`,
  identityRevealedCaption: 'Hausname und Vorzugspreis werden nach positiver Antwort des Hotels offengelegt.',
  illustrativeArtworkDisclaimer: 'Symbolische redaktionelle Illustration. Echte Hausfotos werden privat nach Antwort des Hotels gezeigt.',
  illustrativeImageShort: 'Symbolbild',
  viewOfferDetailsBtn: 'Angebotsdetails',
  hideOfferDetailsBtn: 'Details ausblenden',
  requestPrivateOfferCta: 'Privates Angebot anfragen',
  studioApproveBtn: 'Nachträgliche Prüfung erfassen',
  studioReturnBtn: 'In Entwurf zurücksetzen',
});

const ES_COPY: PrivateEscapesUiCopy = makeLocalizedOverlay({
  propertyCategories: {
    luxury_hotel: 'Hotel de lujo',
    boutique_hotel: 'Hotel boutique',
    spa_wellness: 'Spa de día independiente',
    thermal_resort: 'Resort termal',
    mountain_resort: 'Resort de montaña',
    coastal_resort: 'Resort costero',
  },
  experienceTitles: {
    thermal_wellness: 'Una escapada termal de bienestar',
    luxury_city_sanctuary: 'Un refugio urbano de lujo',
    mountain_retreat: 'Un retiro privado de montaña',
    coastal_escape: 'Una escapada costera discreta',
    boutique_heritage: 'Una estancia boutique con historia',
    spa_sanctuary: 'Un santuario spa tranquilo',
    day_spa_escape: 'Una escapada privada de spa de día',
  },
  boardBases: {
    room_only: 'Solo alojamiento',
    breakfast: 'Desayuno incluido',
    half_board: 'Media pensión',
    full_board: 'Pensión completa',
    all_inclusive: 'Todo incluido',
    day_pass: 'Pase spa de día',
  },
  statuses: {
    draft: 'Borrador',
    pending_approval: 'En revisión',
    scheduled: 'Aprobada · Programada',
    live: 'Activa',
    paused: 'Pausada',
    expired: 'Finalizada',
    archived: 'Cerrada',
  },
  verificationStatuses: {
    not_applicable: 'No activado',
    pending_review: 'Incompleto — guardar para validar',
    profile_complete: 'Perfil completo ✓',
    verified: 'Perfil completo ✓',
    suspended: 'Suspendido por Studio',
  },
  passportSectionTitle: 'Perfil de Hospitalidad (Escapadas Privadas)',
  passportEnableToggle: 'Esta organización es un hotel, resort o spa de día',
  passportSaveProfileBtn: 'Guardar Perfil de Hospitalidad',
  passportProfileCompleteBadge: 'Perfil completo ✓',
  passportSuspendedNotice: 'Su Perfil de Hospitalidad ha sido suspendido por IDEMO Studio. Las actualizaciones y publicaciones permanecen pausadas.',
  atelierNeedsHospitalityVerification: 'Complete y guarde su Perfil de Hospitalidad arriba antes de publicar Escapadas Privadas.',
  atelierTitle: 'Escapadas Privadas',
  atelierSubtitle: 'Ofertas discretas con ahorro porcentual para fechas seleccionadas. Sin comisiones.',
  createOfferBtn: 'Crear oferta',
  editOfferBtn: 'Editar',
  previewBtn: 'Vista previa',
  submitForApprovalBtn: 'Publicar oferta',
  republishOfferBtn: 'Guardar y republicar oferta',
  duplicateBtn: 'Duplicar',
  pauseBtn: 'Pausar',
  resumeBtn: 'Reanudar',
  closeBtn: 'Retirar',
  cancelBtn: 'Cancelar',
  saveDraftBtn: 'Guardar borrador',
  saveAndSubmitBtn: 'Publicar oferta',
  privateSavingLine: (p) => `${p}% de ahorro privado`,
  identityRevealedCaption: 'La identidad del alojamiento y el precio preferente se revelan tras la respuesta positiva del hotel.',
  illustrativeArtworkDisclaimer: 'Ilustración editorial de referencia. Las fotografías reales del establecimiento se muestran en privado tras la respuesta.',
  illustrativeImageShort: 'Imagen ilustrativa',
  viewOfferDetailsBtn: 'Detalles de la oferta',
  hideOfferDetailsBtn: 'Ocultar detalles',
  requestPrivateOfferCta: 'Solicitar oferta privada',
  studioApproveBtn: 'Registrar auditoría retrospectiva',
  studioReturnBtn: 'Devolver a borrador',
});

const HU_COPY: PrivateEscapesUiCopy = makeLocalizedOverlay({
  propertyCategories: {
    luxury_hotel: 'Luxusszálloda',
    boutique_hotel: 'Boutique hotel',
    spa_wellness: 'Önálló nappali spa és wellness központ',
    thermal_resort: 'Termál üdülőhely',
    mountain_resort: 'Hegyvidéki üdülőhely',
    coastal_resort: 'Tengerparti üdülőhely',
  },
  experienceTitles: {
    thermal_wellness: 'Termál wellness kikapcsolódás',
    luxury_city_sanctuary: 'Luxus városi menedék',
    mountain_retreat: 'Privát hegyvidéki pihenés',
    coastal_escape: 'Diszkrét tengerparti kikapcsolódás',
    boutique_heritage: 'Boutique örökségszállás',
    spa_sanctuary: 'Csendes spa menedék',
    day_spa_escape: 'Privát nappali spa feltöltődés',
  },
  boardBases: {
    room_only: 'Csak szállás',
    breakfast: 'Reggelivel',
    half_board: 'Félpanzió',
    full_board: 'Teljes ellátás',
    all_inclusive: 'All inclusive',
    day_pass: 'Nappali spa belépő',
  },
  statuses: {
    draft: 'Piszkozat',
    pending_approval: 'Studio jóváhagyásra vár',
    scheduled: 'Jóváhagyva · Ütemezve',
    live: 'Aktív',
    paused: 'Szüneteltetve',
    expired: 'Lejárt',
    archived: 'Lezárva',
  },
  verificationStatuses: {
    not_applicable: 'Nincs aktiválva',
    pending_review: 'Hiányos — mentés szükséges',
    profile_complete: 'Profil teljes ✓',
    verified: 'Profil teljes ✓',
    suspended: 'Studio által felfüggesztve',
  },
  passportSectionTitle: 'Vendéglátó profil (Privát kikapcsolódások)',
  passportEnableToggle: 'Ez a szervezet szálloda, resort vagy nappali spa',
  passportSaveProfileBtn: 'Vendéglátó profil mentése',
  passportProfileCompleteBadge: 'Profil teljes ✓',
  passportSuspendedNotice: 'A vendéglátó profilt az IDEMO Studio felfüggesztette. A frissítések és közzétételek a feloldásig szünetelnek.',
  atelierNeedsHospitalityVerification: 'Töltse ki és mentse el a fenti Vendéglátó profilt a Privát kikapcsolódások közzététele előtt.',
  atelierTitle: 'Privát kikapcsolódások',
  atelierSubtitle: 'Diszkrét, százalékos kedvezményű ajánlatok kiválasztott dátumokra. Jutalék nélkül.',
  createOfferBtn: 'Új ajánlat',
  editOfferBtn: 'Szerkesztés',
  previewBtn: 'Előnézet',
  submitForApprovalBtn: 'Ajánlat közzététele',
  republishOfferBtn: 'Mentés és újbóli közzététel',
  duplicateBtn: 'Duplikálás',
  pauseBtn: 'Szüneteltetés',
  resumeBtn: 'Folytatás',
  closeBtn: 'Visszavonás',
  cancelBtn: 'Mégse',
  saveDraftBtn: 'Piszkozat mentése',
  saveAndSubmitBtn: 'Ajánlat közzététele',
  privateSavingLine: (p) => `${p}% privát megtakarítás`,
  identityRevealedCaption: 'A szálláshely neve és kedvezményes ára a szálloda pozitív válasza után válik láthatóvá.',
  illustrativeArtworkDisclaimer: 'Illusztratív szerkesztőségi grafika. A szálláshely valódi fotói privát módon jelennek meg válasz után.',
  illustrativeImageShort: 'Illusztratív kép',
  viewOfferDetailsBtn: 'Ajánlat részletei',
  hideOfferDetailsBtn: 'Részletek elrejtése',
  requestPrivateOfferCta: 'Privát ajánlat kérése',
  studioApproveBtn: 'Utólagos ellenőrzés rögzítése',
  studioReturnBtn: 'Visszaküldés piszkozatba',
});

const RU_COPY: PrivateEscapesUiCopy = makeLocalizedOverlay({
  propertyCategories: {
    luxury_hotel: 'Роскошный отель',
    boutique_hotel: 'Бутик-отель',
    spa_wellness: 'Дневной спа и велнес-центр',
    thermal_resort: 'Термальный курорт',
    mountain_resort: 'Горный курорт',
    coastal_resort: 'Прибрежный курорт',
  },
  experienceTitles: {
    thermal_wellness: 'Термальный велнес-отдых',
    luxury_city_sanctuary: 'Роскошное городское уединение',
    mountain_retreat: 'Частный горный отдых',
    coastal_escape: 'Уединённый отдых у моря',
    boutique_heritage: 'Бутик-отель с историей',
    spa_sanctuary: 'Спокойный спа-отдых',
    day_spa_escape: 'Частный дневной спа-отдых',
  },
  boardBases: {
    room_only: 'Только проживание',
    breakfast: 'Завтрак включён',
    half_board: 'Полупансион',
    full_board: 'Полный пансион',
    all_inclusive: 'Всё включено',
    day_pass: 'Дневной спа-доступ',
  },
  statuses: {
    draft: 'Черновик',
    pending_approval: 'На проверке Studio',
    scheduled: 'Одобрено · Запланировано',
    live: 'Активно',
    paused: 'На паузе',
    expired: 'Срок завершён',
    archived: 'Закрыто',
  },
  verificationStatuses: {
    not_applicable: 'Не включено',
    pending_review: 'Не заполнено — сохраните для проверки',
    profile_complete: 'Профиль заполнен ✓',
    verified: 'Профиль заполнен ✓',
    suspended: 'Приостановлено Studio',
  },
  passportSectionTitle: 'Профиль отеля / спа (Private Escapes)',
  passportEnableToggle: 'Эта организация — отель, курорт или дневной спа-центр',
  passportSaveProfileBtn: 'Сохранить профиль объекта',
  passportProfileCompleteBadge: 'Профиль заполнен ✓',
  passportSuspendedNotice: 'Ваш профиль объекта приостановлен IDEMO Studio. Обновления и публикация предложений приостановлены.',
  atelierNeedsHospitalityVerification: 'Заполните и сохраните профиль объекта выше перед публикацией Private Escapes.',
  atelierTitle: 'Private Escapes',
  atelierSubtitle: 'Дискретные предложения с приватной скидкой на выбранные даты. Без комиссии.',
  createOfferBtn: 'Создать предложение',
  editOfferBtn: 'Редактировать',
  previewBtn: 'Предпросмотр',
  submitForApprovalBtn: 'Опубликовать предложение',
  republishOfferBtn: 'Сохранить и переопубликовать',
  duplicateBtn: 'Дублировать',
  pauseBtn: 'Пауза',
  resumeBtn: 'Возобновить',
  closeBtn: 'Отозвать',
  cancelBtn: 'Отмена',
  saveDraftBtn: 'Сохранить черновик',
  saveAndSubmitBtn: 'Опубликовать предложение',
  privateSavingLine: (p) => `Приватная выгода ${p}%`,
  identityRevealedCaption: 'Название отеля и специальная цена раскрываются после положительного ответа объекта.',
  illustrativeArtworkDisclaimer: 'Иллюстративное изображение. Настоящие фотографии объекта показываются приватно после ответа отеля.',
  illustrativeImageShort: 'Иллюстративное фото',
  viewOfferDetailsBtn: 'Подробнее о предложении',
  hideOfferDetailsBtn: 'Скрыть детали',
  requestPrivateOfferCta: 'Запросить приватное предложение',
  studioApproveBtn: 'Зафиксировать аудит',
  studioReturnBtn: 'Вернуть в черновик',
});

const ZH_COPY: PrivateEscapesUiCopy = makeLocalizedOverlay({
  propertyCategories: {
    luxury_hotel: '奢华酒店',
    boutique_hotel: '精品酒店',
    spa_wellness: '独立日间水疗与康养中心',
    thermal_resort: '温泉度假村',
    mountain_resort: '山景度假村',
    coastal_resort: '海滨度假村',
  },
  experienceTitles: {
    thermal_wellness: '温泉康养静谧之旅',
    luxury_city_sanctuary: '奢华都市静谧居停',
    mountain_retreat: '私密山间度假体验',
    coastal_escape: '私密海岸度假之旅',
    boutique_heritage: '精品人文雅居体验',
    spa_sanctuary: '静谧水疗度假体验',
    day_spa_escape: '私享日间水疗体验',
  },
  boardBases: {
    room_only: '仅含住宿',
    breakfast: '含早餐',
    half_board: '含早晚餐',
    full_board: '含三餐',
    all_inclusive: '一价全包',
    day_pass: '日间水疗礼遇',
  },
  statuses: {
    draft: '草稿',
    pending_approval: '待 Studio 审核',
    scheduled: '已批准 · 待生效',
    live: '已上线',
    paused: '已暂停',
    expired: '已到期',
    archived: '已关闭',
  },
  verificationStatuses: {
    not_applicable: '未启用',
    pending_review: '未完成 — 请保存以验证',
    profile_complete: '档案已完成 ✓',
    verified: '档案已完成 ✓',
    suspended: '已由 Studio 暂停',
  },
  passportSectionTitle: '酒店与水疗档案（私密礼遇）',
  passportEnableToggle: '本机构为酒店、度假村或独立日间水疗中心',
  passportSaveProfileBtn: '保存酒店与水疗档案',
  passportProfileCompleteBadge: '档案已完成 ✓',
  passportSuspendedNotice: '您的酒店与水疗档案已被 IDEMO Studio 暂停。解除暂停前无法更新档案或发布礼遇。',
  atelierNeedsHospitalityVerification: '请先完善并保存上方的酒店与水疗档案，再发布私密礼遇。',
  atelierTitle: '私密礼遇 (Private Escapes)',
  atelierSubtitle: '面向选定日期的低调百分比礼遇。零佣金，直接与酒店确认预订。',
  createOfferBtn: '创建礼遇',
  editOfferBtn: '编辑',
  previewBtn: '预览',
  submitForApprovalBtn: '发布礼遇',
  republishOfferBtn: '保存并重新发布',
  duplicateBtn: '复制',
  pauseBtn: '暂停',
  resumeBtn: '恢复',
  closeBtn: '撤回',
  cancelBtn: '取消',
  saveDraftBtn: '保存草稿',
  saveAndSubmitBtn: '发布礼遇',
  privateSavingLine: (p) => `私享立省 ${p}%`,
  identityRevealedCaption: '酒店名称及礼遇价格将在酒店积极回应后私密揭晓。',
  illustrativeArtworkDisclaimer: '仅为编辑示意画面。真实酒店照片将在酒店回应后私密展示。',
  illustrativeImageShort: '示意图片',
  viewOfferDetailsBtn: '查看礼遇详情',
  hideOfferDetailsBtn: '收起详情',
  requestPrivateOfferCta: '申请私密礼遇',
  studioApproveBtn: '记录事后审核',
  studioReturnBtn: '退回草稿',
});

export const PRIVATE_ESCAPES_COPY: Record<SupportedLang, PrivateEscapesUiCopy> = {
  en: EN_COPY,
  sr: SR_COPY,
  de: DE_COPY,
  es: ES_COPY,
  hu: HU_COPY,
  ru: RU_COPY,
  zh: ZH_COPY,
};

export function getPrivateEscapesCopy(lang?: string): PrivateEscapesUiCopy {
  return PRIVATE_ESCAPES_COPY[normalizeSupportedLang(lang)] || EN_COPY;
}

/**
 * Creator-approved universal Private Escapes artwork (810×1080 WebP, 3:4).
 * Preserved permanently under /public/assets/private-escapes/ for backward compatibility.
 */
export const PRIVATE_ESCAPES_PREVIEW_ARTWORK_URL =
  '/assets/private-escapes/universal-card.webp';

/**
 * Gate 3C.2 Permanent Generic Private Escapes Artwork Library (810×1080 WebP, 3:4).
 * Deterministic category-to-artwork mapping — zero runtime AI, zero partner-uploaded
 * public artwork, zero additional database tables. Shared identically across Visitor
 * discovery, Partner anonymous preview, and Studio approval preview.
 */
export const PRIVATE_ESCAPES_CATEGORY_ARTWORK: Record<ExperienceCategory, string> = {
  thermal_wellness: '/assets/private-escapes/thermal.webp',
  spa_sanctuary: '/assets/private-escapes/romantic.webp',
  boutique_heritage: '/assets/private-escapes/romantic.webp',
  day_spa_escape: '/assets/private-escapes/day-spa.webp',
  mountain_retreat: '/assets/private-escapes/mountain.webp',
  coastal_escape: '/assets/private-escapes/coastal.webp',
  luxury_city_sanctuary: '/assets/private-escapes/urban.webp',
};

export function getPrivateEscapeArtworkUrl(category?: string | null): string {
  if (category && category in PRIVATE_ESCAPES_CATEGORY_ARTWORK) {
    return PRIVATE_ESCAPES_CATEGORY_ARTWORK[category as ExperienceCategory];
  }
  return PRIVATE_ESCAPES_CATEGORY_ARTWORK.thermal_wellness;
}
