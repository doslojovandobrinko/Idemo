/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO ONE-SCREEN CREATOR DECISION CARD
 * Minimal-burden, 3-second comprehension review card for Partner Recommendation Proposals.
 * Enforces Principle 40 (Human-Only Media Approval), Draft-First Publication Governance,
 * and Advisory-Only Agent 007 Editorial Polish before Curator draft approval.
 */

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Image as ImageIcon,
  MapPin,
  ShieldCheck,
  RotateCcw,
  Lock,
  Sparkles,
  Cloud,
  HardDrive,
  Award,
  XCircle,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  PartnerRecommendationProposal,
  CreatorProposalDecision,
  evaluateProposalCreatorReadiness,
} from '../../lib/partnerProposalService';
import {
  Agent007PolishedProposalDraft,
  runAgent007ProposalPolish,
} from '../../lib/partnerProposalPolish';

const QUICK_RETURN_REASONS = [
  'Needs clearer photo',
  'Refine editorial tone',
  'Verify location & hours',
  'Too similar to existing spot',
] as const;

interface CreatorDecisionCardProps {
  proposal: PartnerRecommendationProposal;
  isSubmitting?: boolean;
  onDecide: (
    proposal: PartnerRecommendationProposal,
    decision: CreatorProposalDecision,
    options: {
      note?: string;
      approvedImageUrl?: string;
      polishedDraft?: Agent007PolishedProposalDraft | null;
    }
  ) => Promise<void> | void;
}

export const CreatorDecisionCard: React.FC<CreatorDecisionCardProps> = ({
  proposal,
  isSubmitting = false,
  onDecide,
}) => {
  const [selectedImageUrl, setSelectedImageUrl] = useState<string>('');
  const [showReturnReasons, setShowReturnReasons] = useState<boolean>(false);

  // Agent 007 Editorial Polish state (advisory until Curator clicks Approve)
  const [isPolishing, setIsPolishing] = useState<boolean>(false);
  const [polishError, setPolishError] = useState<string | null>(null);
  const [polishedDraft, setPolishedDraft] = useState<Agent007PolishedProposalDraft | null>(null);
  const [usePolishedCopy, setUsePolishedCopy] = useState<boolean>(true);
  const [showOriginalComparison, setShowOriginalComparison] = useState<boolean>(false);

  const readiness = evaluateProposalCreatorReadiness(proposal);
  const isPackage = proposal.proposalType === 'PACKAGE';
  const isApproved = proposal.status === 'CURATOR_APPROVED';
  const isRejected = proposal.status === 'CURATOR_REJECTED';
  const isReturned = proposal.status === 'RECONSIDERATION_REQUESTED';
  const isResolved = isApproved || isRejected;

  // Assemble candidate images for explicit human selection (Principle 40)
  const candidateImages: { label: string; url: string; isCollage: boolean }[] = [];
  if (proposal.collageImageUrl) {
    candidateImages.push({ label: 'Collage', url: proposal.collageImageUrl, isCollage: true });
  }
  if (proposal.images && proposal.images.length > 0) {
    proposal.images.forEach((img, idx) => {
      if (img && !candidateImages.some((c) => c.url === img)) {
        candidateImages.push({ label: `Photo #${idx + 1}`, url: img, isCollage: false });
      }
    });
  }
  if (proposal.imageUrl && !candidateImages.some((c) => c.url === proposal.imageUrl)) {
    candidateImages.push({ label: 'Attached Photo', url: proposal.imageUrl, isCollage: false });
  }

  const activeImageUrl = selectedImageUrl || candidateImages[0]?.url || '';
  const hasActivePolish = Boolean(polishedDraft && usePolishedCopy);

  const handleRunEditorialPolish = async () => {
    if (isPolishing || isSubmitting || isResolved) return;
    setIsPolishing(true);
    setPolishError(null);
    try {
      const result = await runAgent007ProposalPolish(proposal, activeImageUrl || undefined);
      setPolishedDraft(result);
      setUsePolishedCopy(true);
    } catch (err: any) {
      setPolishError(err?.message || 'Agent 007 editorial polish failed. Original partner text is preserved.');
    } finally {
      setIsPolishing(false);
    }
  };

  const updatePolishedField = (
    field: 'title' | 'shortDescription' | 'longDescription' | 'insiderTip',
    value: string
  ) => {
    setPolishedDraft((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  return (
    <article
      data-testid={`creator-decision-card-${proposal.id}`}
      className="bg-white border border-[#E5E3DB] rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between font-sans"
    >
      {/* 1. Visitor Card Preview Strip */}
      <div>
        <div className="relative aspect-[16/9] bg-[#23251E] overflow-hidden">
          {activeImageUrl ? (
            <img
              src={activeImageUrl}
              alt={hasActivePolish ? polishedDraft!.title : proposal.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-white/60 gap-1.5">
              <ImageIcon size={24} />
              <span className="font-mono text-[10px] uppercase tracking-wider">No Photo Attached</span>
            </div>
          )}

          {/* Top Status & Readiness Pills */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider ${
                  isPackage
                    ? 'bg-[#23251E]/90 text-[#C5A059] border border-[#C5A059]/40'
                    : 'bg-white/95 text-[#23251E]'
                }`}
              >
                {isPackage ? 'Partner Package' : 'Partner Spot'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 ${
                  proposal.syncedToSupabase
                    ? 'bg-emerald-950/85 text-emerald-200'
                    : 'bg-amber-950/85 text-amber-200'
                }`}
                title={proposal.syncedToSupabase ? 'Stored in Supabase SSOT' : 'Local preview cache'}
              >
                {proposal.syncedToSupabase ? <Cloud size={10} /> : <HardDrive size={10} />}
                <span>{proposal.syncedToSupabase ? 'Supabase' : 'Local'}</span>
              </span>
              {hasActivePolish && (
                <span
                  data-testid={`polished-preview-pill-${proposal.id}`}
                  className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-[#C5A059] text-[#23251E] flex items-center gap-1"
                >
                  <Sparkles size={10} />
                  <span>007 Polished</span>
                </span>
              )}
            </div>

            {isApproved ? (
              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase bg-emerald-600 text-white flex items-center gap-1">
                <CheckCircle2 size={11} /> Approved
              </span>
            ) : isRejected ? (
              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase bg-[#800020] text-white flex items-center gap-1">
                <Lock size={11} /> Rejected & Locked
              </span>
            ) : isReturned ? (
              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase bg-amber-600 text-white">
                Returned
              </span>
            ) : readiness.isCreatorReady ? (
              <span
                data-testid="creator-ready-badge"
                className="px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase bg-emerald-700 text-white flex items-center gap-1"
              >
                <Sparkles size={11} /> Ready ({readiness.passedCount}/{readiness.totalCount})
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                <AlertTriangle size={11} /> Prep ({readiness.passedCount}/{readiness.totalCount})
              </span>
            )}
          </div>

          {/* Visitor Preview Caption */}
          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3.5 pt-8 text-white">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-white/80">
              <span>{proposal.category}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={10} /> {hasActivePolish ? polishedDraft!.location : proposal.location || 'Serbia'}
              </span>
            </div>
            <h4 className="font-serif text-lg font-bold leading-snug text-white mt-0.5">
              {hasActivePolish ? polishedDraft!.title : proposal.title}
            </h4>
          </div>
        </div>

        {/* 2. Compact Body + Verification Strip */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono text-[#8C8A7D]">
            <span className="inline-flex items-center gap-1.5 flex-wrap">
              <span>
                By <strong className="text-[#23251E]">{proposal.partnerCode}</strong> ({proposal.partnerName})
              </span>
              {proposal.proposalType !== 'ASSIGNMENT' && (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10px] font-bold"
                  title="Approving automatically links and strictly locks this proprietary recommendation/package to the proposing partner only."
                >
                  <Lock size={10} />
                  <span>Exclusive to {proposal.partnerCode}</span>
                </span>
              )}
            </span>
            {proposal.agent007Evaluation?.suitabilityScore !== undefined && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FAF9F5] border border-[#E5E3DB] text-[#23251E] font-bold">
                <Award size={11} className="text-[#C5A059]" />
                {proposal.agent007Evaluation.suitabilityScore}/100
              </span>
            )}
          </div>

          <p className="text-[13px] text-[#3F4236] leading-relaxed line-clamp-3">
            {hasActivePolish ? polishedDraft!.shortDescription : proposal.description}
          </p>

          {isPackage && (proposal.routeStops?.length || proposal.durationBucket) && (
            <div className="px-3 py-2 bg-[#FAF9F5] border border-[#E5E3DB] rounded-xl text-[11px] font-mono text-[#3F4236] space-y-0.5">
              <div className="font-bold text-[#23251E]">
                Duration: {proposal.durationBucket || 'Half-Day'}
                {proposal.targetVibe ? ` • Vibe: ${proposal.targetVibe}` : ''}
              </div>
              {proposal.routeStops && proposal.routeStops.length > 0 && (
                <div className="truncate">Stops: {proposal.routeStops.join(' → ')}</div>
              )}
            </div>
          )}

          {/* 5-Check Automated Verification Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1">
            {readiness.checks.map((chk) => (
              <div
                key={chk.key}
                title={chk.detail}
                className={`px-2 py-1.5 rounded-lg border text-[10px] font-mono flex items-center gap-1 truncate ${
                  chk.passed
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50/80 border-amber-200 text-amber-900'
                }`}
              >
                {chk.passed ? (
                  <CheckCircle2 size={11} className="text-emerald-700 shrink-0" />
                ) : (
                  <AlertTriangle size={11} className="text-amber-700 shrink-0" />
                )}
                <span className="truncate font-semibold">{chk.label}</span>
              </div>
            ))}
          </div>

          {/* Dedicated Agent 007 Editorial Polish Error Banner */}
          {polishError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] font-mono text-red-900 flex items-start gap-2">
              <AlertTriangle size={13} className="text-red-600 shrink-0 mt-0.5" />
              <span>{polishError}</span>
            </div>
          )}

          {/* Agent 007 Editorial Polish Advisory Review Panel (Curator-editable before approval) */}
          {polishedDraft && !isResolved && (
            <div
              data-testid={`agent-007-polish-preview-${proposal.id}`}
              className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#C5A059]/60 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Sparkles size={13} className="text-[#800020]" />
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#23251E]">
                      Agent 007 Editorial Polish (Advisory Draft)
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold uppercase ${
                        polishedDraft.executionMode === 'GEMINI_GROUNDED'
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {polishedDraft.executionMode === 'GEMINI_GROUNDED'
                        ? 'Gemini Grounded'
                        : 'Deterministic Fallback'}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-[#5C5A4D]">
                    Evidence: {polishedDraft.verifiedCount} Verified · {polishedDraft.supportedCount} Supported ·{' '}
                    {polishedDraft.unresolvedCount} Unresolved · Languages:{' '}
                    {polishedDraft.languagesReady.map((l) => l.toUpperCase()).join(', ')}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isPolishing || isSubmitting}
                    onClick={handleRunEditorialPolish}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#F3F1ED] border border-[#D5D3C8] text-[#23251E] font-mono text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Re-run Agent 007 editorial polish"
                  >
                    <RefreshCw size={11} className={isPolishing ? 'animate-spin' : ''} />
                    <span>Re-run</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPolishing || isSubmitting}
                    onClick={() => {
                      setPolishedDraft(null);
                      setUsePolishedCopy(false);
                      setShowOriginalComparison(false);
                    }}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white hover:bg-[#FFF5F5] border border-[#800020]/30 text-[#800020] font-mono text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Discard Agent 007 polish and revert to partner text"
                  >
                    <Trash2 size={11} />
                    <span>Discard</span>
                  </button>
                </div>
              </div>

              {polishedDraft.quotaExceeded && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[10.5px] font-mono text-amber-900">
                  Gemini quota temporarily reached — showing conservative deterministic polish. You may edit fields below or re-run later.
                </div>
              )}

              {/* Editable Curator Review Fields */}
              <div className="space-y-2.5">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider font-bold text-[#5C5A4D] mb-1">
                    Polished Editorial Title
                  </label>
                  <input
                    type="text"
                    value={polishedDraft.title}
                    onChange={(e) => updatePolishedField('title', e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#D5D3C8] text-xs font-serif font-bold text-[#23251E] focus:outline-none focus:border-[#800020]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider font-bold text-[#5C5A4D] mb-1">
                    Short Editorial Summary (Card Copy)
                  </label>
                  <textarea
                    rows={2}
                    value={polishedDraft.shortDescription}
                    onChange={(e) => updatePolishedField('shortDescription', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#D5D3C8] text-xs text-[#23251E] leading-relaxed focus:outline-none focus:border-[#800020]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider font-bold text-[#5C5A4D] mb-1">
                    Full Editorial Narrative (Detail View)
                  </label>
                  <textarea
                    rows={3}
                    value={polishedDraft.longDescription}
                    onChange={(e) => updatePolishedField('longDescription', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#D5D3C8] text-xs text-[#23251E] leading-relaxed focus:outline-none focus:border-[#800020]"
                  />
                </div>

                {polishedDraft.insiderTip && (
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider font-bold text-[#5C5A4D] mb-1">
                      Curator Insider Tip
                    </label>
                    <input
                      type="text"
                      value={polishedDraft.insiderTip}
                      onChange={(e) => updatePolishedField('insiderTip', e.target.value)}
                      className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#D5D3C8] text-xs text-[#23251E] focus:outline-none focus:border-[#800020]"
                    />
                  </div>
                )}
              </div>

              {/* Optional Partner Original Comparison Toggle */}
              <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-[#E5E3DB]">
                <label className="inline-flex items-center gap-2 text-[11px] font-mono font-bold text-[#23251E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={usePolishedCopy}
                    onChange={(e) => setUsePolishedCopy(e.target.checked)}
                    className="rounded border-[#800020] text-[#800020] focus:ring-[#800020]"
                  />
                  <span>Apply polished copy on Approve Draft</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowOriginalComparison((prev) => !prev)}
                  className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#800020] hover:underline cursor-pointer"
                >
                  {showOriginalComparison ? 'Hide Partner Original' : 'Compare Partner Original'}
                </button>
              </div>

              {showOriginalComparison && (
                <div className="p-2.5 rounded-xl bg-white border border-[#E5E3DB] text-[11px] space-y-1 text-[#5C5A4D]">
                  <span className="font-mono text-[9.5px] uppercase font-bold text-[#8C8A7D] block">
                    Original Partner Submission ({proposal.partnerCode})
                  </span>
                  <div className="font-serif font-bold text-[#23251E]">{proposal.title}</div>
                  <p className="leading-relaxed whitespace-pre-line">{proposal.description}</p>
                </div>
              )}

              <p className="font-mono text-[9.5px] text-[#5C5A4D] flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-[#C5A059] shrink-0" />
                <span>
                  Human-approved photo preserved (Principle 40). Draft stays unpublished until final Curator approval.
                </span>
              </p>
            </div>
          )}

          {/* Principle 40: Human-Only Canonical Image Selection when >1 candidate photo */}
          {candidateImages.length > 1 && !isResolved && (
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-[#8C8A7D]">
                <span className="font-bold uppercase tracking-wider text-[#23251E] inline-flex items-center gap-1">
                  <ShieldCheck size={12} className="text-[#C5A059]" />
                  Select Canonical Photo (Human Approval)
                </span>
                <span>{candidateImages.length} options</span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                {candidateImages.map((c, idx) => {
                  const isSelected = activeImageUrl === c.url;
                  return (
                    <button
                      key={`${c.url}-${idx}`}
                      type="button"
                      onClick={() => setSelectedImageUrl(c.url)}
                      className={`relative rounded-lg overflow-hidden aspect-[4/3] border-2 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#800020] ring-2 ring-[#800020]/30'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                      title={c.label}
                    >
                      <img src={c.url} alt={c.label} className="w-full h-full object-cover" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {proposal.curatorNote && (
            <div className="px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] text-[11px] font-mono text-[#5C5A4D]">
              <strong>Note:</strong> {proposal.curatorNote}
            </div>
          )}
        </div>
      </div>

      {/* 3. One-Tap Creator Decision Footer (Min 44px Touch Targets) */}
      <div className="p-4 pt-3 border-t border-[#E5E3DB]/70 bg-[#FAF9F5]/60 space-y-2.5">
        {!isResolved ? (
          <>
            {/* Dedicated Agent 007 Editorial Polish Action */}
            <button
              type="button"
              data-testid={`creator-polish-btn-${proposal.id}`}
              disabled={isPolishing || isSubmitting}
              onClick={handleRunEditorialPolish}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F3EFE4] border border-[#C5A059] text-[#23251E] font-mono text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {isPolishing ? (
                <>
                  <Loader2 size={14} className="animate-spin text-[#800020]" />
                  <span>Agent 007 Polishing to IDEMO Standard...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} className="text-[#800020]" />
                  <span>
                    {polishedDraft ? 'Re-run Agent 007 Editorial Polish' : 'Agent 007 Editorial Polish'}
                  </span>
                </>
              )}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                data-testid={`creator-approve-btn-${proposal.id}`}
                disabled={isSubmitting || isPolishing}
                onClick={() =>
                  onDecide(proposal, 'curator_approved', {
                    approvedImageUrl: activeImageUrl || undefined,
                    polishedDraft: hasActivePolish ? polishedDraft : null,
                  })
                }
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#23251E] hover:bg-[#161812] text-[#FAF9F5] font-mono text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 size={14} className="text-[#C5A059]" />
                <span>{hasActivePolish ? 'Approve Polished Draft' : 'Approve Draft'}</span>
              </button>

              <button
                type="button"
                data-testid={`creator-return-toggle-${proposal.id}`}
                disabled={isSubmitting || isPolishing}
                onClick={() => setShowReturnReasons((prev) => !prev)}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F3F1ED] border border-[#D5D3C8] text-[#23251E] font-mono text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <RotateCcw size={13} />
                <span>Send Back</span>
              </button>

              <button
                type="button"
                data-testid={`creator-reject-btn-${proposal.id}`}
                disabled={isSubmitting || isPolishing}
                onClick={() =>
                  onDecide(proposal, 'curator_rejected', {
                    note: 'Rejected & locked by Creator',
                  })
                }
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FFF5F5] border border-[#800020]/30 text-[#800020] font-mono text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <XCircle size={13} />
                <span>Reject & Lock</span>
              </button>
            </div>

            {/* 1-Tap Return Reason Chips */}
            {showReturnReasons && (
              <div className="p-2.5 bg-white border border-[#E5E3DB] rounded-xl space-y-2">
                <span className="block text-[10px] font-mono uppercase tracking-wider font-bold text-[#8C8A7D]">
                  1-Tap Return Reason:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_RETURN_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setShowReturnReasons(false);
                        onDecide(proposal, 'reconsideration_requested', { note: reason });
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#FAF9F5] hover:bg-[#23251E] hover:text-white border border-[#E5E3DB] text-[11px] font-mono font-medium text-[#23251E] transition-colors cursor-pointer"
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            <span className={isApproved ? 'text-emerald-800 font-bold' : 'text-[#800020] font-bold'}>
              {isApproved
                ? `Approved — draft created & strictly locked to ${proposal.partnerCode} only (awaiting publication)`
                : 'Rejected & locked against AI re-proposal'}
            </span>
            {(proposal.linkedRecommendationId || proposal.linkedWorkItemId) && (
              <span className="text-[10px] text-[#8C8A7D] shrink-0">
                Draft: {(proposal.linkedRecommendationId || proposal.linkedWorkItemId || '').slice(0, 8)}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
