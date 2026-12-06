import React from 'react';
import type { SeasonalMotifId } from '../lib/seasonalHolidayCalendar';

export interface SeasonalMotifArtworkProps {
  motif: SeasonalMotifId;
}

/**
 * Enlarged, culturally verified, locally bundled SVG illustrations for the Home
 * seasonal editorial stage. Every motif executes cleanly inside 0.0–2.1s and reaches
 * opacity 0 strictly before the greeting rises into full prominence.
 */
export const SeasonalMotifArtwork: React.FC<SeasonalMotifArtworkProps> = ({ motif }) => {
  switch (motif) {
    case 'bat':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="bat"
          className="idemo-seasonal-motif idemo-motif-bat-flight absolute left-0 top-1/2 pointer-events-none"
          aria-hidden="true"
        >
          {/* Preserve legacy testid for Halloween compatibility */}
          <div data-testid="home-halloween-bat">
            <svg
              viewBox="0 0 48 24"
              width="58"
              height="30"
              className="block overflow-visible text-[#23251E]"
              fill="currentColor"
              role="presentation"
            >
              <g className="idemo-bat-wing-left">
                <path d="M22.2 11.4 C18.1 5.4, 10.4 3.6, 2.0 7.6 C5.4 9.8, 7.3 12.6, 7.5 16.0 C10.4 13.6, 13.5 13.6, 15.8 16.5 C18.1 14.1, 20.1 13.7, 22.2 14.4 Z" />
              </g>
              <g className="idemo-bat-wing-right">
                <path d="M25.8 11.4 C29.9 5.4, 37.6 3.6, 46.0 7.6 C42.6 9.8, 40.7 12.6, 40.5 16.0 C37.6 13.6, 34.5 13.6, 32.2 16.5 C29.9 14.1, 27.9 13.7, 25.8 14.4 Z" />
              </g>
              <path d="M21.9 9.8 L21.0 6.0 L23.2 8.2 L24.8 8.2 L27.0 6.0 L26.1 9.8 C26.7 11.2, 26.6 14.4, 24.0 17.2 C21.4 14.4, 21.3 11.2, 21.9 9.8 Z" />
            </svg>
          </div>
        </div>
      );

    case 'deda_mraz_sleigh':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="deda_mraz_sleigh"
          className="idemo-seasonal-motif idemo-motif-glide-across absolute left-0 top-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 64 30" width="76" height="36" className="block overflow-visible" role="presentation">
            {/* Trailing winter star sparkles */}
            <path d="M5 10 L5.8 12.2 L8 13 L5.8 13.8 L5 16 L4.2 13.8 L2 13 L4.2 12.2 Z" fill="#C9A24B" opacity="0.85" />
            <circle cx="11.5" cy="9.5" r="1.2" fill="#D9B45B" opacity="0.75" />
            {/* Curved brushed-gold sleigh runner */}
            <path
              d="M12 24.5 L48 24.5 C53 24.5 56.8 22 59 18"
              fill="none"
              stroke="#B58B3B"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path d="M20 24.5 L22 19.5 M41 24.5 L39.5 19.5" stroke="#B58B3B" strokeWidth="1.7" strokeLinecap="round" />
            {/* Wrapped festive gift parcels with brushed-gold ribbons */}
            <rect x="20.5" y="7.5" width="7.2" height="6.8" rx="1.2" fill="#2F4D3C" />
            <line x1="24.1" y1="7.5" x2="24.1" y2="14.3" stroke="#E0BC64" strokeWidth="1.2" />
            <line x1="20.5" y1="10.9" x2="27.7" y2="10.9" stroke="#E0BC64" strokeWidth="1.2" />
            <rect x="28.5" y="9.2" width="6.2" height="5.5" rx="1" fill="#C9A24B" />
            <line x1="31.6" y1="9.2" x2="31.6" y2="14.7" stroke="#800020" strokeWidth="1.1" />
            {/* Oxblood sleigh body with gold trim */}
            <path
              d="M15 12.8 C15 9.8 18 8.8 21.2 10.6 C25.2 13 33.5 14.2 42 13 C45.8 12.4 48.5 10.6 50.5 9.2 L48.6 19.5 L18.2 19.5 Z"
              fill="#800020"
            />
            <path
              d="M16.2 12.6 C19.5 11 26.5 14.2 42.2 13 C45.6 12.6 48.2 11 49.8 9.8"
              fill="none"
              stroke="#DFBC67"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    case 'badnjak_sprig':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="badnjak_sprig"
          className="idemo-seasonal-motif idemo-motif-badnjak-settle relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 68 38" width="78" height="44" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoBadnjakGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ECC060" stopOpacity="0.65" />
                <stop offset="60%" stopColor="#D99B38" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#D99B38" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse
              cx="34"
              cy="19"
              rx="28"
              ry="16"
              fill="url(#idemoBadnjakGlow)"
              className="idemo-badnjak-glow"
            />
            {/* Woody Serbian oak (hrast/badnjak) branch */}
            <path
              d="M8 27.5 C20 24.5 34 20.5 55 13.5"
              fill="none"
              stroke="#5A4028"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {/* Lobed oak leaves in warm autumn bronze & burnished gold */}
            <path
              d="M19 23.2 C16.5 19.5 17.8 14.5 21.2 12.5 C22.8 11.6 25.4 12.2 26.2 14.2 C27 16.2 26.2 18.8 24.4 20.8 C22.8 22.4 20.8 23.2 19 23.2 Z"
              fill="#8C5928"
            />
            <path d="M20.2 22 L23.5 14.5" stroke="#5A391A" strokeWidth="0.9" strokeLinecap="round" opacity="0.65" />
            <path
              d="M31.5 19.2 C30.5 14 34 8.5 39.2 8.2 C42.4 8 44.5 10.6 43.2 14.2 C42 17.2 37.5 19.8 31.5 19.2 Z"
              fill="#A97535"
            />
            <path d="M33.2 18.2 L40.5 10.8" stroke="#6E491E" strokeWidth="0.9" strokeLinecap="round" opacity="0.65" />
            <path
              d="M44 15.8 C46.5 11.2 51.5 8.5 56 10.2 C58.2 11.1 57.8 14.2 54.6 16 C51.8 17.5 47.4 17.6 44 15.8 Z"
              fill="#B9873E"
            />
            <path
              d="M34 20.8 C39.5 19.8 45.2 21.8 47.5 25.8 C45.2 28.6 39.2 28.2 35.4 25.2 C33.8 24 33.4 22.2 34 20.8 Z"
              fill="#6E512E"
            />
            {/* Oak acorn with textured cupule */}
            <ellipse cx="26.5" cy="27.2" rx="4.1" ry="3.1" transform="rotate(-14 26.5 27.2)" fill="#7A4924" />
            <path d="M23 25.4 C24.6 23.2 28.2 23 29.8 24.8" fill="none" stroke="#4D341F" strokeWidth="2.1" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'serbian_ribbon':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="serbian_ribbon"
          className="idemo-seasonal-motif idemo-motif-ribbon-unfurl relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 82 32" width="90" height="36" className="block overflow-visible" role="presentation">
            {/* Official Serbian tricolour ribbon strictly Red (top) · Blue (middle) · White (bottom) */}
            <path
              d="M5 9.5 C20 4.5, 36 14.5, 52 9.5 C61 6.8, 69 8, 77 10.2 L74.6 15.2 C67.4 13, 60.4 12, 52 14.5 C36 19.5, 20 9.5, 5 14.5 Z"
              fill="#C6363C"
            />
            <path
              d="M5 14.5 C20 9.5, 36 19.5, 52 14.5 C60.4 12, 67.4 13, 74.6 15.2 L72.2 20.2 C65.8 18.2, 59.6 17.2, 52 19.5 C36 24.5, 20 14.5, 5 19.5 Z"
              fill="#0C4076"
            />
            <path
              d="M5 19.5 C20 14.5, 36 24.5, 52 19.5 C59.6 17.2, 65.8 18.2, 72.2 20.2 L69.8 25 C64.2 23.1, 58.8 22.1, 52 24.3 C36 29.3, 20 19.3, 5 24.3 Z"
              fill="#FFFFFF"
              stroke="#B5AEA0"
              strokeWidth="0.95"
            />
          </svg>
        </div>
      );

    case 'red_egg':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="red_egg"
          className="idemo-seasonal-motif idemo-motif-egg-roll relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 34 42" width="38" height="46" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoRedEggSheen" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#B42736" />
                <stop offset="60%" stopColor="#8B1624" />
                <stop offset="100%" stopColor="#650E19" />
              </radialGradient>
            </defs>
            <path
              d="M17 3.5 C25 3.5, 30 14.8, 30 23.8 C30 33, 24.2 38.2, 17 38.2 C9.8 38.2, 4 33, 4 23.8 C4 14.8, 9 3.5, 17 3.5 Z"
              fill="url(#idemoRedEggSheen)"
            />
            {/* Soft ceramic glaze highlight */}
            <path
              d="M11.6 11 C9.6 15, 9.2 19.8, 10.4 23.8"
              fill="none"
              stroke="#FAF9F5"
              strokeOpacity="0.52"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="13.4" cy="8.2" r="1.1" fill="#FAF9F5" fillOpacity="0.45" />
          </svg>
        </div>
      );

    case 'natalijina_ramonda':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="natalijina_ramonda"
          className="idemo-seasonal-motif idemo-motif-still-fade relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 46 44" width="48" height="46" className="block overflow-visible" role="presentation">
            {/* Dignified green-and-black Albanian Commemorative Medal (Albanska spomenica) ribbon */}
            <g>
              <path d="M16.5 27 L11.5 41 L18.5 38 L22 29 Z" fill="#2F5B3D" />
              <path d="M18.2 27.6 L14.5 39.6 L17.3 38.4 L20.4 28.8 Z" fill="#1D1F19" />
              <path d="M29.5 27 L34.5 41 L27.5 38 L24 29 Z" fill="#2F5B3D" />
              <path d="M27.8 27.6 L31.5 39.6 L28.7 38.4 L25.6 28.8 Z" fill="#1D1F19" />
            </g>
            {/* Five-petaled violet Natalijina ramonda blossom */}
            <g transform="translate(23 18.5)">
              <ellipse cx="0" cy="-8.6" rx="5" ry="7.6" fill="#6F4C98" />
              <ellipse cx="8.2" cy="-2.7" rx="5" ry="7.6" transform="rotate(72 8.2 -2.7)" fill="#7D5AA6" />
              <ellipse cx="5.1" cy="7" rx="5" ry="7.6" transform="rotate(144 5.1 7)" fill="#6F4C98" />
              <ellipse cx="-5.1" cy="7" rx="5" ry="7.6" transform="rotate(216 -5.1 7)" fill="#7D5AA6" />
              <ellipse cx="-8.2" cy="-2.7" rx="5" ry="7.6" transform="rotate(288 -8.2 -2.7)" fill="#6F4C98" />
              {/* Soft inner lilac shading & golden center */}
              <circle cx="0" cy="0" r="5" fill="#9A7AC0" fillOpacity="0.45" />
              <circle cx="0" cy="0" r="3.4" fill="#DDA93D" />
              <circle cx="0" cy="0" r="1.3" fill="#FAF1D0" fillOpacity="0.8" />
            </g>
          </svg>
        </div>
      );

    case 'gold_spark':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="gold_spark"
          className="idemo-seasonal-motif idemo-motif-spark-open relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 44 44" width="46" height="46" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoSparkHalo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#EED078" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#EED078" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="22" cy="22" r="19" fill="url(#idemoSparkHalo)" />
            <path
              d="M22 3 L25.4 17.8 L40.5 22 L25.4 26.2 L22 41 L18.6 26.2 L3.5 22 L18.6 17.8 Z"
              fill="#B98E3A"
            />
            <path
              d="M22 10 L23.8 19.6 L33 22 L23.8 24.4 L22 34 L20.2 24.4 L11 22 L20.2 19.6 Z"
              fill="#F1D689"
            />
            <path d="M9.5 8 L10.4 10.6 L13 11.5 L10.4 12.4 L9.5 15 L8.6 12.4 L6 11.5 L8.6 10.6 Z" fill="#C9A24B" />
            <path d="M35 30 L35.7 32 L37.7 32.7 L35.7 33.4 L35 35.4 L34.3 33.4 L32.3 32.7 L34.3 32 Z" fill="#C9A24B" />
          </svg>
        </div>
      );

    case 'pink_bunny':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="pink_bunny"
          className="idemo-seasonal-motif idemo-motif-still-fade relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 56 56"
            width="52"
            height="52"
            className="block overflow-visible"
            role="presentation"
          >
            {/* Fluffy cotton tail */}
            <circle cx="13.5" cy="39.5" r="5" fill="#F8DDE5" stroke="#D2738D" strokeWidth="1.2" />
            {/* Back ear */}
            <ellipse
              cx="30.5"
              cy="12.5"
              rx="3.4"
              ry="9.6"
              transform="rotate(-10 30.5 12.5)"
              fill="#D4748E"
            />
            {/* Front ear with soft blush inner ear */}
            <ellipse
              cx="35.6"
              cy="13.2"
              rx="3.7"
              ry="10.2"
              transform="rotate(8 35.6 13.2)"
              fill="#E48EA4"
              stroke="#C96882"
              strokeWidth="0.9"
            />
            <ellipse
              cx="35.7"
              cy="13.6"
              rx="1.7"
              ry="6.6"
              transform="rotate(8 35.7 13.6)"
              fill="#F8D7E1"
            />
            {/* Sitting pink bunny body & haunch */}
            <path
              d="M16 44 C15.5 34.5 21 27.5 29.2 27.2 C35.8 27 40.5 31.4 40.8 38.2 C41 42.2 42.2 44.5 43.2 45.8 C43.8 46.6 43.1 47.6 41.8 47.6 L19.8 47.6 C17.2 47.6 16.1 46.2 16 44 Z"
              fill="#E48EA4"
              stroke="#C96882"
              strokeWidth="1"
            />
            {/* Soft blush belly/haunch highlight */}
            <path
              d="M20.8 45.2 C20.8 38.2 25.2 33.4 30.8 33.8 C34.8 34.1 36.8 37.6 36.4 45.2"
              fill="#F0AEBF"
              fillOpacity="0.6"
            />
            {/* Rounded bunny head */}
            <ellipse cx="36.2" cy="25.2" rx="7.8" ry="6.8" fill="#E48EA4" stroke="#C96882" strokeWidth="1" />
            {/* Soft cheek blush */}
            <circle cx="38.2" cy="27.2" r="2.1" fill="#F4B7C7" fillOpacity="0.8" />
            {/* Eye & delicate nose */}
            <circle cx="39.2" cy="23.8" r="1.35" fill="#2D3025" />
            <circle cx="39.6" cy="23.3" r="0.45" fill="#FAF9F5" />
            <ellipse cx="43.7" cy="25.8" rx="1.15" ry="0.9" fill="#B54965" />
          </svg>
        </div>
      );

    case 'us_firework':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="us_firework"
          className="idemo-seasonal-motif idemo-motif-firework-bloom relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 50 46" width="54" height="50" className="block overflow-visible" role="presentation">
            <g strokeLinecap="round" strokeWidth="2.1">
              {/* Crimson rays */}
              <line x1="25" y1="23" x2="25" y2="5.5" stroke="#A62332" />
              <line x1="25" y1="23" x2="41.5" y2="15.8" stroke="#A62332" />
              <line x1="25" y1="23" x2="35.5" y2="38" stroke="#A62332" />
              <line x1="25" y1="23" x2="14.5" y2="38" stroke="#A62332" />
              <line x1="25" y1="23" x2="8.5" y2="15.8" stroke="#A62332" />
              {/* Deep navy rays */}
              <line x1="25" y1="23" x2="35.5" y2="8.5" stroke="#1E437A" />
              <line x1="25" y1="23" x2="42.8" y2="27.5" stroke="#1E437A" />
              <line x1="25" y1="23" x2="25" y2="40.5" stroke="#1E437A" />
              <line x1="25" y1="23" x2="7.2" y2="27.5" stroke="#1E437A" />
              <line x1="25" y1="23" x2="14.5" y2="8.5" stroke="#1E437A" />
            </g>
            {/* Warm ivory & gold starburst center and crisp spark tips */}
            <circle cx="25" cy="23" r="4" fill="#FAF9F5" stroke="#C59942" strokeWidth="1.4" />
            <circle cx="25" cy="4.2" r="1.8" fill="#FAF9F5" stroke="#A62332" strokeWidth="1" />
            <circle cx="42.5" cy="15.2" r="1.8" fill="#FAF9F5" stroke="#1E437A" strokeWidth="1" />
            <circle cx="7.5" cy="15.2" r="1.8" fill="#FAF9F5" stroke="#1E437A" strokeWidth="1" />
            <circle cx="36.2" cy="39" r="1.8" fill="#FAF9F5" stroke="#A62332" strokeWidth="1" />
            <circle cx="13.8" cy="39" r="1.8" fill="#FAF9F5" stroke="#A62332" strokeWidth="1" />
            <circle cx="36.2" cy="7.5" r="1.5" fill="#DFBC67" />
            <circle cx="13.8" cy="7.5" r="1.5" fill="#DFBC67" />
          </svg>
        </div>
      );

    case 'thanksgiving_turkey':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="thanksgiving_turkey"
          className="idemo-seasonal-motif idemo-motif-container-fade relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 72 56"
            width="68"
            height="52"
            className="block overflow-visible"
            role="presentation"
          >
            {/* Fanned autumn tail feathers (warm oxblood, copper, amber, gold) */}
            <g className="idemo-turkey-tail">
              <ellipse cx="36" cy="21" rx="5" ry="15" transform="rotate(-62 36 33)" fill="#B85226" />
              <ellipse cx="36" cy="21" rx="5" ry="15.5" transform="rotate(-41 36 33)" fill="#D2912E" />
              <ellipse cx="36" cy="20" rx="5.2" ry="16" transform="rotate(-20 36 33)" fill="#800020" />
              <ellipse cx="36" cy="19.5" rx="5.4" ry="16.5" fill="#C46224" />
              <ellipse cx="36" cy="20" rx="5.2" ry="16" transform="rotate(20 36 33)" fill="#800020" />
              <ellipse cx="36" cy="21" rx="5" ry="15.5" transform="rotate(41 36 33)" fill="#D2912E" />
              <ellipse cx="36" cy="21" rx="5" ry="15" transform="rotate(62 36 33)" fill="#B85226" />
              {/* Subtle warm cream feather tips */}
              <circle cx="21" cy="21" r="1.4" fill="#F4DFB0" opacity="0.85" />
              <circle cx="27.5" cy="13.5" r="1.4" fill="#F4DFB0" opacity="0.85" />
              <circle cx="36" cy="10.5" r="1.5" fill="#F4DFB0" opacity="0.85" />
              <circle cx="44.5" cy="13.5" r="1.4" fill="#F4DFB0" opacity="0.85" />
              <circle cx="51" cy="21" r="1.4" fill="#F4DFB0" opacity="0.85" />
            </g>
            {/* Feet */}
            <path d="M31 44 L31 49.5 M31 49.5 L28 51 M31 49.5 L33.5 51" stroke="#C5882B" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M41 44 L41 49.5 M41 49.5 L38.5 51 M41 49.5 L44 51" stroke="#C5882B" strokeWidth="1.6" strokeLinecap="round" />
            {/* Rounded chestnut turkey body */}
            <ellipse cx="36" cy="36.5" rx="12.5" ry="10.5" fill="#6F4228" />
            {/* Wing silhouettes */}
            <path d="M24 34.5 C22.5 39 25 43.2 29.2 43.5 C27.2 40.2 26.8 37.2 27.6 34.5 Z" fill="#522E1A" />
            <path d="M48 34.5 C49.5 39 47 43.2 42.8 43.5 C44.8 40.2 45.2 37.2 44.4 34.5 Z" fill="#522E1A" />
            {/* Neck & head */}
            <ellipse cx="36" cy="27.2" rx="5.2" ry="6.4" fill="#7D4C30" />
            <circle cx="36" cy="22.8" r="5" fill="#7D4C30" />
            {/* Crisp eyes */}
            <circle cx="34.1" cy="22" r="1.05" fill="#1D1F19" />
            <circle cx="37.9" cy="22" r="1.05" fill="#1D1F19" />
            <circle cx="34.4" cy="21.6" r="0.35" fill="#FAF9F5" />
            <circle cx="38.2" cy="21.6" r="0.35" fill="#FAF9F5" />
            {/* Golden beak & crimson wattle */}
            <path d="M34.2 24.4 L37.8 24.4 L36 27.6 Z" fill="#E0A538" />
            <path d="M37.4 25.2 C39.4 26.2 39.2 29.4 37.5 29.8 C36.2 30 35.8 28.4 36.5 26.8 Z" fill="#A61D2B" />
          </svg>
        </div>
      );

    case 'santa_sleigh_reindeer':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="santa_sleigh_reindeer"
          className="idemo-seasonal-motif idemo-motif-glide-across absolute left-0 top-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 92 32" width="106" height="38" className="block overflow-visible" role="presentation">
            {/* Oxblood sleigh with golden runner & festive gift parcel */}
            <path
              d="M4 26 L34 26 C38.5 26 41.5 23.6 43 20"
              fill="none"
              stroke="#B58B3B"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path d="M11 26 L12.5 21.5 M29 26 L28 21.5" stroke="#B58B3B" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="13" y="10.2" width="6.5" height="6.2" rx="1" fill="#2F4D3C" />
            <line x1="16.25" y1="10.2" x2="16.25" y2="16.4" stroke="#E0BC64" strokeWidth="1.1" />
            <rect x="20.4" y="11.6" width="5.2" height="5" rx="0.9" fill="#C9A24B" />
            <path
              d="M7 15 C7 12.2 10 11.4 13 13 C17.2 15.4 25.5 16 33 14.5 L31.6 21.5 L9.4 21.5 Z"
              fill="#800020"
            />
            {/* Golden rein line */}
            <path d="M33 16 C42 16.6 50 16.2 60 15" fill="none" stroke="#B58B3B" strokeWidth="1.15" />
            {/* Graceful bounding reindeer silhouette with crisp antlers */}
            <g fill="#2D3025">
              <path d="M54 19.5 C57.8 16.2 66.5 15.6 72.2 16.6 L76.6 11.2 C78.1 10.6 80.2 11.2 81.0 12.4 C79.6 13.8 78.0 14.7 76.2 15.3 L74.2 20.0 L79.6 24.8 L77.1 26.0 L71.6 21.4 L63.2 21.4 L57.8 26.0 L55.6 24.8 L60.0 20.5 L54 19.5 Z" />
              <path
                d="M76.2 11.2 L74.6 6.4 M75.4 8.5 L77.8 6.6 M77.4 11.2 L80.2 7.0 M78.8 9.0 L81.4 8.4"
                stroke="#2D3025"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>
      );

    case 'twelve_grapes':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="twelve_grapes"
          className="idemo-seasonal-motif idemo-motif-sway-once relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 38 44" width="42" height="48" className="block overflow-visible" role="presentation">
            {/* Woody stem & Mediterranean vine leaf */}
            <path d="M19 3.2 L19 10.5" stroke="#5A422B" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M19 7.2 C23.2 4.2 27.6 5.2 28.8 8.4 C25.6 10.2 21.8 9.8 19 7.2 Z" fill="#4D6A46" />
            {/* Exact twelve Spanish Nochevieja green/white grapes (4 + 3 + 3 + 2 = 12) */}
            <g fill="#84A052" stroke="#5E7736" strokeWidth="0.65">
              <circle cx="11.2" cy="14.6" r="3.2" />
              <circle cx="16.4" cy="14.6" r="3.2" />
              <circle cx="21.6" cy="14.6" r="3.2" />
              <circle cx="26.8" cy="14.6" r="3.2" />
              <circle cx="13.8" cy="20.0" r="3.2" />
              <circle cx="19.0" cy="20.0" r="3.2" />
              <circle cx="24.2" cy="20.0" r="3.2" />
              <circle cx="14.2" cy="25.4" r="3.1" />
              <circle cx="19.0" cy="25.4" r="3.1" />
              <circle cx="23.8" cy="25.4" r="3.1" />
              <circle cx="16.5" cy="30.6" r="3.0" />
              <circle cx="21.5" cy="30.6" r="3.0" />
            </g>
            {/* Subtle fresh grape highlights */}
            <g fill="#EBF2D8" fillOpacity="0.65">
              <circle cx="10.2" cy="13.5" r="0.85" />
              <circle cx="15.4" cy="13.5" r="0.85" />
              <circle cx="20.6" cy="13.5" r="0.85" />
              <circle cx="25.8" cy="13.5" r="0.85" />
              <circle cx="18.0" cy="18.9" r="0.85" />
              <circle cx="18.0" cy="24.3" r="0.8" />
            </g>
          </svg>
        </div>
      );

    case 'decorated_egg':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="decorated_egg"
          className="idemo-seasonal-motif idemo-motif-egg-roll relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 34 42" width="38" height="46" className="block overflow-visible" role="presentation">
            <path
              d="M17 3.5 C25 3.5, 30 14.8, 30 23.8 C30 33, 24.2 38.2, 17 38.2 C9.8 38.2, 4 33, 4 23.8 C4 14.8, 9 3.5, 17 3.5 Z"
              fill="#F5EFE2"
              stroke="#800020"
              strokeWidth="1.65"
            />
            <path d="M5.6 19.8 L11.3 16.5 L17 19.8 L22.7 16.5 L28.4 19.8" fill="none" stroke="#800020" strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M5.2 26.8 L11.3 23.8 L17 26.8 L22.7 23.8 L28.8 26.8" fill="none" stroke="#B98E3A" strokeWidth="1.9" strokeLinejoin="round" />
            <circle cx="17" cy="11.6" r="1.8" fill="#B98E3A" />
            <circle cx="17" cy="31.8" r="1.8" fill="#800020" />
          </svg>
        </div>
      );

    case 'gold_star':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="gold_star"
          className="idemo-seasonal-motif idemo-motif-star-brighten relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 46 46" width="48" height="48" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoGoldStarHalo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#EFCE72" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#EFCE72" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="23" cy="23" r="20" fill="url(#idemoGoldStarHalo)" />
            {/* Authentic 8-pointed Star of Bethlehem (Estrella de Belén / Вифлеемская звезда) */}
            <path
              d="M23 11.2 L25.6 20.4 L34.8 11.2 L25.6 23 L34.8 34.8 L23 25.6 L11.2 34.8 L20.4 23 L11.2 11.2 L20.4 20.4 Z"
              fill="#C99E44"
              opacity="0.88"
            />
            <path
              d="M23 3.5 L26.2 18.2 L42.5 23 L26.2 27.8 L23 42.5 L19.8 27.8 L3.5 23 L19.8 18.2 Z"
              fill="#B98E3A"
            />
            <path
              d="M23 11 L24.8 20.4 L33.5 23 L24.8 25.6 L23 35 L21.2 25.6 L12.5 23 L21.2 20.4 Z"
              fill="#F6E3A4"
            />
          </svg>
        </div>
      );

    case 'evergreen_berries':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="evergreen_berries"
          className="idemo-seasonal-motif idemo-motif-glide-settle relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 70 34" width="80" height="40" className="block overflow-visible" role="presentation">
            {/* Classic German Tannenzweig fir sprig with oxblood berries */}
            <path d="M7 21 C24 19 42 16.8 61 14" fill="none" stroke="#36523C" strokeWidth="2.1" strokeLinecap="round" />
            <g stroke="#36523C" strokeWidth="1.75" strokeLinecap="round">
              <path d="M17 19.6 L12 12.6 M17 19.6 L13.5 26.2" />
              <path d="M26 18.4 L21 10.6 M26 18.4 L23 25.8" />
              <path d="M36 17.2 L31.6 9.4 M36 17.2 L33.8 24.8" />
              <path d="M46 15.8 L42.2 8.4 M46 15.8 L44.4 23.2" />
              <path d="M55 14.6 L52.2 8.6 M55 14.6 L54.4 20.8" />
            </g>
            {/* Three festive oxblood berries with subtle gleam */}
            <circle cx="26.5" cy="21.8" r="3.6" fill="#800020" />
            <circle cx="33.5" cy="23.4" r="3.3" fill="#800020" />
            <circle cx="30.6" cy="18.2" r="2.8" fill="#9A142D" />
            <circle cx="25.4" cy="20.7" r="0.9" fill="#FAF9F5" fillOpacity="0.7" />
            <circle cx="32.6" cy="22.4" r="0.8" fill="#FAF9F5" fillOpacity="0.65" />
          </svg>
        </div>
      );

    case 'snowflake':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="snowflake"
          className="idemo-seasonal-motif idemo-motif-snowflake-drift relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 42 42"
            width="46"
            height="46"
            className="block overflow-visible text-[#456178]"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            fill="none"
            role="presentation"
          >
            {/* Exact 6-fold hexagonal crystal symmetry */}
            <line x1="21" y1="4" x2="21" y2="38" />
            <line x1="6.3" y1="12.5" x2="35.7" y2="29.5" />
            <line x1="35.7" y1="12.5" x2="6.3" y2="29.5" />
            <path d="M17.5 8.5 L21 12 L24.5 8.5 M17.5 33.5 L21 30 L24.5 33.5" />
            <path d="M9.0 17.5 L12.8 16.4 L11.8 12.6 M33.0 24.5 L29.2 25.6 L30.2 29.4" />
            <path d="M30.2 12.6 L29.2 16.4 L33.0 17.5 M11.8 29.4 L12.8 25.6 L9.0 24.5" />
            <polygon points="21,16.5 24.9,18.75 24.9,23.25 21,25.5 17.1,23.25 17.1,18.75" strokeWidth="1.2" opacity="0.7" />
          </svg>
        </div>
      );

    case 'red_lantern':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="red_lantern"
          className="idemo-seasonal-motif idemo-motif-sway-once relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 38 48" width="42" height="52" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoLanternGlow" cx="50%" cy="48%" r="55%">
                <stop offset="0%" stopColor="#D63333" />
                <stop offset="65%" stopColor="#A81822" />
                <stop offset="100%" stopColor="#851119" />
              </radialGradient>
            </defs>
            <line x1="19" y1="2" x2="19" y2="8.5" stroke="#B98E3A" strokeWidth="1.7" />
            <rect x="13.2" y="8.2" width="11.6" height="3.2" rx="1" fill="#C49A42" />
            <ellipse cx="19" cy="21.2" rx="12.2" ry="10.2" fill="url(#idemoLanternGlow)" />
            <ellipse cx="19" cy="21.2" rx="5.5" ry="10" fill="none" stroke="#E2B555" strokeWidth="1.15" strokeOpacity="0.88" />
            <line x1="19" y1="11.2" x2="19" y2="31.2" stroke="#E2B555" strokeWidth="0.95" strokeOpacity="0.6" />
            <rect x="13.8" y="31" width="10.4" height="3" rx="1" fill="#C49A42" />
            {/* Traditional crimson silk tassel */}
            <line x1="19" y1="34" x2="19" y2="44.5" stroke="#A81822" strokeWidth="2.1" strokeLinecap="round" />
            <line x1="16.8" y1="36.5" x2="16.2" y2="43" stroke="#A81822" strokeWidth="1.1" strokeLinecap="round" />
            <line x1="21.2" y1="36.5" x2="21.8" y2="43" stroke="#A81822" strokeWidth="1.1" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'two_lanterns':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="two_lanterns"
          className="idemo-seasonal-motif idemo-motif-container-fade relative flex items-center justify-center gap-3 pointer-events-none"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 34 44"
            width="34"
            height="46"
            className="idemo-lantern-pair-left block overflow-visible -mt-1"
            role="presentation"
          >
            <line x1="17" y1="1.5" x2="17" y2="7.5" stroke="#B98E3A" strokeWidth="1.6" />
            <rect x="12" y="7.5" width="10" height="2.8" rx="0.8" fill="#C49A42" />
            <ellipse cx="17" cy="19.2" rx="10.4" ry="8.8" fill="#A81822" />
            <ellipse cx="17" cy="19.2" rx="4.6" ry="8.6" fill="none" stroke="#E2B555" strokeWidth="1.05" strokeOpacity="0.88" />
            <rect x="12.5" y="27.8" width="9" height="2.6" rx="0.8" fill="#C49A42" />
            <line x1="17" y1="30.4" x2="17" y2="40" stroke="#A81822" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
          <svg
            viewBox="0 0 34 44"
            width="34"
            height="46"
            className="idemo-lantern-pair-right block overflow-visible mt-1.5"
            role="presentation"
          >
            <line x1="17" y1="1.5" x2="17" y2="7.5" stroke="#B98E3A" strokeWidth="1.6" />
            <rect x="12" y="7.5" width="10" height="2.8" rx="0.8" fill="#C49A42" />
            <ellipse cx="17" cy="19.2" rx="10.4" ry="8.8" fill="#A81822" />
            <ellipse cx="17" cy="19.2" rx="4.6" ry="8.6" fill="none" stroke="#E2B555" strokeWidth="1.05" strokeOpacity="0.88" />
            <rect x="12.5" y="27.8" width="9" height="2.6" rx="0.8" fill="#C49A42" />
            <line x1="17" y1="30.4" x2="17" y2="40" stroke="#A81822" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'mid_autumn_moon':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="mid_autumn_moon"
          className="idemo-seasonal-motif idemo-motif-container-fade relative flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 68 42" width="76" height="48" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoMoonWarm" cx="44%" cy="38%" r="58%">
                <stop offset="0%" stopColor="#FAF0C4" />
                <stop offset="55%" stopColor="#E9C36B" />
                <stop offset="100%" stopColor="#CC993C" />
              </radialGradient>
              <radialGradient id="idemoMoonHalo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F0CE76" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#F0CE76" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* Soft golden reunion moon halo */}
            <circle cx="34" cy="20" r="19" fill="url(#idemoMoonHalo)" className="idemo-moon-rise" />
            {/* Full golden Mid-Autumn moon (团圆) */}
            <circle cx="34" cy="20" r="12.5" fill="url(#idemoMoonWarm)" className="idemo-moon-rise" />
            {/* Refined editorial auspicious cloud scroll (祥云) */}
            <path
              d="M11 30.5 C16.5 30.5 18 25.8 24.5 25.8 C28.2 25.8 30.2 27.8 33.8 27.8 C37.5 27.8 39.8 25.2 44.5 25.8 C48.8 26.3 51 30.5 57 30.5"
              fill="none"
              stroke="#6C6A60"
              strokeWidth="1.9"
              strokeLinecap="round"
              className="idemo-moon-cloud"
            />
            <path
              d="M21 34 C25 34 26.5 31.8 31 31.8 C34.5 31.8 36 33.6 40.5 33.6 C44 33.6 45.8 31.8 49.5 32.2"
              fill="none"
              stroke="#8C8A7D"
              strokeWidth="1.25"
              strokeLinecap="round"
              className="idemo-moon-cloud"
            />
          </svg>
        </div>
      );
  }
};

export default SeasonalMotifArtwork;
