/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Pocket Handbook — Single-Screen 12-Page Illustrated Folio Renderer
 *
 * Layout Discipline:
 * - Engineered so every page (01–12) fits cleanly on one mobile screen without vertical scrolling.
 * - Operational pages (02–11):
 *   1. Short action headline (Playfair Display bold, high contrast).
 *   2. Authentic cropped IDEMO screenshot occupying ~50–60% of the reading surface,
 *      with discreet DOM-measured oxblood callouts and tap-to-enlarge inspection.
 *   3. Two or three concise numbered instructions (25–45 words per page).
 *   4. Single-line expected outcome or important warning.
 * - Zero unnecessary decorative illustrations, zero simulated UI controls, zero sub-14px labels.
 */

import React from 'react';
import { AlertTriangle, CheckCircle2, List } from 'lucide-react';
import type {
  HandbookDictionary,
  HandbookPageId,
  HandbookScreenshotSpec,
} from './partnerHandbookContent';
import { HandbookScreenshotFrame } from './HandbookScreenshotFrame';

export interface PartnerHandbookPageProps {
  pageId: HandbookPageId;
  dict: HandbookDictionary;
  onGoNext: () => void;
  onOpenContents: () => void;
  onEnlargeScreenshot?: (screenshot: HandbookScreenshotSpec) => void;
  /** True when rendered inside the transient 3D turning leaf (disables inner focusable buttons) */
  isInertSnapshot?: boolean;
}

export const PartnerHandbookPage: React.FC<PartnerHandbookPageProps> = ({
  pageId,
  dict,
  onGoNext,
  onOpenContents,
  onEnlargeScreenshot,
  isInertSnapshot = false,
}) => {
  const renderPageContent = () => {
    /* ═══════════════════════════════════════════════════════════════════
     * PAGE 01 — WELCOME TO IDEMO
     * ═══════════════════════════════════════════════════════════════════ */
    if (pageId === 'page_01') {
      const w = dict.welcome;
      return (
        <article
          data-testid="handbook-page-01"
          className="flex flex-col flex-1 justify-between text-center py-1 sm:py-4 select-text"
        >
          <span className="text-[14px] font-sans font-bold tracking-[0.12em] uppercase text-[#7D5E32]">
            {w.eyebrow}
          </span>

          <div className="my-auto py-1 sm:py-2 space-y-2.5 sm:space-y-4 max-w-[360px] mx-auto">
            <h2 className="font-serif text-[26px] sm:text-[30px] leading-[1.14] font-bold text-[#1E2019] tracking-[-0.015em]">
              {w.title}
            </h2>

            <div className="w-12 h-[2px] bg-[#B08D57]/60 mx-auto" aria-hidden="true" />

            <div className="space-y-2 sm:space-y-3">
              <p className="font-serif text-[20px] sm:text-[23px] leading-[1.28] font-bold text-[#1E2019]">
                {w.philosophyLine1}
              </p>
              <p className="font-sans text-[16.5px] sm:text-[18px] leading-[1.4] font-medium text-[#22251C]">
                {w.philosophyLine2}
              </p>
              <p className="font-serif italic text-[19.5px] sm:text-[22px] leading-[1.3] font-semibold text-[#800020]">
                {w.philosophyLine3}
              </p>
            </div>

            <p className="font-sans text-[15px] leading-[1.42] font-medium text-[#2D3025]/82 pt-0.5">
              {w.note}
            </p>
          </div>

          <div className="flex flex-col gap-1.5 sm:gap-2 pt-1">
            <button
              type="button"
              tabIndex={isInertSnapshot ? -1 : 0}
              data-testid="handbook-begin-exploring-btn"
              onClick={onGoNext}
              className="w-full min-h-[46px] sm:min-h-[48px] px-5 py-2 rounded-xl bg-[#800020] hover:bg-[#660019] text-[#FAF9F5] font-sans text-[17px] font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <span>{w.beginAction}</span>
            </button>
            <button
              type="button"
              tabIndex={isInertSnapshot ? -1 : 0}
              data-testid="handbook-welcome-contents-btn"
              onClick={onOpenContents}
              className="w-full min-h-[44px] px-4 py-1.5 rounded-xl bg-white border border-[#2D3025]/20 hover:border-[#800020]/50 text-[#1E2019] font-sans text-[15px] font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <List size={16} strokeWidth={2} className="text-[#800020]" aria-hidden="true" />
              <span>{w.contentsAction}</span>
            </button>
          </div>
        </article>
      );
    }

    /* ═══════════════════════════════════════════════════════════════════
     * PAGE 12 — ESSENTIAL DOS AND DON'TS
     * ═══════════════════════════════════════════════════════════════════ */
    if (pageId === 'page_12') {
      const d = dict.dosAndDonts;
      return (
        <article
          data-testid="handbook-page-12"
          className="flex flex-col flex-1 justify-between gap-1.5 sm:gap-2.5 text-left select-text"
        >
          <header className="shrink-0 space-y-0.5">
            <span className="text-[14px] font-sans font-bold tracking-[0.09em] uppercase text-[#7D5E32] block">
              {d.eyebrow}
            </span>
            <h2 className="font-serif text-[21px] sm:text-[27px] leading-[1.1] font-bold text-[#1E2019] tracking-[-0.015em]">
              {d.title}
            </h2>
          </header>

          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5 sm:gap-2.5">
            {/* DO Card */}
            <section
              data-testid="handbook-do-panel"
              className="rounded-xl bg-white border border-[#3F5942]/30 border-l-[4px] border-l-[#3F5942] px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 space-y-1 sm:space-y-1.5"
            >
              <h3 className="font-serif text-[16px] sm:text-[18px] font-bold text-[#2F4632] flex items-center gap-1.5">
                <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>{d.doHeading}</span>
              </h3>
              <ul className="space-y-0.5 sm:space-y-1.5">
                {d.dos.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 font-sans text-[14px] sm:text-[15.5px] leading-[1.24] sm:leading-[1.35] font-medium text-[#1E2019]"
                  >
                    <span aria-hidden="true" className="shrink-0 mt-[5px] w-1.5 h-1.5 rounded-full bg-[#3F5942]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* DON'T Card */}
            <section
              data-testid="handbook-dont-panel"
              className="rounded-xl bg-white border border-[#800020]/28 border-l-[4px] border-l-[#800020] px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 space-y-1 sm:space-y-1.5"
            >
              <h3 className="font-serif text-[16px] sm:text-[18px] font-bold text-[#800020] flex items-center gap-1.5">
                <AlertTriangle size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>{d.dontHeading}</span>
              </h3>
              <ul className="space-y-0.5 sm:space-y-1.5">
                {d.donts.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 font-sans text-[14px] sm:text-[15.5px] leading-[1.24] sm:leading-[1.35] font-medium text-[#1E2019]"
                  >
                    <span aria-hidden="true" className="shrink-0 mt-[5px] w-1.5 h-1.5 rounded-full bg-[#800020]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <p className="shrink-0 font-sans text-[14px] sm:text-[14.5px] leading-[1.24] sm:leading-[1.34] font-semibold text-[#2F4632] bg-[#EDF5EF] border border-[#3F5942]/28 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 text-center">
            {d.footerNote}
          </p>
        </article>
      );
    }

    /* ═══════════════════════════════════════════════════════════════════
     * PAGES 02–11 — ILLUSTRATED SINGLE-SCREEN OPERATIONAL PAGES
     * ═══════════════════════════════════════════════════════════════════ */
    const op = dict.pages.find((p) => p.pageId === pageId) || dict.pages[0];

    return (
      <article
        data-testid={`handbook-page-${op.number}`}
        className="flex flex-col flex-1 min-h-0 justify-between gap-2 sm:gap-2.5 text-left select-text"
      >
        {/* 1. Short action headline */}
        <header className="shrink-0 space-y-0.5">
          <span className="text-[14px] font-sans font-bold tracking-[0.09em] uppercase text-[#7D5E32] block leading-tight">
            {op.eyebrow}
          </span>
          <h2 className="font-serif text-[22px] sm:text-[25px] leading-[1.13] font-bold text-[#1E2019] tracking-[-0.015em]">
            {op.title}
          </h2>
        </header>

        {/* 2. Authentic cropped IDEMO screenshot (~50–60% of the reading surface) */}
        <div className="flex-1 min-h-[116px] sm:min-h-[195px] flex items-center justify-center overflow-hidden">
          <HandbookScreenshotFrame
            screenshot={op.screenshot}
            lang={dict.lang}
            onEnlarge={onEnlargeScreenshot}
            isInertSnapshot={isInertSnapshot}
          />
        </div>

        {/* 3. Two or three concise numbered instructions */}
        <ol className="shrink-0 space-y-1.5">
          {op.steps.map((stepText, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 font-sans text-[15.5px] sm:text-[17px] leading-[1.32] sm:leading-[1.35] font-semibold text-[#1E2019]"
            >
              <span className="shrink-0 mt-[1px] w-6 h-6 rounded-full bg-[#800020] text-[#FAF9F5] font-sans text-[14px] font-bold flex items-center justify-center tabular-nums">
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1">{stepText}</span>
            </li>
          ))}
        </ol>

        {/* 4. Expected outcome or important warning */}
        {op.outcome && (
          <div className="shrink-0 rounded-xl bg-[#EDF5EF] border border-[#3F5942]/30 px-3 py-1.5 sm:py-2 flex items-start gap-2">
            <CheckCircle2 size={17} strokeWidth={2.2} className="text-[#2F4632] shrink-0 mt-[2px]" aria-hidden="true" />
            <p className="font-sans text-[14.5px] sm:text-[15px] leading-[1.32] sm:leading-[1.34] font-medium text-[#1E2019]">
              <strong className="font-bold text-[#2F4632]">{dict.labels.outcomePrefix}: </strong>
              {op.outcome}
            </p>
          </div>
        )}

        {op.warning && (
          <div className="shrink-0 rounded-xl bg-[#800020]/[0.06] border border-[#800020]/28 px-3 py-1.5 sm:py-2 flex items-start gap-2">
            <AlertTriangle size={17} strokeWidth={2.2} className="text-[#800020] shrink-0 mt-[2px]" aria-hidden="true" />
            <p className="font-sans text-[14.5px] sm:text-[15px] leading-[1.32] sm:leading-[1.34] font-medium text-[#1E2019]">
              <strong className="font-bold text-[#800020]">{dict.labels.warningPrefix}: </strong>
              {op.warning}
            </p>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="hb-paper-sheet relative w-full h-full flex flex-col rounded-r-[12px] rounded-l-[3px] border border-[#2D3025]/16 overflow-hidden">
      <div className="h-[3px] w-full bg-gradient-to-r from-[#5B1020]/30 via-[#B08D57]/40 to-transparent shrink-0" />
      <div
        data-testid="handbook-page-surface"
        className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-3.5 py-2.5 sm:px-5 sm:py-4 flex flex-col"
      >
        {renderPageContent()}
      </div>
    </div>
  );
};
