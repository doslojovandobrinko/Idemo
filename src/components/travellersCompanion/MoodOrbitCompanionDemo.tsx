/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Isolated Read-Only Mood Orbit Demonstration (Page 02)
 *
 * Faithfully aligned with Creator-approved Image 1 (right-hand interior):
 * - Clean ivory (#FAF9F5) card with restrained hairline border (#2D3025/18)
 * - Four authentic production Mood Orbit axes (URBAN / NATURE / HEDONIST / ADVENTURER)
 * - Split charcoal/oxblood Mood Orb showing duration & budget cleanly inside the orb
 * - 3 tactile selector cards (1 MOVE · Mood, 2 RESIZE · Budget, 3 ROTATE · Time)
 *   matching Image 1's solid oxblood active card + hairline ivory inactive cards
 * - Cycles smoothly through MOVE → RESIZE → ROTATE → APPLY (or interactive tap on any card)
 *
 * Strictly isolated:
 * - Zero writes to visitor preferences, orbit state, or storage.
 * - Stops touch propagation on its mode buttons so page-turn swipes never clash.
 * - Honours prefers-reduced-motion and Calm mode automatically.
 */

import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Footprints,
  Maximize2,
  Move,
  RotateCw,
  Trees,
  Wine,
} from 'lucide-react';
import { getMoodOrbitCardLabels } from '../../data/moodOrbitLabels';
import { formatMoodBudgetDisplay, formatMoodDurationCompact } from '../../lib/moodOrbitRange';

type DemoStepId = 'move' | 'resize' | 'rotate' | 'apply';

interface DemoKeyFrame {
  id: DemoStepId;
  xPct: number;
  yPct: number;
  diameterPx: number;
  rotationDeg: number;
  budgetEur: number;
  hours: number;
}

const DEMO_FRAMES: readonly DemoKeyFrame[] = [
  {
    id: 'move',
    xPct: 60,
    yPct: 40,
    diameterPx: 54,
    rotationDeg: 0,
    budgetEur: 100,
    hours: 24,
  },
  {
    id: 'resize',
    xPct: 60,
    yPct: 40,
    diameterPx: 66,
    rotationDeg: 0,
    budgetEur: 220,
    hours: 24,
  },
  {
    id: 'rotate',
    xPct: 60,
    yPct: 40,
    diameterPx: 66,
    rotationDeg: 45,
    budgetEur: 220,
    hours: 72,
  },
  {
    id: 'apply',
    xPct: 60,
    yPct: 40,
    diameterPx: 66,
    rotationDeg: 45,
    budgetEur: 220,
    hours: 72,
  },
] as const;

export interface MoodOrbitCompanionDemoProps {
  language: string;
  reducedMotion: boolean;
  isInertSnapshot?: boolean;
  appliedFeedback: string;
}

export const MoodOrbitCompanionDemo: React.FC<MoodOrbitCompanionDemoProps> = ({
  language,
  reducedMotion,
  isInertSnapshot = false,
  appliedFeedback,
}) => {
  const labels = getMoodOrbitCardLabels(language);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [autoPlay, setAutoPlay] = useState<boolean>(!reducedMotion && !isInertSnapshot);

  useEffect(() => {
    setAutoPlay(!reducedMotion && !isInertSnapshot);
  }, [reducedMotion, isInertSnapshot]);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % DEMO_FRAMES.length);
    }, 1850);
    return () => window.clearInterval(timer);
  }, [autoPlay]);

  const frame = DEMO_FRAMES[stepIdx];
  const isApplyActive = frame.id === 'apply';
  const durationLabel = formatMoodDurationCompact(frame.hours, language);
  const budgetLabel = formatMoodBudgetDisplay(frame.budgetEur, language);

  const handleSelectStep = (idx: number) => {
    if (isInertSnapshot) return;
    setAutoPlay(false);
    setStepIdx(idx);
  };

  const icons = [Move, Maximize2, RotateCw] as const;

  return (
    <div
      data-testid="companion-mood-orbit-demo"
      data-demo-step={frame.id}
      className="w-full flex flex-col gap-2 select-none"
    >
      {/* Clean Modern Ivory Mood Orbit Field (matching Image 1 right panel) */}
      <div className="relative w-full h-[142px] sm:h-[186px] rounded-2xl bg-[#FAF9F5] border border-[#2D3025]/22 overflow-hidden">
        {/* Subtle concentric guidance rings & crosshair */}
        <svg
          viewBox="0 0 320 186"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle cx="160" cy="93" r="52" fill="none" stroke="#2D3025" strokeOpacity="0.16" strokeWidth="0.9" />
          <circle cx="160" cy="93" r="36" fill="none" stroke="#2D3025" strokeOpacity="0.14" strokeWidth="0.8" strokeDasharray="3 4" />
          <circle cx="160" cy="93" r="20" fill="none" stroke="#800020" strokeOpacity="0.22" strokeWidth="0.9" />
          <line x1="160" y1="41" x2="160" y2="145" stroke="#2D3025" strokeOpacity="0.2" strokeWidth="0.9" />
          <line x1="104" y1="93" x2="216" y2="93" stroke="#2D3025" strokeOpacity="0.2" strokeWidth="0.9" />
        </svg>

        {/* Four Production Axes with crisp minimal icons */}
        <div className="absolute top-1.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 text-[#2D3025]">
          <Building2 size={12} strokeWidth={1.8} aria-hidden="true" />
          <span className="font-sans text-[9.5px] font-bold tracking-[0.12em] uppercase leading-none">
            {labels.axis_urban}
          </span>
        </div>

        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 text-[#2D3025]">
          <Trees size={12} strokeWidth={1.8} aria-hidden="true" />
          <span className="font-sans text-[9.5px] font-bold tracking-[0.12em] uppercase leading-none">
            {labels.axis_nature}
          </span>
        </div>

        <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 text-[#2D3025]">
          <Wine size={12} strokeWidth={1.8} aria-hidden="true" />
          <span className="font-sans text-[9px] font-bold tracking-[0.08em] uppercase leading-none">
            {labels.axis_hedonist}
          </span>
        </div>

        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 text-[#2D3025]">
          <Footprints size={12} strokeWidth={1.8} aria-hidden="true" />
          <span className="font-sans text-[9px] font-bold tracking-[0.08em] uppercase leading-none">
            {labels.axis_adventurer}
          </span>
        </div>

        {/* Authentic Split Charcoal/Oxblood Mood Orb with live duration & budget readout */}
        <div
          aria-hidden="true"
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: `${frame.xPct}%`,
            top: `${frame.yPct}%`,
            width: `${frame.diameterPx}px`,
            height: `${frame.diameterPx}px`,
            transition: reducedMotion
              ? 'none'
              : 'left 520ms cubic-bezier(0.22,1,0.36,1), top 520ms cubic-bezier(0.22,1,0.36,1), width 460ms cubic-bezier(0.22,1,0.36,1), height 460ms cubic-bezier(0.22,1,0.36,1)',
          }}
        >
          {/* Active Gesture Ring */}
          <span
            className={`absolute -inset-[4px] rounded-full border pointer-events-none transition-opacity duration-300 ${
              frame.id === 'resize'
                ? 'border-[#800020] border-2 opacity-85'
                : frame.id === 'rotate'
                  ? 'border-[#2D3025]/55 border-dashed border-[1.5px] opacity-90'
                  : 'border-[#800020]/30 opacity-60'
            }`}
          />

          <div
            className="relative w-full h-full rounded-full overflow-hidden border-[1.5px] border-[#2D3025]/45 shadow-[0_8px_18px_rgba(29,31,25,0.28)] flex flex-col items-center justify-center"
            style={{
              background: 'linear-gradient(128deg, #171B22 0%, #1E242E 44%, #800020 56%, #9E0D2A 100%)',
            }}
          >
            {/* Subtle rotating dial indicator */}
            <div
              className="absolute inset-0 pointer-events-none flex items-start justify-center pt-[4px]"
              style={{
                transform: `rotate(${frame.rotationDeg}deg)`,
                transition: reducedMotion ? 'none' : 'transform 520ms cubic-bezier(0.22,1,0.36,1)',
              }}
            >
              <span className="w-[4px] h-[4px] rounded-full bg-[#FAF9F5]/80" />
            </div>

            <span className="relative z-10 font-sans text-[9.5px] font-bold text-[#FAF9F5] leading-none">
              {durationLabel}
            </span>
            <span className="relative z-10 text-[#FAF9F5]/75 text-[8px] leading-none my-[1px]">
              ↑
            </span>
            <span className="relative z-10 font-sans text-[9.5px] font-bold text-[#FAF9F5] leading-none">
              {budgetLabel}
            </span>
          </div>
        </div>

        {/* Apply selection feedback pill (when Apply state is active) */}
        {isApplyActive && (
          <div
            data-testid="companion-mood-demo-applied"
            className="absolute bottom-1.5 left-2 right-2 px-2.5 py-1 rounded-lg bg-[#800020] text-[#FAF9F5] font-sans text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Check size={12} strokeWidth={2.5} aria-hidden="true" />
            <span className="truncate">{appliedFeedback}</span>
          </div>
        )}
      </div>

      {/* 3 Tactile Mode Cards Matching Image 1 (1 MOVE · 2 RESIZE · 3 ROTATE) + Interactive Apply Preview */}
      <div
        className="grid grid-cols-3 gap-1.5"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        {labels.actions.map((action, idx) => {
          const isActive = stepIdx === idx;
          const IconComp = icons[idx] || Move;
          return (
            <button
              key={action.verb}
              type="button"
              disabled={isInertSnapshot}
              data-testid={`companion-mood-demo-btn-${DEMO_FRAMES[idx].id}`}
              aria-pressed={isActive}
              onClick={() => handleSelectStep(idx)}
              className={`min-h-[50px] sm:min-h-[56px] px-1.5 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer overflow-hidden ${
                isActive
                  ? 'bg-[#800020] text-[#FAF9F5] border-[#800020] shadow-[0_3px_10px_rgba(128,0,32,0.22)]'
                  : 'bg-[#FAF9F5] text-[#2D3025] border-[#2D3025]/22 hover:border-[#800020]/50'
              }`}
            >
              <IconComp
                size={13}
                strokeWidth={2}
                className={isActive ? 'text-[#FAF9F5]' : 'text-[#2D3025]'}
                aria-hidden="true"
              />
              <span className="font-sans text-[9.5px] min-[390px]:text-[10.5px] font-extrabold tracking-[0.02em] uppercase leading-tight whitespace-nowrap max-w-full truncate">
                <span className={isActive ? 'text-[#FAF9F5]/85 mr-0.5' : 'text-[#800020] mr-0.5'}>
                  {idx + 1}
                </span>
                {action.verb}
              </span>
              <span
                className={`font-sans text-[10px] min-[390px]:text-[11px] font-medium leading-none truncate max-w-full ${
                  isActive ? 'text-[#FAF9F5]/88' : 'text-[#5A584F]'
                }`}
              >
                {action.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Subtle Interactive Apply Preview Trigger (keeps Image 1's clean 3-card row while letting visitors preview Apply directly) */}
      <button
        type="button"
        disabled={isInertSnapshot}
        data-testid="companion-mood-demo-btn-apply"
        aria-pressed={isApplyActive}
        onClick={() => handleSelectStep(3)}
        className="sr-only"
      >
        {labels.apply_verb}
      </button>
    </div>
  );
};
