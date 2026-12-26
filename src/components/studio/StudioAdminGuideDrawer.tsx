/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 2A.3d Embedded Studio Admin Guide Drawer
 * Matches the approved editorial Studio renders:
 *   - Warm linen-sage surface (#F2F1E8) with crisp 1px border (#DFDDD2)
 *   - Sage-green (#5D6B3C) circular ? mark, numbered steps, and "Show me how" CTA
 *   - Searchable chapters across all existing and new Studio workflows
 *   - Context-sensitive editorial illustrations + interactive step-by-step walkthrough
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  X,
  Play,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import {
  AdminGuideChapter,
  AdminGuideIllustrationKey,
  STUDIO_ADMIN_GUIDE_CHAPTERS,
  resolveAdminGuideChapter,
} from './studioAdminGuideContent';
import guideNeutralCompassImg from '../../assets/images/studio_guide_neutral_compass_1798226623753.jpg';
import guideImportListImg from '../../assets/images/studio_guide_import_list_1798225297030.jpg';
import guideTeamInviteImg from '../../assets/images/studio_guide_team_invite_1798225298669.jpg';
import guideWorkspaceImg from '../../assets/images/studio_guide_workspace_1798225298886.jpg';

interface StudioAdminGuideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contextKey: string;
}

const GUIDE_ILLUSTRATION_MAP: Record<
  AdminGuideIllustrationKey,
  { src: string; alt: string }
> = {
  'country-map': {
    src: guideNeutralCompassImg,
    alt: 'Neutral watercolor topographic contour chart, oxblood pin, and antique brass compass illustration',
  },
  'service-areas': {
    src: guideNeutralCompassImg,
    alt: 'Neutral watercolor topographic route contours and brass compass illustration for destination areas',
  },
  'import-list': {
    src: guideImportListImg,
    alt: 'Watercolor editorial spreadsheet, olive sprig, and coastal postcards illustration',
  },
  'team-invite': {
    src: guideTeamInviteImg,
    alt: 'Watercolor wax-sealed invitation envelope, olive branch, and security shield illustration',
  },
  readiness: {
    src: guideWorkspaceImg,
    alt: 'Watercolor curation journal, brass pen, and archway postcard illustration',
  },
  'visitor-preview': {
    src: guideImportListImg,
    alt: 'Watercolor travel postcards and curated itinerary sheet illustration',
  },
  partners: {
    src: guideTeamInviteImg,
    alt: 'Watercolor sealed hospitality invitation and botanical sprig illustration',
  },
  workspace: {
    src: guideWorkspaceImg,
    alt: 'Watercolor luxury travel curation notebook, olive sprig, and fountain pen illustration',
  },
};

function EditorialGuideIllustration({ kind }: { kind: AdminGuideIllustrationKey }) {
  const artwork = GUIDE_ILLUSTRATION_MAP[kind] || GUIDE_ILLUSTRATION_MAP.workspace;
  return (
    <div
      data-testid={`admin-guide-illustration-${kind}`}
      className="w-full flex items-center justify-center py-0.5 select-none overflow-hidden"
    >
      <img
        src={artwork.src}
        alt={artwork.alt}
        className="w-full max-w-[262px] aspect-[4/3] object-contain mix-blend-multiply brightness-[1.065] contrast-[1.04]"
        style={{
          WebkitMaskImage:
            'radial-gradient(ellipse 84% 82% at 50% 50%, #000 66%, transparent 98%)',
          maskImage:
            'radial-gradient(ellipse 84% 82% at 50% 50%, #000 66%, transparent 98%)',
        }}
      />
    </div>
  );
}

export function StudioAdminGuideDrawer({
  isOpen,
  onClose,
  contextKey,
}: StudioAdminGuideDrawerProps) {
  const contextualChapter = useMemo(
    () => resolveAdminGuideChapter(contextKey),
    [contextKey]
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllChapters, setShowAllChapters] = useState(false);
  const [isWalkthroughOpen, setIsWalkthroughOpen] = useState(false);
  const [walkthroughStepIdx, setWalkthroughStepIdx] = useState(0);

  // Sync automatically when operator moves to a new Studio screen or wizard step
  useEffect(() => {
    setSelectedChapterId(null);
    setShowAllChapters(false);
    setIsWalkthroughOpen(false);
    setWalkthroughStepIdx(0);
  }, [contextKey]);

  const activeChapter: AdminGuideChapter = useMemo(() => {
    if (selectedChapterId) {
      return (
        STUDIO_ADMIN_GUIDE_CHAPTERS.find((c) => c.id === selectedChapterId) ||
        contextualChapter
      );
    }
    return contextualChapter;
  }, [selectedChapterId, contextualChapter]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return STUDIO_ADMIN_GUIDE_CHAPTERS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.shortSubtitle.toLowerCase().includes(q) ||
        c.keywords.some((k) => k.toLowerCase().includes(q)) ||
        c.walkthrough.some(
          (w) =>
            w.title.toLowerCase().includes(q) || w.detail.toLowerCase().includes(q)
        )
    );
  }, [searchQuery]);

  if (!isOpen) return null;

  const panelBody = (
    <div
      data-testid="studio-admin-guide-panel"
      className="h-full flex flex-col bg-[#F2F1E8] text-[#2D3025] border-l border-[#DFDDD2] font-sans"
    >
      {/* Header */}
      <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-[#65765F] text-[#FAF9F5] flex items-center justify-center shrink-0">
            <HelpCircle size={18} />
          </span>
          <h2 className="font-serif text-[22px] font-bold tracking-tight text-[#2D3025] leading-none">
            Admin Guide
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Admin Guide"
          data-testid="admin-guide-close-btn"
          className="min-w-[40px] min-h-[40px] rounded-xl text-[#5D5F53] hover:text-[#2D3025] hover:bg-black/5 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X size={20} />
        </button>
      </div>

      {/* Search */}
      <div className="px-6 pb-5 border-b border-[#DFDDD2] shrink-0">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#76786A]" />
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
            placeholder="Search the guide"
            className="w-full h-11 pl-10 pr-9 rounded-xl bg-white border border-[#D8D5C9] focus:border-[#5D6B3C] text-sm text-[#2D3025] placeholder:text-[#7B7D6F] outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear guide search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#7B7D6F] hover:text-[#2D3025] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
        {searchQuery.trim() ? (
          <div className="space-y-3" data-testid="admin-guide-search-results">
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5D5F53]">
              Matching chapters ({searchResults.length})
            </p>
            {searchResults.length === 0 ? (
              <div className="p-4 rounded-xl bg-white border border-[#DFDDD2] text-sm text-[#5D5F53]">
                No chapters matched “{searchQuery}”. Try searching for “import”, “team”, “draft”, or “partners”.
              </div>
            ) : (
              <div className="space-y-2">
                {searchResults.map((chapter) => (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => {
                      setSelectedChapterId(chapter.id);
                      setSearchQuery('');
                      setShowAllChapters(false);
                      setIsWalkthroughOpen(false);
                    }}
                    className="w-full text-left p-3.5 rounded-xl bg-white border border-[#DFDDD2] hover:border-[#5D6B3C] transition-colors cursor-pointer"
                  >
                    <span className="text-[11px] font-semibold text-[#5D6B3C] block">
                      {chapter.category}
                    </span>
                    <span className="font-serif text-base font-bold text-[#2D3025] block mt-0.5">
                      {chapter.title}
                    </span>
                    <span className="text-xs text-[#636459] block mt-1 leading-relaxed">
                      {chapter.shortSubtitle}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : showAllChapters ? (
          <div className="space-y-4" data-testid="admin-guide-all-chapters">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowAllChapters(false)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4D5A2F] hover:text-[#2D3025] cursor-pointer"
              >
                <ArrowLeft size={15} />
                <span>Back to this step</span>
              </button>
              <span className="text-xs text-[#636459]">
                {STUDIO_ADMIN_GUIDE_CHAPTERS.length} chapters
              </span>
            </div>

            {(['Onboarding', 'Curation', 'Team & Partners', 'Publishing & System'] as const).map(
              (cat) => {
                const items = STUDIO_ADMIN_GUIDE_CHAPTERS.filter((c) => c.category === cat);
                return (
                  <div key={cat} className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#5D5F53]">
                      {cat}
                    </h3>
                    <div className="space-y-1.5">
                      {items.map((chapter) => (
                        <button
                          key={chapter.id}
                          type="button"
                          onClick={() => {
                            setSelectedChapterId(chapter.id);
                            setShowAllChapters(false);
                            setIsWalkthroughOpen(false);
                          }}
                          className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                            activeChapter.id === chapter.id
                              ? 'bg-white border-[#5D6B3C] text-[#2D3025]'
                              : 'bg-white/80 border-[#DFDDD2] hover:bg-white hover:border-[#5D6B3C]/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-serif text-sm font-bold text-[#2D3025] block">
                              {chapter.title}
                            </span>
                            <span className="text-xs text-[#636459] block truncate mt-0.5">
                              {chapter.shortSubtitle}
                            </span>
                          </div>
                          <ArrowRight size={14} className="text-[#5D6B3C] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5D5F53]">
                HELP FOR THIS STEP
              </p>
              {selectedChapterId && selectedChapterId !== contextualChapter.id && (
                <button
                  type="button"
                  onClick={() => setSelectedChapterId(null)}
                  className="text-xs font-semibold text-[#4D5A2F] hover:underline cursor-pointer"
                >
                  Current screen
                </button>
              )}
            </div>

            {/* Illustrated visual anchor */}
            <div className="py-1">
              <EditorialGuideIllustration kind={activeChapter.illustrationKey} />
            </div>

            {/* Chapter Title */}
            <div>
              <h3
                data-testid="admin-guide-chapter-title"
                className="font-serif text-[26px] font-bold text-[#2D3025] leading-tight tracking-tight"
              >
                {activeChapter.title}
              </h3>
            </div>

            {/* 3 Numbered Sage-Green Steps */}
            {!isWalkthroughOpen ? (
              <ol className="space-y-3.5">
                {activeChapter.quickSteps.map((stepText, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#5D6B3C] text-white text-sm font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="text-[15px] text-[#2D3025] leading-snug pt-0.5">
                      {stepText}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <div
                data-testid="admin-guide-walkthrough-box"
                className="p-4 rounded-2xl bg-white border border-[#D8D5C9] space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-[#5D6B3C] font-semibold">
                  <span>
                    Walkthrough · {walkthroughStepIdx + 1} of {activeChapter.walkthrough.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsWalkthroughOpen(false)}
                    className="text-[#636459] hover:text-[#2D3025] cursor-pointer"
                  >
                    Summary
                  </button>
                </div>
                <h4 className="font-serif text-base font-bold text-[#2D3025]">
                  {activeChapter.walkthrough[walkthroughStepIdx]?.title}
                </h4>
                <p className="text-sm text-[#4A4C40] leading-relaxed">
                  {activeChapter.walkthrough[walkthroughStepIdx]?.detail}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-[#ECE9DF]">
                  <button
                    type="button"
                    disabled={walkthroughStepIdx === 0}
                    onClick={() => setWalkthroughStepIdx((i) => Math.max(0, i - 1))}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#4D5A2F] hover:bg-[#F2F1E8] disabled:opacity-40 cursor-pointer"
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
                      className="px-3.5 py-1.5 rounded-lg bg-[#5D6B3C] text-white text-xs font-semibold hover:bg-[#4D5A2F] cursor-pointer"
                    >
                      Next step
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsWalkthroughOpen(false)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#5D6B3C] text-white text-xs font-semibold hover:bg-[#4D5A2F] cursor-pointer"
                    >
                      <CheckCircle2 size={13} />
                      <span>Got it</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Sage-Green Show Me How Button */}
            <button
              type="button"
              data-testid="admin-guide-show-me-how-btn"
              onClick={() => {
                setWalkthroughStepIdx(0);
                setIsWalkthroughOpen((prev) => !prev);
              }}
              className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-[#5D6B3C] hover:bg-[#4E5B31] active:bg-[#434F29] text-white font-semibold text-[15px] flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-xs"
            >
              <Play size={15} className="fill-current shrink-0" />
              <span>{isWalkthroughOpen ? 'Hide walkthrough' : 'Show me how'}</span>
            </button>

            {/* Quiet editorial tip */}
            <p className="text-xs text-[#5D5F53] leading-relaxed bg-white/70 border border-[#DFDDD2] rounded-xl p-3.5">
              {activeChapter.tip}
            </p>
          </div>
        )}
      </div>

      {/* Footer Link */}
      <div className="px-6 py-4 border-t border-[#DFDDD2] shrink-0">
        <button
          type="button"
          data-testid="admin-guide-all-chapters-btn"
          onClick={() => {
            setSearchQuery('');
            setShowAllChapters((prev) => !prev);
          }}
          className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#4D5A2F] hover:text-[#2D3025] transition-colors cursor-pointer"
        >
          <BookOpen size={16} />
          <span>{showAllChapters ? 'Return to current step' : 'All guide chapters'}</span>
          {!showAllChapters && <ArrowRight size={15} />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Context Panel (lg+) */}
      <aside
        aria-label="Studio Admin Guide"
        className="hidden lg:block w-[320px] xl:w-[344px] shrink-0 h-full overflow-hidden"
      >
        {panelBody}
      </aside>

      {/* Tablet & Mobile Overlay Drawer (< lg) */}
      <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
        <div
          className="fixed inset-0 bg-[#2D3025]/40 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Studio Admin Guide"
          className="relative z-10 w-[min(92vw,360px)] h-full max-h-dvh shadow-2xl overflow-hidden"
        >
          {panelBody}
        </aside>
      </div>
    </>
  );
}
