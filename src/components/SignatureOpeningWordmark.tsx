/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Signature Opening Wordmark & Morphing Vehicle SVG Layer
 *
 * Renders the exact canonical IDEM letters (`viewBox="50 46 750 208"`) with
 * local-origin SVG groups so CSS transforms pivot identically on iOS Safari,
 * Android WebView, Chrome, and Firefox.
 *
 * - During `phase === 'journey'`, the letters morph smoothly into the selected
 *   vehicle, perform subtle motion, and return to exact 0.0px identity at 100%.
 * - Multi-wheel vehicles (`racing-car`, `bicycle`, `train`) temporarily reveal
 *   synchronized photographic echo medallions reusing the already-decoded 8
 *   country WebPs; they retract cleanly to opacity 0 before handoff so only the
 *   single real selector wheel exists during handoff and thereafter.
 * - During `phase === 'handoff'`, this exact same DOM layer drops the journey
 *   classes and plays the existing `idemo-opening-idem-slide` handoff with zero
 *   remount, zero flicker, and zero position jump.
 */

import React from 'react';
import type { SignatureOpeningVariant } from '../lib/signatureOpeningAnimations';

export interface OpeningWheelSegmentSlice {
  id: string;
  imageUrl: string;
  wedgePath: string;
  imgBox: { x: number; y: number; w: number; h: number };
  preserveAspectRatio: string;
}

interface SignatureOpeningWordmarkProps {
  variant: SignatureOpeningVariant;
  phase: 'preparing' | 'journey' | 'handoff' | 'done';
  segments: readonly OpeningWheelSegmentSlice[];
  onJourneyAnimationEnd?: () => void;
  idScope?: string;
}

interface EchoWheelProps {
  idPrefix: string;
  cx: number;
  cy: number;
  diameter: number;
  className: string;
  spinClassName: string;
  segments: readonly OpeningWheelSegmentSlice[];
}

/**
 * Compact photographic wheel echo medallion rendered ONLY inside the `journey` phase
 * for multi-wheel vehicles (Racing car, Bicycle, Train). Reuses the exact 8 already-decoded
 * WebP wedge images with a crisp dark rim and center crystal button, and fades cleanly to
 * opacity 0 before returning to the single real selector wheel.
 */
const PhotographicEchoWheel: React.FC<EchoWheelProps> = ({
  idPrefix,
  cx,
  cy,
  diameter,
  className,
  spinClassName,
  segments,
}) => {
  const scale = diameter / 416; // Visible wheel diameter in 600x600 coords is 416 (R_WHEEL = 208)
  return (
    <g transform={`translate(${cx} ${cy})`} className={className}>
      <g className={spinClassName}>
        <g transform={`scale(${scale.toFixed(5)}) translate(-300 -300)`}>
          <circle cx="300" cy="300" r="218" fill="#0D0E0C" />
          <circle cx="300" cy="300" r="208" fill="#FAF9F5" />
          {segments.map((seg) => (
            <g key={`${idPrefix}-${seg.id}`} clipPath={`url(#${idPrefix}-clip-${seg.id})`}>
              <image
                href={seg.imageUrl}
                x={seg.imgBox.x}
                y={seg.imgBox.y}
                width={seg.imgBox.w}
                height={seg.imgBox.h}
                preserveAspectRatio={seg.preserveAspectRatio}
              />
            </g>
          ))}
          <circle cx="300" cy="300" r="66" fill="#F6FAFD" stroke="#CBD6E0" strokeWidth="5" />
          <path
            d="M 285 271.92 L 328.2 300 L 285 328.08 Z M 297.15 294.31 L 305.91 300 L 297.15 305.69 Z"
            fill="#800020"
            fillRule="evenodd"
          />
          <circle cx="300" cy="300" r="213" fill="none" stroke="#0D0E0C" strokeWidth="10" />
        </g>
      </g>
    </g>
  );
};

export const SignatureOpeningWordmark: React.FC<SignatureOpeningWordmarkProps> = ({
  variant,
  phase,
  segments,
  onJourneyAnimationEnd,
  idScope = 'selector',
}) => {
  const isJourney = phase === 'preparing' || phase === 'journey';
  const isHandoff = phase === 'handoff';
  const needsEchoDefs =
    isJourney && (variant === 'racing-car' || variant === 'bicycle' || variant === 'train');
  const clipPrefix = `idemo-echo-${idScope}-${variant}`;

  return (
    <div
      aria-hidden="true"
      data-testid="opening-idem-wordmark"
      data-opening-variant={variant}
      className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
        isHandoff
          ? 'idemo-opening-idem-wordmark idemo-opening-handoff z-0'
          : isJourney
            ? `idemo-journey-wordmark idemo-journey-${variant} ${
                variant === 'bicycle' ? 'z-20' : 'z-10'
              }`
            : 'z-0'
      }`}
      onAnimationEnd={(e) => {
        if (
          phase === 'journey' &&
          e.target === e.currentTarget &&
          e.animationName === 'idemo-journey-clock'
        ) {
          onJourneyAnimationEnd?.();
        }
      }}
    >
      <svg
        viewBox="50 46 750 208"
        preserveAspectRatio="xMidYMid meet"
        className="idemo-opening-idem-svg block overflow-visible"
        xmlns="http://www.w3.org/2000/svg"
      >
        {needsEchoDefs && (
          <defs>
            {segments.map((seg) => (
              <clipPath key={`${clipPrefix}-def-${seg.id}`} id={`${clipPrefix}-clip-${seg.id}`}>
                <path d={seg.wedgePath} />
              </clipPath>
            ))}
          </defs>
        )}

        {/* Whole-vehicle subtle motion carrier (identity at 0% and 100%, active ONLY during journey) */}
        <g className={isJourney ? `idemo-jv-rig idemo-jv-rig-${variant}` : undefined}>
          {/* === AUXILIARY BAUHAUS VEHICLE ACCENTS (visible ONLY during vehicle peak, opacity 0 at 0% & 100%) === */}
          {isJourney && variant === 'sailboat' && (
            <g className="idemo-ja idemo-ja-sailboat">
              {/* Sleek Bauhaus black hull */}
              <path d="M 192 216 L 656 190 L 598 270 L 238 270 Z" fill="#0D0E0C" />
              {/* Crisp twin-peak geometric ocean wave */}
              <path
                d="M 218 322 L 298 276 L 382 322 L 468 276 L 552 322"
                fill="none"
                stroke="#0D0E0C"
                strokeWidth="22"
                strokeLinecap="square"
                strokeLinejoin="miter"
                className="idemo-ja-wave"
              />
            </g>
          )}

          {isJourney && variant === 'racing-car' && (
            <g className="idemo-ja idemo-ja-racing-car">
              {/* Angled rear spoiler support strut from E wing down to rear wheel */}
              <line
                x1="214"
                y1="78"
                x2="262"
                y2="180"
                stroke="#0D0E0C"
                strokeWidth="20"
                strokeLinecap="square"
              />
            </g>
          )}

          {isJourney && variant === 'bicycle' && (
            <g className="idemo-ja idemo-ja-bicycle">
              {/* Classic penny-farthing curved backbone & saddle post */}
              <path
                d="M 326 42 Q 446 96 616 268"
                fill="none"
                stroke="#0D0E0C"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <line
                x1="556"
                y1="158"
                x2="538"
                y2="204"
                stroke="#0D0E0C"
                strokeWidth="14"
                strokeLinecap="square"
              />
            </g>
          )}

          {isJourney && variant === 'train' && (
            <g className="idemo-ja idemo-ja-train">
              {/* Locomotive cab roof overhang */}
              <rect x="172" y="34" width="194" height="18" fill="#0D0E0C" />
              {/* Smokestack top collar */}
              <rect x="456" y="4" width="76" height="18" fill="#0D0E0C" />
              {/* Continuous locomotive chassis frame above the three wheels */}
              <rect x="172" y="216" width="494" height="22" fill="#0D0E0C" />
              {/* Three minimalist rising steam puffs */}
              <circle cx="496" cy="-24" r="7" fill="#0D0E0C" className="idemo-ja-steam-1" />
              <circle cx="436" cy="-42" r="18" fill="#0D0E0C" className="idemo-ja-steam-2" />
              <circle cx="378" cy="-58" r="14" fill="#0D0E0C" className="idemo-ja-steam-3" />
            </g>
          )}

          {isJourney && variant === 'aeroplane' && (
            <g className="idemo-ja idemo-ja-aeroplane">
              {/* Razor-sharp swept delta wings reinforcing rotated M */}
              <path
                d="M 322 -64 L 386 -64 L 516 150 L 386 364 L 322 364 L 404 150 Z"
                fill="#0D0E0C"
              />
            </g>
          )}

          {isJourney && variant === 'hot-air-balloon' && (
            <g className="idemo-ja idemo-ja-hot-air-balloon">
              {/* Left & right rigging cables connecting balloon skirt to gondola basket */}
              <line x1="354" y1="196" x2="394" y2="292" stroke="#0D0E0C" strokeWidth="10" />
              <line x1="496" y1="196" x2="456" y2="292" stroke="#0D0E0C" strokeWidth="10" />
            </g>
          )}

          {/* === CANONICAL IDEM LETTERS (exact IdemoLogo geometry, local-origin wrapped for Safari parity) === */}

          {/* Letter I — pivot (68, 150) */}
          <g transform="translate(68 150)">
            <g className={isJourney ? `idemo-jl idemo-jl-i idemo-jl-${variant}-i` : undefined}>
              <g transform="translate(-68 -150)">
                <rect x="50" y="70" width="36" height="160" fill="#0D0E0C" />
              </g>
            </g>
          </g>

          {/* Letter E — pivot (375, 150) */}
          <g transform="translate(375 150)">
            <g className={isJourney ? `idemo-jl idemo-jl-e idemo-jl-${variant}-e` : undefined}>
              <g transform="translate(-375 -150)">
                <path
                  d="M 320 70 H 430 V 106 H 356 V 132 H 415 V 168 H 356 V 194 H 430 V 230 H 320 Z"
                  fill="#0D0E0C"
                />
              </g>
            </g>
          </g>

          {/* Letter M — pivot (535, 150) */}
          <g transform="translate(535 150)">
            <g className={isJourney ? `idemo-jl idemo-jl-m idemo-jl-${variant}-m` : undefined}>
              <g transform="translate(-535 -150)">
                <path
                  d="M 460 230 V 70 H 496 L 535 165 L 574 70 H 610 V 230 H 574 V 115 L 535 210 L 496 115 V 230 Z"
                  fill="#0D0E0C"
                />
              </g>
            </g>
          </g>

          {/* Letter D (Official Oxblood Geometric Triangle with centered cutout) — pivot (184, 150) */}
          <g transform="translate(184 150)">
            <g className={isJourney ? `idemo-jl idemo-jl-d idemo-jl-${variant}-d` : undefined}>
              <g transform="translate(-184 -150)">
                <path
                  d="M 130 46 L 290 150 L 130 254 Z M 175 128.92 L 207.43 150 L 175 171.08 Z"
                  fill="#800020"
                  fillRule="evenodd"
                />
              </g>
            </g>
          </g>

          {/* === MULTI-WHEEL PHOTOGRAPHIC ECHO MEDALLIONS (ONLY during journey for car / bicycle / train) === */}
          {isJourney && variant === 'racing-car' && (
            <PhotographicEchoWheel
              idPrefix={clipPrefix}
              cx={278}
              cy={220}
              diameter={160}
              className="idemo-je idemo-je-car-rear"
              spinClassName="idemo-je-spin-car"
              segments={segments}
            />
          )}

          {isJourney && variant === 'bicycle' && (
            <PhotographicEchoWheel
              idPrefix={clipPrefix}
              cx={616}
              cy={268}
              diameter={114}
              className="idemo-je idemo-je-bike-rear"
              spinClassName="idemo-je-spin-bike"
              segments={segments}
            />
          )}

          {isJourney && variant === 'train' && (
            <>
              <PhotographicEchoWheel
                idPrefix={clipPrefix}
                cx={456}
                cy={264}
                diameter={114}
                className="idemo-je idemo-je-train-mid"
                spinClassName="idemo-je-spin-train"
                segments={segments}
              />
              <PhotographicEchoWheel
                idPrefix={clipPrefix}
                cx={602}
                cy={264}
                diameter={114}
                className="idemo-je idemo-je-train-front"
                spinClassName="idemo-je-spin-train"
                segments={segments}
              />
            </>
          )}
        </g>
      </svg>
    </div>
  );
};
