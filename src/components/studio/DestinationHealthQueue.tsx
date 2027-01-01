/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Search,
  Layers,
  List,
} from 'lucide-react';
import {
  DestinationHealthReport,
  DestinationHealthSeverity,
  DestinationHealthCategory,
  DestinationHealthRootCauseGroup,
} from '../../lib/idemo007v2/destinationHealthService';

interface DestinationHealthQueueProps {
  report: DestinationHealthReport;
  onRefreshScan?: () => void;
  onSelectRecommendation?: (recommendationId: string) => void;
}

export const DestinationHealthQueue: React.FC<DestinationHealthQueueProps> = ({
  report,
  onRefreshScan,
  onSelectRecommendation,
}) => {
  const [selectedSeverity, setSelectedSeverity] = useState<DestinationHealthSeverity | 'ALL'>('ALL');
  const [selectedCategory] = useState<DestinationHealthCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grouped' | 'individual'>('grouped');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const filteredFindings = useMemo(() => {
    return report.findings.filter((f) => {
      if (selectedSeverity !== 'ALL' && f.severity !== selectedSeverity) return false;
      if (selectedCategory !== 'ALL' && f.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const haystack = `${f.recommendationTitle || ''} ${f.code} ${f.actionableReason} ${f.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [report.findings, selectedSeverity, selectedCategory, searchQuery]);

  const filteredGroups = useMemo<DestinationHealthRootCauseGroup[]>(() => {
    const baseGroups = report.groupedFindings || [];
    const q = searchQuery.trim().toLowerCase();

    return baseGroups
      .filter((g) => {
        if (selectedSeverity !== 'ALL' && g.severity !== selectedSeverity) return false;
        if (selectedCategory !== 'ALL' && g.category !== selectedCategory) return false;
        return true;
      })
      .map((g) => {
        if (!q) return g;
        const headerMatch = `${g.code} ${g.headline} ${g.diagnosticDetail} ${g.category}`.toLowerCase().includes(q);
        const matchingItems = headerMatch
          ? g.findings
          : g.findings.filter((f) =>
              `${f.recommendationTitle || ''} ${f.code} ${f.actionableReason}`.toLowerCase().includes(q)
            );
        return {
          ...g,
          count: matchingItems.length,
          findings: matchingItems,
        };
      })
      .filter((g) => g.findings.length > 0);
  }, [report.groupedFindings, selectedSeverity, selectedCategory, searchQuery]);

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  return (
    <div className="space-y-5 bg-white border border-[#E5E3DB] rounded-2xl p-5 shadow-xs">
      {/* Overview Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E3DB] pb-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center font-mono font-bold text-lg shrink-0 ${
              report.status === 'HEALTHY'
                ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]'
                : report.status === 'NEEDS_ATTENTION'
                  ? 'bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]'
                  : 'bg-[#FEF2F2] text-[#DC2626] border border-[#FCA5A5]'
            }`}
          >
            {report.healthScore}%
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-serif text-base font-bold text-[#1E2E20]">
                {report.destinationName} Health Monitor
              </h2>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${
                  report.status === 'HEALTHY'
                    ? 'bg-[#E8F5E9] text-[#2E7D32]'
                    : report.status === 'NEEDS_ATTENTION'
                      ? 'bg-[#FEF3C7] text-[#92400E]'
                      : 'bg-[#FEE2E2] text-[#991B1B]'
                }`}
              >
                {report.status}
              </span>
            </div>
            <p className="font-mono text-[11px] text-[#8C8A7D] mt-0.5">
              Evaluated {report.totalRecommendationsEvaluated} experiences • {report.groupedFindings.length} root causes • {report.findings.length} total findings
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[11px]">
            <span className="px-2 py-1 bg-[#FEE2E2] text-[#991B1B] rounded-lg font-bold">
              {report.summary.blockingCount} Blocking
            </span>
            <span className="px-2 py-1 bg-[#FEF3C7] text-[#92400E] rounded-lg font-bold">
              {report.summary.warningCount} Warnings
            </span>
            <span className="px-2 py-1 bg-[#E0F2FE] text-[#075985] rounded-lg font-bold">
              {report.summary.infoCount} Info
            </span>
          </div>

          {onRefreshScan && (
            <button
              type="button"
              onClick={onRefreshScan}
              className="p-2 border border-[#E5E3DB] hover:bg-[#FAF9F5] text-[#1E2E20] rounded-xl font-mono text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              title="Re-run Destination Health Scan"
            >
              <RefreshCw size={14} className="text-[#C5A059]" />
              <span className="hidden sm:inline">Rescan</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter, View Mode & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF9F5] p-3 rounded-xl border border-[#E5E3DB]">
        <div className="flex flex-wrap items-center gap-2">
          {/* Severity Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto">
            {(['ALL', 'BLOCKING', 'WARNING', 'INFO'] as const).map((sev) => {
              const count =
                sev === 'ALL'
                  ? report.findings.length
                  : report.findings.filter((f) => f.severity === sev).length;

              return (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSelectedSeverity(sev)}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[10.5px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    selectedSeverity === sev
                      ? 'bg-[#23251E] text-white'
                      : 'bg-white text-[#8C8A7D] hover:text-[#1E2E20] border border-[#E5E3DB]'
                  }`}
                >
                  {sev} ({count})
                </button>
              );
            })}
          </div>

          {/* Root-Cause Grouped vs Individual Toggle */}
          <div className="inline-flex items-center rounded-lg border border-[#E5E3DB] bg-white p-0.5 font-mono text-[10px] font-bold">
            <button
              type="button"
              data-testid="health-view-grouped"
              onClick={() => setViewMode('grouped')}
              className={`px-2 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                viewMode === 'grouped' ? 'bg-[#23251E] text-white' : 'text-[#6B6D61] hover:text-[#1E2E20]'
              }`}
            >
              <Layers size={11} />
              <span>By root cause ({filteredGroups.length})</span>
            </button>
            <button
              type="button"
              data-testid="health-view-individual"
              onClick={() => setViewMode('individual')}
              className={`px-2 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                viewMode === 'individual' ? 'bg-[#23251E] text-white' : 'text-[#6B6D61] hover:text-[#1E2E20]'
              }`}
            >
              <List size={11} />
              <span>All items</span>
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative min-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-2.5 text-[#8C8A7D]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search findings..."
            className="w-full h-8 pl-8 pr-2.5 bg-white border border-[#E5E3DB] focus:border-[#23251E] rounded-lg text-xs font-mono text-[#1E2E20] outline-none"
          />
        </div>
      </div>

      {/* Findings Display */}
      {viewMode === 'grouped' ? (
        <div className="space-y-3" data-testid="health-grouped-list">
          {filteredGroups.length === 0 ? (
            <div className="p-8 text-center bg-[#FAF9F5] rounded-xl border border-[#E5E3DB]">
              <CheckCircle2 size={24} className="text-[#2E7D32] mx-auto mb-2" />
              <p className="font-mono text-xs font-bold text-[#1E2E20] uppercase">Zero Health Findings</p>
              <p className="font-sans text-xs text-[#8C8A7D] mt-1">
                All evaluated experiences satisfy canonical publication, location, media, and localization health standards.
              </p>
            </div>
          ) : (
            filteredGroups.map((group) => {
              const isExpanded = Boolean(expandedGroups[group.groupKey]);
              const visibleItems = isExpanded ? group.findings.slice(0, 50) : [];
              const remainingCount = group.findings.length - visibleItems.length;

              return (
                <div
                  key={group.groupKey}
                  data-testid={`health-root-cause-${group.code}`}
                  className={`rounded-xl border transition-all overflow-hidden ${
                    group.severity === 'BLOCKING'
                      ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                      : group.severity === 'WARNING'
                        ? 'bg-[#FFFBEB] border-[#FDE68A]'
                        : 'bg-[#F0F9FF] border-[#BAE6FD]'
                  }`}
                >
                  <div className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                            group.severity === 'BLOCKING'
                              ? 'bg-[#DC2626] text-white'
                              : group.severity === 'WARNING'
                                ? 'bg-[#D97706] text-white'
                                : 'bg-[#0284C7] text-white'
                          }`}
                        >
                          {group.severity}
                        </span>
                        <span className="font-mono text-[10px] font-bold uppercase text-[#6B6D61]">
                          {group.category}
                        </span>
                        <span className="font-mono text-[10px] text-[#1E2E20] font-bold">
                          [{group.code}]
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/80 border border-black/10 font-mono text-[10px] font-bold text-[#1E2E20] tabular-nums">
                          {group.count} {group.count === 1 ? 'experience' : 'experiences'} ({group.affectedPercentage}%)
                        </span>
                      </div>

                      <h4 className="font-serif text-[15px] font-bold text-[#1E2E20] leading-snug">
                        {group.headline}
                      </h4>

                      <p className="font-sans text-xs text-[#374151] leading-relaxed">
                        {group.diagnosticDetail}
                      </p>

                      {group.sampleTitles.length > 0 && (
                        <p className="font-sans text-[11px] text-[#5B5D51]">
                          Examples: {group.sampleTitles.join(', ')}
                          {group.count > group.sampleTitles.length ? ` (+${group.count - group.sampleTitles.length} more)` : ''}
                        </p>
                      )}

                      <p className="font-mono text-[10.5px] text-[#6B7280] italic">
                        Remediation: {group.remediationAdvice}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleGroup(group.groupKey)}
                      className="self-start px-3 py-1.5 bg-white hover:bg-[#FAF9F5] border border-[#DDD7C8] text-[#1E2E20] rounded-lg font-mono text-[10.5px] font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                    >
                      <span>{isExpanded ? 'Hide records' : `Inspect (${group.findings.length})`}</span>
                      {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-black/10 bg-white/90 px-4 py-3 space-y-2 max-h-[300px] overflow-y-auto">
                      {visibleItems.map((finding) => (
                        <div
                          key={finding.id}
                          className="flex items-center justify-between gap-3 py-2 border-b border-[#EFECE4] last:border-b-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#1E2E20] truncate">
                              {finding.recommendationTitle || finding.recommendationId}
                            </p>
                            <p className="text-[11px] text-[#5B5D51] truncate">
                              {finding.actionableReason}
                            </p>
                          </div>
                          {finding.recommendationId && onSelectRecommendation && (
                            <button
                              type="button"
                              onClick={() => onSelectRecommendation(finding.recommendationId!)}
                              className="px-2.5 py-1 bg-[#23251E] hover:bg-[#32352B] text-white rounded-lg font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <span>Remediate</span>
                              <ChevronRight size={11} className="text-[#C5A059]" />
                            </button>
                          )}
                        </div>
                      ))}
                      {remainingCount > 0 && (
                        <p className="text-[11px] font-mono text-[#6B6D61] pt-1">
                          Showing first 50 of {group.findings.length} records. Use Search above to locate a specific experience.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1" data-testid="health-individual-list">
          {filteredFindings.length === 0 ? (
            <div className="p-8 text-center bg-[#FAF9F5] rounded-xl border border-[#E5E3DB]">
              <CheckCircle2 size={24} className="text-[#2E7D32] mx-auto mb-2" />
              <p className="font-mono text-xs font-bold text-[#1E2E20] uppercase">Zero Health Findings</p>
              <p className="font-sans text-xs text-[#8C8A7D] mt-1">
                All evaluated experiences satisfy canonical publication, location, media, and localization health standards.
              </p>
            </div>
          ) : (
            filteredFindings.slice(0, 100).map((finding) => (
              <div
                key={finding.id}
                className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  finding.severity === 'BLOCKING'
                    ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                    : finding.severity === 'WARNING'
                      ? 'bg-[#FFFBEB] border-[#FDE68A]'
                      : 'bg-[#F0F9FF] border-[#BAE6FD]'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                        finding.severity === 'BLOCKING'
                          ? 'bg-[#DC2626] text-white'
                          : finding.severity === 'WARNING'
                            ? 'bg-[#D97706] text-white'
                            : 'bg-[#0284C7] text-white'
                      }`}
                    >
                      {finding.severity}
                    </span>

                    <span className="font-mono text-[10px] font-bold uppercase text-[#8C8A7D]">
                      {finding.category}
                    </span>

                    <span className="font-mono text-[10px] text-[#1E2E20] font-bold">
                      [{finding.code}]
                    </span>
                  </div>

                  <h4 className="font-serif text-sm font-bold text-[#1E2E20] truncate">
                    {finding.recommendationTitle || 'Destination Package Scope'}
                  </h4>

                  <p className="font-sans text-xs text-[#374151] leading-relaxed">
                    {finding.actionableReason}
                  </p>

                  <p className="font-mono text-[10.5px] text-[#6B7280] italic">
                    Remediation: {finding.remediationAdvice}
                  </p>
                </div>

                {finding.recommendationId && onSelectRecommendation && (
                  <button
                    type="button"
                    onClick={() => onSelectRecommendation(finding.recommendationId!)}
                    className="self-start sm:self-auto px-3 py-1.5 bg-[#23251E] hover:bg-[#32352B] text-white rounded-lg font-mono text-[10.5px] font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 transition-all cursor-pointer shadow-xs"
                  >
                    <span>Remediate</span>
                    <ChevronRight size={12} className="text-[#C5A059]" />
                  </button>
                )}
              </div>
            ))
          )}
          {filteredFindings.length > 100 && (
            <p className="text-[11px] font-mono text-[#6B6D61] text-center py-2">
              Showing first 100 of {filteredFindings.length} individual items. Switch to &ldquo;By root cause&rdquo; or filter with Search.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
