import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Info,
  Lock,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';
import { Recommendation } from '../types';
import type { CountryId } from '../config/countries';
import { getOnboardingVideoCdnUrl, isTrustedOnboardingVideoUrl } from '../utils/assetHelper';

export const triggerHaptic = (pattern: number | number[] = 10) => {
  if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration errors
    }
  }
};

export interface OnboardingCardMedia {
  id: 'discover' | 'plan' | 'connect';
  videoSrc: string;
  posterSrc: string;
  width: number;
  height: number;
}

const BASE_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL.replace(/\/+$/, '')
    : '';

export const resolveOnboardingAssetUrl = (relativePath: string): string =>
  `${BASE_URL}/${relativePath.replace(/^\/+/, '')}`;

/**
 * Explicitly gated dev/preview-only diagnostic mode (`?onboardingDiag=1`).
 * Never enabled by default and never active on public production domains.
 * Collects and transmits zero user data.
 */
export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isOnboardingDiagEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('onboardingDiag') !== '1') return false;
    const host = window.location.hostname || '';
    const isDevOrPreviewHost =
      (typeof import.meta !== 'undefined' && Boolean(import.meta.env?.DEV)) ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.includes('ais-dev-') ||
      host.includes('ais-pre-');
    return isDevOrPreviewHost;
  } catch {
    return false;
  }
}

async function loadLocalMp4BlobUrl(assetUrl: string, signal?: AbortSignal): Promise<string | null> {
  if (typeof window === 'undefined' || !isTrustedOnboardingVideoUrl(assetUrl)) {
    return null;
  }
  const isCrossOrigin = !assetUrl.startsWith('/');
  const res = await window.fetch(assetUrl, {
    mode: isCrossOrigin ? 'cors' : 'same-origin',
    credentials: isCrossOrigin ? 'omit' : 'same-origin',
    signal,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength < 12) {
    throw new Error('Empty media payload');
  }
  const header = new Uint8Array(buffer, 4, 4);
  const boxType = String.fromCharCode(header[0], header[1], header[2], header[3]);
  if (boxType !== 'ftyp') {
    throw new Error(`Non-MP4 payload (${res.headers.get('content-type') || 'unknown'})`);
  }
  const blob = new Blob([buffer], { type: 'video/mp4' });
  return URL.createObjectURL(blob);
}

export const ONBOARDING_MEDIA_ASSETS: readonly OnboardingCardMedia[] = [
  {
    id: 'discover',
    videoSrc: getOnboardingVideoCdnUrl('01-discover.mp4'),
    posterSrc: resolveOnboardingAssetUrl('media/onboarding/01-discover-poster.webp?v=1'),
    width: 512,
    height: 988,
  },
  {
    id: 'plan',
    videoSrc: getOnboardingVideoCdnUrl('02-plan.mp4'),
    posterSrc: resolveOnboardingAssetUrl('media/onboarding/02-plan-poster.webp?v=1'),
    width: 512,
    height: 988,
  },
  {
    id: 'connect',
    videoSrc: resolveOnboardingAssetUrl('media/onboarding/03-connect-v2.mp4'),
    posterSrc: resolveOnboardingAssetUrl('media/onboarding/03-connect-poster.webp?v=1'),
    width: 512,
    height: 988,
  },
] as const;

export const ONBOARDING_TRANSLATIONS: Record<string, any> = {
  en: {
    cards: [
      {
        title: "Discover Serbia. Your way.",
        description: "Discover hand-picked experiences that match your preferences.",
        core_message: "YOUR MOOD. YOUR TIME. YOUR BUDGET.",
        service_note: "Guided experiences, partner assistance or transport are arranged independently and may involve separate costs.",
        media_alt: "App demonstration showing Mood Orbit preferences for mood, time and budget.",
        actions: [
          { num: "1", verb: "MOVE", label: "Mood", icon: "Move" },
          { num: "2", verb: "RESIZE", label: "Budget", icon: "Maximize2" },
          { num: "3", verb: "ROTATE", label: "Time", icon: "RotateCw" }
        ],
        axis_urban: "URBAN",
        axis_nature: "NATURE",
        axis_hedonist: "HEDONIST",
        axis_adventurer: "ADVENTURER"
      },
      {
        title: "Make it your journey.",
        description: "Save your favourites and request local assistance.",
        core_message: "DISCOVER. SELECT. PLAN.",
        service_note: "Guided experiences, partner assistance or transport are arranged independently and may involve separate costs.",
        media_alt: "App demonstration showing curated experiences, saving to Planner and sending a request for local assistance."
      },
      {
        title: "Meet your local expert.",
        description: "Review the proposal, confirm together and connect directly.",
        core_message: "LOCAL EXPERTISE. DIRECT CONNECTION.",
        service_note: "Confirming enables direct contact only—not a booking or payment. Local services may involve separate costs.",
        media_alt: "App demonstration showing Partner Passport review with demonstration portrait, mutual confirmation and direct contact options."
      }
    ],
    start: "Explore Serbia",
    next: "Continue",
    back: "Back",
    skip: "Skip",
    play: "Play preview",
    pause: "Pause",
    replay: "Replay",
    trust_line: "Free to use. Private. No visitor registration. No tracking.",
    demo_disclosure: "Illustrative EN/SR recordings with sample entries & portrait.",
    expo_disclosure: "Independent guide. Not affiliated with EXPO 2027.",
    step_label: "STEP",
    step_of: "Step {current} of {total}",
    go_to_card: "Go to card {index}"
  },
  sr: {
    cards: [
      {
        title: "Otkrijte Srbiju. Na vaš način.",
        description: "Otkrijte pažljivo odabrana iskustva po vašoj meri.",
        core_message: "VAŠE RASPOLOŽENJE. VAŠE VREME. VAŠ BUDŽET.",
        service_note: "Vođena iskustva, pomoć partnera i prevoz ugovaraju se nezavisno i mogu imati posebne troškove.",
        media_alt: "Prikaz aplikacije koji pokazuje podešavanje raspoloženja, vremena i budžeta putem Mood Orbite.",
        actions: [
          { num: "1", verb: "POMERI", label: "Raspoloženje", icon: "Move" },
          { num: "2", verb: "VELIČINA", label: "Budžet", icon: "Maximize2" },
          { num: "3", verb: "ROTIRAJ", label: "Vreme", icon: "RotateCw" }
        ],
        axis_urban: "GRAD",
        axis_nature: "PRIRODA",
        axis_hedonist: "HEDONIZAM",
        axis_adventurer: "AVANTURA"
      },
      {
        title: "Oblikujte svoje putovanje.",
        description: "Sačuvajte omiljena mesta i zatražite lokalnu pomoć.",
        core_message: "OTKRIJ. IZABERI. PLANIRAJ.",
        service_note: "Vođena iskustva, pomoć partnera i prevoz ugovaraju se nezavisno i mogu imati posebne troškove.",
        media_alt: "Prikaz aplikacije koji pokazuje izbor preporuka, dodavanje u Planer i slanje upita lokalnom stručnjaku."
      },
      {
        title: "Upoznajte lokalnog stručnjaka.",
        description: "Pregledajte predlog, potvrdite zajedno i povežite se direktno.",
        core_message: "LOKALNO ZNANJE. DIREKTNA VEZA.",
        service_note: "Potvrda otvara samo direktan kontakt — nije rezervacija ni naplata. Lokalne usluge mogu imati posebne troškove.",
        media_alt: "Prikaz aplikacije koji pokazuje Partner Pasoš sa portretom, uzajamnu potvrdu i opcije direktnog kontakta."
      }
    ],
    start: "Istraži Srbiju",
    next: "Nastavi",
    back: "Nazad",
    skip: "Preskoči",
    play: "Pusti prikaz",
    pause: "Pauza",
    replay: "Ponovi",
    trust_line: "Besplatno. Privatno. Bez registracije. Bez praćenja.",
    demo_disclosure: "Ilustrativni snimci (EN/SR) sa primerima i ilustrativnim portretom.",
    expo_disclosure: "Nezavisan vodič. Nije povezan sa EXPO 2027.",
    step_label: "KORAK",
    step_of: "Korak {current} od {total}",
    go_to_card: "Idi na karticu {index}"
  },
  es: {
    cards: [
      {
        title: "Descubre Serbia. A tu manera.",
        description: "Descubre experiencias seleccionadas según tus preferencias.",
        core_message: "TU ÁNIMO. TU TIEMPO. TU PRESUPUESTO.",
        service_note: "Las experiencias guiadas, ayuda local o transporte se acuerdan por separado y pueden tener costos propios.",
        media_alt: "Demostración de la aplicación mostrando Mood Orbit para ajustar ánimo, tiempo y presupuesto.",
        actions: [
          { num: "1", verb: "MOVER", label: "Ánimo", icon: "Move" },
          { num: "2", verb: "TAMAÑO", label: "Presupuesto", icon: "Maximize2" },
          { num: "3", verb: "ROTAR", label: "Tiempo", icon: "RotateCw" }
        ],
        axis_urban: "URBANO",
        axis_nature: "NATURALEZA",
        axis_hedonist: "HEDONISMO",
        axis_adventurer: "AVENTURA"
      },
      {
        title: "Haz tuyo el viaje.",
        description: "Guarda tus favoritos y solicita ayuda local.",
        core_message: "DESCUBRE. ELIGE. PLANIFICA.",
        service_note: "Las experiencias guiadas, ayuda local o transporte se acuerdan por separado y pueden tener costos propios.",
        media_alt: "Demostración de la aplicación mostrando experiencias curadas, guardado en el Planificador y solicitud de ayuda local."
      },
      {
        title: "Conoce a tu experto local.",
        description: "Revisa la propuesta, confirmen juntos y conecten directo.",
        core_message: "EXPERIENCIA LOCAL. CONEXIÓN DIRECTA.",
        service_note: "Confirmar solo habilita contacto directo; no es reserva ni pago. Los servicios locales pueden tener costos propios.",
        media_alt: "Demostración de la aplicación mostrando el Pasaporte del Socio, confirmación mutua y opciones de contacto directo."
      }
    ],
    start: "Explorar Serbia",
    next: "Continuar",
    back: "Atrás",
    skip: "Omitir",
    play: "Reproducir vista previa",
    pause: "Pausar",
    replay: "Repetir",
    trust_line: "Uso gratuito. Privado. Sin registro. Sin rastreo.",
    demo_disclosure: "Grabaciones ilustrativas (EN/SR) con datos y retrato de muestra.",
    expo_disclosure: "Guía independiente. No afiliada a EXPO 2027.",
    step_label: "PASO",
    step_of: "Paso {current} de {total}",
    go_to_card: "Ir a la tarjeta {index}"
  },
  de: {
    cards: [
      {
        title: "Entdecken Sie Serbien. Auf Ihre Weise.",
        description: "Entdecken Sie handverlesene Erlebnisse passend zu Ihren Wünschen.",
        core_message: "IHRE STIMMUNG. IHRE ZEIT. IHR BUDGET.",
        service_note: "Geführte Erlebnisse, Partnerhilfe oder Transfers werden eigenständig vereinbart und können eigene Kosten haben.",
        media_alt: "App-Demonstration der Mood-Orbit-Auswahl für Stimmung, Zeit und Budget.",
        actions: [
          { num: "1", verb: "STIMMUNG", label: "Profil", icon: "Move" },
          { num: "2", verb: "BUDGET", label: "Rahmen", icon: "Maximize2" },
          { num: "3", verb: "ZEIT", label: "Dauer", icon: "RotateCw" }
        ],
        axis_urban: "STADT",
        axis_nature: "NATUR",
        axis_hedonist: "GENUSS",
        axis_adventurer: "ABENTEUER"
      },
      {
        title: "Gestalten Sie Ihre Reise.",
        description: "Speichern Sie Favoriten und fragen Sie lokale Hilfe an.",
        core_message: "ENTDECKEN. WÄHLEN. PLANEN.",
        service_note: "Geführte Erlebnisse, Partnerhilfe oder Transfers werden eigenständig vereinbart und können eigene Kosten haben.",
        media_alt: "App-Demonstration kuratierter Empfehlungen, Speichern im Planer und Anfrage an lokale Experten."
      },
      {
        title: "Ihr lokaler Experte.",
        description: "Prüfen Sie den Vorschlag, bestätigen Sie gemeinsam und verbinden Sie sich direkt.",
        core_message: "LOKALE EXPERTISE. DIREKTER KONTAKT.",
        service_note: "Bestätigung öffnet nur Direktkontakt – keine Buchung oder Zahlung. Lokale Leistungen können eigene Kosten haben.",
        media_alt: "App-Demonstration des Partner-Passports, beiderseitiger Bestätigung und direkter Kontaktoptionen."
      }
    ],
    start: "Serbien entdecken",
    next: "Weiter",
    back: "Zurück",
    skip: "Überspringen",
    play: "Vorschau abspielen",
    pause: "Pause",
    replay: "Erneut abspielen",
    trust_line: "Kostenfrei. Privat. Keine Registrierung. Kein Tracking.",
    demo_disclosure: "Illustrative Aufnahmen (EN/SR) mit Beispieldaten & -porträt.",
    expo_disclosure: "Unabhängiger Reiseführer. Nicht verbunden mit EXPO 2027.",
    step_label: "SCHRITT",
    step_of: "Schritt {current} von {total}",
    go_to_card: "Zu Karte {index} wechseln"
  },
  ru: {
    cards: [
      {
        title: "Откройте Сербию. По-своему.",
        description: "Откройте отобранные впечатления под ваши предпочтения.",
        core_message: "НАСТРОЕНИЕ. ВРЕМЯ. БЮДЖЕТ.",
        service_note: "Экскурсии, помощь партнёров и трансфер организуются отдельно и могут оплачиваться отдельно.",
        media_alt: "Демонстрация приложения с настройкой настроения, времени и бюджета в Mood Orbit.",
        actions: [
          { num: "1", verb: "ДВИГАТЬ", label: "Настроение", icon: "Move" },
          { num: "2", verb: "РАЗМЕР", label: "Бюджет", icon: "Maximize2" },
          { num: "3", verb: "КРУТИТЬ", label: "Время", icon: "RotateCw" }
        ],
        axis_urban: "ГОРОД",
        axis_nature: "ПРИРОДА",
        axis_hedonist: "ГЕДОНИЗМ",
        axis_adventurer: "ПРИКЛЮЧЕНИЯ"
      },
      {
        title: "Создайте своё путешествие.",
        description: "Сохраняйте избранное и запрашивайте местную помощь.",
        core_message: "ОТКРЫВАЙ. ВЫБИРАЙ. ПЛАНИРУЙ.",
        service_note: "Экскурсии, помощь партнёров и трансфер организуются отдельно и могут оплачиваться отдельно.",
        media_alt: "Демонстрация выбора рекомендаций, добавления в Планировщик и отправки запроса местному эксперту."
      },
      {
        title: "Познакомьтесь с экспертом.",
        description: "Изучите предложение, подтвердите вместе и свяжитесь напрямую.",
        core_message: "МЕСТНЫЙ ОПЫТ. ПРЯМАЯ СВЯЗЬ.",
        service_note: "Подтверждение открывает прямой контакт — не бронь и не оплата. Услуги на месте могут оплачиваться отдельно.",
        media_alt: "Демонстрация паспорта партнёра, взаимного подтверждения и вариантов прямой связи."
      }
    ],
    start: "Открыть Сербию",
    next: "Продолжить",
    back: "Назад",
    skip: "Пропустить",
    play: "Смотреть превью",
    pause: "Пауза",
    replay: "Повторить",
    trust_line: "Бесплатно. Приватно. Без регистрации. Без отслеживания.",
    demo_disclosure: "Иллюстративные записи (EN/SR) с примерами и портретом.",
    expo_disclosure: "Независимый гид. Не связан с ЭКСПО-2027.",
    step_label: "ШАГ",
    step_of: "Шаг {current} из {total}",
    go_to_card: "Перейти к карточке {index}"
  },
  zh: {
    cards: [
      {
        title: "探索塞尔维亚，由您做主。",
        description: "发现贴合您偏好的精选当地体验。",
        core_message: "您的心境 · 您的时间 · 您的预算",
        service_note: "向导、合作方协助或交通均独立安排，可能涉及单独费用。",
        media_alt: "展示 Mood Orbit 调节旅行心境、时间与预算的应用演示。",
        actions: [
          { num: "1", verb: "拖拽", label: "情绪画卷", icon: "Move" },
          { num: "2", verb: "放缩", label: "预算范围", icon: "Maximize2" },
          { num: "3", verb: "旋转", label: "可用时间", icon: "RotateCw" }
        ],
        axis_urban: "都市",
        axis_nature: "自然",
        axis_hedonist: "享乐",
        axis_adventurer: "探险"
      },
      {
        title: "定制您的专属旅程。",
        description: "收藏心仪体验并随时请求当地协助。",
        core_message: "探索 · 挑选 · 规划",
        service_note: "向导、合作方协助或交通均独立安排，可能涉及单独费用。",
        media_alt: "展示浏览精选推荐、加入行程规划及请求当地协助的应用演示。"
      },
      {
        title: "结识您的当地专家。",
        description: "查看方案，双方确认后即可直接联系。",
        core_message: "当地专长 · 直接联系",
        service_note: "双向确认仅开启直接联系，不构成预订或付款。当地服务可能涉及单独费用。",
        media_alt: "展示合作方档案卡片、双向确认及直接联系方式的应用演示。"
      }
    ],
    start: "探索塞尔维亚",
    next: "继续",
    back: "返回",
    skip: "跳过",
    play: "播放演示",
    pause: "暂停",
    replay: "重播",
    trust_line: "免费使用 · 隐私保护 · 无需注册 · 无追踪。",
    demo_disclosure: "含示例条目及示意头像的演示录屏（EN/SR）。",
    expo_disclosure: "独立精选指南，与 2027 年世博会无关。",
    step_label: "步骤",
    step_of: "第 {current} / {total} 步",
    go_to_card: "前往第 {index} 页"
  },
  hu: {
    cards: [
      {
        title: "Fedezze fel Magyarországot. A saját módján.",
        description: "Fedezzen fel válogatott élményeket, amelyek illenek az ízléséhez.",
        core_message: "AZ ÖN HANGULATA. AZ ÖN IDEJE. AZ ÖN KERETE.",
        service_note: "A vezetett élmények, partneri segítség és transzfer külön egyeztethetők, és külön díjakkal járhatnak.",
        media_alt: "Alkalmazásbemutató a Mood Orbit hangulat-, idő- és költségkeret-beállításairól.",
        actions: [
          { num: "1", verb: "MOZGATÁS", label: "Hangulat", icon: "Move" },
          { num: "2", verb: "MÉRETEZÉS", label: "Keret", icon: "Maximize2" },
          { num: "3", verb: "FORGATÁS", label: "Idő", icon: "RotateCw" }
        ],
        axis_urban: "VÁROS",
        axis_nature: "TERMÉSZET",
        axis_hedonist: "HEDONIZMUS",
        axis_adventurer: "KALAND"
      },
      {
        title: "Alakítsa a saját utazását.",
        description: "Mentse el kedvenceit, és kérjen helyi segítséget.",
        core_message: "FEDEZZE FEL. VÁLASSZON. TERVEZZE MEG.",
        service_note: "A vezetett élmények, partneri segítség és transzfer külön egyeztethetők, és külön díjakkal járhatnak.",
        media_alt: "Alkalmazásbemutató a válogatott ajánlásokról, a Tervezőbe mentésről és a helyi segítség kéréséről."
      },
      {
        title: "Ismerje meg a helyi szakértőt.",
        description: "Tekintse át az ajánlatot, erősítsék meg együtt, és lépjenek kapcsolatba közvetlenül.",
        core_message: "HELYI SZAKÉRTELEM. KÖZVETLEN KAPCSOLAT.",
        service_note: "A megerősítés csak a közvetlen kapcsolatot nyitja meg — nem foglalás és nem fizetés. A helyi szolgáltatások külön díjjal járhatnak.",
        media_alt: "Alkalmazásbemutató a Partner Útlevélről, a kölcsönös megerősítésről és a közvetlen kapcsolatfelvételről."
      }
    ],
    start: "Magyarország felfedezése",
    next: "Tovább",
    back: "Vissza",
    skip: "Kihagyás",
    play: "Előnézet lejátszása",
    pause: "Szünet",
    replay: "Újrajátszás",
    trust_line: "Ingyenes. Privát. Regisztráció nélkül. Követés nélkül.",
    demo_disclosure: "Illusztratív felvételek (EN/SR) mintaadatokkal és mintaportréval.",
    expo_disclosure: "Független kurátori útikalauz.",
    step_label: "LÉPÉS",
    step_of: "{current}. lépés / {total}",
    go_to_card: "Ugrás a(z) {index}. kártyára"
  }
};

interface DiagSnapshot {
  playbackState: string;
  currentTime: string;
  duration: string;
  readyState: number;
  networkState: number;
  opacity: string;
  visibility: string;
  inIframe: boolean;
  reducedMotion: boolean;
  lastEvent: string;
  lastError: string;
  lastPlayResult: string;
}

const MONTENEGRO_ONBOARDING_OVERRIDES: Record<string, { card0Title: string; start: string; expo_disclosure: string }> = {
  en: {
    card0Title: "Discover Montenegro. Your way.",
    start: "Explore Montenegro",
    expo_disclosure: "Independent curated Montenegro guide.",
  },
  sr: {
    card0Title: "Otkrijte Crnu Goru. Na vaš način.",
    start: "Istraži Crnu Goru",
    expo_disclosure: "Nezavisan kurirani vodič za Crnu Goru.",
  },
  es: {
    card0Title: "Descubre Montenegro. A tu manera.",
    start: "Explorar Montenegro",
    expo_disclosure: "Guía independiente curada de Montenegro.",
  },
  de: {
    card0Title: "Entdecken Sie Montenegro. Auf Ihre Weise.",
    start: "Montenegro entdecken",
    expo_disclosure: "Unabhängiger kuratierter Reiseführer für Montenegro.",
  },
  ru: {
    card0Title: "Откройте Черногорию. По-своему.",
    start: "Открыть Черногорию",
    expo_disclosure: "Независимый курируемый гид по Черногории.",
  },
  zh: {
    card0Title: "探索黑山，由您做主。",
    start: "探索黑山",
    expo_disclosure: "独立精选黑山旅行指南。",
  },
};

const CROATIA_ONBOARDING_OVERRIDES: Record<string, { card0Title: string; start: string; expo_disclosure: string }> = {
  en: {
    card0Title: "Discover Croatia. Your way.",
    start: "Explore Croatia",
    expo_disclosure: "Independent curated Croatia guide.",
  },
  sr: {
    card0Title: "Otkrijte Hrvatsku. Na vaš način.",
    start: "Istraži Hrvatsku",
    expo_disclosure: "Nezavisan kurirani vodič za Hrvatsku.",
  },
  es: {
    card0Title: "Descubre Croacia. A tu manera.",
    start: "Explorar Croacia",
    expo_disclosure: "Guía independiente curada de Croacia.",
  },
  de: {
    card0Title: "Entdecken Sie Kroatien. Auf Ihre Weise.",
    start: "Kroatien entdecken",
    expo_disclosure: "Unabhängiger kuratierter Reiseführer für Kroatien.",
  },
  ru: {
    card0Title: "Откройте Хорватию. По-своему.",
    start: "Открыть Хорватию",
    expo_disclosure: "Независимый курируемый гид по Хорватии.",
  },
  zh: {
    card0Title: "探索克罗地亚，由您做主。",
    start: "探索克罗地亚",
    expo_disclosure: "独立精选克罗地亚旅行指南。",
  },
};

const HUNGARY_ONBOARDING_OVERRIDES: Record<string, { card0Title: string; start: string; expo_disclosure: string }> = {
  en: {
    card0Title: "Discover Hungary. Your way.",
    start: "Explore Hungary",
    expo_disclosure: "Independent curated Hungary guide.",
  },
  sr: {
    card0Title: "Otkrijte Mađarsku. Na vaš način.",
    start: "Istraži Mađarsku",
    expo_disclosure: "Nezavisan kurirani vodič za Mađarsku.",
  },
  es: {
    card0Title: "Descubre Hungría. A tu manera.",
    start: "Explorar Hungría",
    expo_disclosure: "Guía independiente curada de Hungría.",
  },
  de: {
    card0Title: "Entdecken Sie Ungarn. Auf Ihre Weise.",
    start: "Ungarn entdecken",
    expo_disclosure: "Unabhängiger kuratierter Reiseführer für Ungarn.",
  },
  ru: {
    card0Title: "Откройте Венгрию. По-своему.",
    start: "Открыть Венгрию",
    expo_disclosure: "Независимый курируемый гид по Венгрии.",
  },
  zh: {
    card0Title: "探索匈牙利，由您做主。",
    start: "探索匈牙利",
    expo_disclosure: "独立精选匈牙利旅行指南。",
  },
  hu: {
    card0Title: "Fedezze fel Magyarországot. A saját módján.",
    start: "Magyarország felfedezése",
    expo_disclosure: "Független kurátori útikalauz Magyarországhoz.",
  },
};

const TURKEY_ONBOARDING_OVERRIDES: Record<string, { card0Title: string; start: string; expo_disclosure: string }> = {
  en: {
    card0Title: "Discover Turkey. Your way.",
    start: "Explore Turkey",
    expo_disclosure: "Independent curated Turkey guide.",
  },
  sr: {
    card0Title: "Otkrijte Tursku. Na vaš način.",
    start: "Istraži Tursku",
    expo_disclosure: "Nezavisan kurirani vodič za Tursku.",
  },
  es: {
    card0Title: "Descubre Turquía. A tu manera.",
    start: "Explorar Turquía",
    expo_disclosure: "Guía independiente curada de Turquía.",
  },
  de: {
    card0Title: "Entdecken Sie die Türkei. Auf Ihre Weise.",
    start: "Türkei entdecken",
    expo_disclosure: "Unabhängiger kuratierter Reiseführer für die Türkei.",
  },
  ru: {
    card0Title: "Откройте Турцию. По-своему.",
    start: "Открыть Турцию",
    expo_disclosure: "Независимый курируемый гид по Турции.",
  },
  zh: {
    card0Title: "探索土耳其，由您做主。",
    start: "探索土耳其",
    expo_disclosure: "独立精选土耳其旅行指南。",
  },
  hu: {
    card0Title: "Fedezze fel Törökországot. A saját módján.",
    start: "Törökország felfedezése",
    expo_disclosure: "Független kurátori útikalauz Törökországhoz.",
  },
};

export function OnboardingOverlay({
  language,
  countryId = 'serbia',
  recommendations: _recommendations,
  onClose,
  onBackToLanding,
  onRegisterBackHandler
}: {
  language: string;
  countryId?: CountryId;
  recommendations?: Recommendation[];
  onClose: () => void;
  onBackToLanding?: () => void;
  onRegisterBackHandler?: (handler: (() => boolean) | null) => void;
}) {
  const [cardIndex, setCardIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const shouldReduceMotion = useReducedMotion();

  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStartedPlaying, setHasStartedPlaying] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [hasUserPaused, setHasUserPaused] = useState(false);

  const inIframe = isRunningInIframe();
  const diagEnabled = isOnboardingDiagEnabled();
  const [showRawNativeTest, setShowRawNativeTest] = useState(false);
  const [resolvedSrcByAsset, setResolvedSrcByAsset] = useState<Record<string, string>>({});
  const [forceBlobFallbackFor, setForceBlobFallbackFor] = useState<string | null>(null);
  const [diagInfo, setDiagInfo] = useState<DiagSnapshot>({
    playbackState: 'init',
    currentTime: '0.00',
    duration: '0.00',
    readyState: 0,
    networkState: 0,
    opacity: '1',
    visibility: typeof document !== 'undefined' ? document.visibilityState : 'visible',
    inIframe,
    reducedMotion: Boolean(shouldReduceMotion),
    lastEvent: 'mount',
    lastError: 'none',
    lastPlayResult: 'pending',
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isMountedRef = useRef(true);
  const userPausedRef = useRef(false);
  const autoplayAttemptedRef = useRef(false);
  const autoplayBlockedRef = useRef(false);
  const hasSwitchedCardRef = useRef(false);
  const blobUrlCacheRef = useRef<Map<string, string>>(new Map());
  const blobFallbackTriedRef = useRef<Set<string>>(new Set());
  const lastMediaEventRef = useRef('mount');
  const lastPlaybackErrorRef = useRef('none');
  const lastPlayResultRef = useRef('idle');

  const baseT = ONBOARDING_TRANSLATIONS[language] || ONBOARDING_TRANSLATIONS['en'];
  const countryOverride =
    countryId === 'montenegro'
      ? (MONTENEGRO_ONBOARDING_OVERRIDES[language] || MONTENEGRO_ONBOARDING_OVERRIDES.en)
      : countryId === 'croatia'
        ? (CROATIA_ONBOARDING_OVERRIDES[language] || CROATIA_ONBOARDING_OVERRIDES.en)
        : countryId === 'hungary'
          ? (HUNGARY_ONBOARDING_OVERRIDES[language] || HUNGARY_ONBOARDING_OVERRIDES.en)
          : countryId === 'turkey'
            ? (TURKEY_ONBOARDING_OVERRIDES[language] || TURKEY_ONBOARDING_OVERRIDES.en)
            : null;
  const t = countryOverride
    ? {
        ...baseT,
        start: countryOverride.start,
        expo_disclosure: countryOverride.expo_disclosure,
        cards: baseT.cards.map((card: any, idx: number) =>
          idx === 0 ? { ...card, title: countryOverride.card0Title } : card
        ),
      }
    : baseT;
  const current = t.cards[cardIndex] || t.cards[0];
  const media = ONBOARDING_MEDIA_ASSETS[cardIndex] || ONBOARDING_MEDIA_ASSETS[0];
  const cachedBlobUrl = resolvedSrcByAsset[media.videoSrc] || null;
  const shouldUseBlobTransport = inIframe || forceBlobFallbackFor === media.videoSrc;
  const activeVideoSrc = shouldUseBlobTransport ? cachedBlobUrl : media.videoSrc;

  const recordDiagEvent = useCallback((eventName: string, errStr?: string, playRes?: string) => {
    lastMediaEventRef.current = eventName;
    if (errStr !== undefined) lastPlaybackErrorRef.current = errStr;
    if (playRes !== undefined) lastPlayResultRef.current = playRes;
  }, []);

  const setVideoRef = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el) {
      el.muted = true;
      el.defaultMuted = true;
      el.playsInline = true;
      el.setAttribute('muted', '');
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', 'true');
    }
  }, []);

  const pauseCurrentVideo = useCallback((resetTime = false) => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      vid.pause();
      if (resetTime && vid.readyState >= 1) {
        vid.currentTime = 0;
      }
    } catch {
      // Ignore media control errors when unmounting
    }
    if (isMountedRef.current) {
      setIsPlaying(false);
    }
  }, []);

  /**
   * Synchronous user-gesture playback launcher for iOS Safari / WKWebView.
   * Calls video.play() immediately in the user interaction handler without
   * awaiting, calling load(), or scheduling timeouts beforehand.
   */
  const playFromUserGesture = useCallback((resetToStart = false) => {
    const vid = videoRef.current;
    if (!vid) return;

    userPausedRef.current = false;
    autoplayBlockedRef.current = false;
    setHasUserPaused(false);
    setAutoplayBlocked(false);
    setVideoFailed(false);

    vid.muted = true;
    vid.defaultMuted = true;
    vid.playsInline = true;
    vid.setAttribute('muted', '');
    vid.setAttribute('playsinline', '');
    vid.setAttribute('webkit-playsinline', 'true');

    // Only invoke load() synchronously if the element has a genuine prior MediaError
    if (vid.error) {
      try {
        vid.load();
      } catch {
        // Ignore media reset error
      }
    }

    if (resetToStart) {
      try {
        if (vid.readyState >= 1) {
          vid.currentTime = 0;
        }
      } catch {
        // Ignore seek error on unbuffered streams
      }
    }

    recordDiagEvent(resetToStart ? 'user_replay' : 'user_play', 'none', 'invoked');

    try {
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!isMountedRef.current) return;
            recordDiagEvent('play_promise_resolved', 'none', 'resolved');
            setVideoFailed(false);
            setAutoplayBlocked(false);
            setHasStartedPlaying(true);
            setIsPlaying(true);
          })
          .catch((err: any) => {
            if (!isMountedRef.current) return;
            const errName = err?.name || 'PlaybackError';
            const errMsg = err?.message || String(err || 'Unknown playback error');
            recordDiagEvent('play_promise_rejected', `${errName}: ${errMsg}`, `rejected:${errName}`);
            if (errName === 'NotAllowedError') {
              autoplayBlockedRef.current = true;
              setAutoplayBlocked(true);
              console.info(`[IDEMO Onboarding] Playback blocked (${errName}): ${errMsg}`);
            } else if (errName === 'NotSupportedError') {
              setVideoFailed(true);
              console.warn(`[IDEMO Onboarding] Media format unsupported (${errName}): ${errMsg}`);
            } else if (errName !== 'AbortError') {
              console.warn(`[IDEMO Onboarding] Video play() failed (${errName}): ${errMsg}`);
            }
            if (vid.paused) {
              setIsPlaying(false);
            }
          });
      } else {
        recordDiagEvent('play_sync_returned', 'none', 'sync_ok');
        setHasStartedPlaying(true);
        setIsPlaying(!vid.paused);
      }
    } catch (err: any) {
      const errName = err?.name || 'SyncPlayError';
      const errMsg = err?.message || String(err || 'Unknown');
      recordDiagEvent('play_threw', `${errName}: ${errMsg}`, `threw:${errName}`);
      console.warn(`[IDEMO Onboarding] Synchronous play() exception (${errName}): ${errMsg}`);
    }
  }, [recordDiagEvent]);

  /**
   * Programmatic muted inline autoplay attempt (never calls load()).
   */
  const attemptAutoplay = useCallback(() => {
    const vid = videoRef.current;
    if (
      !vid ||
      shouldReduceMotion ||
      userPausedRef.current ||
      autoplayBlockedRef.current ||
      autoplayAttemptedRef.current ||
      !vid.paused
    ) {
      return;
    }

    autoplayAttemptedRef.current = true;
    vid.muted = true;
    vid.defaultMuted = true;
    vid.playsInline = true;
    recordDiagEvent('autoplay_attempt', undefined, 'pending');

    try {
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!isMountedRef.current) return;
            recordDiagEvent('autoplay_resolved', 'none', 'resolved');
            setVideoFailed(false);
            setAutoplayBlocked(false);
            setHasStartedPlaying(true);
            setIsPlaying(true);
          })
          .catch((err: any) => {
            if (!isMountedRef.current) return;
            const errName = err?.name || 'PlaybackError';
            const errMsg = err?.message || String(err || 'Autoplay blocked');
            recordDiagEvent('autoplay_rejected', `${errName}: ${errMsg}`, `rejected:${errName}`);
            if (errName === 'NotAllowedError') {
              autoplayBlockedRef.current = true;
              setAutoplayBlocked(true);
              console.info(`[IDEMO Onboarding] Autoplay blocked (${errName}): discreet Play icon ready.`);
            } else if (errName === 'NotSupportedError') {
              setVideoFailed(true);
              console.warn(`[IDEMO Onboarding] Media format unsupported (${errName}): ${errMsg}`);
            } else if (errName === 'AbortError') {
              console.debug(`[IDEMO Onboarding] Autoplay superseded (${errName}): ${errMsg}`);
            } else {
              console.warn(`[IDEMO Onboarding] Autoplay failed (${errName}): ${errMsg}`);
            }
            if (vid.paused) {
              setIsPlaying(false);
            }
          });
      }
    } catch (err: any) {
      const errName = err?.name || 'AutoplayError';
      const errMsg = err?.message || String(err || 'Unknown');
      recordDiagEvent('autoplay_threw', `${errName}: ${errMsg}`, `threw:${errName}`);
    }
  }, [recordDiagEvent, shouldReduceMotion]);

  const handleTogglePlayPause = useCallback((e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    triggerHaptic(5);
    const vid = videoRef.current;
    if (!vid) return;
    if (!vid.paused && !vid.ended && !videoFailed) {
      userPausedRef.current = true;
      setHasUserPaused(true);
      recordDiagEvent('user_pause');
      pauseCurrentVideo(false);
    } else {
      playFromUserGesture(false);
    }
  }, [pauseCurrentVideo, playFromUserGesture, recordDiagEvent, videoFailed]);

  const handleReplay = useCallback((e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    triggerHaptic(5);
    playFromUserGesture(true);
  }, [playFromUserGesture]);

  const handleNext = useCallback(() => {
    triggerHaptic(5);
    pauseCurrentVideo(true);
    if (cardIndex < 2) {
      hasSwitchedCardRef.current = true;
      setDirection(1);
      setCardIndex((prev) => prev + 1);
    } else {
      onClose();
    }
  }, [cardIndex, onClose, pauseCurrentVideo]);

  const handleBack = useCallback(() => {
    triggerHaptic(5);
    pauseCurrentVideo(true);
    if (cardIndex > 0) {
      hasSwitchedCardRef.current = true;
      setDirection(-1);
      setCardIndex((prev) => prev - 1);
      return true;
    } else if (onBackToLanding) {
      onBackToLanding();
      return true;
    }
    return false;
  }, [cardIndex, onBackToLanding, pauseCurrentVideo]);

  const handleGoTo = useCallback((idx: number) => {
    if (idx === cardIndex || idx < 0 || idx > 2) return;
    triggerHaptic(5);
    pauseCurrentVideo(true);
    hasSwitchedCardRef.current = true;
    setDirection(idx > cardIndex ? 1 : -1);
    setCardIndex(idx);
  }, [cardIndex, pauseCurrentVideo]);

  const handleDismiss = useCallback(() => {
    triggerHaptic(5);
    pauseCurrentVideo(true);
    onClose();
  }, [onClose, pauseCurrentVideo]);

  // Register device/hardware back button handler
  useEffect(() => {
    if (onRegisterBackHandler) {
      onRegisterBackHandler(() => handleBack());
    }
    return () => {
      if (onRegisterBackHandler) {
        onRegisterBackHandler(null);
      }
    };
  }, [handleBack, onRegisterBackHandler]);

  // Mount/unmount cleanup (reset isMountedRef cleanly for React StrictMode & revoke any local blob URLs)
  useEffect(() => {
    isMountedRef.current = true;
    const blobCache = blobUrlCacheRef.current;
    return () => {
      isMountedRef.current = false;
      const vid = videoRef.current;
      if (vid) {
        try {
          vid.pause();
        } catch {
          // Ignore unmount pause errors
        }
      }
      blobCache.forEach((blobUrl) => {
        try {
          if (blobUrl.startsWith('blob:')) {
            URL.revokeObjectURL(blobUrl);
          }
        } catch {
          // Ignore revoke errors
        }
      });
      blobCache.clear();
    };
  }, []);

  // Load same-origin local MP4 into an in-memory Blob URL when running inside a cross-site iframe
  // (e.g. authenticated Google AI Studio preview on iOS Safari where mediaserverd drops iframe cookies)
  // or after a direct <video> error fallback. Fetches only the active card's local asset.
  useEffect(() => {
    if (!shouldUseBlobTransport) return;
    const existing = blobUrlCacheRef.current.get(media.videoSrc);
    if (existing) {
      setResolvedSrcByAsset((prev) => (prev[media.videoSrc] === existing ? prev : { ...prev, [media.videoSrc]: existing }));
      return;
    }

    const controller = new AbortController();
    recordDiagEvent('iframe_blob_fetch_start');

    loadLocalMp4BlobUrl(media.videoSrc, controller.signal)
      .then((blobUrl) => {
        if (!isMountedRef.current || controller.signal.aborted) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        const finalUrl = blobUrl || media.videoSrc;
        blobUrlCacheRef.current.set(media.videoSrc, finalUrl);
        recordDiagEvent('iframe_blob_ready', 'none');
        setVideoFailed(false);
        setResolvedSrcByAsset((prev) => ({ ...prev, [media.videoSrc]: finalUrl }));
      })
      .catch((err: any) => {
        if (!isMountedRef.current || controller.signal.aborted) return;
        const msg = err?.message || String(err || 'Blob fetch failed');
        recordDiagEvent('iframe_blob_fallback_direct', `blob:${msg}`);
        console.warn(`[IDEMO Onboarding] Local blob load failed (${msg}); falling back to direct src.`);
        blobUrlCacheRef.current.set(media.videoSrc, media.videoSrc);
        setResolvedSrcByAsset((prev) => ({ ...prev, [media.videoSrc]: media.videoSrc }));
      });

    return () => {
      controller.abort();
    };
  }, [media.videoSrc, shouldUseBlobTransport, recordDiagEvent]);

  // Sync media state on active card switch and initiate one clean silent autoplay attempt
  useEffect(() => {
    userPausedRef.current = false;
    autoplayAttemptedRef.current = false;
    autoplayBlockedRef.current = false;
    setHasUserPaused(false);
    setAutoplayBlocked(Boolean(shouldReduceMotion));
    setVideoFailed(false);
    setHasStartedPlaying(false);
    recordDiagEvent(
      `card_${cardIndex + 1}_mount`,
      'none',
      shouldReduceMotion ? 'skipped_reduced_motion' : activeVideoSrc ? 'idle' : 'loading_blob'
    );

    if (!activeVideoSrc) return;

    const vid = videoRef.current;
    if (vid) {
      vid.setAttribute('muted', '');
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', 'true');
      vid.muted = true;
      vid.defaultMuted = true;
      vid.playsInline = true;
      const currentlyPlaying = !vid.paused && !vid.ended;
      setIsPlaying(currentlyPlaying);
      if (currentlyPlaying) {
        setHasStartedPlaying(true);
      }
    }

    if (!shouldReduceMotion && typeof document !== 'undefined' && document.visibilityState !== 'hidden') {
      const playTimer = window.setTimeout(() => {
        if (!userPausedRef.current && videoRef.current?.paused) {
          attemptAutoplay();
        }
      }, 240);

      // If browser silently deferred autoplay (e.g. Low Power Mode), reveal discreet Play icon
      const fallbackPlayBadgeTimer = window.setTimeout(() => {
        const v = videoRef.current;
        if (isMountedRef.current && v && v.paused && !userPausedRef.current) {
          autoplayBlockedRef.current = true;
          setAutoplayBlocked(true);
        }
      }, 850);

      return () => {
        window.clearTimeout(playTimer);
        window.clearTimeout(fallbackPlayBadgeTimer);
      };
    }
  }, [cardIndex, activeVideoSrc, shouldReduceMotion, attemptAutoplay, recordDiagEvent]);

  // Diagnostics polling (strictly local, only when ?onboardingDiag=1 on dev/preview host)
  useEffect(() => {
    if (!diagEnabled) return;
    const updateDiag = () => {
      const vid = videoRef.current;
      let opacity = 'n/a';
      if (vid && typeof window !== 'undefined') {
        try {
          opacity = window.getComputedStyle(vid).opacity || '1';
        } catch {}
      }
      setDiagInfo({
        playbackState: vid ? (!vid.paused && !vid.ended ? 'playing' : vid.ended ? 'ended' : 'paused') : 'no_ref',
        currentTime: vid ? vid.currentTime.toFixed(2) : '0.00',
        duration: vid && Number.isFinite(vid.duration) ? vid.duration.toFixed(2) : '0.00',
        readyState: vid?.readyState ?? -1,
        networkState: vid?.networkState ?? -1,
        opacity,
        visibility: typeof document !== 'undefined' ? document.visibilityState : 'unknown',
        inIframe,
        reducedMotion: Boolean(shouldReduceMotion),
        lastEvent: lastMediaEventRef.current,
        lastError: vid?.error ? `code=${vid.error.code} ${vid.error.message || ''}`.trim() : lastPlaybackErrorRef.current,
        lastPlayResult: lastPlayResultRef.current,
      });
    };
    updateDiag();
    const id = window.setInterval(updateDiag, 300);
    return () => window.clearInterval(id);
  }, [diagEnabled, cardIndex, shouldReduceMotion]);

  // Pause playback strictly when tab/app becomes hidden or unloaded (never on iframe blur)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        pauseCurrentVideo(false);
      }
    };
    const handlePageHide = () => pauseCurrentVideo(false);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [pauseCurrentVideo]);

  // Keyboard navigation support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        if (cardIndex < 2) handleGoTo(cardIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        if (cardIndex > 0) handleGoTo(cardIndex - 1);
      } else if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cardIndex, handleDismiss, handleGoTo]);

  // Preload lightweight WebP poster of the next card only
  useEffect(() => {
    if (cardIndex < ONBOARDING_MEDIA_ASSETS.length - 1 && typeof Image !== 'undefined') {
      const nextPoster = new Image();
      nextPoster.src = ONBOARDING_MEDIA_ASSETS[cardIndex + 1].posterSrc;
    }
  }, [cardIndex]);

  const cardVariants = shouldReduceMotion
    ? {
        enter: { opacity: 1, x: 0 },
        center: { opacity: 1, x: 0, transition: { duration: 0.01 } },
        exit: { opacity: 1, x: 0, transition: { duration: 0.01 } },
      }
    : {
        enter: (dir: number) => ({
          x: dir > 0 ? 18 : -18,
          opacity: 1,
        }),
        center: {
          x: 0,
          opacity: 1,
          transition: {
            x: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
          },
        },
        exit: (dir: number) => ({
          x: dir > 0 ? -18 : 18,
          opacity: 0,
          transition: {
            x: { duration: 0.16, ease: 'easeIn' as const },
            opacity: { duration: 0.16, ease: 'easeIn' as const },
          },
        }),
      };

  const stepAriaLabel = (t.step_of || 'Step {current} of {total}')
    .replace('{current}', String(cardIndex + 1))
    .replace('{total}', '3');

  const showCenterPlayBadge = !isPlaying && (autoplayBlocked || shouldReduceMotion || hasUserPaused || videoFailed);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
      initial={false}
      animate={{ opacity: 1 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.01 : 0.18 }}
      onTouchStart={(e) => {
        if (e.touches.length === 1) {
          touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
      }}
      onTouchEnd={(e) => {
        if (!touchStartRef.current || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
        const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
        touchStartRef.current = null;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          if (dx < 0 && cardIndex < 2) {
            handleGoTo(cardIndex + 1);
          } else if (dx > 0 && cardIndex > 0) {
            handleGoTo(cardIndex - 1);
          }
        }
      }}
      className="fixed inset-0 bg-[#FAF9F5] text-[#2D3025] z-[110] flex flex-col px-3.5 sm:px-5 pt-[max(0.2rem,env(safe-area-inset-top))] pb-[max(0.35rem,env(safe-area-inset-bottom))] select-none overflow-hidden w-full"
    >
      {/* 1. COMPACT IDEMO HEADER */}
      <header className="relative z-10 flex-shrink-0 w-full max-w-lg mx-auto flex justify-between items-center font-sans text-[#2D3025] min-h-[44px]">
        <div className="flex items-center min-w-[44px]">
          {cardIndex > 0 || onBackToLanding ? (
            <button
              type="button"
              data-testid="onboarding-header-back"
              onClick={handleBack}
              aria-label={t.back || 'Back'}
              className="hover:text-[#800020] transition-colors cursor-pointer px-2 -ml-2 flex items-center gap-1 font-medium min-h-[44px] min-w-[44px]"
            >
              <ArrowLeft size={19} className="stroke-[2]" />
              <span className="sr-only sm:not-sr-only sm:text-[13px]">{t.back}</span>
            </button>
          ) : (
            <div className="min-w-[44px]" aria-hidden="true" />
          )}
        </div>

        <div className="flex items-center gap-2" aria-label={stepAriaLabel}>
          <span className="font-serif text-[13px] font-bold tracking-[0.2em] text-[#800020] uppercase">
            IDEMO
          </span>
          <span className="text-[#2D3025]/30" aria-hidden="true">·</span>
          <span className="font-serif text-[14px] font-medium tracking-[0.12em] text-[#2D3025]/85 tabular-nums">
            {cardIndex + 1} / 3
          </span>
        </div>

        <button
          type="button"
          data-testid="onboarding-skip-cta"
          onClick={handleDismiss}
          className="hover:text-[#800020] transition-colors cursor-pointer px-2 -mr-2 font-medium text-[13.5px] text-[#2D3025]/80 min-h-[44px] min-w-[44px] flex items-center justify-end whitespace-nowrap"
        >
          {t.skip}
        </button>
      </header>

      {/* 2. CONTAINER-MEASURED RESPONSIVE STAGE (prevents Safari iframe 100dvh mismatch & headline clipping) */}
      <div className="relative z-10 flex-1 min-h-0 w-full max-w-lg mx-auto [container-type:size]">
        <div className="absolute inset-0 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={cardIndex}
              custom={direction}
              variants={cardVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="min-h-full flex flex-col items-center justify-start gap-2 pt-0.5 pb-1.5"
            >
              {/* LOCALIZED HEADLINE (Playfair Display, balanced, never clipped) */}
              <div className="w-full text-center px-2 flex-shrink-0">
                <h2 className="text-[22px] xs:text-[24px] sm:text-[26px] font-serif font-medium tracking-[-0.015em] text-[#2D3025] leading-[1.16] [text-wrap:balance]">
                  {current.title}
                </h2>
              </div>

              {/* HERO EDGE-TO-EDGE MODERN SMARTPHONE DEVICE WINDOW (512:988 preserved, pure CSS bezel) */}
              <div className="w-full flex flex-col items-center justify-center flex-shrink-0 py-0.5">
                <div
                  data-testid="onboarding-device-frame"
                  className="relative flex-shrink-0 rounded-[34px] p-[2px] bg-gradient-to-b from-[#CFC7BC] via-[#9D958A] to-[#BFB6AA] shadow-[0_18px_40px_-14px_rgba(45,48,37,0.28),0_4px_12px_-3px_rgba(45,48,37,0.12)]"
                >
                  {/* Restrained metallic side hardware accents (decorative, non-intrusive) */}
                  <span aria-hidden="true" className="pointer-events-none absolute -left-[2px] top-[14%] w-[2px] h-4 rounded-l-full bg-[#B5ADA2]" />
                  <span aria-hidden="true" className="pointer-events-none absolute -left-[2px] top-[22%] w-[2px] h-7 rounded-l-full bg-[#B5ADA2]" />
                  <span aria-hidden="true" className="pointer-events-none absolute -left-[2px] top-[31%] w-[2px] h-7 rounded-l-full bg-[#B5ADA2]" />
                  <span aria-hidden="true" className="pointer-events-none absolute -right-[2px] top-[24%] w-[2px] h-10 rounded-r-full bg-[#B5ADA2]" />

                  {/* Ultra-thin charcoal/graphite bezel */}
                  <div className="rounded-[32px] p-[4px] bg-[#1D1E1C] ring-1 ring-inset ring-white/10">
                    {/* Edge-to-edge internal display window (exact 512:988 aspect ratio, zero crop) */}
                    <div
                      onClick={handleTogglePlayPause}
                      className="relative w-[clamp(176px,min(68vw,calc((100cqh-196px)*512/988)),266px)] aspect-[512/988] rounded-[28px] overflow-hidden bg-[#FAF9F5] cursor-pointer"
                    >
                      {/* WebP Poster Retained Only Until Active Video Playback Begins (or on Failure) */}
                      {(!hasStartedPlaying || videoFailed) && (
                        <img
                          src={media.posterSrc}
                          alt={current.media_alt}
                          width={media.width}
                          height={media.height}
                          className="absolute inset-0 w-full h-full object-contain select-none pointer-events-none z-0"
                          draggable={false}
                        />
                      )}

                      {/* Single Active HTML5 Video Stream (Kept mounted whenever activeVideoSrc is ready; uses Blob URL inside iframes) */}
                      {activeVideoSrc && (
                        <video
                          key={activeVideoSrc}
                          ref={setVideoRef}
                          src={activeVideoSrc}
                          poster={media.posterSrc}
                          crossOrigin="anonymous"
                          autoPlay={!shouldReduceMotion}
                          muted
                          playsInline
                          loop
                          preload="auto"
                          aria-label={current.media_alt}
                          onLoadedMetadata={() => recordDiagEvent('loadedmetadata')}
                          onLoadedData={() => {
                            recordDiagEvent('loadeddata');
                            if (!shouldReduceMotion && !userPausedRef.current && !autoplayBlockedRef.current && videoRef.current?.paused) {
                              attemptAutoplay();
                            }
                          }}
                          onCanPlay={() => {
                            recordDiagEvent('canplay');
                            if (!shouldReduceMotion && !userPausedRef.current && !autoplayBlockedRef.current && videoRef.current?.paused) {
                              attemptAutoplay();
                            }
                          }}
                          onPlaying={() => {
                            recordDiagEvent('playing', 'none');
                            setVideoFailed(false);
                            setAutoplayBlocked(false);
                            setHasStartedPlaying(true);
                            setIsPlaying(true);
                          }}
                          onWaiting={() => recordDiagEvent('waiting')}
                          onStalled={() => recordDiagEvent('stalled')}
                          onPause={() => {
                            recordDiagEvent('pause');
                            setIsPlaying(false);
                          }}
                          onError={(e) => {
                            const err = e.currentTarget.error;
                            const codeNames: Record<number, string> = {
                              1: 'MEDIA_ERR_ABORTED',
                              2: 'MEDIA_ERR_NETWORK',
                              3: 'MEDIA_ERR_DECODE',
                              4: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
                            };
                            const errLabel = `${codeNames[err?.code || 0] || 'UNKNOWN'}: ${err?.message || activeVideoSrc}`;
                            recordDiagEvent('error', errLabel);
                            console.warn(`[IDEMO Onboarding] MediaElement error (${errLabel})`);
                            // One-time automatic fallback to same-origin Blob transport if direct streaming failed
                            if (!activeVideoSrc.startsWith('blob:') && !blobFallbackTriedRef.current.has(media.videoSrc)) {
                              blobFallbackTriedRef.current.add(media.videoSrc);
                              setForceBlobFallbackFor(media.videoSrc);
                              return;
                            }
                            setVideoFailed(true);
                            setHasStartedPlaying(false);
                            setIsPlaying(false);
                          }}
                          className="relative z-10 w-full h-full object-contain opacity-100 bg-transparent"
                        />
                      )}

                      {/* Subtle lower-edge legibility scrim behind compact controls only */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-11 z-[15] bg-gradient-to-t from-[#1D1E1C]/32 via-[#1D1E1C]/8 to-transparent"
                      />

                      {/* Discreet Centered Play Icon When Autoplay Is Blocked / Paused Before Play */}
                      {showCenterPlayBadge && (
                        <button
                          type="button"
                          data-testid="onboarding-center-play"
                          onClick={handleTogglePlayPause}
                          aria-label={t.play}
                          className="absolute inset-0 m-auto z-20 w-[52px] h-[52px] rounded-full bg-[#FAF9F5]/92 backdrop-blur-sm border border-[#2D3025]/15 text-[#800020] shadow-[0_6px_18px_rgba(29,30,28,0.22)] flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                        >
                          <Play size={22} className="translate-x-[1px] fill-current" />
                        </button>
                      )}

                      {/* Compact Integrated Device Controls (>= 44x44 touch targets, unobtrusive bottom corners) */}
                      <button
                        type="button"
                        data-testid="onboarding-play-toggle"
                        onClick={handleTogglePlayPause}
                        aria-label={isPlaying ? t.pause : t.play}
                        aria-pressed={isPlaying}
                        className="absolute bottom-0.5 left-0.5 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-full bg-[#FAF9F5]/92 backdrop-blur-sm border border-[#2D3025]/12 text-[#2D3025] shadow-[0_2px_8px_rgba(29,30,28,0.20)] flex items-center justify-center hover:bg-[#FAF9F5] transition-colors">
                          {isPlaying ? <Pause size={13} className="stroke-[2.2]" /> : <Play size={13} className="translate-x-[0.5px] stroke-[2.2]" />}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="onboarding-replay-btn"
                        onClick={handleReplay}
                        aria-label={t.replay}
                        className="absolute bottom-0.5 right-0.5 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-full bg-[#FAF9F5]/92 backdrop-blur-sm border border-[#2D3025]/12 text-[#2D3025] shadow-[0_2px_8px_rgba(29,30,28,0.20)] flex items-center justify-center hover:bg-[#FAF9F5] transition-colors">
                          <RotateCcw size={13} className="stroke-[2.2]" />
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* COMPACT EDITORIAL SUPPORTING MESSAGE & SHARED DISCLOSURES */}
              <div className="w-full max-w-[360px] mx-auto text-center px-2 space-y-1 flex-shrink-0">
                <p className="font-sans text-[11px] font-bold uppercase tracking-[0.11em] text-[#800020] leading-tight">
                  {current.core_message}
                </p>
                <p className="font-sans text-[13.5px] font-normal text-[#2D3025] leading-[1.32]">
                  {current.description}
                </p>
                <div className="flex items-start justify-center gap-1.5 pt-0.5 max-w-[336px] mx-auto text-left">
                  <Info size={13} className="text-[#2D3025]/55 shrink-0 mt-[1.5px]" aria-hidden="true" />
                  <p className="font-sans text-[10.5px] text-[#2D3025]/72 leading-[1.28]">
                    {current.service_note}
                  </p>
                </div>
              </div>

              <div className="w-full max-w-[360px] mx-auto px-2 text-center space-y-0.5 flex-shrink-0">
                <div className="flex items-center justify-center gap-1 text-[10.5px] font-medium text-[#2D3025]/85 leading-[1.25]">
                  <Lock size={10} className="text-[#800020] stroke-[2.2] shrink-0" aria-hidden="true" />
                  <span>{t.trust_line}</span>
                </div>
                <p className="font-sans text-[9.5px] text-[#2D3025]/60 leading-[1.24]">
                  {t.demo_disclosure} {t.expo_disclosure}
                </p>
              </div>

              {/* EXPLICITLY GATED DEV/PREVIEW DIAGNOSTICS (?onboardingDiag=1) */}
              {diagEnabled && (
                <div
                  data-testid="onboarding-diag-panel"
                  className="w-full max-w-[360px] mx-auto mt-1 p-2.5 rounded-xl border border-[#800020]/30 bg-white text-left font-mono text-[10px] leading-snug text-[#2D3025] space-y-1 select-text"
                >
                  <div className="flex items-center justify-between font-bold text-[#800020]">
                    <span>ONBOARDING MEDIA DIAG (CARD {cardIndex + 1})</span>
                    <button
                      type="button"
                      onClick={() => setShowRawNativeTest((prev) => !prev)}
                      className="underline cursor-pointer"
                    >
                      {showRawNativeTest ? 'Hide Native' : 'Test Native <video>'}
                    </button>
                  </div>
                  <div>src: {media.videoSrc} ({activeVideoSrc?.startsWith('blob:') ? 'blob-mem' : activeVideoSrc ? 'direct' : 'loading'})</div>
                  <div>state: {diagInfo.playbackState} | time: {diagInfo.currentTime}s / {diagInfo.duration}s</div>
                  <div>readyState: {diagInfo.readyState} | networkState: {diagInfo.networkState}</div>
                  <div>opacity: {diagInfo.opacity} | vis: {diagInfo.visibility} | iframe: {String(diagInfo.inIframe)} | rm: {String(diagInfo.reducedMotion)}</div>
                  <div>lastEvent: {diagInfo.lastEvent} | play(): {diagInfo.lastPlayResult}</div>
                  <div className="break-all">lastError: {diagInfo.lastError}</div>
                  {showRawNativeTest && activeVideoSrc && (
                    <div className="pt-1.5 border-t border-[#2D3025]/10">
                      <video
                        src={activeVideoSrc}
                        poster={media.posterSrc}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        className="w-[140px] aspect-[512/988] mx-auto rounded-lg border border-[#2D3025]/20"
                      />
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* 3. COMPACT ACCESSIBLE FOOTER (Progress indicator + Full-width Oxblood CTA, no duplicate Back button) */}
      <footer className="relative z-10 flex-shrink-0 w-full max-w-lg mx-auto pt-1 border-t border-[#2D3025]/8 bg-[#FAF9F5]">
        <div className="flex items-center justify-center gap-0.5 -my-2.5" role="tablist" aria-label={t.step_label}>
          {[0, 1, 2].map((idx) => {
            const isCurrent = cardIndex === idx;
            const dotLabel = (t.go_to_card || 'Go to card {index}').replace('{index}', String(idx + 1));
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={dotLabel}
                onClick={() => handleGoTo(idx)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`h-[7px] rounded-full transition-all duration-200 block ${
                    isCurrent
                      ? 'w-5 bg-[#800020]'
                      : 'w-[7px] bg-[#2D3025]/22 hover:bg-[#2D3025]/40'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="pt-1">
          <button
            type="button"
            data-testid="onboarding-next-cta"
            onClick={handleNext}
            className="w-full min-h-[46px] py-2.5 px-5 rounded-full bg-[#800020] hover:bg-[#660019] text-[#FAF9F5] font-sans font-bold text-[12.5px] uppercase tracking-[0.14em] shadow-[0_4px_14px_rgba(128,0,32,0.22)] transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>{cardIndex === 2 ? t.start : t.next}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </footer>
    </motion.div>
  );
}

export default OnboardingOverlay;
