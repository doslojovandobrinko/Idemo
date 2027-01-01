/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Universal Handbook Engine — Shared Contextual Quick Help Bottom Sheet
 *
 * Pure, audience-independent presentation component implementing the approved
 * Universal Handbook Design Standard:
 *   - Warm ivory canvas (#FAF9F5)
 *   - Ink-black serif headings (#191919)
 *   - Near-black readable instruction text (#2D3025)
 *   - Dark sage interactive elements & outline icons (#596B50)
 *   - Delicate warm-grey hairline separators (#E4E0D6)
 *   - Zero oxblood chrome, zero business logic, zero permissions, zero network calls
 *
 * Supports all 6 dismissal paths: Got it, Close X, Backdrop tap, Swipe down,
 * Escape key, and browser Back button (without polluting history).
 */

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, BookOpen, X } from 'lucide-react';

export interface HandbookQuickHelpItem {
  icon: React.ReactNode;
  text: string;
  detail?: string;
}

export interface HandbookQuickHelpSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Discreet uppercase identification, e.g. "VISITOR HANDBOOK", "PARTNER HANDBOOK", "STUDIO HANDBOOK" */
  kicker: string;
  /** Feature-specific editorial serif title */
  title: string;
  /** Short italic benefit statement */
  benefit?: string;
  /** Optional concise operational items (typically 1–3) */
  items: readonly HandbookQuickHelpItem[];
  /** Optional quiet note (e.g., lifecycle restriction, safety prerequisite, or authority note) */
  note?: {
    text: string;
    tone?: 'neutral' | 'warning';
  };
  /** Primary dismiss button label (e.g. "Got it") */
  gotItLabel?: string;
  /** Optional link label to jump straight into the full Handbook chapter */
  allTopicsLabel?: string;
  /** Optional callback for "All topics" — receives close completion cleanly */
  onOpenAllTopics?: () => void;
  closeAriaLabel?: string;
  testId?: string;
  gotItTestId?: string;
  allTopicsTestId?: string;
}

export const HANDBOOK_COLORS = {
  ivory: '#FAF9F5',
  ink: '#191919',
  body: '#2D3025',
  muted: '#4E4C46',
  sage: '#596B50',
  sageHover: '#4C5C44',
  sageActive: '#42503B',
  separator: '#E4E0D6',
  rule: '#D8D3C8',
  warningBg: '#FBF5E8',
  warningBorder: '#DFCCA0',
  warningText: '#6F4E14',
} as const;

const SWIPE_DISMISS_THRESHOLD_PX = 84;
const HISTORY_MARKER_KEY = '__idemoHandbookQuickHelp';

export const HandbookQuickHelpSheet: React.FC<HandbookQuickHelpSheetProps> = ({
  isOpen,
  onClose,
  kicker,
  title,
  benefit,
  items,
  note,
  gotItLabel = 'Got it',
  allTopicsLabel,
  onOpenAllTopics,
  closeAriaLabel = 'Close help',
  testId = 'handbook-quick-help-sheet',
  gotItTestId = 'handbook-quick-help-got-it-btn',
  allTopicsTestId = 'handbook-quick-help-all-topics-btn',
}) => {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const historyPushedRef = useRef<boolean>(false);
  const closingViaPopRef = useRef<boolean>(false);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);

  const dismissCleanly = useCallback(
    (skipHistoryBack = false) => {
      setDragOffsetY(0);
      dragStartYRef.current = null;
      if (!skipHistoryBack && historyPushedRef.current && typeof window !== 'undefined') {
        historyPushedRef.current = false;
        closingViaPopRef.current = true;
        window.history.back();
        return;
      }
      historyPushedRef.current = false;
      onClose();
    },
    [onClose]
  );

  // Focus save/restore, Escape key, and clean browser Back support
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    lastFocusedRef.current = document.activeElement as HTMLElement | null;

    // Push a lightweight state entry so native/browser Back closes only this sheet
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

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        dismissCleanly(false);
      }
    };

    const onPopState = () => {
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

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('popstate', onPopState);

    // Move focus into the sheet dialog gently
    const raf = window.requestAnimationFrame(() => {
      sheetRef.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('popstate', onPopState);
      if (lastFocusedRef.current && typeof lastFocusedRef.current.focus === 'function') {
        try {
          lastFocusedRef.current.focus({ preventScroll: true });
        } catch {
          // Ignore focus errors if originating control unmounted
        }
      }
    };
  }, [isOpen, dismissCleanly, onClose]);

  const handleOpenAllTopics = useCallback(() => {
    if (!onOpenAllTopics) return;
    // Clear history marker without popping asynchronously into the full reader
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      try {
        const st =
          window.history.state && typeof window.history.state === 'object'
            ? { ...window.history.state }
            : {};
        delete st[HISTORY_MARKER_KEY];
        window.history.replaceState(st, '');
      } catch {
        // Ignore history restriction
      }
    }
    setDragOffsetY(0);
    onOpenAllTopics();
  }, [onOpenAllTopics]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = (e.touches[0]?.clientY ?? dragStartYRef.current) - dragStartYRef.current;
    if (delta > 0) {
      setDragOffsetY(Math.min(delta, 220));
    }
  };

  const handleTouchEnd = () => {
    if (dragOffsetY >= SWIPE_DISMISS_THRESHOLD_PX) {
      dismissCleanly(false);
    } else {
      setDragOffsetY(0);
    }
    dragStartYRef.current = null;
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[135] flex items-end sm:items-center justify-center sm:p-4"
      role="presentation"
      data-testid={`${testId}-backdrop`}
    >
      {/* Subtle dimmed overlay keeping originating screen visible behind */}
      <div
        className="fixed inset-0 bg-[#191919]/35 backdrop-blur-[1.5px] transition-opacity motion-reduce:transition-none"
        onClick={() => dismissCleanly(false)}
        aria-hidden="true"
      />

      {/* Compact editorial bottom sheet (mobile) / centered card (tablet & desktop) */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-testid={testId}
        style={{
          transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
        }}
        className="relative z-10 w-full max-w-[460px] max-h-[82dvh] flex flex-col bg-[#FAF9F5] text-[#191919] rounded-t-[26px] sm:rounded-[24px] border border-[#E4E0D6] shadow-[0_-10px_40px_rgba(25,25,25,0.16)] sm:shadow-[0_20px_60px_rgba(25,25,25,0.18)] outline-none overflow-hidden pb-[max(env(safe-area-inset-bottom),16px)] sm:pb-5 transition-transform duration-150 motion-reduce:transition-none"
      >
        {/* Discreet mobile drag handle */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="pt-2.5 pb-1 flex justify-center sm:hidden cursor-grab touch-none shrink-0"
          aria-hidden="true"
        >
          <span className="w-10 h-1 rounded-full bg-[#D8D3C8]" />
        </div>

        {/* Header */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="px-6 pt-3 sm:pt-5 pb-3 flex items-start justify-between gap-3 shrink-0"
        >
          <div className="min-w-0">
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4E4C46]">
              {kicker}
            </p>
            <h2
              id={titleId}
              className="font-serif text-[26px] sm:text-[28px] font-bold tracking-tight text-[#191919] leading-[1.15] mt-1"
            >
              {title}
            </h2>
            {benefit && (
              <p className="font-serif italic text-[15px] text-[#4A4944] leading-snug mt-1.5">
                {benefit}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => dismissCleanly(false)}
            aria-label={closeAriaLabel}
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-full text-[#191919] hover:text-[#596B50] hover:bg-black/[0.04] flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50]"
          >
            <X size={20} strokeWidth={1.8} />
          </button>
        </div>

        {/* Primary instructions */}
        <div className="px-6 overflow-y-auto flex-1 min-h-0">
          <ul className="divide-y divide-[#E4E0D6] border-t border-b border-[#E4E0D6]">
            {items.map((item, idx) => (
              <li key={idx} className="py-3 flex items-start gap-3.5">
                <span
                  className="text-[#596B50] mt-0.5 shrink-0 flex items-center justify-center w-5 h-5"
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <div className="min-w-0">
                  <p className="font-sans text-[14.5px] font-medium text-[#191919] leading-snug">
                    {item.text}
                  </p>
                  {item.detail && (
                    <p className="font-sans text-[13px] text-[#4E4C46] leading-relaxed mt-0.5">
                      {item.detail}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {note && (
            <p
              className={`mt-3 rounded-xl border px-3.5 py-2.5 text-[12.5px] leading-relaxed font-sans ${
                note.tone === 'warning'
                  ? 'bg-[#FBF5E8] border-[#DFCCA0] text-[#6F4E14]'
                  : 'bg-white/75 border-[#E4E0D6] text-[#4E4C46]'
              }`}
            >
              {note.text}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="px-6 pt-4 shrink-0 space-y-2.5">
          <button
            type="button"
            data-testid={gotItTestId}
            onClick={() => dismissCleanly(false)}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#596B50] hover:bg-[#4C5C44] active:bg-[#42503B] text-[#FAF9F5] font-sans text-[15px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
          >
            {gotItLabel}
          </button>

          {allTopicsLabel && onOpenAllTopics && (
            <div className="flex justify-center">
              <button
                type="button"
                data-testid={allTopicsTestId}
                onClick={handleOpenAllTopics}
                className="min-h-[40px] px-3 inline-flex items-center gap-2 text-[14px] font-medium text-[#47593F] hover:text-[#191919] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] rounded-lg"
              >
                <BookOpen size={15} strokeWidth={1.8} />
                <span className="underline underline-offset-4 decoration-[#596B50]/40">
                  {allTopicsLabel}
                </span>
                <ArrowRight size={14} strokeWidth={1.8} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HandbookQuickHelpSheet;
