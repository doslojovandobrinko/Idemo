/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO STUDIO — PRIVATE ESCAPES GOVERNANCE PANEL (GATE 3B)
 *
 * Country-scoped Studio Admin review & governance interface:
 * - Offer approval queue with status filters (All / Pending review / Live / Paused)
 * - Side-by-side Anonymous Visitor Card Preview AND Confidential Pricing Comparison
 * - Mandatory explicit review checkboxes (Pricing Credibility + Anonymity) before Approve
 * - Approve / Return for correction / Suspend-Pause / Withdraw-Archive actions
 * - Country-scoped partner Private Escapes eligibility toggle
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Pause,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  type AdminPrivateEscapeOffer,
  type DerivedOfferDisplayState,
  type PublicPrivateEscapeCardPreview,
  formatDateRangeCompact,
  formatMinorCurrency,
  getMacroRegionLabel,
  getPrivateEscapesCopy,
  normalizeSupportedLang,
} from '../../lib/privateEscapesConfig';
import {
  type AdminPrivateEscapePartnerRow,
  fetchAdminPrivateEscapes,
  reviewAdminPrivateEscapeOffer,
  toggleCountryPrivateEscapesAdmin,
  togglePartnerPrivateEscapesPermissionAdmin,
} from '../../lib/privateEscapesApi';
import { PrivateEscapeAnonymousCardPreview } from '../PrivateEscapeAnonymousCardPreview';
import type { Partner } from '../../types';
import { getPartnerLifecycleState } from '../../lib/partnerLifecycleService';
import {
  PRIVATE_ESCAPES_DEMO_UPDATED_EVENT,
  UNO1_CANONICAL_UUID,
  UNO1_DEMO_COUNTRY_CODE,
  UNO1_DEMO_PARTNER_NAME,
  getDemoHospitalityState,
  isPrivateEscapesDevDemoEnabled,
  isUno1PartnerIdentifier,
  resetPrivateEscapesDemoStore,
} from '../../lib/privateEscapesDemoAdapter';

export interface StudioPrivateEscapesDemoState {
  offers: AdminPrivateEscapeOffer[];
  partners?: Array<{
    id: string;
    name: string;
    publicCode: string;
    isActive: boolean;
    canPublishPrivateEscapes: boolean;
  }>;
  initialFilter?: 'all' | 'pending' | 'live' | 'paused';
  precheckOfferId?: string;
}

interface StudioPrivateEscapesPanelProps {
  activeCountryCode: string;
  countryName?: string;
  language?: string;
  countryScopedPartners?: Partner[];
  onPartnerEligibilityUpdated?: (partnerId: string, allowed: boolean) => void;
  onOpenHospitalityVerification?: () => void;
  /** Strictly isolated in-memory demonstration state for visual approval captures */
  demoState?: StudioPrivateEscapesDemoState;
}

function deriveState(offer: AdminPrivateEscapeOffer): DerivedOfferDisplayState {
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

export function StudioPrivateEscapesPanel({
  activeCountryCode,
  countryName,
  language = 'en',
  countryScopedPartners = [],
  onPartnerEligibilityUpdated,
  onOpenHospitalityVerification,
  demoState,
}: StudioPrivateEscapesPanelProps) {
  const lang = normalizeSupportedLang(language);
  const copy = getPrivateEscapesCopy(lang);
  const cc = String(activeCountryCode || 'RS').toUpperCase();

  const [offers, setOffers] = useState<AdminPrivateEscapeOffer[]>(demoState?.offers || []);
  const [serverPartners, setServerPartners] = useState<AdminPrivateEscapePartnerRow[]>([]);
  const [loading, setLoading] = useState(!demoState);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'live' | 'paused'>(
    demoState?.initialFilter || 'all'
  );
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);
  const [busyPartnerId, setBusyPartnerId] = useState<string | null>(null);
  const [partnerToggleErrors, setPartnerToggleErrors] = useState<Record<string, string>>({});
  const [countryEnabled, setCountryEnabled] = useState<boolean | null>(demoState ? true : null);
  const [busyCountryToggle, setBusyCountryToggle] = useState(false);

  // Per-offer mandatory Studio verification checkboxes & review notes
  const [pricingChecks, setPricingChecks] = useState<Record<string, boolean>>(() =>
    demoState?.precheckOfferId ? { [demoState.precheckOfferId]: true } : {}
  );
  const [anonymityChecks, setAnonymityChecks] = useState<Record<string, boolean>>(() =>
    demoState?.precheckOfferId ? { [demoState.precheckOfferId]: true } : {}
  );
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const loadOffers = useCallback(async () => {
    if (demoState) return;
    setLoading(true);
    setErrorMsg(null);
    const res = await fetchAdminPrivateEscapes(cc);
    if (res.success) {
      setOffers(res.offers);
      setServerPartners(res.partners);
      setCountryEnabled(
        typeof res.countryPrivateEscapesEnabled === 'boolean'
          ? res.countryPrivateEscapesEnabled
          : null
      );
    } else {
      setErrorMsg(res.error || 'Could not load Private Escapes review queue.');
    }
    setLoading(false);
  }, [cc, demoState]);

  const isDevDemoRs =
    import.meta.env.DEV &&
    !demoState &&
    isPrivateEscapesDevDemoEnabled() &&
    cc === UNO1_DEMO_COUNTRY_CODE;
  const [demoRefreshTick, setDemoRefreshTick] = useState(0);

  useEffect(() => {
    if (!demoState) {
      void loadOffers();
    }
  }, [demoState, loadOffers]);

  useEffect(() => {
    if (!import.meta.env.DEV || !isDevDemoRs || typeof window === 'undefined') return;
    const onDemoUpdated = () => {
      setDemoRefreshTick((t) => t + 1);
      void loadOffers();
    };
    window.addEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, onDemoUpdated);
    return () => window.removeEventListener(PRIVATE_ESCAPES_DEMO_UPDATED_EVENT, onDemoUpdated);
  }, [isDevDemoRs, loadOffers]);

  const filteredOffers = useMemo(() => {
    return offers.filter((offer) => {
      const st = deriveState(offer);
      const modState = offer.studio_moderation_state ?? 'none';
      if (filter === 'pending') {
        return (
          st === 'pending_approval' ||
          ((st === 'live' || st === 'scheduled') && !offer.pricing_credibility_verified && modState === 'none')
        );
      }
      if (filter === 'live') return (st === 'live' || st === 'scheduled') && modState === 'none';
      if (filter === 'paused') return st === 'paused' || modState === 'suspended_by_studio';
      return true;
    });
  }, [offers, filter]);

  const handleReviewDecision = async (
    offer: AdminPrivateEscapeOffer,
    decision: 'audit_verify' | 'request_changes' | 'suspend' | 'lift_suspension' | 'withdraw'
  ) => {
    setErrorMsg(null);
    setFeedbackMsg(null);

    const pricingOk = Boolean(pricingChecks[offer.id]);
    const anonOk = Boolean(anonymityChecks[offer.id]);
    const note = (reviewNotes[offer.id] || '').trim();

    if (decision === 'audit_verify' && (!pricingOk || !anonOk)) {
      setErrorMsg('Confirm both pricing credibility and anonymous card checks before recording Studio audit.');
      return;
    }
    if ((decision === 'request_changes' || decision === 'suspend') && note.length < 4) {
      setErrorMsg(
        decision === 'suspend'
          ? 'Enter a moderation reason (minimum 4 characters) before suspending an offer.'
          : 'Enter an editorial review note before returning an offer for correction.'
      );
      return;
    }

    if (demoState) {
      setFeedbackMsg(`Demo decision recorded: ${decision}`);
      return;
    }

    setBusyOfferId(offer.id);
    try {
      const res = await reviewAdminPrivateEscapeOffer({
        offerId: offer.id,
        decision,
        pricingCredibilityVerified: pricingOk,
        anonymityVerified: anonOk,
        reviewNotes: note || undefined,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Could not complete offer oversight action.');
        return;
      }
      setFeedbackMsg(
        decision === 'audit_verify'
          ? 'Retrospective pricing & anonymity audit recorded.'
          : decision === 'request_changes'
            ? 'Returned to partner for correction.'
            : decision === 'suspend'
              ? 'Offer suspended by Studio. Partner cannot resume or edit until suspension is lifted.'
              : decision === 'lift_suspension'
                ? 'Studio suspension lifted. Partner may now resume or edit this offer.'
                : 'Offer permanently withdrawn by Studio.'
      );
      await loadOffers();
    } finally {
      setBusyOfferId(null);
    }
  };

  const handleToggleEligibility = async (partnerId: string, publicCode: string | undefined, nextAllowed: boolean) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setPartnerToggleErrors((prev) => {
      const next = { ...prev };
      delete next[partnerId];
      return next;
    });
    if (demoState) return;

    setBusyPartnerId(partnerId);
    try {
      const res = await togglePartnerPrivateEscapesPermissionAdmin({
        partnerId,
        publicCode,
        allowed: nextAllowed,
      });
      if (!res.success || typeof res.canPublishPrivateEscapes !== 'boolean') {
        const err = res.error || 'Could not update partner eligibility.';
        setPartnerToggleErrors((prev) => ({ ...prev, [partnerId]: err }));
        return;
      }
      const persisted = res.canPublishPrivateEscapes;
      setServerPartners((prev) =>
        prev.map((sp) => {
          const spId = String(sp.id || '').toLowerCase();
          const spCode = String(sp.public_code || '').toLowerCase();
          const targetId = partnerId.toLowerCase();
          const targetCode = String(publicCode || '').toLowerCase();
          if (spId === targetId || (targetCode && spCode === targetCode)) {
            return { ...sp, can_publish_private_escapes: persisted };
          }
          return sp;
        })
      );
      onPartnerEligibilityUpdated?.(partnerId, persisted);
      setFeedbackMsg(
        persisted
          ? 'Private Escapes eligibility granted.'
          : 'Private Escapes eligibility revoked.'
      );
    } finally {
      setBusyPartnerId(null);
    }
  };

  const handleToggleCountryActivation = async () => {
    if (demoState || isDevDemoRs || countryEnabled === null) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    setBusyCountryToggle(true);
    try {
      const nextEnabled = !countryEnabled;
      const res = await toggleCountryPrivateEscapesAdmin({
        countryCode: cc,
        enabled: nextEnabled,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Could not update country Private Escapes activation.');
        return;
      }
      const resolvedEnabled = Boolean(res.enabled);
      setCountryEnabled(resolvedEnabled);
      setFeedbackMsg(
        resolvedEnabled
          ? `Private Escapes activated for ${countryName || cc} (${cc}).`
          : `Private Escapes deactivated for ${countryName || cc} (${cc}).`
      );
    } finally {
      setBusyCountryToggle(false);
    }
  };

  const eligibilityRows = useMemo(() => {
    if (demoState?.partners) return demoState.partners;

    // Prefer authoritative Supabase country-scoped partners when loaded (preserves exact state after refresh)
    if (!isDevDemoRs && serverPartners.length > 0) {
      return serverPartners.map((sp) => ({
        id: sp.id,
        name: sp.name || sp.public_code || sp.id,
        publicCode: sp.public_code || sp.id,
        isActive: String(sp.status || '').toLowerCase() === 'active',
        canPublishPrivateEscapes: Boolean(sp.can_publish_private_escapes),
      }));
    }

    const baseRows = countryScopedPartners.map((p) => {
      const st = getPartnerLifecycleState(p);
      const isUno1 =
        import.meta.env.DEV &&
        (isUno1PartnerIdentifier(p.id) || isUno1PartnerIdentifier(p.publicCode));
      const demoCanPublish =
        import.meta.env.DEV && isDevDemoRs && isUno1
          ? getDemoHospitalityState().canPublishPrivateEscapes
          : null;
      return {
        id: p.id,
        name: p.nameEn || p.nameSr || p.id,
        publicCode: p.publicCode || p.id,
        isActive: import.meta.env.DEV && isDevDemoRs && isUno1 ? true : st.isActive,
        canPublishPrivateEscapes:
          demoCanPublish !== null
            ? demoCanPublish
            : Boolean((p as Partner & { canPublishPrivateEscapes?: boolean }).canPublishPrivateEscapes),
      };
    });
    if (
      import.meta.env.DEV &&
      isDevDemoRs &&
      !baseRows.some((r) => isUno1PartnerIdentifier(r.id) || isUno1PartnerIdentifier(r.publicCode))
    ) {
      baseRows.unshift({
        id: UNO1_CANONICAL_UUID,
        name: UNO1_DEMO_PARTNER_NAME,
        publicCode: 'UNO1',
        isActive: true,
        canPublishPrivateEscapes: getDemoHospitalityState().canPublishPrivateEscapes,
      });
    }
    return baseRows;
  }, [demoState?.partners, serverPartners, countryScopedPartners, isDevDemoRs, demoRefreshTick]);

  return (
    <div
      data-testid="studio-private-escapes-panel"
      className="space-y-5 text-[#2D3025] bg-[#FAF9F5] rounded-2xl p-3 sm:p-5 border border-[#2D3025]/12"
    >
      {/* Header */}
      {import.meta.env.DEV && isDevDemoRs && (
        <div
          data-testid="studio-private-escapes-demo-banner"
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#F3EFE6] border border-[#800020]/25 text-xs text-[#2D3025]"
        >
          <span>
            <strong className="text-[#800020]">DEV DEMO MODE (RS)</strong> · Showing isolated local UNO1 Private Escapes offers. Zero live Supabase writes.
          </span>
          <button
            type="button"
            data-testid="reset-studio-private-escapes-demo-btn"
            onClick={() => {
              if (!import.meta.env.DEV) return;
              resetPrivateEscapesDemoStore();
              setErrorMsg(null);
              setFeedbackMsg('Demonstration hotel portfolio and 3 test offers reset to initial state.');
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#800020]/30 text-[#800020] font-medium hover:bg-[#800020]/5 cursor-pointer"
          >
            Reset demo data
          </button>
        </div>
      )}
      <div className="bg-white border border-[#2D3025]/12 rounded-2xl p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-medium text-[#800020]">
            {countryName ? `${countryName} (${cc})` : cc} · {copy.studioTabTitle}
          </p>
          <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#2D3025]">
            {copy.studioHeading}
          </h2>
          <p className="text-xs leading-relaxed text-[#2D3025]/70">{copy.studioSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenHospitalityVerification && (
            <button
              type="button"
              data-testid="studio-pe-open-hospitality-review-btn"
              onClick={onOpenHospitalityVerification}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#800020]/25 bg-[#FAF9F5] hover:bg-[#800020]/5 text-xs font-medium text-[#800020] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Hospitality Verification Queue</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadOffers()}
            disabled={loading}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#2D3025]/15 bg-[#FAF9F5] hover:bg-[#F1ECE2] text-xs font-medium text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{copy.refreshBtn}</span>
          </button>
        </div>
      </div>

      {/* Country Activation Governance Bar */}
      <div
        data-testid="studio-pe-country-activation"
        className="bg-white border border-[#2D3025]/12 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-medium text-[#2D3025]">
            {countryName ? `${countryName} (${cc})` : cc} · Private Escapes Availability
          </p>
          <p className="text-[11.5px] text-[#2D3025]/70">
            {countryEnabled === null
              ? 'Loading country activation status…'
              : countryEnabled
                ? 'Active for this country. Published hospitality offers from verified partners are eligible for public discovery.'
                : 'Inactive for this country. Public Private Escapes remain hidden until activated by SuperAdmin.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            data-testid="studio-pe-country-status-badge"
            className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
              countryEnabled
                ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                : 'bg-[#FAF9F5] text-[#800020] border-[#800020]/30'
            }`}
          >
            {countryEnabled === null ? '…' : countryEnabled ? 'Active' : 'Inactive'}
          </span>
          {!demoState && !isDevDemoRs && countryEnabled !== null && (
            <button
              type="button"
              data-testid="studio-pe-toggle-country-btn"
              disabled={busyCountryToggle}
              onClick={() => void handleToggleCountryActivation()}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] hover:bg-[#F1ECE2] text-xs font-medium text-[#2D3025] cursor-pointer disabled:opacity-50"
            >
              {busyCountryToggle
                ? '…'
                : countryEnabled
                  ? 'Deactivate Country'
                  : 'Activate Country'}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-[#800020]/5 border border-[#800020]/25 text-xs text-[#800020] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {feedbackMsg && (
        <div className="px-4 py-3 rounded-xl bg-white border border-[#2D3025]/20 text-xs text-[#2D3025] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#800020] shrink-0 mt-0.5" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Offer Review Queue */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h3 className="font-serif text-base font-semibold text-[#2D3025]">
            {copy.studioOfferQueueHeading} ({filteredOffers.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', copy.studioFilterAll],
                ['pending', copy.studioFilterPending],
                ['live', copy.studioFilterLive],
                ['paused', copy.studioFilterPaused],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                  filter === key
                    ? 'bg-[#800020] text-[#FAF9F5] border-[#800020]'
                    : 'bg-white text-[#2D3025] border-[#2D3025]/15 hover:border-[#800020]/40'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredOffers.length === 0 ? (
          <div className="bg-white border border-[#2D3025]/12 rounded-2xl p-5 text-xs text-[#2D3025]/70">
            {copy.studioNoOffers}
          </div>
        ) : (
          filteredOffers.map((offer) => {
            const state = deriveState(offer);
            const busy = busyOfferId === offer.id;
            const pricingOk = Boolean(pricingChecks[offer.id]);
            const anonOk = Boolean(anonymityChecks[offer.id]);
            const noteVal = reviewNotes[offer.id] ?? offer.review_notes ?? '';

            const stage1Preview: PublicPrivateEscapeCardPreview = offer.stage_1_public_preview ||
              offer.public_card_preview || {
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

            const regionLabel = getMacroRegionLabel(offer.country_code, offer.region_code, lang);
            const stayRange = formatDateRangeCompact(offer.stay_window_start, offer.stay_window_end, lang);
            const modState = offer.studio_moderation_state ?? 'none';
            const isStudioSuspended = modState === 'suspended_by_studio';
            const isStudioWithdrawn = modState === 'withdrawn_by_studio';
            const statusBadgeLabel = isStudioSuspended
              ? copy.studioSuspendedBadge
              : isStudioWithdrawn
                ? copy.studioWithdrawnBadge
                : copy.statuses[state];

            return (
              <article
                key={offer.id}
                data-testid={`studio-private-escape-card-${offer.id}`}
                data-moderation-state={modState}
                className="bg-white border border-[#2D3025]/15 rounded-2xl p-4 sm:p-5 space-y-4"
              >
                {/* Offer Meta Header */}
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#2D3025]/10">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs text-[#2D3025]/65">
                      {offer.partners?.name || offer.partner_id}
                      {offer.partners?.public_code ? ` · ${offer.partners.public_code}` : ''}
                      {' · '}
                      {offer.public_code}
                    </p>
                    <h4 className="font-serif text-base font-semibold text-[#2D3025]">
                      {copy.experienceTitles[offer.experience_category] || offer.experience_category}
                    </h4>
                    {offer.private_label && (
                      <p className="text-xs font-medium text-[#800020]/85">{offer.private_label}</p>
                    )}
                    <p className="text-xs text-[#2D3025]/70">
                      {regionLabel} · {stayRange}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#800020] bg-[#FAF9F5] border border-[#800020]/25 px-3 py-1 rounded-lg">
                      {statusBadgeLabel}
                    </span>
                    {!isStudioWithdrawn && (state === 'live' || state === 'scheduled') && (
                      <span className="text-[11px] font-medium text-[#2D3025]/80 bg-[#FAF9F5] border border-[#2D3025]/15 px-2.5 py-1 rounded-lg">
                        {offer.pricing_credibility_verified
                          ? copy.studioAuditedBadge
                          : copy.studioDirectPublishedBadge}
                      </span>
                    )}
                  </div>
                </div>

                {/* Side-by-side: Confidential Pricing Comparison + Anonymous Visitor Card Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Confidential Pricing Comparison */}
                  <div
                    data-testid={`studio-confidential-pricing-${offer.id}`}
                    className="bg-[#FAF9F5] border border-[#2D3025]/12 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2 pb-2 border-b border-[#2D3025]/10">
                      <ShieldCheck className="w-4 h-4 text-[#800020] shrink-0" />
                      <h5 className="font-serif text-sm font-semibold text-[#2D3025]">
                        {copy.studioConfidentialPricingTitle}
                      </h5>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="block text-[#2D3025]/65">{copy.studioRegularPrice}</span>
                        <span className="font-semibold text-[#2D3025] tabular-nums">
                          {formatMinorCurrency(offer.regular_price_minor, offer.currency_code, lang)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#2D3025]/65">{copy.studioPreferentialPrice}</span>
                        <span className="font-semibold text-[#2D3025] tabular-nums">
                          {formatMinorCurrency(offer.preferential_price_minor, offer.currency_code, lang)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#2D3025]/65">{copy.studioMonetarySaving}</span>
                        <span className="font-semibold text-[#2D3025] tabular-nums">
                          {formatMinorCurrency(offer.monetary_saving_minor, offer.currency_code, lang)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#2D3025]/65">{copy.studioDisplayedDiscount}</span>
                        <span className="font-serif text-base font-semibold text-[#800020] tabular-nums">
                          {offer.discount_percent}%
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#2D3025]/10 text-xs">
                      <div>
                        <span className="block text-[#2D3025]/65 font-medium">
                          {copy.studioReferenceSubstantiation}
                        </span>
                        <p className="text-[#2D3025] mt-0.5 leading-relaxed">
                          {offer.reference_price_basis}
                        </p>
                      </div>
                      <div>
                        <span className="block text-[#2D3025]/65 font-medium">{copy.studioMandatoryCharges}</span>
                        <p className="text-[#2D3025] mt-0.5">{offer.mandatory_charges_summary}</p>
                      </div>
                      <div>
                        <span className="block text-[#2D3025]/65 font-medium">{copy.studioCancellation}</span>
                        <p className="text-[#2D3025] mt-0.5">{offer.cancellation_conditions}</p>
                      </div>
                      <div>
                        <span className="block text-[#2D3025]/65 font-medium">{copy.studioInternalRef}</span>
                        <p className="font-mono text-[#2D3025] mt-0.5">{offer.internal_hotel_ref}</p>
                      </div>
                    </div>
                  </div>

                  {/* Exact Anonymous Visitor Preview */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#2D3025]">{copy.visitorPreviewTitle}</p>
                    <PrivateEscapeAnonymousCardPreview card={stage1Preview} language={lang} compact />
                  </div>
                </div>

                {/* Retrospective Studio Audit & Moderation Controls */}
                {state !== 'archived' && !isStudioWithdrawn && (
                  <div className="pt-3 border-t border-[#2D3025]/10 space-y-3">
                    {!offer.pricing_credibility_verified &&
                      (state === 'live' || state === 'scheduled' || state === 'pending_approval') && (
                        <div className="space-y-2">
                          <label className="flex items-start gap-2.5 min-h-[40px] cursor-pointer">
                            <input
                              type="checkbox"
                              data-testid={`studio-check-pricing-${offer.id}`}
                              checked={pricingOk}
                              onChange={(e) =>
                                setPricingChecks((prev) => ({ ...prev, [offer.id]: e.target.checked }))
                              }
                              className="mt-0.5 h-5 w-5 accent-[#800020] rounded shrink-0"
                            />
                            <span className="text-xs text-[#2D3025] leading-snug">
                              {copy.studioCheckPricingCredibility}
                            </span>
                          </label>

                          <label className="flex items-start gap-2.5 min-h-[40px] cursor-pointer">
                            <input
                              type="checkbox"
                              data-testid={`studio-check-anonymity-${offer.id}`}
                              checked={anonOk}
                              onChange={(e) =>
                                setAnonymityChecks((prev) => ({ ...prev, [offer.id]: e.target.checked }))
                              }
                              className="mt-0.5 h-5 w-5 accent-[#800020] rounded shrink-0"
                            />
                            <span className="text-xs text-[#2D3025] leading-snug">
                              {copy.studioCheckAnonymity}
                            </span>
                          </label>
                        </div>
                      )}

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#2D3025]/75">
                        {copy.studioReviewNoteLabel}
                      </label>
                      <input
                        type="text"
                        data-testid={`studio-review-note-${offer.id}`}
                        value={noteVal}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [offer.id]: e.target.value }))
                        }
                        placeholder="Optional audit note or required moderation reason (min 4 chars for Suspend)..."
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-xs text-[#2D3025]"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {!offer.pricing_credibility_verified &&
                        (state === 'live' || state === 'scheduled' || state === 'pending_approval') && (
                          <button
                            type="button"
                            data-testid={`studio-approve-offer-${offer.id}`}
                            disabled={busy || !pricingOk || !anonOk}
                            onClick={() => void handleReviewDecision(offer, 'audit_verify')}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{copy.studioApproveBtn}</span>
                          </button>
                        )}

                      {state === 'pending_approval' && (
                        <button
                          type="button"
                          data-testid={`studio-return-offer-${offer.id}`}
                          disabled={busy}
                          onClick={() => void handleReviewDecision(offer, 'request_changes')}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#2D3025]/25 bg-white hover:bg-[#FAF9F5] text-xs font-medium text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{copy.studioReturnBtn}</span>
                        </button>
                      )}

                      {!isStudioSuspended && (state === 'live' || state === 'scheduled' || state === 'paused') && (
                        <button
                          type="button"
                          data-testid={`studio-suspend-offer-${offer.id}`}
                          disabled={busy}
                          onClick={() => void handleReviewDecision(offer, 'suspend')}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#2D3025] hover:bg-[#1E2019] text-[#FAF9F5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          <span>{copy.studioPauseBtn}</span>
                        </button>
                      )}

                      {isStudioSuspended && (
                        <button
                          type="button"
                          data-testid={`studio-lift-suspension-${offer.id}`}
                          disabled={busy}
                          onClick={() => void handleReviewDecision(offer, 'lift_suspension')}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#2D3025] hover:bg-[#1E2019] text-[#FAF9F5] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{copy.studioLiftSuspensionBtn}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`studio-withdraw-offer-${offer.id}`}
                        disabled={busy}
                        onClick={() => void handleReviewDecision(offer, 'withdraw')}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#800020]/30 bg-white hover:bg-[#800020]/5 text-xs font-medium text-[#800020] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{copy.studioWithdrawBtn}</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Country-Scoped Hospitality Eligibility Toggles */}
      {eligibilityRows.length > 0 && (
        <div className="bg-white border border-[#2D3025]/12 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="border-b border-[#2D3025]/10 pb-2.5">
            <h3 className="font-serif text-base font-semibold text-[#2D3025]">
              {copy.studioEligibilityHeading} ({eligibilityRows.length})
            </h3>
            <p className="text-xs text-[#2D3025]/70 mt-0.5">{copy.studioEligibilityDesc}</p>
          </div>

          <div className="divide-y divide-[#2D3025]/10">
            {eligibilityRows.slice(0, 25).map((row) => {
              const busy = busyPartnerId === row.id;
              const rowError = partnerToggleErrors[row.id];
              return (
                <div
                  key={row.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#2D3025] truncate">{row.name}</p>
                    <p className="text-xs text-[#2D3025]/60">
                      {row.publicCode} · {row.isActive ? 'Active' : 'Inactive'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                    {rowError && (
                      <span
                        role="alert"
                        className="max-w-[240px] text-[11px] font-mono font-medium text-[#800020] bg-[#FDF2F2] border border-[#F5C2C7] rounded-lg px-2.5 py-1 leading-snug"
                      >
                        {rowError}
                      </span>
                    )}
                    <div className="flex flex-col items-end gap-0.5">
                      <button
                        type="button"
                        title={
                          row.canPublishPrivateEscapes
                            ? 'Click to revoke Private Escapes access'
                            : 'Grant Private Escapes access'
                        }
                        disabled={busy || (!row.canPublishPrivateEscapes && !row.isActive)}
                        onClick={() => void handleToggleEligibility(row.id, row.publicCode, !row.canPublishPrivateEscapes)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-mono text-[11px] font-bold uppercase tracking-wide transition-colors cursor-pointer disabled:opacity-45 ${
                          row.canPublishPrivateEscapes
                            ? 'bg-[#2E7D32] hover:bg-[#1B5E20] text-white'
                            : 'bg-[#23251E] hover:bg-[#34372D] text-white'
                        }`}
                      >
                        {busy
                          ? 'SAVING…'
                          : row.canPublishPrivateEscapes
                            ? 'GRANTED ✓'
                            : 'GRANT ACCESS'}
                      </button>
                      {row.canPublishPrivateEscapes && !busy && (
                        <span className="text-[10px] font-mono text-[#6B6A60]">Click to revoke</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
