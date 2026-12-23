// IDEMO PRIVATE ESCAPES — PURE DETERMINISTIC COMMERCIAL, VALIDATION & DISCLOSURE HELPERS
// Shared between Supabase Edge Functions (Deno) and automated Gate 3A verification tests (Node/tsx).
// ZERO runtime AI, ZERO external pricing engines, ZERO floating-point discount drift.

export const MIN_UNROUNDED_DISCOUNT_PERCENT = 20;
export const MAX_UNROUNDED_DISCOUNT_PERCENT = 80;
export const MAX_PRICE_MINOR = 100_000_000_000; // 100 billion minor units (overflow-safe cap)
export const MAX_HOSPITALITY_PROPERTY_PHOTOS = 4;
export const DEFAULT_HOSPITALITY_SLA_HOURS = 12;

export const PRIVATE_ESCAPE_HANDOFF_MESSAGE =
  "Introduction confirmed. Contact the property directly to complete your reservation.";

export const ALLOWED_EXPERIENCE_CATEGORIES = new Set([
  "thermal_wellness",
  "luxury_city_sanctuary",
  "mountain_retreat",
  "coastal_escape",
  "boutique_heritage",
  "spa_sanctuary",
  "day_spa_escape",
]);

export const ALLOWED_BOARD_BASES = new Set([
  "room_only",
  "breakfast",
  "half_board",
  "full_board",
  "all_inclusive",
  "day_pass",
]);

export const ALLOWED_AVAILABILITY_PATTERNS = new Set([
  "selected_dates",
  "weekdays_only",
  "weekends_only",
]);

export const ALLOWED_CURRENCIES = new Set(["EUR", "RSD", "HUF"]);

export const ALLOWED_INCLUSION_CODES = new Set([
  "unlimited_thermal_spa",
  "thermal_spa_access",
  "private_spa_session",
  "wellness_treatment",
  "breakfast_included",
  "gourmet_dinner",
  "late_checkout",
  "early_checkin",
  "room_upgrade",
  "welcome_wine",
  "private_parking",
  "airport_transfer",
  "private_beach_access",
  "ski_pass_privilege",
]);

export const ALLOWED_PROPERTY_CATEGORIES = new Set([
  "luxury_hotel",
  "boutique_hotel",
  "spa_wellness",
  "thermal_resort",
  "mountain_resort",
  "coastal_resort",
]);

export const ALLOWED_STAR_CLASSIFICATIONS = new Set([
  "5_star",
  "5_star_superior",
  "4_star_superior",
  "boutique_unrated",
]);

export const ALLOWED_HOSPITALITY_FACILITIES = new Set([
  "thermal_pool",
  "indoor_pool",
  "outdoor_pool",
  "spa_center",
  "sauna_world",
  "fine_dining",
  "wine_cellar",
  "private_beach",
  "ski_access",
  "adults_only_zone",
  "fitness_studio",
  "helipad_or_valet",
]);

export const FORBIDDEN_PUBLIC_KEYS = [
  "partner_id",
  "first_partner_id",
  "partner_name",
  "property_name",
  "property_name_snapshot",
  "regular_price_minor",
  "preferential_price_minor",
  "monetary_saving_minor",
  "currency_code",
  "mandatory_charges_summary",
  "cancellation_conditions",
  "reference_price_basis",
  "internal_hotel_ref",
  "confidential_reference",
  "property_photo_paths",
  "property_photos",
  "photo_url",
  "contact_phone",
  "contact_email",
  "reservation_phone",
  "reservation_email",
  "official_website",
  "reservation_instructions",
  "latitude",
  "longitude",
  "address",
  "locality",
  "creator_test_auth_user_id",
] as const;

export interface ExactDiscountResult {
  ok: true;
  regularPriceMinor: number;
  preferentialPriceMinor: number;
  monetarySavingMinor: number;
  discountPercentFloored: number;
}

export interface ExactDiscountError {
  ok: false;
  code:
    | "INVALID_PRICE_INPUT"
    | "PRICE_OUT_OF_BOUNDS"
    | "PREFERENTIAL_NOT_LOWER"
    | "DISCOUNT_BELOW_MINIMUM"
    | "DISCOUNT_ABOVE_MAXIMUM";
  message: string;
}

/**
 * Exact arbitrary-precision BigInt discount calculation.
 * Enforces the binding Creator amendment:
 *   - Actual UNROUNDED discount must be within [20%, 80%] inclusive.
 *   - Rejects 19.99% (< 20%) and 80.01% (> 80%) based on exact unrounded ratio.
 *   - Displayed discount percentage is ALWAYS rounded DOWN to the nearest whole integer.
 *   - Zero integer or floating-point overflow.
 */
export function computeExactPrivateEscapeDiscount(
  regularPriceMinorRaw: unknown,
  preferentialPriceMinorRaw: unknown
): ExactDiscountResult | ExactDiscountError {
  if (
    typeof regularPriceMinorRaw !== "number" ||
    typeof preferentialPriceMinorRaw !== "number" ||
    !Number.isSafeInteger(regularPriceMinorRaw) ||
    !Number.isSafeInteger(preferentialPriceMinorRaw)
  ) {
    return {
      ok: false,
      code: "INVALID_PRICE_INPUT",
      message: "Regular and preferential package prices must be valid whole minor-unit integers.",
    };
  }

  if (
    regularPriceMinorRaw <= 0 ||
    regularPriceMinorRaw > MAX_PRICE_MINOR ||
    preferentialPriceMinorRaw <= 0 ||
    preferentialPriceMinorRaw > MAX_PRICE_MINOR
  ) {
    return {
      ok: false,
      code: "PRICE_OUT_OF_BOUNDS",
      message: "Package prices must be positive and within allowed currency bounds.",
    };
  }

  if (preferentialPriceMinorRaw >= regularPriceMinorRaw) {
    return {
      ok: false,
      code: "PREFERENTIAL_NOT_LOWER",
      message: "Preferential package price must be strictly lower than the regular comparable price.",
    };
  }

  const reg = BigInt(regularPriceMinorRaw);
  const pref = BigInt(preferentialPriceMinorRaw);
  const saving = reg - pref;

  // Exact unrounded >= 20%: saving / reg >= 1/5  <=>  saving * 5 >= reg
  if (saving * 5n < reg) {
    return {
      ok: false,
      code: "DISCOUNT_BELOW_MINIMUM",
      message: "Actual unrounded saving is below the mandatory 20% minimum for Private Escapes.",
    };
  }

  // Exact unrounded <= 80%: saving / reg <= 4/5  <=>  saving * 5 <= reg * 4
  if (saving * 5n > reg * 4n) {
    return {
      ok: false,
      code: "DISCOUNT_ABOVE_MAXIMUM",
      message: "Actual unrounded saving exceeds the mandatory 80% maximum for Private Escapes.",
    };
  }

  // Exact integer floor division: FLOOR((saving * 100) / reg)
  const discountPercentFloored = Number((saving * 100n) / reg);

  return {
    ok: true,
    regularPriceMinor: regularPriceMinorRaw,
    preferentialPriceMinor: preferentialPriceMinorRaw,
    monetarySavingMinor: Number(saving),
    discountPercentFloored,
  };
}

export interface PublicPrivateEscapeCard {
  offer_id: string;
  public_code: string;
  country_code: string;
  region_code: string;
  experience_category: string;
  discount_percent: number;
  duration_nights: number;
  day_spa_access_duration_minutes: number | null;
  day_spa_access_label: string | null;
  occupancy_adults: number;
  occupancy_children: number;
  board_basis: string;
  inclusions: string[];
  stay_window_start: string;
  stay_window_end: string;
  availability_pattern: string;
  publication_end_at?: string;
}

/**
 * Strict Stage 1 Allow-List Projection.
 * Physically excludes prices, hotel identity, exact location, photos, contacts, and internal reference.
 */
export function projectPublicPrivateEscapeCard(row: Record<string, unknown>): PublicPrivateEscapeCard {
  const inclusions = Array.isArray(row.inclusions)
    ? row.inclusions.map((item) => String(item || "").trim()).filter((c) => ALLOWED_INCLUSION_CODES.has(c)).slice(0, 6)
    : [];
  const publicationEndAt =
    typeof row.publication_end_at === "string" && row.publication_end_at.trim()
      ? row.publication_end_at.trim()
      : undefined;

  return {
    offer_id: String(row.id || row.offer_id || ""),
    public_code: String(row.public_code || ""),
    country_code: String(row.country_code || "").trim().toUpperCase(),
    region_code: String(row.region_code || "").trim(),
    experience_category: String(row.experience_category || "").trim(),
    discount_percent: Number(row.discount_percent || 0),
    duration_nights: Number(row.duration_nights ?? 0),
    day_spa_access_duration_minutes:
      row.day_spa_access_duration_minutes !== null && row.day_spa_access_duration_minutes !== undefined
        ? Number(row.day_spa_access_duration_minutes)
        : null,
    day_spa_access_label:
      typeof row.day_spa_access_label === "string" && row.day_spa_access_label.trim()
        ? row.day_spa_access_label.trim()
        : null,
    occupancy_adults: Number(row.occupancy_adults ?? 2),
    occupancy_children: Number(row.occupancy_children ?? 0),
    board_basis: String(row.board_basis || "").trim(),
    inclusions,
    stay_window_start: String(row.stay_window_start || ""),
    stay_window_end: String(row.stay_window_end || ""),
    availability_pattern: String(row.availability_pattern || "selected_dates"),
    ...(publicationEndAt ? { publication_end_at: publicationEndAt } : {}),
  };
}

/**
 * Server-side visibility gate for Stage 1 public escape discovery.
 *
 * Rules:
 *  - Offers with `creator_test_auth_user_id == null` are normal commercial offers:
 *    visible ONLY when `countryEnabled === true`.
 *  - Offers with `creator_test_auth_user_id != null` are Creator-test-only offers:
 *    NEVER visible to ordinary visitors (even if `countryEnabled === true`), and visible
 *    exclusively when `verifiedSuperAdminUserId === row.creator_test_auth_user_id`.
 */
export function isPrivateEscapeOfferVisibleToCaller(params: {
  creatorTestAuthUserId: string | null | undefined;
  verifiedSuperAdminUserId: string | null | undefined;
  countryEnabled: boolean;
}): boolean {
  const testOwnerId =
    typeof params.creatorTestAuthUserId === "string" && params.creatorTestAuthUserId.trim()
      ? params.creatorTestAuthUserId.trim()
      : null;

  if (testOwnerId !== null) {
    return (
      typeof params.verifiedSuperAdminUserId === "string" &&
      params.verifiedSuperAdminUserId.trim() === testOwnerId
    );
  }

  return params.countryEnabled === true;
}

export type DerivedOfferDisplayState =
  | "draft"
  | "pending_approval"
  | "scheduled"
  | "active"
  | "expired"
  | "paused"
  | "archived";

/**
 * Zero-Cron server-side lifecycle derivation from the 5 stored statuses + publication timestamps.
 */
export function deriveOfferDisplayState(
  status: string,
  publicationStartIso: string,
  publicationEndIso: string,
  nowMs: number = Date.now()
): DerivedOfferDisplayState {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "draft") return "draft";
  if (normalized === "pending_approval") return "pending_approval";
  if (normalized === "paused") return "paused";
  if (normalized === "archived") return "archived";
  if (normalized === "published" || normalized === "approved") {
    const startMs = Date.parse(publicationStartIso);
    const endMs = Date.parse(publicationEndIso);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return "expired";
    if (nowMs < startMs) return "scheduled";
    if (nowMs >= endMs) return "expired";
    return "active";
  }
  return "archived";
}

export interface ValidatedOfferPayload {
  region_code: string;
  experience_category: string;
  duration_nights: number;
  day_spa_access_duration_minutes: number | null;
  day_spa_access_label: string | null;
  occupancy_adults: number;
  occupancy_children: number;
  board_basis: string;
  inclusions: string[];
  stay_window_start: string;
  stay_window_end: string;
  availability_pattern: string;
  currency_code: string;
  regular_price_minor: number;
  preferential_price_minor: number;
  mandatory_charges_summary: string;
  cancellation_conditions: string;
  reference_price_basis: string;
  comparable_conditions_attested: true;
  internal_hotel_ref: string;
  publication_start_at: string;
  publication_end_at: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UNSAFE_TEXT_RE = /<script|javascript:|Bearer\s|sk_live_|AIzaSy|BEGIN PRIVATE KEY/i;

function cleanSafeText(val: unknown, minLen: number, maxLen: number): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) return null;
  if (UNSAFE_TEXT_RE.test(trimmed)) return null;
  return trimmed;
}

/**
 * Validates partner offer creation/editing payloads.
 * Explicitly ignores any client-submitted discount_percent or monetary_saving_minor.
 */
export function validatePrivateEscapeOfferInput(
  raw: Record<string, unknown>
): { ok: true; payload: ValidatedOfferPayload; computedDiscountPercent: number } | { ok: false; code: string; message: string } {
  const regionCode = cleanSafeText(raw.region_code, 3, 64);
  if (!regionCode || !/^[a-z]{2}_[a-z0-9_]{1,60}$/.test(regionCode)) {
    return { ok: false, code: "INVALID_REGION_CODE", message: "Broad macro region_code is required (e.g. rs_northern_serbia)." };
  }

  const experienceCategory = String(raw.experience_category || "").trim();
  if (!ALLOWED_EXPERIENCE_CATEGORIES.has(experienceCategory)) {
    return { ok: false, code: "INVALID_EXPERIENCE_CATEGORY", message: "Unsupported experience_category." };
  }

  const durationNights = Number(raw.duration_nights);
  if (!Number.isInteger(durationNights) || durationNights < 0 || durationNights > 14) {
    return { ok: false, code: "INVALID_DURATION_NIGHTS", message: "duration_nights must be an integer between 0 (day spa) and 14." };
  }

  let daySpaMinutes: number | null = null;
  let daySpaLabel: string | null = null;
  if (durationNights === 0) {
    const mins = Number(raw.day_spa_access_duration_minutes);
    const label = cleanSafeText(raw.day_spa_access_label, 3, 80);
    if (!Number.isInteger(mins) || mins < 60 || mins > 1440 || !label) {
      return {
        ok: false,
        code: "DAY_SPA_DURATION_REQUIRED",
        message: "Day spa escapes (duration_nights = 0) require day_spa_access_duration_minutes (60–1440) and day_spa_access_label.",
      };
    }
    daySpaMinutes = mins;
    daySpaLabel = label;
  }

  const occupancyAdults = Number(raw.occupancy_adults);
  const occupancyChildren = Number(raw.occupancy_children ?? 0);
  if (!Number.isInteger(occupancyAdults) || occupancyAdults < 1 || occupancyAdults > 6) {
    return { ok: false, code: "INVALID_OCCUPANCY_ADULTS", message: "occupancy_adults must be between 1 and 6." };
  }
  if (!Number.isInteger(occupancyChildren) || occupancyChildren < 0 || occupancyChildren > 4) {
    return { ok: false, code: "INVALID_OCCUPANCY_CHILDREN", message: "occupancy_children must be between 0 and 4." };
  }

  const boardBasis = String(raw.board_basis || "").trim();
  if (!ALLOWED_BOARD_BASES.has(boardBasis)) {
    return { ok: false, code: "INVALID_BOARD_BASIS", message: "Unsupported board_basis." };
  }

  const rawInclusions = Array.isArray(raw.inclusions) ? raw.inclusions : [];
  const inclusions = Array.from(
    new Set(rawInclusions.map((item) => String(item || "").trim()).filter((c) => ALLOWED_INCLUSION_CODES.has(c)))
  ).slice(0, 6);

  const stayWindowStart = String(raw.stay_window_start || "").trim();
  const stayWindowEnd = String(raw.stay_window_end || "").trim();
  if (!ISO_DATE_RE.test(stayWindowStart) || !ISO_DATE_RE.test(stayWindowEnd) || stayWindowEnd < stayWindowStart) {
    return { ok: false, code: "INVALID_STAY_WINDOW", message: "Valid stay_window_start and stay_window_end (YYYY-MM-DD) are required." };
  }

  const availabilityPattern = String(raw.availability_pattern || "selected_dates").trim();
  if (!ALLOWED_AVAILABILITY_PATTERNS.has(availabilityPattern)) {
    return { ok: false, code: "INVALID_AVAILABILITY_PATTERN", message: "Unsupported availability_pattern." };
  }

  const currencyCode = String(raw.currency_code || "").trim().toUpperCase();
  if (!ALLOWED_CURRENCIES.has(currencyCode)) {
    return { ok: false, code: "INVALID_CURRENCY", message: "currency_code must be EUR, RSD, or HUF." };
  }

  const discountCheck = computeExactPrivateEscapeDiscount(
    Number(raw.regular_price_minor),
    Number(raw.preferential_price_minor)
  );
  if (!discountCheck.ok) {
    return { ok: false, code: discountCheck.code, message: discountCheck.message };
  }

  const mandatoryCharges = cleanSafeText(raw.mandatory_charges_summary, 3, 300);
  if (!mandatoryCharges) {
    return { ok: false, code: "INVALID_MANDATORY_CHARGES", message: "mandatory_charges_summary is required (3–300 chars)." };
  }

  const cancellationConditions = cleanSafeText(raw.cancellation_conditions, 5, 400);
  if (!cancellationConditions) {
    return { ok: false, code: "INVALID_CANCELLATION_CONDITIONS", message: "cancellation_conditions is required (5–400 chars)." };
  }

  const referencePriceBasis = cleanSafeText(raw.reference_price_basis, 10, 500);
  if (!referencePriceBasis) {
    return {
      ok: false,
      code: "REFERENCE_PRICE_BASIS_REQUIRED",
      message: "Substantiated reference_price_basis (10–500 chars) is required for Studio retrospective audit.",
    };
  }

  if (raw.comparable_conditions_attested !== true) {
    return {
      ok: false,
      code: "COMPARABLE_CONDITIONS_ATTESTATION_REQUIRED",
      message: "Partner must explicitly attest comparable package conditions and distribution-agreement responsibility.",
    };
  }

  const internalHotelRef = cleanSafeText(raw.internal_hotel_ref, 2, 64);
  if (!internalHotelRef) {
    return { ok: false, code: "INVALID_INTERNAL_REF", message: "internal_hotel_ref is required (2–64 chars)." };
  }

  const pubStartIso = String(raw.publication_start_at || "").trim();
  const pubEndIso = String(raw.publication_end_at || "").trim();
  const pubStartMs = Date.parse(pubStartIso);
  const pubEndMs = Date.parse(pubEndIso);
  if (!Number.isFinite(pubStartMs) || !Number.isFinite(pubEndMs) || pubEndMs <= pubStartMs) {
    return { ok: false, code: "INVALID_PUBLICATION_WINDOW", message: "publication_end_at must be strictly after publication_start_at." };
  }

  return {
    ok: true,
    computedDiscountPercent: discountCheck.discountPercentFloored,
    payload: {
      region_code: regionCode,
      experience_category: experienceCategory,
      duration_nights: durationNights,
      day_spa_access_duration_minutes: daySpaMinutes,
      day_spa_access_label: daySpaLabel,
      occupancy_adults: occupancyAdults,
      occupancy_children: occupancyChildren,
      board_basis: boardBasis,
      inclusions,
      stay_window_start: stayWindowStart,
      stay_window_end: stayWindowEnd,
      availability_pattern: availabilityPattern,
      currency_code: currencyCode,
      regular_price_minor: discountCheck.regularPriceMinor,
      preferential_price_minor: discountCheck.preferentialPriceMinor,
      mandatory_charges_summary: mandatoryCharges,
      cancellation_conditions: cancellationConditions,
      reference_price_basis: referencePriceBasis,
      comparable_conditions_attested: true,
      internal_hotel_ref: internalHotelRef,
      publication_start_at: new Date(pubStartMs).toISOString(),
      publication_end_at: new Date(pubEndMs).toISOString(),
    },
  };
}

/**
 * Correction 2: Builds a clean unpublished draft duplicate with new public_code,
 * cleared approval state, cleared review audit, and zero inherited publication authority.
 */
export function buildDuplicatedDraftPayload(
  sourceOffer: Record<string, unknown>,
  newPublicCode: string
): Record<string, unknown> {
  return {
    public_code: newPublicCode,
    partner_id: sourceOffer.partner_id,
    country_code: sourceOffer.country_code,
    region_code: sourceOffer.region_code,
    experience_category: sourceOffer.experience_category,
    duration_nights: sourceOffer.duration_nights,
    day_spa_access_duration_minutes: sourceOffer.day_spa_access_duration_minutes ?? null,
    day_spa_access_label: sourceOffer.day_spa_access_label ?? null,
    occupancy_adults: sourceOffer.occupancy_adults,
    occupancy_children: sourceOffer.occupancy_children,
    board_basis: sourceOffer.board_basis,
    inclusions: Array.isArray(sourceOffer.inclusions) ? [...sourceOffer.inclusions] : [],
    stay_window_start: sourceOffer.stay_window_start,
    stay_window_end: sourceOffer.stay_window_end,
    availability_pattern: sourceOffer.availability_pattern,
    currency_code: sourceOffer.currency_code,
    regular_price_minor: sourceOffer.regular_price_minor,
    preferential_price_minor: sourceOffer.preferential_price_minor,
    mandatory_charges_summary: sourceOffer.mandatory_charges_summary,
    cancellation_conditions: sourceOffer.cancellation_conditions,
    reference_price_basis: sourceOffer.reference_price_basis,
    comparable_conditions_attested: true,
    internal_hotel_ref: sourceOffer.internal_hotel_ref,
    publication_start_at: sourceOffer.publication_start_at,
    publication_end_at: sourceOffer.publication_end_at,
    // Strictly reset governance, publication & Studio moderation fields
    status: "draft",
    published_at: null,
    pricing_credibility_verified: false,
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    studio_moderation_state: "none",
    studio_moderated_by: null,
    studio_moderated_at: null,
    studio_moderation_reason: null,
    duplicated_from_offer_id: sourceOffer.id,
  };
}

/**
 * Validates Visitor Inquiry commercial constraints (dates, duration, day-spa, occupancy, weekday/weekend).
 * Mirrors public.create_private_escape_inquiry PL/pgSQL checks for unit & edge validation parity.
 */
export function validatePrivateEscapeInquiryWindow(params: {
  offer: {
    duration_nights: number;
    occupancy_adults: number;
    occupancy_children: number;
    stay_window_start: string;
    stay_window_end: string;
    availability_pattern: string;
  };
  requestedStartIso: string;
  requestedEndIso: string;
  requestedAdults: number;
  requestedChildren: number;
  todayUtcDate?: string;
}): { ok: true } | { ok: false; code: string; message: string } {
  const startMs = Date.parse(params.requestedStartIso);
  const endMs = Date.parse(params.requestedEndIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return { ok: false, code: "INVALID_DATES", message: "Valid requested_start_at and requested_end_at ISO timestamps are required." };
  }

  const startDate = new Date(startMs).toISOString().slice(0, 10);
  const endDate = new Date(endMs).toISOString().slice(0, 10);
  const today = params.todayUtcDate || new Date().toISOString().slice(0, 10);
  const minAllowedStart = params.offer.stay_window_start > today ? params.offer.stay_window_start : today;

  if (startDate < minAllowedStart) {
    return { ok: false, code: "START_BEFORE_WINDOW", message: "Requested start date is earlier than the offer stay window." };
  }

  const isoDow = (dateStr: string): number => {
    const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
    return day === 0 ? 7 : day; // 1 = Mon .. 7 = Sun
  };

  if (params.offer.duration_nights === 0) {
    if (endDate !== startDate) {
      return { ok: false, code: "DAY_SPA_MUST_BE_SAME_DAY", message: "Day spa escape inquiries must start and end on the same calendar date." };
    }
    if (startDate > params.offer.stay_window_end) {
      return { ok: false, code: "DATE_AFTER_WINDOW", message: "Requested date exceeds the offer validity window." };
    }
    const dow = isoDow(startDate);
    if (params.offer.availability_pattern === "weekdays_only" && (dow < 1 || dow > 5)) {
      return { ok: false, code: "WEEKDAYS_ONLY", message: "This day spa escape is valid on weekdays only (Monday–Friday)." };
    }
    if (params.offer.availability_pattern === "weekends_only" && dow !== 6 && dow !== 7) {
      return { ok: false, code: "WEEKENDS_ONLY", message: "This day spa escape is valid on weekends only (Saturday–Sunday)." };
    }
  } else {
    if (endDate > params.offer.stay_window_end) {
      return { ok: false, code: "END_AFTER_WINDOW", message: "Requested check-out date exceeds the offer stay window." };
    }
    const diffDays = Math.round(
      (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000
    );
    if (diffDays !== params.offer.duration_nights) {
      return {
        ok: false,
        code: "DURATION_MISMATCH",
        message: `Requested stay duration must match the offer package (${params.offer.duration_nights} nights).`,
      };
    }

    for (let i = 0; i < diffDays; i++) {
      const d = new Date(Date.parse(`${startDate}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
      const dow = isoDow(d);
      if (params.offer.availability_pattern === "weekdays_only" && (dow < 1 || dow > 5)) {
        return { ok: false, code: "WEEKDAYS_ONLY", message: "All stay nights for this offer must fall on weekdays (Monday–Friday)." };
      }
      if (params.offer.availability_pattern === "weekends_only" && dow !== 5 && dow !== 6 && dow !== 7) {
        return { ok: false, code: "WEEKENDS_ONLY", message: "All stay nights for this offer must fall on weekend nights (Friday–Sunday)." };
      }
    }
  }

  if (!Number.isInteger(params.requestedAdults) || params.requestedAdults < 1 || params.requestedAdults > params.offer.occupancy_adults) {
    return { ok: false, code: "ADULTS_EXCEED_OCCUPANCY", message: `Requested adults must be between 1 and ${params.offer.occupancy_adults}.` };
  }
  if (!Number.isInteger(params.requestedChildren) || params.requestedChildren < 0 || params.requestedChildren > params.offer.occupancy_children) {
    return { ok: false, code: "CHILDREN_EXCEED_OCCUPANCY", message: `Requested children must be between 0 and ${params.offer.occupancy_children}.` };
  }

  return { ok: true };
}

/**
 * Sanitizes Hospitality Profile draft payload submitted by a Partner.
 * Enforces max 4 private property photo paths scoped strictly to <partnerId>/hospitality/.
 */
export function sanitizeHospitalityProfileDraft(
  raw: Record<string, unknown>,
  partnerId: string
): { ok: true; draft: Record<string, unknown> } | { ok: false; code: string; message: string } {
  const propertyCategory = String(raw.property_category || "").trim();
  if (!ALLOWED_PROPERTY_CATEGORIES.has(propertyCategory)) {
    return { ok: false, code: "INVALID_PROPERTY_CATEGORY", message: "Unsupported hospitality property_category." };
  }

  const starClassification = String(raw.star_classification || "boutique_unrated").trim();
  const safeStar = ALLOWED_STAR_CLASSIFICATIONS.has(starClassification) ? starClassification : "boutique_unrated";

  const accommodationCategories = Array.isArray(raw.accommodation_categories)
    ? Array.from(
        new Set(
          raw.accommodation_categories
            .map((v) => cleanSafeText(v, 2, 60))
            .filter((v): v is string => Boolean(v))
        )
      ).slice(0, 8)
    : [];

  const facilities = Array.isArray(raw.facilities)
    ? Array.from(
        new Set(
          raw.facilities
            .map((v) => String(v || "").trim())
            .filter((v) => ALLOWED_HOSPITALITY_FACILITIES.has(v))
        )
      ).slice(0, 12)
    : [];

  const reservationEmail = raw.reservation_email ? cleanSafeText(raw.reservation_email, 5, 160) : null;
  const reservationPhone = raw.reservation_phone ? cleanSafeText(raw.reservation_phone, 5, 40) : null;

  let officialWebsite: string | null = null;
  if (raw.official_website !== undefined && raw.official_website !== null && String(raw.official_website).trim() !== "") {
    const candidate = String(raw.official_website).trim();
    if (!/^https:\/\/[^\s<>"]{4,240}$/i.test(candidate)) {
      return { ok: false, code: "INVALID_WEBSITE", message: "official_website must be a valid https:// URL." };
    }
    officialWebsite = candidate;
  }

  const reservationInstructions = raw.reservation_instructions
    ? cleanSafeText(raw.reservation_instructions, 1, 300)
    : null;

  const rawPhotoPaths = Array.isArray(raw.property_photo_paths) ? raw.property_photo_paths : [];
  if (rawPhotoPaths.length > MAX_HOSPITALITY_PROPERTY_PHOTOS) {
    return {
      ok: false,
      code: "TOO_MANY_PROPERTY_PHOTOS",
      message: `Maximum of ${MAX_HOSPITALITY_PROPERTY_PHOTOS} private property photographs is allowed.`,
    };
  }

  const normalizedPrefix = `${partnerId}/hospitality/`;
  const safePhotoPaths: string[] = [];
  for (const item of rawPhotoPaths) {
    const p = String(item || "").trim();
    if (!p || p.includes("..") || !p.startsWith(normalizedPrefix)) {
      return {
        ok: false,
        code: "INVALID_PROPERTY_PHOTO_PATH",
        message: "Property photograph paths must reside within the partner's private hospitality folder.",
      };
    }
    safePhotoPaths.push(p);
  }

  return {
    ok: true,
    draft: {
      property_category: propertyCategory,
      star_classification: safeStar,
      accommodation_categories: accommodationCategories,
      facilities,
      reservation_email: reservationEmail,
      reservation_phone: reservationPhone,
      official_website: officialWebsite,
      reservation_instructions: reservationInstructions,
      property_photo_paths: safePhotoPaths,
    },
  };
}

/**
 * Strict 4-Stage Visitor Disclosure Projector for inquiry_domain = 'private_escape'.
 * Reads exclusively from immutable inquiry_private_escape_snapshots + signed Stage 3/4 photo URLs.
 */
export function projectPrivateEscapeVisitorDisclosure(params: {
  inquiryStatus: string;
  matchStatus: string;
  snapshot: Record<string, unknown>;
  signedPropertyPhotos: string[];
}): Record<string, unknown> {
  const status = String(params.inquiryStatus || "").toLowerCase();
  const matchStatus = String(params.matchStatus || "").toLowerCase();

  const isStage4Confirmed =
    matchStatus === "selected" && (status === "confirmed" || status === "in_progress");
  const isStage3Proposal =
    !isStage4Confirmed && matchStatus === "responded" && status === "awaiting_visitor";

  if (!isStage3Proposal && !isStage4Confirmed) {
    return {
      success: true,
      inquiry_domain: "private_escape",
      disclosure_stage: "locked_pre_response",
      introduction_available: false,
      message: "Property identity and preferential price are revealed upon positive hotel response.",
    };
  }

  const snap = params.snapshot;
  const profile =
    snap.hospitality_profile_snapshot &&
    typeof snap.hospitality_profile_snapshot === "object" &&
    !Array.isArray(snap.hospitality_profile_snapshot)
      ? (snap.hospitality_profile_snapshot as Record<string, unknown>)
      : {};

  const stage3Payload: Record<string, unknown> = {
    success: true,
    inquiry_domain: "private_escape",
    disclosure_stage: isStage4Confirmed ? "stage_4_confirmed" : "stage_3_proposal",
    introduction_available: true,
    partner_name: snap.property_name_snapshot || "Verified Hospitality Property",
    introduction: snap.property_intro_snapshot || null,
    property_category: profile.property_category || null,
    star_classification: profile.star_classification || null,
    accommodation_categories: Array.isArray(profile.accommodation_categories) ? profile.accommodation_categories : [],
    facilities: Array.isArray(profile.facilities) ? profile.facilities : [],
    property_photos: params.signedPropertyPhotos.slice(0, MAX_HOSPITALITY_PROPERTY_PHOTOS),
    offer_terms: {
      offer_public_code: snap.public_code,
      country_code: snap.country_code,
      region_code: snap.region_code,
      experience_category: snap.experience_category,
      duration_nights: snap.duration_nights,
      day_spa_access_duration_minutes: snap.day_spa_access_duration_minutes ?? null,
      day_spa_access_label: snap.day_spa_access_label ?? null,
      requested_adults: snap.requested_adults,
      requested_children: snap.requested_children,
      board_basis: snap.board_basis,
      inclusions: Array.isArray(snap.inclusions) ? snap.inclusions : [],
      currency_code: snap.currency_code,
      regular_price_minor: snap.regular_price_minor,
      preferential_price_minor: snap.preferential_price_minor,
      monetary_saving_minor: snap.monetary_saving_minor,
      discount_percent: snap.discount_percent,
      mandatory_charges_summary: snap.mandatory_charges_summary,
      cancellation_conditions: snap.cancellation_conditions,
      snapshot_captured_at: snap.snapshot_captured_at,
    },
    // Stage 4 confidential handoff fields strictly null during Stage 3
    contact_phone: isStage4Confirmed ? snap.reservation_phone_snapshot || null : null,
    contact_email: isStage4Confirmed ? snap.reservation_email_snapshot || null : null,
    official_website: isStage4Confirmed ? snap.official_website_snapshot || null : null,
    reservation_instructions: isStage4Confirmed ? snap.reservation_instructions_snapshot || null : null,
    confidential_reference: isStage4Confirmed ? snap.internal_hotel_ref || null : null,
    confirmation_type: isStage4Confirmed ? "direct_property_introduction" : null,
    handoff_notice: isStage4Confirmed ? PRIVATE_ESCAPE_HANDOFF_MESSAGE : null,
  };

  return stage3Payload;
}
