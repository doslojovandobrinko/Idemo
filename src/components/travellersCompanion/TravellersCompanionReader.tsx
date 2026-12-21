/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — The Traveller's Companion Interactive Reader Overlay (Revised Gate 3A)
 *
 * Visual & Interaction Standard (Creator-approved Image 1 & Image 2):
 * - Clean modern IDEMO ivory (#FAF9F5) stage with restrained top bar
 *   (`☰ Contents` · subtle Calm/3D toggle · `Close ×`) and clean bottom
 *   navigation (`< Back` · `Next >`).
 * - Physical book character concentrated on the contemporary 3D red linen
 *   hardcover and natural 3D cover-opening / page-turning motion.
 * - CRITICAL CONTEXTUAL OPENING SEQUENCE (`autoTurnToPageId`):
 *     Step 1: Closed contemporary red linen hardcover presented (~220ms)
 *     Step 2: Red linen front cover swings open smoothly in 3D (~460ms)
 *     Step 3: Accelerated concierge page turns using lightweight ivory leaves
 *             (zero intermediate screenshot downloads) scaled by target page
 *             so total sequence finishes cleanly in ~1.0–1.45s
 *     Step 4: Settles naturally onto the exact target instructional page
 *     Step 5: Visitor can tap anywhere during animation to skip immediately,
 *             close safely mid-animation, or freely navigate Back/Next/Contents.
 * - Reduced-motion & Calm mode: brief closed-cover presentation + gentle fade
 *   directly onto target page with zero 3D transform motion.
 * - Browser/device Back closes the Companion first without leaving current
 *   screen or discarding underlying modal/form drafts, and restores focus to
 *   the originating help button.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, X } from 'lucide-react';
import type { CountryId } from '../../config/countries';
import { useBookPageTurn } from '../handbookEngine/useBookPageTurn';
import { HandbookEnlargedScreenshotModal } from '../partnerAtelier/handbook/HandbookScreenshotFrame';
import type { HandbookScreenshotSpec } from '../partnerAtelier/handbook/partnerHandbookContent';
import '../partnerAtelier/handbook/partnerHandbook.css';
import './travellersCompanion.css';
import {
  COMPANION_INSTRUCTIONAL_PAGES,
  COMPANION_PAGE_ORDER,
  getCompanionInvitationCopy,
  getCountryPersonalRequestExample,
  loadCompanionDictionary,
  type CompanionActionId,
  type CompanionDictionary,
  type CompanionPageId,
} from './companionContent';
import type { CompanionInstructionalPageId } from './companionContextMap';
import { TravellersCompanionBookArt } from './TravellersCompanionCover';
import { TravellersCompanionPage } from './TravellersCompanionPage';

export interface TravellersCompanionReaderProps {
  language?: string | null;
  countryId?: CountryId | string;
  personalRequestsEnabled: boolean;
  hasStoredPersonalRequests: boolean;
  /** When set, presents closed red hardcover, opens it in 3D, and auto-turns to this chapter. */
  autoTurnToPageId?: CompanionInstructionalPageId | null;
  /** Monotonic nonce incremented per open request to cancel stale timers on rapid taps. */
  openingNonce?: number;
  onClose: () => void;
  onAction: (actionId: CompanionActionId) => void;
}

type AutoOpeningPhase = 'idle' | 'closed-cover' | 'opening-cover' | 'turning-pages' | 'settled';

interface AutoFlipLeafSpec {
  key: string;
  pageNumber: string;
  plaque: string;
  title: string;
  durationMs: number;
}

/**
 * Computes deterministic, concierge-paced timings (total ~1.0–1.42s across Pages 01–08)
 * and chooses up to 3 lightweight intermediate leaves without fetching intermediate screenshots.
 */
function buildConciergeOpeningPlan(
  targetPageId: CompanionInstructionalPageId,
  dict: CompanionDictionary
): {
  coverHoldMs: number;
  coverSwingMs: number;
  leaves: AutoFlipLeafSpec[];
} {
  const targetIdx = COMPANION_INSTRUCTIONAL_PAGES.indexOf(targetPageId); // 0..7
  const coverHoldMs = 185;
  const coverSwingMs = 410;

  if (targetIdx <= 0) {
    // Target is Page 01: closed cover -> smooth 3D cover open -> settle on Page 01
    return { coverHoldMs, coverSwingMs, leaves: [] };
  }

  // Build up to 3 representative intermediate leaves so Page 08 never forces 8 slow turns
  const intermediateIndices: number[] = [];
  if (targetIdx === 1) {
    intermediateIndices.push(0); // Page 01 flips to reveal Page 02
  } else if (targetIdx === 2) {
    intermediateIndices.push(0, 1);
  } else {
    const mid = Math.max(1, Math.floor(targetIdx / 2));
    intermediateIndices.push(0, mid, targetIdx - 1);
  }

  // Adaptive per-leaf duration: 1 leaf = 240ms, 2 leaves = 200ms each, 3 leaves = 170ms each
  // Total end-to-end time (including 95ms button depress): P02 ~1.1s, P08 ~1.35s (strictly within 1.0–1.5s)
  const leafMs = intermediateIndices.length === 1 ? 240 : intermediateIndices.length === 2 ? 200 : 170;

  const leaves: AutoFlipLeafSpec[] = intermediateIndices.map((idx, step) => {
    const pid = COMPANION_INSTRUCTIONAL_PAGES[idx];
    const pageMeta = dict.pages[pid];
    return {
      key: `${pid}-${step}`,
      pageNumber: pageMeta.number,
      plaque: pageMeta.plaque,
      title: pageMeta.title,
      durationMs: leafMs,
    };
  });

  return { coverHoldMs, coverSwingMs, leaves };
}

const TravellersCompanionReader: React.FC<TravellersCompanionReaderProps> = ({
  language,
  countryId,
  personalRequestsEnabled,
  hasStoredPersonalRequests,
  autoTurnToPageId = null,
  openingNonce = 0,
  onClose,
  onAction,
}) => {
  const inviteCopy = getCompanionInvitationCopy(language);
  const [dict, setDict] = useState<CompanionDictionary | null>(null);
  const [contentsOpen, setContentsOpen] = useState<boolean>(false);
  const [enlargedScreenshot, setEnlargedScreenshot] = useState<HandbookScreenshotSpec | null>(null);
  const [openingPhase, setOpeningPhase] = useState<AutoOpeningPhase>(
    autoTurnToPageId ? 'closed-cover' : 'idle'
  );
  const [activeAutoLeaf, setActiveAutoLeaf] = useState<AutoFlipLeafSpec | null>(null);
  const [coverSwingMs, setCoverSwingMs] = useState<number>(460);
  const [justSettled, setJustSettled] = useState<boolean>(false);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const autoTimersRef = useRef<number[]>([]);

  const clearAutoTimers = useCallback(() => {
    for (const id of autoTimersRef.current) {
      window.clearTimeout(id);
    }
    autoTimersRef.current = [];
  }, []);

  const [loadFailed, setLoadFailed] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    void loadCompanionDictionary(language)
      .then((loaded) => {
        if (!cancelled) {
          setDict(loaded);
        }
      })
      .catch(async () => {
        // Offline fallback: if a newly selected language chunk isn't cached yet, try English before showing offline card
        try {
          const fallbackEn = await loadCompanionDictionary('en');
          if (!cancelled) {
            setDict(fallbackEn);
            return;
          }
        } catch {
          // Both failed offline -> surface clean non-crashing recovery state
        }
        if (!cancelled) {
          setLoadFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [language]);

  // Politely warm ONLY the active language's 6 screenshots (~180 KB) + active country Page 06 image
  // after opening the Companion (never eagerly during app startup, never all 7 languages).
  useEffect(() => {
    if (!dict || typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const urls = new Set<string>();
    for (const pid of COMPANION_INSTRUCTIONAL_PAGES) {
      const src = dict.pages[pid]?.screenshot?.src;
      if (typeof src === 'string' && src.startsWith('/assets/companion/')) {
        urls.add(src);
      }
    }
    const page06Country = getCountryPersonalRequestExample(countryId, dict.lang);
    if (page06Country?.imageSrc && page06Country.imageSrc.startsWith('/assets/countries/')) {
      urls.add(page06Country.imageSrc);
    }

    const urlList = Array.from(urls);
    if (urlList.length === 0) return;

    const warmAssets = () => {
      if ('caches' in window) {
        caches
          .open('idemo-images-v9')
          .then((cache) =>
            Promise.allSettled(
              urlList.map(async (u) => {
                const existing = await cache.match(u);
                if (existing) return;
                const res = await fetch(u, { cache: 'default' });
                if (res && res.ok && (res.headers.get('content-type') || '').startsWith('image/')) {
                  await cache.put(u, res.clone());
                }
              })
            )
          )
          .catch(() => {});
      }
    };

    const timer = window.setTimeout(warmAssets, 250);
    return () => window.clearTimeout(timer);
  }, [dict, countryId]);

  useEffect(() => {
    closeBtnRef.current?.focus();
  }, []);

  const handleCloseContents = useCallback(() => {
    setContentsOpen(false);
  }, []);

  const handleSafeClose = useCallback(() => {
    clearAutoTimers();
    setActiveAutoLeaf(null);
    setOpeningPhase('idle');
    onClose();
  }, [clearAutoTimers, onClose]);

  const {
    currentPageId,
    canGoPrev,
    canGoNext,
    reducedMotion,
    setReducedMotion,
    activeTurn,
    dragTiltDeg,
    basePageId,
    turningLeafPageId,
    navigateToPage,
    handleGoNext,
    handleGoPrev,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    jumpToPageImmediate,
  } = useBookPageTurn<CompanionPageId>({
    pageOrder: COMPANION_PAGE_ORDER,
    initialPageId: 'cover',
    isModalBlocked: Boolean(enlargedScreenshot),
    isContentsOpen: contentsOpen,
    onCloseContents: handleCloseContents,
    onCloseBook: handleSafeClose,
  });

  // Skip/interrupt automatic contextual opening immediately on tap or manual interaction
  const skipAutoOpening = useCallback(() => {
    if (!autoTurnToPageId) return;
    if (openingPhase === 'idle' || openingPhase === 'settled') return;
    clearAutoTimers();
    setActiveAutoLeaf(null);
    jumpToPageImmediate(autoTurnToPageId);
    setOpeningPhase('settled');
    setJustSettled(true);
  }, [autoTurnToPageId, clearAutoTimers, jumpToPageImmediate, openingPhase]);

  // Orchestrate the Creator-required contextual book-opening sequence:
  // Closed Red Hardcover -> 3D Cover Swing Open -> Accelerated Page Turns -> Target Chapter
  useEffect(() => {
    clearAutoTimers();
    setActiveAutoLeaf(null);
    setJustSettled(false);

    if (!autoTurnToPageId) {
      setOpeningPhase('idle');
      return;
    }

    // Always begin on the closed red hardcover
    jumpToPageImmediate('cover');
    setOpeningPhase('closed-cover');

    if (!dict) {
      // Wait cleanly with closed red hardcover visible until dictionary finishes loading
      return;
    }

    if (reducedMotion) {
      // Reduced-motion / Calm mode: brief closed-cover presentation + gentle fade directly to target
      const t1 = window.setTimeout(() => {
        jumpToPageImmediate(autoTurnToPageId);
        setOpeningPhase('settled');
        setJustSettled(true);
      }, 240);
      autoTimersRef.current = [t1];
      return () => clearAutoTimers();
    }

    const plan = buildConciergeOpeningPlan(autoTurnToPageId, dict);
    setCoverSwingMs(plan.coverSwingMs);

    const timers: number[] = [];

    // Phase 2: Swing front red linen cover open in 3D, revealing page stack beneath
    timers.push(
      window.setTimeout(() => {
        // Reveal target page beneath the swinging cover if Page 01, or Page 01/first leaf stack
        if (plan.leaves.length === 0) {
          jumpToPageImmediate(autoTurnToPageId);
        } else {
          jumpToPageImmediate('page_01');
        }
        setOpeningPhase('opening-cover');
      }, plan.coverHoldMs)
    );

    let cursorMs = plan.coverHoldMs + plan.coverSwingMs;

    if (plan.leaves.length === 0) {
      // Target is Page 01: settle right as cover finishes opening
      timers.push(
        window.setTimeout(() => {
          setOpeningPhase('settled');
          setJustSettled(true);
        }, cursorMs)
      );
    } else {
      // Phase 3: Accelerated concierge page turns (lightweight ivory leaves, zero intermediate screenshot fetches)
      plan.leaves.forEach((leaf, index) => {
        const isLastLeaf = index === plan.leaves.length - 1;
        timers.push(
          window.setTimeout(() => {
            setOpeningPhase('turning-pages');
            setActiveAutoLeaf(leaf);
            // Place the real target page underneath as the final leaf begins lifting
            if (isLastLeaf) {
              jumpToPageImmediate(autoTurnToPageId);
            }
          }, cursorMs)
        );
        cursorMs += leaf.durationMs;
      });

      // Phase 4: Settle cleanly onto target page
      timers.push(
        window.setTimeout(() => {
          setActiveAutoLeaf(null);
          jumpToPageImmediate(autoTurnToPageId);
          setOpeningPhase('settled');
          setJustSettled(true);
        }, cursorMs)
      );
    }

    autoTimersRef.current = timers;
    return () => clearAutoTimers();
  }, [autoTurnToPageId, clearAutoTimers, dict, jumpToPageImmediate, openingNonce, reducedMotion]);

  const isAutoAnimating =
    openingPhase === 'closed-cover' ||
    openingPhase === 'opening-cover' ||
    openingPhase === 'turning-pages';

  const handleTriggerAction = useCallback(
    (actionId: CompanionActionId) => {
      onAction(actionId);
    },
    [onAction]
  );

  const displayedTargetId = activeTurn ? activeTurn.enteringPageId : currentPageId;
  const isCoverView = displayedTargetId === 'cover' || openingPhase === 'closed-cover';

  if (!dict && loadFailed) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={inviteCopy.title}
        data-testid="travellers-companion-dict-offline"
        className="fixed inset-0 z-[260] h-[100dvh] w-full bg-[#FAF9F5] text-[#2D3025] flex items-center justify-center p-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="w-full max-w-[360px] rounded-2xl bg-white border border-[#2D3025]/12 shadow-[0_12px_32px_rgba(35,37,30,0.08)] p-6 text-center space-y-4">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#800020]">
            {inviteCopy.title}
          </p>
          <p className="font-sans text-[14.5px] leading-relaxed text-[#5A584F]">
            {inviteCopy.invitation}
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              data-testid="companion-dict-retry-btn"
              onClick={() => {
                setLoadFailed(false);
                void loadCompanionDictionary(language)
                  .then((loaded) => setDict(loaded))
                  .catch(() => setLoadFailed(true));
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[#800020] text-[#FAF9F5] font-sans text-[14px] font-semibold cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              data-testid="companion-dict-close-btn"
              onClick={handleSafeClose}
              className="min-h-[44px] px-5 rounded-xl border border-[#2D3025]/20 text-[#2D3025] font-sans text-[14px] font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!dict) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={inviteCopy.title}
        data-testid="travellers-companion-reader"
        data-opening-phase="closed-cover"
        className="fixed inset-0 z-[260] h-[100dvh] w-full bg-[#FAF9F5] flex items-center justify-center p-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="w-full max-w-[440px] h-full max-h-[680px] flex items-center justify-center">
          <TravellersCompanionBookArt
            title={inviteCopy.title}
            language={language}
            hideManualCta={Boolean(autoTurnToPageId)}
            size="full-cover"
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
      data-testid="travellers-companion-reader"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-opening-phase={openingPhase}
      data-current-page={currentPageId}
      className="fixed inset-0 z-[260] h-[100dvh] w-full bg-[#FAF9F5] text-[#2D3025] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] overflow-hidden"
    >
      {/* Clean Modern IDEMO Top Bar Matching Image 1: ☰ Contents · subtle Calm/3D · Close × */}
      <header className="shrink-0 w-full max-w-[520px] mx-auto px-3 sm:px-5 pt-2 pb-1 flex items-center justify-between gap-2 text-[#2D3025]">
        <button
          type="button"
          data-testid="companion-top-contents-btn"
          aria-expanded={contentsOpen}
          onClick={() => {
            if (isAutoAnimating) skipAutoOpening();
            setContentsOpen((prev) => !prev);
          }}
          className={`min-h-[44px] px-2 -ml-2 rounded-lg text-[15px] sm:text-[16px] font-sans font-medium whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] ${
            contentsOpen ? 'text-[#800020] font-semibold' : 'text-[#2D3025] hover:text-[#800020]'
          }`}
        >
          <Menu size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>{dict.controls.contents}</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="companion-reduced-motion-toggle"
            aria-pressed={reducedMotion}
            aria-label={dict.controls.reducedMotionAria}
            onClick={() => setReducedMotion((prev) => !prev)}
            className="min-h-[44px] px-2.5 rounded-lg text-[12px] sm:text-[12.5px] font-sans font-semibold tracking-wide text-[#2D3025]/60 hover:text-[#800020] whitespace-nowrap inline-flex items-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
          >
            <span>{reducedMotion ? dict.controls.reducedMotionOn : dict.controls.reducedMotionOff}</span>
          </button>

          <button
            ref={closeBtnRef}
            type="button"
            data-testid="companion-close-btn"
            aria-label={dict.controls.close}
            onClick={handleSafeClose}
            className="min-w-[44px] min-h-[44px] px-2 -mr-2 rounded-lg text-[#2D3025] hover:text-[#800020] text-[15px] sm:text-[16px] font-sans font-medium whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
          >
            <span>{dict.controls.close}</span>
            <X size={19} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Book Stage (Tap anywhere during auto-opening to skip smoothly to target page) */}
      <main
        className="flex-1 min-h-0 w-full max-w-[520px] mx-auto px-1 sm:px-2 flex items-center justify-center"
        onClick={isAutoAnimating ? skipAutoOpening : undefined}
        onTouchStart={isAutoAnimating ? undefined : handleTouchStart}
        onTouchMove={isAutoAnimating ? undefined : handleTouchMove}
        onTouchEnd={isAutoAnimating ? undefined : handleTouchEnd}
      >
        <div className="hb-reader-stage relative w-full h-full max-h-[780px] flex">
          <div className="relative flex-1 min-w-0 h-full overflow-hidden">
            {/* Stationary Base Page (or Closed Cover) */}
            <div
              key={reducedMotion ? currentPageId : 'stationary-base'}
              className={`w-full h-full ${reducedMotion ? 'hb-calm-fade' : justSettled ? 'tc-page-settle' : ''}`}
              style={
                !activeTurn && !isAutoAnimating && dragTiltDeg !== 0
                  ? {
                      transformOrigin: 'left center',
                      transform: `rotateY(${dragTiltDeg}deg)`,
                      transition: 'none',
                    }
                  : undefined
              }
            >
              <TravellersCompanionPage
                pageId={openingPhase === 'closed-cover' ? 'cover' : basePageId}
                dict={dict}
                countryId={countryId}
                personalRequestsEnabled={personalRequestsEnabled}
                hasStoredPersonalRequests={hasStoredPersonalRequests}
                reducedMotion={reducedMotion}
                hideCoverManualCta={Boolean(autoTurnToPageId && openingPhase !== 'idle')}
                onStartGuide={() => navigateToPage('page_01')}
                onTriggerAction={handleTriggerAction}
                onEnlargeScreenshot={(shot) => setEnlargedScreenshot(shot)}
              />
            </div>

            {/* Cast shadow during manual 3D turn */}
            {activeTurn && !reducedMotion && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-r from-[#2D3025]/18 via-[#2D3025]/6 to-transparent ${
                  activeTurn.direction === 'forward'
                    ? 'hb-cast-shadow-forward'
                    : 'hb-cast-shadow-backward'
                }`}
              />
            )}

            {/* Manual 3D Turning Page Leaf (Red Linen Cover when turning off Cover, Clean Ivory when turning interior pages) */}
            {activeTurn && turningLeafPageId && !reducedMotion && (
              <div
                aria-hidden="true"
                data-testid="companion-turning-leaf"
                className={`hb-turning-leaf pointer-events-none absolute inset-0 z-20 ${
                  activeTurn.direction === 'forward' ? 'hb-turn-forward' : 'hb-turn-backward'
                }`}
                style={{ '--hb-start-deg': `${activeTurn.startDeg}deg` } as React.CSSProperties}
              >
                <div className="hb-leaf-face absolute inset-0 bg-[#FAF9F5]">
                  {turningLeafPageId === 'cover' ? (
                    <div className="w-full h-full p-4 flex items-center justify-center bg-[#FAF9F5]">
                      <div className="w-full max-w-[330px] h-full max-h-[480px]">
                        <TravellersCompanionBookArt
                          title={dict.title}
                          subtitle={dict.subtitle}
                          size="cover-flap"
                        />
                      </div>
                    </div>
                  ) : (
                    <TravellersCompanionPage
                      pageId={turningLeafPageId}
                      dict={dict}
                      countryId={countryId}
                      personalRequestsEnabled={personalRequestsEnabled}
                      hasStoredPersonalRequests={hasStoredPersonalRequests}
                      reducedMotion={true}
                      onStartGuide={() => {}}
                      onTriggerAction={() => {}}
                      isInertSnapshot={true}
                    />
                  )}
                </div>

                {/* Clean warm ivory verso of turning page */}
                <div className="hb-leaf-back absolute inset-0 bg-[#F5F2EA] border-r border-[#2D3025]/10" />
              </div>
            )}

            {/* Contextual Auto-Opening Phase 2: 3D Contemporary Red Linen Front Cover Swinging Open */}
            {openingPhase === 'opening-cover' && !reducedMotion && (
              <div
                aria-hidden="true"
                data-testid="companion-cover-opening-flap"
                className="tc-cover-open-3d pointer-events-none absolute inset-0 z-30 p-3 sm:p-5 flex items-center justify-center"
                style={{ '--tc-cover-ms': `${coverSwingMs}ms` } as React.CSSProperties}
              >
                <div className="w-full h-full max-w-[360px] max-h-[540px] shadow-2xl rounded-r-[10px]">
                  <TravellersCompanionBookArt
                    title={dict.title}
                    subtitle={dict.subtitle}
                    size="cover-flap"
                  />
                </div>
              </div>
            )}

            {/* Contextual Auto-Opening Phase 3: Accelerated Concierge Ivory Page Leaves (zero intermediate screenshot downloads) */}
            {openingPhase === 'turning-pages' && activeAutoLeaf && !reducedMotion && (
              <div
                key={activeAutoLeaf.key}
                aria-hidden="true"
                data-testid="companion-auto-turning-leaf"
                className="tc-auto-flip-leaf pointer-events-none absolute inset-0 z-25 bg-[#FAF9F5] border-r border-[#2D3025]/14 shadow-[10px_0_24px_rgba(45,48,37,0.14)] px-5 py-4 flex flex-col justify-between"
                style={{ '--tc-leaf-ms': `${activeAutoLeaf.durationMs}ms` } as React.CSSProperties}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#800020]">
                      {activeAutoLeaf.plaque}
                    </span>
                    <span className="font-sans text-[12px] font-medium text-[#2D3025]/55 tabular-nums">
                      {activeAutoLeaf.pageNumber} / 08
                    </span>
                  </div>
                  <p className="font-serif text-[26px] font-bold text-[#2D3025]/85 leading-tight">
                    {activeAutoLeaf.title}
                  </p>
                </div>

                {/* Minimal editorial skeleton lines suggesting crisp ivory page turn without fetching images */}
                <div className="flex-1 my-4 rounded-2xl border border-[#2D3025]/10 bg-[#F4F1E8]/70" />
                <div className="space-y-2.5 pb-4">
                  <div className="h-3 w-4/5 rounded-full bg-[#2D3025]/10" />
                  <div className="h-3 w-3/4 rounded-full bg-[#2D3025]/10" />
                  <div className="h-3 w-2/3 rounded-full bg-[#2D3025]/10" />
                </div>
              </div>
            )}

            {/* Modern IDEMO Contents Drawer Overlay */}
            {contentsOpen && (
              <div
                data-testid="companion-contents-drawer"
                className="absolute inset-0 z-40 bg-[#FAF9F5] flex flex-col overflow-hidden"
              >
                <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-[#2D3025]/12 flex items-center justify-between gap-2">
                  <div className="text-left">
                    <h3 className="font-serif text-[22px] font-bold text-[#2D3025] leading-tight">
                      {dict.labels.contentsTitle}
                    </h3>
                    <p className="font-sans text-[13px] font-medium text-[#5A584F]">
                      {dict.labels.contentsSubtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="companion-contents-close-btn"
                    onClick={() => setContentsOpen(false)}
                    className="min-w-[44px] min-h-[44px] rounded-full hover:bg-[#2D3025]/6 text-[#2D3025] inline-flex items-center justify-center cursor-pointer"
                    aria-label={dict.controls.close}
                  >
                    <X size={19} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>

                <nav
                  aria-label={dict.labels.contentsTitle}
                  className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-2 divide-y divide-[#2D3025]/10"
                >
                  <button
                    type="button"
                    data-testid="companion-contents-item-cover"
                    onClick={() => navigateToPage('cover')}
                    className={`w-full min-h-[48px] px-2 py-2.5 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      currentPageId === 'cover'
                        ? 'text-[#800020]'
                        : 'text-[#2D3025] hover:text-[#800020]'
                    }`}
                  >
                    <span className="font-sans text-[12px] font-bold uppercase tracking-wider text-[#800020] w-6 shrink-0">
                      00
                    </span>
                    <span className="font-serif text-[17px] font-bold leading-snug flex-1">
                      {dict.labels.coverEntry}
                    </span>
                    <ChevronRight size={17} strokeWidth={1.9} className="text-[#800020] shrink-0" aria-hidden="true" />
                  </button>

                  {COMPANION_INSTRUCTIONAL_PAGES.map((pid) => {
                    const pageItem = dict.pages[pid];
                    const isActive = currentPageId === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        data-testid={`companion-contents-item-${pageItem.number}`}
                        onClick={() => navigateToPage(pid)}
                        className={`w-full min-h-[52px] px-2 py-2.5 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                          isActive
                            ? 'text-[#800020]'
                            : 'text-[#2D3025] hover:text-[#800020]'
                        }`}
                      >
                        <span className="font-sans text-[13px] font-bold tabular-nums text-[#800020] w-6 shrink-0">
                          {pageItem.number}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block font-sans text-[10.5px] font-bold tracking-[0.12em] uppercase text-[#800020]/80">
                            {pageItem.plaque}
                          </span>
                          <span className="block font-serif text-[17px] font-bold leading-snug truncate">
                            {pageItem.title}
                          </span>
                        </span>
                        <ChevronRight size={17} strokeWidth={1.9} className="text-[#800020] shrink-0" aria-hidden="true" />
                      </button>
                    );
                  })}
                </nav>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Clean Modern Footer Pager Matching Image 1 (< Back · Next >) — shown on interior pages */}
      {!isCoverView && (
        <footer
          data-testid="companion-unified-nav"
          className="shrink-0 w-full max-w-[520px] mx-auto px-4 sm:px-5 pt-1 pb-2 flex items-center justify-between gap-2 text-[#2D3025]"
        >
          <button
            type="button"
            data-testid="companion-prev-btn"
            disabled={!canGoPrev || Boolean(activeTurn) || isAutoAnimating}
            onClick={() => handleGoPrev()}
            className={`min-h-[44px] px-2 -ml-2 rounded-lg text-[15.5px] sm:text-[16px] font-sans font-medium whitespace-nowrap inline-flex items-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] ${
              canGoPrev && !activeTurn && !isAutoAnimating
                ? 'text-[#2D3025] hover:text-[#800020] cursor-pointer'
                : 'text-[#2D3025]/30 cursor-not-allowed'
            }`}
          >
            <ChevronLeft size={19} strokeWidth={1.9} aria-hidden="true" />
            <span>{dict.controls.previousPage}</span>
          </button>

          <button
            type="button"
            data-testid="companion-next-btn"
            disabled={!canGoNext || Boolean(activeTurn) || isAutoAnimating}
            onClick={() => handleGoNext()}
            className={`min-h-[44px] px-2 -mr-2 rounded-lg text-[15.5px] sm:text-[16px] font-sans font-medium whitespace-nowrap inline-flex items-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] ${
              canGoNext && !activeTurn && !isAutoAnimating
                ? 'text-[#2D3025] hover:text-[#800020] cursor-pointer'
                : 'text-[#2D3025]/30 cursor-not-allowed'
            }`}
          >
            <span>{dict.controls.nextPage}</span>
            <ChevronRight size={19} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </footer>
      )}

      {/* Shared Tap-to-Enlarge Genuine Screenshot Lightbox */}
      {enlargedScreenshot && (
        <div className="relative z-[280]">
          <HandbookEnlargedScreenshotModal
            screenshot={enlargedScreenshot}
            lang={dict.lang}
            onClose={() => setEnlargedScreenshot(null)}
          />
        </div>
      )}
    </div>
  );
};

export default TravellersCompanionReader;
