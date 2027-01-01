/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Group — Borderless Raised 3D Interactive Eight-Country Radial Selector
 * & 2.5s CSS Signature Opening Animation (1.2s stationary hold + 1.3s transition)
 *
 * Renders on exact IDEMO agreed ivory (#FAF9F5) with zero outer card border
 * and zero bottom navigation bar. Uses eight optimised WebP derivatives
 * (Serbia, Turkey, Hungary, Greece, Croatia, Italy, Montenegro, Spain —
 * clockwise from 12 o'clock) inside sculpted 45-degree wedges with equal
 * photographic prominence and a subtly pulsating 3D crystal half-sphere GO dome.
 *
 * Separation invariant:
 * - Operational CountryId / COUNTRIES registries remain unchanged (4 live destinations).
 * - Upcoming countries (Turkey, Greece, Italy, Spain) carry no operationalCountryId
 *   and open a localized 7-language Coming Soon ivory modal without mutating active
 *   destination, persisted preferences, or triggering data fetches.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import IdemoLogo from './IdemoLogo';
import PrivacyPolicyContent from './PrivacyPolicyContent';
import serbiaSelectorOptImg from '../assets/images/selector_opt/selector_serbia.webp';
import turkeySelectorOptImg from '../assets/images/selector_opt/selector_turkey.webp';
import hungarySelectorOptImg from '../assets/images/selector_opt/selector_hungary.webp';
import greeceSelectorOptImg from '../assets/images/selector_opt/selector_greece.webp';
import croatiaSelectorOptImg from '../assets/images/selector_opt/selector_croatia.webp';
import italySelectorOptImg from '../assets/images/selector_opt/selector_italy.webp';
import montenegroSelectorOptImg from '../assets/images/selector_opt/selector_montenegro.webp';
import spainSelectorOptImg from '../assets/images/selector_opt/selector_spain.webp';
import {
  COUNTRIES,
  CountryConfig,
  CountryId,
  DEFAULT_COUNTRY_ID,
  findCountryConfigStrict,
  getLivePublicCountries,
  subscribeDynamicCountryRegistry,
} from '../config/countries';
import { type UpcomingCountryId } from '../lib/canonicalLinks';
import { resolveCountrySpotlightLabel } from '../config/countrySpotlights';
import {
  SIGNATURE_JOURNEY_SAFETY_MS,
  selectSignatureOpeningVariant,
  type SignatureOpeningVariant,
} from '../lib/signatureOpeningAnimations';
import { SignatureOpeningWordmark } from './SignatureOpeningWordmark';

export type SelectorCountryId = CountryId | UpcomingCountryId;

export interface SelectorCountryEntry {
  id: SelectorCountryId;
  /** Present only for operational destinations registered in src/config/countries.ts */
  operationalCountryId?: CountryId;
  imageUrl: string;
  /** Image box inside 600x600 SVG centered cleanly over each 45-degree wedge */
  imgBox: { x: number; y: number; w: number; h: number };
  /** SVG preserveAspectRatio alignment for wedge framing */
  preserveAspectRatio: string;
}

export function deriveSelectorSegmentAngles(
  index: number,
  total: number
): { startDeg: number; endDeg: number; midDeg: number; reverseLabelArc: boolean } {
  const stepDeg = 360 / total;
  const midDeg = -90 + index * stepDeg;
  return {
    startDeg: midDeg - stepDeg / 2,
    endDeg: midDeg + stepDeg / 2,
    midDeg,
    // Bottom-half segments (4:30, 6:00, 7:30) read upright counter-clockwise
    reverseLabelArc: midDeg > 0 && midDeg < 180,
  };
}

interface CountrySelectorScreenProps {
  initialCountryId?: CountryId;
  initialUpcomingCountryId?: UpcomingCountryId | null;
  onClearInitialUpcomingCountry?: () => void;
  playOpeningAnimation?: boolean;
  onOpeningAnimationComplete?: () => void;
  language: string;
  setLanguage: (lang: string) => void;
  onSelectCountry: (countryId: CountryId) => void;
  onEmblemTap?: () => void;
  triggerHaptic?: (pattern?: number | number[]) => void;
  /** True ONLY when an authorised Studio session is actively previewing operational drafts */
  isPreviewMode?: boolean;
}

const CX = 300;
const CY = 300;
const R_DOME = 66;
const R_WHEEL = 208;
const R_LABEL_UPPER = 242;
const R_LABEL_LOWER = 262;
const R_HIT_OUTER = 286;
const LABEL_ARC_HALF_SPAN_DEG = 32;
const OPENING_PREPARE_TIMEOUT_MS = 1200;

/**
 * Universal radial geometry relative to the wheel center (CX, CY).
 * Enforces: wheel rim radius < spotlight text radius < country name radius
 * across every quadrant, including reversed lower-semicircle textPaths.
 */
export const SELECTOR_RADIAL_GEOMETRY = {
  wheelRadius: R_WHEEL,
  labelRadiusUpper: R_LABEL_UPPER,
  labelRadiusLower: R_LABEL_LOWER,
  spotlightBandInnerRadius: R_LABEL_UPPER - 19, // 223 — Serbia benchmark preserved verbatim
  spotlightLowerOpticalOffset: 13, // ~9.5px cap height + 3.5px optical balance for downward rim shadow & title x-height
} as const;

export function deriveSelectorLabelRadii(reverseLabelArc: boolean): {
  labelRadius: number;
  spotlightRadius: number;
} {
  const labelRadius = reverseLabelArc ? R_LABEL_LOWER : R_LABEL_UPPER;
  // Clockwise arcs (upper semicircle): SVG <textPath> glyphs grow outward from baseline (223 -> ~232.5).
  // Reversed counter-clockwise arcs (lower semicircle): glyphs grow inward from baseline (236 -> ~226.5),
  // optically centered strictly between the wheel rim (208 + rim highlight/shadow) and country title (~242..262).
  const spotlightRadius = reverseLabelArc
    ? SELECTOR_RADIAL_GEOMETRY.spotlightBandInnerRadius +
      SELECTOR_RADIAL_GEOMETRY.spotlightLowerOpticalOffset
    : SELECTOR_RADIAL_GEOMETRY.spotlightBandInnerRadius;
  return { labelRadius, spotlightRadius };
}

/**
 * Shared responsive opening geometry derived directly from:
 * - Official tight IdemoLogo viewBox: "50 46 750 208" (center 425, 150; I/E/M cap height 160;
 *   letter O circle cx=720, cy=150, r=62, strokeWidth=36 -> outer diameter 160, gap after M = 30).
 * - Country selector wheel viewBox: "0 0 600 600" (center 300, 300; visible photographic diameter 416 = 2 * R_WHEEL).
 * Both layers share an exact S x S square stage so wheel center (300,300) maps to exact O center (720,150)
 * with 0.0px vertical or spacing drift across every viewport width and aspect ratio.
 */
export const OPENING_WORDMARK_GEOMETRY = {
  logoViewBox: { x: 50, y: 46, width: 750, height: 208 },
  logoCenter: { x: 425, y: 150 },
  letterO: { cx: 720, cy: 150, outerDiameter: 160, gapAfterM: 30 },
  wheelViewBoxSize: 600,
  wheelCenter: { x: CX, y: CY },
  wheelVisibleDiameter: R_WHEEL * 2,
  wordmarkWidthPct: 85.4625,
  wordmarkHeightPct: Number(((208 / 750) * 85.4625).toFixed(4)), // 23.7016%
  wheelInitialTranslateXPct: Number((((720 - 425) / 750) * 85.4625).toFixed(5)), // 33.61525%
  wheelInitialTranslateYPct: Number((((150 - 150) / 750) * 85.4625).toFixed(5)), // 0%
  wheelInitialScale: Number(((((160 / 750) * 0.854625) / ((R_WHEEL * 2) / 600))).toFixed(6)), // 0.262962
} as const;

export const OPENING_TIMING = {
  holdMs: 1200,
  idemFadeMs: 580,
  wheelExpandMs: 800,
  revealMs: 500,
  transitionMs: 1300,
  totalMs: 2500,
} as const;

const OPENING_SAFETY_FALLBACK_MS = OPENING_TIMING.totalMs + 600; // 3100ms (600ms safety buffer)
const OPENING_HANDOFF_SAFETY_MS = Math.min(
  OPENING_SAFETY_FALLBACK_MS,
  OPENING_TIMING.transitionMs + 600
); // 1900ms bounded handoff safety buffer

type OpeningPhase = 'preparing' | 'journey' | 'handoff' | 'done';

function preloadAndDecodeImage(src: string): Promise<void> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish);
      } else {
        finish();
      }
    };
    img.onerror = finish;
    img.src = src;
    if (img.complete) {
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish);
      } else {
        finish();
      }
    }
  });
}

export const COUNTRY_DISPLAY_TITLE: Record<SelectorCountryId, Record<string, string>> = {
  serbia: {
    en: 'Serbia',
    sr: 'Srbija',
    hu: 'Szerbia',
    de: 'Serbien',
    es: 'Serbia',
    ru: 'Сербия',
    zh: '塞尔维亚',
  },
  turkey: {
    en: 'Turkey',
    sr: 'Turska',
    hu: 'Törökország',
    de: 'Türkei',
    es: 'Turquía',
    ru: 'Турция',
    zh: '土耳其',
  },
  hungary: {
    en: 'Hungary',
    sr: 'Mađarska',
    hu: 'Magyarország',
    de: 'Ungarn',
    es: 'Hungría',
    ru: 'Венгрия',
    zh: '匈牙利',
  },
  greece: {
    en: 'Greece',
    sr: 'Grčka',
    hu: 'Görögország',
    de: 'Griechenland',
    es: 'Grecia',
    ru: 'Греция',
    zh: '希腊',
  },
  croatia: {
    en: 'Croatia',
    sr: 'Hrvatska',
    hu: 'Horvátország',
    de: 'Kroatien',
    es: 'Croacia',
    ru: 'Хорватия',
    zh: '克罗地亚',
  },
  italy: {
    en: 'Italy',
    sr: 'Italija',
    hu: 'Olaszország',
    de: 'Italien',
    es: 'Italia',
    ru: 'Италия',
    zh: '意大利',
  },
  montenegro: {
    en: 'Montenegro',
    sr: 'Crna Gora',
    hu: 'Montenegró',
    de: 'Montenegro',
    es: 'Montenegro',
    ru: 'Черногория',
    zh: '黑山',
  },
  spain: {
    en: 'Spain',
    sr: 'Španija',
    hu: 'Spanyolország',
    de: 'Spanien',
    es: 'España',
    ru: 'Испания',
    zh: '西班牙',
  },
};

/**
 * Single ordered selector configuration (clockwise from 12 o'clock).
 * Wedge angles and curved-label orientation are derived purely from array position.
 * Operational availability is derived solely from COUNTRIES[operationalCountryId].publicLaunchStatus.
 */
export const SELECTOR_COUNTRIES: readonly SelectorCountryEntry[] = [
  {
    id: 'serbia',
    operationalCountryId: 'serbia',
    imageUrl: serbiaSelectorOptImg,
    imgBox: { x: 185, y: 86, w: 230, h: 156 },
    preserveAspectRatio: 'xMidYMid slice',
  },
  {
    id: 'turkey',
    imageUrl: turkeySelectorOptImg,
    imgBox: { x: 318, y: 100, w: 182, h: 182 },
    preserveAspectRatio: 'xMidYMid slice',
  },
  {
    id: 'hungary',
    operationalCountryId: 'hungary',
    imageUrl: hungarySelectorOptImg,
    imgBox: { x: 356, y: 194, w: 162, h: 214 },
    preserveAspectRatio: 'xMidYMid slice',
  },
  {
    id: 'greece',
    imageUrl: greeceSelectorOptImg,
    // Upper-frame crop isolates the Oia blue domes, bougainvillea, and Aegean caldera cleanly above the stairs
    imgBox: { x: 320, y: 316, w: 182, h: 218 },
    preserveAspectRatio: 'xMidYMin slice',
  },
  {
    id: 'croatia',
    operationalCountryId: 'croatia',
    imageUrl: croatiaSelectorOptImg,
    imgBox: { x: 185, y: 356, w: 230, h: 158 },
    preserveAspectRatio: 'xMidYMid slice',
  },
  {
    id: 'italy',
    imageUrl: italySelectorOptImg,
    imgBox: { x: 96, y: 318, w: 190, h: 190 },
    preserveAspectRatio: 'xMidYMid slice',
  },
  {
    id: 'montenegro',
    operationalCountryId: 'montenegro',
    imageUrl: montenegroSelectorOptImg,
    imgBox: { x: 84, y: 196, w: 162, h: 214 },
    preserveAspectRatio: 'xMidYMid slice',
  },
  {
    id: 'spain',
    imageUrl: spainSelectorOptImg,
    imgBox: { x: 112, y: 104, w: 184, h: 184 },
    preserveAspectRatio: 'xMidYMid slice',
  },
];

/**
 * Dynamic availability control:
 * - Resolves live/preview availability against the unified static + dynamic country registry.
 * - Test countries (`isTestCountry === true`) are NEVER publicly available.
 * - Upcoming countries automatically activate once their authoritative DB status is `LIVE`.
 */
export function resolveOperationalCountryIdForEntry(
  entry: Pick<SelectorCountryEntry, 'id' | 'operationalCountryId'>,
  isAuthorizedStudioPreview = false
): CountryId | null {
  const candidateId = entry.operationalCountryId || entry.id;
  const config = findCountryConfigStrict(candidateId);
  if (!config) return null;
  if (config.isTestCountry && !isAuthorizedStudioPreview) return null;
  if (isAuthorizedStudioPreview || config.publicLaunchStatus === 'LIVE') {
    return config.id;
  }
  return null;
}

export function isSelectorCountryAvailable(
  entry: Pick<SelectorCountryEntry, 'id' | 'operationalCountryId'>,
  isAuthorizedStudioPreview = false
): boolean {
  return resolveOperationalCountryIdForEntry(entry, isAuthorizedStudioPreview) !== null;
}

export function resolveOpeningAnimationEligibility(opts: {
  playOpeningAnimation: boolean;
  prefersReducedMotion: boolean;
  hasInitialUpcomingModal: boolean;
}): boolean {
  if (!opts.playOpeningAnimation) return false;
  if (opts.prefersReducedMotion) return false;
  if (opts.hasInitialUpcomingModal) return false;
  return true;
}

export interface ComingSoonModalCopy {
  kicker: string;
  title: string;
  body: string;
  dismissLabel: string;
}

export function getComingSoonCopy(
  countryId: SelectorCountryId,
  language: string
): ComingSoonModalCopy {
  const name =
    COUNTRY_DISPLAY_TITLE[countryId]?.[language] ||
    COUNTRY_DISPLAY_TITLE[countryId]?.en ||
    countryId;

  switch (language) {
    case 'sr':
      return {
        kicker: 'Uskoro u IDEMO',
        title: name,
        body: `IDEMO ${name} se trenutno pažljivo kurira sa lokalnim stručnjacima i proverenim partnerima. U međuvremenu istražite Srbiju, Crnu Goru, Hrvatsku i Mađarsku.`,
        dismissLabel: 'Nazad na destinacije',
      };
    case 'hu':
      return {
        kicker: 'Hamarosan az IDEMO-ban',
        title: name,
        body: `Az IDEMO ${name} jelenleg helyi szakértőkkel és ellenőrzött partnerekkel készül. Addig is fedezze fel Szerbiát, Montenegrót, Horvátországot és Magyarországot.`,
        dismissLabel: 'Vissza az úti célokhoz',
      };
    case 'de':
      return {
        kicker: 'Demnächst bei IDEMO',
        title: name,
        body: `IDEMO ${name} wird derzeit gemeinsam mit lokalen Experten und geprüften Partnern kuratiert. Entdecken Sie in der Zwischenzeit Serbien, Montenegro, Kroatien und Ungarn.`,
        dismissLabel: 'Zurück zu den Reisezielen',
      };
    case 'es':
      return {
        kicker: 'Próximamente en IDEMO',
        title: name,
        body: `IDEMO ${name} se está preparando actualmente junto con expertos locales y socios verificados. Mientras tanto, explore Serbia, Montenegro, Croacia y Hungría.`,
        dismissLabel: 'Volver a destinos',
      };
    case 'ru':
      return {
        kicker: 'Скоро в IDEMO',
        title: name,
        body: `IDEMO ${name} сейчас бережно готовится вместе с местными экспертами и проверенными партнёрами. А пока откройте для себя Сербию, Черногорию, Хорватию и Венгрию.`,
        dismissLabel: 'К списку стран',
      };
    case 'zh':
      return {
        kicker: '即将上线 IDEMO',
        title: name,
        body: `IDEMO ${name}正在与当地专家及严选合作伙伴共同策划中。在此期间，欢迎先探索塞尔维亚、黑山、克罗地亚和匈牙利。`,
        dismissLabel: '返回目的地',
      };
    case 'en':
    default:
      return {
        kicker: 'Coming Soon to IDEMO',
        title: name,
        body: `IDEMO ${name} is currently being curated with local experts and vetted partners. In the meantime, explore Serbia, Montenegro, Croatia, and Hungary.`,
        dismissLabel: 'Back to Destinations',
      };
  }
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

export function describeAnnularWedge(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
): string {
  const outerStart = polarToCartesian(cx, cy, outerR, startDeg);
  const outerEnd = polarToCartesian(cx, cy, outerR, endDeg);
  const innerEnd = polarToCartesian(cx, cy, innerR, endDeg);
  const innerStart = polarToCartesian(cx, cy, innerR, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function describeArcPath(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
  reverse = false
): string {
  const fromDeg = reverse ? endDeg : startDeg;
  const toDeg = reverse ? startDeg : endDeg;
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  const sweepFlag = reverse ? 0 : 1;
  const start = polarToCartesian(cx, cy, radius, fromDeg);
  const end = polarToCartesian(cx, cy, radius, toDeg);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const CountrySelectorScreen: React.FC<CountrySelectorScreenProps> = ({
  initialCountryId = DEFAULT_COUNTRY_ID,
  initialUpcomingCountryId = null,
  onClearInitialUpcomingCountry,
  playOpeningAnimation = false,
  onOpeningAnimationComplete,
  language,
  onSelectCountry,
  onEmblemTap,
  triggerHaptic,
  isPreviewMode = false,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [openingVariant] = useState<SignatureOpeningVariant>(() =>
    selectSignatureOpeningVariant()
  );
  const [openingPhase, setOpeningPhase] = useState<OpeningPhase>(() =>
    resolveOpeningAnimationEligibility({
      playOpeningAnimation,
      prefersReducedMotion,
      hasInitialUpcomingModal: Boolean(initialUpcomingCountryId),
    })
      ? 'preparing'
      : 'done'
  );
  const [imagesReady, setImagesReady] = useState<boolean>(() => openingPhase === 'done');
  const [isDocumentVisible, setIsDocumentVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );

  const isOpeningAnimating = openingPhase !== 'done';
  const isOpeningJourney = openingPhase === 'preparing' || openingPhase === 'journey';
  const isOpeningHandoff = openingPhase === 'handoff';
  const isOpeningPaused = openingPhase === 'preparing';

  const [registryTick, setRegistryTick] = useState(0);
  useEffect(() => subscribeDynamicCountryRegistry(() => setRegistryTick((n) => n + 1)), []);

  // Starts null so all 8 countries shine with equal photographic prominence on entry;
  // selecting an active country gently fades the other 7.
  const [selectedId, setSelectedId] = useState<CountryId | null>(null);
  const [pressedWedgeId, setPressedWedgeId] = useState<SelectorCountryId | null>(null);
  const [isCenterPressed, setIsCenterPressed] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [comingSoonCountryId, setComingSoonCountryId] = useState<SelectorCountryId | null>(
    initialUpcomingCountryId
  );

  const launchTimerRef = useRef<number | null>(null);
  const openingTimerRef = useRef<number | null>(null);
  const openingCompletedRef = useRef<boolean>(false);
  const lastSkipStampRef = useRef<number>(0);
  const onOpeningAnimationCompleteRef = useRef(onOpeningAnimationComplete);

  useEffect(() => {
    onOpeningAnimationCompleteRef.current = onOpeningAnimationComplete;
  }, [onOpeningAnimationComplete]);

  const completeOpeningAnimation = useCallback(() => {
    if (openingTimerRef.current !== null) {
      window.clearTimeout(openingTimerRef.current);
      openingTimerRef.current = null;
    }
    setImagesReady(true);
    setOpeningPhase('done');
    if (!openingCompletedRef.current) {
      openingCompletedRef.current = true;
      onOpeningAnimationCompleteRef.current?.();
    }
  }, []);

  const advanceJourneyToHandoff = useCallback(() => {
    if (openingTimerRef.current !== null) {
      window.clearTimeout(openingTimerRef.current);
      openingTimerRef.current = null;
    }
    setImagesReady(true);
    setOpeningPhase((prev) => (prev === 'preparing' || prev === 'journey' ? 'handoff' : prev));
  }, []);

  const handleOpeningSkip = useCallback(
    (source: 'pointer' | 'click' | 'keyboard') => {
      const now = Date.now();
      // Prevent a single tap's pointerdown + click pair from skipping both journey and handoff
      if (source === 'click' && now - lastSkipStampRef.current < 260) {
        return;
      }
      lastSkipStampRef.current = now;
      if (openingPhase === 'preparing' || openingPhase === 'journey') {
        advanceJourneyToHandoff();
        return;
      }
      if (openingPhase === 'handoff') {
        completeOpeningAnimation();
      }
    },
    [openingPhase, advanceJourneyToHandoff, completeOpeningAnimation]
  );

  // Sync deep-linked upcoming country modal if provided after initial mount
  useEffect(() => {
    if (initialUpcomingCountryId) {
      const operational = resolveOperationalCountryIdForEntry(
        { id: initialUpcomingCountryId },
        isPreviewMode
      );
      if (operational) {
        setComingSoonCountryId(null);
        onClearInitialUpcomingCountry?.();
      } else {
        setComingSoonCountryId(initialUpcomingCountryId);
        completeOpeningAnimation();
      }
    }
  }, [initialUpcomingCountryId, isPreviewMode, registryTick, completeOpeningAnimation, onClearInitialUpcomingCountry]);

  // Dismiss any open Coming Soon modal automatically if Supabase LIVE sync unlocks that country
  useEffect(() => {
    if (!comingSoonCountryId) return;
    const operational = resolveOperationalCountryIdForEntry(
      { id: comingSoonCountryId },
      isPreviewMode
    );
    if (operational) {
      setComingSoonCountryId(null);
      onClearInitialUpcomingCountry?.();
    }
  }, [comingSoonCountryId, isPreviewMode, registryTick, onClearInitialUpcomingCountry]);

  // Honor reduced motion immediately and notify parent if animation was skipped on mount
  useEffect(() => {
    if (openingPhase === 'done') {
      if (playOpeningAnimation && !openingCompletedRef.current) {
        openingCompletedRef.current = true;
        onOpeningAnimationCompleteRef.current?.();
      }
      return;
    }
    if (prefersReducedMotion) {
      completeOpeningAnimation();
    }
  }, [openingPhase, prefersReducedMotion, playOpeningAnimation, completeOpeningAnimation]);

  // Track document visibility while preparing so opening never starts prematurely in a hidden tab/WebView
  useEffect(() => {
    if (openingPhase !== 'preparing') return;
    if (typeof document === 'undefined') {
      setIsDocumentVisible(true);
      return;
    }
    const syncVisibility = () => {
      setIsDocumentVisible(document.visibilityState !== 'hidden');
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, [openingPhase]);

  // Preload & decode all 8 WebPs in parallel with a bounded cap so cold Android never paints blank wedges
  useEffect(() => {
    if (openingPhase !== 'preparing' || imagesReady) return;
    let cancelled = false;
    const capTimer = window.setTimeout(() => {
      if (!cancelled) setImagesReady(true);
    }, OPENING_PREPARE_TIMEOUT_MS);

    Promise.allSettled(SELECTOR_COUNTRIES.map((entry) => preloadAndDecodeImage(entry.imageUrl))).then(
      () => {
        if (!cancelled) {
          window.clearTimeout(capTimer);
          setImagesReady(true);
        }
      }
    );

    return () => {
      cancelled = true;
      window.clearTimeout(capTimer);
    };
  }, [openingPhase, imagesReady]);

  // Once decoded and visible, wait 2 painted frames (rAF -> rAF) before starting the 2.8s signature journey
  useEffect(() => {
    if (openingPhase !== 'preparing' || !imagesReady || !isDocumentVisible || prefersReducedMotion) {
      return;
    }
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setOpeningPhase((prev) => (prev === 'preparing' ? 'journey' : prev));
      });
    });
    return () => {
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [openingPhase, imagesReady, isDocumentVisible, prefersReducedMotion]);

  // Bounded safety fallback for both signature journey and existing handoff transition
  useEffect(() => {
    if (openingPhase === 'journey') {
      openingTimerRef.current = window.setTimeout(() => {
        advanceJourneyToHandoff();
      }, SIGNATURE_JOURNEY_SAFETY_MS);
    } else if (openingPhase === 'handoff') {
      openingTimerRef.current = window.setTimeout(() => {
        completeOpeningAnimation();
      }, OPENING_HANDOFF_SAFETY_MS);
    } else {
      return;
    }

    return () => {
      if (openingTimerRef.current !== null) {
        window.clearTimeout(openingTimerRef.current);
        openingTimerRef.current = null;
      }
    };
  }, [openingPhase, advanceJourneyToHandoff, completeOpeningAnimation]);

  // Keyboard skip support (Escape / Space / Enter) during opening animation
  useEffect(() => {
    if (!isOpeningAnimating) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleOpeningSkip('keyboard');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpeningAnimating, handleOpeningSkip]);

  // Close Coming Soon modal cleanly on Escape key
  useEffect(() => {
    if (!comingSoonCountryId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setComingSoonCountryId(null);
        onClearInitialUpcomingCountry?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [comingSoonCountryId, onClearInitialUpcomingCountry]);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
      if (openingTimerRef.current !== null) {
        window.clearTimeout(openingTimerRef.current);
      }
    };
  }, []);

  const getDisplayName = (countryId: SelectorCountryId): string => {
    const operationalConfig = findCountryConfigStrict(countryId);
    return (
      COUNTRY_DISPLAY_TITLE[countryId]?.[language] ||
      COUNTRY_DISPLAY_TITLE[countryId]?.en ||
      operationalConfig?.name[language] ||
      operationalConfig?.name.en ||
      operationalConfig?.nativeName ||
      countryId
    );
  };

  const triggerDestinationEntry = (targetId: CountryId, delayMs: number) => {
    if (isEntering) return;
    setIsEntering(true);
    setSelectedId(targetId);
    triggerHaptic?.([10, 22]);

    if (launchTimerRef.current !== null) {
      window.clearTimeout(launchTimerRef.current);
    }

    launchTimerRef.current = window.setTimeout(() => {
      onSelectCountry(targetId);
    }, prefersReducedMotion ? Math.min(delayMs, 120) : delayMs);
  };

  const handleSegmentSelect = (entry: SelectorCountryEntry) => {
    if (isOpeningAnimating || isEntering) return;

    const operationalId = resolveOperationalCountryIdForEntry(entry, isPreviewMode);
    if (!operationalId) {
      triggerHaptic?.(6);
      setComingSoonCountryId(entry.id);
      return;
    }

    // If this active country is already selected and isolated, tapping it again confirms direct entry.
    if (selectedId === operationalId) {
      triggerDestinationEntry(operationalId, 160);
      return;
    }

    // First tap selects the country & smoothly fades the other 7;
    // pressing the pulsating central GO dome (or tapping again) enters directly.
    triggerHaptic?.(10);
    setSelectedId(operationalId);
  };

  const handleCenterGoClick = () => {
    if (isOpeningAnimating || isEntering) return;
    const fallbackConfig = findCountryConfigStrict(initialCountryId);
    const canUseInitial = Boolean(
      fallbackConfig &&
        (!fallbackConfig.isTestCountry || isPreviewMode) &&
        (isPreviewMode || fallbackConfig.publicLaunchStatus === 'LIVE')
    );
    const fallbackId = canUseInitial ? initialCountryId : DEFAULT_COUNTRY_ID;
    const targetId = selectedId ?? fallbackId;

    if (!selectedId) {
      triggerDestinationEntry(targetId, 420);
    } else {
      triggerDestinationEntry(targetId, 180);
    }
  };

  const closeComingSoonModal = () => {
    triggerHaptic?.(6);
    setComingSoonCountryId(null);
    onClearInitialUpcomingCountry?.();
  };

  const segments = useMemo(() => {
    const total = SELECTOR_COUNTRIES.length;
    return SELECTOR_COUNTRIES.map((seg, index) => {
      const { startDeg, endDeg, midDeg, reverseLabelArc } = deriveSelectorSegmentAngles(
        index,
        total
      );
      const rad = (midDeg * Math.PI) / 180;
      const liftDist = 7;
      const { labelRadius, spotlightRadius } = deriveSelectorLabelRadii(reverseLabelArc);
      const dynamicCfg = findCountryConfigStrict(seg.operationalCountryId || seg.id);
      const effectiveImageUrl =
        !seg.operationalCountryId &&
        dynamicCfg?.wheelImage &&
        !dynamicCfg.wheelImage.includes('serbia')
          ? dynamicCfg.wheelImage
          : seg.imageUrl;
      return {
        ...seg,
        imageUrl: effectiveImageUrl,
        startDeg,
        endDeg,
        midDeg,
        reverseLabelArc,
        liftX: Math.cos(rad) * liftDist,
        liftY: Math.sin(rad) * liftDist,
        pressX: -Math.cos(rad) * 2.5,
        pressY: -Math.sin(rad) * 2.5 + 3,
        wedgePath: describeAnnularWedge(
          CX,
          CY,
          R_DOME + 2,
          R_WHEEL,
          startDeg + 0.9,
          endDeg - 0.9
        ),
        hitSectorPath: describeAnnularWedge(
          CX,
          CY,
          R_DOME,
          R_HIT_OUTER,
          startDeg,
          endDeg
        ),
        rimHighlightArc: describeArcPath(
          CX,
          CY,
          R_WHEEL + 4,
          startDeg + 3,
          endDeg - 3
        ),
        labelArcPath: describeArcPath(
          CX,
          CY,
          labelRadius,
          midDeg - LABEL_ARC_HALF_SPAN_DEG,
          midDeg + LABEL_ARC_HALF_SPAN_DEG,
          reverseLabelArc
        ),
        spotlightArcPath: describeArcPath(
          CX,
          CY,
          spotlightRadius,
          midDeg - (LABEL_ARC_HALF_SPAN_DEG + 4),
          midDeg + (LABEL_ARC_HALF_SPAN_DEG + 4),
          reverseLabelArc
        ),
      };
    });
  }, [registryTick]);

  // Additional live countries outside the 8 canonical wheel wedges (e.g. 9th+ countries)
  const extraLiveCountries = useMemo(() => {
    const wheelIds = new Set(SELECTOR_COUNTRIES.map((s) => s.id));
    return getLivePublicCountries().filter((c) => !wheelIds.has(c.id));
  }, [registryTick]);

  const activePrivacyCountryId: CountryId = selectedId ?? initialCountryId;
  const activeTargetLabel = getDisplayName(selectedId ?? initialCountryId);
  const comingSoonEntry = comingSoonCountryId
    ? SELECTOR_COUNTRIES.find((entry) => entry.id === comingSoonCountryId) ?? null
    : null;
  const comingSoonCopy = comingSoonCountryId
    ? getComingSoonCopy(comingSoonCountryId, language)
    : null;

  const taglineText =
    language === 'sr'
      ? 'Jer najbolje treba da bude lako pronaći'
      : language === 'hu'
        ? 'Mert a legjobbnak könnyen megtalálhatónak kell lennie'
        : language === 'es'
          ? 'Porque lo mejor debería ser fácil de encontrar'
          : language === 'de'
            ? 'Weil das Beste leicht zu finden sein sollte'
            : language === 'ru'
              ? 'Потому что лучшее должно находиться легко'
              : language === 'zh'
                ? '因为最美好的风景，本应触手可及'
                : 'Because the best should be easy to find';

  const disclaimerLine1 =
    language === 'sr'
      ? 'NEZAVISNI KURIRANI VODIČ ZA REGION. PUTNI SAPUTNIK BEZ PRAĆENJA.'
      : language === 'hu'
        ? 'FÜGGETLEN KURÁTORTI ÚTIKALAUZ. ADATVÉDELEM-ELSŐDLEGES UTAZÁSI TÁRS.'
        : language === 'es'
          ? 'GUÍA CURADA INDEPENDIENTE. COMPAÑERO DE VIAJE CON PRIVACIDAD PRIMERO.'
          : language === 'de'
            ? 'UNABHÄNGIGER KURATIERTER REISEFÜHRER. DATENSCHUTZFREUNDLICHER BEGLEITER.'
            : language === 'ru'
              ? 'НЕЗАВИСИМЫЙ КУРИРУЕМЫЙ ПУТЕВОДИТЕЛЬ. ПРИВАТНЫЙ СПУТНИК В ПУТЕШЕСТВИИ.'
              : language === 'zh'
                ? '独立精选旅行指南。注重隐私的专属旅伴。'
                : 'INDEPENDENT CURATED TRAVEL GUIDE. PRIVACY-FIRST TRAVEL COMPANION.';

  const disclaimerLine2 =
    language === 'sr'
      ? 'BEZ NALOGA • BEZ PRAĆENJA • BEZ REKLAMA'
      : language === 'hu'
        ? 'FIÓK NÉLKÜL • KÖVETÉS NÉLKÜL • REKLÁMOK NÉLKÜL'
        : language === 'es'
          ? 'SIN CUENTAS • SIN RASTREO • SIN ANUNCIOS'
          : language === 'de'
            ? 'OHNE KONTO • OHNE TRACKING • OHNE WERBUNG'
            : language === 'ru'
              ? 'БЕЗ АККАУНТОВ • БЕЗ СЛЕЖКИ • БЕЗ РЕКЛАМЫ'
              : language === 'zh'
                ? '无需注册 • 零追踪 • 无广告'
                : 'NO ACCOUNTS • NO TRACKING • NO ADS';

  const privacyLabel =
    language === 'sr'
      ? 'POLITIKA PRIVATNOSTI'
      : language === 'hu'
        ? 'ADATVÉDELMI IRÁNYELVEK'
        : language === 'es'
          ? 'POLÍTICA DE PRIVACIDAD'
          : language === 'de'
            ? 'DATENSCHUTZERKLÄRUNG'
            : language === 'ru'
              ? 'ПОЛИТИКА КОНФИДЕНЦИАЛЬНОСТИ'
              : language === 'zh'
                ? '隐私政策'
                : 'PRIVACY POLICY';

  return (
    <motion.div
      initial={isOpeningAnimating ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: isOpeningAnimating ? 0 : 0.24 }}
      data-testid="country-selector-screen"
      data-opening-animating={isOpeningAnimating ? 'true' : 'false'}
      data-opening-phase={openingPhase}
      data-opening-variant={openingVariant}
      data-opening-paused={isOpeningPaused ? 'true' : 'false'}
      className={`fixed inset-0 z-[130] h-full w-full flex flex-col items-center justify-between bg-[#FAF9F5] overflow-hidden select-none border-0 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pt-[max(2rem,env(safe-area-inset-top))] sm:pb-[max(2rem,env(safe-area-inset-bottom))] ${
        isOpeningPaused ? 'idemo-opening-paused' : ''
      }`}
    >
      {/* Tap-to-skip capture layer:
          - First tap during the 2.8s signature journey skips straight to the existing opening transition.
          - A tap during the existing handoff transition immediately settles the selector. */}
      {isOpeningAnimating && (
        <div
          role="presentation"
          data-testid="opening-animation-capture"
          className="fixed inset-0 z-[140] bg-transparent cursor-pointer"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleOpeningSkip('pointer');
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleOpeningSkip('click');
          }}
        />
      )}

      {/* Centered Borderless Editorial Column on Exact IDEMO Off-White (#FAF9F5) */}
      <div className="w-full max-w-[390px] h-full flex flex-col items-center justify-between">
        {/* 1. Top Header: Official IDEMO Logo + Oxblood Tagline (Preserves Hidden 7-Tap Studio Access) */}
        <div
          onAnimationEnd={(e) => {
            if (
              openingPhase === 'handoff' &&
              e.target === e.currentTarget &&
              e.animationName === 'idemo-opening-chrome-reveal'
            ) {
              completeOpeningAnimation();
            }
          }}
          className={`flex flex-col items-center text-center shrink-0 pt-1 ${
            isOpeningHandoff
              ? 'idemo-opening-chrome idemo-opening-handoff'
              : isOpeningJourney
                ? 'idemo-journey-hidden'
                : ''
          }`}
        >
          <button
            type="button"
            onClick={onEmblemTap}
            aria-label="IDEMO"
            className="inline-flex items-center justify-center min-h-[44px] px-3 bg-transparent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/50 rounded-xl"
            style={{ touchAction: 'manipulation' }}
          >
            <IdemoLogo
              showBg={false}
              tight
              className="w-[162px] h-[45px] xs:w-[180px] xs:h-[50px]"
            />
          </button>
          <p className="mt-2 font-serif italic text-[15px] xs:text-[16.5px] font-semibold text-[#800020] tracking-[0.01em] leading-snug max-w-[300px]">
            {taglineText}
          </p>
        </div>

        {/* 2. Center Interactive Raised 3D 8-Country Medallion + Signature Opening Wordmark */}
        <div
          className={`idemo-selector-stage-wrap relative flex-1 w-full flex items-center justify-center min-h-0 my-1 ${
            openingPhase === 'preparing' && !imagesReady ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div
            data-testid="country-selector-stage"
            className="idemo-selector-stage relative shrink-0"
          >
            {/* Opening Wordmark Letters "I [▶] E M" — morph into 1 of 6 signature vehicles, return cleanly, then hand off */}
            {isOpeningAnimating && (
              <SignatureOpeningWordmark
                variant={openingVariant}
                phase={openingPhase}
                segments={segments}
                onJourneyAnimationEnd={advanceJourneyToHandoff}
              />
            )}

            {/* Single Shared Eight-Country Wheel SVG (participates directly in the vehicle journey, then glides & expands) */}
            <div
              data-testid="country-selector-wheel-layer"
              className={`absolute inset-0 w-full h-full ${
                isOpeningHandoff
                  ? 'z-10 idemo-opening-wheel idemo-opening-handoff'
                  : isOpeningJourney
                    ? `${openingVariant === 'bicycle' ? 'z-10' : 'z-20'} idemo-journey-wheel idemo-journey-wheel-${openingVariant}`
                    : 'z-10'
              }`}
            >
              <svg
                viewBox="0 0 600 600"
                width="100%"
                height="100%"
                preserveAspectRatio="xMidYMid meet"
                className="block w-full h-full overflow-visible"
                role="group"
                aria-label="IDEMO Country Selector"
              >
                <defs>
                  {/* Raised 3D multi-layer ambient shadow beneath the full circular medallion */}
                  <filter id="wheel-3d-base-shadow" x="-20%" y="-20%" width="140%" height="145%">
                    <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#231D15" floodOpacity="0.22" />
                    <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#2C2218" floodOpacity="0.14" />
                  </filter>

                  {/* Elevated 3D lift shadow for the active/selected country wedge */}
                  <filter id="quadrant-3d-raised" x="-24%" y="-24%" width="148%" height="152%">
                    <feDropShadow dx="0" dy="16" stdDeviation="14" floodColor="#201610" floodOpacity="0.34" />
                    <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#800020" floodOpacity="0.2" />
                  </filter>

                  {/* Compressed tactile shadow when a wedge is actively pressed down */}
                  <filter id="quadrant-3d-pressed" x="-18%" y="-18%" width="136%" height="140%">
                    <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#201610" floodOpacity="0.28" />
                  </filter>

                  {/* Deep 3D floating elevation + refracted base shadow for the central crystal half-sphere */}
                  <filter id="center-dome-3d-raised" x="-42%" y="-42%" width="184%" height="192%">
                    <feDropShadow dx="0" dy="13" stdDeviation="11" floodColor="#1E1814" floodOpacity="0.34" />
                    <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#6E2634" floodOpacity="0.18" />
                  </filter>

                  {/* Compressed tactile shadow when the central crystal dome is pressed */}
                  <filter id="center-dome-3d-pressed" x="-28%" y="-28%" width="156%" height="156%">
                    <feDropShadow dx="0" dy="2.5" stdDeviation="3.5" floodColor="#1E1814" floodOpacity="0.32" />
                  </filter>

                  {/* Soft internal optical blur for crystal caustic bounce light */}
                  <filter id="crystal-caustic-blur" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="4.5" />
                  </filter>

                  {/* Crisp optical lift shadow for prominent curved country typography */}
                  <filter id="country-label-depth" x="-15%" y="-15%" width="130%" height="130%">
                    <feDropShadow dx="0" dy="1.4" stdDeviation="1.1" floodColor="#231D15" floodOpacity="0.16" />
                  </filter>

                  {/* Subtle recessed depth shadow for the oxblood play mark suspended inside the crystal */}
                  <filter id="crystal-icon-depth" x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#3A0A14" floodOpacity="0.3" />
                  </filter>

                  {/* Raised 3D champagne-stone pedestal lip beneath the circular wheel */}
                  <linearGradient id="pedestal-3d-lip" x1="18%" y1="0%" x2="82%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="48%" stopColor="#DED7C8" />
                    <stop offset="100%" stopColor="#A79C88" />
                  </linearGradient>

                  {/* Top-left directional 3D specular bevel across the sculpted wedge rim */}
                  <linearGradient id="medallion-3d-bevel" x1="15%" y1="10%" x2="85%" y2="90%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.86" />
                    <stop offset="35%" stopColor="#FAF9F5" stopOpacity="0.32" />
                    <stop offset="70%" stopColor="#6B6252" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#2A241C" stopOpacity="0.42" />
                  </linearGradient>

                  {/* Ultra-subtle glass highlight glaze preserving vivid, crystal-clear wedge artwork */}
                  <linearGradient id="wedge-specular-glaze" x1="18%" y1="0%" x2="82%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.07" />
                    <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
                    <stop offset="100%" stopColor="#1E1912" stopOpacity="0.05" />
                  </linearGradient>

                  {/* Clip path for interior crystal refraction layers */}
                  <clipPath id="crystal-dome-clip">
                    <circle cx={CX} cy={CY} r={R_DOME - 1} />
                  </clipPath>

                  {/* Translucent 3D optical crystal half-sphere body gradient */}
                  <radialGradient id="crystal-dome-body" cx="35%" cy="30%" r="72%" fx="32%" fy="26%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                    <stop offset="30%" stopColor="#F6FAFD" stopOpacity="0.86" />
                    <stop offset="62%" stopColor="#E1ECF4" stopOpacity="0.78" />
                    <stop offset="86%" stopColor="#BCCCD9" stopOpacity="0.82" />
                    <stop offset="96%" stopColor="#8EA0B0" stopOpacity="0.72" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.88" />
                  </radialGradient>

                  {/* Subtle spherical inner ambient vignette giving cabochon glass curvature */}
                  <radialGradient id="crystal-dome-curvature" cx="50%" cy="50%" r="50%">
                    <stop offset="56%" stopColor="#FFFFFF" stopOpacity="0" />
                    <stop offset="82%" stopColor="#6E8294" stopOpacity="0.16" />
                    <stop offset="95%" stopColor="#2E3A46" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.55" />
                  </radialGradient>

                  {/* Internal refracted bottom-right caustic glow (light focused through convex glass) */}
                  <radialGradient id="crystal-caustic-glow" cx="55%" cy="62%" r="52%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                    <stop offset="48%" stopColor="#FFF7EA" stopOpacity="0.58" />
                    <stop offset="82%" stopColor="#D7E9F7" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </radialGradient>

                  {/* Sharp upper-left glass window specular reflection crescent */}
                  <linearGradient id="crystal-specular-crescent" x1="18%" y1="5%" x2="72%" y2="95%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
                    <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.62" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
                  </linearGradient>

                  {/* Secondary skylight sheen across upper crystal curve */}
                  <linearGradient id="crystal-dome-gloss" x1="25%" y1="0%" x2="75%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.86" />
                    <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </linearGradient>

                  {/* Fresnel beveled crystal rim gradient */}
                  <linearGradient id="crystal-fresnel-rim" x1="12%" y1="8%" x2="88%" y2="92%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
                    <stop offset="35%" stopColor="#DCE8F2" stopOpacity="0.85" />
                    <stop offset="72%" stopColor="#800020" stopOpacity="0.52" />
                    <stop offset="100%" stopColor="#F5EFE6" stopOpacity="0.92" />
                  </linearGradient>

                  {/* Luminous crystal refraction halo behind the central half-sphere */}
                  <radialGradient id="center-pulse-halo" cx="50%" cy="50%" r="50%">
                    <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.58" />
                    <stop offset="72%" stopColor="#800020" stopOpacity="0.28" />
                    <stop offset="88%" stopColor="#B8D4E8" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#C8A97E" stopOpacity="0" />
                  </radialGradient>

                  {/* Selected wedge oxblood-gold rim highlight */}
                  <linearGradient id="selected-rim-accent" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#D6B585" />
                    <stop offset="50%" stopColor="#800020" />
                    <stop offset="100%" stopColor="#C79F6A" />
                  </linearGradient>

                  {/* Clip paths & curved label text paths for all 8 country segments */}
                  {segments.map((seg) => (
                    <React.Fragment key={`defs-${seg.id}`}>
                      <clipPath id={`country-wedge-clip-${seg.id}`}>
                        <path d={seg.wedgePath} />
                      </clipPath>
                      <path id={`country-label-arc-${seg.id}`} d={seg.labelArcPath} fill="none" />
                      <path id={`country-spotlight-arc-${seg.id}`} d={seg.spotlightArcPath} fill="none" />
                    </React.Fragment>
                  ))}
                </defs>

                {/* Raised 3D Ground Elevation Pedestal under the Circular Medallion */}
                <circle
                  cx={CX}
                  cy={CY + 7}
                  r={R_WHEEL + 4}
                  fill="url(#pedestal-3d-lip)"
                  opacity={selectedId ? 0.22 : 0.96}
                  filter="url(#wheel-3d-base-shadow)"
                  style={{ transition: 'opacity 320ms ease' }}
                  pointerEvents="none"
                />

                {/* Outer Sculpted Cream Bezel Ring */}
                <circle
                  cx={CX}
                  cy={CY}
                  r={R_WHEEL + 4}
                  fill="#FAF9F5"
                  stroke="#E4DFD2"
                  strokeWidth="2.5"
                  opacity={selectedId ? 0.18 : 1}
                  style={{ transition: 'opacity 320ms ease' }}
                  pointerEvents="none"
                />

                {/* Temporary Bauhaus Dark Tire Rim — visible ONLY at peak vehicle formation for wheeled variants */}
                {isOpeningJourney &&
                  (openingVariant === 'racing-car' ||
                    openingVariant === 'bicycle' ||
                    openingVariant === 'train') && (
                    <circle
                      cx={CX}
                      cy={CY}
                      r={R_WHEEL + 8}
                      fill="none"
                      stroke="#0D0E0C"
                      strokeWidth={openingVariant === 'bicycle' ? 14 : 16}
                      className="idemo-ja"
                      pointerEvents="none"
                    />
                  )}

                {/* 8 Independently Sculpted 3D Country Wedges (Equal Photographic Prominence) */}
                {segments.map((seg) => {
                  const resolvedOperationalId = resolveOperationalCountryIdForEntry(
                    seg,
                    isPreviewMode
                  );
                  const isSelected =
                    selectedId !== null && resolvedOperationalId === selectedId;
                  const isOtherFaded = selectedId !== null && !isSelected;
                  const isPressed = pressedWedgeId === seg.id;
                  const displayName = getDisplayName(seg.id);
                  const selectable = resolvedOperationalId !== null;

                  const targetX = isPressed ? seg.pressX : isSelected ? seg.liftX : 0;
                  const targetY = isPressed ? seg.pressY : isSelected ? seg.liftY : 0;
                  const targetScale = isPressed ? 0.966 : isSelected ? 1.028 : isOtherFaded ? 0.985 : 1;
                  // Equal photographic prominence: all 8 destinations shine at opacity 1 in resting state
                  const targetOpacity = isOtherFaded ? 0.1 : 1;
                  const baseFontSize = displayName.length >= 11 ? 23.5 : 26.5;
                  const spotlightLabel =
                    isSelected && resolvedOperationalId !== null
                      ? resolveCountrySpotlightLabel({
                          countryId: resolvedOperationalId,
                          language,
                        })
                      : null;

                  return (
                    <motion.g
                      key={seg.id}
                      role="button"
                      tabIndex={isOpeningAnimating ? -1 : 0}
                      data-testid={`country-quadrant-${seg.id}`}
                      data-country-available={selectable ? 'true' : 'false'}
                      aria-label={
                        selectable
                          ? isSelected
                            ? `Enter ${displayName}`
                            : `Select ${displayName}`
                          : `${displayName} — Coming Soon`
                      }
                      aria-pressed={selectable ? isSelected : undefined}
                      className="cursor-pointer focus:outline-none"
                      style={{
                        transformOrigin: `${CX}px ${CY}px`,
                        touchAction: 'manipulation',
                      }}
                      animate={{
                        x: targetX,
                        y: targetY,
                        scale: targetScale,
                        opacity: targetOpacity,
                      }}
                      transition={{
                        opacity: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
                        x: { type: 'spring', stiffness: 420, damping: 28 },
                        y: { type: 'spring', stiffness: 420, damping: 28 },
                        scale: { type: 'spring', stiffness: 440, damping: 28 },
                      }}
                      onPointerDown={() => {
                        if (!isOpeningAnimating) setPressedWedgeId(seg.id);
                      }}
                      onPointerUp={() => setPressedWedgeId(null)}
                      onPointerLeave={() => setPressedWedgeId(null)}
                      onPointerCancel={() => setPressedWedgeId(null)}
                      onClick={() => handleSegmentSelect(seg)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSegmentSelect(seg);
                        }
                      }}
                    >
                      {/* 3D Shadow Carrier & Base Depth Under the Photographic Wedge */}
                      <path
                        d={seg.wedgePath}
                        fill="#2F261D"
                        fillOpacity={isOtherFaded ? 0.08 : 0.92}
                        filter={
                          isPressed
                            ? 'url(#quadrant-3d-pressed)'
                            : isSelected
                              ? 'url(#quadrant-3d-raised)'
                              : 'url(#wheel-3d-base-shadow)'
                        }
                        pointerEvents="none"
                      />

                      {/* Optimised Destination Photograph Clipped to Sculpted 45-Degree Wedge */}
                      <g clipPath={`url(#country-wedge-clip-${seg.id})`}>
                        <image
                          href={seg.imageUrl}
                          x={seg.imgBox.x}
                          y={seg.imgBox.y}
                          width={seg.imgBox.w}
                          height={seg.imgBox.h}
                          preserveAspectRatio={seg.preserveAspectRatio}
                        />
                      </g>

                      {/* 3D Specular Glass Glaze, Tactile Press Shade & Raised Bevel Edge */}
                      <path
                        d={seg.wedgePath}
                        fill={isPressed ? 'rgba(28, 18, 12, 0.18)' : 'url(#wedge-specular-glaze)'}
                        stroke="url(#medallion-3d-bevel)"
                        strokeWidth={isSelected ? 3.8 : 2.6}
                        pointerEvents="none"
                      />

                      {/* Luminous Champagne-Oxblood Outer Rim Highlight when Selected */}
                      {isSelected && (
                        <motion.path
                          d={seg.rimHighlightArc}
                          fill="none"
                          stroke="url(#selected-rim-accent)"
                          strokeWidth="5"
                          strokeLinecap="round"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 0.95 }}
                          transition={{ duration: 0.24 }}
                          pointerEvents="none"
                        />
                      )}

                      {/* Prominent Curved Country Title Along the Medallion Rim (revealed during handoff) */}
                      <g
                        className={
                          isOpeningHandoff
                            ? 'idemo-opening-labels idemo-opening-handoff'
                            : isOpeningJourney
                              ? 'idemo-journey-hidden'
                              : ''
                        }
                      >
                        <text
                          fill={isSelected ? '#800020' : '#1A1C15'}
                          fontSize={isSelected ? baseFontSize + 2 : baseFontSize}
                          fontWeight={isSelected ? '900' : '800'}
                          letterSpacing="0.045em"
                          filter="url(#country-label-depth)"
                          style={{
                            fontFamily: 'var(--font-serif)',
                            transition: 'fill 220ms ease, font-size 220ms ease',
                          }}
                          pointerEvents="none"
                        >
                          <textPath
                            href={`#country-label-arc-${seg.id}`}
                            startOffset="50%"
                            textAnchor="middle"
                          >
                            {displayName}
                          </textPath>
                        </text>
                        {spotlightLabel && (
                          <motion.text
                            data-testid={`country-spotlight-${seg.id}`}
                            fill="#800020"
                            fontSize={13}
                            fontWeight="700"
                            letterSpacing="0.18em"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 0.94 }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            style={{
                              fontFamily: 'var(--font-sans)',
                            }}
                            pointerEvents="none"
                          >
                            <textPath
                              href={`#country-spotlight-arc-${seg.id}`}
                              startOffset="50%"
                              textAnchor="middle"
                            >
                              {spotlightLabel}
                            </textPath>
                          </motion.text>
                        )}
                      </g>

                      {/* Generous Full-Sector Hit Area (Wedge + Curved Label) */}
                      <path d={seg.hitSectorPath} fill="transparent" />
                    </motion.g>
                  );
                })}

                {/* Central 3D Crystal Half-Sphere GO Button — Faint Until Selection, Then Prominent */}
                <motion.g
                  role="button"
                  tabIndex={isOpeningAnimating ? -1 : 0}
                  data-testid="country-selector-confirm"
                  aria-label={`Enter ${activeTargetLabel}`}
                  className="cursor-pointer focus:outline-none"
                  style={{
                    transformOrigin: `${CX}px ${CY}px`,
                    touchAction: 'manipulation',
                  }}
                  initial={false}
                  animate={{
                    opacity: selectedId ? 1 : 0.22,
                  }}
                  transition={{
                    opacity: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
                  }}
                  onPointerDown={() => {
                    if (!isOpeningAnimating) setIsCenterPressed(true);
                  }}
                  onPointerUp={() => setIsCenterPressed(false)}
                  onPointerLeave={() => setIsCenterPressed(false)}
                  onPointerCancel={() => setIsCenterPressed(false)}
                  onClick={handleCenterGoClick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCenterGoClick();
                    }
                  }}
                >
                  {/* Luminous Pulsating Crystal Halo Behind the Half-Sphere */}
                  {!prefersReducedMotion && !isOpeningAnimating && (
                    <motion.circle
                      cx={CX}
                      cy={CY}
                      r={R_DOME + 18}
                      fill="url(#center-pulse-halo)"
                      style={{ transformOrigin: `${CX}px ${CY}px` }}
                      initial={false}
                      animate={
                        isCenterPressed
                          ? { scale: 0.94, opacity: 0.22 }
                          : !selectedId
                            ? { scale: [0.96, 1.07, 0.96], opacity: [0.25, 0.55, 0.25] }
                            : { scale: [1, 1.17, 1], opacity: [0.46, 0.88, 0.46] }
                      }
                      transition={
                        isCenterPressed
                          ? { duration: 0.18 }
                          : {
                              duration: selectedId ? 2.1 : 2.8,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }
                      }
                      pointerEvents="none"
                    />
                  )}

                  {/* Sculpted 3D Crystal Half-Sphere with Gentle Organic Pulsation */}
                  <motion.g
                    style={{ transformOrigin: `${CX}px ${CY}px` }}
                    initial={false}
                    animate={
                      isCenterPressed
                        ? { scale: 0.93, y: 3.5 }
                        : prefersReducedMotion || isOpeningAnimating
                          ? { scale: selectedId ? 1.04 : 0.97, y: 0 }
                          : !selectedId
                            ? { scale: [0.96, 0.992, 0.96], y: [0, -0.8, 0] }
                            : { scale: [1.015, 1.06, 1.015], y: [0, -1.8, 0] }
                    }
                    transition={
                      isCenterPressed
                        ? { type: 'spring', stiffness: 560, damping: 28 }
                        : prefersReducedMotion || isOpeningAnimating
                          ? { type: 'spring', stiffness: 360, damping: 28 }
                          : {
                              duration: selectedId ? 2.1 : 2.8,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }
                    }
                  >
                    {/* 1. Outer Crystal Base Carrier with 3D Elevation Drop Shadow */}
                    <circle
                      cx={CX}
                      cy={CY}
                      r={R_DOME}
                      fill="url(#crystal-dome-body)"
                      filter={
                        !selectedId
                          ? undefined
                          : isCenterPressed
                            ? 'url(#center-dome-3d-pressed)'
                            : 'url(#center-dome-3d-raised)'
                      }
                    />

                    {/* 2. Interior Crystal Optical Layers (Clipped to Hemisphere) */}
                    <g clipPath="url(#crystal-dome-clip)" pointerEvents="none">
                      {/* Spherical Glass Curvature & Internal Edge Refraction */}
                      <circle
                        cx={CX}
                        cy={CY}
                        r={R_DOME}
                        fill="url(#crystal-dome-curvature)"
                      />

                      {/* Refracted Bottom-Right Internal Caustic Glow */}
                      <motion.ellipse
                        cx={CX + 13}
                        cy={CY + 30}
                        rx={44}
                        ry={24}
                        transform={`rotate(-18 ${CX + 13} ${CY + 30})`}
                        fill="url(#crystal-caustic-glow)"
                        filter="url(#crystal-caustic-blur)"
                        animate={
                          prefersReducedMotion || isOpeningAnimating
                            ? { opacity: 0.78 }
                            : { opacity: [0.58, 0.96, 0.58] }
                        }
                        transition={
                          prefersReducedMotion || isOpeningAnimating
                            ? undefined
                            : { duration: selectedId ? 2.1 : 2.8, repeat: Infinity, ease: 'easeInOut' }
                        }
                      />

                      {/* Official IDEMO Red Geometric Triangle Mark Suspended Inside the Crystal Half-Sphere */}
                      <path
                        d="M 285 271.92 L 328.2 300 L 285 328.08 Z M 297.15 294.31 L 305.91 300 L 297.15 305.69 Z"
                        fill="#800020"
                        fillRule="evenodd"
                        filter="url(#crystal-icon-depth)"
                      />

                      {/* Primary Curved Upper-Left Crystal Window Specular Reflection */}
                      <path
                        d="M 246.5 276 A 58 58 0 0 1 335 251.5 Q 290 264.5 246.5 276 Z"
                        fill="url(#crystal-specular-crescent)"
                      />

                      {/* Secondary Soft Skylight Reflection Across Upper Hemisphere */}
                      <ellipse
                        cx={CX - 13}
                        cy={CY - 27}
                        rx={30}
                        ry={13}
                        transform={`rotate(-22 ${CX - 13} ${CY - 27})`}
                        fill="url(#crystal-dome-gloss)"
                      />

                      {/* Pinpoint Diamond Catchlights on Top-Left Glass Curve */}
                      <circle cx={CX - 35} cy={CY - 23} r={4.2} fill="#FFFFFF" opacity={0.95} />
                      <circle cx={CX - 25} cy={CY - 33} r={2.2} fill="#FFFFFF" opacity={0.85} />

                      {/* Lower-Right Rim Exit-Light Fresnel Glint */}
                      <path
                        d="M 353.5 322 A 59 59 0 0 1 286 357"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        opacity="0.72"
                      />

                      {/* Tactile Press-In Shadow Tint */}
                      <circle
                        cx={CX}
                        cy={CY}
                        r={R_DOME - 1}
                        fill={isCenterPressed ? 'rgba(28, 22, 18, 0.14)' : 'transparent'}
                        style={{ transition: 'fill 120ms ease' }}
                      />
                    </g>

                    {/* 3. Crisp Fresnel Glass Rim Bevel + Inner Crystal Thickness Ring */}
                    <circle
                      cx={CX}
                      cy={CY}
                      r={R_DOME}
                      fill="none"
                      stroke={selectedId ? 'url(#crystal-fresnel-rim)' : '#CBD6E0'}
                      strokeWidth={selectedId ? 3.2 : 2.2}
                      pointerEvents="none"
                    />
                    <circle
                      cx={CX}
                      cy={CY}
                      r={R_DOME - 2.6}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeOpacity={0.62}
                      strokeWidth="1.2"
                      pointerEvents="none"
                    />
                  </motion.g>
                </motion.g>
              </svg>
            </div>
          </div>
        </div>

        {/* Dynamic Live Destinations Beyond the 8 Wheel Wedges (renders 0px when none exist) */}
        {extraLiveCountries.length > 0 && (
          <div
            data-testid="country-selector-extra-live"
            className="shrink-0 w-full flex flex-wrap items-center justify-center gap-1.5 pb-1"
          >
            {extraLiveCountries.map((country) => {
              const label =
                country.name[language] || country.name.en || country.nativeName || country.countryCode;
              const isSelectedExtra = selectedId === country.id;
              return (
                <button
                  key={country.id}
                  type="button"
                  data-testid={`country-extra-${country.id}`}
                  onClick={() => {
                    if (isOpeningAnimating || isEntering) return;
                    if (selectedId === country.id) {
                      triggerDestinationEntry(country.id, 160);
                    } else {
                      triggerHaptic?.(10);
                      setSelectedId(country.id);
                    }
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-full text-[11px] font-semibold tracking-[0.04em] border transition-colors cursor-pointer ${
                    isSelectedExtra
                      ? 'bg-[#800020] text-[#FAF9F5] border-[#800020]'
                      : 'bg-white/90 text-[#1A1C15] border-[#DDD8CC] hover:border-[#800020]/50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {/* 3. Bottom Editorial Disclaimer & Privacy Policy Link (Exact Parity with Existing Layout) */}
        <div
          className={`shrink-0 w-full max-w-[330px] text-center flex flex-col items-center gap-1.5 pb-1 ${
            isOpeningHandoff
              ? 'idemo-opening-chrome idemo-opening-handoff'
              : isOpeningJourney
                ? 'idemo-journey-hidden'
                : ''
          }`}
        >
          <p className="text-[9.5px] font-medium uppercase tracking-[0.08em] text-[#7A776B] leading-relaxed">
            {disclaimerLine1}
          </p>
          <p className="text-[9px] font-medium uppercase tracking-[0.08em] text-[#8C8A7D] leading-normal">
            {disclaimerLine2}
          </p>
          <button
            type="button"
            data-testid="country-selector-privacy-btn"
            aria-label={privacyLabel}
            onClick={() => {
              triggerHaptic?.(10);
              setShowPrivacy(true);
            }}
            className="min-h-[44px] px-4 inline-flex items-center justify-center text-[10px] font-bold uppercase tracking-[0.12em] text-[#1B6B68] hover:text-[#1B6B68]/80 active:scale-[0.98] transition-all cursor-pointer underline decoration-dotted underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/50 rounded-lg"
            style={{ touchAction: 'manipulation' }}
          >
            {privacyLabel}
          </button>
        </div>
      </div>

      {/* Localized 7-Language Ivory Coming Soon Modal for Upcoming Destinations */}
      <AnimatePresence>
        {comingSoonCountryId && comingSoonCopy && comingSoonEntry && (
          <React.Fragment key="country-selector-coming-soon-modal">
            <motion.div
              className="fixed inset-0 bg-black/45 backdrop-blur-sm z-[600]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeComingSoonModal}
            />
            <div className="fixed inset-0 z-[610] flex items-center justify-center p-5 pointer-events-none">
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="coming-soon-modal-title"
                data-testid="country-coming-soon-modal"
                data-upcoming-country={comingSoonCountryId}
                initial={{ opacity: 0, scale: 0.96, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                transition={{ duration: prefersReducedMotion ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto w-full max-w-[360px] bg-[#FAF9F5] rounded-[28px] border border-[#E5E3DB] p-6 shadow-[0_24px_56px_rgba(35,29,21,0.22)] text-center flex flex-col items-center"
              >
                <div className="w-full h-[148px] rounded-[20px] overflow-hidden border border-[#E7E4DB] mb-5 bg-[#EFECE3]">
                  <img
                    src={comingSoonEntry.imageUrl}
                    alt={comingSoonCopy.title}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${
                      comingSoonCountryId === 'greece' ? 'object-top' : 'object-center'
                    }`}
                  />
                </div>

                <p className="text-[10.5px] font-sans font-bold uppercase tracking-[0.16em] text-[#800020] mb-1.5">
                  {comingSoonCopy.kicker}
                </p>

                <h3
                  id="coming-soon-modal-title"
                  className="font-serif text-[26px] font-bold text-[#1A1C15] leading-tight mb-3"
                >
                  {comingSoonCopy.title}
                </h3>

                <p className="font-sans text-[14px] leading-relaxed text-[#4C4E45] mb-6 max-w-[300px]">
                  {comingSoonCopy.body}
                </p>

                <button
                  type="button"
                  data-testid="coming-soon-modal-dismiss"
                  onClick={closeComingSoonModal}
                  className="w-full min-h-[44px] h-11 rounded-xl bg-[#800020] hover:bg-[#660019] text-[#FAF9F5] font-sans font-bold text-[11.5px] uppercase tracking-[0.12em] active:translate-y-[1px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/50"
                  style={{ touchAction: 'manipulation' }}
                >
                  {comingSoonCopy.dismissLabel}
                </button>
              </motion.div>
            </div>
          </React.Fragment>
        )}
      </AnimatePresence>

      {/* Exact Privacy Policy Modal — 100% Parity with LandingScreen */}
      <AnimatePresence>
        {showPrivacy && (
          <React.Fragment key="country-selector-privacy-modal">
            <motion.div
              className="fixed inset-0 bg-black/50 backdrop-blur-md z-[600]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPrivacy(false)}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Privacy Policy"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 top-[8%] bottom-[8%] max-w-[420px] mx-auto bg-[#FAF9F5]/95 backdrop-blur-md rounded-[28px] border border-[#E5E3DB] p-6 z-[610] shadow-[0_25px_60px_rgba(0,0,0,0.25)] flex flex-col overflow-hidden"
            >
              <div className="flex justify-between items-center pb-3 border-b border-[#E5E3DB] shrink-0">
                <h3 className="font-serif text-[12.5px] font-black text-brand-charcoal uppercase tracking-wider">
                  {language === 'sr'
                    ? 'Politika Privatnosti (GDPR)'
                    : language === 'hu'
                      ? 'Adatvédelmi irányelvek (GDPR)'
                      : language === 'es'
                        ? 'Política de Privacidad (GDPR)'
                        : language === 'de'
                          ? 'Datenschutzerklärung (DSGVO)'
                          : language === 'ru'
                            ? 'Политика конфиденциальности (GDPR)'
                            : language === 'zh'
                              ? '隐私政策 (GDPR)'
                              : 'Privacy Policy (GDPR Compliant)'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPrivacy(false)}
                  aria-label="Close privacy policy"
                  className="w-8 h-8 rounded-full bg-brand-charcoal/10 flex items-center justify-center text-brand-charcoal text-xs font-bold hover:bg-brand-charcoal/20 active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-4 space-y-4 text-left pb-6">
                <React.Suspense
                  fallback={
                    <div className="py-12 text-center font-mono text-xs text-brand-charcoal/50 animate-pulse">
                      Loading...
                    </div>
                  }
                >
                  <PrivacyPolicyContent language={language} countryId={activePrivacyCountryId} />
                </React.Suspense>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacy(false)}
                className="w-full h-11 shrink-0 rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-sans font-bold text-[11px] uppercase tracking-widest active:translate-y-[1px] active:shadow-none transition-all cursor-pointer mt-3 shadow-xs border border-[#800020]/20"
              >
                {language === 'sr'
                  ? 'Zatvori'
                  : language === 'hu'
                    ? 'Bezárás'
                    : language === 'es'
                      ? 'Cerrar'
                      : language === 'de'
                        ? 'Schließen'
                        : language === 'ru'
                          ? 'Закрыть'
                          : language === 'zh'
                            ? '关闭'
                            : 'Close'}
              </button>
            </motion.div>
          </React.Fragment>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
