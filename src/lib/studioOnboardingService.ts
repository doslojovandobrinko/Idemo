/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Studio Option B Shared Initial Onboarding Client Service
 *
 * All shared credential verification, dynamic country lookup against
 * public.countries, personal account creation, email ownership verification,
 * and Super Admin role approval occur exclusively on the server inside the
 * `studio_onboarding` Supabase Edge Function. Zero passwords, PINs, or
 * country allowlists are hardcoded in client code.
 */

import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import type { CanonicalStudioRole, StudioRole } from '../components/studio/types';

/**
 * Dynamic country scope code validated server-side against public.countries (SSOT),
 * or 'ALL' for separately authorized multi-country scope.
 */
export type StudioRequestedCountryCode = string;

export interface EligibleOnboardingCountry {
  code: string;
  name_en: string;
  public_launch_status: string;
}

export interface StudioOnboardingRequestRecord {
  id: string;
  auth_user_id: string;
  email: string;
  full_name: string;
  requested_role: CanonicalStudioRole;
  requested_country_code: StudioRequestedCountryCode;
  assigned_role: CanonicalStudioRole | null;
  assigned_country_code: StudioRequestedCountryCode | null;
  can_publish_public: boolean;
  status: 'pending_approval' | 'approved' | 'rejected' | 'revoked';
  email_verified?: boolean;
  email_confirmed_at?: string | null;
  reviewer_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export const STUDIO_ROLE_TO_CANONICAL: Record<StudioRole, CanonicalStudioRole> = {
  'Super Admin': 'super_admin',
  'Editor': 'editorial_lead',
  'Curator': 'curator',
  'Translator': 'translator',
  'Partner Manager': 'partner_manager',
  'Release Manager': 'release_manager',
};

function parseEligibleCountries(raw: unknown): EligibleOnboardingCountry[] {
  if (!Array.isArray(raw)) return [];
  const parsed: EligibleOnboardingCountry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const code = String((item as any).code || '').trim().toUpperCase();
    if (!/^[A-Z]{2,8}$/.test(code)) continue;
    parsed.push({
      code,
      name_en: String((item as any).name_en || code),
      public_launch_status: String((item as any).public_launch_status || 'STUDIO_DRAFT'),
    });
  }
  return parsed;
}

function getOnboardingFunctionBaseUrl(): { url: string; anonKey: string } | null {
  if (!isSupabaseConfigured()) return null;
  const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!supabaseUrl || !anonKey) return null;
  return {
    url: `${supabaseUrl}/functions/v1/studio_onboarding`,
    anonKey,
  };
}

export async function verifySharedStudioEntry(
  username: string,
  password: string
): Promise<{
  success: boolean;
  sharedUsername?: string;
  eligibleCountries?: EligibleOnboardingCountry[];
  error?: string;
  errorCode?: string;
}> {
  const cfg = getOnboardingFunctionBaseUrl();
  if (!cfg) {
    return {
      success: false,
      errorCode: 'SUPABASE_UNCONFIGURED',
      error: 'Supabase is not configured in this environment.',
    };
  }

  try {
    const res = await fetch(`${cfg.url}/verify-shared-entry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
      },
      body: JSON.stringify({
        username: username.trim(),
        password,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        errorCode: data?.error || `HTTP_${res.status}`,
        error: data?.message || 'Initial Studio credentials could not be verified.',
      };
    }

    const eligibleCountries = parseEligibleCountries(data.eligible_countries);
    if (eligibleCountries.length === 0) {
      return {
        success: false,
        errorCode: 'COUNTRY_REGISTRY_UNAVAILABLE',
        error: 'Eligible countries could not be loaded from public.countries. Onboarding cannot continue securely.',
      };
    }

    return {
      success: true,
      sharedUsername: data.shared_username || username.trim(),
      eligibleCountries,
    };
  } catch (err: any) {
    return {
      success: false,
      errorCode: 'NETWORK_ERROR',
      error: err?.message || 'Unable to reach Studio onboarding service.',
    };
  }
}

export async function claimPersonalStudioAccount(params: {
  initialUsername: string;
  initialPassword: string;
  fullName: string;
  personalEmail: string;
  newPassword: string;
  confirmPassword: string;
  requestedRole: CanonicalStudioRole;
  requestedCountryCode: StudioRequestedCountryCode;
}): Promise<{
  success: boolean;
  status?: 'pending_approval';
  email?: string;
  emailVerificationRequired?: boolean;
  emailVerificationSent?: boolean;
  message?: string;
  error?: string;
  errorCode?: string;
}> {
  const cfg = getOnboardingFunctionBaseUrl();
  if (!cfg) {
    return {
      success: false,
      errorCode: 'SUPABASE_UNCONFIGURED',
      error: 'Supabase is not configured in this environment.',
    };
  }

  try {
    const res = await fetch(`${cfg.url}/claim-account`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
      },
      body: JSON.stringify({
        initial_username: params.initialUsername.trim(),
        initial_password: params.initialPassword,
        full_name: params.fullName.trim(),
        personal_email: params.personalEmail.trim().toLowerCase(),
        new_password: params.newPassword,
        confirm_password: params.confirmPassword,
        requested_role: params.requestedRole,
        requested_country_code: params.requestedCountryCode.trim().toUpperCase(),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        errorCode: data?.error || `HTTP_${res.status}`,
        error: data?.message || 'Could not create personal Studio credentials.',
      };
    }

    return {
      success: true,
      status: 'pending_approval',
      email: data.email || params.personalEmail.trim().toLowerCase(),
      emailVerificationRequired: Boolean(data.email_verification_required ?? true),
      emailVerificationSent: Boolean(data.email_verification_sent),
      message: data.message,
    };
  } catch (err: any) {
    return {
      success: false,
      errorCode: 'NETWORK_ERROR',
      error: err?.message || 'Unable to reach Studio onboarding service.',
    };
  }
}

async function getAdminAccessToken(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || null;
}

export async function fetchStudioOnboardingRequests(): Promise<{
  success: boolean;
  requests: StudioOnboardingRequestRecord[];
  eligibleCountries: EligibleOnboardingCountry[];
  error?: string;
}> {
  const cfg = getOnboardingFunctionBaseUrl();
  if (!cfg) {
    return { success: false, requests: [], eligibleCountries: [], error: 'Supabase is not configured.' };
  }

  const accessToken = await getAdminAccessToken();
  if (!accessToken) {
    return { success: false, requests: [], eligibleCountries: [], error: 'Active Super Admin session is required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/pending-requests`, {
      method: 'GET',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        requests: [],
        eligibleCountries: [],
        error: data?.message || `HTTP ${res.status}: Failed to load onboarding requests.`,
      };
    }
    return {
      success: true,
      requests: Array.isArray(data.requests) ? data.requests : [],
      eligibleCountries: parseEligibleCountries(data.eligible_countries),
    };
  } catch (err: any) {
    return {
      success: false,
      requests: [],
      eligibleCountries: [],
      error: err?.message || 'Unable to fetch Studio onboarding requests.',
    };
  }
}

export async function reviewStudioOnboardingRequest(params: {
  requestId: string;
  decision: 'approve' | 'reject' | 'revoke';
  assignedRole?: CanonicalStudioRole;
  assignedCountryCode?: StudioRequestedCountryCode;
  canPublishPublic?: boolean;
  reviewerNote?: string;
}): Promise<{
  success: boolean;
  request?: StudioOnboardingRequestRecord;
  message?: string;
  error?: string;
}> {
  const cfg = getOnboardingFunctionBaseUrl();
  if (!cfg) {
    return { success: false, error: 'Supabase is not configured.' };
  }

  const accessToken = await getAdminAccessToken();
  if (!accessToken) {
    return { success: false, error: 'Active Super Admin session is required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/review-request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        request_id: params.requestId,
        decision: params.decision,
        assigned_role: params.assignedRole,
        assigned_country_code: params.assignedCountryCode?.trim().toUpperCase(),
        can_publish_public: Boolean(params.canPublishPublic),
        reviewer_note: params.reviewerNote?.trim() || undefined,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.message || `HTTP ${res.status}: Review action failed.`,
      };
    }

    return {
      success: true,
      request: data.request,
      message: data.message,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Unable to submit review decision.',
    };
  }
}
