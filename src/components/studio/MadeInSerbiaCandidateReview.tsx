/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  CANDIDATE_CATEGORIES,
  CANDIDATE_DOSSIER_META,
  CANDIDATE_REGIONS,
  CandidateCategoryId,
  CandidateRegionId,
  CandidateReviewDecision,
  MADE_IN_SERBIA_CANDIDATE_DOSSIER,
  MadeInSerbiaCandidateAssociate,
  formatCandidateReviewSheet,
  getConfirmFieldLabel,
  validateCandidateDossier,
} from '../../data/madeInSerbiaCandidateDossier';
import { safeStorage } from '../../lib/safeStorage';

const REVIEW_STORAGE_KEY = 'idemo_mis_candidate_review_state_v1';

interface AssociateReviewRecord {
  decision: CandidateReviewDecision;
  note: string;
  updatedAt: string;
}

type ReviewStateMap = Record<string, AssociateReviewRecord>;

const DECISION_OPTIONS: Array<{ id: CandidateReviewDecision; label: string }> = [
  { id: 'pending_review', label: 'Pending Review' },
  { id: 'sent_to_associate', label: 'Sent to Associate' },
  { id: 'changes_requested', label: 'Changes Needed' },
  { id: 'approved_for_release', label: 'Approved by Creator' },
];

const DECISION_TEXT_STYLE: Record<CandidateReviewDecision, string> = {
  pending_review: 'text-[#5B584E]',
  sent_to_associate: 'text-[#1D4E89]',
  changes_requested: 'text-[#9A4B00]',
  approved_for_release: 'text-[#1E5631]',
};

const DECISION_LABEL: Record<CandidateReviewDecision, string> = {
  pending_review: 'Pending review',
  sent_to_associate: 'Sent to associate',
  changes_requested: 'Changes needed',
  approved_for_release: 'Approved by Creator',
};

const VISIT_POLICY_LABELS: Record<string, { en: string; sr: string }> = {
  walk_in: { en: 'Walk-in', sr: 'Bez najave' },
  appointment_only: { en: 'Appointment only', sr: 'Isključivo uz najavu' },
  check_availability: { en: 'Check availability first', sr: 'Proveriti dostupnost unapred' },
};

const ROLE_LABELS: Record<string, { en: string; sr: string }> = {
  producer: { en: 'Producer', sr: 'Proizvođač' },
  retail_stockist: { en: 'Retail Stockist', sr: 'Prodajno mesto' },
  tasting_host: { en: 'Tasting Host', sr: 'Domaćin degustacije' },
};

function loadReviewState(): ReviewStateMap {
  try {
    const raw = safeStorage.getItem(REVIEW_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveReviewState(next: ReviewStateMap): void {
  try {
    safeStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues in restricted browsers
  }
}

function getRegionLabel(regionId: CandidateRegionId, lang: 'en' | 'sr'): string {
  const match = CANDIDATE_REGIONS.find((r) => r.id === regionId);
  if (!match) return regionId;
  return lang === 'sr' ? match.labelSr : match.labelEn;
}

function getCategoryLabel(categoryId: CandidateCategoryId, lang: 'en' | 'sr'): string {
  const match = CANDIDATE_CATEGORIES.find((c) => c.id === categoryId);
  if (!match) return categoryId;
  return lang === 'sr' ? match.labelSr : match.labelEn;
}

function hasToConfirmMarker(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.includes('[TO CONFIRM]');
}

interface MadeInSerbiaCandidateReviewProps {
  standalone?: boolean;
  onExitStandalone?: () => void;
}

export const MadeInSerbiaCandidateReview: React.FC<MadeInSerbiaCandidateReviewProps> = ({
  standalone = false,
  onExitStandalone,
}) => {
  const [previewLang, setPreviewLang] = useState<'en' | 'sr'>('sr');
  const [regionFilter, setRegionFilter] = useState<CandidateRegionId | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<CandidateCategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>(
    MADE_IN_SERBIA_CANDIDATE_DOSSIER[0]?.productSlug || ''
  );
  const [reviewMap, setReviewMap] = useState<ReviewStateMap>(() => loadReviewState());
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [fallbackModal, setFallbackModal] = useState<{ title: string; content: string } | null>(
    null
  );

  const validation = useMemo(
    () => validateCandidateDossier(MADE_IN_SERBIA_CANDIDATE_DOSSIER),
    []
  );

  const filteredAssociates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MADE_IN_SERBIA_CANDIDATE_DOSSIER.filter((item) => {
      if (regionFilter !== 'all' && item.originRegionId !== regionFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = [
        item.productSlug,
        item.associate.legalOrBrandName,
        item.associate.originPlace,
        item.editorial.en.productName,
        item.editorial.sr.productName,
        item.editorial.en.editorialLead,
        item.editorial.sr.editorialLead,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [regionFilter, categoryFilter, searchQuery]);

  const selectedAssociate: MadeInSerbiaCandidateAssociate | undefined = useMemo(() => {
    return (
      filteredAssociates.find((item) => item.productSlug === selectedSlug) ||
      MADE_IN_SERBIA_CANDIDATE_DOSSIER.find((item) => item.productSlug === selectedSlug) ||
      filteredAssociates[0] ||
      MADE_IN_SERBIA_CANDIDATE_DOSSIER[0]
    );
  }, [filteredAssociates, selectedSlug]);

  const reviewSummary = useMemo(() => {
    const counts: Record<CandidateReviewDecision, number> = {
      pending_review: 0,
      sent_to_associate: 0,
      changes_requested: 0,
      approved_for_release: 0,
    };
    for (const item of MADE_IN_SERBIA_CANDIDATE_DOSSIER) {
      const dec = reviewMap[item.productSlug]?.decision || 'pending_review';
      counts[dec] += 1;
    }
    return counts;
  }, [reviewMap]);

  const updateAssociateReview = (
    slug: string,
    patch: Partial<Pick<AssociateReviewRecord, 'decision' | 'note'>>
  ) => {
    setReviewMap((prev) => {
      const existing = prev[slug] || {
        decision: 'pending_review' as CandidateReviewDecision,
        note: '',
        updatedAt: new Date().toISOString(),
      };
      const next: ReviewStateMap = {
        ...prev,
        [slug]: {
          decision: patch.decision ?? existing.decision,
          note: patch.note ?? existing.note,
          updatedAt: new Date().toISOString(),
        },
      };
      saveReviewState(next);
      return next;
    });
  };

  const copyTextWithFallback = async (text: string, label: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        setCopyToast(label);
        window.setTimeout(() => setCopyToast(null), 2600);
        return;
      }
    } catch {
      // Fall through to selectable modal
    }
    setFallbackModal({ title: label, content: text });
  };

  const handleCopyPartnerSheet = (lang: 'en' | 'sr') => {
    if (!selectedAssociate) return;
    const note = reviewMap[selectedAssociate.productSlug]?.note || '';
    const sheet = formatCandidateReviewSheet(selectedAssociate, lang, note);
    const label =
      lang === 'sr'
        ? `Copied Serbian review email for ${selectedAssociate.associate.legalOrBrandName}`
        : `Copied English review email for ${selectedAssociate.associate.legalOrBrandName}`;
    void copyTextWithFallback(sheet, label);
  };

  const handleExportReviewJson = () => {
    const payload = {
      ...CANDIDATE_DOSSIER_META,
      exportedAt: new Date().toISOString(),
      summary: reviewSummary,
      associates: MADE_IN_SERBIA_CANDIDATE_DOSSIER.map((item) => ({
        productSlug: item.productSlug,
        originRegionId: item.originRegionId,
        category: item.category,
        legalOrBrandName: item.associate.legalOrBrandName,
        reviewDecision: reviewMap[item.productSlug]?.decision || 'pending_review',
        creatorNote: reviewMap[item.productSlug]?.note || '',
        fieldsToConfirm: item.fieldsToConfirm,
      })),
    };
    const json = JSON.stringify(payload, null, 2);
    void copyTextWithFallback(json, 'Copied 18-associate review summary JSON');
  };

  const currentReview: AssociateReviewRecord = selectedAssociate
    ? reviewMap[selectedAssociate.productSlug] || {
        decision: 'pending_review',
        note: '',
        updatedAt: '',
      }
    : { decision: 'pending_review', note: '', updatedAt: '' };

  const activeEditorial = selectedAssociate ? selectedAssociate.editorial[previewLang] : null;

  return (
    <div
      data-testid="mis-candidate-review-workspace"
      className={
        standalone
          ? 'min-h-screen bg-[#FAF9F5] text-[#2D3025] px-4 sm:px-6 lg:px-10 py-6 sm:py-8'
          : 'space-y-6 text-[#2D3025]'
      }
    >
      <div className={standalone ? 'max-w-[1360px] mx-auto space-y-6' : 'space-y-6'}>
        {/* Top Bar / Breadcrumb Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFDAD0] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6C60]">
              {standalone && onExitStandalone && (
                <>
                  <button
                    type="button"
                    onClick={onExitStandalone}
                    className="inline-flex items-center gap-1 font-medium text-[#2D3025] hover:text-[#800020] cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft size={14} />
                    <span>Back to IDEMO</span>
                  </button>
                  <span aria-hidden="true">/</span>
                </>
              )}
              <span>IDEMO Studio</span>
              <span aria-hidden="true">/</span>
              <span>Made in Serbia</span>
              <span aria-hidden="true">/</span>
              <span className="text-[#800020] font-medium">Unpublished Candidate Review</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2D3025] tracking-tight">
              Made in Serbia · 18 Associate Candidate Dossier
            </h1>
            <p className="text-xs sm:text-sm text-[#5B584E] tabular-nums">
              Draft only · Not visible to public visitors · Generated {CANDIDATE_DOSSIER_META.generatedDate} ·{' '}
              {validation.totalCount} of 18 slots filled · Pirot kilim exclusive to South Serbia
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Preview language"
              className="inline-flex items-center p-1 bg-[#EFECE4] rounded-lg"
            >
              <button
                type="button"
                data-testid="mis-review-lang-sr"
                onClick={() => setPreviewLang('sr')}
                className={`min-h-[38px] px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  previewLang === 'sr'
                    ? 'bg-white text-[#2D3025] shadow-xs'
                    : 'text-[#5B584E] hover:text-[#2D3025]'
                }`}
              >
                Srpski (SR)
              </button>
              <button
                type="button"
                data-testid="mis-review-lang-en"
                onClick={() => setPreviewLang('en')}
                className={`min-h-[38px] px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  previewLang === 'en'
                    ? 'bg-white text-[#2D3025] shadow-xs'
                    : 'text-[#5B584E] hover:text-[#2D3025]'
                }`}
              >
                English (EN)
              </button>
            </div>

            <button
              type="button"
              data-testid="mis-review-export-json"
              onClick={handleExportReviewJson}
              className="min-h-[44px] px-4 rounded-lg border border-[#D4CEC2] bg-white hover:bg-[#F3EFE6] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download size={14} />
              <span>Export Review Notes</span>
            </button>
          </div>
        </header>

        {/* Unpublished Hold & Integrity Notice */}
        <section className="bg-[#FDF8EE] border border-[#E5D3AD] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#5C3D0C]">
          <div className="flex items-start gap-2.5">
            <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#9A4B00]" />
            <p>
              <strong>Pre-release preview only:</strong> No record below is published, live, or
              routable. Public <em>Made in Serbia</em> entries remain untouched, and all 18 image
              slots remain held for partner-approved originals (Principle 40).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums text-[#45433A]">
            <span>Pending: {reviewSummary.pending_review}</span>
            <span aria-hidden="true">·</span>
            <span>Sent: {reviewSummary.sent_to_associate}</span>
            <span aria-hidden="true">·</span>
            <span>Changes: {reviewSummary.changes_requested}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#1E5631]">
              Approved: {reviewSummary.approved_for_release}/18
            </span>
          </div>
        </section>

        {copyToast && (
          <div
            data-testid="mis-review-copy-toast"
            className="bg-[#EBF4EC] border border-[#BED8C2] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#1E4620] flex items-center gap-2"
          >
            <Check size={15} className="shrink-0" />
            <span>{copyToast}</span>
          </div>
        )}

        {/* 6 x 3 Coverage Matrix */}
        <section className="bg-white border border-[#DFDAD0] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EAE5DC] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#2D3025]">
              Regional Coverage Matrix (6 Regions × 3 Categories)
            </h2>
            <p className="text-xs text-[#6E6C60] tabular-nums">
              Click any associate cell to inspect · Kilim exclusive to South Serbia / Craft
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAE5DC] bg-[#FAF9F5] text-[#5B584E]">
                  <th className="py-2.5 px-4 font-semibold w-[190px]">Region</th>
                  {CANDIDATE_CATEGORIES.map((cat) => (
                    <th key={cat.id} className="py-2.5 px-4 font-semibold">
                      {previewLang === 'sr' ? cat.labelSr : cat.labelEn}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4]">
                {CANDIDATE_REGIONS.map((region) => (
                  <tr key={region.id} className="hover:bg-[#FCFBF8]">
                    <td className="py-2.5 px-4 font-semibold text-[#2D3025] whitespace-nowrap">
                      {previewLang === 'sr' ? region.labelSr : region.labelEn}
                    </td>
                    {CANDIDATE_CATEGORIES.map((cat) => {
                      const item = MADE_IN_SERBIA_CANDIDATE_DOSSIER.find(
                        (entry) =>
                          entry.originRegionId === region.id && entry.category === cat.id
                      );
                      if (!item) {
                        return (
                          <td key={cat.id} className="py-2.5 px-4 text-[#9A4B00]">
                            Missing slot
                          </td>
                        );
                      }
                      const isSelected = selectedAssociate?.productSlug === item.productSlug;
                      const dec = reviewMap[item.productSlug]?.decision || 'pending_review';
                      return (
                        <td key={cat.id} className="py-2 px-3 align-top">
                          <button
                            type="button"
                            data-testid={`mis-matrix-cell-${item.productSlug}`}
                            onClick={() => {
                              setRegionFilter('all');
                              setCategoryFilter('all');
                              setSelectedSlug(item.productSlug);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#800020]/8 ring-1 ring-[#800020]'
                                : 'hover:bg-[#F4F0E8]'
                            }`}
                          >
                            <div className="font-semibold text-[#2D3025] leading-snug">
                              {item.associate.legalOrBrandName}
                            </div>
                            <div className="text-[11px] text-[#5B584E] mt-0.5 leading-snug">
                              {item.editorial[previewLang].productName} ·{' '}
                              <span className={DECISION_TEXT_STYLE[dec]}>
                                {DECISION_LABEL[dec]}
                              </span>
                            </div>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRegionFilter('all')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                regionFilter === 'all'
                  ? 'bg-[#2D3025] text-white'
                  : 'bg-white border border-[#DFDAD0] text-[#45433A] hover:border-[#800020]'
              }`}
            >
              All regions (18)
            </button>
            {CANDIDATE_REGIONS.map((reg) => (
              <button
                key={reg.id}
                type="button"
                onClick={() => setRegionFilter(reg.id)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  regionFilter === reg.id
                    ? 'bg-[#2D3025] text-white'
                    : 'bg-white border border-[#DFDAD0] text-[#45433A] hover:border-[#800020]'
                }`}
              >
                {previewLang === 'sr' ? reg.labelSr : reg.labelEn}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 bg-[#EFECE4] rounded-lg">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`min-h-[34px] px-2.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  categoryFilter === 'all'
                    ? 'bg-white text-[#2D3025] shadow-xs'
                    : 'text-[#5B584E]'
                }`}
              >
                All
              </button>
              {CANDIDATE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`min-h-[34px] px-2.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                    categoryFilter === cat.id
                      ? 'bg-white text-[#2D3025] shadow-xs'
                      : 'text-[#5B584E]'
                  }`}
                >
                  {previewLang === 'sr' ? cat.labelSr : cat.labelEn}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6C60]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search associate or product..."
                aria-label="Search associate or product"
                className="min-h-[40px] pl-8 pr-3 rounded-lg border border-[#DFDAD0] bg-white text-xs text-[#2D3025] placeholder:text-[#8A877B] focus:outline-none focus:border-[#800020] w-56"
              />
            </div>
          </div>
        </div>

        {/* Main Split Workspace: List (Left) + Detailed Preview & Outreach (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Rail: Filtered Associate List */}
          <aside className="lg:col-span-4 bg-white border border-[#DFDAD0] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EAE5DC] flex items-center justify-between text-xs text-[#5B584E] tabular-nums">
              <span className="font-semibold text-[#2D3025]">Candidate Associates</span>
              <span>{filteredAssociates.length} shown</span>
            </div>
            {filteredAssociates.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm text-[#5B584E]">No associates match the active filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setRegionFilter('all');
                    setCategoryFilter('all');
                    setSearchQuery('');
                  }}
                  className="min-h-[40px] px-4 rounded-lg bg-[#2D3025] text-white text-xs font-semibold cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#F0ECE4] max-h-[780px] overflow-y-auto">
                {filteredAssociates.map((item) => {
                  const isActive = selectedAssociate?.productSlug === item.productSlug;
                  const dec = reviewMap[item.productSlug]?.decision || 'pending_review';
                  return (
                    <li key={item.productSlug}>
                      <button
                        type="button"
                        data-testid={`mis-candidate-item-${item.productSlug}`}
                        onClick={() => setSelectedSlug(item.productSlug)}
                        className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                          isActive ? 'bg-[#800020]/6' : 'hover:bg-[#FAF9F5]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-sm text-[#2D3025] leading-snug">
                            {item.associate.legalOrBrandName}
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-[#9A4B00] shrink-0">
                            {item.fieldsToConfirm.length} to confirm
                          </span>
                        </div>
                        <div className="text-xs text-[#45433A] mt-0.5">
                          {item.editorial[previewLang].productName}
                        </div>
                        <div className="text-[11px] text-[#6E6C60] mt-1 flex flex-wrap items-center gap-1.5">
                          <span>{getRegionLabel(item.originRegionId, previewLang)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getCategoryLabel(item.category, previewLang)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${DECISION_TEXT_STYLE[dec]}`}>
                            {DECISION_LABEL[dec]}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Right Pane: Full Editorial Preview + Structured Dossier + Review Actions */}
          {selectedAssociate && activeEditorial && (
            <main
              data-testid="mis-candidate-detail"
              className="lg:col-span-8 bg-white border border-[#DFDAD0] rounded-xl p-5 sm:p-6 space-y-6"
            >
              {/* Associate Title + Share Actions */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE5DC] pb-4">
                <div className="space-y-1">
                  <div className="text-xs text-[#6E6C60] flex flex-wrap items-center gap-1.5">
                    <span>{getRegionLabel(selectedAssociate.originRegionId, previewLang)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getCategoryLabel(selectedAssociate.category, previewLang)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{selectedAssociate.productSlug}</span>
                    {selectedAssociate.productSlug === 'mis-pirot-kilim' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#800020] font-medium">
                          Exclusive kilim entry across Serbia
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="font-serif text-2xl font-bold text-[#2D3025]">
                    {activeEditorial.productName}
                  </h2>
                  <p className="text-sm font-medium text-[#45433A]">
                    {selectedAssociate.associate.legalOrBrandName} —{' '}
                    {selectedAssociate.associate.originPlace}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="mis-copy-sheet-sr"
                    onClick={() => handleCopyPartnerSheet('sr')}
                    className="min-h-[44px] px-4 rounded-lg bg-[#800020] hover:bg-[#6A001A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Copy size={14} />
                    <span>Copy Partner Email (SR)</span>
                  </button>
                  <button
                    type="button"
                    data-testid="mis-copy-sheet-en"
                    onClick={() => handleCopyPartnerSheet('en')}
                    className="min-h-[44px] px-3.5 rounded-lg border border-[#D4CEC2] bg-white hover:bg-[#F3EFE6] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Copy size={14} />
                    <span>Copy (EN)</span>
                  </button>
                </div>
              </div>

              {/* Visitor Presentation Preview (Honest Media Hold + Editorial Copy) */}
              <section className="space-y-4 border-b border-[#EAE5DC] pb-6">
                <div className="flex items-center justify-between text-xs text-[#6E6C60]">
                  <span className="font-semibold text-[#2D3025]">
                    Visitor Card Preview ({previewLang.toUpperCase()})
                  </span>
                  <span>Unpublished draft · Human-only media authority (Principle 40)</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                  <div className="md:col-span-5 rounded-xl bg-[#F4F1EA] border border-[#E2DDD2] p-5 flex flex-col justify-between min-h-[180px]">
                    <div className="text-xs font-mono text-[#6E6C60]">
                      Photo Slot · Pending Partner Approval
                    </div>
                    <div className="space-y-1 my-4">
                      <p className="font-serif text-lg font-semibold text-[#2D3025]">
                        {activeEditorial.productName}
                      </p>
                      <p className="text-xs text-[#5B584E]">
                        {selectedAssociate.associate.originPlace}
                      </p>
                    </div>
                    <p className="text-[11px] text-[#6E6C60] leading-relaxed">
                      No scraped or placeholder image is shown. Original photography will be added
                      only after written authorization from {selectedAssociate.associate.legalOrBrandName}.
                    </p>
                  </div>

                  <div className="md:col-span-7 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-[#6E6C60]">Editorial lead</p>
                      <p className="text-base font-medium text-[#2D3025] mt-0.5 leading-snug">
                        {activeEditorial.editorialLead}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-[#6E6C60]">Editorial story</p>
                      <p className="text-sm text-[#3E3C35] mt-0.5 leading-relaxed">
                        {activeEditorial.editorialStory}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-[#6E6C60]">
                        Partner Passport draft (“Allow me to introduce myself”)
                      </p>
                      <p className="text-sm italic text-[#2D3025] mt-0.5 leading-relaxed">
                        “{activeEditorial.partnerIntroDraft}”
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-[#6E6C60]">Selection rationale</p>
                      <p className="text-xs text-[#5B584E] mt-0.5 leading-relaxed">
                        {selectedAssociate.selectionRationale}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Structured Associate Details & Belgrade Viewing/Sales */}
              <section className="space-y-4 border-b border-[#EAE5DC] pb-6">
                <h3 className="text-sm font-semibold text-[#2D3025]">
                  Associate &amp; Practical Details
                </h3>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-[#6E6C60]">Made in Serbia V1 roles</dt>
                    <dd className="text-[#2D3025] font-medium mt-0.5">
                      {selectedAssociate.associate.v1Roles
                        .map((r) => ROLE_LABELS[r]?.[previewLang] || r)
                        .join(' · ')}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs text-[#6E6C60]">Visit policy &amp; venue type</dt>
                    <dd className="text-[#2D3025] font-medium mt-0.5">
                      {VISIT_POLICY_LABELS[selectedAssociate.associate.visitPolicy]?.[previewLang] ||
                        selectedAssociate.associate.visitPolicy}{' '}
                      · {selectedAssociate.associate.venueType.replace('_', ' ')}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs text-[#6E6C60]">Public address</dt>
                    <dd
                      className={`mt-0.5 flex items-start gap-1.5 ${
                        hasToConfirmMarker(selectedAssociate.associate.publicAddress)
                          ? 'text-[#9A4B00] font-medium'
                          : 'text-[#2D3025]'
                      }`}
                    >
                      <MapPin size={14} className="shrink-0 mt-0.5 text-[#6E6C60]" />
                      <span>{selectedAssociate.associate.publicAddress}</span>
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs text-[#6E6C60]">Languages listed</dt>
                    <dd className="text-[#2D3025] font-medium mt-0.5 uppercase font-mono text-xs">
                      {selectedAssociate.associate.languagesSpoken.join(' · ')}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs text-[#6E6C60]">Opening / visiting hours</dt>
                    <dd
                      className={`mt-0.5 ${
                        hasToConfirmMarker(selectedAssociate.associate.openingHours)
                          ? 'text-[#9A4B00] font-medium'
                          : 'text-[#2D3025]'
                      }`}
                    >
                      {selectedAssociate.associate.openingHours}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs text-[#6E6C60]">Advance notice window</dt>
                    <dd
                      className={`mt-0.5 ${
                        hasToConfirmMarker(selectedAssociate.associate.noticeWindow)
                          ? 'text-[#9A4B00] font-medium'
                          : 'text-[#2D3025]'
                      }`}
                    >
                      {selectedAssociate.associate.noticeWindow}
                    </dd>
                  </div>

                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#6E6C60]">Public contact &amp; website</dt>
                    <dd className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#2D3025]">
                      {selectedAssociate.associate.publicWebsite ? (
                        <a
                          href={selectedAssociate.associate.publicWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#800020] hover:underline font-medium"
                        >
                          <span>{selectedAssociate.associate.publicWebsite}</span>
                          <ExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="text-[#9A4B00]">No official website listed</span>
                      )}
                      {selectedAssociate.associate.publicEmail && (
                        <span className="inline-flex items-center gap-1">
                          <Mail size={12} className="text-[#6E6C60]" />
                          <span>{selectedAssociate.associate.publicEmail}</span>
                        </span>
                      )}
                      {selectedAssociate.associate.publicPhone ? (
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Phone size={12} className="text-[#6E6C60]" />
                          <span>{selectedAssociate.associate.publicPhone}</span>
                        </span>
                      ) : (
                        <span className="text-[#9A4B00]">Phone pending confirmation</span>
                      )}
                    </dd>
                  </div>
                </dl>

                {(selectedAssociate.associate.belgradeSalesOrViewingPartner.name ||
                  selectedAssociate.associate.belgradeSalesOrViewingPartner.notes) && (
                  <div className="rounded-lg bg-[#FAF9F5] border border-[#E5E0D6] p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-[#2D3025]">
                      Belgrade Sales / Viewing Partner
                    </p>
                    {selectedAssociate.associate.belgradeSalesOrViewingPartner.name && (
                      <p className="text-sm font-semibold text-[#2D3025]">
                        {selectedAssociate.associate.belgradeSalesOrViewingPartner.name}
                        {selectedAssociate.associate.belgradeSalesOrViewingPartner.contactPerson
                          ? ` · ${selectedAssociate.associate.belgradeSalesOrViewingPartner.contactPerson}`
                          : ''}
                      </p>
                    )}
                    {selectedAssociate.associate.belgradeSalesOrViewingPartner.website && (
                      <a
                        href={selectedAssociate.associate.belgradeSalesOrViewingPartner.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#800020] hover:underline font-medium"
                      >
                        <span>
                          {selectedAssociate.associate.belgradeSalesOrViewingPartner.website}
                        </span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                    {selectedAssociate.associate.belgradeSalesOrViewingPartner.notes && (
                      <p className="text-xs text-[#45433A] leading-relaxed">
                        {selectedAssociate.associate.belgradeSalesOrViewingPartner.notes}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div>
                    <p className="text-xs font-semibold text-[#6E6C60]">
                      Practical visitor notes ({previewLang.toUpperCase()})
                    </p>
                    <p className="text-xs sm:text-sm text-[#3E3C35] mt-1 leading-relaxed">
                      {activeEditorial.practicalVisitorNotes}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#6E6C60]">
                      Travel &amp; baggage note ({selectedAssociate.travelGuidance.kind.replace('_', ' ')})
                    </p>
                    <p className="text-xs sm:text-sm text-[#3E3C35] mt-1 leading-relaxed">
                      {selectedAssociate.travelGuidance[previewLang]}
                    </p>
                  </div>
                </div>
              </section>

              {/* Fields to Confirm + Verified Sources */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-5 border-b border-[#EAE5DC] pb-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9A4B00]">
                    <AlertTriangle size={14} />
                    <span className="tabular-nums">
                      Items to confirm with associate ({selectedAssociate.fieldsToConfirm.length})
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#4A3210]">
                    {selectedAssociate.fieldsToConfirm.map((field) => (
                      <li key={field} className="leading-snug">
                        • {getConfirmFieldLabel(field, previewLang)}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#2D3025] tabular-nums">
                    Verified public sources ({selectedAssociate.verifiedSources.length})
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    {selectedAssociate.verifiedSources.map((url) => (
                      <li key={url} className="truncate">
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#5B584E] hover:text-[#800020] hover:underline max-w-full truncate"
                        >
                          <ExternalLink size={11} className="shrink-0" />
                          <span className="truncate">{url}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* Creator Decision & Local Correction Notes */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#2D3025]">
                    Creator Review Status (Local Only — Does Not Publish)
                  </h3>
                  <span className="text-xs text-[#6E6C60]">
                    Saved locally in your browser until you authorize release
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {DECISION_OPTIONS.map((opt) => {
                    const active = currentReview.decision === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`mis-decision-${opt.id}`}
                        onClick={() =>
                          updateAssociateReview(selectedAssociate.productSlug, {
                            decision: opt.id,
                          })
                        }
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#2D3025] text-white'
                            : 'bg-white border border-[#D4CEC2] text-[#45433A] hover:border-[#800020]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="mis-creator-review-note"
                    className="block text-xs font-medium text-[#5B584E]"
                  >
                    Corrections, associate reply notes, or modifications to apply before release
                  </label>
                  <textarea
                    id="mis-creator-review-note"
                    rows={3}
                    value={currentReview.note}
                    onChange={(e) =>
                      updateAssociateReview(selectedAssociate.productSlug, {
                        note: e.target.value,
                      })
                    }
                    placeholder="Add associate feedback, corrected hours, English availability, or photo approval notes..."
                    className="w-full rounded-lg border border-[#D4CEC2] bg-[#FAF9F5] px-3 py-2 text-sm text-[#2D3025] placeholder:text-[#8A877B] focus:outline-none focus:bg-white focus:border-[#800020]"
                  />
                </div>
              </section>
            </main>
          )}
        </div>
      </div>

      {/* Selectable-Text Clipboard Fallback Modal */}
      {fallbackModal && (
        <div
          data-testid="mis-review-clipboard-fallback"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#DFDAD0] rounded-xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#2D3025]">{fallbackModal.title}</h3>
              <button
                type="button"
                onClick={() => setFallbackModal(null)}
                aria-label="Close"
                className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-[#F3EFE6] inline-flex items-center justify-center text-[#45433A] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[#5B584E]">
              Clipboard access is restricted in this browser frame. Select all and copy the text
              below:
            </p>
            <textarea
              readOnly
              rows={14}
              value={fallbackModal.content}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-[#D4CEC2] bg-[#FAF9F5] p-3 font-mono text-xs text-[#2D3025]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setFallbackModal(null)}
                className="min-h-[42px] px-4 rounded-lg bg-[#2D3025] text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
