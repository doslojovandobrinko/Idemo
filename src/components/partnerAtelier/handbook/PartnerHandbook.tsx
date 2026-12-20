/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Pocket Handbook — Self-Contained Entry Component
 *
 * - Keeps initial closed-book rendering lightweight by lazy-loading
 *   `PartnerHandbookReader` via React.lazy (bundled into dist/assets/
 *   for offline availability under the existing Service Worker architecture).
 * - Never auto-opens.
 * - Preserves and restores underlying portal scroll position & trigger focus on close.
 * - Reused identically in both Unlocked Partner Community (compact invitation)
 *   and Authenticated Partner Atelier (discreet secondary access point).
 */

import React, { Suspense, useCallback, useRef, useState } from 'react';
import { PartnerHandbookCover } from './PartnerHandbookCover';

const LazyPartnerHandbookReader = React.lazy(() => import('./PartnerHandbookReader'));

export interface PartnerHandbookProps {
  language?: string | null;
  variant: 'community-invitation' | 'atelier-link';
  /** Reference to the Partner Portal outer scroll container so scroll position is preserved and restored on close */
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onInteractionHaptic?: (pattern?: number | number[]) => void;
}

export const PartnerHandbook: React.FC<PartnerHandbookProps> = ({
  language,
  variant,
  scrollContainerRef,
  onInteractionHaptic,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const savedScrollTopRef = useRef<number>(0);
  const lastFocusedElementRef = useRef<HTMLElement | null>(null);

  const handleOpen = useCallback(() => {
    onInteractionHaptic?.(8);
    if (scrollContainerRef?.current) {
      savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    if (typeof document !== 'undefined') {
      lastFocusedElementRef.current = document.activeElement as HTMLElement | null;
    }
    setIsOpen(true);
  }, [onInteractionHaptic, scrollContainerRef]);

  const handleClose = useCallback(() => {
    onInteractionHaptic?.(6);
    setIsOpen(false);

    const restoreState = () => {
      if (scrollContainerRef?.current) {
        scrollContainerRef.current.scrollTop = savedScrollTopRef.current;
      }
      if (
        lastFocusedElementRef.current &&
        typeof lastFocusedElementRef.current.focus === 'function'
      ) {
        lastFocusedElementRef.current.focus();
      }
    };

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(restoreState);
    } else {
      restoreState();
    }
  }, [onInteractionHaptic, scrollContainerRef]);

  return (
    <>
      <PartnerHandbookCover
        language={language}
        variant={variant}
        onOpen={handleOpen}
      />

      {isOpen && (
        <Suspense
          fallback={
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-[120] h-[100dvh] bg-[#1F1D19]/75 flex items-center justify-center"
            >
              <div className="px-5 py-3 rounded-xl bg-[#FAF9F5] border border-[#B08D57]/40 font-serif text-[15px] text-[#2D3025]">
                …
              </div>
            </div>
          }
        >
          <LazyPartnerHandbookReader
            language={language}
            onClose={handleClose}
          />
        </Suspense>
      )}
    </>
  );
};
