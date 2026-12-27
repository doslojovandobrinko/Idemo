/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Trash2, MapPin, Clock, Car, Euro, Globe, Phone, Zap, ChevronLeft, ChevronRight, X, Mail, MessageSquare, ExternalLink, CheckCircle2, User } from 'lucide-react';
import { Recommendation, ConfirmedArrangementRecord, InquiryRecordV2 } from '../types';
import { UI_TRANSLATIONS as TRANSLATIONS } from '../data/translations/loader';
import { getLocalizedValue, formatCategory, formatCurrencyByLanguage } from '../lib/utils';
import { triggerHaptic, CONCIERGE_T } from '../App';
import { LazyImage } from './LazyImage';
import { safeStorage } from '../lib/safeStorage';
import { getInquiryByRecommendationId, getInquiriesByRecommendationId, getInquiryById, normalizeInquiryDateIso, getVisitorCredential, removeVisitorCredential, removeInquiryRecordV2, removeInquiryById, removeInquiryByRecommendation, markProposalAsSeen, removeSeenProposal, isProposalSeen, getUnreadProposalsCount, updateInquiryServerStatusV2, getCachedProposalByServerId, updateInquiryCachedProposalV2, clearCachedProposalV2, getConfirmedArrangementByServerId, saveConfirmedArrangementV2, clearConfirmedArrangementV2, isExplicitDevLocalFixtureMatch, isValidProposalIdentityMatch } from '../lib/inquiryStorage';
import { submitInquiry, fetchActiveProposal, fetchInquiryStatus, markProposalReadOnBackend, confirmProposal, declineProposal, executeAuthoritativeConfirmProposal, executeAuthoritativeDeclineProposal, cancelInquiry, counterProposal, requestAlternativeProposal, fetchPartnerIntroduction, PartnerIntroductionResult } from '../lib/inquiryService';
import { executeCoordinatedVisitorRequest } from '../lib/visitorRateCoordinator';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import { routeOutboundAction } from '../lib/outboundRouter';
import { ensureEnglishSync } from '../lib/inquiryTranslation';
import { badgingService } from '../lib/badgingService';
import { unmarkPartnerInquiriesAsSeen } from '../lib/partnerBadgeStorage';
import { inferCountryFromInquiry } from '../lib/destinationIsolation';
import { findCountryConfigStrict, getPersistedCountryId, normalizeCountryId } from '../config/countries';
import {
  getConciergeUnavailabilityCopy,
  hasAlternativeLanguageChoice,
  isPartnerUnavailabilityOutcome,
  UNAVAILABLE_SEEN_SIGNATURE,
} from '../lib/conciergeUnavailabilityCopy';
import {
  buildDestinationLocalTimeWindow,
  buildProposalSeenSignature,
  evaluateProposalExpiry,
  formatDestinationScheduleWindow,
  formatDestinationTimestamp,
  isAuthorizedSyntheticDevContext,
} from '../lib/proposalLifecycleUtils';
import { formatMoodDurationLabel, formatMoodBudgetDisplay } from '../lib/moodOrbitRange';
import {
  buildIcsAllDayDateRange,
  escapeIcsText,
  formatLocalCalendarDateIso,
  formatPlannerDisplayDate,
  getDestinationTodayIso,
  parseLocalCalendarDate,
} from '../lib/plannerDates';
import { extractSingleEditorialSentence } from './HomeRecommendationCard';
import { getMedicalSubcategoryLabel } from '../lib/medicalTourismConfig';
import {
  buildJourneyOriginContextFromLeg,
  buildPrivacySafeIcsJourneyLines,
  containsRawCoordinates,
  formatLegTravelSummary,
  formatReturnLegSummary,
  isLiveGpsOriginLabel,
  isSensitiveMedicalLocationLabel,
  sanitizeOriginForPartnerPrefill,
  type JourneyOriginContext,
  type PersistedJourneyOriginMeta,
  type ResolvedJourneyLeg,
} from '../lib/journeyOrigin';

function getPartnerMonogram(name?: string): string {
  if (!name) return 'PTR';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function sanitizePhoneForWhatsApp(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export type SupportedPlanCardLang = 'en' | 'sr' | 'hu' | 'de' | 'es' | 'ru' | 'zh';

export const PARTNER_INTRO_UNAVAILABLE_COPY: Record<SupportedPlanCardLang, string> = {
  en: 'Partner introduction is currently unavailable.',
  sr: 'Predstavljanje partnera trenutno nije dostupno.',
  hu: 'A partner bemutatkozása jelenleg nem érhető el.',
  de: 'Die Partnervorstellung ist derzeit nicht verfügbar.',
  es: 'La presentación del socio no está disponible en este momento.',
  ru: 'Представление партнёра временно недоступно.',
  zh: '合作伙伴简介暂不可用。',
};

export interface VisitorPartnerIntroDisplayResult {
  hasApprovedIntro: boolean;
  text: string;
  source: 'active_proposal' | 'intro_data' | 'unavailable';
}

function normalizeIntroLang(language?: string | null): SupportedPlanCardLang {
  const code = String(language || 'en').trim().toLowerCase().slice(0, 2);
  if (code in PARTNER_INTRO_UNAVAILABLE_COPY) {
    return code as SupportedPlanCardLang;
  }
  return 'en';
}

function normalizeOptionalId(value?: string | null): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeOptionalIntroText(value?: string | null): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * AUD-038 / Safeguard 5 deterministic visitor partner-introduction resolver.
 * Never fabricates a biography or leaks stale, mismatched, unapproved, or explicitly cleared text.
 */
export function resolveVisitorPartnerIntroductionDisplay(params: {
  activeProposal: {
    proposal_found?: boolean;
    match_id?: string | null;
    response_id?: string | null;
    partner_code?: string | null;
    partner_name?: string | null;
    partner_intro?: string | null;
  } | null | undefined;
  introData: (PartnerIntroductionResult & {
    match_id?: string | null;
    response_id?: string | null;
  }) | null | undefined;
  language?: string | null;
  expectedIdentity?: {
    match_id?: string | null;
    response_id?: string | null;
  } | null;
}): VisitorPartnerIntroDisplayResult {
  const unavailableText = PARTNER_INTRO_UNAVAILABLE_COPY[normalizeIntroLang(params.language)];
  const unavailable: VisitorPartnerIntroDisplayResult = {
    hasApprovedIntro: false,
    text: unavailableText,
    source: 'unavailable',
  };

  const proposal = params.activeProposal;
  if (!proposal || proposal.proposal_found === false) {
    return unavailable;
  }

  const propMatchId = normalizeOptionalId(proposal.match_id);
  const propResponseId = normalizeOptionalId(proposal.response_id);
  if (!propMatchId || !propResponseId) {
    return unavailable;
  }

  if (params.expectedIdentity) {
    const expMatchId = normalizeOptionalId(params.expectedIdentity.match_id);
    const expResponseId = normalizeOptionalId(params.expectedIdentity.response_id);
    if (!expMatchId || !expResponseId || expMatchId !== propMatchId || expResponseId !== propResponseId) {
      return unavailable;
    }
  }

  const intro = params.introData ?? null;
  const propPartnerCode = normalizeOptionalId(proposal.partner_code).toUpperCase();

  let introIdentityMatches = true;
  if (intro) {
    const introMatchId = normalizeOptionalId(intro.match_id);
    const introResponseId = normalizeOptionalId(intro.response_id);
    const introPartnerCode = normalizeOptionalId(intro.partner_code).toUpperCase();

    if (introMatchId && introMatchId !== propMatchId) {
      introIdentityMatches = false;
    }
    if (introResponseId && introResponseId !== propResponseId) {
      introIdentityMatches = false;
    }
    if (introPartnerCode && propPartnerCode && introPartnerCode !== propPartnerCode) {
      introIdentityMatches = false;
    }
  }

  // If the authoritative introduction endpoint explicitly confirmed no approved introduction
  // is available for this current match, do not display stale cached proposal intro text.
  if (intro && introIdentityMatches && intro.success === true && intro.introduction_available === false) {
    return unavailable;
  }

  const explicitProposalIntroNull = 'partner_intro' in proposal && proposal.partner_intro === null;
  const proposalIntroText = normalizeOptionalIntroText(proposal.partner_intro);
  const introDataApprovedText =
    intro && introIdentityMatches && intro.success === true && intro.introduction_available === true
      ? normalizeOptionalIntroText(intro.introduction)
      : '';

  if (explicitProposalIntroNull) {
    // Explicit null on the active proposal clears previously cached intro unless fresh
    // identity-matched authoritative introData explicitly provides an approved text
    // with matching match/response or partner identity.
    const introExplicitlyBound = Boolean(
      intro &&
        introIdentityMatches &&
        (normalizeOptionalId(intro.match_id) === propMatchId ||
          (propPartnerCode && normalizeOptionalId(intro.partner_code).toUpperCase() === propPartnerCode))
    );
    if (introExplicitlyBound && introDataApprovedText) {
      return { hasApprovedIntro: true, text: introDataApprovedText, source: 'intro_data' };
    }
    return unavailable;
  }

  if (proposalIntroText) {
    return { hasApprovedIntro: true, text: proposalIntroText, source: 'active_proposal' };
  }

  if (introDataApprovedText) {
    return { hasApprovedIntro: true, text: introDataApprovedText, source: 'intro_data' };
  }

  return unavailable;
}

const MONTH_NAMES: Record<string, string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  sr: ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Jun', 'Jul', 'Avgust', 'Septembar', 'Oktobar', 'Novembar', 'Decembar'],
  hu: ['Január', 'Február', 'Március', 'Április', 'Május', 'Június', 'Július', 'Augusztus', 'Szeptember', 'Október', 'November', 'December'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  es: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  zh: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月']
};

const WEEKDAY_NAMES: Record<string, string[]> = {
  en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
  sr: ['Ned', 'Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub'],
  hu: ['Vas', 'Hét', 'Ked', 'Sze', 'Csü', 'Pén', 'Szo'],
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  es: ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  zh: ['日', '一', '二', '三', '四', '五', '六']
};

const CALENDAR_TR: Record<string, {
  google_title: string;
  google_desc: string;
  apple_title: string;
  apple_desc: string;
  help_text: string;
}> = {
  en: {
    google_title: "Google Calendar",
    google_desc: "Direct sync for Android, Chrome, and Gmail.",
    apple_title: "iCalendar / ICS File",
    apple_desc: "Universal file for Apple Calendar (iPhone/Mac) and Outlook.",
    help_text: "Choose how you want to add this event:"
  },
  sr: {
    google_title: "Google Kalendar",
    google_desc: "Direktna sinhronizacija za Android i Gmail.",
    apple_title: "iCalendar / ICS Fajl",
    apple_desc: "Univerzalni fajl za Apple Kalendar (iPhone/Mac) i Outlook.",
    help_text: "Izaberite način dodavanja događaja:"
  },
  de: {
    google_title: "Google Kalender",
    google_desc: "Direkte Synchronisation für Android und Gmail.",
    apple_title: "iCalendar / ICS Datei",
    apple_desc: "Universelle Datei für Apple Kalender (iPhone/Mac) und Outlook.",
    help_text: "Wählen Sie eine Option:"
  },
  es: {
    google_title: "Google Calendar",
    google_desc: "Sincronización directa para Android y Gmail.",
    apple_title: "iCalendar / Archivo ICS",
    apple_desc: "Archivo universal para Apple Calendar y Outlook.",
    help_text: "Elija cómo agregar el evento:"
  },
  ru: {
    google_title: "Google Календарь",
    google_desc: "Прямая синхронизация для Android и Gmail.",
    apple_title: "iCalendar / Файл ICS",
    apple_desc: "Файл для Apple Календаря (iPhone/Mac) и Outlook.",
    help_text: "Выберите способ синхронизации:"
  },
  hu: {
    google_title: "Google Naptár",
    google_desc: "Közvetlen szinkronizálás Android, Chrome és Gmail rendszerhez.",
    apple_title: "iCalendar / ICS fájl",
    apple_desc: "Univerzális fájl Apple Naptárhoz (iPhone/Mac) és Outlookhoz.",
    help_text: "Válassza ki az esemény hozzáadásának módját:"
  },
  zh: {
    google_title: "谷歌日历 (Google Calendar)",
    google_desc: "适用于安卓系统 (Android)、Chrome 及 Gmail 一键同步。",
    apple_title: "iCalendar / ICS 文件",
    apple_desc: "通用日历文件，完美支持苹果设备 (iPhone/Mac) 及 Outlook。",
    help_text: "请选择同步选项："
  }
};

const PLAN_CARD_TR: Record<string, {
  set_date: string;
  add_to_calendar: string;
  reschedule: string;
  reschedule_item: string;
  cancel: string;
  save: string;
}> = {
  en: {
    set_date: "Set Date",
    add_to_calendar: "Add to Calendar",
    reschedule: "Set Date",
    reschedule_item: "Set Date",
    cancel: "Cancel",
    save: "Save"
  },
  sr: {
    set_date: "Постави датум",
    add_to_calendar: "Kalendar",
    reschedule: "Постави датум",
    reschedule_item: "Постави датум",
    cancel: "Откажи",
    save: "Сачувај"
  },
  es: {
    set_date: "Fijar fecha",
    add_to_calendar: "Al calendario",
    reschedule: "Fijar fecha",
    reschedule_item: "Fijar fecha",
    cancel: "Cancelar",
    save: "Guardar"
  },
  de: {
    set_date: "Datum festlegen",
    add_to_calendar: "In Kalender",
    reschedule: "Datum festlegen",
    reschedule_item: "Datum festlegen",
    cancel: "Abbrechen",
    save: "Speichern"
  },
  ru: {
    set_date: "Выбрать дату",
    add_to_calendar: "В календарь",
    reschedule: "Выбрать дату",
    reschedule_item: "Выбрать дату",
    cancel: "Отмена",
    save: "Сохранить"
  },
  hu: {
    set_date: "Dátum megadása",
    add_to_calendar: "Naptárba",
    reschedule: "Dátum megadása",
    reschedule_item: "Dátum megadása",
    cancel: "Mégse",
    save: "Mentés"
  },
  zh: {
    set_date: "选择日期",
    add_to_calendar: "加回历",
    reschedule: "选择日期",
    reschedule_item: "选择日期",
    cancel: "取消",
    save: "保存"
  }
};

const ARRANGE_TR: Record<string, any> = {
  en: {
    arrange_this: "REQUEST A LOCAL GUIDE",
    request_arrangement: "Request Arrangement",
    preferred_time: "Preferred Time",
    personal_notes: "Personal Notes",
    notes_placeholder: "e.g., Party size, dietary bounds, language needs...",
    assistance_requested: "Assistance Requested",
    under_review: "Under Review",
    arrangement_confirmed: "Arrangement Confirmed",
    inquiry_reference: "Inquiry Reference",
    regarding: "Regarding",
    time_placeholder: "e.g., 14:00, Morning, Evening...",
    direct_contact_title: "DIRECT VENUE & VISIT INFO",
    direct_contact_desc: "While partners are engaged, you may reach the venue or view visiting details directly:",
  },
  sr: {
    arrange_this: "REQUEST A LOCAL GUIDE",
    request_arrangement: "Zatraži ugovaranje",
    preferred_time: "Željeno vreme",
    personal_notes: "Lične zabeleške",
    notes_placeholder: "npr. Broj osoba, dijetetska ograničenja, jezik...",
    assistance_requested: "Zahtevana asistencija",
    under_review: "Pod revizijom",
    arrangement_confirmed: "Ugovaranje potvrđeno",
    inquiry_reference: "Referenca upita",
    regarding: "Povodom",
    time_placeholder: "npr. 14:00, prepodne, veče...",
    direct_contact_title: "DIREKTNE INFORMACIJE I KONTAKT LOKACIJE",
    direct_contact_desc: "Dok su partneri zauzeti, lokaciju možete kontaktirati ili posetiti direktno:",
  },
  es: {
    arrange_this: "REQUEST A LOCAL GUIDE",
    request_arrangement: "Solicitar arreglo",
    preferred_time: "Hora preferida",
    personal_notes: "Notas personales",
    notes_placeholder: "Ej. Número de personas, restricciones, idioma...",
    assistance_requested: "Asistencia solicitada",
    under_review: "Bajo revisión",
    arrangement_confirmed: "Arreglo confirmado",
    inquiry_reference: "Referencia de la solicitud",
    regarding: "Respecto a",
    time_placeholder: "Ej. 14:00, mañana, tarde...",
    direct_contact_title: "CONTACTO DIRECTO DEL LUGAR",
    direct_contact_desc: "Mientras los socios están ocupados, puede contactar el lugar directamente:",
  },
  de: {
    arrange_this: "REQUEST A LOCAL GUIDE",
    request_arrangement: "Termin anfragen",
    preferred_time: "Bevorzugte Uhrzeit",
    personal_notes: "Eigene Anmerkungen",
    notes_placeholder: "z.B. Personenanzahl, Diät, Sprache...",
    assistance_requested: "Unterstützung angefragt",
    under_review: "Wird geprüft",
    arrangement_confirmed: "Termin bestätigt",
    inquiry_reference: "Anfrage-Referenz",
    regarding: "Betrifft",
    time_placeholder: "z.B. 14:00 Uhr, Vormittag, Abend...",
    direct_contact_title: "DIREKTER KONTAKT ZUM STANDORT",
    direct_contact_desc: "Während unsere Partner ausgelastet sind, können Sie den Ort direkt kontaktieren:",
  },
  ru: {
    arrange_this: "REQUEST A LOCAL GUIDE",
    request_arrangement: "Запросить организацию",
    preferred_time: "Удобное время",
    personal_notes: "Личные заметки",
    notes_placeholder: "например, размер группы, диета, язык...",
    assistance_requested: "Запрошена помощь",
    under_review: "На рассмотрении",
    arrangement_confirmed: "Организация подтверждена",
    inquiry_reference: "Номер запроса",
    regarding: "По поводу",
    time_placeholder: "например, 14:00, утро, вечер...",
    direct_contact_title: "ПРЯМОЙ КОНТАКТ С ЛОКАЦИЕЙ",
    direct_contact_desc: "Пока партнеры заняты, вы можете связаться напрямую:",
  },
  zh: {
    arrange_this: "REQUEST A LOCAL GUIDE",
    request_arrangement: "申请专属安排",
    preferred_time: "首选时间",
    personal_notes: "专属备注",
    notes_placeholder: "例如：人数、饮食限制、语言需求等...",
    assistance_requested: "已申请服务",
    under_review: "正在审核中",
    arrangement_confirmed: "安排已确认",
    inquiry_reference: "查询参考号",
    regarding: "关于项目",
    time_placeholder: "例如：14:00、上午、晚上...",
    direct_contact_title: "场地直接联络信息",
    direct_contact_desc: "在合作伙伴忙碌期间，您可以直接联络场地：",
  },
  hu: {
    arrange_this: "HELYI SZAKÉRTŐ KÉRÉSE",
    request_arrangement: "Szervezés kérése",
    preferred_time: "Preferált időpont",
    personal_notes: "Személyes megjegyzések",
    notes_placeholder: "pl. Létszám, étkezési igények, nyelvi kérés...",
    assistance_requested: "Segítség kérve",
    under_review: "Áttekintés alatt",
    arrangement_confirmed: "Szervezés megerősítve",
    inquiry_reference: "Érdeklődési azonosító",
    regarding: "Élmény",
    time_placeholder: "pl. 14:00, délelőtt, este...",
    direct_contact_title: "KÖZVETLEN HELYSZÍNI INFORMÁCIÓK",
    direct_contact_desc: "Önálló látogatásához az alábbi gyakorlati adatokat használhatja:",
  }
};

export interface PlanCardItem extends Recommendation {
  isAvailable?: boolean;
  journeyOrigin?: PersistedJourneyOriginMeta;
}

interface PlanCardProps {
  item: PlanCardItem;
  language: string;
  onRemove: (id: string) => void;
  onUpdateDate: (id: string, date: string) => void;
  onSelectRec?: (id: string, journeyOrigin?: JourneyOriginContext) => void;
  journeyLeg?: ResolvedJourneyLeg | null;
  orbTime?: number;
  orbBudget?: number;
  lowSignalMode?: boolean;
  autoOpenInquiry?: boolean;
  initialNote?: string;
  hideRemoveButton?: boolean;
  onSubmissionSuccess?: (rec: Recommendation, effectiveDate: string) => void;
  initialTailorDraft?: {
    requestId: string;
    pickupPlace: string;
    transportMode: 'partner_pickup' | 'own_car';
    notes: string;
  } | null;
  onConsumeTailorDraft?: () => void;
}

const LANGUAGE_REQ_OPTIONS = [
  'English',
  'Serbian',
  'German',
  'Hungarian',
  'Spanish',
  'Russian',
  'Chinese',
  'French',
  'Italian',
  'Croatian',
  'Montenegrin',
];
const PARTY_SIZE_OPTIONS = ['1', '2', '3', '4', '5-7', '8+'];
const QUICK_TIME_SLOTS = ['09:00', '11:00', '14:00', '18:00'];

export default function PlanCard({ item, language, onRemove, onUpdateDate, onSelectRec, journeyLeg = null, orbTime, orbBudget, lowSignalMode = false, autoOpenInquiry = false, initialNote, hideRemoveButton = false, onSubmissionSuccess, initialTailorDraft = null, onConsumeTailorDraft }: PlanCardProps) {
  if (!item || !item.id) return null;

  const t = TRANSLATIONS[language] || TRANSLATIONS['en'];

  const [isExpanded, setIsExpanded] = React.useState(Boolean(autoOpenInquiry));
  const [isBookingNewDate, setIsBookingNewDate] = React.useState(Boolean(autoOpenInquiry));
  const [isInquiryPanelOpen, setIsInquiryPanelOpen] = React.useState(true);
  const bookingFormRef = React.useRef<HTMLDivElement | null>(null);
  const inquiryPanelRef = React.useRef<HTMLDivElement | null>(null);
  const resolvedItemCountry = item.countryCode || (item as any).countryId || getPersistedCountryId();
  const cardDateIso = React.useMemo(() => {
    const parsed = parseLocalCalendarDate(item.scheduledDate);
    return parsed ? formatLocalCalendarDateIso(parsed) : (item.scheduledDate ? String(item.scheduledDate).trim().slice(0, 10) : '');
  }, [item.scheduledDate]);
  const [startDateInput, setStartDateInput] = React.useState<string>(() => {
    const parsed = parseLocalCalendarDate(item.scheduledDate);
    return parsed ? formatLocalCalendarDateIso(parsed) : getDestinationTodayIso(resolvedItemCountry);
  });
  const [preferredTime, setPreferredTime] = React.useState('10:00');
  const [dateFlexibility, setDateFlexibility] = React.useState<'exact' | 'flexible'>('flexible');
  const [languageReq, setLanguageReq] = React.useState<string>(() => {
    const map: Record<string, string> = {
      en: 'English',
      sr: 'Serbian',
      de: 'German',
      hu: 'Hungarian',
      es: 'Spanish',
      ru: 'Russian',
      zh: 'Chinese',
    };
    return map[language] || 'English';
  });
  const [partySize, setPartySize] = React.useState<string>('2');
  const [transportMode, setTransportMode] = React.useState<'partner_pickup' | 'own_car'>('partner_pickup');
  const [pickupPlace, setPickupPlace] = React.useState<string>('');
  const [counterDateInput, setCounterDateInput] = React.useState('');
  const [notes, setNotes] = React.useState(() => (initialNote ? initialNote.slice(0, 256) : ''));
  const [submitting, setSubmitting] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [copiedChannel, setCopiedChannel] = React.useState<string | null>(null);

  const [visitorNameInput, setVisitorNameInput] = React.useState('');
  const [contactInfoInput, setContactInfoInput] = React.useState('');
  const [submissionError, setSubmissionError] = React.useState<string | null>(null);
  const [pickupNeedsConfirmation, setPickupNeedsConfirmation] = React.useState(false);
  const appliedTailorRequestIdRef = React.useRef<string | null>(null);

  const partnerPickupPrefill = React.useMemo(
    () =>
      sanitizeOriginForPartnerPrefill(
        item.journeyOrigin || null,
        normalizeCountryId(resolvedItemCountry),
        language
      ),
    [item.journeyOrigin, resolvedItemCountry, language]
  );

  // Sync optional initial note when opening Direct Concierge sheet with context (e.g. trail guide)
  React.useEffect(() => {
    if (initialNote && !notes) {
      setNotes(initialNote.slice(0, 256));
    }
  }, [initialNote, item.id]);

  // Pre-fill frozen 10-field inquiry form when launched via "Ask a local to tailor it"
  React.useEffect(() => {
    if (!initialTailorDraft || appliedTailorRequestIdRef.current === initialTailorDraft.requestId) return;
    appliedTailorRequestIdRef.current = initialTailorDraft.requestId;
    setTransportMode(initialTailorDraft.transportMode);
    const rawDraftPickup = String(initialTailorDraft.pickupPlace || '').trim();
    const draftBlockedForPrivacy =
      Boolean(rawDraftPickup) &&
      (containsRawCoordinates(rawDraftPickup) ||
        isLiveGpsOriginLabel(rawDraftPickup) ||
        isSensitiveMedicalLocationLabel(rawDraftPickup));
    if (draftBlockedForPrivacy) {
      setPickupPlace('');
      setPickupNeedsConfirmation(true);
    } else if (rawDraftPickup) {
      setPickupPlace(rawDraftPickup);
      setPickupNeedsConfirmation(false);
    } else if (partnerPickupPrefill.pickupPlace && !partnerPickupPrefill.requiresConfirmation) {
      setPickupPlace(partnerPickupPrefill.pickupPlace);
      setPickupNeedsConfirmation(false);
    } else {
      setPickupPlace('');
      setPickupNeedsConfirmation(
        partnerPickupPrefill.requiresConfirmation || Boolean(item.journeyOrigin)
      );
    }
    setNotes(initialTailorDraft.notes.slice(0, 256));
    setIsBookingNewDate(true);
    setIsExpanded(true);
    onConsumeTailorDraft?.();
  }, [initialTailorDraft, onConsumeTailorDraft, partnerPickupPrefill, item.journeyOrigin]);

  // Sync startDateInput when item.scheduledDate changes externally
  React.useEffect(() => {
    if (item.scheduledDate) {
      setStartDateInput(item.scheduledDate.split('T')[0]);
    }
  }, [item.scheduledDate]);

  // Resolve ORB Time Available and Budget Available automatically from live ORB state or safeStorage
  const { orbTimeLabel, orbBudgetLabel } = React.useMemo(() => {
    let resolvedTime = typeof orbTime === 'number' ? orbTime : 24;
    let resolvedBudget = typeof orbBudget === 'number' ? orbBudget : 100;
    if (typeof orbTime !== 'number' || typeof orbBudget !== 'number') {
      try {
        const saved = safeStorage.getItem('idemo_custom_orbit_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof orbTime !== 'number' && typeof parsed.time === 'number') resolvedTime = parsed.time;
          if (typeof orbBudget !== 'number' && typeof parsed.budget === 'number') resolvedBudget = parsed.budget;
        }
      } catch {}
    }

    const timeTier = resolvedTime <= 4
      ? (language === 'sr' ? 'Mikro-izlet' : 'Micro-Trip')
      : resolvedTime <= 8
      ? (language === 'sr' ? 'Poludnevno' : 'Half-Day')
      : resolvedTime <= 24
      ? (language === 'sr' ? 'Celodnevno' : 'Full-Day')
      : resolvedTime <= 72
      ? (language === 'sr' ? 'Višednevno' : 'Multi-Day')
      : (language === 'sr' ? 'Duže putovanje' : 'Extended Journey');
    const budgetTier = resolvedBudget <= 60
      ? (language === 'sr' ? 'Skromno (€)' : 'Modest (€)')
      : resolvedBudget <= 180
      ? (language === 'sr' ? 'Balansirano (€€)' : 'Balanced (€€)')
      : resolvedBudget <= 500
      ? (language === 'sr' ? 'Luksuzno (€€€)' : 'Luxury (€€€)')
      : resolvedBudget <= 1000
      ? (language === 'sr' ? 'Bespoke (€€€€)' : 'Bespoke (€€€€)')
      : (language === 'sr' ? 'Privatni luksuz (€€€€+)' : 'Private Luxury (€€€€+)');

    return {
      orbTimeLabel: `${formatMoodDurationLabel(resolvedTime, language)} (${timeTier})`,
      orbBudgetLabel: `${formatMoodBudgetDisplay(resolvedBudget, language)} (${budgetTier})`,
    };
  }, [orbTime, orbBudget, language]);

  const buildStructuredVisitorNotes = React.useCallback((rawNotes: string, targetDate: string, targetTime: string) => {
    const cleanName = visitorNameInput.trim() || 'Traveler';
    const cleanPickup = pickupPlace.trim() || (transportMode === 'own_car' ? 'Meet on Site' : 'To be coordinated');
    const flexLabel = dateFlexibility === 'flexible' ? 'Flexible ±1-2d' : 'Exact Date/Time';
    const transportLabel = transportMode === 'partner_pickup' ? 'Need Partner Pickup' : 'Own Car / Meet on Site';
    const cleanFreeText = rawNotes.trim().slice(0, 256);

    const headerParts = [
      `Guest: ${cleanName}`,
      `Party of ${partySize}`,
      `Lang: ${languageReq}`,
      `Start: ${targetDate} ${targetTime} (${flexLabel})`,
      `Transport: ${transportLabel}`,
      `Pickup: ${cleanPickup}`,
      `ORB Time: ${orbTimeLabel}`,
      `ORB Budget: ${orbBudgetLabel}`,
      `Preferred Time: ${targetTime}`,
    ];

    const headerBlock = `[${headerParts.join(' | ')}]`;
    return cleanFreeText ? `${headerBlock} ${cleanFreeText}` : `${headerBlock} Arrangement request`;
  }, [visitorNameInput, partySize, languageReq, dateFlexibility, transportMode, pickupPlace, orbTimeLabel, orbBudgetLabel]);

  const [recInquiries, setRecInquiries] = React.useState<InquiryRecordV2[]>(() =>
    getInquiriesByRecommendationId(item.id, item.dbId)
  );

  const buildUiInquiryFromRecord = React.useCallback((existing: InquiryRecordV2) => {
    const isConfirmed = Boolean(existing.confirmed_arrangement || (existing as any).status === 'Arrangement Confirmed');
    const isAltLangChoice = hasAlternativeLanguageChoice({
      routingReason: existing.routing_reason,
      availableServiceLanguages: existing.available_service_languages,
    });
    const isUnavailable = isPartnerUnavailabilityOutcome({
      localStatus: existing.status,
      serverStatus: existing.server_status,
      visitorStatusLabel: existing.visitor_status_label,
      routingReason: existing.routing_reason,
      candidatesCount: existing.candidates_count,
      availableServiceLanguages: existing.available_service_languages,
      hasActiveProposal: Boolean(existing.cached_proposal),
      isConfirmed,
    });
    return {
      itemId: item.id,
      serverInquiryId: existing.server_inquiry_id || existing.local_queue_id,
      status: isConfirmed
        ? "Arrangement Confirmed"
        : (isAltLangChoice || isUnavailable)
          ? 'needs_assistance'
          : "Assistance Requested",
      serverStatus: existing.server_status,
      candidatesCount: existing.candidates_count,
      visitorStatusLabel: isConfirmed
        ? ((existing as any).visitor_status_label || (language === 'sr' ? 'Prihvaćeno — Potvrđeno sa partnerom' : 'Accepted — Confirmed with Partner'))
        : (isAltLangChoice || isUnavailable)
          ? ((existing as any).visitor_status_label || 'needs_assistance')
          : ((existing as any).visitor_status_label || undefined),
      referenceCode: existing.public_reference_code || `IDEMO-REC${item.id}`,
      preferredDate: normalizeInquiryDateIso(existing),
      preferredTime: existing.preferred_time || '',
      notes: (existing.visitor_notes || '').replace(/^\[[^\]]+\]\s*/, ''),
      timestamp: existing.created_at,
      isAuthoritative: existing.is_server_authoritative,
      routingReason: existing.routing_reason,
      requestedLanguageName: existing.requested_language_name || existing.language_requirements,
      availableServiceLanguages: existing.available_service_languages || [],
    };
  }, [item.id, language]);

  const hydrateProposalFromRecord = React.useCallback((existing: InquiryRecordV2 | null) => {
    const lookupId = existing?.server_inquiry_id || existing?.local_queue_id;
    if (!lookupId) return null;
    const cached = getCachedProposalByServerId(lookupId);
    if (!cached) return null;
    return {
      success: true,
      proposal_found: true,
      match_id: cached.match_id,
      response_id: cached.response_id,
      response_type: cached.response_type,
      message: ensureEnglishSync(cached.message),
      proposed_start_at: cached.proposed_start_at,
      proposed_end_at: cached.proposed_end_at,
      visitor_read_at: cached.visitor_read_at ?? null,
      partner_name: cached.partner_name,
      partner_code: cached.partner_code,
      partner_category: cached.partner_category,
      partner_photo_url: cached.partner_photo_url,
      partner_intro: cached.partner_intro,
      partner_languages: cached.partner_languages,
      contact_phone: cached.contact_phone,
      contact_email: cached.contact_email,
    };
  }, []);

  const hydrateConfirmedFromRecord = React.useCallback((existing: InquiryRecordV2 | null): ConfirmedArrangementRecord | null => {
    const lookupId = existing?.server_inquiry_id || existing?.local_queue_id;
    if (!lookupId) return null;
    const pendingProposal = getCachedProposalByServerId(lookupId);
    const existingConfirmed = getConfirmedArrangementByServerId(lookupId);
    if (pendingProposal && existingConfirmed) {
      clearConfirmedArrangementV2(lookupId);
      return null;
    }
    return existingConfirmed;
  }, []);

  const initialMatchedRecord = React.useMemo(() => {
    return (
      (cardDateIso ? getInquiryByRecommendationId(item.id, item.dbId, cardDateIso) : null) ||
      getInquiryByRecommendationId(item.id, item.dbId)
    );
  }, [item.id, item.dbId]);

  const [checkingStatus, setCheckingStatus] = React.useState(false);
  const [statusFeedback, setStatusFeedback] = React.useState<string | null>(null);
  const [activeProposal, setActiveProposal] = React.useState<any | null>(() => {
    try {
      return hydrateProposalFromRecord(initialMatchedRecord);
    } catch (e) {
      console.warn('Failed to hydrate cached proposal:', e);
      return null;
    }
  });
  const [proposalReason, setProposalReason] = React.useState('');
  const [actionInProgress, setActionInProgress] = React.useState(false);

  const [confirmedArrangement, setConfirmedArrangement] = React.useState<ConfirmedArrangementRecord | null>(() => {
    try {
      return hydrateConfirmedFromRecord(initialMatchedRecord);
    } catch (e) {
      console.warn('Failed to hydrate confirmed arrangement:', e);
      return null;
    }
  });
  const [passportPhotoError, setPassportPhotoError] = React.useState(false);

  const [introOpen, setIntroOpen] = React.useState(true);
  const [introLoading, setIntroLoading] = React.useState(false);
  const [introData, setIntroData] = React.useState<PartnerIntroductionResult | null>(null);

  // Resolve authentic partner photo URL directly from active proposal preview, partner introduction, or confirmed arrangement
  const effectivePhotoUrl = React.useMemo(() => {
    const raw = activeProposal?.partner_photo_url || introData?.photo_url || confirmedArrangement?.photo_url;
    if (!raw) return null;
    return raw;
  }, [activeProposal?.partner_photo_url, introData?.photo_url, confirmedArrangement?.photo_url]);

  const introFetchSeqRef = React.useRef<number>(0);
  const syncSeqRef = React.useRef<number>(0);
  const actionInFlightRef = React.useRef<boolean>(false);

  const loadIntroduction = React.useCallback(async (serverId: string, expectedMatchId?: string | null) => {
    if (!serverId) return;
    const reqSeq = ++introFetchSeqRef.current;
    try {
      setIntroLoading(true);
      const res = await fetchPartnerIntroduction(serverId);
      // Safeguard 3: Ignore delayed/out-of-order introduction responses
      if (reqSeq !== introFetchSeqRef.current) return;
      if (expectedMatchId) {
        const freshRec = getInquiryById(serverId);
        const currentMatchId =
          freshRec?.confirmed_arrangement?.match_id || freshRec?.cached_proposal?.match_id || null;
        if (currentMatchId && currentMatchId !== expectedMatchId) {
          return;
        }
      }
      if (res) {
        setIntroData(res);
        if (res.success && res.introduction_available) {
          setPassportPhotoError(false);
        }
      } else {
        setIntroData({
          success: false,
          introduction_available: false,
          error: 'Host profile unavailable.',
        });
      }
    } catch (e) {
      if (reqSeq !== introFetchSeqRef.current) return;
      console.warn('Failed to load partner introduction:', e);
      setIntroData({
        success: false,
        introduction_available: false,
        error: 'Failed to load partner introduction.',
      });
    } finally {
      if (reqSeq === introFetchSeqRef.current) {
        setIntroLoading(false);
      }
    }
  }, []);

  const lastIntroAttemptKeyRef = React.useRef<string>('');

  const [inquiry, setInquiry] = React.useState<any>(() => {
    try {
      if (initialMatchedRecord) {
        return buildUiInquiryFromRecord(initialMatchedRecord);
      }
    } catch (e) {
      console.warn('Failed to load inquiry from storage:', e);
    }
    return null;
  });

  const resolveActiveStoredInquiry = React.useCallback((): InquiryRecordV2 | null => {
    if (inquiry?.serverInquiryId) {
      const exact = getInquiryById(inquiry.serverInquiryId);
      if (exact) return exact;
    }
    return (
      (cardDateIso ? getInquiryByRecommendationId(item.id, item.dbId, cardDateIso) : null) ||
      getInquiryByRecommendationId(item.id, item.dbId)
    );
  }, [inquiry?.serverInquiryId, item.id, item.dbId, cardDateIso]);

  const selectInquiryRecord = React.useCallback((rec: InquiryRecordV2 | null) => {
    introFetchSeqRef.current += 1;
    syncSeqRef.current += 1;
    if (!rec) {
      setInquiry(null);
      setActiveProposal(null);
      setConfirmedArrangement(null);
      setIntroData(null);
      lastIntroAttemptKeyRef.current = '';
      setStatusFeedback(null);
      return;
    }
    setInquiry(buildUiInquiryFromRecord(rec));
    setActiveProposal(hydrateProposalFromRecord(rec));
    setConfirmedArrangement(hydrateConfirmedFromRecord(rec));
    setIntroData(null);
    lastIntroAttemptKeyRef.current = '';
    setStatusFeedback(null);
  }, [buildUiInquiryFromRecord, hydrateProposalFromRecord, hydrateConfirmedFromRecord]);

  const inquiryForCardDate = React.useMemo(() => {
    if (!cardDateIso) return recInquiries.length > 0 ? recInquiries[recInquiries.length - 1] : null;
    const matches = recInquiries.filter((r) => normalizeInquiryDateIso(r) === cardDateIso);
    return matches.length > 0 ? matches[matches.length - 1] : null;
  }, [recInquiries, cardDateIso]);

  const hasInquiryForCardDate = Boolean(inquiryForCardDate);

  // When the user edits the card's scheduled date, sync active booking if that date is already booked
  const prevCardDateRef = React.useRef<string>(cardDateIso);
  React.useEffect(() => {
    if (prevCardDateRef.current === cardDateIso) return;
    prevCardDateRef.current = cardDateIso;
    const freshList = getInquiriesByRecommendationId(item.id, item.dbId);
    setRecInquiries(freshList);
    if (!cardDateIso) return;
    const matchForDate = getInquiryByRecommendationId(item.id, item.dbId, cardDateIso);
    if (matchForDate) {
      selectInquiryRecord(matchForDate);
      setIsBookingNewDate(false);
      setIsInquiryPanelOpen(true);
    }
  }, [cardDateIso, item.id, item.dbId, selectInquiryRecord]);

  const handleToggleIntro = async () => {
    if (!introOpen) {
      setIntroOpen(true);
      const existing = resolveActiveStoredInquiry();
      const targetId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;
      if ((!introData || !introData.introduction_available) && targetId && !introLoading) {
        await loadIntroduction(targetId);
      }
    } else {
      setIntroOpen(false);
    }
  };

  const handleStartNewDateBooking = React.useCallback((preferredIso?: string) => {
    triggerHaptic(10);
    const bookedDates = new Set(recInquiries.map((r) => normalizeInquiryDateIso(r)).filter(Boolean));
    let targetDate = preferredIso || cardDateIso;
    if (!targetDate || bookedDates.has(targetDate)) {
      const baseDate = parseLocalCalendarDate(targetDate) ?? new Date();
      const nextDate = new Date(baseDate);
      for (let i = 1; i <= 30; i++) {
        nextDate.setDate(baseDate.getDate() + i);
        const candidate = formatLocalCalendarDateIso(nextDate);
        if (!bookedDates.has(candidate)) {
          targetDate = candidate;
          break;
        }
      }
    }
    if (targetDate) {
      setStartDateInput(targetDate);
    }
    setSubmissionError(null);
    setIsBookingNewDate(true);
    setIsExpanded(true);
    setTimeout(() => {
      bookingFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  }, [recInquiries, cardDateIso]);

  const handleRequestArrangement = async () => {
    triggerHaptic(15);
    badgingService.requestNotificationPermission().catch(() => {});
    setSubmitting(true);
    setSubmissionError(null);
    setProgress(25);

    const effectiveDate = startDateInput || (item.scheduledDate ? item.scheduledDate.split('T')[0] : getDestinationTodayIso(resolvedItemCountry));
    const effectiveTime = preferredTime.trim() || '10:00';
    if (effectiveDate && effectiveDate !== item.scheduledDate) {
      onUpdateDate(item.id, effectiveDate);
    }

    const structuredNotes = buildStructuredVisitorNotes(notes, effectiveDate, effectiveTime);
    const isEmail = contactInfoInput.includes('@');
    const res = await submitInquiry({
      recommendation: item,
      visitorName: visitorNameInput.trim() || 'Traveler',
      email: isEmail ? contactInfoInput.trim() : undefined,
      phoneNumber: !isEmail && contactInfoInput.trim().length > 0 ? contactInfoInput.trim() : '+381621873260',
      visitorNotes: structuredNotes,
      preferredDate: effectiveDate,
      preferredTime: effectiveTime,
      preferredServiceLanguage: languageReq,
    });

    setProgress(100);
    setSubmitting(false);

    if (res.success && res.referenceCode) {
      const updatedList = getInquiriesByRecommendationId(item.id, item.dbId);
      setRecInquiries(updatedList);
      const isAltLangChoice = hasAlternativeLanguageChoice({
        routingReason: res.routingReason,
        availableServiceLanguages: res.availableServiceLanguages,
      });
      const isImmediateUnavailable = isPartnerUnavailabilityOutcome({
        serverStatus: res.serverStatus,
        routingReason: res.routingReason,
        candidatesCount: res.candidatesCount,
        availableServiceLanguages: res.availableServiceLanguages,
        hasActiveProposal: false,
        isConfirmed: false,
      });
      setInquiry({
        itemId: item.id,
        serverInquiryId: res.inquiryId,
        status: (isAltLangChoice || isImmediateUnavailable) ? 'needs_assistance' : "Assistance Requested",
        serverStatus: res.serverStatus,
        candidatesCount: res.candidatesCount,
        visitorStatusLabel: (isAltLangChoice || isImmediateUnavailable) ? 'needs_assistance' : undefined,
        referenceCode: res.referenceCode,
        preferredDate: effectiveDate,
        preferredTime: `${effectiveDate} · ${effectiveTime}`,
        notes: notes.trim().slice(0, 256) || structuredNotes,
        timestamp: new Date().toISOString(),
        isAuthoritative: true,
        routingReason: res.routingReason,
        requestedLanguageName: res.requestedLanguageName || languageReq,
        availableServiceLanguages: res.availableServiceLanguages || [],
      });
      setActiveProposal(null);
      setConfirmedArrangement(null);
      setIntroData(null);
      lastIntroAttemptKeyRef.current = '';
      setStatusFeedback(null);
      setIsBookingNewDate(false);
      setIsExpanded(false);
      setIsInquiryPanelOpen(true);
      onSubmissionSuccess?.(item, effectiveDate);
      setTimeout(() => {
        inquiryPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    } else {
      setSubmissionError(res.error || 'Submission failed.');
    }
  };

  // Single-request proposal synchronization coordinated by centralized rate budget
  const syncServerStatusAndProposal = React.useCallback(async (serverId: string, isManual = false) => {
    if (!serverId) return;

    const role = isManual ? 'plan_manual' : 'plan_auto';

    if (isManual) {
      setCheckingStatus(true);
      setStatusFeedback(null);
    }

    try {
      const existingRecordPre = getInquiryById(serverId) || resolveActiveStoredInquiry();
      const lookupIdPre = existingRecordPre?.server_inquiry_id || existingRecordPre?.local_queue_id || serverId;
      const alreadyConfirmed = lookupIdPre ? getConfirmedArrangementByServerId(lookupIdPre) : null;
      if (alreadyConfirmed) {
        setConfirmedArrangement(alreadyConfirmed);
        setActiveProposal(null);
        const confirmedLabel = language === 'sr' ? 'Prihvaćeno — Potvrđeno sa partnerom' : 'Accepted — Confirmed with Partner';
        setInquiry((prev: any) => prev ? {
          ...prev,
          status: 'Arrangement Confirmed',
          visitorStatusLabel: confirmedLabel,
          isAuthoritative: true,
        } : prev);
        if (isManual) {
          setStatusFeedback(language === 'sr' ? 'PONUDA PRIHVAĆENA! Aranžman je zaključen i partner je obavešten.' : 'ACCEPTED! Arrangement is locked and partner has been notified.');
          setCheckingStatus(false);
        }
        return;
      }

      const syncSeq = ++syncSeqRef.current;
      const syncStartedAt = Date.now();
      const isPendingActive = !isManual && !inquiry?.cachedProposal && !inquiry?.confirmedArrangement;
      const result = await executeCoordinatedVisitorRequest(serverId, role, 'PROPOSAL', () => fetchActiveProposal(serverId), isPendingActive);

      // Safeguard 3: Ignore delayed/out-of-order sync responses
      if (syncSeq !== syncSeqRef.current) return;

      if (result.executed) {
        if (result.success && result.data) {
          const proposalRes = result.data;
          const existingRecord = getInquiryById(serverId) || resolveActiveStoredInquiry();
          const lookupId = existingRecord?.server_inquiry_id || existingRecord?.local_queue_id || serverId;
          const existingCached = lookupId ? getCachedProposalByServerId(lookupId) : null;

          // Safeguard 3: Never allow a delayed proposal sync to overwrite a confirmed arrangement or newer cache
          if (existingRecord?.confirmed_arrangement) {
            return;
          }
          if (existingCached && existingCached.cached_at > syncStartedAt) {
            return;
          }

          const nextMatchId = typeof proposalRes.match_id === 'string' ? proposalRes.match_id.trim() : '';
          const nextResponseId = typeof proposalRes.response_id === 'string' ? proposalRes.response_id.trim() : '';

          if (proposalRes.success === true && proposalRes.proposal_found === true && nextMatchId && nextResponseId) {
            const isSameCacheIdentity = isValidProposalIdentityMatch(existingCached, nextMatchId, nextResponseId);
            const incomingProp = proposalRes as Record<string, any>;

            const resolveCachedPropField = <T,>(
              field: string,
              sameId: boolean,
              fallbackValue: T | undefined
            ): T | undefined => {
              if (field in incomingProp && incomingProp[field] !== undefined) {
                return incomingProp[field] as T;
              }
              return sameId ? fallbackValue : undefined;
            };

            setActiveProposal((prev: any) => {
              const isSamePrevIdentity = isValidProposalIdentityMatch(prev, nextMatchId, nextResponseId);
              const pickField = <T,>(field: string, cacheVal: T | undefined, prevVal: T | undefined): T | undefined => {
                if (field in incomingProp && incomingProp[field] !== undefined) {
                  return incomingProp[field] as T;
                }
                if (isSameCacheIdentity && cacheVal !== undefined) return cacheVal;
                if (isSamePrevIdentity && prevVal !== undefined) return prevVal;
                return undefined;
              };
              return {
                ...proposalRes,
                match_id: nextMatchId,
                response_id: nextResponseId,
                proposed_start_at:
                  pickField('proposed_start_at', existingCached?.proposed_start_at, prev?.proposed_start_at) ?? null,
                proposed_end_at:
                  pickField('proposed_end_at', existingCached?.proposed_end_at, prev?.proposed_end_at) ?? null,
                visitor_read_at:
                  pickField('visitor_read_at', existingCached?.visitor_read_at, prev?.visitor_read_at) ?? null,
                partner_name: pickField('partner_name', existingCached?.partner_name, prev?.partner_name),
                partner_code: pickField('partner_code', existingCached?.partner_code, prev?.partner_code),
                partner_category: pickField('partner_category', existingCached?.partner_category, prev?.partner_category),
                partner_photo_url: pickField('partner_photo_url', existingCached?.partner_photo_url, prev?.partner_photo_url),
                partner_intro: pickField('partner_intro', existingCached?.partner_intro, prev?.partner_intro),
                partner_languages: pickField('partner_languages', existingCached?.partner_languages, prev?.partner_languages),
                contact_phone: pickField('contact_phone', existingCached?.contact_phone, prev?.contact_phone),
                contact_email: pickField('contact_email', existingCached?.contact_email, prev?.contact_email),
              };
            });

            // Safeguard 3 & 4: Evict previous partner's introduction immediately when partner identity changes
            if (!isSameCacheIdentity) {
              introFetchSeqRef.current += 1;
              setIntroData(null);
              lastIntroAttemptKeyRef.current = '';
            }

            const awaitingLabel = language === 'sr' ? 'Čeka se vaša potvrda' : 'Waiting for confirmation';
            setInquiry((prev: any) => prev ? {
              ...prev,
              visitorStatusLabel: awaitingLabel,
              isAuthoritative: true,
            } : prev);
            updateInquiryServerStatusV2(serverId, awaitingLabel);

            // Update durable proposal cache only on complete valid payload
            if (proposalRes.message && proposalRes.response_type) {
              updateInquiryCachedProposalV2(
                serverId,
                {
                  match_id: nextMatchId,
                  response_id: nextResponseId,
                  response_type: proposalRes.response_type,
                  message: ensureEnglishSync(proposalRes.message),
                  proposed_start_at:
                    resolveCachedPropField('proposed_start_at', isSameCacheIdentity, existingCached?.proposed_start_at) ?? null,
                  proposed_end_at:
                    resolveCachedPropField('proposed_end_at', isSameCacheIdentity, existingCached?.proposed_end_at) ?? null,
                  visitor_read_at:
                    resolveCachedPropField('visitor_read_at', isSameCacheIdentity, existingCached?.visitor_read_at) ?? null,
                  expires_at:
                    'expires_at' in (proposalRes as unknown as Record<string, unknown>)
                      ? ((proposalRes as { expires_at?: string | null }).expires_at ?? null)
                      : (isSameCacheIdentity ? ((existingCached as any)?.expires_at ?? null) : null),
                  has_countered:
                    typeof proposalRes.has_countered === 'boolean'
                      ? proposalRes.has_countered
                      : (isSameCacheIdentity ? Boolean((existingCached as any)?.has_countered) : false),
                  partner_name: resolveCachedPropField('partner_name', isSameCacheIdentity, existingCached?.partner_name),
                  partner_code: resolveCachedPropField('partner_code', isSameCacheIdentity, existingCached?.partner_code),
                  partner_category: resolveCachedPropField('partner_category', isSameCacheIdentity, existingCached?.partner_category),
                  partner_photo_url: resolveCachedPropField('partner_photo_url', isSameCacheIdentity, existingCached?.partner_photo_url),
                  partner_intro: resolveCachedPropField('partner_intro', isSameCacheIdentity, existingCached?.partner_intro),
                  partner_languages: resolveCachedPropField('partner_languages', isSameCacheIdentity, existingCached?.partner_languages),
                  contact_phone: resolveCachedPropField('contact_phone', isSameCacheIdentity, existingCached?.contact_phone),
                  contact_email: resolveCachedPropField('contact_email', isSameCacheIdentity, existingCached?.contact_email),
                  cached_at: Date.now(),
                  schema_version: 1,
                },
                { expectedStartedAt: syncStartedAt }
              );
              if (proposalRes.visitor_read_at) {
                markProposalAsSeen(serverId, `${nextMatchId}_${nextResponseId}`);
              }
            }

            if (isManual) {
              setStatusFeedback(language === 'sr' ? 'Pristigla je ponuda partnera.' : 'A proposal from the partner is available.');
            }
          } else if (proposalRes.success === true && proposalRes.proposal_found === false) {
            // Safeguards 6 & 7: Only preserve explicit DEV local fixtures; clear all expired server proposals
            const isDevLocalFixtureProposal = Boolean(
              existingCached &&
                isExplicitDevLocalFixtureMatch(existingCached.match_id) &&
                !getVisitorCredential(serverId)
            );
            if (existingCached && isDevLocalFixtureProposal) {
              setActiveProposal({
                success: true,
                proposal_found: true,
                match_id: existingCached.match_id,
                response_id: existingCached.response_id,
                response_type: existingCached.response_type,
                message: ensureEnglishSync(existingCached.message),
                proposed_start_at: existingCached.proposed_start_at,
                proposed_end_at: existingCached.proposed_end_at,
                visitor_read_at: existingCached.visitor_read_at ?? null,
                partner_name: existingCached.partner_name,
                partner_code: existingCached.partner_code,
                partner_category: existingCached.partner_category,
                partner_photo_url: existingCached.partner_photo_url,
                partner_intro: existingCached.partner_intro,
                partner_languages: existingCached.partner_languages,
                contact_phone: existingCached.contact_phone,
                contact_email: existingCached.contact_email,
              });
              const awaitingLabel = (existingRecord as any)?.visitor_status_label || (language === 'sr' ? 'Čeka se vaša potvrda' : 'Waiting for confirmation');
              setInquiry((prev: any) => prev ? {
                ...prev,
                visitorStatusLabel: awaitingLabel,
                isAuthoritative: true,
              } : prev);
              if (isManual) {
                setStatusFeedback(language === 'sr' ? 'Pristigla je ponuda partnera.' : 'A proposal from the partner is available.');
              }
            } else {
              // Authoritative server response proves no active proposal is currently pending
              introFetchSeqRef.current += 1;
              setActiveProposal(null);
              setIntroData(null);
              lastIntroAttemptKeyRef.current = '';
              clearCachedProposalV2(serverId, { expectedStartedAt: syncStartedAt });

              // Check authoritative inquiry status to detect delayed exhaustion (all partners declined,
              // SLA offers expired, or watchdog recovery to needs_assistance / closed).
              const statusRes = await executeCoordinatedVisitorRequest(
                serverId,
                role,
                'STATUS',
                () => fetchInquiryStatus(serverId),
                true
              );

              if (syncSeq !== syncSeqRef.current) return;

              const resolvedSrvStatus =
                statusRes.executed && statusRes.success && statusRes.data?.success && statusRes.data.status
                  ? String(statusRes.data.status).toLowerCase()
                  : null;

              if (resolvedSrvStatus === 'needs_assistance' || resolvedSrvStatus === 'closed') {
                updateInquiryServerStatusV2(
                  serverId,
                  statusRes.data?.visitor_status_label,
                  resolvedSrvStatus
                );
                setInquiry((prev: any) =>
                  prev
                    ? {
                        ...prev,
                        status: 'needs_assistance',
                        serverStatus: resolvedSrvStatus,
                        visitorStatusLabel: statusRes.data?.visitor_status_label || prev.visitorStatusLabel,
                        isAuthoritative: true,
                      }
                    : prev
                );
                setStatusFeedback(null);
                window.dispatchEvent(new Event('idemo_proposal_state_change'));
              } else if (isManual) {
                setStatusFeedback(language === 'sr' ? 'Status je osvežen. Čeka se odgovor partnera.' : 'Status updated. Awaiting partner response.');
              }
            }
          } else {
            // Safeguard 6: Network or non-authoritative failure MUST NOT clear a valid cached proposal
            if (isManual) {
              setStatusFeedback(language === 'sr' ? 'Neuspešno osvežavanje statusa.' : 'Failed to update status.');
            }
          }
        } else {
          if (isManual) {
            setStatusFeedback(language === 'sr' ? 'Neuspešno osvežavanje statusa.' : 'Failed to update status.');
          }
        }
      } else {
        // Request was skipped by coordinator due to in-flight lock, rate budget, or cooldown
        const existing = getInquiryById(serverId) || resolveActiveStoredInquiry();
        const lookupId = existing?.server_inquiry_id || existing?.local_queue_id || serverId;
        if (lookupId) {
          const cached = getCachedProposalByServerId(lookupId);
          if (cached) {
            setActiveProposal({
              success: true,
              proposal_found: true,
              match_id: cached.match_id,
              response_id: cached.response_id,
              response_type: cached.response_type,
              message: ensureEnglishSync(cached.message),
              proposed_start_at: cached.proposed_start_at,
              proposed_end_at: cached.proposed_end_at,
              visitor_read_at: cached.visitor_read_at ?? null,
              partner_name: cached.partner_name,
              partner_code: cached.partner_code,
              partner_category: cached.partner_category,
              partner_photo_url: cached.partner_photo_url,
              partner_intro: cached.partner_intro,
              partner_languages: cached.partner_languages,
              contact_phone: cached.contact_phone,
              contact_email: cached.contact_email,
            });
            const awaitingLabel = (existing as any)?.visitor_status_label || (language === 'sr' ? 'Čeka se vaša potvrda' : 'Waiting for confirmation');
            setInquiry((prev: any) => prev ? {
              ...prev,
              visitorStatusLabel: awaitingLabel,
              isAuthoritative: true,
            } : prev);
            if (isManual) {
              setStatusFeedback(language === 'sr' ? 'Pristigla je ponuda partnera.' : 'A proposal from the partner is available.');
            }
          } else if (isManual) {
            if (result.rateLimited) {
              setStatusFeedback(language === 'sr' ? 'Status je proveren nedavno. Pokušajte ponovo za nekoliko minuta.' : 'Status was checked recently. Please try again in a few minutes.');
            } else {
              setStatusFeedback(language === 'sr' ? 'Status je osvežen nedavno.' : 'Status was updated recently.');
            }
          }
        } else if (isManual) {
          if (result.rateLimited) {
            setStatusFeedback(language === 'sr' ? 'Status je proveren nedavno. Pokušajte ponovo za nekoliko minuta.' : 'Status was checked recently. Please try again in a few minutes.');
          } else {
            setStatusFeedback(language === 'sr' ? 'Status je osvežen nedavno.' : 'Status was updated recently.');
          }
        }
      }
    } catch (err) {
      console.warn('Inquiry proposal sync failed:', err);
      if (isManual) {
        setStatusFeedback(language === 'sr' ? 'Neuspešno osvežavanje statusa.' : 'Failed to update status.');
      }
    } finally {
      if (isManual) {
        setCheckingStatus(false);
      }
    }
  }, [language]);

  // Auto-sync status and proposals on mount / inquiry load
  React.useEffect(() => {
    const serverId = inquiry?.serverInquiryId;
    if (!serverId) return;

    let isMounted = true;
    syncServerStatusAndProposal(serverId, false);

    return () => {
      isMounted = false;
    };
  }, [inquiry?.serverInquiryId, syncServerStatusAndProposal]);

  // Listen for background proposal state changes (e.g. dispatched by App.tsx background sync or Partner Portal)
  React.useEffect(() => {
    const handleProposalStateChange = (event: Event) => {
      try {
        const detail = (event as CustomEvent)?.detail;
        const targetServerId = detail?.inquiryId;
        const freshRecList = getInquiriesByRecommendationId(item.id, item.dbId);
        setRecInquiries(freshRecList);

        const matchedByTarget = targetServerId
          ? freshRecList.find(
              (r) =>
                r.server_inquiry_id === targetServerId ||
                r.local_queue_id === targetServerId
            ) || null
          : null;
        const existing = matchedByTarget || resolveActiveStoredInquiry();
        const currentServerId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;

        const isMatch = !targetServerId ||
          Boolean(matchedByTarget) ||
          targetServerId === currentServerId ||
          targetServerId === existing?.server_inquiry_id ||
          targetServerId === existing?.local_queue_id ||
          targetServerId === item.id ||
          targetServerId === item.dbId;

        if (isMatch && existing) {
          const lookupId = existing.server_inquiry_id || existing.local_queue_id;
          if (lookupId) {
            const cached = getCachedProposalByServerId(lookupId);
            const confirmed = getConfirmedArrangementByServerId(lookupId);
            if (matchedByTarget && lookupId !== inquiry?.serverInquiryId) {
              setInquiry(buildUiInquiryFromRecord(existing));
              setIsInquiryPanelOpen(true);
            }
            if (!confirmed) {
              setConfirmedArrangement(null);
            }
            if (cached) {
              setActiveProposal({
                success: true,
                proposal_found: true,
                match_id: cached.match_id,
                response_id: cached.response_id,
                response_type: cached.response_type,
                message: ensureEnglishSync(cached.message),
                proposed_start_at: cached.proposed_start_at,
                proposed_end_at: cached.proposed_end_at,
                visitor_read_at: cached.visitor_read_at ?? null,
                partner_name: cached.partner_name,
                partner_code: cached.partner_code,
                partner_category: cached.partner_category,
                partner_photo_url: cached.partner_photo_url,
                partner_intro: cached.partner_intro,
                partner_languages: cached.partner_languages,
                contact_phone: cached.contact_phone,
                contact_email: cached.contact_email,
              });
              setIsInquiryPanelOpen(true);
              setIntroOpen(true);
              lastIntroAttemptKeyRef.current = '';
              loadIntroduction(lookupId, cached.match_id);
              const awaitingLabel = (existing as any).visitor_status_label || (language === 'sr' ? 'Ponuda partnera — čeka Vašu odluku' : 'Partner Proposal — Awaiting Your Decision');
              setInquiry((prev: any) => prev ? {
                ...prev,
                serverInquiryId: lookupId,
                visitorStatusLabel: awaitingLabel,
                isAuthoritative: true,
              } : buildUiInquiryFromRecord(existing));
            } else if (
              !confirmed &&
              isPartnerUnavailabilityOutcome({
                localStatus: existing.status,
                serverStatus: existing.server_status,
                visitorStatusLabel: existing.visitor_status_label,
                routingReason: existing.routing_reason,
                candidatesCount: existing.candidates_count,
                availableServiceLanguages: existing.available_service_languages,
                hasActiveProposal: false,
                isConfirmed: false,
              })
            ) {
              setActiveProposal(null);
              setInquiry(buildUiInquiryFromRecord(existing));
              setStatusFeedback(null);
            }
          }
        }
      } catch (e) {
        console.warn('Failed to handle proposal state change:', e);
      }
    };

    window.addEventListener('idemo_proposal_state_change', handleProposalStateChange);

    const handleArrangementConfirmed = (event: Event) => {
      try {
        const detail = (event as CustomEvent)?.detail;
        const targetServerId = detail?.inquiryId;
        const freshRecList = getInquiriesByRecommendationId(item.id, item.dbId);
        setRecInquiries(freshRecList);

        const matchedByTarget = targetServerId
          ? freshRecList.find(
              (r) =>
                r.server_inquiry_id === targetServerId ||
                r.local_queue_id === targetServerId
            ) || null
          : null;
        const existing = matchedByTarget || resolveActiveStoredInquiry();
        const currentServerId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;

        const isMatch = !targetServerId ||
          Boolean(matchedByTarget) ||
          targetServerId === currentServerId ||
          targetServerId === existing?.server_inquiry_id ||
          targetServerId === existing?.local_queue_id ||
          targetServerId === item.id ||
          targetServerId === item.dbId;

        if (isMatch && detail?.arrangement) {
          setConfirmedArrangement(detail.arrangement);
          setIsInquiryPanelOpen(true);
          const label = language === 'sr' ? 'Upit prihvaćen — kontakt otključan' : 'Inquiry accepted — contact unlocked';
          setInquiry((prev: any) => prev ? {
            ...prev,
            status: 'Arrangement Confirmed',
            visitorStatusLabel: label,
            isAuthoritative: true,
          } : (existing ? buildUiInquiryFromRecord(existing) : prev));
          // If introduction is open or being viewed, ensure contacts are present
          setIntroData((prev: any) => prev ? {
            ...prev,
            contact_phone: detail.arrangement.contact_phone,
            contact_email: detail.arrangement.contact_email,
          } : prev);
        }
      } catch (e) {
        console.warn('Failed to handle arrangement confirmed event:', e);
      }
    };

    window.addEventListener('idemo_arrangement_confirmed', handleArrangementConfirmed);
    return () => {
      window.removeEventListener('idemo_proposal_state_change', handleProposalStateChange);
      window.removeEventListener('idemo_arrangement_confirmed', handleArrangementConfirmed);
    };
  }, [inquiry?.serverInquiryId, item.id, item.dbId, language, resolveActiveStoredInquiry, buildUiInquiryFromRecord]);

  // Explicit proposal read-status persistence:
  // Merely opening the app, navigating to My Planner, or tapping a push notification
  // MUST NOT automatically mark proposals as read. Proposals are marked as read only
  // when explicitly opened/acknowledged by the visitor and persisted.
  const handleMarkProposalRead = React.useCallback(async () => {
    const existing = resolveActiveStoredInquiry();
    const serverId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;
    if (!activeProposal || !activeProposal.proposal_found || !serverId) return;

    const sig = buildProposalSeenSignature(activeProposal.match_id, activeProposal.response_id);
    if (!sig) return;
    if (activeProposal.visitor_read_at && isProposalSeen(serverId, sig)) {
      return;
    }

    let res = await markProposalReadOnBackend(serverId, activeProposal.response_id);
    if (
      !res.success &&
      isAuthorizedSyntheticDevContext({ matchId: activeProposal.match_id })
    ) {
      res = {
        success: true,
        inquiry_id: serverId,
        response_id: activeProposal.response_id,
        status: 'marked_read',
        visitor_read_at: new Date().toISOString(),
      };
    }

    if (res.success) {
      const readAtIso = res.visitor_read_at || new Date().toISOString();
      markProposalAsSeen(serverId, sig);
      const existingCached = getCachedProposalByServerId(serverId);
      if (existingCached) {
        updateInquiryCachedProposalV2(serverId, {
          ...existingCached,
          visitor_read_at: readAtIso,
          cached_at: Date.now(),
        });
      }
      setActiveProposal((prev: any) => (prev ? { ...prev, visitor_read_at: readAtIso } : prev));
      // AUD-017: Delegate OS/favicon badge aggregation solely to App.tsx via state event
      window.dispatchEvent(new Event('idemo_proposal_state_change'));
    }
  }, [activeProposal, inquiry?.serverInquiryId, resolveActiveStoredInquiry]);

  const activeCountryForCopy = React.useMemo(() => {
    const existing = resolveActiveStoredInquiry();
    return (
      (item as any).countryCode ||
      (item as any).country_code ||
      (existing ? inferCountryFromInquiry(existing) : null) ||
      getPersistedCountryId()
    );
  }, [item, resolveActiveStoredInquiry]);

  const unavailabilityCopy = React.useMemo(
    () => getConciergeUnavailabilityCopy(language, activeCountryForCopy),
    [language, activeCountryForCopy]
  );

  const isCurrentAltLangChoice = React.useMemo(
    () =>
      Boolean(
        inquiry &&
        !confirmedArrangement &&
        !activeProposal?.proposal_found &&
        hasAlternativeLanguageChoice({
          routingReason: inquiry.routingReason,
          availableServiceLanguages: inquiry.availableServiceLanguages,
        })
      ),
    [inquiry, confirmedArrangement, activeProposal?.proposal_found]
  );

  const isCurrentUnavailable = React.useMemo(
    () =>
      Boolean(
        inquiry &&
        isPartnerUnavailabilityOutcome({
          localStatus: inquiry.status,
          serverStatus: inquiry.serverStatus,
          visitorStatusLabel: inquiry.visitorStatusLabel,
          routingReason: inquiry.routingReason,
          candidatesCount: inquiry.candidatesCount,
          availableServiceLanguages: inquiry.availableServiceLanguages,
          hasActiveProposal: Boolean(activeProposal?.proposal_found),
          isConfirmed: Boolean(confirmedArrangement || inquiry.status === 'Arrangement Confirmed'),
        })
      ),
    [inquiry, activeProposal?.proposal_found, confirmedArrangement]
  );

  const isCurrentUnavailabilityUnread = React.useMemo(() => {
    const existing = resolveActiveStoredInquiry();
    const serverId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;
    if (!serverId || !isCurrentUnavailable) return false;
    return !isProposalSeen(serverId, UNAVAILABLE_SEEN_SIGNATURE);
  }, [inquiry?.serverInquiryId, isCurrentUnavailable, resolveActiveStoredInquiry]);

  // Clear delayed unavailability Red Dot once the visitor actually views the open unavailability card
  React.useEffect(() => {
    if (!isInquiryPanelOpen || !isCurrentUnavailable || !isCurrentUnavailabilityUnread) return;
    const existing = resolveActiveStoredInquiry();
    const serverId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;
    if (!serverId) return;
    markProposalAsSeen(serverId, UNAVAILABLE_SEEN_SIGNATURE);
    // AUD-017: Delegate OS/favicon badge aggregation solely to App.tsx via state event
    window.dispatchEvent(new Event('idemo_proposal_state_change'));
  }, [isInquiryPanelOpen, isCurrentUnavailable, isCurrentUnavailabilityUnread, inquiry?.serverInquiryId, resolveActiveStoredInquiry]);

  const isCurrentProposalUnread = React.useMemo(() => {
    const existing = resolveActiveStoredInquiry();
    const serverId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;
    if (!activeProposal || !activeProposal.proposal_found || !serverId || !activeProposal.match_id) {
      return false;
    }
    if (activeProposal.visitor_read_at) {
      return false;
    }
    const sig = buildProposalSeenSignature(activeProposal.match_id, activeProposal.response_id);
    if (!sig) return false;
    return !isProposalSeen(serverId, sig);
  }, [activeProposal, inquiry?.serverInquiryId, resolveActiveStoredInquiry]);

  // Auto-fetch partner passport & introduction when proposal is active or arrangement is confirmed
  React.useEffect(() => {
    const existing = resolveActiveStoredInquiry();
    const serverId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;
    if (!serverId) return;

    const attemptKey = `${serverId}_${activeProposal?.match_id || 'confirmed'}`;
    const needsFetch = (!introData || !introData.introduction_available) && lastIntroAttemptKeyRef.current !== attemptKey;

    if ((activeProposal?.proposal_found || confirmedArrangement) && needsFetch && !introLoading) {
      lastIntroAttemptKeyRef.current = attemptKey;
      loadIntroduction(serverId, activeProposal?.match_id || confirmedArrangement?.match_id || null);
    }
  }, [inquiry?.serverInquiryId, resolveActiveStoredInquiry, activeProposal?.proposal_found, activeProposal?.match_id, !!confirmedArrangement, introData, introLoading, loadIntroduction]);

  const handleCheckStatus = async () => {
    const serverId = inquiry?.serverInquiryId;
    if (!serverId) {
      setStatusFeedback(language === 'sr' ? 'Identifikator upita nije dostupan.' : 'Inquiry ID is not available.');
      return;
    }
    triggerHaptic(5);
    await syncServerStatusAndProposal(serverId, true);
  };

  const handleConfirmProposal = async () => {
    if (actionInFlightRef.current || confirmedArrangement) return;
    const existing = resolveActiveStoredInquiry();
    const serverId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;
    const targetMatchId = activeProposal?.match_id?.trim();
    if (!serverId || !targetMatchId) return;

    if (existing?.confirmed_arrangement) {
      setConfirmedArrangement(existing.confirmed_arrangement);
      setActiveProposal(null);
      return;
    }

    triggerHaptic(10);
    actionInFlightRef.current = true;
    setActionInProgress(true);

    try {
      const authResult = await executeAuthoritativeConfirmProposal(serverId, targetMatchId);

      if (authResult.outcome === 'proposal_expired') {
        introFetchSeqRef.current += 1;
        syncSeqRef.current += 1;
        setActiveProposal(null);
        setIntroData(null);
        lastIntroAttemptKeyRef.current = '';
        clearCachedProposalV2(serverId);
        setStatusFeedback(
          language === 'sr'
            ? 'Ova ponuda partnera više nije aktivna na serveru.'
            : 'This partner proposal is no longer active on the server.'
        );
        window.dispatchEvent(new Event('idemo_proposal_state_change'));
        return;
      }

      if (authResult.outcome === 'network_uncertain') {
        setStatusFeedback(
          language === 'sr'
            ? 'Veza je prekinuta tokom potvrde. Proverili smo status na serveru — pokušajte ponovo.'
            : 'Connection interrupted during confirmation. Server status checked — please try again.'
        );
        return;
      }

      if (authResult.outcome !== 'confirmed' && authResult.outcome !== 'reconciled_confirmed') {
        setStatusFeedback(
          authResult.error ||
            (language === 'sr'
              ? 'Potvrda ponude nije uspela na serveru.'
              : 'Failed to confirm proposal with the server.')
        );
        return;
      }

      // Authoritative confirmation succeeded (directly or reconciled after network interruption)
      introFetchSeqRef.current += 1;
      syncSeqRef.current += 1;

      const label = language === 'sr' ? 'Prihvaćeno — Potvrđeno sa partnerom' : 'Accepted — Confirmed with Partner';
      setInquiry((prev: any) => prev ? {
        ...prev,
        status: 'Arrangement Confirmed',
        serverStatus: 'confirmed',
        visitorStatusLabel: label,
        isAuthoritative: true,
      } : prev);
      updateInquiryServerStatusV2(serverId, label, 'confirmed');

      // Fetch newly unlocked authoritative post-confirmation partner details
      let resolvedIntro = introData;
      let freshIntroFetched = false;
      try {
        const freshIntro = await fetchPartnerIntroduction(serverId);
        if (freshIntro.success && (freshIntro.introduction_available || freshIntro.contact_phone || freshIntro.contact_email || freshIntro.partner_name)) {
          resolvedIntro = freshIntro;
          freshIntroFetched = true;
          setIntroData(freshIntro);
        }
      } catch (e) {
        console.warn('Failed to fetch post-confirmation partner introduction:', e);
      }

      const arrangementRecord: ConfirmedArrangementRecord = {
        match_id: targetMatchId,
        partner_name: (freshIntroFetched ? resolvedIntro?.partner_name : undefined) || activeProposal.partner_name || resolvedIntro?.partner_name || 'Verified Partner',
        partner_code: (freshIntroFetched ? resolvedIntro?.partner_code : undefined) || activeProposal.partner_code || resolvedIntro?.partner_code || 'IDM-PTR',
        category: (freshIntroFetched ? resolvedIntro?.category : undefined) || activeProposal.partner_category || resolvedIntro?.category,
        verification_status: resolvedIntro?.verification_status || 'IDEMO Verified Host',
        photo_url: (freshIntroFetched ? resolvedIntro?.photo_url : undefined) ?? activeProposal.partner_photo_url ?? resolvedIntro?.photo_url ?? null,
        contact_phone: (freshIntroFetched ? resolvedIntro?.contact_phone : undefined) ?? activeProposal.contact_phone ?? resolvedIntro?.contact_phone ?? null,
        contact_email: (freshIntroFetched ? resolvedIntro?.contact_email : undefined) ?? activeProposal.contact_email ?? resolvedIntro?.contact_email ?? null,
        introduction: (freshIntroFetched ? resolvedIntro?.introduction : undefined) ?? activeProposal.partner_intro ?? resolvedIntro?.introduction ?? null,
        languages: (freshIntroFetched && resolvedIntro?.languages?.length ? resolvedIntro.languages : undefined) || activeProposal.partner_languages || resolvedIntro?.languages,
        service_areas: resolvedIntro?.service_areas,
        capabilities: resolvedIntro?.capabilities,
        portfolio_items: resolvedIntro?.portfolio_items,
        confirmed_terms: activeProposal.message || '',
        proposed_start_at: activeProposal.proposed_start_at || null,
        proposed_end_at: activeProposal.proposed_end_at || null,
        confirmed_at: Date.now(),
      };

      setConfirmedArrangement(arrangementRecord);
      saveConfirmedArrangementV2(serverId, arrangementRecord);

      setActiveProposal(null);
      clearCachedProposalV2(serverId);
      removeSeenProposal(serverId);

      // Communicate back to Partner Portal by updating portal inquiries state & storage
      const matchedPortalIds: string[] = [
        serverId,
        existing?.server_inquiry_id || '',
        existing?.local_queue_id || '',
        targetMatchId,
      ].filter(Boolean);

      const confirmReplyEn = '✓ ACCEPTED BY TRAVELER: Visitor accepted your proposal and locked the arrangement!';
      const confirmReplySr = '✓ PRIHVAĆENO OD GOSTA: Posetilac je prihvatio vašu ponudu i zaključio aranžman!';
      const confirmReplyMsg = language === 'sr' ? confirmReplySr : confirmReplyEn;

      try {
        const rawPortal = safeStorage.getItem('idemo_portal_inquiries');
        const portalList = rawPortal ? JSON.parse(rawPortal) : [];
        if (Array.isArray(portalList)) {
          let foundMatch = false;
          const normItemId = String(item.id || '').replace(/^rec_/, '').trim();
          const normDbId = String(item.dbId || '').replace(/^rec_/, '').trim();
          const hasExactIdMatch = portalList.some((pInq: any) =>
            pInq.id === serverId ||
            pInq.inquiryId === serverId ||
            (existing?.local_queue_id && (pInq.id === existing.local_queue_id || pInq.inquiryId === existing.local_queue_id)) ||
            pInq.matchId === targetMatchId ||
            pInq.id === targetMatchId
          );
          const updated = portalList.map((pInq: any) => {
            const normPRecId = String(pInq.recId || '').replace(/^rec_/, '').trim();
            const exactMatch =
              pInq.id === serverId ||
              pInq.inquiryId === serverId ||
              (existing?.local_queue_id && (pInq.id === existing.local_queue_id || pInq.inquiryId === existing.local_queue_id)) ||
              pInq.matchId === targetMatchId ||
              pInq.id === targetMatchId;
            const fallbackRecMatch =
              !hasExactIdMatch &&
              ((normItemId && normPRecId === normItemId) ||
                (normDbId && normPRecId === normDbId) ||
                pInq.recId === String(item.id) ||
                (item.dbId && pInq.recId === item.dbId));
            const isMatch = exactMatch || fallbackRecMatch;
            if (isMatch) {
              foundMatch = true;
              if (pInq.id) matchedPortalIds.push(pInq.id);
              if (pInq.inquiryId) matchedPortalIds.push(pInq.inquiryId);
              if (pInq.matchId) matchedPortalIds.push(pInq.matchId);
              return {
                ...pInq,
                status: 'Confirmed by Traveler',
                matchStatus: 'selected',
                rawMatchStatus: 'selected',
                inquiryStatus: 'confirmed',
                visitorConfirmed: true,
                visitorConfirmedAt: Date.now(),
                partnerAcknowledgedConfirmation: false,
                replies: [
                  ...(pInq.replies || []).filter(
                    (r: string) =>
                      r !== 'Traveler confirmed the proposal!' &&
                      r !== 'Posetilac je potvrdio ponudu!' &&
                      r !== confirmReplyEn &&
                      r !== confirmReplySr
                  ),
                  confirmReplyMsg,
                ],
              };
            }
            return pInq;
          });
          if (!foundMatch) {
            const inferredCountry = inferCountryFromInquiry({
              country_id: existing?.country_id || (item as any)?.countryId || (item as any)?.country_id,
              country_code: existing?.country_code || (item as any)?.countryCode || (item as any)?.country_code,
              recommendation_id: item.id,
              recommendation_title: getLocalizedValue(item, 'title', 'en'),
              location: item.location,
            });
            const resolvedCountryCfg = inferredCountry ? findCountryConfigStrict(inferredCountry) : null;
            if (resolvedCountryCfg) updated.unshift({
              id: serverId,
              matchId: targetMatchId,
              inquiryId: serverId,
              recId: String(item.id || item.dbId),
              recTitle: getLocalizedValue(item, 'title', 'en'),
              country_id: resolvedCountryCfg.id,
              country_code: resolvedCountryCfg.countryCode,
              partnerId: resolvedCountryCfg.countryCode === 'RS' ? '556035b0-8926-42c9-8cb9-2bb83b67c795' : '',
              partnerName: arrangementRecord.partner_name,
              visitorName: existing?.visitor_name || inquiry?.name || 'Verified Traveler',
              query: existing?.visitor_notes || inquiry?.notes || 'Arrangement confirmed by traveler.',
              status: 'Confirmed by Traveler',
              matchStatus: 'selected',
              rawMatchStatus: 'selected',
              inquiryStatus: 'confirmed',
              visitorConfirmed: true,
              visitorConfirmedAt: Date.now(),
              partnerAcknowledgedConfirmation: false,
              createdAt: existing?.created_at || new Date().toISOString(),
              requestedStartAt: activeProposal.proposed_start_at || existing?.requested_start_at,
              requestedEndAt: activeProposal.proposed_end_at || existing?.requested_end_at,
              replies: [
                ...(activeProposal.message ? [activeProposal.message] : []),
                confirmReplyMsg,
              ],
            });
          }
          safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(updated));
        }
      } catch (err) {
        console.warn('Failed to update idemo_portal_inquiries on confirmation:', err);
      }

      // Trigger Partner Red Dot / Unseen Confirmation Notification
      unmarkPartnerInquiriesAsSeen(matchedPortalIds);

      // Dispatch cross-system notification events
      window.dispatchEvent(new CustomEvent('idemo_proposal_confirmed_by_visitor', {
        detail: {
          inquiryId: serverId,
          localQueueId: existing?.local_queue_id,
          recId: String(item.id),
          dbId: item.dbId,
          matchId: targetMatchId,
          confirmedAt: Date.now(),
          recommendationTitle: item.title,
          status: 'Confirmed by Traveler',
          confirmationMessage: confirmReplyMsg,
        }
      }));
      window.dispatchEvent(new CustomEvent('idemo_inquiry_updated'));
      window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
      window.dispatchEvent(new Event('idemo_partner_badge_change'));
      window.dispatchEvent(new Event('idemo_proposal_state_change'));
      setStatusFeedback(language === 'sr' ? 'PRIHVAĆENO! Partner je obavešten i aranžman je zaključen.' : 'ACCEPTED! Partner notified and arrangement is locked.');
    } finally {
      actionInFlightRef.current = false;
      setActionInProgress(false);
    }
  };

  const handleDeclineProposal = async () => {
    if (actionInFlightRef.current) return;
    const existing = resolveActiveStoredInquiry();
    const serverId = inquiry?.serverInquiryId || existing?.server_inquiry_id || existing?.local_queue_id;
    const targetMatchId = activeProposal?.match_id?.trim();
    if (!serverId || !targetMatchId) return;

    triggerHaptic(10);
    actionInFlightRef.current = true;
    setActionInProgress(true);

    try {
      const authResult = await executeAuthoritativeDeclineProposal(serverId, targetMatchId, proposalReason);

      if (authResult.outcome === 'reconciled_advanced' && authResult.reconciledProposal?.match_id && authResult.reconciledProposal?.response_id) {
        // Server already advanced to the next partner during a network interruption
        introFetchSeqRef.current += 1;
        syncSeqRef.current += 1;
        const nextProp = authResult.reconciledProposal;
        const nextMatchId = authResult.reconciledProposal.match_id.trim();
        const nextResponseId = authResult.reconciledProposal.response_id.trim();
        setIntroData(null);
        lastIntroAttemptKeyRef.current = '';
        updateInquiryCachedProposalV2(serverId, {
          schema_version: 1,
          match_id: nextMatchId,
          response_id: nextResponseId,
          response_type: nextProp.response_type || 'accept_as_requested',
          message: ensureEnglishSync(nextProp.message || ''),
          proposed_start_at: nextProp.proposed_start_at ?? null,
          proposed_end_at: nextProp.proposed_end_at ?? null,
          visitor_read_at: nextProp.visitor_read_at ?? null,
          cached_at: Date.now(),
        });
        setActiveProposal({
          ...nextProp,
          match_id: nextMatchId,
          response_id: nextResponseId,
          message: ensureEnglishSync(nextProp.message || ''),
          visitor_read_at: nextProp.visitor_read_at ?? null,
        });
        setProposalReason('');
        setStatusFeedback(
          language === 'sr'
            ? 'Prethodni partner je odbijen i pristigla je ponuda sledećeg partnera u redu.'
            : 'Previous partner rejected and a proposal from the next partner in queue is now ready.'
        );
        window.dispatchEvent(new Event('idemo_proposal_state_change'));
        return;
      }

      if (authResult.outcome === 'network_uncertain') {
        setStatusFeedback(
          language === 'sr'
            ? 'Veza je prekinuta tokom odbijanja. Status je proveren — ponuda je i dalje aktivna, pokušajte ponovo.'
            : 'Connection interrupted while rejecting partner. Server status checked — proposal remains active; please try again.'
        );
        return;
      }

      if (authResult.outcome !== 'declined' && authResult.outcome !== 'reconciled_declined') {
        setStatusFeedback(
          authResult.error ||
            (language === 'sr'
              ? 'Odbijanje ponude nije uspelo na serveru.'
              : 'Failed to decline partner proposal.')
        );
        return;
      }

      // Authoritative decline succeeded (directly or reconciled after network interruption)
      introFetchSeqRef.current += 1;
      syncSeqRef.current += 1;

      // Check if rejecting this partner exhausted the final ranked candidate in queue
      let exhaustedAfterDecline = false;
      let exhaustedStatusLabel: string | undefined;
      let exhaustedServerStatus: string | undefined;
      if (getVisitorCredential(serverId)) {
        try {
          const postDeclineStatus = await fetchInquiryStatus(serverId);
          if (postDeclineStatus.success && postDeclineStatus.status) {
            const normalizedSrv = String(postDeclineStatus.status).toLowerCase();
            if (normalizedSrv === 'needs_assistance' || normalizedSrv === 'closed') {
              exhaustedAfterDecline = true;
              exhaustedServerStatus = normalizedSrv;
              exhaustedStatusLabel = postDeclineStatus.visitor_status_label;
            }
          }
        } catch {
          // Keep active matching state on transient network error
        }
      }

      setActiveProposal(null);
      setConfirmedArrangement(null);
      setIntroData(null);
      lastIntroAttemptKeyRef.current = '';
      clearCachedProposalV2(serverId);
      clearConfirmedArrangementV2(serverId);
      removeSeenProposal(serverId);

      // Update Partner Portal state so the rejected partner sees the inquiry was declined & released to next in queue
      try {
        const rawPortal = safeStorage.getItem('idemo_portal_inquiries');
        if (rawPortal) {
          const portalList = JSON.parse(rawPortal);
          if (Array.isArray(portalList)) {
            const updated = portalList.map((pInq: any) => {
              const isMatch =
                pInq.id === serverId ||
                pInq.inquiryId === serverId ||
                pInq.matchId === targetMatchId;
              if (isMatch) {
                return {
                  ...pInq,
                  status: 'Released',
                  matchStatus: 'declined',
                  rawMatchStatus: 'declined',
                  visitorConfirmed: false,
                };
              }
              return pInq;
            });
            safeStorage.setItem('idemo_portal_inquiries', JSON.stringify(updated));
          }
        }
      } catch (err) {
        console.warn('Failed to update portal inquiries on visitor reject:', err);
      }

      if (exhaustedAfterDecline) {
        // Visitor rejected the final eligible candidate — transition cleanly to universal unavailability
        updateInquiryServerStatusV2(serverId, exhaustedStatusLabel, exhaustedServerStatus || 'needs_assistance');
        markProposalAsSeen(serverId, UNAVAILABLE_SEEN_SIGNATURE);
        setInquiry((prev: any) => prev ? {
          ...prev,
          status: 'needs_assistance',
          serverStatus: exhaustedServerStatus || 'needs_assistance',
          visitorStatusLabel: exhaustedStatusLabel || 'needs_assistance',
        } : prev);
        setProposalReason('');
        setStatusFeedback(null);
      } else {
        // Rejection of current candidate immediately routes to next eligible partner in queue (no 30-min wait)
        const label = language === 'sr'
          ? 'Partner odbijen — upit odmah prosleđen sledećem partneru u redu'
          : 'Partner rejected — immediately advancing to next partner in queue';
        setInquiry((prev: any) => prev ? {
          ...prev,
          status: 'matching',
          serverStatus: 'matching',
          visitorStatusLabel: label,
        } : prev);
        updateInquiryServerStatusV2(serverId, label, 'matching');
        setProposalReason('');
        setStatusFeedback(
          language === 'sr'
            ? 'Ponuda partnera je odbijena. Sistem je odmah (bez čekanja od 30 min) prosledio vaš zahtev sledećem rangiranom partneru u redu.'
            : 'Partner proposal rejected. The system has immediately advanced your request to the next ranked partner in queue (without waiting 30 mins).'
        );
      }

      window.dispatchEvent(new Event('idemo_proposal_state_change'));
      window.dispatchEvent(new CustomEvent('idemo_inquiry_updated'));
      window.dispatchEvent(new CustomEvent('idemo_partner_opportunity_change'));
    } finally {
      actionInFlightRef.current = false;
      setActionInProgress(false);
    }
  };

  const handleCancelInquiry = async () => {
    if (actionInFlightRef.current) return;
    const serverId = inquiry?.serverInquiryId;
    if (!serverId) return;
    triggerHaptic(10);
    actionInFlightRef.current = true;
    setActionInProgress(true);

    try {
      const res = await cancelInquiry(serverId, proposalReason);

      if (res.success) {
        syncSeqRef.current += 1;
        if (!removeInquiryById(serverId)) {
          removeInquiryRecordV2(serverId);
        }
        removeSeenProposal(serverId);
        const remaining = getInquiriesByRecommendationId(item.id, item.dbId);
        setRecInquiries(remaining);
        window.dispatchEvent(new Event('idemo_proposal_state_change'));
        if (remaining.length > 0) {
          selectInquiryRecord(remaining[remaining.length - 1]);
        } else {
          setInquiry(null);
          setActiveProposal(null);
          setConfirmedArrangement(null);
        }
        setProposalReason('');
        setStatusFeedback(language === 'sr' ? 'Zahtev je otkazan.' : 'Inquiry request canceled.');
      } else if (res.error?.startsWith('NETWORK_FAILURE:')) {
        setStatusFeedback(
          language === 'sr'
            ? 'Veza je prekinuta tokom otkazivanja. Status nije promenjen — proverite vezu i pokušajte ponovo.'
            : 'Connection interrupted while canceling. Status was not changed locally — please check your connection and retry.'
        );
      } else {
        setStatusFeedback(res.error || 'Failed to cancel inquiry.');
      }
    } finally {
      actionInFlightRef.current = false;
      setActionInProgress(false);
    }
  };

  const handleCounterProposal = async () => {
    if (actionInFlightRef.current) return;
    const serverId = inquiry?.serverInquiryId;
    if (!serverId || !activeProposal?.match_id) return;

    if (activeProposal.response_type !== 'propose_alternative') {
      setStatusFeedback(language === 'sr' ? 'Kontra-predlog je moguć samo kada partner predloži zamenski termin.' : 'Counter proposal is only permitted when the partner proposes an alternative date.');
      return;
    }

    if (activeProposal.has_countered) {
      setStatusFeedback(language === 'sr' ? 'Dozvoljen je maksimalno jedan kontra-predlog po ponudi.' : 'Maximum of one counter proposal permitted per partner offer.');
      return;
    }

    if (!counterDateInput) {
      setStatusFeedback(language === 'sr' ? 'Molimo izaberite novi datum za kontra-predlog.' : 'Please select a date for your counter proposal.');
      return;
    }

    const timeWindow = buildDestinationLocalTimeWindow({
      dateIso: counterDateInput,
      timeHHMM: preferredTime,
      defaultTimeHHMM: '12:00',
      durationHours: 2,
      countryInput: activeCountryForCopy,
    });
    if (!timeWindow.ok || !timeWindow.startIso || !timeWindow.endIso) {
      setStatusFeedback(
        timeWindow.error ||
          (language === 'sr'
            ? 'Unesite ispravan datum i vreme u formatu HH:MM.'
            : 'Please enter a valid date and 24-hour time (HH:MM).')
      );
      return;
    }

    triggerHaptic(10);
    actionInFlightRef.current = true;
    setActionInProgress(true);

    try {
      const res = await counterProposal(
        serverId,
        activeProposal.match_id,
        timeWindow.startIso,
        timeWindow.endIso,
        proposalReason
      );

      if (res.success) {
        const existingCached = getCachedProposalByServerId(serverId);
        if (existingCached) {
          updateInquiryCachedProposalV2(serverId, {
            ...existingCached,
            has_countered: true,
            counter_proposed_start_at: timeWindow.startIso,
            counter_proposed_end_at: timeWindow.endIso,
            cached_at: Date.now(),
          });
        }
        setActiveProposal((prev: any) =>
          prev
            ? {
                ...prev,
                has_countered: true,
                counter_proposed_start_at: timeWindow.startIso,
                counter_proposed_end_at: timeWindow.endIso,
              }
            : prev
        );
        setProposalReason('');
        setStatusFeedback(language === 'sr' ? 'Kontra-predlog datuma uspešno poslat partneru na razmatranje.' : 'Counter date proposal sent to partner for review.');
      } else if (res.error?.startsWith('NETWORK_FAILURE:')) {
        setStatusFeedback(
          language === 'sr'
            ? 'Veza je prekinuta tokom slanja kontra-predloga. Proveravamo status na serveru...'
            : 'Connection interrupted while sending counter proposal. Reconciling server status...'
        );
        await syncServerStatusAndProposal(serverId, true);
      } else {
        setStatusFeedback(res.error || 'Failed to submit counter proposal.');
      }
    } finally {
      actionInFlightRef.current = false;
      setActionInProgress(false);
    }
  };

  // Stage 1B: Explicit visitor choice of a verified alternative service language when 0 partners speak
  // the initially requested language (never silently substitutes another language).
  const handleSelectAlternativeServiceLanguage = async (altLang: { id: string; code: string; name: string }) => {
    triggerHaptic(15);
    setLanguageReq(altLang.name);
    setActionInProgress(true);
    setStatusFeedback(
      language === 'sr'
        ? `Šaljemo novi upit na izabranom jeziku (${altLang.name})...`
        : `Sending a new request in your chosen service language (${altLang.name})...`
    );

    const effectiveDate = startDateInput || (item.scheduledDate ? item.scheduledDate.split('T')[0] : getDestinationTodayIso(resolvedItemCountry));
    const effectiveTime = preferredTime.trim() || '10:00';
    const altStructuredNotes = buildStructuredVisitorNotes(notes, effectiveDate, effectiveTime).replace(
      /Lang:\s*[^|]+/i,
      `Lang: ${altLang.name}`
    );

    const isEmail = contactInfoInput.includes('@');
    const res = await submitInquiry({
      recommendation: item,
      visitorName: visitorNameInput.trim() || 'Traveler',
      email: isEmail ? contactInfoInput.trim() : undefined,
      phoneNumber: !isEmail && contactInfoInput.trim().length > 0 ? contactInfoInput.trim() : '+381621873260',
      visitorNotes: altStructuredNotes,
      preferredDate: effectiveDate,
      preferredTime: effectiveTime,
      preferredServiceLanguage: altLang.name,
      preferredLanguageId: altLang.id,
    });

    setActionInProgress(false);

    if (res.success && res.referenceCode && res.inquiryId) {
      setRecInquiries(getInquiriesByRecommendationId(item.id, item.dbId));
      const isAltLangChoice = hasAlternativeLanguageChoice({
        routingReason: res.routingReason,
        availableServiceLanguages: res.availableServiceLanguages,
      });
      const isImmediateUnavailable = isPartnerUnavailabilityOutcome({
        serverStatus: res.serverStatus,
        routingReason: res.routingReason,
        candidatesCount: res.candidatesCount,
        availableServiceLanguages: res.availableServiceLanguages,
        hasActiveProposal: false,
        isConfirmed: false,
      });
      setInquiry({
        itemId: item.id,
        serverInquiryId: res.inquiryId,
        status: (isAltLangChoice || isImmediateUnavailable) ? 'needs_assistance' : 'Assistance Requested',
        serverStatus: res.serverStatus,
        candidatesCount: res.candidatesCount,
        visitorStatusLabel: (isAltLangChoice || isImmediateUnavailable) ? 'needs_assistance' : undefined,
        referenceCode: res.referenceCode,
        preferredDate: effectiveDate,
        preferredTime: `${effectiveDate} · ${effectiveTime}`,
        notes: notes.trim().slice(0, 256) || altStructuredNotes,
        timestamp: new Date().toISOString(),
        isAuthoritative: true,
        routingReason: res.routingReason,
        requestedLanguageName: res.requestedLanguageName || altLang.name,
        availableServiceLanguages: res.availableServiceLanguages || [],
      });
      setActiveProposal(null);
      setConfirmedArrangement(null);
      setIntroData(null);
      lastIntroAttemptKeyRef.current = '';
      clearCachedProposalV2(res.inquiryId);
      setStatusFeedback(
        isImmediateUnavailable
          ? null
          : language === 'sr'
            ? `Upit prosleđen partnerima na jeziku: ${altLang.name}.`
            : `Request routed to verified ${altLang.name}-speaking partners.`
      );
    } else {
      setStatusFeedback(res.error || 'Failed to submit inquiry with selected service language.');
    }
  };

  const handleRequestAlternative = async () => {
    if (actionInFlightRef.current) return;
    const serverId = inquiry?.serverInquiryId;
    if (!serverId || !activeProposal?.match_id) return;
    triggerHaptic(10);
    actionInFlightRef.current = true;
    setActionInProgress(true);

    try {
      const res = await requestAlternativeProposal(serverId, activeProposal.match_id, proposalReason);

      if (res.success) {
        syncSeqRef.current += 1;
        const label = language === 'sr' ? 'Zatražena alternativna ponuda' : 'Alternative Requested';
        setInquiry((prev: any) => prev ? {
          ...prev,
          status: 'Assistance Requested',
          visitorStatusLabel: label,
        } : prev);
        updateInquiryServerStatusV2(serverId, label);
        setActiveProposal(null);
        clearCachedProposalV2(serverId);
        removeSeenProposal(serverId);
        window.dispatchEvent(new Event('idemo_proposal_state_change'));
        setProposalReason('');
        setStatusFeedback(language === 'sr' ? 'Zatražena je alternativa od partnera.' : 'Alternative option requested from partner.');
      } else if (res.error?.startsWith('NETWORK_FAILURE:')) {
        setStatusFeedback(
          language === 'sr'
            ? 'Veza je prekinuta. Postojeća ponuda je sačuvana dok ne proverimo status na serveru.'
            : 'Connection interrupted. Existing proposal preserved while reconciling server status.'
        );
      } else {
        setStatusFeedback(res.error || 'Failed to request alternative.');
      }
    } finally {
      actionInFlightRef.current = false;
      setActionInProgress(false);
    }
  };

  const handleRemoveFromDevice = () => {
    triggerHaptic(10);
    const serverId = inquiry?.serverInquiryId;
    const refCode = inquiry?.referenceCode;

    if (serverId && removeInquiryById(serverId)) {
      clearConfirmedArrangementV2(serverId);
    } else {
      removeInquiryByRecommendation(item.id, item.dbId, serverId, refCode);
      clearConfirmedArrangementV2(item.id);
      if (item.dbId) {
        clearConfirmedArrangementV2(item.dbId);
      }
      if (serverId) {
        clearConfirmedArrangementV2(serverId);
      }
    }

    const remaining = getInquiriesByRecommendationId(item.id, item.dbId);
    setRecInquiries(remaining);
    window.dispatchEvent(new Event('idemo_proposal_state_change'));

    if (remaining.length > 0) {
      selectInquiryRecord(remaining[remaining.length - 1]);
      setIsBookingNewDate(false);
      setIsExpanded(false);
      return;
    }

    setInquiry(null);
    setActiveProposal(null);
    setConfirmedArrangement(null);
    setStatusFeedback(null);
    setIsBookingNewDate(false);
    setIsExpanded(false);
    onRemove?.(item.id);
  };

  
  const [showCalendar, setShowCalendar] = React.useState(false);
  const [selectedDate, setSelectedDate] = React.useState<Date>(() => {
    return parseLocalCalendarDate(item.scheduledDate) ?? new Date();
  });
  
  const [viewYear, setViewYear] = React.useState(() => selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(() => selectedDate.getMonth()); // 0-11

  // Synchronize when item's scheduledDate changes using strict local calendar parsing
  React.useEffect(() => {
    const parsed = parseLocalCalendarDate(item.scheduledDate);
    if (parsed) {
      setSelectedDate(parsed);
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }, [item.scheduledDate]);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sunday, etc.

  const calendarDays = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d);
  }

  const handleRescheduleClick = () => {
    triggerHaptic(10);
    const parsed = parseLocalCalendarDate(item.scheduledDate);
    const target = parsed ?? (parseLocalCalendarDate(getDestinationTodayIso(resolvedItemCountry)) ?? new Date());
    setSelectedDate(target);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    setShowCalendar(true);
  };

  const handlePrevMonth = () => {
    triggerHaptic(5);
    setViewMonth(prev => {
      if (prev === 0) {
        setViewYear(y => y - 1);
        return 11;
      }
      return prev - 1;
    });
  };

  const handleNextMonth = () => {
    triggerHaptic(5);
    setViewMonth(prev => {
      if (prev === 11) {
        setViewYear(y => y + 1);
        return 0;
      }
      return prev + 1;
    });
  };

  const handleDaySelect = (dayNum: number) => {
    triggerHaptic(8);
    const updated = new Date(viewYear, viewMonth, dayNum);
    setSelectedDate(updated);
  };

  const handleSaveDate = () => {
    triggerHaptic(15);
    const formatted = formatLocalCalendarDateIso(selectedDate);
    onUpdateDate(item.id, formatted);
    setShowCalendar(false);
  };

  const handleExportSingleEvent = async (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic(8);
    if (!item.scheduledDate) {
      handleRescheduleClick();
      return;
    }
    const { startDateStr, endDateStr } = buildIcsAllDayDateRange(item.scheduledDate, resolvedItemCountry);

    const itemTitle = getLocalizedValue(item, 'title', language) || item.title || 'IDEMO Experience';
    const itemLocation = getLocalizedValue(item, 'location', language) || item.location || 'Serbia';
    const baseDesc = getLocalizedValue(item, 'shortDescription', language) || item.shortDescription || item.longDescription || '';
    const journeyIcsLines = buildPrivacySafeIcsJourneyLines(journeyLeg, language, t);
    const itemDesc = [baseDesc, ...journeyIcsLines].filter(Boolean).join('\n');

    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//IDEMO//Travel Concierge//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:IDEMO Travel Plan',
      'BEGIN:VEVENT',
      `UID:idemo-rec-${item.id}-${startDateStr}@idemo.app`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART;VALUE=DATE:${startDateStr}`,
      `DTEND;VALUE=DATE:${endDateStr}`,
      `SUMMARY:${escapeIcsText(itemTitle)}`,
      itemDesc ? `DESCRIPTION:${escapeIcsText(itemDesc)}` : null,
      `LOCATION:${escapeIcsText(itemLocation)}`,
      'STATUS:CONFIRMED',
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
      'END:VCALENDAR'
    ].filter(Boolean);

    const icsContent = icsLines.join('\r\n');

    if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function') {
      try {
        const file = new File([icsContent], `${item.id}-event.ics`, { type: 'text/calendar;charset=utf-8' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: itemTitle,
            files: [file]
          });
          return;
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return;
      }
    }

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${item.id}-event.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getDisplayDate = (dateStr: string | undefined) => {
    return formatPlannerDisplayDate(dateStr, language);
  };

  const localizedTitle = getLocalizedValue(item, 'title', language) || item.title || '';
  const localizedLocation = getLocalizedValue(item, 'location', language) || item.location || '';
  const localizedCategory = formatCategory(item.category, t);
  const localizedEditorialLine = extractSingleEditorialSentence(
    getLocalizedValue(item, 'shortDescription', language) ||
    getLocalizedValue(item, 'description', language) ||
    item.shortDescription ||
    ''
  );
  const formattedDisplayDate = getDisplayDate(item.scheduledDate);
  const hasSavedDate = Boolean(formattedDisplayDate);

  const handleOpenDetail = () => {
    if (item.isAvailable !== false && onSelectRec) {
      triggerHaptic(8);
      const originCtx = buildJourneyOriginContextFromLeg(journeyLeg, language) || undefined;
      onSelectRec(item.id, originCtx);
    }
  };

  const isBookingFormVisible = isExpanded && !submitting && (!inquiry || isBookingNewDate);
  const showExpandedDetails = isBookingFormVisible || (Boolean(inquiry) && isInquiryPanelOpen);

  const handleGuideButtonClick = () => {
    if (item.isAvailable === false) return;
    triggerHaptic(10);

    // If the currently displayed card date has NO active booking yet (even if another date is booked),
    // open/close the 10-field booking form pre-filled for this date.
    if (!hasInquiryForCardDate) {
      const willOpen = !isBookingFormVisible;
      if (willOpen && cardDateIso) {
        setStartDateInput(cardDateIso);
      }
      if (willOpen && !pickupPlace.trim()) {
        if (partnerPickupPrefill.pickupPlace && !partnerPickupPrefill.requiresConfirmation) {
          setPickupPlace(partnerPickupPrefill.pickupPlace);
          setPickupNeedsConfirmation(false);
        } else if (partnerPickupPrefill.requiresConfirmation) {
          setPickupNeedsConfirmation(true);
        }
      }
      setIsBookingNewDate(willOpen);
      setIsExpanded(willOpen);
      if (willOpen) {
        setTimeout(() => {
          bookingFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 80);
      }
      return;
    }

    // Current date already has a booking: toggle the active inquiry details panel responsively
    if (inquiryForCardDate) {
      const targetId = inquiryForCardDate.server_inquiry_id || inquiryForCardDate.local_queue_id;
      if (targetId && inquiry?.serverInquiryId !== targetId) {
        selectInquiryRecord(inquiryForCardDate);
        setIsBookingNewDate(false);
        setIsExpanded(false);
        setIsInquiryPanelOpen(true);
        setTimeout(() => {
          inquiryPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 80);
        return;
      }
    }

    const nextOpen = !isInquiryPanelOpen;
    setIsInquiryPanelOpen(nextOpen);
    if (nextOpen) {
      setTimeout(() => {
        inquiryPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    }
  };

  return (
    <>
      <motion.div 
        layout
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -40 }}
        data-testid={`plan-card-${item.id}`}
        className="bg-[#FAF9F5] rounded-[16px] p-4 border border-[#D8D3C7] flex flex-col gap-3"
      >
      {/* 1. Top Row: Thumbnail + Category + Title + Remove */}
      <div className="flex items-start gap-3.5">
        {lowSignalMode || !item.image ? (
          <div className="w-[66px] h-[66px] rounded-[12px] bg-[#ECE8DD] border border-[#DCD6C8] shrink-0 flex items-center justify-center text-[#6E6C60] font-serif text-lg select-none">
            ✦
          </div>
        ) : (
          <LazyImage 
            src={item.image} 
            alt={localizedTitle} 
            containerClassName="w-[66px] h-[66px] rounded-[12px] self-start shrink-0 overflow-hidden bg-[#ECE8DD]"
            className="w-[66px] h-[66px] rounded-[12px] object-cover" 
          />
        )}

        <div className="flex-1 min-w-0 pt-0.5">
          {item.isAvailable === false && (
            <span className="text-[9.5px] uppercase tracking-wider font-bold text-[#B45309] bg-[#FEF3C7] border border-[#F59E0B]/30 px-2 py-0.5 rounded-full inline-block mb-1">
              {language === 'sr' ? 'Arhivirano / Nije dostupno' : 'Unavailable / Archived'}
            </span>
          )}
          {localizedCategory && (
            <span className="text-[11px] uppercase tracking-[0.12em] text-[#2F6A3B] font-sans font-bold block leading-snug">
              {localizedCategory}
            </span>
          )}
          <h4 
            onClick={handleOpenDetail}
            className={`font-serif text-[22px] leading-[1.12] tracking-[-0.015em] text-[#1D1F19] font-bold mt-0.5 break-words ${item.isAvailable !== false && onSelectRec ? 'cursor-pointer hover:text-[#800020] transition-colors' : ''}`}
          >
            {localizedTitle}
          </h4>
        </div>

        {!hideRemoveButton && (
          <button 
            type="button"
            data-testid={`plan-card-remove-${item.id}`}
            onClick={() => {
              triggerHaptic(8);
              onRemove(item.id);
            }}
            aria-label={t.planner_remove_place || 'Remove place'}
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2.5 flex items-center justify-center text-[#949086] hover:text-[#800020] transition-colors cursor-pointer shrink-0 rounded-full"
          >
            <Trash2 size={18} strokeWidth={1.7} />
          </button>
        )}
      </div>

      {/* 2. Location, Short Approved Description, and View Recommendation Link */}
      <div className="space-y-1.5">
        {localizedLocation && (
          <div className="flex items-center gap-1.5 text-[14.5px] font-sans font-semibold text-[#1D1F19] leading-snug">
            <MapPin size={15} className="text-[#1D1F19] shrink-0 stroke-[1.8]" aria-hidden="true" />
            <span className="min-w-0 break-words">{localizedLocation}</span>
          </div>
        )}

        {journeyLeg?.hasExplicitJourneyContext && (
          <div
            data-testid={`plan-card-journey-leg-${item.id}`}
            className="text-[12.5px] font-sans font-medium text-[#5A584F] leading-snug space-y-0.5"
          >
            <p>{formatLegTravelSummary(journeyLeg, language, t)}</p>
            {journeyLeg.returnLeg && (
              <p className="text-[#6E6C60]">
                {formatReturnLegSummary(journeyLeg, language, t)}
              </p>
            )}
          </div>
        )}

        {localizedEditorialLine && (
          <p className="text-[14px] leading-[1.42] text-[#2E3028] font-sans line-clamp-2">
            {localizedEditorialLine}
          </p>
        )}

        {item.isAvailable !== false && onSelectRec && (
          <div className="pt-0.5">
            <button
              type="button"
              data-testid={`plan-card-view-${item.id}`}
              onClick={handleOpenDetail}
              className="min-h-[44px] -my-2 -ml-1 px-1 inline-flex items-center gap-1.5 text-[14.5px] font-sans font-semibold text-[#800020] hover:text-[#5E0017] active:opacity-75 transition-opacity cursor-pointer"
            >
              <span>{t.planner_view_recommendation || 'View recommendation'}</span>
              <span aria-hidden="true" className="text-[15px] leading-none">→</span>
            </button>
          </div>
        )}

        {showExpandedDetails && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
            {item.duration && (
              <span className="flex items-center gap-1 text-[10px] text-brand-charcoal/75 font-medium bg-[#F1EFE8] px-2 py-0.5 rounded leading-none select-none">
                <Clock size={10} className="text-[#2E7D32]" /> {getLocalizedValue(item, 'duration', language)}
              </span>
            )}
            {(journeyLeg?.hasExplicitJourneyContext || item.travelTime) && (
              <span className="flex items-center gap-1 text-[10px] text-brand-charcoal/75 font-medium bg-[#F1EFE8] px-2 py-0.5 rounded leading-none select-none">
                <Zap size={10} className="text-[#2E7D32]" />{' '}
                {journeyLeg?.hasExplicitJourneyContext
                  ? formatLegTravelSummary(journeyLeg, language, t)
                  : item.travelTime}
              </span>
            )}
            {item.preferredTransport && (
              <span className="flex items-center gap-1 text-[10px] text-brand-charcoal/75 font-medium bg-[#F1EFE8] px-2 py-0.5 rounded leading-none select-none">
                <Car size={10} className="text-[#2E7D32]" /> {item.preferredTransport}
              </span>
            )}
            {item.estimatedCost && (
              <span className="flex items-center gap-1 text-[10px] text-brand-charcoal/75 font-medium bg-[#F1EFE8] px-2 py-0.5 rounded leading-none select-none">
                <Euro size={10} className="text-[#2E7D32]" /> {formatCurrencyByLanguage(item.estimatedCost, language)}
              </span>
            )}
          </div>
        )}

        {showExpandedDetails && (item.website || item.phone) && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 pt-2 border-t border-dashed border-brand-charcoal/10 text-[11px] text-brand-charcoal/80">
            {item.website && (
              <button 
                type="button"
                onClick={() => {
                  routeOutboundAction({
                    url: item.website!,
                    type: 'WEB',
                    title: localizedTitle
                  });
                }}
                className="flex items-center gap-1 text-[#2E7D32] hover:underline font-semibold cursor-pointer bg-transparent border-none p-0 text-left"
              >
                <Globe size={11} /> {t.visit_website || 'Visit Website'}
              </button>
            )}
            {item.phone && (
              <span className="flex items-center gap-1 text-brand-charcoal/65">
                <Phone size={11} /> {item.phone}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. Separate Prominent Date Row */}
      <div className="pt-3 border-t border-[#E4DFD4] flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar size={17} className="text-[#1D1F19] shrink-0 stroke-[1.8]" aria-hidden="true" />
          <span
            data-testid={`plan-card-date-text-${item.id}`}
            className={`text-[15px] font-sans leading-snug ${
              hasSavedDate ? 'font-bold text-[#1D1F19]' : 'font-medium text-[#6B695E]'
            }`}
          >
            {hasSavedDate ? formattedDisplayDate : (t.planner_no_date_set || 'No date set')}
          </span>
        </div>

        <button 
          type="button"
          data-testid={`plan-card-date-btn-${item.id}`}
          onClick={handleRescheduleClick}
          className="ml-auto min-h-[44px] -my-2 -mr-1.5 px-2 text-[14.5px] font-sans font-semibold text-[#800020] hover:text-[#5E0017] active:opacity-75 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
        >
          {hasSavedDate ? (t.planner_edit_date || 'Edit date') : (t.planner_set_date || 'Set date')}
        </button>
      </div>

      {/* 4. Per-Place Calendar Export & Local Guide Request Buttons (wrap gracefully on 320px / long labels) */}
      <div className="flex flex-wrap gap-2 pt-0.5">
        <button
          type="button"
          data-testid={`plan-card-ics-${item.id}`}
          onClick={handleExportSingleEvent}
          title={hasSavedDate ? (t.planner_add_to_calendar || 'Add to calendar') : (t.planner_set_date_for_calendar || 'Set a date to add to calendar')}
          className="flex-[1_1_122px] min-h-[44px] px-3 py-2 rounded-full border border-[#6E6C60]/75 bg-transparent hover:bg-[#1D1F19]/[0.04] text-[#1D1F19] text-[13px] font-sans font-medium leading-tight text-center transition-colors active:scale-[0.98] cursor-pointer"
        >
          {t.planner_add_to_calendar || 'Add to calendar'}
        </button>

        {item.isAvailable !== false && (
          <button
            type="button"
            data-testid={`plan-card-guide-${item.id}`}
            onClick={handleGuideButtonClick}
            className={`flex-[1.22_1_152px] min-h-[44px] px-3 py-2 rounded-full border text-[13px] font-sans font-medium leading-tight text-center transition-colors active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 ${
              (hasInquiryForCardDate ? isInquiryPanelOpen : isBookingFormVisible)
                ? 'bg-[#800020]/[0.08] border-[#800020] text-[#800020] font-semibold'
                : 'bg-transparent border-[#800020] text-[#800020] hover:bg-[#800020]/[0.05]'
            }`}
          >
            {hasInquiryForCardDate ? (
              isInquiryPanelOpen ? (
                <span>{t.planner_hide_guide_request || 'Hide guide request'}</span>
              ) : (
                <>
                  {(isCurrentProposalUnread || isCurrentUnavailabilityUnread) && (
                    <span className="w-2 h-2 rounded-full bg-[#800020] animate-pulse shrink-0" />
                  )}
                  <span>{t.planner_guide_request_active || 'Guide request active'} ▾</span>
                </>
              )
            ) : isBookingFormVisible ? (
              <span>{t.planner_hide_guide_request || 'Hide guide request'}</span>
            ) : (
              <span>{t.planner_request_local_guide || 'Request a local guide'}</span>
            )}
          </button>
        )}
      </div>

      {/* Localized Seasonal weather forecast modeling */}
      {showExpandedDetails && (() => {
        if (!item.scheduledDate) return null;
        
        // Match outdoor properties dynamically based on categories, titles, coordinates, and locale keywords
        const isOutdoor = (() => {
          const category = (item.category || '').toLowerCase();
          const locationText = (item.location || '').toLowerCase();
          const titleText = (item.title || '').toLowerCase();
          
          if (category.includes('nature') || (category.includes('clubbing') && locationText.includes('riverfront'))) {
            return true;
          }
          
          const outdoorKeywords = [
            'fortress', 'park', 'canyon', 'mountain', 'lake', 'river', 'gorge', 'wilderness', 
            'confluence', 'silosi', 'belgrade fortress', 'tara', 'uvac', 'tvrđava', 'dunav', 
            'danube', 'sava riverfront', 'savamala', 'gold gondola', 'kopaonik', 'waterfront',
            'viewpoint', 'hike'
          ];
          
          return outdoorKeywords.some(kw => titleText.includes(kw) || locationText.includes(kw));
        })();

        // Compile micro-climate calculations deterministically based on date, geography and language
        const dateObj = parseLocalCalendarDate(item.scheduledDate);
        if (!dateObj || isNaN(dateObj.getTime())) return null;
        
        const month = dateObj.getMonth();
        const locLow = (item.location || '').toLowerCase();
        const isBelgradeOrVojvodina = locLow.includes('belgrade') || locLow.includes('beograd') || locLow.includes('novi sad') || locLow.includes('fruška gora') || locLow.includes('pančevo') || locLow.includes('vojvodina');

        // Climate indicators mapping
        let climateObj: { tempText: string; condition: string; advice: string; color: string; icon: string } | null = null;
        
        if (!isOutdoor) {
          const indoorTr: Record<string, any> = {
            en: { tempText: "Climate-Controlled", condition: "Indoor Sanctuary", advice: "Fully protected from external elements. A perfect itinerary choice regardless of the season.", color: "bg-[#F6F5F2] border-[#E5E3DB] text-brand-charcoal/70", icon: "🏛️" },
            sr: { tempText: "Kontrolisana klima", condition: "Zatvoreni prostor", advice: "Potpuno zaštićeno od spoljašnjih uticaja. Savršen izvor aktivnosti bez obzira na godišnje doba.", color: "bg-[#F6F5F2] border-[#E5E3DB] text-brand-charcoal/70", icon: "🏛️" },
            de: { tempText: "Klimatisiert", condition: "Innenbereich", advice: "Von jeglicher Witterung geschützt. Eine perfekte Wahl für Ihre Reiseplanung zu jeder Jahreszeit.", color: "bg-[#F6F5F2] border-[#E5E3DB] text-brand-charcoal/70", icon: "🏛️" },
            es: { tempText: "Climatizado", condition: "Espacio Cubierto", advice: "Protegido por completo del clima exterior. Elección perfecta independientemente del mes.", color: "bg-[#F6F5F2] border-[#E5E3DB] text-brand-charcoal/70", icon: "🏛️" },
            ru: { tempText: "Контролируемый микроклимат", condition: "Крытое помещение", advice: "Объект полностью защищен от внешних условий. Замечательно подходит для любого сезона.", color: "bg-[#F6F5F2] border-[#E5E3DB] text-brand-charcoal/70", icon: "🏛️" },
            zh: { tempText: "室内恒温", condition: "室内场所", advice: "完全不受外界天气变化干扰。无论何时到访，均为极致惬意的全天候完美选择。", color: "bg-[#F6F5F2] border-[#E5E3DB] text-brand-charcoal/70", icon: "🏛️" }
          };
          climateObj = indoorTr[language] || indoorTr['en'];
        } else {
          // Freezing Winter Months
          if (month === 11 || month === 0 || month === 1) {
            const winterTr: Record<string, any> = {
              en: { tempText: "-2°C to 4°C", condition: "Winter Ice Advisory", advice: "Exposed path may have sleet or dense fog. Heavy thermal layers and rugged footwear recommended.", color: "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]", icon: "❄️" },
              sr: { tempText: "-2°C do 4°C", condition: "Zimski uslovi i mraz", advice: "Otvorene staze mogu biti zaleđene ili maglovite. Obavezni su termo slojevi i duboka nepromočiva obuća.", color: "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]", icon: "❄️" },
              de: { tempText: "-2°C bis 4°C", condition: "Winter-Frostwarnung", advice: "Erhöhte Frost- und Nebelgefahr auf Außenbühnen. Thermo-Schichten & absolut rutschfestes Schuhwerk ratsam.", color: "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]", icon: "❄️" },
              es: { tempText: "-2°C a 4°C", condition: "Aviso de Helada Invernal", advice: "Pistas y senderos expuestos pueden tener hielo o niebla densa. Capas térmicas gruesas aconsejadas.", color: "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]", icon: "❄️" },
              ru: { tempText: "-2°C до 4°C", condition: "Зимние заморозки", advice: "На открытом воздухе возможен гололед или густой туман. Рекомендуются теплые слои и высокая обувь.", color: "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]", icon: "❄️" },
              zh: { tempText: "-2°C 至 4°C", condition: "严寒与结冰预警", advice: "户外行道可能出现湿滑结冰或浓雾。请穿着高保暖防寒服以及防滑耐磨鞋。", color: "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF]", icon: "❄️" }
            };
            climateObj = winterTr[language] || winterTr['en'];
          }
          // Chilly transition months showing Wind / Autumn chill
          else if (month === 2 || month === 10) {
            if (isBelgradeOrVojvodina) {
              const kosavaTr: Record<string, any> = {
                en: { tempText: "6°C to 13°C", condition: "Exposed Košava Gale Warning", advice: "Strong, gusty cold southeasterly Košava wind sweeps across riverfronts. Secure light baggage and wear windbreakers.", color: "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]", icon: "💨" },
                sr: { tempText: "6°C do 13°C", condition: "Udari hladne Košave", advice: "Jak, hladan jugoistočni vetar (Košava) duva duž reka. Obavezna je vetrovka i izbegavanje kapa na otvorenom.", color: "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]", icon: "💨" },
                de: { tempText: "6°C bis 13°C", condition: "Košava-Sturmwarnung", advice: "Starke, böige Kaltwinde aus Südosten peitschen über Flussufer. Windfeste Kleidung unbedingt erforderlich.", color: "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]", icon: "💨" },
                es: { tempText: "6°C a 13°C", condition: "Vientos Fuertes Košava", advice: "Ráfagas secas e intensas del sureste soplan en la ribera del río. Use chubasquero o cortavientos firme.", color: "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]", icon: "💨" },
                ru: { tempText: "6°C до 13°C", condition: "Холодные порывы ветра Кошава", advice: "Очень сильный, порывистый ветер с Дуная на открытых набережных. Рекомендуются ветрозащитные куртки.", color: "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]", icon: "💨" },
                zh: { tempText: "6°C 至 13°C", condition: "Košava 强风防风警示", advice: "多瑙河与萨瓦河汇流区特有强风。阵风凛冽，体感寒冷，请务必穿着密闭型防风战衣。", color: "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]", icon: "💨" }
              };
              climateObj = kosavaTr[language] || kosavaTr['en'];
            } else {
              const transitionalTr: Record<string, any> = {
                en: { tempText: "5°C to 12°C", condition: "Chilly Mountain Climate", advice: "Volatile mountain temperatures. Bring layers and high-quality boots; prepare for damp trails.", color: "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]", icon: "🌬️" },
                sr: { tempText: "5°C do 12°C", condition: "Sveže vreme u planinama", advice: "Brze promene temperature na planinskom vazduhu. Ponesite tople slojeve i čvrstu obuću za vlažne staze.", color: "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]", icon: "🌬️" },
                de: { tempText: "5°C bis 12°C", condition: "Berg-Klimawandel", advice: "Instabile Gebirgstemperaturen. Bringen Sie wärmende Schichten mit und stellen Sie sich auf feuchte Wege ein.", color: "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]", icon: "🌬️" },
                es: { tempText: "5°C a 12°C", condition: "Clima Frío de Altura", advice: "Cambios drásticos de temperatura. Póngase capas interiores térmicas y use calzado firme repelente al agua.", color: "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]", icon: "🌬️" },
                ru: { tempText: "5°C до 12°C", condition: "Переменная горная прохлада", advice: "Быстрая смена погоды на высотах. Рекомендуется брать с собой теплые кофты и непромокаемые ботинки.", color: "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]", icon: "🌬️" },
                zh: { tempText: "5°C 至 12°C", condition: "山区多变湿冷气候", advice: "林区与高地温度容易迅速下挫。建议携带多层可穿脱衣物，行道可能伴有薄泥。", color: "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]", icon: "🌬️" }
              };
              climateObj = transitionalTr[language] || transitionalTr['en'];
            }
          }
          // Peak Rainfall months (May & June are historically the wettest in Serbia, high convective showers)
          else if (month === 4 || month === 5) {
            const wetTr: Record<string, any> = {
              en: { tempText: "14°C to 24°C", condition: "High Thunderstorm Risk", advice: "May & June is Serbia's peak seasonal rainfall window. Suddden heavy afternoon local summer storm likely; please bring an umbrella.", color: "bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]", icon: "⛈️" },
              sr: { tempText: "14°C do 24°C", condition: "Rizik od popodnevnih nepogoda", advice: "Maj i jun imaju najveću količinu padavina. Iznenadni i jaki pljuskovi sa grmljavinom su česti popodne; ponesite kišobran.", color: "bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]", icon: "⛈️" },
              de: { tempText: "14°C bis 24°C", condition: "Erhöhte Gewitterwahrscheinlichkeit", advice: "Mai und Juni sind die nassesten Monate Serbiens. Plötzlicher Starkregen am Nachmittag ist üblich; Schirm empfehlenswert.", color: "bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]", icon: "⛈️" },
              es: { tempText: "14°C a 24°C", condition: "Riesgo de Tormentas Estivales", advice: "Mayo y junio representan el máximo de precipitaciones en Serbia. Tormentas locales fuertes por la tarde; lleve paraguas.", color: "bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]", icon: "⛈️" },
              ru: { tempText: "14°C до 24°C", condition: "Сезон гроз и ливней", advice: "Май и июнь — пик годовых осадков в Сербии. Вероятны внезапные сильные грозы во второй половине дня; захватите зонт.", color: "bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]", icon: "⛈️" },
              zh: { tempText: "14°C 至 24°C", condition: "午后特大对流雷雨预警", advice: "5月与6月是塞尔维亚雨水最充沛的历史高峰。极易遭遇短时特大雷雨暴风，出行必携折叠伞。", color: "bg-[#EFF6FF] border-[#DBEAFE] text-[#1D4ED8]", icon: "⛈️" }
            };
            climateObj = wetTr[language] || wetTr['en'];
          }
          // Scorching Summer months
          else if (month === 6 || month === 7) {
            const hotTr: Record<string, any> = {
              en: { tempText: "30°C to 38°C+", condition: "Extreme Summer Heat Advisory", advice: "Intense midday Balkan sun. Avoid peak open solar exposure between 11:00 - 15:30. Apply sunscreen and maintain high hydration.", color: "bg-[#FEF2F2] border-[#FEE2E2] text-[#991B1B]", icon: "🥵" },
              sr: { tempText: "30°C do 38°C+", condition: "Ekstremno visoke temperature", advice: "Jako sunčevo zračenje i temperature. Izbegavajte direktnu izloženost suncu između 11:00 i 15:30. Nosite kapu i pijte dosta vode.", color: "bg-[#FEF2F2] border-[#FEE2E2] text-[#991B1B]", icon: "🥵" },
              de: { tempText: "30°C bis 38°C+", condition: "Extreme Sommerhitze-Warnung", advice: "Sehr starke UV-Belastung. Vermeiden Sie pralle Sonne zwischen 11:00 - 15:30 Uhr. Verwenden Sie Sonnenschutz & trinken ausreichend Wasser.", color: "bg-[#FEF2F2] border-[#FEE2E2] text-[#991B1B]", icon: "🥵" },
              es: { tempText: "30°C a 38°C+", condition: "Alerta por Ola de Calor", advice: "Sol y radiación balcánica alta. Se desaconseja caminar directamente al descubierto de 11:00 a 15:30. Use SPF alto y beba agua.", color: "bg-[#FEF2F2] border-[#FEE2E2] text-[#991B1B]", icon: "🥵" },
              ru: { tempText: "30°C до 38°C+", condition: "Предупреждение об аномальной жаре", advice: "Высокая солнечная активность. Избегайте прямых лучей с 11:00 до 15:30. Обязательны солнцезащитный крем и частая вода.", color: "bg-[#FEF2F2] border-[#FEE2E2] text-[#991B1B]", icon: "🥵" },
              zh: { tempText: "30°C 至 38°C+", condition: "极端夏季暴汗日灼预警", advice: "巴尔干夏季紫外线照射猛烈。请尽量规避 11:00 至 15:30 强日光暴晒，出游请抹防晒霜并及时充足补水。", color: "bg-[#FEF2F2] border-[#FEE2E2] text-[#991B1B]", icon: "🥵" }
            };
            climateObj = hotTr[language] || hotTr['en'];
          }
          // Golden Autumn (Indian Summer / Miholjsko Leto)
          else if (month === 8 || month === 9) {
            const autumnTr: Record<string, any> = {
              en: { tempText: "16°C to 23°C", condition: "Pleasant Golden Autumn", advice: "Stunning mild conditions ('Miholjsko Leto'). Excellent sky visibility and crisp local breeze. Ideal for open hikes and fortress exploration.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🍂" },
              sr: { tempText: "16°C do 23°C", condition: "Predivno zlatno Miholjsko Leto", advice: "Izuzetno suvo i prijatno vreme sa blagim povetarcem. Savršeni panoramski vidikovci, idealno za tvrđave i izlete.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🍂" },
              de: { tempText: "16°C bis 23°C", condition: "Perfektes Miholjsko Leto", advice: "Wunderbarer, trockener Altweibersommer. Spektakuläre Fernsicht auf Aussichtspunkten. Erstklassige Bedingungen für Wanderungen.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🍂" },
              es: { tempText: "16°C a 23°C", condition: "Excelente 'Veranillo de San Miguel'", advice: "Brisa templada fantástica y cielos despejados. Época ideal para visitas de altura, fortalezas y caminatas largas sin agobio.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🍂" },
              ru: { tempText: "16°C до 23°C", condition: "Превосходная золотая осень", advice: "Шикарные сухие и ясные дни бабьего лета. Идеальная видимость на высотах. Рекомендуется для долгих походов и крепостей.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🍂" },
              zh: { tempText: "16°C 至 23°C", condition: "明亮宜人金秋（小阳春）", advice: "传统高能舒适期（Miholjsko Leto）。绝佳晴空能见度伴有清脆微风。极力推荐露天遗址观光与高峦徒步。", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🍂" }
            };
            climateObj = autumnTr[language] || autumnTr['en'];
          } else {
            // General Spring months
            const springTr: Record<string, any> = {
              en: { tempText: "11°C to 19°C", condition: "Vibrant Temperate Spring", advice: "Generally pleasing and dynamic weather. A light windproof outer jacket or hood is recommended.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🌱" },
              sr: { tempText: "11°C do 19°C", condition: "Umereno prolećno vreme", advice: "Uglavnom prijatno i promenljivo vreme. Preporučuje se lagana vetrovka za prohladno veče.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🌱" },
              de: { tempText: "11°C bis 19°C", condition: "Angenehmer Frühling", advice: "Sehr mildes, dynamisches Frühlingswetter. Eine leichte winddichte Jacke wird für die kühlen Abendstunden empfohlen.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🌱" },
              es: { tempText: "11°C a 19°C", condition: "Primavera Templada", advice: "Clima templado cambiante y agradable. Un cortavientos ligero es ideal para las caminatas vespertinas.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🌱" },
              ru: { tempText: "11°C до 19°C", condition: "Теплая весенняя погода", advice: "Обычно приятная весенняя атмосфера. Легкая плотная куртка будет кстати для вечерних прогулок.", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🌱" },
              zh: { tempText: "11°C 至 19°C", condition: "晴和温润初春", advice: "气候普遍多变温暖。随身常备薄款抗风防泼水风衣或连帽衫即是完美的户外穿搭方案。", color: "bg-[#F0FDF4] border-[#DCFCE7] text-[#166534]", icon: "🌱" }
            };
            climateObj = springTr[language] || springTr['en'];
          }
        }

        if (!climateObj) return null;

        const forecastNotice: Record<string, string> = {
          en: "Please check the latest local forecast prior to departure.",
          sr: "Molimo proverite najnoviju vremensku prognozu pre polaska.",
          de: "Bitte prüfen Sie vor der Abreise die aktuelle Wettervorhersage.",
          es: "Por favor, consulte el pronóstico meteorológico actualizado antes de salir.",
          ru: "Пожалуйста, проверьте актуальный прогноз погоды перед выездом.",
          zh: "出行前请关注最新天气预报。"
        };

        const activeNotice = forecastNotice[language] || forecastNotice['en'];

        return (
          <div className={`p-3.5 rounded-xl border flex flex-col gap-1.5 transition-all duration-300 ${climateObj.color}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm select-none leading-none">{climateObj.icon}</span>
                <span className="text-[12px] font-black uppercase tracking-widest">{climateObj.condition}</span>
              </div>
              <span className="font-mono text-[12px] font-bold opacity-95 bg-white bg-opacity-60 px-2 py-0.5 rounded-full">{climateObj.tempText}</span>
            </div>
            <p className="text-[13px] leading-relaxed font-sans font-medium tracking-wide opacity-95">
              {climateObj.advice}
              <span className="font-bold block mt-1 opacity-95 text-[12px] italic border-t border-current/20 pt-1">
                ⚠️ {activeNotice}
              </span>
            </p>
          </div>
        );
      })()}

      {/* Arrange This / Request Arrangement Expanded Inputs (Sunlight High-Contrast +15% Typography) */}
      {isBookingFormVisible && (
        <div ref={bookingFormRef} className="space-y-4 p-4 bg-[#FAF9F5] rounded-2xl border-2 border-[#3E5037]/25 shadow-sm text-left">
          {/* Header Banner */}
          <div className="flex items-start justify-between gap-2 border-b border-brand-charcoal/15 pb-2.5">
            <div>
              <span className="text-xs uppercase tracking-widest font-black text-[#800020] block">
                {recInquiries.length > 0
                  ? (language === 'sr' ? 'NOVI TERMIN — ZAHTEV ZA LOKALNOG PARTNERA' : 'NEW DATE — PARTNER REQUIREMENT BRIEF')
                  : (language === 'sr' ? 'ZAHTEV ZA LOKALNOG PARTNERA' : 'PARTNER REQUIREMENT BRIEF')}
              </span>
              <span className="text-xs text-brand-charcoal/80 font-semibold">
                {language === 'sr' ? 'Unesite detalje kako bi partner razumeo vaš zahtev' : 'Complete details so your Partner understands the requirement'}
              </span>
            </div>
            {recInquiries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setIsBookingNewDate(false);
                  setIsExpanded(false);
                }}
                className="shrink-0 min-h-[36px] px-2.5 py-1 rounded-lg border border-brand-charcoal/20 text-[11px] font-bold text-brand-charcoal/70 hover:text-brand-charcoal cursor-pointer"
              >
                {language === 'sr' ? 'Zatvori' : 'Close'}
              </button>
            )}
          </div>

          {/* 1. Auto-Pulled ORB Parameters (Time Available & Budget Available) */}
          <div className="p-3 bg-[#E8EFE9] rounded-xl border border-[#3E5037]/30 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider font-black text-[#1E2E20]">
                {language === 'sr' ? 'AUTOMATSKI PREUZETO SA ORB-A' : 'PULLED FROM YOUR MOOD ORB'}
              </span>
              <span className="text-[10px] font-mono font-bold text-[#3E5037] bg-white/80 px-2 py-0.5 rounded-md border border-[#3E5037]/20">
                ORB SYNC
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white px-3 py-2 rounded-xl border border-[#3E5037]/20 flex items-center gap-2">
                <Clock size={15} className="text-[#3E5037] shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-[#5C5A4D] block leading-tight">
                    {language === 'sr' ? 'Raspoloživo vreme' : 'Time Available'}
                  </span>
                  <span className="text-[13px] font-black text-[#1E2E20] truncate block">
                    {orbTimeLabel}
                  </span>
                </div>
              </div>
              <div className="bg-white px-3 py-2 rounded-xl border border-[#3E5037]/20 flex items-center gap-2">
                <Euro size={15} className="text-[#3E5037] shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-[#5C5A4D] block leading-tight">
                    {language === 'sr' ? 'Raspoloživi budžet' : 'Budget Available'}
                  </span>
                  <span className="text-[13px] font-black text-[#1E2E20] truncate block">
                    {orbBudgetLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Preferred Name & Optional Direct Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
                {language === 'sr' ? 'Željeno ime (Preferred Name)' : language === 'zh' ? '首选称呼' : 'Preferred Name'}
              </label>
              <input
                type="text"
                maxLength={60}
                value={visitorNameInput}
                onChange={(e) => setVisitorNameInput(e.target.value)}
                placeholder={language === 'sr' ? 'npr. Marko / Alex' : 'e.g. Alex Vance'}
                className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-semibold bg-white border-2 border-brand-charcoal/20 rounded-xl focus:outline-none focus:border-[#3E5037] font-sans text-brand-charcoal placeholder:text-brand-charcoal/40 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
                {language === 'sr' ? 'Kontakt (Email ili telefon)' : language === 'zh' ? '联系电邮/电话' : 'Contact (Email or Phone)'}
              </label>
              <input
                type="text"
                maxLength={80}
                value={contactInfoInput}
                onChange={(e) => setContactInfoInput(e.target.value)}
                placeholder="email@example.com / +381..."
                className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-semibold bg-white border-2 border-brand-charcoal/20 rounded-xl focus:outline-none focus:border-[#3E5037] font-sans text-brand-charcoal placeholder:text-brand-charcoal/40 transition-all"
              />
            </div>
          </div>

          {/* 3. Tour / Guide Service Language (independent of app UI language & written translation) */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
              {language === 'sr'
                ? 'Jezik vođenja / usluge (Tour Service Language)'
                : 'Tour / Guide Service Language'}
            </label>
            <p className="text-[11px] font-medium text-[#5C5A4D] leading-snug">
              {language === 'sr'
                ? 'Izaberite jezik na kome želite da partner vodi iskustvo (nezavisno od jezika aplikacije).'
                : 'Choose the spoken language for your guide or host (independent of your app interface language).'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGE_REQ_OPTIONS.map((langOpt) => {
                const selected = languageReq === langOpt;
                return (
                  <button
                    key={langOpt}
                    type="button"
                    onClick={() => {
                      triggerHaptic(5);
                      setLanguageReq(langOpt);
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-[13px] font-bold border-2 transition-all cursor-pointer active:scale-95 ${
                      selected
                        ? 'bg-[#3E5037] text-white border-[#3E5037] shadow-xs font-black'
                        : 'bg-white text-brand-charcoal border-brand-charcoal/15 hover:border-[#3E5037]/50'
                    }`}
                  >
                    {langOpt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Date and Time to Start */}
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
              {language === 'sr' ? 'Datum i vreme početka (Time & Date to Start)' : 'Time & Date to Start'}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <span className="text-[11px] font-bold text-[#5C5A4D] block mb-1">
                  {language === 'sr' ? 'Datum polaska' : 'Start Date'}
                </span>
                <input
                  type="date"
                  value={startDateInput}
                  onChange={(e) => {
                    setStartDateInput(e.target.value);
                    if (e.target.value) {
                      onUpdateDate(item.id, e.target.value);
                    }
                  }}
                  className="w-full min-h-[46px] px-3 py-2 text-sm font-bold bg-white border-2 border-brand-charcoal/20 rounded-xl focus:outline-none focus:border-[#3E5037] font-mono text-brand-charcoal"
                />
              </div>
              <div>
                <span className="text-[11px] font-bold text-[#5C5A4D] block mb-1">
                  {language === 'sr' ? 'Vreme početka' : 'Start Time'}
                </span>
                <input
                  type="time"
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full min-h-[46px] px-3 py-2 text-sm font-bold bg-white border-2 border-brand-charcoal/20 rounded-xl focus:outline-none focus:border-[#3E5037] font-mono text-brand-charcoal"
                />
              </div>
            </div>
            {/* Quick Time Slots */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {QUICK_TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setPreferredTime(slot);
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                    preferredTime === slot
                      ? 'bg-[#3E5037] text-white border-[#3E5037]'
                      : 'bg-white text-brand-charcoal/80 border-brand-charcoal/20 hover:bg-brand-charcoal/5'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Date Flexibility Toggle */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
              {language === 'sr' ? 'Fleksibilnost termina (Date Flexibility)' : 'Date & Time Flexibility'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setDateFlexibility('exact');
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-[13px] font-bold border-2 transition-all cursor-pointer text-center ${
                  dateFlexibility === 'exact'
                    ? 'bg-[#3E5037] text-white border-[#3E5037] shadow-xs font-black'
                    : 'bg-white text-brand-charcoal border-brand-charcoal/15'
                }`}
              >
                {language === 'sr' ? 'Samo tačan termin' : 'Exact Date/Time Only'}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setDateFlexibility('flexible');
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-[13px] font-bold border-2 transition-all cursor-pointer text-center ${
                  dateFlexibility === 'flexible'
                    ? 'bg-[#3E5037] text-white border-[#3E5037] shadow-xs font-black'
                    : 'bg-white text-brand-charcoal border-brand-charcoal/15'
                }`}
              >
                {language === 'sr' ? 'Fleksibilno (±1–2 dana)' : 'Flexible (±1–2 Days)'}
              </button>
            </div>
          </div>

          {/* 6. Number of People */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
              {language === 'sr' ? 'Broj osoba (Number of People)' : 'Number of People'}
            </label>
            <div className="grid grid-cols-6 gap-1.5">
              {PARTY_SIZE_OPTIONS.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setPartySize(sz);
                  }}
                  className={`min-h-[44px] rounded-xl text-[13px] font-mono font-black border-2 transition-all cursor-pointer flex items-center justify-center ${
                    partySize === sz
                      ? 'bg-[#3E5037] text-white border-[#3E5037] shadow-xs'
                      : 'bg-white text-brand-charcoal border-brand-charcoal/15 hover:border-[#3E5037]/50'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* 7. Transport / Mobility Toggle */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
              {language === 'sr' ? 'Prevoz i mobilnost (Transport / Mobility)' : 'Transport / Mobility'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setTransportMode('partner_pickup');
                }}
                className={`min-h-[46px] px-3 py-2 rounded-xl text-[13px] font-bold border-2 transition-all cursor-pointer text-center leading-tight ${
                  transportMode === 'partner_pickup'
                    ? 'bg-[#3E5037] text-white border-[#3E5037] shadow-xs font-black'
                    : 'bg-white text-brand-charcoal border-brand-charcoal/15'
                }`}
              >
                {language === 'sr' ? 'Potreban prevoz partnera' : 'Need Partner Transport'}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(5);
                  setTransportMode('own_car');
                }}
                className={`min-h-[46px] px-3 py-2 rounded-xl text-[13px] font-bold border-2 transition-all cursor-pointer text-center leading-tight ${
                  transportMode === 'own_car'
                    ? 'bg-[#3E5037] text-white border-[#3E5037] shadow-xs font-black'
                    : 'bg-white text-brand-charcoal border-brand-charcoal/15'
                }`}
              >
                {language === 'sr' ? 'Sopstveni prevoz (Na lokaciji)' : 'Own Car (Meet on Site)'}
              </button>
            </div>
          </div>

          {/* 8. Preferred Place for Pickup / Meeting Point */}
          <div className="space-y-1.5">
            <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
              {transportMode === 'partner_pickup'
                ? (language === 'sr' ? 'Željeno mesto preuzimanja (Preferred Pickup Place)' : 'Preferred Place for Pickup')
                : (language === 'sr' ? 'Mesto susreta (Meeting Point)' : 'Preferred Meeting Point')}
            </label>
            <input
              type="text"
              maxLength={100}
              value={pickupPlace}
              onChange={(e) => {
                setPickupPlace(e.target.value);
                if (e.target.value.trim()) {
                  setPickupNeedsConfirmation(false);
                }
              }}
              placeholder={
                transportMode === 'partner_pickup'
                  ? (language === 'sr' ? 'npr. Hotel Square Nine / Centar Beograda' : 'e.g. Hotel Lobby / City Center / Airport')
                  : (language === 'sr' ? 'npr. Glavni ulaz na lokaciju' : 'e.g. Main Entrance at Location')
              }
              className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-semibold bg-white border-2 border-brand-charcoal/20 rounded-xl focus:outline-none focus:border-[#3E5037] font-sans text-brand-charcoal placeholder:text-brand-charcoal/40 transition-all"
            />
            {pickupNeedsConfirmation && !pickupPlace.trim() && (
              <p className="text-[11.5px] font-sans text-[#5A584F] leading-snug">
                {t.journey_pickup_confirm_note ||
                  'Please enter or confirm your pickup location before sending.'}
              </p>
            )}
          </div>

          {/* 9. Free-Enter Text Box (256 characters max) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs uppercase tracking-wider text-[#2C2A24] font-extrabold block">
                {ARRANGE_TR[language]?.personal_notes || ARRANGE_TR['en'].personal_notes}
              </label>
              <span className={`text-xs font-mono font-black ${notes.length >= 240 ? 'text-[#800020]' : 'text-[#5C5A4D]'}`}>
                {notes.length} / 256
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={256}
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 256))}
              placeholder={language === 'sr' ? 'Dodatne napomene za partnera (maks. 256 karaktera)...' : 'Additional requirements, pace, or dietary notes (max 256 chars)...'}
              className="w-full p-3.5 text-sm font-semibold bg-white border-2 border-brand-charcoal/20 rounded-xl focus:outline-none focus:border-[#3E5037] font-sans text-brand-charcoal transition-all placeholder:text-brand-charcoal/40 leading-relaxed"
            />
          </div>

          {/* Submission Error Banner */}
          {submissionError && (
            <div className="p-3.5 bg-red-50 border-2 border-red-200 rounded-xl text-sm text-red-800 space-y-1">
              <p className="font-bold">
                {submissionError.startsWith('NO_DB_ID')
                  ? 'Online Concierge arrangements require a live database recommendation. Direct concierge contacts are available below.'
                  : submissionError}
              </p>
              <p className="text-xs text-red-600">
                You can contact our VIP Concierge team directly via WhatsApp or Instagram.
              </p>
            </div>
          )}

          {/* Privacy & Erasure Notice */}
          <p className="text-[11px] text-[#5C5A4D] font-sans font-medium leading-snug pt-1">
            {language === 'sr' 
              ? 'Podaci se koriste isključivo za obradu vašeg upita. Brisanje upita možete zatražiti u bilo kom trenutku na idemoconsierge@gmail.com.'
              : language === 'zh'
              ? '提交的信息仅用于处理您的管家咨询。您可以随时发送邮件至 idemoconsierge@gmail.com 申请删除咨询记录。'
              : 'Inquiry details are used solely to fulfill your concierge request. You may request deletion of your submitted inquiries at any time by emailing idemoconsierge@gmail.com.'}
          </p>

          {/* Inline Action Triggers */}
          <div className="grid grid-cols-2 gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(5);
                setIsExpanded(false);
                setSubmissionError(null);
              }}
              className="min-h-[48px] rounded-xl border-2 border-brand-charcoal/25 text-xs uppercase tracking-wider font-extrabold text-brand-charcoal hover:bg-brand-charcoal/5 cursor-pointer transition-all"
            >
              {(PLAN_CARD_TR[language] || PLAN_CARD_TR['en']).cancel}
            </button>
            <button
              type="button"
              onClick={handleRequestArrangement}
              className="min-h-[48px] rounded-xl bg-[#800020] hover:bg-[#660019] text-white border border-[#660019]/40 text-xs uppercase tracking-widest font-black cursor-pointer shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]"
            >
              <span>{ARRANGE_TR[language]?.request_arrangement || ARRANGE_TR['en'].request_arrangement}</span>
            </button>
          </div>
        </div>
      )}

      {/* Live server submission indicator while awaiting authoritative backend confirmation */}
      {submitting && (
        <div
          data-testid="plan-card-submitting-indicator"
          className="py-7 flex flex-col items-center justify-center text-center space-y-3 bg-[#FAF9F5] rounded-xl border border-[#D8D3C7] p-4"
        >
          <div className="relative w-10 h-10 flex items-center justify-center">
            <motion.div 
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }}
              className="absolute inset-0 border-3 border-[#800020]/15 border-t-[#800020] rounded-full"
            />
          </div>

          <div className="space-y-1 w-full">
            <h5 className="font-serif text-[15px] font-bold text-[#1D1F19]">
              {language === 'sr'
                ? 'Slanje upita IDEMO konsijeržu…'
                : language === 'hu'
                  ? 'Érdeklődés küldése az IDEMO Concierge részére…'
                  : language === 'de'
                    ? 'Anfrage wird an den IDEMO Concierge gesendet…'
                    : language === 'es'
                      ? 'Enviando consulta a IDEMO Concierge…'
                      : language === 'ru'
                        ? 'Отправка запроса в IDEMO Консьерж…'
                        : language === 'zh'
                          ? '正在向 IDEMO 礼宾部提交咨询…'
                          : 'Submitting enquiry to IDEMO Concierge…'}
            </h5>
            <p className="text-[12px] font-sans text-[#5C5E54]">
              {language === 'sr'
                ? 'Čekamo potvrdu servera i proveru raspoloživosti lokalnih partnera.'
                : language === 'hu'
                  ? 'Szerver-visszaigazolásra és helyi partner-elérhetőség ellenőrzésére várunk.'
                  : language === 'de'
                    ? 'Warten auf Serverbestätigung und Prüfung der lokalen Partnerverfügbarkeit.'
                    : language === 'es'
                      ? 'Esperando confirmación del servidor y disponibilidad de socios locales.'
                      : language === 'ru'
                        ? 'Ожидание подтверждения сервера и проверки доступности локальных партнёров.'
                        : language === 'zh'
                          ? '正在等待服务器确认并核实当地合作伙伴档期。'
                          : 'Awaiting authoritative server confirmation and local partner availability.'}
            </p>
          </div>
        </div>
      )}

      {/* Persisted inquiry confirmed record status tracker */}
      {inquiry && isInquiryPanelOpen && (
        <div ref={inquiryPanelRef} className="p-4 bg-[#F2F5F3] rounded-2xl border border-brand-sage/30 space-y-4">
          {/* Multi-date booking switcher + Book Another Date action */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-brand-sage/25">
            <div className="flex flex-wrap items-center gap-1.5">
              {recInquiries.map((recItem) => {
                const recKey = recItem.server_inquiry_id || recItem.local_queue_id;
                const isSelectedRec = recKey === inquiry.serverInquiryId;
                const recDateIso = normalizeInquiryDateIso(recItem);
                const recDateLabel = recDateIso
                  ? (formatPlannerDisplayDate(recDateIso, language) || recDateIso)
                  : (recItem.public_reference_code || 'Request');
                const isRecConfirmed = Boolean(recItem.confirmed_arrangement || (recItem as any).status === 'Arrangement Confirmed');
                const hasUnreadOffer = Boolean(
                  (recItem.cached_proposal &&
                    !recItem.confirmed_arrangement &&
                    !recItem.cached_proposal.visitor_read_at &&
                    recItem.cached_proposal.match_id &&
                    !isProposalSeen(recKey, `${recItem.cached_proposal.match_id}_${recItem.cached_proposal.response_id || 'active'}`)) ||
                  (isPartnerUnavailabilityOutcome({
                    localStatus: recItem.status,
                    serverStatus: recItem.server_status,
                    visitorStatusLabel: recItem.visitor_status_label,
                    routingReason: recItem.routing_reason,
                    candidatesCount: recItem.candidates_count,
                    availableServiceLanguages: recItem.available_service_languages,
                    hasActiveProposal: Boolean(recItem.cached_proposal),
                    isConfirmed: isRecConfirmed,
                  }) && !isProposalSeen(recKey, UNAVAILABLE_SEEN_SIGNATURE))
                );
                return (
                  <button
                    key={recKey}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      selectInquiryRecord(recItem);
                      setIsBookingNewDate(false);
                      setIsExpanded(false);
                      setIsInquiryPanelOpen(true);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-full text-[11px] font-sans font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      isSelectedRec
                        ? 'bg-[#23251E] text-white border-[#23251E]'
                        : 'bg-white text-[#1D1F19] border-[#D8D3C7] hover:border-[#800020]'
                    }`}
                  >
                    {hasUnreadOffer && (
                      <span className="w-2 h-2 rounded-full bg-[#800020] animate-pulse shrink-0" />
                    )}
                    <span>{recDateLabel}</span>
                    {isRecConfirmed && <span aria-hidden="true">✓</span>}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              data-testid={`plan-card-book-another-date-${item.id}`}
              onClick={() => handleStartNewDateBooking()}
              className="min-h-[36px] px-3 py-1 rounded-full border border-[#800020] text-[#800020] bg-white hover:bg-[#800020]/[0.06] text-[11.5px] font-sans font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              + {language === 'sr' ? 'Rezerviši drugi datum' : 'Book another date'}
            </button>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-widest font-black text-brand-charcoal/60">
                {language === 'sr' ? 'STATUS UPITA' : language === 'zh' ? '服务进度状态' : 'ARRANGEMENT STATUS'}
              </span>
              <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full border ${
                confirmedArrangement || inquiry.status === 'Arrangement Confirmed'
                  ? 'bg-emerald-700 text-white border-emerald-600 shadow-2xs'
                  : isCurrentUnavailable
                    ? 'bg-[#F4F1EA] border-[#D7D0C2] text-[#4B463B]'
                    : isCurrentAltLangChoice
                      ? 'bg-amber-50 border-amber-500/40 text-amber-950'
                      : 'bg-[#E8EFE9] border-brand-sage/40 text-[#3E5037]'
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  confirmedArrangement || inquiry.status === 'Arrangement Confirmed'
                    ? 'bg-white'
                    : isCurrentUnavailable
                      ? 'bg-[#8E8677]'
                      : isCurrentAltLangChoice
                        ? 'bg-amber-600'
                        : 'bg-accent-teal animate-pulse'
                }`} />
                <span className="text-[11px] font-black uppercase tracking-wider">
                  {confirmedArrangement || inquiry.status === 'Arrangement Confirmed'
                    ? (language === 'sr' ? 'PRIHVAĆENO — POTVRĐENO SA PARTNEROM' : 'ACCEPTED — CONFIRMED WITH PARTNER')
                    : isCurrentUnavailable
                      ? unavailabilityCopy.statusBadge
                      : isCurrentAltLangChoice
                        ? (language === 'sr' ? 'IZABERITE JEZIK VOĐENJA' : 'SELECT SERVICE LANGUAGE')
                        : (inquiry.visitorStatusLabel || inquiry.status || (ARRANGE_TR[language]?.assistance_requested || ARRANGE_TR['en'].assistance_requested))}
                </span>
              </div>
            </div>
            
            {/* Steps Timeline visual feedback (hidden when personal assistance is unavailable) */}
            {!isCurrentUnavailable && (
              <div className="flex items-center justify-between px-1.5 pt-1">
                <div className="flex flex-col items-center gap-1">
                  <div className="w-6 h-6 rounded-full bg-[#3E5037] text-white flex items-center justify-center text-[11px] font-black">✓</div>
                  <span className="text-[9px] font-black text-brand-charcoal uppercase leading-none">Requested</span>
                </div>
                <div className="h-0.5 flex-1 bg-brand-charcoal/10 mx-1 -translate-y-2" />
                <div className="flex flex-col items-center gap-1">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border ${activeProposal || confirmedArrangement || inquiry.status === 'Arrangement Confirmed' ? 'bg-[#3E5037] text-white border-[#3E5037]' : 'bg-white text-brand-charcoal/40 border-brand-charcoal/15'}`}>
                    {activeProposal || confirmedArrangement || inquiry.status === 'Arrangement Confirmed' ? '✓' : '2'}
                  </div>
                  <span className="text-[9px] font-bold text-brand-charcoal/50 uppercase leading-none">Review</span>
                </div>
                <div className="h-0.5 flex-1 bg-brand-charcoal/10 mx-1 -translate-y-2" />
                <div className="flex flex-col items-center gap-1">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border ${confirmedArrangement || inquiry.status === 'Arrangement Confirmed' ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-brand-charcoal/40 border-brand-charcoal/15'}`}>
                    {confirmedArrangement || inquiry.status === 'Arrangement Confirmed' ? '✓' : '3'}
                  </div>
                  <span className={`text-[9px] font-bold uppercase leading-none ${confirmedArrangement || inquiry.status === 'Arrangement Confirmed' ? 'text-emerald-800 font-black' : 'text-brand-charcoal/50'}`}>
                    {confirmedArrangement || inquiry.status === 'Arrangement Confirmed' ? (language === 'sr' ? 'Prihvaćeno' : 'Accepted') : 'Confirm'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Reference Badge details */}
          <div className="p-3.5 bg-white rounded-xl border border-brand-sage/25 text-center font-mono space-y-1.5 shadow-sm select-all">
            <span className="text-[10px] uppercase tracking-[0.2em] font-mono text-[#5C5A4D] font-bold block">
              {ARRANGE_TR[language]?.inquiry_reference || ARRANGE_TR['en'].inquiry_reference}
            </span>
            <div className="text-sm font-black text-[#3E5037] tracking-tighter">
              {inquiry.referenceCode}
            </div>
            {inquiry.preferredTime && (
              <div className="text-xs text-brand-charcoal/85 font-sans mt-1">
                <span className="font-bold">{ARRANGE_TR[language]?.preferred_time || ARRANGE_TR['en'].preferred_time}:</span> {inquiry.preferredTime}
              </div>
            )}
            {inquiry.notes && (
              <div className="text-xs text-brand-charcoal/85 font-sans italic max-w-full break-words px-2">
                "{inquiry.notes}"
              </div>
            )}
          </div>

          {/* Live Status Refresh Trigger & Proposal Box */}
          {Boolean(
            (inquiry.serverInquiryId && getVisitorCredential(inquiry.serverInquiryId)) ||
            (activeProposal && activeProposal.proposal_found) ||
            confirmedArrangement ||
            isCurrentUnavailable ||
            isCurrentAltLangChoice
          ) && (
            <div className="space-y-2.5 pt-1 border-t border-brand-sage/20">
              {!isCurrentUnavailable && (
                <button
                  type="button"
                  onClick={handleCheckStatus}
                  disabled={checkingStatus}
                  className="w-full min-h-[44px] bg-[#3E5037]/10 hover:bg-[#3E5037]/20 text-[#3E5037] text-xs uppercase tracking-wider font-extrabold rounded-xl border border-[#3E5037]/25 flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                >
                  {checkingStatus ? (
                    <span className="animate-spin text-sm">⚙</span>
                  ) : (
                    <span>{language === 'sr' ? 'PROVERI STATUS UPITA' : 'CHECK STATUS'}</span>
                  )}
                </button>
              )}

              {statusFeedback && !isCurrentUnavailable && (
                <p className="text-[11px] font-medium text-[#3E5037] text-center bg-white/80 p-2.5 rounded-lg border border-brand-sage/30">
                  {statusFeedback}
                </p>
              )}

              {(isCurrentAltLangChoice || isCurrentUnavailable) && (
                <div className="space-y-3">
                  {inquiry.routingReason === 'no_language_match' && Array.isArray(inquiry.availableServiceLanguages) && inquiry.availableServiceLanguages.length > 0 ? (
                    <div className="p-3 bg-amber-50/90 rounded-xl border border-amber-500/30 space-y-2.5 text-left">
                      <p className="text-[12px] font-bold text-amber-950 leading-relaxed font-sans">
                        {language === 'sr'
                          ? `Trenutno nema verifikovanog partnera za jezik ${inquiry.requestedLanguageName || languageReq} na ovoj ruti. Izaberite drugi verifikovani jezik vođenja ispod ili sačekajte pomoć IDEMO Concierge tima:`
                          : `No verified partner is currently available in ${inquiry.requestedLanguageName || languageReq} for this experience. You can explicitly choose an available verified service language below, or keep your Concierge assistance request:`}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {inquiry.availableServiceLanguages.map((altLang: { id: string; code: string; name: string }) => (
                          <button
                            key={altLang.id}
                            type="button"
                            disabled={actionInProgress}
                            onClick={() => handleSelectAlternativeServiceLanguage(altLang)}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold bg-[#3E5037] text-white border border-[#3E5037] hover:bg-[#2E3D29] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                          >
                            {language === 'sr' ? `Izaberi ${altLang.name}` : `Request in ${altLang.name}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div
                      data-testid="concierge-unavailability-card"
                      className="p-4 sm:p-5 bg-[#FAF8F4] rounded-2xl border border-[#DDD5C7] space-y-3 text-left shadow-2xs"
                    >
                      <h4 className="font-serif text-[17px] font-bold text-[#1D1F19] leading-snug">
                        {unavailabilityCopy.heading}
                      </h4>
                      <p className="font-sans text-[14px] text-[#2D3025] leading-relaxed">
                        {unavailabilityCopy.bodyPrimary}
                      </p>
                      <p className="font-sans text-[14px] text-[#45433A] leading-relaxed">
                        {unavailabilityCopy.bodySecondary}
                      </p>
                      <p className="font-serif text-[14.5px] font-semibold text-[#800020] pt-0.5 leading-snug">
                        {unavailabilityCopy.closingLine}
                      </p>

                      <div className="pt-1.5 flex flex-wrap items-center gap-2">
                        {onSelectRec && (
                          <button
                            type="button"
                            data-testid="concierge-unavailability-view-details"
                            onClick={() => {
                              triggerHaptic(8);
                              const originCtx =
                                buildJourneyOriginContextFromLeg(journeyLeg, language) || undefined;
                              onSelectRec(item.id, originCtx);
                            }}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#23251E] hover:bg-[#36392E] text-white font-sans text-[13px] font-semibold transition-colors cursor-pointer"
                          >
                            {unavailabilityCopy.viewDetailsLabel}
                          </button>
                        )}
                        <span className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-full bg-white border border-[#DDD5C7] text-[#3E5037] font-sans text-[12px] font-semibold">
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>{unavailabilityCopy.savedInPlannerLabel}</span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Direct Venue Contact & Practical Visit Info for independent visit organisation */}
                  {(item.practicalInfo?.contact_phone || item.practicalInfo?.contact_email || item.practicalInfo?.website || item.practicalInfo?.opening_hours) && (
                    <div className="p-3.5 bg-white rounded-xl border border-[#3E5037]/20 text-left space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 border-b border-[#3E5037]/10 pb-1.5">
                        <span className="text-[10px] font-mono font-black uppercase tracking-wider text-[#3E5037]">
                          {unavailabilityCopy.directInfoHeading}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-brand-charcoal/55 uppercase truncate">
                          {getLocalizedValue(item, 'title', language)}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-brand-charcoal/80 leading-relaxed font-sans">
                        {unavailabilityCopy.directInfoDescription}
                      </p>

                      {item.practicalInfo.opening_hours && (
                        <div className="text-[12px] font-mono text-brand-charcoal/80 bg-[#FAF9F5] p-2.5 rounded-lg border border-[#E5E3DB] flex items-center gap-1.5">
                          <Clock size={14} className="text-[#3E5037] shrink-0" />
                          <span>{item.practicalInfo.opening_hours}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {item.practicalInfo.contact_phone && (
                          <button
                            type="button"
                            onClick={() => {
                              routeOutboundAction({
                                url: `tel:${item.practicalInfo?.contact_phone}`,
                                type: 'EXTERNAL_INTENT',
                                fallbackData: { copyText: item.practicalInfo?.contact_phone }
                              });
                            }}
                            className="min-h-[44px] flex-1 px-3 py-2 bg-[#FAF9F5] hover:bg-[#E5E3DB] border border-[#3E5037]/25 text-[#1E2E20] rounded-xl flex items-center justify-center gap-1.5 font-mono text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <Phone size={13} className="text-[#3E5037]" />
                            <span>{item.practicalInfo.contact_phone}</span>
                          </button>
                        )}

                        {item.practicalInfo.contact_phone && sanitizePhoneForWhatsApp(item.practicalInfo.contact_phone).length >= 8 && (
                          <button
                            type="button"
                            onClick={() => {
                              const waUrl = `https://wa.me/${sanitizePhoneForWhatsApp(item.practicalInfo!.contact_phone!)}?text=${encodeURIComponent(
                                language === 'sr'
                                  ? `Zdravo, javljam se povodom posete ${getLocalizedValue(item, 'title', language)} preko IDEMO aplikacije.`
                                  : `Hello, reaching out regarding a visit to ${getLocalizedValue(item, 'title', language)} via IDEMO.`
                              )}`;
                              routeOutboundAction({
                                url: waUrl,
                                type: 'EXTERNAL_INTENT',
                                fallbackData: { copyText: item.practicalInfo?.contact_phone }
                              });
                            }}
                            className="min-h-[44px] px-3 py-2 bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#075E54] rounded-xl flex items-center justify-center gap-1.5 font-mono text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <span>💬 WhatsApp</span>
                          </button>
                        )}

                        {item.practicalInfo.contact_email && (
                          <button
                            type="button"
                            onClick={() => {
                              const mailUrl = `mailto:${item.practicalInfo?.contact_email}?subject=${encodeURIComponent(`Inquiry - ${getLocalizedValue(item, 'title', language)} (via IDEMO)`)}`;
                              routeOutboundAction({
                                url: mailUrl,
                                type: 'EXTERNAL_INTENT',
                                fallbackData: { copyText: item.practicalInfo?.contact_email }
                              });
                            }}
                            className="min-h-[44px] flex-1 px-3 py-2 bg-[#FAF9F5] hover:bg-[#E5E3DB] border border-[#3E5037]/25 text-[#1E2E20] rounded-xl flex items-center justify-center gap-1.5 font-mono text-[11px] font-bold transition-colors cursor-pointer truncate"
                          >
                            <Mail size={13} className="text-[#3E5037]" />
                            <span className="truncate">{item.practicalInfo.contact_email}</span>
                          </button>
                        )}

                        {item.practicalInfo.website && (
                          <button
                            type="button"
                            onClick={() => {
                              routeOutboundAction({
                                url: item.practicalInfo!.website!,
                                type: 'WEB',
                                title: getLocalizedValue(item, 'title', language),
                                fallbackData: { copyText: item.practicalInfo?.website }
                              });
                            }}
                            className="min-h-[44px] flex-1 px-3 py-2 bg-[#FAF9F5] hover:bg-[#E5E3DB] border border-[#3E5037]/25 text-[#1E2E20] rounded-xl flex items-center justify-center gap-1.5 font-mono text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <ExternalLink size={13} className="text-[#3E5037]" />
                            <span>{language === 'sr' ? 'Zvanični sajt' : 'Official Site'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Active Proposal Review Card (Visitor Must Accept or Reject Before Transaction Completes) */}
              {activeProposal && activeProposal.proposal_found && !confirmedArrangement && (
                <div
                  data-inquiry-id={inquiry?.serverInquiryId || resolveActiveStoredInquiry()?.server_inquiry_id || ''}
                  data-proposal-response-id={activeProposal.response_id || ''}
                  className="p-4 bg-white rounded-2xl border-2 border-[#3E5037]/40 space-y-3.5 shadow-sm text-left"
                >
                  {/* Proposal Status Header Banner */}
                  <div className="bg-[#1E2E20] text-white px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 shadow-2xs">
                    <div>
                      <span className="text-xs font-mono font-black uppercase tracking-wider block text-[#E8EFE9]">
                        {language === 'sr' ? 'PONUDA PARTNERA — ČEKA VAŠU ODLUKU' : 'PARTNER PROPOSAL — AWAITING YOUR DECISION'}
                      </span>
                      <span className="text-[11px] font-sans text-white/85 font-medium block mt-0.5">
                        {language === 'sr'
                          ? 'Pregledajte predstavljanje partnera i uslove ispod. Aranžman je zaključen tek kada kliknete Prihvati.'
                          : 'Review the partner’s introduction and terms below. The transaction is only finalized when you click Accept.'}
                      </span>
                    </div>
                    {isCurrentProposalUnread && (
                      <button
                        type="button"
                        data-testid="mark-proposal-read-btn"
                        onClick={() => {
                          triggerHaptic(5);
                          handleMarkProposalRead();
                        }}
                        className="shrink-0 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#C5A059] hover:bg-[#C5A059]/90 text-[#1E2E20] text-[10px] font-mono font-black uppercase tracking-wider cursor-pointer transition-all shadow-2xs"
                      >
                        {language === 'sr' ? 'Označi pročitano' : 'Mark Read'}
                      </button>
                    )}
                  </div>

                  {/* 1. PARTNER PASSPORT & PROFESSIONAL INTRODUCTION ("ALLOW ME TO INTRODUCE MYSELF") — Always Open by Default */}
                  <div className="rounded-xl border-2 border-[#C5A059]/50 bg-[#FAF9F5] p-3.5 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between border-b border-[#C5A059]/30 pb-2">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider font-black text-[#800020] block">
                          {language === 'sr' ? 'DOZVOLITE DA SE PREDSTAVIM' : 'ALLOW ME TO INTRODUCE MYSELF'}
                        </span>
                        <span className="text-xs font-serif font-bold italic text-[#3E5037]">
                          {language === 'sr' ? 'Zvanični IDEMO Pasoš Partnera' : 'Official IDEMO Partner Passport'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleIntro}
                        className="text-xs font-mono font-bold text-[#3E5037] px-2 py-1 rounded-lg bg-white border border-[#C5A059]/40 cursor-pointer"
                      >
                        {introOpen ? (language === 'sr' ? 'Sakrij ▲' : 'Hide ▲') : (language === 'sr' ? 'Prikaži ▼' : 'Show ▼')}
                      </button>
                    </div>

                    {introOpen && (
                      <div className="space-y-3">
                        {introLoading && !introData && !activeProposal.partner_intro ? (
                          <p className="text-xs font-mono text-[#5C5A4D] animate-pulse py-2">
                            {language === 'sr' ? 'Učitavanje profila domaćina...' : 'Loading host profile...'}
                          </p>
                        ) : (
                          <>
                            <div className="flex items-center gap-3">
                              <div className="w-14 h-14 rounded-full overflow-hidden flex-shrink-0 border-2 border-[#C5A059] bg-[#3E5037]/10 flex items-center justify-center shadow-sm">
                                {effectivePhotoUrl && !passportPhotoError ? (
                                  <img
                                    src={effectivePhotoUrl || undefined}
                                    alt={activeProposal.partner_name || introData?.partner_name || 'Partner Profile'}
                                    referrerPolicy="no-referrer"
                                    onError={() => {
                                      setPassportPhotoError(true);
                                    }}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-sm font-serif font-black text-[#3E5037] tracking-wider">
                                    {getPartnerMonogram(activeProposal.partner_name || introData?.partner_name)}
                                  </span>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-base font-serif font-black text-[#1E2E20] truncate">
                                    {activeProposal.partner_name || introData?.partner_name || 'Verified IDEMO Partner'}
                                  </h4>
                                  {(activeProposal.partner_code || introData?.partner_code) && (
                                    <span className="text-[11px] font-mono font-black text-[#6B5120] bg-white px-2 py-0.5 rounded-md border border-[#C5A059]/50 shrink-0">
                                      {activeProposal.partner_code || introData?.partner_code}
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs font-sans font-bold text-[#3E5037] flex items-center gap-1 mt-0.5">
                                  <span>✓</span>
                                  <span>{introData?.verification_status || (language === 'sr' ? 'Sertifikovani IDEMO domaćin' : 'IDEMO Verified Host')}</span>
                                  {(activeProposal.partner_category || introData?.category) && (
                                    <span className="text-[#5C5A4D]">· {activeProposal.partner_category || introData?.category}</span>
                                  )}
                                </span>
                                {((activeProposal.partner_languages && activeProposal.partner_languages.length > 0) || (introData?.languages && introData.languages.length > 0)) && (
                                  <span className="text-[11px] font-mono font-bold text-[#5C5A4D] block mt-0.5">
                                    {language === 'sr' ? 'Jezici:' : 'Languages:'}{' '}
                                    {(activeProposal.partner_languages || introData?.languages || []).join(', ')}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Full Untruncated Professional Introduction (AUD-038: approved current identity-matched intro only) */}
                            {(() => {
                              const introDisplay = resolveVisitorPartnerIntroductionDisplay({
                                activeProposal,
                                introData,
                                language,
                              });
                              return (
                                <div className="bg-white p-3.5 rounded-xl border border-[#C5A059]/40 shadow-2xs space-y-1">
                                  <span className="text-[10px] font-mono uppercase tracking-wider font-extrabold text-[#5C5A4D] block">
                                    {language === 'sr' ? 'PROFESIONALNO PREDSTAVLJANJE PARTNERA:' : 'PARTNER PROFESSIONAL INTRODUCTION:'}
                                  </span>
                                  {introDisplay.hasApprovedIntro ? (
                                    <p className="text-[13.5px] text-[#1E2E20] leading-relaxed font-sans font-semibold italic">
                                      "{introDisplay.text}"
                                    </p>
                                  ) : (
                                    <p
                                      data-testid="visitor-passport-intro-unavailable"
                                      className="text-[13.5px] text-[#5C5A4D] leading-relaxed font-sans font-medium"
                                    >
                                      {introDisplay.text}
                                    </p>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Verified Medical Practice Credentials Summary (fail-safe: only when explicitly verified) */}
                            {introData?.medical_verification_status === 'verified' &&
                              introData.medical_credentials?.enabled && (
                                <div
                                  data-testid="visitor-passport-verified-medical"
                                  className="bg-white p-3.5 rounded-xl border border-[#800020]/25 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-mono uppercase tracking-wider font-extrabold text-[#800020]">
                                      {language === 'sr'
                                        ? 'VERIFIKOVANA MEDICINSKA PRAKSA'
                                        : 'VERIFIED IDEMO MEDICAL PRACTICE'}
                                    </span>
                                    {introData.medical_credentials.typicalStayDays && (
                                      <span className="text-[10px] font-mono font-semibold text-[#5C5A4D]">
                                        {introData.medical_credentials.typicalStayDays}
                                      </span>
                                    )}
                                  </div>
                                  {introData.medical_credentials.leadSpecialistName && (
                                    <p className="text-xs font-sans font-semibold text-[#1E2E20]">
                                      {language === 'sr' ? 'Glavni specijalista:' : 'Lead Specialist:'}{' '}
                                      {introData.medical_credentials.leadSpecialistName}
                                    </p>
                                  )}
                                  {introData.medical_credentials.specialties?.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                      {introData.medical_credentials.specialties.map((spec) => (
                                        <span
                                          key={spec}
                                          className="text-[10px] font-sans font-semibold text-[#800020] bg-[#FAF9F5] border border-[#800020]/20 px-2 py-0.5 rounded-md"
                                        >
                                          {getMedicalSubcategoryLabel(spec, language)}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                  {introData.medical_credentials.accreditations?.length > 0 && (
                                    <p className="text-[11px] font-sans text-[#5C5A4D]">
                                      {introData.medical_credentials.accreditations.join(' · ')}
                                    </p>
                                  )}
                                  {(introData.medical_credentials.internationalCoordinator ||
                                    introData.medical_credentials.remotePreConsult ||
                                    introData.medical_credentials.airportTransferSupport ||
                                    introData.medical_credentials.recoveryStayCoordination) && (
                                    <p className="text-[11px] font-sans text-[#3E5037] font-medium">
                                      {[
                                        introData.medical_credentials.internationalCoordinator
                                          ? language === 'sr'
                                            ? 'Koordinator za goste iz inostranstva'
                                            : 'International patient coordinator'
                                          : null,
                                        introData.medical_credentials.remotePreConsult
                                          ? language === 'sr'
                                            ? 'Onlajn pre-konsultacije'
                                            : 'Remote pre-consult'
                                          : null,
                                        introData.medical_credentials.airportTransferSupport
                                          ? language === 'sr'
                                            ? 'Aerodromski transfer'
                                            : 'Airport transfer support'
                                          : null,
                                        introData.medical_credentials.recoveryStayCoordination
                                          ? language === 'sr'
                                            ? 'Koordinacija oporavka'
                                            : 'Recovery stay coordination'
                                          : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>
                                  )}
                                </div>
                              )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 2. PARTNER'S PROPOSED TERMS / MESSAGE */}
                  {activeProposal.message && (
                    <div className="p-3.5 bg-[#E8EFE9]/70 rounded-xl border border-[#3E5037]/25 space-y-1">
                      <span className="text-[10px] font-mono uppercase tracking-wider font-black text-[#3E5037] block">
                        {language === 'sr' ? 'ODGOVOR I PREDLOŽENI USLOVI PARTNERA:' : 'PARTNER RESPONSE & PROPOSED TERMS:'}
                      </span>
                      <p className="text-sm text-brand-charcoal leading-relaxed font-sans font-bold">
                        "{ensureEnglishSync(activeProposal.message)}"
                      </p>
                      {(activeProposal.proposed_start_at || activeProposal.proposed_end_at) && (
                        <div className="text-xs text-[#1E2E20] font-mono font-bold pt-1">
                          <span>{language === 'sr' ? 'Predloženi termin:' : 'Proposed Time:'}</span>{' '}
                          {formatDestinationScheduleWindow(
                            activeProposal.proposed_start_at,
                            activeProposal.proposed_end_at,
                            activeCountryForCopy,
                            language
                          )}
                        </div>
                      )}
                      {(() => {
                        const expiryInfo = evaluateProposalExpiry((activeProposal as any)?.expires_at);
                        if (!expiryInfo.hasExpiry) return null;
                        return expiryInfo.isLocallyExpired ? (
                          <div className="text-[11px] font-sans font-semibold text-[#800020] bg-[#800020]/10 border border-[#800020]/25 rounded-lg px-2.5 py-1.5 mt-1.5">
                            {language === 'sr'
                              ? 'Rok važenja ove ponude je možda istekao. Proverite status na serveru pre potvrde.'
                              : 'This proposal window may have expired. Check live server status before confirming.'}
                          </div>
                        ) : (
                          <div className="text-[11px] font-mono text-[#5C5A4D] pt-0.5">
                            <span>{language === 'sr' ? 'Važi do:' : 'Valid until:'}</span>{' '}
                            {formatDestinationTimestamp((activeProposal as any)?.expires_at, activeCountryForCopy, language)}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Counter date & note inputs ONLY when partner proposed alternative date */}
                  {activeProposal.response_type === 'propose_alternative' && (
                    <div className="space-y-2 bg-brand-cream/40 p-3 rounded-xl border border-brand-charcoal/15">
                      <div>
                        <label className="block text-[11px] font-bold text-brand-charcoal uppercase mb-1">
                          {language === 'sr' ? 'Datum za kontra-predlog (opciono):' : 'Counter Proposal Date (optional):'}
                        </label>
                        <input
                          type="date"
                          value={counterDateInput}
                          onChange={(e) => setCounterDateInput(e.target.value)}
                          className="w-full min-h-[44px] text-xs font-bold px-3 py-2 rounded-xl border border-brand-charcoal/20 bg-white focus:outline-none focus:border-[#3E5037]"
                        />
                      </div>

                      <input
                        type="text"
                        placeholder={language === 'sr' ? 'Napomena za partnera (opciono)...' : 'Note for partner (optional)...'}
                        value={proposalReason}
                        onChange={(e) => setProposalReason(e.target.value)}
                        className="w-full min-h-[44px] text-xs font-semibold px-3 py-2 rounded-xl border border-brand-charcoal/20 bg-white focus:outline-none focus:border-[#3E5037]"
                      />
                    </div>
                  )}

                  {/* 3. VISITOR DECISION BUTTONS: ACCEPT (LOCKS TRANSACTION) OR REJECT (IMMEDIATELY NEXT IN QUEUE) */}
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleConfirmProposal}
                        disabled={actionInProgress}
                        className="min-h-[48px] px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5 active:scale-[0.98]"
                      >
                        <span>✓</span>
                        <span>{language === 'sr' ? 'PRIHVATI I POTVRDI PARTNERA' : 'ACCEPT & CONFIRM PARTNER'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDeclineProposal}
                        disabled={actionInProgress}
                        className="min-h-[48px] px-4 py-2.5 bg-[#800020] hover:bg-[#660019] text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5 active:scale-[0.98]"
                      >
                        <span>✕</span>
                        <span>{language === 'sr' ? 'ODBIJ PARTNERA (SLEDEĆI U REDU)' : 'REJECT PARTNER (NEXT IN QUEUE)'}</span>
                      </button>
                    </div>

                    <p className="text-[11px] font-sans font-medium text-[#5C5A4D] text-center leading-snug">
                      {language === 'sr'
                        ? 'Prihvatanjem zaključujete aranžman i otključavate direktan kontakt. Odbijanjem sistem odmah (bez čekanja 30 min) prosleđuje upit sledećem partneru u redu.'
                        : 'Clicking Accept finalizes the arrangement and unlocks direct contact. Clicking Reject immediately routes your inquiry to the next partner in queue (no 30-min wait).'}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {activeProposal.response_type === 'propose_alternative' && (
                        <button
                          type="button"
                          onClick={handleCounterProposal}
                          disabled={actionInProgress || !!activeProposal.has_countered}
                          className="min-h-[42px] flex-1 bg-[#C5A059]/20 hover:bg-[#C5A059]/30 text-[#6B5120] border border-[#C5A059]/40 text-[11px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer disabled:opacity-50"
                        >
                          {activeProposal.has_countered
                            ? (language === 'sr' ? 'KONTRA-TERMIN POSLAT' : 'COUNTER SENT')
                            : (language === 'sr' ? 'PREDLOŽI KONTRA-TERMIN' : 'PROPOSE COUNTER DATE')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleCancelInquiry}
                        disabled={actionInProgress}
                        className="min-h-[40px] w-full bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer disabled:opacity-50"
                      >
                        {language === 'sr' ? 'OTKAŽI CEO ZAHTEV' : 'CANCEL ENTIRE INQUIRY'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Confirmed Arrangement & Controlled Contact Handoff Card */}
              {confirmedArrangement && (
                <div className="p-3.5 bg-white rounded-xl border-2 border-[#3E5037]/40 space-y-3 shadow-sm text-left">
                  {/* PROPOSAL CONFIRMED BOLD BANNER */}
                  <div className="bg-emerald-700 text-white px-3.5 py-2.5 rounded-xl flex items-center justify-between shadow-xs">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={18} className="text-white shrink-0" />
                      <div>
                        <span className="text-[11.5px] font-mono font-black uppercase tracking-wider block">
                          {language === 'sr' ? 'PONUDA POTVRĐENA' : 'PROPOSAL CONFIRMED'}
                        </span>
                        <span className="text-[8.5px] font-sans text-emerald-100 font-medium block">
                          {language === 'sr' ? 'Aranžman zaključen sa partnerom' : 'Arrangement locked with partner'}
                        </span>
                      </div>
                    </div>
                    <span className="text-[7.5px] font-mono px-2 py-0.5 rounded bg-white/20 text-white uppercase font-bold tracking-widest">
                      {language === 'sr' ? 'Partner obavešten' : 'Partner Notified'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-b border-[#3E5037]/15 pb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                      <span className="text-[8.5px] uppercase tracking-widest font-black text-[#3E5037]">
                        {language === 'sr' ? 'ARANŽMAN POTVRĐEN' : 'ARRANGEMENT CONFIRMED'}
                      </span>
                    </div>
                    <span className="text-[8px] font-mono text-brand-charcoal/60">
                      {formatDestinationTimestamp(confirmedArrangement.confirmed_at, activeCountryForCopy, language, { dateOnly: true })}
                    </span>
                  </div>

                  {/* Partner Identity Passport (Full Untruncated Professional Introduction) */}
                  <div className="bg-[#FAF9F5] p-3.5 rounded-xl border border-[#C5A059]/40 space-y-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-full overflow-hidden flex-shrink-0 border-2 border-[#C5A059] bg-[#3E5037]/10 flex items-center justify-center shadow-sm">
                        {effectivePhotoUrl && !passportPhotoError ? (
                          <img
                            src={effectivePhotoUrl || undefined}
                            alt={confirmedArrangement.partner_name}
                            referrerPolicy="no-referrer"
                            onError={() => {
                              setPassportPhotoError(true);
                            }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-serif font-black text-[#3E5037] tracking-wider">
                            {getPartnerMonogram(confirmedArrangement.partner_name)}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-base font-serif font-black text-[#1E2E20] truncate">
                            {confirmedArrangement.partner_name}
                          </h4>
                          <span className="text-xs font-mono font-bold text-[#6B5120] bg-white px-2 py-0.5 rounded border border-[#C5A059]/40 ml-1 flex-shrink-0">
                            {confirmedArrangement.partner_code}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono uppercase tracking-wider font-extrabold text-[#800020] block mt-0.5">
                          {language === 'sr' ? 'DOZVOLITE DA SE PREDSTAVIM' : 'ALLOW ME TO INTRODUCE MYSELF'}
                        </span>
                      </div>
                    </div>
                    {(confirmedArrangement.introduction || introData?.introduction) && (
                      <p className="text-[13px] text-[#1E2E20] leading-relaxed italic font-sans font-semibold bg-white p-3 rounded-lg border border-[#E5E3DB]">
                        "{confirmedArrangement.introduction || introData?.introduction}"
                      </p>
                    )}
                  </div>

                  {/* Confirmed Terms */}
                  {confirmedArrangement.confirmed_terms && (
                    <div className="p-2.5 bg-brand-sage/5 rounded-lg border border-brand-sage/15 space-y-1">
                      <span className="text-[7.5px] uppercase tracking-wider font-bold text-brand-charcoal/60 block">
                        {language === 'sr' ? 'Potvrđeni detalji ponude:' : 'Confirmed Terms:'}
                      </span>
                      <p className="text-[9.5px] text-brand-charcoal leading-relaxed font-sans font-medium">
                        {ensureEnglishSync(confirmedArrangement.confirmed_terms)}
                      </p>
                      {(confirmedArrangement.proposed_start_at || confirmedArrangement.proposed_end_at) && (
                        <div className="text-[8.5px] text-brand-charcoal/80 font-mono pt-1">
                          <span className="font-bold">{language === 'sr' ? 'Vreme aranžmana:' : 'Arrangement Time:'}</span>{' '}
                          {formatDestinationScheduleWindow(
                            confirmedArrangement.proposed_start_at,
                            confirmedArrangement.proposed_end_at,
                            activeCountryForCopy,
                            language
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Green Accepted Action Button State (Replaces Accept & Confirm Partner button once confirmed) */}
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled
                      data-testid="visitor-proposal-accepted-btn"
                      className="w-full min-h-[48px] px-4 py-3 bg-emerald-600 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-default border-2 border-emerald-500"
                    >
                      <CheckCircle2 size={16} className="text-white shrink-0" />
                      <span>
                        {language === 'sr'
                          ? '✓ PRIHVAĆENO — POTVRDA POSLATA PARTNERU'
                          : '✓ ACCEPTED — CONFIRMATION SENT TO PARTNER'}
                      </span>
                    </button>
                  </div>

                  {/* Direct Contact Action Channels */}
                  <div className="space-y-2 pt-1 border-t border-[#3E5037]/10">
                    <span className="text-[8px] uppercase tracking-wider font-bold text-[#3E5037] block">
                      {language === 'sr' ? 'Direktan kontakt sa partnerom:' : 'Direct Partner Contact:'}
                    </span>

                    {confirmedArrangement.contact_phone || confirmedArrangement.contact_email ? (
                      <div className="flex flex-col gap-2">
                        {/* WhatsApp Primary Direct Action */}
                        {confirmedArrangement.contact_phone && sanitizePhoneForWhatsApp(confirmedArrangement.contact_phone).length >= 8 && (
                          <button
                            type="button"
                            onClick={() => {
                              const waUrl = `https://wa.me/${sanitizePhoneForWhatsApp(confirmedArrangement.contact_phone!)}?text=${encodeURIComponent(
                                language === 'sr'
                                  ? `Zdravo ${confirmedArrangement.partner_name}, javljam se povodom potvrđenog IDEMO aranžmana (${inquiry?.referenceCode || `IDEMO-REC${item.id}`}).`
                                  : `Hello ${confirmedArrangement.partner_name}, reaching out regarding our confirmed IDEMO arrangement (${inquiry?.referenceCode || `IDEMO-REC${item.id}`}).`
                              )}`;
                              routeOutboundAction({
                                url: waUrl,
                                type: 'EXTERNAL_INTENT',
                                fallbackData: { copyText: confirmedArrangement.contact_phone }
                              });
                            }}
                            className="min-h-[44px] w-full px-3 py-2 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/40 text-[#075E54] rounded-xl flex items-center justify-between font-sans text-[10px] font-bold transition-all cursor-pointer shadow-xs"
                          >
                            <span className="flex items-center gap-2">
                              <span className="text-sm">💬</span>
                              <span>{language === 'sr' ? 'Pošalji WhatsApp poruku' : 'Send WhatsApp Message'}</span>
                            </span>
                            <span className="text-[9px] font-mono opacity-80">{confirmedArrangement.contact_phone}</span>
                          </button>
                        )}

                        <div className="flex flex-wrap gap-2">
                          {/* Direct Phone Call */}
                          {confirmedArrangement.contact_phone && (
                            <button
                              type="button"
                              onClick={() => {
                                routeOutboundAction({
                                  url: `tel:${confirmedArrangement.contact_phone}`,
                                  type: 'EXTERNAL_INTENT',
                                  fallbackData: { copyText: confirmedArrangement.contact_phone }
                                });
                              }}
                              className="min-h-[44px] flex-1 px-3 py-2 bg-[#FAF9F5] hover:bg-[#E5E3DB] border border-[#3E5037]/20 text-[#1E2E20] rounded-xl flex items-center justify-center gap-1.5 font-mono text-[9.5px] font-bold transition-colors cursor-pointer"
                            >
                              <span>📞</span>
                              <span>{confirmedArrangement.contact_phone}</span>
                            </button>
                          )}

                          {/* Direct Email */}
                          {confirmedArrangement.contact_email && (
                            <button
                              type="button"
                              onClick={() => {
                                const mailUrl = `mailto:${confirmedArrangement.contact_email}?subject=${encodeURIComponent(`IDEMO Arrangement - ${inquiry?.referenceCode || getLocalizedValue(item, 'title', language)}`)}`;
                                routeOutboundAction({
                                  url: mailUrl,
                                  type: 'EXTERNAL_INTENT',
                                  fallbackData: { copyText: confirmedArrangement.contact_email }
                                });
                              }}
                              className="min-h-[44px] flex-1 px-3 py-2 bg-[#FAF9F5] hover:bg-[#E5E3DB] border border-[#3E5037]/20 text-[#1E2E20] rounded-xl flex items-center justify-center gap-1.5 font-mono text-[9.5px] font-bold transition-colors cursor-pointer truncate"
                            >
                              <span>✉️</span>
                              <span className="truncate">{confirmedArrangement.contact_email}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-[#FAF9F5] rounded-lg border border-[#E5E3DB] text-[8.5px] font-mono text-[#555348]">
                        {language === 'sr' ? 'Direktan kontakt kanal nije objavljen. Vaš ID upita: ' : 'Direct contact channel not published. Inquiry reference: '}
                        <span className="font-bold text-[#1E2E20]">{inquiry?.referenceCode || item.id}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Remove from this device option */}
          <div className="pt-2 text-center border-t border-brand-sage/10">
            <button
              type="button"
              onClick={handleRemoveFromDevice}
              className="text-[8px] uppercase tracking-wider text-brand-charcoal/40 hover:text-red-600 underline cursor-pointer transition-colors"
            >
              {language === 'sr' ? 'Ukloni upit sa ovog uređaja' : 'Remove request from this device'}
            </button>
          </div>
        </div>
      )}


      {/* Archived recommendation notice (guide entry action now lives in the compact card button row above) */}
      {item.isAvailable === false && (
        <div className="pt-0.5">
          <div className="p-3 bg-[#FEF3C7]/40 border border-[#F59E0B]/30 rounded-xl text-center text-[11px] font-bold text-[#B45309]">
            {language === 'sr' ? 'Arhivirana lokacija — slanje upita onemogućeno.' : 'Archived recommendation — assistance request is disabled.'}
          </div>
        </div>
      )}
    </motion.div>

    <AnimatePresence>
      {showCalendar && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          data-testid={`plan-date-modal-${item.id}`}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[250] flex items-center justify-center p-4"
          onClick={() => setShowCalendar(false)}
        >
          <motion.div 
            initial={{ scale: 0.9, y: 15 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 15 }}
            className="bg-[#FAF9F5] border border-[#E5E3DB] w-full max-w-sm rounded-[24px] p-5 shadow-2xl flex flex-col gap-4 text-brand-charcoal"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-brand-charcoal/10 pb-3">
              <div className="flex items-center gap-2">
                <Calendar size={18} className="text-[#3E5037]" />
                <h3 className="font-serif text-[16px] font-bold tracking-tight text-brand-charcoal">
                  {(PLAN_CARD_TR[language] || PLAN_CARD_TR['en']).reschedule_item}
                </h3>
              </div>
              <button 
                onClick={() => { triggerHaptic(5); setShowCalendar(false); }}
                className="w-7 h-7 rounded-full bg-brand-charcoal/5 flex items-center justify-center hover:bg-brand-charcoal/10 cursor-pointer transition-colors"
              >
                <X size={14} className="text-brand-charcoal" />
              </button>
            </div>

            {/* Month Selector */}
            <div className="flex items-center justify-between bg-white/50 border border-brand-charcoal/5 px-3 py-2 rounded-xl">
              <button 
                type="button"
                data-testid="plan-date-prev-month"
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg hover:bg-brand-charcoal/5 cursor-pointer transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <span data-testid="plan-date-month-label" className="font-serif font-bold text-sm select-none">
                {(MONTH_NAMES[language] || MONTH_NAMES['en'])[viewMonth]} {viewYear}
              </span>
              <button 
                type="button"
                data-testid="plan-date-next-month"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg hover:bg-brand-charcoal/5 cursor-pointer transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Weekdays Grid */}
            <div className="grid grid-cols-7 gap-1 text-center font-bold text-[10px] uppercase tracking-wider text-brand-charcoal/50">
              {(WEEKDAY_NAMES[language] || WEEKDAY_NAMES['en']).map((day, idx) => (
                <div key={idx} className="py-1">{day}</div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarDays.map((dayNum, idx) => {
                if (dayNum === null) {
                  return <div key={`empty-${idx}`} className="p-2" />;
                }

                const isSelected = selectedDate.getDate() === dayNum && 
                                   selectedDate.getMonth() === viewMonth && 
                                   selectedDate.getFullYear() === viewYear;

                return (
                  <button
                    key={`day-${dayNum}`}
                    type="button"
                    data-testid={`plan-date-day-${dayNum}`}
                    onClick={() => handleDaySelect(dayNum)}
                    className={`p-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer flex items-center justify-center h-9 w-9 mx-auto ${
                      isSelected 
                        ? 'bg-[#800020] text-white shadow-md font-black scale-105' 
                        : 'hover:bg-brand-charcoal/5 text-brand-charcoal'
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-brand-charcoal/10">
              <button
                type="button"
                data-testid="plan-date-cancel-btn"
                onClick={() => { triggerHaptic(5); setShowCalendar(false); }}
                className="min-h-[44px] rounded-xl border border-brand-charcoal/20 text-xs uppercase tracking-wider font-bold hover:bg-brand-charcoal/5 cursor-pointer transition-colors"
              >
                {(PLAN_CARD_TR[language] || PLAN_CARD_TR['en']).cancel}
              </button>
              <button
                type="button"
                data-testid="plan-date-save-btn"
                onClick={handleSaveDate}
                className="min-h-[44px] rounded-xl bg-[#800020] text-white text-xs uppercase tracking-wider font-bold hover:bg-[#660019] cursor-pointer shadow-sm transition-colors"
              >
                {(PLAN_CARD_TR[language] || PLAN_CARD_TR['en']).save}
              </button>
            </div>

          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
