/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Horizontal Scroll Navigation Wrapper
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface HorizontalScrollNavProps {
  children: React.ReactNode;
  trackRef?: React.MutableRefObject<HTMLDivElement | null>;
  className?: string;
  trackClassName?: string;
  onScroll?: React.UIEventHandler<HTMLDivElement>;
  fadeBg?: string;
  role?: React.AriaRole;
  ariaLabel?: string;
  testId?: string;
  prevLabel?: string;
  nextLabel?: string;
}

const OVERFLOW_EPSILON_PX = 2;

export const HorizontalScrollNav: React.FC<HorizontalScrollNavProps> = ({
  children,
  trackRef,
  className = '',
  trackClassName = '',
  onScroll,
  fadeBg = '#FAF9F5',
  role,
  ariaLabel,
  testId,
  prevLabel = 'Scroll categories left',
  nextLabel = 'Scroll categories right',
}) => {
  const internalRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const setMergedRef = useCallback(
    (node: HTMLDivElement | null) => {
      internalRef.current = node;
      if (trackRef) {
        trackRef.current = node;
      }
    },
    [trackRef]
  );

  const updateOverflowState = useCallback(() => {
    const el = internalRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    if (maxScrollLeft <= OVERFLOW_EPSILON_PX) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > OVERFLOW_EPSILON_PX);
    setCanScrollRight(el.scrollLeft < maxScrollLeft - OVERFLOW_EPSILON_PX);
  }, []);

  const scheduleUpdate = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      updateOverflowState();
    });
  }, [updateOverflowState]);

  useEffect(() => {
    updateOverflowState();
    const el = internalRef.current;
    if (!el) return;

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => scheduleUpdate());
      ro.observe(el);
    }

    let mo: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver(() => scheduleUpdate());
      mo.observe(el, { childList: true, subtree: false });
    }

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [scheduleUpdate, updateOverflowState]);

  const handleTrackScroll: React.UIEventHandler<HTMLDivElement> = (e) => {
    scheduleUpdate();
    onScroll?.(e);
  };

  const scrollByDirection = (dir: -1 | 1) => {
    const el = internalRef.current;
    if (!el) return;
    const step = Math.max(120, Math.round(el.clientWidth * 0.68));
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    el.scrollBy({
      left: dir * step,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  return (
    <div className={`relative group/hscroll ${className}`}>
      <div
        ref={setMergedRef}
        role={role}
        aria-label={ariaLabel}
        data-testid={testId}
        onScroll={handleTrackScroll}
        className={`idemo-hscroll-track overflow-x-auto ${trackClassName}`}
      >
        {children}
      </div>

      {canScrollLeft && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pl-0.5 pr-4"
          style={{
            background: `linear-gradient(90deg, ${fadeBg} 42%, rgba(250,249,245,0) 100%)`,
          }}
        >
          <button
            type="button"
            aria-label={prevLabel}
            onClick={() => scrollByDirection(-1)}
            style={{ touchAction: 'manipulation' }}
            className="pointer-events-auto w-7 h-7 min-h-[36px] flex items-center justify-center rounded-full text-[#800020] hover:bg-[#800020]/[0.08] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
          >
            <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}

      {canScrollRight && (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pr-0.5 pl-4"
          style={{
            background: `linear-gradient(270deg, ${fadeBg} 42%, rgba(250,249,245,0) 100%)`,
          }}
        >
          <button
            type="button"
            aria-label={nextLabel}
            onClick={() => scrollByDirection(1)}
            style={{ touchAction: 'manipulation' }}
            className="pointer-events-auto w-7 h-7 min-h-[36px] flex items-center justify-center rounded-full text-[#800020] hover:bg-[#800020]/[0.08] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
          >
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};

export default HorizontalScrollNav;
