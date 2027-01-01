import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-partner-session, x-visitor-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const COUNTRY_CODE_RE = /^[A-Z]{2,8}$/;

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

const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "Pragma": "no-cache",
};

interface StudioCountryGrant {
  countryCode: string;
  assignedRole: string;
  isCountrySuperAdmin: boolean;
  isTestCountry: boolean;
  publicLaunchStatus: string;
}

export interface PersonalRequestsDeps {
  supabase?: any;
  supabaseUrl?: string;
  serviceRoleKey?: string;
  supabaseAnonKey?: string;
  createUserClient?: (accessToken: string) => any;
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeCountryCodeStrict(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cc = value.trim().toUpperCase();
  return COUNTRY_CODE_RE.test(cc) ? cc : null;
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

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, ...(extraHeaders || {}), "Content-Type": "application/json" },
  });
}

async function sha256Hex(data: string): Promise<string> {
  const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmacSha256(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

/**
 * Deterministic Contact / PII Screener (Zero AI / Zero External Calls).
 * Blocks direct contact leakage in public Whiteboard descriptions and pre-handshake partner messages.
 */
function screenForContactDetails(rawText: string): { blocked: boolean; reason?: string } {
  const text = (rawText || "").trim();
  if (!text) return { blocked: false };

  // Email addresses
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) {
    return {
      blocked: true,
      reason: "Email addresses are not permitted here. Contact exchange happens only after selection.",
    };
  }

  // URLs and bare web domains
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|rs|me|hr|hu|eu|io|co|me|info|biz)\b)/i.test(text)) {
    return {
      blocked: true,
      reason: "Website links and domains are not permitted in public requests or initial proposals.",
    };
  }

  // Social / messaging handles or direct off-platform contact cues
  if (/(^|\s)@[a-z0-9._]{3,}/i.test(text)) {
    return {
      blocked: true,
      reason: "Social media handles (@username) are not permitted.",
    };
  }

  if (/\b(whatsapp|viber|telegram|signal|wechat|instagram|insta|facebook|fb\.com|t\.me|wa\.me)\b/i.test(text)) {
    return {
      blocked: true,
      reason: "Messaging apps and social handles are not permitted before confirmation.",
    };
  }

  // Phone numbers: detect any sequence with >= 7 digits separated by spaces/dashes/dots/parens
  const phoneMatches = text.match(/(?:\+?\d[\d\s().-]{6,}\d)/g) || [];
  for (const m of phoneMatches) {
    const digitsOnly = m.replace(/\D/g, "");
    // Allow plain dates like 2026-08-15 (8 digits with YYYY-MM-DD shape)
    if (/^(19|20)\d{2}[-./]\d{1,2}[-./]\d{1,2}$/.test(m.trim())) continue;
    if (/^\d{1,2}[-./]\d{1,2}[-./](19|20)\d{2}$/.test(m.trim())) continue;
    if (digitsOnly.length >= 7) {
      return {
        blocked: true,
        reason: "Phone numbers are not permitted. Direct contact is shared only after you select a partner.",
      };
    }
  }

  return { blocked: false };
}

async function checkRateLimit(
  supabase: any,
  secret: string,
  clientIp: string,
  scope: string,
  sourceMax: number,
  targetKey: string,
  targetMax: number
): Promise<boolean> {
  try {
    const sourceBucket = await hmacSha256(secret, `pr:${clientIp}:${scope}`);
    const targetBucket = await hmacSha256(secret, `pr:${targetKey}:${scope}`);
    const { data, error } = await supabase.rpc("check_and_increment_rate_limits", {
      p_source_bucket: sourceBucket,
      p_source_max: sourceMax,
      p_source_window: "1 minute",
      p_source_cooldown: "5 minutes",
      p_target_bucket: targetBucket,
      p_target_max: targetMax,
      p_target_window: "15 minutes",
      p_target_cooldown: "15 minutes",
    });
    if (error) return true; // Fail open on transient rate-limit RPC hiccup rather than breaking UX
    return data !== false;
  } catch {
    return true;
  }
}

async function sendOptionalVisitorPush(
  externalId: string | null | undefined,
  referenceCode: string
): Promise<void> {
  if (!externalId) return;
  const appId = typeof Deno !== "undefined" ? Deno.env.get("ONESIGNAL_APP_ID") : undefined;
  const apiKey = typeof Deno !== "undefined" ? Deno.env.get("ONESIGNAL_REST_API_KEY") : undefined;
  if (!appId || !apiKey) return;
  try {
    await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${apiKey}`,
      },
      body: JSON.stringify({
        app_id: appId,
        include_aliases: { external_id: [externalId] },
        target_channel: "push",
        headings: { en: "IDEMO Concierge" },
        contents: {
          en: `A verified local partner responded to your Personal Request (${referenceCode}). Open My Planner to review.`,
        },
      }),
    });
  } catch {
    // Non-blocking best-effort push
  }
}

async function verifyStudioAdmin(req: Request, supabase: any, deps?: PersonalRequestsDeps) {
  if (req.headers.has("x-partner-session")) {
    return {
      ok: false as const,
      status: 403,
      error: "FORBIDDEN",
      message: "Partner sessions cannot access Studio admin endpoints.",
    };
  }
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      ok: false as const,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Studio authentication required.",
    };
  }
  const jwt = authHeader.slice(7).trim();
  if (!jwt) {
    return {
      ok: false as const,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Studio authentication required.",
    };
  }

  let authData: any;
  let authErr: any;
  try {
    const res = await supabase.auth.getUser(jwt);
    authData = res?.data;
    authErr = res?.error;
  } catch {
    return {
      ok: false as const,
      status: 503,
      error: "AUTH_BACKEND_UNAVAILABLE",
      message: "Studio authentication service is temporarily unavailable.",
    };
  }

  const user = authData?.user;
  if (authErr || !user || typeof user.id !== "string" || !user.id.trim()) {
    return {
      ok: false as const,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Invalid or expired Studio session.",
    };
  }

  if (!isAuthUserAccountActive(user)) {
    return {
      ok: false as const,
      status: 403,
      error: "FORBIDDEN",
      message: "Studio account is inactive, unconfirmed, or suspended.",
    };
  }

  const supabaseUrl = deps?.supabaseUrl ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_URL") || "" : "");
  const anonKey = deps?.supabaseAnonKey ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_ANON_KEY") || "" : "");

  let userSupabase: any;
  if (deps?.createUserClient) {
    userSupabase = deps.createUserClient(jwt);
  } else {
    if (!supabaseUrl || !anonKey) {
      return {
        ok: false as const,
        status: 503,
        error: "AUTH_CONFIG_ERROR",
        message: "Authoritative Studio identity verification is not configured.",
      };
    }
    userSupabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }

  let scopeRes: any;
  try {
    scopeRes = await userSupabase.rpc("idemo_get_my_studio_country_scope", {});
  } catch {
    return {
      ok: false as const,
      status: 503,
      error: "AUTH_AUTHORITY_UNAVAILABLE",
      message: "Authoritative Studio identity service is temporarily unavailable.",
    };
  }

  if (scopeRes?.error) {
    return {
      ok: false as const,
      status: 503,
      error: "AUTH_AUTHORITY_UNAVAILABLE",
      message: "Unable to verify authoritative Studio permissions.",
    };
  }

  const scopeData = scopeRes?.data;
  if (!isPlainObject(scopeData) || typeof scopeData.authenticated !== "boolean") {
    return {
      ok: false as const,
      status: 502,
      error: "INVALID_AUTHORITY_RESPONSE",
      message: "Unexpected Studio authority response.",
    };
  }

  if (scopeData.authenticated !== true) {
    return {
      ok: false as const,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Studio session could not be authenticated.",
    };
  }

  const isCreator = scopeData.is_creator === true;
  const isSuperAdmin = scopeData.is_super_admin === true;
  const isGlobalOperator = isCreator || isSuperAdmin;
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
      });
    }
  }

  return {
    ok: true as const,
    user,
    isCreator,
    isSuperAdmin,
    isGlobalOperator,
    countryGrants,
  };
}

function getAuthorizedCountries(
  countryGrants: Map<string, StudioCountryGrant>,
  allowedRoles: Set<string>
): string[] {
  const result: string[] = [];
  for (const [cc, grant] of countryGrants.entries()) {
    if (allowedRoles.has(grant.assignedRole)) {
      result.push(cc);
    }
  }
  return result;
}

function hasStudioAuthorityForCountry(
  admin: { isGlobalOperator: boolean; countryGrants: Map<string, StudioCountryGrant> },
  targetCountryCode: string | null | undefined,
  allowedRoles: Set<string>
): boolean {
  const cc = normalizeCountryCodeStrict(targetCountryCode);
  if (!cc) return false;
  if (admin.isGlobalOperator) return true;
  const grant = admin.countryGrants.get(cc);
  if (!grant) return false;
  return allowedRoles.has(grant.assignedRole);
}

async function isCountryLivePublicEligible(
  supabase: any,
  countryCode: string
): Promise<{ ok: true; live: boolean } | { ok: false }> {
  if (countryCode === "ZZ") return { ok: true, live: false };
  const { data: row, error } = await supabase
    .from("countries")
    .select("code, public_launch_status, is_test_country")
    .eq("code", countryCode)
    .maybeSingle();
  if (error) return { ok: false };
  const status = String(row?.public_launch_status || "").trim().toUpperCase();
  const live = Boolean(row) && row.is_test_country === false && status === "LIVE";
  return { ok: true, live };
}

export async function handlePersonalRequestsRequest(
  req: Request,
  deps?: PersonalRequestsDeps
): Promise<Response> {
  const method = req.method.toUpperCase();
  if (method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseUrl = deps?.supabaseUrl ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_URL") || "" : "");
  const serviceRoleKey = deps?.serviceRoleKey ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "" : "");
  if (!deps?.supabase && (!supabaseUrl || !serviceRoleKey)) {
    return jsonResponse({ success: false, error: "SERVER_MISCONFIGURED" }, 500);
  }

  const supabase = deps?.supabase ?? createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const rateSecret = (typeof Deno !== "undefined" ? Deno.env.get("RATE_LIMIT_SECRET") : undefined) || (serviceRoleKey || "idemo-local-rate-secret").slice(0, 32);
  const clientIp = getClientIp(req);
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, "");

  try {
    // -------------------------------------------------------------------------
    // 1. GET /config?country=XX — Feature flag + dynamic regions & languages
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/config") && method === "GET") {
      const countryCode = normalizeCountryCodeStrict(
        url.searchParams.get("country") || url.searchParams.get("country_code") || ""
      );
      if (!countryCode) {
        return jsonResponse(
          { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country query parameter is required." },
          400
        );
      }

      const liveCheck = await isCountryLivePublicEligible(supabase, countryCode);
      if (!liveCheck.ok) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to verify country status." }, 500);
      }
      if (!liveCheck.live) {
        return jsonResponse({
          success: true,
          country_code: countryCode,
          enabled: false,
          countries: [],
          service_areas: [],
          languages: [],
        });
      }

      const { data: enabledFlag } = await supabase.rpc("is_personal_requests_country_enabled", {
        p_country_code: countryCode,
      });

      const [{ data: countries }, { data: areas }, { data: languages }] = await Promise.all([
        supabase
          .from("countries")
          .select("code, name_en, public_launch_status, is_test_country")
          .eq("public_launch_status", "LIVE")
          .eq("is_test_country", false)
          .order("name_en", { ascending: true }),
        supabase
          .from("service_areas")
          .select("id, name_en, country_code")
          .eq("country_code", countryCode)
          .order("name_en", { ascending: true }),
        supabase
          .from("languages")
          .select("id, code, name")
          .neq("code", "en-test")
          .order("name", { ascending: true }),
      ]);

      return jsonResponse({
        success: true,
        country_code: countryCode,
        enabled: Boolean(enabledFlag),
        countries: (countries || [])
          .filter((c: any) => c?.code && String(c.code).toUpperCase() !== "ZZ" && c.is_test_country === false && String(c.public_launch_status || "").toUpperCase() === "LIVE")
          .map((c: { code: string; name_en: string }) => ({
            code: c.code,
            name: c.name_en,
          })),
        service_areas: (areas || []).map((a: { id: string; name_en: string; country_code: string }) => ({
          id: a.id,
          name: a.name_en,
          country_code: a.country_code,
        })),
        languages: languages || [],
      });
    }

    // -------------------------------------------------------------------------
    // 2. POST /create — Visitor submits a new Personal Request
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/create") && method === "POST") {
      const allowed = await checkRateLimit(supabase, rateSecret, clientIp, "create", 5, clientIp, 15);
      if (!allowed) {
        return jsonResponse(
          { success: false, error: "RATE_LIMITED", message: "Too many requests. Please try again in a few minutes." },
          429
        );
      }

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponse({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400);
      }

      const countryCode = normalizeCountryCodeStrict(body.country_code);
      if (!countryCode) {
        return jsonResponse(
          { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country_code is required." },
          400
        );
      }

      const liveCheck = await isCountryLivePublicEligible(supabase, countryCode);
      if (!liveCheck.ok) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to verify country status." }, 500);
      }
      if (!liveCheck.live) {
        return jsonResponse(
          {
            success: false,
            error: "COUNTRY_NOT_ELIGIBLE",
            message: "Personal Requests are not available for this destination.",
          },
          403
        );
      }

      const destination = String(body.destination_label || "").trim();
      const description = String(body.description || "").trim();
      const preferredName = body.visitor_preferred_name ? String(body.visitor_preferred_name).trim() : null;

      // Deterministic server-side contact/PII screener on public Whiteboard text fields
      const destCheck = screenForContactDetails(destination);
      if (destCheck.blocked) {
        return jsonResponse({ success: false, error: "CONTACT_DETAILS_BLOCKED", message: destCheck.reason }, 400);
      }
      const descCheck = screenForContactDetails(description);
      if (descCheck.blocked) {
        return jsonResponse({ success: false, error: "CONTACT_DETAILS_BLOCKED", message: descCheck.reason }, 400);
      }

      const { data, error } = await supabase.rpc("create_personal_request_secure", {
        p_country_code: countryCode,
        p_service_area_id: body.service_area_id || null,
        p_destination_label: destination,
        p_preferred_date: body.preferred_date || null,
        p_alternative_date: body.alternative_date || null,
        p_duration_label: body.duration_label || null,
        p_party_size: Number(body.party_size || 2),
        p_preferred_language_id: body.preferred_language_id || null,
        p_budget_amount: body.budget_amount ? Number(body.budget_amount) : null,
        p_budget_currency: body.budget_currency || "EUR",
        p_budget_scope: body.budget_scope || null,
        p_experience_category: body.experience_category || null,
        p_description: description,
        p_visitor_preferred_name: preferredName,
        p_visitor_external_id: body.visitor_external_id || null,
        p_client_request_id: body.client_request_id || null,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Failed to create personal request." }, 500);
      }
      if (!data?.success) {
        return jsonResponse(data || { success: false, error: "CREATE_FAILED" }, 400);
      }
      return jsonResponse(data, 200);
    }

    // -------------------------------------------------------------------------
    // 3. GET /whiteboard — Anonymous Public Whiteboard Feed (1611 Public Space)
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/whiteboard") && method === "GET") {
      const allowed = await checkRateLimit(supabase, rateSecret, clientIp, "whiteboard", 30, "global", 600);
      if (!allowed) {
        return jsonResponse({ success: false, error: "RATE_LIMITED", message: "Please wait a moment before refreshing." }, 429);
      }

      const countryCode = normalizeCountryCodeStrict(
        url.searchParams.get("country") || url.searchParams.get("country_code") || ""
      );
      if (!countryCode) {
        return jsonResponse(
          { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country query parameter is required." },
          400
        );
      }

      const serviceAreaId = url.searchParams.get("service_area_id") || null;
      const page = Math.max(1, Number(url.searchParams.get("page") || 1));
      const pageSize = Math.min(20, Math.max(1, Number(url.searchParams.get("page_size") || 20)));

      const liveCheck = await isCountryLivePublicEligible(supabase, countryCode);
      if (!liveCheck.ok) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to verify destination status." }, 500);
      }
      if (!liveCheck.live) {
        return jsonResponse(
          {
            success: true,
            enabled: false,
            country_code: countryCode,
            page,
            page_size: pageSize,
            total_count: 0,
            requests: [],
          },
          200
        );
      }

      const { data, error } = await supabase.rpc("list_open_requests_public_secure", {
        p_country_code: countryCode,
        p_service_area_id: serviceAreaId,
        p_page: page,
        p_page_size: pageSize,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to load Whiteboard requests." }, 500);
      }
      return jsonResponse(data || { success: true, enabled: false, requests: [] }, 200);
    }

    // -------------------------------------------------------------------------
    // 4. POST /reply — Authenticated Partner Submits Proposal (Atomic FIFO)
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/reply") && method === "POST") {
      const rawSession = req.headers.get("x-partner-session")?.trim();
      if (!rawSession) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Partner sign-in is required to reply." }, 401, NO_STORE_HEADERS);
      }

      const tokenHash = await sha256Hex(rawSession);
      const { data: sessionData, error: sessionErr } = await supabase.rpc("validate_partner_session", {
        p_token_hash: tokenHash,
      });

      if (sessionErr) {
        return jsonResponse(
          { success: false, error: "AUTH_ERROR", message: "Unable to verify partner session." },
          502,
          NO_STORE_HEADERS
        );
      }

      if (!isPlainObject(sessionData) || typeof sessionData.valid !== "boolean") {
        return jsonResponse(
          { success: false, error: "INVALID_BACKEND_RESPONSE", message: "Unexpected session validation response." },
          502,
          NO_STORE_HEADERS
        );
      }

      if (!sessionData.valid || typeof sessionData.partner_id !== "string" || !sessionData.partner_id.trim()) {
        return jsonResponse(
          {
            success: false,
            error: typeof sessionData.error_code === "string" ? sessionData.error_code : "UNAUTHORIZED",
            message: "Invalid or expired partner session.",
          },
          401,
          NO_STORE_HEADERS
        );
      }

      // Mandatory P2.2B confinement BEFORE invoking proposal submission RPC
      if (typeof sessionData.is_onboarding_template !== "boolean" || typeof sessionData.must_change_pin !== "boolean") {
        return jsonResponse(
          {
            success: false,
            error: "INVALID_BACKEND_RESPONSE",
            message: "Session validation response missing required confinement flags.",
          },
          502,
          NO_STORE_HEADERS
        );
      }

      if (sessionData.is_onboarding_template === true) {
        return jsonResponse(
          {
            success: false,
            error: "TEMPLATE_SESSION_RESTRICTED",
            message: "Shared onboarding template sessions cannot reply to Personal Requests.",
          },
          403,
          NO_STORE_HEADERS
        );
      }

      if (sessionData.must_change_pin === true) {
        return jsonResponse(
          {
            success: false,
            error: "PIN_CHANGE_REQUIRED",
            message: "You must replace your temporary PIN before replying to Personal Requests.",
          },
          403,
          NO_STORE_HEADERS
        );
      }

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponse({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
      }
      const message = String(body.message || "").trim();
      const msgCheck = screenForContactDetails(message);
      if (msgCheck.blocked) {
        return jsonResponse({ success: false, error: "CONTACT_DETAILS_BLOCKED", message: msgCheck.reason }, 400, NO_STORE_HEADERS);
      }

      const { data, error } = await supabase.rpc("submit_personal_request_proposal_secure", {
        p_partner_id: sessionData.partner_id,
        p_request_id: body.request_id || null,
        p_response_type: body.response_type || "accept_as_requested",
        p_message: message,
        p_proposed_start_at: body.proposed_start_at || null,
        p_proposed_end_at: body.proposed_end_at || null,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to submit proposal." }, 500, NO_STORE_HEADERS);
      }
      if (!data?.success) {
        const errCode = typeof data?.error === "string" ? data.error.toUpperCase() : "";
        let statusCode = 400;
        if (errCode === "PROPOSALS_CLOSED" || errCode === "ALREADY_SUBMITTED") {
          statusCode = 409;
        } else if (
          errCode === "STUDIO_VERIFICATION_REQUIRED" ||
          errCode === "NOT_ROUTING_ELIGIBLE" ||
          errCode === "PARTNER_NOT_ACTIVE" ||
          errCode === "PASSPORT_NOT_APPROVED" ||
          errCode === "COUNTRY_MISMATCH" ||
          errCode === "TEMPLATE_PROPOSAL_FORBIDDEN" ||
          errCode === "FORBIDDEN"
        ) {
          statusCode = 403;
        }
        return jsonResponse(data, statusCode, NO_STORE_HEADERS);
      }

      // Optional non-blocking push notification if visitor had an existing OneSignal alias
      if (data.visitor_external_id && data.public_reference_code) {
        sendOptionalVisitorPush(data.visitor_external_id, data.public_reference_code);
      }

      // Strip internal visitor_external_id before returning to Partner client
      const { visitor_external_id: _omit, ...safePayload } = data;
      return jsonResponse(safePayload, 200, NO_STORE_HEADERS);
    }

    // -------------------------------------------------------------------------
    // 5. GET /visitor/status?request_id=... — Visitor Reviews Request & Proposals
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/visitor/status") && method === "GET") {
      const requestId = url.searchParams.get("request_id");
      const rawToken = req.headers.get("x-visitor-token")?.trim();
      if (!requestId || !rawToken) {
        return jsonResponse({ success: false, error: "UNAUTHORIZED", message: "Request ID and token are required." }, 401, NO_STORE_HEADERS);
      }

      const allowed = await checkRateLimit(supabase, rateSecret, clientIp, "vstatus", 30, requestId, 120);
      if (!allowed) {
        return jsonResponse({ success: false, error: "RATE_LIMITED" }, 429, NO_STORE_HEADERS);
      }

      const { data, error } = await supabase.rpc("get_visitor_personal_request_secure", {
        p_request_id: requestId,
        p_raw_token: rawToken,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to load request status." }, 500, NO_STORE_HEADERS);
      }
      if (!data?.success) {
        return jsonResponse(data, 401, NO_STORE_HEADERS);
      }

      // Sign approved Partner Passport photos (300s TTL, reusing existing partner-passports bucket)
      const proposals = Array.isArray(data.proposals) ? data.proposals : [];
      const enrichedProposals = await Promise.all(
        proposals.map(async (prop: any) => {
          const rawPhotoPath = prop?.passport?.published_photo_path;
          let photoUrl: string | null = null;
          if (rawPhotoPath && typeof rawPhotoPath === "string") {
            try {
              const { data: signed } = await supabase.storage
                .from("partner-passports")
                .createSignedUrl(rawPhotoPath, 300);
              photoUrl = signed?.signedUrl || null;
            } catch {
              photoUrl = null;
            }
          }
          return {
            ...prop,
            passport: {
              ...(prop.passport || {}),
              photo_url: photoUrl,
              published_photo_path: undefined,
            },
          };
        })
      );

      // Strictly post-selection contact disclosure (Principle 41):
      // NEVER expose partner phone/email prior to selection, and NEVER fall back to draft contact fields.
      let selectedPartnerContact: {
        partner_id: string;
        partner_name: string;
        partner_code: string;
        contact_phone: string | null;
        contact_email: string | null;
      } | null = null;

      if (data.request?.status === "selected" && data.request?.selected_proposal_id) {
        const selectedProp = enrichedProposals.find(
          (p: any) =>
            p.proposal_id === data.request.selected_proposal_id &&
            p.status === "selected"
        );
        if (selectedProp?.partner_id) {
          const { data: approvedProfile } = await supabase
            .from("partner_profile_content")
            .select("published_contact_phone, published_contact_email, review_status")
            .eq("partner_id", selectedProp.partner_id)
            .eq("review_status", "approved")
            .maybeSingle();

          if (approvedProfile) {
            const phone =
              typeof approvedProfile.published_contact_phone === "string" &&
              approvedProfile.published_contact_phone.trim()
                ? approvedProfile.published_contact_phone.trim()
                : null;
            const email =
              typeof approvedProfile.published_contact_email === "string" &&
              approvedProfile.published_contact_email.trim()
                ? approvedProfile.published_contact_email.trim()
                : null;

            if (phone || email) {
              selectedPartnerContact = {
                partner_id: selectedProp.partner_id,
                partner_name: selectedProp.partner_name || "Verified Partner",
                partner_code: selectedProp.partner_code || "IDM-PTR",
                contact_phone: phone,
                contact_email: email,
              };
            }
          }
        }
      }

      return jsonResponse(
        {
          ...data,
          proposals: enrichedProposals,
          selected_partner_contact: selectedPartnerContact,
        },
        200,
        NO_STORE_HEADERS
      );
    }

    // -------------------------------------------------------------------------
    // 6. POST /visitor/select — Visitor Selects Proposal -> Atomic Conversion
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/visitor/select") && method === "POST") {
      const rawToken = req.headers.get("x-visitor-token")?.trim();
      const body = await req.json().catch(() => ({}));
      if (!rawToken || !body.request_id || !body.proposal_id) {
        return jsonResponse({ success: false, error: "INVALID_REQUEST", message: "Missing required fields." }, 400, NO_STORE_HEADERS);
      }

      const { data, error } = await supabase.rpc("select_personal_request_proposal_secure", {
        p_request_id: body.request_id,
        p_raw_token: rawToken,
        p_proposal_id: body.proposal_id,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to confirm proposal selection." }, 500, NO_STORE_HEADERS);
      }
      if (!data?.success) {
        return jsonResponse(data, 400, NO_STORE_HEADERS);
      }
      return jsonResponse(data, 200, NO_STORE_HEADERS);
    }

    // -------------------------------------------------------------------------
    // 7. POST /visitor/action — Visitor Declines Proposal, Reopens, or Cancels
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/visitor/action") && method === "POST") {
      const rawToken = req.headers.get("x-visitor-token")?.trim();
      const body = await req.json().catch(() => ({}));
      if (!rawToken || !body.request_id || !body.action) {
        return jsonResponse({ success: false, error: "INVALID_REQUEST", message: "Missing required fields." }, 400, NO_STORE_HEADERS);
      }

      const { data, error } = await supabase.rpc("resolve_personal_request_visitor_action_secure", {
        p_request_id: body.request_id,
        p_raw_token: rawToken,
        p_action: body.action,
        p_proposal_id: body.proposal_id || null,
        p_reason: body.reason || null,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to process request action." }, 500, NO_STORE_HEADERS);
      }
      if (!data?.success) {
        return jsonResponse(data, 400, NO_STORE_HEADERS);
      }
      return jsonResponse(data, 200, NO_STORE_HEADERS);
    }

    // -------------------------------------------------------------------------
    // 8. ADMIN STUDIO ROUTES: /admin/list, /admin/moderate, /admin/toggle
    // -------------------------------------------------------------------------
    if (pathname.endsWith("/admin/list") && method === "GET") {
      const adminCheck = await verifyStudioAdmin(req, supabase, deps);
      if (!adminCheck.ok) {
        return jsonResponse({ success: false, error: adminCheck.error, message: adminCheck.message }, adminCheck.status, NO_STORE_HEADERS);
      }

      const readableCountries = getAuthorizedCountries(adminCheck.countryGrants, STUDIO_READ_ROLES);
      if (!adminCheck.isGlobalOperator && readableCountries.length === 0) {
        return jsonResponse({
          success: false,
          error: "FORBIDDEN",
          message: "No authorized Studio country scope assigned for Personal Requests access.",
        }, 403, NO_STORE_HEADERS);
      }

      const rawRequestedCountry = (url.searchParams.get("country") || url.searchParams.get("country_code") || "").trim();
      let requestedCountryFilter: string | null = null;
      if (rawRequestedCountry) {
        requestedCountryFilter = normalizeCountryCodeStrict(rawRequestedCountry);
        if (!requestedCountryFilter) {
          return jsonResponse({ success: false, error: "INVALID_COUNTRY_CODE", message: "Invalid country filter." }, 400, NO_STORE_HEADERS);
        }
        if (!hasStudioAuthorityForCountry(adminCheck, requestedCountryFilter, STUDIO_READ_ROLES)) {
          return jsonResponse({
            success: false,
            error: "COUNTRY_SCOPE_FORBIDDEN",
            message: "Requested country is outside your assigned Studio scope.",
          }, 403, NO_STORE_HEADERS);
        }
      }

      const [{ data: settingRow }, reqQuery] = await Promise.all([
        supabase
          .from("system_settings")
          .select("value")
          .eq("key", "personal_requests_enabled_countries")
          .maybeSingle(),
        (() => {
          let q = supabase
            .from("personal_requests")
            .select(
              "id, public_reference_code, country_code, destination_label, preferred_date, party_size, status, round_number, proposal_count, max_proposals, expires_at, created_at, description"
            )
            .order("created_at", { ascending: false })
            .limit(50);
          if (requestedCountryFilter) {
            q = q.eq("country_code", requestedCountryFilter);
          } else if (!adminCheck.isGlobalOperator) {
            q = q.in("country_code", readableCountries);
          }
          return q;
        })(),
      ]);

      const allEnabledCountries = (settingRow?.value || "")
        .split(",")
        .map((c: string) => c.trim().toUpperCase())
        .filter(Boolean);

      const scopedEnabledCountries = adminCheck.isGlobalOperator
        ? allEnabledCountries
        : allEnabledCountries.filter((cc: string) => readableCountries.includes(cc));

      return jsonResponse({
        success: true,
        enabled_countries: scopedEnabledCountries,
        requests: reqQuery.data || [],
      }, 200, NO_STORE_HEADERS);
    }

    if (pathname.endsWith("/admin/toggle") && method === "POST") {
      const adminCheck = await verifyStudioAdmin(req, supabase, deps);
      if (!adminCheck.ok) {
        return jsonResponse({ success: false, error: adminCheck.error, message: adminCheck.message }, adminCheck.status, NO_STORE_HEADERS);
      }

      if (!adminCheck.isCreator) {
        return jsonResponse({
          success: false,
          error: "FORBIDDEN_CREATOR_ONLY",
          message: "Only the verified Global IDEMO Creator may toggle country-level Personal Requests activation.",
        }, 403, NO_STORE_HEADERS);
      }

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponse({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
      }
      const countryCode = normalizeCountryCodeStrict(body.country_code);
      const enabled = Boolean(body.enabled);
      if (!countryCode) {
        return jsonResponse({ success: false, error: "INVALID_COUNTRY", message: "Valid country_code is required." }, 400, NO_STORE_HEADERS);
      }

      const { data: validCountry, error: countryErr } = await supabase
        .from("countries")
        .select("code, is_test_country, public_launch_status")
        .eq("code", countryCode)
        .maybeSingle();
      if (countryErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to verify destination." }, 500, NO_STORE_HEADERS);
      }
      if (!validCountry) {
        return jsonResponse({ success: false, error: "INVALID_COUNTRY", message: "Country not found." }, 400, NO_STORE_HEADERS);
      }
      if (enabled && (countryCode === "ZZ" || validCountry.is_test_country === true)) {
        return jsonResponse({
          success: false,
          error: "TEST_COUNTRY_ACTIVATION_BLOCKED",
          message: "Synthetic test countries cannot be enabled for public Personal Requests.",
        }, 403, NO_STORE_HEADERS);
      }

      const { data: currentSetting } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "personal_requests_enabled_countries")
        .maybeSingle();

      const set = new Set<string>(
        (currentSetting?.value || "")
          .split(",")
          .map((c: string) => c.trim().toUpperCase())
          .filter(Boolean)
      );
      if (enabled) set.add(countryCode);
      else set.delete(countryCode);

      const nextValue = Array.from(set).sort().join(",");

      const { error: upsertErr } = await supabase.from("system_settings").upsert(
        {
          key: "personal_requests_enabled_countries",
          value: nextValue,
          description:
            "Comma-separated ISO country codes where Personal Requests & Partner Open Requests Whiteboard are enabled.",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );

      if (upsertErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to update Personal Requests country setting." }, 500, NO_STORE_HEADERS);
      }

      await supabase.from("audit_logs").insert({
        actor_auth_user_id: adminCheck.user.id,
        actor_role: "creator",
        action: "personal_requests_country_toggled",
        resource_type: "system_settings",
        resource_id: adminCheck.user.id,
        result: "success",
        safe_metadata: { country_code: countryCode, enabled, enabled_countries: nextValue },
      });

      return jsonResponse({
        success: true,
        country_code: countryCode,
        enabled,
        enabled_countries: Array.from(set).sort(),
      }, 200, NO_STORE_HEADERS);
    }

    if (pathname.endsWith("/admin/moderate") && method === "POST") {
      const adminCheck = await verifyStudioAdmin(req, supabase, deps);
      if (!adminCheck.ok) {
        return jsonResponse({ success: false, error: adminCheck.error, message: adminCheck.message }, adminCheck.status, NO_STORE_HEADERS);
      }

      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponse({ success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, NO_STORE_HEADERS);
      }
      if (!body.request_id || typeof body.request_id !== "string" || !body.request_id.trim()) {
        return jsonResponse({ success: false, error: "MISSING_FIELDS", message: "request_id is required." }, 400, NO_STORE_HEADERS);
      }

      const { data: reqRow, error: reqLookupErr } = await supabase
        .from("personal_requests")
        .select("id, country_code")
        .eq("id", body.request_id.trim())
        .maybeSingle();

      if (reqLookupErr) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to verify request ownership." }, 500, NO_STORE_HEADERS);
      }
      if (!reqRow) {
        return jsonResponse({ success: false, error: "NOT_FOUND", message: "Personal request not found." }, 404, NO_STORE_HEADERS);
      }

      const reqCountry = normalizeCountryCodeStrict(reqRow.country_code);
      if (!reqCountry || !hasStudioAuthorityForCountry(adminCheck, reqCountry, STUDIO_MUTATION_ROLES)) {
        const hasReadOnlyGrant = !adminCheck.isGlobalOperator && reqCountry && adminCheck.countryGrants.has(reqCountry);
        return jsonResponse({
          success: false,
          error: hasReadOnlyGrant ? "FORBIDDEN" : "COUNTRY_SCOPE_FORBIDDEN",
          message: hasReadOnlyGrant
            ? "Your assigned Studio role does not permit moderating Personal Requests."
            : "This request belongs to a country outside your assigned Studio scope.",
        }, 403, NO_STORE_HEADERS);
      }

      const { data, error } = await supabase.rpc("admin_moderate_personal_request_secure", {
        p_request_id: body.request_id.trim(),
        p_admin_uid: adminCheck.user.id,
        p_action: body.action || "hide",
        p_reason: body.reason || null,
      });

      if (error) {
        return jsonResponse({ success: false, error: "DATABASE_ERROR", message: "Unable to moderate personal request." }, 500, NO_STORE_HEADERS);
      }
      return jsonResponse(data, data?.success ? 200 : 400, NO_STORE_HEADERS);
    }

    return jsonResponse({ success: false, error: "NOT_FOUND" }, 404);
  } catch {
    return jsonResponse(
      { success: false, error: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
      500
    );
  }
}

if (typeof (globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__ === "undefined") {
  serve((req: Request) => handlePersonalRequestsRequest(req));
}
