import { safeStorage } from './safeStorage';
import { getSupabaseClient } from './supabaseClient';
import { COUNTRY_BY_CODE, type CountryIsoCode } from '../config/countries';

const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
function getEnvVar(key: string): string {
  if (metaEnv[key]) return metaEnv[key];
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key] as string;
  }
  return '';
}

export type PersonalRequestCategory =
  | 'culture_heritage'
  | 'nature_outdoor'
  | 'gastronomy_wine'
  | 'wellness_medical'
  | 'transfer_logistics'
  | 'other';

export interface PersonalRequestConfig {
  success: boolean;
  country_code: string;
  enabled: boolean;
  countries: Array<{ code: string; name: string }>;
  service_areas: Array<{ id: string; code: string; name: string; country_code: string }>;
  languages: Array<{ id: string; code: string; name: string }>;
}

export interface OpenWhiteboardRequest {
  id: string;
  public_reference_code: string;
  country_code: string;
  service_area_id: string | null;
  service_area_name: string | null;
  destination_label: string;
  preferred_date: string;
  alternative_date: string | null;
  duration_label: string | null;
  party_size: number;
  preferred_language_id: string;
  preferred_language_code: string;
  preferred_language_name: string;
  budget_amount: number | null;
  budget_currency: string | null;
  budget_scope: 'total' | 'per_person' | null;
  experience_category: PersonalRequestCategory | null;
  description: string;
  round_number: number;
  remaining_slots: number;
  max_proposals: number;
  expires_at: string;
  created_at: string;
}

export interface VisitorPersonalRequestProposal {
  proposal_id: string;
  round_number: number;
  partner_id: string;
  partner_name: string;
  partner_code: string;
  response_type: 'accept_as_requested' | 'propose_alternative';
  message: string;
  proposed_start_at: string | null;
  proposed_end_at: string | null;
  status: 'submitted' | 'selected' | 'declined' | 'not_selected' | 'expired' | 'withdrawn';
  created_at: string;
  passport: {
    intro_published: string | null;
    photo_url: string | null;
    partner_type: string | null;
    published_languages: string[];
    transport_capacity: string | null;
    guide_licence: string | null;
  };
}

export interface VisitorPersonalRequestStatus {
  success: boolean;
  request?: {
    id: string;
    public_reference_code: string;
    country_code: string;
    service_area_id: string | null;
    service_area_name: string | null;
    destination_label: string;
    preferred_date: string;
    alternative_date: string | null;
    duration_label: string | null;
    party_size: number;
    preferred_language_id: string;
    preferred_language_code: string;
    preferred_language_name: string;
    budget_amount: number | null;
    budget_currency: string | null;
    budget_scope: 'total' | 'per_person' | null;
    experience_category: PersonalRequestCategory | null;
    description: string;
    status: 'open' | 'proposals_full' | 'selected' | 'expired' | 'cancelled' | 'hidden';
    round_number: number;
    max_proposals: number;
    proposal_count: number;
    expires_at: string;
    selected_proposal_id: string | null;
    converted_inquiry_id: string | null;
    created_at: string;
  };
  proposals?: VisitorPersonalRequestProposal[];
  selected_partner_contact?: {
    partner_id: string;
    partner_name: string;
    partner_code: string;
    contact_phone: string | null;
    contact_email: string | null;
  } | null;
  error?: string;
  message?: string;
}

export interface StoredVisitorPersonalRequestRef {
  requestId: string;
  referenceCode: string;
  rawToken: string;
  countryCode: string;
  destinationLabel: string;
  createdAt: string;
}

export interface ConfirmedPartnerIntroContact {
  success: boolean;
  partner_name?: string;
  partner_code?: string;
  intro_published?: string | null;
  photo_url?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  message?: string;
}

const VISITOR_PERSONAL_REQUESTS_KEY = 'idemo_visitor_personal_requests_v1';

/**
 * Deterministic Contact / PII Screener (mirrors Edge Function server-side rules).
 * Prevents accidental contact details in public Whiteboard text and pre-handshake partner replies.
 */
export function screenForContactDetails(rawText: string): { blocked: boolean; reason?: string } {
  const text = (rawText || '').trim();
  if (!text) return { blocked: false };

  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) {
    return {
      blocked: true,
      reason: 'Email addresses are not permitted here. Contact exchange happens only after partner selection.',
    };
  }

  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|rs|me|hr|hu|eu|io|co|info|biz)\b)/i.test(text)) {
    return {
      blocked: true,
      reason: 'Website links and domains are not permitted in public requests or initial proposals.',
    };
  }

  if (/(^|\s)@[a-z0-9._]{3,}/i.test(text)) {
    return {
      blocked: true,
      reason: 'Social media handles (@username) are not permitted.',
    };
  }

  if (/\b(whatsapp|viber|telegram|signal|wechat|instagram|insta|facebook|fb\.com|t\.me|wa\.me)\b/i.test(text)) {
    return {
      blocked: true,
      reason: 'Messaging apps and social handles are not permitted before confirmation.',
    };
  }

  const phoneMatches = text.match(/(?:\+?\d[\d\s().-]{6,}\d)/g) || [];
  for (const m of phoneMatches) {
    const digitsOnly = m.replace(/\D/g, '');
    if (/^(19|20)\d{2}[-./]\d{1,2}[-./]\d{1,2}$/.test(m.trim())) continue;
    if (/^\d{1,2}[-./]\d{1,2}[-./](19|20)\d{2}$/.test(m.trim())) continue;
    if (digitsOnly.length >= 7) {
      return {
        blocked: true,
        reason: 'Phone numbers are not permitted. Direct contact is shared only after partner selection.',
      };
    }
  }

  return { blocked: false };
}

function getBaseFnUrl(fnName: string): { baseUrl: string; anonKey: string } | null {
  const supabaseUrl = getEnvVar('VITE_SUPABASE_URL').trim();
  const anonKey = getEnvVar('VITE_SUPABASE_ANON_KEY').trim();
  if (!supabaseUrl || !anonKey) return null;
  return { baseUrl: `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/${fnName}`, anonKey };
}

export function getStoredVisitorPersonalRequests(): StoredVisitorPersonalRequestRef[] {
  try {
    const raw = safeStorage.getItem(VISITOR_PERSONAL_REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getStoredVisitorPersonalRequestsForCountry(
  countryCode: string
): StoredVisitorPersonalRequestRef[] {
  const normalized = (countryCode || '').toUpperCase();
  return getStoredVisitorPersonalRequests().filter(
    (r) => !r.countryCode || r.countryCode.toUpperCase() === normalized
  );
}

export function saveVisitorPersonalRequestRef(ref: StoredVisitorPersonalRequestRef): void {
  try {
    const existing = getStoredVisitorPersonalRequests().filter((r) => r.requestId !== ref.requestId);
    const updated = [ref, ...existing].slice(0, 20);
    safeStorage.setItem(VISITOR_PERSONAL_REQUESTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function removeVisitorPersonalRequestRef(requestId: string): void {
  try {
    const existing = getStoredVisitorPersonalRequests().filter((r) => r.requestId !== requestId);
    safeStorage.setItem(VISITOR_PERSONAL_REQUESTS_KEY, JSON.stringify(existing));
  } catch {
    // Ignore
  }
}

export function normalizePersonalRequestLanguages(
  rows: unknown
): Array<{ id: string; code: string; name: string }> {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  const normalized: Array<{ id: string; code: string; name: string }> = [];
  for (const raw of rows as Array<Record<string, unknown>>) {
    const id = typeof raw?.id === 'string' ? raw.id.trim() : '';
    const code = typeof raw?.code === 'string' ? raw.code.trim() : '';
    const name = typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim() : code;
    if (!id || !code || code.toLowerCase() === 'en-test' || seen.has(id)) continue;
    seen.add(id);
    normalized.push({ id, code, name });
  }
  return normalized.sort((a, b) => a.name.localeCompare(b.name));
}

export function selectDefaultPersonalRequestLanguageId(
  languages: Array<{ id: string; code: string; name: string }>,
  uiLanguage: string
): string {
  if (!languages || languages.length === 0) return '';
  const uiCode = String(uiLanguage || 'en').toLowerCase().split('-')[0];
  const match =
    languages.find((l) => l.code.toLowerCase() === uiCode) ||
    languages.find((l) => l.code.toLowerCase() === 'en') ||
    languages[0];
  return match?.id || '';
}

export function sanitizePartySizeInput(raw: string, maxDigits = 2): string {
  return String(raw ?? '')
    .replace(/\D/g, '')
    .slice(0, maxDigits);
}

export function parsePartySizeInput(raw: string, min = 1, max = 50): number | null {
  const trimmed = String(raw ?? '').trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

export async function fetchPersonalRequestConfig(countryCode: string): Promise<PersonalRequestConfig> {
  const normalizedCountry = String(countryCode || 'RS').trim().toUpperCase();
  const cfg = getBaseFnUrl('personal_requests');
  let result: PersonalRequestConfig = {
    success: false,
    country_code: normalizedCountry,
    enabled: false,
    countries: [],
    service_areas: [],
    languages: [],
  };

  if (cfg) {
    try {
      const res = await fetch(`${cfg.baseUrl}/config?country=${encodeURIComponent(normalizedCountry)}`, {
        headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` },
      });
      const data = await res.json();
      if (data && typeof data === 'object') {
        result = {
          success: Boolean(data.success),
          country_code: String(data.country_code || normalizedCountry).toUpperCase(),
          enabled: Boolean(data.enabled),
          countries: Array.isArray(data.countries) ? data.countries : [],
          service_areas: Array.isArray(data.service_areas)
            ? data.service_areas
                .filter((a: any) => a?.id && (a?.name || a?.name_en))
                .map((a: any) => ({
                  id: String(a.id),
                  code: String(a.code || ''),
                  name: String(a.name || a.name_en).trim(),
                  country_code: String(a.country_code || normalizedCountry).toUpperCase(),
                }))
            : [],
          languages: normalizePersonalRequestLanguages(data.languages),
        };
      }
    } catch {
      // Fall through to authoritative public taxonomy fallback below
    }
  }

  // Zero-redeploy authoritative fallback: if /config omitted languages or service_areas,
  // read directly from publicly readable public.languages / public.service_areas via RLS.
  if (result.languages.length === 0 || result.service_areas.length === 0) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const [langFallback, areaFallback] = await Promise.all([
          result.languages.length === 0
            ? supabase
                .from('languages')
                .select('id, code, name')
                .neq('code', 'en-test')
                .order('name', { ascending: true })
            : Promise.resolve({ data: null }),
          result.service_areas.length === 0
            ? supabase
                .from('service_areas')
                .select('id, code, name_en, country_code')
                .eq('country_code', normalizedCountry)
                .order('name_en', { ascending: true })
            : Promise.resolve({ data: null }),
        ]);

        if (result.languages.length === 0 && Array.isArray(langFallback?.data)) {
          result.languages = normalizePersonalRequestLanguages(langFallback.data);
        }
        if (result.service_areas.length === 0 && Array.isArray(areaFallback?.data)) {
          result.service_areas = areaFallback.data
            .filter((a: any) => a?.id && a?.name_en)
            .map((a: any) => ({
              id: String(a.id),
              code: String(a.code || ''),
              name: String(a.name_en).trim(),
              country_code: String(a.country_code || normalizedCountry).toUpperCase(),
            }));
        }
      } catch {
        // Keep safe defaults
      }
    }
  }

  return result;
}

export async function createPersonalRequest(payload: {
  country_code: string;
  service_area_id?: string | null;
  destination_label: string;
  preferred_date: string;
  alternative_date?: string | null;
  duration_label?: string | null;
  party_size: number;
  preferred_language_id: string;
  budget_amount?: number | null;
  budget_currency?: string;
  budget_scope?: 'total' | 'per_person' | null;
  experience_category?: PersonalRequestCategory | null;
  description: string;
  visitor_preferred_name?: string | null;
  visitor_external_id?: string | null;
  client_request_id?: string;
}) {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) return { success: false, error: 'NOT_CONFIGURED', message: 'Backend is not configured.' };
  const res = await fetch(`${cfg.baseUrl}/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
    },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function fetchOpenWhiteboardRequests(params: {
  countryCode: string;
  serviceAreaId?: string | null;
  page?: number;
  pageSize?: number;
}): Promise<{
  success: boolean;
  enabled: boolean;
  country_code: string;
  page: number;
  page_size: number;
  total_count: number;
  requests: OpenWhiteboardRequest[];
  message?: string;
}> {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) {
    return {
      success: false,
      enabled: false,
      country_code: params.countryCode,
      page: 1,
      page_size: 20,
      total_count: 0,
      requests: [],
    };
  }
  const qs = new URLSearchParams({
    country: params.countryCode.toUpperCase(),
    page: String(params.page || 1),
    page_size: String(params.pageSize || 20),
  });
  if (params.serviceAreaId) qs.set('service_area_id', params.serviceAreaId);

  const res = await fetch(`${cfg.baseUrl}/whiteboard?${qs.toString()}`, {
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}` },
  });
  return res.json();
}

export async function submitPartnerWhiteboardProposal(params: {
  partnerSessionToken: string;
  requestId: string;
  responseType: 'accept_as_requested' | 'propose_alternative';
  message: string;
  proposedStartAt?: string | null;
  proposedEndAt?: string | null;
}) {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) return { success: false, error: 'NOT_CONFIGURED', message: 'Backend is not configured.' };
  const res = await fetch(`${cfg.baseUrl}/reply`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
      'x-partner-session': params.partnerSessionToken,
    },
    body: JSON.stringify({
      request_id: params.requestId,
      response_type: params.responseType,
      message: params.message,
      proposed_start_at: params.proposedStartAt || null,
      proposed_end_at: params.proposedEndAt || null,
    }),
  });
  return res.json();
}

export async function fetchVisitorPersonalRequestStatus(
  requestId: string,
  rawToken: string
): Promise<VisitorPersonalRequestStatus> {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) return { success: false, error: 'NOT_CONFIGURED' };
  const res = await fetch(`${cfg.baseUrl}/visitor/status?request_id=${encodeURIComponent(requestId)}`, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
      'x-visitor-token': rawToken,
    },
  });
  return res.json();
}

export async function selectPersonalRequestProposal(
  requestId: string,
  rawToken: string,
  proposalId: string
) {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) return { success: false, error: 'NOT_CONFIGURED' };
  const res = await fetch(`${cfg.baseUrl}/visitor/select`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
      'x-visitor-token': rawToken,
    },
    body: JSON.stringify({ request_id: requestId, proposal_id: proposalId }),
  });
  return res.json();
}

export async function performVisitorPersonalRequestAction(
  requestId: string,
  rawToken: string,
  action: 'decline_proposal' | 'reopen' | 'cancel',
  proposalId?: string
) {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) return { success: false, error: 'NOT_CONFIGURED' };
  const res = await fetch(`${cfg.baseUrl}/visitor/action`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
      'x-visitor-token': rawToken,
    },
    body: JSON.stringify({ request_id: requestId, action, proposal_id: proposalId || null }),
  });
  return res.json();
}

/**
 * Strictly normalizes a visitor_resolution /partner-introduction payload.
 * Rejects responses where introduction_available === false or where neither
 * published phone nor published email is present, preventing empty "unlocked" cards.
 */
export function parseConfirmedPartnerIntroResponse(data: any): ConfirmedPartnerIntroContact {
  if (!data?.success || data.introduction_available === false) {
    return {
      success: false,
      partner_name: typeof data?.partner_name === 'string' ? data.partner_name : undefined,
      partner_code: typeof data?.partner_code === 'string' ? data.partner_code : undefined,
      message: data?.message || 'Unable to load partner contact.',
    };
  }

  const introObj =
    data.introduction && typeof data.introduction === 'object' ? data.introduction : null;

  const rawPhone =
    introObj?.contact_phone ??
    introObj?.published_contact_phone ??
    data.contact_phone ??
    data.published_contact_phone ??
    null;
  const rawEmail =
    introObj?.contact_email ??
    introObj?.published_contact_email ??
    data.contact_email ??
    data.published_contact_email ??
    null;

  const contactPhone = typeof rawPhone === 'string' && rawPhone.trim() ? rawPhone.trim() : null;
  const contactEmail = typeof rawEmail === 'string' && rawEmail.trim() ? rawEmail.trim() : null;

  const partnerName =
    (typeof introObj?.partner_name === 'string' && introObj.partner_name.trim()) ||
    (typeof data.partner_name === 'string' && data.partner_name.trim()) ||
    undefined;
  const partnerCode =
    (typeof introObj?.partner_code === 'string' && introObj.partner_code.trim()) ||
    (typeof data.partner_code === 'string' && data.partner_code.trim()) ||
    undefined;

  if (!contactPhone && !contactEmail) {
    return {
      success: false,
      partner_name: partnerName,
      partner_code: partnerCode,
      message: data?.message || 'Direct partner contact details are not available yet.',
    };
  }

  return {
    success: true,
    partner_name: partnerName,
    partner_code: partnerCode,
    intro_published:
      typeof data.introduction === 'string'
        ? data.introduction
        : (introObj?.intro_published ?? data.intro_published ?? null),
    photo_url: introObj?.photo_url ?? data.photo_url ?? null,
    contact_phone: contactPhone,
    contact_email: contactEmail,
  };
}

/**
 * Reuses EXISTING visitor_resolution /partner-introduction verbatim after selection
 * to unlock the selected partner's approved direct contact details (visitor-initiated).
 */
export async function fetchConfirmedPartnerIntroduction(
  convertedInquiryId: string,
  rawToken: string
): Promise<ConfirmedPartnerIntroContact> {
  const cfg = getBaseFnUrl('visitor_resolution');
  if (!cfg) return { success: false, message: 'Backend is not configured.' };
  const res = await fetch(
    `${cfg.baseUrl}/partner-introduction?inquiry_id=${encodeURIComponent(convertedInquiryId)}`,
    {
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
        'x-visitor-token': rawToken,
      },
    }
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    return { success: false, message: data?.message || data?.error || 'Unable to load partner contact.' };
  }
  return parseConfirmedPartnerIntroResponse(data);
}

export async function fetchStudioPersonalRequests(studioToken: string, countryCode?: string) {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) return { success: false, enabled_countries: [], requests: [] };
  const qs = countryCode ? `?country=${encodeURIComponent(countryCode.toUpperCase())}` : '';
  const res = await fetch(`${cfg.baseUrl}/admin/list${qs}`, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${studioToken}`,
    },
  });
  return res.json();
}

export async function toggleStudioPersonalRequestsCountry(
  studioToken: string,
  countryCode: string,
  enabled: boolean
) {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) return { success: false };
  const res = await fetch(`${cfg.baseUrl}/admin/toggle`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.anonKey,
      Authorization: `Bearer ${studioToken}`,
    },
    body: JSON.stringify({ country_code: countryCode.toUpperCase(), enabled }),
  });
  return res.json();
}

export async function moderateStudioPersonalRequest(
  studioToken: string,
  requestId: string,
  action: 'hide' | 'close',
  reason?: string
) {
  const cfg = getBaseFnUrl('personal_requests');
  if (!cfg) return { success: false };
  const res = await fetch(`${cfg.baseUrl}/admin/moderate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: cfg.anonKey,
      Authorization: `Bearer ${studioToken}`,
    },
    body: JSON.stringify({ request_id: requestId, action, reason }),
  });
  return res.json();
}

export interface PersonalRequestsUiCopy {
  ctaHeading: string;
  ctaSupportingText: string;
  searchEmptyCtaHeading: string;
  ctaPrompt: string;
  ctaButton: string;
  modalTitle: string;
  modalSubtitle: string;
  destinationLabel: string;
  destinationPlaceholder: string;
  regionLabel: string;
  allRegions: string;
  preferredDateLabel: string;
  altDateLabel: string;
  durationLabel: string;
  durationPlaceholder: string;
  partySizeLabel: string;
  languageLabel: string;
  budgetLabel: string;
  budgetTotal: string;
  budgetPerPerson: string;
  categoryLabel: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  preferredNameLabel: string;
  preferredNameHint: string;
  optionalTag: string;
  previewButton: string;
  publishButton: string;
  backToEdit: string;
  privacyNotice: string;
  previewHeading: string;
  submittedTitle: string;
  submittedBody: string;
  openPlanner: string;
  whiteboardTitle: string;
  whiteboardSubtitle: string;
  whiteboardEmpty: string;
  whiteboardDisabled: string;
  refreshLabel: string;
  replyButton: string;
  slotsOpen: string;
  myRequestsTitle: string;
  selectConfirmBtn: string;
  declineBtn: string;
  reopenBtn: string;
  cancelRequestBtn: string;
  contactUnlockedHeading: string;
  contactUnlockedHint: string;
}

const UI_COPY: Record<string, PersonalRequestsUiCopy> = {
  en: {
    ctaHeading: 'Looking for something special?',
    ctaSupportingText: 'Tell us what you have in mind.',
    searchEmptyCtaHeading: "Didn't find what you were looking for?",
    ctaPrompt: 'Looking for something specific outside our curated list?',
    ctaButton: 'Make a personal request',
    modalTitle: 'Make a Personal Request',
    modalSubtitle: 'Receive up to 3 tailored proposals from verified local IDEMO partners.',
    destinationLabel: 'Destination or locality',
    destinationPlaceholder: 'e.g. Belgrade, Fruška Gora, Zlatibor',
    regionLabel: 'Region',
    allRegions: 'Any region in country',
    preferredDateLabel: 'Preferred date',
    altDateLabel: 'Alternative date',
    durationLabel: 'Duration',
    durationPlaceholder: 'e.g. Half day, Full day, 2 days',
    partySizeLabel: 'Party size',
    languageLabel: 'Preferred language',
    budgetLabel: 'Indicative budget (EUR)',
    budgetTotal: 'Total',
    budgetPerPerson: 'Per person',
    categoryLabel: 'Experience type',
    descriptionLabel: 'What would you like to experience?',
    descriptionPlaceholder: 'Describe your interests, pace, or special wishes (max 500 characters). Do not include phone, email, or hotel address.',
    preferredNameLabel: 'Preferred name or nickname',
    preferredNameHint: 'Private — never shown on the Partner Whiteboard.',
    optionalTag: 'Optional',
    previewButton: 'Review anonymous preview',
    publishButton: 'Publish personal request',
    backToEdit: 'Edit request',
    privacyNotice:
      'Your request will appear anonymously on the IDEMO Partner Whiteboard so eligible local partners can respond. Do not include contact details, accommodation addresses, or private information.',
    previewHeading: 'Anonymous Whiteboard Preview',
    submittedTitle: 'Personal Request Published',
    submittedBody: 'Verified local partners can now submit up to 3 proposals. Review them anytime in My Planner.',
    openPlanner: 'View in My Planner',
    whiteboardTitle: 'Open visitor requests',
    whiteboardSubtitle: 'Anonymous requests from travelers looking for local partners — up to three proposals per request.',
    whiteboardEmpty: 'No open visitor requests in this region right now.',
    whiteboardDisabled: 'Open visitor requests are not currently active in this country.',
    refreshLabel: 'Refresh',
    replyButton: 'Prepare an offer',
    slotsOpen: 'slots open',
    myRequestsTitle: 'Personal Requests',
    selectConfirmBtn: 'Select & Confirm Partner',
    declineBtn: 'Decline',
    reopenBtn: 'Reopen Request',
    cancelRequestBtn: 'Cancel Request',
    contactUnlockedHeading: 'Direct Partner Contact Unlocked',
    contactUnlockedHint: 'Your contact details remain private. Reach out directly to your selected partner whenever you are ready.',
  },
  sr: {
    ctaHeading: 'Tražite nešto posebno?',
    ctaSupportingText: 'Recite nam šta imate na umu.',
    searchEmptyCtaHeading: 'Niste pronašli ono što tražite?',
    ctaPrompt: 'Tražite nešto posebno izvan naše odabrane liste?',
    ctaButton: 'Pošaljite lični zahtev',
    modalTitle: 'Lični zahtev',
    modalSubtitle: 'Primite do 3 prilagođena predloga od verifikovanih lokalnih IDEMO partnera.',
    destinationLabel: 'Destinacija ili mesto',
    destinationPlaceholder: 'npr. Beograd, Fruška gora, Zlatibor',
    regionLabel: 'Regija',
    allRegions: 'Bilo koja regija u zemlji',
    preferredDateLabel: 'Željeni datum',
    altDateLabel: 'Alternativni datum',
    durationLabel: 'Trajanje',
    durationPlaceholder: 'npr. Pola dana, Ceo dan, 2 dana',
    partySizeLabel: 'Broj osoba',
    languageLabel: 'Željeni jezik',
    budgetLabel: 'Okvirni budžet (EUR)',
    budgetTotal: 'Ukupno',
    budgetPerPerson: 'Po osobi',
    categoryLabel: 'Vrsta iskustva',
    descriptionLabel: 'Šta biste želeli da doživite?',
    descriptionPlaceholder: 'Opišite interesovanja i tempo (maks. 500 znakova). Ne unosite telefon, mejl ili adresu smeštaja.',
    preferredNameLabel: 'Ime ili nadimak',
    preferredNameHint: 'Privatno — nikada se ne prikazuje na tabli partnera.',
    optionalTag: 'Opciono',
    previewButton: 'Pregledaj anonimni prikaz',
    publishButton: 'Objavi lični zahtev',
    backToEdit: 'Izmeni zahtev',
    privacyNotice:
      'Vaš zahtev će biti anonimno prikazan na IDEMO tabli za partnere kako bi ovlašćeni lokalni partneri mogli da odgovore. Ne unosite kontakt podatke, adresu smeštaja niti privatne informacije.',
    previewHeading: 'Anonimni prikaz na tabli',
    submittedTitle: 'Lični zahtev je objavljen',
    submittedBody: 'Verifikovani lokalni partneri sada mogu poslati do 3 predloga. Pregledajte ih u Moj planer.',
    openPlanner: 'Otvori Moj planer',
    whiteboardTitle: 'Otvoreni upiti putnika',
    whiteboardSubtitle: 'Anonimni zahtevi posetilaca za lokalne partnere — do tri ponude po upitu.',
    whiteboardEmpty: 'Trenutno nema otvorenih zahteva u ovoj regiji.',
    whiteboardDisabled: 'Otvoreni upiti putnika trenutno nisu aktivni za ovu zemlju.',
    refreshLabel: 'Osveži',
    replyButton: 'Pripremi ponudu',
    slotsOpen: 'slobodnih mesta',
    myRequestsTitle: 'Lični zahtevi',
    selectConfirmBtn: 'Izaberi i potvrdi partnera',
    declineBtn: 'Odbij',
    reopenBtn: 'Ponovo otvori zahtev',
    cancelRequestBtn: 'Otkaži zahtev',
    contactUnlockedHeading: 'Direktan kontakt partnera je otključan',
    contactUnlockedHint: 'Vaši kontakt podaci ostaju privatni. Kontaktirajte izabranog partnera direktno kada vam odgovara.',
  },
  hu: {
    ctaHeading: 'Valami különlegeset keres?',
    ctaSupportingText: 'Mondja el, mire gondolt.',
    searchEmptyCtaHeading: 'Nem találta meg, amit keresett?',
    ctaPrompt: 'Valami különlegeset keres a válogatott listánkon túl?',
    ctaButton: 'Személyes kérés küldése',
    modalTitle: 'Személyes kérés',
    modalSubtitle: 'Kapjon akár 3 személyre szabott ajánlatot ellenőrzött helyi IDEMO partnerektől.',
    destinationLabel: 'Úti cél vagy település',
    destinationPlaceholder: 'pl. Belgrád, Budapest, Zlatibor',
    regionLabel: 'Régió',
    allRegions: 'Bármely régió az országban',
    preferredDateLabel: 'Preferált dátum',
    altDateLabel: 'Alternatív dátum',
    durationLabel: 'Időtartam',
    durationPlaceholder: 'pl. Fél nap, Egész nap, 2 nap',
    partySizeLabel: 'Létszám',
    languageLabel: 'Preferált nyelv',
    budgetLabel: 'Tájékoztató költségkeret (EUR)',
    budgetTotal: 'Összesen',
    budgetPerPerson: 'Fő / fő',
    categoryLabel: 'Élmény típusa',
    descriptionLabel: 'Mit szeretne átélni?',
    descriptionPlaceholder: 'Írja le elképzeléseit (max. 500 karakter). Ne adjon meg telefonszámot, e-mailt vagy szálláscímet.',
    preferredNameLabel: 'Becenév vagy keresztnév',
    preferredNameHint: 'Privát — soha nem jelenik meg a partnerek tábláján.',
    optionalTag: 'Opcionális',
    previewButton: 'Anonim előnézet',
    publishButton: 'Személyes kérés közzététele',
    backToEdit: 'Szerkesztés',
    privacyNotice:
      'Kérése anonim módon jelenik meg az IDEMO Partner Táblán, hogy a jogosult helyi partnerek válaszolhassanak. Ne adjon meg elérhetőséget, szálláscímet vagy személyes adatot.',
    previewHeading: 'Anonim tábla előnézet',
    submittedTitle: 'Személyes kérés közzétéve',
    submittedBody: 'Az ellenőrzött helyi partnerek legfeljebb 3 ajánlatot küldhetnek. Tekintse meg őket a Tervezőmben.',
    openPlanner: 'Megnyitás a Tervezőben',
    whiteboardTitle: 'Nyitott vendégkérések',
    whiteboardSubtitle: 'Anonim látogatói kérések helyi partnereknek — kérésenként legfeljebb három ajánlat.',
    whiteboardEmpty: 'Jelenleg nincs nyitott kérés ebben a régióban.',
    whiteboardDisabled: 'A nyitott vendégkérések jelenleg nem aktívak ebben az országban.',
    refreshLabel: 'Frissítés',
    replyButton: 'Ajánlat készítése',
    slotsOpen: 'szabad hely',
    myRequestsTitle: 'Személyes kérések',
    selectConfirmBtn: 'Partner kiválasztása és megerősítése',
    declineBtn: 'Elutasítás',
    reopenBtn: 'Kérés újranyitása',
    cancelRequestBtn: 'Kérés visszavonása',
    contactUnlockedHeading: 'Közvetlen partneri elérhetőség feloldva',
    contactUnlockedHint: 'Az Ön elérhetőségei privátak maradnak. Lépjen kapcsolatba közvetlenül a kiválasztott partnerrel.',
  },
  de: {
    ctaHeading: 'Suchen Sie etwas Besonderes?',
    ctaSupportingText: 'Sagen Sie uns, was Ihnen vorschwebt.',
    searchEmptyCtaHeading: 'Nicht gefunden, wonach Sie gesucht haben?',
    ctaPrompt: 'Suchen Sie etwas Besonderes außerhalb unserer kuratierten Liste?',
    ctaButton: 'Persönliche Anfrage stellen',
    modalTitle: 'Persönliche Anfrage',
    modalSubtitle: 'Erhalten Sie bis zu 3 maßgeschneiderte Vorschläge von geprüften lokalen IDEMO-Partnern.',
    destinationLabel: 'Reiseziel oder Ort',
    destinationPlaceholder: 'z. B. Belgrad, Fruška Gora, Zlatibor',
    regionLabel: 'Region',
    allRegions: 'Alle Regionen im Land',
    preferredDateLabel: 'Wunschdatum',
    altDateLabel: 'Alternativdatum',
    durationLabel: 'Dauer',
    durationPlaceholder: 'z. B. Halbtag, Ganztag, 2 Tage',
    partySizeLabel: 'Personenzahl',
    languageLabel: 'Bevorzugte Sprache',
    budgetLabel: 'Richtbudget (EUR)',
    budgetTotal: 'Gesamt',
    budgetPerPerson: 'Pro Person',
    categoryLabel: 'Erlebnisart',
    descriptionLabel: 'Was möchten Sie erleben?',
    descriptionPlaceholder: 'Beschreiben Sie Ihre Wünsche (max. 500 Zeichen). Bitte keine Telefonnummer, E-Mail oder Hoteladresse angeben.',
    preferredNameLabel: 'Vorname oder Spitzname',
    preferredNameHint: 'Privat — wird niemals auf dem Partner-Whiteboard angezeigt.',
    optionalTag: 'Optional',
    previewButton: 'Anonyme Vorschau prüfen',
    publishButton: 'Anfrage veröffentlichen',
    backToEdit: 'Bearbeiten',
    privacyNotice:
      'Ihre Anfrage erscheint anonym auf dem IDEMO Partner-Whiteboard, damit berechtigte lokale Partner antworten können. Bitte geben Sie keine Kontaktdaten, Unterkunftsadressen oder privaten Informationen an.',
    previewHeading: 'Anonyme Whiteboard-Vorschau',
    submittedTitle: 'Persönliche Anfrage veröffentlicht',
    submittedBody: 'Geprüfte lokale Partner können bis zu 3 Vorschläge senden. Prüfen Sie diese jederzeit in Mein Planer.',
    openPlanner: 'In Mein Planer öffnen',
    whiteboardTitle: 'Offene Gästeanfragen',
    whiteboardSubtitle: 'Anonyme Anfragen von Reisenden für lokale Partner — bis zu drei Angebote pro Anfrage.',
    whiteboardEmpty: 'Derzeit keine offenen Anfragen in dieser Region.',
    whiteboardDisabled: 'Offene Gästeanfragen sind in diesem Land derzeit nicht aktiv.',
    refreshLabel: 'Aktualisieren',
    replyButton: 'Angebot vorbereiten',
    slotsOpen: 'Plätze frei',
    myRequestsTitle: 'Persönliche Anfragen',
    selectConfirmBtn: 'Partner auswählen & bestätigen',
    declineBtn: 'Ablehnen',
    reopenBtn: 'Anfrage neu öffnen',
    cancelRequestBtn: 'Anfrage stornieren',
    contactUnlockedHeading: 'Direkter Partnerkontakt freigeschaltet',
    contactUnlockedHint: 'Ihre Kontaktdaten bleiben privat. Kontaktieren Sie Ihren gewählten Partner direkt.',
  },
  es: {
    ctaHeading: '¿Busca algo especial?',
    ctaSupportingText: 'Cuéntenos qué tiene en mente.',
    searchEmptyCtaHeading: '¿No encontró lo que buscaba?',
    ctaPrompt: '¿Busca algo específico fuera de nuestra selección curada?',
    ctaButton: 'Hacer una solicitud personal',
    modalTitle: 'Solicitud personal',
    modalSubtitle: 'Reciba hasta 3 propuestas a medida de socios locales verificados de IDEMO.',
    destinationLabel: 'Destino o localidad',
    destinationPlaceholder: 'ej. Belgrado, Fruška Gora, Zlatibor',
    regionLabel: 'Región',
    allRegions: 'Cualquier región del país',
    preferredDateLabel: 'Fecha preferida',
    altDateLabel: 'Fecha alternativa',
    durationLabel: 'Duración',
    durationPlaceholder: 'ej. Medio día, Día completo, 2 días',
    partySizeLabel: 'Personas',
    languageLabel: 'Idioma preferido',
    budgetLabel: 'Presupuesto orientativo (EUR)',
    budgetTotal: 'Total',
    budgetPerPerson: 'Por persona',
    categoryLabel: 'Tipo de experiencia',
    descriptionLabel: '¿Qué le gustaría vivir?',
    descriptionPlaceholder: 'Describa sus intereses y ritmo (máx. 500 caracteres). No incluya teléfono, correo ni dirección de alojamiento.',
    preferredNameLabel: 'Nombre o apodo preferido',
    preferredNameHint: 'Privado — nunca aparece en el tablón de socios.',
    optionalTag: 'Opcional',
    previewButton: 'Ver vista previa anónima',
    publishButton: 'Publicar solicitud personal',
    backToEdit: 'Editar',
    privacyNotice:
      'Su solicitud aparecerá de forma anónima en el tablón de socios de IDEMO para que socios locales autorizados puedan responder. No incluya datos de contacto, direcciones de alojamiento ni información privada.',
    previewHeading: 'Vista previa anónima',
    submittedTitle: 'Solicitud personal publicada',
    submittedBody: 'Los socios locales verificados pueden enviar hasta 3 propuestas. Revíselas en Mi Planificador.',
    openPlanner: 'Ver en Mi Planificador',
    whiteboardTitle: 'Solicitudes abiertas de viajeros',
    whiteboardSubtitle: 'Solicitudes anónimas de viajeros para socios locales — hasta tres propuestas por solicitud.',
    whiteboardEmpty: 'No hay solicitudes abiertas en esta región ahora mismo.',
    whiteboardDisabled: 'Las solicitudes abiertas no están activas actualmente en este país.',
    refreshLabel: 'Actualizar',
    replyButton: 'Preparar una propuesta',
    slotsOpen: 'plazas libres',
    myRequestsTitle: 'Solicitudes personales',
    selectConfirmBtn: 'Seleccionar y confirmar socio',
    declineBtn: 'Rechazar',
    reopenBtn: 'Reabrir solicitud',
    cancelRequestBtn: 'Cancelar solicitud',
    contactUnlockedHeading: 'Contacto directo del socio desbloqueado',
    contactUnlockedHint: 'Sus datos siguen siendo privados. Contacte directamente con el socio elegido cuando lo desee.',
  },
  ru: {
    ctaHeading: 'Ищете что-то особенное?',
    ctaSupportingText: 'Расскажите, что вы задумали.',
    searchEmptyCtaHeading: 'Не нашли то, что искали?',
    ctaPrompt: 'Ищете что-то особенное за пределами нашей подборки?',
    ctaButton: 'Отправить личный запрос',
    modalTitle: 'Личный запрос',
    modalSubtitle: 'Получите до 3 предложений от проверенных локальных партнеров IDEMO.',
    destinationLabel: 'Направление или город',
    destinationPlaceholder: 'напр. Белград, Фрушка-Гора, Златибор',
    regionLabel: 'Регион',
    allRegions: 'Любой регион страны',
    preferredDateLabel: 'Желаемая дата',
    altDateLabel: 'Альтернативная дата',
    durationLabel: 'Длительность',
    durationPlaceholder: 'напр. Полдня, Весь день, 2 дня',
    partySizeLabel: 'Количество гостей',
    languageLabel: 'Предпочитаемый язык',
    budgetLabel: 'Ориентировочный бюджет (EUR)',
    budgetTotal: 'Всего',
    budgetPerPerson: 'За человека',
    categoryLabel: 'Тип впечатления',
    descriptionLabel: 'Что бы вы хотели испытать?',
    descriptionPlaceholder: 'Опишите ваши пожелания (макс. 500 символов). Не указывайте телефон, email или адрес отеля.',
    preferredNameLabel: 'Имя или псевдоним',
    preferredNameHint: 'Приватно — никогда не отображается на доске партнеров.',
    optionalTag: 'Опционально',
    previewButton: 'Анонимный предпросмотр',
    publishButton: 'Опубликовать запрос',
    backToEdit: 'Изменить',
    privacyNotice:
      'Ваш запрос будет анонимно опубликован на доске партнеров IDEMO, чтобы аккредитованные местные партнеры могли откликнуться. Не указывайте контакты, адреса проживания или личные данные.',
    previewHeading: 'Анонимный предпросмотр',
    submittedTitle: 'Личный запрос опубликован',
    submittedBody: 'Проверенные партнеры могут отправить до 3 предложений. Просматривайте их в разделе Мой планировщик.',
    openPlanner: 'Открыть Мой планировщик',
    whiteboardTitle: 'Открытые запросы гостей',
    whiteboardSubtitle: 'Анонимные запросы путешественников для локальных партнёров — до трёх предложений на запрос.',
    whiteboardEmpty: 'Сейчас в этом регионе нет открытых запросов.',
    whiteboardDisabled: 'Открытые запросы гостей сейчас не активны для этой страны.',
    refreshLabel: 'Обновить',
    replyButton: 'Подготовить предложение',
    slotsOpen: 'мест свободно',
    myRequestsTitle: 'Личные запросы',
    selectConfirmBtn: 'Выбрать и подтвердить партнера',
    declineBtn: 'Отклонить',
    reopenBtn: 'Открыть снова',
    cancelRequestBtn: 'Отменить запрос',
    contactUnlockedHeading: 'Прямой контакт партнера открыт',
    contactUnlockedHint: 'Ваши контакты остаются приватными. Свяжитесь с выбранным партнером напрямую.',
  },
  zh: {
    ctaHeading: '在寻找特别的体验吗？',
    ctaSupportingText: '告诉我们您的想法。',
    searchEmptyCtaHeading: '没有找到您想要的体验吗？',
    ctaPrompt: '想寻找精选列表之外的专属体验？',
    ctaButton: '提交个人定制请求',
    modalTitle: '个人定制请求',
    modalSubtitle: '接收最多 3 份来自 IDEMO 认证本地合作伙伴的专属方案。',
    destinationLabel: '目的地或城市',
    destinationPlaceholder: '例如：贝尔格莱德、弗鲁什卡山、兹拉蒂博尔',
    regionLabel: '区域',
    allRegions: '该国任意区域',
    preferredDateLabel: '首选日期',
    altDateLabel: '备选日期',
    durationLabel: '时长',
    durationPlaceholder: '例如：半天、全天、2天',
    partySizeLabel: '出行人数',
    languageLabel: '首选语言',
    budgetLabel: '参考预算 (EUR)',
    budgetTotal: '总计',
    budgetPerPerson: '每人',
    categoryLabel: '体验类型',
    descriptionLabel: '您希望获得怎样的体验？',
    descriptionPlaceholder: '请描述您的兴趣与节奏（最多 500 字）。请勿填写电话、邮箱或住宿地址。',
    preferredNameLabel: '称呼或昵称',
    preferredNameHint: '仅私密保存，绝不在合作伙伴公告板公开显示。',
    optionalTag: '可选',
    previewButton: '查看匿名预览',
    publishButton: '发布个人请求',
    backToEdit: '返回修改',
    privacyNotice:
      '您的请求将匿名发布在 IDEMO 合作伙伴公告板上，以便符合条件的本地合作伙伴响应。请勿包含联系方式、住宿地址或私人信息。',
    previewHeading: '匿名公告板预览',
    submittedTitle: '个人请求已发布',
    submittedBody: '认证本地合作伙伴最多可提交 3 份方案。您可以随时在“我的行程”中查看。',
    openPlanner: '前往我的行程',
    whiteboardTitle: '开放旅客请求',
    whiteboardSubtitle: '来自旅人的匿名定制请求，每条请求最多接收 3 份本地合作伙伴方案。',
    whiteboardEmpty: '该区域目前暂无开放请求。',
    whiteboardDisabled: '该国家/地区暂未启用开放旅客请求。',
    refreshLabel: '刷新',
    replyButton: '准备方案',
    slotsOpen: '个名额',
    myRequestsTitle: '个人定制请求',
    selectConfirmBtn: '选择并确认合作伙伴',
    declineBtn: '拒绝',
    reopenBtn: '重新开放请求',
    cancelRequestBtn: '取消请求',
    contactUnlockedHeading: '已解锁合作伙伴直连方式',
    contactUnlockedHint: '您的联系方式始终保密。您可随时直接联系已选定的合作伙伴。',
  },
};

export function getPersonalRequestsUiCopy(lang: string, countryCode?: string): PersonalRequestsUiCopy {
  const key = String(lang || 'en').toLowerCase().split('-')[0];
  const base = UI_COPY[key] || UI_COPY.en;
  if (!countryCode) return base;

  const iso = String(countryCode).trim().toUpperCase() as CountryIsoCode;
  const cfg = COUNTRY_BY_CODE[iso];
  if (!cfg) return base;

  const currencyDisplay =
    cfg.currencyCode === 'EUR' ? 'EUR' : `${cfg.currencyCode} / EUR`;
  const examplePrefix =
    key === 'sr'
      ? 'npr.'
      : key === 'hu'
        ? 'pl.'
        : key === 'de'
          ? 'z. B.'
          : key === 'es'
            ? 'ej.'
            : key === 'ru'
              ? 'напр.'
              : key === 'zh'
                ? '例如：'
                : 'e.g.';

  return {
    ...base,
    budgetLabel: base.budgetLabel.replace('(EUR)', `(${currencyDisplay})`),
    destinationPlaceholder: `${examplePrefix} ${cfg.partnerMeta.sampleDestinations}`,
  };
}
