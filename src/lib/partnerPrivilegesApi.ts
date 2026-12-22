/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { partnerSessionStorage } from './partnerSessionStorage';

export type PartnerPrivilegeStatus =
  | 'active'
  | 'filled'
  | 'expired'
  | 'withdrawn'
  | 'admin_paused';

export interface PublicPartnerPrivilege {
  id: string;
  country_code: string;
  partner_id: string;
  partner_name: string;
  recommendation_id: string | null;
  recommendation_source_id: string | null;
  recommendation_title: string | null;
  recommendation_image: string | null;
  headline: string;
  venue_name: string;
  locality: string;
  summary: string;
  indicative_rate: string | null;
  spots_total: number;
  spots_remaining: number;
  expires_at: string;
  created_at: string;
}

export interface PartnerOwnedPrivilege extends Omit<PublicPartnerPrivilege, 'partner_name' | 'recommendation_image'> {
  status: PartnerPrivilegeStatus;
  admin_pause_reason: string | null;
  updated_at: string;
}

export interface AdminPartnerPrivilege extends PartnerOwnedPrivilege {
  partner_public_code: string | null;
  partner_name: string;
  partner_status: string;
  partner_can_publish_privileges: boolean;
}

export interface AdminPartnerPrivilegePermissionRow {
  id: string;
  public_code: string | null;
  name: string;
  status: string;
  can_publish_privileges: boolean;
  country_code: string;
}

export interface CreatePartnerPrivilegeInput {
  headline: string;
  venue_name: string;
  locality: string;
  summary: string;
  indicative_rate?: string;
  spots_total: number;
  duration_hours: number;
  recommendation_id?: string | null;
}

function getEdgeBaseUrl(): { url: string; anonKey: string } | null {
  if (!isSupabaseConfigured()) return null;
  const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
  const url = String(metaEnv.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = String(metaEnv.VITE_SUPABASE_ANON_KEY || '');
  if (!url || !anonKey) return null;
  return { url: `${url}/functions/v1/partner_privileges`, anonKey };
}

async function getStudioBearerToken(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data?.session?.access_token || null;
}

export function formatPrivilegeTimeRemaining(expiresAtIso: string, nowMs: number = Date.now()): string {
  const targetMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(targetMs) || targetMs <= nowMs) return 'Expired';
  const diffMs = targetMs - nowMs;
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days >= 1) {
    return `${days}d ${hours}h left`;
  }
  if (hours >= 1) {
    return `${hours}h ${mins}m left`;
  }
  return `${Math.max(1, mins)}m left`;
}

/**
 * Offline-safe public fetch of active Private Openings for ANY country code.
 * Returns [] cleanly when offline or unconfigured so core app UX never degrades.
 */
export async function fetchPublicPartnerPrivileges(countryCode: string): Promise<PublicPartnerPrivilege[]> {
  const cfg = getEdgeBaseUrl();
  const normalizedCode = String(countryCode || '').trim().toUpperCase();
  if (!cfg || !normalizedCode) return [];

  try {
    const res = await fetch(`${cfg.url}/public?country_code=${encodeURIComponent(normalizedCode)}`, {
      method: 'GET',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
      },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.success || !Array.isArray(data.privileges)) return [];
    return data.privileges as PublicPartnerPrivilege[];
  } catch {
    return [];
  }
}

export async function fetchPartnerOwnedPrivileges(): Promise<{
  success: boolean;
  canPublishPrivileges: boolean;
  partnerCountryCode?: string;
  partnerName?: string;
  activeCount: number;
  maxActive: number;
  privileges: PartnerOwnedPrivilege[];
  error?: string;
}> {
  const cfg = getEdgeBaseUrl();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return {
      success: false,
      canPublishPrivileges: false,
      activeCount: 0,
      maxActive: 2,
      privileges: [],
      error: 'Active partner session required.',
    };
  }

  try {
    const res = await fetch(`${cfg.url}/partner/list`, {
      method: 'GET',
      headers: {
        apikey: cfg.anonKey,
        'x-partner-session': session.sessionToken,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return {
        success: false,
        canPublishPrivileges: false,
        activeCount: 0,
        maxActive: 2,
        privileges: [],
        error: data.message || data.error || 'Unable to load Private Openings.',
      };
    }

    return {
      success: true,
      canPublishPrivileges: Boolean(data.can_publish_privileges),
      partnerCountryCode: data.partner_country_code,
      partnerName: data.partner_name,
      activeCount: Number(data.active_count || 0),
      maxActive: Number(data.max_active || 2),
      privileges: Array.isArray(data.privileges) ? data.privileges : [],
    };
  } catch (err: any) {
    return {
      success: false,
      canPublishPrivileges: false,
      activeCount: 0,
      maxActive: 2,
      privileges: [],
      error: err?.message || 'Network unavailable.',
    };
  }
}

export async function createPartnerPrivilege(input: CreatePartnerPrivilegeInput): Promise<{
  success: boolean;
  privilege?: PartnerOwnedPrivilege;
  error?: string;
}> {
  const cfg = getEdgeBaseUrl();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return { success: false, error: 'Active partner session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/partner/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not publish Private Opening.' };
    }
    return { success: true, privilege: data.privilege };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export async function updatePartnerPrivilegeSpots(
  privilegeId: string,
  spotsRemaining: number
): Promise<{ success: boolean; privilege?: PartnerOwnedPrivilege; error?: string }> {
  const cfg = getEdgeBaseUrl();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return { success: false, error: 'Active partner session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/partner/update-spots`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({ privilege_id: privilegeId, spots_remaining: spotsRemaining }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not update availability.' };
    }
    return { success: true, privilege: data.privilege };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export async function withdrawPartnerPrivilege(
  privilegeId: string
): Promise<{ success: boolean; error?: string }> {
  const cfg = getEdgeBaseUrl();
  const session = partnerSessionStorage.getPartnerSession();
  if (!cfg || !session?.sessionToken) {
    return { success: false, error: 'Active partner session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/partner/withdraw`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        'x-partner-session': session.sessionToken,
      },
      body: JSON.stringify({ privilege_id: privilegeId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not withdraw opening.' };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network unavailable.' };
  }
}

export async function fetchAdminPartnerPrivileges(countryCode: string): Promise<{
  success: boolean;
  privileges: AdminPartnerPrivilege[];
  partners: AdminPartnerPrivilegePermissionRow[];
  error?: string;
}> {
  const cfg = getEdgeBaseUrl();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return {
      success: false,
      privileges: [],
      partners: [],
      error: 'Studio Admin session required.',
    };
  }

  try {
    const res = await fetch(`${cfg.url}/admin/list?country_code=${encodeURIComponent(countryCode.toUpperCase())}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return {
        success: false,
        privileges: [],
        partners: [],
        error: data.message || data.error || 'Could not load Private Openings monitor.',
      };
    }
    return {
      success: true,
      privileges: Array.isArray(data.privileges) ? data.privileges : [],
      partners: Array.isArray(data.partners) ? data.partners : [],
    };
  } catch (err: any) {
    return { success: false, privileges: [], partners: [], error: err?.message || 'Network error.' };
  }
}

export async function togglePartnerPrivilegePermissionAdmin(params: {
  partnerId?: string;
  publicCode?: string;
  canPublishPrivileges: boolean;
}): Promise<{ success: boolean; canPublishPrivileges?: boolean; error?: string }> {
  const cfg = getEdgeBaseUrl();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return { success: false, error: 'Studio Admin session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/admin/toggle-partner-permission`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        partner_id: params.partnerId,
        public_code: params.publicCode,
        can_publish_privileges: params.canPublishPrivileges,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not update partner permission.' };
    }
    const persisted = data.partner?.can_publish_privileges;
    if (typeof persisted !== 'boolean' || persisted !== params.canPublishPrivileges) {
      return {
        success: false,
        error: 'Database did not confirm the updated Private Openings permission.',
      };
    }
    return { success: true, canPublishPrivileges: persisted };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error.' };
  }
}

export async function pausePartnerPrivilegeAdmin(
  privilegeId: string,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  const cfg = getEdgeBaseUrl();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return { success: false, error: 'Studio Admin session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/admin/pause`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ privilege_id: privilegeId, reason }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not pause Private Opening.' };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error.' };
  }
}

export async function resumePartnerPrivilegeAdmin(
  privilegeId: string
): Promise<{ success: boolean; error?: string }> {
  const cfg = getEdgeBaseUrl();
  const token = await getStudioBearerToken();
  if (!cfg || !token) {
    return { success: false, error: 'Studio Admin session required.' };
  }

  try {
    const res = await fetch(`${cfg.url}/admin/resume`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ privilege_id: privilegeId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { success: false, error: data.message || data.error || 'Could not resume Private Opening.' };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error.' };
  }
}
