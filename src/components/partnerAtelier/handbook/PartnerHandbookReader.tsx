/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Universal Monochrome Editorial Reader (12 Chapters)
 *
 * - Built on the shared `HandbookReaderShell` (#FAF9F5 warm ivory, #191919 ink-black
 *   editorial serif headings, #596B50 dark sage controls, authentic <IdemoLogo />).
 * - Uses 3 shared monochromatic graphite panoramic WebPs (~110 KB total) as the
 *   primary visual anchor.
 * - Retains ALL existing 7-language screenshots (70 WebPs) as OPTIONAL expandable
 *   visual references — loaded ONLY when the partner taps "View screen reference"
 *   in their active language (zero eager screenshot network fetches!).
 * - Preserves exact EN & SR welcome philosophy on Page 01, all operational limits,
 *   Dos & Don'ts on Page 12, enlarged screenshot lightbox, keyboard/swipe nav with
 *   EDGE_GUARD_PX = 24, and zero backend/network dependencies.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Maximize2 } from 'lucide-react';
import {
  getHandbookCoverCopy,
  HANDBOOK_PAGE_ORDER,
  loadHandbookDictionary,
  resolveHandbookLang,
  type HandbookDictionary,
  type HandbookPageId,
  type HandbookScreenshotSpec,
} from './partnerHandbookContent';
import { PARTNER_HANDBOOK_ARTWORK } from './partnerHandbookArtwork';
import {
  PARTNER_QUICK_HELP_UI,
  type PartnerLifecycleGuidanceState,
} from './partnerQuickHelpContent';
import { HandbookEnlargedScreenshotModal } from './HandbookScreenshotFrame';
import { HandbookReaderShell } from '../../handbookEngine/HandbookReaderShell';
import './partnerHandbook.css';

export interface PartnerHandbookReaderProps {
  language?: string | null;
  onClose: () => void;
  initialPageId?: HandbookPageId;
  lifecycleState?: PartnerLifecycleGuidanceState | null;
}

// Preserved native OS edge-back swipe guard
const EDGE_GUARD_PX = 24;

const PartnerHandbookReader: React.FC<PartnerHandbookReaderProps> = ({
  language,
  onClose,
  initialPageId = 'page_01',
  lifecycleState,
}) => {
  const lang = resolveHandbookLang(language);
  const ui = PARTNER_QUICK_HELP_UI[lang];
  const coverCopy = getHandbookCoverCopy(language);
  const [dict, setDict] = useState<HandbookDictionary | null>(null);
  const [currentPageId, setCurrentPageId] = useState<HandbookPageId>(initialPageId);
  const [expandedShotPageId, setExpandedShotPageId] = useState<HandbookPageId | null>(null);
  const [shotFailedMap, setShotFailedMap] = useState<Record<string, boolean>>({});
  const [enlargedScreenshot, setEnlargedScreenshot] = useState<HandbookScreenshotSpec | null>(null);

  useEffect(() => {
    setCurrentPageId(initialPageId);
    setExpandedShotPageId(null);
  }, [initialPageId]);

  // Dynamically load ONLY the active language's handbook module on demand
  useEffect(() => {
    let cancelled = false;
    void loadHandbookDictionary(language).then((loaded) => {
      if (!cancelled) {
        setDict(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [language]);

  const currentIndex = Math.max(0, HANDBOOK_PAGE_ORDER.indexOf(currentPageId));

  const handleSelectPage = useCallback((pageId: string) => {
    if (HANDBOOK_PAGE_ORDER.includes(pageId as HandbookPageId)) {
      setCurrentPageId(pageId as HandbookPageId);
      setExpandedShotPageId(null);
    }
  }, []);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentPageId(HANDBOOK_PAGE_ORDER[currentIndex - 1]);
      setExpandedShotPageId(null);
    }
  }, [currentIndex]);

  const handleNext = useCallback(() => {
    if (currentIndex < HANDBOOK_PAGE_ORDER.length - 1) {
      setCurrentPageId(HANDBOOK_PAGE_ORDER[currentIndex + 1]);
      setExpandedShotPageId(null);
    }
  }, [currentIndex]);

  // Build concise chapter tabs directly from active dictionary (or compact placeholders until ready)
  const tabs = HANDBOOK_PAGE_ORDER.map((id, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const found = dict?.contents.find((c) => c.pageId === id);
    return {
      id,
      number: num,
      label: found ? `${num} · ${found.title.split(' ').slice(0, 2).join(' ')}` : num,
      fullTitle: found ? found.title : `${num}`,
    };
  });

  const activeOperationalPage = dict?.pages.find((p) => p.pageId === currentPageId) ?? null;
  const activeArtwork = PARTNER_HANDBOOK_ARTWORK[currentPageId];
  const lifecycleNote = lifecycleState ? ui.lifecycleNotes[lifecycleState] : null;

  const activeTitle = (() => {
    if (!dict) return coverCopy.title;
    if (currentPageId === 'page_01') return dict.welcome.title;
    if (currentPageId === 'page_12') return dict.dosAndDonts.title;
    return activeOperationalPage?.title ?? coverCopy.title;
  })();

  const activeSubtitle = (() => {
    if (!dict) return undefined;
    if (currentPageId === 'page_01') return dict.welcome.eyebrow;
    if (currentPageId === 'page_12') return dict.dosAndDonts.eyebrow;
    return activeOperationalPage?.eyebrow;
  })();

  const showExpandedShot =
    Boolean(activeOperationalPage) && expandedShotPageId === currentPageId;

  return (
    <>
      <HandbookReaderShell
        kicker={ui.kicker}
        dialogAriaLabel={dict?.controls.dialogAria ?? coverCopy.openBookAria}
        tabs={tabs}
        activeTabId={currentPageId}
        onSelectTab={handleSelectPage}
        activeIndex={currentIndex}
        totalCount={HANDBOOK_PAGE_ORDER.length}
        onPrev={handlePrev}
        onNext={handleNext}
        prevLabel={dict?.controls.previousPage ?? ui.prevLabel}
        nextLabel={dict?.controls.nextPage ?? ui.nextLabel}
        onClose={onClose}
        backAriaLabel={dict?.controls.close ?? ui.closeAria}
        contentsAriaLabel={dict?.controls.contents ?? 'Contents'}
        contentsTitle={dict?.labels.contentsTitle ?? ui.contentsTitle}
        contentsSubtitle={dict?.labels.contentsSubtitle ?? ui.contentsSubtitle}
        renderContentsBody={(closeContents) => (
          <ul className="divide-y divide-[#E4E0D6]">
            {tabs.map((tab) => {
              const isActive = tab.id === currentPageId;
              return (
                <li key={tab.id}>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectPage(tab.id);
                      closeContents();
                    }}
                    className={`w-full py-3 px-2.5 flex items-start gap-3 text-left rounded-lg transition-colors cursor-pointer ${
                      isActive ? 'bg-[#596B50]/10' : 'hover:bg-black/[0.03]'
                    }`}
                  >
                    <span className="font-mono text-[12px] font-semibold text-[#596B50] w-6 shrink-0 pt-0.5 tabular-nums">
                      {tab.number}
                    </span>
                    <span className="font-serif text-[16px] text-[#191919] leading-snug flex-1 min-w-0">
                      {tab.fullTitle}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        title={activeTitle}
        subtitle={activeSubtitle}
        illustration={activeArtwork}
        belowTitleSlot={
          lifecycleNote && (currentPageId === 'page_02' || currentPageId === 'page_06' || currentPageId === 'page_08') ? (
            <p className="mx-auto max-w-[460px] rounded-xl border border-[#E4E0D6] bg-white/80 px-3.5 py-2 text-center text-[13px] text-[#4E4C46] leading-snug">
              {lifecycleNote}
            </p>
          ) : undefined
        }
        returnLabel={ui.returnToAtelier}
        suspendGlobalShortcuts={Boolean(enlargedScreenshot)}
        testId="partner-handbook-reader"
        returnBtnTestId="partner-handbook-return-btn"
        edgeGuardPx={EDGE_GUARD_PX}
      >
        {!dict ? (
          <div className="py-8 text-center text-[14px] text-[#4E4C46]" aria-live="polite">
            {coverCopy.subtitle}
          </div>
        ) : currentPageId === 'page_01' ? (
          /* Page 01: Welcome Philosophy (preserved verbatim in EN & SR) */
          <div className="space-y-5 pt-1" data-testid="partner-handbook-page-01">
            <div className="space-y-3 border-t border-b border-[#E4E0D6] py-5 text-center">
              <p className="font-serif text-[19px] sm:text-[21px] text-[#191919] leading-snug">
                {dict.welcome.philosophyLine1}
              </p>
              <p className="font-serif text-[19px] sm:text-[21px] text-[#191919] leading-snug">
                {dict.welcome.philosophyLine2}
              </p>
              <p className="font-serif italic text-[19px] sm:text-[21px] text-[#596B50] leading-snug">
                {dict.welcome.philosophyLine3}
              </p>
            </div>

            <p className="font-sans text-[14.5px] text-[#4E4C46] leading-relaxed text-center max-w-[44ch] mx-auto">
              {dict.welcome.note}
            </p>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[44px] px-6 rounded-xl border border-[#596B50]/45 text-[#47593F] hover:bg-[#596B50]/8 text-[14.5px] font-semibold transition-colors cursor-pointer"
              >
                {dict.welcome.beginAction}
              </button>
            </div>
          </div>
        ) : currentPageId === 'page_12' ? (
          /* Page 12: Essential Dos & Don'ts */
          <div className="space-y-5 pt-1" data-testid="partner-handbook-page-12">
            <div className="rounded-2xl border border-[#E4E0D6] bg-white/75 p-4 space-y-2.5">
              <h2 className="font-serif text-[18px] font-bold text-[#191919]">
                {dict.dosAndDonts.doHeading}
              </h2>
              <ul className="divide-y divide-[#E4E0D6]">
                {dict.dosAndDonts.dos.map((item, idx) => (
                  <li key={idx} className="py-2.5 flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#596B50] text-[#FAF9F5] font-sans text-[12px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="font-sans text-[14.5px] text-[#2D3025] leading-snug">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#DFCCA0] bg-[#FBF5E8] p-4 space-y-2.5">
              <h2 className="font-serif text-[18px] font-bold text-[#6F4E14]">
                {dict.dosAndDonts.dontHeading}
              </h2>
              <ul className="divide-y divide-[#DFCCA0]/70">
                {dict.dosAndDonts.donts.map((item, idx) => (
                  <li key={idx} className="py-2.5 flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#6F4E14] shrink-0 mt-2"
                    />
                    <span className="font-sans text-[14.5px] text-[#5B4011] leading-snug">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-center font-serif italic text-[14.5px] text-[#4E4C46]">
              {dict.dosAndDonts.footerNote}
            </p>
          </div>
        ) : activeOperationalPage ? (
          /* Pages 02–11: Numbered instructions + optional on-demand screenshot reference */
          <div className="space-y-4" data-testid={`partner-handbook-${currentPageId}`}>
            <ol className="divide-y divide-[#E4E0D6] border-t border-b border-[#E4E0D6]">
              {activeOperationalPage.steps.map((step, idx) => (
                <li key={idx} className="py-3.5 flex items-start gap-3.5">
                  <span className="w-7 h-7 rounded-full bg-[#596B50] text-[#FAF9F5] font-sans text-[13.5px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="font-sans text-[15px] text-[#191919] leading-snug pt-0.5">
                    {step}
                  </span>
                </li>
              ))}
            </ol>

            {activeOperationalPage.outcome && (
              <p className="rounded-xl border border-[#E4E0D6] bg-white/80 px-4 py-3 text-[14px] text-[#2D3025] leading-relaxed">
                <strong className="font-semibold text-[#191919]">
                  {dict.labels.outcomePrefix}{' '}
                </strong>
                {activeOperationalPage.outcome}
              </p>
            )}

            {activeOperationalPage.warning && (
              <p className="rounded-xl border border-[#DFCCA0] bg-[#FBF5E8] px-4 py-3 text-[14px] text-[#6F4E14] leading-relaxed">
                <strong className="font-semibold">{dict.labels.warningPrefix} </strong>
                {activeOperationalPage.warning}
              </p>
            )}

            {/* Optional expandable reference screenshot — fetched ONLY when requested */}
            {activeOperationalPage.screenshot && (
              <div className="pt-1">
                <button
                  type="button"
                  data-testid="partner-handbook-toggle-screenshot-btn"
                  aria-expanded={showExpandedShot}
                  onClick={() =>
                    setExpandedShotPageId((prev) =>
                      prev === currentPageId ? null : currentPageId
                    )
                  }
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D8D3C8] hover:border-[#596B50] bg-white/70 text-[13.5px] font-medium text-[#47593F] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {showExpandedShot ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>{showExpandedShot ? ui.hideScreenshot : ui.viewScreenshot}</span>
                </button>

                {showExpandedShot && (
                  <div className="mt-3 rounded-2xl border border-[#E4E0D6] bg-white p-2.5">
                    {shotFailedMap[activeOperationalPage.screenshot.src] ? (
                      <p className="py-5 text-center text-[13.5px] text-[#4E4C46]">
                        Reference image is currently unavailable offline. The instructions above remain complete.
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (enlargedScreenshot) return;
                          setEnlargedScreenshot(activeOperationalPage.screenshot);
                        }}
                        className="relative w-full block rounded-xl overflow-hidden cursor-zoom-in group"
                      >
                        <img
                          src={activeOperationalPage.screenshot.src}
                          alt={activeOperationalPage.screenshot.alt}
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setShotFailedMap((prev) => ({
                              ...prev,
                              [activeOperationalPage.screenshot.src]: true,
                            }))
                          }
                          className="w-full h-auto block"
                        />
                        <span className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] text-[#4E4C46]">
                          <Maximize2 size={13} />
                          <span>{ui.enlargeScreenshot}</span>
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null}
      </HandbookReaderShell>

      {enlargedScreenshot && (
        <HandbookEnlargedScreenshotModal
          screenshot={enlargedScreenshot}
          lang={lang}
          onClose={() => setEnlargedScreenshot(null)}
        />
      )}
    </>
  );
};

export default PartnerHandbookReader;
