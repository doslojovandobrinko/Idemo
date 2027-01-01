/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Illustrated Visitor Handbook Full-Screen Reader (Approved Concept B)
 *
 * Faithfully implements the Global Creator-approved Concept B reference:
 * - Warm ivory (#FAF9F5) editorial reader with restrained top bar
 *   (`<` Back · centered IDEMO wordmark · `☰` Contents menu)
 * - Rule-flanked uppercase discreet VISITOR HANDBOOK identification
 * - Horizontally scrollable 8-chapter selector strip with dark-sage (#596B50)
 *   active underline indicator + inline sub-topic selector for multi-topic chapters
 * - Shallow panoramic monochromatic graphite watercolour illustrations blended into
 *   #FAF9F5 with zero overlaid markers or decorative animation (~15–20% height target)
 * - Resilient offline/missing image handling (detects both network errors and
 *   Service Worker's 100×100 Media Offline SVG placeholder, collapsing cleanly)
 * - Preserves interactive Mood Orbit demo (Chapter 02), country-isolated Personal
 *   Requests examples & unavailable-destination messaging (Chapter 06), and
 *   privacy / non-payment reminders across all 7 languages & 8+ countries
 * - Sticky bottom context-sensitive Return CTA (e.g. "Return to Planner")
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, X } from 'lucide-react';
import type { CountryId } from '../../config/countries';
import IdemoLogo from '../IdemoLogo';
import './travellersCompanion.css';
import {
  COMPANION_INSTRUCTIONAL_PAGES,
  getCachedCompanionDictionary,
  getCompanionInvitationCopy,
  getCountryPersonalRequestExample,
  loadCompanionDictionary,
  normalizeCompanionUiLang,
  type CompanionActionId,
  type CompanionDictionary,
} from './companionContent';
import {
  CHAPTER_TOPICS_MAP,
  COMPANION_HELP_CONTEXT_MAP,
  getPrimaryTopicForChapter,
  type CompanionHelpContextId,
  type CompanionInstructionalPageId,
  type CompanionReturnDestination,
} from './companionContextMap';
import {
  ALL_HANDBOOK_ILLUSTRATION_URLS,
  getHandbookIllustration,
} from './handbookIllustrations';
import { MoodOrbitCompanionDemo } from './MoodOrbitCompanionDemo';

export interface TravellersCompanionReaderProps {
  language?: string | null;
  countryId?: CountryId | string;
  personalRequestsEnabled: boolean;
  hasStoredPersonalRequests: boolean;
  /** Optional chapter to display immediately on open (defaults to page_01). */
  initialChapterId?: CompanionInstructionalPageId | null;
  /** Optional exact topic to highlight inside its parent chapter (e.g. private_openings, low_signal). */
  initialTopicId?: CompanionHelpContextId | null;
  /** Originating screen for the sticky bottom Return CTA label. */
  returnDestination?: CompanionReturnDestination;
  /** Legacy prop kept for backward-compatible callers; maps to initialChapterId. */
  autoTurnToPageId?: CompanionInstructionalPageId | null;
  openingNonce?: number;
  onClose: () => void;
  onAction: (actionId: CompanionActionId) => void;
}

export const TravellersCompanionReader: React.FC<TravellersCompanionReaderProps> = ({
  language,
  countryId,
  personalRequestsEnabled,
  hasStoredPersonalRequests,
  initialChapterId = null,
  initialTopicId = null,
  returnDestination = 'previous',
  autoTurnToPageId = null,
  openingNonce = 0,
  onClose,
  onAction,
}) => {
  const normLang = normalizeCompanionUiLang(language);
  const inviteCopy = getCompanionInvitationCopy(normLang);

  const resolvedInitialChapter: CompanionInstructionalPageId =
    (initialTopicId ? COMPANION_HELP_CONTEXT_MAP[initialTopicId]?.pageId : null) ||
    initialChapterId ||
    autoTurnToPageId ||
    'page_01';

  const resolvedInitialTopic: CompanionHelpContextId =
    initialTopicId || getPrimaryTopicForChapter(resolvedInitialChapter);

  const [dict, setDict] = useState<CompanionDictionary | null>(() =>
    getCachedCompanionDictionary(normLang)
  );
  const [loadFailed, setLoadFailed] = useState<boolean>(false);
  const [activeChapterId, setActiveChapterId] =
    useState<CompanionInstructionalPageId>(resolvedInitialChapter);
  const [activeTopicId, setActiveTopicId] =
    useState<CompanionHelpContextId>(resolvedInitialTopic);
  const [contentsOpen, setContentsOpen] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const readerRef = useRef<HTMLDivElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const chapterTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sync active chapter & exact originating topic whenever reader opens with a new target
  useEffect(() => {
    const nextChapter: CompanionInstructionalPageId =
      (initialTopicId ? COMPANION_HELP_CONTEXT_MAP[initialTopicId]?.pageId : null) ||
      initialChapterId ||
      autoTurnToPageId ||
      'page_01';
    const nextTopic: CompanionHelpContextId =
      initialTopicId || getPrimaryTopicForChapter(nextChapter);
    setActiveChapterId(nextChapter);
    setActiveTopicId(nextTopic);
    setContentsOpen(false);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [initialChapterId, initialTopicId, autoTurnToPageId, openingNonce]);

  // Load locale dictionary (synchronous hit when already cached/preloaded)
  useEffect(() => {
    const cached = getCachedCompanionDictionary(normLang);
    if (cached) {
      setDict(cached);
      setLoadFailed(false);
      return;
    }
    let cancelled = false;
    setLoadFailed(false);
    void loadCompanionDictionary(normLang)
      .then((loaded) => {
        if (!cancelled) setDict(loaded);
      })
      .catch(async () => {
        try {
          const fallbackEn = await loadCompanionDictionary('en');
          if (!cancelled) {
            setDict(fallbackEn);
            return;
          }
        } catch {
          // Handled cleanly below
        }
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [normLang]);

  // Politely warm all 8 universal watercolour illustrations into idemo-images-v9
  // after opening the Handbook online so subsequent offline reads show full artwork.
  useEffect(() => {
    if (!dict || typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const urlList = [...ALL_HANDBOOK_ILLUSTRATION_URLS];
    const warmAssets = () => {
      if ('caches' in window) {
        caches.open('idemo-images-v9')
          .then((cache) =>
            Promise.allSettled(
              urlList.map(async (u) => {
                const existing = await cache.match(u);
                if (existing) return;
                const res = await fetch(u, { cache: 'default' });
                if (res && res.ok && (res.headers.get('content-type') || '').startsWith('image/')) {
                  await cache.put(u, res.clone());
                }
              })
            )
          )
          .catch(() => {});
      }
    };

    const timer = window.setTimeout(warmAssets, 220);
    return () => window.clearTimeout(timer);
  }, [dict]);

  // Center active chapter tab smoothly in horizontal strip
  useEffect(() => {
    const tabEl = chapterTabRefs.current[activeChapterId];
    if (tabEl && typeof tabEl.scrollIntoView === 'function') {
      try {
        tabEl.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      } catch {
        tabEl.scrollIntoView();
      }
    }
  }, [activeChapterId, dict, prefersReducedMotion]);

  // Initial focus inside Full Handbook dialog without drawing pointer focus ring on Back icon
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      try {
        readerRef.current?.focus({ preventScroll: true });
      } catch {
        readerRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Keyboard navigation: Escape closes Contents drawer or Handbook; ArrowLeft/Right changes chapter
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (contentsOpen) {
          setContentsOpen(false);
        } else {
          onClose();
        }
        return;
      }

      if (contentsOpen) return;
      const idx = COMPANION_INSTRUCTIONAL_PAGES.indexOf(activeChapterId);
      if (e.key === 'ArrowRight' && idx >= 0 && idx < COMPANION_INSTRUCTIONAL_PAGES.length - 1) {
        const nextChapter = COMPANION_INSTRUCTIONAL_PAGES[idx + 1];
        setActiveChapterId(nextChapter);
        setActiveTopicId(getPrimaryTopicForChapter(nextChapter));
        if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        const prevChapter = COMPANION_INSTRUCTIONAL_PAGES[idx - 1];
        setActiveChapterId(prevChapter);
        setActiveTopicId(getPrimaryTopicForChapter(prevChapter));
        if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activeChapterId, contentsOpen, onClose]);

  const handleSelectChapter = useCallback((chapterId: CompanionInstructionalPageId) => {
    setActiveChapterId(chapterId);
    setActiveTopicId(getPrimaryTopicForChapter(chapterId));
    setContentsOpen(false);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, []);

  const handleSelectTopic = useCallback((topicId: CompanionHelpContextId) => {
    const chapterId = COMPANION_HELP_CONTEXT_MAP[topicId]?.pageId || 'page_01';
    setActiveChapterId(chapterId);
    setActiveTopicId(topicId);
    setContentsOpen(false);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, []);

  const markImageFailed = useCallback((src: string) => {
    setFailedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  }, []);

  // Offline / dictionary load error state
  if (!dict && loadFailed) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={inviteCopy.title}
        data-testid="travellers-companion-dict-offline"
        className="fixed inset-0 z-[260] h-[100dvh] w-full bg-[#FAF9F5] text-[#191919] flex items-center justify-center p-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="w-full max-w-[360px] rounded-2xl bg-white border border-[#E4E0D6] shadow-[0_12px_32px_rgba(25,25,25,0.08)] p-6 text-center space-y-4">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#4E4C46]">
            {inviteCopy.title}
          </p>
          <p className="font-sans text-[14.5px] leading-relaxed text-[#5A584F]">
            {inviteCopy.invitation}
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              data-testid="companion-dict-retry-btn"
              onClick={() => {
                setLoadFailed(false);
                void loadCompanionDictionary(normLang)
                  .then((loaded) => setDict(loaded))
                  .catch(() => setLoadFailed(true));
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[#596B50] text-[#FAF9F5] font-sans text-[14px] font-semibold cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              data-testid="companion-dict-close-btn"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-xl border border-[#2D3025]/20 text-[#2D3025] font-sans text-[14px] font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Calm ivory shell during rare cold chunk hydration (never flashes red book cover)
  if (!dict) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={inviteCopy.title}
        data-testid="travellers-companion-reader"
        className="fixed inset-0 z-[260] h-[100dvh] w-full bg-[#FAF9F5] text-[#2D3025] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      >
        <header className="shrink-0 w-full max-w-[520px] mx-auto px-3 sm:px-5 pt-2 pb-1 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#1D1F19] cursor-pointer"
          >
            <ChevronLeft size={24} strokeWidth={1.9} />
          </button>
          <IdemoLogo showBg={false} tight className="h-[22px] w-auto" />
          <span className="w-[44px]" aria-hidden="true" />
        </header>
      </div>
    );
  }

  const chapterTopics = CHAPTER_TOPICS_MAP[activeChapterId] || [activeTopicId];
  const resolvedTopicId: CompanionHelpContextId = chapterTopics.includes(activeTopicId)
    ? activeTopicId
    : chapterTopics[0];
  const topic = dict.topics[resolvedTopicId];
  const illustration = getHandbookIllustration(activeChapterId);
  const isIllustrationFailed = Boolean(failedImages[illustration.src]);

  const isMoodOrbitChapter = activeChapterId === 'page_02';
  const isPersonalRequestsChapter = activeChapterId === 'page_06';
  const isPersonalRequestsUnavailable = isPersonalRequestsChapter && !personalRequestsEnabled;
  const countryExample = isPersonalRequestsChapter
    ? getCountryPersonalRequestExample(countryId, dict.lang)
    : null;

  const displaySteps = isPersonalRequestsUnavailable
    ? dict.personalRequests.unavailableSteps.map((s) => ({
        num: s.num,
        heading: s.text,
        detail: '',
      }))
    : topic.instructions.map((s) => ({
        num: s.num,
        heading: s.heading,
        detail: s.detail,
      }));

  const displayNote = isPersonalRequestsUnavailable
    ? dict.personalRequests.unavailableNote
    : topic.note;

  const returnLabel =
    dict.handbookUi.returnLabels[returnDestination] || dict.handbookUi.returnLabels.previous;

  const activeChapterIndex = COMPANION_INSTRUCTIONAL_PAGES.indexOf(activeChapterId);

  return (
    <div
      ref={readerRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={dict.controls.dialogAria}
      data-testid="travellers-companion-reader"
      data-active-chapter={activeChapterId}
      data-active-topic={resolvedTopicId}
      data-return-destination={returnDestination}
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="fixed inset-0 z-[260] h-[100dvh] w-full bg-[#FAF9F5] text-[#1D1F19] flex flex-col pt-[env(safe-area-inset-top)] overflow-hidden focus:outline-none"
    >
      {/* Top Bar: < Back · Centered IDEMO Wordmark · ☰ Contents Menu */}
      <header className="shrink-0 w-full max-w-[520px] mx-auto px-3 sm:px-5 pt-2 pb-1 flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="companion-close-btn"
          aria-label={dict.handbookUi.backAria}
          onClick={onClose}
          className="min-w-[44px] min-h-[44px] -ml-1.5 rounded-full inline-flex items-center justify-center text-[#191919] hover:text-[#596B50] hover:bg-[#191919]/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50]"
        >
          <ChevronLeft size={25} strokeWidth={1.9} aria-hidden="true" />
        </button>

        <div className="flex items-center justify-center pointer-events-none select-none">
          <IdemoLogo showBg={false} tight className="h-[22px] min-[390px]:h-[24px] w-auto" />
        </div>

        <button
          type="button"
          data-testid="companion-top-contents-btn"
          aria-expanded={contentsOpen}
          aria-label={dict.handbookUi.contentsAria}
          onClick={() => setContentsOpen((prev) => !prev)}
          className={`min-w-[44px] min-h-[44px] -mr-1.5 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] ${
            contentsOpen
              ? 'text-[#596B50] bg-[#596B50]/10'
              : 'text-[#191919] hover:text-[#596B50] hover:bg-[#191919]/5'
          }`}
        >
          {contentsOpen ? (
            <X size={22} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Menu size={23} strokeWidth={1.9} aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Rule-Flanked Discreet Uppercase Handbook Identification: ——— VISITOR HANDBOOK ——— */}
      <div className="shrink-0 w-full max-w-[520px] mx-auto px-5 pt-1 pb-2 flex items-center gap-3.5">
        <span className="flex-1 h-[1px] bg-[#D8D3C8]" aria-hidden="true" />
        <p className="font-sans text-[11px] min-[390px]:text-[12px] font-bold uppercase tracking-[0.18em] text-[#191919]/85 leading-none whitespace-nowrap">
          {dict.handbookUi.kicker}
        </p>
        <span className="flex-1 h-[1px] bg-[#D8D3C8]" aria-hidden="true" />
      </div>

      {/* Horizontally Scrollable 8-Chapter Tab Bar */}
      <nav
        aria-label={dict.labels.contentsTitle}
        data-testid="handbook-chapter-tabs"
        className="shrink-0 w-full max-w-[520px] mx-auto border-b border-[#E4E0D6]"
      >
        <div className="tc-handbook-tabs-scroll flex items-center gap-1 overflow-x-auto px-3 sm:px-5">
          {COMPANION_INSTRUCTIONAL_PAGES.map((chapterId) => {
            const isActive = chapterId === activeChapterId;
            return (
              <button
                key={chapterId}
                ref={(el) => {
                  chapterTabRefs.current[chapterId] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`handbook-chapter-tab-${chapterId}`}
                onClick={() => handleSelectChapter(chapterId)}
                className={`relative shrink-0 min-h-[44px] px-3 py-2 font-sans text-[14.5px] min-[390px]:text-[15px] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] rounded-t-md ${
                  isActive
                    ? 'font-bold text-[#44573C]'
                    : 'font-medium text-[#191919]/70 hover:text-[#191919]'
                }`}
              >
                <span>{dict.handbookUi.chapterTabs[chapterId]}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2 right-2 bottom-0 h-[3px] rounded-full bg-[#596B50]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Relative Content Stage (allows Contents Drawer to overlay cleanly without losing header) */}
      <div className="relative flex-1 min-h-0 w-full max-w-[520px] mx-auto flex flex-col overflow-hidden">
        {/* Scrollable Editorial Chapter Body */}
        <div
          ref={scrollBodyRef}
          data-testid={`handbook-chapter-body-${activeChapterId}`}
          className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 pt-3.5 pb-6"
        >
          {/* Centered Ink-Black Editorial Serif Chapter / Topic Title */}
          <h1
            data-testid="handbook-active-title"
            className="font-serif font-bold text-[#191919] text-[30px] min-[390px]:text-[34px] leading-[1.06] tracking-[-0.018em] text-center"
          >
            {topic.title}
          </h1>

          {/* Sub-Topic Selector for Multi-Topic Chapters (Chapters 03, 05, 08) */}
          {chapterTopics.length > 1 && (
            <div
              data-testid="handbook-subtopic-strip"
              className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5"
            >
              {chapterTopics.map((tid) => {
                const tItem = dict.topics[tid];
                const isSelected = tid === resolvedTopicId;
                return (
                  <button
                    key={tid}
                    type="button"
                    data-testid={`handbook-subtopic-${tid}`}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectTopic(tid)}
                    className={`min-h-[34px] px-3 py-1 rounded-full font-sans text-[12.5px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] ${
                      isSelected
                        ? 'bg-[#596B50] text-[#FAF9F5] shadow-[0_1px_3px_rgba(45,56,40,0.2)]'
                        : 'bg-[#191919]/6 text-[#191919]/80 hover:bg-[#596B50]/14 hover:text-[#3A4A33]'
                    }`}
                  >
                    {tItem.subTabLabel}
                  </button>
                );
              })}
            </div>
          )}

          {/* Shallow Panoramic Monochromatic Graphite Illustration (~15–20% height target, ZERO markers) */}
          {/* Collapses completely with zero blank space if image is unavailable offline */}
          {!isIllustrationFailed && (
            <figure
              data-testid={`handbook-illustration-${activeChapterId}`}
              className="relative mt-2.5 mb-2 mx-auto w-full max-w-[390px] aspect-[780/360] select-none overflow-hidden bg-[#FAF9F5]"
            >
              <img
                src={illustration.src}
                alt={illustration.alt}
                width={illustration.width}
                height={illustration.height}
                decoding="async"
                onError={() => markImageFailed(illustration.src)}
                onLoad={(e) => {
                  // Guard against Service Worker's 100x100 "Media Offline" SVG placeholder
                  if (e.currentTarget.naturalWidth < 120) {
                    markImageFailed(illustration.src);
                  }
                }}
                className="w-full h-full object-contain block pointer-events-none"
              />
            </figure>
          )}

          {/* Numbered Editorial Instructions (Ink-Black Serif Headings + Near-Black Sans Detail) */}
          <ol
            data-testid="handbook-instruction-list"
            className="mt-1.5 divide-y divide-[#E4E0D6]"
          >
            {displaySteps.map((step) => (
              <li
                key={`${resolvedTopicId}-step-${step.num}`}
                className="py-3 flex items-start gap-3.5"
              >
                <span
                  aria-hidden="true"
                  className="shrink-0 mt-0.5 w-[29px] h-[29px] min-[390px]:w-[31px] min-[390px]:h-[31px] rounded-full bg-[#596B50] text-[#FAF9F5] inline-flex items-center justify-center font-sans text-[14.5px] font-bold leading-none tabular-nums"
                >
                  {step.num}
                </span>
                <div className="flex-1 min-w-0">
                  <h2 className="font-serif font-bold text-[#191919] text-[18.5px] min-[390px]:text-[20px] leading-[1.18] tracking-[-0.01em]">
                    {step.heading}
                  </h2>
                  {step.detail && (
                    <p className="mt-0.5 font-sans text-[14px] min-[390px]:text-[15px] text-[#2D3025] leading-[1.38]">
                      {step.detail}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {/* Preserved Practical / Privacy / Non-Payment Disclaimer */}
          {displayNote && (
            <p
              data-testid="handbook-practical-note"
              className="mt-2.5 px-3.5 py-2.5 rounded-xl bg-[#596B50]/7 border border-[#596B50]/18 font-sans text-[13px] leading-[1.42] text-[#354030]"
            >
              {displayNote}
            </p>
          )}

          {/* Preserved Chapter 02 Interactive Mood Orbit Demo */}
          {isMoodOrbitChapter && (
            <div data-testid="handbook-mood-orbit-demo" className="mt-4">
              <MoodOrbitCompanionDemo
                language={dict.lang}
                reducedMotion={prefersReducedMotion}
                appliedFeedback={dict.moodDemo.appliedFeedback}
              />
            </div>
          )}

          {/* Preserved Chapter 06 Country-Isolated Sample Request Quote & Stored Requests Access */}
          {isPersonalRequestsChapter && countryExample && (
            <div
              data-testid="handbook-country-request-example"
              className="mt-3.5 rounded-xl bg-white/80 border border-[#2D3025]/12 px-4 py-3 space-y-1.5"
            >
              <p className="font-sans text-[11px] font-bold uppercase tracking-[0.13em] text-[#596B50]">
                {countryExample.locationCaption}
              </p>
              <p className="font-serif italic text-[15px] leading-[1.38] text-[#2D3025]">
                {countryExample.quote}
              </p>
              {hasStoredPersonalRequests && (
                <button
                  type="button"
                  data-testid="handbook-view-stored-requests-btn"
                  onClick={() => onAction('view_my_requests')}
                  className="mt-1 inline-flex items-center gap-1.5 min-h-[38px] font-sans text-[13px] font-semibold text-[#596B50] hover:text-[#3A4A33] underline underline-offset-4 cursor-pointer"
                >
                  <span>{dict.personalRequests.savedRequestsActionLabel}</span>
                  <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Subtle Chapter Step Navigation Footer inside scroll area */}
          <div className="mt-4 pt-3 border-t border-[#2D3025]/10 flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="companion-prev-btn"
              disabled={activeChapterIndex <= 0}
              onClick={() => {
                if (activeChapterIndex > 0) {
                  handleSelectChapter(COMPANION_INSTRUCTIONAL_PAGES[activeChapterIndex - 1]);
                }
              }}
              className={`min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1 font-sans text-[14px] font-medium rounded-lg transition-colors ${
                activeChapterIndex > 0
                  ? 'text-[#191919]/80 hover:text-[#596B50] cursor-pointer'
                  : 'text-[#191919]/25 cursor-not-allowed'
              }`}
            >
              <ChevronLeft size={17} strokeWidth={2} aria-hidden="true" />
              <span>{dict.controls.previousPage}</span>
            </button>

            <span className="font-sans text-[12px] font-medium text-[#4E4C46] tabular-nums">
              {dict.controls.pageOf(activeChapterIndex + 1, COMPANION_INSTRUCTIONAL_PAGES.length)}
            </span>

            <button
              type="button"
              data-testid="companion-next-btn"
              disabled={activeChapterIndex >= COMPANION_INSTRUCTIONAL_PAGES.length - 1}
              onClick={() => {
                if (activeChapterIndex < COMPANION_INSTRUCTIONAL_PAGES.length - 1) {
                  handleSelectChapter(COMPANION_INSTRUCTIONAL_PAGES[activeChapterIndex + 1]);
                }
              }}
              className={`min-h-[44px] px-2 -mr-2 inline-flex items-center gap-1 font-sans text-[14px] font-medium rounded-lg transition-colors ${
                activeChapterIndex < COMPANION_INSTRUCTIONAL_PAGES.length - 1
                  ? 'text-[#191919]/80 hover:text-[#596B50] cursor-pointer'
                  : 'text-[#191919]/25 cursor-not-allowed'
              }`}
            >
              <span>{dict.controls.nextPage}</span>
              <ChevronRight size={17} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Full Contents Drawer (All 8 Chapters + Direct Access to All 15 Topics) */}
        {contentsOpen && (
          <div
            data-testid="companion-contents-drawer"
            className="absolute inset-0 z-30 bg-[#FAF9F5] flex flex-col overflow-hidden"
          >
            <div className="shrink-0 px-5 py-3 border-b border-[#E4E0D6] flex items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-[21px] font-bold text-[#191919] leading-tight">
                  {dict.labels.contentsTitle}
                </h2>
                <p className="font-sans text-[12.5px] font-medium text-[#5A584F]">
                  {dict.labels.contentsSubtitle}
                </p>
              </div>
              <button
                type="button"
                data-testid="companion-contents-close-btn"
                onClick={() => setContentsOpen(false)}
                aria-label={dict.handbookUi.closeAria}
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-[#191919]/6 text-[#191919] inline-flex items-center justify-center cursor-pointer"
              >
                <X size={20} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <nav
              aria-label={dict.labels.contentsTitle}
              className="flex-1 min-h-0 overflow-y-auto px-5 py-2 divide-y divide-[#E4E0D6]"
            >
              {COMPANION_INSTRUCTIONAL_PAGES.map((chapterId) => {
                const pageMeta = dict.pages[chapterId];
                const subTopics = CHAPTER_TOPICS_MAP[chapterId];
                const isActiveChapter = chapterId === activeChapterId;

                return (
                  <div key={chapterId} className="py-2">
                    <button
                      type="button"
                      data-testid={`companion-contents-item-${pageMeta.number}`}
                      onClick={() => handleSelectChapter(chapterId)}
                      className={`w-full min-h-[46px] text-left flex items-center gap-3 cursor-pointer transition-colors ${
                        isActiveChapter
                          ? 'text-[#596B50]'
                          : 'text-[#191919] hover:text-[#596B50]'
                      }`}
                    >
                      <span className="font-sans text-[12.5px] font-bold tabular-nums text-[#596B50] w-6 shrink-0">
                        {pageMeta.number}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-serif text-[17.5px] font-bold leading-snug">
                          {dict.handbookUi.chapterTabs[chapterId]}
                        </span>
                      </span>
                      <ChevronRight
                        size={17}
                        strokeWidth={1.9}
                        className="text-[#596B50] shrink-0"
                        aria-hidden="true"
                      />
                    </button>

                    {subTopics.length > 1 && (
                      <div className="pl-9 pt-1 pb-0.5 flex flex-wrap gap-1.5">
                        {subTopics.map((tid) => {
                          const tItem = dict.topics[tid];
                          const isSelectedTopic = tid === resolvedTopicId;
                          return (
                            <button
                              key={tid}
                              type="button"
                              data-testid={`companion-contents-topic-${tid}`}
                              onClick={() => handleSelectTopic(tid)}
                              className={`min-h-[32px] px-2.5 py-1 rounded-full font-sans text-[12px] font-semibold cursor-pointer transition-colors ${
                                isSelectedTopic
                                  ? 'bg-[#596B50] text-[#FAF9F5]'
                                  : 'bg-[#2D3025]/6 text-[#2D3025]/80 hover:bg-[#596B50]/15'
                              }`}
                            >
                              {tItem.subTabLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Sticky Context-Sensitive Return Button */}
      <footer className="shrink-0 w-full max-w-[520px] mx-auto px-5 sm:px-6 pt-2.5 pb-[calc(14px+env(safe-area-inset-bottom))] bg-[#FAF9F5] border-t border-[#2D3025]/10">
        <button
          type="button"
          data-testid="handbook-return-btn"
          onClick={onClose}
          className="w-full min-h-[50px] px-5 rounded-[13px] bg-[#596B50] hover:bg-[#4B5B43] active:bg-[#404F39] text-[#FAF9F5] font-sans text-[16px] min-[390px]:text-[16.5px] font-semibold tracking-[0.01em] shadow-[0_2px_8px_rgba(45,56,40,0.2)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
        >
          {returnLabel}
        </button>
      </footer>
    </div>
  );
};

export default TravellersCompanionReader;
