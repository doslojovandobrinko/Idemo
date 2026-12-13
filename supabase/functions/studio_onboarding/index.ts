// IDEMO STUDIO SHARED INITIAL ONBOARDING & SUPER ADMIN APPROVAL EDGE FUNCTION (OPTION B)
// Target Platform: Supabase Edge Functions (Deno Runtime)
// Governance: Principles 29, 36 (SSOT), 38, 39 & SECURITY_MODEL.md
//
// Required Supabase Edge Function Secrets (unchanged):
//   - STUDIO_INITIAL_PASSWORD   (required: shared initial PIN/password — NEVER hardcoded)
//   - STUDIO_SHARED_USERNAME    (optional: defaults to "IDEMO", matched case-insensitively)
//   - SUPABASE_URL              (auto-injected by Supabase)
//   - SUPABASE_SERVICE_ROLE_KEY (auto-injected by Supabase)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const ALLOWED_CANONICAL_ROLES = new Set([
  "super_admin",
  "editorial_lead",
  "curator",
  "translator",
  "partner_manager",
  "release_manager",
]);

const ELIGIBLE_COUNTRY_STATUSES = ["LIVE", "STUDIO_DRAFT", "PLANNED"] as const;
const COUNTRY_CODE_REGEX = /^[A-Z]{2,8}$/;

const ALLOWED_STATUS_TRANSITIONS: Record<string, { expectedCurrentStatus: string; targetStatus: string }> = {
  approve: { expectedCurrentStatus: "pending_approval", targetStatus: "approved" },
  reject: { expectedCurrentStatus: "pending_approval", targetStatus: "rejected" },
  revoke: { expectedCurrentStatus: "approved", targetStatus: "revoked" },
};

const MAX_FAILED_ATTEMPTS = 6;
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const REVOKED_BAN_DURATION = "876000h"; // ~100 years (blocks JWT issuance at Auth layer)

interface EligibleCountryRow {
  code: string;
  name_en: string;
  public_launch_status: string;
}

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowedListRaw = (Deno.env.get("ALLOWED_ORIGINS") || "").trim();

  let allowOrigin = origin;
  if (allowedListRaw) {
    const allowed = allowedListRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    allowOrigin = allowed.includes(origin) ? origin : allowed[0] || "";
  }

  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  };

  if (allowOrigin) {
    headers["Access-Control-Allow-Origin"] = allowOrigin;
  }

  return headers;
}

function jsonResponse(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      "Content-Type": "application/json",
    },
  });
}

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}

/**
 * Constant-time string comparison via SHA-256 digests so timing side channels
 * cannot reveal PIN/password length or character prefix matches.
 */
async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= hashA[i] ^ hashB[i];
  }
  return diff === 0;
}

function getClientIpBucket(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  const firstIp = forwarded.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip")?.trim() || "unknown";
  return `ip:${firstIp.slice(0, 64)}`;
}

type RateLimitCheckResult =
  | { blocked: false; unavailable?: false }
  | { blocked: true; unavailable?: false; retryAfterSec: number }
  | { blocked: true; unavailable: true; message: string };

async function checkRateLimit(supabase: any, bucketKey: string): Promise<RateLimitCheckResult> {
  try {
    const { data, error } = await supabase
      .from("studio_onboarding_rate_limits")
      .select("failed_attempts, window_started_at, locked_until")
      .eq("bucket_key", bucketKey)
      .maybeSingle();

    if (error) {
      console.error("[STUDIO_ONBOARDING] Rate-limit query failed:", error.message || String(error));
      return {
        blocked: true,
        unavailable: true,
        message: "Rate-limit verification is currently unavailable. Please try again later.",
      };
    }

    if (!data) return { blocked: false };

    const now = Date.now();
    if (data.locked_until) {
      const lockMs = new Date(data.locked_until).getTime();
      if (!Number.isFinite(lockMs)) {
        console.error("[STUDIO_ONBOARDING] Invalid locked_until timestamp in studio_onboarding_rate_limits.");
        return {
          blocked: true,
          unavailable: true,
          message: "Rate-limit state could not be verified. Please try again later.",
        };
      }
      if (lockMs > now) {
        return { blocked: true, retryAfterSec: Math.ceil((lockMs - now) / 1000) };
      }
    }
    return { blocked: false };
  } catch (err: any) {
    console.error("[STUDIO_ONBOARDING] Rate-limit verification exception:", err?.message || String(err));
    return {
      blocked: true,
      unavailable: true,
      message: "Rate-limit verification failed securely. Please try again later.",
    };
  }
}

async function recordFailedAttempt(supabase: any, bucketKey: string): Promise<{ ok: boolean }> {
  try {
    const nowIso = new Date().toISOString();
    const now = Date.now();
    const { data, error: readErr } = await supabase
      .from("studio_onboarding_rate_limits")
      .select("failed_attempts, window_started_at")
      .eq("bucket_key", bucketKey)
      .maybeSingle();

    if (readErr) {
      console.error("[STUDIO_ONBOARDING] Failed to read rate-limit state:", readErr.message || String(readErr));
      return { ok: false };
    }

    let nextAttempts = 1;
    let windowStart = nowIso;

    if (data) {
      const prevWindow = new Date(data.window_started_at).getTime();
      if (Number.isFinite(prevWindow) && now - prevWindow <= RATE_WINDOW_MS) {
        nextAttempts = Number(data.failed_attempts || 0) + 1;
        windowStart = data.window_started_at;
      }
    }

    const lockedUntil =
      nextAttempts >= MAX_FAILED_ATTEMPTS ? new Date(now + LOCKOUT_MS).toISOString() : null;

    const { error: upsertErr } = await supabase.from("studio_onboarding_rate_limits").upsert(
      {
        bucket_key: bucketKey,
        failed_attempts: nextAttempts,
        window_started_at: windowStart,
        locked_until: lockedUntil,
        updated_at: nowIso,
      },
      { onConflict: "bucket_key" }
    );

    if (upsertErr) {
      console.error("[STUDIO_ONBOARDING] Failed to persist rate-limit state:", upsertErr.message || String(upsertErr));
      return { ok: false };
    }

    return { ok: true };
  } catch (err: any) {
    console.error("[STUDIO_ONBOARDING] Rate-limit persistence exception:", err?.message || String(err));
    return { ok: false };
  }
}

async function clearRateLimit(supabase: any, bucketKey: string): Promise<void> {
  try {
    const { error } = await supabase.from("studio_onboarding_rate_limits").delete().eq("bucket_key", bucketKey);
    if (error) {
      console.warn("[STUDIO_ONBOARDING] Failed to clear rate-limit bucket:", error.message || String(error));
    }
  } catch (err: any) {
    console.warn("[STUDIO_ONBOARDING] Rate-limit clear exception:", err?.message || String(err));
  }
}

/**
 * Loads all currently eligible countries directly from public.countries (SSOT).
 * Fails closed if the query errors or returns no eligible countries — never
 * falls back to any hardcoded country list.
 */
async function loadEligibleCountries(
  supabase: any
): Promise<{ ok: true; countries: EligibleCountryRow[] } | { ok: false; message: string }> {
  try {
    const { data, error } = await supabase
      .from("countries")
      .select("code, name_en, public_launch_status")
      .in("public_launch_status", [...ELIGIBLE_COUNTRY_STATUSES])
      .order("code", { ascending: true });

    if (error || !Array.isArray(data) || data.length === 0) {
      console.error("[STUDIO_ONBOARDING] Eligible countries query failed:", error?.message || "empty registry");
      return {
        ok: false,
        message: "Country registry could not be verified. Onboarding cannot proceed until public.countries is available.",
      };
    }

    const countries: EligibleCountryRow[] = [];
    for (const row of data) {
      const code = String(row.code || "").trim().toUpperCase();
      if (!COUNTRY_CODE_REGEX.test(code)) continue;
      countries.push({
        code,
        name_en: String(row.name_en || code),
        public_launch_status: String(row.public_launch_status || "STUDIO_DRAFT"),
      });
    }

    if (countries.length === 0) {
      return {
        ok: false,
        message: "No eligible countries are currently configured in public.countries.",
      };
    }

    return { ok: true, countries };
  } catch (err: any) {
    console.error("[STUDIO_ONBOARDING] Eligible countries lookup exception:", err?.message || String(err));
    return {
      ok: false,
      message: "Country registry lookup failed securely. Please try again later.",
    };
  }
}

function isCountryScopeAuthorized(
  countryCode: string,
  eligibleCountries: EligibleCountryRow[]
): boolean {
  const normalized = String(countryCode || "").trim().toUpperCase();
  if (normalized === "ALL") return true;
  if (!COUNTRY_CODE_REGEX.test(normalized)) return false;
  return eligibleCountries.some((c) => c.code === normalized);
}

async function writeAuditLog(
  supabase: any,
  params: {
    actorAuthUserId: string | null;
    actorRole: string;
    action: string;
    resourceId: string;
    result?: string;
    safeMetadata?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    const { error } = await supabase.from("audit_logs").insert({
      actor_auth_user_id: params.actorAuthUserId,
      actor_role: params.actorRole,
      action: params.action,
      resource_type: "studio_onboarding_request",
      resource_id: params.resourceId,
      result: params.result || "success",
      safe_metadata: params.safeMetadata || {},
    });
    if (error) {
      console.warn("[STUDIO_ONBOARDING] Audit log insert warning:", error.message || String(error));
    }
  } catch (err: any) {
    console.warn("[STUDIO_ONBOARDING] Audit log exception:", err?.message || String(err));
  }
}

async function deactivateOperatorCountryScopes(
  supabase: any,
  authUserId: string,
  nowIso: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const { error } = await supabase
      .from("studio_country_access")
      .update({ is_active: false, updated_at: nowIso })
      .eq("auth_user_id", authUserId);
    if (error) {
      return { ok: false, message: error.message || String(error) };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, message: err?.message || String(err) };
  }
}

async function rollbackFailedApproval(params: {
  supabase: any;
  authUserId: string;
  requestId: string;
  adminUserId: string;
  reqRow: any;
  nowIso: string;
  failedStep: string;
  needsScopeDeactivation: boolean;
  needsRequestRevert: boolean;
}): Promise<{ ok: boolean; failures: string[] }> {
  const {
    supabase,
    authUserId,
    requestId,
    adminUserId,
    reqRow,
    nowIso,
    failedStep,
    needsScopeDeactivation,
    needsRequestRevert,
  } = params;

  const failures: string[] = [];

  if (needsScopeDeactivation) {
    const scopeRes = await deactivateOperatorCountryScopes(supabase, authUserId, nowIso);
    if (!scopeRes.ok) {
      failures.push(`country_access_rollback: ${scopeRes.message}`);
    }
  }

  if (needsRequestRevert) {
    const revertPayload = {
      status: reqRow.status,
      assigned_role: reqRow.assigned_role ?? null,
      assigned_country_code: reqRow.assigned_country_code ?? null,
      can_publish_public: Boolean(reqRow.can_publish_public),
      reviewer_note: reqRow.reviewer_note ?? null,
      reviewed_by: reqRow.reviewed_by ?? null,
      reviewed_at: reqRow.reviewed_at ?? null,
      updated_at: new Date().toISOString(),
    };

    try {
      const { data: revertedRow, error: reqRollbackErr } = await supabase
        .from("studio_onboarding_requests")
        .update(revertPayload)
        .eq("id", requestId)
        .eq("status", "approved")
        .eq("updated_at", nowIso)
        .select("id")
        .maybeSingle();
      if (reqRollbackErr || !revertedRow) {
        failures.push(
          `onboarding_request_rollback: ${reqRollbackErr?.message || "conditional revert matched 0 rows"}`
        );
      }
    } catch (err: any) {
      failures.push(`onboarding_request_rollback: ${err?.message || String(err)}`);
    }
  }

  if (failures.length > 0) {
    console.error("[STUDIO_ONBOARDING] CRITICAL: Approval rollback failed:", {
      requestId,
      failedStep,
      failures,
    });
    await writeAuditLog(supabase, {
      actorAuthUserId: adminUserId,
      actorRole: "super_admin",
      action: "STUDIO_OPERATOR_APPROVAL_ROLLBACK_FAILED",
      resourceId: requestId,
      result: "error",
      safeMetadata: {
        operator_email: reqRow.email,
        failed_step: failedStep,
        rollback_failures: failures,
      },
    });
    return { ok: false, failures };
  }

  await writeAuditLog(supabase, {
    actorAuthUserId: adminUserId,
    actorRole: "super_admin",
    action: "STUDIO_OPERATOR_APPROVAL_ROLLED_BACK",
    resourceId: requestId,
    result: "error",
    safeMetadata: {
      operator_email: reqRow.email,
      failed_step: failedStep,
    },
  });
  return { ok: true, failures: [] };
}

function validatePersonalPassword(password: string, initialPassword: string): string | null {
  if (typeof password !== "string" || password.length < 12) {
    return "Personal password must be at least 12 characters long.";
  }
  if (password.length > 128) {
    return "Personal password must be 128 characters or fewer.";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Personal password must include both letters and numbers.";
  }
  if (password === initialPassword) {
    return "Personal password cannot be the same as the shared initial Studio PIN.";
  }
  return null;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 180;
}

async function requireSuperAdmin(req: Request, supabase: any): Promise<{ user: any } | { response: Response }> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return {
      response: jsonResponse(req, { success: false, error: "UNAUTHORIZED", message: "Authorization Bearer token is required." }, 401),
    };
  }

  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData?.user) {
    return {
      response: jsonResponse(req, { success: false, error: "UNAUTHORIZED", message: "Invalid or expired Studio session." }, 401),
    };
  }

  const rawRole = userData.user.app_metadata?.role;
  const roleStr = typeof rawRole === "string" ? rawRole.trim().toLowerCase() : "";
  if (roleStr !== "super_admin") {
    return {
      response: jsonResponse(
        req,
        { success: false, error: "FORBIDDEN", message: "Super Admin privileges are required to review Studio operator onboarding." },
        403
      ),
    };
  }

  return { user: userData.user };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        req,
        { success: false, error: "SERVER_MISCONFIGURED", message: "Supabase server environment is not configured." },
        500
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const url = new URL(req.url);
    const pathname = url.pathname.replace(/\/+$/, "");

    // =========================================================================
    // 1. POST /verify-shared-entry
    // Verifies the shared initial Studio username & PIN (all roles, reusable).
    // Never issues a Studio session — only unlocks the personal credential form
    // and returns dynamically queried eligible countries from public.countries.
    // =========================================================================
    if (pathname.endsWith("/verify-shared-entry") && req.method === "POST") {
      const configuredPassword = (Deno.env.get("STUDIO_INITIAL_PASSWORD") || "").trim();
      const configuredUsername = (Deno.env.get("STUDIO_SHARED_USERNAME") || "IDEMO").trim();

      if (!configuredPassword) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "STUDIO_ONBOARDING_NOT_CONFIGURED",
            message: "Shared Studio initial PIN is not configured in Supabase Secrets (STUDIO_INITIAL_PASSWORD).",
          },
          503
        );
      }

      const bucketKey = getClientIpBucket(req);
      const limitCheck = await checkRateLimit(supabase, bucketKey);
      if (limitCheck.unavailable) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "RATE_LIMIT_UNAVAILABLE",
            message: limitCheck.message,
          },
          503
        );
      }
      if (limitCheck.blocked) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "RATE_LIMITED",
            message: `Too many failed attempts. Try again in ${Math.ceil((limitCheck.retryAfterSec || 60) / 60)} minute(s).`,
          },
          429
        );
      }

      const body = await req.json().catch(() => ({}));
      const inputUsername = String(body.username || "").trim();
      const inputPassword = String(body.password || "");

      if (!inputUsername || !inputPassword) {
        return jsonResponse(
          req,
          { success: false, error: "MISSING_FIELDS", message: "Initial Studio Username and Initial Studio PIN are required." },
          400
        );
      }

      const usernameMatches = inputUsername.toUpperCase() === configuredUsername.toUpperCase();
      const passwordMatches = await constantTimeEqual(inputPassword, configuredPassword);

      if (!usernameMatches || !passwordMatches) {
        const recorded = await recordFailedAttempt(supabase, bucketKey);
        if (!recorded.ok) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "RATE_LIMIT_UNAVAILABLE",
              message: "Rate-limit verification is currently unavailable. Please try again later.",
            },
            503
          );
        }
        return jsonResponse(
          req,
          { success: false, error: "INVALID_INITIAL_CREDENTIALS", message: "Invalid initial Studio credentials." },
          401
        );
      }

      // Load eligible countries dynamically from public.countries (fail closed on lookup error)
      const countryLookup = await loadEligibleCountries(supabase);
      if (!countryLookup.ok) {
        return jsonResponse(
          req,
          { success: false, error: "COUNTRY_REGISTRY_UNAVAILABLE", message: countryLookup.message },
          503
        );
      }

      await clearRateLimit(supabase, bucketKey);
      return jsonResponse(req, {
        success: true,
        verified: true,
        shared_username: configuredUsername,
        eligible_countries: countryLookup.countries,
        message: "Initial credentials verified. Please set your personal Studio credentials.",
      });
    }

    // =========================================================================
    // 2. POST /claim-account
    // Re-verifies shared initial credentials, validates requested country
    // dynamically against public.countries, creates an individual Supabase Auth
    // account with email_confirm: false (requires email ownership verification)
    // and ZERO app_metadata.role until Super Admin explicitly approves.
    // =========================================================================
    if (pathname.endsWith("/claim-account") && req.method === "POST") {
      const configuredPassword = (Deno.env.get("STUDIO_INITIAL_PASSWORD") || "").trim();
      const configuredUsername = (Deno.env.get("STUDIO_SHARED_USERNAME") || "IDEMO").trim();

      if (!configuredPassword) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "STUDIO_ONBOARDING_NOT_CONFIGURED",
            message: "Shared Studio initial PIN is not configured in Supabase Secrets (STUDIO_INITIAL_PASSWORD).",
          },
          503
        );
      }

      const bucketKey = getClientIpBucket(req);
      const limitCheck = await checkRateLimit(supabase, bucketKey);
      if (limitCheck.unavailable) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "RATE_LIMIT_UNAVAILABLE",
            message: limitCheck.message,
          },
          503
        );
      }
      if (limitCheck.blocked) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "RATE_LIMITED",
            message: `Too many failed attempts. Try again in ${Math.ceil((limitCheck.retryAfterSec || 60) / 60)} minute(s).`,
          },
          429
        );
      }

      const body = await req.json().catch(() => ({}));
      const initialUsername = String(body.initial_username || "").trim();
      const initialPassword = String(body.initial_password || "");
      const fullName = String(body.full_name || "").trim();
      const personalEmail = String(body.personal_email || "").trim().toLowerCase();
      const newPassword = String(body.new_password || "");
      const confirmPassword = String(body.confirm_password || "");
      const requestedRole = String(body.requested_role || "").trim().toLowerCase();
      const requestedCountryCode = String(body.requested_country_code || "").trim().toUpperCase();

      const usernameMatches = initialUsername.toUpperCase() === configuredUsername.toUpperCase();
      const passwordMatches = await constantTimeEqual(initialPassword, configuredPassword);
      if (!usernameMatches || !passwordMatches) {
        const recorded = await recordFailedAttempt(supabase, bucketKey);
        if (!recorded.ok) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "RATE_LIMIT_UNAVAILABLE",
              message: "Rate-limit verification is currently unavailable. Please try again later.",
            },
            503
          );
        }
        return jsonResponse(
          req,
          { success: false, error: "INVALID_INITIAL_CREDENTIALS", message: "Initial Studio credentials are invalid or expired." },
          401
        );
      }

      if (fullName.length < 2 || fullName.length > 100) {
        return jsonResponse(
          req,
          { success: false, error: "INVALID_NAME", message: "Full name must be between 2 and 100 characters." },
          400
        );
      }
      if (!isValidEmail(personalEmail)) {
        return jsonResponse(
          req,
          { success: false, error: "INVALID_EMAIL", message: "Please provide a valid personal email address." },
          400
        );
      }
      if (newPassword !== confirmPassword) {
        return jsonResponse(
          req,
          { success: false, error: "PASSWORD_MISMATCH", message: "Personal password and confirmation do not match." },
          400
        );
      }
      const passwordValidationError = validatePersonalPassword(newPassword, configuredPassword);
      if (passwordValidationError) {
        return jsonResponse(
          req,
          { success: false, error: "WEAK_PASSWORD", message: passwordValidationError },
          400
        );
      }
      if (!ALLOWED_CANONICAL_ROLES.has(requestedRole)) {
        return jsonResponse(
          req,
          { success: false, error: "INVALID_ROLE", message: "Requested Studio role is not recognized." },
          400
        );
      }

      // Dynamic country validation against public.countries (fail closed on lookup error)
      const countryLookup = await loadEligibleCountries(supabase);
      if (!countryLookup.ok) {
        return jsonResponse(
          req,
          { success: false, error: "COUNTRY_REGISTRY_UNAVAILABLE", message: countryLookup.message },
          503
        );
      }
      if (!isCountryScopeAuthorized(requestedCountryCode, countryLookup.countries)) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "INVALID_COUNTRY",
            message: "Requested country is invalid or not currently eligible in public.countries.",
          },
          400
        );
      }

      // Check whether email already has an onboarding request
      const { data: existingReq } = await supabase
        .from("studio_onboarding_requests")
        .select("id, status")
        .eq("email", personalEmail)
        .maybeSingle();

      if (existingReq) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "ACCOUNT_ALREADY_EXISTS",
            message:
              existingReq.status === "pending_approval"
                ? "An onboarding request for this email is already pending verification and Super Admin approval."
                : "An account for this email already exists. Please sign in with your personal credentials or contact Super Admin.",
          },
          409
        );
      }

      // Create individual Supabase Auth user with:
      //   1. email_confirm: false (proves inbox ownership via verification link)
      //   2. ZERO app_metadata.role (zero self-escalation; blocks all Studio backend access)
      const { data: createdUserData, error: createUserErr } = await supabase.auth.admin.createUser({
        email: personalEmail,
        password: newPassword,
        email_confirm: false,
        user_metadata: {
          name: fullName,
          full_name: fullName,
        },
        app_metadata: {
          studio_status: "pending_approval",
          requested_role: requestedRole,
          requested_country_code: requestedCountryCode,
          claimed_via: "shared_studio_onboarding_v1",
        },
      });

      if (createUserErr || !createdUserData?.user) {
        const msg = createUserErr?.message || "Failed to create personal Studio account.";
        const isDuplicate = /already|registered|exists/i.test(msg);
        return jsonResponse(
          req,
          {
            success: false,
            error: isDuplicate ? "ACCOUNT_ALREADY_EXISTS" : "CREATE_USER_FAILED",
            message: isDuplicate
              ? "An account with this email already exists. Sign in with your personal credentials or contact Super Admin."
              : "Could not create personal Studio account.",
          },
          isDuplicate ? 409 : 400
        );
      }

      const newUserId = createdUserData.user.id;

      const { data: insertedRequest, error: insertErr } = await supabase
        .from("studio_onboarding_requests")
        .insert({
          auth_user_id: newUserId,
          email: personalEmail,
          full_name: fullName,
          requested_role: requestedRole,
          requested_country_code: requestedCountryCode,
          status: "pending_approval",
        })
        .select("*")
        .single();

      if (insertErr) {
        // Roll back the orphaned auth user so partial state never remains
        await supabase.auth.admin.deleteUser(newUserId).catch(() => {});
        console.error("[STUDIO_ONBOARDING] Failed to insert onboarding request:", insertErr.message);
        return jsonResponse(
          req,
          { success: false, error: "DATABASE_ERROR", message: "Could not save onboarding request." },
          500
        );
      }

      // Trigger Supabase email ownership verification link
      let emailVerificationSent = false;
      try {
        const origin = req.headers.get("origin") || undefined;
        const { error: resendErr } = await supabase.auth.resend({
          type: "signup",
          email: personalEmail,
          options: origin ? { emailRedirectTo: origin } : undefined,
        });
        emailVerificationSent = !resendErr;
        if (resendErr) {
          console.warn("[STUDIO_ONBOARDING] Email verification resend warning:", resendErr.message);
        }
      } catch (resendEx: any) {
        console.warn("[STUDIO_ONBOARDING] Email verification resend exception:", resendEx?.message || String(resendEx));
      }

      await clearRateLimit(supabase, bucketKey);

      await writeAuditLog(supabase, {
        actorAuthUserId: newUserId,
        actorRole: "studio_onboarding_applicant",
        action: "STUDIO_ONBOARDING_CLAIMED",
        resourceId: insertedRequest.id,
        safeMetadata: {
          email: personalEmail,
          requested_role: requestedRole,
          requested_country_code: requestedCountryCode,
          email_verification_sent: emailVerificationSent,
        },
      });

      return jsonResponse(req, {
        success: true,
        status: "pending_approval",
        request_id: insertedRequest.id,
        email: personalEmail,
        requested_role: requestedRole,
        requested_country_code: requestedCountryCode,
        email_verification_required: true,
        email_verification_sent: emailVerificationSent,
        message: emailVerificationSent
          ? "Personal Studio credentials saved. Please click the verification link sent to your email, then wait for Super Admin approval."
          : "Personal Studio credentials saved. Complete email verification before Super Admin approval.",
      });
    }

    // =========================================================================
    // 3. GET /pending-requests (Super Admin ONLY)
    // Returns onboarding queue enriched with live email_verified status plus
    // dynamically queried eligible countries from public.countries.
    // =========================================================================
    if (pathname.endsWith("/pending-requests") && req.method === "GET") {
      const authResult = await requireSuperAdmin(req, supabase);
      if ("response" in authResult) return authResult.response;

      const countryLookup = await loadEligibleCountries(supabase);
      if (!countryLookup.ok) {
        return jsonResponse(
          req,
          { success: false, error: "COUNTRY_REGISTRY_UNAVAILABLE", message: countryLookup.message },
          503
        );
      }

      const { data: rows, error: listErr } = await supabase
        .from("studio_onboarding_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (listErr) {
        console.error("[STUDIO_ONBOARDING] Failed to list onboarding requests:", listErr.message);
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Could not load onboarding requests." }, 500);
      }

      const enriched = await Promise.all(
        (rows || []).map(async (row: any) => {
          if (row.status !== "pending_approval") {
            return { ...row, email_verified: true };
          }
          try {
            const { data: userRes } = await supabase.auth.admin.getUserById(row.auth_user_id);
            return {
              ...row,
              email_verified: Boolean(userRes?.user?.email_confirmed_at),
              email_confirmed_at: userRes?.user?.email_confirmed_at || null,
            };
          } catch {
            return { ...row, email_verified: false, email_confirmed_at: null };
          }
        })
      );

      return jsonResponse(req, {
        success: true,
        requests: enriched,
        eligible_countries: countryLookup.countries,
      });
    }

    // =========================================================================
    // 4. POST /review-request (Super Admin ONLY)
    // Approves (after verifying email ownership & validating country against
    // public.countries), rejects, or revokes a Studio operator account.
    // Prevents self-approval, self-revocation, and self-modification.
    // Never modifies existing non-onboarded Super Admin accounts.
    // =========================================================================
    if (pathname.endsWith("/review-request") && req.method === "POST") {
      const authResult = await requireSuperAdmin(req, supabase);
      if ("response" in authResult) return authResult.response;
      const adminUser = authResult.user;

      const body = await req.json().catch(() => ({}));
      const requestId = String(body.request_id || "").trim();
      const decision = String(body.decision || "").trim().toLowerCase();
      const reviewerNote = typeof body.reviewer_note === "string" ? body.reviewer_note.trim().slice(0, 500) : null;
      const canPublishPublic = Boolean(body.can_publish_public);

      if (!requestId || !["approve", "reject", "revoke"].includes(decision)) {
        return jsonResponse(
          req,
          { success: false, error: "INVALID_INPUT", message: "request_id and decision ('approve' | 'reject' | 'revoke') are required." },
          400
        );
      }

      const { data: reqRow, error: fetchErr } = await supabase
        .from("studio_onboarding_requests")
        .select("*")
        .eq("id", requestId)
        .maybeSingle();

      if (fetchErr || !reqRow) {
        return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Onboarding request not found." }, 404);
      }

      // Self-action protection: prevent self-approval, self-revocation, and self-modification
      if (reqRow.auth_user_id === adminUser.id) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "SELF_REVIEW_FORBIDDEN",
            message: "Administrators cannot approve, reject, revoke, or modify their own account through onboarding review.",
          },
          403
        );
      }

      // Fetch target Auth account to verify email ownership and protect pre-existing Super Admin accounts
      const { data: targetUserRes, error: targetUserErr } = await supabase.auth.admin.getUserById(reqRow.auth_user_id);
      if (targetUserErr || !targetUserRes?.user) {
        return jsonResponse(req, { success: false, error: "TARGET_USER_NOT_FOUND", message: "Associated operator account was not found." }, 404);
      }
      const targetUser = targetUserRes.user;

      // Protect any pre-existing Super Admin account that did not originate from onboarding
      if (
        targetUser.app_metadata?.role === "super_admin" &&
        targetUser.app_metadata?.claimed_via !== "shared_studio_onboarding_v1"
      ) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "PROTECTED_ACCOUNT",
            message: "Pre-existing Super Admin accounts cannot be modified through onboarding review operations.",
          },
          403
        );
      }

      // Explicit server-side status transition validation BEFORE modifying
      // Auth roles or country permissions:
      //   - pending_approval -> approved
      //   - pending_approval -> rejected
      //   - approved         -> revoked
      // Revoked accounts cannot be approved via ordinary onboarding review.
      const transitionRule = ALLOWED_STATUS_TRANSITIONS[decision];
      const currentStatus = String(reqRow.status || "").trim().toLowerCase();
      if (!transitionRule || currentStatus !== transitionRule.expectedCurrentStatus) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "INVALID_STATUS_TRANSITION",
            message:
              currentStatus === "revoked" && decision === "approve"
                ? "Revoked accounts cannot be approved through standard onboarding review. Reactivation requires a separate, explicitly authorized administrative action."
                : `Invalid, duplicate, or stale status transition: cannot '${decision}' an onboarding request currently in '${currentStatus || "unknown"}' status.`,
          },
          409
        );
      }

      const nowIso = new Date().toISOString();

      if (decision === "approve") {
        // Require independent email ownership confirmation before granting operational role
        if (!targetUser.email_confirmed_at) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "EMAIL_NOT_VERIFIED",
              message: "Operator has not verified ownership of their email address yet. Approval is blocked until email confirmation is complete.",
            },
            400
          );
        }

        const assignedRole = String(body.assigned_role || reqRow.requested_role || "").trim().toLowerCase();
        const assignedCountryCode = String(body.assigned_country_code || reqRow.requested_country_code || "")
          .trim()
          .toUpperCase();

        if (!ALLOWED_CANONICAL_ROLES.has(assignedRole)) {
          return jsonResponse(req, { success: false, error: "INVALID_ROLE", message: "Invalid assigned Studio role." }, 400);
        }

        // Dynamic country validation against public.countries (fail closed on lookup error)
        const countryLookup = await loadEligibleCountries(supabase);
        if (!countryLookup.ok) {
          return jsonResponse(
            req,
            { success: false, error: "COUNTRY_REGISTRY_UNAVAILABLE", message: countryLookup.message },
            503
          );
        }
        if (!isCountryScopeAuthorized(assignedCountryCode, countryLookup.countries)) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "INVALID_COUNTRY",
              message: "Assigned country is invalid or inactive in public.countries.",
            },
            400
          );
        }

        // 1. Atomically claim the pending_approval -> approved transition via conditional DB update
        //    BEFORE modifying country permissions or Auth roles. Concurrent or stale decisions
        //    match 0 rows and fail immediately with HTTP 409 without touching permissions or Auth.
        let updatedRow: any = null;
        let claimErrMessage: string | null = null;
        try {
          let claimQuery = supabase
            .from("studio_onboarding_requests")
            .update({
              status: "approved",
              assigned_role: assignedRole,
              assigned_country_code: assignedCountryCode,
              can_publish_public: canPublishPublic,
              reviewer_note: reviewerNote,
              reviewed_by: adminUser.id,
              reviewed_at: nowIso,
              updated_at: nowIso,
            })
            .eq("id", requestId)
            .eq("status", "pending_approval");
          if (reqRow.updated_at) {
            claimQuery = claimQuery.eq("updated_at", reqRow.updated_at);
          }
          const { data, error: updErr } = await claimQuery.select("*").maybeSingle();
          if (updErr) {
            claimErrMessage = updErr.message || String(updErr);
          } else {
            updatedRow = data;
          }
        } catch (err: any) {
          claimErrMessage = err?.message || String(err);
        }

        if (claimErrMessage) {
          console.error("[STUDIO_ONBOARDING] Failed to claim onboarding approval transition:", claimErrMessage);
          return jsonResponse(
            req,
            {
              success: false,
              error: "DATABASE_ERROR",
              message: "Could not claim approval transition. No country permissions or Auth roles were modified.",
            },
            500
          );
        }

        if (!updatedRow) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "STALE_STATUS_TRANSITION",
              message: "Onboarding request status changed concurrently or was already decided. Reload and review the latest state.",
            },
            409
          );
        }

        // 2. Deactivate any previous country scopes BEFORE granting new ones.
        //    If clearing previous scopes fails, stop immediately, roll back the
        //    claimed onboarding status, and grant zero permissions or Auth roles.
        const resetScopeRes = await deactivateOperatorCountryScopes(supabase, reqRow.auth_user_id, nowIso);
        if (!resetScopeRes.ok) {
          console.error("[STUDIO_ONBOARDING] Failed to reset studio_country_access:", resetScopeRes.message);
          const rollback = await rollbackFailedApproval({
            supabase,
            authUserId: reqRow.auth_user_id,
            requestId,
            adminUserId: adminUser.id,
            reqRow,
            nowIso,
            failedStep: "country_scope_reset",
            needsScopeDeactivation: false,
            needsRequestRevert: true,
          });
          if (!rollback.ok) {
            return jsonResponse(
              req,
              {
                success: false,
                error: "APPROVAL_ROLLBACK_FAILED",
                message: "Could not reset existing country permissions and automatic rollback of approval status failed. Super Admin verification required.",
              },
              500
            );
          }
          return jsonResponse(
            req,
            {
              success: false,
              error: "COUNTRY_SCOPE_RESET_FAILED",
              message: "Could not reset existing country permissions. Approval was aborted before granting access.",
            },
            500
          );
        }

        // 3. Materialize explicit country access rows in public.studio_country_access
        //    for non-super_admin roles BEFORE activating the Auth role. Adding future
        //    countries later will NEVER silently expand an existing operator's privileges.
        const grantedCountryScopes = assignedRole !== "super_admin";
        if (grantedCountryScopes) {
          const targetCountries =
            assignedCountryCode === "ALL"
              ? countryLookup.countries.map((c) => c.code)
              : [assignedCountryCode];

          for (const countryCode of targetCountries) {
            let scopeErrMessage: string | null = null;
            try {
              const { error: scopeErr } = await supabase.from("studio_country_access").upsert(
                {
                  auth_user_id: reqRow.auth_user_id,
                  country_code: countryCode,
                  assigned_role: assignedRole,
                  can_publish_public: canPublishPublic,
                  is_active: true,
                  granted_by: adminUser.id,
                  notes: reviewerNote || `Approved via Studio Onboarding (${assignedRole})`,
                  updated_at: nowIso,
                },
                { onConflict: "auth_user_id,country_code" }
              );
              if (scopeErr) {
                scopeErrMessage = scopeErr.message || String(scopeErr);
              }
            } catch (err: any) {
              scopeErrMessage = err?.message || String(err);
            }

            if (scopeErrMessage) {
              console.error("[STUDIO_ONBOARDING] studio_country_access upsert failed:", scopeErrMessage);
              const rollback = await rollbackFailedApproval({
                supabase,
                authUserId: reqRow.auth_user_id,
                requestId,
                adminUserId: adminUser.id,
                reqRow,
                nowIso,
                failedStep: `country_scope_upsert:${countryCode}`,
                needsScopeDeactivation: true,
                needsRequestRevert: true,
              });
              if (!rollback.ok) {
                return jsonResponse(
                  req,
                  {
                    success: false,
                    error: "APPROVAL_ROLLBACK_FAILED",
                    message: "Country permission assignment failed and automatic rollback could not be fully confirmed. Super Admin verification required.",
                  },
                  500
                );
              }
              return jsonResponse(
                req,
                {
                  success: false,
                  error: "COUNTRY_SCOPE_ASSIGNMENT_FAILED",
                  message: "Could not assign operator country scope. No operational role or country permissions were left active.",
                },
                500
              );
            }
          }
        }

        // 4. Grant authoritative app_metadata.role in Supabase Auth and lift any prior ban LAST.
        let authUpdErrMessage: string | null = null;
        try {
          const { error: authUpdErr } = await supabase.auth.admin.updateUserById(reqRow.auth_user_id, {
            ban_duration: "none",
            app_metadata: {
              role: assignedRole,
              studio_status: "approved",
              requested_role: reqRow.requested_role,
              assigned_country_code: assignedCountryCode,
              claimed_via: "shared_studio_onboarding_v1",
              approved_by: adminUser.id,
              approved_at: nowIso,
            },
          });
          if (authUpdErr) {
            authUpdErrMessage = authUpdErr.message || String(authUpdErr);
          }
        } catch (err: any) {
          authUpdErrMessage = err?.message || String(err);
        }

        if (authUpdErrMessage) {
          console.error("[STUDIO_ONBOARDING] Auth role update failed:", authUpdErrMessage);
          const rollback = await rollbackFailedApproval({
            supabase,
            authUserId: reqRow.auth_user_id,
            requestId,
            adminUserId: adminUser.id,
            reqRow,
            nowIso,
            failedStep: "auth_role_grant",
            needsScopeDeactivation: grantedCountryScopes,
            needsRequestRevert: true,
          });
          if (!rollback.ok) {
            return jsonResponse(
              req,
              {
                success: false,
                error: "APPROVAL_ROLLBACK_FAILED",
                message: "Could not activate operator role and automatic rollback of approval records failed. Super Admin verification required.",
              },
              500
            );
          }
          return jsonResponse(
            req,
            {
              success: false,
              error: "AUTH_UPDATE_FAILED",
              message: "Could not activate operator role. Approval status and country permissions were rolled back.",
            },
            500
          );
        }

        await writeAuditLog(supabase, {
          actorAuthUserId: adminUser.id,
          actorRole: "super_admin",
          action: "STUDIO_OPERATOR_APPROVED",
          resourceId: requestId,
          safeMetadata: {
            operator_email: reqRow.email,
            assigned_role: assignedRole,
            assigned_country_code: assignedCountryCode,
            can_publish_public: canPublishPublic,
          },
        });

        return jsonResponse(req, {
          success: true,
          request: { ...updatedRow, email_verified: true },
          message: `${reqRow.full_name} approved as ${assignedRole} (${assignedCountryCode}).`,
        });
      }

      // Reject (pending_approval -> rejected) or Revoke (approved -> revoked):
      // 1. Atomically claim the status transition via conditional DB update FIRST so
      //    stale or concurrent decisions fail with HTTP 409 before modifying Auth or scopes.
      const nextStatus = transitionRule.targetStatus;
      let updatedRow: any = null;
      let revokeReqErrMessage: string | null = null;
      try {
        let transitionQuery = supabase
          .from("studio_onboarding_requests")
          .update({
            status: nextStatus,
            reviewer_note: reviewerNote,
            reviewed_by: adminUser.id,
            reviewed_at: nowIso,
            updated_at: nowIso,
          })
          .eq("id", requestId)
          .eq("status", transitionRule.expectedCurrentStatus);
        if (reqRow.updated_at) {
          transitionQuery = transitionQuery.eq("updated_at", reqRow.updated_at);
        }
        const { data, error: updErr } = await transitionQuery.select("*").maybeSingle();
        if (updErr) {
          revokeReqErrMessage = updErr.message || String(updErr);
        } else {
          updatedRow = data;
        }
      } catch (err: any) {
        revokeReqErrMessage = err?.message || String(err);
      }

      if (revokeReqErrMessage) {
        console.error("[STUDIO_ONBOARDING] Failed to claim revoke/reject transition:", revokeReqErrMessage);
        return jsonResponse(
          req,
          {
            success: false,
            error: "DATABASE_ERROR",
            message: "Could not claim onboarding status transition. No Auth roles or country permissions were modified.",
          },
          500
        );
      }

      if (!updatedRow) {
        return jsonResponse(
          req,
          {
            success: false,
            error: "STALE_STATUS_TRANSITION",
            message: "Onboarding request status changed concurrently or was already decided. Reload and review the latest state.",
          },
          409
        );
      }

      // 2. Strip app_metadata.role and ban account at Auth layer.
      //    If Auth fails, revert Step 1 conditionally so status never claims revoked/rejected
      //    while Auth remains active.
      let stripErrMessage: string | null = null;
      try {
        const { error: stripErr } = await supabase.auth.admin.updateUserById(reqRow.auth_user_id, {
          ban_duration: REVOKED_BAN_DURATION,
          app_metadata: {
            role: null,
            studio_status: nextStatus,
            claimed_via: "shared_studio_onboarding_v1",
            reviewed_by: adminUser.id,
            reviewed_at: nowIso,
          },
        });
        if (stripErr) {
          stripErrMessage = stripErr.message || String(stripErr);
        }
      } catch (err: any) {
        stripErrMessage = err?.message || String(err);
      }

      if (stripErrMessage) {
        console.error("[STUDIO_ONBOARDING] Auth revoke/reject failed:", stripErrMessage);
        let revertFailedReason: string | null = null;
        try {
          const { data: revertedRow, error: revertErr } = await supabase
            .from("studio_onboarding_requests")
            .update({
              status: reqRow.status,
              reviewer_note: reqRow.reviewer_note ?? null,
              reviewed_by: reqRow.reviewed_by ?? null,
              reviewed_at: reqRow.reviewed_at ?? null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", requestId)
            .eq("status", nextStatus)
            .eq("updated_at", nowIso)
            .select("id")
            .maybeSingle();
          if (revertErr || !revertedRow) {
            revertFailedReason = revertErr?.message || "conditional revert matched 0 rows";
          }
        } catch (err: any) {
          revertFailedReason = err?.message || String(err);
        }

        if (revertFailedReason) {
          console.error("[STUDIO_ONBOARDING] CRITICAL: Revocation status rollback failed:", revertFailedReason);
          await writeAuditLog(supabase, {
            actorAuthUserId: adminUser.id,
            actorRole: "super_admin",
            action: "STUDIO_OPERATOR_REVOCATION_INCOMPLETE",
            resourceId: requestId,
            result: "error",
            safeMetadata: {
              operator_email: reqRow.email,
              decision,
              failed_step: "auth_revoke_and_status_rollback",
              auth_revoked: false,
              country_access_deactivated: false,
              request_status_reverted: false,
              error_message: stripErrMessage,
              rollback_error: revertFailedReason,
            },
          });
          return jsonResponse(
            req,
            {
              success: false,
              error: "REVOCATION_INCOMPLETE",
              message: "Could not revoke operator Auth access and automatic rollback of onboarding status failed. Super Admin verification required.",
            },
            500
          );
        }

        await writeAuditLog(supabase, {
          actorAuthUserId: adminUser.id,
          actorRole: "super_admin",
          action: "STUDIO_OPERATOR_REVOCATION_ROLLED_BACK",
          resourceId: requestId,
          result: "error",
          safeMetadata: {
            operator_email: reqRow.email,
            decision,
            failed_step: "auth_revoke",
          },
        });
        return jsonResponse(
          req,
          {
            success: false,
            error: "AUTH_UPDATE_FAILED",
            message: "Could not revoke operator access. Onboarding status was rolled back so you can retry.",
          },
          500
        );
      }

      // 3. Deactivate all country scopes and verify completion.
      //    Auth is already stripped & banned (fail-closed) and request is marked revoked/rejected
      //    so the operator holds zero operational access even if scope deactivation requires cleanup.
      const revokeScopeRes = await deactivateOperatorCountryScopes(supabase, reqRow.auth_user_id, nowIso);
      if (!revokeScopeRes.ok) {
        console.error("[STUDIO_ONBOARDING] CRITICAL: Revocation country scope deactivation failed:", revokeScopeRes.message);
        await writeAuditLog(supabase, {
          actorAuthUserId: adminUser.id,
          actorRole: "super_admin",
          action: "STUDIO_OPERATOR_REVOCATION_INCOMPLETE",
          resourceId: requestId,
          result: "error",
          safeMetadata: {
            operator_email: reqRow.email,
            decision,
            failed_step: "country_access_deactivation",
            auth_revoked: true,
            country_access_deactivated: false,
            request_status_updated: true,
            error_message: revokeScopeRes.message,
          },
        });
        return jsonResponse(
          req,
          {
            success: false,
            error: "REVOCATION_INCOMPLETE",
            message: "Operator Auth access was locked and status was updated, but country permissions could not be deactivated. Super Admin cleanup is required.",
          },
          500
        );
      }

      await writeAuditLog(supabase, {
        actorAuthUserId: adminUser.id,
        actorRole: "super_admin",
        action: decision === "reject" ? "STUDIO_OPERATOR_REJECTED" : "STUDIO_OPERATOR_REVOKED",
        resourceId: requestId,
        safeMetadata: {
          operator_email: reqRow.email,
          reviewer_note: reviewerNote,
        },
      });

      return jsonResponse(req, {
        success: true,
        request: updatedRow,
        message: `${reqRow.full_name} access ${nextStatus}.`,
      });
    }

    return jsonResponse(req, { success: false, error: "NOT_FOUND", message: `Endpoint '${pathname}' not found.` }, 404);
  } catch (err: any) {
    console.error("[STUDIO_ONBOARDING] Unhandled exception:", err?.message || String(err));
    return jsonResponse(
      req,
      { success: false, error: "SERVER_ERROR", message: "Internal server error." },
      500
    );
  }
});
