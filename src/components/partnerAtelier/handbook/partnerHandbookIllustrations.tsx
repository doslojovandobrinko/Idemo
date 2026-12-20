/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Pocket Handbook — Weathered Leather Cover Foil Ornament
 *
 * Retains only the fine antique-gold botanical/cartographic ornament embossed
 * on the closed weathered oxblood leather cover and turning leaf reverse.
 * All unnecessary interior decorative illustrations have been removed in favour
 * of genuine cropped IDEMO interface screenshots.
 */

import React from 'react';

/**
 * Fine botanical & cartographic brass medallion engraved on the closed oxblood leather cover.
 */
export const HandbookCoverOrnament: React.FC<{ className?: string }> = ({ className = 'w-8 h-5' }) => (
  <svg
    viewBox="0 0 120 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M12 28C26 28 38 28 48 28M72 28C82 28 94 28 108 28"
      stroke="#C9AB76"
      strokeWidth="0.9"
      strokeLinecap="round"
      opacity="0.85"
    />
    <path
      d="M24 28C26 22 31 19 35 20C33 25 29 28 24 28Z"
      stroke="#C9AB76"
      strokeWidth="0.85"
      fill="#C9AB76"
      fillOpacity="0.16"
    />
    <path
      d="M35 28C37 33 41 36 45 35C43 31 39 28 35 28Z"
      stroke="#C9AB76"
      strokeWidth="0.85"
      fill="#C9AB76"
      fillOpacity="0.14"
    />
    <path
      d="M96 28C94 22 89 19 85 20C87 25 91 28 96 28Z"
      stroke="#C9AB76"
      strokeWidth="0.85"
      fill="#C9AB76"
      fillOpacity="0.16"
    />
    <path
      d="M85 28C83 33 79 36 75 35C77 31 81 28 85 28Z"
      stroke="#C9AB76"
      strokeWidth="0.85"
      fill="#C9AB76"
      fillOpacity="0.14"
    />
    <circle cx="60" cy="28" r="11" stroke="#C9AB76" strokeWidth="0.9" opacity="0.9" />
    <circle cx="60" cy="28" r="7.5" stroke="#C9AB76" strokeWidth="0.55" strokeDasharray="1.8 1.8" opacity="0.7" />
    <path
      d="M60 13.5L62.2 25.8L74.5 28L62.2 30.2L60 42.5L57.8 30.2L45.5 28L57.8 25.8L60 13.5Z"
      stroke="#D5B882"
      strokeWidth="0.85"
      fill="#C9AB76"
      fillOpacity="0.22"
    />
    <circle cx="60" cy="28" r="1.9" fill="#D5B882" />
  </svg>
);
