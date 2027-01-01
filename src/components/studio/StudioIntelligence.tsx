/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO INTELLIGENCE — PHASE 1 DASHBOARD
 * Governance Version 1.3 — Editorial Luxury Design Language
 *
 * Lazy-loaded, zero new dependencies, zero PII, zero fabricated numbers,
 * zero persistent caching, and fail-closed access strictly for:
 *   - Verified Global Creator (worldwide + Countries comparison + discrepancies)
 *   - Active Country Super Admin (own-country ONLY)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Mail,
  CheckCircle2,
  Percent,
  Clock,
  Timer,
  Download,
  RefreshCw,
  ArrowRight,
  Lock,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import type { CountryIsoCode } from '../../config/countries';
import type { StudioCountryAccessEntry, StudioCountryScopeResult } from '../../lib/studioCountryScopeService';
import { getCountryFlagEmoji } from '../../lib/countryOnboardingSelfService';
import {
  buildIntelligenceCsv,
  fetchIntelligenceCountriesPerformance,
  fetchIntelligenceInquiriesBreakdown,
  fetchIntelligenceOverview,
  fetchIntelligencePartnersPerformance,
  formatDurationMinutes,
  formatTrendDateLabel,
  isIntelligencePhase1Enabled,
  resolveIntelligenceAuthority,
  type IntelligenceCountriesResponse,
  type IntelligenceInquiriesBreakdownResponse,
  type IntelligenceOverviewResponse,
  type IntelligencePartnersResponse,
  type IntelligenceSubTab,
  type IntelligenceWindowDays,
} from '../../lib/studioIntelligenceService';

export interface StudioIntelligenceProps {
  countryScope: StudioCountryScopeResult;
  activeCountryCode: CountryIsoCode;
  activeCountryAccess?: StudioCountryAccessEntry;
}

const WINDOW_OPTIONS: Array<{ label: string; value: IntelligenceWindowDays }> = [
  { label: 'Last 7 days', value: 7 },
  { label: 'Last 30 days', value: 30 },
  { label: 'Last 90 days', value: 90 },
  { label: 'Last 365 days', value: 365 },
  { label: 'All time', value: null },
];

function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return val.toLocaleString('en-US');
}

function formatPct(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return `${Number.isInteger(val) ? val : val.toFixed(1)}%`;
}

function pickTrendAxisIndices(length: number): number[] {
  if (length <= 0) return [];
  if (length <= 7) return Array.from({ length }, (_, i) => i);
  const raw = [0, Math.round((length - 1) * 0.25), Math.round((length - 1) * 0.5), Math.round((length - 1) * 0.75), length - 1];
  return Array.from(new Set(raw)).sort((a, b) => a - b);
}

function formatStatusLabel(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

export function StudioIntelligence({
  countryScope,
  activeCountryCode,
  activeCountryAccess,
}: StudioIntelligenceProps) {
  const featureEnabled = isIntelligencePhase1Enabled();
  const authority = useMemo(
    () =>
      resolveIntelligenceAuthority({
        countryScope,
        activeCountryCode,
        activeCountryAccess,
      }),
    [countryScope, activeCountryCode, activeCountryAccess]
  );

  const [subTab, setSubTab] = useState<IntelligenceSubTab>('overview');
  const [selectedCountry, setSelectedCountry] = useState<'ALL' | CountryIsoCode>(() =>
    authority.canViewGlobal ? 'ALL' : authority.lockedCountryCode || activeCountryCode
  );
  const [windowDays, setWindowDays] = useState<IntelligenceWindowDays>(30);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overview, setOverview] = useState<IntelligenceOverviewResponse | null>(null);
  const [inquiries, setInquiries] = useState<IntelligenceInquiriesBreakdownResponse | null>(null);
  const [partners, setPartners] = useState<IntelligencePartnersResponse | null>(null);
  const [countries, setCountries] = useState<IntelligenceCountriesResponse | null>(null);

  // Sync locked scope when authority or active country changes (fail closed)
  useEffect(() => {
    if (!authority.canViewGlobal && authority.lockedCountryCode) {
      setSelectedCountry(authority.lockedCountryCode);
      if (subTab === 'countries') setSubTab('overview');
    } else if (authority.canViewGlobal && selectedCountry !== 'ALL') {
      const stillValid = authority.selectableCountries.some((c) => c.countryCode === selectedCountry);
      if (!stillValid) setSelectedCountry('ALL');
    }
  }, [authority.canViewGlobal, authority.lockedCountryCode, authority.selectableCountries, selectedCountry, subTab]);

  const effectiveCountryParam: CountryIsoCode | null = authority.canViewGlobal
    ? selectedCountry === 'ALL'
      ? null
      : selectedCountry
    : authority.lockedCountryCode;

  const loadData = useCallback(async () => {
    if (!featureEnabled || !authority.canAccess) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      if (subTab === 'overview') {
        const [ovRes, cRes] = await Promise.all([
          fetchIntelligenceOverview(effectiveCountryParam, windowDays),
          authority.canViewCountriesTab && effectiveCountryParam === null
            ? fetchIntelligenceCountriesPerformance(windowDays)
            : Promise.resolve(null),
        ]);
        if (!ovRes.success) {
          setOverview(null);
          setCountries(null);
          setErrorMsg(ovRes.message || ovRes.error || 'Could not load Intelligence overview.');
        } else {
          setOverview(ovRes);
          setCountries(cRes && cRes.success ? cRes : null);
        }
      } else if (subTab === 'inquiries') {
        const res = await fetchIntelligenceInquiriesBreakdown(effectiveCountryParam, windowDays);
        if (!res.success) {
          setInquiries(null);
          setErrorMsg(res.message || res.error || 'Could not load inquiries breakdown.');
        } else {
          setInquiries(res);
        }
      } else if (subTab === 'partners') {
        const res = await fetchIntelligencePartnersPerformance(effectiveCountryParam, windowDays);
        if (!res.success) {
          setPartners(null);
          setErrorMsg(res.message || res.error || 'Could not load partner performance.');
        } else {
          setPartners(res);
        }
      } else if (subTab === 'countries' && authority.canViewCountriesTab) {
        const res = await fetchIntelligenceCountriesPerformance(windowDays);
        if (!res.success) {
          setCountries(null);
          setErrorMsg(res.message || res.error || 'Could not load country performance.');
        } else {
          setCountries(res);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unexpected error loading Intelligence metrics.');
    } finally {
      setLoading(false);
    }
  }, [featureEnabled, authority.canAccess, authority.canViewCountriesTab, subTab, effectiveCountryParam, windowDays]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportCsv = () => {
    const scopeLabel = effectiveCountryParam || 'ALL';
    const csv = buildIntelligenceCsv({
      tab: subTab,
      scopeLabel,
      windowDays,
      overview,
      inquiries,
      partners,
      countries,
    });
    if (!csv) return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `idemo-intelligence-${subTab}-${scopeLabel.toLowerCase()}-${windowDays ?? 'all'}d.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!featureEnabled) {
    return (
      <section className="rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] p-8 text-center">
        <Lock size={20} className="mx-auto text-[#6E7063] mb-3" />
        <h1 className="font-serif text-2xl font-bold text-[#1F2119]">Intelligence</h1>
        <p className="mt-2 text-sm text-[#5B5D51] max-w-md mx-auto">
          IDEMO Intelligence Phase 1 is currently turned off. Enable it via the approved feature switch once database staging verification is complete.
        </p>
      </section>
    );
  }

  if (!authority.canAccess) {
    return (
      <section className="rounded-2xl border border-[#DFDBD0] bg-[#FAF9F5] p-8 text-center">
        <ShieldAlert size={22} className="mx-auto text-[#800020] mb-3" />
        <h1 className="font-serif text-2xl font-bold text-[#1F2119]">Access Restricted</h1>
        <p className="mt-2 text-sm text-[#5B5D51] max-w-md mx-auto">
          {authority.reason || 'Intelligence is restricted to the Global Creator and active Country Super Admins.'}
        </p>
      </section>
    );
  }

  const tabs: Array<{ id: IntelligenceSubTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'inquiries', label: 'Inquiries' },
    { id: 'partners', label: 'Partners' },
    ...(authority.canViewCountriesTab ? [{ id: 'countries' as const, label: 'Countries' }] : []),
  ];

  const summary = overview?.summary;
  const buckets = overview?.reply_time_buckets;
  const dailyTrend = overview?.daily_trend || [];
  const personal = overview?.personal_requests;
  const quality = authority.isCreator ? overview?.data_quality : null;
  const maxDailyRaw = Math.max(0, ...dailyTrend.map((d) => Math.max(d.inquiries, d.answered)));
  const hasDailyActivity = maxDailyRaw > 0;
  const maxDaily = Math.max(1, maxDailyRaw);
  const midDaily = maxDaily % 2 === 0 ? String(maxDaily / 2) : (maxDaily / 2).toFixed(1);
  const trendTickIndices = useMemo(() => pickTrendAxisIndices(dailyTrend.length), [dailyTrend.length]);
  const answeredTotalCount = buckets?.answered_total || 0;
  const bucketTotal = Math.max(1, answeredTotalCount);
  const canExport =
    (subTab === 'overview' && Boolean(overview?.summary)) ||
    (subTab === 'inquiries' && Boolean(inquiries)) ||
    (subTab === 'partners' && Boolean(partners?.partners?.length)) ||
    (subTab === 'countries' && Boolean(countries?.countries?.length));

  const scopeBadgeLabel = authority.canViewGlobal
    ? 'Global Creator'
    : `${effectiveCountryParam || activeCountryCode} Super Admin`;

  return (
    <div data-testid="studio-intelligence-view" className="space-y-6 font-sans text-[#2D3025]">
      {/* Header Row matching attached reference */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-[34px] leading-none font-bold tracking-[-0.02em] text-[#1F2119]">
            Intelligence
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD6C8] bg-[#F2EFE7] px-2.5 py-1 text-[11.5px] font-semibold text-[#3F4237]">
            <Lock size={12} className="text-[#4E5D38]" />
            <span>{scopeBadgeLabel}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {authority.canViewGlobal ? (
            <select
              aria-label="Country scope"
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value as 'ALL' | CountryIsoCode)}
              className="min-h-[40px] rounded-xl border border-[#DDD8CC] bg-white px-3 text-[13px] font-medium text-[#2D3025] focus:outline-none focus:border-[#5D6B3C]"
            >
              <option value="ALL">All countries</option>
              {authority.selectableCountries.map((c) => (
                <option key={c.countryCode} value={c.countryCode}>
                  {c.nameEn}
                </option>
              ))}
            </select>
          ) : (
            <div className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#DDD8CC] bg-[#F4F2EA] px-3 text-[13px] font-medium text-[#2D3025]">
              <span>{getCountryFlagEmoji(effectiveCountryParam || activeCountryCode)}</span>
              <span>{authority.selectableCountries[0]?.nameEn || effectiveCountryParam}</span>
            </div>
          )}

          <select
            aria-label="Date window"
            value={windowDays === null ? 'all' : String(windowDays)}
            onChange={(e) =>
              setWindowDays(e.target.value === 'all' ? null : (Number(e.target.value) as IntelligenceWindowDays))
            }
            className="min-h-[40px] rounded-xl border border-[#DDD8CC] bg-white px-3 text-[13px] font-medium text-[#2D3025] focus:outline-none focus:border-[#5D6B3C]"
          >
            {WINDOW_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value === null ? 'all' : String(opt.value)}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            aria-label="Refresh Intelligence data"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#DDD8CC] bg-white text-[#5B5D51] hover:text-[#1F2119] hover:border-[#2D3025] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!canExport}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#5E6B47] hover:bg-[#4F5A3B] px-4 text-[13px] font-semibold text-white transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download size={15} />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation underline tabs */}
      <div className="flex items-center gap-6 border-b border-[#E4E0D6] overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`intelligence-tab-${tab.id}`}
              onClick={() => setSubTab(tab.id)}
              className={`pb-3 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#4E5D38] text-[#1F2119] font-semibold'
                  : 'border-transparent text-[#4D5044] hover:text-[#1F2119] font-medium'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#E5C5C8] bg-[#FBECEC] px-4 py-3 text-[13px] text-[#800020] flex items-center gap-2.5"
        >
          <AlertTriangle size={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* OVERVIEW TAB */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* 5-Column KPI Strip matching visual reference */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-x-5 gap-y-4 py-2">
            {[
              { label: 'Inquiries', value: formatNumber(summary?.inquiries_total), icon: <Mail size={14} /> },
              { label: 'Answered', value: formatNumber(summary?.answered_count), icon: <CheckCircle2 size={14} /> },
              { label: 'Response rate', value: formatPct(summary?.response_rate_pct), icon: <Percent size={14} /> },
              { label: 'Avg. first reply', value: formatDurationMinutes(summary?.avg_first_reply_minutes), icon: <Clock size={14} /> },
              { label: 'Median reply', value: formatDurationMinutes(summary?.median_first_reply_minutes), icon: <Timer size={14} /> },
            ].map((kpi) => (
              <div key={kpi.label} className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#4D5044]">
                  <span className="text-[#4E5D38] shrink-0">{kpi.icon}</span>
                  <span className="truncate">{kpi.label}</span>
                </div>
                <div className="mt-2 font-serif text-[34px] sm:text-[39px] leading-[1.08] font-normal tracking-[-0.02em] text-[#1F2119] tabular-nums">
                  {loading && !summary ? '…' : kpi.value}
                </div>
              </div>
            ))}
          </div>

          {/* Row 2: Daily Trend (replaces deferred Downloads map) + Time to first reply */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Daily Inquiry & Response Trend */}
            <section className="rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] p-5 sm:p-6 flex flex-col justify-between min-h-[292px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-[21px] font-semibold text-[#1F2119]">
                    Inquiry &amp; response trend
                  </h2>
                  <p className="text-[12.5px] text-[#4D5044] mt-0.5">
                    Unique daily inquiries vs first genuine partner replies
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[12px] font-medium text-[#3F4237] shrink-0">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-[3px] bg-[#A7A08E]" />
                    Inquiries
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-[3px] bg-[#4E5D38]" />
                    Answered
                  </span>
                </div>
              </div>

              {loading && !summary ? (
                <div className="flex-1 flex items-center justify-center py-12 text-[13px] text-[#4D5044]">
                  Loading daily trend…
                </div>
              ) : !hasDailyActivity ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D6D0C2] bg-[#F4F1E8]/70 px-5 py-10 mt-5 text-center">
                  <Mail size={18} className="text-[#5E6B47] mb-2" />
                  <p className="text-[13.5px] font-semibold text-[#2D3025]">
                    No inquiries or replies in this period
                  </p>
                  <p className="text-[12.5px] text-[#4D5044] mt-1 max-w-xs">
                    Try choosing a wider date window or switching the country filter.
                  </p>
                </div>
              ) : (
                <div className="mt-5">
                  <div className="grid grid-cols-[28px_1fr] gap-2.5 items-stretch">
                    <div className="h-[164px] flex flex-col justify-between text-right font-mono text-[11px] leading-none text-[#4D5044] tabular-nums pr-0.5">
                      <span>{maxDaily}</span>
                      <span>{midDaily}</span>
                      <span>0</span>
                    </div>
                    <div className="relative h-[164px] min-w-0">
                      <div className="absolute inset-x-0 top-0 border-t border-dashed border-[#DFDAD0]" aria-hidden="true" />
                      <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#DFDAD0]" aria-hidden="true" />
                      <div
                        className={`relative z-10 h-full flex items-end border-b border-[#C5BFB0] ${
                          dailyTrend.length > 60 ? 'gap-[1px]' : 'gap-[3px] sm:gap-[4px]'
                        }`}
                        role="img"
                        aria-label="Daily inquiry and response trend chart"
                      >
                        {dailyTrend.map((pt) => {
                          const inqH = pt.inquiries > 0 ? Math.max(6, Math.round((pt.inquiries / maxDaily) * 100)) : 0;
                          const ansH = pt.answered > 0 ? Math.max(6, Math.round((pt.answered / maxDaily) * 100)) : 0;
                          const labelDate = formatTrendDateLabel(pt.day);
                          return (
                            <div
                              key={pt.day}
                              className="group relative flex-1 min-w-0 h-full flex items-end justify-center gap-[1px] sm:gap-[2px] rounded-t-sm hover:bg-[#ECE8DD]/60 transition-colors"
                              title={`${labelDate} (${pt.day}): ${pt.inquiries} inquiries, ${pt.answered} answered`}
                            >
                              <div
                                className="w-1/2 max-w-[14px] min-w-[2px] rounded-t-[3px] bg-[#A7A08E] group-hover:bg-[#8E8673] transition-colors"
                                style={{ height: `${inqH}%` }}
                              />
                              <div
                                className="w-1/2 max-w-[14px] min-w-[2px] rounded-t-[3px] bg-[#4E5D38] group-hover:bg-[#3B4829] transition-colors"
                                style={{ height: `${ansH}%` }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="pl-[38px] flex justify-between text-[11.5px] font-medium text-[#4D5044] mt-2.5 tabular-nums">
                    {trendTickIndices.map((idx) => (
                      <span key={dailyTrend[idx].day}>{formatTrendDateLabel(dailyTrend[idx].day)}</span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Time to first reply */}
            <section className="rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] p-5 sm:p-6 flex flex-col justify-between min-h-[292px]">
              <div className="flex-1 flex flex-col">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-serif text-[21px] font-semibold text-[#1F2119]">
                    Time to first reply
                  </h2>
                  {answeredTotalCount > 0 && (
                    <span className="text-[12px] font-medium text-[#4D5044] tabular-nums">
                      {formatNumber(answeredTotalCount)} answered
                    </span>
                  )}
                </div>

                {loading && !buckets ? (
                  <div className="flex-1 flex items-center justify-center py-12 text-[13px] text-[#4D5044]">
                    Loading reply times…
                  </div>
                ) : answeredTotalCount === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D6D0C2] bg-[#F4F1E8]/70 px-5 py-10 mt-5 text-center">
                    <Clock size={18} className="text-[#5E6B47] mb-2" />
                    <p className="text-[13.5px] font-semibold text-[#2D3025]">
                      No answered inquiries in this period
                    </p>
                    <p className="text-[12.5px] text-[#4D5044] mt-1 max-w-xs">
                      Reply-time distribution will appear once a partner sends a genuine response.
                    </p>
                  </div>
                ) : (
                  <div className="mt-6 space-y-4">
                    {[
                      { label: 'Under 5 min', count: buckets?.under_5 || 0, color: 'bg-[#3E5028]' },
                      { label: '5–15 min', count: buckets?.from_5_to_15 || 0, color: 'bg-[#56683D]' },
                      { label: '15–30 min', count: buckets?.from_15_to_30 || 0, color: 'bg-[#7D9361]' },
                      { label: 'Over 30 min', count: buckets?.over_30 || 0, color: 'bg-[#B8862F]' },
                    ].map((row) => {
                      const pct = Math.round((row.count / bucketTotal) * 100);
                      return (
                        <div key={row.label} className="grid grid-cols-[96px_1fr_72px] items-center gap-3 text-[13px]">
                          <span className="text-[#2D3025] font-medium whitespace-nowrap">{row.label}</span>
                          <div className="h-3.5 rounded-full bg-[#E6E2D7] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${row.color}`}
                              style={{ width: `${row.count > 0 ? Math.max(4, pct) : 0}%` }}
                            />
                          </div>
                          <span className="text-right font-mono text-[12px] text-[#3F4237] tabular-nums whitespace-nowrap">
                            {pct}% <span className="text-[#4D5044]">({row.count})</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-4 mt-5 border-t border-[#E4E0D6] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSubTab('inquiries')}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2D3025] hover:text-[#800020] transition-colors cursor-pointer"
                >
                  <span>{formatNumber(summary?.awaiting_reply_count)} inquiries awaiting a reply</span>
                  <ArrowRight size={14} />
                </button>
                {summary && (
                  <span className="text-[12px] font-mono text-[#4D5044]">
                    {summary.canceled_count} canceled · {summary.expired_count} expired · {summary.closed_count} closed
                  </span>
                )}
              </div>
            </section>
          </div>

          {/* Separate Personal Requests Card (original proposal timestamps, never double-counted) */}
          <section className="rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <h2 className="font-serif text-[20px] font-semibold text-[#1F2119]">
                Personal Requests (separate pipeline)
              </h2>
              <span className="text-[12px] font-medium text-[#4D5044]">
                Uses original proposal timestamps · Excluded from standard inquiries
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-[13px]">
              {[
                { k: 'Requests', v: formatNumber(personal?.requests_total) },
                { k: 'With proposal', v: formatNumber(personal?.answered_count) },
                { k: 'Response rate', v: formatPct(personal?.response_rate_pct) },
                { k: 'Avg. first proposal', v: formatDurationMinutes(personal?.avg_first_proposal_minutes) },
                { k: 'Median proposal', v: formatDurationMinutes(personal?.median_first_proposal_minutes) },
                { k: 'Cancelled / Expired', v: personal ? `${personal.cancelled_count} / ${personal.expired_count}` : '—' },
              ].map((item) => (
                <div key={item.k}>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#4D5044]">{item.k}</div>
                  <div className="mt-1 font-serif text-[26px] leading-tight text-[#1F2119] tabular-nums">{item.v}</div>
                </div>
              ))}
            </div>
            {!loading && personal && personal.requests_total === 0 && (
              <p className="mt-3 pt-3 border-t border-[#E6E2D7] text-[12.5px] text-[#4D5044]">
                No personal requests recorded in this period.
              </p>
            )}
          </section>

          {/* Creator-only Country Performance summary table */}
          {authority.canViewCountriesTab && effectiveCountryParam === null && (
            <section className="rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] overflow-hidden">
              <div className="px-5 py-4 flex items-center justify-between border-b border-[#E4E0D6]">
                <h2 className="font-serif text-[21px] font-semibold text-[#1F2119]">Country performance</h2>
                <button
                  type="button"
                  onClick={() => setSubTab('countries')}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2D3025] hover:text-[#800020] cursor-pointer"
                >
                  <span>View all</span>
                  <ArrowRight size={14} />
                </button>
              </div>
              <CountryPerformanceTable rows={(countries?.countries || []).slice(0, 6)} loading={loading} />
            </section>
          )}

          {/* Creator-only Data Quality & Discrepancy Reporting */}
          {quality && (
            <section className="rounded-2xl border border-[#DCD6C8] bg-[#F2EFE7] px-5 py-3.5 text-[12.5px] text-[#3F4237] flex flex-wrap gap-x-6 gap-y-1.5">
              <span className="font-semibold text-[#1F2119] uppercase tracking-[0.06em]">Creator data hygiene</span>
              <span>Country mismatches excluded: <strong className="font-mono text-[#1F2119]">{quality.country_mismatch_count}</strong></span>
              <span>Missing country: <strong className="font-mono text-[#1F2119]">{quality.missing_country_count}</strong></span>
              <span>ZZ excluded: <strong className="font-mono text-[#1F2119]">{quality.excluded_zz_count}</strong></span>
              <span>Synthetic excluded: <strong className="font-mono text-[#1F2119]">{quality.excluded_synthetic_count}</strong></span>
              <span>Converted PR deduplicated: <strong className="font-mono text-[#1F2119]">{quality.excluded_converted_personal_requests_count}</strong></span>
            </section>
          )}
        </div>
      )}

      {/* INQUIRIES TAB */}
      {subTab === 'inquiries' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <BreakdownCard title="Inquiries by domain" items={(inquiries?.by_domain || []).map((d) => ({ label: formatStatusLabel(d.domain), count: d.count }))} loading={loading} />
          <BreakdownCard title="Inquiries by status" items={(inquiries?.by_status || []).map((s) => ({ label: formatStatusLabel(s.status), count: s.count }))} loading={loading} />
          <BreakdownCard title="Match outcomes (offer attempts)" items={(inquiries?.match_outcomes || []).map((m) => ({ label: formatStatusLabel(m.status), count: m.count }))} loading={loading} />
          <BreakdownCard title="Personal Requests by status" items={(inquiries?.personal_requests_by_status || []).map((p) => ({ label: formatStatusLabel(p.status), count: p.count }))} loading={loading} />
        </div>
      )}

      {/* PARTNERS TAB */}
      {subTab === 'partners' && (
        <section className="rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E0D6]">
            <h2 className="font-serif text-[21px] font-semibold text-[#1F2119]">Partner responsiveness</h2>
            <p className="text-[12.5px] text-[#4D5044] mt-0.5">
              Genuine partner responses only (counter_by_visitor excluded). Multi-offer inquiries count offers separately from unique inquiries.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] min-w-[780px]">
              <thead className="border-b border-[#E4E0D6] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4D5044]">
                <tr>
                  <th className="px-5 py-3">Partner</th>
                  <th className="px-3 py-3 text-right">Offers</th>
                  <th className="px-3 py-3 text-right">Answered</th>
                  <th className="px-3 py-3 text-right">Decl / Exp / Wdn</th>
                  <th className="px-3 py-3">Response rate</th>
                  <th className="px-3 py-3 text-right">Avg / Median</th>
                  <th className="px-5 py-3 text-right">PR props</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DE]">
                {(partners?.partners || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-[#4D5044]">
                      {loading ? 'Loading partner performance…' : 'No partner offer activity in this scope and window.'}
                    </td>
                  </tr>
                ) : (
                  (partners?.partners || []).map((p) => (
                    <tr key={p.partner_id} className="hover:bg-black/[0.015]">
                      <td className="px-5 py-3">
                        <div className="font-medium text-[#1F2119]">{p.name}</div>
                        <div className="text-[11.5px] font-mono text-[#4D5044]">
                          {p.country_code} {p.public_code ? `· ${p.public_code}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">{formatNumber(p.offers_count)}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">{formatNumber(p.answered_offers)}</td>
                      <td className="px-3 py-3 text-right font-mono text-[12px] text-[#3F4237] tabular-nums">
                        {p.declined_offers} / {p.expired_offers} / {p.withdrawn_offers}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2 min-w-[140px]">
                          <span className="font-mono text-[12px] w-12 tabular-nums text-[#3F4237]">{formatPct(p.response_rate_pct)}</span>
                          <div className="flex-1 h-2.5 rounded-full bg-[#E6E2D7] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#4E5D38]"
                              style={{ width: `${Math.min(100, Math.max(0, p.response_rate_pct || 0))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[12px] tabular-nums whitespace-nowrap">
                        {formatDurationMinutes(p.avg_first_reply_minutes)} / {formatDurationMinutes(p.median_first_reply_minutes)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{formatNumber(p.pr_proposals_count)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* COUNTRIES TAB (GLOBAL CREATOR ONLY) */}
      {subTab === 'countries' && authority.canViewCountriesTab && (
        <section className="rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E0D6]">
            <h2 className="font-serif text-[21px] font-semibold text-[#1F2119]">Country performance</h2>
            <p className="text-[12.5px] text-[#4D5044] mt-0.5">
              Non-test countries only (ZZ excluded). Discrepancy counts reflect conflicting recommendation or service-area country codes.
            </p>
          </div>
          <CountryPerformanceTable rows={countries?.countries || []} loading={loading} showDetails />
        </section>
      )}
    </div>
  );
}

function BreakdownCard({
  title,
  items,
  loading,
}: {
  title: string;
  items: Array<{ label: string; count: number }>;
  loading: boolean;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section className="rounded-2xl border border-[#DDD8CC] bg-[#FAF9F5] p-5">
      <h2 className="font-serif text-[19px] font-semibold text-[#1F2119] mb-4">{title}</h2>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D6D0C2] bg-[#F4F1E8]/70 px-4 py-6 text-center text-[13px] text-[#4D5044]">
          {loading ? 'Loading…' : 'No records in this period.'}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.label} className="grid grid-cols-[140px_1fr_48px] items-center gap-3 text-[13px]">
              <span className="text-[#2D3025] font-medium truncate">{item.label}</span>
              <div className="h-2.5 rounded-full bg-[#E6E2D7] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#4E5D38]"
                  style={{ width: `${Math.round((item.count / max) * 100)}%` }}
                />
              </div>
              <span className="text-right font-mono text-[12px] text-[#3F4237] tabular-nums">
                {formatNumber(item.count)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function CountryPerformanceTable({
  rows,
  loading,
  showDetails = false,
}: {
  rows: Array<{
    country_code: string;
    name_en: string;
    public_launch_status: string;
    inquiries_total: number;
    answered_count: number;
    awaiting_reply_count: number;
    canceled_count: number;
    closed_count: number;
    expired_count: number;
    response_rate_pct: number | null;
    avg_first_reply_minutes: number | null;
    median_first_reply_minutes: number | null;
    personal_requests_total: number;
    country_mismatch_count: number;
  }>;
  loading: boolean;
  showDetails?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px] min-w-[680px]">
        <thead className="border-b border-[#E4E0D6] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4D5044]">
          <tr>
            <th className="px-5 py-3">Destination</th>
            <th className="px-3 py-3 text-right">Inquiries</th>
            <th className="px-3 py-3 text-right">Answered</th>
            <th className="px-3 py-3">Response rate</th>
            <th className="px-3 py-3 text-right">Avg. first reply</th>
            {showDetails && <th className="px-3 py-3 text-right">Median</th>}
            {showDetails && <th className="px-3 py-3 text-right">PR</th>}
            {showDetails && <th className="px-5 py-3 text-right">Mismatch</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#ECE8DE]">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={showDetails ? 8 : 5} className="px-5 py-10 text-center text-[#4D5044]">
                {loading ? 'Loading country performance…' : 'No operational countries available.'}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.country_code} className="hover:bg-black/[0.015]">
                <td className="px-5 py-3 font-medium text-[#1F2119]">
                  <span className="inline-flex items-center gap-2">
                    <span>{getCountryFlagEmoji(row.country_code)}</span>
                    <span>{row.name_en}</span>
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{formatNumber(row.inquiries_total)}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{formatNumber(row.answered_count)}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2.5 min-w-[160px]">
                    <span className="font-mono text-[12px] w-12 tabular-nums text-[#3F4237]">{formatPct(row.response_rate_pct)}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-[#E6E2D7] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4E5D38]"
                        style={{ width: `${Math.min(100, Math.max(0, row.response_rate_pct || 0))}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">{formatDurationMinutes(row.avg_first_reply_minutes)}</td>
                {showDetails && <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">{formatDurationMinutes(row.median_first_reply_minutes)}</td>}
                {showDetails && <td className="px-3 py-3 text-right font-mono tabular-nums">{formatNumber(row.personal_requests_total)}</td>}
                {showDetails && (
                  <td className={`px-5 py-3 text-right font-mono tabular-nums ${row.country_mismatch_count > 0 ? 'text-[#800020] font-semibold' : 'text-[#4D5044]'}`}>
                    {formatNumber(row.country_mismatch_count)}
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default StudioIntelligence;
