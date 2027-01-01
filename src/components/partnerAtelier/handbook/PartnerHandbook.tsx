/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Self-Contained Lazy Entry Component
 *
 * - Keeps initial Partner screen rendering lightweight by lazy-loading
 *   `PartnerHandbookReader` via React.lazy.
 * - Supports optional `initialPageId` & controlled open state so contextual
 *   Quick Help "All topics" jumps straight into the exact originating chapter.
 * - Never auto-opens; preserves & restores underlying scroll position and focus.
 */

import React, { Suspense, useCallback, useRef, useState } from 'react';
import { PartnerHandbookCover } from './PartnerHandbookCover';
import type { HandbookPageId } from './partnerHandbookContent';
import type { PartnerLifecycleGuidanceState } from './partnerQuickHelpContent';

const LazyPartnerHandbookReader = React.lazy(() => import('./PartnerHandbookReader'));

export interface PartnerHandbookProps {
  language?: string | null;
  variant: 'community-invitation' | 'atelier-link';
  initialPageId?: HandbookPageId;
  lifecycleState?: PartnerLifecycleGuidanceState | null;
  /** Reference to the Partner Portal outer scroll container so scroll position is preserved and restored on close */
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onInteractionHaptic?: (pattern?: number | number[]) => void;
}

export const PartnerHandbook: React.FC<PartnerHandbookProps> = ({
  language,
  variant,
  initialPageId = 'page_01',
  lifecycleState,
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
        <Suspense fallback={null}>
          <LazyPartnerHandbookReader
            language={language}
            initialPageId={initialPageId}
            lifecycleState={lifecycleState}
            onClose={handleClose}
          />
        </Suspense>
      )}
    </>
  );
};
