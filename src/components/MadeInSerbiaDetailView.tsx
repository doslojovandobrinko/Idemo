/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  Clock,
  Info,
  MapPin,
  WifiOff,
  X,
} from 'lucide-react';
import type { Recommendation } from '../types';
import type { CountryId } from '../config/countries';
import {
  MadeInSerbiaLang,
  MadeInSerbiaProducer,
  MadeInSerbiaTastingSession,
  MadeInSerbiaVisitPolicy,
  ProducerEnquiryDraftPayload,
  buildProducerEnquiryPayload,
  getActivePublishedStockists,
  getActivePublishedTastingSessions,
  getExpiredPublishedTastingSessions,
  getLinkedRecommendationsForProducer,
  getLocalizedProducerFields,
  getMadeInCountryCopy,
  getPrimaryProducerAction,
  normalizeMadeInSerbiaLang,
} from '../lib/madeInSerbiaConfig';
import {
  getMadeInSerbiaReplyWindowHours,
  isMadeInSerbiaSupabaseReadActive,
  isProducerSavedInPlanner,
  removeSavedProducerPlanItem,
  upsertSavedProducerPlanItem,
} from '../lib/madeInSerbiaStore';
import {
  computeRealisticReplyDeadline,
  resolveOperationalNote,
} from '../lib/madeInSerbiaService';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import { parsePartySizeInput, sanitizePartySizeInput } from '../lib/personalRequestsApi';
import { getLocalizedValue } from '../lib/utils';

interface MadeInSerbiaDetailViewProps {
  producer: MadeInSerbiaProducer;
  allRecommendations: Recommendation[];
  language: string;
  lowSignalMode?: boolean;
  countryId?: CountryId;
  onBack: () => void;
  onOpenLinkedRecommendation: (recommendationId: string) => void;
  onSubmitProducerEnquiry: (
    payload: ProducerEnquiryDraftPayload
  ) => Promise<{ success: boolean; referenceCode?: string; error?: string }>;
  onOpenPlanner?: () => void;
}

const VISIT_POLICY_LABELS: Record<MadeInSerbiaLang, Record<MadeInSerbiaVisitPolicy, string>> = {
  en: {
    walk_in: 'Walk-in welcome',
    appointment_only: 'By appointment',
    check_availability: 'Check availability first',
  },
  sr: {
    walk_in: 'Slobodan ulaz',
    appointment_only: 'Uz zakazivanje',
    check_availability: 'Proveriti dostupnost',
  },
  es: {
    walk_in: 'Entrada libre',
    appointment_only: 'Con cita previa',
    check_availability: 'Consultar disponibilidad',
  },
  de: {
    walk_in: 'Ohne Termin',
    appointment_only: 'Nur mit Termin',
    check_availability: 'Verfügbarkeit prüfen',
  },
  ru: {
    walk_in: 'Без записи',
    appointment_only: 'По записи',
    check_availability: 'Уточнить наличие',
  },
  zh: {
    walk_in: '可直接到访',
    appointment_only: '需提前预约',
    check_availability: '请先确认库存',
  },
  hu: {
    walk_in: 'Bejelentkezés nélkül',
    appointment_only: 'Előzetes egyeztetéssel',
    check_availability: 'Elérhetőség ellenőrzése',
  },
};

const REPLY_WINDOW_COPY: Record<
  MadeInSerbiaLang,
  {
    contactRequiredLabel: string;
    contactRequiredError: string;
    expectedReplyPrefix: string;
    sessionCutoffPassed: string;
  }
> = {
  en: {
    contactRequiredLabel: 'Email or phone (required for confirmation)',
    contactRequiredError: 'Please enter an email address or phone number so the host can confirm.',
    expectedReplyPrefix: 'Host reply window: by',
    sessionCutoffPassed: 'The request deadline for this session is too close to accept new requests.',
  },
  sr: {
    contactRequiredLabel: 'Imejl ili telefon (obavezno za potvrdu)',
    contactRequiredError: 'Unesite imejl adresu ili broj telefona radi potvrde termina.',
    expectedReplyPrefix: 'Rok za odgovor domaćina: do',
    sessionCutoffPassed: 'Rok za prijavu za ovaj termin je istekao.',
  },
  es: {
    contactRequiredLabel: 'Correo o teléfono (obligatorio)',
    contactRequiredError: 'Indica un correo electrónico o teléfono para recibir la confirmación.',
    expectedReplyPrefix: 'Plazo de respuesta del anfitrión: antes del',
    sessionCutoffPassed: 'El plazo de solicitud para esta sesión ha cerrado.',
  },
  de: {
    contactRequiredLabel: 'E-Mail oder Telefon (erforderlich)',
    contactRequiredError: 'Bitte E-Mail-Adresse oder Telefonnummer für die Bestätigung angeben.',
    expectedReplyPrefix: 'Antwortfrist des Gastgebers: bis',
    sessionCutoffPassed: 'Die Anmeldefrist für diesen Termin ist bereits abgelaufen.',
  },
  ru: {
    contactRequiredLabel: 'Email или телефон (обязательно)',
    contactRequiredError: 'Укажите email или телефон для подтверждения.',
    expectedReplyPrefix: 'Срок ответа хозяина: до',
    sessionCutoffPassed: 'Срок подачи заявки на эту дегустацию истёк.',
  },
  zh: {
    contactRequiredLabel: '电子邮箱或电话（必填，用于确认）',
    contactRequiredError: '请填写电子邮箱或电话号码，以便主办方确认。',
    expectedReplyPrefix: '主办方回复期限：',
    sessionCutoffPassed: '该场次已超过预约截止时间。',
  },
  hu: {
    contactRequiredLabel: 'E-mail vagy telefon (a visszaigazoláshoz kötelező)',
    contactRequiredError: 'Adjon meg egy e-mail-címet vagy telefonszámot, hogy a vendéglátó visszaigazolhasson.',
    expectedReplyPrefix: 'Vendéglátói válaszidő: legkésőbb',
    sessionCutoffPassed: 'Erre az időpontra már lejárt a jelentkezési határidő.',
  },
};

function generateClientRequestUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function formatSessionDateLabel(isoDate: string, language: string): string {
  try {
    const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
    if (!y || !m || !d) return isoDate;
    const dt = new Date(y, m - 1, d);
    const localeMap: Record<string, string> = {
      en: 'en-GB',
      sr: 'sr-Latn-RS',
      es: 'es-ES',
      de: 'de-DE',
      ru: 'ru-RU',
      zh: 'zh-CN',
    };
    const loc = localeMap[normalizeMadeInSerbiaLang(language)] || 'en-GB';
    return new Intl.DateTimeFormat(loc, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(dt);
  } catch {
    return isoDate;
  }
}

export const MadeInSerbiaDetailView: React.FC<MadeInSerbiaDetailViewProps> = ({
  producer,
  allRecommendations,
  language,
  lowSignalMode = false,
  countryId,
  onBack,
  onOpenLinkedRecommendation,
  onSubmitProducerEnquiry,
  onOpenPlanner,
}) => {
  const effectiveCountryId: CountryId =
    countryId ||
    producer.countryId ||
    (String(producer.id || '').startsWith('mim-')
      ? 'montenegro'
      : String(producer.id || '').startsWith('mic-')
        ? 'croatia'
        : String(producer.id || '').startsWith('mih-')
          ? 'hungary'
          : 'serbia');
  const copy = useMemo(
    () => getMadeInCountryCopy(language, effectiveCountryId),
    [language, effectiveCountryId]
  );
  const lang = normalizeMadeInSerbiaLang(language);
  const loc = useMemo(() => getLocalizedProducerFields(producer, language), [producer, language]);
  const replyCopy = REPLY_WINDOW_COPY[lang] || REPLY_WINDOW_COPY.en;

  const supabaseReadActive =
    effectiveCountryId === 'serbia' ? isMadeInSerbiaSupabaseReadActive() : false;
  const replyWindowHours = getMadeInSerbiaReplyWindowHours();

  const [now] = useState<Date>(() => new Date());
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [stockistsExpanded, setStockistsExpanded] = useState<boolean>(false);
  const [savedAsIdea, setSavedAsIdea] = useState<boolean>(() =>
    isProducerSavedInPlanner(producer.id)
  );

  // V1 Modal state: Scheduled Tasting Sessions only (Delivery deferred post-V1)
  const [tastingSheetOpen, setTastingSheetOpen] = useState<boolean>(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [clientRequestId, setClientRequestId] = useState<string>(() => generateClientRequestUuid());
  const [partySizeInput, setPartySizeInput] = useState<string>('2');
  const [visitorName, setVisitorName] = useState<string>('');
  const [visitorContact, setVisitorContact] = useState<string>('');
  const [personalNote, setPersonalNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccessRef, setSubmitSuccessRef] = useState<string | null>(null);

  useEffect(() => {
    setSavedAsIdea(isProducerSavedInPlanner(producer.id));
  }, [producer.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const offerFilterOpts = useMemo(
    () => ({ excludePreviewFixtures: supabaseReadActive }),
    [supabaseReadActive]
  );

  const upcomingSessions = useMemo(
    () => getActivePublishedTastingSessions(producer, now, offerFilterOpts),
    [producer, now, offerFilterOpts]
  );
  const expiredSessions = useMemo(
    () => getExpiredPublishedTastingSessions(producer, now),
    [producer, now]
  );
  const publishedStockists = useMemo(
    () => getActivePublishedStockists(producer, offerFilterOpts),
    [producer, offerFilterOpts]
  );
  const primaryAction = useMemo(
    () => getPrimaryProducerAction(producer, now, offerFilterOpts),
    [producer, now, offerFilterOpts]
  );

  const linkedRecommendations = useMemo(
    () => getLinkedRecommendationsForProducer(producer, allRecommendations),
    [producer, allRecommendations]
  );

  const primaryLinkedRec = useMemo(() => {
    if (producer.primaryLinkedRecommendationId) {
      const exact = linkedRecommendations.find(
        (r) => String(r.id).trim() === String(producer.primaryLinkedRecommendationId).trim()
      );
      if (exact) return exact;
    }
    return linkedRecommendations[0] || null;
  }, [producer.primaryLinkedRecommendationId, linkedRecommendations]);

  const secondaryLinkedRecs = useMemo(() => {
    if (!primaryLinkedRec) return linkedRecommendations;
    return linkedRecommendations.filter((r) => String(r.id) !== String(primaryLinkedRec.id));
  }, [linkedRecommendations, primaryLinkedRec]);

  const resolvedHeroSrc = getOptimizedImageUrl(producer.heroImage);
  const originDisplay = `${loc.originPlace} · ${loc.originRegionLabel}`;

  const openTastingSheet = () => {
    setSubmitError(null);
    setSubmitSuccessRef(null);
    setClientRequestId(generateClientRequestUuid());
    setSelectedSessionId(upcomingSessions[0]?.id || '');
    setTastingSheetOpen(true);
  };

  const handleToggleSaveIdea = () => {
    const ideaId = `idea_${producer.id}`;
    if (savedAsIdea) {
      removeSavedProducerPlanItem(ideaId);
      setSavedAsIdea(false);
    } else {
      upsertSavedProducerPlanItem({
        id: ideaId,
        producerId: producer.id,
        producerName: loc.productName,
        originDisplay,
        heroImage: producer.heroImage,
        kind: 'idea',
        state: 'saved_idea',
        savedAt: new Date().toISOString(),
        linkedRecommendationId:
          producer.primaryLinkedRecommendationId || producer.linkedRecommendationIds[0],
      });
      setSavedAsIdea(true);
    }
  };

  const selectedSession: MadeInSerbiaTastingSession | undefined = upcomingSessions.find(
    (s) => s.id === selectedSessionId
  );

  const replyDeadline = useMemo(
    () =>
      selectedSession
        ? computeRealisticReplyDeadline(
            new Date(),
            selectedSession.requestDeadline,
            replyWindowHours
          )
        : null,
    [selectedSession, replyWindowHours]
  );

  const handleSubmitSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setSubmitError(copy.offlineEnquiryNotice);
      return;
    }
    if (!selectedSession) return;

    const trimmedName = visitorName.trim();
    const trimmedContact = visitorContact.trim();
    if (!trimmedName || !trimmedContact) {
      setSubmitError(replyCopy.contactRequiredError);
      return;
    }

    if (replyDeadline && !replyDeadline.isViable) {
      setSubmitError(replyCopy.sessionCutoffPassed);
      return;
    }

    const minGuests = selectedSession?.minGuests || 1;
    const maxGuests = selectedSession?.maxGuests || 12;
    const parsedPartySize = parsePartySizeInput(partySizeInput, minGuests, maxGuests);
    if (parsedPartySize === null) {
      setSubmitError(
        language === 'sr'
          ? `Unesite broj gostiju (${minGuests}–${maxGuests}).`
          : `Please enter the number of guests (${minGuests}–${maxGuests}).`
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const isEmail = trimmedContact.includes('@');
      const payload = buildProducerEnquiryPayload({
        producer,
        kind: 'tasting',
        session: selectedSession,
        partySize: parsedPartySize,
        visitorName: trimmedName,
        visitorEmail: isEmail ? trimmedContact : undefined,
        visitorPhone: !isEmail ? trimmedContact : undefined,
        personalNote,
        clientRequestId,
        replyDeadlineIso: replyDeadline?.replyBy.toISOString(),
        language,
      });

      const res = await onSubmitProducerEnquiry(payload);
      if (res.success) {
        setSubmitSuccessRef(res.referenceCode || 'REQ');
        setSavedAsIdea(true);
      } else {
        setSubmitError(res.error || copy.offlineEnquiryNotice);
      }
    } catch (err: any) {
      setSubmitError(err?.message || copy.offlineEnquiryNotice);
    } finally {
      setSubmitting(false);
    }
  };

  const renderStockistsPanel = () => {
    if (publishedStockists.length === 0) return null;
    return (
      <div
        data-testid="made-in-serbia-stockists-list"
        className="pt-3 pb-4 space-y-3.5"
      >
        {publishedStockists.map((stockist) => {
          const soldInDifferentCity =
            stockist.city.trim().toLowerCase() !== producer.originPlace.trim().toLowerCase();
          const localizedNote = resolveOperationalNote(
            stockist.notes,
            stockist.translationOverrides,
            language,
            'opening_note'
          );
          const policyLabel = stockist.visitPolicy
            ? (VISIT_POLICY_LABELS[lang] || VISIT_POLICY_LABELS.en)[stockist.visitPolicy]
            : null;
          return (
            <div
              key={stockist.id}
              data-testid={`made-in-serbia-stockist-${stockist.id}`}
              className="border-l-2 border-[#DCD6C9] pl-3.5 space-y-1"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-sans text-[15px] font-semibold text-[#2D3025] leading-snug">
                  {stockist.venueName}
                </p>
                {stockist.isPreviewFixture && (
                  <span className="shrink-0 font-sans text-[11px] font-medium text-[#7A4B12]">
                    {copy.previewFixtureBadge}
                  </span>
                )}
              </div>

              <p className="font-sans text-[13.5px] text-[#45433A] leading-snug">
                <span className="font-medium text-[#2D3025]">{copy.soldByLabel}:</span>{' '}
                {stockist.fulfilmentPartnerName} · {stockist.city}
              </p>

              {policyLabel && (
                <p className="font-sans text-[12.5px] font-medium text-[#800020] leading-snug">
                  {policyLabel}
                </p>
              )}

              {soldInDifferentCity && (
                <p className="font-sans text-[13px] text-[#6A675D] leading-snug">
                  {copy.madeInLabel} {loc.originPlace} ({loc.originRegionLabel})
                </p>
              )}

              {stockist.address && (
                <p className="font-sans text-[13px] text-[#5B584E] leading-snug">
                  {stockist.address}
                </p>
              )}

              {localizedNote && (
                <p className="font-sans text-[13px] text-[#5B584E] leading-relaxed">
                  {localizedNote}
                </p>
              )}

              <p className="font-sans text-[12px] text-[#7A776B]">
                {copy.checkedOnLabel}: {stockist.lastVerifiedAt}
              </p>
            </div>
          );
        })}
      </div>
    );
  };

  const sheetPortal =
    tastingSheetOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[130] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={copy.tastingDatesTitle}
          >
            <div
              className="bg-[#FAF9F5] w-full max-w-[460px] max-h-[88dvh] rounded-t-[20px] sm:rounded-[20px] border border-[#DFDAD0] shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-5 pt-4 pb-3.5 border-b border-[#E4DFD4] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h2 className="font-serif text-[23px] font-bold text-[#2D3025] leading-tight truncate">
                    {copy.tastingDatesTitle}
                  </h2>
                  <p className="font-sans text-[13px] text-[#5B584E] mt-0.5 truncate">
                    {loc.productName} · {copy.madeInLabel} {loc.originPlace}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTastingSheetOpen(false)}
                  aria-label={copy.closeLabel}
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-[#45433A] hover:bg-[#EAE5DC] transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto px-5 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] space-y-4">
                {!isOnline && (
                  <div
                    data-testid="made-in-serbia-offline-warning"
                    className="rounded-[10px] border border-[#D8CBB8] bg-[#F4EFE5] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[#45433A]"
                  >
                    <WifiOff size={16} className="shrink-0 mt-0.5 text-[#800020]" aria-hidden="true" />
                    <span>{copy.offlineEnquiryNotice}</span>
                  </div>
                )}

                {submitSuccessRef ? (
                  <div
                    data-testid="made-in-serbia-enquiry-success"
                    className="py-4 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="w-8 h-8 rounded-full bg-[#E3EFE5] text-[#1E4620] flex items-center justify-center shrink-0 mt-0.5">
                        <Check size={16} />
                      </span>
                      <div className="space-y-1">
                        <h3 className="font-serif text-[21px] font-bold text-[#2D3025]">
                          {copy.enquirySentTitle}
                        </h3>
                        <p className="font-sans text-[14.5px] text-[#45433A] leading-relaxed">
                          {copy.enquirySentSubtitle}
                        </p>
                        <p className="font-mono text-[12px] text-[#6E6C60]">
                          Ref: {submitSuccessRef}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-col gap-2">
                      {onOpenPlanner && (
                        <button
                          type="button"
                          onClick={() => {
                            setTastingSheetOpen(false);
                            onOpenPlanner();
                          }}
                          className="w-full min-h-[48px] rounded-[10px] bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] font-sans text-[15px] font-semibold transition-colors cursor-pointer"
                        >
                          {copy.viewInPlanner}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setTastingSheetOpen(false)}
                        className="w-full min-h-[44px] rounded-[10px] border border-[#DCD6C9] text-[#2D3025] font-sans text-[14.5px] font-medium hover:bg-[#F2EFE7] transition-colors cursor-pointer"
                      >
                        {copy.closeLabel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitSheet} className="space-y-4">
                    <div className="space-y-3">
                      <p className="font-sans text-[14px] text-[#45433A] leading-relaxed">
                        {copy.tastingDatesSubtitle}
                      </p>

                      <div className="space-y-2.5">
                        {upcomingSessions.map((session) => {
                          const isSelected = selectedSessionId === session.id;
                          const inclusionsText =
                            session.inclusionsTranslations?.[lang] || session.inclusions;
                          return (
                            <button
                              key={session.id}
                              type="button"
                              data-testid={`tasting-session-option-${session.id}`}
                              onClick={() => {
                                setSelectedSessionId(session.id);
                                setClientRequestId(generateClientRequestUuid());
                              }}
                              className={`w-full text-left p-3.5 rounded-[12px] border transition-colors cursor-pointer space-y-1.5 ${
                                isSelected
                                  ? 'border-[#800020] bg-[#800020]/[0.04]'
                                  : 'border-[#DFDAD0] bg-white hover:border-[#C5BEB0]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-serif text-[17px] font-bold text-[#2D3025] leading-snug">
                                  {formatSessionDateLabel(session.date, language)} · {session.localTime}
                                </p>
                                {session.isPreviewFixture && (
                                  <span className="text-[11px] font-sans font-medium text-[#7A4B12] shrink-0">
                                    {copy.previewFixtureBadge}
                                  </span>
                                )}
                              </div>

                              <p className="font-sans text-[13.5px] text-[#2D3025] flex items-center gap-1.5">
                                <MapPin size={14} className="shrink-0 text-[#800020]" aria-hidden="true" />
                                <span>
                                  {session.venueName}, {session.venueCity}
                                </span>
                              </p>

                              <p className="font-sans text-[13px] text-[#45433A]">
                                <span className="font-medium">{copy.hostedByLabel}:</span>{' '}
                                {session.hostName}
                                {session.fulfilmentPartnerName &&
                                session.fulfilmentPartnerName !== session.hostName
                                  ? ` (${session.fulfilmentPartnerName})`
                                  : ''}
                              </p>

                              <div className="font-sans text-[12.5px] text-[#5B584E] space-y-0.5 pt-0.5">
                                {session.languages.length > 0 && (
                                  <p>
                                    {copy.languageLabel}: {session.languages.join(', ')}
                                  </p>
                                )}
                                {inclusionsText && (
                                  <p>
                                    {copy.inclusionsLabel}: {inclusionsText}
                                  </p>
                                )}
                                {session.priceDisplay && <p>{session.priceDisplay}</p>}
                                {(session.minGuests || session.maxGuests) && (
                                  <p>
                                    {copy.groupSizeLabel}: {session.minGuests || 1}–
                                    {session.maxGuests || 10}
                                  </p>
                                )}
                                {session.requestDeadline && (
                                  <p className="inline-flex items-center gap-1">
                                    <Clock size={12} aria-hidden="true" />
                                    <span>
                                      {copy.requestDeadlineLabel}:{' '}
                                      {session.requestDeadline.replace('T', ' ')}
                                    </span>
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {replyDeadline && (
                      <div
                        data-testid="made-in-serbia-reply-window"
                        className={`rounded-[10px] px-3.5 py-2.5 text-[13px] border flex items-start gap-2 ${
                          replyDeadline.isViable
                            ? 'bg-[#F5F2EB] border-[#DFDAD0] text-[#45433A]'
                            : 'bg-[#800020]/8 border-[#800020]/30 text-[#800020]'
                        }`}
                      >
                        <Clock size={15} className="shrink-0 mt-0.5 text-[#800020]" aria-hidden="true" />
                        <span>
                          {replyDeadline.isViable
                            ? `${replyCopy.expectedReplyPrefix} ${replyDeadline.displayText}`
                            : replyCopy.sessionCutoffPassed}
                        </span>
                      </div>
                    )}

                    {/* Concierge Prefill Fields */}
                    <div className="space-y-3 pt-1 border-t border-[#E4DFD4]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="font-sans text-[13px] font-medium text-[#2D3025]">
                            {copy.preferredNameLabel}
                          </span>
                          <input
                            type="text"
                            required
                            value={visitorName}
                            onChange={(e) => setVisitorName(e.target.value)}
                            placeholder="Alex"
                            className="w-full min-h-[44px] px-3 rounded-[10px] border border-[#D8D2C5] bg-white font-sans text-[15px] text-[#2D3025] focus:outline-none focus:border-[#800020]"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="font-sans text-[13px] font-medium text-[#2D3025]">
                            {copy.partySizeLabel}
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            autoComplete="off"
                            placeholder="2"
                            value={partySizeInput}
                            onChange={(e) => setPartySizeInput(sanitizePartySizeInput(e.target.value, 2))}
                            onBlur={() => {
                              const parsed = parsePartySizeInput(
                                partySizeInput,
                                selectedSession?.minGuests || 1,
                                selectedSession?.maxGuests || 12
                              );
                              if (parsed !== null) setPartySizeInput(String(parsed));
                            }}
                            className="w-full min-h-[44px] px-3 rounded-[10px] border border-[#D8D2C5] bg-white font-sans text-[16px] sm:text-[15px] text-[#2D3025] tabular-nums focus:outline-none focus:border-[#800020]"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <span className="font-sans text-[13px] font-medium text-[#2D3025]">
                          {replyCopy.contactRequiredLabel}
                        </span>
                        <input
                          type="text"
                          required
                          value={visitorContact}
                          onChange={(e) => setVisitorContact(e.target.value)}
                          placeholder="name@example.com or +381..."
                          className="w-full min-h-[44px] px-3 rounded-[10px] border border-[#D8D2C5] bg-white font-sans text-[15px] text-[#2D3025] focus:outline-none focus:border-[#800020]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="font-sans text-[13px] font-medium text-[#2D3025]">
                          {copy.personalNoteLabel}
                        </span>
                        <textarea
                          rows={2}
                          maxLength={256}
                          value={personalNote}
                          onChange={(e) => setPersonalNote(e.target.value)}
                          className="w-full px-3 py-2 rounded-[10px] border border-[#D8D2C5] bg-white font-sans text-[14.5px] text-[#2D3025] focus:outline-none focus:border-[#800020]"
                        />
                      </label>
                    </div>

                    <p className="font-sans text-[12.5px] text-[#5B584E] leading-relaxed">
                      {copy.directTermsNotice}
                    </p>

                    {submitError && (
                      <p className="font-sans text-[13px] text-[#800020] font-medium">
                        {submitError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || !isOnline || Boolean(replyDeadline && !replyDeadline.isViable)}
                      data-testid="made-in-serbia-submit-enquiry"
                      className="w-full min-h-[48px] rounded-[10px] bg-[#800020] hover:bg-[#6A001A] disabled:opacity-50 text-[#FAF9F5] font-sans text-[15.5px] font-semibold transition-colors cursor-pointer"
                    >
                      {submitting ? '...' : copy.requestPlaces}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <article
      data-testid="made-in-serbia-detail-view"
      className="pt-1 pb-28"
    >
      {/* Back to Made in Serbia */}
      <button
        type="button"
        data-testid="made-in-serbia-detail-back"
        onClick={onBack}
        className="min-h-[44px] -ml-1.5 px-1.5 inline-flex items-center gap-1 text-[#800020] hover:text-[#5E0017] font-sans text-[15px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-md"
      >
        <ChevronLeft size={18} strokeWidth={1.9} aria-hidden="true" />
        <span>{copy.backToMadeInSerbia}</span>
      </button>

      {/* Rounded Landscape Hero Photo */}
      <div className="mt-1.5 w-full aspect-[16/10] rounded-[14px] overflow-hidden bg-[#ECE8DE]">
        {!lowSignalMode && resolvedHeroSrc ? (
          <img
            src={resolvedHeroSrc}
            alt={producer.heroAlt || loc.productName}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center px-6 text-center bg-[#EFECE3]">
            <span className="font-serif text-[22px] font-bold text-[#45433A]">
              {loc.productName}
            </span>
          </div>
        )}
      </div>

      {/* Product Title, Named Maker (if verified), Origin */}
      <h1
        data-testid="made-in-serbia-detail-title"
        className="mt-4 font-serif text-[34px] sm:text-[36px] leading-[1.08] font-bold tracking-[-0.02em] text-[#2D3025]"
      >
        {loc.productName}
      </h1>

      <p
        data-testid="made-in-serbia-detail-origin"
        className="mt-1 font-sans text-[15.5px] leading-snug text-[#524F45]"
      >
        {originDisplay}
      </p>

      {producer.makerVerified && producer.namedMaker?.trim() && (
        <p className="mt-0.5 font-sans text-[14.5px] font-medium text-[#2D3025]">
          {copy.makerLabel}: {producer.namedMaker.trim()}
        </p>
      )}

      {/* Editorial Hairline Divider */}
      <div className="my-4 h-[1px] bg-[#DFDAD0]" aria-hidden="true" />

      {/* Italic Editorial Lead & Concise Story */}
      <p className="font-serif italic text-[18px] leading-[1.45] text-[#2D3025]">
        {loc.editorialLead}
      </p>

      {loc.editorialStory && (
        <p className="mt-2.5 font-sans text-[14.5px] leading-[1.6] text-[#45433A]">
          {loc.editorialStory}
        </p>
      )}

      {/* Single Primary Action Priority Area (V1: Tastings & Stockists only) */}
      <div className="mt-5 space-y-2.5" data-testid="made-in-serbia-actions">
        {primaryAction === 'tasting_dates' && (
          <>
            <button
              type="button"
              data-testid="made-in-serbia-primary-tasting-btn"
              onClick={openTastingSheet}
              className="w-full min-h-[48px] px-5 rounded-[10px] bg-[#800020] hover:bg-[#6A001A] active:scale-[0.99] text-[#FAF9F5] font-sans text-[15.5px] font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-2"
            >
              {copy.seeTastingDates}
            </button>

            {publishedStockists.length > 0 && (
              <div className="border-y border-[#DFDAD0]">
                <button
                  type="button"
                  data-testid="made-in-serbia-stockists-toggle"
                  aria-expanded={stockistsExpanded}
                  onClick={() => setStockistsExpanded((prev) => !prev)}
                  className="w-full min-h-[48px] py-3 flex items-center justify-between gap-2 text-left font-sans text-[15.5px] font-medium text-[#2D3025] hover:text-[#800020] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>{copy.whereToTasteOrBuy}</span>
                    <ChevronDown
                      size={16}
                      strokeWidth={1.9}
                      aria-hidden="true"
                      className={`transition-transform duration-150 ${
                        stockistsExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>
                {stockistsExpanded && renderStockistsPanel()}
              </div>
            )}
          </>
        )}

        {primaryAction === 'where_to_buy' && (
          <>
            <button
              type="button"
              data-testid="made-in-serbia-primary-stockists-btn"
              aria-expanded={stockistsExpanded}
              onClick={() => setStockistsExpanded((prev) => !prev)}
              className="w-full min-h-[48px] px-5 rounded-[10px] bg-[#800020] hover:bg-[#6A001A] active:scale-[0.99] text-[#FAF9F5] font-sans text-[15.5px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-2"
            >
              <span>{copy.whereToTasteOrBuy}</span>
              <ChevronDown
                size={17}
                strokeWidth={2}
                aria-hidden="true"
                className={`transition-transform duration-150 ${
                  stockistsExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {stockistsExpanded && (
              <div className="border-b border-[#DFDAD0]">{renderStockistsPanel()}</div>
            )}
          </>
        )}

        {primaryAction === 'editorial_only' && (
          <div className="border-y border-[#DFDAD0] py-3.5 space-y-2">
            <p className="font-sans text-[14px] text-[#524F45] leading-relaxed">
              {copy.noConfirmedOffersNote}
            </p>
          </div>
        )}

        {/* Expired session transparency note (online & offline device-clock checked) */}
        {expiredSessions.length > 0 && upcomingSessions.length === 0 && (
          <p
            data-testid="made-in-serbia-expired-notice"
            className="font-sans text-[13px] text-[#6E6C60] leading-snug"
          >
            {copy.expiredSessionsNotice}
          </p>
        )}

        {/* Quiet Save to Planner bookmark + Offline status indicator */}
        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="made-in-serbia-save-idea-btn"
            onClick={handleToggleSaveIdea}
            className={`min-h-[44px] inline-flex items-center gap-1.5 font-sans text-[14px] font-medium transition-colors cursor-pointer ${
              savedAsIdea ? 'text-[#1E4620]' : 'text-[#524F45] hover:text-[#2D3025]'
            }`}
          >
            {savedAsIdea ? (
              <Check size={15} strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <Bookmark size={15} strokeWidth={1.8} aria-hidden="true" />
            )}
            <span>{savedAsIdea ? copy.savedInPlanner : copy.saveToPlanner}</span>
          </button>

          {!isOnline && (
            <span className="inline-flex items-center gap-1 font-sans text-[12.5px] text-[#6E6C60]">
              <WifiOff size={13} aria-hidden="true" />
              <span>{copy.offlineReadableBadge}</span>
            </span>
          )}
        </div>
      </div>

      {/* Verified Travel / Customs / Baggage Guidance (shown ONLY when officially verified) */}
      {producer.travelGuidance.length > 0 && (
        <div
          data-testid="made-in-serbia-travel-guidance"
          className="mt-5 pt-4 border-t border-[#DFDAD0] space-y-1.5"
        >
          <p className="font-sans text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#5B584E] flex items-center gap-1.5">
            <Info size={13} className="text-[#800020] shrink-0" aria-hidden="true" />
            <span>{copy.travelGuidanceHeading}</span>
          </p>
          {producer.travelGuidance.map((note) => (
            <p
              key={note.id}
              className="font-sans text-[13.5px] leading-relaxed text-[#45433A]"
            >
              {note.text[lang] || note.text.en}
            </p>
          ))}
        </div>
      )}

      {/* Quiet Editorial Linked Outing Link matching mockup bottom: "Explore Sremski Karlovci →" */}
      {primaryLinkedRec && (
        <div className="mt-5 pt-3 border-t border-[#DFDAD0] space-y-1">
          <button
            type="button"
            data-testid={`made-in-serbia-linked-rec-${primaryLinkedRec.id}`}
            onClick={() => onOpenLinkedRecommendation(String(primaryLinkedRec.id))}
            className="min-h-[44px] py-1.5 inline-flex items-center gap-1.5 font-sans text-[15.5px] font-medium text-[#800020] hover:text-[#5E0017] transition-colors cursor-pointer text-left"
          >
            <span>
              {loc.primaryLinkLabel ||
                `${copy.exploreOutingPrefix} ${getLocalizedValue(
                  primaryLinkedRec,
                  'title',
                  language
                )}`}
            </span>
            <ArrowRight size={16} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
          </button>

          {secondaryLinkedRecs.length > 0 && (
            <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1">
              {secondaryLinkedRecs.slice(0, 3).map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => onOpenLinkedRecommendation(String(rec.id))}
                  className="min-h-[40px] inline-flex items-center gap-1 font-sans text-[13.5px] text-[#524F45] hover:text-[#800020] transition-colors cursor-pointer"
                >
                  <span>{getLocalizedValue(rec, 'title', language)}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {sheetPortal}
    </article>
  );
};

export default MadeInSerbiaDetailView;
