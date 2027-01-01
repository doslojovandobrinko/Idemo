// IDEMO PARTNER PRIVATE PRIVILEGES EDGE FUNCTION (ALL COUNTRIES)
// Supports:
//   - GET  /public?country_code=XX              (Visitor sanitized read-only live openings)
//   - GET  /partner/list                        (Partner Portal own privileges + permission check)
//   - POST /partner/create                      (Trusted partner instant publish; max 2 active, max 7d)
//   - POST /partner/update-spots                (Partner manual spot adjustment / mark filled)
//   - POST /partner/withdraw                    (Partner withdraw live opening)
//   - GET  /admin/list?country_code=XX          (Studio Admin monitor for country)
//   - POST /admin/toggle-partner-permission     (Studio Admin grant/revoke can_publish_privileges)
//   - POST /admin/pause                         (Studio Admin instant kill switch)
//   - POST /admin/resume                        (Studio Admin resume paused opening if still valid)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COUNTRY_CODE_RE = /^[A-Z]{2,8}$/;
const MAX_ACTIVE_PRIVILEGES_PER_PARTNER = 2;
const MAX_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const MIN_DURATION_MS = 60 * 60 * 1000;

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

interface AuthoritativeStudioAdmin {
  userId: string;
  isCreator: boolean;
  isGlobalSuperAdmin: boolean;
  isGlobalOperator: boolean;
  countryGrants: Map<string, StudioCountryGrant>;
}

export interface PartnerPrivilegesDeps {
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

function buildCorsHeaders(req: Request, isAuthenticatedRoute: boolean): Record<string, string> {
  const origin = req.headers.get("Origin");
  const allowOrigin = origin && origin.trim().length > 0
    ? origin.trim()
    : (isAuthenticatedRoute ? "null" : "*");

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-partner-session",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResponse(req: Request, data: unknown, status = 200, isAuthenticatedRoute = false) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...buildCorsHeaders(req, isAuthenticatedRoute),
      ...(isAuthenticatedRoute ? NO_STORE_HEADERS : {}),
      "Content-Type": "application/json",
    },
  });
}

async function sha256Hex(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyStudioAdmin(
  supabase: any,
  req: Request,
  deps?: PartnerPrivilegesDeps
): Promise<
  | { ok: true; admin: AuthoritativeStudioAdmin }
  | { ok: false; status: number; error: string; message: string }
> {
  if (req.headers.has("x-partner-session")) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN",
      message: "Partner sessions cannot perform Studio Admin actions.",
    };
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Studio Admin bearer token is required.",
    };
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Studio Admin bearer token is required.",
    };
  }

  let authData: any;
  let authErr: any;
  try {
    const res = await supabase.auth.getUser(token);
    authData = res?.data;
    authErr = res?.error;
  } catch {
    return {
      ok: false,
      status: 503,
      error: "AUTH_BACKEND_UNAVAILABLE",
      message: "Studio authentication service is temporarily unavailable.",
    };
  }

  const user = authData?.user;
  if (authErr || !user || typeof user.id !== "string" || !user.id.trim()) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Invalid or expired Studio Admin session.",
    };
  }

  if (!isAuthUserAccountActive(user)) {
    return {
      ok: false,
      status: 403,
      error: "FORBIDDEN",
      message: "Studio account is inactive, unconfirmed, or suspended.",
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
        status: 503,
        error: "AUTH_CONFIG_ERROR",
        message: "Authoritative Studio identity verification is not configured.",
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
      status: 503,
      error: "AUTH_AUTHORITY_UNAVAILABLE",
      message: "Authoritative Studio identity service is temporarily unavailable.",
    };
  }

  if (scopeRes?.error) {
    return {
      ok: false,
      status: 503,
      error: "AUTH_AUTHORITY_UNAVAILABLE",
      message: "Unable to verify authoritative Studio permissions.",
    };
  }

  const scopeData = scopeRes?.data;
  if (!isPlainObject(scopeData) || typeof scopeData.authenticated !== "boolean") {
    return {
      ok: false,
      status: 502,
      error: "INVALID_AUTHORITY_RESPONSE",
      message: "Unexpected Studio authority response.",
    };
  }

  if (scopeData.authenticated !== true) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Studio session could not be authenticated.",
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
      });
    }
  }

  return {
    ok: true,
    admin: {
      userId: user.id,
      isCreator,
      isGlobalSuperAdmin,
      isGlobalOperator,
      countryGrants,
    },
  };
}

function getAuthorizedCountries(admin: AuthoritativeStudioAdmin, allowedRoles: Set<string>): string[] {
  const result: string[] = [];
  for (const [cc, grant] of admin.countryGrants.entries()) {
    if (allowedRoles.has(grant.assignedRole)) {
      result.push(cc);
    }
  }
  return result;
}

function hasStudioAuthorityForCountry(
  admin: AuthoritativeStudioAdmin,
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

function resolveAuditActorRole(admin: AuthoritativeStudioAdmin, countryCode: string): string {
  if (admin.isCreator) return "creator";
  if (admin.isGlobalSuperAdmin) return "super_admin";
  return admin.countryGrants.get(countryCode)?.assignedRole || "country_operator";
}

async function verifyPartnerSession(
  supabase: any,
  req: Request
): Promise<
  | {
      ok: true;
      partner: {
        id: string;
        public_code: string | null;
        name: string;
        status: string;
        studio_verification_status: string | null;
        is_onboarding_template: boolean;
        can_publish_privileges: boolean;
        country_code: string;
        must_change_pin: boolean;
      };
    }
  | { ok: false; status: number; error: string; message: string }
> {
  const rawToken = req.headers.get("x-partner-session");
  if (!rawToken || !rawToken.trim()) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Missing x-partner-session header credential.",
    };
  }

  const tokenHash = await sha256Hex(rawToken.trim());
  let sessionData: any;
  let sessionErr: any;
  try {
    const res = await supabase.rpc("validate_partner_session", {
      p_token_hash: tokenHash,
    });
    sessionData = res?.data;
    sessionErr = res?.error;
  } catch {
    return {
      ok: false,
      status: 503,
      error: "AUTH_BACKEND_UNAVAILABLE",
      message: "Session verification service is temporarily unavailable.",
    };
  }

  if (sessionErr) {
    return {
      ok: false,
      status: 502,
      error: "AUTH_ERROR",
      message: "Unable to verify partner session.",
    };
  }

  if (!isPlainObject(sessionData) || typeof sessionData.valid !== "boolean") {
    return {
      ok: false,
      status: 502,
      error: "INVALID_BACKEND_RESPONSE",
      message: "Unexpected session validation response.",
    };
  }

  if (!sessionData.valid || typeof sessionData.partner_id !== "string" || !sessionData.partner_id.trim()) {
    return {
      ok: false,
      status: 401,
      error: typeof sessionData.error_code === "string" ? sessionData.error_code : "UNAUTHORIZED",
      message: "Invalid or expired partner session.",
    };
  }

  if (typeof sessionData.is_onboarding_template !== "boolean" || typeof sessionData.must_change_pin !== "boolean") {
    return {
      ok: false,
      status: 502,
      error: "INVALID_BACKEND_RESPONSE",
      message: "Session validation response missing required confinement flags.",
    };
  }

  if (sessionData.is_onboarding_template === true) {
    return {
      ok: false,
      status: 403,
      error: "TEMPLATE_SESSION_RESTRICTED",
      message: "Shared onboarding template sessions cannot access Private Openings.",
    };
  }

  if (sessionData.must_change_pin === true) {
    return {
      ok: false,
      status: 403,
      error: "PIN_CHANGE_REQUIRED",
      message: "You must replace your temporary PIN before accessing Private Openings.",
    };
  }

  const { data: partnerRow, error: partnerErr } = await supabase
    .from("partners")
    .select(
      "id, public_code, name, status, studio_verification_status, is_onboarding_template, can_publish_privileges, country_code, must_change_pin"
    )
    .eq("id", sessionData.partner_id)
    .maybeSingle();

  if (partnerErr) {
    return {
      ok: false,
      status: 500,
      error: "DATABASE_ERROR",
      message: "Unable to load partner account details.",
    };
  }

  if (!partnerRow) {
    return {
      ok: false,
      status: 404,
      error: "PARTNER_NOT_FOUND",
      message: "Partner account record not found.",
    };
  }

  if (partnerRow.is_onboarding_template !== false) {
    return {
      ok: false,
      status: 403,
      error: "TEMPLATE_SESSION_RESTRICTED",
      message: "Shared onboarding template accounts cannot access Private Openings.",
    };
  }

  if (partnerRow.must_change_pin !== false) {
    return {
      ok: false,
      status: 403,
      error: "PIN_CHANGE_REQUIRED",
      message: "You must replace your temporary PIN before accessing Private Openings.",
    };
  }

  const normalizedStatus = String(partnerRow.status || "").trim().toLowerCase();
  if (normalizedStatus !== "active") {
    return {
      ok: false,
      status: 403,
      error: "PARTNER_NOT_ACTIVE",
      message: "Only active partner accounts may access Private Openings.",
    };
  }

  const authoritativeCountry = normalizeCountryCodeStrict(partnerRow.country_code);
  const sessionCountry = sessionData.country_code ? normalizeCountryCodeStrict(sessionData.country_code) : null;
  if (
    !authoritativeCountry ||
    authoritativeCountry === "ZZ" ||
    (sessionCountry && sessionCountry !== authoritativeCountry)
  ) {
    return {
      ok: false,
      status: 403,
      error: "PARTNER_COUNTRY_INVALID",
      message: "Partner country assignment is missing, invalid, or inconsistent.",
    };
  }

  return {
    ok: true,
    partner: {
      id: String(partnerRow.id),
      public_code: partnerRow.public_code || null,
      name: partnerRow.name || "Verified Partner",
      status: normalizedStatus,
      studio_verification_status: typeof partnerRow.studio_verification_status === "string"
        ? partnerRow.studio_verification_status
        : null,
      is_onboarding_template: false,
      can_publish_privileges: partnerRow.can_publish_privileges === true,
      country_code: authoritativeCountry,
      must_change_pin: false,
    },
  };
}

export async function handlePartnerPrivilegesRequest(
  req: Request,
  deps?: PartnerPrivilegesDeps
): Promise<Response> {
  const method = req.method.toUpperCase();
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, "");
  const routePath = pathname.replace(/^\/(?:functions\/v1\/)?partner_privileges(?=\/|$)/, "") || "/";
  const isPublicRoute = routePath === "/public";

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req, !isPublicRoute) });
  }

  const supabaseUrl = deps?.supabaseUrl ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_URL") || "" : "");
  const serviceRoleKey = deps?.serviceRoleKey ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "" : "");
  if (!deps?.supabase && (!supabaseUrl || !serviceRoleKey)) {
    return jsonResponse(req, { success: false, error: "SERVER_CONFIG_ERROR", message: "Missing server configuration." }, 500, !isPublicRoute);
  }

  const supabase = deps?.supabase ?? createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // ========================================================================
    // 1. PUBLIC VISITOR READ: GET /public?country_code=XX
    //    Strictly LIVE non-test countries and active verified individual partners.
    // ========================================================================
    if (routePath === "/public" && method === "GET") {
      const requestedCode = normalizeCountryCodeStrict(
        url.searchParams.get("country_code") || url.searchParams.get("country") || ""
      );
      if (!requestedCode) {
        return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Valid country_code query parameter is required." }, 400, false);
      }

      if (requestedCode === "ZZ") {
        return jsonResponse(req, { success: true, country_code: requestedCode, privileges: [] }, 200, false);
      }

      const { data: countryRow, error: countryErr } = await supabase
        .from("countries")
        .select("code, public_launch_status, is_test_country")
        .eq("code", requestedCode)
        .maybeSingle();

      if (countryErr) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to verify destination publication status." }, 500, false);
      }

      const launchStatus = String(countryRow?.public_launch_status || "").trim().toUpperCase();
      if (!countryRow || countryRow.is_test_country !== false || launchStatus !== "LIVE") {
        return jsonResponse(req, { success: true, country_code: requestedCode, privileges: [] }, 200, false);
      }

      const resolveApprovedRecommendationImage = (rec: any): string | null => {
        if (!rec || typeof rec !== "object") return null;
        const isMalformed = (val: string) =>
          !val ||
          val.endsWith("/.webp") ||
          val === "/src/assets/images/.webp" ||
          val === "/assets/images/.webp";
        const meta = rec.metadata && typeof rec.metadata === "object" && !Array.isArray(rec.metadata)
          ? rec.metadata
          : null;
        const approval = meta?.mediaApproval && typeof meta.mediaApproval === "object" && !Array.isArray(meta.mediaApproval)
          ? meta.mediaApproval
          : null;
        if (
          approval &&
          approval.status === "approved" &&
          typeof approval.approvedImageUrl === "string" &&
          typeof approval.approvingHuman === "string" &&
          approval.approvingHuman.trim().length > 0 &&
          typeof approval.approvalTimestamp === "string" &&
          !Number.isNaN(Date.parse(approval.approvalTimestamp))
        ) {
          const approvedUrl = approval.approvedImageUrl.trim();
          if (!isMalformed(approvedUrl)) return approvedUrl;
        }
        const rawImage = typeof rec.image_url === "string" ? rec.image_url.trim() : "";
        return !isMalformed(rawImage) ? rawImage : null;
      };

      const nowIso = new Date().toISOString();
      const { data: rows, error } = await supabase
        .from("partner_privileges")
        .select(
          `id, country_code, partner_id, recommendation_id, headline, venue_name, locality, summary,
           indicative_rate, spots_total, spots_remaining, expires_at, created_at,
           partners!inner(id, name, status, country_code, is_onboarding_template, must_change_pin, studio_verification_status, can_publish_privileges),
           recommendations(id, source_id, title_en, image_url, metadata)`
        )
        .eq("country_code", requestedCode)
        .eq("status", "active")
        .gt("expires_at", nowIso)
        .gt("spots_remaining", 0)
        .eq("partners.status", "active")
        .eq("partners.country_code", requestedCode)
        .eq("partners.is_onboarding_template", false)
        .eq("partners.must_change_pin", false)
        .eq("partners.can_publish_privileges", true)
        .order("expires_at", { ascending: true })
        .limit(30);

      if (error) {
        return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to load Private Openings." }, 500, false);
      }

      const eligibleRows = (rows || []).filter((r: any) => {
        const p = r?.partners;
        if (!p || typeof p !== "object") return false;
        const pStatus = String(p.status || "").trim().toLowerCase();
        const pCountry = normalizeCountryCodeStrict(p.country_code);
        const oCountry = normalizeCountryCodeStrict(r.country_code);
        return (
          pStatus === "active" &&
          p.is_onboarding_template === false &&
          p.must_change_pin === false &&
          p.can_publish_privileges === true &&
          isPartnerStudioVerified(p.studio_verification_status) &&
          pCountry === requestedCode &&
          oCountry === requestedCode
        );
      });

      const sanitized = eligibleRows.map((r: any) => ({
        id: r.id,
        country_code: r.country_code,
        partner_id: r.partner_id,
        partner_name: r.partners?.name || "Verified IDEMO Partner",
        recommendation_id: r.recommendation_id || null,
        recommendation_source_id: r.recommendations?.source_id || null,
        recommendation_title: r.recommendations?.title_en || null,
        recommendation_image: resolveApprovedRecommendationImage(r.recommendations),
        headline: r.headline,
        venue_name: r.venue_name,
        locality: r.locality,
        summary: r.summary,
        indicative_rate: r.indicative_rate || null,
        spots_total: r.spots_total,
        spots_remaining: r.spots_remaining,
        expires_at: r.expires_at,
        created_at: r.created_at,
      }));

      return jsonResponse(req, {
        success: true,
        country_code: requestedCode,
        privileges: sanitized,
      }, 200, false);
    }

    // ========================================================================
    // 2. PARTNER PORTAL ENDPOINTS (REQUIRE x-partner-session)
    // ========================================================================
    if (routePath.startsWith("/partner/")) {
      const auth = await verifyPartnerSession(supabase, req);
      if (!auth.ok) {
        return jsonResponse(req, { success: false, error: auth.error, message: auth.message }, auth.status, true);
      }

      const partner = auth.partner;
      const partnerIsVerified = isPartnerStudioVerified(partner.studio_verification_status);
      const partnerCanPublishCommercial =
        partner.status === "active" &&
        partner.is_onboarding_template === false &&
        partner.must_change_pin === false &&
        partnerIsVerified &&
        partner.can_publish_privileges === true;

      // GET /partner/list
      if (routePath === "/partner/list" && method === "GET") {
        const { data: rows, error } = await supabase
          .from("partner_privileges")
          .select(
            "id, country_code, partner_id, recommendation_id, headline, venue_name, locality, summary, indicative_rate, spots_total, spots_remaining, expires_at, status, admin_pause_reason, created_at, updated_at, recommendations(id, source_id, title_en)"
          )
          .eq("partner_id", partner.id)
          .eq("country_code", partner.country_code)
          .order("created_at", { ascending: false })
          .limit(30);

        if (error) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to load partner Private Openings." }, 500, true);
        }

        const nowMs = Date.now();
        const normalized = (rows || []).map((r: any) => {
          const isTimeExpired = r.status === "active" && new Date(r.expires_at).getTime() <= nowMs;
          return {
            id: r.id,
            country_code: r.country_code,
            partner_id: r.partner_id,
            recommendation_id: r.recommendation_id || null,
            recommendation_source_id: r.recommendations?.source_id || null,
            recommendation_title: r.recommendations?.title_en || null,
            headline: r.headline,
            venue_name: r.venue_name,
            locality: r.locality,
            summary: r.summary,
            indicative_rate: r.indicative_rate || null,
            spots_total: r.spots_total,
            spots_remaining: r.spots_remaining,
            expires_at: r.expires_at,
            status: isTimeExpired ? "expired" : r.status,
            admin_pause_reason: r.admin_pause_reason || null,
            created_at: r.created_at,
            updated_at: r.updated_at,
          };
        });

        const activeCount = normalized.filter((r: any) => r.status === "active" && r.spots_remaining > 0).length;

        return jsonResponse(req, {
          success: true,
          can_publish_privileges: partnerCanPublishCommercial,
          studio_verification_status: partner.studio_verification_status || "unverified",
          partner_status: partner.status,
          partner_country_code: partner.country_code,
          partner_name: partner.name,
          active_count: activeCount,
          max_active: MAX_ACTIVE_PRIVILEGES_PER_PARTNER,
          privileges: normalized,
        }, 200, true);
      }

      // POST /partner/create
      if (routePath === "/partner/create" && method === "POST") {
        if (!partnerIsVerified) {
          return jsonResponse(req, {
            success: false,
            error: "STUDIO_VERIFICATION_REQUIRED",
            message: "Your partner account must complete Studio verification before publishing Private Openings.",
          }, 403, true);
        }
        if (!partnerCanPublishCommercial) {
          return jsonResponse(req, {
            success: false,
            error: "PRIVILEGES_NOT_ENABLED",
            message: "Your partner account is not yet authorized by Studio Admin to publish Private Openings.",
          }, 403, true);
        }

        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse(req, { success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, true);
        }
        const headline = String(body.headline || "").trim();
        const venueName = String(body.venue_name || "").trim();
        const locality = String(body.locality || "").trim();
        const summary = String(body.summary || "").trim();
        const indicativeRate = body.indicative_rate ? String(body.indicative_rate).trim() : null;
        const spotsTotal = Number(body.spots_total);
        const durationHours = body.duration_hours !== undefined ? Number(body.duration_hours) : null;
        const explicitExpiresAt = typeof body.expires_at === "string" && body.expires_at.trim() ? body.expires_at.trim() : null;
        const rawRecId = typeof body.recommendation_id === "string" && body.recommendation_id.trim() ? body.recommendation_id.trim() : null;

        if (headline.length < 3 || headline.length > 90) {
          return jsonResponse(req, { success: false, error: "INVALID_HEADLINE", message: "Headline must be between 3 and 90 characters." }, 400, true);
        }
        if (venueName.length < 2 || venueName.length > 90) {
          return jsonResponse(req, { success: false, error: "INVALID_VENUE", message: "Venue name must be between 2 and 90 characters." }, 400, true);
        }
        if (locality.length < 2 || locality.length > 80) {
          return jsonResponse(req, { success: false, error: "INVALID_LOCALITY", message: "Locality must be between 2 and 80 characters." }, 400, true);
        }
        if (summary.length < 10 || summary.length > 280) {
          return jsonResponse(req, { success: false, error: "INVALID_SUMMARY", message: "Summary & privilege terms must be between 10 and 280 characters." }, 400, true);
        }
        if (indicativeRate && indicativeRate.length > 60) {
          return jsonResponse(req, { success: false, error: "INVALID_RATE", message: "Indicative rate must be 60 characters or fewer." }, 400, true);
        }
        if (!Number.isInteger(spotsTotal) || spotsTotal < 1 || spotsTotal > 50) {
          return jsonResponse(req, { success: false, error: "INVALID_SPOTS", message: "Spots available must be a whole number between 1 and 50." }, 400, true);
        }

        const nowMs = Date.now();
        let expiresAtMs: number;
        if (explicitExpiresAt) {
          expiresAtMs = Date.parse(explicitExpiresAt);
        } else if (durationHours !== null && Number.isFinite(durationHours)) {
          expiresAtMs = nowMs + durationHours * 60 * 60 * 1000;
        } else {
          expiresAtMs = nowMs + 72 * 60 * 60 * 1000;
        }

        if (!Number.isFinite(expiresAtMs) || expiresAtMs - nowMs < MIN_DURATION_MS || expiresAtMs - nowMs > MAX_DURATION_MS) {
          return jsonResponse(req, {
            success: false,
            error: "INVALID_EXPIRY",
            message: "Private Openings must stay valid between 1 hour and 7 days.",
          }, 400, true);
        }

        // Enforce active cap per partner (auto-mark stale expired rows first)
        const nowIso = new Date(nowMs).toISOString();
        await supabase
          .from("partner_privileges")
          .update({ status: "expired", updated_at: nowIso })
          .eq("partner_id", partner.id)
          .eq("status", "active")
          .lte("expires_at", nowIso);

        const { count: liveCount, error: countErr } = await supabase
          .from("partner_privileges")
          .select("id", { count: "exact", head: true })
          .eq("partner_id", partner.id)
          .eq("status", "active")
          .gt("expires_at", nowIso);

        if (countErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to verify active Private Openings limit." }, 500, true);
        }
        if ((liveCount || 0) >= MAX_ACTIVE_PRIVILEGES_PER_PARTNER) {
          return jsonResponse(req, {
            success: false,
            error: "ACTIVE_LIMIT_REACHED",
            message: `You can have at most ${MAX_ACTIVE_PRIVILEGES_PER_PARTNER} live Private Openings at a time. Withdraw or mark one filled first.`,
          }, 409, true);
        }

        // Optional canonical recommendation link (strict country match — NEVER defaults to RS)
        let resolvedRecId: string | null = null;
        if (rawRecId) {
          const recQuery = UUID_RE.test(rawRecId)
            ? supabase.from("recommendations").select("id, country_code").eq("id", rawRecId).maybeSingle()
            : supabase.from("recommendations").select("id, country_code").eq("source_id", rawRecId).maybeSingle();
          const { data: recRow, error: recErr } = await recQuery;
          if (recErr) {
            return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to verify linked recommendation." }, 500, true);
          }
          if (!recRow) {
            return jsonResponse(req, { success: false, error: "RECOMMENDATION_NOT_FOUND", message: "Linked recommendation was not found." }, 400, true);
          }
          const recCountry = normalizeCountryCodeStrict(recRow.country_code);
          if (!recCountry || recCountry !== partner.country_code) {
            return jsonResponse(req, {
              success: false,
              error: "COUNTRY_MISMATCH",
              message: "Linked recommendation must belong to your assigned country.",
            }, 403, true);
          }
          resolvedRecId = recRow.id;
        }

        const { data: inserted, error: insertErr } = await supabase
          .from("partner_privileges")
          .insert({
            country_code: partner.country_code,
            partner_id: partner.id,
            recommendation_id: resolvedRecId,
            headline,
            venue_name: venueName,
            locality,
            summary,
            indicative_rate: indicativeRate,
            spots_total: spotsTotal,
            spots_remaining: spotsTotal,
            expires_at: new Date(expiresAtMs).toISOString(),
            status: "active",
          })
          .select("*")
          .single();

        if (insertErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to create Private Opening." }, 400, true);
        }

        await supabase.from("audit_logs").insert({
          actor_role: "partner",
          action: "partner_privilege_created",
          resource_type: "partner_privileges",
          resource_id: inserted.id,
          result: "success",
          safe_metadata: {
            partner_id: partner.id,
            country_code: partner.country_code,
            recommendation_id: resolvedRecId,
            spots_total: spotsTotal,
            expires_at: inserted.expires_at,
          },
        });

        return jsonResponse(req, { success: true, privilege: inserted }, 201, true);
      }

      // POST /partner/update-spots
      if (routePath === "/partner/update-spots" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse(req, { success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, true);
        }
        const privilegeId = String(body.privilege_id || "").trim();
        const spotsRemaining = Number(body.spots_remaining);

        if (!UUID_RE.test(privilegeId)) {
          return jsonResponse(req, { success: false, error: "INVALID_ID", message: "Valid privilege_id is required." }, 400, true);
        }
        if (!Number.isInteger(spotsRemaining) || spotsRemaining < 0 || spotsRemaining > 50) {
          return jsonResponse(req, { success: false, error: "INVALID_SPOTS", message: "spots_remaining must be a whole number between 0 and 50." }, 400, true);
        }

        if (spotsRemaining > 0 && !partnerCanPublishCommercial) {
          return jsonResponse(req, {
            success: false,
            error: partnerIsVerified ? "PRIVILEGES_NOT_ENABLED" : "STUDIO_VERIFICATION_REQUIRED",
            message: "Commercial publishing eligibility is required to keep or reopen active spots.",
          }, 403, true);
        }

        const { data: existing, error: fetchErr } = await supabase
          .from("partner_privileges")
          .select("id, country_code, spots_total, status, expires_at")
          .eq("id", privilegeId)
          .eq("partner_id", partner.id)
          .maybeSingle();

        if (fetchErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to load Private Opening." }, 500, true);
        }
        if (!existing) {
          return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Opening not found for your account." }, 404, true);
        }
        if (normalizeCountryCodeStrict(existing.country_code) !== partner.country_code) {
          return jsonResponse(req, { success: false, error: "COUNTRY_MISMATCH", message: "Private Opening country does not match your account." }, 403, true);
        }
        if (existing.status === "admin_paused" || existing.status === "withdrawn") {
          return jsonResponse(req, {
            success: false,
            error: "CANNOT_MODIFY_STATUS",
            message: `Cannot adjust spots while opening is ${existing.status.replace("_", " ")}.`,
          }, 409, true);
        }

        const nextTotal = Math.max(existing.spots_total, spotsRemaining);
        const isExpired = new Date(existing.expires_at).getTime() <= Date.now();
        const nextStatus = isExpired ? "expired" : spotsRemaining === 0 ? "filled" : "active";

        const { data: updated, error: updateErr } = await supabase
          .from("partner_privileges")
          .update({
            spots_total: nextTotal,
            spots_remaining: spotsRemaining,
            status: nextStatus,
            updated_at: new Date().toISOString(),
          })
          .eq("id", privilegeId)
          .eq("partner_id", partner.id)
          .select("*")
          .single();

        if (updateErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to update spots." }, 500, true);
        }

        return jsonResponse(req, { success: true, privilege: updated }, 200, true);
      }

      // POST /partner/withdraw (ALWAYS preserved for existing own offers even if commercial permission revoked)
      if (routePath === "/partner/withdraw" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse(req, { success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, true);
        }
        const privilegeId = String(body.privilege_id || "").trim();
        if (!UUID_RE.test(privilegeId)) {
          return jsonResponse(req, { success: false, error: "INVALID_ID", message: "Valid privilege_id is required." }, 400, true);
        }

        const { data: updated, error: updateErr } = await supabase
          .from("partner_privileges")
          .update({
            status: "withdrawn",
            updated_at: new Date().toISOString(),
          })
          .eq("id", privilegeId)
          .eq("partner_id", partner.id)
          .select("*")
          .maybeSingle();

        if (updateErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to withdraw Private Opening." }, 500, true);
        }
        if (!updated) {
          return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Opening not found for your account." }, 404, true);
        }

        return jsonResponse(req, { success: true, privilege: updated }, 200, true);
      }

      return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Unknown partner privilege route." }, 404, true);
    }

    // ========================================================================
    // 3. STUDIO ADMIN ENDPOINTS (REQUIRE Authoritative Governance 1.3 Identity)
    // ========================================================================
    if (routePath.startsWith("/admin/")) {
      const auth = await verifyStudioAdmin(supabase, req, deps);
      if (!auth.ok) {
        return jsonResponse(req, { success: false, error: auth.error, message: auth.message }, auth.status, true);
      }
      const admin = auth.admin;

      // GET /admin/list?country_code=XX
      if (routePath === "/admin/list" && method === "GET") {
        const readableCountries = getAuthorizedCountries(admin, STUDIO_READ_ROLES);
        if (!admin.isGlobalOperator && readableCountries.length === 0) {
          return jsonResponse(req, {
            success: false,
            error: "FORBIDDEN",
            message: "No authorized Studio country scope assigned for Private Openings governance.",
          }, 403, true);
        }

        const rawRequested = (url.searchParams.get("country_code") || url.searchParams.get("country") || "").trim();
        let requestedCode: string | null = null;
        if (rawRequested) {
          requestedCode = normalizeCountryCodeStrict(rawRequested);
          if (!requestedCode) {
            return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Invalid country_code." }, 400, true);
          }
          if (!hasStudioAuthorityForCountry(admin, requestedCode, STUDIO_READ_ROLES)) {
            return jsonResponse(req, { success: false, error: "FORBIDDEN_COUNTRY_SCOPE", message: "Your Studio account is scoped to another country." }, 403, true);
          }
        } else if (!admin.isGlobalOperator && readableCountries.length === 1) {
          requestedCode = readableCountries[0];
        } else {
          return jsonResponse(req, { success: false, error: "INVALID_COUNTRY_CODE", message: "Explicit country_code query parameter is required." }, 400, true);
        }

        const [{ data: privRows, error: privErr }, { data: partnerRows, error: partErr }] = await Promise.all([
          supabase
            .from("partner_privileges")
            .select(
              `id, country_code, partner_id, recommendation_id, headline, venue_name, locality, summary,
               indicative_rate, spots_total, spots_remaining, expires_at, status, admin_pause_reason, created_at, updated_at,
               partners(id, public_code, name, status, can_publish_privileges, studio_verification_status, is_onboarding_template),
               recommendations(id, source_id, title_en)`
            )
            .eq("country_code", requestedCode)
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("partners")
            .select("id, public_code, name, status, studio_verification_status, can_publish_privileges, country_code, is_onboarding_template")
            .eq("country_code", requestedCode)
            .eq("is_onboarding_template", false)
            .order("name", { ascending: true }),
        ]);

        if (privErr || partErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to load Private Openings overview." }, 500, true);
        }

        const nowMs = Date.now();
        const privileges = (privRows || []).map((r: any) => ({
          id: r.id,
          country_code: r.country_code,
          partner_id: r.partner_id,
          partner_public_code: r.partners?.public_code || null,
          partner_name: r.partners?.name || "Partner",
          partner_status: r.partners?.status || "unknown",
          partner_can_publish_privileges: Boolean(r.partners?.can_publish_privileges),
          recommendation_id: r.recommendation_id || null,
          recommendation_source_id: r.recommendations?.source_id || null,
          recommendation_title: r.recommendations?.title_en || null,
          headline: r.headline,
          venue_name: r.venue_name,
          locality: r.locality,
          summary: r.summary,
          indicative_rate: r.indicative_rate || null,
          spots_total: r.spots_total,
          spots_remaining: r.spots_remaining,
          expires_at: r.expires_at,
          status: r.status === "active" && new Date(r.expires_at).getTime() <= nowMs ? "expired" : r.status,
          admin_pause_reason: r.admin_pause_reason || null,
          created_at: r.created_at,
          updated_at: r.updated_at,
        }));

        const nonTemplatePartners = (partnerRows || []).filter((p: any) => p?.is_onboarding_template === false);

        return jsonResponse(req, {
          success: true,
          country_code: requestedCode,
          privileges,
          partners: nonTemplatePartners,
        }, 200, true);
      }

      // POST /admin/toggle-partner-permission
      if (routePath === "/admin/toggle-partner-permission" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse(req, { success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, true);
        }
        const partnerId = typeof body.partner_id === "string" ? body.partner_id.trim() : "";
        const publicCode = typeof body.public_code === "string" ? body.public_code.trim() : "";
        const allow = Boolean(body.can_publish_privileges);

        if (!partnerId && !publicCode) {
          return jsonResponse(req, { success: false, error: "MISSING_PARTNER", message: "partner_id or public_code is required." }, 400, true);
        }

        const lookupKey = publicCode || partnerId;
        const lookup = UUID_RE.test(partnerId)
          ? supabase
              .from("partners")
              .select("id, public_code, name, status, country_code, is_onboarding_template, must_change_pin, studio_verification_status, can_publish_privileges")
              .eq("id", partnerId)
              .maybeSingle()
          : supabase
              .from("partners")
              .select("id, public_code, name, status, country_code, is_onboarding_template, must_change_pin, studio_verification_status, can_publish_privileges")
              .ilike("public_code", lookupKey)
              .maybeSingle();

        const { data: targetPartner, error: lookupErr } = await lookup;
        if (lookupErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to look up target partner." }, 500, true);
        }
        if (!targetPartner) {
          return jsonResponse(req, { success: false, error: "PARTNER_NOT_FOUND", message: "Partner record not found in Supabase." }, 404, true);
        }

        const targetCountry = normalizeCountryCodeStrict(targetPartner.country_code);
        if (!targetCountry) {
          return jsonResponse(req, { success: false, error: "INVALID_PARTNER_COUNTRY", message: "Target partner does not have a valid country assignment." }, 403, true);
        }

        if (!hasStudioAuthorityForCountry(admin, targetCountry, STUDIO_MUTATION_ROLES)) {
          const hasReadOnlyGrant = !admin.isGlobalOperator && admin.countryGrants.has(targetCountry);
          return jsonResponse(req, {
            success: false,
            error: hasReadOnlyGrant ? "FORBIDDEN" : "FORBIDDEN_COUNTRY_SCOPE",
            message: hasReadOnlyGrant
              ? "Your assigned Studio role does not permit modifying partner commercial permissions."
              : "Cannot modify partners outside your assigned Studio country scope.",
          }, 403, true);
        }

        // Strict commercial permission grant protection (revocation allow === false ALWAYS remains allowed)
        if (allow) {
          if (targetPartner.is_onboarding_template !== false) {
            return jsonResponse(req, {
              success: false,
              error: "TEMPLATE_PERMISSION_FORBIDDEN",
              message: "Shared onboarding templates cannot be granted Private Openings publishing permissions.",
            }, 403, true);
          }
          if (String(targetPartner.status || "").trim().toLowerCase() !== "active") {
            return jsonResponse(req, {
              success: false,
              error: "PARTNER_NOT_ACTIVE",
              message: "Only Active, Studio-verified partners may be granted Trusted Private Openings permission.",
            }, 400, true);
          }
          if (!isPartnerStudioVerified(targetPartner.studio_verification_status)) {
            return jsonResponse(req, {
              success: false,
              error: "STUDIO_VERIFICATION_REQUIRED",
              message: "Only Studio-verified partners may be granted Trusted Private Openings permission.",
            }, 403, true);
          }
          if (targetCountry === "ZZ") {
            return jsonResponse(req, {
              success: false,
              error: "INVALID_PARTNER_COUNTRY",
              message: "Synthetic test country partners cannot be granted commercial publishing permissions.",
            }, 403, true);
          }
          const { data: countryRow, error: countryCheckErr } = await supabase
            .from("countries")
            .select("code, is_test_country")
            .eq("code", targetCountry)
            .maybeSingle();
          if (countryCheckErr || !countryRow || countryRow.is_test_country !== false) {
            return jsonResponse(req, {
              success: false,
              error: "INVALID_PARTNER_COUNTRY",
              message: "Partner country is invalid or marked as a synthetic test country.",
            }, 403, true);
          }
        }

        const { data: updated, error: updateErr } = await supabase
          .from("partners")
          .update({ can_publish_privileges: allow })
          .eq("id", targetPartner.id)
          .select("id, public_code, name, status, country_code, can_publish_privileges")
          .single();

        if (updateErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to update partner permission." }, 500, true);
        }
        if (!updated || Boolean(updated.can_publish_privileges) !== allow) {
          return jsonResponse(
            req,
            {
              success: false,
              error: "PERSISTENCE_VERIFICATION_FAILED",
              message: "Database did not confirm the updated Private Openings permission.",
            },
            500,
            true
          );
        }

        await supabase.from("audit_logs").insert({
          actor_auth_user_id: admin.userId,
          actor_role: resolveAuditActorRole(admin, targetCountry),
          action: allow ? "partner_privilege_permission_granted" : "partner_privilege_permission_revoked",
          resource_type: "partners",
          resource_id: targetPartner.id,
          result: "success",
          safe_metadata: {
            country_code: targetCountry,
            public_code: targetPartner.public_code,
            can_publish_privileges: Boolean(updated.can_publish_privileges),
          },
        });

        return jsonResponse(req, { success: true, partner: updated }, 200, true);
      }

      // POST /admin/pause (Instant Kill Switch)
      if (routePath === "/admin/pause" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse(req, { success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, true);
        }
        const privilegeId = String(body.privilege_id || "").trim();
        const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 200) : "Paused by Studio Admin";

        if (!UUID_RE.test(privilegeId)) {
          return jsonResponse(req, { success: false, error: "INVALID_ID", message: "Valid privilege_id is required." }, 400, true);
        }

        const { data: existing, error: fetchErr } = await supabase
          .from("partner_privileges")
          .select("id, country_code, partner_id, status")
          .eq("id", privilegeId)
          .maybeSingle();

        if (fetchErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to load Private Opening." }, 500, true);
        }
        if (!existing) {
          return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Opening not found." }, 404, true);
        }

        const existingCountry = normalizeCountryCodeStrict(existing.country_code);
        if (!existingCountry || !hasStudioAuthorityForCountry(admin, existingCountry, STUDIO_MUTATION_ROLES)) {
          const hasReadOnlyGrant = !admin.isGlobalOperator && existingCountry && admin.countryGrants.has(existingCountry);
          return jsonResponse(req, {
            success: false,
            error: hasReadOnlyGrant ? "FORBIDDEN" : "FORBIDDEN_COUNTRY_SCOPE",
            message: hasReadOnlyGrant
              ? "Your assigned Studio role does not permit pausing Private Openings."
              : "Cannot pause openings outside your country scope.",
          }, 403, true);
        }

        const { data: updated, error: updateErr } = await supabase
          .from("partner_privileges")
          .update({
            status: "admin_paused",
            admin_pause_reason: reason || "Paused by Studio Admin",
            admin_paused_by: admin.userId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", privilegeId)
          .select("*")
          .single();

        if (updateErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to pause Private Opening." }, 500, true);
        }

        await supabase.from("audit_logs").insert({
          actor_auth_user_id: admin.userId,
          actor_role: resolveAuditActorRole(admin, existingCountry),
          action: "partner_privilege_admin_paused",
          resource_type: "partner_privileges",
          resource_id: privilegeId,
          result: "success",
          safe_metadata: { country_code: existingCountry, partner_id: existing.partner_id, reason },
        });

        return jsonResponse(req, { success: true, privilege: updated }, 200, true);
      }

      // POST /admin/resume
      if (routePath === "/admin/resume" && method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse(req, { success: false, error: "INVALID_REQUEST", message: "Invalid JSON request body." }, 400, true);
        }
        const privilegeId = String(body.privilege_id || "").trim();

        if (!UUID_RE.test(privilegeId)) {
          return jsonResponse(req, { success: false, error: "INVALID_ID", message: "Valid privilege_id is required." }, 400, true);
        }

        const { data: existing, error: fetchErr } = await supabase
          .from("partner_privileges")
          .select("id, country_code, partner_id, status, spots_remaining, expires_at")
          .eq("id", privilegeId)
          .maybeSingle();

        if (fetchErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Unable to load Private Opening." }, 500, true);
        }
        if (!existing) {
          return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Private Opening not found." }, 404, true);
        }

        const existingCountry = normalizeCountryCodeStrict(existing.country_code);
        if (!existingCountry || !hasStudioAuthorityForCountry(admin, existingCountry, STUDIO_MUTATION_ROLES)) {
          const hasReadOnlyGrant = !admin.isGlobalOperator && existingCountry && admin.countryGrants.has(existingCountry);
          return jsonResponse(req, {
            success: false,
            error: hasReadOnlyGrant ? "FORBIDDEN" : "FORBIDDEN_COUNTRY_SCOPE",
            message: hasReadOnlyGrant
              ? "Your assigned Studio role does not permit resuming Private Openings."
              : "Cannot resume openings outside your country scope.",
          }, 403, true);
        }
        if (new Date(existing.expires_at).getTime() <= Date.now()) {
          return jsonResponse(req, { success: false, error: "EXPIRED", message: "Cannot resume an expired opening." }, 400, true);
        }
        if (existing.spots_remaining <= 0) {
          return jsonResponse(req, { success: false, error: "FILLED", message: "Cannot resume an opening with 0 spots remaining." }, 400, true);
        }

        const { data: partnerCheck } = await supabase
          .from("partners")
          .select("id, status, is_onboarding_template, must_change_pin, studio_verification_status, can_publish_privileges, country_code")
          .eq("id", existing.partner_id)
          .maybeSingle();

        if (
          !partnerCheck ||
          String(partnerCheck.status || "").toLowerCase() !== "active" ||
          partnerCheck.is_onboarding_template !== false ||
          partnerCheck.must_change_pin !== false ||
          !isPartnerStudioVerified(partnerCheck.studio_verification_status) ||
          partnerCheck.can_publish_privileges !== true ||
          normalizeCountryCodeStrict(partnerCheck.country_code) !== existingCountry
        ) {
          return jsonResponse(req, {
            success: false,
            error: "PARTNER_NOT_ELIGIBLE",
            message: "Cannot resume opening because the partner no longer meets active verified commercial eligibility.",
          }, 403, true);
        }

        const { data: updated, error: updateErr } = await supabase
          .from("partner_privileges")
          .update({
            status: "active",
            admin_pause_reason: null,
            admin_paused_by: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", privilegeId)
          .select("*")
          .single();

        if (updateErr) {
          return jsonResponse(req, { success: false, error: "DATABASE_ERROR", message: "Failed to resume Private Opening." }, 500, true);
        }

        return jsonResponse(req, { success: true, privilege: updated }, 200, true);
      }

      return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Unknown Studio Admin privilege route." }, 404, true);
    }

    return jsonResponse(req, { success: false, error: "NOT_FOUND", message: "Route not found." }, 404, !isPublicRoute);
  } catch {
    return jsonResponse(req, { success: false, error: "INTERNAL_ERROR", message: "An unexpected server error occurred." }, 500, !isPublicRoute);
  }
}

if (typeof (globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__ === "undefined") {
  serve((req: Request) => handlePartnerPrivilegesRequest(req));
}
