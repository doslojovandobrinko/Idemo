/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Standardised Dark Sage Contextual Assistance Button ("?")
 *
 * Standardised across all 17 visitor-facing help mounts:
 * - Visible diameter: 24px circular satin dark sage button (#596B50)
 * - Minimum interactive touch target: 44 × 44px
 * - Precisely centered crisp off-white question mark (#FAF9F5)
 * - Immediate zero-delay Contextual Quick Help sheet opening (eliminates 95ms lag)
 * - Tactile physical press state + subtle existing-platform haptic pulse
 * - Strictly stops event propagation so underlying cards/forms are never triggered
 * - Restores keyboard focus to itself when Quick Help or the Handbook closes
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
    setIsDepressed(false);
    ctx.openCompanion({
      contextId: context,
      originEl: buttonRef.current,
      mode: 'quick-help',
    });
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
        setIsDepressed(false);
      }}
      onPointerCancel={() => setIsDepressed(false)}
      onPointerLeave={() => setIsDepressed(false)}
      onTouchStart={handleStopBubble}
      className={`tc-help-btn group relative inline-flex items-center justify-center w-[44px] h-[44px] min-w-[44px] min-h-[44px] -m-[10px] shrink-0 rounded-full cursor-pointer select-none bg-transparent border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F5] ${className}`}
    >
      <span className="tc-help-orb-well" aria-hidden="true">
        <span className="tc-help-orb">
          <span className="tc-help-mark">?</span>
        </span>
      </span>
    </button>
  );
};
