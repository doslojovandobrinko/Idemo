/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Pocket Handbook — Well-Loved Weathered Leather Closed-Book Cover
 *
 * Material craft: weathered oxblood leather, subtle pebbled grain & tonal
 * patina, darkened creased spine with traditional raised binding bands,
 * softened burnished corners, restrained antique-gold foil wear, layered
 * gently yellowed page edges, and a burgundy silk bookmark ribbon.
 *
 * Uses the authorised official `IdemoLogo` asset accurately without altering
 * IDEMO's brand identity.
 */

import React from 'react';
import { ChevronRight } from 'lucide-react';
import IdemoLogo from '../../IdemoLogo';
import { HandbookCoverOrnament } from './partnerHandbookIllustrations';
import { getHandbookCoverCopy } from './partnerHandbookContent';
import './partnerHandbook.css';

function getLightweightCoverCopy(lang?: string | null) {
  return getHandbookCoverCopy(lang);
}

interface BookObjectProps {
  title: string;
  size?: 'compact' | 'mini' | 'cover-flap';
  editionLabel?: string;
}

/**
 * Physical well-loved leather-bound pocket handbook resting naturally on ivory.
 * Used in the compact Community invitation, the discreet Atelier link, and
 * the hinged front-cover opening flap inside the reader.
 */
export const PartnerHandbookBookObject: React.FC<BookObjectProps> = ({
  title,
  size = 'compact',
  editionLabel,
}) => {
  if (size === 'mini') {
    return (
      <div className="hb-book-stage shrink-0 select-none" aria-hidden="true">
        <div className="hb-book-closed relative w-[42px] h-[54px] rounded-r-[5px] rounded-l-[2px] flex flex-col">
          <div className="flex flex-1 min-h-0">
            {/* Darkened creased spine with 3 raised leather bands */}
            <div className="hb-book-spine w-[7px] h-full rounded-l-[2px] flex flex-col justify-between py-2 px-[0.5px] shrink-0">
              <span className="hb-spine-band-sm block" />
              <span className="hb-spine-band-sm block" />
              <span className="hb-spine-band-sm block" />
            </div>
            {/* Weathered oxblood leather board */}
            <div className="hb-leather-cover flex-1 h-full rounded-r-[4px] p-[3px] flex flex-col items-center justify-between border-y border-r border-[#2B060E]/80 overflow-hidden">
              <span className="hb-hinge-crease absolute inset-y-0 left-0 w-[3px] pointer-events-none" />
              <div className="hb-foil-border relative z-10 w-full h-full border rounded-[2px] flex flex-col items-center justify-center gap-1 px-0.5">
                <div className="bg-[#F6F1E4] px-1 py-[1.5px] rounded-[1px] border border-[#B08D57]/75">
                  <IdemoLogo className="h-[6px] w-auto" showBg={false} tight />
                </div>
                <span className="w-3.5 h-[0.75px] bg-[#D2B47C]/70 block" />
              </div>
            </div>
            {/* Gently yellowed layered fore-edge */}
            <div className="hb-fore-edge w-[3.5px] h-[calc(100%-3px)] my-auto rounded-r-[1.5px] shrink-0" />
          </div>
          <div className="hb-bottom-edge h-[2px] ml-[7px] mr-[2px] rounded-b-[1.5px]" />
          {/* Burgundy silk bookmark ribbon */}
          <span className="hb-ribbon-tail absolute -bottom-[6px] right-[10px] w-[4.5px] h-[8px]" />
        </div>
      </div>
    );
  }

  if (size === 'cover-flap') {
    return (
      <div className="w-full h-full flex rounded-r-[14px] rounded-l-[5px] overflow-hidden shadow-2xl">
        {/* Darkened, creased antique leather spine with 4 traditional raised bands */}
        <div className="hb-book-spine w-6 sm:w-7 h-full flex flex-col justify-between py-10 px-1 shrink-0">
          <span className="hb-spine-band block" />
          <span className="hb-spine-band block" />
          <span className="hb-spine-band block" />
          <span className="hb-spine-band block" />
        </div>

        {/* Weathered oxblood leather front cover */}
        <div className="hb-leather-cover flex-1 h-full p-5 sm:p-7 flex flex-col justify-between relative overflow-hidden">
          {/* Vertical leather hinge crease */}
          <span className="hb-hinge-crease absolute inset-y-0 left-0 w-3 pointer-events-none" />

          {/* Embossed antique-gold foil frame with gentle wear */}
          <div className="hb-foil-border relative z-10 w-full h-full border rounded-[9px] p-5 sm:p-7 flex flex-col items-center justify-between text-center">
            <div className="pointer-events-none absolute inset-[5px] border border-[#C9AB76]/28 rounded-[6px]" />

            <div className="relative z-10 flex flex-col items-center gap-3 pt-2">
              {editionLabel && (
                <span className="hb-foil-text text-[12px] font-sans font-semibold tracking-[0.22em] uppercase opacity-85">
                  {editionLabel}
                </span>
              )}
              <div className="bg-[#F6F1E4] px-4 py-1.5 rounded-[4px] border border-[#B08D57]/85 shadow-sm">
                <IdemoLogo className="h-[17px] w-auto" showBg={false} tight />
              </div>
            </div>

            <div className="relative z-10 flex flex-col items-center gap-4 my-auto py-4">
              <HandbookCoverOrnament className="w-28 h-12 opacity-90" />
              <p className="hb-foil-text font-serif text-[28px] sm:text-[31px] leading-[1.18] font-bold tracking-[-0.01em] max-w-[260px]">
                {title}
              </p>
              <span className="w-16 h-[1px] bg-[#C9AB76]/60 block" />
            </div>

            <div className="relative z-10 pb-1">
              <span className="w-2.5 h-2.5 rotate-45 border border-[#C9AB76]/65 inline-block" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* Default: 'compact' — miniature well-loved weathered leather handbook (~70x92px) */
  return (
    <div className="hb-book-stage shrink-0 select-none" aria-hidden="true">
      <div className="hb-book-closed relative w-[70px] h-[92px] flex flex-col">
        <div className="flex flex-1 min-h-0">
          {/* Darkened creased spine with 4 traditional raised leather bands */}
          <div className="hb-book-spine w-[11px] h-full rounded-l-[4px] flex flex-col justify-between py-2.5 px-[1px] shrink-0">
            <span className="hb-spine-band-sm block" />
            <span className="hb-spine-band-sm block" />
            <span className="hb-spine-band-sm block" />
            <span className="hb-spine-band-sm block" />
          </div>

          {/* Front weathered oxblood leather board with softly worn corners */}
          <div className="hb-leather-cover flex-1 h-full rounded-r-[6px] p-[4px] border-y border-r border-[#2B060E]/80 flex overflow-hidden">
            {/* Vertical leather hinge crease */}
            <span className="hb-hinge-crease absolute inset-y-0 left-0 w-[4px] pointer-events-none" />

            {/* Subtle antique-gold foil embossed border */}
            <div className="hb-foil-border relative z-10 w-full h-full border rounded-[3.5px] px-1 py-1.5 flex flex-col items-center justify-between text-center">
              {/* Official IDEMO logo lockup on recessed aged-ivory bookplate */}
              <div className="bg-[#F6F1E4] px-1.5 py-[2px] rounded-[2px] border border-[#B08D57]/80 shadow-[0_1px_1px_rgba(0,0,0,0.28)]">
                <IdemoLogo className="h-[7px] w-auto" showBg={false} tight />
              </div>

              {/* Fine engraved botanical/cartographic ornament */}
              <HandbookCoverOrnament className="w-[34px] h-[15px] opacity-90" />

              {/* Playfair Display antique-gold foil title */}
              <span className="hb-foil-text font-serif text-[7px] leading-[1.15] font-bold tracking-[0.01em] line-clamp-2">
                {title}
              </span>
            </div>
          </div>

          {/* Layered, gently yellowed antique page edges */}
          <div className="hb-fore-edge w-[5px] h-[calc(100%-4px)] my-auto rounded-r-[2px] shrink-0" />
        </div>

        {/* Gently yellowed layered bottom page block */}
        <div className="hb-bottom-edge h-[3.5px] ml-[10px] mr-[2px] rounded-b-[2px]" />

        {/* Burgundy silk bookmark ribbon peeking from bottom edge */}
        <span className="hb-ribbon-tail absolute -bottom-[8px] right-[15px] w-[6px] h-[10px]" />
      </div>
    </div>
  );
};

export interface PartnerHandbookCoverProps {
  language?: string | null;
  variant: 'community-invitation' | 'atelier-link';
  onOpen: () => void;
}

export const PartnerHandbookCover: React.FC<PartnerHandbookCoverProps> = ({
  language,
  variant,
  onOpen,
}) => {
  const copy = getLightweightCoverCopy(language);

  if (variant === 'atelier-link') {
    return (
      <button
        type="button"
        data-testid="atelier-handbook-secondary-trigger"
        aria-label={copy.openBookAria}
        onClick={onOpen}
        className="group w-full min-h-[76px] px-4 py-3.5 rounded-2xl bg-[#FAF9F5] border border-[#2D3025]/14 hover:border-[#B08D57]/65 hover:bg-white transition-colors text-left flex items-center gap-3.5 cursor-pointer"
      >
        <PartnerHandbookBookObject title={copy.title} size="mini" />
        <div className="min-w-0 flex-1 space-y-0.5">
          <span className="font-serif text-[18px] font-bold text-[#1E2019] leading-snug block">
            {copy.title}
          </span>
          <span className="font-sans text-[14.5px] font-medium text-[#2D3025]/80 leading-snug block">
            {copy.subtitle}
          </span>
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 text-[14.5px] font-sans font-semibold text-[#800020] group-hover:translate-x-0.5 transition-transform">
          <span className="hidden sm:inline">{copy.openAction}</span>
          <ChevronRight size={18} strokeWidth={1.9} aria-hidden="true" />
        </span>
      </button>
    );
  }

  /* Compact Partner Community Invitation (~108-124px mobile height; scales cleanly for larger text) */
  return (
    <section
      data-testid="partner-handbook-invitation"
      aria-label={copy.title}
      className="text-left"
    >
      <button
        type="button"
        data-testid="partner-handbook-open-btn"
        aria-label={copy.openBookAria}
        onClick={onOpen}
        className="group w-full min-h-[108px] px-4 py-3.5 sm:px-5 sm:py-4 rounded-2xl bg-white border border-[#2D3025]/14 hover:border-[#B08D57]/65 active:scale-[0.995] transition-colors flex items-center gap-4 cursor-pointer text-left"
      >
        <PartnerHandbookBookObject
          title={copy.title}
          size="compact"
          editionLabel={copy.coverEditionLabel}
        />

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-serif text-[20px] sm:text-[22px] font-bold text-[#1E2019] leading-tight tracking-[-0.01em]">
            {copy.title}
          </h3>
          <p className="font-sans text-[15px] font-medium text-[#2D3025]/82 leading-snug">
            {copy.subtitle}
          </p>
          <span className="pt-1 inline-flex items-center gap-1 text-[15px] font-sans font-semibold text-[#800020]">
            <span>{copy.openAction}</span>
            <ChevronRight
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </div>

        {/* Subtle expansion indicator */}
        <span
          aria-hidden="true"
          className="shrink-0 w-10 h-10 rounded-full border border-[#B08D57]/40 bg-[#FAF9F5] flex items-center justify-center text-[#800020] group-hover:border-[#800020]/50 transition-colors"
        >
          <ChevronRight size={18} strokeWidth={1.85} />
        </span>
      </button>
    </section>
  );
};
