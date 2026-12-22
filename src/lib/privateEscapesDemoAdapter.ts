/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES ISOLATED DEV-ONLY DEMONSTRATION ADAPTER (GATE 3B.1)
 *
 * STRICT ISOLATION GUARANTEES:
 * 1. Strictly development-only: hard-gated by `import.meta.env.DEV === true`.
 *    In production builds, Vite statically folds `import.meta.env.DEV` to `false`,
 *    making this adapter permanently inactive and unreachable.
 * 2. Explicitly opt-in via `?pe_demo=1` (persisted only in browser `sessionStorage`
 *    for the active tab; deactivated immediately via `?pe_demo=0`).
 * 3. Scoped strictly to existing partner `UNO1` (`a0000000-0000-0000-0000-000000000091`)
 *    and country `RS` (Serbia). Other countries (`ME`, `HR`, `HU`) and other partners
 *    never see demo data.
 * 4. Exclusively 100% synthetic demonstration data (fictional 4-star wellness hotel
 *    "Vila Breza Wellness Hotel (Demo)", synthetic `.example` contacts, synthetic SVG
 *    artwork). Zero real hotel identities, contacts, or live Supabase writes.
 */

import {
  type AdminPrivateEscapeOffer,
  type CreatePrivateEscapeOfferInput,
  type DerivedOfferDisplayState,
  type HospitalityProfileDraft,
  type HospitalityVerificationStatus,
  MAX_HOSPITALITY_PHOTOS,
  type PrivateEscapeOffer,
  type PublicPrivateEscapeCardPreview,
  calculatePrivateEscapeDiscountPreview,
} from './privateEscapesConfig';

import {
  type PartnerPrivateEscapeInquiryView,
  type PrivateEscapeCommercialSnapshot,
  type PrivateEscapeDisclosureStage,
  type PrivateEscapeInquiryStatus,
  STAGE_4_HANDOFF_EXACT_EN,
  type VisitorPrivateEscapeDisclosure,
  type VisitorPrivateEscapeInquiryInput,
} from './privateEscapesVisitorCopy';

export const UNO1_CANONICAL_UUID = 'a0000000-0000-0000-0000-000000000091';
export const UNO1_DEMO_PARTNER_NAME = 'UNO1 — Vila Breza Wellness Hotel (Demo)';
export const UNO1_DEMO_COUNTRY_CODE = 'RS';
export const UNO1_DEMO_PROPERTY_INTRO =
  'A quiet four-star superior wellness hotel nestled among pine hills in Western Serbia, featuring an indoor thermal pool, Finnish and bio saunas, restorative spa suites, and seasonal regional dining.';

const DEMO_SESSION_FLAG_KEY = 'idemo_pe_dev_demo_active';
export const PRIVATE_ESCAPES_DEMO_STORE_KEY = 'idemo_pe_dev_demo_store_v3';
const DEMO_STORE_STORAGE_KEY = PRIVATE_ESCAPES_DEMO_STORE_KEY;
export const PRIVATE_ESCAPES_DEMO_UPDATED_EVENT = 'idemo_pe_demo_updated';

export const DEFAULT_DEMO_CANCELLATION_CONDITIONS =
  'Free cancellation or date change up to 48 hours before arrival.';
export const DEFAULT_DEMO_MANDATORY_CHARGES =
  'Local tourist tax €1.40 per adult per night payable at reception.';

export const DEMO_SYNTHETIC_PHOTO_MAP: Readonly<Record<string, string>> = {
  'uno1-demo/hospitality/01-indoor-pool.svg': '/_review/gate3b/photos/01-indoor-pool.svg',
  'uno1-demo/hospitality/02-sauna-wellness.svg': '/_review/gate3b/photos/02-sauna-wellness.svg',
  'uno1-demo/hospitality/03-wellness-suite.svg': '/_review/gate3b/photos/03-wellness-suite.svg',
  'uno1-demo/hospitality/04-restaurant-terrace.svg': '/_review/gate3b/photos/04-restaurant-terrace.svg',
};

export interface DemoPrivateEscapeInquiryRecord {
  inquiry_id: string;
  reference_code: string;
  offer_id: string;
  offer_public_code: string;
  country_code: string;
  status: PrivateEscapeInquiryStatus;
  created_at: string;
  updated_at: string;
  response_deadline_at: string;
  hotel_responded_at: string | null;
  visitor_decided_at: string | null;
  partner_acknowledged_at: string | null;
  visitor_preferred_name: string;
  preferred_arrival_date: string;
  requested_adults: number;
  requested_children: number;
  visitor_note: string | null;
  hotel_response_note: string | null;
  snapshot: PrivateEscapeCommercialSnapshot;
}

export interface PrivateEscapesDemoStoreState {
  canPublishPrivateEscapes: boolean;
  hospitalityVerificationStatus: HospitalityVerificationStatus;
  hospitalityProfileDraft: HospitalityProfileDraft | null;
  hospitalityProfilePublished: HospitalityProfileDraft | null;
  uploadedPhotoDataUrls: Record<string, string>;
  offers: PrivateEscapeOffer[];
  inquiries: DemoPrivateEscapeInquiryRecord[];
  updatedAt: string;
}

let inMemoryFallbackStore: PrivateEscapesDemoStoreState | null = null;
let testModeOverride: boolean | null = null;

/**
 * Pure deterministic gate evaluator (exported for unit & production-isolation tests).
 */
export function evaluatePrivateEscapesDevDemoFlag(params: {
  isDev: boolean;
  search?: string;
  storedFlag?: string | null;
}): boolean {
  if (!params.isDev) return false;
  const search = String(params.search || '');
  if (search) {
    try {
      const qs = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
      const raw = qs.get('pe_demo');
      if (raw === '0' || raw === 'false') return false;
      if (raw === '1' || raw === 'true') return true;
    } catch {
      // ignore malformed query strings
    }
  }
  return params.storedFlag === '1';
}

/**
 * Internal test helper — ONLY usable in non-production Node test runs.
 */
export function __setPrivateEscapesDevDemoTestOverride(value: boolean | null): void {
  if (!(import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV && typeof window !== 'undefined') {
    return;
  }
  testModeOverride = value;
}

/**
 * Returns true ONLY when running in Vite DEV mode AND explicitly enabled via `?pe_demo=1`.
 * Always returns `false` in production builds (`import.meta.env.DEV === false`).
 */
export function isPrivateEscapesDevDemoEnabled(): boolean {
  const isDev = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
  if (!isDev) return false;
  if (testModeOverride !== null) return testModeOverride;
  if (typeof window === 'undefined') return false;

  try {
    const search = window.location?.search || '';
    const qs = new URLSearchParams(search);
    const param = qs.get('pe_demo');
    if (param === '0' || param === 'false') {
      window.sessionStorage?.removeItem(DEMO_SESSION_FLAG_KEY);
      return false;
    }
    if (param === '1' || param === 'true') {
      window.sessionStorage?.setItem(DEMO_SESSION_FLAG_KEY, '1');
      return true;
    }
    return evaluatePrivateEscapesDevDemoFlag({
      isDev,
      search,
      storedFlag: window.sessionStorage?.getItem(DEMO_SESSION_FLAG_KEY),
    });
  } catch {
    return false;
  }
}

export function isUno1PartnerIdentifier(partnerIdOrCode?: string | null): boolean {
  const norm = String(partnerIdOrCode || '').trim().toLowerCase();
  if (!norm) return false;
  return norm === 'uno1' || norm === UNO1_CANONICAL_UUID;
}

export function isUno1PrivateEscapesDemoActive(
  partnerIdOrCode?: string | null,
  countryCode?: string | null
): boolean {
  if (!isPrivateEscapesDevDemoEnabled()) return false;
  if (!isUno1PartnerIdentifier(partnerIdOrCode)) return false;
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  return cc === UNO1_DEMO_COUNTRY_CODE;
}

function addDaysIso(daysFromNow: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

export function createInitialUno1DemoHospitalityProfile(): HospitalityProfileDraft {
  return {
    enabled: true,
    property_category: 'thermal_resort',
    star_classification: '4_star_superior',
    accommodation_categories: [
      'Superior Wellness Room',
      'Thermal Balcony Junior Suite',
      'Breza Panoramic Suite',
    ],
    facilities: [
      'indoor_pool',
      'sauna_world',
      'spa_center',
      'restaurant',
      'private_parking',
    ],
    reservation_phone: '+381 21 555 0140',
    reservation_email: 'reservations@vilabreza-demo.example',
    official_website: 'https://vilabreza-demo.example',
    reservation_instructions:
      'Call or email our demo reservations desk quoting your IDEMO private reference to arrange arrival time and thermal spa appointments directly with the property.',
    property_photo_paths: Object.keys(DEMO_SYNTHETIC_PHOTO_MAP),
  };
}

export function buildPublicCardPreview(offer: PrivateEscapeOffer): PublicPrivateEscapeCardPreview {
  return {
    offer_id: offer.id,
    public_code: offer.public_code,
    country_code: offer.country_code,
    region_code: offer.region_code,
    experience_category: offer.experience_category,
    discount_percent: offer.discount_percent,
    duration_nights: offer.duration_nights,
    day_spa_access_duration_minutes: offer.day_spa_access_duration_minutes,
    day_spa_access_label: offer.day_spa_access_label,
    occupancy_adults: offer.occupancy_adults,
    occupancy_children: offer.occupancy_children,
    board_basis: offer.board_basis,
    inclusions: [...offer.inclusions],
    stay_window_start: offer.stay_window_start,
    stay_window_end: offer.stay_window_end,
    availability_pattern: offer.availability_pattern,
  };
}

export function deriveOfferDisplayState(offer: PrivateEscapeOffer): DerivedOfferDisplayState {
  if (offer.status === 'published' || offer.status === 'approved') {
    const now = Date.now();
    const start = Date.parse(offer.publication_start_at);
    const end = Date.parse(offer.publication_end_at);
    if (Number.isFinite(start) && now < start) return 'scheduled';
    if (Number.isFinite(end) && now > end) return 'expired';
    return 'live';
  }
  return offer.status;
}

export function createInitialUno1DemoOffers(): PrivateEscapeOffer[] {
  const nowIso = new Date().toISOString();
  // Overlapping future stay windows across all three simultaneously active offers
  const stayStartA = addDaysIso(14);
  const stayEndA = addDaysIso(75);
  const stayStartB = addDaysIso(10);
  const stayEndB = addDaysIso(68);
  const stayStartC = addDaysIso(7);
  const stayEndC = addDaysIso(60);

  const pubStart = `${addDaysIso(-1)}T00:00:00.000Z`;
  const pubEnd = `${addDaysIso(60)}T23:59:59.000Z`;

  // 1. Thermal Wellness Escape — 40% (Live)
  const offerA: PrivateEscapeOffer = {
    id: 'pe-demo-offer-a',
    public_code: 'ESC-RS-DEMO-01',
    partner_id: UNO1_CANONICAL_UUID,
    country_code: 'RS',
    region_code: 'rs_western_serbia',
    experience_category: 'thermal_wellness',
    duration_nights: 3,
    day_spa_access_duration_minutes: null,
    day_spa_access_label: null,
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'half_board',
    inclusions: ['unlimited_thermal_spa', 'gourmet_dinner', 'private_parking'],
    stay_window_start: stayStartA,
    stay_window_end: stayEndA,
    availability_pattern: 'weekdays_only',
    currency_code: 'EUR',
    regular_price_minor: 50000,
    preferential_price_minor: 30000,
    monetary_saving_minor: 20000,
    discount_percent: 40,
    mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
    cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
    reference_price_basis:
      'Official direct flexible rate for Thermal Balcony Junior Suite, 3 nights half board with unlimited thermal spa and sauna access for two adults.',
    comparable_conditions_attested: true,
    internal_hotel_ref: 'IDEMO-BREZA-40',
    status: 'published',
    published_at: nowIso,
    publication_start_at: pubStart,
    publication_end_at: pubEnd,
    pricing_credibility_verified: false,
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    studio_moderation_state: 'none',
    studio_moderated_by: null,
    studio_moderated_at: null,
    studio_moderation_reason: null,
    duplicated_from_offer_id: null,
    created_at: nowIso,
    updated_at: nowIso,
    private_label: 'Thermal Wellness Escape',
  };

  // 2. Romantic Spa Retreat — 25% (Live, directly published by verified hospitality partner)
  const offerB: PrivateEscapeOffer = {
    id: 'pe-demo-offer-b',
    public_code: 'ESC-RS-DEMO-02',
    partner_id: UNO1_CANONICAL_UUID,
    country_code: 'RS',
    region_code: 'rs_western_serbia',
    experience_category: 'spa_sanctuary',
    duration_nights: 2,
    day_spa_access_duration_minutes: null,
    day_spa_access_label: null,
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'breakfast',
    inclusions: ['private_spa_session', 'welcome_wine', 'late_checkout'],
    stay_window_start: stayStartB,
    stay_window_end: stayEndB,
    availability_pattern: 'weekends_only',
    currency_code: 'EUR',
    regular_price_minor: 40000,
    preferential_price_minor: 30000,
    monetary_saving_minor: 10000,
    discount_percent: 25,
    mandatory_charges_summary: DEFAULT_DEMO_MANDATORY_CHARGES,
    cancellation_conditions: DEFAULT_DEMO_CANCELLATION_CONDITIONS,
    reference_price_basis:
      'Official direct flexible rate for Breza Panoramic Suite, 2 weekend nights with artisan breakfast, private couples spa session, welcome wine, and late check-out.',
    comparable_conditions_attested: true,
    internal_hotel_ref: 'IDEMO-BREZA-25',
    status: 'published',
    published_at: nowIso,
    publication_start_at: pubStart,
    publication_end_at: pubEnd,
    pricing_credibility_verified: false,
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    studio_moderation_state: 'none',
    studio_moderated_by: null,
    studio_moderated_at: null,
    studio_moderation_reason: null,
    duplicated_from_offer_id: null,
    created_at: nowIso,
    updated_at: nowIso,
    private_label: 'Romantic Spa Retreat',
  };

  // 3. Private Wellness Day — 30% (Live, directly published by verified hospitality partner)
  const offerC: PrivateEscapeOffer = {
    id: 'pe-demo-offer-c',
    public_code: 'ESC-RS-DEMO-03',
    partner_id: UNO1_CANONICAL_UUID,
    country_code: 'RS',
    region_code: 'rs_western_serbia',
    experience_category: 'day_spa_escape',
    duration_nights: 0,
    day_spa_access_duration_minutes: 360,
    day_spa_access_label: 'Full-day thermal & spa pass',
    occupancy_adults: 2,
    occupancy_children: 0,
    board_basis: 'day_pass',
    inclusions: ['thermal_spa_access', 'wellness_treatment', 'wellness_lunch'],
    stay_window_start: stayStartC,
    stay_window_end: stayEndC,
    availability_pattern: 'selected_dates',
    currency_code: 'EUR',
    regular_price_minor: 20000,
    preferential_price_minor: 14000,
    monetary_saving_minor: 6000,
    discount_percent: 30,
    mandatory_charges_summary: 'No overnight tourist tax. All spa robes, towels, and wellness lunch included.',
    cancellation_conditions: 'Free cancellation or rescheduling up to 24 hours before arrival.',
    reference_price_basis:
      'Official spa desk direct rate for Full-Day Thermal Sanctuary Pass for two adults with signature treatment and two-course wellness lunch.',
    comparable_conditions_attested: true,
    internal_hotel_ref: 'IDEMO-BREZA-DAY30',
    status: 'published',
    published_at: nowIso,
    publication_start_at: pubStart,
    publication_end_at: pubEnd,
    pricing_credibility_verified: false,
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    studio_moderation_state: 'none',
    studio_moderated_by: null,
    studio_moderated_at: null,
    studio_moderation_reason: null,
    duplicated_from_offer_id: null,
    created_at: nowIso,
    updated_at: nowIso,
    private_label: 'Private Wellness Day',
  };

  return [offerA, offerB, offerC].map((o) => ({
    ...o,
    derived_display_state: deriveOfferDisplayState(o),
    public_card_preview: buildPublicCardPreview(o),
  }));
}

function createInitialStoreState(): PrivateEscapesDemoStoreState {
  const initialProfile = createInitialUno1DemoHospitalityProfile();
  return {
    canPublishPrivateEscapes: true,
    hospitalityVerificationStatus: 'verified',
    hospitalityProfileDraft: { ...initialProfile },
    hospitalityProfilePublished: { ...initialProfile },
    uploadedPhotoDataUrls: {},
    offers: createInitialUno1DemoOffers(),
    inquiries: [],
    updatedAt: new Date().toISOString(),
  };
}

function notifyDemoStoreUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT));
    window.dispatchEvent(new Event('idemo_partner_badge_change'));
  }
}

function readStore(): PrivateEscapesDemoStoreState {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(DEMO_STORE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PrivateEscapesDemoStoreState;
        if (parsed && Array.isArray(parsed.offers)) {
          return {
            ...parsed,
            inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
            offers: parsed.offers.map((o) => ({
              ...o,
              derived_display_state: deriveOfferDisplayState(o),
              public_card_preview: buildPublicCardPreview(o),
            })),
          };
        }
      }
    } catch {
      // fall through to fresh initial seed
    }
    const fresh = createInitialStoreState();
    try {
      window.localStorage.setItem(DEMO_STORE_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore storage quota errors
    }
    return fresh;
  }

  if (!inMemoryFallbackStore) {
    inMemoryFallbackStore = createInitialStoreState();
  }
  return inMemoryFallbackStore;
}

function writeStore(next: PrivateEscapesDemoStoreState): void {
  const stamped: PrivateEscapesDemoStoreState = {
    ...next,
    inquiries: Array.isArray(next.inquiries) ? next.inquiries : [],
    offers: next.offers.map((o) => ({
      ...o,
      derived_display_state: deriveOfferDisplayState(o),
      public_card_preview: buildPublicCardPreview(o),
    })),
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(DEMO_STORE_STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // ignore storage quota errors
    }
  } else {
    inMemoryFallbackStore = stamped;
  }
  notifyDemoStoreUpdated();
}

export function resetPrivateEscapesDemoStore(): PrivateEscapesDemoStoreState {
  const fresh = createInitialStoreState();
  writeStore(fresh);
  return fresh;
}

export function resolveDemoHospitalityPhotoPreviewUrl(photoPath: string): string | null {
  if (!isPrivateEscapesDevDemoEnabled()) return null;
  if (DEMO_SYNTHETIC_PHOTO_MAP[photoPath]) {
    return DEMO_SYNTHETIC_PHOTO_MAP[photoPath];
  }
  const store = readStore();
  return store.uploadedPhotoDataUrls[photoPath] || null;
}

export function getDemoHospitalityState(): {
  canPublishPrivateEscapes: boolean;
  hospitalityVerificationStatus: HospitalityVerificationStatus;
  hospitalityProfileDraft: HospitalityProfileDraft | null;
  hospitalityProfilePublished: HospitalityProfileDraft | null;
} {
  const store = readStore();
  return {
    canPublishPrivateEscapes: store.canPublishPrivateEscapes,
    hospitalityVerificationStatus: store.hospitalityVerificationStatus,
    hospitalityProfileDraft: store.hospitalityProfileDraft,
    hospitalityProfilePublished: store.hospitalityProfilePublished,
  };
}

export function saveDemoHospitalityDraft(draft: HospitalityProfileDraft | null): {
  success: boolean;
  hospitalityVerificationStatus: HospitalityVerificationStatus;
} {
  const store = readStore();
  const nextStatus: HospitalityVerificationStatus =
    draft?.enabled
      ? store.hospitalityVerificationStatus === 'not_applicable'
        ? 'pending_review'
        : store.hospitalityVerificationStatus
      : 'not_applicable';

  writeStore({
    ...store,
    hospitalityProfileDraft: draft ? { ...draft } : null,
    hospitalityVerificationStatus: nextStatus,
  });

  return {
    success: true,
    hospitalityVerificationStatus: nextStatus,
  };
}

export function verifyDemoHospitalityProfile(
  status: HospitalityVerificationStatus
): { success: boolean; status: HospitalityVerificationStatus } {
  const store = readStore();
  const nextPublished =
    status === 'verified' && store.hospitalityProfileDraft?.enabled
      ? { ...store.hospitalityProfileDraft }
      : store.hospitalityProfilePublished;

  writeStore({
    ...store,
    hospitalityVerificationStatus: status,
    hospitalityProfilePublished: nextPublished,
  });
  return { success: true, status };
}

export async function uploadDemoHospitalityPhoto(file: File): Promise<{
  success: boolean;
  photoPath?: string;
  previewUrl?: string | null;
  error?: string;
}> {
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowedTypes.has(file.type)) {
    return { success: false, error: 'Only JPEG, PNG, or WebP property photographs are supported.' };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { success: false, error: 'Photograph must be 5 MB or smaller.' };
  }
  const store = readStore();
  const existingCount = store.hospitalityProfileDraft?.property_photo_paths?.length || 0;
  if (existingCount >= MAX_HOSPITALITY_PHOTOS) {
    return { success: false, error: `Maximum ${MAX_HOSPITALITY_PHOTOS} private property photographs allowed.` };
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const photoPath = `uno1-demo/hospitality/demo-upload-${Date.now()}.${ext}`;

  let previewUrl: string | null = null;
  if (typeof FileReader !== 'undefined') {
    previewUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  if (previewUrl) {
    writeStore({
      ...store,
      uploadedPhotoDataUrls: {
        ...store.uploadedPhotoDataUrls,
        [photoPath]: previewUrl,
      },
    });
  }

  return {
    success: true,
    photoPath,
    previewUrl,
  };
}

export function getDemoPartnerPrivateEscapes(countryCode: string): {
  success: boolean;
  canPublishPrivateEscapes: boolean;
  countryPrivateEscapesEnabled: boolean;
  hospitalityVerificationStatus: HospitalityVerificationStatus;
  hasPublishedHospitalityProfile: boolean;
  passportApproved: boolean;
  offers: PrivateEscapeOffer[];
} {
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  if (cc !== UNO1_DEMO_COUNTRY_CODE) {
    return {
      success: true,
      canPublishPrivateEscapes: false,
      countryPrivateEscapesEnabled: false,
      hospitalityVerificationStatus: 'not_applicable',
      hasPublishedHospitalityProfile: false,
      passportApproved: false,
      offers: [],
    };
  }
  const store = readStore();
  return {
    success: true,
    canPublishPrivateEscapes: store.canPublishPrivateEscapes,
    countryPrivateEscapesEnabled: true,
    hospitalityVerificationStatus: store.hospitalityVerificationStatus,
    hasPublishedHospitalityProfile: Boolean(store.hospitalityProfilePublished?.enabled),
    passportApproved: true,
    offers: store.offers,
  };
}

export function saveDemoPartnerPrivateEscapeOffer(
  input: CreatePrivateEscapeOfferInput
): { success: boolean; offer?: PrivateEscapeOffer; error?: string } {
  const store = readStore();
  if (!store.canPublishPrivateEscapes) {
    return { success: false, error: 'Private Escapes publishing permission is currently revoked for UNO1.' };
  }
  if (store.hospitalityVerificationStatus !== 'verified' || !store.hospitalityProfilePublished?.enabled) {
    return {
      success: false,
      error: 'Hospitality Passport must be verified and active before creating or publishing Private Escapes.',
    };
  }

  const mandatoryCharges = String(input.mandatory_charges_summary || '').trim();
  const cancellationConds = String(input.cancellation_conditions || '').trim();
  const refPriceBasis = String(input.reference_price_basis || '').trim();
  const internalRef = String(input.internal_hotel_ref || '').trim();
  if (mandatoryCharges.length < 3) {
    return { success: false, error: 'Mandatory taxes and charges summary is required.' };
  }
  if (cancellationConds.length < 5) {
    return { success: false, error: 'Cancellation and date-change conditions are required.' };
  }
  if (refPriceBasis.length < 10) {
    return { success: false, error: 'Reference price basis declaration must be at least 10 characters.' };
  }
  if (internalRef.length < 2) {
    return { success: false, error: 'Internal hotel reference code is required.' };
  }
  if (!input.comparable_conditions_attested) {
    return { success: false, error: 'Comparable conditions pricing attestation must be confirmed.' };
  }
  if (!input.stay_window_start || !input.stay_window_end || input.stay_window_start > input.stay_window_end) {
    return { success: false, error: 'Valid stay window start and end dates are required.' };
  }
  const pubStartMs = Date.parse(input.publication_start_at);
  const pubEndMs = Date.parse(input.publication_end_at);
  if (!Number.isFinite(pubStartMs) || !Number.isFinite(pubEndMs) || pubEndMs <= pubStartMs) {
    return { success: false, error: 'Valid publication start and end timestamps are required.' };
  }

  const publishNow = Boolean(input.publish_immediately);
  if (publishNow && pubEndMs <= Date.now()) {
    return { success: false, error: 'Publication end time must be in the future to publish this offer.' };
  }

  const calc = calculatePrivateEscapeDiscountPreview(
    input.regular_price_minor,
    input.preferential_price_minor
  );
  if (!calc.valid || calc.discountPercentFloored === null) {
    if (calc.code === 'DISCOUNT_BELOW_MINIMUM') {
      return { success: false, error: 'Actual unrounded saving is below the 20% minimum.' };
    }
    if (calc.code === 'DISCOUNT_ABOVE_MAXIMUM') {
      return { success: false, error: 'Actual unrounded saving exceeds the 80% maximum.' };
    }
    if (calc.code === 'PREFERENTIAL_NOT_LOWER') {
      return { success: false, error: 'Preferential price must be strictly lower than the regular price.' };
    }
    return { success: false, error: 'Regular and preferential prices are invalid.' };
  }

  const nowIso = new Date().toISOString();
  const existingIdx = input.offer_id
    ? store.offers.findIndex((o) => o.id === input.offer_id)
    : -1;

  if (existingIdx >= 0) {
    const prev = store.offers[existingIdx];
    const modState = prev.studio_moderation_state ?? 'none';
    if (modState === 'suspended_by_studio' || modState === 'withdrawn_by_studio') {
      return {
        success: false,
        error:
          modState === 'suspended_by_studio'
            ? 'This offer has been suspended by IDEMO Studio and cannot be edited or republished until Studio lifts the suspension.'
            : 'This offer has been permanently withdrawn by IDEMO Studio and cannot be modified.',
      };
    }
    if (prev.status === 'archived') {
      return { success: false, error: 'Withdrawn offers cannot be edited. Duplicate as a new offer instead.' };
    }

    const updated: PrivateEscapeOffer = {
      ...prev,
      region_code: input.region_code,
      experience_category: input.experience_category,
      duration_nights: input.duration_nights,
      day_spa_access_duration_minutes: input.duration_nights === 0 ? input.day_spa_access_duration_minutes ?? 360 : null,
      day_spa_access_label: input.duration_nights === 0 ? input.day_spa_access_label ?? null : null,
      occupancy_adults: input.occupancy_adults,
      occupancy_children: input.occupancy_children,
      board_basis: input.board_basis,
      inclusions: [...input.inclusions],
      stay_window_start: input.stay_window_start,
      stay_window_end: input.stay_window_end,
      availability_pattern: input.availability_pattern,
      currency_code: input.currency_code,
      regular_price_minor: input.regular_price_minor,
      preferential_price_minor: input.preferential_price_minor,
      monetary_saving_minor: calc.monetarySavingMinor,
      discount_percent: calc.discountPercentFloored,
      mandatory_charges_summary: mandatoryCharges,
      cancellation_conditions: cancellationConds,
      reference_price_basis: refPriceBasis,
      comparable_conditions_attested: true,
      internal_hotel_ref: internalRef,
      publication_start_at: input.publication_start_at,
      publication_end_at: input.publication_end_at,
      // Direct publication or draft save — NEVER fabricates Studio review records
      status: publishNow ? 'published' : 'draft',
      published_at: publishNow ? prev.published_at || nowIso : prev.published_at ?? null,
      pricing_credibility_verified: false,
      reviewed_by: null,
      reviewed_at: null,
      studio_moderation_state: 'none',
      updated_at: nowIso,
    };
    const nextOffers = [...store.offers];
    nextOffers[existingIdx] = updated;
    writeStore({ ...store, offers: nextOffers });
    return {
      success: true,
      offer: {
        ...updated,
        derived_display_state: deriveOfferDisplayState(updated),
        public_card_preview: buildPublicCardPreview(updated),
      },
    };
  }

  const nextNumber = store.offers.length + 1;
  const created: PrivateEscapeOffer = {
    id: `pe-demo-offer-${Date.now()}`,
    public_code: `ESC-RS-DEMO-${String(nextNumber).padStart(2, '0')}`,
    partner_id: UNO1_CANONICAL_UUID,
    country_code: UNO1_DEMO_COUNTRY_CODE,
    region_code: input.region_code,
    experience_category: input.experience_category,
    duration_nights: input.duration_nights,
    day_spa_access_duration_minutes: input.duration_nights === 0 ? input.day_spa_access_duration_minutes ?? 360 : null,
    day_spa_access_label: input.duration_nights === 0 ? input.day_spa_access_label ?? null : null,
    occupancy_adults: input.occupancy_adults,
    occupancy_children: input.occupancy_children,
    board_basis: input.board_basis,
    inclusions: [...input.inclusions],
    stay_window_start: input.stay_window_start,
    stay_window_end: input.stay_window_end,
    availability_pattern: input.availability_pattern,
    currency_code: input.currency_code,
    regular_price_minor: input.regular_price_minor,
    preferential_price_minor: input.preferential_price_minor,
    monetary_saving_minor: calc.monetarySavingMinor,
    discount_percent: calc.discountPercentFloored,
    mandatory_charges_summary: mandatoryCharges,
    cancellation_conditions: cancellationConds,
    reference_price_basis: refPriceBasis,
    comparable_conditions_attested: true,
    internal_hotel_ref: internalRef,
    status: publishNow ? 'published' : 'draft',
    published_at: publishNow ? nowIso : null,
    publication_start_at: input.publication_start_at,
    publication_end_at: input.publication_end_at,
    pricing_credibility_verified: false,
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    studio_moderation_state: 'none',
    studio_moderated_by: null,
    studio_moderated_at: null,
    studio_moderation_reason: null,
    duplicated_from_offer_id: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  writeStore({ ...store, offers: [created, ...store.offers] });
  return {
    success: true,
    offer: {
      ...created,
      derived_display_state: deriveOfferDisplayState(created),
      public_card_preview: buildPublicCardPreview(created),
    },
  };
}

export function performDemoPartnerPrivateEscapeAction(
  offerId: string,
  action: 'publish' | 'submit_for_review' | 'pause' | 'resume' | 'archive' | 'duplicate'
): { success: boolean; offer?: PrivateEscapeOffer; error?: string } {
  const store = readStore();
  const idx = store.offers.findIndex((o) => o.id === offerId);
  if (idx < 0) {
    return { success: false, error: 'Offer not found in demo store.' };
  }
  const current = store.offers[idx];
  const modState = current.studio_moderation_state ?? 'none';
  const nowIso = new Date().toISOString();

  if (action === 'duplicate') {
    const nextNumber = store.offers.length + 1;
    const duplicated: PrivateEscapeOffer = {
      ...current,
      id: `pe-demo-dup-${Date.now()}`,
      public_code: `ESC-RS-DEMO-${String(nextNumber).padStart(2, '0')}`,
      status: 'draft',
      published_at: null,
      pricing_credibility_verified: false,
      reviewed_by: null,
      reviewed_at: null,
      review_notes: null,
      studio_moderation_state: 'none',
      studio_moderated_by: null,
      studio_moderated_at: null,
      studio_moderation_reason: null,
      duplicated_from_offer_id: current.id,
      private_label: current.private_label ? `${current.private_label} (Copy)` : null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    writeStore({ ...store, offers: [duplicated, ...store.offers] });
    return {
      success: true,
      offer: {
        ...duplicated,
        derived_display_state: deriveOfferDisplayState(duplicated),
        public_card_preview: buildPublicCardPreview(duplicated),
      },
    };
  }

  if (action === 'submit_for_review') {
    return {
      success: false,
      error: 'Direct publication is enabled for verified hospitality partners. Use Publish Offer instead.',
    };
  }

  let nextStatus = current.status;
  let nextPublishedAt = current.published_at ?? null;

  if (action === 'publish') {
    if (!store.canPublishPrivateEscapes || store.hospitalityVerificationStatus !== 'verified' || !store.hospitalityProfilePublished?.enabled) {
      return { success: false, error: 'Active Private Escapes authorisation and verified Hospitality Passport are required to publish.' };
    }
    if (modState === 'suspended_by_studio' || modState === 'withdrawn_by_studio') {
      return {
        success: false,
        error: 'This offer is locked by IDEMO Studio moderation and cannot be published by the partner.',
      };
    }
    if (current.status !== 'draft' && current.status !== 'pending_approval') {
      return { success: false, error: 'Only draft offers can be published directly.' };
    }
    if (!current.comparable_conditions_attested) {
      return { success: false, error: 'Comparable conditions pricing declaration must be attested before publishing.' };
    }
    if (Date.parse(current.publication_end_at) <= Date.now()) {
      return { success: false, error: 'Publication end time has passed. Extend dates before publishing.' };
    }
    nextStatus = 'published';
    nextPublishedAt = current.published_at || nowIso;
  } else if (action === 'pause') {
    if (modState === 'suspended_by_studio' || modState === 'withdrawn_by_studio') {
      return { success: false, error: 'This offer is already moderated by IDEMO Studio.' };
    }
    if (current.status !== 'published' && current.status !== 'approved') {
      return { success: false, error: 'Only live or scheduled published offers can be paused.' };
    }
    nextStatus = 'paused';
  } else if (action === 'resume') {
    if (modState === 'suspended_by_studio' || modState === 'withdrawn_by_studio') {
      return {
        success: false,
        error: 'This offer was suspended or withdrawn by IDEMO Studio and cannot be resumed by the partner.',
      };
    }
    if (!store.canPublishPrivateEscapes || store.hospitalityVerificationStatus !== 'verified' || !store.hospitalityProfilePublished?.enabled) {
      return { success: false, error: 'Active Private Escapes authorisation and verified Hospitality Passport are required to resume.' };
    }
    if (current.status !== 'paused') {
      return { success: false, error: 'Only paused offers can be resumed.' };
    }
    if (Date.parse(current.publication_end_at) <= Date.now()) {
      return { success: false, error: 'Publication end time has passed. Edit dates before republishing.' };
    }
    nextStatus = 'published';
    nextPublishedAt = current.published_at || nowIso;
  } else if (action === 'archive') {
    if (modState === 'withdrawn_by_studio') {
      return { success: false, error: 'Offer was already withdrawn by IDEMO Studio.' };
    }
    nextStatus = 'archived';
  }

  const updated: PrivateEscapeOffer = {
    ...current,
    status: nextStatus,
    published_at: nextPublishedAt,
    updated_at: nowIso,
  };
  const nextOffers = [...store.offers];
  nextOffers[idx] = updated;
  writeStore({ ...store, offers: nextOffers });
  return {
    success: true,
    offer: {
      ...updated,
      derived_display_state: deriveOfferDisplayState(updated),
      public_card_preview: buildPublicCardPreview(updated),
    },
  };
}

export function getDemoAdminPrivateEscapes(countryCode: string): {
  success: boolean;
  offers: AdminPrivateEscapeOffer[];
} {
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  if (cc !== UNO1_DEMO_COUNTRY_CODE) {
    return { success: true, offers: [] };
  }
  const store = readStore();
  const offers: AdminPrivateEscapeOffer[] = store.offers.map((o) => ({
    ...o,
    derived_display_state: deriveOfferDisplayState(o),
    stage_1_public_preview: buildPublicCardPreview(o),
    partners: {
      id: UNO1_CANONICAL_UUID,
      name: UNO1_DEMO_PARTNER_NAME,
      public_code: 'UNO1',
      status: 'active',
      can_publish_private_escapes: store.canPublishPrivateEscapes,
      country_code: UNO1_DEMO_COUNTRY_CODE,
    },
  }));
  return { success: true, offers };
}

export function reviewDemoAdminPrivateEscapeOffer(params: {
  offerId: string;
  decision: 'audit_verify' | 'approve' | 'request_changes' | 'pause' | 'suspend' | 'lift_suspension' | 'archive' | 'withdraw';
  pricingCredibilityVerified?: boolean;
  anonymityVerified?: boolean;
  reviewNotes?: string;
}): { success: boolean; offer?: AdminPrivateEscapeOffer; error?: string } {
  const store = readStore();
  const idx = store.offers.findIndex((o) => o.id === params.offerId);
  if (idx < 0) {
    return { success: false, error: 'Demo offer not found.' };
  }
  const current = store.offers[idx];
  const nowIso = new Date().toISOString();
  const cleanNotes = params.reviewNotes?.trim() || null;

  let nextStatus = current.status;
  let nextPublishedAt = current.published_at ?? null;
  let nextPricingVerified = current.pricing_credibility_verified;
  let nextModState = current.studio_moderation_state ?? 'none';
  let nextModBy = current.studio_moderated_by ?? null;
  let nextModAt = current.studio_moderated_at ?? null;
  let nextModReason = current.studio_moderation_reason ?? null;

  if (params.decision === 'audit_verify' || params.decision === 'approve') {
    if (!params.pricingCredibilityVerified || !params.anonymityVerified) {
      return {
        success: false,
        error: 'Both pricing credibility and anonymous card checks must be confirmed for Studio audit verification.',
      };
    }
    nextStatus =
      current.status === 'pending_approval' || current.status === 'draft'
        ? 'published'
        : current.status;
    nextPublishedAt = nextPublishedAt || (nextStatus === 'published' ? nowIso : null);
    nextPricingVerified = true;
    if (nextModState === 'suspended_by_studio') {
      nextModState = 'none';
      nextModBy = 'studio-demo-curator';
      nextModAt = nowIso;
      nextModReason = cleanNotes;
    }
  } else if (params.decision === 'request_changes') {
    if (!cleanNotes || cleanNotes.length < 4) {
      return {
        success: false,
        error: 'Editorial review note is required when returning an offer for correction.',
      };
    }
    nextStatus = 'draft';
    nextPricingVerified = false;
    nextModState = 'none';
  } else if (params.decision === 'suspend' || params.decision === 'pause') {
    if (params.decision === 'suspend' && (!cleanNotes || cleanNotes.length < 4)) {
      return {
        success: false,
        error: 'A moderation reason (at least 4 characters) is required to suspend an offer.',
      };
    }
    nextStatus = 'paused';
    nextModState = 'suspended_by_studio';
    nextModBy = 'studio-demo-curator';
    nextModAt = nowIso;
    nextModReason = cleanNotes || 'Suspended by Studio oversight';
  } else if (params.decision === 'lift_suspension') {
    if ((current.studio_moderation_state ?? 'none') !== 'suspended_by_studio') {
      return {
        success: false,
        error: 'Only Studio-suspended offers can have their suspension lifted.',
      };
    }
    nextStatus = 'paused';
    nextModState = 'none';
    nextModBy = 'studio-demo-curator';
    nextModAt = nowIso;
    nextModReason = cleanNotes;
  } else if (params.decision === 'withdraw' || params.decision === 'archive') {
    nextStatus = 'archived';
    nextModState = 'withdrawn_by_studio';
    nextModBy = 'studio-demo-curator';
    nextModAt = nowIso;
    nextModReason = cleanNotes || 'Withdrawn by Studio oversight';
  }

  const updated: PrivateEscapeOffer = {
    ...current,
    status: nextStatus,
    published_at: nextPublishedAt,
    pricing_credibility_verified: nextPricingVerified,
    reviewed_by: 'studio-demo-curator',
    reviewed_at: nowIso,
    review_notes:
      cleanNotes ||
      (params.decision === 'audit_verify' || params.decision === 'approve' ? null : current.review_notes),
    studio_moderation_state: nextModState,
    studio_moderated_by: nextModBy,
    studio_moderated_at: nextModAt,
    studio_moderation_reason: nextModReason,
    updated_at: nowIso,
  };

  const nextOffers = [...store.offers];
  nextOffers[idx] = updated;
  writeStore({ ...store, offers: nextOffers });

  return {
    success: true,
    offer: {
      ...updated,
      derived_display_state: deriveOfferDisplayState(updated),
      stage_1_public_preview: buildPublicCardPreview(updated),
      partners: {
        id: UNO1_CANONICAL_UUID,
        name: UNO1_DEMO_PARTNER_NAME,
        public_code: 'UNO1',
        status: 'active',
        can_publish_private_escapes: store.canPublishPrivateEscapes,
        country_code: UNO1_DEMO_COUNTRY_CODE,
      },
    },
  };
}

export function toggleDemoPartnerPrivateEscapesPermission(
  partnerId: string,
  allowed: boolean
): { success: boolean; canPublishPrivateEscapes: boolean } {
  const store = readStore();
  if (!isUno1PartnerIdentifier(partnerId)) {
    return { success: false, canPublishPrivateEscapes: false };
  }
  writeStore({
    ...store,
    canPublishPrivateEscapes: Boolean(allowed),
  });
  return { success: true, canPublishPrivateEscapes: Boolean(allowed) };
}

// ============================================================================
// GATE 3C — CONNECTED VISITOR DISCOVERY & 4-STAGE HANDSHAKE (ISOLATED DEV DEMO)
// Connected directly to the exact same UNO1 demo store (`idemo_pe_dev_demo_store_v1`).
// ============================================================================

/**
 * Returns ONLY live, directly published (or legacy approved), non-moderated anonymous Stage 1
 * offer cards for Serbia (RS) when UNO1 is eligible and hospitality-verified.
 * Returns [] immediately for any other country or when no live offers remain.
 */
export function getDemoPublicPrivateEscapes(countryCode: string): PublicPrivateEscapeCardPreview[] {
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  if (cc !== UNO1_DEMO_COUNTRY_CODE) return [];
  const store = readStore();
  if (
    !store.canPublishPrivateEscapes ||
    store.hospitalityVerificationStatus !== 'verified' ||
    !store.hospitalityProfilePublished?.enabled
  ) {
    return [];
  }
  return store.offers
    .filter(
      (o) =>
        o.country_code === UNO1_DEMO_COUNTRY_CODE &&
        (o.status === 'published' || o.status === 'approved') &&
        (o.studio_moderation_state ?? 'none') === 'none' &&
        deriveOfferDisplayState(o) === 'live'
    )
    .sort((a, b) => b.discount_percent - a.discount_percent || a.stay_window_start.localeCompare(b.stay_window_start))
    .map((o) => buildPublicCardPreview(o));
}

function projectDemoInquiryForVisitor(
  rec: DemoPrivateEscapeInquiryRecord,
  store: PrivateEscapesDemoStoreState
): VisitorPrivateEscapeDisclosure {
  const snap = rec.snapshot;
  const profile = snap.hospitality_profile_snapshot;

  let disclosureStage: PrivateEscapeDisclosureStage = 'locked_pre_response';
  if (rec.status === 'hotel_responded') disclosureStage = 'stage_3_proposal';
  else if (rec.status === 'visitor_confirmed') disclosureStage = 'stage_4_confirmed';
  else if (rec.status === 'hotel_declined') disclosureStage = 'hotel_declined';
  else if (rec.status === 'visitor_declined') disclosureStage = 'visitor_declined';

  const revealStage3 = disclosureStage === 'stage_3_proposal' || disclosureStage === 'stage_4_confirmed';
  const revealStage4 = disclosureStage === 'stage_4_confirmed';

  const resolvedPhotos = revealStage3
    ? (profile.property_photo_paths || [])
        .slice(0, MAX_HOSPITALITY_PHOTOS)
        .map((p) => store.uploadedPhotoDataUrls[p] || DEMO_SYNTHETIC_PHOTO_MAP[p] || p)
        .filter((u): u is string => Boolean(u))
    : [];

  return {
    inquiry_id: rec.inquiry_id,
    reference_code: rec.reference_code,
    offer_id: rec.offer_id,
    offer_public_code: rec.offer_public_code,
    country_code: rec.country_code,
    status: rec.status,
    disclosure_stage: disclosureStage,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
    response_deadline_at: rec.response_deadline_at,
    hotel_responded_at: rec.hotel_responded_at,
    visitor_decided_at: rec.visitor_decided_at,

    visitor_preferred_name: rec.visitor_preferred_name,
    preferred_arrival_date: rec.preferred_arrival_date,
    requested_adults: rec.requested_adults,
    requested_children: rec.requested_children,
    visitor_note: rec.visitor_note,

    region_code: snap.region_code,
    experience_category: snap.experience_category,
    duration_nights: snap.duration_nights,
    day_spa_access_duration_minutes: snap.day_spa_access_duration_minutes,
    day_spa_access_label: snap.day_spa_access_label,
    board_basis: snap.board_basis,
    inclusions: [...snap.inclusions],
    stay_window_start: snap.stay_window_start,
    stay_window_end: snap.stay_window_end,
    availability_pattern: snap.availability_pattern,
    discount_percent: snap.discount_percent,

    // Stage 3 revealed fields (strictly null/empty during Stage 2 & declined states)
    partner_name: revealStage3 ? snap.property_name_snapshot : null,
    introduction: revealStage3 ? snap.property_intro_snapshot : null,
    property_category: revealStage3 ? profile.property_category : null,
    star_classification: revealStage3 ? profile.star_classification || null : null,
    accommodation_categories: revealStage3 ? [...(profile.accommodation_categories || [])] : [],
    facilities: revealStage3 ? [...(profile.facilities || [])] : [],
    property_photos: resolvedPhotos,
    hotel_response_note: revealStage3 ? rec.hotel_response_note : null,
    commercial_terms: revealStage3
      ? {
          currency_code: snap.currency_code,
          regular_price_minor: snap.regular_price_minor,
          preferential_price_minor: snap.preferential_price_minor,
          monetary_saving_minor: snap.monetary_saving_minor,
          discount_percent: snap.discount_percent,
          mandatory_charges_summary: snap.mandatory_charges_summary,
          cancellation_conditions: snap.cancellation_conditions,
          snapshot_captured_at: snap.snapshot_captured_at,
        }
      : null,

    // Stage 4 confidential handoff fields (strictly null prior to mutual handshake)
    contact_phone: revealStage4 ? snap.reservation_phone_snapshot : null,
    contact_email: revealStage4 ? snap.reservation_email_snapshot : null,
    official_website: revealStage4 ? snap.official_website_snapshot : null,
    reservation_instructions: revealStage4 ? snap.reservation_instructions_snapshot : null,
    confidential_reference: revealStage4 ? snap.internal_hotel_ref : null,
    confirmation_type: revealStage4 ? 'direct_property_introduction' : null,
    handoff_notice: revealStage4 ? STAGE_4_HANDOFF_EXACT_EN : null,
    is_simulated_demo: true,
  };
}

export function submitDemoVisitorPrivateEscapeInquiry(
  input: VisitorPrivateEscapeInquiryInput
): { success: boolean; inquiry?: VisitorPrivateEscapeDisclosure; error?: string } {
  const cc = String(input.countryCode || 'RS').trim().toUpperCase();
  if (cc !== UNO1_DEMO_COUNTRY_CODE) {
    return { success: false, error: 'Private Escapes demo is scoped strictly to Serbia (RS).' };
  }
  const preferredName = String(input.visitorPreferredName || '').trim();
  if (!preferredName) {
    return { success: false, error: 'Please enter your preferred name.' };
  }
  const store = readStore();
  if (
    !store.canPublishPrivateEscapes ||
    store.hospitalityVerificationStatus !== 'verified' ||
    !store.hospitalityProfilePublished?.enabled
  ) {
    return { success: false, error: 'This offer is no longer available.' };
  }
  const offer = store.offers.find((o) => o.id === input.offerId);
  if (
    !offer ||
    (offer.status !== 'published' && offer.status !== 'approved') ||
    (offer.studio_moderation_state ?? 'none') !== 'none' ||
    deriveOfferDisplayState(offer) !== 'live'
  ) {
    return { success: false, error: 'This Private Escape offer is no longer active.' };
  }

  const arrivalDate = String(input.preferredArrivalDate || offer.stay_window_start).trim();
  if (arrivalDate < offer.stay_window_start || arrivalDate > offer.stay_window_end) {
    return {
      success: false,
      error: `Please select an arrival date between ${offer.stay_window_start} and ${offer.stay_window_end}.`,
    };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const deadlineIso = new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString();
  const seq = store.inquiries.length + 1;
  const refCode = `PE-RS-${String(100 + seq)}`;
  const profileSnap: HospitalityProfileDraft = JSON.parse(
    JSON.stringify(store.hospitalityProfilePublished)
  );

  // Immutable commercial & hospitality snapshot frozen at submission time
  const snapshot: PrivateEscapeCommercialSnapshot = {
    offer_id: offer.id,
    public_code: offer.public_code,
    country_code: offer.country_code,
    region_code: offer.region_code,
    experience_category: offer.experience_category,
    duration_nights: offer.duration_nights,
    day_spa_access_duration_minutes: offer.day_spa_access_duration_minutes,
    day_spa_access_label: offer.day_spa_access_label,
    occupancy_adults: offer.occupancy_adults,
    occupancy_children: offer.occupancy_children,
    board_basis: offer.board_basis,
    inclusions: [...offer.inclusions],
    stay_window_start: offer.stay_window_start,
    stay_window_end: offer.stay_window_end,
    availability_pattern: offer.availability_pattern,
    currency_code: offer.currency_code,
    regular_price_minor: offer.regular_price_minor,
    preferential_price_minor: offer.preferential_price_minor,
    monetary_saving_minor: offer.monetary_saving_minor,
    discount_percent: offer.discount_percent,
    mandatory_charges_summary: offer.mandatory_charges_summary,
    cancellation_conditions: offer.cancellation_conditions,
    reference_price_basis: offer.reference_price_basis,
    internal_hotel_ref: offer.internal_hotel_ref,
    property_name_snapshot: UNO1_DEMO_PARTNER_NAME,
    property_intro_snapshot: UNO1_DEMO_PROPERTY_INTRO,
    hospitality_profile_snapshot: profileSnap,
    reservation_phone_snapshot: profileSnap.reservation_phone || null,
    reservation_email_snapshot: profileSnap.reservation_email || null,
    official_website_snapshot: profileSnap.official_website || null,
    reservation_instructions_snapshot: profileSnap.reservation_instructions || null,
    snapshot_captured_at: nowIso,
    private_label_snapshot: offer.private_label ?? null,
  };

  const record: DemoPrivateEscapeInquiryRecord = {
    inquiry_id: `pe-inq-demo-${Date.now()}-${seq}`,
    reference_code: refCode,
    offer_id: offer.id,
    offer_public_code: offer.public_code,
    country_code: offer.country_code,
    status: 'submitted',
    created_at: nowIso,
    updated_at: nowIso,
    response_deadline_at: deadlineIso,
    hotel_responded_at: null,
    visitor_decided_at: null,
    partner_acknowledged_at: null,
    visitor_preferred_name: preferredName,
    preferred_arrival_date: arrivalDate,
    requested_adults: Math.max(1, Math.min(8, Math.floor(Number(input.requestedAdults) || offer.occupancy_adults))),
    requested_children: Math.max(0, Math.min(6, Math.floor(Number(input.requestedChildren) || 0))),
    visitor_note: input.visitorNote ? String(input.visitorNote).trim().slice(0, 256) : null,
    hotel_response_note: null,
    snapshot,
  };

  const nextStore: PrivateEscapesDemoStoreState = {
    ...store,
    inquiries: [record, ...store.inquiries],
  };
  writeStore(nextStore);

  return {
    success: true,
    inquiry: projectDemoInquiryForVisitor(record, nextStore),
  };
}

export function getDemoVisitorPrivateEscapeInquiries(
  countryCode: string
): VisitorPrivateEscapeDisclosure[] {
  const cc = String(countryCode || 'RS').trim().toUpperCase();
  if (cc !== UNO1_DEMO_COUNTRY_CODE) return [];
  const store = readStore();
  return store.inquiries
    .filter((inq) => inq.country_code === UNO1_DEMO_COUNTRY_CODE)
    .map((inq) => projectDemoInquiryForVisitor(inq, store));
}

export function getDemoPartnerPrivateEscapeInquiries(): PartnerPrivateEscapeInquiryView[] {
  const store = readStore();
  return store.inquiries.map((rec) => ({
    inquiry_id: rec.inquiry_id,
    reference_code: rec.reference_code,
    offer_id: rec.offer_id,
    offer_public_code: rec.offer_public_code,
    offer_private_label: rec.snapshot.private_label_snapshot ?? null,
    country_code: rec.country_code,
    status: rec.status,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
    response_deadline_at: rec.response_deadline_at,
    hotel_responded_at: rec.hotel_responded_at,
    visitor_decided_at: rec.visitor_decided_at,
    partner_acknowledged_at: rec.partner_acknowledged_at,
    visitor_preferred_name: rec.visitor_preferred_name,
    preferred_arrival_date: rec.preferred_arrival_date,
    requested_adults: rec.requested_adults,
    requested_children: rec.requested_children,
    visitor_note: rec.visitor_note,
    hotel_response_note: rec.hotel_response_note,
    snapshot: rec.snapshot,
  }));
}

export function respondDemoPartnerPrivateEscapeInquiry(
  inquiryId: string,
  decision: 'accept' | 'decline',
  responseNote?: string
): { success: boolean; inquiry?: PartnerPrivateEscapeInquiryView; error?: string } {
  const store = readStore();
  const idx = store.inquiries.findIndex((i) => i.inquiry_id === inquiryId);
  if (idx < 0) return { success: false, error: 'Inquiry not found.' };
  const current = store.inquiries[idx];
  if (current.status !== 'submitted') {
    return { success: false, error: 'This inquiry has already received a response.' };
  }
  const nowIso = new Date().toISOString();
  const updated: DemoPrivateEscapeInquiryRecord = {
    ...current,
    status: decision === 'accept' ? 'hotel_responded' : 'hotel_declined',
    hotel_responded_at: nowIso,
    updated_at: nowIso,
    hotel_response_note: responseNote ? String(responseNote).trim().slice(0, 320) : null,
  };
  const nextInquiries = [...store.inquiries];
  nextInquiries[idx] = updated;
  writeStore({ ...store, inquiries: nextInquiries });
  return {
    success: true,
    inquiry: getDemoPartnerPrivateEscapeInquiries()[idx],
  };
}

export function decideDemoVisitorPrivateEscapeInquiry(
  inquiryId: string,
  decision: 'confirm' | 'decline'
): { success: boolean; inquiry?: VisitorPrivateEscapeDisclosure; error?: string } {
  const store = readStore();
  const idx = store.inquiries.findIndex((i) => i.inquiry_id === inquiryId);
  if (idx < 0) return { success: false, error: 'Inquiry not found.' };
  const current = store.inquiries[idx];
  if (current.status !== 'hotel_responded') {
    return { success: false, error: 'This inquiry is not awaiting visitor confirmation.' };
  }
  const nowIso = new Date().toISOString();
  const updated: DemoPrivateEscapeInquiryRecord = {
    ...current,
    status: decision === 'confirm' ? 'visitor_confirmed' : 'visitor_declined',
    visitor_decided_at: nowIso,
    updated_at: nowIso,
  };
  const nextInquiries = [...store.inquiries];
  nextInquiries[idx] = updated;
  // IMPORTANT (Offer Lifecycle Invariant): Completing a handshake NEVER auto-withdraws or alters store.offers!
  const nextStore: PrivateEscapesDemoStoreState = { ...store, inquiries: nextInquiries };
  writeStore(nextStore);
  return {
    success: true,
    inquiry: projectDemoInquiryForVisitor(updated, nextStore),
  };
}

export function acknowledgeDemoPartnerPrivateEscapeConfirmation(
  inquiryId: string
): { success: boolean; inquiry?: PartnerPrivateEscapeInquiryView; error?: string } {
  const store = readStore();
  const idx = store.inquiries.findIndex((i) => i.inquiry_id === inquiryId);
  if (idx < 0) return { success: false, error: 'Inquiry not found.' };
  const current = store.inquiries[idx];
  if (current.status !== 'visitor_confirmed') {
    return { success: false, error: 'Only confirmed introductions can be acknowledged.' };
  }
  const nowIso = new Date().toISOString();
  const updated: DemoPrivateEscapeInquiryRecord = {
    ...current,
    partner_acknowledged_at: nowIso,
    updated_at: nowIso,
  };
  const nextInquiries = [...store.inquiries];
  nextInquiries[idx] = updated;
  writeStore({ ...store, inquiries: nextInquiries });
  return {
    success: true,
    inquiry: getDemoPartnerPrivateEscapeInquiries()[idx],
  };
}

