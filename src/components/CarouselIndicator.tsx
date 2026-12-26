/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Universal Carousel Indicator
 *
 * Creator-approved visual specification:
 * - Elongated oxblood (#800020) active indicator
 * - Small sage rounded-square inactive indicators progressively fading in both directions
 * - Thin oxblood directional chevrons (< / >)
 * - Strictly bounded to at most 7 visible indicators (even on 190+ item collections)
 * - Accessible 44x44px directional touch targets, keyboard focus rings, and optional live-region counter
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface CarouselIndicatorProps {
  /** Total number of slides/items in the carousel. Hidden when <= 1. */
  total: number;
  /** Zero-based active slide index. */
  activeIndex: number;
  /** Called when user activates a directional chevron or clicks a visible indicator. */
  onChange?: (nextIndex: number) => void;
  /** Optional explicit previous/next handlers (fall back to onChange(activeIndex ± 1)). */
  onPrev?: () => void;
  onNext?: () => void;
  /** Accessible navigation landmark label. */
  ariaLabel?: string;
  prevLabel?: string;
  nextLabel?: string;
  /** Optional test IDs to preserve existing E2E hooks cleanly. */
  testId?: string;
  prevTestId?: string;
  nextTestId?: string;
  /** Optional screen-reader counter text (e.g. "1 of 4") with optional testId. */
  counterText?: string;
  counterTestId?: string;
  /** Optional wrapper classes for spacing/alignment. */
  className?: string;
  /** Compact spacing variant for dense strips (e.g. Quick Facts / Partner Hero footer). */
  compact?: boolean;
}

const MAX_VISIBLE_INDICATORS = 7;

export function computeCarouselIndicatorWindow(
  total: number,
  activeIndex: number,
  maxVisible = MAX_VISIBLE_INDICATORS
): { start: number; end: number; clampedActive: number } {
  if (total <= 0) {
    return { start: 0, end: -1, clampedActive: 0 };
  }
  const clampedActive = Math.max(0, Math.min(total - 1, activeIndex));
  if (total <= maxVisible) {
    return { start: 0, end: total - 1, clampedActive };
  }
  const half = Math.floor(maxVisible / 2);
  const start = Math.max(0, Math.min(total - maxVisible, clampedActive - half));
  const end = Math.min(total - 1, start + maxVisible - 1);
  return { start, end, clampedActive };
}

export function getIndicatorSquareOpacity(distance: number): number {
  if (distance <= 0) return 1;
  if (distance === 1) return 0.72;
  if (distance === 2) return 0.44;
  if (distance === 3) return 0.24;
  if (distance === 4) return 0.16;
  return 0.12;
}

export const CarouselIndicator: React.FC<CarouselIndicatorProps> = ({
  total,
  activeIndex,
  onChange,
  onPrev,
  onNext,
  ariaLabel = 'Carousel navigation',
  prevLabel = 'Previous slide',
  nextLabel = 'Next slide',
  testId,
  prevTestId,
  nextTestId,
  counterText,
  counterTestId,
  className = '',
  compact = false,
}) => {
  if (!Number.isFinite(total) || total <= 1) {
    return null;
  }

  const { start, end, clampedActive } = computeCarouselIndicatorWindow(total, activeIndex);
  const canGoPrev = clampedActive > 0;
  const canGoNext = clampedActive < total - 1;
  const isInteractive = Boolean(onChange || onPrev || onNext);

  const handlePrev = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!canGoPrev) return;
    if (onPrev) {
      onPrev();
    } else if (onChange) {
      onChange(clampedActive - 1);
    }
  };

  const handleNext = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!canGoNext) return;
    if (onNext) {
      onNext();
    } else if (onChange) {
      onChange(clampedActive + 1);
    }
  };

  const visibleIndices: number[] = [];
  for (let i = start; i <= end; i += 1) {
    visibleIndices.push(i);
  }

  return (
    <nav
      aria-label={ariaLabel}
      data-testid={testId || 'idemo-carousel-indicator'}
      data-active-index={clampedActive}
      data-total-items={total}
      className={`flex items-center justify-center ${compact ? 'gap-1' : 'gap-2'} select-none ${className}`}
    >
      <button
        type="button"
        data-testid={prevTestId}
        aria-label={prevLabel}
        disabled={!canGoPrev || !isInteractive}
        onClick={handlePrev}
        style={{ touchAction: 'manipulation' }}
        className="min-w-[44px] min-h-[44px] -my-2 flex items-center justify-center rounded-full text-[#800020] hover:bg-[#800020]/[0.06] active:scale-95 disabled:opacity-25 disabled:pointer-events-none transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F5]"
      >
        <ChevronLeft size={16} strokeWidth={1.65} aria-hidden="true" />
      </button>

      <div
        className="flex items-center justify-center gap-[7px] px-0.5"
        role="group"
        aria-label={`${clampedActive + 1} / ${total}`}
      >
        {visibleIndices.map((idx) => {
          const isActive = idx === clampedActive;
          const distance = Math.abs(idx - clampedActive);
          const opacity = getIndicatorSquareOpacity(distance);

          if (onChange) {
            return (
              <button
                key={idx}
                type="button"
                aria-label={`Slide ${idx + 1} of ${total}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isActive) onChange(idx);
                }}
                style={{ touchAction: 'manipulation' }}
                className="relative flex items-center justify-center py-2.5 px-[1px] -my-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-sm"
              >
                <span
                  aria-hidden="true"
                  style={isActive ? undefined : { opacity }}
                  className={
                    isActive
                      ? 'block h-[6px] w-[22px] rounded-[3px] bg-[#800020] transition-all duration-250 ease-out'
                      : 'block h-[6px] w-[6px] rounded-[1.5px] bg-[#7E8B75] transition-all duration-250 ease-out'
                  }
                />
              </button>
            );
          }

          return (
            <span
              key={idx}
              aria-hidden="true"
              style={isActive ? undefined : { opacity }}
              className={
                isActive
                  ? 'block h-[6px] w-[22px] rounded-[3px] bg-[#800020] transition-all duration-250 ease-out'
                  : 'block h-[6px] w-[6px] rounded-[1.5px] bg-[#7E8B75] transition-all duration-250 ease-out'
              }
            />
          );
        })}
      </div>

      {counterText && (
        <span
          data-testid={counterTestId}
          aria-live="polite"
          className="sr-only"
        >
          {counterText}
        </span>
      )}

      <button
        type="button"
        data-testid={nextTestId}
        aria-label={nextLabel}
        disabled={!canGoNext || !isInteractive}
        onClick={handleNext}
        style={{ touchAction: 'manipulation' }}
        className="min-w-[44px] min-h-[44px] -my-2 flex items-center justify-center rounded-full text-[#800020] hover:bg-[#800020]/[0.06] active:scale-95 disabled:opacity-25 disabled:pointer-events-none transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F5]"
      >
        <ChevronRight size={16} strokeWidth={1.65} aria-hidden="true" />
      </button>
    </nav>
  );
};

export default CarouselIndicator;
