/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Group — Borderless Raised 3D Interactive Radial Country Selector Screen
 *
 * Renders on exact IDEMO agreed off-white (#FAF9F5) with zero outer card border
 * and zero bottom navigation bar. Uses the 4 permanent Supabase Storage CDN
 * country photographs (Serbia, Hungary, Croatia, Montenegro) inside sculpted 3D
 * tactile quadrants with a subtly pulsating 3D crystal half-sphere central GO dome.
 * Selecting a country fades the other three almost completely and launches
 * directly into that country's welcome/home screen (bypassing landing cards).
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import IdemoLogo from './IdemoLogo';
import PrivacyPolicyContent from './PrivacyPolicyContent';
import serbiaSelectorImg from '../assets/images/selector_serbia_uvac_1797010609626.jpg';
import hungarySelectorImg from '../assets/images/selector_hungary_budapest_1797010613159.jpg';
import croatiaSelectorImg from '../assets/images/selector_croatia_dubrovnik_clean_1797010636153.jpg';
import montenegroSelectorImg from '../assets/images/selector_montenegro_kotor_1797010610272.jpg';
import {
  COUNTRIES,
  CountryConfig,
  CountryId,
  DEFAULT_COUNTRY_ID,
} from '../config/countries';

interface CountrySelectorScreenProps {
  initialCountryId?: CountryId;
  language: string;
  setLanguage: (lang: string) => void;
  onSelectCountry: (countryId: CountryId) => void;
  onEmblemTap?: () => void;
  triggerHaptic?: (pattern?: number | number[]) => void;
  isPreviewMode?: boolean;
}

const CX = 300;
const CY = 300;
const R_DOME = 66;
const R_WHEEL = 208;
const R_LABEL_TOP_SIDES = 244;
const R_LABEL_BOTTOM = 266;
const R_HIT_OUTER = 286;

const COUNTRY_DISPLAY_TITLE: Record<CountryId, Record<string, string>> = {
  serbia: {
    en: 'Serbia',
    sr: 'Srbija',
    hu: 'Szerbia',
    de: 'Serbien',
    es: 'Serbia',
    ru: 'Сербия',
    zh: '塞尔维亚',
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
  croatia: {
    en: 'Croatia',
    sr: 'Hrvatska',
    hu: 'Horvátország',
    de: 'Kroatien',
    es: 'Croacia',
    ru: 'Хорватия',
    zh: '克罗地亚',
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
};

const QUADRANT_DEFINITIONS: Array<{
  id: CountryId;
  imageUrl: string;
  startDeg: number;
  endDeg: number;
  midDeg: number;
  /** Image box inside 600x600 SVG centered cleanly over each wedge */
  imgBox: { x: number; y: number; w: number; h: number };
  /** Whether the curved label arc should read counter-clockwise (upright at bottom) */
  reverseLabelArc?: boolean;
}> = [
  {
    id: 'serbia',
    imageUrl: serbiaSelectorImg,
    startDeg: -135,
    endDeg: -45,
    midDeg: -90,
    imgBox: { x: 145, y: 66, w: 310, h: 206 },
  },
  {
    id: 'hungary',
    imageUrl: hungarySelectorImg,
    startDeg: -45,
    endDeg: 45,
    midDeg: 0,
    imgBox: { x: 306, y: 132, w: 212, h: 336 },
  },
  {
    id: 'croatia',
    imageUrl: croatiaSelectorImg,
    startDeg: 45,
    endDeg: 135,
    midDeg: 90,
    imgBox: { x: 136, y: 314, w: 328, h: 204 },
    reverseLabelArc: true,
  },
  {
    id: 'montenegro',
    imageUrl: montenegroSelectorImg,
    startDeg: 135,
    endDeg: 225,
    midDeg: 180,
    imgBox: { x: 80, y: 130, w: 220, h: 340 },
  },
];

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeAnnularWedge(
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

function describeArcPath(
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
  language,
  onSelectCountry,
  onEmblemTap,
  triggerHaptic,
  isPreviewMode = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  // Starts null so all 4 countries shine in full splendor on entry;
  // selecting any country immediately fades the other 3 almost completely.
  const [selectedId, setSelectedId] = useState<CountryId | null>(null);
  const [pressedWedgeId, setPressedWedgeId] = useState<CountryId | null>(null);
  const [isCenterPressed, setIsCenterPressed] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [unavailableNotice, setUnavailableNotice] = useState<string | null>(null);

  const launchTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const countryById = useMemo(() => {
    const map = new Map<CountryId, CountryConfig>();
    for (const c of COUNTRIES) {
      map.set(c.id, c);
    }
    return map;
  }, []);

  const getDisplayName = (countryId: CountryId): string => {
    const config = countryById.get(countryId);
    return (
      COUNTRY_DISPLAY_TITLE[countryId]?.[language] ||
      COUNTRY_DISPLAY_TITLE[countryId]?.en ||
      config?.name[language] ||
      config?.name.en ||
      countryId
    );
  };

  const isCountrySelectable = (countryId: CountryId): boolean => {
    const config = countryById.get(countryId);
    if (!config) return false;
    return isPreviewMode || config.publicLaunchStatus === 'LIVE';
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

  const handleQuadrantSelect = (countryId: CountryId) => {
    if (isEntering) return;

    if (!isCountrySelectable(countryId)) {
      triggerHaptic?.(6);
      const name = getDisplayName(countryId);
      setUnavailableNotice(
        language === 'sr'
          ? `${name} uskoro stiže u IDEMO.`
          : language === 'hu'
            ? `${name} hamarosan érkezik az IDEMO-ba.`
            : `${name} is coming soon to IDEMO.`
      );
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = window.setTimeout(() => setUnavailableNotice(null), 2600);
      return;
    }

    setUnavailableNotice(null);

    // If this country is already selected and isolated, tapping it again confirms direct entry.
    if (selectedId === countryId) {
      triggerDestinationEntry(countryId, 160);
      return;
    }

    // First tap selects the country & smoothly fades the other 3 almost completely;
    // pressing the pulsating central GO dome (or tapping the selected country again)
    // enters directly into that country's welcome/home screen.
    triggerHaptic?.(10);
    setSelectedId(countryId);
  };

  const handleCenterGoClick = () => {
    if (isEntering) return;
    const fallbackId = isCountrySelectable(initialCountryId)
      ? initialCountryId
      : DEFAULT_COUNTRY_ID;
    const targetId = selectedId ?? fallbackId;

    if (!selectedId) {
      triggerDestinationEntry(targetId, 420);
    } else {
      triggerDestinationEntry(targetId, 180);
    }
  };

  const quadrants = useMemo(() => {
    return QUADRANT_DEFINITIONS.map((q) => {
      const rad = (q.midDeg * Math.PI) / 180;
      const liftDist = 7;
      const labelRadius = q.reverseLabelArc ? R_LABEL_BOTTOM : R_LABEL_TOP_SIDES;
      return {
        ...q,
        liftX: Math.cos(rad) * liftDist,
        liftY: Math.sin(rad) * liftDist,
        pressX: -Math.cos(rad) * 2.5,
        pressY: -Math.sin(rad) * 2.5 + 3,
        wedgePath: describeAnnularWedge(
          CX,
          CY,
          R_DOME + 2,
          R_WHEEL,
          q.startDeg + 1.35,
          q.endDeg - 1.35
        ),
        hitSectorPath: describeAnnularWedge(
          CX,
          CY,
          R_DOME,
          R_HIT_OUTER,
          q.startDeg,
          q.endDeg
        ),
        rimHighlightArc: describeArcPath(
          CX,
          CY,
          R_WHEEL + 4,
          q.startDeg + 4,
          q.endDeg - 4
        ),
        labelArcPath: describeArcPath(
          CX,
          CY,
          labelRadius,
          q.startDeg + 1,
          q.endDeg - 1,
          Boolean(q.reverseLabelArc)
        ),
      };
    });
  }, []);

  const activePrivacyCountryId: CountryId = selectedId ?? initialCountryId;
  const activeTargetLabel = getDisplayName(selectedId ?? initialCountryId);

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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      data-testid="country-selector-screen"
      className="fixed inset-0 z-[130] h-full w-full flex flex-col items-center justify-between bg-[#FAF9F5] overflow-hidden select-none border-0 px-5 pt-6 pb-5 sm:py-8"
    >
      {/* Centered Borderless Editorial Column on Exact IDEMO Off-White (#FAF9F5) */}
      <div className="w-full max-w-[390px] h-full flex flex-col items-center justify-between">
        {/* 1. Top Header: Official IDEMO Logo + Oxblood Tagline (Preserves Hidden 7-Tap Studio Access) */}
        <div className="flex flex-col items-center text-center shrink-0 pt-1">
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

        {/* 2. Center Interactive Raised 3D 4-Country Medallion + Subtly Pulsating Central GO Dome */}
        <div className="relative flex-1 w-full flex items-center justify-center min-h-0 my-1">
          <div className="relative w-full max-w-[360px] aspect-square max-h-[58dvh]">
            <svg
              viewBox="0 0 600 600"
              className="w-full h-full overflow-visible"
              role="group"
              aria-label="IDEMO Country Selector"
            >
              <defs>
                {/* Raised 3D multi-layer ambient shadow beneath the full circular medallion */}
                <filter id="wheel-3d-base-shadow" x="-20%" y="-20%" width="140%" height="145%">
                  <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#231D15" floodOpacity="0.22" />
                  <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#2C2218" floodOpacity="0.14" />
                </filter>

                {/* Elevated 3D lift shadow for the active/selected country quadrant */}
                <filter id="quadrant-3d-raised" x="-24%" y="-24%" width="148%" height="152%">
                  <feDropShadow dx="0" dy="16" stdDeviation="14" floodColor="#201610" floodOpacity="0.34" />
                  <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#800020" floodOpacity="0.2" />
                </filter>

                {/* Compressed tactile shadow when a quadrant is actively pressed down */}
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

                {/* Top-left directional 3D specular bevel across the sculpted quadrant rim */}
                <linearGradient id="medallion-3d-bevel" x1="15%" y1="10%" x2="85%" y2="90%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
                  <stop offset="35%" stopColor="#FAF9F5" stopOpacity="0.28" />
                  <stop offset="70%" stopColor="#6B6252" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#2A241C" stopOpacity="0.46" />
                </linearGradient>

                {/* Ultra-subtle glass highlight glaze preserving vivid, crystal-clear wedge artwork */}
                <linearGradient id="wedge-specular-glaze" x1="18%" y1="0%" x2="82%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.08" />
                  <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
                  <stop offset="100%" stopColor="#1E1912" stopOpacity="0.06" />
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

                {/* Jewel-like oxblood gradient for the GO icon suspended inside the crystal */}
                <linearGradient id="crystal-play-fill" x1="15%" y1="10%" x2="85%" y2="90%">
                  <stop offset="0%" stopColor="#9E0B2F" />
                  <stop offset="55%" stopColor="#800020" />
                  <stop offset="100%" stopColor="#580015" />
                </linearGradient>

                {/* Luminous crystal refraction halo behind the central half-sphere */}
                <radialGradient id="center-pulse-halo" cx="50%" cy="50%" r="50%">
                  <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.58" />
                  <stop offset="72%" stopColor="#800020" stopOpacity="0.28" />
                  <stop offset="88%" stopColor="#B8D4E8" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#C8A97E" stopOpacity="0" />
                </radialGradient>

                {/* Selected quadrant oxblood-gold rim highlight */}
                <linearGradient id="selected-rim-accent" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#D6B585" />
                  <stop offset="50%" stopColor="#800020" />
                  <stop offset="100%" stopColor="#C79F6A" />
                </linearGradient>

                {/* Clip paths & curved label text paths for each country quadrant */}
                {quadrants.map((q) => (
                  <React.Fragment key={`defs-${q.id}`}>
                    <clipPath id={`country-wedge-clip-${q.id}`}>
                      <path d={q.wedgePath} />
                    </clipPath>
                    <path id={`country-label-arc-${q.id}`} d={q.labelArcPath} fill="none" />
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

              {/* 4 Independently Sculpted 3D Country Quadrants */}
              {quadrants.map((q) => {
                const isSelected = selectedId === q.id;
                const isOtherFaded = selectedId !== null && !isSelected;
                const isPressed = pressedWedgeId === q.id;
                const displayName = getDisplayName(q.id);
                const selectable = isCountrySelectable(q.id);

                const targetX = isPressed ? q.pressX : isSelected ? q.liftX : 0;
                const targetY = isPressed ? q.pressY : isSelected ? q.liftY : 0;
                const targetScale = isPressed ? 0.966 : isSelected ? 1.028 : isOtherFaded ? 0.985 : 1;
                const targetOpacity = isOtherFaded ? 0.1 : selectable ? 1 : 0.58;

                return (
                  <motion.g
                    key={q.id}
                    role="button"
                    tabIndex={0}
                    data-testid={`country-quadrant-${q.id}`}
                    aria-label={isSelected ? `Enter ${displayName}` : `Select ${displayName}`}
                    aria-pressed={isSelected}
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
                    onPointerDown={() => setPressedWedgeId(q.id)}
                    onPointerUp={() => setPressedWedgeId(null)}
                    onPointerLeave={() => setPressedWedgeId(null)}
                    onPointerCancel={() => setPressedWedgeId(null)}
                    onClick={() => handleQuadrantSelect(q.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleQuadrantSelect(q.id);
                      }
                    }}
                  >
                    {/* 3D Shadow Carrier & Base Depth Under the Photographic Wedge */}
                    <path
                      d={q.wedgePath}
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

                    {/* Permanent Supabase CDN Country Photograph Clipped to Sculpted Wedge */}
                    <g clipPath={`url(#country-wedge-clip-${q.id})`}>
                      <image
                        href={q.imageUrl}
                        x={q.imgBox.x}
                        y={q.imgBox.y}
                        width={q.imgBox.w}
                        height={q.imgBox.h}
                        preserveAspectRatio="xMidYMid slice"
                      />
                    </g>

                    {/* 3D Specular Glass Glaze, Tactile Press Shade & Raised Bevel Edge */}
                    <path
                      d={q.wedgePath}
                      fill={isPressed ? 'rgba(28, 18, 12, 0.18)' : 'url(#wedge-specular-glaze)'}
                      stroke="url(#medallion-3d-bevel)"
                      strokeWidth={isSelected ? 4 : 3}
                      pointerEvents="none"
                    />

                    {/* Luminous Champagne-Oxblood Outer Rim Highlight when Selected */}
                    {isSelected && (
                      <motion.path
                        d={q.rimHighlightArc}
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

                    {/* Prominent Curved Country Title Along the Medallion Rim */}
                    <text
                      fill={isSelected ? '#800020' : '#1A1C15'}
                      fontSize={isSelected ? 33 : 30}
                      fontWeight={isSelected ? '900' : '800'}
                      letterSpacing="0.065em"
                      filter="url(#country-label-depth)"
                      style={{
                        fontFamily: 'var(--font-serif)',
                        transition: 'fill 220ms ease, font-size 220ms ease',
                      }}
                      pointerEvents="none"
                    >
                      <textPath
                        href={`#country-label-arc-${q.id}`}
                        startOffset="50%"
                        textAnchor="middle"
                      >
                        {displayName}
                      </textPath>
                    </text>

                    {/* Generous Full-Sector Hit Area (Wedge + Curved Label) */}
                    <path d={q.hitSectorPath} fill="transparent" />
                  </motion.g>
                );
              })}

              {/* Central 3D Crystal Half-Sphere GO Button — Slightly Pulsating, Faint Until Selection, Then Prominent */}
              <motion.g
                role="button"
                tabIndex={0}
                data-testid="country-selector-confirm"
                aria-label={`Enter ${activeTargetLabel}`}
                className="cursor-pointer focus:outline-none"
                style={{
                  transformOrigin: `${CX}px ${CY}px`,
                  touchAction: 'manipulation',
                }}
                initial={false}
                animate={{
                  opacity: selectedId ? 1 : 0.2,
                }}
                transition={{
                  opacity: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
                }}
                onPointerDown={() => setIsCenterPressed(true)}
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
                {!prefersReducedMotion && (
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
                      : prefersReducedMotion
                        ? { scale: selectedId ? 1.04 : 0.97, y: 0 }
                        : !selectedId
                          ? { scale: [0.96, 0.992, 0.96], y: [0, -0.8, 0] }
                          : { scale: [1.015, 1.06, 1.015], y: [0, -1.8, 0] }
                  }
                  transition={
                    isCenterPressed
                      ? { type: 'spring', stiffness: 560, damping: 28 }
                      : prefersReducedMotion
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

                    {/* Refracted Bottom-Right Internal Caustic Glow (Gently Breathing) */}
                    <motion.ellipse
                      cx={CX + 13}
                      cy={CY + 30}
                      rx={44}
                      ry={24}
                      transform={`rotate(-18 ${CX + 13} ${CY + 30})`}
                      fill="url(#crystal-caustic-glow)"
                      filter="url(#crystal-caustic-blur)"
                      animate={
                        prefersReducedMotion
                          ? { opacity: 0.78 }
                          : { opacity: [0.58, 0.96, 0.58] }
                      }
                      transition={
                        prefersReducedMotion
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

            {/* Subtle Non-Blocking Notice Only if an Unlaunched Country is Tapped Outside Preview */}
            <AnimatePresence>
              {unavailableNotice && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="absolute inset-x-4 -bottom-4 z-30 flex justify-center pointer-events-none"
                >
                  <span className="px-3.5 py-1.5 rounded-full bg-[#23251E]/90 text-[#FAF9F5] text-[11px] font-medium tracking-wide shadow-lg">
                    {unavailableNotice}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* 3. Bottom Editorial Disclaimer & Privacy Policy Link (Exact Parity with Landing Cards, No Border) */}
        <div className="shrink-0 w-full max-w-[330px] text-center flex flex-col items-center gap-1.5 pb-1">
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
