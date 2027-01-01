/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — GLOBAL CREATOR PARTNER ONBOARDING ADMIN SERVICE
 * Governance Version 1.3 (Authoritative & Binding)
 *
 * Security & Authority Invariants:
 *   1. Strictly restricted to the single verified active Global Creator
 *      (`countryScope.source === 'supabase' && countryScope.authenticated === true && countryScope.isCreator === true`).
 *      Generic `Super Admin` (`isSuperAdmin`) is ALWAYS rejected.
 *   2. Uses the live signed-in Creator Supabase session to call the 4 existing
 *      deployed server-enforced RPCs (no manual JWT, no terminal commands):
 *        - public.idemo_creator_provision_onboarding_template_secure
 *        - public.idemo_creator_set_country_partner_onboarding_secure
 *        - public.idemo_creator_rotate_onboarding_template_pin_secure
 *        - public.idemo_creator_revoke_onboarding_template_secure
 *   3. NEVER persists plaintext PINs anywhere (storage, logs, state after submit).
 *   4. Permanently excludes synthetic test country `ZZ` and test countries.
 *   5. Never fabricates template/credential status when RLS restricts direct
 *      reads on `public.partners` — surfaces `unknown` honestly instead.
 */

import type { CountryIsoCode } from '../config/countries';
import type { StudioCountryScopeResult } from './studioCountryScopeService';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { isNonTestOperationalCountry } from './studioOperationalOverviewService';

export type TemplateLifecycleDisplay = 'active' | 'suspended' | 'missing' | 'not_provisioned' | 'unknown';
export type CredentialConfiguredDisplay = 'configured' | 'not_configured' | 'unknown';

export interface CreatorCountryOnboardingStatusRow {
  countryCode: CountryIsoCode;
  countryName: string;
  publicLaunchStatus: string;
  onboardingCode: string; // Always IDEMO-<ISO2>
  onboardingEnabled: boolean | null;
  templateStatus: TemplateLifecycleDisplay;
  credentialStatus: CredentialConfiguredDisplay;
  publicAvailabilityChecked: boolean;
  publicAvailable: boolean | null;
  statusNote?: string;
}

export interface CreatorOnboardingRpcResult {
  success: boolean;
  error?: string;
  message: string;
  countryCode?: string;
  publicCode?: string;
  partnerOnboardingEnabled?: boolean;
  templateStatus?: TemplateLifecycleDisplay;
  credentialStatus?: CredentialConfiguredDisplay;
  revokedSessionsCount?: number;
}

const WEAK_TEMPLATE_PINS = new Set([
  '1234',
  '4321',
  '0000',
  '1111',
  '2222',
  '3333',
  '4444',
  '5555',
  '6666',
  '7777',
  '8888',
  '9999',
]);

export function isVerifiedGlobalCreatorScope(
  countryScope: StudioCountryScopeResult | null | undefined
): boolean {
  return Boolean(
    countryScope &&
      countryScope.source === 'supabase' &&
      countryScope.authenticated === true &&
      countryScope.isCreator === true
  );
}

export function expectedCountryOnboardingCode(countryCode: string): string | null {
  const cc = String(countryCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc) || cc === 'ZZ') return null;
  return `IDEMO-${cc}`;
}

export function validateOnboardingTemplatePin(rawPin: string): { valid: boolean; error?: string } {
  const pin = String(rawPin || '').trim();
  if (!/^[0-9]{4}$/.test(pin)) {
    return { valid: false, error: 'Activation PIN must be exactly 4 digits.' };
  }
  if (WEAK_TEMPLATE_PINS.has(pin)) {
    return { valid: false, error: 'Choose a non-trivial 4-digit PIN (avoid 1234, 4321, or repeated digits).' };
  }
  return { valid: true };
}

function getPartnerResolutionEdgeBase(): { url: string; anonKey: string } | null {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env || {};
  const baseUrl = String(metaEnv.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = String(metaEnv.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!baseUrl || !anonKey) return null;
  return { url: `${baseUrl}/functions/v1/partner_resolution`, anonKey };
}

export interface CreatorOnboardingClientAdapter {
  supabaseClient?: any;
  fetchPublicAvailability?: (countryCode: string) => Promise<{ ok: boolean; available: boolean }>;
}

async function defaultFetchPublicOnboardingAvailability(
  countryCode: string
): Promise<{ ok: boolean; available: boolean }> {
  const cfg = getPartnerResolutionEdgeBase();
  if (!cfg) return { ok: false, available: false };
  try {
    const res = await fetch(
      `${cfg.url}/onboarding/availability?country_code=${encodeURIComponent(countryCode)}`,
      {
        method: 'GET',
        cache: 'no-store',
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
        },
      }
    );
    if (!res.ok) return { ok: false, available: false };
    const data = await res.json().catch(() => null);
    if (!data || typeof data.available !== 'boolean') {
      return { ok: false, available: false };
    }
    return { ok: true, available: data.available === true };
  } catch {
    return { ok: false, available: false };
  }
}

/**
 * Loads per-country partner onboarding status for the verified active Global Creator.
 * Uses only existing read paths (`public.countries`, non-secret `public.partners` columns
 * if permitted by RLS, and public `/onboarding/availability`). Never fabricates template
 * or credential state when RLS restricts direct reads on `public.partners`.
 */
export async function fetchCreatorCountryOnboardingStatuses(
  countryScope: StudioCountryScopeResult | null | undefined,
  adapter?: CreatorOnboardingClientAdapter
): Promise<{
  authorized: boolean;
  rows: CreatorCountryOnboardingStatusRow[];
  readNotice?: string;
  rpcSourceUsed?: boolean;
  error?: string;
}> {
  if (!isVerifiedGlobalCreatorScope(countryScope)) {
    return {
      authorized: false,
      rows: [],
      error: 'Global Creator authority is required to inspect partner onboarding controls.',
    };
  }

  const eligibleScopeCountries = (countryScope?.allowedCountries || []).filter(isNonTestOperationalCountry);
  const supabase =
    adapter?.supabaseClient !== undefined
      ? adapter.supabaseClient
      : isSupabaseConfigured()
        ? getSupabaseClient()
        : null;

  // 0. Preferred authoritative path: Creator-exclusive read-only status metadata RPC
  //    (zero PINs, zero hashes, zero RLS weakening; returns onboarding_enabled,
  //     template_status ['active'|'suspended'|'missing'], credential_configured [boolean])
  let statusRpcMissing = false;
  if (supabase && typeof supabase.rpc === 'function') {
    try {
      const { data: rpcData, error: rpcErr } = await supabase.rpc(
        'idemo_creator_get_partner_onboarding_status_secure'
      );

      if (!rpcErr && rpcData && rpcData.success === true && Array.isArray(rpcData.countries)) {
        const rpcRows: CreatorCountryOnboardingStatusRow[] = [];
        const seenRpc = new Set<string>();
        for (const item of rpcData.countries as Array<Record<string, any>>) {
          const cc = String(item?.country_code || '').trim().toUpperCase();
          if (!/^[A-Z]{2}$/.test(cc) || cc === 'ZZ' || seenRpc.has(cc)) continue;
          seenRpc.add(cc);

          const rawTpl = String(item?.template_status || '').trim().toLowerCase();
          const templateStatus: TemplateLifecycleDisplay =
            rawTpl === 'active'
              ? 'active'
              : rawTpl === 'suspended'
                ? 'suspended'
                : rawTpl === 'missing' || rawTpl === 'not_provisioned'
                  ? 'missing'
                  : 'unknown';

          const onboardingEnabled =
            typeof item?.onboarding_enabled === 'boolean' ? item.onboarding_enabled : null;
          const credentialStatus: CredentialConfiguredDisplay =
            typeof item?.credential_configured === 'boolean'
              ? item.credential_configured
                ? 'configured'
                : 'not_configured'
              : 'unknown';

          const expectedCode = expectedCountryOnboardingCode(cc) || `IDEMO-${cc}`;
          const publicCode = String(item?.onboarding_code || expectedCode).trim().toUpperCase();

          rpcRows.push({
            countryCode: cc as CountryIsoCode,
            countryName: String(item?.country_name || cc),
            publicLaunchStatus: String(item?.public_launch_status || 'STUDIO_DRAFT'),
            onboardingCode: publicCode || expectedCode,
            onboardingEnabled,
            templateStatus,
            credentialStatus,
            publicAvailabilityChecked: false,
            publicAvailable:
              onboardingEnabled === true && templateStatus === 'active' && credentialStatus === 'configured'
                ? true
                : onboardingEnabled === false
                  ? false
                  : null,
          });
        }

        if (rpcRows.length > 0) {
          return {
            authorized: true,
            rows: rpcRows,
            rpcSourceUsed: true,
          };
        }
      } else if (rpcData && rpcData.success === false && rpcData.error === 'FORBIDDEN_CREATOR_ONLY') {
        return {
          authorized: false,
          rows: [],
          error: String(rpcData.message || 'Global Creator authority is required.'),
        };
      } else if (rpcErr) {
        const msg = String(rpcErr.message || rpcErr.code || '').toLowerCase();
        if (
          msg.includes('could not find the function') ||
          msg.includes('pgrst202') ||
          msg.includes('does not exist') ||
          msg.includes('42883')
        ) {
          statusRpcMissing = true;
        }
      }
    } catch {
      // Fall through safely to existing fallback read path
    }
  }

  const countryDbMap = new Map<
    string,
    {
      name_en: string;
      public_launch_status: string;
      partner_onboarding_enabled: boolean | null;
      is_test_country: boolean;
    }
  >();

  // 1. Read authoritative `partner_onboarding_enabled` flag from `public.countries`
  if (supabase && typeof supabase.from === 'function') {
    try {
      const { data, error } = await supabase
        .from('countries')
        .select('code, name_en, public_launch_status, is_test_country, partner_onboarding_enabled')
        .order('code', { ascending: true });

      if (!error && Array.isArray(data)) {
        for (const r of data as Array<Record<string, any>>) {
          const cc = String(r?.code || '').trim().toUpperCase();
          if (!/^[A-Z]{2}$/.test(cc) || cc === 'ZZ' || r?.is_test_country === true) continue;
          countryDbMap.set(cc, {
            name_en: String(r?.name_en || cc),
            public_launch_status: String(r?.public_launch_status || 'STUDIO_DRAFT'),
            partner_onboarding_enabled:
              typeof r?.partner_onboarding_enabled === 'boolean' ? r.partner_onboarding_enabled : null,
            is_test_country: Boolean(r?.is_test_country),
          });
        }
      }
    } catch {
      // Fall back to scope countries + availability check below
    }
  }

  // Merge non-test countries from scope & DB
  const orderedCodes: CountryIsoCode[] = [];
  const seen = new Set<string>();
  for (const entry of eligibleScopeCountries) {
    if (!seen.has(entry.countryCode)) {
      seen.add(entry.countryCode);
      orderedCodes.push(entry.countryCode);
    }
  }
  for (const cc of countryDbMap.keys()) {
    if (!seen.has(cc)) {
      seen.add(cc);
      orderedCodes.push(cc as CountryIsoCode);
    }
  }

  // 2. Attempt non-secret template read (NEVER selects passport_pin_hash).
  //    Under strict `select_own_partner_profile` RLS, this returns 0 rows cleanly.
  const templateRowMap = new Map<
    string,
    { status: string; public_code: string; must_change_pin?: boolean; pin_reset_at?: string | null }
  >();
  let directTemplateReadAvailable = false;

  if (supabase && typeof supabase.from === 'function') {
    try {
      const { data: tplRows, error: tplErr } = await supabase
        .from('partners')
        .select('country_code, public_code, status, is_onboarding_template, must_change_pin, pin_reset_at')
        .eq('is_onboarding_template', true);

      if (!tplErr && Array.isArray(tplRows) && tplRows.length > 0) {
        directTemplateReadAvailable = true;
        for (const t of tplRows as Array<Record<string, any>>) {
          const cc = String(t?.country_code || '').trim().toUpperCase();
          if (!/^[A-Z]{2}$/.test(cc) || cc === 'ZZ') continue;
          templateRowMap.set(cc, {
            status: String(t?.status || '').trim().toLowerCase(),
            public_code: String(t?.public_code || `IDEMO-${cc}`).trim().toUpperCase(),
            must_change_pin: typeof t?.must_change_pin === 'boolean' ? t.must_change_pin : undefined,
            pin_reset_at: typeof t?.pin_reset_at === 'string' ? t.pin_reset_at : null,
          });
        }
      }
    } catch {
      // Expected under strict partner RLS
    }
  }

  // 3. Probe authoritative public `/onboarding/availability?country_code=<ISO>` per country
  const availabilityFn = adapter?.fetchPublicAvailability || defaultFetchPublicOnboardingAvailability;
  const availabilityResults = await Promise.all(
    orderedCodes.map(async (cc) => ({
      cc,
      probe: await availabilityFn(cc),
    }))
  );
  const availMap = new Map<string, { ok: boolean; available: boolean }>(
    availabilityResults.map((x) => [x.cc, x.probe])
  );

  const rows: CreatorCountryOnboardingStatusRow[] = orderedCodes.map((cc) => {
    const scopeEntry = eligibleScopeCountries.find((e) => e.countryCode === cc);
    const dbEntry = countryDbMap.get(cc);
    const tplEntry = templateRowMap.get(cc);
    const probe = availMap.get(cc);
    const expectedCode = expectedCountryOnboardingCode(cc) || `IDEMO-${cc}`;

    const onboardingEnabled =
      dbEntry && typeof dbEntry.partner_onboarding_enabled === 'boolean'
        ? dbEntry.partner_onboarding_enabled
        : probe?.ok && probe.available
          ? true
          : null;

    let templateStatus: TemplateLifecycleDisplay = 'unknown';
    let credentialStatus: CredentialConfiguredDisplay = 'unknown';
    let statusNote: string | undefined;

    if (tplEntry) {
      templateStatus = tplEntry.status === 'active' ? 'active' : 'suspended';
      if (probe?.ok && probe.available) {
        credentialStatus = 'configured';
      } else if (tplEntry.status === 'suspended') {
        credentialStatus = 'not_configured';
      } else if (tplEntry.pin_reset_at) {
        credentialStatus = 'configured';
      } else {
        credentialStatus = 'unknown';
      }
    } else if (probe?.ok && probe.available) {
      // Public availability returns TRUE strictly when country is enabled AND active template has PIN hash configured
      templateStatus = 'active';
      credentialStatus = 'configured';
    } else if (directTemplateReadAvailable) {
      templateStatus = 'missing';
      credentialStatus = 'not_configured';
    } else {
      templateStatus = 'unknown';
      credentialStatus = 'unknown';
      statusNote =
        onboardingEnabled === false
          ? 'Onboarding is disabled; deploy idemo_creator_get_partner_onboarding_status_secure to inspect protected template/credential metadata.'
          : 'Status metadata requires the Creator-exclusive read RPC (idemo_creator_get_partner_onboarding_status_secure).';
    }

    return {
      countryCode: cc,
      countryName: dbEntry?.name_en || scopeEntry?.nameEn || cc,
      publicLaunchStatus: dbEntry?.public_launch_status || scopeEntry?.publicLaunchStatus || 'STUDIO_DRAFT',
      onboardingCode: tplEntry?.public_code || expectedCode,
      onboardingEnabled,
      templateStatus,
      credentialStatus,
      publicAvailabilityChecked: Boolean(probe?.ok),
      publicAvailable: probe?.ok ? probe.available : null,
      statusNote,
    };
  });

  const anyUnknownOnboarding = rows.some((r) => r.onboardingEnabled === null);
  return {
    authorized: true,
    rows,
    rpcSourceUsed: false,
    readNotice:
      statusRpcMissing || anyUnknownOnboarding || !directTemplateReadAvailable
        ? 'Direct reads on public.countries / public.partners remain protected by RLS. Apply migration 20261230150000_creator_onboarding_status_read_rpc.sql (idemo_creator_get_partner_onboarding_status_secure) to display live Enabled/Disabled, Active/Suspended/Missing, and Configured/Not configured status for every country.'
        : undefined,
  };
}

function getRpcClient(
  countryScope: StudioCountryScopeResult | null | undefined,
  adapter?: CreatorOnboardingClientAdapter
): { ok: true; supabase: any } | { ok: false; error: string; message: string } {
  if (!isVerifiedGlobalCreatorScope(countryScope)) {
    return {
      ok: false,
      error: 'FORBIDDEN_CREATOR_ONLY',
      message: 'Only the verified active Global Creator may manage partner onboarding controls.',
    };
  }
  const supabase =
    adapter?.supabaseClient !== undefined
      ? adapter.supabaseClient
      : isSupabaseConfigured()
        ? getSupabaseClient()
        : null;
  if (!supabase || typeof supabase.rpc !== 'function') {
    return {
      ok: false,
      error: 'SUPABASE_UNAVAILABLE',
      message: 'Active Supabase connection is required.',
    };
  }
  return { ok: true, supabase };
}

/**
 * 1. Provision or reactivate a country's IDEMO-<ISO2> onboarding template with an activation PIN.
 *    Calls `public.idemo_creator_provision_onboarding_template_secure`.
 *    Never echoes or persists the plaintext PIN.
 */
export async function creatorProvisionOnboardingTemplate(params: {
  countryScope: StudioCountryScopeResult | null | undefined;
  countryCode: string;
  initialPin: string;
  reason?: string;
  adapter?: CreatorOnboardingClientAdapter;
}): Promise<CreatorOnboardingRpcResult> {
  const gate = getRpcClient(params.countryScope, params.adapter);
  if (!gate.ok) {
    return { success: false, error: gate.error, message: gate.message };
  }

  const expectedCode = expectedCountryOnboardingCode(params.countryCode);
  if (!expectedCode) {
    return {
      success: false,
      error: 'INVALID_COUNTRY_CODE',
      message: 'Valid non-test ISO-2 country code is required.',
    };
  }

  const pinCheck = validateOnboardingTemplatePin(params.initialPin);
  if (!pinCheck.valid) {
    return {
      success: false,
      error: 'INVALID_TEMPLATE_PIN',
      message: pinCheck.error || 'Invalid 4-digit activation PIN.',
    };
  }

  const cc = String(params.countryCode).trim().toUpperCase();
  const { data, error } = await gate.supabase.rpc('idemo_creator_provision_onboarding_template_secure', {
    p_country_code: cc,
    p_public_code: expectedCode,
    p_initial_pin: params.initialPin.trim(),
    p_reason: params.reason?.trim() || 'Provisioned via IDEMO Studio Creator onboarding controls',
  });

  if (error) {
    return {
      success: false,
      error: 'RPC_ERROR',
      message: error.message || 'Could not provision onboarding template.',
    };
  }
  if (!data || data.success !== true) {
    return {
      success: false,
      error: String(data?.error || 'PROVISION_FAILED'),
      message: String(data?.message || data?.error || 'Server rejected onboarding template provisioning.'),
    };
  }

  return {
    success: true,
    countryCode: String(data.country_code || cc),
    publicCode: String(data.public_code || expectedCode),
    partnerOnboardingEnabled: Boolean(data.partner_onboarding_enabled),
    templateStatus: 'active',
    credentialStatus: 'configured',
    message: `Onboarding template ${expectedCode} is active with a new activation PIN configured. The PIN is not stored in the browser.`,
  };
}

/**
 * 2. Enable (activate) or disable (pause) partner onboarding for a country.
 *    Calls `public.idemo_creator_set_country_partner_onboarding_secure`.
 */
export async function creatorSetCountryPartnerOnboarding(params: {
  countryScope: StudioCountryScopeResult | null | undefined;
  countryCode: string;
  enabled: boolean;
  reason?: string;
  adapter?: CreatorOnboardingClientAdapter;
}): Promise<CreatorOnboardingRpcResult> {
  const gate = getRpcClient(params.countryScope, params.adapter);
  if (!gate.ok) {
    return { success: false, error: gate.error, message: gate.message };
  }

  const expectedCode = expectedCountryOnboardingCode(params.countryCode);
  if (!expectedCode) {
    return {
      success: false,
      error: 'INVALID_COUNTRY_CODE',
      message: 'Valid non-test ISO-2 country code is required.',
    };
  }

  const cc = String(params.countryCode).trim().toUpperCase();
  const { data, error } = await gate.supabase.rpc('idemo_creator_set_country_partner_onboarding_secure', {
    p_country_code: cc,
    p_enabled: Boolean(params.enabled),
    p_reason:
      params.reason?.trim() ||
      (params.enabled
        ? 'Activated via IDEMO Studio Creator onboarding controls'
        : 'Paused via IDEMO Studio Creator onboarding controls'),
  });

  if (error) {
    return {
      success: false,
      error: 'RPC_ERROR',
      message: error.message || 'Could not update country onboarding state.',
    };
  }
  if (!data || data.success !== true) {
    return {
      success: false,
      error: String(data?.error || 'TOGGLE_FAILED'),
      message: String(data?.message || data?.error || 'Server rejected onboarding state update.'),
    };
  }

  const isEnabled = Boolean(data.partner_onboarding_enabled);
  return {
    success: true,
    countryCode: String(data.country_code || cc),
    publicCode: expectedCode,
    partnerOnboardingEnabled: isEnabled,
    templateStatus: isEnabled ? 'active' : undefined,
    credentialStatus: isEnabled ? 'configured' : undefined,
    message: isEnabled
      ? `Partner onboarding is now ACTIVE for ${cc} (${expectedCode}).`
      : `Partner onboarding has been PAUSED for ${cc}.`,
  };
}

/**
 * 3. Rotate the activation PIN on an active country onboarding template.
 *    Calls `public.idemo_creator_rotate_onboarding_template_pin_secure`.
 *    Never echoes or persists the plaintext PIN.
 */
export async function creatorRotateOnboardingTemplatePin(params: {
  countryScope: StudioCountryScopeResult | null | undefined;
  countryCode: string;
  newPin: string;
  reason?: string;
  adapter?: CreatorOnboardingClientAdapter;
}): Promise<CreatorOnboardingRpcResult> {
  const gate = getRpcClient(params.countryScope, params.adapter);
  if (!gate.ok) {
    return { success: false, error: gate.error, message: gate.message };
  }

  const expectedCode = expectedCountryOnboardingCode(params.countryCode);
  if (!expectedCode) {
    return {
      success: false,
      error: 'INVALID_COUNTRY_CODE',
      message: 'Valid non-test ISO-2 country code is required.',
    };
  }

  const pinCheck = validateOnboardingTemplatePin(params.newPin);
  if (!pinCheck.valid) {
    return {
      success: false,
      error: 'INVALID_TEMPLATE_PIN',
      message: pinCheck.error || 'Invalid 4-digit activation PIN.',
    };
  }

  const cc = String(params.countryCode).trim().toUpperCase();
  const { data, error } = await gate.supabase.rpc('idemo_creator_rotate_onboarding_template_pin_secure', {
    p_country_code: cc,
    p_new_pin: params.newPin.trim(),
    p_reason: params.reason?.trim() || 'PIN rotated via IDEMO Studio Creator onboarding controls',
  });

  if (error) {
    return {
      success: false,
      error: 'RPC_ERROR',
      message: error.message || 'Could not rotate activation PIN.',
    };
  }
  if (!data || data.success !== true) {
    return {
      success: false,
      error: String(data?.error || 'ROTATE_FAILED'),
      message: String(data?.message || data?.error || 'Server rejected PIN rotation.'),
    };
  }

  return {
    success: true,
    countryCode: String(data.country_code || cc),
    publicCode: expectedCode,
    templateStatus: 'active',
    credentialStatus: 'configured',
    revokedSessionsCount: Number(data.revoked_sessions_count || 0),
    message: `Activation PIN rotated for ${expectedCode}. Active template sessions were revoked and the PIN is not displayed or stored.`,
  };
}

/**
 * 4. Revoke onboarding access for a country (disables onboarding, suspends IDEMO-<ISO2>,
 *    clears PIN hash, revokes active template sessions; existing individual partners untouched).
 *    Calls `public.idemo_creator_revoke_onboarding_template_secure`.
 */
export async function creatorRevokeOnboardingTemplate(params: {
  countryScope: StudioCountryScopeResult | null | undefined;
  countryCode: string;
  reason?: string;
  adapter?: CreatorOnboardingClientAdapter;
}): Promise<CreatorOnboardingRpcResult> {
  const gate = getRpcClient(params.countryScope, params.adapter);
  if (!gate.ok) {
    return { success: false, error: gate.error, message: gate.message };
  }

  const expectedCode = expectedCountryOnboardingCode(params.countryCode);
  if (!expectedCode) {
    return {
      success: false,
      error: 'INVALID_COUNTRY_CODE',
      message: 'Valid non-test ISO-2 country code is required.',
    };
  }

  const cc = String(params.countryCode).trim().toUpperCase();
  const { data, error } = await gate.supabase.rpc('idemo_creator_revoke_onboarding_template_secure', {
    p_country_code: cc,
    p_reason: params.reason?.trim() || 'Revoked via IDEMO Studio Creator onboarding controls',
  });

  if (error) {
    return {
      success: false,
      error: 'RPC_ERROR',
      message: error.message || 'Could not revoke onboarding template.',
    };
  }
  if (!data || data.success !== true) {
    return {
      success: false,
      error: String(data?.error || 'REVOKE_FAILED'),
      message: String(data?.message || data?.error || 'Server rejected template revocation.'),
    };
  }

  return {
    success: true,
    countryCode: String(data.country_code || cc),
    publicCode: expectedCode,
    partnerOnboardingEnabled: false,
    templateStatus: 'suspended',
    credentialStatus: 'not_configured',
    revokedSessionsCount: Number(data.revoked_sessions_count || 0),
    message: `Onboarding access revoked for ${cc} (${expectedCode}). Template suspended, PIN cleared, and template sessions revoked. Existing individual partner accounts are unaffected.`,
  };
}
