/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useId } from 'react';
import { UI_TRANSLATIONS as TRANSLATIONS } from '../data/translations/loader';

export interface MiniMoodGridPoint {
  xVal: number;
  yVal: number;
  plotX: number;
  plotY: number;
}

/**
 * Single canonical coordinate transform shared across Welcome and Explore.
 *
 * Canonical IDEMO coordinates live in [-5, +5] on both axes:
 * - X: -5 (Hedonist / left)  → +5 (Adventurer / right)
 * - Y: +5 (Urban / top)      → -5 (Nature / bottom)
 *
 * Valid zeros — including (0, 0) and points on either axis — are preserved verbatim.
 * Returns null if either coordinate is missing, null, empty, NaN, or non-finite,
 * allowing callers to retain the labeled grid without plotting a guessed marker.
 */
export function mapMoodCoordinatesToGridPoint(
  coordinateX: number | string | null | undefined,
  coordinateY: number | string | null | undefined
): MiniMoodGridPoint | null {
  const parseFinite = (v: number | string | null | undefined): number | null => {
    if (v === null || v === undefined) return null;
    if (typeof v === 'string' && v.trim() === '') return null;
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const rawX = parseFinite(coordinateX);
  const rawY = parseFinite(coordinateY);
  if (rawX === null || rawY === null) return null;

  const xVal = Math.max(-5, Math.min(5, rawX));
  const yVal = Math.max(-5, Math.min(5, rawY));

  // Plot range [27, 73] centered at (50, 50) inside the 100x100 SVG viewBox.
  // Keeps the 9.2-radius Orb strictly clear of all four axis labels even at (±5, ±5).
  const plotX = Number((50 + (xVal / 5) * 23).toFixed(2));
  const plotY = Number((50 - (yVal / 5) * 23).toFixed(2));

  return { xVal, yVal, plotX, plotY };
}

export interface MiniMoodGridProps {
  coordinateX?: number | null;
  coordinateY?: number | null;
  /** Retained for backwards compatibility with existing callers; never used to fabricate coordinates. */
  category?: string;
  language?: string;
  className?: string;
  /** 'compact' preserves existing Explore/Admin 58x58 square; 'home' renders the editorial Home carousel overlay. */
  variant?: 'compact' | 'home';
}

export default function MiniMoodGrid({
  coordinateX,
  coordinateY,
  language = 'en',
  className = '',
  variant = 'compact',
}: MiniMoodGridProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const point = mapMoodCoordinatesToGridPoint(coordinateX, coordinateY);

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const urbanRaw = t.mood_axis_urban || 'Urban';
  const natureRaw = t.mood_axis_nature || 'Nature';
  const hedonistRaw = t.mood_axis_hedonist || 'Hedonist';
  const adventurerRaw = t.mood_axis_adventurer || 'Adventurer';

  const urbanLabel = urbanRaw.toUpperCase();
  const natureLabel = natureRaw.toUpperCase();
  const hedonistLabel = hedonistRaw.toUpperCase();
  const adventurerLabel = adventurerRaw.toUpperCase();

  const labelFontSize = (label: string) => {
    if (label.length >= 12) return 6.0;
    if (label.length >= 10) return 6.7;
    if (label.length >= 8) return 7.1;
    return 7.6;
  };

  const clipId = `miniOrbClip-${uid}`;
  const navyGradId = `miniOrbNavy-${uid}`;
  const oxbloodGradId = `miniOrbOxblood-${uid}`;
  const rimGradId = `miniOrbRim-${uid}`;
  const sheenGradId = `miniOrbSheen-${uid}`;

  if (variant === 'home') {
    const homeLabelSize = (label: string) => {
      if (label.length >= 12) return 7.4;
      if (label.length >= 10) return 8.2;
      return 8.8;
    };

    // Strictly linear mapping from canonical [-5, +5] coordinates into the clear inner quadrant plot area
    // ViewBox 152x106, center (76, 53). Left label occupies x<=44, right label occupies x>=108.
    const homePlotX = point ? Number((76 + (point.xVal / 5) * 21).toFixed(2)) : null;
    const homePlotY = point ? Number((53 - (point.yVal / 5) * 25).toFixed(2)) : null;
    const homeOrbRadius = 6.3;

    return (
      <div
        data-testid="mini-mood-grid"
        data-variant="home"
        data-has-point={point ? 'true' : 'false'}
        data-plot-x={point ? String(point.plotX) : ''}
        data-plot-y={point ? String(point.plotY) : ''}
        aria-hidden="true"
        className={`w-[102px] h-[72px] bg-[#FAF9F5]/95 border border-[#23251E]/25 rounded-[10px] overflow-hidden shrink-0 select-none pointer-events-none shadow-[0_3px_12px_rgba(0,0,0,0.22)] ${className}`}
      >
        <svg
          viewBox="0 0 152 106"
          className="w-full h-full block"
          role="presentation"
        >
          <defs>
            {point && homePlotX !== null && homePlotY !== null && (
              <>
                <clipPath id={clipId}>
                  <circle cx={homePlotX} cy={homePlotY} r={homeOrbRadius - 0.5} />
                </clipPath>
                <linearGradient id={navyGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1E293B" />
                  <stop offset="100%" stopColor="#0F172A" />
                </linearGradient>
                <linearGradient id={oxbloodGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#800020" />
                  <stop offset="100%" stopColor="#500014" />
                </linearGradient>
                <linearGradient id={rimGradId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#F4F4F5" />
                  <stop offset="50%" stopColor="#A1A1AA" />
                  <stop offset="100%" stopColor="#71717A" />
                </linearGradient>
                <radialGradient id={sheenGradId} cx="32%" cy="28%" r="65%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
                  <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.05" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </radialGradient>
              </>
            )}
          </defs>

          {/* Warm Ivory Surface */}
          <rect x="0" y="0" width="152" height="106" fill="#FAF9F5" />

          {/* Crisp Crosshair centered between the 4 axis labels */}
          <line x1="76" y1="19" x2="76" y2="87" stroke="#2D3025" strokeOpacity="0.55" strokeWidth="1" />
          <line x1="47" y1="53" x2="105" y2="53" stroke="#2D3025" strokeOpacity="0.55" strokeWidth="1" />

          {/* Top: Urban */}
          <text
            x="76"
            y="13"
            textAnchor="middle"
            fontSize={homeLabelSize(urbanRaw)}
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            fontWeight="700"
            fill="#1D1F19"
          >
            {urbanRaw}
          </text>

          {/* Bottom: Nature */}
          <text
            x="76"
            y="99.5"
            textAnchor="middle"
            fontSize={homeLabelSize(natureRaw)}
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            fontWeight="700"
            fill="#1D1F19"
          >
            {natureRaw}
          </text>

          {/* Left: Hedonist (strictly in left margin band, never colliding with Orb) */}
          <text
            x="5"
            y="53"
            textAnchor="start"
            dominantBaseline="central"
            fontSize={homeLabelSize(hedonistRaw)}
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            fontWeight="700"
            fill="#1D1F19"
            textLength={hedonistRaw.length >= 9 ? 39 : undefined}
            lengthAdjust={hedonistRaw.length >= 9 ? 'spacingAndGlyphs' : undefined}
          >
            {hedonistRaw}
          </text>

          {/* Right: Adventurer (strictly in right margin band, never colliding with Orb) */}
          <text
            x="147"
            y="53"
            textAnchor="end"
            dominantBaseline="central"
            fontSize={homeLabelSize(adventurerRaw)}
            fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
            fontWeight="700"
            fill="#1D1F19"
            textLength={adventurerRaw.length >= 9 ? 40 : undefined}
            lengthAdjust={adventurerRaw.length >= 9 ? 'spacingAndGlyphs' : undefined}
          >
            {adventurerRaw}
          </text>

          {/* Red-and-Black IDEMO Orb Marker plotted strictly from canonical X/Y coordinates */}
          {point && homePlotX !== null && homePlotY !== null && (
            <g data-testid="mini-mood-orb">
              <circle
                cx={homePlotX}
                cy={homePlotY + 0.7}
                r={homeOrbRadius + 0.4}
                fill="rgba(15, 23, 42, 0.2)"
              />
              <g clipPath={`url(#${clipId})`}>
                <rect
                  x={homePlotX - homeOrbRadius}
                  y={homePlotY - homeOrbRadius}
                  width={homeOrbRadius * 2}
                  height={homeOrbRadius}
                  fill={`url(#${navyGradId})`}
                />
                <rect
                  x={homePlotX - homeOrbRadius}
                  y={homePlotY}
                  width={homeOrbRadius * 2}
                  height={homeOrbRadius}
                  fill={`url(#${oxbloodGradId})`}
                />
                <line
                  x1={homePlotX - homeOrbRadius}
                  y1={homePlotY}
                  x2={homePlotX + homeOrbRadius}
                  y2={homePlotY}
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="0.6"
                />
                <circle
                  cx={homePlotX}
                  cy={homePlotY}
                  r={homeOrbRadius}
                  fill={`url(#${sheenGradId})`}
                />
              </g>
              <circle
                cx={homePlotX}
                cy={homePlotY}
                r={homeOrbRadius - 0.35}
                fill="none"
                stroke={`url(#${rimGradId})`}
                strokeWidth="1.05"
              />
            </g>
          )}
        </svg>
      </div>
    );
  }

  const orbRadius = 9.2;

  return (
    <div
      data-testid="mini-mood-grid"
      data-variant="compact"
      data-has-point={point ? 'true' : 'false'}
      data-plot-x={point ? String(point.plotX) : ''}
      data-plot-y={point ? String(point.plotY) : ''}
      aria-hidden="true"
      className={`w-[58px] h-[58px] bg-[#FAF9F5] border border-[#D8D3C8] rounded-[12px] overflow-hidden shrink-0 select-none pointer-events-none shadow-[0_2px_8px_rgba(0,0,0,0.22)] ${className}`}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full block"
        role="presentation"
      >
        <defs>
          {point && (
            <>
              <clipPath id={clipId}>
                <circle cx={point.plotX} cy={point.plotY} r={orbRadius - 0.8} />
              </clipPath>
              {/* My Profile Orb upper half: Slate Navy */}
              <linearGradient id={navyGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              {/* My Profile Orb lower half: IDEMO Oxblood */}
              <linearGradient id={oxbloodGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#800020" />
                <stop offset="100%" stopColor="#500014" />
              </linearGradient>
              {/* Thin brushed silver rim */}
              <linearGradient id={rimGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F4F4F5" />
                <stop offset="45%" stopColor="#A1A1AA" />
                <stop offset="75%" stopColor="#E4E4E7" />
                <stop offset="100%" stopColor="#71717A" />
              </linearGradient>
              {/* Subtle convex glass highlight */}
              <radialGradient id={sheenGradId} cx="32%" cy="28%" r="65%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </>
          )}
        </defs>

        {/* Solid Ivory Surface */}
        <rect x="0" y="0" width="100" height="100" fill="#FAF9F5" />

        {/* Fine Crosshair */}
        <line x1="50" y1="18" x2="50" y2="82" stroke="#D1CCC0" strokeWidth="0.95" />
        <line x1="18" y1="50" x2="82" y2="50" stroke="#D1CCC0" strokeWidth="0.95" />

        {/* Top: Urban */}
        <text
          x="50"
          y="12.2"
          textAnchor="middle"
          fontSize={labelFontSize(urbanLabel)}
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontWeight="800"
          fill="#2D3025"
          letterSpacing="0.3"
        >
          {urbanLabel}
        </text>

        {/* Bottom: Nature */}
        <text
          x="50"
          y="94.2"
          textAnchor="middle"
          fontSize={labelFontSize(natureLabel)}
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontWeight="800"
          fill="#2D3025"
          letterSpacing="0.3"
        >
          {natureLabel}
        </text>

        {/* Left: Hedonist (rotated for legibility) */}
        <text
          x="10.5"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          transform="rotate(-90 10.5 50)"
          fontSize={labelFontSize(hedonistLabel)}
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontWeight="800"
          fill="#2D3025"
          letterSpacing="0.2"
          textLength={hedonistLabel.length >= 12 ? 72 : undefined}
          lengthAdjust={hedonistLabel.length >= 12 ? 'spacingAndGlyphs' : undefined}
        >
          {hedonistLabel}
        </text>

        {/* Right: Adventurer (rotated for legibility) */}
        <text
          x="89.5"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          transform="rotate(90 89.5 50)"
          fontSize={labelFontSize(adventurerLabel)}
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
          fontWeight="800"
          fill="#2D3025"
          letterSpacing="0.2"
          textLength={adventurerLabel.length >= 12 ? 72 : undefined}
          lengthAdjust={adventurerLabel.length >= 12 ? 'spacingAndGlyphs' : undefined}
        >
          {adventurerLabel}
        </text>

        {/* Miniature My Profile Orb (plotted ONLY when canonical coordinates are valid) */}
        {point && (
          <g data-testid="mini-mood-orb">
            {/* Soft contact shadow */}
            <circle
              cx={point.plotX}
              cy={point.plotY + 0.9}
              r={orbRadius + 0.6}
              fill="rgba(15, 23, 42, 0.22)"
            />
            {/* Split navy upper / oxblood lower fill clipped inside rim */}
            <g clipPath={`url(#${clipId})`}>
              <rect
                x={point.plotX - orbRadius}
                y={point.plotY - orbRadius}
                width={orbRadius * 2}
                height={orbRadius}
                fill={`url(#${navyGradId})`}
              />
              <rect
                x={point.plotX - orbRadius}
                y={point.plotY}
                width={orbRadius * 2}
                height={orbRadius}
                fill={`url(#${oxbloodGradId})`}
              />
              {/* Crisp horizon divider between navy and oxblood */}
              <line
                x1={point.plotX - orbRadius}
                y1={point.plotY}
                x2={point.plotX + orbRadius}
                y2={point.plotY}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="0.65"
              />
              {/* Subtle glass sheen */}
              <circle
                cx={point.plotX}
                cy={point.plotY}
                r={orbRadius}
                fill={`url(#${sheenGradId})`}
              />
            </g>
            {/* Thin silver rim */}
            <circle
              cx={point.plotX}
              cy={point.plotY}
              r={orbRadius - 0.5}
              fill="none"
              stroke={`url(#${rimGradId})`}
              strokeWidth="1.4"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
