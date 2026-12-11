import React, { useState } from 'react';
import { ShieldCheck, Globe, Database, Lock, CheckCircle2, AlertTriangle, RefreshCw, Compass } from 'lucide-react';
import { StudioUserSession } from './types';
import { CountryIsoCode, COUNTRIES } from '../../config/countries';
import {
  StudioCountryScopeResult,
  updateCountryFranchiseGovernance,
} from '../../lib/studioCountryScopeService';

interface StudioSettingsProps {
  session: StudioUserSession;
  activeCountryCode?: CountryIsoCode;
  countryScope?: StudioCountryScopeResult;
  onSelectCountry?: (code: CountryIsoCode) => void;
  onRefreshCountryScope?: () => Promise<void> | void;
}

export function StudioSettings({
  session,
  activeCountryCode = 'RS',
  countryScope,
  onSelectCountry,
  onRefreshCountryScope,
}: StudioSettingsProps) {
  const [updatingCode, setUpdatingCode] = useState<CountryIsoCode | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isSuperAdmin = session.role === 'Super Admin' || Boolean(countryScope?.isSuperAdmin);
  const countriesList = countryScope?.allowedCountries || [];

  const handleToggleFranchisePublish = async (code: CountryIsoCode, currentVal: boolean) => {
    if (!isSuperAdmin) return;
    setUpdatingCode(code);
    setFeedback(null);
    const res = await updateCountryFranchiseGovernance(code, {
      allowFranchiseDirectPublish: !currentVal,
    });
    setUpdatingCode(null);
    if (res.success) {
      setFeedback({
        type: 'success',
        text: `Updated ${code} franchise direct-publish permission to ${!currentVal ? 'ENABLED' : 'GROUP APPROVAL REQUIRED'}.`,
      });
      await onRefreshCountryScope?.();
    } else {
      setFeedback({
        type: 'error',
        text: res.error || 'Could not update Supabase countries table. Run the multi-country SQL migration first.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-serif text-2xl font-bold text-[#1E2E20] tracking-tight">
          Studio Operations Settings
        </h1>
        <p className="text-[#8C8A7D] text-xs sm:text-sm font-sans mt-0.5">
          System preferences, IDEMO Group multi-country franchise governance, dataset versions, and constitutional protocols.
        </p>
      </div>

      {/* IDEMO Group Multi-Country & Franchise Governance (Super Admin) */}
      {isSuperAdmin && (
        <div className="bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E3DB] pb-4">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest font-bold text-[#C5A059] block">
                IDEMO GROUP HOLDING · SUPREME GOVERNANCE
              </span>
              <h2 className="font-serif font-bold text-xl text-[#1E2E20] mt-0.5">
                Multi-Country &amp; Franchise Release Controls
              </h2>
              <p className="text-xs text-[#8C8A7D] mt-1">
                Control which national Studios can publish directly versus requiring IDEMO Group central approval.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span
                className={`px-3 py-1.5 rounded-xl font-mono text-[10px] font-bold uppercase border flex items-center gap-1.5 ${
                  countryScope?.migrationPending
                    ? 'bg-[#FFF8E1] text-[#B45309] border-[#FFE082]'
                    : 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                }`}
              >
                {countryScope?.migrationPending ? (
                  <>
                    <AlertTriangle size={12} />
                    <span>DB Migration Pending</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={12} />
                    <span>Supabase Multi-Country Live</span>
                  </>
                )}
              </span>

              {onRefreshCountryScope && (
                <button
                  type="button"
                  onClick={() => onRefreshCountryScope()}
                  title="Refresh country governance from Supabase"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] hover:border-[#23251E] text-[#1E2E20] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <RefreshCw size={14} />
                </button>
              )}
            </div>
          </div>

          {countryScope?.migrationPending && (
            <div className="p-4 rounded-2xl bg-[#FFF8E1] border border-[#FFE082] text-xs font-mono text-[#78350F] space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Database size={14} />
                <span>Action Required to Sync Supabase Multi-Country Tables</span>
              </div>
              <p className="font-sans text-[12px] leading-relaxed text-[#78350F]/90">
                Studio is running Montenegro in isolated preview mode. Run{' '}
                <code className="px-1.5 py-0.5 rounded bg-white/70 font-mono text-[11px]">
                  supabase/migrations/20261209000000_multi_country_franchise_foundation.sql
                </code>{' '}
                in your Supabase SQL Editor to activate live database persistence, Montenegro&apos;s 6 Service Areas, and Franchise RLS.
              </p>
            </div>
          )}

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-mono ${
                feedback.type === 'success'
                  ? 'bg-[#E8F5E9] border-[#C8E6C9] text-[#1B5E20]'
                  : 'bg-[#FFEBEE] border-[#FFCDD2] text-[#C62828]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {COUNTRIES.map((cfg) => {
              const liveEntry = countriesList.find((c) => c.countryCode === cfg.countryCode);
              const isSelected = activeCountryCode === cfg.countryCode;
              const launchStatus = liveEntry?.publicLaunchStatus || cfg.publicLaunchStatus;
              const directPublish = liveEntry?.allowFranchiseDirectPublish ?? cfg.allowFranchiseDirectPublishByDefault;

              return (
                <div
                  key={cfg.countryCode}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'bg-[#FAF9F5] border-[#23251E] ring-1 ring-[#23251E]/15'
                      : 'bg-white border-[#E5E3DB]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Globe size={15} className="text-[#C5A059]" />
                        <span className="font-serif font-bold text-base text-[#1E2E20]">
                          {cfg.brandTitle}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md font-mono text-[9px] font-bold uppercase border ${
                          launchStatus === 'LIVE'
                            ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                            : launchStatus === 'STUDIO_DRAFT'
                              ? 'bg-[#FFF8E1] text-[#B45309] border-[#FFE082]'
                              : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                        }`}
                      >
                        {launchStatus}
                      </span>
                    </div>

                    <p className="text-[11px] font-mono text-[#8C8A7D]">
                      ISO: {cfg.countryCode} · {cfg.currencySymbol} · {cfg.phonePrefix} · {cfg.serviceAreas.length} Regions
                    </p>

                    <div className="pt-2 border-t border-[#E5E3DB] flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-[#57534E]">Franchise Direct Publish:</span>
                      <button
                        type="button"
                        disabled={updatingCode === cfg.countryCode}
                        onClick={() => handleToggleFranchisePublish(cfg.countryCode, directPublish)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase border transition-colors cursor-pointer disabled:opacity-50 ${
                          directPublish
                            ? 'bg-[#E8F5E9] text-[#1B5E20] border-[#A5D6A7]'
                            : 'bg-[#FAF9F5] text-[#8A1F1F] border-[#E5E3DB] hover:border-[#8A1F1F]'
                        }`}
                      >
                        {updatingCode === cfg.countryCode
                          ? 'Saving...'
                          : directPublish
                            ? 'Delegated'
                            : 'Group Approval'}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectCountry?.(cfg.countryCode)}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-xl font-mono text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#23251E] text-[#C5A059]'
                        : 'bg-[#FAF9F5] hover:bg-[#23251E] text-[#1E2E20] hover:text-white border border-[#E5E3DB]'
                    }`}
                  >
                    {isSelected ? `Active Workspace (${cfg.countryCode})` : `Open ${cfg.name.en} Workspace`}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E3DB]">
            <p className="text-[11px] font-sans text-[#8C8A7D]">
              Public Country Selector stays hidden until at least 2 countries are marked <strong>LIVE</strong> (Apple Guideline 2.1 protection).
            </p>
            <a
              href="/?selector_preview=true"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] hover:border-[#23251E] text-[#1E2E20] font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"
            >
              <Compass size={14} className="text-[#8A1F1F]" />
              <span>Preview 3-Country Selector</span>
            </a>
          </div>
        </div>
      )}

      <div className="bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs space-y-6">
        {/* Active Session info */}
        <div className="border-b border-[#E5E3DB] pb-5">
          <span className="text-[10px] font-mono uppercase font-bold text-[#8C8A7D]">
            OPERATOR SESSION
          </span>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-lg text-[#1E2E20]">{session.name}</h3>
              <p className="text-xs font-mono text-[#8C8A7D]">{session.email} • Role: <strong className="text-[#8A1F1F]">{session.role}</strong></p>
            </div>
            <span className="px-3 py-1 bg-[#23251E] text-white rounded-xl text-xs font-mono font-bold flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#C5A059]" />
              <span>Authenticated</span>
            </span>
          </div>
        </div>

        {/* System Configuration Options */}
        <div className="space-y-4">
          <h4 className="font-serif font-bold text-base text-[#1E2E20]">
            System Governance Directives
          </h4>

          <div className="space-y-3 font-mono text-xs">
            <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-[#1E2E20] flex items-center gap-1.5">
                  <Lock size={13} className="text-[#C5A059]" />
                  <span>Core Engine Architecture Freeze (Principle 26)</span>
                </span>
                <span className="text-[11px] text-[#8C8A7D]">No structural modifications to package manager or storage engines allowed.</span>
              </div>
              <span className="px-2.5 py-1 bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] rounded-md font-bold text-[10px] shrink-0">
                ENFORCED
              </span>
            </div>

            <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-[#1E2E20] block">Privacy-First Policy</span>
                <span className="text-[11px] text-[#8C8A7D]">Zero tracking scripts or remote user profiling.</span>
              </div>
              <span className="px-2.5 py-1 bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] rounded-md font-bold text-[10px] shrink-0">
                ACTIVE
              </span>
            </div>

            <div className="p-4 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-[#1E2E20] block">Editorial Luxury Design System</span>
                <span className="text-[11px] text-[#8C8A7D]">Strict visual standards with warm neutral palette #FAF9F5.</span>
              </div>
              <span className="px-2.5 py-1 bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] rounded-md font-bold text-[10px] shrink-0">
                VALIDATED
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

