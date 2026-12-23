/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PARTNER ATELIER: PRIVATE ESCAPES (GATE 3B)
 *
 * Discreet percentage-led hospitality offers for invited hospitality partners.
 * - Mounted inside PartnersScreen (wrapped in PartnerPortalErrorBoundary),
 *   strictly for eligible partners (zero clutter for non-eligible partners).
 * - Preserves existing Partner Portal navigation (no new bottom navigation tab).
 * - Short ≤2-minute offer creation prefilled from approved Hospitality Passport.
 * - Live exact BigInt calculation mirroring 20%-80% unrounded bounds (server authoritative).
 * - Live anonymous visitor card preview (zero public prices, identity, or property photos).
 * - Immediately accessible Pause, plus Resume, Duplicate (with explicit re-confirmation),
 *   and Close (with explicit confirmation).
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Eye,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  X,
  XCircle,
  Pencil,
} from 'lucide-react';
import {
  AVAILABILITY_PATTERNS,
  BOARD_BASES,
  EXPERIENCE_CATEGORIES,
  INCLUSION_CODES,
  MACRO_REGIONS_BY_COUNTRY,
  type AvailabilityPattern,
  type BoardBasis,
  type CreatePrivateEscapeOfferInput,
  type DerivedOfferDisplayState,
  type EscapeCurrency,
  type ExperienceCategory,
  type HospitalityProfileDraft,
  type HospitalityVerificationStatus,
  type PrivateEscapeOffer,
  type PublicPrivateEscapeCardPreview,
  calculatePrivateEscapeDiscountPreview,
  formatDateRangeCompact,
  formatMinorCurrency,
  formatMinorToMajorInput,
  getDefaultCurrencyForCountry,
  getDefaultMacroRegionForCountry,
  getMacroRegionLabel,
  getPrivateEscapesCopy,
  isStandaloneSpaCategory,
  normalizeSupportedLang,
  parseMajorAmountToMinor,
} from '../lib/privateEscapesConfig';
import {
  acknowledgePartnerPrivateEscapeConfirmation,
  fetchPartnerPrivateEscapeInquiries,
  fetchPartnerPrivateEscapes,
  performPartnerPrivateEscapeAction,
  respondPartnerPrivateEscapeInquiry,
  savePartnerPrivateEscapeOffer,
} from '../lib/privateEscapesApi';
import {
  type PartnerPrivateEscapeInquiryView,
  getPrivateEscapesVisitorCopy,
} from '../lib/privateEscapesVisitorCopy';
import {
  DEFAULT_DEMO_CANCELLATION_CONDITIONS,
  DEFAULT_DEMO_MANDATORY_CHARGES,
  PRIVATE_ESCAPES_DEMO_UPDATED_EVENT,
  isUno1PrivateEscapesDemoActive,
  resetPrivateEscapesDemoStore,
} from '../lib/privateEscapesDemoAdapter';
import { PrivateEscapeAnonymousCardPreview } from './PrivateEscapeAnonymousCardPreview';

export interface PartnerPrivateEscapesDemoState {
  canPublishPrivateEscapes: boolean;
  countryPrivateEscapesEnabled?: boolean;
  hospitalityVerificationStatus: HospitalityVerificationStatus;
  hasPublishedHospitalityProfile: boolean;
  passportApproved: boolean;
  offers: PrivateEscapeOffer[];
  initialView?: 'overview' | 'create' | 'edit' | 'preview';
  initialOfferId?: string;
  initialFormValues?: Partial<OfferFormState>;
}

export interface PartnerPrivateEscapesSectionProps {
  language?: string;
  partnerId?: string | null;
  countryCode?: string;
  approvedHospitalityProfile?: HospitalityProfileDraft | null;
  onOpenHospitalityPassport?: () => void;
  /** Strictly isolated in-memory demonstration state for visual approval captures */
  demoState?: PartnerPrivateEscapesDemoState;
}

export interface OfferFormState {
  offerId?: string;
  duplicatedFromOfferId?: string | null;
  experienceCategory: ExperienceCategory;
  regionCode: string;
  durationNights: number;
  daySpaMinutes: string;
  daySpaLabel: string;
  occupancyAdults: number;
  occupancyChildren: number;
  boardBasis: BoardBasis;
  inclusions: string[];
  stayWindowStart: string;
  stayWindowEnd: string;
  availabilityPattern: AvailabilityPattern;
  publicationStartDate: string;
  publicationEndDate: string;
  currencyCode: EscapeCurrency;
  regularPriceText: string;
  preferentialPriceText: string;
  mandatoryChargesSummary: string;
  cancellationConditions: string;
  referencePriceBasis: string;
  internalHotelRef: string;
  comparableConditionsAttested: boolean;
  duplicateReconfirmed: boolean;
}

function addDaysIso(daysFromNow: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

function suggestDefaultsFromHospitality(
  countryCode: string,
  hospitality?: HospitalityProfileDraft | null
): OfferFormState {
  const cat = hospitality?.property_category;
  const isSpa = isStandaloneSpaCategory(cat);
  let experienceCategory: ExperienceCategory = 'boutique_heritage';
  let boardBasis: BoardBasis = 'breakfast';
  let durationNights = 2;
  const inclusions: string[] = [];

  if (isSpa) {
    experienceCategory = 'day_spa_escape';
    boardBasis = 'day_pass';
    durationNights = 0;
    inclusions.push('thermal_spa_access', 'wellness_treatment');
  } else if (cat === 'thermal_resort') {
    experienceCategory = 'thermal_wellness';
    boardBasis = 'half_board';
    inclusions.push('unlimited_thermal_spa');
  } else if (cat === 'mountain_resort') {
    experienceCategory = 'mountain_retreat';
    boardBasis = 'half_board';
    inclusions.push('thermal_spa_access');
  } else if (cat === 'coastal_resort') {
    experienceCategory = 'coastal_escape';
    boardBasis = 'breakfast';
    inclusions.push('private_beach_access');
  } else if (cat === 'luxury_hotel') {
    experienceCategory = 'luxury_city_sanctuary';
    boardBasis = 'breakfast';
    inclusions.push('late_checkout');
  }

  if (hospitality?.facilities?.includes('thermal_pool') && !inclusions.includes('unlimited_thermal_spa')) {
    inclusions.push('unlimited_thermal_spa');
  }
  if (hospitality?.facilities?.includes('private_parking') || hospitality?.facilities?.includes('helipad_or_valet')) {
    inclusions.push('private_parking');
  }

  return {
    experienceCategory,
    regionCode: getDefaultMacroRegionForCountry(countryCode),
    durationNights,
    daySpaMinutes: isSpa ? '360' : '',
    daySpaLabel: isSpa ? 'Full-day thermal spa access' : '',
    occupancyAdults: 2,
    occupancyChildren: 0,
    boardBasis,
    inclusions: inclusions.slice(0, 6),
    stayWindowStart: addDaysIso(7),
    stayWindowEnd: addDaysIso(45),
    availabilityPattern: 'selected_dates',
    publicationStartDate: addDaysIso(0),
    publicationEndDate: addDaysIso(30),
    currencyCode: getDefaultCurrencyForCountry(countryCode),
    regularPriceText: '',
    preferentialPriceText: '',
    mandatoryChargesSummary:
      import.meta.env.DEV && hospitality?.reservation_email === 'reservations@vilabreza-demo.example'
        ? DEFAULT_DEMO_MANDATORY_CHARGES
        : '',
    cancellationConditions:
      import.meta.env.DEV && hospitality?.reservation_email === 'reservations@vilabreza-demo.example'
        ? DEFAULT_DEMO_CANCELLATION_CONDITIONS
        : '',
    referencePriceBasis: '',
    internalHotelRef: '',
    comparableConditionsAttested: false,
    duplicateReconfirmed: false,
  };
}

function offerToFormState(offer: PrivateEscapeOffer): OfferFormState {
  return {
    offerId: offer.id,
    duplicatedFromOfferId: offer.duplicated_from_offer_id,
    experienceCategory: offer.experience_category,
    regionCode: offer.region_code,
    durationNights: offer.duration_nights,
    daySpaMinutes: offer.day_spa_access_duration_minutes ? String(offer.day_spa_access_duration_minutes) : '',
    daySpaLabel: offer.day_spa_access_label || '',
    occupancyAdults: offer.occupancy_adults,
    occupancyChildren: offer.occupancy_children,
    boardBasis: offer.board_basis,
    inclusions: Array.isArray(offer.inclusions) ? [...offer.inclusions] : [],
    stayWindowStart: offer.stay_window_start,
    stayWindowEnd: offer.stay_window_end,
    availabilityPattern: offer.availability_pattern,
    publicationStartDate: String(offer.publication_start_at || '').slice(0, 10) || addDaysIso(0),
    publicationEndDate: String(offer.publication_end_at || '').slice(0, 10) || addDaysIso(30),
    currencyCode: offer.currency_code,
    regularPriceText: formatMinorToMajorInput(offer.regular_price_minor),
    preferentialPriceText: formatMinorToMajorInput(offer.preferential_price_minor),
    mandatoryChargesSummary: offer.mandatory_charges_summary || '',
    cancellationConditions: offer.cancellation_conditions || '',
    referencePriceBasis: offer.reference_price_basis || '',
    internalHotelRef: offer.internal_hotel_ref || '',
    comparableConditionsAttested: Boolean(offer.comparable_conditions_attested),
    duplicateReconfirmed: false,
  };
}

function getEffectiveDisplayState(offer: PrivateEscapeOffer): DerivedOfferDisplayState {
  if (offer.derived_display_state) return offer.derived_display_state;
  if (offer.status === 'published' || offer.status === 'approved') {
    const now = Date.now();
    const start = Date.parse(offer.publication_start_at);
    const end = Date.parse(offer.publication_end_at);
    if (Number.isFinite(start) && now < start) return 'scheduled';
    if (Number.isFinite(end) && now > end) return 'expired';
    return 'live';
  }
  return offer.status as DerivedOfferDisplayState;
}

export function PartnerPrivateEscapesSection({
  language = 'en',
  partnerId,
  countryCode = 'RS',
  approvedHospitalityProfile,
  onOpenHospitalityPassport,
  demoState,
}: PartnerPrivateEscapesSectionProps) {
  const lang = normalizeSupportedLang(language);
  const copy = getPrivateEscapesCopy(lang);
  const normalizedCountry = String(countryCode || 'RS').toUpperCase();
  const macroRegions = MACRO_REGIONS_BY_COUNTRY[normalizedCountry] || MACRO_REGIONS_BY_COUNTRY.RS;
  const isDevDemo =
    import.meta.env.DEV && !demoState && isUno1PrivateEscapesDemoActive(partnerId, normalizedCountry);

  const [loading, setLoading] = useState(!demoState);
  const [canPublish, setCanPublish] = useState(Boolean(demoState?.canPublishPrivateEscapes));
  const [countryPrivateEscapesEnabled, setCountryPrivateEscapesEnabled] = useState(
    demoState ? Boolean(demoState.countryPrivateEscapesEnabled ?? true) : false
  );
  const [hospStatus, setHospStatus] = useState<HospitalityVerificationStatus>(
    demoState?.hospitalityVerificationStatus || 'not_applicable'
  );
  const [hasPublishedHosp, setHasPublishedHosp] = useState(Boolean(demoState?.hasPublishedHospitalityProfile));
  const [passportApproved, setPassportApproved] = useState(Boolean(demoState?.passportApproved));
  const [offers, setOffers] = useState<PrivateEscapeOffer[]>(demoState?.offers || []);
  const [partnerInquiries, setPartnerInquiries] = useState<PartnerPrivateEscapeInquiryView[]>([]);
  const [responseNotes, setResponseNotes] = useState<Record<string, string>>({});
  const [inquiryBusyId, setInquiryBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [viewMode, setViewMode] = useState<'overview' | 'form'>(
    demoState?.initialView === 'create' || demoState?.initialView === 'edit' ? 'form' : 'overview'
  );
  const [form, setForm] = useState<OfferFormState>(() => {
    const base =
      demoState?.initialView === 'edit' && demoState.initialOfferId
        ? (() => {
            const match = demoState.offers.find((o) => o.id === demoState.initialOfferId);
            return match ? offerToFormState(match) : suggestDefaultsFromHospitality(normalizedCountry, approvedHospitalityProfile);
          })()
        : suggestDefaultsFromHospitality(normalizedCountry, approvedHospitalityProfile);
    return demoState?.initialFormValues ? { ...base, ...demoState.initialFormValues } : base;
  });

  const [previewOffer, setPreviewOffer] = useState<PublicPrivateEscapeCardPreview | null>(() => {
    if (demoState?.initialView === 'preview') {
      const target =
        demoState.offers.find((o) => o.id === demoState.initialOfferId) || demoState.offers[0];
      if (target) {
        return (
          target.public_card_preview || {
            offer_id: target.id,
            public_code: target.public_code,
            country_code: target.country_code,
            region_code: target.region_code,
            experience_category: target.experience_category,
            discount_percent: target.discount_percent,
            duration_nights: target.duration_nights,
            day_spa_access_duration_minutes: target.day_spa_access_duration_minutes,
            day_spa_access_label: target.day_spa_access_label,
            occupancy_adults: target.occupancy_adults,
            occupancy_children: target.occupancy_children,
            board_basis: target.board_basis,
            inclusions: target.inclusions,
            stay_window_start: target.stay_window_start,
            stay_window_end: target.stay_window_end,
            availability_pattern: target.availability_pattern,
          }
        );
      }
    }
    return null;
  });

  const [closeConfirmOffer, setCloseConfirmOffer] = useState<PrivateEscapeOffer | null>(null);

  const loadOffers = useCallback(async () => {
    if (demoState) return;
    setLoading(true);
    setErrorMsg(null);
    const [res, inqList] = await Promise.all([
      fetchPartnerPrivateEscapes({ partnerId, countryCode: normalizedCountry }),
      fetchPartnerPrivateEscapeInquiries({ partnerId, countryCode: normalizedCountry }),
    ]);
    if (res.success) {
      setCanPublish(res.canPublishPrivateEscapes);
      setCountryPrivateEscapesEnabled(res.countryPrivateEscapesEnabled);
      setHospStatus(res.hospitalityVerificationStatus);
      setHasPublishedHosp(res.hasPublishedHospitalityProfile);
      setPassportApproved(res.passportApproved);
      setOffers(res.offers);
      setPartnerInquiries(Array.isArray(inqList) ? inqList : []);
    } else {
      // Fail closed cleanly without breaking Partner Portal
      setCanPublish(false);
      setCountryPrivateEscapesEnabled(false);
      setPassportApproved(false);
      setPartnerInquiries([]);
    }
    setLoading(false);
  }, [demoState, partnerId, normalizedCountry]);

  useEffect(() => {
    if (!demoState) {
      void loadOffers();
    }
  }, [demoState, loadOffers]);

  useEffect(() => {
    if (demoState || typeof window === 'undefined') return;
    const onHospitalityUpdated = () => {
      void loadOffers();
    };
    window.addEventListener('idemo_partner_hospitality_updated', onHospitalityUpdated);
    return () => window.removeEventListener('idemo_partner_hospitality_updated', onHospitalityUpdated);
  }, [demoState, loadOffers]);

  useEffect(() => {
    if (!import.meta.env.DEV || !isDevDemo || typeof window === 'undefined') return;
    const onDemoUpdated = () => {
      void loadOffers();
    };
    window.addEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, onDemoUpdated);
    return () => window.removeEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, onDemoUpdated);
  }, [isDevDemo, loadOffers]);

  // Exact BigInt live discount preview (20%-80% unrounded inclusive; floored display)
  const regularMinor = parseMajorAmountToMinor(form.regularPriceText);
  const preferentialMinor = parseMajorAmountToMinor(form.preferentialPriceText);
  const discountCalc = useMemo(
    () => calculatePrivateEscapeDiscountPreview(regularMinor, preferentialMinor),
    [regularMinor, preferentialMinor]
  );

  const formPreviewCard: PublicPrivateEscapeCardPreview = useMemo(
    () => ({
      offer_id: form.offerId || 'draft-preview',
      public_code: 'PREVIEW',
      country_code: normalizedCountry,
      region_code: form.regionCode,
      experience_category: form.experienceCategory,
      discount_percent: discountCalc.discountPercentFloored ?? 20,
      duration_nights: form.durationNights,
      day_spa_access_duration_minutes: form.durationNights === 0 ? Number(form.daySpaMinutes) || null : null,
      day_spa_access_label: form.durationNights === 0 ? form.daySpaLabel || null : null,
      occupancy_adults: form.occupancyAdults,
      occupancy_children: form.occupancyChildren,
      board_basis: form.boardBasis,
      inclusions: form.inclusions,
      stay_window_start: form.stayWindowStart,
      stay_window_end: form.stayWindowEnd,
      availability_pattern: form.availabilityPattern,
    }),
    [form, normalizedCountry, discountCalc.discountPercentFloored]
  );

  // Zero visual clutter for non-eligible partners
  if (!loading && !canPublish) {
    return null;
  }

  if (loading) {
    return null;
  }

  // Active partners with Private Escapes permission can prepare and save drafts immediately (unless suspended by Studio).
  // Instant public publication requires a complete Hospitality Profile AND commercial country activation.
  const isHospitalitySuspended = hospStatus === 'suspended';
  const isHospitalityProfileComplete =
    (hospStatus === 'profile_complete' || hospStatus === 'verified') && hasPublishedHosp;
  const canCreateOrSubmit = isHospitalityProfileComplete && countryPrivateEscapesEnabled;
  const canPrepareDrafts = canPublish && !isHospitalitySuspended;
  const isDuplicateDraft = Boolean(form.duplicatedFromOfferId);

  const openCreateForm = () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setForm(suggestDefaultsFromHospitality(normalizedCountry, approvedHospitalityProfile));
    setViewMode('form');
  };

  const openEditForm = (offer: PrivateEscapeOffer) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setForm(offerToFormState(offer));
    setViewMode('form');
  };

  const toggleInclusion = (code: string) => {
    setForm((prev) => {
      const exists = prev.inclusions.includes(code);
      if (exists) {
        return { ...prev, inclusions: prev.inclusions.filter((c) => c !== code) };
      }
      if (prev.inclusions.length >= 6) return prev;
      return { ...prev, inclusions: [...prev.inclusions, code] };
    });
  };

  const validateFormLocally = (requireDuplicateConfirm: boolean): string | null => {
    if (!discountCalc.valid) {
      if (discountCalc.code === 'PREFERENTIAL_NOT_LOWER') return copy.discountNotLowerError;
      if (discountCalc.code === 'DISCOUNT_BELOW_MINIMUM') return copy.discountTooLowError;
      if (discountCalc.code === 'DISCOUNT_ABOVE_MAXIMUM') return copy.discountTooHighError;
      return copy.discountRuleHint;
    }
    if (form.durationNights === 0) {
      const mins = Number(form.daySpaMinutes);
      if (!Number.isInteger(mins) || mins < 60 || mins > 720) {
        return 'Day spa duration must be between 60 and 720 minutes.';
      }
      if (form.daySpaLabel.trim().length < 3) {
        return 'Provide a concise day spa access description.';
      }
    }
    if (!form.stayWindowStart || !form.stayWindowEnd || form.stayWindowEnd < form.stayWindowStart) {
      return 'Applicable end date must be on or after the start date.';
    }
    if (form.mandatoryChargesSummary.trim().length < 2) {
      return 'Provide mandatory local taxes/charges summary (or write "None included separately").';
    }
    if (form.cancellationConditions.trim().length < 5) {
      return 'Provide clear cancellation conditions.';
    }
    if (form.referencePriceBasis.trim().length < 10) {
      return 'Provide reference price substantiation (minimum 10 characters) for Studio audit.';
    }
    if (form.internalHotelRef.trim().length < 2) {
      return 'Provide a confidential reservation desk reference code.';
    }
    if (!form.comparableConditionsAttested) {
      return 'Please confirm comparable package conditions before saving.';
    }
    if (requireDuplicateConfirm && isDuplicateDraft && !form.duplicateReconfirmed) {
      return copy.duplicateConfirmCheckbox;
    }
    return null;
  };

  const handleSaveOffer = async (publishImmediately: boolean) => {
    setErrorMsg(null);
    setFeedbackMsg(null);

    const validationErr = validateFormLocally(publishImmediately);
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }

    const payload: CreatePrivateEscapeOfferInput = {
      ...(form.offerId ? { offer_id: form.offerId } : {}),
      region_code: form.regionCode,
      experience_category: form.experienceCategory,
      duration_nights: form.durationNights,
      day_spa_access_duration_minutes: form.durationNights === 0 ? Number(form.daySpaMinutes) : null,
      day_spa_access_label: form.durationNights === 0 ? form.daySpaLabel.trim() : null,
      occupancy_adults: form.occupancyAdults,
      occupancy_children: form.occupancyChildren,
      board_basis: form.boardBasis,
      inclusions: form.inclusions,
      stay_window_start: form.stayWindowStart,
      stay_window_end: form.stayWindowEnd,
      availability_pattern: form.availabilityPattern,
      currency_code: form.currencyCode,
      regular_price_minor: regularMinor,
      preferential_price_minor: preferentialMinor,
      mandatory_charges_summary: form.mandatoryChargesSummary.trim(),
      cancellation_conditions: form.cancellationConditions.trim(),
      reference_price_basis: form.referencePriceBasis.trim(),
      comparable_conditions_attested: true,
      internal_hotel_ref: form.internalHotelRef.trim(),
      publication_start_at: `${form.publicationStartDate}T00:00:00.000Z`,
      publication_end_at: `${form.publicationEndDate}T23:59:59.000Z`,
      publish_immediately: publishImmediately,
    };

    if (demoState) {
      setFeedbackMsg(publishImmediately ? copy.statuses.live : copy.statuses.draft);
      setViewMode('overview');
      return;
    }

    setSaving(true);
    try {
      const apiCtx = { partnerId, countryCode: normalizedCountry };
      const saved = await savePartnerPrivateEscapeOffer(payload, apiCtx);
      if (!saved.success || !saved.offer) {
        setErrorMsg(saved.error || 'Could not save Private Escape offer.');
        return;
      }

      if (publishImmediately) {
        const nextState = getEffectiveDisplayState(saved.offer);
        setFeedbackMsg(nextState === 'scheduled' ? copy.statuses.scheduled : copy.statuses.live);
      } else {
        setFeedbackMsg(copy.statuses.draft);
      }

      setViewMode('overview');
      await loadOffers();
    } finally {
      setSaving(false);
    }
  };

  const handleOfferAction = async (
    offer: PrivateEscapeOffer,
    action: 'publish' | 'pause' | 'resume' | 'archive' | 'duplicate'
  ) => {
    setErrorMsg(null);
    setFeedbackMsg(null);

    // Duplicated drafts must be explicitly reviewed/confirmed in the edit form before publishing
    if (action === 'publish' && offer.duplicated_from_offer_id) {
      openEditForm(offer);
      setErrorMsg(copy.formDuplicateBanner);
      return;
    }

    if (demoState) {
      return;
    }

    setBusyId(offer.id);
    try {
      const res = await performPartnerPrivateEscapeAction(offer.id, action, {
        partnerId,
        countryCode: normalizedCountry,
      });
      if (!res.success) {
        setErrorMsg(res.error || `Could not perform ${action}.`);
        return;
      }
      await loadOffers();
      if (action === 'duplicate' && res.offer) {
        openEditForm(res.offer);
        setFeedbackMsg(copy.formDuplicateBanner);
      }
    } finally {
      setBusyId(null);
      setCloseConfirmOffer(null);
    }
  };

  const discountErrorMessage =
    discountCalc.code === 'PREFERENTIAL_NOT_LOWER'
      ? copy.discountNotLowerError
      : discountCalc.code === 'DISCOUNT_BELOW_MINIMUM'
        ? copy.discountTooLowError
        : discountCalc.code === 'DISCOUNT_ABOVE_MAXIMUM'
          ? copy.discountTooHighError
          : null;

  return (
    <section
      data-testid="partner-private-escapes-section"
      className="bg-[#FAF9F5] border border-[#2D3025]/15 rounded-2xl p-4 sm:p-5 space-y-4 text-[#2D3025]"
    >
      {import.meta.env.DEV && isDevDemo && (
        <div
          data-testid="partner-private-escapes-demo-banner"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F3EFE6] border border-[#800020]/25 text-[11px] text-[#2D3025]"
        >
          <span>
            <strong className="text-[#800020]">DEV DEMO</strong> · UNO1 Vila Breza Wellness Hotel (RS) — synced locally with Studio, zero live writes
          </span>
          <button
            type="button"
            data-testid="reset-partner-private-escapes-demo-btn"
            onClick={() => {
              if (!import.meta.env.DEV) return;
              resetPrivateEscapesDemoStore();
              setViewMode('overview');
              setErrorMsg(null);
              setFeedbackMsg('Demonstration hotel portfolio and 3 test offers reset.');
            }}
            className="px-2.5 py-1 rounded-lg bg-white border border-[#800020]/30 text-[#800020] font-medium hover:bg-[#800020]/5 cursor-pointer"
          >
            Reset demo data
          </button>
        </div>
      )}
      {/* Editorial Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#2D3025]/10">
        <div className="space-y-0.5 min-w-0">
          <h3 className="font-serif text-xl font-semibold text-[#2D3025] tracking-tight">
            {copy.atelierTitle}
          </h3>
          <p className="text-xs leading-relaxed text-[#2D3025]/70">{copy.atelierSubtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {viewMode === 'overview' && (
            <>
              <button
                type="button"
                onClick={() => void loadOffers()}
                aria-label={copy.refreshBtn}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#2D3025]/15 bg-white text-[#2D3025] hover:bg-[#F3EFE6] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="private-escapes-create-btn"
                disabled={!canPrepareDrafts}
                onClick={openCreateForm}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{copy.createOfferBtn}</span>
              </button>
            </>
          )}
          {viewMode === 'form' && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setViewMode('overview');
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#2D3025]/20 bg-white text-xs font-medium text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{copy.cancelBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Hospitality Profile & Country Activation Prerequisites Notice */}
      {!canCreateOrSubmit && (
        <div
          data-testid="private-escapes-publish-prerequisites"
          className="px-3.5 py-3 rounded-xl bg-[#F3EFE6] border border-[#2D3025]/15 text-xs text-[#2D3025]/85 space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#800020] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              {isHospitalitySuspended ? (
                <p>{copy.passportSuspendedNotice}</p>
              ) : !isHospitalityProfileComplete ? (
                <p>{copy.atelierNeedsHospitalityVerification}</p>
              ) : null}
              {!isHospitalitySuspended && !countryPrivateEscapesEnabled && (
                <p>
                  {lang === 'sr'
                    ? `Private Escapes još nije aktiviran za ${normalizedCountry}. Možete završiti Ugostiteljski profil i sačuvati nacrte ponuda odmah; javna objava biće dostupna čim IDEMO Studio aktivira zemlju.`
                    : `Private Escapes is not yet activated for ${normalizedCountry}. You may complete your Hospitality Profile and save offer drafts now; public publication unlocks once IDEMO Studio activates ${normalizedCountry}.`}
                </p>
              )}
              {!isHospitalitySuspended && (
                <p className="text-[11px] text-[#2D3025]/70">
                  {lang === 'sr'
                    ? 'Nacrti ponuda ostaju privatni i nisu vidljivi posetiocima dok ne budu objavljeni.'
                    : 'Draft offers remain private and are never visible to visitors until published.'}
                </p>
              )}
            </div>
          </div>
          {!isHospitalitySuspended && !isHospitalityProfileComplete && onOpenHospitalityPassport && (
            <div className="pl-6">
              <button
                type="button"
                data-testid="private-escapes-open-hospitality-btn"
                onClick={onOpenHospitalityPassport}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-[#800020]/30 text-[#800020] text-xs font-medium hover:bg-[#800020]/5 cursor-pointer"
              >
                {lang === 'sr' ? 'Popuni Ugostiteljski profil' : 'Complete Hospitality Profile'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Feedback & Errors */}
      {errorMsg && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl bg-[#800020]/5 border border-[#800020]/25 text-xs text-[#800020] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {feedbackMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-white border border-[#2D3025]/20 text-xs text-[#2D3025] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#800020] shrink-0 mt-0.5" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* VIEW 1: OFFER OVERVIEW & GUEST INQUIRY QUEUE */}
      {viewMode === 'overview' && (() => {
        const vCopy = getPrivateEscapesVisitorCopy(lang);
        const handleRespondInquiry = async (
          inquiryId: string,
          decision: 'accept' | 'decline'
        ) => {
          setInquiryBusyId(inquiryId);
          setErrorMsg(null);
          setFeedbackMsg(null);
          const res = await respondPartnerPrivateEscapeInquiry(
            inquiryId,
            decision,
            responseNotes[inquiryId] || '',
            { partnerId, countryCode: normalizedCountry }
          );
          setInquiryBusyId(null);
          if (!res.success) {
            setErrorMsg(res.error || 'Could not record response.');
            return;
          }
          setFeedbackMsg(
            decision === 'accept' ? vCopy.partnerAwaitingVisitorNotice : vCopy.partnerStatusDeclined
          );
          await loadOffers();
        };

        const handleAcknowledgeConfirmation = async (inquiryId: string) => {
          setInquiryBusyId(inquiryId);
          setErrorMsg(null);
          const res = await acknowledgePartnerPrivateEscapeConfirmation(inquiryId, {
            partnerId,
            countryCode: normalizedCountry,
          });
          setInquiryBusyId(null);
          if (!res.success) {
            setErrorMsg(res.error || 'Could not acknowledge confirmation.');
            return;
          }
          setFeedbackMsg(vCopy.partnerAcknowledgedLabel);
          await loadOffers();
        };

        return (
        <div className="space-y-4" data-testid="private-escapes-overview">
          {/* Private Escape Guest Inquiries Queue (Gate 3C) */}
          {partnerInquiries.length > 0 && (
            <div
              data-testid="partner-private-escapes-inquiries"
              className="space-y-2.5 pb-3 border-b border-[#2D3025]/12"
            >
              <div className="space-y-0.5">
                <h4 className="font-serif text-[16px] font-semibold text-[#1D1F19]">
                  {vCopy.partnerInquiriesHeading} ({partnerInquiries.length})
                </h4>
                <p className="text-[12px] text-[#2D3025]/70">
                  {vCopy.partnerInquiriesSubtitle}
                </p>
              </div>

              {partnerInquiries.map((inq) => {
                const isInqBusy = inquiryBusyId === inq.inquiry_id;
                const snap = inq.snapshot;
                const expTitle =
                  copy.experienceTitles[snap.experience_category] ||
                  copy.experienceCategories[snap.experience_category] ||
                  snap.experience_category;

                return (
                  <article
                    key={inq.inquiry_id}
                    data-testid={`partner-pe-inquiry-${inq.inquiry_id}`}
                    data-inquiry-status={inq.status}
                    className={`rounded-2xl p-4 space-y-3 border ${
                      inq.status === 'visitor_confirmed' && !inq.partner_acknowledged_at
                        ? 'bg-[#FAF6EE] border-[#800020]/40'
                        : 'bg-white border-[#2D3025]/15'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[11.5px] font-medium text-[#800020]">
                          {inq.offer_private_label || expTitle}
                        </p>
                        <h5 className="font-serif text-[15.5px] font-semibold text-[#1D1F19]">
                          {inq.visitor_preferred_name} · {inq.preferred_arrival_date}
                        </h5>
                        <p className="text-[12px] text-[#2D3025]/75">
                          {inq.requested_adults} {vCopy.adultsLabel.toLowerCase()}
                          {inq.requested_children > 0
                            ? `, ${inq.requested_children} ${vCopy.childrenLabel.toLowerCase()}`
                            : ''}{' '}
                          · {snap.discount_percent}% (
                          {formatMinorCurrency(snap.regular_price_minor, snap.currency_code, lang)} →{' '}
                          {formatMinorCurrency(snap.preferential_price_minor, snap.currency_code, lang)})
                        </p>
                      </div>
                    </div>

                    {inq.visitor_note && (
                      <p className="text-[12.5px] text-[#2D3025]/85 italic px-3 py-2 rounded-xl bg-[#FAF9F5]">
                        “{inq.visitor_note}”
                      </p>
                    )}

                    {/* Stage 2: Submitted -> Partner Accept or Decline */}
                    {inq.status === 'submitted' && (
                      <div className="space-y-2.5 pt-1">
                        <div className="space-y-1">
                          <label
                            htmlFor={`partner-pe-note-${inq.inquiry_id}`}
                            className="block text-[11.5px] font-medium text-[#2D3025]"
                          >
                            {vCopy.partnerWelcomeNoteLabel}
                          </label>
                          <textarea
                            id={`partner-pe-note-${inq.inquiry_id}`}
                            data-testid={`partner-pe-note-${inq.inquiry_id}`}
                            rows={2}
                            maxLength={400}
                            value={responseNotes[inq.inquiry_id] || ''}
                            onChange={(e) =>
                              setResponseNotes((prev) => ({
                                ...prev,
                                [inq.inquiry_id]: e.target.value,
                              }))
                            }
                            placeholder={vCopy.partnerWelcomeNotePlaceholder}
                            className="w-full px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] text-[13px] text-[#1D1F19]"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid={`partner-pe-accept-${inq.inquiry_id}`}
                            disabled={isInqBusy}
                            onClick={() => void handleRespondInquiry(inq.inquiry_id, 'accept')}
                            className="min-h-[44px] flex-1 px-3.5 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{vCopy.partnerRespondPositiveBtn}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`partner-pe-decline-${inq.inquiry_id}`}
                            disabled={isInqBusy}
                            onClick={() => void handleRespondInquiry(inq.inquiry_id, 'decline')}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#2D3025]/20 bg-white text-xs font-medium text-[#2D3025] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>{vCopy.partnerDeclineBtn}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Stage 3: Hotel responded -> Awaiting guest confirmation */}
                    {inq.status === 'hotel_responded' && (
                      <p className="text-[12px] text-[#5A5950] px-3 py-2 rounded-xl bg-[#FAF9F5]">
                        {vCopy.partnerAwaitingVisitorNotice}
                      </p>
                    )}

                    {/* Stage 4: Guest confirmed -> Mutual Handshake Banner + Acknowledgement */}
                    {inq.status === 'visitor_confirmed' && (
                      <div
                        data-testid={`partner-pe-confirmed-banner-${inq.inquiry_id}`}
                        className="space-y-2 pt-1"
                      >
                        <div className="px-3 py-2.5 rounded-xl bg-white border border-[#800020]/30 space-y-1">
                          <p className="text-[12.5px] font-semibold text-[#800020]">
                            {vCopy.partnerConfirmedBannerTitle}
                          </p>
                          <p className="text-[12px] text-[#2D3025]/85">
                            {vCopy.partnerConfirmedBannerBody}
                          </p>
                          {snap.internal_hotel_ref && (
                            <p className="text-[12px] text-[#2D3025]">
                              {vCopy.confidentialRefLabel}:{' '}
                              <span className="font-mono font-semibold">
                                {snap.internal_hotel_ref}
                              </span>
                            </p>
                          )}
                          <p className="text-[11.5px] text-[#5A5950]">
                            {vCopy.partnerOfferRemainsLiveNote}
                          </p>
                        </div>

                        {!inq.partner_acknowledged_at ? (
                          <button
                            type="button"
                            data-testid={`partner-pe-ack-${inq.inquiry_id}`}
                            disabled={isInqBusy}
                            onClick={() => void handleAcknowledgeConfirmation(inq.inquiry_id)}
                            className="min-h-[44px] w-full px-4 py-2 rounded-xl bg-[#1D1F19] hover:bg-[#2D3025] text-[#FAF9F5] text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            {vCopy.partnerAcknowledgeBtn}
                          </button>
                        ) : (
                          <p
                            data-testid={`partner-pe-acked-${inq.inquiry_id}`}
                            className="text-[11.5px] font-medium text-[#2D3025]/70"
                          >
                            ✓ {vCopy.partnerAcknowledgedLabel}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Declined state */}
                    {(inq.status === 'hotel_declined' || inq.status === 'visitor_declined') && (
                      <p className="text-[12px] text-[#5A5950]">
                        {vCopy.partnerStatusDeclined}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {offers.length === 0 ? (
            <p className="text-sm text-[#2D3025]/70 py-3">{copy.atelierEmptyNotice}</p>
          ) : (
            offers.map((offer) => {
              const state = getEffectiveDisplayState(offer);
              const expTitle =
                copy.experienceTitles[offer.experience_category] ||
                copy.experienceCategories[offer.experience_category] ||
                offer.experience_category;
              const dateRange = formatDateRangeCompact(offer.stay_window_start, offer.stay_window_end, lang);
              const regionLabel = getMacroRegionLabel(offer.country_code, offer.region_code, lang);
              const isBusy = busyId === offer.id;
              const modState = offer.studio_moderation_state ?? 'none';
              const isStudioSuspended = modState === 'suspended_by_studio';
              const isStudioWithdrawn = modState === 'withdrawn_by_studio';
              const isStudioLocked = isStudioSuspended || isStudioWithdrawn;

              const canPauseNow = !isStudioLocked && (state === 'live' || state === 'scheduled');
              const canResumeNow = !isStudioLocked && state === 'paused' && canCreateOrSubmit;
              const canEditNow =
                !isStudioLocked &&
                (state === 'draft' || state === 'live' || state === 'scheduled' || state === 'paused');
              const canPublishNow =
                !isStudioLocked && (state === 'draft' || state === 'pending_approval') && canCreateOrSubmit;
              const canCloseNow = !isStudioWithdrawn && state !== 'archived';
              const statusDisplayLabel = isStudioSuspended
                ? copy.studioSuspendedBadge
                : isStudioWithdrawn
                  ? copy.studioWithdrawnBadge
                  : copy.statuses[state];

              const cardPreview: PublicPrivateEscapeCardPreview = offer.public_card_preview || {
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
                inclusions: offer.inclusions,
                stay_window_start: offer.stay_window_start,
                stay_window_end: offer.stay_window_end,
                availability_pattern: offer.availability_pattern,
              };

              return (
                <article
                  key={offer.id}
                  data-testid={`private-escape-row-${offer.id}`}
                  data-offer-state={state}
                  data-moderation-state={modState}
                  className="bg-white border border-[#2D3025]/12 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs text-[#2D3025]/65">
                        {regionLabel} · {statusDisplayLabel}
                      </p>
                      <h4 className="font-serif text-base font-semibold text-[#2D3025] leading-snug">
                        {expTitle}
                      </h4>
                      {offer.private_label && (
                        <p className="text-xs font-medium text-[#800020]/85">{offer.private_label}</p>
                      )}
                      <p className="text-xs text-[#2D3025]/75">{dateRange}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-serif text-lg font-semibold text-[#800020] tabular-nums leading-none">
                        {offer.discount_percent}%
                      </p>
                      <p className="text-[11px] text-[#2D3025]/60 mt-1 tabular-nums">
                        {formatMinorCurrency(offer.preferential_price_minor, offer.currency_code, lang)}
                      </p>
                    </div>
                  </div>

                  {isStudioLocked && (
                    <div
                      data-testid={`private-escape-studio-lock-${offer.id}`}
                      className="px-3 py-2 rounded-xl bg-[#800020]/5 border border-[#800020]/25 text-xs text-[#800020] space-y-0.5"
                    >
                      <p className="font-medium">
                        {isStudioSuspended ? copy.studioSuspendedPartnerNotice : copy.studioWithdrawnPartnerNotice}
                      </p>
                      {offer.studio_moderation_reason && (
                        <p className="text-[#2D3025]/80">{offer.studio_moderation_reason}</p>
                      )}
                    </div>
                  )}

                  {!isStudioLocked && offer.review_notes && state === 'draft' && (
                    <div className="px-3 py-2 rounded-xl bg-[#F4EFE4] text-xs text-[#2D3025]/85">
                      {offer.review_notes}
                    </div>
                  )}

                  {/* Clean Action Bar — Pause Immediately Accessible */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#2D3025]/10">
                    {canPauseNow && (
                      <button
                        type="button"
                        data-testid={`private-escape-pause-${offer.id}`}
                        disabled={isBusy}
                        onClick={() => void handleOfferAction(offer, 'pause')}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>{copy.pauseBtn}</span>
                      </button>
                    )}

                    {canResumeNow && (
                      <button
                        type="button"
                        data-testid={`private-escape-resume-${offer.id}`}
                        disabled={isBusy}
                        onClick={() => void handleOfferAction(offer, 'resume')}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#2D3025] hover:bg-[#1E2019] text-[#FAF9F5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{copy.resumeBtn}</span>
                      </button>
                    )}

                    {canPublishNow && (
                      <button
                        type="button"
                        data-testid={`private-escape-publish-${offer.id}`}
                        disabled={isBusy}
                        onClick={() => void handleOfferAction(offer, 'publish')}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{copy.submitForApprovalBtn}</span>
                      </button>
                    )}

                    {canEditNow && (
                      <button
                        type="button"
                        data-testid={`private-escape-edit-${offer.id}`}
                        disabled={isBusy}
                        onClick={() => openEditForm(offer)}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] hover:bg-[#F2EDE3] text-xs font-medium text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{copy.editOfferBtn}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid={`private-escape-preview-${offer.id}`}
                      onClick={() => setPreviewOffer(cardPreview)}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] hover:bg-[#F2EDE3] text-xs font-medium text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{copy.previewBtn}</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`private-escape-duplicate-${offer.id}`}
                      disabled={isBusy}
                      onClick={() => void handleOfferAction(offer, 'duplicate')}
                      className="min-h-[44px] px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] hover:bg-[#F2EDE3] text-xs font-medium text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copy.duplicateBtn}</span>
                    </button>

                    {canCloseNow && (
                      <button
                        type="button"
                        data-testid={`private-escape-close-${offer.id}`}
                        disabled={isBusy}
                        onClick={() => setCloseConfirmOffer(offer)}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-[#800020]/30 bg-white hover:bg-[#800020]/5 text-xs font-medium text-[#800020] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{copy.closeBtn}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
        );
      })()}

      {/* VIEW 2: SHORT ≤2-MIN CREATE / EDIT OFFER FORM */}
      {viewMode === 'form' && (
        <div className="space-y-5" data-testid="private-escapes-form">
          <div className="space-y-1">
            <h4 className="font-serif text-lg font-semibold text-[#2D3025]">
              {form.offerId ? copy.formEditTitle : copy.formNewTitle}
            </h4>
            {approvedHospitalityProfile && !form.offerId && (
              <p className="text-xs text-[#2D3025]/70">{copy.formPrefillNote}</p>
            )}
          </div>

          {isDuplicateDraft && (
            <div
              data-testid="private-escape-duplicate-banner"
              className="px-3.5 py-3 rounded-xl bg-[#F3EFE6] border border-[#800020]/30 text-xs text-[#2D3025] leading-relaxed"
            >
              {copy.formDuplicateBanner}
            </div>
          )}

          {/* Section 1: Experience & Dates */}
          <div className="bg-white border border-[#2D3025]/12 rounded-2xl p-4 space-y-3.5">
            <h5 className="font-serif text-sm font-semibold text-[#2D3025] border-b border-[#2D3025]/10 pb-2">
              {copy.stepBasicsTitle}
            </h5>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">
                  {copy.experienceTypeLabel}
                </label>
                <select
                  data-testid="offer-experience-category"
                  value={form.experienceCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value as ExperienceCategory;
                    setForm((prev) => ({
                      ...prev,
                      experienceCategory: nextCat,
                      ...(nextCat === 'day_spa_escape'
                        ? { durationNights: 0, boardBasis: 'day_pass', daySpaMinutes: prev.daySpaMinutes || '360' }
                        : prev.durationNights === 0
                          ? { durationNights: 2, boardBasis: 'half_board' }
                          : {}),
                    }));
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
                >
                  {EXPERIENCE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {copy.experienceCategories[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">
                  {copy.regionLabel}
                </label>
                <select
                  data-testid="offer-region-code"
                  value={form.regionCode}
                  onChange={(e) => setForm((prev) => ({ ...prev, regionCode: e.target.value }))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
                >
                  {macroRegions.map((reg) => (
                    <option key={reg.code} value={reg.code}>
                      {reg.labels[lang] || reg.labels.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">
                  {copy.stayDurationLabel}
                </label>
                <select
                  data-testid="offer-duration-nights"
                  value={form.durationNights}
                  onChange={(e) => {
                    const nights = Number(e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      durationNights: nights,
                      boardBasis: nights === 0 ? 'day_pass' : prev.boardBasis === 'day_pass' ? 'half_board' : prev.boardBasis,
                    }));
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
                >
                  <option value={0}>{copy.daySpaOptionLabel}</option>
                  {[1, 2, 3, 4, 5, 7, 10, 14].map((n) => (
                    <option key={n} value={n}>
                      {copy.nightsUnit(n)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">{copy.adultsLabel}</label>
                <select
                  value={form.occupancyAdults}
                  onChange={(e) => setForm((prev) => ({ ...prev, occupancyAdults: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">{copy.childrenLabel}</label>
                <select
                  value={form.occupancyChildren}
                  onChange={(e) => setForm((prev) => ({ ...prev, occupancyChildren: Number(e.target.value) }))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
                >
                  {[0, 1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {form.durationNights === 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/10">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#2D3025]/80">
                    {copy.daySpaMinutesLabel}
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={720}
                    value={form.daySpaMinutes}
                    onChange={(e) => setForm((prev) => ({ ...prev, daySpaMinutes: e.target.value }))}
                    placeholder="360"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#2D3025]/80">
                    {copy.daySpaLabelInput}
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.daySpaLabel}
                    onChange={(e) => setForm((prev) => ({ ...prev, daySpaLabel: e.target.value }))}
                    placeholder={copy.daySpaLabelPlaceholder}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#2D3025]/20 text-sm text-[#2D3025]"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">
                  {copy.boardBasisLabel}
                </label>
                <select
                  value={form.boardBasis}
                  onChange={(e) => setForm((prev) => ({ ...prev, boardBasis: e.target.value as BoardBasis }))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
                >
                  {BOARD_BASES.map((b) => (
                    <option key={b} value={b}>
                      {copy.boardBases[b]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">
                  {copy.availabilityPatternLabel}
                </label>
                <select
                  value={form.availabilityPattern}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, availabilityPattern: e.target.value as AvailabilityPattern }))
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
                >
                  {AVAILABILITY_PATTERNS.map((p) => (
                    <option key={p} value={p}>
                      {copy.availabilityPatterns[p]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">{copy.stayWindowLabel}</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={form.stayWindowStart}
                    onChange={(e) => setForm((prev) => ({ ...prev, stayWindowStart: e.target.value }))}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-xs text-[#2D3025]"
                  />
                  <input
                    type="date"
                    value={form.stayWindowEnd}
                    onChange={(e) => setForm((prev) => ({ ...prev, stayWindowEnd: e.target.value }))}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-xs text-[#2D3025]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">
                  {copy.publicationWindowLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={form.publicationStartDate}
                    onChange={(e) => setForm((prev) => ({ ...prev, publicationStartDate: e.target.value }))}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-xs text-[#2D3025]"
                  />
                  <input
                    type="date"
                    value={form.publicationEndDate}
                    onChange={(e) => setForm((prev) => ({ ...prev, publicationEndDate: e.target.value }))}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-xs text-[#2D3025]"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#2D3025]/80">
                {copy.inclusionsLabel} ({form.inclusions.length}/6)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {INCLUSION_CODES.map((code) => {
                  const selected = form.inclusions.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleInclusion(code)}
                      className={`min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#800020] text-[#FAF9F5] border-[#800020]'
                          : 'bg-[#FAF9F5] text-[#2D3025] border-[#2D3025]/20 hover:border-[#800020]/50'
                      }`}
                    >
                      {copy.inclusions[code] || code}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 2: Private Pricing & Automatic Discount Calculation */}
          <div
            data-testid="private-escape-pricing-block"
            className="bg-white border border-[#2D3025]/12 rounded-2xl p-4 space-y-3.5"
          >
            <h5 className="font-serif text-sm font-semibold text-[#2D3025] border-b border-[#2D3025]/10 pb-2">
              {copy.stepPricingTitle}
            </h5>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">{copy.currencyLabel}</label>
                <select
                  data-testid="offer-currency"
                  value={form.currencyCode}
                  onChange={(e) => setForm((prev) => ({ ...prev, currencyCode: e.target.value as EscapeCurrency }))}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
                >
                  <option value="EUR">EUR (€)</option>
                  <option value="RSD">RSD</option>
                  <option value="HUF">HUF</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">
                  {copy.regularPriceLabel}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  data-testid="offer-regular-price"
                  value={form.regularPriceText}
                  onChange={(e) => setForm((prev) => ({ ...prev, regularPriceText: e.target.value }))}
                  placeholder="640"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025] tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#2D3025]/80">
                  {copy.preferentialPriceLabel}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  data-testid="offer-preferential-price"
                  value={form.preferentialPriceText}
                  onChange={(e) => setForm((prev) => ({ ...prev, preferentialPriceText: e.target.value }))}
                  placeholder="380"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025] tabular-nums"
                />
              </div>
            </div>

            {/* Automatic Calculation Summary Box */}
            <div
              data-testid="private-escape-discount-summary"
              className="rounded-xl bg-[#FAF9F5] border border-[#2D3025]/15 p-3.5 space-y-2"
            >
              <p className="text-xs font-semibold text-[#2D3025]">{copy.calculatedSummaryTitle}</p>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="block text-[#2D3025]/65">{copy.regularPriceLabel}</span>
                  <span className="font-semibold text-[#2D3025] tabular-nums">
                    {Number.isFinite(regularMinor) && regularMinor > 0
                      ? formatMinorCurrency(regularMinor, form.currencyCode, lang)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[#2D3025]/65">{copy.preferentialPriceLabel}</span>
                  <span className="font-semibold text-[#2D3025] tabular-nums">
                    {Number.isFinite(preferentialMinor) && preferentialMinor > 0
                      ? formatMinorCurrency(preferentialMinor, form.currencyCode, lang)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[#2D3025]/65">{copy.calculatedSavingLabel}</span>
                  <span className="font-semibold text-[#2D3025] tabular-nums">
                    {discountCalc.monetarySavingMinor > 0
                      ? formatMinorCurrency(discountCalc.monetarySavingMinor, form.currencyCode, lang)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[#2D3025]/65">{copy.calculatedDiscountLabel}</span>
                  <span
                    data-testid="calculated-discount-percent"
                    className={`font-serif text-lg font-semibold tabular-nums ${
                      discountCalc.valid ? 'text-[#800020]' : 'text-[#2D3025]/55'
                    }`}
                  >
                    {discountCalc.discountPercentFloored !== null ? `${discountCalc.discountPercentFloored}%` : '—'}
                  </span>
                </div>
              </div>

              {discountErrorMessage ? (
                <p className="text-xs font-medium text-[#800020]">{discountErrorMessage}</p>
              ) : (
                <p className="text-[11px] text-[#2D3025]/65">{copy.discountRuleHint}</p>
              )}
              <p className="text-[11px] text-[#2D3025]/60">{copy.serverAuthoritativeNote}</p>
            </div>
          </div>

          {/* Section 3: Conditions & Substantiation */}
          <div className="bg-white border border-[#2D3025]/12 rounded-2xl p-4 space-y-3">
            <h5 className="font-serif text-sm font-semibold text-[#2D3025] border-b border-[#2D3025]/10 pb-2">
              {copy.stepConditionsTitle}
            </h5>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2D3025]/80">
                {copy.mandatoryChargesLabel}
              </label>
              <input
                type="text"
                maxLength={240}
                value={form.mandatoryChargesSummary}
                onChange={(e) => setForm((prev) => ({ ...prev, mandatoryChargesSummary: e.target.value }))}
                placeholder={copy.mandatoryChargesPlaceholder}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2D3025]/80">{copy.cancellationLabel}</label>
              <input
                type="text"
                maxLength={240}
                value={form.cancellationConditions}
                onChange={(e) => setForm((prev) => ({ ...prev, cancellationConditions: e.target.value }))}
                placeholder={copy.cancellationPlaceholder}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2D3025]/80">{copy.referenceBasisLabel}</label>
              <input
                type="text"
                maxLength={320}
                value={form.referencePriceBasis}
                onChange={(e) => setForm((prev) => ({ ...prev, referencePriceBasis: e.target.value }))}
                placeholder={copy.referenceBasisPlaceholder}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#2D3025]/80">{copy.internalRefLabel}</label>
              <input
                type="text"
                maxLength={60}
                value={form.internalHotelRef}
                onChange={(e) => setForm((prev) => ({ ...prev, internalHotelRef: e.target.value }))}
                placeholder={copy.internalRefPlaceholder}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-sm text-[#2D3025]"
              />
            </div>

            <label className="flex items-start gap-3 min-h-[44px] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={form.comparableConditionsAttested}
                onChange={(e) => setForm((prev) => ({ ...prev, comparableConditionsAttested: e.target.checked }))}
                className="mt-1 h-5 w-5 accent-[#800020] rounded shrink-0"
              />
              <span className="text-xs leading-relaxed text-[#2D3025]/85">
                {copy.comparableAttestationLabel}
              </span>
            </label>

            {isDuplicateDraft && (
              <label className="flex items-start gap-3 min-h-[44px] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="duplicate-reconfirm-checkbox"
                  checked={form.duplicateReconfirmed}
                  onChange={(e) => setForm((prev) => ({ ...prev, duplicateReconfirmed: e.target.checked }))}
                  className="mt-1 h-5 w-5 accent-[#800020] rounded shrink-0"
                />
                <span className="text-xs font-medium leading-relaxed text-[#800020]">
                  {copy.duplicateConfirmCheckbox}
                </span>
              </label>
            )}
          </div>

          {/* Live Anonymous Visitor Card Preview */}
          <div className="space-y-2">
            <div>
              <h5 className="font-serif text-sm font-semibold text-[#2D3025]">{copy.visitorPreviewTitle}</h5>
              <p className="text-xs text-[#2D3025]/70">{copy.visitorPreviewSubtitle}</p>
            </div>
            <PrivateEscapeAnonymousCardPreview card={formPreviewCard} language={lang} />
          </div>

          {/* Form Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveOffer(false)}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl border border-[#2D3025]/25 bg-white hover:bg-[#F3EFE6] text-sm font-medium text-[#2D3025] cursor-pointer disabled:opacity-50"
            >
              {copy.saveDraftBtn}
            </button>
            <button
              type="button"
              data-testid="private-escape-save-submit-btn"
              disabled={saving || !canCreateOrSubmit || !discountCalc.valid}
              onClick={() => void handleSaveOffer(true)}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-sm font-medium text-[#FAF9F5] cursor-pointer disabled:opacity-45"
            >
              {form.offerId ? copy.republishOfferBtn : copy.saveAndSubmitBtn}
            </button>
          </div>
        </div>
      )}

      {/* ANONYMOUS PREVIEW MODAL */}
      {previewOffer && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#2D3025]/55 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-md bg-[#FAF9F5] border border-[#2D3025]/20 rounded-2xl p-4 sm:p-5 space-y-3.5 my-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="font-serif text-base font-semibold text-[#2D3025]">
                  {copy.visitorPreviewTitle}
                </h4>
                <p className="text-xs text-[#2D3025]/70">{copy.visitorPreviewSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOffer(null)}
                aria-label={copy.cancelBtn}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#2D3025]/15 bg-white text-[#2D3025] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <PrivateEscapeAnonymousCardPreview card={previewOffer} language={lang} />
          </div>
        </div>
      )}

      {/* CLOSE / ARCHIVE CONFIRMATION MODAL */}
      {closeConfirmOffer && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#2D3025]/55 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-[#FAF9F5] border border-[#2D3025]/20 rounded-2xl p-5 space-y-4">
            <div className="space-y-1.5">
              <h4 className="font-serif text-lg font-semibold text-[#2D3025]">{copy.closeConfirmTitle}</h4>
              <p className="text-xs leading-relaxed text-[#2D3025]/80">{copy.closeConfirmBody}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setCloseConfirmOffer(null)}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-white text-xs font-medium text-[#2D3025] cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="button"
                data-testid="confirm-close-private-escape"
                onClick={() => void handleOfferAction(closeConfirmOffer, 'archive')}
                className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-xs font-medium text-[#FAF9F5] cursor-pointer"
              >
                {copy.closeConfirmAction}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
