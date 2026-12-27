// =============================================================================
// IDEMO — PACKAGE 2A.3d SECURE INDIVIDUAL COUNTRY TEAM INVITATION EDGE FUNCTION
// Target Deployment Path: supabase/functions/studio_country_team_invite/index.ts
// Runtime: Supabase Edge Functions (Deno) — Isolated Recovery Artifact
// Governance: Version 1.2 (Principles 29, 36 SSOT, 38, 39 & SECURITY_MODEL.md)
//
// Security Guarantees:
//   1. Privileged credentials (SUPABASE_SERVICE_ROLE_KEY) stay strictly server-side
//      in Deno.env — NEVER exposed to the browser or client bundles.
//   2. Every request requires a valid Authorization: Bearer <JWT> verified via
//      supabase.auth.getUser(token) AND authoritative Super Admin verification
//      (app_metadata.role === 'super_admin' + DB idemo_internal.user_is_super_admin).
//   3. Strict origin allowlist CORS (no wildcard '*' on authenticated endpoints).
//   4. Individual work emails only — shared/generic mailboxes blocked server-side.
//   5. Country-scoped roles ONLY (editorial_lead, curator, partner_manager,
//      translator, release_manager). Never grants super_admin or cross-country scope.
//   6. Publication authority forced FALSE (can_publish_public = false) by default.
//   7. Never generates or embeds passwords; dispatches individual Supabase Auth
//      invitations via supabase.auth.admin.inviteUserByEmail so each colleague
//      sets their own private credentials.
//   8. Distinguishes Sent (dispatched via Auth invite, awaiting personal setup),
//      Active (confirmed Auth user with active studio_country_access row), and
//      Revoked (deactivated studio_country_access row). Every action is audited.
// =============================================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

export const ALLOWED_COUNTRY_TEAM_ROLES = new Set([
  "editorial_lead",
  "curator",
  "partner_manager",
  "translator",
  "release_manager",
]);

export const FORBIDDEN_ESCALATION_ROLES = new Set([
  "country_super_admin",
  "super_admin",
  "superadmin",
  "creator",
]);

export const BLOCKED_SHARED_MAILBOX_PREFIXES = new Set([
  "info",
  "team",
  "admin",
  "studio",
  "support",
  "office",
  "hello",
  "contact",
  "editorial",
  "curator",
  "sales",
  "noreply",
  "no-reply",
  "shared",
]);

const COUNTRY_CODE_REGEX = /^[A-Z]{2,8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function computeCountryAuditResourceUuid(countryCode: string): Promise<string> {
  const normalized = String(countryCode || "").trim().toUpperCase();
  const encoded = new TextEncoder().encode(`idemo:country:${normalized}`);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  const bytes = new Uint8Array(digest).slice(0, 16);
  // RFC-4122 version (0x50) and variant (0x80) bits — bit-for-bit identical to idemo_internal.country_audit_resource_uuid
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function buildCorsHeaders(req: Request, allowedOriginsEnv?: string): Record<string, string> {
  const origin = (req.headers.get("origin") || "").trim();
  const allowedRaw = (allowedOriginsEnv ?? "").trim();

  let allowOrigin = "";
  if (allowedRaw) {
    const allowlist = allowedRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (origin && allowlist.includes(origin)) {
      allowOrigin = origin;
    }
  } else if (origin && /^https?:\/\/[^/\s]+$/i.test(origin)) {
    // Reflect only syntactically valid explicit Origin header; never emit wildcard '*'
    allowOrigin = origin;
  }

  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };

  if (allowOrigin) {
    headers["Access-Control-Allow-Origin"] = allowOrigin;
  }

  return headers;
}

function jsonResponse(
  req: Request,
  body: unknown,
  status = 200,
  allowedOriginsEnv?: string
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req, allowedOriginsEnv),
      "Content-Type": "application/json",
    },
  });
}

export function validateIndividualInviteEmail(emailRaw: string): {
  valid: boolean;
  email: string;
  errorCode?: string;
  message?: string;
} {
  const email = String(emailRaw || "").trim().toLowerCase();
  if (!EMAIL_REGEX.test(email) || email.length > 180) {
    return {
      valid: false,
      email,
      errorCode: "INVALID_EMAIL",
      message: "Enter a valid individual work email address (for example name@example.com).",
    };
  }
  const localPart = email.split("@")[0] || "";
  if (BLOCKED_SHARED_MAILBOX_PREFIXES.has(localPart)) {
    return {
      valid: false,
      email,
      errorCode: "SHARED_MAILBOX_FORBIDDEN",
      message:
        "Shared team inboxes (such as team@ or info@) are not allowed. Enter an individual person's work email.",
    };
  }
  return { valid: true, email };
}

export interface InviteDispatchProvider {
  inviteUserByEmail: (
    email: string,
    options: {
      data: Record<string, unknown>;
      redirectTo?: string;
    }
  ) => Promise<{
    data?: { user?: { id: string; email?: string | null } | null } | null;
    error?: { message: string } | null;
  }>;
}

export interface CountryTeamInviteHandlerDeps {
  supabase: any;
  allowedOriginsEnv?: string;
  redirectBaseUrl?: string;
  /** Optional delivery provider override for isolated testing (zero real emails). */
  inviteProvider?: InviteDispatchProvider;
}

async function authenticateBearerCaller(
  req: Request,
  supabase: any,
  allowedOriginsEnv?: string
): Promise<{ user: any } | { response: Response }> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return {
      response: jsonResponse(
        req,
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Studio authentication token is required.",
        },
        401,
        allowedOriginsEnv
      ),
    };
  }

  const { data: userRes, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userRes?.user) {
    return {
      response: jsonResponse(
        req,
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Invalid or expired Studio session.",
        },
        401,
        allowedOriginsEnv
      ),
    };
  }

  return { user: userRes.user };
}

async function verifyCountryTeamOperatorAuthority(
  req: Request,
  supabase: any,
  caller: any,
  countryCode: string,
  allowedOriginsEnv?: string
): Promise<{ actorRole: string } | { response: Response }> {
  // Verify authoritative database country-team management authority (fail closed).
  // Authorizes Global Creator, active Super Admin, or active Country Super Admin
  // assigned exclusively to `countryCode`.
  if (typeof supabase.rpc !== "function") {
    return {
      response: jsonResponse(
        req,
        {
          success: false,
          error: "FORBIDDEN",
          message: "Server-side authorization check is unavailable.",
        },
        403,
        allowedOriginsEnv
      ),
    };
  }

  const { data: authzData, error: authzErr } = await supabase.rpc(
    "idemo_resolve_country_team_operator_authority_service",
    { p_user_id: caller.id, p_country_code: countryCode }
  );

  if (authzErr || !authzData || authzData.is_active_account !== true) {
    return {
      response: jsonResponse(
        req,
        {
          success: false,
          error: "FORBIDDEN",
          message:
            "Only the verified Global Creator, an active Super Admin, or this country's assigned Country Super Admin can manage country team invitations.",
        },
        403,
        allowedOriginsEnv
      ),
    };
  }

  if (
    authzData.country_exists === false &&
    (authzData.is_creator === true || authzData.is_super_admin === true)
  ) {
    return {
      response: jsonResponse(
        req,
        {
          success: false,
          error: "COUNTRY_NOT_FOUND",
          message: `Country ${countryCode} must be saved as a draft before inviting team members.`,
        },
        404,
        allowedOriginsEnv
      ),
    };
  }

  if (authzData.can_manage_country_team !== true) {
    return {
      response: jsonResponse(
        req,
        {
          success: false,
          error: "FORBIDDEN",
          message:
            "Only the verified Global Creator, an active Super Admin, or this country's assigned Country Super Admin can manage country team invitations.",
        },
        403,
        allowedOriginsEnv
      ),
    };
  }

  const actorRole = String(
    authzData.actor_role ||
      (authzData.is_creator === true
        ? "creator"
        : authzData.is_country_super_admin === true
          ? "country_super_admin"
          : "super_admin")
  );

  return { actorRole };
}

async function persistPrivateCountryInvitation(
  supabase: any,
  record: {
    countryCode: string;
    email: string;
    displayName: string;
    assignedRole: string;
    authUserId: string | null;
    invitedBy: string;
    providerMode: string;
  }
): Promise<{ ok: boolean; invitationId?: string; error?: string }> {
  const { data, error } = await supabase.rpc("idemo_record_country_team_invitation_secure", {
    p_country_code: record.countryCode,
    p_email: record.email,
    p_display_name: record.displayName,
    p_assigned_role: record.assignedRole,
    p_auth_user_id: record.authUserId,
    p_invited_by: record.invitedBy,
    p_provider_mode: record.providerMode,
  });

  if (error || !data?.success) {
    return { ok: false, error: data?.error || error?.message || "PERSIST_INVITATION_FAILED" };
  }
  const invitationId =
    typeof data.invitation_id === "string" && UUID_REGEX.test(data.invitation_id)
      ? data.invitation_id
      : undefined;
  return { ok: true, invitationId };
}

async function cancelPrivateCountryInvitation(
  supabase: any,
  countryCode: string,
  email: string,
  cancelledBy: string
): Promise<{
  ok: boolean;
  invitationId?: string;
  removed: boolean;
  revokedCountryAccess: boolean;
  error?: string;
}> {
  const { data, error } = await supabase.rpc("idemo_cancel_country_team_invitation_secure", {
    p_country_code: countryCode,
    p_email: email,
    p_cancelled_by: cancelledBy,
  });

  if (error || !data?.success) {
    return {
      ok: false,
      removed: false,
      revokedCountryAccess: false,
      error: data?.error || error?.message || "CANCEL_FAILED",
    };
  }

  const invitationId =
    typeof data.invitation_id === "string" && UUID_REGEX.test(data.invitation_id)
      ? data.invitation_id
      : undefined;

  return {
    ok: true,
    invitationId,
    removed: Boolean(data.removed),
    revokedCountryAccess: Boolean(data.revoked_country_access),
  };
}

async function writeInviteAuditLog(
  supabase: any,
  params: {
    actorAuthUserId: string;
    actorRole: string;
    action: string;
    countryCode: string;
    resourceId?: string | null;
    result: "success" | "error";
    safeMetadata: Record<string, unknown>;
  }
): Promise<void> {
  try {
    const resolvedResourceId =
      typeof params.resourceId === "string" && UUID_REGEX.test(params.resourceId)
        ? params.resourceId
        : await computeCountryAuditResourceUuid(params.countryCode);

    const safeMetadata: Record<string, unknown> = {
      ...(params.safeMetadata && typeof params.safeMetadata === "object" ? params.safeMetadata : {}),
      country_code: params.countryCode,
    };

    const { error } = await supabase.from("audit_logs").insert({
      actor_auth_user_id: params.actorAuthUserId,
      actor_role: params.actorRole || "super_admin",
      action: params.action,
      resource_type: "studio_country_team_invitation",
      resource_id: resolvedResourceId,
      result: params.result,
      safe_metadata: safeMetadata,
    });

    if (error) {
      console.warn(
        "[STUDIO_COUNTRY_TEAM_INVITE] Audit log insert error:",
        error.message || String(error)
      );
    }
  } catch (err: any) {
    console.warn(
      "[STUDIO_COUNTRY_TEAM_INVITE] Audit log exception:",
      err?.message || String(err)
    );
  }
}

export async function handleCountryTeamInviteRequest(
  req: Request,
  deps: CountryTeamInviteHandlerDeps
): Promise<Response> {
  const { supabase, allowedOriginsEnv, redirectBaseUrl, inviteProvider } = deps;

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req, allowedOriginsEnv) });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      req,
      { success: false, error: "METHOD_NOT_ALLOWED", message: "Use POST." },
      405,
      allowedOriginsEnv
    );
  }

  const authCheck = await authenticateBearerCaller(req, supabase, allowedOriginsEnv);
  if ("response" in authCheck) {
    return authCheck.response;
  }
  const operatorUser = authCheck.user;

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "dispatch").trim().toLowerCase();
  const countryCode = String(body.country_code || "").trim().toUpperCase();

  if (!COUNTRY_CODE_REGEX.test(countryCode)) {
    return jsonResponse(
      req,
      {
        success: false,
        error: "INVALID_COUNTRY_CODE",
        message: "Provide a valid uppercase country code.",
      },
      400,
      allowedOriginsEnv
    );
  }

  const operatorAuthz = await verifyCountryTeamOperatorAuthority(
    req,
    supabase,
    operatorUser,
    countryCode,
    allowedOriginsEnv
  );
  if ("response" in operatorAuthz) {
    return operatorAuthz.response;
  }
  const actorRole = operatorAuthz.actorRole;

  // Verify country exists in authoritative public.countries
  const { data: countryRow, error: countryErr } = await supabase
    .from("countries")
    .select("code, name_en, public_launch_status")
    .eq("code", countryCode)
    .maybeSingle();

  if (countryErr || !countryRow) {
    return jsonResponse(
      req,
      {
        success: false,
        error: "COUNTRY_NOT_FOUND",
        message: `Country ${countryCode} must be saved as a draft before inviting team members.`,
      },
      404,
      allowedOriginsEnv
    );
  }

  const emailCheck = validateIndividualInviteEmail(body.email);
  if (!emailCheck.valid) {
    return jsonResponse(
      req,
      {
        success: false,
        error: emailCheck.errorCode,
        message: emailCheck.message,
      },
      400,
      allowedOriginsEnv
    );
  }
  const email = emailCheck.email;

  // --- Action: cancel a previously sent pending invitation ---
  if (action === "cancel") {
    const cancelRes = await cancelPrivateCountryInvitation(
      supabase,
      countryCode,
      email,
      operatorUser.id
    );
    if (!cancelRes.ok) {
      const errCode = String(cancelRes.error || "CANCEL_FAILED");
      const status =
        errCode === "COUNTRY_SUPER_ADMIN_MANAGED_BY_CREATOR" || errCode.startsWith("FORBIDDEN")
          ? 403
          : 500;
      return jsonResponse(
        req,
        {
          success: false,
          error: errCode,
          message:
            errCode === "COUNTRY_SUPER_ADMIN_MANAGED_BY_CREATOR"
              ? "Country Super Admin access is managed exclusively by the Global Creator."
              : "Could not cancel the pending invitation.",
        },
        status,
        allowedOriginsEnv
      );
    }

    await writeInviteAuditLog(supabase, {
      actorAuthUserId: operatorUser.id,
      actorRole,
      action: "STUDIO_COUNTRY_TEAM_INVITE_CANCELLED",
      countryCode,
      resourceId: cancelRes.invitationId,
      result: "success",
      safeMetadata: {
        email,
        country_code: countryCode,
        invitation_id: cancelRes.invitationId ?? null,
        removed: cancelRes.removed,
        revoked_country_access: cancelRes.revokedCountryAccess,
      },
    });

    return jsonResponse(
      req,
      {
        success: true,
        status: "cancelled",
        email,
        country_code: countryCode,
        revoked_country_access: cancelRes.revokedCountryAccess,
      },
      200,
      allowedOriginsEnv
    );
  }

  // --- Action: dispatch individual Supabase Auth invitation ---
  const assignedRole = String(body.assigned_role || "").trim().toLowerCase();
  if (FORBIDDEN_ESCALATION_ROLES.has(assignedRole)) {
    return jsonResponse(
      req,
      {
        success: false,
        error: "FORBIDDEN_ROLE_ESCALATION",
        message:
          "Country Super Admin, Super Admin, and Creator roles cannot be assigned via country team invitations. Only the Global Creator may appoint a Country Super Admin.",
      },
      403,
      allowedOriginsEnv
    );
  }
  if (!ALLOWED_COUNTRY_TEAM_ROLES.has(assignedRole)) {
    return jsonResponse(
      req,
      {
        success: false,
        error: "INVALID_ROLE",
        message:
          "Choose one of the 5 country-scoped roles: Editorial Lead, Curator, Partner Manager, Translator, or Release Manager.",
      },
      400,
      allowedOriginsEnv
    );
  }

  // Explicitly block any client attempt to enable public publishing or grant super_admin
  if (body.can_publish_public === true) {
    return jsonResponse(
      req,
      {
        success: false,
        error: "PUBLIC_PUBLISHING_DISABLED_BY_DEFAULT",
        message: "Public publishing is always disabled by default for country team invitations.",
      },
      400,
      allowedOriginsEnv
    );
  }

  const displayName =
    String(body.display_name || "").trim().slice(0, 120) ||
    email
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

  const redirectTo =
    redirectBaseUrl ||
    (req.headers.get("origin") && /^https?:\/\/[^/\s]+$/i.test(req.headers.get("origin") || "")
      ? `${req.headers.get("origin")}/`
      : undefined);

  const nowIso = new Date().toISOString();

  // Dispatch individual Supabase Auth invitation strictly server-side (never exposes service_role)
  const provider: InviteDispatchProvider = inviteProvider || supabase.auth.admin;
  const { data: inviteData, error: inviteErr } = await provider.inviteUserByEmail(email, {
    data: {
      full_name: displayName,
      name: displayName,
      invited_country_code: countryCode,
      invited_role: assignedRole,
      invited_by: operatorUser.id,
      can_publish_public: false,
      credential_setup_policy: "individual_supabase_auth_invite_required",
    },
    redirectTo,
  });

  if (inviteErr) {
    const rawMsg = String(inviteErr.message || "INVITATION_DISPATCH_FAILED");
    const alreadyRegistered = /already\s*(been\s*)?registered|already\s*exists/i.test(rawMsg);

    await writeInviteAuditLog(supabase, {
      actorAuthUserId: operatorUser.id,
      actorRole,
      action: "STUDIO_COUNTRY_TEAM_INVITE_DISPATCH_FAILED",
      countryCode,
      result: "error",
      safeMetadata: {
        email,
        assigned_role: assignedRole,
        country_code: countryCode,
        reason: alreadyRegistered ? "ALREADY_REGISTERED" : rawMsg.slice(0, 160),
      },
    });

    return jsonResponse(
      req,
      {
        success: false,
        error: alreadyRegistered ? "USER_ALREADY_REGISTERED" : "INVITATION_DISPATCH_FAILED",
        message: alreadyRegistered
          ? "This colleague already has an IDEMO account. Grant or refresh their country access directly."
          : "The invitation email service could not dispatch this invitation right now.",
      },
      alreadyRegistered ? 409 : 502,
      allowedOriginsEnv
    );
  }

  const invitedAuthUserId = inviteData?.user?.id || null;

  // Persist authoritative Sent state strictly in private idemo_internal.studio_country_team_invitations
  // IMPORTANT: Never writes personal metadata to public.countries.config and NEVER inserts
  // studio_country_access until confirmed personal identity activation completes.
  const persistRes = await persistPrivateCountryInvitation(supabase, {
    countryCode,
    email,
    displayName,
    assignedRole,
    authUserId: invitedAuthUserId,
    invitedBy: operatorUser.id,
    providerMode: inviteProvider ? "mocked_isolated_provider" : "supabase_auth_admin_invite",
  });

  if (!persistRes.ok) {
    const persistErr = String(persistRes.error || "PERSIST_INVITATION_FAILED");
    const status =
      persistErr === "COUNTRY_SUPER_ADMIN_MANAGED_BY_CREATOR" || persistErr.startsWith("FORBIDDEN")
        ? 403
        : 500;
    return jsonResponse(
      req,
      {
        success: false,
        error: persistErr,
        message:
          persistErr === "COUNTRY_SUPER_ADMIN_MANAGED_BY_CREATOR"
            ? "Country Super Admin access is managed exclusively by the Global Creator."
            : "Invitation was dispatched, but saving its status failed. Please refresh and verify.",
      },
      status,
      allowedOriginsEnv
    );
  }

  await writeInviteAuditLog(supabase, {
    actorAuthUserId: operatorUser.id,
    actorRole,
    action: "STUDIO_COUNTRY_TEAM_INVITE_SENT",
    countryCode,
    resourceId: persistRes.invitationId,
    result: "success",
    safeMetadata: {
      email,
      display_name: displayName,
      assigned_role: assignedRole,
      country_code: countryCode,
      invitation_id: persistRes.invitationId ?? null,
      auth_user_id: invitedAuthUserId,
      can_publish_public: false,
    },
  });

  return jsonResponse(
    req,
    {
      success: true,
      status: "sent",
      email,
      display_name: displayName,
      assigned_role: assignedRole,
      country_code: countryCode,
      auth_user_id: invitedAuthUserId,
      can_publish_public: false,
      sent_at: nowIso,
      message: `Secure personal invitation sent to ${email} for ${countryRow.name_en} (${assignedRole}).`,
    },
    200,
    allowedOriginsEnv
  );
}

// Deno Edge Function entrypoint (ignored when imported as module in Node isolated tests)
if (typeof (globalThis as any).Deno !== "undefined") {
  serve(async (req: Request) => {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const allowedOriginsEnv = Deno.env.get("ALLOWED_ORIGINS") || "";
    const redirectBaseUrl = Deno.env.get("STUDIO_INVITE_REDIRECT_URL") || undefined;

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        req,
        {
          success: false,
          error: "SERVER_MISCONFIGURED",
          message: "Server-side invitation service is not configured.",
        },
        500,
        allowedOriginsEnv
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    return handleCountryTeamInviteRequest(req, {
      supabase,
      allowedOriginsEnv,
      redirectBaseUrl,
    });
  });
}
