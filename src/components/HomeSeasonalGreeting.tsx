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

const FULL_SEQUENCE_MS = 4200;
const REDUCED_MOTION_HOLD_MS = 2800;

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
 * Reusable seasonal Home header greeting component for all 6 languages and 28 calendar occasions.
 * Placed strictly inside the center gap between the official IDEMO logo and the language selector,
 * above the aligned charcoal rule, with zero layout shift and full pointer passthrough.
 *
 * Non-overlapping 4.2s timeline:
 * - 0.0–1.2s: Locally bundled SVG motif appears, performs its movement inside the gap, and disappears completely.
 * - 1.2–3.8s: Localized greeting fades in and holds centered in IDEMO Playfair Display oxblood (#800020).
 * - 3.8–4.2s: Greeting fades out and header returns to resting state.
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

  return (
    <div
      data-testid="home-seasonal-slot"
      aria-hidden={!matchingPlayback}
      className="idemo-seasonal-slot relative flex-1 min-w-0 h-[40px] px-1.5 flex items-center justify-center overflow-hidden pointer-events-none select-none"
    >
      {matchingPlayback && resolvedGreeting && (
        <div
          key={matchingPlayback.renderKey}
          data-testid={
            matchingPlayback.holiday.id === 'halloween'
              ? 'home-halloween-sequence'
              : 'home-seasonal-sequence'
          }
          data-holiday-id={matchingPlayback.holiday.id}
          data-motif={matchingPlayback.holiday.motif}
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          data-lang={normalizedLang}
          className="relative w-full h-full flex items-center justify-center"
        >
          {!reducedMotion && <SeasonalMotifArtwork motif={matchingPlayback.holiday.motif} />}

          <span
            data-testid={
              matchingPlayback.holiday.id === 'halloween'
                ? 'home-halloween-greeting'
                : 'home-seasonal-greeting'
            }
            data-seasonal-greeting="true"
            role="status"
            aria-live="polite"
            className={`idemo-seasonal-greeting-text font-serif text-[#800020] font-medium text-center ${
              reducedMotion
                ? 'idemo-seasonal-greeting-static'
                : 'idemo-seasonal-greeting-animated'
            }`}
          >
            {resolvedGreeting}
          </span>
        </div>
      )}
    </div>
  );
};

export default HomeSeasonalGreeting;
