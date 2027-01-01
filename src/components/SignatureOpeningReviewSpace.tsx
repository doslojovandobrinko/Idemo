/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Signature Opening Animations Review Space
 * Governance Version 1.3
 *
 * Dedicated inspection workspace (?opening=review / ?screen=opening-review) allowing
 * side-by-side comparison and frame-accurate playback/scrubbing of all six native
 * SVG/CSS signature opening animations and their seamless handoff into the settled
 * eight-country radial selector. Zero intrusion on public launch flows.
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Pause, Play, RotateCcw, Shuffle, SkipForward } from 'lucide-react';
import IdemoLogo from './IdemoLogo';
import {
  COUNTRY_DISPLAY_TITLE,
  OPENING_TIMING,
  SELECTOR_COUNTRIES,
  deriveSelectorSegmentAngles,
  describeAnnularWedge,
  describeArcPath,
} from './CountrySelectorScreen';
import {
  SIGNATURE_JOURNEY_DURATION_MS,
  SIGNATURE_OPENING_VARIANTS,
  SIGNATURE_VEHICLE_META,
  selectSignatureOpeningVariant,
  type SignatureOpeningVariant,
} from '../lib/signatureOpeningAnimations';
import { SignatureOpeningWordmark } from './SignatureOpeningWordmark';

const CX = 300;
const CY = 300;
const R_DOME = 66;
const R_WHEEL = 208;
const R_LABEL_UPPER = 242;
const R_LABEL_LOWER = 262;
const PEAK_TIME_MS = 1400;
const TOTAL_SEQUENCE_MS = SIGNATURE_JOURNEY_DURATION_MS + OPENING_TIMING.transitionMs; // 4100ms

const VARIANT_NOTES: Readonly<Record<SignatureOpeningVariant, string>> = {
  sailboat: 'I mast · D oxblood sail · E angled cabin · O sun rises upper-right',
  'racing-car': 'E rear wing · I horizontal chassis · M engine bay · D nose · Twin wheels',
  bicycle: 'O enlarged front wheel · I fork · M handlebars · D frame · E saddle',
  train: 'M cab · I chimney with rising steam · E boiler · D cowcatcher · 3 wheels',
  aeroplane: 'E tail · I fuselage · M swept delta wings · D nose cone · O center hub',
  'hot-air-balloon': 'O expanded balloon envelope · E burner collar · I rigging · M basket',
};

type ReviewPhase = 'journey' | 'handoff' | 'done';

interface ReviewStagePreviewProps {
  variant: SignatureOpeningVariant;
  language: string;
  playbackMode: 'live' | 'frozen';
  frozenTimeMs: number;
  replayNonce: number;
  variantTileMode?: 'gallery' | 'focus';
  onPhaseChange?: (phase: ReviewPhase) => void;
  onLiveElapsedMs?: (ms: number) => void;
  onSkipRequested?: () => void;
  skipSignalRef?: React.MutableRefObject<(() => void) | null>;
}

function buildReviewSegments() {
  const total = SELECTOR_COUNTRIES.length;
  return SELECTOR_COUNTRIES.map((seg, index) => {
    const { startDeg, endDeg, midDeg, reverseLabelArc } = deriveSelectorSegmentAngles(index, total);
    const labelRadius = reverseLabelArc ? R_LABEL_LOWER : R_LABEL_UPPER;
    return {
      ...seg,
      wedgePath: describeAnnularWedge(CX, CY, R_DOME + 2, R_WHEEL, startDeg + 0.9, endDeg - 0.9),
      labelArcPath: describeArcPath(
        CX,
        CY,
        labelRadius,
        midDeg - 32,
        midDeg + 32,
        reverseLabelArc
      ),
    };
  });
}

function describeTimelineBeat(ms: number): string {
  if (ms < 168) return 'Canonical IDEM[O] start';
  if (ms < 730) return 'Morphing into vehicle';
  if (ms < 2015) return 'Vehicle peak & signature motion';
  if (ms < 2800) return 'Returning to exact IDEM[O]';
  if (ms < 3840) return 'Handoff · IDEM fade & wheel expansion';
  if (ms < TOTAL_SEQUENCE_MS) return 'Handoff · Country titles & crystal reveal';
  return 'Settled interactive selector';
}

const ReviewStagePreview: React.FC<ReviewStagePreviewProps> = ({
  variant,
  language,
  playbackMode,
  frozenTimeMs,
  replayNonce,
  variantTileMode = 'gallery',
  onPhaseChange,
  onLiveElapsedMs,
  onSkipRequested,
  skipSignalRef,
}) => {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `rv-${rawUid}-${variant}`;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const handoffTimerRef = useRef<number | null>(null);
  const rafTrackerRef = useRef<number | null>(null);
  const liveStartedAtRef = useRef<number>(0);

  const deriveFrozenPhase = (t: number): ReviewPhase => {
    if (t < SIGNATURE_JOURNEY_DURATION_MS) return 'journey';
    if (t < TOTAL_SEQUENCE_MS) return 'handoff';
    return 'done';
  };

  const [livePhase, setLivePhase] = useState<ReviewPhase>('journey');
  const activePhase: ReviewPhase =
    playbackMode === 'frozen' ? deriveFrozenPhase(frozenTimeMs) : livePhase;

  const segments = useMemo(() => buildReviewSegments(), []);

  // Reset live playback cleanly on replayNonce or mode switch to live
  useEffect(() => {
    if (handoffTimerRef.current !== null) {
      window.clearTimeout(handoffTimerRef.current);
      handoffTimerRef.current = null;
    }
    if (playbackMode === 'live') {
      setLivePhase('journey');
      liveStartedAtRef.current = performance.now();
      onPhaseChange?.('journey');
    } else {
      const fPhase = deriveFrozenPhase(frozenTimeMs);
      onPhaseChange?.(fPhase);
    }
  }, [replayNonce, playbackMode, variant]);

  useEffect(() => {
    onPhaseChange?.(activePhase);
  }, [activePhase, onPhaseChange]);

  // Bounded live timer fallback when running continuously
  useEffect(() => {
    if (playbackMode !== 'live') return;

    if (livePhase === 'journey') {
      handoffTimerRef.current = window.setTimeout(() => {
        setLivePhase((prev) => (prev === 'journey' ? 'handoff' : prev));
      }, SIGNATURE_JOURNEY_DURATION_MS + 120);
    } else if (livePhase === 'handoff') {
      handoffTimerRef.current = window.setTimeout(() => {
        setLivePhase('done');
      }, OPENING_TIMING.transitionMs + 150);
    }

    return () => {
      if (handoffTimerRef.current !== null) {
        window.clearTimeout(handoffTimerRef.current);
        handoffTimerRef.current = null;
      }
    };
  }, [playbackMode, livePhase]);

  // Live elapsed timer for focus scrubber telemetry
  useEffect(() => {
    if (playbackMode !== 'live' || !onLiveElapsedMs) return;
    let active = true;
    const tick = () => {
      if (!active) return;
      const elapsed = Math.min(TOTAL_SEQUENCE_MS, Math.max(0, performance.now() - liveStartedAtRef.current));
      onLiveElapsedMs(Math.round(elapsed));
      if (livePhase !== 'done' && elapsed < TOTAL_SEQUENCE_MS) {
        rafTrackerRef.current = window.requestAnimationFrame(tick);
      }
    };
    rafTrackerRef.current = window.requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafTrackerRef.current !== null) window.cancelAnimationFrame(rafTrackerRef.current);
    };
  }, [playbackMode, livePhase, replayNonce, onLiveElapsedMs]);

  // Expose interactive skip handler matching CountrySelectorScreen behavior
  const triggerSkip = useCallback(() => {
    if (playbackMode !== 'live') {
      onSkipRequested?.();
      return;
    }
    if (livePhase === 'journey') {
      liveStartedAtRef.current = performance.now() - SIGNATURE_JOURNEY_DURATION_MS;
      setLivePhase('handoff');
    } else if (livePhase === 'handoff') {
      liveStartedAtRef.current = performance.now() - TOTAL_SEQUENCE_MS;
      setLivePhase('done');
    }
  }, [playbackMode, livePhase, onSkipRequested]);

  useEffect(() => {
    if (!skipSignalRef) return;
    skipSignalRef.current = triggerSkip;
    return () => {
      if (skipSignalRef.current === triggerSkip) skipSignalRef.current = null;
    };
  }, [skipSignalRef, triggerSkip]);

  // Scrub & freeze CSS animations cleanly via Web Animations API
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof el.getAnimations !== 'function') return;

    const applyFreeze = () => {
      const anims = el.getAnimations({ subtree: true });
      if (playbackMode === 'frozen') {
        const phaseOffset =
          activePhase === 'handoff'
            ? Math.max(0, frozenTimeMs - SIGNATURE_JOURNEY_DURATION_MS)
            : frozenTimeMs;
        for (const anim of anims) {
          try {
            anim.pause();
            anim.currentTime = phaseOffset;
          } catch {
            // Safe ignore if animation finished
          }
        }
      } else {
        for (const anim of anims) {
          try {
            anim.play();
          } catch {
            // Safe ignore
          }
        }
      }
    };

    const raf1 = window.requestAnimationFrame(() => {
      applyFreeze();
      // Second frame guarantees newly mounted keyframes (e.g. handoff <-> journey switch) receive currentTime
      window.requestAnimationFrame(applyFreeze);
    });
    return () => window.cancelAnimationFrame(raf1);
  }, [playbackMode, frozenTimeMs, activePhase, replayNonce, variant]);

  const isJourney = activePhase === 'journey';
  const isHandoff = activePhase === 'handoff';
  const showWordmark = isJourney || isHandoff;
  const phaseKey =
    playbackMode === 'frozen'
      ? `frozen-${activePhase}-${replayNonce}`
      : `live-${replayNonce}`;

  return (
    <div
      ref={stageRef}
      key={phaseKey}
      onClick={playbackMode === 'live' ? triggerSkip : undefined}
      className={`idemo-selector-stage-wrap relative aspect-square w-full flex items-center justify-center bg-[#FAF9F5] overflow-hidden ${
        playbackMode === 'live' && activePhase !== 'done' ? 'cursor-pointer' : ''
      }`}
      title={
        playbackMode === 'live' && activePhase !== 'done'
          ? 'Tap stage to test skip-to-handoff'
          : undefined
      }
    >
      <div
        className={`relative shrink-0 ${
          variantTileMode === 'gallery' ? 'idemo-review-tile-stage' : 'idemo-selector-stage'
        }`}
      >
        {showWordmark && (
          <SignatureOpeningWordmark
            variant={variant}
            phase={activePhase}
            segments={segments}
            idScope={uid}
            onJourneyAnimationEnd={() => {
              if (playbackMode === 'live') {
                setLivePhase((prev) => (prev === 'journey' ? 'handoff' : prev));
              }
            }}
          />
        )}

        <div
          className={`absolute inset-0 w-full h-full ${
            isHandoff
              ? 'z-10 idemo-opening-wheel idemo-opening-handoff'
              : isJourney
                ? `${variant === 'bicycle' ? 'z-10' : 'z-20'} idemo-journey-wheel idemo-journey-wheel-${variant}`
                : 'z-10'
          }`}
          onAnimationEnd={(e) => {
            if (
              playbackMode === 'live' &&
              activePhase === 'handoff' &&
              e.target === e.currentTarget &&
              e.animationName === 'idemo-opening-wheel-expand'
            ) {
              // Allow remaining 500ms label reveal to settle cleanly
              window.setTimeout(() => {
                setLivePhase((prev) => (prev === 'handoff' ? 'done' : prev));
              }, OPENING_TIMING.revealMs + 40);
            }
          }}
        >
          <svg
            viewBox="0 0 600 600"
            width="100%"
            height="100%"
            preserveAspectRatio="xMidYMid meet"
            className="block w-full h-full overflow-visible"
            role="img"
            aria-label={`${SIGNATURE_VEHICLE_META[variant].label} opening preview`}
          >
            <defs>
              <filter id={`${uid}-base-shadow`} x="-20%" y="-20%" width="140%" height="145%">
                <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#231D15" floodOpacity="0.22" />
                <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#2C2218" floodOpacity="0.14" />
              </filter>
              <filter id={`${uid}-label-depth`} x="-15%" y="-15%" width="130%" height="130%">
                <feDropShadow dx="0" dy="1.4" stdDeviation="1.1" floodColor="#231D15" floodOpacity="0.16" />
              </filter>
              <filter id={`${uid}-icon-depth`} x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#3A0A14" floodOpacity="0.3" />
              </filter>
              <linearGradient id={`${uid}-pedestal`} x1="18%" y1="0%" x2="82%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="48%" stopColor="#DED7C8" />
                <stop offset="100%" stopColor="#A79C88" />
              </linearGradient>
              <linearGradient id={`${uid}-bevel`} x1="15%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.86" />
                <stop offset="35%" stopColor="#FAF9F5" stopOpacity="0.32" />
                <stop offset="70%" stopColor="#6B6252" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#2A241C" stopOpacity="0.42" />
              </linearGradient>
              <linearGradient id={`${uid}-glaze`} x1="18%" y1="0%" x2="82%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.07" />
                <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="100%" stopColor="#1E1912" stopOpacity="0.05" />
              </linearGradient>
              <clipPath id={`${uid}-dome-clip`}>
                <circle cx={CX} cy={CY} r={R_DOME - 1} />
              </clipPath>
              <radialGradient id={`${uid}-dome-body`} cx="35%" cy="30%" r="72%" fx="32%" fy="26%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                <stop offset="30%" stopColor="#F6FAFD" stopOpacity="0.86" />
                <stop offset="62%" stopColor="#E1ECF4" stopOpacity="0.78" />
                <stop offset="86%" stopColor="#BCCCD9" stopOpacity="0.82" />
                <stop offset="96%" stopColor="#8EA0B0" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.88" />
              </radialGradient>
              <radialGradient id={`${uid}-dome-curve`} cx="50%" cy="50%" r="50%">
                <stop offset="56%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="82%" stopColor="#6E8294" stopOpacity="0.16" />
                <stop offset="95%" stopColor="#2E3A46" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.55" />
              </radialGradient>
              <linearGradient id={`${uid}-specular`} x1="18%" y1="5%" x2="72%" y2="95%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
                <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id={`${uid}-gloss`} x1="25%" y1="0%" x2="75%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.86" />
                <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              {segments.map((seg) => (
                <React.Fragment key={`${uid}-defs-${seg.id}`}>
                  <clipPath id={`${uid}-clip-${seg.id}`}>
                    <path d={seg.wedgePath} />
                  </clipPath>
                  <path id={`${uid}-arc-${seg.id}`} d={seg.labelArcPath} fill="none" />
                </React.Fragment>
              ))}
            </defs>

            <circle
              cx={CX}
              cy={CY + 7}
              r={R_WHEEL + 4}
              fill={`url(#${uid}-pedestal)`}
              opacity={0.96}
              filter={`url(#${uid}-base-shadow)`}
            />
            <circle cx={CX} cy={CY} r={R_WHEEL + 4} fill="#FAF9F5" stroke="#E4DFD2" strokeWidth="2.5" />

            {isJourney &&
              (variant === 'racing-car' || variant === 'bicycle' || variant === 'train') && (
                <circle
                  cx={CX}
                  cy={CY}
                  r={R_WHEEL + 8}
                  fill="none"
                  stroke="#0D0E0C"
                  strokeWidth={variant === 'bicycle' ? 14 : 16}
                  className="idemo-ja"
                />
              )}

            {segments.map((seg) => {
              const title = COUNTRY_DISPLAY_TITLE[seg.id]?.[language] || COUNTRY_DISPLAY_TITLE[seg.id]?.en || seg.id;
              const baseFontSize = title.length >= 11 ? 23.5 : 26.5;
              return (
                <g key={`${uid}-seg-${seg.id}`}>
                  <path
                    d={seg.wedgePath}
                    fill="#2F261D"
                    fillOpacity={0.92}
                    filter={`url(#${uid}-base-shadow)`}
                  />
                  <g clipPath={`url(#${uid}-clip-${seg.id})`}>
                    <image
                      href={seg.imageUrl}
                      x={seg.imgBox.x}
                      y={seg.imgBox.y}
                      width={seg.imgBox.w}
                      height={seg.imgBox.h}
                      preserveAspectRatio={seg.preserveAspectRatio}
                    />
                  </g>
                  <path
                    d={seg.wedgePath}
                    fill={`url(#${uid}-glaze)`}
                    stroke={`url(#${uid}-bevel)`}
                    strokeWidth={2.6}
                  />
                  <g
                    className={
                      isHandoff
                        ? 'idemo-opening-labels idemo-opening-handoff'
                        : isJourney
                          ? 'idemo-journey-hidden'
                          : ''
                    }
                  >
                    <text
                      fill="#1A1C15"
                      fontSize={baseFontSize}
                      fontWeight="800"
                      letterSpacing="0.045em"
                      filter={`url(#${uid}-label-depth)`}
                      style={{ fontFamily: 'var(--font-serif)' }}
                    >
                      <textPath href={`#${uid}-arc-${seg.id}`} startOffset="50%" textAnchor="middle">
                        {title}
                      </textPath>
                    </text>
                  </g>
                </g>
              );
            })}

            <g opacity={0.95}>
              <circle cx={CX} cy={CY} r={R_DOME} fill={`url(#${uid}-dome-body)`} />
              <g clipPath={`url(#${uid}-dome-clip)`}>
                <circle cx={CX} cy={CY} r={R_DOME} fill={`url(#${uid}-dome-curve)`} />
                <path
                  d="M 285 271.92 L 328.2 300 L 285 328.08 Z M 297.15 294.31 L 305.91 300 L 297.15 305.69 Z"
                  fill="#800020"
                  fillRule="evenodd"
                  filter={`url(#${uid}-icon-depth)`}
                />
                <path
                  d="M 246.5 276 A 58 58 0 0 1 335 251.5 Q 290 264.5 246.5 276 Z"
                  fill={`url(#${uid}-specular)`}
                />
                <ellipse
                  cx={CX - 13}
                  cy={CY - 27}
                  rx={30}
                  ry={13}
                  transform={`rotate(-22 ${CX - 13} ${CY - 27})`}
                  fill={`url(#${uid}-gloss)`}
                />
                <circle cx={CX - 35} cy={CY - 23} r={4.2} fill="#FFFFFF" opacity={0.95} />
                <circle cx={CX - 25} cy={CY - 33} r={2.2} fill="#FFFFFF" opacity={0.85} />
              </g>
              <circle cx={CX} cy={CY} r={R_DOME} fill="none" stroke="#CBD6E0" strokeWidth={2.2} />
              <circle cx={CX} cy={CY} r={R_DOME - 2.6} fill="none" stroke="#FFFFFF" strokeOpacity={0.62} strokeWidth="1.2" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
};

interface SignatureOpeningReviewSpaceProps {
  language: string;
  onExit: () => void;
  onTestLiveLaunch?: (variant: SignatureOpeningVariant) => void;
}

export const SignatureOpeningReviewSpace: React.FC<SignatureOpeningReviewSpaceProps> = ({
  language,
  onExit,
  onTestLiveLaunch,
}) => {
  const [viewMode, setViewMode] = useState<'gallery' | 'focus'>('gallery');
  const [focusVariant, setFocusVariant] = useState<SignatureOpeningVariant>('sailboat');

  // Gallery global playback state (starts frozen cleanly at peak 1400ms or plays live all 6)
  const [galleryPlaybackMode, setGalleryPlaybackMode] = useState<'live' | 'frozen'>('live');
  const [galleryFrozenMs, setGalleryFrozenMs] = useState<number>(PEAK_TIME_MS);
  const [galleryReplayNonce, setGalleryReplayNonce] = useState<number>(0);
  const [cardReplayNonces, setCardReplayNonces] = useState<Record<SignatureOpeningVariant, number>>({
    sailboat: 0,
    'racing-car': 0,
    bicycle: 0,
    train: 0,
    aeroplane: 0,
    'hot-air-balloon': 0,
  });
  const [cardFrozenOverride, setCardFrozenOverride] = useState<
    Partial<Record<SignatureOpeningVariant, number | null>>
  >({});

  // Focus player playback & scrubber state
  const [focusPlaybackMode, setFocusPlaybackMode] = useState<'live' | 'frozen'>('live');
  const [focusTimeMs, setFocusTimeMs] = useState<number>(0);
  const [focusPhase, setFocusPhase] = useState<ReviewPhase>('journey');
  const [focusReplayNonce, setFocusReplayNonce] = useState<number>(0);
  const focusSkipRef = useRef<(() => void) | null>(null);

  const handleReplayAll = () => {
    setCardFrozenOverride({});
    setGalleryPlaybackMode('live');
    setGalleryReplayNonce((n) => n + 1);
  };

  const handleFreezeAllPeak = () => {
    setCardFrozenOverride({});
    setGalleryFrozenMs(PEAK_TIME_MS);
    setGalleryPlaybackMode('frozen');
    setGalleryReplayNonce((n) => n + 1);
  };

  const handleFocusVariant = (variant: SignatureOpeningVariant) => {
    setFocusVariant(variant);
    setViewMode('focus');
    setFocusPlaybackMode('live');
    setFocusTimeMs(0);
    setFocusReplayNonce((n) => n + 1);
  };

  const handlePlayRandom = () => {
    const picked = selectSignatureOpeningVariant({
      search: '',
      lastVariant: focusVariant,
      persistLast: false,
    });
    handleFocusVariant(picked);
  };

  const handleScrub = (nextMs: number) => {
    setFocusPlaybackMode('frozen');
    setFocusTimeMs(nextMs);
  };

  const handleToggleCardPeak = (variant: SignatureOpeningVariant) => {
    setCardFrozenOverride((prev) => {
      const current = prev[variant];
      if (current !== undefined && current !== null) {
        return { ...prev, [variant]: null };
      }
      if (galleryPlaybackMode === 'frozen' && current === undefined) {
        return { ...prev, [variant]: null };
      }
      return { ...prev, [variant]: PEAK_TIME_MS };
    });
    setCardReplayNonces((prev) => ({ ...prev, [variant]: prev[variant] + 1 }));
  };

  const handleReplaySingleCard = (variant: SignatureOpeningVariant) => {
    setCardFrozenOverride((prev) => ({ ...prev, [variant]: null }));
    setCardReplayNonces((prev) => ({ ...prev, [variant]: prev[variant] + 1 }));
  };

  return (
    <div
      data-testid="signature-opening-review-space"
      className="min-h-screen w-full bg-[#FAF9F5] text-[#1A1C15] font-sans"
    >
      {/* Editorial Header */}
      <header className="sticky top-0 z-30 bg-[#FAF9F5]/95 backdrop-blur-md border-b border-[#E5E0D5]">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              data-testid="opening-review-exit-btn"
              onClick={onExit}
              className="min-h-[44px] px-2.5 sm:px-3 inline-flex items-center gap-1.5 sm:gap-2 text-[13px] font-semibold text-[#1A1C15] hover:text-[#800020] transition-colors cursor-pointer rounded-lg shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/50"
            >
              <ArrowLeft size={16} />
              <span>Selector</span>
            </button>

            <span className="h-5 w-px bg-[#DFDAD0] mt-2.5 sm:mt-0 shrink-0" aria-hidden="true" />

            <div className="min-w-0 py-0.5">
              <h1 className="font-serif text-[18px] sm:text-[22px] font-bold text-[#1A1C15] leading-tight">
                Signature Opening Animations
              </h1>
              <p className="text-[12px] text-[#5B5D51] leading-snug">
                6 launch variants · 2.8s native SVG/CSS · Seamless 1.3s handoff
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFECE3] rounded-lg border border-[#E2DDD0] self-start sm:self-auto">
            <button
              type="button"
              data-testid="opening-review-tab-gallery"
              onClick={() => setViewMode('gallery')}
              className={`min-h-[40px] px-3.5 text-[12.5px] font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'gallery'
                  ? 'bg-white text-[#800020] shadow-xs'
                  : 'text-[#4C4E45] hover:text-[#1A1C15]'
              }`}
            >
              All 6 Gallery
            </button>
            <button
              type="button"
              data-testid="opening-review-tab-focus"
              onClick={() => setViewMode('focus')}
              className={`min-h-[40px] px-3.5 text-[12.5px] font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'focus'
                  ? 'bg-white text-[#800020] shadow-xs'
                  : 'text-[#4C4E45] hover:text-[#1A1C15]'
              }`}
            >
              Focus & Timeline
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {viewMode === 'gallery' ? (
          <>
            {/* Gallery Action Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E0D5]">
              <p className="text-[13.5px] text-[#4C4E45] leading-relaxed max-w-2xl">
                Each fresh launch randomly picks one of the six journeys. Inspect all six in motion,
                freeze every formation at its 1.4s vehicle peak, or open any card in the Focus
                Player to scrub millisecond-by-millisecond into the handoff.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="opening-review-replay-all"
                  onClick={handleReplayAll}
                  className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-xl bg-[#800020] hover:bg-[#660019] text-[#FAF9F5] text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw size={15} />
                  <span>Replay All 6</span>
                </button>
                <button
                  type="button"
                  data-testid="opening-review-freeze-all-peak"
                  onClick={handleFreezeAllPeak}
                  className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-xl bg-white border border-[#D8D2C5] hover:border-[#800020] text-[#1A1C15] text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  <Pause size={15} />
                  <span>Hold Peak (1.4s)</span>
                </button>
                <button
                  type="button"
                  data-testid="opening-review-random-launch"
                  onClick={handlePlayRandom}
                  className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-xl bg-white border border-[#D8D2C5] hover:border-[#800020] text-[#1A1C15] text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  <Shuffle size={15} />
                  <span>Random Launch</span>
                </button>
              </div>
            </div>

            {/* 2x3 Responsive Review Grid */}
            <div
              data-testid="opening-review-gallery-grid"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6"
            >
              {SIGNATURE_OPENING_VARIANTS.map((variant, index) => {
                const meta = SIGNATURE_VEHICLE_META[variant];
                const override = cardFrozenOverride[variant];
                const effectiveMode: 'live' | 'frozen' =
                  override !== undefined
                    ? override === null
                      ? 'live'
                      : 'frozen'
                    : galleryPlaybackMode;
                const effectiveFrozenMs =
                  typeof override === 'number' ? override : galleryFrozenMs;
                const combinedNonce = galleryReplayNonce * 100 + cardReplayNonces[variant];

                return (
                  <article
                    key={variant}
                    data-testid={`opening-review-card-${variant}`}
                    className="bg-white border border-[#E2DDD0] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(35,29,21,0.04)] flex flex-col"
                  >
                    <div className="p-3 sm:p-4 bg-[#FAF9F5] border-b border-[#EDE9DE]">
                      <ReviewStagePreview
                        variant={variant}
                        language={language}
                        playbackMode={effectiveMode}
                        frozenTimeMs={effectiveFrozenMs}
                        replayNonce={combinedNonce}
                        variantTileMode="gallery"
                      />
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <h2 className="font-serif text-[18px] font-bold text-[#1A1C15]">
                          {`0${index + 1}. ${meta.label}`}
                        </h2>
                        <p className="text-[12.5px] text-[#5B5D51] leading-snug">
                          {VARIANT_NOTES[variant]}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#F0ECE2] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`opening-review-replay-${variant}`}
                            onClick={() => handleReplaySingleCard(variant)}
                            className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#FAF9F5] hover:bg-[#EFECE3] border border-[#E2DDD0] text-[12px] font-semibold text-[#1A1C15] cursor-pointer transition-colors"
                          >
                            <Play size={13} />
                            <span>Play</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`opening-review-peak-${variant}`}
                            onClick={() => handleToggleCardPeak(variant)}
                            className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg border text-[12px] font-semibold cursor-pointer transition-colors ${
                              effectiveMode === 'frozen'
                                ? 'bg-[#800020] text-[#FAF9F5] border-[#800020]'
                                : 'bg-[#FAF9F5] hover:bg-[#EFECE3] border-[#E2DDD0] text-[#1A1C15]'
                            }`}
                          >
                            <Pause size={13} />
                            <span>Peak</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          data-testid={`opening-review-focus-${variant}`}
                          onClick={() => handleFocusVariant(variant)}
                          className="min-h-[40px] px-3 inline-flex items-center gap-1 text-[12px] font-semibold text-[#800020] hover:underline cursor-pointer"
                        >
                          <span>Inspect</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          /* Focus Stage & Frame-Accurate Timeline Scrubber */
          <div
            data-testid="opening-review-focus-panel"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Variant Switcher + Live Stage */}
            <div className="lg:col-span-7 bg-white border border-[#E2DDD0] rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(35,29,21,0.05)]">
              <div className="px-4 py-3 border-b border-[#EDE9DE] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {SIGNATURE_OPENING_VARIANTS.map((v, idx) => (
                    <button
                      key={v}
                      type="button"
                      data-testid={`opening-review-select-${v}`}
                      onClick={() => handleFocusVariant(v)}
                      className={`min-h-[40px] px-3 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                        focusVariant === v
                          ? 'bg-[#800020] text-[#FAF9F5]'
                          : 'bg-[#FAF9F5] text-[#4C4E45] hover:text-[#1A1C15] border border-[#E5E0D5]'
                      }`}
                    >
                      {`${idx + 1}. ${SIGNATURE_VEHICLE_META[v].label}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 sm:p-5 bg-[#FAF9F5] flex items-center justify-center">
                <div className="w-full max-w-[360px] mx-auto">
                  <ReviewStagePreview
                    variant={focusVariant}
                    language={language}
                    playbackMode={focusPlaybackMode}
                    frozenTimeMs={focusTimeMs}
                    replayNonce={focusReplayNonce}
                    variantTileMode="focus"
                    onPhaseChange={setFocusPhase}
                    onLiveElapsedMs={setFocusTimeMs}
                    skipSignalRef={focusSkipRef}
                  />
                </div>
              </div>
            </div>

            {/* Interactive Controls & Scrubber */}
            <div className="lg:col-span-5 bg-white border border-[#E2DDD0] rounded-2xl p-5 sm:p-6 space-y-5 shadow-[0_2px_12px_rgba(35,29,21,0.05)]">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-[22px] font-bold text-[#1A1C15]">
                    {SIGNATURE_VEHICLE_META[focusVariant].label}
                  </h2>
                  <span className="font-mono text-[12px] font-semibold tabular-nums text-[#800020]">
                    {`${focusTimeMs} ms / ${TOTAL_SEQUENCE_MS} ms`}
                  </span>
                </div>
                <p className="text-[13px] text-[#5B5D51]">{VARIANT_NOTES[focusVariant]}</p>
                <p className="text-[12.5px] font-medium text-[#1A1C15] pt-1">
                  {`Beat: ${describeTimelineBeat(focusTimeMs)} · Phase: ${focusPhase}`}
                </p>
              </div>

              {/* Scrubber Slider */}
              <div className="space-y-2 pt-2 border-t border-[#F0ECE2]">
                <label htmlFor="opening-review-scrubber" className="block text-[12px] font-semibold text-[#4C4E45]">
                  Timeline Scrubber (0s – 2.8s Vehicle · 2.8s – 4.1s Handoff)
                </label>
                <input
                  id="opening-review-scrubber"
                  data-testid="opening-review-scrubber"
                  type="range"
                  min={0}
                  max={TOTAL_SEQUENCE_MS}
                  step={20}
                  value={focusTimeMs}
                  onChange={(e) => handleScrub(Number(e.target.value))}
                  className="w-full accent-[#800020] h-2 cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    { label: '0s IDEM[O]', ms: 40 },
                    { label: '1.4s Peak', ms: 1400 },
                    { label: '2.8s Return', ms: 2740 },
                    { label: '3.2s Glide', ms: 3200 },
                    { label: '4.1s Settled', ms: TOTAL_SEQUENCE_MS },
                  ].map((stop) => (
                    <button
                      key={stop.label}
                      type="button"
                      onClick={() => handleScrub(stop.ms)}
                      className="min-h-[40px] px-2.5 py-1 rounded-lg bg-[#FAF9F5] hover:bg-[#EFECE3] border border-[#E2DDD0] text-[11.5px] font-medium text-[#1A1C15] cursor-pointer transition-colors"
                    >
                      {stop.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary Action Controls */}
              <div className="space-y-2.5 pt-2 border-t border-[#F0ECE2]">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="opening-review-focus-play"
                    onClick={() => {
                      setFocusPlaybackMode('live');
                      setFocusTimeMs(0);
                      setFocusReplayNonce((n) => n + 1);
                    }}
                    className="min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#800020] hover:bg-[#660019] text-[#FAF9F5] text-[13px] font-semibold cursor-pointer transition-colors"
                  >
                    <Play size={15} />
                    <span>Play Full 4.1s</span>
                  </button>
                  <button
                    type="button"
                    data-testid="opening-review-focus-skip"
                    onClick={() => focusSkipRef.current?.()}
                    disabled={focusPlaybackMode !== 'live' || focusPhase === 'done'}
                    className="min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-[#D8D2C5] hover:border-[#800020] disabled:opacity-45 disabled:cursor-not-allowed text-[#1A1C15] text-[13px] font-semibold cursor-pointer transition-colors"
                  >
                    <SkipForward size={15} />
                    <span>Test Skip</span>
                  </button>
                </div>

                {onTestLiveLaunch && (
                  <button
                    type="button"
                    data-testid="opening-review-live-launch"
                    onClick={() => onTestLiveLaunch(focusVariant)}
                    className="w-full min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE3] border border-[#D8D2C5] text-[#1A1C15] text-[13px] font-semibold cursor-pointer transition-colors"
                  >
                    <ExternalLink size={15} />
                    <span>Run Real Fresh Launch (Full Screen)</span>
                  </button>
                )}
              </div>

              <div className="pt-2 border-t border-[#F0ECE2] text-[12px] text-[#5B5D51] flex items-center justify-between">
                <span>IDEMO Editorial Identity · Offline Native SVG/CSS</span>
                <IdemoLogo showBg={false} tight className="w-[74px] h-[20px]" />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
