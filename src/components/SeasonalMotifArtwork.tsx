import React from 'react';
import type { SeasonalMotifId } from '../lib/seasonalHolidayCalendar';

export interface SeasonalMotifArtworkProps {
  motif: SeasonalMotifId;
}

/**
 * Small, locally bundled SVG illustrations for the Home header center gap.
 * Every motif executes strictly inside 0.0–1.2s and reaches opacity 0 before 1.2s.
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
          {/* Also keep legacy testid for Halloween compatibility */}
          <div data-testid="home-halloween-bat">
            <svg
              viewBox="0 0 40 20"
              width="25"
              height="13"
              className="block overflow-visible text-[#23251E]"
              fill="currentColor"
              role="presentation"
            >
              <g className="idemo-bat-wing-left">
                <path d="M18.6 9.5 C15.2 4.6, 8.8 3.2, 1.8 6.4 C4.6 8.3, 6.2 10.6, 6.4 13.4 C8.8 11.4, 11.4 11.4, 13.3 13.8 C15.2 11.8, 16.9 11.5, 18.6 12.1 Z" />
              </g>
              <g className="idemo-bat-wing-right">
                <path d="M21.4 9.5 C24.8 4.6, 31.2 3.2, 38.2 6.4 C35.4 8.3, 33.8 10.6, 33.6 13.4 C31.2 11.4, 28.6 11.4, 26.7 13.8 C24.8 11.8, 23.1 11.5, 21.4 12.1 Z" />
              </g>
              <path d="M18.3 8.2 L17.6 5.2 L19.4 7.0 L20.6 7.0 L22.4 5.2 L21.7 8.2 C22.2 9.4, 22.1 12.0, 20.0 14.3 C17.9 12.0, 17.8 9.4, 18.3 8.2 Z" />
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
          <svg viewBox="0 0 46 22" width="32" height="16" className="block overflow-visible" role="presentation">
            {/* Curved brushed-gold sleigh runner */}
            <path
              d="M4 18.5 L34 18.5 C38 18.5 41 16.5 42.5 13.5"
              fill="none"
              stroke="#B58B3B"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path d="M11 18.5 L12.5 14.5 M29 18.5 L28 14.5" stroke="#B58B3B" strokeWidth="1.4" />
            {/* Oxblood sleigh body */}
            <path
              d="M7 9.5 C7 7 9.5 6 12 7.5 C15 9.5 22 10.5 29 9.5 C32 9 34 7.5 35.5 6.5 L34 14.5 L9.5 14.5 Z"
              fill="#800020"
            />
            {/* Gift sack accent */}
            <circle cx="15.5" cy="7.5" r="3.2" fill="#23251E" />
            <circle cx="21.5" cy="8.2" r="2.3" fill="#B58B3B" />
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
          <svg viewBox="0 0 48 26" width="36" height="20" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoBadnjakGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E6B85C" stopOpacity="0.62" />
                <stop offset="65%" stopColor="#D99B38" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#D99B38" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse
              cx="24"
              cy="13"
              rx="18"
              ry="10"
              fill="url(#idemoBadnjakGlow)"
              className="idemo-badnjak-glow"
            />
            {/* Woody oak twig */}
            <path
              d="M7 18.5 C15 16.5 24 14 38 9.5"
              fill="none"
              stroke="#5A422B"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Lobed oak leaves in warm autumn bronze & olive */}
            <path
              d="M15 15.5 C13 11 16 7 20 8 C22 8.5 22 11 20 13.5 C18.5 15 16.5 15.5 15 15.5 Z"
              fill="#8C5B2B"
            />
            <path
              d="M23 13 C23 8.2 27 5 31 6.8 C33 7.8 32 10.6 29.5 12.2 C27.2 13.5 24.8 13.6 23 13 Z"
              fill="#A67437"
            />
            <path
              d="M24 14.4 C27.5 14 31.5 15.2 33 17.8 C31.5 19.6 27.5 19.4 24.8 17.4 C23.8 16.6 23.5 15.4 24 14.4 Z"
              fill="#6E5230"
            />
            {/* Small oak acorn */}
            <ellipse cx="19.5" cy="18.2" rx="2.7" ry="2.1" transform="rotate(-14 19.5 18.2)" fill="#7A4924" />
            <path d="M17.2 17 C18.3 15.6 20.5 15.4 21.5 16.5" fill="none" stroke="#4D341F" strokeWidth="1.4" strokeLinecap="round" />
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
          <svg viewBox="0 0 54 20" width="42" height="16" className="block overflow-visible" role="presentation">
            {/* Gently waving Serbian tricolour ribbon (red, blue, white) */}
            <path
              d="M4 6.5 C14 3.5, 24 9.5, 34 6.5 C40 4.8, 45 5.6, 50 7 L48.5 10.2 C44 8.8, 39.5 8.2, 34 9.7 C24 12.7, 14 6.7, 4 9.7 Z"
              fill="#B92E34"
            />
            <path
              d="M4 9.7 C14 6.7, 24 12.7, 34 9.7 C39.5 8.2, 44 8.8, 48.5 10.2 L47 13.4 C43 12.1, 39 11.4, 34 12.9 C24 15.9, 14 9.9, 4 12.9 Z"
              fill="#1E447A"
            />
            <path
              d="M4 12.9 C14 9.9, 24 15.9, 34 12.9 C39 11.4, 43 12.1, 47 13.4 L45.5 16.3 C42 15.1, 38.5 14.5, 34 15.8 C24 18.8, 14 12.8, 4 15.8 Z"
              fill="#FAF9F5"
              stroke="#C9C4B8"
              strokeWidth="0.65"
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
          <svg viewBox="0 0 24 28" width="18" height="21" className="block overflow-visible" role="presentation">
            <path
              d="M12 2.5 C17.5 2.5, 21 10.2, 21 16.2 C21 22.2, 17 25.5, 12 25.5 C7 25.5, 3 22.2, 3 16.2 C3 10.2, 6.5 2.5, 12 2.5 Z"
              fill="#8B1A26"
            />
            {/* Soft ceramic glaze highlight */}
            <path
              d="M8.5 7.5 C7.1 10.2, 6.8 13.4, 7.6 16"
              fill="none"
              stroke="#FAF9F5"
              strokeOpacity="0.48"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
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
          <svg viewBox="0 0 32 28" width="24" height="21" className="block overflow-visible" role="presentation">
            {/* Subtle commemorative ribbon behind blossom */}
            <path d="M12 19 L9.5 26.5 L14 24.5 Z" fill="#3B5B42" />
            <path d="M20 19 L22.5 26.5 L18 24.5 Z" fill="#23251E" />
            {/* Five-petaled Natalijina ramonda blossom */}
            <g transform="translate(16 12.5)">
              <ellipse cx="0" cy="-6" rx="3.4" ry="5.2" fill="#6E4E92" />
              <ellipse cx="5.7" cy="-1.9" rx="3.4" ry="5.2" transform="rotate(72 5.7 -1.9)" fill="#7A5AA0" />
              <ellipse cx="3.5" cy="4.9" rx="3.4" ry="5.2" transform="rotate(144 3.5 4.9)" fill="#6E4E92" />
              <ellipse cx="-3.5" cy="4.9" rx="3.4" ry="5.2" transform="rotate(216 -3.5 4.9)" fill="#7A5AA0" />
              <ellipse cx="-5.7" cy="-1.9" rx="3.4" ry="5.2" transform="rotate(288 -5.7 -1.9)" fill="#6E4E92" />
              <circle cx="0" cy="0" r="2.4" fill="#D9A844" />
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
          <svg viewBox="0 0 30 30" width="22" height="22" className="block overflow-visible" role="presentation">
            <path
              d="M15 2 L17.3 12.2 L27.5 15 L17.3 17.8 L15 28 L12.7 17.8 L2.5 15 L12.7 12.2 Z"
              fill="#B98E3A"
            />
            <path
              d="M15 6.8 L16.1 13.4 L22.2 15 L16.1 16.6 L15 23.2 L13.9 16.6 L7.8 15 L13.9 13.4 Z"
              fill="#E5C573"
            />
            <circle cx="6.2" cy="6.8" r="1.2" fill="#C9A24B" />
            <circle cx="24" cy="22.8" r="1.1" fill="#C9A24B" />
          </svg>
        </div>
      );

    case 'hopping_hare':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="hopping_hare"
          className="idemo-seasonal-motif idemo-motif-hare-hop absolute left-0 top-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 34 24" width="24" height="17" className="block overflow-visible text-[#2F3128]" fill="currentColor" role="presentation">
            {/* Compact hare silhouette mid-hop */}
            <path d="M5 17 C5 13 9 10.5 15 11.2 C18.5 11.6 21 10.2 22.8 8.4 C22.5 5.2 23.6 2.3 25 2 C25.9 1.8 26.2 4.6 25.5 7.4 C27.2 4.6 29 2.7 30 3.2 C30.8 3.6 29.3 6.8 27.3 8.8 C29.5 9.2 31 10.5 30.8 12.2 C30.6 13.7 28.4 14.3 26.2 13.9 C24.8 15.6 22.8 16.7 20.6 17 L23.5 21 L21 21.5 L18 17.8 C15.2 18.2 12.2 18.1 9.5 17.5 L6.8 21.2 L4.5 20.6 L6.8 17.2 C5.6 17.5 4.2 17.1 3.6 16 C3 15 3.8 13.7 5 14.2 Z" />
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
          <svg viewBox="0 0 36 32" width="26" height="23" className="block overflow-visible" role="presentation">
            <g strokeLinecap="round" strokeWidth="1.5">
              {/* Red rays */}
              <line x1="18" y1="16" x2="18" y2="4" stroke="#A62332" />
              <line x1="18" y1="16" x2="29" y2="11" stroke="#A62332" />
              <line x1="18" y1="16" x2="25" y2="26" stroke="#A62332" />
              <line x1="18" y1="16" x2="11" y2="26" stroke="#A62332" />
              <line x1="18" y1="16" x2="7" y2="11" stroke="#A62332" />
              {/* Blue rays */}
              <line x1="18" y1="16" x2="25" y2="6" stroke="#22457A" />
              <line x1="18" y1="16" x2="30" y2="19" stroke="#22457A" />
              <line x1="18" y1="16" x2="18" y2="28" stroke="#22457A" />
              <line x1="18" y1="16" x2="6" y2="19" stroke="#22457A" />
              <line x1="18" y1="16" x2="11" y2="6" stroke="#22457A" />
            </g>
            {/* White/ivory center & crisp star tips */}
            <circle cx="18" cy="16" r="2.6" fill="#FAF9F5" stroke="#B58B3B" strokeWidth="0.9" />
            <circle cx="18" cy="3.2" r="1.1" fill="#FAF9F5" stroke="#A62332" strokeWidth="0.6" />
            <circle cx="29.6" cy="10.8" r="1.1" fill="#FAF9F5" stroke="#22457A" strokeWidth="0.6" />
            <circle cx="6.4" cy="10.8" r="1.1" fill="#FAF9F5" stroke="#22457A" strokeWidth="0.6" />
            <circle cx="25.4" cy="26.4" r="1.1" fill="#FAF9F5" stroke="#A62332" strokeWidth="0.6" />
            <circle cx="10.6" cy="26.4" r="1.1" fill="#FAF9F5" stroke="#A62332" strokeWidth="0.6" />
          </svg>
        </div>
      );

    case 'pilgrim_hat_leaf':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="pilgrim_hat_leaf"
          className="idemo-seasonal-motif idemo-motif-container-fade relative w-full h-full flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          {/* Small Pilgrim-style hat that tips once */}
          <svg
            viewBox="0 0 32 24"
            width="24"
            height="18"
            className="idemo-pilgrim-hat block overflow-visible"
            role="presentation"
          >
            {/* Hat crown */}
            <path d="M9 5.5 L23 5.5 L21.5 16.5 L10.5 16.5 Z" fill="#23251E" />
            {/* Hat band & gold buckle */}
            <rect x="10.2" y="13.2" width="11.6" height="2.6" fill="#800020" />
            <rect x="14.2" y="12.7" width="3.6" height="3.6" rx="0.5" fill="none" stroke="#C89F46" strokeWidth="1.2" />
            {/* Curved brim */}
            <path d="M4 17.2 C10 15.8 22 15.8 28 17.2 C23 19.2 9 19.2 4 17.2 Z" fill="#23251E" />
          </svg>
          {/* Copper autumn leaf drifting past */}
          <svg
            viewBox="0 0 18 18"
            width="13"
            height="13"
            className="idemo-autumn-leaf absolute left-1/2 top-1/2 overflow-visible"
            role="presentation"
          >
            <path
              d="M9 2 C11.5 4.8 14.5 6.8 14 10.2 C13.6 12.6 11.4 13.8 9 14.2 C6.6 13.8 4.4 12.6 4 10.2 C3.5 6.8 6.5 4.8 9 2 Z"
              fill="#B6552A"
            />
            <path d="M9 5.5 L9 16.2" stroke="#6E3218" strokeWidth="1" strokeLinecap="round" />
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
          <svg viewBox="0 0 64 22" width="46" height="16" className="block overflow-visible" role="presentation">
            {/* Oxblood sleigh */}
            <path d="M3 18.2 L24 18.2 C27 18.2 29 16.5 30 14" fill="none" stroke="#B58B3B" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M5 10.5 C5 8.5 7 8 9 9.2 C12 10.8 18 11.2 23 10.2 L22 15 L6.5 15 Z" fill="#800020" />
            <circle cx="12" cy="8.8" r="2.4" fill="#23251E" />
            {/* Rein line */}
            <path d="M23 11.2 L42 10.8" stroke="#B58B3B" strokeWidth="0.9" />
            {/* One gliding reindeer silhouette */}
            <g fill="#2F3128">
              <path d="M38 13.5 C40.5 11.2 46.5 10.8 50.5 11.5 L53.5 7.8 C54.5 7.4 56 7.8 56.5 8.6 C55.6 9.6 54.4 10.2 53.2 10.6 L51.8 13.8 L55.5 17.2 L53.8 18 L50 14.8 L44.2 14.8 L40.5 18 L39 17.2 L42 14.2 L38 13.5 Z" />
              {/* Antlers */}
              <path d="M53.2 7.8 L52.2 4.6 M52.6 6 L54.2 4.8 M54 7.8 L55.8 5" stroke="#2F3128" strokeWidth="1.05" strokeLinecap="round" />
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
          <svg viewBox="0 0 26 30" width="19" height="22" className="block overflow-visible" role="presentation">
            {/* Stem & small olive leaf */}
            <path d="M13 2.5 L13 7.5" stroke="#5A422B" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M13 5.2 C15.8 3.2 18.8 3.8 19.6 6 C17.4 7.2 14.8 7 13 5.2 Z" fill="#4D6A46" />
            {/* Twelve tidy grapes (4 + 3 + 3 + 2 = 12) */}
            <g fill="#6B2139">
              <circle cx="7.8" cy="10.2" r="2.2" />
              <circle cx="11.3" cy="10.2" r="2.2" />
              <circle cx="14.7" cy="10.2" r="2.2" />
              <circle cx="18.2" cy="10.2" r="2.2" />
              <circle cx="9.5" cy="13.8" r="2.2" />
              <circle cx="13" cy="13.8" r="2.2" />
              <circle cx="16.5" cy="13.8" r="2.2" />
              <circle cx="9.8" cy="17.4" r="2.1" />
              <circle cx="13" cy="17.4" r="2.1" />
              <circle cx="16.2" cy="17.4" r="2.1" />
              <circle cx="11.4" cy="21" r="2" />
              <circle cx="14.6" cy="21" r="2" />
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
          <svg viewBox="0 0 24 28" width="18" height="21" className="block overflow-visible" role="presentation">
            <path
              d="M12 2.5 C17.5 2.5, 21 10.2, 21 16.2 C21 22.2, 17 25.5, 12 25.5 C7 25.5, 3 22.2, 3 16.2 C3 10.2, 6.5 2.5, 12 2.5 Z"
              fill="#F3EDE0"
              stroke="#800020"
              strokeWidth="1.2"
            />
            <path d="M4.2 13.5 L8 11.2 L12 13.5 L16 11.2 L19.8 13.5" fill="none" stroke="#800020" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M3.8 18.2 L8 16.2 L12 18.2 L16 16.2 L20.2 18.2" fill="none" stroke="#B98E3A" strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="12" cy="8.2" r="1.2" fill="#B98E3A" />
            <circle cx="12" cy="21.4" r="1.2" fill="#800020" />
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
          <svg viewBox="0 0 32 32" width="24" height="24" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoGoldStarHalo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E9C86E" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#E9C86E" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="16" cy="16" r="13" fill="url(#idemoGoldStarHalo)" />
            <path
              d="M16 3 L18.3 12.2 L27 16 L18.3 19.8 L16 29 L13.7 19.8 L5 16 L13.7 12.2 Z"
              fill="#B98E3A"
            />
            <path
              d="M16 8.5 L17.3 14.3 L22.5 16 L17.3 17.7 L16 23.5 L14.7 17.7 L9.5 16 L14.7 14.3 Z"
              fill="#F2DC96"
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
          <svg viewBox="0 0 46 22" width="35" height="17" className="block overflow-visible" role="presentation">
            {/* Pine sprig stem & crisp needles */}
            <path d="M5 13.5 C16 12.2 28 10.8 40 9" fill="none" stroke="#3B5440" strokeWidth="1.5" strokeLinecap="round" />
            <g stroke="#3B5440" strokeWidth="1.25" strokeLinecap="round">
              <path d="M12 12.6 L8.5 8.2 M12 12.6 L9.5 16.8" />
              <path d="M18 11.8 L14.8 6.8 M18 11.8 L16.2 16.6" />
              <path d="M25 11 L22.2 6 M25 11 L23.5 16" />
              <path d="M32 10.1 L29.5 5.4 M32 10.1 L31 14.8" />
              <path d="M38 9.2 L36.2 5.4 M38 9.2 L37.8 13.2" />
            </g>
            {/* Two oxblood berries */}
            <circle cx="17.5" cy="14.2" r="2.5" fill="#800020" />
            <circle cx="22.4" cy="15.2" r="2.3" fill="#800020" />
            <circle cx="16.8" cy="13.5" r="0.6" fill="#FAF9F5" fillOpacity="0.65" />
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
          <svg viewBox="0 0 28 28" width="21" height="21" className="block overflow-visible text-[#4A6478]" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" fill="none" role="presentation">
            <line x1="14" y1="3" x2="14" y2="25" />
            <line x1="4.5" y1="8.5" x2="23.5" y2="19.5" />
            <line x1="23.5" y1="8.5" x2="4.5" y2="19.5" />
            <path d="M11.8 5.8 L14 8 L16.2 5.8 M11.8 22.2 L14 20 L16.2 22.2" />
            <path d="M6.2 11.6 L8.6 10.9 L8 8.5 M21.8 16.4 L19.4 17.1 L20 19.5" />
            <path d="M20 8.5 L19.4 10.9 L21.8 11.6 M8 19.5 L8.6 17.1 L6.2 16.4" />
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
          <svg viewBox="0 0 24 30" width="18" height="23" className="block overflow-visible" role="presentation">
            <line x1="12" y1="1.5" x2="12" y2="5.5" stroke="#B98E3A" strokeWidth="1.2" />
            <rect x="8.5" y="5.5" width="7" height="2" rx="0.6" fill="#B98E3A" />
            <ellipse cx="12" cy="13.5" rx="7.5" ry="6.4" fill="#9E1B24" />
            <ellipse cx="12" cy="13.5" rx="3.4" ry="6.3" fill="none" stroke="#D9A844" strokeWidth="0.8" strokeOpacity="0.8" />
            <rect x="8.8" y="19.6" width="6.4" height="1.9" rx="0.6" fill="#B98E3A" />
            <line x1="12" y1="21.5" x2="12" y2="27.5" stroke="#9E1B24" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'two_lanterns':
      return (
        <div
          data-testid="home-seasonal-motif"
          data-motif="two_lanterns"
          className="idemo-seasonal-motif idemo-motif-container-fade relative flex items-center justify-center gap-1.5 pointer-events-none"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 22 28"
            width="15"
            height="20"
            className="idemo-lantern-pair-left block overflow-visible -mt-0.5"
            role="presentation"
          >
            <line x1="11" y1="1" x2="11" y2="5" stroke="#B98E3A" strokeWidth="1.1" />
            <rect x="8" y="5" width="6" height="1.8" rx="0.5" fill="#B98E3A" />
            <ellipse cx="11" cy="12.2" rx="6.5" ry="5.6" fill="#9E1B24" />
            <ellipse cx="11" cy="12.2" rx="2.8" ry="5.5" fill="none" stroke="#D9A844" strokeWidth="0.75" strokeOpacity="0.8" />
            <rect x="8.2" y="17.6" width="5.6" height="1.7" rx="0.5" fill="#B98E3A" />
            <line x1="11" y1="19.3" x2="11" y2="24.5" stroke="#9E1B24" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
          <svg
            viewBox="0 0 22 28"
            width="15"
            height="20"
            className="idemo-lantern-pair-right block overflow-visible mt-1"
            role="presentation"
          >
            <line x1="11" y1="1" x2="11" y2="5" stroke="#B98E3A" strokeWidth="1.1" />
            <rect x="8" y="5" width="6" height="1.8" rx="0.5" fill="#B98E3A" />
            <ellipse cx="11" cy="12.2" rx="6.5" ry="5.6" fill="#9E1B24" />
            <ellipse cx="11" cy="12.2" rx="2.8" ry="5.5" fill="none" stroke="#D9A844" strokeWidth="0.75" strokeOpacity="0.8" />
            <rect x="8.2" y="17.6" width="5.6" height="1.7" rx="0.5" fill="#B98E3A" />
            <line x1="11" y1="19.3" x2="11" y2="24.5" stroke="#9E1B24" strokeWidth="1.3" strokeLinecap="round" />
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
          <svg viewBox="0 0 42 26" width="32" height="20" className="block overflow-visible" role="presentation">
            <defs>
              <radialGradient id="idemoMoonWarm" cx="45%" cy="40%" r="55%">
                <stop offset="0%" stopColor="#F5DD97" />
                <stop offset="100%" stopColor="#D3A246" />
              </radialGradient>
            </defs>
            {/* Full moon rising behind cloud */}
            <circle cx="21" cy="13" r="7.5" fill="url(#idemoMoonWarm)" className="idemo-moon-rise" />
            {/* Fine drifting editorial cloud line in front */}
            <path
              d="M8 18.5 C12 18.5 13 15.8 17 15.8 C19.4 15.8 20.5 17 22.6 17 C24.8 17 26.2 15.5 29 15.8 C31.5 16.1 32.8 18.5 35.5 18.5"
              fill="none"
              stroke="#6C6A60"
              strokeWidth="1.35"
              strokeLinecap="round"
              className="idemo-moon-cloud"
            />
          </svg>
        </div>
      );
  }
};

export default SeasonalMotifArtwork;
