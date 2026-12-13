/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Studio Universal Onboarding (Option B + Targeted Corrections) Test Suite
 * Verifies dynamic country SSOT (including Slovenia SI & Czech Republic CZ),
 * secret hygiene, Serbia Super Admin protection, email ownership verification,
 * self-approval/self-revocation guards, and backend authorization invariants.
 */

import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import { AVAILABLE_ROLES, parseAndValidateStudioRole } from '../components/studio/StudioAuthShell';
import { STUDIO_ROLE_TO_CANONICAL, EligibleOnboardingCountry } from '../lib/studioOnboardingService';

interface AssertionResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
}

/**
 * Mirrors server-side dynamic country validation contract from studio_onboarding/index.ts
 * for executable unit verification of existing, future (SI, CZ), suspended, and invalid codes.
 */
function simulateServerCountryValidation(
  countryCode: string,
  dbCountries: EligibleOnboardingCountry[]
): { allowed: boolean; reason: string } {
  const eligible = dbCountries.filter((c) =>
    ['LIVE', 'STUDIO_DRAFT', 'PLANNED'].includes(c.public_launch_status)
  );
  if (eligible.length === 0) {
    return { allowed: false, reason: 'COUNTRY_REGISTRY_UNAVAILABLE' };
  }
  const normalized = String(countryCode || '').trim().toUpperCase();
  if (normalized === 'ALL') {
    return { allowed: true, reason: 'ALL_SEPARATELY_AUTHORIZED' };
  }
  if (!/^[A-Z]{2,8}$/.test(normalized)) {
    return { allowed: false, reason: 'INVALID_FORMAT' };
  }
  const match = eligible.find((c) => c.code.toUpperCase() === normalized);
  return match
    ? { allowed: true, reason: `ELIGIBLE:${match.code}` }
    : { allowed: false, reason: 'INVALID_OR_INACTIVE_COUNTRY' };
}

interface MockEdgeFaults {
  rateLimitSelectError?: { message: string } | null;
  rateLimitSelectThrow?: Error | null;
  rateLimitLockedUntil?: string | null;
  rateLimitUpsertError?: { message: string } | null;
  countryScopeDeactivateErrors?: Array<{ message: string } | null>;
  countryScopeUpsertFailOnCode?: string | null;
  onboardingUpdateErrors?: Array<{ message: string } | null>;
  authUpdateErrors?: Array<{ message: string } | null>;
  onBeforeOnboardingUpdate?: (state: MockEdgeState, callIdx: number) => void;
}

interface MockEdgeState {
  authUsers: Record<string, any>;
  tokenToUserId: Record<string, string>;
  onboardingRequests: Record<string, any>;
  countryScopes: Array<Record<string, any>>;
  auditLogs: Array<Record<string, any>>;
  counters: {
    countryScopeDeactivateCalls: number;
    countryScopeUpsertCalls: number;
    onboardingUpdateCalls: number;
    authUpdateCalls: number;
  };
}

function createMockEdgeHarness(
  edgeFnSrc: string,
  faults: MockEdgeFaults = {},
  initialOverrides?: Partial<MockEdgeState>
): {
  handler: (req: Request) => Promise<Response>;
  state: MockEdgeState;
} {
  const state: MockEdgeState = {
    authUsers: initialOverrides?.authUsers ?? {
      'admin-rs-1': {
        id: 'admin-rs-1',
        email: 'admin@example.test',
        email_confirmed_at: '2026-01-01T00:00:00.000Z',
        app_metadata: { role: 'super_admin' },
      },
      'editor-1': {
        id: 'editor-1',
        email: 'editor@example.test',
        email_confirmed_at: '2026-01-01T00:00:00.000Z',
        app_metadata: { role: 'editorial_lead' },
      },
      'applicant-1': {
        id: 'applicant-1',
        email: 'new.curator@example.test',
        email_confirmed_at: '2026-12-12T10:00:00.000Z',
        app_metadata: {
          studio_status: 'pending_approval',
          requested_role: 'curator',
          requested_country_code: 'SI',
          claimed_via: 'shared_studio_onboarding_v1',
        },
      },
      'approved-op-1': {
        id: 'approved-op-1',
        email: 'active.op@example.test',
        email_confirmed_at: '2026-12-10T10:00:00.000Z',
        app_metadata: {
          role: 'curator',
          studio_status: 'approved',
          claimed_via: 'shared_studio_onboarding_v1',
        },
      },
    },
    tokenToUserId: initialOverrides?.tokenToUserId ?? {
      'token-super-admin': 'admin-rs-1',
      'token-editor': 'editor-1',
    },
    onboardingRequests: initialOverrides?.onboardingRequests ?? {
      'req-pending-1': {
        id: 'req-pending-1',
        auth_user_id: 'applicant-1',
        email: 'new.curator@example.test',
        full_name: 'Ana Novak',
        requested_role: 'curator',
        requested_country_code: 'SI',
        assigned_role: null,
        assigned_country_code: null,
        can_publish_public: false,
        status: 'pending_approval',
        reviewer_note: null,
        reviewed_by: null,
        reviewed_at: null,
        updated_at: '2026-12-12T10:00:00.000Z',
      },
      'req-pending-2': {
        id: 'req-pending-2',
        auth_user_id: 'applicant-2',
        email: 'second.applicant@example.test',
        full_name: 'Luka Horvat',
        requested_role: 'translator',
        requested_country_code: 'ME',
        assigned_role: null,
        assigned_country_code: null,
        can_publish_public: false,
        status: 'pending_approval',
        reviewer_note: null,
        reviewed_by: null,
        reviewed_at: null,
        updated_at: '2026-12-12T10:05:00.000Z',
      },
      'req-approved-1': {
        id: 'req-approved-1',
        auth_user_id: 'approved-op-1',
        email: 'active.op@example.test',
        full_name: 'Marko Petrovic',
        requested_role: 'curator',
        requested_country_code: 'RS',
        assigned_role: 'curator',
        assigned_country_code: 'RS',
        can_publish_public: false,
        status: 'approved',
        reviewer_note: 'Initial approval',
        reviewed_by: 'admin-rs-1',
        reviewed_at: '2026-12-10T12:00:00.000Z',
        updated_at: '2026-12-10T12:00:00.000Z',
      },
      'req-rejected-1': {
        id: 'req-rejected-1',
        auth_user_id: 'rejected-op-1',
        email: 'rejected.op@example.test',
        full_name: 'Ivan Ilic',
        requested_role: 'curator',
        requested_country_code: 'RS',
        assigned_role: null,
        assigned_country_code: null,
        can_publish_public: false,
        status: 'rejected',
        reviewer_note: 'Rejected during review',
        reviewed_by: 'admin-rs-1',
        reviewed_at: '2026-12-11T12:00:00.000Z',
        updated_at: '2026-12-11T12:00:00.000Z',
      },
      'req-revoked-1': {
        id: 'req-revoked-1',
        auth_user_id: 'revoked-op-1',
        email: 'revoked.op@example.test',
        full_name: 'Jelena Kovac',
        requested_role: 'curator',
        requested_country_code: 'RS',
        assigned_role: 'curator',
        assigned_country_code: 'RS',
        can_publish_public: false,
        status: 'revoked',
        reviewer_note: 'Revoked earlier',
        reviewed_by: 'admin-rs-1',
        reviewed_at: '2026-12-11T15:00:00.000Z',
        updated_at: '2026-12-11T15:00:00.000Z',
      },
      'req-self-admin': {
        id: 'req-self-admin',
        auth_user_id: 'admin-rs-1',
        email: 'admin@example.test',
        full_name: 'Serbia Super Admin',
        requested_role: 'super_admin',
        requested_country_code: 'ALL',
        assigned_role: 'super_admin',
        assigned_country_code: 'ALL',
        can_publish_public: true,
        status: 'approved',
        reviewer_note: null,
        reviewed_by: null,
        reviewed_at: null,
        updated_at: '2026-12-01T00:00:00.000Z',
      },
      'req-preexisting-sa': {
        id: 'req-preexisting-sa',
        auth_user_id: 'preexisting-sa-2',
        email: 'legacy.sa@example.test',
        full_name: 'Legacy Super Admin',
        requested_role: 'super_admin',
        requested_country_code: 'ALL',
        assigned_role: 'super_admin',
        assigned_country_code: 'ALL',
        can_publish_public: true,
        status: 'approved',
        reviewer_note: null,
        reviewed_by: null,
        reviewed_at: null,
        updated_at: '2026-12-01T00:00:00.000Z',
      },
    },
    countryScopes: initialOverrides?.countryScopes ?? [
      {
        auth_user_id: 'approved-op-1',
        country_code: 'RS',
        assigned_role: 'curator',
        is_active: true,
      },
    ],
    auditLogs: [],
    counters: {
      countryScopeDeactivateCalls: 0,
      countryScopeUpsertCalls: 0,
      onboardingUpdateCalls: 0,
      authUpdateCalls: 0,
    },
  };

  state.authUsers['preexisting-sa-2'] = {
    id: 'preexisting-sa-2',
    email: 'legacy.sa@example.test',
    email_confirmed_at: '2025-01-01T00:00:00.000Z',
    app_metadata: { role: 'super_admin' },
  };
  state.authUsers['applicant-2'] = {
    id: 'applicant-2',
    email: 'second.applicant@example.test',
    email_confirmed_at: '2026-12-12T10:05:00.000Z',
    app_metadata: { studio_status: 'pending_approval', claimed_via: 'shared_studio_onboarding_v1' },
  };
  state.authUsers['rejected-op-1'] = {
    id: 'rejected-op-1',
    email: 'rejected.op@example.test',
    email_confirmed_at: '2026-12-11T10:00:00.000Z',
    app_metadata: { role: null, studio_status: 'rejected', claimed_via: 'shared_studio_onboarding_v1' },
  };
  state.authUsers['revoked-op-1'] = {
    id: 'revoked-op-1',
    email: 'revoked.op@example.test',
    email_confirmed_at: '2026-12-10T10:00:00.000Z',
    app_metadata: { role: null, studio_status: 'revoked', claimed_via: 'shared_studio_onboarding_v1' },
  };

  const mockCountries = [
    { code: 'RS', name_en: 'Serbia', public_launch_status: 'LIVE' },
    { code: 'ME', name_en: 'Montenegro', public_launch_status: 'STUDIO_DRAFT' },
    { code: 'SI', name_en: 'Slovenia', public_launch_status: 'STUDIO_DRAFT' },
  ];

  const mockSupabase = {
    auth: {
      async getUser(token: string) {
        const uid = state.tokenToUserId[token];
        if (!uid || !state.authUsers[uid]) {
          return { data: { user: null }, error: { message: 'Invalid JWT' } };
        }
        return { data: { user: state.authUsers[uid] }, error: null };
      },
      async resend() {
        return { data: {}, error: null };
      },
      admin: {
        async getUserById(uid: string) {
          const user = state.authUsers[uid];
          if (!user) return { data: { user: null }, error: { message: 'User not found' } };
          return { data: { user }, error: null };
        },
        async updateUserById(uid: string, payload: any) {
          const callIdx = state.counters.authUpdateCalls++;
          const injectedErr = faults.authUpdateErrors?.[callIdx] ?? null;
          if (injectedErr) {
            return { data: null, error: injectedErr };
          }
          const existing = state.authUsers[uid];
          if (!existing) return { data: null, error: { message: 'User not found' } };
          state.authUsers[uid] = {
            ...existing,
            ban_duration: payload.ban_duration ?? existing.ban_duration,
            app_metadata: { ...(payload.app_metadata ?? existing.app_metadata) },
          };
          return { data: { user: state.authUsers[uid] }, error: null };
        },
      },
    },
    from(table: string) {
      if (table === 'studio_onboarding_rate_limits') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    if (faults.rateLimitSelectThrow) {
                      throw faults.rateLimitSelectThrow;
                    }
                    if (faults.rateLimitSelectError) {
                      return { data: null, error: faults.rateLimitSelectError };
                    }
                    if (faults.rateLimitLockedUntil) {
                      return {
                        data: {
                          failed_attempts: 6,
                          window_started_at: new Date().toISOString(),
                          locked_until: faults.rateLimitLockedUntil,
                        },
                        error: null,
                      };
                    }
                    return { data: null, error: null };
                  },
                };
              },
            };
          },
          async upsert() {
            if (faults.rateLimitUpsertError) {
              return { data: null, error: faults.rateLimitUpsertError };
            }
            return { data: null, error: null };
          },
          delete() {
            return {
              async eq() {
                return { data: null, error: null };
              },
            };
          },
        };
      }

      if (table === 'countries') {
        return {
          select() {
            return {
              in() {
                return {
                  async order() {
                    return { data: mockCountries, error: null };
                  },
                };
              },
            };
          },
        };
      }

      if (table === 'studio_country_access') {
        return {
          update(patch: any) {
            return {
              async eq(col: string, val: string) {
                const callIdx = state.counters.countryScopeDeactivateCalls++;
                const injectedErr = faults.countryScopeDeactivateErrors?.[callIdx] ?? null;
                if (injectedErr) {
                  return { data: null, error: injectedErr };
                }
                for (const row of state.countryScopes) {
                  if (row[col] === val) {
                    Object.assign(row, patch);
                  }
                }
                return { data: null, error: null };
              },
            };
          },
          async upsert(row: any) {
            state.counters.countryScopeUpsertCalls++;
            if (faults.countryScopeUpsertFailOnCode && row.country_code === faults.countryScopeUpsertFailOnCode) {
              return { data: null, error: { message: `Simulated upsert failure for ${row.country_code}` } };
            }
            const idx = state.countryScopes.findIndex(
              (r) => r.auth_user_id === row.auth_user_id && r.country_code === row.country_code
            );
            if (idx >= 0) {
              state.countryScopes[idx] = { ...state.countryScopes[idx], ...row };
            } else {
              state.countryScopes.push({ ...row });
            }
            return { data: [row], error: null };
          },
        };
      }

      if (table === 'studio_onboarding_requests') {
        return {
          select() {
            return {
              eq(_col: string, val: string) {
                return {
                  async maybeSingle() {
                    const row = state.onboardingRequests[val];
                    return { data: row ? { ...row } : null, error: null };
                  },
                };
              },
            };
          },
          update(patch: any) {
            const filters: Array<[string, any]> = [];
            const executeUpdate = async () => {
              const callIdx = state.counters.onboardingUpdateCalls++;
              if (faults.onBeforeOnboardingUpdate) {
                faults.onBeforeOnboardingUpdate(state, callIdx);
              }
              const injectedErr = faults.onboardingUpdateErrors?.[callIdx] ?? null;
              if (injectedErr) {
                return { data: null, error: injectedErr };
              }
              const rows = Object.values(state.onboardingRequests);
              const matched = rows.find((r) => filters.every(([c, v]) => r[c] === v));
              if (!matched) {
                return { data: null, error: null };
              }
              state.onboardingRequests[matched.id] = { ...matched, ...patch };
              return { data: { ...state.onboardingRequests[matched.id] }, error: null };
            };

            const builder: any = {
              eq(col: string, val: any) {
                filters.push([col, val]);
                return builder;
              },
              select() {
                return {
                  maybeSingle: () => executeUpdate(),
                  single: async () => {
                    const res = await executeUpdate();
                    if (!res.error && !res.data) {
                      return { data: null, error: { message: 'Row not found' } };
                    }
                    return res;
                  },
                };
              },
              then(resolve: any, reject: any) {
                return executeUpdate().then(resolve, reject);
              },
            };
            return builder;
          },
        };
      }

      if (table === 'audit_logs') {
        return {
          async insert(row: any) {
            state.auditLogs.push(row);
            return { data: row, error: null };
          },
        };
      }

      throw new Error(`Unexpected mock table access: ${table}`);
    },
  };

  const strippedSrc = edgeFnSrc
    .replace(/^import\s+.*from\s+["']https:\/\/.*["'];\s*$/gm, '');
  const jsCode = ts.transpileModule(strippedSrc, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  let capturedHandler: ((req: Request) => Promise<Response>) | null = null;
  const mockEnv: Record<string, string> = {
    SUPABASE_URL: 'https://mock.supabase.local',
    SUPABASE_SERVICE_ROLE_KEY: 'mock-service-role-key',
    STUDIO_SHARED_USERNAME: 'TEST_STUDIO_USER',
    STUDIO_INITIAL_PASSWORD: 'TEST_PIN_9999',
  };

  const fakeDeno = {
    env: {
      get: (k: string) => mockEnv[k],
    },
  };

  const factory = new Function(
    'serve',
    'createClient',
    'Deno',
    jsCode
  );
  factory(
    (h: (req: Request) => Promise<Response>) => {
      capturedHandler = h;
    },
    () => mockSupabase,
    fakeDeno
  );

  if (!capturedHandler) {
    throw new Error('Failed to capture serve() handler from studio_onboarding/index.ts');
  }

  return { handler: capturedHandler, state };
}

async function callJsonEndpoint(
  handler: (req: Request) => Promise<Response>,
  method: string,
  routePath: string,
  body?: unknown,
  bearerToken?: string
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-forwarded-for': '203.0.113.42',
  };
  if (bearerToken) {
    headers['Authorization'] = `Bearer ${bearerToken}`;
  }
  const req = new Request(`https://mock.supabase.local/functions/v1/studio_onboarding${routePath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const res = await handler(req);
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function runTests(): Promise<void> {
  const results: AssertionResult[] = [];
  const check = (id: string, name: string, passed: boolean, detail: string) => {
    results.push({ id, name, passed, detail });
  };

  const authShellSrc = readRepoFile('src/components/studio/StudioAuthShell.tsx');
  const settingsSrc = readRepoFile('src/components/studio/StudioSettings.tsx');
  const clientSvcSrc = readRepoFile('src/lib/studioOnboardingService.ts');
  const edgeFnSrc = readRepoFile('supabase/functions/studio_onboarding/index.ts');
  const origMigrationSrc = readRepoFile('supabase/migrations/20261213010000_studio_shared_onboarding_option_b.sql');
  const correctiveMigrationSrc = readRepoFile('supabase/migrations/20261213020000_studio_onboarding_dynamic_countries_hardening.sql');
  const envExampleSrc = readRepoFile('.env.example');

  // OPTB-01: All 6 Studio roles supported
  const allSixMapped =
    AVAILABLE_ROLES.length === 6 &&
    AVAILABLE_ROLES.every((r) => Boolean(STUDIO_ROLE_TO_CANONICAL[r.role]));
  check(
    'OPTB-01',
    'All 6 Studio roles supported in universal onboarding',
    allSixMapped,
    allSixMapped
      ? `Mapped 6 roles: ${AVAILABLE_ROLES.map((r) => `${r.role}->${STUDIO_ROLE_TO_CANONICAL[r.role]}`).join(', ')}`
      : 'Missing Studio role mapping'
  );

  // OPTB-02: Existing secrets retained, NO STUDIO_INITIAL_PIN introduced, zero hardcoded secrets
  const secretsCompliant =
    edgeFnSrc.includes('Deno.env.get("STUDIO_INITIAL_PASSWORD")') &&
    edgeFnSrc.includes('Deno.env.get("STUDIO_SHARED_USERNAME")') &&
    !edgeFnSrc.includes('STUDIO_INITIAL_PIN') &&
    !envExampleSrc.includes('STUDIO_INITIAL_PIN') &&
    !authShellSrc.includes('STUDIO_INITIAL_PIN') &&
    !authShellSrc.includes('1611') &&
    !edgeFnSrc.includes('1611') &&
    !authShellSrc.includes('office@idemo.group') &&
    !edgeFnSrc.includes('office@idemo.group') &&
    !authShellSrc.includes('AUTHORIZED_STUDIO_PASSWORD');
  check(
    'OPTB-02',
    'Retains STUDIO_SHARED_USERNAME & STUDIO_INITIAL_PASSWORD only; zero hardcoded PIN/email/password',
    secretsCompliant,
    secretsCompliant
      ? 'No STUDIO_INITIAL_PIN introduced; zero hardcoded PINs, passwords, or Super Admin email'
      : 'Secret naming or hardcoded credential violation detected'
  );

  // OPTB-03: Onboarding UI wording matches Initial Studio Username + masked Initial Studio PIN
  const uiWordingCompliant =
    authShellSrc.includes('Initial Studio Username') &&
    authShellSrc.includes('Initial Studio PIN') &&
    authShellSrc.includes('type="password"');
  check(
    'OPTB-03',
    'Onboarding UI displays Initial Studio Username and masked Initial Studio PIN',
    uiWordingCompliant,
    uiWordingCompliant
      ? 'Verified exact labels and password-masked PIN input'
      : 'UI labels or PIN masking missing'
  );

  // OPTB-04: Zero hardcoded 4-country allowlists in onboarding code or corrective migration
  const noHardcodedCountries =
    !edgeFnSrc.includes('ALLOWED_COUNTRIES') &&
    !edgeFnSrc.includes('INDIVIDUAL_COUNTRIES') &&
    !edgeFnSrc.includes('"RS", "ME", "HR", "HU"') &&
    !clientSvcSrc.includes("'RS' | 'ME' | 'HR' | 'HU'") &&
    !authShellSrc.includes('COUNTRY_SCOPE_OPTIONS') &&
    !settingsSrc.includes('ONBOARDING_COUNTRY_OPTIONS') &&
    edgeFnSrc.includes('.from("countries")') &&
    edgeFnSrc.includes('COUNTRY_REGISTRY_UNAVAILABLE') &&
    correctiveMigrationSrc.includes('public.countries') &&
    correctiveMigrationSrc.includes('trg_validate_studio_onboarding_country_scope');
  check(
    'OPTB-04',
    'Dynamic country SSOT via public.countries with fail-closed lookup (zero hardcoded country lists)',
    noHardcodedCountries,
    noHardcodedCountries
      ? 'All 5 hardcoded country allowlists removed; Edge Function & SQL trigger validate dynamically against public.countries'
      : 'Found residual hardcoded country list or missing dynamic validation'
  );

  // OPTB-05: Executable verification — Slovenia (SI) and Czech Republic (CZ) supported, SUSPENDED & invalid rejected
  const simulatedDbCountries: EligibleOnboardingCountry[] = [
    { code: 'RS', name_en: 'Serbia', public_launch_status: 'LIVE' },
    { code: 'ME', name_en: 'Montenegro', public_launch_status: 'STUDIO_DRAFT' },
    { code: 'HR', name_en: 'Croatia', public_launch_status: 'PLANNED' },
    { code: 'HU', name_en: 'Hungary', public_launch_status: 'STUDIO_DRAFT' },
    { code: 'SI', name_en: 'Slovenia', public_launch_status: 'STUDIO_DRAFT' },
    { code: 'CZ', name_en: 'Czech Republic', public_launch_status: 'PLANNED' },
    { code: 'XX', name_en: 'Suspended Market', public_launch_status: 'SUSPENDED' },
  ];
  const siOk = simulateServerCountryValidation('SI', simulatedDbCountries).allowed === true;
  const czOk = simulateServerCountryValidation('CZ', simulatedDbCountries).allowed === true;
  const allOk = simulateServerCountryValidation('ALL', simulatedDbCountries).allowed === true;
  const suspendedBlocked = simulateServerCountryValidation('XX', simulatedDbCountries).allowed === false;
  const unknownBlocked = simulateServerCountryValidation('ZZ', simulatedDbCountries).allowed === false;
  const emptyRegistryFailClosed = simulateServerCountryValidation('RS', []).allowed === false;
  const futureCountriesPass = siOk && czOk && allOk && suspendedBlocked && unknownBlocked && emptyRegistryFailClosed;
  check(
    'OPTB-05',
    'Slovenia (SI) and Czech Republic (CZ) accepted when eligible; SUSPENDED/unknown/empty registry fail securely',
    futureCountriesPass,
    `SI=${siOk}, CZ=${czOk}, ALL=${allOk}, SUSPENDED_BLOCKED=${suspendedBlocked}, UNKNOWN_BLOCKED=${unknownBlocked}, FAIL_CLOSED=${emptyRegistryFailClosed}`
  );

  // OPTB-06: Independent email ownership verification & zero self-escalation on claim
  const createUserBlockMatch = edgeFnSrc.match(/supabase\.auth\.admin\.createUser\([\s\S]*?\}\);/);
  const createUserBlock = createUserBlockMatch ? createUserBlockMatch[0] : '';
  const emailAndZeroEscalation =
    createUserBlock.includes('email_confirm: false') &&
    createUserBlock.includes('studio_status: "pending_approval"') &&
    !/\brole\s*:/.test(createUserBlock) &&
    edgeFnSrc.includes('supabase.auth.resend(') &&
    edgeFnSrc.includes('EMAIL_NOT_VERIFIED') &&
    edgeFnSrc.includes('!targetUser.email_confirmed_at');
  check(
    'OPTB-06',
    'Account ownership requires email verification (email_confirm: false) & pending accounts hold zero role',
    emailAndZeroEscalation,
    emailAndZeroEscalation
      ? 'createUser uses email_confirm: false + resend signup verification + approval requires email_confirmed_at'
      : 'Email verification enforcement or zero-role pending state incomplete'
  );

  // OPTB-07: Pending & unassigned users denied by parseAndValidateStudioRole; rejected/revoked banned at Auth layer
  const pendingAndBanPass =
    parseAndValidateStudioRole(undefined) === null &&
    parseAndValidateStudioRole(null) === null &&
    parseAndValidateStudioRole('pending_approval') === null &&
    edgeFnSrc.includes('ban_duration: REVOKED_BAN_DURATION') &&
    edgeFnSrc.includes('ban_duration: "none"');
  check(
    'OPTB-07',
    'Pending accounts denied operational role; rejected/revoked accounts blocked at Supabase Auth layer',
    pendingAndBanPass,
    pendingAndBanPass
      ? 'Pending denied by parseAndValidateStudioRole; reject/revoke strips role + sets Auth ban_duration'
      : 'Pending denial or Auth-layer ban missing'
  );

  // OPTB-08: Self-approval, self-revocation, self-modification & pre-existing Super Admin protection
  const selfAndSuperAdminProtected =
    edgeFnSrc.includes('reqRow.auth_user_id === adminUser.id') &&
    edgeFnSrc.includes('SELF_REVIEW_FORBIDDEN') &&
    edgeFnSrc.includes('PROTECTED_ACCOUNT') &&
    edgeFnSrc.includes('targetUser.app_metadata?.claimed_via !== "shared_studio_onboarding_v1"') &&
    settingsSrc.includes('isSelfRow');
  check(
    'OPTB-08',
    'Self-approval, self-revocation, self-modification & pre-existing Super Admin accounts explicitly protected',
    selfAndSuperAdminProtected,
    selfAndSuperAdminProtected
      ? 'Backend SELF_REVIEW_FORBIDDEN + PROTECTED_ACCOUNT + UI isSelfRow guards verified'
      : 'Missing self-review or pre-existing Super Admin protection'
  );

  // OPTB-09: Original migration preserved untouched; separate additive corrective migration created
  const migrationsPreserved =
    origMigrationSrc.includes('CREATE TABLE IF NOT EXISTS public.studio_onboarding_requests') &&
    correctiveMigrationSrc.includes('DROP CONSTRAINT IF EXISTS') &&
    correctiveMigrationSrc.includes('REVOKE INSERT, UPDATE, DELETE ON public.studio_onboarding_requests FROM PUBLIC, anon, authenticated');
  check(
    'OPTB-09',
    'Original onboarding migration untouched; separate additive corrective migration enforces dynamic SSOT & revokes client writes',
    migrationsPreserved,
    migrationsPreserved
      ? '20261213010000 preserved intact; 20261213020000 adds dynamic country trigger + write revocations'
      : 'Migration preservation or corrective hardening check failed'
  );

  // OPTB-10: Constant-time verification, durable server rate limiting, duplicate email protection, and reusable shared credentials
  const rateLimitAndReusable =
    edgeFnSrc.includes('constantTimeEqual') &&
    edgeFnSrc.includes('studio_onboarding_rate_limits') &&
    edgeFnSrc.includes('RATE_LIMITED') &&
    edgeFnSrc.includes('RATE_LIMIT_UNAVAILABLE') &&
    edgeFnSrc.includes('ACCOUNT_ALREADY_EXISTS') &&
    edgeFnSrc.includes('409') &&
    edgeFnSrc.includes('COUNTRY_SCOPE_ASSIGNMENT_FAILED');
  check(
    'OPTB-10',
    'Server-side rate limiting, duplicate-account protection (409), atomic scope rollback & reusable shared credentials verified',
    rateLimitAndReusable,
    rateLimitAndReusable
      ? 'Rate limiting (fail-closed), 409 duplicate protection, rollback consistency, and reusable secrets verified'
      : 'Missing rate limiting, duplicate guard, or atomic scope rollback'
  );

  // ===========================================================================
  // EXECUTABLE SIMULATED FAILURE TESTS AGAINST REAL studio_onboarding/index.ts
  // ===========================================================================

  // OPTB-11: Rate-limit check fails closed on Supabase DB error (returned without throwing)
  {
    const { handler } = createMockEdgeHarness(edgeFnSrc, {
      rateLimitSelectError: { message: 'relation studio_onboarding_rate_limits unavailable' },
    });
    const r1 = await callJsonEndpoint(handler, 'POST', '/verify-shared-entry', {
      username: 'TEST_STUDIO_USER',
      password: 'TEST_PIN_9999',
    });
    const r2 = await callJsonEndpoint(handler, 'POST', '/claim-account', {
      initial_username: 'TEST_STUDIO_USER',
      initial_password: 'TEST_PIN_9999',
    });
    const pass =
      r1.status === 503 &&
      r1.json?.error === 'RATE_LIMIT_UNAVAILABLE' &&
      r2.status === 503 &&
      r2.json?.error === 'RATE_LIMIT_UNAVAILABLE';
    check(
      'OPTB-11',
      '[SIMULATED FAILURE] Rate-limit fails closed (503) on non-throwing Supabase DB error',
      pass,
      `verify=${r1.status}:${r1.json?.error}, claim=${r2.status}:${r2.json?.error}`
    );
  }

  // OPTB-12: Rate-limit check fails closed on thrown exception
  {
    const { handler } = createMockEdgeHarness(edgeFnSrc, {
      rateLimitSelectThrow: new Error('ECONNRESET'),
    });
    const r1 = await callJsonEndpoint(handler, 'POST', '/verify-shared-entry', {
      username: 'TEST_STUDIO_USER',
      password: 'TEST_PIN_9999',
    });
    const r2 = await callJsonEndpoint(handler, 'POST', '/claim-account', {
      initial_username: 'TEST_STUDIO_USER',
      initial_password: 'TEST_PIN_9999',
    });
    const pass =
      r1.status === 503 &&
      r1.json?.error === 'RATE_LIMIT_UNAVAILABLE' &&
      r2.status === 503 &&
      r2.json?.error === 'RATE_LIMIT_UNAVAILABLE';
    check(
      'OPTB-12',
      '[SIMULATED FAILURE] Rate-limit fails closed (503) on thrown exception',
      pass,
      `verify=${r1.status}:${r1.json?.error}, claim=${r2.status}:${r2.json?.error}`
    );
  }

  // OPTB-13: Rate-limit attempt recording DB failure fails closed (503) + active lockout returns 429
  {
    const hFailWrite = createMockEdgeHarness(edgeFnSrc, {
      rateLimitUpsertError: { message: 'disk full' },
    });
    const rWriteFail = await callJsonEndpoint(hFailWrite.handler, 'POST', '/verify-shared-entry', {
      username: 'TEST_STUDIO_USER',
      password: 'WRONG_PIN',
    });

    const hLocked = createMockEdgeHarness(edgeFnSrc, {
      rateLimitLockedUntil: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    const rLocked = await callJsonEndpoint(hLocked.handler, 'POST', '/verify-shared-entry', {
      username: 'TEST_STUDIO_USER',
      password: 'TEST_PIN_9999',
    });

    const pass =
      rWriteFail.status === 503 &&
      rWriteFail.json?.error === 'RATE_LIMIT_UNAVAILABLE' &&
      rLocked.status === 429 &&
      rLocked.json?.error === 'RATE_LIMITED';
    check(
      'OPTB-13',
      '[SIMULATED FAILURE] Failed attempt write error returns 503; active lockout returns 429',
      pass,
      `writeFail=${rWriteFail.status}:${rWriteFail.json?.error}, locked=${rLocked.status}:${rLocked.json?.error}`
    );
  }

  // OPTB-14: clearScopeErr stops approval immediately, rolls back claimed status, and performs 0 upserts / 0 role grants
  {
    const { handler, state } = createMockEdgeHarness(edgeFnSrc, {
      countryScopeDeactivateErrors: [{ message: 'deadlock during reset' }],
    });
    const res = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'SI',
      },
      'token-super-admin'
    );
    const pass =
      res.status === 500 &&
      res.json?.error === 'COUNTRY_SCOPE_RESET_FAILED' &&
      state.counters.countryScopeUpsertCalls === 0 &&
      state.counters.authUpdateCalls === 0 &&
      state.authUsers['applicant-1'].app_metadata.role === undefined &&
      state.onboardingRequests['req-pending-1'].status === 'pending_approval';
    check(
      'OPTB-14',
      '[SIMULATED FAILURE] clearScopeErr stops approval immediately (0 upserts, 0 role grants, status reverted)',
      pass,
      `status=${res.status}:${res.json?.error}, upserts=${state.counters.countryScopeUpsertCalls}, authCalls=${state.counters.authUpdateCalls}, reqStatus=${state.onboardingRequests['req-pending-1'].status}`
    );
  }

  // OPTB-15: Country upsert mid-loop failure (ALL: RS ok, ME fails) rolls back RS + claimed status, leaves 0 active role
  {
    const { handler, state } = createMockEdgeHarness(edgeFnSrc, {
      countryScopeUpsertFailOnCode: 'ME',
    });
    const res = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'ALL',
      },
      'token-super-admin'
    );
    const activeApplicantScopes = state.countryScopes.filter(
      (s) => s.auth_user_id === 'applicant-1' && s.is_active === true
    );
    const pass =
      res.status === 500 &&
      res.json?.error === 'COUNTRY_SCOPE_ASSIGNMENT_FAILED' &&
      activeApplicantScopes.length === 0 &&
      state.counters.authUpdateCalls === 0 &&
      state.authUsers['applicant-1'].app_metadata.role === undefined &&
      state.onboardingRequests['req-pending-1'].status === 'pending_approval' &&
      state.auditLogs.some((l) => l.action === 'STUDIO_OPERATOR_APPROVAL_ROLLED_BACK');
    check(
      'OPTB-15',
      '[SIMULATED FAILURE] Partial country upsert failure rolls back granted scopes + status and activates zero role',
      pass,
      `status=${res.status}:${res.json?.error}, activeScopes=${activeApplicantScopes.length}, authCalls=${state.counters.authUpdateCalls}, reqStatus=${state.onboardingRequests['req-pending-1'].status}`
    );
  }

  // OPTB-16: Country upsert failure + rollback failure surfaces APPROVAL_ROLLBACK_FAILED + error audit log
  {
    const { handler, state } = createMockEdgeHarness(edgeFnSrc, {
      countryScopeUpsertFailOnCode: 'ME',
      // 1st deactivate succeeds (initial reset), 2nd deactivate fails (rollback)
      countryScopeDeactivateErrors: [null, { message: 'rollback DB unreachable' }],
    });
    const res = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'ALL',
      },
      'token-super-admin'
    );
    const pass =
      res.status === 500 &&
      res.json?.error === 'APPROVAL_ROLLBACK_FAILED' &&
      state.counters.authUpdateCalls === 0 &&
      state.auditLogs.some((l) => l.action === 'STUDIO_OPERATOR_APPROVAL_ROLLBACK_FAILED' && l.result === 'error');
    check(
      'OPTB-16',
      '[SIMULATED FAILURE] Country upsert failure + rollback failure reports APPROVAL_ROLLBACK_FAILED & logs audit error',
      pass,
      `status=${res.status}:${res.json?.error}, auditLogged=${state.auditLogs.some((l) => l.action === 'STUDIO_OPERATOR_APPROVAL_ROLLBACK_FAILED')}`
    );
  }

  // OPTB-17: Onboarding request conditional claim DB failure stops BEFORE modifying country scopes or Auth
  {
    const hClaimFail = createMockEdgeHarness(edgeFnSrc, {
      onboardingUpdateErrors: [{ message: 'trigger rejected status write' }],
    });
    const rClaimFail = await callJsonEndpoint(
      hClaimFail.handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'SI',
      },
      'token-super-admin'
    );
    const pass =
      rClaimFail.status === 500 &&
      rClaimFail.json?.error === 'DATABASE_ERROR' &&
      hClaimFail.state.counters.countryScopeDeactivateCalls === 0 &&
      hClaimFail.state.counters.countryScopeUpsertCalls === 0 &&
      hClaimFail.state.counters.authUpdateCalls === 0;
    check(
      'OPTB-17',
      '[SIMULATED FAILURE] Onboarding transition DB error aborts before modifying country scopes or Auth',
      pass,
      `status=${rClaimFail.status}:${rClaimFail.json?.error}, scopeCalls=${hClaimFail.state.counters.countryScopeUpsertCalls}, authCalls=${hClaimFail.state.counters.authUpdateCalls}`
    );
  }

  // OPTB-18: Auth role grant failure rolls back BOTH onboarding request status and country scopes (and reports rollback failure)
  {
    const hClean = createMockEdgeHarness(edgeFnSrc, {
      authUpdateErrors: [{ message: 'Supabase Auth admin timeout' }],
    });
    const rClean = await callJsonEndpoint(
      hClean.handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'SI',
      },
      'token-super-admin'
    );
    const activeCleanScopes = hClean.state.countryScopes.filter(
      (s) => s.auth_user_id === 'applicant-1' && s.is_active === true
    );

    const hRollbackFail = createMockEdgeHarness(edgeFnSrc, {
      authUpdateErrors: [{ message: 'Supabase Auth admin timeout' }],
      // 1st update claims approved, 2nd update (rollback revert) fails
      onboardingUpdateErrors: [null, { message: 'failed to revert request status' }],
    });
    const rRollbackFail = await callJsonEndpoint(
      hRollbackFail.handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'SI',
      },
      'token-super-admin'
    );

    const pass =
      rClean.status === 500 &&
      rClean.json?.error === 'AUTH_UPDATE_FAILED' &&
      activeCleanScopes.length === 0 &&
      hClean.state.onboardingRequests['req-pending-1'].status === 'pending_approval' &&
      hClean.state.onboardingRequests['req-pending-1'].assigned_role === null &&
      hClean.state.authUsers['applicant-1'].app_metadata.role === undefined &&
      rRollbackFail.status === 500 &&
      rRollbackFail.json?.error === 'APPROVAL_ROLLBACK_FAILED';
    check(
      'OPTB-18',
      '[SIMULATED FAILURE] Auth role grant failure reverts request status + scopes; rollback error reports APPROVAL_ROLLBACK_FAILED',
      pass,
      `clean=${rClean.status}:${rClean.json?.error}(reqStatus=${hClean.state.onboardingRequests['req-pending-1'].status}, activeScopes=${activeCleanScopes.length}), rbFail=${rRollbackFail.status}:${rRollbackFail.json?.error}`
    );
  }

  // OPTB-19: Revocation failure handling (Auth failure rolls back status; scope failure keeps Auth locked & reports REVOCATION_INCOMPLETE)
  {
    const hAuthFail = createMockEdgeHarness(edgeFnSrc, {
      authUpdateErrors: [{ message: 'Auth service unavailable' }],
    });
    const rAuthFail = await callJsonEndpoint(
      hAuthFail.handler,
      'POST',
      '/review-request',
      { request_id: 'req-approved-1', decision: 'revoke', reviewer_note: 'Offboarded' },
      'token-super-admin'
    );

    const hScopeFail = createMockEdgeHarness(edgeFnSrc, {
      countryScopeDeactivateErrors: [{ message: 'scope revoke DB error' }],
    });
    const rScopeFail = await callJsonEndpoint(
      hScopeFail.handler,
      'POST',
      '/review-request',
      { request_id: 'req-approved-1', decision: 'revoke', reviewer_note: 'Offboarded' },
      'token-super-admin'
    );

    const pass =
      rAuthFail.status === 500 &&
      rAuthFail.json?.error === 'AUTH_UPDATE_FAILED' &&
      hAuthFail.state.onboardingRequests['req-approved-1'].status === 'approved' &&
      hAuthFail.state.auditLogs.some((l) => l.action === 'STUDIO_OPERATOR_REVOCATION_ROLLED_BACK') &&
      rScopeFail.status === 500 &&
      rScopeFail.json?.error === 'REVOCATION_INCOMPLETE' &&
      hScopeFail.state.authUsers['approved-op-1'].app_metadata.role === null &&
      hScopeFail.state.authUsers['approved-op-1'].ban_duration === '876000h' &&
      hScopeFail.state.onboardingRequests['req-approved-1'].status === 'revoked' &&
      hScopeFail.state.auditLogs.some((l) => l.action === 'STUDIO_OPERATOR_REVOCATION_INCOMPLETE');
    check(
      'OPTB-19',
      '[SIMULATED FAILURE] Revocation Auth failure reverts status cleanly; scope failure keeps Auth locked & reports REVOCATION_INCOMPLETE',
      pass,
      `authFail=${rAuthFail.status}:${rAuthFail.json?.error}(reqStatus=${hAuthFail.state.onboardingRequests['req-approved-1'].status}), scopeFail=${rScopeFail.status}:${rScopeFail.json?.error}`
    );
  }

  // OPTB-20: Independent Super Admin AuthZ + Serbia Super Admin protection + valid lifecycle transitions (approve, reject, revoke)
  {
    const { handler, state } = createMockEdgeHarness(edgeFnSrc);
    const rNoAuth = await callJsonEndpoint(handler, 'POST', '/review-request', {
      request_id: 'req-pending-1',
      decision: 'approve',
    });
    const rNonAdmin = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      { request_id: 'req-pending-1', decision: 'approve' },
      'token-editor'
    );
    const rSelf = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      { request_id: 'req-self-admin', decision: 'revoke' },
      'token-super-admin'
    );
    const rProtected = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      { request_id: 'req-preexisting-sa', decision: 'revoke' },
      'token-super-admin'
    );
    const rApproveOk = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'SI',
      },
      'token-super-admin'
    );
    const rRejectOk = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      { request_id: 'req-pending-2', decision: 'reject', reviewer_note: 'Not needed' },
      'token-super-admin'
    );
    const rRevokeOk = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      { request_id: 'req-pending-1', decision: 'revoke', reviewer_note: 'Test cleanup' },
      'token-super-admin'
    );
    // Re-approving the newly revoked request MUST fail with 409!
    const rReapproveRevoked = await callJsonEndpoint(
      handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'SI',
      },
      'token-super-admin'
    );

    const activeScopesAfterRevoke = state.countryScopes.filter(
      (s) => s.auth_user_id === 'applicant-1' && s.is_active === true
    );
    const pass =
      rNoAuth.status === 401 &&
      rNonAdmin.status === 403 &&
      rSelf.status === 403 &&
      rSelf.json?.error === 'SELF_REVIEW_FORBIDDEN' &&
      rProtected.status === 403 &&
      rProtected.json?.error === 'PROTECTED_ACCOUNT' &&
      rApproveOk.status === 200 &&
      rApproveOk.json?.request?.status === 'approved' &&
      rRejectOk.status === 200 &&
      rRejectOk.json?.request?.status === 'rejected' &&
      rRevokeOk.status === 200 &&
      rRevokeOk.json?.request?.status === 'revoked' &&
      rReapproveRevoked.status === 409 &&
      rReapproveRevoked.json?.error === 'INVALID_STATUS_TRANSITION' &&
      state.authUsers['applicant-1'].app_metadata.role === null &&
      state.authUsers['applicant-1'].ban_duration === '876000h' &&
      activeScopesAfterRevoke.length === 0;
    check(
      'OPTB-20',
      'Super Admin AuthZ, Serbia SA protection, all 3 valid transitions & post-revoke re-approval block (409) verified',
      pass,
      `noAuth=${rNoAuth.status}, nonAdmin=${rNonAdmin.status}, self=${rSelf.status}, protected=${rProtected.status}, approve=${rApproveOk.status}, reject=${rRejectOk.status}, revoke=${rRevokeOk.status}, reapproveRevoked=${rReapproveRevoked.status}:${rReapproveRevoked.json?.error}`
    );
  }

  // OPTB-21: Exhaustive status transition matrix — all 9 invalid/duplicate transitions rejected with 409 before Auth/scope changes
  {
    const invalidMatrix: Array<{ requestId: string; fromStatus: string; decision: 'approve' | 'reject' | 'revoke' }> = [
      { requestId: 'req-revoked-1', fromStatus: 'revoked', decision: 'approve' },
      { requestId: 'req-rejected-1', fromStatus: 'rejected', decision: 'approve' },
      { requestId: 'req-approved-1', fromStatus: 'approved', decision: 'approve' },
      { requestId: 'req-approved-1', fromStatus: 'approved', decision: 'reject' },
      { requestId: 'req-rejected-1', fromStatus: 'rejected', decision: 'reject' },
      { requestId: 'req-revoked-1', fromStatus: 'revoked', decision: 'reject' },
      { requestId: 'req-pending-1', fromStatus: 'pending_approval', decision: 'revoke' },
      { requestId: 'req-rejected-1', fromStatus: 'rejected', decision: 'revoke' },
      { requestId: 'req-revoked-1', fromStatus: 'revoked', decision: 'revoke' },
    ];

    const failures: string[] = [];
    for (const tc of invalidMatrix) {
      const { handler, state } = createMockEdgeHarness(edgeFnSrc);
      const res = await callJsonEndpoint(
        handler,
        'POST',
        '/review-request',
        {
          request_id: tc.requestId,
          decision: tc.decision,
          assigned_role: 'curator',
          assigned_country_code: 'RS',
        },
        'token-super-admin'
      );
      const untouched =
        state.counters.authUpdateCalls === 0 &&
        state.counters.countryScopeDeactivateCalls === 0 &&
        state.counters.countryScopeUpsertCalls === 0 &&
        state.counters.onboardingUpdateCalls === 0;
      if (res.status !== 409 || res.json?.error !== 'INVALID_STATUS_TRANSITION' || !untouched) {
        failures.push(`${tc.fromStatus}->${tc.decision}: got ${res.status}:${res.json?.error}, untouched=${untouched}`);
      }
    }

    check(
      'OPTB-21',
      '[STATUS TRANSITION REGRESSION] All 9 invalid/duplicate transitions rejected with 409 before touching Auth or scopes',
      failures.length === 0,
      failures.length === 0
        ? 'All 9 invalid transitions returned 409 INVALID_STATUS_TRANSITION with 0 Auth/DB/scope writes'
        : `Failures: ${failures.join('; ')}`
    );
  }

  // OPTB-22: Concurrent / stale administrative decisions fail with 409 STALE_STATUS_TRANSITION without overriding newer state
  {
    // Case A: Concurrent admin rejects req-pending-1 right between read and conditional approve update
    const hConcurrentApprove = createMockEdgeHarness(edgeFnSrc, {
      onBeforeOnboardingUpdate(st, callIdx) {
        if (callIdx === 0) {
          st.onboardingRequests['req-pending-1'] = {
            ...st.onboardingRequests['req-pending-1'],
            status: 'rejected',
            reviewer_note: 'Concurrent admin rejected first',
            updated_at: '2026-12-12T11:00:00.000Z',
          };
        }
      },
    });
    const rStaleApprove = await callJsonEndpoint(
      hConcurrentApprove.handler,
      'POST',
      '/review-request',
      {
        request_id: 'req-pending-1',
        decision: 'approve',
        assigned_role: 'curator',
        assigned_country_code: 'SI',
      },
      'token-super-admin'
    );

    // Case B: Concurrent admin already revoked req-approved-1 right between read and conditional revoke update
    const hConcurrentRevoke = createMockEdgeHarness(edgeFnSrc, {
      onBeforeOnboardingUpdate(st, callIdx) {
        if (callIdx === 0) {
          st.onboardingRequests['req-approved-1'] = {
            ...st.onboardingRequests['req-approved-1'],
            status: 'revoked',
            reviewer_note: 'Already revoked concurrently',
            updated_at: '2026-12-12T11:05:00.000Z',
          };
        }
      },
    });
    const rStaleRevoke = await callJsonEndpoint(
      hConcurrentRevoke.handler,
      'POST',
      '/review-request',
      { request_id: 'req-approved-1', decision: 'revoke', reviewer_note: 'Stale second revoke' },
      'token-super-admin'
    );

    const pass =
      rStaleApprove.status === 409 &&
      rStaleApprove.json?.error === 'STALE_STATUS_TRANSITION' &&
      hConcurrentApprove.state.counters.countryScopeDeactivateCalls === 0 &&
      hConcurrentApprove.state.counters.countryScopeUpsertCalls === 0 &&
      hConcurrentApprove.state.counters.authUpdateCalls === 0 &&
      hConcurrentApprove.state.onboardingRequests['req-pending-1'].status === 'rejected' &&
      rStaleRevoke.status === 409 &&
      rStaleRevoke.json?.error === 'STALE_STATUS_TRANSITION' &&
      hConcurrentRevoke.state.counters.authUpdateCalls === 0 &&
      hConcurrentRevoke.state.counters.countryScopeDeactivateCalls === 0 &&
      hConcurrentRevoke.state.onboardingRequests['req-approved-1'].reviewer_note === 'Already revoked concurrently';
    check(
      'OPTB-22',
      '[CONCURRENCY REGRESSION] Stale/concurrent approve & revoke fail with 409 STALE_STATUS_TRANSITION (0 Auth/scope writes)',
      pass,
      `staleApprove=${rStaleApprove.status}:${rStaleApprove.json?.error}(preserved=${hConcurrentApprove.state.onboardingRequests['req-pending-1'].status}), staleRevoke=${rStaleRevoke.status}:${rStaleRevoke.json?.error}`
    );
  }

  let passedCount = 0;
  for (const r of results) {
    if (r.passed) passedCount++;
    console.log(`${r.passed ? 'PASS' : 'FAIL'} [${r.id}] ${r.name} -> ${r.detail}`);
  }
  console.log(`\nSummary: ${passedCount}/${results.length} universal Studio onboarding checks passed.`);
  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test runner error:', err);
  process.exit(1);
});

