// IDEMO PARTNER AUTHENTICATION & OPPORTUNITY RESOLUTION EDGE FUNCTION
// Target Platform: Supabase Edge Functions (Deno Runtime)
// Version: v1.0.0 (Slice 6 Implementation)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

// Governance 1.3 authoritative Studio roles (strictly DB-backed via idemo_get_my_studio_country_scope)
const STUDIO_READ_ROLES = new Set([
  "country_super_admin",
  "editorial_lead",
  "partner_manager",
  "curator",
]);

const STUDIO_MUTATION_ROLES = new Set([
  "country_super_admin",
  "editorial_lead",
  "partner_manager",
]);

// Governance 1.3 conservative role scope for manual Studio partner provisioning:
// Creator, Global Super Admin, or target Country Super Admin ONLY.
const STUDIO_PROVISION_ROLES = new Set([
  "country_super_admin",
]);

const STUDIO_COUNTRY_CODE_REGEX = /^[A-Z]{2,8}$/;

interface StudioCountryGrant {
  countryCode: string;
  assignedRole: string;
  isCountrySuperAdmin: boolean;
  isTestCountry: boolean;
  publicLaunchStatus: string;
  canActivateCountry: boolean;
}

interface AuthoritativeStudioIdentity {
  userId: string;
  email: string | null;
  isCreator: boolean;
  isGlobalSuperAdmin: boolean;
  isGlobalOperator: boolean;
  countryGrants: Map<string, StudioCountryGrant>;
  userSupabase: any;
}

function normalizeCountryCodeStrict(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cc = value.trim().toUpperCase();
  if (!STUDIO_COUNTRY_CODE_REGEX.test(cc)) return null;
  return cc;
}

function isPartnerStudioVerified(status: unknown): boolean {
  if (typeof status !== "string") return false;
  const normalized = status.trim().toLowerCase();
  return normalized === "verified" || normalized === "approved" || normalized === "public contact verified";
}

function isAuthUserAccountActive(user: any): boolean {
  if (!user || typeof user.id !== "string" || !user.id.trim()) return false;
  if (user.deleted_at) return false;
  if (Object.prototype.hasOwnProperty.call(user, "email_confirmed_at") && !user.email_confirmed_at) {
    return false;
  }
  if (user.banned_until) {
    const bannedTs = Date.parse(String(user.banned_until));
    if (Number.isFinite(bannedTs) && bannedTs > Date.now()) {
      return false;
    }
  }
  return true;
}

async function verifyAuthoritativeStudioAdmin(
  req: Request,
  supabase: any,
  deps?: PartnerResolutionDeps
): Promise<{ ok: true; identity: AuthoritativeStudioIdentity } | { ok: false; response: Response }> {
  if (req.headers.has("x-partner-session")) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "FORBIDDEN",
          message: "Partner sessions are not authorized to access Studio administrative routes.",
        },
        403,
        NO_STORE_HEADERS
      ),
    };
  }

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Studio/admin authentication token is required in Authorization header.",
        },
        401,
        NO_STORE_HEADERS
      ),
    };
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Studio/admin authentication token is required.",
        },
        401,
        NO_STORE_HEADERS
      ),
    };
  }

  let authResult: any;
  try {
    authResult = await supabase.auth.getUser(token);
  } catch {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "AUTH_BACKEND_UNAVAILABLE",
          message: "Studio authentication service is temporarily unavailable.",
        },
        503,
        NO_STORE_HEADERS
      ),
    };
  }

  const user = authResult?.data?.user;
  if (authResult?.error || !user || typeof user.id !== "string" || !user.id.trim()) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Invalid or expired Studio/admin authentication session.",
        },
        401,
        NO_STORE_HEADERS
      ),
    };
  }

  if (!isAuthUserAccountActive(user)) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "FORBIDDEN",
          message: "Studio account is inactive, unconfirmed, or suspended.",
        },
        403,
        NO_STORE_HEADERS
      ),
    };
  }

  const supabaseUrl = deps?.supabaseUrl ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_URL") || "" : "");
  const anonKey = deps?.supabaseAnonKey ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_ANON_KEY") || "" : "");

  let userSupabase: any;
  if (deps?.createUserClient) {
    userSupabase = deps.createUserClient(token);
  } else {
    if (!supabaseUrl || !anonKey) {
      return {
        ok: false,
        response: jsonResponseWithHeaders(
          {
            success: false,
            error: "AUTH_CONFIG_ERROR",
            message: "Authoritative Studio identity verification is not configured.",
          },
          503,
          NO_STORE_HEADERS
        ),
      };
    }
    userSupabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  let scopeRes: any;
  try {
    scopeRes = await userSupabase.rpc("idemo_get_my_studio_country_scope", {});
  } catch {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "AUTH_AUTHORITY_UNAVAILABLE",
          message: "Authoritative Studio identity service is temporarily unavailable.",
        },
        503,
        NO_STORE_HEADERS
      ),
    };
  }

  if (scopeRes?.error) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "AUTH_AUTHORITY_UNAVAILABLE",
          message: "Unable to verify authoritative Studio permissions.",
        },
        503,
        NO_STORE_HEADERS
      ),
    };
  }

  const scopeData = scopeRes?.data;
  if (!isPlainObject(scopeData) || typeof scopeData.authenticated !== "boolean") {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "INVALID_AUTHORITY_RESPONSE",
          message: "Unexpected Studio authority response.",
        },
        502,
        NO_STORE_HEADERS
      ),
    };
  }

  if (scopeData.authenticated !== true) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Studio session could not be authenticated.",
        },
        401,
        NO_STORE_HEADERS
      ),
    };
  }

  const isCreator = scopeData.is_creator === true;
  const isGlobalSuperAdmin = scopeData.is_super_admin === true;
  const isGlobalOperator = isCreator || isGlobalSuperAdmin;
  const countryGrants = new Map<string, StudioCountryGrant>();

  if (Array.isArray(scopeData.allowed_countries)) {
    for (const entry of scopeData.allowed_countries) {
      if (!isPlainObject(entry)) continue;
      const cc = normalizeCountryCodeStrict(entry.country_code);
      const role = typeof entry.assigned_role === "string" ? entry.assigned_role.trim().toLowerCase() : "";
      if (!cc || !role) continue;
      countryGrants.set(cc, {
        countryCode: cc,
        assignedRole: role,
        isCountrySuperAdmin: entry.is_country_super_admin === true || role === "country_super_admin",
        isTestCountry: entry.is_test_country === true,
        publicLaunchStatus: typeof entry.public_launch_status === "string"
          ? entry.public_launch_status.trim().toUpperCase()
          : "",
        canActivateCountry: entry.can_activate_country === true,
      });
    }
  }

  return {
    ok: true,
    identity: {
      userId: user.id,
      email: typeof user.email === "string" ? user.email : null,
      isCreator,
      isGlobalSuperAdmin,
      isGlobalOperator,
      countryGrants,
      userSupabase,
    },
  };
}

function getAuthorizedStudioCountries(
  identity: AuthoritativeStudioIdentity,
  allowedRoles: Set<string>
): string[] {
  const result: string[] = [];
  for (const [cc, grant] of identity.countryGrants.entries()) {
    if (allowedRoles.has(grant.assignedRole)) {
      result.push(cc);
    }
  }
  return result;
}

function hasStudioAuthorityForCountry(
  identity: AuthoritativeStudioIdentity,
  targetCountryCode: string | null | undefined,
  allowedRoles: Set<string>
): boolean {
  const cc = normalizeCountryCodeStrict(targetCountryCode);
  if (!cc) return false;
  if (identity.isGlobalOperator) return true;
  const grant = identity.countryGrants.get(cc);
  if (!grant) return false;
  return allowedRoles.has(grant.assignedRole);
}

async function assertPartnerWithinStudioAuthority(
  supabase: any,
  identity: AuthoritativeStudioIdentity,
  partnerId: string,
  allowedRoles: Set<string>,
  options: { rejectTemplate?: boolean } = {}
): Promise<
  | { ok: true; partner: { id: string; country_code: string; is_onboarding_template: boolean; status: string; studio_verification_status: string | null } }
  | { ok: false; response: Response }
> {
  const { data: pRow, error: pErr } = await supabase
    .from("partners")
    .select("id, country_code, is_onboarding_template, status, studio_verification_status")
    .eq("id", partnerId)
    .maybeSingle();

  if (pErr) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        { success: false, error: "DATABASE_ERROR", message: "Unable to verify partner ownership." },
        500,
        NO_STORE_HEADERS
      ),
    };
  }

  if (!pRow) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        { success: false, error: "PARTNER_NOT_FOUND", message: "Partner record not found." },
        404,
        NO_STORE_HEADERS
      ),
    };
  }

  const isTemplate = pRow.is_onboarding_template !== false;
  if (options.rejectTemplate && isTemplate) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "TEMPLATE_OPERATION_FORBIDDEN",
          message: "Shared onboarding templates cannot be modified through standard partner review or lifecycle routes.",
        },
        403,
        NO_STORE_HEADERS
      ),
    };
  }

  const partnerCountry = normalizeCountryCodeStrict(pRow.country_code);
  if (!partnerCountry) {
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: "PARTNER_COUNTRY_INVALID",
          message: "Partner record does not have a valid country assignment.",
        },
        403,
        NO_STORE_HEADERS
      ),
    };
  }

  if (!hasStudioAuthorityForCountry(identity, partnerCountry, allowedRoles)) {
    const hasReadOnlyGrant = !identity.isGlobalOperator && identity.countryGrants.has(partnerCountry);
    return {
      ok: false,
      response: jsonResponseWithHeaders(
        {
          success: false,
          error: hasReadOnlyGrant ? "FORBIDDEN" : "COUNTRY_SCOPE_FORBIDDEN",
          message: hasReadOnlyGrant
            ? "Your assigned Studio role does not permit this administrative mutation."
            : "Partner belongs to a country outside your assigned Studio scope.",
        },
        403,
        NO_STORE_HEADERS
      ),
    };
  }

  return {
    ok: true,
    partner: {
      id: String(pRow.id),
      country_code: partnerCountry,
      is_onboarding_template: isTemplate,
      status: String(pRow.status || "").toLowerCase(),
      studio_verification_status: typeof pRow.studio_verification_status === "string"
        ? pRow.studio_verification_status
        : null,
    },
  };
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-partner-session",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sha256Hex(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function validateImageBinarySignature(bytes: Uint8Array, declaredMime: string): { valid: boolean; detectedMime: string | null; error?: string } {
  if (bytes.length < 12) {
    return { valid: false, detectedMime: null, error: "File binary is too small to contain a valid image header." };
  }

  // Check JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    if (declaredMime && declaredMime !== "image/jpeg") {
      return { valid: false, detectedMime: "image/jpeg", error: `Binary signature is JPEG but declared MIME type is ${declaredMime}` };
    }
    return { valid: true, detectedMime: "image/jpeg" };
  }

  // Check PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    if (declaredMime && declaredMime !== "image/png") {
      return { valid: false, detectedMime: "image/png", error: `Binary signature is PNG but declared MIME type is ${declaredMime}` };
    }
    return { valid: true, detectedMime: "image/png" };
  }

  // Check WebP: RIFF (bytes 0..3) + WEBP (bytes 8..11)
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    if (declaredMime && declaredMime !== "image/webp") {
      return { valid: false, detectedMime: "image/webp", error: `Binary signature is WebP but declared MIME type is ${declaredMime}` };
    }
    return { valid: true, detectedMime: "image/webp" };
  }

  return { valid: false, detectedMime: null, error: "Invalid image file signature or unsupported binary magic bytes." };
}

const COUNTRY_CODE_RE = /^[A-Z]{2,8}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "Pragma": "no-cache",
};

function jsonResponseWithHeaders(data: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, ...(extraHeaders || {}), "Content-Type": "application/json" },
  });
}

function isPlainObject(val: unknown): val is Record<string, any> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function sanitizeSafeMessage(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const lower = trimmed.toLowerCase();
  if (
    trimmed.length > 300 ||
    lower.includes("postgresql://") ||
    lower.includes("postgres://") ||
    lower.includes("service_role") ||
    lower.includes("eyjhbgcioi") ||
    /\$2[aby]\$\d{2}\$/.test(trimmed) ||
    lower.includes("syntax error at or near") ||
    lower.includes("relation \"") ||
    lower.includes("stack trace") ||
    lower.includes("\n    at ")
  ) {
    return fallback;
  }
  return trimmed;
}

function safeErrorResponse(
  errorCode: string,
  message: string,
  status: number,
  extra?: Record<string, unknown>
) {
  return jsonResponseWithHeaders(
    {
      success: false,
      error: errorCode,
      error_code: errorCode,
      message: sanitizeSafeMessage(message, "Request could not be completed."),
      ...(extra || {}),
    },
    status,
    NO_STORE_HEADERS
  );
}

function expectedCountryTemplateCode(countryCode: string): string {
  return `IDEMO-${countryCode}`;
}

function mapIndividualLoginErrorStatus(errorCode: string): number {
  switch (errorCode) {
    case "RATE_LIMITED":
      return 429;
    case "USE_COUNTRY_SCOPED_ONBOARDING_AUTH":
      return 403;
    case "MISSING_FIELDS":
      return 400;
    case "INVALID_CREDENTIALS":
    default:
      return 401;
  }
}

function mapOnboardingLoginErrorStatus(errorCode: string): number {
  switch (errorCode) {
    case "RATE_LIMITED":
      return 429;
    case "MISSING_COUNTRY_CONTEXT":
    case "MISSING_FIELDS":
      return 400;
    case "TEST_COUNTRY_BLOCKED":
    case "COUNTRY_NOT_ELIGIBLE":
    case "COUNTRY_ONBOARDING_DISABLED":
    case "TEMPLATE_COUNTRY_MISMATCH":
      return 403;
    case "COUNTRY_NOT_FOUND":
      return 404;
    case "INVALID_CREDENTIALS":
    default:
      return 401;
  }
}

function mapOnboardingCompleteErrorStatus(errorCode: string): number {
  switch (errorCode) {
    case "RATE_LIMITED":
      return 429;
    case "CODE_ALREADY_EXISTS":
    case "IDEMPOTENCY_PAYLOAD_CONFLICT":
    case "IDEMPOTENCY_PIN_MISMATCH":
    case "ONBOARDING_CREDENTIAL_CHANGED_USE_LOGIN":
      return 409;
    case "MISSING_SESSION":
    case "ONBOARDING_SESSION_INVALID":
    case "SESSION_EXPIRED":
    case "CREDENTIALS_CHANGED":
    case "ONBOARDING_SESSION_REVOKED":
      return 401;
    case "TEST_COUNTRY_BLOCKED":
    case "COUNTRY_NOT_ELIGIBLE":
    case "COUNTRY_ONBOARDING_DISABLED":
    case "TEMPLATE_COUNTRY_MISMATCH":
    case "ONBOARDING_COUNTRY_MISMATCH":
    case "INVALID_TEMPLATE":
    case "TEMPLATE_INACTIVE":
    case "IDEMPOTENCY_UNAUTHORIZED_REPLAY":
    case "IDEMPOTENCY_COUNTRY_MISMATCH":
      return 403;
    case "COUNTRY_NOT_FOUND":
      return 404;
    case "MISSING_IDEMPOTENCY_KEY":
    case "MISSING_COUNTRY_CONTEXT":
    case "MISSING_FIELDS":
    case "INVALID_CURRENT_PIN":
    case "NAME_REQUIRED":
    case "NAME_TOO_LONG":
    case "INVALID_PARTNER_CODE_FORMAT":
    case "CODE_RESERVED":
    case "PIN_MISMATCH":
    case "INVALID_PIN_FORMAT":
    case "TRIVIAL_PIN":
    case "REPEATED_PIN":
    case "PIN_REUSE":
    case "PIN_EQUAL_CODE":
    case "ONBOARDING_RECOVERY_UNAVAILABLE":
    default:
      return 400;
  }
}

function mapChangePinErrorStatus(errorCode: string): number {
  switch (errorCode) {
    case "TEMPLATE_USE_ONBOARDING_RPC":
      return 403;
    case "CODE_ALREADY_EXISTS":
      return 409;
    case "PARTNER_NOT_FOUND":
      return 404;
    case "RATE_LIMITED":
      return 429;
    default:
      return 400;
  }
}

function mapOpportunitiesErrorStatus(errorCode: string): number {
  switch (errorCode) {
    case "TEMPLATE_OPPORTUNITIES_FORBIDDEN":
    case "TEMPLATE_SESSION_RESTRICTED":
    case "STUDIO_VERIFICATION_REQUIRED":
    case "NOT_ROUTING_ELIGIBLE":
    case "PIN_CHANGE_REQUIRED":
    case "PARTNER_NOT_ACTIVE":
      return 403;
    case "PARTNER_NOT_FOUND":
      return 404;
    default:
      return 400;
  }
}

function mapStudioRpcFailureStatus(errorCode: unknown): number {
  const code = typeof errorCode === "string" ? errorCode.trim().toUpperCase() : "";
  if (code === "UNAUTHORIZED") return 401;
  if (
    code === "FORBIDDEN" ||
    code === "COUNTRY_SCOPE_FORBIDDEN" ||
    code === "TEST_COUNTRY_BLOCKED" ||
    code === "COUNTRY_NOT_ELIGIBLE" ||
    code === "IDEMPOTENCY_UNAUTHORIZED_REPLAY" ||
    code.startsWith("TEMPLATE_") ||
    code.startsWith("FORBIDDEN_")
  ) {
    return 403;
  }
  if (
    code === "RECORD_NOT_FOUND" ||
    code === "PARTNER_NOT_FOUND" ||
    code === "COUNTRY_NOT_FOUND" ||
    code === "NOT_FOUND"
  ) {
    return 404;
  }
  if (
    code === "CODE_ALREADY_EXISTS" ||
    code === "IDEMPOTENCY_PAYLOAD_CONFLICT"
  ) {
    return 409;
  }
  return 400;
}

async function invokeRpc(
  supabase: any,
  rpcName: string,
  params: Record<string, any>,
  extraHeaders?: Record<string, string>
) {
  const { data, error } = await supabase.rpc(rpcName, params);
  if (error) {
    return jsonResponseWithHeaders(
      { success: false, error: "DATABASE_ERROR", message: "Database operation failed." },
      500,
      extraHeaders || {}
    );
  }
  if (!data || typeof data !== "object") {
    return jsonResponseWithHeaders(
      { success: false, error: "INVALID_BACKEND_RESPONSE", message: "Unexpected database response." },
      502,
      extraHeaders || {}
    );
  }
  const status = data.success ? 200 : mapStudioRpcFailureStatus(data.error || data.error_code);
  return jsonResponseWithHeaders(data, status, extraHeaders || {});
}

const DEFAULT_ONBOARDING_COMPLETE_TIMEOUT_MS = 12000;
const MIN_ONBOARDING_COMPLETE_TIMEOUT_MS = 25;
const MAX_ONBOARDING_COMPLETE_TIMEOUT_MS = 25000;

function resolveOnboardingCompleteTimeoutMs(requested?: number): number {
  if (typeof requested !== "number" || !Number.isFinite(requested)) {
    return DEFAULT_ONBOARDING_COMPLETE_TIMEOUT_MS;
  }
  return Math.min(
    MAX_ONBOARDING_COMPLETE_TIMEOUT_MS,
    Math.max(MIN_ONBOARDING_COMPLETE_TIMEOUT_MS, Math.trunc(requested))
  );
}

async function invokeWithBoundedTimeout<T>(
  work: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const workPromise = Promise.resolve().then(() => work(controller.signal));
  // Ensure late rejections after timeout settlement never become unhandled rejections.
  workPromise.catch(() => {});

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const timeoutErr = new Error("ONBOARDING_COMPLETE_TIMEOUT");
      try {
        controller.abort(timeoutErr);
      } catch {
        // Ignore abort listener errors.
      }
      reject(timeoutErr);
    }, timeoutMs);
  });

  try {
    return await Promise.race([workPromise, timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export interface PartnerResolutionDeps {
  supabase?: any;
  supabaseUrl?: string;
  serviceRoleKey?: string;
  supabaseAnonKey?: string;
  createUserClient?: (accessToken: string) => any;
  onboardingCompleteTimeoutMs?: number;
}

export async function handlePartnerResolutionRequest(
  req: Request,
  deps?: PartnerResolutionDeps
): Promise<Response> {
  const method = req.method.toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders, status: 204 });
  }

  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, "");
  const routePath = pathname.replace(/^\/(?:functions\/v1\/)?partner_resolution(?=\/|$)/, "") || "/";

  const supabaseUrl = deps?.supabaseUrl ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_URL") || "" : "");
  const serviceRoleKey = deps?.serviceRoleKey ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "" : "");

  if (!deps?.supabase && (!supabaseUrl || !serviceRoleKey)) {
    return safeErrorResponse("SERVER_CONFIG_ERROR", "Server database configuration missing.", 500);
  }

  const supabase = deps?.supabase ?? createClient(supabaseUrl, serviceRoleKey);

  try {
    // 1. PUBLIC ENDPOINT: /login (INDIVIDUAL PARTNERS ONLY — PRESERVED CONTRACT)
    if (routePath === "/login" && method === "POST") {
      let body: any;
      try {
        body = await req.json();
      } catch {
        return safeErrorResponse("INVALID_REQUEST", "Invalid JSON request body.", 400);
      }
      if (!isPlainObject(body)) {
        return safeErrorResponse("INVALID_REQUEST", "Invalid request body.", 400);
      }

      const publicCode = typeof body.public_code === "string" ? body.public_code.trim() : "";
      const pin = typeof body.pin === "string" ? body.pin.trim() : "";

      if (!publicCode || !pin) {
        return safeErrorResponse("MISSING_FIELDS", "Partner code and PIN are required.", 400);
      }

      const rawSessionToken = `idm_pts_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
      const tokenHash = await sha256Hex(rawSessionToken);

      const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
      const userAgent = req.headers.get("user-agent") || "unknown";
      const sourceHash = await sha256Hex(`${clientIp}:${userAgent}`);
      const partnerCodeHash = await sha256Hex(publicCode.toLowerCase());

      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      let rpcRes: { data: any; error: any };
      try {
        rpcRes = await supabase.rpc("authenticate_partner_login", {
          p_public_code: publicCode,
          p_pin: pin,
          p_token_hash: tokenHash,
          p_expires_at: expiresAt,
          p_source_hash: sourceHash,
          p_partner_code_hash: partnerCodeHash,
        });
      } catch {
        return safeErrorResponse("AUTH_BACKEND_UNAVAILABLE", "Authentication service is temporarily unavailable.", 503);
      }

      const { data, error } = rpcRes || {};
      if (error) {
        return safeErrorResponse("AUTH_ERROR", "Authentication service failed to process the request.", 502);
      }

      if (!isPlainObject(data) || typeof data.success !== "boolean") {
        return safeErrorResponse("INVALID_BACKEND_RESPONSE", "Unexpected authentication service response.", 502);
      }

      if (!data.success) {
        const errCode = typeof data.error_code === "string" && data.error_code.trim()
          ? data.error_code.trim()
          : "INVALID_CREDENTIALS";
        return safeErrorResponse(
          errCode,
          sanitizeSafeMessage(data.message, "Invalid partner code or PIN."),
          mapIndividualLoginErrorStatus(errCode)
        );
      }

      if (typeof data.partner_id !== "string" || !data.partner_id.trim() || data.is_onboarding_template === true) {
        return safeErrorResponse("INVALID_BACKEND_RESPONSE", "Unexpected authentication service response.", 502);
      }

      let resolvedCountryCode: string | null =
        typeof data.country_code === "string" && data.country_code.trim()
          ? data.country_code.trim().toUpperCase()
          : null;

      if (!resolvedCountryCode) {
        const { data: partnerMeta } = await supabase
          .from("partners")
          .select("country_code")
          .eq("id", data.partner_id)
          .maybeSingle();
        resolvedCountryCode =
          partnerMeta?.country_code ? String(partnerMeta.country_code).trim().toUpperCase() : null;
      }

      return jsonResponseWithHeaders(
        {
          success: true,
          session_token: rawSessionToken,
          partner: {
            id: data.partner_id,
            public_code: typeof data.public_code === "string" ? data.public_code : publicCode,
            name: typeof data.name === "string" ? data.name : "",
            must_change_pin: Boolean(data.must_change_pin),
            is_onboarding_template: false,
            country_code: resolvedCountryCode,
          },
          expires_at: typeof data.expires_at === "string" ? data.expires_at : expiresAt,
        },
        200,
        NO_STORE_HEADERS
      );
    }

    // 1A. PUBLIC ENDPOINT: GET /onboarding/availability?country_code=XX
    //     Authoritative read-only country onboarding availability (NEVER defaults to RS, NEVER leaks template secrets).
    if (routePath === "/onboarding/availability" && method === "GET") {
      const requestedCountry = String(url.searchParams.get("country_code") || "").trim().toUpperCase();
      if (!requestedCountry || !COUNTRY_CODE_RE.test(requestedCountry)) {
        return safeErrorResponse(
          "MISSING_COUNTRY_CONTEXT",
          "An explicit valid destination country code is required.",
          400
        );
      }

      const checkedAt = new Date().toISOString();
      if (requestedCountry === "ZZ") {
        return jsonResponseWithHeaders(
          {
            success: true,
            country_code: requestedCountry,
            available: false,
            reason_code: "TEST_COUNTRY_BLOCKED",
            checked_at: checkedAt,
          },
          200,
          NO_STORE_HEADERS
        );
      }

      let countryLookup: { data: any; error: any };
      try {
        countryLookup = await supabase
          .from("countries")
          .select("code, public_launch_status, is_test_country, partner_onboarding_enabled")
          .eq("code", requestedCountry)
          .maybeSingle();
      } catch {
        return safeErrorResponse(
          "BACKEND_UNAVAILABLE",
          "Unable to verify partner onboarding availability right now.",
          503
        );
      }

      if (countryLookup?.error) {
        return safeErrorResponse(
          "BACKEND_UNAVAILABLE",
          "Unable to verify partner onboarding availability right now.",
          503
        );
      }

      const countryRow = countryLookup?.data;
      if (!countryRow) {
        return jsonResponseWithHeaders(
          {
            success: true,
            country_code: requestedCountry,
            available: false,
            reason_code: "COUNTRY_NOT_FOUND",
            checked_at: checkedAt,
          },
          200,
          NO_STORE_HEADERS
        );
      }

      if (!isPlainObject(countryRow) || String(countryRow.code || "").trim().toUpperCase() !== requestedCountry) {
        return safeErrorResponse(
          "INVALID_BACKEND_RESPONSE",
          "Unable to verify partner onboarding availability right now.",
          502
        );
      }

      if (countryRow.is_test_country !== false) {
        return jsonResponseWithHeaders(
          {
            success: true,
            country_code: requestedCountry,
            available: false,
            reason_code: "TEST_COUNTRY_BLOCKED",
            checked_at: checkedAt,
          },
          200,
          NO_STORE_HEADERS
        );
      }

      const launchStatus = String(countryRow.public_launch_status || "").trim().toUpperCase();
      if (launchStatus !== "LIVE" && launchStatus !== "STUDIO_DRAFT") {
        return jsonResponseWithHeaders(
          {
            success: true,
            country_code: requestedCountry,
            available: false,
            reason_code: "COUNTRY_NOT_ELIGIBLE",
            checked_at: checkedAt,
          },
          200,
          NO_STORE_HEADERS
        );
      }

      if (countryRow.partner_onboarding_enabled !== true) {
        return jsonResponseWithHeaders(
          {
            success: true,
            country_code: requestedCountry,
            available: false,
            reason_code: "COUNTRY_ONBOARDING_DISABLED",
            checked_at: checkedAt,
          },
          200,
          NO_STORE_HEADERS
        );
      }

      let templateLookup: { data: any; error: any };
      try {
        templateLookup = await supabase
          .from("partners")
          .select("id, public_code, country_code, status, is_onboarding_template, must_change_pin, passport_pin_hash")
          .eq("country_code", requestedCountry)
          .eq("is_onboarding_template", true)
          .eq("status", "active")
          .limit(2);
      } catch {
        return safeErrorResponse(
          "BACKEND_UNAVAILABLE",
          "Unable to verify partner onboarding availability right now.",
          503
        );
      }

      if (templateLookup?.error || !Array.isArray(templateLookup?.data)) {
        return safeErrorResponse(
          "BACKEND_UNAVAILABLE",
          "Unable to verify partner onboarding availability right now.",
          503
        );
      }

      const templates = templateLookup.data;
      if (templates.length === 0) {
        return jsonResponseWithHeaders(
          {
            success: true,
            country_code: requestedCountry,
            available: false,
            reason_code: "TEMPLATE_NOT_PROVISIONED",
            checked_at: checkedAt,
          },
          200,
          NO_STORE_HEADERS
        );
      }

      const expectedCode = expectedCountryTemplateCode(requestedCountry);
      const tpl = templates[0];
      const templateValid =
        templates.length === 1 &&
        isPlainObject(tpl) &&
        String(tpl.country_code || "").trim().toUpperCase() === requestedCountry &&
        String(tpl.public_code || "").trim().toUpperCase() === expectedCode &&
        String(tpl.status || "").trim().toLowerCase() === "active" &&
        tpl.is_onboarding_template === true &&
        tpl.must_change_pin === true &&
        typeof tpl.passport_pin_hash === "string" &&
        tpl.passport_pin_hash.trim().length > 0;

      if (!templateValid) {
        return jsonResponseWithHeaders(
          {
            success: true,
            country_code: requestedCountry,
            available: false,
            reason_code: "TEMPLATE_STATE_INVALID",
            checked_at: checkedAt,
          },
          200,
          NO_STORE_HEADERS
        );
      }

      return jsonResponseWithHeaders(
        {
          success: true,
          country_code: requestedCountry,
          available: true,
          reason_code: "AVAILABLE",
          checked_at: checkedAt,
        },
        200,
        NO_STORE_HEADERS
      );
    }

    // 1B. PUBLIC ENDPOINT: POST /onboarding/login (COUNTRY-BOUND TEMPLATE AUTH ONLY)
    //     Calls 7-arg public.authenticate_partner_onboarding_login_secure (mandatory expected_country_code, NEVER defaults to RS).
    if (routePath === "/onboarding/login" && method === "POST") {
      let body: any;
      try {
        body = await req.json();
      } catch {
        return safeErrorResponse("INVALID_REQUEST", "Invalid JSON request body.", 400);
      }
      if (!isPlainObject(body)) {
        return safeErrorResponse("INVALID_REQUEST", "Invalid request body.", 400);
      }

      const expectedCountryCode =
        typeof body.expected_country_code === "string"
          ? body.expected_country_code.trim().toUpperCase()
          : "";
      if (!expectedCountryCode || !COUNTRY_CODE_RE.test(expectedCountryCode)) {
        return safeErrorResponse(
          "MISSING_COUNTRY_CONTEXT",
          "An explicit destination country code is required for partner onboarding.",
          400
        );
      }
      if (expectedCountryCode === "ZZ") {
        return safeErrorResponse(
          "TEST_COUNTRY_BLOCKED",
          "Partner onboarding is permanently disabled for test countries.",
          403
        );
      }

      const publicCode = typeof body.public_code === "string" ? body.public_code.trim() : "";
      const pin = typeof body.pin === "string" ? body.pin.trim() : "";
      if (!publicCode || !pin) {
        return safeErrorResponse("MISSING_FIELDS", "Onboarding code and PIN are required.", 400);
      }

      const rawSessionToken = `idm_pts_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
      const tokenHash = await sha256Hex(rawSessionToken);

      const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
      const userAgent = req.headers.get("user-agent") || "unknown";
      const sourceHash = await sha256Hex(`${clientIp}:${userAgent}`);
      const partnerCodeHash = await sha256Hex(publicCode.toLowerCase());

      // Short template session lifetime (max 2 hours; DB also enforces LEAST(..., now() + 2 hours))
      const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

      let rpcRes: { data: any; error: any };
      try {
        rpcRes = await supabase.rpc("authenticate_partner_onboarding_login_secure", {
          p_public_code: publicCode,
          p_pin: pin,
          p_token_hash: tokenHash,
          p_expires_at: expiresAt,
          p_source_hash: sourceHash,
          p_partner_code_hash: partnerCodeHash,
          p_expected_country_code: expectedCountryCode,
        });
      } catch {
        return safeErrorResponse(
          "ONBOARDING_BACKEND_UNAVAILABLE",
          "Onboarding authentication service is temporarily unavailable.",
          503
        );
      }

      const { data, error } = rpcRes || {};
      if (error) {
        return safeErrorResponse(
          "ONBOARDING_AUTH_ERROR",
          "Onboarding authentication failed due to a backend error.",
          502
        );
      }

      if (!isPlainObject(data) || typeof data.success !== "boolean") {
        return safeErrorResponse(
          "INVALID_BACKEND_RESPONSE",
          "Unexpected onboarding authentication response.",
          502
        );
      }

      if (!data.success) {
        const errCode = typeof data.error_code === "string" && data.error_code.trim()
          ? data.error_code.trim()
          : "INVALID_CREDENTIALS";
        return safeErrorResponse(
          errCode,
          sanitizeSafeMessage(data.message, "Invalid onboarding code or PIN."),
          mapOnboardingLoginErrorStatus(errCode)
        );
      }

      const returnedCountry =
        typeof data.country_code === "string" ? data.country_code.trim().toUpperCase() : "";
      if (
        typeof data.partner_id !== "string" ||
        !data.partner_id.trim() ||
        typeof data.public_code !== "string" ||
        !data.public_code.trim() ||
        returnedCountry !== expectedCountryCode ||
        data.is_onboarding_template !== true ||
        typeof data.expires_at !== "string" ||
        !data.expires_at.trim()
      ) {
        return safeErrorResponse(
          "INVALID_BACKEND_RESPONSE",
          "Unexpected onboarding authentication response.",
          502
        );
      }

      return jsonResponseWithHeaders(
        {
          success: true,
          session_token: rawSessionToken,
          partner: {
            id: data.partner_id,
            public_code: data.public_code,
            name: typeof data.name === "string" ? data.name : data.public_code,
            country_code: returnedCountry,
            is_onboarding_template: true,
            must_change_pin: true,
          },
          expires_at: data.expires_at,
        },
        200,
        NO_STORE_HEADERS
      );
    }

    // 1C. DEDICATED ONBOARDING COMPLETION & RECOVERY ENDPOINT: POST /onboarding/complete
    //     Executes BEFORE validate_partner_session so consumed-session identical-payload lost-response
    //     recovery flows directly through 7-arg complete_partner_onboarding_secure while validate_partner_session
    //     remains strictly unweakened (revoked_at IS NULL). NEVER accepts client-supplied template_partner_id.
    //     NEVER creates a personal session and NEVER silently retries on timeout/unknown outcome.
    if (routePath === "/onboarding/complete" && method === "POST") {
      const rawSessionHeader = req.headers.get("x-partner-session");
      if (!rawSessionHeader || !rawSessionHeader.trim()) {
        return safeErrorResponse(
          "MISSING_SESSION",
          "Authorized onboarding session header is required.",
          401
        );
      }

      let body: any;
      try {
        body = await req.json();
      } catch {
        return safeErrorResponse("INVALID_REQUEST", "Invalid JSON request body.", 400);
      }
      if (!isPlainObject(body)) {
        return safeErrorResponse("INVALID_REQUEST", "Invalid request body.", 400);
      }

      const expectedCountryCode =
        typeof body.expected_country_code === "string"
          ? body.expected_country_code.trim().toUpperCase()
          : "";
      if (!expectedCountryCode || !COUNTRY_CODE_RE.test(expectedCountryCode)) {
        return safeErrorResponse(
          "MISSING_COUNTRY_CONTEXT",
          "An explicit destination country code is required for registration.",
          400
        );
      }
      if (expectedCountryCode === "ZZ") {
        return safeErrorResponse(
          "TEST_COUNTRY_BLOCKED",
          "Registration is permanently disabled for test countries.",
          403
        );
      }

      const idempotencyKey =
        typeof body.idempotency_key === "string" ? body.idempotency_key.trim() : "";
      if (!idempotencyKey || !UUID_RE.test(idempotencyKey)) {
        return safeErrorResponse(
          "MISSING_IDEMPOTENCY_KEY",
          "A valid registration idempotency key is required.",
          400
        );
      }

      const currentPin = typeof body.current_pin === "string" ? body.current_pin.trim() : "";
      const newPin = typeof body.new_pin === "string" ? body.new_pin.trim() : "";
      const confirmNewPin = typeof body.confirm_new_pin === "string" ? body.confirm_new_pin.trim() : "";
      const partnerName = typeof body.partner_name === "string" ? body.partner_name.trim() : "";

      if (!currentPin || !newPin || !confirmNewPin || !partnerName) {
        return safeErrorResponse(
          "MISSING_FIELDS",
          "Current PIN, new PIN, confirmation PIN, and partner name/code are required.",
          400
        );
      }

      if (partnerName.length > 16) {
        return safeErrorResponse(
          "NAME_TOO_LONG",
          "Naziv partnera ne može biti duži od 16 karaktera.",
          400
        );
      }

      const templateSessionTokenHash = await sha256Hex(rawSessionHeader.trim());

      // Single authoritative RPC invocation with bounded timeout — NEVER silently retry on timeout/network uncertainty.
      const completeTimeoutMs = resolveOnboardingCompleteTimeoutMs(deps?.onboardingCompleteTimeoutMs);
      let rpcRes: { data: any; error: any };
      try {
        rpcRes = await invokeWithBoundedTimeout((signal) => {
          const rpcBuilder = supabase.rpc("complete_partner_onboarding_secure", {
            p_template_session_token_hash: templateSessionTokenHash,
            p_current_pin: currentPin,
            p_new_pin: newPin,
            p_confirm_new_pin: confirmNewPin,
            p_partner_name: partnerName,
            p_expected_country_code: expectedCountryCode,
            p_idempotency_key: idempotencyKey,
          });
          return typeof rpcBuilder?.abortSignal === "function"
            ? rpcBuilder.abortSignal(signal)
            : rpcBuilder;
        }, completeTimeoutMs);
      } catch {
        return safeErrorResponse(
          "ONBOARDING_OUTCOME_UNKNOWN",
          "Registration outcome could not be confirmed due to a backend timeout or connection issue. Retry with the same registration details or check personal sign-in.",
          503
        );
      }

      const { data, error } = rpcRes || {};
      if (error) {
        return safeErrorResponse(
          "ONBOARDING_OUTCOME_UNKNOWN",
          "Registration outcome could not be confirmed due to a backend service error. Retry with the same registration details or check personal sign-in.",
          502
        );
      }

      if (!isPlainObject(data) || typeof data.success !== "boolean") {
        return safeErrorResponse(
          "INVALID_BACKEND_RESPONSE",
          "Unexpected registration service response.",
          502
        );
      }

      if (!data.success) {
        const errCode =
          typeof data.error_code === "string" && data.error_code.trim()
            ? data.error_code.trim()
            : typeof data.error === "string" && data.error.trim()
              ? data.error.trim()
              : "ONBOARDING_FAILED";
        const extra: Record<string, unknown> = {};
        if (data.session_handoff === "authenticate_partner_login") {
          extra.session_handoff = "authenticate_partner_login";
        }
        return safeErrorResponse(
          errCode,
          sanitizeSafeMessage(data.message, "Registration could not be completed."),
          mapOnboardingCompleteErrorStatus(errCode),
          extra
        );
      }

      const returnedCountry =
        typeof data.country_code === "string" ? data.country_code.trim().toUpperCase() : "";
      if (
        typeof data.partner_id !== "string" ||
        !data.partner_id.trim() ||
        typeof data.public_code !== "string" ||
        !data.public_code.trim() ||
        returnedCountry !== expectedCountryCode
      ) {
        return safeErrorResponse(
          "INVALID_BACKEND_RESPONSE",
          "Unexpected registration completion response.",
          502
        );
      }

      // Explicit allowlisted completion contract — NEVER returns a personal session_token.
      return jsonResponseWithHeaders(
        {
          success: true,
          code: "ONBOARDING_COMPLETED_REAUTHENTICATION_REQUIRED",
          partner_id: data.partner_id,
          public_code: data.public_code,
          name: typeof data.name === "string" ? data.name : data.public_code,
          country_code: returnedCountry,
          studio_verification_status: "unverified",
          concierge_routing_eligible: false,
          is_open_for_inquiries: false,
          must_change_pin: false,
          idempotent_replay: data.idempotent_replay === true,
          session_handoff: "authenticate_partner_login",
          message: sanitizeSafeMessage(
            data.message,
            "Account created. Please sign in with your personal partner code and PIN."
          ),
        },
        200,
        NO_STORE_HEADERS
      );
    }

    // 2. STUDIO / ADMIN ENDPOINT: /admin/profile-review (POST)
    if (routePath === "/admin/profile-review" && method === "POST") {
      const studioAuth = await verifyAuthoritativeStudioAdmin(req, supabase, deps);
      if (!studioAuth.ok) return studioAuth.response;
      const identity = studioAuth.identity;

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponseWithHeaders({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
      }
      const { partner_id, action, review_note } = body;

      if (typeof partner_id !== "string" || !partner_id.trim() || typeof action !== "string" || !action.trim()) {
        return jsonResponseWithHeaders({ success: false, error: "MISSING_FIELDS", message: "partner_id and action are required." }, 400, NO_STORE_HEADERS);
      }

      const scopeCheck = await assertPartnerWithinStudioAuthority(
        supabase,
        identity,
        partner_id.trim(),
        STUDIO_MUTATION_ROLES,
        { rejectTemplate: true }
      );
      if (!scopeCheck.ok) return scopeCheck.response;

      // Preserve caller's authenticated Governance 1.3 JWT context into the hardened DB RPC
      return invokeRpc(
        identity.userSupabase,
        "admin_review_partner_profile_secure",
        {
          p_partner_id: partner_id.trim(),
          p_action: action.trim(),
          p_review_note: typeof review_note === "string" && review_note.trim() ? review_note.trim() : null,
        },
        NO_STORE_HEADERS
      );
    }

    // 2a-slot. STUDIO / ADMIN ENDPOINT: /admin/slot-reservations/approve (POST)
    if (routePath === "/admin/slot-reservations/approve" && method === "POST") {
      const studioAuth = await verifyAuthoritativeStudioAdmin(req, supabase, deps);
      if (!studioAuth.ok) return studioAuth.response;
      const identity = studioAuth.identity;

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponseWithHeaders({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
      }
      const { partner_id, approved_items } = body;
      if (typeof partner_id !== "string" || !partner_id.trim() || !Array.isArray(approved_items)) {
        return jsonResponseWithHeaders({ success: false, error: "MISSING_FIELDS", message: "partner_id and approved_items array are required." }, 400, NO_STORE_HEADERS);
      }

      const slotScopeCheck1 = await assertPartnerWithinStudioAuthority(
        supabase,
        identity,
        partner_id.trim(),
        STUDIO_MUTATION_ROLES,
        { rejectTemplate: true }
      );
      if (!slotScopeCheck1.ok) return slotScopeCheck1.response;

      const sanitizedItems = approved_items
        .map((item: any) => ({
          recommendation_id: String(item?.recommendation_id || "").trim(),
          priority_rank: Number(item?.priority_rank),
        }))
        .filter((item: any) => item.recommendation_id && [1, 2, 3].includes(item.priority_rank));

      return invokeRpc(
        supabase,
        "approve_partner_slot_reservations_secure",
        {
          p_partner_id: partner_id.trim(),
          p_approved_items: sanitizedItems,
        },
        NO_STORE_HEADERS
      );
    }

    // 2a-slot2. STUDIO / ADMIN ENDPOINT: /admin/slot-reservations/release (POST)
    if (routePath === "/admin/slot-reservations/release" && method === "POST") {
      const studioAuth = await verifyAuthoritativeStudioAdmin(req, supabase, deps);
      if (!studioAuth.ok) return studioAuth.response;
      const identity = studioAuth.identity;

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponseWithHeaders({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
      }
      const { partner_id, recommendation_id, reason, allow_approved } = body;
      if (typeof partner_id !== "string" || !partner_id.trim()) {
        return jsonResponseWithHeaders({ success: false, error: "MISSING_FIELDS", message: "partner_id is required." }, 400, NO_STORE_HEADERS);
      }

      const slotScopeCheck2 = await assertPartnerWithinStudioAuthority(
        supabase,
        identity,
        partner_id.trim(),
        STUDIO_MUTATION_ROLES,
        { rejectTemplate: true }
      );
      if (!slotScopeCheck2.ok) return slotScopeCheck2.response;

      return invokeRpc(
        supabase,
        "release_recommendation_slot_secure",
        {
          p_partner_id: partner_id.trim(),
          p_recommendation_id: recommendation_id ? String(recommendation_id).trim() : null,
          p_reason: reason ? String(reason).trim() : "curator_rejected",
          p_allow_approved: Boolean(allow_approved),
        },
        NO_STORE_HEADERS
      );
    }

    // 2a. STUDIO / ADMIN ENDPOINT: /admin/partner-lifecycle (POST)
    if (routePath === "/admin/partner-lifecycle" && method === "POST") {
      const studioAuth = await verifyAuthoritativeStudioAdmin(req, supabase, deps);
      if (!studioAuth.ok) return studioAuth.response;
      const identity = studioAuth.identity;

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponseWithHeaders({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
      }
      const { partner_id, action, note, profile_overrides } = body;

      if (typeof partner_id !== "string" || !partner_id.trim() || typeof action !== "string" || !action.trim()) {
        return jsonResponseWithHeaders({
          success: false,
          error: "MISSING_FIELDS",
          message: "partner_id and action are required.",
        }, 400, NO_STORE_HEADERS);
      }

      const lifecycleScopeCheck = await assertPartnerWithinStudioAuthority(
        supabase,
        identity,
        partner_id.trim(),
        STUDIO_MUTATION_ROLES,
        { rejectTemplate: true }
      );
      if (!lifecycleScopeCheck.ok) return lifecycleScopeCheck.response;

      // Preserve caller's authenticated Governance 1.3 JWT context into the hardened DB RPC
      return invokeRpc(
        identity.userSupabase,
        "admin_update_partner_lifecycle_secure",
        {
          p_partner_id: partner_id.trim(),
          p_action: action.trim(),
          p_note: typeof note === "string" && note.trim() ? note.trim() : null,
          p_profile_overrides: profile_overrides || null,
        },
        NO_STORE_HEADERS
      );
    }

    // 2a-provision. STUDIO / ADMIN ENDPOINT: /admin/provision-partner (POST)
    // Authenticated manual Studio partner creation (Creator / Global Super Admin / Country Super Admin ONLY).
    // Never restores retired legacy shared IDEMO template cloning.
    if (routePath === "/admin/provision-partner" && method === "POST") {
      const studioAuth = await verifyAuthoritativeStudioAdmin(req, supabase, deps);
      if (!studioAuth.ok) return studioAuth.response;
      const identity = studioAuth.identity;

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponseWithHeaders(
          { success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." },
          400,
          NO_STORE_HEADERS
        );
      }

      const rawCountryCode = typeof body.country_code === "string" ? body.country_code : "";
      const targetCountry = normalizeCountryCodeStrict(rawCountryCode);
      if (!targetCountry || !/^[A-Z]{2}$/.test(targetCountry)) {
        return jsonResponseWithHeaders(
          {
            success: false,
            error: "MISSING_COUNTRY_CONTEXT",
            message: "An explicit 2-letter ISO country_code is required.",
          },
          400,
          NO_STORE_HEADERS
        );
      }
      if (targetCountry === "ZZ") {
        return jsonResponseWithHeaders(
          {
            success: false,
            error: "TEST_COUNTRY_BLOCKED",
            message: "Manual partner provisioning is permanently disabled for test countries.",
          },
          403,
          NO_STORE_HEADERS
        );
      }

      if (!hasStudioAuthorityForCountry(identity, targetCountry, STUDIO_PROVISION_ROLES)) {
        return jsonResponseWithHeaders(
          {
            success: false,
            error: "FORBIDDEN",
            message: "Only Global Creator, Global Super Admin, or Country Super Admin for the target country may provision new partners.",
          },
          403,
          NO_STORE_HEADERS
        );
      }

      const partnerName = typeof body.partner_name === "string" ? body.partner_name.trim() : "";
      const publicCode = typeof body.public_code === "string" ? body.public_code.trim() : "";
      const tempPin = typeof body.temp_pin === "string" ? body.temp_pin.trim() : "";
      const idempotencyKey =
        typeof body.idempotency_key === "string" && body.idempotency_key.trim()
          ? body.idempotency_key.trim()
          : null;
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      if (!partnerName || !publicCode || !tempPin) {
        return jsonResponseWithHeaders(
          {
            success: false,
            error: "MISSING_FIELDS",
            message: "partner_name, public_code, and temp_pin are required.",
          },
          400,
          NO_STORE_HEADERS
        );
      }
      if (idempotencyKey && !uuidPattern.test(idempotencyKey)) {
        return jsonResponseWithHeaders(
          {
            success: false,
            error: "INVALID_IDEMPOTENCY_KEY",
            message: "idempotency_key must be a valid UUID when provided.",
          },
          400,
          NO_STORE_HEADERS
        );
      }
      if (body.profile_overrides !== undefined && body.profile_overrides !== null && !isPlainObject(body.profile_overrides)) {
        return jsonResponseWithHeaders(
          {
            success: false,
            error: "INVALID_PROFILE_OVERRIDES",
            message: "profile_overrides must be a JSON object.",
          },
          400,
          NO_STORE_HEADERS
        );
      }

      // Execute strictly under caller's authenticated Governance 1.3 JWT client (zero service-role bypass)
      return invokeRpc(
        identity.userSupabase,
        "admin_provision_partner_secure",
        {
          p_country_code: targetCountry,
          p_partner_name: partnerName,
          p_public_code: publicCode,
          p_temp_pin: tempPin,
          p_profile_overrides: body.profile_overrides || null,
          p_idempotency_key: idempotencyKey,
        },
        NO_STORE_HEADERS
      );
    }

    // 2a-bis. STUDIO / ADMIN ENDPOINT: /admin/inquiry-monitor (GET)
    if (routePath === "/admin/inquiry-monitor" && method === "GET") {
      const studioAuth = await verifyAuthoritativeStudioAdmin(req, supabase, deps);
      if (!studioAuth.ok) return studioAuth.response;
      const identity = studioAuth.identity;

      const readableCountries = getAuthorizedStudioCountries(identity, STUDIO_READ_ROLES);
      if (!identity.isGlobalOperator && readableCountries.length === 0) {
        return jsonResponseWithHeaders({
          success: false,
          error: "FORBIDDEN",
          message: "Inquiry dispatch monitor access is restricted to authorized Studio operators.",
        }, 403, NO_STORE_HEADERS);
      }

      const rawPartnerId = (url.searchParams.get("partner_id") || "").trim();
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (rawPartnerId && !uuidPattern.test(rawPartnerId)) {
        return jsonResponseWithHeaders({
          success: false,
          error: "INVALID_PARTNER_ID",
          message: "partner_id must be a valid UUID.",
        }, 400, NO_STORE_HEADERS);
      }

      const rawRequestedCountry = (url.searchParams.get("country") || url.searchParams.get("country_code") || "").trim();
      let requestedMonitorCountry: string | null = null;
      if (rawRequestedCountry) {
        requestedMonitorCountry = normalizeCountryCodeStrict(rawRequestedCountry);
        if (!requestedMonitorCountry) {
          return jsonResponseWithHeaders({
            success: false,
            error: "INVALID_COUNTRY_CODE",
            message: "Invalid country filter.",
          }, 400, NO_STORE_HEADERS);
        }
        if (!hasStudioAuthorityForCountry(identity, requestedMonitorCountry, STUDIO_READ_ROLES)) {
          return jsonResponseWithHeaders({
            success: false,
            error: "COUNTRY_SCOPE_FORBIDDEN",
            message: "Requested country is outside your assigned Studio scope.",
          }, 403, NO_STORE_HEADERS);
        }
      }

      const statusParam = (url.searchParams.get("status") || "all").toLowerCase().trim();
      const allowedMonitorStatuses = ["all", "active", "offered", "confirmed", "needs_assistance", "closed"];
      if (!allowedMonitorStatuses.includes(statusParam)) {
        return jsonResponseWithHeaders({
          success: false,
          error: "INVALID_STATUS_FILTER",
          message: "Unsupported dispatch status filter.",
        }, 400, NO_STORE_HEADERS);
      }

      const rawLimit = Number.parseInt(url.searchParams.get("limit") || "100", 10);
      const boundedLimit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 100;

      if (rawPartnerId) {
        const monitorPartnerScope = await assertPartnerWithinStudioAuthority(
          supabase,
          identity,
          rawPartnerId,
          STUDIO_READ_ROLES
        );
        if (!monitorPartnerScope.ok) return monitorPartnerScope.response;
      }

      const { data: monitorData, error: monitorErr } = await supabase.rpc("fetch_admin_inquiry_dispatch_log_secure", {
        p_partner_id: rawPartnerId || null,
        p_status: statusParam,
        p_limit: boundedLimit,
      });
      if (monitorErr) {
        return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to load inquiry dispatch monitor." }, 500, NO_STORE_HEADERS);
      }

      const allowedCountryFilter: string[] | null = requestedMonitorCountry
        ? [requestedMonitorCountry]
        : identity.isGlobalOperator
        ? null
        : readableCountries;

      if (allowedCountryFilter && monitorData && Array.isArray(monitorData.inquiries)) {
        const allowedSet = new Set(allowedCountryFilter);
        const scopedPartnerIds = new Set<string>();
        const { data: countryPartners } = await supabase
          .from("partners")
          .select("id")
          .in("country_code", allowedCountryFilter);
        for (const row of countryPartners || []) {
          if (row?.id) scopedPartnerIds.add(String(row.id));
        }
        monitorData.inquiries = monitorData.inquiries.filter((inq: any) => {
          const inqCountry = normalizeCountryCodeStrict(inq?.country_code);
          if (inqCountry) return allowedSet.has(inqCountry);
          const pid = String(inq?.partner_id || inq?.assigned_partner_id || "");
          return pid ? scopedPartnerIds.has(pid) : false;
        });
      }
      return jsonResponseWithHeaders(monitorData, monitorData?.success ? 200 : 400, NO_STORE_HEADERS);
    }

    // 2b. STUDIO / ADMIN ENDPOINT: /admin/profile-queue (GET)
    if (routePath === "/admin/profile-queue" && method === "GET") {
      const studioAuth = await verifyAuthoritativeStudioAdmin(req, supabase, deps);
      if (!studioAuth.ok) return studioAuth.response;
      const identity = studioAuth.identity;

      const readableCountries = getAuthorizedStudioCountries(identity, STUDIO_READ_ROLES);
      if (!identity.isGlobalOperator && readableCountries.length === 0) {
        return jsonResponseWithHeaders({ success: false, error: "FORBIDDEN", message: "Editorial review access is restricted." }, 403, NO_STORE_HEADERS);
      }

      const statusParam = (url.searchParams.get("status") || "pending_review").toLowerCase().trim();
      const allowedStatuses = ["pending_review", "changes_requested", "approved", "all"];
      if (!allowedStatuses.includes(statusParam)) {
        return jsonResponseWithHeaders({ success: false, error: "INVALID_STATUS_FILTER", message: "Unsupported Partner Passport review status filter." }, 400, NO_STORE_HEADERS);
      }

      const rawQueueCountry = (url.searchParams.get("country") || url.searchParams.get("country_code") || "").trim();
      let requestedQueueCountry: string | null = null;
      if (rawQueueCountry) {
        requestedQueueCountry = normalizeCountryCodeStrict(rawQueueCountry);
        if (!requestedQueueCountry) {
          return jsonResponseWithHeaders({
            success: false,
            error: "INVALID_COUNTRY_CODE",
            message: "Invalid country filter.",
          }, 400, NO_STORE_HEADERS);
        }
        if (!hasStudioAuthorityForCountry(identity, requestedQueueCountry, STUDIO_READ_ROLES)) {
          return jsonResponseWithHeaders({
            success: false,
            error: "COUNTRY_SCOPE_FORBIDDEN",
            message: "Requested country is outside your assigned Studio scope.",
          }, 403, NO_STORE_HEADERS);
        }
      }

      let query = supabase
        .from("partner_profile_content")
        .select(`
          partner_id, intro_draft, intro_published, draft_photo_path, published_photo_path,
          draft_photo_mime, published_photo_mime, review_status, photo_consent_given,
          photo_consent_at, photo_consent_withdrawn_at, submitted_at, reviewed_at, reviewed_by,
          review_note, content_version, created_at, updated_at,
          draft_contact_phone, draft_contact_email, published_contact_phone, published_contact_email,
          canonical_region, service_coverage_scope, service_coverage_regions, applied_recs, applied_rec_ranks, applied_recs_note,
          proposed_rec_title, proposed_rec_category, proposed_rec_location, proposed_rec_rationale,
          partner_type, website, guide_licence, pib, languages, transport_capacity, transport_arrangement, transport_capacities, notice_window,
          medical_credentials, medical_verification_status,
          hospitality_profile_draft, hospitality_profile_published, hospitality_verification_status,
          partners!inner ( id, public_code, name, country_code, status, is_onboarding_template, studio_lifecycle_stage, studio_verification_status, concierge_routing_eligible, studio_verification_details, studio_last_verified, studio_profile_overrides )
        `)
        .eq("partners.is_onboarding_template", false);

      if (statusParam === "all") {
        query = query.in("review_status", ["pending_review", "changes_requested", "approved", "rejected"]);
      } else {
        query = query.eq("review_status", statusParam);
      }

      if (requestedQueueCountry) {
        query = query.eq("partners.country_code", requestedQueueCountry);
      } else if (!identity.isGlobalOperator) {
        query = query.in("partners.country_code", readableCountries);
      }

      const { data: records, error: dbErr } = await query;
      if (dbErr) {
        return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to fetch partner profile review queue." }, 500, NO_STORE_HEADERS);
      }

      const statusPriority: Record<string, number> = { pending_review: 1, changes_requested: 2, approved: 3, rejected: 4 };
      const allowedCountrySet = requestedQueueCountry
        ? new Set([requestedQueueCountry])
        : identity.isGlobalOperator
        ? null
        : new Set(readableCountries);

      const safeRecords = (records || []).filter((row: any) => {
        const partner = row?.partners;
        if (!partner || partner.is_onboarding_template !== false) return false;
        const cc = normalizeCountryCodeStrict(partner.country_code);
        if (!cc) return false;
        if (allowedCountrySet && !allowedCountrySet.has(cc)) return false;
        return true;
      });

      const profiles = await Promise.all(
        safeRecords.map(async (row: any) => {
          const partner = row.partners || {};
          const isApproved = row.review_status === "approved";
          const photoPath = isApproved ? row.published_photo_path : row.draft_photo_path;

          const isConsentGiven = row.photo_consent_given === true;
          const isConsentNotWithdrawn = !row.photo_consent_withdrawn_at;
          const hasPhotoPath = typeof photoPath === "string" && photoPath.trim().length > 0;

          let photoAvailable = false;
          let photoUrl: string | null = null;

          if (isConsentGiven && isConsentNotWithdrawn && hasPhotoPath) {
            const rawPhotoPath = photoPath.trim();
            if (
              rawPhotoPath.startsWith("/") ||
              rawPhotoPath.startsWith("http://") ||
              rawPhotoPath.startsWith("https://") ||
              rawPhotoPath.startsWith("data:")
            ) {
              photoAvailable = true;
              photoUrl = rawPhotoPath;
            } else {
              try {
                const { data: signedData, error: signedErr } = await supabase.storage
                  .from("partner-passports")
                  .createSignedUrl(rawPhotoPath, 300);

                if (!signedErr && signedData?.signedUrl) {
                  photoAvailable = true;
                  photoUrl = signedData.signedUrl;
                }
              } catch {
                photoAvailable = false;
                photoUrl = null;
              }
            }
          }

          const rawIntro = row.intro_draft || row.intro_published || "";
          const cleanIntro = rawIntro.trim();
          const introWordCount = cleanIntro ? cleanIntro.split(/\s+/).filter(Boolean).length : 0;

          return {
            partner_id: row.partner_id,
            partner_code: partner.public_code || "",
            partner_name: partner.name || "",
            country_code: partner.country_code || null,
            partner_status: partner.status || "",
            studio_lifecycle_stage: partner.studio_lifecycle_stage || null,
            studio_verification_status: partner.studio_verification_status || "unverified",
            concierge_routing_eligible: Boolean(partner.concierge_routing_eligible),
            studio_verification_details: partner.studio_verification_details || null,
            studio_last_verified: partner.studio_last_verified || null,
            studio_profile_overrides:
              partner.studio_profile_overrides && typeof partner.studio_profile_overrides === "object"
                ? partner.studio_profile_overrides
                : {},
            partner_type: row.partner_type || "Individual",
            website: row.website || null,
            guide_licence: row.guide_licence || null,
            pib: row.pib || null,
            languages: Array.isArray(row.languages) ? row.languages : [],
            transport_capacity: row.transport_capacity || "none",
            transport_arrangement: row.transport_arrangement ?? null,
            transport_capacities: Array.isArray(row.transport_capacities) ? row.transport_capacities : null,
            notice_window: row.notice_window || "24h",
            medical_credentials:
              row.medical_credentials && typeof row.medical_credentials === "object" && !Array.isArray(row.medical_credentials)
                ? row.medical_credentials
                : null,
            medical_verification_status: row.medical_verification_status || "not_applicable",
            hospitality_profile_draft:
              row.hospitality_profile_draft && typeof row.hospitality_profile_draft === "object" && !Array.isArray(row.hospitality_profile_draft)
                ? row.hospitality_profile_draft
                : null,
            hospitality_profile_published:
              row.hospitality_profile_published && typeof row.hospitality_profile_published === "object" && !Array.isArray(row.hospitality_profile_published)
                ? row.hospitality_profile_published
                : null,
            hospitality_verification_status: row.hospitality_verification_status || "not_applicable",
            review_status: row.review_status,
            introduction_draft: row.intro_draft || null,
            introduction_published: row.intro_published || null,
            introduction_word_count: introWordCount,
            photo_consent_given: isConsentGiven,
            photo_consent_withdrawn: !isConsentNotWithdrawn,
            photo_available: photoAvailable,
            photo_url: photoUrl,
            draft_contact_phone: row.draft_contact_phone || null,
            draft_contact_email: row.draft_contact_email || null,
            published_contact_phone: row.published_contact_phone || null,
            published_contact_email: row.published_contact_email || null,
            canonical_region: row.canonical_region || null,
            service_coverage_scope: row.service_coverage_scope ?? null,
            service_coverage_regions: Array.isArray(row.service_coverage_regions) ? row.service_coverage_regions : null,
            applied_recs: row.applied_recs || null,
            applied_rec_ranks:
              row.applied_rec_ranks && typeof row.applied_rec_ranks === "object" && !Array.isArray(row.applied_rec_ranks)
                ? row.applied_rec_ranks
                : {},
            applied_recs_note: row.applied_recs_note || null,
            proposed_rec_title: row.proposed_rec_title || null,
            proposed_rec_category: row.proposed_rec_category || null,
            proposed_rec_location: row.proposed_rec_location || null,
            proposed_rec_rationale: row.proposed_rec_rationale || null,
            submitted_at: row.submitted_at || null,
            reviewed_at: row.reviewed_at || null,
            reviewer_note: row.review_note || null,
            content_version: row.content_version || 1,
            updated_at: row.updated_at || null,
          };
        })
      );

      profiles.sort((a, b) => {
        const pA = statusPriority[a.review_status] || 99;
        const pB = statusPriority[b.review_status] || 99;
        if (pA !== pB) return pA - pB;

        const timeA = a.submitted_at ? new Date(a.submitted_at).getTime() : 0;
        const timeB = b.submitted_at ? new Date(b.submitted_at).getTime() : 0;
        if (timeA !== timeB) return timeB - timeA;

        return (a.partner_code || "").localeCompare(b.partner_code || "");
      });

      return jsonResponseWithHeaders({
        success: true,
        status_filter: statusParam,
        count: profiles.length,
        profiles,
      }, 200, NO_STORE_HEADERS);
    }

    // 2c. STUDIO / ADMIN ENDPOINTS: /studio/made-in-serbia/*
    if (routePath.startsWith("/studio/made-in-serbia/")) {
      const studioAuth = await verifyAuthoritativeStudioAdmin(req, supabase, deps);
      if (!studioAuth.ok) return studioAuth.response;
      const identity = studioAuth.identity;

      const isReadRoute = routePath === "/studio/made-in-serbia/overview" && method === "GET";
      const requiredMisRoles = isReadRoute ? STUDIO_READ_ROLES : STUDIO_MUTATION_ROLES;
      if (!hasStudioAuthorityForCountry(identity, "RS", requiredMisRoles)) {
        const hasReadOnlyRsGrant = !identity.isGlobalOperator && identity.countryGrants.has("RS");
        return jsonResponseWithHeaders({
          success: false,
          error: hasReadOnlyRsGrant ? "FORBIDDEN" : "COUNTRY_SCOPE_FORBIDDEN",
          message: hasReadOnlyRsGrant
            ? "Your assigned Studio role is read-only and cannot mutate Made in Serbia governance records."
            : "Made in Serbia Studio governance is restricted to authorized RS-scoped operators or Global Super Admin / Creator.",
        }, 403, NO_STORE_HEADERS);
      }

      // GET /studio/made-in-serbia/overview
      if (routePath === "/studio/made-in-serbia/overview" && method === "GET") {
        const [
          { data: flagRow },
          { data: producers, error: pErr },
          { data: products, error: prErr },
          { data: capabilities, error: cErr },
          { data: productRoles, error: rlErr },
          { data: offers, error: oErr },
          { data: productLinks, error: plErr },
          { data: recommendationsList, error: recErr },
        ] = await Promise.all([
          supabase.from("system_settings").select("value").eq("key", "made_in_serbia_supabase_read").maybeSingle(),
          supabase.from("made_in_serbia_producers").select("*").order("created_at", { ascending: true }),
          supabase.from("made_in_serbia_products").select("*, made_in_serbia_producers(id, slug, maker_name, maker_verified, origin_locality, origin_region_code)").order("created_at", { ascending: true }),
          supabase.from("partner_made_in_serbia_capabilities").select("*, partners(id, public_code, name, status, country_code, is_onboarding_template, studio_verification_status)").order("updated_at", { ascending: false }),
          supabase.from("partner_made_in_serbia_product_roles").select("*, partners(id, public_code, name, status, country_code, is_onboarding_template, studio_verification_status), made_in_serbia_products(id, slug, product_name_en)").order("updated_at", { ascending: false }),
          supabase.from("made_in_serbia_offers").select("*, partners(id, public_code, name, status, country_code, is_onboarding_template, studio_verification_status), made_in_serbia_products(id, slug, product_name_en)").order("starts_at", { ascending: true }),
          supabase.from("made_in_serbia_product_recommendations").select("id, product_id, recommendation_id, is_primary, display_order, recommendations(id, source_id, title)").order("display_order", { ascending: true }),
          supabase.from("recommendations").select("id, source_id, title, location").order("source_id", { ascending: true }),
        ]);

        const firstErr = pErr || prErr || cErr || rlErr || oErr || plErr || recErr;
        if (firstErr) {
          return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to load Made in Serbia overview." }, 500, NO_STORE_HEADERS);
        }

        return jsonResponseWithHeaders({
          success: true,
          supabase_read_enabled: String(flagRow?.value || "false").toLowerCase() === "true",
          producers: producers || [],
          products: products || [],
          capabilities: capabilities || [],
          product_roles: productRoles || [],
          offers: offers || [],
          product_links: productLinks || [],
          available_recommendations: recommendationsList || [],
        }, 200, NO_STORE_HEADERS);
      }

      // POST /studio/made-in-serbia/review-capability
      if (routePath === "/studio/made-in-serbia/review-capability" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponseWithHeaders({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
        }
        const { capability_id, new_status, reviewer_note, translation_overrides } = body;
        if (!capability_id || !new_status) {
          return jsonResponseWithHeaders({ success: false, error: "MISSING_FIELDS", message: "capability_id and new_status are required." }, 400, NO_STORE_HEADERS);
        }
        return invokeRpc(
          supabase,
          "review_partner_mis_capability_secure",
          {
            p_capability_id: capability_id,
            p_new_status: new_status,
            p_reviewer_note: reviewer_note || null,
            p_reviewed_by: identity.userId,
            p_translation_overrides: translation_overrides || null,
          },
          NO_STORE_HEADERS
        );
      }

      // POST /studio/made-in-serbia/review-product-role
      if (routePath === "/studio/made-in-serbia/review-product-role" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponseWithHeaders({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
        }
        const { product_role_id, new_status, reviewer_note, curator_locked } = body;
        if (!product_role_id || !new_status) {
          return jsonResponseWithHeaders({ success: false, error: "MISSING_FIELDS", message: "product_role_id and new_status are required." }, 400, NO_STORE_HEADERS);
        }
        return invokeRpc(
          supabase,
          "review_partner_mis_product_role_secure",
          {
            p_product_role_id: product_role_id,
            p_new_status: new_status,
            p_reviewer_note: reviewer_note || null,
            p_curator_locked: Boolean(curator_locked),
            p_reviewed_by: identity.userId,
          },
          NO_STORE_HEADERS
        );
      }

      // POST /studio/made-in-serbia/offer
      if (routePath === "/studio/made-in-serbia/offer" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponseWithHeaders({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
        }
        if (body.action === "update_status") {
          const { offer_id, status, reason } = body;
          if (!offer_id || !status) {
            return jsonResponseWithHeaders({ success: false, error: "MISSING_FIELDS", message: "offer_id and status are required." }, 400, NO_STORE_HEADERS);
          }
          return invokeRpc(
            supabase,
            "update_mis_offer_status_secure",
            {
              p_offer_id: offer_id,
              p_new_status: status,
              p_reason: reason || null,
              p_actor_partner_id: null,
              p_actor_admin_uid: identity.userId,
            },
            NO_STORE_HEADERS
          );
        }

        const offer = isPlainObject(body.offer) ? body.offer : {};
        const offerId = body.offer_id || null;
        if (!offer.product_id || !offer.partner_id || !offer.product_role_id || !offer.starts_at || !offer.ends_at || !offer.request_deadline) {
          return jsonResponseWithHeaders({
            success: false,
            error: "MISSING_FIELDS",
            message: "product_id, partner_id, product_role_id, starts_at, ends_at, and request_deadline are required.",
          }, 400, NO_STORE_HEADERS);
        }

        const misPartnerCheck = await assertPartnerWithinStudioAuthority(
          supabase,
          identity,
          String(offer.partner_id),
          STUDIO_MUTATION_ROLES,
          { rejectTemplate: true }
        );
        if (!misPartnerCheck.ok) return misPartnerCheck.response;
        if (misPartnerCheck.partner.country_code !== "RS") {
          return jsonResponseWithHeaders({
            success: false,
            error: "COUNTRY_SCOPE_FORBIDDEN",
            message: "Made in Serbia offers may only be assigned to Serbian (RS) partners.",
          }, 403, NO_STORE_HEADERS);
        }
        if (misPartnerCheck.partner.status !== "active" || !isPartnerStudioVerified(misPartnerCheck.partner.studio_verification_status)) {
          return jsonResponseWithHeaders({
            success: false,
            error: "PARTNER_NOT_ELIGIBLE",
            message: "Partner must be active and Studio-verified before publishing a Made in Serbia offer.",
          }, 403, NO_STORE_HEADERS);
        }

        const writePayload = {
          product_id: offer.product_id,
          partner_id: offer.partner_id,
          product_role_id: offer.product_role_id,
          offer_type: "scheduled_tasting",
          host_display_name: String(offer.host_display_name || "").trim() || "Verified Host",
          starts_at: offer.starts_at,
          ends_at: offer.ends_at,
          timezone: String(offer.timezone || "Europe/Belgrade"),
          request_deadline: offer.request_deadline,
          venue_name: String(offer.venue_name || "").trim(),
          venue_city: String(offer.venue_city || "").trim(),
          venue_address: offer.venue_address ? String(offer.venue_address).trim() : null,
          languages: Array.isArray(offer.languages) && offer.languages.length > 0 ? offer.languages : ["English"],
          indicative_price_display: String(offer.indicative_price_display || "").trim(),
          inclusions_en: offer.inclusions_en ? String(offer.inclusions_en).trim() : null,
          min_guests: Math.max(1, Number(offer.min_guests || 1)),
          max_guests: offer.max_guests ? Math.max(1, Number(offer.max_guests)) : 8,
          status: ["draft", "published", "full", "cancelled", "suspended"].includes(String(offer.status)) ? String(offer.status) : "draft",
          created_by: identity.userId,
          updated_at: new Date().toISOString(),
        };

        const op = offerId
          ? supabase.from("made_in_serbia_offers").update(writePayload).eq("id", offerId).select("*").single()
          : supabase.from("made_in_serbia_offers").insert(writePayload).select("*").single();

        const { data: savedOffer, error: saveErr } = await op;
        if (saveErr) {
          return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to save Made in Serbia offer." }, 400, NO_STORE_HEADERS);
        }
        return jsonResponseWithHeaders({ success: true, offer: savedOffer }, 200, NO_STORE_HEADERS);
      }

      // POST /studio/made-in-serbia/product-links
      if (routePath === "/studio/made-in-serbia/product-links" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponseWithHeaders({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
        }
        const productId = typeof body.product_id === "string" ? body.product_id.trim() : "";
        const sourceIds: string[] = Array.isArray(body.recommendation_source_ids)
          ? Array.from(
              new Set(
                body.recommendation_source_ids
                  .map((v: unknown) => String(v ?? "").trim())
                  .filter(Boolean)
              )
            )
          : [];
        const primarySourceId =
          typeof body.primary_source_id === "string" && body.primary_source_id.trim()
            ? body.primary_source_id.trim()
            : sourceIds[0] || "";
        const hasRegionalSig = typeof body.regional_signature === "boolean";

        if (!productId) {
          return jsonResponseWithHeaders({ success: false, error: "MISSING_FIELDS", message: "product_id is required." }, 400, NO_STORE_HEADERS);
        }

        // Resolve canonical recommendation UUIDs by source_id
        let resolvedRecs: Array<{ id: string; source_id: string }> = [];
        if (sourceIds.length > 0) {
          const { data: recRows, error: recLookupErr } = await supabase
            .from("recommendations")
            .select("id, source_id")
            .in("source_id", sourceIds);

          if (recLookupErr) {
            return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to resolve recommendation links." }, 500, NO_STORE_HEADERS);
          }
          resolvedRecs = recRows || [];
        }

        const recBySourceId = new Map(resolvedRecs.map((r) => [String(r.source_id), r.id]));
        const orderedLinks = sourceIds
          .map((srcId, idx) => {
            const recUuid = recBySourceId.get(srcId);
            if (!recUuid) return null;
            return {
              product_id: productId,
              recommendation_id: recUuid,
              is_primary: srcId === primarySourceId,
              display_order: idx,
            };
          })
          .filter(Boolean) as Array<{
            product_id: string;
            recommendation_id: string;
            is_primary: boolean;
            display_order: number;
          }>;

        // Replace canonical links for this product in Supabase SSOT
        const { error: delErr } = await supabase
          .from("made_in_serbia_product_recommendations")
          .delete()
          .eq("product_id", productId);

        if (delErr) {
          return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to update product recommendation links." }, 500, NO_STORE_HEADERS);
        }

        if (orderedLinks.length > 0) {
          const { error: insErr } = await supabase
            .from("made_in_serbia_product_recommendations")
            .insert(orderedLinks);
          if (insErr) {
            return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to persist product recommendation links." }, 500, NO_STORE_HEADERS);
          }
        }

        const primaryUuid = primarySourceId ? recBySourceId.get(primarySourceId) || null : null;
        const productUpdate: Record<string, unknown> = {
          primary_recommendation_id: primaryUuid,
          updated_at: new Date().toISOString(),
        };
        if (hasRegionalSig) {
          productUpdate.regional_signature = Boolean(body.regional_signature);
        }

        const { error: prodUpdErr } = await supabase
          .from("made_in_serbia_products")
          .update(productUpdate)
          .eq("id", productId);

        if (prodUpdErr) {
          return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to update Made in Serbia product metadata." }, 500, NO_STORE_HEADERS);
        }

        return jsonResponseWithHeaders({
          success: true,
          product_id: productId,
          linked_count: orderedLinks.length,
          unresolved_source_ids: sourceIds.filter((s) => !recBySourceId.has(s)),
          regional_signature: hasRegionalSig ? Boolean(body.regional_signature) : undefined,
        }, 200, NO_STORE_HEADERS);
      }

      return jsonResponseWithHeaders({ success: false, error: "NOT_FOUND", message: `Studio Made in Serbia route '${pathname}' not found.` }, 404, NO_STORE_HEADERS);
    }

    // 3. OPERATIONAL ENDPOINTS (REQUIRE x-partner-session HEADER)
    const rawToken = req.headers.get("x-partner-session");
    if (!rawToken || !rawToken.trim()) {
      return safeErrorResponse("UNAUTHORIZED", "Missing x-partner-session header credential.", 401);
    }

    const tokenHash = await sha256Hex(rawToken.trim());

    let sessionRpcRes: { data: any; error: any };
    try {
      sessionRpcRes = await supabase.rpc("validate_partner_session", { p_token_hash: tokenHash });
    } catch {
      return safeErrorResponse("SESSION_VALIDATION_UNAVAILABLE", "Unable to validate partner session right now.", 503);
    }

    const { data: sessionData, error: sessionErr } = sessionRpcRes || {};
    if (sessionErr) {
      return safeErrorResponse("SESSION_VALIDATION_UNAVAILABLE", "Unable to validate partner session right now.", 503);
    }
    if (!isPlainObject(sessionData) || typeof sessionData.valid !== "boolean") {
      return safeErrorResponse("INVALID_BACKEND_RESPONSE", "Unexpected session validation response.", 502);
    }
    if (!sessionData.valid || typeof sessionData.partner_id !== "string" || !sessionData.partner_id.trim()) {
      const errCode = typeof sessionData.error_code === "string" && sessionData.error_code.trim()
        ? sessionData.error_code.trim()
        : "UNAUTHORIZED";
      return safeErrorResponse(
        errCode,
        sanitizeSafeMessage(sessionData.message, "Invalid or expired partner session."),
        401
      );
    }

    if (
      typeof sessionData.is_onboarding_template !== "boolean" ||
      typeof sessionData.must_change_pin !== "boolean"
    ) {
      return safeErrorResponse(
        "INVALID_BACKEND_RESPONSE",
        "Unexpected session validation response.",
        502
      );
    }

    const partnerId = sessionData.partner_id;
    const isTemplateSession = sessionData.is_onboarding_template;
    const mustChangePin = sessionData.must_change_pin;

    const isLogoutRoute = routePath === "/logout" && method === "POST";
    const isMeRoute = routePath === "/me" && method === "GET";
    const isChangePinRoute = routePath === "/change-pin" && method === "POST";

    // STRICT SESSION CONFINEMENT (Stage P2.2A):
    // 1. Template sessions: ONLY /onboarding/complete (handled above), minimal GET /me, and POST /logout.
    if (isTemplateSession) {
      if (isChangePinRoute) {
        return safeErrorResponse(
          "TEMPLATE_USE_ONBOARDING_RPC",
          "Shared onboarding accounts must complete registration through /onboarding/complete.",
          403
        );
      }
      if (!isLogoutRoute && !isMeRoute) {
        return safeErrorResponse(
          "TEMPLATE_SESSION_RESTRICTED",
          "Onboarding template sessions cannot access operational partner endpoints.",
          403
        );
      }
    }

    // 2. Individual sessions requiring mandatory PIN replacement: ONLY minimal GET /me, POST /logout, POST /change-pin.
    if (!isTemplateSession && mustChangePin) {
      if (!isLogoutRoute && !isMeRoute && !isChangePinRoute) {
        return safeErrorResponse(
          "PIN_CHANGE_REQUIRED",
          "You must replace your temporary PIN before accessing partner portal features.",
          403
        );
      }
    }

    // ENDPOINT: /assigned-recommendations (GET)
    // partnerId comes exclusively from validate_partner_session above.
    if (routePath === "/assigned-recommendations" && method === "GET") {
      if (typeof partnerId !== "string" || !partnerId.trim()) {
        return safeErrorResponse("UNAUTHORIZED", "Invalid partner session identity.", 401);
      }

      const { data: assignments, error: assignErr } = await supabase
        .from("recommendation_partner_eligibility")
        .select("id, recommendation_id, priority_rank, qualification_state, participation_state, routing_state, passport_state, updated_at")
        .eq("partner_id", partnerId)
        .eq("qualification_state", "idemo_selected")
        .eq("routing_state", "active")
        .in("participation_state", ["introduction_ready", "introduced", "confirmed"]);

      if (assignErr) {
        return safeErrorResponse("DATABASE_ERROR", "Unable to load assigned recommendations.", 500);
      }

      const rawRows = assignments || [];
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const uuidKeys = Array.from(
        new Set(
          rawRows
            .map((r: any) => String(r.recommendation_id || "").trim())
            .filter((k: string) => uuidPattern.test(k))
        )
      );

      const uuidToSourceId = new Map<string, string>();
      if (uuidKeys.length > 0) {
        const { data: recRows } = await supabase
          .from("recommendations")
          .select("id, source_id")
          .in("id", uuidKeys);

        for (const rec of recRows || []) {
          const recUuid = String((rec as any).id || "").trim();
          const recSourceId = typeof (rec as any).source_id === "string" ? (rec as any).source_id.trim() : "";
          if (recUuid && recSourceId) {
            uuidToSourceId.set(recUuid, recSourceId);
          }
        }
      }

      const enrichedAssignments = rawRows.map((row: any) => {
        const rawRecId = String(row.recommendation_id || "").trim();
        const mappedSourceId = uuidToSourceId.get(rawRecId) || null;
        return {
          ...row,
          // Preserve source_id in recommendation_id for cached legacy Partner Portal clients during deployment transition
          recommendation_id: mappedSourceId || rawRecId,
          canonical_recommendation_id: rawRecId,
          recommendation_source_id: mappedSourceId,
        };
      });

      return jsonResponse({
        success: true,
        partner_id: partnerId,
        assignments: enrichedAssignments,
      });
    }

    // ENDPOINT: /logout
    if (isLogoutRoute) {
      await supabase.rpc("revoke_partner_session", { p_token_hash: tokenHash });
      return jsonResponseWithHeaders({ success: true, message: "Logged out successfully." }, 200, NO_STORE_HEADERS);
    }

    // ENDPOINT: /me
    if (isMeRoute) {
      // Minimal allowlisted profile for restricted onboarding template sessions (zero operational/profile DB reads)
      if (isTemplateSession) {
        const tplCountry =
          typeof sessionData.onboarding_country_code === "string" && sessionData.onboarding_country_code.trim()
            ? sessionData.onboarding_country_code.trim().toUpperCase()
            : typeof sessionData.country_code === "string" && sessionData.country_code.trim()
              ? sessionData.country_code.trim().toUpperCase()
              : null;
        return jsonResponseWithHeaders(
          {
            success: true,
            partner: {
              id: partnerId,
              public_code: typeof sessionData.public_code === "string" ? sessionData.public_code : null,
              name: typeof sessionData.name === "string" ? sessionData.name : null,
              country_code: tplCountry,
              onboarding_country_code: tplCountry,
              is_onboarding_template: true,
              must_change_pin: true,
              expires_at: sessionData.expires_at ?? null,
            },
          },
          200,
          NO_STORE_HEADERS
        );
      }

      // Minimal allowlisted profile for individual sessions requiring mandatory PIN replacement
      if (mustChangePin) {
        const indCountry =
          typeof sessionData.country_code === "string" && sessionData.country_code.trim()
            ? sessionData.country_code.trim().toUpperCase()
            : null;
        return jsonResponseWithHeaders(
          {
            success: true,
            partner: {
              id: partnerId,
              public_code: typeof sessionData.public_code === "string" ? sessionData.public_code : null,
              name: typeof sessionData.name === "string" ? sessionData.name : null,
              country_code: indCountry,
              status: "active",
              is_onboarding_template: false,
              must_change_pin: true,
              expires_at: sessionData.expires_at ?? null,
            },
          },
          200,
          NO_STORE_HEADERS
        );
      }

      const { data: partnerRow } = await supabase
        .from("partners")
        .select("id, public_code, name, country_code, status, is_open_for_inquiries, contact_preference, must_change_pin, contact_phone, contact_email")
        .eq("id", partnerId)
        .single();

      const { data: profileContent } = await supabase
        .from("partner_profile_content")
        .select("draft_contact_phone, draft_contact_email, published_contact_phone, published_contact_email")
        .eq("partner_id", partnerId)
        .maybeSingle();

      return jsonResponse({
        success: true,
        partner: {
          id: partnerId,
          public_code: partnerRow?.public_code || sessionData.public_code,
          name: partnerRow?.name || sessionData.name,
          country_code: partnerRow?.country_code ? String(partnerRow.country_code).trim().toUpperCase() : null,
          status: partnerRow?.status || sessionData.status || "active",
          is_open_for_inquiries: partnerRow?.is_open_for_inquiries ?? true,
          contact_preference: partnerRow?.contact_preference || "WhatsApp",
          is_onboarding_template: false,
          must_change_pin: sessionData.must_change_pin,
          expires_at: sessionData.expires_at,
          contact_phone: profileContent?.published_contact_phone || profileContent?.draft_contact_phone || partnerRow?.contact_phone || null,
          contact_email: profileContent?.published_contact_email || profileContent?.draft_contact_email || partnerRow?.contact_email || null,
        },
      });
    }

    // ENDPOINT: /me/contact (POST)
    if (routePath.toLowerCase() === "/me/contact" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { contact_phone, contact_email } = body;

      return invokeRpc(supabase, "update_partner_professional_contact_secure", {
        p_partner_id: partnerId,
        p_contact_phone: contact_phone !== undefined && contact_phone !== null ? String(contact_phone).trim() : null,
        p_contact_email: contact_email !== undefined && contact_email !== null ? String(contact_email).trim() : null,
      });
    }

    // ENDPOINT: /change-pin (POST — INDIVIDUAL PARTNERS ONLY; TEMPLATES REJECTED ABOVE)
    if (isChangePinRoute) {
      let body: any;
      try {
        body = await req.json();
      } catch {
        return safeErrorResponse("INVALID_REQUEST", "Invalid JSON request body.", 400);
      }
      if (!isPlainObject(body)) {
        return safeErrorResponse("INVALID_REQUEST", "Invalid request body.", 400);
      }

      const currentPin = typeof body.current_pin === "string" ? body.current_pin.trim() : "";
      const newPin = typeof body.new_pin === "string" ? body.new_pin.trim() : "";
      const confirmNewPin = typeof body.confirm_new_pin === "string" ? body.confirm_new_pin.trim() : "";
      const partnerName = typeof body.partner_name === "string" && body.partner_name.trim()
        ? body.partner_name.trim()
        : null;

      if (!currentPin || !newPin || !confirmNewPin) {
        return safeErrorResponse(
          "MISSING_FIELDS",
          "Trenutni PIN, novi PIN i potvrda novog PIN-a su obavezni.",
          400
        );
      }

      if (partnerName && partnerName.length > 16) {
        return safeErrorResponse(
          "NAME_TOO_LONG",
          "Naziv partnera ne može biti duži od 16 karaktera.",
          400
        );
      }

      let pinRpcRes: { data: any; error: any };
      try {
        pinRpcRes = await supabase.rpc("change_partner_pin_secure", {
          p_partner_id: partnerId,
          p_current_pin: currentPin,
          p_new_pin: newPin,
          p_confirm_new_pin: confirmNewPin,
          p_partner_name: partnerName,
        });
      } catch {
        return safeErrorResponse("BACKEND_UNAVAILABLE", "PIN update service is temporarily unavailable.", 503);
      }

      const { data: pinData, error: pinErr } = pinRpcRes || {};
      if (pinErr) {
        return safeErrorResponse("DATABASE_ERROR", "Unable to update PIN right now.", 502);
      }
      if (!isPlainObject(pinData) || typeof pinData.success !== "boolean") {
        return safeErrorResponse("INVALID_BACKEND_RESPONSE", "Unexpected PIN update response.", 502);
      }

      if (!pinData.success) {
        const errCode =
          typeof pinData.error_code === "string" && pinData.error_code.trim()
            ? pinData.error_code.trim()
            : typeof pinData.error === "string" && pinData.error.trim()
              ? pinData.error.trim()
              : "PIN_CHANGE_FAILED";
        return safeErrorResponse(
          errCode,
          sanitizeSafeMessage(pinData.message, "PIN could not be updated."),
          mapChangePinErrorStatus(errCode)
        );
      }

      try {
        await supabase.rpc("revoke_partner_session", { p_token_hash: tokenHash });
      } catch {
        // change_partner_pin_secure already revokes partner sessions atomically in SQL.
      }

      let confirmedPartnerRow: any = null;
      try {
        const partnerLookup = await supabase
          .from("partners")
          .select("name, public_code, country_code")
          .eq("id", partnerId)
          .maybeSingle();
        if (!partnerLookup?.error && isPlainObject(partnerLookup?.data)) {
          confirmedPartnerRow = partnerLookup.data;
        }
      } catch {
        confirmedPartnerRow = null;
      }

      const confirmedPublicCode =
        typeof confirmedPartnerRow?.public_code === "string" && confirmedPartnerRow.public_code.trim()
          ? confirmedPartnerRow.public_code.trim()
          : typeof pinData.public_code === "string" && pinData.public_code.trim()
            ? pinData.public_code.trim()
            : sessionData.public_code ?? null;
      const confirmedName =
        typeof confirmedPartnerRow?.name === "string" && confirmedPartnerRow.name.trim()
          ? confirmedPartnerRow.name.trim()
          : typeof pinData.name === "string" && pinData.name.trim()
            ? pinData.name.trim()
            : partnerName ?? sessionData.name ?? null;

      return jsonResponseWithHeaders(
        {
          success: true,
          code: typeof pinData.code === "string" ? pinData.code : "PIN_CHANGED_REAUTHENTICATION_REQUIRED",
          public_code: confirmedPublicCode,
          name: confirmedName,
          message: sanitizeSafeMessage(
            pinData.message,
            "PIN uspešno promenjen. Molimo prijavite se ponovo sa novim PIN-om."
          ),
        },
        200,
        NO_STORE_HEADERS
      );
    }

    // ENDPOINT: /opportunities (GET)
    if (routePath === "/opportunities" && method === "GET") {
      const scope = url.searchParams.get("scope") || "new";
      let oppRpcRes: { data: any; error: any };
      try {
        oppRpcRes = await supabase.rpc("get_partner_opportunities_secure", {
          p_partner_id: partnerId,
          p_scope: scope,
        });
      } catch {
        return safeErrorResponse("BACKEND_UNAVAILABLE", "Unable to load opportunities right now.", 503);
      }

      const { data, error } = oppRpcRes || {};
      if (error) {
        return safeErrorResponse("DATABASE_ERROR", "Unable to load opportunities right now.", 502);
      }

      if (!isPlainObject(data) || typeof data.success !== "boolean") {
        return safeErrorResponse("INVALID_BACKEND_RESPONSE", "Unexpected opportunities service response.", 502);
      }

      // NEVER convert a failed business operation into a misleading successful empty response
      if (!data.success) {
        const errCode =
          typeof data.error_code === "string" && data.error_code.trim()
            ? data.error_code.trim()
            : typeof data.code === "string" && data.code.trim()
              ? data.code.trim()
              : typeof data.error === "string" && data.error.trim()
                ? data.error.trim()
                : "";
        if (!errCode) {
          return safeErrorResponse("INVALID_BACKEND_RESPONSE", "Unexpected opportunities service response.", 502);
        }
        return safeErrorResponse(
          errCode,
          sanitizeSafeMessage(data.message, "Opportunities are unavailable for this account."),
          mapOpportunitiesErrorStatus(errCode)
        );
      }

      if (!Array.isArray(data.opportunities)) {
        return safeErrorResponse("INVALID_BACKEND_RESPONSE", "Unexpected opportunities payload.", 502);
      }

      return jsonResponse({ success: true, scope, opportunities: data.opportunities });
    }

    // ENDPOINT: /opportunities/view (POST)
    if (routePath === "/opportunities/view" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { match_id } = body;

      if (!match_id) {
        return jsonResponse({ success: false, error: "MISSING_MATCH_ID", message: "match_id is required." }, 400);
      }

      return invokeRpc(supabase, "view_partner_opportunity_secure", {
        p_partner_id: partnerId,
        p_match_id: match_id,
      });
    }

    // ENDPOINT: /profile-content (GET)
    if (routePath === "/profile-content" && method === "GET") {
      try {
        const { data: profileContent, error: contentErr } = await supabase
          .from("partner_profile_content")
          .select("*")
          .eq("partner_id", partnerId)
          .maybeSingle();

        if (contentErr) {
          return jsonResponse({ success: false, error: "DATABASE_ERROR", message: contentErr.message }, 500);
        }

        let draftPhotoSignedUrl: string | null = null;
        let publishedPhotoSignedUrl: string | null = null;

        if (profileContent?.draft_photo_path) {
          const rawDraftPath = String(profileContent.draft_photo_path).trim();
          if (
            rawDraftPath.startsWith("/") ||
            rawDraftPath.startsWith("http://") ||
            rawDraftPath.startsWith("https://") ||
            rawDraftPath.startsWith("data:")
          ) {
            draftPhotoSignedUrl = rawDraftPath;
          } else {
            try {
              const { data: signedData, error: signedErr } = await supabase.storage
                .from("partner-passports")
                .createSignedUrl(rawDraftPath, 3600);
              if (!signedErr && signedData?.signedUrl) {
                draftPhotoSignedUrl = signedData.signedUrl;
              }
            } catch {
              draftPhotoSignedUrl = null;
            }
          }
        }

        if (profileContent?.published_photo_path) {
          const rawPubPath = String(profileContent.published_photo_path).trim();
          if (
            rawPubPath.startsWith("/") ||
            rawPubPath.startsWith("http://") ||
            rawPubPath.startsWith("https://") ||
            rawPubPath.startsWith("data:")
          ) {
            publishedPhotoSignedUrl = rawPubPath;
          } else {
            try {
              const { data: signedData, error: signedErr } = await supabase.storage
                .from("partner-passports")
                .createSignedUrl(rawPubPath, 3600);
              if (!signedErr && signedData?.signedUrl) {
                publishedPhotoSignedUrl = signedData.signedUrl;
              }
            } catch {
              publishedPhotoSignedUrl = null;
            }
          }
        }

        const defaultContent = {
          partner_id: partnerId,
          intro_draft: null,
          draft_photo_path: null,
          draft_photo_mime: null,
          intro_published: null,
          published_photo_path: null,
          published_photo_mime: null,
          review_status: "draft",
          photo_consent_given: false,
          photo_consent_at: null,
          photo_consent_withdrawn_at: null,
          submitted_at: null,
          reviewed_at: null,
          reviewed_by: null,
          review_note: null,
          draft_contact_phone: null,
          draft_contact_email: null,
          published_contact_phone: null,
          published_contact_email: null,
          canonical_region: null,
          service_coverage_scope: null,
          service_coverage_regions: null,
          applied_recs: null,
          applied_rec_ranks: {},
          applied_recs_note: null,
          partner_type: "Individual",
          website: null,
          guide_licence: null,
          pib: null,
          languages: [],
          transport_capacity: "none",
          transport_arrangement: null,
          transport_capacities: null,
          notice_window: "24h",
          medical_credentials: null,
          medical_verification_status: "not_applicable",
          hospitality_profile_draft: null,
          hospitality_profile_published: null,
          hospitality_verification_status: "not_applicable",
          content_version: 1,
        };

        const mergedContent = profileContent
          ? {
              ...defaultContent,
              ...profileContent,
              languages: Array.isArray(profileContent.languages) ? profileContent.languages : [],
              transport_arrangement: profileContent.transport_arrangement ?? null,
              transport_capacities: Array.isArray(profileContent.transport_capacities)
                ? profileContent.transport_capacities
                : null,
              service_coverage_scope: profileContent.service_coverage_scope ?? null,
              service_coverage_regions: Array.isArray(profileContent.service_coverage_regions)
                ? profileContent.service_coverage_regions
                : null,
              medical_credentials:
                profileContent.medical_credentials &&
                typeof profileContent.medical_credentials === "object" &&
                !Array.isArray(profileContent.medical_credentials)
                  ? profileContent.medical_credentials
                  : null,
              medical_verification_status: profileContent.medical_verification_status || "not_applicable",
              hospitality_profile_draft:
                profileContent.hospitality_profile_draft &&
                typeof profileContent.hospitality_profile_draft === "object" &&
                !Array.isArray(profileContent.hospitality_profile_draft)
                  ? profileContent.hospitality_profile_draft
                  : null,
              hospitality_profile_published:
                profileContent.hospitality_profile_published &&
                typeof profileContent.hospitality_profile_published === "object" &&
                !Array.isArray(profileContent.hospitality_profile_published)
                  ? profileContent.hospitality_profile_published
                  : null,
              hospitality_verification_status: profileContent.hospitality_verification_status || "not_applicable",
              applied_rec_ranks:
                profileContent.applied_rec_ranks &&
                typeof profileContent.applied_rec_ranks === "object" &&
                !Array.isArray(profileContent.applied_rec_ranks)
                  ? profileContent.applied_rec_ranks
                  : {},
            }
          : defaultContent;

        return jsonResponse({
          success: true,
          partner_id: partnerId,
          content: {
            ...mergedContent,
            draft_photo_signed_url: draftPhotoSignedUrl,
            published_photo_signed_url: publishedPhotoSignedUrl,
          },
        });
      } catch (err: any) {
        return jsonResponse({
          success: false,
          error: "SERVER_ERROR",
          message: err?.message || "Internal server error fetching partner profile content.",
        }, 500);
      }
    }

    // ENDPOINT: /profile-content/upload-authorize (POST)
    if (routePath === "/profile-content/upload-authorize" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { mime_type, file_size, asset_scope } = body;

      const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
      if (!mime_type || !allowedMimes.includes(mime_type)) {
        return jsonResponse({ success: false, error: "INVALID_MIME_TYPE", message: "Only JPG, PNG, and WebP images are allowed." }, 400);
      }

      if (file_size && file_size > 5 * 1024 * 1024) {
        return jsonResponse({ success: false, error: "FILE_TOO_LARGE", message: "Image size must not exceed 5 MB." }, 400);
      }

      const ext = mime_type === "image/jpeg" ? "jpg" : mime_type === "image/png" ? "png" : "webp";
      const opaqueRandomId = crypto.randomUUID().replace(/-/g, "");
      const storagePath =
        asset_scope === "hospitality"
          ? `${partnerId}/hospitality/${opaqueRandomId}.${ext}`
          : `drafts/${opaqueRandomId}.${ext}`;

      const { data: issueData, error: issueErr } = await supabase.rpc(
        "issue_partner_profile_upload_authorization_secure",
        {
          p_partner_id: partnerId,
          p_object_path: storagePath,
          p_expected_mime: mime_type,
          p_max_size_bytes: file_size || 5 * 1024 * 1024,
          p_ttl_seconds: 900,
        }
      );

      if (issueErr || !issueData?.success) {
        return jsonResponse({
          success: false,
          error: issueData?.error || "AUTHORIZATION_ISSUE_FAILED",
          message: issueData?.message || issueErr?.message || "Failed to issue upload authorization.",
        }, 400);
      }

      const { data: uploadData, error: uploadErr } = await supabase.storage
        .from("partner-passports")
        .createSignedUploadUrl(storagePath);

      if (uploadErr || !uploadData?.signedUrl) {
        if (issueData?.authorization_id) {
          await supabase.from("partner_profile_upload_authorizations").delete().eq("id", issueData.authorization_id);
        }
        return jsonResponse({ success: false, error: "STORAGE_ERROR", message: uploadErr?.message || "Failed to generate signed upload URL." }, 500);
      }

      return jsonResponse({
        success: true,
        upload_url: uploadData.signedUrl,
        path: storagePath,
        mime_type,
      });
    }

    // ENDPOINT: /profile-content/draft (POST)
    if (routePath === "/profile-content/draft" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const {
        intro_draft,
        draft_photo_path,
        draft_photo_mime,
        photo_consent,
        photo_consent_given,
        draft_contact_phone,
        draft_contact_email,
        proposed_rec_title,
        proposed_rec_category,
        proposed_rec_location,
        proposed_rec_rationale,
        applied_recs,
        applied_rec_ranks,
        applied_recs_note,
        canonical_region,
        service_coverage_scope,
        service_coverage_regions,
        partner_type,
        website,
        guide_licence,
        pib,
        languages,
        transport_capacity,
        transport_arrangement,
        transport_capacities,
        notice_window,
        medical_credentials,
        hospitality_profile_draft,
      } = body;

      if (draft_photo_path) {
        if (!draft_photo_mime || !draft_photo_mime.trim()) {
          return jsonResponse({ success: false, error: "MIME_REQUIRED", message: "draft_photo_mime is mandatory when draft_photo_path is provided." }, 400);
        }

        const { data: blob, error: downloadErr } = await supabase.storage
          .from("partner-passports")
          .download(draft_photo_path);

        if (downloadErr || !blob) {
          return jsonResponse({ success: false, error: "STORAGE_READ_ERROR", message: downloadErr?.message || "Failed to download uploaded draft image for verification." }, 400);
        }

        if (blob.size > 5 * 1024 * 1024) {
          await supabase.storage.from("partner-passports").remove([draft_photo_path]);
          return jsonResponse({ success: false, error: "FILE_TOO_LARGE", message: `Actual stored object byte size (${blob.size} bytes) exceeds maximum 5 MB limit.` }, 400);
        }

        const arrayBuffer = await blob.arrayBuffer();
        const headerBytes = new Uint8Array(arrayBuffer);
        const sigResult = validateImageBinarySignature(headerBytes, draft_photo_mime || "");

        if (!sigResult.valid) {
          await supabase.storage.from("partner-passports").remove([draft_photo_path]);
          return jsonResponse({ success: false, error: "INVALID_FILE_SIGNATURE", message: sigResult.error || "Uploaded file binary magic bytes failed validation." }, 400);
        }
      }

      const upsertPayload: Record<string, unknown> = {
        partner_id: partnerId,
        updated_at: new Date().toISOString(),
      };

      if (intro_draft !== undefined) {
        upsertPayload.intro_draft = intro_draft || null;
      }
      if (draft_photo_path !== undefined) {
        upsertPayload.draft_photo_path = draft_photo_path || null;
      }
      if (draft_photo_mime !== undefined) {
        upsertPayload.draft_photo_mime = draft_photo_mime || null;
      }
      if (photo_consent !== undefined || photo_consent_given !== undefined) {
        upsertPayload.photo_consent_given = !!(photo_consent ?? photo_consent_given);
      }
      if (draft_contact_phone !== undefined) {
        upsertPayload.draft_contact_phone = draft_contact_phone !== null ? String(draft_contact_phone).trim() || null : null;
      }
      if (draft_contact_email !== undefined) {
        upsertPayload.draft_contact_email = draft_contact_email !== null ? String(draft_contact_email).trim() || null : null;
      }
      if (proposed_rec_title !== undefined) {
        upsertPayload.proposed_rec_title = proposed_rec_title !== null ? String(proposed_rec_title).trim() || null : null;
      }
      if (proposed_rec_category !== undefined) {
        upsertPayload.proposed_rec_category = proposed_rec_category !== null ? String(proposed_rec_category).trim() || null : null;
      }
      if (proposed_rec_location !== undefined) {
        upsertPayload.proposed_rec_location = proposed_rec_location !== null ? String(proposed_rec_location).trim() || null : null;
      }
      if (proposed_rec_rationale !== undefined) {
        upsertPayload.proposed_rec_rationale = proposed_rec_rationale !== null ? String(proposed_rec_rationale).trim() || null : null;
      }
      if (applied_recs !== undefined) {
        const cleanedAppliedRecs = Array.isArray(applied_recs)
          ? applied_recs.map((r: unknown) => String(r).trim()).filter(Boolean)
          : null;

        if (cleanedAppliedRecs && cleanedAppliedRecs.length > 0) {
          const { data: exclusiveRows, error: exclErr } = await supabase
            .from("recommendations")
            .select("id, source_id, exclusive_partner_id, is_partner_proprietary")
            .not("exclusive_partner_id", "is", null);

          if (!exclErr && Array.isArray(exclusiveRows) && exclusiveRows.length > 0) {
            const blockedIds = cleanedAppliedRecs.filter((requestedId: string) =>
              exclusiveRows.some(
                (row: any) =>
                  (row.source_id === requestedId || String(row.id) === requestedId) &&
                  row.exclusive_partner_id &&
                  String(row.exclusive_partner_id) !== String(partnerId)
              )
            );
            if (blockedIds.length > 0) {
              return jsonResponse({
                success: false,
                error: "PROPRIETARY_RECOMMENDATION_LOCKED",
                message: "One or more selected recommendations are proprietary to their proposing partner and cannot be requested by another partner.",
                blocked_ids: blockedIds,
              }, 400);
            }
          }
        }

        upsertPayload.applied_recs = cleanedAppliedRecs;
      }
      if (applied_rec_ranks !== undefined) {
        if (applied_rec_ranks && typeof applied_rec_ranks === "object" && !Array.isArray(applied_rec_ranks)) {
          const sanitizedRanks: Record<string, number> = {};
          for (const [k, v] of Object.entries(applied_rec_ranks as Record<string, unknown>)) {
            const recKey = String(k).trim();
            const rankNum = Number(v);
            if (recKey && [1, 2, 3].includes(rankNum)) {
              sanitizedRanks[recKey] = rankNum;
            }
          }
          upsertPayload.applied_rec_ranks = sanitizedRanks;
        } else if (applied_rec_ranks === null) {
          upsertPayload.applied_rec_ranks = {};
        }
      }
      if (applied_recs_note !== undefined) {
        upsertPayload.applied_recs_note = applied_recs_note !== null ? String(applied_recs_note).trim() || null : null;
      }
      if (canonical_region !== undefined) {
        upsertPayload.canonical_region = canonical_region !== null ? String(canonical_region).trim() || null : null;
      }
      if (partner_type !== undefined) {
        upsertPayload.partner_type =
          partner_type && String(partner_type).trim().toLowerCase() === "organisation"
            ? "Organisation"
            : "Individual";
      }
      if (website !== undefined) {
        upsertPayload.website = website !== null ? String(website).trim() || null : null;
      }
      if (guide_licence !== undefined) {
        upsertPayload.guide_licence = guide_licence !== null ? String(guide_licence).trim() || null : null;
      }
      if (pib !== undefined) {
        upsertPayload.pib = pib !== null ? String(pib).trim() || null : null;
      }
      if (languages !== undefined) {
        upsertPayload.languages = Array.isArray(languages)
          ? languages.map((l: unknown) => String(l).trim()).filter(Boolean)
          : [];
      }
      const allowedArrangements = ["own_fleet", "licensed_carriers", "own_and_licensed", "none"];
      const allowedCapacityCategories = ["1-4", "5-8", "9-19", "20+"];
      const allowedCoverageScopes = ["regional", "nationwide"];
      const allowedCanonicalRegions = [
        // Serbia
        "sa-belgrade-001",
        "sa-novisad-002",
        "sa-west-003",
        "sa-sumadija-004",
        "sa-east-005",
        "sa-south-006",
        // Montenegro
        "sa-me-boka-kotor",
        "sa-me-budva-riviera",
        "sa-me-lovcen-cetinje",
        "sa-me-durmitor-tara",
        "sa-me-skadar-podgorica",
        "sa-me-ulcinj-bar",
        // Croatia
        "sa-hr-dubrovnik-south",
        "sa-hr-split-dalmatia",
        "sa-hr-istria-rovinj",
        "sa-hr-zagreb-continental",
        "sa-hr-kvarner-opatija",
        "sa-hr-zadar-plitvice",
        // Hungary
        "sa-hu-budapest-danube",
        "sa-hu-balaton-tihany",
        "sa-hu-tokaj-northeast",
        "sa-hu-eger-bukk",
        "sa-hu-pecs-villany",
        "sa-hu-gyor-pannonhalma",
      ];
      const inferCountryCodeFromCanonicalRegion = (regionVal: unknown): "RS" | "ME" | "HR" | "HU" | null => {
        if (typeof regionVal !== "string") return null;
        const r = regionVal.trim().toLowerCase();
        if (!r) return null;
        if (r.startsWith("sa-me-")) return "ME";
        if (r.startsWith("sa-hr-")) return "HR";
        if (r.startsWith("sa-hu-")) return "HU";
        if (
          r === "sa-belgrade-001" ||
          r === "sa-novisad-002" ||
          r === "sa-west-003" ||
          r === "sa-sumadija-004" ||
          r === "sa-east-005" ||
          r === "sa-south-006"
        ) {
          return "RS";
        }
        return null;
      };

      let normalizedArrangement: string | null | undefined = undefined;
      if (transport_arrangement !== undefined) {
        if (transport_arrangement === null || String(transport_arrangement).trim() === "") {
          normalizedArrangement = null;
        } else {
          const cleanArr = String(transport_arrangement).trim();
          if (!allowedArrangements.includes(cleanArr)) {
            return jsonResponse({
              success: false,
              error: "INVALID_TRANSPORT_ARRANGEMENT",
              message: `transport_arrangement must be one of: ${allowedArrangements.join(", ")}`,
            }, 400);
          }
          normalizedArrangement = cleanArr;
        }
        upsertPayload.transport_arrangement = normalizedArrangement;
      }

      if (transport_capacities !== undefined || normalizedArrangement === "none") {
        if (normalizedArrangement === "none") {
          upsertPayload.transport_capacities = [];
          upsertPayload.transport_capacity = "none";
        } else if (transport_capacities === null) {
          if (normalizedArrangement && normalizedArrangement !== "none") {
            return jsonResponse({
              success: false,
              error: "TRANSPORT_CAPACITY_REQUIRED",
              message: "At least one transport capacity category is required when transport is offered.",
            }, 400);
          }
          upsertPayload.transport_capacities = null;
        } else if (Array.isArray(transport_capacities)) {
          const seen = new Set<string>();
          for (const rawCap of transport_capacities) {
            const c = String(rawCap).trim();
            if (!allowedCapacityCategories.includes(c)) {
              return jsonResponse({
                success: false,
                error: "INVALID_TRANSPORT_CAPACITY",
                message: `Unsupported transport capacity category: ${c}`,
              }, 400);
            }
            seen.add(c);
          }
          const orderedCaps = allowedCapacityCategories.filter((c) => seen.has(c));
          if (normalizedArrangement && normalizedArrangement !== "none" && orderedCaps.length === 0) {
            return jsonResponse({
              success: false,
              error: "TRANSPORT_CAPACITY_REQUIRED",
              message: "At least one transport capacity category is required when transport is offered.",
            }, 400);
          }
          upsertPayload.transport_capacities = orderedCaps;
          if (orderedCaps.length > 0) {
            upsertPayload.transport_capacity = orderedCaps[orderedCaps.length - 1];
          } else if (transport_capacity === undefined) {
            upsertPayload.transport_capacity = "none";
          }
        } else {
          return jsonResponse({
            success: false,
            error: "INVALID_TRANSPORT_CAPACITIES",
            message: "transport_capacities must be an array or null.",
          }, 400);
        }
      }

      if (transport_capacity !== undefined && upsertPayload.transport_capacity === undefined) {
        upsertPayload.transport_capacity =
          transport_capacity !== null && String(transport_capacity).trim() !== ""
            ? String(transport_capacity).trim()
            : "none";
      }

      let normalizedCoverageScope: string | null | undefined = undefined;
      if (service_coverage_scope !== undefined) {
        if (service_coverage_scope === null || String(service_coverage_scope).trim() === "") {
          normalizedCoverageScope = null;
        } else {
          const cleanScope = String(service_coverage_scope).trim();
          if (!allowedCoverageScopes.includes(cleanScope)) {
            return jsonResponse({
              success: false,
              error: "INVALID_SERVICE_COVERAGE_SCOPE",
              message: `service_coverage_scope must be one of: ${allowedCoverageScopes.join(", ")}`,
            }, 400);
          }
          normalizedCoverageScope = cleanScope;
        }
        upsertPayload.service_coverage_scope = normalizedCoverageScope;
      }

      // Dynamic country-aware region allowlist: union of canonical regions + active public.service_areas
      const { data: dbServiceAreas } = await supabase
        .from("service_areas")
        .select("id, slug, country_code");
      const { data: currentPartnerRow } = await supabase
        .from("partners")
        .select("country_code")
        .eq("id", partnerId)
        .maybeSingle();
      const partnerAuthorisedCountry = currentPartnerRow?.country_code
        ? String(currentPartnerRow.country_code).trim().toUpperCase()
        : null;

      const dynamicRegionCountryMap = new Map<string, string>();
      for (const r of allowedCanonicalRegions) {
        const inferred = inferCountryCodeFromCanonicalRegion(r);
        if (inferred) dynamicRegionCountryMap.set(r, inferred);
      }
      for (const sa of dbServiceAreas || []) {
        const cc = String(sa?.country_code || "").trim().toUpperCase();
        if (!cc) continue;
        if (sa?.id) dynamicRegionCountryMap.set(String(sa.id).trim(), cc);
        if (sa?.slug) dynamicRegionCountryMap.set(String(sa.slug).trim(), cc);
      }

      if (upsertPayload.canonical_region && typeof upsertPayload.canonical_region === "string") {
        const crCountry = dynamicRegionCountryMap.get(upsertPayload.canonical_region);
        if (crCountry && partnerAuthorisedCountry && crCountry !== partnerAuthorisedCountry) {
          return jsonResponse({
            success: false,
            error: "CROSS_COUNTRY_REGION_FORBIDDEN",
            message: "Base region must belong to your partner profile's authorised country.",
          }, 403);
        }
      }

      if (service_coverage_regions !== undefined || normalizedCoverageScope !== undefined) {
        if (normalizedCoverageScope === "nationwide") {
          upsertPayload.service_coverage_regions = [];
        } else if (normalizedCoverageScope === null && (service_coverage_regions === undefined || service_coverage_regions === null)) {
          upsertPayload.service_coverage_regions = null;
        } else if (service_coverage_regions === null) {
          if (normalizedCoverageScope === "regional") {
            return jsonResponse({
              success: false,
              error: "SERVICE_COVERAGE_REGIONS_REQUIRED",
              message: "At least one service coverage region is required when regional coverage is selected.",
            }, 400);
          }
          upsertPayload.service_coverage_regions = null;
        } else if (Array.isArray(service_coverage_regions)) {
          const seenReg = new Set<string>();
          const regionCountries = new Set<string>();
          for (const rawReg of service_coverage_regions) {
            const r = String(rawReg).trim();
            const mappedCountry = dynamicRegionCountryMap.get(r);
            if (!allowedCanonicalRegions.includes(r) && !mappedCountry) {
              return jsonResponse({
                success: false,
                error: "INVALID_SERVICE_COVERAGE_REGION",
                message: `Unsupported service coverage region: ${r}`,
              }, 400);
            }
            if (mappedCountry) {
              if (partnerAuthorisedCountry && mappedCountry !== partnerAuthorisedCountry) {
                return jsonResponse({
                  success: false,
                  error: "CROSS_COUNTRY_REGION_FORBIDDEN",
                  message: `Service coverage region '${r}' belongs to another country.`,
                }, 403);
              }
              regionCountries.add(mappedCountry);
            }
            seenReg.add(r);
          }
          if (regionCountries.size > 1) {
            return jsonResponse({
              success: false,
              error: "MIXED_COUNTRY_REGIONS_FORBIDDEN",
              message: "Service coverage regions must all belong to a single country.",
            }, 400);
          }
          const orderedCanonical = allowedCanonicalRegions.filter((r) => seenReg.has(r));
          const extraDynamic = Array.from(seenReg).filter((r) => !allowedCanonicalRegions.includes(r));
          const orderedRegs = [...orderedCanonical, ...extraDynamic];
          if (normalizedCoverageScope === "regional" && orderedRegs.length === 0) {
            return jsonResponse({
              success: false,
              error: "SERVICE_COVERAGE_REGIONS_REQUIRED",
              message: "At least one service coverage region is required when regional coverage is selected.",
            }, 400);
          }
          upsertPayload.service_coverage_regions = orderedRegs;
        } else {
          return jsonResponse({
            success: false,
            error: "INVALID_SERVICE_COVERAGE_REGIONS",
            message: "service_coverage_regions must be an array or null.",
          }, 400);
        }
      }

      if (notice_window !== undefined) {
        upsertPayload.notice_window =
          notice_window !== null && String(notice_window).trim() !== ""
            ? String(notice_window).trim()
            : "24h";
      }

      if (medical_credentials !== undefined) {
        if (medical_credentials === null) {
          upsertPayload.medical_credentials = null;
          upsertPayload.medical_verification_status = "not_applicable";
        } else if (typeof medical_credentials === "object" && !Array.isArray(medical_credentials)) {
          const allowedMedicalSpecialties = new Set([
            "dental_smile",
            "aesthetic_dermatology",
            "corrective_surgery",
            "vision_ophthalmology",
            "diagnostics_rehab",
          ]);
          const allowedRecoveryPaces = new Set(["same_day_active", "gentle_calm", "indoor_uv_safe"]);
          const unsafeMedicalPattern = /<script|javascript:|Bearer\s|sk_live_|AIzaSy|BEGIN PRIVATE KEY/i;
          const cleanMedStr = (v: unknown, maxLen: number): string => {
            if (typeof v !== "string") return "";
            const trimmed = v.trim().slice(0, maxLen);
            return unsafeMedicalPattern.test(trimmed) ? "" : trimmed;
          };

          const rawMed = medical_credentials as Record<string, unknown>;
          const specialties = Array.isArray(rawMed.specialties)
            ? Array.from(
                new Set(
                  rawMed.specialties
                    .map((s) => String(s || "").trim())
                    .filter((s) => allowedMedicalSpecialties.has(s))
                )
              ).slice(0, 5)
            : [];
          const accreditations = Array.isArray(rawMed.accreditations)
            ? Array.from(
                new Set(
                  rawMed.accreditations
                    .map((a) => cleanMedStr(a, 80))
                    .filter(Boolean)
                )
              ).slice(0, 10)
            : [];
          const rawPace = String(rawMed.recoveryPace || "gentle_calm").trim();
          const recoveryPace = allowedRecoveryPaces.has(rawPace) ? rawPace : "gentle_calm";
          const enabled = Boolean(rawMed.enabled);

          const sanitizedMedical = {
            enabled,
            specialties,
            ministryLicenseNumber: cleanMedStr(rawMed.ministryLicenseNumber, 80),
            chamberRegistrationId: cleanMedStr(rawMed.chamberRegistrationId, 80),
            leadSpecialistName: cleanMedStr(rawMed.leadSpecialistName, 120),
            accreditations,
            internationalCoordinator: Boolean(rawMed.internationalCoordinator),
            remotePreConsult: Boolean(rawMed.remotePreConsult),
            airportTransferSupport: Boolean(rawMed.airportTransferSupport),
            recoveryStayCoordination: Boolean(rawMed.recoveryStayCoordination),
            typicalStayDays: cleanMedStr(rawMed.typicalStayDays, 60),
            betweenAppointmentsNote: cleanMedStr(rawMed.betweenAppointmentsNote, 400),
            recoveryPace,
            transparentFeeRangeConfirmed: Boolean(rawMed.transparentFeeRangeConfirmed),
            clinicalBoundaryAttested: Boolean(rawMed.clinicalBoundaryAttested),
          };

          upsertPayload.medical_credentials = sanitizedMedical;
          // Principle 39 fail-safe: enabling medical credentials enters 'pending_review', never auto-verified
          if (enabled) {
            upsertPayload.medical_verification_status = "pending_review";
          } else {
            upsertPayload.medical_verification_status = "not_applicable";
          }
        } else {
          return jsonResponse({
            success: false,
            error: "INVALID_MEDICAL_CREDENTIALS",
            message: "medical_credentials must be a JSON object or null.",
          }, 400);
        }
      }

      // Hospitality Profile (Single Studio Authorisation — Governance 1.2 Amendment):
      // - Studio -> Partners -> Lifecycle & Verification -> Grant Access to Private Escapes
      //   (partners.status = 'active' AND partners.can_publish_private_escapes = TRUE)
      //   is the single explicit Studio authorisation for the hospitality partner.
      // - Explicit Studio suspension (hospitality_verification_status = 'suspended')
      //   cannot be bypassed or cleared by partner profile saves.
      // - Server validates mandatory fields & correctness before persisting both
      //   hospitality_profile_draft and hospitality_profile_published with status
      //   'profile_complete' (NEVER fabricating human verification records).
      let hospitalitySaveMeta: {
        hospitality_verification_status?: string;
        hospitality_profile_published?: Record<string, unknown> | null;
        profile_complete?: boolean;
      } | null = null;

      if (hospitality_profile_draft !== undefined) {
        const [{ data: partnerAuthRow }, { data: currRow }] = await Promise.all([
          supabase
            .from("partners")
            .select("status, can_publish_private_escapes")
            .eq("id", partnerId)
            .maybeSingle(),
          supabase
            .from("partner_profile_content")
            .select("hospitality_verification_status, published_contact_phone, published_contact_email, draft_contact_phone, draft_contact_email")
            .eq("partner_id", partnerId)
            .maybeSingle(),
        ]);

        const currentHospStatus = String(currRow?.hospitality_verification_status || "not_applicable");
        const isAuthorisedHospitalityPartner =
          String(partnerAuthRow?.status || "").toLowerCase() === "active" &&
          Boolean(partnerAuthRow?.can_publish_private_escapes);

        // Preserve explicit Studio suspensions unconditionally
        if (currentHospStatus === "suspended") {
          return jsonResponse({
            success: false,
            error: "HOSPITALITY_SUSPENDED_BY_STUDIO",
            message: "Your Hospitality Profile is currently suspended by IDEMO Studio and cannot be updated until Studio lifts the suspension.",
          }, 403);
        }

        if (hospitality_profile_draft === null) {
          upsertPayload.hospitality_profile_draft = null;
          upsertPayload.hospitality_profile_published = null;
          upsertPayload.hospitality_verification_status = "not_applicable";
          hospitalitySaveMeta = {
            hospitality_verification_status: "not_applicable",
            hospitality_profile_published: null,
            profile_complete: false,
          };
        } else if (typeof hospitality_profile_draft === "object" && !Array.isArray(hospitality_profile_draft)) {
          const allowedPropCats = new Set([
            "luxury_hotel",
            "boutique_hotel",
            "spa_wellness",
            "thermal_resort",
            "mountain_resort",
            "coastal_resort",
          ]);
          const allowedStars = new Set(["5_star", "5_star_superior", "4_star_superior", "boutique_unrated"]);
          const allowedFacilities = new Set([
            "thermal_pool",
            "indoor_pool",
            "outdoor_pool",
            "spa_center",
            "sauna_world",
            "fine_dining",
            "wine_cellar",
            "private_beach",
            "ski_access",
            "adults_only_zone",
            "fitness_studio",
            "helipad_or_valet",
          ]);
          const unsafePattern = /<script|javascript:|Bearer\s|sk_live_|AIzaSy|BEGIN PRIVATE KEY/i;
          const emailPattern = /^[^\s@<>"]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
          const cleanStr = (v: unknown, maxLen: number): string | null => {
            if (typeof v !== "string") return null;
            const trimmed = v.trim().slice(0, maxLen);
            if (!trimmed || unsafePattern.test(trimmed)) return null;
            return trimmed;
          };

          const rawHosp = hospitality_profile_draft as Record<string, unknown>;
          const propCat = String(rawHosp.property_category || "").trim();
          if (!allowedPropCats.has(propCat)) {
            return jsonResponse({
              success: false,
              error: "INVALID_PROPERTY_CATEGORY",
              message: "Select a valid property category for your Hospitality Profile.",
            }, 400);
          }

          const rawPhotos = Array.isArray(rawHosp.property_photo_paths) ? rawHosp.property_photo_paths : [];
          if (rawPhotos.length > 4) {
            return jsonResponse({
              success: false,
              error: "TOO_MANY_PROPERTY_PHOTOS",
              message: "Maximum of 4 private property photographs is allowed.",
            }, 400);
          }
          const requiredPrefix = `${partnerId}/hospitality/`;
          const safePhotoPaths: string[] = [];
          for (const item of rawPhotos) {
            const p = String(item || "").trim();
            if (!p || p.includes("..") || !p.startsWith(requiredPrefix)) {
              return jsonResponse({
                success: false,
                error: "INVALID_PROPERTY_PHOTO_PATH",
                message: "Property photograph paths must reside within the partner's private hospitality folder.",
              }, 400);
            }
            safePhotoPaths.push(p);
          }

          let safeWebsite: string | null = null;
          if (rawHosp.official_website !== undefined && rawHosp.official_website !== null && String(rawHosp.official_website).trim() !== "") {
            const candidate = String(rawHosp.official_website).trim();
            if (!/^https:\/\/[^\s<>"]{4,240}$/i.test(candidate)) {
              return jsonResponse({
                success: false,
                error: "INVALID_WEBSITE",
                message: "Official website must be a valid https:// URL.",
              }, 400);
            }
            safeWebsite = candidate;
          }

          const safeResEmail = cleanStr(rawHosp.reservation_email, 160);
          if (rawHosp.reservation_email !== undefined && rawHosp.reservation_email !== null && String(rawHosp.reservation_email).trim() !== "") {
            if (!safeResEmail || !emailPattern.test(safeResEmail)) {
              return jsonResponse({
                success: false,
                error: "INVALID_RESERVATION_EMAIL",
                message: "Provide a valid reservation desk email address.",
              }, 400);
            }
          }

          const safeResPhone = cleanStr(rawHosp.reservation_phone, 40);
          if (rawHosp.reservation_phone !== undefined && rawHosp.reservation_phone !== null && String(rawHosp.reservation_phone).trim() !== "") {
            const digitCount = (safeResPhone || "").replace(/\D/g, "").length;
            if (!safeResPhone || digitCount < 6) {
              return jsonResponse({
                success: false,
                error: "INVALID_RESERVATION_PHONE",
                message: "Provide a valid reservation desk phone number (at least 6 digits).",
              }, 400);
            }
          }

          const isDaySpa = propCat === "spa_wellness";
          const rawStar = String(rawHosp.star_classification || "boutique_unrated").trim();
          if (!isDaySpa && !allowedStars.has(rawStar)) {
            return jsonResponse({
              success: false,
              error: "INVALID_STAR_CLASSIFICATION",
              message: "Select a valid official classification for your property.",
            }, 400);
          }

          const effectivePhone =
            safeResPhone ||
            cleanStr(draft_contact_phone, 40) ||
            cleanStr(currRow?.published_contact_phone, 40) ||
            cleanStr(currRow?.draft_contact_phone, 40);
          const effectiveEmail =
            safeResEmail ||
            cleanStr(draft_contact_email, 160) ||
            cleanStr(currRow?.published_contact_email, 160) ||
            cleanStr(currRow?.draft_contact_email, 160);

          const validatedHospitalityProfile: Record<string, unknown> = {
            enabled: true,
            property_category: propCat,
            star_classification: isDaySpa ? "boutique_unrated" : rawStar,
            accommodation_categories: isDaySpa
              ? []
              : Array.isArray(rawHosp.accommodation_categories)
                ? Array.from(
                    new Set(
                      rawHosp.accommodation_categories
                        .map((c) => cleanStr(c, 60))
                        .filter((c): c is string => Boolean(c))
                    )
                  ).slice(0, 8)
                : [],
            facilities: Array.isArray(rawHosp.facilities)
              ? Array.from(
                  new Set(
                    rawHosp.facilities
                      .map((f) => String(f || "").trim())
                      .filter((f) => allowedFacilities.has(f))
                  )
                ).slice(0, 12)
              : [],
            reservation_email: safeResEmail,
            reservation_phone: safeResPhone,
            official_website: safeWebsite,
            reservation_instructions: cleanStr(rawHosp.reservation_instructions, 300),
            property_photo_paths: safePhotoPaths,
          };

          if (isAuthorisedHospitalityPartner) {
            if (!effectivePhone && !effectiveEmail) {
              return jsonResponse({
                success: false,
                error: "RESERVATION_CONTACT_REQUIRED",
                message: "Provide at least one direct reservation contact channel (phone or email) to save your Hospitality Profile.",
              }, 400);
            }

            // Single-approval server-validated persistence (NEVER fabricates reviewed_by / reviewed_at / 'verified')
            upsertPayload.hospitality_profile_draft = validatedHospitalityProfile;
            upsertPayload.hospitality_profile_published = validatedHospitalityProfile;
            upsertPayload.hospitality_verification_status = "profile_complete";
            hospitalitySaveMeta = {
              hospitality_verification_status: "profile_complete",
              hospitality_profile_published: validatedHospitalityProfile,
              profile_complete: true,
            };
          } else {
            // Fail-safe Principle 39: partners without explicit Studio Grant Access remain draft-only
            upsertPayload.hospitality_profile_draft = validatedHospitalityProfile;
            hospitalitySaveMeta = {
              hospitality_verification_status: currentHospStatus,
              profile_complete: false,
            };
          }
        } else {
          return jsonResponse({
            success: false,
            error: "INVALID_HOSPITALITY_PROFILE",
            message: "hospitality_profile_draft must be a JSON object or null.",
          }, 400);
        }
      }

      const { error: updateErr } = await supabase
        .from("partner_profile_content")
        .upsert(upsertPayload, { onConflict: "partner_id" });

      if (updateErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: updateErr.message }, 500);
      }

      // Privacy & Governance Guard (Principle 39): Do NOT overwrite operational partners.country_code
      // from an unapproved Partner Passport draft. Operational country synchronization occurs strictly
      // on explicit Admin approval inside public.review_partner_profile_secure.

      return jsonResponse({
        success: true,
        status: hospitalitySaveMeta?.profile_complete ? "hospitality_profile_complete" : "draft_saved",
        ...(hospitalitySaveMeta || {}),
        message: hospitalitySaveMeta?.profile_complete
          ? "Hospitality Profile validated and saved."
          : "Draft saved successfully.",
      });
    }

    // ENDPOINT: /profile-content/submit (POST)
    if (routePath === "/profile-content/submit" && method === "POST") {
      return invokeRpc(supabase, "submit_partner_profile_secure", { p_partner_id: partnerId });
    }

    // ENDPOINT: /profile-content/withdraw (POST)
    if (routePath === "/profile-content/withdraw" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { scope = "all" } = body;

      const validScopes = ["draft", "introduction", "photo", "consent", "all"];
      if (!validScopes.includes(scope)) {
        return jsonResponse({ success: false, error: "INVALID_SCOPE", message: `Scope must be one of: ${validScopes.join(", ")}` }, 400);
      }

      return invokeRpc(supabase, "withdraw_partner_profile_v2_secure", {
        p_partner_id: partnerId,
        p_scope: scope,
      });
    }

    // ENDPOINT: /slot-reservations/availability (GET)
    if (routePath === "/slot-reservations/availability" && method === "GET") {
      return invokeRpc(supabase, "fetch_recommendation_slot_availability_secure", {
        p_partner_id: partnerId,
      });
    }

    // ENDPOINT: /slot-reservations/reserve (POST)
    if (routePath === "/slot-reservations/reserve" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const recId = String(body?.recommendation_id || "").trim();
      const rank = Number(body?.priority_rank);
      if (!recId) {
        return jsonResponse({ success: false, error: "MISSING_REC_ID", message: "recommendation_id is required." }, 400);
      }
      if (![1, 2, 3].includes(rank)) {
        return jsonResponse({ success: false, error: "INVALID_RANK", message: "priority_rank must be 1, 2, or 3." }, 400);
      }

      return invokeRpc(supabase, "reserve_recommendation_slot_secure", {
        p_partner_id: partnerId,
        p_recommendation_id: recId,
        p_priority_rank: rank,
      });
    }

    // ENDPOINT: /slot-reservations/release (POST)
    if (routePath === "/slot-reservations/release" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const recId = String(body?.recommendation_id || "").trim();
      if (!recId) {
        return jsonResponse({ success: false, error: "MISSING_REC_ID", message: "recommendation_id is required." }, 400);
      }

      return invokeRpc(supabase, "release_recommendation_slot_secure", {
        p_partner_id: partnerId,
        p_recommendation_id: recId,
        p_reason: "partner_unselected",
        p_allow_approved: false,
      });
    }

    // Helper: Non-blocking OneSignal push dispatch after partner proposal persistence.
    // Preserves proposal delivery if push sending fails; reports failure without duplicating proposal.
    const dispatchVisitorProposalPushByMatch = async (matchId: string, responseId?: string) => {
      try {
        const { data: matchRow } = await supabase
          .from("inquiry_matches")
          .select("id, inquiry_id")
          .eq("id", matchId)
          .maybeSingle();

        const inquiryId = matchRow?.inquiry_id;
        if (!inquiryId) {
          return { sent: false, error: "MATCH_INQUIRY_NOT_FOUND" };
        }

        const { data: dispatchCtx, error: ctxErr } = await supabase.rpc(
          "get_visitor_push_dispatch_context",
          { p_inquiry_id: inquiryId }
        );

        if (ctxErr || !dispatchCtx?.found) {
          return {
            sent: false,
            error: `DISPATCH_CONTEXT_ERROR: ${ctxErr?.message || dispatchCtx?.error || "Inquiry not found"}`
          };
        }

        const resolvedResponseId = responseId || dispatchCtx.response_id || null;

        // Strict UUID validation for target proposal response
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!resolvedResponseId || typeof resolvedResponseId !== "string" || !uuidRegex.test(resolvedResponseId)) {
          return {
            sent: false,
            error: "INVALID_PROPOSAL_RESPONSE_UUID: Cannot dispatch OneSignal push without a valid proposal response UUID."
          };
        }

        const targetOutboxKey = `visitor_proposal_push_${resolvedResponseId}`;

        // Select the push job by exact idempotency_key matching "visitor_proposal_push_" + response UUID
        const { data: outboxRows } = await supabase
          .from("notification_outbox")
          .select("*")
          .eq("recipient_type", "visitor")
          .eq("recipient_id", inquiryId)
          .eq("channel", "push")
          .eq("idempotency_key", targetOutboxKey)
          .order("created_at", { ascending: false })
          .limit(1);

        const job = outboxRows?.[0];
        if (job?.status === "sent") {
          return { sent: true, deduplicated: true, provider_message_id: job.provider_message_id };
        }

        const recordOutboxFailure = async (errorCode: string, errorMsg: string) => {
          if (!job?.id) return;
          const nextRetry = (Number(job.retry_count) || 0) + 1;
          const maxRetries = Number(job.max_retries) || 3;
          await supabase
            .from("notification_outbox")
            .update({
              status: nextRetry < maxRetries ? "failed" : "permanently_failed",
              retry_count: nextRetry,
              last_error: errorMsg,
              last_error_code: errorCode,
              idempotency_key: targetOutboxKey,
              updated_at: new Date().toISOString()
            })
            .eq("id", job.id);
        };

        const oneSignalAppId = Deno.env.get("ONESIGNAL_APP_ID")?.trim();
        const oneSignalApiKey = Deno.env.get("ONESIGNAL_REST_API_KEY")?.trim();

        if (!oneSignalAppId || !oneSignalApiKey) {
          const errMsg = "MISSING_ONESIGNAL_CONFIG: ONESIGNAL_APP_ID and ONESIGNAL_REST_API_KEY must be configured in backend secrets.";
          await recordOutboxFailure("MISSING_ONESIGNAL_CONFIG", errMsg);
          return { sent: false, error: errMsg };
        }

        const visitorExternalId =
          typeof dispatchCtx.visitor_external_id === "string" && dispatchCtx.visitor_external_id.trim() !== ""
            ? dispatchCtx.visitor_external_id.trim()
            : "";

        if (!visitorExternalId) {
          const errMsg = "MISSING_VISITOR_PUSH_IDENTITY: Inquiry has no bound OneSignal external_id.";
          await recordOutboxFailure("MISSING_VISITOR_PUSH_IDENTITY", errMsg);
          return { sent: false, error: errMsg };
        }

        const unreadCount = Math.max(0, Number(dispatchCtx.unread_count ?? 1));

        // Bounded fetch timeout (5000ms)
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        try {
          const osResponse = await fetch("https://api.onesignal.com/notifications", {
            method: "POST",
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Authorization": `Key ${oneSignalApiKey}`
            },
            body: JSON.stringify({
              app_id: oneSignalAppId,
              target_channel: "push",
              include_aliases: {
                external_id: [visitorExternalId]
              },
              headings: {
                en: "IDEMO"
              },
              contents: {
                en: "You have a new partner proposal ready to review."
              },
              ios_badgeType: "SetTo",
              ios_badgeCount: unreadCount,
              idempotency_key: resolvedResponseId,
              data: {
                inquiry_id: inquiryId,
                match_id: matchId,
                response_id: resolvedResponseId,
                action: "review_proposal"
              }
            }),
            signal: controller.signal
          });

          const osBody = await osResponse.json().catch(() => ({}));
          if (!osResponse.ok || !osBody?.id) {
            const errDetail = osBody?.errors ? JSON.stringify(osBody.errors) : `HTTP_${osResponse.status}`;
            const errMsg = `ONESIGNAL_DISPATCH_FAILED: ${errDetail}`;
            await recordOutboxFailure("ONESIGNAL_DISPATCH_FAILED", errMsg);
            return { sent: false, error: errMsg };
          }

          const providerMessageId = String(osBody.id);
          if (job?.id) {
            await supabase
              .from("notification_outbox")
              .update({
                status: "sent",
                idempotency_key: targetOutboxKey,
                provider_message_id: providerMessageId,
                processed_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              })
              .eq("id", job.id);
          }

          return { sent: true, provider_message_id: providerMessageId, badge_count: unreadCount };
        } catch (fetchErr: any) {
          const isTimeout = fetchErr?.name === "AbortError";
          const errMsg = isTimeout
            ? "ONESIGNAL_TIMEOUT: OneSignal API call timed out after 5000ms."
            : `ONESIGNAL_FETCH_ERROR: ${fetchErr?.message || "Unknown fetch error"}`;
          await recordOutboxFailure(isTimeout ? "ONESIGNAL_TIMEOUT" : "ONESIGNAL_FETCH_ERROR", errMsg);
          return { sent: false, error: errMsg };
        } finally {
          clearTimeout(timeoutId);
        }
      } catch (pushErr: any) {
        console.error("[PARTNER_RESOLUTION_PUSH_ERROR]", pushErr?.message || pushErr);
        return { sent: false, error: pushErr?.message || "Unknown push dispatch error" };
      }
    };

    // ENDPOINT: /opportunities/accept (POST)
    if (routePath === "/opportunities/accept" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { match_id, message } = body;

      if (!match_id || !message) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "match_id and message are required." }, 400);
      }

      const { data, error } = await supabase.rpc("accept_partner_opportunity_secure", {
        p_partner_id: partnerId,
        p_match_id: match_id,
        p_message: message,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }

      if (!data?.success) {
        return jsonResponse(data, 400);
      }

      const pushResult = await dispatchVisitorProposalPushByMatch(match_id, data.response_id);
      return jsonResponse({ ...data, push_notification: pushResult }, 200);
    }

    // ENDPOINT: /opportunities/decline (POST)
    if (routePath === "/opportunities/decline" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { match_id, message } = body;

      if (!match_id) {
        return jsonResponse({ success: false, error: "MISSING_MATCH_ID", message: "match_id is required." }, 400);
      }

      return invokeRpc(supabase, "decline_partner_opportunity_secure", {
        p_partner_id: partnerId,
        p_match_id: match_id,
        p_message: message || null,
      });
    }

    // ENDPOINT: /opportunities/propose (POST)
    if (routePath === "/opportunities/propose" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { match_id, proposed_start_at, proposed_end_at, message } = body;

      if (!match_id || !proposed_start_at || !proposed_end_at || !message) {
        return jsonResponse({
          success: false,
          error: "MISSING_FIELDS",
          message: "match_id, proposed_start_at, proposed_end_at, and message are required.",
        }, 400);
      }

      const { data, error } = await supabase.rpc("propose_partner_alternative_secure", {
        p_partner_id: partnerId,
        p_match_id: match_id,
        p_proposed_start: proposed_start_at,
        p_proposed_end: proposed_end_at,
        p_message: message,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }

      if (!data?.success) {
        return jsonResponse(data, 400);
      }

      const pushResult = await dispatchVisitorProposalPushByMatch(match_id, data.response_id);
      return jsonResponse({ ...data, push_notification: pushResult }, 200);
    }

    // ENDPOINT: /opportunities/accept-counter (POST)
    if (routePath === "/opportunities/accept-counter" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { match_id } = body;

      if (!match_id) {
        return jsonResponse({ success: false, error: "MISSING_MATCH_ID", message: "match_id is required." }, 400);
      }

      return invokeRpc(supabase, "accept_partner_counter_offer_secure", {
        p_partner_id: partnerId,
        p_match_id: match_id,
      });
    }

    // ENDPOINT: /opportunities/decline-counter (POST)
    if (routePath === "/opportunities/decline-counter" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { match_id, reason } = body;

      if (!match_id) {
        return jsonResponse({ success: false, error: "MISSING_MATCH_ID", message: "match_id is required." }, 400);
      }

      return invokeRpc(supabase, "decline_partner_counter_offer_secure", {
        p_partner_id: partnerId,
        p_match_id: match_id,
        p_reason: reason || null,
      });
    }

    // ENDPOINT: /opportunities/withdraw (POST)
    if (routePath === "/opportunities/withdraw" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { match_id, reason } = body;

      if (!match_id) {
        return jsonResponse({ success: false, error: "MISSING_MATCH_ID", message: "match_id is required." }, 400);
      }

      return invokeRpc(supabase, "withdraw_partner_opportunity_secure", {
        p_partner_id: partnerId,
        p_match_id: match_id,
        p_reason: reason || null,
      });
    }

    // =========================================================================
    // MADE IN SERBIA V1 — PARTNER PASSPORT & HOST SESSION ENDPOINTS
    // =========================================================================

    // ENDPOINT: /made-in-serbia/passport (GET)
    if (routePath === "/made-in-serbia/passport" && method === "GET") {
      const requestedCountryRaw = String(url.searchParams.get("country_code") || "").trim().toUpperCase();
      const validCountryCodes = new Set(["RS", "ME", "HR", "HU"]);
      const targetCountryCode = validCountryCodes.has(requestedCountryRaw) ? requestedCountryRaw : null;

      let productsQuery = supabase
        .from("made_in_serbia_products")
        .select("id, slug, product_name_en, country_code, made_in_serbia_producers!inner(maker_name, maker_verified, origin_locality, origin_region_code, publication_status)")
        .eq("publication_status", "published")
        .eq("made_in_serbia_producers.publication_status", "published")
        .order("created_at", { ascending: true });

      if (targetCountryCode) {
        productsQuery = productsQuery.eq("country_code", targetCountryCode);
      }

      const [
        { data: capabilities, error: capErr },
        { data: productRoles, error: prErr },
        { data: offers, error: offErr },
        { data: availableProducts, error: prodErr },
      ] = await Promise.all([
        supabase
          .from("partner_made_in_serbia_capabilities")
          .select("*")
          .eq("partner_id", partnerId)
          .order("role", { ascending: true }),
        supabase
          .from("partner_made_in_serbia_product_roles")
          .select("*, made_in_serbia_products(id, slug, product_name_en, country_code)")
          .eq("partner_id", partnerId)
          .order("created_at", { ascending: true }),
        supabase
          .from("made_in_serbia_offers")
          .select("*, made_in_serbia_products(id, slug, product_name_en, country_code)")
          .eq("partner_id", partnerId)
          .order("starts_at", { ascending: true }),
        productsQuery,
      ]);

      const firstErr = capErr || prErr || offErr || prodErr;
      if (firstErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: firstErr.message }, 500);
      }

      const matchesTargetCountry = (rowCountryCode: string | null | undefined, slug?: string | null) => {
        if (!targetCountryCode) return true;
        const normalized = String(rowCountryCode || "").trim().toUpperCase();
        if (normalized) return normalized === targetCountryCode;
        const s = String(slug || "").toLowerCase();
        if (s.startsWith("mim-") || s.startsWith("mis-me-")) return targetCountryCode === "ME";
        if (s.startsWith("mic-") || s.startsWith("mis-hr-")) return targetCountryCode === "HR";
        if (s.startsWith("mih-") || s.startsWith("mis-hu-")) return targetCountryCode === "HU";
        return targetCountryCode === "RS";
      };

      const mappedProducts = (availableProducts || [])
        .filter((row: any) => matchesTargetCountry(row.country_code, row.slug))
        .map((row: any) => ({
          id: row.id,
          slug: row.slug,
          product_name_en: row.product_name_en,
          country_code: row.country_code || targetCountryCode || "RS",
          named_maker: row.made_in_serbia_producers?.maker_verified ? row.made_in_serbia_producers?.maker_name : null,
          origin_locality: row.made_in_serbia_producers?.origin_locality || "",
          origin_region_code: row.made_in_serbia_producers?.origin_region_code || "",
        }));

      const scopedProductRoles = (productRoles || []).filter((pr: any) =>
        matchesTargetCountry(pr.made_in_serbia_products?.country_code, pr.made_in_serbia_products?.slug)
      );

      const scopedOffers = (offers || []).filter((off: any) =>
        matchesTargetCountry(off.made_in_serbia_products?.country_code, off.made_in_serbia_products?.slug)
      );

      return jsonResponse({
        success: true,
        country_code: targetCountryCode || "RS",
        capabilities: capabilities || [],
        product_roles: scopedProductRoles,
        offers: scopedOffers,
        available_products: mappedProducts,
      });
    }

    // ENDPOINT: /made-in-serbia/capability (POST)
    if (routePath === "/made-in-serbia/capability" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { role, is_enabled, uses_retail_venue, draft_payload } = body;
      if (!role) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "role is required." }, 400);
      }
      return invokeRpc(supabase, "save_partner_mis_capability_secure", {
        p_partner_id: partnerId,
        p_role: role,
        p_is_enabled: Boolean(is_enabled),
        p_uses_retail_venue: Boolean(uses_retail_venue),
        p_draft_payload: draft_payload && typeof draft_payload === "object" ? draft_payload : {},
      });
    }

    // ENDPOINT: /made-in-serbia/product-role (POST)
    if (routePath === "/made-in-serbia/product-role" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { product_id, role, action } = body;
      if (!product_id || !role) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "product_id and role are required." }, 400);
      }

      if (action === "remove") {
        const { data: existingRow } = await supabase
          .from("partner_made_in_serbia_product_roles")
          .select("id, curator_locked")
          .eq("partner_id", partnerId)
          .eq("product_id", product_id)
          .eq("role", role)
          .maybeSingle();

        if (!existingRow) {
          return jsonResponse({ success: true, removed: true });
        }
        if (existingRow.curator_locked) {
          return jsonResponse({
            success: false,
            error: "CURATOR_LOCKED",
            message: "This product role link is locked by IDEMO Studio.",
          }, 400);
        }

        const { error: delErr } = await supabase
          .from("partner_made_in_serbia_product_roles")
          .delete()
          .eq("id", existingRow.id)
          .eq("partner_id", partnerId);

        if (delErr) {
          return jsonResponse({ success: false, error: "DATABASE_ERROR", message: delErr.message }, 500);
        }
        return jsonResponse({ success: true, removed: true });
      }

      const requestedCountry = String(body.country_code || "").trim().toUpperCase();
      if (requestedCountry && ["RS", "ME", "HR", "HU"].includes(requestedCountry)) {
        const { data: prodCheck } = await supabase
          .from("made_in_serbia_products")
          .select("id, country_code")
          .eq("id", product_id)
          .maybeSingle();
        if (prodCheck?.country_code && String(prodCheck.country_code).toUpperCase() !== requestedCountry) {
          return jsonResponse({
            success: false,
            error: "COUNTRY_MISMATCH",
            message: "Partners may only link products belonging to the active country.",
          }, 400);
        }
      }

      return invokeRpc(supabase, "upsert_partner_mis_product_role_secure", {
        p_partner_id: partnerId,
        p_product_id: product_id,
        p_role: role,
      });
    }

    // ENDPOINT: /made-in-serbia/propose-entry (POST)
    if (routePath === "/made-in-serbia/propose-entry" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const productName = String(body.product_name || "").trim();
      const originLocality = String(body.origin_locality || "").trim();
      const makerName = String(body.maker_name || "").trim();
      const role = String(body.role || "retail_stockist").trim();
      const notes = String(body.notes || "").trim();
      const categoryByCountry: Record<string, string> = {
        RS: "Made in Serbia",
        ME: "Made in Montenegro",
        HR: "Made in Croatia",
        HU: "Made in Hungary",
        ES: "Made in Spain",
        IT: "Made in Italy",
        GR: "Made in Greece",
        TR: "Made in Turkey",
      };

      const { data: partnerRow, error: partnerLookupErr } = await supabase
        .from("partners")
        .select("country_code")
        .eq("id", partnerId)
        .maybeSingle();

      if (partnerLookupErr) {
        return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Unable to verify partner country." }, 500, NO_STORE_HEADERS);
      }

      const partnerCountryCode = normalizeCountryCodeStrict(partnerRow?.country_code);
      if (!partnerCountryCode || partnerCountryCode === "ZZ") {
        return jsonResponseWithHeaders({
          success: false,
          error: "PARTNER_COUNTRY_INVALID",
          message: "Partner record does not have a valid country assignment.",
        }, 403, NO_STORE_HEADERS);
      }

      const requestedCountry = body.country_code ? normalizeCountryCodeStrict(body.country_code) : null;
      if (body.country_code && (!requestedCountry || requestedCountry !== partnerCountryCode)) {
        return jsonResponseWithHeaders({
          success: false,
          error: "COUNTRY_MISMATCH",
          message: "Partners may only propose Made-in-Country entries for their assigned country.",
        }, 403, NO_STORE_HEADERS);
      }

      const resolvedCountryCode = partnerCountryCode;
      const resolvedCategory = categoryByCountry[resolvedCountryCode] || `Made in ${resolvedCountryCode}`;

      if (!productName || !originLocality) {
        return jsonResponseWithHeaders({
          success: false,
          error: "MISSING_FIELDS",
          message: "product_name and origin_locality are required.",
        }, 400, NO_STORE_HEADERS);
      }

      const { data: inserted, error: insErr } = await supabase
        .from("partner_proposals")
        .insert({
          partner_id: partnerId,
          proposal_type: "MADE_IN_SERBIA_ENTRY",
          title: makerName ? `${productName} — ${makerName}` : productName,
          category: resolvedCategory,
          location: originLocality,
          description: [
            `Country: ${resolvedCountryCode}`,
            `Role: ${role}`,
            makerName ? `Maker: ${makerName}` : null,
            notes ? `Notes: ${notes}` : null,
          ]
            .filter(Boolean)
            .join(" | "),
          status: "PENDING_REVIEW",
        })
        .select("id, status")
        .single();

      if (insErr) {
        return jsonResponseWithHeaders({ success: false, error: "DATABASE_ERROR", message: "Failed to submit entry proposal." }, 500, NO_STORE_HEADERS);
      }

      return jsonResponseWithHeaders({ success: true, proposal: inserted }, 200, NO_STORE_HEADERS);
    }

    // ENDPOINT: /made-in-serbia/offer-status (POST)
    if (routePath === "/made-in-serbia/offer-status" && method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { offer_id, status, reason } = body;
      if (!offer_id || !status) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "offer_id and status are required." }, 400);
      }

      const { data, error } = await supabase.rpc("update_mis_offer_status_secure", {
        p_offer_id: offer_id,
        p_new_status: status,
        p_reason: reason || null,
        p_actor_partner_id: partnerId,
        p_actor_admin_uid: null,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: error.message }, 500);
      }
      if (!data?.success) {
        return jsonResponse(data, 400);
      }

      return jsonResponse({
        ...data,
        withdrawn_unconfirmed_count: data.withdrawn_pending_count ?? 0,
        confirmed_guests_notified: data.confirmed_notified_count ?? 0,
      });
    }

    return safeErrorResponse("NOT_FOUND", `Endpoint '${pathname}' not found.`, 404);
  } catch {
    return safeErrorResponse("SERVER_ERROR", "An unexpected server error occurred.", 500);
  }
}

if (typeof (globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__ === "undefined") {
  serve((req: Request) => handlePartnerResolutionRequest(req));
}
