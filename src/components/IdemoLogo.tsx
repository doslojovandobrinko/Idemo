/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  type CountryId,
  getInvariantBrandName,
  getInvariantCountryBrandSuffix,
} from '../config/countries';

interface IdemoLogoProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  showBg?: boolean;
  /** When true, crops viewBox tightly to visible wordmark bounds (50 46 750 208) for pixel-exact masthead alignment. */
  tight?: boolean;
  /** Optional single-color override (e.g. '#FAF9F5' on the contemporary red linen Companion cover). */
  monochromeColor?: string;
}

export default function IdemoLogo({
  className = '',
  width = '100%',
  height = '100%',
  showBg = true,
  tight = false,
  monochromeColor,
}: IdemoLogoProps) {
  const inkColor = monochromeColor || '#0D0E0C';
  const triangleColor = monochromeColor || '#800020';

  return (
    <svg 
      viewBox={tight ? '50 46 750 208' : '48 44 754 212'}
      width={width} 
      height={height} 
      className={`${className} ${tight ? 'block' : 'overflow-visible'}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="IDEMO"
    >
      {showBg && (
        <rect x="48" y="44" width="754" height="212" fill="#FFFFFF" rx="12" />
      )}
      
      {/* Letter I */}
      <rect x="50" y="70" width="36" height="160" fill={inkColor} />
      
      {/* Letter D (Hero Geometric Triangle pointing toward E with centered cutout) */}
      {showBg && !monochromeColor ? (
        <>
          <path d="M 130 46 L 290 150 L 130 254 Z" fill={triangleColor} />
          <path d="M 175 128.92 L 207.43 150 L 175 171.08 Z" fill="#FFFFFF" />
        </>
      ) : (
        <path
          d="M 130 46 L 290 150 L 130 254 Z M 175 128.92 L 207.43 150 L 175 171.08 Z"
          fill={triangleColor}
          fillRule="evenodd"
        />
      )}
      
      {/* Letter E */}
      <path d="M 320 70 H 430 V 106 H 356 V 132 H 415 V 168 H 356 V 194 H 430 V 230 H 320 Z" fill={inkColor} />
      
      {/* Letter M */}
      <path d="M 460 230 V 70 H 496 L 535 165 L 574 70 H 610 V 230 H 574 V 115 L 535 210 L 496 115 V 230 Z" fill={inkColor} />
      
      {/* Letter O (Clean Elegant Ring) */}
      <circle cx="720" cy="150" r="62" stroke={inkColor} strokeWidth="36" fill="none" />
    </svg>
  );
}

export interface IdemoCountryBrandProps {
  countryId?: CountryId | string | null;
  /**
   * 'masthead' — primary screen headers (Home, Explore, Planner, Partners, Profile)
   * 'compact'  — sticky secondary headers (EditorialCollectionViewer, Partner Access card)
   */
  variant?: 'masthead' | 'compact';
  className?: string;
  logoClassName?: string;
  suffixClassName?: string;
  testId?: string;
}

/**
 * Shared authoritative IDEMO country brand lockup.
 * Always displays the official invariant brand identity across all 7 interface languages:
 *   IDEMO SERBIA | IDEMO MONTENEGRO | IDEMO CROATIA | IDEMO HUNGARY
 */
export const IdemoCountryBrand: React.FC<IdemoCountryBrandProps> = ({
  countryId = 'serbia',
  variant = 'masthead',
  className = '',
  logoClassName,
  suffixClassName,
  testId,
}) => {
  const suffix = getInvariantCountryBrandSuffix(countryId);
  const fullBrandName = getInvariantBrandName(countryId);
  const isCompact = variant === 'compact';

  return (
    <span
      data-testid={testId}
      data-brand={fullBrandName}
      aria-label={fullBrandName}
      className={`inline-flex items-center min-w-0 shrink-0 ${
        isCompact
          ? 'gap-1 min-[375px]:gap-1.5'
          : 'gap-1.5 min-[375px]:gap-2'
      } ${className}`}
    >
      <IdemoLogo
        showBg={false}
        tight
        className={
          logoClassName ||
          (isCompact
            ? 'h-[13px] min-[375px]:h-[15px] w-auto shrink-0'
            : 'h-[22px] min-[375px]:h-[27px] min-[390px]:h-[30px] w-auto shrink-0')
        }
      />
      <span
        data-testid={testId ? `${testId}-suffix` : 'idemo-brand-country-suffix'}
        className={
          suffixClassName ||
          (isCompact
            ? 'text-[8.5px] min-[375px]:text-[9.5px] min-[390px]:text-[10px] font-sans font-bold uppercase tracking-[0.12em] min-[375px]:tracking-[0.16em] min-[390px]:tracking-[0.18em] text-[#6C6A5D] leading-none whitespace-nowrap pt-[1px]'
            : 'text-[9px] min-[375px]:text-[10px] min-[390px]:text-[10.5px] font-sans font-bold uppercase tracking-[0.12em] min-[375px]:tracking-[0.16em] min-[390px]:tracking-[0.18em] text-[#6C6A5D] leading-none whitespace-nowrap pt-[1.5px]')
        }
      >
        {suffix}
      </span>
    </span>
  );
};
