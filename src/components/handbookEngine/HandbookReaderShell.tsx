/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Universal Handbook Engine — Shared Editorial Handbook Reader Shell
 *
 * Pure, audience-independent layout implementing the approved Universal Handbook
 * Design Standard across Partner and Studio (Visitor remains untouched per
 * Creator decision to avoid unnecessary rewrite):
 *   - Header: < Back · authentic <IdemoLogo /> · ☰ Contents
 *   - Rule-flanked uppercase kicker ("PARTNER HANDBOOK" / "STUDIO HANDBOOK")
 *   - Horizontal scrollable chapter tab strip with #596B50 active underline
 *   - Ink-black #191919 editorial serif title
 *   - Shallow panoramic 780×360 monochrome graphite illustration (collapses
 *     cleanly on missing/offline error — zero broken icons or blank gaps)
 *   - Clean numbered #596B50 instruction list + extensible body slots for
 *     warnings, prerequisites, expandable screenshots, search, and walkthroughs
 *   - Sticky dark-sage #596B50 Return CTA + accessible Prev/Next navigation
 *
 * Zero business logic, zero permission resolution, zero network calls.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, X } from 'lucide-react';
import IdemoLogo from '../IdemoLogo';

export interface HandbookReaderTabItem {
  id: string;
  label: string;
  number?: string;
}

export interface HandbookReaderShellProps {
  /** e.g. "PARTNER HANDBOOK" or "STUDIO HANDBOOK" */
  kicker: string;
  dialogAriaLabel: string;
  tabs: readonly HandbookReaderTabItem[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  /** Optional index metadata for footer pagination */
  activeIndex: number;
  totalCount: number;
  onPrev?: () => void;
  onNext?: () => void;
  prevLabel?: string;
  nextLabel?: string;
  /** Close handler (restores originating state) */
  onClose: () => void;
  backAriaLabel?: string;
  contentsAriaLabel?: string;
  contentsTitle?: string;
  contentsSubtitle?: string;
  /** Optional custom contents sheet content (e.g. categorized Studio chapters) */
  renderContentsBody?: (closeContents: () => void) => React.ReactNode;
  /** Optional right-header action slot (e.g. Studio search button) */
  headerExtra?: React.ReactNode;
  /** Optional top bar inside scroll body (e.g. Studio search input or Partner sub-bar) */
  topBodySlot?: React.ReactNode;
  /** Chapter heading */
  title: string;
  subtitle?: string;
  /** Optional monochrome graphite panoramic illustration */
  illustration?: {
    src: string;
    alt: string;
    testId?: string;
  };
  /** Optional slot directly beneath title (e.g. role notice or topic filter buttons) */
  belowTitleSlot?: React.ReactNode;
  /** Main instructional body rendered cleanly under the illustration */
  children: React.ReactNode;
  /** Sticky bottom return CTA */
  returnLabel: string;
  /** Disable keyboard Escape / swipe when a nested overlay (e.g. screenshot lightbox) is open */
  suspendGlobalShortcuts?: boolean;
  /** Presentation mode: full-screen modal (Partner / mobile Studio) or embedded panel (desktop Studio) */
  mode?: 'overlay' | 'embedded';
  testId?: string;
  returnBtnTestId?: string;
  /** Optional swipe edge guard (defaults to 24px to preserve native OS back-swipe) */
  edgeGuardPx?: number;
}

const HISTORY_MARKER_KEY = '__idemoHandbookReader';

export const HandbookReaderShell: React.FC<HandbookReaderShellProps> = ({
  kicker,
  dialogAriaLabel,
  tabs,
  activeTabId,
  onSelectTab,
  activeIndex,
  totalCount,
  onPrev,
  onNext,
  prevLabel = 'Back',
  nextLabel = 'Next',
  onClose,
  backAriaLabel = 'Back',
  contentsAriaLabel = 'Contents',
  contentsTitle = 'Contents',
  contentsSubtitle,
  renderContentsBody,
  headerExtra,
  topBodySlot,
  title,
  subtitle,
  illustration,
  belowTitleSlot,
  children,
  returnLabel,
  suspendGlobalShortcuts = false,
  mode = 'overlay',
  testId = 'handbook-reader-shell',
  returnBtnTestId = 'handbook-reader-return-btn',
  edgeGuardPx = 24,
}) => {
  const [isContentsOpen, setIsContentsOpen] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const tabStripRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const historyPushedRef = useRef<boolean>(false);
  const closingViaPopRef = useRef<boolean>(false);

  const isOverlay = mode === 'overlay';

  const closeCleanly = useCallback(() => {
    if (isOverlay && historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      closingViaPopRef.current = true;
      window.history.back();
      return;
    }
    historyPushedRef.current = false;
    onClose();
  }, [isOverlay, onClose]);

  // Reset scroll to top & keep active tab scrolled gently into view
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
    const strip = tabStripRef.current;
    if (strip) {
      const btn = strip.querySelector(`[data-hb-tab="${activeTabId}"]`) as HTMLElement | null;
      if (btn && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' });
      }
    }
  }, [activeTabId]);

  // Overlay keyboard & browser back support
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isOverlay) {
      try {
        const currentState =
          window.history.state && typeof window.history.state === 'object'
            ? window.history.state
            : {};
        if (!currentState[HISTORY_MARKER_KEY]) {
          window.history.pushState({ ...currentState, [HISTORY_MARKER_KEY]: true }, '');
          historyPushedRef.current = true;
        }
      } catch {
        historyPushedRef.current = false;
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (suspendGlobalShortcuts) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isContentsOpen) {
          setIsContentsOpen(false);
        } else {
          closeCleanly();
        }
      } else if (!isContentsOpen && e.key === 'ArrowLeft' && onPrev && activeIndex > 0) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        onPrev();
      } else if (
        !isContentsOpen &&
        e.key === 'ArrowRight' &&
        onNext &&
        activeIndex < totalCount - 1
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        onNext();
      }
    };

    const onPopState = () => {
      if (!isOverlay) return;
      if (closingViaPopRef.current) {
        closingViaPopRef.current = false;
        onClose();
        return;
      }
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    if (isOverlay) {
      window.addEventListener('popstate', onPopState);
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (isOverlay) {
        window.removeEventListener('popstate', onPopState);
      }
    };
  }, [
    isOverlay,
    isContentsOpen,
    suspendGlobalShortcuts,
    activeIndex,
    totalCount,
    onPrev,
    onNext,
    closeCleanly,
    onClose,
  ]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (suspendGlobalShortcuts || isContentsOpen) return;
    const x = e.touches[0]?.clientX ?? 0;
    const y = e.touches[0]?.clientY ?? 0;
    if (x < edgeGuardPx || x > window.innerWidth - edgeGuardPx) {
      touchStartXRef.current = null;
      return;
    }
    touchStartXRef.current = x;
    touchStartYRef.current = y;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (suspendGlobalShortcuts || isContentsOpen || touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const endY = e.changedTouches[0]?.clientY ?? (touchStartYRef.current ?? 0);
    const dx = endX - touchStartXRef.current;
    const dy = endY - (touchStartYRef.current ?? endY);
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && onNext && activeIndex < totalCount - 1) onNext();
      if (dx > 0 && onPrev && activeIndex > 0) onPrev();
    }
  };

  const illustrationFailed = illustration ? Boolean(failedSrcs[illustration.src]) : true;
  const pageCounter = `${String(activeIndex + 1).padStart(2, '0')} / ${String(totalCount).padStart(
    2,
    '0'
  )}`;

  const innerContent = (
    <div
      data-testid={testId}
      className={`flex flex-col bg-[#FAF9F5] text-[#191919] font-sans ${
        isOverlay
          ? 'w-full max-w-[680px] h-[100dvh] sm:h-[min(92dvh,880px)] sm:rounded-[24px] sm:border sm:border-[#E4E0D6] sm:shadow-2xl overflow-hidden'
          : 'w-full h-full overflow-hidden border-l border-[#E4E0D6]'
      }`}
    >
      {/* Top Bar: < · IDEMO wordmark · Contents */}
      <header className="px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2 flex items-center justify-between gap-2 shrink-0 bg-[#FAF9F5]">
        <button
          type="button"
          onClick={closeCleanly}
          aria-label={backAriaLabel}
          className="min-w-[44px] min-h-[44px] -ml-2 rounded-full text-[#191919] hover:text-[#596B50] hover:bg-black/[0.04] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50]"
        >
          <ChevronLeft size={22} strokeWidth={1.9} />
        </button>

        <div className="flex items-center justify-center shrink-0" aria-hidden="true">
          <IdemoLogo className="h-[19px] w-auto" />
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {headerExtra}
          <button
            type="button"
            onClick={() => setIsContentsOpen(true)}
            aria-label={contentsAriaLabel}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-full text-[#191919] hover:text-[#596B50] hover:bg-black/[0.04] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50]"
          >
            <Menu size={20} strokeWidth={1.85} />
          </button>
        </div>
      </header>

      {/* Rule-flanked uppercase Handbook kicker */}
      <div className="px-6 pb-2 flex items-center gap-3 shrink-0">
        <span className="h-px flex-1 bg-[#D8D3C8]" aria-hidden="true" />
        <span className="font-sans text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#4E4C46] whitespace-nowrap">
          {kicker}
        </span>
        <span className="h-px flex-1 bg-[#D8D3C8]" aria-hidden="true" />
      </div>

      {/* Horizontal Chapter Tab Strip */}
      <div
        ref={tabStripRef}
        role="tablist"
        aria-label={kicker}
        className="px-4 flex items-end gap-5 overflow-x-auto no-scrollbar border-b border-[#E4E0D6] shrink-0"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-hb-tab={tab.id}
              data-testid={`handbook-shell-tab-${tab.id}`}
              onClick={() => onSelectTab(tab.id)}
              className={`relative pb-2.5 pt-1 text-[13.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:text-[#191919] ${
                isActive
                  ? 'font-semibold text-[#191919]'
                  : 'font-medium text-[#5A5851] hover:text-[#191919]'
              }`}
            >
              {tab.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-t-full bg-[#596B50]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Optional top slot inside body (e.g. Studio live search input) */}
      {topBodySlot && <div className="shrink-0">{topBodySlot}</div>}

      {/* Scrollable Editorial Body */}
      <div
        ref={scrollBodyRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 pt-5 pb-6"
      >
        <div className="text-center">
          <h1
            data-testid={`${testId}-title`}
            className="font-serif text-[28px] sm:text-[31px] font-bold tracking-tight text-[#191919] leading-[1.12] [text-wrap:balance]"
          >
            {title}
          </h1>
          {subtitle && (
            <p className="font-sans text-[14px] text-[#4E4C46] leading-relaxed mt-2 max-w-[46ch] mx-auto">
              {subtitle}
            </p>
          )}
        </div>

        {belowTitleSlot && <div className="mt-3.5">{belowTitleSlot}</div>}

        {/* Monochrome panoramic graphite illustration (collapses seamlessly if unavailable) */}
        {illustration && !illustrationFailed && (
          <figure className="mt-4 mb-4 mx-auto max-w-[460px]">
            <div className="w-full aspect-[780/360] max-h-[175px] flex items-center justify-center overflow-hidden bg-[#FAF9F5]">
              <img
                src={illustration.src}
                alt={illustration.alt}
                data-testid={illustration.testId}
                loading="eager"
                decoding="async"
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (!img.complete || img.naturalWidth < 120) {
                    setFailedSrcs((prev) => ({ ...prev, [illustration.src]: true }));
                  }
                }}
                onError={() => {
                  setFailedSrcs((prev) => ({ ...prev, [illustration.src]: true }));
                }}
                className="w-full h-full object-contain select-none"
              />
            </div>
          </figure>
        )}

        {/* Instructional Body */}
        <div className="mt-3">{children}</div>

        {/* Footer Chapter Navigation */}
        {totalCount > 1 && (
          <div className="mt-6 pt-3.5 border-t border-[#E4E0D6] flex items-center justify-between gap-2 text-[14px]">
            <button
              type="button"
              disabled={!onPrev || activeIndex <= 0}
              onClick={onPrev}
              className="min-h-[40px] px-2 -ml-2 inline-flex items-center gap-1 font-medium text-[#191919] hover:text-[#596B50] disabled:opacity-35 disabled:cursor-default transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
              <span>{prevLabel}</span>
            </button>

            <span className="font-mono text-[12px] tracking-[0.08em] text-[#5A5851] tabular-nums">
              {pageCounter}
            </span>

            <button
              type="button"
              disabled={!onNext || activeIndex >= totalCount - 1}
              onClick={onNext}
              className="min-h-[40px] px-2 -mr-2 inline-flex items-center gap-1 font-medium text-[#191919] hover:text-[#596B50] disabled:opacity-35 disabled:cursor-default transition-colors cursor-pointer"
            >
              <span>{nextLabel}</span>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Sticky Bottom Dark-Sage Return Action */}
      <footer className="px-5 pt-3 pb-[max(env(safe-area-inset-bottom),14px)] bg-[#FAF9F5] border-t border-[#E4E0D6] shrink-0">
        <button
          type="button"
          data-testid={returnBtnTestId}
          onClick={closeCleanly}
          className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#596B50] hover:bg-[#4C5C44] active:bg-[#42503B] text-[#FAF9F5] font-sans text-[15px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
        >
          {returnLabel}
        </button>
      </footer>

      {/* Contents Drawer Sheet */}
      {isContentsOpen && (
        <div className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center sm:p-4">
          <div
            className="fixed inset-0 bg-[#191919]/40 backdrop-blur-[1px]"
            onClick={() => setIsContentsOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={contentsTitle}
            className="relative z-10 w-full max-w-[440px] max-h-[82dvh] flex flex-col bg-[#FAF9F5] text-[#191919] rounded-t-[24px] sm:rounded-[22px] border border-[#E4E0D6] shadow-2xl overflow-hidden pb-[max(env(safe-area-inset-bottom),14px)]"
          >
            <div className="px-6 pt-5 pb-3.5 border-b border-[#E4E0D6] flex items-start justify-between gap-3 shrink-0">
              <div>
                <h2 className="font-serif text-[22px] font-bold text-[#191919] leading-tight">
                  {contentsTitle}
                </h2>
                {contentsSubtitle && (
                  <p className="font-sans text-[12.5px] text-[#4E4C46] mt-0.5">{contentsSubtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsContentsOpen(false)}
                aria-label="Close contents"
                className="min-w-[40px] min-h-[40px] -mr-2 rounded-full text-[#191919] hover:text-[#596B50] hover:bg-black/[0.04] flex items-center justify-center cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
              {renderContentsBody ? (
                renderContentsBody(() => setIsContentsOpen(false))
              ) : (
                <ul className="divide-y divide-[#E4E0D6]">
                  {tabs.map((tab, i) => {
                    const isActive = tab.id === activeTabId;
                    return (
                      <li key={tab.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTab(tab.id);
                            setIsContentsOpen(false);
                          }}
                          className={`w-full py-3 px-2.5 flex items-center gap-3 text-left rounded-lg transition-colors cursor-pointer ${
                            isActive ? 'bg-[#596B50]/10' : 'hover:bg-black/[0.03]'
                          }`}
                        >
                          <span className="font-mono text-[12px] font-semibold text-[#596B50] w-6 shrink-0 tabular-nums">
                            {tab.number ?? String(i + 1).padStart(2, '0')}
                          </span>
                          <span className="font-serif text-[16px] text-[#191919] flex-1 min-w-0 truncate">
                            {tab.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (!isOverlay) {
    return innerContent;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dialogAriaLabel}
      className="fixed inset-0 z-[130] h-[100dvh] bg-[#191919]/45 backdrop-blur-[1.5px] flex items-center justify-center sm:p-4"
    >
      {innerContent}
    </div>
  );
};

export default HandbookReaderShell;
