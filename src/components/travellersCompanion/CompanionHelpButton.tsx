/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Premium 3D Lighter Sage Contextual Assistance Button ("Show me how")
 *
 * Standardised across all IDEMO help buttons:
 * - Visible diameter: 24px circular convex satin lighter sage button (#65765F)
 * - Minimum interactive touch target: 44 × 44px
 * - Precisely centered crisp off-white question mark (#FAF9F5)
 * - Tactile physical depression on press (1.5px down, 0.95 scale, recessed shadow)
 * - Gentle existing-platform haptic pulse (zero new dependencies)
 * - Strictly stops event propagation so underlying cards/forms are never triggered
 * - Restores keyboard focus to itself when The Traveller's Companion closes
 */

import React, { useRef, useState } from 'react';
import {
  getCompanionHelpAriaLabel,
  resolveCompanionHelpContext,
  type CompanionHelpContextId,
} from './companionContextMap';
import { useTravellersCompanionHelp } from './TravellersCompanionContext';
import './travellersCompanion.css';

export interface CompanionHelpButtonProps {
  context: CompanionHelpContextId;
  className?: string;
  /** Optional explicit aria-label override (defaults to localized context label). */
  ariaLabel?: string;
  /** Optional custom testId (defaults to `companion-help-${context}`). */
  testId?: string;
}

export const CompanionHelpButton: React.FC<CompanionHelpButtonProps> = ({
  context,
  className = '',
  ariaLabel,
  testId,
}) => {
  const ctx = useTravellersCompanionHelp();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const [isDepressed, setIsDepressed] = useState(false);

  if (!ctx) return null;

  const mapping = resolveCompanionHelpContext(context);
  const label = ariaLabel || getCompanionHelpAriaLabel(context, ctx.language);

  const handleStopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const handleActivate = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    ctx.triggerHaptic?.(6);
    setIsDepressed(true);

    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const originEl = buttonRef.current;

    if (prefersReduced) {
      setIsDepressed(false);
      ctx.openCompanion({ contextId: context, originEl });
      return;
    }

    // Brief 95ms tactile depression before presenting the closed red hardcover
    pressTimerRef.current = window.setTimeout(() => {
      setIsDepressed(false);
      pressTimerRef.current = null;
      ctx.openCompanion({ contextId: context, originEl });
    }, 95);
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      data-testid={testId || `companion-help-${context}`}
      data-help-context={context}
      data-help-target-page={mapping.pageId}
      data-pressed={isDepressed ? 'true' : 'false'}
      aria-label={label}
      title={label}
      onClick={handleActivate}
      onPointerDown={(e) => {
        e.stopPropagation();
        setIsDepressed(true);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        if (pressTimerRef.current === null) setIsDepressed(false);
      }}
      onPointerCancel={() => {
        if (pressTimerRef.current === null) setIsDepressed(false);
      }}
      onPointerLeave={() => {
        if (pressTimerRef.current === null) setIsDepressed(false);
      }}
      onTouchStart={handleStopBubble}
      className={`tc-help-btn group relative inline-flex items-center justify-center w-[44px] h-[44px] min-w-[44px] min-h-[44px] -m-[10px] shrink-0 rounded-full cursor-pointer select-none bg-transparent border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65765F] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F5] ${className}`}
    >
      <span className="tc-help-orb-well" aria-hidden="true">
        <span className="tc-help-orb">
          <span className="tc-help-mark">?</span>
        </span>
      </span>
    </button>
  );
};
