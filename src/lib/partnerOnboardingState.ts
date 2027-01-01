/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Universal Partner Onboarding State & Safeguard Helpers (Stage P1)
 *
 * Pure, framework-independent logic for:
 * - RC-9 non-RS country assignment containment (until Stage P2 backend lands)
 * - RC-8 authoritative save/submission 6-state classification (A–F)
 * - Account creation outcome classification (created / duplicate / unknown / rejected)
 * - Guided 4-step Partner Passport progress & missing-item readiness
 * - Post-login landing resolution & Community unlock remount continuity (RC-7)
 */

import {
  validateAndNormalizePassportTransportAndCoverage,
  type CanonicalRegionId,
  type ServiceCoverageScope,
  type TransportArrangement,
  type TransportCapacityCategory,
} from './partnerPassportConfig';
import type { CountryId } from '../config/countries';

export const PARTNER_ONBOARDING_TEMPLATE_ID = 'a0000000-0000-0000-0000-000000000099';
export const PARTNER_ASSISTANCE_EMAIL = 'office@idemo.group';

const UNIVERSAL_TEMPLATE_CODE_RE = /^IDEMO([-_\s]|$)/i;

/**
 * Identifies whether a partner session/profile belongs to a shared country onboarding
 * template row rather than an already-created personal partner account.
 */
export function isOnboardingTemplatePartner(
  partnerId?: string | null,
  publicCode?: string | null,
  isOnboardingTemplateFlag?: boolean | null
): boolean {
  if (isOnboardingTemplateFlag === true) return true;
  const cleanId = String(partnerId || '').trim().toLowerCase();
  const cleanCode = String(publicCode || '').trim().toUpperCase();
  return (
    cleanId === PARTNER_ONBOARDING_TEMPLATE_ID ||
    cleanCode === 'IDEMO' ||
    UNIVERSAL_TEMPLATE_CODE_RE.test(cleanCode)
  );
}

export interface FirstTimeRegistrationGuardResult {
  allowed: boolean;
  countryCode: string;
  reason?:
    | 'TEST_COUNTRY_BLOCKED'
    | 'AUTHORITATIVE_AVAILABILITY_REQUIRED'
    | 'COUNTRY_ONBOARDING_UNAVAILABLE';
  serverReasonCode?: string;
}

/**
 * Stage P2.3 authoritative first-time registration guard:
 * Never relies on hardcoded RS-only allowlists. Permanently blocks ZZ and missing/invalid
 * country codes, and authorizes registration strictly when the backend
 * GET /onboarding/availability endpoint explicitly reports available === true for
 * the selected country.
 */
export function evaluateFirstTimeRegistrationGuard(
  activeCountryIsoCode?: string | null,
  serverAvailability?: {
    country_code?: string | null;
    available: boolean;
    reason_code?: string | null;
  } | null
): FirstTimeRegistrationGuardResult {
  const code = String(activeCountryIsoCode || '').trim().toUpperCase();
  if (!code || !/^[A-Z]{2}$/.test(code) || code === 'ZZ') {
    return {
      allowed: false,
      countryCode: code || 'UNKNOWN',
      reason: 'TEST_COUNTRY_BLOCKED',
    };
  }

  if (!serverAvailability) {
    return {
      allowed: false,
      countryCode: code,
      reason: 'AUTHORITATIVE_AVAILABILITY_REQUIRED',
    };
  }

  const respCode = String(serverAvailability.country_code || code).trim().toUpperCase();
  if (respCode !== code || serverAvailability.available !== true) {
    return {
      allowed: false,
      countryCode: code,
      reason: 'COUNTRY_ONBOARDING_UNAVAILABLE',
      serverReasonCode: serverAvailability.reason_code || undefined,
    };
  }

  return {
    allowed: true,
    countryCode: code,
    serverReasonCode: serverAvailability.reason_code || 'AVAILABLE',
  };
}

/**
 * Derives the authoritative universal country onboarding template code (`IDEMO-<ISO2>`)
 * from any valid 2-letter non-test ISO country code (e.g. RS -> IDEMO-RS, ME -> IDEMO-ME,
 * HR -> IDEMO-HR, HU -> IDEMO-HU, ES -> IDEMO-ES, IT -> IDEMO-IT, GR -> IDEMO-GR, TR -> IDEMO-TR).
 * Returns empty string for invalid codes or synthetic test country `ZZ`.
 */
export function deriveCountryOnboardingTemplateCode(
  activeCountryIsoCode?: string | null
): string {
  const code = String(activeCountryIsoCode || '').trim().toUpperCase();
  if (!code || !/^[A-Z]{2}$/.test(code) || code === 'ZZ') {
    return '';
  }
  return `IDEMO-${code}`;
}

/**
 * Normalizes a 4-digit activation/partner PIN input safely across desktop and iOS Safari
 * (strips non-digits, spaces, and autofill artifacts; caps at 4 digits).
 */
export function normalizeActivationPinInput(rawValue?: string | null): string {
  return String(rawValue || '').replace(/\D/g, '').slice(0, 4);
}

export type OnboardingStep1BlockedReason =
  | 'SUBMITTING'
  | 'LOADING_AVAILABILITY'
  | 'COUNTRY_UNAVAILABLE'
  | 'MISSING_ACTIVATION_CODE'
  | 'INCOMPLETE_PIN';

export interface OnboardingStep1ReadinessResult {
  canSubmit: boolean;
  resolvedCode: string;
  normalizedPin: string;
  enteredPinDigits: number;
  blockedReason: OnboardingStep1BlockedReason | null;
}

/**
 * Single authoritative Step 1 activation readiness check shared across all countries:
 * Enables Continue strictly when:
 *   1. No submission is currently in flight,
 *   2. Country onboarding availability is confirmed ready & available for the active country,
 *   3. A valid country-derived template code (`IDEMO-<ISO2>`) is populated, and
 *   4. Exactly 4 numeric PIN digits have been entered (server remains sole verifier of the PIN).
 */
export function evaluateOnboardingStep1Readiness(params: {
  activeCountryIsoCode?: string | null;
  pinInput?: string | null;
  availabilityStatus: 'loading' | 'ready' | 'unavailable';
  availabilityCountryCode?: string | null;
  available?: boolean;
  loading?: boolean;
}): OnboardingStep1ReadinessResult {
  const resolvedCode = deriveCountryOnboardingTemplateCode(params.activeCountryIsoCode);
  const normalizedPin = normalizeActivationPinInput(params.pinInput);
  const enteredPinDigits = normalizedPin.length;

  if (params.loading) {
    return {
      canSubmit: false,
      resolvedCode,
      normalizedPin,
      enteredPinDigits,
      blockedReason: 'SUBMITTING',
    };
  }

  if (params.availabilityStatus === 'loading') {
    return {
      canSubmit: false,
      resolvedCode,
      normalizedPin,
      enteredPinDigits,
      blockedReason: 'LOADING_AVAILABILITY',
    };
  }

  const serverAvailability =
    params.availabilityStatus === 'ready'
      ? {
          available: params.available === true,
          country_code: params.availabilityCountryCode ?? params.activeCountryIsoCode ?? undefined,
        }
      : null;
  const guard = evaluateFirstTimeRegistrationGuard(params.activeCountryIsoCode, serverAvailability);
  if (!guard.allowed) {
    return {
      canSubmit: false,
      resolvedCode,
      normalizedPin,
      enteredPinDigits,
      blockedReason: 'COUNTRY_UNAVAILABLE',
    };
  }

  if (!resolvedCode) {
    return {
      canSubmit: false,
      resolvedCode,
      normalizedPin,
      enteredPinDigits,
      blockedReason: 'MISSING_ACTIVATION_CODE',
    };
  }

  if (!/^[0-9]{4}$/.test(normalizedPin)) {
    return {
      canSubmit: false,
      resolvedCode,
      normalizedPin,
      enteredPinDigits,
      blockedReason: 'INCOMPLETE_PIN',
    };
  }

  return {
    canSubmit: true,
    resolvedCode,
    normalizedPin,
    enteredPinDigits,
    blockedReason: null,
  };
}

export interface MustChangePinGuardInput {
  activeCountryIsoCode?: string | null;
  partnerId?: string | null;
  partnerPublicCode?: string | null;
  partnerServerCountryCode?: string | null;
  isOnboardingTemplateFlag?: boolean | null;
}

export interface MustChangePinGuardResult {
  allowed: boolean;
  isTemplate: boolean;
  reason?: 'TEMPLATE_REQUIRES_DEDICATED_ONBOARDING' | 'COUNTRY_MISMATCH' | 'TEST_COUNTRY_BLOCKED';
}

/**
 * Enforces P2.3 mandatory-PIN-change confinement:
 * - Shared country onboarding templates NEVER use /change-pin; they MUST go through
 *   the dedicated /onboarding/login -> /onboarding/complete flow.
 * - Existing individual partners with an admin temporary PIN reset (`must_change_pin = true`)
 *   are permitted to update their PIN on /change-pin for any non-ZZ country, provided
 *   their server country does not conflict with the active destination.
 */
export function evaluateMustChangePinGuard(
  input: MustChangePinGuardInput
): MustChangePinGuardResult {
  const activeCode = String(input.activeCountryIsoCode || '').trim().toUpperCase();
  const isTemplate = isOnboardingTemplatePartner(
    input.partnerId,
    input.partnerPublicCode,
    input.isOnboardingTemplateFlag
  );

  if (!activeCode || !/^[A-Z]{2}$/.test(activeCode) || activeCode === 'ZZ') {
    return {
      allowed: false,
      isTemplate,
      reason: 'TEST_COUNTRY_BLOCKED',
    };
  }

  if (isTemplate) {
    return {
      allowed: false,
      isTemplate: true,
      reason: 'TEMPLATE_REQUIRES_DEDICATED_ONBOARDING',
    };
  }

  const serverCode = String(input.partnerServerCountryCode || '').trim().toUpperCase();
  if (serverCode && serverCode !== activeCode) {
    return {
      allowed: false,
      isTemplate: false,
      reason: 'COUNTRY_MISMATCH',
    };
  }

  return {
    allowed: true,
    isTemplate: false,
  };
}

export type AccountCreationOutcomeKind =
  | 'created'
  | 'duplicate_code'
  | 'outcome_unknown'
  | 'rejected';

export interface AccountCreationOutcome {
  kind: AccountCreationOutcomeKind;
  errorMessage?: string;
}

/**
 * Classifies `changePartnerPin` result so unknown network outcomes are never
 * blindly retried as duplicate account creation attempts.
 */
export function classifyAccountCreationOutcome(res: {
  success?: boolean;
  status?: string;
  error?: string;
  message?: string;
}): AccountCreationOutcome {
  if (res.success) {
    return { kind: 'created' };
  }
  const combined = `${res.status || ''} ${res.error || ''} ${res.message || ''}`.toLowerCase();
  if (
    combined.includes('network_failure') ||
    combined.includes('failed to fetch') ||
    combined.includes('timeout') ||
    combined.includes('aborted') ||
    combined.includes('load failed')
  ) {
    return {
      kind: 'outcome_unknown',
      errorMessage: res.error || res.message,
    };
  }
  if (
    combined.includes('duplicate') ||
    combined.includes('already exists') ||
    combined.includes('already taken') ||
    combined.includes('već postoji') ||
    combined.includes('zauzet') ||
    combined.includes('partner_code_taken') ||
    combined.includes('unique')
  ) {
    return {
      kind: 'duplicate_code',
      errorMessage: res.error || res.message,
    };
  }
  return {
    kind: 'rejected',
    errorMessage: res.error || res.message,
  };
}

/**
 * Six explicit authoritative save/submission states required by Stage P1 Section 8:
 * A. draft_saved_remote       — Server confirmed draft save
 * B. draft_saved_local_only   — Saved locally only (NEVER presented as submitted)
 * C. submission_confirmed     — Authoritative server confirmed submission
 * D. submission_rejected      — Server explicitly rejected submission
 * E. submission_outcome_unknown — Network/timeout interruption after request sent
 * F. backend_unavailable      — Backend unavailable before submission could be sent
 */
export type AuthoritativeSaveSubmitState =
  | 'draft_saved_remote'
  | 'draft_saved_local_only'
  | 'submission_confirmed'
  | 'submission_rejected'
  | 'submission_outcome_unknown'
  | 'backend_unavailable';

export function classifyDraftSaveOutcome(res: {
  success?: boolean;
  status?: string;
  error?: string;
}): 'draft_saved_remote' | 'draft_saved_local_only' | 'draft_rejected' {
  if (res.success) {
    return 'draft_saved_remote';
  }
  const err = String(res.error || '').toUpperCase();
  if (
    res.status === 'local_only' &&
    (err.includes('BACKEND_UNAVAILABLE') || err.includes('NETWORK_FAILURE'))
  ) {
    return 'draft_saved_local_only';
  }
  return 'draft_rejected';
}

export function classifySubmissionOutcome(
  draftRes: { success?: boolean; status?: string; error?: string },
  submitRes?: { success?: boolean; status?: string; error?: string } | null
): AuthoritativeSaveSubmitState {
  const draftErr = String(draftRes.error || '').toUpperCase();
  const submitErr = String(submitRes?.error || '').toUpperCase();

  if (draftErr.includes('BACKEND_UNAVAILABLE') || submitErr.includes('BACKEND_UNAVAILABLE')) {
    return 'backend_unavailable';
  }

  if (draftRes.success && submitRes?.success) {
    return 'submission_confirmed';
  }

  // If draft succeeded and submit was sent, a network/timeout error means the server
  // MAY have committed the submission — outcome is UNKNOWN until reconciled.
  if (
    draftRes.success &&
    submitRes &&
    !submitRes.success &&
    (submitErr.includes('NETWORK_FAILURE') ||
      submitErr.includes('TIMEOUT') ||
      submitErr.includes('FAILED TO FETCH') ||
      submitErr.includes('ABORTED'))
  ) {
    return 'submission_outcome_unknown';
  }

  if (!draftRes.success && draftErr.includes('NETWORK_FAILURE')) {
    return 'submission_outcome_unknown';
  }

  return 'submission_rejected';
}

export type GuidedPassportStepId =
  | 'step_1_basic_contact'
  | 'step_2_services_area'
  | 'step_3_intro_photo'
  | 'step_4_review_submit';

export type PassportMissingFieldKey =
  | 'contact_phone_or_email'
  | 'languages'
  | 'transport_capacity'
  | 'service_area_regions'
  | 'base_region'
  | 'intro_or_photo'
  | 'intro_word_limit';

export interface GuidedPassportStepStatus {
  id: GuidedPassportStepId;
  stepNumber: 1 | 2 | 3 | 4;
  complete: boolean;
  missingKeys: PassportMissingFieldKey[];
}

export interface PassportReadinessInput {
  selectedCountryId?: CountryId;
  partnerType: 'Individual' | 'Organisation';
  phone: string;
  email: string;
  guideLicence: string;
  pib: string;
  languages: string[];
  canonicalRegion: string;
  transportArrangement: TransportArrangement | null;
  transportCapacities: TransportCapacityCategory[] | null;
  legacyTransportCapacity: string;
  serviceCoverageScope: ServiceCoverageScope | null;
  serviceCoverageRegions: CanonicalRegionId[] | null;
  introText: string;
  hasPhoto: boolean;
  reviewStatus: string;
}

export interface PassportReadinessSummary {
  steps: readonly GuidedPassportStepStatus[];
  completedCoreSteps: number;
  totalSteps: 4;
  missingKeys: readonly PassportMissingFieldKey[];
  blockingSubmissionKeys: readonly PassportMissingFieldKey[];
  canSubmit: boolean;
  isSubmittedOrApproved: boolean;
  firstIncompleteTargetSection: 'contact_licence' | 'transport_languages' | 'service_area' | 'intro_photo' | 'overview';
}

export function countIntroWords(text: string): number {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/**
 * Evaluates guided 4-step Partner Passport completion while strictly preserving
 * every existing validation rule and introducing ZERO new mandatory requirements.
 *
 * Existing server-side submit contract (`submit_partner_profile_secure`):
 * requires `intro_draft IS NOT NULL OR draft_photo_path IS NOT NULL`.
 * Existing client-side submit guard:
 * validates transport capacities (if transport offered) and service coverage regions
 * (if regional coverage selected) and intro word limit (<= 200 words).
 */
export function evaluatePassportReadiness(
  input: PassportReadinessInput
): PassportReadinessSummary {
  const step1Missing: PassportMissingFieldKey[] = [];
  const hasContact = Boolean(input.phone.trim() || input.email.trim());
  if (!hasContact) {
    step1Missing.push('contact_phone_or_email');
  }

  const step2Missing: PassportMissingFieldKey[] = [];
  const blockingKeys: PassportMissingFieldKey[] = [];

  if (!Array.isArray(input.languages) || input.languages.length === 0) {
    step2Missing.push('languages');
  }

  const transportCheck = validateAndNormalizePassportTransportAndCoverage(
    {
      canonicalRegion: input.canonicalRegion,
      transportArrangement: input.transportArrangement,
      transportCapacities: input.transportCapacities,
      legacyTransportCapacity: input.legacyTransportCapacity,
      serviceCoverageScope: input.serviceCoverageScope,
      serviceCoverageRegions: input.serviceCoverageRegions,
    },
    input.selectedCountryId
  );

  if (!transportCheck.valid && transportCheck.errorCode === 'TRANSPORT_CAPACITY_REQUIRED') {
    step2Missing.push('transport_capacity');
    blockingKeys.push('transport_capacity');
  }
  if (!transportCheck.valid && transportCheck.errorCode === 'SERVICE_COVERAGE_REGIONS_REQUIRED') {
    step2Missing.push('service_area_regions');
    blockingKeys.push('service_area_regions');
  }
  if (!input.canonicalRegion.trim()) {
    step2Missing.push('base_region');
  }

  const step3Missing: PassportMissingFieldKey[] = [];
  const introWords = countIntroWords(input.introText);
  const hasIntro = input.introText.trim().length > 0;
  if (!hasIntro && !input.hasPhoto) {
    step3Missing.push('intro_or_photo');
    blockingKeys.push('intro_or_photo');
  }
  if (introWords > 200) {
    step3Missing.push('intro_word_limit');
    blockingKeys.push('intro_word_limit');
  }

  const step1Complete = step1Missing.length === 0;
  const step2Complete = step2Missing.length === 0;
  const step3Complete = step3Missing.length === 0;
  const isSubmittedOrApproved =
    input.reviewStatus === 'pending_review' || input.reviewStatus === 'approved';
  const step4Complete = isSubmittedOrApproved;

  const steps: GuidedPassportStepStatus[] = [
    { id: 'step_1_basic_contact', stepNumber: 1, complete: step1Complete, missingKeys: step1Missing },
    { id: 'step_2_services_area', stepNumber: 2, complete: step2Complete, missingKeys: step2Missing },
    { id: 'step_3_intro_photo', stepNumber: 3, complete: step3Complete, missingKeys: step3Missing },
    { id: 'step_4_review_submit', stepNumber: 4, complete: step4Complete, missingKeys: blockingKeys },
  ];

  const completedCoreSteps = steps.filter((s) => s.complete).length;
  const missingKeys = Array.from(new Set([...step1Missing, ...step2Missing, ...step3Missing]));
  const canSubmit = blockingKeys.length === 0;

  let firstIncompleteTargetSection: PassportReadinessSummary['firstIncompleteTargetSection'] = 'overview';
  if (!step1Complete) {
    firstIncompleteTargetSection = 'contact_licence';
  } else if (!step2Complete) {
    if (step2Missing.includes('languages') || step2Missing.includes('transport_capacity')) {
      firstIncompleteTargetSection = 'transport_languages';
    } else {
      firstIncompleteTargetSection = 'service_area';
    }
  } else if (!step3Complete) {
    firstIncompleteTargetSection = 'intro_photo';
  } else {
    firstIncompleteTargetSection = 'overview';
  }

  return {
    steps,
    completedCoreSteps,
    totalSteps: 4,
    missingKeys,
    blockingSubmissionKeys: blockingKeys,
    canSubmit,
    isSubmittedOrApproved,
    firstIncompleteTargetSection,
  };
}

/**
 * Resolves the initial Partner workspace tab after authenticated login.
 * - Newly created accounts ALWAYS land directly on their Partner Passport (`profile`).
 * - Existing approved or pending-review partners land on `opportunities` (preserving
 *   the established Atelier workspace & inquiry experience).
 * - Returning draft/changes_requested partners preserve Atelier with a prominent
 *   `Complete Partner Passport` banner unless explicitly launched from new account creation.
 */
export function resolvePostLoginWorkspaceTab(params: {
  isNewlyCreatedAccount?: boolean;
  reviewStatus?: string | null;
}): 'opportunities' | 'profile' {
  if (params.isNewlyCreatedAccount) {
    return 'profile';
  }
  return 'opportunities';
}

/**
 * Determines whether the per-country Community Invitation Gate should stay unlocked
 * when `PartnersScreen` remounts or refreshes while no authenticated partner session
 * is present (fixes RC-7 without ever granting authenticated partner authority).
 */
export function shouldRestoreCommunityUnlockState(params: {
  storedFlag: string | null;
  hasActiveSession: boolean;
}): boolean {
  if (params.hasActiveSession) return true;
  return params.storedFlag === 'true';
}

// ============================================================================
// STAGE P2.4 — STRICTLY SEPARATED ONBOARDING CREDENTIAL & NON-SECRET STATE
//
// SECURITY CLASSIFICATION:
// - `templateSessionToken` is a SENSITIVE AUTHENTICATION CREDENTIAL.
//   It is held STRICTLY IN MEMORY ONLY (`inMemoryTemplateSession`) and is
//   NEVER persisted to sessionStorage, localStorage, cookies, or URLs.
// - `PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY` in sessionStorage holds ONLY
//   non-secret recovery metadata (countryCode, idempotencyKey, chosenPartnerCode,
//   templatePublicCode, status, lastErrorCode, createdPartnerId, createdPublicCode,
//   updatedAt) with a strict 15-minute maximum TTL.
// - ZERO plaintext PINs, template PINs, or session tokens EVER touch browser storage.
// ============================================================================

export const PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY = 'idemo_partner_onboarding_attempt_v2';
export const PARTNER_ONBOARDING_ATTEMPT_TTL_MS = 15 * 60 * 1000;

export type PartnerOnboardingAttemptStatus =
  | 'idle'
  | 'template_authenticated'
  | 'submitting'
  | 'outcome_unknown'
  | 'created_login_pending';

/**
 * Non-secret onboarding attempt recovery metadata persisted in sessionStorage.
 * NEVER contains `templateSessionToken` or any PIN/credential fields.
 */
export interface PartnerOnboardingAttemptState {
  countryCode: string;
  idempotencyKey: string;
  chosenPartnerCode: string;
  templatePublicCode?: string;
  templateExpiresAt?: string;
  status: PartnerOnboardingAttemptStatus;
  lastErrorCode?: string;
  createdPartnerId?: string;
  createdPublicCode?: string;
  updatedAt: string;
}

/**
 * Sensitive in-memory-only template authentication session.
 * Cleared deterministically on completion, login, cancel, country switch,
 * logout, network lock, expiry, revocation, unmount, and page hide/close.
 */
export interface InMemoryOnboardingTemplateSession {
  countryCode: string;
  sessionToken: string;
  templatePublicCode?: string;
  expiresAt?: string;
  storedAtMs: number;
}

let inMemoryTemplateSession: InMemoryOnboardingTemplateSession | null = null;

export function setInMemoryOnboardingTemplateSession(params: {
  countryCode: string;
  sessionToken: string;
  templatePublicCode?: string;
  expiresAt?: string;
}): void {
  const cleanCc = String(params.countryCode || '').trim().toUpperCase();
  const cleanToken = String(params.sessionToken || '').trim();
  if (!cleanCc || cleanCc === 'ZZ' || !/^[A-Z]{2}$/.test(cleanCc) || !cleanToken) {
    inMemoryTemplateSession = null;
    return;
  }
  inMemoryTemplateSession = {
    countryCode: cleanCc,
    sessionToken: cleanToken,
    templatePublicCode: params.templatePublicCode
      ? String(params.templatePublicCode).trim().toUpperCase()
      : undefined,
    expiresAt: params.expiresAt,
    storedAtMs: Date.now(),
  };
}

export function getInMemoryOnboardingTemplateSession(
  expectedCountryCode: string
): InMemoryOnboardingTemplateSession | null {
  if (!inMemoryTemplateSession) return null;
  const cleanCc = String(expectedCountryCode || '').trim().toUpperCase();
  if (!cleanCc || cleanCc === 'ZZ' || inMemoryTemplateSession.countryCode !== cleanCc) {
    return null;
  }
  const nowMs = Date.now();
  if (nowMs - inMemoryTemplateSession.storedAtMs > PARTNER_ONBOARDING_ATTEMPT_TTL_MS) {
    inMemoryTemplateSession = null;
    return null;
  }
  if (inMemoryTemplateSession.expiresAt) {
    const expMs = Date.parse(inMemoryTemplateSession.expiresAt);
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      inMemoryTemplateSession = null;
      return null;
    }
  }
  return inMemoryTemplateSession;
}

export function clearInMemoryOnboardingTemplateSession(): void {
  inMemoryTemplateSession = null;
}

export function generateOnboardingIdempotencyKey(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  // Cryptographic RFC4122 v4 fallback using getRandomValues
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return '00000000-0000-4000-8000-' + String(Date.now()).padStart(12, '0').slice(-12);
}

function getSessionStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
    if (typeof globalThis !== 'undefined' && (globalThis as any).sessionStorage) {
      return (globalThis as any).sessionStorage as Storage;
    }
  } catch {
    return null;
  }
  return null;
}

const VALID_ATTEMPT_STATUSES = new Set<PartnerOnboardingAttemptStatus>([
  'idle',
  'template_authenticated',
  'submitting',
  'outcome_unknown',
  'created_login_pending',
]);

export function readOnboardingAttemptState(
  expectedCountryCode: string
): PartnerOnboardingAttemptState | null {
  const cleanCc = String(expectedCountryCode || '').trim().toUpperCase();
  if (!cleanCc || !/^[A-Z]{2}$/.test(cleanCc) || cleanCc === 'ZZ') return null;
  const store = getSessionStorageSafe();
  if (!store) return null;
  try {
    const raw = store.getItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      store.removeItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY);
      return null;
    }

    const storedCc = String(parsed.countryCode || '').trim().toUpperCase();
    if (!storedCc || storedCc === 'ZZ' || !/^[A-Z]{2}$/.test(storedCc)) {
      store.removeItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY);
      return null;
    }
    if (storedCc !== cleanCc) return null;

    if (typeof parsed.idempotencyKey !== 'string' || !parsed.idempotencyKey.trim()) {
      store.removeItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY);
      return null;
    }

    const updatedAtIso = typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '';
    const updatedMs = updatedAtIso ? Date.parse(updatedAtIso) : NaN;
    if (!Number.isFinite(updatedMs) || Date.now() - updatedMs > PARTNER_ONBOARDING_ATTEMPT_TTL_MS) {
      store.removeItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY);
      return null;
    }

    const rawStatus = String(parsed.status || 'idle') as PartnerOnboardingAttemptStatus;
    const safeStatus: PartnerOnboardingAttemptStatus = VALID_ATTEMPT_STATUSES.has(rawStatus)
      ? rawStatus
      : 'idle';

    const expStr = typeof parsed.templateExpiresAt === 'string' ? parsed.templateExpiresAt : undefined;
    const isTemplateExpired = Boolean(
      expStr && (!Number.isFinite(Date.parse(expStr)) || Date.parse(expStr) <= Date.now())
    );
    const keepForRecovery = safeStatus === 'outcome_unknown' || safeStatus === 'created_login_pending';

    if (isTemplateExpired && !keepForRecovery) {
      store.removeItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY);
      return null;
    }

    // Strictly non-secret allowlist (never reads or exposes templateSessionToken or PINs)
    const cleanRecord: PartnerOnboardingAttemptState = {
      countryCode: storedCc,
      idempotencyKey: parsed.idempotencyKey.trim(),
      chosenPartnerCode: typeof parsed.chosenPartnerCode === 'string' ? parsed.chosenPartnerCode.trim() : '',
      templatePublicCode:
        typeof parsed.templatePublicCode === 'string' && parsed.templatePublicCode.trim()
          ? parsed.templatePublicCode.trim().toUpperCase()
          : undefined,
      templateExpiresAt: isTemplateExpired ? undefined : expStr,
      status: safeStatus,
      lastErrorCode: typeof parsed.lastErrorCode === 'string' ? parsed.lastErrorCode : undefined,
      createdPartnerId: typeof parsed.createdPartnerId === 'string' ? parsed.createdPartnerId : undefined,
      createdPublicCode: typeof parsed.createdPublicCode === 'string' ? parsed.createdPublicCode : undefined,
      updatedAt: updatedAtIso,
    };

    // Legacy hygiene: if an older session ever wrote a sensitive token key, immediately scrub it from storage
    if ('templateSessionToken' in parsed || 'sessionToken' in parsed || 'pin' in parsed) {
      store.setItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY, JSON.stringify(cleanRecord));
    }

    return cleanRecord;
  } catch {
    try {
      store.removeItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

export function saveOnboardingAttemptState(state: PartnerOnboardingAttemptState): void {
  const store = getSessionStorageSafe();
  if (!store) return;
  const cleanCc = String(state.countryCode || '').trim().toUpperCase();
  const cleanIdem = String(state.idempotencyKey || '').trim();
  if (!cleanCc || cleanCc === 'ZZ' || !/^[A-Z]{2}$/.test(cleanCc) || !cleanIdem) {
    return;
  }
  try {
    // Allowlist strictly non-secret fields; NEVER write session tokens, plaintext PINs, or template PINs
    const safePayload: PartnerOnboardingAttemptState = {
      countryCode: cleanCc,
      idempotencyKey: cleanIdem,
      chosenPartnerCode: String(state.chosenPartnerCode || '').trim(),
      templatePublicCode: state.templatePublicCode ? String(state.templatePublicCode).trim().toUpperCase() : undefined,
      templateExpiresAt: state.templateExpiresAt,
      status: VALID_ATTEMPT_STATUSES.has(state.status) ? state.status : 'idle',
      lastErrorCode: state.lastErrorCode,
      createdPartnerId: state.createdPartnerId,
      createdPublicCode: state.createdPublicCode,
      updatedAt: state.updatedAt || new Date().toISOString(),
    };
    store.setItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY, JSON.stringify(safePayload));
  } catch {
    // Fail safely when sessionStorage is unavailable
  }
}

export function clearOnboardingAttemptState(): void {
  clearInMemoryOnboardingTemplateSession();
  const store = getSessionStorageSafe();
  if (!store) return;
  try {
    store.removeItem(PARTNER_ONBOARDING_ATTEMPT_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

/**
 * Returns the authoritative idempotencyKey for a Step-2 onboarding submission:
 * - Preserves the existing attempt's idempotencyKey across retries, unknown outcomes,
 *   and page refreshes for the same country (and when chosenPartnerCode matches or
 *   when status is outcome_unknown).
 * - Only issues a fresh UUID when starting a brand-new attempt or when explicitly forced.
 */
export function resolveStableOnboardingIdempotencyKey(params: {
  existingState: PartnerOnboardingAttemptState | null;
  countryCode: string;
  chosenPartnerCode: string;
  forceNew?: boolean;
}): string {
  const cleanCc = String(params.countryCode || '').trim().toUpperCase();
  const cleanCode = String(params.chosenPartnerCode || '').trim().toUpperCase();
  if (
    !params.forceNew &&
    params.existingState &&
    params.existingState.countryCode === cleanCc &&
    params.existingState.idempotencyKey
  ) {
    const prevCode = String(params.existingState.chosenPartnerCode || '').trim().toUpperCase();
    if (!prevCode || prevCode === cleanCode || params.existingState.status === 'outcome_unknown') {
      return params.existingState.idempotencyKey;
    }
  }
  return generateOnboardingIdempotencyKey();
}

export type OnboardingCompleteRecoveryKind =
  | 'created'
  | 'outcome_unknown'
  | 'duplicate_code'
  | 'payload_conflict'
  | 'pin_mismatch_replay'
  | 'credential_changed_use_login'
  | 'session_expired_or_revoked'
  | 'country_disabled'
  | 'rate_limited'
  | 'rejected';

export interface OnboardingCompleteRecoveryDecision {
  kind: OnboardingCompleteRecoveryKind;
  preserveIdempotencyKey: boolean;
  suggestReturningLogin: boolean;
  requireFreshTemplateLogin: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export function classifyOnboardingCompleteOutcome(res: {
  success?: boolean;
  outcomeUnknown?: boolean;
  httpStatus?: number;
  errorCode?: string;
  error?: string;
}): OnboardingCompleteRecoveryDecision {
  if (res.success) {
    return {
      kind: 'created',
      preserveIdempotencyKey: false,
      suggestReturningLogin: false,
      requireFreshTemplateLogin: false,
    };
  }

  const code = String(res.errorCode || '').trim().toUpperCase();
  const msg = String(res.error || '');

  if (
    res.outcomeUnknown === true ||
    res.httpStatus === 503 ||
    code === 'ONBOARDING_OUTCOME_UNKNOWN' ||
    code === 'NETWORK_FAILURE' ||
    /network_failure|failed to fetch|timeout|aborted/i.test(msg)
  ) {
    return {
      kind: 'outcome_unknown',
      preserveIdempotencyKey: true,
      suggestReturningLogin: true,
      requireFreshTemplateLogin: false,
      errorCode: code || 'ONBOARDING_OUTCOME_UNKNOWN',
      errorMessage: msg,
    };
  }

  if (code === 'RATE_LIMITED' || res.httpStatus === 429) {
    return {
      kind: 'rate_limited',
      preserveIdempotencyKey: true,
      suggestReturningLogin: false,
      requireFreshTemplateLogin: false,
      errorCode: 'RATE_LIMITED',
      errorMessage: msg,
    };
  }

  if (code === 'ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN') {
    return {
      kind: 'credential_changed_use_login',
      preserveIdempotencyKey: false,
      suggestReturningLogin: true,
      requireFreshTemplateLogin: false,
      errorCode: code,
      errorMessage: msg,
    };
  }

  if (code === 'IDEMPOTENCY_PIN_MISMATCH') {
    return {
      kind: 'pin_mismatch_replay',
      preserveIdempotencyKey: true,
      suggestReturningLogin: true,
      requireFreshTemplateLogin: false,
      errorCode: code,
      errorMessage: msg,
    };
  }

  if (code === 'IDEMPOTENCY_PAYLOAD_CONFLICT') {
    return {
      kind: 'payload_conflict',
      preserveIdempotencyKey: false,
      suggestReturningLogin: true,
      requireFreshTemplateLogin: false,
      errorCode: code,
      errorMessage: msg,
    };
  }

  if (code === 'CODE_ALREADY_EXISTS') {
    return {
      kind: 'duplicate_code',
      preserveIdempotencyKey: false,
      suggestReturningLogin: true,
      requireFreshTemplateLogin: false,
      errorCode: code,
      errorMessage: msg,
    };
  }

  if (
    code === 'MISSING_SESSION' ||
    code === 'ONBOARDING_SESSION_INVALID' ||
    code === 'SESSION_EXPIRED' ||
    code === 'CREDENTIALS_CHANGED' ||
    code === 'ONBOARDING_SESSION_REVOKED' ||
    res.httpStatus === 401
  ) {
    return {
      kind: 'session_expired_or_revoked',
      preserveIdempotencyKey: false,
      suggestReturningLogin: true,
      requireFreshTemplateLogin: true,
      errorCode: code || 'SESSION_EXPIRED',
      errorMessage: msg,
    };
  }

  if (
    code === 'COUNTRY_ONBOARDING_DISABLED' ||
    code === 'COUNTRY_NOT_ELIGIBLE' ||
    code === 'TEST_COUNTRY_BLOCKED' ||
    code === 'COUNTRY_MISMATCH' ||
    code === 'IDEMPOTENCY_COUNTRY_MISMATCH' ||
    code === 'TEMPLATE_COUNTRY_MISMATCH'
  ) {
    return {
      kind: 'country_disabled',
      preserveIdempotencyKey: false,
      suggestReturningLogin: false,
      requireFreshTemplateLogin: true,
      errorCode: code,
      errorMessage: msg,
    };
  }

  return {
    kind: 'rejected',
    preserveIdempotencyKey: true,
    suggestReturningLogin: false,
    requireFreshTemplateLogin: false,
    errorCode: code || 'REJECTED',
    errorMessage: msg,
  };
}

/**
 * Identifies expected commercial-ineligibility responses returned by GET /opportunities
 * for active, newly registered partners whose Studio verification or concierge routing
 * has not yet been enabled (never shown as a technical application failure).
 */
export function isExpectedPendingVerificationOpportunitiesError(
  errorCode?: string | null,
  errorMessage?: string | null
): boolean {
  const code = String(errorCode || '').trim().toUpperCase();
  const msg = String(errorMessage || '').toUpperCase();
  return (
    code === 'STUDIO_VERIFICATION_REQUIRED' ||
    code === 'NOT_ROUTING_ELIGIBLE' ||
    msg.includes('STUDIO_VERIFICATION_REQUIRED') ||
    msg.includes('NOT_ROUTING_ELIGIBLE')
  );
}
