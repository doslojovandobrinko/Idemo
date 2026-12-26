/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Reusable IDEMO-country-draft-v1 Validator & RPC Adapter (Package 2A.3a)
 *
 * Strictly preserves compatibility with IDEMO-country-draft-v1 payloads:
 *   - Read-only preview before import (idemo_preview_country_draft_import_secure)
 *   - Draft-only idempotent upsert (idemo_apply_country_draft_import_secure)
 *   - Rejects non-draft mode, wrong format, cross-country key collisions, and
 *     overwrites of published recommendations/collections.
 *   - Preserves approved media (Principle 40) and existing editorial decisions.
 */

export interface CountryDraftPracticalInfo {
  opening_hours: string | null;
  admission_fee: string | null;
  website: string | null;
}

export interface CountryDraftTranslationEntry {
  title: string | null;
  tagline: string | null;
  shortDescription: string | null;
  longDescription: string | null;
  location: string | null;
  bestTimeToVisit: string | null;
  insiderTip: string | null;
}

export interface CountryDraftRecommendationV1 {
  key: string;
  mandatoryRoots: boolean;
  pillar: string | null;
  category: string | null;
  serviceAreaId: string | null;
  coordinates: { lat: number | null; lng: number | null };
  recommendedVisitDuration: number | string | null;
  travelOrigin: string | null;
  travelTimeMinutes: number | null;
  estimatedCost: string | null;
  preferredTransport: string | null;
  seasonality: string | null;
  practicalInfo: CountryDraftPracticalInfo;
  translations: Record<string, Partial<CountryDraftTranslationEntry>>;
  humanityConnection: string | null;
  sources: unknown;
  checkedOn: string | null;
  media: unknown[];
  editorialBrief: string | null;
  reviewWarnings: string[];
  // Optional backward-compatible Mood Orbit & Planner extensions
  coordinateX?: number | null;
  coordinateY?: number | null;
  moods?: string[] | null;
  energy?: number | null;
  social?: number | null;
  luxury?: number | null;
  urbanity?: number | null;
  nature?: number | null;
  weatherDependency?: number | string | null;
  budgetLevel?: string | null;
  familySuitability?: boolean | null;
  accessibility?: boolean | null;
  premiumLevel?: string | null;
  duration?: string | null;
  travelTime?: string | null;
}

export interface CountryDraftPayloadV1 {
  format: 'IDEMO-country-draft-v1';
  countryCode: string;
  mode: 'draft';
  recommendations: CountryDraftRecommendationV1[];
}

export type CountryDraftImportMode = 'single_test' | 'full_30' | 'patch_draft';

const CANONICAL_7_LANGUAGES = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const;
const CANONICAL_ACQUISITION_METHODS = new Set([
  'original',
  'commissioned',
  'partner_supplied',
  'licensed',
  'public_domain',
  'tourism_board',
]);
const FORBIDDEN_ITEM_OVERRIDE_KEYS = [
  'is_published',
  'isPublished',
  'image_url',
  'imageUrl',
  'mediaApproval',
  'media_approval',
  'autoApproveMedia',
  'auto_approve_media',
] as const;

export interface LocalDraftValidationIssue {
  key?: string;
  code: string;
  message: string;
}

export interface LocalDraftValidationResult {
  valid: boolean;
  countryCode: string;
  importMode: CountryDraftImportMode;
  total: number;
  rootsCount: number;
  blockingErrors: LocalDraftValidationIssue[];
  reviewWarnings: LocalDraftValidationIssue[];
}

/**
 * Pure client-side pre-validation matching the authoritative server RPC contract.
 * Authoritative validation and persistence ALWAYS execute server-side in Postgres.
 */
export function validateCountryDraftV1Locally(
  targetCountryCode: string,
  payload: unknown,
  importMode: CountryDraftImportMode = 'single_test'
): LocalDraftValidationResult {
  const cc = String(targetCountryCode || '').trim().toUpperCase();
  const blockingErrors: LocalDraftValidationIssue[] = [];
  const reviewWarnings: LocalDraftValidationIssue[] = [];

  if (importMode !== 'single_test' && importMode !== 'full_30' && importMode !== 'patch_draft') {
    blockingErrors.push({
      code: 'INVALID_IMPORT_MODE',
      message: 'importMode must be single_test, full_30, or patch_draft.',
    });
  }

  if (!/^[A-Z]{2,8}$/.test(cc)) {
    blockingErrors.push({ code: 'INVALID_COUNTRY_CODE', message: 'Target countryCode must be uppercase ISO code.' });
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    blockingErrors.push({ code: 'INVALID_PAYLOAD', message: 'Payload must be a JSON object.' });
    return { valid: false, countryCode: cc, importMode, total: 0, rootsCount: 0, blockingErrors, reviewWarnings };
  }

  const obj = payload as Record<string, unknown>;
  if ('members' in obj || 'team' in obj || 'studioTeam' in obj || 'studio_team' in obj || 'credentials' in obj || 'passwords' in obj) {
    blockingErrors.push({
      code: 'TEAM_CONFIG_MUST_BE_SEPARATE',
      message: 'Studio team onboarding config must remain separate from editorial JSON files (use IDEMO-country-team-v1).',
    });
  }
  if (String(obj.format || '').trim() !== 'IDEMO-country-draft-v1') {
    blockingErrors.push({ code: 'UNSUPPORTED_FORMAT', message: 'Expected format "IDEMO-country-draft-v1".' });
  }
  if (String(obj.countryCode || '').trim().toUpperCase() !== cc) {
    blockingErrors.push({ code: 'COUNTRY_CODE_MISMATCH', message: `Payload countryCode must match target "${cc}".` });
  }
  if (String(obj.mode || '').trim().toLowerCase() !== 'draft') {
    blockingErrors.push({ code: 'NON_DRAFT_MODE_REJECTED', message: 'Only mode="draft" imports are permitted.' });
  }

  const recs = Array.isArray(obj.recommendations) ? obj.recommendations : [];
  if (recs.length === 0) {
    blockingErrors.push({ code: 'EMPTY_RECOMMENDATIONS', message: 'recommendations must be a non-empty array.' });
    return { valid: false, countryCode: cc, importMode, total: 0, rootsCount: 0, blockingErrors, reviewWarnings };
  }

  const seenKeys = new Set<string>();
  const keyPrefixRe = new RegExp(`^${cc}-[A-Za-z0-9_-]+$`);
  let rootsCount = 0;

  for (const raw of recs) {
    const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
    const key = String(rec.key || '').trim();
    const isRoots = rec.mandatoryRoots === true;
    if (isRoots) rootsCount++;

    if (!key || !keyPrefixRe.test(key)) {
      blockingErrors.push({ key, code: 'INVALID_KEY_PREFIX', message: `Key "${key}" must start with "${cc}-".` });
    } else if (seenKeys.has(key)) {
      blockingErrors.push({ key, code: 'DUPLICATE_KEY_IN_PAYLOAD', message: `Duplicate key "${key}" in payload.` });
    } else {
      seenKeys.add(key);
    }

    const en = rec.translations?.en || {};
    if (!String(en.title || '').trim()) {
      blockingErrors.push({ key, code: 'MISSING_TITLE_EN', message: 'translations.en.title is required.' });
    }
    if (!String(en.shortDescription || '').trim()) {
      blockingErrors.push({ key, code: 'MISSING_SHORT_DESC_EN', message: 'translations.en.shortDescription is required.' });
    }
    if (!String(rec.category || '').trim()) {
      blockingErrors.push({ key, code: 'MISSING_CATEGORY', message: 'category is required.' });
    }
    if (!String(rec.serviceAreaId || '').trim()) {
      blockingErrors.push({ key, code: 'MISSING_SERVICE_AREA', message: 'serviceAreaId is required.' });
    }
    const lat = rec.coordinates?.lat;
    const lng = rec.coordinates?.lng;
    if (typeof lat !== 'number' || !Number.isFinite(lat) || typeof lng !== 'number' || !Number.isFinite(lng)) {
      blockingErrors.push({ key, code: 'MISSING_COORDINATES', message: 'Numeric coordinates.lat and coordinates.lng are required.' });
    }

    if (FORBIDDEN_ITEM_OVERRIDE_KEYS.some((forbiddenKey) => forbiddenKey in rec)) {
      blockingErrors.push({
        key,
        code: 'FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE',
        message: 'Draft JSON may never set publication state, image_url, or human mediaApproval directly.',
      });
    }

    if (typeof rec.coordinateX !== 'number' || typeof rec.coordinateY !== 'number') {
      reviewWarnings.push({
        key,
        code: 'MISSING_MOOD_ORBIT_COORDINATES',
        message: 'coordinateX/coordinateY omitted; category fallback applies in draft preview.',
      });
    }
    if (typeof rec.energy !== 'number' || typeof rec.urbanity !== 'number' || typeof rec.nature !== 'number') {
      reviewWarnings.push({
        key,
        code: 'MISSING_SENSORY_CALIBRATION',
        message: 'Sensory attributes omitted; default draft preview calibration applies.',
      });
    }
    if (!Array.isArray(rec.media) || rec.media.length === 0) {
      reviewWarnings.push({
        key,
        code: 'PENDING_HUMAN_MEDIA_APPROVAL',
        message: 'No media candidates supplied; human media approval required before publication (Principle 40).',
      });
    } else {
      for (const mediaItem of rec.media) {
        if (!mediaItem || typeof mediaItem !== 'object' || Array.isArray(mediaItem)) {
          blockingErrors.push({ key, code: 'INVALID_MEDIA_CANDIDATE', message: 'Each media candidate must be an object.' });
          continue;
        }
        const mUrl = String((mediaItem as Record<string, unknown>).url || '').trim();
        const isSafeUrl =
          mUrl.length > 0 &&
          !mUrl.includes('..') &&
          (/^https:\/\/\S+$/.test(mUrl) || /^\/assets\/[A-Za-z0-9_./-]+$/.test(mUrl));
        if (!isSafeUrl) {
          blockingErrors.push({
            key,
            code: 'INVALID_MEDIA_CANDIDATE_URL',
            message: `Unsafe or malformed media candidate URL for ${key} (must be https:// or /assets/...).`,
          });
        }
        const acq = String((mediaItem as Record<string, unknown>).acquisitionMethod || '').trim().toLowerCase();
        if (acq && !CANONICAL_ACQUISITION_METHODS.has(acq)) {
          blockingErrors.push({
            key,
            code: 'INVALID_MEDIA_ACQUISITION_METHOD',
            message: `Unsupported acquisitionMethod "${acq}" for ${key}.`,
          });
        }
      }
    }

    const missingLangs = CANONICAL_7_LANGUAGES.filter((lang) => {
      const entry = rec.translations?.[lang];
      return !String(entry?.title || '').trim() || !String(entry?.shortDescription || '').trim();
    });
    if (missingLangs.length > 0) {
      reviewWarnings.push({
        key,
        code: 'INCOMPLETE_TRANSLATION_COVERAGE',
        message: `Missing complete title/shortDescription for languages: ${missingLangs.join(',')}.`,
      });
    }
  }

  if (importMode === 'single_test' && rootsCount < 1) {
    blockingErrors.push({ code: 'MISSING_MANDATORY_ROOTS', message: 'single_test mode requires at least 1 ROOTS record.' });
  }
  if (importMode === 'patch_draft' && recs.length >= 30) {
    blockingErrors.push({
      code: 'PATCH_DRAFT_TOO_LARGE',
      message: 'patch_draft mode supports 1..29 targeted updates; use full_30 for complete 30-item country packages.',
    });
  }
  if (importMode === 'full_30') {
    if (recs.length !== 30) {
      blockingErrors.push({ code: 'EXPECTED_30_RECOMMENDATIONS', message: `full_30 mode requires 30 recommendations, got ${recs.length}.` });
    }
    if (rootsCount !== 5) {
      blockingErrors.push({ code: 'EXPECTED_5_MANDATORY_ROOTS', message: `full_30 mode requires 5 mandatory ROOTS items, got ${rootsCount}.` });
    }
  }

  return {
    valid: blockingErrors.length === 0,
    countryCode: cc,
    importMode,
    total: recs.length,
    rootsCount,
    blockingErrors,
    reviewWarnings,
  };
}

export async function previewCountryDraftImportViaSupabase(
  supabase: { rpc: (fn: string, params: Record<string, unknown>) => Promise<{ data: any; error: any }> },
  countryCode: string,
  payload: CountryDraftPayloadV1,
  importMode: CountryDraftImportMode = 'single_test'
) {
  const { data, error } = await supabase.rpc('idemo_preview_country_draft_import_secure', {
    p_country_code: String(countryCode || '').trim().toUpperCase(),
    p_payload: payload,
    p_import_mode: importMode,
  });
  if (error) return { success: false, valid: false, error: error.message || 'PREVIEW_RPC_FAILED' };
  return data;
}

export async function applyCountryDraftImportViaSupabase(
  supabase: { rpc: (fn: string, params: Record<string, unknown>) => Promise<{ data: any; error: any }> },
  countryCode: string,
  payload: CountryDraftPayloadV1,
  importMode: CountryDraftImportMode = 'single_test'
) {
  const { data, error } = await supabase.rpc('idemo_apply_country_draft_import_secure', {
    p_country_code: String(countryCode || '').trim().toUpperCase(),
    p_payload: payload,
    p_import_mode: importMode,
  });
  if (error) return { success: false, applied: false, error: error.message || 'APPLY_RPC_FAILED' };
  return data;
}
