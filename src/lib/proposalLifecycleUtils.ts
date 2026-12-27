/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 3A Core Proposal & Inquiry Lifecycle Utilities
 *
 * Pure, runtime-testable helpers reused directly by PlanCard, PartnersScreen,
 * inquiryStorage, inquiryService, and partnerService:
 *  - Explicit authorized synthetic DEV boundary (never DEV alone, never missing URL alone)
 *  - Strict response-scoped seen-signature helpers (no blanket 'seen' wildcard)
 *  - Destination-local calendar date & HH:MM wall-clock window builder/formatter (reuses plannerDates.ts)
 *  - Non-destructive proposal expiry evaluation (preserves Safeguard 6)
 *  - Server-origin schedule/terms/counterproposal extraction (zero manufactured terms or fallback contacts)
 *  - Dynamic multi-country + ZZ synthetic partner opportunity country resolution (reuses Package 2 helpers)
 */

import {
  findCountryConfigStrict,
  getAllRegisteredCountries,
  type CountryId,
} from '../config/countries';
import {
  inferCountryFromInquiry,
} from './destinationIsolation';
import {
  parseLocalCalendarDate,
  resolveDestinationTimeZone,
} from './plannerDates';
import type { CachedProposalRecord } from '../types';

export const UNAVAILABLE_PROPOSAL_SEEN_SIG = '__unavailable__';

/**
 * Extended proposal metadata persisted alongside CachedProposalRecord without
 * breaking the frozen src/types.ts schema.
 */
export type CachedProposalWithLifecycleMeta = CachedProposalRecord & {
  expires_at?: string | null;
  has_countered?: boolean;
  counter_proposed_start_at?: string | null;
  counter_proposed_end_at?: string | null;
};

export interface SyntheticContextInput {
  isDevOverride?: boolean;
  sessionToken?: string | null;
  matchId?: string | null;
  countryCode?: string | null;
  explicitSyntheticHarness?: boolean;
}

/**
 * Resolves whether execution is inside an explicit, authorized DEV synthetic context.
 * - NEVER returns true in production builds (isDev === false).
 * - NEVER returns true merely because DEV is true for an ordinary request.
 * - Requires DEV + an explicit synthetic authorization token/fixture marker.
 */
export function isAuthorizedSyntheticDevContext(input?: SyntheticContextInput): boolean {
  const isDev =
    typeof input?.isDevOverride === 'boolean'
      ? input.isDevOverride
      : Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);

  if (!isDev) return false;

  if (input?.explicitSyntheticHarness === true) {
    return true;
  }

  const token = typeof input?.sessionToken === 'string' ? input.sessionToken.trim() : '';
  if (token.startsWith('mock_session_')) {
    return true;
  }

  const matchId = typeof input?.matchId === 'string' ? input.matchId.trim() : '';
  if (
    matchId.startsWith('local_match_') ||
    matchId.startsWith('dev_fixture_') ||
    matchId.startsWith('zz_synth_')
  ) {
    return true;
  }

  return false;
}

function resolveCountryIsoCodeStrict(countryInput?: string | null): string | null {
  const raw = typeof countryInput === 'string' ? countryInput.trim() : '';
  if (!raw) return null;
  const cfg = findCountryConfigStrict(raw);
  if (cfg?.countryCode) return cfg.countryCode.toUpperCase();
  const upper = raw.toUpperCase();
  if (upper === 'ZZ' || upper === 'ZEDLAND') return 'ZZ';
  return null;
}

/**
 * Identifies the 9th synthetic mock country (ZZ / Zedland).
 * ZZ is strictly test-only: never a public launch destination or real notification target.
 */
export function isSyntheticMockCountry(countryInput?: string | null): boolean {
  const iso = resolveCountryIsoCodeStrict(countryInput);
  return iso === 'ZZ';
}

/**
 * Builds a strict response-scoped seen signature (`${matchId}_${responseId}`).
 * Returns null if either identifier is missing or blank so callers never fall back
 * to a blanket `'seen'` wildcard.
 */
export function buildProposalSeenSignature(
  matchId?: string | null,
  responseId?: string | null
): string | null {
  const m = typeof matchId === 'string' ? matchId.trim() : '';
  const r = typeof responseId === 'string' ? responseId.trim() : '';
  if (!m || !r) return null;
  return `${m}_${r}`;
}

/**
 * Validates whether a stored seen signature matches the current expected proposal signature.
 * Rejects legacy blanket `'seen'` wildcards so future partner responses, counter-responses,
 * or rematches on the same inquiry are NEVER silently swallowed.
 */
export function isProposalSignatureSeen(
  storedSignature?: string | null,
  expectedSignature?: string | null
): boolean {
  const stored = typeof storedSignature === 'string' ? storedSignature.trim() : '';
  const expected = typeof expectedSignature === 'string' ? expectedSignature.trim() : '';
  if (!stored || !expected) return false;
  if (stored === 'seen' || expected === 'seen') return false;
  return stored === expected;
}

/**
 * Normalizes a candidate seen signature before writing to storage.
 * Disallows blank values and the legacy blanket `'seen'` sentinel.
 */
export function sanitizeSeenSignatureForWrite(signature?: string | null): string | null {
  const sig = typeof signature === 'string' ? signature.trim() : '';
  if (!sig || sig === 'seen') return null;
  return sig;
}

export interface ParsedWallClockTime {
  valid: boolean;
  hours: number;
  minutes: number;
  normalized?: string;
  error?: string;
}

/**
 * Strict 24-hour HH:MM parser so free-text values like "Morning" or invalid times like "25:00"
 * fail safely with a validation message instead of throwing RangeError or producing invalid ISO strings.
 */
export function parseStrictWallClockTime(rawTime?: string | null): ParsedWallClockTime {
  const trimmed = typeof rawTime === 'string' ? rawTime.trim() : '';
  if (!trimmed) {
    return { valid: false, hours: 0, minutes: 0, error: 'Time is required in HH:MM format.' };
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      hours: 0,
      minutes: 0,
      error: 'Please enter a valid 24-hour time (HH:MM, e.g. 10:00).',
    };
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return {
      valid: false,
      hours: 0,
      minutes: 0,
      error: 'Time must be between 00:00 and 23:59.',
    };
  }
  return {
    valid: true,
    hours,
    minutes,
    normalized: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
  };
}

/**
 * Resolves an IANA destination timezone for any live, draft, dynamic, or synthetic country input.
 * Reuses plannerDates.resolveDestinationTimeZone and falls back safely to UTC when unavailable.
 */
export function resolveDestinationTimeZoneSafe(countryInput?: CountryId | string | null): string {
  const fromPlanner = resolveDestinationTimeZone(countryInput);
  if (fromPlanner) return fromPlanner;

  const iso = resolveCountryIsoCodeStrict(countryInput);
  if (iso) {
    const registered = getAllRegisteredCountries().find(
      (c) => c.countryCode.toUpperCase() === iso
    );
    if (registered) {
      const tz = resolveDestinationTimeZone(registered.id);
      if (tz) return tz;
      if (typeof registered.ianaTimeZone === 'string' && registered.ianaTimeZone) {
        return registered.ianaTimeZone;
      }
    }
  }
  return 'UTC';
}

function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const d = new Date(utcMs);
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = dtf.formatToParts(d);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value);
    }
  }
  const hour = map.hour === 24 ? 0 : (map.hour ?? 0);
  const asUtcMs = Date.UTC(
    map.year ?? d.getUTCFullYear(),
    (map.month ?? d.getUTCMonth() + 1) - 1,
    map.day ?? d.getUTCDate(),
    hour,
    map.minute ?? 0,
    map.second ?? 0
  );
  return asUtcMs - utcMs;
}

export interface DestinationTimeWindowResult {
  ok: boolean;
  startIso?: string;
  endIso?: string;
  timeZone?: string;
  error?: string;
}

/**
 * Converts a destination-local calendar date (YYYY-MM-DD) and HH:MM wall-clock time
 * into exact UTC ISO start/end timestamps using the destination's IANA timezone,
 * safely rolling across midnight when duration spans past 23:59.
 */
export function buildDestinationLocalTimeWindow(params: {
  dateIso?: string | null;
  timeHHMM?: string | null;
  defaultTimeHHMM?: string;
  durationHours?: number;
  countryInput?: CountryId | string | null;
}): DestinationTimeWindowResult {
  const dateRaw = typeof params.dateIso === 'string' ? params.dateIso.trim().slice(0, 10) : '';
  const parsedDate = parseLocalCalendarDate(dateRaw);
  if (!parsedDate || !/^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
    return { ok: false, error: 'Please select a valid calendar date (YYYY-MM-DD).' };
  }

  const [yStr, mStr, dStr] = dateRaw.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);

  const timeCandidate =
    typeof params.timeHHMM === 'string' && params.timeHHMM.trim().length > 0
      ? params.timeHHMM.trim()
      : (params.defaultTimeHHMM || '10:00');
  const parsedTime = parseStrictWallClockTime(timeCandidate);
  if (!parsedTime.valid) {
    return { ok: false, error: parsedTime.error || 'Invalid time format.' };
  }

  const durationHours =
    typeof params.durationHours === 'number' && Number.isFinite(params.durationHours) && params.durationHours > 0
      ? Math.min(24, Math.max(0.5, params.durationHours))
      : 2;

  const timeZone = resolveDestinationTimeZoneSafe(params.countryInput);

  try {
    const wallUtcGuessMs = Date.UTC(year, month - 1, day, parsedTime.hours, parsedTime.minutes, 0);
    const offset1 = getTimeZoneOffsetMs(wallUtcGuessMs, timeZone);
    const refinedUtcMs = wallUtcGuessMs - offset1;
    // Second pass resolves DST transition boundaries accurately
    const offset2 = getTimeZoneOffsetMs(refinedUtcMs, timeZone);
    const finalStartMs = wallUtcGuessMs - offset2;
    const finalEndMs = finalStartMs + Math.round(durationHours * 3600 * 1000);

    if (!Number.isFinite(finalStartMs) || !Number.isFinite(finalEndMs) || finalEndMs <= finalStartMs) {
      return { ok: false, error: 'Unable to compute valid schedule window.' };
    }

    return {
      ok: true,
      startIso: new Date(finalStartMs).toISOString(),
      endIso: new Date(finalEndMs).toISOString(),
      timeZone,
    };
  } catch {
    return { ok: false, error: 'Unable to resolve destination timezone for selected date/time.' };
  }
}

function toIntlLocale(language?: string | null): string {
  const l = String(language || 'en').toLowerCase().split('-')[0];
  switch (l) {
    case 'sr':
      return 'sr-Latn-RS';
    case 'hu':
      return 'hu-HU';
    case 'de':
      return 'de-DE';
    case 'es':
      return 'es-ES';
    case 'ru':
      return 'ru-RU';
    case 'zh':
      return 'zh-CN';
    default:
      return 'en-GB';
  }
}

/**
 * Formats an ISO timestamp or epoch ms strictly in the destination timezone (never browser-local).
 */
export function formatDestinationTimestamp(
  input?: string | number | null,
  countryInput?: CountryId | string | null,
  language?: string | null,
  options?: { dateOnly?: boolean }
): string {
  if (input === null || input === undefined || input === '') return '';
  const date = typeof input === 'number' ? new Date(input) : new Date(String(input));
  if (Number.isNaN(date.getTime())) return '';

  const timeZone = resolveDestinationTimeZoneSafe(countryInput);
  const locale = toIntlLocale(language);

  try {
    if (options?.dateOnly) {
      return new Intl.DateTimeFormat(locale, {
        timeZone,
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(date);
    }
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

/**
 * Formats a server-origin schedule window (`proposed_start_at` and optional `proposed_end_at`)
 * strictly in destination timezone. Includes end time when valid and after start.
 */
export function formatDestinationScheduleWindow(
  startIso?: string | null,
  endIso?: string | null,
  countryInput?: CountryId | string | null,
  language?: string | null
): string {
  const startFormatted = formatDestinationTimestamp(startIso, countryInput, language);
  if (!startFormatted) {
    return formatDestinationTimestamp(endIso, countryInput, language);
  }
  if (!endIso) return startFormatted;

  const startDate = new Date(String(startIso));
  const endDate = new Date(String(endIso));
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate.getTime() <= startDate.getTime()) {
    return startFormatted;
  }

  const timeZone = resolveDestinationTimeZoneSafe(countryInput);
  const locale = toIntlLocale(language);
  try {
    const dayFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const sameDestinationDay = dayFmt.format(startDate) === dayFmt.format(endDate);
    if (sameDestinationDay) {
      const endTime = new Intl.DateTimeFormat(locale, {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(endDate);
      return `${startFormatted} – ${endTime}`;
    }
    const endFull = formatDestinationTimestamp(endIso, countryInput, language);
    return endFull ? `${startFormatted} – ${endFull}` : startFormatted;
  } catch {
    return startFormatted;
  }
}

export interface ProposalExpiryEvaluation {
  hasExpiry: boolean;
  isLocallyExpired: boolean;
  expiresAtMs: number | null;
  remainingMs: number | null;
}

/**
 * Non-destructive client-side expiry check (Safeguard 6).
 * Reports whether `expires_at` has elapsed so the UI can warn and prompt server sync,
 * while NEVER erasing or invalidating cached proposals without an authoritative server response.
 */
export function evaluateProposalExpiry(
  expiresAt?: string | null,
  nowMs: number = Date.now()
): ProposalExpiryEvaluation {
  if (typeof expiresAt !== 'string' || !expiresAt.trim()) {
    return {
      hasExpiry: false,
      isLocallyExpired: false,
      expiresAtMs: null,
      remainingMs: null,
    };
  }
  const parsed = Date.parse(expiresAt.trim());
  if (!Number.isFinite(parsed)) {
    return {
      hasExpiry: false,
      isLocallyExpired: false,
      expiresAtMs: null,
      remainingMs: null,
    };
  }
  const remainingMs = parsed - nowMs;
  return {
    hasExpiry: true,
    isLocallyExpired: remainingMs <= 0,
    expiresAtMs: parsed,
    remainingMs,
  };
}

/**
 * Extracts only true server-origin counter-proposal fields.
 * Never fabricates a counter-proposal from original requested_start_at or original inquiry notes.
 */
export function resolveServerCounterProposal(rawCounter: unknown): {
  proposedStartAt?: string;
  proposedEndAt?: string;
  notes?: string;
} | undefined {
  if (!rawCounter || typeof rawCounter !== 'object') return undefined;
  const c = rawCounter as Record<string, unknown>;
  const proposedStartAt =
    typeof c.proposedStartAt === 'string' && c.proposedStartAt.trim()
      ? c.proposedStartAt.trim()
      : typeof c.proposed_start_at === 'string' && c.proposed_start_at.trim()
        ? c.proposed_start_at.trim()
        : undefined;
  const proposedEndAt =
    typeof c.proposedEndAt === 'string' && c.proposedEndAt.trim()
      ? c.proposedEndAt.trim()
      : typeof c.proposed_end_at === 'string' && c.proposed_end_at.trim()
        ? c.proposed_end_at.trim()
        : undefined;
  const notes =
    typeof c.notes === 'string' && c.notes.trim()
      ? c.notes.trim()
      : undefined;

  if (!proposedStartAt && !proposedEndAt && !notes) return undefined;
  return { proposedStartAt, proposedEndAt, notes };
}

/**
 * Dynamically resolves country_id and ISO country_code for a partner opportunity across
 * all live (RS/ME/HR/HU), draft (ES/IT/GR/TR), synthetic (ZZ), and dynamically registered countries.
 * Replaces hardcoded 4-country lookup maps and fails closed (null) on unknown countries.
 */
export function resolvePartnerOpportunityCountry(input: {
  country_id?: string | null;
  country_code?: string | null;
  recommendation_id?: string | null;
  recommendation_title?: string | null;
}): { countryId: CountryId | null; countryCode: string | null } {
  const directIso = resolveCountryIsoCodeStrict(input.country_code || input.country_id);
  const inferredId = inferCountryFromInquiry({
    country_id: input.country_id ?? undefined,
    country_code: input.country_code ?? undefined,
    recommendation_id: input.recommendation_id ?? undefined,
    recommendation_title: input.recommendation_title ?? undefined,
  });

  if (inferredId) {
    const cfg = findCountryConfigStrict(inferredId);
    const iso = cfg?.countryCode || directIso || resolveCountryIsoCodeStrict(inferredId);
    return {
      countryId: inferredId,
      countryCode: iso ? iso.toUpperCase() : null,
    };
  }

  if (directIso) {
    const cfg = findCountryConfigStrict(directIso);
    return {
      countryId: cfg ? cfg.id : null,
      countryCode: directIso.toUpperCase(),
    };
  }

  return { countryId: null, countryCode: null };
}

export interface SyntheticBridgeProposalInput {
  isDevOverride?: boolean;
  sessionToken?: string | null;
  explicitSyntheticHarness?: boolean;
  serverInquiryId: string;
  matchId: string;
  responseId: string;
  partnerName: string;
  partnerCode: string;
  partnerCategory?: string;
  /** Published/approved photo URL ONLY (never draft_photo_path) */
  publishedPhotoUrl?: string | null;
  /** Published/approved introduction ONLY (never intro_draft, bio, or defaultIntro) */
  publishedIntro?: string | null;
  languages?: string[];
  message: string;
  responseType: 'accept_as_requested' | 'propose_alternative';
  proposedStartAt?: string | null;
  proposedEndAt?: string | null;
  expiresAt?: string | null;
}

/**
 * Builds a sanitized CachedProposalRecord ONLY inside an explicit, authorized DEV synthetic context.
 * - Returns null immediately in production or for ordinary DEV requests.
 * - Enforces Principle 41 / AUD-037 / AUD-038 pre-confirmation barriers:
 *   contact_phone and contact_email are ALWAYS null before mutual confirmation,
 *   and only approved published photo/intro values are passed (zero drafts, zero hardcoded fallbacks).
 */
export function buildSanitizedSyntheticBridgeProposal(
  input: SyntheticBridgeProposalInput
): CachedProposalWithLifecycleMeta | null {
  const authorized = isAuthorizedSyntheticDevContext({
    isDevOverride: input.isDevOverride,
    sessionToken: input.sessionToken,
    matchId: input.matchId,
    explicitSyntheticHarness: input.explicitSyntheticHarness,
  });
  if (!authorized) return null;

  const matchId = input.matchId.trim();
  const responseId = input.responseId.trim();
  const inquiryId = input.serverInquiryId.trim();
  if (!inquiryId || !matchId || !responseId) return null;

  const publishedIntro =
    typeof input.publishedIntro === 'string' && input.publishedIntro.trim().length > 0
      ? input.publishedIntro.trim()
      : null;
  const publishedPhotoUrl =
    typeof input.publishedPhotoUrl === 'string' && input.publishedPhotoUrl.trim().length > 0
      ? input.publishedPhotoUrl.trim()
      : null;

  return {
    schema_version: 1,
    match_id: matchId,
    response_id: responseId,
    response_type: input.responseType,
    message: input.message.trim(),
    proposed_start_at: input.proposedStartAt ?? null,
    proposed_end_at: input.proposedEndAt ?? null,
    visitor_read_at: null,
    expires_at: input.expiresAt ?? null,
    partner_name: input.partnerName.trim() || 'Verified Partner',
    partner_code: input.partnerCode.trim().toUpperCase() || 'IDM-PTR',
    partner_category: input.partnerCategory?.trim() || undefined,
    partner_photo_url: publishedPhotoUrl,
    partner_intro: publishedIntro,
    partner_languages: Array.isArray(input.languages) && input.languages.length > 0 ? input.languages : undefined,
    // Pre-confirmation privacy barrier: NEVER inject direct or hardcoded contact channels
    contact_phone: null,
    contact_email: null,
    cached_at: Date.now(),
  };
}
