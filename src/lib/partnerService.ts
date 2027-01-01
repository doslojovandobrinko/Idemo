/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { partnerSessionStorage, PartnerSessionData } from './partnerSessionStorage';
import { PARTNERS } from '../data/partners';
import { Partner } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { PartnerCoverageRecord, QualificationState, ParticipationState, PassportVerificationState, RoutingPoolState } from '../components/studio/types';
import { safeStorage } from './safeStorage';
import { getAllPartners, syncApprovedPassportsToDirectory } from './partnerLifecycleService';
import {
  evaluateServiceCoverageMatch,
  type CanonicalRegionId,
  type ServiceCoverageScope,
  type TransportArrangement,
  type TransportCapacityCategory,
} from './partnerPassportConfig';
import {
  buildSlotAvailabilityMap,
  sanitizeAppliedRecRanks,
  type RecommendationSlotEntry,
  type SlotAvailabilityMap,
  type SlotPriorityRank,
} from './recommendationSlotReservation';
import { isAuthorizedSyntheticDevContext } from './proposalLifecycleUtils';

export {
  evaluateServiceCoverageMatch,
  buildSlotAvailabilityMap,
  sanitizeAppliedRecRanks,
  type CanonicalRegionId,
  type ServiceCoverageScope,
  type TransportArrangement,
  type TransportCapacityCategory,
  type RecommendationSlotEntry,
  type SlotAvailabilityMap,
  type SlotPriorityRank,
};

export interface OpportunityItem {
  match_id: string;
  inquiry_id: string;
  public_reference_code: string;
  recommendation_id: string;
  recommendation_title: string;
  visitor_notes?: string;
  requested_start_at: string;
  requested_end_at: string;
  created_at: string;
  offered_at?: string;
  expires_at?: string;
  viewed_at?: string;
  match_status: string;
  inquiry_status: string;
  visitor_contact?: {
    visitor_name: string;
  };
}

export interface PartnerLoginResult {
  success: boolean;
  partner?: {
    id: string;
    public_code: string;
    name: string;
    country_code?: string | null;
    must_change_pin?: boolean;
  };
  error?: string;
  errorCode?: string;
}

export interface AuthenticatedPartnerProfile {
  id: string;
  public_code: string;
  name: string;
  country_code?: string | null;
  status: string;
  is_open_for_inquiries?: boolean;
  contact_preference?: string;
  must_change_pin?: boolean;
  expires_at?: string;
  contact_phone?: string | null;
  contact_email?: string | null;
}

export interface FetchProfileResult {
  success: boolean;
  profile?: AuthenticatedPartnerProfile;
  error?: string;
}

export interface PartnerOpportunitiesResult {
  success: boolean;
  scope?: string;
  opportunities?: OpportunityItem[];
  error?: string;
  errorCode?: string;
}

export interface PartnerOnboardingAvailabilityResult {
  success: boolean;
  country_code: string;
  available: boolean;
  reason_code: string;
  checked_at?: string;
  aborted?: boolean;
  error?: string;
}

export interface PartnerOnboardingLoginResult {
  success: boolean;
  sessionToken?: string;
  expiresAt?: string;
  httpStatus?: number;
  partner?: {
    id: string;
    public_code: string;
    name: string;
    country_code: string;
    is_onboarding_template: true;
    must_change_pin: true;
  };
  errorCode?: string;
  error?: string;
}

export interface PartnerOnboardingCompleteResult {
  success: boolean;
  partnerId?: string;
  publicCode?: string;
  name?: string;
  countryCode?: string;
  code?: string;
  idempotentReplay?: boolean;
  studioVerificationStatus?: string;
  conciergeRoutingEligible?: boolean;
  isOpenForInquiries?: boolean;
  mustChangePin?: boolean;
  sessionHandoff?: string;
  outcomeUnknown?: boolean;
  httpStatus?: number;
  errorCode?: string;
  error?: string;
}

export interface PartnerActionResult {
  success: boolean;
  match_id?: string;
  response_id?: string;
  status?: string;
  message?: string;
  error?: string;
  hospitality_verification_status?: import('./privateEscapesConfig').HospitalityVerificationStatus;
  hospitality_profile_published?: import('./privateEscapesConfig').HospitalityProfileDraft | null;
  profile_complete?: boolean;
}

export interface PartnerProfileContent {
  partner_id: string;
  intro_draft: string | null;
  draft_photo_path: string | null;
  draft_photo_mime: string | null;
  draft_photo_signed_url?: string | null;
  intro_published: string | null;
  published_photo_path: string | null;
  published_photo_mime: string | null;
  published_photo_signed_url?: string | null;
  draft_contact_phone?: string | null;
  draft_contact_email?: string | null;
  published_contact_phone?: string | null;
  published_contact_email?: string | null;
  proposed_rec_title?: string | null;
  proposed_rec_category?: string | null;
  proposed_rec_location?: string | null;
  proposed_rec_rationale?: string | null;
  applied_recs?: string[] | null;
  applied_rec_ranks?: Record<string, SlotPriorityRank> | null;
  applied_recs_note?: string | null;
  canonical_region?: string | null;
  service_coverage_scope?: ServiceCoverageScope | null;
  service_coverage_regions?: CanonicalRegionId[] | string[] | null;
  partner_type?: 'Individual' | 'Organisation' | string | null;
  website?: string | null;
  guide_licence?: string | null;
  pib?: string | null;
  languages?: string[] | null;
  transport_capacity?: string | null;
  transport_arrangement?: TransportArrangement | null;
  transport_capacities?: TransportCapacityCategory[] | string[] | null;
  notice_window?: string | null;
  medical_credentials?: import('./medicalTourismConfig').MedicalCredentialsDraft | null;
  medical_verification_status?: import('./medicalTourismConfig').MedicalVerificationStatus | null;
  hospitality_profile_draft?: import('./privateEscapesConfig').HospitalityProfileDraft | null;
  hospitality_profile_published?: import('./privateEscapesConfig').HospitalityProfileDraft | null;
  hospitality_verification_status?: import('./privateEscapesConfig').HospitalityVerificationStatus | null;
  review_status: 'draft' | 'pending_review' | 'approved' | 'changes_requested' | 'rejected' | 'withdrawn';
  photo_consent_given: boolean;
  photo_consent_at: string | null;
  photo_consent_withdrawn_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  review_note: string | null;
  content_version: number;
}

export interface FetchProfileContentResult {
  success: boolean;
  partner_id?: string;
  content?: PartnerProfileContent;
  error?: string;
}

export const VALID_AUTHORITATIVE_PASSPORT_REVIEW_STATUSES = [
  'draft',
  'pending_review',
  'approved',
  'changes_requested',
  'rejected',
  'withdrawn',
] as const;

export type AuthoritativePassportReviewStatus =
  (typeof VALID_AUTHORITATIVE_PASSPORT_REVIEW_STATUSES)[number];

export interface PassportReconciliationDecision {
  resolved: boolean;
  authoritativeReviewStatus: AuthoritativePassportReviewStatus | null;
  nextSubmissionOutcomeState: 'submission_confirmed' | 'submission_outcome_unknown' | null;
  allowResubmit: boolean;
  clearModifiedFlag: boolean;
  reason:
    | 'confirmed'
    | 'resubmittable'
    | 'request_failed'
    | 'missing_expected_partner_id'
    | 'missing_content'
    | 'missing_partner_identity'
    | 'partner_identity_mismatch'
    | 'missing_review_status'
    | 'invalid_review_status';
}

export function reconcilePassportSubmissionStatus(
  serverProfile: FetchProfileContentResult | null | undefined,
  expectedPartnerId: string | null | undefined
): PassportReconciliationDecision {
  const unresolved = (
    reason: PassportReconciliationDecision['reason']
  ): PassportReconciliationDecision => ({
    resolved: false,
    authoritativeReviewStatus: null,
    nextSubmissionOutcomeState: 'submission_outcome_unknown',
    allowResubmit: false,
    clearModifiedFlag: false,
    reason,
  });

  const normalizedExpectedId =
    typeof expectedPartnerId === 'string' ? expectedPartnerId.trim().toLowerCase() : '';
  if (!normalizedExpectedId) {
    return unresolved('missing_expected_partner_id');
  }

  if (!serverProfile || typeof serverProfile !== 'object' || serverProfile.success !== true) {
    return unresolved('request_failed');
  }

  const content = serverProfile.content;
  if (!content || typeof content !== 'object' || Array.isArray(content)) {
    return unresolved('missing_content');
  }

  const topLevelPartnerId =
    typeof serverProfile.partner_id === 'string' ? serverProfile.partner_id.trim().toLowerCase() : '';
  const contentPartnerId =
    typeof (content as { partner_id?: unknown }).partner_id === 'string'
      ? String((content as { partner_id?: string }).partner_id).trim().toLowerCase()
      : '';

  if (!topLevelPartnerId && !contentPartnerId) {
    return unresolved('missing_partner_identity');
  }

  if (
    (topLevelPartnerId && topLevelPartnerId !== normalizedExpectedId) ||
    (contentPartnerId && contentPartnerId !== normalizedExpectedId)
  ) {
    return unresolved('partner_identity_mismatch');
  }

  const rawStatus = (content as { review_status?: unknown }).review_status;
  if (typeof rawStatus !== 'string' || !rawStatus.trim()) {
    return unresolved('missing_review_status');
  }

  const normalizedStatus = rawStatus.trim().toLowerCase() as AuthoritativePassportReviewStatus;
  if (!(VALID_AUTHORITATIVE_PASSPORT_REVIEW_STATUSES as readonly string[]).includes(normalizedStatus)) {
    return unresolved('invalid_review_status');
  }

  if (normalizedStatus === 'pending_review' || normalizedStatus === 'approved') {
    return {
      resolved: true,
      authoritativeReviewStatus: normalizedStatus,
      nextSubmissionOutcomeState: 'submission_confirmed',
      allowResubmit: false,
      clearModifiedFlag: true,
      reason: 'confirmed',
    };
  }

  return {
    resolved: true,
    authoritativeReviewStatus: normalizedStatus,
    nextSubmissionOutcomeState: null,
    allowResubmit: true,
    clearModifiedFlag: false,
    reason: 'resubmittable',
  };
}

export interface PassportSubmitGuardInput {
  passportSaving: boolean;
  submitInFlight: boolean;
  submissionOutcomeState: string | null | undefined;
  reconcilingSubmitStatus: boolean;
}

export interface PassportSubmitGuardResult {
  allowed: boolean;
  reason?: 'in_flight' | 'reconciliation_unresolved';
}

export function canSubmitPassportForReview(
  input: PassportSubmitGuardInput
): PassportSubmitGuardResult {
  if (input.passportSaving || input.submitInFlight) {
    return { allowed: false, reason: 'in_flight' };
  }
  if (
    input.reconcilingSubmitStatus ||
    input.submissionOutcomeState === 'submission_outcome_unknown'
  ) {
    return { allowed: false, reason: 'reconciliation_unresolved' };
  }
  return { allowed: true };
}

export const PORTAL_PARTNERS_STORAGE_KEY = 'idemo_portal_partners';

export interface PortalPartnersSanitizeResult<T> {
  sanitized: T[];
  scrubbedCount: number;
}

export function sanitizePortalPartnersList<T>(
  records: readonly T[]
): PortalPartnersSanitizeResult<T> {
  let scrubbedCount = 0;
  const sanitized = records.map((record) => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      return record;
    }
    const rec = record as Record<string, unknown>;
    if ('pin' in rec && rec.pin !== '') {
      scrubbedCount += 1;
      return { ...rec, pin: '' } as T;
    }
    return record;
  });
  return { sanitized, scrubbedCount };
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface CachedPortalPartnersSanitizeOutcome {
  status: 'sanitized' | 'clean' | 'missing' | 'malformed' | 'storage_unavailable';
  scrubbedCount: number;
  parsedPartners: any[] | null;
}

export function sanitizeCachedPortalPartnersStorage(
  storage: StorageLike = safeStorage
): CachedPortalPartnersSanitizeOutcome {
  let raw: string | null;
  try {
    raw = storage.getItem(PORTAL_PARTNERS_STORAGE_KEY);
  } catch {
    return { status: 'storage_unavailable', scrubbedCount: 0, parsedPartners: null };
  }

  if (raw === null || raw === undefined || raw === '') {
    return { status: 'missing', scrubbedCount: 0, parsedPartners: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'malformed', scrubbedCount: 0, parsedPartners: null };
  }

  if (!Array.isArray(parsed)) {
    return { status: 'malformed', scrubbedCount: 0, parsedPartners: null };
  }

  const { sanitized, scrubbedCount } = sanitizePortalPartnersList(parsed);
  if (scrubbedCount > 0) {
    try {
      storage.setItem(PORTAL_PARTNERS_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      return { status: 'storage_unavailable', scrubbedCount, parsedPartners: sanitized };
    }
    return { status: 'sanitized', scrubbedCount, parsedPartners: sanitized };
  }

  return { status: 'clean', scrubbedCount: 0, parsedPartners: sanitized };
}

const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
const getEnvVar = (key: string): string => {
  if (metaEnv[key]) return metaEnv[key];
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key] as string;
  }
  return '';
};

function getFunctionUrl(endpoint: string): string {
  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  return `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/partner_resolution/${endpoint.replace(/^\/+/, '')}`;
}

function getAnonKey(): string {
  return getEnvVar('VITE_SUPABASE_ANON_KEY');
}

const sha256 = async (text: string): Promise<string> => {
  const msgUint8 = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

export async function loginPartner(publicCode: string, pin: string): Promise<PartnerLoginResult> {
  const codeClean = publicCode.trim().replace(/\s+/g, ' ');
  const pinClean = pin.trim();

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl) {
    return {
      success: false,
      errorCode: 'CONFIG_ERROR',
      error: 'CONFIG_ERROR: Database connection URL missing. Cannot perform server-side authentication.'
    };
  }

  const url = getFunctionUrl('login');
  const anonKey = getAnonKey();

  const attemptLoginRequest = async (candidateCode: string) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
      },
      body: JSON.stringify({ public_code: candidateCode, pin: pinClean }),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  };

  try {
    let { res, data } = await attemptLoginRequest(codeClean);

    // If partner code contains underscores instead of spaces (or spaces instead of underscores), retry once with normalized variant
    if ((!res.ok || !data.success) && res.status === 401) {
      const altCode = codeClean.includes('_')
        ? codeClean.replace(/_+/g, ' ').trim()
        : codeClean.includes(' ')
          ? codeClean.replace(/\s+/g, '_')
          : null;
      if (altCode && altCode !== codeClean) {
        const retryResult = await attemptLoginRequest(altCode);
        if (retryResult.res.ok && retryResult.data.success) {
          res = retryResult.res;
          data = retryResult.data;
        }
      }
    }

    if (!res.ok || !data.success) {
      return {
        success: false,
        errorCode: data.error || `HTTP_${res.status}`,
        error: data.message || data.error || `HTTP ${res.status}: Partner authentication failed.`,
      };
    }

    const normalizedCountryCode =
      typeof data.partner.country_code === 'string' && data.partner.country_code.trim()
        ? data.partner.country_code.trim().toUpperCase()
        : undefined;

    const session: PartnerSessionData = {
      sessionToken: data.session_token,
      partnerId: data.partner.id,
      publicCode: data.partner.public_code,
      name: data.partner.name,
      countryCode: normalizedCountryCode,
      mustChangePin: !!data.partner.must_change_pin,
      expiresAt: data.expires_at,
      createdAt: new Date().toISOString(),
    };

    partnerSessionStorage.savePartnerSession(session);

    return {
      success: true,
      partner: {
        id: data.partner.id,
        public_code: data.partner.public_code,
        name: data.partner.name,
        country_code: normalizedCountryCode ?? null,
        must_change_pin: !!data.partner.must_change_pin,
      },
    };
  } catch (err: any) {
    return {
      success: false,
      errorCode: 'NETWORK_FAILURE',
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
    };
  }
}

const VALID_ONBOARDING_COUNTRY_ISO_RE = /^[A-Z]{2}$/;
const UUID_V4_OR_STANDARD_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Authoritative Stage P2.3 country-scoped onboarding availability check.
 * Calls GET /onboarding/availability?country_code=<ISO2>, fails closed on any
 * missing/invalid/ZZ/mismatched/malformed response, and never defaults to RS.
 */
export async function checkPartnerOnboardingAvailability(
  countryCode: string,
  options?: { signal?: AbortSignal }
): Promise<PartnerOnboardingAvailabilityResult> {
  const cleanCc = String(countryCode || '').trim().toUpperCase();
  if (!cleanCc || !VALID_ONBOARDING_COUNTRY_ISO_RE.test(cleanCc)) {
    return {
      success: false,
      country_code: cleanCc,
      available: false,
      reason_code: 'INVALID_COUNTRY_CODE',
      error: 'A valid destination country code is required.',
    };
  }
  if (cleanCc === 'ZZ') {
    return {
      success: true,
      country_code: 'ZZ',
      available: false,
      reason_code: 'TEST_COUNTRY_BLOCKED',
    };
  }

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl) {
    return {
      success: false,
      country_code: cleanCc,
      available: false,
      reason_code: 'BACKEND_UNAVAILABLE',
      error: 'BACKEND_UNAVAILABLE: Server configuration missing.',
    };
  }

  const url = `${getFunctionUrl('onboarding/availability')}?country_code=${encodeURIComponent(cleanCc)}`;
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: options?.signal,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    });
    const data = await res.json().catch(() => null);
    if (
      !res.ok ||
      !data ||
      typeof data !== 'object' ||
      data.success !== true ||
      typeof data.available !== 'boolean' ||
      typeof data.country_code !== 'string' ||
      data.country_code.trim().toUpperCase() !== cleanCc
    ) {
      return {
        success: false,
        country_code: cleanCc,
        available: false,
        reason_code:
          (data && typeof data.reason_code === 'string' && data.reason_code) ||
          (data && typeof data.error === 'string' && data.error) ||
          'INVALID_AVAILABILITY_RESPONSE',
        error: (data && typeof data.message === 'string' && data.message) || 'Onboarding availability could not be verified.',
      };
    }

    return {
      success: true,
      country_code: cleanCc,
      available: data.available === true,
      reason_code: typeof data.reason_code === 'string' ? data.reason_code : (data.available ? 'AVAILABLE' : 'UNAVAILABLE'),
      checked_at: typeof data.checked_at === 'string' ? data.checked_at : undefined,
    };
  } catch (err: any) {
    if (err?.name === 'AbortError' || options?.signal?.aborted) {
      return {
        success: false,
        country_code: cleanCc,
        available: false,
        reason_code: 'REQUEST_ABORTED',
        aborted: true,
        error: 'REQUEST_ABORTED',
      };
    }
    return {
      success: false,
      country_code: cleanCc,
      available: false,
      reason_code: 'NETWORK_FAILURE',
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
    };
  }
}

/**
 * Authoritative Stage P2.3 Step-1 onboarding authentication.
 * Calls POST /onboarding/login with mandatory expected_country_code.
 * Does NOT persist the template session into individual partnerSessionStorage.
 */
export async function authenticatePartnerOnboarding(
  publicCode: string,
  pin: string,
  expectedCountryCode: string
): Promise<PartnerOnboardingLoginResult> {
  const codeClean = String(publicCode || '').trim().toUpperCase();
  const pinClean = String(pin || '').trim();
  const cleanCc = String(expectedCountryCode || '').trim().toUpperCase();

  if (!cleanCc || !VALID_ONBOARDING_COUNTRY_ISO_RE.test(cleanCc)) {
    return {
      success: false,
      errorCode: 'MISSING_COUNTRY_CONTEXT',
      error: 'Destination country context is required for onboarding.',
    };
  }
  if (cleanCc === 'ZZ') {
    return {
      success: false,
      errorCode: 'TEST_COUNTRY_BLOCKED',
      error: 'Partner onboarding is permanently disabled for test countries.',
    };
  }
  if (!codeClean || !pinClean) {
    return {
      success: false,
      errorCode: 'MISSING_FIELDS',
      error: 'Onboarding code and invitation PIN are required.',
    };
  }

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl) {
    return {
      success: false,
      errorCode: 'BACKEND_UNAVAILABLE',
      error: 'BACKEND_UNAVAILABLE: Real backend configuration is required.',
    };
  }

  const url = getFunctionUrl('onboarding/login');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({
        public_code: codeClean,
        pin: pinClean,
        expected_country_code: cleanCc,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (
      !res.ok ||
      !data?.success ||
      typeof data.session_token !== 'string' ||
      !data.partner ||
      data.partner.is_onboarding_template !== true ||
      String(data.partner.country_code || '').trim().toUpperCase() !== cleanCc
    ) {
      return {
        success: false,
        httpStatus: res.status,
        errorCode: data?.error_code || data?.error || `HTTP_${res.status}`,
        error: data?.message || data?.error || `HTTP ${res.status}: Onboarding authentication failed.`,
      };
    }

    return {
      success: true,
      httpStatus: res.status,
      sessionToken: data.session_token,
      expiresAt: data.expires_at,
      partner: {
        id: data.partner.id,
        public_code: data.partner.public_code,
        name: data.partner.name,
        country_code: cleanCc,
        is_onboarding_template: true,
        must_change_pin: true,
      },
    };
  } catch (err: any) {
    return {
      success: false,
      errorCode: 'NETWORK_FAILURE',
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
    };
  }
}

/**
 * Authoritative Stage P2.3 Step-2 onboarding completion.
 * Calls POST /onboarding/complete with explicit separate fields and stable idempotency_key.
 * Never fabricates success, never rotates idempotency_key on timeout/unknown outcome,
 * and expects personal /login handoff (zero session_token returned here).
 */
export async function completePartnerOnboarding(params: {
  sessionToken: string;
  currentPin: string;
  newPin: string;
  confirmNewPin: string;
  partnerName: string;
  expectedCountryCode: string;
  idempotencyKey: string;
}): Promise<PartnerOnboardingCompleteResult> {
  const sessionToken = String(params.sessionToken || '').trim();
  const cleanCurrentPin = String(params.currentPin || '').trim();
  const cleanNewPin = String(params.newPin || '').trim();
  const cleanConfirmPin = String(params.confirmNewPin || '').trim();
  const cleanName = String(params.partnerName || '').trim().replace(/\s+/g, ' ');
  const cleanCc = String(params.expectedCountryCode || '').trim().toUpperCase();
  const cleanIdemKey = String(params.idempotencyKey || '').trim();

  if (!sessionToken || sessionToken.startsWith('mock_session_')) {
    return {
      success: false,
      errorCode: 'MISSING_SESSION',
      error: 'Onboarding session is missing or invalid.',
    };
  }
  if (!cleanCc || !VALID_ONBOARDING_COUNTRY_ISO_RE.test(cleanCc) || cleanCc === 'ZZ') {
    return {
      success: false,
      errorCode: cleanCc === 'ZZ' ? 'TEST_COUNTRY_BLOCKED' : 'MISSING_COUNTRY_CONTEXT',
      error: 'Valid destination country context is required.',
    };
  }
  if (!UUID_V4_OR_STANDARD_RE.test(cleanIdemKey)) {
    return {
      success: false,
      errorCode: 'INVALID_IDEMPOTENCY_KEY',
      error: 'Invalid registration attempt identifier.',
    };
  }
  if (!cleanName || cleanName.length < 3 || cleanName.length > 16) {
    return {
      success: false,
      errorCode: 'INVALID_PARTNER_NAME',
      error: 'Partner code must be between 3 and 16 characters.',
    };
  }
  if (cleanNewPin !== cleanConfirmPin) {
    return {
      success: false,
      errorCode: 'PIN_MISMATCH',
      error: 'New PIN and confirmation do not match.',
    };
  }
  if (!/^[0-9]{4}$/.test(cleanNewPin)) {
    return {
      success: false,
      errorCode: 'INVALID_PIN_FORMAT',
      error: 'PIN must be exactly 4 digits.',
    };
  }
  if (cleanNewPin === '1234' || cleanNewPin === '4321') {
    return {
      success: false,
      errorCode: 'TRIVIAL_PIN',
      error: 'PIN cannot be sequential (e.g. 1234 or 4321).',
    };
  }
  if (['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999'].includes(cleanNewPin)) {
    return {
      success: false,
      errorCode: 'REPEATED_PIN',
      error: 'PIN cannot consist of four identical digits.',
    };
  }
  if (cleanNewPin === cleanCurrentPin) {
    return {
      success: false,
      errorCode: 'PIN_REUSE',
      error: 'Personal PIN must differ from the invitation PIN.',
    };
  }

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl) {
    return {
      success: false,
      errorCode: 'BACKEND_UNAVAILABLE',
      error: 'BACKEND_UNAVAILABLE: Real backend configuration is required.',
    };
  }

  const url = getFunctionUrl('onboarding/complete');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'x-partner-session': sessionToken,
      },
      body: JSON.stringify({
        current_pin: cleanCurrentPin,
        new_pin: cleanNewPin,
        confirm_new_pin: cleanConfirmPin,
        partner_name: cleanName,
        expected_country_code: cleanCc,
        idempotency_key: cleanIdemKey,
      }),
    });

    const data = await res.json().catch(() => ({}));
    const responseErrorCode = data?.error_code || data?.error || `HTTP_${res.status}`;

    if (res.status === 503 || responseErrorCode === 'ONBOARDING_OUTCOME_UNKNOWN') {
      return {
        success: false,
        outcomeUnknown: true,
        httpStatus: res.status,
        errorCode: 'ONBOARDING_OUTCOME_UNKNOWN',
        error: data?.message || 'Registration status is uncertain after a server timeout. Please verify or retry safely.',
      };
    }

    if (!res.ok || !data?.success) {
      return {
        success: false,
        httpStatus: res.status,
        errorCode: responseErrorCode,
        error: data?.message || data?.error || `HTTP ${res.status}: Partner registration could not be completed.`,
      };
    }

    const returnedCountry = String(data.country_code || '').trim().toUpperCase();
    if (returnedCountry !== cleanCc) {
      return {
        success: false,
        httpStatus: res.status,
        errorCode: 'COUNTRY_MISMATCH',
        error: 'Returned registration country did not match the selected destination.',
      };
    }

    return {
      success: true,
      httpStatus: res.status,
      partnerId: data.partner_id,
      publicCode: data.public_code,
      name: data.name,
      countryCode: returnedCountry,
      code: data.code,
      idempotentReplay: data.idempotent_replay === true,
      studioVerificationStatus: data.studio_verification_status,
      conciergeRoutingEligible: data.concierge_routing_eligible === true,
      isOpenForInquiries: data.is_open_for_inquiries === true,
      mustChangePin: data.must_change_pin === true,
      sessionHandoff: data.session_handoff,
    };
  } catch (err: any) {
    return {
      success: false,
      outcomeUnknown: true,
      errorCode: 'NETWORK_FAILURE',
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
    };
  }
}

/**
 * Retired legacy helper — hardcoded 'IDEMO' / '1611' template provisioning is
 * permanently removed in Stage P2.3 (universal IDEMO-<ISO2> templates and
 * country-scoped /onboarding/login + /onboarding/complete are authoritative).
 * Preserved as a fail-closed stub so protected Studio callers compile safely
 * without ever using hardcoded credentials or fabricating success.
 */
export async function provisionNewPartnerOnServer(
  _partnerName: string,
  _newPin: string
): Promise<{ success: boolean; partnerId?: string; publicCode?: string; error?: string }> {
  return {
    success: false,
    error:
      'LEGACY_PROVISIONING_RETIRED: Hardcoded legacy IDEMO template provisioning has been retired. Use country-scoped partner onboarding or the dedicated Studio partner provisioning workflow.',
  };
}

export interface StudioProvisionPartnerInput {
  countryCode: string;
  partnerName: string;
  publicCode: string;
  tempPin: string;
  profileOverrides?: Record<string, any> | null;
  idempotencyKey?: string | null;
  studioToken?: string | null;
}

export interface StudioProvisionPartnerResult {
  success: boolean;
  partnerId?: string;
  publicCode?: string;
  name?: string;
  countryCode?: string;
  status?: string;
  studioLifecycleStage?: string;
  studioVerificationStatus?: string;
  conciergeRoutingEligible?: boolean;
  canPublishPrivileges?: boolean;
  canPublishPrivateEscapes?: boolean;
  isOpenForInquiries?: boolean;
  mustChangePin?: boolean;
  idempotentReplay?: boolean;
  error?: string;
  message?: string;
}

/**
 * Authoritative Stage P2.4 authenticated Studio manual partner provisioning.
 * Invokes `admin_provision_partner_secure` under the signed-in Studio operator's
 * Supabase JWT (with authenticated Edge fallback to POST /admin/provision-partner).
 * Never uses retired shared IDEMO template credentials and never fabricates local success.
 */
export async function provisionPartnerInStudio(
  input: StudioProvisionPartnerInput
): Promise<StudioProvisionPartnerResult> {
  const cleanCc = String(input.countryCode || '').trim().toUpperCase();
  const cleanName = String(input.partnerName || '').trim().replace(/\s+/g, ' ');
  const cleanCode = String(input.publicCode || '').trim().replace(/\s+/g, ' ').toUpperCase();
  const cleanPin = String(input.tempPin || '').trim();
  const cleanIdem = input.idempotencyKey ? String(input.idempotencyKey).trim() : null;

  if (!cleanCc || !VALID_ONBOARDING_COUNTRY_ISO_RE.test(cleanCc)) {
    return {
      success: false,
      error: 'MISSING_COUNTRY_CONTEXT',
      message: 'An explicit 2-letter ISO destination country code is required.',
    };
  }
  if (cleanCc === 'ZZ') {
    return {
      success: false,
      error: 'TEST_COUNTRY_BLOCKED',
      message: 'Manual partner provisioning is permanently disabled for test countries.',
    };
  }
  if (!cleanName || cleanName.length < 2 || cleanName.length > 120) {
    return {
      success: false,
      error: 'INVALID_PARTNER_NAME',
      message: 'Partner display name must be between 2 and 120 characters.',
    };
  }
  if (!cleanCode || cleanCode.length < 3 || cleanCode.length > 16) {
    return {
      success: false,
      error: 'INVALID_PARTNER_CODE_FORMAT',
      message: 'Partner public code must be between 3 and 16 characters.',
    };
  }
  if (/^IDEMO([-_\s]|$)/i.test(cleanCode) || cleanCode.toLowerCase() === 'p-onboarding-template-000') {
    return {
      success: false,
      error: 'CODE_RESERVED',
      message: 'Selected partner code belongs to the reserved IDEMO template namespace.',
    };
  }
  if (!/^[0-9]{4}$/.test(cleanPin)) {
    return {
      success: false,
      error: 'INVALID_PIN_FORMAT',
      message: 'Temporary initial PIN must be exactly 4 digits.',
    };
  }
  if (cleanPin === '1234' || cleanPin === '4321') {
    return {
      success: false,
      error: 'TRIVIAL_PIN',
      message: 'Temporary initial PIN cannot be sequential (1234 / 4321).',
    };
  }
  if (['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999'].includes(cleanPin)) {
    return {
      success: false,
      error: 'REPEATED_PIN',
      message: 'Temporary initial PIN cannot consist of four identical digits.',
    };
  }
  if (cleanIdem && !UUID_V4_OR_STANDARD_RE.test(cleanIdem)) {
    return {
      success: false,
      error: 'INVALID_IDEMPOTENCY_KEY',
      message: 'Invalid provisioning idempotency identifier.',
    };
  }

  let effectiveToken = input.studioToken?.trim() || null;
  let resultData: any = null;
  let rpcErrCode: string | null = null;
  let rpcErrMsg: string | null = null;

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const activeSession = await ensureStudioSupabaseSession();
      if (!effectiveToken && activeSession?.access_token) {
        effectiveToken = activeSession.access_token;
      }

      if (effectiveToken) {
        const { data, error } = await supabase.rpc('admin_provision_partner_secure', {
          p_country_code: cleanCc,
          p_partner_name: cleanName,
          p_public_code: cleanCode,
          p_temp_pin: cleanPin,
          p_profile_overrides: input.profileOverrides || null,
          p_idempotency_key: cleanIdem,
        });

        if (!error && data && data.success === true) {
          resultData = data;
        } else if (!error && data && data.success === false) {
          return {
            success: false,
            error: data.error || 'PROVISIONING_REJECTED',
            message: data.message || 'Partner provisioning was rejected by Supabase.',
          };
        } else if (error) {
          rpcErrCode = error.code || 'RPC_ERROR';
          rpcErrMsg = error.message || 'Database RPC error';
        }
      }
    } catch (err: any) {
      rpcErrCode = 'RPC_EXCEPTION';
      rpcErrMsg = err?.message || String(err);
    }
  }

  if (!resultData && effectiveToken) {
    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    const anonKey = getAnonKey();
    if (supabaseUrl && anonKey) {
      try {
        const res = await fetch(getFunctionUrl('admin/provision-partner'), {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            apikey: anonKey,
            Authorization: `Bearer ${effectiveToken}`,
          },
          body: JSON.stringify({
            country_code: cleanCc,
            partner_name: cleanName,
            public_code: cleanCode,
            temp_pin: cleanPin,
            profile_overrides: input.profileOverrides || null,
            idempotency_key: cleanIdem,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.success === true) {
          resultData = data;
        } else {
          return {
            success: false,
            error: data?.error || `HTTP_${res.status}`,
            message: data?.message || rpcErrMsg || `Partner provisioning failed (HTTP ${res.status}).`,
          };
        }
      } catch (err: any) {
        return {
          success: false,
          error: 'NETWORK_FAILURE',
          message: err?.message || rpcErrMsg || 'Network failure during Studio partner provisioning.',
        };
      }
    }
  }

  if (!effectiveToken && !resultData) {
    return {
      success: false,
      error: 'UNAUTHORIZED',
      message: 'Authenticated Studio operator session is required to provision a new partner.',
    };
  }

  if (!resultData || resultData.success !== true || !resultData.partner_id) {
    return {
      success: false,
      error: rpcErrCode || 'PROVISIONING_FAILED',
      message: rpcErrMsg || 'Could not provision partner in Supabase.',
    };
  }

  return {
    success: true,
    partnerId: String(resultData.partner_id),
    publicCode: String(resultData.public_code || cleanCode),
    name: String(resultData.name || cleanName),
    countryCode: String(resultData.country_code || cleanCc).trim().toUpperCase(),
    status: String(resultData.status || 'active'),
    studioLifecycleStage: String(resultData.studio_lifecycle_stage || 'Candidate'),
    studioVerificationStatus: String(resultData.studio_verification_status || 'unverified'),
    conciergeRoutingEligible: resultData.concierge_routing_eligible === true,
    canPublishPrivileges: resultData.can_publish_privileges === true,
    canPublishPrivateEscapes: resultData.can_publish_private_escapes === true,
    isOpenForInquiries: resultData.is_open_for_inquiries === true,
    mustChangePin: resultData.must_change_pin !== false,
    idempotentReplay: resultData.idempotent_replay === true,
  };
}

export async function logoutPartner(): Promise<{ success: boolean }> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) {
    partnerSessionStorage.clearPartnerSession();
    return { success: true };
  }

  const url = getFunctionUrl('logout');
  const anonKey = getAnonKey();

  try {
    await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
    }).catch(() => {});
  } finally {
    partnerSessionStorage.clearPartnerSession();
  }

  return { success: true };
}

export function getCurrentPartner(): PartnerSessionData | null {
  return partnerSessionStorage.getPartnerSession();
}

export async function fetchAuthenticatedPartnerProfile(): Promise<FetchProfileResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) {
    return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };
  }

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return {
      success: true,
      profile: {
        id: session.partnerId,
        public_code: session.publicCode,
        name: session.name,
        status: 'active',
        is_open_for_inquiries: true,
        contact_preference: 'WhatsApp',
        must_change_pin: session.mustChangePin,
      }
    };
  }

  const url = getFunctionUrl('me');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success) {
      if (res.status === 401) {
        partnerSessionStorage.clearPartnerSession();
      }
      return {
        success: false,
        error: data.message || data.error || `HTTP ${res.status}: Failed to load authenticated partner profile.`,
      };
    }

    const normalizedCountryCode =
      typeof data.partner.country_code === 'string' && data.partner.country_code.trim()
        ? data.partner.country_code.trim().toUpperCase()
        : session.countryCode;

    if (normalizedCountryCode && session.countryCode !== normalizedCountryCode) {
      partnerSessionStorage.savePartnerSession({
        ...session,
        countryCode: normalizedCountryCode,
      });
    }

    return {
      success: true,
      profile: {
        id: data.partner.id,
        public_code: data.partner.public_code,
        name: data.partner.name,
        country_code: normalizedCountryCode ?? null,
        status: data.partner.status || 'active',
        is_open_for_inquiries: data.partner.is_open_for_inquiries ?? true,
        contact_preference: data.partner.contact_preference || 'WhatsApp',
        must_change_pin: !!data.partner.must_change_pin,
        expires_at: data.partner.expires_at,
      },
    };
  } catch (err: any) {
    return {
      success: false,
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
    };
  }
}

export async function fetchPartnerOpportunities(scope: 'new' | 'active' | 'history' = 'new'): Promise<PartnerOpportunitiesResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) {
    return { success: false, error: 'UNAUTHORIZED: Partner session missing or expired.' };
  }

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return {
      success: true,
      scope,
      opportunities: []
    };
  }

  const url = `${getFunctionUrl('opportunities')}?scope=${scope}`;
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success) {
      if (res.status === 401) {
        partnerSessionStorage.clearPartnerSession();
      }
      return {
        success: false,
        errorCode: data.code || data.error_code || data.error || `HTTP_${res.status}`,
        error: data.message || data.error || `HTTP ${res.status}: Failed to fetch opportunities.`,
      };
    }

    return {
      success: true,
      scope: data.scope,
      opportunities: data.opportunities || [],
    };
  } catch (err: any) {
    return {
      success: false,
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
    };
  }
}

export interface PartnerAssignedRecommendationItem {
  id?: string;
  recommendation_id: string;
  canonical_recommendation_id?: string;
  recommendation_source_id?: string | null;
  qualification_state?: string;
  participation_state?: string;
  routing_state?: string;
  passport_state?: string;
  priority_rank?: number;
}

export interface PartnerAssignedRecommendationsResult {
  success: boolean;
  partner_id?: string;
  assignments?: PartnerAssignedRecommendationItem[];
  error?: string;
}

export async function fetchPartnerAssignedRecommendations(): Promise<PartnerAssignedRecommendationsResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) {
    return { success: false, error: "UNAUTHORIZED: Partner session missing or expired." };
  }

  const supabaseUrl = getEnvVar("VITE_SUPABASE_URL");
  if (!supabaseUrl || session.sessionToken.startsWith("mock_session_")) {
    return {
      success: true,
      partner_id: session.partnerId,
      assignments: []
    };
  }

  const url = `${getFunctionUrl("assigned-recommendations")}`;
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "apikey": anonKey,
        "Authorization": `Bearer ${anonKey}`,
        "x-partner-session": session.sessionToken,
      },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      if (res.status === 401) {
        partnerSessionStorage.clearPartnerSession();
      }
      return {
        success: false,
        error: data.message || data.error || `HTTP ${res.status}: Failed to fetch assigned recommendations.`,
      };
    }

    return {
      success: true,
      partner_id: data.partner_id,
      assignments: data.assignments || [],
    };
  } catch (err: any) {
    return {
      success: false,
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
    };
  }
}

export async function viewPartnerOpportunity(matchId: string): Promise<PartnerActionResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return {
      success: true,
      match_id: matchId,
      status: 'viewed'
    };
  }

  const url = getFunctionUrl('opportunities/view');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({ match_id: matchId }),
    });

    const data = await res.json().catch(() => ({}));
    return {
      success: !!data.success,
      match_id: matchId,
      status: data.status,
      error: data.message,
    };
  } catch (err: any) {
    return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
  }
}

const inFlightPartnerOpportunityActions = new Map<string, Promise<PartnerActionResult>>();

function runDeduplicatedPartnerAction(
  actionName: string,
  matchId: string,
  fn: () => Promise<PartnerActionResult>
): Promise<PartnerActionResult> {
  const key = `${actionName}:${String(matchId || '').trim()}`;
  const existing = inFlightPartnerOpportunityActions.get(key);
  if (existing) return existing;
  const promise = fn().finally(() => {
    inFlightPartnerOpportunityActions.delete(key);
  });
  inFlightPartnerOpportunityActions.set(key, promise);
  return promise;
}

export async function acceptPartnerOpportunity(matchId: string, message: string): Promise<PartnerActionResult> {
  return runDeduplicatedPartnerAction('accept', matchId, async () => {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    const isAuthorizedSynthetic = isAuthorizedSyntheticDevContext({
      sessionToken: session.sessionToken,
      matchId,
    });
    if (isAuthorizedSynthetic) {
      return {
        success: true,
        match_id: matchId,
        status: 'accepted',
      };
    }
    if (!supabaseUrl) {
      return { success: false, error: 'CONFIG_ERROR: Database connection URL missing.' };
    }

    const url = getFunctionUrl('opportunities/accept');
    const anonKey = getAnonKey();

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
        body: JSON.stringify({ match_id: matchId, message }),
      });

      const data = await res.json().catch(() => ({}));
      return {
        success: res.ok && !!data.success,
        match_id: matchId,
        response_id: data.response_id,
        status: data.status,
        error: data.message || data.error || (!res.ok ? `HTTP_${res.status}: Failed to accept opportunity.` : undefined),
      };
    } catch (err: any) {
      return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
    }
  });
}

export async function declinePartnerOpportunity(matchId: string, message?: string): Promise<PartnerActionResult> {
  return runDeduplicatedPartnerAction('decline', matchId, async () => {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    if (isAuthorizedSyntheticDevContext({ sessionToken: session.sessionToken, matchId })) {
      return {
        success: true,
        match_id: matchId,
        status: 'declined',
      };
    }
    if (!supabaseUrl) {
      return { success: false, error: 'CONFIG_ERROR: Database connection URL missing.' };
    }

    const url = getFunctionUrl('opportunities/decline');
    const anonKey = getAnonKey();

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
        body: JSON.stringify({ match_id: matchId, message }),
      });

      const data = await res.json().catch(() => ({}));
      return {
        success: res.ok && !!data.success,
        match_id: matchId,
        status: data.status,
        error: data.message || data.error || (!res.ok ? `HTTP_${res.status}: Failed to decline opportunity.` : undefined),
      };
    } catch (err: any) {
      return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
    }
  });
}

export async function proposePartnerAlternative(
  matchId: string,
  proposedStartAt: string,
  proposedEndAt: string,
  message: string
): Promise<PartnerActionResult> {
  return runDeduplicatedPartnerAction('propose', matchId, async () => {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

    const startMs = Date.parse(proposedStartAt);
    const endMs = Date.parse(proposedEndAt);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      return { success: false, error: 'INVALID_INPUT: Alternative proposal requires valid start and end timestamps.' };
    }

    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    if (isAuthorizedSyntheticDevContext({ sessionToken: session.sessionToken, matchId })) {
      return {
        success: true,
        match_id: matchId,
        status: 'proposed',
      };
    }
    if (!supabaseUrl) {
      return { success: false, error: 'CONFIG_ERROR: Database connection URL missing.' };
    }

    const url = getFunctionUrl('opportunities/propose');
    const anonKey = getAnonKey();

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
        body: JSON.stringify({
          match_id: matchId,
          proposed_start_at: proposedStartAt,
          proposed_end_at: proposedEndAt,
          message,
        }),
      });

      const data = await res.json().catch(() => ({}));
      return {
        success: res.ok && !!data.success,
        match_id: matchId,
        response_id: data.response_id,
        status: data.status,
        error: data.message || data.error || (!res.ok ? `HTTP_${res.status}: Failed to propose alternative.` : undefined),
      };
    } catch (err: any) {
      return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
    }
  });
}

export async function acceptPartnerCounterOffer(matchId: string, message?: string): Promise<PartnerActionResult> {
  return runDeduplicatedPartnerAction('accept_counter', matchId, async () => {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    if (isAuthorizedSyntheticDevContext({ sessionToken: session.sessionToken, matchId })) {
      return {
        success: true,
        match_id: matchId,
        status: 'accepted',
      };
    }
    if (!supabaseUrl) {
      return { success: false, error: 'CONFIG_ERROR: Database connection URL missing.' };
    }

    const url = getFunctionUrl('opportunities/accept-counter');
    const anonKey = getAnonKey();

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
        body: JSON.stringify({ match_id: matchId, message }),
      });

      const data = await res.json().catch(() => ({}));
      return {
        success: res.ok && !!data.success,
        match_id: matchId,
        response_id: data.response_id,
        status: data.status,
        error: data.message || data.error || (!res.ok ? `HTTP_${res.status}: Failed to accept counter offer.` : undefined),
      };
    } catch (err: any) {
      return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
    }
  });
}

export async function declinePartnerCounterOffer(matchId: string, message?: string): Promise<PartnerActionResult> {
  return runDeduplicatedPartnerAction('decline_counter', matchId, async () => {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    if (isAuthorizedSyntheticDevContext({ sessionToken: session.sessionToken, matchId })) {
      return {
        success: true,
        match_id: matchId,
        status: 'declined',
      };
    }
    if (!supabaseUrl) {
      return { success: false, error: 'CONFIG_ERROR: Database connection URL missing.' };
    }

    const url = getFunctionUrl('opportunities/decline-counter');
    const anonKey = getAnonKey();

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
        body: JSON.stringify({ match_id: matchId, message }),
      });

      const data = await res.json().catch(() => ({}));
      return {
        success: res.ok && !!data.success,
        match_id: matchId,
        status: data.status,
        error: data.message || data.error || (!res.ok ? `HTTP_${res.status}: Failed to decline counter offer.` : undefined),
      };
    } catch (err: any) {
      return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
    }
  });
}

export const acceptCounterOpportunity = acceptPartnerCounterOffer;
export const declineCounterOpportunity = declinePartnerCounterOffer;

export async function withdrawPartnerOpportunity(matchId: string, message?: string): Promise<PartnerActionResult> {
  return runDeduplicatedPartnerAction('withdraw', matchId, async () => {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    if (isAuthorizedSyntheticDevContext({ sessionToken: session.sessionToken, matchId })) {
      return {
        success: true,
        match_id: matchId,
        status: 'withdrawn',
      };
    }
    if (!supabaseUrl) {
      return { success: false, error: 'CONFIG_ERROR: Database connection URL missing.' };
    }

    const url = getFunctionUrl('opportunities/withdraw');
    const anonKey = getAnonKey();

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
        body: JSON.stringify({ match_id: matchId, message }),
      });

      const data = await res.json().catch(() => ({}));
      return {
        success: res.ok && !!data.success,
        match_id: matchId,
        status: data.status,
        error: data.message || data.error || (!res.ok ? `HTTP_${res.status}: Failed to withdraw opportunity.` : undefined),
      };
    } catch (err: any) {
      return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
    }
  });
}

export async function changePartnerPin(
  currentPin: string,
  newPin: string,
  confirmNewPin: string,
  partnerName?: string
): Promise<PartnerActionResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

  const trimmedName = partnerName ? partnerName.trim() : undefined;
  if (trimmedName && trimmedName.length > 16) {
    return {
      success: false,
      error: 'Naziv partnera ne može biti duži od 16 karaktera.',
      message: 'Naziv partnera ne može biti duži od 16 karaktera.'
    };
  }

  const cleanCurrentPin = currentPin.trim();
  const cleanNewPin = newPin.trim();
  const cleanConfirmPin = confirmNewPin.trim();

  // 1. Confirm new PIN match
  if (cleanNewPin !== cleanConfirmPin) {
    return {
      success: false,
      error: 'PIN_MISMATCH',
      message: 'Novi PIN i potvrda se ne poklapaju.'
    };
  }

  // 2. Validate PIN format & safety
  if (!/^[0-9]{4}$/.test(cleanNewPin)) {
    return {
      success: false,
      error: 'INVALID_PIN_FORMAT',
      message: 'PIN mora sadržati tačno 4 cifre.'
    };
  }

  if (cleanNewPin === '1234' || cleanNewPin === '4321') {
    return {
      success: false,
      error: 'TRIVIAL_PIN',
      message: 'PIN ne sme biti sekvencijalan.'
    };
  }

  if (['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999'].includes(cleanNewPin)) {
    return {
      success: false,
      error: 'REPEATED_PIN',
      message: 'PIN ne sme sadržati sve iste cifre.'
    };
  }

  if (cleanNewPin === cleanCurrentPin) {
    return {
      success: false,
      error: 'PIN_REUSE',
      message: 'Novi PIN ne može biti isti kao trenutni PIN.'
    };
  }

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return {
      success: false,
      status: 'BACKEND_UNAVAILABLE',
      error: 'BACKEND_UNAVAILABLE: Real backend configuration and valid partner session required.',
      message: 'BACKEND_UNAVAILABLE: Real backend configuration and valid partner session required.',
    };
  }

  const url = getFunctionUrl('change-pin');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({
        current_pin: cleanCurrentPin,
        new_pin: cleanNewPin,
        confirm_new_pin: cleanConfirmPin,
        partner_name: trimmedName || undefined,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (data.code === 'PIN_CHANGED_REAUTHENTICATION_REQUIRED' || data.success) {
      partnerSessionStorage.clearPartnerSession();
    }
    return {
      success: !!data.success,
      status: data.code || (data.success ? 'PIN_CHANGED' : 'ERROR'),
      message: data.message,
      error: data.message || data.error,
    };
  } catch (err: any) {
    return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
  }
}

export async function getPartnerProfileContent(): Promise<FetchProfileContentResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return { success: false, error: 'BACKEND_UNAVAILABLE: Real backend configuration and valid partner session required.' };
  }

  const url = getFunctionUrl('profile-content');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
    });

    const data = await res.json().catch(() => ({}));
    return {
      success: !!data.success,
      partner_id: data.partner_id,
      content: data.content,
      error: data.message || data.error,
    };
  } catch (err: any) {
    return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
  }
}

export async function authorizePhotoUpload(
  filename: string,
  mimeType: string,
  fileSize: number
): Promise<{ success: boolean; upload_url?: string; path?: string; mime_type?: string; error?: string }> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return { success: false, error: 'BACKEND_UNAVAILABLE: Real backend configuration and valid partner session required.' };
  }

  const url = getFunctionUrl('profile-content/upload-authorize');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({ filename, mime_type: mimeType, file_size: fileSize }),
    });

    const data = await res.json().catch(() => ({}));
    return {
      success: !!data.success,
      upload_url: data.upload_url,
      path: data.path,
      mime_type: data.mime_type,
      error: data.message || data.error,
    };
  } catch (err: any) {
    return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
  }
}

export async function uploadPhotoToSignedUrl(
  uploadUrl: string,
  file: File
): Promise<{ success: boolean; error?: string }> {
  if (!uploadUrl) {
    return { success: false, error: 'INVALID_UPLOAD_URL: Missing signed upload URL.' };
  }

  try {
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type,
      },
      body: file,
    });

    if (res.ok) {
      return { success: true };
    }

    const errData = await res.json().catch(() => null);
    const errText = errData?.message || errData?.error || (await res.text().catch(() => ''));
    return {
      success: false,
      error: `STORAGE_UPLOAD_FAILED: HTTP ${res.status}${errText ? ` - ${errText}` : ''}`,
    };
  } catch (err: any) {
    return {
      success: false,
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
    };
  }
}

export interface PartnerPassportProposal2Details {
  partnerType?: 'Individual' | 'Organisation' | string;
  website?: string | null;
  guideLicence?: string | null;
  pib?: string | null;
  languages?: string[] | null;
  transportCapacity?: string | null;
  transportArrangement?: TransportArrangement | null;
  transportCapacities?: TransportCapacityCategory[] | string[] | null;
  serviceCoverageScope?: ServiceCoverageScope | null;
  serviceCoverageRegions?: CanonicalRegionId[] | string[] | null;
  noticeWindow?: string | null;
  appliedRecRanks?: Record<string, SlotPriorityRank> | null;
  medicalCredentials?: import('./medicalTourismConfig').MedicalCredentialsDraft | null;
  hospitalityProfileDraft?: import('./privateEscapesConfig').HospitalityProfileDraft | null;
}

export async function savePartnerProfileDraft(
  introDraft: string | null,
  draftPhotoPath: string | null,
  draftPhotoMime: string | null,
  photoConsent: boolean,
  draftContactPhone?: string | null,
  draftContactEmail?: string | null,
  proposal?: {
    title?: string | null;
    category?: string | null;
    location?: string | null;
    rationale?: string | null;
  },
  appliedRecs?: string[] | null,
  appliedRecsNote?: string | null,
  canonicalRegion?: string | null,
  extraDetails?: PartnerPassportProposal2Details
): Promise<PartnerActionResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

  // 1. Sync directly to SafeStorage for instant local preservation
  try {
    const targetKey = `idemo_partner_passport_${(session.partnerId || '').toUpperCase()}`;
    const existingRaw = safeStorage.getItem(targetKey);
    const existing = existingRaw ? JSON.parse(existingRaw) : {};
    const nextLocalRecord: Record<string, unknown> = {
      ...existing,
      intro_draft: introDraft !== undefined ? introDraft : (existing.intro_draft ?? null),
      draft_photo_path: draftPhotoPath !== undefined ? draftPhotoPath : (existing.draft_photo_path ?? null),
      draft_photo_mime: draftPhotoMime !== undefined ? draftPhotoMime : (existing.draft_photo_mime ?? null),
      photo_consent_given: photoConsent !== undefined ? photoConsent : (existing.photo_consent_given ?? false),
      updated_at: new Date().toISOString(),
    };
    if (draftContactPhone !== undefined) nextLocalRecord.draft_contact_phone = draftContactPhone || null;
    if (draftContactEmail !== undefined) nextLocalRecord.draft_contact_email = draftContactEmail || null;
    if (canonicalRegion !== undefined) nextLocalRecord.canonical_region = canonicalRegion || null;
    if (appliedRecs !== undefined) nextLocalRecord.applied_recs = appliedRecs;
    if (appliedRecsNote !== undefined) nextLocalRecord.applied_recs_note = appliedRecsNote || null;
    if (extraDetails?.partnerType !== undefined) nextLocalRecord.partner_type = extraDetails.partnerType || 'Individual';
    if (extraDetails?.website !== undefined) nextLocalRecord.website = extraDetails.website || null;
    if (extraDetails?.guideLicence !== undefined) nextLocalRecord.guide_licence = extraDetails.guideLicence || null;
    if (extraDetails?.pib !== undefined) nextLocalRecord.pib = extraDetails.pib || null;
    if (extraDetails?.languages !== undefined) {
      nextLocalRecord.languages = Array.isArray(extraDetails.languages) ? extraDetails.languages : [];
    }
    if (extraDetails?.transportCapacity !== undefined) {
      nextLocalRecord.transport_capacity = extraDetails.transportCapacity || 'none';
    }
    if (extraDetails?.transportArrangement !== undefined) {
      nextLocalRecord.transport_arrangement = extraDetails.transportArrangement ?? null;
    }
    if (extraDetails?.transportCapacities !== undefined) {
      nextLocalRecord.transport_capacities = Array.isArray(extraDetails.transportCapacities)
        ? extraDetails.transportCapacities
        : null;
    }
    if (extraDetails?.serviceCoverageScope !== undefined) {
      nextLocalRecord.service_coverage_scope = extraDetails.serviceCoverageScope ?? null;
    }
    if (extraDetails?.serviceCoverageRegions !== undefined) {
      nextLocalRecord.service_coverage_regions = Array.isArray(extraDetails.serviceCoverageRegions)
        ? extraDetails.serviceCoverageRegions
        : null;
    }
    if (extraDetails?.noticeWindow !== undefined) {
      nextLocalRecord.notice_window = extraDetails.noticeWindow || '24h';
    }
    if (extraDetails?.appliedRecRanks !== undefined) {
      nextLocalRecord.applied_rec_ranks = sanitizeAppliedRecRanks(extraDetails.appliedRecRanks);
    }
    if (extraDetails?.medicalCredentials !== undefined) {
      nextLocalRecord.medical_credentials = extraDetails.medicalCredentials ?? null;
    }
    if (extraDetails?.hospitalityProfileDraft !== undefined) {
      nextLocalRecord.hospitality_profile_draft = extraDetails.hospitalityProfileDraft ?? null;
    }
    safeStorage.setItem(targetKey, JSON.stringify(nextLocalRecord));
  } catch (err) {
    console.warn('Local SafeStorage sync warning:', err);
  }

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return {
      success: false,
      status: 'local_only',
      error: 'BACKEND_UNAVAILABLE: Saved locally in SafeStorage only (remote persistence unavailable).',
      message: 'Passport draft saved locally in SafeStorage only.',
    };
  }

  const url = getFunctionUrl('profile-content/draft');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({
        intro_draft: introDraft,
        draft_photo_path: draftPhotoPath,
        draft_photo_mime: draftPhotoMime,
        photo_consent: photoConsent,
        ...(draftContactPhone !== undefined ? { draft_contact_phone: draftContactPhone || null } : {}),
        ...(draftContactEmail !== undefined ? { draft_contact_email: draftContactEmail || null } : {}),
        ...(proposal?.title !== undefined ? { proposed_rec_title: proposal.title || null } : {}),
        ...(proposal?.category !== undefined ? { proposed_rec_category: proposal.category || null } : {}),
        ...(proposal?.location !== undefined ? { proposed_rec_location: proposal.location || null } : {}),
        ...(proposal?.rationale !== undefined ? { proposed_rec_rationale: proposal.rationale || null } : {}),
        ...(appliedRecs !== undefined ? { applied_recs: appliedRecs } : {}),
        ...(extraDetails?.appliedRecRanks !== undefined ? { applied_rec_ranks: sanitizeAppliedRecRanks(extraDetails.appliedRecRanks) } : {}),
        ...(appliedRecsNote !== undefined ? { applied_recs_note: appliedRecsNote || null } : {}),
        ...(canonicalRegion !== undefined ? { canonical_region: canonicalRegion || null } : {}),
        ...(extraDetails?.partnerType !== undefined ? { partner_type: extraDetails.partnerType || 'Individual' } : {}),
        ...(extraDetails?.website !== undefined ? { website: extraDetails.website || null } : {}),
        ...(extraDetails?.guideLicence !== undefined ? { guide_licence: extraDetails.guideLicence || null } : {}),
        ...(extraDetails?.pib !== undefined ? { pib: extraDetails.pib || null } : {}),
        ...(extraDetails?.languages !== undefined ? { languages: Array.isArray(extraDetails.languages) ? extraDetails.languages : [] } : {}),
        ...(extraDetails?.transportCapacity !== undefined ? { transport_capacity: extraDetails.transportCapacity || 'none' } : {}),
        ...(extraDetails?.transportArrangement !== undefined ? { transport_arrangement: extraDetails.transportArrangement ?? null } : {}),
        ...(extraDetails?.transportCapacities !== undefined ? { transport_capacities: Array.isArray(extraDetails.transportCapacities) ? extraDetails.transportCapacities : null } : {}),
        ...(extraDetails?.serviceCoverageScope !== undefined ? { service_coverage_scope: extraDetails.serviceCoverageScope ?? null } : {}),
        ...(extraDetails?.serviceCoverageRegions !== undefined ? { service_coverage_regions: Array.isArray(extraDetails.serviceCoverageRegions) ? extraDetails.serviceCoverageRegions : null } : {}),
        ...(extraDetails?.noticeWindow !== undefined ? { notice_window: extraDetails.noticeWindow || '24h' } : {}),
        ...(extraDetails?.medicalCredentials !== undefined ? { medical_credentials: extraDetails.medicalCredentials ?? null } : {}),
        ...(extraDetails?.hospitalityProfileDraft !== undefined ? { hospitality_profile_draft: extraDetails.hospitalityProfileDraft ?? null } : {}),
      }),
    });

    const data = await res.json().catch(() => ({}));
    const remoteSucceeded = res.ok && !!data.success;
    return {
      success: remoteSucceeded,
      status: remoteSucceeded ? (data.status || 'draft_saved') : 'local_only',
      message: data.message,
      error: remoteSucceeded ? undefined : (data.message || data.error || `REMOTE_SAVE_FAILED (HTTP ${res.status})`),
      ...(remoteSucceeded && data.hospitality_verification_status !== undefined
        ? {
            hospitality_verification_status:
              data.hospitality_verification_status as import('./privateEscapesConfig').HospitalityVerificationStatus,
          }
        : {}),
      ...(remoteSucceeded && data.hospitality_profile_published !== undefined
        ? {
            hospitality_profile_published:
              data.hospitality_profile_published as import('./privateEscapesConfig').HospitalityProfileDraft | null,
          }
        : {}),
      ...(remoteSucceeded && typeof data.profile_complete === 'boolean'
        ? { profile_complete: data.profile_complete }
        : {}),
    };
  } catch (err: any) {
    return {
      success: false,
      status: 'local_only',
      error: `NETWORK_FAILURE: ${err?.message || String(err)}`,
      message: 'Passport draft saved locally in SafeStorage only; remote server could not be reached.',
    };
  }
}

export async function submitPartnerProfile(): Promise<PartnerActionResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return { success: false, error: 'BACKEND_UNAVAILABLE: Real backend configuration and valid partner session required.' };
  }

  const url = getFunctionUrl('profile-content/submit');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
    });

    const data = await res.json().catch(() => ({}));
    return {
      success: !!data.success,
      status: data.status,
      message: data.message,
      error: data.message || data.error,
    };
  } catch (err: any) {
    return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
  }
}

export async function withdrawPartnerProfileContent(
  scope: 'draft' | 'introduction' | 'photo' | 'consent' | 'all' = 'all'
): Promise<PartnerActionResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return { success: false, error: 'BACKEND_UNAVAILABLE: Real backend configuration and valid partner session required.' };
  }

  const url = getFunctionUrl('profile-content/withdraw');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({ scope }),
    });

    const data = await res.json().catch(() => ({}));
    return {
      success: !!data.success,
      status: data.status,
      message: data.message,
      error: data.message || data.error,
    };
  } catch (err: any) {
    return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
  }
}

export async function adminReviewPartnerProfile(
  targetPartnerIdOrToken: string,
  actionOrPartnerId: string,
  reviewNoteOrAction?: string,
  studioTokenOrNote?: string,
  profileSnapshot?: Partial<PartnerProfileQueueItem>
): Promise<PartnerActionResult> {
  // Normalize parameters to support both signatures:
  // Signature A: (targetPartnerId, action, reviewNote?, studioToken?, profileSnapshot?)
  // Signature B: (studioToken, targetPartnerId, action, reviewNote?, profileSnapshot?)
  let targetPartnerId = targetPartnerIdOrToken;
  let action: 'approve' | 'request_changes' | 'reject' | 'unpublish' = 'approve';
  let reviewNote: string | undefined = undefined;
  let studioToken: string | undefined = undefined;

  const normalizeAction = (act?: string): 'approve' | 'request_changes' | 'reject' | 'unpublish' | null => {
    const a = (act || '').toLowerCase();
    if (a === 'approve' || a === 'approved') return 'approve';
    if (a === 'request_changes' || a === 'changes_requested') return 'request_changes';
    if (a === 'reject' || a === 'rejected') return 'reject';
    if (a === 'unpublish' || a === 'withdrawn') return 'unpublish';
    return null;
  };

  const parsedAction1 = normalizeAction(actionOrPartnerId);
  const parsedAction2 = normalizeAction(reviewNoteOrAction);

  if (parsedAction1) {
    targetPartnerId = targetPartnerIdOrToken;
    action = parsedAction1;
    reviewNote = reviewNoteOrAction;
    studioToken = studioTokenOrNote;
  } else if (parsedAction2) {
    studioToken = targetPartnerIdOrToken;
    targetPartnerId = actionOrPartnerId;
    action = parsedAction2;
    reviewNote = studioTokenOrNote;
  }

  let rpcSuccess = false;
  let rpcMessage = '';

  // 1. Direct Supabase RPC execution
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('admin_review_partner_profile_secure', {
        p_partner_id: targetPartnerId,
        p_action: action,
        p_review_note: reviewNote || null,
      });
      if (!error && data && data.success) {
        rpcSuccess = true;
        rpcMessage = data.message || `Passport profile ${action === 'approve' ? 'approved and published' : 'updated'}.`;
      }
    } catch {
      // RPC fallback to Edge Function or SafeStorage
    }
  }

  // 2. Edge Function execution if token is present
  if (!rpcSuccess && studioToken && studioToken.trim()) {
    try {
      const url = getFunctionUrl('admin/profile-review');
      const anonKey = getAnonKey();
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${studioToken.trim()}`,
        },
        body: JSON.stringify({
          partner_id: targetPartnerId,
          action,
          review_note: reviewNote || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        rpcSuccess = true;
        rpcMessage = data.message || `Passport profile ${action === 'approve' ? 'approved and published' : 'updated'}.`;
      }
    } catch {
      // ignore
    }
  }

  // 3. Local SafeStorage synchronized update
  const allPartners = getAllPartners();
  const matched = allPartners.find(
    (p) => p.id.toLowerCase() === targetPartnerId.toLowerCase() ||
           String((p as any).public_code || (p as any).publicCode || p.id).toLowerCase() === targetPartnerId.toLowerCase()
  );
  const candidateKeys = [
    `idemo_partner_passport_${targetPartnerId.toUpperCase()}`,
    `idemo_partner_passport_${targetPartnerId.toLowerCase()}`,
  ];
  if (matched) {
    const matchedCode = String((matched as any).public_code || (matched as any).publicCode || matched.id);
    candidateKeys.push(`idemo_partner_passport_${matched.id.toUpperCase()}`);
    candidateKeys.push(`idemo_partner_passport_${matchedCode.toUpperCase()}`);
  }

  // Also check portal partners for aliases and candidate keys
  const portalPartnersRaw = safeStorage.getItem('idemo_portal_partners');
  const portalPartners: any[] = portalPartnersRaw ? JSON.parse(portalPartnersRaw) : [];
  const matchedPortal = portalPartners.find(
    (p: any) =>
      String(p.id).toLowerCase() === targetPartnerId.toLowerCase() ||
      String(p.publicCode || '').toLowerCase() === targetPartnerId.toLowerCase() ||
      String(p.pin || '').toLowerCase() === targetPartnerId.toLowerCase()
  );
  if (matchedPortal) {
    if (matchedPortal.id) {
      candidateKeys.push(`idemo_partner_passport_${matchedPortal.id.toUpperCase()}`);
      candidateKeys.push(`idemo_partner_passport_${matchedPortal.id.toLowerCase()}`);
    }
    if (matchedPortal.publicCode) {
      candidateKeys.push(`idemo_partner_passport_${matchedPortal.publicCode.toUpperCase()}`);
      candidateKeys.push(`idemo_partner_passport_${matchedPortal.publicCode.toLowerCase()}`);
    }
  }

  // Check all existing passport keys in safeStorage to catch any where parsed.partner_id or parsed.partner_code matches
  const allPassportKeys = safeStorage.getAllKeys().filter((k) => k.toLowerCase().startsWith('idemo_partner_passport_'));
  for (const pk of allPassportKeys) {
    try {
      const rawP = safeStorage.getItem(pk);
      if (!rawP) continue;
      const parsedP = JSON.parse(rawP);
      if (
        (parsedP.partner_id && String(parsedP.partner_id).toLowerCase() === targetPartnerId.toLowerCase()) ||
        (parsedP.partner_code && String(parsedP.partner_code).toLowerCase() === targetPartnerId.toLowerCase())
      ) {
        candidateKeys.push(pk);
      }
    } catch {
      // ignore
    }
  }

  const resolvedName =
    profileSnapshot?.partner_name ||
    matchedPortal?.name ||
    matched?.nameEn ||
    profileSnapshot?.partner_code ||
    targetPartnerId;
  const resolvedCode =
    profileSnapshot?.partner_code ||
    matchedPortal?.publicCode ||
    matched?.publicCode ||
    matched?.id ||
    resolvedName;

  let localUpdated = false;
  for (const k of candidateKeys) {
    const raw = safeStorage.getItem(k);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (profileSnapshot?.partner_name) parsed.partner_name = profileSnapshot.partner_name;
        if (profileSnapshot?.partner_code) parsed.partner_code = profileSnapshot.partner_code;
        parsed.review_status =
          action === 'approve'
            ? 'approved'
            : action === 'reject'
              ? 'rejected'
              : action === 'unpublish'
                ? 'withdrawn'
                : 'changes_requested';
        if (action === 'reject') {
          parsed.applied_recs = [];
          parsed.applied_rec_ranks = {};
        }
        if (action === 'approve') {
          parsed.intro_published = parsed.intro_draft || profileSnapshot?.introduction_draft || profileSnapshot?.introduction_published || parsed.intro_published;
          parsed.published_photo_path = parsed.draft_photo_path || parsed.photo_url;
          parsed.photo_url = parsed.draft_photo_path || parsed.photo_url;
          parsed.published_contact_phone = parsed.draft_contact_phone || parsed.contact_phone || profileSnapshot?.draft_contact_phone || profileSnapshot?.published_contact_phone;
          parsed.published_contact_email = parsed.draft_contact_email || parsed.contact_email || profileSnapshot?.draft_contact_email || profileSnapshot?.published_contact_email;
        }
        parsed.reviewed_at = new Date().toISOString();
        parsed.review_note = reviewNote || null;
        safeStorage.setItem(k, JSON.stringify(parsed));
        localUpdated = true;
      } catch {
        // ignore
      }
    }
  }

  // 4. Migrate approved passport into the authoritative Partner Directory
  if (action === 'approve') {
    // If not found in candidate keys, create safeStorage snapshot so migration succeeds with real partner name
    if (!localUpdated) {
      const fallbackKey = `idemo_partner_passport_${targetPartnerId.toUpperCase()}`;
      safeStorage.setItem(fallbackKey, JSON.stringify({
        partner_id: targetPartnerId,
        partner_code: resolvedCode,
        partner_name: resolvedName,
        review_status: 'approved',
        intro_draft: profileSnapshot?.introduction_draft || null,
        intro_published: profileSnapshot?.introduction_draft || profileSnapshot?.introduction_published || matched?.descriptionEn || 'Approved partner passport.',
        draft_contact_phone: profileSnapshot?.draft_contact_phone || null,
        draft_contact_email: profileSnapshot?.draft_contact_email || null,
        published_contact_phone: profileSnapshot?.draft_contact_phone || profileSnapshot?.published_contact_phone || null,
        published_contact_email: profileSnapshot?.draft_contact_email || profileSnapshot?.published_contact_email || null,
        partner_type: profileSnapshot?.partner_type || 'Individual',
        website: profileSnapshot?.website || null,
        guide_licence: profileSnapshot?.guide_licence || null,
        pib: profileSnapshot?.pib || null,
        languages: profileSnapshot?.languages || ['English', 'Serbian'],
        transport_capacity: profileSnapshot?.transport_capacity || 'none',
        transport_arrangement: profileSnapshot?.transport_arrangement ?? null,
        transport_capacities: Array.isArray(profileSnapshot?.transport_capacities) ? profileSnapshot?.transport_capacities : null,
        notice_window: profileSnapshot?.notice_window || '24h',
        applied_recs: profileSnapshot?.applied_recs || null,
        canonical_region: profileSnapshot?.canonical_region || null,
        service_coverage_scope: profileSnapshot?.service_coverage_scope ?? null,
        service_coverage_regions: Array.isArray(profileSnapshot?.service_coverage_regions) ? profileSnapshot?.service_coverage_regions : null,
        reviewed_at: new Date().toISOString(),
        review_note: reviewNote || null,
      }));
      localUpdated = true;
    }

    // Update portal partners list if present
    if (portalPartners.length > 0) {
      let portalModified = false;
      const updatedPortalList = portalPartners.map((pp: any) => {
        if (
          String(pp.id).toLowerCase() === targetPartnerId.toLowerCase() ||
          String(pp.publicCode || '').toLowerCase() === targetPartnerId.toLowerCase() ||
          (matched && String(pp.id).toLowerCase() === matched.id.toLowerCase())
        ) {
          portalModified = true;
          return { ...pp, status: 'Active', eligibility: true };
        }
        return pp;
      });
      if (portalModified) {
        const { sanitized: sanitizedPortalList } = sanitizePortalPartnersList(updatedPortalList);
        safeStorage.setItem('idemo_portal_partners', JSON.stringify(sanitizedPortalList));
      }
    }

    // Explicitly sync and migrate approved passports into the Partner Directory
    syncApprovedPassportsToDirectory();
  }

  if (rpcSuccess || localUpdated) {
    return {
      success: true,
      status: action === 'approve' ? 'approved' : action,
      message: rpcMessage || `Partner Passport submission for ${resolvedName} successfully ${action === 'approve' ? 'approved and published' : 'updated'}.`,
    };
  }

  return {
    success: false,
    error: 'REVIEW_FAILED',
    message: 'Could not apply review action to partner profile.',
  };
}

export type PartnerDirectoryLifecycleAction =
  | 'verify'
  | 'activate'
  | 'enable_routing'
  | 'disable_routing'
  | 'suspend'
  | 'retire'
  | 'reactivate'
  | 'save_profile';

export interface PartnerLifecyclePersistResult {
  success: boolean;
  skippedLocalOnly?: boolean;
  partner_id?: string;
  studio_lifecycle_stage?: string | null;
  studio_verification_status?: string | null;
  concierge_routing_eligible?: boolean;
  partner_status?: string | null;
  error?: string;
  message?: string;
}

export async function persistPartnerLifecycleToServer(
  partnerId: string,
  action: PartnerDirectoryLifecycleAction,
  options?: {
    note?: string;
    profileOverrides?: Record<string, any>;
    studioToken?: string | null;
  }
): Promise<PartnerLifecyclePersistResult> {
  const cleanId = String(partnerId || '').trim();
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!cleanId || !uuidPattern.test(cleanId)) {
    return { success: true, skippedLocalOnly: true };
  }

  let effectiveToken = options?.studioToken?.trim() || null;
  let resultData: any = null;
  let rpcErrCode: string | null = null;
  let rpcErrMsg: string | null = null;

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const activeSession = await ensureStudioSupabaseSession();
      if (!effectiveToken && activeSession?.access_token) {
        effectiveToken = activeSession.access_token;
      }

      const { data, error } = await supabase.rpc('admin_update_partner_lifecycle_secure', {
        p_partner_id: cleanId,
        p_action: action,
        p_note: options?.note || null,
        p_profile_overrides: options?.profileOverrides || null,
      });

      if (!error && data && data.success) {
        resultData = data;
      } else if (!error && data && data.success === false) {
        return {
          success: false,
          error: data.error || 'LIFECYCLE_UPDATE_REJECTED',
          message: data.message || 'Partner lifecycle update was rejected.',
        };
      } else if (error) {
        rpcErrCode = error.code || 'RPC_ERROR';
        rpcErrMsg = error.message || 'Database RPC error';
      }
    } catch (err: any) {
      rpcErrCode = 'RPC_EXCEPTION';
      rpcErrMsg = err?.message || String(err);
    }
  }

  if (!resultData && effectiveToken) {
    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    const anonKey = getAnonKey();
    if (supabaseUrl && anonKey) {
      try {
        const res = await fetch(getFunctionUrl('admin/partner-lifecycle'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': anonKey,
            'Authorization': `Bearer ${effectiveToken}`,
          },
          body: JSON.stringify({
            partner_id: cleanId,
            action,
            note: options?.note || null,
            profile_overrides: options?.profileOverrides || null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          resultData = data;
        } else {
          return {
            success: false,
            error: data.error || `HTTP_${res.status}`,
            message: data.message || rpcErrMsg || `Edge function HTTP ${res.status}`,
          };
        }
      } catch (efErr: any) {
        return {
          success: false,
          error: 'NETWORK_FAILURE',
          message: efErr?.message || rpcErrMsg || 'Network failure while syncing partner lifecycle.',
        };
      }
    }
  }

  if (!resultData) {
    return {
      success: false,
      error: rpcErrCode || 'SUPABASE_UNAVAILABLE',
      message: rpcErrMsg || 'Could not reach Supabase to persist partner lifecycle update.',
    };
  }

  // Keep cached approved passport entry synchronized locally
  try {
    const candidateKeys = [
      `idemo_partner_passport_${cleanId.toUpperCase()}`,
      `idemo_partner_passport_${cleanId.toLowerCase()}`,
    ];
    for (const key of candidateKeys) {
      const raw = safeStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (resultData.studio_lifecycle_stage !== undefined) {
        parsed.studio_lifecycle_stage = resultData.studio_lifecycle_stage;
      }
      if (resultData.studio_verification_status !== undefined) {
        parsed.studio_verification_status = resultData.studio_verification_status;
      }
      if (typeof resultData.concierge_routing_eligible === 'boolean') {
        parsed.concierge_routing_eligible = resultData.concierge_routing_eligible;
      }
      if (options?.profileOverrides && typeof options.profileOverrides === 'object') {
        parsed.studio_profile_overrides = {
          ...(parsed.studio_profile_overrides || {}),
          ...options.profileOverrides,
        };
      }
      safeStorage.setItem(key, JSON.stringify(parsed));
    }
  } catch {
    // ignore cache update issues
  }

  return {
    success: true,
    partner_id: resultData.partner_id || cleanId,
    studio_lifecycle_stage: resultData.studio_lifecycle_stage ?? null,
    studio_verification_status: resultData.studio_verification_status ?? null,
    concierge_routing_eligible: Boolean(resultData.concierge_routing_eligible),
    partner_status: resultData.partner_status ?? null,
  };
}

export interface PartnerProfileQueueItem {
  partner_id: string;
  partner_code: string;
  partner_name: string;
  partner_status: string;
  country_code?: string | null;
  studio_lifecycle_stage?: 'Candidate' | 'Verification' | 'Approved' | 'Active' | 'Suspended' | 'Archived' | string | null;
  studio_verification_status?: string | null;
  concierge_routing_eligible?: boolean | null;
  studio_verification_details?: string | null;
  studio_last_verified?: string | null;
  studio_profile_overrides?: Record<string, any> | null;
  review_status: 'pending_review' | 'changes_requested' | 'approved' | 'rejected';
  introduction_draft: string | null;
  introduction_published: string | null;
  introduction_word_count: number;
  photo_consent_given: boolean;
  photo_consent_withdrawn: boolean;
  photo_available: boolean;
  photo_url: string | null;
  draft_contact_phone?: string | null;
  draft_contact_email?: string | null;
  published_contact_phone?: string | null;
  published_contact_email?: string | null;
  proposed_rec_title?: string | null;
  proposed_rec_category?: string | null;
  proposed_rec_location?: string | null;
  proposed_rec_rationale?: string | null;
  applied_recs?: string[] | null;
  applied_rec_ranks?: Record<string, SlotPriorityRank> | null;
  applied_recs_note?: string | null;
  canonical_region?: string | null;
  service_coverage_scope?: ServiceCoverageScope | null;
  service_coverage_regions?: CanonicalRegionId[] | string[] | null;
  partner_type?: 'Individual' | 'Organisation' | string;
  website?: string | null;
  guide_licence?: string | null;
  pib?: string | null;
  languages?: string[] | null;
  transport_capacity?: string | null;
  transport_arrangement?: TransportArrangement | null;
  transport_capacities?: TransportCapacityCategory[] | string[] | null;
  notice_window?: string | null;
  medical_credentials?: import('./medicalTourismConfig').MedicalCredentialsDraft | null;
  medical_verification_status?: import('./medicalTourismConfig').MedicalVerificationStatus | null;
  hospitality_profile_draft?: import('./privateEscapesConfig').HospitalityProfileDraft | null;
  hospitality_profile_published?: import('./privateEscapesConfig').HospitalityProfileDraft | null;
  hospitality_verification_status?: import('./privateEscapesConfig').HospitalityVerificationStatus | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewer_note: string | null;
  content_version: number;
  updated_at: string | null;
}

export type PartnerProfileReviewStatusFilter = 'pending_review' | 'changes_requested' | 'approved' | 'rejected' | 'all';

export interface PartnerProfileReviewQueueResponse {
  success: boolean;
  status_filter?: PartnerProfileReviewStatusFilter;
  count?: number;
  profiles?: PartnerProfileQueueItem[];
  error?: string;
  message?: string;
}

/**
 * Returns the active Supabase Auth JWT session for IDEMO Studio if authenticated.
 * Strictly fail-closed: never uses hardcoded plaintext credentials or silent client-side sign-in.
 */
export async function ensureStudioSupabaseSession(): Promise<any | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    return sessionData?.session || null;
  } catch {
    return null;
  }
}

export async function fetchPartnerProfileReviewQueue(
  studioToken?: string | null,
  status: PartnerProfileReviewStatusFilter = "pending_review"
): Promise<PartnerProfileReviewQueueResponse> {
  let serverProfiles: PartnerProfileQueueItem[] = [];
  let rpcErrorMessage: string | null = null;
  let rpcErrorCode: string | null = null;
  let serverSuccess = false;

  // 1. Direct Supabase RPC execution
  const supabase = getSupabaseClient();
  let effectiveToken = studioToken || null;
  if (supabase) {
    try {
      const activeSession = await ensureStudioSupabaseSession();

      if (!effectiveToken && activeSession?.access_token) {
        effectiveToken = activeSession.access_token;
      }

      const { data, error } = await supabase.rpc("fetch_partner_profile_review_queue_secure", {
        p_status: status,
      });
      if (!error && data && data.success && Array.isArray(data.profiles)) {
        serverProfiles = data.profiles;
        serverSuccess = true;
        rpcErrorCode = null;
        rpcErrorMessage = null;
      } else if (error) {
        rpcErrorCode = error.code || "RPC_ERROR";
        rpcErrorMessage = error.message || "Database RPC error";
      } else if (data && !data.success) {
        rpcErrorCode = data.error || "UNAUTHORIZED";
        rpcErrorMessage = data.message || "Access denied";
      }
    } catch (e: any) {
      rpcErrorCode = "RPC_EXCEPTION";
      rpcErrorMessage = e?.message || String(e);
    }
  }

  const isRenderablePhotoUrl = (url: unknown): boolean => {
    if (typeof url !== "string") return false;
    const trimmed = url.trim();
    if (
      !trimmed.startsWith("https://") &&
      !trimmed.startsWith("http://") &&
      !trimmed.startsWith("data:image/")
    ) {
      return false;
    }
    // Reject expired Supabase Storage signed URLs cached in localStorage
    if (trimmed.includes("/storage/v1/object/sign/") && trimmed.includes("token=")) {
      try {
        const tokenParam = new URL(trimmed).searchParams.get("token");
        if (tokenParam) {
          const parts = tokenParam.split(".");
          if (parts.length === 3) {
            const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
            const jsonStr = typeof atob === "function"
              ? atob(b64)
              : Buffer.from(b64, "base64").toString("utf8");
            const payload = JSON.parse(jsonStr);
            if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now() + 5000) {
              return false;
            }
          }
        }
      } catch {
        return false;
      }
    }
    return true;
  };

  const hasUnsignedStoragePhoto = serverProfiles.some(
    (p) => (p.photo_available && Boolean(p.photo_url) && !isRenderablePhotoUrl(p.photo_url)) ||
           (p.review_status === "approved" && !isRenderablePhotoUrl(p.photo_url))
  );

  // 2. Edge Function execution if token is present and either direct RPC did not succeed
  // OR direct RPC returned relative private storage paths (e.g., "drafts/...") that require server-side signed URLs.
  if ((!serverSuccess || hasUnsignedStoragePhoto) && rpcErrorCode !== "FORBIDDEN" && effectiveToken && effectiveToken.trim()) {
    const supabaseUrl = getEnvVar("VITE_SUPABASE_URL");
    const anonKey = getAnonKey();
    if (anonKey && supabaseUrl) {
      const baseUrl = getFunctionUrl("admin/profile-queue");
      const url = `${baseUrl}?status=${encodeURIComponent(status)}`;
      try {
        const res = await fetch(url, {
          method: "GET",
          headers: {
            "apikey": anonKey,
            "Authorization": `Bearer ${effectiveToken.trim()}`,
          },
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success && Array.isArray(data.profiles)) {
          if (!serverSuccess) {
            serverProfiles = data.profiles;
            serverSuccess = true;
            rpcErrorMessage = null;
            rpcErrorCode = null;
          } else {
            const efPhotoMap = new Map<string, { photo_url: string | null; photo_available: boolean }>();
            for (const efProf of data.profiles) {
              if (efProf?.partner_id && isRenderablePhotoUrl(efProf.photo_url)) {
                efPhotoMap.set(String(efProf.partner_id).toLowerCase(), {
                  photo_url: efProf.photo_url,
                  photo_available: Boolean(efProf.photo_available),
                });
              }
            }
            serverProfiles = serverProfiles.map((prof) => {
              const signed = efPhotoMap.get(String(prof.partner_id).toLowerCase());
              if (signed && !isRenderablePhotoUrl(prof.photo_url)) {
                return {
                  ...prof,
                  photo_url: signed.photo_url,
                  photo_available: signed.photo_available,
                };
              }
              return prof;
            });
          }
        } else if (!res.ok && !serverSuccess) {
          rpcErrorCode = data.error || `HTTP_${res.status}`;
          rpcErrorMessage = data.message || `Edge function HTTP ${res.status}`;
        }
      } catch (efErr: any) {
        if (!serverSuccess) {
          rpcErrorCode = "EDGE_FUNCTION_EXCEPTION";
          rpcErrorMessage = efErr?.message || String(efErr);
        }
      }
    }
  }

  // Preserve error-handling correction: Never report successful queue retrieval from local fallback records after a server authorization or fetch failure.
  if (!serverSuccess && rpcErrorCode) {
    return {
      success: false,
      error: rpcErrorCode,
      message: rpcErrorMessage || "Failed to fetch Partner Passport review queue.",
      profiles: [],
      total_count: 0,
      status_filter: status,
    };
  }

  // 2c. Synchronize authoritative approved server profiles (including real 16-char partner_name)
  // into SafeStorage so the Partner Directory always displays real names instead of UUIDs.
  if (serverSuccess && serverProfiles.length > 0) {
    let anyApprovedSynced = false;
    for (const prof of serverProfiles) {
      if (prof.review_status === "approved" && prof.partner_id) {
        try {
          const passKey = `idemo_partner_passport_${prof.partner_id.toUpperCase()}`;
          const existingRaw = safeStorage.getItem(passKey);
          const existingObj = existingRaw ? JSON.parse(existingRaw) : {};
          const nextObj = {
            ...existingObj,
            partner_id: prof.partner_id,
            partner_code: prof.partner_code || existingObj.partner_code || prof.partner_id,
            partner_name: prof.partner_name || prof.partner_code || existingObj.partner_name || prof.partner_id,
            country_code: prof.country_code || existingObj.country_code || null,
            studio_lifecycle_stage:
              prof.studio_lifecycle_stage !== undefined
                ? prof.studio_lifecycle_stage
                : (existingObj.studio_lifecycle_stage ?? null),
            studio_verification_status:
              prof.studio_verification_status !== undefined
                ? prof.studio_verification_status
                : (existingObj.studio_verification_status ?? null),
            concierge_routing_eligible:
              typeof prof.concierge_routing_eligible === "boolean"
                ? prof.concierge_routing_eligible
                : existingObj.concierge_routing_eligible,
            studio_verification_details:
              prof.studio_verification_details ?? existingObj.studio_verification_details ?? null,
            studio_last_verified:
              prof.studio_last_verified ?? existingObj.studio_last_verified ?? null,
            studio_profile_overrides:
              prof.studio_profile_overrides && typeof prof.studio_profile_overrides === "object"
                ? prof.studio_profile_overrides
                : (existingObj.studio_profile_overrides || {}),
            review_status: "approved",
            intro_draft: prof.introduction_draft || existingObj.intro_draft || null,
            intro_published: prof.introduction_published || prof.introduction_draft || existingObj.intro_published || null,
            draft_contact_phone: prof.draft_contact_phone || existingObj.draft_contact_phone || null,
            draft_contact_email: prof.draft_contact_email || existingObj.draft_contact_email || null,
            published_contact_phone: prof.published_contact_phone || prof.draft_contact_phone || existingObj.published_contact_phone || null,
            published_contact_email: prof.published_contact_email || prof.draft_contact_email || existingObj.published_contact_email || null,
            partner_type: prof.partner_type || existingObj.partner_type || "Individual",
            website: prof.website ?? existingObj.website ?? null,
            guide_licence: prof.guide_licence ?? existingObj.guide_licence ?? null,
            pib: prof.pib ?? existingObj.pib ?? null,
            languages: Array.isArray(prof.languages) && prof.languages.length > 0 ? prof.languages : (existingObj.languages || ["English", "Serbian"]),
            transport_capacity: prof.transport_capacity || existingObj.transport_capacity || "none",
            transport_arrangement: prof.transport_arrangement !== undefined ? prof.transport_arrangement : (existingObj.transport_arrangement ?? null),
            transport_capacities: prof.transport_capacities !== undefined ? prof.transport_capacities : (existingObj.transport_capacities ?? null),
            notice_window: prof.notice_window || existingObj.notice_window || "24h",
            applied_recs: prof.applied_recs || existingObj.applied_recs || null,
            canonical_region: prof.canonical_region || existingObj.canonical_region || null,
            service_coverage_scope: prof.service_coverage_scope !== undefined ? prof.service_coverage_scope : (existingObj.service_coverage_scope ?? null),
            service_coverage_regions: prof.service_coverage_regions !== undefined ? prof.service_coverage_regions : (existingObj.service_coverage_regions ?? null),
            reviewed_at: prof.reviewed_at || existingObj.reviewed_at || new Date().toISOString(),
            review_note: prof.reviewer_note ?? existingObj.review_note ?? null,
          };
          safeStorage.setItem(passKey, JSON.stringify(nextObj));
          anyApprovedSynced = true;
        } catch {
          // ignore
        }
      }
    }
    if (anyApprovedSynced) {
      syncApprovedPassportsToDirectory();
    }
  }

  // 3. Merge with local SafeStorage partner passport submissions (Offline-First / Demo persistence)
  const allPartners = getAllPartners();
  const portalPartnersRaw = safeStorage.getItem("idemo_portal_partners");
  const portalPartners: any[] = portalPartnersRaw ? JSON.parse(portalPartnersRaw) : [];
  const partnersMap = new Map<string, any>();
  allPartners.forEach((p) => {
    if (p.id) partnersMap.set(p.id.toLowerCase(), p);
    const pCode = (p as any).public_code || (p as any).publicCode || p.id;
    if (pCode) partnersMap.set(String(pCode).toLowerCase(), p);
  });
  portalPartners.forEach((p) => {
    if (p.id) partnersMap.set(p.id.toLowerCase(), p);
    if (p.pin) partnersMap.set(String(p.pin).toLowerCase(), p);
    if (p.publicCode) partnersMap.set(String(p.publicCode).toLowerCase(), p);
  });

  const mergedProfiles: PartnerProfileQueueItem[] = [...serverProfiles];
  const existingIds = new Set(serverProfiles.map((p) => p.partner_id.toLowerCase()));
  const existingCodes = new Set(serverProfiles.map((p) => p.partner_code.toLowerCase()));
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const localKeys = safeStorage.getAllKeys().filter((k) => k.toLowerCase().startsWith("idemo_partner_passport_"));
  for (const k of localKeys) {
    try {
      const raw = safeStorage.getItem(k);
      if (!raw) continue;
      const data = JSON.parse(raw);
      const codeOrId = k.replace(/^idemo_partner_passport_/i, "").trim();
      const matched =
        partnersMap.get(codeOrId.toLowerCase()) ||
        (data.partner_id ? partnersMap.get(String(data.partner_id).toLowerCase()) : undefined);
      const rawDataPartnerId = typeof data.partner_id === "string" && data.partner_id.trim() ? data.partner_id.trim() : null;
      const pId = rawDataPartnerId || matched?.id || (codeOrId.length > 20 ? codeOrId : `local-${codeOrId}`);
      const pCode = String(
        data.partner_code ||
        (matched as any)?.public_code ||
        (matched as any)?.publicCode ||
        (matched as any)?.pin ||
        (!uuidPattern.test(codeOrId) ? codeOrId : "") ||
        matched?.id ||
        codeOrId
      ).toUpperCase();
      const pName = String(data.partner_name || (matched as any)?.name || (matched as any)?.nameEn || pCode);
      const candidatePhotoUrl = data.photo_url || data.photo_preview_url || data.draft_photo_path || null;
      const resolvedPhotoUrl = isRenderablePhotoUrl(candidatePhotoUrl) ? candidatePhotoUrl : null;

      if (existingIds.has(pId.toLowerCase()) || existingCodes.has(pCode.toLowerCase())) {
        const idx = mergedProfiles.findIndex(
          (p) => p.partner_id.toLowerCase() === pId.toLowerCase() || p.partner_code.toLowerCase() === pCode.toLowerCase()
        );
        if (idx !== -1) {
          if (
            (!mergedProfiles[idx].photo_url || !isRenderablePhotoUrl(mergedProfiles[idx].photo_url)) &&
            isRenderablePhotoUrl(resolvedPhotoUrl)
          ) {
            mergedProfiles[idx].photo_url = resolvedPhotoUrl;
            mergedProfiles[idx].photo_available = true;
          }
          if (pName && (!mergedProfiles[idx].partner_name || mergedProfiles[idx].partner_name.includes("-"))) {
            mergedProfiles[idx].partner_name = pName;
          }
          if (pCode && (!mergedProfiles[idx].partner_code || mergedProfiles[idx].partner_code.includes("-"))) {
            mergedProfiles[idx].partner_code = pCode;
          }
          if (!mergedProfiles[idx].draft_contact_phone && data.draft_contact_phone) {
            mergedProfiles[idx].draft_contact_phone = data.draft_contact_phone;
          }
          if (!mergedProfiles[idx].draft_contact_email && data.draft_contact_email) {
            mergedProfiles[idx].draft_contact_email = data.draft_contact_email;
          }
          if (!mergedProfiles[idx].applied_recs && data.applied_recs) {
            mergedProfiles[idx].applied_recs = data.applied_recs;
          }
          if (!mergedProfiles[idx].applied_recs_note && data.applied_recs_note) {
            mergedProfiles[idx].applied_recs_note = data.applied_recs_note;
          }
          if (!mergedProfiles[idx].canonical_region && data.canonical_region) {
            mergedProfiles[idx].canonical_region = data.canonical_region;
          }
          if (mergedProfiles[idx].service_coverage_scope === undefined && data.service_coverage_scope !== undefined) {
            mergedProfiles[idx].service_coverage_scope = data.service_coverage_scope;
          }
          if (mergedProfiles[idx].service_coverage_regions === undefined && data.service_coverage_regions !== undefined) {
            mergedProfiles[idx].service_coverage_regions = data.service_coverage_regions;
          }
          if (mergedProfiles[idx].transport_arrangement === undefined && data.transport_arrangement !== undefined) {
            mergedProfiles[idx].transport_arrangement = data.transport_arrangement;
          }
          if (!mergedProfiles[idx].applied_rec_ranks && data.applied_rec_ranks) {
            mergedProfiles[idx].applied_rec_ranks = sanitizeAppliedRecRanks(data.applied_rec_ranks);
          }
          if (mergedProfiles[idx].transport_capacities === undefined && data.transport_capacities !== undefined) {
            mergedProfiles[idx].transport_capacities = data.transport_capacities;
          }
        }
        continue;
      }

      // If the live Supabase server query succeeded, do not inject stale cached snapshots
      // of server-backed UUID partners whose server status no longer matches this filter.
      const isServerBackedSnapshot =
        uuidPattern.test(pId) ||
        Boolean(data.draft_photo_signed_url) ||
        String(candidatePhotoUrl || "").includes(".supabase.co/storage/");
      if (serverSuccess && isServerBackedSnapshot) {
        continue;
      }

      const pStatus = data.review_status || "pending_review";
      if (status !== "all" && pStatus !== status) continue;

      const introText = data.intro_draft || "";
      const wordCount = introText.trim() ? introText.trim().split(/\s+/).length : 0;

      mergedProfiles.push({
        partner_id: pId,
        partner_code: pCode,
        partner_name: pName,
        partner_status: matched?.status || "active",
        review_status: pStatus,
        introduction_draft: data.intro_draft || null,
        introduction_published: data.intro_published || null,
        introduction_word_count: wordCount,
        photo_consent_given: Boolean(data.photo_consent_given),
        photo_consent_withdrawn: false,
        photo_available: Boolean(resolvedPhotoUrl),
        photo_url: resolvedPhotoUrl,
        draft_contact_phone: data.draft_contact_phone || null,
        draft_contact_email: data.draft_contact_email || null,
        published_contact_phone: data.published_contact_phone || data.contact_phone || null,
        published_contact_email: data.published_contact_email || data.contact_email || null,
        applied_recs: data.applied_recs || null,
        applied_rec_ranks: sanitizeAppliedRecRanks(data.applied_rec_ranks),
        applied_recs_note: data.applied_recs_note || null,
        canonical_region: data.canonical_region || null,
        service_coverage_scope: data.service_coverage_scope ?? null,
        service_coverage_regions: Array.isArray(data.service_coverage_regions) ? data.service_coverage_regions : null,
        partner_type: data.partner_type || "Individual",
        website: data.website || null,
        guide_licence: data.guide_licence || null,
        pib: data.pib || null,
        languages: Array.isArray(data.languages) ? data.languages : [],
        transport_capacity: data.transport_capacity || "none",
        transport_arrangement: data.transport_arrangement ?? null,
        transport_capacities: Array.isArray(data.transport_capacities) ? data.transport_capacities : null,
        notice_window: data.notice_window || "24h",
        medical_credentials: data.medical_credentials ?? null,
        medical_verification_status: data.medical_verification_status ?? null,
        hospitality_profile_draft: data.hospitality_profile_draft ?? null,
        hospitality_profile_published: data.hospitality_profile_published ?? null,
        hospitality_verification_status: data.hospitality_verification_status ?? null,
        submitted_at: data.submitted_at || data.updated_at || new Date().toISOString(),
        reviewed_at: data.reviewed_at || null,
        reviewer_note: data.review_note || null,
        content_version: data.content_version || 1,
        updated_at: data.updated_at || new Date().toISOString(),
      });
      existingIds.add(pId.toLowerCase());
      existingCodes.add(pCode.toLowerCase());
    } catch {
      // ignore parse errors
    }
  }

  if (serverProfiles.length === 0 && mergedProfiles.length === 0 && rpcErrorMessage && isSupabaseConfigured()) {
    return {
      success: false,
      error: rpcErrorCode || "FETCH_ERROR",
      message: rpcErrorMessage,
      status_filter: status,
      count: 0,
      profiles: [],
    };
  }

  return {
    success: true,
    status_filter: status,
    count: mergedProfiles.length,
    profiles: mergedProfiles,
  };
}

export async function updatePartnerProfessionalContact(
  contactPhone: string | null,
  contactEmail: string | null
): Promise<PartnerActionResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) return { success: false, error: 'UNAUTHORIZED: Partner session missing.' };

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  if (!supabaseUrl || session.sessionToken.startsWith('mock_session_')) {
    return { success: true, message: 'Mock professional contact details updated.' };
  }

  const url = getFunctionUrl('me/contact');
  const anonKey = getAnonKey();

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({
        contact_phone: contactPhone,
        contact_email: contactEmail,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.success) {
      // Robust secondary path: save draft contact details via /profile-content/draft
      try {
        const profileContentRes = await getPartnerProfileContent();
        const currentContent = profileContentRes.content;
        const draftRes = await savePartnerProfileDraft(
          currentContent?.intro_draft || null,
          currentContent?.draft_photo_path || null,
          currentContent?.draft_photo_mime || null,
          currentContent?.photo_consent_given || false,
          contactPhone,
          contactEmail
        );
        if (draftRes.success) {
          return {
            success: true,
            message: draftRes.message || 'Professional contact details saved as draft for IDEMO review.',
          };
        }
      } catch {
        // Continue to return endpoint response below if draft fallback also fails
      }

      return {
        success: false,
        message: data.message,
        error: data.message || data.error || `HTTP ${res.status}: Failed to update contact details.`,
      };
    }

    return {
      success: true,
      message: data.message || 'Professional contact details saved.',
    };
  } catch (err: any) {
    return { success: false, error: `NETWORK_FAILURE: ${err?.message || String(err)}` };
  }
}

export function parsePriorityRankFromNotes(notes?: string | null): 1 | 2 | 3 | undefined {
  if (!notes) return undefined;
  const match = String(notes).match(/\[PRIORITY_RANK:([123])\]/);
  if (match && match[1]) {
    const parsed = Number(match[1]);
    if (parsed === 1 || parsed === 2 || parsed === 3) return parsed;
  }
  return undefined;
}

export async function fetchPartnerCoverageMatrix(): Promise<{ success: boolean; matrix: PartnerCoverageRecord[]; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: true, matrix: [] };
  }
  const supabase = getSupabaseClient();
  if (!supabase) return { success: true, matrix: [] };

  try {
    const { data, error } = await supabase.rpc('fetch_partner_coverage_matrix_secure');
    if (error) {
      console.warn('fetch_partner_coverage_matrix_secure RPC error:', error.message);
      return { success: false, matrix: [], error: error.message };
    }
    if (data && data.success && Array.isArray(data.matrix)) {
      const enrichedMatrix: PartnerCoverageRecord[] = data.matrix.map((row: any) => {
        const parsedRank =
          row.priority_rank && row.priority_rank <= 3
            ? (Number(row.priority_rank) as 1 | 2 | 3)
            : parsePriorityRankFromNotes(row.notes);
        return {
          ...row,
          ...(parsedRank ? { priority_rank: parsedRank } : {}),
        };
      });

      // Mirror persisted priority ranks from Supabase into idemo_coverage_ranks cache
      try {
        const rawRanks = safeStorage.getItem('idemo_coverage_ranks');
        const ranksMap: Record<string, Record<string, number>> = rawRanks ? JSON.parse(rawRanks) : {};
        let updatedCache = false;
        for (const row of enrichedMatrix) {
          const rankVal = (row as any).priority_rank as number | undefined;
          if (row.recommendation_id && row.partner_id && rankVal && rankVal >= 1 && rankVal <= 3) {
            if (!ranksMap[row.recommendation_id]) ranksMap[row.recommendation_id] = {};
            if (ranksMap[row.recommendation_id][row.partner_id] !== rankVal) {
              ranksMap[row.recommendation_id][row.partner_id] = rankVal;
              updatedCache = true;
            }
          }
        }
        if (updatedCache) {
          safeStorage.setItem('idemo_coverage_ranks', JSON.stringify(ranksMap));
        }
      } catch {
        // ignore storage error
      }

      return { success: true, matrix: enrichedMatrix };
    }
    return { success: true, matrix: [] };
  } catch (e: any) {
    return { success: false, matrix: [], error: e?.message || String(e) };
  }
}

export async function selectAndReleasePartnerCoverage(
  recommendationId: string,
  partnerId: string,
  contactEmail?: string,
  contactPhone?: string
): Promise<{ success: boolean; record?: PartnerCoverageRecord; error?: string; message?: string }> {
  if (!isSupabaseConfigured()) {
    const mockRecord: PartnerCoverageRecord = {
      recommendation_id: recommendationId,
      partner_id: partnerId,
      qualification_state: 'idemo_selected',
      participation_state: 'introduction_ready',
      passport_state: 'not_started',
      routing_state: 'active',
      contact_email: contactEmail,
      contact_phone: contactPhone,
      updated_at: new Date().toISOString()
    };
    return { success: true, record: mockRecord, message: 'Select & Release completed (Local Storage State).' };
  }

  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Database unavailable' };

  try {
    const { data, error } = await supabase.rpc('select_and_release_partner_coverage_secure', {
      p_recommendation_id: recommendationId,
      p_partner_id: partnerId,
      p_contact_email: contactEmail || null,
      p_contact_phone: contactPhone || null
    });

    if (error) return { success: false, error: error.message };
    if (data && data.success) {
      return { success: true, record: data.record, message: 'Partner selected & released successfully.' };
    }
    return { success: false, error: data?.error || 'OPERATION_FAILED', message: data?.message };
  } catch (e: any) {
    return { success: false, error: e?.message || String(e) };
  }
}

export async function updatePartnerCoverageStatus(
  recommendationId: string,
  partnerId: string,
  routingState?: RoutingPoolState,
  participationState?: ParticipationState,
  passportState?: PassportVerificationState,
  notes?: string
): Promise<{ success: boolean; record?: PartnerCoverageRecord; error?: string; message?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: true, message: 'Coverage status updated locally.' };
  }

  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Database unavailable' };

  try {
    const { data, error } = await supabase.rpc('update_partner_coverage_status_secure', {
      p_recommendation_id: recommendationId,
      p_partner_id: partnerId,
      p_routing_state: routingState || null,
      p_participation_state: participationState || null,
      p_passport_state: passportState || null,
      p_notes: notes || null
    });

    if (error) return { success: false, error: error.message };
    if (data && data.success) {
      return { success: true, record: data.record, message: 'Coverage status updated.' };
    }
    return { success: false, error: data?.error || 'OPERATION_FAILED', message: data?.message };
  } catch (e: any) {
    return { success: false, error: e?.message || String(e) };
  }
}

export async function replacePartnerCoverage(
  recommendationId: string,
  outgoingPartnerId: string,
  incomingPartnerId: string,
  contactEmail?: string,
  contactPhone?: string,
  notes?: string
): Promise<{ success: boolean; error?: string; message?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: true, message: 'Partner replaced locally (atomic simulation).' };
  }

  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'Database unavailable' };

  try {
    const { data, error } = await supabase.rpc('replace_partner_coverage_secure', {
      p_recommendation_id: recommendationId,
      p_outgoing_partner_id: outgoingPartnerId,
      p_incoming_partner_id: incomingPartnerId,
      p_contact_email: contactEmail || null,
      p_contact_phone: contactPhone || null,
      p_notes: notes || null
    });

    if (error) return { success: false, error: error.message };
    if (data && data.success) {
      return { success: true, message: data.message || 'Partner replacement executed atomically.' };
    }
    return { success: false, error: data?.error || 'OPERATION_FAILED', message: data?.message };
  } catch (e: any) {
    return { success: false, error: e?.message || String(e) };
  }
}

/**
 * Atomically updates a partner's inquiry routing priority rank (1st = 1, 2nd = 2, 3rd = 3)
 * for a specific recommendation. If another partner already occupies that rank,
 * an atomic collision-free rank swap is executed in Supabase and mirrored in local state.
 */
export async function setPartnerCoveragePriorityRank(
  recommendationId: string,
  partnerId: string,
  priorityRank: number
): Promise<{
  success: boolean;
  oldRank?: number;
  newRank?: number;
  swappedPartnerId?: string;
  error?: string;
  message?: string;
}> {
  // Quota enforcement: max 12 total, max 4 per priority tier (1st, 2nd, 3rd)
  const currentQuota = getPartnerCoverageQuota(partnerId);
  const isCurrentlyRank1 = currentQuota.assignedRecsWithPriority.some(a => a.recId === recommendationId && a.priorityRank === 1);
  const isCurrentlyRank2 = currentQuota.assignedRecsWithPriority.some(a => a.recId === recommendationId && a.priorityRank === 2);
  const isCurrentlyRank3 = currentQuota.assignedRecsWithPriority.some(a => a.recId === recommendationId && a.priorityRank === 3);
  const isAlreadyAssignedOnThisRec = isCurrentlyRank1 || isCurrentlyRank2 || isCurrentlyRank3;

  if (!isAlreadyAssignedOnThisRec && currentQuota.totalAssigned >= 12) {
    return {
      success: false,
      error: 'QUOTA_EXCEEDED: Partner has reached the maximum of 12 assigned recommendations (4 as 1st, 4 as 2nd, 4 as 3rd).'
    };
  }

  if (priorityRank === 1 && !isCurrentlyRank1 && currentQuota.rank1Count >= 4) {
    return {
      success: false,
      error: 'QUOTA_EXCEEDED: Partner already holds the maximum of 4 recommendations as 1st Priority (Primary).'
    };
  }
  if (priorityRank === 2 && !isCurrentlyRank2 && currentQuota.rank2Count >= 4) {
    return {
      success: false,
      error: 'QUOTA_EXCEEDED: Partner already holds the maximum of 4 recommendations as 2nd Priority (Secondary).'
    };
  }
  if (priorityRank === 3 && !isCurrentlyRank3 && currentQuota.rank3Count >= 4) {
    return {
      success: false,
      error: 'QUOTA_EXCEEDED: Partner already holds the maximum of 4 recommendations as 3rd Priority (Tertiary).'
    };
  }

  const mirrorRankToLocalStorage = (swappedId?: string, oldRankVal = 100) => {
    let localSwappedPartnerId = swappedId;
    let localOldRank = oldRankVal;
    try {
      const rawRanks = safeStorage.getItem('idemo_coverage_ranks');
      const ranksMap: Record<string, Record<string, number>> = rawRanks ? JSON.parse(rawRanks) : {};
      if (!ranksMap[recommendationId]) ranksMap[recommendationId] = {};
      if (localOldRank === 100) {
        localOldRank = ranksMap[recommendationId][partnerId] || 100;
      }
      if (!localSwappedPartnerId) {
        for (const [pId, rank] of Object.entries(ranksMap[recommendationId])) {
          if (pId !== partnerId && rank === priorityRank) {
            localSwappedPartnerId = pId;
            break;
          }
        }
      }
      if (localSwappedPartnerId) {
        ranksMap[recommendationId][localSwappedPartnerId] = localOldRank <= 10 ? localOldRank : priorityRank + 1;
      }
      ranksMap[recommendationId][partnerId] = priorityRank;
      safeStorage.setItem('idemo_coverage_ranks', JSON.stringify(ranksMap));
    } catch {
      // ignore local storage error
    }
    return { localSwappedPartnerId, localOldRank };
  };

  if (!isSupabaseConfigured()) {
    const { localSwappedPartnerId, localOldRank } = mirrorRankToLocalStorage();
    return {
      success: true,
      oldRank: localOldRank,
      newRank: priorityRank,
      swappedPartnerId: localSwappedPartnerId,
      message: `Priority rank set to ${priorityRank} in local offline mode.`
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) return { success: false, error: 'DATABASE_UNAVAILABLE', message: 'Database client is unavailable.' };

  try {
    const { data, error } = await supabase.rpc('set_partner_coverage_priority_rank_secure', {
      p_recommendation_id: recommendationId,
      p_partner_id: partnerId,
      p_priority_rank: priorityRank
    });

    if (!error && data && data.success) {
      mirrorRankToLocalStorage(data.swapped_partner_id, data.old_rank);
      return {
        success: true,
        oldRank: data.old_rank,
        newRank: data.new_rank,
        swappedPartnerId: data.swapped_partner_id,
        message: data.message || `Priority rank updated to ${priorityRank}.`
      };
    }

    // Propagate explicit authorization or quota rejections rather than silently masking them
    if (!error && data && !data.success && ['QUOTA_EXCEEDED', 'FORBIDDEN', 'UNAUTHORIZED', 'INVALID_RANK'].includes(String(data.error || ''))) {
      return {
        success: false,
        error: data.error,
        message: data.message || 'Priority rank update rejected by server.'
      };
    }

    // When eligibility row did not exist yet (RECORD_NOT_FOUND), release coverage first
    // and immediately retry set_partner_coverage_priority_rank_secure so the numeric priority_rank column persists on first click.
    await supabase.rpc('select_and_release_partner_coverage_secure', {
      p_recommendation_id: recommendationId,
      p_partner_id: partnerId,
      p_contact_email: null,
      p_contact_phone: null
    });

    const retryRankRes = await supabase.rpc('set_partner_coverage_priority_rank_secure', {
      p_recommendation_id: recommendationId,
      p_partner_id: partnerId,
      p_priority_rank: priorityRank
    });

    if (!retryRankRes.error && retryRankRes.data && retryRankRes.data.success) {
      mirrorRankToLocalStorage(retryRankRes.data.swapped_partner_id, retryRankRes.data.old_rank);
      return {
        success: true,
        oldRank: retryRankRes.data.old_rank,
        newRank: retryRankRes.data.new_rank,
        swappedPartnerId: retryRankRes.data.swapped_partner_id,
        message: retryRankRes.data.message || `Priority rank ${priorityRank} persisted to Supabase.`
      };
    }

    if (!retryRankRes.error && retryRankRes.data && !retryRankRes.data.success && ['QUOTA_EXCEEDED', 'FORBIDDEN', 'UNAUTHORIZED', 'INVALID_RANK'].includes(String(retryRankRes.data.error || ''))) {
      return {
        success: false,
        error: retryRankRes.data.error,
        message: retryRankRes.data.message || 'Priority rank update rejected by server.'
      };
    }

    // Legacy fallback ONLY when remote database does not yet have set_partner_coverage_priority_rank_secure
    const fallbackRes = await supabase.rpc('update_partner_coverage_status_secure', {
      p_recommendation_id: recommendationId,
      p_partner_id: partnerId,
      p_routing_state: 'active',
      p_participation_state: null,
      p_passport_state: 'verified',
      p_notes: `[PRIORITY_RANK:${priorityRank}]`
    });

    if (!fallbackRes.error && fallbackRes.data && fallbackRes.data.success) {
      const { localSwappedPartnerId, localOldRank } = mirrorRankToLocalStorage();
      return {
        success: true,
        oldRank: localOldRank,
        newRank: priorityRank,
        swappedPartnerId: localSwappedPartnerId,
        message: `Priority rank ${priorityRank} persisted to Supabase coverage matrix.`
      };
    }

    return {
      success: false,
      error: retryRankRes.error?.message || fallbackRes.error?.message || data?.error || 'PERSISTENCE_FAILED',
      message: retryRankRes.data?.message || fallbackRes.data?.message || data?.message || 'Failed to persist priority rank to Supabase.'
    };
  } catch (e: any) {
    return {
      success: false,
      error: 'NETWORK_OR_RPC_ERROR',
      message: e?.message || 'Failed to persist priority rank to Supabase.'
    };
  }
}

/**
 * Retrieves the stored priority rank for a partner on a recommendation.
 */
export function getPartnerCoveragePriorityRank(recommendationId: string, partnerId: string): number | null {
  try {
    const rawRanks = safeStorage.getItem('idemo_coverage_ranks');
    if (rawRanks) {
      const ranksMap = JSON.parse(rawRanks);
      if (ranksMap[recommendationId]?.[partnerId] !== undefined) {
        return ranksMap[recommendationId][partnerId];
      }
      const normPartner = (partnerId || '').toLowerCase().trim();
      const recMap = ranksMap[recommendationId];
      if (recMap) {
        for (const [k, v] of Object.entries(recMap)) {
          if (k.toLowerCase().trim() === normPartner && typeof v === 'number') {
            return v;
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Deterministically resolves 1st, 2nd, and 3rd priority ranks (4 per tier, max 12)
 * for a partner's assigned recommendations when explicit per-device cache is absent.
 */
export function resolveDeterministicPartnerPriorityRanks(
  partnerId: string,
  recIds: string[],
  catalogRecs: Array<{ id: string; title?: string; location?: string; category?: string }>,
  canonicalRegion?: string | null,
  serviceCoverage?: { scope?: ServiceCoverageScope | string | null; regions?: string[] | null }
): Record<string, 1 | 2 | 3> {
  const result: Record<string, 1 | 2 | 3> = {};
  if (!recIds || recIds.length === 0) return result;

  const uniqueRecs = Array.from(new Set(recIds.map(String))).slice(0, 12);
  let r1Count = 0;
  let r2Count = 0;
  let r3Count = 0;

  // 1. Honor any explicit cached ranks first
  const remaining: string[] = [];
  for (const rid of uniqueRecs) {
    const explicit = getPartnerCoveragePriorityRank(rid, partnerId);
    if (explicit === 1 && r1Count < 4) {
      result[rid] = 1;
      r1Count++;
    } else if (explicit === 2 && r2Count < 4) {
      result[rid] = 2;
      r2Count++;
    } else if (explicit === 3 && r3Count < 4) {
      result[rid] = 3;
      r3Count++;
    } else {
      remaining.push(rid);
    }
  }

  if (remaining.length === 0) return result;

  // 2. Score remaining recommendations by confirmed coverage (or legacy base region fallback) & category fit
  let resolvedScope = serviceCoverage?.scope ?? null;
  let resolvedRegions = serviceCoverage?.regions ?? null;
  if (serviceCoverage === undefined) {
    try {
      const pRaw =
        safeStorage.getItem(`idemo_partner_passport_${(partnerId || '').toUpperCase()}`) ||
        safeStorage.getItem(`idemo_partner_passport_${(partnerId || '').toLowerCase()}`);
      if (pRaw) {
        const parsed = JSON.parse(pRaw);
        if (parsed.service_coverage_scope) resolvedScope = parsed.service_coverage_scope;
        if (Array.isArray(parsed.service_coverage_regions)) resolvedRegions = parsed.service_coverage_regions;
      }
    } catch {
      // ignore
    }
  }

  const regId =
    canonicalRegion && ALL_CANONICAL_REGIONS[canonicalRegion]
      ? canonicalRegion
      : Array.isArray(resolvedRegions) && resolvedRegions.length > 0 && ALL_CANONICAL_REGIONS[resolvedRegions[0]]
        ? resolvedRegions[0]
        : '';

  const scored = remaining.map((rid, idx) => {
    const matched = catalogRecs.find(r => String(r.id) === rid);
    const cat = (matched?.category || '').toLowerCase();
    const coverageEval = evaluateServiceCoverageMatch(
      matched,
      {
        canonicalRegion: regId,
        serviceCoverageScope: resolvedScope,
        serviceCoverageRegions: resolvedRegions,
      },
      ALL_CANONICAL_REGIONS
    );
    let score = 25;
    if (coverageEval.matched) score += 55;
    if (cat.includes('heritage') || cat.includes('cultural') || cat.includes('history') || cat.includes('monastery') || cat.includes('nature') || cat.includes('dining')) {
      score += 15;
    }
    return { rid, score, idx };
  }).sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));

  for (const item of scored) {
    if (r1Count < 4) {
      result[item.rid] = 1;
      r1Count++;
    } else if (r2Count < 4) {
      result[item.rid] = 2;
      r2Count++;
    } else {
      result[item.rid] = 3;
      r3Count++;
    }
  }

  return result;
}

export interface PartnerCoverageQuota {
  partnerId: string;
  totalAssigned: number;
  rank1Count: number;
  rank2Count: number;
  rank3Count: number;
  maxTotal: number;
  maxPerRank: number;
  canAssignRank1: boolean;
  canAssignRank2: boolean;
  canAssignRank3: boolean;
  assignedRecsWithPriority: Array<{
    recId: string;
    priorityRank: 1 | 2 | 3;
  }>;
}

/**
 * Authoritative evaluation of a partner's assigned recommendation quota across priority ranks.
 * Invariant: Max 12 recommendations total, max 4 as 1st, 4 as 2nd, 4 as 3rd.
 */
export function getPartnerCoverageQuota(partnerId: string): PartnerCoverageQuota {
  let rank1Count = 0;
  let rank2Count = 0;
  let rank3Count = 0;
  const assignedRecsWithPriority: Array<{ recId: string; priorityRank: 1 | 2 | 3 }> = [];

  try {
    const rawRanks = safeStorage.getItem('idemo_coverage_ranks');
    if (rawRanks) {
      const ranksMap: Record<string, Record<string, number>> = JSON.parse(rawRanks);
      const normTarget = (partnerId || '').toLowerCase().trim();

      for (const [recId, partners] of Object.entries(ranksMap)) {
        for (const [pId, rank] of Object.entries(partners)) {
          if (pId.toLowerCase().trim() === normTarget) {
            if (rank === 1) {
              rank1Count++;
              assignedRecsWithPriority.push({ recId, priorityRank: 1 });
            } else if (rank === 2) {
              rank2Count++;
              assignedRecsWithPriority.push({ recId, priorityRank: 2 });
            } else if (rank === 3) {
              rank3Count++;
              assignedRecsWithPriority.push({ recId, priorityRank: 3 });
            }
          }
        }
      }
    }
  } catch {
    // ignore
  }

  const totalAssigned = rank1Count + rank2Count + rank3Count;

  return {
    partnerId,
    totalAssigned,
    rank1Count,
    rank2Count,
    rank3Count,
    maxTotal: 12,
    maxPerRank: 4,
    canAssignRank1: rank1Count < 4 && totalAssigned < 12,
    canAssignRank2: rank2Count < 4 && totalAssigned < 12,
    canAssignRank3: rank3Count < 4 && totalAssigned < 12,
    assignedRecsWithPriority
  };
}

export interface CanonicalRegionDefinition {
  id: string;
  nameEn: string;
  nameSr: string;
  keywords: string[];
}

export const CANONICAL_REGIONS: Record<string, CanonicalRegionDefinition> = {
  'sa-belgrade-001': {
    id: 'sa-belgrade-001',
    nameEn: 'Belgrade Metropolitan Area',
    nameSr: 'Beogradska mitropolitanska oblast',
    keywords: ['belgrade', 'beograd', 'kalemegdan', 'skadarlija', 'zemun', 'avala', 'dorćol', 'dorcol', 'vracar', 'vračar', 'sava', 'dunav']
  },
  'sa-novisad-002': {
    id: 'sa-novisad-002',
    nameEn: 'Novi Sad & Vojvodina',
    nameSr: 'Novi Sad i Vojvodina',
    keywords: ['novi sad', 'vojvodina', 'petrovaradin', 'fruška gora', 'fruska gora', 'subotica', 'sombor', 'sremski karlovci', 'palic', 'palić']
  },
  'sa-west-003': {
    id: 'sa-west-003',
    nameEn: 'Western Serbia & Podrinje (Zlatibor, Tara, Uvac, Drina)',
    nameSr: 'Zapadna Srbija i Podrinje (Zlatibor, Tara, Uvac, Drina)',
    keywords: ['zlatibor', 'tara', 'uvac', 'drina', 'mokra gora', 'zapadna', 'podrinje', 'valjevo', 'loznica', 'bajina', 'uzice', 'užice', 'sargan', 'šargan']
  },
  'sa-sumadija-004': {
    id: 'sa-sumadija-004',
    nameEn: 'Šumadija & Central Serbia',
    nameSr: 'Šumadija i Centralna Srbija',
    keywords: ['šumadija', 'sumadija', 'kragujevac', 'topola', 'aranđelovac', 'arandjelovac', 'central', 'rudnik', 'oplenac']
  },
  'sa-east-005': {
    id: 'sa-east-005',
    nameEn: 'Eastern Serbia & Lower Danube',
    nameSr: 'Istočna Srbija i Donje Podunavlje',
    keywords: ['đerdap', 'djerdap', 'golubac', 'istočna', 'istocna', 'danube', 'dunav', 'kladovo', 'homolje', 'srebrno', 'rajac', 'gamzigrad', 'felix']
  },
  'sa-south-006': {
    id: 'sa-south-006',
    nameEn: 'Niš & Southern Serbia',
    nameSr: 'Niš i Južna Srbija',
    keywords: ['niš', 'nis', 'južna', 'juzna', 'south', 'vlasina', 'đavolja', 'djavolja', 'pirot', 'leskovac', 'stara planina', 'sokobanja']
  }
};

export const MONTENEGRO_CANONICAL_REGIONS: Record<string, CanonicalRegionDefinition> = {
  'sa-me-boka-kotor': {
    id: 'sa-me-boka-kotor',
    nameEn: 'Boka Bay & Kotor',
    nameSr: 'Boka Kotorska i Kotor',
    keywords: ['boka', 'kotor', 'perast', 'tivat', 'herceg novi', 'dobrota', 'prčanj', 'prcanj', 'risan', 'porto montenegro', 'luštica', 'lustica', 'our lady of the rocks', 'gospa od škrpjela']
  },
  'sa-me-budva-riviera': {
    id: 'sa-me-budva-riviera',
    nameEn: 'Budva & Coastal Riviera',
    nameSr: 'Budva i Primorje',
    keywords: ['budva', 'sveti stefan', 'miločer', 'milocer', 'pržno', 'przno', 'bečići', 'becici', 'petrovac', 'mogren', 'reževići', 'rezevici', 'jaz', 'buljarica']
  },
  'sa-me-lovcen-cetinje': {
    id: 'sa-me-lovcen-cetinje',
    nameEn: 'Lovćen & Cetinje',
    nameSr: 'Lovćen i Cetinje',
    keywords: ['lovćen', 'lovcen', 'cetinje', 'njeguši', 'njegusi', 'njegoš', 'njegos', 'lipa cave', 'ivanova korita', 'serpentine']
  },
  'sa-me-durmitor-tara': {
    id: 'sa-me-durmitor-tara',
    nameEn: 'Durmitor & Tara North',
    nameSr: 'Durmitor i kanjon Tare',
    keywords: ['durmitor', 'žabljak', 'zabljak', 'tara', 'black lake', 'crno jezero', 'đurđevića', 'djurdjevica', 'biogradska', 'kolašin', 'kolasin', 'piva', 'sedlo', 'bobotov']
  },
  'sa-me-skadar-podgorica': {
    id: 'sa-me-skadar-podgorica',
    nameEn: 'Skadar Lake & Podgorica',
    nameSr: 'Skadarsko jezero i Podgorica',
    keywords: ['skadar', 'skadarsko', 'podgorica', 'virpazar', 'rijeka crnojevića', 'rijeka crnojevica', 'pavlova strana', 'crmnica', 'godinje', 'šipčanik', 'sipcanik', 'niagara']
  },
  'sa-me-ulcinj-bar': {
    id: 'sa-me-ulcinj-bar',
    nameEn: 'Ulcinj & Bar Coast',
    nameSr: 'Ulcinj i Bar',
    keywords: ['ulcinj', 'stari bar', 'bar', 'ada bojana', 'velika plaža', 'velika plaza', 'valdanos', 'solila', 'salina', 'olive tree', 'stara maslina']
  }
};

export const CROATIA_CANONICAL_REGIONS: Record<string, CanonicalRegionDefinition> = {
  'sa-hr-dubrovnik-south': {
    id: 'sa-hr-dubrovnik-south',
    nameEn: 'Dubrovnik & Southern Dalmatia',
    nameSr: 'Dubrovnik i Južna Dalmacija',
    keywords: ['dubrovnik', 'lokrum', 'stradun', 'lovrijenac', 'pelješac', 'peljesac', 'dingač', 'dingac', 'mali ston', 'ston', 'korčula', 'korcula', 'konavle', 'cavtat', 'mljet']
  },
  'sa-hr-split-dalmatia': {
    id: 'sa-hr-split-dalmatia',
    nameEn: 'Split & Central Dalmatian Islands',
    nameSr: 'Split i Srednjodalmatinski otoci',
    keywords: ['split', 'diocletian', 'dioklecijan', 'peristyle', 'peristil', 'trogir', 'hvar', 'pakleni', 'vis', 'komiža', 'komiza', 'stiniva', 'brač', 'brac', 'pučišća', 'pucisca', 'bol', 'klis']
  },
  'sa-hr-istria-rovinj': {
    id: 'sa-hr-istria-rovinj',
    nameEn: 'Istria, Rovinj & Pula',
    nameSr: 'Istra, Rovinj i Pula',
    keywords: ['istria', 'istra', 'rovinj', 'pula', 'arena', 'motovun', 'grožnjan', 'groznjan', 'brijuni', 'poreč', 'porec', 'bale', 'vodnjan', 'hum', 'batana', 'truffle', 'tartuf']
  },
  'sa-hr-zagreb-continental': {
    id: 'sa-hr-zagreb-continental',
    nameEn: 'Zagreb & Continental Heritage',
    nameSr: 'Zagreb i Kontinentalna Hrvatska',
    keywords: ['zagreb', 'gornji grad', 'dolac', 'špica', 'spica', 'samobor', 'trakošćan', 'trakoscan', 'varaždin', 'varazdin', 'zagorje', 'plešivica', 'plesivica', 'licitar', 'lepoglava']
  },
  'sa-hr-kvarner-opatija': {
    id: 'sa-hr-kvarner-opatija',
    nameEn: 'Kvarner Bay, Opatija & Islands',
    nameSr: 'Kvarner, Opatija i otoci',
    keywords: ['kvarner', 'opatija', 'lungomare', 'volosko', 'rijeka', 'krk', 'vrbnik', 'cres', 'lošinj', 'losinj', 'rab', 'učka', 'ucka', 'lovran']
  },
  'sa-hr-zadar-plitvice': {
    id: 'sa-hr-zadar-plitvice',
    nameEn: 'Zadar, Plitvice & Northern Dalmatia',
    nameSr: 'Zadar, Plitvice i Sjeverna Dalmacija',
    keywords: ['zadar', 'sea organ', 'morske orgulje', 'plitvice', 'plitvička', 'plitvicka', 'kornati', 'pag', 'paški', 'paski', 'nin', 'šibenik', 'sibenik', 'krka', 'rastoke']
  }
};

export const HUNGARY_CANONICAL_REGIONS: Record<string, CanonicalRegionDefinition> = {
  'sa-hu-budapest-danube': {
    id: 'sa-hu-budapest-danube',
    nameEn: 'Budapest & Danube Bend',
    nameSr: 'Budimpešta i Okuka Dunava',
    keywords: ['budapest', 'buda', 'pest', 'danube', 'szechenyi', 'széchenyi', 'rudas', 'parliament', 'fisherman', 'szentendre', 'visegrad', 'visegrád', 'esztergom', 'great market hall']
  },
  'sa-hu-balaton-tihany': {
    id: 'sa-hu-balaton-tihany',
    nameEn: 'Lake Balaton & Tihany',
    nameSr: 'Jezero Balaton i Tihanj',
    keywords: ['balaton', 'tihany', 'badacsony', 'heviz', 'hévíz', 'kali', 'káli', 'keszthely', 'festetics', 'balatonfured', 'balatonfüred', 'siofok', 'siófok']
  },
  'sa-hu-tokaj-northeast': {
    id: 'sa-hu-tokaj-northeast',
    nameEn: 'Tokaj & Zemplén Wine Country',
    nameSr: 'Tokaj i Zemplen',
    keywords: ['tokaj', 'aszu', 'aszú', 'furmint', 'zemplen', 'zemplén', 'bodrog', 'bodrogzug', 'sarospatak', 'sárospatak', 'hercegkut', 'hercegkút', 'mad', 'mád', 'tállya']
  },
  'sa-hu-eger-bukk': {
    id: 'sa-hu-eger-bukk',
    nameEn: 'Eger, Bükk & Hortobágy',
    nameSr: 'Eger, Bik i Hortobađ',
    keywords: ['eger', 'bikaver', 'bikavér', 'szepasszony', 'szépasszony', 'bukk', 'bükk', 'lillafured', 'lillafüred', 'hortobagy', 'hortobágy', 'puszta', 'holloko', 'hollókő', 'matyo', 'matyó']
  },
  'sa-hu-pecs-villany': {
    id: 'sa-hu-pecs-villany',
    nameEn: 'Pécs & Villány South',
    nameSr: 'Pečuj i Vilanji jug',
    keywords: ['pecs', 'pécs', 'zsolnay', 'eosin', 'villany', 'villány', 'siklos', 'siklós', 'mecsek', 'orfu', 'orfű', 'harkany', 'harkány', 'szeged', 'kalocsa']
  },
  'sa-hu-gyor-pannonhalma': {
    id: 'sa-hu-gyor-pannonhalma',
    nameEn: 'Győr, Pannonhalma & Sopron',
    nameSr: 'Đer, Panonhalma i Šopron',
    keywords: ['gyor', 'győr', 'pannonhalma', 'archabbey', 'sopron', 'kekfrankos', 'kékfrankos', 'fertod', 'fertőd', 'esterhazy', 'esterházy', 'ferto', 'fertő', 'herend']
  }
};

export const TURKEY_CANONICAL_REGIONS: Record<string, CanonicalRegionDefinition> = {
  'sa-tr-istanbul-bosphorus': {
    id: 'sa-tr-istanbul-bosphorus',
    nameEn: 'Istanbul & Bosphorus',
    nameSr: 'Istanbul i Bosfor',
    keywords: ['istanbul', 'sultanahmet', 'bosphorus', 'bosporus', 'galata', 'karakoy', 'karaköy', 'beyoglu', 'beyoğlu', 'kadikoy', 'kadıköy', 'uskudar', 'üsküdar', 'balat', 'golden horn', 'princes']
  },
  'sa-tr-cappadocia-anatolia': {
    id: 'sa-tr-cappadocia-anatolia',
    nameEn: 'Cappadocia & Central Anatolia',
    nameSr: 'Kapadokija i Centralna Anadolija',
    keywords: ['cappadocia', 'kapadokija', 'goreme', 'göreme', 'uchisar', 'uçhisar', 'urgup', 'ürgüp', 'avanos', 'derinkuyu', 'ihlara', 'konya', 'ankara', 'hattusha']
  },
  'sa-tr-aegean-ephesus': {
    id: 'sa-tr-aegean-ephesus',
    nameEn: 'Aegean Coast & Ephesus',
    nameSr: 'Egejska obala i Efes',
    keywords: ['ephesus', 'efes', 'selcuk', 'selçuk', 'sirince', 'şirince', 'izmir', 'i̇zmir', 'urla', 'alacati', 'alaçatı', 'cesme', 'çeşme', 'bodrum', 'pergamon', 'bergama', 'ayvalik', 'ayvalık', 'bozcaada', 'troy', 'pamukkale', 'hierapolis']
  },
  'sa-tr-turquoise-lycia': {
    id: 'sa-tr-turquoise-lycia',
    nameEn: 'Turquoise Coast & Lycia',
    nameSr: 'Tirkizna obala i Likija',
    keywords: ['antalya', 'kaleici', 'kaleiçi', 'kas', 'kaş', 'kalkan', 'kekova', 'fethiye', 'gocek', 'göcek', 'oludeniz', 'ölüdeniz', 'patara', 'olympos', 'cirali', 'çıralı', 'datca', 'datça', 'bozburun', 'marmaris', 'aspendos', 'side', 'lycia']
  },
  'sa-tr-gaziantep-southeast': {
    id: 'sa-tr-gaziantep-southeast',
    nameEn: 'Gaziantep, Mesopotamia & North',
    nameSr: 'Gaziantep, Mesopotamija i Sever',
    keywords: ['gaziantep', 'sanliurfa', 'şanlıurfa', 'gobekli', 'göbekli', 'mardin', 'nemrut', 'adiyaman', 'adıyaman', 'trabzon', 'sumela', 'sümela', 'rize', 'kackar', 'kaçkar', 'safranbolu', 'amasya', 'van']
  },
};

export const ALL_CANONICAL_REGIONS: Record<string, CanonicalRegionDefinition> = {
  ...CANONICAL_REGIONS,
  ...MONTENEGRO_CANONICAL_REGIONS,
  ...CROATIA_CANONICAL_REGIONS,
  ...HUNGARY_CANONICAL_REGIONS,
  ...TURKEY_CANONICAL_REGIONS,
};

export interface PartnerFitAnalysisResult {
  partnerId: string;
  recId: string;
  fitScore: number;
  fitTier: 'HIGH' | 'MEDIUM' | 'MODERATE';
  regionMatch: boolean;
  coverageMode?: 'nationwide' | 'regional' | 'legacy_base';
  canonicalRegionId: string;
  canonicalRegionName: string;
  proposedRank: 1 | 2 | 3 | null;
  quotaAvailable: boolean;
  quotaSummary: {
    rank1Count: number;
    rank2Count: number;
    rank3Count: number;
    totalAssigned: number;
  };
  rationale: string;
}

/**
 * Intelligent Fit Analysis & Proposition for Curator Approval:
 * Evaluates geographic match using confirmed service coverage when present
 * (nationwide accepts any Serbian region; regional checks all selected coverage regions)
 * and retains exact canonical_region behavior for legacy profiles with unconfirmed coverage.
 * Strictly constrained by the 4/4/4 quota invariant (max 12 total).
 */
export function getPartnerFitAnalysis(
  partnerId: string,
  recId: string,
  recDetails?: { title?: string; location?: string; category?: string },
  forcedCanonicalRegion?: string | null,
  forcedServiceCoverage?: { scope?: ServiceCoverageScope | string | null; regions?: string[] | null }
): PartnerFitAnalysisResult {
  const quota = getPartnerCoverageQuota(partnerId);

  // 1. Resolve base region and confirmed coverage from parameters or stored passport
  let regId = forcedCanonicalRegion || '';
  let coverageScope: ServiceCoverageScope | string | null = forcedServiceCoverage?.scope ?? null;
  let coverageRegions: string[] | null = forcedServiceCoverage?.regions ?? null;

  if (!regId || forcedServiceCoverage === undefined) {
    try {
      const pRaw =
        safeStorage.getItem(`idemo_partner_passport_${(partnerId || '').toUpperCase()}`) ||
        safeStorage.getItem(`idemo_partner_passport_${(partnerId || '').toLowerCase()}`);
      if (pRaw) {
        const parsed = JSON.parse(pRaw);
        if (!regId && parsed.canonical_region) regId = parsed.canonical_region;
        if (forcedServiceCoverage === undefined) {
          if (parsed.service_coverage_scope) coverageScope = parsed.service_coverage_scope;
          if (Array.isArray(parsed.service_coverage_regions)) coverageRegions = parsed.service_coverage_regions;
        }
      }
    } catch {
      // ignore
    }
  }

  // Respect configured region or first selected coverage region (never force a Serbian region onto another country)
  if (!regId || !ALL_CANONICAL_REGIONS[regId]) {
    regId =
      Array.isArray(coverageRegions) && coverageRegions.length > 0 && ALL_CANONICAL_REGIONS[coverageRegions[0]]
        ? coverageRegions[0]
        : '';
  }

  const regionDef = regId ? ALL_CANONICAL_REGIONS[regId] : undefined;
  const cat = (recDetails?.category || '').toLowerCase();

  // 2. Geographic Match calculation respecting confirmed service coverage
  const coverageEval = evaluateServiceCoverageMatch(
    recDetails,
    {
      canonicalRegion: regId,
      serviceCoverageScope: coverageScope,
      serviceCoverageRegions: coverageRegions,
    },
    ALL_CANONICAL_REGIONS
  );
  const isGeoMatch = coverageEval.matched;

  // 3. Category & Guide capability heuristic
  let score = 25; // baseline readiness
  if (isGeoMatch) score += 55;
  if (cat.includes('heritage') || cat.includes('cultural') || cat.includes('history') || cat.includes('monastery') || cat.includes('nature') || cat.includes('dining')) {
    score += 15;
  }
  score = Math.min(score, 100);

  const fitTier: 'HIGH' | 'MEDIUM' | 'MODERATE' = score >= 80 ? 'HIGH' : score >= 50 ? 'MEDIUM' : 'MODERATE';

  // 4. Propose priority rank according to fit and quota availability
  let proposedRank: 1 | 2 | 3 | null = null;
  const quotaAvailable = quota.totalAssigned < 12;

  if (quotaAvailable) {
    if (fitTier === 'HIGH' && quota.rank1Count < 4) {
      proposedRank = 1;
    } else if ((fitTier === 'HIGH' || fitTier === 'MEDIUM') && quota.rank2Count < 4) {
      proposedRank = 2;
    } else if (quota.rank3Count < 4) {
      proposedRank = 3;
    } else if (quota.rank2Count < 4) {
      proposedRank = 2;
    } else if (quota.rank1Count < 4) {
      proposedRank = 1;
    }
  }

  let rationale: string;
  const isMontenegroPartner = regId.startsWith('sa-me-');
  const isCroatiaPartner = regId.startsWith('sa-hr-');
  const isHungaryPartner = regId.startsWith('sa-hu-');
  const isTurkeyPartner = regId.startsWith('sa-tr-');
  if (coverageEval.mode === 'nationwide') {
    rationale = isTurkeyPartner
      ? `Confirmed nationwide Turkey coverage (base: ${regionDef?.nameEn || regId}). Regional fit accepts all Turkey destinations.`
      : isHungaryPartner
        ? `Confirmed nationwide Hungary coverage (base: ${regionDef?.nameEn || regId}). Regional fit accepts all Hungary destinations.`
        : isCroatiaPartner
          ? `Confirmed nationwide Croatia coverage (base: ${regionDef?.nameEn || regId}). Regional fit accepts all Croatia destinations.`
          : isMontenegroPartner
            ? `Confirmed nationwide Montenegro coverage (base: ${regionDef?.nameEn || regId}). Regional fit accepts all Montenegro destinations.`
            : `Confirmed nationwide Serbia coverage (base: ${regionDef?.nameEn || regId}). Regional fit accepts all Serbian destinations.`;
  } else if (coverageEval.mode === 'regional') {
    const selectedNames = coverageEval.evaluatedRegionIds
      .map((id) => ALL_CANONICAL_REGIONS[id]?.nameEn || id)
      .join(', ');
    rationale = isGeoMatch
      ? `Matches confirmed service coverage (${selectedNames}).`
      : `Outside confirmed service coverage (${selectedNames}).`;
  } else {
    rationale = regionDef
      ? (isGeoMatch
          ? `Strong canonical alignment with ${regionDef.nameEn}. Geographic keywords match spot location.`
          : `Secondary operational scope outside primary ${regionDef.nameEn} territory.`)
      : 'Partner region is not recognized or not configured; cannot confirm regional alignment.';
  }

  return {
    partnerId,
    recId,
    fitScore: score,
    fitTier,
    regionMatch: isGeoMatch,
    coverageMode: coverageEval.mode,
    canonicalRegionId: regionDef?.id || regId || '',
    canonicalRegionName: regionDef?.nameEn || '',
    proposedRank,
    quotaAvailable,
    quotaSummary: {
      rank1Count: quota.rank1Count,
      rank2Count: quota.rank2Count,
      rank3Count: quota.rank3Count,
      totalAssigned: quota.totalAssigned,
    },
    rationale,
  };
}

export interface ParsedStructuredInquiryNotes {
  parsedGuest: string;
  parsedParty: string;
  parsedLang: string;
  parsedStart: string;
  parsedTransport: string;
  parsedPickup: string;
  parsedOrbTime: string;
  parsedOrbBudget: string;
  parsedPrefTime: string;
  cleanFreeQuery: string;
}

/**
 * Deterministically unpacks the 10-field structured visitor inquiry header
 * so Studio, Partner Portal, and Traveler views share one parser (Principle 41).
 */
export function parseStructuredInquiryNotes(rawNotes: string): ParsedStructuredInquiryNotes {
  let parsedGuest = '';
  let parsedParty = '';
  let parsedLang = '';
  let parsedStart = '';
  let parsedTransport = '';
  let parsedPickup = '';
  let parsedOrbTime = '';
  let parsedOrbBudget = '';
  let parsedPrefTime = '';
  let cleanFreeQuery = (rawNotes || '').trim() || 'Traveler requested direct partner assistance via IDEMO dispatch.';

  const bracketMatch = (rawNotes || '').match(/^\[([^\]]+)\]\s*(.*)$/s);
  if (bracketMatch) {
    const headerContent = bracketMatch[1];
    const trailingNotes = (bracketMatch[2] || '').trim();
    cleanFreeQuery = trailingNotes || 'Standard arrangement requested.';
    const segments = headerContent.split('|').map((s) => s.trim());
    for (const seg of segments) {
      if (seg.startsWith('Guest:')) parsedGuest = seg.replace('Guest:', '').trim();
      else if (seg.startsWith('Party of')) parsedParty = seg.replace('Party of', '').trim();
      else if (seg.startsWith('Lang:')) parsedLang = seg.replace('Lang:', '').trim();
      else if (seg.startsWith('Start:')) parsedStart = seg.replace('Start:', '').trim();
      else if (seg.startsWith('Transport:')) parsedTransport = seg.replace('Transport:', '').trim();
      else if (seg.startsWith('Pickup:')) parsedPickup = seg.replace('Pickup:', '').trim();
      else if (seg.startsWith('ORB Time:')) parsedOrbTime = seg.replace('ORB Time:', '').trim();
      else if (seg.startsWith('ORB Budget:')) parsedOrbBudget = seg.replace('ORB Budget:', '').trim();
      else if (seg.startsWith('Preferred Time:')) parsedPrefTime = seg.replace('Preferred Time:', '').trim();
    }
  }

  return {
    parsedGuest,
    parsedParty,
    parsedLang,
    parsedStart,
    parsedTransport,
    parsedPickup,
    parsedOrbTime,
    parsedOrbBudget,
    parsedPrefTime,
    cleanFreeQuery,
  };
}

export type AdminInquiryMonitorStatusFilter =
  | 'all'
  | 'active'
  | 'offered'
  | 'confirmed'
  | 'needs_assistance'
  | 'closed';

export interface AdminInquiryDispatchItem {
  inquiry_id: string;
  public_reference_code: string;
  inquiry_status: string;
  recommendation_id: string | null;
  recommendation_title: string;
  service_area: string;
  preferred_language: string;
  visitor_notes: string;
  requested_start_at: string | null;
  requested_end_at: string | null;
  inquiry_created_at: string;
  match_id: string | null;
  partner_id: string | null;
  partner_code: string | null;
  partner_name: string | null;
  match_status: string | null;
  offered_at: string | null;
  viewed_at: string | null;
  expires_at: string | null;
  partner_response_type: string | null;
  partner_response_status: string | null;
  partner_responded_at: string | null;
}

export interface AdminInquiryDispatchResponse {
  success: boolean;
  status_filter?: AdminInquiryMonitorStatusFilter;
  partner_filter?: string | null;
  count?: number;
  summary?: {
    waiting: number;
    responded_or_confirmed: number;
    needs_assistance: number;
  };
  items?: AdminInquiryDispatchItem[];
  error?: string;
  message?: string;
}

export async function fetchAdminInquiryDispatchMonitor(options?: {
  partnerId?: string | null;
  status?: AdminInquiryMonitorStatusFilter;
  limit?: number;
  studioToken?: string | null;
}): Promise<AdminInquiryDispatchResponse> {
  const status = options?.status || 'all';
  const limit = Math.min(Math.max(options?.limit ?? 100, 1), 200);
  const rawPartnerId = (options?.partnerId || '').trim();
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const partnerId = rawPartnerId && uuidPattern.test(rawPartnerId) ? rawPartnerId : null;

  if (rawPartnerId && !partnerId) {
    return {
      success: true,
      status_filter: status,
      partner_filter: rawPartnerId,
      count: 0,
      summary: { waiting: 0, responded_or_confirmed: 0, needs_assistance: 0 },
      items: [],
    };
  }

  let effectiveToken = options?.studioToken?.trim() || null;
  let rpcErrCode: string | null = null;
  let rpcErrMsg: string | null = null;

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const activeSession = await ensureStudioSupabaseSession();
      if (!effectiveToken && activeSession?.access_token) {
        effectiveToken = activeSession.access_token;
      }

      const { data, error } = await supabase.rpc('fetch_admin_inquiry_dispatch_log_secure', {
        p_partner_id: partnerId,
        p_status: status,
        p_limit: limit,
      });

      if (!error && data && data.success && Array.isArray(data.items)) {
        return {
          success: true,
          status_filter: data.status_filter || status,
          partner_filter: data.partner_filter ?? partnerId,
          count: data.count ?? data.items.length,
          summary: data.summary || { waiting: 0, responded_or_confirmed: 0, needs_assistance: 0 },
          items: data.items,
        };
      } else if (!error && data && data.success === false) {
        rpcErrCode = data.error || 'UNAUTHORIZED';
        rpcErrMsg = data.message || 'Access denied.';
      } else if (error) {
        rpcErrCode = error.code || 'RPC_ERROR';
        rpcErrMsg = error.message || 'Database RPC error.';
      }
    } catch (err: any) {
      rpcErrCode = 'RPC_EXCEPTION';
      rpcErrMsg = err?.message || String(err);
    }
  }

  if (rpcErrCode !== 'FORBIDDEN' && effectiveToken) {
    const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
    const anonKey = getAnonKey();
    if (supabaseUrl && anonKey) {
      try {
        const params = new URLSearchParams({
          status,
          limit: String(limit),
        });
        if (partnerId) params.set('partner_id', partnerId);

        const res = await fetch(`${getFunctionUrl('admin/inquiry-monitor')}?${params.toString()}`, {
          method: 'GET',
          headers: {
            'apikey': anonKey,
            'Authorization': `Bearer ${effectiveToken}`,
          },
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success && Array.isArray(data.items)) {
          return {
            success: true,
            status_filter: data.status_filter || status,
            partner_filter: data.partner_filter ?? partnerId,
            count: data.count ?? data.items.length,
            summary: data.summary || { waiting: 0, responded_or_confirmed: 0, needs_assistance: 0 },
            items: data.items,
          };
        }
        return {
          success: false,
          error: data.error || `HTTP_${res.status}`,
          message: data.message || rpcErrMsg || `Edge function HTTP ${res.status}`,
          items: [],
        };
      } catch (efErr: any) {
        return {
          success: false,
          error: 'NETWORK_FAILURE',
          message: efErr?.message || rpcErrMsg || 'Failed to load inquiry dispatch monitor.',
          items: [],
        };
      }
    }
  }

  return {
    success: false,
    error: rpcErrCode || 'SUPABASE_UNAVAILABLE',
    message: rpcErrMsg || 'Could not reach Supabase to load inquiry dispatches.',
    items: [],
  };
}

// ============================================================================
// RECOMMENDATION SLOT RESERVATIONS (1st / 2nd / 3rd Priority)
// ============================================================================

const LOCAL_SLOT_RESERVATIONS_KEY = 'idemo_local_slot_reservations_v1';

interface LocalSlotReservationRecord {
  recommendation_id: string;
  priority_rank: SlotPriorityRank;
  partner_id: string;
  status: 'reserved' | 'approved';
}

function readLocalSlotReservations(): LocalSlotReservationRecord[] {
  try {
    const raw = safeStorage.getItem(LOCAL_SLOT_RESERVATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSlotReservations(records: LocalSlotReservationRecord[]): void {
  try {
    safeStorage.setItem(LOCAL_SLOT_RESERVATIONS_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

function buildLocalAvailabilityForPartner(partnerId: string): SlotAvailabilityMap {
  const entries: RecommendationSlotEntry[] = [];
  const normSelf = String(partnerId || '').trim().toLowerCase();

  // 1. Include local coverage priority ranks (permanent Studio assignments in local mirror)
  const localRecords = readLocalSlotReservations();
  for (const r of localRecords) {
    const isMine = normSelf !== '' && r.partner_id.trim().toLowerCase() === normSelf;
    entries.push({
      recommendation_id: r.recommendation_id,
      priority_rank: r.priority_rank,
      state: isMine
        ? r.status === 'approved'
          ? 'mine_approved'
          : 'mine_reserved'
        : r.status === 'approved'
          ? 'taken'
          : 'reserved_by_other',
    });
  }

  return buildSlotAvailabilityMap(entries);
}

export interface FetchSlotAvailabilityResult {
  success: boolean;
  availability: SlotAvailabilityMap;
  slots: RecommendationSlotEntry[];
  source: 'server' | 'local';
  error?: string;
}

/**
 * Fetches privacy-safe 1st/2nd/3rd slot availability across all recommendations
 * for the currently authenticated partner. Never exposes competitor partner IDs or names.
 */
export async function fetchRecommendationSlotAvailability(): Promise<FetchSlotAvailabilityResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) {
    return {
      success: false,
      availability: {},
      slots: [],
      source: 'local',
      error: 'UNAUTHORIZED',
    };
  }

  if (isSupabaseConfigured()) {
    try {
      const url = getFunctionUrl('slot-reservations/availability');
      const anonKey = getAnonKey();
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.slots)) {
        const slots = data.slots as RecommendationSlotEntry[];
        return {
          success: true,
          availability: buildSlotAvailabilityMap(slots),
          slots,
          source: 'server',
        };
      }
      // If backend endpoint/migration is not yet deployed (404 / function missing), fall back cleanly to local mirror
      if (res.status !== 404 && !String(data?.error || '').includes('FUNCTION_NOT_FOUND')) {
        return {
          success: false,
          availability: buildLocalAvailabilityForPartner(session.partnerId),
          slots: [],
          source: 'local',
          error: data.error || `HTTP_${res.status}`,
        };
      }
    } catch {
      // Offline fallback below
    }
  }

  const localAvail = buildLocalAvailabilityForPartner(session.partnerId);
  return {
    success: true,
    availability: localAvail,
    slots: [],
    source: 'local',
  };
}

export interface SlotReservationActionResult {
  success: boolean;
  recommendation_id?: string;
  priority_rank?: SlotPriorityRank;
  status?: 'reserved' | 'approved' | 'released';
  released_count?: number;
  error?: string;
  message?: string;
  source?: 'server' | 'local';
}

/**
 * Immediately reserves a (recommendationId, priorityRank) slot for the authenticated partner.
 * Enforces atomic mutual exclusion on the server so subsequent partners see "Already Taken".
 */
export async function reserveRecommendationSlot(
  recommendationId: string,
  priorityRank: SlotPriorityRank
): Promise<SlotReservationActionResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) {
    return { success: false, error: 'UNAUTHORIZED', message: 'Partner session required.' };
  }

  const cleanRecId = String(recommendationId || '').trim();
  if (!cleanRecId) {
    return { success: false, error: 'MISSING_REC_ID', message: 'Recommendation ID is required.' };
  }

  let serverHandled = false;

  if (isSupabaseConfigured()) {
    try {
      const url = getFunctionUrl('slot-reservations/reserve');
      const anonKey = getAnonKey();
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
        body: JSON.stringify({
          recommendation_id: cleanRecId,
          priority_rank: priorityRank,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        serverHandled = true;
      } else if (res.status !== 404 && !String(data?.message || '').includes('Could not find the function')) {
        return {
          success: false,
          error: data.error || `HTTP_${res.status}`,
          message: data.message || 'Could not reserve this slot.',
          source: 'server',
        };
      }
    } catch {
      // Fall through to offline mirror only when network is unreachable
    }
  }

  // Keep local SafeStorage mirror synchronized (and enforce local mutual exclusion in offline mode)
  const records = readLocalSlotReservations();
  const conflict = records.find(
    (r) =>
      r.recommendation_id === cleanRecId &&
      r.priority_rank === priorityRank &&
      r.partner_id.toLowerCase() !== session.partnerId.toLowerCase()
  );
  if (!serverHandled && conflict) {
    return {
      success: false,
      error: 'SLOT_ALREADY_TAKEN',
      message: 'This slot is already taken.',
      source: 'local',
    };
  }

  const filtered = records.filter(
    (r) =>
      !(
        r.recommendation_id === cleanRecId &&
        r.partner_id.toLowerCase() === session.partnerId.toLowerCase() &&
        r.status === 'reserved'
      )
  );
  filtered.push({
    recommendation_id: cleanRecId,
    priority_rank: priorityRank,
    partner_id: session.partnerId,
    status: 'reserved',
  });
  writeLocalSlotReservations(filtered);

  return {
    success: true,
    recommendation_id: cleanRecId,
    priority_rank: priorityRank,
    status: 'reserved',
    source: serverHandled ? 'server' : 'local',
  };
}

/**
 * Releases a partner's own reserved slot back to the availability pool.
 */
export async function releaseRecommendationSlot(
  recommendationId: string
): Promise<SlotReservationActionResult> {
  const session = partnerSessionStorage.getPartnerSession();
  if (!session) {
    return { success: false, error: 'UNAUTHORIZED', message: 'Partner session required.' };
  }

  const cleanRecId = String(recommendationId || '').trim();
  if (!cleanRecId) {
    return { success: false, error: 'MISSING_REC_ID', message: 'Recommendation ID is required.' };
  }

  let serverHandled = false;

  if (isSupabaseConfigured()) {
    try {
      const url = getFunctionUrl('slot-reservations/release');
      const anonKey = getAnonKey();
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${anonKey}`,
          'x-partner-session': session.sessionToken,
        },
        body: JSON.stringify({ recommendation_id: cleanRecId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        serverHandled = true;
      } else if (res.status !== 404 && !String(data?.message || '').includes('Could not find the function')) {
        return {
          success: false,
          error: data.error || `HTTP_${res.status}`,
          message: data.message || 'Could not release this slot.',
          source: 'server',
        };
      }
    } catch {
      // Offline mirror fallback
    }
  }

  const records = readLocalSlotReservations().filter(
    (r) =>
      !(
        r.recommendation_id === cleanRecId &&
        r.partner_id.toLowerCase() === session.partnerId.toLowerCase() &&
        r.status === 'reserved'
      )
  );
  writeLocalSlotReservations(records);

  return {
    success: true,
    recommendation_id: cleanRecId,
    status: 'released',
    source: serverHandled ? 'server' : 'local',
  };
}

/**
 * Studio Admin: Promotes approved recommendation slots to permanent status and releases
 * any unselected reserved slots for that partner back to the availability pool.
 */
export async function adminApprovePartnerSlotReservations(
  partnerId: string,
  approvedItems: Array<{ recommendation_id: string; priority_rank: SlotPriorityRank }>,
  studioToken?: string
): Promise<SlotReservationActionResult> {
  let serverHandled = false;
  const authToken = studioToken?.trim() || (await ensureStudioSupabaseSession())?.access_token;

  if (isSupabaseConfigured() && authToken) {
    try {
      const url = getFunctionUrl('admin/slot-reservations/approve');
      const anonKey = getAnonKey();
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          partner_id: partnerId,
          approved_items: approvedItems,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        serverHandled = true;
      } else if (res.status !== 404 && !String(data?.message || '').includes('Could not find the function')) {
        return {
          success: false,
          error: data.error || `HTTP_${res.status}`,
          message: data.message || 'Could not approve reserved slots on server.',
          source: 'server',
        };
      }
    } catch {
      // Sync local mirror below
    }
  }

  // Update local mirror: mark approved items as 'approved' & release unselected reserved items
  const approvedSet = new Set(approvedItems.map((i) => i.recommendation_id));
  const records = readLocalSlotReservations().filter(
    (r) => !(r.partner_id.toLowerCase() === partnerId.toLowerCase() && r.status === 'reserved' && !approvedSet.has(r.recommendation_id))
  );
  for (const item of approvedItems) {
    const idx = records.findIndex(
      (r) => r.partner_id.toLowerCase() === partnerId.toLowerCase() && r.recommendation_id === item.recommendation_id
    );
    if (idx >= 0) {
      records[idx] = { ...records[idx], priority_rank: item.priority_rank, status: 'approved' };
    } else {
      records.push({
        recommendation_id: item.recommendation_id,
        priority_rank: item.priority_rank,
        partner_id: partnerId,
        status: 'approved',
      });
    }
  }
  writeLocalSlotReservations(records);

  return {
    success: true,
    status: 'approved',
    source: serverHandled ? 'server' : 'local',
  };
}

/**
 * Studio Admin: Rejects/releases one reserved slot (or all reserved slots when recommendationId is null)
 * for a partner, returning them immediately to the availability pool.
 */
export async function adminReleasePartnerSlotReservation(
  partnerId: string,
  recommendationId: string | null,
  reason = 'curator_rejected',
  studioToken?: string
): Promise<SlotReservationActionResult> {
  let serverHandled = false;
  const authToken = studioToken?.trim() || (await ensureStudioSupabaseSession())?.access_token;

  if (isSupabaseConfigured() && authToken) {
    try {
      const url = getFunctionUrl('admin/slot-reservations/release');
      const anonKey = getAnonKey();
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': anonKey,
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          partner_id: partnerId,
          recommendation_id: recommendationId,
          reason,
          allow_approved: false,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        serverHandled = true;
      } else if (res.status !== 404 && !String(data?.message || '').includes('Could not find the function')) {
        return {
          success: false,
          error: data.error || `HTTP_${res.status}`,
          message: data.message || 'Could not release reserved slot on server.',
          source: 'server',
        };
      }
    } catch {
      // Sync local mirror below
    }
  }

  const records = readLocalSlotReservations().filter((r) => {
    if (r.partner_id.toLowerCase() !== partnerId.toLowerCase()) return true;
    if (r.status !== 'reserved') return true;
    if (recommendationId && r.recommendation_id !== recommendationId) return true;
    return false;
  });
  writeLocalSlotReservations(records);

  return {
    success: true,
    recommendation_id: recommendationId || undefined,
    status: 'released',
    source: serverHandled ? 'server' : 'local',
  };
}





