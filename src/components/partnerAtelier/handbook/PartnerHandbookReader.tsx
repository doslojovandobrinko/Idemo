/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Pocket Handbook — Interactive 12-Page 3D Page-Turning Reader Overlay
 *
 * - Preserves weathered oxblood leather binding frame, darkened creased spine with
 *   four raised bands, gently yellowed layered page edges, and burgundy silk bookmark ribbon.
 * - Single unified navigation system:
 *   • Top bar: Contents drawer toggle (16px), Calm/3D toggle (14px), Close (16px)
 *   • Bottom bar: Previous (16px), exact 01 / 12 .. 12 / 12 counter, Next (16px)
 * - Tap-to-enlarge modal for authentic IDEMO screenshots + direct 12-page Contents overlay.
 * - Swipe gestures with iOS < 24px edge guard, desktop keyboard navigation, reduced-motion mode.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, List, X } from 'lucide-react';
import {
  getHandbookCoverCopy,
  HANDBOOK_PAGE_ORDER,
  loadHandbookDictionary,
  type HandbookDictionary,
  type HandbookPageId,
  type HandbookScreenshotSpec,
} from './partnerHandbookContent';
import { PartnerHandbookBookObject } from './PartnerHandbookCover';
import { PartnerHandbookPage } from './PartnerHandbookPage';
import { HandbookCoverOrnament } from './partnerHandbookIllustrations';
import { HandbookEnlargedScreenshotModal } from './HandbookScreenshotFrame';
import './partnerHandbook.css';

export interface PartnerHandbookReaderProps {
  language?: string | null;
  onClose: () => void;
  initialPageId?: HandbookPageId;
}

interface ActiveTurnState {
  direction: 'forward' | 'backward';
  leavingPageId: HandbookPageId;
  enteringPageId: HandbookPageId;
  startDeg: number;
}

const TURN_DURATION_MS = 440;
const COVER_OPEN_DURATION_MS = 530;
const EDGE_GUARD_PX = 24;
const SWIPE_COMMIT_PX = 54;

function detectPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const PartnerHandbookReader: React.FC<PartnerHandbookReaderProps> = ({
  language,
  onClose,
  initialPageId = 'page_01',
}) => {
  const coverCopy = getHandbookCoverCopy(language);
  const [dict, setDict] = useState<HandbookDictionary | null>(null);
  const [currentPageId, setCurrentPageId] = useState<HandbookPageId>(initialPageId);
  const [reducedMotion, setReducedMotion] = useState<boolean>(detectPrefersReducedMotion);
  const [showCoverFlap, setShowCoverFlap] = useState<boolean>(() => !detectPrefersReducedMotion());
  const [activeTurn, setActiveTurn] = useState<ActiveTurnState | null>(null);
  const [dragTiltDeg, setDragTiltDeg] = useState<number>(0);
  const [contentsOpen, setContentsOpen] = useState<boolean>(false);
  const [enlargedScreenshot, setEnlargedScreenshot] = useState<HandbookScreenshotSpec | null>(null);

  // Dynamically load ONLY the selected language's handbook module on demand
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

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const turnTimerRef = useRef<number | null>(null);
  const touchTrackRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lockedAxis: 'none' | 'horizontal' | 'vertical';
    lastDx: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lockedAxis: 'none',
    lastDx: 0,
  });

  const currentIndex = HANDBOOK_PAGE_ORDER.indexOf(currentPageId);
  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex < HANDBOOK_PAGE_ORDER.length - 1;

  // Focus Close control immediately on open for screen-reader & keyboard accessibility
  useEffect(() => {
    closeBtnRef.current?.focus();
  }, []);

  // Dismiss opening cover flap once hinge swing finishes
  useEffect(() => {
    if (!showCoverFlap) return;
    const timer = window.setTimeout(() => {
      setShowCoverFlap(false);
    }, COVER_OPEN_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [showCoverFlap]);

  // Clear any active turn timeout on unmount
  useEffect(() => {
    return () => {
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
    };
  }, []);

  const navigateToPage = useCallback(
    (targetPageId: HandbookPageId, startDegOverride?: number) => {
      setContentsOpen(false);
      if (targetPageId === currentPageId) return;
      if (activeTurn) return;

      const fromIdx = HANDBOOK_PAGE_ORDER.indexOf(currentPageId);
      const toIdx = HANDBOOK_PAGE_ORDER.indexOf(targetPageId);
      if (toIdx < 0) return;

      setDragTiltDeg(0);

      if (reducedMotion) {
        setCurrentPageId(targetPageId);
        return;
      }

      const direction: 'forward' | 'backward' = toIdx > fromIdx ? 'forward' : 'backward';
      const defaultStartDeg = direction === 'forward' ? 0 : -172;
      const startDeg =
        typeof startDegOverride === 'number' ? startDegOverride : defaultStartDeg;

      setActiveTurn({
        direction,
        leavingPageId: currentPageId,
        enteringPageId: targetPageId,
        startDeg,
      });

      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
      turnTimerRef.current = window.setTimeout(() => {
        setCurrentPageId(targetPageId);
        setActiveTurn(null);
        turnTimerRef.current = null;
      }, TURN_DURATION_MS);
    },
    [activeTurn, currentPageId, reducedMotion]
  );

  const handleGoNext = useCallback(
    (startDegOverride?: number) => {
      if (!canGoNext) return;
      const nextId = HANDBOOK_PAGE_ORDER[currentIndex + 1];
      navigateToPage(nextId, startDegOverride);
    },
    [canGoNext, currentIndex, navigateToPage]
  );

  const handleGoPrev = useCallback(
    (startDegOverride?: number) => {
      if (!canGoPrev) return;
      const prevId = HANDBOOK_PAGE_ORDER[currentIndex - 1];
      navigateToPage(prevId, startDegOverride);
    },
    [canGoPrev, currentIndex, navigateToPage]
  );

  // Desktop keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (enlargedScreenshot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (contentsOpen) {
          setContentsOpen(false);
        } else {
          onClose();
        }
      } else if (!contentsOpen && e.key === 'ArrowRight') {
        e.preventDefault();
        handleGoNext();
      } else if (!contentsOpen && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleGoPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contentsOpen, enlargedScreenshot, handleGoNext, handleGoPrev, onClose]);

  // Touch gesture handling with iOS 24px left-edge back gesture guard
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (activeTurn || showCoverFlap || contentsOpen || e.touches.length !== 1) return;
    const touch = e.touches[0];
    if (touch.clientX < EDGE_GUARD_PX) {
      touchTrackRef.current.active = false;
      return;
    }
    touchTrackRef.current = {
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      lockedAxis: 'none',
      lastDx: 0,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const track = touchTrackRef.current;
    if (!track.active || e.touches.length !== 1) return;

    const dx = e.touches[0].clientX - track.startX;
    const dy = e.touches[0].clientY - track.startY;
    track.lastDx = dx;

    if (track.lockedAxis === 'none') {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        track.lockedAxis = 'vertical';
        setDragTiltDeg(0);
        return;
      }
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        track.lockedAxis = 'horizontal';
      }
    }

    if (track.lockedAxis === 'horizontal' && !reducedMotion) {
      if (dx < 0 && canGoNext) {
        const lift = Math.max(-44, (dx / 240) * 44);
        setDragTiltDeg(lift);
      } else if (dx > 0 && canGoPrev) {
        const lift = Math.min(20, (dx / 240) * 20);
        setDragTiltDeg(lift);
      }
    }
  };

  const handleTouchEnd = () => {
    const track = touchTrackRef.current;
    if (!track.active) return;
    track.active = false;

    const dx = track.lastDx;
    const currentTilt = dragTiltDeg;
    setDragTiltDeg(0);

    if (track.lockedAxis !== 'horizontal') return;

    if (dx <= -SWIPE_COMMIT_PX && canGoNext) {
      handleGoNext(currentTilt < 0 ? currentTilt : 0);
    } else if (dx >= SWIPE_COMMIT_PX && canGoPrev) {
      handleGoPrev();
    }
  };

  const basePageId: HandbookPageId = activeTurn
    ? activeTurn.direction === 'forward'
      ? activeTurn.enteringPageId
      : activeTurn.leavingPageId
    : currentPageId;

  const turningLeafPageId: HandbookPageId | null = activeTurn
    ? activeTurn.direction === 'forward'
      ? activeTurn.leavingPageId
      : activeTurn.enteringPageId
    : null;

  const displayedPageNumber =
    HANDBOOK_PAGE_ORDER.indexOf(activeTurn ? activeTurn.enteringPageId : currentPageId) + 1;

  if (!dict) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={coverCopy.title}
        data-testid="partner-handbook-reader"
        className="fixed inset-0 z-[120] h-[100dvh] w-full bg-[#1C1815]/84 backdrop-blur-[3px] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-[320px] aspect-[3/4] rounded-r-[14px] rounded-l-[5px] overflow-hidden shadow-2xl">
          <PartnerHandbookBookObject
            title={coverCopy.title}
            size="cover-flap"
            editionLabel={coverCopy.coverEditionLabel}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dict.controls.dialogAria}
      data-testid="partner-handbook-reader"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="fixed inset-0 z-[120] h-[100dvh] w-full bg-[#1C1815]/84 backdrop-blur-[3px] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] overflow-hidden"
    >
      {/* Top minimal chrome: Contents (16px), Calm/3D toggle (14px), Close (16px) */}
      <header className="shrink-0 w-full max-w-[540px] mx-auto px-2.5 sm:px-3 pt-1.5 pb-1 flex items-center justify-between gap-1.5 sm:gap-2 text-[#FAF9F5]">
        <button
          type="button"
          data-testid="handbook-top-contents-btn"
          aria-expanded={contentsOpen}
          onClick={() => setContentsOpen((prev) => !prev)}
          className={`min-h-[44px] px-3 sm:px-3.5 rounded-xl border text-[16px] font-sans font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            contentsOpen
              ? 'border-[#C9AB76] bg-[#800020] text-[#FAF9F5]'
              : 'border-[#FAF9F5]/26 bg-[#FAF9F5]/10 hover:bg-[#FAF9F5]/18 text-[#FAF9F5]'
          }`}
        >
          <List size={17} strokeWidth={2} aria-hidden="true" />
          <span>{dict.controls.contents}</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="handbook-reduced-motion-toggle"
            aria-pressed={reducedMotion}
            aria-label={dict.controls.reducedMotionAria}
            onClick={() => setReducedMotion((prev) => !prev)}
            className="min-h-[44px] px-2.5 sm:px-3 rounded-xl border border-[#FAF9F5]/20 bg-[#FAF9F5]/8 hover:bg-[#FAF9F5]/16 text-[14px] font-sans font-semibold text-[#EAD3A6] whitespace-nowrap inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <BookOpen size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>{reducedMotion ? dict.controls.reducedMotionOn : dict.controls.reducedMotionOff}</span>
          </button>

          <button
            ref={closeBtnRef}
            type="button"
            data-testid="handbook-close-btn"
            aria-label={dict.controls.close}
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] px-3 sm:px-3.5 rounded-xl border border-[#FAF9F5]/28 bg-[#FAF9F5]/14 hover:bg-[#FAF9F5]/24 text-[#FAF9F5] text-[16px] font-sans font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <X size={18} strokeWidth={2.2} aria-hidden="true" />
            <span>{dict.controls.close}</span>
          </button>
        </div>
      </header>

      {/* Main Book Reading Stage — aged leather board frame + clean single-screen ivory page */}
      <main
        className="flex-1 min-h-0 w-full max-w-[520px] mx-auto px-2.5 sm:px-4 py-1 flex items-center justify-center"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="hb-reader-stage hb-reader-board-frame relative w-full h-full max-h-[760px] p-[3px] pr-[11px] rounded-r-[16px] rounded-l-[8px] flex">
          {/* Darkened, creased weathered oxblood leather spine with 4 raised bands */}
          <div
            aria-hidden="true"
            className="hb-book-spine relative w-4 sm:w-5 h-full rounded-l-[6px] flex flex-col justify-between py-10 px-[1.5px] shrink-0"
          >
            <span className="hb-spine-band block" />
            <span className="hb-spine-band block" />
            <span className="hb-spine-band block" />
            <span className="hb-spine-band block" />
            <span className="hb-ribbon-tail absolute -bottom-[11px] left-1/2 -translate-x-1/2 w-[9px] h-[14px]" />
          </div>

          {/* Layered Open Page Block */}
          <div className="hb-open-page-stack relative flex-1 min-w-0 h-full rounded-r-[12px]">
            <div
              key={reducedMotion ? currentPageId : 'stationary-base'}
              className={`w-full h-full ${reducedMotion ? 'hb-calm-fade' : ''}`}
              style={
                !activeTurn && dragTiltDeg !== 0
                  ? {
                      transformOrigin: 'left center',
                      transform: `rotateY(${dragTiltDeg}deg)`,
                      transition: 'none',
                    }
                  : undefined
              }
            >
              <PartnerHandbookPage
                pageId={basePageId}
                dict={dict}
                onGoNext={() => handleGoNext()}
                onOpenContents={() => setContentsOpen(true)}
                onEnlargeScreenshot={(shot) => setEnlargedScreenshot(shot)}
              />
            </div>

            {/* Cast shadow during 3D page turn */}
            {activeTurn && !reducedMotion && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-r-[12px] bg-gradient-to-r from-[#1E1A15]/32 via-[#1E1A15]/12 to-transparent ${
                  activeTurn.direction === 'forward'
                    ? 'hb-cast-shadow-forward'
                    : 'hb-cast-shadow-backward'
                }`}
              />
            )}

            {/* 3D Turning Page Leaf */}
            {activeTurn && turningLeafPageId && !reducedMotion && (
              <div
                aria-hidden="true"
                data-testid="handbook-turning-leaf"
                className={`hb-turning-leaf pointer-events-none absolute inset-0 z-20 ${
                  activeTurn.direction === 'forward' ? 'hb-turn-forward' : 'hb-turn-backward'
                }`}
                style={{ '--hb-start-deg': `${activeTurn.startDeg}deg` } as React.CSSProperties}
              >
                <div className="hb-leaf-face absolute inset-0">
                  <PartnerHandbookPage
                    pageId={turningLeafPageId}
                    dict={dict}
                    onGoNext={() => {}}
                    onOpenContents={() => {}}
                    isInertSnapshot={true}
                  />
                </div>

                <div className="hb-leaf-back absolute inset-0 rounded-l-[12px] rounded-r-[4px] border border-[#2D3025]/12 flex items-center justify-center">
                  <div className="opacity-25">
                    <HandbookCoverOrnament className="w-24 h-12" />
                  </div>
                </div>
              </div>
            )}

            {/* Hinged aged leather front cover opening animation */}
            {showCoverFlap && !reducedMotion && (
              <div
                aria-hidden="true"
                data-testid="handbook-cover-opening-flap"
                className="hb-cover-flap pointer-events-none absolute inset-0 z-30"
              >
                <PartnerHandbookBookObject
                  title={dict.title}
                  size="cover-flap"
                  editionLabel={dict.coverEditionLabel}
                />
              </div>
            )}

            {/* Direct 12-Page Contents Drawer Overlay inside the book */}
            {contentsOpen && (
              <div
                data-testid="handbook-contents-drawer"
                className="absolute inset-0 z-40 rounded-r-[12px] rounded-l-[3px] bg-[#FAF9F5] border border-[#B08D57]/55 flex flex-col overflow-hidden shadow-xl"
              >
                <div className="shrink-0 px-4 py-3 border-b border-[#2D3025]/14 flex items-center justify-between gap-2 bg-[#F4EFE3]">
                  <div className="text-left">
                    <h3 className="font-serif text-[20px] font-bold text-[#1E2019] leading-tight">
                      {dict.labels.contentsTitle}
                    </h3>
                    <p className="font-sans text-[14px] font-medium text-[#2D3025]/75">
                      {dict.labels.contentsSubtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="handbook-contents-close-btn"
                    onClick={() => setContentsOpen(false)}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#2D3025]/20 text-[#1E2019] inline-flex items-center justify-center cursor-pointer"
                    aria-label={dict.controls.close}
                  >
                    <X size={18} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </div>

                <nav
                  aria-label={dict.labels.contentsTitle}
                  className="flex-1 min-h-0 overflow-y-auto px-3 py-2 divide-y divide-[#2D3025]/12"
                >
                  {dict.contents.map((item) => {
                    const isActive = item.pageId === currentPageId;
                    return (
                      <button
                        key={item.pageId}
                        type="button"
                        data-testid={`handbook-contents-item-${item.number}`}
                        onClick={() => navigateToPage(item.pageId)}
                        className={`w-full min-h-[48px] px-2.5 py-2 rounded-lg text-left flex items-center gap-3 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#800020]/10 text-[#800020]'
                            : 'hover:bg-[#B08D57]/12 text-[#1E2019]'
                        }`}
                      >
                        <span className="font-serif text-[16px] font-bold tabular-nums text-[#7D5E32] w-6 shrink-0">
                          {item.number}
                        </span>
                        <span className="font-serif text-[17px] font-bold leading-snug flex-1">
                          {item.title}
                        </span>
                        <ChevronRight size={17} strokeWidth={2} className="text-[#800020] shrink-0" aria-hidden="true" />
                      </button>
                    );
                  })}
                </nav>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Single Unified Bottom Navigation Bar (01 / 12 .. 12 / 12) */}
      <footer
        data-testid="handbook-unified-nav"
        className="shrink-0 w-full max-w-[540px] mx-auto px-2.5 sm:px-3 pt-1.5 pb-2 flex items-center justify-between gap-2 text-[#FAF9F5]"
      >
        <button
          type="button"
          data-testid="handbook-prev-btn"
          disabled={!canGoPrev || Boolean(activeTurn)}
          onClick={() => handleGoPrev()}
          className={`min-h-[44px] min-w-[104px] sm:min-w-[118px] px-3 sm:px-4 rounded-xl border text-[16px] font-sans font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1 transition-colors ${
            canGoPrev && !activeTurn
              ? 'border-[#FAF9F5]/26 bg-[#FAF9F5]/10 hover:bg-[#FAF9F5]/18 text-[#FAF9F5] cursor-pointer'
              : 'border-[#FAF9F5]/12 text-[#FAF9F5]/34 cursor-not-allowed'
          }`}
        >
          <ChevronLeft size={18} strokeWidth={2.1} aria-hidden="true" />
          <span>{dict.controls.previousPage}</span>
        </button>

        <span
          aria-live="polite"
          data-testid="handbook-page-counter"
          className="font-sans text-[15px] font-semibold tracking-[0.08em] text-[#EAD3A6] tabular-nums whitespace-nowrap shrink-0"
        >
          {dict.controls.pageOf(displayedPageNumber, HANDBOOK_PAGE_ORDER.length)}
        </span>

        <button
          type="button"
          data-testid="handbook-next-btn"
          disabled={!canGoNext || Boolean(activeTurn)}
          onClick={() => handleGoNext()}
          className={`min-h-[44px] min-w-[104px] sm:min-w-[118px] px-3 sm:px-4 rounded-xl border text-[16px] font-sans font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1 transition-colors ${
            canGoNext && !activeTurn
              ? 'border-[#C9AB76]/55 bg-[#800020] hover:bg-[#660019] text-[#FAF9F5] cursor-pointer'
              : 'border-[#FAF9F5]/12 text-[#FAF9F5]/34 cursor-not-allowed'
          }`}
        >
          <span>{dict.controls.nextPage}</span>
          <ChevronRight size={18} strokeWidth={2.1} aria-hidden="true" />
        </button>
      </footer>

      {/* Tap-to-enlarge genuine IDEMO screenshot lightbox */}
      {enlargedScreenshot && (
        <HandbookEnlargedScreenshotModal
          screenshot={enlargedScreenshot}
          lang={dict.lang}
          onClose={() => setEnlargedScreenshot(null)}
        />
      )}
    </div>
  );
};

export default PartnerHandbookReader;
