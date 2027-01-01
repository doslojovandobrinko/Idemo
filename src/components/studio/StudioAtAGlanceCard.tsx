/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — STUDIO OPERATIONAL OVERVIEW CARD ("At a glance")
 * Governance Version 1.3 — Editorial Luxury Design Language
 *
 * Features:
 *   - Warm ivory raised surface with refined directional shadows, top highlight,
 *     and champagne metallic accents.
 *   - Lightweight pure-SVG 3D-shaded segmented circular status ring (zero heavy
 *     chart dependencies).
 *   - Semantic colour language:
 *       URGENT   — Oxblood red (#800020 / #9A1B32)
 *       PENDING  — Muted champagne gold (#B88732 / #C89B48)
 *       RESOLVED — Sage green (#4E7354 / #628B68)
 *       UNKNOWN  — Neutral warm grey (#9A988F)
 *   - Strict Global Creator-only "All countries" scope selector (NEVER rendered
 *     for non-Creator roles, including generic Super Admin).
 *   - Collapsible into a slim horizontal summary bar retaining Urgent count.
 *   - Direct one-click drill-down into existing Studio queues; zero duplicate
 *     management UI, zero automatic business actions, zero background polling.
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  AlertCircle,
  Clock,
  Check,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  ArrowRight,
  Info,
  ShieldAlert,
} from 'lucide-react';
import type { CountryIsoCode } from '../../config/countries';
import type { StudioCountryScopeResult } from '../../lib/studioCountryScopeService';
import type { StudioUserSession } from './types';
import {
  loadStudioOperationalOverview,
  resolveStudioOverviewAuthority,
  type OverviewActionItem,
  type OverviewNavigationTarget,
  type OverviewStatusBucket,
  type StudioOperationalOverviewSnapshot,
} from '../../lib/studioOperationalOverviewService';

export interface StudioAtAGlanceCardProps {
  session: StudioUserSession;
  countryScope?: StudioCountryScopeResult;
  activeCountryCode: CountryIsoCode;
  activeCountryName: string;
  onNavigateTarget: (target: OverviewNavigationTarget) => void;
  /** Optional external refresh counter incremented after Studio actions */
  refreshSignal?: number;
  /** Optional pre-loaded snapshot for deterministic preview/testing */
  initialSnapshotOverride?: StudioOperationalOverviewSnapshot | null;
}

interface RingSegment {
  key: 'urgent' | 'pending' | 'resolved' | 'unknown';
  value: number;
  gradientId: string;
  ariaLabel: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const sweep = Math.min(359.6, Math.max(0.4, endAngle - startAngle));
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, startAngle + sweep);
  const largeArcFlag = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function StatusRing3D({
  urgent,
  pending,
  resolved,
  hasUnknownOnly,
  totalClassified,
  loading,
}: {
  urgent: number;
  pending: number;
  resolved: number;
  hasUnknownOnly: boolean;
  totalClassified: number;
  loading: boolean;
}) {
  const cx = 100;
  const cy = 100;
  const radius = 73;
  const strokeWidth = 22;

  const segments: RingSegment[] = useMemo(() => {
    if (hasUnknownOnly || totalClassified === 0) {
      return [
        {
          key: 'unknown',
          value: 1,
          gradientId: 'idemoRingGrey',
          ariaLabel: hasUnknownOnly ? 'Status unavailable' : 'No open or recent items',
        },
      ];
    }
    const raw: RingSegment[] = [
      { key: 'urgent', value: urgent, gradientId: 'idemoRingUrgent', ariaLabel: `${urgent} urgent` },
      { key: 'pending', value: pending, gradientId: 'idemoRingPending', ariaLabel: `${pending} pending` },
      { key: 'resolved', value: resolved, gradientId: 'idemoRingResolved', ariaLabel: `${resolved} resolved` },
    ];
    return raw.filter((s) => s.value > 0);
  }, [urgent, pending, resolved, hasUnknownOnly, totalClassified]);

  const arcs = useMemo(() => {
    if (segments.length === 1) {
      return [{ ...segments[0], startAngle: 0, endAngle: 359.6 }];
    }
    const total = segments.reduce((acc, s) => acc + s.value, 0);
    const gapDeg = 3.2;
    const usableDeg = 360 - gapDeg * segments.length;
    let cursor = 0;
    return segments.map((seg) => {
      const span = Math.max(8, (seg.value / total) * usableDeg);
      const startAngle = cursor + gapDeg / 2;
      const endAngle = startAngle + span;
      cursor += span + gapDeg;
      return { ...seg, startAngle, endAngle };
    });
  }, [segments]);

  return (
    <div
      className="relative w-[142px] h-[142px] sm:w-[154px] sm:h-[154px] shrink-0 select-none"
      aria-label={
        hasUnknownOnly
          ? 'Operational overview data currently unavailable'
          : `${totalClassified} classified items: ${urgent} urgent, ${pending} pending, ${resolved} resolved`
      }
    >
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full overflow-visible drop-shadow-[0_10px_16px_rgba(38,34,24,0.14)]"
        role="img"
      >
        <defs>
          {/* Champagne metallic outer & inner bevel rings */}
          <linearGradient id="idemoChampagneBevel" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5EAD6" />
            <stop offset="48%" stopColor="#D6B982" />
            <stop offset="100%" stopColor="#A98B56" />
          </linearGradient>

          {/* Subtle ivory recessed centre disc */}
          <radialGradient id="idemoCenterDisc" cx="38%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="72%" stopColor="#F9F6EE" />
            <stop offset="100%" stopColor="#ECE6D8" />
          </radialGradient>

          {/* 3D-shaded semantic gradients */}
          <linearGradient id="idemoRingUrgent" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#B82A43" />
            <stop offset="50%" stopColor="#8A1429" />
            <stop offset="100%" stopColor="#5D0817" />
          </linearGradient>
          <linearGradient id="idemoRingPending" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E1B968" />
            <stop offset="50%" stopColor="#C4933B" />
            <stop offset="100%" stopColor="#8F6722" />
          </linearGradient>
          <linearGradient id="idemoRingResolved" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#779F7D" />
            <stop offset="52%" stopColor="#537959" />
            <stop offset="100%" stopColor="#35543A" />
          </linearGradient>
          <linearGradient id="idemoRingGrey" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#CFCBC0" />
            <stop offset="55%" stopColor="#B0ACA1" />
            <stop offset="100%" stopColor="#8D8A80" />
          </linearGradient>
        </defs>

        {/* Outer metallic champagne rim */}
        <circle cx={cx} cy={cy} r={86.5} fill="none" stroke="url(#idemoChampagneBevel)" strokeWidth="2.5" opacity="0.88" />

        {/* Recessed ivory groove behind segments */}
        <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#E9E3D5" strokeWidth={strokeWidth + 2} />

        {/* Segmented arcs */}
        {!loading &&
          arcs.map((arc) => (
            <g key={arc.key}>
              <path
                d={describeArc(cx, cy, radius, arc.startAngle, arc.endAngle)}
                fill="none"
                stroke={`url(#${arc.gradientId})`}
                strokeWidth={strokeWidth}
                strokeLinecap="butt"
              />
              {/* Specular top-edge highlight on each arc for tactile 3D sheen */}
              <path
                d={describeArc(cx, cy, radius + 6.5, arc.startAngle + 0.6, arc.endAngle - 0.6)}
                fill="none"
                stroke="rgba(255,255,255,0.34)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          ))}

        {loading && (
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#D6D0C2"
            strokeWidth={strokeWidth}
            strokeDasharray="60 40"
            className="animate-pulse"
          />
        )}

        {/* Inner champagne bezel + raised ivory core */}
        <circle cx={cx} cy={cy} r={59.5} fill="url(#idemoCenterDisc)" stroke="url(#idemoChampagneBevel)" strokeWidth="1.8" />
        <circle cx={cx} cy={cy} r={57} fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="1" />
      </svg>

      {/* Centre count */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        {loading ? (
          <span className="text-xl font-bold text-[#7A786D] tabular-nums">···</span>
        ) : (
          <>
            <span
              data-testid="at-a-glance-total-count"
              className="font-sans text-[32px] sm:text-[34px] font-bold tracking-tight text-[#1E241E] leading-none tabular-nums"
            >
              {hasUnknownOnly ? '—' : totalClassified}
            </span>
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#66695D]">
              {hasUnknownOnly ? 'UNKNOWN' : 'ITEMS'}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function StudioAtAGlanceCard({
  session,
  countryScope,
  activeCountryCode,
  activeCountryName,
  onNavigateTarget,
  refreshSignal = 0,
  initialSnapshotOverride,
}: StudioAtAGlanceCardProps) {
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [selectedCreatorScope, setSelectedCreatorScope] = useState<'ALL' | CountryIsoCode>('ALL');
  const [activeFilter, setActiveFilter] = useState<OverviewStatusBucket>('urgent');
  const [showAllItems, setShowAllItems] = useState<boolean>(false);
  const [snapshot, setSnapshot] = useState<StudioOperationalOverviewSnapshot | null>(
    initialSnapshotOverride ?? null
  );
  const [loading, setLoading] = useState<boolean>(!initialSnapshotOverride);
  const [showSourceNotes, setShowSourceNotes] = useState<boolean>(false);

  const requestSeqRef = useRef<number>(0);

  // Resolve current authority synchronously so unauthorized/changed identity clears immediately
  const currentAuthority = useMemo(
    () =>
      resolveStudioOverviewAuthority({
        session,
        countryScope,
        activeCountryCode,
        requestedScope: selectedCreatorScope,
      }),
    [session, countryScope, activeCountryCode, selectedCreatorScope]
  );

  // Reset creator scope back to 'ALL' if account changes or loses Creator status
  useEffect(() => {
    if (!currentAuthority.canViewGlobal && selectedCreatorScope !== 'ALL') {
      setSelectedCreatorScope('ALL');
    }
  }, [currentAuthority.canViewGlobal, selectedCreatorScope]);

  // Clear stale cached snapshot immediately whenever account, authority, or country changes
  const fingerprint = currentAuthority.authorityFingerprint;
  const loadOverview = useCallback(async () => {
    if (initialSnapshotOverride !== undefined) {
      setSnapshot(initialSnapshotOverride);
      setLoading(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    setLoading(true);
    setShowAllItems(false);

    const next = await loadStudioOperationalOverview({
      session,
      countryScope,
      activeCountryCode,
      requestedScope: selectedCreatorScope,
    });

    if (requestSeqRef.current !== seq) return;
    setSnapshot(next);
    setLoading(false);

    // Default active filter to urgent when urgent items exist, otherwise pending, otherwise resolved
    if (next.counts.urgent > 0) {
      setActiveFilter('urgent');
    } else if (next.counts.pending > 0) {
      setActiveFilter('pending');
    } else {
      setActiveFilter('urgent');
    }
  }, [
    initialSnapshotOverride,
    session,
    countryScope,
    activeCountryCode,
    selectedCreatorScope,
  ]);

  useEffect(() => {
    if (initialSnapshotOverride !== undefined) {
      setSnapshot(initialSnapshotOverride);
      setLoading(false);
      return;
    }
    // Immediately clear previous account/country snapshot before loading new scope
    setSnapshot(null);
    void loadOverview();
  }, [fingerprint, refreshSignal, loadOverview, initialSnapshotOverride]);

  const counts = snapshot?.counts ?? {
    urgent: 0,
    pending: 0,
    resolved: 0,
    totalClassified: 0,
    openCount: 0,
  };

  const availableSourceCount = snapshot?.availableSourceCount ?? 0;
  const unavailableSources = (snapshot?.sources || []).filter(
    (s) => s.availability === 'unavailable' || s.availability === 'withheld_scope'
  );
  const hasUnknownOnly = !loading && snapshot !== null && availableSourceCount === 0 && unavailableSources.length > 0;
  const hasPartialUnknown = !loading && unavailableSources.length > 0;

  const displayedBucketItems: OverviewActionItem[] = useMemo(() => {
    if (!snapshot) return [];
    const list = snapshot.items[activeFilter] || [];
    return showAllItems ? list : list.slice(0, 3);
  }, [snapshot, activeFilter, showAllItems]);

  const totalInActiveBucket = snapshot ? (snapshot.items[activeFilter] || []).length : 0;

  const scopeSummaryLabel = useMemo(() => {
    if (currentAuthority.canViewGlobal && currentAuthority.effectiveScope === 'ALL') {
      const n = currentAuthority.selectableCountries.length;
      return `${n} ${n === 1 ? 'country' : 'countries'}`;
    }
    const matched = currentAuthority.selectableCountries.find(
      (c) => c.countryCode === currentAuthority.effectiveScope
    );
    return matched?.nameEn || activeCountryName || currentAuthority.effectiveScope;
  }, [currentAuthority, activeCountryName]);

  const refreshedLabel = useMemo(() => {
    if (!snapshot?.refreshedAtIso) return null;
    try {
      return new Date(snapshot.refreshedAtIso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return null;
    }
  }, [snapshot?.refreshedAtIso]);

  // Fail closed cleanly if authority is missing/revoked/ambiguous (strictly AFTER all hooks)
  if (!currentAuthority.authorized) {
    return (
      <section
        data-testid="studio-at-a-glance-unauthorized"
        className="rounded-2xl border border-[#DDD6C6] bg-[#FBF9F4] px-5 py-4 shadow-[0_8px_22px_rgba(38,34,24,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]"
      >
        <div className="flex items-center gap-3">
          <ShieldAlert size={18} className="text-[#800020] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-serif text-[20px] font-semibold text-[#1E241E] leading-tight">
              At a glance
            </h2>
            <p className="text-xs text-[#5B5D51] mt-0.5">
              Operational overview unavailable: {currentAuthority.reason || 'Verified Studio country scope is required.'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const listHeading =
    activeFilter === 'urgent'
      ? 'NEEDS ATTENTION'
      : activeFilter === 'pending'
        ? 'PENDING REVIEW'
        : `RESOLVED · LAST ${snapshot?.resolvedWindowDays ?? 30} DAYS`;

  const listSummaryCount =
    activeFilter === 'urgent'
      ? `${counts.urgent} urgent`
      : activeFilter === 'pending'
        ? `${counts.pending} pending`
        : `${counts.resolved} resolved`;

  const statusButtons: Array<{
    key: OverviewStatusBucket;
    label: string;
    count: number;
    icon: React.ReactNode;
    activeClass: string;
    idleClass: string;
    countActiveClass: string;
    countIdleClass: string;
  }> = [
    {
      key: 'urgent',
      label: 'Urgent',
      count: counts.urgent,
      icon: <AlertCircle size={15} className="shrink-0" />,
      activeClass:
        'bg-gradient-to-b from-[#9E1C35] to-[#790D20] text-[#FFFDF9] border-[#6A0A1B] shadow-[0_6px_14px_rgba(128,0,32,0.28),inset_0_1px_0_rgba(255,255,255,0.22)]',
      idleClass:
        'bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E6] text-[#5E1623] border-[#DFD5C5] hover:border-[#9E1C35]/50 shadow-[0_4px_10px_rgba(38,34,24,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]',
      countActiveClass: 'text-[#FFFDF9]',
      countIdleClass: 'text-[#8A1429]',
    },
    {
      key: 'pending',
      label: 'Pending',
      count: counts.pending,
      icon: <Clock size={15} className="shrink-0" />,
      activeClass:
        'bg-gradient-to-b from-[#C7973E] to-[#9B7024] text-[#FFFDF9] border-[#87601B] shadow-[0_6px_14px_rgba(155,112,36,0.28),inset_0_1px_0_rgba(255,255,255,0.24)]',
      idleClass:
        'bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E6] text-[#6E5119] border-[#DFD5C5] hover:border-[#C4933B]/60 shadow-[0_4px_10px_rgba(38,34,24,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]',
      countActiveClass: 'text-[#FFFDF9]',
      countIdleClass: 'text-[#8F6722]',
    },
    {
      key: 'resolved',
      label: 'Resolved',
      count: counts.resolved,
      icon: <Check size={15} className="shrink-0" />,
      activeClass:
        'bg-gradient-to-b from-[#5E8665] to-[#426648] text-[#FFFDF9] border-[#35543A] shadow-[0_6px_14px_rgba(66,102,72,0.26),inset_0_1px_0_rgba(255,255,255,0.22)]',
      idleClass:
        'bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E6] text-[#3B5740] border-[#DFD5C5] hover:border-[#537959]/60 shadow-[0_4px_10px_rgba(38,34,24,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]',
      countActiveClass: 'text-[#FFFDF9]',
      countIdleClass: 'text-[#426648]',
    },
  ];

  return (
    <section
      data-testid="studio-at-a-glance-card"
      aria-label="At a glance operational overview"
      className="rounded-[22px] border border-[#DED7C7] bg-gradient-to-b from-[#FDFBF7] to-[#F6F2E9] shadow-[0_14px_32px_rgba(36,31,22,0.09),0_2px_6px_rgba(36,31,22,0.05),inset_0_1px_0_rgba(255,255,255,0.95)] overflow-hidden transition-all"
    >
      {/* Header / Collapsed Summary Bar */}
      <div
        className={`px-4 sm:px-6 ${
          collapsed ? 'py-3.5' : 'pt-4 pb-3 sm:pt-5 sm:pb-3.5'
        } flex flex-wrap items-center justify-between gap-2.5`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-serif text-[23px] sm:text-[26px] font-semibold tracking-tight text-[#1E241E] leading-none">
            At a glance
          </h2>

          {collapsed && (
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="text-[#5C5F53] hidden sm:inline">· {scopeSummaryLabel}</span>
              <span
                data-testid="at-a-glance-collapsed-urgent"
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full tabular-nums ${
                  counts.urgent > 0
                    ? 'bg-[#8A1429] text-white'
                    : 'bg-[#ECE7DA] text-[#4E5246]'
                }`}
              >
                <AlertCircle size={12} />
                <span>{hasUnknownOnly ? 'Unknown' : `${counts.urgent} urgent`}</span>
              </span>
              {!hasUnknownOnly && counts.pending > 0 && (
                <span className="hidden xs:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3E9D1] text-[#7A571A] tabular-nums">
                  {counts.pending} pending
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Global Creator ONLY scope filter — NEVER rendered for non-Creator accounts */}
          {currentAuthority.canViewGlobal && (
            <div className="relative">
              <label htmlFor="studio-at-a-glance-country-select" className="sr-only">
                Filter operational overview by country
              </label>
              <select
                id="studio-at-a-glance-country-select"
                data-testid="at-a-glance-country-filter"
                value={selectedCreatorScope}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedCreatorScope(val === 'ALL' ? 'ALL' : (val as CountryIsoCode));
                }}
                className="min-h-[40px] pl-3.5 pr-8 py-1.5 rounded-xl border border-[#DAD2C1] bg-gradient-to-b from-[#FFFFFF] to-[#F5F0E4] text-[13px] font-medium text-[#1E241E] shadow-[0_3px_8px_rgba(38,34,24,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] focus:outline-none focus:ring-2 focus:ring-[#800020]/30 cursor-pointer appearance-none"
              >
                <option value="ALL">All countries</option>
                {currentAuthority.selectableCountries.map((c) => (
                  <option key={c.countryCode} value={c.countryCode}>
                    {c.nameEn} ({c.countryCode})
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4E5246]"
              />
            </div>
          )}

          {/* Country badge for single-country scoped Studio users */}
          {!currentAuthority.canViewGlobal && (
            <span
              data-testid="at-a-glance-locked-country"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border border-[#E0D9C8] bg-[#F5F1E6] text-xs font-semibold text-[#3C4035]"
            >
              <span>{scopeSummaryLabel}</span>
            </span>
          )}

          {/* Manual refresh button (zero background polling) */}
          <button
            type="button"
            data-testid="at-a-glance-refresh-btn"
            onClick={() => void loadOverview()}
            disabled={loading}
            aria-label="Refresh operational overview"
            title="Refresh operational overview"
            className="w-10 h-10 rounded-xl border border-[#E0D9C8] bg-gradient-to-b from-[#FFFFFF] to-[#F5F0E4] hover:border-[#C5B38F] text-[#4A4E42] hover:text-[#1E241E] flex items-center justify-center shadow-[0_2px_6px_rgba(38,34,24,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] active:translate-y-[0.5px] transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>

          {/* Collapse / Expand chevron */}
          <button
            type="button"
            data-testid="at-a-glance-collapse-btn"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand At a glance overview' : 'Collapse At a glance overview'}
            className="w-10 h-10 rounded-xl border border-[#E0D9C8] bg-gradient-to-b from-[#FFFFFF] to-[#F5F0E4] hover:border-[#C5B38F] text-[#4A4E42] hover:text-[#1E241E] flex items-center justify-center shadow-[0_2px_6px_rgba(38,34,24,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] active:translate-y-[0.5px] transition-all cursor-pointer"
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>
      </div>

      {/* Collapsible Main Operational Body */}
      {!collapsed && (
        <div className="px-4 sm:px-6 pb-4 sm:pb-5 space-y-4">
          {/* Desktop: LEFT ring | CENTRE 3 buttons | RIGHT Needs attention
              Mobile: Ring + 3 buttons side-by-side, actionable items below */}
          <div className="grid grid-cols-1 lg:grid-cols-[auto_210px_minmax(0,1fr)] gap-5 lg:gap-6 items-center">
            {/* Mobile compact row combining Ring + Buttons; on lg they occupy cols 1 and 2 via contents */}
            <div className="flex items-center justify-between sm:justify-start gap-4 sm:gap-6 lg:contents">
              {/* LEFT: 3D Segmented Status Ring */}
              <div className="flex justify-center lg:justify-start shrink-0">
                <StatusRing3D
                  urgent={counts.urgent}
                  pending={counts.pending}
                  resolved={counts.resolved}
                  hasUnknownOnly={hasUnknownOnly}
                  totalClassified={counts.totalClassified}
                  loading={loading}
                />
              </div>

              {/* CENTRE: Three Tactile Raised Clickable Status Buttons */}
              <div
                className="flex-1 min-w-0 max-w-[230px] lg:max-w-none flex flex-col gap-2.5"
                role="tablist"
                aria-label="Filter items by status"
              >
                {statusButtons.map((btn) => {
                  const isSelected = activeFilter === btn.key;
                  return (
                    <button
                      key={btn.key}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      data-testid={`at-a-glance-btn-${btn.key}`}
                      onClick={() => {
                        setActiveFilter(btn.key);
                        setShowAllItems(false);
                      }}
                      className={`min-h-[44px] w-full px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-[14px] font-semibold transition-all cursor-pointer active:translate-y-[1px] ${
                        isSelected ? btn.activeClass : btn.idleClass
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        {btn.icon}
                        <span>{btn.label}</span>
                      </span>
                      <span
                        className={`text-[15px] font-bold tabular-nums ${
                          isSelected ? btn.countActiveClass : btn.countIdleClass
                        }`}
                      >
                        {loading ? '·' : hasUnknownOnly ? '—' : btn.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* RIGHT: Needs Attention / Filtered Action List */}
            <div className="min-w-0 space-y-2.5 lg:border-l lg:border-[#E5DEC9] lg:pl-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.11em] text-[#8A1429]">
                  {listHeading}
                </span>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    activeFilter === 'urgent'
                      ? 'text-[#8A1429]'
                      : activeFilter === 'pending'
                        ? 'text-[#8F6722]'
                        : 'text-[#426648]'
                  }`}
                >
                  {loading ? 'Checking…' : hasUnknownOnly ? 'Unknown' : listSummaryCount}
                </span>
              </div>

              {loading ? (
                <div className="space-y-2" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-[48px] rounded-xl border border-[#E7E0D0] bg-[#FAF7F0] animate-pulse"
                    />
                  ))}
                </div>
              ) : hasUnknownOnly ? (
                <div
                  data-testid="at-a-glance-unknown-state"
                  className="rounded-xl border border-[#DDD7C8] bg-[#F5F2EA] px-4 py-3.5 text-xs text-[#575A4E] leading-relaxed"
                >
                  <span className="font-semibold text-[#3C3F35] block mb-0.5">
                    Operational metrics currently unavailable
                  </span>
                  No live data source responded for this scope. Missing sources are shown as Unknown rather than zero.
                </div>
              ) : displayedBucketItems.length === 0 ? (
                <div
                  data-testid="at-a-glance-empty-state"
                  className="rounded-xl border border-[#E4DEC9] bg-gradient-to-b from-[#FFFFFF] to-[#F8F4EA] px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
                >
                  <p className="text-[13px] font-semibold text-[#2A3328]">
                    {activeFilter === 'urgent'
                      ? 'Nothing urgent right now'
                      : activeFilter === 'pending'
                        ? 'No pending reviews in this scope'
                        : `No resolved items in the last ${snapshot?.resolvedWindowDays ?? 30} days`}
                  </p>
                  <p className="text-xs text-[#64675B] mt-0.5">
                    {activeFilter === 'urgent' && counts.pending > 0
                      ? `${counts.pending} normal pending ${counts.pending === 1 ? 'item is' : 'items are'} queued for review.`
                      : 'Only live operational items are counted here.'}
                  </p>
                </div>
              ) : (
                <ul className="space-y-2" data-testid="at-a-glance-items-list">
                  {displayedBucketItems.map((item) => {
                    const badgeClasses =
                      item.status === 'urgent'
                        ? 'bg-[#F8E2E6] text-[#8A1429] border-[#ECC5CC]'
                        : item.status === 'pending'
                          ? 'bg-[#F6EBD4] text-[#7E5A1B] border-[#E7D4A8]'
                          : 'bg-[#E5F0E7] text-[#35543A] border-[#C6DDC9]';

                    const ctaColor =
                      item.status === 'urgent'
                        ? 'text-[#8A1429]'
                        : item.status === 'pending'
                          ? 'text-[#7E5A1B]'
                          : 'text-[#35543A]';

                    return (
                      <li key={item.dedupeKey}>
                        <button
                          type="button"
                          data-testid={`at-a-glance-item-${item.id}`}
                          onClick={() => onNavigateTarget(item.target)}
                          className="group w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#E2DAC8] bg-gradient-to-b from-[#FFFFFF] to-[#F7F3E9] hover:border-[#C5AF82] shadow-[0_3px_9px_rgba(38,34,24,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] active:translate-y-[0.5px] transition-all flex items-center justify-between gap-2.5 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span
                              className={`w-8 h-8 rounded-lg border text-[11px] font-bold tracking-wide flex items-center justify-center shrink-0 ${badgeClasses}`}
                            >
                              {item.countryCode}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-[#1E241E] truncate leading-snug">
                                {item.title}
                              </p>
                              {(item.timingLabel || item.subtitle) && (
                                <p className="text-[11px] text-[#63665A] truncate leading-tight mt-0.5 tabular-nums">
                                  {item.timingLabel ? item.timingLabel : item.subtitle}
                                  {item.timingLabel && item.subtitle ? ` · ${item.subtitle}` : ''}
                                </p>
                              )}
                            </div>
                          </div>

                          <span
                            className={`text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap ${ctaColor}`}
                          >
                            <span>{item.ctaLabel}</span>
                            <ArrowRight
                              size={13}
                              className="group-hover:translate-x-0.5 transition-transform"
                            />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Transparent partial-availability disclosure (UNKNOWN sources never disguised as 0) */}
          {hasPartialUnknown && (
            <div className="rounded-xl border border-[#DFD9C9] bg-[#F4F1E8] px-3.5 py-2 text-[11px] text-[#575A4E]">
              <button
                type="button"
                data-testid="at-a-glance-unknown-toggle"
                onClick={() => setShowSourceNotes((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 font-medium text-[#4A4D41]">
                  <Info size={13} className="text-[#858276] shrink-0" />
                  <span>
                    {unavailableSources.length}{' '}
                    {unavailableSources.length === 1 ? 'category is' : 'categories are'} currently{' '}
                    <strong className="font-semibold text-[#3C3F35]">Unknown</strong> (not counted as zero)
                  </span>
                </span>
                <span className="text-[#787468] font-semibold whitespace-nowrap">
                  {showSourceNotes ? 'Hide' : 'Details'}
                </span>
              </button>
              {showSourceNotes && (
                <ul className="mt-2 pt-2 border-t border-[#E3DDD0] space-y-1">
                  {unavailableSources.map((src) => (
                    <li key={src.category} className="flex flex-wrap items-baseline justify-between gap-1">
                      <span className="font-semibold text-[#3C3F35]">{src.label}</span>
                      <span className="text-[#6B6D61]">{src.reason || 'Source unavailable'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Slim Editorial Footer */}
          <div className="pt-3 border-t border-[#E5DEC9] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5E6155]">
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <span className="font-semibold text-[#3D4136]">{scopeSummaryLabel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {loading ? 'Loading…' : hasUnknownOnly ? 'Status unknown' : `${counts.openCount} open`}
              </span>
              {refreshedLabel && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">
                    ·
                  </span>
                  <span className="hidden sm:inline text-[#737669]">Updated {refreshedLabel}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              {totalInActiveBucket > 3 && (
                <button
                  type="button"
                  data-testid="at-a-glance-view-all-btn"
                  onClick={() => setShowAllItems((v) => !v)}
                  className="text-[12px] font-semibold text-[#1E241E] hover:text-[#800020] inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>{showAllItems ? 'Show top 3' : `View all (${totalInActiveBucket})`}</span>
                  <ArrowRight size={13} />
                </button>
              )}

              {activeFilter === 'urgent' && counts.pending > 0 && totalInActiveBucket <= 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveFilter('pending');
                    setShowAllItems(false);
                  }}
                  className="text-[12px] font-semibold text-[#1E241E] hover:text-[#800020] inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>View pending</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
