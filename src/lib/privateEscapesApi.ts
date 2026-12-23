/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES PRODUCTION & DEMO API CLIENT
 * Full all-country production wiring across RS, ME, HR, HU:
 *  - Public anonymous discovery: GET /functions/v1/private_escapes/public
 *  - Visitor Stage 2 submission: POST /functions/v1/create_public_inquiry
 *  - Visitor Stage 2/3/4 disclosure & handshake: /functions/v1/visitor_resolution/*
 *  - Partner Atelier & Offer Management: /functions/v1/private_escapes/partner/*
 *  - Partner Private Escape Inquiries & Responses: /functions/v1/partner_resolution/opportunities*
 *  - Studio Admin Governance & Country Activation: /functions/v1/private_escapes/admin/*
 *
 * Security & Privacy Invariants:
 *  - Raw visitor recovery tokens are stored EXCLUSIVELY in the isolated credential
 *    store (saveVisitorCredential / getVisitorCredential), NEVER inside inquiry indexes.
 *  - Confidential Stage 3/4 property details, pricing, photos, and contacts are NEVER
 *    persisted in localStorage; they are always fetched fresh server-side (cache: 'no-store').
 *  - DEV ?pe_demo=1 remains strictly isolated to UNO1 in Serbia (RS) and never executes
 *    in production builds (guarded by import.meta.env.DEV).
 */

import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { partnerSessionStorage } from './partnerSessionStorage';
import { safeStorage } from './safeStorage';
import { getVisitorCredential, saveVisitorCredential } from './inquiryStorage';
import { markProposalReadOnBackend } from './inquiryService';
import type {
  AdminPrivateEscapeOffer,
  AvailabilityPattern,
  BoardBasis,
  CreatePrivateEscapeOfferInput,
  EscapeCurrency,
  ExperienceCategory,
  HospitalityVerificationStatus,
  PrivateEscapeOffer,
  PropertyCategory,
  PublicPrivateEscapeCardPreview,
  StarClassification,
} from './privateEscapesConfig';
import { normalizeSupportedLang } from './privateEscapesConfig';
import type {
  PartnerPrivateEscapeInquiryView,
  PrivateEscapeDisclosureStage,
  PrivateEscapeInquiryStatus,
  VisitorPrivateEscapeDisclosure,
  VisitorPrivateEscapeInquiryInput,
} from './privateEscapesVisitorCopy';
import {
  UNO1_DEMO_COUNTRY_CODE,
  acknowledgeDemoPartnerPrivateEscapeConfirmation,
  decideDemoVisitorPrivateEscapeInquiry,
  getDemoAdminPrivateEscapes,
  getDemoPartnerPrivateEscapeInquiries,
  getDemoPartnerPrivateEscapes,
  getDemoPublicPrivateEscapes,
  getDemoVisitorPrivateEscapeInquiries,
  isPrivateEscapesDevDemoEnabled,
  isUno1PartnerIdentifier,
  isUno1PrivateEscapesDemoActive,
  performDemoPartnerPrivateEscapeAction,
  respondDemoPartnerPrivateEscapeInquiry,
  reviewDemoAdminPrivateEscapeOffer,
  saveDemoPartnerPrivateEscapeOffer,
  submitDemoVisitorPrivateEscapeInquiry,
  toggleDemoPartnerPrivateEscapesPermission,
  uploadDemoHospitalityPhoto,
  verifyDemoHospitalityProfile,
} from './privateEscapesDemoAdapter';

export interface PartnerPrivateEscapesContext {
  partnerId?: string | null;
  countryCode?: string | null;
}

export type PartnerPrivateEscapeAction = 'publish' | 'pause' | 'resume' | 'archive' | 'duplicate';

export type StudioPrivateEscapeDecision =
  | 'audit_verify'
  | 'approve'
  | 'request_changes'
  | 'pause'
  | 'suspend'
  | 'lift_suspension'
  | 'archive'
  | 'withdraw';

const VISITOR_PE_INDEX_KEY = 'idemo_pe_visitor_inquiries_v1';
const PARTNER_PE_ACK_KEY = 'idemo_pe_partner_ack_v1';
export const PARTNER_PE_ATTENTION_CACHE_KEY = 'idemo_pe_partner_attention_v1';

interface PartnerPeAttentionItem {
  inquiry_id: string;
  partner_key: string;
  country_code: string;
  status: PrivateEscapeInquiryStatus;
  partner_acknowledged_at: string | null;
}

function syncPartnerPrivateEscapeAttentionCache(
  partnerKey: string,
  countryCode: string,
  inquiries: PartnerPrivateEscapeInquiryView[]
): void {
  try {
    const cc = String(countryCode || 'RS').trim().toUpperCase();
    const pKey = String(partnerKey || '').trim().toLowerCase();
    const raw = safeStorage.getItem(PARTNER_PE_ATTENTION_CACHE_KEY);
    const existing: PartnerPeAttentionItem[] = raw ? JSON.parse(raw) : [];
    const preserved = Array.isArray(existing)
      ? existing.filter(
          (item) =>
            String(item.partner_key || '').toLowerCase() !== pKey ||
            String(item.country_code || '').toUpperCase() !== cc
        )
      : [];
    const nextItems: PartnerPeAttentionItem[] = inquiries
      .filter(
        (inq) =>
          inq.status === 'submitted' ||
          (inq.status === 'visitor_confirmed' && !inq.partner_acknowledged_at)
      )
      .map((inq) => ({
        inquiry_id: inq.inquiry_id,
        partner_key: pKey,
        country_code: cc,
        status: inq.status,
        partner_acknowledged_at: inq.partner_acknowledged_at,
      }));
    safeStorage.setItem(
      PARTNER_PE_ATTENTION_CACHE_KEY,
      JSON.stringify([...preserved, ...nextItems].slice(0, 60))
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('idemo_partner_badge_change'));
    }
  } catch {
    // Non-fatal in restricted storage mode
  }
}

/** Non-secret Stage 1/2 visitor tracking metadata (ZERO tokens, ZERO prices/identity/contacts) */
interface TrackedVisitorPrivateEscapeRecord {
  inquiry_id: string;
  reference_code: string;
  offer_id: string;
  offer_public_code: string;
  country_code: string;
  region_code: string;
  experience_category: ExperienceCategory;
  duration_nights: number;
  day_spa_access_duration_minutes: number | null;
  day_spa_access_label: string | null;
  board_basis: BoardBasis;
  inclusions: string[];
  stay_window_start: string;
  stay_window_end: string;
  availability_pattern: AvailabilityPattern;
  discount_percent: number;
  visitor_preferred_name: string;
  preferred_arrival_date: string;
  requested_adults: number;
  requested_children: number;
  visitor_note: string | null;
  created_at: string;
  response_deadline_at: string;
}

/** Ephemeral in-memory match_id caches for active visitor & partner inquiries */
const visitorMatchIdCache = new Map<string, string>();
const partnerMatchIdCache = new Map<string, string>();

function readTrackedVisitorRecords(): TrackedVisitorPrivateEscapeRecord[] {
  try {
    const raw = safeStorage.getItem(VISITOR_PE_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TrackedVisitorPrivateEscapeRecord[]) : [];
  } catch {
    return [];
  }
}

function writeTrackedVisitorRecords(records: TrackedVisitorPrivateEscapeRecord[]): void {
  try {
    safeStorage.setItem(VISITOR_PE_INDEX_KEY, JSON.stringify(records.slice(0, 40)));
  } catch {
    // Non-fatal in restricted storage mode
  }
}

function upsertTrackedVisitorRecord(record: TrackedVisitorPrivateEscapeRecord): void {
  const existing = readTrackedVisitorRecords().filter((r) => r.inquiry_id !== record.inquiry_id);
  writeTrackedVisitorRecords([record, ...existing]);
}

function readPartnerAckMap(): Record<string, string> {
  try {
    const raw = safeStorage.getItem(PARTNER_PE_ACK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function writePartnerAckTimestamp(inquiryId: string, partnerKey: string): string {
  const nowIso = new Date().toISOString();
  try {
    const map = readPartnerAckMap();
    map[`${partnerKey}:${inquiryId}`] = nowIso;
    safeStorage.setItem(PARTNER_PE_ACK_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal in restricted storage mode
  }
  return nowIso;
}

function getPartnerAckTimestamp(inquiryId: string, partnerKey: string): string | null {
  const map = readPartnerAckMap();
  return map[`${partnerKey}:${inquiryId}`] || null;
}

function resolveDemoPartnerScope(ctx?: PartnerPrivateEscapesContext): {
  active: boolean;
  countryCode: string;
} {
  if (!import.meta.env.DEV) {
    return { active: false, countryCode: '' };
  }
  const session = partnerSessionStorage.getPartnerSession();
  const resolvedPartner = ctx?.partnerId || session?.partnerId || session?.publicCode || null;
  const resolvedCountry = String(ctx?.countryCode || session?.countryCode || 'RS').trim().toUpperCase();
  return {
    active: isUno1PrivateEscapesDemoActive(resolvedPartner, resolvedCountry),
    countryCode: resolvedCountry,
  };
}

function getSupabaseEdgeConfig(): { baseUrl: string; anonKey: string } | null {
  if (!isSupabaseConfigured()) return null;
  const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
  const url = String(metaEnv.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = String(metaEnv.VITE_SUPABASE_ANON_KEY || '');
  if (!url || !anonKey) return null;
  return { baseUrl: `${url}/functions/v1`, anonKey };
}

function getPrivateEscapesEdgeBase(): { url: string; anonKey: string } | null {
  const cfg = getSupabaseEdgeConfig();
  return cfg ? { url: `${cfg.baseUrl}/private_escapes`, anonKey: cfg.anonKey } : null;
}

function getPartnerResolutionEdgeBase(): { url: string; anonKey: string } | null {
  const cfg = getSupabaseEdgeConfig();
  return cfg ? { url: `${cfg.baseUrl}/partner_resolution`, anonKey: cfg.anonKey } : null;
}

async function getStudioBearerToken(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

function generateClientRequestId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `pe-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Computes exact UTC start/end timestamps matching create_private_escape_inquiry:
 *  - duration_nights = 0 (day spa): same calendar day (09:00Z -> 19:00Z)
 *  - duration_nights > 0 (overnight): arrival 14:00Z -> (arrival + nights) 11:00Z
 */
export function computePrivateEscapeStayTimestamps(
  arrivalIsoDate: string,
  durationNights: number
): { startIso: string; endIso: string } {
  const cleanDate = String(arrivalIsoDate || '').slice(0, 10);
  const nights = Math.max(0, Math.min(14, Math.floor(Number(durationNights) || 0)));
  const startMs = Date.parse(`${cleanDate}T00:00:00.000Z`);
  if (!Number.isFinite(startMs)) {
    const fallbackStart = new Date();
    const fallbackEnd = new Date(fallbackStart.getTime() + nights * 86_400_000);
    return {
      startIso: fallbackStart.toISOString(),
      endIso: fallbackEnd.toISOString(),
    };
  }
  if (nights === 0) {
    return {
      startIso: `${cleanDate}T09:00:00.000Z`,
      endIso: `${cleanDate}T19:00:00.000Z`,
    };
  }
  const endDate = new Date(startMs + nights * 86_400_000).toISOString().slice(0, 10);
  return {
    startIso: `${cleanDate}T14:00:00.000Z`,
    endIso: `${endDate}T11:00:00.000Z`,
  };
}

function buildLockedStage2Disclosure(
  rec: TrackedVisitorPrivateEscapeRecord,
  overrideStatus?: PrivateEscapeInquiryStatus,
  overrideStage?: PrivateEscapeDisclosureStage,
  updatedAt?: string
): VisitorPrivateEscapeDisclosure {
  return {
    inquiry_id: rec.inquiry_id,
    reference_code: rec.reference_code,
    offer_id: rec.offer_id,
    offer_public_code: rec.offer_public_code,
    country_code: rec.country_code,
    status: overrideStatus || 'submitted',
    disclosure_stage: overrideStage || 'locked_pre_response',
    created_at: rec.created_at,
    updated_at: updatedAt || rec.created_at,
    response_deadline_at: rec.response_deadline_at,
    hotel_responded_at: null,
    visitor_decided_at: null,
    visitor_preferred_name: rec.visitor_preferred_name,
    preferred_arrival_date: rec.preferred_arrival_date,
    requested_adults: rec.requested_adults,
    requested_children: rec.requested_children,
    visitor_note: rec.visitor_note,
    region_code: rec.region_code,
    experience_category: rec.experience_category,
    duration_nights: rec.duration_nights,
    day_spa_access_duration_minutes: rec.day_spa_access_duration_minutes,
    day_spa_access_label: rec.day_spa_access_label,
    board_basis: rec.board_basis,
    inclusions: rec.inclusions,
    stay_window_start: rec.stay_window_start,
    stay_window_end: rec.stay_window_end,
    availability_pattern: rec.availability_pattern,
    discount_percent: rec.discount_percent,
    partner_name: null,
    introduction: null,
    property_category: null,
    star_classification: null,
    accommodation_categories: [],
    facilities: [],
    property_photos: [],
    hotel_response_note: null,
    commercial_terms: null,
    contact_phone: null,
    contact_email: null,
    official_website: null,
    reservation_instructions: null,
    confidential_reference: null,
    confirmation_type: null,
    handoff_notice: null,
    match_id: null,
    is_simulated_demo: false,
  };
}

export interface PartnerPrivateEscapesListResult {
  success: boolean;
  canPublishPrivateEscapes: boolean;
  countryPrivateEscapesEnabled: boolean;
  hospitalityVerificationStatus: HospitalityVerificationStatus;
  hasPublishedHospitalityProfile: boolean;
  passportApproved: boolean;
  offers: PrivateEscapeOffer[];
  error?: string;
}

export async function fetchPartnerPrivateEscapes(
  ctx?: PartnerPrivateEscapesContext
): Promise<PartnerPrivateEscapesListResult> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    const scope = resolveDemoPartnerScope(ctx);
    if (scope.active) {
      return getDemoPartnerPrivateEscapes(scope.countryCode);
    }
    const session = partnerSessionStorage.getPartnerSession();
    const resolvedPartner = ctx?.partnerId || session?.partnerId || session?.publicCode || null;
    if (isUno1PartnerIdentifier(resolvedPartner) && scope.countryCode !== UNO1_DEMO_COUNTRY_CODE) {
      // Country isolation: UNO1 demo hospitality portfolio is strictly Serbia (RS) only.
      return getDemoPartnerPrivateEscapes(scope.countryCode);
    }
  }

  const cfg = getPrivateEscapesEdgeBase();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return {
      success: false,
      canPublishPrivateEscapes: false,
      countryPrivateEscapesEnabled: false,
      hospitalityVerificationStatus: 'not_applicable',
      hasPublishedHospitalityProfile: false,
      passportApproved: false,
      offers: [],
      error: 'Active partner session required.',
    };
  }

  try {
    const res = await fetch(`${cfg.url}/partner/offers`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'x-partner-session': session.sessionToken,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return {
        success: false,
        canPublishPrivateEscapes: false,
        countryPrivateEscapesEnabled: false,
        hospitalityVerificationStatus: 'not_applicable',
        hasPublishedHospitalityProfile: false,
        passportApproved: false,
        offers: [],
        error: data.message || data.error || 'Unable to load Private Escapes.',
      };
    }

    return {
      success: true,
      canPublishPrivateEscapes: Boolean(data.can_publish_private_escapes),
      countryPrivateEscapesEnabled: Boolean(data.country_private_escapes_enabled),
      hospitalityVerificationStatus: (data.hospitality_verification_status || 'not_applicable') as HospitalityVerificationStatus,
      hasPublishedHospitalityProfile: Boolean(data.has_published_hospitality_profile),
      passportApproved: Boolean(data.passport_approved),
      offers: Array.isArray(data.offers) ? (data.offers as PrivateEscapeOffer[]) : [],
    };
  } catch (err: any) {
    return {
      success: false,
      canPublishPrivateEscapes: false,
      countryPrivateEscapesEnabled: false,
      hospitalityVerificationStatus: 'not_applicable',
      hasPublishedHospitalityProfile: false,
      passportApproved: false,
      offers: [],
      error: err?.message || 'Network unavailable.',
    };
  }
}

export async function savePartnerPrivateEscapeOffer(
  input: CreatePrivateEscapeOfferInput,
  ctx?: PartnerPrivateEscapesContext
): Promise<{ success: boolean; offer?: PrivateEscapeOffer; error?: string }> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    const scope = resolveDemoPartnerScope(ctx);
    if (scope.active) {
      return saveDemoPartnerPrivateEscapeOffer(input);
    }
  }

  const cfg = getPrivateEscapesEdgeBase();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return { success: false, error: 'Active partner session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/partner/offers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not save Private Escape offer.' };
    }
    return {
      success: true,
      offer: {
        ...(data.offer as PrivateEscapeOffer),
        derived_display_state: data.derived_display_state,
        public_card_preview: data.public_card_preview,
      },
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export async function performPartnerPrivateEscapeAction(
  offerId: string,
  action: PartnerPrivateEscapeAction,
  ctx?: PartnerPrivateEscapesContext
): Promise<{ success: boolean; offer?: PrivateEscapeOffer; error?: string }> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    const scope = resolveDemoPartnerScope(ctx);
    if (scope.active) {
      return performDemoPartnerPrivateEscapeAction(offerId, action);
    }
  }

  const cfg = getPrivateEscapesEdgeBase();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return { success: false, error: 'Active partner session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/partner/offers/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({ offer_id: offerId, action }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || `Could not perform ${action}.` };
    }
    return {
      success: true,
      offer: {
        ...(data.offer as PrivateEscapeOffer),
        derived_display_state: data.derived_display_state,
        public_card_preview: data.public_card_preview,
      },
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

/**
 * Uploads one private hospitality property photograph (max 4 per partner)
 * into private partner-passports bucket under <partnerId>/hospitality/<uuid>.<ext>.
 */
export async function uploadPartnerHospitalityPhoto(
  file: File,
  ctx?: PartnerPrivateEscapesContext
): Promise<{
  success: boolean;
  photoPath?: string;
  previewUrl?: string | null;
  error?: string;
}> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    const scope = resolveDemoPartnerScope(ctx);
    if (scope.active) {
      return uploadDemoHospitalityPhoto(file);
    }
  }

  const cfg = getPartnerResolutionEdgeBase();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return { success: false, error: 'Active partner session required.' };
  }

  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowedTypes.has(file.type)) {
    return { success: false, error: 'Only JPEG, PNG, or WebP property photographs are supported.' };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { success: false, error: 'Photograph must be 5 MB or smaller.' };
  }

  try {
    const form = new FormData();
    form.append('file', file);
    form.append('asset_scope', 'hospitality');

    const res = await fetch(`${cfg.url}/upload-photo`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not upload property photograph.' };
    }
    return {
      success: true,
      photoPath: String(data.photo_path || data.path || ''),
      previewUrl: typeof data.signed_url === 'string' ? data.signed_url : null,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export interface AdminPrivateEscapePartnerRow {
  id: string;
  public_code: string | null;
  name: string;
  status: string;
  country_code: string;
  can_publish_private_escapes: boolean;
}

export async function fetchAdminPrivateEscapes(countryCode: string): Promise<{
  success: boolean;
  countryPrivateEscapesEnabled?: boolean | null;
  offers: AdminPrivateEscapeOffer[];
  partners: AdminPrivateEscapePartnerRow[];
  error?: string;
}> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    const demoRes = getDemoAdminPrivateEscapes(countryCode);
    return {
      ...demoRes,
      partners: [],
      countryPrivateEscapesEnabled: String(countryCode || 'RS').trim().toUpperCase() === UNO1_DEMO_COUNTRY_CODE,
    };
  }

  const cfg = getPrivateEscapesEdgeBase();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return { success: false, offers: [], partners: [], error: 'Studio Admin session required.' };
  }

  try {
    const res = await fetch(
      `${cfg.url}/admin/offers?country_code=${encodeURIComponent(String(countryCode || 'RS').toUpperCase())}`,
      {
        method: 'GET',
        cache: 'no-store',
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${token}`,
        },
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return {
        success: false,
        offers: [],
        partners: [],
        error: data.message || data.error || 'Could not load Private Escapes queue.',
      };
    }
    return {
      success: true,
      countryPrivateEscapesEnabled:
        typeof data.country_private_escapes_enabled === 'boolean'
          ? data.country_private_escapes_enabled
          : null,
      offers: Array.isArray(data.offers) ? (data.offers as AdminPrivateEscapeOffer[]) : [],
      partners: Array.isArray(data.partners) ? (data.partners as AdminPrivateEscapePartnerRow[]) : [],
    };
  } catch (err: any) {
    return { success: false, offers: [], partners: [], error: err?.message || 'Network unavailable.' };
  }
}

export async function toggleCountryPrivateEscapesAdmin(params: {
  countryCode: string;
  enabled: boolean;
}): Promise<{ success: boolean; countryCode?: string; enabled?: boolean; error?: string }> {
  const cc = String(params.countryCode || 'RS').trim().toUpperCase();
  const cfg = getPrivateEscapesEdgeBase();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return { success: false, error: 'Studio SuperAdmin session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/admin/toggle-country-activation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        country_code: cc,
        enabled: params.enabled,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return {
        success: false,
        error: data.message || data.error || 'Could not update country Private Escapes activation.',
      };
    }
    return {
      success: true,
      countryCode: String(data.country_code || cc),
      enabled: Boolean(data.private_escapes_enabled),
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export async function reviewAdminPrivateEscapeOffer(params: {
  offerId: string;
  decision: StudioPrivateEscapeDecision;
  pricingCredibilityVerified?: boolean;
  anonymityVerified?: boolean;
  reviewNotes?: string;
}): Promise<{ success: boolean; offer?: AdminPrivateEscapeOffer; error?: string }> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled() && params.offerId.startsWith('pe-demo-')) {
    return reviewDemoAdminPrivateEscapeOffer(params);
  }

  const cfg = getPrivateEscapesEdgeBase();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return { success: false, error: 'Studio Admin session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/admin/offers/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        offer_id: params.offerId,
        decision: params.decision,
        pricing_credibility_verified: Boolean(params.pricingCredibilityVerified),
        anonymity_verified: Boolean(params.anonymityVerified),
        review_notes: params.reviewNotes || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not complete offer review.' };
    }
    return { success: true, offer: data.offer as AdminPrivateEscapeOffer };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export async function togglePartnerPrivateEscapesPermissionAdmin(params: {
  partnerId: string;
  publicCode?: string;
  allowed: boolean;
}): Promise<{ success: boolean; canPublishPrivateEscapes?: boolean; error?: string }> {
  if (
    import.meta.env.DEV &&
    isPrivateEscapesDevDemoEnabled() &&
    (isUno1PartnerIdentifier(params.partnerId) || isUno1PartnerIdentifier(params.publicCode))
  ) {
    return toggleDemoPartnerPrivateEscapesPermission(params.partnerId, params.allowed);
  }

  const cfg = getPrivateEscapesEdgeBase();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return { success: false, error: 'Studio Admin session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/admin/toggle-partner-permission`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        partner_id: params.partnerId,
        public_code: params.publicCode,
        allowed: params.allowed,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not update Private Escapes eligibility.' };
    }
    const persisted =
      typeof data.partner?.can_publish_private_escapes === 'boolean'
        ? data.partner.can_publish_private_escapes
        : data.can_publish_private_escapes;
    if (typeof persisted !== 'boolean' || persisted !== params.allowed) {
      return {
        success: false,
        error: 'Database did not confirm the updated Private Escapes eligibility.',
      };
    }
    return { success: true, canPublishPrivateEscapes: persisted };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export async function verifyPartnerHospitalityProfileAdmin(params: {
  partnerId: string;
  status: HospitalityVerificationStatus;
  reviewNote?: string;
}): Promise<{ success: boolean; status?: HospitalityVerificationStatus; error?: string }> {
  if (
    import.meta.env.DEV &&
    isPrivateEscapesDevDemoEnabled() &&
    isUno1PartnerIdentifier(params.partnerId)
  ) {
    return verifyDemoHospitalityProfile(params.status);
  }

  const cfg = getPrivateEscapesEdgeBase();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return { success: false, error: 'Studio Admin session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/admin/verify-hospitality-profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        partner_id: params.partnerId,
        status: params.status,
        review_note: params.reviewNote || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not update Hospitality Passport verification.' };
    }
    return {
      success: true,
      status: (data.hospitality_verification_status || params.status) as HospitalityVerificationStatus,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

// ============================================================================
// ALL-COUNTRY VISITOR DISCOVERY & 4-STAGE PRIVATE ESCAPES HANDSHAKE API
// Production path strictly enforces server-side anonymity & confidentiality
// (`cache: 'no-store'`, zero local caching of confidential pricing/contacts).
// DEV `?pe_demo=1` routes Serbia (`RS`) exclusively to the isolated UNO1 store.
// ============================================================================

export async function fetchPublicPrivateEscapes(
  countryCode: string
): Promise<PublicPrivateEscapeCardPreview[]> {
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    return getDemoPublicPrivateEscapes(cc);
  }

  const cfg = getPrivateEscapesEdgeBase();
  if (!cfg) return [];

  try {
    const studioToken = await getStudioBearerToken();
    const res = await fetch(
      `${cfg.url}/public?country_code=${encodeURIComponent(cc)}`,
      {
        method: 'GET',
        cache: 'no-store',
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${studioToken || cfg.anonKey}`,
        },
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success || data.enabled !== true || !Array.isArray(data.offers)) {
      return [];
    }
    return data.offers as PublicPrivateEscapeCardPreview[];
  } catch {
    // Offline-safe: fail closed with zero cards
    return [];
  }
}

export async function submitVisitorPrivateEscapeInquiry(
  input: VisitorPrivateEscapeInquiryInput
): Promise<{ success: boolean; inquiry?: VisitorPrivateEscapeDisclosure; error?: string }> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    return submitDemoVisitorPrivateEscapeInquiry(input);
  }

  const cfg = getSupabaseEdgeConfig();
  if (!cfg) {
    return { success: false, error: 'Service configuration unavailable.' };
  }

  const cleanName = String(input.visitorPreferredName || '').trim();
  const cleanEmail = String(input.visitorEmail || '').trim();
  const cleanPhone = String(input.visitorPhone || '').trim();
  if (!cleanName) {
    return { success: false, error: 'Preferred name is required.' };
  }
  if (!cleanEmail && !cleanPhone) {
    return { success: false, error: 'Either an email address or phone number is required.' };
  }

  const durationNights = input.offerCard?.duration_nights ?? 1;
  const { startIso, endIso } = computePrivateEscapeStayTimestamps(
    input.preferredArrivalDate,
    durationNights
  );
  const cleanNote = String(input.visitorNote || '').trim();
  const payloadNotes =
    cleanNote.length > 0
      ? cleanNote
      : `Private Escape inquiry (${input.requestedAdults} adults${input.requestedChildren > 0 ? `, ${input.requestedChildren} children` : ''})`;

  try {
    const studioToken = await getStudioBearerToken();
    const res = await fetch(`${cfg.baseUrl}/create_public_inquiry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studioToken || cfg.anonKey}`,
        apikey: cfg.anonKey,
      },
      body: JSON.stringify({
        private_escape_offer_id: input.offerId,
        visitor_name: cleanName,
        email: cleanEmail || undefined,
        phone_number: cleanPhone || undefined,
        preferred_language_code: normalizeSupportedLang(input.preferredLanguage),
        requested_start_at: startIso,
        requested_end_at: endIso,
        requested_adults: Math.max(1, Math.min(6, Math.round(Number(input.requestedAdults) || 2))),
        requested_children: Math.max(0, Math.min(4, Math.round(Number(input.requestedChildren) || 0))),
        visitor_notes: payloadNotes,
        consent_text_version: 'v1.0',
        consent_purpose: 'concierge_service',
        consent_channel: 'web_form',
        client_request_id: generateClientRequestId(),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error || !data.inquiry_id) {
      return {
        success: false,
        error: data.error || data.message || `Could not submit Private Escape inquiry (HTTP ${res.status}).`,
      };
    }

    // Store raw_recovery_token strictly in isolated credential storage (NEVER inside inquiry list)
    if (typeof data.raw_recovery_token === 'string' && data.raw_recovery_token.trim()) {
      saveVisitorCredential(String(data.inquiry_id), data.raw_recovery_token.trim());
    }

    const nowIso = new Date().toISOString();
    const deadlineIso = new Date(Date.now() + 12 * 3_600_000).toISOString();
    const card = input.offerCard;

    const tracked: TrackedVisitorPrivateEscapeRecord = {
      inquiry_id: String(data.inquiry_id),
      reference_code: String(data.public_reference_code || data.inquiry_id).slice(0, 32),
      offer_id: input.offerId,
      offer_public_code: card?.public_code || 'PE-OFFER',
      country_code: String(card?.country_code || input.countryCode || 'RS').trim().toUpperCase(),
      region_code: card?.region_code || '',
      experience_category: (card?.experience_category || 'thermal_wellness') as ExperienceCategory,
      duration_nights: card?.duration_nights ?? durationNights,
      day_spa_access_duration_minutes: card?.day_spa_access_duration_minutes ?? null,
      day_spa_access_label: card?.day_spa_access_label ?? null,
      board_basis: (card?.board_basis || 'breakfast') as BoardBasis,
      inclusions: Array.isArray(card?.inclusions) ? [...card.inclusions] : [],
      stay_window_start: card?.stay_window_start || input.preferredArrivalDate,
      stay_window_end: card?.stay_window_end || input.preferredArrivalDate,
      availability_pattern: (card?.availability_pattern || 'selected_dates') as AvailabilityPattern,
      discount_percent: Number(card?.discount_percent) || 20,
      visitor_preferred_name: cleanName,
      preferred_arrival_date: input.preferredArrivalDate,
      requested_adults: Math.max(1, Math.min(6, Math.round(Number(input.requestedAdults) || 2))),
      requested_children: Math.max(0, Math.min(4, Math.round(Number(input.requestedChildren) || 0))),
      visitor_note: cleanNote || null,
      created_at: nowIso,
      response_deadline_at: deadlineIso,
    };

    upsertTrackedVisitorRecord(tracked);

    // Best-effort OneSignal visitor push identity binding for Direction 2 (Hotel response -> Visitor)
    try {
      const recoveryToken =
        typeof data.raw_recovery_token === 'string' && data.raw_recovery_token.trim()
          ? data.raw_recovery_token.trim()
          : getVisitorCredential(String(data.inquiry_id));
      const externalPushId = String(safeStorage.getItem('idemo_onesignal_external_id') || '').trim();
      if (recoveryToken && externalPushId) {
        void fetch(`${cfg.baseUrl}/visitor_resolution/bind-push-identity`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.anonKey}`,
            apikey: cfg.anonKey,
            'x-visitor-token': recoveryToken,
          },
          body: JSON.stringify({
            inquiry_id: String(data.inquiry_id),
            visitor_external_id: externalPushId,
          }),
        }).catch(() => {});
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('idemo_partner_badge_change'));
      }
    } catch {
      // Non-fatal push identity binding
    }

    return {
      success: true,
      inquiry: buildLockedStage2Disclosure(tracked),
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network unavailable while submitting inquiry.',
    };
  }
}

async function hydrateSingleLiveVisitorPrivateEscape(
  rec: TrackedVisitorPrivateEscapeRecord,
  cfg: { baseUrl: string; anonKey: string }
): Promise<VisitorPrivateEscapeDisclosure> {
  const token = getVisitorCredential(rec.inquiry_id);
  if (!token) {
    return buildLockedStage2Disclosure(rec);
  }

  const headers = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
    'x-visitor-token': token,
  };

  try {
    const [statusRes, introRes] = await Promise.all([
      fetch(
        `${cfg.baseUrl}/visitor_resolution/status?inquiry_id=${encodeURIComponent(rec.inquiry_id)}`,
        { method: 'GET', cache: 'no-store', headers }
      ),
      fetch(
        `${cfg.baseUrl}/visitor_resolution/partner-introduction?inquiry_id=${encodeURIComponent(rec.inquiry_id)}`,
        { method: 'GET', cache: 'no-store', headers }
      ),
    ]);

    const statusData = statusRes.ok ? await statusRes.json().catch(() => ({})) : {};
    const introData = introRes.ok ? await introRes.json().catch(() => ({})) : {};

    const serverStatus = String(statusData?.status || statusData?.inquiry_status || '').toLowerCase();
    const introStage = String(introData?.disclosure_stage || '').toLowerCase();
    const updatedAt = String(statusData?.updated_at || rec.created_at);

    if (
      serverStatus === 'declined' ||
      serverStatus === 'no_partners_available' ||
      serverStatus === 'expired'
    ) {
      return buildLockedStage2Disclosure(rec, 'hotel_declined', 'hotel_declined', updatedAt);
    }
    if (serverStatus === 'canceled' || serverStatus === 'cancelled' || serverStatus === 'closed') {
      return buildLockedStage2Disclosure(rec, 'visitor_declined', 'visitor_declined', updatedAt);
    }

    const isStage4 =
      introStage === 'stage_4_confirmed' ||
      ((serverStatus === 'confirmed' || serverStatus === 'in_progress') && introData?.introduction_available === true);
    const isStage3 =
      !isStage4 &&
      (introStage === 'stage_3_proposal' ||
        (serverStatus === 'awaiting_visitor' && introData?.introduction_available === true));

    if (!isStage3 && !isStage4) {
      return buildLockedStage2Disclosure(rec, 'submitted', 'locked_pre_response', updatedAt);
    }

    let activeMatchId: string | null = visitorMatchIdCache.get(rec.inquiry_id) || null;
    let hotelResponseNote: string | null = null;
    let hotelRespondedAt: string | null = null;

    if (isStage3) {
      try {
        const propRes = await fetch(
          `${cfg.baseUrl}/visitor_resolution/proposal?inquiry_id=${encodeURIComponent(rec.inquiry_id)}`,
          { method: 'GET', cache: 'no-store', headers }
        );
        if (propRes.ok) {
          const propData = await propRes.json().catch(() => ({}));
          const rawMatchId = propData?.match_id || propData?.proposal?.match_id || null;
          if (typeof rawMatchId === 'string' && rawMatchId.trim()) {
            activeMatchId = rawMatchId.trim();
            visitorMatchIdCache.set(rec.inquiry_id, activeMatchId);
          }
          const rawNote = propData?.partner_message || propData?.notes || propData?.proposal?.notes || null;
          if (typeof rawNote === 'string' && rawNote.trim()) {
            hotelResponseNote = rawNote.trim();
          }
          if (typeof propData?.created_at === 'string') {
            hotelRespondedAt = propData.created_at;
          }
        }
      } catch {
        // Proposal fetch is supplemental for match_id & note
      }
    }

    const terms = introData?.offer_terms && typeof introData.offer_terms === 'object' ? introData.offer_terms : null;

    return {
      inquiry_id: rec.inquiry_id,
      reference_code: rec.reference_code,
      offer_id: rec.offer_id,
      offer_public_code: String(terms?.offer_public_code || rec.offer_public_code),
      country_code: String(terms?.country_code || rec.country_code).toUpperCase(),
      status: isStage4 ? 'visitor_confirmed' : 'hotel_responded',
      disclosure_stage: isStage4 ? 'stage_4_confirmed' : 'stage_3_proposal',
      created_at: rec.created_at,
      updated_at: updatedAt,
      response_deadline_at: rec.response_deadline_at,
      hotel_responded_at: hotelRespondedAt,
      visitor_decided_at: isStage4 ? updatedAt : null,
      visitor_preferred_name: rec.visitor_preferred_name,
      preferred_arrival_date: rec.preferred_arrival_date,
      requested_adults: Number(terms?.requested_adults) || rec.requested_adults,
      requested_children:
        typeof terms?.requested_children === 'number' ? terms.requested_children : rec.requested_children,
      visitor_note: rec.visitor_note,
      region_code: String(terms?.region_code || rec.region_code),
      experience_category: (terms?.experience_category || rec.experience_category) as ExperienceCategory,
      duration_nights:
        typeof terms?.duration_nights === 'number' ? terms.duration_nights : rec.duration_nights,
      day_spa_access_duration_minutes:
        terms?.day_spa_access_duration_minutes ?? rec.day_spa_access_duration_minutes,
      day_spa_access_label: terms?.day_spa_access_label ?? rec.day_spa_access_label,
      board_basis: (terms?.board_basis || rec.board_basis) as BoardBasis,
      inclusions: Array.isArray(terms?.inclusions) ? terms.inclusions : rec.inclusions,
      stay_window_start: rec.stay_window_start,
      stay_window_end: rec.stay_window_end,
      availability_pattern: rec.availability_pattern,
      discount_percent: Number(terms?.discount_percent) || rec.discount_percent,
      partner_name: typeof introData?.partner_name === 'string' ? introData.partner_name : null,
      introduction: typeof introData?.introduction === 'string' ? introData.introduction : null,
      property_category: (introData?.property_category || null) as PropertyCategory | null,
      star_classification: (introData?.star_classification || null) as StarClassification | null,
      accommodation_categories: Array.isArray(introData?.accommodation_categories)
        ? introData.accommodation_categories
        : [],
      facilities: Array.isArray(introData?.facilities) ? introData.facilities : [],
      property_photos: Array.isArray(introData?.property_photos)
        ? introData.property_photos.slice(0, 4)
        : [],
      hotel_response_note: hotelResponseNote,
      commercial_terms: terms
        ? {
            currency_code: (terms.currency_code || 'EUR') as EscapeCurrency,
            regular_price_minor: Number(terms.regular_price_minor) || 0,
            preferential_price_minor: Number(terms.preferential_price_minor) || 0,
            monetary_saving_minor: Number(terms.monetary_saving_minor) || 0,
            discount_percent: Number(terms.discount_percent) || rec.discount_percent,
            mandatory_charges_summary: String(terms.mandatory_charges_summary || ''),
            cancellation_conditions: String(terms.cancellation_conditions || ''),
            snapshot_captured_at: String(terms.snapshot_captured_at || rec.created_at),
          }
        : null,
      contact_phone: isStage4 && typeof introData?.contact_phone === 'string' ? introData.contact_phone : null,
      contact_email: isStage4 && typeof introData?.contact_email === 'string' ? introData.contact_email : null,
      official_website: isStage4 && typeof introData?.official_website === 'string' ? introData.official_website : null,
      reservation_instructions:
        isStage4 && typeof introData?.reservation_instructions === 'string'
          ? introData.reservation_instructions
          : null,
      confidential_reference:
        isStage4 && typeof introData?.confidential_reference === 'string'
          ? introData.confidential_reference
          : null,
      confirmation_type: isStage4 ? 'direct_property_introduction' : null,
      handoff_notice: isStage4 && typeof introData?.handoff_notice === 'string' ? introData.handoff_notice : null,
      match_id: activeMatchId,
      is_simulated_demo: false,
    };
  } catch {
    // Offline-safe: return non-secret Stage 2 tracking metadata only
    return buildLockedStage2Disclosure(rec);
  }
}

export async function fetchVisitorPrivateEscapeInquiries(
  countryCode: string
): Promise<VisitorPrivateEscapeDisclosure[]> {
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    return getDemoVisitorPrivateEscapeInquiries(cc);
  }

  const tracked = readTrackedVisitorRecords().filter((r) => r.country_code === cc);
  if (tracked.length === 0) return [];

  const cfg = getSupabaseEdgeConfig();
  if (!cfg) {
    return tracked.map((r) => buildLockedStage2Disclosure(r));
  }

  return Promise.all(tracked.map((r) => hydrateSingleLiveVisitorPrivateEscape(r, cfg)));
}

/**
 * Reuses existing visitor_resolution/mark-proposal-read endpoint to clear server-side
 * unread proposal count once the visitor opens a Stage 3 hotel response.
 */
export async function markVisitorPrivateEscapeProposalRead(
  inquiryId: string
): Promise<{ success: boolean; error?: string }> {
  if (!inquiryId) return { success: false, error: 'Missing inquiry ID.' };
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled() && inquiryId.startsWith('pe-inq-demo-')) {
    return { success: true };
  }
  const res = await markProposalReadOnBackend(inquiryId);
  return { success: Boolean(res.success), error: res.error };
}

export async function decideVisitorPrivateEscapeInquiry(
  inquiryId: string,
  decision: 'confirm' | 'decline'
): Promise<{ success: boolean; inquiry?: VisitorPrivateEscapeDisclosure; error?: string }> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    return decideDemoVisitorPrivateEscapeInquiry(inquiryId, decision);
  }

  const cfg = getSupabaseEdgeConfig();
  const token = getVisitorCredential(inquiryId);
  if (!cfg || !token) {
    return { success: false, error: 'Visitor verification credential unavailable for this inquiry.' };
  }

  const headers = {
    'Content-Type': 'application/json',
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
    'x-visitor-token': token,
  };

  try {
    let matchId = visitorMatchIdCache.get(inquiryId) || '';
    if (!matchId) {
      const propRes = await fetch(
        `${cfg.baseUrl}/visitor_resolution/proposal?inquiry_id=${encodeURIComponent(inquiryId)}`,
        {
          method: 'GET',
          cache: 'no-store',
          headers: {
            apikey: cfg.anonKey,
            Authorization: `Bearer ${cfg.anonKey}`,
            'x-visitor-token': token,
          },
        }
      );
      const propData = propRes.ok ? await propRes.json().catch(() => ({})) : {};
      matchId = String(propData?.match_id || propData?.proposal?.match_id || '').trim();
      if (matchId) {
        visitorMatchIdCache.set(inquiryId, matchId);
      }
    }

    if (!matchId) {
      return { success: false, error: 'No active property response found for this inquiry.' };
    }

    const endpoint = decision === 'confirm' ? 'confirm' : 'decline';
    const body: Record<string, unknown> = {
      inquiry_id: inquiryId,
      match_id: matchId,
    };
    if (decision === 'decline') {
      body.reason = 'Visitor declined private escape offer.';
    }

    const res = await fetch(`${cfg.baseUrl}/visitor_resolution/${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false || data?.error) {
      return {
        success: false,
        error: data?.error || data?.message || 'Could not record your decision.',
      };
    }

    const tracked = readTrackedVisitorRecords().find((r) => r.inquiry_id === inquiryId);
    const refreshed = tracked
      ? await hydrateSingleLiveVisitorPrivateEscape(tracked, cfg)
      : undefined;

    return { success: true, inquiry: refreshed };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

function mapLivePartnerOpportunityToView(
  opp: any,
  partnerKey: string,
  countryCode: string
): PartnerPrivateEscapeInquiryView {
  const inquiryId = String(opp.inquiry_id || '');
  const matchId = typeof opp.match_id === 'string' ? opp.match_id : null;
  if (inquiryId && matchId) {
    partnerMatchIdCache.set(inquiryId, matchId);
  }

  const snap = opp.private_escape_snapshot && typeof opp.private_escape_snapshot === 'object'
    ? opp.private_escape_snapshot
    : {};
  const matchStatus = String(opp.match_status || '').toLowerCase();
  const inquiryStatus = String(opp.inquiry_status || '').toLowerCase();

  let status: PrivateEscapeInquiryStatus = 'submitted';
  if (matchStatus === 'selected' && (inquiryStatus === 'confirmed' || inquiryStatus === 'in_progress')) {
    status = 'visitor_confirmed';
  } else if (matchStatus === 'responded' && inquiryStatus === 'awaiting_visitor') {
    status = 'hotel_responded';
  } else if (matchStatus === 'declined' || matchStatus === 'expired' || matchStatus === 'withdrawn') {
    status = 'hotel_declined';
  } else if (inquiryStatus === 'canceled' || inquiryStatus === 'closed') {
    status = 'visitor_declined';
  }

  const arrivalDate = String(opp.requested_start_at || '').slice(0, 10);
  const visitorName =
    String(opp.visitor_contact?.visitor_name || '').trim() ||
    String(opp.public_reference_code || 'Guest');

  return {
    inquiry_id: inquiryId,
    reference_code: String(opp.public_reference_code || inquiryId),
    offer_id: String(opp.private_escape_offer_id || snap.offer_public_code || ''),
    offer_public_code: String(snap.offer_public_code || opp.recommendation_title || 'Private Escape'),
    offer_private_label: snap.offer_public_code ? `Private Escape · ${snap.offer_public_code}` : null,
    country_code: countryCode,
    status,
    created_at: String(opp.created_at || new Date().toISOString()),
    updated_at: String(opp.offered_at || opp.created_at || new Date().toISOString()),
    response_deadline_at: String(opp.expires_at || opp.created_at || new Date().toISOString()),
    hotel_responded_at: status === 'hotel_responded' || status === 'visitor_confirmed' ? String(opp.offered_at || '') || null : null,
    visitor_decided_at: status === 'visitor_confirmed' ? String(opp.offered_at || '') || null : null,
    partner_acknowledged_at: getPartnerAckTimestamp(inquiryId, partnerKey),
    visitor_preferred_name: visitorName,
    preferred_arrival_date: arrivalDate,
    requested_adults: Number(snap.requested_adults) || 2,
    requested_children: Number(snap.requested_children) || 0,
    visitor_note: typeof opp.visitor_notes === 'string' ? opp.visitor_notes : null,
    hotel_response_note: null,
    match_id: matchId,
    snapshot: {
      offer_id: String(opp.private_escape_offer_id || ''),
      public_code: String(snap.offer_public_code || 'PE-OFFER'),
      country_code: countryCode,
      region_code: '',
      experience_category: 'thermal_wellness',
      duration_nights: Number(snap.duration_nights) || 0,
      day_spa_access_duration_minutes: null,
      day_spa_access_label: snap.day_spa_access_label || null,
      occupancy_adults: Number(snap.requested_adults) || 2,
      occupancy_children: Number(snap.requested_children) || 0,
      board_basis: (snap.board_basis || 'breakfast') as BoardBasis,
      inclusions: [],
      stay_window_start: arrivalDate,
      stay_window_end: String(opp.requested_end_at || arrivalDate).slice(0, 10),
      availability_pattern: 'selected_dates',
      currency_code: (snap.currency_code || 'EUR') as EscapeCurrency,
      regular_price_minor: Number(snap.regular_price_minor) || 0,
      preferential_price_minor: Number(snap.preferential_price_minor) || 0,
      monetary_saving_minor: Number(snap.monetary_saving_minor) || 0,
      discount_percent: Number(snap.discount_percent) || 20,
      mandatory_charges_summary: '',
      cancellation_conditions: '',
      reference_price_basis: '',
      internal_hotel_ref: String(snap.internal_hotel_ref || ''),
      property_name_snapshot: '',
      property_intro_snapshot: '',
      hospitality_profile_snapshot: {
        property_category: 'boutique_hotel',
        accommodation_categories: [],
        facilities: [],
        reservation_phone: null,
        reservation_email: null,
        official_website: null,
        reservation_instructions: null,
        property_photo_paths: [],
      },
      reservation_phone_snapshot: null,
      reservation_email_snapshot: null,
      official_website_snapshot: null,
      reservation_instructions_snapshot: null,
      snapshot_captured_at: String(opp.created_at || new Date().toISOString()),
    },
  };
}

export async function fetchPartnerPrivateEscapeInquiries(
  ctx?: PartnerPrivateEscapesContext
): Promise<PartnerPrivateEscapeInquiryView[]> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    const scope = resolveDemoPartnerScope(ctx);
    if (scope.active) {
      return getDemoPartnerPrivateEscapeInquiries();
    }
  }

  const cfg = getPartnerResolutionEdgeBase();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return [];
  }

  const partnerKey = String(ctx?.partnerId || session.partnerId || session.publicCode || 'partner');
  const countryCode = String(ctx?.countryCode || session.countryCode || 'RS').trim().toUpperCase();
  const headers = {
    apikey: cfg.anonKey,
    Authorization: `Bearer ${cfg.anonKey}`,
    'x-partner-session': session.sessionToken,
  };

  try {
    const [newRes, activeRes, historyRes] = await Promise.all([
      fetch(`${cfg.url}/opportunities?scope=new`, { method: 'GET', cache: 'no-store', headers }),
      fetch(`${cfg.url}/opportunities?scope=active`, { method: 'GET', cache: 'no-store', headers }),
      fetch(`${cfg.url}/opportunities?scope=history`, { method: 'GET', cache: 'no-store', headers }),
    ]);

    const buckets = await Promise.all(
      [newRes, activeRes, historyRes].map(async (r) => {
        if (!r.ok) return [];
        const d = await r.json().catch(() => ({}));
        return Array.isArray(d?.opportunities) ? d.opportunities : [];
      })
    );

    const byInquiryId = new Map<string, PartnerPrivateEscapeInquiryView>();
    for (const list of buckets) {
      for (const opp of list) {
        if (String(opp?.inquiry_domain || '').toLowerCase() !== 'private_escape') continue;
        const view = mapLivePartnerOpportunityToView(opp, partnerKey, countryCode);
        if (view.inquiry_id && !byInquiryId.has(view.inquiry_id)) {
          byInquiryId.set(view.inquiry_id, view);
        }
      }
    }

    const sorted = Array.from(byInquiryId.values()).sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
    syncPartnerPrivateEscapeAttentionCache(partnerKey, countryCode, sorted);
    return sorted;
  } catch {
    return [];
  }
}

export async function respondPartnerPrivateEscapeInquiry(
  inquiryId: string,
  decision: 'accept' | 'decline',
  responseNote?: string,
  ctx?: PartnerPrivateEscapesContext
): Promise<{ success: boolean; inquiry?: PartnerPrivateEscapeInquiryView; error?: string }> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    const scope = resolveDemoPartnerScope(ctx);
    if (scope.active) {
      return respondDemoPartnerPrivateEscapeInquiry(inquiryId, decision, responseNote);
    }
  }

  const cfg = getPartnerResolutionEdgeBase();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return { success: false, error: 'Active partner session required.' };
  }

  try {
    let matchId = partnerMatchIdCache.get(inquiryId) || '';
    if (!matchId) {
      const latest = await fetchPartnerPrivateEscapeInquiries(ctx);
      matchId = latest.find((i) => i.inquiry_id === inquiryId)?.match_id || '';
    }
    if (!matchId) {
      return { success: false, error: 'Active inquiry match could not be resolved.' };
    }

    const endpoint = decision === 'accept' ? 'accept' : 'decline';
    const res = await fetch(`${cfg.url}/opportunities/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({
        match_id: matchId,
        message: String(responseNote || '').trim(),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false || data?.error) {
      return {
        success: false,
        error: data?.message || data?.error || 'Could not record partner response.',
      };
    }

    const refreshed = await fetchPartnerPrivateEscapeInquiries(ctx);
    return {
      success: true,
      inquiry: refreshed.find((i) => i.inquiry_id === inquiryId),
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export async function acknowledgePartnerPrivateEscapeConfirmation(
  inquiryId: string,
  ctx?: PartnerPrivateEscapesContext
): Promise<{ success: boolean; inquiry?: PartnerPrivateEscapeInquiryView; error?: string }> {
  if (import.meta.env.DEV && isPrivateEscapesDevDemoEnabled()) {
    const scope = resolveDemoPartnerScope(ctx);
    if (scope.active) {
      return acknowledgeDemoPartnerPrivateEscapeConfirmation(inquiryId);
    }
  }

  const session = partnerSessionStorage.getPartnerSession();
  if (!session?.sessionToken) {
    return { success: false, error: 'Active partner session required.' };
  }

  const partnerKey = String(ctx?.partnerId || session.partnerId || session.publicCode || 'partner');
  writePartnerAckTimestamp(inquiryId, partnerKey);
  const refreshed = await fetchPartnerPrivateEscapeInquiries(ctx);
  return {
    success: true,
    inquiry: refreshed.find((i) => i.inquiry_id === inquiryId),
  };
}
