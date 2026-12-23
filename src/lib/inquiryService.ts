/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { InquiryRecordV2, Recommendation, VisitorStatusResult, VisitorProposalResult, VisitorActionResult } from '../types';
import { saveInquiryRecordV2, saveVisitorCredential, getVisitorCredential, removeVisitorCredential, getAllInquiriesV2, getAuthenticatedVisitorInquiriesPayload, markProposalAsSeen } from './inquiryStorage';
import {
  bootstrapTaxonomy,
  getTaxonomyCache,
  resolveLanguageIdForServiceLanguage,
  resolveServiceAreaIdForCountry,
  resolveStandaloneCountryServiceAreaId,
} from './taxonomyStore';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { safeStorage } from './safeStorage';
import { ensureEnglishSync } from './inquiryTranslation';
import { refreshPartnerOpportunitiesBackground, unmarkPartnerInquiriesAsSeen } from './partnerBadgeStorage';
import { partnerSessionStorage } from './partnerSessionStorage';
import { type CountryId, getPersistedCountryId } from '../config/countries';
import { getDestinationTodayIso } from './plannerDates';
import { inferCountryFromInquiry } from './destinationIsolation';
import {
  hasAlternativeLanguageChoice,
  UNAVAILABLE_SEEN_SIGNATURE,
} from './conciergeUnavailabilityCopy';

const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
const getEnvVar = (key: string): string => {
  if (metaEnv[key]) return metaEnv[key];
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key] as string;
  }
  return '';
};

export interface SubmitInquiryParams {
  recommendation?: Recommendation;
  madeInSerbiaOfferId?: string;
  partnerPrivilegeId?: string;
  countryCode?: string;
  partySize?: number;
  clientRequestId?: string;
  inquiryTitle?: string;
  visitorName: string;
  email?: string;
  phoneNumber?: string;
  visitorNotes: string;
  preferredDate: string; // YYYY-MM-DD
  preferredTime: string; // HH:MM or free text time
  /** Stage 1B: Visitor-requested tour/guide service language (label or ISO code, decoupled from app UI language). */
  preferredServiceLanguage?: string;
  /** Optional explicit canonical public.languages UUID when visitor selects an offered verified alternative. */
  preferredLanguageId?: string;
}

export interface AvailableServiceLanguageOption {
  id: string;
  code: string;
  name: string;
}

export interface SubmitInquiryResult {
  success: boolean;
  referenceCode?: string;
  inquiryId?: string;
  isDuplicate?: boolean;
  candidatesCount?: number;
  serverStatus?: string;
  routingReason?: string;
  requestedLanguageCode?: string | null;
  requestedLanguageName?: string | null;
  availableServiceLanguages?: AvailableServiceLanguageOption[];
  error?: string;
}

export async function submitInquiry(params: SubmitInquiryParams): Promise<SubmitInquiryResult> {
  const {
    recommendation,
    madeInSerbiaOfferId,
    partnerPrivilegeId,
    countryCode: providedCountryCode,
    partySize,
    clientRequestId: providedClientRequestId,
    inquiryTitle,
    visitorName,
    email,
    phoneNumber,
    visitorNotes,
    preferredDate,
    preferredTime,
    preferredServiceLanguage,
    preferredLanguageId,
  } = params;

  const isMadeInSerbia = Boolean(madeInSerbiaOfferId && madeInSerbiaOfferId.trim().length > 0);
  const isPartnerPrivilege = Boolean(partnerPrivilegeId && partnerPrivilegeId.trim().length > 0);

  // 1. Ensure recommendation has backend dbId for tour inquiries (optional for Made-in-Country tastings & standalone associate Private Openings)
  if (!isMadeInSerbia && !isPartnerPrivilege && !recommendation?.dbId) {
    return {
      success: false,
      error: 'NO_DB_ID: Online Concierge arrangements require a live database recommendation.',
    };
  }

  // 2. Ensure taxonomy is bootstrapped
  let taxonomy = getTaxonomyCache();
  if (!taxonomy.isLoaded) {
    taxonomy = await bootstrapTaxonomy();
  }

  if (!taxonomy.isLoaded || !taxonomy.defaultLanguageId || !taxonomy.defaultServiceAreaId) {
    return {
      success: false,
      error: taxonomy.loadError || 'TAXONOMY_UNAVAILABLE: Required taxonomy resolution failed.',
    };
  }

  // 3. Prepare stable client_request_id (preserves caller idempotency key for double-tap protection)
  const clientRequestId =
    providedClientRequestId && providedClientRequestId.trim().length > 0
      ? providedClientRequestId.trim()
      : crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
  const localQueueId = `local_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  const effectiveRecId =
    recommendation?.id ||
    (isPartnerPrivilege
      ? `priv_${partnerPrivilegeId}`
      : isMadeInSerbia
        ? `mis_${madeInSerbiaOfferId}`
        : 'unknown');
  const effectiveTitle =
    inquiryTitle ||
    recommendation?.title ||
    (isPartnerPrivilege ? 'Private Opening Request' : 'Made in Serbia Tasting');
  const inferredCountryId: CountryId = recommendation
    ? inferCountryFromInquiry({
        country_code: providedCountryCode || (recommendation as any)?.countryCode || (recommendation as any)?.country_code,
        country_id: (recommendation as any)?.countryId || (recommendation as any)?.country_id,
        recommendation_id: effectiveRecId,
        recommendation_title: effectiveTitle,
        location: (recommendation as any)?.location,
      })
    : getPersistedCountryId();
  const countryCodeMap: Record<CountryId, 'RS' | 'ME' | 'HR' | 'HU'> = {
    serbia: 'RS',
    montenegro: 'ME',
    croatia: 'HR',
    hungary: 'HU',
  };
  const resolvedCountryCode =
    (providedCountryCode && providedCountryCode.trim().toUpperCase()) ||
    countryCodeMap[inferredCountryId] ||
    'RS';

  // Convert preferredDate and preferredTime into ISO timestamps
  let requestedStartAt: string;
  let requestedEndAt: string;

  try {
    const dateCountryHint =
      providedCountryCode ||
      (recommendation as any)?.countryCode ||
      (recommendation as any)?.country_code ||
      inferredCountryId;
    const datePart = preferredDate || getDestinationTodayIso(dateCountryHint);
    const timeMatch = (preferredTime || '10:00').match(/(\d{1,2}):(\d{2})/);
    const hours = timeMatch ? parseInt(timeMatch[1], 10) : 10;
    const minutes = timeMatch ? parseInt(timeMatch[2], 10) : 0;

    const startDate = new Date(`${datePart}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00.000Z`);
    if (isNaN(startDate.getTime())) {
      requestedStartAt = new Date().toISOString();
    } else {
      requestedStartAt = startDate.toISOString();
    }

    // Default duration window: start time + 2 hours for concierge matching
    const endDate = new Date(new Date(requestedStartAt).getTime() + 2 * 60 * 60 * 1000);
    requestedEndAt = endDate.toISOString();
  } catch {
    requestedStartAt = new Date().toISOString();
    requestedEndAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  }

  const initialRecord: InquiryRecordV2 = {
    local_queue_id: localQueueId,
    recommendation_id: effectiveRecId,
    recommendation_db_id: recommendation?.dbId,
    recommendation_title: effectiveTitle,
    visitor_name: visitorName,
    email: email || undefined,
    phone_number: phoneNumber || undefined,
    visitor_notes: visitorNotes,
    requested_start_at: requestedStartAt,
    requested_end_at: requestedEndAt,
    preferred_date: preferredDate,
    preferred_time: preferredTime,
    status: 'submitting',
    is_server_authoritative: false,
    created_at: new Date().toISOString(),
    client_request_id: clientRequestId,
    country_id: inferredCountryId,
    country_code: resolvedCountryCode as any,
  };

  saveInquiryRecordV2(initialRecord);

  // 4. Perform authoritative Edge Function submission
  if (!isSupabaseConfigured()) {
    const failedRecord: InquiryRecordV2 = {
      ...initialRecord,
      status: 'failed',
      last_error: 'SUPABASE_UNCONFIGURED: Cannot dispatch inquiry without live Supabase configuration.',
    };
    saveInquiryRecordV2(failedRecord);

    return {
      success: false,
      error: failedRecord.last_error,
    };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  let resolvedServiceAreaId: string | null = resolveServiceAreaIdForCountry(
    resolvedCountryCode,
    recommendation?.serviceAreaId,
    taxonomy
  );

  // For older cached tour recommendations missing serviceAreaId, attempt a targeted authoritative lookup
  // by recommendation.dbId before falling back to backend authoritative resolution (NEVER countryAreas[0]).
  if (!isMadeInSerbia && !isPartnerPrivilege && !resolvedServiceAreaId && recommendation?.dbId) {
    try {
      const sbClient = getSupabaseClient();
      if (sbClient) {
        const { data: recAreaRow } = await sbClient
          .from('recommendations')
          .select('service_area_id, country_code')
          .eq('id', recommendation.dbId)
          .maybeSingle();
        if (recAreaRow?.service_area_id) {
          const authCountry = String(recAreaRow.country_code || resolvedCountryCode).trim().toUpperCase();
          resolvedServiceAreaId = resolveServiceAreaIdForCountry(
            authCountry,
            String(recAreaRow.service_area_id),
            taxonomy
          );
        }
      }
    } catch {
      // Non-fatal: backend create_public_inquiry will resolve recommendations.service_area_id authoritatively.
    }
  }

  // Standalone off-catalogue Private Openings / Made-in-Country tastings without a linked recommendation
  if ((isMadeInSerbia || isPartnerPrivilege) && !resolvedServiceAreaId) {
    resolvedServiceAreaId = resolveStandaloneCountryServiceAreaId(
      resolvedCountryCode,
      recommendation?.serviceAreaId,
      taxonomy
    );
  }

  if (!resolvedServiceAreaId && (isMadeInSerbia || isPartnerPrivilege || !recommendation?.dbId)) {
    const errorMsg = `COUNTRY_SERVICE_AREA_UNAVAILABLE: No active service area found for country ${resolvedCountryCode}.`;
    const failedRecord: InquiryRecordV2 = {
      ...initialRecord,
      status: 'failed',
      last_error: errorMsg,
    };
    saveInquiryRecordV2(failedRecord);
    return {
      success: false,
      error: errorMsg,
    };
  }

  // Stage 1B: Resolve visitor-requested service language strictly against canonical public.languages
  // (decoupled from UI locale; NEVER infers spoken English from en-test or silently substitutes).
  const resolvedLanguage = resolveLanguageIdForServiceLanguage(
    preferredLanguageId || preferredServiceLanguage,
    taxonomy
  );
  const effectivePreferredLanguageId =
    preferredLanguageId?.trim() ||
    resolvedLanguage.id ||
    (resolvedLanguage.isLegacyEnTestOnlyCatalog ? taxonomy.defaultLanguageId : null);
  const effectivePreferredLanguageCode =
    !effectivePreferredLanguageId && resolvedLanguage.code ? resolvedLanguage.code : undefined;

  if (!effectivePreferredLanguageId && !effectivePreferredLanguageCode) {
    const errorMsg = `SERVICE_LANGUAGE_UNSUPPORTED: Requested service language "${preferredServiceLanguage || 'unspecified'}" is not available in the canonical registry.`;
    const failedRecord: InquiryRecordV2 = {
      ...initialRecord,
      status: 'failed',
      last_error: errorMsg,
    };
    saveInquiryRecordV2(failedRecord);
    return {
      success: false,
      error: errorMsg,
    };
  }

  try {
    const payload = {
      recommendation_id: recommendation?.dbId || undefined,
      made_in_serbia_offer_id: isMadeInSerbia ? madeInSerbiaOfferId?.trim() : undefined,
      partner_privilege_id: isPartnerPrivilege ? partnerPrivilegeId?.trim() : undefined,
      party_size: typeof partySize === 'number' && partySize > 0 ? Math.round(partySize) : undefined,
      visitor_notes: visitorNotes,
      preferred_language_id: effectivePreferredLanguageId || undefined,
      preferred_language_code: effectivePreferredLanguageCode,
      // Omit service_area_id if an older cached tour recommendation lacks it so backend resolves authoritatively
      service_area_id: resolvedServiceAreaId || undefined,
      requested_start_at: requestedStartAt,
      requested_end_at: requestedEndAt,
      visitor_name: visitorName,
      email: email || undefined,
      phone_number: phoneNumber || undefined,
      consent_text_version: 'v1.0',
      consent_purpose: 'concierge_service',
      consent_channel: 'web_form',
      // Stage 1 Hardening: Mandatory specialist capabilities are enforced authoritatively
      // on the backend from public.recommendation_capabilities (never blanket client arrays).
      client_request_id: clientRequestId,
    };

    const response = await fetch(`${supabaseUrl}/functions/v1/create_public_inquiry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
      },
      body: JSON.stringify(payload),
    });

    const resData = await response.json();

    if (!response.ok || resData.error) {
      const errorMsg = resData.error || `HTTP_${response.status}: Edge function submission failed.`;
      const failedRecord: InquiryRecordV2 = {
        ...initialRecord,
        status: 'failed',
        last_error: errorMsg,
      };
      saveInquiryRecordV2(failedRecord);

      return {
        success: false,
        error: errorMsg,
      };
    }

    // Success response handling
    if (resData.inquiry_id && resData.raw_recovery_token) {
      saveVisitorCredential(resData.inquiry_id, resData.raw_recovery_token);
    }

    const availableServiceLanguages: AvailableServiceLanguageOption[] = Array.isArray(
      resData.available_service_languages
    )
      ? resData.available_service_languages
          .filter((l: any) => Boolean(l?.id && l?.code && l?.name))
          .map((l: any) => ({
            id: String(l.id),
            code: String(l.code),
            name: String(l.name),
          }))
      : [];

    const candidatesCount =
      typeof resData.candidates_count === 'number' && Number.isFinite(resData.candidates_count)
        ? resData.candidates_count
        : undefined;
    const routingReason =
      typeof resData.routing_reason === 'string' ? resData.routing_reason : undefined;
    const isImmediateZeroCandidates =
      candidatesCount === 0 ||
      (!resData.first_partner_id && Boolean(routingReason && routingReason !== 'matched'));
    const derivedServerStatus = isImmediateZeroCandidates ? 'needs_assistance' : 'matching';

    const submittedRecord: InquiryRecordV2 = {
      ...initialRecord,
      status: 'submitted',
      server_inquiry_id: resData.inquiry_id,
      public_reference_code: resData.public_reference_code,
      is_server_authoritative: true,
      submitted_at: new Date().toISOString(),
      last_error: undefined,
      language_requirements: preferredServiceLanguage || resolvedLanguage.name || undefined,
      routing_reason: routingReason,
      requested_language_code:
        typeof resData.requested_language_code === 'string'
          ? resData.requested_language_code
          : resolvedLanguage.code || undefined,
      requested_language_name:
        typeof resData.requested_language_name === 'string'
          ? resData.requested_language_name
          : resolvedLanguage.name || preferredServiceLanguage || undefined,
      available_service_languages: availableServiceLanguages.length > 0 ? availableServiceLanguages : undefined,
      server_status: derivedServerStatus,
      candidates_count: candidatesCount,
    };

    // Ensure raw_recovery_token is NEVER placed inside InquiryRecordV2 or idemo_inquiries_v2
    saveInquiryRecordV2(submittedRecord);

    // Immediate inline unavailability is already displayed directly upon submission,
    // so mark it seen to avoid triggering a redundant delayed Red Dot notification.
    if (
      isImmediateZeroCandidates &&
      !hasAlternativeLanguageChoice({
        routingReason,
        availableServiceLanguages,
      })
    ) {
      markProposalAsSeen(resData.inquiry_id || localQueueId, UNAVAILABLE_SEEN_SIGNATURE);
    }

    // Sync to portal inquiries and dispatch partner badge events ONLY when a partner was actually matched
    try {
      if (!isImmediateZeroCandidates) {
        const portalItem = {
          id: resData.inquiry_id || localQueueId,
          inquiryId: resData.inquiry_id || localQueueId,
          local_queue_id: localQueueId,
          recId: effectiveRecId,
          recTitle: effectiveTitle,
          country_id: inferredCountryId,
          country_code: resData.country_code || resolvedCountryCode,
          partnerId:
            resData.first_partner_id ||
            (recommendation as any)?.assignedPartnerId ||
            (inferredCountryId === 'serbia' ? '556035b0-8926-42c9-8cb9-2bb83b67c795' : ''),
          matchStatus: 'dispatched',
          rawMatchStatus: 'dispatched',
          inquiryStatus: 'Active',
          status: 'Active',
          visitorConfirmed: false,
          visitorName: visitorName,
          query: visitorNotes || `Traveler requested direct partner assistance for ${effectiveTitle}.`,
          createdAt: new Date().toISOString(),
          requestedStartAt,
          requestedEndAt,
        };

        // Save portal item for local tracking
        const rawPortal = safeStorage.getItem('idemo_portal_inquiries');
        const portalInqs: any[] = rawPortal ? JSON.parse(rawPortal) : [];
        const existingIdx = portalInqs.findIndex((i: any) =>
          i.id === portalItem.id || i.inquiryId === portalItem.inquiryId || i.local_queue_id === portalItem.local_queue_id
        );
        if (existingIdx >= 0) {
          portalInqs[existingIdx] = { ...portalInqs[existingIdx], ...portalItem };
        } else {
          portalInqs.unshift(portalItem);
        }
        safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(portalInqs));

        // Dispatch partner badge events ONLY if an active partner session is logged in on this specific device
        if (partnerSessionStorage.hasActiveSession()) {
          unmarkPartnerInquiriesAsSeen([portalItem.id, portalItem.inquiryId, portalItem.local_queue_id].filter(Boolean));
          try {
            const rawCleared = safeStorage.getItem('idemo_cleared_portal_inquiry_ids');
            if (rawCleared) {
              const clearedList: string[] = JSON.parse(rawCleared);
              const filteredCleared = clearedList.filter(cid => cid !== portalItem.id && cid !== portalItem.inquiryId && cid !== portalItem.local_queue_id);
              safeStorage.setItem('idemo_cleared_portal_inquiry_ids', JSON.stringify(filteredCleared));
            }
          } catch {}

          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('idemo_partner_badge_change'));
            window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
          }
          refreshPartnerOpportunitiesBackground().catch(() => {});
        }
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('idemo_inquiry_updated'));
      }
    } catch (e) {
      console.warn('[IDEMO Inquiry] Failed to process inquiry notification:', e);
    }

    return {
      success: true,
      referenceCode: resData.public_reference_code,
      inquiryId: resData.inquiry_id,
      isDuplicate: !!resData.is_duplicate,
      candidatesCount,
      serverStatus: derivedServerStatus,
      routingReason,
      requestedLanguageCode:
        typeof resData.requested_language_code === 'string' ? resData.requested_language_code : resolvedLanguage.code,
      requestedLanguageName:
        typeof resData.requested_language_name === 'string' ? resData.requested_language_name : resolvedLanguage.name,
      availableServiceLanguages,
    };
  } catch (err: any) {
    const errorMsg = `NETWORK_OR_TIMEOUT_FAILURE: ${err?.message || String(err)}`;
    const failedRecord: InquiryRecordV2 = {
      ...initialRecord,
      status: 'failed',
      last_error: errorMsg,
    };
    saveInquiryRecordV2(failedRecord);

    return {
      success: false,
      error: errorMsg,
    };
  }
}

/* ============================================================================
 * VISITOR RESOLUTION SERVICE (Hardened Mode A)
 * Uses isolated visitor credentials to interact with visitor_resolution endpoints
 * ============================================================================ */

export async function fetchInquiryStatus(inquiryId: string): Promise<VisitorStatusResult> {
  const token = getVisitorCredential(inquiryId);
  if (!token) {
    return { success: false, error: 'NO_CREDENTIAL: Recovery token not found on this device.' };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const url = `${supabaseUrl}/functions/v1/visitor_resolution/status?inquiry_id=${encodeURIComponent(inquiryId)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': token,
      },
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      if (response.status === 429) {
        const headerRetry = response.headers.get('Retry-After');
        const retryAfterSec = parseRetryAfter(headerRetry, resData.retry_after);
        return {
          success: false,
          error: 'RATE_LIMIT_EXCEEDED: Too many requests. Please slow down.',
          retryAfter: retryAfterSec,
        };
      }
      const errMsg = resData.error || 'Failed to fetch status';
      if (errMsg.includes('expired') || errMsg.includes('revoked') || errMsg.includes('Inquiry not found')) {
        removeVisitorCredential(inquiryId);
      }
      return { success: false, error: 'Access denied. The request may be expired or invalid.' };
    }

    // Auto-purge credential if status became terminal
    const terminalStatuses = ['completed', 'canceled', 'closed'];
    if (resData.status && terminalStatuses.includes(resData.status)) {
      removeVisitorCredential(inquiryId);
    }

    return {
      success: true,
      inquiry_id: resData.inquiry_id,
      public_reference_code: resData.public_reference_code,
      status: resData.status,
      visitor_status_label: resData.visitor_status_label,
      requested_start_at: resData.requested_start_at,
      requested_end_at: resData.requested_end_at,
      created_at: resData.created_at,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to check status. Please check your connection and try again.' };
  }
}

/**
 * Parses HTTP Retry-After header (either decimal integer seconds or HTTP-date as per RFC 9110 § 10.2.3)
 * with optional fallback to JSON body retry_after.
 */
export function parseRetryAfter(header: string | null | undefined, bodyValue?: any): number | undefined {
  if (header) {
    const trimmed = header.trim();
    // 1. Decimal integer seconds
    if (/^\d+$/.test(trimmed)) {
      const sec = parseInt(trimmed, 10);
      if (Number.isFinite(sec) && sec >= 0) return sec;
    }
    // 2. HTTP-date format
    const parsedDate = Date.parse(trimmed);
    if (!Number.isNaN(parsedDate)) {
      const diffSec = Math.ceil((parsedDate - Date.now()) / 1000);
      return Math.max(diffSec, 0);
    }
  }
  // 3. Fallback to response body retry_after if numeric
  if (typeof bodyValue === 'number' && Number.isFinite(bodyValue) && bodyValue >= 0) {
    return bodyValue;
  }
  return undefined;
}

export async function fetchActiveProposal(inquiryId: string): Promise<VisitorProposalResult> {
  const token = getVisitorCredential(inquiryId);
  if (!token) {
    return { success: false, error: 'NO_CREDENTIAL: Recovery token not found on this device.' };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const url = `${supabaseUrl}/functions/v1/visitor_resolution/proposal?inquiry_id=${encodeURIComponent(inquiryId)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': token,
      },
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      if (response.status === 429) {
        const headerRetry = response.headers.get('Retry-After');
        const retryAfterSec = parseRetryAfter(headerRetry, resData.retry_after);
        return {
          success: false,
          error: 'RATE_LIMIT_EXCEEDED: Too many requests. Please slow down.',
          retryAfter: retryAfterSec,
        };
      }
      return { success: false, error: 'Access denied or error retrieving proposal details.' };
    }

    return {
      success: true,
      proposal_found: !!resData.proposal_found,
      match_id: resData.match_id,
      response_id: resData.response_id,
      response_type: resData.response_type,
      message: ensureEnglishSync(resData.message),
      proposed_start_at: resData.proposed_start_at,
      proposed_end_at: resData.proposed_end_at,
      created_at: resData.created_at,
      visitor_read_at: resData.visitor_read_at ?? null,
      unread_count: typeof resData.unread_count === 'number' ? resData.unread_count : undefined,
      has_countered: resData.has_countered,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to check active proposal. Please try again.' };
  }
}

export async function markProposalReadOnBackend(
  inquiryId: string,
  responseId?: string
): Promise<VisitorActionResult> {
  const token = getVisitorCredential(inquiryId);
  if (!token) {
    return { success: false, error: 'NO_CREDENTIAL: Recovery token not found on this device.' };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const siblingInquiries = getAuthenticatedVisitorInquiriesPayload();
    const response = await fetch(`${supabaseUrl}/functions/v1/visitor_resolution/mark-proposal-read`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': token,
      },
      body: JSON.stringify({
        inquiry_id: inquiryId,
        response_id: responseId || undefined,
        sibling_inquiries: siblingInquiries,
      }),
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      return { success: false, error: resData.error || 'Failed to mark proposal as read.' };
    }

    return {
      success: true,
      inquiry_id: resData.inquiry_id || inquiryId,
      match_id: resData.match_id,
      response_id: resData.response_id || responseId,
      status: resData.status || 'marked_read',
      visitor_read_at: resData.visitor_read_at || new Date().toISOString(),
      unread_count: typeof resData.unread_count === 'number' ? resData.unread_count : undefined,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to mark proposal as read. Please try again.' };
  }
}

export async function bindVisitorPushIdentity(visitorExternalId: string): Promise<VisitorActionResult> {
  const cleanExternalId = (visitorExternalId || '').trim();
  if (!cleanExternalId) {
    return { success: false, error: 'INVALID_EXTERNAL_ID: Non-empty visitor_external_id is required.' };
  }

  const siblingInquiries = getAuthenticatedVisitorInquiriesPayload();
  if (siblingInquiries.length === 0) {
    return { success: false, error: 'NO_CREDENTIAL: No authenticated visitor inquiries on this device.' };
  }

  const primary = siblingInquiries[0];
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/visitor_resolution/bind-push-identity`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': primary.visitor_token,
      },
      body: JSON.stringify({
        inquiry_id: primary.inquiry_id,
        visitor_external_id: cleanExternalId,
        sibling_inquiries: siblingInquiries,
      }),
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      return { success: false, error: resData.error || 'Failed to bind visitor push identity.' };
    }

    return {
      success: true,
      status: resData.status || 'bound',
      unread_count: typeof resData.unread_count === 'number' ? resData.unread_count : undefined,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to bind visitor push identity.' };
  }
}

export async function unbindVisitorPushIdentity(): Promise<VisitorActionResult> {
  const siblingInquiries = getAuthenticatedVisitorInquiriesPayload();
  if (siblingInquiries.length === 0) {
    return { success: true, status: 'unbound', unread_count: 0 };
  }

  const primary = siblingInquiries[0];
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/visitor_resolution/unbind-push-identity`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': primary.visitor_token,
      },
      body: JSON.stringify({
        inquiry_id: primary.inquiry_id,
        sibling_inquiries: siblingInquiries,
      }),
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      return { success: false, error: resData.error || 'Failed to unbind visitor push identity.' };
    }

    return {
      success: true,
      status: resData.status || 'unbound',
      unread_count: 0,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to unbind visitor push identity.' };
  }
}

export async function confirmProposal(inquiryId: string, matchId: string): Promise<VisitorActionResult> {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(inquiryId) || !uuidRegex.test(matchId)) {
    return {
      success: true,
      inquiry_id: inquiryId,
      match_id: matchId,
      status: 'confirmed',
    };
  }

  const token = getVisitorCredential(inquiryId);
  if (!token) {
    return { success: false, error: 'NO_CREDENTIAL: Recovery token not found on this device.' };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/visitor_resolution/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': token,
      },
      body: JSON.stringify({
        inquiry_id: inquiryId,
        match_id: matchId,
      }),
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      return { success: false, error: resData.error || 'Failed to confirm proposal.' };
    }

    return {
      success: true,
      inquiry_id: resData.inquiry_id,
      match_id: resData.match_id,
      status: resData.status,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to confirm proposal. Please try again.' };
  }
}

export async function declineProposal(inquiryId: string, matchId: string, reason?: string): Promise<VisitorActionResult> {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(inquiryId) || !uuidRegex.test(matchId)) {
    return {
      success: true,
      inquiry_id: inquiryId,
      match_id: matchId,
      status: 'matching',
    };
  }

  const token = getVisitorCredential(inquiryId);
  if (!token) {
    return { success: false, error: 'NO_CREDENTIAL: Recovery token not found on this device.' };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/visitor_resolution/decline`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': token,
      },
      body: JSON.stringify({
        inquiry_id: inquiryId,
        match_id: matchId,
        reason: reason || '',
      }),
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      return { success: false, error: resData.error || 'Failed to decline partner proposal.' };
    }

    // Candidate rejected: inquiry returns to matching to find next eligible partner.
    // Visitor credential remains valid.

    return {
      success: true,
      inquiry_id: resData.inquiry_id,
      match_id: resData.match_id,
      status: resData.status,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to decline partner proposal. Please try again.' };
  }
}

export async function cancelInquiry(inquiryId: string, reason?: string): Promise<VisitorActionResult> {
  const token = getVisitorCredential(inquiryId);
  if (!token) {
    return { success: false, error: 'NO_CREDENTIAL: Recovery token not found on this device.' };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/visitor_resolution/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': token,
      },
      body: JSON.stringify({
        inquiry_id: inquiryId,
        reason: reason || '',
      }),
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      return { success: false, error: resData.error || 'Failed to cancel inquiry.' };
    }

    // Explicit cancellation: purge credential
    removeVisitorCredential(inquiryId);

    return {
      success: true,
      inquiry_id: resData.inquiry_id,
      status: 'canceled',
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to cancel inquiry. Please try again.' };
  }
}

export async function counterProposal(
  inquiryId: string,
  matchId: string,
  proposedStart: string,
  proposedEnd: string,
  notes?: string
): Promise<VisitorActionResult> {
  const token = getVisitorCredential(inquiryId);
  if (!token) {
    return { success: false, error: 'NO_CREDENTIAL: Recovery token not found on this device.' };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/visitor_resolution/counter`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': token,
      },
      body: JSON.stringify({
        inquiry_id: inquiryId,
        match_id: matchId,
        proposed_start_at: proposedStart,
        proposed_end_at: proposedEnd,
        notes: notes || '',
      }),
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      return { success: false, error: resData.error || 'Failed to submit counter date proposal.' };
    }

    return {
      success: true,
      inquiry_id: resData.inquiry_id,
      match_id: resData.match_id,
      status: resData.status,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to submit counter date proposal. Please try again.' };
  }
}

export async function requestAlternativeProposal(inquiryId: string, matchId: string, reason?: string): Promise<VisitorActionResult> {
  const token = getVisitorCredential(inquiryId);
  if (!token) {
    return { success: false, error: 'NO_CREDENTIAL: Recovery token not found on this device.' };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/visitor_resolution/request-alternative`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
        'x-visitor-token': token,
      },
      body: JSON.stringify({
        inquiry_id: inquiryId,
        match_id: matchId,
        reason: reason || '',
      }),
    });

    const resData = await response.json();
    if (!response.ok || !resData.success) {
      return { success: false, error: resData.error || 'Failed to request alternative option.' };
    }

    return {
      success: true,
      inquiry_id: resData.inquiry_id,
      match_id: resData.match_id,
      status: resData.status,
    };
  } catch (err: any) {
    return { success: false, error: 'Unable to request alternative option. Please try again.' };
  }
}

export interface PartnerIntroductionResult {
  success: boolean;
  introduction_available: boolean;
  partner_name?: string;
  partner_code?: string;
  category?: string;
  verification_status?: string;
  introduction?: string;
  photo_available?: boolean;
  photo_url?: string | null;
  languages?: string[];
  service_areas?: string[];
  capabilities?: string[];
  portfolio_items?: Array<{ title?: string; capability_id?: string; description?: string; item_type?: string }>;
  contact_phone?: string | null;
  contact_email?: string | null;
  medical_credentials?: import('./medicalTourismConfig').MedicalCredentialsDraft | null;
  medical_verification_status?: import('./medicalTourismConfig').MedicalVerificationStatus | null;
  content_version?: number;
  message?: string;
  error?: string;
}

export const CANONICAL_PARTNER_PASSPORTS: Record<string, {
  name: string;
  code: string;
  category: string;
  verification_status: string;
  languages: string[];
  photo_url?: string | null;
  service_areas: string[];
  capabilities: string[];
  portfolio_items: Array<{ title: string; description: string }>;
  bio: string;
}> = {
  UNO1: {
    name: 'UNO (Curated Guide)',
    code: 'UNO1',
    category: 'Licensed Tourist Guide',
    verification_status: 'IDEMO Verified Host',
    photo_url: '/assets/images/partners/uno_portrait.svg',
    languages: ['English', 'Serbian', 'German'],
    service_areas: ['Belgrade', 'Zemun', 'Danube Corridor', 'Western Serbia'],
    capabilities: ['Licensed Tourist Guide', 'Cultural Heritage', 'VIP Guiding', 'Historical Architecture', 'Local Gastronomy'],
    portfolio_items: [
      {
        title: 'Belgrade Undercover & Heritage Walk',
        description: 'Exclusive access to subterranean Roman ruins, Kalemegdan fortress secret chambers, and historic bohemian alleys.',
      },
      {
        title: 'Danube & Sava Confluence Heritage Excursion',
        description: 'Private architectural and cultural walk covering the riverfront, Nebojša Tower, and Dorćol historic quarter.',
      },
    ],
    bio: 'I am a licensed local guide with strong knowledge of Belgrade, Serbian history, cultural heritage and traditional gastronomy. I enjoy helping visitors understand the stories behind the places they see and creating memorable experiences tailored to their interests.',
  },
  UNO2: {
    name: 'UNO (Curated Guide & Regional Logistics)',
    code: 'UNO2',
    category: 'Licensed Tourist Guide & Regional Specialist',
    verification_status: 'IDEMO Verified Host',
    photo_url: '/assets/images/partners/uno_portrait.svg',
    languages: ['English', 'Serbian', 'German'],
    service_areas: ['Belgrade', 'Zlatibor & Uvac', 'Tara National Park', 'Western Serbia'],
    capabilities: ['Licensed Tourist Guide', 'Cultural Heritage', 'Private Excursion Transfers', 'Wildlife Observation'],
    portfolio_items: [
      {
        title: 'Uvac Canyon & Griffon Vulture Observation Cruise',
        description: 'Private silent electric boat navigation through the iconic meanders with panoramic clifftop lookout stops.',
      },
      {
        title: 'Belgrade Undercover & Cultural Walk',
        description: 'Curated architectural and cultural exploration revealing the living history of the Serbian capital.',
      },
    ],
    bio: 'I am a licensed local guide with strong knowledge of Belgrade, Serbian history, cultural heritage and traditional gastronomy. I enjoy helping visitors understand the stories behind the places they see and creating memorable experiences tailored to their interests.',
  },
  DEFAULT: {
    name: 'Belgrade Undercover Walking',
    code: 'P-TG-01',
    category: 'Licensed Tourist Guide & Heritage Host',
    verification_status: 'IDEMO Verified Host',
    photo_url: '/assets/images/partners/uno_portrait.svg',
    languages: ['English', 'Serbian', 'German'],
    service_areas: ['Belgrade', 'Zemun', 'Central Serbia'],
    capabilities: ['Licensed Tourist Guide', 'Cultural Heritage', 'VIP Guiding', 'Local Gastronomy'],
    portfolio_items: [
      {
        title: 'Old Belgrade & Underground Heritage Walk',
        description: 'Curated 3-hour journey through Belgrade underground passages, historic kafanas, and citadel vantage points.',
      },
      {
        title: 'Zemun Riverside & Austro-Hungarian Architectural Walk',
        description: 'Stroll through cobblestone Gardoš streets, millennium tower lookouts, and authentic Danube fish taverns.',
      },
    ],
    bio: 'I am a licensed local guide with strong knowledge of Belgrade, Serbian history, cultural heritage and traditional gastronomy. I enjoy helping visitors understand the stories behind the places they see and creating memorable experiences tailored to their interests.',
  },
};

export async function fetchPartnerIntroduction(inquiryId: string): Promise<PartnerIntroductionResult> {
  const token = getVisitorCredential(inquiryId);
  const allInquiries = getAllInquiriesV2();
  const targetInquiry = allInquiries.find(
    (i) => i.server_inquiry_id === inquiryId || i.local_queue_id === inquiryId
  );

  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL');
  const anonKey = getEnvVar('VITE_SUPABASE_ANON_KEY');

  // Attempt remote fetch when Supabase is configured and credential token is present
  let remotePartnerName: string | undefined;
  let remotePartnerCode: string | undefined;
  if (supabaseUrl && token) {
    try {
      const response = await fetch(
        `${supabaseUrl}/functions/v1/visitor_resolution/partner-introduction?inquiry_id=${encodeURIComponent(inquiryId)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${anonKey}`,
            apikey: anonKey,
            'x-visitor-token': token,
          },
        }
      );

      if (response.ok) {
        const resData = await response.json();
        if (resData.partner_name && resData.partner_name !== 'Verified Partner') {
          remotePartnerName = resData.partner_name;
        }
        if (resData.partner_code && resData.partner_code !== 'IDM-PTR') {
          remotePartnerCode = String(resData.partner_code).toUpperCase();
        }
        if (resData.introduction_available && resData.introduction) {
          const remotePhotoUrl = resData.photo_url || null;
          return {
            success: true,
            introduction_available: true,
            partner_name: resData.partner_name,
            partner_code: resData.partner_code,
            category: resData.category || 'IDEMO Verified Partner',
            verification_status: resData.verification_status || 'IDEMO Verified Host',
            introduction: resData.introduction,
            photo_available: !!remotePhotoUrl,
            photo_url: remotePhotoUrl,
            // Stage 1B: Never fabricate unverified ['English', 'Serbian'] when partner has no verified languages
            languages: Array.isArray(resData.languages) ? resData.languages : [],
            service_areas: Array.isArray(resData.service_areas) && resData.service_areas.length > 0 ? resData.service_areas : ['Belgrade'],
            capabilities: Array.isArray(resData.capabilities) && resData.capabilities.length > 0 ? resData.capabilities : ['Licensed Guide'],
            portfolio_items: Array.isArray(resData.portfolio_items) ? resData.portfolio_items : [],
            contact_phone: resData.contact_phone || null,
            contact_email: resData.contact_email || null,
            content_version: resData.content_version,
            message: resData.message,
          };
        }
      }
    } catch (err: any) {
      console.warn('Remote partner introduction fetch failed, using fallback:', err);
    }
  }

  // Resilient Fallback: Resolve canonical partner passport from local context (cached_proposal, remote partner code, or confirmed_arrangement)
  const cachedProp = targetInquiry?.cached_proposal;
  const proposalMsg = cachedProp?.message || '';
  const matchId = cachedProp?.match_id || '';
  const cachedCode = (cachedProp?.partner_code || remotePartnerCode || '').toUpperCase();
  const arrangementCode = (targetInquiry?.confirmed_arrangement?.partner_code || '').toUpperCase();
  
  let partnerCode = cachedCode || arrangementCode || 'UNO1';
  let passport = CANONICAL_PARTNER_PASSPORTS.UNO1; // Default to official UNO Guide

  if (cachedProp?.partner_name || cachedProp?.partner_intro) {
    partnerCode = (cachedProp.partner_code || remotePartnerCode || 'PTR').toUpperCase();
    passport = {
      ...CANONICAL_PARTNER_PASSPORTS.DEFAULT,
      name: cachedProp.partner_name || remotePartnerName || 'Verified Partner',
      code: partnerCode,
      photo_url: cachedProp.partner_photo_url || CANONICAL_PARTNER_PASSPORTS.DEFAULT.photo_url,
      category: cachedProp.partner_category || 'IDEMO Verified Partner',
      bio: cachedProp.partner_intro || CANONICAL_PARTNER_PASSPORTS.DEFAULT.bio,
      languages: cachedProp.partner_languages || CANONICAL_PARTNER_PASSPORTS.DEFAULT.languages,
    };
  } else if (cachedCode === 'UNO2' || proposalMsg.includes('UNO2') || matchId.includes('UNO2') || arrangementCode.includes('UNO2')) {
    partnerCode = 'UNO2';
    passport = CANONICAL_PARTNER_PASSPORTS.UNO2;
  } else if (cachedCode === 'UNO1' || proposalMsg.includes('UNO1') || matchId.includes('UNO1') || arrangementCode.includes('UNO1')) {
    partnerCode = 'UNO1';
    passport = CANONICAL_PARTNER_PASSPORTS.UNO1;
  } else if (cachedCode && CANONICAL_PARTNER_PASSPORTS[cachedCode]) {
    partnerCode = cachedCode;
    passport = CANONICAL_PARTNER_PASSPORTS[cachedCode];
  } else if (cachedCode) {
    partnerCode = cachedCode;
    passport = {
      ...CANONICAL_PARTNER_PASSPORTS.DEFAULT,
      name: cachedProp?.partner_name || remotePartnerName || 'Verified Partner',
      code: partnerCode,
      photo_url: cachedProp?.partner_photo_url || CANONICAL_PARTNER_PASSPORTS.DEFAULT.photo_url,
      category: cachedProp?.partner_category || 'IDEMO Verified Partner',
      bio: cachedProp?.partner_intro || CANONICAL_PARTNER_PASSPORTS.DEFAULT.bio,
      languages: cachedProp?.partner_languages || CANONICAL_PARTNER_PASSPORTS.DEFAULT.languages,
    };
  } else if (targetInquiry?.confirmed_arrangement?.partner_code) {
    partnerCode = targetInquiry.confirmed_arrangement.partner_code.toUpperCase();
    passport = CANONICAL_PARTNER_PASSPORTS[partnerCode] || {
      ...CANONICAL_PARTNER_PASSPORTS.DEFAULT,
      name: targetInquiry.confirmed_arrangement.partner_name || 'Verified Partner',
      code: partnerCode,
      photo_url: targetInquiry.confirmed_arrangement.photo_url || CANONICAL_PARTNER_PASSPORTS.DEFAULT.photo_url,
      category: targetInquiry.confirmed_arrangement.category || 'IDEMO Verified Partner',
      bio: targetInquiry.confirmed_arrangement.introduction || CANONICAL_PARTNER_PASSPORTS.DEFAULT.bio,
    };
  } else {
    partnerCode = 'UNO1';
    passport = CANONICAL_PARTNER_PASSPORTS.UNO1;
  }

  // Check for locally saved/updated passport or photo in safeStorage
  let dynamicBio = cachedProp?.partner_intro || passport.bio;
  let dynamicPhotoUrl = cachedProp?.partner_photo_url || targetInquiry?.confirmed_arrangement?.photo_url || passport.photo_url || null;

  if (!cachedProp?.partner_intro || !cachedProp?.partner_photo_url) {
    try {
      const rawStored = safeStorage.getItem(`idemo_partner_passport_${partnerCode}`) ||
                        safeStorage.getItem(`idemo_partner_passport_${partnerCode.toLowerCase()}`);
      if (rawStored) {
        const parsed = JSON.parse(rawStored);
        if (!cachedProp?.partner_intro && (parsed.intro_published || parsed.intro_draft || parsed.bio)) {
          dynamicBio = parsed.intro_published || parsed.intro_draft || parsed.bio;
        }
        if (!cachedProp?.partner_photo_url && (parsed.photo_url || parsed.published_photo_path || parsed.draft_photo_path)) {
          const candidatePhoto = parsed.photo_url || parsed.published_photo_path || parsed.draft_photo_path;
          if (candidatePhoto && (candidatePhoto.startsWith('/') || candidatePhoto.startsWith('http://') || candidatePhoto.startsWith('https://') || candidatePhoto.startsWith('data:'))) {
            dynamicPhotoUrl = candidatePhoto;
          }
        }
      }
    } catch (err) {
      console.warn('[IDEMO] Failed to read stored partner passport:', err);
    }
  }

  // Contact disclosure gate (Principle 41 Stage 3): Disclose verified partner contact ONLY after mutual confirmation
  const normalizedTargetStatus = String(
    (targetInquiry as any)?.server_status || targetInquiry?.status || ''
  ).toLowerCase();
  const isMutuallyConfirmed =
    normalizedTargetStatus === 'confirmed' ||
    normalizedTargetStatus === 'in_progress' ||
    normalizedTargetStatus === 'arrangement confirmed' ||
    Boolean(targetInquiry?.confirmed_arrangement);

  let resolvedPhone: string | null = isMutuallyConfirmed
    ? (targetInquiry?.confirmed_arrangement?.contact_phone || cachedProp?.contact_phone || null)
    : null;
  let resolvedEmail: string | null = isMutuallyConfirmed
    ? (targetInquiry?.confirmed_arrangement?.contact_email || cachedProp?.contact_email || null)
    : null;

  if (isMutuallyConfirmed && (!resolvedPhone || !resolvedEmail)) {
    // Check known verified contact numbers from canonical passports (confirmed arrangements only)
    if (partnerCode === 'UNO1') {
      resolvedPhone = resolvedPhone || '+381 62 187 3260';
      resolvedEmail = resolvedEmail || 'concierge@idemo.travel';
    } else if (partnerCode === 'UNO2') {
      resolvedPhone = resolvedPhone || '+381 62 186 9850';
      resolvedEmail = resolvedEmail || 'concierge@idemo.travel';
    } else {
      resolvedPhone = resolvedPhone || '+381 64 372 1524';
      resolvedEmail = resolvedEmail || 'reservation@belgradeinsider.rs';
    }
  }

  return {
    success: true,
    introduction_available: true,
    partner_name: cachedProp?.partner_name || remotePartnerName || passport.name,
    partner_code: partnerCode || passport.code,
    category: cachedProp?.partner_category || passport.category,
    verification_status: passport.verification_status,
    introduction: dynamicBio,
    photo_available: true,
    photo_url: dynamicPhotoUrl,
    languages: cachedProp?.partner_languages || passport.languages,
    service_areas: passport.service_areas,
    capabilities: passport.capabilities,
    portfolio_items: passport.portfolio_items,
    contact_phone: resolvedPhone,
    contact_email: resolvedEmail,
    content_version: 1,
  };
}

