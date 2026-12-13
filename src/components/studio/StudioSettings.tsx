import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Globe,
  Database,
  Lock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Compass,
  UserPlus,
  XCircle,
  Ban,
} from 'lucide-react';
import {
  StudioUserSession,
  CanonicalStudioRole,
  CANONICAL_STUDIO_ROLE_MAP,
} from './types';
import { CountryIsoCode, COUNTRIES } from '../../config/countries';
import {
  StudioCountryScopeResult,
  updateCountryFranchiseGovernance,
} from '../../lib/studioCountryScopeService';
import {
  StudioOnboardingRequestRecord,
  StudioRequestedCountryCode,
  EligibleOnboardingCountry,
  fetchStudioOnboardingRequests,
  reviewStudioOnboardingRequest,
} from '../../lib/studioOnboardingService';

interface StudioSettingsProps {
  session: StudioUserSession;
  activeCountryCode?: CountryIsoCode;
  countryScope?: StudioCountryScopeResult;
  onSelectCountry?: (code: CountryIsoCode) => void;
  onRefreshCountryScope?: () => Promise<void> | void;
}

const CANONICAL_ROLE_OPTIONS: { value: CanonicalStudioRole; label: string }[] = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'curator', label: 'Curator' },
  { value: 'editorial_lead', label: 'Editor' },
  { value: 'translator', label: 'Translator' },
  { value: 'partner_manager', label: 'Partner Manager' },
  { value: 'release_manager', label: 'Release Manager' },
];

export function StudioSettings({
  session,
  activeCountryCode = 'RS',
  countryScope,
  onSelectCountry,
  onRefreshCountryScope,
}: StudioSettingsProps) {
  const [updatingCode, setUpdatingCode] = useState<CountryIsoCode | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Super Admin Operator Onboarding Approvals state
  const [onboardingRequests, setOnboardingRequests] = useState<StudioOnboardingRequestRecord[]>([]);
  const [eligibleOnboardingCountries, setEligibleOnboardingCountries] = useState<EligibleOnboardingCountry[]>([]);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [onboardingFeedback, setOnboardingFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [draftAssignments, setDraftAssignments] = useState<
    Record<string, { role: CanonicalStudioRole; country: StudioRequestedCountryCode; canPublish: boolean }>
  >({});

  const isSuperAdmin = session.role === 'Super Admin' || Boolean(countryScope?.isSuperAdmin);
  const countriesList = countryScope?.allowedCountries || [];

  // Dynamic country options sourced from public.countries (via studio_onboarding or existing countryScope)
  const dynamicCountryOptions: EligibleOnboardingCountry[] =
    eligibleOnboardingCountries.length > 0
      ? eligibleOnboardingCountries
      : countriesList
          .filter((c) => c.publicLaunchStatus !== 'SUSPENDED')
          .map((c) => ({
            code: String(c.countryCode).toUpperCase(),
            name_en: c.nameEn,
            public_launch_status: c.publicLaunchStatus,
          }));

  const loadOnboardingRequests = useCallback(async () => {
    if (!isSuperAdmin) return;
    setOnboardingLoading(true);
    setOnboardingError(null);
    const res = await fetchStudioOnboardingRequests();
    setOnboardingLoading(false);
    if (!res.success) {
      setOnboardingError(res.error || 'Could not load Studio onboarding requests.');
      return;
    }
    setOnboardingRequests(res.requests);
    setEligibleOnboardingCountries(res.eligibleCountries);
    setDraftAssignments((prev) => {
      const next = { ...prev };
      for (const req of res.requests) {
        if (!next[req.id]) {
          next[req.id] = {
            role: req.assigned_role || req.requested_role,
            country: req.assigned_country_code || req.requested_country_code,
            canPublish: Boolean(req.can_publish_public),
          };
        }
      }
      return next;
    });
  }, [isSuperAdmin]);

  useEffect(() => {
    if (isSuperAdmin) {
      void loadOnboardingRequests();
    }
  }, [isSuperAdmin, loadOnboardingRequests]);

  const handleReviewRequest = async (
    req: StudioOnboardingRequestRecord,
    decision: 'approve' | 'reject' | 'revoke'
  ) => {
    if (!isSuperAdmin) return;
    setProcessingRequestId(req.id);
    setOnboardingFeedback(null);

    const draft = draftAssignments[req.id] || {
      role: req.assigned_role || req.requested_role,
      country: req.assigned_country_code || req.requested_country_code,
      canPublish: Boolean(req.can_publish_public),
    };

    const res = await reviewStudioOnboardingRequest({
      requestId: req.id,
      decision,
      assignedRole: decision === 'approve' ? draft.role : undefined,
      assignedCountryCode: decision === 'approve' ? draft.country : undefined,
      canPublishPublic: decision === 'approve' ? draft.canPublish : false,
    });

    setProcessingRequestId(null);

    if (!res.success) {
      setOnboardingFeedback({
        type: 'error',
        text: res.error || 'Could not complete onboarding review action.',
      });
      return;
    }

    setOnboardingFeedback({
      type: 'success',
      text:
        res.message ||
        (decision === 'approve'
          ? `Approved ${req.email} as ${CANONICAL_STUDIO_ROLE_MAP[draft.role]} (${draft.country}).`
          : decision === 'reject'
            ? `Declined onboarding request for ${req.email}.`
            : `Revoked Studio access for ${req.email}.`),
    });

    await loadOnboardingRequests();
  };

  const pendingOnboardingCount = onboardingRequests.filter(
    (r) => r.status === 'pending_approval'
  ).length;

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

      {/* Super Admin Studio Operator Onboarding & Access Approvals */}
      {isSuperAdmin && (
        <div className="bg-white border border-[#E5E3DB] rounded-3xl p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E3DB] pb-4">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest font-bold text-[#8A1F1F] block">
                STUDIO ACCESS GOVERNANCE · OPTION B ONBOARDING
              </span>
              <h2 className="font-serif font-bold text-xl text-[#1E2E20] mt-0.5 flex items-center gap-2">
                <UserPlus size={18} className="text-[#C5A059]" />
                <span>Studio Operator Onboarding &amp; Approvals</span>
              </h2>
              <p className="text-xs text-[#8C8A7D] mt-1">
                New Studio operators verify with the shared initial credentials, establish their own personal email &amp; password, verify email ownership, and await your role activation here.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span
                className={`px-3 py-1.5 rounded-xl font-mono text-[10px] font-bold uppercase border ${
                  pendingOnboardingCount > 0
                    ? 'bg-[#FFF8E1] text-[#B45309] border-[#FFE082]'
                    : 'bg-[#FAF9F5] text-[#57534E] border-[#E5E3DB]'
                }`}
              >
                {pendingOnboardingCount} Pending
              </span>

              <button
                type="button"
                onClick={() => void loadOnboardingRequests()}
                disabled={onboardingLoading}
                title="Refresh operator onboarding queue"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-[#FAF9F5] border border-[#E5E3DB] hover:border-[#23251E] text-[#1E2E20] flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
              >
                <RefreshCw size={14} className={onboardingLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {onboardingFeedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-mono ${
                onboardingFeedback.type === 'success'
                  ? 'bg-[#E8F5E9] border-[#C8E6C9] text-[#1B5E20]'
                  : 'bg-[#FFEBEE] border-[#FFCDD2] text-[#C62828]'
              }`}
            >
              {onboardingFeedback.text}
            </div>
          )}

          {onboardingError && (
            <div className="p-4 rounded-2xl bg-[#FFF8E1] border border-[#FFE082] text-xs text-[#78350F] space-y-1.5">
              <div className="font-mono font-bold flex items-center gap-1.5">
                <AlertTriangle size={14} />
                <span>Studio Onboarding Service Not Yet Active</span>
              </div>
              <p className="leading-relaxed">
                {onboardingError}
              </p>
              <p className="font-mono text-[11px] text-[#78350F]/90">
                Ensure onboarding migrations are applied, Edge Function secrets are configured, and <code className="px-1 py-0.5 bg-white/70 rounded">studio_onboarding</code> is deployed.
              </p>
            </div>
          )}

          {!onboardingError && onboardingRequests.length === 0 && !onboardingLoading && (
            <div className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] text-xs font-mono text-[#8C8A7D] text-center">
              No operator onboarding requests recorded yet. When a new team member completes First-Time Studio Entry, their approval request will appear here.
            </div>
          )}

          {onboardingRequests.length > 0 && (
            <div className="space-y-3">
              {onboardingRequests.map((req) => {
                const draft = draftAssignments[req.id] || {
                  role: req.assigned_role || req.requested_role,
                  country: req.assigned_country_code || req.requested_country_code,
                  canPublish: Boolean(req.can_publish_public),
                };
                const isBusy = processingRequestId === req.id;
                const isSelfRow = req.email.toLowerCase() === session.email.toLowerCase();
                const isEmailVerified = req.status !== 'pending_approval' || Boolean(req.email_verified);

                return (
                  <div
                    key={req.id}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      req.status === 'pending_approval'
                        ? 'bg-[#FAF9F5] border-[#C5A059]/60'
                        : 'bg-white border-[#E5E3DB]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif font-bold text-base text-[#1E2E20]">
                            {req.full_name}
                          </span>
                          <span className="font-mono text-xs text-[#57534E]">
                            {req.email}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-[#8C8A7D] mt-0.5">
                          Requested: <strong className="text-[#1E2E20]">{CANONICAL_STUDIO_ROLE_MAP[req.requested_role]}</strong> ({req.requested_country_code}) · Submitted {new Date(req.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {req.status === 'pending_approval' && (
                          <span
                            className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold uppercase border ${
                              isEmailVerified
                                ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                                : 'bg-[#FFF8E1] text-[#B45309] border-[#FFE082]'
                            }`}
                          >
                            {isEmailVerified ? 'Email Verified' : 'Awaiting Email Verification'}
                          </span>
                        )}

                        <span
                          className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold uppercase border ${
                            req.status === 'pending_approval'
                              ? 'bg-[#FFF8E1] text-[#B45309] border-[#FFE082]'
                              : req.status === 'approved'
                                ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]'
                                : 'bg-[#FFEBEE] text-[#C62828] border-[#FFCDD2]'
                          }`}
                        >
                          {req.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    {isSelfRow && (
                      <p className="text-[11px] font-mono text-[#8A1F1F]">
                        Self-review protection active: administrators cannot modify or revoke their own account here.
                      </p>
                    )}

                    {req.status === 'pending_approval' && (
                      <div className="pt-2 border-t border-[#E5E3DB] space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-1">
                              Confirm Assigned Role
                            </label>
                            <select
                              value={draft.role}
                              disabled={isSelfRow}
                              onChange={(e) =>
                                setDraftAssignments((prev) => ({
                                  ...prev,
                                  [req.id]: {
                                    ...draft,
                                    role: e.target.value as CanonicalStudioRole,
                                  },
                                }))
                              }
                              className="w-full h-11 px-3 bg-white border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] outline-none focus:border-[#23251E] disabled:opacity-50"
                            >
                              {CANONICAL_ROLE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-1">
                              Confirm Country Scope
                            </label>
                            <select
                              value={draft.country}
                              disabled={isSelfRow || dynamicCountryOptions.length === 0}
                              onChange={(e) =>
                                setDraftAssignments((prev) => ({
                                  ...prev,
                                  [req.id]: {
                                    ...draft,
                                    country: e.target.value,
                                  },
                                }))
                              }
                              className="w-full h-11 px-3 bg-white border border-[#E5E3DB] rounded-xl text-xs font-mono text-[#1E2E20] outline-none focus:border-[#23251E] disabled:opacity-50"
                            >
                              {dynamicCountryOptions.map((opt) => (
                                <option key={opt.code} value={opt.code}>
                                  {opt.code} — {opt.name_en}
                                </option>
                              ))}
                              <option value="ALL">ALL — Multi-Country (Separately Authorized)</option>
                            </select>
                          </div>
                        </div>

                        {draft.role !== 'super_admin' && (
                          <label className="inline-flex items-center gap-2 text-xs font-mono text-[#57534E] cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={isSelfRow}
                              checked={draft.canPublish}
                              onChange={(e) =>
                                setDraftAssignments((prev) => ({
                                  ...prev,
                                  [req.id]: {
                                    ...draft,
                                    canPublish: e.target.checked,
                                  },
                                }))
                              }
                              className="w-4 h-4 accent-[#23251E]"
                            />
                            <span>Allow Direct Public Publish in assigned country scope</span>
                          </label>
                        )}

                        {!isEmailVerified && (
                          <p className="text-[11px] font-mono text-[#B45309]">
                            Approval stays locked until the applicant verifies ownership of their email address.
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isBusy || isSelfRow}
                            onClick={() => void handleReviewRequest(req, 'reject')}
                            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#FFCDD2] bg-white hover:bg-[#FFEBEE] text-[#C62828] font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <XCircle size={14} />
                            <span>Reject</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy || isSelfRow || !isEmailVerified || dynamicCountryOptions.length === 0}
                            onClick={() => void handleReviewRequest(req, 'approve')}
                            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#23251E] hover:bg-[#32352B] text-white font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <CheckCircle2 size={14} className="text-[#C5A059]" />
                            <span>{isBusy ? 'Processing...' : 'Approve Access'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {req.status === 'approved' && (
                      <div className="pt-2 border-t border-[#E5E3DB] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#57534E]">
                        <span>
                          Active Role:{' '}
                          <strong className="text-[#1E2E20]">
                            {req.assigned_role ? CANONICAL_STUDIO_ROLE_MAP[req.assigned_role] : 'Assigned'}
                          </strong>{' '}
                          ({req.assigned_country_code || req.requested_country_code})
                        </span>

                        <button
                          type="button"
                          disabled={isBusy || isSelfRow}
                          onClick={() => void handleReviewRequest(req, 'revoke')}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#E5E3DB] hover:border-[#C62828] hover:text-[#C62828] text-[#57534E] font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                        >
                          <Ban size={12} />
                          <span>{isBusy ? 'Revoking...' : 'Revoke Access'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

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

