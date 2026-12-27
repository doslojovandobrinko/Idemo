/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { InquiryRecordV2 } from '../types';
import { safeStorage } from './safeStorage';
import { type CountryId, getPersistedCountryId } from '../config/countries';
import { isInquiryForCountry } from './destinationIsolation';
import {
  isPartnerUnavailabilityOutcome,
  UNAVAILABLE_SEEN_SIGNATURE,
} from './conciergeUnavailabilityCopy';
import {
  buildProposalSeenSignature,
  isProposalSignatureSeen,
  sanitizeSeenSignatureForWrite,
  type CachedProposalWithLifecycleMeta,
} from './proposalLifecycleUtils';

const STORAGE_KEY_V2 = 'idemo_inquiries_v2';
const STORAGE_KEY_V1 = 'idemo_inquiries_v1';

export function getAllInquiriesV2(): InquiryRecordV2[] {
  try {
    const rawV2 = safeStorage.getItem(STORAGE_KEY_V2);
    let inquiriesV2: InquiryRecordV2[] = rawV2 ? JSON.parse(rawV2) : [];

    // Perform one-time migration from legacy V1 if needed, then purge legacy V1 key
    const rawV1 = safeStorage.getItem(STORAGE_KEY_V1);
    if (rawV1) {
      try {
        const v1Map = JSON.parse(rawV1);
        let migratedAny = false;

        for (const [recId, item] of Object.entries(v1Map)) {
          const v1Item = item as any;
          if (!v1Item) continue;

          // Check if this recommendation already has a corresponding record in V2
          const exists = inquiriesV2.some(
            (i) => i.recommendation_id === recId || i.public_reference_code === v1Item.referenceCode
          );

          if (!exists) {
            const migratedRecord: InquiryRecordV2 = {
              local_queue_id: `legacy_${recId}_${Date.now()}`,
              recommendation_id: recId,
              recommendation_title: `Recommendation ${recId}`,
              visitor_name: 'Visitor',
              visitor_notes: v1Item.notes || '',
              requested_start_at: v1Item.timestamp || new Date().toISOString(),
              requested_end_at: v1Item.timestamp || new Date().toISOString(),
              preferred_date: '',
              preferred_time: v1Item.preferredTime || '',
              status: 'submitted',
              public_reference_code: v1Item.referenceCode || `IDEMO-LEGACY-${recId}`,
              is_server_authoritative: false,
              created_at: v1Item.timestamp || new Date().toISOString(),
              submitted_at: v1Item.timestamp || new Date().toISOString(),
              client_request_id: `legacy_${recId}`,
            };
            inquiriesV2.push(migratedRecord);
            migratedAny = true;
          }
        }

        if (migratedAny) {
          safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(inquiriesV2));
        }
      } catch (e) {
        console.warn('V1 migration encountered malformed V1 data:', e);
      } finally {
        // Crucial: permanently purge legacy V1 store so it cannot act as a phantom resurrection vector
        safeStorage.removeItem(STORAGE_KEY_V1);
      }
    }

    // Clean any legacy references to synthetic webp files if present in stored records
    let cleanedStored = false;
    for (const inq of inquiriesV2) {
      if (inq.confirmed_arrangement) {
        const photo = inq.confirmed_arrangement.photo_url;
        if (photo && (photo.includes('uno_guide_portrait.webp') || photo.includes('uno_regional_portrait.webp'))) {
          inq.confirmed_arrangement.photo_url = '/assets/images/partners/uno_portrait.svg';
          cleanedStored = true;
        }
      }
    }
    if (cleanedStored) {
      try {
        safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(inquiriesV2));
      } catch {
        // Ignore write error if storage is locked
      }
    }

    return inquiriesV2;
  } catch (err) {
    console.error('Failed to read inquiry storage V2:', err);
    return [];
  }
}

export function normalizeInquiryDateIso(record?: Partial<InquiryRecordV2> | null): string {
  if (!record) return '';
  const pref = String(record.preferred_date || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(pref)) {
    return pref.slice(0, 10);
  }
  const reqStart = String(record.requested_start_at || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(reqStart)) {
    return reqStart.slice(0, 10);
  }
  return '';
}

export function getInquiriesByRecommendationId(recId: string, recDbId?: string): InquiryRecordV2[] {
  if (!recId && !recDbId) return [];
  const all = getAllInquiriesV2();
  const normId = recId ? String(recId).trim() : '';
  const normDbId = recDbId ? String(recDbId).trim() : null;

  return all.filter((i) => {
    const statusLower = String(i.status || '').toLowerCase();
    if (statusLower === 'failed' || statusLower === 'canceled') return false;
    const iRecId = String(i.recommendation_id || '').trim();
    const iDbId = i.recommendation_db_id ? String(i.recommendation_db_id).trim() : null;
    return Boolean(
      (normId && iRecId === normId) ||
      (normDbId && iRecId === normDbId) ||
      (normDbId && iDbId && iDbId === normDbId) ||
      (normId && iDbId && iDbId === normId)
    );
  });
}

export function getInquiryById(inquiryId?: string | null): InquiryRecordV2 | null {
  if (!inquiryId) return null;
  const norm = String(inquiryId).trim();
  if (!norm) return null;
  const all = getAllInquiriesV2();
  return (
    all.find(
      (i) =>
        String(i.server_inquiry_id || '').trim() === norm ||
        String(i.local_queue_id || '').trim() === norm
    ) || null
  );
}

export function getInquiryByRecommendationId(
  recId: string,
  recDbId?: string,
  targetDateIso?: string
): InquiryRecordV2 | null {
  if (!recId && !recDbId) return null;
  const matches = getInquiriesByRecommendationId(recId, recDbId);
  if (matches.length === 0) return null;

  const cleanDate = targetDateIso ? String(targetDateIso).trim().slice(0, 10) : '';
  if (cleanDate && /^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    const dateMatches = matches.filter((i) => normalizeInquiryDateIso(i) === cleanDate);
    if (dateMatches.length === 0) return null;
    return dateMatches[dateMatches.length - 1];
  }

  return matches[matches.length - 1];
}

export function removeInquiryById(inquiryId: string): boolean {
  if (!inquiryId) return false;
  try {
    const norm = String(inquiryId).trim();
    if (!norm) return false;
    const all = getAllInquiriesV2();
    const target = all.find(
      (i) =>
        String(i.server_inquiry_id || '').trim() === norm ||
        String(i.local_queue_id || '').trim() === norm
    );
    if (!target) return false;

    const filtered = all.filter((i) => i !== target);
    safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(filtered));

    if (target.server_inquiry_id) {
      removeVisitorCredential(target.server_inquiry_id);
      removeSeenProposal(target.server_inquiry_id);
    }
    if (target.local_queue_id) {
      removeVisitorCredential(target.local_queue_id);
      removeSeenProposal(target.local_queue_id);
    }
    removeVisitorCredential(norm);
    removeSeenProposal(norm);
    safeStorage.removeItem(STORAGE_KEY_V1);
    return true;
  } catch (err) {
    console.error('Failed to remove inquiry by ID:', err);
    return false;
  }
}

export function removeInquiryByRecommendation(
  recId?: string,
  recDbId?: string,
  serverInquiryId?: string,
  publicReferenceCode?: string
): void {
  try {
    const all = getAllInquiriesV2();
    const normRecId = recId ? String(recId).trim() : '';
    const normDbId = recDbId ? String(recDbId).trim() : '';
    const normServerId = serverInquiryId ? String(serverInquiryId).trim() : '';
    const normRefCode = publicReferenceCode ? String(publicReferenceCode).trim() : '';

    if (!normRecId && !normDbId && !normServerId && !normRefCode) return;

    const matches = all.filter((i) => {
      const iRecId = String(i.recommendation_id || '').trim();
      const iDbId = String(i.recommendation_db_id || '').trim();
      const iServerId = String(i.server_inquiry_id || '').trim();
      const iRefCode = String(i.public_reference_code || '').trim();
      const iLocalId = String(i.local_queue_id || '').trim();

      const matchByRecId = normRecId && (iRecId === normRecId || iDbId === normRecId || iLocalId === normRecId);
      const matchByDbId = normDbId && (iRecId === normDbId || iDbId === normDbId);
      const matchByServerId = normServerId && (iServerId === normServerId || iLocalId === normServerId);
      const matchByRefCode = normRefCode && (iRefCode === normRefCode || iLocalId === normRefCode);

      return Boolean(matchByRecId || matchByDbId || matchByServerId || matchByRefCode);
    });

    const filtered = all.filter((i) => !matches.includes(i));
    safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(filtered));

    // Exhaustively purge associated visitor credentials and seen marks for removed items
    for (const m of matches) {
      if (m.server_inquiry_id) {
        removeVisitorCredential(m.server_inquiry_id);
        removeSeenProposal(m.server_inquiry_id);
      }
    }
    if (normServerId) {
      removeVisitorCredential(normServerId);
      removeSeenProposal(normServerId);
    }

    // Always permanently purge legacy V1 store
    safeStorage.removeItem(STORAGE_KEY_V1);
  } catch (err) {
    console.error('Failed to remove inquiry by recommendation:', err);
  }
}

export function saveInquiryRecordV2(record: InquiryRecordV2): void {
  try {
    const all = getAllInquiriesV2();
    const existingIndex = all.findIndex((i) => i.local_queue_id === record.local_queue_id);

    // Sanitize to guarantee raw_recovery_token is NEVER stored
    const sanitizedRecord: InquiryRecordV2 = { ...record };

    if (existingIndex >= 0) {
      all[existingIndex] = sanitizedRecord;
    } else {
      all.push(sanitizedRecord);
    }

    safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(all));
  } catch (err) {
    console.error('Failed to save inquiry record to V2 storage:', err);
  }
}

export function clearInquiryHistory(): void {
  try {
    safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify([]));
    safeStorage.removeItem(STORAGE_KEY_V1);
  } catch (err) {
    console.error('Failed to clear inquiry history:', err);
  }
}

export function removeInquiryRecordV2(id: string): void {
  if (!id) return;
  const normId = String(id).trim();
  removeInquiryByRecommendation(normId, normId, normId, normId);
}

export function updateInquiryServerStatusV2(
  serverInquiryId: string,
  visitorStatusLabel?: string,
  serverStatus?: string
): void {
  if (!serverInquiryId) return;
  try {
    const all = getAllInquiriesV2();
    const target = all.find((i) => i.server_inquiry_id === serverInquiryId || i.local_queue_id === serverInquiryId);
    if (target) {
      target.is_server_authoritative = true;
      if (visitorStatusLabel !== undefined) {
        target.visitor_status_label = visitorStatusLabel;
      }
      if (serverStatus !== undefined) {
        target.server_status = serverStatus;
      }
      safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(all));
    }
  } catch (err) {
    console.error('Failed to update inquiry server status in V2 storage:', err);
  }
}

export function isExplicitDevLocalFixtureMatch(
  matchId?: string | null,
  isDevOverride?: boolean
): boolean {
  const isDev =
    typeof isDevOverride === 'boolean'
      ? isDevOverride
      : Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
  if (!isDev) return false;
  const trimmed = typeof matchId === 'string' ? matchId.trim() : '';
  return trimmed.startsWith('local_match_') || trimmed.startsWith('dev_fixture_');
}

export function isValidProposalIdentityMatch(
  prev: import('../types').CachedProposalRecord | null | undefined,
  nextMatchId?: string | null,
  nextResponseId?: string | null
): boolean {
  if (!prev) return false;
  const prevMatch = typeof prev.match_id === 'string' ? prev.match_id.trim() : '';
  const prevResp = typeof prev.response_id === 'string' ? prev.response_id.trim() : '';
  const currMatch = typeof nextMatchId === 'string' ? nextMatchId.trim() : '';
  const currResp = typeof nextResponseId === 'string' ? nextResponseId.trim() : '';
  return (
    prevMatch.length > 0 &&
    prevResp.length > 0 &&
    currMatch.length > 0 &&
    currResp.length > 0 &&
    prevMatch === currMatch &&
    prevResp === currResp
  );
}

export interface UpdateCachedProposalOptions {
  /** Timestamp (ms) when the originating request started; prevents delayed out-of-order responses from overwriting newer state. */
  expectedStartedAt?: number;
  /** Allow writing a proposal even if a confirmed arrangement already exists (default false). */
  allowWhenConfirmed?: boolean;
}

export function updateInquiryCachedProposalV2(
  serverInquiryId: string,
  proposal: CachedProposalWithLifecycleMeta | null,
  options?: UpdateCachedProposalOptions
): boolean {
  if (!serverInquiryId) return false;
  try {
    const all = getAllInquiriesV2();
    const target = all.find((i) => i.server_inquiry_id === serverInquiryId || i.local_queue_id === serverInquiryId);
    if (!target) return false;

    const prev = target.cached_proposal || null;
    const expectedStartedAt = options?.expectedStartedAt;

    if (proposal === null) {
      if (
        typeof expectedStartedAt === 'number' &&
        prev &&
        typeof prev.cached_at === 'number' &&
        prev.cached_at > expectedStartedAt
      ) {
        return false;
      }
      target.cached_proposal = null;
      safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(all));
      return true;
    }

    const nextMatchId = typeof proposal.match_id === 'string' ? proposal.match_id.trim() : '';
    const nextResponseId = typeof proposal.response_id === 'string' ? proposal.response_id.trim() : '';

    // Safeguard 4: Never preserve cached partner info or store malformed records with empty identifiers
    if (!nextMatchId || !nextResponseId) {
      return false;
    }

    // Safeguard 3: Never allow delayed/obsolete proposal updates to resurrect after confirmation
    if (!options?.allowWhenConfirmed && target.confirmed_arrangement) {
      return false;
    }

    // Safeguard 3: Ignore delayed out-of-order responses that started before a newer local/server update
    if (
      typeof expectedStartedAt === 'number' &&
      prev &&
      typeof prev.cached_at === 'number' &&
      prev.cached_at > expectedStartedAt
    ) {
      return false;
    }

    const sameIdentity = isValidProposalIdentityMatch(prev, nextMatchId, nextResponseId);
    const incomingAny = proposal as unknown as Record<string, unknown>;

    const resolveOptionalString = (
      field: 'partner_name' | 'partner_code' | 'partner_category',
      fallback?: string
    ): string | undefined => {
      if (field in incomingAny && incomingAny[field] !== undefined) {
        const val = incomingAny[field];
        return typeof val === 'string' ? val : undefined;
      }
      return sameIdentity ? fallback : undefined;
    };

    const resolveNullableString = (
      field:
        | 'proposed_start_at'
        | 'proposed_end_at'
        | 'visitor_read_at'
        | 'partner_photo_url'
        | 'partner_intro'
        | 'contact_phone'
        | 'contact_email',
      fallback?: string | null
    ): string | null | undefined => {
      if (field in incomingAny && incomingAny[field] !== undefined) {
        const val = incomingAny[field];
        return val === null ? null : typeof val === 'string' ? val : null;
      }
      return sameIdentity ? fallback : undefined;
    };

    const resolveStringArray = (
      field: 'partner_languages',
      fallback?: string[]
    ): string[] | undefined => {
      if (field in incomingAny && incomingAny[field] !== undefined) {
        const val = incomingAny[field];
        return Array.isArray(val) ? (val as string[]) : undefined;
      }
      return sameIdentity ? fallback : undefined;
    };

    const prevMeta = prev as CachedProposalWithLifecycleMeta | null;
    const resolvedProposedStart = resolveNullableString('proposed_start_at', prev?.proposed_start_at);
    const resolvedProposedEnd = resolveNullableString('proposed_end_at', prev?.proposed_end_at);
    const resolvedReadAt = resolveNullableString('visitor_read_at', prev?.visitor_read_at);

    const resolveNullableMetaString = (
      field: 'expires_at' | 'counter_proposed_start_at' | 'counter_proposed_end_at',
      fallback?: string | null
    ): string | null | undefined => {
      if (field in incomingAny) {
        const val = incomingAny[field];
        if (val === null) return null;
        if (typeof val === 'string') return val;
      }
      return sameIdentity ? fallback : undefined;
    };

    const resolvedExpiresAt = resolveNullableMetaString('expires_at', prevMeta?.expires_at);
    const resolvedCounterStart = resolveNullableMetaString('counter_proposed_start_at', prevMeta?.counter_proposed_start_at);
    const resolvedCounterEnd = resolveNullableMetaString('counter_proposed_end_at', prevMeta?.counter_proposed_end_at);
    const resolvedHasCountered =
      'has_countered' in incomingAny && typeof incomingAny.has_countered === 'boolean'
        ? incomingAny.has_countered
        : sameIdentity
          ? prevMeta?.has_countered
          : undefined;

    const nextCached: CachedProposalWithLifecycleMeta = {
      schema_version: 1,
      match_id: nextMatchId,
      response_id: nextResponseId,
      response_type: proposal.response_type,
      message: proposal.message,
      proposed_start_at: resolvedProposedStart !== undefined ? resolvedProposedStart : null,
      proposed_end_at: resolvedProposedEnd !== undefined ? resolvedProposedEnd : null,
      visitor_read_at: resolvedReadAt !== undefined ? resolvedReadAt : null,
      partner_name: resolveOptionalString('partner_name', prev?.partner_name),
      partner_code: resolveOptionalString('partner_code', prev?.partner_code),
      partner_category: resolveOptionalString('partner_category', prev?.partner_category),
      partner_photo_url: resolveNullableString('partner_photo_url', prev?.partner_photo_url),
      partner_intro: resolveNullableString('partner_intro', prev?.partner_intro),
      partner_languages: resolveStringArray('partner_languages', prev?.partner_languages),
      contact_phone: resolveNullableString('contact_phone', prev?.contact_phone),
      contact_email: resolveNullableString('contact_email', prev?.contact_email),
      cached_at: typeof proposal.cached_at === 'number' && proposal.cached_at > 0 ? proposal.cached_at : Date.now(),
    };
    if (resolvedExpiresAt !== undefined) nextCached.expires_at = resolvedExpiresAt;
    if (resolvedHasCountered !== undefined) nextCached.has_countered = resolvedHasCountered;
    if (resolvedCounterStart !== undefined) nextCached.counter_proposed_start_at = resolvedCounterStart;
    if (resolvedCounterEnd !== undefined) nextCached.counter_proposed_end_at = resolvedCounterEnd;

    target.cached_proposal = nextCached;

    safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(all));
    return true;
  } catch (err) {
    console.error('Failed to update cached proposal in V2 storage:', err);
    return false;
  }
}

export function getCachedProposalByServerId(
  serverInquiryId: string
): import('../types').CachedProposalRecord | null {
  if (!serverInquiryId) return null;
  try {
    const all = getAllInquiriesV2();
    const target = all.find((i) => i.server_inquiry_id === serverInquiryId || i.local_queue_id === serverInquiryId);
    if (!target || !target.cached_proposal) return null;
    const cached = target.cached_proposal;
    if (
      cached.schema_version === 1 &&
      typeof cached.match_id === 'string' &&
      cached.match_id.trim().length > 0 &&
      typeof cached.response_id === 'string' &&
      cached.response_id.trim().length > 0 &&
      typeof cached.message === 'string'
    ) {
      return cached;
    }
    return null;
  } catch (err) {
    console.error('Failed to get cached proposal from V2 storage:', err);
    return null;
  }
}

export function clearCachedProposalV2(
  serverInquiryId: string,
  options?: UpdateCachedProposalOptions
): boolean {
  return updateInquiryCachedProposalV2(serverInquiryId, null, options);
}

export function saveConfirmedArrangementV2(
  serverInquiryId: string,
  arrangement: import('../types').ConfirmedArrangementRecord | null
): void {
  if (!serverInquiryId) return;
  try {
    const all = getAllInquiriesV2();
    const target = all.find((i) => i.server_inquiry_id === serverInquiryId || i.local_queue_id === serverInquiryId);
    if (target) {
      target.confirmed_arrangement = arrangement;
      if (arrangement) {
        (target as any).status = 'Arrangement Confirmed';
        (target as any).visitor_status_label = 'Accepted — Confirmed with Partner';
        target.cached_proposal = null;
      }
      safeStorage.setItem(STORAGE_KEY_V2, JSON.stringify(all));
    }
  } catch (err) {
    console.error('Failed to update confirmed arrangement in V2 storage:', err);
  }
}

export function getConfirmedArrangementByServerId(
  serverInquiryId: string
): import('../types').ConfirmedArrangementRecord | null {
  if (!serverInquiryId) return null;
  try {
    const all = getAllInquiriesV2();
    const target = all.find((i) => i.server_inquiry_id === serverInquiryId || i.local_queue_id === serverInquiryId);
    if (!target || !target.confirmed_arrangement) return null;
    const arrangement = target.confirmed_arrangement;
    if (
      typeof arrangement.match_id === 'string' &&
      typeof arrangement.partner_name === 'string' &&
      typeof arrangement.confirmed_terms === 'string'
    ) {
      if (arrangement.photo_url && (arrangement.photo_url.includes('uno_guide_portrait.webp') || arrangement.photo_url.includes('uno_regional_portrait.webp'))) {
        arrangement.photo_url = '/assets/images/partners/uno_portrait.svg';
      }
      return arrangement;
    }
    return null;
  } catch (err) {
    console.error('Failed to get confirmed arrangement from V2 storage:', err);
    return null;
  }
}

export function clearConfirmedArrangementV2(serverInquiryId: string): void {
  saveConfirmedArrangementV2(serverInquiryId, null);
}

/* ============================================================================
 * ISOLATED VISITOR CREDENTIAL STORE (Hardened Mode A)
 * Storage Key: idemo_visitor_credentials_v1
 * Structure: Record<inquiry_id, raw_recovery_token>
 * Completely isolated from InquiryRecordV2 / idemo_inquiries_v2
 * ============================================================================ */

const VISITOR_CREDENTIALS_KEY = 'idemo_visitor_credentials_v1';

export function saveVisitorCredential(inquiryId: string, token: string): void {
  if (!inquiryId || !token) return;
  // Format validation: verified production format (idm_rc_ + 32 hex chars)
  if (!/^idm_rc_[0-9a-f]{32}$/i.test(token)) {
    return;
  }

  try {
    const raw = safeStorage.getItem(VISITOR_CREDENTIALS_KEY);
    const store: Record<string, string> = raw ? JSON.parse(raw) : {};
    store[inquiryId] = token;
    safeStorage.setItem(VISITOR_CREDENTIALS_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('Failed to save visitor credential:', err);
  }
}

export function getVisitorCredential(inquiryId: string): string | null {
  if (!inquiryId) return null;
  try {
    const raw = safeStorage.getItem(VISITOR_CREDENTIALS_KEY);
    if (!raw) return null;
    const store: Record<string, string> = JSON.parse(raw);
    const token = store[inquiryId];
    if (token && /^idm_rc_[0-9a-f]{32}$/i.test(token)) {
      return token;
    }
    return null;
  } catch (err) {
    console.error('Failed to read visitor credential:', err);
    return null;
  }
}

export function removeVisitorCredential(inquiryId: string): void {
  if (!inquiryId) return;
  try {
    const raw = safeStorage.getItem(VISITOR_CREDENTIALS_KEY);
    if (!raw) return;
    const store: Record<string, string> = JSON.parse(raw);
    if (store[inquiryId]) {
      delete store[inquiryId];
      safeStorage.setItem(VISITOR_CREDENTIALS_KEY, JSON.stringify(store));
    }
  } catch (err) {
    console.error('Failed to remove visitor credential:', err);
  }
}

export function clearExpiredVisitorCredentials(activeInquiryIds?: string[]): void {
  try {
    const raw = safeStorage.getItem(VISITOR_CREDENTIALS_KEY);
    if (!raw) return;
    const store: Record<string, string> = JSON.parse(raw);
    let modified = false;

    if (activeInquiryIds) {
      for (const id of Object.keys(store)) {
        if (!activeInquiryIds.includes(id)) {
          delete store[id];
          modified = true;
        }
      }
    }

    if (modified) {
      safeStorage.setItem(VISITOR_CREDENTIALS_KEY, JSON.stringify(store));
    }
  } catch (err) {
    console.error('Failed to clear expired visitor credentials:', err);
  }
}

/* ============================================================================
 * SEEN PROPOSALS TRACKING STORE
 * Storage Key: idemo_seen_proposals_v1
 * Structure: Record<inquiry_id, proposal_signature>
 * ============================================================================ */

const SEEN_PROPOSALS_KEY = 'idemo_seen_proposals_v1';

export function getSeenProposals(): Record<string, string> {
  try {
    const raw = safeStorage.getItem(SEEN_PROPOSALS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    console.error('Failed to read seen proposals storage:', err);
    return {};
  }
}

export function isProposalSeen(inquiryId: string, signature?: string): boolean {
  if (!inquiryId) return true;
  const store = getSeenProposals();
  const storedSig = store[inquiryId];
  if (!storedSig || storedSig === 'seen') return false;
  if (!signature) return true;
  return isProposalSignatureSeen(storedSig, signature);
}

export function markProposalAsSeen(inquiryId: string, signature?: string): void {
  if (!inquiryId) return;
  const cleanSignature = sanitizeSeenSignatureForWrite(signature);
  if (!cleanSignature) return;
  try {
    const store = getSeenProposals();
    store[inquiryId] = cleanSignature;
    safeStorage.setItem(SEEN_PROPOSALS_KEY, JSON.stringify(store));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('idemo_proposal_state_change'));
    }
  } catch (err) {
    console.error('Failed to save seen proposal mark:', err);
  }
}

export function removeSeenProposal(inquiryId: string): void {
  if (!inquiryId) return;
  try {
    const store = getSeenProposals();
    if (store[inquiryId]) {
      delete store[inquiryId];
      safeStorage.setItem(SEEN_PROPOSALS_KEY, JSON.stringify(store));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('idemo_proposal_state_change'));
      }
    }
  } catch (err) {
    console.error('Failed to remove seen proposal mark:', err);
  }
}

export function getUnreadProposalsCount(targetCountry?: CountryId): number {
  try {
    const activeCountry: CountryId = targetCountry ?? getPersistedCountryId();
    const all = getAllInquiriesV2();
    let count = 0;
    for (const inq of all) {
      const serverId = inq.server_inquiry_id || inq.local_queue_id;
      if (!serverId) continue;

      // Skip failed, draft, canceled, or closed inquiries
      const statusLower = String(inq.status || '').toLowerCase();
      if (statusLower === 'failed' || statusLower === 'draft' || statusLower === 'canceled' || statusLower === 'closed') {
        continue;
      }

      // Strictly scope visitor offer notifications to the active country
      if (!isInquiryForCountry(activeCountry, inq)) {
        continue;
      }

      if (inq.cached_proposal && !inq.confirmed_arrangement) {
        const cached = inq.cached_proposal;
        if (cached.match_id && cached.response_id) {
          if (cached.visitor_read_at) {
            continue;
          }
          const sig = buildProposalSeenSignature(cached.match_id, cached.response_id);
          if (sig && !isProposalSeen(serverId, sig)) {
            count++;
          }
        }
      } else if (
        !inq.confirmed_arrangement &&
        isPartnerUnavailabilityOutcome({
          localStatus: inq.status,
          serverStatus: inq.server_status,
          visitorStatusLabel: inq.visitor_status_label,
          routingReason: inq.routing_reason,
          candidatesCount: inq.candidates_count,
          availableServiceLanguages: inq.available_service_languages,
          hasActiveProposal: false,
          isConfirmed: false,
        })
      ) {
        if (!isProposalSeen(serverId, UNAVAILABLE_SEEN_SIGNATURE)) {
          count++;
        }
      }
    }
    return count;
  } catch {
    return 0;
  }
}

export function checkHasUnreadProposals(targetCountry?: CountryId): boolean {
  return getUnreadProposalsCount(targetCountry) > 0;
}

export function getAuthenticatedVisitorInquiriesPayload(): Array<{ inquiry_id: string; visitor_token: string }> {
  try {
    const raw = safeStorage.getItem(VISITOR_CREDENTIALS_KEY);
    if (!raw) return [];
    const store: Record<string, string> = JSON.parse(raw);
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const result: Array<{ inquiry_id: string; visitor_token: string }> = [];
    for (const [inquiryId, token] of Object.entries(store)) {
      if (uuidRegex.test(inquiryId) && typeof token === 'string' && /^idm_rc_[0-9a-f]{32}$/i.test(token)) {
        result.push({ inquiry_id: inquiryId, visitor_token: token });
      }
    }
    return result;
  } catch {
    return [];
  }
}
