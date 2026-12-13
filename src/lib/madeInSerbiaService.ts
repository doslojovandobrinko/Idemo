/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { safeStorage } from './safeStorage';
import { getSupabaseClient } from './supabaseClient';
import { partnerSessionStorage } from './partnerSessionStorage';
import type {
  MadeInSerbiaProducer,
  MadeInSerbiaV1Role,
  MadeInSerbiaVisitPolicy,
} from './madeInSerbiaConfig';

export const MADE_IN_SERBIA_CACHE_UPDATED_EVENT = 'idemo_made_in_serbia_cache_updated';

const CATALOG_CACHE_KEY = 'idemo_mis_supabase_catalog_cache_v1';
const CATALOG_ETAG_KEY = 'idemo_mis_supabase_catalog_etag_v1';

export interface CachedMadeInSerbiaCatalog {
  supabaseReadEnabled: boolean;
  replyWindowHours: number;
  products: MadeInSerbiaProducer[];
  fetchedAt: string;
}

export interface RealisticReplyDeadlineResult {
  replyBy: Date;
  boundedByCutoff: boolean;
  isViable: boolean;
  displayText: string;
}

export interface PartnerMisCapabilityRecord {
  id: string;
  partner_id: string;
  role: MadeInSerbiaV1Role;
  is_enabled: boolean;
  uses_retail_venue: boolean;
  verification_status: 'draft' | 'pending_review' | 'verified' | 'changes_requested' | 'suspended';
  draft_payload: {
    venue_name?: string;
    venue_city?: string;
    venue_address?: string;
    visit_policy?: MadeInSerbiaVisitPolicy;
    opening_note?: string;
    producer_note?: string;
  };
  published_payload: Record<string, unknown>;
  reviewer_note?: string | null;
  updated_at?: string;
}

export interface PartnerMisProductRoleRecord {
  id: string;
  partner_id: string;
  product_id: string;
  role: MadeInSerbiaV1Role;
  verification_status: 'pending_review' | 'verified' | 'rejected' | 'suspended';
  curator_locked: boolean;
  reviewer_note?: string | null;
  made_in_serbia_products?: {
    id: string;
    slug: string;
    product_name_en: string;
    country_code?: string;
  };
}

export interface PartnerMisOfferRecord {
  id: string;
  product_id: string;
  partner_id: string;
  product_role_id: string;
  host_display_name: string;
  starts_at: string;
  ends_at: string;
  request_deadline: string;
  venue_name: string;
  venue_city: string;
  indicative_price_display: string;
  min_guests: number;
  max_guests: number;
  status: 'draft' | 'published' | 'full' | 'cancelled' | 'suspended' | 'expired';
  made_in_serbia_products?: {
    id: string;
    slug: string;
    product_name_en: string;
    country_code?: string;
  };
}

export interface PartnerMisAvailableProduct {
  id: string;
  slug: string;
  product_name_en: string;
  named_maker: string | null;
  origin_locality: string;
  origin_region_code: string;
  country_code?: string;
}

export interface PartnerMisPassportResponse {
  success: boolean;
  error?: string;
  capabilities?: PartnerMisCapabilityRecord[];
  product_roles?: PartnerMisProductRoleRecord[];
  offers?: PartnerMisOfferRecord[];
  available_products?: PartnerMisAvailableProduct[];
}

function getSupabaseFunctionBaseUrl(): string | null {
  const url =
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_URL) || '';
  if (!url) return null;
  return `${String(url).replace(/\/+$/, '')}/functions/v1`;
}

function getSupabaseAnonKey(): string {
  return (
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_ANON_KEY) || ''
  );
}

function emitCacheUpdatedEvent(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(MADE_IN_SERBIA_CACHE_UPDATED_EVENT));
  }
}

/**
 * Computes the realistic host reply deadline for a scheduled Made in Serbia tasting:
 * LEAST(now + replyWindowHours, session request_deadline), enforcing a 30-minute viability guard.
 */
function formatReplyDeadlineDisplay(dt: Date): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Belgrade',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt);
  } catch {
    return dt.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function computeRealisticReplyDeadline(
  now: Date,
  requestDeadlineIso: string | undefined,
  replyWindowHours = 12
): RealisticReplyDeadlineResult {
  const safeHours = Number.isFinite(replyWindowHours) && replyWindowHours > 0 ? replyWindowHours : 12;
  const defaultReplyBy = new Date(now.getTime() + safeHours * 3600 * 1000);
  const cutoffTs = requestDeadlineIso ? Date.parse(requestDeadlineIso) : Number.NaN;

  if (!Number.isFinite(cutoffTs)) {
    return {
      replyBy: defaultReplyBy,
      boundedByCutoff: false,
      isViable: true,
      displayText: formatReplyDeadlineDisplay(defaultReplyBy),
    };
  }

  const cutoffDate = new Date(cutoffTs);
  const minViableTs = now.getTime() + 30 * 60 * 1000;
  const isViable = cutoffTs >= minViableTs;

  if (cutoffTs <= defaultReplyBy.getTime()) {
    return {
      replyBy: cutoffDate,
      boundedByCutoff: true,
      isViable,
      displayText: formatReplyDeadlineDisplay(cutoffDate),
    };
  }

  return {
    replyBy: defaultReplyBy,
    boundedByCutoff: false,
    isViable,
    displayText: formatReplyDeadlineDisplay(defaultReplyBy),
  };
}

/**
 * Resolves a human-approved Studio translation override for an operational partner note
 * (such as stockist opening_note), falling back cleanly to the canonical source note.
 */
export function resolveOperationalNote(
  fallbackNote: string | undefined,
  translationOverrides: Record<string, Record<string, string>> | undefined,
  language: string,
  fieldKey = 'opening_note'
): string | undefined {
  const normLang = String(language || 'en').toLowerCase().slice(0, 2);
  const langOverrides = translationOverrides?.[normLang];
  const translated = langOverrides?.[fieldKey];
  if (translated && translated.trim().length > 0) {
    return translated.trim();
  }
  return fallbackNote;
}

export function getCachedMadeInSerbiaCatalog(): CachedMadeInSerbiaCatalog | null {
  try {
    const raw = safeStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as CachedMadeInSerbiaCatalog;
  } catch {
    return null;
  }
}

export async function fetchMadeInSerbiaPublicCatalog(): Promise<CachedMadeInSerbiaCatalog | null> {
  const baseUrl = getSupabaseFunctionBaseUrl();
  if (!baseUrl) return getCachedMadeInSerbiaCatalog();

  try {
    const headers: Record<string, string> = {};
    const anonKey = getSupabaseAnonKey();
    if (anonKey) {
      headers.apikey = anonKey;
      headers.Authorization = `Bearer ${anonKey}`;
    }
    const existingEtag = safeStorage.getItem(CATALOG_ETAG_KEY);
    if (existingEtag) {
      headers['If-None-Match'] = existingEtag;
    }

    const res = await fetch(`${baseUrl}/made_in_serbia_public`, {
      method: 'GET',
      headers,
    });

    if (res.status === 304) {
      return getCachedMadeInSerbiaCatalog();
    }

    if (!res.ok) {
      return getCachedMadeInSerbiaCatalog();
    }

    const json = await res.json();
    if (!json?.success) {
      return getCachedMadeInSerbiaCatalog();
    }

    const nextCache: CachedMadeInSerbiaCatalog = {
      supabaseReadEnabled: Boolean(json.supabase_read_enabled),
      replyWindowHours:
        typeof json.reply_window_hours === 'number' && json.reply_window_hours > 0
          ? json.reply_window_hours
          : 12,
      products: Array.isArray(json.products) ? json.products : [],
      fetchedAt: new Date().toISOString(),
    };

    safeStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(nextCache));
    const responseEtag = res.headers.get('etag');
    if (responseEtag) {
      safeStorage.setItem(CATALOG_ETAG_KEY, responseEtag);
    }
    emitCacheUpdatedEvent();
    return nextCache;
  } catch {
    return getCachedMadeInSerbiaCatalog();
  }
}

// ============================================================================
// PARTNER PORTAL API HELPERS (Authenticated via x-partner-session)
// ============================================================================

async function partnerMisFetch<T>(
  subPath: string,
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<T & { success: boolean; error?: string }> {
  const baseUrl = getSupabaseFunctionBaseUrl();
  const sessionToken = partnerSessionStorage.getPartnerSession()?.sessionToken || null;

  if (!baseUrl || !sessionToken) {
    return {
      success: false,
      error: 'Partner session is not connected to Supabase.',
    } as T & { success: boolean; error?: string };
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-partner-session': sessionToken,
    };
    const anonKey = getSupabaseAnonKey();
    if (anonKey) headers.apikey = anonKey;

    const res = await fetch(`${baseUrl}/partner_resolution${subPath}`, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(body || {}) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      return {
        ...json,
        success: false,
        error: json?.message || json?.error || `Request failed (${res.status})`,
      };
    }
    return json;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error reaching partner portal.',
    } as T & { success: boolean; error?: string };
  }
}

export function fetchPartnerMadeInSerbiaPassport(
  countryCode?: string
): Promise<PartnerMisPassportResponse> {
  const qs = countryCode ? `?country_code=${encodeURIComponent(countryCode.toUpperCase())}` : '';
  return partnerMisFetch<PartnerMisPassportResponse>(`/made-in-serbia/passport${qs}`, 'GET');
}

export function savePartnerMadeInSerbiaCapability(payload: {
  role: MadeInSerbiaV1Role;
  is_enabled: boolean;
  uses_retail_venue?: boolean;
  draft_payload?: Record<string, unknown>;
  country_code?: string;
}): Promise<{
  success: boolean;
  error?: string;
  capability?: PartnerMisCapabilityRecord;
  cascaded_tasting_re_review?: boolean;
}> {
  return partnerMisFetch('/made-in-serbia/capability', 'POST', payload);
}

export function savePartnerMadeInSerbiaProductRole(payload: {
  product_id: string;
  role: MadeInSerbiaV1Role;
  action?: 'upsert' | 'remove';
  country_code?: string;
}): Promise<{
  success: boolean;
  error?: string;
  product_role?: PartnerMisProductRoleRecord;
  removed?: boolean;
}> {
  return partnerMisFetch('/made-in-serbia/product-role', 'POST', payload);
}

export function proposePartnerMadeInSerbiaEntry(payload: {
  product_name: string;
  origin_locality: string;
  maker_name?: string;
  role: MadeInSerbiaV1Role;
  notes?: string;
  country_code?: string;
}): Promise<{ success: boolean; error?: string; proposal?: { id: string; status: string } }> {
  return partnerMisFetch('/made-in-serbia/propose-entry', 'POST', payload);
}

export function updatePartnerMadeInSerbiaOfferStatus(payload: {
  offer_id: string;
  status: 'full' | 'cancelled';
  reason?: string;
}): Promise<{
  success: boolean;
  error?: string;
  status?: string;
  withdrawn_unconfirmed_count?: number;
  confirmed_guests_notified?: number;
}> {
  return partnerMisFetch('/made-in-serbia/offer-status', 'POST', payload);
}

// ============================================================================
// STUDIO GOVERNANCE API HELPERS (Authenticated via Studio Supabase JWT)
// ============================================================================

async function studioMisFetch<T>(
  subPath: string,
  method: 'GET' | 'POST',
  body?: Record<string, unknown>
): Promise<T & { success: boolean; error?: string }> {
  const baseUrl = getSupabaseFunctionBaseUrl();
  const supabase = getSupabaseClient();

  if (!baseUrl || !supabase) {
    return {
      success: false,
      error: 'Supabase Studio client is not configured.',
    } as T & { success: boolean; error?: string };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (!accessToken) {
      return {
        success: false,
        error: 'Sign in to IDEMO Studio to manage Supabase Made in Serbia governance.',
      } as T & { success: boolean; error?: string };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    };
    const anonKey = getSupabaseAnonKey();
    if (anonKey) headers.apikey = anonKey;

    const res = await fetch(`${baseUrl}/partner_resolution${subPath}`, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(body || {}) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      return {
        ...json,
        success: false,
        error: json?.message || json?.error || `Studio request failed (${res.status})`,
      };
    }
    return json;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Network error reaching IDEMO Studio governance API.',
    } as T & { success: boolean; error?: string };
  }
}

export function fetchStudioMadeInSerbiaOverview(): Promise<{
  success: boolean;
  error?: string;
  supabase_read_enabled?: boolean;
  producers?: any[];
  products?: any[];
  capabilities?: any[];
  product_roles?: any[];
  offers?: any[];
  product_links?: Array<{
    id: string;
    product_id: string;
    recommendation_id: string;
    is_primary: boolean;
    display_order: number;
    recommendations?: { id: string; source_id: string; title?: string };
  }>;
  available_recommendations?: Array<{
    id: string;
    source_id: string;
    title?: string;
    location?: string;
  }>;
}> {
  return studioMisFetch('/studio/made-in-serbia/overview', 'GET');
}

export async function saveStudioMadeInSerbiaProductLinks(payload: {
  product_id: string;
  recommendation_source_ids: string[];
  primary_source_id?: string;
  regional_signature?: boolean;
}): Promise<{
  success: boolean;
  error?: string;
  linked_count?: number;
  unresolved_source_ids?: string[];
  regional_signature?: boolean;
}> {
  const res = await studioMisFetch<{
    linked_count?: number;
    unresolved_source_ids?: string[];
    regional_signature?: boolean;
  }>('/studio/made-in-serbia/product-links', 'POST', payload);
  if (res.success) {
    // Refresh public ETag cache so Explore & Made in Serbia detail screens reflect Studio updates immediately
    void fetchMadeInSerbiaPublicCatalog();
  }
  return res;
}

export function reviewStudioMadeInSerbiaCapability(payload: {
  capability_id: string;
  new_status: 'verified' | 'changes_requested' | 'suspended';
  reviewer_note?: string;
  translation_overrides?: Record<string, Record<string, string>>;
}): Promise<{ success: boolean; error?: string }> {
  return studioMisFetch('/studio/made-in-serbia/review-capability', 'POST', payload);
}

export function reviewStudioMadeInSerbiaProductRole(payload: {
  product_role_id: string;
  new_status: 'verified' | 'rejected' | 'suspended';
  reviewer_note?: string;
  curator_locked?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  return studioMisFetch('/studio/made-in-serbia/review-product-role', 'POST', payload);
}

export function saveStudioMadeInSerbiaOffer(offer: {
  product_id: string;
  partner_id: string;
  product_role_id: string;
  host_display_name: string;
  starts_at: string;
  ends_at: string;
  request_deadline: string;
  venue_name: string;
  venue_city: string;
  venue_address?: string | null;
  indicative_price_display: string;
  inclusions_en?: string | null;
  languages?: string[];
  min_guests?: number;
  max_guests?: number;
  status?: 'draft' | 'published' | 'full' | 'cancelled' | 'suspended';
}, offerId?: string): Promise<{ success: boolean; error?: string; offer?: any }> {
  return studioMisFetch('/studio/made-in-serbia/offer', 'POST', {
    offer_id: offerId || null,
    offer,
  });
}

export function updateStudioMadeInSerbiaOfferStatus(
  offerId: string,
  status: 'published' | 'full' | 'cancelled' | 'suspended',
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  return studioMisFetch('/studio/made-in-serbia/offer', 'POST', {
    action: 'update_status',
    offer_id: offerId,
    status,
    reason: reason || null,
  });
}
