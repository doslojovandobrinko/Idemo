/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — GLOBAL CREATOR PARTNER ONBOARDING CONTROLS
 * Governance Version 1.3 — Strictly visible ONLY to the single verified active Global Creator.
 *
 * Allows the Global Creator to manage per-country partner onboarding directly inside
 * IDEMO Studio without terminal commands or manual JWT copying:
 *   - Activate onboarding
 *   - Pause onboarding
 *   - Set or rotate activation PIN (IDEMO-<ISO2>, never stored or echoed)
 *   - Revoke onboarding access
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Play,
  Pause,
  Ban,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import type { StudioCountryScopeResult } from '../../lib/studioCountryScopeService';
import {
  creatorProvisionOnboardingTemplate,
  creatorRevokeOnboardingTemplate,
  creatorRotateOnboardingTemplatePin,
  creatorSetCountryPartnerOnboarding,
  fetchCreatorCountryOnboardingStatuses,
  isVerifiedGlobalCreatorScope,
  validateOnboardingTemplatePin,
  type CreatorCountryOnboardingStatusRow,
  type CredentialConfiguredDisplay,
  type TemplateLifecycleDisplay,
} from '../../lib/creatorPartnerOnboardingAdminService';

export interface StudioCreatorPartnerOnboardingControlsProps {
  countryScope?: StudioCountryScopeResult;
  onRefreshCountryScope?: () => Promise<void> | void;
  /** Optional initial rows override for deterministic preview/testing */
  initialRowsOverride?: CreatorCountryOnboardingStatusRow[];
}

type PendingActionKind = 'activate' | 'pause' | 'pin' | 'revoke';

interface PendingActionModalState {
  kind: PendingActionKind;
  row: CreatorCountryOnboardingStatusRow;
}

export function StudioCreatorPartnerOnboardingControls({
  countryScope,
  onRefreshCountryScope,
  initialRowsOverride,
}: StudioCreatorPartnerOnboardingControlsProps) {
  const isCreator = isVerifiedGlobalCreatorScope(countryScope);

  const [rows, setRows] = useState<CreatorCountryOnboardingStatusRow[]>(initialRowsOverride ?? []);
  const [loading, setLoading] = useState<boolean>(!initialRowsOverride);
  const [readNotice, setReadNotice] = useState<string | undefined>(undefined);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingActionModalState | null>(null);
  const [pinInput, setPinInput] = useState<string>('');
  const [reasonInput, setReasonInput] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Track session-confirmed template/credential overrides after Creator RPC mutations
  const [sessionStateMap, setSessionStateMap] = useState<
    Record<
      string,
      {
        onboardingEnabled?: boolean;
        templateStatus?: TemplateLifecycleDisplay;
        credentialStatus?: CredentialConfiguredDisplay;
      }
    >
  >({});

  const loadStatuses = useCallback(async () => {
    if (!isCreator || initialRowsOverride !== undefined) return;
    setLoading(true);
    const res = await fetchCreatorCountryOnboardingStatuses(countryScope);
    if (res.authorized) {
      setRows(res.rows);
      setReadNotice(res.readNotice);
    } else {
      setRows([]);
    }
    setLoading(false);
  }, [isCreator, countryScope, initialRowsOverride]);

  useEffect(() => {
    if (!isCreator) {
      setRows([]);
      setPendingAction(null);
      setPinInput('');
      return;
    }
    if (initialRowsOverride !== undefined) {
      setRows(initialRowsOverride);
      setLoading(false);
      return;
    }
    void loadStatuses();
  }, [isCreator, loadStatuses, initialRowsOverride]);

  // STRICT CREATOR-ONLY VISIBILITY GATE: NEVER render for any non-Creator user (including generic Super Admin)
  if (!isCreator) {
    return null;
  }

  const openModal = (kind: PendingActionKind, row: CreatorCountryOnboardingStatusRow) => {
    setFeedback(null);
    setPinInput('');
    setReasonInput('');
    setPendingAction({ kind, row });
  };

  const closeModal = () => {
    if (submitting) return;
    setPinInput('');
    setReasonInput('');
    setPendingAction(null);
  };

  const applySessionPatch = (
    countryCode: string,
    patch: {
      onboardingEnabled?: boolean;
      templateStatus?: TemplateLifecycleDisplay;
      credentialStatus?: CredentialConfiguredDisplay;
    }
  ) => {
    setSessionStateMap((prev) => ({
      ...prev,
      [countryCode]: {
        ...(prev[countryCode] || {}),
        ...patch,
      },
    }));
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;

    const { kind, row } = pendingAction;
    const cc = row.countryCode;
    const cleanPin = pinInput.trim();
    const cleanReason = reasonInput.trim();

    if (kind === 'pin') {
      const check = validateOnboardingTemplatePin(cleanPin);
      if (!check.valid) {
        setFeedback({ type: 'error', text: check.error || 'Enter a valid 4-digit PIN.' });
        return;
      }
    }

    setSubmitting(true);
    setFeedback(null);
    // Immediately clear plaintext PIN from component state before/after network round-trip
    setPinInput('');

    try {
      if (kind === 'activate') {
        // Optional inline PIN if Creator wants to provision/reactivate + enable in one guided action
        if (cleanPin.length > 0) {
          const pinCheck = validateOnboardingTemplatePin(cleanPin);
          if (!pinCheck.valid) {
            setFeedback({ type: 'error', text: pinCheck.error || 'Enter a valid 4-digit PIN.' });
            setSubmitting(false);
            return;
          }
          const provRes = await creatorProvisionOnboardingTemplate({
            countryScope,
            countryCode: cc,
            initialPin: cleanPin,
            reason: cleanReason || `Provisioned ${row.onboardingCode} prior to activation`,
          });
          if (!provRes.success) {
            setFeedback({ type: 'error', text: provRes.message });
            setSubmitting(false);
            return;
          }
          applySessionPatch(cc, {
            templateStatus: 'active',
            credentialStatus: 'configured',
          });
        }

        const res = await creatorSetCountryPartnerOnboarding({
          countryScope,
          countryCode: cc,
          enabled: true,
          reason: cleanReason || undefined,
        });
        if (!res.success) {
          setFeedback({ type: 'error', text: res.message });
        } else {
          applySessionPatch(cc, {
            onboardingEnabled: true,
            templateStatus: 'active',
            credentialStatus: 'configured',
          });
          setFeedback({ type: 'success', text: res.message });
          setPendingAction(null);
          await loadStatuses();
          await onRefreshCountryScope?.();
        }
      } else if (kind === 'pause') {
        const res = await creatorSetCountryPartnerOnboarding({
          countryScope,
          countryCode: cc,
          enabled: false,
          reason: cleanReason || undefined,
        });
        if (!res.success) {
          setFeedback({ type: 'error', text: res.message });
        } else {
          applySessionPatch(cc, { onboardingEnabled: false });
          setFeedback({ type: 'success', text: res.message });
          setPendingAction(null);
          await loadStatuses();
          await onRefreshCountryScope?.();
        }
      } else if (kind === 'pin') {
        const effectiveTplStatus = sessionStateMap[cc]?.templateStatus ?? row.templateStatus;
        // If template is already known active, rotate PIN; otherwise provision/reactivate (which also sets PIN safely)
        const res =
          effectiveTplStatus === 'active'
            ? await creatorRotateOnboardingTemplatePin({
                countryScope,
                countryCode: cc,
                newPin: cleanPin,
                reason: cleanReason || undefined,
              })
            : await creatorProvisionOnboardingTemplate({
                countryScope,
                countryCode: cc,
                initialPin: cleanPin,
                reason: cleanReason || undefined,
              });

        // If rotation returned TEMPLATE_NOT_FOUND (e.g., template was suspended), safely fall back to provision
        const finalRes =
          !res.success && res.error === 'TEMPLATE_NOT_FOUND'
            ? await creatorProvisionOnboardingTemplate({
                countryScope,
                countryCode: cc,
                initialPin: cleanPin,
                reason: cleanReason || undefined,
              })
            : res;

        if (!finalRes.success) {
          setFeedback({ type: 'error', text: finalRes.message });
        } else {
          applySessionPatch(cc, {
            templateStatus: 'active',
            credentialStatus: 'configured',
          });
          setFeedback({ type: 'success', text: finalRes.message });
          setPendingAction(null);
          await loadStatuses();
        }
      } else if (kind === 'revoke') {
        const res = await creatorRevokeOnboardingTemplate({
          countryScope,
          countryCode: cc,
          reason: cleanReason || undefined,
        });
        if (!res.success) {
          setFeedback({ type: 'error', text: res.message });
        } else {
          applySessionPatch(cc, {
            onboardingEnabled: false,
            templateStatus: 'suspended',
            credentialStatus: 'not_configured',
          });
          setFeedback({ type: 'success', text: res.message });
          setPendingAction(null);
          await loadStatuses();
          await onRefreshCountryScope?.();
        }
      }
    } finally {
      setPinInput('');
      setSubmitting(false);
    }
  };

  const renderEnabledPill = (enabled: boolean | null) => {
    if (enabled === true) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E5F0E7] text-[#35543A] border border-[#C6DDC9]">
          <CheckCircle2 size={12} />
          Enabled
        </span>
      );
    }
    if (enabled === false) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F2EFE7] text-[#5B5E52] border border-[#DFD9C9]">
          Disabled
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F2EFE7] text-[#7A796E] border border-[#DFD9C9]">
        Unknown
      </span>
    );
  };

  const renderTemplatePill = (status: TemplateLifecycleDisplay) => {
    if (status === 'active') {
      return <span className="text-xs font-semibold text-[#35543A]">Active</span>;
    }
    if (status === 'suspended') {
      return <span className="text-xs font-semibold text-[#8A1429]">Suspended</span>;
    }
    if (status === 'missing' || status === 'not_provisioned') {
      return <span className="text-xs font-medium text-[#6B6D61]">Missing</span>;
    }
    return <span className="text-xs font-medium text-[#7A796E]">Unknown</span>;
  };

  const renderCredentialPill = (status: CredentialConfiguredDisplay) => {
    if (status === 'configured') {
      return <span className="text-xs font-semibold text-[#35543A]">Configured</span>;
    }
    if (status === 'not_configured') {
      return <span className="text-xs font-semibold text-[#8F6722]">Not configured</span>;
    }
    return <span className="text-xs font-medium text-[#7A796E]">Unknown</span>;
  };

  return (
    <section
      data-testid="studio-creator-partner-onboarding-controls"
      aria-label="Global Creator Partner Onboarding Controls"
      className="rounded-2xl border border-[#DDD6C6] bg-gradient-to-b from-[#FDFBF7] to-[#F7F3EA] p-5 sm:p-6 shadow-[0_8px_24px_rgba(38,34,24,0.06),inset_0_1px_0_rgba(255,255,255,0.92)] space-y-4 font-sans"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#800020]">
            <ShieldCheck size={14} />
            <span>Global Creator Controls</span>
          </div>
          <h3 className="font-serif text-[22px] font-bold text-[#1F2119] leading-tight">
            Partner onboarding by country
          </h3>
          <p className="text-xs sm:text-sm text-[#5B5D51] max-w-2xl">
            Manage per-country partner onboarding access (<code className="font-mono text-xs bg-[#EFEAE0] px-1.5 py-0.5 rounded whitespace-nowrap">IDEMO-&lt;ISO2&gt;</code>) directly with your signed-in Creator session. Activation PINs are transmitted directly to Supabase, hashed server-side, and never stored or displayed again.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStatuses()}
          disabled={loading}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DBD3C2] bg-white hover:border-[#800020]/50 text-xs font-semibold text-[#2D3025] inline-flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh status</span>
        </button>
      </div>

      {feedback && (
        <div
          data-testid="creator-onboarding-feedback"
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-start justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-[#EEF6F0] border-[#C6DDC9] text-[#28472D]'
              : 'bg-[#FDF0F2] border-[#ECC5CC] text-[#7D1225]'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Responsive table on desktop / stacked cards on mobile */}
      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-14 rounded-xl bg-[#F2EDE2] animate-pulse" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-[#E2DAC8] bg-white px-4 py-5 text-sm text-[#5B5D51]">
          No eligible non-test countries found in your Creator scope.
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Desktop header row */}
          <div className="hidden lg:grid lg:grid-cols-[1.15fr_0.85fr_0.95fr_0.75fr_0.8fr_332px] gap-3 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.09em] text-[#66695D]">
            <span>Country</span>
            <span>Onboarding</span>
            <span>Code</span>
            <span>Template</span>
            <span>Credential</span>
            <span className="text-right">Creator actions</span>
          </div>

          {rows.map((rawRow) => {
            const patch = sessionStateMap[rawRow.countryCode];
            const row: CreatorCountryOnboardingStatusRow = {
              ...rawRow,
              onboardingEnabled: patch?.onboardingEnabled ?? rawRow.onboardingEnabled,
              templateStatus: patch?.templateStatus ?? rawRow.templateStatus,
              credentialStatus: patch?.credentialStatus ?? rawRow.credentialStatus,
            };

            const isEnabled = row.onboardingEnabled === true;

            return (
              <div
                key={row.countryCode}
                data-testid={`creator-onboarding-row-${row.countryCode}`}
                className="rounded-xl border border-[#E2DAC8] bg-white/95 px-4 py-3.5 shadow-[0_2px_6px_rgba(38,34,24,0.04)] grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr_0.95fr_0.75fr_0.8fr_332px] gap-3 items-center"
              >
                <div className="flex items-center justify-between lg:justify-start gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#F4EFE4] border border-[#E1D8C5] text-xs font-bold text-[#2D3025] flex items-center justify-center shrink-0">
                      {row.countryCode}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1F2119] truncate">{row.countryName}</p>
                      <p className="text-[11px] text-[#6B6D61] uppercase tracking-wide">
                        {row.publicLaunchStatus}
                      </p>
                    </div>
                  </div>
                  <div className="lg:hidden">{renderEnabledPill(row.onboardingEnabled)}</div>
                </div>

                <div className="hidden lg:block">{renderEnabledPill(row.onboardingEnabled)}</div>

                <div className="flex items-center justify-between lg:block text-xs">
                  <span className="text-[#6B6D61] lg:hidden">Onboarding code</span>
                  <code className="font-mono font-semibold text-[#1F2119] bg-[#F5F1E7] border border-[#E4DCCB] px-2 py-0.5 rounded-md">
                    {row.onboardingCode}
                  </code>
                </div>

                <div className="flex items-center justify-between lg:block">
                  <span className="text-xs text-[#6B6D61] lg:hidden">Template</span>
                  {renderTemplatePill(row.templateStatus)}
                </div>

                <div className="flex items-center justify-between lg:block">
                  <span className="text-xs text-[#6B6D61] lg:hidden">Credential</span>
                  {renderCredentialPill(row.credentialStatus)}
                </div>

                <div className="flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-end gap-1.5 pt-2 border-t border-[#F0EBE0] lg:pt-0 lg:border-t-0">
                  {!isEnabled ? (
                    <button
                      type="button"
                      data-testid={`creator-onboarding-activate-${row.countryCode}`}
                      onClick={() => openModal('activate', row)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#35543A] hover:bg-[#29432D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Play size={12} />
                      <span>Activate</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`creator-onboarding-pause-${row.countryCode}`}
                      onClick={() => openModal('pause', row)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FAF4E4] hover:bg-[#F3E8CC] border border-[#DEC99A] text-[#7A571A] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Pause size={12} />
                      <span>Pause</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid={`creator-onboarding-pin-${row.countryCode}`}
                    onClick={() => openModal('pin', row)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#FAF7F0] border border-[#D8D0BF] text-[#2D3025] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <KeyRound size={12} />
                    <span>Set / rotate PIN</span>
                  </button>

                  <button
                    type="button"
                    data-testid={`creator-onboarding-revoke-${row.countryCode}`}
                    onClick={() => openModal('revoke', row)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#FDF0F2] border border-[#E5C6CC] text-[#8A1429] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Ban size={12} />
                    <span>Revoke</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {readNotice && (
        <p className="text-[11px] text-[#66695D] flex items-start gap-1.5 pt-1">
          <Info size={13} className="shrink-0 mt-0.5 text-[#8A877B]" />
          <span>{readNotice}</span>
        </p>
      )}

      {/* Explicit Confirmation Modal for Consequential Creator Actions */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="creator-onboarding-confirm-modal"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmAction}
            className="w-full max-w-md rounded-2xl border border-[#DDD6C6] bg-[#FDFBF7] p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-[#800020]">
                  Confirm Creator Action · {pendingAction.row.countryCode}
                </p>
                <h4 className="font-serif text-xl font-bold text-[#1F2119] mt-0.5">
                  {pendingAction.kind === 'activate' && `Activate onboarding for ${pendingAction.row.countryName}`}
                  {pendingAction.kind === 'pause' && `Pause onboarding for ${pendingAction.row.countryName}`}
                  {pendingAction.kind === 'pin' && `Set or rotate activation PIN (${pendingAction.row.onboardingCode})`}
                  {pendingAction.kind === 'revoke' && `Revoke onboarding access for ${pendingAction.row.countryName}`}
                </h4>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close confirmation dialog"
                className="w-8 h-8 rounded-lg hover:bg-[#EFEAE0] flex items-center justify-center text-[#5B5D51] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#4A4C40] leading-relaxed">
              {pendingAction.kind === 'activate' &&
                `This enables public partner registration for ${pendingAction.row.countryName} using code ${pendingAction.row.onboardingCode}. An active template with a configured 4-digit PIN is required by the server.`}
              {pendingAction.kind === 'pause' &&
                `This disables new partner self-registration for ${pendingAction.row.countryName}. Existing individual partner accounts and sessions remain unaffected.`}
              {pendingAction.kind === 'pin' &&
                `Enter a non-trivial 4-digit activation PIN for ${pendingAction.row.onboardingCode}. Existing template sessions will be revoked. The PIN is hashed server-side and never displayed or saved in the browser.`}
              {pendingAction.kind === 'revoke' &&
                `This immediately disables onboarding for ${pendingAction.row.countryName}, suspends ${pendingAction.row.onboardingCode}, clears its PIN hash, and revokes all active template sessions. Existing individual partner accounts are untouched.`}
            </p>

            {(pendingAction.kind === 'pin' || pendingAction.kind === 'activate') && (
              <div className="space-y-1.5">
                <label
                  htmlFor="creator-onboarding-pin-input"
                  className="block text-xs font-semibold text-[#2D3025]"
                >
                  {pendingAction.kind === 'pin'
                    ? '4-digit activation PIN (required)'
                    : 'Optional 4-digit activation PIN (leave blank if template is already active)'}
                </label>
                <input
                  id="creator-onboarding-pin-input"
                  data-testid="creator-onboarding-pin-input"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={4}
                  required={pendingAction.kind === 'pin'}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4CCB9] bg-white font-mono text-base tracking-[0.35em] text-[#1F2119] focus:outline-none focus:ring-2 focus:ring-[#800020]/30"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="creator-onboarding-reason-input"
                className="block text-xs font-semibold text-[#2D3025]"
              >
                Audit note (optional)
              </label>
              <input
                id="creator-onboarding-reason-input"
                type="text"
                maxLength={200}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Reason recorded in Creator audit log"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4CCB9] bg-white text-sm text-[#1F2119] focus:outline-none focus:ring-2 focus:ring-[#800020]/30"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8D0BF] bg-white text-sm font-semibold text-[#3C4035] hover:bg-[#F5F1E7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="creator-onboarding-confirm-submit"
                disabled={submitting}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer disabled:opacity-50 ${
                  pendingAction.kind === 'revoke'
                    ? 'bg-[#8A1429] hover:bg-[#6E0E20]'
                    : pendingAction.kind === 'pause'
                      ? 'bg-[#9B7024] hover:bg-[#7F5A1B]'
                      : 'bg-[#35543A] hover:bg-[#28422C]'
                }`}
              >
                {submitting
                  ? 'Applying…'
                  : pendingAction.kind === 'activate'
                    ? 'Confirm activation'
                    : pendingAction.kind === 'pause'
                      ? 'Confirm pause'
                      : pendingAction.kind === 'pin'
                        ? 'Save activation PIN'
                        : 'Confirm revocation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
