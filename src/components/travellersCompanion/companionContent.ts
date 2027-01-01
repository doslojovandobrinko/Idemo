/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Visitor Handbook & Contextual Quick Help Shared Content Registry
 *
 * Single authoritative source of content for BOTH:
 *   A. Contextual Quick Help (compact bottom sheet — 15 exact feature topics)
 *   B. Illustrated Visitor Handbook (full-screen guide — 8 chapters + sub-topics)
 *
 * - Dynamic country support across all 8 canonical countries
 *   (RS, ME, HR, HU, ES, IT, GR, TR) plus automatic fallback for future countries.
 * - Zero Serbian landmark contamination on other countries.
 * - Lazy per-language locale code-splitting across all 7 IDEMO languages
 *   (en, sr, de, es, hu, ru, zh) with synchronous memory cache for zero-flicker open.
 */

import { getCountryConfig, normalizeCountryId, type CountryId } from '../../config/countries';
import type { HandbookLang, HandbookScreenshotSpec } from '../partnerAtelier/handbook/partnerHandbookContent';
import type {
  CompanionHelpContextId,
  CompanionInstructionalPageId,
  CompanionReturnDestination,
} from './companionContextMap';

export type CompanionLang = HandbookLang;
export type CompanionPilotLang = CompanionLang;

export const COMPANION_SUPPORTED_LANGS: readonly CompanionLang[] = [
  'en',
  'sr',
  'de',
  'es',
  'hu',
  'ru',
  'zh',
] as const;

export type CompanionPageId =
  | 'cover'
  | 'page_01'
  | 'page_02'
  | 'page_03'
  | 'page_04'
  | 'page_05'
  | 'page_06'
  | 'page_07'
  | 'page_08';

export const COMPANION_PAGE_ORDER: readonly CompanionPageId[] = [
  'cover',
  'page_01',
  'page_02',
  'page_03',
  'page_04',
  'page_05',
  'page_06',
  'page_07',
  'page_08',
] as const;

export const COMPANION_INSTRUCTIONAL_PAGES: readonly CompanionInstructionalPageId[] = [
  'page_01',
  'page_02',
  'page_03',
  'page_04',
  'page_05',
  'page_06',
  'page_07',
  'page_08',
] as const;

export type CompanionActionId =
  | 'start_exploring'
  | 'try_mood_orbit'
  | 'explore_experiences'
  | 'view_saved_places'
  | 'open_planner'
  | 'make_personal_request'
  | 'view_my_requests'
  | 'view_useful_tips';

export type CompanionStepIconId =
  | 'compass'
  | 'map-pin'
  | 'clock'
  | 'route'
  | 'sliders'
  | 'bookmark'
  | 'sparkles'
  | 'layers'
  | 'eye'
  | 'store'
  | 'key'
  | 'move'
  | 'maximize'
  | 'rotate'
  | 'send'
  | 'shield'
  | 'bell'
  | 'file-text'
  | 'check-circle'
  | 'book-open'
  | 'qr-code'
  | 'wifi-off'
  | 'calendar';

export interface CompanionStep {
  num: string;
  lead?: string;
  text: string;
}

export interface CompanionTopicInstruction {
  num: '1' | '2' | '3';
  icon: CompanionStepIconId;
  /** Concise actionable heading shown in Quick Help (A) and as bold title in Full Handbook (B). */
  heading: string;
  /** Short supporting explanation shown beneath the heading in Full Handbook (B). */
  detail: string;
}

export interface CompanionTopicContent {
  id: CompanionHelpContextId;
  chapterId: CompanionInstructionalPageId;
  /** Compact label used in chapter sub-topic switcher & Contents drawer. */
  subTabLabel: string;
  /** Feature-specific editorial serif title. */
  title: string;
  /** One short italic benefit statement. */
  benefit: string;
  /** Up to three concise primary instructions shared across A and B. */
  instructions: readonly CompanionTopicInstruction[];
  /** Preserved practical note or essential privacy/coordination reminder. */
  note?: string;
}

export interface CompanionPageContent {
  id: CompanionInstructionalPageId;
  number: string;
  plaque: string;
  title: string;
  steps: readonly CompanionStep[];
  note?: string;
  actionId: CompanionActionId;
  actionLabel: string;
  screenshot?: HandbookScreenshotSpec;
}

export interface CompanionPersonalRequestCopy {
  plaque: string;
  title: string;
  privacyReminder: string;
  actionLabel: string;
  unavailableIntro: string;
  unavailableSteps: readonly CompanionStep[];
  unavailableNote: string;
  unavailableActionLabel: string;
  savedRequestsActionLabel: string;
}

export interface CompanionHandbookUiCopy {
  kicker: string;
  gotIt: string;
  allTopics: string;
  closeAria: string;
  backAria: string;
  contentsAria: string;
  dragToDismissAria: string;
  chapterTabs: Record<CompanionInstructionalPageId, string>;
  returnLabels: Record<CompanionReturnDestination, string>;
}

export interface CompanionDictionary {
  lang: CompanionPilotLang;
  title: string;
  subtitle: string;
  coverCta: string;
  controls: {
    dialogAria: string;
    contents: string;
    close: string;
    previousPage: string;
    nextPage: string;
    reducedMotionOn: string;
    reducedMotionOff: string;
    reducedMotionAria: string;
    coverCounter: string;
    pageOf: (pageNum: number, total: number) => string;
  };
  labels: {
    contentsTitle: string;
    contentsSubtitle: string;
    coverEntry: string;
    pilotFallbackBanner?: string;
  };
  moodDemo: {
    replayLabel: string;
    modeHintMove: string;
    modeHintResize: string;
    modeHintRotate: string;
    modeHintApply: string;
    appliedFeedback: string;
  };
  personalRequests: CompanionPersonalRequestCopy;
  pages: Record<CompanionInstructionalPageId, CompanionPageContent>;
  handbookUi: CompanionHandbookUiCopy;
  topics: Record<CompanionHelpContextId, CompanionTopicContent>;
}

/**
 * Lightweight 7-language Home invitation & Profile link copy (zero locale chunk fetch needed).
 * Preserves the Creator-approved "1-minute guide" invitation across all 7 languages.
 */
export interface CompanionInvitationCopy {
  title: string;
  handbookKicker: string;
  invitation: string;
  profileLinkLabel: string;
  openAria: string;
  gotIt: string;
  allTopics: string;
}

const INVITATION_BY_LANG: Record<HandbookLang, CompanionInvitationCopy> = {
  en: {
    title: 'The Traveller’s Companion',
    handbookKicker: 'VISITOR HANDBOOK',
    invitation: 'New to IDEMO? Open the 1-minute guide.',
    profileLinkLabel: 'The Traveller’s Companion · 1-minute guide',
    openAria: 'Open The Traveller’s Companion pocket guide',
    gotIt: 'Got it',
    allTopics: 'All topics',
  },
  sr: {
    title: 'Putnički vodič',
    handbookKicker: 'VODIČ ZA POSETIOCE',
    invitation: 'Prvi put koristite IDEMO? Otvorite vodič za jedan minut.',
    profileLinkLabel: 'Putnički vodič · Vodič za jedan minut',
    openAria: 'Otvori Putnički vodič',
    gotIt: 'Razumem',
    allTopics: 'Sve teme',
  },
  de: {
    title: 'Reisebegleiter',
    handbookKicker: 'BESUCHERHANDBUCH',
    invitation: 'Neu bei IDEMO? Öffnen Sie die 1-Minuten-Anleitung.',
    profileLinkLabel: 'Reisebegleiter · 1-Minuten-Anleitung',
    openAria: 'Reisebegleiter öffnen',
    gotIt: 'Verstanden',
    allTopics: 'Alle Themen',
  },
  es: {
    title: 'Guía del Viajero',
    handbookKicker: 'MANUAL DEL VISITANTE',
    invitation: '¿Nuevo en IDEMO? Abre la guía de 1 minuto.',
    profileLinkLabel: 'Guía del Viajero · Guía de 1 minuto',
    openAria: 'Abrir la Guía del Viajero',
    gotIt: 'Entendido',
    allTopics: 'Todos los temas',
  },
  hu: {
    title: 'Utazói Kísérő',
    handbookKicker: 'LÁTOGATÓI KÉZIKÖNYV',
    invitation: 'Új az IDEMO-ban? Nyissa meg az 1 perces útmutatót.',
    profileLinkLabel: 'Utazói Kísérő · 1 perces útmutató',
    openAria: 'Utazói Kísérő megnyitása',
    gotIt: 'Értem',
    allTopics: 'Összes téma',
  },
  ru: {
    title: 'Спутник путешественника',
    handbookKicker: 'СПРАВОЧНИК ГОСТЯ',
    invitation: 'Впервые в IDEMO? Откройте 1-минутный гид.',
    profileLinkLabel: 'Спутник путешественника · 1-минутный гид',
    openAria: 'Открыть Спутник путешественника',
    gotIt: 'Понятно',
    allTopics: 'Все темы',
  },
  zh: {
    title: '旅人随行手册',
    handbookKicker: '访客指南',
    invitation: '初次使用 IDEMO？打开一分钟使用指南。',
    profileLinkLabel: '旅人随行手册 · 一分钟使用指南',
    openAria: '打开旅人随行手册',
    gotIt: '知道了',
    allTopics: '全部主题',
  },
};

export function normalizeCompanionUiLang(language?: string | null): HandbookLang {
  const code = (language || 'en').toLowerCase().slice(0, 2);
  if (
    code === 'sr' ||
    code === 'de' ||
    code === 'es' ||
    code === 'hu' ||
    code === 'ru' ||
    code === 'zh'
  ) {
    return code;
  }
  return 'en';
}

export function resolveCompanionPilotLang(language?: string | null): CompanionLang {
  return normalizeCompanionUiLang(language);
}

export function getCompanionInvitationCopy(language?: string | null): CompanionInvitationCopy {
  const uiLang = normalizeCompanionUiLang(language);
  return INVITATION_BY_LANG[uiLang] || INVITATION_BY_LANG.en;
}

export interface CountryPersonalRequestExample {
  imageSrc: string;
  imageAlt: string;
  locationCaption: string;
  quote: string;
  countryName: string;
}

type CanonicalEightCountrySlug =
  | 'serbia'
  | 'montenegro'
  | 'croatia'
  | 'hungary'
  | 'spain'
  | 'italy'
  | 'greece'
  | 'turkey';

const PAGE06_EXAMPLES: Record<
  CanonicalEightCountrySlug,
  Record<CompanionLang, { caption: string; quote: string }>
> = {
  serbia: {
    en: {
      caption: 'Belgrade · Kalemegdan',
      quote: '“We’d like a local guide for a walk around Kalemegdan and old Belgrade. Four guests, 14 May, in English.”',
    },
    sr: {
      caption: 'Beograd · Kalemegdan',
      quote: '„Želeli bismo lokalnog vodiča za šetnju Kalemegdanom i starim Beogradom. Četiri gosta, 14. maj, na srpskom.“',
    },
    de: {
      caption: 'Belgrad · Kalemegdan',
      quote: '„Wir suchen einen lokalen Guide für einen Rundgang durch Kalemegdan und Alt-Belgrad. Vier Gäste, 14. Mai, auf Deutsch.“',
    },
    es: {
      caption: 'Belgrado · Kalemegdan',
      quote: '«Buscamos un guía local para recorrer Kalemegdan y el viejo Belgrado. Cuatro personas, 14 de mayo, en español.»',
    },
    hu: {
      caption: 'Belgrád · Kalemegdan',
      quote: '„Helyi idegenvezetőt keresünk sétára a Kalemegdan és Ó-Belgrád környékén. Négy vendég, május 14., magyarul.”',
    },
    ru: {
      caption: 'Белград · Калемегдан',
      quote: '«Ищем местного гида для прогулки по Калемегдану и старому Белграду. Четыре гостя, 14 мая, на русском.»',
    },
    zh: {
      caption: '贝尔格莱德 · 卡莱梅格丹',
      quote: '“我们想请一位当地向导带游卡莱梅格丹与老贝尔格莱德。四位客人，5月14日，中文讲解。”',
    },
  },
  montenegro: {
    en: {
      caption: 'Perast · Boka Bay',
      quote: '“We’d like a local guide for a calm morning in Perast and Boka Bay. Two guests, 18 June, in English.”',
    },
    sr: {
      caption: 'Perast · Boka Kotorska',
      quote: '„Tražimo lokalnog vodiča za mirno jutro u Perastu i Boki Kotorskoj. Dva gosta, 18. jun, na srpskom.“',
    },
    de: {
      caption: 'Perast · Bucht von Kotor',
      quote: '„Wir suchen einen lokalen Guide für einen ruhigen Morgen in Perast und der Bucht von Kotor. Zwei Gäste, 18. Juni, auf Deutsch.“',
    },
    es: {
      caption: 'Perast · Bahía de Boka',
      quote: '«Buscamos un guía local para una mañana tranquila en Perast y la bahía de Boka. Dos personas, 18 de junio, en español.»',
    },
    hu: {
      caption: 'Perast · Kotori-öböl',
      quote: '„Helyi vezetőt keresünk nyugodt reggeli sétához Perastban és a Kotori-öbölben. Két vendég, június 18., magyarul.”',
    },
    ru: {
      caption: 'Пераст · Бока-Которская',
      quote: '«Ищем местного гида для спокойного утра в Перасте и Бока-Которском заливе. Два гостя, 18 июня, на русском.»',
    },
    zh: {
      caption: '佩拉斯特 · 科托尔湾',
      quote: '“我们想请当地向导陪伴悠闲游览佩拉斯特与科托尔湾的清晨。两位客人，6月18日，中文讲解。”',
    },
  },
  croatia: {
    en: {
      caption: 'Dubrovnik · Old Town',
      quote: '“We’d like a local guide for a walk through Dubrovnik Old Town. Six guests, 3 October, in English.”',
    },
    sr: {
      caption: 'Dubrovnik · Stari grad',
      quote: '„Želeli bismo lokalnog vodiča za šetnju Starim gradom u Dubrovniku. Šest gostiju, 3. oktobar, na srpskom.“',
    },
    de: {
      caption: 'Dubrovnik · Altstadt',
      quote: '„Wir suchen einen lokalen Guide für einen Rundgang durch die Altstadt von Dubrovnik. Sechs Gäste, 3. Oktober, auf Deutsch.“',
    },
    es: {
      caption: 'Dubrovnik · Casco Antiguo',
      quote: '«Buscamos un guía local para caminar por el casco antiguo de Dubrovnik. Seis personas, 3 de octubre, en español.»',
    },
    hu: {
      caption: 'Dubrovnik · Óváros',
      quote: '„Helyi idegenvezetőt keresünk sétára Dubrovnik óvárosában. Hat vendég, október 3., magyarul.”',
    },
    ru: {
      caption: 'Дубровник · Старый город',
      quote: '«Ищем местного гида для прогулки по Старому городу Дубровника. Шесть гостей, 3 октября, на русском.»',
    },
    zh: {
      caption: '杜布罗夫尼克 · 老城',
      quote: '“我们想请当地向导带游杜布罗夫尼克老城步行导览。六位客人，10月3日，中文讲解。”',
    },
  },
  hungary: {
    en: {
      caption: 'Budapest · Danube',
      quote: '“We’d like a local guide for an afternoon walk along the Danube in Budapest. Four guests, 10 October, in English.”',
    },
    sr: {
      caption: 'Budimpešta · Dunav',
      quote: '„Tražimo lokalnog vodiča za popodnevnu šetnju duž Dunava u Budimpešti. Četiri gosta, 10. oktobar, na srpskom.“',
    },
    de: {
      caption: 'Budapest · Donau',
      quote: '„Wir suchen einen lokalen Guide für einen Nachmittagsspaziergang an der Donau in Budapest. Vier Gäste, 10. Oktober, auf Deutsch.“',
    },
    es: {
      caption: 'Budapest · Danubio',
      quote: '«Buscamos un guía local para un paseo vespertino junto al Danubio en Budapest. Cuatro personas, 10 de octubre, en español.»',
    },
    hu: {
      caption: 'Budapest · Duna-part',
      quote: '„Helyi idegenvezetőt keresünk délutáni sétához a budapesti Duna-parton. Négy vendég, október 10., magyarul.”',
    },
    ru: {
      caption: 'Будапешт · Дунай',
      quote: '«Ищем местного гида для дневной прогулки вдоль Дуная в Будапеште. Четыре гостя, 10 октября, на русском.»',
    },
    zh: {
      caption: '布达佩斯 · 多瑙河畔',
      quote: '“我们想请当地向导陪同午后漫步布达佩斯多瑙河畔。四位客人，10月10日，中文讲解。”',
    },
  },
  spain: {
    en: {
      caption: 'Seville · Santa Cruz',
      quote: '“We’d like a local guide for a morning walk through Seville’s Santa Cruz courtyards. Two guests, 22 April, in English.”',
    },
    sr: {
      caption: 'Sevilja · Santa Kruz',
      quote: '„Želeli bismo lokalnog vodiča za jutarnju šetnju kroz dvorišta četvrti Santa Kruz u Sevilji. Dva gosta, 22. april, na srpskom.“',
    },
    de: {
      caption: 'Sevilla · Santa Cruz',
      quote: '„Wir suchen einen lokalen Guide für einen Morgenspaziergang durch die Innenhöfe von Santa Cruz in Sevilla. Zwei Gäste, 22. April, auf Deutsch.“',
    },
    es: {
      caption: 'Sevilla · Santa Cruz',
      quote: '«Buscamos un guía local para un paseo matutino por los patios de Santa Cruz en Sevilla. Dos personas, 22 de abril, en español.»',
    },
    hu: {
      caption: 'Sevilla · Santa Cruz',
      quote: '„Helyi vezetőt keresünk reggeli sétához a sevillai Santa Cruz negyed belső udvaraiban. Két vendég, április 22., magyarul.”',
    },
    ru: {
      caption: 'Севилья · Санта-Крус',
      quote: '«Ищем местного гида для утренней прогулки по дворикам квартала Санта-Крус в Севилье. Два гостя, 22 апреля, на русском.»',
    },
    zh: {
      caption: '塞维利亚 · 圣克鲁斯区',
      quote: '“我们想请当地向导陪同清晨漫步塞维利亚圣克鲁斯街区庭院。两位客人，4月22日，中文讲解。”',
    },
  },
  italy: {
    en: {
      caption: 'Rome · Trastevere',
      quote: '“We’d like a local guide for a late-afternoon walk through quiet alleys in Trastevere. Three guests, 9 May, in English.”',
    },
    sr: {
      caption: 'Rim · Trastevere',
      quote: '„Tražimo lokalnog vodiča za kasnopopodnevnu šetnju mirnim ulicama Trasteverea. Tri gosta, 9. maj, na srpskom.“',
    },
    de: {
      caption: 'Rom · Trastevere',
      quote: '„Wir suchen einen lokalen Guide für einen späten Nachmittagsspaziergang durch die ruhigen Gassen von Trastevere. Drei Gäste, 9. Mai, auf Deutsch.“',
    },
    es: {
      caption: 'Roma · Trastevere',
      quote: '«Buscamos un guía local para un paseo al atardecer por las callejuelas tranquilas de Trastevere. Tres personas, 9 de mayo, en español.»',
    },
    hu: {
      caption: 'Róma · Trastevere',
      quote: '„Helyi idegenvezetőt keresünk késő délutáni sétához a római Trastevere csendes utcáin. Három vendég, május 9., magyarul.”',
    },
    ru: {
      caption: 'Рим · Трастевере',
      quote: '«Ищем местного гида для вечерней прогулки по тихим улочкам Трастевере в Риме. Три гостя, 9 мая, на русском.»',
    },
    zh: {
      caption: '罗马 · 特拉斯提弗列',
      quote: '“我们想请当地向导陪同傍晚漫步罗马特拉斯提弗列的宁静小巷。三位客人，5月9日，中文讲解。”',
    },
  },
  greece: {
    en: {
      caption: 'Athens · Plaka & Anafiotika',
      quote: '“We’d like a local guide for an early walk through Plaka and Anafiotika. Four guests, 6 June, in English.”',
    },
    sr: {
      caption: 'Atina · Plaka i Anafiotika',
      quote: '„Želeli bismo lokalnog vodiča za jutarnju šetnju kroz Plaku i Anafiotiku u Atini. Četiri gosta, 6. jun, na srpskom.“',
    },
    de: {
      caption: 'Athen · Plaka & Anafiotika',
      quote: '„Wir suchen einen lokalen Guide für einen frühen Rundgang durch Plaka und Anafiotika in Athen. Vier Gäste, 6. Juni, auf Deutsch.“',
    },
    es: {
      caption: 'Atenas · Plaka y Anafiotika',
      quote: '«Buscamos un guía local para un paseo temprano por Plaka y Anafiotika en Atenas. Cuatro personas, 6 de junio, en español.»',
    },
    hu: {
      caption: 'Athén · Plaka és Anafiotika',
      quote: '„Helyi vezetőt keresünk reggeli sétához az athéni Plaka és Anafiotika negyedben. Négy vendég, június 6., magyarul.”',
    },
    ru: {
      caption: 'Афины · Плака и Анафиотика',
      quote: '«Ищем местного гида для утренней прогулки по районам Плака и Анафиотика в Афинах. Четыре гостя, 6 июня, на русском.»',
    },
    zh: {
      caption: '雅典 · 普拉卡与阿纳菲奥提卡',
      quote: '“我们想请当地向导陪同清晨游览雅典普拉卡与阿纳菲奥提卡老街。四位客人，6月6日，中文讲解。”',
    },
  },
  turkey: {
    en: {
      caption: 'Istanbul · Sultanahmet & Bosphorus',
      quote: '“We’d like a local guide for a morning walk through Sultanahmet and along the Bosphorus. Four guests, 12 October, in English.”',
    },
    sr: {
      caption: 'Istanbul · Sultanahmet i Bosfor',
      quote: '„Tražimo lokalnog vodiča za jutarnju šetnju kroz Sultanahmet i duž Bosfora. Četiri gosta, 12. oktobar, na srpskom.“',
    },
    de: {
      caption: 'Istanbul · Sultanahmet & Bosporus',
      quote: '„Wir suchen einen lokalen Guide für einen Morgenspaziergang durch Sultanahmet und am Bosporus. Vier Gäste, 12. Oktober, auf Deutsch.“',
    },
    es: {
      caption: 'Estambul · Sultanahmet y Bósforo',
      quote: '«Buscamos un guía local para un paseo matutino por Sultanahmet y el Bósforo. Cuatro personas, 12 de octubre, en español.»',
    },
    hu: {
      caption: 'Isztambul · Sultanahmet és Boszporusz',
      quote: '„Helyi idegenvezetőt keresünk reggeli sétához Sultanahmetben és a Boszporusz partján. Négy vendég, október 12., magyarul.”',
    },
    ru: {
      caption: 'Стамбул · Султанахмет и Босфор',
      quote: '«Ищем местного гида для утренней прогулки по Султанахмету и вдоль Босфора. Четыре гостя, 12 октября, на русском.»',
    },
    zh: {
      caption: '伊斯坦布尔 · 苏丹阿合麦特与博斯普鲁斯',
      quote: '“我们想请当地向导陪同清晨漫步苏丹阿合麦特与博斯普鲁斯海峡沿岸。四位客人，10月12日，中文讲解。”',
    },
  },
};

function buildFallbackQuote(countryName: string, lang: CompanionLang): string {
  switch (lang) {
    case 'sr':
      return `„Želeli bismo lokalnog vodiča za privatnu šetnju (${countryName}). Četiri gosta, 14. maj, na srpskom.“`;
    case 'de':
      return `„Wir suchen einen lokalen Guide für einen privaten Rundgang (${countryName}). Vier Gäste, 14. Mai, auf Deutsch.“`;
    case 'es':
      return `«Buscamos un guía local para un paseo privado en ${countryName}. Cuatro personas, 14 de mayo, en español.»`;
    case 'hu':
      return `„Helyi vezetőt keresünk privát sétához (${countryName}). Négy vendég, május 14., magyarul.”`;
    case 'ru':
      return `«Ищем местного гида для приватной прогулки (${countryName}). Четыре гостя, 14 мая, на русском.»`;
    case 'zh':
      return `“我们想在${countryName}预约一位当地向导进行私人步行导览。四位客人，5月14日，中文讲解。”`;
    default:
      return `“We’d like a local guide for a private walking tour in ${countryName}. Four guests, 14 May, in English.”`;
  }
}

const UNIVERSAL_PAGE06_ART = '/assets/companion/illustrations/06_personal_requests.webp';

/**
 * Strictly country-isolated sample Personal Request copy for Chapter 06.
 * Covers all 8 canonical countries (RS, ME, HR, HU, ES, IT, GR, TR) across all 7 languages
 * plus dynamic country-name fallback for future countries. Always pairs with the universal
 * European watercolour illustration so ES/IT/GR/TR never suffer empty wheelImage paths
 * and Serbian landmarks never leak into another country.
 */
export function getCountryPersonalRequestExample(
  countryId: CountryId | string | undefined,
  lang: CompanionLang
): CountryPersonalRequestExample {
  const rawSlug = String(countryId || '')
    .trim()
    .toLowerCase();
  const knownSlug = (rawSlug in PAGE06_EXAMPLES
    ? rawSlug
    : normalizeCountryId(countryId)) as CanonicalEightCountrySlug | string;

  const cfg = getCountryConfig(normalizeCountryId(countryId));
  const rawName = cfg.name[lang] || cfg.name.en || cfg.nativeName;
  const countryName =
    rawName.length > 1 && lang !== 'zh'
      ? rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase()
      : rawName;

  const known = PAGE06_EXAMPLES[knownSlug as CanonicalEightCountrySlug];
  if (known) {
    const localized = known[lang] || known.en;
    return {
      imageSrc: UNIVERSAL_PAGE06_ART,
      imageAlt: localized.caption,
      locationCaption: localized.caption,
      quote: localized.quote,
      countryName,
    };
  }

  return {
    imageSrc: UNIVERSAL_PAGE06_ART,
    imageAlt: countryName,
    locationCaption: countryName,
    quote: buildFallbackQuote(countryName, lang),
    countryName,
  };
}

const cachedDicts: Partial<Record<CompanionLang, CompanionDictionary>> = {};

/**
 * Returns the cached dictionary synchronously if already loaded (enables 0ms zero-flicker Quick Help).
 */
export function getCachedCompanionDictionary(
  language?: string | null
): CompanionDictionary | null {
  const target = resolveCompanionPilotLang(language);
  return cachedDicts[target] || null;
}

/**
 * Loads ONLY the selected language module on demand via Vite code-splitting.
 * Zero eager multi-language inflation on initial app load.
 */
export async function loadCompanionDictionary(
  language?: string | null
): Promise<CompanionDictionary> {
  const target = resolveCompanionPilotLang(language);
  const cached = cachedDicts[target];
  if (cached) return cached;

  let mod: { default: CompanionDictionary };
  switch (target) {
    case 'sr':
      mod = await import('./locales/sr');
      break;
    case 'de':
      mod = await import('./locales/de');
      break;
    case 'es':
      mod = await import('./locales/es');
      break;
    case 'hu':
      mod = await import('./locales/hu');
      break;
    case 'ru':
      mod = await import('./locales/ru');
      break;
    case 'zh':
      mod = await import('./locales/zh');
      break;
    default:
      mod = await import('./locales/en');
      break;
  }

  cachedDicts[target] = mod.default;
  return mod.default;
}
