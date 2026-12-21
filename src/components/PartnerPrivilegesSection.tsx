/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  PartnerOwnedPrivilege,
  createPartnerPrivilege,
  fetchPartnerOwnedPrivileges,
  formatPrivilegeTimeRemaining,
  updatePartnerPrivilegeSpots,
  withdrawPartnerPrivilege,
} from '../lib/partnerPrivilegesApi';
import { COUNTRY_BY_CODE, type CountryIsoCode } from '../config/countries';

interface PartnerPrivilegesSectionProps {
  isSr: boolean;
  language?: string;
  countryCode: string;
  availableRecommendations?: Array<{ id: string; dbId?: string; title: string; location?: string }>;
}

interface PrivilegesUiCopy {
  title: string;
  liveSummary: string;
  publishBtn: string;
  hideBtn: string;
  manageBtn: string;
  formTitle: string;
  formSubtitle: (countryCode: string) => string;
  headlineLabel: string;
  headlinePlaceholder: string;
  venueLabel: string;
  venuePlaceholder: string;
  localityLabel: string;
  rateLabel: string;
  summaryLabel: string;
  summaryPlaceholder: string;
  spotsLabel: string;
  windowLabel: string;
  linkRecLabel: string;
  standaloneOption: string;
  cancelBtn: string;
  publishLiveBtn: string;
  emptyNotice: string;
  liveTag: string;
  spotsLeft: string;
  markFilled: string;
  withdraw: string;
  recentClosed: string;
  publishedToast: (countryCode: string) => string;
  withdrawnToast: string;
  publishError: string;
  spotsError: string;
  withdrawError: string;
  durations: Record<number, string>;
}

const PRIVILEGES_COPY: Record<string, PrivilegesUiCopy> = {
  en: {
    title: 'Private Openings',
    liveSummary: 'live · instant publish enabled',
    publishBtn: 'Publish',
    hideBtn: 'Hide',
    manageBtn: 'Manage',
    formTitle: 'Publish limited-time Private Opening',
    formSubtitle: (cc) => `Published live for ${cc} visitors. Auto-expires when time or spots run out.`,
    headlineLabel: 'Headline *',
    headlinePlaceholder: '3 Thermal Suites — Last-Minute Opening',
    venueLabel: 'Venue / associate name *',
    venuePlaceholder: 'Local Thermal Spa & Resort',
    localityLabel: 'Locality / region *',
    rateLabel: 'Exclusive rate (optional)',
    summaryLabel: 'What is included & terms (max 280 chars) *',
    summaryPlaceholder:
      '3 suites available for the next 3 nights, including thermal access and breakfast. Direct confirmation through your IDEMO partner.',
    spotsLabel: 'Spots / rooms available',
    windowLabel: 'Valid window',
    linkRecLabel: 'Link recommendation (optional)',
    standaloneOption: 'Standalone associate venue',
    cancelBtn: 'Cancel',
    publishLiveBtn: 'Publish live',
    emptyNotice:
      'No live Private Openings right now. Use Publish whenever you or a trusted local associate have limited last-minute availability.',
    liveTag: 'Live',
    spotsLeft: 'spots left',
    markFilled: 'Mark Filled',
    withdraw: 'Withdraw',
    recentClosed: 'Recent closed or paused openings',
    publishedToast: (cc) => `Private Opening is now live for ${cc} visitors.`,
    withdrawnToast: 'Private Opening withdrawn.',
    publishError: 'Could not publish Private Opening.',
    spotsError: 'Failed to update spots.',
    withdrawError: 'Failed to withdraw opening.',
    durations: { 24: '24 hours', 48: '48 hours', 72: '72 hours (3 days)', 120: '5 days', 168: '7 days (max)' },
  },
  sr: {
    title: 'Privatne ponude (Hitna mesta)',
    liveSummary: 'aktivnih · trenutna objava',
    publishBtn: 'Nova ponuda',
    hideBtn: 'Sakrij',
    manageBtn: 'Upravljaj',
    formTitle: 'Objavi ograničenu privatnu ponudu',
    formSubtitle: (cc) => `Vidljivo posetiocima u ${cc}. Automatski ističe po isteku roka ili kada se mesta popune.`,
    headlineLabel: 'Naslov ponude *',
    headlinePlaceholder: '3 apartmana — slobodno ovog vikenda',
    venueLabel: 'Naziv objekta / saradnika *',
    venuePlaceholder: 'Lokalni spa i smeštaj',
    localityLabel: 'Lokacija / regija *',
    rateLabel: 'Ekskluzivna cena (opciono)',
    summaryLabel: 'Opis i uslovi ponude (maks. 280 znakova) *',
    summaryPlaceholder:
      '3 slobodne sobe za naredne 3 noći sa doručkom i spa zonom. Direktna potvrda preko vašeg IDEMO partnera.',
    spotsLabel: 'Broj slobodnih mesta / soba',
    windowLabel: 'Važi narednih',
    linkRecLabel: 'Poveži preporuku (opciono)',
    standaloneOption: 'Samostalni saradnik (bez preporuke)',
    cancelBtn: 'Otkaži',
    publishLiveBtn: 'Objavi odmah',
    emptyNotice:
      'Trenutno nemate aktivnih privatnih ponuda. Koristite dugme „Nova ponuda“ kada imate hitna ograničena mesta za putnike.',
    liveTag: 'Aktivno',
    spotsLeft: 'slobodno',
    markFilled: 'Popunjeno',
    withdraw: 'Povuci ponudu',
    recentClosed: 'Prethodne / pauzirane ponude',
    publishedToast: (cc) => `Privatna ponuda je odmah objavljena za posetioce (${cc}).`,
    withdrawnToast: 'Ponuda je povučena.',
    publishError: 'Objavljivanje ponude nije uspelo.',
    spotsError: 'Ažuriranje broja mesta nije uspelo.',
    withdrawError: 'Povlačenje ponude nije uspelo.',
    durations: { 24: '24 sata', 48: '48 sati', 72: '72 sata (3 dana)', 120: '5 dana', 168: '7 dana (maks.)' },
  },
  de: {
    title: 'Private Angebote',
    liveSummary: 'aktiv · Sofortveröffentlichung aktiv',
    publishBtn: 'Neu erstellen',
    hideBtn: 'Ausblenden',
    manageBtn: 'Verwalten',
    formTitle: 'Zeitlich begrenztes privates Angebot veröffentlichen',
    formSubtitle: (cc) => `Sofort sichtbar für Besucher in ${cc}. Läuft automatisch ab, wenn Zeit oder Plätze erschöpft sind.`,
    headlineLabel: 'Titel des Angebots *',
    headlinePlaceholder: '3 Suiten — Kurzfristig frei',
    venueLabel: 'Name des Betriebs / Partners *',
    venuePlaceholder: 'Lokales Boutique-Hotel',
    localityLabel: 'Ort / Region *',
    rateLabel: 'Exklusiver Preis (optional)',
    summaryLabel: 'Leistungen & Bedingungen (max. 280 Zeichen) *',
    summaryPlaceholder:
      '3 Zimmer für die nächsten 3 Nächte inklusive Frühstück. Direkte Bestätigung über Ihren IDEMO-Partner.',
    spotsLabel: 'Freie Plätze / Zimmer',
    windowLabel: 'Gültigkeitsdauer',
    linkRecLabel: 'Empfehlung verknüpfen (optional)',
    standaloneOption: 'Eigenständiger Partnerbetrieb',
    cancelBtn: 'Abbrechen',
    publishLiveBtn: 'Sofort veröffentlichen',
    emptyNotice:
      'Derzeit keine aktiven privaten Angebote. Nutzen Sie „Neu erstellen“, sobald Sie kurzfristige Plätze anbieten können.',
    liveTag: 'Aktiv',
    spotsLeft: 'Plätze frei',
    markFilled: 'Als ausgebucht markieren',
    withdraw: 'Zurückziehen',
    recentClosed: 'Kürzlich beendete oder pausierte Angebote',
    publishedToast: (cc) => `Das private Angebot ist sofort für Besucher in ${cc} sichtbar.`,
    withdrawnToast: 'Privates Angebot zurückgezogen.',
    publishError: 'Privates Angebot konnte nicht veröffentlicht werden.',
    spotsError: 'Plätze konnten nicht aktualisiert werden.',
    withdrawError: 'Angebot konnte nicht zurückgezogen werden.',
    durations: { 24: '24 Stunden', 48: '48 Stunden', 72: '72 Stunden (3 Tage)', 120: '5 Tage', 168: '7 Tage (Max.)' },
  },
  es: {
    title: 'Plazas Privadas',
    liveSummary: 'activas · publicación inmediata activa',
    publishBtn: 'Publicar',
    hideBtn: 'Ocultar',
    manageBtn: 'Gestionar',
    formTitle: 'Publicar Plaza Privada por tiempo limitado',
    formSubtitle: (cc) => `Visible al instante para visitantes en ${cc}. Caduca automáticamente al agotarse el tiempo o las plazas.`,
    headlineLabel: 'Título de la oferta *',
    headlinePlaceholder: '3 suites — Disponibilidad de última hora',
    venueLabel: 'Nombre del establecimiento / socio *',
    venuePlaceholder: 'Hotel boutique local',
    localityLabel: 'Localidad / región *',
    rateLabel: 'Tarifa exclusiva (opcional)',
    summaryLabel: 'Qué incluye y condiciones (máx. 280 caracteres) *',
    summaryPlaceholder:
      '3 habitaciones disponibles las próximas 3 noches con desayuno incluido. Confirmación directa con su socio de IDEMO.',
    spotsLabel: 'Plazas / habitaciones disponibles',
    windowLabel: 'Duración válida',
    linkRecLabel: 'Vincular recomendación (opcional)',
    standaloneOption: 'Establecimiento independiente',
    cancelBtn: 'Cancelar',
    publishLiveBtn: 'Publicar ahora',
    emptyNotice:
      'No hay Plazas Privadas activas ahora mismo. Pulse Publicar cuando tenga plazas limitadas de última hora.',
    liveTag: 'Activa',
    spotsLeft: 'plazas libres',
    markFilled: 'Marcar completa',
    withdraw: 'Retirar',
    recentClosed: 'Ofertas cerradas o pausadas recientemente',
    publishedToast: (cc) => `La Plaza Privada ya está activa para visitantes en ${cc}.`,
    withdrawnToast: 'Plaza Privada retirada.',
    publishError: 'No se pudo publicar la Plaza Privada.',
    spotsError: 'No se pudieron actualizar las plazas.',
    withdrawError: 'No se pudo retirar la oferta.',
    durations: { 24: '24 horas', 48: '48 horas', 72: '72 horas (3 días)', 120: '5 días', 168: '7 días (máx.)' },
  },
  hu: {
    title: 'Privát ajánlatok',
    liveSummary: 'aktív · azonnali közzététel bekapcsolva',
    publishBtn: 'Közzététel',
    hideBtn: 'Elrejtés',
    manageBtn: 'Kezelés',
    formTitle: 'Korlátozott idejű privát ajánlat közzététele',
    formSubtitle: (cc) => `Azonnal megjelenik a(z) ${cc} látogatói számára. Lejár, amint elfogy az idő vagy a szabad hely.`,
    headlineLabel: 'Ajánlat címe *',
    headlinePlaceholder: '3 lakosztály — Last-minute szabad helyek',
    venueLabel: 'Helyszín / partner neve *',
    venuePlaceholder: 'Helyi termál- és boutique hotel',
    localityLabel: 'Település / régió *',
    rateLabel: 'Exkluzív ár (opcionális)',
    summaryLabel: 'Mit tartalmaz és feltételek (max. 280 karakter) *',
    summaryPlaceholder:
      '3 szoba szabad a következő 3 éjszakára reggelivel és fürdőbelépővel. Közvetlen visszaigazolás IDEMO partnerén keresztül.',
    spotsLabel: 'Szabad helyek / szobák száma',
    windowLabel: 'Érvényességi idő',
    linkRecLabel: 'Ajánlás csatolása (opcionális)',
    standaloneOption: 'Önálló partnerhelyszín',
    cancelBtn: 'Mégse',
    publishLiveBtn: 'Azonnali közzététel',
    emptyNotice:
      'Jelenleg nincs aktív privát ajánlata. Használja a Közzététel gombot, ha korlátozott last-minute helyeket tud kínálni.',
    liveTag: 'Aktív',
    spotsLeft: 'hely maradt',
    markFilled: 'Megtelt',
    withdraw: 'Visszavonás',
    recentClosed: 'Korábbi vagy szüneteltetett ajánlatok',
    publishedToast: (cc) => `A privát ajánlat azonnal megjelent a(z) ${cc} látogatói számára.`,
    withdrawnToast: 'Privát ajánlat visszavonva.',
    publishError: 'Nem sikerült közzétenni a privát ajánlatot.',
    spotsError: 'Nem sikerült frissíteni a helyek számát.',
    withdrawError: 'Nem sikerült visszavonni az ajánlatot.',
    durations: { 24: '24 óra', 48: '48 óra', 72: '72 óra (3 nap)', 120: '5 nap', 168: '7 nap (max.)' },
  },
  ru: {
    title: 'Частные предложения',
    liveSummary: 'активных · мгновенная публикация включена',
    publishBtn: 'Опубликовать',
    hideBtn: 'Скрыть',
    manageBtn: 'Управлять',
    formTitle: 'Опубликовать ограниченное частное предложение',
    formSubtitle: (cc) => `Сразу видно гостям в ${cc}. Завершается автоматически по истечении срока или мест.`,
    headlineLabel: 'Заголовок предложения *',
    headlinePlaceholder: '3 номера — Свободно на ближайшие даты',
    venueLabel: 'Название объекта / партнёра *',
    venuePlaceholder: 'Местный бутик-отель или спа',
    localityLabel: 'Город / регион *',
    rateLabel: 'Специальная цена (необязательно)',
    summaryLabel: 'Что включено и условия (макс. 280 символов) *',
    summaryPlaceholder:
      '3 свободных номера на ближайшие 3 ночи, завтрак включён. Прямое подтверждение через партнёра IDEMO.',
    spotsLabel: 'Свободных мест / номеров',
    windowLabel: 'Срок действия',
    linkRecLabel: 'Связать с рекомендацией (необязательно)',
    standaloneOption: 'Отдельный объект партнёра',
    cancelBtn: 'Отмена',
    publishLiveBtn: 'Опубликовать сразу',
    emptyNotice:
      'Сейчас нет активных частных предложений. Нажмите «Опубликовать», когда появятся срочные свободные места.',
    liveTag: 'Активно',
    spotsLeft: 'мест свободно',
    markFilled: 'Мест нет',
    withdraw: 'Снять с показа',
    recentClosed: 'Недавние завершённые или приостановленные',
    publishedToast: (cc) => `Частное предложение сразу опубликовано для гостей (${cc}).`,
    withdrawnToast: 'Предложение снято с публикации.',
    publishError: 'Не удалось опубликовать предложение.',
    spotsError: 'Не удалось обновить количество мест.',
    withdrawError: 'Не удалось снять предложение.',
    durations: { 24: '24 часа', 48: '48 часов', 72: '72 часа (3 дня)', 120: '5 дней', 168: '7 дней (макс.)' },
  },
  zh: {
    title: '私享名额',
    liveSummary: '个进行中 · 已开通即时发布',
    publishBtn: '发布',
    hideBtn: '收起',
    manageBtn: '管理',
    formTitle: '发布限时私享名额',
    formSubtitle: (cc) => `立即向 ${cc} 访客展示。到期或名额售罄后将自动结束。`,
    headlineLabel: '优惠标题 *',
    headlinePlaceholder: '3 间套房 — 临期空房名额',
    venueLabel: '场地 / 合作方名称 *',
    venuePlaceholder: '当地精品温泉酒店',
    localityLabel: '地点 / 区域 *',
    rateLabel: '专享价格（选填）',
    summaryLabel: '包含内容与条款（最多 280 字）*',
    summaryPlaceholder: '未来 3 晚开放 3 间客房，含早餐与温泉体验。通过您的 IDEMO 伙伴直接确认。',
    spotsLabel: '可用名额 / 房间数',
    windowLabel: '有效时长',
    linkRecLabel: '关联推荐地点（选填）',
    standaloneOption: '独立合作场地',
    cancelBtn: '取消',
    publishLiveBtn: '立即发布',
    emptyNotice: '当前没有进行中的私享名额。当您或可信合作方有临期空位时，可点击“发布”。',
    liveTag: '进行中',
    spotsLeft: '个剩余',
    markFilled: '标记已满',
    withdraw: '撤回发布',
    recentClosed: '近期已结束或暂停的名额',
    publishedToast: (cc) => `私享名额已立即对 ${cc} 访客上线。`,
    withdrawnToast: '私享名额已撤回。',
    publishError: '无法发布私享名额。',
    spotsError: '更新名额数量失败。',
    withdrawError: '撤回发布失败。',
    durations: { 24: '24 小时', 48: '48 小时', 72: '72 小时（3 天）', 120: '5 天', 168: '7 天（上限）' },
  },
};

const DURATION_HOURS = [24, 48, 72, 120, 168] as const;

export function PartnerPrivilegesSection({
  isSr,
  language,
  countryCode,
  availableRecommendations = [],
}: PartnerPrivilegesSectionProps) {
  const activeLang = useMemo(() => {
    const raw = (language || (isSr ? 'sr' : 'en')).toLowerCase().slice(0, 2);
    return PRIVILEGES_COPY[raw] ? raw : 'en';
  }, [language, isSr]);
  const copy = PRIVILEGES_COPY[activeLang] || PRIVILEGES_COPY.en;

  const [loading, setLoading] = useState(true);
  const [canPublish, setCanPublish] = useState(false);
  const [partnerCountryCode, setPartnerCountryCode] = useState<string>(countryCode || 'RS');
  const [activeCount, setActiveCount] = useState(0);
  const [maxActive, setMaxActive] = useState(2);
  const [privileges, setPrivileges] = useState<PartnerOwnedPrivilege[]>([]);

  const [isExpanded, setIsExpanded] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 30-second creation form state
  const [headline, setHeadline] = useState('');
  const [venueName, setVenueName] = useState('');
  const [locality, setLocality] = useState('');
  const [summary, setSummary] = useState('');
  const [indicativeRate, setIndicativeRate] = useState('');
  const [spotsTotal, setSpotsTotal] = useState(3);
  const [durationHours, setDurationHours] = useState(72);
  const [linkedRecId, setLinkedRecId] = useState('');

  const countryCfg = COUNTRY_BY_CODE[(partnerCountryCode.toUpperCase() as CountryIsoCode)] || COUNTRY_BY_CODE.RS;
  const currencySamplePlaceholder =
    countryCfg.currencyCode === 'HUF'
      ? '65 000 HUF / €165'
      : countryCfg.currencyCode === 'RSD'
        ? '19 500 RSD / €165'
        : '€165 / night';
  const rawSampleDestinations = countryCfg.partnerMeta?.sampleDestinations as string | string[] | undefined;
  const formattedSampleDestinations = Array.isArray(rawSampleDestinations)
    ? rawSampleDestinations.filter(Boolean).join(', ')
    : typeof rawSampleDestinations === 'string'
      ? rawSampleDestinations.trim()
      : '';
  const localityPlaceholder =
    formattedSampleDestinations ||
    countryCfg.name?.en ||
    countryCfg.nativeName ||
    countryCfg.brandTitle;

  const loadPrivileges = useCallback(async () => {
    setLoading(true);
    const res = await fetchPartnerOwnedPrivileges();
    if (res.success) {
      setCanPublish(res.canPublishPrivileges);
      if (res.partnerCountryCode) setPartnerCountryCode(res.partnerCountryCode);
      setActiveCount(res.activeCount);
      setMaxActive(res.maxActive);
      setPrivileges(res.privileges);
    } else {
      setCanPublish(false);
      setPrivileges([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadPrivileges();
  }, [loadPrivileges]);

  // Invisible when partner is not authorized and has no historical privileges
  if (loading || (!canPublish && privileges.length === 0)) {
    return null;
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    const res = await createPartnerPrivilege({
      headline: headline.trim(),
      venue_name: venueName.trim(),
      locality: locality.trim(),
      summary: summary.trim(),
      indicative_rate: indicativeRate.trim() || undefined,
      spots_total: spotsTotal,
      duration_hours: durationHours,
      recommendation_id: linkedRecId || null,
    });

    setSubmitting(false);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || copy.publishError });
      return;
    }

    setHeadline('');
    setVenueName('');
    setLocality('');
    setSummary('');
    setIndicativeRate('');
    setSpotsTotal(3);
    setDurationHours(72);
    setLinkedRecId('');
    setShowCreateForm(false);
    setFeedback({
      type: 'success',
      text: copy.publishedToast(partnerCountryCode),
    });
    await loadPrivileges();
  };

  const handleAdjustSpots = async (priv: PartnerOwnedPrivilege, nextSpots: number) => {
    const clamped = Math.max(0, Math.min(50, nextSpots));
    setBusyId(priv.id);
    setFeedback(null);
    const res = await updatePartnerPrivilegeSpots(priv.id, clamped);
    setBusyId(null);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || copy.spotsError });
      return;
    }
    await loadPrivileges();
  };

  const handleWithdraw = async (priv: PartnerOwnedPrivilege) => {
    setBusyId(priv.id);
    setFeedback(null);
    const res = await withdrawPartnerPrivilege(priv.id);
    setBusyId(null);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || copy.withdrawError });
      return;
    }
    setFeedback({
      type: 'success',
      text: copy.withdrawnToast,
    });
    await loadPrivileges();
  };

  const livePrivileges = privileges.filter((p) => p.status === 'active');
  const pastPrivileges = privileges.filter((p) => p.status !== 'active');

  return (
    <section
      data-testid="partner-privileges-section"
      className="rounded-2xl border border-[#2D3025]/12 bg-white overflow-hidden text-left"
    >
      {/* Calm collapsible header */}
      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex-1 min-h-[44px] text-left flex items-center gap-3 cursor-pointer"
        >
          <span className="w-2 h-2 rounded-full bg-[#800020] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="font-serif text-[17px] font-semibold text-[#2D3025] leading-snug">
              {copy.title}
            </div>
            <div className="text-[12.5px] font-sans text-[#2D3025]/62 mt-0.5">
              {partnerCountryCode} · {activeCount} / {maxActive} {copy.liveSummary}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {canPublish && activeCount < maxActive && (
            <button
              type="button"
              data-testid="partner-privileges-open-form"
              onClick={() => {
                setIsExpanded(true);
                setShowCreateForm((prev) => !prev);
                setFeedback(null);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#800020] hover:bg-[#66001A] text-white text-[13px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>{copy.publishBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#2D3025]/18 bg-[#FAF9F5] text-[13px] font-medium text-[#2D3025] hover:bg-[#F3EFE6] cursor-pointer"
          >
            {isExpanded ? copy.hideBtn : copy.manageBtn}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4 pt-3 border-t border-[#2D3025]/10 bg-[#FAF9F5]/60 space-y-4">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-[13.5px] flex items-center gap-2.5 ${
                feedback.type === 'success'
                  ? 'bg-[#5B7058]/10 border-[#5B7058]/25 text-[#2F4733]'
                  : 'bg-[#800020]/[0.06] border-[#800020]/25 text-[#800020]'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 size={16} className="shrink-0" />
              ) : (
                <AlertCircle size={16} className="shrink-0" />
              )}
              <span className="flex-1">{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* 30-second Publish Form */}
          {showCreateForm && canPublish && (
            <form
              onSubmit={handleCreate}
              data-testid="partner-privilege-create-form"
              className="p-4 sm:p-5 rounded-2xl bg-white border border-[#2D3025]/12 space-y-3.5"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#2D3025]/10 pb-2.5">
                <div>
                  <h4 className="font-serif text-[17px] font-semibold text-[#2D3025]">
                    {copy.formTitle}
                  </h4>
                  <p className="text-[12.5px] text-[#2D3025]/62 mt-0.5">
                    {copy.formSubtitle(partnerCountryCode)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="min-w-[44px] min-h-[44px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-[#2D3025]/60 hover:bg-[#FAF9F5] cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[13px] font-semibold text-[#2D3025] mb-1">
                    {copy.headlineLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={90}
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder={copy.headlinePlaceholder}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#2D3025] mb-1">
                    {copy.venueLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={90}
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder={copy.venuePlaceholder}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[13px] font-semibold text-[#2D3025] mb-1">
                    {copy.localityLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder={localityPlaceholder}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#2D3025] mb-1">
                    {copy.rateLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={indicativeRate}
                    onChange={(e) => setIndicativeRate(e.target.value)}
                    placeholder={currencySamplePlaceholder}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-[#2D3025] mb-1">
                  {copy.summaryLabel}
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={280}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder={copy.summaryPlaceholder}
                  className="w-full p-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 text-[16px] text-[#2D3025] outline-none focus:border-[#800020] leading-relaxed"
                />
                <div className="text-[12px] text-[#2D3025]/55 text-right mt-0.5 tabular-nums">{summary.length} / 280</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[13px] font-semibold text-[#2D3025] mb-1">
                    {copy.spotsLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={spotsTotal}
                    onChange={(e) => setSpotsTotal(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-[#2D3025] mb-1">
                    {copy.windowLabel}
                  </label>
                  <select
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  >
                    {DURATION_HOURS.map((hrs) => (
                      <option key={hrs} value={hrs}>
                        {copy.durations[hrs]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-[#2D3025] mb-1">
                    {copy.linkRecLabel}
                  </label>
                  <select
                    value={linkedRecId}
                    onChange={(e) => setLinkedRecId(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/25 text-[16px] text-[#2D3025] outline-none focus:border-[#800020]"
                  >
                    <option value="">{copy.standaloneOption}</option>
                    {availableRecommendations.map((r) => (
                      <option key={r.dbId || r.id} value={r.dbId || r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#2D3025]/20 text-[13.5px] font-medium text-[#2D3025] hover:bg-[#FAF9F5] cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#800020] hover:bg-[#66001A] disabled:opacity-50 text-white text-[13.5px] font-semibold cursor-pointer flex items-center gap-2"
                >
                  {submitting ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  <span>{copy.publishLiveBtn}</span>
                </button>
              </div>
            </form>
          )}

          {/* Live Privileges */}
          {livePrivileges.length === 0 && !showCreateForm ? (
            <div className="p-4 rounded-xl bg-white border border-[#2D3025]/10 text-[13.5px] text-[#2D3025]/70 leading-relaxed">
              {copy.emptyNotice}
            </div>
          ) : (
            <div className="space-y-3">
              {livePrivileges.map((priv) => {
                const isBusy = busyId === priv.id;
                return (
                  <div
                    key={priv.id}
                    data-testid={`partner-privilege-card-${priv.id}`}
                    className="p-4 rounded-2xl bg-white border border-[#2D3025]/12 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[#800020] flex items-center gap-1.5">
                          <Clock size={13} />
                          <span>
                            {copy.liveTag} · {formatPrivilegeTimeRemaining(priv.expires_at)} · {priv.country_code}
                          </span>
                        </div>
                        <h5 className="font-serif text-[17px] font-semibold text-[#2D3025] mt-0.5 leading-snug">
                          {priv.headline}
                        </h5>
                        <div className="text-[13px] text-[#2D3025]/68 mt-0.5">
                          {priv.venue_name} · {priv.locality}
                          {priv.indicative_rate ? ` · ${priv.indicative_rate}` : ''}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-serif text-[22px] font-semibold text-[#2D3025] leading-none tabular-nums">
                          {priv.spots_remaining}
                          <span className="text-[13px] font-sans font-normal text-[#2D3025]/58"> / {priv.spots_total}</span>
                        </div>
                        <div className="text-[12px] text-[#2D3025]/58 mt-0.5">
                          {copy.spotsLeft}
                        </div>
                      </div>
                    </div>

                    <p className="text-[13.5px] text-[#2D3025]/82 leading-relaxed">{priv.summary}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#2D3025]/10">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy || priv.spots_remaining <= 0}
                          onClick={() => handleAdjustSpots(priv, priv.spots_remaining - 1)}
                          aria-label="Decrease remaining spots"
                          className="min-w-[44px] min-h-[44px] rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] hover:bg-[#EFECE3] disabled:opacity-40 flex items-center justify-center text-[#2D3025] cursor-pointer"
                        >
                          <Minus size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || priv.spots_remaining >= 50}
                          onClick={() => handleAdjustSpots(priv, priv.spots_remaining + 1)}
                          aria-label="Increase remaining spots"
                          className="min-w-[44px] min-h-[44px] rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] hover:bg-[#EFECE3] disabled:opacity-40 flex items-center justify-center text-[#2D3025] cursor-pointer"
                        >
                          <Plus size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAdjustSpots(priv, 0)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#2D3025]/20 bg-white hover:bg-[#FAF9F5] text-[13px] font-medium text-[#2D3025] cursor-pointer"
                        >
                          {copy.markFilled}
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleWithdraw(priv)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl text-[13px] font-medium text-[#800020] hover:bg-[#800020]/[0.06] cursor-pointer"
                      >
                        {copy.withdraw}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Recent Closed / Paused Openings */}
          {pastPrivileges.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[12.5px] font-semibold text-[#2D3025]/62">
                {copy.recentClosed}
              </div>
              {pastPrivileges.slice(0, 5).map((priv) => (
                <div
                  key={priv.id}
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#2D3025]/10 flex items-center justify-between gap-3 text-[13px]"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#2D3025] truncate">{priv.headline}</div>
                    <div className="text-[12px] text-[#2D3025]/60">
                      {priv.venue_name} · {priv.status.replace('_', ' ')}
                      {priv.status === 'admin_paused' && priv.admin_pause_reason
                        ? ` — ${priv.admin_pause_reason}`
                        : ''}
                    </div>
                  </div>
                  {priv.status === 'admin_paused' && (
                    <ShieldAlert size={16} className="text-[#800020] shrink-0" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
