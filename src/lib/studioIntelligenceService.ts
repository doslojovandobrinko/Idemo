/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO INTELLIGENCE — PHASE 1 SERVICE
 * Governance Version 1.3 (Authoritative & Binding)
 *
 * Security & Integrity Guarantees:
 *   - Default-OFF reversible feature switch (VITE_IDEMO_INTELLIGENCE_ENABLED === 'true'
 *     AND server-side system_settings.intelligence_phase1_enabled = 'true').
 *   - Fail-closed authority resolver: ONLY verified Global Creator (worldwide) or
 *     active non-test Country Super Admin (own-country ONLY). Generic Super Admin
 *     NEVER grants Intelligence access.
 *   - ZERO fabricated/sample data, ZERO persistent analytics cache, ZERO polling,
 *     ZERO PII, and ZERO visitor tracking.
 */

import type { CountryIsoCode } from '../config/countries';
import type { StudioCountryAccessEntry, StudioCountryScopeResult } from './studioCountryScopeService';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

export type IntelligenceWindowDays = 7 | 30 | 90 | 365 | null;
export type IntelligenceSubTab = 'overview' | 'inquiries' | 'partners' | 'countries';

export interface IntelligenceAuthority {
  canAccess: boolean;
  canViewGlobal: boolean;
  canViewCountriesTab: boolean;
  isCreator: boolean;
  isCountrySuperAdmin: boolean;
  lockedCountryCode: CountryIsoCode | null;
  selectableCountries: Array<{ countryCode: CountryIsoCode; nameEn: string }>;
  reason?: string;
}

export interface IntelligenceOverviewSummary {
  inquiries_total: number;
  answered_count: number;
  awaiting_reply_count: number;
  active_offers_count: number;
  canceled_count: number;
  closed_count: number;
  expired_count: number;
  needs_assistance_count: number;
  response_rate_pct: number | null;
  avg_first_reply_minutes: number | null;
  median_first_reply_minutes: number | null;
}

export interface IntelligenceReplyBuckets {
  under_5: number;
  from_5_to_15: number;
  from_15_to_30: number;
  over_30: number;
  answered_total: number;
}

export interface IntelligenceDailyTrendPoint {
  day: string;
  inquiries: number;
  answered: number;
}

export interface IntelligencePersonalRequestsSummary {
  requests_total: number;
  answered_count: number;
  awaiting_proposal_count: number;
  selected_count: number;
  expired_count: number;
  cancelled_count: number;
  hidden_count: number;
  response_rate_pct: number | null;
  avg_first_proposal_minutes: number | null;
  median_first_proposal_minutes: number | null;
}

export interface IntelligenceDataQuality {
  country_mismatch_count: number;
  missing_country_count: number;
  excluded_zz_count: number;
  excluded_synthetic_count: number;
  excluded_converted_personal_requests_count: number;
}

export interface IntelligenceOverviewResponse {
  success: boolean;
  error?: string;
  message?: string;
  scope?: string;
  window_days?: IntelligenceWindowDays;
  generated_at?: string;
  summary?: IntelligenceOverviewSummary;
  reply_time_buckets?: IntelligenceReplyBuckets;
  daily_trend?: IntelligenceDailyTrendPoint[];
  personal_requests?: IntelligencePersonalRequestsSummary;
  data_quality?: IntelligenceDataQuality | null;
}

export interface IntelligenceInquiriesBreakdownResponse {
  success: boolean;
  error?: string;
  message?: string;
  scope?: string;
  window_days?: IntelligenceWindowDays;
  generated_at?: string;
  by_domain?: Array<{ domain: string; count: number }>;
  by_status?: Array<{ status: string; count: number }>;
  match_outcomes?: Array<{ status: string; count: number }>;
  personal_requests_by_status?: Array<{ status: string; count: number }>;
}

export interface IntelligencePartnerRow {
  partner_id: string;
  public_code: string | null;
  name: string;
  country_code: string;
  offers_count: number;
  unique_inquiries_offered: number;
  answered_offers: number;
  declined_offers: number;
  expired_offers: number;
  withdrawn_offers: number;
  not_selected_offers: number;
  selected_offers: number;
  response_rate_pct: number | null;
  avg_first_reply_minutes: number | null;
  median_first_reply_minutes: number | null;
  pr_proposals_count: number;
}

export interface IntelligencePartnersResponse {
  success: boolean;
  error?: string;
  message?: string;
  scope?: string;
  window_days?: IntelligenceWindowDays;
  generated_at?: string;
  partners?: IntelligencePartnerRow[];
}

export interface IntelligenceCountryRow {
  country_code: string;
  name_en: string;
  public_launch_status: string;
  inquiries_total: number;
  answered_count: number;
  awaiting_reply_count: number;
  canceled_count: number;
  closed_count: number;
  expired_count: number;
  response_rate_pct: number | null;
  avg_first_reply_minutes: number | null;
  median_first_reply_minutes: number | null;
  personal_requests_total: number;
  personal_requests_answered: number;
  country_mismatch_count: number;
}

export interface IntelligenceCountriesResponse {
  success: boolean;
  error?: string;
  message?: string;
  scope?: string;
  window_days?: IntelligenceWindowDays;
  generated_at?: string;
  countries?: IntelligenceCountryRow[];
}

/**
 * Default-OFF reversible UI feature flag for IDEMO Intelligence Phase 1.
 * Server RPCs independently enforce system_settings.intelligence_phase1_enabled = 'true'.
 */
export function isIntelligencePhase1Enabled(overrideValue?: string | boolean | null): boolean {
  if (typeof overrideValue === 'boolean') return overrideValue;
  if (typeof overrideValue === 'string') return overrideValue.trim().toLowerCase() === 'true';
  try {
    const envVal = import.meta.env.VITE_IDEMO_INTELLIGENCE_ENABLED;
    if (typeof envVal === 'string') return envVal.trim().toLowerCase() === 'true';
  } catch {
    // Non-Vite test runtime fallback: default OFF
  }
  return false;
}

function isOperationalIso2(code: string | null | undefined, isTestCountry?: boolean): code is CountryIsoCode {
  const cc = String(code || '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(cc) && cc !== 'ZZ' && isTestCountry !== true;
}

/**
 * Strict fail-closed authority resolver for IDEMO Intelligence Phase 1.
 * Grants access EXCLUSIVELY to:
 *   1. Verified active Global Creator (countryScope.source === 'supabase' && isCreator === true)
 *   2. Active Country Super Admin scoped strictly to their assigned non-test country
 * Generic Super Admin, local_fallback, unauthenticated, and ZZ always fail closed.
 */
export function resolveIntelligenceAuthority(params: {
  countryScope?: StudioCountryScopeResult | null;
  activeCountryCode?: CountryIsoCode | null;
  activeCountryAccess?: StudioCountryAccessEntry | null;
}): IntelligenceAuthority {
  const scope = params.countryScope;
  if (!scope || scope.source !== 'supabase' || scope.authenticated !== true) {
    return {
      canAccess: false,
      canViewGlobal: false,
      canViewCountriesTab: false,
      isCreator: false,
      isCountrySuperAdmin: false,
      lockedCountryCode: null,
      selectableCountries: [],
      reason: 'Verified Supabase Studio authentication is required.',
    };
  }

  if (scope.isCreator === true) {
    const selectableCountries = (scope.allowedCountries || [])
      .filter((entry) => isOperationalIso2(entry.countryCode, entry.isTestCountry))
      .map((entry) => ({
        countryCode: String(entry.countryCode).trim().toUpperCase() as CountryIsoCode,
        nameEn: entry.nameEn || entry.countryCode,
      }));
    return {
      canAccess: true,
      canViewGlobal: true,
      canViewCountriesTab: true,
      isCreator: true,
      isCountrySuperAdmin: false,
      lockedCountryCode: null,
      selectableCountries,
    };
  }

  const candidateEntry =
    params.activeCountryAccess ||
    (scope.allowedCountries || []).find(
      (entry) =>
        params.activeCountryCode &&
        String(entry.countryCode).toUpperCase() === String(params.activeCountryCode).toUpperCase()
    ) ||
    null;

  if (
    candidateEntry &&
    candidateEntry.isCountrySuperAdmin === true &&
    isOperationalIso2(candidateEntry.countryCode, candidateEntry.isTestCountry)
  ) {
    const cc = String(candidateEntry.countryCode).trim().toUpperCase() as CountryIsoCode;
    return {
      canAccess: true,
      canViewGlobal: false,
      canViewCountriesTab: false,
      isCreator: false,
      isCountrySuperAdmin: true,
      lockedCountryCode: cc,
      selectableCountries: [{ countryCode: cc, nameEn: candidateEntry.nameEn || cc }],
    };
  }

  return {
    canAccess: false,
    canViewGlobal: false,
    canViewCountriesTab: false,
    isCreator: false,
    isCountrySuperAdmin: false,
    lockedCountryCode: null,
    selectableCountries: [],
    reason: 'Restricted to Global Creator and assigned Country Super Admin.',
  };
}

/**
 * Format waiting/reply durations intuitively:
 *   - null / undefined / non-finite -> '—'
 *   - < 1 min -> '< 1 min'
 *   - 1 to < 60 min -> decimal minutes retained (e.g. '12 min', '14.5 min')
 *   - >= 60 min -> compact hours + zero-padded minutes (e.g. 303.4 -> '5h 03m')
 */
export function formatDurationMinutes(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  if (val < 1) return '< 1 min';
  if (val < 60) {
    return `${Number.isInteger(val) ? val : val.toFixed(1)} min`;
  }
  const totalMinutes = Math.round(val);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

const UTC_SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Format a YYYY-MM-DD UTC day string as a compact readable label (e.g. 'Dec 31')
 * without shifting days across browser timezones.
 */
export function formatTrendDateLabel(isoDay: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDay || '').trim());
  if (!match) return isoDay;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthLabel = UTC_SHORT_MONTHS[monthIdx];
  if (!monthLabel || !Number.isFinite(day)) return isoDay;
  return `${monthLabel} ${day}`;
}

/**
 * Neutralize CSV formula injection (Excel/Sheets) before quoting cell values.
 */
export function escapeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildIntelligenceCsv(params: {
  tab: IntelligenceSubTab;
  scopeLabel: string;
  windowDays: IntelligenceWindowDays;
  overview?: IntelligenceOverviewResponse | null;
  inquiries?: IntelligenceInquiriesBreakdownResponse | null;
  partners?: IntelligencePartnersResponse | null;
  countries?: IntelligenceCountriesResponse | null;
}): string {
  const rows: string[][] = [];
  const windowLabel = params.windowDays === null ? 'all_time' : `last_${params.windowDays}_days`;

  if (params.tab === 'partners' && params.partners?.partners) {
    rows.push([
      'scope',
      'window',
      'country_code',
      'public_code',
      'partner_name',
      'offers_count',
      'unique_inquiries_offered',
      'answered_offers',
      'declined_offers',
      'expired_offers',
      'withdrawn_offers',
      'not_selected_offers',
      'selected_offers',
      'response_rate_pct',
      'avg_first_reply_minutes',
      'median_first_reply_minutes',
      'personal_request_proposals',
    ]);
    for (const p of params.partners.partners) {
      rows.push([
        params.scopeLabel,
        windowLabel,
        p.country_code,
        p.public_code || '',
        p.name,
        String(p.offers_count),
        String(p.unique_inquiries_offered),
        String(p.answered_offers),
        String(p.declined_offers),
        String(p.expired_offers),
        String(p.withdrawn_offers),
        String(p.not_selected_offers),
        String(p.selected_offers),
        p.response_rate_pct === null ? '' : String(p.response_rate_pct),
        p.avg_first_reply_minutes === null ? '' : String(p.avg_first_reply_minutes),
        p.median_first_reply_minutes === null ? '' : String(p.median_first_reply_minutes),
        String(p.pr_proposals_count),
      ]);
    }
  } else if (params.tab === 'countries' && params.countries?.countries) {
    rows.push([
      'window',
      'country_code',
      'country_name',
      'launch_status',
      'inquiries_total',
      'answered_count',
      'awaiting_reply_count',
      'canceled_count',
      'closed_count',
      'expired_count',
      'response_rate_pct',
      'avg_first_reply_minutes',
      'median_first_reply_minutes',
      'personal_requests_total',
      'personal_requests_answered',
      'country_mismatch_count',
    ]);
    for (const c of params.countries.countries) {
      rows.push([
        windowLabel,
        c.country_code,
        c.name_en,
        c.public_launch_status,
        String(c.inquiries_total),
        String(c.answered_count),
        String(c.awaiting_reply_count),
        String(c.canceled_count),
        String(c.closed_count),
        String(c.expired_count),
        c.response_rate_pct === null ? '' : String(c.response_rate_pct),
        c.avg_first_reply_minutes === null ? '' : String(c.avg_first_reply_minutes),
        c.median_first_reply_minutes === null ? '' : String(c.median_first_reply_minutes),
        String(c.personal_requests_total),
        String(c.personal_requests_answered),
        String(c.country_mismatch_count),
      ]);
    }
  } else if (params.tab === 'inquiries' && params.inquiries) {
    rows.push(['scope', 'window', 'section', 'label', 'count']);
    for (const d of params.inquiries.by_domain || []) {
      rows.push([params.scopeLabel, windowLabel, 'inquiry_domain', d.domain, String(d.count)]);
    }
    for (const s of params.inquiries.by_status || []) {
      rows.push([params.scopeLabel, windowLabel, 'inquiry_status', s.status, String(s.count)]);
    }
    for (const m of params.inquiries.match_outcomes || []) {
      rows.push([params.scopeLabel, windowLabel, 'match_outcome', m.status, String(m.count)]);
    }
    for (const pr of params.inquiries.personal_requests_by_status || []) {
      rows.push([params.scopeLabel, windowLabel, 'personal_request_status', pr.status, String(pr.count)]);
    }
  } else if (params.overview?.summary) {
    rows.push(['scope', 'window', 'metric', 'value']);
    const s = params.overview.summary;
    rows.push([params.scopeLabel, windowLabel, 'inquiries_total', String(s.inquiries_total)]);
    rows.push([params.scopeLabel, windowLabel, 'answered_count', String(s.answered_count)]);
    rows.push([params.scopeLabel, windowLabel, 'awaiting_reply_count', String(s.awaiting_reply_count)]);
    rows.push([params.scopeLabel, windowLabel, 'canceled_count', String(s.canceled_count)]);
    rows.push([params.scopeLabel, windowLabel, 'closed_count', String(s.closed_count)]);
    rows.push([params.scopeLabel, windowLabel, 'expired_count', String(s.expired_count)]);
    rows.push([params.scopeLabel, windowLabel, 'response_rate_pct', s.response_rate_pct === null ? '' : String(s.response_rate_pct)]);
    rows.push([params.scopeLabel, windowLabel, 'avg_first_reply_minutes', s.avg_first_reply_minutes === null ? '' : String(s.avg_first_reply_minutes)]);
    rows.push([params.scopeLabel, windowLabel, 'median_first_reply_minutes', s.median_first_reply_minutes === null ? '' : String(s.median_first_reply_minutes)]);
    if (params.overview.personal_requests) {
      const pr = params.overview.personal_requests;
      rows.push([params.scopeLabel, windowLabel, 'personal_requests_total', String(pr.requests_total)]);
      rows.push([params.scopeLabel, windowLabel, 'personal_requests_answered', String(pr.answered_count)]);
      rows.push([params.scopeLabel, windowLabel, 'personal_requests_avg_first_proposal_minutes', pr.avg_first_proposal_minutes === null ? '' : String(pr.avg_first_proposal_minutes)]);
      rows.push([params.scopeLabel, windowLabel, 'personal_requests_median_first_proposal_minutes', pr.median_first_proposal_minutes === null ? '' : String(pr.median_first_proposal_minutes)]);
    }
    for (const pt of params.overview.daily_trend || []) {
      rows.push([params.scopeLabel, windowLabel, `daily_${pt.day}_inquiries`, String(pt.inquiries)]);
      rows.push([params.scopeLabel, windowLabel, `daily_${pt.day}_answered`, String(pt.answered)]);
    }
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

function unavailableResult<T extends { success: boolean; error?: string; message?: string }>(
  error: string,
  message: string
): T {
  return { success: false, error, message } as T;
}

export async function fetchIntelligenceOverview(
  countryCode: CountryIsoCode | null,
  windowDays: IntelligenceWindowDays
): Promise<IntelligenceOverviewResponse> {
  if (!isIntelligencePhase1Enabled()) {
    return unavailableResult('FEATURE_DISABLED', 'IDEMO Intelligence is currently disabled.');
  }
  if (!isSupabaseConfigured()) {
    return unavailableResult('UNAVAILABLE', 'Supabase is not configured in this environment.');
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return unavailableResult('UNAVAILABLE', 'Supabase client is unavailable.');
  }
  const { data, error } = await supabase.rpc('idemo_intelligence_get_overview_secure', {
    p_country_code: countryCode,
    p_window_days: windowDays,
  });
  if (error) {
    return unavailableResult('RPC_ERROR', error.message || 'Failed to load overview metrics.');
  }
  if (!data || data.success !== true) {
    return unavailableResult(data?.error || 'FAILED', data?.message || 'Unable to load overview metrics.');
  }
  return data as IntelligenceOverviewResponse;
}

export async function fetchIntelligenceInquiriesBreakdown(
  countryCode: CountryIsoCode | null,
  windowDays: IntelligenceWindowDays
): Promise<IntelligenceInquiriesBreakdownResponse> {
  if (!isIntelligencePhase1Enabled()) {
    return unavailableResult('FEATURE_DISABLED', 'IDEMO Intelligence is currently disabled.');
  }
  if (!isSupabaseConfigured()) {
    return unavailableResult('UNAVAILABLE', 'Supabase is not configured in this environment.');
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return unavailableResult('UNAVAILABLE', 'Supabase client is unavailable.');
  }
  const { data, error } = await supabase.rpc('idemo_intelligence_get_inquiries_breakdown_secure', {
    p_country_code: countryCode,
    p_window_days: windowDays,
  });
  if (error) {
    return unavailableResult('RPC_ERROR', error.message || 'Failed to load inquiry breakdown.');
  }
  if (!data || data.success !== true) {
    return unavailableResult(data?.error || 'FAILED', data?.message || 'Unable to load inquiry breakdown.');
  }
  return data as IntelligenceInquiriesBreakdownResponse;
}

export async function fetchIntelligencePartnersPerformance(
  countryCode: CountryIsoCode | null,
  windowDays: IntelligenceWindowDays
): Promise<IntelligencePartnersResponse> {
  if (!isIntelligencePhase1Enabled()) {
    return unavailableResult('FEATURE_DISABLED', 'IDEMO Intelligence is currently disabled.');
  }
  if (!isSupabaseConfigured()) {
    return unavailableResult('UNAVAILABLE', 'Supabase is not configured in this environment.');
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return unavailableResult('UNAVAILABLE', 'Supabase client is unavailable.');
  }
  const { data, error } = await supabase.rpc('idemo_intelligence_get_partners_performance_secure', {
    p_country_code: countryCode,
    p_window_days: windowDays,
  });
  if (error) {
    return unavailableResult('RPC_ERROR', error.message || 'Failed to load partner performance.');
  }
  if (!data || data.success !== true) {
    return unavailableResult(data?.error || 'FAILED', data?.message || 'Unable to load partner performance.');
  }
  return data as IntelligencePartnersResponse;
}

export async function fetchIntelligenceCountriesPerformance(
  windowDays: IntelligenceWindowDays
): Promise<IntelligenceCountriesResponse> {
  if (!isIntelligencePhase1Enabled()) {
    return unavailableResult('FEATURE_DISABLED', 'IDEMO Intelligence is currently disabled.');
  }
  if (!isSupabaseConfigured()) {
    return unavailableResult('UNAVAILABLE', 'Supabase is not configured in this environment.');
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return unavailableResult('UNAVAILABLE', 'Supabase client is unavailable.');
  }
  const { data, error } = await supabase.rpc('idemo_intelligence_get_countries_performance_secure', {
    p_window_days: windowDays,
  });
  if (error) {
    return unavailableResult('RPC_ERROR', error.message || 'Failed to load country comparison.');
  }
  if (!data || data.success !== true) {
    return unavailableResult(data?.error || 'FAILED', data?.message || 'Unable to load country comparison.');
  }
  return data as IntelligenceCountriesResponse;
}
