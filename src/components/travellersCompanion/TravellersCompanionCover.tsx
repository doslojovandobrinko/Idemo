/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — The Traveller's Companion Cover & Compact Home Shelf Invitation
 *
 * Faithfully reproduces Creator-approved Image 1:
 * - Contemporary red linen-covered hardcover with woven fabric texture
 * - Subtle 3D perspective, realistic rounded spine + bookbinding hinge groove
 * - Visible ivory page block on the right fore-edge + subtle back-board lip
 * - Soft natural shadow on warm IDEMO ivory (#FAF9F5)
 * - Official white IDEMO wordmark using exact IdemoLogo geometry (triangular D)
 * - Large white Playfair Display title & elegant italic subtitle
 * - Below the book: tracked "1-MINUTE GUIDE" label + oxblood "Open guide →" CTA
 *
 * Zero antique leather, zero compass/mountain engravings, zero brass plaques.
 */

import React from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import IdemoLogo from '../IdemoLogo';
import { getCompanionInvitationCopy } from './companionContent';
import { getCompanionOneMinuteLabel } from './companionContextMap';
import './travellersCompanion.css';

export interface TravellersCompanionBookArtProps {
  title: string;
  subtitle?: string;
  language?: string | null;
  ctaLabel?: string;
  onOpenGuide?: () => void;
  /** When true, hides the manual below-book CTA during automatic contextual opening. */
  hideManualCta?: boolean;
  size: 'mini' | 'full-cover' | 'cover-flap';
}

export const TravellersCompanionBookArt: React.FC<TravellersCompanionBookArtProps> = ({
  title,
  subtitle,
  language,
  ctaLabel,
  onOpenGuide,
  hideManualCta = false,
  size,
}) => {
  if (size === 'mini') {
    return (
      <div
        className="tc-cover-perspective-stage relative w-[48px] h-[64px] shrink-0 select-none flex items-center justify-center"
        aria-hidden="true"
      >
        <div
          className="relative w-[44px] h-[60px]"
          style={{
            transform: 'rotateY(-9deg)',
            filter: 'drop-shadow(-2px 5px 7px rgba(36, 22, 20, 0.24))',
          }}
        >
          {/* Back cover lip */}
          <span className="absolute top-[2px] bottom-[1px] right-0 w-[3px] rounded-r-[2px] bg-[#6B0518]" />
          {/* Ivory page edge */}
          <span className="absolute top-[3px] bottom-[2.5px] right-[1.5px] w-[4px] rounded-r-[1px] bg-[#F3EEE2] border-r border-[#C8BFA9]/50" />
          {/* Front red linen cover */}
          <div className="tc-red-linen-front !mr-[4.5px] w-[calc(100%-4.5px)] h-full rounded-r-[3.5px] rounded-l-[2px] flex overflow-hidden">
            <span className="tc-red-linen-spine w-[5px] h-full shrink-0" />
            <span className="tc-red-linen-hinge w-[2.5px] h-full shrink-0" />
            <div className="flex-1 px-[3.5px] py-[5px] flex flex-col justify-between items-start">
              <IdemoLogo
                monochromeColor="#FAF9F5"
                showBg={false}
                tight
                className="h-[5.5px] w-auto opacity-95"
              />
              <div className="space-y-[2px] w-full">
                <span className="block h-[2px] w-[72%] rounded-full bg-[#FAF9F5]/90" />
                <span className="block h-[2px] w-[88%] rounded-full bg-[#FAF9F5]/90" />
                <span className="block h-[2px] w-[62%] rounded-full bg-[#FAF9F5]/75" />
              </div>
              <span className="block h-[1px] w-[54%] rounded-full bg-[#FAF9F5]/45" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (size === 'cover-flap') {
    return (
      <div className="tc-red-linen-front !mr-0 w-full h-full rounded-r-[10px] rounded-l-[3px] flex overflow-hidden select-none">
        <div className="tc-red-linen-spine w-[14px] sm:w-[18px] h-full shrink-0" />
        <div className="tc-red-linen-hinge w-[8px] sm:w-[10px] h-full shrink-0" />
        <div className="flex-1 flex flex-col justify-between px-6 py-8 sm:px-8 sm:py-10 text-left">
          <div className="pt-1">
            <IdemoLogo
              monochromeColor="#FAF9F5"
              showBg={false}
              tight
              className="h-[22px] sm:h-[26px] w-auto"
            />
          </div>
          <div className="my-auto py-4 space-y-3">
            <h2 className="font-serif text-[34px] sm:text-[42px] font-bold text-[#FAF9F5] leading-[1.03] tracking-[-0.02em] text-balance">
              {title}
            </h2>
            {subtitle && (
              <p className="font-serif italic text-[16px] sm:text-[18.5px] text-[#FAF9F5]/90 leading-snug">
                {subtitle}
              </p>
            )}
          </div>
          <div className="h-3" aria-hidden="true" />
        </div>
      </div>
    );
  }

  const oneMinuteLabel = getCompanionOneMinuteLabel(language);

  return (
    <div
      data-testid="companion-full-cover"
      className="w-full h-full flex flex-col items-center justify-between px-3 sm:px-5 pt-2 pb-2 select-none"
    >
      {/* Centered 3D Contemporary Red Linen Hardcover */}
      <div className="tc-cover-perspective-stage flex-1 min-h-0 w-full flex items-center justify-center py-1 sm:py-2">
        <div
          data-testid="companion-red-linen-book"
          className="tc-red-linen-book-shell relative h-full max-h-[430px] sm:max-h-[490px] aspect-[3/4.08] max-w-[295px] sm:max-w-[348px] flex"
        >
          {/* Back red linen cover lip */}
          <div className="tc-red-back-board" aria-hidden="true" />

          {/* Recessed ivory page stack edge */}
          <div className="tc-ivory-page-block" aria-hidden="true" />

          {/* Front contemporary red linen hardcover */}
          <div className="tc-red-linen-front flex-1 h-full rounded-r-[7px] rounded-l-[3px] flex overflow-hidden">
            {/* Rounded cloth spine */}
            <div className="tc-red-linen-spine w-[13px] sm:w-[16px] h-full shrink-0" aria-hidden="true" />
            {/* Pressed bookbinding hinge groove */}
            <div className="tc-red-linen-hinge w-[7px] sm:w-[9px] h-full shrink-0" aria-hidden="true" />

            {/* Clean Contemporary Editorial Cover Composition */}
            <div className="flex-1 min-w-0 flex flex-col justify-between pl-4 pr-5 py-6 sm:pl-6 sm:pr-7 sm:py-9 text-left">
              {/* Top-left Official White IDEMO Logo (with exact triangular D) */}
              <div className="pt-1">
                <IdemoLogo
                  monochromeColor="#FAF9F5"
                  showBg={false}
                  tight
                  className="h-[19px] sm:h-[23px] w-auto drop-shadow-[0_1px_1px_rgba(48,2,12,0.28)]"
                />
              </div>

              {/* Large White Playfair Display Title + Elegant Italic Subtitle */}
              <div className="my-auto py-2 space-y-2.5 sm:space-y-3.5">
                <h2 className="font-serif text-[30px] min-[390px]:text-[35px] sm:text-[40px] font-bold text-[#FAF9F5] leading-[1.03] tracking-[-0.02em] drop-shadow-[0_1px_2px_rgba(48,2,12,0.22)]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="font-serif italic text-[14.5px] min-[390px]:text-[16px] sm:text-[17.5px] text-[#FAF9F5]/92 leading-snug">
                    {subtitle}
                  </p>
                )}
              </div>

              {/* Restrained quiet lower margin */}
              <div className="h-2 sm:h-4" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      {/* Below-the-book Editorial Footing: 1-MINUTE GUIDE + Open guide → */}
      <div className="shrink-0 w-full max-w-[360px] pt-2 sm:pt-3 flex flex-col items-center gap-2.5 sm:gap-3">
        <p
          data-testid="companion-cover-kicker"
          className="font-sans text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.22em] text-[#2D3025]/85 leading-none"
        >
          {oneMinuteLabel}
        </p>

        {!hideManualCta && ctaLabel && onOpenGuide ? (
          <button
            type="button"
            data-testid="companion-cover-open-btn"
            onClick={onOpenGuide}
            className="w-full min-h-[48px] sm:min-h-[50px] px-6 py-2.5 rounded-xl bg-[#800020] hover:bg-[#660019] active:scale-[0.99] text-[#FAF9F5] font-sans font-semibold text-[16.5px] sm:text-[17.5px] shadow-[0_6px_18px_rgba(128,0,32,0.24)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
        ) : (
          <div className="h-[48px] sm:h-[50px]" aria-hidden="true" />
        )}
      </div>
    </div>
  );
};

export interface TravellersCompanionShelfCardProps {
  language?: string | null;
  onOpen: () => void;
}

/**
 * Compact miniature red linen hardcover invitation placed immediately
 * below the Curators' Picks carousel on HomeScreen.
 * Supports all 7 IDEMO languages with natural local "1-minute guide" wording.
 */
export const TravellersCompanionShelfCard: React.FC<TravellersCompanionShelfCardProps> = ({
  language,
  onOpen,
}) => {
  const copy = getCompanionInvitationCopy(language);

  return (
    <div className="mt-3">
      <button
        type="button"
        data-testid="home-travellers-companion-trigger"
        aria-label={copy.openAria}
        onClick={onOpen}
        className="group w-full rounded-[14px] border border-[#2D3025]/14 bg-[#FAF9F5] hover:bg-white hover:border-[#800020]/35 px-3.5 py-2.5 flex items-center gap-3.5 text-left min-h-[76px] shadow-[0_2px_10px_rgba(45,48,37,0.05)] active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
      >
        <TravellersCompanionBookArt title={copy.title} size="mini" />

        <span className="min-w-0 flex-1">
          <span className="block font-serif text-[17px] font-bold text-[#2D3025] leading-tight truncate">
            {copy.title}
          </span>
          <span className="block font-sans text-[13.5px] font-medium text-[#5A584F] leading-snug mt-0.5">
            {copy.invitation}
          </span>
        </span>

        <ChevronRight
          size={19}
          strokeWidth={2}
          className="text-[#800020] shrink-0 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </button>
    </div>
  );
};
