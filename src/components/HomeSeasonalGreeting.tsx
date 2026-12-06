import React, { useEffect, useMemo, useState } from 'react';
import {
  ActiveSeasonalHeaderHoliday,
  BelgradeCalendarDate,
  SeasonalHeaderHolidayId,
  buildSeasonalGreetingSessionKey,
  getActiveSeasonalHeaderHoliday,
  hasCompletedSeasonalGreeting,
  markSeasonalGreetingCompleted,
  normalizeSeasonalLanguage,
} from '../lib/seasonalHeaderGreeting';
import SeasonalMotifArtwork from './SeasonalMotifArtwork';

export interface HomeSeasonalPreviewConfig {
  active: boolean;
  includeUnenabled?: boolean;
  simulatedDate?: BelgradeCalendarDate | null;
  previewHolidayId?: SeasonalHeaderHolidayId | null;
  replayToken?: number;
}

export interface HomeSeasonalGreetingProps {
  language: string;
  /** Optional translation override for Halloween (backward compatibility with locale file). */
  greetingText?: string;
  isVisible?: boolean;
  /** Development-only preview configuration (strictly ignored in production builds). */
  devPreview?: HomeSeasonalPreviewConfig | null;
}

const FULL_SEQUENCE_MS = 6200;
const REDUCED_MOTION_HOLD_MS = 4200;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

interface ActivePlaybackState {
  renderKey: string;
  holiday: ActiveSeasonalHeaderHoliday;
}

/**
 * Prominent full-width seasonal Home editorial greeting stage for all 6 languages
 * and 28 calendar occasions. Rendered strictly inside the Home masthead directly
 * beneath the IDEMO logo & language row and above the charcoal rule. Collapses to
 * zero height on non-holiday days and once playback completes.
 *
 * Refined 6.2s editorial timeline:
 * - 0.0–2.1s: Enlarged, locally bundled SVG motif sweeps or blooms prominently across the full width.
 * - 1.95–5.65s: Large Playfair Display greeting rises and holds clearly in center stage
 *   (oxblood #800020 with subtle brushed-gold hairlines for celebratory holidays;
 *    dignified charcoal without celebratory flourishes for commemorative Armistice Day).
 * - 5.65–6.2s: Greeting dissolves smoothly and header returns cleanly to its resting state.
 */
export const HomeSeasonalGreeting: React.FC<HomeSeasonalGreetingProps> = ({
  language,
  greetingText,
  isVisible = true,
  devPreview = null,
}) => {
  const normalizedLang = normalizeSeasonalLanguage(language);
  const isDev = Boolean(import.meta.env?.DEV);
  const isPreviewMode = Boolean(isDev && devPreview?.active);
  const replayToken = isPreviewMode ? devPreview?.replayToken ?? 0 : 0;

  const activeHoliday = useMemo(() => {
    return getActiveSeasonalHeaderHoliday(new Date(), {
      language: normalizedLang,
      isDev,
      allowDevOverride: true,
      includeUnenabled: isPreviewMode ? devPreview?.includeUnenabled !== false : false,
      simulatedDate: isPreviewMode ? devPreview?.simulatedDate ?? null : null,
      previewHolidayId: isPreviewMode ? devPreview?.previewHolidayId ?? null : null,
    });
  }, [
    normalizedLang,
    isDev,
    isPreviewMode,
    devPreview?.includeUnenabled,
    devPreview?.simulatedDate?.year,
    devPreview?.simulatedDate?.month,
    devPreview?.simulatedDate?.day,
    devPreview?.previewHolidayId,
  ]);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => prefersReducedMotion());
  const [playback, setPlayback] = useState<ActivePlaybackState | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    setReducedMotion(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (!activeHoliday || !isVisible) {
      setPlayback(null);
      return undefined;
    }

    const { id, year } = activeHoliday;
    const sessionKey = buildSeasonalGreetingSessionKey(id, year, normalizedLang);

    // Live mode enforces once-per-occurrence, language, and browser session.
    // Dev preview mode bypasses session-once so reviewers can inspect and replay any occasion.
    if (!isPreviewMode && hasCompletedSeasonalGreeting(id, year, normalizedLang)) {
      setPlayback(null);
      return undefined;
    }

    const renderKey = isPreviewMode ? `${sessionKey}:preview:${replayToken}` : sessionKey;
    setPlayback({ renderKey, holiday: activeHoliday });

    const durationMs = reducedMotion ? REDUCED_MOTION_HOLD_MS : FULL_SEQUENCE_MS;
    const timer = window.setTimeout(() => {
      if (!isPreviewMode) {
        markSeasonalGreetingCompleted(id, year, normalizedLang);
      }
      setPlayback((prev) => (prev && prev.renderKey === renderKey ? null : prev));
    }, durationMs);

    return () => {
      // Switching languages mid-flight or mid-greeting cancels immediately
      window.clearTimeout(timer);
    };
  }, [activeHoliday, normalizedLang, reducedMotion, isVisible, isPreviewMode, replayToken]);

  // Synchronous render-frame guard: if language or active holiday just changed,
  // immediately clear any previous motif/greeting on the same frame before effect commits.
  const matchingPlayback =
    playback &&
    activeHoliday &&
    playback.holiday.id === activeHoliday.id &&
    playback.holiday.language === normalizedLang
      ? playback
      : null;

  const resolvedGreeting = matchingPlayback
    ? matchingPlayback.holiday.id === 'halloween' && greetingText
      ? greetingText
      : matchingPlayback.holiday.greeting
    : '';

  const isCommemorative = Boolean(matchingPlayback?.holiday.commemorative);

  if (!matchingPlayback || !resolvedGreeting) {
    return (
      <div
        data-testid="home-seasonal-slot"
        aria-hidden="true"
        className="idemo-seasonal-slot h-0 overflow-hidden pointer-events-none select-none"
      />
    );
  }

  return (
    <div
      data-testid="home-seasonal-slot"
      aria-hidden="false"
      className="idemo-seasonal-slot relative w-full h-[78px] mt-1.5 mb-0.5 px-2 flex items-center justify-center overflow-hidden pointer-events-none select-none border-t border-[#23251E]/12 bg-gradient-to-r from-transparent via-[#F2ECE0]/85 to-transparent"
    >
      <div
        key={matchingPlayback.renderKey}
        data-testid={
          matchingPlayback.holiday.id === 'halloween'
            ? 'home-halloween-sequence'
            : 'home-seasonal-sequence'
        }
        data-holiday-id={matchingPlayback.holiday.id}
        data-motif={matchingPlayback.holiday.motif}
        data-commemorative={isCommemorative ? 'true' : 'false'}
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        data-lang={normalizedLang}
        className="relative w-full h-full flex items-center justify-center"
      >
        {!reducedMotion && <SeasonalMotifArtwork motif={matchingPlayback.holiday.motif} />}

        <div
          className={`absolute inset-0 flex items-center justify-center gap-3 px-2 ${
            reducedMotion
              ? 'idemo-seasonal-greeting-static'
              : 'idemo-seasonal-greeting-animated'
          }`}
        >
          <span
            aria-hidden="true"
            className={`hidden min-[340px]:block h-[1px] w-7 shrink-0 ${
              isCommemorative ? 'bg-[#6F4C98]/40' : 'bg-[#B98E3A]/55'
            }`}
          />
          <span
            data-testid={
              matchingPlayback.holiday.id === 'halloween'
                ? 'home-halloween-greeting'
                : 'home-seasonal-greeting'
            }
            data-seasonal-greeting="true"
            role="status"
            aria-live="polite"
            className={`idemo-seasonal-greeting-text font-serif font-semibold text-center ${
              isCommemorative ? 'text-[#2D3025]' : 'text-[#800020]'
            }`}
          >
            {resolvedGreeting}
          </span>
          <span
            aria-hidden="true"
            className={`hidden min-[340px]:block h-[1px] w-7 shrink-0 ${
              isCommemorative ? 'bg-[#6F4C98]/40' : 'bg-[#B98E3A]/55'
            }`}
          />
        </div>
      </div>
    </div>
  );
};

export default HomeSeasonalGreeting;
