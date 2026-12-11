/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Compass, Move, Maximize2, RotateCw, X } from 'lucide-react';
import MoodOrbit from './MoodOrbit';
import { ONBOARDING_TRANSLATIONS } from './OnboardingOverlay';
import { deriveArchetype, getMoodQuadrantTheme, MoodAxisQuadrant } from '../lib/archetypeHelper';
import { Category } from '../types';

export interface AppliedMoodSummary {
  moodLabel: string;
  timeBudgetLabel: string;
}

export function formatLocalizedHours(hours: number, language: string): string {
  const n = Math.max(1, Math.round(hours));
  switch (language) {
    case 'sr': {
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) return `${n} sat`;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} sata`;
      return `${n} sati`;
    }
    case 'es':
      return n === 1 ? '1 hora' : `${n} horas`;
    case 'de':
      return n === 1 ? '1 Stunde' : `${n} Stunden`;
    case 'ru': {
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) return `${n} час`;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} часа`;
      return `${n} часов`;
    }
    case 'zh':
      return `${n} 小时`;
    default:
      return n === 1 ? '1 hour' : `${n} hours`;
  }
}

export function formatAppliedMoodSummary(params: {
  orbitX: number;
  orbitY: number;
  time: number;
  budget: number;
  hasAppliedMoodOrbit: boolean;
  language: string;
  translations: Record<string, any>;
}): AppliedMoodSummary {
  const { orbitX, orbitY, time, budget, hasAppliedMoodOrbit, language, translations: t } = params;

  const balancedLabel = t.mood_balanced || 'Balanced';
  const notSetLabel = t.mood_not_set || 'Not set';
  const urbanLabel = t.mood_axis_urban || 'Urban';
  const natureLabel = t.mood_axis_nature || 'Nature';
  const hedonistLabel = t.mood_axis_hedonist || 'Hedonist';
  const adventurerLabel = t.mood_axis_adventurer || 'Adventurer';

  const safeTime = typeof time === 'number' && Number.isFinite(time) ? time : 24;
  const safeBudget = typeof budget === 'number' && Number.isFinite(budget) ? Math.round(budget) : 100;
  const timeBudgetLabel = `${formatLocalizedHours(safeTime, language)} · €${safeBudget}`;

  if (!hasAppliedMoodOrbit) {
    return {
      moodLabel: `${balancedLabel} · ${notSetLabel}`,
      timeBudgetLabel,
    };
  }

  const xAxis = orbitX <= 0.44 ? hedonistLabel : orbitX >= 0.56 ? adventurerLabel : null;
  const yAxis = orbitY <= 0.44 ? urbanLabel : orbitY >= 0.56 ? natureLabel : null;

  let moodLabel: string;
  if (xAxis && yAxis) {
    moodLabel = `${xAxis} · ${yAxis}`;
  } else if (xAxis) {
    moodLabel = `${xAxis} · ${balancedLabel}`;
  } else if (yAxis) {
    moodLabel = `${balancedLabel} · ${yAxis}`;
  } else {
    moodLabel = balancedLabel;
  }

  return {
    moodLabel,
    timeBudgetLabel,
  };
}

export const MoodOrbitGlyph: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-9 h-6',
  color = '#800020',
}) => (
  <svg
    viewBox="0 0 40 26"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <ellipse
      cx="20"
      cy="13"
      rx="17"
      ry="6.5"
      transform="rotate(-24 20 13)"
      stroke={color}
      strokeWidth="1.5"
    />
    <circle cx="20.5" cy="18.2" r="3" fill={color} />
  </svg>
);

export interface MoodOrbitSummaryBoxProps {
  orbitX: number;
  orbitY: number;
  time: number;
  budget: number;
  hasAppliedMoodOrbit: boolean;
  language: string;
  translations: Record<string, any>;
  archetype?: {
    id?: string;
    axisQuadrant?: MoodAxisQuadrant;
    name: Record<string, string>;
    tagline: Record<string, string>;
    desc: Record<string, string>;
  } | null;
  selectedCats?: Category[];
  onPress?: () => void;
  testId?: string;
}

/**
 * Unified Mood Orbit Summary Box shared across Explore and Planner.
 * Dynamically adapts its entire box color scheme (Blue / Green / Red / Amber / Neutral)
 * to the selected 2D Mood Orbit quadrant and displays the same archetype name,
 * 3-word tagline, and activities wording as My Profile.
 */
export const MoodOrbitSummaryBox: React.FC<MoodOrbitSummaryBoxProps> = ({
  orbitX,
  orbitY,
  time,
  budget,
  hasAppliedMoodOrbit,
  language,
  translations: t,
  archetype,
  selectedCats = [],
  onPress,
  testId = 'explore-mood-orbit-card',
}) => {
  const safeX = typeof orbitX === 'number' && Number.isFinite(orbitX) ? orbitX : 0.5;
  const safeY = typeof orbitY === 'number' && Number.isFinite(orbitY) ? orbitY : 0.5;

  const resolvedArchetype = useMemo(() => {
    if (archetype) return archetype;
    return deriveArchetype(safeX, safeY, budget, time, selectedCats);
  }, [archetype, safeX, safeY, budget, time, selectedCats]);

  const theme = useMemo(
    () => getMoodQuadrantTheme(safeX, safeY, resolvedArchetype?.axisQuadrant, hasAppliedMoodOrbit),
    [safeX, safeY, resolvedArchetype?.axisQuadrant, hasAppliedMoodOrbit]
  );

  const summary = useMemo(
    () =>
      formatAppliedMoodSummary({
        orbitX: safeX,
        orbitY: safeY,
        time,
        budget,
        hasAppliedMoodOrbit,
        language,
        translations: t,
      }),
    [safeX, safeY, time, budget, hasAppliedMoodOrbit, language, t]
  );

  const archetypeName = resolvedArchetype?.name?.[language] || resolvedArchetype?.name?.en || '';
  const archetypeTagline = (resolvedArchetype?.tagline?.[language] || resolvedArchetype?.tagline?.en || '').replace(/•/g, '·');
  const archetypeDesc = resolvedArchetype?.desc?.[language] || resolvedArchetype?.desc?.en || '';

  return (
    <button
      type="button"
      data-testid={testId}
      data-mood-color={theme.colorName}
      data-mood-quadrant={theme.quadrant}
      onClick={onPress}
      className={`w-full text-left rounded-[16px] border px-3.5 py-3 flex items-center gap-3 transition-colors duration-200 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${theme.boxClass} ${theme.focusRingClass}`}
    >
      <MoodOrbitGlyph className="w-10 h-7 shrink-0 self-start mt-1" color={theme.hex} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`text-[10px] font-mono font-bold uppercase tracking-[0.18em] shrink-0 ${theme.metaClass}`}>
            {t.mood_orbit_label || 'Mood Orbit'}
          </span>
        </div>
        <div
          data-testid={`${testId}-archetype-name`}
          className={`font-serif text-[19px] font-bold leading-[1.15] ${theme.titleClass} break-words`}
        >
          {hasAppliedMoodOrbit ? archetypeName : (t.mood_orbit_label || 'Mood Orbit')}
        </div>
        {hasAppliedMoodOrbit && archetypeTagline && (
          <div
            data-testid={`${testId}-tagline`}
            className={`font-sans text-[13.5px] font-semibold leading-snug ${theme.taglineClass}`}
          >
            {archetypeTagline}
          </div>
        )}
        {hasAppliedMoodOrbit && archetypeDesc && (
          <p
            data-testid={`${testId}-activities`}
            className={`font-sans text-[13px] font-normal leading-snug ${theme.bodyClass}`}
          >
            {archetypeDesc}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pt-0.5">
          <span
            data-testid="explore-mood-orbit-mood-label"
            className={`font-sans text-[12.5px] font-semibold leading-snug ${theme.metaClass}`}
          >
            {summary.moodLabel}
          </span>
          <span className={`text-[12.5px] ${theme.metaClass}`} aria-hidden="true">·</span>
          <span
            data-testid="explore-mood-orbit-time-budget"
            className={`font-sans text-[12.5px] font-normal leading-snug tabular-nums ${theme.metaClass}`}
          >
            {summary.timeBudgetLabel}
          </span>
        </div>
      </div>
      <ChevronRight size={20} className={`${theme.iconClass} shrink-0`} aria-hidden="true" />
    </button>
  );
};

interface ExploreMoodOrbitModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: string;
  translations: Record<string, any>;
  orbitX: number;
  orbitY: number;
  budget: number;
  time: number;
  selectedCats?: Category[];
  onApply: (x: number, y: number, budget: number, time: number) => void;
  onOpenIntroCards?: () => void;
  triggerHaptic?: (pattern?: number | number[]) => void;
}

export const ExploreMoodOrbitModal: React.FC<ExploreMoodOrbitModalProps> = ({
  isOpen,
  onClose,
  language,
  translations: t,
  orbitX,
  orbitY,
  budget,
  time,
  selectedCats = [],
  onApply,
  onOpenIntroCards,
  triggerHaptic,
}) => {
  const [activeMode, setActiveMode] = useState<'move' | 'resize' | 'rotate'>('move');
  const [pendingOrbit, setPendingOrbit] = useState({
    x: orbitX,
    y: orbitY,
    budget,
    time,
  });

  useEffect(() => {
    if (isOpen) {
      setPendingOrbit({
        x: typeof orbitX === 'number' ? orbitX : 0.5,
        y: typeof orbitY === 'number' ? orbitY : 0.5,
        budget: typeof budget === 'number' ? budget : 100,
        time: typeof time === 'number' ? time : 24,
      });
      setActiveMode('move');
    }
  }, [isOpen, orbitX, orbitY, budget, time]);

  const introCard0 = (ONBOARDING_TRANSLATIONS[language] || ONBOARDING_TRANSLATIONS.en).cards[0];

  const pendingArchetype = useMemo(
    () => deriveArchetype(pendingOrbit.x, pendingOrbit.y, pendingOrbit.budget, pendingOrbit.time, selectedCats),
    [pendingOrbit, selectedCats]
  );

  const pendingTheme = useMemo(
    () => getMoodQuadrantTheme(pendingOrbit.x, pendingOrbit.y, pendingArchetype.axisQuadrant, true),
    [pendingOrbit.x, pendingOrbit.y, pendingArchetype.axisQuadrant]
  );

  const pendingSummary = useMemo(
    () =>
      formatAppliedMoodSummary({
        orbitX: pendingOrbit.x,
        orbitY: pendingOrbit.y,
        time: pendingOrbit.time,
        budget: pendingOrbit.budget,
        hasAppliedMoodOrbit: true,
        language,
        translations: t,
      }),
    [pendingOrbit, language, t]
  );

  const handleApply = () => {
    triggerHaptic?.([15, 25]);
    onApply(pendingOrbit.x, pendingOrbit.y, pendingOrbit.budget, pendingOrbit.time);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[180] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={t.mood_orbit_label || 'Mood Orbit'}
          data-testid="explore-mood-orbit-modal"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] max-h-[90vh] overflow-y-auto bg-[#FAF9F5] border-t sm:border border-[#E2DFD6] rounded-t-[28px] sm:rounded-[28px] px-4 pt-4 pb-6 shadow-[0_-12px_40px_rgba(0,0,0,0.16)] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <h3 className={`font-serif text-[21px] font-bold leading-tight transition-colors duration-200 ${pendingTheme.titleClass}`}>
                  {pendingArchetype.name[language] || pendingArchetype.name.en}
                </h3>
                <p className={`text-[13.5px] font-semibold leading-snug transition-colors duration-200 ${pendingTheme.taglineClass}`}>
                  {(pendingArchetype.tagline[language] || pendingArchetype.tagline.en).replace(/•/g, '·')}
                </p>
                <p className={`text-[12.5px] leading-snug transition-colors duration-200 ${pendingTheme.bodyClass}`}>
                  {pendingArchetype.desc[language] || pendingArchetype.desc.en}
                </p>
                <p
                  data-testid="explore-mood-orbit-pending-summary"
                  className={`text-[12px] font-medium leading-snug pt-0.5 truncate ${pendingTheme.metaClass}`}
                >
                  {pendingSummary.moodLabel} · {pendingSummary.timeBudgetLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.cancel_label || 'Cancel'}
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-full flex items-center justify-center text-[#2D3025] hover:bg-black/5 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                <X size={20} />
              </button>
            </div>

            {onOpenIntroCards && (
              <div className="flex justify-end -mt-1">
                <button
                  type="button"
                  data-testid="explore-mood-orbit-how-idemo-works"
                  onClick={() => {
                    triggerHaptic?.(6);
                    onClose();
                    onOpenIntroCards();
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-[14px] bg-[#FAF9F5] border border-[#23251E]/70 shadow-[0_2px_0_rgba(29,31,25,0.16),0_1px_3px_rgba(29,31,25,0.08)] hover:bg-[#EFECE3] active:translate-y-[1.5px] active:shadow-[inset_0_1px_3px_rgba(0,0,0,0.18)] text-[#1D1F19] inline-flex items-center gap-1.5 transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
                >
                  <Compass size={15} className="text-[#800020] shrink-0 stroke-[2.1]" />
                  <span className="text-[11.5px] font-sans font-bold tracking-[0.01em] whitespace-nowrap">
                    {language === 'sr'
                      ? 'Kako IDEMO radi'
                      : language === 'zh'
                      ? '了解 IDEMO'
                      : language === 'es'
                      ? 'Cómo funciona IDEMO'
                      : language === 'de'
                      ? 'So funktioniert IDEMO'
                      : language === 'ru'
                      ? 'Как работает IDEMO'
                      : 'How IDEMO Works'}
                  </span>
                </button>
              </div>
            )}

            <MoodOrbit
              language={language}
              x={pendingOrbit.x}
              y={pendingOrbit.y}
              budget={pendingOrbit.budget}
              time={pendingOrbit.time}
              activeMode={activeMode}
              onHaptic={(intensity) => triggerHaptic?.(intensity)}
              onChange={(newX: number, newY: number, newBudget: number, newTime: number) => {
                setPendingOrbit({
                  x: newX,
                  y: newY,
                  budget: newBudget,
                  time: newTime,
                });
              }}
            />

            <div className="grid grid-cols-3 gap-2 w-full">
              {introCard0.actions.map((act: any, aIdx: number) => {
                const modeKeys: Array<'move' | 'resize' | 'rotate'> = ['move', 'resize', 'rotate'];
                const mode = modeKeys[aIdx];
                const isSelected = activeMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`explore-mood-orbit-mode-${mode}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setActiveMode(mode);
                      triggerHaptic?.(6);
                    }}
                    className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all cursor-pointer min-h-[54px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] ${
                      isSelected
                        ? 'bg-[#4D0013] text-white border-[#33000D] shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] translate-y-[1px] active:bg-[#38000E]'
                        : 'bg-white text-[#2D3025] border-[#E2DFD6] shadow-[0_1px_2px_rgba(29,31,25,0.06)] hover:bg-[#F5F4EE] active:bg-[#DDD7C8] active:translate-y-[1px] active:shadow-[inset_0_1px_3px_rgba(0,0,0,0.2)]'
                    }`}
                  >
                    <div className="mb-0.5">
                      {act.icon === 'Move' && <Move size={16} />}
                      {act.icon === 'Maximize2' && <Maximize2 size={16} />}
                      {act.icon === 'RotateCw' && <RotateCw size={16} />}
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider leading-none">
                      {act.verb}
                    </span>
                    <span
                      className={`text-[9px] truncate w-full text-center mt-0.5 ${
                        isSelected ? 'text-white/90' : 'text-[#5C5A52]'
                      }`}
                    >
                      {act.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-4 rounded-xl border border-[#D8D3C8] bg-white text-[#2D3025] text-[14px] font-semibold cursor-pointer hover:bg-[#F5F4EE] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                {t.cancel_label || 'Cancel'}
              </button>
              <button
                type="button"
                data-testid="explore-mood-orbit-apply-btn"
                onClick={handleApply}
                className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#800020] hover:bg-[#660019] text-white text-[14px] font-bold tracking-wide cursor-pointer transition-colors active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                {t.apply_mood_orbit || 'Apply'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
