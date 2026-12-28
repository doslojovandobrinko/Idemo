/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 2A.3d Self-Service Country Onboarding Helpers
 * Governance Version: 1.2 (Authoritative)
 *
 * Provides plain-English validation guidance, country presets, downloadable
 * templates (Excel-compatible CSV + IDEMO-country-draft-v1 JSON), wizard
 * save/resume draft helpers, and thin Supabase RPC adapters for the 3 minimal
 * Package 2A.3d SQL functions. Zero parallel business logic.
 */

import { Recommendation } from '../types';
import {
  CountryDraftPayloadV1,
  CountryDraftRecommendationV1,
  validateCountryDraftV1Locally,
} from './countryDraftImporter';
import { CountryStudioTeamRole } from './countryTeamProvisioner';
import { safeStorage } from './safeStorage';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import {
  STUDIO_NEUTRAL_MEDIA,
  isAssetForeignToCountry,
  resolveStudioCountryMedia,
} from './studioCountryMedia';
import { isRecommendationMediaHumanApproved } from './recommendationMediaService';

export interface CountryPresetOption {
  code: string;
  nameEn: string;
  nameLocal: string;
  currencyCode: string;
  currencyLabel: string;
  defaultLocale: string;
  languageLabel: string;
  timeZone: string;
  phonePrefix: string;
  flagEmoji: string;
  heroImage: string;
  capitalName: string;
  defaultBounds?: { minLat: number; maxLat: number; minLng: number; maxLng: number };
}

export const COUNTRY_PRESETS: CountryPresetOption[] = [
  {
    code: 'ES',
    nameEn: 'Spain',
    nameLocal: 'España',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'es',
    languageLabel: 'Spanish',
    timeZone: 'Europe/Madrid',
    phonePrefix: '+34',
    flagEmoji: '🇪🇸',
    heroImage: resolveStudioCountryMedia('ES').hero.src,
    capitalName: 'Madrid',
    defaultBounds: { minLat: 27.6, maxLat: 43.9, minLng: -18.2, maxLng: 4.5 },
  },
  {
    code: 'IT',
    nameEn: 'Italy',
    nameLocal: 'Italia',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'en',
    languageLabel: 'Italian',
    timeZone: 'Europe/Rome',
    phonePrefix: '+39',
    flagEmoji: '🇮🇹',
    heroImage: resolveStudioCountryMedia('IT').hero.src,
    capitalName: 'Rome',
    defaultBounds: { minLat: 35.4, maxLat: 47.2, minLng: 6.5, maxLng: 18.6 },
  },
  {
    code: 'GR',
    nameEn: 'Greece',
    nameLocal: 'Ελλάδα',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'en',
    languageLabel: 'Greek',
    timeZone: 'Europe/Athens',
    phonePrefix: '+30',
    flagEmoji: '🇬🇷',
    heroImage: resolveStudioCountryMedia('GR').hero.src,
    capitalName: 'Athens',
    defaultBounds: { minLat: 34.8, maxLat: 41.8, minLng: 19.3, maxLng: 29.7 },
  },
  {
    code: 'PT',
    nameEn: 'Portugal',
    nameLocal: 'Portugal',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'en',
    languageLabel: 'Portuguese',
    timeZone: 'Europe/Lisbon',
    phonePrefix: '+351',
    flagEmoji: '🇵🇹',
    heroImage: STUDIO_NEUTRAL_MEDIA.hero,
    capitalName: 'Lisbon',
    defaultBounds: { minLat: 32.4, maxLat: 42.2, minLng: -31.5, maxLng: -6.1 },
  },
  {
    code: 'SI',
    nameEn: 'Slovenia',
    nameLocal: 'Slovenija',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'en',
    languageLabel: 'Slovenian',
    timeZone: 'Europe/Ljubljana',
    phonePrefix: '+386',
    flagEmoji: '🇸🇮',
    heroImage: STUDIO_NEUTRAL_MEDIA.hero,
    capitalName: 'Ljubljana',
    defaultBounds: { minLat: 45.4, maxLat: 46.9, minLng: 13.3, maxLng: 16.6 },
  },
  {
    code: 'AT',
    nameEn: 'Austria',
    nameLocal: 'Österreich',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'de',
    languageLabel: 'German',
    timeZone: 'Europe/Vienna',
    phonePrefix: '+43',
    flagEmoji: '🇦🇹',
    heroImage: STUDIO_NEUTRAL_MEDIA.hero,
    capitalName: 'Vienna',
    defaultBounds: { minLat: 46.3, maxLat: 49.1, minLng: 9.5, maxLng: 17.2 },
  },
  {
    code: 'FR',
    nameEn: 'France',
    nameLocal: 'France',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'en',
    languageLabel: 'French',
    timeZone: 'Europe/Paris',
    phonePrefix: '+33',
    flagEmoji: '🇫🇷',
    heroImage: STUDIO_NEUTRAL_MEDIA.hero,
    capitalName: 'Paris',
    defaultBounds: { minLat: 41.3, maxLat: 51.1, minLng: -5.2, maxLng: 9.6 },
  },
  {
    code: 'CH',
    nameEn: 'Switzerland',
    nameLocal: 'Schweiz',
    currencyCode: 'CHF',
    currencyLabel: 'Swiss Franc · CHF',
    defaultLocale: 'de',
    languageLabel: 'German / French / Italian',
    timeZone: 'Europe/Zurich',
    phonePrefix: '+41',
    flagEmoji: '🇨🇭',
    heroImage: STUDIO_NEUTRAL_MEDIA.hero,
    capitalName: 'Zurich',
    defaultBounds: { minLat: 45.8, maxLat: 47.9, minLng: 5.9, maxLng: 10.6 },
  },
  {
    code: 'RS',
    nameEn: 'Serbia',
    nameLocal: 'Srbija',
    currencyCode: 'RSD',
    currencyLabel: 'Serbian Dinar · RSD',
    defaultLocale: 'sr',
    languageLabel: 'Serbian',
    timeZone: 'Europe/Belgrade',
    phonePrefix: '+381',
    flagEmoji: '🇷🇸',
    heroImage: resolveStudioCountryMedia('RS').hero.src,
    capitalName: 'Belgrade',
    defaultBounds: { minLat: 41.8, maxLat: 46.2, minLng: 18.8, maxLng: 23.0 },
  },
  {
    code: 'ME',
    nameEn: 'Montenegro',
    nameLocal: 'Crna Gora',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'sr',
    languageLabel: 'Montenegrin',
    timeZone: 'Europe/Podgorica',
    phonePrefix: '+382',
    flagEmoji: '🇲🇪',
    heroImage: resolveStudioCountryMedia('ME').hero.src,
    capitalName: 'Podgorica',
    defaultBounds: { minLat: 41.8, maxLat: 43.6, minLng: 18.4, maxLng: 20.4 },
  },
  {
    code: 'HR',
    nameEn: 'Croatia',
    nameLocal: 'Hrvatska',
    currencyCode: 'EUR',
    currencyLabel: 'Euro · EUR',
    defaultLocale: 'en',
    languageLabel: 'Croatian',
    timeZone: 'Europe/Zagreb',
    phonePrefix: '+385',
    flagEmoji: '🇭🇷',
    heroImage: resolveStudioCountryMedia('HR').hero.src,
    capitalName: 'Zagreb',
    defaultBounds: { minLat: 42.3, maxLat: 46.6, minLng: 13.4, maxLng: 19.5 },
  },
  {
    code: 'HU',
    nameEn: 'Hungary',
    nameLocal: 'Magyarország',
    currencyCode: 'HUF',
    currencyLabel: 'Hungarian Forint · HUF',
    defaultLocale: 'hu',
    languageLabel: 'Hungarian',
    timeZone: 'Europe/Budapest',
    phonePrefix: '+36',
    flagEmoji: '🇭🇺',
    heroImage: resolveStudioCountryMedia('HU').hero.src,
    capitalName: 'Budapest',
    defaultBounds: { minLat: 45.7, maxLat: 48.6, minLng: 16.1, maxLng: 22.9 },
  },
];

export const CURRENCY_OPTIONS = [
  { code: 'EUR', label: 'Euro · EUR' },
  { code: 'RSD', label: 'Serbian Dinar · RSD' },
  { code: 'HUF', label: 'Hungarian Forint · HUF' },
  { code: 'CHF', label: 'Swiss Franc · CHF' },
  { code: 'GBP', label: 'British Pound · GBP' },
  { code: 'USD', label: 'US Dollar · USD' },
  { code: 'PLN', label: 'Polish Złoty · PLN' },
  { code: 'CZK', label: 'Czech Koruna · CZK' },
  { code: 'TRY', label: 'Turkish Lira · TRY' },
  { code: 'JPY', label: 'Japanese Yen · JPY' },
];

export const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'sr', label: 'Serbian' },
  { code: 'es', label: 'Spanish' },
  { code: 'de', label: 'German' },
  { code: 'hu', label: 'Hungarian' },
  { code: 'ru', label: 'Russian' },
  { code: 'zh', label: 'Chinese' },
];

export const TIMEZONE_OPTIONS = [
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Belgrade',
  'Europe/Zagreb',
  'Europe/Budapest',
  'Europe/Podgorica',
  'Europe/Ljubljana',
  'Europe/Vienna',
  'Europe/Athens',
  'Europe/Lisbon',
  'Europe/Paris',
  'Europe/Zurich',
  'Europe/London',
  'Europe/Istanbul',
  'UTC',
];

export const CALLING_CODE_OPTIONS = [
  '+34',
  '+39',
  '+381',
  '+382',
  '+385',
  '+36',
  '+386',
  '+43',
  '+30',
  '+351',
  '+33',
  '+41',
  '+44',
  '+90',
  '+99',
];

export function getCountryFlagEmoji(code: string): string {
  const upper = String(code || '').trim().toUpperCase();
  const preset = COUNTRY_PRESETS.find((c) => c.code === upper);
  if (preset) return preset.flagEmoji;
  // ISO 3166-1 user-assigned codes (AA, QM-QZ, XA-XZ, ZZ, and synthetic Z* test codes) render as
  // unknown-flag glyphs on desktop/mobile fonts; show a clean editorial globe instead.
  if (
    /^[A-Z]{2}$/.test(upper) &&
    upper !== 'AA' &&
    !upper.startsWith('X') &&
    !upper.startsWith('Q') &&
    !(upper.startsWith('Z') && upper !== 'ZA' && upper !== 'ZM' && upper !== 'ZW')
  ) {
    const base = 127397;
    return String.fromCodePoint(upper.charCodeAt(0) + base, upper.charCodeAt(1) + base);
  }
  return '🌍';
}

export function getCountryHeroBackdrop(
  code: string,
  dynamicCountryConfig?: Record<string, any> | null
): string {
  return resolveStudioCountryMedia(code, dynamicCountryConfig).hero.src;
}

export interface StudioWorkspaceCardPhotoSet {
  destinations: string;
  recommendations: string;
  partners: string;
  teamAccess: string;
  editorialReview: string;
  releases: string;
  madeInSerbia: string;
  privateEscapes: string;
  partnerCoverage: string;
  operations: string;
}

export function getStudioWorkspaceCardPhotos(
  code: string,
  dynamicCountryConfig?: Record<string, any> | null
): StudioWorkspaceCardPhotoSet {
  const resolved = resolveStudioCountryMedia(code, dynamicCountryConfig).cards;
  return {
    destinations: resolved.destinations.src,
    recommendations: resolved.recommendations.src,
    partners: resolved.partners.src,
    teamAccess: resolved.teamAccess.src,
    editorialReview: resolved.editorialReview.src,
    releases: resolved.releases.src,
    madeInSerbia: resolved.madeInSerbia.src,
    privateEscapes: resolved.privateEscapes.src,
    partnerCoverage: resolved.partnerCoverage.src,
    operations: resolved.operations.src,
  };
}

export interface StudioRolePlainDefinition {
  id: CountryStudioTeamRole;
  label: string;
  shortSummary: string;
  canDo: string[];
  cannotDo: string[];
}

export const STUDIO_TEAM_ROLES: StudioRolePlainDefinition[] = [
  {
    id: 'editorial_lead',
    label: 'Editorial Lead',
    shortSummary: 'Leads local storytelling, reviews drafts, and coordinates curators for this country.',
    canDo: [
      'Review and edit all draft recommendations and collections for this country',
      'Coordinate curators and approve local wording before release review',
    ],
    cannotDo: [
      'Cannot publish directly to visitors while publishing is off',
      'Cannot open or edit any other country',
    ],
  },
  {
    id: 'curator',
    label: 'Curator',
    shortSummary: 'Adds and refines places, practical details, and local tips for this country.',
    canDo: [
      'Add new draft places and update descriptions, map pins, and opening hours',
      'Preview draft places before editorial review',
    ],
    cannotDo: [
      'Cannot publish publicly or invite team members',
      'Cannot open or edit any other country',
    ],
  },
  {
    id: 'partner_manager',
    label: 'Partner Manager',
    shortSummary: 'Manages vetted local guides, hosts, and hospitality partners for this country.',
    canDo: [
      'Review local partner profiles, hospitality details, and coverage gaps',
      'Coordinate local concierge readiness for this country',
    ],
    cannotDo: [
      'Cannot publish public country releases or change team permissions',
      'Cannot view partners in other countries',
    ],
  },
  {
    id: 'translator',
    label: 'Translator',
    shortSummary: 'Translates places and collections across IDEMO’s seven visitor languages.',
    canDo: [
      'Add and review translations in English, Serbian, German, Spanish, Hungarian, Russian, and Chinese',
      'Check wording quality for this country’s draft places',
    ],
    cannotDo: [
      'Cannot approve photos, manage partners, or publish publicly',
      'Cannot open or edit any other country',
    ],
  },
  {
    id: 'release_manager',
    label: 'Release Manager',
    shortSummary: 'Tracks completeness, quality checks, and release readiness for this country.',
    canDo: [
      'Run readiness checks across places, translations, and photos',
      'Prepare a country package for final Super Admin approval',
    ],
    cannotDo: [
      'Cannot activate a country publicly while publishing is turned off',
      'Cannot grant Super Admin rights or view other countries',
    ],
  },
];

export function getStudioRolePlainDefinition(roleId: string): StudioRolePlainDefinition {
  const normalized = String(roleId || '').trim().toLowerCase();
  if (normalized === 'country_super_admin') {
    return {
      id: 'editorial_lead',
      label: 'Country Super Admin',
      shortSummary:
        'Creator-appointed franchise operational and editorial lead with full authority exclusively for this assigned country.',
      canDo: [
        'Manage recommendations, destinations, translations, and partners for this country',
        'Stage and explicitly approve this country’s photography (Principle 40)',
        'Invite and revoke ordinary 5-role team members for this country',
        'Publish and roll back LIVE updates when explicitly enabled by the Global Creator',
      ],
      cannotDo: [
        'Cannot register new countries or perform initial public country activation (Creator only)',
        'Cannot appoint or revoke Country Super Admins or access any other country',
      ],
    };
  }
  return (
    STUDIO_TEAM_ROLES.find((r) => r.id === normalized) || {
      id: 'curator',
      label: roleId || 'Curator',
      shortSummary: 'Country-scoped Studio collaborator with public publishing disabled.',
      canDo: ['Work inside this country’s draft workspace'],
      cannotDo: ['Cannot publish publicly or view other countries'],
    }
  );
}

export interface PlainEnglishValidationGuidance {
  headline: string;
  fixInstruction: string;
  itemKey?: string;
  rawCode: string;
  worksheet?: string;
  row?: number;
  field?: string;
}

export function translateValidationIssueToPlainEnglish(issue: {
  key?: string;
  email?: string;
  code?: string;
  message?: string;
}): PlainEnglishValidationGuidance {
  const code = String(issue.code || '').trim().toUpperCase();
  const ref = issue.key ? `Place ${issue.key}` : issue.email ? `Email ${issue.email}` : 'This file';

  switch (code) {
    case 'UNSUPPORTED_FORMAT':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'This file is not an IDEMO recommendations template.',
        fixInstruction: 'Download the IDEMO import template above, fill in your places, and upload that file.',
      };
    case 'COUNTRY_CODE_MISMATCH':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'This file is prepared for a different country.',
        fixInstruction: 'Switch to the matching country at the top of Studio, or update the country code inside your file so it matches this workspace.',
      };
    case 'NON_DRAFT_MODE_REJECTED':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'Imports can only be saved as drafts.',
        fixInstruction: 'Set the file mode to "draft" before uploading. Places are reviewed in Studio before anyone can publish them.',
      };
    case 'TEAM_CONFIG_MUST_BE_SEPARATE':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'Team details cannot be placed inside a recommendations file.',
        fixInstruction: 'Remove any team or password fields from this file, and invite team members separately on the Team & access screen.',
      };
    case 'EXPECTED_30_RECOMMENDATIONS':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'A full country launch package needs exactly 30 places.',
        fixInstruction: 'Either add the missing places to reach 30, or switch the import choice to "Update selected drafts (1–29 places)" for a smaller batch.',
      };
    case 'EXPECTED_5_MANDATORY_ROOTS':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'A full country package must mark exactly 5 signature Roots places.',
        fixInstruction: 'Mark 5 foundational heritage places as mandatory Roots (mandatoryRoots: true) and set the remaining 25 places to false.',
      };
    case 'MISSING_COORDINATES':
    case 'INVALID_COORDINATES':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} is missing a valid map pin.`,
        fixInstruction: 'Add a numeric latitude and longitude for this place (for example 40.4168 and -3.7038), then upload again.',
      };
    case 'COORDINATES_OUT_OF_COUNTRY_BOUNDS':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} has a map pin located outside this country.`,
        fixInstruction: 'Check that latitude and longitude were not swapped and that the coordinates lie inside your country’s borders.',
      };
    case 'UNKNOWN_SERVICE_AREA':
    case 'MISSING_SERVICE_AREA':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} refers to a destination area that has not been added yet.`,
        fixInstruction: 'Add that region in Step 2 (Destinations & areas) or update the place’s region code to match one of your saved areas.',
      };
    case 'INVALID_KEY_PREFIX':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} has an ID that does not match this country.`,
        fixInstruction: 'Start every place ID with this country’s two-letter code followed by a hyphen (for example ES-01, ES-02).',
      };
    case 'DUPLICATE_KEY_IN_PAYLOAD':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} appears more than once in your file.`,
        fixInstruction: 'Give each place its own unique ID or remove the duplicate row, then upload again.',
      };
    case 'MISSING_TITLE_EN':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} is missing an English name.`,
        fixInstruction: 'Enter a clear English title for this place before importing.',
      };
    case 'MISSING_SHORT_DESC_EN':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} is missing a short description.`,
        fixInstruction: 'Add a brief 1–2 sentence English summary explaining why a visitor should go here.',
      };
    case 'PUBLISHED_RECORD_PROTECTED':
    case 'PUBLISHED_COLLECTION_PROTECTED':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} is already live and protected from draft imports.`,
        fixInstruction: 'Remove live items from your draft file. Edit live places directly in Studio’s Editorial Review workspace.',
      };
    case 'FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} includes a protected publishing or approved-photo field.`,
        fixInstruction: 'Remove image_url, is_published, or mediaApproval fields from your draft file. Photos are approved by an editor inside Studio.',
      };
    case 'INVALID_MEDIA_CANDIDATE_URL':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} has a photo link that cannot be safely verified.`,
        fixInstruction: 'Use a secure https:// link or a local /assets/... path for suggested photos, or leave the photo list empty for now.',
      };
    case 'SHARED_CREDENTIAL_FORBIDDEN':
      return {
        rawCode: code,
        itemKey: issue.email,
        headline: `${ref} looks like a shared team inbox.`,
        fixInstruction: 'Every team member needs their own named work email (such as maria.garcia@company.com) rather than team@ or info@.',
      };
    case 'EMBEDDED_CREDENTIALS_FORBIDDEN':
      return {
        rawCode: code,
        itemKey: issue.email,
        headline: 'Passwords cannot be stored in team files.',
        fixInstruction: 'Remove any password or PIN fields. Each person creates their own private password from their invitation link.',
      };
    case 'FORBIDDEN_ROLE_ESCALATION':
      return {
        rawCode: code,
        itemKey: issue.email,
        headline: 'Country Super Admin, Super Admin, and Creator access cannot be assigned from a country team list.',
        fixInstruction: 'Choose one of the five country roles: Editorial Lead, Curator, Partner Manager, Translator, or Release Manager. Only the Global Creator may appoint a Country Super Admin.',
      };
    case 'COUNTRY_SUPER_ADMIN_MANAGED_BY_CREATOR':
      return {
        rawCode: code,
        itemKey: issue.email,
        headline: 'Country Super Admin appointments are managed exclusively by the Global Creator.',
        fixInstruction: 'Contact the verified Global Creator to appoint, update, or revoke a Country Super Admin.',
      };
    case 'FORBIDDEN_CREATOR_NEW_COUNTRY_ONLY':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'Only the verified Global Creator can register a new country.',
        fixInstruction: 'Ask the Global Creator to create the country draft first. Once assigned as Country Super Admin, you can configure and manage that country.',
      };
    case 'FORBIDDEN_CREATOR_ACTIVATION_ONLY':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'Initial country activation requires the verified Global Creator.',
        fixInstruction: 'Prepare and approve all 30 places, 5 mandatory Roots, photos, and translations; the Global Creator performs the first public activation.',
      };
    case 'FORBIDDEN_PUBLISH_ENTITLEMENT_REQUIRED':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'Direct franchise publishing is not enabled for your account or this country.',
        fixInstruction: 'Both country-level franchise publishing and your Country Super Admin publish permission must be explicitly enabled by the Global Creator.',
      };
    case 'FORBIDDEN_RELEASE_AUTHORITY_REQUIRED':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'You do not have release publication or rollback authority for this country.',
        fixInstruction: 'Sign in as the verified Global Creator or an entitled Country Super Admin assigned to this country.',
      };
    case 'FORBIDDEN_MEDIA_APPROVAL_AUTHORITY_REQUIRED':
    case 'FORBIDDEN_COUNTRY_ADMIN_REQUIRED':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'Country operational authority is required for this action.',
        fixInstruction: 'Only the verified Global Creator or this country’s assigned Country Super Admin may perform this operation.',
      };
    case 'TEST_COUNTRY_LIVE_BLOCKED':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: 'Permanent test countries can never be published or activated for visitors.',
        fixInstruction: 'Keep this test workspace strictly in Studio Draft mode for verification and training.',
      };
    case 'MISSING_CATEGORY':
      return {
        rawCode: code,
        itemKey: issue.key,
        headline: `${ref} is missing a category.`,
        fixInstruction: 'Choose a category for this place (for example History, Nature, Gastronomy, or Culture) and run Preview again.',
      };
    case 'INVALID_EMAIL':
      return {
        rawCode: code,
        itemKey: issue.email,
        headline: `${ref} is not a valid email address.`,
        fixInstruction: 'Check for typos and enter a complete work email address like name@example.com.',
      };
    default:
      return {
        rawCode: code || 'VALIDATION_CHECK',
        itemKey: issue.key || issue.email,
        headline: issue.message || `${ref} needs a quick correction before importing.`,
        fixInstruction: 'Review the highlighted field, update your file, and run Preview again.',
      };
  }
}

export interface WizardServiceAreaDraft {
  code: string;
  name_en: string;
  name_sr: string;
  description?: string;
}

export interface WizardPendingInviteDraft {
  email: string;
  displayName: string;
  assignedRole: CountryStudioTeamRole;
  status: 'prepared';
  preparedAt: string;
  lastError?: string;
}

export interface PersistedSentInvitation {
  email: string;
  display_name: string;
  assigned_role: CountryStudioTeamRole;
  status: 'sent';
  auth_user_id?: string | null;
  sent_at: string;
  invited_by?: string | null;
  provider_mode?: string;
}

export type CountryMediaIssueCode =
  | 'MISSING_PHOTO'
  | 'PLACEHOLDER_IMAGE'
  | 'FOREIGN_COUNTRY_IMAGE'
  | 'DUPLICATE_IMAGE'
  | 'MISSING_HUMAN_APPROVAL'
  | 'MISSING_PROVENANCE_RIGHTS';

export interface CountryMissingMediaRecommendation {
  source_id: string;
  title_en: string;
  mandatory_roots: boolean;
  issue_code: CountryMediaIssueCode;
  issue_summary: string;
}

export const LEGACY_LIVE_COUNTRY_CODES = new Set<string>(['RS', 'ME', 'HR', 'HU']);

export function isMandatoryMediaStandardEnforcedCountry(countryCode: string): boolean {
  const cc = String(countryCode || '').trim().toUpperCase();
  return Boolean(cc) && !LEGACY_LIVE_COUNTRY_CODES.has(cc);
}

export function formatCountryMediaIssueLabel(issueCode: string): string {
  switch (issueCode) {
    case 'MISSING_PHOTO':
      return 'Missing photo';
    case 'PLACEHOLDER_IMAGE':
      return 'Placeholder / stock';
    case 'FOREIGN_COUNTRY_IMAGE':
      return 'Foreign-country photo';
    case 'DUPLICATE_IMAGE':
      return 'Duplicate photo';
    case 'MISSING_HUMAN_APPROVAL':
      return 'Awaiting human approval';
    case 'MISSING_PROVENANCE_RIGHTS':
      return 'Missing provenance / rights';
    default:
      return 'Photo review required';
  }
}

export interface CountryPersistedReadinessSummary {
  success: boolean;
  country_exists: boolean;
  country_code: string;
  name_en?: string;
  name_local?: string;
  currency_code?: string;
  default_locale?: string;
  phone_prefix?: string | null;
  public_launch_status?: string;
  allow_franchise_direct_publish?: boolean;
  is_test_country?: boolean;
  service_areas_count: number;
  recommendations_total: number;
  recommendations_draft: number;
  recommendations_published: number;
  recommendations_missing_approved_media: number;
  mandatory_roots_count: number;
  roots_collection_exists: boolean;
  roots_collection_member_count: number;
  roots_collection_raw_count?: number;
  roots_collection_integrity_valid: boolean;
  team_active_count: number;
  team_revoked_count: number;
  team_sent_invitations_count: number;
  team_publishing_enabled_count: number;
  // Additive Mandatory Country Media Standard fields (Principle 40)
  required_approved_media_count: number;
  approved_media_count: number;
  approved_distinct_media_count: number;
  roots_approved_media_count: number;
  media_missing_url_count: number;
  media_placeholder_count: number;
  media_foreign_country_count: number;
  media_duplicate_count: number;
  media_missing_human_approval_count: number;
  media_missing_provenance_count: number;
  country_activation_media_ready: boolean;
  missing_media_recommendations: CountryMissingMediaRecommendation[];
  media_standard_blocking_reasons: string[];
  // Additive 7-Language Translation & Authoritative Release Readiness fields
  translations_complete_count?: number;
  translations_required_count?: number;
  translations_ready?: boolean;
  missing_translation_recommendations?: Array<{
    source_id: string;
    title_en: string;
    missing_languages: string[];
  }>;
  latest_published_release?: {
    id: string;
    package_version: string;
    sha256: string;
    published_at: string;
    recommendation_count: number;
    release_notes?: string;
  } | null;
  country_activation_ready?: boolean;
  blocking_reasons?: string[];
  error?: string;
}

export interface CountryOnboardingWizardDraft {
  countryCode: string;
  countryNameEn: string;
  countryNameLocal: string;
  currencyCode: string;
  defaultLocale: string;
  timeZone: string;
  phonePrefix: string;
  isTestCountry: boolean;
  currentStep: number;
  serviceAreas: WizardServiceAreaDraft[];
  pendingInvites: WizardPendingInviteDraft[];
  savedAt: string;
  bounds?: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  workingPackageJson?: string;
  workingPackageFileName?: string;
  workingExcelRowMap?: Record<string, { worksheet: 'Recommendations'; row: number; placeIndex: number }>;
}

const WIZARD_DRAFTS_STORAGE_KEY = 'idemo_studio_country_wizard_drafts_v1';

export function loadSavedCountryWizardDrafts(): Record<string, CountryOnboardingWizardDraft> {
  try {
    const raw = safeStorage.getItem(WIZARD_DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCountryWizardDraft(draft: CountryOnboardingWizardDraft): void {
  try {
    const all = loadSavedCountryWizardDrafts();
    const key = draft.countryCode.trim().toUpperCase();
    if (!key) return;
    all[key] = { ...draft, countryCode: key, savedAt: new Date().toISOString() };
    safeStorage.setItem(WIZARD_DRAFTS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage failures
  }
}

export function removeCountryWizardDraft(countryCode: string): void {
  try {
    const all = loadSavedCountryWizardDrafts();
    delete all[countryCode.trim().toUpperCase()];
    safeStorage.setItem(WIZARD_DRAFTS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function slugifyCountryName(nameEn: string, fallbackCode?: string): string {
  const slug = String(nameEn || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug) return slug;
  return String(fallbackCode || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function slugifyServiceAreaCode(countryCode: string, areaName: string): string {
  const cc = String(countryCode || 'xx').trim().toLowerCase();
  const slug = String(areaName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `sa-${cc}-${slug || 'main'}`;
}

export function buildJsonDraftTemplate(
  countryCode: string,
  countryName: string,
  serviceAreas: Array<{ code: string; name_en: string }>
): CountryDraftPayloadV1 {
  const cc = String(countryCode || 'ES').trim().toUpperCase();
  const primaryArea = serviceAreas[0]?.code || `sa-${cc.toLowerCase()}-capital`;
  const secondaryArea = serviceAreas[1]?.code || primaryArea;
  const areaTitle = serviceAreas[0]?.name_en || `${countryName} Capital`;

  const sample1: CountryDraftRecommendationV1 = {
    key: `${cc}-01`,
    mandatoryRoots: true,
    pillar: 'ROOTS',
    category: 'History',
    serviceAreaId: primaryArea,
    coordinates: { lat: 40.4168, lng: -3.7038 },
    recommendedVisitDuration: 120,
    travelOrigin: `${areaTitle} Centre`,
    travelTimeMinutes: 15,
    estimatedCost: '€15 - €25',
    preferredTransport: 'Walking',
    seasonality: 'all',
    practicalInfo: {
      opening_hours: 'Daily 09:00–18:00',
      admission_fee: '€15 standard entry',
      website: 'https://example.org/place-01',
    },
    translations: {
      en: {
        title: `${countryName} Signature Heritage Landmark`,
        tagline: 'Foundational history and architectural craft',
        shortDescription: `A foundational historical site introducing the living heritage and craftsmanship of ${countryName}.`,
        longDescription: `Replace this starter description with 2–3 calm, factual paragraphs explaining the site's history, architecture, and quiet atmosphere.`,
        location: areaTitle,
        bestTimeToVisit: 'Early morning for calm light',
        insiderTip: 'Enter via the east courtyard to view the original stonework first.',
      },
    },
    humanityConnection: 'Local heritage conservators and family-run workshops nearby.',
    sources: ['National Heritage Register'],
    checkedOn: new Date().toISOString().slice(0, 10),
    media: [],
    editorialBrief: 'Starter template row — replace with vetted local place.',
    reviewWarnings: [],
    coordinateX: -2.0,
    coordinateY: -1.5,
    moods: ['reflective', 'heritage', 'scenic'],
    energy: 4,
    social: 4,
    luxury: 6,
    urbanity: 6,
    nature: 4,
    weatherDependency: 3,
    budgetLevel: 'moderate',
    familySuitability: true,
    accessibility: true,
    premiumLevel: 'standard',
  };

  const sample2: CountryDraftRecommendationV1 = {
    ...sample1,
    key: `${cc}-02`,
    mandatoryRoots: false,
    pillar: 'GASTRONOMY',
    category: 'Gastronomy',
    serviceAreaId: secondaryArea,
    coordinates: { lat: 40.422, lng: -3.698 },
    recommendedVisitDuration: 90,
    estimatedCost: '€25 - €45',
    translations: {
      en: {
        title: `Artisan Market & Regional Kitchen`,
        tagline: 'Seasonal produce and traditional table',
        shortDescription: `A neighborhood kitchen celebrating regional harvests and slow cooking in ${countryName}.`,
        longDescription: 'Replace with factual details on seasonal specialties, atmosphere, and booking guidance.',
        location: serviceAreas[1]?.name_en || areaTitle,
        bestTimeToVisit: 'Midday lunch',
        insiderTip: 'Ask for the daily regional tasting plate.',
      },
    },
  };

  return {
    format: 'IDEMO-country-draft-v1',
    countryCode: cc,
    mode: 'draft',
    recommendations: [sample1, sample2],
  };
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSpreadsheetCsvTemplate(
  countryCode: string,
  countryName: string,
  serviceAreas: Array<{ code: string; name_en: string }>
): string {
  const template = buildJsonDraftTemplate(countryCode, countryName, serviceAreas);
  const headers = [
    'key',
    'mandatoryRoots',
    'pillar',
    'category',
    'serviceAreaId',
    'title_en',
    'shortDescription_en',
    'longDescription_en',
    'location_en',
    'lat',
    'lng',
    'recommendedVisitDuration',
    'estimatedCost',
    'preferredTransport',
    'opening_hours',
    'website',
    'bestTimeToVisit_en',
    'insiderTip_en',
  ];

  const rows = template.recommendations.map((r) => [
    r.key,
    r.mandatoryRoots ? 'true' : 'false',
    r.pillar || '',
    r.category || '',
    r.serviceAreaId || '',
    r.translations.en?.title || '',
    r.translations.en?.shortDescription || '',
    r.translations.en?.longDescription || '',
    r.translations.en?.location || '',
    r.coordinates.lat ?? '',
    r.coordinates.lng ?? '',
    r.recommendedVisitDuration ?? 120,
    r.estimatedCost || '',
    r.preferredTransport || '',
    r.practicalInfo?.opening_hours || '',
    r.practicalInfo?.website || '',
    r.translations.en?.bestTimeToVisit || '',
    r.translations.en?.insiderTip || '',
  ]);

  return (
    '\uFEFF' +
    [headers.join(','), ...rows.map((row) => row.map(escapeCsvCell).join(','))].join('\n')
  );
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const clean = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && clean[i + 1] === '\n') i++;
        row.push(cell.trim());
        if (row.some((v) => v.length > 0)) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v.length > 0)) rows.push(row);
  }
  return rows;
}

export function parseCsvToCountryDraftV1(
  csvText: string,
  countryCode: string
): CountryDraftPayloadV1 {
  const cc = String(countryCode || '').trim().toUpperCase();
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error('The spreadsheet needs a header row and at least one place row.');
  }
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const col = (r: string[], name: string) => {
    const idx = headers.indexOf(name.toLowerCase());
    return idx >= 0 ? (r[idx] ?? '').trim() : '';
  };

  const recommendations: CountryDraftRecommendationV1[] = rows.slice(1).map((r, idx) => {
    const latRaw = col(r, 'lat') || col(r, 'latitude');
    const lngRaw = col(r, 'lng') || col(r, 'longitude');
    const latNum = Number(latRaw);
    const lngNum = Number(lngRaw);
    const durNum = Number(col(r, 'recommendedvisitduration'));
    const travelMinRaw = col(r, 'traveltimeminutes');
    const travelMinNum = Number(travelMinRaw);
    const coordXRaw = col(r, 'coordinatex');
    const coordYRaw = col(r, 'coordinatey');
    const energyRaw = col(r, 'energy');
    const rootsFlag = col(r, 'mandatoryroots').toLowerCase();
    const isMandatoryRoots = rootsFlag === 'true' || rootsFlag === 'yes' || rootsFlag === '1';
    const moodsRaw = col(r, 'moods');
    const moods = moodsRaw
      ? moodsRaw
          .split(/[;|]/)
          .map((m) => m.trim().toLowerCase())
          .filter(Boolean)
      : undefined;

    return {
      key: col(r, 'key') || `${cc}-${String(idx + 1).padStart(2, '0')}`,
      mandatoryRoots: isMandatoryRoots,
      pillar: col(r, 'pillar') || (isMandatoryRoots ? 'ROOTS' : null),
      category: col(r, 'category') || 'Culture',
      serviceAreaId: col(r, 'serviceareaid') || null,
      coordinates: {
        lat: Number.isFinite(latNum) && latRaw !== '' ? latNum : null,
        lng: Number.isFinite(lngNum) && lngRaw !== '' ? lngNum : null,
      },
      recommendedVisitDuration: Number.isFinite(durNum) && durNum > 0 ? durNum : 120,
      travelOrigin: col(r, 'travelorigin') || null,
      travelTimeMinutes:
        travelMinRaw !== '' && Number.isFinite(travelMinNum) ? travelMinNum : null,
      estimatedCost: col(r, 'estimatedcost') || null,
      preferredTransport: col(r, 'preferredtransport') || 'Walking',
      seasonality: col(r, 'seasonality') || 'all',
      practicalInfo: {
        opening_hours: col(r, 'opening_hours') || null,
        admission_fee: col(r, 'admission_fee') || null,
        website: col(r, 'website') || null,
      },
      translations: {
        en: {
          title: col(r, 'title_en') || null,
          tagline: col(r, 'tagline_en') || null,
          shortDescription: col(r, 'shortdescription_en') || null,
          longDescription: col(r, 'longdescription_en') || null,
          location: col(r, 'location_en') || null,
          bestTimeToVisit: col(r, 'besttimetovisit_en') || null,
          insiderTip: col(r, 'insidertip_en') || null,
        },
      },
      humanityConnection: col(r, 'humanityconnection') || null,
      sources: [],
      checkedOn: new Date().toISOString().slice(0, 10),
      media: [],
      editorialBrief: col(r, 'editorialbrief') || 'Imported from Studio CSV template.',
      reviewWarnings: [],
      coordinateX: coordXRaw !== '' && Number.isFinite(Number(coordXRaw)) ? Number(coordXRaw) : undefined,
      coordinateY: coordYRaw !== '' && Number.isFinite(Number(coordYRaw)) ? Number(coordYRaw) : undefined,
      moods,
      energy: energyRaw !== '' && Number.isFinite(Number(energyRaw)) ? Number(energyRaw) : undefined,
    };
  });

  return {
    format: 'IDEMO-country-draft-v1',
    countryCode: cc,
    mode: 'draft',
    recommendations,
  };
}

export function triggerBrowserTextDownload(
  filename: string,
  content: string,
  mimeType = 'application/json;charset=utf-8'
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Resolves a visually complete preview visual for Studio recommendation cards while
 * strictly honoring:
 *   - Principle 40 (Human-Only Media Change Authority): never treats unapproved or
 *     neutral fallback artwork as approved media, and never mutates DB image_url.
 *   - Country Media Isolation: never falls back to another country's photography;
 *     when approved country-specific media is unavailable, uses neutral, geographically
 *     unidentifiable editorial illustrations.
 */
export function getStudioCardPreviewMedia(
  rec: Partial<Recommendation> & Record<string, any>,
  activeCountryCode?: string
): {
  src: string;
  isApprovedMedia: boolean;
  privateStoragePath?: string;
} {
  const targetCountry = String(activeCountryCode || rec.countryCode || '')
    .trim()
    .toUpperCase();
  const directImg = String(
    rec.image ||
      rec.image_url ||
      rec.mediaApproval?.approvedImageUrl ||
      rec.mediaApproval?.privateStorageRef ||
      rec.metadata?.mediaApproval?.approvedImageUrl ||
      rec.metadata?.mediaApproval?.privateStorageRef ||
      rec.metadata?.mediaApproval?.storagePath ||
      rec.metadata?.mediaApproval?.objectPath ||
      ''
  ).trim();
  const isDraftFallbackImg =
    !directImg ||
    directImg.includes('unsplash.com') ||
    directImg === '/assets/countries/serbia.jpg' ||
    directImg === '/assets/countries/montenegro.jpg' ||
    directImg === '/assets/countries/croatia.jpg' ||
    directImg === '/assets/countries/hungary.jpg';

  const isHumanApprovedDraft = isRecommendationMediaHumanApproved(rec);

  const isPublishedOrApproved =
    isHumanApprovedDraft ||
    (rec.isPublished !== false &&
      (rec.publicationStatus === 'PUBLISHED' ||
        rec.publicationStatus === 'CANONICAL' ||
        rec.countryCode === 'RS'));

  const isPrivateStorageRef =
    directImg.startsWith('recommendation-media/') ||
    directImg.startsWith('/recommendation-media/') ||
    directImg.startsWith('recommendations/') ||
    directImg.startsWith('/recommendations/');

  if (
    !isDraftFallbackImg &&
    isPublishedOrApproved &&
    (!targetCountry || !isAssetForeignToCountry(directImg, targetCountry))
  ) {
    if (isPrivateStorageRef) {
      return {
        src: STUDIO_NEUTRAL_MEDIA.landscapeCard,
        isApprovedMedia: true,
        privateStoragePath: directImg,
      };
    }
    if (directImg.startsWith('/') || directImg.startsWith('https://')) {
      const resolvedDirect = getOptimizedImageUrl(directImg);
      if (resolvedDirect && (!targetCountry || !isAssetForeignToCountry(resolvedDirect, targetCountry))) {
        return { src: resolvedDirect, isApprovedMedia: true };
      }
    }
  }

  // Check draft media candidates for a safe, same-country local asset preview (strictly unapproved under Principle 40)
  const candidates = rec.metadata?.draft_import?.mediaCandidates;
  if (Array.isArray(candidates) && candidates.length > 0) {
    const firstUrl = String(candidates[0]?.url || '').trim();
    if (
      (firstUrl.startsWith('/assets/') || firstUrl.startsWith('/media/')) &&
      (!targetCountry || !isAssetForeignToCountry(firstUrl, targetCountry))
    ) {
      const resolvedCandidate = getOptimizedImageUrl(firstUrl);
      if (resolvedCandidate && (!targetCountry || !isAssetForeignToCountry(resolvedCandidate, targetCountry))) {
        return { src: resolvedCandidate, isApprovedMedia: false };
      }
    }
  }

  // Neutral, geographically unidentifiable editorial illustrations (strictly unapproved under Principle 40).
  // Never falls back to another country's photography.
  const neutralPool = STUDIO_NEUTRAL_MEDIA.recommendationPreviewPool;
  const cat = String(rec.category || '').toLowerCase();
  const idSeed = String(rec.id || rec.title || '0');
  let hash = 0;
  for (let i = 0; i < idSeed.length; i += 1) {
    hash = (hash * 31 + idSeed.charCodeAt(i)) >>> 0;
  }

  let preferredOffset = 0;
  if (cat.includes('nature') || cat.includes('mountain') || cat.includes('adventure') || cat.includes('travel')) {
    preferredOffset = 1;
  } else if (cat.includes('history') || cat.includes('culture') || cat.includes('heritage') || cat.includes('art')) {
    preferredOffset = 2;
  } else if (cat.includes('gastronomy') || cat.includes('wellbeing') || cat.includes('spa')) {
    preferredOffset = 3;
  }

  const numericMatch = idSeed.match(/(\d+)$/);
  const numericStep = numericMatch ? parseInt(numericMatch[1], 10) - 1 : hash;
  const idx = (preferredOffset + Math.abs(numericStep)) % neutralPool.length;
  return { src: neutralPool[idx], isApprovedMedia: false };
}

export function getRecommendationAttentionFlag(
  rec: Recommendation,
  activeCountryCode?: string
): string | null {
  const hasCoords =
    Boolean(rec.coordinates && typeof rec.coordinates.lat === 'number' && typeof rec.coordinates.lng === 'number') ||
    (typeof (rec as any).latitude === 'number' && typeof (rec as any).longitude === 'number');
  if (!hasCoords) return 'Missing location';

  const media = getStudioCardPreviewMedia(rec as any, activeCountryCode || rec.countryCode);
  if (!media.isApprovedMedia) return 'Photo pending review';

  if (!String(rec.shortDescription || '').trim()) return 'Missing summary';
  return null;
}

// ============================================================================
// Thin Supabase RPC Adapters for Package 2A.3d Self-Service RPCs
// ============================================================================
export interface SupabaseRpcClientLike {
  rpc: (fn: string, params?: Record<string, unknown>) => Promise<{ data: any; error: any }>;
}

export async function upsertCountryDraftSetupViaSupabase(
  supabase: SupabaseRpcClientLike,
  country: {
    code: string;
    slug?: string;
    name_en: string;
    name_local?: string;
    currency_code: string;
    phone_prefix?: string;
    default_locale: string;
    is_test_country?: boolean;
    config?: Record<string, unknown>;
  },
  serviceAreas: WizardServiceAreaDraft[]
) {
  const { data, error } = await supabase.rpc('idemo_upsert_country_draft_setup_secure', {
    p_country: country,
    p_service_areas: serviceAreas,
  });
  if (error) return { success: false, error: error.message || 'COUNTRY_SETUP_FAILED' };
  return data;
}

export interface CountryTeamRosterMember {
  auth_user_id: string;
  email: string;
  display_name: string;
  assigned_role: CountryStudioTeamRole | 'country_super_admin';
  can_publish_public: boolean;
  is_active: boolean;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export async function listCountryTeamMembersViaSupabase(
  supabase: SupabaseRpcClientLike,
  countryCode: string
): Promise<{
  success: boolean;
  members: CountryTeamRosterMember[];
  sentInvitations: PersistedSentInvitation[];
  error?: string;
}> {
  const { data, error } = await supabase.rpc('idemo_list_country_team_members_secure', {
    p_country_code: String(countryCode || '').trim().toUpperCase(),
  });
  if (error) return { success: false, members: [], sentInvitations: [], error: error.message };
  return {
    success: Boolean(data?.success),
    members: Array.isArray(data?.members) ? data.members : [],
    sentInvitations: Array.isArray(data?.sent_invitations) ? data.sent_invitations : [],
    error: data?.error,
  };
}

export async function listCountryServiceAreasViaSupabase(
  supabase: SupabaseRpcClientLike,
  countryCode: string
): Promise<{ success: boolean; serviceAreas: WizardServiceAreaDraft[]; error?: string }> {
  const { data, error } = await supabase.rpc('idemo_list_country_service_areas_secure', {
    p_country_code: String(countryCode || '').trim().toUpperCase(),
  });
  if (error) return { success: false, serviceAreas: [], error: error.message };
  return {
    success: Boolean(data?.success),
    serviceAreas: Array.isArray(data?.service_areas) ? data.service_areas : [],
    error: data?.error,
  };
}

export async function getCountryReadinessSummaryViaSupabase(
  supabase: SupabaseRpcClientLike,
  countryCode: string
): Promise<CountryPersistedReadinessSummary | null> {
  const { data, error } = await supabase.rpc('idemo_get_country_readiness_summary_secure', {
    p_country_code: String(countryCode || '').trim().toUpperCase(),
  });
  if (error || !data?.success) {
    return null;
  }
  return {
    success: true,
    country_exists: Boolean(data.country_exists),
    country_code: String(data.country_code || countryCode).toUpperCase(),
    name_en: data.name_en,
    name_local: data.name_local,
    currency_code: data.currency_code,
    default_locale: data.default_locale,
    phone_prefix: data.phone_prefix ?? null,
    public_launch_status: data.public_launch_status,
    allow_franchise_direct_publish: Boolean(data.allow_franchise_direct_publish),
    is_test_country: Boolean(data.is_test_country),
    service_areas_count: Number(data.service_areas_count ?? 0),
    recommendations_total: Number(data.recommendations_total ?? 0),
    recommendations_draft: Number(data.recommendations_draft ?? 0),
    recommendations_published: Number(data.recommendations_published ?? 0),
    recommendations_missing_approved_media: Number(data.recommendations_missing_approved_media ?? 0),
    mandatory_roots_count: Number(data.mandatory_roots_count ?? 0),
    roots_collection_exists: Boolean(data.roots_collection_exists),
    roots_collection_member_count: Number(data.roots_collection_member_count ?? 0),
    roots_collection_raw_count:
      data.roots_collection_raw_count !== undefined && data.roots_collection_raw_count !== null
        ? Number(data.roots_collection_raw_count)
        : undefined,
    // Fail closed: require explicit database boolean roots_collection_integrity_valid === true
    roots_collection_integrity_valid: data.roots_collection_integrity_valid === true,
    team_active_count: Number(data.team_active_count ?? 0),
    team_revoked_count: Number(data.team_revoked_count ?? 0),
    team_sent_invitations_count: Number(data.team_sent_invitations_count ?? 0),
    team_publishing_enabled_count: Number(data.team_publishing_enabled_count ?? 0),
    // Additive Mandatory Country Media Standard fields (fail closed if missing)
    required_approved_media_count: Number(data.required_approved_media_count ?? 30),
    approved_media_count: Number(data.approved_media_count ?? 0),
    approved_distinct_media_count: Number(data.approved_distinct_media_count ?? 0),
    roots_approved_media_count: Number(data.roots_approved_media_count ?? 0),
    media_missing_url_count: Number(data.media_missing_url_count ?? 0),
    media_placeholder_count: Number(data.media_placeholder_count ?? 0),
    media_foreign_country_count: Number(data.media_foreign_country_count ?? 0),
    media_duplicate_count: Number(data.media_duplicate_count ?? 0),
    media_missing_human_approval_count: Number(data.media_missing_human_approval_count ?? 0),
    media_missing_provenance_count: Number(data.media_missing_provenance_count ?? 0),
    country_activation_media_ready: data.country_activation_media_ready === true,
    missing_media_recommendations: Array.isArray(data.missing_media_recommendations)
      ? data.missing_media_recommendations.map((m: any) => ({
          source_id: String(m?.source_id || ''),
          title_en: String(m?.title_en || m?.source_id || ''),
          mandatory_roots: Boolean(m?.mandatory_roots),
          issue_code: (m?.issue_code || 'MISSING_PHOTO') as CountryMediaIssueCode,
          issue_summary: String(m?.issue_summary || 'Hero photograph requires review'),
        }))
      : [],
    media_standard_blocking_reasons: Array.isArray(data.media_standard_blocking_reasons)
      ? data.media_standard_blocking_reasons.map((r: any) => String(r))
      : [],
    translations_complete_count: Number(data.translations_complete_count ?? 0),
    translations_required_count: Number(data.translations_required_count ?? 30),
    translations_ready: data.translations_ready === true,
    missing_translation_recommendations: Array.isArray(data.missing_translation_recommendations)
      ? data.missing_translation_recommendations.map((m: any) => ({
          source_id: String(m?.source_id || ''),
          title_en: String(m?.title_en || m?.source_id || ''),
          missing_languages: Array.isArray(m?.missing_languages)
            ? m.missing_languages.map((l: any) => String(l))
            : [],
        }))
      : [],
    latest_published_release:
      data.latest_published_release && typeof data.latest_published_release === 'object'
        ? {
            id: String(data.latest_published_release.id || ''),
            package_version: String(data.latest_published_release.package_version || ''),
            sha256: String(data.latest_published_release.sha256 || ''),
            published_at: String(data.latest_published_release.published_at || ''),
            recommendation_count: Number(data.latest_published_release.recommendation_count ?? 0),
            release_notes: data.latest_published_release.release_notes
              ? String(data.latest_published_release.release_notes)
              : undefined,
          }
        : null,
    country_activation_ready: data.country_activation_ready === true,
    blocking_reasons: Array.isArray(data.blocking_reasons)
      ? data.blocking_reasons.map((r: any) => String(r))
      : [],
  };
}

export interface ServerCountryReleaseRecord {
  id: string;
  country_code: string;
  destination_id: string;
  destination_name?: string | null;
  package_version: string;
  status: 'PREPARING' | 'ACTIVE' | 'SUPERSEDED' | 'ROLLED_BACK' | 'FAILED';
  sha256: string;
  package_size_bytes?: number;
  recommendation_count: number;
  collection_count: number;
  partner_count: number;
  release_notes?: string | null;
  published_at?: string | null;
  rolled_back_at?: string | null;
  failure_reason?: string | null;
  created_at?: string | null;
}

function normalizeManifestStatus(raw: unknown): ServerCountryReleaseRecord['status'] {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'published' || s === 'active') return 'ACTIVE';
  if (s === 'superseded') return 'SUPERSEDED';
  if (s === 'rolled_back') return 'ROLLED_BACK';
  if (s === 'failed') return 'FAILED';
  return 'PREPARING';
}

export async function listCountryReleasesViaSupabase(
  supabase: SupabaseRpcClientLike,
  countryCode: string
): Promise<{ success: boolean; releases: ServerCountryReleaseRecord[]; error?: string }> {
  try {
    const { data, error } = await supabase.rpc('idemo_list_country_releases_secure', {
      p_country_code: String(countryCode || '').trim().toUpperCase(),
    });
    if (error) {
      return { success: false, releases: [], error: error.message || 'LIST_RELEASES_FAILED' };
    }
    const rawList = Array.isArray(data?.releases) ? data.releases : [];
    const releases: ServerCountryReleaseRecord[] = rawList.map((row: any) => ({
      id: String(row?.id || ''),
      country_code: String(row?.country_code || countryCode).toUpperCase(),
      destination_id: String(row?.destination_id || ''),
      destination_name: row?.destination_name ?? null,
      package_version: String(row?.package_version || '1.0.0'),
      status: normalizeManifestStatus(row?.status),
      sha256: String(row?.sha256 || ''),
      package_size_bytes: Number(row?.package_size_bytes ?? 0),
      recommendation_count: Number(row?.recommendation_count ?? row?.item_count?.recommendations ?? 0),
      collection_count: Number(row?.collection_count ?? row?.item_count?.collections ?? 0),
      partner_count: Number(row?.partner_count ?? row?.item_count?.partners ?? 0),
      release_notes: row?.release_notes ?? null,
      published_at: row?.published_at ?? null,
      rolled_back_at: row?.rolled_back_at ?? null,
      failure_reason: row?.failure_reason ?? null,
      created_at: row?.created_at ?? null,
    }));
    return {
      success: Boolean(data?.success),
      releases,
      error: data?.error,
    };
  } catch (err: any) {
    return { success: false, releases: [], error: String(err?.message || 'LIST_RELEASES_ERROR') };
  }
}

export interface ServerCountryEditorialCollectionRow {
  id: string;
  country_code: string;
  slug: string;
  category?: string | null;
  presentation_mode?: string | null;
  sort_order?: number | null;
  hero_image?: string | null;
  recommendation_ids: string[];
  translations: Record<string, any>;
  is_published: boolean;
}

export async function listCountryEditorialCollectionsViaSupabase(
  supabase: any,
  countryCode: string
): Promise<{ success: boolean; collections: ServerCountryEditorialCollectionRow[]; error?: string }> {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (!supabase || typeof supabase.from !== 'function' || !cc) {
    return { success: false, collections: [], error: 'SUPABASE_OR_COUNTRY_UNAVAILABLE' };
  }
  try {
    const { data, error } = await supabase
      .from('editorial_collections')
      .select('id, country_code, slug, category, presentation_mode, sort_order, hero_image, recommendation_ids, translations, is_published')
      .eq('country_code', cc)
      .order('sort_order', { ascending: true });

    if (error) {
      return { success: false, collections: [], error: error.message || 'LIST_COLLECTIONS_FAILED' };
    }

    const rows: ServerCountryEditorialCollectionRow[] = (Array.isArray(data) ? data : []).map((row: any) => ({
      id: String(row?.id || ''),
      country_code: String(row?.country_code || cc).toUpperCase(),
      slug: String(row?.slug || row?.id || ''),
      category: row?.category ?? null,
      presentation_mode: row?.presentation_mode ?? null,
      sort_order: typeof row?.sort_order === 'number' ? row.sort_order : 10,
      hero_image: row?.hero_image ?? null,
      recommendation_ids: Array.isArray(row?.recommendation_ids) ? row.recommendation_ids.map(String) : [],
      translations: row?.translations && typeof row.translations === 'object' ? row.translations : {},
      is_published: Boolean(row?.is_published),
    }));

    return { success: true, collections: rows };
  } catch (err: any) {
    return { success: false, collections: [], error: String(err?.message || 'LIST_COLLECTIONS_ERROR') };
  }
}

export async function updateCountryPresentationConfigViaSupabase(
  supabase: SupabaseRpcClientLike,
  countryCode: string,
  configPatch: Record<string, unknown>,
  privateEscapesEnabled?: boolean
): Promise<{ success: boolean; error?: string; config?: Record<string, unknown> }> {
  try {
    const { data, error } = await supabase.rpc('idemo_update_country_presentation_config_secure', {
      p_country_code: String(countryCode || '').trim().toUpperCase(),
      p_config_patch: configPatch,
      ...(typeof privateEscapesEnabled === 'boolean'
        ? { p_private_escapes_enabled: privateEscapesEnabled }
        : {}),
    });
    if (error) {
      return { success: false, error: error.message || 'UPDATE_CONFIG_FAILED' };
    }
    return {
      success: Boolean(data?.success),
      error: data?.error || data?.message,
      config: data?.config,
    };
  } catch (err: any) {
    return { success: false, error: String(err?.message || 'UPDATE_CONFIG_ERROR') };
  }
}

export async function publishCountryReleaseViaEdgeFunction(
  supabase: any,
  params: {
    countryCode: string;
    packageVersion: string;
    releaseNotes: string;
    activateCountry?: boolean;
  }
): Promise<{
  success: boolean;
  releaseId?: string;
  packageVersion?: string;
  sha256?: string;
  promotedAssets?: number;
  blockingReasons?: string[];
  error?: string;
  message?: string;
}> {
  const baseUrl = resolveSupabaseEdgeBaseUrl(supabase);
  const accessToken = await getCallerAccessToken(supabase);
  const anonKey = String((import.meta as any)?.env?.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!baseUrl || !accessToken) {
    return {
      success: false,
      error: 'SESSION_OR_ENDPOINT_UNAVAILABLE',
      message: 'Sign in with a verified Creator or entitled Country Super Admin session to publish a country release.',
    };
  }
  try {
    const resp = await fetch(`${baseUrl}/functions/v1/editorial_workflow_engine/country-releases/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...(anonKey ? { apikey: anonKey } : {}),
      },
      body: JSON.stringify({
        country_code: params.countryCode.trim().toUpperCase(),
        package_version: params.packageVersion.trim(),
        release_notes: params.releaseNotes.trim(),
        activate_country: params.activateCountry !== false,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.success) {
      return {
        success: true,
        releaseId: data.release_id,
        packageVersion: data.package_version,
        sha256: data.sha256,
        promotedAssets: Number(data.promoted_assets ?? 0),
      };
    }
    return {
      success: false,
      error: String(data?.error || `HTTP_${resp.status}`),
      message: String(data?.message || data?.error || 'Server rejected country release publication.'),
      blockingReasons: Array.isArray(data?.blocking_reasons) ? data.blocking_reasons : undefined,
    };
  } catch (err: any) {
    return {
      success: false,
      error: 'NETWORK_ERROR',
      message: String(err?.message || 'Could not reach server publication engine.'),
    };
  }
}

export async function rollbackCountryReleaseViaEdgeFunction(
  supabase: any,
  params: {
    countryCode: string;
    targetReleaseId?: string;
    reason?: string;
  }
): Promise<{
  success: boolean;
  restoredReleaseId?: string;
  restoredVersion?: string;
  error?: string;
  message?: string;
}> {
  const baseUrl = resolveSupabaseEdgeBaseUrl(supabase);
  const accessToken = await getCallerAccessToken(supabase);
  const anonKey = String((import.meta as any)?.env?.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!baseUrl || !accessToken) {
    return {
      success: false,
      error: 'SESSION_OR_ENDPOINT_UNAVAILABLE',
      message: 'Sign in with a verified Creator or entitled Country Super Admin session to roll back a release.',
    };
  }
  try {
    const resp = await fetch(`${baseUrl}/functions/v1/editorial_workflow_engine/country-releases/rollback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...(anonKey ? { apikey: anonKey } : {}),
      },
      body: JSON.stringify({
        country_code: params.countryCode.trim().toUpperCase(),
        target_release_id: params.targetReleaseId || null,
        reason: params.reason || 'Creator rollback via Studio Publishing Console',
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.success) {
      return {
        success: true,
        restoredReleaseId: data.restored_release_id,
        restoredVersion: data.restored_version,
      };
    }
    return {
      success: false,
      error: String(data?.error || `HTTP_${resp.status}`),
      message: String(data?.message || data?.error || 'Server rejected release rollback.'),
    };
  } catch (err: any) {
    return {
      success: false,
      error: 'NETWORK_ERROR',
      message: String(err?.message || 'Could not reach server rollback engine.'),
    };
  }
}

export async function stagePublishedRecommendationRevisionViaSupabase(
  supabase: SupabaseRpcClientLike,
  countryCode: string,
  sourceId: string,
  revisionPatch: Record<string, unknown>,
  reason: string
): Promise<{ success: boolean; error?: string; message?: string }> {
  try {
    const { data, error } = await supabase.rpc('idemo_stage_published_recommendation_revision_secure', {
      p_country_code: String(countryCode || '').trim().toUpperCase(),
      p_source_id: String(sourceId || '').trim(),
      p_revision_patch: revisionPatch,
      p_reason: reason.trim() || 'Controlled editorial revision',
    });
    if (error) {
      return { success: false, error: error.message || 'STAGE_REVISION_FAILED' };
    }
    return {
      success: Boolean(data?.success),
      error: data?.error,
      message: data?.message,
    };
  } catch (err: any) {
    return { success: false, error: String(err?.message || 'STAGE_REVISION_ERROR') };
  }
}

function resolveSupabaseEdgeBaseUrl(supabase: any): string {
  const envUrl = String((import.meta as any)?.env?.VITE_SUPABASE_URL || '').trim();
  const clientUrl = String(supabase?.supabaseUrl || '').trim();
  return (envUrl || clientUrl).replace(/\/+$/, '');
}

async function getCallerAccessToken(supabase: any): Promise<string | null> {
  try {
    const res = await supabase?.auth?.getSession?.();
    return res?.data?.session?.access_token || null;
  } catch {
    return null;
  }
}

export interface ServerInviteDispatchResult {
  success: boolean;
  status: 'sent' | 'prepared' | 'already_registered' | 'error';
  email: string;
  assigned_role?: CountryStudioTeamRole;
  sent_at?: string;
  error?: string;
  message?: string;
}

/**
 * Invokes the Super-Admin-authorised server-side Supabase Edge Function
 * (`studio_country_team_invite`) using the caller's Bearer JWT.
 * Privileged credentials NEVER touch the browser.
 */
export async function dispatchCountryTeamInvitationViaEdgeFunction(
  supabase: any,
  params: {
    countryCode: string;
    email: string;
    displayName: string;
    assignedRole: CountryStudioTeamRole;
  }
): Promise<ServerInviteDispatchResult> {
  const baseUrl = resolveSupabaseEdgeBaseUrl(supabase);
  const accessToken = await getCallerAccessToken(supabase);
  const anonKey = String((import.meta as any)?.env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const email = params.email.trim().toLowerCase();

  if (!baseUrl || !accessToken) {
    return {
      success: false,
      status: 'prepared',
      email,
      error: 'SESSION_OR_ENDPOINT_UNAVAILABLE',
      message: 'Invitation prepared locally. Sign in with an active Super Admin session to dispatch.',
    };
  }

  try {
    const resp = await fetch(`${baseUrl}/functions/v1/studio_country_team_invite`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...(anonKey ? { apikey: anonKey } : {}),
      },
      body: JSON.stringify({
        action: 'dispatch',
        country_code: params.countryCode.trim().toUpperCase(),
        email,
        display_name: params.displayName.trim(),
        assigned_role: params.assignedRole,
        can_publish_public: false,
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.success && data?.status === 'sent') {
      return {
        success: true,
        status: 'sent',
        email,
        assigned_role: params.assignedRole,
        sent_at: data.sent_at,
        message: data.message,
      };
    }

    if (resp.status === 409 || data?.error === 'USER_ALREADY_REGISTERED') {
      return {
        success: false,
        status: 'already_registered',
        email,
        error: data?.error || 'USER_ALREADY_REGISTERED',
        message: data?.message,
      };
    }

    // 400/401/403 are hard policy/auth rejections — do not stage as prepared
    if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
      return {
        success: false,
        status: 'error',
        email,
        error: data?.error || 'INVITE_REJECTED',
        message: data?.message || 'Invitation was rejected by server policy.',
      };
    }

    // Delivery provider unavailable (502/503/504) -> honestly keep as Prepared
    return {
      success: false,
      status: 'prepared',
      email,
      error: data?.error || 'DELIVERY_UNAVAILABLE',
      message:
        data?.message ||
        'The email delivery service is temporarily unavailable. This invitation is saved as Prepared so you can retry sending.',
    };
  } catch {
    return {
      success: false,
      status: 'prepared',
      email,
      error: 'NETWORK_UNAVAILABLE',
      message:
        'Could not reach the server invitation service. Saved as Prepared so you can send once connected.',
    };
  }
}

export async function cancelCountryTeamInvitationViaEdgeFunction(
  supabase: any,
  countryCode: string,
  email: string
): Promise<{ success: boolean; error?: string }> {
  const baseUrl = resolveSupabaseEdgeBaseUrl(supabase);
  const accessToken = await getCallerAccessToken(supabase);
  const anonKey = String((import.meta as any)?.env?.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!baseUrl || !accessToken) {
    return { success: false, error: 'SESSION_OR_ENDPOINT_UNAVAILABLE' };
  }
  try {
    const resp = await fetch(`${baseUrl}/functions/v1/studio_country_team_invite`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...(anonKey ? { apikey: anonKey } : {}),
      },
      body: JSON.stringify({
        action: 'cancel',
        country_code: countryCode.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
      }),
    });
    const data = await resp.json().catch(() => ({}));
    return { success: Boolean(resp.ok && data?.success), error: data?.error };
  } catch (err: any) {
    return { success: false, error: err?.message || 'NETWORK_ERROR' };
  }
}

// ============================================================================
// Read-Only Backend Capability Probe (Safe Degradation Before SQL/Edge Deploy)
// ============================================================================
export interface Studio2a3BackendCapabilities {
  checked: boolean;
  countrySetupRpcReady: boolean;
  draftImportRpcReady: boolean;
  teamProvisioningRpcReady: boolean;
  readinessRpcReady: boolean;
  teamInviteFunctionReady: boolean;
}

export const DEFAULT_UNDEPLOYED_2A3_CAPABILITIES: Studio2a3BackendCapabilities = {
  checked: false,
  countrySetupRpcReady: false,
  draftImportRpcReady: false,
  teamProvisioningRpcReady: false,
  readinessRpcReady: false,
  teamInviteFunctionReady: false,
};

export function isMissingBackendFunctionError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as { code?: string; status?: number; message?: string; details?: string };
  const code = String(errObj.code || '').toUpperCase();
  const status = Number(errObj.status || 0);
  const msg = `${errObj.message || ''} ${errObj.details || ''} ${typeof error === 'string' ? error : ''}`.toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    status === 404 ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('not mapped')
  );
}

const backendProbeCache = new WeakMap<object, Promise<Studio2a3BackendCapabilities>>();

async function probeReadOnlyRpcExists(
  supabase: SupabaseRpcClientLike,
  fnName: string,
  params: Record<string, unknown>
): Promise<boolean> {
  try {
    const { error } = await supabase.rpc(fnName, params);
    if (!error) return true;
    return !isMissingBackendFunctionError(error);
  } catch (err) {
    return !isMissingBackendFunctionError(err);
  }
}

async function probeInviteEdgeFunctionExists(supabase: any): Promise<boolean> {
  const baseUrl = resolveSupabaseEdgeBaseUrl(supabase);
  if (!baseUrl) return false;
  try {
    const resp = await fetch(`${baseUrl}/functions/v1/studio_country_team_invite`, {
      method: 'OPTIONS',
    });
    return resp.status === 200 || resp.status === 204;
  } catch {
    return false;
  }
}

/**
 * Safely checks (read-only, zero mutations, zero emails) which Package 2A.3
 * database RPCs and server-side Edge Functions are deployed in the active backend.
 * Actions whose required backend functions are not yet deployed stay disabled.
 */
export function probeStudio2a3BackendAvailability(
  supabase: any
): Promise<Studio2a3BackendCapabilities> {
  if (!supabase || typeof supabase.rpc !== 'function') {
    return Promise.resolve({
      checked: true,
      countrySetupRpcReady: false,
      draftImportRpcReady: false,
      teamProvisioningRpcReady: false,
      readinessRpcReady: false,
      teamInviteFunctionReady: false,
    });
  }

  const cached = backendProbeCache.get(supabase);
  if (cached) return cached;

  const promise = (async (): Promise<Studio2a3BackendCapabilities> => {
    const [
      countrySetupRpcReady,
      draftImportRpcReady,
      teamProvisioningRpcReady,
      readinessRpcReady,
      teamInviteFunctionReady,
    ] = await Promise.all([
      probeReadOnlyRpcExists(supabase, 'idemo_list_country_service_areas_secure', {
        p_country_code: 'RS',
      }),
      probeReadOnlyRpcExists(supabase, 'idemo_preview_country_draft_import_secure', {
        p_country_code: 'RS',
        p_payload: {},
        p_import_mode: 'single_test',
      }),
      probeReadOnlyRpcExists(supabase, 'idemo_list_country_team_members_secure', {
        p_country_code: 'RS',
      }),
      probeReadOnlyRpcExists(supabase, 'idemo_get_country_readiness_summary_secure', {
        p_country_code: 'RS',
      }),
      probeInviteEdgeFunctionExists(supabase),
    ]);

    return {
      checked: true,
      countrySetupRpcReady,
      draftImportRpcReady,
      teamProvisioningRpcReady,
      readinessRpcReady,
      teamInviteFunctionReady,
    };
  })();

  backendProbeCache.set(supabase, promise);
  return promise;
}

// ============================================================================
// Automated Country Onboarding Package Extractor & Inline Correction Helpers
// (Governance 1.2 — Frontend-only enhancement; never fabricates factual data)
// ============================================================================

export interface ExtractedPackageRegion {
  /** Exact original serviceAreaId preserved verbatim from the uploaded package */
  code: string;
  /** Editable human-readable English region name */
  name_en: string;
  /** Editable local region name */
  name_sr: string;
  /** Number of recommendations in the uploaded package referencing this serviceAreaId */
  recommendationCount: number;
  /** Recommendation keys referencing this region */
  recommendationKeys: string[];
  /** Whether this region already exists in the current draft/database */
  matchStatus: 'existing' | 'new';
  /** Whether names came from an additive serviceAreas array in the JSON */
  suppliedByMetadata: boolean;
}

export interface CountryPackageExtractionResult {
  ok: boolean;
  error?: string;
  countryCode: string;
  totalRecommendations: number;
  mandatoryRootsCount: number;
  regions: ExtractedPackageRegion[];
  existingMatchedCount: number;
  newRegionsCount: number;
  unmappedRecommendationKeys: string[];
  duplicateRecommendationKeys: string[];
  hasAdditiveServiceAreas: boolean;
}

const REGION_LOWERCASE_CONNECTORS = new Set([
  'and',
  'of',
  'the',
  'in',
  'on',
  'de',
  'del',
  'della',
  'di',
  'da',
  'la',
  'las',
  'los',
  'el',
  'y',
  'e',
  'et',
  'du',
  'des',
  'i',
  'u',
  'na',
]);

/**
 * Deterministically converts a serviceAreaId code (such as "sa-es-costa-del-sol"
 * or "es_basque_country") into a clean, human-readable region name while never
 * mutating the underlying serviceAreaId code itself.
 */
export function humanizeServiceAreaCode(code: string, countryCode?: string): string {
  const raw = String(code || '').trim();
  if (!raw) return '';
  const cc = String(countryCode || '').trim().toLowerCase();

  let stripped = raw;
  if (cc) {
    const saCountryPrefix = new RegExp(`^sa[-_]${cc}[-_]`, 'i');
    const countryPrefix = new RegExp(`^${cc}[-_]`, 'i');
    if (saCountryPrefix.test(stripped) && stripped.replace(saCountryPrefix, '').trim()) {
      stripped = stripped.replace(saCountryPrefix, '');
    } else if (countryPrefix.test(stripped) && stripped.replace(countryPrefix, '').trim()) {
      stripped = stripped.replace(countryPrefix, '');
    }
  }
  if (/^sa[-_]/i.test(stripped) && stripped.replace(/^sa[-_]/i, '').trim()) {
    stripped = stripped.replace(/^sa[-_]/i, '');
  }

  const words = stripped
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  if (words.length === 0) return raw;

  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && REGION_LOWERCASE_CONNECTORS.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Extracts and previews regions from an IDEMO-country-draft-v1 JSON package
 * (with optional additive serviceAreas metadata) without mutating the payload
 * or fabricating any factual data.
 */
export function extractRegionsFromCountryPackage(
  rawJsonText: string,
  expectedCountryCode: string,
  existingAreas: WizardServiceAreaDraft[] = []
): CountryPackageExtractionResult {
  const expectedCc = String(expectedCountryCode || '').trim().toUpperCase();
  const baseFail = (error: string): CountryPackageExtractionResult => ({
    ok: false,
    error,
    countryCode: expectedCc,
    totalRecommendations: 0,
    mandatoryRootsCount: 0,
    regions: [],
    existingMatchedCount: 0,
    newRegionsCount: 0,
    unmappedRecommendationKeys: [],
    duplicateRecommendationKeys: [],
    hasAdditiveServiceAreas: false,
  });

  if (!String(rawJsonText || '').trim()) {
    return baseFail('The selected file is empty. Upload an IDEMO-country-draft-v1 JSON file.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    return baseFail(
      'This file could not be read as valid JSON. Check for formatting syntax errors and try again.'
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return baseFail('Country packages must be a JSON object using the IDEMO-country-draft-v1 format.');
  }

  const obj = parsed as Record<string, unknown>;

  if (
    'members' in obj ||
    'team' in obj ||
    'studioTeam' in obj ||
    'studio_team' in obj ||
    'credentials' in obj ||
    'passwords' in obj
  ) {
    return baseFail(
      'Team or credential details cannot be included inside a country editorial package. Invite team members separately on Step 4 (Team & access).'
    );
  }

  if (String(obj.format || '').trim() !== 'IDEMO-country-draft-v1') {
    return baseFail(
      'Unsupported file format. Upload a country package with format "IDEMO-country-draft-v1".'
    );
  }

  const mode = String(obj.mode || '').trim().toLowerCase();
  if (mode !== 'draft') {
    return baseFail('Only private draft packages (mode: "draft") can be uploaded in Studio.');
  }

  const payloadCc = String(obj.countryCode || '').trim().toUpperCase();
  if (!payloadCc) {
    return baseFail('This package does not specify a countryCode.');
  }
  if (expectedCc && payloadCc !== expectedCc) {
    return baseFail(
      `Country mismatch: this file is prepared for ${payloadCc}, but the active wizard country is ${expectedCc}. Switch to ${payloadCc} or upload the ${expectedCc} package.`
    );
  }

  const recs = Array.isArray(obj.recommendations) ? obj.recommendations : [];
  if (recs.length === 0) {
    return baseFail('This country package does not contain any recommendations.');
  }

  // Optional additive serviceAreas metadata map (keyed by lowercased code)
  const metadataByCode = new Map<
    string,
    { code: string; name_en?: string; name_local?: string }
  >();
  const hasAdditiveServiceAreas = Array.isArray(obj.serviceAreas) && obj.serviceAreas.length > 0;
  if (Array.isArray(obj.serviceAreas)) {
    for (const rawArea of obj.serviceAreas) {
      if (!rawArea || typeof rawArea !== 'object' || Array.isArray(rawArea)) continue;
      const entry = rawArea as Record<string, unknown>;
      const rawCode = String(entry.code ?? entry.serviceAreaId ?? entry.id ?? '').trim();
      if (!rawCode) continue;
      const nameEn = String(entry.name_en ?? entry.nameEn ?? entry.name ?? '').trim();
      const nameLocal = String(
        entry.name_local ?? entry.nameLocal ?? entry.name_sr ?? entry.nameSr ?? ''
      ).trim();
      metadataByCode.set(rawCode.toLowerCase(), {
        code: rawCode,
        name_en: nameEn || undefined,
        name_local: nameLocal || undefined,
      });
    }
  }

  const existingByLower = new Map<string, WizardServiceAreaDraft>();
  for (const area of existingAreas) {
    const k = String(area.code || '').trim().toLowerCase();
    if (k) existingByLower.set(k, area);
  }

  // Extract unique serviceAreaId values in deterministic encounter order
  const areaOrder: string[] = [];
  const areaExactCode = new Map<string, string>();
  const areaRecKeys = new Map<string, string[]>();
  const unmappedRecommendationKeys: string[] = [];
  const seenRecKeys = new Set<string>();
  const duplicateRecommendationKeys: string[] = [];
  let mandatoryRootsCount = 0;

  recs.forEach((rawItem, idx) => {
    const item = (rawItem && typeof rawItem === 'object' ? rawItem : {}) as Record<string, unknown>;
    const recKey = String(item.key || `#${idx + 1}`).trim();
    if (item.mandatoryRoots === true) mandatoryRootsCount += 1;

    if (item.key) {
      const normalizedKey = String(item.key).trim();
      if (seenRecKeys.has(normalizedKey)) {
        duplicateRecommendationKeys.push(normalizedKey);
      } else {
        seenRecKeys.add(normalizedKey);
      }
    }

    const saRaw = String(item.serviceAreaId || '').trim();
    if (!saRaw) {
      unmappedRecommendationKeys.push(recKey);
      return;
    }

    const saLower = saRaw.toLowerCase();
    if (!areaExactCode.has(saLower)) {
      areaOrder.push(saLower);
      areaExactCode.set(saLower, saRaw);
      areaRecKeys.set(saLower, []);
    }
    areaRecKeys.get(saLower)!.push(recKey);
  });

  // Also include any additive serviceAreas entries that did not appear on recommendations yet
  for (const [saLower, meta] of metadataByCode.entries()) {
    if (!areaExactCode.has(saLower)) {
      areaOrder.push(saLower);
      areaExactCode.set(saLower, meta.code);
      areaRecKeys.set(saLower, []);
    }
  }

  // Build preview list and guarantee unique English names across extracted regions
  const usedNamesLower = new Set<string>();
  for (const ex of existingAreas) {
    const n = String(ex.name_en || '').trim().toLowerCase();
    if (n) usedNamesLower.add(n);
  }

  const regions: ExtractedPackageRegion[] = [];
  let existingMatchedCount = 0;
  let newRegionsCount = 0;

  for (const saLower of areaOrder) {
    const exactCode = areaExactCode.get(saLower)!;
    const recKeys = areaRecKeys.get(saLower) || [];
    const existing = existingByLower.get(saLower);
    const meta = metadataByCode.get(saLower);

    if (existing) {
      existingMatchedCount += 1;
      regions.push({
        code: existing.code,
        name_en: meta?.name_en || existing.name_en,
        name_sr: meta?.name_local || existing.name_sr || existing.name_en,
        recommendationCount: recKeys.length,
        recommendationKeys: recKeys,
        matchStatus: 'existing',
        suppliedByMetadata: Boolean(meta?.name_en || meta?.name_local),
      });
    } else {
      newRegionsCount += 1;
      let candidateNameEn = meta?.name_en || humanizeServiceAreaCode(exactCode, payloadCc);
      if (!candidateNameEn) candidateNameEn = exactCode;
      if (usedNamesLower.has(candidateNameEn.toLowerCase())) {
        candidateNameEn = `${candidateNameEn} (${exactCode})`;
      }
      usedNamesLower.add(candidateNameEn.toLowerCase());

      const candidateLocal = meta?.name_local || candidateNameEn;
      regions.push({
        code: exactCode,
        name_en: candidateNameEn,
        name_sr: candidateLocal,
        recommendationCount: recKeys.length,
        recommendationKeys: recKeys,
        matchStatus: 'new',
        suppliedByMetadata: Boolean(meta?.name_en || meta?.name_local),
      });
    }
  }

  return {
    ok: true,
    countryCode: payloadCc,
    totalRecommendations: recs.length,
    mandatoryRootsCount,
    regions,
    existingMatchedCount,
    newRegionsCount,
    unmappedRecommendationKeys,
    duplicateRecommendationKeys,
    hasAdditiveServiceAreas,
  };
}

/**
 * Merges reviewed extracted package regions into the wizard's active serviceAreas
 * list without creating duplicates and preserving exact original codes.
 */
export function mergeExtractedRegionsIntoServiceAreas(
  existingAreas: WizardServiceAreaDraft[],
  extractedRegions: ExtractedPackageRegion[]
): WizardServiceAreaDraft[] {
  const byLowerCode = new Map<string, WizardServiceAreaDraft>();
  const orderedCodes: string[] = [];

  for (const area of existingAreas) {
    const lower = String(area.code || '').trim().toLowerCase();
    if (!lower) continue;
    if (!byLowerCode.has(lower)) orderedCodes.push(lower);
    byLowerCode.set(lower, { ...area });
  }

  for (const reg of extractedRegions) {
    const exactCode = String(reg.code || '').trim();
    const lower = exactCode.toLowerCase();
    if (!lower) continue;
    const cleanNameEn = String(reg.name_en || '').trim() || exactCode;
    const cleanNameSr = String(reg.name_sr || '').trim() || cleanNameEn;

    if (byLowerCode.has(lower)) {
      const current = byLowerCode.get(lower)!;
      byLowerCode.set(lower, {
        ...current,
        name_en: cleanNameEn,
        name_sr: cleanNameSr,
      });
    } else {
      orderedCodes.push(lower);
      byLowerCode.set(lower, {
        code: exactCode,
        name_en: cleanNameEn,
        name_sr: cleanNameSr,
      });
    }
  }

  return orderedCodes.map((lower) => byLowerCode.get(lower)!);
}

/**
 * Computes how many recommendations in a loaded draft JSON reference each serviceAreaId
 * (keyed by lowercased serviceAreaId). Used to show counts per region and protect linked data.
 */
export function countRecommendationsByServiceArea(
  rawJsonText: string
): Record<string, { count: number; keys: string[] }> {
  const counts: Record<string, { count: number; keys: string[] }> = {};
  if (!String(rawJsonText || '').trim()) return counts;
  try {
    const parsed = JSON.parse(rawJsonText);
    const recs = Array.isArray(parsed?.recommendations) ? parsed.recommendations : [];
    for (const item of recs) {
      if (!item || typeof item !== 'object') continue;
      const sa = String((item as Record<string, unknown>).serviceAreaId || '')
        .trim()
        .toLowerCase();
      if (!sa) continue;
      if (!counts[sa]) counts[sa] = { count: 0, keys: [] };
      counts[sa].count += 1;
      const k = String((item as Record<string, unknown>).key || '').trim();
      if (k) counts[sa].keys.push(k);
    }
  } catch {
    // ignore malformed JSON
  }
  return counts;
}

export interface InlineRecommendationEditableFields {
  index: number;
  key: string;
  title: string;
  shortDescription: string;
  category: string;
  serviceAreaId: string;
  mandatoryRoots: boolean;
  lat: string;
  lng: string;
  hasForbiddenFields: boolean;
  hasInvalidMediaCandidates: boolean;
}

export interface InlineRecommendationPatch {
  key?: string;
  title?: string;
  shortDescription?: string;
  category?: string;
  serviceAreaId?: string;
  mandatoryRoots?: boolean;
  lat?: string;
  lng?: string;
  stripForbiddenFields?: boolean;
  removeInvalidMediaCandidates?: boolean;
}

const INLINE_FORBIDDEN_OVERRIDE_KEYS = [
  'is_published',
  'isPublished',
  'image_url',
  'imageUrl',
  'mediaApproval',
  'media_approval',
  'autoApproveMedia',
  'auto_approve_media',
];

function isSafeCandidateUrl(url: unknown): boolean {
  const s = String(url || '').trim();
  return (
    s.length > 0 &&
    !s.includes('..') &&
    (/^https:\/\/\S+$/.test(s) || /^\/assets\/[A-Za-z0-9_./-]+$/.test(s))
  );
}

/**
 * Inspects an individual recommendation inside the draft JSON by its key
 * without fabricating any missing factual fields (missing values stay blank).
 */
export function inspectDraftRecommendationByKey(
  rawJsonText: string,
  targetKey: string
): InlineRecommendationEditableFields | null {
  if (!String(rawJsonText || '').trim()) return null;
  try {
    const parsed = JSON.parse(rawJsonText);
    const recs = Array.isArray(parsed?.recommendations) ? parsed.recommendations : [];
    const trimmedTarget = String(targetKey || '').trim();
    const index = recs.findIndex(
      (r: any) => String(r?.key || '').trim() === trimmedTarget
    );
    if (index < 0) return null;
    const rec = recs[index] as Record<string, any>;
    const en = (rec.translations && typeof rec.translations === 'object' ? rec.translations.en : {}) || {};
    const latVal = rec.coordinates?.lat;
    const lngVal = rec.coordinates?.lng;
    const hasForbiddenFields = INLINE_FORBIDDEN_OVERRIDE_KEYS.some((k) => k in rec);
    const hasInvalidMediaCandidates =
      Array.isArray(rec.media) &&
      rec.media.some(
        (m: any) => !m || typeof m !== 'object' || Array.isArray(m) || !isSafeCandidateUrl(m.url)
      );

    return {
      index,
      key: String(rec.key ?? ''),
      title: String(en.title ?? ''),
      shortDescription: String(en.shortDescription ?? ''),
      category: String(rec.category ?? ''),
      serviceAreaId: String(rec.serviceAreaId ?? ''),
      mandatoryRoots: rec.mandatoryRoots === true,
      lat: typeof latVal === 'number' && Number.isFinite(latVal) ? String(latVal) : '',
      lng: typeof lngVal === 'number' && Number.isFinite(lngVal) ? String(lngVal) : '',
      hasForbiddenFields,
      hasInvalidMediaCandidates,
    };
  } catch {
    return null;
  }
}

/**
 * Applies explicit human-entered inline corrections to a single recommendation
 * inside the draft JSON string. Never fabricates coordinates, translations,
 * sources, or approved photos.
 */
export function applyInlineRecommendationPatch(
  rawJsonText: string,
  targetKey: string,
  patch: InlineRecommendationPatch
): { ok: boolean; updatedJson?: string; error?: string } {
  try {
    const parsed = JSON.parse(rawJsonText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.recommendations)) {
      return { ok: false, error: 'Unable to locate recommendations array in draft file.' };
    }
    const trimmedTarget = String(targetKey || '').trim();
    const index = parsed.recommendations.findIndex(
      (r: any) => String(r?.key || '').trim() === trimmedTarget
    );
    if (index < 0) {
      return { ok: false, error: `Could not locate recommendation "${targetKey}" in draft file.` };
    }

    const rec: Record<string, any> = { ...(parsed.recommendations[index] || {}) };

    if (patch.key !== undefined) {
      rec.key = patch.key.trim();
    }
    if (patch.category !== undefined) {
      rec.category = patch.category.trim() || null;
    }
    if (patch.serviceAreaId !== undefined) {
      rec.serviceAreaId = patch.serviceAreaId.trim() || null;
    }
    if (patch.mandatoryRoots !== undefined) {
      rec.mandatoryRoots = Boolean(patch.mandatoryRoots);
      if (rec.mandatoryRoots && !String(rec.pillar || '').trim()) {
        rec.pillar = 'ROOTS';
      }
    }
    if (patch.title !== undefined || patch.shortDescription !== undefined) {
      const translations =
        rec.translations && typeof rec.translations === 'object' ? { ...rec.translations } : {};
      const en =
        translations.en && typeof translations.en === 'object' ? { ...translations.en } : {};
      if (patch.title !== undefined) {
        en.title = patch.title.trim() || null;
      }
      if (patch.shortDescription !== undefined) {
        en.shortDescription = patch.shortDescription.trim() || null;
      }
      translations.en = en;
      rec.translations = translations;
    }
    if (patch.lat !== undefined || patch.lng !== undefined) {
      const currentCoords =
        rec.coordinates && typeof rec.coordinates === 'object' ? { ...rec.coordinates } : {};
      if (patch.lat !== undefined) {
        const cleanLat = patch.lat.trim();
        const parsedLat = cleanLat === '' ? null : Number(cleanLat);
        currentCoords.lat =
          parsedLat !== null && Number.isFinite(parsedLat) ? parsedLat : null;
      }
      if (patch.lng !== undefined) {
        const cleanLng = patch.lng.trim();
        const parsedLng = cleanLng === '' ? null : Number(cleanLng);
        currentCoords.lng =
          parsedLng !== null && Number.isFinite(parsedLng) ? parsedLng : null;
      }
      rec.coordinates = currentCoords;
    }
    if (patch.stripForbiddenFields) {
      for (const forbidden of INLINE_FORBIDDEN_OVERRIDE_KEYS) {
        delete rec[forbidden];
      }
    }
    if (patch.removeInvalidMediaCandidates && Array.isArray(rec.media)) {
      rec.media = rec.media.filter(
        (m: any) => m && typeof m === 'object' && !Array.isArray(m) && isSafeCandidateUrl(m.url)
      );
    }

    parsed.recommendations[index] = rec;
    return {
      ok: true,
      updatedJson: JSON.stringify(parsed, null, 2),
    };
  } catch {
    return { ok: false, error: 'Could not update draft JSON because of a formatting error.' };
  }
}

export interface ManualRecommendationFormInput {
  key?: string;
  title: string;
  shortDescription: string;
  longDescription?: string;
  category: string;
  serviceAreaId: string;
  mandatoryRoots: boolean;
  lat: string;
  lng: string;
  openingHours?: string;
  admissionFee?: string;
  website?: string;
  estimatedCost?: string;
  preferredTransport?: string;
  suggestedPhotoUrl?: string;
  suggestedPhotoSource?: string;
}

/**
 * Adds a brand-new recommendation or updates an existing recommendation inside
 * an IDEMO-country-draft-v1 JSON string without fabricating missing facts,
 * without duplicating keys, and without ever setting approved imagery or
 * publication state (Principle 40).
 */
export function upsertManualRecommendationInDraftJson(
  rawJsonText: string,
  countryCode: string,
  input: ManualRecommendationFormInput
): { ok: boolean; updatedJson?: string; key?: string; action?: 'created' | 'updated'; error?: string } {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2,8}$/.test(cc)) {
    return { ok: false, error: 'A valid country code is required before saving a manual place.' };
  }

  let parsed: Record<string, any>;
  if (String(rawJsonText || '').trim()) {
    try {
      const candidate = JSON.parse(rawJsonText);
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        return { ok: false, error: 'Current draft content is not a valid country package.' };
      }
      parsed = { ...candidate };
      if (!Array.isArray(parsed.recommendations)) parsed.recommendations = [];
    } catch {
      return { ok: false, error: 'Current draft JSON could not be parsed.' };
    }
  } else {
    parsed = {
      format: 'IDEMO-country-draft-v1',
      countryCode: cc,
      mode: 'draft',
      recommendations: [],
    };
  }

  const recs: Record<string, any>[] = [...parsed.recommendations];

  // Determine key (reuse provided key when updating, or generate next non-colliding country key)
  let targetKey = String(input.key || '').trim();
  if (!targetKey) {
    let maxNum = 0;
    const keyRe = new RegExp(`^${cc}-(\\d+)$`, 'i');
    for (const r of recs) {
      const m = String(r?.key || '').trim().match(keyRe);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
    targetKey = `${cc}-${String(maxNum + 1).padStart(2, '0')}`;
  }

  const existingIdx = recs.findIndex((r) => String(r?.key || '').trim() === targetKey);
  const existing = existingIdx >= 0 ? { ...(recs[existingIdx] || {}) } : null;

  const latClean = String(input.lat || '').trim();
  const lngClean = String(input.lng || '').trim();
  const latVal = latClean === '' ? null : Number(latClean.replace(',', '.'));
  const lngVal = lngClean === '' ? null : Number(lngClean.replace(',', '.'));

  const existingTranslations =
    existing?.translations && typeof existing.translations === 'object'
      ? { ...existing.translations }
      : {};
  const existingEn =
    existingTranslations.en && typeof existingTranslations.en === 'object'
      ? { ...existingTranslations.en }
      : {};

  existingTranslations.en = {
    ...existingEn,
    title: input.title.trim() || null,
    shortDescription: input.shortDescription.trim() || null,
    ...(input.longDescription !== undefined
      ? { longDescription: input.longDescription.trim() || null }
      : {}),
  };

  const existingPractical =
    existing?.practicalInfo && typeof existing.practicalInfo === 'object'
      ? { ...existing.practicalInfo }
      : { opening_hours: null, admission_fee: null, website: null };

  if (input.openingHours !== undefined) {
    existingPractical.opening_hours = input.openingHours.trim() || null;
  }
  if (input.admissionFee !== undefined) {
    existingPractical.admission_fee = input.admissionFee.trim() || null;
  }
  if (input.website !== undefined) {
    existingPractical.website = input.website.trim() || null;
  }

  let media: unknown[] = Array.isArray(existing?.media) ? [...existing.media] : [];
  if (input.suggestedPhotoUrl !== undefined) {
    const cleanUrl = input.suggestedPhotoUrl.trim();
    if (cleanUrl) {
      const firstEntry = {
        url: cleanUrl,
        ...(input.suggestedPhotoSource?.trim()
          ? { acquisitionMethod: input.suggestedPhotoSource.trim().toLowerCase() }
          : {}),
      };
      if (media.length > 0) {
        media[0] = firstEntry;
      } else {
        media = [firstEntry];
      }
    } else if (media.length <= 1) {
      media = [];
    }
  }

  const nextRec: CountryDraftRecommendationV1 = {
    ...(existing as any),
    key: targetKey,
    mandatoryRoots: Boolean(input.mandatoryRoots),
    pillar: input.mandatoryRoots ? 'ROOTS' : existing?.pillar ?? null,
    category: input.category.trim() || null,
    serviceAreaId: input.serviceAreaId.trim() || null,
    coordinates: {
      lat: latVal !== null && Number.isFinite(latVal) ? latVal : null,
      lng: lngVal !== null && Number.isFinite(lngVal) ? lngVal : null,
    },
    recommendedVisitDuration: existing?.recommendedVisitDuration ?? null,
    travelOrigin: existing?.travelOrigin ?? null,
    travelTimeMinutes: existing?.travelTimeMinutes ?? null,
    estimatedCost:
      input.estimatedCost !== undefined
        ? input.estimatedCost.trim() || null
        : existing?.estimatedCost ?? null,
    preferredTransport:
      input.preferredTransport !== undefined
        ? input.preferredTransport.trim() || null
        : existing?.preferredTransport ?? null,
    seasonality: existing?.seasonality ?? null,
    practicalInfo: existingPractical,
    translations: existingTranslations,
    humanityConnection: existing?.humanityConnection ?? null,
    sources: existing?.sources ?? [],
    checkedOn: existing?.checkedOn ?? null,
    media,
    editorialBrief: existing?.editorialBrief ?? null,
    reviewWarnings: Array.isArray(existing?.reviewWarnings) ? existing.reviewWarnings : [],
  };

  if (existingIdx >= 0) {
    recs[existingIdx] = nextRec;
  } else {
    recs.push(nextRec);
  }

  parsed.format = 'IDEMO-country-draft-v1';
  parsed.countryCode = cc;
  parsed.mode = 'draft';
  parsed.recommendations = recs;

  return {
    ok: true,
    updatedJson: JSON.stringify(parsed, null, 2),
    key: targetKey,
    action: existingIdx >= 0 ? 'updated' : 'created',
  };
}

// ============================================================================
// UNIVERSAL COUNTRY ONBOARDING — PREFLIGHT, PARTIAL STAGING & METADATA GUARDS
// ============================================================================

export type PreflightHoldReasonGroupId =
  | 'missing_coordinates'
  | 'missing_region'
  | 'missing_english_content'
  | 'other_item_issue';

export interface PreflightReasonGroupSummary {
  id: PreflightHoldReasonGroupId;
  label: string;
  count: number;
  keys: string[];
}

export interface PreflightHeldItemSummary {
  key: string;
  title: string;
  reasonCodes: string[];
  reasonLabels: string[];
}

export interface PreflightPackageFatalError {
  code: string;
  message: string;
  keys: string[];
}

export interface CountryPackagePreflightSummary {
  parseable: boolean;
  countryCode: string;
  totalCount: number;
  totalMandatoryRoots: number;
  readyKeys: string[];
  readyMandatoryRoots: number;
  heldItems: PreflightHeldItemSummary[];
  groupedReasons: PreflightReasonGroupSummary[];
  packageFatalErrors: PreflightPackageFatalError[];
  /** True only when package integrity is clean and 1..29 ready items can be staged via patch_draft */
  canStageReadySubset: boolean;
}

const PACKAGE_WIDE_INTEGRITY_ERROR_CODES = new Set<string>([
  'INVALID_PAYLOAD',
  'INVALID_FORMAT',
  'UNSUPPORTED_FORMAT',
  'INVALID_IMPORT_MODE',
  'INVALID_COUNTRY_CODE',
  'COUNTRY_CODE_MISMATCH',
  'INVALID_MODE',
  'NON_DRAFT_MODE_REJECTED',
  'TEAM_CONFIG_MIXING_FORBIDDEN',
  'TEAM_CONFIG_MUST_BE_SEPARATE',
  'EMPTY_RECOMMENDATIONS',
  'MISSING_KEY',
  'INVALID_KEY_PREFIX',
  'DUPLICATE_KEY',
  'DUPLICATE_KEY_IN_PAYLOAD',
  'DUPLICATE_PLACE_NAME',
  'DUPLICATE_REGION_NAME',
  'FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE',
  'FORBIDDEN_PUBLISH_OVERRIDE',
  'FORBIDDEN_MEDIA_APPROVAL_OVERRIDE',
  'FORBIDDEN_IMAGE_URL_OVERRIDE',
  'FORBIDDEN_AUTO_APPROVE_MEDIA',
  'UNSAFE_MEDIA_URL',
  'INVALID_MEDIA_ARRAY',
  'INVALID_MEDIA_ITEM',
  'INVALID_MEDIA_CANDIDATE',
  'INVALID_MEDIA_CANDIDATE_URL',
  'INVALID_MEDIA_ACQUISITION_METHOD',
]);

const HOLD_REASON_LABELS: Record<PreflightHoldReasonGroupId, string> = {
  missing_coordinates: 'Missing verified GPS coordinates',
  missing_region: 'Missing or unsaved destination region',
  missing_english_content: 'Missing required English title, summary, or category',
  other_item_issue: 'Other item-level validation issue',
};

function classifyItemErrorToGroup(code: string): PreflightHoldReasonGroupId {
  const upper = String(code || '').toUpperCase();
  if (upper === 'MISSING_COORDINATES') return 'missing_coordinates';
  if (upper === 'MISSING_SERVICE_AREA' || upper === 'UNKNOWN_SERVICE_AREA') {
    return 'missing_region';
  }
  if (
    upper === 'MISSING_TITLE_EN' ||
    upper === 'MISSING_SHORT_DESC_EN' ||
    upper === 'MISSING_EN_TITLE' ||
    upper === 'MISSING_EN_SHORT_DESC' ||
    upper === 'MISSING_CATEGORY'
  ) {
    return 'missing_english_content';
  }
  return 'other_item_issue';
}

/**
 * Reuses `validateCountryDraftV1Locally` to produce a plain-English, grouped
 * preflight summary for any country editorial package.
 *
 * Strictly rejects malformed, wrong-country, duplicate-identity, or forbidden
 * publish/media override packages as package-wide fatal errors so those issues
 * are never silently filtered out into an import. Never fabricates missing data.
 */
export function summarizeCountryPackagePreflight(
  rawJsonText: string,
  expectedCountryCode: string,
  knownServiceAreaCodes?: string[],
  extraBlockingCodes?: Array<{ code: string; itemKey?: string; message?: string }>
): CountryPackagePreflightSummary {
  const cc = String(expectedCountryCode || '').trim().toUpperCase();
  const emptyFail = (code: string, message: string): CountryPackagePreflightSummary => ({
    parseable: false,
    countryCode: cc,
    totalCount: 0,
    totalMandatoryRoots: 0,
    readyKeys: [],
    readyMandatoryRoots: 0,
    heldItems: [],
    groupedReasons: [],
    packageFatalErrors: [{ code, message, keys: [] }],
    canStageReadySubset: false,
  });

  if (!rawJsonText || !rawJsonText.trim()) {
    return emptyFail('EMPTY_FILE', 'No country editorial package loaded yet.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    return emptyFail('INVALID_JSON', 'This file has a JSON formatting syntax error.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return emptyFail('INVALID_PAYLOAD', 'Package must be a valid JSON object.');
  }

  const recs: any[] = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];
  const totalCount = recs.length;
  const totalMandatoryRoots = recs.filter((r) => r && r.mandatoryRoots === true).length;

  // Validate item-level rules using the authoritative existing validator in patch_draft mode
  // (ignoring only the 1..29 count ceiling error when inspecting a 30-item working package).
  const localCheck = validateCountryDraftV1Locally(cc, parsed, 'patch_draft');
  const packageFatalMap = new Map<string, { message: string; keys: Set<string> }>();
  const itemIssuesByIndex = new Map<number, Set<string>>();

  const keyToIndices = new Map<string, number[]>();
  for (let i = 0; i < recs.length; i++) {
    const k = String(recs[i]?.key || '').trim();
    if (!k) continue;
    const list = keyToIndices.get(k) || [];
    list.push(i);
    keyToIndices.set(k, list);
  }

  const addPackageFatal = (code: string, message: string, key?: string) => {
    const existing = packageFatalMap.get(code) || { message, keys: new Set<string>() };
    if (key) existing.keys.add(key);
    packageFatalMap.set(code, existing);
  };

  for (const err of localCheck.blockingErrors) {
    const code = String(err.code || 'UNKNOWN').toUpperCase();
    // Ignore the patch_draft 1..29 count ceiling when inspecting a 30+ item working package for partial staging
    if ((code === 'PATCH_DRAFT_TOO_LARGE' || code === 'INVALID_PATCH_COUNT') && totalCount >= 30) {
      continue;
    }
    const errKey = String(err.key || '').trim();
    const matchedIndices = errKey ? keyToIndices.get(errKey) : undefined;
    if (PACKAGE_WIDE_INTEGRITY_ERROR_CODES.has(code) || !matchedIndices || matchedIndices.length === 0) {
      addPackageFatal(code, err.message, err.key);
      continue;
    }
    for (const idx of matchedIndices) {
      const set = itemIssuesByIndex.get(idx) || new Set<string>();
      set.add(code);
      itemIssuesByIndex.set(idx, set);
    }
  }

  // Detect duplicate English place titles across the package (package-wide identity integrity)
  const seenTitleOwners = new Map<string, string>();
  const duplicateTitleKeys: string[] = [];
  for (let i = 0; i < recs.length; i++) {
    const r = recs[i];
    const key = String(r?.key || `#${i + 1}`).trim();
    const title = String(r?.translations?.en?.title || '').trim();
    if (!title) continue;
    const normTitle = title.toLowerCase();
    if (seenTitleOwners.has(normTitle)) {
      duplicateTitleKeys.push(key);
    } else {
      seenTitleOwners.set(normTitle, key);
    }
  }
  if (duplicateTitleKeys.length > 0) {
    addPackageFatal(
      'DUPLICATE_PLACE_NAME',
      `Duplicate English place names detected (${duplicateTitleKeys.join(', ')}). Resolve duplicate entries before importing.`,
      duplicateTitleKeys[0]
    );
    for (const dk of duplicateTitleKeys.slice(1)) {
      packageFatalMap.get('DUPLICATE_PLACE_NAME')?.keys.add(dk);
    }
  }

  // Check against known saved service areas if provided (never invents or defaults missing regions)
  const knownAreaSet =
    Array.isArray(knownServiceAreaCodes) && knownServiceAreaCodes.length > 0
      ? new Set(knownServiceAreaCodes.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean))
      : null;

  if (knownAreaSet) {
    for (let i = 0; i < recs.length; i++) {
      const r = recs[i];
      const sa = String(r?.serviceAreaId || '').trim().toLowerCase();
      if (sa && !knownAreaSet.has(sa)) {
        const set = itemIssuesByIndex.get(i) || new Set<string>();
        set.add('UNKNOWN_SERVICE_AREA');
        itemIssuesByIndex.set(i, set);
      }
    }
  }

  // Fold in any caller-supplied workbook/server integrity blockers (e.g. DUPLICATE_REGION_NAME)
  if (Array.isArray(extraBlockingCodes)) {
    for (const extra of extraBlockingCodes) {
      const code = String(extra.code || '').toUpperCase();
      if (!code) continue;
      if (PACKAGE_WIDE_INTEGRITY_ERROR_CODES.has(code)) {
        addPackageFatal(code, extra.message || code, extra.itemKey);
      }
    }
  }

  const packageFatalErrors: PreflightPackageFatalError[] = Array.from(packageFatalMap.entries()).map(
    ([code, info]) => ({
      code,
      message: info.message,
      keys: Array.from(info.keys),
    })
  );

  const readyKeys: string[] = [];
  let readyMandatoryRoots = 0;
  const heldItems: PreflightHeldItemSummary[] = [];
  const groupKeysMap = new Map<PreflightHoldReasonGroupId, Set<string>>();

  for (let i = 0; i < recs.length; i++) {
    const r = recs[i];
    const key = String(r?.key || `Row ${i + 1}`).trim();
    const title = String(r?.translations?.en?.title || 'Untitled place').trim();
    const issueSet = itemIssuesByIndex.get(i);
    if (!issueSet || issueSet.size === 0) {
      readyKeys.push(key);
      if (r?.mandatoryRoots === true) readyMandatoryRoots += 1;
    } else {
      const reasonCodes = Array.from(issueSet);
      const groupIds = Array.from(new Set(reasonCodes.map(classifyItemErrorToGroup)));
      const reasonLabels = groupIds.map((gid) => HOLD_REASON_LABELS[gid]);
      for (const gid of groupIds) {
        const ks = groupKeysMap.get(gid) || new Set<string>();
        ks.add(key);
        groupKeysMap.set(gid, ks);
      }
      heldItems.push({ key, title, reasonCodes, reasonLabels });
    }
  }

  const groupOrder: PreflightHoldReasonGroupId[] = [
    'missing_coordinates',
    'missing_region',
    'missing_english_content',
    'other_item_issue',
  ];
  const groupedReasons: PreflightReasonGroupSummary[] = groupOrder
    .filter((gid) => (groupKeysMap.get(gid)?.size ?? 0) > 0)
    .map((gid) => {
      const keys = Array.from(groupKeysMap.get(gid)!);
      return {
        id: gid,
        label: HOLD_REASON_LABELS[gid],
        count: keys.length,
        keys,
      };
    });

  const canStageReadySubset =
    packageFatalErrors.length === 0 &&
    readyKeys.length >= 1 &&
    readyKeys.length < totalCount &&
    readyKeys.length <= 29;

  return {
    parseable: true,
    countryCode: cc,
    totalCount,
    totalMandatoryRoots,
    readyKeys,
    readyMandatoryRoots,
    heldItems,
    groupedReasons,
    packageFatalErrors,
    canStageReadySubset,
  };
}

/**
 * Builds a clean, non-destructive `patch_draft` payload containing ONLY ready
 * recommendations (1..29 items) from an existing working package without
 * modifying or overwriting the full working JSON text.
 *
 * Rejects any package with package-wide integrity/country/duplicate/forbidden-field
 * errors, and never permits held/incomplete items into the staged subset.
 */
export function buildReadyOnlyPatchPayload(
  rawJsonText: string,
  expectedCountryCode: string,
  knownServiceAreaCodes?: string[],
  selectedKeys?: string[]
): {
  ok: boolean;
  error?: string;
  payload?: CountryDraftPayloadV1;
  stagedKeys: string[];
  skippedKeys: string[];
  preflight: CountryPackagePreflightSummary;
} {
  const preflight = summarizeCountryPackagePreflight(
    rawJsonText,
    expectedCountryCode,
    knownServiceAreaCodes
  );

  if (!preflight.parseable || preflight.packageFatalErrors.length > 0) {
    return {
      ok: false,
      error:
        preflight.packageFatalErrors[0]?.message ||
        'Package has integrity errors that must be fixed before staging drafts.',
      stagedKeys: [],
      skippedKeys: preflight.heldItems.map((h) => h.key),
      preflight,
    };
  }

  if (preflight.readyKeys.length === 0) {
    return {
      ok: false,
      error: 'No places are ready to stage yet. Fix missing coordinates, regions, or required English fields first.',
      stagedKeys: [],
      skippedKeys: preflight.heldItems.map((h) => h.key),
      preflight,
    };
  }

  const readySet = new Set(preflight.readyKeys);
  const chosenKeys =
    Array.isArray(selectedKeys) && selectedKeys.length > 0
      ? selectedKeys.filter((k) => readySet.has(k))
      : preflight.readyKeys;

  if (chosenKeys.length === 0) {
    return {
      ok: false,
      error: 'Select at least 1 ready place to stage as a private draft.',
      stagedKeys: [],
      skippedKeys: preflight.heldItems.map((h) => h.key),
      preflight,
    };
  }

  if (chosenKeys.length > 29) {
    return {
      ok: false,
      error: 'Selected ready subset exceeds 29 places; use Full country package (30 places) instead.',
      stagedKeys: [],
      skippedKeys: preflight.heldItems.map((h) => h.key),
      preflight,
    };
  }

  const parsed = JSON.parse(rawJsonText);
  const chosenSet = new Set(chosenKeys);
  const subsetRecs: CountryDraftRecommendationV1[] = (parsed.recommendations as any[]).filter((r) =>
    chosenSet.has(String(r?.key || '').trim())
  );

  const payload: CountryDraftPayloadV1 = {
    format: 'IDEMO-country-draft-v1',
    countryCode: preflight.countryCode,
    mode: 'draft',
    recommendations: subsetRecs,
  };

  const recheck = validateCountryDraftV1Locally(preflight.countryCode, payload, 'patch_draft');
  if (!recheck.valid) {
    return {
      ok: false,
      error: recheck.blockingErrors[0]?.message || 'Ready-only subset failed local validation.',
      stagedKeys: [],
      skippedKeys: preflight.heldItems.map((h) => h.key),
      preflight,
    };
  }

  const skippedKeys = (parsed.recommendations as any[])
    .map((r) => String(r?.key || '').trim())
    .filter((k) => k && !chosenSet.has(k));

  return {
    ok: true,
    payload,
    stagedKeys: subsetRecs.map((r) => String(r.key).trim()),
    skippedKeys,
    preflight,
  };
}

export interface CustomCountryMetadataInput {
  code: string;
  nameEn: string;
  currencyCode: string;
  defaultLocale: string;
  timeZone: string;
  phonePrefix: string;
  isTestCountry: boolean;
}

/**
 * Country-agnostic validator for Step 1 country setup metadata (presets and custom countries).
 * Enforces valid ISO/currency/locale/IANA timezone/calling-code syntax and preserves
 * permanent test-only lock for synthetic test country ZZ (Zedland).
 */
export function validateCustomCountryMetadata(
  input: CustomCountryMetadataInput
): { valid: boolean; error?: string; normalized?: CustomCountryMetadataInput } {
  const code = String(input.code || '').trim().toUpperCase();
  const nameEn = String(input.nameEn || '').trim();
  const currencyCode = String(input.currencyCode || '').trim().toUpperCase();
  const defaultLocale = String(input.defaultLocale || '').trim().toLowerCase();
  const timeZone = String(input.timeZone || '').trim();
  const phonePrefix = String(input.phonePrefix || '').trim();
  const isTestCountry = Boolean(input.isTestCountry);

  if (!/^[A-Z]{2,8}$/.test(code)) {
    return { valid: false, error: 'Enter a valid 2-letter uppercase country code (for example PT, TR, or JP).' };
  }
  if (!nameEn) {
    return { valid: false, error: 'Enter the country name before saving your draft.' };
  }
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    return { valid: false, error: 'Currency code must be a 3-letter ISO code (for example EUR, TRY, JPY, or USD).' };
  }
  if (!/^[a-z]{2}(?:-[a-z0-9]{2,8})?$/i.test(defaultLocale)) {
    return { valid: false, error: 'Primary language code must be a valid ISO code (for example en, tr, pt, or ja).' };
  }
  if (
    !timeZone ||
    (timeZone !== 'UTC' && !/^[A-Za-z_]+\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)?$/.test(timeZone))
  ) {
    return { valid: false, error: 'Time zone must be a valid IANA identifier (for example Europe/Istanbul or Asia/Tokyo).' };
  }
  if (!/^\+[0-9]{1,4}$/.test(phonePrefix)) {
    return { valid: false, error: 'Calling code must start with "+" followed by 1 to 4 digits (for example +90 or +81).' };
  }
  if (code === 'ZZ' && !isTestCountry) {
    return {
      valid: false,
      error: 'ZZ (Zedland) is permanently reserved as a synthetic non-public test sandbox and cannot be switched to a real country draft.',
    };
  }

  return {
    valid: true,
    normalized: {
      code,
      nameEn,
      currencyCode,
      defaultLocale,
      timeZone,
      phonePrefix,
      isTestCountry: code === 'ZZ' ? true : isTestCountry,
    },
  };
}

export interface ResumableWizardCountryEntry {
  countryCode: string;
  countryNameEn: string;
  countryNameLocal: string;
  currencyCode: string;
  defaultLocale: string;
  timeZone: string;
  phonePrefix: string;
  isTestCountry: boolean;
  publicLaunchStatus: string;
  source: 'database' | 'database_and_local' | 'local_only';
  currentStep: number;
  serviceAreas: WizardServiceAreaDraft[];
  localDraft?: CountryOnboardingWizardDraft;
}

/**
 * Merges authoritative authorized DB draft countries (from Studio country scope)
 * with browser-local saved wizard drafts so a Super Admin can safely resume any
 * authorized STUDIO_DRAFT country across browsers/devices without relying on localStorage alone.
 */
export function mergeResumableCountryDrafts(
  localDrafts: Record<string, CountryOnboardingWizardDraft>,
  authorizedDbCountries?: Array<{
    countryCode: string;
    nameEn: string;
    publicLaunchStatus: string;
    isTestCountry?: boolean;
    config?: Record<string, any>;
  }>
): ResumableWizardCountryEntry[] {
  const byCode = new Map<string, ResumableWizardCountryEntry>();

  if (Array.isArray(authorizedDbCountries)) {
    for (const dbEntry of authorizedDbCountries) {
      const code = String(dbEntry.countryCode || '').trim().toUpperCase();
      if (!code) continue;
      const launchStatus = String(dbEntry.publicLaunchStatus || 'STUDIO_DRAFT').toUpperCase();
      // Only include non-LIVE drafts or test sandboxes in the resumable onboarding strip
      if (launchStatus === 'LIVE' && !dbEntry.isTestCountry) continue;

      const preset = COUNTRY_PRESETS.find((p) => p.code === code);
      const local = localDrafts[code];
      const cfg = dbEntry.config && typeof dbEntry.config === 'object' ? dbEntry.config : {};
      const dbAreasRaw = Array.isArray(cfg.serviceAreas) ? cfg.serviceAreas : [];
      const dbAreas: WizardServiceAreaDraft[] = dbAreasRaw
        .map((a: any) => ({
          code: String(a?.code || '').trim(),
          name_en: String(a?.name_en || a?.nameEn || a?.code || '').trim(),
          name_sr: String(a?.name_sr || a?.name_local || a?.name_en || a?.code || '').trim(),
        }))
        .filter((a: WizardServiceAreaDraft) => Boolean(a.code));

      const dbStep =
        typeof cfg.wizardDraftStep === 'number' && cfg.wizardDraftStep >= 1 && cfg.wizardDraftStep <= 6
          ? cfg.wizardDraftStep
          : dbAreas.length > 0
            ? 3
            : 2;

      byCode.set(code, {
        countryCode: code,
        countryNameEn: dbEntry.nameEn || local?.countryNameEn || preset?.nameEn || code,
        countryNameLocal: local?.countryNameLocal || preset?.nameLocal || dbEntry.nameEn || code,
        currencyCode: local?.currencyCode || preset?.currencyCode || 'EUR',
        defaultLocale: local?.defaultLocale || preset?.defaultLocale || 'en',
        timeZone:
          (typeof cfg.timeZone === 'string' && cfg.timeZone.trim()) ||
          local?.timeZone ||
          preset?.timeZone ||
          'UTC',
        phonePrefix: local?.phonePrefix || preset?.phonePrefix || '+39',
        isTestCountry: code === 'ZZ' ? true : Boolean(dbEntry.isTestCountry),
        publicLaunchStatus: launchStatus,
        source: local ? 'database_and_local' : 'database',
        currentStep: local?.currentStep ? Math.min(6, Math.max(1, local.currentStep)) : dbStep,
        serviceAreas: dbAreas.length > 0 ? dbAreas : local?.serviceAreas || [],
        localDraft: local,
      });
    }
  }

  for (const local of Object.values(localDrafts || {})) {
    const code = String(local?.countryCode || '').trim().toUpperCase();
    if (!code || byCode.has(code)) continue;
    byCode.set(code, {
      countryCode: code,
      countryNameEn: local.countryNameEn || code,
      countryNameLocal: local.countryNameLocal || local.countryNameEn || code,
      currencyCode: local.currencyCode || 'EUR',
      defaultLocale: local.defaultLocale || 'en',
      timeZone: local.timeZone || 'UTC',
      phonePrefix: local.phonePrefix || '+39',
      isTestCountry: code === 'ZZ' ? true : Boolean(local.isTestCountry),
      publicLaunchStatus: 'STUDIO_DRAFT',
      source: 'local_only',
      currentStep: Math.min(6, Math.max(1, local.currentStep || 1)),
      serviceAreas: local.serviceAreas || [],
      localDraft: local,
    });
  }

  return Array.from(byCode.values()).sort((a, b) => {
    const aDb = a.source === 'local_only' ? 1 : 0;
    const bDb = b.source === 'local_only' ? 1 : 0;
    if (aDb !== bDb) return aDb - bDb;
    if (a.isTestCountry !== b.isTestCountry) return a.isTestCountry ? 1 : -1;
    const aTs = a.localDraft?.savedAt || '';
    const bTs = b.localDraft?.savedAt || '';
    if (aTs !== bTs) return bTs.localeCompare(aTs);
    return a.countryCode.localeCompare(b.countryCode);
  });
}




