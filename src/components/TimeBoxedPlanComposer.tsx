/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Recommendation } from '../types';
import type { CountryId } from '../config/countries';
import { locationService } from '../lib/locationService';
import { CompanionHelpButton } from './travellersCompanion/CompanionHelpButton';
import {
  BudgetMode,
  CuratedTimeBoxedPlan,
  PLAN_START_HUBS,
  PlanMobilityMode,
  PlanStartHubId,
  PlanTimeWindowHours,
  generateTimeBoxedPlans,
  getDefaultStartHubForCountry,
  getPlanStartHubsForCountry,
} from '../lib/timeBoxedPlanEngine';
import type { HubAvailabilityConfig, JourneyOriginContext } from '../lib/journeyOrigin';
import {
  getDirectStaticImageUrl,
  getOptimizedImageUrl,
  resolveMediaDisplayUrl,
} from '../utils/assetHelper';
import { TRANSLATIONS } from '../data/translations';
import { getMedicalLocalizedCopy } from '../lib/medicalTourismConfig';
import {
  findSuggestedProducerStopForPlan,
  getLocalizedProducerFields,
  getMadeInCountryCopy,
} from '../lib/madeInSerbiaConfig';
import { DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS } from '../data/madeInMontenegroProducers';
import { DEFAULT_MADE_IN_CROATIA_PRODUCERS } from '../data/madeInCroatiaProducers';
import { DEFAULT_MADE_IN_HUNGARY_PRODUCERS } from '../data/madeInHungaryProducers';
import {
  MADE_IN_SERBIA_PLANNER_UPDATED_EVENT,
  MADE_IN_SERBIA_UPDATED_EVENT,
  getMadeInSerbiaProducers,
  getSavedProducerPlanItems,
  removeSavedProducerPlanItem,
  upsertSavedProducerPlanItem,
} from '../lib/madeInSerbiaStore';

export interface MedicalRecoveryAnchor {
  originLabel: string;
  coords: { lat: number; lng: number };
  recoveryPace: 'gentle_calm' | 'indoor_uv_safe';
  clinicTitle: string;
}

export interface TimeBoxedPlanComposerProps {
  allRecommendations: Recommendation[];
  scheduledItemIds: Set<string>;
  language: string;
  selectedCountryId?: CountryId;
  orbitX?: number;
  orbitY?: number;
  hasAppliedMoodOrbit?: boolean;
  budget?: number;
  selectedCategories?: string[];
  currentWeather?: 'Sunny' | 'Rainy' | 'Snowy' | 'Cloudy';
  lowSignalMode?: boolean;
  recoveryAnchor?: MedicalRecoveryAnchor | null;
  hubAvailability?: HubAvailabilityConfig;
  onClearRecoveryAnchor?: () => void;
  onSavePlan: (plan: CuratedTimeBoxedPlan) => boolean | Promise<boolean>;
  onViewInPlanner?: (plan: CuratedTimeBoxedPlan) => void;
  onAskLocalToTailor: (plan: CuratedTimeBoxedPlan) => void;
  onSelectRec?: (recId: string, journeyOrigin?: JourneyOriginContext) => void;
  onOpenProducer?: (producerId: string) => void;
  onOpenMoodOrbit?: () => void;
}

const TIME_WINDOWS: PlanTimeWindowHours[] = [2, 4, 6, 8];

/**
 * In-memory session snapshot (isolated per country) so navigating from a stop to
 * its DetailsScreen and returning restores the exact preferences, active outing,
 * expanded details, and carousel scroll position without cross-country hub leaks.
 */
interface PersistedTodayState {
  hours: PlanTimeWindowHours;
  startHubId: PlanStartHubId;
  mobility: PlanMobilityMode;
  budgetMode: BudgetMode;
  activeIndex: number;
  expandedPlanId: string | null;
}

const persistedTodayStateByCountry: Record<CountryId, PersistedTodayState> = {
  serbia: {
    hours: 4,
    startHubId: 'new_belgrade',
    mobility: 'no_car',
    budgetMode: 'preferred',
    activeIndex: 0,
    expandedPlanId: null,
  },
  montenegro: {
    hours: 4,
    startHubId: 'kotor_old_town',
    mobility: 'no_car',
    budgetMode: 'preferred',
    activeIndex: 0,
    expandedPlanId: null,
  },
  croatia: {
    hours: 4,
    startHubId: 'zagreb_ban_jelacic',
    mobility: 'no_car',
    budgetMode: 'preferred',
    activeIndex: 0,
    expandedPlanId: null,
  },
  hungary: {
    hours: 4,
    startHubId: 'budapest_deak',
    mobility: 'no_car',
    budgetMode: 'preferred',
    activeIndex: 0,
    expandedPlanId: null,
  },
};

function interpolate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [key, val]) => acc.replace(new RegExp(`\\{${key}\\}`, 'g'), String(val)),
    template
  );
}

function getLocalizedStopTitle(rec: Recommendation, language: string): string {
  const lang = String(language || 'en').toLowerCase();
  const translated = (rec as any)?.translations?.[lang]?.title;
  if (typeof translated === 'string' && translated.trim()) return translated.trim();
  if (lang === 'sr' && (rec as any).titleSr) return String((rec as any).titleSr).trim();
  return String(rec.title || '').trim();
}

function getLocalizedStopLocation(rec: Recommendation, language: string): string {
  const lang = String(language || 'en').toLowerCase();
  const translated = (rec as any)?.translations?.[lang]?.location;
  if (typeof translated === 'string' && translated.trim()) return translated.trim();
  return String(rec.location || '').trim();
}

function getLocalizedStopSummary(rec: Recommendation, language: string): string {
  const lang = String(language || 'en').toLowerCase();
  const translated = (rec as any)?.translations?.[lang]?.shortDescription;
  const raw =
    (typeof translated === 'string' && translated.trim()) ||
    (typeof rec.shortDescription === 'string' && rec.shortDescription.trim()) ||
    '';
  if (!raw) return getLocalizedStopLocation(rec, lang);
  const firstSentence = raw.match(/^(.+?[.!?。！？])(?:\s|$)/)?.[1] || raw;
  return firstSentence.length > 96 ? `${firstSentence.slice(0, 92).trim()}…` : firstSentence;
}

function formatStopsSubtitle(
  plan: CuratedTimeBoxedPlan,
  language: string,
  t: Record<string, string>
): string {
  const names = plan.stops.map((s) => getLocalizedStopTitle(s, language)).filter(Boolean);
  if (names.length >= 2) {
    const template = t.planner_today_stops_and || '{first} and {second}';
    return interpolate(template, { first: names[0], second: names[1] });
  }
  if (names.length === 1) {
    const stop = plan.stops[0];
    const loc = getLocalizedStopLocation(stop, language);
    // If the editorial title already matches the stop name closely, show its short description or location
    if (
      plan.editorialTitle.toLowerCase().includes(names[0].toLowerCase()) ||
      names[0].toLowerCase().includes(plan.editorialTitle.toLowerCase())
    ) {
      return getLocalizedStopSummary(stop, language) || loc || names[0];
    }
    return loc ? `${names[0]} · ${loc}` : names[0];
  }
  return '';
}

function isLocallyAvailableUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('data:') || url.startsWith('blob:')) return true;
  if (url.startsWith('/')) return true;
  try {
    if (typeof window !== 'undefined') {
      const parsed = new URL(url, window.location.href);
      return parsed.origin === window.location.origin;
    }
  } catch {
    return false;
  }
  return false;
}

async function isUrlPresentInBrowserCache(url: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window) || !url) return false;
  try {
    const match = await window.caches.match(url);
    return Boolean(match);
  } catch {
    return false;
  }
}

/**
 * Approved recommendation landscape photo using the exact same verified media
 * resolution pipeline and crop treatment as Explore (HomeRecommendationCard).
 */
const PlanHeroPhoto: React.FC<{
  stop: Recommendation;
  alt: string;
  lowSignalMode?: boolean;
  priority?: boolean;
}> = ({ stop, alt, lowSignalMode = false, priority = false }) => {
  const rawImage = typeof stop.image === 'string' ? stop.image.trim() : '';
  const [resolvedSrc, setResolvedSrc] = useState<string>('');
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    if (!rawImage) {
      setResolvedSrc('');
      setFailed(true);
      return;
    }

    const isGovernedMedia =
      rawImage.startsWith('recommendation-media/') || rawImage.startsWith('/recommendation-media/');

    if (isGovernedMedia) {
      resolveMediaDisplayUrl(rawImage)
        .then((url) => {
          if (!active) return;
          if (url) {
            setResolvedSrc(url);
            setFailed(false);
          } else {
            setResolvedSrc('');
            setFailed(true);
          }
        })
        .catch(() => {
          if (!active) return;
          const fallback = getDirectStaticImageUrl(rawImage);
          if (fallback) {
            setResolvedSrc(fallback);
            setFailed(false);
          } else {
            setResolvedSrc('');
            setFailed(true);
          }
        });
      return () => {
        active = false;
      };
    }

    const candidate = getOptimizedImageUrl(rawImage) || getDirectStaticImageUrl(rawImage);
    if (!candidate) {
      setResolvedSrc('');
      setFailed(true);
      return;
    }

    if (isLocallyAvailableUrl(candidate) || !lowSignalMode) {
      setResolvedSrc(candidate);
      setFailed(false);
      return;
    }

    isUrlPresentInBrowserCache(candidate).then((cached) => {
      if (!active) return;
      if (cached) {
        setResolvedSrc(candidate);
        setFailed(false);
      } else {
        setResolvedSrc('');
        setFailed(true);
      }
    });

    return () => {
      active = false;
    };
  }, [rawImage, lowSignalMode]);

  return (
    <div className="relative w-full aspect-[16/10] rounded-[12px] overflow-hidden bg-[#EAE5D8] border border-[#2D3025]/10">
      {!failed && resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => {
            const direct = getDirectStaticImageUrl(rawImage);
            if (direct && direct !== resolvedSrc) {
              setResolvedSrc(direct);
            } else {
              setFailed(true);
            }
          }}
          className="w-full h-full object-cover object-center select-none pointer-events-none"
        />
      ) : (
        <div
          aria-hidden="true"
          className="w-full h-full flex items-end p-4 bg-gradient-to-br from-[#EAE5D8] via-[#EFECE2] to-[#E2DCCB]"
        >
          <span className="font-serif text-[17px] text-[#2D3025]/70 leading-snug line-clamp-2">
            {alt}
          </span>
        </div>
      )}
    </div>
  );
};

export const TimeBoxedPlanComposer: React.FC<TimeBoxedPlanComposerProps> = ({
  allRecommendations,
  scheduledItemIds,
  language,
  selectedCountryId = 'serbia',
  orbitX,
  orbitY,
  hasAppliedMoodOrbit = false,
  budget,
  selectedCategories,
  currentWeather,
  lowSignalMode = false,
  recoveryAnchor = null,
  hubAvailability,
  onClearRecoveryAnchor,
  onSavePlan,
  onViewInPlanner,
  onAskLocalToTailor,
  onSelectRec,
  onOpenProducer,
  onOpenMoodOrbit,
}) => {
  const lang = String(language || 'en').toLowerCase();
  const t: Record<string, string> = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const medicalCopy = useMemo(() => getMedicalLocalizedCopy(lang), [lang]);
  const defaultHubId = getDefaultStartHubForCountry(selectedCountryId, hubAvailability);
  const countryPersistedState = persistedTodayStateByCountry[selectedCountryId] || persistedTodayStateByCountry.serbia;

  const [hours, setHours] = useState<PlanTimeWindowHours>(countryPersistedState.hours);
  const [startHubId, setStartHubId] = useState<PlanStartHubId>(countryPersistedState.startHubId);
  const [mobility, setMobility] = useState<PlanMobilityMode>(countryPersistedState.mobility);
  const [budgetMode, setBudgetMode] = useState<BudgetMode>(countryPersistedState.budgetMode);
  const [activeIndex, setActiveIndex] = useState<number>(countryPersistedState.activeIndex);
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(countryPersistedState.expandedPlanId);

  // Filter bottom sheet state (uncommitted draft discarded on dismiss)
  const [isSheetOpen, setIsSheetOpen] = useState<boolean>(false);
  const [draftHours, setDraftHours] = useState<PlanTimeWindowHours>(hours);
  const [draftStartHubId, setDraftStartHubId] = useState<PlanStartHubId>(startHubId);
  const [draftMobility, setDraftMobility] = useState<PlanMobilityMode>(mobility);
  const [draftBudgetMode, setDraftBudgetMode] = useState<BudgetMode>(budgetMode);

  // Per-plan save error state (keeps card usable with concise retry message if save fails)
  const [saveErrorPlanId, setSaveErrorPlanId] = useState<string | null>(null);
  const [savingPlanId, setSavingPlanId] = useState<string | null>(null);
  const [madeInSerbiaProducers, setMadeInSerbiaProducers] = useState(() =>
    getMadeInSerbiaProducers()
  );
  const [savedProducerIds, setSavedProducerIds] = useState<Set<string>>(
    () => new Set(getSavedProducerPlanItems().map((item) => item.producerId))
  );

  // Sync browsing state cleanly when switching destination countries
  useEffect(() => {
    const nextState = persistedTodayStateByCountry[selectedCountryId] || persistedTodayStateByCountry.serbia;
    const validIds = new Set(
      getPlanStartHubsForCountry(selectedCountryId, hubAvailability).map((h) => h.id)
    );
    const safeHub =
      nextState.startHubId === 'live_gps' || validIds.has(nextState.startHubId)
        ? nextState.startHubId
        : getDefaultStartHubForCountry(selectedCountryId, hubAvailability);
    setHours(nextState.hours);
    setStartHubId(safeHub);
    setMobility(nextState.mobility);
    setBudgetMode(nextState.budgetMode);
    setActiveIndex(nextState.activeIndex);
    setExpandedPlanId(nextState.expandedPlanId);
    setDraftHours(nextState.hours);
    setDraftStartHubId(safeHub);
    setDraftMobility(nextState.mobility);
    setDraftBudgetMode(nextState.budgetMode);
    setIsSheetOpen(false);
    setSaveErrorPlanId(null);
  }, [selectedCountryId, hubAvailability]);

  useEffect(() => {
    const syncProducers = () => setMadeInSerbiaProducers(getMadeInSerbiaProducers());
    const syncSaved = () =>
      setSavedProducerIds(new Set(getSavedProducerPlanItems().map((item) => item.producerId)));
    if (typeof window !== 'undefined') {
      window.addEventListener(MADE_IN_SERBIA_UPDATED_EVENT, syncProducers);
      window.addEventListener(MADE_IN_SERBIA_PLANNER_UPDATED_EVENT, syncSaved);
      return () => {
        window.removeEventListener(MADE_IN_SERBIA_UPDATED_EVENT, syncProducers);
        window.removeEventListener(MADE_IN_SERBIA_PLANNER_UPDATED_EVENT, syncSaved);
      };
    }
  }, []);

  const madeInSerbiaCopy = useMemo(
    () => getMadeInCountryCopy(lang, selectedCountryId),
    [lang, selectedCountryId]
  );
  const activeCountryProducers = useMemo(
    () =>
      selectedCountryId === 'montenegro'
        ? DEFAULT_MADE_IN_MONTENEGRO_PRODUCERS
        : selectedCountryId === 'croatia'
          ? DEFAULT_MADE_IN_CROATIA_PRODUCERS
          : selectedCountryId === 'hungary'
            ? DEFAULT_MADE_IN_HUNGARY_PRODUCERS
            : madeInSerbiaProducers,
    [selectedCountryId, madeInSerbiaProducers]
  );

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);
  const scrollRafRef = useRef<number | null>(null);
  const isProgrammaticScrollRef = useRef<boolean>(false);

  const isLiveGpsAvailable = locationService.getActiveOrigin(selectedCountryId).isLiveGps;

  const startHubOptions: Array<{ id: PlanStartHubId; label: string }> = useMemo(() => {
    const base: Array<{ id: PlanStartHubId; label: string }> = getPlanStartHubsForCountry(
      selectedCountryId,
      hubAvailability
    ).map((hub) => ({
      id: hub.id,
      label: hub.labels[lang] || hub.labels.en,
    }));
    if (isLiveGpsAvailable) {
      base.unshift({
        id: 'live_gps',
        label: t.planner_today_live_location || 'My Live Location',
      });
    }
    return base;
  }, [selectedCountryId, hubAvailability, lang, isLiveGpsAvailable, t.planner_today_live_location]);

  // If live GPS was previously selected but is no longer active, fall back gracefully
  useEffect(() => {
    if (startHubId === 'live_gps' && !isLiveGpsAvailable) {
      setStartHubId(defaultHubId);
      countryPersistedState.startHubId = defaultHubId;
    }
  }, [startHubId, isLiveGpsAvailable, defaultHubId, countryPersistedState]);

  // Reset to the first card when entering recovery-anchor mode from a Medical clinic
  useEffect(() => {
    if (recoveryAnchor) {
      setActiveIndex(0);
      countryPersistedState.activeIndex = 0;
      setExpandedPlanId(null);
      countryPersistedState.expandedPlanId = null;
      window.requestAnimationFrame(() => {
        carouselRef.current?.scrollTo({ left: 0, behavior: 'auto' });
      });
    }
  }, [recoveryAnchor, countryPersistedState]);

  const effectiveStartHubId: PlanStartHubId = useMemo(() => {
    if (startHubId === 'live_gps' && isLiveGpsAvailable) return 'live_gps';
    const valid = startHubOptions.some((opt) => opt.id === startHubId);
    return valid ? startHubId : defaultHubId;
  }, [startHubId, isLiveGpsAvailable, startHubOptions, defaultHubId]);

  const curatedPlans = useMemo(() => {
    return generateTimeBoxedPlans(
      allRecommendations,
      {
        countryId: selectedCountryId,
        hours,
        startHubId: effectiveStartHubId,
        mobility,
        language: lang,
        orbitX,
        orbitY,
        hasAppliedMoodOrbit,
        budget,
        budgetMode,
        selectedCategories,
        currentWeather,
        customOrigin: recoveryAnchor
          ? { coords: recoveryAnchor.coords, label: recoveryAnchor.originLabel }
          : undefined,
        recoveryPace: recoveryAnchor?.recoveryPace,
        hubAvailability,
      },
      3
    );
  }, [
    allRecommendations,
    selectedCountryId,
    hours,
    effectiveStartHubId,
    mobility,
    lang,
    orbitX,
    orbitY,
    hasAppliedMoodOrbit,
    budget,
    budgetMode,
    selectedCategories,
    currentWeather,
    recoveryAnchor,
    hubAvailability,
  ]);

  // Clamp activeIndex if result count shrinks
  useEffect(() => {
    if (curatedPlans.length === 0) {
      if (activeIndex !== 0) {
        setActiveIndex(0);
        countryPersistedState.activeIndex = 0;
      }
      return;
    }
    if (activeIndex >= curatedPlans.length) {
      const clamped = curatedPlans.length - 1;
      setActiveIndex(clamped);
      countryPersistedState.activeIndex = clamped;
    }
  }, [curatedPlans.length, activeIndex, countryPersistedState]);

  // Persist browsing state so returning from a stop restores the exact outing and scroll position
  useEffect(() => {
    countryPersistedState.hours = hours;
    countryPersistedState.startHubId = effectiveStartHubId;
    countryPersistedState.mobility = mobility;
    countryPersistedState.budgetMode = budgetMode;
    countryPersistedState.activeIndex = activeIndex;
    countryPersistedState.expandedPlanId = expandedPlanId;
  }, [countryPersistedState, hours, effectiveStartHubId, mobility, budgetMode, activeIndex, expandedPlanId]);

  const scrollToSlide = useCallback((index: number, behavior: ScrollBehavior = 'smooth') => {
    const track = carouselRef.current;
    const targetSlide = slideRefs.current[index];
    if (!track || !targetSlide) return;

    isProgrammaticScrollRef.current = true;
    const left = Math.max(0, targetSlide.offsetLeft - track.offsetLeft);
    track.scrollTo({ left, behavior });
    setActiveIndex(index);
    countryPersistedState.activeIndex = index;

    window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, behavior === 'auto' ? 60 : 320);
  }, [countryPersistedState]);

  // Restore exact horizontal slide position on mount (e.g. when returning from a stop's DetailsScreen)
  useLayoutEffect(() => {
    if (countryPersistedState.activeIndex > 0 && curatedPlans.length > countryPersistedState.activeIndex) {
      const idx = countryPersistedState.activeIndex;
      const frame = window.requestAnimationFrame(() => {
        scrollToSlide(idx, 'auto');
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [countryPersistedState, curatedPlans.length, scrollToSlide]);

  // Sync activeIndex while swiping horizontally
  const handleCarouselScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current) return;
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = window.requestAnimationFrame(() => {
      const track = carouselRef.current;
      if (!track || curatedPlans.length <= 1) return;
      const trackLeft = track.scrollLeft;
      let closestIdx = 0;
      let closestDist = Infinity;
      for (let i = 0; i < curatedPlans.length; i++) {
        const slide = slideRefs.current[i];
        if (!slide) continue;
        const slideLeft = Math.max(0, slide.offsetLeft - track.offsetLeft);
        const dist = Math.abs(slideLeft - trackLeft);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = i;
        }
      }
      setActiveIndex((prev) => {
        if (prev !== closestIdx) {
          countryPersistedState.activeIndex = closestIdx;
          return closestIdx;
        }
        return prev;
      });
    });
  }, [countryPersistedState, curatedPlans.length]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  // Close bottom sheet on Escape key (discards uncommitted edits)
  useEffect(() => {
    if (!isSheetOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSheetOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSheetOpen]);

  const openFilterSheet = useCallback(() => {
    setDraftHours(hours);
    setDraftStartHubId(effectiveStartHubId);
    setDraftMobility(mobility);
    setDraftBudgetMode(budgetMode);
    setIsSheetOpen(true);
  }, [hours, effectiveStartHubId, mobility, budgetMode]);

  const dismissFilterSheet = useCallback(() => {
    // Discard uncommitted draft changes
    setIsSheetOpen(false);
  }, []);

  const applyFilterSheet = useCallback(() => {
    setHours(draftHours);
    setStartHubId(draftStartHubId);
    setMobility(draftMobility);
    setBudgetMode(draftBudgetMode);
    setExpandedPlanId(null);
    setSaveErrorPlanId(null);
    setActiveIndex(0);
    countryPersistedState.hours = draftHours;
    countryPersistedState.startHubId = draftStartHubId;
    countryPersistedState.mobility = draftMobility;
    countryPersistedState.budgetMode = draftBudgetMode;
    countryPersistedState.activeIndex = 0;
    countryPersistedState.expandedPlanId = null;
    setIsSheetOpen(false);
    window.requestAnimationFrame(() => {
      carouselRef.current?.scrollTo({ left: 0, behavior: 'auto' });
    });
  }, [countryPersistedState, draftHours, draftStartHubId, draftMobility, draftBudgetMode]);

  const switchToPreferredBudgetMode = useCallback(() => {
    setBudgetMode('preferred');
    setDraftBudgetMode('preferred');
    setExpandedPlanId(null);
    setSaveErrorPlanId(null);
    setActiveIndex(0);
    countryPersistedState.budgetMode = 'preferred';
    countryPersistedState.activeIndex = 0;
    countryPersistedState.expandedPlanId = null;
  }, [countryPersistedState]);

  const formatTimeLabel = useCallback(
    (w: PlanTimeWindowHours): string => {
      if (w === 8) return t.planner_today_full_day || 'Full day';
      return interpolate(t.planner_today_hours || '{hours} hours', { hours: w });
    },
    [t.planner_today_full_day, t.planner_today_hours]
  );

  const currentHubLabel = useMemo(() => {
    if (recoveryAnchor?.originLabel) return recoveryAnchor.originLabel;
    return (
      startHubOptions.find((opt) => opt.id === effectiveStartHubId)?.label ||
      PLAN_START_HUBS[defaultHubId].labels[lang] ||
      PLAN_START_HUBS[defaultHubId].labels.en
    );
  }, [recoveryAnchor, startHubOptions, effectiveStartHubId, defaultHubId, lang]);

  const summaryLineText = useMemo(() => {
    const timePart = formatTimeLabel(hours);
    const areaPart = interpolate(t.planner_today_from_area || 'From {area}', {
      area: currentHubLabel,
    });
    const transportPart =
      mobility === 'no_car'
        ? t.planner_today_no_car || 'No car'
        : t.planner_today_with_car || 'With car';
    const strictPart =
      budgetMode === 'strict' && typeof budget === 'number' && Number.isFinite(budget) && budget > 0
        ? ` · ${interpolate(t.planner_budget_strict_summary || 'Strict (€{budget})', {
            budget: Math.round(budget),
          })}`
        : '';
    return `${timePart} · ${areaPart} · ${transportPart}${strictPart}`;
  }, [
    hours,
    formatTimeLabel,
    currentHubLabel,
    mobility,
    budgetMode,
    budget,
    t.planner_today_from_area,
    t.planner_today_no_car,
    t.planner_today_with_car,
    t.planner_budget_strict_summary,
  ]);

  const handlePrimarySaveAction = async (plan: CuratedTimeBoxedPlan, alreadySaved: boolean) => {
    if (alreadySaved) {
      setSaveErrorPlanId(null);
      onViewInPlanner?.(plan);
      return;
    }
    setSaveErrorPlanId(null);
    setSavingPlanId(plan.id);
    try {
      const ok = await onSavePlan(plan);
      if (ok === false) {
        setSaveErrorPlanId(plan.id);
      }
    } catch {
      setSaveErrorPlanId(plan.id);
    } finally {
      setSavingPlanId(null);
    }
  };

  const sheetPortal =
    isSheetOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            data-testid="timeboxed-filter-sheet-backdrop"
            role="presentation"
            onClick={dismissFilterSheet}
            className="fixed inset-0 z-[140] bg-[#1D1F19]/45 backdrop-blur-[2px] flex items-end justify-center"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="timeboxed-filter-sheet-title"
              data-testid="timeboxed-filter-sheet"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[420px] rounded-t-[24px] bg-[#FAF9F5] border-t border-[#DFDAD0] shadow-[0_-12px_40px_rgba(29,31,25,0.18)] px-5 pt-3 pb-[max(24px,env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto"
            >
              {/* Drag affordance */}
              <div className="w-10 h-1 rounded-full bg-[#D2CCB9] mx-auto mb-3" aria-hidden="true" />

              {/* Sheet Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E7E2D6]">
                <h2
                  id="timeboxed-filter-sheet-title"
                  className="font-serif text-[22px] font-bold text-[#2D3025] leading-tight"
                >
                  {t.planner_today_sheet_title || 'Your preferences'}
                </h2>
                <button
                  type="button"
                  data-testid="timeboxed-sheet-close-btn"
                  aria-label={t.planner_today_close || 'Close'}
                  onClick={dismissFilterSheet}
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-full text-[#2D3025] hover:bg-[#EFECE3] transition-colors cursor-pointer"
                >
                  <X size={20} strokeWidth={1.8} />
                </button>
              </div>

              <div className="py-4 space-y-5">
                {/* 1. Time available */}
                <fieldset className="space-y-2">
                  <legend className="text-[13px] font-sans font-semibold text-[#2D3025]">
                    {t.planner_today_time_label || 'Time available'}
                  </legend>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TIME_WINDOWS.map((w) => {
                      const selected = draftHours === w;
                      return (
                        <button
                          key={w}
                          type="button"
                          data-testid={`timeboxed-hours-${w}`}
                          aria-pressed={selected}
                          onClick={() => setDraftHours(w)}
                          className={`min-h-[44px] px-3 rounded-[10px] text-[14px] font-sans font-medium border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                              : 'bg-white text-[#2D3025] border-[#DDD7C8] hover:bg-[#F3EFE6]'
                          }`}
                        >
                          {formatTimeLabel(w)}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* 2. Starting area dropdown */}
                <div className="space-y-2">
                  <label
                    htmlFor="timeboxed-start-area-select"
                    className="block text-[13px] font-sans font-semibold text-[#2D3025]"
                  >
                    {t.planner_today_start_label || 'Starting area'}
                  </label>
                  <div className="relative">
                    <select
                      id="timeboxed-start-area-select"
                      data-testid="timeboxed-start-area-select"
                      value={draftStartHubId}
                      onChange={(e) => setDraftStartHubId(e.target.value as PlanStartHubId)}
                      className="w-full min-h-[46px] appearance-none rounded-[10px] border border-[#DDD7C8] bg-white pl-3.5 pr-10 text-[15px] font-sans font-medium text-[#2D3025] focus:outline-none focus:ring-2 focus:ring-[#800020] cursor-pointer"
                    >
                      {startHubOptions.map((hub) => (
                        <option key={hub.id} value={hub.id}>
                          {hub.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={17}
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5A584F]"
                    />
                  </div>
                </div>

                {/* 3. Two-option transport selector */}
                <fieldset className="space-y-2">
                  <legend className="text-[13px] font-sans font-semibold text-[#2D3025]">
                    {t.planner_today_transport_label || 'Transport'}
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="timeboxed-mobility-no_car"
                      aria-pressed={draftMobility === 'no_car'}
                      onClick={() => setDraftMobility('no_car')}
                      className={`min-h-[46px] px-3 rounded-[10px] text-[14.5px] font-sans font-medium border transition-colors cursor-pointer ${
                        draftMobility === 'no_car'
                          ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                          : 'bg-white text-[#2D3025] border-[#DDD7C8] hover:bg-[#F3EFE6]'
                      }`}
                    >
                      {t.planner_today_no_car || 'No car'}
                    </button>
                    <button
                      type="button"
                      data-testid="timeboxed-mobility-with_car"
                      aria-pressed={draftMobility === 'with_car'}
                      onClick={() => setDraftMobility('with_car')}
                      className={`min-h-[46px] px-3 rounded-[10px] text-[14.5px] font-sans font-medium border transition-colors cursor-pointer ${
                        draftMobility === 'with_car'
                          ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                          : 'bg-white text-[#2D3025] border-[#DDD7C8] hover:bg-[#F3EFE6]'
                      }`}
                    >
                      {t.planner_today_with_car || 'With car'}
                    </button>
                  </div>
                </fieldset>

                {/* 4. Budget preference selector (Preferred / Strict) */}
                <fieldset className="space-y-2">
                  <legend className="text-[13px] font-sans font-semibold text-[#2D3025]">
                    {t.planner_budget_mode_label || 'Budget preference'}
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="timeboxed-budget-mode-preferred"
                      aria-pressed={draftBudgetMode === 'preferred'}
                      onClick={() => setDraftBudgetMode('preferred')}
                      className={`min-h-[46px] px-3 rounded-[10px] text-[14.5px] font-sans font-medium border transition-colors cursor-pointer ${
                        draftBudgetMode === 'preferred'
                          ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                          : 'bg-white text-[#2D3025] border-[#DDD7C8] hover:bg-[#F3EFE6]'
                      }`}
                    >
                      {t.planner_budget_mode_preferred || 'Preferred'}
                    </button>
                    <button
                      type="button"
                      data-testid="timeboxed-budget-mode-strict"
                      aria-pressed={draftBudgetMode === 'strict'}
                      onClick={() => setDraftBudgetMode('strict')}
                      className={`min-h-[46px] px-3 rounded-[10px] text-[14.5px] font-sans font-medium border transition-colors cursor-pointer ${
                        draftBudgetMode === 'strict'
                          ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                          : 'bg-white text-[#2D3025] border-[#DDD7C8] hover:bg-[#F3EFE6]'
                      }`}
                    >
                      {t.planner_budget_mode_strict || 'Strict'}
                    </button>
                  </div>
                  <p className="text-[12.5px] font-sans text-[#5A584F] leading-snug">
                    {t.planner_budget_mode_helper ||
                      'Preferred prioritises outings within budget. Strict shows only outings whose estimated total fits your budget.'}
                  </p>
                </fieldset>

                {/* Preserved optional Mood Orbit preference shortcut */}
                {onOpenMoodOrbit && (
                  <div className="pt-3 border-t border-[#E7E2D6] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-sans font-semibold text-[#2D3025]">
                        {t.planner_today_mood_orbit_label || 'Mood Orbit'}
                      </p>
                      {hasAppliedMoodOrbit && (
                        <p className="text-[12.5px] font-sans text-[#5A584F] mt-0.5">
                          {t.planner_today_mood_orbit_applied || 'Refined by your Mood Orbit'}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      data-testid="timeboxed-sheet-mood-orbit-btn"
                      onClick={() => {
                        setIsSheetOpen(false);
                        onOpenMoodOrbit();
                      }}
                      className="min-h-[44px] px-2 text-[14px] font-sans font-semibold text-[#800020] hover:text-[#5E0017] cursor-pointer shrink-0"
                    >
                      {t.planner_today_mood_orbit_adjust || 'Adjust'}
                    </button>
                  </div>
                )}
              </div>

              {/* Single Oxblood Apply CTA */}
              <button
                type="button"
                data-testid="timeboxed-sheet-apply-btn"
                onClick={applyFilterSheet}
                className="w-full min-h-[48px] rounded-[10px] bg-[#800020] hover:bg-[#6A001A] active:scale-[0.99] text-[#FAF9F5] font-sans text-[15px] font-semibold transition-all cursor-pointer"
              >
                {t.planner_today_apply || 'Apply'}
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <section
      data-testid="timeboxed-plan-composer"
      aria-labelledby="planner-today-heading"
      className="pt-1"
    >
      {/* Editorial Heading */}
      <div className="flex items-center justify-between gap-2">
        <h2
          id="planner-today-heading"
          data-testid="planner-today-heading"
          className="font-serif text-[25px] sm:text-[27px] leading-[1.14] font-bold tracking-[-0.015em] text-[#1D1F19] text-balance"
        >
          {t.planner_today_heading || 'What can I do today?'}
        </h2>
        <CompanionHelpButton context="time_boxed_planner" className="-mr-2 -my-1.5 shrink-0" />
      </div>

      {/* Single Readable Filter Summary Line */}
      <div className="mt-1">
        <button
          type="button"
          data-testid="timeboxed-filter-summary-btn"
          aria-expanded={isSheetOpen}
          aria-haspopup="dialog"
          onClick={openFilterSheet}
          className="min-h-[44px] -my-1.5 py-1.5 inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-left font-sans text-[15px] font-medium text-[#800020] hover:text-[#5E0017] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-md"
        >
          <span className="leading-snug">{summaryLineText}</span>
          <ChevronDown
            size={15}
            strokeWidth={2}
            aria-hidden="true"
            className={`text-[#2D3025] shrink-0 transition-transform duration-150 ${
              isSheetOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Removable Clinic Recovery-Pace Context Strip */}
      {recoveryAnchor && (
        <div
          data-testid="timeboxed-recovery-anchor-banner"
          className="mt-2.5 flex items-center justify-between gap-3 rounded-[12px] bg-[#F5F2E9] border border-[#DED8C8] px-3.5 py-2.5"
        >
          <div className="min-w-0">
            <p className="font-sans text-[13px] font-semibold text-[#2D3025] leading-snug">
              {interpolate(
                recoveryAnchor.recoveryPace === 'indoor_uv_safe'
                  ? medicalCopy.recoveryBannerIndoorUv
                  : medicalCopy.recoveryBannerGentle,
                { origin: recoveryAnchor.originLabel }
              )}
            </p>
            <p className="font-sans text-[12px] text-[#5A584F] truncate mt-0.5">
              {recoveryAnchor.clinicTitle}
            </p>
          </div>
          {onClearRecoveryAnchor && (
            <button
              type="button"
              data-testid="timeboxed-recovery-anchor-clear"
              onClick={onClearRecoveryAnchor}
              className="shrink-0 min-h-[36px] px-2.5 rounded-lg text-[12.5px] font-sans font-semibold text-[#800020] hover:bg-[#800020]/10 transition-colors cursor-pointer"
            >
              {medicalCopy.recoveryBannerClear}
            </button>
          )}
        </div>
      )}

      {/* Carousel / Empty State */}
      {curatedPlans.length === 0 ? (
        <div
          data-testid="timeboxed-empty-state"
          className="mt-4 py-7 px-4 border-t border-b border-[#E5E0D4] text-left space-y-3"
        >
          <p className="font-sans text-[15px] text-[#45433A] leading-relaxed">
            {budgetMode === 'strict' && typeof budget === 'number' && Number.isFinite(budget) && budget > 0
              ? interpolate(
                  t.planner_budget_strict_empty ||
                    'No outings fit strictly within €{budget} for these preferences. Switch to Preferred or adjust your preferences.',
                  { budget: Math.round(budget) }
                )
              : t.planner_today_empty_title || 'No outings match these preferences yet.'}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            {budgetMode === 'strict' && typeof budget === 'number' && Number.isFinite(budget) && budget > 0 && (
              <button
                type="button"
                data-testid="timeboxed-empty-switch-preferred-btn"
                onClick={switchToPreferredBudgetMode}
                className="min-h-[44px] px-5 rounded-[10px] bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5] font-sans text-[14.5px] font-semibold transition-colors cursor-pointer"
              >
                {t.planner_budget_switch_preferred || 'Switch to Preferred'}
              </button>
            )}
            <button
              type="button"
              data-testid="timeboxed-empty-adjust-btn"
              onClick={openFilterSheet}
              className={`min-h-[44px] px-5 rounded-[10px] font-sans text-[14.5px] font-semibold transition-colors cursor-pointer ${
                budgetMode === 'strict' && typeof budget === 'number' && Number.isFinite(budget) && budget > 0
                  ? 'border border-[#2D3025] bg-transparent text-[#2D3025] hover:bg-[#EFECE3]'
                  : 'bg-[#800020] hover:bg-[#6A001A] text-[#FAF9F5]'
              }`}
            >
              {t.planner_today_adjust_preferences || 'Adjust preferences'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          {/* Horizontal Swipeable Carousel (Peek Next Photo on Right When > 1 Result) */}
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            data-testid="timeboxed-plans-carousel"
            className={`flex gap-3.5 overflow-x-auto snap-x snap-mandatory overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              curatedPlans.length > 1 ? '-mx-5 px-5 scroll-pl-5' : ''
            }`}
          >
            {curatedPlans.map((plan, idx) => {
              const allStopsSaved =
                plan.stops.length > 0 &&
                plan.stops.every((s) => scheduledItemIds.has(String(s.id).trim()));
              const isDetailsOpen = expandedPlanId === plan.id;
              const featuredPhotoStop =
                plan.stops.find((s) => typeof s.image === 'string' && s.image.trim().length > 0) ||
                plan.stops[0];
              const stopsSubtitle = formatStopsSubtitle(plan, lang, t);
              const metaLine = plan.compactSpendLabel
                ? `${plan.compactTimeLabel} · ${plan.compactSpendLabel}`
                : plan.compactTimeLabel;
              const isSaving = savingPlanId === plan.id;
              const hasSaveError = saveErrorPlanId === plan.id;

              return (
                <article
                  key={plan.id}
                  ref={(el) => {
                    slideRefs.current[idx] = el;
                  }}
                  data-testid={`timeboxed-plan-card-${idx}`}
                  className={`${
                    curatedPlans.length > 1 ? 'w-[89%] shrink-0 snap-start' : 'w-full shrink-0'
                  } text-left`}
                >
                  {/* 1. Landscape Photo from Featured Stop */}
                  {featuredPhotoStop && (
                    <PlanHeroPhoto
                      stop={featuredPhotoStop}
                      alt={getLocalizedStopTitle(featuredPhotoStop, lang) || plan.editorialTitle}
                      lowSignalMode={lowSignalMode}
                      priority={idx === 0}
                    />
                  )}

                  {/* 2. Distinctive Serif Title */}
                  <h2
                    data-testid={`timeboxed-plan-title-${idx}`}
                    className="mt-3.5 font-serif text-[25px] sm:text-[26px] leading-[1.14] font-bold tracking-[-0.015em] text-[#2D3025] text-balance"
                  >
                    {plan.editorialTitle}
                  </h2>

                  {/* 3. Short Stops / Description Line */}
                  {stopsSubtitle && (
                    <p
                      data-testid={`timeboxed-plan-stops-line-${idx}`}
                      className="mt-1.5 font-sans text-[14.5px] leading-snug text-[#2D3025]/90"
                    >
                      {stopsSubtitle}
                    </p>
                  )}

                  {/* 4. Compact Duration & Estimated Spend Line */}
                  <p
                    data-testid={`timeboxed-plan-time-${idx}`}
                    className="mt-1 font-sans text-[14px] leading-snug text-[#45433A] tabular-nums"
                  >
                    {metaLine}
                  </p>

                  {/* 4b. Restrained Editorial Budget Status (when visitor budget is active) */}
                  {plan.budgetStatusLabel && (
                    <p
                      data-testid={`timeboxed-plan-budget-status-${idx}`}
                      className={`mt-0.5 font-sans text-[13px] font-medium leading-snug ${
                        plan.budgetStatus === 'within_budget'
                          ? 'text-[#315037]'
                          : plan.budgetStatus === 'above_budget'
                            ? 'text-[#7A2E1D]'
                            : 'text-[#6E4716]'
                      }`}
                    >
                      {plan.budgetStatusLabel}
                    </p>
                  )}

                  {/* 5. Material Booking Notice (ONLY when requirement materially affects doing the outing) */}
                  {plan.materialNotice && (
                    <p
                      data-testid={`timeboxed-plan-notice-${idx}`}
                      className="mt-1.5 font-sans text-[13px] font-medium leading-snug text-[#7A4B12]"
                    >
                      {plan.materialNotice}
                    </p>
                  )}

                  {/* 6. Plan Details Disclosure */}
                  <div className="mt-1">
                    <button
                      type="button"
                      data-testid={`timeboxed-plan-details-toggle-${idx}`}
                      aria-expanded={isDetailsOpen}
                      aria-controls={`timeboxed-plan-details-panel-${idx}`}
                      onClick={() => {
                        setExpandedPlanId((prev) => (prev === plan.id ? null : plan.id));
                      }}
                      className="min-h-[44px] -my-1 inline-flex items-center gap-1.5 font-sans text-[14.5px] font-semibold text-[#800020] hover:text-[#5E0017] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-md"
                    >
                      <span>{t.planner_today_plan_details || 'Plan details'}</span>
                      <ChevronDown
                        size={16}
                        strokeWidth={2}
                        aria-hidden="true"
                        className={`transition-transform duration-150 ${
                          isDetailsOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Expanded Inline Details */}
                  {isDetailsOpen && (
                    <div
                      id={`timeboxed-plan-details-panel-${idx}`}
                      data-testid={`timeboxed-plan-details-panel-${idx}`}
                      className="mt-1.5 mb-3 space-y-3"
                    >
                      {/* Numbered Stops in Order */}
                      <ol className="space-y-0.5">
                        {plan.stops.map((stop, sIdx) => (
                          <li key={stop.id}>
                            <button
                              type="button"
                              data-testid={`timeboxed-plan-stop-${idx}-${sIdx}`}
                              onClick={() => {
                                const targetTodayState =
                                  persistedTodayStateByCountry[selectedCountryId] || persistedTodayStateByCountry.serbia;
                                targetTodayState.activeIndex = idx;
                                targetTodayState.expandedPlanId = plan.id;
                                let stopOrigin: JourneyOriginContext | undefined = plan.originContext;
                                if (sIdx > 0 && plan.originContext) {
                                  const prevStop = plan.stops[sIdx - 1];
                                  if (
                                    prevStop?.coordinates &&
                                    typeof prevStop.coordinates.lat === 'number' &&
                                    prevStop.coordinates.lat !== 0
                                  ) {
                                    const prevTitle = getLocalizedStopTitle(prevStop, lang);
                                    stopOrigin = {
                                      source: plan.originContext.source,
                                      countryId: selectedCountryId,
                                      hubId: plan.originContext.hubId,
                                      label: prevTitle,
                                      coords: {
                                        lat: prevStop.coordinates.lat,
                                        lng: prevStop.coordinates.lng,
                                      },
                                      legKind: 'previous_stop',
                                      previousStopTitle: prevTitle,
                                      previousStopCoords: {
                                        lat: prevStop.coordinates.lat,
                                        lng: prevStop.coordinates.lng,
                                      },
                                      mobility,
                                      planBundleId: plan.id,
                                      stopIndex: sIdx,
                                      visitorConfirmedDisclosure:
                                        plan.originContext.visitorConfirmedDisclosure,
                                    };
                                  }
                                }
                                onSelectRec?.(stop.id, stopOrigin);
                              }}
                              className="w-full min-h-[44px] py-1.5 flex items-baseline gap-3 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-md"
                            >
                              <span className="w-4 shrink-0 font-sans text-[14.5px] font-semibold text-[#800020] tabular-nums">
                                {sIdx + 1}
                              </span>
                              <span className="font-sans text-[15px] font-medium text-[#2D3025] group-hover:text-[#800020] transition-colors leading-snug">
                                {getLocalizedStopTitle(stop, lang)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ol>

                      {/* Compact Key/Value Logistics Rows */}
                      <dl className="space-y-2 text-[14px] font-sans leading-snug pt-0.5">
                        <div className="grid grid-cols-[minmax(108px,36%)_1fr] gap-x-3 items-baseline">
                          <dt className="font-semibold text-[#2D3025]">
                            {t.planner_today_travel_return || 'Travel & return'}
                          </dt>
                          <dd className="text-[#45433A]">{plan.compactTravelSummary}</dd>
                        </div>

                        {(plan.spendBreakdownLines?.venueLine ||
                          plan.spendBreakdownLines?.transportLine ||
                          plan.spendIncludesNote) && (
                          <div
                            data-testid={`timeboxed-plan-spend-breakdown-${idx}`}
                            className="grid grid-cols-[minmax(108px,36%)_1fr] gap-x-3 items-baseline"
                          >
                            <dt className="font-semibold text-[#2D3025]">
                              {t.planner_today_spend_includes || 'Estimated spend'}
                            </dt>
                            <dd className="text-[#45433A] space-y-0.5">
                              {plan.spendBreakdownLines?.venueLine || plan.spendBreakdownLines?.transportLine ? (
                                <>
                                  {plan.spendBreakdownLines.venueLine && (
                                    <span className="block">{plan.spendBreakdownLines.venueLine}</span>
                                  )}
                                  {plan.spendBreakdownLines.transportLine && (
                                    <span className="block">{plan.spendBreakdownLines.transportLine}</span>
                                  )}
                                  {plan.spendBreakdownLines.disclosureLine && (
                                    <span className="block text-[12.5px] text-[#5A584F]">
                                      {plan.spendBreakdownLines.disclosureLine}
                                    </span>
                                  )}
                                </>
                              ) : (
                                plan.spendIncludesNote
                              )}
                            </dd>
                          </div>
                        )}

                        {plan.beforeYouGoNote && (
                          <div
                            data-testid={`timeboxed-plan-before-you-go-${idx}`}
                            className="grid grid-cols-[minmax(108px,36%)_1fr] gap-x-3 items-baseline"
                          >
                            <dt className="font-semibold text-[#2D3025]">
                              {t.planner_today_before_you_go || 'Before you go'}
                            </dt>
                            <dd className="text-[#45433A]">{plan.beforeYouGoNote}</dd>
                          </div>
                        )}
                      </dl>

                      {/* Optional Made in [Country] Producer Stop (when route & time window support it) */}
                      {(selectedCountryId === 'serbia' || selectedCountryId === 'montenegro' || selectedCountryId === 'croatia' || selectedCountryId === 'hungary') && (() => {
                        const suggestedProducer = findSuggestedProducerStopForPlan(
                          plan,
                          activeCountryProducers,
                          hours
                        );
                        if (!suggestedProducer) return null;
                        const pLoc = getLocalizedProducerFields(suggestedProducer, lang);
                        const isAdded = savedProducerIds.has(suggestedProducer.id);
                        const stopMins = suggestedProducer.plannerStopDurationMins ?? 35;
                        return (
                          <div
                            data-testid={`timeboxed-producer-stop-${idx}`}
                            className="pt-2.5 border-t border-[#E5E0D4] flex items-center justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => onOpenProducer?.(suggestedProducer.id)}
                              className="min-w-0 text-left group cursor-pointer"
                            >
                              <p className="font-sans text-[12px] font-medium text-[#6A675D]">
                                {madeInSerbiaCopy.plannerOptionalStopPrefix} · +{stopMins} min
                              </p>
                              <p className="font-serif text-[16px] font-bold text-[#2D3025] group-hover:text-[#800020] transition-colors truncate">
                                {pLoc.productName}
                              </p>
                              <p className="font-sans text-[12.5px] text-[#5B584E] truncate">
                                {pLoc.originPlace} · {pLoc.originRegionLabel}
                              </p>
                            </button>
                            <button
                              type="button"
                              data-testid={`timeboxed-producer-stop-toggle-${idx}`}
                              onClick={() => {
                                const ideaId = `idea_${suggestedProducer.id}`;
                                if (isAdded) {
                                  removeSavedProducerPlanItem(ideaId);
                                } else {
                                  upsertSavedProducerPlanItem({
                                    id: ideaId,
                                    producerId: suggestedProducer.id,
                                    producerName: pLoc.productName,
                                    originDisplay: `${pLoc.originPlace} · ${pLoc.originRegionLabel}`,
                                    heroImage: suggestedProducer.heroImage,
                                    kind: 'idea',
                                    state: 'saved_idea',
                                    savedAt: new Date().toISOString(),
                                    linkedRecommendationId:
                                      suggestedProducer.primaryLinkedRecommendationId ||
                                      suggestedProducer.linkedRecommendationIds[0],
                                  });
                                }
                              }}
                              className={`shrink-0 min-h-[40px] px-3 rounded-[9px] border font-sans text-[13px] font-semibold transition-colors cursor-pointer ${
                                isAdded
                                  ? 'border-[#BFD8C4] bg-[#E3EFE5] text-[#1E4620]'
                                  : 'border-[#800020] text-[#800020] hover:bg-[#800020]/5'
                              }`}
                            >
                              {isAdded
                                ? madeInSerbiaCopy.plannerStopAdded
                                : madeInSerbiaCopy.plannerAddStop}
                            </button>
                          </div>
                        );
                      })()}

                      {/* Quiet Oxblood Partner Enquiry Link */}
                      <div>
                        <button
                          type="button"
                          data-testid={`timeboxed-tailor-btn-${idx}`}
                          onClick={() => onAskLocalToTailor(plan)}
                          className="min-h-[44px] -my-1 inline-flex items-center gap-1.5 font-sans text-[14.5px] font-semibold text-[#800020] hover:text-[#5E0017] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-md"
                        >
                          <span>{t.planner_today_ask_local || 'Ask a local to tailor this plan'}</span>
                          <span aria-hidden="true" className="text-[16px] leading-none">
                            →
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 7. Full-Width Oxblood Primary Button (Save to Planner -> View in Planner) */}
                  <div className="mt-2.5">
                    <button
                      type="button"
                      disabled={isSaving}
                      data-testid={`timeboxed-save-btn-${idx}`}
                      data-saved={allStopsSaved ? 'true' : 'false'}
                      onClick={() => handlePrimarySaveAction(plan, allStopsSaved)}
                      className="w-full min-h-[48px] px-4 rounded-[10px] bg-[#800020] hover:bg-[#6A001A] active:scale-[0.99] disabled:opacity-70 text-[#FAF9F5] font-sans text-[15px] font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#800020]"
                    >
                      {allStopsSaved
                        ? t.planner_today_view_in_planner || 'View in Planner'
                        : t.planner_today_save_to_planner || 'Save to Planner'}
                    </button>

                    {hasSaveError && (
                      <p
                        role="alert"
                        data-testid={`timeboxed-save-error-${idx}`}
                        className="mt-1.5 font-sans text-[13px] text-[#800020]"
                      >
                        {t.planner_today_save_retry || 'Could not save right now. Tap to try again.'}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Quiet Position Indicator with Accessible Prev/Next Controls (Hidden for Single Result) */}
          {curatedPlans.length > 1 && (
            <nav
              aria-label="Outing carousel navigation"
              data-testid="timeboxed-carousel-controls"
              className="mt-3 flex items-center justify-center gap-2"
            >
              <button
                type="button"
                data-testid="timeboxed-carousel-prev"
                aria-label={t.planner_today_prev || 'Previous plan'}
                disabled={activeIndex <= 0}
                onClick={() => scrollToSlide(Math.max(0, activeIndex - 1))}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#2D3025] hover:bg-[#EFECE3] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                <ChevronLeft size={17} strokeWidth={1.8} />
              </button>

              <span
                data-testid="timeboxed-carousel-counter"
                aria-live="polite"
                className="font-sans text-[14.5px] font-medium text-[#2D3025] tabular-nums select-none px-1"
              >
                {interpolate(t.planner_today_counter || '{current} of {total}', {
                  current: activeIndex + 1,
                  total: curatedPlans.length,
                })}
              </span>

              <button
                type="button"
                data-testid="timeboxed-carousel-next"
                aria-label={t.planner_today_next || 'Next plan'}
                disabled={activeIndex >= curatedPlans.length - 1}
                onClick={() => scrollToSlide(Math.min(curatedPlans.length - 1, activeIndex + 1))}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#2D3025] hover:bg-[#EFECE3] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]"
              >
                <ChevronRight size={17} strokeWidth={1.8} />
              </button>
            </nav>
          )}
        </div>
      )}

      {sheetPortal}
    </section>
  );
};
