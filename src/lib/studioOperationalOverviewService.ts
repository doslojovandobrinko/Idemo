/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — STUDIO OPERATIONAL OVERVIEW SERVICE ("At a glance")
 * Governance Version 1.3 (Authoritative & Binding)
 *
 * Strict Security & Country-Isolation Guarantees:
 *   1. ONLY the single verified active Global Creator
 *      (`countryScope.source === 'supabase' && countryScope.isCreator === true`)
 *      may access the consolidated global overview (`ALL`) or switch across countries.
 *      Generic `Super Admin` (`isSuperAdmin` / `session.role === 'Super Admin'`)
 *      NEVER grants global overview visibility.
 *   2. Every other Studio user sees EXCLUSIVELY their assigned country and ONLY
 *      categories permitted by their role AND backed by server-side country filtering.
 *   3. Categories whose existing backend RPC lacks server-side country filtering
 *      (specifically `fetch_admin_inquiry_dispatch_log_secure` and
 *      `fetch_authoritative_partner_proposals_secure`) are NEVER fetched into the
 *      browser for non-Creator users; they are strictly withheld and marked `unknown`.
 *   4. Missing, expired, revoked, or ambiguous authority/country scope fails CLOSED.
 *   5. Test country `ZZ` and synthetic/test/demo records are permanently excluded.
 *   6. Real timestamps only: never invents deadlines, never fabricates statistics,
 *      never displays artificial health percentages, never treats missing/failed
 *      sources as zero, and never double-counts records.
 */

import type { CountryIsoCode } from '../config/countries';
import type { StudioCountryScopeResult, StudioCountryAccessEntry } from './studioCountryScopeService';
import type { StudioTab, StudioUserSession } from '../components/studio/types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import {
  fetchPartnerProfileReviewQueue,
  fetchAdminInquiryDispatchMonitor,
  type AdminInquiryDispatchItem,
  type PartnerProfileQueueItem,
} from './partnerService';
import { fetchAdminPrivateEscapes } from './privateEscapesApi';
import { fetchAdminPartnerPrivileges } from './partnerPrivilegesApi';
import { fetchStudioPersonalRequests } from './personalRequestsApi';
import { fetchAuthoritativeProposals } from './partnerProposalService';
import {
  scanDestinationHealth,
  type DestinationHealthReport,
} from './idemo007v2/destinationHealthService';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';

export type OverviewStatusBucket = 'urgent' | 'pending' | 'resolved';

export type OverviewCategoryKey =
  | 'visitor_inquiries'
  | 'partner_passports'
  | 'private_escapes'
  | 'private_openings'
  | 'personal_requests'
  | 'editorial_proposals'
  | 'destination_health';

export type PartnersSubTabTarget =
  | 'directory'
  | 'passport-review'
  | 'inquiry-monitor'
  | 'private-openings'
  | 'private-escapes'
  | 'gateway-carousel';

export interface OverviewNavigationTarget {
  tab: StudioTab;
  partnersSubTab?: PartnersSubTabTarget;
  countryCode: CountryIsoCode;
  itemId?: string;
}

export interface OverviewActionItem {
  /** Deterministic deduplication key: `<category>:<country>:<recordId>` */
  dedupeKey: string;
  id: string;
  category: OverviewCategoryKey;
  status: OverviewStatusBucket;
  countryCode: CountryIsoCode;
  title: string;
  subtitle?: string;
  /** Human-readable real time cue derived strictly from real DB timestamps */
  timingLabel?: string;
  /** Sort key: smaller = higher urgency / earlier deadline / older waiting item */
  priorityRank: number;
  ctaLabel: 'Reply' | 'Review' | 'Open';
  target: OverviewNavigationTarget;
  occurredAtIso: string | null;
}

export type OverviewSourceAvailability = 'available' | 'unavailable' | 'withheld_scope' | 'not_permitted';

export interface OverviewSourceDiagnostic {
  category: OverviewCategoryKey;
  label: string;
  availability: OverviewSourceAvailability;
  reason?: string;
  countContributed: number;
}

export interface StudioOverviewAuthority {
  authorized: boolean;
  reason?: string;
  /** TRUE strictly for the single verified active Global Creator */
  canViewGlobal: boolean;
  /** Available non-test countries the caller may inspect in the overview */
  selectableCountries: Array<{ countryCode: CountryIsoCode; nameEn: string }>;
  /** Effective locked country code for restricted users, or selected scope for Creator */
  effectiveScope: 'ALL' | CountryIsoCode;
  /** Concrete list of non-test ISO-2 country codes to query */
  targetCountryCodes: CountryIsoCode[];
  /** Categories permitted by the caller's role */
  permittedCategories: OverviewCategoryKey[];
  /** Identity fingerprint used to clear cache immediately on account/authority/country switch */
  authorityFingerprint: string;
}

export interface StudioOperationalOverviewSnapshot {
  authority: StudioOverviewAuthority;
  counts: {
    urgent: number;
    pending: number;
    resolved: number;
    totalClassified: number;
    openCount: number;
  };
  /** Number of categories that returned verified live data vs total permitted categories */
  availableSourceCount: number;
  unavailableSourceCount: number;
  sources: OverviewSourceDiagnostic[];
  items: {
    urgent: OverviewActionItem[];
    pending: OverviewActionItem[];
    resolved: OverviewActionItem[];
  };
  resolvedWindowDays: number;
  refreshedAtIso: string;
}

export interface StudioOverviewDataAdapters {
  getAccessToken?: () => Promise<string | null>;
  fetchPassports?: (token: string | null) => Promise<{
    success: boolean;
    profiles: PartnerProfileQueueItem[];
    error?: string;
  }>;
  fetchInquiries?: (token: string | null) => Promise<{
    success: boolean;
    items: AdminInquiryDispatchItem[];
    error?: string;
  }>;
  fetchPrivateEscapes?: (countryCode: string) => Promise<{
    success: boolean;
    offers: any[];
    error?: string;
  }>;
  fetchPrivateOpenings?: (countryCode: string) => Promise<{
    success: boolean;
    privileges: any[];
    error?: string;
  }>;
  fetchPersonalRequests?: (token: string, countryCode: string) => Promise<{
    success: boolean;
    requests?: any[];
    error?: string;
  }>;
  fetchEditorialProposals?: (token: string | null) => Promise<{
    success: boolean;
    proposals: any[];
    error?: string;
  }>;
  scanCountryHealth?: (countryCode: CountryIsoCode) => DestinationHealthReport | null;
}

export const OVERVIEW_RESOLVED_WINDOW_DAYS = 30;

const SYNTHETIC_TEST_PATTERNS = [
  /^ZZ$/i,
  /\bsmoke[_\s-]?test\b/i,
  /\bsynthetic[_\s-]?test\b/i,
  /^pe-demo-/i,
  /^p-onboarding-template-000$/i,
  /^IDEMO(-[A-Z]{2})?$/i,
];

const CATEGORY_LABELS: Record<OverviewCategoryKey, string> = {
  visitor_inquiries: 'Visitor inquiries',
  partner_passports: 'Partner Passports',
  private_escapes: 'Private Escapes',
  private_openings: 'Private Openings',
  personal_requests: 'Personal Requests',
  editorial_proposals: 'Editorial proposals',
  destination_health: 'Destination health',
};

export function isNonTestOperationalCountry(entry: Pick<StudioCountryAccessEntry, 'countryCode' | 'isTestCountry'>): boolean {
  const cc = String(entry?.countryCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return false;
  if (cc === 'ZZ') return false;
  if (entry.isTestCountry === true) return false;
  return true;
}

export function isSyntheticOrTestRecord(fields: Array<string | null | undefined>): boolean {
  for (const raw of fields) {
    const val = String(raw || '').trim();
    if (!val) continue;
    for (const pattern of SYNTHETIC_TEST_PATTERNS) {
      if (pattern.test(val)) return true;
    }
  }
  return false;
}

function normalizeIso2(raw: unknown): CountryIsoCode | null {
  const cc = String(raw || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc) || cc === 'ZZ') return null;
  return cc as CountryIsoCode;
}

function resolvePermittedCategories(
  isCreator: boolean,
  sessionRole: StudioUserSession['role'] | undefined,
  countryEntry: StudioCountryAccessEntry | undefined
): OverviewCategoryKey[] {
  if (isCreator) {
    return [
      'visitor_inquiries',
      'partner_passports',
      'private_escapes',
      'private_openings',
      'personal_requests',
      'editorial_proposals',
      'destination_health',
    ];
  }

  const assigned = String(countryEntry?.assignedRole || '').trim().toLowerCase();
  const isCountrySuperAdmin = Boolean(countryEntry?.isCountrySuperAdmin) || assigned === 'country_super_admin';

  if (isCountrySuperAdmin) {
    return [
      'visitor_inquiries',
      'partner_passports',
      'private_escapes',
      'private_openings',
      'personal_requests',
      'editorial_proposals',
      'destination_health',
    ];
  }

  if (assigned === 'partner_manager' || sessionRole === 'Partner Manager') {
    return ['visitor_inquiries', 'partner_passports', 'private_escapes', 'private_openings', 'personal_requests'];
  }

  if (assigned === 'editorial_lead' || assigned === 'curator' || sessionRole === 'Curator' || sessionRole === 'Editor') {
    return ['partner_passports', 'editorial_proposals', 'destination_health'];
  }

  if (assigned === 'translator' || sessionRole === 'Translator') {
    return [];
  }

  if (assigned === 'release_manager' || sessionRole === 'Release Manager') {
    return ['partner_passports', 'destination_health'];
  }

  // Fallback for generic Super Admin (NOT Global Creator): strictly country-scoped to activeCountryCode
  if (sessionRole === 'Super Admin') {
    return [
      'visitor_inquiries',
      'partner_passports',
      'private_escapes',
      'private_openings',
      'personal_requests',
      'editorial_proposals',
      'destination_health',
    ];
  }

  return [];
}

/**
 * Strictly fail-closed authority resolver for the Studio "At a glance" overview.
 *
 * CRITICAL SECURITY INVARIANT:
 * - `canViewGlobal` is TRUE **ONLY** when `countryScope.source === 'supabase'` AND
 *   `countryScope.authenticated === true` AND `countryScope.isCreator === true`.
 * - Generic `countryScope.isSuperAdmin === true` or `session.role === 'Super Admin'`
 *   NEVER grants global multi-country overview access!
 */
export function resolveStudioOverviewAuthority(params: {
  session: StudioUserSession | null | undefined;
  countryScope: StudioCountryScopeResult | null | undefined;
  activeCountryCode: CountryIsoCode | string | null | undefined;
  requestedScope?: 'ALL' | CountryIsoCode | null;
}): StudioOverviewAuthority {
  const { session, countryScope, activeCountryCode, requestedScope } = params;

  const failClosed = (reason: string): StudioOverviewAuthority => ({
    authorized: false,
    reason,
    canViewGlobal: false,
    selectableCountries: [],
    effectiveScope: (normalizeIso2(activeCountryCode) || 'RS') as CountryIsoCode,
    targetCountryCodes: [],
    permittedCategories: [],
    authorityFingerprint: `denied:${reason}`,
  });

  if (!session || !session.email || !String(session.email).trim()) {
    return failClosed('Authenticated Studio account required.');
  }

  if (!countryScope || countryScope.source !== 'supabase' || countryScope.authenticated !== true) {
    return failClosed('Verified Supabase Studio authority is required.');
  }

  const eligibleEntries = (countryScope.allowedCountries || []).filter(isNonTestOperationalCountry);
  if (eligibleEntries.length === 0) {
    return failClosed('No active non-test country assignment found for this Studio account.');
  }

  // STRICT GLOBAL CREATOR GATE — NEVER grant global overview to generic Super Admin!
  const isVerifiedGlobalCreator =
    countryScope.source === 'supabase' &&
    countryScope.authenticated === true &&
    countryScope.isCreator === true;

  const selectableCountries = eligibleEntries.map((entry) => ({
    countryCode: entry.countryCode,
    nameEn: entry.nameEn || entry.countryCode,
  }));

  if (isVerifiedGlobalCreator) {
    const requestedIso = requestedScope && requestedScope !== 'ALL' ? normalizeIso2(requestedScope) : null;
    const validRequested =
      requestedIso && eligibleEntries.some((entry) => entry.countryCode === requestedIso)
        ? requestedIso
        : null;

    const effectiveScope: 'ALL' | CountryIsoCode =
      requestedScope === 'ALL' || !requestedScope ? 'ALL' : validRequested || 'ALL';

    const targetCountryCodes: CountryIsoCode[] =
      effectiveScope === 'ALL'
        ? eligibleEntries.map((e) => e.countryCode)
        : [effectiveScope];

    const permittedCategories = resolvePermittedCategories(true, session.role, eligibleEntries[0]);

    return {
      authorized: true,
      canViewGlobal: true,
      selectableCountries,
      effectiveScope,
      targetCountryCodes,
      permittedCategories,
      authorityFingerprint: [
        session.email.trim().toLowerCase(),
        'creator',
        effectiveScope,
        targetCountryCodes.join(','),
      ].join('|'),
    };
  }

  // Non-Creator Studio user: strictly locked to ONE assigned non-test country (`activeCountryCode`).
  const normalizedActive = normalizeIso2(activeCountryCode);
  const assignedEntry = normalizedActive
    ? eligibleEntries.find((entry) => entry.countryCode === normalizedActive)
    : undefined;

  if (!normalizedActive || !assignedEntry) {
    return failClosed('Active country is outside your verified Studio country assignment.');
  }

  const permittedCategories = resolvePermittedCategories(false, session.role, assignedEntry);

  return {
    authorized: true,
    canViewGlobal: false,
    selectableCountries: [{ countryCode: assignedEntry.countryCode, nameEn: assignedEntry.nameEn || assignedEntry.countryCode }],
    effectiveScope: assignedEntry.countryCode,
    targetCountryCodes: [assignedEntry.countryCode],
    permittedCategories,
    authorityFingerprint: [
      session.email.trim().toLowerCase(),
      `scoped:${assignedEntry.assignedRole || session.role}`,
      assignedEntry.countryCode,
      permittedCategories.join(','),
    ].join('|'),
  };
}

function parseIsoMs(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function isWithinResolvedWindow(iso: string | null | undefined, nowMs: number): boolean {
  const ms = parseIsoMs(iso);
  if (ms === null) return false;
  const windowMs = OVERVIEW_RESOLVED_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return ms >= nowMs - windowMs && ms <= nowMs + 60_000;
}

export function formatDurationRelative(diffMs: number, direction: 'remaining' | 'overdue' | 'waiting'): string {
  const absMins = Math.max(1, Math.floor(Math.abs(diffMs) / 60_000));
  const days = Math.floor(absMins / (60 * 24));
  const hours = Math.floor((absMins % (60 * 24)) / 60);
  const mins = absMins % 60;

  let span: string;
  if (days >= 1) {
    span = days === 1 ? '1 day' : `${days} days`;
  } else if (hours >= 1) {
    span = mins > 0 && hours < 6 ? `${hours}h ${mins}m` : `${hours}h`;
  } else {
    span = `${absMins} min`;
  }

  if (direction === 'remaining') return `expires in ${span}`;
  if (direction === 'overdue') return `${span} overdue`;
  return `waiting ${span}`;
}

function inferCountryCodeForRecord(
  rawCountryCode: unknown,
  fallbackTargetCountries: CountryIsoCode[],
  recIdOrText?: string | null
): CountryIsoCode | null {
  const direct = normalizeIso2(rawCountryCode);
  if (direct) return direct;

  if (recIdOrText) {
    const upper = recIdOrText.toUpperCase();
    const prefixMatch = upper.match(/\b(RS|ME|HR|HU|ES|IT|GR|TR)[-_]/);
    if (prefixMatch?.[1]) {
      return prefixMatch[1] as CountryIsoCode;
    }
  }

  // Only infer fallback when strictly querying a single country
  if (fallbackTargetCountries.length === 1) {
    return fallbackTargetCountries[0];
  }
  return null;
}

function resolveDefaultAdapters(): Required<StudioOverviewDataAdapters> {
  return {
    getAccessToken: async () => {
      if (!isSupabaseConfigured()) return null;
      const client = getSupabaseClient();
      if (!client) return null;
      try {
        const { data } = await client.auth.getSession();
        return data?.session?.access_token || null;
      } catch {
        return null;
      }
    },
    fetchPassports: async (token) => {
      const res = await fetchPartnerProfileReviewQueue(token, 'all');
      return {
        success: Boolean(res.success),
        profiles: Array.isArray(res.profiles) ? res.profiles : [],
        error: res.message || res.error,
      };
    },
    fetchInquiries: async (token) => {
      const res = await fetchAdminInquiryDispatchMonitor({
        status: 'all',
        limit: 150,
        studioToken: token,
      });
      return {
        success: Boolean(res.success),
        items: Array.isArray(res.items) ? res.items : [],
        error: res.message || res.error,
      };
    },
    fetchPrivateEscapes: async (countryCode) => {
      const res = await fetchAdminPrivateEscapes(countryCode);
      return {
        success: Boolean(res.success),
        offers: Array.isArray(res.offers) ? res.offers : [],
        error: res.error,
      };
    },
    fetchPrivateOpenings: async (countryCode) => {
      const res = await fetchAdminPartnerPrivileges(countryCode);
      return {
        success: Boolean(res.success),
        privileges: Array.isArray(res.privileges) ? res.privileges : [],
        error: res.error,
      };
    },
    fetchPersonalRequests: async (token, countryCode) => {
      const res = await fetchStudioPersonalRequests(token, countryCode);
      return {
        success: Boolean(res?.success),
        requests: Array.isArray(res?.requests) ? res.requests : [],
        error: res?.message || res?.error,
      };
    },
    fetchEditorialProposals: async (token) => {
      const res = await fetchAuthoritativeProposals('all', token);
      if (res.source !== 'supabase') {
        return { success: false, proposals: [], error: 'Authoritative Supabase source unavailable.' };
      }
      return {
        success: Boolean(res.success),
        proposals: Array.isArray(res.proposals) ? res.proposals : [],
        error: res.error,
      };
    },
    scanCountryHealth: (countryCode) => {
      if (countryCode === 'RS') {
        return scanDestinationHealth({
          id: 'serbia-canonical',
          name: 'Serbia (Canonical Package)',
          serviceAreaCode: 'RS',
          recommendations: INITIAL_RECOMMENDATIONS,
        });
      }
      return null;
    },
  };
}

/**
 * Loads, scopes, deduplicates, and classifies real Studio operational items
 * for the "At a glance" overview card.
 */
export async function loadStudioOperationalOverview(params: {
  session: StudioUserSession | null | undefined;
  countryScope: StudioCountryScopeResult | null | undefined;
  activeCountryCode: CountryIsoCode | string | null | undefined;
  requestedScope?: 'ALL' | CountryIsoCode | null;
  nowMs?: number;
  adapters?: StudioOverviewDataAdapters;
}): Promise<StudioOperationalOverviewSnapshot> {
  const nowMs = params.nowMs ?? Date.now();
  const authority = resolveStudioOverviewAuthority({
    session: params.session,
    countryScope: params.countryScope,
    activeCountryCode: params.activeCountryCode,
    requestedScope: params.requestedScope,
  });

  const emptySnapshot = (sources: OverviewSourceDiagnostic[]): StudioOperationalOverviewSnapshot => ({
    authority,
    counts: {
      urgent: 0,
      pending: 0,
      resolved: 0,
      totalClassified: 0,
      openCount: 0,
    },
    availableSourceCount: sources.filter((s) => s.availability === 'available').length,
    unavailableSourceCount: sources.filter(
      (s) => s.availability === 'unavailable' || s.availability === 'withheld_scope'
    ).length,
    sources,
    items: { urgent: [], pending: [], resolved: [] },
    resolvedWindowDays: OVERVIEW_RESOLVED_WINDOW_DAYS,
    refreshedAtIso: new Date(nowMs).toISOString(),
  });

  if (!authority.authorized || authority.targetCountryCodes.length === 0) {
    return emptySnapshot([]);
  }

  const adapters = { ...resolveDefaultAdapters(), ...(params.adapters || {}) };
  const token = await adapters.getAccessToken();
  if (!token) {
    return emptySnapshot(
      authority.permittedCategories.map((category) => ({
        category,
        label: CATEGORY_LABELS[category],
        availability: 'unavailable',
        reason: 'Active Supabase session token unavailable.',
        countContributed: 0,
      }))
    );
  }

  const targetSet = new Set<string>(authority.targetCountryCodes);
  const deduped = new Map<string, OverviewActionItem>();
  const sources: OverviewSourceDiagnostic[] = [];

  const registerItem = (item: OverviewActionItem): boolean => {
    if (!targetSet.has(item.countryCode)) return false;
    if (item.countryCode === 'ZZ') return false;
    if (deduped.has(item.dedupeKey)) return false;
    deduped.set(item.dedupeKey, item);
    return true;
  };

  const tasks: Array<Promise<void>> = [];

  // --------------------------------------------------------------------------
  // 1. PARTNER PASSPORTS (Server-scoped via fetch_partner_profile_review_queue_secure)
  //    For single-country non-Creator users, Postgres enforces studio_country_access
  //    server-side. Note: For non-Creator users who hold global `isSuperAdmin`,
  //    the RPC does not accept `p_country_code` yet — withhold to avoid client-side
  //    filtering of global rows!
  // --------------------------------------------------------------------------
  if (authority.permittedCategories.includes('partner_passports')) {
    const isNonCreatorGlobalAdmin =
      !authority.canViewGlobal && params.countryScope?.isSuperAdmin === true;

    if (isNonCreatorGlobalAdmin) {
      sources.push({
        category: 'partner_passports',
        label: CATEGORY_LABELS.partner_passports,
        availability: 'withheld_scope',
        reason: 'Server-side country filter parameter required for non-Creator Super Admin.',
        countContributed: 0,
      });
    } else {
      tasks.push(
        (async () => {
          try {
            const res = await adapters.fetchPassports(token);
            if (!res.success) {
              sources.push({
                category: 'partner_passports',
                label: CATEGORY_LABELS.partner_passports,
                availability: 'unavailable',
                reason: res.error || 'Partner Passport review queue unavailable.',
                countContributed: 0,
              });
              return;
            }
            let added = 0;
            for (const profile of res.profiles || []) {
              const cc = normalizeIso2((profile as any).country_code);
              if (!cc || !targetSet.has(cc)) continue;
              if (
                isSyntheticOrTestRecord([
                  profile.partner_code,
                  profile.partner_name,
                  profile.partner_id,
                ])
              ) {
                continue;
              }
              const reviewStatus = String(profile.review_status || '').trim().toLowerCase();
              const submittedMs = parseIsoMs(profile.submitted_at || profile.updated_at);
              const reviewedIso = profile.reviewed_at || profile.updated_at || null;

              if (reviewStatus === 'pending_review' || reviewStatus === 'changes_requested') {
                const waitingLabel =
                  submittedMs !== null && nowMs > submittedMs
                    ? formatDurationRelative(nowMs - submittedMs, 'waiting')
                    : undefined;
                const item: OverviewActionItem = {
                  dedupeKey: `partner_passports:${cc}:${profile.partner_id}`,
                  id: profile.partner_id,
                  category: 'partner_passports',
                  status: 'pending',
                  countryCode: cc,
                  title:
                    reviewStatus === 'pending_review'
                      ? `Partner Passport awaiting review — ${profile.partner_name || profile.partner_code}`
                      : `Passport revision requested — ${profile.partner_name || profile.partner_code}`,
                  subtitle: profile.partner_code || undefined,
                  timingLabel: waitingLabel,
                  priorityRank: submittedMs ?? nowMs,
                  ctaLabel: 'Review',
                  target: {
                    tab: 'partners',
                    partnersSubTab: 'passport-review',
                    countryCode: cc,
                    itemId: profile.partner_id,
                  },
                  occurredAtIso: profile.submitted_at || profile.updated_at || null,
                };
                if (registerItem(item)) added += 1;
              } else if (
                (reviewStatus === 'approved' || reviewStatus === 'rejected') &&
                isWithinResolvedWindow(reviewedIso, nowMs)
              ) {
                const reviewedMs = parseIsoMs(reviewedIso) ?? nowMs;
                const item: OverviewActionItem = {
                  dedupeKey: `partner_passports:${cc}:${profile.partner_id}`,
                  id: profile.partner_id,
                  category: 'partner_passports',
                  status: 'resolved',
                  countryCode: cc,
                  title:
                    reviewStatus === 'approved'
                      ? `Passport approved — ${profile.partner_name || profile.partner_code}`
                      : `Passport rejected — ${profile.partner_name || profile.partner_code}`,
                  subtitle: profile.partner_code || undefined,
                  priorityRank: -reviewedMs,
                  ctaLabel: 'Open',
                  target: {
                    tab: 'partners',
                    partnersSubTab: 'passport-review',
                    countryCode: cc,
                    itemId: profile.partner_id,
                  },
                  occurredAtIso: reviewedIso,
                };
                if (registerItem(item)) added += 1;
              }
            }
            sources.push({
              category: 'partner_passports',
              label: CATEGORY_LABELS.partner_passports,
              availability: 'available',
              countContributed: added,
            });
          } catch (err: any) {
            sources.push({
              category: 'partner_passports',
              label: CATEGORY_LABELS.partner_passports,
              availability: 'unavailable',
              reason: err?.message || 'Unable to load Partner Passports.',
              countContributed: 0,
            });
          }
        })()
      );
    }
  }

  // --------------------------------------------------------------------------
  // 2. VISITOR INQUIRIES (fetch_admin_inquiry_dispatch_log_secure)
  //    SECURITY BOUNDARY: This existing RPC does NOT enforce server-side country
  //    filtering (it returns all countries). Therefore:
  //    - Verified Global Creator ONLY may query it.
  //    - All non-Creator users: STRICTLY WITHHELD (never fetched into browser).
  // --------------------------------------------------------------------------
  if (authority.permittedCategories.includes('visitor_inquiries')) {
    if (!authority.canViewGlobal) {
      sources.push({
        category: 'visitor_inquiries',
        label: CATEGORY_LABELS.visitor_inquiries,
        availability: 'withheld_scope',
        reason: 'Existing inquiry dispatch RPC lacks server-side country filtering for non-Creator accounts.',
        countContributed: 0,
      });
    } else {
      tasks.push(
        (async () => {
          try {
            const res = await adapters.fetchInquiries(token);
            if (!res.success) {
              sources.push({
                category: 'visitor_inquiries',
                label: CATEGORY_LABELS.visitor_inquiries,
                availability: 'unavailable',
                reason: res.error || 'Visitor inquiry dispatch log unavailable.',
                countContributed: 0,
              });
              return;
            }

            // Group multiple dispatch rows per canonical inquiry_id to guarantee ZERO double-counting
            const byInquiry = new Map<string, AdminInquiryDispatchItem[]>();
            for (const row of res.items || []) {
              if (!row?.inquiry_id) continue;
              if (
                isSyntheticOrTestRecord([
                  row.partner_code,
                  row.partner_name,
                  row.public_reference_code,
                  row.recommendation_title,
                ])
              ) {
                continue;
              }
              const list = byInquiry.get(row.inquiry_id) || [];
              list.push(row);
              byInquiry.set(row.inquiry_id, list);
            }

            let added = 0;
            for (const [inquiryId, rows] of byInquiry.entries()) {
              const primary = rows[0];
              const cc = inferCountryCodeForRecord(
                (primary as any).country_code,
                authority.targetCountryCodes,
                `${primary.recommendation_id || ''} ${primary.service_area || ''}`
              );
              if (!cc || !targetSet.has(cc)) continue;

              const iStatus = String(primary.inquiry_status || '').trim().toLowerCase();
              const activeMatch =
                rows.find((r) => {
                  const ms = String(r.match_status || '').trim().toLowerCase();
                  return ms === 'offered' || ms === 'viewed' || ms === 'responded' || ms === 'selected';
                }) || primary;
              const mStatus = String(activeMatch.match_status || '').trim().toLowerCase();
              const expiresMs = parseIsoMs(activeMatch.expires_at);
              const createdMs = parseIsoMs(primary.inquiry_created_at);

              let item: OverviewActionItem | null = null;

              if (iStatus === 'needs_assistance') {
                item = {
                  dedupeKey: `visitor_inquiries:${cc}:${inquiryId}`,
                  id: inquiryId,
                  category: 'visitor_inquiries',
                  status: 'urgent',
                  countryCode: cc,
                  title: `Visitor inquiry needs Studio assistance`,
                  subtitle: primary.recommendation_title || primary.public_reference_code,
                  timingLabel:
                    createdMs !== null && nowMs > createdMs
                      ? formatDurationRelative(nowMs - createdMs, 'waiting')
                      : undefined,
                  priorityRank: 100 + (createdMs ?? nowMs),
                  ctaLabel: 'Reply',
                  target: {
                    tab: 'partners',
                    partnersSubTab: 'inquiry-monitor',
                    countryCode: cc,
                    itemId: inquiryId,
                  },
                  occurredAtIso: primary.inquiry_created_at || null,
                };
              } else if (
                (mStatus === 'offered' || mStatus === 'viewed') &&
                expiresMs !== null &&
                expiresMs <= nowMs &&
                iStatus !== 'confirmed' &&
                iStatus !== 'completed' &&
                iStatus !== 'canceled' &&
                iStatus !== 'closed'
              ) {
                item = {
                  dedupeKey: `visitor_inquiries:${cc}:${inquiryId}`,
                  id: inquiryId,
                  category: 'visitor_inquiries',
                  status: 'urgent',
                  countryCode: cc,
                  title: `Visitor inquiry response overdue`,
                  subtitle: primary.recommendation_title || primary.public_reference_code,
                  timingLabel: formatDurationRelative(nowMs - expiresMs, 'overdue'),
                  priorityRank: 200 + expiresMs,
                  ctaLabel: 'Reply',
                  target: {
                    tab: 'partners',
                    partnersSubTab: 'inquiry-monitor',
                    countryCode: cc,
                    itemId: inquiryId,
                  },
                  occurredAtIso: activeMatch.expires_at || primary.inquiry_created_at || null,
                };
              } else if (
                (mStatus === 'offered' || mStatus === 'viewed') &&
                expiresMs !== null &&
                expiresMs > nowMs &&
                expiresMs - nowMs <= 15 * 60_000
              ) {
                item = {
                  dedupeKey: `visitor_inquiries:${cc}:${inquiryId}`,
                  id: inquiryId,
                  category: 'visitor_inquiries',
                  status: 'urgent',
                  countryCode: cc,
                  title: `Visitor inquiry expires soon`,
                  subtitle: primary.recommendation_title || primary.public_reference_code,
                  timingLabel: formatDurationRelative(expiresMs - nowMs, 'remaining'),
                  priorityRank: 300 + expiresMs,
                  ctaLabel: 'Reply',
                  target: {
                    tab: 'partners',
                    partnersSubTab: 'inquiry-monitor',
                    countryCode: cc,
                    itemId: inquiryId,
                  },
                  occurredAtIso: activeMatch.expires_at || null,
                };
              } else if (
                mStatus === 'offered' ||
                mStatus === 'viewed' ||
                mStatus === 'responded' ||
                iStatus === 'awaiting_visitor' ||
                iStatus === 'new' ||
                iStatus === 'matching'
              ) {
                item = {
                  dedupeKey: `visitor_inquiries:${cc}:${inquiryId}`,
                  id: inquiryId,
                  category: 'visitor_inquiries',
                  status: 'pending',
                  countryCode: cc,
                  title:
                    iStatus === 'awaiting_visitor' || mStatus === 'responded'
                      ? `Inquiry awaiting traveler confirmation`
                      : `Inquiry awaiting partner reply`,
                  subtitle: primary.recommendation_title || primary.public_reference_code,
                  timingLabel:
                    expiresMs !== null && expiresMs > nowMs
                      ? formatDurationRelative(expiresMs - nowMs, 'remaining')
                      : undefined,
                  priorityRank: expiresMs ?? createdMs ?? nowMs,
                  ctaLabel: 'Open',
                  target: {
                    tab: 'partners',
                    partnersSubTab: 'inquiry-monitor',
                    countryCode: cc,
                    itemId: inquiryId,
                  },
                  occurredAtIso: primary.inquiry_created_at || null,
                };
              } else if (
                (iStatus === 'confirmed' || iStatus === 'in_progress' || iStatus === 'completed' || mStatus === 'selected') &&
                isWithinResolvedWindow(primary.partner_responded_at || primary.inquiry_created_at, nowMs)
              ) {
                const ts = parseIsoMs(primary.partner_responded_at || primary.inquiry_created_at) ?? nowMs;
                item = {
                  dedupeKey: `visitor_inquiries:${cc}:${inquiryId}`,
                  id: inquiryId,
                  category: 'visitor_inquiries',
                  status: 'resolved',
                  countryCode: cc,
                  title: `Visitor inquiry confirmed`,
                  subtitle: primary.recommendation_title || primary.public_reference_code,
                  priorityRank: -ts,
                  ctaLabel: 'Open',
                  target: {
                    tab: 'partners',
                    partnersSubTab: 'inquiry-monitor',
                    countryCode: cc,
                    itemId: inquiryId,
                  },
                  occurredAtIso: primary.partner_responded_at || primary.inquiry_created_at || null,
                };
              }

              if (item && registerItem(item)) added += 1;
            }

            sources.push({
              category: 'visitor_inquiries',
              label: CATEGORY_LABELS.visitor_inquiries,
              availability: 'available',
              countContributed: added,
            });
          } catch (err: any) {
            sources.push({
              category: 'visitor_inquiries',
              label: CATEGORY_LABELS.visitor_inquiries,
              availability: 'unavailable',
              reason: err?.message || 'Unable to load visitor inquiries.',
              countContributed: 0,
            });
          }
        })()
      );
    }
  }

  // --------------------------------------------------------------------------
  // 3. PRIVATE ESCAPES (Server-scoped per country_code via /private_escapes/admin/offers)
  // --------------------------------------------------------------------------
  if (authority.permittedCategories.includes('private_escapes')) {
    tasks.push(
      (async () => {
        let anySucceeded = false;
        let anyFailed = false;
        let firstError: string | undefined;
        let added = 0;

        const results = await Promise.all(
          authority.targetCountryCodes.map(async (cc) => {
            try {
              const res = await adapters.fetchPrivateEscapes(cc);
              return { cc, res };
            } catch (err: any) {
              return { cc, res: { success: false, offers: [], error: err?.message || 'Network error' } };
            }
          })
        );

        for (const { cc, res } of results) {
          if (!res.success) {
            anyFailed = true;
            if (!firstError) firstError = res.error;
            continue;
          }
          anySucceeded = true;

          for (const offer of res.offers || []) {
            const offerCc = normalizeIso2(offer?.country_code) || cc;
            if (!targetSet.has(offerCc)) continue;
            if (offer?.partners?.is_onboarding_template === true) continue;
            if (isSyntheticOrTestRecord([offer?.id, offer?.public_code, offer?.partners?.public_code, offer?.partners?.name])) {
              continue;
            }
            const status = String(offer?.status || '').trim().toLowerCase();
            const updatedIso = offer?.updated_at || offer?.created_at || null;
            const updatedMs = parseIsoMs(updatedIso);

            if (status === 'submitted' || status === 'under_review' || status === 'changes_requested') {
              const item: OverviewActionItem = {
                dedupeKey: `private_escapes:${offerCc}:${offer.id}`,
                id: String(offer.id),
                category: 'private_escapes',
                status: 'pending',
                countryCode: offerCc,
                title:
                  status === 'changes_requested'
                    ? `Private Escape awaiting revision — ${offer.public_code || 'Offer'}`
                    : `Private Escape awaiting approval — ${offer.public_code || 'Offer'}`,
                subtitle: offer?.partners?.name || undefined,
                timingLabel:
                  updatedMs !== null && nowMs > updatedMs
                    ? formatDurationRelative(nowMs - updatedMs, 'waiting')
                    : undefined,
                priorityRank: updatedMs ?? nowMs,
                ctaLabel: 'Review',
                target: {
                  tab: 'partners',
                  partnersSubTab: 'private-escapes',
                  countryCode: offerCc,
                  itemId: String(offer.id),
                },
                occurredAtIso: updatedIso,
              };
              if (registerItem(item)) added += 1;
            } else if (status === 'approved' && isWithinResolvedWindow(updatedIso, nowMs)) {
              const item: OverviewActionItem = {
                dedupeKey: `private_escapes:${offerCc}:${offer.id}`,
                id: String(offer.id),
                category: 'private_escapes',
                status: 'resolved',
                countryCode: offerCc,
                title: `Private Escape approved — ${offer.public_code || 'Offer'}`,
                subtitle: offer?.partners?.name || undefined,
                priorityRank: -(updatedMs ?? nowMs),
                ctaLabel: 'Open',
                target: {
                  tab: 'partners',
                  partnersSubTab: 'private-escapes',
                  countryCode: offerCc,
                  itemId: String(offer.id),
                },
                occurredAtIso: updatedIso,
              };
              if (registerItem(item)) added += 1;
            }
          }
        }

        sources.push({
          category: 'private_escapes',
          label: CATEGORY_LABELS.private_escapes,
          availability: anySucceeded && !anyFailed ? 'available' : 'unavailable',
          reason: anyFailed ? firstError || 'One or more country Private Escapes queues could not be loaded.' : undefined,
          countContributed: added,
        });
      })()
    );
  }

  // --------------------------------------------------------------------------
  // 4. PRIVATE OPENINGS / PRIVILEGES (Server-scoped per country_code via /partner_privileges/admin/list)
  // --------------------------------------------------------------------------
  if (authority.permittedCategories.includes('private_openings')) {
    tasks.push(
      (async () => {
        let anySucceeded = false;
        let anyFailed = false;
        let firstError: string | undefined;
        let added = 0;

        const results = await Promise.all(
          authority.targetCountryCodes.map(async (cc) => {
            try {
              const res = await adapters.fetchPrivateOpenings(cc);
              return { cc, res };
            } catch (err: any) {
              return { cc, res: { success: false, privileges: [], error: err?.message || 'Network error' } };
            }
          })
        );

        for (const { cc, res } of results) {
          if (!res.success) {
            anyFailed = true;
            if (!firstError) firstError = res.error;
            continue;
          }
          anySucceeded = true;

          for (const priv of res.privileges || []) {
            const privCc = normalizeIso2(priv?.country_code) || cc;
            if (!targetSet.has(privCc)) continue;
            if (isSyntheticOrTestRecord([priv?.id, priv?.partner_public_code, priv?.partner_name, priv?.headline])) {
              continue;
            }
            const status = String(priv?.status || '').trim().toLowerCase();
            const updatedIso = priv?.updated_at || priv?.created_at || null;
            const updatedMs = parseIsoMs(updatedIso);

            if (status === 'admin_paused') {
              const item: OverviewActionItem = {
                dedupeKey: `private_openings:${privCc}:${priv.id}`,
                id: String(priv.id),
                category: 'private_openings',
                status: 'pending',
                countryCode: privCc,
                title: `Private Opening paused — ${priv.headline || priv.venue_name || 'Opening'}`,
                subtitle: priv.partner_name || undefined,
                priorityRank: updatedMs ?? nowMs,
                ctaLabel: 'Review',
                target: {
                  tab: 'partners',
                  partnersSubTab: 'private-openings',
                  countryCode: privCc,
                  itemId: String(priv.id),
                },
                occurredAtIso: updatedIso,
              };
              if (registerItem(item)) added += 1;
            } else if (status === 'filled' && isWithinResolvedWindow(updatedIso, nowMs)) {
              const item: OverviewActionItem = {
                dedupeKey: `private_openings:${privCc}:${priv.id}`,
                id: String(priv.id),
                category: 'private_openings',
                status: 'resolved',
                countryCode: privCc,
                title: `Private Opening filled — ${priv.headline || priv.venue_name || 'Opening'}`,
                subtitle: priv.partner_name || undefined,
                priorityRank: -(updatedMs ?? nowMs),
                ctaLabel: 'Open',
                target: {
                  tab: 'partners',
                  partnersSubTab: 'private-openings',
                  countryCode: privCc,
                  itemId: String(priv.id),
                },
                occurredAtIso: updatedIso,
              };
              if (registerItem(item)) added += 1;
            }
          }
        }

        sources.push({
          category: 'private_openings',
          label: CATEGORY_LABELS.private_openings,
          availability: anySucceeded && !anyFailed ? 'available' : 'unavailable',
          reason: anyFailed ? firstError || 'One or more country Private Openings queues could not be loaded.' : undefined,
          countContributed: added,
        });
      })()
    );
  }

  // --------------------------------------------------------------------------
  // 5. PERSONAL REQUESTS / VISITOR WHITEBOARD (Server-scoped via /personal_requests/admin/list?country=XX)
  // --------------------------------------------------------------------------
  if (authority.permittedCategories.includes('personal_requests')) {
    tasks.push(
      (async () => {
        let anySucceeded = false;
        let anyFailed = false;
        let firstError: string | undefined;
        let added = 0;

        const results = await Promise.all(
          authority.targetCountryCodes.map(async (cc) => {
            try {
              const res = await adapters.fetchPersonalRequests(token, cc);
              return { cc, res };
            } catch (err: any) {
              return { cc, res: { success: false, requests: [], error: err?.message || 'Network error' } };
            }
          })
        );

        for (const { cc, res } of results) {
          if (!res.success) {
            anyFailed = true;
            if (!firstError) firstError = res.error;
            continue;
          }
          anySucceeded = true;

          for (const reqItem of res.requests || []) {
            const reqCc = normalizeIso2(reqItem?.country_code) || cc;
            if (!targetSet.has(reqCc)) continue;
            if (isSyntheticOrTestRecord([reqItem?.id, reqItem?.public_reference_code, reqItem?.destination_label])) {
              continue;
            }

            const status = String(reqItem?.status || '').trim().toLowerCase();
            const proposalCount = Number(reqItem?.proposal_count || 0);
            const expiresMs = parseIsoMs(reqItem?.expires_at);
            const createdMs = parseIsoMs(reqItem?.created_at);

            if (status === 'open' && proposalCount === 0 && expiresMs !== null && expiresMs - nowMs <= 4 * 3_600_000) {
              const isPast = expiresMs <= nowMs;
              const item: OverviewActionItem = {
                dedupeKey: `personal_requests:${reqCc}:${reqItem.id}`,
                id: String(reqItem.id),
                category: 'personal_requests',
                status: 'urgent',
                countryCode: reqCc,
                title: isPast
                  ? `Personal request expired with no replies — ${reqItem.destination_label || reqItem.public_reference_code}`
                  : `Personal request expiring with no replies — ${reqItem.destination_label || reqItem.public_reference_code}`,
                subtitle: reqItem.public_reference_code || undefined,
                timingLabel: isPast
                  ? formatDurationRelative(nowMs - expiresMs, 'overdue')
                  : formatDurationRelative(expiresMs - nowMs, 'remaining'),
                priorityRank: 250 + expiresMs,
                ctaLabel: 'Review',
                target: {
                  tab: 'partners',
                  partnersSubTab: 'inquiry-monitor',
                  countryCode: reqCc,
                  itemId: String(reqItem.id),
                },
                occurredAtIso: reqItem.expires_at || reqItem.created_at || null,
              };
              if (registerItem(item)) added += 1;
            } else if (status === 'open' || status === 'proposals_full') {
              const item: OverviewActionItem = {
                dedupeKey: `personal_requests:${reqCc}:${reqItem.id}`,
                id: String(reqItem.id),
                category: 'personal_requests',
                status: 'pending',
                countryCode: reqCc,
                title:
                  status === 'proposals_full'
                    ? `Personal request awaiting traveler selection — ${reqItem.destination_label || reqItem.public_reference_code}`
                    : `Open personal request — ${reqItem.destination_label || reqItem.public_reference_code}`,
                subtitle: reqItem.public_reference_code || undefined,
                timingLabel:
                  expiresMs !== null && expiresMs > nowMs
                    ? formatDurationRelative(expiresMs - nowMs, 'remaining')
                    : undefined,
                priorityRank: expiresMs ?? createdMs ?? nowMs,
                ctaLabel: 'Open',
                target: {
                  tab: 'partners',
                  partnersSubTab: 'inquiry-monitor',
                  countryCode: reqCc,
                  itemId: String(reqItem.id),
                },
                occurredAtIso: reqItem.created_at || null,
              };
              if (registerItem(item)) added += 1;
            } else if (status === 'selected' && isWithinResolvedWindow(reqItem?.created_at, nowMs)) {
              const item: OverviewActionItem = {
                dedupeKey: `personal_requests:${reqCc}:${reqItem.id}`,
                id: String(reqItem.id),
                category: 'personal_requests',
                status: 'resolved',
                countryCode: reqCc,
                title: `Personal request matched — ${reqItem.destination_label || reqItem.public_reference_code}`,
                subtitle: reqItem.public_reference_code || undefined,
                priorityRank: -(createdMs ?? nowMs),
                ctaLabel: 'Open',
                target: {
                  tab: 'partners',
                  partnersSubTab: 'inquiry-monitor',
                  countryCode: reqCc,
                  itemId: String(reqItem.id),
                },
                occurredAtIso: reqItem.created_at || null,
              };
              if (registerItem(item)) added += 1;
            }
          }
        }

        sources.push({
          category: 'personal_requests',
          label: CATEGORY_LABELS.personal_requests,
          availability: anySucceeded && !anyFailed ? 'available' : 'unavailable',
          reason: anyFailed ? firstError || 'One or more country Personal Requests lists could not be loaded.' : undefined,
          countContributed: added,
        });
      })()
    );
  }

  // --------------------------------------------------------------------------
  // 6. PARTNER EDITORIAL PROPOSALS (fetch_authoritative_partner_proposals_secure)
  //    SECURITY BOUNDARY: This existing RPC lacks server-side country filtering.
  //    - Verified Global Creator ONLY may query it.
  //    - All non-Creator users: STRICTLY WITHHELD (never fetched into browser).
  // --------------------------------------------------------------------------
  if (authority.permittedCategories.includes('editorial_proposals')) {
    if (!authority.canViewGlobal) {
      sources.push({
        category: 'editorial_proposals',
        label: CATEGORY_LABELS.editorial_proposals,
        availability: 'withheld_scope',
        reason: 'Existing editorial proposal RPC lacks server-side country filtering for non-Creator accounts.',
        countContributed: 0,
      });
    } else {
      tasks.push(
        (async () => {
          try {
            const res = await adapters.fetchEditorialProposals(token);
            if (!res.success) {
              sources.push({
                category: 'editorial_proposals',
                label: CATEGORY_LABELS.editorial_proposals,
                availability: 'unavailable',
                reason: res.error || 'Editorial proposals queue unavailable.',
                countContributed: 0,
              });
              return;
            }

            let added = 0;
            for (const prop of res.proposals || []) {
              const payload = prop?.proposed_rec_payload || {};
              const cc = inferCountryCodeForRecord(
                payload.country_code || payload.countryCode || prop?.country_code,
                authority.targetCountryCodes,
                `${payload.location || ''} ${prop?.recommendation_id || ''}`
              );
              if (!cc || !targetSet.has(cc)) continue;
              if (isSyntheticOrTestRecord([prop?.id, prop?.partner_code, prop?.partner_name, payload.title])) {
                continue;
              }
              const state = String(prop?.review_state || '').trim().toLowerCase();
              const updatedIso = prop?.updated_at || prop?.created_at || null;
              const updatedMs = parseIsoMs(updatedIso);

              if (state === 'pending_review' || state === 'under_review' || state === 'reconsideration_requested') {
                const item: OverviewActionItem = {
                  dedupeKey: `editorial_proposals:${cc}:${prop.id}`,
                  id: String(prop.id),
                  category: 'editorial_proposals',
                  status: 'pending',
                  countryCode: cc,
                  title: `Partner proposal awaiting review — ${payload.title || 'Proposal'}`,
                  subtitle: prop?.partner_name || prop?.partner_code || undefined,
                  timingLabel:
                    updatedMs !== null && nowMs > updatedMs
                      ? formatDurationRelative(nowMs - updatedMs, 'waiting')
                      : undefined,
                  priorityRank: updatedMs ?? nowMs,
                  ctaLabel: 'Review',
                  target: {
                    tab: 'editorial-review',
                    countryCode: cc,
                    itemId: String(prop.id),
                  },
                  occurredAtIso: updatedIso,
                };
                if (registerItem(item)) added += 1;
              } else if (
                (state === 'curator_approved' || state === 'curator_rejected') &&
                isWithinResolvedWindow(updatedIso, nowMs)
              ) {
                const item: OverviewActionItem = {
                  dedupeKey: `editorial_proposals:${cc}:${prop.id}`,
                  id: String(prop.id),
                  category: 'editorial_proposals',
                  status: 'resolved',
                  countryCode: cc,
                  title:
                    state === 'curator_approved'
                      ? `Editorial proposal approved — ${payload.title || 'Proposal'}`
                      : `Editorial proposal declined — ${payload.title || 'Proposal'}`,
                  subtitle: prop?.partner_name || prop?.partner_code || undefined,
                  priorityRank: -(updatedMs ?? nowMs),
                  ctaLabel: 'Open',
                  target: {
                    tab: 'editorial-review',
                    countryCode: cc,
                    itemId: String(prop.id),
                  },
                  occurredAtIso: updatedIso,
                };
                if (registerItem(item)) added += 1;
              }
            }

            sources.push({
              category: 'editorial_proposals',
              label: CATEGORY_LABELS.editorial_proposals,
              availability: 'available',
              countContributed: added,
            });
          } catch (err: any) {
            sources.push({
              category: 'editorial_proposals',
              label: CATEGORY_LABELS.editorial_proposals,
              availability: 'unavailable',
              reason: err?.message || 'Unable to load editorial proposals.',
              countContributed: 0,
            });
          }
        })()
      );
    }
  }

  await Promise.all(tasks);

  // --------------------------------------------------------------------------
  // 7. GROUPED SYSTEMIC DESTINATION HEALTH (Root-Cause Clustered — ZERO alert flood)
  //    Emits at most ONE summary item per systemic root cause per in-scope country
  //    (e.g. 206 INVALID_PROVENANCE findings -> 1 grouped item), ranked strictly AFTER
  //    real-time guest/partner SLA items so live inquiries/passports always lead.
  // --------------------------------------------------------------------------
  const defaultCountryHealthScanner = (cc: CountryIsoCode): DestinationHealthReport | null => {
    if (cc === 'RS') {
      return scanDestinationHealth({
        id: 'serbia-canonical',
        name: 'Serbia (Canonical Package)',
        serviceAreaCode: 'RS',
        recommendations: INITIAL_RECOMMENDATIONS,
      });
    }
    return null;
  };

  const healthScanner =
    params.adapters !== undefined
      ? params.adapters.scanCountryHealth
      : defaultCountryHealthScanner;

  if (authority.permittedCategories.includes('destination_health') && typeof healthScanner === 'function') {
    let addedHealthGroups = 0;
    let scannedCountries = 0;

    for (const cc of authority.targetCountryCodes) {
      if (cc === 'ZZ') continue;
      const report = healthScanner(cc);
      if (!report) continue;
      scannedCountries += 1;

      const groups = report.groupedFindings || [];
      groups.forEach((grp, idx) => {
        // INFO-level completeness items stay inside Destination Health Monitor without cluttering At a glance
        if (grp.severity !== 'BLOCKING' && grp.severity !== 'WARNING') return;

        const bucket: OverviewStatusBucket = grp.severity === 'BLOCKING' ? 'urgent' : 'pending';
        // Rank systematically AFTER real-time epoch-ms SLA items so urgent guest/partner alerts appear first
        const systemicPriorityRank = Number.MAX_SAFE_INTEGER - 1_000_000 + idx;

        const item: OverviewActionItem = {
          dedupeKey: `destination_health:${cc}:${grp.code}`,
          id: `dh-${cc}-${grp.code}`,
          category: 'destination_health',
          status: bucket,
          countryCode: cc,
          title: `${grp.headline} (${grp.count})`,
          subtitle: grp.diagnosticDetail,
          timingLabel: `${grp.count} of ${report.totalRecommendationsEvaluated} (${grp.affectedPercentage}%)`,
          priorityRank: systemicPriorityRank,
          ctaLabel: 'Review',
          target: {
            tab: 'destinations',
            countryCode: cc,
          },
          occurredAtIso: report.evaluatedAt,
        };
        if (registerItem(item)) addedHealthGroups += 1;
      });
    }

    if (scannedCountries > 0) {
      sources.push({
        category: 'destination_health',
        label: CATEGORY_LABELS.destination_health,
        availability: 'available',
        countContributed: addedHealthGroups,
      });
    }
  }

  const urgent: OverviewActionItem[] = [];
  const pending: OverviewActionItem[] = [];
  const resolved: OverviewActionItem[] = [];

  for (const item of deduped.values()) {
    if (item.status === 'urgent') urgent.push(item);
    else if (item.status === 'pending') pending.push(item);
    else resolved.push(item);
  }

  urgent.sort((a, b) => a.priorityRank - b.priorityRank);
  pending.sort((a, b) => a.priorityRank - b.priorityRank);
  resolved.sort((a, b) => a.priorityRank - b.priorityRank);

  const availableSourceCount = sources.filter((s) => s.availability === 'available').length;
  const unavailableSourceCount = sources.filter(
    (s) => s.availability === 'unavailable' || s.availability === 'withheld_scope'
  ).length;

  return {
    authority,
    counts: {
      urgent: urgent.length,
      pending: pending.length,
      resolved: resolved.length,
      totalClassified: urgent.length + pending.length + resolved.length,
      openCount: urgent.length + pending.length,
    },
    availableSourceCount,
    unavailableSourceCount,
    sources,
    items: { urgent, pending, resolved },
    resolvedWindowDays: OVERVIEW_RESOLVED_WINDOW_DAYS,
    refreshedAtIso: new Date(nowMs).toISOString(),
  };
}
