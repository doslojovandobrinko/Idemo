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

interface StudioAdminGuideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contextKey: string;
}

function EditorialGuideIllustration({ kind }: { kind: AdminGuideIllustrationKey }) {
  switch (kind) {
    case 'country-map':
      return (
        <svg viewBox="0 0 260 150" className="w-full max-w-[236px] mx-auto h-auto" aria-hidden="true">
          {/* Folded parchment map */}
          <defs>
            <linearGradient id="idemoMapPaper" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FAF7EE" />
              <stop offset="100%" stopColor="#EAE4D3" />
            </linearGradient>
            <linearGradient id="idemoBrass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E4C687" />
              <stop offset="50%" stopColor="#B88E44" />
              <stop offset="100%" stopColor="#825E24" />
            </linearGradient>
          </defs>
          <polygon points="18,32 92,16 172,30 238,18 226,120 162,134 86,118 28,130" fill="url(#idemoMapPaper)" stroke="#C6BFA8" strokeWidth="1.4" />
          <line x1="92" y1="16" x2="86" y2="118" stroke="#D7D0BE" strokeWidth="1.2" />
          <line x1="172" y1="30" x2="162" y2="134" stroke="#D7D0BE" strokeWidth="1.2" />
          {/* Soft sage watercolor country shape */}
          <path
            d="M72,56 C86,38 124,34 154,42 C178,48 188,68 176,88 C164,108 126,112 98,104 C74,97 60,74 72,56 Z"
            fill="#9EB06E"
            fillOpacity="0.48"
            stroke="#73834A"
            strokeWidth="1.2"
          />
          {/* Dotted route */}
          <path
            d="M66,94 C92,88 104,70 132,64"
            fill="none"
            stroke="#800020"
            strokeWidth="2"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
          {/* Oxblood location pin */}
          <path
            d="M134,36 C126,36 120,42 120,50 C120,60 134,74 134,74 C134,74 148,60 148,50 C148,42 142,36 134,36 Z"
            fill="#800020"
          />
          <circle cx="134" cy="49" r="4.5" fill="#FAF9F5" />
          {/* Brass compass */}
          <circle cx="198" cy="106" r="34" fill="url(#idemoBrass)" stroke="#6D4E1D" strokeWidth="1.5" />
          <circle cx="198" cy="106" r="27" fill="#FAF6EB" stroke="#B7924F" strokeWidth="1" />
          <text x="198" y="88" textAnchor="middle" fontSize="8" fontWeight="700" fill="#2D3025" fontFamily="serif">N</text>
          <text x="198" y="130" textAnchor="middle" fontSize="7" fontWeight="700" fill="#6D6A5F" fontFamily="serif">S</text>
          <text x="178" y="109" textAnchor="middle" fontSize="7" fontWeight="700" fill="#6D6A5F" fontFamily="serif">W</text>
          <text x="218" y="109" textAnchor="middle" fontSize="7" fontWeight="700" fill="#6D6A5F" fontFamily="serif">E</text>
          <polygon points="198,90 202,106 198,103 194,106" fill="#800020" />
          <polygon points="198,122 202,106 198,109 194,106" fill="#2D3025" />
          <circle cx="198" cy="106" r="2.6" fill="#C5A059" />
        </svg>
      );

    case 'import-list':
      return (
        <svg viewBox="0 0 260 150" className="w-full max-w-[236px] mx-auto h-auto" aria-hidden="true">
          {/* Botanical olive sprig */}
          <path d="M22,120 C24,96 34,76 46,60" fill="none" stroke="#6E7C48" strokeWidth="1.6" />
          <ellipse cx="32" cy="84" rx="10" ry="4.5" transform="rotate(-35 32 84)" fill="#8FA060" fillOpacity="0.65" />
          <ellipse cx="26" cy="102" rx="9" ry="4" transform="rotate(-48 26 102)" fill="#7A8C4E" fillOpacity="0.65" />
          <ellipse cx="42" cy="70" rx="8" ry="3.8" transform="rotate(-24 42 70)" fill="#9EB06E" fillOpacity="0.7" />
          {/* Tilted editorial spreadsheet */}
          <g transform="rotate(-5 118 72)">
            <rect x="44" y="24" width="146" height="96" rx="6" fill="#FAF8F2" stroke="#B6AF9D" strokeWidth="1.4" />
            <rect x="44" y="24" width="146" height="20" rx="6" fill="#DCE3CC" />
            <line x1="44" y1="44" x2="190" y2="44" stroke="#B6AF9D" strokeWidth="1" />
            <line x1="94" y1="24" x2="94" y2="120" stroke="#DDD8CA" strokeWidth="1" />
            <line x1="146" y1="24" x2="146" y2="120" stroke="#DDD8CA" strokeWidth="1" />
            <line x1="44" y1="64" x2="190" y2="64" stroke="#E5E1D5" strokeWidth="1" />
            <line x1="44" y1="84" x2="190" y2="84" stroke="#E5E1D5" strokeWidth="1" />
            <line x1="44" y1="104" x2="190" y2="104" stroke="#E5E1D5" strokeWidth="1" />
            <rect x="52" y="51" width="32" height="5" rx="2.5" fill="#A5B383" />
            <rect x="102" y="51" width="36" height="5" rx="2.5" fill="#D5D0C3" />
            <rect x="52" y="71" width="28" height="5" rx="2.5" fill="#D5D0C3" />
            <rect x="102" y="71" width="32" height="5" rx="2.5" fill="#D5D0C3" />
          </g>
          {/* Two travel postcard frames */}
          <g transform="rotate(-4 148 110)">
            <rect x="108" y="84" width="66" height="48" rx="4" fill="#FFFFFF" stroke="#C8C2B2" strokeWidth="1.2" />
            <rect x="113" y="89" width="56" height="32" rx="2" fill="#BFD6E3" />
            <path d="M113,121 L130,104 L145,114 L156,102 L169,121 Z" fill="#8EA064" />
            <circle cx="157" cy="96" r="4" fill="#E8C677" />
          </g>
          <g transform="rotate(6 204 94)">
            <rect x="172" y="66" width="66" height="50" rx="4" fill="#FFFFFF" stroke="#C8C2B2" strokeWidth="1.2" />
            <rect x="177" y="71" width="56" height="34" rx="2" fill="#D6E4EC" />
            <path d="M177,105 L196,86 L216,96 L233,105 Z" fill="#C49C6C" />
            <path d="M177,105 L233,105 L233,98 L177,98 Z" fill="#5D8BA0" fillOpacity="0.45" />
          </g>
        </svg>
      );

    case 'team-invite':
      return (
        <svg viewBox="0 0 260 150" className="w-full max-w-[236px] mx-auto h-auto" aria-hidden="true">
          {/* Botanical olive sprig */}
          <path d="M36,118 C36,92 48,66 64,46" fill="none" stroke="#6E7C48" strokeWidth="1.6" />
          <ellipse cx="46" cy="74" rx="11" ry="4.5" transform="rotate(-38 46 74)" fill="#8FA060" fillOpacity="0.65" />
          <ellipse cx="38" cy="96" rx="10" ry="4.2" transform="rotate(-55 38 96)" fill="#7A8C4E" fillOpacity="0.65" />
          <ellipse cx="58" cy="56" rx="9" ry="3.8" transform="rotate(-22 58 56)" fill="#9EB06E" fillOpacity="0.7" />
          {/* Cream envelope */}
          <g transform="rotate(-5 128 78)">
            <rect x="58" y="38" width="136" height="84" rx="5" fill="#F8F2E4" stroke="#BCAE93" strokeWidth="1.5" />
            <polyline points="58,42 126,88 194,42" fill="#EFE6D2" stroke="#BCAE93" strokeWidth="1.4" />
            <line x1="58" y1="120" x2="108" y2="82" stroke="#D5C8AF" strokeWidth="1.1" />
            <line x1="194" y1="120" x2="144" y2="82" stroke="#D5C8AF" strokeWidth="1.1" />
            {/* Oxblood wax seal */}
            <circle cx="126" cy="84" r="13" fill="#800020" />
            <circle cx="126" cy="84" r="9.5" fill="none" stroke="#B94A5A" strokeWidth="1.1" />
          </g>
          {/* Sage-green security shield + padlock */}
          <path
            d="M196,56 L228,68 L228,96 C228,116 213,128 196,136 C179,128 164,116 164,96 L164,68 Z"
            fill="#DCE5C8"
            stroke="#5D6B3C"
            strokeWidth="2"
          />
          <path
            d="M196,64 L220,73 L220,95 C220,110 209,120 196,127 C183,120 172,110 172,95 L172,73 Z"
            fill="#7D9153"
            fillOpacity="0.75"
          />
          <rect x="186" y="92" width="20" height="16" rx="3" fill="#FAF9F5" />
          <path d="M190,92 L190,86 C190,82 202,82 202,86 L202,92" fill="none" stroke="#FAF9F5" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="196" cy="100" r="2.2" fill="#5D6B3C" />
        </svg>
      );

    case 'service-areas':
      return (
        <svg viewBox="0 0 260 150" className="w-full max-w-[236px] mx-auto h-auto" aria-hidden="true">
          <rect x="30" y="24" width="200" height="104" rx="14" fill="#FAF7EE" stroke="#C8C2B2" strokeWidth="1.4" />
          <path d="M56,98 C86,62 128,92 162,58 C182,42 198,64 210,74" fill="none" stroke="#8C9A67" strokeWidth="2.5" strokeDasharray="5 4" />
          <circle cx="64" cy="94" r="10" fill="#800020" />
          <circle cx="64" cy="94" r="4" fill="#FAF9F5" />
          <circle cx="130" cy="76" r="10" fill="#5D6B3C" />
          <circle cx="130" cy="76" r="4" fill="#FAF9F5" />
          <circle cx="196" cy="64" r="10" fill="#C5A059" />
          <circle cx="196" cy="64" r="4" fill="#FAF9F5" />
          <rect x="52" y="108" width="46" height="6" rx="3" fill="#D5D0C3" />
          <rect x="110" y="94" width="46" height="6" rx="3" fill="#D5D0C3" />
          <rect x="172" y="82" width="44" height="6" rx="3" fill="#D5D0C3" />
        </svg>
      );

    case 'readiness':
    case 'visitor-preview':
    case 'partners':
    case 'workspace':
    default:
      return (
        <svg viewBox="0 0 260 150" className="w-full max-w-[236px] mx-auto h-auto" aria-hidden="true">
          <rect x="48" y="18" width="164" height="116" rx="10" fill="#FAF8F1" stroke="#C4BDA9" strokeWidth="1.4" />
          <circle cx="80" cy="50" r="9" fill="#5D6B3C" />
          <path d="M76,50 L79,53 L85,46" fill="none" stroke="#FAF9F5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="98" y="46" width="90" height="7" rx="3.5" fill="#2D3025" fillOpacity="0.22" />
          <circle cx="80" cy="78" r="9" fill="#5D6B3C" />
          <path d="M76,78 L79,81 L85,74" fill="none" stroke="#FAF9F5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="98" y="74" width="76" height="7" rx="3.5" fill="#2D3025" fillOpacity="0.22" />
          <circle cx="80" cy="106" r="9" fill="#800020" />
          <path d="M76,106 L79,109 L85,102" fill="none" stroke="#FAF9F5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="98" y="102" width="84" height="7" rx="3.5" fill="#2D3025" fillOpacity="0.22" />
        </svg>
      );
  }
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
          <span className="w-8 h-8 rounded-full bg-[#5D6B3C] text-white flex items-center justify-center shrink-0">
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
