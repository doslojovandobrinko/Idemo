/**
 * IDEMO — Package 2A.3a Reusable Country Studio Team Provisioner (Isolated Helper)
 *
 * Governance Version: 1.2 (Authoritative)
 * Strictly separate from editorial JSON imports (countryDraftImporter.ts).
 *
 * Security Invariants:
 *   - Individual Supabase Auth invitations only (zero embedded passwords, PINs, or secrets).
 *   - No shared/generic inbox accounts (e.g. team@, shared@, admin@, info@, studio@).
 *   - Only the 5 country-scoped Studio roles are permitted:
 *       editorial_lead | curator | partner_manager | translator | release_manager
 *   - No automatic Super Admin grants (`super_admin` is rejected).
 *   - Publication authority is disabled by default (`can_publish_public = FALSE`).
 *   - Strict single-country scoping (no cross-country grants).
 *   - Authoritative enforcement and audit logging always execute server-side in PostgreSQL
 *     under `idemo_internal.user_is_super_admin(auth.uid())`.
 */

export type CountryStudioTeamRole =
  | 'editorial_lead'
  | 'curator'
  | 'partner_manager'
  | 'translator'
  | 'release_manager';

export const ALLOWED_COUNTRY_STUDIO_ROLES: readonly CountryStudioTeamRole[] = [
  'editorial_lead',
  'curator',
  'partner_manager',
  'translator',
  'release_manager',
] as const;

export interface CountryStudioTeamMemberV1 {
  email: string;
  assignedRole: CountryStudioTeamRole;
  displayName?: string;
  notes?: string;
}

export interface CountryStudioTeamConfigV1 {
  format: 'IDEMO-country-team-v1';
  countryCode: string;
  credentialSetupPolicy: 'individual_supabase_auth_invite_required';
  defaultPublicationAuthority: false;
  description?: string;
  members: CountryStudioTeamMemberV1[];
}

export interface LocalTeamValidationIssue {
  email?: string;
  code: string;
  message: string;
}

export interface LocalTeamValidationResult {
  valid: boolean;
  countryCode: string;
  memberCount: number;
  blockingErrors: LocalTeamValidationIssue[];
}

const FORBIDDEN_CREDENTIAL_KEYS = new Set([
  'password',
  'passcode',
  'pin',
  'secret',
  'passwordhash',
  'password_hash',
  'sharedcredential',
  'shared_credential',
  'credentials',
  'apikey',
  'api_key',
  'token',
]);

const SHARED_EMAIL_LOCAL_PREFIXES = new Set([
  'team',
  'shared',
  'admin',
  'superadmin',
  'super_admin',
  'info',
  'contact',
  'hello',
  'office',
  'studio',
  'editorial',
  'support',
  'concierge',
  'noreply',
  'no-reply',
  'all',
]);

const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

function hasForbiddenCredentialKey(obj: Record<string, unknown>): string | null {
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_CREDENTIAL_KEYS.has(key.trim().toLowerCase())) {
      return key;
    }
  }
  return null;
}

/**
 * Pure client-side pre-validation matching the authoritative server RPC contract.
 * Authoritative validation, role assignment, revocation, and audit logging ALWAYS
 * execute server-side in Postgres under Super Admin verification.
 */
export function validateCountryTeamConfigLocally(
  targetCountryCode: string,
  payload: unknown
): LocalTeamValidationResult {
  const cc = String(targetCountryCode || '').trim().toUpperCase();
  const blockingErrors: LocalTeamValidationIssue[] = [];

  if (!/^[A-Z]{2,8}$/.test(cc)) {
    blockingErrors.push({
      code: 'INVALID_COUNTRY_CODE',
      message: 'Target countryCode must be an uppercase ISO code.',
    });
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    blockingErrors.push({
      code: 'INVALID_PAYLOAD',
      message: 'Team configuration payload must be a JSON object.',
    });
    return { valid: false, countryCode: cc, memberCount: 0, blockingErrors };
  }

  const obj = payload as Record<string, unknown>;

  if ('recommendations' in obj || 'editorialCollections' in obj) {
    blockingErrors.push({
      code: 'EDITORIAL_CONTENT_MUST_BE_SEPARATE',
      message: 'Team onboarding config must remain separate from editorial JSON files.',
    });
  }

  const topForbiddenKey = hasForbiddenCredentialKey(obj);
  if (topForbiddenKey) {
    blockingErrors.push({
      code: 'EMBEDDED_CREDENTIALS_FORBIDDEN',
      message: `Forbidden credential field "${topForbiddenKey}" detected. Use individual Supabase Auth invitations only.`,
    });
  }

  if (String(obj.format || '').trim() !== 'IDEMO-country-team-v1') {
    blockingErrors.push({
      code: 'UNSUPPORTED_FORMAT',
      message: 'Expected format "IDEMO-country-team-v1".',
    });
  }

  if (String(obj.countryCode || '').trim().toUpperCase() !== cc) {
    blockingErrors.push({
      code: 'COUNTRY_CODE_MISMATCH',
      message: `Payload countryCode must match target "${cc}".`,
    });
  }

  if (String(obj.credentialSetupPolicy || '').trim() !== 'individual_supabase_auth_invite_required') {
    blockingErrors.push({
      code: 'INVALID_CREDENTIAL_POLICY',
      message: 'credentialSetupPolicy must be "individual_supabase_auth_invite_required".',
    });
  }

  if (obj.defaultPublicationAuthority === true) {
    blockingErrors.push({
      code: 'PUBLICATION_DISABLED_BY_DEFAULT',
      message: 'Publication authority must remain disabled by default during country team onboarding.',
    });
  }

  const members = Array.isArray(obj.members) ? obj.members : [];
  if (members.length === 0) {
    blockingErrors.push({
      code: 'EMPTY_MEMBERS',
      message: 'members must be a non-empty array of individual team entries.',
    });
    return { valid: false, countryCode: cc, memberCount: 0, blockingErrors };
  }

  const seenEmails = new Set<string>();

  for (const raw of members) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      blockingErrors.push({
        code: 'INVALID_MEMBER_ENTRY',
        message: 'Each member entry must be a JSON object.',
      });
      continue;
    }

    const member = raw as Record<string, unknown>;
    const email = String(member.email || '').trim().toLowerCase();
    const role = String(member.assignedRole || '').trim().toLowerCase();

    const memberForbiddenKey = hasForbiddenCredentialKey(member);
    if (memberForbiddenKey) {
      blockingErrors.push({
        email,
        code: 'EMBEDDED_CREDENTIALS_FORBIDDEN',
        message: `Forbidden credential field "${memberForbiddenKey}" on member "${email}".`,
      });
    }

    if ('countryCode' in member || 'countryCodes' in member || 'countries' in member) {
      const explicitCc = String(member.countryCode || '').trim().toUpperCase();
      if ('countryCodes' in member || 'countries' in member || (explicitCc && explicitCc !== cc)) {
        blockingErrors.push({
          email,
          code: 'CROSS_COUNTRY_GRANT_FORBIDDEN',
          message: `Cross-country grant configuration is forbidden for "${email}".`,
        });
      }
    }

    if (member.canPublishPublic === true || member.can_publish_public === true) {
      blockingErrors.push({
        email,
        code: 'PUBLICATION_DISABLED_BY_DEFAULT',
        message: `Publication authority cannot be enabled during team onboarding for "${email}".`,
      });
    }

    if (!email || !EMAIL_RE.test(email)) {
      blockingErrors.push({
        email,
        code: 'INVALID_EMAIL',
        message: `Member email "${email}" is not a valid individual email address.`,
      });
    } else {
      const localPart = email.split('@')[0] || '';
      if (SHARED_EMAIL_LOCAL_PREFIXES.has(localPart)) {
        blockingErrors.push({
          email,
          code: 'SHARED_CREDENTIAL_FORBIDDEN',
          message: `Shared/generic mailbox "${email}" is forbidden. Provision individual named accounts only.`,
        });
      }
      if (seenEmails.has(email)) {
        blockingErrors.push({
          email,
          code: 'DUPLICATE_MEMBER_EMAIL',
          message: `Duplicate member email "${email}" in payload.`,
        });
      } else {
        seenEmails.add(email);
      }
    }

    if (role === 'super_admin' || role === 'superadmin') {
      blockingErrors.push({
        email,
        code: 'FORBIDDEN_ROLE_ESCALATION',
        message: `Automatic super_admin grant is strictly forbidden for "${email}".`,
      });
    } else if (!(ALLOWED_COUNTRY_STUDIO_ROLES as readonly string[]).includes(role)) {
      blockingErrors.push({
        email,
        code: 'INVALID_STUDIO_ROLE',
        message: `Role "${role}" is not one of: ${ALLOWED_COUNTRY_STUDIO_ROLES.join(', ')}.`,
      });
    }
  }

  return {
    valid: blockingErrors.length === 0,
    countryCode: cc,
    memberCount: members.length,
    blockingErrors,
  };
}

export interface SupabaseRpcLikeClient {
  rpc: (
    fn: string,
    params?: Record<string, unknown>
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
}

export async function previewCountryTeamProvisioningViaSupabase(
  client: SupabaseRpcLikeClient,
  countryCode: string,
  payload: CountryStudioTeamConfigV1
): Promise<{ data: unknown; error: string | null }> {
  const { data, error } = await client.rpc('idemo_preview_country_team_provisioning_secure', {
    p_country_code: countryCode.trim().toUpperCase(),
    p_payload: payload,
  });
  return { data, error: error ? error.message : null };
}

export async function applyCountryTeamProvisioningViaSupabase(
  client: SupabaseRpcLikeClient,
  countryCode: string,
  payload: CountryStudioTeamConfigV1
): Promise<{ data: unknown; error: string | null }> {
  const { data, error } = await client.rpc('idemo_apply_country_team_provisioning_secure', {
    p_country_code: countryCode.trim().toUpperCase(),
    p_payload: payload,
  });
  return { data, error: error ? error.message : null };
}

export async function revokeCountryTeamAccessViaSupabase(
  client: SupabaseRpcLikeClient,
  countryCode: string,
  authUserId: string,
  reason: string
): Promise<{ data: unknown; error: string | null }> {
  const { data, error } = await client.rpc('idemo_revoke_country_team_access_secure', {
    p_country_code: countryCode.trim().toUpperCase(),
    p_auth_user_id: authUserId,
    p_reason: reason,
  });
  return { data, error: error ? error.message : null };
}
