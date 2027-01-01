/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Central Contextual Assistance Mapping Registry
 *
 * Single authoritative map connecting every visitor-facing functional context
 * (15 topics across 17 help-button mounts) to its exact chapter in the
 * Visitor Handbook (Chapters 01–08), its context-sensitive return destination,
 * and accessible screen-reader labels across all 7 IDEMO languages.
 *
 * Strictly lightweight (~4 kB): NEVER imports the reader or locale manuscripts.
 */

import type { CompanionLang, CompanionPageId } from './companionContent';

export type CompanionInstructionalPageId = Exclude<CompanionPageId, 'cover'>;

export type CompanionHelpContextId =
  | 'home_discovery'
  | 'mood_orbit'
  | 'explore_filters'
  | 'editorial_collections'
  | 'recommendation_details'
  | 'made_in_country'
  | 'private_openings'
  | 'saved_places'
  | 'my_planner'
  | 'time_boxed_planner'
  | 'personal_requests'
  | 'received_proposals'
  | 'useful_tips'
  | 'travel_pass'
  | 'low_signal';

export type CompanionReturnDestination =
  | 'home'
  | 'explore'
  | 'recommendations'
  | 'planner'
  | 'profile'
  | 'previous';

export interface CompanionHelpContextEntry {
  id: CompanionHelpContextId;
  pageId: CompanionInstructionalPageId;
  pageNumber: string;
  defaultReturnDestination: CompanionReturnDestination;
  ariaLabel: Record<CompanionLang, string>;
}

export const COMPANION_HELP_CONTEXT_MAP: Record<
  CompanionHelpContextId,
  CompanionHelpContextEntry
> = {
  home_discovery: {
    id: 'home_discovery',
    pageId: 'page_01',
    pageNumber: '01',
    defaultReturnDestination: 'home',
    ariaLabel: {
      en: 'Help with Home and Curators’ Picks',
      sr: 'Pomoć za Početnu i izbor kustosa',
      de: 'Hilfe zu Start und Tipps der Kuratoren',
      es: 'Ayuda sobre Inicio y Selección de curadores',
      hu: 'Súgó a Kezdőlaphoz és a Kurátorok ajánlásához',
      ru: 'Помощь по разделу Главная и выбор кураторов',
      zh: '首页与策展精选帮助',
    },
  },
  mood_orbit: {
    id: 'mood_orbit',
    pageId: 'page_02',
    pageNumber: '02',
    defaultReturnDestination: 'profile',
    ariaLabel: {
      en: 'Help with Mood Orbit',
      sr: 'Pomoć za Mood Orbit',
      de: 'Hilfe zu Mood Orbit',
      es: 'Ayuda sobre Mood Orbit',
      hu: 'Súgó a Mood Orbithoz',
      ru: 'Помощь по Mood Orbit',
      zh: 'Mood Orbit 使用帮助',
    },
  },
  explore_filters: {
    id: 'explore_filters',
    pageId: 'page_03',
    pageNumber: '03',
    defaultReturnDestination: 'explore',
    ariaLabel: {
      en: 'Help with Explore and filters',
      sr: 'Pomoć za Istraživanje i filtere',
      de: 'Hilfe zu Entdecken und Filtern',
      es: 'Ayuda sobre Explorar y filtros',
      hu: 'Súgó a Felfedezéshez és szűrőkhöz',
      ru: 'Помощь по поиску и фильтрам',
      zh: '探索与筛选帮助',
    },
  },
  editorial_collections: {
    id: 'editorial_collections',
    pageId: 'page_03',
    pageNumber: '03',
    defaultReturnDestination: 'explore',
    ariaLabel: {
      en: 'Help with Editorial Collections',
      sr: 'Pomoć za uredničke kolekcije',
      de: 'Hilfe zu redaktionellen Sammlungen',
      es: 'Ayuda sobre colecciones editoriales',
      hu: 'Súgó a szerkesztett gyűjteményekhez',
      ru: 'Помощь по редакционным подборкам',
      zh: '精选合集帮助',
    },
  },
  recommendation_details: {
    id: 'recommendation_details',
    pageId: 'page_03',
    pageNumber: '03',
    defaultReturnDestination: 'recommendations',
    ariaLabel: {
      en: 'Help with experience details',
      sr: 'Pomoć za detalje iskustva',
      de: 'Hilfe zu Erlebnisdetails',
      es: 'Ayuda sobre detalles de la experiencia',
      hu: 'Súgó az élmény részleteihez',
      ru: 'Помощь по карточке впечатления',
      zh: '体验详情帮助',
    },
  },
  made_in_country: {
    id: 'made_in_country',
    pageId: 'page_03',
    pageNumber: '03',
    defaultReturnDestination: 'explore',
    ariaLabel: {
      en: 'Help with local artisans and makers',
      sr: 'Pomoć za lokalne stvaraoce',
      de: 'Hilfe zu lokalen Machern',
      es: 'Ayuda sobre artesanos locales',
      hu: 'Súgó a helyi alkotókhoz',
      ru: 'Помощь по разделу местных мастеров',
      zh: '当地匠人与好物帮助',
    },
  },
  private_openings: {
    id: 'private_openings',
    pageId: 'page_03',
    pageNumber: '03',
    defaultReturnDestination: 'previous',
    ariaLabel: {
      en: 'Help with Private Openings',
      sr: 'Pomoć za Privatne ponude',
      de: 'Hilfe zu Privaten Angeboten',
      es: 'Ayuda sobre Aperturas privadas',
      hu: 'Súgó a Privát ajánlatokhoz',
      ru: 'Помощь по Приватным предложениям',
      zh: '私享名额帮助',
    },
  },
  saved_places: {
    id: 'saved_places',
    pageId: 'page_04',
    pageNumber: '04',
    defaultReturnDestination: 'planner',
    ariaLabel: {
      en: 'Help with Saved places',
      sr: 'Pomoć za sačuvana mesta',
      de: 'Hilfe zu gespeicherten Orten',
      es: 'Ayuda sobre lugares guardados',
      hu: 'Súgó a mentett helyekhez',
      ru: 'Помощь по сохранённым местам',
      zh: '收藏地点帮助',
    },
  },
  my_planner: {
    id: 'my_planner',
    pageId: 'page_05',
    pageNumber: '05',
    defaultReturnDestination: 'planner',
    ariaLabel: {
      en: 'Help with your itinerary',
      sr: 'Pomoć za vaš plan puta',
      de: 'Hilfe zu Ihrem Reiseplan',
      es: 'Ayuda sobre tu itinerario',
      hu: 'Súgó az útitervhez',
      ru: 'Помощь по вашему маршруту',
      zh: '行程规划帮助',
    },
  },
  time_boxed_planner: {
    id: 'time_boxed_planner',
    pageId: 'page_05',
    pageNumber: '05',
    defaultReturnDestination: 'planner',
    ariaLabel: {
      en: 'Help with daily outing ideas',
      sr: 'Pomoć za ideje za danas',
      de: 'Hilfe zu Tagesideen',
      es: 'Ayuda sobre ideas para hoy',
      hu: 'Súgó a mai programötletekhez',
      ru: 'Помощь по идеям на сегодня',
      zh: '今日行程灵感帮助',
    },
  },
  personal_requests: {
    id: 'personal_requests',
    pageId: 'page_06',
    pageNumber: '06',
    defaultReturnDestination: 'previous',
    ariaLabel: {
      en: 'Help with personal requests',
      sr: 'Pomoć za lične zahteve',
      de: 'Hilfe zu persönlichen Anfragen',
      es: 'Ayuda sobre solicitudes personales',
      hu: 'Súgó a személyes kérésekhez',
      ru: 'Помощь по личным запросам',
      zh: '个人需求帮助',
    },
  },
  received_proposals: {
    id: 'received_proposals',
    pageId: 'page_07',
    pageNumber: '07',
    defaultReturnDestination: 'planner',
    ariaLabel: {
      en: 'Help with partner proposals and confirmation',
      sr: 'Pomoć za predloge partnera i potvrdu',
      de: 'Hilfe zu Partner-Vorschlägen und Bestätigung',
      es: 'Ayuda sobre propuestas de socios y confirmación',
      hu: 'Súgó a partnerajánlatokhoz és megerősítéshez',
      ru: 'Помощь по предложениям партнёров и подтверждению',
      zh: '伙伴方案与确认帮助',
    },
  },
  useful_tips: {
    id: 'useful_tips',
    pageId: 'page_08',
    pageNumber: '08',
    defaultReturnDestination: 'home',
    ariaLabel: {
      en: 'Help with Cultural Briefings and useful tips',
      sr: 'Pomoć za kulturne brifinge i korisne savete',
      de: 'Hilfe zu Kultur-Briefings und praktischen Tipps',
      es: 'Ayuda sobre informes culturales y consejos útiles',
      hu: 'Súgó a kulturális útmutatókhoz és tippekhez',
      ru: 'Помощь по культурным заметкам и советам',
      zh: '文化简报与实用贴士帮助',
    },
  },
  travel_pass: {
    id: 'travel_pass',
    pageId: 'page_08',
    pageNumber: '08',
    defaultReturnDestination: 'profile',
    ariaLabel: {
      en: 'Help with Travel Pass and sharing',
      sr: 'Pomoć za Putnu propusnicu i deljenje',
      de: 'Hilfe zu Reisepass und Teilen',
      es: 'Ayuda sobre Pase de viaje y compartir',
      hu: 'Súgó az Utazási bérlethez és megosztáshoz',
      ru: 'Помощь по Тревел-пассу и отправке',
      zh: '旅行通行证与分享帮助',
    },
  },
  low_signal: {
    id: 'low_signal',
    pageId: 'page_08',
    pageNumber: '08',
    defaultReturnDestination: 'profile',
    ariaLabel: {
      en: 'Help with Low Signal and offline use',
      sr: 'Pomoć za uštedu signala i oflajn korišćenje',
      de: 'Hilfe zum Offline-Sparmodus',
      es: 'Ayuda sobre señal baja y uso sin conexión',
      hu: 'Súgó az alacsony jelerősség módhoz',
      ru: 'Помощь по режиму слабого сигнала',
      zh: '弱网与离线使用帮助',
    },
  },
};

/**
 * Authoritative chapter -> ordered list of topics mapping.
 * Ensures every one of the 15 contexts is directly addressable inside its parent chapter.
 */
export const CHAPTER_TOPICS_MAP: Record<
  CompanionInstructionalPageId,
  readonly CompanionHelpContextId[]
> = {
  page_01: ['home_discovery'],
  page_02: ['mood_orbit'],
  page_03: [
    'explore_filters',
    'editorial_collections',
    'recommendation_details',
    'made_in_country',
    'private_openings',
  ],
  page_04: ['saved_places'],
  page_05: ['my_planner', 'time_boxed_planner'],
  page_06: ['personal_requests'],
  page_07: ['received_proposals'],
  page_08: ['useful_tips', 'travel_pass', 'low_signal'],
};

export const ALL_COMPANION_CONTEXT_IDS: readonly CompanionHelpContextId[] = Object.keys(
  COMPANION_HELP_CONTEXT_MAP
) as CompanionHelpContextId[];

const ONE_MINUTE_LABEL_BY_LANG: Record<CompanionLang, string> = {
  en: '1-MINUTE GUIDE',
  sr: 'VODIČ ZA 1 MINUT',
  de: '1-MINUTEN-GUIDE',
  es: 'GUÍA DE 1 MINUTO',
  hu: '1 PERCES ÚTMUTATÓ',
  ru: '1-МИНУТНЫЙ ГИД',
  zh: '一分钟使用指南',
};

function normalizeLang(language?: string | null): CompanionLang {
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

export function resolveCompanionHelpContext(
  contextId: CompanionHelpContextId
): CompanionHelpContextEntry {
  return COMPANION_HELP_CONTEXT_MAP[contextId];
}

export function getPrimaryTopicForChapter(
  pageId: CompanionInstructionalPageId
): CompanionHelpContextId {
  return CHAPTER_TOPICS_MAP[pageId][0];
}

export function getCompanionHelpAriaLabel(
  contextId: CompanionHelpContextId,
  language?: string | null
): string {
  const lang = normalizeLang(language);
  const entry = COMPANION_HELP_CONTEXT_MAP[contextId];
  return entry.ariaLabel[lang] || entry.ariaLabel.en;
}

export function getCompanionOneMinuteLabel(language?: string | null): string {
  const lang = normalizeLang(language);
  return ONE_MINUTE_LABEL_BY_LANG[lang] || ONE_MINUTE_LABEL_BY_LANG.en;
}
