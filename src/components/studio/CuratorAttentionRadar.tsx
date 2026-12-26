/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  AlertTriangle, 
  Clock, 
  ShieldAlert, 
  UserCheck, 
  FileCheck2, 
  ChevronRight, 
  Layers, 
  CheckCircle2, 
  HelpCircle, 
  ArrowUpRight,
  Filter,
  Flame,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { CuratorTask, TaskAgingTier, TaskIssueType } from '../../lib/curatorTaskService';
import { StudioTab } from './types';

interface CuratorAttentionRadarProps {
  tasks: CuratorTask[];
  onNavigateTab: (tab: StudioTab, itemId?: string) => void;
  className?: string;
  compactDefault?: boolean;
}

export function CuratorAttentionRadar({
  tasks,
  onNavigateTab,
  className = '',
  compactDefault = true
}: CuratorAttentionRadarProps) {
  const [filterType, setFilterType] = useState<'ALL' | 'READY_FOR_CREATOR' | 'CRITICAL' | 'GATE_BLOCKER' | 'PARTNER_VERIFICATION' | 'PARTNER_PROPOSAL' | 'AMBIGUITY'>('ALL');
  const [isExpanded, setIsExpanded] = useState(!compactDefault);

  // Fast counts for 3-second comprehension
  const counts = useMemo(() => {
    let readyForCreator = 0;
    let critical = 0;
    let gate = 0;
    let partner = 0;
    let proposals = 0;
    let ambiguity = 0;

    for (const t of tasks) {
      if (t.isCreatorReady || t.issueType === 'READY_FOR_CREATOR') readyForCreator++;
      if (t.agingTier === 'TIER_3_BOTTLENECK' || t.urgency === 'CRITICAL') critical++;
      if (t.issueType === 'GATE_BLOCKER') gate++;
      if (t.issueType === 'PARTNER_VERIFICATION') partner++;
      if (t.issueType === 'PARTNER_PROPOSAL') proposals++;
      if (t.issueType === 'AMBIGUITY') ambiguity++;
    }

    return { total: tasks.length, readyForCreator, critical, gate, partner, proposals, ambiguity };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (filterType === 'READY_FOR_CREATOR') return Boolean(t.isCreatorReady || t.issueType === 'READY_FOR_CREATOR');
      if (filterType === 'CRITICAL') return t.agingTier === 'TIER_3_BOTTLENECK' || t.urgency === 'CRITICAL';
      if (filterType === 'GATE_BLOCKER') return t.issueType === 'GATE_BLOCKER';
      if (filterType === 'PARTNER_VERIFICATION') return t.issueType === 'PARTNER_VERIFICATION';
      if (filterType === 'PARTNER_PROPOSAL') return t.issueType === 'PARTNER_PROPOSAL';
      if (filterType === 'AMBIGUITY') return t.issueType === 'AMBIGUITY';
      return true;
    });
  }, [tasks, filterType]);

  const displayedTasks = isExpanded ? filteredTasks : filteredTasks.slice(0, 3);

  const getAgingBadge = (tier: TaskAgingTier, label: string) => {
    if (tier === 'TIER_3_BOTTLENECK') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#FBECEC] text-[#800020] border border-[#EAC2C2]">
          <Flame size={11} className="text-[#800020]" />
          <span>{label}</span>
        </span>
      );
    }
    if (tier === 'TIER_2_AGING') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#FAF3DF] text-[#6B4E14] border border-[#E7D39B]">
          <Clock size={11} className="text-[#7A5A1A]" />
          <span>{label}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#EBF2E4] text-[#3B5728] border border-[#C9DAB8]">
        <CheckCircle2 size={11} className="text-[#5D6B3C]" />
        <span>{label}</span>
      </span>
    );
  };

  const getIssueTypeBadge = (issueType: TaskIssueType) => {
    switch (issueType) {
      case 'READY_FOR_CREATOR':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#EBF2E4] text-[#3B5728]">
            Ready for Creator
          </span>
        );
      case 'GATE_BLOCKER':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#2D3025] text-[#FAF9F5]">
            Gate Blocker
          </span>
        );
      case 'PARTNER_VERIFICATION':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F2EFE7] text-[#2D3025]">
            Passport Queue
          </span>
        );
      case 'PARTNER_PROPOSAL':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#EFE6C8] text-[#6B4E14]">
            Partner Proposal
          </span>
        );
      case 'AMBIGUITY':
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F9ECE2] text-[#7A3E12]">
            Partner Ambiguity
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#FAF9F5] text-[#5B5D51] border border-[#E4E0D6]">
            Review
          </span>
        );
    }
  };

  if (tasks.length === 0) {
    return (
      <div className={`bg-white border border-[#DDD8CC] rounded-2xl p-6 shadow-[0_1px_2px_rgba(45,48,37,0.03)] ${className}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EBF2E4] text-[#5D6B3C] flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <h3 className="font-serif text-[18px] font-bold text-[#1F2119]">
                Editorial attention: all clear
              </h3>
              <p className="text-xs text-[#5B5D51] mt-0.5">
                All candidate places, partner passports, and quality checks are up to date.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#EBF2E4] text-[#3B5728] text-xs font-semibold">
            Clear
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white border border-[#DDD8CC] rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(45,48,37,0.03)] space-y-4 font-sans ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#ECE8DE] pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[#5D6B3C]">
            Editorial attention
          </p>
          <h3 className="font-serif text-[21px] font-bold text-[#1F2119] mt-0.5">
            Items requiring review
          </h3>
        </div>

        {/* Clean Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFilterType('ALL')}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
              filterType === 'ALL'
                ? 'bg-[#800020] text-white border-[#800020]'
                : 'bg-[#FAF9F5] hover:border-[#800020]/50 text-[#2D3025] border-[#DFDBD0]'
            }`}
          >
            <span>All</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${filterType === 'ALL' ? 'bg-white text-[#800020]' : 'bg-[#ECE8DE] text-[#4A4C40]'}`}>
              {counts.total}
            </span>
          </button>

          {counts.readyForCreator > 0 && (
            <button
              type="button"
              data-testid="radar-ready-for-creator-filter"
              onClick={() => setFilterType('READY_FOR_CREATOR')}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                filterType === 'READY_FOR_CREATOR'
                  ? 'bg-[#5D6B3C] text-white border-[#5D6B3C]'
                  : 'bg-[#EBF2E4] hover:border-[#5D6B3C] text-[#3B5728] border-[#C9DAB8]'
              }`}
            >
              <CheckCircle2 size={12} />
              <span>Ready for Creator ({counts.readyForCreator})</span>
            </button>
          )}

          {counts.critical > 0 && (
            <button
              type="button"
              onClick={() => setFilterType('CRITICAL')}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                filterType === 'CRITICAL'
                  ? 'bg-[#800020] text-white border-[#800020]'
                  : 'bg-[#FBECEC] hover:border-[#800020] text-[#800020] border-[#EAC2C2]'
              }`}
            >
              <Flame size={12} />
              <span>Priority ({counts.critical})</span>
            </button>
          )}

          {counts.proposals > 0 && (
            <button
              type="button"
              onClick={() => setFilterType('PARTNER_PROPOSAL')}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                filterType === 'PARTNER_PROPOSAL'
                  ? 'bg-[#7A5A1A] text-white border-[#7A5A1A]'
                  : 'bg-[#FAF3DF] hover:border-[#7A5A1A] text-[#6B4E14] border-[#E7D39B]'
              }`}
            >
              <span>Proposals ({counts.proposals})</span>
            </button>
          )}

          {counts.gate > 0 && (
            <button
              type="button"
              onClick={() => setFilterType('GATE_BLOCKER')}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                filterType === 'GATE_BLOCKER'
                  ? 'bg-[#2D3025] text-white border-[#2D3025]'
                  : 'bg-[#FAF9F5] hover:border-[#2D3025] text-[#2D3025] border-[#DFDBD0]'
              }`}
            >
              <span>Gate ({counts.gate})</span>
            </button>
          )}

          {counts.partner > 0 && (
            <button
              type="button"
              onClick={() => setFilterType('PARTNER_VERIFICATION')}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                filterType === 'PARTNER_VERIFICATION'
                  ? 'bg-[#2D3025] text-white border-[#2D3025]'
                  : 'bg-[#FAF9F5] hover:border-[#2D3025] text-[#2D3025] border-[#DFDBD0]'
              }`}
            >
              <span>Passports ({counts.partner})</span>
            </button>
          )}

          {counts.ambiguity > 0 && (
            <button
              type="button"
              onClick={() => setFilterType('AMBIGUITY')}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                filterType === 'AMBIGUITY'
                  ? 'bg-[#7A3E12] text-white border-[#7A3E12]'
                  : 'bg-[#F9ECE2] hover:border-[#7A3E12] text-[#7A3E12] border-[#E7C9B4]'
              }`}
            >
              <span>Ambiguities ({counts.ambiguity})</span>
            </button>
          )}
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-2.5">
        {displayedTasks.map(task => (
          <div
            key={task.id}
            onClick={() => onNavigateTab(task.actionTab, task.targetId)}
            className="p-4 bg-[#FAF9F5] hover:bg-white border border-[#E4E0D6] hover:border-[#800020]/55 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-all group"
          >
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {getAgingBadge(task.agingTier, task.agingLabel)}
                {getIssueTypeBadge(task.issueType)}
                <span className="text-[11px] font-medium text-[#6B6D61]">
                  {task.category}
                </span>
              </div>

              <div className="flex items-baseline gap-2 min-w-0">
                <h4 className="font-serif font-bold text-[16px] text-[#1F2119] group-hover:text-[#800020] transition-colors truncate">
                  {task.title}
                </h4>
              </div>

              <p className="text-[13px] text-[#525447] leading-snug line-clamp-2">
                {task.issueSummary}
              </p>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateTab(task.actionTab, task.targetId);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white group-hover:bg-[#800020] text-[#1F2119] group-hover:text-white border border-[#D7D3C7] group-hover:border-[#800020] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <span>{task.recommendedAction}</span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Progressive Disclosure Toggle */}
      {filteredTasks.length > 3 && (
        <div className="pt-2 flex items-center justify-between border-t border-[#ECE8DE]">
          <span className="text-xs text-[#6B6D61] tabular-nums">
            Showing {displayedTasks.length} of {filteredTasks.length} items
          </span>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-white border border-[#DFDBD0] hover:border-[#2D3025] text-xs font-semibold text-[#2D3025] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <span>{isExpanded ? 'Show fewer' : `View all (${filteredTasks.length})`}</span>
            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      )}
    </div>
  );
}
