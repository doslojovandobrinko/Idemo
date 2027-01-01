import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  UserCheck,
  KeyRound,
  User,
  Globe,
  CheckCircle2,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import {
  StudioRole,
  StudioUserSession,
  CanonicalStudioRole,
  CANONICAL_STUDIO_ROLE_MAP,
} from './types';
import IdemoLogo from '../IdemoLogo';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabaseClient';
import { getOptimizedImageUrl } from '../../utils/assetHelper';
import {
  STUDIO_ROLE_TO_CANONICAL,
  StudioRequestedCountryCode,
  EligibleOnboardingCountry,
  verifySharedStudioEntry,
  claimPersonalStudioAccount,
} from '../../lib/studioOnboardingService';
import { StudioMfaSetupCard } from './StudioMfaSetupCard';

interface StudioAuthShellProps {
  onLoginSuccess: (session: StudioUserSession) => void;
  onCancel?: () => void;
}

interface RoleConfig {
  role: StudioRole;
  description: string;
  heroImage: string;
  defaultEmail: string;
}

export const AVAILABLE_ROLES: RoleConfig[] = [
  {
    role: 'Super Admin',
    description: 'Full system control, release governance & security configuration',
    heroImage: '/src/assets/images/uvac_meanders_1778841048759.png',
    defaultEmail: ''
  },
  {
    role: 'Curator',
    description: 'Lead destination curation, spatial mapping & vibe calibration',
    heroImage: '/src/assets/images/ovcar_kablar_gorge_monastery_1778844065335.webp',
    defaultEmail: ''
  },
  {
    role: 'Editor',
    description: 'Editorial content review, story vetting & observation inbox',
    heroImage: '/src/assets/images/golubac_fortress_danube_1778842880053.webp',
    defaultEmail: ''
  },
  {
    role: 'Translator',
    description: 'Multi-language localization, Cyrillic/Latin & Chinese glossaries',
    heroImage: '/src/assets/images/manasija_monastery_1778841065960.webp',
    defaultEmail: ''
  },
  {
    role: 'Partner Manager',
    description: 'Experience provider onboarding, verification & QR attribution',
    heroImage: '/src/assets/images/tara_national_park_forest_1778843961956.webp',
    defaultEmail: ''
  },
  {
    role: 'Release Manager',
    description: 'Destination package generation, SHA-256 verification & rollbacks',
    heroImage: '/src/assets/images/djerdap_gorge_danube_1778842863362.webp',
    defaultEmail: ''
  }
];

/**
 * Derives and validates an allowed StudioRole strictly from user.app_metadata.role.
 * Expects canonical machine role values (e.g. "super_admin", "editorial_lead", "curator", etc.).
 * Maps canonical machine values to human-readable StudioRole display types.
 * Never reads user_metadata, UI selections, or local storage.
 * Performs exact canonical lookup without role fallback, case-insensitive guessing, or fabricated sessions.
 */
export function parseAndValidateStudioRole(rawRole: unknown): StudioRole | null {
  if (!rawRole) return null;

  let roleStr = '';
  if (typeof rawRole === 'string') {
    roleStr = rawRole.trim();
  } else if (Array.isArray(rawRole) && rawRole.length > 0 && typeof rawRole[0] === 'string') {
    roleStr = rawRole[0].trim();
  } else {
    return null;
  }

  if (Object.prototype.hasOwnProperty.call(CANONICAL_STUDIO_ROLE_MAP, roleStr)) {
    return CANONICAL_STUDIO_ROLE_MAP[roleStr as keyof typeof CANONICAL_STUDIO_ROLE_MAP];
  }

  return null;
}

type AuthStage = 'signin' | 'claim_personal' | 'pending_approval' | 'mfa_setup_signin' | 'mfa_setup_panel';
type SignInMode = 'personal' | 'shared_initial';

export function StudioAuthShell({ onLoginSuccess, onCancel }: StudioAuthShellProps) {
  const [selectedRoleIndex, setSelectedRoleIndex] = useState(0);
  const [authStage, setAuthStage] = useState<AuthStage>('signin');
  const [signInMode, setSignInMode] = useState<SignInMode>('personal');

  // Sign-in / shared initial entry fields
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Isolated MFA-only setup session (never grants Studio access)
  const [mfaSetupEmail, setMfaSetupEmail] = useState('');

  // Verified shared initial credentials held transiently in memory only for Step 2
  const [verifiedInitialUsername, setVerifiedInitialUsername] = useState('');
  const [verifiedInitialPassword, setVerifiedInitialPassword] = useState('');
  const [eligibleCountries, setEligibleCountries] = useState<EligibleOnboardingCountry[]>([]);

  // Personal credential setup fields (Step 2)
  const [fullNameInput, setFullNameInput] = useState('');
  const [personalEmailInput, setPersonalEmailInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [requestedRole, setRequestedRole] = useState<CanonicalStudioRole>(
    STUDIO_ROLE_TO_CANONICAL[AVAILABLE_ROLES[0].role]
  );
  const [requestedCountry, setRequestedCountry] = useState<StudioRequestedCountryCode>('');

  // Confirmation summary (Step 3)
  const [claimedEmail, setClaimedEmail] = useState('');
  const [verificationEmailSent, setVerificationEmailSent] = useState(false);

  const activeRoleConfig = AVAILABLE_ROLES[selectedRoleIndex];

  const handleSelectRole = (idx: number) => {
    setSelectedRoleIndex(idx);
    setRequestedRole(STUDIO_ROLE_TO_CANONICAL[AVAILABLE_ROLES[idx].role]);
    setErrorMsg('');
  };

  const handleSwitchMode = (mode: SignInMode) => {
    setSignInMode(mode);
    setErrorMsg('');
    setEmailInput('');
    setPasswordInput('');
  };

  const handleResetToSignIn = (prefillEmail?: string) => {
    setVerifiedInitialUsername('');
    setVerifiedInitialPassword('');
    setEligibleCountries([]);
    setRequestedCountry('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setPasswordInput('');
    setVerificationEmailSent(false);
    setErrorMsg('');
    setSignInMode('personal');
    if (prefillEmail) {
      setEmailInput(prefillEmail);
    }
    setAuthStage('signin');
  };

  const handleAuthenticate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanIdentifier = emailInput.trim();
    const cleanPassword = passwordInput;

    if (!cleanIdentifier || !cleanPassword) {
      setErrorMsg(
        signInMode === 'shared_initial'
          ? 'Initial Studio Username and Initial Studio PIN are required.'
          : 'Operator email and password are required.'
      );
      return;
    }

    if (!isSupabaseConfigured()) {
      setErrorMsg('Supabase Auth is not configured in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to sign in.');
      return;
    }

    // Route to universal first-time onboarding if explicitly selected OR non-email username entered
    const isSharedInitialAttempt = signInMode === 'shared_initial' || !cleanIdentifier.includes('@');

    if (isSharedInitialAttempt) {
      setIsSubmitting(true);
      const verification = await verifySharedStudioEntry(cleanIdentifier, cleanPassword);
      setIsSubmitting(false);

      if (!verification.success || !verification.eligibleCountries?.length) {
        setErrorMsg(verification.error || 'Initial Studio credentials could not be verified.');
        return;
      }

      const countriesFromDb = verification.eligibleCountries;
      setVerifiedInitialUsername(verification.sharedUsername || cleanIdentifier);
      setVerifiedInitialPassword(cleanPassword);
      setEligibleCountries(countriesFromDb);
      setRequestedRole(STUDIO_ROLE_TO_CANONICAL[activeRoleConfig.role]);
      setRequestedCountry(
        activeRoleConfig.role === 'Super Admin' ? 'ALL' : countriesFromDb[0].code
      );
      setPasswordInput('');
      setAuthStage('claim_personal');
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg('Supabase client failed to initialize. Studio authentication cannot proceed.');
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanIdentifier,
        password: cleanPassword,
      });

      if (error || !data?.user) {
        const rawMsg = error?.message || '';
        if (/email not confirmed/i.test(rawMsg)) {
          setErrorMsg('Please verify your email address via the confirmation link sent to your inbox before signing in.');
        } else {
          setErrorMsg(rawMsg || 'Authentication failed: Invalid Supabase operator credentials.');
        }
        setIsSubmitting(false);
        return;
      }

      const derivedRole = parseAndValidateStudioRole(data.user.app_metadata?.role);
      if (!derivedRole) {
        const studioStatus = data.user.app_metadata?.studio_status;
        await supabase.auth.signOut().catch(() => {});
        if (studioStatus === 'pending_approval') {
          setErrorMsg('Your personal Studio credentials are saved and awaiting Super Admin approval in Studio Settings.');
        } else if (studioStatus === 'rejected') {
          setErrorMsg('Your Studio onboarding request was declined by a Super Admin. Contact your administrator for assistance.');
        } else if (studioStatus === 'revoked') {
          setErrorMsg('Your Studio operator access has been revoked by a Super Admin.');
        } else {
          setErrorMsg('Access denied: Your account does not have an authorized Studio role in app_metadata.');
        }
        setIsSubmitting(false);
        return;
      }

      const verifiedSession: StudioUserSession = {
        email: data.user.email || cleanIdentifier,
        name:
          data.user.user_metadata?.name ||
          data.user.user_metadata?.full_name ||
          activeRoleConfig.role,
        role: derivedRole,
        authenticatedAt: new Date().toISOString()
      };

      onLoginSuccess(verifiedSession);
    } catch (err: any) {
      setErrorMsg(`Authentication exception: ${err?.message || String(err)}`);
      setIsSubmitting(false);
    }
  };

  // Isolated sign-in strictly for enrolling/verifying TOTP MFA (grants ZERO Studio access)
  const handleMfaSetupSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !passwordInput) {
      setErrorMsg('Email and password are required to manage MFA.');
      return;
    }
    if (!isSupabaseConfigured()) {
      setErrorMsg('Supabase Auth is not configured in this environment.');
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg('Supabase client failed to initialize.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: passwordInput,
      });
      if (error || !data?.user) {
        setErrorMsg(error?.message || 'Could not sign in. Check your email and password.');
        return;
      }
      setMfaSetupEmail(data.user.email || cleanEmail);
      setPasswordInput('');
      setAuthStage('mfa_setup_panel');
    } catch (err: any) {
      setErrorMsg(String(err?.message || 'Authentication failed.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExitMfaSetup = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setMfaSetupEmail('');
    setPasswordInput('');
    setErrorMsg('');
    setAuthStage('signin');
  };

  const handleClaimPersonalAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = fullNameInput.trim();
    const cleanEmail = personalEmailInput.trim().toLowerCase();
    const cleanCountry = requestedCountry.trim().toUpperCase();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid personal work email address.');
      return;
    }

    if (!cleanCountry || (cleanCountry !== 'ALL' && !eligibleCountries.some((c) => c.code === cleanCountry))) {
      setErrorMsg('Please select an eligible country workspace.');
      return;
    }

    if (newPasswordInput.length < 12 || !/[A-Za-z]/.test(newPasswordInput) || !/[0-9]/.test(newPasswordInput)) {
      setErrorMsg('Your personal password must be at least 12 characters and include both letters and numbers.');
      return;
    }

    if (newPasswordInput !== confirmPasswordInput) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    if (newPasswordInput === verifiedInitialPassword) {
      setErrorMsg('Your personal password must be different from the shared initial Studio PIN.');
      return;
    }

    setIsSubmitting(true);
    const result = await claimPersonalStudioAccount({
      initialUsername: verifiedInitialUsername,
      initialPassword: verifiedInitialPassword,
      fullName: cleanName,
      personalEmail: cleanEmail,
      newPassword: newPasswordInput,
      confirmPassword: confirmPasswordInput,
      requestedRole,
      requestedCountryCode: cleanCountry,
    });
    setIsSubmitting(false);

    if (!result.success) {
      setErrorMsg(result.error || 'Could not save your personal Studio credentials.');
      return;
    }

    // Clear sensitive PIN/password state immediately upon completion
    setClaimedEmail(result.email || cleanEmail);
    setVerificationEmailSent(Boolean(result.emailVerificationSent));
    setVerifiedInitialPassword('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setAuthStage('pending_approval');
  };

  const requestedRoleLabel = CANONICAL_STUDIO_ROLE_MAP[requestedRole] || 'Curator';

  return (
    <div className="min-h-full w-full bg-[#FAF9F5] text-[#1E2E20] flex items-start sm:items-center justify-center p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:p-6 font-sans">
      <div className="w-full max-w-2xl bg-white border border-[#E5E3DB] rounded-3xl shadow-xl overflow-hidden relative">
        {/* Top Header */}
        <div className="bg-[#23251E] text-white p-6 sm:p-8 relative">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <IdemoLogo className="h-6 w-auto" />
              <div className="h-4 w-[1px] bg-white/20" />
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#C5A059] font-bold">
                STUDIO OPERATIONS
              </span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full border border-white/15 text-[10px] font-mono text-white/80">
              <ShieldCheck size={12} className="text-[#C5A059]" />
              <span>FROZEN CORE v1.2</span>
            </div>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {authStage === 'claim_personal'
              ? 'Set Your Personal Studio Credentials'
              : authStage === 'pending_approval'
                ? 'Personal Credentials Saved'
                : authStage === 'mfa_setup_signin' || authStage === 'mfa_setup_panel'
                  ? 'Authenticator (MFA) Setup'
                  : 'IDEMO Studio Access'}
          </h2>
          <p className="text-white/70 text-xs sm:text-sm font-sans mt-1 leading-relaxed">
            {authStage === 'claim_personal'
              ? 'Initial Studio entry verified. Create your personal operator email and private password to complete onboarding.'
              : authStage === 'pending_approval'
                ? 'Verify your email ownership and await Super Admin role activation.'
                : authStage === 'mfa_setup_signin'
                  ? 'Sign in with your Supabase account solely to enroll or verify your authenticator app. No Studio access is granted here.'
                  : authStage === 'mfa_setup_panel'
                    ? 'Scan the QR code in your authenticator app and enter the 6-digit code, then click Done & Sign Out.'
                    : 'Sign in with your personal Studio credentials, or use First-Time Entry with your Initial Studio Username and Initial Studio PIN.'}
          </p>
        </div>

        {/* STAGE 1: Standard Sign In OR Shared Initial Entry */}
        {authStage === 'signin' && (
          <form onSubmit={handleAuthenticate} className="p-6 sm:p-8 space-y-6">
            {/* Access Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#FAF9F5] border border-[#E5E3DB] rounded-2xl">
              <button
                type="button"
                onClick={() => handleSwitchMode('personal')}
                className={`min-h-[44px] px-3 py-2 rounded-xl font-mono text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  signInMode === 'personal'
                    ? 'bg-[#23251E] text-white shadow-xs'
                    : 'text-[#57534E] hover:text-[#1E2E20]'
                }`}
              >
                <Mail size={14} className={signInMode === 'personal' ? 'text-[#C5A059]' : ''} />
                <span>Personal Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('shared_initial')}
                className={`min-h-[44px] px-3 py-2 rounded-xl font-mono text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  signInMode === 'shared_initial'
                    ? 'bg-[#23251E] text-white shadow-xs'
                    : 'text-[#57534E] hover:text-[#1E2E20]'
                }`}
              >
                <KeyRound size={14} className={signInMode === 'shared_initial' ? 'text-[#C5A059]' : ''} />
                <span>First-Time Entry</span>
              </button>
            </div>

            {signInMode === 'shared_initial' && (
              <div className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#C5A059]/40 text-xs text-[#1E2E20] leading-relaxed">
                <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#8A1F1F] block mb-1">
                  Universal First-Time Onboarding (All Roles &amp; Eligible Countries)
                </span>
                Select your role below and enter the Initial Studio Username and Initial Studio PIN provided by IDEMO. Immediately after verification, you will establish your own unique personal credentials.
              </div>
            )}

            {/* Operator Role Selector */}
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-3">
                1. {signInMode === 'shared_initial' ? 'Select Your Studio Role' : 'Select Operator Persona Preset'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {AVAILABLE_ROLES.map((r, idx) => {
                  const isSelected = selectedRoleIndex === idx;
                  return (
                    <button
                      key={r.role}
                      type="button"
                      onClick={() => handleSelectRole(idx)}
                      className={`group rounded-2xl text-left border transition-all cursor-pointer flex flex-col overflow-hidden ${
                        isSelected
                          ? 'bg-[#23251E] text-white border-[#23251E] shadow-md ring-2 ring-[#C5A059]'
                          : 'bg-[#FAF9F5] text-[#1E2E20] border-[#E5E3DB] hover:border-[#23251E]/40'
                      }`}
                    >
                      {/* Panoramic Destination Hero Strip */}
                      <div className="relative w-full aspect-[16/6] overflow-hidden rounded-t-2xl bg-[#23251E]">
                        <img
                          src={getOptimizedImageUrl(r.heroImage) || undefined}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      </div>

                      {/* Card Content */}
                      <div className="p-3.5 flex flex-col justify-between flex-1">
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-bold font-mono uppercase tracking-wider ${isSelected ? 'text-[#C5A059]' : 'text-[#8A1F1F]'}`}>
                            {r.role.toUpperCase()}
                          </span>
                          {isSelected && <UserCheck size={14} className="text-[#C5A059]" />}
                        </div>
                        <p className={`text-[10px] mt-1.5 leading-relaxed font-sans ${isSelected ? 'text-white/80' : 'text-[#8C8A7D]'}`}>
                          {r.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Credentials Inputs */}
            <div className="space-y-4 pt-2">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold">
                    {signInMode === 'shared_initial'
                      ? '2. Initial Studio Username'
                      : '2. Operator Email'}
                  </label>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    autoComplete={signInMode === 'shared_initial' ? 'username' : 'email'}
                    enterKeyHint="next"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={
                      signInMode === 'shared_initial'
                        ? 'Enter initial Studio username'
                        : 'Enter your Studio email'
                    }
                    required
                    className="w-full h-12 pl-10 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-base font-mono text-[#1E2E20] outline-none transition-colors scroll-mb-32"
                  />
                  {signInMode === 'shared_initial' ? (
                    <KeyRound size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                  ) : (
                    <Mail size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold">
                    {signInMode === 'shared_initial' ? '3. Initial Studio PIN' : '3. Operator Password'}
                  </label>
                </div>
                <div className="relative">
                  <input
                    type="password"
                    autoComplete={signInMode === 'shared_initial' ? 'off' : 'current-password'}
                    enterKeyHint="go"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={
                      signInMode === 'shared_initial'
                        ? 'Enter initial Studio PIN'
                        : 'Enter operator password...'
                    }
                    required
                    className="w-full h-12 pl-10 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-base font-mono text-[#1E2E20] outline-none transition-colors scroll-mb-32"
                  />
                  <Lock size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs text-[#8A1F1F] font-mono font-bold bg-[#8A1F1F]/10 p-3 rounded-xl border border-[#8A1F1F]/20">
                  {errorMsg}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 scroll-mb-32">
              {onCancel ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E5E3DB] text-xs font-mono uppercase tracking-wider text-[#8C8A7D] hover:text-[#1E2E20] transition-colors cursor-pointer"
                >
                  Back to App
                </button>
              ) : <div />}

              <button
                type="submit"
                disabled={isSubmitting}
                className="h-12 px-6 bg-[#23251E] hover:bg-[#32352B] text-white rounded-xl font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
              >
                <span>
                  {isSubmitting
                    ? signInMode === 'shared_initial'
                      ? 'Verifying...'
                      : 'Authenticating...'
                    : signInMode === 'shared_initial'
                      ? 'Continue to Personal Setup'
                      : 'Sign In to Studio'}
                </span>
                <ArrowRight size={14} className="text-[#C5A059]" />
              </button>
            </div>

            <div className="pt-3 border-t border-[#EFECE3] flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setPasswordInput('');
                  setAuthStage('mfa_setup_signin');
                }}
                className="min-h-[40px] px-3 text-xs font-medium text-[#4A4C40] hover:text-[#1E2E20] underline underline-offset-4 cursor-pointer inline-flex items-center gap-1.5"
              >
                <ShieldCheck size={13} className="text-[#3B5728]" />
                <span>Enroll Authenticator (MFA) for an account</span>
              </button>
            </div>
          </form>
        )}

        {/* ISOLATED MFA SETUP SIGN-IN (Grants ZERO Studio Access) */}
        {authStage === 'mfa_setup_signin' && (
          <form onSubmit={handleMfaSetupSignIn} className="p-6 sm:p-8 space-y-5">
            <div className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#E4E0D6] text-xs text-[#4A4C40] leading-relaxed">
              Use this screen to enroll an authenticator app (TOTP) on any verified Supabase account — including a new backup Global Creator account before its role is assigned. This session does <strong>not</strong> open Studio.
            </div>

            <div className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-2">
                  Account Email
                </label>
                <div className="relative">
                  <input
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="account@example.com"
                    required
                    className="w-full h-12 pl-10 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-base font-mono text-[#1E2E20] outline-none"
                  />
                  <Mail size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-2">
                  Account Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter account password..."
                    required
                    className="w-full h-12 pl-10 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-base font-mono text-[#1E2E20] outline-none"
                  />
                  <Lock size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs text-[#8A1F1F] font-mono font-bold bg-[#8A1F1F]/10 p-3 rounded-xl border border-[#8A1F1F]/20">
                  {errorMsg}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setPasswordInput('');
                  setAuthStage('signin');
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E5E3DB] text-xs font-mono uppercase tracking-wider text-[#8C8A7D] hover:text-[#1E2E20] cursor-pointer inline-flex items-center gap-1.5"
              >
                <ArrowLeft size={14} />
                <span>Back to Sign In</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="h-12 px-6 bg-[#23251E] hover:bg-[#32352B] text-white rounded-xl font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>{isSubmitting ? 'Signing In...' : 'Continue to MFA Setup'}</span>
                <ArrowRight size={14} className="text-[#C5A059]" />
              </button>
            </div>
          </form>
        )}

        {/* ISOLATED MFA SETUP PANEL */}
        {authStage === 'mfa_setup_panel' && (
          <div className="p-6 sm:p-8 space-y-5">
            <StudioMfaSetupCard accountEmail={mfaSetupEmail} />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleExitMfaSetup()}
                className="h-12 px-6 bg-[#23251E] hover:bg-[#32352B] text-white rounded-xl font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2 cursor-pointer"
              >
                <span>Done &amp; Sign Out</span>
                <ArrowRight size={14} className="text-[#C5A059]" />
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: Set Personal Credentials After Shared Initial Entry */}
        {authStage === 'claim_personal' && (
          <form onSubmit={handleClaimPersonalAccount} className="p-6 sm:p-8 space-y-5">
            <div className="p-4 rounded-2xl bg-[#E8F5E9] border border-[#C8E6C9] flex items-start gap-3">
              <CheckCircle2 size={18} className="text-[#2E7D32] shrink-0 mt-0.5" />
              <div className="text-xs text-[#1B5E20] leading-relaxed">
                <strong className="font-mono uppercase tracking-wider text-[10px] block mb-0.5">
                  Initial Studio Entry Verified
                </strong>
                Create your own unique personal login credentials below. You will verify ownership of your email address before a Super Admin activates your Studio role.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-2">
                  1. Your Full Name
                </label>
                <div className="relative">
                  <input
                    type="text"
                    autoComplete="name"
                    value={fullNameInput}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    placeholder="Full name"
                    required
                    className="w-full h-12 pl-10 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-sm font-mono text-[#1E2E20] outline-none transition-colors"
                  />
                  <User size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-2">
                  2. Your Personal Work Email
                </label>
                <div className="relative">
                  <input
                    type="email"
                    autoComplete="email"
                    value={personalEmailInput}
                    onChange={(e) => setPersonalEmailInput(e.target.value)}
                    placeholder="name@company.com"
                    required
                    className="w-full h-12 pl-10 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-sm font-mono text-[#1E2E20] outline-none transition-colors"
                  />
                  <Mail size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-2">
                  3. Requested Studio Role
                </label>
                <select
                  value={requestedRole}
                  onChange={(e) => setRequestedRole(e.target.value as CanonicalStudioRole)}
                  className="w-full h-12 px-3.5 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-sm font-mono text-[#1E2E20] outline-none transition-colors"
                >
                  {AVAILABLE_ROLES.map((r) => {
                    const canonical = STUDIO_ROLE_TO_CANONICAL[r.role];
                    return (
                      <option key={canonical} value={canonical}>
                        {r.role}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-2">
                  4. Country Workspace Scope
                </label>
                <div className="relative">
                  <select
                    value={requestedCountry}
                    onChange={(e) => setRequestedCountry(e.target.value)}
                    required
                    className="w-full h-12 pl-10 pr-3.5 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-sm font-mono text-[#1E2E20] outline-none transition-colors"
                  >
                    {eligibleCountries.map((country) => (
                      <option key={country.code} value={country.code}>
                        {country.code} — {country.name_en}
                      </option>
                    ))}
                    <option value="ALL">ALL — Group / Multi-Country (Super Admin approval)</option>
                  </select>
                  <Globe size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D] pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-2">
                  5. Create Personal Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="Min 12 chars (letters + numbers)"
                    required
                    minLength={12}
                    className="w-full h-12 pl-10 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-sm font-mono text-[#1E2E20] outline-none transition-colors"
                  />
                  <Lock size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8C8A7D] font-bold mb-2">
                  6. Confirm Personal Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="Re-enter personal password"
                    required
                    minLength={12}
                    className="w-full h-12 pl-10 pr-4 bg-[#FAF9F5] border border-[#E5E3DB] focus:border-[#23251E] rounded-xl text-sm font-mono text-[#1E2E20] outline-none transition-colors"
                  />
                  <Lock size={16} className="absolute left-3.5 top-3.5 text-[#8C8A7D]" />
                </div>
              </div>
            </div>

            <p className="text-[11px] font-mono text-[#8C8A7D]">
              Requirement: at least 12 characters with both letters and numbers, different from the shared initial Studio PIN.
            </p>

            {errorMsg && (
              <p className="text-xs text-[#8A1F1F] font-mono font-bold bg-[#8A1F1F]/10 p-3 rounded-xl border border-[#8A1F1F]/20">
                {errorMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleResetToSignIn()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E5E3DB] text-xs font-mono uppercase tracking-wider text-[#57534E] hover:text-[#1E2E20] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <ArrowLeft size={14} />
                <span>Cancel</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting || eligibleCountries.length === 0}
                className="h-12 px-6 bg-[#23251E] hover:bg-[#32352B] text-white rounded-xl font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
              >
                <span>{isSubmitting ? 'Saving Credentials...' : 'Save Personal Credentials'}</span>
                <ArrowRight size={14} className="text-[#C5A059]" />
              </button>
            </div>
          </form>
        )}

        {/* STAGE 3: Email Verification + Awaiting Super Admin Role Activation */}
        {authStage === 'pending_approval' && (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DB] space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[#FFF8E1] border border-[#FFE082] flex items-center justify-center shrink-0">
                  <Clock size={18} className="text-[#B45309]" />
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest font-bold text-[#B45309] block">
                    EMAIL VERIFICATION &amp; SUPER ADMIN APPROVAL REQUIRED
                  </span>
                  <h3 className="font-serif font-bold text-lg text-[#1E2E20]">
                    Your personal Studio credentials are registered
                  </h3>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Your individual account <strong className="font-mono text-[#1E2E20]">{claimedEmail}</strong> has been created for role{' '}
                <strong className="text-[#8A1F1F]">{requestedRoleLabel}</strong> ({requestedCountry}).
              </p>

              <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#57534E] leading-relaxed">
                <li>
                  <strong>Verify your email ownership:</strong>{' '}
                  {verificationEmailSent
                    ? 'Open the confirmation link sent to your email inbox.'
                    : 'Confirm your email address via your Supabase verification link.'}
                </li>
                <li>
                  <strong>Await Super Admin activation:</strong> Once verified, a Super Admin approves your role and country scope in{' '}
                  <span className="font-mono text-[#1E2E20]">Studio Settings → Operator Onboarding</span>.
                </li>
              </ol>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleResetToSignIn(claimedEmail)}
                className="h-12 px-6 bg-[#23251E] hover:bg-[#32352B] text-white rounded-xl font-mono text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-all cursor-pointer shadow-sm"
              >
                <span>Return to Studio Sign In</span>
                <ArrowRight size={14} className="text-[#C5A059]" />
              </button>
            </div>
          </div>
        )}

        {/* Footer info */}
        <div className="bg-[#FAF9F5] border-t border-[#E5E3DB] p-4 px-6 text-center text-[10px] font-mono text-[#8C8A7D]">
          IDEMO Studio Operating Governance System • Zero Tracking • Supabase Auth Sync
        </div>
      </div>
    </div>
  );
}
