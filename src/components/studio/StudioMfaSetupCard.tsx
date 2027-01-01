/**
 * IDEMO Studio — Self-Service Authenticator (TOTP MFA) Setup Card
 *
 * Uses native Supabase Auth MFA (no custom database tables or schema changes).
 * Safely renders QR codes via <img> data URIs (never raw HTML injection) and
 * provides a manual secret key copy option for Google Authenticator, Apple
 * Passwords, or 1Password.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  QrCode,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabaseClient';

interface TotpFactorSummary {
  id: string;
  friendly_name?: string;
  status: string;
  created_at?: string;
}

interface PendingEnrollment {
  factorId: string;
  qrSrc: string | null;
  secret: string;
  friendlyName: string;
}

interface StudioMfaSetupCardProps {
  /** Optional account label displayed in the header (e.g. signed-in email) */
  accountEmail?: string | null;
  /** Called after a TOTP factor is successfully verified */
  onVerified?: () => void;
  /** Optional compact visual mode when embedded inside another card */
  compact?: boolean;
}

/**
 * Safely converts Supabase's TOTP qr_code output into an <img>-safe data URI.
 * Rejects any unexpected scheme (e.g. javascript:, http:, arbitrary HTML).
 */
function toSafeQrImageSrc(rawQr: unknown): string | null {
  if (typeof rawQr !== 'string') return null;
  const trimmed = rawQr.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('data:image/svg+xml') ||
    trimmed.startsWith('data:image/png;base64,')
  ) {
    return trimmed;
  }

  if (trimmed.startsWith('<svg') && trimmed.includes('</svg>')) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`;
  }

  return null;
}

export function StudioMfaSetupCard({
  accountEmail,
  onVerified,
  compact = false,
}: StudioMfaSetupCardProps) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [verifiedFactors, setVerifiedFactors] = useState<TotpFactorSummary[]>([]);
  const [unverifiedFactors, setUnverifiedFactors] = useState<TotpFactorSummary[]>([]);
  const [pending, setPending] = useState<PendingEnrollment | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadFactors = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      setFeedback({ type: 'error', text: 'Supabase is not configured in this environment.' });
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      setFeedback({ type: 'error', text: 'Supabase client is unavailable.' });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) {
        setFeedback({ type: 'error', text: error.message || 'Could not load MFA status.' });
        return;
      }

      const allTotp: TotpFactorSummary[] = Array.isArray((data as any)?.all)
        ? (data as any).all.filter((f: any) => f.factor_type === 'totp')
        : Array.isArray(data?.totp)
          ? data.totp
          : [];

      setVerifiedFactors(allTotp.filter((f) => f.status === 'verified'));
      setUnverifiedFactors(allTotp.filter((f) => f.status !== 'verified'));
    } catch (err: any) {
      setFeedback({ type: 'error', text: String(err?.message || 'Failed to check MFA factors.') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFactors();
  }, [loadFactors]);

  const handleStartEnroll = async () => {
    setFeedback(null);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setFeedback({ type: 'error', text: 'Supabase client is unavailable.' });
      return;
    }

    setBusy(true);
    try {
      const friendlyName = `IDEMO Studio (${new Date().toISOString().slice(0, 10)})`;
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName,
      });

      if (error || !data?.id || !data?.totp) {
        setFeedback({
          type: 'error',
          text: error?.message || 'Could not start authenticator enrollment.',
        });
        return;
      }

      setPending({
        factorId: data.id,
        qrSrc: toSafeQrImageSrc(data.totp.qr_code),
        secret: String(data.totp.secret || ''),
        friendlyName,
      });
      setCodeInput('');
      await loadFactors();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: String(err?.message || 'Authenticator enrollment failed.'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;

    const cleanCode = codeInput.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setFeedback({ type: 'error', text: 'Enter the 6-digit code from your authenticator app.' });
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setFeedback({ type: 'error', text: 'Supabase client is unavailable.' });
      return;
    }

    setFeedback(null);
    setBusy(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: pending.factorId,
        code: cleanCode,
      });

      if (error) {
        setFeedback({
          type: 'error',
          text: error.message || 'Verification failed. Check the current 6-digit code and try again.',
        });
        return;
      }

      // Clear sensitive setup secret from component state immediately after verification
      setPending(null);
      setCodeInput('');
      setCopiedSecret(false);
      setFeedback({
        type: 'success',
        text: 'Authenticator (MFA) is now enrolled and verified on this account.',
      });
      await loadFactors();
      onVerified?.();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: String(err?.message || 'Verification failed.'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUnenroll = async (factorId: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setFeedback(null);
    setBusy(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) {
        setFeedback({
          type: 'error',
          text: error.message || 'Could not remove unverified authenticator setup.',
        });
        return;
      }
      if (pending?.factorId === factorId) {
        setPending(null);
        setCodeInput('');
      }
      setFeedback({
        type: 'success',
        text: 'Unverified authenticator setup removed. You may start a fresh setup.',
      });
      await loadFactors();
    } catch (err: any) {
      setFeedback({ type: 'error', text: String(err?.message || 'Removal failed.') });
    } finally {
      setBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!pending?.secret) return;
    try {
      await navigator.clipboard.writeText(pending.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setFeedback({ type: 'error', text: 'Clipboard unavailable. Copy the setup key manually.' });
    }
  };

  const hasVerified = verifiedFactors.length > 0;

  return (
    <div
      data-testid="studio-mfa-setup-card"
      className={`rounded-xl border border-[#E4E0D6] bg-[#FAF9F5] space-y-3 ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#55574B] flex items-center gap-1.5">
            <QrCode size={13} className="text-[#800020]" />
            Your Authenticator App (MFA)
          </p>
          {accountEmail && (
            <p className="text-xs text-[#4A4C40] mt-0.5 break-all">{accountEmail}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {loading ? (
            <span className="px-2.5 py-1 rounded-full bg-[#EFECE3] text-[#4A4C40] text-[11px] font-semibold">
              Checking...
            </span>
          ) : hasVerified ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF4E8] text-[#3B5728] text-[11px] font-semibold">
              <ShieldCheck size={12} />
              MFA Verified ({verifiedFactors.length})
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-[#FBECEC] text-[#800020] text-[11px] font-semibold">
              MFA Not Enrolled
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadFactors()}
            disabled={loading || busy}
            title="Refresh MFA status"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#DFDBD0] bg-white text-[#4A4C40] hover:text-[#1F2119] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 ${
            feedback.type === 'success'
              ? 'bg-[#EEF4E8] text-[#3B5728] border border-[#C9DBBA]'
              : 'bg-[#FBECEC] text-[#800020] border border-[#EBCBCB]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Existing verified factors list */}
      {verifiedFactors.length > 0 && !pending && (
        <div className="space-y-1.5">
          {verifiedFactors.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-white border border-[#E4E0D6] px-3 py-2 text-xs"
            >
              <span className="font-medium text-[#1F2119]">
                {f.friendly_name || 'Authenticator app (TOTP)'}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#EEF4E8] text-[#3B5728] text-[10px] font-bold uppercase tracking-wider">
                Verified
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Unverified stale setup cleanup */}
      {unverifiedFactors.length > 0 && !pending && (
        <div className="rounded-lg bg-[#FAF6EC] border border-[#E6D9B8] p-3 space-y-2">
          <p className="text-xs font-medium text-[#5C4A1E]">
            An unfinished authenticator setup is present. Remove it to generate a fresh QR code.
          </p>
          <div className="flex flex-wrap gap-2">
            {unverifiedFactors.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={busy}
                onClick={() => void handleUnenroll(f.id)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#D8C594] bg-white text-xs font-semibold text-[#5C4A1E] hover:bg-[#FAF6EC] cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={13} />
                Remove Unverified Setup
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Start enrollment button */}
      {!pending && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void handleStartEnroll()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-[#2D3025] hover:bg-[#1F2119] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <QrCode size={14} />
            {busy
              ? 'Generating QR Code...'
              : hasVerified
                ? 'Add Backup Authenticator'
                : 'Enroll Authenticator (MFA)'}
          </button>
          {!hasVerified && (
            <span className="text-[11px] text-[#55574B]">
              Works with Google Authenticator, Apple Passwords, or 1Password.
            </span>
          )}
        </div>
      )}

      {/* Active enrollment step: Scan QR + enter 6-digit code */}
      {pending && (
        <form
          onSubmit={handleVerifyEnrollment}
          className="rounded-xl bg-white border border-[#DFDBD0] p-4 space-y-4"
        >
          <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
            {pending.qrSrc ? (
              <div className="shrink-0 p-2 rounded-xl border border-[#E4E0D6] bg-white">
                <img
                  src={pending.qrSrc}
                  alt="Scan this QR code with your authenticator app"
                  className="w-40 h-40 block"
                />
              </div>
            ) : (
              <div className="shrink-0 w-40 h-40 rounded-xl border border-dashed border-[#DFDBD0] bg-[#FAF9F5] flex items-center justify-center p-3 text-center text-[11px] text-[#55574B]">
                QR image unavailable. Use the manual key.
              </div>
            )}

            <div className="flex-1 space-y-2.5 text-xs text-[#3F4237]">
              <p className="font-semibold text-[#1F2119] text-sm">
                Step 1 — Scan QR code in your authenticator app
              </p>
              <p className="leading-relaxed">
                Open Google Authenticator, Apple Passwords, or 1Password, choose{' '}
                <strong>Add account → Scan QR code</strong>, or enter the manual setup key below.
              </p>

              <div className="rounded-lg bg-[#FAF9F5] border border-[#E4E0D6] p-2.5 space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#55574B]">
                  Manual Setup Key
                </span>
                <div className="flex items-center gap-2">
                  <code className="font-mono text-xs text-[#1F2119] break-all flex-1 select-all">
                    {pending.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopySecret()}
                    className="min-h-[36px] shrink-0 inline-flex items-center gap-1 px-2.5 rounded-lg border border-[#DFDBD0] bg-white text-[11px] font-semibold text-[#2D3025] cursor-pointer"
                  >
                    {copiedSecret ? <Check size={12} /> : <Copy size={12} />}
                    {copiedSecret ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#EFECE3] space-y-2">
            <label className="block text-xs font-semibold text-[#2D3025]">
              Step 2 — Enter the 6-digit code shown in your app
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-40 min-h-[44px] px-3.5 rounded-xl border border-[#DFDBD0] bg-[#FAF9F5] text-base font-mono tracking-[0.2em] text-[#1F2119]"
              />
              <button
                type="submit"
                disabled={busy || codeInput.length !== 6}
                className="min-h-[44px] px-5 rounded-xl bg-[#3B5728] hover:bg-[#2E441F] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Verifying...' : 'Verify & Activate MFA'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleUnenroll(pending.factorId)}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFDBD0] bg-white text-xs font-medium text-[#4A4C40] hover:text-[#1F2119] cursor-pointer disabled:opacity-50"
              >
                Cancel Setup
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
