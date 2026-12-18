import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Globe,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { partnerSessionStorage } from '../lib/partnerSessionStorage';
import {
  fetchOpenWhiteboardRequests,
  fetchPersonalRequestConfig,
  getPersonalRequestsUiCopy,
  OpenWhiteboardRequest,
  PersonalRequestConfig,
  screenForContactDetails,
  submitPartnerWhiteboardProposal,
} from '../lib/personalRequestsApi';

interface OpenRequestsWhiteboardProps {
  defaultCountryCode: string;
  language: string;
  pendingReplyRequest?: OpenWhiteboardRequest | null;
  onClearPendingReply?: () => void;
  onRequirePartnerLogin?: (request: OpenWhiteboardRequest) => void;
}

export const OpenRequestsWhiteboard: React.FC<OpenRequestsWhiteboardProps> = ({
  defaultCountryCode,
  language,
  pendingReplyRequest = null,
  onClearPendingReply,
  onRequirePartnerLogin,
}) => {
  const copy = useMemo(() => getPersonalRequestsUiCopy(language), [language]);
  const [countryCode, setCountryCode] = useState(defaultCountryCode.toUpperCase());
  const [serviceAreaId, setServiceAreaId] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [config, setConfig] = useState<PersonalRequestConfig | null>(null);
  const [requests, setRequests] = useState<OpenWhiteboardRequest[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [enabled, setEnabled] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reply Drawer State (strictly memory-only)
  const [replyTarget, setReplyTarget] = useState<OpenWhiteboardRequest | null>(null);
  const [responseType, setResponseType] = useState<'accept_as_requested' | 'propose_alternative'>(
    'accept_as_requested'
  );
  const [replyMessage, setReplyMessage] = useState('');
  const [proposedDate, setProposedDate] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replySuccess, setReplySuccess] = useState<string | null>(null);

  useEffect(() => {
    setCountryCode(defaultCountryCode.toUpperCase());
    setServiceAreaId('');
    setPage(1);
  }, [defaultCountryCode]);

  // Open Reply drawer immediately when returning from partner login with a selected request
  useEffect(() => {
    if (pendingReplyRequest && partnerSessionStorage.getPartnerSession()?.sessionToken) {
      setReplyTarget(pendingReplyRequest);
      setReplyError(null);
      setReplySuccess(null);
      onClearPendingReply?.();
    }
  }, [pendingReplyRequest, onClearPendingReply]);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [cfg, feed] = await Promise.all([
        fetchPersonalRequestConfig(countryCode),
        fetchOpenWhiteboardRequests({
          countryCode,
          serviceAreaId: serviceAreaId || null,
          page,
          pageSize: 20,
        }),
      ]);
      setConfig(cfg);
      setEnabled(Boolean(feed.enabled));
      setRequests(Array.isArray(feed.requests) ? feed.requests : []);
      setTotalCount(Number(feed.total_count || 0));
    } catch {
      setErrorMsg('Unable to load Open Requests right now.');
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [countryCode, serviceAreaId, page]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const handleClickReply = (req: OpenWhiteboardRequest) => {
    const session = partnerSessionStorage.getPartnerSession();
    if (!session?.sessionToken) {
      onRequirePartnerLogin?.(req);
      return;
    }
    setReplyTarget(req);
    setResponseType('accept_as_requested');
    setReplyMessage('');
    setProposedDate('');
    setReplyError(null);
    setReplySuccess(null);
  };

  const msgScreen = screenForContactDetails(replyMessage);

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    const session = partnerSessionStorage.getPartnerSession();
    if (!session?.sessionToken) {
      onRequirePartnerLogin?.(replyTarget);
      return;
    }
    if (msgScreen.blocked) {
      setReplyError(msgScreen.reason || 'Contact details cannot be included before selection.');
      return;
    }
    setSubmittingReply(true);
    setReplyError(null);
    try {
      const res = await submitPartnerWhiteboardProposal({
        partnerSessionToken: session.sessionToken,
        requestId: replyTarget.id,
        responseType,
        message: replyMessage.trim(),
        proposedStartAt:
          responseType === 'propose_alternative' && proposedDate
            ? `${proposedDate}T10:00:00.000Z`
            : null,
      });

      if (!res?.success) {
        setReplyError(res?.message || res?.error || 'Could not submit proposal.');
        return;
      }

      setReplySuccess(
        `Proposal submitted for ${replyTarget.public_reference_code}. If selected by the visitor, it will appear in your Active Opportunities.`
      );
      loadBoard();
    } catch {
      setReplyError('Network error while submitting proposal.');
    } finally {
      setSubmittingReply(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / 20));

  return (
    <div
      data-testid="open-requests-whiteboard"
      className="bg-white border border-[#2D3025]/10 rounded-[32px] p-5 sm:p-6 shadow-sm text-left space-y-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#2D3025]/10 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-lg bg-[#800020]/10 text-[#800020]">
            <ClipboardList size={16} />
          </span>
          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-base uppercase tracking-wide font-black text-[#2D3025]">
              {copy.whiteboardTitle}
            </h3>
            <p className="text-[12px] text-[#5C5A52] leading-snug">{copy.whiteboardSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadBoard}
          disabled={loading}
          className="min-h-[40px] px-3 rounded-xl border border-[#E2DFD6] bg-[#FAF9F5] hover:bg-[#EFECE4] text-[#2D3025] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>{copy.refreshLabel}</span>
        </button>
      </div>

      {/* Dynamic Country & Region Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <select
          aria-label="Filter by country"
          value={countryCode}
          onChange={(e) => {
            setCountryCode(e.target.value);
            setServiceAreaId('');
            setPage(1);
          }}
          className="min-h-[42px] px-3 rounded-xl bg-[#FAF9F5] border border-[#E2DFD6] text-[13px] font-semibold text-[#2D3025]"
        >
          {(config?.countries?.length ? config.countries : [{ code: countryCode, name: countryCode }]).map(
            (c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.code})
              </option>
            )
          )}
        </select>

        <select
          aria-label="Filter by region"
          value={serviceAreaId}
          onChange={(e) => {
            setServiceAreaId(e.target.value);
            setPage(1);
          }}
          className="min-h-[42px] px-3 rounded-xl bg-[#FAF9F5] border border-[#E2DFD6] text-[13px] text-[#2D3025]"
        >
          <option value="">{copy.allRegions}</option>
          {(config?.service_areas || []).map((sa) => (
            <option key={sa.id} value={sa.id}>
              {sa.name}
            </option>
          ))}
        </select>
      </div>

      {/* Content */}
      {loading ? (
        <div className="p-6 text-center text-[#5C5A52] text-[13px] bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB] flex items-center justify-center gap-2">
          <Loader2 size={15} className="animate-spin text-[#800020]" />
          <span>Loading Open Requests...</span>
        </div>
      ) : errorMsg ? (
        <div className="p-4 rounded-2xl bg-[#800020]/5 border border-[#800020]/20 text-[13px] text-[#800020] flex items-center gap-2">
          <AlertCircle size={15} />
          <span>{errorMsg}</span>
        </div>
      ) : !enabled ? (
        <div className="p-5 text-center text-[#5C5A52] text-[13px] bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB]">
          {copy.whiteboardDisabled}
        </div>
      ) : requests.length === 0 ? (
        <div className="p-5 text-center text-[#5C5A52] text-[13px] bg-[#FAF9F5] rounded-2xl border border-[#E5E3DB]">
          {copy.whiteboardEmpty}
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div
              key={req.id}
              data-testid={`whiteboard-request-${req.public_reference_code}`}
              className="rounded-2xl border border-[#E5E3DB] bg-[#FAF9F5] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11.5px] font-bold text-[#800020] bg-[#800020]/10 px-2.5 py-0.5 rounded-md">
                    {req.public_reference_code}
                  </span>
                  <span className="text-[11.5px] font-mono text-[#5C5A52]">
                    {req.remaining_slots}/{req.max_proposals} {copy.slotsOpen}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#6E6C63] flex items-center gap-1">
                  <Clock size={12} />
                  <span>Exp {new Date(req.expires_at).toLocaleDateString()}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] text-[#2D3025]">
                <span className="font-bold flex items-center gap-1">
                  <MapPin size={13} className="text-[#800020]" />
                  {req.destination_label}
                  {req.service_area_name ? ` (${req.service_area_name})` : ''}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar size={13} className="text-[#6E6C63]" />
                  {new Date(req.preferred_date).toLocaleDateString()}
                </span>
                <span className="flex items-center gap-1">
                  <Users size={13} className="text-[#6E6C63]" />
                  {req.party_size}
                </span>
                <span className="flex items-center gap-1">
                  <Globe size={13} className="text-[#6E6C63]" />
                  {req.preferred_language_name}
                </span>
                {req.budget_amount && (
                  <span className="font-semibold text-[#2D3025]">
                    €{req.budget_amount}{' '}
                    {req.budget_scope === 'per_person' ? copy.budgetPerPerson : copy.budgetTotal}
                  </span>
                )}
              </div>

              <p className="text-[13.5px] text-[#2D3025]/90 leading-relaxed">{req.description}</p>

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleClickReply(req)}
                  data-testid={`whiteboard-reply-btn-${req.public_reference_code}`}
                  className="min-h-[42px] px-4 rounded-xl bg-[#800020] hover:bg-[#660019] text-white text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={13} />
                  <span>{copy.replyButton}</span>
                </button>
              </div>
            </div>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-[12.5px] text-[#5C5A52]">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[40px] px-3 rounded-xl border border-[#E2DFD6] bg-white disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <span className="font-mono">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[40px] px-3 rounded-xl border border-[#E2DFD6] bg-white disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Partner Proposal Reply Modal (Reuses Existing Proposal Format) */}
      {replyTarget && (
        <div
          className="fixed inset-0 z-[230] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          data-testid="whiteboard-reply-modal"
          onClick={() => setReplyTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto bg-[#FAF9F5] border border-[#E2DFD6] rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl space-y-4 text-[#2D3025]"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#E2DFD6] pb-3">
              <div>
                <span className="font-mono text-[11px] font-bold text-[#800020]">
                  {replyTarget.public_reference_code}
                </span>
                <h4 className="font-serif text-[20px] font-bold text-[#2D3025]">
                  Reply to {replyTarget.destination_label}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {replySuccess ? (
              <div className="space-y-3 py-2 text-center">
                <CheckCircle2 size={28} className="text-emerald-700 mx-auto" />
                <p className="text-[14px] text-[#2D3025] leading-relaxed">{replySuccess}</p>
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="w-full min-h-[44px] rounded-xl bg-[#2D3025] text-white text-[13.5px] font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitReply} className="space-y-3.5">
                <div className="p-3 rounded-xl bg-white border border-[#E5E3DB] text-[13px] text-[#4A4942] space-y-1">
                  <div className="font-semibold text-[#2D3025]">
                    {new Date(replyTarget.preferred_date).toLocaleDateString()} · {replyTarget.party_size} guests ·{' '}
                    {replyTarget.preferred_language_name}
                  </div>
                  <p>{replyTarget.description}</p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setResponseType('accept_as_requested')}
                    className={`min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer ${
                      responseType === 'accept_as_requested'
                        ? 'bg-[#800020] text-white border-[#800020]'
                        : 'bg-white text-[#2D3025] border-[#D8D3C8]'
                    }`}
                  >
                    Accept as requested
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponseType('propose_alternative')}
                    className={`min-h-[44px] px-3 rounded-xl border text-[13px] font-semibold cursor-pointer ${
                      responseType === 'propose_alternative'
                        ? 'bg-[#800020] text-white border-[#800020]'
                        : 'bg-white text-[#2D3025] border-[#D8D3C8]'
                    }`}
                  >
                    Propose alternative
                  </button>
                </div>

                {responseType === 'propose_alternative' && (
                  <div className="space-y-1">
                    <label className="text-[12.5px] font-semibold text-[#2D3025] block">
                      Proposed alternative date (optional)
                    </label>
                    <input
                      type="date"
                      value={proposedDate}
                      onChange={(e) => setProposedDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#D8D3C8] text-[14px]"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[12.5px] font-semibold text-[#2D3025]">
                      Your proposal & indicative rate *
                    </label>
                    <span className="text-[11px] font-mono text-[#6E6C63]">
                      {replyMessage.length}/1000
                    </span>
                  </div>
                  <textarea
                    required
                    rows={4}
                    maxLength={1000}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Outline your tailored experience, inclusions, and indicative pricing. Do not include phone numbers, emails, or links — your approved Partner Passport contact unlocks automatically if selected."
                    className="w-full p-3 rounded-xl bg-white border border-[#D8D3C8] text-[14px] leading-relaxed"
                  />
                  {msgScreen.blocked && (
                    <p className="text-[12.5px] text-[#800020] flex items-start gap-1.5">
                      <AlertCircle size={14} className="shrink-0 mt-0.5" />
                      <span>{msgScreen.reason}</span>
                    </p>
                  )}
                </div>

                <p className="text-[12px] text-[#5C5A52] leading-snug">
                  Your approved Partner Passport introduction will be presented to the visitor. Direct contact details are unlocked only if the visitor selects your proposal.
                </p>

                {replyError && (
                  <div className="p-3 rounded-xl bg-[#800020]/5 border border-[#800020]/20 text-[13px] text-[#800020] flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{replyError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingReply || msgScreen.blocked || replyMessage.trim().length < 5}
                  className="w-full min-h-[48px] rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submittingReply && <Loader2 size={15} className="animate-spin" />}
                  <span>Submit Proposal</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
