/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { safeStorage } from './safeStorage';
import { partnerSessionStorage } from './partnerSessionStorage';
import { fetchPartnerOpportunities } from './partnerService';
import { type CountryId, findCountryConfigStrict, getPersistedCountryId } from '../config/countries';
import { inferCountryFromInquiry, isInquiryForCountry } from './destinationIsolation';
import {
  PRIVATE_ESCAPES_DEMO_STORE_KEY,
  isPrivateEscapesDevDemoEnabled,
  isUno1PrivateEscapesDemoActive,
} from './privateEscapesDemoAdapter';

const PARTNER_SEEN_INQUIRIES_KEY = 'idemo_partner_seen_inquiries_v1';
const PARTNER_SEEN_MESSAGES_KEY = 'idemo_partner_seen_messages_v1';
export const WHITEBOARD_SEEN_REPLIES_KEY = 'idemo_whiteboard_seen_replies_v1';
export const WHITEBOARD_SEEN_CHANGE_EVENT = 'idemo_whiteboard_seen_change';
export const PRIVATE_ESCAPE_SEEN_PROPOSALS_KEY = 'idemo_pe_seen_proposals_v1';
export const PRIVATE_ESCAPE_SEEN_CHANGE_EVENT = 'idemo_pe_seen_change';

export function getPartnerSeenInquiryIds(): string[] {
  try {
    const raw = safeStorage.getItem(PARTNER_SEEN_INQUIRIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function markPartnerInquiriesAsSeen(inquiryIds: string[]): void {
  try {
    const existing = new Set(getPartnerSeenInquiryIds());
    let changed = false;
    inquiryIds.forEach(rawId => {
      const id = typeof rawId === 'string' ? rawId.trim() : '';
      // Reject blank values and blanket wildcards
      if (!id || id === 'seen' || id === 'counter' || id === 'counter:') return;
      if (!existing.has(id)) {
        existing.add(id);
        changed = true;
      }
    });
    if (!changed && existing.size === 0) return;
    safeStorage.setItem(PARTNER_SEEN_INQUIRIES_KEY, JSON.stringify(Array.from(existing)));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('idemo_partner_badge_change'));
    }
  } catch (err) {
    console.debug('[IDEMO Partner Badge] Failed to save seen inquiries:', err);
  }
}

export function unmarkPartnerInquiriesAsSeen(inquiryIds: string[]): void {
  try {
    const existing = new Set(getPartnerSeenInquiryIds());
    inquiryIds.forEach(id => {
      if (id) {
        existing.delete(id);
        existing.delete(`confirmed_${id}`);
        for (const key of Array.from(existing)) {
          if (key.startsWith('counter:') && key.includes(`:${id}:`)) {
            existing.delete(key);
          }
        }
      }
    });
    safeStorage.setItem(PARTNER_SEEN_INQUIRIES_KEY, JSON.stringify(Array.from(existing)));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('idemo_partner_badge_change'));
    }
  } catch (err) {
    console.debug('[IDEMO Partner Badge] Failed to unmark seen inquiries:', err);
  }
}

export function getPartnerSeenMessageCount(partnerId: string): number {
  try {
    const raw = safeStorage.getItem(`${PARTNER_SEEN_MESSAGES_KEY}_${partnerId}`);
    return raw ? parseInt(raw, 10) : 0;
  } catch {
    return 0;
  }
}

export function markPartnerMessagesAsSeen(partnerId: string, currentCount: number): void {
  try {
    safeStorage.setItem(`${PARTNER_SEEN_MESSAGES_KEY}_${partnerId}`, String(currentCount));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('idemo_partner_badge_change'));
    }
  } catch (err) {
    console.debug('[IDEMO Partner Badge] Failed to mark messages seen:', err);
  }
}

function resolveInquiryCountryIsoTag(inq: any): string {
  const direct = String(inq?.country_code || inq?.countryCode || '').trim().toUpperCase();
  if (direct) {
    const cfg = findCountryConfigStrict(direct);
    if (cfg?.countryCode) return cfg.countryCode.toUpperCase();
    if (direct === 'ZZ') return 'ZZ';
  }
  const inferred = inferCountryFromInquiry(inq);
  if (inferred) {
    const cfg = findCountryConfigStrict(inferred);
    if (cfg?.countryCode) return cfg.countryCode.toUpperCase();
  }
  return '';
}

function resolvePartnerCounterServerVersion(inq: any): string {
  const candidates = [
    inq?.counterResponseId,
    inq?.counter_response_id,
    inq?.counterProposal?.responseId,
    inq?.counterProposal?.response_id,
    inq?.counterProposal?.updatedAt,
    inq?.counterProposal?.updated_at,
    inq?.counterProposal?.proposedStartAt,
    inq?.counterProposal?.proposed_start_at,
    inq?.counterUpdatedAt,
    inq?.counter_updated_at,
    inq?.updatedAt,
    inq?.updated_at,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) {
      return c.trim();
    }
  }
  return '';
}

/**
 * Helper to compute the badge tracking key for an inquiry.
 * - Confirmed inquiries: `confirmed_${baseId}` (explicit Partner Acknowledgement required).
 * - Visitor counter-proposals: `counter:${countryIso}:${baseId}:${serverVersion}` when country and
 *   stable server-origin version/timestamp/ID are present; returns '' when missing version so a
 *   missing version NEVER acts as a wildcard or clears a later counter.
 * - Initial dispatches: `${baseId}`.
 */
export function getPartnerInquiryBadgeKey(inq: any): string {
  const baseId = String(inq?.id || inq?.inquiryId || inq?.local_queue_id || inq?.matchId || '').trim();
  if (!baseId) return '';
  const isConfirmed = Boolean(
    inq?.visitorConfirmed === true ||
    inq?.status === 'Confirmed by Traveler' ||
    inq?.status === 'Arrangement Confirmed' ||
    inq?.status === 'selected' ||
    inq?.matchStatus === 'selected' ||
    inq?.rawMatchStatus === 'selected' ||
    inq?.inquiryStatus === 'confirmed'
  );
  if (isConfirmed) {
    return `confirmed_${baseId}`;
  }
  const isCounter = Boolean(
    inq?.matchStatus === 'counter_by_visitor' ||
    inq?.rawMatchStatus === 'counter_by_visitor'
  );
  if (isCounter) {
    const countryIso = resolveInquiryCountryIsoTag(inq);
    const version = resolvePartnerCounterServerVersion(inq);
    if (!countryIso || !version) {
      // Missing country or server-origin version must NEVER produce a wildcard seen key
      return '';
    }
    return `counter:${countryIso}:${baseId}:${version}`;
  }
  return baseId;
}

/**
 * Check if the currently authenticated partner has any unseen opportunities or inquiries
 */
export function checkPartnerHasUnseenInquiries(activeInquiryIds: string[]): boolean {
  if (!partnerSessionStorage.hasActiveSession() || activeInquiryIds.length === 0) {
    return false;
  }
  const seen = new Set(getPartnerSeenInquiryIds());
  return activeInquiryIds.some(id => !seen.has(id));
}

function getAssignedRecIdsForPartner(partnerId?: string | null): Set<string> {
  const recIds = new Set<string>();
  if (!partnerId) return recIds;
  if (partnerId.toLowerCase() === '556035b0-8926-42c9-8cb9-2bb83b67c795') {
    recIds.add('12');
    recIds.add('5c4826be-cca5-4128-a546-c6e045f594a2');
  }
  try {
    const raw = safeStorage.getItem(`idemo_partner_assigned_recs_${partnerId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.recId) recIds.add(String(item.recId));
          if (typeof item === 'string') recIds.add(item);
        }
      }
    }
  } catch {}
  return recIds;
}

function getClearedPortalInquiryIds(): Set<string> {
  try {
    const raw = safeStorage.getItem('idemo_cleared_portal_inquiry_ids');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed.map(String));
    }
  } catch {}
  return new Set();
}

/**
 * Mark active inquiries for the currently authenticated partner strictly within the active country
 * as seen. Never marks foreign-country inquiries, unacknowledged confirmations, or unopened
 * visitor counter-proposals as seen.
 */
export function markAllActivePartnerInquiriesSeen(targetCountry?: CountryId): void {
  try {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session || !session.partnerId) return;
    const activeCountry: CountryId = targetCountry ?? getPersistedCountryId();
    const partnerIdLower = session.partnerId.toLowerCase();
    const codeLower = (session.publicCode || '').toLowerCase();
    const nameLower = (session.name || '').toLowerCase();
    const assignedRecIds = getAssignedRecIdsForPartner(session.partnerId);
    const activeIds: string[] = [];

    const rawInq = safeStorage.getItem('idemo_portal_inquiries');
    if (rawInq) {
      const inqs = JSON.parse(rawInq);
      if (Array.isArray(inqs)) {
        for (const inq of inqs) {
          // Strict country filter matching checkPartnerHasAnyUnseenBadge (AUD-021)
          if (!isInquiryForCountry(activeCountry, inq)) continue;

          const pId = (inq.partnerId || '').toLowerCase();
          const pName = (inq.partnerName || '').toLowerCase();
          const recMatch = inq.recId && assignedRecIds.has(String(inq.recId));
          if (pId === partnerIdLower || (codeLower && pId === codeLower) || (nameLower && pName === nameLower) || recMatch) {
            const id = String(inq.id || inq.inquiryId || inq.local_queue_id || '').trim();
            const isConfirmed = Boolean(
              inq.visitorConfirmed === true ||
              inq.status === 'Confirmed by Traveler' ||
              inq.status === 'Arrangement Confirmed' ||
              inq.status === 'selected' ||
              inq.matchStatus === 'selected' ||
              inq.rawMatchStatus === 'selected' ||
              inq.inquiryStatus === 'confirmed'
            );
            const isCounter = Boolean(
              inq.matchStatus === 'counter_by_visitor' ||
              inq.rawMatchStatus === 'counter_by_visitor'
            );
            if (id) {
              if (isConfirmed) {
                // Only mark confirmed_<id> as seen if the Partner has explicitly acknowledged the confirmation
                if (inq.partnerAcknowledgedConfirmation) {
                  const badgeKey = getPartnerInquiryBadgeKey(inq);
                  if (badgeKey) activeIds.push(badgeKey);
                }
              } else if (!isCounter) {
                // Never bulk-clear unopened visitor counter-offers (AUD-017)
                activeIds.push(id);
              }
            }
          }
        }
      }
    }

    const rawV2 = safeStorage.getItem('idemo_inquiries_v2');
    if (rawV2) {
      const v2List = JSON.parse(rawV2);
      if (Array.isArray(v2List)) {
        for (const vInq of v2List) {
          // Strict country filter matching checkPartnerHasAnyUnseenBadge (AUD-021)
          if (!isInquiryForCountry(activeCountry, vInq)) continue;

          const recId = String(vInq.recommendation_id || '');
          const dbId = String(vInq.recommendation_db_id || '');
          if (assignedRecIds.has(recId) || (dbId && assignedRecIds.has(dbId))) {
            const vId = vInq.server_inquiry_id || vInq.local_queue_id;
            if (vId) {
              activeIds.push(vId);
              if (vInq.local_queue_id) activeIds.push(vInq.local_queue_id);
            }
          }
        }
      }
    }

    if (activeIds.length > 0) {
      markPartnerInquiriesAsSeen(activeIds);
    }
  } catch (err) {
    console.debug('[IDEMO Partner Badge] markAllActivePartnerInquiriesSeen error:', err);
  }
}

/**
 * Background inquiry synchronization for authenticated partners
 */
export async function refreshPartnerOpportunitiesBackground(): Promise<boolean> {
  try {
    if (!partnerSessionStorage.hasActiveSession()) {
      return false;
    }
    const session = partnerSessionStorage.getPartnerSession();
    if (!session || !session.partnerId) return false;

    const [newOppsRes, activeOppsRes] = await Promise.all([
      fetchPartnerOpportunities('new'),
      fetchPartnerOpportunities('active'),
    ]);

    const combined: any[] = [];
    const seen = new Set<string>();
    if (newOppsRes.success && newOppsRes.opportunities) {
      for (const o of newOppsRes.opportunities) {
        const k = o.match_id || o.inquiry_id;
        if (!seen.has(k)) { seen.add(k); combined.push(o); }
      }
    }
    if (activeOppsRes.success && activeOppsRes.opportunities) {
      for (const o of activeOppsRes.opportunities) {
        const k = o.match_id || o.inquiry_id;
        if (!seen.has(k)) { seen.add(k); combined.push(o); }
      }
    }

    if (combined.length > 0) {
      const partnerIdLower = session.partnerId.toLowerCase();
      const rawInq = safeStorage.getItem('idemo_portal_inquiries');
      const existingInqs: any[] = rawInq ? JSON.parse(rawInq) : [];
      const existingMap = new Map<string, any>();
      existingInqs.forEach(inq => {
        const key = inq.id || inq.inquiryId || inq.local_queue_id || inq.match_id || inq.matchId;
        if (key) existingMap.set(key, inq);
      });

      let changed = false;
      for (const opp of combined) {
        const key = opp.match_id || opp.inquiry_id;
        if (!key) continue;
        const isConfirmedOnServer = opp.match_status === 'selected' || opp.inquiry_status === 'confirmed';
        const existing = existingMap.get(key) || existingInqs.find(i => i.inquiryId === opp.inquiry_id || i.matchId === opp.match_id);

        if (!existing) {
          const inferredCountry = inferCountryFromInquiry({
            country_code: (opp as any).country_code,
            recommendation_id: opp.recommendation_id,
            recommendation_title: opp.recommendation_title,
          });
          const resolvedCfg = inferredCountry ? findCountryConfigStrict(inferredCountry) : null;
          if (!resolvedCfg) continue;
          existingMap.set(key, {
            id: key,
            matchId: opp.match_id,
            inquiryId: opp.inquiry_id,
            recId: opp.recommendation_id,
            recTitle: opp.recommendation_title,
            country_id: resolvedCfg.id,
            country_code: resolvedCfg.countryCode,
            partnerId: partnerIdLower,
            matchStatus: opp.match_status || 'dispatched',
            rawMatchStatus: opp.match_status || 'dispatched',
            inquiryStatus: opp.inquiry_status || 'Active',
            status: isConfirmedOnServer ? 'Confirmed by Traveler' : (opp.inquiry_status || 'Active'),
            visitorConfirmed: isConfirmedOnServer,
            visitorConfirmedAt: isConfirmedOnServer ? Date.now() : undefined,
            visitorName: opp.visitor_contact?.visitor_name || 'Verified Traveler',
            query: opp.visitor_notes || 'Traveler requested direct partner assistance via IDEMO dispatch.',
            createdAt: opp.created_at || new Date().toISOString(),
            requestedStartAt: opp.requested_start_at,
            requestedEndAt: opp.requested_end_at,
          });
          changed = true;
        } else {
          const wasConfirmed = Boolean(
            existing.visitorConfirmed === true ||
            existing.status === 'Confirmed by Traveler' ||
            existing.matchStatus === 'selected' ||
            existing.inquiryStatus === 'confirmed'
          );
          if (isConfirmedOnServer && !wasConfirmed) {
            existing.status = 'Confirmed by Traveler';
            existing.matchStatus = 'selected';
            existing.rawMatchStatus = 'selected';
            existing.inquiryStatus = 'confirmed';
            existing.visitorConfirmed = true;
            existing.visitorConfirmedAt = Date.now();
            changed = true;
          } else if (opp.match_status && opp.match_status !== existing.matchStatus && !wasConfirmed) {
            existing.matchStatus = opp.match_status;
            existing.rawMatchStatus = opp.match_status;
            existing.inquiryStatus = opp.inquiry_status || existing.inquiryStatus;
            changed = true;
          }
        }
      }

      if (changed) {
        safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(Array.from(existingMap.values())));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('idemo_partner_badge_change'));
          window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
        }
        return true;
      }
    }
    return false;
  } catch (err) {
    console.debug('[IDEMO Partner Badge] Background sync error:', err);
    return false;
  }
}

/**
 * Check whether any unseen visitor inquiries exist for the currently authenticated partner
 * within the currently active country.
 *
 * Strict IDEMO Red Dot Rule (applies to Serbia, Montenegro, Croatia, Hungary):
 * - NEVER triggers when no partner session is logged in.
 * - NEVER leaks across countries (only inquiries belonging to activeCountry count).
 * - ONLY triggers for genuine incoming visitor inquiries (or unacknowledged traveler
 *   confirmations of an inquiry per Principle 41 Stage 4) — never for non-inquiry messages.
 */
export function checkAnyPartnerUnseenBadge(targetCountry?: CountryId): boolean {
  try {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session || !session.partnerId) {
      return false;
    }

    const activeCountry: CountryId = targetCountry ?? getPersistedCountryId();
    const partnerIdLower = session.partnerId.toLowerCase();
    const codeLower = (session.publicCode || '').toLowerCase();
    const nameLower = (session.name || '').toLowerCase();
    const assignedRecIds = getAssignedRecIdsForPartner(session.partnerId);
    const clearedIds = getClearedPortalInquiryIds();
    const seen = new Set(getPartnerSeenInquiryIds());
    const activeBadgeKeys: string[] = [];

    // 1. Check partner inquiries in idemo_portal_inquiries (strictly scoped to active partner + active country)
    const rawInq = safeStorage.getItem('idemo_portal_inquiries');
    if (rawInq) {
      const inqs = JSON.parse(rawInq);
      if (Array.isArray(inqs)) {
        for (const inq of inqs) {
          const baseId = inq.id || inq.inquiryId || inq.local_queue_id;
          if (!baseId || ['INQ-2001', 'INQ-2002', 'INQ-2003', 'INQ-2004'].includes(String(baseId))) continue;
          if (clearedIds.has(String(baseId))) continue;

          // Strict country isolation: foreign-country inquiries NEVER trigger the red dot
          if (!isInquiryForCountry(activeCountry, inq)) continue;

          const pId = (inq.partnerId || '').toLowerCase();
          const pName = (inq.partnerName || '').toLowerCase();

          const matchesPartner =
            pId === partnerIdLower ||
            (codeLower && pId === codeLower) ||
            (nameLower && pName === nameLower) ||
            Boolean(inq.recId && assignedRecIds.has(String(inq.recId)));

          if (matchesPartner) {
            const isConfirmedByVisitor = Boolean(
              inq.visitorConfirmed === true ||
              inq.status === 'Confirmed by Traveler' ||
              inq.status === 'Arrangement Confirmed' ||
              inq.status === 'selected' ||
              inq.matchStatus === 'selected' ||
              inq.rawMatchStatus === 'selected' ||
              inq.inquiryStatus === 'confirmed'
            );
            const isCounter =
              inq.matchStatus === 'counter_by_visitor' ||
              inq.rawMatchStatus === 'counter_by_visitor';
            const isClosed =
              inq.status === 'Completed' ||
              inq.status === 'Answered / Completed' ||
              inq.status === 'Declined' ||
              inq.status === 'closed' ||
              inq.status === 'canceled' ||
              inq.status === 'Released' ||
              inq.matchStatus === 'not_selected' ||
              inq.matchStatus === 'declined';
            const isAcceptedPendingVisitor =
              !isConfirmedByVisitor &&
              (inq.status === 'Locked / Accepted' ||
                inq.status === 'Alternative Proposed' ||
                inq.status === 'accepted' ||
                inq.status === 'responded' ||
                inq.matchStatus === 'responded');

            if (isConfirmedByVisitor && !inq.partnerAcknowledgedConfirmation) {
              const badgeKey = getPartnerInquiryBadgeKey(inq);
              if (badgeKey) activeBadgeKeys.push(badgeKey);
            } else if (isCounter) {
              // Counter-proposals use a response-scoped key (`counter:<iso>:<id>:<version>`).
              // Missing version fails safe as unread (never swallowed by initial dispatch or wildcard).
              const counterKey = getPartnerInquiryBadgeKey(inq);
              if (!counterKey) {
                return true;
              }
              activeBadgeKeys.push(counterKey);
            } else if (!isClosed && !isAcceptedPendingVisitor && !isConfirmedByVisitor) {
              activeBadgeKeys.push(String(baseId));
            }
          }
        }
      }
    }

    // 2. Also check submitted idemo_inquiries_v2 records assigned to this partner in the active country
    // (only submitted inquiries awaiting partner response — never drafts, failed, or other-country inquiries)
    const rawV2 = safeStorage.getItem('idemo_inquiries_v2');
    if (rawV2) {
      const v2List = JSON.parse(rawV2);
      if (Array.isArray(v2List)) {
        for (const vInq of v2List) {
          const vId = vInq.server_inquiry_id || vInq.local_queue_id;
          if (!vId || clearedIds.has(String(vId))) continue;
          if (vInq.status !== 'submitted') continue;
          if (!isInquiryForCountry(activeCountry, vInq)) continue;

          const recId = String(vInq.recommendation_id || '');
          const dbId = String(vInq.recommendation_db_id || '');
          const matchesRec = assignedRecIds.has(recId) || (dbId && assignedRecIds.has(dbId));

          if (matchesRec && !vInq.cached_proposal && !vInq.confirmed_arrangement) {
            activeBadgeKeys.push(String(vId));
          }
        }
      }
    }

    // 3. Check Private Escapes partner inquiries awaiting hotel response (Direction 1)
    //    or unacknowledged visitor confirmations (Stage 4), strictly scoped to active partner + active country.
    const activeCountryCode = findCountryConfigStrict(activeCountry)?.countryCode || '';

    const rawPeAttention = activeCountryCode ? safeStorage.getItem('idemo_pe_partner_attention_v1') : null;
    if (rawPeAttention) {
      const peItems = JSON.parse(rawPeAttention);
      if (Array.isArray(peItems)) {
        for (const item of peItems) {
          const itemCountry = String(item?.country_code || '').toUpperCase();
          const itemPartner = String(item?.partner_key || '').toLowerCase();
          if (itemCountry !== activeCountryCode) continue;
          if (itemPartner !== partnerIdLower && (!codeLower || itemPartner !== codeLower)) continue;
          const id = String(item?.inquiry_id || '');
          if (!id) continue;
          if (item.status === 'visitor_confirmed' && !item.partner_acknowledged_at) {
            return true;
          }
          if (item.status === 'submitted') {
            return true;
          }
        }
      }
    }

    if (
      activeCountryCode &&
      import.meta.env?.DEV &&
      isPrivateEscapesDevDemoEnabled() &&
      isUno1PrivateEscapesDemoActive(session.partnerId || session.publicCode, activeCountryCode)
    ) {
      const rawDemoPe = safeStorage.getItem(PRIVATE_ESCAPES_DEMO_STORE_KEY);
      if (rawDemoPe) {
        const parsedDemo = JSON.parse(rawDemoPe);
        if (parsedDemo && Array.isArray(parsedDemo.inquiries)) {
          const hasPendingPe = parsedDemo.inquiries.some(
            (inq: any) =>
              String(inq?.country_code || '').toUpperCase() === activeCountryCode &&
              (inq.status === 'submitted' || (inq.status === 'visitor_confirmed' && !inq.partner_acknowledged_at))
          );
          if (hasPendingPe) return true;
        }
      }
    }

    return activeBadgeKeys.some(id => !seen.has(id));
  } catch {
    return false;
  }
}

/* ============================================================================
 * Package 3B Shared Pure Helpers (AUD-017, AUD-019, AUD-020)
 * Kept in existing partnerBadgeStorage.ts without creating extra files.
 * ============================================================================ */

function normalizeLivePublicCountryIso(countryInput?: string | null): string | null {
  const raw = typeof countryInput === 'string' ? countryInput.trim() : '';
  if (!raw) return null;
  const upper = raw.toUpperCase();
  if (upper === 'ZZ' || upper === 'ZEDLAND') return null;
  const cfg = findCountryConfigStrict(raw);
  if (!cfg) return null;
  if (cfg.isTestCountry === true) return null;
  if (cfg.publicLaunchStatus !== 'LIVE') return null;
  return cfg.countryCode.toUpperCase();
}

/**
 * AUD-019: Returns the existing stored OneSignal external visitor push ID ONLY when:
 *  1) Country is an authorized LIVE, non-test public country (never ZZ, draft, or unknown),
 *  2) Browser notification permission is verified as 'granted' (omitted on denied/default/unavailable),
 *  3) An existing non-empty `idemo_onesignal_external_id` is already present in storage.
 * Performs ZERO new push registration or binding.
 */
export function resolveAuthorizedVisitorPushExternalId(
  countryInput?: string | null,
  options?: {
    notificationPermission?: string | null;
    storedExternalId?: string | null;
  }
): string | null {
  const liveIso = normalizeLivePublicCountryIso(countryInput);
  if (!liveIso) return null;

  const permission =
    options && 'notificationPermission' in options
      ? options.notificationPermission
      : typeof Notification !== 'undefined'
        ? Notification.permission
        : null;
  if (permission !== 'granted') return null;

  const rawId =
    options && 'storedExternalId' in options
      ? options.storedExternalId
      : safeStorage.getItem('idemo_onesignal_external_id');
  const trimmed = typeof rawId === 'string' ? rawId.trim() : '';
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * AUD-019: Checks whether a country is eligible for visitor Whiteboard status lookup
 * (authorized LIVE non-test country only; never ZZ, draft, or unknown).
 */
export function isAuthorizedLiveWhiteboardCountry(countryInput?: string | null): boolean {
  return normalizeLivePublicCountryIso(countryInput) !== null;
}

export interface WhiteboardReplyBadgeItem {
  proposal_id?: string | null;
  status?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

/**
 * AUD-019: Builds a strict country + request + server-origin reply version key.
 * Returns null if country, requestId, or stable server-origin reply identity/version is missing
 * (missing version NEVER produces a wildcard that could silence later replies).
 */
export function buildWhiteboardReplySeenKey(
  countryCode?: string | null,
  requestId?: string | null,
  proposal?: WhiteboardReplyBadgeItem | null
): string | null {
  const iso = typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : '';
  const reqId = typeof requestId === 'string' ? requestId.trim() : '';
  const propId = typeof proposal?.proposal_id === 'string' ? proposal.proposal_id.trim() : '';
  const versionStamp =
    (typeof proposal?.updated_at === 'string' && proposal.updated_at.trim()) ||
    (typeof proposal?.created_at === 'string' && proposal.created_at.trim()) ||
    '';
  if (!iso || !reqId || !propId) return null;
  const version = versionStamp ? `${propId}@${versionStamp}` : propId;
  return `wb:${iso}:${reqId}:${version}`;
}

export function getSeenWhiteboardReplyKeys(): string[] {
  try {
    const raw = safeStorage.getItem(WHITEBOARD_SEEN_REPLIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((k): k is string => typeof k === 'string' && k.startsWith('wb:') && k.split(':').length >= 4)
      : [];
  } catch {
    return [];
  }
}

/**
 * AUD-019: Marks ONLY the specifically opened request's displayed replies as seen.
 * Never writes blank/wildcard keys and never affects other requests or future replies.
 */
export function markWhiteboardRepliesSeen(
  countryCode: string,
  requestId: string,
  proposals: ReadonlyArray<WhiteboardReplyBadgeItem>
): string[] {
  const keysToAdd: string[] = [];
  for (const prop of proposals) {
    const key = buildWhiteboardReplySeenKey(countryCode, requestId, prop);
    if (key) keysToAdd.push(key);
  }
  if (keysToAdd.length === 0) return [];
  try {
    const existing = new Set(getSeenWhiteboardReplyKeys());
    let changed = false;
    for (const k of keysToAdd) {
      if (!existing.has(k)) {
        existing.add(k);
        changed = true;
      }
    }
    if (changed) {
      safeStorage.setItem(WHITEBOARD_SEEN_REPLIES_KEY, JSON.stringify(Array.from(existing)));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(WHITEBOARD_SEEN_CHANGE_EVENT));
      }
    }
    return keysToAdd;
  } catch {
    return [];
  }
}

/**
 * AUD-019: Counts unread Whiteboard partner replies for a single request in the active country.
 * A reply with a missing server-origin proposal_id fails safe as unread and cannot be cleared by wildcards.
 */
export function countUnreadWhiteboardRepliesForRequest(
  countryCode: string,
  requestId: string,
  proposals: ReadonlyArray<WhiteboardReplyBadgeItem>,
  seenSetOverride?: ReadonlySet<string>
): number {
  if (!Array.isArray(proposals) || proposals.length === 0) return 0;
  const seen = seenSetOverride ?? new Set(getSeenWhiteboardReplyKeys());
  let unread = 0;
  for (const prop of proposals) {
    const status = String(prop?.status || '').toLowerCase();
    if (status === 'withdrawn' || status === 'cancelled' || status === 'canceled' || status === 'declined') {
      continue;
    }
    const key = buildWhiteboardReplySeenKey(countryCode, requestId, prop);
    if (!key) {
      // Missing server-origin version fails safe as unread
      unread++;
    } else if (!seen.has(key)) {
      unread++;
    }
  }
  return unread;
}

export interface PrivateEscapeBadgeItem {
  inquiry_id?: string | null;
  country_code?: string | null;
  disclosure_stage?: string | null;
  hotel_responded_at?: string | null;
  updated_at?: string | null;
}

/**
 * AUD-020: Builds a strict country + inquiry_id + server-origin response timestamp seen key
 * for Stage 3 Private Escape proposals. Returns null if version/timestamp is missing so a
 * missing version NEVER becomes a wildcard or clears a later proposal.
 */
export function buildPrivateEscapeStage3SeenKey(inq?: PrivateEscapeBadgeItem | null): string | null {
  if (!inq || inq.disclosure_stage !== 'stage_3_proposal') return null;
  const iso = String(inq.country_code || '').trim().toUpperCase();
  const inqId = String(inq.inquiry_id || '').trim();
  const serverVersion =
    (typeof inq.hotel_responded_at === 'string' && inq.hotel_responded_at.trim()) ||
    (typeof inq.updated_at === 'string' && inq.updated_at.trim()) ||
    '';
  if (!iso || !inqId || !serverVersion) return null;
  return `pe_s3:${iso}:${inqId}:${serverVersion}`;
}

export function getSeenPrivateEscapeProposalKeys(): string[] {
  try {
    const raw = safeStorage.getItem(PRIVATE_ESCAPE_SEEN_PROPOSALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((k): k is string => typeof k === 'string' && k.startsWith('pe_s3:') && k.split(':').length >= 4)
      : [];
  } catch {
    return [];
  }
}

export function markPrivateEscapeProposalSeenLocally(inq?: PrivateEscapeBadgeItem | null): boolean {
  const key = buildPrivateEscapeStage3SeenKey(inq);
  if (!key) return false;
  try {
    const existing = new Set(getSeenPrivateEscapeProposalKeys());
    if (!existing.has(key)) {
      existing.add(key);
      safeStorage.setItem(PRIVATE_ESCAPE_SEEN_PROPOSALS_KEY, JSON.stringify(Array.from(existing)));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(PRIVATE_ESCAPE_SEEN_CHANGE_EVENT));
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function isPrivateEscapeProposalUnread(
  inq?: PrivateEscapeBadgeItem | null,
  seenSetOverride?: ReadonlySet<string>
): boolean {
  if (!inq || inq.disclosure_stage !== 'stage_3_proposal') return false;
  const key = buildPrivateEscapeStage3SeenKey(inq);
  if (!key) return true; // Missing version fails safe as unread (never wildcard-cleared)
  const seen = seenSetOverride ?? new Set(getSeenPrivateEscapeProposalKeys());
  return !seen.has(key);
}

/**
 * AUD-020: Separates Private Escapes Stage-3 UNREAD count (drives Red Dot & OS badge)
 * from Stage-3 PENDING ACTION count (remains pending until visitor confirms or declines,
 * even after the proposal has been read). Strictly scoped to targetCountryCode when provided.
 */
export function summarizePrivateEscapeVisitorAttention(
  inquiries: ReadonlyArray<PrivateEscapeBadgeItem>,
  targetCountryCode?: string | null,
  seenSetOverride?: ReadonlySet<string>
): { unreadCount: number; pendingActionCount: number } {
  if (!Array.isArray(inquiries) || inquiries.length === 0) {
    return { unreadCount: 0, pendingActionCount: 0 };
  }
  const targetIso = typeof targetCountryCode === 'string' ? targetCountryCode.trim().toUpperCase() : '';
  const seen = seenSetOverride ?? new Set(getSeenPrivateEscapeProposalKeys());
  let unreadCount = 0;
  let pendingActionCount = 0;

  for (const inq of inquiries) {
    if (!inq || inq.disclosure_stage !== 'stage_3_proposal') continue;
    if (targetIso) {
      const itemIso = String(inq.country_code || '').trim().toUpperCase();
      if (itemIso !== targetIso) continue;
    }
    pendingActionCount++;
    if (isPrivateEscapeProposalUnread(inq, seen)) {
      unreadCount++;
    }
  }
  return { unreadCount, pendingActionCount };
}

/**
 * AUD-017: Single authoritative app-level badge & Planner indicator aggregator.
 * Prevents any single channel from overwriting/erasing another channel or double-counting
 * partner fallback indicators.
 */
export function computeAppBadgeSummary(input: {
  standardProposalUnreadCount: number;
  privateEscapeUnreadCount: number;
  whiteboardUnreadCount: number;
  hasPartnerUnseenBadge: boolean;
  partnerUnseenCount?: number;
}): {
  totalAppBadgeCount: number;
  hasVisitorPlannerDot: boolean;
  hasWelcomeBadge: boolean;
} {
  const std = Number.isFinite(input.standardProposalUnreadCount)
    ? Math.max(0, Math.floor(input.standardProposalUnreadCount))
    : 0;
  const pe = Number.isFinite(input.privateEscapeUnreadCount)
    ? Math.max(0, Math.floor(input.privateEscapeUnreadCount))
    : 0;
  const wb = Number.isFinite(input.whiteboardUnreadCount)
    ? Math.max(0, Math.floor(input.whiteboardUnreadCount))
    : 0;
  const partnerCount =
    typeof input.partnerUnseenCount === 'number' && Number.isFinite(input.partnerUnseenCount) && input.partnerUnseenCount >= 0
      ? Math.floor(input.partnerUnseenCount)
      : input.hasPartnerUnseenBadge
        ? 1
        : 0;

  const totalAppBadgeCount = std + pe + wb + partnerCount;
  const hasVisitorPlannerDot = std > 0 || pe > 0 || wb > 0;
  const hasWelcomeBadge = totalAppBadgeCount > 0;
  return { totalAppBadgeCount, hasVisitorPlannerDot, hasWelcomeBadge };
}



