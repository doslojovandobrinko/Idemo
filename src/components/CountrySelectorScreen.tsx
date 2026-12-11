/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Group — Reusable Radial Country Selector Screen
 *
 * Signature full-width 3-country photo medallion (Victor Kalemegdan, Perast,
 * Dubrovnik) with an oxblood IDEMO triangle center GO button and gentle 3D
 * tactile country selector buttons beneath. Dynamically supports N countries.
 */

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Lock, X } from 'lucide-react';
import IdemoLogo from './IdemoLogo';
import PrivacyPolicyContent from './PrivacyPolicyContent';
import {
  COUNTRIES,
  CountryConfig,
  CountryId,
  DEFAULT_COUNTRY_ID,
} from '../config/countries';
import { getOptimizedImageUrl } from '../utils/assetHelper';

interface CountrySelectorScreenProps {
  initialCountryId?: CountryId;
  language: string;
  setLanguage: (lang: string) => void;
  onSelectCountry: (countryId: CountryId) => void;
  onEmblemTap?: () => void;
  triggerHaptic?: (pattern?: number | number[]) => void;
  isPreviewMode?: boolean;
}

const SELECTOR_LANGUAGES = [
  { code: 'en', label: 'EN' },
  { code: 'sr', label: 'SR' },
  { code: 'es', label: 'ES' },
  { code: 'de', label: 'DE' },
  { code: 'ru', label: 'RU' },
  { code: 'zh', label: 'ZH' },
] as const;

const COUNTRY_DISPLAY_TITLE: Record<CountryId, Record<string, string>> = {
  montenegro: {
    en: 'Montenegro',
    sr: 'Crna Gora',
    de: 'Montenegro',
    es: 'Montenegro',
    ru: 'Черногория',
    zh: '黑山',
  },
  croatia: {
    en: 'Croatia',
    sr: 'Hrvatska',
    de: 'Kroatien',
    es: 'Croacia',
    ru: 'Хорватия',
    zh: '克罗地亚',
  },
  serbia: {
    en: 'Serbia',
    sr: 'Srbija',
    de: 'Serbien',
    es: 'Serbia',
    ru: 'Сербия',
    zh: '塞尔维亚',
  },
  hungary: {
    en: 'Hungary',
    sr: 'Mađarska',
    de: 'Ungarn',
    es: 'Hungría',
    ru: 'Венгрия',
    zh: '匈牙利',
  },
};

const SELECTOR_COPY: Record<
  string,
  {
    headlineLine1: string;
    headlineLine2: string;
    goAriaPrefix: string;
    privacyLabel: string;
    trustCompact: string;
    draftNotice: (name: string) => string;
    plannedNotice: (name: string) => string;
  }
> = {
  en: {
    headlineLine1: 'Because the best should',
    headlineLine2: 'be easy to find',
    goAriaPrefix: 'Enter',
    privacyLabel: 'Privacy Policy',
    trustCompact: '100% Private · Zero Tracking · Offline-Ready',
    draftNotice: (name) => `${name} is in Studio curation — tap again or press the center triangle to continue.`,
    plannedNotice: (name) => `${name} is next in IDEMO Group — select Serbia to explore live.`,
  },
  sr: {
    headlineLine1: 'Zato što najbolje treba',
    headlineLine2: 'da bude lako pronaći',
    goAriaPrefix: 'Otvori',
    privacyLabel: 'Politika privatnosti',
    trustCompact: '100% Privatno · Bez praćenja · Radi oflajn',
    draftNotice: (name) => `${name} je u Studio pripremi — pritisnite središnji trougao ili izaberite Srbiju.`,
    plannedNotice: (name) => `${name} sledi uskoro — izaberite Srbiju za aktivni vodič.`,
  },
  de: {
    headlineLine1: 'Weil das Beste leicht',
    headlineLine2: 'zu finden sein sollte',
    goAriaPrefix: 'Starten',
    privacyLabel: 'Datenschutz',
    trustCompact: '100% Privat · Kein Tracking · Offline-fähig',
    draftNotice: (name) => `${name} befindet sich in der Kuration — wählen Sie Serbien für den Live-Guide.`,
    plannedNotice: (name) => `${name} folgt als nächstes — wählen Sie Serbien für den Live-Guide.`,
  },
  es: {
    headlineLine1: 'Porque lo mejor debería',
    headlineLine2: 'ser fácil de encontrar',
    goAriaPrefix: 'Explorar',
    privacyLabel: 'Política de privacidad',
    trustCompact: '100% Privado · Sin rastreo · Sin conexión',
    draftNotice: (name) => `${name} está en curaduría — selecciona Serbia para explorar ahora.`,
    plannedNotice: (name) => `${name} llega próximamente — selecciona Serbia para explorar ahora.`,
  },
  ru: {
    headlineLine1: 'Потому что лучшее должно',
    headlineLine2: 'быть легко найти',
    goAriaPrefix: 'Открыть',
    privacyLabel: 'Политика конфиденциальности',
    trustCompact: '100% Приватно · Без слежки · Офлайн',
    draftNotice: (name) => `${name} готовится в Studio — выберите Сербию для активного гида.`,
    plannedNotice: (name) => `${name} скоро откроется — выберите Сербию для активного гида.`,
  },
  zh: {
    headlineLine1: '因为最美好的一切',
    headlineLine2: '本应触手可及',
    goAriaPrefix: '进入',
    privacyLabel: '隐私政策',
    trustCompact: '100% 隐私保护 · 零追踪 · 支持离线',
    draftNotice: (name) => `${name} 正在策展筹备中 — 请选择塞尔维亚进入已上线指南。`,
    plannedNotice: (name) => `${name} 即将上线 — 请选择塞尔维亚进入已上线指南。`,
  },
};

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
  endDeg: number
): string {
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * Curated per-country SVG framing inside the giant 360x360 wheel so each
 * signature landmark (Victor Kalemegdan, Perast Bell Tower, Dubrovnik Walls)
 * sits heroically centered inside its wedge.
 */
function getWedgeImageFrame(
  countryId: CountryId,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  midDeg: number,
  totalCount: number
): { x: number; y: number; size: number } {
  if (totalCount === 3) {
    if (countryId === 'serbia') {
      // Center Victor statue & Kalemegdan walls prominently in the top crown wedge
      return { x: 24, y: -44, size: 300 };
    }
    if (countryId === 'montenegro') {
      // Center Perast St. Nicholas bell tower, stone waterfront & Boka Bay in bottom-left wedge
      return { x: -4, y: 118, size: 236 };
    }
    if (countryId === 'croatia') {
      // Center Dubrovnik terracotta Old Town walls & deep Adriatic blue in bottom-right wedge
      return { x: 130, y: 112, size: 242 };
    }
  }
  const imgCenter = polarToCartesian(cx, cy, (outerR + innerR) * 0.56, midDeg);
  return {
    x: imgCenter.x - outerR * 0.82,
    y: imgCenter.y - outerR * 0.82,
    size: outerR * 1.64,
  };
}

export const CountrySelectorScreen: React.FC<CountrySelectorScreenProps> = ({
  initialCountryId = DEFAULT_COUNTRY_ID,
  language,
  setLanguage,
  onSelectCountry,
  onEmblemTap,
  triggerHaptic,
  isPreviewMode = false,
}) => {
  const [selectedId, setSelectedId] = useState<CountryId>(initialCountryId);
  const [pressedWedgeId, setPressedWedgeId] = useState<CountryId | null>(null);
  const [isCenterPressed, setIsCenterPressed] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const copy = SELECTOR_COPY[language] || SELECTOR_COPY.en;

  // Wheel order clockwise from 12 o'clock:
  // Top = Serbia (Victor Kalemegdan), Bottom-Right = Croatia (Dubrovnik), Bottom-Left = Montenegro (Perast)
  const wheelCountries = useMemo<CountryConfig[]>(() => {
    const byId = new Map(COUNTRIES.map((c) => [c.id, c]));
    const explicitOrder: CountryId[] = ['serbia', 'croatia', 'montenegro', 'hungary'];
    const sorted: CountryConfig[] = [];
    for (const id of explicitOrder) {
      const c = byId.get(id);
      if (c && (isPreviewMode || c.publicLaunchStatus === 'LIVE')) {
        sorted.push(c);
      }
    }
    for (const c of COUNTRIES) {
      if (!sorted.some((item) => item.id === c.id) && (isPreviewMode || c.publicLaunchStatus === 'LIVE')) {
        sorted.push(c);
      }
    }
    return sorted.length > 0 ? sorted : [COUNTRIES[0]];
  }, [isPreviewMode]);

  // Tactile button stack order matching Creator mockup: Montenegro, Croatia, Hungary, Serbia (+ future countries)
  const buttonCountries = useMemo<CountryConfig[]>(() => {
    const byId = new Map(wheelCountries.map((c) => [c.id, c]));
    const preferredOrder: CountryId[] = ['montenegro', 'croatia', 'hungary', 'serbia'];
    const ordered: CountryConfig[] = [];
    for (const id of preferredOrder) {
      const found = byId.get(id);
      if (found) ordered.push(found);
    }
    for (const c of wheelCountries) {
      if (!ordered.some((item) => item.id === c.id)) {
        ordered.push(c);
      }
    }
    return ordered;
  }, [wheelCountries]);

  const selectedCountry = useMemo(
    () => wheelCountries.find((c) => c.id === selectedId) || wheelCountries[0],
    [wheelCountries, selectedId]
  );

  const getDisplayName = (country: CountryConfig) =>
    COUNTRY_DISPLAY_TITLE[country.id]?.[language] ||
    COUNTRY_DISPLAY_TITLE[country.id]?.en ||
    country.name[language] ||
    country.name.en;

  const cx = 180;
  const cy = 180;
  const outerR = 168;
  const innerR = 47;
  const step = 360 / wheelCountries.length;

  const slices = useMemo(() => {
    return wheelCountries.map((country, idx) => {
      const midDeg = -90 + idx * step;
      const startDeg = midDeg - step / 2;
      const endDeg = midDeg + step / 2;
      const frame = getWedgeImageFrame(country.id, cx, cy, outerR, innerR, midDeg, wheelCountries.length);
      // Slight radial nudge vector for gentle 3D press-in feel on the wedge
      const rad = (midDeg * Math.PI) / 180;
      return {
        country,
        startDeg,
        endDeg,
        midDeg,
        nudgeX: Math.cos(rad) * 2.4,
        nudgeY: Math.sin(rad) * 2.4,
        wedgePath: describeAnnularWedge(cx, cy, innerR - 1, outerR, startDeg, endDeg),
        highlightArcPath: describeArcPath(cx, cy, outerR + 3.5, startDeg + 3, endDeg - 3),
        imgX: frame.x,
        imgY: frame.y,
        imgSize: frame.size,
      };
    });
  }, [wheelCountries, step]);

  const handleSelectWedge = (country: CountryConfig) => {
    triggerHaptic?.(8);
    setSelectedId(country.id);
  };

  const handleConfirm = (targetId: CountryId = selectedCountry.id) => {
    triggerHaptic?.([10, 20]);
    onSelectCountry(targetId);
  };

  const handleCountryButtonClick = (country: CountryConfig) => {
    if (selectedId === country.id) {
      handleConfirm(country.id);
    } else {
      triggerHaptic?.(8);
      setSelectedId(country.id);
    }
  };

  const selectedLabel = getDisplayName(selectedCountry);
  const statusWhisper =
    selectedCountry.publicLaunchStatus === 'STUDIO_DRAFT'
      ? copy.draftNotice(selectedLabel)
      : selectedCountry.publicLaunchStatus === 'PLANNED'
      ? copy.plannedNotice(selectedLabel)
      : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      data-testid="country-selector-screen"
      className="h-full w-full flex flex-col justify-between bg-[#FAF8F2] text-[#151713] px-3.5 sm:px-5 pt-[max(0.85rem,env(safe-area-inset-top,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] overflow-y-auto no-scrollbar select-none"
    >
      {/* Top Lockup: IDEMO Logo + Language Bar + Editorial Headline */}
      <div className="flex flex-col items-center text-center shrink-0">
        <button
          type="button"
          onClick={onEmblemTap}
          aria-label="IDEMO"
          className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-lg px-2 py-0.5"
        >
          <IdemoLogo showBg={false} tight className="h-8 sm:h-9 w-auto mx-auto" />
        </button>

        {/* 6-Language Capsule (EN | SR | ES | DE | RU | ZH) */}
        <div
          role="radiogroup"
          aria-label="Language"
          className="mt-2.5 inline-flex items-center justify-between gap-0.5 bg-[#FAF8F2] border border-[#23251E]/25 rounded-full p-1 shadow-[inset_0_1px_2px_rgba(29,31,25,0.05),0_1px_2px_rgba(255,255,255,0.9)] w-full max-w-[360px]"
        >
          {SELECTOR_LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerHaptic?.(5);
                  setLanguage(lang.code);
                }}
                className={`flex-1 min-h-[34px] rounded-full font-sans text-[12.5px] font-bold tracking-wider transition-all cursor-pointer active:scale-95 ${
                  active
                    ? 'bg-gradient-to-b from-[#961131] to-[#74001B] text-white shadow-[0_2px_6px_rgba(128,0,32,0.34),inset_0_1px_0_rgba(255,255,255,0.22)]'
                    : 'text-[#1D1F19]/85 hover:text-[#151713] hover:bg-black/[0.04]'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>

        {/* Oxblood Editorial Headline */}
        <h1 className="mt-3 font-serif font-bold text-[25px] sm:text-[28px] leading-[1.12] tracking-[-0.018em] text-[#800020]">
          <span className="block">{copy.headlineLine1}</span>
          <span className="block">{copy.headlineLine2}</span>
        </h1>
      </div>

      {/* Centerpiece: Giant Full-Width 3-Country Photo Circle + Gentle 3D Center IDEMO Triangle */}
      <div className="flex flex-col items-center justify-center my-1.5 w-full shrink-0">
        <div className="relative w-full max-w-[388px] aspect-square flex items-center justify-center">
          <svg
            viewBox="0 0 360 360"
            className="w-full h-full overflow-visible"
            role="group"
            aria-label="Select destination country"
          >
            <defs>
              {slices.map(({ country, wedgePath }) => (
                <clipPath key={`clip-${country.id}`} id={`country-wedge-clip-${country.id}`}>
                  <path d={wedgePath} />
                </clipPath>
              ))}

              {/* Gentle 3D drop shadow for outer circle */}
              <filter id="idemo-wheel-shadow" x="-12%" y="-12%" width="124%" height="128%">
                <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#1D1F19" floodOpacity="0.16" />
              </filter>

              {/* Gentle 3D convex porcelain surface for the center medallion */}
              <radialGradient id="idemo-go-dome" cx="38%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="68%" stopColor="#FAF8F2" />
                <stop offset="100%" stopColor="#E6E1D3" />
              </radialGradient>

              <radialGradient id="idemo-go-dome-pressed" cx="50%" cy="62%" r="70%">
                <stop offset="0%" stopColor="#EFECE2" />
                <stop offset="75%" stopColor="#F8F5EE" />
                <stop offset="100%" stopColor="#DDD7C8" />
              </radialGradient>

              {/* Subtle 3D oxblood gradient for the IDEMO logo triangle */}
              <linearGradient id="idemo-triangle-oxblood" x1="15%" y1="10%" x2="88%" y2="92%">
                <stop offset="0%" stopColor="#9A1233" />
                <stop offset="52%" stopColor="#800020" />
                <stop offset="100%" stopColor="#5C0016" />
              </linearGradient>

              {/* Soft shadow beneath the raised center 3D button */}
              <filter id="idemo-center-btn-shadow" x="-35%" y="-35%" width="170%" height="185%">
                <feDropShadow dx="0" dy="5" stdDeviation="5.5" floodColor="#151713" floodOpacity="0.28" />
              </filter>
              <filter id="idemo-center-btn-shadow-pressed" x="-25%" y="-25%" width="150%" height="160%">
                <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#151713" floodOpacity="0.22" />
              </filter>

              {/* Subtle 3D bevel highlight over the whole glass-like photo disc */}
              <radialGradient id="idemo-wedge-sheen" cx="35%" cy="22%" r="75%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
                <stop offset="55%" stopColor="rgba(255,255,255,0)" />
                <stop offset="100%" stopColor="rgba(21,23,19,0.12)" />
              </radialGradient>
            </defs>

            {/* Outer crisp architectural gallery ring (matching reference) */}
            <g filter="url(#idemo-wheel-shadow)">
              <circle
                cx={cx}
                cy={cy}
                r={outerR + 4.5}
                fill="#FAF8F2"
                stroke="#1D1F19"
                strokeWidth="1.5"
              />
            </g>

            {/* Country Photographic Wedges */}
            {slices.map(({ country, wedgePath, highlightArcPath, imgX, imgY, imgSize, nudgeX, nudgeY }) => {
              const isSelected = country.id === selectedCountry.id;
              const isPressed = pressedWedgeId === country.id;
              const label = getDisplayName(country);

              return (
                <g
                  key={country.id}
                  onClick={() => handleSelectWedge(country)}
                  onPointerDown={() => setPressedWedgeId(country.id)}
                  onPointerUp={() => setPressedWedgeId(null)}
                  onPointerLeave={() => setPressedWedgeId(null)}
                  onPointerCancel={() => setPressedWedgeId(null)}
                  role="button"
                  tabIndex={0}
                  aria-label={label}
                  aria-pressed={isSelected}
                  data-testid={`country-wedge-${country.id}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectWedge(country);
                    }
                  }}
                  className="cursor-pointer outline-none"
                  style={{
                    transform: isPressed
                      ? `translate(${(-nudgeX * 0.65).toFixed(2)}px, ${(-nudgeY * 0.65).toFixed(2)}px) scale(0.988)`
                      : 'translate(0px, 0px) scale(1)',
                    transformOrigin: `${cx}px ${cy}px`,
                    transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <g clipPath={`url(#country-wedge-clip-${country.id})`}>
                    <image
                      href={getOptimizedImageUrl(country.wheelImage)}
                      x={imgX}
                      y={imgY}
                      width={imgSize}
                      height={imgSize}
                      preserveAspectRatio="xMidYMid slice"
                    />
                    {/* Subtle 3D dome sheen & calm inactive tint */}
                    <path
                      d={wedgePath}
                      fill="url(#idemo-wedge-sheen)"
                    />
                    <path
                      d={wedgePath}
                      fill={
                        isPressed
                          ? 'rgba(21,23,19,0.12)'
                          : isSelected
                          ? 'rgba(255,255,255,0)'
                          : 'rgba(21,23,19,0.14)'
                      }
                      className="transition-all duration-200"
                    />
                  </g>

                  {/* Crisp white radial dividers between wedges */}
                  <path
                    d={wedgePath}
                    fill="none"
                    stroke="#FAF8F2"
                    strokeWidth="5"
                    strokeLinejoin="round"
                  />

                  {/* Subtle Oxblood outer arc indicator for active country */}
                  {isSelected && (
                    <path
                      d={highlightArcPath}
                      fill="none"
                      stroke="#800020"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  )}
                </g>
              );
            })}

            {/* Center Gentle-3D Tactile GO Button with IDEMO Oxblood Red Triangle */}
            <g
              onClick={() => handleConfirm()}
              onPointerDown={() => setIsCenterPressed(true)}
              onPointerUp={() => setIsCenterPressed(false)}
              onPointerLeave={() => setIsCenterPressed(false)}
              onPointerCancel={() => setIsCenterPressed(false)}
              role="button"
              tabIndex={0}
              aria-label={`${copy.goAriaPrefix} ${selectedLabel}`}
              data-testid="country-selector-confirm"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleConfirm();
                }
              }}
              className="cursor-pointer outline-none"
              style={{
                transform: isCenterPressed ? 'translateY(2.2px) scale(0.955)' : 'translateY(0px) scale(1)',
                transformOrigin: `${cx}px ${cy}px`,
                transition: 'transform 120ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* Raised 3D ivory disc */}
              <circle
                cx={cx}
                cy={cy}
                r={innerR + 4}
                fill={isCenterPressed ? 'url(#idemo-go-dome-pressed)' : 'url(#idemo-go-dome)'}
                stroke={isCenterPressed ? 'rgba(128,0,32,0.32)' : 'rgba(255,255,255,0.92)'}
                strokeWidth="2"
                filter={isCenterPressed ? 'url(#idemo-center-btn-shadow-pressed)' : 'url(#idemo-center-btn-shadow)'}
              />
              {/* Delicate recessed inner bezel ring for horological 3D depth */}
              <circle
                cx={cx}
                cy={cy}
                r={innerR - 1}
                fill="none"
                stroke="rgba(29,31,25,0.08)"
                strokeWidth="1"
              />
              {/* Exact IDEMO Logo Oxblood Red Geometric Triangle (D mark with crisp triangular cutout) */}
              <g transform={`translate(${cx - 19}, ${cy - 24}) scale(0.232)`}>
                <path
                  d="M 0 0 L 160 104 L 0 208 Z M 45 82.92 L 77.43 104 L 45 125.08 Z"
                  fill="url(#idemo-triangle-oxblood)"
                  fillRule="evenodd"
                />
              </g>
            </g>
          </svg>
        </div>

        {/* Optional subtle preview status whisper when previewing a Draft/Planned country */}
        {statusWhisper && (
          <p className="mt-1 text-[11px] font-sans text-[#800020]/85 font-medium leading-tight text-center px-2">
            {statusWhisper}
          </p>
        )}
      </div>

      {/* Gentle 3D Tactile Country Selector Buttons */}
      <div className="w-full max-w-[388px] mx-auto space-y-2.5 shrink-0">
        {buttonCountries.map((country) => {
          const isSelected = country.id === selectedCountry.id;
          const label = getDisplayName(country);

          return (
            <button
              key={country.id}
              type="button"
              onClick={() => handleCountryButtonClick(country)}
              aria-pressed={isSelected}
              data-testid={`country-button-${country.id}`}
              className={`w-full min-h-[54px] px-5 py-2.5 rounded-[18px] flex items-center justify-between transition-all duration-150 cursor-pointer active:translate-y-[2.5px] active:scale-[0.992] ${
                isSelected
                  ? 'bg-gradient-to-b from-[#FFFFFF] via-[#FDFBF6] to-[#F3EDE0] border-[1.5px] border-[#800020]/75 shadow-[0_5px_12px_rgba(128,0,32,0.13),0_2.5px_0_rgba(128,0,32,0.28),inset_0_1px_0_rgba(255,255,255,1)] active:shadow-[0_1px_2px_rgba(128,0,32,0.16),inset_0_2px_4px_rgba(29,31,25,0.08)]'
                  : 'bg-gradient-to-b from-[#FFFFFF] via-[#FAF8F2] to-[#EFEBE0] border border-[#C6C0B0] shadow-[0_4px_10px_rgba(29,31,25,0.08),0_2.5px_0_rgba(182,174,154,0.75),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-[#9E9785] active:shadow-[0_1px_2px_rgba(29,31,25,0.12),inset_0_2px_4px_rgba(29,31,25,0.09)]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span
                  className={`font-serif font-bold text-[22px] sm:text-[24px] leading-none tracking-[-0.015em] ${
                    isSelected ? 'text-[#151713]' : 'text-[#1D1F19]'
                  }`}
                >
                  {label}
                </span>
              </span>

              <ChevronRight
                size={22}
                strokeWidth={2.7}
                className={`shrink-0 transition-transform duration-150 ${
                  isSelected ? 'text-[#800020] translate-x-0.5' : 'text-[#800020]/85'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Compact Privacy Footer (zero-scroll single-screen mobile ergonomics) */}
      <footer className="pt-2 mt-1 flex items-center justify-center gap-3 text-center shrink-0">
        <span className="text-[10.5px] font-sans font-semibold text-[#1D1F19]/65 tracking-[-0.01em]">
          {copy.trustCompact}
        </span>
        <span className="text-[#1D1F19]/25" aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => {
            triggerHaptic?.(5);
            setShowPrivacyModal(true);
          }}
          className="inline-flex items-center gap-1 min-h-[32px] text-[11px] font-sans font-bold text-[#800020] underline underline-offset-4 hover:text-[#4D0013] cursor-pointer"
        >
          <Lock size={11} className="shrink-0" />
          <span>{copy.privacyLabel}</span>
        </button>
      </footer>

      {/* Privacy Policy Modal */}
      <AnimatePresence>
        {showPrivacyModal && (
          <div
            className="fixed inset-0 z-[220] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
            onClick={() => setShowPrivacyModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[400px] max-h-[82vh] bg-[#FAF9F5] border border-[#E2DFD6] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2DFD6]">
                <span className="font-serif font-bold text-base text-[#1D1F19]">
                  {copy.privacyLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setShowPrivacyModal(false)}
                  aria-label="Close"
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full hover:bg-black/5 text-[#1D1F19] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 text-left">
                <PrivacyPolicyContent language={language} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
