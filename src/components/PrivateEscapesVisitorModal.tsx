/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — PRIVATE ESCAPES VISITOR MODAL (GATE 3C)
 *
 * Implements the strict 4-stage hospitality disclosure journey:
 *  - Stage 1 (Available Escapes): Anonymous recommendation cards using the
 *    approved universal luxury room/spa artwork, differentiated editorial
 *    descriptions, discount percentage (20%-80%), duration/occupancy, board,
 *    inclusions, dates, illustrative artwork disclaimer, and CTA. Zero prices,
 *    hotel identity, exact location, property photos, contacts, or references.
 *  - Stage 2 (Anonymous Inquiry): Zero registration, zero payment; locks
 *    immutable commercial snapshot on submission while keeping property
 *    identity, photos, prices, and contacts strictly locked.
 *  - Stage 3 (Positive Hotel Response): Reveals approved property identity,
 *    up to 4 property photos, regular price, preferential price, monetary
 *    saving, mandatory charges, cancellation conditions, facilities, and room
 *    categories. Stage 4 contacts and confidential reference remain withheld.
 *  - Stage 4 (Mutual Handshake): Releases direct reservation desk phone, email,
 *    website, instructions, and confidential reference with exact wording:
 *    "Introduction confirmed. Contact the property directly to complete your
 *    reservation." Never implies a confirmed booking.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  type ExperienceCategory,
  type PublicPrivateEscapeCardPreview,
  formatDateRangeCompact,
  formatMinorCurrency,
  getMacroRegionLabel,
  getPrivateEscapesCopy,
  normalizeSupportedLang,
} from '../lib/privateEscapesConfig';
import {
  type VisitorPrivateEscapeDisclosure,
  getPrivateEscapesVisitorCopy,
} from '../lib/privateEscapesVisitorCopy';
import {
  decideVisitorPrivateEscapeInquiry,
  markVisitorPrivateEscapeProposalRead,
  submitVisitorPrivateEscapeInquiry,
} from '../lib/privateEscapesApi';
import { isPrivateEscapesDevDemoEnabled } from '../lib/privateEscapesDemoAdapter';
import { PrivateEscapeAnonymousCardPreview } from './PrivateEscapeAnonymousCardPreview';
import {
  buildPrivateEscapeStage3SeenKey,
  isPrivateEscapeProposalUnread,
  markPrivateEscapeProposalSeenLocally,
} from '../lib/partnerBadgeStorage';

export interface PrivateEscapesVisitorModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: string;
  countryCode: string;
  offers: PublicPrivateEscapeCardPreview[];
  inquiries: VisitorPrivateEscapeDisclosure[];
  initialTab?: 'offers' | 'requests';
  initialInquiryId?: string | null;
  onDataChanged: () => void;
}

interface InquiryFormDraft {
  preferredName: string;
  privateContact: string;
  arrivalDate: string;
  adults: number;
  children: number;
  note: string;
}

export function PrivateEscapesVisitorModal({
  isOpen,
  onClose,
  language = 'en',
  countryCode,
  offers,
  inquiries,
  initialTab = 'offers',
  initialInquiryId = null,
  onDataChanged,
}: PrivateEscapesVisitorModalProps) {
  const lang = normalizeSupportedLang(language);
  const copy = getPrivateEscapesCopy(lang);
  const vCopy = getPrivateEscapesVisitorCopy(lang);

  const [activeTab, setActiveTab] = useState<'offers' | 'requests'>(initialTab);
  const [expandedOfferId, setExpandedOfferId] = useState<string | null>(null);
  const [formDraft, setFormDraft] = useState<InquiryFormDraft>({
    preferredName: '',
    privateContact: '',
    arrivalDate: '',
    adults: 2,
    children: 0,
    note: '',
  });
  const [submittingOfferId, setSubmittingOfferId] = useState<string | null>(null);
  const [decidingInquiryId, setDecidingInquiryId] = useState<string | null>(null);
  const [focusedInquiryId, setFocusedInquiryId] = useState<string | null>(initialInquiryId);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedRefId, setCopiedRefId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setExpandedOfferId(null);
    if (initialTab === 'requests' || (offers.length === 0 && inquiries.length > 0)) {
      setActiveTab('requests');
    } else {
      setActiveTab('offers');
    }
    setFocusedInquiryId(initialInquiryId || null);
    // Intentionally scoped to modal open / caller-directed tab changes so submitting
    // a new inquiry (incrementing inquiries.length) does not snap the user back to 'offers'.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTab, initialInquiryId]);

  useEffect(() => {
    if (isOpen && offers.length === 0 && inquiries.length > 0 && activeTab === 'offers') {
      setActiveTab('requests');
    }
  }, [isOpen, offers.length, inquiries.length, activeTab]);

  const markedReadIdsRef = useRef<Set<string>>(new Set());
  const activeCountryRef = useRef<string>(countryCode);
  activeCountryRef.current = countryCode;

  useEffect(() => {
    markedReadIdsRef.current.clear();
  }, [countryCode]);

  useEffect(() => {
    if (!isOpen || !focusedInquiryId || activeTab !== 'requests') return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`pe-visitor-inquiry-${focusedInquiryId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isOpen, focusedInquiryId, activeTab]);

  const handleExplicitViewStage3Proposal = async (inq: VisitorPrivateEscapeDisclosure) => {
    if (inq.disclosure_stage !== 'stage_3_proposal') return;
    const normalizedModalCountry = String(activeCountryRef.current || '').trim().toUpperCase();
    const normalizedInqCountry = String(inq.country_code || '').trim().toUpperCase();
    if (!normalizedModalCountry || (normalizedInqCountry && normalizedInqCountry !== normalizedModalCountry)) {
      return;
    }
    const seenKey = buildPrivateEscapeStage3SeenKey(inq);
    const dedupKey = seenKey || inq.inquiry_id;
    if (!isPrivateEscapeProposalUnread(inq) || markedReadIdsRef.current.has(dedupKey)) return;
    markedReadIdsRef.current.add(dedupKey);
    const res = await markVisitorPrivateEscapeProposalRead(inq.inquiry_id);
    if (res.success && String(activeCountryRef.current || '').trim().toUpperCase() === normalizedModalCountry) {
      // Mark locally seen ONLY after authoritative server read succeeds in the same country (honest offline)
      markPrivateEscapeProposalSeenLocally(inq);
    } else if (!res.success) {
      // Allow retry once connectivity returns; never fabricate read state offline
      markedReadIdsRef.current.delete(dedupKey);
    }
  };

  // AUD-020 / 3C-B3: NEVER bulk-mark all Stage 3 proposals read on tab open.
  // Only mark read when the visitor explicitly opens a specific focused Stage 3 proposal (e.g., from Planner row tap)
  // or taps an individual Stage 3 card inside the Requests tab.
  useEffect(() => {
    if (!isOpen || activeTab !== 'requests' || !focusedInquiryId) return;
    const target = inquiries.find(
      (inq) => inq.inquiry_id === focusedInquiryId && inq.disclosure_stage === 'stage_3_proposal'
    );
    if (target) {
      void handleExplicitViewStage3Proposal(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeTab, focusedInquiryId, inquiries]);

  if (!isOpen) return null;

  const isDevDemo = import.meta.env.DEV && isPrivateEscapesDevDemoEnabled();
  // Pending action count remains pending until visitor confirms or declines, even after read
  const pendingReviewCount = inquiries.filter((i) => i.disclosure_stage === 'stage_3_proposal').length;

  const openInquiryForm = (card: PublicPrivateEscapeCardPreview) => {
    setErrorMsg(null);
    if (expandedOfferId === card.offer_id) {
      setExpandedOfferId(null);
      return;
    }
    setFormDraft({
      preferredName: '',
      privateContact: '',
      arrivalDate: card.stay_window_start || '',
      adults: Math.max(1, card.occupancy_adults || 2),
      children: Math.max(0, card.occupancy_children || 0),
      note: '',
    });
    setExpandedOfferId(card.offer_id);
  };

  const handleSubmitInquiry = async (e: React.FormEvent, card: PublicPrivateEscapeCardPreview) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedName = formDraft.preferredName.trim();
    if (!trimmedName) {
      setErrorMsg(vCopy.nameRequiredError);
      return;
    }
    const trimmedContact = formDraft.privateContact.trim();
    if (!isDevDemo && !trimmedContact) {
      setErrorMsg(vCopy.contactRequiredError);
      return;
    }
    const chosenDate = formDraft.arrivalDate || card.stay_window_start;
    if (chosenDate < card.stay_window_start || chosenDate > card.stay_window_end) {
      setErrorMsg(vCopy.dateWindowError);
      return;
    }
    const isEmail = trimmedContact.includes('@');
    const maxAdults = Math.max(1, card.occupancy_adults || 2);
    const maxChildren = Math.max(0, card.occupancy_children || 0);
    setSubmittingOfferId(card.offer_id);
    const res = await submitVisitorPrivateEscapeInquiry({
      offerId: card.offer_id,
      countryCode,
      visitorPreferredName: trimmedName,
      visitorEmail: isEmail ? trimmedContact : undefined,
      visitorPhone: !isEmail && trimmedContact ? trimmedContact : undefined,
      preferredLanguage: lang,
      preferredArrivalDate: chosenDate,
      requestedAdults: Math.max(1, Math.min(maxAdults, formDraft.adults)),
      requestedChildren: Math.max(0, Math.min(maxChildren, formDraft.children)),
      visitorNote: formDraft.note.trim(),
      offerCard: card,
    });
    setSubmittingOfferId(null);
    if (!res.success) {
      setErrorMsg(res.error || 'Could not submit inquiry.');
      return;
    }
    setExpandedOfferId(null);
    setFocusedInquiryId(res.inquiry?.inquiry_id || null);
    onDataChanged();
    setActiveTab('requests');
  };

  const handleVisitorDecision = async (
    inquiryId: string,
    decision: 'confirm' | 'decline'
  ) => {
    setErrorMsg(null);
    setDecidingInquiryId(inquiryId);
    const res = await decideVisitorPrivateEscapeInquiry(inquiryId, decision);
    setDecidingInquiryId(null);
    if (!res.success) {
      setErrorMsg(res.error || 'Could not record your decision.');
      return;
    }
    setFocusedInquiryId(inquiryId);
    onDataChanged();
    if (decision === 'confirm') {
      window.setTimeout(() => {
        const handoffEl = document.querySelector(`[data-testid="pe-stage4-handoff-box-${inquiryId}"]`);
        if (handoffEl && typeof handoffEl.scrollIntoView === 'function') {
          handoffEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 120);
    }
  };

  const handleCopyRef = (inquiryId: string, refCode: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(refCode);
      }
      setCopiedRefId(inquiryId);
      window.setTimeout(() => {
        setCopiedRefId((cur) => (cur === inquiryId ? null : cur));
      }, 2200);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const stageBadgeFor = (inq: VisitorPrivateEscapeDisclosure): string => {
    switch (inq.disclosure_stage) {
      case 'locked_pre_response':
        return vCopy.stage2Badge;
      case 'stage_3_proposal':
        return vCopy.stage3Badge;
      case 'stage_4_confirmed':
        return vCopy.stage4Badge;
      case 'hotel_declined':
        return vCopy.declinedByHotelBadge;
      case 'visitor_declined':
        return vCopy.declinedByVisitorBadge;
      default:
        return vCopy.stage2Badge;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[720] flex items-end sm:items-center justify-center bg-[#1D1F19]/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={vCopy.modalTitle}
      data-testid="private-escapes-visitor-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[92vh] bg-[#FAF9F5] border border-[#2D3025]/15 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-[#2D3025]">
        {/* Sticky Editorial Modal Header */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[#2D3025]/12 bg-[#FAF9F5] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#800020]">
                {vCopy.modalEyebrow}
              </p>
              <h2 className="font-serif text-[22px] leading-tight font-semibold text-[#1D1F19] tracking-tight">
                {vCopy.modalTitle}
              </h2>
              <p className="text-[12.5px] leading-snug text-[#5A5950] mt-0.5">
                {vCopy.modalSubtitle}
              </p>
            </div>
            <button
              type="button"
              data-testid="private-escapes-modal-close"
              onClick={onClose}
              aria-label={vCopy.cancelBtn}
              className="min-h-[44px] min-w-[44px] -mr-1.5 -mt-1 flex items-center justify-center rounded-xl text-[#2D3025] hover:bg-[#2D3025]/8 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Two-Tab Switcher: Available Escapes | My Requests */}
          <div className="mt-3 flex items-center gap-5 border-b border-[#2D3025]/10">
            <button
              type="button"
              data-testid="pe-tab-offers"
              onClick={() => setActiveTab('offers')}
              className={`min-h-[44px] pb-2 text-[14px] font-sans font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === 'offers'
                  ? 'border-[#800020] text-[#1D1F19]'
                  : 'border-transparent text-[#5A5950] hover:text-[#1D1F19]'
              }`}
            >
              {vCopy.tabAvailable(offers.length)}
            </button>
            <button
              type="button"
              data-testid="pe-tab-requests"
              onClick={() => setActiveTab('requests')}
              className={`min-h-[44px] pb-2 text-[14px] font-sans font-medium border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === 'requests'
                  ? 'border-[#800020] text-[#1D1F19]'
                  : 'border-transparent text-[#5A5950] hover:text-[#1D1F19]'
              }`}
            >
              <span>{vCopy.tabMyRequests(inquiries.length)}</span>
              {pendingReviewCount > 0 && (
                <span
                  className="w-2 h-2 rounded-full bg-[#800020] shrink-0"
                  aria-label={vCopy.stage3Badge}
                />
              )}
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {/* Transparent DEV Demonstration Notice */}
          {isDevDemo && (
            <div
              data-testid="pe-visitor-demo-privacy-banner"
              className="px-3.5 py-2.5 rounded-xl bg-[#F3EFE6] border border-[#800020]/25 text-[11.5px] leading-relaxed text-[#2D3025]"
            >
              {vCopy.simulatedDemoPrivacyBanner}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-[#800020]/5 border border-[#800020]/30 text-xs text-[#800020]"
            >
              {errorMsg}
            </div>
          )}

          {/* TAB 1: AVAILABLE ANONYMOUS ESCAPES (STAGE 1) */}
          {activeTab === 'offers' && (
            <div className="space-y-3.5" data-testid="pe-visitor-offers-list">
              {offers.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-sm text-[#5A5950]">{vCopy.noActiveOffersNotice}</p>
                </div>
              ) : (
                <>
                  {/* Retained once at list level rather than repeated on every card */}
                  <p
                    data-testid="pe-visitor-disclosure-once"
                    className="text-[12px] leading-relaxed text-[#5A5950] italic px-0.5"
                  >
                    {copy.identityRevealedCaption}
                  </p>

                  {offers.map((card) => {
                    const isFormOpen = expandedOfferId === card.offer_id;

                    return (
                      <PrivateEscapeAnonymousCardPreview
                        key={card.offer_id}
                        card={card}
                        language={lang}
                        mode="visitor"
                        showDisclosureCaption={false}
                        cardTestId={`pe-visitor-offer-card-${card.offer_id}`}
                        ctaTestId={`pe-request-offer-${card.offer_id}`}
                        onRequestOffer={() => openInquiryForm(card)}
                      >
                        {/* STAGE 2: INLINE ANONYMOUS INQUIRY FORM */}
                        {isFormOpen && (
                          <form
                            data-testid={`pe-inquiry-form-${card.offer_id}`}
                            onSubmit={(e) => void handleSubmitInquiry(e, card)}
                            className="mt-3 pt-3.5 border-t border-[#2D3025]/12 space-y-3"
                          >
                            <div>
                              <h4 className="font-serif text-[16px] font-semibold text-[#1D1F19]">
                                {vCopy.inquiryFormHeading}
                              </h4>
                              <p className="text-[12px] leading-relaxed text-[#5A5950] mt-0.5">
                                {vCopy.inquiryFormNotice}
                              </p>
                            </div>

                            <div className="space-y-1">
                              <label
                                htmlFor={`pe-name-${card.offer_id}`}
                                className="block text-[12px] font-medium text-[#2D3025]"
                              >
                                {vCopy.preferredNameLabel}
                              </label>
                              <input
                                id={`pe-name-${card.offer_id}`}
                                data-testid="pe-inquiry-name-input"
                                type="text"
                                required
                                maxLength={80}
                                value={formDraft.preferredName}
                                onChange={(e) =>
                                  setFormDraft((prev) => ({ ...prev, preferredName: e.target.value }))
                                }
                                placeholder={vCopy.preferredNamePlaceholder}
                                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] text-[14px] text-[#1D1F19] focus:outline-none focus:border-[#800020]"
                              />
                            </div>

                            <div className="space-y-1">
                              <label
                                htmlFor={`pe-contact-${card.offer_id}`}
                                className="block text-[12px] font-medium text-[#2D3025]"
                              >
                                {vCopy.privateContactLabel}
                              </label>
                              <input
                                id={`pe-contact-${card.offer_id}`}
                                data-testid="pe-inquiry-contact-input"
                                type="text"
                                required={!isDevDemo}
                                maxLength={120}
                                value={formDraft.privateContact}
                                onChange={(e) =>
                                  setFormDraft((prev) => ({ ...prev, privateContact: e.target.value }))
                                }
                                placeholder={vCopy.privateContactPlaceholder}
                                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] text-[14px] text-[#1D1F19] focus:outline-none focus:border-[#800020]"
                              />
                              <p className="text-[11px] leading-snug text-[#5A5950]">
                                {vCopy.privateContactHint}
                              </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <div className="sm:col-span-1 space-y-1">
                                <label
                                  htmlFor={`pe-date-${card.offer_id}`}
                                  className="block text-[12px] font-medium text-[#2D3025]"
                                >
                                  {vCopy.preferredDateLabel}
                                </label>
                                <input
                                  id={`pe-date-${card.offer_id}`}
                                  data-testid="pe-inquiry-date-input"
                                  type="date"
                                  required
                                  min={card.stay_window_start}
                                  max={card.stay_window_end}
                                  value={formDraft.arrivalDate}
                                  onChange={(e) =>
                                    setFormDraft((prev) => ({ ...prev, arrivalDate: e.target.value }))
                                  }
                                  className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] text-[13.5px] text-[#1D1F19] focus:outline-none focus:border-[#800020]"
                                />
                              </div>

                              <div className="grid grid-cols-2 sm:col-span-2 gap-2.5">
                                <div className="space-y-1">
                                  <label
                                    htmlFor={`pe-adults-${card.offer_id}`}
                                    className="block text-[12px] font-medium text-[#2D3025]"
                                  >
                                    {vCopy.adultsLabel}
                                  </label>
                                  <input
                                    id={`pe-adults-${card.offer_id}`}
                                    type="number"
                                    min={1}
                                    max={Math.max(1, card.occupancy_adults || 2)}
                                    value={formDraft.adults}
                                    onChange={(e) => {
                                      const maxAdults = Math.max(1, card.occupancy_adults || 2);
                                      setFormDraft((prev) => ({
                                        ...prev,
                                        adults: Math.max(1, Math.min(maxAdults, Number(e.target.value) || 1)),
                                      }));
                                    }}
                                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] text-[14px] text-[#1D1F19]"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label
                                    htmlFor={`pe-children-${card.offer_id}`}
                                    className="block text-[12px] font-medium text-[#2D3025]"
                                  >
                                    {vCopy.childrenLabel}
                                  </label>
                                  <input
                                    id={`pe-children-${card.offer_id}`}
                                    type="number"
                                    min={0}
                                    max={Math.max(0, card.occupancy_children || 0)}
                                    disabled={(card.occupancy_children || 0) === 0}
                                    value={formDraft.children}
                                    onChange={(e) => {
                                      const maxChildren = Math.max(0, card.occupancy_children || 0);
                                      setFormDraft((prev) => ({
                                        ...prev,
                                        children: Math.max(0, Math.min(maxChildren, Number(e.target.value) || 0)),
                                      }));
                                    }}
                                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] text-[14px] text-[#1D1F19] disabled:opacity-55"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label
                                htmlFor={`pe-note-${card.offer_id}`}
                                className="block text-[12px] font-medium text-[#2D3025]"
                              >
                                {vCopy.optionalNoteLabel}
                              </label>
                              <textarea
                                id={`pe-note-${card.offer_id}`}
                                data-testid="pe-inquiry-note-input"
                                rows={2}
                                maxLength={256}
                                value={formDraft.note}
                                onChange={(e) =>
                                  setFormDraft((prev) => ({ ...prev, note: e.target.value }))
                                }
                                placeholder={vCopy.optionalNotePlaceholder}
                                className="w-full px-3 py-2 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] text-[13.5px] text-[#1D1F19] focus:outline-none focus:border-[#800020]"
                              />
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="submit"
                                data-testid="pe-submit-inquiry-btn"
                                disabled={submittingOfferId === card.offer_id}
                                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#1D1F19] hover:bg-[#2D3025] text-[#FAF9F5] text-[13.5px] font-medium disabled:opacity-50 cursor-pointer"
                              >
                                {vCopy.submitInquiryBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedOfferId(null)}
                                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#2D3025]/20 bg-white text-[13px] text-[#2D3025] cursor-pointer"
                              >
                                {vCopy.cancelBtn}
                              </button>
                            </div>
                          </form>
                        )}
                      </PrivateEscapeAnonymousCardPreview>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* TAB 2: MY PRIVATE ESCAPE REQUESTS (STAGES 2, 3 & 4) */}
          {activeTab === 'requests' && (
            <div className="space-y-4" data-testid="pe-visitor-inquiries-list">
              {inquiries.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-[#5A5950]">{vCopy.noActiveOffersNotice}</p>
                </div>
              ) : (
                inquiries.map((inq) => {
                  const expKey = inq.experience_category as ExperienceCategory;
                  const expTitle =
                    copy.experienceTitles[expKey] ||
                    copy.experienceCategories[expKey] ||
                    vCopy.modalTitle;
                  const regionLabel = getMacroRegionLabel(inq.country_code, inq.region_code, lang);
                  const dateRange = formatDateRangeCompact(
                    inq.stay_window_start,
                    inq.stay_window_end,
                    lang
                  );
                  const isBusy = decidingInquiryId === inq.inquiry_id;
                  const hasStage3Property = Boolean(inq.partner_name);
                  const hasStage4Handoff =
                    inq.disclosure_stage === 'stage_4_confirmed' &&
                    Boolean(
                      inq.contact_phone ||
                        inq.contact_email ||
                        inq.official_website ||
                        inq.confidential_reference ||
                        inq.reservation_instructions
                    );

                  return (
                    <article
                      key={inq.inquiry_id}
                      id={`pe-visitor-inquiry-${inq.inquiry_id}`}
                      data-testid={`pe-visitor-inquiry-card-${inq.inquiry_id}`}
                      data-disclosure-stage={inq.disclosure_stage}
                      onClick={() => {
                        if (inq.disclosure_stage === 'stage_3_proposal') {
                          void handleExplicitViewStage3Proposal(inq);
                        }
                      }}
                      className="bg-white border border-[#2D3025]/15 rounded-2xl p-4 space-y-3.5 shadow-[0_2px_10px_rgba(29,31,25,0.04)]"
                    >
                      {/* Stage Header */}
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#2D3025]/10">
                        <div className="min-w-0">
                          <p className="text-[11.5px] font-medium text-[#5A5950]">
                            {regionLabel} · {inq.discount_percent}%
                          </p>
                          <h3 className="font-serif text-[18px] font-semibold text-[#1D1F19] leading-snug">
                            {expTitle}
                          </h3>
                          <p className="text-[12px] text-[#5A5950] mt-0.5">
                            {inq.visitor_preferred_name} · {inq.preferred_arrival_date} ·{' '}
                            {inq.requested_adults} {vCopy.adultsLabel.toLowerCase()}
                            {inq.requested_children > 0
                              ? `, ${inq.requested_children} ${vCopy.childrenLabel.toLowerCase()}`
                              : ''}
                          </p>
                        </div>
                        <span
                          data-testid={`pe-inquiry-stage-label-${inq.inquiry_id}`}
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg shrink-0 ${
                            inq.disclosure_stage === 'stage_4_confirmed'
                              ? 'bg-[#2D3025] text-[#FAF9F5]'
                              : inq.disclosure_stage === 'stage_3_proposal'
                                ? 'bg-[#800020] text-[#FAF9F5]'
                                : 'bg-[#F3EFE6] text-[#2D3025]'
                          }`}
                        >
                          {stageBadgeFor(inq)}
                        </span>
                      </div>

                      {/* STAGE 2: STRICTLY LOCKED PRE-RESPONSE */}
                      {inq.disclosure_stage === 'locked_pre_response' && (
                        <div
                          data-testid={`pe-stage2-locked-box-${inq.inquiry_id}`}
                          className="px-3.5 py-3 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/12 space-y-1.5"
                        >
                          <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#1D1F19]">
                            <Lock className="w-4 h-4 text-[#800020] shrink-0" />
                            <span>{copy.privateSavingLine(inq.discount_percent)}</span>
                          </div>
                          <p className="text-[12.5px] font-medium text-[#1D1F19]">
                            {vCopy.stage2Title}
                          </p>
                          <p className="text-[12px] leading-relaxed text-[#5A5950]">
                            {vCopy.stage2LockedNotice}
                          </p>
                          <p className="text-[11.5px] text-[#5A5950]">
                            {dateRange}
                            {inq.visitor_note ? ` · “${inq.visitor_note}”` : ''}
                          </p>
                        </div>
                      )}

                      {/* DECLINED STATES */}
                      {inq.disclosure_stage === 'hotel_declined' && (
                        <p className="text-[12.5px] text-[#5A5950] px-3.5 py-3 rounded-xl bg-[#FAF9F5]">
                          {vCopy.declinedByHotelBody}
                        </p>
                      )}
                      {inq.disclosure_stage === 'visitor_declined' && (
                        <p className="text-[12.5px] text-[#5A5950] px-3.5 py-3 rounded-xl bg-[#FAF9F5]">
                          {vCopy.declinedByVisitorBody}
                        </p>
                      )}

                      {/* STAGE 4: DIRECT RESERVATION HANDOFF */}
                      {hasStage4Handoff && (
                        <div
                          data-testid={`pe-stage4-handoff-box-${inq.inquiry_id}`}
                          className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#800020]/35 space-y-3"
                        >
                          <div className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-5 h-5 text-[#800020] shrink-0 mt-0.5" />
                            <div className="space-y-1 min-w-0">
                              <p
                                data-testid={`pe-stage4-exact-headline-${inq.inquiry_id}`}
                                className="font-serif text-[16px] leading-snug font-semibold text-[#1D1F19]"
                              >
                                {vCopy.stage4HandoffHeadline}
                              </p>
                              <p className="text-[12px] leading-relaxed text-[#5A5950]">
                                {vCopy.stage4NotBookingNote}
                              </p>
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-[#800020]/15 space-y-2 text-[13px]">
                            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#800020]">
                              {vCopy.directReservationHeading}
                            </p>

                            {inq.confidential_reference && (
                              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#2D3025]/15">
                                <div className="min-w-0">
                                  <p className="text-[11px] text-[#5A5950]">
                                    {vCopy.confidentialRefLabel}
                                  </p>
                                  <p
                                    data-testid={`pe-stage4-ref-${inq.inquiry_id}`}
                                    className="font-mono text-[14px] font-semibold text-[#800020] break-all"
                                  >
                                    {inq.confidential_reference}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  data-testid={`pe-copy-ref-${inq.inquiry_id}`}
                                  onClick={() =>
                                    handleCopyRef(inq.inquiry_id, inq.confidential_reference || '')
                                  }
                                  className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] text-[12px] font-medium text-[#1D1F19] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                                >
                                  {copiedRefId === inq.inquiry_id ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#800020]" />
                                      <span>{vCopy.copiedLabel}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>{vCopy.copyRefBtn}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            )}

                            {inq.contact_phone && (
                              <a
                                href={`tel:${inq.contact_phone.replace(/\s+/g, '')}`}
                                data-testid={`pe-stage4-phone-${inq.inquiry_id}`}
                                className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#2D3025]/12 flex items-center gap-2.5 text-[#1D1F19] hover:border-[#800020]/40"
                              >
                                <Phone className="w-4 h-4 text-[#800020] shrink-0" />
                                <span className="min-w-0 break-all">
                                  <span className="block text-[11px] text-[#5A5950]">
                                    {vCopy.reservationPhoneLabel}
                                  </span>
                                  <span className="font-medium">{inq.contact_phone}</span>
                                </span>
                              </a>
                            )}

                            {inq.contact_email && (
                              <a
                                href={`mailto:${inq.contact_email}`}
                                data-testid={`pe-stage4-email-${inq.inquiry_id}`}
                                className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#2D3025]/12 flex items-center gap-2.5 text-[#1D1F19] hover:border-[#800020]/40"
                              >
                                <Mail className="w-4 h-4 text-[#800020] shrink-0" />
                                <span className="min-w-0 break-all">
                                  <span className="block text-[11px] text-[#5A5950]">
                                    {vCopy.reservationEmailLabel}
                                  </span>
                                  <span className="font-medium">{inq.contact_email}</span>
                                </span>
                              </a>
                            )}

                            {inq.official_website && (
                              <div
                                data-testid={`pe-stage4-website-${inq.inquiry_id}`}
                                className="px-3 py-2 rounded-xl bg-white border border-[#2D3025]/12 flex items-center gap-2.5 text-[#1D1F19]"
                              >
                                <Globe className="w-4 h-4 text-[#800020] shrink-0" />
                                <span className="min-w-0 break-all">
                                  <span className="block text-[11px] text-[#5A5950]">
                                    {vCopy.officialWebsiteLabel}
                                  </span>
                                  <span className="font-medium text-[12.5px]">
                                    {inq.official_website}
                                  </span>
                                </span>
                              </div>
                            )}

                            {inq.reservation_instructions && (
                              <div className="px-3 py-2.5 rounded-xl bg-white border border-[#2D3025]/12 space-y-1">
                                <p className="text-[11px] font-medium text-[#5A5950]">
                                  {vCopy.reservationInstructionsLabel}
                                </p>
                                <p className="text-[12.5px] leading-relaxed text-[#2D3025]">
                                  {inq.reservation_instructions}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* STAGE 3 (& PRESERVED IN STAGE 4): APPROVED PROPERTY IDENTITY + UP TO 4 PHOTOS */}
                      {hasStage3Property && (
                        <div
                          data-testid={`pe-stage3-property-${inq.inquiry_id}`}
                          className="space-y-2.5 pt-1"
                        >
                          <div className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-wider text-[#5A5950]">
                            <Building2 className="w-3.5 h-3.5 text-[#800020]" />
                            <span>{vCopy.propertyDetailsHeading}</span>
                          </div>

                          <div className="space-y-1">
                            <h4
                              data-testid={`pe-stage3-partner-name-${inq.inquiry_id}`}
                              className="font-serif text-[17px] font-semibold text-[#1D1F19]"
                            >
                              {inq.partner_name}
                            </h4>
                            <p className="text-[12px] text-[#5A5950]">
                              {inq.property_category
                                ? copy.propertyCategories[inq.property_category] ||
                                  inq.property_category
                                : ''}
                              {inq.star_classification
                                ? ` · ${copy.starClassifications[inq.star_classification] || inq.star_classification}`
                                : ''}
                            </p>
                            {inq.introduction && (
                              <p className="text-[13px] leading-relaxed text-[#3E4036] pt-1">
                                {inq.introduction}
                              </p>
                            )}
                          </div>

                          {inq.hotel_response_note && (
                            <div className="px-3 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/12 space-y-0.5">
                              <p className="text-[11px] font-medium text-[#5A5950]">
                                {vCopy.hotelNoteLabel}
                              </p>
                              <p className="text-[13px] text-[#1D1F19] leading-relaxed">
                                {inq.hotel_response_note}
                              </p>
                            </div>
                          )}

                          {/* Up to 4 Approved Property Photographs */}
                          {Array.isArray(inq.property_photos) && inq.property_photos.length > 0 && (
                            <div
                              data-testid={`pe-stage3-photos-${inq.inquiry_id}`}
                              className="grid grid-cols-2 gap-2"
                            >
                              {inq.property_photos.slice(0, 4).map((photoUrl, idx) => (
                                <figure
                                  key={`${inq.inquiry_id}-photo-${idx}`}
                                  className="rounded-xl overflow-hidden border border-[#2D3025]/12 bg-[#F4F1EA]"
                                >
                                  <img
                                    src={photoUrl}
                                    alt={`${inq.partner_name || 'Property'} ${idx + 1}`}
                                    referrerPolicy="no-referrer"
                                    className="w-full aspect-[4/3] object-cover block"
                                  />
                                </figure>
                              ))}
                            </div>
                          )}

                          {/* Room Categories & Facilities */}
                          {(inq.accommodation_categories.length > 0 || inq.facilities.length > 0) && (
                            <div className="space-y-1.5 text-[12px] text-[#3E4036]">
                              {inq.accommodation_categories.length > 0 && (
                                <p>
                                  <span className="font-medium text-[#1D1F19]">
                                    {vCopy.accommodationHeading}:{' '}
                                  </span>
                                  {inq.accommodation_categories.join(' · ')}
                                </p>
                              )}
                              {inq.facilities.length > 0 && (
                                <p>
                                  <span className="font-medium text-[#1D1F19]">
                                    {vCopy.facilitiesHeading}:{' '}
                                  </span>
                                  {inq.facilities
                                    .map((f) => copy.facilities[f] || f.replace(/_/g, ' '))
                                    .join(' · ')}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* STAGE 3 (& PRESERVED IN STAGE 4): IMMUTABLE COMMERCIAL SNAPSHOT */}
                      {inq.commercial_terms && (
                        <div
                          data-testid={`pe-stage3-terms-${inq.inquiry_id}`}
                          className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/12 space-y-2.5"
                        >
                          <div className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-wider text-[#5A5950]">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#800020]" />
                            <span>{vCopy.commercialTermsHeading}</span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-left">
                            <div>
                              <p className="text-[11px] text-[#5A5950]">{vCopy.regularPriceLabel}</p>
                              <p
                                data-testid={`pe-stage3-regular-price-${inq.inquiry_id}`}
                                className="text-[14px] font-medium text-[#5A5950] line-through tabular-nums"
                              >
                                {formatMinorCurrency(
                                  inq.commercial_terms.regular_price_minor,
                                  inq.commercial_terms.currency_code,
                                  lang
                                )}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-[#5A5950]">
                                {vCopy.preferentialPriceLabel}
                              </p>
                              <p
                                data-testid={`pe-stage3-pref-price-${inq.inquiry_id}`}
                                className="font-serif text-[16px] font-semibold text-[#1D1F19] tabular-nums"
                              >
                                {formatMinorCurrency(
                                  inq.commercial_terms.preferential_price_minor,
                                  inq.commercial_terms.currency_code,
                                  lang
                                )}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-[#5A5950]">{vCopy.yourSavingLabel}</p>
                              <p
                                data-testid={`pe-stage3-saving-${inq.inquiry_id}`}
                                className="font-serif text-[15px] font-semibold text-[#800020] tabular-nums"
                              >
                                {formatMinorCurrency(
                                  inq.commercial_terms.monetary_saving_minor,
                                  inq.commercial_terms.currency_code,
                                  lang
                                )}{' '}
                                ({inq.commercial_terms.discount_percent}%)
                              </p>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-[#2D3025]/10 space-y-1.5 text-[12px] text-[#3E4036]">
                            <p>
                              <span className="font-medium text-[#1D1F19]">
                                {vCopy.mandatoryChargesLabel}:{' '}
                              </span>
                              {inq.commercial_terms.mandatory_charges_summary}
                            </p>
                            <p>
                              <span className="font-medium text-[#1D1F19]">
                                {vCopy.cancellationLabel}:{' '}
                              </span>
                              {inq.commercial_terms.cancellation_conditions}
                            </p>
                            <p className="text-[11px] italic text-[#5A5950]">
                              {vCopy.snapshotPreservedNote}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* STAGE 3 ACTIONS: CONFIRM OR DECLINE (ONLY BEFORE STAGE 4) */}
                      {inq.disclosure_stage === 'stage_3_proposal' && (
                        <div className="space-y-2 pt-1">
                          <button
                            type="button"
                            data-testid={`pe-visitor-confirm-${inq.inquiry_id}`}
                            disabled={isBusy}
                            onClick={() => void handleVisitorDecision(inq.inquiry_id, 'confirm')}
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[13.5px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{vCopy.confirmHandshakeBtn}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`pe-visitor-decline-${inq.inquiry_id}`}
                            disabled={isBusy}
                            onClick={() => void handleVisitorDecision(inq.inquiry_id, 'decline')}
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#2D3025]/20 bg-white hover:bg-[#F3EFE6] text-[13px] font-medium text-[#2D3025] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>{vCopy.declineOfferBtn}</span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
