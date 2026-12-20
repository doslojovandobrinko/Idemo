import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Feather,
  Loader2,
  RefreshCw,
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
import {
  AtelierMetaLine,
  AtelierNoticeSurface,
  AtelierThumbnail,
} from './partnerAtelier/AtelierPrimitives';
import {
  formatAtelierGuestCount,
  formatAtelierProposalsAvailability,
  getAtelierCopy,
  resolveAtelierLang,
} from './partnerAtelier/atelierCopy';
import {
  resolveAtelierOpenRequestMedia,
  type AtelierRecommendationMediaSource,
} from '../utils/partnerAtelierMedia';

interface OpenRequestsWhiteboardProps {
  defaultCountryCode: string;
  language: string;
  pendingReplyRequest?: OpenWhiteboardRequest | null;
  onClearPendingReply?: () => void;
  onRequirePartnerLogin?: (request: OpenWhiteboardRequest) => void;
  partnerName?: string | null;
  partnerPortraitUrl?: string | null;
  recommendations?: AtelierRecommendationMediaSource[];
}

const INTL_LOCALE_BY_LANG: Record<string, string> = {
  en: 'en-GB',
  sr: 'sr-Latn-RS',
  hu: 'hu-HU',
  de: 'de-DE',
  es: 'es-ES',
  ru: 'ru-RU',
  zh: 'zh-CN',
};

function parseDateSafely(rawDate?: string | null): Date | null {
  const clean = (rawDate || '').trim();
  if (!clean) return null;
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (isoDateOnly) {
    const d = new Date(
      Number(isoDateOnly[1]),
      Number(isoDateOnly[2]) - 1,
      Number(isoDateOnly[3])
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(clean);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatEditorialRequestDate(rawDate: string | null | undefined, lang: string): string {
  const d = parseDateSafely(rawDate);
  if (!d) return rawDate || '';
  const locale = INTL_LOCALE_BY_LANG[resolveAtelierLang(lang)] || 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

function formatEditorialDeadlineDate(rawDate: string | null | undefined, lang: string): string {
  const d = parseDateSafely(rawDate);
  if (!d) return '';
  const locale = INTL_LOCALE_BY_LANG[resolveAtelierLang(lang)] || 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

function buildRegionDestinationEyebrow(
  serviceAreaName?: string | null,
  destinationLabel?: string | null
): string {
  const area = (serviceAreaName || '').trim();
  const dest = (destinationLabel || '').trim();
  if (area && dest) {
    if (area.toLowerCase() === dest.toLowerCase()) {
      return dest;
    }
    return `${area} · ${dest}`;
  }
  return area || dest;
}

/**
 * Deterministically presents actual visitor request text in an experience-first
 * Playfair Display hierarchy without ever fabricating titles or truncating the description.
 */
function buildExperienceHeadlineAndBody(req: OpenWhiteboardRequest): {
  headline: string;
  body: string | null;
} {
  const desc = (req.description || '').trim();
  if (!desc) {
    return {
      headline: req.destination_label,
      body: null,
    };
  }
  if (desc.length <= 105 && !desc.includes('\n')) {
    return {
      headline: desc,
      body: null,
    };
  }
  const sentenceBreak = desc.match(/^(.{15,105}?[.!?])(?:\s+|$)/);
  if (sentenceBreak) {
    const head = sentenceBreak[1].trim();
    const rest = desc.slice(sentenceBreak[0].length).trim();
    return {
      headline: head,
      body: rest || null,
    };
  }
  const newlineIdx = desc.indexOf('\n');
  if (newlineIdx > 10 && newlineIdx <= 105) {
    return {
      headline: desc.slice(0, newlineIdx).trim(),
      body: desc.slice(newlineIdx + 1).trim() || null,
    };
  }
  return {
    headline: req.destination_label,
    body: desc,
  };
}

const REPLY_DRAWER_COPY: Record<
  string,
  {
    done: string;
    acceptAsRequested: string;
    proposeAlternative: string;
    altDateLabel: string;
    invitationLabel: string;
    invitationPlaceholder: string;
    passportNotice: string;
    sendProposal: string;
  }
> = {
  en: {
    done: 'Done',
    acceptAsRequested: 'Accept as requested',
    proposeAlternative: 'Propose alternative',
    altDateLabel: 'Proposed alternative date (optional)',
    invitationLabel: 'Your invitation & indicative rate *',
    invitationPlaceholder:
      'Share how you would host this experience, what is included, and your indicative rate. Do not include phone numbers, emails, or links — your approved Partner Passport contact unlocks automatically if selected.',
    passportNotice:
      'Your approved Partner Passport introduction will be presented to the visitor. Direct contact details unlock only if the visitor selects your proposal.',
    sendProposal: 'Send proposal',
  },
  sr: {
    done: 'Gotovo',
    acceptAsRequested: 'Prihvati kako je traženo',
    proposeAlternative: 'Predloži alternativu',
    altDateLabel: 'Predloženi alternativni datum (opciono)',
    invitationLabel: 'Vaš poziv i okvirna cena *',
    invitationPlaceholder:
      'Opišite kako biste realizovali iskustvo, šta je uključeno i okvirnu cenu. Ne unosite telefon, imejl niti linkove — vaš kontakt se otključava tek ako posetilac izabere ponudu.',
    passportNotice:
      'Vaš odobreni Partnerski pasoš biće prikazan posetiocu. Direktni kontakti se otključavaju tek ako posetilac odabere vašu ponudu.',
    sendProposal: 'Pošalji ponudu',
  },
  de: {
    done: 'Fertig',
    acceptAsRequested: 'Wie angefragt annehmen',
    proposeAlternative: 'Alternative vorschlagen',
    altDateLabel: 'Alternativer Termin (optional)',
    invitationLabel: 'Ihr Angebot & Richtpreis *',
    invitationPlaceholder:
      'Beschreiben Sie Ablauf, enthaltene Leistungen und Ihren Richtpreis. Keine Telefonnummern, E-Mails oder Links — Ihr Kontakt wird erst nach Auswahl freigegeben.',
    passportNotice:
      'Ihr geprüfter Partner-Pass wird dem Gast gezeigt. Direkte Kontaktdaten werden erst freigegeben, wenn der Gast Ihr Angebot auswählt.',
    sendProposal: 'Angebot senden',
  },
  es: {
    done: 'Listo',
    acceptAsRequested: 'Aceptar tal cual',
    proposeAlternative: 'Proponer alternativa',
    altDateLabel: 'Fecha alternativa propuesta (opcional)',
    invitationLabel: 'Su propuesta y tarifa orientativa *',
    invitationPlaceholder:
      'Indique cómo organizaría la experiencia, qué incluye y su tarifa orientativa. No incluya teléfono, correo ni enlaces — su contacto se desbloquea si el viajero le elige.',
    passportNotice:
      'Su Pasaporte de Socio aprobado se mostrará al viajero. Los datos de contacto directo solo se desbloquean si elige su propuesta.',
    sendProposal: 'Enviar propuesta',
  },
  hu: {
    done: 'Kész',
    acceptAsRequested: 'Elfogadom a kérést',
    proposeAlternative: 'Alternatívát javaslok',
    altDateLabel: 'Javasolt alternatív dátum (opcionális)',
    invitationLabel: 'Ajánlata és irányár *',
    invitationPlaceholder:
      'Írja le a programot, mit tartalmaz és az irányárat. Ne írjon telefonszámot, e-mailt vagy linket — elérhetősége akkor nyílik meg, ha a vendég Önt választja.',
    passportNotice:
      'Jóváhagyott Partner Útlevelét megmutatjuk a látogatónak. Közvetlen elérhetősége csak akkor jelenik meg, ha elfogadja az ajánlatát.',
    sendProposal: 'Ajánlat küldése',
  },
  ru: {
    done: 'Готово',
    acceptAsRequested: 'Принять по запросу',
    proposeAlternative: 'Предложить вариант',
    altDateLabel: 'Альтернативная дата (необязательно)',
    invitationLabel: 'Ваше предложение и ориентировочная цена *',
    invitationPlaceholder:
      'Опишите, как проведёте программу, что включено и ориентировочную цену. Без телефона, почты и ссылок — контакты откроются после выбора гостя.',
    passportNotice:
      'Ваш одобренный Паспорт партнёра будет показан гостю. Прямые контакты откроются только после того, как гость выберет ваше предложение.',
    sendProposal: 'Отправить предложение',
  },
  zh: {
    done: '完成',
    acceptAsRequested: '按要求接受',
    proposeAlternative: '提议备选方案',
    altDateLabel: '建议备选日期（选填）',
    invitationLabel: '您的方案说明与参考价格 *',
    invitationPlaceholder:
      '请说明您的接待安排、包含内容及参考价格。请勿填写电话、邮箱或链接——访客选择您后将自动解锁您的直接联系方式。',
    passportNotice:
      '您已获批的伙伴通行证简介将展示给访客。仅在访客选定您的方案后，才会解锁直接联系方式。',
    sendProposal: '发送方案',
  },
};

export const OpenRequestsWhiteboard: React.FC<OpenRequestsWhiteboardProps> = ({
  defaultCountryCode,
  language,
  pendingReplyRequest = null,
  onClearPendingReply,
  onRequirePartnerLogin,
  partnerName = null,
  partnerPortraitUrl = null,
  recommendations = [],
}) => {
  const [countryCode, setCountryCode] = useState(defaultCountryCode.toUpperCase());
  const copy = useMemo(() => getPersonalRequestsUiCopy(language, countryCode), [language, countryCode]);
  const atelierCopy = useMemo(() => getAtelierCopy(language), [language]);
  const replyCopy = useMemo(() => {
    const k = (language || 'en').toLowerCase().slice(0, 2);
    return REPLY_DRAWER_COPY[k] || REPLY_DRAWER_COPY.en;
  }, [language]);
  const [serviceAreaId, setServiceAreaId] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [config, setConfig] = useState<PersonalRequestConfig | null>(null);
  const [requests, setRequests] = useState<OpenWhiteboardRequest[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [enabled, setEnabled] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedPhotoIds, setFailedPhotoIds] = useState<Record<string, boolean>>({});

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
      setErrorMsg('Unable to load open visitor requests right now.');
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

  const replyTargetMedia = useMemo(() => {
    if (!replyTarget) return null;
    return resolveAtelierOpenRequestMedia({
      destinationLabel: replyTarget.destination_label,
      serviceAreaName: replyTarget.service_area_name,
      description: replyTarget.description,
      countryCode,
      recommendations,
    });
  }, [replyTarget, countryCode, recommendations]);

  const formatBudget = (req: OpenWhiteboardRequest): string | null => {
    if (!req.budget_amount) return null;
    const suffix =
      req.budget_scope === 'per_person'
        ? atelierCopy.perPersonBudgetSuffix
        : atelierCopy.totalBudgetSuffix;
    return `€${req.budget_amount} ${suffix}`;
  };

  return (
    <section
      data-testid="open-requests-whiteboard"
      className="text-left space-y-5"
    >
      {/* Editorial Section Header */}
      <div className="flex items-end justify-between gap-3 border-b border-[#2D3025]/12 pb-3.5">
        <div className="min-w-0 space-y-1">
          <div className="flex items-baseline gap-2.5">
            <h3 className="font-serif text-[22px] sm:text-[24px] font-semibold text-[#2D3025] leading-tight">
              {copy.whiteboardTitle}
            </h3>
            {enabled && totalCount > 0 && (
              <span className="text-[13px] font-medium text-[#2D3025]/55 tabular-nums">
                {totalCount}
              </span>
            )}
          </div>
          <p className="text-[13.5px] text-[#2D3025]/70 leading-snug">{copy.whiteboardSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={loadBoard}
          disabled={loading}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#2D3025]/16 bg-[#FAF9F5] hover:bg-[#EFECE4] text-[#2D3025] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          <RefreshCw size={14} strokeWidth={1.75} className={loading ? 'animate-spin text-[#800020]' : ''} />
          <span>{copy.refreshLabel}</span>
        </button>
      </div>

      {/* Active Country Scope Badge (strictly locked to portal country) & Region Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div
          data-testid="whiteboard-active-country-badge"
          className="min-h-[46px] px-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/14 flex items-center justify-between text-[15px] font-semibold text-[#2D3025]"
        >
          <span>
            {(config?.countries || []).find((c) => c.code.toUpperCase() === countryCode)?.name ||
              ({ RS: 'Serbia', ME: 'Montenegro', HR: 'Croatia', HU: 'Hungary' } as Record<string, string>)[countryCode] ||
              countryCode}
          </span>
          <span className="text-[12px] font-mono uppercase tracking-[0.12em] text-[#800020] bg-[#800020]/[0.07] px-2 py-0.5 rounded-md">
            {countryCode}
          </span>
        </div>

        <select
          aria-label="Filter by region"
          value={serviceAreaId}
          onChange={(e) => {
            setServiceAreaId(e.target.value);
            setPage(1);
          }}
          className="min-h-[46px] px-3.5 rounded-xl bg-white border border-[#2D3025]/18 focus:border-[#800020] focus:outline-none text-base text-[#2D3025]"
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
        <div className="py-8 text-center text-[#2D3025]/68 text-[14px] flex items-center justify-center gap-2">
          <Loader2 size={16} className="animate-spin text-[#800020]" />
          <span>{atelierCopy.openRequestsLoading}</span>
        </div>
      ) : errorMsg ? (
        <AtelierNoticeSurface
          title={copy.whiteboardTitle}
          body={errorMsg}
          tone="warning"
          actionLabel={copy.refreshLabel}
          onAction={loadBoard}
        />
      ) : !enabled ? (
        <AtelierNoticeSurface
          title={copy.whiteboardTitle}
          body={copy.whiteboardDisabled}
        />
      ) : requests.length === 0 ? (
        <AtelierNoticeSurface
          title={copy.whiteboardTitle}
          body={copy.whiteboardEmpty}
        />
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const media = resolveAtelierOpenRequestMedia({
              destinationLabel: req.destination_label,
              serviceAreaName: req.service_area_name,
              description: req.description,
              countryCode,
              recommendations,
            });
            const showPhoto = Boolean(media.resolvedUrl) && !failedPhotoIds[req.id];
            const eyebrow = buildRegionDestinationEyebrow(
              req.service_area_name,
              req.destination_label
            );
            const { headline, body } = buildExperienceHeadlineAndBody(req);
            const formattedDate = formatEditorialRequestDate(req.preferred_date, language);
            const guestsText = formatAtelierGuestCount(language, req.party_size);
            const budgetText = formatBudget(req);
            const availabilityText = formatAtelierProposalsAvailability(
              language,
              req.remaining_slots
            );
            const deadlineDate = formatEditorialDeadlineDate(req.expires_at, language);
            const deadlineText = deadlineDate
              ? `${atelierCopy.respondByPrefix} ${deadlineDate}`
              : null;

            return (
              <article
                key={req.id}
                data-testid={`whiteboard-request-${req.public_reference_code}`}
                className="bg-white border border-[#2D3025]/12 rounded-2xl overflow-hidden"
              >
                {/* Exact, geographically accurate approved destination photograph (never monograms) */}
                {showPhoto && media.resolvedUrl && (
                  <div className="w-full aspect-[16/9] max-h-48 overflow-hidden bg-[#EFECE4] border-b border-[#2D3025]/10">
                    <img
                      src={media.resolvedUrl}
                      alt={media.alt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedPhotoIds((prev) => ({ ...prev, [req.id]: true }))
                      }
                      className="w-full h-full object-cover object-center block"
                    />
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-4">
                  {/* Eyebrow: REGION · DESTINATION */}
                  <div className="space-y-1.5">
                    {eyebrow && (
                      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A7B4F] block">
                        {eyebrow}
                      </span>
                    )}

                    {/* Experience-first Playfair Display headline from actual request data */}
                    <h4 className="font-serif text-[21px] sm:text-[23px] font-semibold text-[#2D3025] leading-[1.24]">
                      {headline}
                    </h4>

                    {/* Preserved complete visitor description whenever longer than headline */}
                    {body && (
                      <p className="text-[14.5px] text-[#2D3025]/82 leading-relaxed pt-1 whitespace-pre-line">
                        {body}
                      </p>
                    )}
                  </div>

                  {/* Date · Guests · Language + Optional Budget */}
                  <div className="space-y-1 pt-0.5">
                    <AtelierMetaLine
                      items={[formattedDate, guestsText, req.preferred_language_name]}
                      className="text-[14px] text-[#2D3025]/76"
                    />
                    {budgetText && (
                      <p className="text-[14px] font-medium text-[#2D3025]/86">
                        {budgetText}
                      </p>
                    )}
                  </div>

                  {/* Natural-language 3-proposal availability · Respond by date */}
                  <div className="pt-3 border-t border-[#2D3025]/10 space-y-3.5">
                    <AtelierMetaLine
                      items={[availabilityText, deadlineText]}
                      className="text-[13px] text-[#2D3025]/66"
                    />

                    {/* Prominent full-width Oxblood CTA */}
                    <button
                      type="button"
                      onClick={() => handleClickReply(req)}
                      data-testid={`whiteboard-reply-btn-${req.public_reference_code}`}
                      className="w-full min-h-[48px] px-5 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <span>{atelierCopy.prepareOffer}</span>
                      <ArrowRight size={16} strokeWidth={1.85} aria-hidden="true" />
                    </button>

                    {/* Discreet Reference Footer */}
                    <p className="text-[12px] text-[#2D3025]/48 tracking-wide tabular-nums">
                      {atelierCopy.refPrefix} {req.public_reference_code}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-3 pb-1 text-[13.5px] text-[#2D3025]/70">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[44px] px-4 rounded-xl border border-[#2D3025]/18 bg-white disabled:opacity-40 cursor-pointer font-medium"
              >
                Previous
              </button>
              <span className="tabular-nums font-medium">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[44px] px-4 rounded-xl border border-[#2D3025]/18 bg-white disabled:opacity-40 cursor-pointer font-medium"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Partner Proposal Preparation Sheet (Aligned with Reference Image 3 — Prepare an Offer) */}
      {replyTarget && (
        <div
          className="fixed inset-0 z-[230] bg-[#1D1F19]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          data-testid="whiteboard-reply-modal"
          onClick={() => setReplyTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[92vh] overflow-y-auto bg-[#FAF9F5] border border-[#2D3025]/14 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 text-[#2D3025]"
          >
            {/* Top Back Link + Close */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1 text-[13.5px] font-medium text-[#2D3025]/72 hover:text-[#2D3025] cursor-pointer"
              >
                <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{atelierCopy.backToOpenRequests}</span>
              </button>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-[#2D3025]/65 hover:bg-[#2D3025]/[0.06] cursor-pointer"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            {/* Playfair Heading */}
            <div className="space-y-1">
              <span className="text-[11.5px] font-semibold tracking-[0.12em] uppercase text-[#9A7B4F] block">
                {atelierCopy.refPrefix} {replyTarget.public_reference_code}
              </span>
              <h4 className="font-serif text-[26px] leading-tight font-semibold text-[#2D3025]">
                {atelierCopy.prepareOffer}
              </h4>
            </div>

            {replySuccess ? (
              <div className="space-y-4 py-4 text-center">
                <CheckCircle2 size={32} strokeWidth={1.65} className="text-[#5B7058] mx-auto" />
                <p className="text-[15px] text-[#2D3025] leading-relaxed">{replySuccess}</p>
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="w-full min-h-[48px] rounded-xl bg-[#2D3025] text-[#FAF9F5] text-[14.5px] font-semibold cursor-pointer"
                >
                  {replyCopy.done}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitReply} className="space-y-5">
                {/* Compact Request Summary Row (Photo only when approved match exists — zero monogram) */}
                <div className="pb-4 border-b border-[#2D3025]/12 space-y-2.5">
                  <div className="flex items-start gap-3">
                    {replyTargetMedia?.resolvedUrl && !failedPhotoIds[replyTarget.id] && (
                      <img
                        src={replyTargetMedia.resolvedUrl}
                        alt={replyTargetMedia.alt}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedPhotoIds((prev) => ({ ...prev, [replyTarget.id]: true }))
                        }
                        className="w-14 h-14 rounded-xl shrink-0 object-cover bg-[#EFECE4] border border-[#2D3025]/10"
                      />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9A7B4F] block">
                        {buildRegionDestinationEyebrow(
                          replyTarget.service_area_name,
                          replyTarget.destination_label
                        )}
                      </span>
                      <AtelierMetaLine
                        items={[
                          formatEditorialRequestDate(replyTarget.preferred_date, language),
                          formatAtelierGuestCount(language, replyTarget.party_size),
                          replyTarget.preferred_language_name,
                          formatBudget(replyTarget),
                        ]}
                      />
                    </div>
                  </div>
                  <p className="text-[14px] text-[#2D3025]/82 leading-relaxed whitespace-pre-line">
                    {replyTarget.description}
                  </p>
                </div>

                {/* Response Mode Selector (Preserves existing RPC responseType contract) */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setResponseType('accept_as_requested')}
                    className={`min-h-[44px] px-3 rounded-xl border text-[13.5px] font-medium cursor-pointer transition-colors ${
                      responseType === 'accept_as_requested'
                        ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                        : 'bg-white text-[#2D3025] border-[#2D3025]/18 hover:border-[#2D3025]/35'
                    }`}
                  >
                    {replyCopy.acceptAsRequested}
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponseType('propose_alternative')}
                    className={`min-h-[44px] px-3 rounded-xl border text-[13.5px] font-medium cursor-pointer transition-colors ${
                      responseType === 'propose_alternative'
                        ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                        : 'bg-white text-[#2D3025] border-[#2D3025]/18 hover:border-[#2D3025]/35'
                    }`}
                  >
                    {replyCopy.proposeAlternative}
                  </button>
                </div>

                {responseType === 'propose_alternative' && (
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[#2D3025]/80 flex items-center gap-1.5">
                      <Calendar size={14} strokeWidth={1.75} className="text-[#9A7B4F]" aria-hidden="true" />
                      <span>{replyCopy.altDateLabel}</span>
                    </label>
                    <input
                      type="date"
                      value={proposedDate}
                      onChange={(e) => setProposedDate(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-xl bg-white border border-[#2D3025]/20 focus:border-[#800020] focus:outline-none text-base text-[#2D3025]"
                    />
                  </div>
                )}

                {/* Your Invitation Textarea (Brass Feather Cue, 16px Mobile Safe) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13.5px] font-semibold text-[#2D3025] inline-flex items-center gap-1.5">
                      <Feather size={14} strokeWidth={1.75} className="text-[#9A7B4F]" aria-hidden="true" />
                      <span>{replyCopy.invitationLabel}</span>
                    </label>
                    <span className="text-[12px] text-[#2D3025]/50 tabular-nums">
                      {replyMessage.length}/1000
                    </span>
                  </div>
                  <textarea
                    required
                    rows={4}
                    maxLength={1000}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder={replyCopy.invitationPlaceholder}
                    className="w-full p-3.5 rounded-xl bg-white border border-[#2D3025]/20 focus:border-[#800020] focus:ring-2 focus:ring-[#800020]/15 focus:outline-none text-base leading-relaxed text-[#2D3025]"
                  />
                  {msgScreen.blocked && (
                    <p className="text-[13px] text-[#800020] flex items-start gap-1.5 pt-0.5">
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <span>{msgScreen.reason}</span>
                    </p>
                  )}
                </div>

                {/* Partner Passport Attribution Row (Image 3 Signature) */}
                <div className="flex items-center gap-3 py-3 border-y border-[#2D3025]/12">
                  <AtelierThumbnail
                    src={partnerPortraitUrl}
                    alt={partnerName || 'Partner'}
                    size="sm"
                    rounded="full"
                  />
                  <div className="min-w-0 space-y-0.5">
                    {partnerName && (
                      <p className="text-[14px] font-semibold text-[#2D3025] truncate">
                        {partnerName}
                      </p>
                    )}
                    <p className="text-[12.5px] text-[#4C644E] font-medium inline-flex items-center gap-1.5">
                      <CheckCircle2 size={14} strokeWidth={1.9} className="text-[#5B7058] shrink-0" aria-hidden="true" />
                      <span>{atelierCopy.partnerPassportIncluded}</span>
                    </p>
                  </div>
                </div>

                <p className="text-[12.5px] text-[#2D3025]/65 leading-relaxed">
                  {replyCopy.passportNotice}
                </p>

                {replyError && (
                  <div className="p-3 rounded-xl bg-[#800020]/[0.06] border border-[#800020]/20 text-[13px] text-[#800020] flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{replyError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingReply || msgScreen.blocked || replyMessage.trim().length < 5}
                  className="w-full min-h-[48px] rounded-xl bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] font-semibold text-[15px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 transition-colors"
                >
                  {submittingReply && <Loader2 size={16} className="animate-spin" />}
                  <span>{replyCopy.sendProposal}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
