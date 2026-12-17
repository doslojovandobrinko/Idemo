/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Compass,
  ExternalLink,
  MapPin,
  MessageSquare,
  Share2,
  Wallet,
} from 'lucide-react';
import { EditorialCollection, EditorialPillar, Recommendation } from '../types';
import {
  getLocalizedCollectionBudget,
  getLocalizedCollectionDuration,
  getLocalizedCollectionIntroduction,
  getLocalizedCollectionScope,
  getLocalizedCollectionSeason,
  getLocalizedCollectionStopRationale,
  getLocalizedCollectionSubtitle,
  getLocalizedCollectionTakeaway,
  getLocalizedCollectionTitle,
  getLocalizedPillarLabelsForCollection,
  getLocalizedPilotStopField,
  getRecommendationsForCollection,
  localizeDurationExpression,
  localizeIndicativeCost,
} from '../lib/editorialCollectionService';
import { getLocalizedValue } from '../lib/utils';
import { getApprovedPrimaryMedia } from '../lib/recommendationMediaService';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import { LazyImage } from './LazyImage';
import { IdemoCountryBrand } from './IdemoLogo';
import { SupportedPlannerLang, normalizePlannerLang } from '../lib/plannerLocalization';
import { type CountryId, getCountryConfig } from '../config/countries';
import { getLanguagesForCountry } from '../data/montenegroCultureData';
import { buildCanonicalCollectionUrl } from '../lib/canonicalLinks';

interface EditorialCollectionViewerProps {
  collection: EditorialCollection | null;
  knownPillars?: EditorialPillar[];
  selectedCountryId?: CountryId;
  blockedAsUnpublished: boolean;
  isPreviewMode: boolean;
  isLoading: boolean;
  language: string;
  onChangeLanguage: (lang: string) => void;
  allRecommendations: Recommendation[];
  scheduledRecIds: Set<string>;
  onSelectRec: (id: string) => void;
  onInquireRec?: (id: string) => void;
  onAddToPlanner: (rec: Recommendation) => void;
  onOpenExplore: () => void;
}

const VIEWER_COPY: Record<
  SupportedPlannerLang,
  {
    eyebrow: string;
    brandPromise: string;
    stopPrefix: string;
    openDetails: string;
    addToPlan: string;
    inPlan: string;
    inquireExperience: string;
    share: string;
    copied: string;
    exploreCountry: (countryName: string) => string;
    backToExplore: string;
    loading: string;
    unpublishedTitle: string;
    unpublishedBody: string;
    notFoundTitle: string;
    notFoundBody: (countryName: string) => string;
    previewBanner: string;
    suggestedSequence: string;
    curatedSelectionHeading: string;
    curatedSelectionNote: (countryName: string) => string;
    durationLabel: string;
    budgetLabel: string;
    seasonLabel: string;
    practicalSummaryNote: string;
    editorialNoteHeading: string;
    officialResourcesHeading: string;
    officialResourcesCaution: string;
    officialResourcesNatureCaution: string;
    practicalNoteDisclaimer: string;
    countLabel: (n: number) => string;
  }
> = {
  en: {
    eyebrow: 'EDITORIAL COLLECTION',
    brandPromise: 'Private Local Access',
    stopPrefix: 'STOP',
    openDetails: 'Details',
    addToPlan: 'Add to Planner',
    inPlan: 'In Planner',
    inquireExperience: 'Concierge',
    share: 'Share',
    copied: 'Copied',
    exploreCountry: (c) => `Explore ${c} in IDEMO`,
    backToExplore: 'Back',
    loading: 'Loading collection…',
    unpublishedTitle: 'Collection Pending Verification',
    unpublishedBody:
      'This curated collection is currently an unpublished draft. It will become publicly available once editorial review is complete.',
    notFoundTitle: 'Collection Not Found',
    notFoundBody: (c) => `We could not find this curated collection. Explore published ${c} recommendations in IDEMO.`,
    previewBanner: 'STUDIO DRAFT PREVIEW — UNPUBLISHED & NOT VISIBLE TO PUBLIC VISITORS',
    suggestedSequence: 'Suggested Sequence',
    curatedSelectionHeading: 'Curated Experiences',
    curatedSelectionNote: (c) => `Distinct places across ${c}—enjoy individually or combine at your own pace.`,
    durationLabel: 'Duration',
    budgetLabel: 'Est. Cost',
    seasonLabel: 'Best Season',
    practicalSummaryNote: 'Guide values per experience; timing and local access vary by season.',
    editorialNoteHeading: 'Editorial Note',
    officialResourcesHeading: 'Official Visitor Resources',
    officialResourcesCaution:
      'Protected areas and national parks do not automatically authorize fishing or hunting. Verify current permits, seasonal closures, and local access rules directly with the official managing authority.',
    officialResourcesNatureCaution:
      'Mountain weather, trail access, and national park entrance rules vary by season. Verify current conditions and park guidance directly with official managing authorities before departure.',
    practicalNoteDisclaimer:
      'Durations, euro ranges, and seasonal openings are indicative and confirmed individually upon enquiry.',
    countLabel: (n) => `${n} ${n === 1 ? 'Experience' : 'Experiences'}`,
  },
  sr: {
    eyebrow: 'UREDNIČKA KOLEKCIJA',
    brandPromise: 'Privatni lokalni pristup',
    stopPrefix: 'STANICA',
    openDetails: 'Detalji',
    addToPlan: 'Dodaj u planer',
    inPlan: 'U planeru',
    inquireExperience: 'Konsijerž',
    share: 'Podeli',
    copied: 'Kopirano',
    exploreCountry: (c) => `Istraži ${c} u IDEMO`,
    backToExplore: 'Nazad',
    loading: 'Učitavanje kolekcije…',
    unpublishedTitle: 'Kolekcija čeka proveru',
    unpublishedBody:
      'Ova kolekcija je trenutno neobjavljen nacrt i postaće javno dostupna nakon završetka uredničke provere.',
    notFoundTitle: 'Kolekcija nije pronađena',
    notFoundBody: (c) => `Tražena kolekcija nije dostupna. Istražite objavljene preporuke (${c}) u IDEMO aplikaciji.`,
    previewBanner: 'STUDIO NACRT (PREGLED) — NEOBJAVLJENO I NIJE JAVNO VIDLJIVO',
    suggestedSequence: 'Predloženi redosled',
    curatedSelectionHeading: 'Odabrana iskustva',
    curatedSelectionNote: (c) => `Posebni predeli (${c}) — posetite pojedinačno ili povežite u svom ritmu.`,
    durationLabel: 'Trajanje',
    budgetLabel: 'Trošak',
    seasonLabel: 'Sezona',
    practicalSummaryNote: 'Okvirne vrednosti po iskustvu; raspored i pristup zavise od sezone.',
    editorialNoteHeading: 'Urednička napomena',
    officialResourcesHeading: 'Zvanični izvori za posetioce',
    officialResourcesCaution:
      'Status zaštićenog područja ili nacionalnog parka ne podrazumeva automatsku dozvolu za ribolov ili lov. Važeće dozvole, lovostaje i pravila pristupa uvek proverite direktno kod nadležnog upravljača.',
    officialResourcesNatureCaution:
      'Planinske vremenske prilike, prohodnost staza i pravila ulaska u nacionalne parkove zavise od sezone. Pre polaska proverite aktuelne uslove direktno kod zvaničnih upravljača.',
    practicalNoteDisclaimer:
      'Trajanje, okvirni iznosi u evrima i sezonska dostupnost potvrđuju se pojedinačno prilikom upita.',
    countLabel: (n) => `${n} iskustava`,
  },
  hu: {
    eyebrow: 'SZERKESZTŐI VÁLOGATÁS',
    brandPromise: 'Helyi szakértői hozzáférés',
    stopPrefix: 'MEGÁLLÓ',
    openDetails: 'Részletek',
    addToPlan: 'Tervezőbe',
    inPlan: 'A tervezőben',
    inquireExperience: 'Concierge',
    share: 'Megosztás',
    copied: 'Másolva',
    exploreCountry: (c) => `${c} felfedezése az IDEMO-ban`,
    backToExplore: 'Vissza',
    loading: 'Válogatás betöltése…',
    unpublishedTitle: 'Ellenőrzés alatt álló válogatás',
    unpublishedBody:
      'Ez a válogatás jelenleg nem nyilvános tervezet. A szerkesztői jóváhagyás után válik elérhetővé.',
    notFoundTitle: 'A válogatás nem található',
    notFoundBody: (c) => `Ez a válogatás nem érhető el. Fedezze fel ${c} publikált ajánlásait az IDEMO alkalmazásban.`,
    previewBanner: 'STUDIO TERVEZET ELŐNÉZET — NEM NYILVÁNOS',
    suggestedSequence: 'Ajánlott sorrend',
    curatedSelectionHeading: 'Válogatott élmények',
    curatedSelectionNote: (c) => `Különböző tájak (${c}) — önállóan vagy saját tempóban összekapcsolva is élvezhetők.`,
    durationLabel: 'Időtartam',
    budgetLabel: 'Költség',
    seasonLabel: 'Időszak',
    practicalSummaryNote: 'Tájékoztató értékek élményenként; a nyitvatartás szezonálisan változhat.',
    editorialNoteHeading: 'Szerkesztői megjegyzés',
    officialResourcesHeading: 'Hivatalos látogatói források',
    officialResourcesCaution:
      'A védett területi vagy nemzeti parki státusz nem jelenti automatikusan a horgászat vagy a vadászat engedélyezését. Az aktuális engedélyeket és tilalmi időszakokat mindig közvetlenül a hivatalos kezelőnél ellenőrizze.',
    officialResourcesNatureCaution:
      'A hegyi időjárás, az ösvények állapota és a nemzeti parki belépési szabályok szezonálisan változnak. Indulás előtt ellenőrizze az aktuális tájékoztatást a hivatalos kezelőknél.',
    practicalNoteDisclaimer:
      'Az időtartamok, euró-irányárak és szezonális időpontok minden megkeresésnél egyedileg kerülnek egyeztetésre.',
    countLabel: (n) => `${n} élmény`,
  },
  de: {
    eyebrow: 'REDAKTIONELLE KOLLEKTION',
    brandPromise: 'Persönlicher lokaler Zugang',
    stopPrefix: 'STATION',
    openDetails: 'Details',
    addToPlan: 'Zum Planer',
    inPlan: 'Im Planer',
    inquireExperience: 'Concierge',
    share: 'Teilen',
    copied: 'Kopiert',
    exploreCountry: (c) => `${c} in IDEMO entdecken`,
    backToExplore: 'Zurück',
    loading: 'Kollektion wird geladen…',
    unpublishedTitle: 'Kollektion in Prüfung',
    unpublishedBody:
      'Diese Kollektion ist derzeit ein unveröffentlichter Entwurf und wird nach redaktioneller Freigabe sichtbar.',
    notFoundTitle: 'Kollektion nicht gefunden',
    notFoundBody: (c) => `Diese Kollektion wurde nicht gefunden. Entdecken Sie veröffentlichte Empfehlungen (${c}) in IDEMO.`,
    previewBanner: 'STUDIO-ENTWURFSVORSCHAU — NICHT ÖFFENTLICH SICHTBAR',
    suggestedSequence: 'Empfohlene Reihenfolge',
    curatedSelectionHeading: 'Kuratierte Erlebnisse',
    curatedSelectionNote: (c) => `Eigenständige Regionen (${c}) — einzeln erlebbar oder im eigenen Tempo kombinierbar.`,
    durationLabel: 'Dauer',
    budgetLabel: 'Kosten',
    seasonLabel: 'Beste Zeit',
    practicalSummaryNote: 'Richtwerte je Erlebnis; Zeiten und Zugang richten sich nach der Saison.',
    editorialNoteHeading: 'Redaktioneller Hinweis',
    officialResourcesHeading: 'Offizielle Besucherinformationen',
    officialResourcesCaution:
      'Ein Schutzgebiets- oder Nationalparkstatus berechtigt nicht automatisch zum Angeln oder Jagen. Prüfen Sie aktuelle Genehmigungen, Schonzeiten und Zugangsregeln direkt bei der zuständigen Behörde.',
    officialResourcesNatureCaution:
      'Bergwetter, Wegbedingungen und Nationalparkregeln variieren je nach Saison. Prüfen Sie aktuelle Hinweise vor dem Aufbruch direkt bei den zuständigen Parkverwaltungen.',
    practicalNoteDisclaimer:
      'Zeitangaben, Euro-Richtwerte und saisonale Verfügbarkeit werden bei jeder Anfrage individuell bestätigt.',
    countLabel: (n) => `${n} Erlebnisse`,
  },
  es: {
    eyebrow: 'COLECCIÓN EDITORIAL',
    brandPromise: 'Acceso local privado',
    stopPrefix: 'PARADA',
    openDetails: 'Detalles',
    addToPlan: 'Añadir al plan',
    inPlan: 'En el plan',
    inquireExperience: 'Concierge',
    share: 'Compartir',
    copied: 'Copiado',
    exploreCountry: (c) => `Explorar ${c} en IDEMO`,
    backToExplore: 'Volver',
    loading: 'Cargando colección…',
    unpublishedTitle: 'Colección en revisión',
    unpublishedBody:
      'Esta colección es actualmente un borrador no publicado y estará disponible tras su aprobación editorial.',
    notFoundTitle: 'Colección no encontrada',
    notFoundBody: (c) => `No encontramos esta colección. Explora las recomendaciones publicadas de ${c} en IDEMO.`,
    previewBanner: 'VISTA PREVIA DE BORRADOR STUDIO — NO VISIBLE AL PÚBLICO',
    suggestedSequence: 'Secuencia sugerida',
    curatedSelectionHeading: 'Experiencias seleccionadas',
    curatedSelectionNote: (c) => `Enclaves en distintas regiones (${c}): descúbrelos por separado o combínalos a tu ritmo.`,
    durationLabel: 'Duración',
    budgetLabel: 'Coste',
    seasonLabel: 'Temporada',
    practicalSummaryNote: 'Valores orientativos por experiencia; horarios y acceso varían según la temporada.',
    editorialNoteHeading: 'Nota editorial',
    officialResourcesHeading: 'Recursos oficiales para visitantes',
    officialResourcesCaution:
      'El estatus de área protegida o parque nacional no autoriza automáticamente la pesca ni la caza. Verifique permisos vigentes, vedas y normas de acceso directamente con la autoridad gestora oficial.',
    officialResourcesNatureCaution:
      'La meteorología de montaña, el estado de los senderos y las normas de acceso a parques nacionales cambian según la estación. Verifique las condiciones vigentes con las autoridades oficiales antes de salir.',
    practicalNoteDisclaimer:
      'Duraciones, importes en euros y aperturas de temporada se confirman de forma personalizada en cada consulta.',
    countLabel: (n) => `${n} experiencias`,
  },
  ru: {
    eyebrow: 'РЕДАКЦИОННАЯ КОЛЛЕКЦИЯ',
    brandPromise: 'Локальный частный доступ',
    stopPrefix: 'ТОЧКА',
    openDetails: 'Подробнее',
    addToPlan: 'В план',
    inPlan: 'В плане',
    inquireExperience: 'Консьерж',
    share: 'Поделиться',
    copied: 'Скопировано',
    exploreCountry: (c) => `Открыть ${c} в IDEMO`,
    backToExplore: 'Назад',
    loading: 'Загрузка коллекции…',
    unpublishedTitle: 'Коллекция на проверке',
    unpublishedBody:
      'Эта коллекция находится в статусе неопубликованного черновика и станет доступна после редакционного подтверждения.',
    notFoundTitle: 'Коллекция не найдена',
    notFoundBody: (c) => `Мы не нашли эту коллекцию. Посмотрите опубликованные рекомендации (${c}) в IDEMO.`,
    previewBanner: 'ПРЕДПРОСМОТР ЧЕРНОВИКА STUDIO — НЕ ОПУБЛИКОВАНО ПУБЛИЧНО',
    suggestedSequence: 'Рекомендуемый порядок',
    curatedSelectionHeading: 'Кураторские впечатления',
    curatedSelectionNote: (c) => `Самобытные регионы (${c}) — посещайте отдельно или объединяйте в своём темпе.`,
    durationLabel: 'Время',
    budgetLabel: 'Бюджет',
    seasonLabel: 'Сезон',
    practicalSummaryNote: 'Ориентиры на одно впечатление; расписание и доступ зависят от сезона.',
    editorialNoteHeading: 'Примечание редакции',
    officialResourcesHeading: 'Официальные ресурсы для посетителей',
    officialResourcesCaution:
      'Статус охраняемой природной территории или национального парка не означает автоматического разрешения на рыбалку или охоту. Всегда уточняйте актуальные лицензии, сезонные ограничения и правила доступа напрямую у официального управляющего органа.',
    officialResourcesNatureCaution:
      'Погода в горах, состояние троп и правила посещения национальных парков зависят от сезона. Перед поездкой проверяйте актуальные условия на официальных ресурсах.',
    practicalNoteDisclaimer:
      'Ориентировочные сроки, бюджет в евро и сезонная доступность уточняются индивидуально при запросе.',
    countLabel: (n) => `${n} впечатлений`,
  },
  zh: {
    eyebrow: '编辑精选合集',
    brandPromise: '深度在地私享通道',
    stopPrefix: '第',
    openDetails: '详情',
    addToPlan: '加入行程',
    inPlan: '已加入行程',
    inquireExperience: '礼宾咨询',
    share: '分享',
    copied: '已复制',
    exploreCountry: (c) => `在 IDEMO 探索 ${c}`,
    backToExplore: '返回',
    loading: '正在加载合集…',
    unpublishedTitle: '合集审核中',
    unpublishedBody: '该精选合集目前为未发布草稿，将在编辑团队核实批准后向公众开放。',
    notFoundTitle: '未找到该合集',
    notFoundBody: (c) => `未找到对应的精选合集，欢迎在 IDEMO 浏览 ${c} 已发布的精选推荐。`,
    previewBanner: 'STUDIO 草稿预览 — 未公开发布',
    suggestedSequence: '建议游览顺序',
    curatedSelectionHeading: '精选体验一览',
    curatedSelectionNote: (c) => `以下体验分布于 ${c} 不同地区，可按个人节奏单独探访或自由组合。`,
    durationLabel: '时长',
    budgetLabel: '参考费用',
    seasonLabel: '最佳季节',
    practicalSummaryNote: '以上为单项参考区间，具体开放时间与接待安排随季节调整。',
    editorialNoteHeading: '编辑寄语',
    officialResourcesHeading: '官方访客资讯链接',
    officialResourcesCaution:
      '自然保护区或国家公园身份并不自动允许垂钓或狩猎活动。请务必直接向官方管理机构核实最新许可、禁渔/禁猎期及实地准入规定。',
    officialResourcesNatureCaution:
      '山区天气、步道开放状态与国家公园入园规定随季节变化。出发前请直接向官方管理机构核实最新通行与安全公告。',
    practicalNoteDisclaimer:
      '参考时长、欧元费用区间及季节性开放情况将在您提交礼宾咨询后逐一核实确认。',
    countLabel: (n) => `${n} 项精选体验`,
  },
};

export interface OfficialVisitorResourceLink {
  label: string;
  url: string;
  scope: Record<SupportedPlannerLang, string>;
}

export const VERIFIED_COLLECTION_OFFICIAL_RESOURCES: Record<
  string,
  OfficialVisitorResourceLink[]
> = {
  'EC-009': [
    {
      label: 'Ekološko društvo Gradac',
      url: 'https://rekagradac.org',
      scope: {
        en: 'Gradac Gorge fly-fishing conservation & permits',
        sr: 'Klisura reke Gradac — mušičarenje, zaštita i dozvole',
        hu: 'Gradac-szurdok — legyező horgászat, védelem és engedélyek',
        de: 'Gradac-Schlucht — Fliegenfischen, Schutz & Genehmigungen',
        es: 'Garganta del Gradac — pesca con mosca, conservación y permisos',
        ru: 'Ущелье Градац — нахлыст, охрана природы и разрешения',
        zh: '格拉达茨峡谷 — 飞蝇钓生态保护与许可信息',
      },
    },
    {
      label: 'JP Srbijašume',
      url: 'https://www.srbijasume.rs',
      scope: {
        en: 'State fishing waters & recreational permits (Central Serbia)',
        sr: 'Državne ribolovne vode i rekreativne dozvole (centralna Srbija)',
        hu: 'Állami horgászvizek és engedélyek (Közép-Szerbia)',
        de: 'Staatliche Fischgewässer & Angelgenehmigungen (Zentralserbien)',
        es: 'Aguas de pesca estatales y permisos recreativos (Serbia central)',
        ru: 'Государственные рыболовные воды и разрешения (Центральная Сербия)',
        zh: '塞尔维亚中部国有渔业水域与休闲垂钓许可',
      },
    },
    {
      label: 'JVP Vode Vojvodine',
      url: 'https://www.vodevojvodine.com',
      scope: {
        en: 'Vojvodina rivers, canals & recreational fishing permits',
        sr: 'Reke i kanali Vojvodine — rekreativne ribolovne dozvole',
        hu: 'Vajdasági folyók, csatornák és horgászengedélyek',
        de: 'Flüsse, Kanäle & Angelgenehmigungen in der Vojvodina',
        es: 'Ríos, canales y permisos de pesca recreativa en Vojvodina',
        ru: 'Реки, каналы Воеводины и лицензии на любительскую рыбалку',
        zh: '伏伊伏丁那河流、运河及休闲垂钓许可信息',
      },
    },
    {
      label: 'National Park Đerdap',
      url: 'https://npdjerdap.rs',
      scope: {
        en: 'Danube Iron Gates visitor rules & protected-area guidance',
        sr: 'Nacionalni park Đerdap — pravila posete i zaštite prirode',
        hu: 'Đerdap Nemzeti Park — látogatói és természetvédelmi szabályok',
        de: 'Nationalpark Đerdap — Besucherregeln & Schutzgebietshinweise',
        es: 'Parque Nacional Đerdap — normas de visita y conservación',
        ru: 'Национальный парк Джердап — правила посещения и охраны природы',
        zh: '杰尔达普国家公园 — 访客须知与保护区规定',
      },
    },
  ],
  'EC-010': [
    {
      label: 'JP Vojvodinašume',
      url: 'https://www.vojvodinasume.rs',
      scope: {
        en: 'Vojvodina forests, nature reserves & forestry management',
        sr: 'Šume Vojvodine, rezervati prirode i gazdovanje šumama',
        hu: 'Vajdasági erdők, természetvédelmi területek és erdőgazdálkodás',
        de: 'Wälder, Naturschutzgebiete & Forstwirtschaft der Vojvodina',
        es: 'Bosques, reservas naturales y gestión forestal de Vojvodina',
        ru: 'Леса, природные заповедники и лесное хозяйство Воеводины',
        zh: '伏伊伏丁那森林、自然保护区与林业管理机构',
      },
    },
    {
      label: 'JP Srbijašume',
      url: 'https://www.srbijasume.rs',
      scope: {
        en: 'Central & mountain Serbia forest estates & wildlife stewardship',
        sr: 'Šumska područja i očuvanje divljači u centralnoj Srbiji',
        hu: 'Közép-szerbiai erdőbirtokok és vadgazdálkodás',
        de: 'Waldgebiete & Wildtierpflege in Zentral- und Bergserbien',
        es: 'Bosques de montaña y gestión de fauna en Serbia central',
        ru: 'Лесные угодья и охрана дикой природы Центральной Сербии',
        zh: '塞尔维亚中部及山地森林保护与野生动物管理',
      },
    },
    {
      label: 'Lovački savez Srbije',
      url: 'https://lovackisavezsrbije.rs',
      scope: {
        en: 'Hunting Association of Serbia — heritage since 1896 & official rules',
        sr: 'Lovački savez Srbije — tradicija od 1896. i zvanični propisi',
        hu: 'Szerbiai Vadászszövetség — hagyomány 1896 óta és szabályzatok',
        de: 'Jagdverband Serbiens — Tradition seit 1896 & offizielle Regeln',
        es: 'Asociación de Caza de Serbia — tradición desde 1896 y normativa',
        ru: 'Охотничий союз Сербии — традиции с 1896 года и официальные правила',
        zh: '塞尔维亚狩猎协会 — 始于1896年的传统与官方规定',
      },
    },
    {
      label: 'National Park Tara',
      url: 'https://nptara.rs',
      scope: {
        en: 'Protected mountain forest visitor rules & wildlife conservation',
        sr: 'Nacionalni park Tara — pravila posete i zaštita šumskog sveta',
        hu: 'Tara Nemzeti Park — látogatói szabályok és természetvédelem',
        de: 'Nationalpark Tara — Schutzgebietsregeln & Wildtierschutz',
        es: 'Parque Nacional Tara — normas de visita y conservación forestal',
        ru: 'Национальный парк Тара — правила посещения и охрана лесной фауны',
        zh: '塔拉国家公园 — 山地森林访客须知与生态保护',
      },
    },
  ],
  'ME-EC-001': [
    {
      label: 'National Parks of Montenegro (NPCG)',
      url: 'https://nparkovi.me',
      scope: {
        en: 'Durmitor, Prokletije & Skadar Lake park entry, trails & safety notices',
        sr: 'Nacionalni parkovi Crne Gore — Durmitor, Prokletije i Skadarsko jezero',
        hu: 'Montenegró Nemzeti Parkjai — Durmitor, Prokletije és Skadari-tó szabályzat',
        de: 'Nationalparks Montenegros — Durmitor, Prokletije & Skutarisee Hinweise',
        es: 'Parques Nacionales de Montenegro — Durmitor, Prokletije y Lago Skadar',
        ru: 'Национальные парки Черногории — Дурмитор, Проклетие и Скадарское озеро',
        zh: '黑山国家公园管理局 — 杜米托尔、普罗克莱蒂耶与斯库台湖入园须知',
      },
    },
    {
      label: 'Nature Park Piva (Plužine)',
      url: 'https://parkpiva.com',
      scope: {
        en: 'Piva Lake canyon access, boat excursions & regional heritage guidance',
        sr: 'Park prirode Piva — Pivsko jezero, plovidba i kulturno nasleđe',
        hu: 'Piva Natúrpark — Piva-tó kanyon, hajózás és térségi információk',
        de: 'Naturpark Piva — Piva-See, Bootsfahrten & regionale Besucherinfos',
        es: 'Parque Natural Piva — lago Piva, paseos en barca y patrimonio local',
        ru: 'Природный парк Пива — Пивское озеро, прогулки и маршруты региона',
        zh: '皮瓦自然公园 — 皮瓦湖峡湾巡游与区域遗产导览信息',
      },
    },
    {
      label: 'Tourism Organization Pljevlja',
      url: 'https://pljevlja.travel',
      scope: {
        en: 'Meandri Ćehotine overlook access & Pljevlja cultural visitor guide',
        sr: 'Turistička organizacija Pljevlja — Meandri Ćehotine i kulturni vodič',
        hu: 'Pljevlja Turisztikai Szervezet — Ćehotina-kanyarulatok és látnivalók',
        de: 'Tourismusorganisation Pljevlja — Ćehotina-Mäander & Kulturguide',
        es: 'Organización de Turismo de Pljevlja — Meandros del Ćehotina y cultura',
        ru: 'Туристическая организация Плевли — меандры Чехотины и маршруты',
        zh: '普列夫利亚旅游局 — 切霍蒂纳河曲观景台与在地文化资讯',
      },
    },
    {
      label: 'National Tourism Organisation of Montenegro',
      url: 'https://www.montenegro.travel',
      scope: {
        en: 'Official seasonal travel advisories & northern Montenegro visitor resources',
        sr: 'Nacionalna turistička organizacija Crne Gore — zvanični sezonski vodič',
        hu: 'Montenegrói Nemzeti Turisztikai Szervezet — hivatalos utazási információk',
        de: 'Nationale Tourismusorganisation Montenegros — offizielle Reiseinfos',
        es: 'Organización Nacional de Turismo de Montenegro — guía oficial',
        ru: 'Национальная туристическая организация Черногории — официальный гид',
        zh: '黑山国家旅游局 — 官方季节性旅行资讯与北部目的地指南',
      },
    },
  ],
};

export function getOfficialResourcesForCollection(
  collection: EditorialCollection | null
): OfficialVisitorResourceLink[] {
  if (!collection) return [];
  const key = String(collection.id || '').trim().toUpperCase();
  if (VERIFIED_COLLECTION_OFFICIAL_RESOURCES[key]) {
    return VERIFIED_COLLECTION_OFFICIAL_RESOURCES[key];
  }
  const slug = String(collection.slug || '').trim().toLowerCase();
  if (slug === 'wild-waters') return VERIFIED_COLLECTION_OFFICIAL_RESOURCES['EC-009'];
  if (slug === 'forest-traditions') return VERIFIED_COLLECTION_OFFICIAL_RESOURCES['EC-010'];
  if (slug === 'beyond-the-adriatic') return VERIFIED_COLLECTION_OFFICIAL_RESOURCES['ME-EC-001'];
  return [];
}

export const EditorialCollectionViewer: React.FC<EditorialCollectionViewerProps> = ({
  collection,
  knownPillars,
  selectedCountryId = 'serbia',
  blockedAsUnpublished,
  isPreviewMode,
  isLoading,
  language,
  onChangeLanguage,
  allRecommendations,
  scheduledRecIds,
  onSelectRec,
  onInquireRec,
  onAddToPlanner,
  onOpenExplore,
}) => {
  const safeLang = normalizePlannerLang(language);
  const copy = VIEWER_COPY[safeLang] || VIEWER_COPY.en;
  const countryConfig = getCountryConfig(selectedCountryId);
  const countryDisplayName =
    countryConfig.name[safeLang] || countryConfig.name.en || countryConfig.nativeName;
  const languageOptions = React.useMemo(
    () => getLanguagesForCountry(selectedCountryId),
    [selectedCountryId]
  );

  const [shareCopied, setShareCopied] = useState(false);

  const orderedStops = React.useMemo(() => {
    if (!collection) return [];
    return getRecommendationsForCollection(collection, allRecommendations);
  }, [collection, allRecommendations]);

  const pillarLabels = React.useMemo(() => {
    if (!collection) return [];
    return getLocalizedPillarLabelsForCollection(collection, safeLang, knownPillars);
  }, [collection, safeLang, knownPillars]);

  const localizedTitle = collection ? getLocalizedCollectionTitle(collection, safeLang) : '';
  const localizedSubtitle = collection ? getLocalizedCollectionSubtitle(collection, safeLang) : '';
  const localizedIntro = collection ? getLocalizedCollectionIntroduction(collection, safeLang) : '';
  const localizedDuration = collection ? getLocalizedCollectionDuration(collection, safeLang) : '';
  const localizedBudget = collection ? getLocalizedCollectionBudget(collection, safeLang) : '';
  const localizedSeason = collection ? getLocalizedCollectionSeason(collection, safeLang) : '';
  const localizedScope = collection ? getLocalizedCollectionScope(collection, safeLang) : '';
  const localizedTakeaway = collection ? getLocalizedCollectionTakeaway(collection, safeLang) : '';
  const isOrderedJourney = collection?.presentationMode === 'ordered_journey';

  const resolvedHeroImage = React.useMemo(() => {
    if (!collection) return '';
    if (collection.heroImage) {
      return getOptimizedImageUrl(collection.heroImage);
    }
    const firstStop = orderedStops[0];
    return firstStop
      ? getApprovedPrimaryMedia(String(firstStop.id), firstStop.image, firstStop.mediaApproval ?? null)
      : '';
  }, [collection, orderedStops]);

  const handleShareCollection = async () => {
    if (!collection) return;
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://idemo.rs';
    const canonicalUrl = buildCanonicalCollectionUrl({
      origin,
      countryId: selectedCountryId,
      lang: safeLang,
      collectionSlugOrId: collection.slug || collection.id,
      includePreview: Boolean(collection.isPublished === false && isPreviewMode),
    });

    const shareText = `${localizedTitle}${localizedSubtitle ? `\n${localizedSubtitle}` : ''}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: localizedTitle,
          text: shareText,
          url: canonicalUrl,
        });
        return;
      } catch {
        // Fall through to clipboard copy if user dismissed or native share unavailable
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(canonicalUrl);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2400);
      }
    } catch {
      // Non-fatal clipboard failure
    }
  };

  return (
    <div
      data-testid="editorial-collection-viewer"
      className="flex-1 overflow-y-auto bg-[#FAF9F5] text-[#2D3025] pb-36 no-scrollbar"
    >
      {/* Compact Sticky IDEMO Masthead (single row only; language bar scrolls naturally with content) */}
      <div
        data-testid="collection-sticky-header"
        className="sticky top-0 z-20 bg-[#FAF9F5]/95 backdrop-blur-md border-b border-[#E5E3DB]"
      >
        <div className="px-3 min-[375px]:px-4 py-1.5 flex items-center justify-between gap-1.5 min-[375px]:gap-2 max-w-xl mx-auto">
          <button
            type="button"
            onClick={onOpenExplore}
            data-testid="collection-back-explore-btn"
            aria-label={copy.backToExplore}
            className="min-w-[44px] min-h-[44px] px-1.5 min-[375px]:px-2 -ml-1 inline-flex items-center justify-center gap-1.5 text-[12.5px] min-[390px]:text-[13px] font-sans font-semibold text-[#2D3025] hover:text-[#800020] cursor-pointer shrink-0"
          >
            <ArrowLeft size={16} className="shrink-0" />
            <span className="hidden min-[360px]:inline whitespace-nowrap">{copy.backToExplore}</span>
          </button>

          <IdemoCountryBrand
            countryId={selectedCountryId}
            variant="compact"
            testId="collection-brand-header"
          />

          {collection ? (
            <button
              type="button"
              onClick={handleShareCollection}
              data-testid="collection-share-btn"
              aria-label={copy.share}
              className="min-w-[44px] min-h-[44px] px-1.5 min-[375px]:px-2 -mr-1 inline-flex items-center justify-center gap-1.5 text-[11.5px] min-[390px]:text-[12px] font-sans font-semibold text-[#2D3025] hover:text-[#800020] cursor-pointer shrink-0"
            >
              {shareCopied ? (
                <>
                  <Check size={14} className="text-[#800020] shrink-0" />
                  <span className="hidden min-[360px]:inline text-[#800020] whitespace-nowrap">{copy.copied}</span>
                </>
              ) : (
                <>
                  <Share2 size={14} className="shrink-0" />
                  <span className="hidden min-[360px]:inline whitespace-nowrap">{copy.share}</span>
                </>
              )}
            </button>
          ) : (
            <div className="w-[44px]" />
          )}
        </div>
      </div>

      {/* Scrollable 7-Language Selector (naturally scrolls away so hero & title stay unobstructed) */}
      <div
        data-testid="collection-language-bar"
        className="px-5 pt-2.5 pb-1 max-w-xl mx-auto"
      >
        <div
          role="group"
          aria-label="Language"
          className="flex items-center justify-between gap-1 bg-white/90 border border-[#E5E3DB] rounded-full p-1"
        >
          {languageOptions.map((item) => {
            const active = safeLang === item.code;
            return (
              <button
                key={item.code}
                type="button"
                data-testid={`collection-lang-${item.code}`}
                onClick={() => onChangeLanguage(item.code)}
                className={`flex-1 min-h-[36px] px-1.5 rounded-full text-[11px] font-sans font-bold tracking-wider transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#800020] text-white'
                    : 'text-[#5C5E54] hover:text-[#2D3025]'
                }`}
              >
                {item.badge}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="px-6 py-20 text-center text-[14px] font-sans text-[#6C6A5D]">
          {copy.loading}
        </div>
      ) : !collection ? (
        <div className="px-6 py-16 max-w-md mx-auto text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#EFECE4] flex items-center justify-center text-[#800020]">
            <Compass size={22} />
          </div>
          <h1 className="font-serif text-[24px] font-bold text-[#2D3025] leading-snug">
            {blockedAsUnpublished ? copy.unpublishedTitle : copy.notFoundTitle}
          </h1>
          <p className="text-[14px] font-sans text-[#5C5E54] leading-relaxed">
            {blockedAsUnpublished ? copy.unpublishedBody : copy.notFoundBody(countryDisplayName)}
          </p>
          <button
            type="button"
            onClick={onOpenExplore}
            className="min-h-[48px] px-6 rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-sans font-semibold text-[14px] cursor-pointer"
          >
            {copy.exploreCountry(countryDisplayName)}
          </button>
        </div>
      ) : (
        <div className="px-5 pt-2.5 space-y-5 max-w-xl mx-auto">
          {collection.isPublished === false && isPreviewMode && (
            <div
              data-testid="collection-unpublished-preview-banner"
              className="rounded-xl border border-[#C5A059] bg-[#FDF8EC] px-3.5 py-2 text-[10.5px] font-sans font-bold uppercase tracking-wider text-[#6B4E16]"
            >
              {copy.previewBanner}
            </div>
          )}

          {/* Approved Hero Photograph (compact 16:9 proportion so collection title appears earlier on mobile) */}
          {resolvedHeroImage && (
            <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden bg-[#EFECE4] border border-[#E5E3DB] shadow-[0_6px_24px_rgba(45,48,37,0.08)]">
              <LazyImage
                src={resolvedHeroImage}
                alt={localizedTitle}
                containerClassName="w-full h-full"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/50 via-black/15 to-transparent pointer-events-none" />
              <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[#FAF9F5]">
                <span className="text-[10px] font-sans font-bold uppercase tracking-[0.2em] drop-shadow-xs">
                  {copy.brandPromise}
                </span>
                {orderedStops.length > 0 && (
                  <span className="text-[10px] font-sans font-bold uppercase tracking-[0.14em] bg-[#2D3025]/80 backdrop-blur-xs px-2.5 py-1 rounded-md">
                    {copy.countLabel(orderedStops.length)}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Editorial Header */}
          <header className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="w-5 h-[1.5px] bg-[#800020]" />
              <span className="text-[10px] font-sans font-extrabold uppercase tracking-[0.22em] text-[#800020]">
                {pillarLabels.length > 0
                  ? pillarLabels.map((p) => p.label).join(' · ')
                  : copy.eyebrow}
              </span>
            </div>

            <h1 className="font-serif text-[27px] sm:text-[31px] font-bold text-[#2D3025] leading-[1.15] tracking-[-0.01em]">
              {localizedTitle}
            </h1>

            {localizedSubtitle && (
              <p className="text-[14.5px] font-sans font-medium text-[#5C5E54] leading-snug">
                {localizedSubtitle}
              </p>
            )}

            {/* Simplified Practical Information Cards + Single Explanatory Line */}
            {(localizedDuration || localizedBudget || localizedSeason) && (
              <div className="space-y-1.5 pt-1">
                <div className="grid grid-cols-3 gap-2">
                  {localizedDuration && (
                    <div className="min-w-0 rounded-xl bg-white border border-[#E5E3DB] px-2.5 py-2.5">
                      <div className="flex items-center gap-1 text-[9px] font-sans font-bold uppercase tracking-[0.1em] text-[#6C6A5D]">
                        <Clock size={11} className="text-[#800020] shrink-0" />
                        <span className="truncate">{copy.durationLabel}</span>
                      </div>
                      <p className="mt-1 text-[12px] sm:text-[12.5px] font-sans font-semibold text-[#2D3025] leading-snug break-words">
                        {localizedDuration}
                      </p>
                    </div>
                  )}
                  {localizedBudget && (
                    <div className="min-w-0 rounded-xl bg-white border border-[#E5E3DB] px-2.5 py-2.5">
                      <div className="flex items-center gap-1 text-[9px] font-sans font-bold uppercase tracking-[0.1em] text-[#6C6A5D]">
                        <Wallet size={11} className="text-[#800020] shrink-0" />
                        <span className="truncate">{copy.budgetLabel}</span>
                      </div>
                      <p className="mt-1 text-[12px] sm:text-[12.5px] font-sans font-semibold text-[#2D3025] leading-snug break-words">
                        {localizedBudget}
                      </p>
                    </div>
                  )}
                  {localizedSeason && (
                    <div className="min-w-0 rounded-xl bg-white border border-[#E5E3DB] px-2.5 py-2.5">
                      <div className="flex items-center gap-1 text-[9px] font-sans font-bold uppercase tracking-[0.1em] text-[#6C6A5D]">
                        <Calendar size={11} className="text-[#800020] shrink-0" />
                        <span className="truncate">{copy.seasonLabel}</span>
                      </div>
                      <p className="mt-1 text-[12px] sm:text-[12.5px] font-sans font-semibold text-[#2D3025] leading-snug break-words">
                        {localizedSeason}
                      </p>
                    </div>
                  )}
                </div>
                <p className="text-[11.5px] font-sans text-[#6C6A5D] leading-snug px-0.5">
                  {copy.practicalSummaryNote}
                </p>
              </div>
            )}

            {localizedScope && (
              <div className="flex items-start gap-1.5 text-[12.5px] font-sans font-medium text-[#5C5E54] pt-0.5">
                <MapPin size={14} className="text-[#800020] shrink-0 mt-0.5" />
                <span>{localizedScope}</span>
              </div>
            )}

            {localizedIntro && (
              <div className="space-y-3 pt-1">
                {localizedIntro
                  .split(/\n\n+/)
                  .map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="text-[14.5px] font-sans text-[#2D3025]/90 leading-[1.65]"
                    >
                      {paragraph.trim()}
                    </p>
                  ))}
              </div>
            )}
          </header>

          {/* Curated Experiences / Suggested Sequence */}
          <section
            className="space-y-4 pt-1"
            aria-label={isOrderedJourney ? copy.suggestedSequence : copy.curatedSelectionHeading}
          >
            <div className="space-y-1">
              <h2 className="text-[11px] font-sans font-extrabold uppercase tracking-[0.22em] text-[#6C6A5D]">
                {isOrderedJourney ? copy.suggestedSequence : copy.curatedSelectionHeading}
              </h2>
              {!isOrderedJourney && (
                <p className="text-[12.5px] font-sans text-[#5C5E54] leading-snug">
                  {copy.curatedSelectionNote(countryDisplayName)}
                </p>
              )}
            </div>

            {orderedStops.map((rec, index) => {
              const title = getLocalizedPilotStopField(rec, 'title', safeLang) || rec.title;
              const location = getLocalizedPilotStopField(rec, 'location', safeLang) || rec.location;
              const shortDesc =
                getLocalizedPilotStopField(rec, 'shortDescription', safeLang) || rec.shortDescription;
              const hasLocalizedShortDesc = Boolean(
                safeLang !== 'en' && shortDesc && shortDesc !== rec.shortDescription
              );
              const rawDuration = getLocalizedValue(rec, 'duration', safeLang) || rec.duration;
              const duration = localizeDurationExpression(rawDuration, safeLang);
              const localizedCost = localizeIndicativeCost(rec.estimatedCost, safeLang);
              const rationale = getLocalizedCollectionStopRationale(collection, rec, safeLang, {
                allowEnglishFallback: safeLang === 'en' || !hasLocalizedShortDesc,
              });
              const imgUrl = getApprovedPrimaryMedia(String(rec.id), rec.image, rec.mediaApproval ?? null);
              const isInPlan = scheduledRecIds.has(String(rec.id));
              const badgeLabel = isOrderedJourney
                ? safeLang === 'zh'
                  ? `${copy.stopPrefix} ${index + 1} 站`
                  : `${copy.stopPrefix} ${index + 1}`
                : `${String(index + 1).padStart(2, '0')}`;

              return (
                <article
                  key={rec.id}
                  data-testid={`collection-stop-${rec.id}`}
                  className="bg-white border border-[#E5E3DB] rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(45,48,37,0.04)]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectRec(String(rec.id))}
                    className="w-full text-left cursor-pointer block"
                  >
                    <div className="relative w-full aspect-[16/10] bg-[#EFECE4] overflow-hidden">
                      <LazyImage
                        src={imgUrl}
                        fallbackSrc={rec.image}
                        alt={title}
                        containerClassName="w-full h-full"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 bg-[#2D3025]/90 text-[#FAF9F5] px-2.5 py-1 rounded-md text-[10px] font-sans font-bold uppercase tracking-widest">
                        {badgeLabel}
                      </span>
                    </div>
                    <div className="p-4 space-y-1.5">
                      <h3 className="font-serif text-[20px] font-bold text-[#2D3025] leading-snug">
                        {title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-sans font-medium text-[#6C6A5D]">
                        {location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} className="text-[#800020] shrink-0" />
                            <span>{location}</span>
                          </span>
                        )}
                        {duration && (
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} className="text-[#800020] shrink-0" />
                            <span>{duration}</span>
                          </span>
                        )}
                        {localizedCost && (
                          <span className="inline-flex items-center gap-1">
                            <Wallet size={12} className="text-[#800020] shrink-0" />
                            <span>{localizedCost}</span>
                          </span>
                        )}
                      </div>
                      {(rationale || shortDesc) && (
                        <p className="text-[13.5px] font-sans text-[#2D3025]/85 leading-relaxed pt-1">
                          {rationale || shortDesc}
                        </p>
                      )}
                    </div>
                  </button>

                  {/* Signature Experiences Action Hierarchy:
                      Details (discreet outline) · Add to Planner (oxblood outline) · Concierge (solid oxblood primary) */}
                  <div className="px-4 pb-4 pt-1 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid={`collection-details-${rec.id}`}
                      onClick={() => onSelectRec(String(rec.id))}
                      className="min-h-[44px] px-3.5 rounded-xl border border-[#2D3025]/20 bg-[#FAF9F5] hover:bg-[#EFECE4] text-[#2D3025] text-[12.5px] font-sans font-semibold cursor-pointer"
                    >
                      {copy.openDetails}
                    </button>
                    <button
                      type="button"
                      data-testid={`collection-planner-${rec.id}`}
                      onClick={() => onAddToPlanner(rec)}
                      className={`flex-1 min-w-[116px] min-h-[44px] px-3 rounded-xl border text-[12.5px] font-sans font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        isInPlan
                          ? 'border-[#800020] bg-[#800020]/10 text-[#800020]'
                          : 'border-[#800020] bg-white hover:bg-[#800020]/5 text-[#800020]'
                      }`}
                    >
                      {isInPlan ? <Check size={14} className="shrink-0" /> : <CalendarPlus size={14} className="shrink-0" />}
                      <span>{isInPlan ? copy.inPlan : copy.addToPlan}</span>
                    </button>
                    {onInquireRec && (
                      <button
                        type="button"
                        data-testid={`collection-inquire-${rec.id}`}
                        onClick={() => onInquireRec(String(rec.id))}
                        aria-label={`${copy.inquireExperience}: ${title}`}
                        className="flex-1 min-w-[112px] min-h-[44px] px-3.5 rounded-xl bg-[#800020] hover:bg-[#660019] text-white text-[12.5px] font-sans font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                      >
                        <MessageSquare size={14} className="shrink-0" />
                        <span>{copy.inquireExperience}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          {/* Closing Editorial Note */}
          {localizedTakeaway && (
            <aside className="rounded-2xl border border-[#E5E3DB] bg-white px-4 py-4 space-y-1.5">
              <h3 className="text-[10px] font-sans font-extrabold uppercase tracking-[0.2em] text-[#800020]">
                {copy.editorialNoteHeading}
              </h3>
              <p className="text-[13.5px] font-sans text-[#2D3025]/85 leading-relaxed">
                {localizedTakeaway}
              </p>
            </aside>
          )}

          {/* Discreet Verified Official Visitor Resources (for independent planning & regulatory verification) */}
          {(() => {
            const officialLinks = getOfficialResourcesForCollection(collection);
            if (officialLinks.length === 0) return null;
            return (
              <section
                data-testid="collection-official-resources"
                aria-label={copy.officialResourcesHeading}
                className="rounded-2xl border border-[#E5E3DB] bg-white px-4 py-4 space-y-3"
              >
                <div className="space-y-1">
                  <h3 className="text-[10px] font-sans font-extrabold uppercase tracking-[0.2em] text-[#800020]">
                    {copy.officialResourcesHeading}
                  </h3>
                  <p className="text-[12px] font-sans text-[#5C5E54] leading-relaxed">
                    {String(collection.id || '').trim().toUpperCase() === 'EC-009' ||
                    String(collection.id || '').trim().toUpperCase() === 'EC-010' ||
                    String(collection.slug || '').trim().toLowerCase() === 'wild-waters' ||
                    String(collection.slug || '').trim().toLowerCase() === 'forest-traditions'
                      ? copy.officialResourcesCaution
                      : copy.officialResourcesNatureCaution}
                  </p>
                </div>
                <ul className="divide-y divide-[#EFECE4]">
                  {officialLinks.map((res) => (
                    <li key={res.url}>
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] py-2.5 flex items-center justify-between gap-3 text-left group"
                      >
                        <div className="min-w-0">
                          <span className="block text-[13px] font-sans font-semibold text-[#2D3025] group-hover:text-[#800020] transition-colors">
                            {res.label}
                          </span>
                          <span className="block text-[11.5px] font-sans text-[#6C6A5D] leading-snug">
                            {res.scope[safeLang] || res.scope.en}
                          </span>
                        </div>
                        <ExternalLink
                          size={14}
                          className="text-[#800020] shrink-0 opacity-75 group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })()}

          {/* Bottom Share & Explore Actions */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleShareCollection}
              className="flex-1 min-h-[46px] px-4 rounded-xl border border-[#2D3025]/25 bg-white hover:bg-[#EFECE4] text-[#2D3025] text-[13px] font-sans font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {shareCopied ? <Check size={15} className="text-[#800020]" /> : <Share2 size={15} />}
              <span>{shareCopied ? copy.copied : copy.share}</span>
            </button>
            <button
              type="button"
              onClick={onOpenExplore}
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#2D3025] hover:bg-[#1E2019] text-[#FAF9F5] text-[13px] font-sans font-semibold cursor-pointer"
            >
              {copy.exploreCountry(countryDisplayName)}
            </button>
          </div>

          <p className="text-[11.5px] font-sans text-[#6C6A5D] text-center leading-relaxed pt-1">
            {copy.practicalNoteDisclaimer}
          </p>
        </div>
      )}
    </div>
  );
};
