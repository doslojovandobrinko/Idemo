/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Studio Handbook — Universal Monochrome Role-Aware Guide Drawer
 *
 * Built on the approved Universal Handbook Design Standard (#FAF9F5 warm ivory,
 * #191919 ink-black editorial serif headings, #596B50 dark sage controls,
 * authentic <IdemoLogo />, 3 shared monochrome graphite panoramic WebPs ~75 KB).
 *
 * Preserves:
 *   - Live search across authorised chapters ONLY
 *   - Interactive step-by-step walkthrough
 *   - Structured critical-action safeguards (prerequisites, authority, warnings,
 *     confirmations, recovery) for high-consequence admin workflows
 *   - Compact Quick Help card mode via shared `HandbookQuickHelpSheet`
 *   - Desktop persistent side panel + tablet/mobile full overlay drawer
 *   - Zero competing permission system (consumes authoritative StudioLayout props)
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Menu,
  Play,
  Search,
  Shield,
  X,
} from 'lucide-react';
import IdemoLogo from '../IdemoLogo';
import {
  STUDIO_HANDBOOK_ILLUSTRATIONS,
  resolveAdminGuideChapter,
  resolveVisibleAdminGuideChapters,
  type AdminGuideChapter,
  type AdminGuideIllustrationKey,
  type StudioGuideAuthorityContext,
} from './studioAdminGuideContent';
import type { StudioRole } from './types';
import { HandbookQuickHelpSheet } from '../handbookEngine/HandbookQuickHelpSheet';

export interface StudioAdminGuideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contextKey: string;
  role?: StudioRole;
  isCreator?: boolean;
  isSuperAdmin?: boolean;
  isCountrySuperAdmin?: boolean;
  canPublishLiveUpdates?: boolean;
  activeCountryCode?: string;
}

const CATEGORIES = [
  'Workspace & Onboarding',
  'Curation & Media',
  'Partners',
  'Governance & Publishing',
] as const;

function StudioMonochromeIllustration({ kind }: { kind: AdminGuideIllustrationKey }) {
  const [failed, setFailed] = useState(false);
  const artwork = STUDIO_HANDBOOK_ILLUSTRATIONS[kind] || STUDIO_HANDBOOK_ILLUSTRATIONS['editorial-desk'];

  useEffect(() => {
    setFailed(false);
  }, [artwork.src]);

  if (failed) return null;

  return (
    <figure className="w-full aspect-[780/360] max-h-[146px] flex items-center justify-center overflow-hidden bg-[#FAF9F5]">
      <img
        src={artwork.src}
        alt={artwork.alt}
        data-testid={`admin-guide-illustration-${kind}`}
        loading="eager"
        decoding="async"
        onLoad={(e) => {
          const img = e.currentTarget;
          if (!img.complete || img.naturalWidth < 120) setFailed(true);
        }}
        onError={() => setFailed(true)}
        className="w-full h-full object-contain select-none"
      />
    </figure>
  );
}

export function StudioAdminGuideDrawer({
  isOpen,
  onClose,
  contextKey,
  role = 'Curator',
  isCreator = false,
  isSuperAdmin = false,
  isCountrySuperAdmin = false,
  canPublishLiveUpdates = false,
  activeCountryCode,
}: StudioAdminGuideDrawerProps) {
  const authorityCtx: StudioGuideAuthorityContext = useMemo(
    () => ({
      role,
      // Strict fail-closed: only explicit boolean true grants Creator-exclusive guidance
      isCreator: isCreator === true,
      isSuperAdmin: isSuperAdmin === true,
      isCountrySuperAdmin: isCountrySuperAdmin === true,
      canPublishLiveUpdates: canPublishLiveUpdates === true,
    }),
    [role, isCreator, isSuperAdmin, isCountrySuperAdmin, canPublishLiveUpdates]
  );

  const visibleChapters = useMemo(
    () => resolveVisibleAdminGuideChapters(authorityCtx),
    [authorityCtx]
  );

  const contextualResolution = useMemo(
    () => resolveAdminGuideChapter(contextKey, authorityCtx),
    [contextKey, authorityCtx]
  );

  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllChapters, setShowAllChapters] = useState(false);
  const [isWalkthroughOpen, setIsWalkthroughOpen] = useState(false);
  const [walkthroughStepIdx, setWalkthroughStepIdx] = useState(0);
  const [isQuickSheetOpen, setIsQuickSheetOpen] = useState(false);

  // Sync automatically when operator navigates to a new tab / wizard step
  useEffect(() => {
    setSelectedChapterId(null);
    setShowAllChapters(false);
    setIsWalkthroughOpen(false);
    setWalkthroughStepIdx(0);
    setIsQuickSheetOpen(false);
  }, [contextKey]);

  // Escape key closes mobile overlay drawer cleanly
  useEffect(() => {
    if (!isOpen || isQuickSheetOpen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showAllChapters) {
          setShowAllChapters(false);
        } else if (searchQuery) {
          setSearchQuery('');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isQuickSheetOpen, showAllChapters, searchQuery, onClose]);

  const activeChapter: AdminGuideChapter = useMemo(() => {
    if (selectedChapterId) {
      const found = visibleChapters.find((c) => c.id === selectedChapterId);
      if (found) return found;
    }
    return contextualResolution.chapter;
  }, [selectedChapterId, visibleChapters, contextualResolution]);

  const activeIndex = Math.max(
    0,
    visibleChapters.findIndex((c) => c.id === activeChapter.id)
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleChapters.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.shortSubtitle.toLowerCase().includes(q) ||
        c.keywords.some((k) => k.toLowerCase().includes(q)) ||
        c.walkthrough.some(
          (w) => w.title.toLowerCase().includes(q) || w.detail.toLowerCase().includes(q)
        )
    );
  }, [searchQuery, visibleChapters]);

  const authorityLabel = authorityCtx.isCreator
    ? 'Global Creator'
    : authorityCtx.isCountrySuperAdmin
      ? 'Country Super Admin'
      : role;

  if (!isOpen) return null;

  const panelBody = (
    <div
      data-testid="studio-admin-guide-panel"
      className="h-full flex flex-col bg-[#FAF9F5] text-[#191919] border-l border-[#E4E0D6] font-sans"
    >
      {/* Top Bar: Back/Close · Authentic IDEMO logo · Contents */}
      <header className="px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Studio Handbook"
          data-testid="admin-guide-close-btn"
          className="min-w-[40px] min-h-[40px] -ml-1 rounded-full text-[#191919] hover:text-[#596B50] hover:bg-black/[0.04] flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronLeft size={21} strokeWidth={1.9} />
        </button>

        <div className="flex items-center justify-center shrink-0" aria-hidden="true">
          <IdemoLogo className="h-[17px] w-auto" />
        </div>

        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setShowAllChapters((prev) => !prev);
          }}
          aria-label={showAllChapters ? 'Close chapter list' : 'All Handbook chapters'}
          data-testid="admin-guide-all-chapters-btn"
          className="min-w-[40px] min-h-[40px] -mr-1 rounded-full text-[#191919] hover:text-[#596B50] hover:bg-black/[0.04] flex items-center justify-center transition-colors cursor-pointer"
        >
          {showAllChapters ? <X size={19} /> : <Menu size={19} />}
        </button>
      </header>

      {/* Rule-flanked kicker */}
      <div className="px-5 pb-2 flex items-center gap-2.5 shrink-0">
        <span className="h-px flex-1 bg-[#D8D3C8]" aria-hidden="true" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#4E4C46] whitespace-nowrap">
          STUDIO HANDBOOK
        </span>
        <span className="h-px flex-1 bg-[#D8D3C8]" aria-hidden="true" />
      </div>

      {/* Live Search + Subtle Role Indicator */}
      <div className="px-5 pb-3.5 border-b border-[#E4E0D6] shrink-0 space-y-2">
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F6D66]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value.trim()) {
                setShowAllChapters(false);
                setIsWalkthroughOpen(false);
              }
            }}
            data-testid="admin-guide-search-input"
            placeholder="Search authorised chapters"
            className="w-full h-10 pl-9 pr-8 rounded-xl bg-white border border-[#D8D3C8] focus:border-[#596B50] text-[13.5px] text-[#191919] placeholder:text-[#7B7870] outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear guide search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#6F6D66] hover:text-[#191919] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-[11.5px] text-[#4E4C46]">
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
            <Shield size={12} className="text-[#596B50] shrink-0" />
            <span className="truncate">{authorityLabel}</span>
            {activeCountryCode && (
              <>
                <span aria-hidden="true">·</span>
                <span>{activeCountryCode}</span>
              </>
            )}
          </span>
          <span className="font-mono text-[11px] tabular-nums shrink-0">
            {visibleChapters.length} chapters
          </span>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
        {searchQuery.trim() ? (
          <div className="space-y-2.5" data-testid="admin-guide-search-results">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4E4C46]">
              Matches ({searchResults.length})
            </p>
            {searchResults.length === 0 ? (
              <p className="p-3.5 rounded-xl bg-white border border-[#E4E0D6] text-[13.5px] text-[#4E4C46]">
                No authorised chapters matched “{searchQuery}”. If you need guidance on a restricted workflow, contact your Country Super Admin or Global Creator.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E0D6] border-t border-b border-[#E4E0D6]">
                {searchResults.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setSelectedChapterId(ch.id);
                      setSearchQuery('');
                      setShowAllChapters(false);
                      setIsWalkthroughOpen(false);
                    }}
                    className="w-full py-3 text-left hover:bg-black/[0.02] transition-colors cursor-pointer"
                  >
                    <span className="text-[11px] font-semibold text-[#596B50] block">
                      {ch.category}
                    </span>
                    <span className="font-serif text-[16px] font-bold text-[#191919] block mt-0.5">
                      {ch.title}
                    </span>
                    <span className="text-[12.5px] text-[#4E4C46] block mt-0.5 leading-snug">
                      {ch.shortSubtitle}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : showAllChapters ? (
          <div className="space-y-4" data-testid="admin-guide-all-chapters">
            {CATEGORIES.map((cat) => {
              const items = visibleChapters.filter((c) => c.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat} className="space-y-1.5">
                  <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#4E4C46]">
                    {cat}
                  </h3>
                  <ul className="divide-y divide-[#E4E0D6] border-t border-b border-[#E4E0D6]">
                    {items.map((ch) => {
                      const active = activeChapter.id === ch.id;
                      return (
                        <li key={ch.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapterId(ch.id);
                              setShowAllChapters(false);
                              setIsWalkthroughOpen(false);
                            }}
                            className={`w-full py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                              active ? 'bg-[#596B50]/10' : 'hover:bg-black/[0.03]'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-serif text-[15px] font-bold text-[#191919] block leading-snug">
                                {ch.title}
                              </span>
                              <span className="text-[12px] text-[#4E4C46] block truncate">
                                {ch.shortSubtitle}
                              </span>
                            </div>
                            <ArrowRight size={14} className="text-[#596B50] shrink-0" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3.5">
            {contextualResolution.restrictedNotice && !selectedChapterId && (
              <div
                data-testid="admin-guide-restricted-notice"
                className="rounded-xl border border-[#DFCCA0] bg-[#FBF5E8] px-3.5 py-2.5 text-[12.5px] text-[#6F4E14] leading-snug flex items-start gap-2"
              >
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <span>{contextualResolution.restrictedNotice}</span>
              </div>
            )}

            <div className="text-center space-y-1">
              <h2
                data-testid="admin-guide-chapter-title"
                className="font-serif text-[25px] font-bold text-[#191919] leading-[1.15] tracking-tight [text-wrap:balance]"
              >
                {activeChapter.title}
              </h2>
              <p className="text-[13px] text-[#4E4C46] leading-snug">
                {activeChapter.shortSubtitle}
              </p>
            </div>

            {/* Monochrome panoramic graphite illustration */}
            <StudioMonochromeIllustration kind={activeChapter.illustrationKey} />

            {/* 3 Numbered Dark-Sage Steps OR Step-by-Step Walkthrough */}
            {!isWalkthroughOpen ? (
              <ol className="divide-y divide-[#E4E0D6] border-t border-b border-[#E4E0D6]">
                {activeChapter.quickSteps.map((stepText, idx) => (
                  <li key={idx} className="py-3 flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#596B50] text-[#FAF9F5] text-[12.5px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="text-[14px] text-[#191919] leading-snug pt-0.5">
                      {stepText}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <div
                data-testid="admin-guide-walkthrough-box"
                className="p-4 rounded-2xl bg-white border border-[#E4E0D6] space-y-2.5"
              >
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#596B50]">
                  <span>
                    Walkthrough · {walkthroughStepIdx + 1} of {activeChapter.walkthrough.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsWalkthroughOpen(false)}
                    className="text-[#4E4C46] hover:text-[#191919] cursor-pointer"
                  >
                    Summary
                  </button>
                </div>
                <h4 className="font-serif text-[16px] font-bold text-[#191919]">
                  {activeChapter.walkthrough[walkthroughStepIdx]?.title}
                </h4>
                <p className="text-[13.5px] text-[#2D3025] leading-relaxed">
                  {activeChapter.walkthrough[walkthroughStepIdx]?.detail}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-[#E4E0D6]">
                  <button
                    type="button"
                    disabled={walkthroughStepIdx === 0}
                    onClick={() => setWalkthroughStepIdx((i) => Math.max(0, i - 1))}
                    className="px-3 py-1.5 rounded-lg text-[12.5px] font-semibold text-[#47593F] hover:bg-[#FAF9F5] disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  {walkthroughStepIdx < activeChapter.walkthrough.length - 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setWalkthroughStepIdx((i) =>
                          Math.min(activeChapter.walkthrough.length - 1, i + 1)
                        )
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-[#596B50] text-[#FAF9F5] text-[12.5px] font-semibold hover:bg-[#4C5C44] cursor-pointer"
                    >
                      Next step
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsWalkthroughOpen(false)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#596B50] text-[#FAF9F5] text-[12.5px] font-semibold hover:bg-[#4C5C44] cursor-pointer"
                    >
                      <CheckCircle2 size={13} />
                      <span>Done</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Critical Action Safeguards — ALWAYS visible on consequential workflows */}
            {activeChapter.safeguards && (
              <div
                data-testid="admin-guide-safeguards"
                className="rounded-xl border border-[#DFCCA0] bg-[#FBF5E8] p-3.5 space-y-2 text-[12.5px] text-[#5B4011] leading-relaxed"
              >
                <p className="font-semibold text-[#6F4E14] flex items-center gap-1.5">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>Required authority: {activeChapter.safeguards.requiredAuthority}</span>
                </p>
                {activeChapter.safeguards.prerequisites &&
                  activeChapter.safeguards.prerequisites.length > 0 && (
                    <div>
                      <strong className="font-semibold">Prerequisites: </strong>
                      {activeChapter.safeguards.prerequisites.join(' ')}
                    </div>
                  )}
                {activeChapter.safeguards.warnings &&
                  activeChapter.safeguards.warnings.length > 0 && (
                    <ul className="space-y-1 list-disc pl-4">
                      {activeChapter.safeguards.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  )}
                {activeChapter.safeguards.confirmation && (
                  <p>
                    <strong className="font-semibold">Confirmation: </strong>
                    {activeChapter.safeguards.confirmation}
                  </p>
                )}
                {activeChapter.safeguards.recovery && (
                  <p>
                    <strong className="font-semibold">Recovery: </strong>
                    {activeChapter.safeguards.recovery}
                  </p>
                )}
              </div>
            )}

            {/* Walkthrough + Quick Summary Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="admin-guide-show-me-how-btn"
                onClick={() => {
                  setWalkthroughStepIdx(0);
                  setIsWalkthroughOpen((prev) => !prev);
                }}
                className="flex-1 min-h-[42px] px-4 rounded-xl border border-[#596B50]/40 hover:bg-[#596B50]/8 text-[#47593F] font-semibold text-[13.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play size={14} className="fill-current shrink-0" />
                <span>{isWalkthroughOpen ? 'Hide walkthrough' : 'Show me how'}</span>
              </button>
              <button
                type="button"
                data-testid="admin-guide-quick-sheet-btn"
                onClick={() => setIsQuickSheetOpen(true)}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#D8D3C8] hover:border-[#596B50] bg-white text-[#191919] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Quick card
              </button>
            </div>

            <p className="text-[12.5px] text-[#4E4C46] leading-relaxed bg-white/70 border border-[#E4E0D6] rounded-xl p-3">
              {activeChapter.tip}
            </p>
          </div>
        )}
      </div>

      {/* Footer: Prev/Next pager + Sticky dark-sage Return CTA */}
      <footer className="px-5 pt-2.5 pb-[max(env(safe-area-inset-bottom),12px)] border-t border-[#E4E0D6] bg-[#FAF9F5] shrink-0 space-y-2.5">
        {!showAllChapters && !searchQuery.trim() && visibleChapters.length > 1 && (
          <div className="flex items-center justify-between text-[12.5px] text-[#4E4C46]">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() => {
                if (activeIndex > 0) {
                  setSelectedChapterId(visibleChapters[activeIndex - 1].id);
                  setIsWalkthroughOpen(false);
                }
              }}
              className="hover:text-[#191919] disabled:opacity-35 cursor-pointer"
            >
              ‹ Previous
            </button>
            <span className="font-mono text-[11px] tabular-nums">
              {String(activeIndex + 1).padStart(2, '0')} /{' '}
              {String(visibleChapters.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              disabled={activeIndex >= visibleChapters.length - 1}
              onClick={() => {
                if (activeIndex < visibleChapters.length - 1) {
                  setSelectedChapterId(visibleChapters[activeIndex + 1].id);
                  setIsWalkthroughOpen(false);
                }
              }}
              className="hover:text-[#191919] disabled:opacity-35 cursor-pointer"
            >
              Next ›
            </button>
          </div>
        )}

        <button
          type="button"
          data-testid="studio-handbook-return-btn"
          onClick={onClose}
          className="w-full min-h-[44px] px-5 rounded-xl bg-[#596B50] hover:bg-[#4C5C44] active:bg-[#42503B] text-[#FAF9F5] font-semibold text-[14.5px] transition-colors cursor-pointer"
        >
          Return to Studio
        </button>
      </footer>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Context Panel (lg+) */}
      <aside
        aria-label="Studio Handbook"
        className="hidden lg:block w-[336px] xl:w-[356px] shrink-0 h-full overflow-hidden"
      >
        {panelBody}
      </aside>

      {/* Tablet & Mobile Overlay Drawer (< lg) */}
      <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
        <div
          className="fixed inset-0 bg-[#191919]/40 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Studio Handbook"
          className="relative z-10 w-[min(94vw,380px)] h-full max-h-dvh shadow-2xl overflow-hidden"
        >
          {panelBody}
        </aside>
      </div>

      {/* Shared Universal Quick Help Card Mode */}
      <HandbookQuickHelpSheet
        isOpen={isQuickSheetOpen}
        onClose={() => setIsQuickSheetOpen(false)}
        kicker="STUDIO HANDBOOK"
        title={activeChapter.title}
        benefit={activeChapter.shortSubtitle}
        items={activeChapter.quickSteps.map((text, idx) => ({
          icon: (
            <span className="w-5 h-5 rounded-full bg-[#596B50] text-[#FAF9F5] text-[11px] font-bold flex items-center justify-center tabular-nums">
              {idx + 1}
            </span>
          ),
          text,
        }))}
        note={
          activeChapter.safeguards
            ? {
                text: `${activeChapter.safeguards.requiredAuthority}${
                  activeChapter.safeguards.warnings?.[0]
                    ? ` — ${activeChapter.safeguards.warnings[0]}`
                    : ''
                }`,
                tone: 'warning',
              }
            : { text: activeChapter.tip, tone: 'neutral' }
        }
        gotItLabel="Got it"
        allTopicsLabel="All chapters"
        onOpenAllTopics={() => {
          setIsQuickSheetOpen(false);
          setShowAllChapters(true);
        }}
        closeAriaLabel="Close quick help"
        testId="studio-quick-help-sheet"
        gotItTestId="studio-quick-help-got-it-btn"
        allTopicsTestId="studio-quick-help-all-topics-btn"
      />
    </>
  );
}
