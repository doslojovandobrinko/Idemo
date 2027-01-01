/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Universal Monochrome Editorial Invitation Cover
 *
 * Aligns the Partner Handbook entry card with the approved Universal Handbook
 * Design Standard: warm ivory #FAF9F5, ink-black #191919 serif heading, dark
 * sage #596B50 interactive affordance, authentic <IdemoLogo /> wordmark.
 */

import React from 'react';
import { BookOpen, ChevronRight } from 'lucide-react';
import IdemoLogo from '../../IdemoLogo';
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
 * Refined monochrome folio emblem representing the Partner Handbook.
 */
export const PartnerHandbookBookObject: React.FC<BookObjectProps> = ({
  size = 'compact',
}) => {
  if (size === 'mini') {
    return (
      <div
        aria-hidden="true"
        className="w-11 h-12 rounded-xl bg-[#596B50]/10 border border-[#596B50]/25 flex items-center justify-center shrink-0"
      >
        <BookOpen size={20} strokeWidth={1.7} className="text-[#596B50]" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-[66px] h-[84px] rounded-xl bg-[#FAF9F5] border border-[#D8D3C8] shadow-[0_2px_8px_rgba(25,25,25,0.06)] flex flex-col items-center justify-between py-2.5 px-1.5 shrink-0"
    >
      <IdemoLogo className="h-[8px] w-auto" showBg={false} tight />
      <BookOpen size={22} strokeWidth={1.55} className="text-[#596B50]" />
      <span className="w-7 h-px bg-[#D8D3C8] block" />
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
        className="group w-full min-h-[76px] px-4 py-3.5 rounded-2xl bg-[#FAF9F5] border border-[#E4E0D6] hover:border-[#596B50]/60 hover:bg-white transition-colors text-left flex items-center gap-3.5 cursor-pointer"
      >
        <PartnerHandbookBookObject title={copy.title} size="mini" />
        <div className="min-w-0 flex-1 space-y-0.5">
          <span className="font-serif text-[18px] font-bold text-[#191919] leading-snug block">
            {copy.title}
          </span>
          <span className="font-sans text-[14px] text-[#4E4C46] leading-snug block">
            {copy.subtitle}
          </span>
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 text-[14px] font-sans font-semibold text-[#596B50] group-hover:translate-x-0.5 transition-transform">
          <span className="hidden sm:inline">{copy.openAction}</span>
          <ChevronRight size={18} strokeWidth={1.9} aria-hidden="true" />
        </span>
      </button>
    );
  }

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
        className="group w-full min-h-[104px] px-4 py-3.5 sm:px-5 sm:py-4 rounded-2xl bg-[#FAF9F5] border border-[#E4E0D6] hover:border-[#596B50]/60 active:scale-[0.995] transition-colors flex items-center gap-4 cursor-pointer text-left"
      >
        <PartnerHandbookBookObject
          title={copy.title}
          size="compact"
          editionLabel={copy.coverEditionLabel}
        />

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-serif text-[20px] sm:text-[22px] font-bold text-[#191919] leading-tight tracking-[-0.01em]">
            {copy.title}
          </h3>
          <p className="font-sans text-[14.5px] text-[#4E4C46] leading-snug">
            {copy.subtitle}
          </p>
          <span className="pt-1 inline-flex items-center gap-1 text-[14.5px] font-sans font-semibold text-[#596B50]">
            <span>{copy.openAction}</span>
            <ChevronRight
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </div>

        <span
          aria-hidden="true"
          className="shrink-0 w-10 h-10 rounded-full border border-[#596B50]/35 bg-white flex items-center justify-center text-[#596B50] group-hover:bg-[#596B50] group-hover:text-[#FAF9F5] transition-colors"
        >
          <ChevronRight size={18} strokeWidth={1.85} />
        </span>
      </button>
    </section>
  );
};
