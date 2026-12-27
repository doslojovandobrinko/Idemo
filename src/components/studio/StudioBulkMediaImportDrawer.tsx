import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderArchive,
  Image as ImageIcon,
  Lock,
  ShieldCheck,
  Upload,
  X,
  XCircle,
  Loader2,
  Eye,
} from 'lucide-react';
import { Recommendation } from '../../types';
import { getSupabaseClient } from '../../lib/supabaseClient';
import {
  CountryPersistedReadinessSummary,
  triggerBrowserTextDownload,
} from '../../lib/countryOnboardingSelfService';
import {
  BulkMediaRecommendationBundle,
  BulkMediaZipInspectionResult,
  CommitRecommendationMediaResult,
  PersistedRecMediaSnapshot,
  buildCountryMediaManifestTemplate,
  commitApprovedRecommendationMediaViaSupabase,
  computeMediaProgressSummary,
  inspectCountryMediaZip,
  loadCountryMediaSnapshots,
  revokeBulkMediaInspectionUrls,
} from '../../lib/bulkCountryMediaImport';

interface StudioBulkMediaImportDrawerProps {
  activeCountryCode: string;
  activeCountryName: string;
  countryRecommendations: Recommendation[];
  readinessSummary: CountryPersistedReadinessSummary | null;
  approvingHumanLabel: string;
  isCreator?: boolean;
  canApproveMedia?: boolean;
  onClose: () => void;
  onMediaCommitted: (committedCount: number) => Promise<void> | void;
}

export function StudioBulkMediaImportDrawer({
  activeCountryCode,
  activeCountryName,
  countryRecommendations,
  readinessSummary,
  approvingHumanLabel,
  isCreator = false,
  canApproveMedia = false,
  onClose,
  onMediaCommitted,
}: StudioBulkMediaImportDrawerProps) {
  const effectiveCanApproveMedia = Boolean(canApproveMedia || isCreator);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [snapshots, setSnapshots] = useState<Map<string, PersistedRecMediaSnapshot>>(new Map());
  const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);
  const [isInspectingZip, setIsInspectingZip] = useState(false);
  const [inspection, setInspection] = useState<BulkMediaZipInspectionResult | null>(null);

  // Explicit human review decisions (per recommendation ID)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(new Set());
  const [committedResults, setCommittedResults] = useState<Record<string, CommitRecommendationMediaResult>>({});
  const [humanBatchConfirmed, setHumanBatchConfirmed] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitProgressLabel, setCommitProgressLabel] = useState('');
  const [batchFeedback, setBatchFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);
  const [showMissingList, setShowMissingList] = useState(false);

  // Load authoritative snapshots for active country on mount / country change
  useEffect(() => {
    let cancelled = false;
    setIsLoadingSnapshots(true);
    void loadCountryMediaSnapshots(
      getSupabaseClient(),
      activeCountryCode,
      countryRecommendations
    ).then((map) => {
      if (!cancelled) {
        setSnapshots(map);
        setIsLoadingSnapshots(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeCountryCode, countryRecommendations]);

  // Reset inspection & revoke blob URLs when country changes or drawer unmounts
  useEffect(() => {
    return () => {
      revokeBulkMediaInspectionUrls(inspection);
    };
  }, [inspection]);

  useEffect(() => {
    setInspection((prev) => {
      revokeBulkMediaInspectionUrls(prev);
      return null;
    });
    setSelectedIds(new Set());
    setRejectedIds(new Set());
    setCommittedResults({});
    setHumanBatchConfirmed(false);
    setBatchFeedback(null);
  }, [activeCountryCode]);

  const progress = useMemo(
    () => computeMediaProgressSummary(readinessSummary, snapshots),
    [readinessSummary, snapshots]
  );

  const progressPct = useMemo(() => {
    const req = Math.max(1, progress.requiredCount);
    return Math.min(100, Math.round((progress.approvedCount / req) * 100));
  }, [progress.approvedCount, progress.requiredCount]);

  // Eligible bundles that haven't been rejected or already committed in this session
  const eligiblePendingBundles = useMemo(() => {
    if (!inspection?.ok) return [];
    return inspection.bundles.filter(
      (b) =>
        b.status === 'ready_for_review' &&
        !rejectedIds.has(b.recommendationId) &&
        !committedResults[b.recommendationId]?.success
    );
  }, [inspection, rejectedIds, committedResults]);

  const selectedEligibleBundles = useMemo(
    () => eligiblePendingBundles.filter((b) => selectedIds.has(b.recommendationId)),
    [eligiblePendingBundles, selectedIds]
  );

  const handleSelectZipFile = async (file?: File | null) => {
    if (!file) return;
    setIsInspectingZip(true);
    setBatchFeedback(null);
    setSelectedIds(new Set());
    setRejectedIds(new Set());
    setCommittedResults({});
    setHumanBatchConfirmed(false);

    try {
      // Refresh authoritative snapshots right before matching so already-approved state is never stale
      const freshSnapshots = await loadCountryMediaSnapshots(
        getSupabaseClient(),
        activeCountryCode,
        countryRecommendations
      );
      setSnapshots(freshSnapshots);

      const buffer = await file.arrayBuffer();
      const result = await inspectCountryMediaZip({
        archiveBytes: new Uint8Array(buffer),
        archiveName: file.name,
        targetCountryCode: activeCountryCode,
        countrySnapshots: freshSnapshots,
      });

      setInspection((prev) => {
        revokeBulkMediaInspectionUrls(prev);
        return result;
      });
    } catch (err: any) {
      setBatchFeedback({
        type: 'error',
        message: err?.message || 'Failed to read the selected ZIP file.',
      });
    } finally {
      setIsInspectingZip(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDownloadManifestTemplate = () => {
    const recList = Array.from(snapshots.values()).map((s) => ({
      sourceId: s.sourceId,
      title: s.title,
      alreadyApproved: s.alreadyApproved,
    }));
    const template = buildCountryMediaManifestTemplate(
      activeCountryCode,
      activeCountryName,
      recList
    );
    triggerBrowserTextDownload(
      `IDEMO_${activeCountryCode}_media_manifest_template.json`,
      JSON.stringify(template, null, 2)
    );
  };

  const toggleSelectId = (recId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(recId)) next.delete(recId);
      else next.add(recId);
      return next;
    });
  };

  const handleToggleReject = (recId: string) => {
    setRejectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(recId)) {
        next.delete(recId);
      } else {
        next.add(recId);
        setSelectedIds((sel) => {
          const updated = new Set(sel);
          updated.delete(recId);
          return updated;
        });
      }
      return next;
    });
  };

  const handleSelectAllEligible = () => {
    setSelectedIds(new Set(eligiblePendingBundles.map((b) => b.recommendationId)));
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
    setHumanBatchConfirmed(false);
  };

  const commitBundles = async (bundlesToCommit: BulkMediaRecommendationBundle[]) => {
    if (bundlesToCommit.length === 0) return;
    setIsCommitting(true);
    setBatchFeedback(null);

    const supabase = getSupabaseClient();
    let successCount = 0;
    let protectedCount = 0;
    let failedCount = 0;
    let backendPendingDetected = false;
    let lastError = '';

    for (let i = 0; i < bundlesToCommit.length; i += 1) {
      const bundle = bundlesToCommit[i];
      setCommitProgressLabel(
        `Uploading & approving ${bundle.recommendationId} (${i + 1} of ${bundlesToCommit.length})...`
      );
      const res = await commitApprovedRecommendationMediaViaSupabase({
        supabase,
        countryCode: activeCountryCode,
        bundle,
        approvingHuman: approvingHumanLabel,
      });

      setCommittedResults((prev) => ({
        ...prev,
        [bundle.recommendationId]: res,
      }));

      if (res.success) {
        successCount += 1;
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(bundle.recommendationId);
          return next;
        });
      } else if (res.skippedProtected) {
        protectedCount += 1;
      } else {
        failedCount += 1;
        lastError = res.errorMessage || res.errorCode || 'Upload failed';
        if (res.backendPending) {
          backendPendingDetected = true;
          break;
        }
      }
    }

    setCommitProgressLabel('');
    setIsCommitting(false);
    setHumanBatchConfirmed(false);

    // Refresh snapshots + parent readiness & catalog
    const updatedSnaps = await loadCountryMediaSnapshots(
      supabase,
      activeCountryCode,
      countryRecommendations
    );
    setSnapshots(updatedSnaps);

    if (successCount > 0) {
      await onMediaCommitted(successCount);
    }

    if (backendPendingDetected) {
      setBatchFeedback({
        type: 'warning',
        message:
          'Local visual review passed, but saving approved media requires the consolidated Country Onboarding Supabase migration (20261226070000) to be deployed.',
      });
    } else if (failedCount > 0) {
      setBatchFeedback({
        type: 'error',
        message: `Approved ${successCount} recommendation(s); ${failedCount} failed (${lastError}).${
          protectedCount > 0 ? ` ${protectedCount} already-approved item(s) remained protected.` : ''
        }`,
      });
    } else if (successCount > 0) {
      setBatchFeedback({
        type: 'success',
        message: `Stored and human-approved photography for ${successCount} recommendation(s) in ${activeCountryName}.${
          protectedCount > 0 ? ` ${protectedCount} already-approved item(s) remained untouched.` : ''
        }`,
      });
    }
  };

  const pendingUnmatchedCount = useMemo(
    () =>
      inspection?.unmatchedRecommendations.filter((u) => !u.alreadyApproved).length ?? 0,
    [inspection]
  );

  return (
    <div
      data-testid="bulk-media-import-drawer"
      className="pt-5 border-t border-[#E6E2D7] space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF6EC] border border-[#E5DEC9] text-[#800020] flex items-center justify-center shrink-0 mt-0.5">
            <FolderArchive size={19} />
          </div>
          <div>
            <h3 className="font-serif text-[20px] font-bold text-[#1F2119] leading-snug">
              Bulk Premium Media Import —{' '}
              {activeCountryName && activeCountryName !== activeCountryCode
                ? `${activeCountryName} (${activeCountryCode})`
                : activeCountryCode}
            </h3>
            <p className="text-xs text-[#55574B] mt-0.5">
              Upload one country-specific ZIP containing WebP photographs and{' '}
              <span className="font-mono text-[#2D3025]">media_manifest.json</span>. Visually inspect hero &amp; gallery images and explicitly approve before storing (Principle 40).
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="bulk-media-close-btn"
          onClick={onClose}
          className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5B5D51] hover:text-[#2D3025] hover:bg-[#F4F1E8] inline-flex items-center gap-1.5 self-start whitespace-nowrap shrink-0 cursor-pointer"
        >
          <X size={14} />
          <span>Close media import</span>
        </button>
      </div>

      {!effectiveCanApproveMedia && (
        <div
          data-testid="bulk-media-creator-only-notice"
          className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#E7D3A3] text-xs text-[#6B4E12] flex items-start gap-2.5"
        >
          <Lock size={15} className="shrink-0 mt-0.5 text-[#800020]" />
          <span>
            <strong>Country Media Approval Authority Required (Principle 40):</strong> You may inspect country ZIP packages and review missing photographs, but storing and approving photography requires either the verified Global Creator or {activeCountryName}’s assigned Country Super Admin.
          </span>
        </div>
      )}

      {/* Live Country Photo Readiness & Missing Photographs Bar */}
      <div
        data-testid="bulk-media-readiness-panel"
        className="rounded-xl bg-[#FAF9F5] border border-[#E2DDD0] p-4 space-y-3"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <span
                data-testid="bulk-media-progress-ratio"
                className="text-sm font-bold text-[#2D3025] tabular-nums"
              >
                Approved Hero Photos: {progress.approvedCount}/{progress.requiredCount}
              </span>
              <span className="text-xs font-medium text-[#5B5D51] tabular-nums">
                Mandatory Roots: {progress.rootsApprovedCount}/5
              </span>
              {progress.missingCount > 0 ? (
                <span className="text-xs font-semibold text-[#800020] tabular-nums">
                  {progress.missingCount} missing or pending review
                </span>
              ) : (
                <span className="text-xs font-semibold text-[#2D5A27] inline-flex items-center gap-1">
                  <ShieldCheck size={14} />
                  30/30 Mandatory Media Standard satisfied
                </span>
              )}
            </div>
            <div className="w-full max-w-md h-2 rounded-full bg-[#E8E4D8] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: progress.approvedCount >= progress.requiredCount ? '#4A6B3E' : '#800020',
                }}
              />
            </div>
          </div>

          {progress.missingItems.length > 0 && (
            <button
              type="button"
              data-testid="bulk-media-toggle-missing-btn"
              onClick={() => setShowMissingList((v) => !v)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#D8D3C6] hover:border-[#2D3025] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 self-start cursor-pointer"
            >
              <Eye size={13} />
              <span>
                {showMissingList
                  ? 'Hide missing photographs'
                  : `View ${progress.missingItems.length} missing photograph(s)`}
              </span>
            </button>
          )}
        </div>

        {showMissingList && progress.missingItems.length > 0 && (
          <div
            data-testid="bulk-media-missing-list"
            className="pt-3 border-t border-[#E6E2D7] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto"
          >
            {progress.missingItems.map((m) => (
              <div
                key={m.sourceId}
                className="px-3 py-2 rounded-lg bg-white border border-[#E5E0D5] text-xs flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-[#2D3025] flex items-center gap-1.5">
                    <span>{m.sourceId}</span>
                    {m.mandatoryRoots && (
                      <span className="text-[10px] font-sans font-bold uppercase tracking-wide text-[#8A6318]">
                        ROOTS
                      </span>
                    )}
                  </div>
                  <p className="text-[#4A4C40] truncate">{m.title}</p>
                  <p className="text-[11px] text-[#800020] mt-0.5">{m.issueSummary}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-[#DDD8CC] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            data-testid="bulk-media-zip-input"
            className="hidden"
            onChange={(e) => void handleSelectZipFile(e.target.files?.[0])}
          />
          <button
            type="button"
            data-testid="bulk-media-select-zip-btn"
            disabled={isInspectingZip || isCommitting || isLoadingSnapshots}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isInspectingZip ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Upload size={16} />
            )}
            <span>{isInspectingZip ? 'Inspecting ZIP archive...' : 'Upload country media ZIP'}</span>
          </button>

          <button
            type="button"
            data-testid="bulk-media-download-manifest-btn"
            onClick={handleDownloadManifestTemplate}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#D8D3C6] hover:border-[#2D3025] text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={14} className="text-[#5D6B3C]" />
            <span>Download media_manifest.json template</span>
          </button>
        </div>

        <p className="text-[11px] text-[#5B5D51]">
          WebP only (max 5 MB/file) · Exact ID matching ({activeCountryCode}-01, {activeCountryCode}-02) · Approved photos stay locked
        </p>
      </div>

      {/* Feedback Banner */}
      {batchFeedback && (
        <div
          data-testid="bulk-media-feedback-banner"
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-start gap-2.5 ${
            batchFeedback.type === 'success'
              ? 'bg-[#EEF4E8] border-[#C9DAB8] text-[#2D451F]'
              : batchFeedback.type === 'warning'
                ? 'bg-[#FDF6E7] border-[#E7D3A3] text-[#6B4E12]'
                : 'bg-[#FBECEC] border-[#EAC2C2] text-[#7D1821]'
          }`}
        >
          {batchFeedback.type === 'success' ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          )}
          <span>{batchFeedback.message}</span>
        </div>
      )}

      {/* Fatal ZIP Inspection Error */}
      {inspection && !inspection.ok && (
        <div
          data-testid="bulk-media-fatal-error"
          className="p-4 rounded-xl bg-[#FBECEC] border border-[#EAC2C2] space-y-1.5"
        >
          <p className="text-sm font-semibold text-[#7D1821] flex items-center gap-2">
            <AlertTriangle size={16} />
            <span>ZIP archive rejected before review</span>
          </p>
          <p className="text-xs text-[#7D1821]">{inspection.fatalError}</p>
        </div>
      )}

      {/* Visual Review Workspace */}
      {inspection && inspection.ok && (
        <div data-testid="bulk-media-review-workspace" className="space-y-4">
          {/* Archive Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6]">
              <p className="text-[11px] uppercase tracking-wider text-[#6B6D61] font-semibold">
                Ready for Review
              </p>
              <p
                data-testid="bulk-media-stat-eligible"
                className="text-xl font-bold text-[#2D3025] tabular-nums mt-0.5"
              >
                {inspection.eligibleCount}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6]">
              <p className="text-[11px] uppercase tracking-wider text-[#6B6D61] font-semibold">
                Protected (Approved)
              </p>
              <p
                data-testid="bulk-media-stat-protected"
                className="text-xl font-bold text-[#4A6B3E] tabular-nums mt-0.5"
              >
                {inspection.protectedCount}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6]">
              <p className="text-[11px] uppercase tracking-wider text-[#6B6D61] font-semibold">
                Blocked / Issues
              </p>
              <p
                data-testid="bulk-media-stat-blocked"
                className="text-xl font-bold text-[#800020] tabular-nums mt-0.5"
              >
                {inspection.blockedCount}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E4E0D6]">
              <p className="text-[11px] uppercase tracking-wider text-[#6B6D61] font-semibold">
                Unmatched Pending
              </p>
              <p
                data-testid="bulk-media-stat-unmatched"
                className="text-xl font-bold text-[#5B5D51] tabular-nums mt-0.5"
              >
                {pendingUnmatchedCount}
              </p>
            </div>
          </div>

          {/* Unlisted ZIP WebP Files Warning */}
          {inspection.unlistedZipFiles.length > 0 && (
            <div className="p-3 rounded-xl bg-[#FDF6E7] border border-[#E7D3A3] text-xs text-[#6B4E12]">
              <strong>{inspection.unlistedZipFiles.length} WebP file(s) skipped:</strong>{' '}
              {inspection.unlistedZipFiles.slice(0, 5).join(', ')}
              {inspection.unlistedZipFiles.length > 5 ? '…' : ''} — files omitted from{' '}
              <span className="font-mono">media_manifest.json</span> cannot be approved because attribution and license metadata are mandatory.
            </div>
          )}

          {/* Explicit Human-Confirmed Batch Action Bar */}
          {eligiblePendingBundles.length > 0 && (
            <div
              data-testid="bulk-media-batch-bar"
              className="p-4 rounded-xl bg-[#FAF6EC] border border-[#E5DEC9] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="bulk-media-select-all-btn"
                    disabled={isCommitting}
                    onClick={handleSelectAllEligible}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#D8D3C6] hover:border-[#2D3025] text-xs font-semibold text-[#2D3025] cursor-pointer"
                  >
                    Select all eligible ({eligiblePendingBundles.length})
                  </button>
                  {selectedIds.size > 0 && (
                    <button
                      type="button"
                      data-testid="bulk-media-clear-selection-btn"
                      disabled={isCommitting}
                      onClick={handleClearSelection}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5B5D51] hover:text-[#2D3025] cursor-pointer"
                    >
                      Clear selection
                    </button>
                  )}
                </div>

                <span className="text-xs font-semibold text-[#2D3025] tabular-nums">
                  {selectedEligibleBundles.length} selected for human-confirmed approval
                </span>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-[#E8E1CC]">
                <label className="inline-flex items-start gap-2.5 text-xs text-[#2D3025] cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="bulk-media-batch-confirm-checkbox"
                    checked={humanBatchConfirmed}
                    disabled={isCommitting || selectedEligibleBundles.length === 0}
                    onChange={(e) => setHumanBatchConfirmed(e.target.checked)}
                    className="accent-[#800020] w-4 h-4 mt-0.5 shrink-0"
                  />
                  <span>
                    I have visually inspected the selected hero and gallery photographs for{' '}
                    <strong>{activeCountryName}</strong> and confirm location accuracy, attribution, and usage rights (Principle 40).
                  </span>
                </label>

                <button
                  type="button"
                  data-testid="bulk-media-approve-selected-btn"
                  disabled={
                    isCommitting ||
                    !effectiveCanApproveMedia ||
                    selectedEligibleBundles.length === 0 ||
                    !humanBatchConfirmed
                  }
                  onClick={() => void commitBundles(selectedEligibleBundles)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#800020] hover:bg-[#6A001A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {isCommitting ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={15} />
                  )}
                  <span>
                    {isCommitting
                      ? commitProgressLabel || 'Uploading & approving...'
                      : `Approve & Upload Selected (${selectedEligibleBundles.length})`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Matched Recommendation Review Grid */}
          <div
            data-testid="bulk-media-bundles-grid"
            className="grid grid-cols-1 lg:grid-cols-2 gap-4"
          >
            {inspection.bundles.map((bundle) => {
              const committed = committedResults[bundle.recommendationId];
              const isApprovedNow = Boolean(committed?.success);
              const isRejected = rejectedIds.has(bundle.recommendationId);
              const isSelected = selectedIds.has(bundle.recommendationId);
              const isEligible =
                bundle.status === 'ready_for_review' && !isRejected && !isApprovedNow;

              return (
                <div
                  key={bundle.recommendationId}
                  data-testid={`bulk-media-bundle-${bundle.recommendationId}`}
                  className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                    isApprovedNow
                      ? 'bg-[#F4F8F0] border-[#C5D8B3]'
                      : bundle.status === 'already_approved_protected'
                        ? 'bg-[#FAF9F5] border-[#D8D3C6]'
                        : bundle.status === 'blocked'
                          ? 'bg-[#FDF6F6] border-[#EBCACA]'
                          : isRejected
                            ? 'bg-[#F7F6F2] border-[#DCD8CE] opacity-75'
                            : isSelected
                              ? 'bg-white border-[#800020] shadow-[0_2px_8px_rgba(128,0,32,0.08)]'
                              : 'bg-white border-[#DDD8CC]'
                  }`}
                >
                  {/* Card Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        data-testid={`bulk-media-checkbox-${bundle.recommendationId}`}
                        aria-label={`Select ${bundle.recommendationId} for batch approval`}
                        checked={isSelected}
                        disabled={!isEligible || isCommitting}
                        onChange={() => toggleSelectId(bundle.recommendationId)}
                        className="accent-[#800020] w-4 h-4 mt-1 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#2D3025]">
                            {bundle.recommendationId}
                          </span>
                          {bundle.mandatoryRoots && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A6318] bg-[#F7EED7] px-1.5 py-0.5 rounded">
                              ROOTS
                            </span>
                          )}
                          {bundle.gallery.length > 0 && (
                            <span className="text-[11px] font-medium text-[#5B5D51] tabular-nums">
                              Hero + {bundle.gallery.length} gallery
                            </span>
                          )}
                        </div>
                        <h4 className="font-serif text-[16px] font-bold text-[#1F2119] leading-snug truncate">
                          {bundle.title}
                        </h4>
                      </div>
                    </div>

                    {/* Status Indicator */}
                    <div className="shrink-0">
                      {isApprovedNow ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D5A27]">
                          <CheckCircle2 size={14} />
                          Approved
                        </span>
                      ) : bundle.status === 'already_approved_protected' ? (
                        <span
                          data-testid={`bulk-media-protected-${bundle.recommendationId}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A6B3E]"
                        >
                          <Lock size={13} />
                          Protected
                        </span>
                      ) : bundle.status === 'blocked' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#800020]">
                          <AlertTriangle size={13} />
                          Blocked
                        </span>
                      ) : isRejected ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B6D61]">
                          <XCircle size={13} />
                          Rejected
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-[#5B5D51]">
                          Pending Review
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Hero Visual Preview */}
                  {bundle.hero ? (
                    <div className="space-y-2">
                      <div className="relative rounded-xl overflow-hidden bg-[#EFECE3] border border-[#E4E0D6] aspect-[16/9]">
                        {bundle.hero.previewUrl ? (
                          <img
                            src={bundle.hero.previewUrl}
                            alt={bundle.hero.altTextEn}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-[#6B6D61] gap-1.5">
                            <ImageIcon size={16} />
                            <span>Preview unavailable</span>
                          </div>
                        )}
                        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 bg-[#1F2119]/80 text-white text-[11px] px-2.5 py-1 rounded-lg backdrop-blur-xs">
                          <span className="font-mono truncate">{bundle.hero.filename}</span>
                          <span className="tabular-nums shrink-0">
                            {(bundle.hero.byteSize / 1024).toFixed(1)} KB · HERO
                          </span>
                        </div>
                      </div>

                      {/* Attribution, Licensing & Provenance */}
                      <div className="rounded-xl bg-[#FAF9F5] border border-[#E6E2D7] p-2.5 text-[11px] text-[#3F4236] space-y-1">
                        <p>
                          <strong className="text-[#2D3025]">Attribution:</strong>{' '}
                          {bundle.hero.attributionText || '— Missing —'}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                          <span>
                            <strong className="text-[#2D3025]">License:</strong>{' '}
                            {bundle.hero.licenseType || '— Missing —'}
                          </span>
                          <span>
                            <strong className="text-[#2D3025]">Provenance:</strong>{' '}
                            {bundle.hero.provenanceSource || '— Missing —'}
                          </span>
                          {bundle.hero.creatorName && (
                            <span>
                              <strong className="text-[#2D3025]">Creator:</strong>{' '}
                              {bundle.hero.creatorName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-[#FAF9F5] border border-dashed border-[#D8D3C6] text-xs text-[#6B6D61]">
                      No hero photograph matched for this recommendation.
                    </div>
                  )}

                  {/* Gallery Strip Preview */}
                  {bundle.gallery.length > 0 && (
                    <div
                      data-testid={`bulk-media-gallery-${bundle.recommendationId}`}
                      className="space-y-1.5"
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6D61]">
                        Gallery Photographs ({bundle.gallery.length})
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {bundle.gallery.map((gal) => (
                          <div
                            key={gal.id}
                            className="rounded-lg overflow-hidden border border-[#E2DDD0] bg-[#FAF9F5]"
                          >
                            <div className="aspect-[4/3] bg-[#EFECE3]">
                              {gal.previewUrl ? (
                                <img
                                  src={gal.previewUrl}
                                  alt={gal.altTextEn}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] text-[#6B6D61]">
                                  No preview
                                </div>
                              )}
                            </div>
                            <div className="px-1.5 py-1 text-[10px] text-[#4A4C40]">
                              <p className="font-mono truncate">{gal.filename}</p>
                              <p className="truncate text-[#6B6D61]">{gal.licenseType || 'No license'}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Protection Notice (Principle 40) */}
                  {bundle.status === 'already_approved_protected' && (
                    <div className="p-2.5 rounded-lg bg-[#EEF4E8] border border-[#C9DAB8] text-xs text-[#2D451F]">
                      <strong>Protected (Principle 40):</strong> This recommendation already has human-approved media and cannot be overwritten automatically by bulk import.
                    </div>
                  )}

                  {/* Validation Blockers */}
                  {bundle.blockers.length > 0 && (
                    <ul className="p-2.5 rounded-lg bg-[#FBECEC] border border-[#EAC2C2] space-y-1 text-xs text-[#7D1821]">
                      {bundle.blockers.map((blk, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                          <span>{blk}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Commit Result Error */}
                  {committed && !committed.success && (
                    <div className="p-2.5 rounded-lg bg-[#FBECEC] border border-[#EAC2C2] text-xs text-[#7D1821]">
                      {committed.errorMessage}
                    </div>
                  )}

                  {/* Commit Success Detail */}
                  {isApprovedNow && committed?.heroStorageRef && (
                    <div className="p-2.5 rounded-lg bg-[#EEF4E8] border border-[#C9DAB8] text-xs text-[#2D451F]">
                      Stored at <span className="font-mono">{committed.heroStorageRef}</span>
                      {committed.galleryCount ? ` (+ ${committed.galleryCount} gallery photo(s))` : ''}.
                    </div>
                  )}

                  {/* Individual Approve / Reject Buttons */}
                  {bundle.status === 'ready_for_review' && !isApprovedNow && (
                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#EFECE3]">
                      <button
                        type="button"
                        data-testid={`bulk-media-reject-single-${bundle.recommendationId}`}
                        disabled={isCommitting}
                        onClick={() => handleToggleReject(bundle.recommendationId)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-[#D8D3C6] hover:border-[#7D1821] hover:text-[#7D1821] text-xs font-semibold text-[#5B5D51] cursor-pointer"
                      >
                        {isRejected ? 'Undo reject' : 'Reject'}
                      </button>

                      {!isRejected && (
                        <button
                          type="button"
                          data-testid={`bulk-media-approve-single-${bundle.recommendationId}`}
                          disabled={isCommitting || !effectiveCanApproveMedia}
                          onClick={() => void commitBundles([bundle])}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#2D3025] hover:bg-[#800020] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                        >
                          <CheckCircle2 size={13} />
                          <span>Approve &amp; Upload</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Unmatched Recommendations Remaining Pending */}
          {pendingUnmatchedCount > 0 && (
            <div
              data-testid="bulk-media-unmatched-list"
              className="rounded-xl bg-[#FAF9F5] border border-[#E2DDD0] p-4 space-y-2"
            >
              <p className="text-xs font-bold text-[#2D3025]">
                Unmatched Recommendations Remaining Pending ({pendingUnmatchedCount})
              </p>
              <p className="text-xs text-[#5B5D51]">
                These recommendations were not included in <span className="font-mono">{inspection.archiveName}</span> and remain safely pending until you upload and approve their photographs.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {inspection.unmatchedRecommendations
                  .filter((u) => !u.alreadyApproved)
                  .map((u) => (
                    <span
                      key={u.recommendationId}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DDD8CC] text-xs text-[#2D3025]"
                    >
                      <span className="font-mono font-semibold">{u.recommendationId}</span>
                      <span className="text-[#5B5D51] max-w-[160px] truncate">{u.title}</span>
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
