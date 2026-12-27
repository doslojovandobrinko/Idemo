import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ConfirmedPartnerIntroContact,
  fetchConfirmedPartnerIntroduction,
  fetchVisitorPersonalRequestStatus,
  getPersonalRequestsUiCopy,
  getStoredVisitorPersonalRequestsForCountry,
  performVisitorPersonalRequestAction,
  selectPersonalRequestProposal,
  StoredVisitorPersonalRequestRef,
  VisitorPersonalRequestStatus,
} from '../lib/personalRequestsApi';
import { CompanionHelpButton } from './travellersCompanion/CompanionHelpButton';
import { markWhiteboardRepliesSeen } from '../lib/partnerBadgeStorage';

interface PersonalRequestPlannerSectionProps {
  language: string;
  countryCode: string;
  onCreateNew?: () => void;
  showCreateButton?: boolean;
  placement?: 'top' | 'discreet';
}

export const PersonalRequestPlannerSection: React.FC<PersonalRequestPlannerSectionProps> = ({
  language,
  countryCode,
  onCreateNew,
  showCreateButton = false,
  placement,
}) => {
  const copy = useMemo(() => getPersonalRequestsUiCopy(language), [language]);
  const [refs, setRefs] = useState<StoredVisitorPersonalRequestRef[]>([]);
  const [activeRef, setActiveRef] = useState<StoredVisitorPersonalRequestRef | null>(null);
  const [statusData, setStatusData] = useState<VisitorPersonalRequestStatus | null>(null);
  const [confirmedContact, setConfirmedContact] = useState<ConfirmedPartnerIntroContact | null>(null);
  const [contactPendingMsg, setContactPendingMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSeqRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);
  const activeRequestIdRef = useRef<string | null>(null);
  const activeCountryRef = useRef<string>(countryCode);
  activeCountryRef.current = countryCode;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      loadSeqRef.current += 1;
    };
  }, []);

  const closeActiveRef = useCallback(() => {
    loadSeqRef.current += 1;
    activeRequestIdRef.current = null;
    setActiveRef(null);
    setLoading(false);
  }, []);

  const reloadRefs = useCallback(() => {
    setRefs(getStoredVisitorPersonalRequestsForCountry(countryCode));
  }, [countryCode]);

  useEffect(() => {
    // 3C-B5: Invalidate any in-flight request load and clear previous-country sheet on country switch
    loadSeqRef.current += 1;
    activeRequestIdRef.current = null;
    setActiveRef(null);
    setStatusData(null);
    setConfirmedContact(null);
    setContactPendingMsg(null);
    setErrorMsg(null);
    setLoading(false);
    reloadRefs();
  }, [reloadRefs]);

  const loadRequestDetails = useCallback(async (ref: StoredVisitorPersonalRequestRef) => {
    const reqSeq = ++loadSeqRef.current;
    activeRequestIdRef.current = ref.requestId;
    const expectedCountry = String(ref.countryCode || activeCountryRef.current || '').trim().toUpperCase();
    setLoading(true);
    setErrorMsg(null);
    setConfirmedContact(null);
    setContactPendingMsg(null);
    try {
      const res = await fetchVisitorPersonalRequestStatus(ref.requestId, ref.rawToken);
      if (
        !mountedRef.current ||
        loadSeqRef.current !== reqSeq ||
        activeRequestIdRef.current !== ref.requestId
      ) {
        return;
      }
      setStatusData(res);
      if (res.success && Array.isArray(res.proposals) && res.proposals.length > 0) {
        // Mark ONLY the specifically opened & currently displayed request's replies as seen (AUD-019 / 3C-B5)
        markWhiteboardRepliesSeen(expectedCountry, ref.requestId, res.proposals);
      }
      if (!res.success) {
        setErrorMsg(res.message || 'Unable to load request status.');
      } else if (res.request?.status === 'selected') {
        const selectedProposal = (res.proposals || []).find(
          (p) => p.proposal_id === res.request?.selected_proposal_id || p.status === 'selected'
        );
        const directFromStatus = res.selected_partner_contact;
        const statusPhone = directFromStatus?.contact_phone?.trim() || null;
        const statusEmail = directFromStatus?.contact_email?.trim() || null;

        if (statusPhone || statusEmail) {
          setConfirmedContact({
            success: true,
            partner_name: directFromStatus?.partner_name || selectedProposal?.partner_name,
            partner_code: directFromStatus?.partner_code || selectedProposal?.partner_code,
            contact_phone: statusPhone,
            contact_email: statusEmail,
          });
        } else if (res.request.converted_inquiry_id) {
          // Fallback to existing visitor_resolution /partner-introduction
          const contactRes = await fetchConfirmedPartnerIntroduction(
            res.request.converted_inquiry_id,
            ref.rawToken
          );
          if (
            !mountedRef.current ||
            loadSeqRef.current !== reqSeq ||
            activeRequestIdRef.current !== ref.requestId
          ) {
            return;
          }
          if (contactRes.success && (contactRes.contact_phone || contactRes.contact_email)) {
            setConfirmedContact({
              ...contactRes,
              partner_name: contactRes.partner_name || selectedProposal?.partner_name,
              partner_code: contactRes.partner_code || selectedProposal?.partner_code,
            });
          } else {
            setContactPendingMsg(
              contactRes.message ||
                'Direct partner contact details are temporarily unavailable. Tap Refresh to try again.'
            );
          }
        } else {
          setContactPendingMsg(
            'Direct partner contact details are temporarily unavailable. Tap Refresh to try again.'
          );
        }
      }
    } catch {
      if (!mountedRef.current || loadSeqRef.current !== reqSeq) return;
      setErrorMsg('Network error loading proposals.');
    } finally {
      if (mountedRef.current && loadSeqRef.current === reqSeq) {
        setLoading(false);
      }
    }
  }, []);

  const handleOpenRef = (ref: StoredVisitorPersonalRequestRef) => {
    activeRequestIdRef.current = ref.requestId;
    setActiveRef(ref);
    loadRequestDetails(ref);
  };

  const handleSelectProposal = async (proposalId: string) => {
    if (!activeRef) return;
    setBusyAction(proposalId);
    setErrorMsg(null);
    try {
      const res = await selectPersonalRequestProposal(activeRef.requestId, activeRef.rawToken, proposalId);
      if (!res?.success) {
        setErrorMsg(res?.message || 'Unable to confirm partner.');
      } else {
        await loadRequestDetails(activeRef);
      }
    } catch {
      setErrorMsg('Network error confirming partner.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVisitorAction = async (
    action: 'decline_proposal' | 'reopen' | 'cancel',
    proposalId?: string
  ) => {
    if (!activeRef) return;
    setBusyAction(proposalId || action);
    setErrorMsg(null);
    try {
      const res = await performVisitorPersonalRequestAction(
        activeRef.requestId,
        activeRef.rawToken,
        action,
        proposalId
      );
      if (!res?.success) {
        setErrorMsg(res?.message || 'Action could not be completed.');
      } else {
        await loadRequestDetails(activeRef);
      }
    } catch {
      setErrorMsg('Network error.');
    } finally {
      setBusyAction(null);
    }
  };

  if (refs.length === 0 && !showCreateButton) return null;

  return (
    <section
      data-testid="planner-personal-requests-section"
      data-placement={placement}
      className="bg-white border border-[#E2DFD6] rounded-[20px] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles size={15} className="text-[#800020] shrink-0" aria-hidden="true" />
          <h3 className="font-serif text-[18px] leading-snug font-bold text-[#1D1F19]">
            {copy.myRequestsTitle}
          </h3>
        </div>
        <CompanionHelpButton context="received_proposals" className="-my-2 shrink-0" />
      </div>

      {showCreateButton && onCreateNew && (
        <div className="flex flex-wrap items-center">
          <button
            type="button"
            onClick={onCreateNew}
            className="min-h-[44px] px-4 py-2 rounded-full border border-[#800020]/35 bg-[#FAF9F5] text-[#800020] text-[13px] font-sans font-semibold hover:bg-[#800020]/6 active:scale-[0.98] transition-colors cursor-pointer"
          >
            + {copy.ctaButton}
          </button>
        </div>
      )}

      {refs.length === 0 ? (
        <p className="text-[13px] text-[#5C5A52] leading-relaxed">{copy.ctaPrompt}</p>
      ) : (
        <div className="space-y-2">
          {refs.map((ref) => (
            <button
              key={ref.requestId}
              type="button"
              onClick={() => handleOpenRef(ref)}
              className="w-full text-left px-3.5 py-3 rounded-[14px] bg-[#FAF9F5] border border-[#E5E3DB] hover:border-[#800020]/45 flex items-center justify-between gap-3 cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <div className="font-serif text-[16.5px] font-bold text-[#1D1F19] leading-snug truncate">
                  {ref.destinationLabel}
                </div>
                <div className="font-mono text-[11px] font-medium tracking-[0.04em] text-[#6C6A5F] mt-0.5">
                  {ref.referenceCode}
                </div>
              </div>
              <span className="text-[12.5px] font-sans font-semibold text-[#800020] shrink-0">View proposals →</span>
            </button>
          ))}
        </div>
      )}

      {/* Proposals Review & Handshake Sheet */}
      {activeRef && (
        <div
          className="fixed inset-0 z-[230] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          data-testid="personal-request-proposals-sheet"
          onClick={closeActiveRef}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[#FAF9F5] border border-[#E2DFD6] rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl space-y-4 text-[#2D3025]"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#E2DFD6] pb-3">
              <div>
                <span className="font-mono text-[11.5px] font-bold text-[#800020]">
                  {activeRef.referenceCode}
                </span>
                <h4 className="font-serif text-[20px] font-bold text-[#2D3025]">
                  {statusData?.request?.destination_label || activeRef.destinationLabel}
                </h4>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <CompanionHelpButton context="received_proposals" />
                <button
                  type="button"
                  onClick={() => loadRequestDetails(activeRef)}
                  disabled={loading}
                  aria-label={copy.refreshLabel}
                  className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
                >
                  <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                </button>
                <button
                  type="button"
                  onClick={closeActiveRef}
                  aria-label="Close"
                  className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-[13.5px] text-[#5C5A52]">
                <Loader2 size={18} className="animate-spin text-[#800020]" />
                <span>Checking partner proposals...</span>
              </div>
            ) : (
              <>
                {errorMsg && (
                  <div className="p-3 rounded-xl bg-[#800020]/5 border border-[#800020]/20 text-[13px] text-[#800020] flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {statusData?.request && (
                  <div className="p-3.5 rounded-xl bg-white border border-[#E5E3DB] text-[13px] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-wider font-bold text-[#5C5A52]">
                        Status: {statusData.request.status.replace('_', ' ')}
                      </span>
                      <span className="font-mono text-[11px] text-[#6E6C63]">
                        {statusData.request.proposal_count}/{statusData.request.max_proposals} proposals
                      </span>
                    </div>
                    <p className="text-[#2D3025] leading-relaxed">{statusData.request.description}</p>
                  </div>
                )}

                {/* Unlocked Direct Partner Contact (Visitor-Initiated, strictly post-selection) */}
                {confirmedContact?.success &&
                  Boolean(confirmedContact.contact_phone || confirmedContact.contact_email) && (
                    <div
                      data-testid="personal-request-unlocked-contact"
                      className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5"
                    >
                      <div className="flex items-center gap-2 text-emerald-800 font-bold text-[14px]">
                        <CheckCircle2 size={18} />
                        <span>{copy.contactUnlockedHeading}</span>
                      </div>
                      <p className="text-[12.5px] text-emerald-900/80 leading-relaxed">
                        {copy.contactUnlockedHint}
                      </p>
                      {confirmedContact.partner_name && (
                        <div className="font-serif text-[16px] font-bold text-[#2D3025]">
                          {confirmedContact.partner_name}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {confirmedContact.contact_phone && (
                          <a
                            href={`tel:${confirmedContact.contact_phone.replace(/[^+\d]/g, '')}`}
                            className="min-h-[42px] px-3.5 rounded-xl bg-[#2D3025] text-white text-[13px] font-semibold inline-flex items-center gap-1.5"
                          >
                            <Phone size={14} />
                            <span>{confirmedContact.contact_phone}</span>
                          </a>
                        )}
                        {confirmedContact.contact_email &&
                          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(confirmedContact.contact_email) && (
                            <a
                              href={`mailto:${encodeURIComponent(confirmedContact.contact_email)}`}
                              className="min-h-[42px] px-3.5 rounded-xl bg-white border border-[#2D3025]/20 text-[#2D3025] text-[13px] font-semibold inline-flex items-center gap-1.5"
                            >
                              <Mail size={14} />
                              <span>{confirmedContact.contact_email}</span>
                            </a>
                          )}
                      </div>
                    </div>
                  )}

                {statusData?.request?.status === 'selected' &&
                  !confirmedContact?.success &&
                  contactPendingMsg && (
                    <div
                      data-testid="personal-request-contact-unavailable"
                      className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-[13px] text-amber-900 flex items-start gap-2"
                    >
                      <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-700" />
                      <span>{contactPendingMsg}</span>
                    </div>
                  )}

                {/* Proposals List */}
                <div className="space-y-3">
                  {(statusData?.proposals || []).length === 0 ? (
                    <div className="p-5 rounded-xl bg-white border border-[#E5E3DB] text-center text-[13.5px] text-[#5C5A52]">
                      No partner proposals yet. Verified local partners can respond up to the request expiry time.
                    </div>
                  ) : (
                    (statusData?.proposals || []).map((prop) => {
                      const canAct =
                        (statusData?.request?.status === 'open' ||
                          statusData?.request?.status === 'proposals_full') &&
                        prop.status === 'submitted';

                      return (
                        <div
                          key={prop.proposal_id}
                          className="p-4 rounded-2xl bg-white border border-[#E2DFD6] space-y-3"
                        >
                          <div className="flex items-start gap-3">
                            {prop.passport?.photo_url && (
                              <img
                                src={prop.passport.photo_url}
                                alt={prop.partner_name}
                                className="w-12 h-12 rounded-full object-cover border border-[#E2DFD6] shrink-0"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h5 className="font-serif text-[16px] font-bold text-[#2D3025] truncate">
                                  {prop.partner_name}
                                </h5>
                                <span className="font-mono text-[10.5px] uppercase px-2 py-0.5 rounded bg-[#FAF9F5] border border-[#E2DFD6] text-[#5C5A52]">
                                  {prop.status}
                                </span>
                              </div>
                              {prop.passport?.published_languages?.length > 0 && (
                                <p className="text-[12px] text-[#5C5A52]">
                                  {prop.passport.published_languages.join(', ')}
                                </p>
                              )}
                            </div>
                          </div>

                          {prop.passport?.intro_published && (
                            <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#ECE9E0] text-[12.5px] text-[#4A4942] leading-relaxed">
                              <div className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#800020] mb-1">
                                Partner Passport — Allow me to introduce myself
                              </div>
                              <p className="whitespace-pre-line">{prop.passport.intro_published}</p>
                            </div>
                          )}

                          <div className="text-[13.5px] text-[#2D3025] leading-relaxed whitespace-pre-line">
                            {prop.message}
                          </div>

                          {canAct && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => handleSelectProposal(prop.proposal_id)}
                                className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#800020] hover:bg-[#660019] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {busyAction === prop.proposal_id ? 'Confirming...' : copy.selectConfirmBtn}
                              </button>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => handleVisitorAction('decline_proposal', prop.proposal_id)}
                                className="min-h-[44px] px-3.5 rounded-xl border border-[#D8D3C8] bg-white text-[#2D3025] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {copy.declineBtn}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Request-level Visitor Actions (Reopen once / Cancel) */}
                {statusData?.request &&
                  (statusData.request.status === 'open' ||
                    statusData.request.status === 'proposals_full') && (
                    <div className="flex items-center gap-2 pt-2 border-t border-[#E2DFD6]">
                      {statusData.request.round_number < 2 &&
                        (statusData.proposals || []).length > 0 && (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleVisitorAction('reopen')}
                            className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#2D3025]/25 bg-white text-[#2D3025] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw size={13} />
                            <span>{copy.reopenBtn}</span>
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleVisitorAction('cancel')}
                        className="min-h-[42px] px-3.5 rounded-xl border border-[#800020]/30 text-[#800020] text-[12.5px] font-semibold cursor-pointer"
                      >
                        {copy.cancelRequestBtn}
                      </button>
                    </div>
                  )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
