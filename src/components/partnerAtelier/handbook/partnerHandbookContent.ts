/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Atelier — The Partner's Handbook (7-Language On-Demand 12-Page Edition)
 *
 * Architecture:
 * - Zero heavy copy imported at app boot.
 * - `getHandbookCoverCopy(lang)` provides tiny cover invitation strings (~1.5 KB across 7 langs).
 * - `loadHandbookDictionary(lang)` dynamically imports ONLY the requested language module
 *   (`./locales/{en,sr,de,es,hu,ru,zh}.ts`) on demand when the reader opens.
 * - Preserves the Creator-approved 12-page EN & SR versions and extends exact parity to
 *   DE, ES, HU, RU, and ZH.
 */

export type HandbookLang = 'en' | 'sr' | 'de' | 'es' | 'hu' | 'ru' | 'zh';

export const SUPPORTED_HANDBOOK_LANGS: readonly HandbookLang[] = [
  'en',
  'sr',
  'de',
  'es',
  'hu',
  'ru',
  'zh',
] as const;

export type HandbookPageId =
  | 'page_01'
  | 'page_02'
  | 'page_03'
  | 'page_04'
  | 'page_05'
  | 'page_06'
  | 'page_07'
  | 'page_08'
  | 'page_09'
  | 'page_10'
  | 'page_11'
  | 'page_12';

export const HANDBOOK_PAGE_ORDER: readonly HandbookPageId[] = [
  'page_01',
  'page_02',
  'page_03',
  'page_04',
  'page_05',
  'page_06',
  'page_07',
  'page_08',
  'page_09',
  'page_10',
  'page_11',
  'page_12',
];

export interface HandbookCalloutBox {
  num: number;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface HandbookScreenshotSpec {
  id: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  callouts: readonly HandbookCalloutBox[];
}

export interface HandbookOperationalPage {
  pageId: HandbookPageId;
  number: string;
  eyebrow: string;
  title: string;
  screenshot: HandbookScreenshotSpec;
  steps: readonly string[];
  outcome?: string;
  warning?: string;
}

export interface HandbookDosAndDontsPage {
  pageId: 'page_12';
  number: '12';
  eyebrow: string;
  title: string;
  doHeading: string;
  dos: readonly string[];
  dontHeading: string;
  donts: readonly string[];
  footerNote: string;
}

export interface HandbookContentsItem {
  pageId: HandbookPageId;
  number: string;
  title: string;
}

export interface HandbookDictionary {
  lang: HandbookLang;
  title: string;
  subtitle: string;
  openAction: string;
  atelierLinkHint: string;
  coverEditionLabel: string;
  welcome: {
    eyebrow: string;
    title: string;
    philosophyLine1: string;
    philosophyLine2: string;
    philosophyLine3: string;
    note: string;
    beginAction: string;
    contentsAction: string;
  };
  pages: readonly HandbookOperationalPage[];
  dosAndDonts: HandbookDosAndDontsPage;
  contents: readonly HandbookContentsItem[];
  labels: {
    outcomePrefix: string;
    warningPrefix: string;
    contentsTitle: string;
    contentsSubtitle: string;
  };
  controls: {
    contents: string;
    close: string;
    previousPage: string;
    nextPage: string;
    reducedMotionOn: string;
    reducedMotionOff: string;
    reducedMotionAria: string;
    pageOf: (current: number, total: number) => string;
    openBookAria: string;
    dialogAria: string;
  };
}

export interface HandbookCoverCopy {
  title: string;
  subtitle: string;
  openAction: string;
  coverEditionLabel: string;
  openBookAria: string;
}

const COVER_COPY_BY_LANG: Record<HandbookLang, HandbookCoverCopy> = {
  en: {
    title: "The Partner's Handbook",
    subtitle: 'A concise 12-page illustrated pocket guide.',
    openAction: 'Open your handbook',
    coverEditionLabel: 'POCKET GUIDE',
    openBookAria: "Open The Partner's Handbook",
  },
  sr: {
    title: 'Partnerski priručnik',
    subtitle: 'Kratak ilustrovani vodič u 12 strana.',
    openAction: 'Otvorite priručnik',
    coverEditionLabel: 'DŽEPNI VODIČ',
    openBookAria: 'Otvorite Partnerski priručnik',
  },
  de: {
    title: 'Partner-Handbuch',
    subtitle: 'Kompakter illustrierter 12-Seiten-Leitfaden.',
    openAction: 'Handbuch öffnen',
    coverEditionLabel: 'TASCHENGUIDE',
    openBookAria: 'Partner-Handbuch öffnen',
  },
  es: {
    title: 'Manual del Socio',
    subtitle: 'Guía ilustrada de bolsillo en 12 páginas.',
    openAction: 'Abrir manual',
    coverEditionLabel: 'GUÍA DE BOLSILLO',
    openBookAria: 'Abrir Manual del Socio',
  },
  hu: {
    title: 'Partner Kézikönyv',
    subtitle: 'Tömör, 12 oldalas illusztrált zsebútmutató.',
    openAction: 'Kézikönyv megnyitása',
    coverEditionLabel: 'ZSEBÚTMUTATÓ',
    openBookAria: 'Partner Kézikönyv megnyitása',
  },
  ru: {
    title: 'Справочник партнёра',
    subtitle: 'Краткое иллюстрированное руководство на 12 страниц.',
    openAction: 'Открыть справочник',
    coverEditionLabel: 'КАРМАННЫЙ ГИД',
    openBookAria: 'Открыть Справочник партнёра',
  },
  zh: {
    title: '伙伴手册',
    subtitle: '12 页简明图文口袋指南。',
    openAction: '打开手册',
    coverEditionLabel: '口袋指南',
    openBookAria: '打开伙伴手册',
  },
};

export function resolveHandbookLang(lang?: string | null): HandbookLang {
  const normalized = (lang || 'en').trim().toLowerCase();
  const short = normalized.slice(0, 2);
  if (
    short === 'en' ||
    short === 'sr' ||
    short === 'de' ||
    short === 'es' ||
    short === 'hu' ||
    short === 'ru' ||
    short === 'zh'
  ) {
    return short;
  }
  return 'en';
}

export function getHandbookCoverCopy(lang?: string | null): HandbookCoverCopy {
  return COVER_COPY_BY_LANG[resolveHandbookLang(lang)];
}

const loadedDictionaryCache = new Map<HandbookLang, HandbookDictionary>();

/**
 * Dynamically loads ONLY the requested language's 12-page handbook dictionary on demand.
 * Each locale compiles into its own tiny lazy Vite chunk so initial app load is untouched.
 */
export async function loadHandbookDictionary(lang?: string | null): Promise<HandbookDictionary> {
  const resolved = resolveHandbookLang(lang);
  const cached = loadedDictionaryCache.get(resolved);
  if (cached) return cached;

  let dict: HandbookDictionary;
  switch (resolved) {
    case 'sr':
      dict = (await import('./locales/sr')).default;
      break;
    case 'de':
      dict = (await import('./locales/de')).default;
      break;
    case 'es':
      dict = (await import('./locales/es')).default;
      break;
    case 'hu':
      dict = (await import('./locales/hu')).default;
      break;
    case 'ru':
      dict = (await import('./locales/ru')).default;
      break;
    case 'zh':
      dict = (await import('./locales/zh')).default;
      break;
    case 'en':
    default:
      dict = (await import('./locales/en')).default;
      break;
  }

  loadedDictionaryCache.set(resolved, dict);
  return dict;
}
